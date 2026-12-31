import { JOB_STATES, Job, JobState, PIPELINE, Room, StageHistoryEntry, StateTemplate, Subtask } from "./types";

// Rooms walk the pipeline on their own. A room leaves its current state once
// every subtask of that state is done; on entering a state it gets that
// state's template tasks, and states that end up with no work are skipped.

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

export function templatesFor(state: JobState, templates: StateTemplate[]): StateTemplate[] {
  return templates.filter((t) => t.state === state).sort((a, b) => a.sort - b.sort);
}

function tasksIn(subtasks: Subtask[], roomId: string, state: JobState): Subtask[] {
  return subtasks.filter((s) => s.roomId === roomId && (s.state ?? "Discovery") === state);
}

function nextState(state: JobState): JobState {
  return PIPELINE[PIPELINE.indexOf(state) + 1] ?? "Complete";
}

/** Close the open history visit and start a new one for `state`. */
export function enterStage(room: Room, state: JobState, changedBy = "", at = nowIso()): Room {
  const history: StageHistoryEntry[] = [...(room.stageHistory ?? [])];
  const last = history[history.length - 1];
  if (last && !last.exitedAt) {
    history[history.length - 1] = { ...last, exitedAt: at };
  } else if (room.stageEnteredAt && room.state !== state) {
    history.push({
      stage: room.state,
      enteredAt: room.stageEnteredAt,
      exitedAt: at,
      changedBy: changedBy || undefined,
    });
  }
  history.push({ stage: state, enteredAt: at, changedBy: changedBy || undefined });
  const next: Room = { ...room, state, stageEnteredAt: at, stageHistory: history };
  if (state !== "Adjustment") delete next.returnState;
  return next;
}

/** Stamp a room that has never recorded its current stage. */
export function ensureStageStamp(room: Room, at = nowIso()): Room {
  if (room.stageEnteredAt) return room;
  return {
    ...room,
    stageEnteredAt: at,
    stageHistory: room.stageHistory?.length
      ? room.stageHistory
      : [{ stage: room.state, enteredAt: at }],
  };
}

/** Subtasks to add when `room` enters `state`, skipping templates it already has open. */
export function instantiateTemplates(
  subtasks: Subtask[],
  roomId: string,
  state: JobState,
  templates: StateTemplate[]
): Subtask[] {
  const open = new Set(
    subtasks.filter((s) => s.roomId === roomId && !s.done && s.templateId).map((s) => s.templateId)
  );
  return templatesFor(state, templates)
    .filter((t) => !open.has(t.id))
    .map((t) => ({
      id: uid("st"),
      title: t.title,
      employee: t.employee,
      due: "",
      done: false,
      status: "Queued",
      state,
      roomId,
      templateId: t.id,
    }));
}

/** A fresh room at the start of the pipeline, with its Discovery templates. */
export function newRoom(
  name: string,
  templates: StateTemplate[],
  changedBy = ""
): { room: Room; subtasks: Subtask[] } {
  const at = nowIso();
  const room: Room = {
    id: uid("room"),
    name,
    state: PIPELINE[0],
    stageEnteredAt: at,
    stageHistory: [{ stage: PIPELINE[0], enteredAt: at, changedBy: changedBy || undefined }],
    pickList: [],
  };
  return { room, subtasks: instantiateTemplates([], room.id, room.state, templates) };
}

/** Manually put a room in a state (the admin override). */
export function setRoomState(
  job: Job,
  roomId: string,
  state: JobState,
  templates: StateTemplate[],
  changedBy = ""
): Job {
  const room = job.rooms.find((r) => r.id === roomId);
  if (!room || room.state === state) return job;
  const moved: Room =
    state === "Adjustment"
      ? {
          ...enterStage(room, state, changedBy),
          returnState: room.state === "Adjustment" ? room.returnState : room.state,
        }
      : enterStage(room, state, changedBy);
  return {
    ...job,
    rooms: job.rooms.map((r) => (r.id === roomId ? moved : r)),
    subtasks: [...job.subtasks, ...instantiateTemplates(job.subtasks, roomId, state, templates)],
  };
}

function isFinished(tasks: Subtask[]): boolean {
  return tasks.length > 0 && tasks.every((s) => s.done);
}

/** Move every room whose current state's work is all done to its next state. */
export function advanceJob(
  job: Job,
  templates: StateTemplate[],
  changedBy = "",
  holdRoom?: (room: Room) => boolean,
  gatedStages?: Set<string>
): Job {
  let subtasks = job.subtasks;
  const rooms = job.rooms.map((original) => {
    let room = original;
    if (room.state === "Adjustment") {
      if (!isFinished(tasksIn(subtasks, room.id, "Adjustment"))) return room;
      room = enterStage(room, room.returnState ?? PIPELINE[0], changedBy);
    }
    if (holdRoom?.(room)) return room;
    if (room.state === "Complete" || !isFinished(tasksIn(subtasks, room.id, room.state))) return room;
    // Walk forward, adding each state's templates, until a state has open
    // work — states with none are skipped — or the room is Complete.
    // A gated stage with checklist items is never skipped.
    let state: JobState = room.state;
    do {
      state = nextState(state);
      subtasks = [...subtasks, ...instantiateTemplates(subtasks, room.id, state, templates)];
    } while (
      state !== "Complete" &&
      !gatedStages?.has(state) &&
      !tasksIn(subtasks, room.id, state).some((s) => !s.done)
    );
    return enterStage(room, state, changedBy);
  });
  return syncJobState({ ...job, rooms, subtasks });
}

/** Shop-floor / bot: send a room to the next pipeline stage even if work remains. */
export function advanceRoom(
  job: Job,
  roomId: string,
  templates: StateTemplate[],
  changedBy = ""
): Job {
  const room = job.rooms.find((r) => r.id === roomId);
  if (!room || room.state === "Complete") return job;
  if (room.state === "Adjustment") {
    return setRoomState(job, roomId, room.returnState ?? PIPELINE[0], templates, changedBy);
  }
  return setRoomState(job, roomId, nextState(room.state), templates, changedBy);
}

function allComplete(job: Job | undefined): boolean {
  return !!job && job.rooms.length > 0 && job.rooms.every((r) => r.state === "Complete");
}

/**
 * Archive a job at the moment its last room reaches Complete. Comparing with
 * the previous version means a restored, already-finished job stays restored.
 */
export function autoArchive(previous: Job | undefined, next: Job): Job {
  if (next.archived || allComplete(previous) || !allComplete(next)) return next;
  return { ...next, archived: true, archivedAt: new Date().toISOString() };
}

/** Room states in pipeline order (Adjustment last), without repeats. */
export function roomStates(job: Job): JobState[] {
  if (!job.rooms?.length) return [job.state ?? "Discovery"];
  return JOB_STATES.filter((st) => job.rooms.some((r) => r.state === st));
}

/** Keep the job-level state (and its DB column) at the earliest room's state. */
export function syncJobState(job: Job): Job {
  const state = roomStates(job)[0];
  return state === job.state ? job : { ...job, state };
}
