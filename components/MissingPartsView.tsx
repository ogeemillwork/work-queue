"use client";

import { missingParts, missingPartsCsv, missingPartsText } from "@/lib/materials";
import { Job } from "@/lib/types";

export default function MissingPartsView({
  jobs,
  onOpenRoom,
}: {
  jobs: Job[];
  onOpenRoom: (jobId: string, roomId: string) => void;
}) {
  const parts = missingParts(jobs);

  function copyList() {
    navigator.clipboard?.writeText(missingPartsText(parts)).catch(console.error);
  }

  function exportCsv() {
    const blob = new Blob([missingPartsCsv(parts)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ogee-missing-parts.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto max-w-[980px] px-4 py-5 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[22px] font-semibold tracking-[-0.022em]">Missing Parts</h2>
          <p className="mt-1 text-[14px] text-muted tabular-nums">{parts.length} unreceived items across active jobs</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="rounded-full bg-panel2 px-3 py-1.5 text-[13px] font-semibold" onClick={copyList}>
            Copy
          </button>
          <button type="button" className="rounded-full bg-panel2 px-3 py-1.5 text-[13px] font-semibold" onClick={exportCsv}>
            Export CSV
          </button>
          <button type="button" className="rounded-full bg-panel2 px-3 py-1.5 text-[13px] font-semibold" onClick={() => window.print()}>
            Print
          </button>
        </div>
      </div>

      <div className="mt-4 overflow-hidden rounded-[16px] bg-white shadow-card ring-1 ring-black/[0.06]">
        {parts.length === 0 ? (
          <p className="px-5 py-10 text-center text-[15px] text-muted">Every pick-list item has been received.</p>
        ) : (
          parts.map(({ job, room, item }) => (
            <button
              key={`${job.id}-${item.id}`}
              type="button"
              className="flex w-full items-start justify-between gap-3 border-b border-black/[0.06] px-4 py-3 text-left last:border-0 apple-ease hover:bg-[#FAFAFC]"
              onClick={() => onOpenRoom(job.id, room.id)}
            >
              <div className="min-w-0">
                <div className="text-[15px] font-semibold tracking-[-0.016em]">{item.name}</div>
                <div className="mt-0.5 text-[13px] text-muted">
                  {job.name} · {room.name} · {item.category}
                  {item.note ? ` · ${item.note}` : ""}
                </div>
              </div>
              <div className="shrink-0 text-right">
                <div
                  className={`text-[12px] font-semibold ${
                    item.status === "Missing" ? "text-[#D70015]" : item.status === "Needed" ? "text-[#C93400]" : "text-accent"
                  }`}
                >
                  {item.status}
                </div>
                <div className="text-[12px] tabular-nums text-muted">{item.qty || "—"}</div>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
