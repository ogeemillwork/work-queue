"use client";

import { PIPELINE, JobState } from "@/lib/types";

export default function StageTrack({ state }: { state: JobState }) {
  const idx = state === "Adjustment" ? -1 : PIPELINE.indexOf(state);
  const pct = idx < 0 ? 100 : Math.round(((idx + 1) / PIPELINE.length) * 100);
  return (
    <div className="mt-2">
      <div className="mb-1 flex items-center justify-between gap-2 text-[11px] font-medium text-muted">
        <span className="truncate text-ink">{state}</span>
        <span className="tabular-nums">{state === "Adjustment" ? "Hold" : `${pct}%`}</span>
      </div>
      <div className="h-[5px] overflow-hidden rounded-full bg-[#E8E8ED]">
        <div
          className={`h-full rounded-full apple-ease ${state === "Adjustment" ? "bg-warn" : "bg-accent"}`}
          style={{ width: `${state === "Complete" ? 100 : pct}%` }}
        />
      </div>
    </div>
  );
}
