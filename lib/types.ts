export type Priority = "Urgent" | "High" | "Medium" | "Low";

export type Status = "Queued" | "In Progress" | "Blocked" | "Install" | "Complete";

export type JobState =
  | "Discovery"
  | "Estimate"
  | "Payment"
  | "Design"
  | "Engineering"
  | "Approval"
  | "Procurement"
  | "Pre-Production"
  | "Final Dimensions"
  | "Production"
  | "FAB"
  | "Cut"
  | "Assembly"
  | "Finish"
  | "Pack"
  | "Check Staging"
  | "Shipping"
  | "Delivered"
  | "Installation"
  | "Finish Coordination"
  | "Closeout"
  | "Complete"
  | "Adjustment";

export const JOB_STATES: JobState[] = [
  "Discovery",
  "Estimate",
  "Payment",
  "Design",
  "Engineering",
  "Approval",
  "Procurement",
  "Pre-Production",
  "Final Dimensions",
  "Production",
  "FAB",
  "Cut",
  "Assembly",
  "Finish",
  "Pack",
  "Check Staging",
  "Shipping",
  "Delivered",
  "Installation",
  "Finish Coordination",
  "Closeout",
  "Complete",
  "Adjustment",
];

// Alphabetical listing for pick lists; JOB_STATES stays in pipeline order
// for sorting and the color key.
export const JOB_STATES_ALPHA: JobState[] = [...JOB_STATES].sort((a, b) => a.localeCompare(b));

// The linear room pipeline, Discovery → Complete. Adjustment sits outside
// it: an admin sends a room there by hand and it returns when done.
export const PIPELINE: JobState[] = JOB_STATES.filter((s) => s !== "Adjustment");

export type Materials = "Ready" | "Partial" | "Waiting";

export const BLOCKER_CATEGORIES = [
  "Material Shortage",
  "Client Approval",
  "Drawing Revision",
  "Rework / Damage",
  "Site Not Ready",
  "Other",
] as const;

export type BlockerCategory = (typeof BLOCKER_CATEGORIES)[number];

/** Structured reason a job, room, or subtask is (or was) blocked. */
export interface Blocker {
  category: BlockerCategory;
  note?: string;
  blockedAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
}

export interface StageHistoryEntry {
  stage: JobState;
  enteredAt: string;
  exitedAt?: string;
  changedBy?: string;
}

export type PickCategory = "Sheet goods" | "Hardware" | "Edge banding" | "Finish" | "Custom";

export const PICK_CATEGORIES: PickCategory[] = ["Sheet goods", "Hardware", "Edge banding", "Finish", "Custom"];

export type PickStatus = "Needed" | "Ordered" | "Received" | "Missing";

export const PICK_STATUSES: PickStatus[] = ["Needed", "Ordered", "Received", "Missing"];

export interface PickItem {
  id: string;
  name: string;
  category: PickCategory;
  qty?: string;
  status: PickStatus;
  note?: string;
  vendor?: string;
  leadTime?: string;
}

export type MaterialFlow = "To Order" | "On Order" | "Delivered";

export interface ReleaseGate {
  drawingsApproved: boolean;
  fieldDims: boolean;
  materialsOnHand: boolean;
}

export type PhaseName = "Engineering" | "Cut/CNC" | "Assembly" | "Spraying/Finish" | "QC" | "Install";

export const PHASE_NAMES: PhaseName[] = ["Engineering", "Cut/CNC", "Assembly", "Spraying/Finish", "QC", "Install"];

export interface PhaseBar {
  id: string;
  phase: PhaseName;
  start: string;
  end: string;
  status: "Planned" | "Active" | "Done" | "Slipped";
  employee: string;
}

export interface ApprovalRequest {
  token: string;
  roomId: string;
  title: string;
  status: "Pending" | "Approved" | "Changes Requested";
  createdAt: string;
  respondedAt?: string;
  note?: string;
  signedBy?: string;
}

export interface ActivityEntry {
  id: string;
  at: string;
  text: string;
  by?: string;
}

export interface Subtask {
  id: string;
  title: string;
  employee: string;
  due: string;
  done: boolean;
  /** Workflow column on the work board; `done` mirrors status === "Complete". */
  status?: Status;
  /** Pipeline stage this piece of work belongs to. */
  state?: JobState;
  /** Room of the job this work is for. */
  roomId?: string;
  /** Set when the subtask was created from a state template. */
  templateId?: string;
  /** Active structured blocker while status is Blocked. */
  blocker?: Blocker;
  /** Resolved blockers, newest last. */
  blockerHistory?: Blocker[];
}

/** A room of a job, moving through the pipeline on its own. */
export interface Room {
  id: string;
  name: string;
  state: JobState;
  /** While in Adjustment: the state to go back to once it is done. */
  returnState?: JobState;
  /** ISO timestamp of when the room entered its current pipeline stage. */
  stageEnteredAt?: string;
  /** Closed and open stage visits, oldest first. */
  stageHistory?: StageHistoryEntry[];
  blocker?: Blocker;
  blockerHistory?: Blocker[];
  pickList?: PickItem[];
  release?: ReleaseGate;
  releasedToShop?: boolean;
  phases?: PhaseBar[];
}

/** A task created for a room whenever the room enters `state`. */
export interface StateTemplate {
  id: string;
  state: JobState;
  title: string;
  employee: string;
  sort: number;
}

export interface Job {
  id: string;
  name: string;
  client: string;
  clientPhone?: string;
  clientEmail?: string;
  priority: Priority;
  status: Status;
  /** Fallback pipeline state, shown only while a job has no open subtasks. */
  state?: JobState;
  lead: string;
  due: string;
  materials: Materials;
  notes: string;
  dropbox: string;
  handoff: string;
  rooms: Room[];
  subtasks: Subtask[];
  /** Off the board and on the archive page; set when every room finishes. */
  archived?: boolean;
  /** ISO timestamp of when the job was archived. */
  archivedAt?: string;
  blocker?: Blocker;
  blockerHistory?: Blocker[];
  approvals?: ApprovalRequest[];
  activity?: ActivityEntry[];
  /** ISO timestamp from the jobs table, used when a room has no stage start. */
  updatedAt?: string;
}

export interface BoardData {
  employees: string[];
  employeeEmails: Record<string, string>;
  clients: string[];
  priorities: Priority[];
  statuses: Status[];
  templates: StateTemplate[];
  jobs: Job[];
}

// Work board order: Blocked is last because it renders as a full-width strip
// below the four workflow columns.
export const COLUMNS: Status[] = ["Queued", "In Progress", "Install", "Complete", "Blocked"];

export interface Profile {
  id: string;
  email: string;
  approved: boolean;
  is_admin: boolean;
  created_at?: string;
}

export interface BoardAuth {
  token: string;
  userId: string;
  email: string;
  isAdmin: boolean;
  signOut: () => void;
}
