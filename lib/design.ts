import { Job, JobState } from "./types";

export type StageTone = {
  fg: string;
  bg: string;
  column: string;
  bar: string;
};

// One refined hue per pipeline stage. Used for chips, kanban columns, and progress.
export const STAGE_TONES: Record<JobState, StageTone> = {
  Discovery: { fg: "#3A3A3C", bg: "#EEEEF0", column: "#F4F4F6", bar: "#8E8E93" },
  Estimate: { fg: "#0B6E99", bg: "#E5F6FC", column: "#F1FAFD", bar: "#32ADE6" },
  Payment: { fg: "#9A6700", bg: "#FFF4D6", column: "#FFF9EB", bar: "#FF9F0A" },
  Design: { fg: "#0A6E8A", bg: "#E4F7FB", column: "#F0FBFD", bar: "#64D2FF" },
  Engineering: { fg: "#0B5CAD", bg: "#E6F1FC", column: "#F2F8FD", bar: "#0A84FF" },
  Approval: { fg: "#3D4DB7", bg: "#EBEDFB", column: "#F4F5FC", bar: "#5E5CE6" },
  Procurement: { fg: "#6B3FA0", bg: "#F3EAFB", column: "#F8F3FC", bar: "#BF5AF2" },
  "Pre-Production": { fg: "#7A3E9D", bg: "#F6EAFB", column: "#FAF3FC", bar: "#DA8FFF" },
  "Final Dimensions": { fg: "#8A3D86", bg: "#F8EAF7", column: "#FBF3FA", bar: "#FF7AD9" },
  Production: { fg: "#9B2D6F", bg: "#FBEAF3", column: "#FDF3F8", bar: "#FF6482" },
  FAB: { fg: "#B4235A", bg: "#FDEAF1", column: "#FEF4F8", bar: "#FF375F" },
  Cut: { fg: "#C2410C", bg: "#FFEEE6", column: "#FFF6F1", bar: "#FF6B35" },
  Assembly: { fg: "#C05600", bg: "#FFF0E0", column: "#FFF7EF", bar: "#FF9F0A" },
  Finish: { fg: "#A15C00", bg: "#FFF4DC", column: "#FFF9EC", bar: "#FFB340" },
  Pack: { fg: "#8A6A00", bg: "#FFF6D6", column: "#FFFBEA", bar: "#FFD60A" },
  "Check Staging": { fg: "#5B7A00", bg: "#F3F8D8", column: "#F8FBEA", bar: "#A8D408" },
  Shipping: { fg: "#8A6D00", bg: "#FFF5CC", column: "#FFFBE6", bar: "#FFD426" },
  Delivered: { fg: "#3D7A12", bg: "#EAF6DC", column: "#F4FAEC", bar: "#7AC143" },
  Installation: { fg: "#1F7A3A", bg: "#E5F6EB", column: "#F1FAF4", bar: "#30D158" },
  "Finish Coordination": { fg: "#0F766E", bg: "#E4F6F4", column: "#F0FBFA", bar: "#40C8C0" },
  Closeout: { fg: "#0F6E6A", bg: "#E3F5F3", column: "#F0FAF9", bar: "#2BB5AE" },
  Complete: { fg: "#1B7A34", bg: "#E3F6E8", column: "#F0FAF3", bar: "#34C759" },
  Adjustment: { fg: "#C41E16", bg: "#FDECEA", column: "#FEF4F3", bar: "#FF3B30" },
};

export function stageTone(state: JobState | string): StageTone {
  return STAGE_TONES[state as JobState] ?? STAGE_TONES.Discovery;
}

export function jobProgress(job: Job): { done: number; total: number; pct: number } {
  const total = job.subtasks.length;
  const done = job.subtasks.filter((s) => s.done).length;
  return { done, total, pct: total ? Math.round((done / total) * 100) : 0 };
}

export function uniqueRoomStates(job: Job): JobState[] {
  const seen = new Set<JobState>();
  const states: JobState[] = [];
  for (const room of job.rooms) {
    if (seen.has(room.state)) continue;
    seen.add(room.state);
    states.push(room.state);
  }
  return states;
}

export function formatDue(due: string): string {
  if (!due) return "No due date";
  const date = new Date(`${due}T00:00:00`);
  if (Number.isNaN(date.getTime())) return due;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function dueTone(due: string, today = new Date().toISOString().slice(0, 10)): "overdue" | "soon" | "later" | "none" {
  if (!due) return "none";
  if (due < today) return "overdue";
  const soon = new Date(`${today}T00:00:00`);
  soon.setDate(soon.getDate() + 7);
  if (due <= soon.toISOString().slice(0, 10)) return "soon";
  return "later";
}
