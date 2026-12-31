"use client";

import { dueTone, formatDue, jobProgress, uniqueRoomStates } from "@/lib/design";
import { Job } from "@/lib/types";
import { ProgressBar, StageChip } from "./ui";

export default function JobSummaryCard({
  job,
  onClick,
}: {
  job: Job;
  onClick: () => void;
}) {
  const progress = jobProgress(job);
  const tone = dueTone(job.due);
  const states = uniqueRoomStates(job);
  const blocked = job.subtasks.some((s) => (s.status ?? "") === "Blocked" || s.blocker);

  return (
    <button
      type="button"
      onClick={onClick}
      className="pressable w-full rounded-[20px] bg-white p-4 text-left shadow-card"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-[17px] font-semibold tracking-[-0.025em]">{job.name}</div>
          <div className="mt-0.5 truncate text-[13px] text-muted">{job.client || "No client"}</div>
        </div>
        <div className="shrink-0 text-right">
          <div
            className={`text-[13px] font-semibold tabular-nums ${
              tone === "overdue" ? "text-danger" : tone === "soon" ? "text-ink" : "text-muted"
            }`}
          >
            {tone === "overdue" ? "Overdue" : formatDue(job.due)}
          </div>
          <div className="mt-0.5 text-[12px] tabular-nums text-faint">
            {progress.done}/{progress.total || 0} done
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {states.slice(0, 4).map((state) => (
          <StageChip key={state} state={state} />
        ))}
        {states.length > 4 && <span className="chip bg-panel2 text-muted">+{states.length - 4}</span>}
        {blocked && <span className="chip bg-dangerSoft text-[#D70015]">Blocked</span>}
      </div>
      <div className="mt-3">
        <ProgressBar pct={progress.pct} tone={progress.pct === 100 ? "#34C759" : "#0071E3"} />
      </div>
    </button>
  );
}
