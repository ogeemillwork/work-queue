"use client";

import Link from "next/link";
import { useState } from "react";
import { Job } from "@/lib/types";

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
    <main className="mx-auto max-w-[980px] px-4 py-5 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[22px] font-semibold tracking-[-0.022em]">Archive</h2>
          <p className="mt-1 text-[14px] text-muted tabular-nums">
            {jobs.length} job{jobs.length === 1 ? "" : "s"}
          </p>
        </div>
        <input
          type="search"
          className="apple-focus w-full rounded-[12px] border-0 bg-white px-3 py-2.5 text-[14px] shadow-card ring-1 ring-black/[0.06] sm:w-[280px]"
          placeholder="Search archived jobs"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="mt-4 overflow-hidden rounded-[16px] bg-white shadow-card ring-1 ring-black/[0.06]">
        {shown.length === 0 && (
          <p className="px-5 py-10 text-center text-[15px] text-muted">
            {jobs.length === 0
              ? "No archived jobs yet. A job moves here once every room is Complete."
              : "No archived jobs match that search."}
          </p>
        )}
        {shown.map((j) => (
          <div key={j.id} className="flex flex-wrap items-center gap-3 border-b border-black/[0.06] px-4 py-3 last:border-0">
            <Link href={`/job/${encodeURIComponent(j.id)}`} className="min-w-0 flex-1">
              <div className="truncate text-[15px] font-semibold">{j.name}</div>
              <div className="mt-0.5 text-[13px] text-muted">
                {j.client || "—"}
                {j.archivedAt ? ` · archived ${new Date(j.archivedAt).toLocaleDateString()}` : ""}
              </div>
            </Link>
            {canEdit && (
              <button
                className="rounded-full bg-panel2 px-3 py-1.5 text-[13px] font-semibold"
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
