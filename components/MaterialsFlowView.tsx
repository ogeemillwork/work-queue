"use client";

import { missingPartsCsv, missingPartsText, patchPickItem } from "@/lib/materials";
import { flowToStatus, materialFlow } from "@/lib/shop";
import { Job, MaterialFlow } from "@/lib/types";

const FLOWS: MaterialFlow[] = ["To Order", "On Order", "Delivered"];

export default function MaterialsFlowView({
  jobs,
  canEdit,
  onSaveJob,
  onOpenRoom,
}: {
  jobs: Job[];
  canEdit: boolean;
  onSaveJob: (job: Job) => void;
  onOpenRoom: (jobId: string, roomId: string) => void;
}) {
  const rows = jobs.flatMap((job) =>
    job.rooms.flatMap((room) => (room.pickList ?? []).map((item) => ({ job, room, item })))
  );

  function setFlow(job: Job, roomId: string, itemId: string, flow: MaterialFlow) {
    onSaveJob(patchPickItem(job, roomId, itemId, { status: flowToStatus(flow) }));
  }

  function copyList() {
    const parts = rows
      .filter(({ item }) => item.status !== "Received")
      .map(({ job, room, item }) => ({ job, room, item }));
    navigator.clipboard?.writeText(missingPartsText(parts)).catch(console.error);
  }

  function exportCsv() {
    const parts = rows
      .filter(({ item }) => item.status !== "Received")
      .map(({ job, room, item }) => ({ job, room, item }));
    const blob = new Blob([missingPartsCsv(parts)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ogee-materials.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="px-4 py-5 sm:px-6">
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[28px] font-semibold tracking-[-0.03em]">Materials</h2>
          <p className="mt-1 text-[14px] text-muted">To Order → On Order → Delivered</p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="rounded-full bg-white px-3 py-1.5 text-[13px] font-semibold ring-1 ring-black/[0.06]" onClick={copyList}>
            Copy
          </button>
          <button type="button" className="rounded-full bg-white px-3 py-1.5 text-[13px] font-semibold ring-1 ring-black/[0.06]" onClick={exportCsv}>
            CSV
          </button>
          <button type="button" className="rounded-full bg-white px-3 py-1.5 text-[13px] font-semibold ring-1 ring-black/[0.06]" onClick={() => window.print()}>
            Print
          </button>
        </div>
      </div>

      <div className="mx-auto mt-4 grid max-w-[1280px] gap-3 md:grid-cols-3">
        {FLOWS.map((flow) => {
          const col = rows.filter(({ item }) => materialFlow(item.status) === flow);
          return (
            <section key={flow} className="rounded-[16px] bg-white/70 p-2 ring-1 ring-black/[0.06]">
              <h3 className="px-2 py-2 text-[13px] font-semibold">
                {flow} <span className="tabular-nums text-muted">{col.length}</span>
              </h3>
              {col.map(({ job, room, item }) => (
                <div key={item.id} className="mb-2 rounded-[14px] bg-white p-3 shadow-card ring-1 ring-black/[0.06]">
                  <button type="button" className="w-full text-left" onClick={() => onOpenRoom(job.id, room.id)}>
                    <div className="text-[14px] font-semibold">{item.name}</div>
                    <div className="text-[12px] text-muted">
                      {job.name} · {room.name}
                    </div>
                    <div className="mt-1 text-[12px] text-muted">
                      {item.vendor || "No vendor"} · {item.qty || "—"} · {item.leadTime || "lead time TBD"}
                    </div>
                  </button>
                  {canEdit && flow !== "Delivered" && (
                    <button
                      type="button"
                      className="mt-2 min-h-[44px] rounded-full bg-accent px-3 py-2 text-[13px] font-semibold text-white"
                      onClick={() => setFlow(job, room.id, item.id, flow === "To Order" ? "On Order" : "Delivered")}
                    >
                      {flow === "To Order" ? "Mark Ordered" : "Mark Delivered"}
                    </button>
                  )}
                </div>
              ))}
            </section>
          );
        })}
      </div>
    </div>
  );
}
