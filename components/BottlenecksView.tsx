"use client";

import { daysInStage, stalledRooms } from "@/lib/aging";
import { BottleneckCause, bottleneckCause } from "@/lib/shop";
import { Job } from "@/lib/types";
import DaysBadge from "./DaysBadge";

const CAUSES: BottleneckCause[] = [
  "Waiting on Engineering",
  "Waiting on Client Approval/Selections",
  "Waiting on Field Dims",
  "Waiting on Materials",
  "Shop Floor Aging",
];

export default function BottlenecksView({
  jobs,
  onOpenRoom,
}: {
  jobs: Job[];
  onOpenRoom: (jobId: string, roomId: string) => void;
}) {
  const stalled = stalledRooms(jobs);

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-5 sm:px-6">
      <h2 className="text-[28px] font-semibold tracking-[-0.03em]">Bottlenecks</h2>
      <p className="mt-1 text-[14px] text-muted">Stalled rooms grouped by root cause.</p>
      <div className="mt-4 grid gap-4">
        {CAUSES.map((cause) => {
          const rows = stalled.filter(({ job, room }) => bottleneckCause(job, room) === cause);
          return (
            <section key={cause} className="rounded-[18px] bg-white p-4 shadow-card ring-1 ring-black/[0.06]">
              <h3 className="text-[15px] font-semibold">
                {cause} <span className="tabular-nums text-muted">{rows.length}</span>
              </h3>
              <div className="mt-2 grid gap-1.5">
                {rows.length === 0 && <p className="text-[13px] text-muted">None right now.</p>}
                {rows.map(({ job, room }) => (
                  <button
                    key={room.id}
                    type="button"
                    className="flex items-center justify-between rounded-[12px] bg-panel2 px-3 py-2 text-left"
                    onClick={() => onOpenRoom(job.id, room.id)}
                  >
                    <span>
                      <span className="block text-[14px] font-semibold">{room.name}</span>
                      <span className="text-[12px] text-muted">
                        {job.name} · {room.state} · {daysInStage(room) ?? "—"}d
                      </span>
                    </span>
                    <DaysBadge room={room} />
                  </button>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
