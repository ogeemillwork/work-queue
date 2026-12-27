"use client";

import { useState } from "react";
import { BLOCKER_CATEGORIES, BlockerCategory } from "@/lib/types";

const inputCls = "w-full rounded-[10px] border border-line bg-[#0f151c] px-2.5 py-[9px] text-ink";

export default function BlockerDialog({
  title,
  onConfirm,
  onClose,
}: {
  title: string;
  onConfirm: (category: BlockerCategory, note: string) => void;
  onClose: () => void;
}) {
  const [category, setCategory] = useState<BlockerCategory>("Material Shortage");
  const [note, setNote] = useState("");

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-black/70 p-4" onMouseDown={onClose}>
      <div
        className="w-full max-w-[440px] rounded-[18px] border border-line bg-[#151c24] p-[18px] shadow-dialog"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-2xl font-bold">Mark blocked</h2>
            <div className="text-[13px] text-muted">{title}</div>
          </div>
          <button className="px-2 text-[25px] leading-none" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>
        <label className="mt-4 grid gap-[5px] text-[13px] [font-weight:650]">
          Blocker category
          <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value as BlockerCategory)}>
            {BLOCKER_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="mt-3 grid gap-[5px] text-[13px] [font-weight:650]">
          Note (optional)
          <textarea
            className={`${inputCls} resize-y`}
            rows={3}
            placeholder="What is holding this up?"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        <div className="mt-[18px] flex gap-2 border-t border-line pt-3.5">
          <span className="flex-1" />
          <button className="rounded-[10px] border border-line bg-panel2 px-[11px] py-2 font-bold" onClick={onClose}>
            Cancel
          </button>
          <button
            className="rounded-[10px] border border-[#6d3232] bg-[#3b1d1d] px-[11px] py-2 font-bold text-[#ffb8b8]"
            onClick={() => onConfirm(category, note)}
          >
            Mark blocked
          </button>
        </div>
      </div>
    </div>
  );
}
