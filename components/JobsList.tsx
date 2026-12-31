"use client";

import { useMemo, useState } from "react";
import { Job, JobState } from "@/lib/types";
import FadeIn from "./FadeIn";

const FILTERS = ["All", "Pre-production", "In shop", "Install", "Leads & admin"] as const;
type Filter = (typeof FILTERS)[number];

const PREPROD: JobState[] = ["Engineering", "Approval", "Procurement", "Pre-Production", "Final Dimensions", "Design"];
const SHOP: JobState[] = ["Production", "FAB", "Cut", "Assembly", "Finish", "Pack", "Check Staging", "Shipping", "Finish Coordination"];
const INSTALL: JobState[] = ["Delivered", "Installation", "Closeout", "Adjustment"];
const LEADS: JobState[] = ["Discovery", "Estimate", "Payment"];

function matchesFilter(job: Job, filter: Filter): boolean {
  if (filter === "All") return true;
  const states = job.rooms.map((r) => r.state);
  if (filter === "Pre-production") return states.some((s) => PREPROD.includes(s));
  if (filter === "In shop") return states.some((s) => SHOP.includes(s));
  if (filter === "Install") return states.some((s) => INSTALL.includes(s));
  return states.some((s) => LEADS.includes(s));
}

export default function JobsList({
  jobs,
  archivedCount,
  onOpenJob,
  onOpenArchive,
}: {
  jobs: Job[];
  archivedCount: number;
  onOpenJob: (jobId: string) => void;
  onOpenArchive: () => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("All");
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return jobs.filter((job) => {
      const text = `${job.name} ${job.client} ${job.lead}`.toLowerCase();
      return (!q || text.includes(q)) && matchesFilter(job, filter);
    });
  }, [jobs, query, filter]);

  return (
    <FadeIn>
    <div className="mx-auto max-w-[760px] px-4 py-5">
      <h1 className="text-[28px] font-semibold tracking-[-0.03em]">Jobs</h1>
      <input
        type="search"
        className="apple-focus mt-3 min-h-[44px] w-full rounded-[14px] border-0 bg-white px-3 py-2 text-[16px] shadow-card ring-1 ring-black/[0.06]"
        placeholder="Search jobs or clients"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="mt-3 flex flex-wrap gap-2">
        {FILTERS.map((item) => (
          <button
            key={item}
            type="button"
            className={`pressable shrink-0 rounded-full px-3 py-2 text-[13px] font-semibold ${
              filter === item ? "bg-ink text-white" : "bg-white text-ink ring-1 ring-black/[0.06]"
            }`}
            onClick={() => setFilter(item)}
          >
            {item}
          </button>
        ))}
      </div>

      <div className="mt-3 overflow-hidden rounded-[16px] bg-white shadow-card ring-1 ring-black/[0.06]">
        {shown.length === 0 && <p className="px-4 py-8 text-center text-[14px] text-muted">No jobs match.</p>}
        {shown.map((job) => {
          const open = job.subtasks.filter((s) => !s.done).length;
          return (
            <button
              key={job.id}
              type="button"
              className="pressable flex min-h-[72px] w-full flex-col justify-center border-b border-black/[0.06] px-4 py-3 text-left last:border-0"
              onClick={() => onOpenJob(job.id)}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[16px] font-semibold">{job.name}</div>
                  <div className="text-[13px] text-muted">{job.client || "No client"}</div>
                </div>
                <div className="text-right text-[12px] tabular-nums text-muted">
                  <div>{job.due || "No due date"}</div>
                  <div>{open} open</div>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {job.rooms.map((room) => (
                  <span key={room.id} className="rounded-full bg-panel2 px-2 py-1 text-[11px] font-semibold text-muted">
                    {room.name} · {room.state}
                  </span>
                ))}
              </div>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        className="mt-4 min-h-[44px] w-full rounded-[14px] bg-white text-[14px] font-semibold shadow-card ring-1 ring-black/[0.06]"
        onClick={onOpenArchive}
      >
        Archive · {archivedCount}
      </button>
    </div>
    </FadeIn>
  );
}
