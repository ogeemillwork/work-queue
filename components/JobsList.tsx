"use client";

import { useMemo, useState } from "react";
import { Job, JobState } from "@/lib/types";
import FadeIn from "./FadeIn";
import JobSummaryCard from "./JobSummaryCard";
import { EmptyState, PageHeader } from "./ui";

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
      <div className="mx-auto max-w-[880px] px-4 py-6 sm:px-6">
        <PageHeader title="Jobs" subtitle={`${jobs.length} active in the shop`} />
        <input
          type="search"
          className="apple-focus mt-5 min-h-[48px] w-full rounded-[14px] border-0 bg-white px-4 text-[16px] shadow-card placeholder:text-faint"
          placeholder="Search jobs or clients"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {FILTERS.map((item) => (
            <button
              key={item}
              type="button"
              className={`pressable shrink-0 rounded-full px-3.5 py-2 text-[13px] font-semibold ${
                filter === item ? "bg-ink text-white" : "bg-white text-ink shadow-card"
              }`}
              onClick={() => setFilter(item)}
            >
              {item}
            </button>
          ))}
        </div>

        <div className="mt-4 grid gap-3">
          {shown.length === 0 && (
            <div className="surface">
              <EmptyState title="No jobs match" detail="Try another search or filter." />
            </div>
          )}
          {shown.map((job) => (
            <JobSummaryCard key={job.id} job={job} onClick={() => onOpenJob(job.id)} />
          ))}
        </div>

        <button
          type="button"
          className="mt-4 min-h-[48px] w-full rounded-[16px] bg-white text-[15px] font-semibold shadow-card"
          onClick={onOpenArchive}
        >
          Archive · {archivedCount}
        </button>
      </div>
    </FadeIn>
  );
}
