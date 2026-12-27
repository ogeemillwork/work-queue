"use client";

import { stageAverages, stalledRooms } from "@/lib/aging";
import { Job } from "@/lib/types";
import DaysBadge from "./DaysBadge";
import StageTrack from "./StageTrack";

export default function BottlenecksView({
  jobs,
  onOpenRoom,
}: {
  jobs: Job[];
  onOpenRoom: (jobId: string, roomId: string) => void;
}) {
  const stalled = stalledRooms(jobs);
  const averages = stageAverages(jobs);

  return (
    <div className="mx-auto grid max-w-[980px] gap-6 px-4 py-5 sm:px-6">
      <section>
        <h2 className="text-[22px] font-semibold tracking-[-0.022em]">Aging rooms</h2>
        <p className="mt-1 text-[14px] text-muted">Rooms past their stage threshold, longest first.</p>
        <div className="mt-3 grid gap-2">
          {stalled.length === 0 && (
            <div className="rounded-[16px] bg-white px-5 py-10 text-center text-[15px] text-muted shadow-card ring-1 ring-black/[0.06]">
              Nothing is aging past its stage threshold.
            </div>
          )}
          {stalled.map(({ job, room, days, threshold, overdue }) => (
            <button
              key={`${job.id}-${room.id}`}
              type="button"
              className="rounded-[16px] bg-white px-4 py-3 text-left shadow-card ring-1 ring-black/[0.06] apple-ease hover:bg-[#FAFAFC]"
              onClick={() => onOpenRoom(job.id, room.id)}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[16px] font-semibold tracking-[-0.016em]">{room.name}</div>
                  <div className="text-[13px] text-muted">{job.name}</div>
                </div>
                <DaysBadge room={room} large />
              </div>
              <StageTrack state={room.state} />
              <div className="mt-2 text-[12px] tabular-nums text-[#D70015]">
                {days}d in stage · {overdue}d over {threshold}d
              </div>
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-[22px] font-semibold tracking-[-0.022em]">Average days in stage</h2>
        <div className="mt-3 overflow-hidden rounded-[16px] bg-white shadow-card ring-1 ring-black/[0.06]">
          {averages.map((row) => (
            <div key={row.stage} className="flex items-center gap-3 border-b border-black/[0.06] px-4 py-3 last:border-0">
              <span className="w-[150px] shrink-0 text-[13px] font-semibold">{row.stage}</span>
              <span className="h-[5px] flex-1 overflow-hidden rounded-full bg-[#E8E8ED]">
                <span
                  className={`block h-full rounded-full ${row.stalled ? "bg-danger" : "bg-accent"}`}
                  style={{ width: `${Math.min(100, row.avgDays * 6)}%` }}
                />
              </span>
              <span className="w-[110px] shrink-0 text-right text-[12px] tabular-nums text-muted">
                {row.avgDays}d · {row.rooms}
                {row.stalled ? ` · ${row.stalled} aging` : ""}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
