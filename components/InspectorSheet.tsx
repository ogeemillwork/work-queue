"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { daysInStage, formatDays } from "@/lib/aging";
import { applySubtaskStatus, flagRoomBlocker, openBlocker, resolveRoomBlocker } from "@/lib/blockers";
import { absoluteUrl, stationPath, travelerPath } from "@/lib/qr";
import { advanceRoom } from "@/lib/rooms";
import { BLOCKER_CATEGORIES, BlockerCategory, Job, StateTemplate } from "@/lib/types";
import DaysBadge from "./DaysBadge";
import PickListSection from "./PickListSection";
import QrCode from "./QrCode";
import SegmentedControl from "./SegmentedControl";
import StageTrack from "./StageTrack";

type Tab = "overview" | "picklist" | "blocker" | "qr";

export default function InspectorSheet({
  job,
  roomId,
  templates,
  canEdit,
  changedBy,
  onSave,
  onOpenJobPage,
  onEdit,
  onClose,
}: {
  job: Job;
  roomId?: string;
  templates: StateTemplate[];
  canEdit: boolean;
  changedBy: string;
  onSave: (job: Job) => void;
  onOpenJobPage: () => void;
  onEdit: (job: Job) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<Tab>("overview");
  const [draft, setDraft] = useState<Job>(job);
  const room = draft.rooms.find((r) => r.id === roomId) ?? draft.rooms[0];

  useEffect(() => {
    setDraft(job);
  }, [job]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function save(next: Job) {
    setDraft(next);
    onSave(next);
  }

  const tasks = room ? draft.subtasks.filter((s) => s.roomId === room.id) : [];

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/20 apple-ease" onMouseDown={onClose}>
      <aside
        className="sheet-safe flex h-full w-full flex-col bg-white shadow-sheet md:max-w-[440px]"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-black/[0.06] px-5 py-4">
          <div className="min-w-0">
            <div className="text-[12px] font-medium text-muted">{draft.name}</div>
            <h2 className="truncate text-[22px] font-semibold tracking-[-0.022em]">{room?.name ?? "Job"}</h2>
          </div>
          <button
            type="button"
            className="min-h-[44px] rounded-full bg-panel2 px-3 py-1.5 text-[13px] font-semibold text-muted apple-ease hover:text-ink"
            onClick={onClose}
          >
            Close
          </button>
        </div>

        <div className="border-b border-black/[0.06] px-5 py-3">
          <SegmentedControl
            value={tab}
            onChange={setTab}
            options={[
              { id: "overview", label: "Overview" },
              { id: "picklist", label: "Pick List" },
              { id: "blocker", label: "Blocker" },
              { id: "qr", label: "QR / Station" },
            ]}
          />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {tab === "overview" && room && (
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <DaysBadge room={room} large />
                <span className="text-[13px] text-muted">{formatDays(daysInStage(room))} in {room.state}</span>
              </div>
              <StageTrack state={room.state} />
              <p className="mt-4 text-[13px] leading-relaxed text-muted">{draft.client || "No client"}</p>
              {canEdit && (
                <div className="mt-4 grid gap-2">
                  <button
                    type="button"
                    className="rounded-[12px] bg-accent py-3 text-[15px] font-semibold text-white apple-ease hover:bg-[#0077ED]"
                    onClick={() => save(advanceRoom(draft, room.id, templates, changedBy))}
                    disabled={room.state === "Complete"}
                  >
                    Advance to next stage
                  </button>
                  <button
                    type="button"
                    className="rounded-[12px] bg-panel2 py-3 text-[15px] font-semibold text-ink"
                    onClick={onOpenJobPage}
                  >
                    Open Job Folder
                  </button>
                  <button
                    type="button"
                    className="rounded-[12px] bg-white py-3 text-[15px] font-semibold text-ink ring-1 ring-black/[0.06]"
                    onClick={() => onEdit(draft)}
                  >
                    Edit Job
                  </button>
                </div>
              )}
              <h3 className="mt-6 text-[13px] font-semibold text-muted">Tasks</h3>
              <div className="mt-2 grid gap-1.5">
                {tasks.length === 0 && <p className="text-[13px] text-muted">No tasks on this room.</p>}
                {tasks.map((s) => (
                  <label key={s.id} className="flex items-start gap-2 rounded-[12px] bg-panel2 px-3 py-2.5 text-[14px]">
                    <input
                      type="checkbox"
                      className="mt-0.5 accent-accent"
                      checked={s.done}
                      disabled={!canEdit}
                      onChange={(e) =>
                        save({
                          ...draft,
                          subtasks: draft.subtasks.map((t) =>
                            t.id === s.id ? applySubtaskStatus(t, e.target.checked ? "Complete" : "Queued") : t
                          ),
                        })
                      }
                    />
                    <span className={s.done ? "text-muted line-through" : ""}>
                      {s.title}
                      <span className="mt-0.5 block text-[12px] text-muted">{s.employee || "Unassigned"}</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {tab === "picklist" && (
            <fieldset disabled={!canEdit}>
              <PickListSection
                draft={draft}
                setDraft={(updater) => {
                  setDraft((current) => {
                    const next = typeof updater === "function" ? updater(current) : updater;
                    onSave(next);
                    return next;
                  });
                }}
              />
            </fieldset>
          )}

          {tab === "blocker" && room && (
            <BlockerTab
              job={draft}
              roomId={room.id}
              canEdit={canEdit}
              changedBy={changedBy}
              onSave={save}
            />
          )}

          {tab === "qr" && room && (
            <div className="text-center">
              <div className="mx-auto inline-block rounded-[16px] bg-white p-3 shadow-card ring-1 ring-black/[0.06]">
                <QrCode value={absoluteUrl(stationPath(draft.id, room.id))} size={196} />
              </div>
              <p className="mt-3 text-[13px] text-muted">Scan to open the shop-floor station.</p>
              <div className="mt-4 grid gap-2">
                <Link
                  href={stationPath(draft.id, room.id)}
                  className="rounded-[12px] bg-accent py-3 text-[15px] font-semibold text-white"
                >
                  Open station
                </Link>
                <Link
                  href={travelerPath(draft.id, room.id)}
                  className="rounded-[12px] bg-panel2 py-3 text-[15px] font-semibold text-ink"
                >
                  Open traveler
                </Link>
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

function BlockerTab({
  job,
  roomId,
  canEdit,
  changedBy,
  onSave,
}: {
  job: Job;
  roomId: string;
  canEdit: boolean;
  changedBy: string;
  onSave: (job: Job) => void;
}) {
  const room = job.rooms.find((r) => r.id === roomId);
  const [category, setCategory] = useState<BlockerCategory>("Material Shortage");
  const [note, setNote] = useState("");
  if (!room) return null;
  const active = room.blocker && !room.blocker.resolvedAt;

  return (
    <div>
      {active ? (
        <div className="rounded-[14px] bg-[#FFF5F4] px-4 py-3">
          <div className="text-[15px] font-semibold text-[#D70015]">{room.blocker?.category}</div>
          {room.blocker?.note && <p className="mt-1 text-[13px] text-muted">{room.blocker.note}</p>}
          {canEdit && (
            <button
              type="button"
              className="mt-3 rounded-[12px] bg-ok px-4 py-2 text-[14px] font-semibold text-white"
              onClick={() => onSave(resolveRoomBlocker(job, room.id, changedBy))}
            >
              Clear blocker
            </button>
          )}
        </div>
      ) : (
        <p className="text-[14px] text-muted">This room is not blocked.</p>
      )}
      {canEdit && !active && (
        <div className="mt-4 grid gap-3">
          <label className="grid gap-1 text-[13px] font-medium">
            Category
            <select
              className="apple-focus rounded-[12px] border-0 bg-panel2 px-3 py-2.5"
              value={category}
              onChange={(e) => setCategory(e.target.value as BlockerCategory)}
            >
              {BLOCKER_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-[13px] font-medium">
            Note
            <textarea
              className="apple-focus rounded-[12px] border-0 bg-panel2 px-3 py-2.5"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="rounded-[12px] bg-[#FF3B30] py-3 text-[15px] font-semibold text-white"
            onClick={() => onSave(flagRoomBlocker(job, room.id, openBlocker(category, note)))}
          >
            Flag blocker
          </button>
        </div>
      )}
    </div>
  );
}
