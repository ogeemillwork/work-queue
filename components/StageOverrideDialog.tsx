"use client";

import { useState } from "react";

export default function StageOverrideDialog({
  title,
  unchecked,
  onConfirm,
  onClose,
}: {
  title: string;
  unchecked: string[];
  onConfirm: (reason: string) => void;
  onClose: () => void;
}) {
  const [reason, setReason] = useState("");
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/25 md:items-center" onMouseDown={onClose}>
      <div className="sheet-safe w-full max-w-[480px] rounded-t-[20px] bg-white p-4 shadow-dialog md:rounded-[20px]" onMouseDown={(e) => e.stopPropagation()}>
        <h2 className="text-[20px] font-semibold">Override and move</h2>
        <p className="mt-1 text-[14px] text-muted">{title}</p>
        <ul className="mt-2 list-disc pl-5 text-[13px]">
          {unchecked.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <textarea
          className="apple-focus mt-3 min-h-[88px] w-full rounded-[12px] bg-panel2 px-3 py-2 text-[16px]"
          placeholder="Reason required"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <div className="mt-3 flex gap-2">
          <button type="button" className="min-h-[44px] flex-1 rounded-full bg-panel2 text-[14px] font-semibold" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="min-h-[44px] flex-1 rounded-full bg-accent text-[14px] font-semibold text-white"
            onClick={() => {
              if (!reason.trim()) return;
              onConfirm(reason.trim());
            }}
          >
            Override and move
          </button>
        </div>
      </div>
    </div>
  );
}
