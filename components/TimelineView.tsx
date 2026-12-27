"use client";

import { useMemo, useState } from "react";
import { defaultPhases } from "@/lib/shop";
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

export default function TimelineView({
  jobs,
  employees,
  onOpenRoom,
}: {
  jobs: Job[];
  employees: string[];
  onOpenRoom: (jobId: string, roomId: string) => void;
}) {
  const [worker, setWorker] = useState("");
  const [phase, setPhase] = useState<"" | PhaseName | "Spray Booth">("");
  const [span, setSpan] = useState<"week" | "month">("month");
  const today = new Date().toISOString().slice(0, 10);
  const start = addDays(today, span === "week" ? -3 : -16);
  const days = span === "week" ? 16 : 42;
  const end = addDays(start, days);

  const rows = useMemo(() => {
    return jobs.flatMap((job) =>
      job.rooms.map((room) => ({
        job,
        room,
        phases: defaultPhases(room, job.lead).filter((p) => {
          if (worker && p.employee !== worker) return false;
          if (phase === "Spray Booth" || phase === "Spraying/Finish") return p.phase === "Spraying/Finish";
          if (phase) return p.phase === phase;
          return true;
        }),
      }))
    ).filter((row) => row.phases.length > 0);
  }, [jobs, worker, phase]);

  const todayLeft = Math.max(0, Math.min(100, (daysBetween(start, today) / days) * 100));

  return (
    <div className="px-4 py-5 sm:px-6">
      <div className="mx-auto max-w-[1280px]">
        <h2 className="text-[28px] font-semibold tracking-[-0.03em]">Timeline</h2>
        <p className="mt-1 text-[14px] text-muted">One project, one row. Today is the red line.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <select className="rounded-full bg-white px-3 py-1.5 text-[13px] ring-1 ring-black/[0.06]" value={worker} onChange={(e) => setWorker(e.target.value)}>
            <option value="">All workers</option>
            {employees.filter((e) => e.toLowerCase() !== "user").map((e) => (
              <option key={e}>{e}</option>
            ))}
          </select>
          <select
            className="rounded-full bg-white px-3 py-1.5 text-[13px] ring-1 ring-black/[0.06]"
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
            className={`rounded-full px-3 py-1.5 text-[13px] font-semibold ${span === "week" ? "bg-ink text-white" : "bg-white ring-1 ring-black/[0.06]"}`}
            onClick={() => setSpan("week")}
          >
            Week
          </button>
          <button
            type="button"
            className={`rounded-full px-3 py-1.5 text-[13px] font-semibold ${span === "month" ? "bg-ink text-white" : "bg-white ring-1 ring-black/[0.06]"}`}
            onClick={() => setSpan("month")}
          >
            Month
          </button>
        </div>

        <div className="mt-4 overflow-x-auto rounded-[16px] bg-white shadow-card ring-1 ring-black/[0.06]">
          <div className="min-w-[900px]">
            {rows.map(({ job, room, phases }) => (
              <button
                key={room.id}
                type="button"
                className="relative grid w-full grid-cols-[220px_1fr] border-b border-black/[0.06] text-left last:border-0"
                onClick={() => onOpenRoom(job.id, room.id)}
              >
                <div className="px-3 py-3">
                  <div className="text-[13px] font-semibold">{room.name}</div>
                  <div className="text-[12px] text-muted">{job.name}</div>
                </div>
                <div className="relative h-[52px]">
                  <div className="absolute inset-y-0 z-10 w-[2px] bg-[#FF3B30]" style={{ left: `${todayLeft}%` }} />
                  {job.due && (
                    <div
                      className="absolute inset-y-1 w-px bg-ink/30"
                      style={{ left: `${Math.max(0, Math.min(100, (daysBetween(start, job.due) / days) * 100))}%` }}
                    />
                  )}
                  {phases.map((p) => {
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
                        className="absolute top-[14px] z-[1] h-[24px] overflow-hidden rounded-full px-2 text-[10px] font-semibold leading-[24px] text-white"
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
                  })}
                </div>
              </button>
            ))}
          </div>
        </div>
        <p className="mt-2 text-[12px] text-muted">
          Window {start} → {end}
        </p>
      </div>
    </div>
  );
}
