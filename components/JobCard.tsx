"use client";

import { Job, JobState, Priority } from "@/lib/types";
import { roomStates } from "@/lib/rooms";
import { isStalled } from "@/lib/aging";
import DaysBadge from "./DaysBadge";

const PRIORITY_BORDER: Record<Priority, string> = {
  Urgent: "border-l-[#a855f7]",
  High: "border-l-danger",
  Medium: "border-l-warn",
  Low: "border-l-ok",
};

const PRIORITY_TAG: Record<Priority, string> = {
  Urgent: "text-[#c084fc]",
  High: "text-[#ff8585]",
  Medium: "text-[#f0c86c]",
  Low: "text-[#77d895]",
};

// One hue per pipeline stage, walking the spectrum from Discovery to Complete.
// Shared with the admin-mode color key on the board.
export const STATE_COLORS: Record<JobState, string> = {
  Discovery: "#8E8E93",
  Estimate: "#32ADE6",
  Payment: "#FF9F0A",
  Design: "#64D2FF",
  Engineering: "#0A84FF",
  Approval: "#5E5CE6",
  Procurement: "#BF5AF2",
  "Pre-Production": "#DA8FFF",
  "Final Dimensions": "#FF7AD9",
  Production: "#FF6482",
  FAB: "#FF375F",
  Cut: "#FF6B35",
  Assembly: "#FF9F0A",
  Finish: "#FFB340",
  Pack: "#FFD60A",
  "Check Staging": "#A8D408",
  Shipping: "#FFD426",
  Delivered: "#7AC143",
  Installation: "#30D158",
  "Finish Coordination": "#40C8C0",
  Closeout: "#2BB5AE",
  Complete: "#34C759",
  Adjustment: "#FF3B30",
};

// A job's states are its rooms' states, in pipeline order. A job without
// rooms falls back to its own stored state.
export function deriveJobStates(job: Job): JobState[] {
  return roomStates(job);
}

// Priority hues, for elements (like subtask cards) that color by the
// parent job's priority with inline styles.
export const PRIORITY_COLORS: Record<Priority, string> = {
  Urgent: "#a855f7",
  High: "#d85d5d",
  Medium: "#e0b45a",
  Low: "#5fb67a",
};

export default function JobCard({
  job,
  colorBy = "priority",
  selectedEmployee = "",
  onOpen,
}: {
  job: Job;
  colorBy?: "priority" | "state";
  selectedEmployee?: string;
  onOpen: () => void;
}) {
  const done = job.subtasks.filter((s) => s.done).length;
  const total = job.subtasks.length;
  const employeeTasks = selectedEmployee ? job.subtasks.filter((s) => s.employee === selectedEmployee) : [];
  const byState = colorBy === "state";
  const states = deriveJobStates(job);
  const stalled = job.rooms.some((r) => isStalled(r));
  const blockedRoom = job.rooms.find((r) => r.blocker && !r.blocker.resolvedAt);

  return (
    <article
      className={`mb-2.5 cursor-pointer rounded-xl border border-l-4 bg-card p-3 shadow-card ${
        stalled ? "border-danger" : "border-[#2b3743]"
      } ${byState ? "" : PRIORITY_BORDER[job.priority]}`}
      style={byState ? { borderLeftColor: STATE_COLORS[states[0]] } : undefined}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", job.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      onClick={onOpen}
    >
      <div className="flex justify-between gap-2">
        <div>
          <div className="font-bold leading-tight">{job.name}</div>
          <div className="mt-0.5 text-[13px] text-muted">{job.client}</div>
        </div>
        <div className="flex max-w-[45%] flex-wrap justify-end gap-1">
          {byState ? (
            job.rooms.length > 0 ? (
              job.rooms.map((r) => (
                <span key={r.id} className="flex flex-wrap justify-end gap-1">
                  <span
                    className="h-fit shrink-0 rounded-full border border-current px-[6px] py-[3px] text-[10px] font-extrabold"
                    style={{ color: STATE_COLORS[r.state] }}
                  >
                    {job.rooms.length > 1 ? `${r.name} · ${r.state}` : r.state}
                  </span>
                  <DaysBadge room={r} />
                </span>
              ))
            ) : (
              <span
                className="h-fit shrink-0 rounded-full border border-current px-[6px] py-[3px] text-[10px] font-extrabold"
                style={{ color: STATE_COLORS[states[0]] }}
              >
                {states[0]}
              </span>
            )
          ) : (
            <span
              className={`h-fit shrink-0 rounded-full border border-current px-[6px] py-[3px] text-[10px] font-extrabold ${PRIORITY_TAG[job.priority]}`}
            >
              {job.priority}
            </span>
          )}
        </div>
      </div>
      <div className="mb-[7px] mt-[9px] flex flex-wrap gap-[5px]">
        {total > 0 && (
          <span className="rounded-full border border-[#52606e] px-[7px] py-[3px] text-[11px] font-bold text-[#bcc8d4]">
            {done}/{total} subtasks
          </span>
        )}
        {(job.blocker && !job.blocker.resolvedAt) || blockedRoom ? (
          <span className="rounded-full border border-danger px-[7px] py-[3px] text-[11px] font-bold text-[#D70015]">
            {(job.blocker && !job.blocker.resolvedAt ? job.blocker.category : blockedRoom?.blocker?.category) ?? "Blocked"}
          </span>
        ) : null}
        {job.materials !== "Ready" && (
          <span className="rounded-full border border-warn px-[7px] py-[3px] text-[11px] font-bold text-[#f0c86c]">
            Materials {job.materials}
          </span>
        )}
      </div>
      <div className="mt-[9px] grid gap-1 text-xs text-muted">
        <span>
          Lead: <b className="font-bold text-[#dce3ea]">{job.lead || "—"}</b>
        </span>
        <span>
          Due: <b className="font-bold text-[#dce3ea]">{job.due || "—"}</b>
        </span>
      </div>
      {selectedEmployee && (job.lead === selectedEmployee || employeeTasks.length > 0) && (
        <div className="mt-2 grid gap-1">
          {job.lead === selectedEmployee && employeeTasks.length === 0 && (
            <div className="rounded-lg border border-[#2b3743] bg-panel2 px-2 py-[5px] text-[13px] text-[#dce3ea]">
              Job lead — see full job for details
            </div>
          )}
          {employeeTasks.map((s) => (
            <div
              key={s.id}
              className={`rounded-lg border border-[#2b3743] bg-panel2 px-2 py-[5px] text-[13px] ${
                s.done ? "text-muted line-through" : "text-[#dce3ea]"
              }`}
            >
              {s.title}
              {s.due && <span className="ml-1 text-muted">· {s.due}</span>}
            </div>
          ))}
        </div>
      )}
    </article>
  );
}
