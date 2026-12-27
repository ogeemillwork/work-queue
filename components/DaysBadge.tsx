"use client";

import { daysInStage, formatDays, isStalled, stallThreshold } from "@/lib/aging";
import { Room } from "@/lib/types";

export default function DaysBadge({ room, large = false }: { room: Room; large?: boolean }) {
  const days = daysInStage(room);
  const stalled = isStalled(room);
  const label = days === null ? "—" : `${days}d`;
  return (
    <span
      title={
        days === null
          ? "Stage age unknown"
          : `${formatDays(days)} in ${room.state} · stall after ${stallThreshold(room.state)}d`
      }
      className={`h-fit shrink-0 rounded-full border px-[6px] py-[3px] font-extrabold ${
        large ? "text-[13px]" : "text-[10px]"
      } ${stalled ? "border-danger bg-[#3b1d1d] text-[#ffb8b8]" : "border-[#52606e] text-[#bcc8d4]"}`}
    >
      {stalled ? `Stalled · ${label}` : label}
    </span>
  );
}
