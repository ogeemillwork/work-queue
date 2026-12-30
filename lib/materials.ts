import { Job, Materials, PickItem, PickStatus, Room } from "./types";

export function roomPickList(room: Room): PickItem[] {
  return room.pickList ?? [];
}

export function jobPickItems(job: Job): { room: Room; item: PickItem }[] {
  const out: { room: Room; item: PickItem }[] = [];
  for (const room of job.rooms ?? []) {
    for (const item of roomPickList(room)) out.push({ room, item });
  }
  return out;
}

export function jobHasPickList(job: Job): boolean {
  return (job.rooms ?? []).some((r) => (r.pickList?.length ?? 0) > 0);
}

/** Derive Ready / Partial / Waiting from pick-list statuses. */
export function materialsFromPickList(items: PickItem[]): Materials {
  if (items.length === 0) return "Waiting";
  const received = items.filter((i) => i.status === "Received").length;
  if (received === items.length) return "Ready";
  const progressed = items.some((i) => i.status === "Received" || i.status === "Ordered");
  if (progressed || received > 0) return "Partial";
  return "Waiting";
}

/**
 * When a job has any pick-list items, keep `materials` in sync with them.
 * Jobs without a pick list keep their stored materials value.
 */
export function syncMaterials(job: Job): Job {
  if (!jobHasPickList(job)) return job;
  const items = jobPickItems(job).map((x) => x.item);
  const materials = materialsFromPickList(items);
  return materials === job.materials ? job : { ...job, materials };
}

export function patchPickItem(job: Job, roomId: string, itemId: string, patch: Partial<PickItem>): Job {
  const rooms = job.rooms.map((room) => {
    if (room.id !== roomId) return room;
    return {
      ...room,
      pickList: (room.pickList ?? []).map((item) => (item.id === itemId ? { ...item, ...patch } : item)),
    };
  });
  return syncMaterials({ ...job, rooms });
}

export function addPickItem(job: Job, roomId: string, item: PickItem): Job {
  const rooms = job.rooms.map((room) =>
    room.id === roomId ? { ...room, pickList: [...(room.pickList ?? []), item] } : room
  );
  return syncMaterials({ ...job, rooms });
}

export function removePickItem(job: Job, roomId: string, itemId: string): Job {
  const rooms = job.rooms.map((room) =>
    room.id === roomId ? { ...room, pickList: (room.pickList ?? []).filter((i) => i.id !== itemId) } : room
  );
  return syncMaterials({ ...job, rooms });
}

export interface MissingPart {
  job: Job;
  room: Room;
  item: PickItem;
}

const OPEN_STATUSES: PickStatus[] = ["Needed", "Ordered", "Missing"];

/** Unreceived pick-list items across active jobs, Missing first. */
export function missingParts(jobs: Job[]): MissingPart[] {
  const rank: Record<PickStatus, number> = { Missing: 0, Needed: 1, Ordered: 2, Received: 3 };
  const out: MissingPart[] = [];
  for (const job of jobs) {
    if (job.archived) continue;
    for (const room of job.rooms ?? []) {
      for (const item of room.pickList ?? []) {
        if (OPEN_STATUSES.includes(item.status)) out.push({ job, room, item });
      }
    }
  }
  return out.sort(
    (a, b) =>
      rank[a.item.status] - rank[b.item.status] ||
      a.job.name.localeCompare(b.job.name) ||
      a.room.name.localeCompare(b.room.name) ||
      a.item.name.localeCompare(b.item.name)
  );
}

export function missingPartsText(parts: MissingPart[]): string {
  if (parts.length === 0) return "No missing or unreceived parts.";
  const lines = ["OGEE Millwork — Missing Parts", ""];
  let current = "";
  for (const { job, room, item } of parts) {
    const header = `${job.name} · ${room.name}`;
    if (header !== current) {
      if (current) lines.push("");
      lines.push(header);
      current = header;
    }
    const qty = item.qty ? ` (${item.qty})` : "";
    const note = item.note ? ` — ${item.note}` : "";
    lines.push(`- [${item.status}] ${item.category}: ${item.name}${qty}${note}`);
  }
  return lines.join("\n");
}

export function missingPartsCsv(parts: MissingPart[]): string {
  const rows = [["Job", "Client", "Room", "Category", "Item", "Qty", "Status", "Note"]];
  for (const { job, room, item } of parts) {
    rows.push([
      job.name,
      job.client,
      room.name,
      item.category,
      item.name,
      item.qty ?? "",
      item.status,
      item.note ?? "",
    ]);
  }
  return rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
}
