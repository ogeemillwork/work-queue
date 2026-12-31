import { NextRequest, NextResponse } from "next/server";
import { supabaseFromRequest } from "@/lib/apiAuth";
import { jobBaseRow, jobExtendedRow, jobFromRow } from "@/lib/jobMap";
import { JobLike, sendJobUpdateEmails } from "@/lib/notify";
import { Job } from "@/lib/types";
import { sendJobWebhooks } from "@/lib/webhook";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";

export async function GET(req: NextRequest) {
  const { supabase, error: guard } = supabaseFromRequest(req);
  if (guard) return guard;
  const { data, error } = await supabase.from("jobs").select("*").order("created_at");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const jobs = (data ?? []).map((row: Record<string, unknown>) => jobFromRow(row));
  return NextResponse.json({ jobs });
}

export async function PUT(req: NextRequest) {
  const { supabase, error: guard } = supabaseFromRequest(req);
  if (guard) return guard;
  const job: Job = await req.json();
  if (!job?.id || !job.name?.trim()) {
    return NextResponse.json({ error: "Job id and name are required" }, { status: 400 });
  }
  // Snapshot the previous row and employee addresses for assignment emails.
  let previous: JobLike | null = null;
  let previousJob: Job | null = null;
  let employeeEmails: Record<string, string> = {};
  try {
    const prev = await supabase.from("jobs").select("*").eq("id", job.id).maybeSingle();
    previous = (prev.data as JobLike | null) ?? null;
    previousJob = prev.data ? jobFromRow(prev.data as Record<string, unknown>) : null;
    const emps = await supabase.from("employees").select("name,email");
    for (const e of emps.data ?? []) if (e.email) employeeEmails[e.name] = e.email;
  } catch {
    // notifications are best-effort — never block the save
    employeeEmails = {};
  }
  const row = jobBaseRow(job);
  let { error } = await supabase.from("jobs").upsert(jobExtendedRow(job));
  if (error && /checklist incomplete/i.test(error.message)) {
    return NextResponse.json({ error: "Checklist incomplete" }, { status: 409 });
  }
  if (error && /client_phone|client_email|state|rooms|archived|blocker|approvals|activity/.test(error.message)) {
    // newer columns not migrated yet — save the rest of the job
    ({ error } = await supabase.from("jobs").upsert({
      ...row,
      client_phone: job.clientPhone ?? "",
      client_email: job.clientEmail ?? "",
      state: job.state ?? "Discovery",
      rooms: job.rooms ?? [],
      archived: job.archived ?? false,
      archived_at: job.archivedAt ?? "",
    }));
  }
  if (error && /client_phone|client_email|state|rooms|archived/.test(error.message) && !/checklist incomplete/i.test(error.message)) {
    ({ error } = await supabase.from("jobs").upsert(row));
  }
  if (error && /checklist incomplete/i.test(error.message)) {
    return NextResponse.json({ error: "Checklist incomplete" }, { status: 409 });
  }
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  try {
    await sendJobUpdateEmails(previous, job, employeeEmails);
  } catch {
    // a mail failure never fails the save
  }
  try {
    await sendJobWebhooks(previousJob, job);
  } catch {
    // a webhook failure never fails the save
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const { supabase, error: guard } = supabaseFromRequest(req);
  if (guard) return guard;
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });
  const { error } = await supabase.from("jobs").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
