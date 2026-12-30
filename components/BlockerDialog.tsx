"use client";

import { useState } from "react";
import { BLOCKER_CATEGORIES, BlockerCategory } from "@/lib/types";

const inputCls = "apple-focus w-full rounded-[12px] border-0 bg-panel2 px-3 py-2.5 text-ink";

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
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/25 p-4" onMouseDown={onClose}>
      <div
        className="w-full max-w-[420px] rounded-[20px] bg-white p-5 shadow-dialog ring-1 ring-black/[0.06]"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <h2 className="text-[22px] font-semibold tracking-[-0.02em]">Mark blocked</h2>
        <div className="mt-1 text-[13px] text-muted">{title}</div>
        <label className="mt-4 grid gap-1.5 text-[13px] font-medium">
          Category
          <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value as BlockerCategory)}>
            {BLOCKER_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="mt-3 grid gap-1.5 text-[13px] font-medium">
          Note
          <textarea
            className={`${inputCls} resize-y`}
            rows={3}
            placeholder="What is holding this up?"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        <div className="mt-5 flex justify-end gap-2">
          <button className="rounded-full bg-panel2 px-4 py-2 text-[14px] font-semibold" onClick={onClose}>
            Cancel
          </button>
          <button
            className="rounded-full bg-[#FF3B30] px-4 py-2 text-[14px] font-semibold text-white"
            onClick={() => onConfirm(category, note)}
          >
            Mark blocked
          </button>
        </div>
      </div>
    </div>
  );
}
