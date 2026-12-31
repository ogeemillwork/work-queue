"use client";

import { missingParts } from "@/lib/materials";
import { stalledRooms } from "@/lib/aging";
import { Job, Subtask } from "@/lib/types";
import CountUp from "./CountUp";
import FadeIn from "./FadeIn";
import JobSummaryCard from "./JobSummaryCard";
import { EmptyState, PageHeader } from "./ui";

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

function todayLabel(): string {
  return new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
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
    <div className="mx-auto max-w-[880px] px-4 py-6 sm:px-6">
      <FadeIn>
        <PageHeader kicker={todayLabel()} title="Today" subtitle="What needs you, in order." />
      </FadeIn>

      <FadeIn delay={40}>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <div className="pressable rounded-[20px] bg-white px-4 py-4 shadow-card">
            <div className="text-[12px] font-semibold uppercase tracking-[0.04em] text-muted">Aging rooms</div>
            <div className="mt-1 text-[32px] font-semibold tracking-[-0.04em]">
              <CountUp to={aging} />
            </div>
          </div>
          <div className="pressable rounded-[20px] bg-white px-4 py-4 shadow-card">
            <div className="text-[12px] font-semibold uppercase tracking-[0.04em] text-muted">Materials to watch</div>
            <div className="mt-1 text-[32px] font-semibold tracking-[-0.04em]">
              <CountUp to={missing} />
            </div>
            <div className="mt-1 text-[12px] text-muted">{waitingJobs} jobs not ready</div>
          </div>
        </div>
      </FadeIn>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={onOpenBots}
          className="pressable flex min-h-[72px] items-center justify-between rounded-[20px] bg-white px-4 py-4 text-left shadow-card"
        >
          <span>
            <span className="block text-[16px] font-semibold tracking-[-0.02em]">Bots need you</span>
            <span className="text-[13px] text-muted">Approvals, choices, and sends waiting on you</span>
          </span>
          <span className="ml-3 flex h-8 min-w-8 items-center justify-center rounded-full bg-warnSoft px-2 text-[13px] font-semibold tabular-nums text-[#9A6700]">
            {botsNeedYou}
          </span>
        </button>

        {blockedOrMissed !== null && (
          <button
            type="button"
            onClick={onOpenBlocked}
            className="pressable flex min-h-[72px] items-center justify-between rounded-[20px] bg-white px-4 py-4 text-left shadow-card"
          >
            <span>
              <span className="block text-[16px] font-semibold tracking-[-0.02em]">Blocked or missed</span>
              <span className="text-[13px] text-muted">Held rooms, overrides, and No or N/A answers</span>
            </span>
            <span className="ml-3 flex h-8 min-w-8 items-center justify-center rounded-full bg-dangerSoft px-2 text-[13px] font-semibold tabular-nums text-[#D70015]">
              {blockedOrMissed}
            </span>
          </button>
        )}
      </div>

      <FadeIn delay={80}>
        <Section title="Overdue & due this week">
          {dueRows.length === 0 && <EmptyState title="Nothing due this week" detail="Jobs and tasks with dates will land here." />}
          {dueRows.map((row) => (
            <Row key={row.key} title={row.title} meta={row.meta} alert={row.overdue} onClick={() => onOpenJob(row.jobId)} />
          ))}
        </Section>

        <Section title="Waiting on me">
          {mine.length === 0 && <EmptyState title="You’re clear" detail="Open tasks assigned to the shop will show up here." />}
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
          {others.length === 0 && <EmptyState title="Nothing waiting" detail="Blocked or client-held tasks will collect here." />}
          {others.map(({ job, task }) => (
            <Row
              key={task.id}
              title={task.title}
              meta={`${job.name} · ${task.blocker?.category || "Blocked"}`}
              alert
              onClick={() => onOpenJob(job.id, "tasks")}
            />
          ))}
        </Section>

        <section className="mt-8">
          <h2 className="section-label mb-3">Active jobs</h2>
          {jobs.length === 0 && (
            <div className="surface">
              <EmptyState title="No active jobs" detail="Add a job to start the shop queue." />
            </div>
          )}
          <div className="grid gap-3">
            {jobs.map((job) => (
              <JobSummaryCard key={job.id} job={job} onClick={() => onOpenJob(job.id)} />
            ))}
          </div>
        </section>
      </FadeIn>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="section-label mb-3">{title}</h2>
      <div className="inset-group">{children}</div>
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
    <button type="button" onClick={onClick} className="pressable flex min-h-[60px] w-full items-center justify-between gap-3 border-b border-line px-4 py-3.5 text-left last:border-0">
      <span className="min-w-0">
        <span className="block truncate text-[16px] font-semibold tracking-[-0.02em]">{title}</span>
        <span className={`mt-0.5 block truncate text-[13px] ${alert ? "font-semibold text-[#D70015]" : "text-muted"}`}>{meta}</span>
      </span>
      <span className="text-[18px] text-faint">›</span>
    </button>
  );
}
