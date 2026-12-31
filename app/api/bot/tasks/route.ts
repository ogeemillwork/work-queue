import { NextRequest, NextResponse } from "next/server";
import { botFromRequest } from "@/lib/botAuth";
import { stalledRooms } from "@/lib/aging";
import { activeBlockers, applyJobStatus, applySubtaskStatus, flagRoomBlocker, openBlocker, resolveRoomBlocker } from "@/lib/blockers";
import { jobExtendedRow, jobFromRow, jobBaseRow } from "@/lib/jobMap";
import { addPickItem, patchPickItem, syncMaterials } from "@/lib/materials";
import { JobLike, sendJobUpdateEmails } from "@/lib/notify";
import { advanceJob, advanceRoom, autoArchive, setRoomState } from "@/lib/rooms";
import { BLOCKER_CATEGORIES, BlockerCategory, Job, JobState, PickItem, PickStatus, StateTemplate, Status, Subtask } from "@/lib/types";
import { sendJobWebhooks } from "@/lib/webhook";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";

async function loadJobs(supabase: { from: (t: string) => any }): Promise<Job[]> {
  const { data, error } = await supabase.from("jobs").select("*").order("created_at");
  if (error) throw new Error(error.message);
  return (data ?? []).map((row: Record<string, unknown>) => jobFromRow(row));
}

async function loadTemplates(supabase: { from: (t: string) => any }): Promise<StateTemplate[]> {
  const { data, error } = await supabase.from("state_templates").select("id,state,title,employee,sort").order("sort");
  if (error) return [];
  return (data ?? []) as StateTemplate[];
}

async function saveJob(
  supabase: { from: (t: string) => any },
  previous: Job,
  job: Job
): Promise<string | null> {
  let { error } = await supabase.from("jobs").upsert(jobExtendedRow(job));
  if (error && /client_phone|client_email|state|rooms|archived|blocker|approvals|activity/.test(error.message)) {
    ({ error } = await supabase.from("jobs").upsert({
      ...jobBaseRow(job),
      client_phone: job.clientPhone ?? "",
      client_email: job.clientEmail ?? "",
      state: job.state ?? "Discovery",
      rooms: job.rooms ?? [],
      archived: job.archived ?? false,
      archived_at: job.archivedAt ?? "",
    }));
  }
  if (error && /client_phone|client_email|state|rooms|archived/.test(error.message)) {
    ({ error } = await supabase.from("jobs").upsert(jobBaseRow(job)));
  }
  if (error) return error.message;
  try {
    const emails: Record<string, string> = {};
    const emps = await supabase.from("employees").select("name,email");
    for (const e of emps.data ?? []) if (e.email) emails[e.name] = e.email;
    await sendJobUpdateEmails(previous as JobLike, job, emails);
  } catch {
    // mail is best-effort
  }
  try {
    await sendJobWebhooks(previous, job);
  } catch {
    // webhook is best-effort
  }
  return null;
}

export async function GET(req: NextRequest) {
  const { supabase, error: guard } = botFromRequest(req);
  if (guard) return guard;
  try {
    const jobs = (await loadJobs(supabase)).filter((j) => !j.archived);
    const q = req.nextUrl.searchParams;
    const jobId = q.get("jobId") ?? "";
    const stalledOnly = q.get("stalled") === "1" || q.get("stalled") === "true";
    const blockedOnly = q.get("blocked") === "1" || q.get("blocked") === "true";
    const filtered = jobs.filter((j) => !jobId || j.id === jobId);
    const stalled = stalledRooms(filtered);
    const blockers = activeBlockers(filtered);
    const rooms = filtered.flatMap((j) =>
      (j.rooms ?? []).map((r) => ({
        jobId: j.id,
        jobName: j.name,
        ...r,
      }))
    );
    const openSubtasks = filtered.flatMap((j) =>
      j.subtasks
        .filter((s) => !(s.done || s.status === "Complete"))
        .map((s) => ({ jobId: j.id, jobName: j.name, ...s }))
    );
    return NextResponse.json({
      jobs: stalledOnly || blockedOnly ? filtered.filter((j) => {
        if (stalledOnly && !stalled.some((s) => s.job.id === j.id)) return false;
        if (blockedOnly && !blockers.some((b) => b.job.id === j.id)) return false;
        return true;
      }) : filtered,
      rooms: stalledOnly ? rooms.filter((r) => stalled.some((s) => s.room.id === r.id)) : rooms,
      openSubtasks,
      blockers,
      stalled,
    });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Load failed" }, { status: 500 });
  }
}

type PatchBody = {
  action?: string;
  jobId?: string;
  roomId?: string;
  subtaskId?: string;
  itemId?: string;
  done?: boolean;
  status?: Status;
  title?: string;
  employee?: string;
  due?: string;
  state?: JobState;
  materials?: Job["materials"];
  pickStatus?: PickStatus;
  pickItem?: Partial<PickItem> & { name?: string };
  category?: BlockerCategory;
  note?: string;
  target?: "job" | "room" | "subtask";
  changedBy?: string;
};

export async function PATCH(req: NextRequest) {
  const { supabase, error: guard } = botFromRequest(req);
  if (guard) return guard;
  const body = (await req.json()) as PatchBody;
  if (!body.jobId || !body.action) {
    return NextResponse.json({ error: "jobId and action are required" }, { status: 400 });
  }
  const { data, error } = await supabase.from("jobs").select("*").eq("id", body.jobId).maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Job not found" }, { status: 404 });
  const previous = jobFromRow(data as Record<string, unknown>);
  const templates = await loadTemplates(supabase);
  const changedBy = body.changedBy?.trim() || "Grok Bot";
  let job: Job = previous;

  try {
    switch (body.action) {
      case "check_subtask":
      case "update_subtask": {
        if (!body.subtaskId) return NextResponse.json({ error: "subtaskId is required" }, { status: 400 });
        const sub = job.subtasks.find((s) => s.id === body.subtaskId);
        if (!sub) return NextResponse.json({ error: "Subtask not found" }, { status: 404 });
        let next: Subtask = { ...sub };
        if (body.title !== undefined) next.title = body.title;
        if (body.employee !== undefined) next.employee = body.employee;
        if (body.due !== undefined) next.due = body.due;
        if (body.state !== undefined) next.state = body.state;
        if (body.done !== undefined) {
          next = applySubtaskStatus(next, body.done ? "Complete" : next.status === "Complete" ? "Queued" : next.status ?? "Queued", undefined, changedBy);
          next.done = body.done;
          next.status = body.done ? "Complete" : next.status === "Complete" ? "Queued" : next.status;
        }
        if (body.status) {
          const blocker =
            body.status === "Blocked"
              ? openBlocker(
                  BLOCKER_CATEGORIES.includes(body.category as BlockerCategory) ? (body.category as BlockerCategory) : "Other",
                  body.note
                )
              : undefined;
          next = applySubtaskStatus(next, body.status, blocker, changedBy);
        }
        job = { ...job, subtasks: job.subtasks.map((s) => (s.id === next.id ? next : s)) };
        break;
      }
      case "advance_room": {
        if (!body.roomId) return NextResponse.json({ error: "roomId is required" }, { status: 400 });
        if (body.state) job = setRoomState(job, body.roomId, body.state, templates, changedBy);
        else job = advanceRoom(job, body.roomId, templates, changedBy);
        break;
      }
      case "update_pick_item": {
        if (!body.roomId) return NextResponse.json({ error: "roomId is required" }, { status: 400 });
        if (body.itemId) {
          job = patchPickItem(job, body.roomId, body.itemId, {
            ...(body.pickStatus ? { status: body.pickStatus } : {}),
            ...(body.pickItem ?? {}),
          });
        } else if (body.pickItem?.name) {
          job = addPickItem(job, body.roomId, {
            id: `pk-${Date.now().toString(36)}`,
            name: body.pickItem.name,
            category: body.pickItem.category ?? "Custom",
            qty: body.pickItem.qty,
            status: body.pickItem.status ?? "Needed",
            note: body.pickItem.note,
          });
        } else {
          return NextResponse.json({ error: "itemId or pickItem.name is required" }, { status: 400 });
        }
        break;
      }
      case "set_materials": {
        if (!body.materials) return NextResponse.json({ error: "materials is required" }, { status: 400 });
        job = { ...job, materials: body.materials };
        break;
      }
      case "log_blocker": {
        const category = BLOCKER_CATEGORIES.includes(body.category as BlockerCategory)
          ? (body.category as BlockerCategory)
          : "Other";
        const blocker = openBlocker(category, body.note);
        const target = body.target ?? (body.subtaskId ? "subtask" : body.roomId ? "room" : "job");
        if (target === "subtask") {
          if (!body.subtaskId) return NextResponse.json({ error: "subtaskId is required" }, { status: 400 });
          job = {
            ...job,
            subtasks: job.subtasks.map((s) =>
              s.id === body.subtaskId ? applySubtaskStatus(s, "Blocked", blocker, changedBy) : s
            ),
          };
        } else if (target === "room") {
          if (!body.roomId) return NextResponse.json({ error: "roomId is required" }, { status: 400 });
          job = flagRoomBlocker(job, body.roomId, blocker);
        } else {
          job = applyJobStatus(job, "Blocked", blocker, changedBy);
        }
        break;
      }
      case "resolve_blocker": {
        const target = body.target ?? (body.subtaskId ? "subtask" : body.roomId ? "room" : "job");
        if (target === "subtask") {
          if (!body.subtaskId) return NextResponse.json({ error: "subtaskId is required" }, { status: 400 });
          job = {
            ...job,
            subtasks: job.subtasks.map((s) =>
              s.id === body.subtaskId ? applySubtaskStatus(s, body.status ?? "In Progress", undefined, changedBy) : s
            ),
          };
        } else if (target === "room") {
          if (!body.roomId) return NextResponse.json({ error: "roomId is required" }, { status: 400 });
          job = resolveRoomBlocker(job, body.roomId, changedBy);
        } else {
          job = applyJobStatus(job, body.status ?? "In Progress", undefined, changedBy);
        }
        break;
      }
      case "append_note": {
        if (!body.note?.trim()) return NextResponse.json({ error: "note is required" }, { status: 400 });
        const stamp = new Date().toISOString().slice(0, 10);
        const line = `[${stamp} ${changedBy}] ${body.note.trim()}`;
        job = { ...job, notes: job.notes ? `${job.notes}\n\n${line}` : line };
        break;
      }
      default:
        return NextResponse.json({ error: `Unknown action: ${body.action}` }, { status: 400 });
    }
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Update failed" }, { status: 400 });
  }

  job = autoArchive(previous, advanceJob(syncMaterials(job), templates, changedBy));
  const saveError = await saveJob(supabase, previous, job);
  if (saveError && /checklist incomplete/i.test(saveError)) {
    return NextResponse.json({ error: "Checklist incomplete" }, { status: 409 });
  }
  if (saveError) return NextResponse.json({ error: saveError }, { status: 500 });
  return NextResponse.json({ ok: true, job });
}
