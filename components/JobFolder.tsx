"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { applySubtaskStatus } from "@/lib/blockers";
import { patchPickItem } from "@/lib/materials";
import { newRoom, setRoomState } from "@/lib/rooms";
import { defaultGate, flowToStatus, gateReady, materialFlow, savedPhases } from "@/lib/shop";
import { Job, JobState, PIPELINE, StateTemplate } from "@/lib/types";
import { ChecklistRun, openRunFor } from "@/lib/stageChecklists";
import StageChecklist from "./StageChecklist";
import StageOverrideDialog from "./StageOverrideDialog";
import FadeIn from "./FadeIn";
import StageTrack from "./StageTrack";
import { unansweredItems } from "@/lib/stageChecklists";

const SECTIONS = [
  ["next", "Next up"],
  ["rooms", "Rooms"],
  ["tasks", "Tasks"],
  ["materials", "Materials"],
  ["schedule", "Schedule"],
  ["notes", "Notes"],
  ["activity", "Activity"],
] as const;

export default function JobFolder({
  job,
  canEdit,
  canMove,
  canAnswer,
  canOverride,
  checklistRuns,
  onAnswerChecklist,
  onOverrideMove,
  roomBlocked,
  templates,
  employees,
  onSave,
  onEdit,
  onDelete,
  onArchive,
}: {
  job: Job | undefined;
  canEdit: boolean;
  canMove: boolean;
  canAnswer: boolean;
  canOverride: boolean;
  checklistRuns: ChecklistRun[];
  onAnswerChecklist: (itemId: string, answer: "yes" | "no" | "na", note: string) => void;
  onOverrideMove: (roomId: string, toState: JobState, reason: string) => void;
  roomBlocked: (roomId: string, stage: string) => boolean;
  templates: StateTemplate[];
  employees: string[];
  onSave: (job: Job) => void;
  onEdit: (job: Job) => void;
  onDelete: () => void;
  onArchive: (archived: boolean) => void;
}) {
  const [draft, setDraft] = useState<Job | undefined>(job);
  const [newRoomName, setNewRoomName] = useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [overrideRoom, setOverrideRoom] = useState<string | null>(null);

  useEffect(() => {
    setDraft(job);
  }, [job]);

  useEffect(() => {
    const hash = window.location.hash.replace("#", "");
    if (!hash) return;
    const el = document.getElementById(hash);
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [job?.id]);

  if (!job || !draft) {
    return (
      <div className="p-6">
        <p>Job not found.</p>
        <Link href="/" className="font-semibold text-accent">Back</Link>
      </div>
    );
  }

  function save(next: Job) {
    setDraft(next);
    onSave(next);
  }

  const openTasks = draft.subtasks.filter((s) => !s.done);
  const nextUp = [...openTasks]
    .sort((a, b) => Number((b.status ?? "") === "Blocked") - Number((a.status ?? "") === "Blocked") || (a.due || "9999").localeCompare(b.due || "9999"))
    .slice(0, 3);

  return (
    <FadeIn>
    <div className="mx-auto max-w-[760px] px-4 pb-[calc(160px+env(safe-area-inset-bottom))] pt-4">
      <Link href="/" className="inline-flex min-h-[44px] items-center text-[13px] font-semibold text-accent">← Jobs</Link>

      <header className="mt-1">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-[28px] font-semibold tracking-[-0.03em]">{draft.name}</h1>
            <p className="text-[14px] text-muted">{draft.client || "No client"}</p>
          </div>
          {canEdit && (
            <button type="button" className="min-h-[44px] rounded-full bg-accent px-4 text-[14px] font-semibold text-white" onClick={() => onEdit(draft)}>
              Edit
            </button>
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-2 text-[13px]">
          {draft.clientPhone && <a className="rounded-full bg-white px-3 py-2 font-semibold ring-1 ring-black/[0.06]" href={`tel:${draft.clientPhone}`}>{draft.clientPhone}</a>}
          {draft.clientEmail && <a className="rounded-full bg-white px-3 py-2 font-semibold ring-1 ring-black/[0.06]" href={`mailto:${draft.clientEmail}`}>{draft.clientEmail}</a>}
          <span className="rounded-full bg-white px-3 py-2 ring-1 ring-black/[0.06]">Lead {draft.lead || "—"}</span>
          <span className="rounded-full bg-white px-3 py-2 ring-1 ring-black/[0.06]">Due {draft.due || "—"}</span>
          <span className="rounded-full bg-white px-3 py-2 ring-1 ring-black/[0.06]">{draft.priority}</span>
        </div>
      </header>

      <nav className="sticky top-[72px] z-10 mt-4 flex gap-2 overflow-x-auto bg-canvas/90 py-2 backdrop-blur">
        {SECTIONS.map(([id, label]) => (
          <a key={id} href={`#${id}`} className="shrink-0 rounded-full bg-white px-3 py-2 text-[13px] font-semibold ring-1 ring-black/[0.06]">
            {label}
          </a>
        ))}
      </nav>

      <Section id="next" title="Next up">
        {nextUp.length === 0 && <p className="text-[14px] text-muted">Nothing here right now.</p>}
        {nextUp.map((task) => (
          <TaskRow key={task.id} task={task} canEdit={canEdit} onToggle={() => save({ ...draft, subtasks: draft.subtasks.map((s) => s.id === task.id ? applySubtaskStatus(s, "Complete") : s) })} />
        ))}
      </Section>

      <Section id="rooms" title="Rooms">
        {draft.rooms.map((room) => {
          const gate = defaultGate(room);
          return (
            <article key={`${room.id}-${room.state}`} id={`room-${room.id}`} className="stage-move mb-3 rounded-[16px] bg-panel2 p-3">
              <div className="flex items-start justify-between gap-2">
                {canEdit ? (
                  <input
                    className="apple-focus min-h-[44px] min-w-0 flex-1 rounded-[12px] bg-white px-3 text-[16px] font-semibold"
                    value={room.name}
                    onChange={(e) => save({ ...draft, rooms: draft.rooms.map((r) => (r.id === room.id ? { ...r, name: e.target.value } : r)) })}
                  />
                ) : (
                  <div className="text-[16px] font-semibold">{room.name}</div>
                )}
              </div>
              <StageTrack state={room.state} />
              {(canEdit || canMove) && (
                <div className="mt-2 grid gap-2">
                  {room.state !== "Complete" && (
                    <button
                      type="button"
                      className="pressable min-h-[44px] w-full rounded-full bg-accent text-[14px] font-semibold text-white disabled:opacity-50"
                      disabled={roomBlocked(room.id, room.state)}
                      onClick={() => {
                        if (roomBlocked(room.id, room.state)) return;
                        const i = PIPELINE.indexOf(room.state);
                        const next = room.state === "Adjustment" ? room.returnState ?? "Discovery" : PIPELINE[i + 1] ?? "Complete";
                        save(setRoomState(draft, room.id, next, templates));
                      }}
                    >
                      {roomBlocked(room.id, room.state) ? "Checklist incomplete" : "Move forward"}
                    </button>
                  )}
                  {canOverride && roomBlocked(room.id, room.state) && (
                    <button
                      type="button"
                      className="min-h-[44px] w-full rounded-full bg-panel2 text-[14px] font-semibold"
                      onClick={() => setOverrideRoom(room.id)}
                    >
                      Override and move
                    </button>
                  )}
                  {canEdit && (
                    <select
                      className="min-h-[44px] w-full rounded-[12px] bg-white px-3 text-[16px]"
                      value={room.state}
                      onChange={(e) => save(setRoomState(draft, room.id, e.target.value as JobState, templates))}
                    >
                      {[...PIPELINE, "Adjustment" as JobState].map((st) => <option key={st}>{st}</option>)}
                    </select>
                  )}
                </div>
              )}
              <StageChecklist
                run={openRunFor(checklistRuns, draft.id, room.id, room.state)}
                canAnswer={canAnswer}
                onAnswer={onAnswerChecklist}
              />
              <div className="mt-2 flex flex-wrap gap-2">
                {([
                  ["drawingsApproved", "Drawings"],
                  ["fieldDims", "Field dims"],
                  ["materialsOnHand", "Materials"],
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    disabled={!canEdit}
                    className={`min-h-[44px] rounded-full px-3 text-[12px] font-semibold ${gate[key] ? "bg-white text-ink ring-1 ring-black/[0.06]" : "bg-white/70 text-muted ring-1 ring-black/[0.06]"}`}
                    onClick={() =>
                      save({
                        ...draft,
                        rooms: draft.rooms.map((r) =>
                          r.id === room.id ? { ...r, release: { ...gate, [key]: !gate[key] } } : r
                        ),
                      })
                    }
                  >
                    {label} {gate[key] ? "✓" : "·"}
                  </button>
                ))}
                {gateReady(gate) && <span className="self-center text-[12px] font-semibold text-muted">Ready</span>}
              </div>
              <div className="mt-2 grid gap-1">
                {draft.subtasks.filter((s) => s.roomId === room.id).map((task) => (
                  <TaskRow key={task.id} task={task} canEdit={canEdit} onToggle={() => save({ ...draft, subtasks: draft.subtasks.map((s) => s.id === task.id ? applySubtaskStatus(s, s.done ? "Queued" : "Complete") : s) })} />
                ))}
              </div>
            </article>
          );
        })}
        {canEdit && (
          <div className="flex gap-2">
            <input className="apple-focus min-h-[44px] flex-1 rounded-[12px] bg-panel2 px-3 text-[16px]" placeholder="New room" value={newRoomName} onChange={(e) => setNewRoomName(e.target.value)} />
            <button
              type="button"
              className="min-h-[44px] rounded-full bg-ink px-4 text-[14px] font-semibold text-white"
              onClick={() => {
                const name = newRoomName.trim();
                if (!name) return;
                const created = newRoom(name, templates);
                save({ ...draft, rooms: [...draft.rooms, created.room], subtasks: [...draft.subtasks, ...created.subtasks] });
                setNewRoomName("");
              }}
            >
              Add room
            </button>
          </div>
        )}
      </Section>

      <Section id="tasks" title="All tasks">
        {draft.subtasks.length === 0 && <p className="text-[14px] text-muted">Nothing here right now.</p>}
        {draft.subtasks.map((task) => (
          <div key={task.id} className="border-b border-black/[0.06] py-2 last:border-0">
            <TaskRow task={task} canEdit={canEdit} onToggle={() => save({ ...draft, subtasks: draft.subtasks.map((s) => s.id === task.id ? applySubtaskStatus(s, s.done ? "Queued" : "Complete") : s) })} />
            {canEdit && (
              <select
                className="mt-1 min-h-[44px] w-full rounded-[12px] bg-panel2 px-3 text-[16px]"
                value={task.employee}
                onChange={(e) => save({ ...draft, subtasks: draft.subtasks.map((s) => s.id === task.id ? { ...s, employee: e.target.value } : s) })}
              >
                <option value="">Unassigned</option>
                {employees.map((emp) => <option key={emp}>{emp}</option>)}
              </select>
            )}
          </div>
        ))}
        {canEdit && (
          <div className="mt-3 flex gap-2">
            <input className="apple-focus min-h-[44px] flex-1 rounded-[12px] bg-panel2 px-3 text-[16px]" placeholder="Add task" value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} />
            <button
              type="button"
              className="min-h-[44px] rounded-full bg-accent px-4 text-[14px] font-semibold text-white"
              onClick={() => {
                if (!taskTitle.trim()) return;
                const room = draft.rooms[0];
                save({
                  ...draft,
                  subtasks: [...draft.subtasks, { id: `st-${Date.now()}`, title: taskTitle.trim(), employee: "", due: "", done: false, status: "Queued", state: room?.state ?? "Discovery", roomId: room?.id }],
                });
                setTaskTitle("");
              }}
            >
              Add
            </button>
          </div>
        )}
      </Section>

      <Section id="materials" title="Materials">
        <p className="text-[14px] font-semibold">{draft.materials}</p>
        {draft.rooms.flatMap((room) => (room.pickList ?? []).map((item) => ({ room, item }))).length === 0 && (
          <p className="mt-2 text-[14px] text-muted">No pick-list items yet.</p>
        )}
        {draft.rooms.flatMap((room) =>
          (room.pickList ?? []).map((item) => {
            const flow = materialFlow(item.status);
            return (
              <div key={item.id} className="mt-2 flex items-center justify-between gap-2 rounded-[12px] bg-panel2 px-3 py-2">
                <div>
                  <div className="text-[14px] font-semibold">{item.name}</div>
                  <div className="text-[12px] text-muted">{room.name} · {flow}</div>
                </div>
                {canEdit && flow !== "Delivered" && (
                  <button
                    type="button"
                    className="min-h-[44px] rounded-full bg-accent px-3 text-[12px] font-semibold text-white"
                    onClick={() => save(patchPickItem(draft, room.id, item.id, { status: flowToStatus(flow === "To Order" ? "On Order" : "Delivered") }))}
                  >
                    {flow === "To Order" ? "Mark ordered" : "Mark delivered"}
                  </button>
                )}
              </div>
            );
          })
        )}
      </Section>

      <Section id="schedule" title="Schedule">
        {draft.rooms.every((room) => savedPhases(room).length === 0) && <p className="text-[14px] text-muted">No schedule set.</p>}
        {draft.rooms.flatMap((room) =>
          savedPhases(room).map((phase) => (
            <div key={phase.id} className="border-b border-black/[0.06] py-2 text-[13px] last:border-0">
              <div className="font-semibold">{room.name} · {phase.phase}</div>
              <div className="text-muted tabular-nums">{phase.start} → {phase.end} · {phase.employee || "Unassigned"}</div>
            </div>
          ))
        )}
      </Section>

      <Section id="notes" title="Notes & files">
        {canEdit ? (
          <textarea
            className="apple-focus min-h-[96px] w-full rounded-[12px] bg-panel2 px-3 py-2 text-[16px] leading-relaxed"
            value={draft.notes}
            placeholder="Notes"
            onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
            onBlur={() => save(draft)}
          />
        ) : (
          <p className="whitespace-pre-wrap text-[14px] leading-relaxed">{draft.notes || "No notes."}</p>
        )}
        {canEdit ? (
          <input
            className="apple-focus mt-2 min-h-[44px] w-full rounded-[12px] bg-panel2 px-3 text-[16px]"
            value={draft.dropbox}
            placeholder="Dropbox folder link"
            onChange={(e) => setDraft({ ...draft, dropbox: e.target.value })}
            onBlur={() => save(draft)}
          />
        ) : (
          draft.dropbox && <a className="mt-2 block text-[14px] font-semibold text-accent" href={draft.dropbox}>Dropbox folder</a>
        )}
        {draft.dropbox && canEdit && (
          <a className="mt-2 inline-flex min-h-[44px] items-center text-[14px] font-semibold text-accent" href={draft.dropbox}>
            Open Dropbox folder
          </a>
        )}
        {canEdit ? (
          <textarea
            className="apple-focus mt-2 min-h-[72px] w-full rounded-[12px] bg-panel2 px-3 py-2 text-[16px] leading-relaxed"
            value={draft.handoff}
            placeholder="Handoff notes"
            onChange={(e) => setDraft({ ...draft, handoff: e.target.value })}
            onBlur={() => save(draft)}
          />
        ) : (
          draft.handoff && <p className="mt-2 whitespace-pre-wrap text-[13px] text-muted">{draft.handoff}</p>
        )}
      </Section>

      <Section id="activity" title="Activity">
        {(draft.activity ?? []).length === 0 && <p className="text-[14px] text-muted">Nothing here right now.</p>}
        {(draft.activity ?? []).map((entry) => (
          <div key={entry.id} className="border-b border-black/[0.06] py-2 text-[13px] last:border-0">
            {entry.text}
          </div>
        ))}
      </Section>

      {overrideRoom && draft && (
        <StageOverrideDialog
          title={`${draft.name} · ${draft.rooms.find((r) => r.id === overrideRoom)?.name ?? ""}`}
          unchecked={unansweredItems(openRunFor(checklistRuns, draft.id, overrideRoom, draft.rooms.find((r) => r.id === overrideRoom)?.state ?? "")).map((item) => item.text)}
          onClose={() => setOverrideRoom(null)}
          onConfirm={(reason) => {
            const room = draft.rooms.find((r) => r.id === overrideRoom);
            if (!room) return;
            const i = PIPELINE.indexOf(room.state);
            const next = room.state === "Adjustment" ? room.returnState ?? "Discovery" : PIPELINE[i + 1] ?? "Complete";
            onOverrideMove(room.id, next, reason);
            setOverrideRoom(null);
          }}
        />
      )}

      {canEdit && (
        <div className="mt-4 flex gap-2">
          <button type="button" className="min-h-[44px] flex-1 rounded-full bg-white text-[14px] font-semibold ring-1 ring-black/[0.06]" onClick={() => onArchive(!job.archived)}>
            {job.archived ? "Restore" : "Archive"}
          </button>
          <button type="button" className="min-h-[44px] flex-1 rounded-full bg-[#FFE5E3] text-[14px] font-semibold text-[#D70015]" onClick={onDelete}>
            Delete
          </button>
        </div>
      )}
    </div>
    </FadeIn>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mt-4 scroll-mt-28 rounded-[18px] bg-white p-4 shadow-card ring-1 ring-black/[0.06]">
      <h2 className="mb-2 text-[15px] font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function TaskRow({ task, canEdit, onToggle }: { task: Job["subtasks"][number]; canEdit: boolean; onToggle: () => void }) {
  return (
    <label className="flex min-h-[44px] items-start gap-3 py-1">
      <input type="checkbox" className="mt-1 h-5 w-5 accent-accent" checked={task.done} disabled={!canEdit} onChange={onToggle} />
      <span className={task.done ? "text-muted line-through" : ""}>
        <span className="block text-[14px] font-semibold">{task.title}</span>
        <span className="text-[12px] text-muted">{task.employee || "Unassigned"}{task.due ? ` · ${task.due}` : ""}</span>
      </span>
    </label>
  );
}
