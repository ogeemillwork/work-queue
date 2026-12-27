"use client";

import { Dispatch, SetStateAction, useState } from "react";
import { addPickItem, patchPickItem, removePickItem } from "@/lib/materials";
import { Job, PICK_CATEGORIES, PICK_STATUSES, PickCategory, PickStatus } from "@/lib/types";

const smallCls = "apple-focus w-full rounded-[10px] border-0 bg-panel2 px-2.5 py-[8px] text-[13px] text-ink";
const xBtnCls = "shrink-0 rounded-[8px] bg-white px-2 py-[3px] text-xs font-semibold text-muted ring-1 ring-black/[0.06]";

type SetDraft = Dispatch<SetStateAction<Job>>;

export default function PickListSection({ draft, setDraft }: { draft: Job; setDraft: SetDraft }) {
  const [roomId, setRoomId] = useState(draft.rooms[0]?.id ?? "");
  const [name, setName] = useState("");
  const [category, setCategory] = useState<PickCategory>("Sheet goods");
  const room = draft.rooms.find((r) => r.id === roomId) ?? draft.rooms[0];

  function add() {
    if (!room || !name.trim()) return;
    setDraft((d) =>
      addPickItem(d, room.id, {
        id: `pk-${Date.now().toString(36)}`,
        name: name.trim(),
        category,
        status: "Needed",
      })
    );
    setName("");
  }

  return (
    <div>
      <p className="mb-2.5 text-[12px] text-muted">
        Track sheet goods, hardware, edge banding, finish, and custom items per room. Materials readiness updates
        automatically while a job has a pick list.
      </p>
      {draft.rooms.length > 1 && (
        <select className={`${smallCls} mb-2`} value={room?.id ?? ""} onChange={(e) => setRoomId(e.target.value)}>
          {draft.rooms.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      )}
      {!room && <p className="text-[13px] text-muted">Add a room before starting a pick list.</p>}
      {room && (room.pickList ?? []).length === 0 && (
        <p className="mb-2 text-[13px] text-muted">No items yet for {room.name}.</p>
      )}
      {room &&
        (room.pickList ?? []).map((item) => (
          <div key={item.id} className="mb-2 rounded-[14px] bg-panel2 p-2.5">
            <div className="flex items-center gap-2">
              <input
                className={`${smallCls} font-bold`}
                value={item.name}
                aria-label="Item name"
                onChange={(e) => setDraft((d) => patchPickItem(d, room.id, item.id, { name: e.target.value }))}
              />
              <button
                className={xBtnCls}
                aria-label={`Remove ${item.name}`}
                onClick={() => setDraft((d) => removePickItem(d, room.id, item.id))}
              >
                ×
              </button>
            </div>
            <div className="mt-2 grid gap-2">
              <select
                className={smallCls}
                value={item.category}
                onChange={(e) => setDraft((d) => patchPickItem(d, room.id, item.id, { category: e.target.value as PickCategory }))}
              >
                {PICK_CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <select
                className={smallCls}
                value={item.status}
                onChange={(e) => setDraft((d) => patchPickItem(d, room.id, item.id, { status: e.target.value as PickStatus }))}
              >
                {PICK_STATUSES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input
                  className={smallCls}
                  placeholder="Qty"
                  value={item.qty ?? ""}
                  onChange={(e) => setDraft((d) => patchPickItem(d, room.id, item.id, { qty: e.target.value }))}
                />
                <input
                  className={smallCls}
                  placeholder="Note"
                  value={item.note ?? ""}
                  onChange={(e) => setDraft((d) => patchPickItem(d, room.id, item.id, { note: e.target.value }))}
                />
              </div>
            </div>
          </div>
        ))}
      {room && (
        <div className="mt-1 grid grid-cols-[1fr_auto] gap-2">
          <input
            className={smallCls}
            placeholder={`Add ${room.name} item`}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && add()}
          />
          <select className={smallCls} value={category} onChange={(e) => setCategory(e.target.value as PickCategory)}>
            {PICK_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <button className={`${xBtnCls} col-span-2 py-2`} onClick={add}>
            Add item
          </button>
        </div>
      )}
    </div>
  );
}
