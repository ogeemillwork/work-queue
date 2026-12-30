"use client";

import { daysInStage, formatDays, isStalled, stallThreshold } from "@/lib/aging";
import { Room } from "@/lib/types";

export default function DaysBadge({
  room,
  large = false,
  fallback,
}: {
  room: Room;
  large?: boolean;
  fallback?: string;
}) {
  const days = daysInStage(room, Date.now(), fallback);
  const stalled = isStalled(room, Date.now(), fallback);
  const aging = days !== null && !stalled && days >= Math.max(1, stallThreshold(room.state) - 1);
  const label = days === null ? "—" : `${days}d`;
  return (
    <span
      title={
        days === null
          ? "Stage age unknown"
          : `${formatDays(days)} in ${room.state} · stall after ${stallThreshold(room.state)}d`
      }
      className={`inline-flex h-fit shrink-0 items-center rounded-full px-2 py-[3px] font-semibold tabular-nums ${
        large ? "text-[13px]" : "text-[11px]"
      } ${
        stalled
          ? "bg-[#FFE5E3] text-[#D70015]"
          : aging
            ? "bg-[#FFF4E0] text-[#C93400]"
            : "bg-panel2 text-muted"
      }`}
    >
      {stalled ? `Aging · ${label}` : label}
    </span>
  );
}
