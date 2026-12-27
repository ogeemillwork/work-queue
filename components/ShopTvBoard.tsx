"use client";

import { stalledRooms } from "@/lib/aging";
import { JOB_STATES, Job } from "@/lib/types";
import DaysBadge from "./DaysBadge";
import { STATE_COLORS } from "./JobCard";

export default function ShopTvBoard({
  jobs,
  onOpenStation,
}: {
  jobs: Job[];
  onOpenStation: (jobId: string, roomId: string) => void;
}) {
  const stalled = stalledRooms(jobs);
  const rooms = jobs.flatMap((job) => job.rooms.map((room) => ({ job, room })));
  const stages = JOB_STATES.filter((st) => rooms.some(({ room }) => room.state === st));

  return (
    <div className="flex min-h-0 flex-1 flex-col px-[18px] pb-[18px] pt-[14px]">
      <section className="mb-3 rounded-2xl border border-line bg-panel px-4 py-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[18px] font-bold tracking-[.06em]">SHOP TV · ROOM PIPELINE</h2>
          <span className="text-[13px] text-muted">
            {rooms.length} rooms · {stalled.length} stalled
          </span>
        </div>
        {stalled.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {stalled.map(({ job, room, days }) => (
              <button
                key={`${job.id}-${room.id}`}
                className="rounded-full border border-danger bg-[#3b1d1d] px-3 py-1 text-[12px] font-bold text-[#ffb8b8]"
                onClick={() => onOpenStation(job.id, room.id)}
              >
                {job.name} · {room.name} · {days}d
              </button>
            ))}
          </div>
        )}
      </section>

      <div className="grid min-h-0 flex-1 gap-3 overflow-x-auto min-[901px]:grid-flow-col min-[901px]:auto-cols-[minmax(240px,1fr)]">
        {stages.map((stage) => {
          const col = rooms.filter(({ room }) => room.state === stage);
          return (
            <section key={stage} className="flex min-h-[180px] flex-col overflow-hidden rounded-2xl border border-line bg-panel">
              <h3
                className="border-b border-line bg-panel2 px-3 py-2 text-[13px] font-extrabold uppercase tracking-[.08em]"
                style={{ color: STATE_COLORS[stage] }}
              >
                {stage} · {col.length}
              </h3>
              <div className="flex-1 overflow-y-auto p-2">
                {col.map(({ job, room }) => {
                  const late = stalled.some((s) => s.room.id === room.id);
                  return (
                    <button
                      key={room.id}
                      className={`mb-2 w-full rounded-xl border border-l-4 bg-card p-3 text-left ${
                        late ? "border-danger" : "border-[#2b3743]"
                      }`}
                      style={{ borderLeftColor: late ? "#d85d5d" : STATE_COLORS[room.state] }}
                      onClick={() => onOpenStation(job.id, room.id)}
                    >
                      <div className="text-[16px] font-bold leading-tight">{room.name}</div>
                      <div className="mt-0.5 text-[13px] text-muted">{job.name}</div>
                      <div className="mt-2 flex flex-wrap gap-1">
                        <DaysBadge room={room} large />
                        {room.blocker && !room.blocker.resolvedAt && (
                          <span className="rounded-full border border-danger px-[6px] py-[3px] text-[11px] font-extrabold text-[#ffb8b8]">
                            {room.blocker.category}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
