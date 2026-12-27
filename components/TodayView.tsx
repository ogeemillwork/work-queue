"use client";

import { agingRooms, pendingApprovals, unorderedMaterials } from "@/lib/shop";
import { Job } from "@/lib/types";
import DaysBadge from "./DaysBadge";

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function isPastDue(due?: string): boolean {
  return !!due && due < todayIso();
}

function Empty({ show }: { show: boolean }) {
  if (!show) return null;
  return <p className="text-[13px] text-muted">Nothing waiting here</p>;
}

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
  const pickMaterials = unorderedMaterials(jobs);
  const statusMaterials = jobs.filter(
    (job) => (job.materials === "Waiting" || job.materials === "Partial") && !(job.rooms ?? []).some((r) => (r.pickList?.length ?? 0) > 0)
  );
  const materialCount = pickMaterials.length + statusMaterials.length;
  const openTasks = jobs.flatMap((job) => job.subtasks.filter((s) => !s.done).map((task) => ({ job, task })));
  const floor = [
    ...employees
      .filter((e) => e.toLowerCase() !== "user")
      .map((name) => ({
        name,
        tasks: openTasks.filter(({ task }) => task.employee === name),
      })),
    { name: "Unassigned", tasks: openTasks.filter(({ task }) => !task.employee) },
  ].filter((row) => row.tasks.length > 0);

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-5 sm:px-6">
      <h2 className="text-[28px] font-semibold tracking-[-0.03em]">Today</h2>
      <p className="mt-1 text-[14px] text-muted">What needs attention before the shop gets loud.</p>

      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { label: "Aging rooms", value: aging.length },
          { label: "Approvals pending", value: approvals.length },
          { label: "Materials waiting", value: materialCount },
          { label: "On the floor", value: openTasks.length },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-[16px] bg-white px-4 py-3 shadow-card ring-1 ring-black/[0.06]">
            <div className="text-[12px] font-medium text-muted">{kpi.label}</div>
            <div className="mt-1 text-[28px] font-semibold tabular-nums tracking-[-0.03em]">{kpi.value}</div>
          </div>
        ))}
      </div>

      <section className="mt-5 rounded-[18px] bg-white p-4 shadow-card ring-1 ring-black/[0.06]">
        <h3 className="text-[15px] font-semibold">Active jobs</h3>
        <div className="mt-2 grid gap-2">
          <Empty show={jobs.length === 0} />
          {jobs.map((job) => (
            <button
              key={job.id}
              type="button"
              className="rounded-[14px] bg-panel2 px-3 py-3 text-left"
              onClick={() => onOpenJob(job.id)}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="text-[15px] font-semibold">{job.name}</div>
                  <div className="text-[12px] text-muted">
                    {job.client || "No client"} · Lead {job.lead || "—"}
                  </div>
                </div>
                <div className="text-right text-[12px] tabular-nums">
                  <div className={isPastDue(job.due) ? "font-semibold text-[#D70015]" : "text-muted"}>
                    {job.due ? (isPastDue(job.due) ? `Overdue · ${job.due}` : `Due ${job.due}`) : "No due date"}
                  </div>
                  <div className="text-muted">{job.materials}</div>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(job.rooms ?? []).map((room) => (
                  <span key={room.id} className="rounded-full bg-white px-2 py-[3px] text-[11px] font-semibold ring-1 ring-black/[0.06]">
                    {room.name} · {room.state}
                  </span>
                ))}
              </div>
            </button>
          ))}
        </div>
      </section>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <section className="rounded-[18px] bg-white p-4 shadow-card ring-1 ring-black/[0.06]">
          <h3 className="text-[15px] font-semibold">Overdue / aging</h3>
          <div className="mt-2 grid gap-1.5">
            <Empty show={aging.length === 0} />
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
                <DaysBadge room={room} fallback={job.updatedAt} />
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-[18px] bg-white p-4 shadow-card ring-1 ring-black/[0.06]">
          <h3 className="text-[15px] font-semibold">Customer approvals pending</h3>
          <div className="mt-2 grid gap-1.5">
            <Empty show={approvals.length === 0} />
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
            <Empty show={materialCount === 0} />
            {statusMaterials.map((job) => (
              <button
                key={job.id}
                type="button"
                className="flex items-center justify-between rounded-[12px] bg-panel2 px-3 py-2 text-left"
                onClick={() => onOpenJob(job.id)}
              >
                <span>
                  <span className="block text-[14px] font-semibold">{job.name}</span>
                  <span className="text-[12px] text-muted">No pick list yet</span>
                </span>
                <span className="text-[12px] font-semibold text-[#C93400]">{job.materials}</span>
              </button>
            ))}
            {pickMaterials.map(({ job, room, item }) => (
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
            <Empty show={floor.length === 0} />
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
    </div>
  );
}
