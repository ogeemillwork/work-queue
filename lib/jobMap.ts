import { Job } from "./types";

/** Map a jobs-table row onto the frontend Job shape. Extra v2 fields pass through. */
export function jobFromRow(row: Record<string, unknown>): Job {
  const { client_phone, client_email, archived_at, states: _legacyStates, blocker_history, ...rest } = row;
  return {
    ...(rest as unknown as Job),
    clientPhone: (client_phone as string) ?? "",
    clientEmail: (client_email as string) ?? "",
    state: ((rest.state as Job["state"]) ?? "Discovery") as Job["state"],
    rooms: (rest.rooms as Job["rooms"]) ?? [],
    archived: (rest.archived as boolean) ?? false,
    archivedAt: (archived_at as string) ?? "",
    blocker: (rest.blocker as Job["blocker"]) ?? undefined,
    blockerHistory: (blocker_history as Job["blockerHistory"]) ?? (rest.blockerHistory as Job["blockerHistory"]) ?? undefined,
    approvals: Array.isArray(rest.approvals) ? (rest.approvals as Job["approvals"]) : [],
    activity: Array.isArray(rest.activity) ? (rest.activity as Job["activity"]) : [],
    updatedAt: (rest.updated_at as string) || (rest.updatedAt as string) || "",
  };
}

export function jobBaseRow(job: Job) {
  return {
    id: job.id,
    name: job.name,
    client: job.client ?? "",
    priority: job.priority ?? "Medium",
    status: job.status ?? "Queued",
    lead: job.lead ?? "",
    due: job.due ?? "",
    materials: job.materials ?? "Waiting",
    notes: job.notes ?? "",
    dropbox: job.dropbox ?? "",
    handoff: job.handoff ?? "",
    subtasks: job.subtasks ?? [],
    updated_at: new Date().toISOString(),
  };
}

export function jobExtendedRow(job: Job) {
  return {
    ...jobBaseRow(job),
    client_phone: job.clientPhone ?? "",
    client_email: job.clientEmail ?? "",
    state: job.state ?? "Discovery",
    rooms: job.rooms ?? [],
    archived: job.archived ?? false,
    archived_at: job.archivedAt ?? "",
    blocker: job.blocker ?? null,
    blocker_history: job.blockerHistory ?? [],
    approvals: job.approvals ?? [],
    activity: job.activity ?? [],
  };
}
