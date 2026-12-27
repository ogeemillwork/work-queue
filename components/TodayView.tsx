"use client";

import { daysInStage } from "@/lib/aging";
import { agingRooms, pendingApprovals, unorderedMaterials } from "@/lib/shop";
import { Job } from "@/lib/types";
import DaysBadge from "./DaysBadge";

export default function TodayView({
  jobs,
  employees,
  onOpenRoom,
  onOpenJob,
}: {
  jobs: Job[];
  employees: string[];
  onOpenRoom: (jobId: string, roomId: string) => void;
  onOpenJob: (jobId: string) => void;
}) {
  const aging = agingRooms(jobs);
  const approvals = pendingApprovals(jobs);
  const materials = unorderedMaterials(jobs);
  const floor = employees
    .filter((e) => e.toLowerCase() !== "user")
    .map((name) => ({
      name,
      tasks: jobs.flatMap((job) =>
        job.subtasks.filter((s) => !s.done && s.employee === name).map((s) => ({ job, task: s }))
      ),
    }))
    .filter((row) => row.tasks.length > 0);

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-5 sm:px-6">
      <h2 className="text-[28px] font-semibold tracking-[-0.03em]">Today</h2>
      <p className="mt-1 text-[14px] text-muted">What needs attention before the shop gets loud.</p>

      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { label: "Aging rooms", value: aging.length },
          { label: "Approvals pending", value: approvals.length },
          { label: "Materials to order", value: materials.length },
          { label: "On the floor", value: floor.reduce((n, r) => n + r.tasks.length, 0) },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-[16px] bg-white px-4 py-3 shadow-card ring-1 ring-black/[0.06]">
            <div className="text-[12px] font-medium text-muted">{kpi.label}</div>
            <div className="mt-1 text-[28px] font-semibold tabular-nums tracking-[-0.03em]">{kpi.value}</div>
          </div>
        ))}
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <section className="rounded-[18px] bg-white p-4 shadow-card ring-1 ring-black/[0.06]">
          <h3 className="text-[15px] font-semibold">Overdue / aging</h3>
          <div className="mt-2 grid gap-1.5">
            {aging.length === 0 && <p className="text-[13px] text-muted">No rooms are past threshold.</p>}
            {aging.map(({ job, room }) => (
              <button
                key={room.id}
                type="button"
                className="flex items-center justify-between rounded-[12px] bg-panel2 px-3 py-2 text-left"
                onClick={() => onOpenRoom(job.id, room.id)}
              >
                <span>
                  <span className="block text-[14px] font-semibold">{room.name}</span>
                  <span className="text-[12px] text-muted">{job.name}</span>
                </span>
                <DaysBadge room={room} />
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-[18px] bg-white p-4 shadow-card ring-1 ring-black/[0.06]">
          <h3 className="text-[15px] font-semibold">Customer approvals pending</h3>
          <div className="mt-2 grid gap-1.5">
            {approvals.length === 0 && <p className="text-[13px] text-muted">No open customer approvals.</p>}
            {approvals.map(({ job, approval }) => (
              <button
                key={approval.token}
                type="button"
                className="rounded-[12px] bg-panel2 px-3 py-2 text-left"
                onClick={() => onOpenJob(job.id)}
              >
                <div className="text-[14px] font-semibold">{approval.title}</div>
                <div className="text-[12px] text-muted">{job.name}</div>
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-[18px] bg-white p-4 shadow-card ring-1 ring-black/[0.06]">
          <h3 className="text-[15px] font-semibold">Missing / unordered materials</h3>
          <div className="mt-2 grid gap-1.5">
            {materials.map(({ job, room, item }) => (
              <button
                key={item.id}
                type="button"
                className="flex items-center justify-between rounded-[12px] bg-panel2 px-3 py-2 text-left"
                onClick={() => onOpenRoom(job.id, room.id)}
              >
                <span>
                  <span className="block text-[14px] font-semibold">{item.name}</span>
                  <span className="text-[12px] text-muted">
                    {job.name} · {room.name}
                  </span>
                </span>
                <span className="text-[12px] font-semibold text-[#C93400]">{item.status}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-[18px] bg-white p-4 shadow-card ring-1 ring-black/[0.06]">
          <h3 className="text-[15px] font-semibold">On the floor today</h3>
          <div className="mt-2 grid gap-3">
            {floor.map((row) => (
              <div key={row.name}>
                <div className="text-[13px] font-semibold">{row.name}</div>
                <div className="mt-1 grid gap-1">
                  {row.tasks.map(({ job, task }) => (
                    <button
                      key={task.id}
                      type="button"
                      className="rounded-[10px] bg-panel2 px-3 py-2 text-left text-[13px]"
                      onClick={() => onOpenRoom(job.id, task.roomId ?? job.rooms[0]?.id)}
                    >
                      {task.title}
                      <span className="text-muted"> · {job.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
      <p className="sr-only">{aging.map(({ room }) => daysInStage(room)).join(",")}</p>
    </div>
  );
}
