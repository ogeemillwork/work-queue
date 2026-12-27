"use client";

import Link from "next/link";
import { useState } from "react";
import { daysInStage, formatDays, isStalled } from "@/lib/aging";
import { applySubtaskStatus, flagRoomBlocker, openBlocker, resolveRoomBlocker } from "@/lib/blockers";
import { advanceRoom } from "@/lib/rooms";
import { BlockerCategory, Job, StateTemplate } from "@/lib/types";
import BlockerDialog from "./BlockerDialog";
import DaysBadge from "./DaysBadge";
import { STATE_COLORS } from "./JobCard";
import QrCode from "./QrCode";
import { absoluteUrl, stationPath, travelerPath } from "@/lib/qr";

export default function StationView({
  job,
  roomId,
  templates,
  canEdit,
  changedBy,
  onSave,
}: {
  job: Job | undefined;
  roomId: string;
  templates: StateTemplate[];
  canEdit: boolean;
  changedBy: string;
  onSave: (job: Job) => void;
}) {
  const [blocking, setBlocking] = useState(false);
  const room = job?.rooms.find((r) => r.id === roomId);

  if (!job || !room) {
    return (
      <div className="p-[18px]">
        <p className="text-[15px]">Room not found.</p>
        <Link href="/" className="mt-2 inline-block font-bold text-[#8ec8ef] underline">
          ← Back to the board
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
    save(advanceRoom(currentJob, currentRoom.id, templates, changedBy));
  }

  function flag(category: BlockerCategory, note: string) {
    save(flagRoomBlocker(currentJob, currentRoom.id, openBlocker(category, note)));
    setBlocking(false);
  }

  return (
    <main className="mx-auto flex min-h-[calc(100vh-72px)] w-full max-w-[560px] flex-col gap-3 px-4 py-4">
      <div className="flex items-center justify-between gap-2">
        <Link href="/" className="rounded-[10px] border border-line bg-panel2 px-[11px] py-2 text-[14px] font-bold">
          ← Board
        </Link>
        <Link
          href={travelerPath(currentJob.id, currentRoom.id)}
          className="rounded-[10px] border border-line bg-panel2 px-[11px] py-2 text-[14px] font-bold"
        >
          Traveler / QR
        </Link>
      </div>

      <section className="rounded-2xl border border-line bg-panel p-4">
        <div className="text-[12px] uppercase tracking-[.08em] text-muted">{currentJob.name}</div>
        <h1 className="mt-1 text-[28px] font-bold leading-tight">{currentRoom.name}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span
            className="rounded-full border border-current px-[8px] py-[4px] text-[12px] font-extrabold"
            style={{ color: STATE_COLORS[currentRoom.state] }}
          >
            {currentRoom.state}
          </span>
          <DaysBadge room={currentRoom} large />
          {isStalled(currentRoom) && (
            <span className="text-[12px] font-bold text-[#ffb8b8]">{formatDays(days)} — past stall threshold</span>
          )}
        </div>
        {currentRoom.blocker && !currentRoom.blocker.resolvedAt && (
          <div className="mt-3 rounded-xl border border-[#6d3232] bg-[#2a1818] px-3 py-2 text-[14px]">
            <div className="font-bold text-[#ffb8b8]">{currentRoom.blocker.category}</div>
            {currentRoom.blocker.note && <div className="mt-0.5 text-muted">{currentRoom.blocker.note}</div>}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-line bg-panel p-4">
        <h2 className="text-[12px] font-extrabold uppercase tracking-[.08em] text-muted">Current work</h2>
        {current ? (
          <>
            <div className="mt-2 text-[22px] font-bold leading-snug">{current.title}</div>
            <div className="mt-1 text-[14px] text-muted">{current.employee || "Unassigned"}</div>
            {canEdit && (
              <button
                className="mt-4 w-full rounded-2xl border border-warn bg-accent py-4 text-[18px] font-extrabold text-[#17130c]"
                onClick={checkOff}
              >
                Check off this task
              </button>
            )}
          </>
        ) : (
          <p className="mt-2 text-[15px] text-muted">No open tasks in {currentRoom.state}.</p>
        )}
        {openTasks.length > 1 && (
          <ul className="mt-3 grid gap-1 text-[14px] text-muted">
            {openTasks.slice(1).map((s) => (
              <li key={s.id}>Next: {s.title}</li>
            ))}
          </ul>
        )}
      </section>

      {canEdit && (
        <section className="grid gap-2">
          <button
            className="w-full rounded-2xl border border-line bg-panel2 py-4 text-[18px] font-extrabold"
            onClick={advance}
            disabled={currentRoom.state === "Complete"}
          >
            Advance to next stage
          </button>
          {currentRoom.blocker && !currentRoom.blocker.resolvedAt ? (
            <button
              className="w-full rounded-2xl border border-ok bg-[#163022] py-4 text-[18px] font-extrabold text-[#77d895]"
              onClick={() => save(resolveRoomBlocker(currentJob, currentRoom.id, changedBy))}
            >
              Clear blocker
            </button>
          ) : (
            <button
              className="w-full rounded-2xl border border-[#6d3232] bg-[#3b1d1d] py-4 text-[18px] font-extrabold text-[#ffb8b8]"
              onClick={() => setBlocking(true)}
            >
              Flag blocker
            </button>
          )}
        </section>
      )}

      <section className="flex items-center gap-3 rounded-2xl border border-line bg-panel p-3">
        <QrCode value={absoluteUrl(stationPath(currentJob.id, currentRoom.id))} size={88} />
        <div className="text-[13px] text-muted">Scan to reopen this station on a phone or tablet.</div>
      </section>

      {blocking && (
        <BlockerDialog title={`${currentJob.name} · ${currentRoom.name}`} onConfirm={flag} onClose={() => setBlocking(false)} />
      )}
    </main>
  );
}
