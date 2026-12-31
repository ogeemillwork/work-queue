"use client";

import { useState } from "react";
import { SheetFrame } from "./ui";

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
    <SheetFrame onClose={onClose}>
      <h2 className="text-[22px] font-semibold tracking-[-0.03em]">Override and move</h2>
      <p className="mt-1 text-[14px] text-muted">{title}</p>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-[13px] text-muted">
        {unchecked.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      <textarea
        className="apple-focus mt-4 min-h-[88px] w-full rounded-[12px] bg-panel2 px-3 py-2 text-[16px]"
        placeholder="Reason required"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
      />
      <div className="mt-4 flex gap-2">
        <button type="button" className="btn btn-secondary flex-1" onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className="btn btn-primary flex-1"
          onClick={() => {
            if (!reason.trim()) return;
            onConfirm(reason.trim());
          }}
        >
          Override and move
        </button>
      </div>
    </SheetFrame>
  );
}
