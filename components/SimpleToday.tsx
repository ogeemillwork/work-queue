"use client";

import { missingParts } from "@/lib/materials";
import { stalledRooms } from "@/lib/aging";
import { Job, Subtask } from "@/lib/types";
import CountUp from "./CountUp";
import FadeIn from "./FadeIn";

function isoDate(d = new Date()): string {
  return d.toISOString().slice(0, 10);
}

function addDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return isoDate(d);
}

function waitingOnOthers(task: Subtask): boolean {
  if ((task.status ?? "") === "Blocked" || task.blocker) return true;
  return /waiting on|awaiting|client approval|pending approval/i.test(task.title);
}

function Empty() {
  return <p className="px-1 py-2 text-[14px] text-muted">Nothing here right now.</p>;
}

export default function SimpleToday({
  jobs,
  botsNeedYou,
  blockedOrMissed,
  onOpenJob,
  onOpenBots,
  onOpenBlocked,
}: {
  jobs: Job[];
  botsNeedYou: number;
  blockedOrMissed: number | null;
  onOpenJob: (jobId: string, hash?: string) => void;
  onOpenBots: () => void;
  onOpenBlocked: () => void;
}) {
  const today = isoDate();
  const week = addDays(7);
  const dueRows = [
    ...jobs
      .filter((j) => j.due && j.due <= week)
      .map((job) => ({
        key: `job-${job.id}`,
        title: job.name,
        meta: job.due < today ? `Overdue · ${job.due}` : `Due ${job.due}`,
        overdue: job.due < today,
        due: job.due,
        jobId: job.id,
      })),
    ...jobs.flatMap((job) =>
      job.subtasks
        .filter((s) => !s.done && s.due && s.due <= week)
        .map((task) => ({
          key: task.id,
          title: task.title,
          meta: `${job.name} · ${task.due < today ? "Overdue" : "Due"} ${task.due}`,
          overdue: task.due < today,
          due: task.due,
          jobId: job.id,
        }))
    ),
  ].sort((a, b) => Number(b.overdue) - Number(a.overdue) || a.due.localeCompare(b.due));
  const open = jobs.flatMap((job) => job.subtasks.filter((s) => !s.done).map((task) => ({ job, task })));
  const mine = open.filter(({ task }) => !waitingOnOthers(task));
  const others = open.filter(({ task }) => waitingOnOthers(task));
  const aging = stalledRooms(jobs).length;
  const missing = missingParts(jobs).length;
  const waitingJobs = jobs.filter((j) => j.materials !== "Ready").length;

  return (
    <div className="mx-auto max-w-[760px] px-4 py-5">
      <FadeIn>
        <div className="today-spotlight">
          <h1 className="text-[28px] font-semibold tracking-[-0.03em]">Today</h1>
          <p className="mt-1 text-[14px] text-muted">What needs you, in order.</p>
        </div>
      </FadeIn>

      <FadeIn delay={40}>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <div className="pressable rounded-[16px] bg-white px-4 py-3 shadow-card ring-1 ring-black/[0.06]">
          <div className="text-[12px] text-muted">Aging rooms</div>
          <div className="text-[24px] font-semibold">
            <CountUp to={aging} />
          </div>
        </div>
        <div className="pressable rounded-[16px] bg-white px-4 py-3 shadow-card ring-1 ring-black/[0.06]">
          <div className="text-[12px] text-muted">Materials to watch</div>
          <div className="text-[24px] font-semibold">
            <CountUp to={missing} />
          </div>
          <div className="text-[12px] text-muted">{waitingJobs} jobs not ready</div>
        </div>
      </div>
      </FadeIn>

      <button
        type="button"
        onClick={onOpenBots}
        className="pressable mt-2 flex min-h-[56px] w-full items-center justify-between rounded-[16px] bg-white px-4 py-3 text-left shadow-card ring-1 ring-black/[0.06]"
      >
        <span>
          <span className="block text-[15px] font-semibold">Bots need you ({botsNeedYou})</span>
          <span className="text-[13px] text-muted">Approvals, choices, and sends waiting on you</span>
        </span>
        <span className="text-[18px] text-muted">›</span>
      </button>

      {blockedOrMissed !== null && (
        <button
          type="button"
          onClick={onOpenBlocked}
          className="pressable mt-2 flex min-h-[56px] w-full items-center justify-between rounded-[16px] bg-white px-4 py-3 text-left shadow-card ring-1 ring-black/[0.06]"
        >
          <span>
            <span className="block text-[15px] font-semibold">Blocked or missed ({blockedOrMissed})</span>
            <span className="text-[13px] text-muted">Held rooms, overrides, and No or N/A answers</span>
          </span>
          <span className="text-[18px] text-muted">›</span>
        </button>
      )}

      <FadeIn delay={80}>
      <Section title="Overdue & due this week">
        {dueRows.length === 0 && <Empty />}
        {dueRows.map((row) => (
          <Row key={row.key} title={row.title} meta={row.meta} alert={row.overdue} onClick={() => onOpenJob(row.jobId)} />
        ))}
      </Section>

      <Section title="Waiting on me">
        {mine.length === 0 && <Empty />}
        {mine.map(({ job, task }) => (
          <Row
            key={task.id}
            title={task.title}
            meta={`${job.name} · ${task.employee || "Unassigned"}`}
            onClick={() => onOpenJob(job.id, "tasks")}
          />
        ))}
      </Section>

      <Section title="Waiting on others">
        {others.length === 0 && <Empty />}
        {others.map(({ job, task }) => (
          <Row
            key={task.id}
            title={task.title}
            meta={`${job.name} · ${task.blocker?.category || "Blocked"}`}
            onClick={() => onOpenJob(job.id, "tasks")}
          />
        ))}
      </Section>

      <Section title="Active jobs">
        {jobs.length === 0 && <Empty />}
        {jobs.map((job) => (
          <Row
            key={job.id}
            title={job.name}
            meta={`${job.client || "No client"} · ${job.rooms.map((r) => r.state).join(", ")}`}
            onClick={() => onOpenJob(job.id)}
          />
        ))}
      </Section>
      </FadeIn>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-5">
      <h2 className="mb-2 text-[13px] font-semibold text-muted">{title}</h2>
      <div className="overflow-hidden rounded-[16px] bg-white shadow-card ring-1 ring-black/[0.06]">{children}</div>
    </section>
  );
}

function Row({
  title,
  meta,
  alert,
  onClick,
}: {
  title: string;
  meta: string;
  alert?: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" onClick={onClick} className="pressable flex min-h-[56px] w-full flex-col justify-center border-b border-black/[0.06] px-4 py-3 text-left last:border-0">
      <span className="text-[15px] font-semibold">{title}</span>
      <span className={`text-[13px] ${alert ? "font-semibold text-[#D70015]" : "text-muted"}`}>{meta}</span>
    </button>
  );
}
