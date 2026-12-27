"use client";

import Link from "next/link";
import { daysInStage, formatDays } from "@/lib/aging";
import { Job } from "@/lib/types";
import { absoluteUrl, stationPath } from "@/lib/qr";
import DaysBadge from "./DaysBadge";
import QrCode from "./QrCode";
import StageTrack from "./StageTrack";

export default function TravelerView({ job, roomId }: { job: Job | undefined; roomId: string }) {
  const room = job?.rooms.find((r) => r.id === roomId);
  if (!job || !room) {
    return (
      <div className="p-6">
        <p>Room not found.</p>
        <Link href="/" className="font-semibold text-accent">
          Back to Queue
        </Link>
      </div>
    );
  }
  const url = absoluteUrl(stationPath(job.id, room.id));
  const tasks = job.subtasks.filter((s) => s.roomId === room.id);

  return (
    <main className="mx-auto max-w-[720px] px-4 py-6 print:max-w-none print:bg-white print:text-black">
      <div className="mb-4 flex flex-wrap gap-2 print:hidden">
        <Link href="/" className="rounded-full bg-white px-3 py-2 text-[14px] font-semibold shadow-card ring-1 ring-black/[0.06]">
          Queue
        </Link>
        <Link
          href={stationPath(job.id, room.id)}
          className="rounded-full bg-white px-3 py-2 text-[14px] font-semibold shadow-card ring-1 ring-black/[0.06]"
        >
          Open station
        </Link>
        <button
          className="rounded-full bg-accent px-3 py-2 text-[14px] font-semibold text-white"
          onClick={() => window.print()}
        >
          Print traveler
        </button>
      </div>

      <article className="rounded-[22px] bg-white p-6 shadow-card ring-1 ring-black/[0.06] print:rounded-none print:shadow-none print:ring-0">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-[12px] font-medium uppercase tracking-[0.08em] text-muted">OGEE Millwork · Room traveler</div>
            <h1 className="mt-1 text-[28px] font-semibold tracking-[-0.03em]">{job.name}</h1>
            <div className="text-[15px] text-muted">{job.client || "—"}</div>
            <div className="mt-3 text-[22px] font-semibold">{room.name}</div>
            <div className="mt-2">
              <DaysBadge room={room} large />
            </div>
            <StageTrack state={room.state} />
            <p className="mt-2 text-[13px] text-muted">{formatDays(daysInStage(room))} in current stage</p>
          </div>
          <div className="text-center">
            <QrCode value={url} size={180} />
            <div className="mt-1 max-w-[180px] break-all text-[10px] text-muted">{url}</div>
          </div>
        </div>

        <h2 className="mt-6 text-[13px] font-semibold text-muted">Tasks</h2>
        <ul className="mt-2 grid gap-1.5">
          {tasks.length === 0 && <li className="text-[13px] text-muted">No tasks on this room.</li>}
          {tasks.map((s) => (
            <li key={s.id} className={`rounded-[12px] bg-panel2 px-3 py-2 text-[14px] ${s.done ? "text-muted line-through" : ""}`}>
              {s.done ? "✓ " : "○ "}
              {s.title}
              <span className="ml-2 text-[12px] text-muted">{s.state}</span>
            </li>
          ))}
        </ul>

        {(room.pickList ?? []).length > 0 && (
          <>
            <h2 className="mt-6 text-[13px] font-semibold text-muted">Pick list</h2>
            <ul className="mt-2 grid gap-1 text-[14px]">
              {(room.pickList ?? []).map((item) => (
                <li key={item.id}>
                  {item.status} · {item.category}: {item.name}
                  {item.qty ? ` (${item.qty})` : ""}
                </li>
              ))}
            </ul>
          </>
        )}
      </article>
    </main>
  );
}
