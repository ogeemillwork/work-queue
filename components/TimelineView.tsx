"use client";

import { useMemo, useState } from "react";
import { savedPhases } from "@/lib/shop";
import { Job, PHASE_NAMES, PhaseName } from "@/lib/types";

const PHASE_COLOR: Record<PhaseName, string> = {
  Engineering: "#0071E3",
  "Cut/CNC": "#5856D6",
  Assembly: "#FF9F0A",
  "Spraying/Finish": "#AF52DE",
  QC: "#34C759",
  Install: "#64D2FF",
};

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T12:00:00`) - Date.parse(`${a}T12:00:00`)) / 86_400_000);
}

function axisLabels(start: string, days: number, span: "week" | "month"): string[] {
  const step = span === "week" ? 1 : 7;
  const labels: string[] = [];
  for (let i = 0; i <= days; i += step) labels.push(addDays(start, i));
  return labels;
}

export default function TimelineView({
  jobs,
  employees,
  onOpenJob,
}: {
  jobs: Job[];
  employees: string[];
  onOpenJob: (jobId: string) => void;
}) {
  const [worker, setWorker] = useState("");
  const [phase, setPhase] = useState<"" | PhaseName | "Spray Booth">("");
  const [span, setSpan] = useState<"week" | "month">("month");
  const today = new Date().toISOString().slice(0, 10);
  const start = addDays(today, span === "week" ? -3 : -16);
  const days = span === "week" ? 16 : 42;
  const end = addDays(start, days);
  const labels = axisLabels(start, days, span);

  const rows = useMemo(() => {
    return jobs.flatMap((job) =>
      (job.rooms ?? []).map((room) => {
        const phases = savedPhases(room);
        const workers = new Set(
          [job.lead, ...phases.map((p) => p.employee), ...job.subtasks.filter((s) => s.roomId === room.id).map((s) => s.employee)].filter(
            Boolean
          )
        );
        return { job, room, phases, workers };
      })
    ).filter((row) => {
      if (worker && !row.workers.has(worker)) return false;
      if (phase === "Spray Booth" || phase === "Spraying/Finish") {
        return row.phases.length === 0 || row.phases.some((p) => p.phase === "Spraying/Finish");
      }
      if (phase) return row.phases.length === 0 || row.phases.some((p) => p.phase === phase);
      return true;
    });
  }, [jobs, worker, phase]);

  const todayLeft = Math.max(0, Math.min(100, (daysBetween(start, today) / days) * 100));

  return (
    <div className="px-4 py-5 sm:px-6">
      <div className="mx-auto max-w-[1280px]">
        <h2 className="text-[28px] font-semibold tracking-[-0.03em]">Timeline</h2>
        <p className="mt-1 text-[14px] text-muted">
          {span === "week" ? "Week view" : "Month view"} · {start} to {end}. Today is the red line.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <select className="min-h-[44px] rounded-full bg-white px-3 py-1.5 text-[16px] ring-1 ring-black/[0.06] md:text-[13px]" value={worker} onChange={(e) => setWorker(e.target.value)}>
            <option value="">All workers</option>
            {employees.filter((e) => e.toLowerCase() !== "user").map((e) => (
              <option key={e}>{e}</option>
            ))}
          </select>
          <select
            className="min-h-[44px] rounded-full bg-white px-3 py-1.5 text-[16px] ring-1 ring-black/[0.06] md:text-[13px]"
            value={phase}
            onChange={(e) => setPhase(e.target.value as typeof phase)}
          >
            <option value="">All phases</option>
            {PHASE_NAMES.map((p) => (
              <option key={p}>{p}</option>
            ))}
            <option>Spray Booth</option>
          </select>
          <button
            type="button"
            className={`min-h-[44px] rounded-full px-3 py-1.5 text-[13px] font-semibold ${span === "week" ? "bg-ink text-white" : "bg-white ring-1 ring-black/[0.06]"}`}
            onClick={() => setSpan("week")}
          >
            Week
          </button>
          <button
            type="button"
            className={`min-h-[44px] rounded-full px-3 py-1.5 text-[13px] font-semibold ${span === "month" ? "bg-ink text-white" : "bg-white ring-1 ring-black/[0.06]"}`}
            onClick={() => setSpan("month")}
          >
            Month
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-semibold">
          {PHASE_NAMES.map((name) => (
            <span key={name} className="inline-flex items-center gap-1.5 rounded-full bg-white px-2 py-1 ring-1 ring-black/[0.06]">
              <span className="h-2 w-2 rounded-full" style={{ background: PHASE_COLOR[name] }} />
              {name}
            </span>
          ))}
        </div>

        <div className="mt-4 overflow-x-auto rounded-[16px] bg-white shadow-card ring-1 ring-black/[0.06]">
          <div className="min-w-[760px]">
            <div className="grid grid-cols-[132px_1fr] border-b border-black/[0.06] bg-panel2 md:grid-cols-[220px_1fr]">
              <div className="sticky left-0 z-20 bg-panel2 px-3 py-2 text-[12px] font-semibold text-muted">Job / room</div>
              <div className="relative h-8">
                {labels.map((label) => (
                  <span
                    key={label}
                    className="absolute top-2 text-[10px] tabular-nums text-muted"
                    style={{ left: `${(daysBetween(start, label) / days) * 100}%` }}
                  >
                    {label.slice(5)}
                  </span>
                ))}
              </div>
            </div>
            {rows.length === 0 && <p className="px-4 py-10 text-center text-[14px] text-muted">Nothing waiting here</p>}
            {rows.map(({ job, room, phases }) => (
              <div key={room.id} className="grid w-full grid-cols-[132px_1fr] border-b border-black/[0.06] last:border-0 md:grid-cols-[220px_1fr]">
                <div className="sticky left-0 z-10 bg-white px-3 py-3">
                  <button type="button" className="text-left" onClick={() => onOpenJob(job.id)}>
                    <div className="text-[13px] font-semibold">{room.name}</div>
                    <div className="text-[12px] text-muted">{job.name}</div>
                  </button>
                  <button
                    type="button"
                    className="mt-1 text-[12px] font-semibold text-accent"
                    onClick={() => onOpenJob(job.id)}
                  >
                    Open Job Folder
                  </button>
                </div>
                <div className="relative h-[64px]">
                  <div className="absolute inset-y-0 z-10 w-[2px] bg-[#FF3B30]" style={{ left: `${todayLeft}%` }} />
                  {job.due && (
                    <div
                      className="absolute inset-y-1 w-px bg-ink/40"
                      title={`Due ${job.due}`}
                      style={{ left: `${Math.max(0, Math.min(100, (daysBetween(start, job.due) / days) * 100))}%` }}
                    />
                  )}
                  {phases.length === 0 ? (
                    <div className="absolute left-3 top-[18px] flex items-center gap-2">
                      {job.due ? (
                        <span className="rounded-full bg-panel2 px-2 py-1 text-[11px] font-semibold text-muted">Due {job.due}</span>
                      ) : (
                        <span className="text-[12px] font-semibold text-muted">No schedule set</span>
                      )}
                      <button
                        type="button"
                        className="rounded-full bg-accent px-2 py-1 text-[11px] font-semibold text-white"
                        onClick={() => onOpenJob(job.id)}
                      >
                        Set dates
                      </button>
                    </div>
                  ) : (
                    phases.map((p) => {
                      const rawLeft = daysBetween(start, p.start);
                      const rawRight = daysBetween(start, p.end);
                      const leftDays = Math.max(0, rawLeft);
                      const rightDays = Math.min(days, rawRight);
                      if (rightDays <= leftDays) return null;
                      const left = (leftDays / days) * 100;
                      const width = Math.max(3, ((rightDays - leftDays) / days) * 100);
                      return (
                        <div
                          key={p.id}
                          className="absolute top-[18px] z-[1] h-[24px] overflow-hidden rounded-full px-2 text-[10px] font-semibold leading-[24px] text-white"
                          style={{
                            left: `${left}%`,
                            width: `${width}%`,
                            background: PHASE_COLOR[p.phase],
                            opacity: p.status === "Done" ? 0.55 : 1,
                          }}
                          title={`${p.phase} · ${p.employee || "Unassigned"}`}
                        >
                          {width >= 8 ? `${p.phase}${p.employee ? ` · ${p.employee}` : ""}` : ""}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
