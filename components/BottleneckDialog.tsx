"use client";

import { useEffect } from "react";
import { stageAverages, stalledRooms } from "@/lib/aging";
import { Job } from "@/lib/types";
import { STATE_COLORS } from "./JobCard";

export default function BottleneckDialog({
  jobs,
  onOpenJob,
  onClose,
}: {
  jobs: Job[];
  onOpenJob: (id: string) => void;
  onClose: () => void;
}) {
  const stalled = stalledRooms(jobs);
  const averages = stageAverages(jobs);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4" onMouseDown={onClose}>
      <div
        className="w-full max-w-[720px] rounded-[18px] border border-line bg-[#151c24] p-[18px] shadow-dialog"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-2xl font-bold">Bottlenecks</h2>
            <div className="text-[13px] text-muted">Stalled rooms and average days currently in each stage</div>
          </div>
          <button className="px-2 text-[25px] leading-none" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>

        <h3 className="mt-4 text-[11px] font-extrabold uppercase tracking-[.08em] text-muted">Top stalled rooms</h3>
        {stalled.length === 0 ? (
          <p className="mt-2 text-[13px] text-muted">No rooms are past their stage threshold.</p>
        ) : (
          <div className="mt-2 grid gap-1.5">
            {stalled.slice(0, 8).map(({ job, room, days, threshold, overdue }) => (
              <button
                key={`${job.id}-${room.id}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#6d3232] bg-[#2a1818] px-3 py-2 text-left"
                onClick={() => onOpenJob(job.id)}
              >
                <span>
                  <span className="font-bold">{job.name}</span>
                  <span className="text-muted"> · {room.name}</span>
                  <span className="ml-2 text-[12px] font-extrabold" style={{ color: STATE_COLORS[room.state] }}>
                    {room.state}
                  </span>
                </span>
                <span className="shrink-0 text-[12px] font-bold text-[#ffb8b8]">
                  {days}d · {overdue}d over {threshold}d
                </span>
              </button>
            ))}
          </div>
        )}

        <h3 className="mt-5 text-[11px] font-extrabold uppercase tracking-[.08em] text-muted">Average days in stage</h3>
        <div className="mt-2 grid gap-1">
          {averages.map((row) => (
            <div key={row.stage} className="flex items-center gap-2 text-[13px]">
              <span className="w-[150px] shrink-0 font-bold" style={{ color: STATE_COLORS[row.stage] }}>
                {row.stage}
              </span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-panel2">
                <span
                  className="block h-full rounded-full"
                  style={{
                    width: `${Math.min(100, row.avgDays * 6)}%`,
                    background: row.stalled ? "#d85d5d" : STATE_COLORS[row.stage],
                  }}
                />
              </span>
              <span className="w-[88px] shrink-0 text-right tabular-nums text-muted">
                {row.avgDays}d · {row.rooms}
                {row.stalled ? ` · ${row.stalled} late` : ""}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-[18px] flex border-t border-line pt-3.5">
          <span className="flex-1" />
          <button className="rounded-[10px] border border-line bg-panel2 px-[11px] py-2 font-bold" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
