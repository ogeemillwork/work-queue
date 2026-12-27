"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { BoardAuth, BoardData, BlockerCategory, COLUMNS, JOB_STATES, Job, Priority, StateTemplate, Status, Subtask } from "@/lib/types";
import { advanceJob, autoArchive, newRoom } from "@/lib/rooms";
import { applyJobStatus, applySubtaskStatus, openBlocker } from "@/lib/blockers";
import { syncMaterials } from "@/lib/materials";
import ArchivePage from "./ArchivePage";
import { cloneDefaults, loadData, normalizeJobs, saveData } from "@/lib/storage";
import { getSupabaseBrowser } from "@/lib/supabaseBrowser";
import ApprovalsDialog from "./ApprovalsDialog";
import BlockerDialog from "./BlockerDialog";
import BottleneckDialog from "./BottleneckDialog";
import ClientsDialog from "./ClientsDialog";
import EmployeesDialog from "./EmployeesDialog";
import JobCard, { STATE_COLORS, deriveJobStates } from "./JobCard";
import MissingPartsDialog from "./MissingPartsDialog";
import ShopTvBoard from "./ShopTvBoard";
import StationView from "./StationView";
import SubtaskCard, { SUBTASK_DRAG_PREFIX } from "./SubtaskCard";
import SubtaskDialog from "./SubtaskDialog";
import TemplatesDialog from "./TemplatesDialog";
import TravelerView from "./TravelerView";
import JobDialog from "./JobDialog";
import JobPage from "./JobPage";
import { stalledRooms } from "@/lib/aging";
import { missingParts } from "@/lib/materials";

function Clock() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="min-w-[128px] rounded-[10px] border border-line bg-panel px-2.5 py-[7px] text-right">
      <div className="text-[16px] font-extrabold tracking-[.03em] tabular-nums">
        {now ? now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" }) : "--:-- --"}
      </div>
      <div className="mt-0.5 text-[10px] text-muted">
        {now
          ? now.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric", year: "numeric" })
          : "---"}
      </div>
    </div>
  );
}

function newJob(employees: string[], templates: StateTemplate[], priority: Priority = "Medium"): Job {
  const main = newRoom("Main", templates);
  return {
    id: `job-${Date.now()}`,
    name: "",
    client: "",
    clientPhone: "",
    clientEmail: "",
    priority,
    status: "Queued",
    state: "Discovery",
    lead: employees[0] ?? "",
    due: "",
    materials: "Waiting",
    notes: "",
    dropbox: "",
    handoff: "",
    rooms: [main.room],
    subtasks: main.subtasks,
  };
}

// With a jobId, the board renders that job's page (/job/[id]) under the
// same header instead of the filters and columns; view="archive" renders
// the archive page (/archive) the same way.
export default function Board({
  auth,
  jobId,
  view,
  station,
  traveler,
}: {
  auth: BoardAuth | null;
  jobId?: string;
  view?: "archive";
  station?: { jobId: string; roomId: string };
  traveler?: { jobId: string; roomId: string };
}) {
  const router = useRouter();
  const [data, setData] = useState<BoardData | null>(null);
  const [dbMode, setDbMode] = useState(false);
  const [showApprovals, setShowApprovals] = useState(false);
  const [showEmployees, setShowEmployees] = useState(false);
  const [showClients, setShowClients] = useState(false);
  const [dbClients, setDbClients] = useState(true);
  const [showTemplates, setShowTemplates] = useState(false);
  const [dbTemplates, setDbTemplates] = useState(true);
  const [search, setSearch] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [jobFilter, setJobFilter] = useState("");
  const [employeeFilter, setEmployeeFilter] = useState("");
  const [dbEmails, setDbEmails] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [viewAsTeam, setViewAsTeam] = useState(false);
  const [expandedColumn, setExpandedColumn] = useState<string | null>(null);
  // Admins land in admin mode; isAdminBoard only applies it when showAdminUi
  // holds, so team members (and view-as-team) still get the work board.
  const [adminBoard, setAdminBoard] = useState(true);
  const [editing, setEditing] = useState<{ job: Job; isNew: boolean } | null>(null);
  const [editingSubtask, setEditingSubtask] = useState<{ jobId: string; subtaskId: string } | null>(null);
  const [shopTv, setShopTv] = useState(false);
  const [showBottleneck, setShowBottleneck] = useState(false);
  const [showMissing, setShowMissing] = useState(false);
  const [pendingBlock, setPendingBlock] = useState<{ jobId: string; subtaskId: string } | null>(null);

  // What the UI treats as admin: a real admin can flip viewAsTeam on to
  // preview exactly what non-admins see.
  const showAdminUi = !!auth?.isAdmin && !viewAsTeam;
  // Admin mode pivots the board: columns become priority levels and cards
  // take the color of their pipeline state. Work mode is the status board.
  const isAdminBoard = adminBoard && showAdminUi;

  // Re-entrant board load. A sequence counter drops stale responses so
  // realtime events and the fallback poll can call this at any time.
  const loadSeq = useRef(0);
  const loadBoard = useCallback(async () => {
    const seq = ++loadSeq.current;
    const fresh = () => seq === loadSeq.current;
    if (auth) {
      try {
        const res = await fetch("/api/jobs", {
          headers: { Authorization: `Bearer ${auth.token}` },
        });
        if (res.status === 401) {
          auth.signOut();
          return;
        }
        if (res.ok) {
          const body = await res.json();
          let employees = cloneDefaults().employees;
          const employeeEmails: Record<string, string> = {};
          try {
            const sb = getSupabaseBrowser();
            if (sb) {
              let emps = null;
              const withEmail = await sb.from("employees").select("name,email").order("created_at");
              if (withEmail.error) {
                // employees.email column not migrated yet — fall back to names only
                if (fresh()) setDbEmails(false);
                emps = (await sb.from("employees").select("name").order("created_at")).data as
                  | { name: string; email?: string }[]
                  | null;
              } else {
                emps = withEmail.data;
              }
              if (emps) {
                employees = emps.map((e) => e.name);
                for (const e of emps) if (e.email) employeeEmails[e.name] = e.email;
              }
            }
          } catch {
            // keep the default list if the employees table is unreachable
          }
          let clients: string[] = Array.from(
            new Set((body.jobs as Job[]).map((j) => j.client).filter(Boolean))
          );
          try {
            const sb = getSupabaseBrowser();
            if (sb) {
              const res2 = await sb.from("clients").select("name").order("created_at");
              if (res2.error) {
                // clients table not migrated yet — derive the list from jobs
                if (fresh()) setDbClients(false);
              } else if (res2.data) {
                clients = Array.from(new Set([...res2.data.map((c) => c.name), ...clients]));
              }
            }
          } catch {
            // keep the derived list if the clients table is unreachable
          }
          let templates: StateTemplate[] = [];
          try {
            const sb = getSupabaseBrowser();
            if (sb) {
              const res3 = await sb.from("state_templates").select("id,state,title,employee,sort").order("sort");
              if (res3.error) {
                // state_templates table not migrated yet — no templates
                if (fresh()) setDbTemplates(false);
              } else if (res3.data) {
                templates = res3.data as StateTemplate[];
              }
            }
          } catch {
            // no templates if the table is unreachable
          }
          if (fresh()) {
            setDbMode(true);
            setData({
              ...cloneDefaults(),
              employees,
              employeeEmails,
              clients,
              templates,
              jobs: normalizeJobs(body.jobs),
            });
          }
          return;
        }
      } catch {
        // fall through to localStorage
      }
    }
    if (fresh()) setData(loadData());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth?.token]);

  // Load on sign-in, then keep the board live: Supabase realtime pushes a
  // debounced reload when jobs/employees/clients change, and a slow poll
  // covers dropped websockets on screens (like the shop TV) that sit on
  // the page for days.
  useEffect(() => {
    loadBoard();
    if (!auth) return;
    const sb = getSupabaseBrowser();
    let debounce: ReturnType<typeof setTimeout> | null = null;
    const refresh = () => {
      if (debounce) clearTimeout(debounce);
      debounce = setTimeout(loadBoard, 500);
    };
    let channel: RealtimeChannel | null = null;
    if (sb) {
      channel = sb
        .channel("board-changes")
        .on("postgres_changes", { event: "*", schema: "public", table: "jobs" }, refresh)
        .on("postgres_changes", { event: "*", schema: "public", table: "employees" }, refresh)
        .on("postgres_changes", { event: "*", schema: "public", table: "clients" }, refresh)
        .on("postgres_changes", { event: "*", schema: "public", table: "state_templates" }, refresh)
        .subscribe();
    }
    const poll = setInterval(loadBoard, 60_000);
    return () => {
      loadSeq.current++; // drop any in-flight load
      if (debounce) clearTimeout(debounce);
      clearInterval(poll);
      if (channel) sb?.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadBoard]);

  // A TV that never reloads would also never pick up new deploys: check the
  // served version every few minutes and reload the page when it changes.
  useEffect(() => {
    let version: string | null = null;
    const check = async () => {
      try {
        const res = await fetch("/api/version");
        if (!res.ok) return;
        const body = await res.json();
        if (version === null) version = body.version;
        else if (body.version !== version) location.reload();
      } catch {
        // offline or blocked — try again next tick
      }
    };
    check();
    const timer = setInterval(check, 5 * 60_000);
    return () => clearInterval(timer);
  }, []);

  if (!data) return null;

  function update(next: BoardData) {
    setData(next);
    if (!dbMode) saveData(next);
  }

  function authHeaders(): Record<string, string> {
    return auth ? { Authorization: `Bearer ${auth.token}` } : {};
  }

  function persistJob(job: Job) {
    if (!dbMode) return;
    fetch("/api/jobs", {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify(job),
    }).catch(console.error);
  }

  function matches(j: Job) {
    const q = search.trim().toLowerCase();
    const subEmp = j.subtasks.some((s) => s.employee === employeeFilter);
    const text = [j.name, j.client, j.notes, j.lead, ...j.subtasks.map((s) => `${s.title} ${s.employee}`)]
      .join(" ")
      .toLowerCase();
    return (
      (!q || text.includes(q)) &&
      (!priorityFilter || j.priority === priorityFilter) &&
      (!jobFilter || j.name === jobFilter) &&
      (!employeeFilter || j.lead === employeeFilter || subEmp)
    );
  }

  // Every job change passes through here: rooms whose current state's work
  // is all done advance (adding the next state's template tasks), and a job
  // whose last room just finished moves to the archive.
  function commit(job: Job): Job {
    const previous = data?.jobs.find((j) => j.id === job.id);
    let next = syncMaterials(job);
    const who = auth?.email || "Shop";
    if (next.status === "Blocked" && !next.blocker) next = applyJobStatus(next, "Blocked", openBlocker("Other"), who);
    if (previous?.status === "Blocked" && next.status !== "Blocked") next = applyJobStatus(next, next.status, undefined, who);
    return autoArchive(previous, advanceJob(next, data?.templates ?? [], who));
  }

  function setArchived(id: string, archived: boolean) {
    moveJob(id, archived ? { archived, archivedAt: new Date().toISOString() } : { archived, archivedAt: "" });
  }

  function moveJob(id: string, patch: Partial<Job>) {
    if (!data) return;
    let moved: Job | null = null;
    const jobs = data.jobs.map((j) => {
      if (j.id !== id) return j;
      moved = commit({ ...j, ...patch });
      return moved;
    });
    if (!moved) return;
    update({ ...data, jobs });
    persistJob(moved);
  }

  // Update (or drop, with next = null) one subtask inside its job and persist.
  function patchSubtask(jobId: string, subtaskId: string, next: Subtask | null) {
    if (!data) return;
    let moved: Job | null = null;
    const jobs = data.jobs.map((j) => {
      if (j.id !== jobId) return j;
      moved = commit({
        ...j,
        subtasks:
          next === null
            ? j.subtasks.filter((s) => s.id !== subtaskId)
            : j.subtasks.map((s) => (s.id === subtaskId ? next : s)),
      });
      return moved;
    });
    if (!moved) return;
    update({ ...data, jobs });
    persistJob(moved);
  }

  function moveSubtask(jobId: string, subtaskId: string, status: Status) {
    const job = data?.jobs.find((j) => j.id === jobId);
    const sub = job?.subtasks.find((s) => s.id === subtaskId);
    if (!sub) return;
    if (status === "Blocked") {
      setPendingBlock({ jobId, subtaskId });
      return;
    }
    patchSubtask(jobId, subtaskId, applySubtaskStatus(sub, status, undefined, auth?.email || "Shop"));
  }

  function confirmBlock(category: BlockerCategory, note: string) {
    if (!pendingBlock) return;
    const job = data?.jobs.find((j) => j.id === pendingBlock.jobId);
    const sub = job?.subtasks.find((s) => s.id === pendingBlock.subtaskId);
    if (sub) patchSubtask(pendingBlock.jobId, pendingBlock.subtaskId, applySubtaskStatus(sub, "Blocked", openBlocker(category, note)));
    setPendingBlock(null);
  }

  function subtaskStatus(s: Subtask): Status {
    return s.status ?? (s.done ? "Complete" : "Queued");
  }

  function matchesSubtask(j: Job, s: Subtask) {
    const q = search.trim().toLowerCase();
    const text = `${s.title} ${s.employee} ${j.name} ${j.client}`.toLowerCase();
    return (
      (!q || text.includes(q)) &&
      (!priorityFilter || j.priority === priorityFilter) &&
      (!jobFilter || j.name === jobFilter) &&
      (!employeeFilter || s.employee === employeeFilter)
    );
  }

  function saveJob(saved: Job, isNew: boolean) {
    if (!data) return;
    const job = commit(saved);
    const jobs = isNew ? [...data.jobs, job] : data.jobs.map((j) => (j.id === job.id ? job : j));
    // a newly typed client name joins the shared client list automatically
    const clients =
      job.client && !data.clients.includes(job.client) ? [...data.clients, job.client] : data.clients;
    if (clients !== data.clients && dbMode && dbClients) {
      getSupabaseBrowser()
        ?.from("clients")
        .insert({ name: job.client })
        .then(({ error }) => error && console.error(error));
    }
    update({ ...data, jobs, clients });
    persistJob(job);
    setEditing(null);
  }

  function addClient(name: string) {
    if (!data || data.clients.includes(name)) return;
    update({ ...data, clients: [...data.clients, name] });
    if (dbMode && dbClients) {
      getSupabaseBrowser()
        ?.from("clients")
        .insert({ name })
        .then(({ error }) => error && console.error(error));
    }
  }

  function removeClient(name: string) {
    if (!data) return;
    if (!confirm(`Remove ${name} from the client list?`)) return;
    update({ ...data, clients: data.clients.filter((c) => c !== name) });
    if (dbMode && dbClients) {
      getSupabaseBrowser()
        ?.from("clients")
        .delete()
        .eq("name", name)
        .then(({ error }) => error && console.error(error));
    }
  }

  function setTemplates(templates: StateTemplate[]) {
    if (!data) return;
    update({ ...data, templates });
  }

  function upsertTemplate(t: StateTemplate) {
    if (!data) return;
    const exists = data.templates.some((x) => x.id === t.id);
    setTemplates(exists ? data.templates.map((x) => (x.id === t.id ? t : x)) : [...data.templates, t]);
    if (dbMode && dbTemplates) {
      getSupabaseBrowser()
        ?.from("state_templates")
        .upsert(t)
        .then(({ error }) => error && console.error(error));
    }
  }

  function upsertTemplates(ts: StateTemplate[]) {
    if (!data) return;
    const byId = new Map(ts.map((t) => [t.id, t]));
    setTemplates(data.templates.map((x) => byId.get(x.id) ?? x));
    if (dbMode && dbTemplates) {
      getSupabaseBrowser()
        ?.from("state_templates")
        .upsert(ts)
        .then(({ error }) => error && console.error(error));
    }
  }

  function removeTemplate(id: string) {
    if (!data) return;
    setTemplates(data.templates.filter((x) => x.id !== id));
    if (dbMode && dbTemplates) {
      getSupabaseBrowser()
        ?.from("state_templates")
        .delete()
        .eq("id", id)
        .then(({ error }) => error && console.error(error));
    }
  }

  function deleteJob(id: string): boolean {
    if (!data) return false;
    if (!confirm("Delete this job?")) return false;
    update({ ...data, jobs: data.jobs.filter((j) => j.id !== id) });
    if (dbMode) {
      fetch(`/api/jobs?id=${encodeURIComponent(id)}`, { method: "DELETE", headers: authHeaders() }).catch(
        console.error
      );
    }
    setEditing(null);
    return true;
  }

  function addEmployee(name: string, email: string) {
    if (!data || data.employees.includes(name)) return;
    const employeeEmails = email ? { ...data.employeeEmails, [name]: email } : data.employeeEmails;
    update({ ...data, employees: [...data.employees, name], employeeEmails });
    if (dbMode) {
      getSupabaseBrowser()
        ?.from("employees")
        .insert(dbEmails ? { name, email: email || null } : { name })
        .then(({ error }) => error && console.error(error));
    }
  }

  function setEmployeeEmail(name: string, email: string) {
    if (!data || (data.employeeEmails[name] ?? "") === email) return;
    const employeeEmails = { ...data.employeeEmails };
    if (email) employeeEmails[name] = email;
    else delete employeeEmails[name];
    update({ ...data, employeeEmails });
    if (dbMode && dbEmails) {
      getSupabaseBrowser()
        ?.from("employees")
        .update({ email: email || null })
        .eq("name", name)
        .then(({ error }) => error && console.error(error));
    }
  }

  function removeEmployee(name: string) {
    if (!data) return;
    if (!confirm(`Remove ${name} from the employee list?`)) return;
    const employeeEmails = { ...data.employeeEmails };
    delete employeeEmails[name];
    update({ ...data, employees: data.employees.filter((e) => e !== name), employeeEmails });
    if (dbMode) {
      getSupabaseBrowser()
        ?.from("employees")
        .delete()
        .eq("name", name)
        .then(({ error }) => error && console.error(error));
    }
  }

  // Archived jobs live on the archive page, not on the board.
  const activeJobs = data.jobs.filter((j) => !j.archived);
  const archivedJobs = data.jobs.filter((j) => j.archived);
  const jobNames = [...activeJobs.map((j) => j.name)].sort();

  return (
    // On desktop the board fills exactly one screen: the header and filters
    // take their natural height and the columns scroll internally.
    <div className="min-[901px]:flex min-[901px]:h-screen min-[901px]:flex-col">
      <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-line bg-[rgba(15,20,26,.98)] px-4 py-3">
        <div>
          <h1 className="text-[21px] font-bold tracking-[.08em]">OGEE MILLWORK</h1>
          <p className="mt-1 text-[12px] uppercase tracking-wide text-muted">
            {dbMode ? "Shared shop board" : "Shop production command board"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Clock />
          {jobId === undefined && view !== "archive" && !station && !traveler && (
            <div className="hidden items-center gap-2 min-[901px]:flex">
              <button
                className={`rounded-[10px] border px-[11px] py-2 text-[13px] font-bold ${
                  shopTv ? "border-warn bg-accent text-[#17130c]" : "border-line bg-panel2"
                }`}
                onClick={() => setShopTv((v) => !v)}
              >
                {shopTv ? "Management" : "Shop TV"}
              </button>
              <button
                className="rounded-[10px] border border-line bg-panel2 px-[11px] py-2 text-[13px] font-bold"
                onClick={() => setShowBottleneck(true)}
              >
                Bottlenecks
                {data ? ` · ${stalledRooms(activeJobs).length}` : ""}
              </button>
              <button
                className="rounded-[10px] border border-line bg-panel2 px-[11px] py-2 text-[13px] font-bold"
                onClick={() => setShowMissing(true)}
              >
                Missing Parts
                {data ? ` · ${missingParts(activeJobs).length}` : ""}
              </button>
            </div>
          )}
          <div className="relative">
            <button
              className={`flex h-10 w-10 items-center justify-center rounded-full border-2 bg-panel2 text-[15px] font-extrabold ${
                showAdminUi ? "border-accent text-accent" : "border-line text-ink"
              }`}
              aria-label="Account menu"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            >
              {(auth?.email?.[0] ?? "?").toUpperCase()}
            </button>
            {menuOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
                <div
                  role="menu"
                  className="absolute right-0 top-[46px] z-40 w-[260px] rounded-[14px] border border-line bg-[#151c24] p-2 shadow-dialog"
                >
                  <div className="border-b border-line px-2.5 pb-2.5 pt-1.5">
                    <div className="truncate text-[13px] font-bold">{auth ? auth.email : "Local preview"}</div>
                    <div
                      className={`mt-0.5 text-[10px] font-extrabold uppercase tracking-[.08em] ${
                        auth ? (showAdminUi ? "text-accent" : "text-muted") : "text-muted"
                      }`}
                    >
                      {auth ? (showAdminUi ? "Admin" : "Team member") : "Not signed in"}
                    </div>
                  </div>
                  {(showAdminUi || !auth) && (
                    <button
                      className="mt-1 w-full rounded-[10px] px-2.5 py-2 text-left text-[14px] font-bold text-accent hover:bg-panel2"
                      role="menuitem"
                      onClick={() => {
                        setEditing({ job: newJob(data.employees, data.templates), isNew: true });
                        setMenuOpen(false);
                      }}
                    >
                      + Add Job
                    </button>
                  )}
                  {(showAdminUi || !auth) && (
                    <button
                      className="mt-1 w-full rounded-[10px] px-2.5 py-2 text-left text-[14px] font-bold hover:bg-panel2"
                      role="menuitem"
                      onClick={() => {
                        setShowTemplates(true);
                        setMenuOpen(false);
                      }}
                    >
                      Task templates
                    </button>
                  )}
                  <button
                    className="mt-1 flex w-full items-center justify-between rounded-[10px] px-2.5 py-2 text-left text-[14px] font-bold hover:bg-panel2"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      router.push("/archive");
                    }}
                  >
                    Archive
                    <span className="text-[12px] font-normal text-muted">{archivedJobs.length}</span>
                  </button>
                  <button
                    className="mt-1 w-full rounded-[10px] px-2.5 py-2 text-left text-[14px] font-bold hover:bg-panel2"
                    role="menuitem"
                    onClick={() => {
                      setShowEmployees(true);
                      setMenuOpen(false);
                    }}
                  >
                    Employees
                  </button>
                  <button
                    className="mt-1 w-full rounded-[10px] px-2.5 py-2 text-left text-[14px] font-bold hover:bg-panel2"
                    role="menuitem"
                    onClick={() => {
                      setShowClients(true);
                      setMenuOpen(false);
                    }}
                  >
                    Clients
                  </button>
                  {showAdminUi && auth && (
                    <button
                      className="mt-1 w-full rounded-[10px] px-2.5 py-2 text-left text-[14px] font-bold hover:bg-panel2"
                      role="menuitem"
                      onClick={() => {
                        setShowApprovals(true);
                        setMenuOpen(false);
                      }}
                    >
                      Approvals
                    </button>
                  )}
                  {showAdminUi && (
                    <button
                      className="flex w-full items-center justify-between rounded-[10px] px-2.5 py-2 text-left text-[14px] font-bold hover:bg-panel2"
                      role="menuitemcheckbox"
                      aria-checked={adminBoard}
                      onClick={() => {
                        setAdminBoard((v) => !v);
                        setExpandedColumn(null);
                      }}
                    >
                      Admin mode
                      <span
                        className={`relative h-5 w-9 shrink-0 rounded-full border transition-colors ${
                          adminBoard ? "border-warn bg-accent" : "border-line bg-panel"
                        }`}
                      >
                        <span
                          className={`absolute top-[2px] h-[14px] w-[14px] rounded-full transition-all ${
                            adminBoard ? "left-[18px] bg-[#17130c]" : "left-[2px] bg-muted"
                          }`}
                        />
                      </span>
                    </button>
                  )}
                  {auth?.isAdmin && (
                    <button
                      className="flex w-full items-center justify-between rounded-[10px] px-2.5 py-2 text-left text-[14px] font-bold hover:bg-panel2"
                      role="menuitemcheckbox"
                      aria-checked={viewAsTeam}
                      onClick={() => setViewAsTeam((v) => !v)}
                    >
                      View as team member
                      <span
                        className={`relative h-5 w-9 shrink-0 rounded-full border transition-colors ${
                          viewAsTeam ? "border-warn bg-accent" : "border-line bg-panel"
                        }`}
                      >
                        <span
                          className={`absolute top-[2px] h-[14px] w-[14px] rounded-full transition-all ${
                            viewAsTeam ? "left-[18px] bg-[#17130c]" : "left-[2px] bg-muted"
                          }`}
                        />
                      </span>
                    </button>
                  )}
                  {auth && (
                    <button
                      className="mt-1 w-full rounded-[10px] border-t border-line px-2.5 pb-2 pt-2.5 text-left text-[14px] font-bold text-[#ffb8b8] hover:bg-panel2"
                      role="menuitem"
                      onClick={auth.signOut}
                    >
                      Sign out
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {station && (
        <StationView
          job={data.jobs.find((j) => j.id === station.jobId)}
          roomId={station.roomId}
          templates={data.templates}
          canEdit={true}
          changedBy={auth?.email || "Shop"}
          onSave={(job) => saveJob(job, false)}
        />
      )}

      {traveler && !station && (
        <TravelerView job={data.jobs.find((j) => j.id === traveler.jobId)} roomId={traveler.roomId} />
      )}

      {jobId !== undefined && !station && !traveler && (
        <JobPage
          job={data.jobs.find((j) => j.id === jobId)}
          canEdit={showAdminUi || !auth}
          clients={data.clients}
          employees={data.employees}
          priorities={data.priorities}
          statuses={data.statuses}
          templates={data.templates}
          onSave={(job) => saveJob(job, false)}
          onDelete={() => {
            if (deleteJob(jobId)) router.push("/");
          }}
          onArchive={(archived) => setArchived(jobId, archived)}
        />
      )}

      {view === "archive" && jobId === undefined && (
        <ArchivePage
          jobs={archivedJobs}
          canEdit={showAdminUi || !auth}
          onRestore={(id) => setArchived(id, false)}
        />
      )}

      {jobId === undefined && view !== "archive" && !station && !traveler && shopTv && (
        <>
          <section className="flex flex-wrap gap-2 px-[18px] pt-[14px] min-[901px]:hidden">
            <button
              className="rounded-[10px] border border-warn bg-accent px-[11px] py-2 text-[13px] font-bold text-[#17130c]"
              onClick={() => setShopTv(false)}
            >
              Management
            </button>
            <button className="rounded-[10px] border border-line bg-panel2 px-[11px] py-2 text-[13px] font-bold" onClick={() => setShowBottleneck(true)}>
              Bottlenecks · {stalledRooms(activeJobs).length}
            </button>
            <button className="rounded-[10px] border border-line bg-panel2 px-[11px] py-2 text-[13px] font-bold" onClick={() => setShowMissing(true)}>
              Missing Parts · {missingParts(activeJobs).length}
            </button>
          </section>
          <ShopTvBoard
            jobs={activeJobs.filter(matches)}
            onOpenStation={(id, roomId) => router.push(`/station/${encodeURIComponent(id)}/${encodeURIComponent(roomId)}`)}
          />
        </>
      )}

      {jobId === undefined && view !== "archive" && !station && !traveler && !shopTv && (
        <>

      <section className="flex flex-wrap gap-2 px-[18px] pt-[14px] min-[901px]:hidden">
          <button
            className={`rounded-[10px] border px-[11px] py-2 text-[13px] font-bold ${
              shopTv ? "border-warn bg-accent text-[#17130c]" : "border-line bg-panel2"
            }`}
            onClick={() => setShopTv((v) => !v)}
          >
            {shopTv ? "Management" : "Shop TV"}
          </button>
          <button className="rounded-[10px] border border-line bg-panel2 px-[11px] py-2 text-[13px] font-bold" onClick={() => setShowBottleneck(true)}>
            Bottlenecks · {stalledRooms(activeJobs).length}
          </button>
          <button className="rounded-[10px] border border-line bg-panel2 px-[11px] py-2 text-[13px] font-bold" onClick={() => setShowMissing(true)}>
            Missing Parts · {missingParts(activeJobs).length}
          </button>
        </section>

      <section className="grid grid-cols-2 gap-2.5 p-[14px_18px] pb-0 min-[901px]:grid-cols-[minmax(220px,1.8fr)_repeat(2,minmax(140px,1fr))]">
          <input
            type="search"
            className="w-full rounded-[10px] border border-line bg-panel px-2.5 py-[9px] text-ink"
            placeholder="Search jobs, clients, notes…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="w-full rounded-[10px] border border-line bg-panel px-2.5 py-[9px] text-ink"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
          >
            <option value="">All priorities</option>
            {data.priorities.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
          <select
            className="w-full rounded-[10px] border border-line bg-panel px-2.5 py-[9px] text-ink"
            value={jobFilter}
            onChange={(e) => setJobFilter(e.target.value)}
          >
            <option value="">All jobs</option>
            {jobNames.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
      </section>

      <section className="flex flex-wrap gap-2.5 px-[18px] pt-[14px]">
          <button
            className={`rounded-xl border px-[18px] py-[10px] text-[1.05rem] font-bold ${
              employeeFilter === ""
                ? "border-warn bg-accent text-[#17130c]"
                : "border-line bg-panel2 text-ink"
            }`}
            onClick={() => setEmployeeFilter("")}
          >
            Everyone
          </button>
          {/* "user" is the shared break-room TV account, not a person — keep it out of the whose-tasks buttons */}
          {data.employees.filter((emp) => emp.toLowerCase() !== "user").map((emp) => (
            <button
              key={emp}
              className={`rounded-xl border px-[18px] py-[10px] text-[1.05rem] font-bold ${
                employeeFilter === emp
                  ? "border-warn bg-accent text-[#17130c]"
                  : "border-line bg-panel2 text-ink"
              }`}
              onClick={() => setEmployeeFilter((v) => (v === emp ? "" : emp))}
            >
              {emp}
            </button>
          ))}
        </section>

      <section
        aria-label="Job state color key"
        className="mx-[18px] mt-[14px] flex flex-wrap items-center gap-x-3.5 gap-y-2 rounded-xl border border-line bg-panel px-3.5 py-2.5"
      >
        <span className="text-[11px] font-extrabold uppercase tracking-[.08em] text-muted">States</span>
        {JOB_STATES.map((s) => (
          <span key={s} className="flex items-center gap-1.5 text-[12px] font-bold text-[#dce3ea]">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: STATE_COLORS[s] }} />
            {s}
          </span>
        ))}
      </section>

      {!isAdminBoard && activeJobs.every((j) => j.subtasks.length === 0) && (
        <p className="px-[18px] pt-[14px] text-[13px] text-muted">
          No subtasks yet — the work board shows each job&apos;s subtasks as cards.{" "}
          {showAdminUi || !auth
            ? "Switch to Admin mode, open a job, and add subtasks on its Subtasks tab."
            : "An admin adds subtasks to jobs, and they show up here."}
        </p>
      )}

      <main
        className={`grid gap-3.5 px-[18px] pb-[18px] pt-[14px] min-[901px]:min-h-0 min-[901px]:flex-1 ${
          expandedColumn
            ? "grid-cols-1"
            : isAdminBoard
              ? "grid-cols-[repeat(2,minmax(260px,1fr))] min-[901px]:grid-cols-[repeat(4,minmax(0,1fr))]"
              : "grid-cols-[repeat(2,minmax(260px,1fr))] min-[901px]:grid-cols-[repeat(4,minmax(0,1fr))] min-[901px]:grid-rows-[minmax(0,1fr)_auto]"
        }`}
      >
        {((expandedColumn ? [expandedColumn] : isAdminBoard ? data.priorities : COLUMNS) as string[]).map((column) => {
          const priorityRank = (j: Job) => {
            const i = data.priorities.indexOf(j.priority);
            return i === -1 ? data.priorities.length : i;
          };
          const stateRank = (j: Job) => {
            const i = JOB_STATES.indexOf(deriveJobStates(j)[0]);
            return i === -1 ? JOB_STATES.length : i;
          };
          // Admin mode: jobs by priority. Work mode: every job's subtasks,
          // as their own cards, by subtask workflow status.
          const jobs = isAdminBoard
            ? activeJobs
                .filter((j) => j.priority === column && matches(j))
                .sort((a, b) => stateRank(a) - stateRank(b))
            : [];
          const work = isAdminBoard
            ? []
            : activeJobs
                .flatMap((j) => j.subtasks.map((s) => ({ job: j, subtask: s })))
                .filter(({ job, subtask }) => subtaskStatus(subtask) === column && matchesSubtask(job, subtask))
                .sort(
                  (a, b) =>
                    priorityRank(a.job) - priorityRank(b.job) ||
                    (a.subtask.due || "9999").localeCompare(b.subtask.due || "9999")
                );
          const count = isAdminBoard ? jobs.length : work.length;
          // Blocked runs as a full-width strip under the other columns.
          const isStrip = !isAdminBoard && !expandedColumn && column === "Blocked";
          return (
            <section
              key={column}
              className={`flex min-h-0 flex-col overflow-hidden rounded-2xl border border-line bg-panel ${
                isStrip ? "col-span-2 min-[901px]:col-span-4" : ""
              }`}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const payload = e.dataTransfer.getData("text/plain");
                if (!payload) return;
                if (payload.startsWith(SUBTASK_DRAG_PREFIX)) {
                  if (isAdminBoard) return;
                  const [jobId, subtaskId] = payload.slice(SUBTASK_DRAG_PREFIX.length).split("\n");
                  moveSubtask(jobId, subtaskId, column as Status);
                } else if (isAdminBoard) {
                  moveJob(payload, { priority: column as Priority });
                }
              }}
            >
              <h2
                className="flex cursor-pointer items-center justify-between border-b border-line bg-panel2 px-3.5 py-3 text-[14px] font-bold uppercase tracking-[.08em]"
                onClick={() => setExpandedColumn((c) => (c === column ? null : column))}
              >
                {column}
                <span className="min-w-[24px] text-center text-[12px] font-normal text-muted">
                  {expandedColumn === column ? `${count} · show all columns` : count}
                </span>
              </h2>
              <div
                className={
                  expandedColumn || isStrip
                    ? `grid flex-1 items-start gap-x-2.5 overflow-y-auto p-2.5 grid-cols-[repeat(auto-fill,minmax(280px,1fr))] ${
                        isStrip ? "min-h-[64px] max-h-[26vh]" : "min-h-0"
                      }`
                    : "min-h-[120px] flex-1 overflow-y-auto p-2.5 min-[901px]:min-h-0"
                }
              >
                {isAdminBoard
                  ? jobs.map((j) => (
                      <JobCard
                        key={j.id}
                        job={j}
                        colorBy="state"
                        selectedEmployee={employeeFilter}
                        onOpen={() => router.push(`/job/${encodeURIComponent(j.id)}`)}
                      />
                    ))
                  : work.map(({ job, subtask }) => (
                      <SubtaskCard
                        key={`${job.id}-${subtask.id}`}
                        job={job}
                        subtask={subtask}
                        onOpen={() => setEditingSubtask({ jobId: job.id, subtaskId: subtask.id })}
                      />
                    ))}
                {isAdminBoard && (
                  <button
                    className="w-full rounded-xl border border-dashed border-[#3d4b5a] py-2.5 text-[15px] font-bold text-muted hover:border-accent hover:text-accent"
                    aria-label={`Add ${column} priority job`}
                    onClick={() => setEditing({ job: newJob(data.employees, data.templates, column as Priority), isNew: true })}
                  >
                    +
                  </button>
                )}
              </div>
            </section>
          );
        })}
      </main>
        </>
      )}

      {showBottleneck && (
        <BottleneckDialog
          jobs={activeJobs}
          onOpenJob={(id) => {
            setShowBottleneck(false);
            router.push(`/job/${encodeURIComponent(id)}`);
          }}
          onClose={() => setShowBottleneck(false)}
        />
      )}

      {showMissing && (
        <MissingPartsDialog
          jobs={activeJobs}
          onOpenJob={(id) => {
            setShowMissing(false);
            router.push(`/job/${encodeURIComponent(id)}`);
          }}
          onClose={() => setShowMissing(false)}
        />
      )}

      {pendingBlock && (
        <BlockerDialog
          title="This task will move to the Blocked strip"
          onConfirm={confirmBlock}
          onClose={() => setPendingBlock(null)}
        />
      )}

      {showApprovals && auth && <ApprovalsDialog selfId={auth.userId} onClose={() => setShowApprovals(false)} />}

      {showTemplates && (
        <TemplatesDialog
          templates={data.templates}
          employees={data.employees}
          onUpsert={upsertTemplate}
          onUpsertMany={upsertTemplates}
          onRemove={removeTemplate}
          onClose={() => setShowTemplates(false)}
          unsaved={dbMode && !dbTemplates}
        />
      )}

      {showClients && (
        <ClientsDialog clients={data.clients} onAdd={addClient} onRemove={removeClient} onClose={() => setShowClients(false)} />
      )}

      {showEmployees && (
        <EmployeesDialog
          employees={data.employees}
          emails={data.employeeEmails}
          adminSelfId={showAdminUi ? auth?.userId : undefined}
          onAdd={addEmployee}
          onSetEmail={setEmployeeEmail}
          onRemove={removeEmployee}
          onClose={() => setShowEmployees(false)}
        />
      )}

      {editing && (
        <JobDialog
          job={editing.job}
          isNew={editing.isNew}
          canEdit={showAdminUi || !auth}
          clients={data.clients}
          employees={data.employees}
          priorities={data.priorities}
          statuses={data.statuses}
          templates={data.templates}
          onSave={(job) => saveJob(job, editing.isNew)}
          onDelete={() => deleteJob(editing.job.id)}
          onClose={() => setEditing(null)}
        />
      )}

      {editingSubtask &&
        (() => {
          const job = data.jobs.find((j) => j.id === editingSubtask.jobId);
          const subtask = job?.subtasks.find((s) => s.id === editingSubtask.subtaskId);
          if (!job || !subtask) return null;
          return (
            <SubtaskDialog
              job={job}
              subtask={subtask}
              employees={data.employees}
              statuses={data.statuses}
              onSave={(next) => {
                patchSubtask(job.id, subtask.id, next);
                setEditingSubtask(null);
              }}
              onDelete={() => {
                if (!confirm("Delete this subtask?")) return;
                patchSubtask(job.id, subtask.id, null);
                setEditingSubtask(null);
              }}
              onOpenJob={() => {
                setEditingSubtask(null);
                setEditing({ job, isNew: false });
              }}
              onClose={() => setEditingSubtask(null)}
            />
          );
        })()}
    </div>
  );
}
