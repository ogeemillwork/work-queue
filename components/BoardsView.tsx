"use client";

import { useState } from "react";
import { PREPROD_COLUMNS, SHOP_COLUMNS, defaultGate, gateReady, preprodColumn, shopColumn } from "@/lib/shop";
import { Job, Room } from "@/lib/types";
import DaysBadge from "./DaysBadge";
import ReleaseGate from "./ReleaseGate";
import SegmentedControl from "./SegmentedControl";

export default function BoardsView({
  jobs,
  onOpenRoom,
  onOpenJob,
}: {
  jobs: Job[];
  onOpenRoom: (jobId: string, roomId: string) => void;
  onOpenJob: (jobId: string) => void;
}) {
  const [board, setBoard] = useState<"preprod" | "shop">("shop");
  const [layout, setLayout] = useState<"board" | "list">("board");
  const rooms = jobs.flatMap((job) => job.rooms.map((room) => ({ job, room })));
  const columns = board === "preprod" ? PREPROD_COLUMNS : SHOP_COLUMNS;

  function columnOf(room: Room) {
    return board === "preprod" ? preprodColumn(room) : shopColumn(room);
  }

  const visible = rooms.filter(({ room }) => columnOf(room));

  return (
    <div className="px-4 py-5 sm:px-6">
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[28px] font-semibold tracking-[-0.03em]">Boards</h2>
          <p className="mt-1 text-[14px] text-muted">Release ready rooms independently while another room waits.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <SegmentedControl
            value={board}
            onChange={setBoard}
            options={[
              { id: "preprod", label: "Pre-Prod & Engineering" },
              { id: "shop", label: "Shop Floor" },
            ]}
          />
          <SegmentedControl
            value={layout}
            onChange={setLayout}
            options={[
              { id: "board", label: "Board" },
              { id: "list", label: "List" },
            ]}
          />
        </div>
      </div>

      {layout === "list" ? (
        <div className="mx-auto mt-4 max-w-[1100px] overflow-hidden rounded-[16px] bg-white shadow-card ring-1 ring-black/[0.06]">
          {visible.map(({ job, room }) => (
            <button
              key={room.id}
              type="button"
              className="flex w-full items-start justify-between gap-3 border-b border-black/[0.06] px-4 py-3 text-left last:border-0"
              onClick={() => onOpenRoom(job.id, room.id)}
            >
              <div>
                <div className="text-[15px] font-semibold">{room.name}</div>
                <div className="text-[13px] text-muted">
                  {job.name} · {columnOf(room)}
                </div>
                <ReleaseGate room={room} />
              </div>
              <DaysBadge room={room} />
            </button>
          ))}
        </div>
      ) : (
        <div className="mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 md:grid md:grid-flow-col md:auto-cols-[minmax(220px,1fr)] md:overflow-visible">
          {columns.map((column) => {
            const col = visible.filter(({ room }) => columnOf(room) === column);
            return (
              <section key={column} className="min-h-[280px] w-[min(86vw,320px)] shrink-0 snap-start rounded-[16px] bg-white/70 p-2 ring-1 ring-black/[0.06] md:w-auto">
                <h3 className="px-2 py-2 text-[13px] font-semibold">
                  {column} <span className="tabular-nums text-muted">{col.length}</span>
                </h3>
                {col.map(({ job, room }) => (
                  <button
                    key={room.id}
                    type="button"
                    className="mb-2 w-full rounded-[14px] bg-white p-3 text-left shadow-card ring-1 ring-black/[0.06]"
                    onClick={() => onOpenRoom(job.id, room.id)}
                  >
                    <div className="text-[14px] font-semibold">{room.name}</div>
                    <button
                      type="button"
                      className="text-[12px] text-muted"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenJob(job.id);
                      }}
                    >
                      {job.name}
                    </button>
                    <div className="mt-1">
                      <DaysBadge room={room} />
                    </div>
                    <ReleaseGate room={room} />
                    {gateReady(defaultGate(room)) && !room.releasedToShop && board === "preprod" && (
                      <div className="mt-2 text-[11px] font-semibold text-accent">Ready to release</div>
                    )}
                  </button>
                ))}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
