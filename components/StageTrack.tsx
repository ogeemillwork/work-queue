"use client";

import { stageTone } from "@/lib/design";
import { PIPELINE, JobState } from "@/lib/types";

export default function StageTrack({ state }: { state: JobState }) {
  const idx = state === "Adjustment" ? -1 : PIPELINE.indexOf(state);
  const pct = idx < 0 ? 100 : Math.round(((idx + 1) / PIPELINE.length) * 100);
  const tone = stageTone(state);
  return (
    <div className="mt-3">
      <div className="mb-1.5 flex items-center justify-between gap-2 text-[12px] font-semibold">
        <span className="truncate" style={{ color: tone.fg }}>{state}</span>
        <span className="tabular-nums text-muted">{state === "Adjustment" ? "Hold" : `${pct}%`}</span>
      </div>
      <div className="h-[6px] overflow-hidden rounded-full bg-fill">
        <div
          className="h-full rounded-full apple-ease"
          style={{ width: `${state === "Complete" ? 100 : pct}%`, background: tone.bar }}
        />
      </div>
    </div>
  );
}
