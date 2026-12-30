import { Job } from "./types";

export type JobWebhookEvent =
  | "job.blocked"
  | "room.blocked"
  | "subtask.blocked"
  | "stage.changed"
  | "job.completed";

export interface JobWebhookPayload {
  event: JobWebhookEvent;
  at: string;
  job: { id: string; name: string; client: string; status: string; state?: string };
  room?: { id: string; name: string; state: string };
  subtask?: { id: string; title: string };
  detail?: string;
}

function jobRef(job: Job) {
  return { id: job.id, name: job.name, client: job.client, status: job.status, state: job.state };
}

/** Diff a save into the events Grok Bot (or any listener) should hear about. */
export function jobWebhookEvents(before: Job | null, after: Job): JobWebhookPayload[] {
  const at = new Date().toISOString();
  const events: JobWebhookPayload[] = [];
  const prev = before;

  if (after.status === "Blocked" && prev?.status !== "Blocked") {
    events.push({
      event: "job.blocked",
      at,
      job: jobRef(after),
      detail: after.blocker?.category,
    });
  }

  const prevRooms = new Map((prev?.rooms ?? []).map((r) => [r.id, r]));
  for (const room of after.rooms ?? []) {
    const was = prevRooms.get(room.id);
    if (was && was.state !== room.state) {
      events.push({
        event: "stage.changed",
        at,
        job: jobRef(after),
        room: { id: room.id, name: room.name, state: room.state },
        detail: `${was.state} → ${room.state}`,
      });
    }
    if (room.blocker && !room.blocker.resolvedAt && (!was?.blocker || was.blocker.resolvedAt)) {
      events.push({
        event: "room.blocked",
        at,
        job: jobRef(after),
        room: { id: room.id, name: room.name, state: room.state },
        detail: room.blocker.category,
      });
    }
  }

  const prevTasks = new Map((prev?.subtasks ?? []).map((s) => [s.id, s]));
  for (const sub of after.subtasks ?? []) {
    const was = prevTasks.get(sub.id);
    const status = sub.status ?? (sub.done ? "Complete" : "Queued");
    const prevStatus = was ? was.status ?? (was.done ? "Complete" : "Queued") : undefined;
    if (status === "Blocked" && prevStatus !== "Blocked") {
      events.push({
        event: "subtask.blocked",
        at,
        job: jobRef(after),
        room: after.rooms.find((r) => r.id === sub.roomId)
          ? {
              id: sub.roomId!,
              name: after.rooms.find((r) => r.id === sub.roomId)!.name,
              state: after.rooms.find((r) => r.id === sub.roomId)!.state,
            }
          : undefined,
        subtask: { id: sub.id, title: sub.title },
        detail: sub.blocker?.category,
      });
    }
  }

  const wasComplete =
    !!prev &&
    (prev.status === "Complete" ||
      (prev.rooms.length > 0 && prev.rooms.every((r) => r.state === "Complete")) ||
      !!prev.archived);
  const isComplete =
    after.status === "Complete" ||
    (after.rooms.length > 0 && after.rooms.every((r) => r.state === "Complete")) ||
    !!after.archived;
  if (isComplete && !wasComplete) {
    events.push({ event: "job.completed", at, job: jobRef(after) });
  }

  return events;
}

/** Best-effort POST to WEBHOOK_URL. No-ops when the env var is unset. */
export async function sendJobWebhooks(before: Job | null, after: Job): Promise<void> {
  const url = process.env.WEBHOOK_URL;
  if (!url) return;
  const events = jobWebhookEvents(before, after);
  if (events.length === 0) return;
  const secret = process.env.WEBHOOK_SECRET;
  for (const payload of events) {
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (secret) headers["X-Webhook-Secret"] = secret;
      const res = await fetch(url, { method: "POST", headers, body: JSON.stringify(payload) });
      if (!res.ok) console.error("webhook: error", res.status, await res.text(), payload.event);
      else console.log("webhook: sent", payload.event, after.id);
    } catch (err) {
      console.error("webhook: send failed", err, payload.event);
    }
  }
}
