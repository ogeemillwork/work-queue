"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ChecklistEvent, ChecklistRun, missedItems, pacificTime, unansweredItems } from "@/lib/stageChecklists";
import { EmptyState, PageHeader, StageChip } from "./ui";

type Filter = "all" | "held" | "override" | "missed";

export default function BlockedOrMissedView({
  runs,
  events,
  showHistory,
  onToggleHistory,
  onReview,
}: {
  runs: ChecklistRun[];
  events: ChecklistEvent[];
  showHistory: boolean;
  onToggleHistory: () => void;
  onReview: (eventId: string) => void;
}) {
  const [filter, setFilter] = useState<Filter>("all");

  const groups = useMemo(() => {
    const map = new Map<string, { jobId: string; jobName: string; held: ChecklistRun[]; overrides: ChecklistEvent[]; missed: { run: ChecklistRun; text: string; who: string; when: string; note: string | null }[] }>();
    const ensure = (jobId: string, jobName: string) => {
      if (!map.has(jobId)) map.set(jobId, { jobId, jobName, held: [], overrides: [], missed: [] });
      return map.get(jobId)!;
    };
    if (filter === "all" || filter === "held") {
      for (const run of runs.filter((r) => r.status === "open" && unansweredItems(r).length > 0)) {
        ensure(run.job_id, run.job_name).held.push(run);
      }
    }
    const visibleEvents = events.filter((e) => showHistory || !e.reviewed_at);
    if (filter === "all" || filter === "override") {
      for (const event of visibleEvents.filter((e) => e.kind === "override")) {
        ensure(event.job_id || "unknown", event.job_name || "Unknown job").overrides.push(event);
      }
    }
    if (filter === "all" || filter === "missed") {
      for (const run of runs) {
        for (const item of missedItems(run)) {
          ensure(run.job_id, run.job_name).missed.push({
            run,
            text: item.text,
            who: item.answered_email || "Staff",
            when: item.answered_at || "",
            note: item.note,
          });
        }
      }
    }
    return Array.from(map.values());
  }, [runs, events, filter, showHistory]);

  return (
    <div className="mx-auto max-w-[880px] px-4 py-6 sm:px-6">
      <Link href="/" className="inline-flex min-h-[44px] items-center text-[14px] font-semibold text-accent">← Today</Link>
      <PageHeader title="Blocked or missed" subtitle="Rooms held by unanswered items, overrides, and No or N/A answers." />
      <div className="mt-4 flex flex-wrap gap-2">
        {([
          ["all", "All"],
          ["held", "Held"],
          ["override", "Overridden"],
          ["missed", "No or skipped"],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`rounded-full px-3.5 py-2 text-[13px] font-semibold ${filter === id ? "bg-ink text-white" : "bg-white shadow-card"}`}
            onClick={() => setFilter(id)}
          >
            {label}
          </button>
        ))}
        <button type="button" className="rounded-full bg-white px-3.5 py-2 text-[13px] font-semibold shadow-card" onClick={onToggleHistory}>
          {showHistory ? "Hide reviewed" : "Show reviewed"}
        </button>
      </div>

      {groups.length === 0 && (
        <div className="mt-6 surface">
          <EmptyState title="Nothing blocked" detail="Held rooms, overrides, and skipped checks will land here." />
        </div>
      )}
      {groups.map((group) => (
        <section key={group.jobId} className="mt-4 rounded-[20px] bg-white p-4 shadow-card sm:p-5">
          <Link href={`/job/${encodeURIComponent(group.jobId)}`} className="text-[18px] font-semibold tracking-[-0.02em] text-accent">
            {group.jobName}
          </Link>
          {group.held.map((run) => (
            <div key={run.id} className="mt-3 border-t border-line pt-3">
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/job/${encodeURIComponent(run.job_id)}#room-${encodeURIComponent(run.room_id)}`} className="font-semibold">
                  {run.room_name}
                </Link>
                <StageChip state={run.stage} />
                <span className="chip bg-dangerSoft text-[#D70015]">Held · {unansweredItems(run).length} unanswered</span>
              </div>
              <ul className="mt-2 space-y-1 text-[13px] text-muted">
                {unansweredItems(run).map((item) => (
                  <li key={item.id}>{item.text}</li>
                ))}
              </ul>
            </div>
          ))}
          {group.overrides.map((event) => (
            <div key={event.id} className="mt-3 border-t border-line pt-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="font-semibold">Override · {event.room_name}</div>
                <span className="chip bg-warnSoft text-[#9A6700]">{event.stage} → {event.to_stage}</span>
              </div>
              <div className="mt-1 text-[13px] text-muted">
                {event.actor_email} · {pacificTime(event.created_at)}
              </div>
              <div className="mt-1 text-[14px]">{event.reason}</div>
              {event.reviewed_at ? (
                <div className="mt-1 text-[12px] text-muted">Reviewed {pacificTime(event.reviewed_at)}</div>
              ) : (
                <button type="button" className="mt-2 min-h-[44px] rounded-[12px] bg-panel2 px-3 text-[13px] font-semibold" onClick={() => onReview(event.id)}>
                  Mark reviewed
                </button>
              )}
            </div>
          ))}
          {group.missed.map((item, i) => (
            <div key={`${item.run.id}-${i}`} className="mt-3 border-t border-line pt-3">
              <Link href={`/job/${encodeURIComponent(item.run.job_id)}#room-${encodeURIComponent(item.run.room_id)}`} className="font-semibold">
                {item.run.room_name} · No or N/A
              </Link>
              <div className="mt-1 text-[14px]">{item.text}</div>
              <div className="text-[12px] text-muted">
                {item.who} · {pacificTime(item.when)}
                {item.note ? ` · ${item.note}` : ""}
              </div>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}

export function blockedOrMissedCount(runs: ChecklistRun[], events: ChecklistEvent[]): number {
  const held = runs.filter((r) => r.status === "open" && unansweredItems(r).length > 0).length;
  const overrides = events.filter((e) => e.kind === "override" && !e.reviewed_at).length;
  const missed = runs.reduce((n, run) => n + missedItems(run).length, 0);
  return held + overrides + missed;
}
