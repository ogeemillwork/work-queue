"use client";

import { ChecklistRun, pacificTime, runProgress } from "@/lib/stageChecklists";

export default function StageChecklist({
  run,
  canAnswer,
  onAnswer,
}: {
  run: ChecklistRun | undefined;
  canAnswer: boolean;
  onAnswer: (itemId: string, answer: "yes" | "no" | "na", note: string) => void;
}) {
  if (!run || run.items.length === 0) return null;
  const progress = runProgress(run);
  const blocked = run.items.some((item) => item.answer === "unanswered");

  return (
    <div className="mt-3 rounded-[16px] bg-white p-3 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <div className="text-[13px] font-semibold">Stage checklist</div>
        <div className="text-[12px] tabular-nums text-muted">
          {progress.done} of {progress.total} answered
        </div>
      </div>
      {blocked && <p className="mt-1 text-[12px] font-semibold text-[#D70015]">Move forward is blocked until every item is answered.</p>}
      <div className="mt-2 grid gap-2">
        {run.items
          .slice()
          .sort((a, b) => a.sort - b.sort)
          .map((item) => (
            <ChecklistItem key={item.id} item={item} canAnswer={canAnswer && run.status === "open"} onAnswer={onAnswer} />
          ))}
      </div>
    </div>
  );
}

function ChecklistItem({
  item,
  canAnswer,
  onAnswer,
}: {
  item: ChecklistRun["items"][number];
  canAnswer: boolean;
  onAnswer: (itemId: string, answer: "yes" | "no" | "na", note: string) => void;
}) {
  return (
    <div className="rounded-[14px] bg-panel2 p-2.5">
      <div className="text-[14px] font-semibold">{item.text}</div>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {([
          ["yes", "Yes"],
          ["no", "No"],
          ["na", "N/A"],
        ] as const).map(([value, label]) => {
          const selected = item.answer === value;
          const selectedCls =
            value === "yes" ? "bg-ok text-white" : value === "no" ? "bg-danger text-white" : "bg-ink text-white";
          return (
            <button
              key={value}
              type="button"
              disabled={!canAnswer}
              aria-pressed={selected}
              className={`pressable min-h-[44px] rounded-[12px] text-[13px] font-semibold ${
                selected ? `tick-pop ${selectedCls}` : "bg-white text-ink shadow-card"
              }`}
              onClick={() => onAnswer(item.id, value, item.note ?? "")}
            >
              {label}
            </button>
          );
        })}
      </div>
      {canAnswer && (
        <input
          className="apple-focus mt-2 min-h-[44px] w-full rounded-[12px] bg-white px-3 text-[16px]"
          placeholder="Note, especially for No or N/A"
          defaultValue={item.note ?? ""}
          onBlur={(e) => {
            if (item.answer === "unanswered") return;
            onAnswer(item.id, item.answer, e.target.value);
          }}
        />
      )}
      {item.answer !== "unanswered" && (
        <div className="mt-1 text-[12px] text-muted">
          {item.answered_email || "Staff"} · {pacificTime(item.answered_at)}
          {item.note ? ` · ${item.note}` : ""}
        </div>
      )}
    </div>
  );
}
