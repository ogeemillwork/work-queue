"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { applySubtaskStatus } from "@/lib/blockers";
import { patchPickItem } from "@/lib/materials";
import { absoluteUrl } from "@/lib/qr";
import { newRoom, setRoomState } from "@/lib/rooms";
import { customerUpdateDraft, defaultGate, flowToStatus, gateReady, materialFlow, savedPhases } from "@/lib/shop";
import { Job, JobState, PIPELINE, StateTemplate } from "@/lib/types";
import PickListSection from "./PickListSection";
import ReleaseGate from "./ReleaseGate";
import SegmentedControl from "./SegmentedControl";
import StageTrack from "./StageTrack";

type Tab = "details" | "rooms" | "schedule" | "materials" | "tasks" | "approvals";

const STANDARD_TASKS = [
  "Confirm drawings approved",
  "Confirm field dimensions",
  "Pull hardware and sheet goods",
  "Cut / CNC",
  "Assemble and fit",
  "Finish / spray",
  "QC and pack",
];

function Field({ label, value }: { label: string; value?: string }) {
  return (
    <div>
      <div className="text-[11px] font-medium text-muted">{label}</div>
      <div className="mt-0.5 text-[14px] font-semibold">{value || "—"}</div>
    </div>
  );
}

export default function JobFolder({
  job,
  canEdit,
  templates,
  onSave,
  onEdit,
  onDelete,
  onArchive,
}: {
  job: Job | undefined;
  canEdit: boolean;
  templates: StateTemplate[];
  onSave: (job: Job) => void;
  onEdit: (job: Job) => void;
  onDelete: () => void;
  onArchive: (archived: boolean) => void;
}) {
  const [tab, setTab] = useState<Tab>("details");
  const [draft, setDraft] = useState<Job | undefined>(job);
  const [copied, setCopied] = useState("");
  const [newRoomName, setNewRoomName] = useState("");

  useEffect(() => {
    setDraft(job);
  }, [job]);

  if (!job || !draft) {
    return (
      <div className="p-6">
        <p>Job not found.</p>
        <Link href="/" className="font-semibold text-accent">
          Back
        </Link>
      </div>
    );
  }

  function save(next: Job) {
    setDraft(next);
    onSave(next);
  }

  function releaseRoom(roomId: string) {
    if (!draft) return;
    const room = draft.rooms.find((r) => r.id === roomId);
    if (!room || !gateReady(defaultGate(room))) return;
    let next = setRoomState(draft, roomId, "Cut", templates, "Shop");
    next = {
      ...next,
      rooms: next.rooms.map((r) => (r.id === roomId ? { ...r, releasedToShop: true } : r)),
      activity: [...(next.activity ?? []), { id: `act-${Date.now()}`, at: new Date().toISOString(), text: `Released ${room.name} to the shop.` }],
    };
    save(next);
  }

  function applyTemplate(roomId: string) {
    if (!draft) return;
    const room = draft.rooms.find((r) => r.id === roomId);
    if (!room) return;
    const existing = new Set(draft.subtasks.filter((s) => s.roomId === roomId).map((s) => s.title));
    const added = STANDARD_TASKS.filter((t) => !existing.has(t)).map((title, i) => ({
      id: `st-${Date.now()}-${i}`,
      title,
      employee: "",
      due: "",
      done: false,
      status: "Queued" as const,
      state: room.state,
      roomId,
    }));
    save({ ...draft, subtasks: [...draft.subtasks, ...added] });
  }

  function addRoom() {
    if (!draft) return;
    const name = newRoomName.trim();
    if (!name) return;
    const created = newRoom(name, templates);
    save({ ...draft, rooms: [...draft.rooms, created.room], subtasks: [...draft.subtasks, ...created.subtasks] });
    setNewRoomName("");
  }

  function createApproval(roomId: string) {
    if (!draft) return;
    const room = draft.rooms.find((r) => r.id === roomId);
    if (!room) return;
    const token = `approve-${draft.id}-${roomId}-${Date.now().toString(36)}`;
    save({
      ...draft,
      approvals: [
        ...(draft.approvals ?? []),
        {
          token,
          roomId,
          title: `${room.name} drawings & selections`,
          status: "Pending",
          createdAt: new Date().toISOString(),
        },
      ],
      activity: [
        ...(draft.activity ?? []),
        { id: `act-${Date.now()}`, at: new Date().toISOString(), text: `Created approval link for ${room.name}.` },
      ],
    });
  }

  const rooms = draft.rooms ?? [];
  const tasks = draft.subtasks ?? [];

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-5 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/" className="inline-flex min-h-[44px] items-center text-[13px] font-semibold text-accent">
            ← Today
          </Link>
          <h2 className="mt-1 text-[28px] font-semibold tracking-[-0.03em]">{draft.name}</h2>
          <p className="text-[14px] text-muted">{draft.client || "No client"}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canEdit && (
            <button type="button" className="rounded-full bg-accent px-3 py-1.5 text-[13px] font-semibold text-white" onClick={() => onEdit(draft)}>
              Edit Job
            </button>
          )}
          {canEdit && (
            <button type="button" className="rounded-full bg-white px-3 py-1.5 text-[13px] font-semibold ring-1 ring-black/[0.06]" onClick={() => onArchive(!job.archived)}>
              {job.archived ? "Restore" : "Archive"}
            </button>
          )}
          {canEdit && (
            <button type="button" className="rounded-full bg-[#FFE5E3] px-3 py-1.5 text-[13px] font-semibold text-[#D70015]" onClick={onDelete}>
              Delete
            </button>
          )}
        </div>
      </div>

      <section className="mt-4 rounded-[18px] bg-white p-4 shadow-card ring-1 ring-black/[0.06]">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Client" value={draft.client} />
          <Field label="Phone" value={draft.clientPhone} />
          <Field label="Email" value={draft.clientEmail} />
          <Field label="Lead" value={draft.lead} />
          <Field label="Due" value={draft.due} />
          <Field label="Priority" value={draft.priority} />
          <Field label="Materials" value={draft.materials} />
          <Field label="Status" value={draft.status} />
        </div>
        {draft.notes && <p className="mt-3 whitespace-pre-wrap text-[14px] leading-relaxed">{draft.notes}</p>}
        {draft.dropbox && (
          <a href={draft.dropbox} target="_blank" rel="noreferrer" className="mt-2 block text-[13px] font-semibold text-accent">
            Dropbox folder
          </a>
        )}
        {draft.handoff && <p className="mt-2 whitespace-pre-wrap text-[13px] text-muted">{draft.handoff}</p>}
      </section>

      <div className="mt-4 overflow-x-auto">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { id: "details", label: "Details" },
            { id: "rooms", label: "Rooms & Release" },
            { id: "schedule", label: "Phase Schedule" },
            { id: "materials", label: "Materials" },
            { id: "tasks", label: "Tasks" },
            { id: "approvals", label: "Approvals & Log" },
          ]}
        />
      </div>

      {tab === "details" && (
        <div className="mt-4 grid gap-3">
          {rooms.length === 0 && <p className="text-[13px] text-muted">Nothing waiting here</p>}
          {rooms.map((room) => (
            <section key={room.id} className="rounded-[18px] bg-white p-4 shadow-card ring-1 ring-black/[0.06]">
              <div className="text-[16px] font-semibold">{room.name}</div>
              <div className="text-[13px] text-muted">{room.state}</div>
              <StageTrack state={room.state} />
              <div className="mt-2 grid gap-1">
                {tasks.filter((t) => t.roomId === room.id).length === 0 && (
                  <p className="text-[13px] text-muted">No tasks on this room.</p>
                )}
                {tasks
                  .filter((t) => t.roomId === room.id)
                  .map((task) => (
                    <div key={task.id} className={`text-[13px] ${task.done ? "text-muted line-through" : ""}`}>
                      {task.title} · {task.employee || "Unassigned"}
                    </div>
                  ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {tab === "rooms" && (
        <div className="mt-4 grid gap-3">
          {rooms.map((room) => {
            const gate = defaultGate(room);
            return (
              <section key={room.id} className="rounded-[18px] bg-white p-4 shadow-card ring-1 ring-black/[0.06]">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  {canEdit ? (
                    <input
                      className="apple-focus rounded-[10px] border-0 bg-panel2 px-2 py-1.5 text-[16px] font-semibold"
                      value={room.name}
                      onChange={(e) =>
                        save({
                          ...draft,
                          rooms: draft.rooms.map((r) => (r.id === room.id ? { ...r, name: e.target.value } : r)),
                        })
                      }
                    />
                  ) : (
                    <h3 className="text-[18px] font-semibold">{room.name}</h3>
                  )}
                  <ReleaseGate room={room} />
                </div>
                {canEdit ? (
                  <select
                    className="mt-2 min-h-[44px] w-full rounded-[10px] bg-panel2 px-2 py-1.5 text-[16px] md:w-auto md:text-[13px]"
                    value={room.state}
                    onChange={(e) => save(setRoomState(draft, room.id, e.target.value as JobState, templates))}
                  >
                    {[...PIPELINE, "Adjustment" as JobState].map((st) => (
                      <option key={st}>{st}</option>
                    ))}
                  </select>
                ) : (
                  <p className="text-[13px] text-muted">{room.state}</p>
                )}
                <StageTrack state={room.state} />
                {canEdit && (
                  <div className="mt-3 grid gap-2 sm:grid-cols-3">
                    {(
                      [
                        ["drawingsApproved", "Drawings Approved"],
                        ["fieldDims", "Field Dims"],
                        ["materialsOnHand", "Materials On Hand"],
                      ] as const
                    ).map(([key, label]) => (
                      <label key={key} className="flex items-center gap-2 rounded-[12px] bg-panel2 px-3 py-2 text-[13px] font-medium">
                        <input
                          type="checkbox"
                          className="accent-accent"
                          checked={gate[key]}
                          onChange={(e) =>
                            save({
                              ...draft,
                              rooms: draft.rooms.map((r) =>
                                r.id === room.id ? { ...r, release: { ...gate, [key]: e.target.checked } } : r
                              ),
                            })
                          }
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                )}
                {canEdit && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="rounded-full bg-accent px-3 py-1.5 text-[13px] font-semibold text-white disabled:opacity-40"
                      disabled={!gateReady(gate)}
                      onClick={() => releaseRoom(room.id)}
                    >
                      Release to Shop
                    </button>
                    <button
                      type="button"
                      className="rounded-full bg-panel2 px-3 py-1.5 text-[13px] font-semibold"
                      onClick={() => applyTemplate(room.id)}
                    >
                      Apply Standard Cabinet Template
                    </button>
                  </div>
                )}
              </section>
            );
          })}
          {canEdit && (
            <div className="flex gap-2">
              <input
                className="apple-focus flex-1 rounded-[12px] border-0 bg-white px-3 py-2 text-[14px] ring-1 ring-black/[0.06]"
                placeholder="New room"
                value={newRoomName}
                onChange={(e) => setNewRoomName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addRoom()}
              />
              <button type="button" className="min-h-[44px] rounded-full bg-accent px-3 py-2 text-[13px] font-semibold text-white" onClick={addRoom}>
                Add room
              </button>
            </div>
          )}
        </div>
      )}

      {tab === "schedule" && (
        <div className="mt-4 overflow-hidden rounded-[16px] bg-white shadow-card ring-1 ring-black/[0.06]">
          {rooms.every((room) => savedPhases(room).length === 0) ? (
            <div className="px-4 py-8 text-center">
              <p className="text-[14px] text-muted">No schedule set</p>
              {canEdit && rooms[0] && (
                <button
                  type="button"
                  className="mt-3 rounded-full bg-accent px-3 py-1.5 text-[13px] font-semibold text-white"
                  onClick={() => {
                    const today = new Date().toISOString().slice(0, 10);
                    save({
                      ...draft,
                      rooms: draft.rooms.map((room) => ({
                        ...room,
                        phases: [
                          {
                            id: `${room.id}-Engineering`,
                            phase: "Engineering",
                            start: today,
                            end: draft.due || today,
                            status: "Active",
                            employee: draft.lead,
                          },
                        ],
                      })),
                    });
                  }}
                >
                  Set dates
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="grid gap-2 p-3 md:hidden">
                {rooms.flatMap((room) =>
                  savedPhases(room).map((phase) => (
                    <div key={phase.id} className="rounded-[12px] bg-panel2 px-3 py-2 text-[13px]">
                      <div className="font-semibold">
                        {room.name} · {phase.phase}
                      </div>
                      <div className="text-muted tabular-nums">
                        {phase.start} → {phase.end} · {phase.status} · {phase.employee || "—"}
                      </div>
                    </div>
                  ))
                )}
              </div>
              <table className="hidden w-full text-left text-[13px] md:table">
                <thead className="bg-panel2 text-muted">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Room</th>
                    <th className="px-3 py-2 font-semibold">Phase</th>
                    <th className="px-3 py-2 font-semibold">Start</th>
                    <th className="px-3 py-2 font-semibold">End</th>
                    <th className="px-3 py-2 font-semibold">Status</th>
                    <th className="px-3 py-2 font-semibold">Worker</th>
                  </tr>
                </thead>
                <tbody>
                  {rooms.flatMap((room) =>
                    savedPhases(room).map((phase) => (
                      <tr key={phase.id} className="border-t border-black/[0.06]">
                        <td className="px-3 py-2">{room.name}</td>
                        <td className="px-3 py-2">{phase.phase}</td>
                        <td className="px-3 py-2 tabular-nums">{phase.start}</td>
                        <td className="px-3 py-2 tabular-nums">{phase.end}</td>
                        <td className="px-3 py-2">{phase.status}</td>
                        <td className="px-3 py-2">{phase.employee || "—"}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </>
          )}
        </div>
      )}

      {tab === "materials" && (
        <div className="mt-4 grid gap-3">
          <section className="rounded-[18px] bg-white p-4 shadow-card ring-1 ring-black/[0.06]">
            <div className="text-[13px] text-muted">Job materials status</div>
            <div className="text-[16px] font-semibold">{draft.materials}</div>
          </section>
          {rooms.map((room) => (
            <section key={room.id} className="rounded-[18px] bg-white p-4 shadow-card ring-1 ring-black/[0.06]">
              <h3 className="text-[15px] font-semibold">{room.name}</h3>
              {(room.pickList ?? []).length === 0 && <p className="mt-2 text-[13px] text-muted">Nothing waiting here</p>}
              {(room.pickList ?? []).map((item) => {
                const flow = materialFlow(item.status);
                return (
                  <div key={item.id} className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-panel2 px-3 py-2">
                    <div>
                      <div className="text-[14px] font-semibold">{item.name}</div>
                      <div className="text-[12px] text-muted">
                        {flow} · {item.vendor || "No vendor"} · {item.qty || "—"} · {item.leadTime || "lead time TBD"}
                      </div>
                    </div>
                    {canEdit && flow !== "Delivered" && (
                      <button
                        type="button"
                        className="rounded-full bg-accent px-3 py-1 text-[12px] font-semibold text-white"
                        onClick={() =>
                          save(patchPickItem(draft, room.id, item.id, { status: flowToStatus(flow === "To Order" ? "On Order" : "Delivered") }))
                        }
                      >
                        {flow === "To Order" ? "Mark Ordered" : "Mark Delivered"}
                      </button>
                    )}
                  </div>
                );
              })}
            </section>
          ))}
          {canEdit && (
            <div className="rounded-[18px] bg-white p-4 shadow-card ring-1 ring-black/[0.06]">
              <PickListSection draft={draft} setDraft={(updater) => setDraft((cur) => (typeof updater === "function" ? updater(cur!) : updater))} />
              <button type="button" className="mt-2 rounded-full bg-accent px-3 py-1.5 text-[13px] font-semibold text-white" onClick={() => save(draft)}>
                Save pick list
              </button>
            </div>
          )}
        </div>
      )}

      {tab === "tasks" && (
        <div className="mt-4 rounded-[18px] bg-white p-4 shadow-card ring-1 ring-black/[0.06]">
          {tasks.length === 0 && <p className="text-[13px] text-muted">Nothing waiting here</p>}
          {tasks.map((task) => (
            <label key={task.id} className="flex items-start gap-2 border-b border-black/[0.06] py-2 last:border-0">
              <input
                type="checkbox"
                className="mt-1 accent-accent"
                checked={task.done}
                disabled={!canEdit}
                onChange={(e) =>
                  save({
                    ...draft,
                    subtasks: draft.subtasks.map((s) => (s.id === task.id ? applySubtaskStatus(s, e.target.checked ? "Complete" : "Queued") : s)),
                  })
                }
              />
              <span className={task.done ? "text-muted line-through" : ""}>
                {task.title}
                <span className="block text-[12px] text-muted">
                  {rooms.find((r) => r.id === task.roomId)?.name || "No room"} · {task.employee || "Unassigned"}
                </span>
              </span>
            </label>
          ))}
        </div>
      )}

      {tab === "approvals" && (
        <div className="mt-4 grid gap-3">
          {canEdit &&
            rooms.map((room) => (
              <button
                key={room.id}
                type="button"
                className="rounded-full bg-white px-3 py-1.5 text-left text-[13px] font-semibold ring-1 ring-black/[0.06]"
                onClick={() => createApproval(room.id)}
              >
                Create approval link · {room.name}
              </button>
            ))}
          {(draft.approvals ?? []).length === 0 && <p className="text-[13px] text-muted">Nothing waiting here</p>}
          {(draft.approvals ?? []).map((approval) => {
            const path = `/approve/${approval.token}`;
            return (
              <section key={approval.token} className="rounded-[18px] bg-white p-4 shadow-card ring-1 ring-black/[0.06]">
                <div className="text-[15px] font-semibold">{approval.title}</div>
                <div className="text-[13px] text-muted">{approval.status}</div>
                <div className="mt-2 break-all text-[12px] text-accent">{absoluteUrl(path)}</div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Link href={path} className="rounded-full bg-accent px-3 py-1.5 text-[13px] font-semibold text-white">
                    Open approval page
                  </Link>
                  <button
                    type="button"
                    className="rounded-full bg-panel2 px-3 py-1.5 text-[13px] font-semibold"
                    onClick={() => {
                      navigator.clipboard?.writeText(absoluteUrl(path)).catch(console.error);
                      setCopied(approval.token);
                    }}
                  >
                    {copied === approval.token ? "Copied" : "Copy link"}
                  </button>
                </div>
              </section>
            );
          })}
          <section className="rounded-[18px] bg-white p-4 shadow-card ring-1 ring-black/[0.06]">
            <h3 className="text-[15px] font-semibold">Drafted customer update</h3>
            <textarea className="mt-2 w-full rounded-[12px] bg-panel2 p-3 text-[13px]" rows={7} readOnly value={customerUpdateDraft(draft)} />
          </section>
          <section className="rounded-[18px] bg-white p-4 shadow-card ring-1 ring-black/[0.06]">
            <h3 className="text-[15px] font-semibold">Activity</h3>
            {(draft.activity ?? []).length === 0 && <p className="mt-2 text-[13px] text-muted">Nothing waiting here</p>}
            {(draft.activity ?? []).map((entry) => (
              <div key={entry.id} className="mt-2 text-[13px]">
                <span className="text-muted tabular-nums">{entry.at ? new Date(entry.at).toLocaleString() : ""}</span> · {entry.text}
              </div>
            ))}
          </section>
        </div>
      )}
    </div>
  );
}
