"use client";

import { ReactNode } from "react";
import { stageTone } from "@/lib/design";
import { JobState } from "@/lib/types";

export function PageHeader({
  kicker,
  title,
  subtitle,
  action,
}: {
  kicker?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div className="min-w-0">
        {kicker && <div className="page-kicker mb-2">{kicker}</div>}
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="mt-2 max-w-[42ch] text-[15px] leading-snug text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({
  title,
  detail,
}: {
  title: string;
  detail?: string;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-panel2 text-[20px] text-faint">○</div>
      <div className="text-[16px] font-semibold tracking-[-0.02em]">{title}</div>
      {detail && <p className="mt-1 max-w-[28ch] text-[13px] leading-relaxed text-muted">{detail}</p>}
    </div>
  );
}

export function StageChip({
  state,
  label,
}: {
  state: JobState | string;
  label?: string;
}) {
  const tone = stageTone(state);
  return (
    <span className="chip" style={{ background: tone.bg, color: tone.fg }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: tone.bar }} />
      {label ?? state}
    </span>
  );
}

export function ProgressBar({ pct, tone = "#0071E3" }: { pct: number; tone?: string }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-fill">
      <div className="h-full rounded-full apple-ease" style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: tone }} />
    </div>
  );
}

export function SheetFrame({
  children,
  onClose,
  wide,
}: {
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 backdrop-blur-[2px] md:items-center md:p-6" onMouseDown={onClose}>
      <div
        className={`sheet-safe max-h-[92vh] w-full overflow-y-auto rounded-t-[24px] bg-white p-5 shadow-dialog md:rounded-[24px] ${wide ? "max-w-[560px]" : "max-w-[480px]"}`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="sheet-grabber" />
        {children}
      </div>
    </div>
  );
}
