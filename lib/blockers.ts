import { Blocker, BlockerCategory, Job, Room, Status, Subtask } from "./types";

export function nowIso(): string {
  return new Date().toISOString();
}

export function openBlocker(category: BlockerCategory, note?: string, blockedAt = nowIso()): Blocker {
  const trimmed = note?.trim();
  return trimmed ? { category, note: trimmed, blockedAt } : { category, blockedAt };
}

export function resolveBlocker(blocker: Blocker | undefined, resolvedBy = "", resolvedAt = nowIso()): Blocker | undefined {
  if (!blocker || blocker.resolvedAt) return blocker;
  return { ...blocker, resolvedAt, resolvedBy: resolvedBy || undefined };
}

export function blockerAgeDays(blocker?: Blocker, now = Date.now()): number | null {
  if (!blocker?.blockedAt || blocker.resolvedAt) return null;
  const t = Date.parse(blocker.blockedAt);
  if (Number.isNaN(t)) return null;
  return Math.max(0, Math.floor((now - t) / 86_400_000));
}

export function applySubtaskStatus(
  subtask: Subtask,
  status: Status,
  blocker?: Blocker,
  resolvedBy = ""
): Subtask {
  const next: Subtask = { ...subtask, status, done: status === "Complete" };
  if (status === "Blocked") {
    next.blocker = blocker ?? subtask.blocker ?? openBlocker("Other");
    return next;
  }
  if (subtask.blocker && !subtask.blocker.resolvedAt) {
    const closed = resolveBlocker(subtask.blocker, resolvedBy);
    next.blocker = undefined;
    next.blockerHistory = [...(subtask.blockerHistory ?? []), ...(closed ? [closed] : [])];
  }
  return next;
}

export function applyJobStatus(job: Job, status: Status, blocker?: Blocker, resolvedBy = ""): Job {
  const next: Job = { ...job, status };
  if (status === "Blocked") {
    next.blocker = blocker ?? job.blocker ?? openBlocker("Other");
    return next;
  }
  if (job.blocker && !job.blocker.resolvedAt) {
    const closed = resolveBlocker(job.blocker, resolvedBy);
    next.blocker = undefined;
    next.blockerHistory = [...(job.blockerHistory ?? []), ...(closed ? [closed] : [])];
  }
  return next;
}

export function flagRoomBlocker(job: Job, roomId: string, blocker: Blocker): Job {
  return {
    ...job,
    rooms: job.rooms.map((r) => (r.id === roomId ? { ...r, blocker } : r)),
  };
}

export function resolveRoomBlocker(job: Job, roomId: string, resolvedBy = ""): Job {
  return {
    ...job,
    rooms: job.rooms.map((r) => {
      if (r.id !== roomId || !r.blocker) return r;
      const closed = resolveBlocker(r.blocker, resolvedBy);
      return {
        ...r,
        blocker: undefined,
        blockerHistory: [...(r.blockerHistory ?? []), ...(closed ? [closed] : [])],
      };
    }),
  };
}

export interface ActiveBlocker {
  job: Job;
  kind: "job" | "room" | "subtask";
  room?: Room;
  subtask?: Subtask;
  blocker: Blocker;
}

export function activeBlockers(jobs: Job[]): ActiveBlocker[] {
  const out: ActiveBlocker[] = [];
  for (const job of jobs) {
    if (job.archived) continue;
    if (job.blocker && !job.blocker.resolvedAt) out.push({ job, kind: "job", blocker: job.blocker });
    for (const room of job.rooms ?? []) {
      if (room.blocker && !room.blocker.resolvedAt) out.push({ job, kind: "room", room, blocker: room.blocker });
    }
    for (const subtask of job.subtasks ?? []) {
      const status = subtask.status ?? (subtask.done ? "Complete" : "Queued");
      if (status === "Blocked" && subtask.blocker && !subtask.blocker.resolvedAt) {
        out.push({
          job,
          kind: "subtask",
          room: job.rooms.find((r) => r.id === subtask.roomId),
          subtask,
          blocker: subtask.blocker,
        });
      }
    }
  }
  return out.sort((a, b) => (a.blocker.blockedAt || "").localeCompare(b.blocker.blockedAt || ""));
}
