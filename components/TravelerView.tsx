"use client";

import Link from "next/link";
import { daysInStage, formatDays } from "@/lib/aging";
import { Job } from "@/lib/types";
import { absoluteUrl, stationPath } from "@/lib/qr";
import DaysBadge from "./DaysBadge";
import { STATE_COLORS } from "./JobCard";
import QrCode from "./QrCode";

export default function TravelerView({ job, roomId }: { job: Job | undefined; roomId: string }) {
  const room = job?.rooms.find((r) => r.id === roomId);
  if (!job || !room) {
    return (
      <div className="p-[18px]">
        <p>Room not found.</p>
        <Link href="/" className="font-bold text-[#8ec8ef] underline">
          ← Board
        </Link>
      </div>
    );
  }
  const url = absoluteUrl(stationPath(job.id, room.id));
  const tasks = job.subtasks.filter((s) => s.roomId === room.id);

  return (
    <main className="mx-auto max-w-[720px] px-4 py-5 print:max-w-none print:bg-white print:text-black">
      <div className="mb-4 flex flex-wrap gap-2 print:hidden">
        <Link href="/" className="rounded-[10px] border border-line bg-panel2 px-[11px] py-2 text-[14px] font-bold">
          ← Board
        </Link>
        <Link
          href={stationPath(job.id, room.id)}
          className="rounded-[10px] border border-line bg-panel2 px-[11px] py-2 text-[14px] font-bold"
        >
          Open station
        </Link>
        <button
          className="rounded-[10px] border border-warn bg-accent px-[11px] py-2 text-[14px] font-bold text-[#17130c]"
          onClick={() => window.print()}
        >
          Print traveler
        </button>
      </div>

      <article className="rounded-2xl border border-line bg-panel p-5 print:border-black print:bg-white">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-[12px] uppercase tracking-[.1em] text-muted print:text-[#333]">OGEE Millwork · Room traveler</div>
            <h1 className="mt-1 text-[28px] font-bold">{job.name}</h1>
            <div className="text-[15px] text-muted print:text-[#333]">{job.client || "—"}</div>
            <div className="mt-3 text-[22px] font-bold">{room.name}</div>
            <div className="mt-2 flex flex-wrap gap-2">
              <span className="rounded-full border border-current px-[8px] py-[3px] text-[12px] font-extrabold" style={{ color: STATE_COLORS[room.state] }}>
                {room.state}
              </span>
              <DaysBadge room={room} large />
            </div>
            <p className="mt-2 text-[13px] text-muted print:text-[#333]">{formatDays(daysInStage(room))} in current stage</p>
          </div>
          <div className="text-center">
            <QrCode value={url} size={180} />
            <div className="mt-1 max-w-[180px] break-all text-[10px] text-muted print:text-[#333]">{url}</div>
          </div>
        </div>

        <h2 className="mt-5 text-[12px] font-extrabold uppercase tracking-[.08em] text-muted print:text-[#333]">Tasks</h2>
        <ul className="mt-2 grid gap-1">
          {tasks.length === 0 && <li className="text-[13px] text-muted">No tasks on this room.</li>}
          {tasks.map((s) => (
            <li key={s.id} className={`rounded-lg border border-[#2b3743] px-2.5 py-1.5 text-[14px] print:border-[#ccc] ${s.done ? "text-muted line-through" : ""}`}>
              {s.done ? "✓ " : "☐ "}
              {s.title}
              <span className="ml-2 text-[12px] text-muted">{s.state}</span>
            </li>
          ))}
        </ul>

        {(room.pickList ?? []).length > 0 && (
          <>
            <h2 className="mt-5 text-[12px] font-extrabold uppercase tracking-[.08em] text-muted print:text-[#333]">Pick list</h2>
            <ul className="mt-2 grid gap-1 text-[14px]">
              {(room.pickList ?? []).map((item) => (
                <li key={item.id}>
                  [{item.status}] {item.category}: {item.name}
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
