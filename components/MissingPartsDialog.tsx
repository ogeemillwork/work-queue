"use client";

import { useEffect } from "react";
import { missingParts, missingPartsCsv, missingPartsText } from "@/lib/materials";
import { Job } from "@/lib/types";

export default function MissingPartsDialog({
  jobs,
  onOpenJob,
  onClose,
}: {
  jobs: Job[];
  onOpenJob: (id: string) => void;
  onClose: () => void;
}) {
  const parts = missingParts(jobs);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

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
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4 print:static print:bg-white print:p-0" onMouseDown={onClose}>
      <div
        className="w-full max-w-[820px] rounded-[18px] border border-line bg-[#151c24] p-[18px] shadow-dialog print:max-w-none print:border-0 print:bg-white print:text-black print:shadow-none"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between print:hidden">
          <div>
            <h2 className="text-2xl font-bold">Missing Parts</h2>
            <div className="text-[13px] text-muted">Unreceived pick-list items across active jobs</div>
          </div>
          <button className="px-2 text-[25px] leading-none" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>
        <h2 className="hidden text-2xl font-bold print:block">OGEE Millwork — Missing Parts</h2>

        <div className="mt-3 flex flex-wrap gap-2 print:hidden">
          <button className="rounded-[10px] border border-line bg-panel2 px-[11px] py-2 text-[13px] font-bold" onClick={copyList}>
            Copy list
          </button>
          <button className="rounded-[10px] border border-line bg-panel2 px-[11px] py-2 text-[13px] font-bold" onClick={exportCsv}>
            Export CSV
          </button>
          <button className="rounded-[10px] border border-line bg-panel2 px-[11px] py-2 text-[13px] font-bold" onClick={() => window.print()}>
            Print
          </button>
          <span className="self-center text-[12px] text-muted">{parts.length} open item{parts.length === 1 ? "" : "s"}</span>
        </div>

        {parts.length === 0 ? (
          <p className="mt-4 text-[13px] text-muted">Every pick-list item on active jobs has been received.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-line text-[11px] uppercase tracking-[.06em] text-muted print:text-black">
                  <th className="py-2 pr-2 font-extrabold">Status</th>
                  <th className="py-2 pr-2 font-extrabold">Item</th>
                  <th className="py-2 pr-2 font-extrabold">Job / room</th>
                  <th className="py-2 font-extrabold">Qty</th>
                </tr>
              </thead>
              <tbody>
                {parts.map(({ job, room, item }) => (
                  <tr key={`${job.id}-${item.id}`} className="border-b border-[#2b3743] print:border-[#ccc]">
                    <td className="py-2 pr-2">
                      <span
                        className={`rounded-full border px-[7px] py-[2px] text-[11px] font-extrabold ${
                          item.status === "Missing"
                            ? "border-danger text-[#ffb8b8]"
                            : item.status === "Needed"
                              ? "border-warn text-[#f0c86c]"
                              : "border-info text-[#8ec8ef]"
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="py-2 pr-2">
                      <div className="font-bold">{item.name}</div>
                      <div className="text-[12px] text-muted print:text-[#333]">
                        {item.category}
                        {item.note ? ` · ${item.note}` : ""}
                      </div>
                    </td>
                    <td className="py-2 pr-2">
                      <button className="text-left font-bold text-[#8ec8ef] underline print:text-black print:no-underline" onClick={() => onOpenJob(job.id)}>
                        {job.name}
                      </button>
                      <div className="text-[12px] text-muted print:text-[#333]">{room.name}</div>
                    </td>
                    <td className="py-2">{item.qty || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-[18px] flex border-t border-line pt-3.5 print:hidden">
          <span className="flex-1" />
          <button className="rounded-[10px] border border-line bg-panel2 px-[11px] py-2 font-bold" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
