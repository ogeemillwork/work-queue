"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { BoardAuth, BoardData, BlockerCategory, Job, Priority, StateTemplate, Status, Subtask } from "@/lib/types";
import { advanceJob, advanceRoom, autoArchive, newRoom } from "@/lib/rooms";
import { applyJobStatus, applySubtaskStatus, openBlocker } from "@/lib/blockers";
import { missingParts, syncMaterials } from "@/lib/materials";
import { stalledRooms } from "@/lib/aging";
import ArchivePage from "./ArchivePage";
import { cloneDefaults, loadData, normalizeJobs, saveData } from "@/lib/storage";
import { getSupabaseBrowser } from "@/lib/supabaseBrowser";
import ApprovalsDialog from "./ApprovalsDialog";
import BlockerDialog from "./BlockerDialog";
import ClientsDialog from "./ClientsDialog";
import EmployeesDialog from "./EmployeesDialog";
import BotBoard from "./BotBoard";
import JobFolder from "./JobFolder";
import JobsList from "./JobsList";
import QuickAddSheet from "./QuickAddSheet";
import ShopFloorBoard from "./ShopFloorBoard";
import SimpleToday from "./SimpleToday";
import {
  BotCard,
  BotCrew,
  DEFAULT_BOT_CARDS,
  DEFAULT_BOT_CREW,
  loadLocalBotBoard,
  needsAndrewCount,
  normalizeBotCard,
  saveLocalBotBoard,
} from "@/lib/botBoard";
import StationView from "./StationView";
import TemplatesDialog from "./TemplatesDialog";
import TravelerView from "./TravelerView";
import JobDialog from "./JobDialog";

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
  const [pendingBlock, setPendingBlock] = useState<{ jobId: string; subtaskId: string } | null>(null);
  const [primaryView, setPrimaryView] = useState<"today" | "jobs" | "shop" | "bots" | "archive">(
    view === "archive" ? "archive" : "today"
  );
  const [botCrew, setBotCrew] = useState<BotCrew[]>(DEFAULT_BOT_CREW);
  const [botCards, setBotCards] = useState<BotCard[]>(DEFAULT_BOT_CARDS);
  const [botsFocusNeeds, setBotsFocusNeeds] = useState(false);
  const [quickAdd, setQuickAdd] = useState(false);
  const [summaryFilter, setSummaryFilter] = useState<"all" | "blocked" | "aging" | "missing">("all");
  const [inspector, setInspector] = useState<{ jobId: string; roomId?: string } | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT");
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.key === "Escape") {
        setInspector(null);
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadBots() {
      if (!dbMode) {
        const local = loadLocalBotBoard();
        if (!cancelled) {
          setBotCrew(local.crew);
          setBotCards(local.cards);
        }
        return;
      }
      const sb = getSupabaseBrowser();
      if (!sb) return;
      const [crewRes, cardRes] = await Promise.all([
        sb.from("bot_crew").select("*").order("sort"),
        sb.from("bot_cards").select("*").order("updated_at", { ascending: false }),
      ]);
      if (cancelled) return;
      if (!crewRes.error && crewRes.data) {
        setBotCrew(
          crewRes.data.map((row) => ({
            bot: String(row.bot ?? ""),
            color: String(row.color ?? "#8E8E93"),
            emoji: String(row.emoji ?? "•"),
            description: String(row.description ?? ""),
            sort: Number(row.sort ?? 999),
          }))
        );
      }
      if (!cardRes.error && cardRes.data) {
        setBotCards(cardRes.data.map((row) => normalizeBotCard(row as Record<string, unknown>)));
      }
    }
    loadBots();
    const poll = setInterval(loadBots, 30_000);
    const sb = dbMode ? getSupabaseBrowser() : null;
    const channel = sb
      ?.channel("bot-board")
      .on("postgres_changes", { event: "*", schema: "public", table: "bot_cards" }, loadBots)
      .on("postgres_changes", { event: "*", schema: "public", table: "bot_crew" }, loadBots)
      .subscribe();
    return () => {
      cancelled = true;
      clearInterval(poll);
      if (channel) sb?.removeChannel(channel);
    };
  }, [dbMode]);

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

  const activeJobs = data.jobs.filter((j) => !j.archived);
  const archivedJobs = data.jobs.filter((j) => j.archived);
  const roomCount = activeJobs.reduce((n, j) => n + j.rooms.length, 0);
  const blockedCount = activeJobs.filter(
    (j) =>
      (j.blocker && !j.blocker.resolvedAt) ||
      j.rooms.some((r) => r.blocker && !r.blocker.resolvedAt) ||
      j.subtasks.some((s) => (s.status ?? "") === "Blocked")
  ).length;
  const agingCount = stalledRooms(activeJobs).length;
  const missingCount = missingParts(activeJobs).length;
  const canEdit = showAdminUi || !auth;
  const home = jobId === undefined && !station && !traveler;
  const showingArchive = home && (view === "archive" || primaryView === "archive");

  const queueJobs = activeJobs.filter(matches).filter((j) => {
    if (summaryFilter === "blocked") {
      return (
        (j.blocker && !j.blocker.resolvedAt) ||
        j.rooms.some((r) => r.blocker && !r.blocker.resolvedAt) ||
        j.subtasks.some((s) => (s.status ?? "") === "Blocked")
      );
    }
    if (summaryFilter === "aging") return j.rooms.some((r) => stalledRooms([j]).length > 0);
    if (summaryFilter === "missing") return missingParts([j]).length > 0;
    return true;
  });

  const inspectorJob = inspector ? data.jobs.find((j) => j.id === inspector.jobId) : undefined;

  function openArchive() {
    setPrimaryView("archive");
    setInspector(null);
    if (view !== "archive") router.push("/archive");
  }

  function openPrimary(next: "today" | "jobs" | "shop" | "bots" | "archive") {
    setInspector(null);
    setShopTv(false);
    if (next !== "bots") setBotsFocusNeeds(false);
    if (next === "archive") {
      openArchive();
      return;
    }
    setPrimaryView(next);
    if (view === "archive" || jobId) router.push("/");
  }

  function patchBotCard(id: string, patch: Partial<BotCard>) {
    const next = botCards.map((card) => (card.id === id ? { ...card, ...patch } : card));
    setBotCards(next);
    if (!dbMode) {
      saveLocalBotBoard(botCrew, next);
      return;
    }
    const sb = getSupabaseBrowser();
    const row = next.find((card) => card.id === id);
    if (!sb || !row) return;
    sb.from("bot_cards")
      .update({
        status: row.status,
        needs: row.needs,
        approved_at: row.approved_at,
        approved_note: row.approved_note,
        shipped_at: row.shipped_at,
        updated_at: row.updated_at,
      })
      .eq("id", id)
      .then(({ error }) => error && console.error(error));
  }

  return (
    <div className={`min-h-screen bg-canvas md:pb-0 ${!station && !traveler ? "pb-[calc(72px+env(safe-area-inset-bottom))]" : ""}`}>
      <header className="apple-toolbar sticky top-0 z-20 border-b border-black/[0.06]">
        <div className="mx-auto flex max-w-[980px] items-center gap-3 px-4 py-3">
          <div className="min-w-0">
            <div className="text-[17px] font-semibold tracking-[-0.022em]">Ogee Millwork</div>
            <div className="text-[12px] text-muted">{dbMode ? "Shared shop queue" : "Local preview"}</div>
          </div>
          <nav className="ml-auto hidden items-center gap-1 md:flex">
            {([
              ["today", "Today"],
              ["jobs", "Jobs"],
              ["shop", "Shop Floor"],
              ["bots", "Bots"],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`rounded-full px-3 py-2 text-[13px] font-semibold ${primaryView === id && !showingArchive && !jobId ? "bg-ink text-white" : "text-muted"}`}
                onClick={() => openPrimary(id)}
              >
                {label}
              </button>
            ))}
          </nav>
          <div className="relative ml-auto md:ml-0">
            <button
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-[13px] font-semibold shadow-card ring-1 ring-black/[0.06]"
              aria-label="Settings"
              onClick={() => setMenuOpen((v) => !v)}
            >
              {(auth?.email?.[0] ?? "O").toUpperCase()}
            </button>
            {menuOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
                <div className="absolute right-0 top-[48px] z-40 w-[240px] rounded-[16px] bg-white p-2 shadow-dialog ring-1 ring-black/[0.06]">
                  <div className="border-b border-black/[0.06] px-2.5 pb-2 pt-1">
                    <div className="truncate text-[13px] font-semibold">{auth ? auth.email : "Local preview"}</div>
                    <div className="text-[11px] text-muted">{auth ? (showAdminUi ? "Admin" : "Team member") : "Not signed in"}</div>
                  </div>
                  <button className="mt-1 w-full rounded-[10px] px-2.5 py-2 text-left text-[14px] font-medium hover:bg-panel2" onClick={() => { setShowEmployees(true); setMenuOpen(false); }}>Employees</button>
                  <button className="w-full rounded-[10px] px-2.5 py-2 text-left text-[14px] font-medium hover:bg-panel2" onClick={() => { setShowClients(true); setMenuOpen(false); }}>Clients</button>
                  {canEdit && (
                    <button className="w-full rounded-[10px] px-2.5 py-2 text-left text-[14px] font-medium hover:bg-panel2" onClick={() => { setShowTemplates(true); setMenuOpen(false); }}>Task templates</button>
                  )}
                  {showAdminUi && auth && (
                    <button className="w-full rounded-[10px] px-2.5 py-2 text-left text-[14px] font-medium hover:bg-panel2" onClick={() => { setShowApprovals(true); setMenuOpen(false); }}>Approvals</button>
                  )}
                  <button className="w-full rounded-[10px] px-2.5 py-2 text-left text-[14px] font-medium hover:bg-panel2" onClick={() => { openArchive(); setMenuOpen(false); }}>Archive</button>
                  {auth && (
                    <button className="mt-1 w-full rounded-[10px] border-t border-black/[0.06] px-2.5 py-2 text-left text-[14px] font-medium text-[#D70015]" onClick={auth.signOut}>Sign out</button>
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
        <JobFolder
          job={data.jobs.find((j) => j.id === jobId)}
          canEdit={canEdit}
          templates={data.templates}
          employees={data.employees}
          onSave={(job) => saveJob(job, false)}
          onEdit={(job) => setEditing({ job, isNew: false })}
          onDelete={() => {
            if (deleteJob(jobId)) router.push("/");
          }}
          onArchive={(archived) => setArchived(jobId, archived)}
        />
      )}

      {home && !showingArchive && primaryView === "today" && (
        <SimpleToday
          jobs={activeJobs}
          botsNeedYou={needsAndrewCount(botCards)}
          onOpenJob={(id, hash) => router.push(`/job/${encodeURIComponent(id)}${hash ? `#${hash}` : ""}`)}
          onOpenBots={() => {
            setBotsFocusNeeds(true);
            openPrimary("bots");
          }}
        />
      )}

      {home && !showingArchive && primaryView === "jobs" && (
        <JobsList
          jobs={activeJobs}
          archivedCount={archivedJobs.length}
          onOpenJob={(id) => router.push(`/job/${encodeURIComponent(id)}`)}
          onOpenArchive={() => openArchive()}
        />
      )}

      {home && !showingArchive && primaryView === "shop" && (
        <ShopFloorBoard
          jobs={activeJobs}
          canEdit={canEdit}
          onOpenRoom={(id, roomId) => router.push(`/job/${encodeURIComponent(id)}#room-${encodeURIComponent(roomId)}`)}
          onAdvance={(id, roomId) => {
            const job = data.jobs.find((j) => j.id === id);
            if (!job) return;
            saveJob(advanceRoom(job, roomId, data.templates, auth?.email || "Shop"), false);
          }}
        />
      )}

      {home && !showingArchive && primaryView === "bots" && (
        <BotBoard
          crew={botCrew}
          cards={botCards}
          jobs={activeJobs}
          canEdit={canEdit}
          focusStatus={botsFocusNeeds ? "needs_andrew" : null}
          onOpenJob={(id) => router.push(`/job/${encodeURIComponent(id)}`)}
          onPatch={patchBotCard}
        />
      )}

      {showingArchive && !station && !traveler && jobId === undefined && (
        <ArchivePage jobs={archivedJobs} canEdit={canEdit} onRestore={(id) => setArchived(id, false)} />
      )}

      {!station && !traveler && (
        <button
          type="button"
          aria-label="Add"
          className="fixed bottom-[calc(76px+env(safe-area-inset-bottom))] right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-accent text-[28px] font-semibold text-white shadow-dialog md:bottom-6"
          onClick={() => setQuickAdd(true)}
        >
          +
        </button>
      )}

      <nav className="mobile-tabbar fixed inset-x-0 bottom-0 z-30 border-t border-black/[0.06] bg-white/90 backdrop-blur-xl md:hidden">
        <div className="grid grid-cols-4">
          {([
            ["today", "Today"],
            ["jobs", "Jobs"],
            ["shop", "Shop Floor"],
            ["bots", "Bots"],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`flex min-h-[52px] items-center justify-center text-[13px] font-semibold ${primaryView === id && !jobId && !showingArchive ? "text-accent" : "text-muted"}`}
              onClick={() => openPrimary(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </nav>

      {quickAdd && (
        <QuickAddSheet
          jobs={activeJobs}
          employees={data.employees}
          onClose={() => setQuickAdd(false)}
          onNewJob={() => {
            setQuickAdd(false);
            setEditing({ job: newJob(data.employees, data.templates), isNew: true });
          }}
          onAddTask={(id, title, roomId, employee, due) => {
            const job = data.jobs.find((j) => j.id === id);
            if (!job) return;
            const room = job.rooms.find((r) => r.id === roomId) ?? job.rooms[0];
            saveJob({
              ...job,
              subtasks: [...job.subtasks, { id: `st-${Date.now()}`, title, employee, due, done: false, status: "Queued", state: room?.state ?? "Discovery", roomId: room?.id }],
            }, false);
            setQuickAdd(false);
          }}
          onNote={(id, note) => {
            const job = data.jobs.find((j) => j.id === id);
            if (!job) return;
            saveJob({ ...job, notes: job.notes ? `${job.notes}\n\n${note}` : note }, false);
            setQuickAdd(false);
          }}
        />
      )}

      {pendingBlock && (
        <BlockerDialog title="This task will be marked blocked" onConfirm={confirmBlock} onClose={() => setPendingBlock(null)} />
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
          canEdit={canEdit}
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
    </div>
  );
}
