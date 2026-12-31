"use client";

import Link from "next/link";
import { useState } from "react";
import { daysInStage, formatDays, isStalled } from "@/lib/aging";
import { applySubtaskStatus, flagRoomBlocker, openBlocker, resolveRoomBlocker } from "@/lib/blockers";
import { advanceRoom } from "@/lib/rooms";
import { BlockerCategory, Job, StateTemplate } from "@/lib/types";
import BlockerDialog from "./BlockerDialog";
import DaysBadge from "./DaysBadge";
import QrCode from "./QrCode";
import StageTrack from "./StageTrack";
import StageChecklist from "./StageChecklist";
import { ChecklistRun, openRunFor } from "@/lib/stageChecklists";
import { absoluteUrl, stationPath, travelerPath } from "@/lib/qr";

export default function StationView({
  job,
  roomId,
  templates,
  canEdit,
  changedBy,
  onSave,
  checklistRuns = [],
  canAnswer = false,
  onAnswerChecklist,
}: {
  job: Job | undefined;
  roomId: string;
  templates: StateTemplate[];
  canEdit: boolean;
  changedBy: string;
  onSave: (job: Job) => void;
  checklistRuns?: ChecklistRun[];
  canAnswer?: boolean;
  onAnswerChecklist?: (itemId: string, answer: "yes" | "no" | "na", note: string) => void;
}) {
  const [blocking, setBlocking] = useState(false);
  const room = job?.rooms.find((r) => r.id === roomId);

  if (!job || !room) {
    return (
      <div className="p-6">
        <p className="text-[15px]">Room not found.</p>
        <Link href="/" className="mt-2 inline-block font-semibold text-accent">
          Back to Queue
        </Link>
      </div>
    );
  }

  const currentJob = job;
  const currentRoom = room;
  const openTasks = currentJob.subtasks.filter(
    (s) => s.roomId === currentRoom.id && (s.state ?? "Discovery") === currentRoom.state && !s.done
  );
  const current = openTasks[0];
  const days = daysInStage(currentRoom);

  function save(next: Job) {
    onSave(next);
  }

  function checkOff() {
    if (!current) return;
    save({
      ...currentJob,
      subtasks: currentJob.subtasks.map((s) => (s.id === current.id ? applySubtaskStatus(s, "Complete") : s)),
    });
  }

  function advance() {
    const run = openRunFor(checklistRuns, currentJob.id, currentRoom.id, currentRoom.state);
    if (run?.items.some((item) => item.answer === "unanswered")) {
      return;
    }
    save(advanceRoom(currentJob, currentRoom.id, templates, changedBy));
  }

  function flag(category: BlockerCategory, note: string) {
    save(flagRoomBlocker(currentJob, currentRoom.id, openBlocker(category, note)));
    setBlocking(false);
  }

  return (
    <main className="mx-auto flex min-h-[calc(100vh-72px)] w-full max-w-[520px] flex-col gap-3 px-4 py-5">
      <div className="flex items-center justify-between gap-2">
        <Link href="/" className="rounded-full bg-white px-3 py-2 text-[14px] font-semibold shadow-card ring-1 ring-black/[0.06]">
          Queue
        </Link>
        <Link
          href={travelerPath(currentJob.id, currentRoom.id)}
          className="rounded-full bg-white px-3 py-2 text-[14px] font-semibold shadow-card ring-1 ring-black/[0.06]"
        >
          Traveler
        </Link>
      </div>

      <section className="rounded-[22px] bg-white p-5 shadow-card ring-1 ring-black/[0.06]">
        <div className="text-[13px] font-medium text-muted">{currentJob.name}</div>
        <h1 className="mt-1 text-[32px] font-semibold tracking-[-0.03em]">{currentRoom.name}</h1>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <DaysBadge room={currentRoom} large />
          {isStalled(currentRoom) && (
            <span className="text-[13px] font-medium text-[#D70015]">{formatDays(days)} — past threshold</span>
          )}
        </div>
        <StageTrack state={currentRoom.state} />
        {onAnswerChecklist && (
          <StageChecklist
            run={openRunFor(checklistRuns, currentJob.id, currentRoom.id, currentRoom.state)}
            canAnswer={canAnswer}
            onAnswer={onAnswerChecklist}
          />
        )}
        {currentRoom.blocker && !currentRoom.blocker.resolvedAt && (
          <div className="mt-4 rounded-[14px] bg-[#FFF5F4] px-3 py-2.5">
            <div className="font-semibold text-[#D70015]">{currentRoom.blocker.category}</div>
            {currentRoom.blocker.note && <div className="mt-0.5 text-[13px] text-muted">{currentRoom.blocker.note}</div>}
          </div>
        )}
      </section>

      <section className="rounded-[22px] bg-white p-5 shadow-card ring-1 ring-black/[0.06]">
        <h2 className="text-[13px] font-semibold text-muted">Current work</h2>
        {current ? (
          <>
            <div className="mt-2 text-[24px] font-semibold leading-snug tracking-[-0.02em]">{current.title}</div>
            <div className="mt-1 text-[15px] text-muted">{current.employee || "Unassigned"}</div>
            {canEdit && (
              <button
                className="mt-5 w-full rounded-[16px] bg-accent py-4 text-[18px] font-semibold text-white apple-ease"
                onClick={checkOff}
              >
                Check off this task
              </button>
            )}
          </>
        ) : (
          <p className="mt-2 text-[15px] text-muted">No open tasks in {currentRoom.state}.</p>
        )}
      </section>

      {canEdit && (
        <section className="grid gap-2">
          <button
            className="w-full rounded-[16px] bg-white py-4 text-[18px] font-semibold shadow-card ring-1 ring-black/[0.06]"
            onClick={advance}
            disabled={currentRoom.state === "Complete"}
          >
            Advance to next stage
          </button>
          {currentRoom.blocker && !currentRoom.blocker.resolvedAt ? (
            <button
              className="w-full rounded-[16px] bg-ok py-4 text-[18px] font-semibold text-white"
              onClick={() => save(resolveRoomBlocker(currentJob, currentRoom.id, changedBy))}
            >
              Clear blocker
            </button>
          ) : (
            <button
              className="w-full rounded-[16px] bg-[#FF3B30] py-4 text-[18px] font-semibold text-white"
              onClick={() => setBlocking(true)}
            >
              Flag blocker
            </button>
          )}
        </section>
      )}

      <section className="flex items-center gap-3 rounded-[22px] bg-white p-4 shadow-card ring-1 ring-black/[0.06]">
        <QrCode value={absoluteUrl(stationPath(currentJob.id, currentRoom.id))} size={88} />
        <div className="text-[14px] text-muted">Scan to reopen this station on a phone or tablet.</div>
      </section>

      {blocking && (
        <BlockerDialog title={`${currentJob.name} · ${currentRoom.name}`} onConfirm={flag} onClose={() => setBlocking(false)} />
      )}
    </main>
  );
}
