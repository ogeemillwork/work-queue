"use client";

import { isStalled } from "@/lib/aging";
import { Job, Room } from "@/lib/types";
import DaysBadge from "./DaysBadge";
import StageTrack from "./StageTrack";

export default function QueueView({
  jobs,
  onOpenRoom,
  onOpenJob,
}: {
  jobs: Job[];
  onOpenRoom: (jobId: string, roomId: string) => void;
  onOpenJob: (jobId: string) => void;
}) {
  if (jobs.length === 0) {
    return (
      <div className="mx-auto max-w-[720px] px-6 py-20 text-center">
        <div className="text-[22px] font-semibold tracking-[-0.02em]">No jobs match</div>
        <p className="mt-2 text-[15px] text-muted">Try another search or clear the summary filter.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-[980px] gap-3 px-4 py-4 sm:px-6">
      {jobs.map((job) => {
        const blocked =
          (job.blocker && !job.blocker.resolvedAt) ||
          job.rooms.some((r) => r.blocker && !r.blocker.resolvedAt) ||
          job.subtasks.some((s) => (s.status ?? "") === "Blocked");
        return (
          <article key={job.id} className="overflow-hidden rounded-[18px] bg-white shadow-card ring-1 ring-black/[0.06]">
            <button
              type="button"
              className="flex w-full items-start justify-between gap-3 px-5 pb-2 pt-4 text-left apple-ease hover:bg-[#FAFAFC]"
              onClick={() => onOpenJob(job.id)}
            >
              <div className="min-w-0">
                <h2 className="truncate text-[20px] font-semibold tracking-[-0.022em]">{job.name}</h2>
                <p className="mt-0.5 truncate text-[13px] text-muted">
                  {job.client || "No client"}
                  {job.lead ? ` · ${job.lead}` : ""}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
                <span className="rounded-full bg-panel2 px-2 py-[3px] text-[11px] font-semibold text-muted">{job.priority}</span>
                {blocked && (
                  <span className="rounded-full bg-[#FFE5E3] px-2 py-[3px] text-[11px] font-semibold text-[#D70015]">Blocked</span>
                )}
                {job.materials !== "Ready" && (
                  <span className="rounded-full bg-[#FFF4E0] px-2 py-[3px] text-[11px] font-semibold text-[#C93400]">
                    {job.materials}
                  </span>
                )}
              </div>
            </button>
            <div className="grid gap-2 px-3 pb-3">
              {job.rooms.map((room) => (
                <RoomRow key={room.id} job={job} room={room} onOpen={() => onOpenRoom(job.id, room.id)} />
              ))}
            </div>
          </article>
        );
      })}
    </div>
  );
}

function RoomRow({ job, room, onOpen }: { job: Job; room: Room; onOpen: () => void }) {
  const openTasks = job.subtasks.filter((s) => s.roomId === room.id && !s.done).length;
  const blocked = room.blocker && !room.blocker.resolvedAt;
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`apple-ease w-full rounded-[14px] px-3 py-3 text-left hover:bg-[#F5F5F7] ${
        isStalled(room) || blocked ? "bg-[#FFF8F7]" : "bg-[#FAFAFC]"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[15px] font-semibold tracking-[-0.016em]">{room.name}</div>
          <div className="mt-0.5 text-[12px] text-muted tabular-nums">
            {openTasks} open task{openTasks === 1 ? "" : "s"}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {blocked && (
            <span className="rounded-full bg-[#FFE5E3] px-2 py-[3px] text-[11px] font-semibold text-[#D70015]">
              {room.blocker?.category}
            </span>
          )}
          <DaysBadge room={room} />
        </div>
      </div>
      <StageTrack state={room.state} />
    </button>
  );
}
