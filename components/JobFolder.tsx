"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { applySubtaskStatus } from "@/lib/blockers";
import { patchPickItem } from "@/lib/materials";
import { absoluteUrl } from "@/lib/qr";
import { setRoomState } from "@/lib/rooms";
import { customerUpdateDraft, defaultGate, defaultPhases, flowToStatus, gateReady, materialFlow } from "@/lib/shop";
import { Job, MaterialFlow, StateTemplate } from "@/lib/types";
import PickListSection from "./PickListSection";
import ReleaseGate from "./ReleaseGate";
import SegmentedControl from "./SegmentedControl";
import StageTrack from "./StageTrack";

type Tab = "rooms" | "schedule" | "materials" | "tasks" | "approvals";

const STANDARD_TASKS = [
  "Confirm drawings approved",
  "Confirm field dimensions",
  "Pull hardware and sheet goods",
  "Cut / CNC",
  "Assemble and fit",
  "Finish / spray",
  "QC and pack",
];

export default function JobFolder({
  job,
  canEdit,
  templates,
  onSave,
  onDelete,
  onArchive,
}: {
  job: Job | undefined;
  canEdit: boolean;
  templates: StateTemplate[];
  onSave: (job: Job) => void;
  onDelete: () => void;
  onArchive: (archived: boolean) => void;
}) {
  const [tab, setTab] = useState<Tab>("rooms");
  const [draft, setDraft] = useState<Job | undefined>(job);
  const [copied, setCopied] = useState("");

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

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-5 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/" className="text-[13px] font-semibold text-accent">
            ← Today
          </Link>
          <h2 className="mt-1 text-[28px] font-semibold tracking-[-0.03em]">{draft.name}</h2>
          <p className="text-[14px] text-muted">{draft.client || "No client"}</p>
        </div>
        {canEdit && (
          <div className="flex gap-2">
            <button type="button" className="rounded-full bg-white px-3 py-1.5 text-[13px] font-semibold ring-1 ring-black/[0.06]" onClick={() => onArchive(!job.archived)}>
              {job.archived ? "Restore" : "Archive"}
            </button>
            <button type="button" className="rounded-full bg-[#FFE5E3] px-3 py-1.5 text-[13px] font-semibold text-[#D70015]" onClick={onDelete}>
              Delete
            </button>
          </div>
        )}
      </div>

      <div className="mt-4 overflow-x-auto">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { id: "rooms", label: "Rooms & Release" },
            { id: "schedule", label: "Phase Schedule" },
            { id: "materials", label: "Materials" },
            { id: "tasks", label: "Tasks" },
            { id: "approvals", label: "Approvals & Log" },
          ]}
        />
      </div>

      {tab === "rooms" && (
        <div className="mt-4 grid gap-3">
          {draft.rooms.map((room) => {
            const gate = defaultGate(room);
            return (
              <section key={room.id} className="rounded-[18px] bg-white p-4 shadow-card ring-1 ring-black/[0.06]">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-[18px] font-semibold">{room.name}</h3>
                    <p className="text-[13px] text-muted">{room.state}</p>
                  </div>
                  <ReleaseGate room={room} />
                </div>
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
        </div>
      )}

      {tab === "schedule" && (
        <div className="mt-4 overflow-hidden rounded-[16px] bg-white shadow-card ring-1 ring-black/[0.06]">
          <table className="w-full text-left text-[13px]">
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
              {draft.rooms.flatMap((room) =>
                defaultPhases(room, draft.lead).map((phase) => (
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
        </div>
      )}

      {tab === "materials" && (
        <div className="mt-4 grid gap-3">
          {draft.rooms.map((room) => (
            <section key={room.id} className="rounded-[18px] bg-white p-4 shadow-card ring-1 ring-black/[0.06]">
              <h3 className="text-[15px] font-semibold">{room.name}</h3>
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
          {draft.subtasks.map((task) => (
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
                <span className="block text-[12px] text-muted">{task.employee || "Unassigned"}</span>
              </span>
            </label>
          ))}
        </div>
      )}

      {tab === "approvals" && (
        <div className="mt-4 grid gap-3">
          {canEdit &&
            draft.rooms.map((room) => (
              <button
                key={room.id}
                type="button"
                className="rounded-full bg-white px-3 py-1.5 text-left text-[13px] font-semibold ring-1 ring-black/[0.06]"
                onClick={() => createApproval(room.id)}
              >
                Create approval link · {room.name}
              </button>
            ))}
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
            <button
              type="button"
              className="mt-2 rounded-full bg-panel2 px-3 py-1.5 text-[13px] font-semibold"
              onClick={() => navigator.clipboard?.writeText(customerUpdateDraft(draft)).catch(console.error)}
            >
              Copy update
            </button>
          </section>
          <section className="rounded-[18px] bg-white p-4 shadow-card ring-1 ring-black/[0.06]">
            <h3 className="text-[15px] font-semibold">Activity</h3>
            {(draft.activity ?? []).length === 0 && <p className="mt-2 text-[13px] text-muted">No activity yet.</p>}
            {(draft.activity ?? []).map((entry) => (
              <div key={entry.id} className="mt-2 text-[13px]">
                <span className="text-muted tabular-nums">{new Date(entry.at).toLocaleString()}</span> · {entry.text}
              </div>
            ))}
          </section>
        </div>
      )}
    </div>
  );
}
