import { isStalled } from "./aging";
import { jobPickItems } from "./materials";
import {
  ApprovalRequest,
  Job,
  JobState,
  MaterialFlow,
  PHASE_NAMES,
  PhaseBar,
  PhaseName,
  PickItem,
  PickStatus,
  ReleaseGate,
  Room,
} from "./types";

export const PREPROD_COLUMNS = ["Intake", "Field Dims", "Engineering", "Client Approval", "Ready to Release"] as const;
export const SHOP_COLUMNS = ["Cut/CNC", "Assembly", "Spraying/Finish", "QC", "Install"] as const;

export type PreprodColumn = (typeof PREPROD_COLUMNS)[number];
export type ShopColumn = (typeof SHOP_COLUMNS)[number];

export function materialFlow(status: PickStatus): MaterialFlow {
  if (status === "Received") return "Delivered";
  if (status === "Ordered") return "On Order";
  return "To Order";
}

export function flowToStatus(flow: MaterialFlow): PickStatus {
  if (flow === "Delivered") return "Received";
  if (flow === "On Order") return "Ordered";
  return "Needed";
}

export function defaultGate(room: Room): ReleaseGate {
  if (room.release) return room.release;
  const shop = ["Cut", "FAB", "Production", "Assembly", "Shipping", "Pack", "Check Staging", "Delivered", "Installation", "Finish Coordination", "Closeout", "Complete"].includes(
    room.state
  );
  return {
    drawingsApproved: shop || room.state === "Approval" || room.state === "Pre-Production" || room.state === "Procurement",
    fieldDims: shop || room.state === "Pre-Production" || room.state === "Procurement",
    materialsOnHand: shop,
  };
}

export function gateReady(gate: ReleaseGate): boolean {
  return gate.drawingsApproved && gate.fieldDims && gate.materialsOnHand;
}

export function preprodColumn(room: Room): PreprodColumn | null {
  const s = room.state;
  if (["Discovery", "Estimate", "Payment", "Design"].includes(s)) return "Intake";
  if (s === "Final Dimensions") return "Field Dims";
  if (s === "Engineering") return "Engineering";
  if (s === "Approval") return "Client Approval";
  if (s === "Procurement" || s === "Pre-Production") return "Ready to Release";
  return null;
}

export function shopColumn(room: Room): ShopColumn | null {
  const s = room.state;
  if (s === "Cut" || s === "FAB" || s === "Production") return "Cut/CNC";
  if (s === "Assembly") return "Assembly";
  if (s === "Finish Coordination") return "Spraying/Finish";
  if (s === "Pack" || s === "Check Staging" || s === "Shipping") return "QC";
  if (s === "Delivered" || s === "Installation" || s === "Closeout" || s === "Adjustment") return "Install";
  return null;
}

export function phaseForState(state: JobState): PhaseName {
  if (["Discovery", "Estimate", "Payment", "Design", "Engineering", "Approval", "Procurement", "Pre-Production", "Final Dimensions"].includes(state)) {
    return "Engineering";
  }
  if (state === "Cut" || state === "FAB" || state === "Production") return "Cut/CNC";
  if (state === "Assembly") return "Assembly";
  if (state === "Finish Coordination") return "Spraying/Finish";
  if (state === "Pack" || state === "Check Staging" || state === "Shipping") return "QC";
  return "Install";
}

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function defaultPhases(room: Room, lead = ""): PhaseBar[] {
  if (room.phases?.length) return room.phases;
  const current = phaseForState(room.state);
  const start = new Date();
  start.setDate(start.getDate() - 10);
  return PHASE_NAMES.map((phase, i) => {
    const s = new Date(start);
    s.setDate(start.getDate() + i * 5);
    const e = new Date(s);
    e.setDate(s.getDate() + 4);
    const idx = PHASE_NAMES.indexOf(current);
    return {
      id: `${room.id}-${phase}`,
      phase,
      start: isoDate(s),
      end: isoDate(e),
      status: i < idx ? "Done" : i === idx ? "Active" : "Planned",
      employee: lead,
    };
  });
}

export type BottleneckCause =
  | "Waiting on Engineering"
  | "Waiting on Client Approval/Selections"
  | "Waiting on Field Dims"
  | "Waiting on Materials"
  | "Shop Floor Aging";

export function bottleneckCause(job: Job, room: Room): BottleneckCause {
  const blocker = room.blocker && !room.blocker.resolvedAt ? room.blocker : job.blocker && !job.blocker.resolvedAt ? job.blocker : undefined;
  if (blocker?.category === "Drawing Revision" || room.state === "Engineering") return "Waiting on Engineering";
  if (blocker?.category === "Client Approval" || room.state === "Approval") return "Waiting on Client Approval/Selections";
  if (room.state === "Final Dimensions") return "Waiting on Field Dims";
  if (blocker?.category === "Material Shortage" || job.materials !== "Ready") return "Waiting on Materials";
  return "Shop Floor Aging";
}

export function pendingApprovals(jobs: Job[]): { job: Job; approval: ApprovalRequest }[] {
  const out: { job: Job; approval: ApprovalRequest }[] = [];
  for (const job of jobs) {
    if (job.archived) continue;
    for (const approval of job.approvals ?? []) {
      if (approval.status === "Pending") out.push({ job, approval });
    }
  }
  return out;
}

export function findApproval(jobs: Job[], token: string): { job: Job; approval: ApprovalRequest } | null {
  for (const job of jobs) {
    const approval = (job.approvals ?? []).find((a) => a.token === token);
    if (approval) return { job, approval };
  }
  return null;
}

export function unorderedMaterials(jobs: Job[]): { job: Job; room: Room; item: PickItem }[] {
  return jobs
    .filter((j) => !j.archived)
    .flatMap((job) => jobPickItems(job).map(({ room, item }) => ({ job, room, item })))
    .filter(({ item }) => item.status === "Needed" || item.status === "Missing");
}

export function agingRooms(jobs: Job[]) {
  return jobs.flatMap((job) =>
    job.archived ? [] : job.rooms.filter((room) => isStalled(room)).map((room) => ({ job, room }))
  );
}

export function customerUpdateDraft(job: Job, room?: Room): string {
  const target = room ?? job.rooms[0];
  return `Hi ${job.client || "there"},\n\nQuick update on ${job.name}${target ? ` — ${target.name}` : ""}: we are currently in ${target?.state ?? job.state ?? "production"}. ${
    job.materials === "Ready" ? "Materials are on hand." : "We are still tracking a few materials."
  }\n\nReply here or use the approval link if anything needs a decision.\n\n— OGEE Millwork`;
}
