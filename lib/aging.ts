import { Job, JobState, Room } from "./types";

/** Days a room may sit in a stage before it is treated as stalled. */
export const STAGE_STALL_DAYS: Record<JobState, number> = {
  Discovery: 7,
  Estimate: 7,
  Payment: 10,
  Design: 10,
  Engineering: 10,
  Approval: 7,
  Procurement: 14,
  "Pre-Production": 7,
  "Final Dimensions": 5,
  Production: 7,
  FAB: 5,
  Cut: 3,
  Assembly: 5,
  Finish: 4,
  Pack: 2,
  "Check Staging": 2,
  Shipping: 3,
  Delivered: 3,
  Installation: 5,
  "Finish Coordination": 5,
  Closeout: 7,
  Complete: 999,
  Adjustment: 5,
};

export function daysSince(iso?: string, now = Date.now()): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return null;
  return Math.max(0, Math.floor((now - t) / 86_400_000));
}

export function daysInStage(room: Room, now = Date.now(), fallback?: string): number | null {
  return daysSince(
    room.stageEnteredAt ?? room.stageHistory?.[room.stageHistory.length - 1]?.enteredAt ?? fallback,
    now
  );
}

export function stallThreshold(state: JobState): number {
  return STAGE_STALL_DAYS[state] ?? 7;
}

export function isStalled(room: Room, now = Date.now(), fallback?: string): boolean {
  if (room.state === "Complete") return false;
  const days = daysInStage(room, now, fallback);
  if (days === null) return false;
  return days > stallThreshold(room.state);
}

export function daysOverdue(room: Room, now = Date.now()): number {
  const days = daysInStage(room, now);
  if (days === null) return 0;
  return Math.max(0, days - stallThreshold(room.state));
}

export interface StalledRoom {
  job: Job;
  room: Room;
  days: number;
  threshold: number;
  overdue: number;
}

export function stalledRooms(jobs: Job[], now = Date.now()): StalledRoom[] {
  const out: StalledRoom[] = [];
  for (const job of jobs) {
    if (job.archived) continue;
    for (const room of job.rooms ?? []) {
      if (!isStalled(room, now, job.updatedAt)) continue;
      const days = daysInStage(room, now, job.updatedAt) ?? 0;
      out.push({
        job,
        room,
        days,
        threshold: stallThreshold(room.state),
        overdue: daysOverdue(room, now),
      });
    }
  }
  return out.sort((a, b) => b.overdue - a.overdue || b.days - a.days);
}

export interface StageAverage {
  stage: JobState;
  rooms: number;
  avgDays: number;
  stalled: number;
}

/** Average days currently spent in each occupied stage, plus stall counts. */
export function stageAverages(jobs: Job[], now = Date.now()): StageAverage[] {
  const buckets = new Map<JobState, { total: number; rooms: number; stalled: number }>();
  for (const job of jobs) {
    if (job.archived) continue;
    for (const room of job.rooms ?? []) {
      if (room.state === "Complete") continue;
      const days = daysInStage(room, now, job.updatedAt);
      if (days === null) continue;
      const cur = buckets.get(room.state) ?? { total: 0, rooms: 0, stalled: 0 };
      cur.total += days;
      cur.rooms += 1;
      if (isStalled(room, now, job.updatedAt)) cur.stalled += 1;
      buckets.set(room.state, cur);
    }
  }
  return Array.from(buckets.entries())
    .map(([stage, v]) => ({
      stage,
      rooms: v.rooms,
      avgDays: v.rooms ? Math.round((v.total / v.rooms) * 10) / 10 : 0,
      stalled: v.stalled,
    }))
    .sort((a, b) => b.avgDays - a.avgDays);
}

export function formatDays(days: number | null): string {
  if (days === null) return "—";
  if (days === 0) return "today";
  if (days === 1) return "1 day";
  return `${days} days`;
}
