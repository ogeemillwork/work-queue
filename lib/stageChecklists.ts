import { JobState } from "./types";

export const CHECKLIST_KEYS = ["cut", "assembly", "finish", "leaving_shop", "delivery", "install"] as const;
export type ChecklistKey = (typeof CHECKLIST_KEYS)[number];

export const CHECKLIST_STAGE: Record<ChecklistKey, JobState> = {
  cut: "Cut",
  assembly: "Assembly",
  finish: "Finish",
  leaving_shop: "Check Staging",
  delivery: "Shipping",
  install: "Installation",
};

export const STAGE_CHECKLIST_KEY: Partial<Record<JobState, ChecklistKey>> = {
  Cut: "cut",
  Assembly: "assembly",
  Finish: "finish",
  "Check Staging": "leaving_shop",
  Shipping: "delivery",
  Installation: "install",
};

export type ChecklistAnswer = "unanswered" | "yes" | "no" | "na";

export interface ChecklistTemplateItem {
  id: string;
  text: string;
  sort: number;
}

export interface ChecklistTemplate {
  id: string;
  key: ChecklistKey;
  name: string;
  stage: JobState;
  items: ChecklistTemplateItem[];
  version: number;
  active: boolean;
}

export interface ChecklistRunItem {
  id: string;
  run_id: string;
  template_item_id: string;
  text: string;
  sort: number;
  answer: ChecklistAnswer;
  note: string | null;
  answered_by: string | null;
  answered_email: string | null;
  answered_at: string | null;
}

export interface ChecklistRun {
  id: string;
  job_id: string;
  room_id: string;
  job_name: string;
  room_name: string;
  stage: JobState;
  template_id: string | null;
  template_version: number;
  status: "open" | "completed" | "overridden" | "skipped";
  entered_at: string;
  closed_at: string | null;
  items: ChecklistRunItem[];
}

export interface ChecklistEvent {
  id: string;
  kind: string;
  job_id: string | null;
  room_id: string | null;
  job_name: string | null;
  room_name: string | null;
  stage: string | null;
  to_stage: string | null;
  reason: string | null;
  detail: unknown;
  actor_email: string | null;
  created_at: string;
  reviewed_at: string | null;
  reviewed_by: string | null;
}

export const EMPTY_TEMPLATES: ChecklistTemplate[] = CHECKLIST_KEYS.map((key, i) => ({
  id: `local-${key}`,
  key,
  name: key === "leaving_shop" ? "Leaving the shop" : key[0].toUpperCase() + key.slice(1),
  stage: CHECKLIST_STAGE[key],
  items: [],
  version: 1,
  active: true,
}));

/** Local preview only. Production templates ship empty. */
export const SAMPLE_PREVIEW_TEMPLATES: ChecklistTemplate[] = EMPTY_TEMPLATES.map((template) => ({
  ...template,
  items: [
    { id: `${template.key}-s1`, text: `SAMPLE — ${template.name} check 1`, sort: 1 },
    { id: `${template.key}-s2`, text: `SAMPLE — ${template.name} check 2`, sort: 2 },
    { id: `${template.key}-s3`, text: `SAMPLE — ${template.name} check 3`, sort: 3 },
    { id: `${template.key}-s4`, text: `SAMPLE — ${template.name} check 4`, sort: 4 },
    { id: `${template.key}-s5`, text: `SAMPLE — ${template.name} check 5`, sort: 5 },
  ],
}));

const LOCAL_KEY = "ogee-stage-checklists-v1";

export function isChecklistKey(value: string): value is ChecklistKey {
  return (CHECKLIST_KEYS as readonly string[]).includes(value);
}

export function gatedStages(templates: ChecklistTemplate[]): Set<string> {
  return new Set(
    templates.filter((t) => t.active && t.items.length > 0).map((t) => t.stage)
  );
}

export function unansweredItems(run: ChecklistRun | undefined): ChecklistRunItem[] {
  return (run?.items ?? []).filter((item) => item.answer === "unanswered");
}

export function missedItems(run: ChecklistRun | undefined): ChecklistRunItem[] {
  return (run?.items ?? []).filter((item) => item.answer === "no" || item.answer === "na");
}

export function runProgress(run: ChecklistRun | undefined): { done: number; total: number } {
  const total = run?.items.length ?? 0;
  const done = (run?.items ?? []).filter((item) => item.answer !== "unanswered").length;
  return { done, total };
}

export function openRunFor(runs: ChecklistRun[], jobId: string, roomId: string, stage: string): ChecklistRun | undefined {
  return runs.find((run) => run.job_id === jobId && run.room_id === roomId && run.stage === stage && run.status === "open");
}

export function roomHeld(runs: ChecklistRun[], jobId: string, roomId: string, stage: string): boolean {
  const run = openRunFor(runs, jobId, roomId, stage);
  return !!run && unansweredItems(run).length > 0;
}

export function pacificTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-US", { timeZone: "America/Los_Angeles" });
}

export function missingRelation(message: string | undefined): boolean {
  return !!message && /does not exist|schema cache|Could not find/i.test(message);
}

interface LocalBoard {
  templates: ChecklistTemplate[];
  runs: ChecklistRun[];
  events: ChecklistEvent[];
}

function sampleRuns(): ChecklistRun[] {
  const kitchen = SAMPLE_PREVIEW_TEMPLATES.find((t) => t.key === "cut")!;
  const assembly = SAMPLE_PREVIEW_TEMPLATES.find((t) => t.key === "assembly")!;
  const now = new Date().toISOString();
  const cutItems: ChecklistRunItem[] = kitchen.items.map((item, i) => ({
    id: `run-cut-${item.id}`,
    run_id: "run-156-kitchen-cut",
    template_item_id: item.id,
    text: item.text,
    sort: item.sort,
    answer: i === 0 ? "yes" : i === 1 ? "no" : "unanswered",
    note: i === 1 ? "SAMPLE — edge banding not labeled" : null,
    answered_by: i < 2 ? "preview" : null,
    answered_email: i < 2 ? "preview@local" : null,
    answered_at: i < 2 ? now : null,
  }));
  const assemblyItems: ChecklistRunItem[] = assembly.items.map((item) => ({
    id: `run-asm-${item.id}`,
    run_id: "run-156-wellness-assembly",
    template_item_id: item.id,
    text: item.text,
    sort: item.sort,
    answer: "yes",
    note: null,
    answered_by: "preview",
    answered_email: "preview@local",
    answered_at: now,
  }));
  return [
    {
      id: "run-156-kitchen-cut",
      job_id: "156-liberty",
      room_id: "156-kitchen",
      job_name: "156 Liberty Street",
      room_name: "Kitchen",
      stage: "Cut",
      template_id: kitchen.id,
      template_version: 1,
      status: "open",
      entered_at: now,
      closed_at: null,
      items: cutItems,
    },
    {
      id: "run-156-wellness-assembly",
      job_id: "156-liberty",
      room_id: "156-wellness",
      job_name: "156 Liberty Street",
      room_name: "Wellness Bath",
      stage: "Assembly",
      template_id: assembly.id,
      template_version: 1,
      status: "open",
      entered_at: now,
      closed_at: null,
      items: assemblyItems,
    },
  ];
}

function sampleEvents(): ChecklistEvent[] {
  return [
    {
      id: "evt-override-sample",
      kind: "override",
      job_id: "505-montgomery",
      room_id: "505-desk",
      job_name: "505 Montgomery",
      room_name: "Reception Desk",
      stage: "Cut",
      to_stage: "Assembly",
      reason: "SAMPLE — Andrew override for preview",
      detail: { unchecked: ["SAMPLE — Cut check 2", "SAMPLE — Cut check 4"] },
      actor_email: "preview@local",
      created_at: new Date().toISOString(),
      reviewed_at: null,
      reviewed_by: null,
    },
  ];
}

export function loadLocalChecklists(): LocalBoard {
  if (typeof window === "undefined") {
    return { templates: SAMPLE_PREVIEW_TEMPLATES, runs: sampleRuns(), events: sampleEvents() };
  }
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return { templates: SAMPLE_PREVIEW_TEMPLATES, runs: sampleRuns(), events: sampleEvents() };
    const parsed = JSON.parse(raw) as LocalBoard;
    return {
      templates: parsed.templates?.length ? parsed.templates : SAMPLE_PREVIEW_TEMPLATES,
      runs: parsed.runs ?? sampleRuns(),
      events: parsed.events ?? sampleEvents(),
    };
  } catch {
    return { templates: SAMPLE_PREVIEW_TEMPLATES, runs: sampleRuns(), events: sampleEvents() };
  }
}

export function saveLocalChecklists(board: LocalBoard) {
  if (typeof window === "undefined") return;
  localStorage.setItem(LOCAL_KEY, JSON.stringify(board));
}

export function normalizeTemplate(row: Record<string, unknown>): ChecklistTemplate {
  const items = Array.isArray(row.items) ? row.items : [];
  return {
    id: String(row.id ?? ""),
    key: isChecklistKey(String(row.key ?? "")) ? (row.key as ChecklistKey) : "cut",
    name: String(row.name ?? ""),
    stage: String(row.stage ?? "Cut") as JobState,
    items: items.map((item, i) => {
      const rec = item as Record<string, unknown>;
      return { id: String(rec.id ?? `item-${i}`), text: String(rec.text ?? ""), sort: Number(rec.sort ?? i + 1) };
    }),
    version: Number(row.version ?? 1),
    active: row.active !== false,
  };
}
