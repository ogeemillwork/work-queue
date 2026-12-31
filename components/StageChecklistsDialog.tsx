"use client";

import { useState } from "react";
import { ChecklistTemplate, ChecklistTemplateItem } from "@/lib/stageChecklists";

export default function StageChecklistsDialog({
  templates,
  onSave,
  onClose,
}: {
  templates: ChecklistTemplate[];
  onSave: (template: ChecklistTemplate) => void;
  onClose: () => void;
}) {
  const [key, setKey] = useState(templates[0]?.key ?? "cut");
  const current = templates.find((t) => t.key === key) ?? templates[0];
  const [draft, setDraft] = useState<ChecklistTemplate | null>(current ?? null);

  function select(nextKey: string) {
    const next = templates.find((t) => t.key === nextKey);
    setKey(nextKey as ChecklistTemplate["key"]);
    setDraft(next ? { ...next, items: next.items.map((item) => ({ ...item })) } : null);
  }

  function updateItems(items: ChecklistTemplateItem[]) {
    if (!draft) return;
    setDraft({ ...draft, items: items.map((item, i) => ({ ...item, sort: i + 1 })) });
  }

  if (!draft) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/25 md:items-center" onMouseDown={onClose}>
      <div className="sheet-safe max-h-[92vh] w-full max-w-[640px] overflow-y-auto rounded-t-[24px] bg-white p-5 shadow-dialog md:rounded-[24px]" onMouseDown={(e) => e.stopPropagation()}>
        <div className="sheet-grabber" />
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[22px] font-semibold tracking-[-0.03em]">Stage checklists</h2>
          <button type="button" className="min-h-[44px] px-2 text-[15px] font-semibold text-muted" onClick={onClose}>
            Close
          </button>
        </div>
        <p className="text-[13px] text-muted">Empty templates do not block a stage. Shop Manager Bot can replace these later.</p>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {templates.map((template) => (
            <button
              key={template.key}
              type="button"
              className={`shrink-0 rounded-full px-3 py-2 text-[13px] font-semibold ${draft.key === template.key ? "bg-ink text-white" : "bg-panel2"}`}
              onClick={() => select(template.key)}
            >
              {template.name}
              {template.items.length === 0 ? " · empty" : ` · ${template.items.length}`}
            </button>
          ))}
        </div>
        <div className="mt-3 text-[13px] text-muted">Stage {draft.stage}</div>
        <div className="mt-2 grid gap-2">
          {draft.items.map((item, index) => (
            <div key={item.id} className="rounded-[12px] bg-panel2 p-2">
              <input
                className="apple-focus min-h-[44px] w-full rounded-[12px] bg-white px-3 text-[16px]"
                value={item.text}
                onChange={(e) => updateItems(draft.items.map((row) => (row.id === item.id ? { ...row, text: e.target.value } : row)))}
              />
              <div className="mt-2 flex gap-2">
                <button type="button" className="min-h-[44px] flex-1 rounded-full bg-white text-[13px] font-semibold" disabled={index === 0} onClick={() => {
                  const items = [...draft.items];
                  [items[index - 1], items[index]] = [items[index], items[index - 1]];
                  updateItems(items);
                }}>Up</button>
                <button type="button" className="min-h-[44px] flex-1 rounded-full bg-white text-[13px] font-semibold" disabled={index === draft.items.length - 1} onClick={() => {
                  const items = [...draft.items];
                  [items[index + 1], items[index]] = [items[index], items[index + 1]];
                  updateItems(items);
                }}>Down</button>
                <button type="button" className="min-h-[44px] flex-1 rounded-full bg-[#FFE5E3] text-[13px] font-semibold text-[#D70015]" onClick={() => updateItems(draft.items.filter((row) => row.id !== item.id))}>
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
        <button
          type="button"
          className="mt-3 min-h-[44px] w-full rounded-full bg-panel2 text-[14px] font-semibold"
          onClick={() => updateItems([...draft.items, { id: `${draft.key}-${Date.now()}`, text: "", sort: draft.items.length + 1 }])}
        >
          Add item
        </button>
        <button
          type="button"
          className="mt-2 min-h-[48px] w-full rounded-[14px] bg-accent text-[16px] font-semibold text-white"
          onClick={() => onSave({ ...draft, items: draft.items.filter((item) => item.text.trim()).map((item, i) => ({ ...item, text: item.text.trim(), sort: i + 1 })) })}
        >
          Save {draft.name}
        </button>
      </div>
    </div>
  );
}
