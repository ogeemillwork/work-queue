"use client";

import Link from "next/link";
import { useState } from "react";
import { Job } from "@/lib/types";
import { EmptyState, PageHeader } from "./ui";

export default function ArchivePage({
  jobs,
  canEdit,
  onRestore,
}: {
  jobs: Job[];
  canEdit: boolean;
  onRestore: (id: string) => void;
}) {
  const [search, setSearch] = useState("");
  const q = search.trim().toLowerCase();
  const shown = jobs
    .filter((j) => !q || `${j.name} ${j.client} ${j.notes}`.toLowerCase().includes(q))
    .sort((a, b) => (b.archivedAt ?? "").localeCompare(a.archivedAt ?? ""));

  return (
    <main className="mx-auto max-w-[880px] px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <PageHeader title="Archive" subtitle={`${jobs.length} job${jobs.length === 1 ? "" : "s"}`} />
        <input
          type="search"
          className="apple-focus w-full rounded-[14px] border-0 bg-white px-4 py-2.5 text-[15px] shadow-card sm:w-[280px]"
          placeholder="Search archived jobs"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="mt-5 inset-group">
        {shown.length === 0 && (
          <EmptyState
            title={jobs.length === 0 ? "No archived jobs yet" : "No matches"}
            detail={jobs.length === 0 ? "A job moves here once every room is Complete." : "Try another search."}
          />
        )}
        {shown.map((j) => (
          <div key={j.id} className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3.5 last:border-0">
            <Link href={`/job/${encodeURIComponent(j.id)}`} className="min-w-0 flex-1">
              <div className="truncate text-[16px] font-semibold tracking-[-0.02em]">{j.name}</div>
              <div className="mt-0.5 text-[13px] text-muted">
                {j.client || "—"}
                {j.archivedAt ? ` · archived ${new Date(j.archivedAt).toLocaleDateString()}` : ""}
              </div>
            </Link>
            {canEdit && (
              <button
                className="rounded-[12px] bg-panel2 px-3 py-2 text-[13px] font-semibold"
                onClick={() => onRestore(j.id)}
              >
                Restore
              </button>
            )}
          </div>
        ))}
      </div>
    </main>
  );
}
