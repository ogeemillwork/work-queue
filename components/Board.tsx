"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { BoardAuth, BoardData, BlockerCategory, Job, Priority, StateTemplate, Status, Subtask } from "@/lib/types";
import { advanceJob, advanceRoom, autoArchive, newRoom, setRoomState } from "@/lib/rooms";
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
import BoardSkeleton from "./BoardSkeleton";
import JobDialog from "./JobDialog";
import BlockedOrMissedView, { blockedOrMissedCount } from "./BlockedOrMissedView";
import StageChecklistsDialog from "./StageChecklistsDialog";
import {
  ChecklistEvent,
  ChecklistRun,
  ChecklistTemplate,
  SAMPLE_PREVIEW_TEMPLATES,
  gatedStages,
  loadLocalChecklists,
  missingRelation,
  normalizeTemplate,
  openRunFor,
  roomHeld,
  saveLocalChecklists,
  unansweredItems,
} from "@/lib/stageChecklists";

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
  view?: "archive" | "blocked";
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
  const [checklistReady, setChecklistReady] = useState(false);
  const [checklistTemplates, setChecklistTemplates] = useState<ChecklistTemplate[]>(SAMPLE_PREVIEW_TEMPLATES);
  const [checklistRuns, setChecklistRuns] = useState<ChecklistRun[]>([]);
  const [checklistEvents, setChecklistEvents] = useState<ChecklistEvent[]>([]);
  const [showChecklists, setShowChecklists] = useState(false);
  const [showBlockedHistory, setShowBlockedHistory] = useState(false);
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

  useEffect(() => {
    let cancelled = false;
    async function loadChecklists() {
      if (!dbMode) {
        const local = loadLocalChecklists();
        if (!cancelled) {
          setChecklistReady(true);
          setChecklistTemplates(local.templates);
          setChecklistRuns(local.runs);
          setChecklistEvents(local.events);
        }
        return;
      }
      const sb = getSupabaseBrowser();
      if (!sb) return;
      const [templatesRes, runsRes, itemsRes, eventsRes] = await Promise.all([
        sb.from("stage_checklists").select("*"),
        sb.from("stage_checklist_runs").select("*"),
        sb.from("stage_checklist_items").select("*"),
        sb.from("stage_checklist_events").select("*").order("created_at", { ascending: false }),
      ]);
      if (cancelled) return;
      if (templatesRes.error && missingRelation(templatesRes.error.message)) {
        setChecklistReady(false);
        setChecklistRuns([]);
        setChecklistEvents([]);
        return;
      }
      if (templatesRes.error) {
        setChecklistReady(false);
        return;
      }
      const items = itemsRes.data ?? [];
      setChecklistReady(true);
      setChecklistTemplates((templatesRes.data ?? []).map((row) => normalizeTemplate(row as Record<string, unknown>)));
      setChecklistRuns(
        (runsRes.data ?? []).map((run) => ({
          ...(run as ChecklistRun),
          items: items
            .filter((item) => item.run_id === run.id)
            .map((item) => ({
              id: String(item.id),
              run_id: String(item.run_id),
              template_item_id: String(item.template_item_id),
              text: String(item.text),
              sort: Number(item.sort ?? 0),
              answer: item.answer,
              note: item.note ?? null,
              answered_by: item.answered_by ?? null,
              answered_email: item.answered_email ?? null,
              answered_at: item.answered_at ?? null,
            })),
        }))
      );
      setChecklistEvents((eventsRes.data ?? []) as ChecklistEvent[]);
    }
    loadChecklists();
    const poll = setInterval(loadChecklists, 30_000);
    const sb = dbMode ? getSupabaseBrowser() : null;
    const channel = sb
      ?.channel("stage-checklists")
      .on("postgres_changes", { event: "*", schema: "public", table: "stage_checklists" }, loadChecklists)
      .on("postgres_changes", { event: "*", schema: "public", table: "stage_checklist_runs" }, loadChecklists)
      .on("postgres_changes", { event: "*", schema: "public", table: "stage_checklist_items" }, loadChecklists)
      .subscribe();
    return () => {
      cancelled = true;
      clearInterval(poll);
      if (channel) sb?.removeChannel(channel);
    };
  }, [dbMode]);

  if (!data) return <BoardSkeleton />;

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
    })
      .then(async (res) => {
        if (res.status === 409) {
          const body = await res.json().catch(() => ({}));
          alert(body.error || "Checklist incomplete");
          loadBoard();
        }
      })
      .catch(console.error);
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
    const gated = checklistReady ? gatedStages(checklistTemplates) : new Set<string>();
    return autoArchive(
      previous,
      advanceJob(next, data?.templates ?? [], who, (room) => roomHeld(checklistRuns, next.id, room.id, room.state), gated)
    );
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
    if (!dbMode && checklistReady) {
      const previous = data.jobs.find((j) => j.id === job.id);
      let runs = [...checklistRuns];
      for (const room of job.rooms) {
        const before = previous?.rooms.find((r) => r.id === room.id);
        if (before?.state === room.state) continue;
        runs = runs.map((run) =>
          run.job_id === job.id && run.room_id === room.id && run.status === "open"
            ? { ...run, status: unansweredItems(run).length ? "overridden" : "completed", closed_at: new Date().toISOString() }
            : run
        );
        const template = checklistTemplates.find((t) => t.stage === room.state && t.active && t.items.length > 0);
        if (template) {
          const runId = `run-${room.id}-${Date.now()}`;
          runs.push({
            id: runId,
            job_id: job.id,
            room_id: room.id,
            job_name: job.name,
            room_name: room.name,
            stage: room.state,
            template_id: template.id,
            template_version: template.version,
            status: "open",
            entered_at: new Date().toISOString(),
            closed_at: null,
            items: template.items.map((item) => ({
              id: `${runId}-${item.id}`,
              run_id: runId,
              template_item_id: item.id,
              text: item.text,
              sort: item.sort,
              answer: "unanswered",
              note: null,
              answered_by: null,
              answered_email: null,
              answered_at: null,
            })),
          });
        }
      }
      persistLocalChecklists(checklistTemplates, runs, checklistEvents);
    }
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
  const showingBlocked = home && view === "blocked";
  const canAnswerChecklist = !!auth || !dbMode;
  const canMoveRooms = canEdit || canAnswerChecklist;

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

  function persistLocalChecklists(templates: ChecklistTemplate[], runs: ChecklistRun[], events: ChecklistEvent[]) {
    setChecklistTemplates(templates);
    setChecklistRuns(runs);
    setChecklistEvents(events);
    if (!dbMode) saveLocalChecklists({ templates, runs, events });
  }

  function answerChecklist(itemId: string, answer: "yes" | "no" | "na", note: string) {
    const now = new Date().toISOString();
    const runs = checklistRuns.map((run) => ({
      ...run,
      items: run.items.map((item) =>
        item.id === itemId
          ? { ...item, answer, note: note || null, answered_email: auth?.email || "preview@local", answered_at: now }
          : item
      ),
    }));
    persistLocalChecklists(checklistTemplates, runs, checklistEvents);
    if (!dbMode) return;
    getSupabaseBrowser()
      ?.rpc("stage_checklist_answer", { p_item_id: itemId, p_answer: answer, p_note: note || null })
      .then(({ error }) => {
        if (error) alert(error.message);
      });
  }

  function saveChecklistTemplate(template: ChecklistTemplate) {
    const templates = checklistTemplates.map((row) => (row.key === template.key ? { ...template, version: row.version + 1 } : row));
    persistLocalChecklists(templates, checklistRuns, checklistEvents);
    if (!dbMode) return;
    getSupabaseBrowser()
      ?.from("stage_checklists")
      .update({ items: template.items, name: template.name, version: template.version + 1, updated_at: new Date().toISOString(), updated_by: auth?.email || "admin" })
      .eq("key", template.key)
      .then(({ error }) => error && alert(error.message));
  }

  function reviewChecklistEvent(eventId: string) {
    const events = checklistEvents.map((event) =>
      event.id === eventId ? { ...event, reviewed_at: new Date().toISOString(), reviewed_by: auth?.email || "admin" } : event
    );
    persistLocalChecklists(checklistTemplates, checklistRuns, events);
    if (!dbMode) return;
    getSupabaseBrowser()
      ?.rpc("stage_checklist_review", { p_event_id: eventId })
      .then(({ error }) => error && alert(error.message));
  }

  function tryAdvanceRoom(job: Job, roomId: string) {
    const room = job.rooms.find((r) => r.id === roomId);
    if (!room) return;
    if (checklistReady && roomHeld(checklistRuns, job.id, roomId, room.state)) {
      const run = openRunFor(checklistRuns, job.id, roomId, room.state);
      alert(`Checklist incomplete: ${unansweredItems(run).length} items left`);
      return;
    }
    saveJob(advanceRoom(job, roomId, data?.templates ?? [], auth?.email || "Shop"), false);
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
    <div className={`min-h-screen bg-canvas md:pb-0 ${!station && !traveler ? "pb-[calc(112px+env(safe-area-inset-bottom))]" : ""}`}>
      <header className="apple-toolbar sticky top-0 z-20 border-b border-line">
        <div className="mx-auto flex max-w-[1440px] items-center gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-ink text-[15px] font-semibold text-white">O</div>
            <div className="min-w-0">
              <div className="text-[16px] font-semibold tracking-[-0.025em]">Ogee Millwork</div>
              <div className="text-[12px] text-muted">{dbMode ? "Shared shop queue" : "Local preview"}</div>
            </div>
          </div>
          <nav className="ml-auto hidden items-center rounded-[12px] bg-fill p-[3px] md:flex">
            {([
              ["today", "Today"],
              ["jobs", "Jobs"],
              ["shop", "Shop Floor"],
              ["bots", "Bots"],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`rounded-[10px] px-3.5 py-2 text-[13px] font-semibold ${primaryView === id && !showingArchive && !jobId ? "bg-white text-ink shadow-[0_1px_2px_rgba(28,28,30,.08)]" : "text-muted"}`}
                onClick={() => openPrimary(id)}
              >
                {label}
              </button>
            ))}
          </nav>
          <div className="relative ml-auto md:ml-0">
            <button
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-[13px] font-semibold shadow-card"
              aria-label="Settings"
              onClick={() => setMenuOpen((v) => !v)}
            >
              {(auth?.email?.[0] ?? "O").toUpperCase()}
            </button>
            {menuOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
                <div className="absolute right-0 top-[48px] z-40 w-[240px] rounded-[18px] bg-white p-2 shadow-dialog">
                  <div className="border-b border-line px-2.5 pb-2 pt-1">
                    <div className="truncate text-[13px] font-semibold">{auth ? auth.email : "Local preview"}</div>
                    <div className="text-[11px] text-muted">{auth ? (showAdminUi ? "Admin" : "Team member") : "Not signed in"}</div>
                  </div>
                  <button className="mt-1 w-full rounded-[10px] px-2.5 py-2 text-left text-[14px] font-medium hover:bg-panel2" onClick={() => { setShowEmployees(true); setMenuOpen(false); }}>Employees</button>
                  <button className="w-full rounded-[10px] px-2.5 py-2 text-left text-[14px] font-medium hover:bg-panel2" onClick={() => { setShowClients(true); setMenuOpen(false); }}>Clients</button>
                  {canEdit && (
                    <button className="w-full rounded-[10px] px-2.5 py-2 text-left text-[14px] font-medium hover:bg-panel2" onClick={() => { setShowTemplates(true); setMenuOpen(false); }}>Task templates</button>
                  )}
                  {(showAdminUi || !auth) && (
                    <button className="w-full rounded-[10px] px-2.5 py-2 text-left text-[14px] font-medium hover:bg-panel2" onClick={() => { setShowChecklists(true); setMenuOpen(false); }}>Stage checklists</button>
                  )}
                  {(showAdminUi || !auth) && (
                    <button className="w-full rounded-[10px] px-2.5 py-2 text-left text-[14px] font-medium hover:bg-panel2" onClick={() => { setMenuOpen(false); router.push("/blocked-or-missed"); }}>Blocked or missed</button>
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
          checklistRuns={checklistRuns}
          canAnswer={canAnswerChecklist}
          onAnswerChecklist={answerChecklist}
        />
      )}

      {traveler && !station && (
        <TravelerView job={data.jobs.find((j) => j.id === traveler.jobId)} roomId={traveler.roomId} />
      )}

      {jobId !== undefined && !station && !traveler && (
        <JobFolder
          job={data.jobs.find((j) => j.id === jobId)}
          canEdit={canEdit}
          canMove={canMoveRooms}
          canAnswer={canAnswerChecklist}
          canOverride={showAdminUi || !auth}
          checklistRuns={checklistRuns}
          onAnswerChecklist={answerChecklist}
          onOverrideMove={(roomId, toState, reason) => {
            const job = data.jobs.find((j) => j.id === jobId);
            if (!job) return;
            const run = openRunFor(checklistRuns, job.id, roomId, job.rooms.find((r) => r.id === roomId)?.state ?? "");
            const events = [
              {
                id: `evt-${Date.now()}`,
                kind: "override",
                job_id: job.id,
                room_id: roomId,
                job_name: job.name,
                room_name: job.rooms.find((r) => r.id === roomId)?.name ?? "",
                stage: job.rooms.find((r) => r.id === roomId)?.state ?? "",
                to_stage: toState,
                reason,
                detail: { unchecked: unansweredItems(run).map((item) => item.text) },
                actor_email: auth?.email || "preview@local",
                created_at: new Date().toISOString(),
                reviewed_at: null,
                reviewed_by: null,
              },
              ...checklistEvents,
            ];
            persistLocalChecklists(checklistTemplates, checklistRuns, events);
            if (dbMode) {
              getSupabaseBrowser()
                ?.rpc("stage_checklist_override_move", {
                  p_job_id: job.id,
                  p_room_id: roomId,
                  p_to_state: toState,
                  p_reason: reason,
                })
                .then(({ error }) => {
                  if (error) alert(error.message);
                  else loadBoard();
                });
              return;
            }
            saveJob(setRoomState(job, roomId, toState, data.templates, auth?.email || "Shop"), false);
          }}
          roomBlocked={(roomId, stage) => checklistReady && roomHeld(checklistRuns, jobId, roomId, stage)}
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

      {home && !showingArchive && !showingBlocked && primaryView === "today" && (
        <SimpleToday
          jobs={activeJobs}
          botsNeedYou={needsAndrewCount(botCards)}
          blockedOrMissed={(showAdminUi || !auth) ? blockedOrMissedCount(checklistRuns, checklistEvents) : null}
          onOpenJob={(id, hash) => router.push(`/job/${encodeURIComponent(id)}${hash ? `#${hash}` : ""}`)}
          onOpenBots={() => {
            setBotsFocusNeeds(true);
            openPrimary("bots");
          }}
          onOpenBlocked={() => router.push("/blocked-or-missed")}
        />
      )}

      {home && !showingArchive && !showingBlocked && primaryView === "jobs" && (
        <JobsList
          jobs={activeJobs}
          archivedCount={archivedJobs.length}
          onOpenJob={(id) => router.push(`/job/${encodeURIComponent(id)}`)}
          onOpenArchive={() => openArchive()}
        />
      )}

      {home && !showingArchive && !showingBlocked && primaryView === "shop" && (
        <ShopFloorBoard
          jobs={activeJobs}
          canEdit={canMoveRooms}
          checklistRuns={checklistRuns}
          canAnswer={canAnswerChecklist}
          onAnswerChecklist={answerChecklist}
          onOpenRoom={(id, roomId) => router.push(`/job/${encodeURIComponent(id)}#room-${encodeURIComponent(roomId)}`)}
          onAdvance={(id, roomId) => {
            const job = data.jobs.find((j) => j.id === id);
            if (!job) return;
            tryAdvanceRoom(job, roomId);
          }}
        />
      )}

      {home && !showingArchive && !showingBlocked && primaryView === "bots" && (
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

      {showingBlocked && (showAdminUi || !auth) && (
        <BlockedOrMissedView
          runs={checklistRuns}
          events={checklistEvents}
          showHistory={showBlockedHistory}
          onToggleHistory={() => setShowBlockedHistory((v) => !v)}
          onReview={reviewChecklistEvent}
        />
      )}
      {showingBlocked && auth && !showAdminUi && (
        <p className="p-6 text-[14px] text-muted">Blocked or missed is available to admins.</p>
      )}

      {!station && !traveler && (
        <button
          type="button"
          aria-label="Add"
          className="fixed bottom-[calc(88px+env(safe-area-inset-bottom))] right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-accent text-[28px] font-semibold text-white shadow-fab md:bottom-6"
          onClick={() => setQuickAdd(true)}
        >
          +
        </button>
      )}

      <nav className="mobile-tabbar fixed inset-x-0 bottom-0 z-30 border-t border-line md:hidden">
        <div className="grid grid-cols-4">
          {([
            ["today", "Today"],
            ["jobs", "Jobs"],
            ["shop", "Shop Floor"],
            ["bots", "Bots"],
          ] as const).map(([id, label]) => {
            const active = primaryView === id && !jobId && !showingArchive;
            return (
              <button
                key={id}
                type="button"
                className={`flex min-h-[58px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${active ? "text-accent" : "text-muted"}`}
                onClick={() => openPrimary(id)}
              >
                <TabIcon id={id} active={active} />
                {label}
              </button>
            );
          })}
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

      {showChecklists && (
        <StageChecklistsDialog
          templates={checklistTemplates}
          onSave={saveChecklistTemplate}
          onClose={() => setShowChecklists(false)}
        />
      )}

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

function TabIcon({ id, active }: { id: "today" | "jobs" | "shop" | "bots" | "archive"; active: boolean }) {
  const stroke = active ? "#0071E3" : "#8E8E93";
  if (id === "today") {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="4" y="5" width="16" height="15" rx="3" stroke={stroke} strokeWidth="1.8" />
        <path d="M8 3.5v3M16 3.5v3M4 10h16" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === "jobs") {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M5 7.5h14M5 12h14M5 16.5h9" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === "shop") {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="3.5" y="5" width="5" height="14" rx="1.5" stroke={stroke} strokeWidth="1.8" />
        <rect x="9.5" y="5" width="5" height="14" rx="1.5" stroke={stroke} strokeWidth="1.8" />
        <rect x="15.5" y="5" width="5" height="14" rx="1.5" stroke={stroke} strokeWidth="1.8" />
      </svg>
    );
  }
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="7.5" stroke={stroke} strokeWidth="1.8" />
      <circle cx="12" cy="12" r="2.2" fill={stroke} />
    </svg>
  );
}
