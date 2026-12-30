"use client";

import { defaultGate, gateReady } from "@/lib/shop";
import { Room } from "@/lib/types";

export default function ReleaseGate({ room }: { room: Room }) {
  const gate = defaultGate(room);
  const items = [
    { ok: gate.drawingsApproved, label: "Drawings" },
    { ok: gate.fieldDims, label: "Field Dims" },
    { ok: gate.materialsOnHand, label: "Materials" },
  ];
  return (
    <div className="mt-2 flex flex-wrap gap-1">
      {items.map((item) => (
        <span
          key={item.label}
          className={`rounded-full px-2 py-[2px] text-[10px] font-semibold ${
            item.ok ? "bg-[#E5F8EA] text-[#1F8A3B]" : "bg-panel2 text-muted"
          }`}
        >
          {item.ok ? "✓" : "·"} {item.label}
        </span>
      ))}
      {gateReady(gate) && <span className="rounded-full bg-[#E8F1FC] px-2 py-[2px] text-[10px] font-semibold text-accent">Ready</span>}
    </div>
  );
}
