"use client";

import { useState } from "react";
import { Job } from "@/lib/types";

type Mode = "menu" | "task" | "note";

export default function QuickAddSheet({
  jobs,
  employees,
  onClose,
  onAddTask,
  onNewJob,
  onNote,
}: {
  jobs: Job[];
  employees: string[];
  onClose: () => void;
  onAddTask: (jobId: string, title: string, roomId: string, employee: string, due: string) => void;
  onNewJob: () => void;
  onNote: (jobId: string, note: string) => void;
}) {
  const [mode, setMode] = useState<Mode>("menu");
  const [jobId, setJobId] = useState(jobs[0]?.id ?? "");
  const job = jobs.find((j) => j.id === jobId) ?? jobs[0];
  const [title, setTitle] = useState("");
  const [roomId, setRoomId] = useState(job?.rooms[0]?.id ?? "");
  const [employee, setEmployee] = useState("");
  const [due, setDue] = useState("");
  const [note, setNote] = useState("");

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/25 md:items-center" onMouseDown={onClose}>
      <div
        className="sheet-safe w-full max-w-[480px] rounded-t-[20px] bg-white p-4 shadow-dialog md:rounded-[20px]"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[20px] font-semibold">{mode === "menu" ? "Add" : mode === "task" ? "Add task" : "Quick note"}</h2>
          <button type="button" className="min-h-[44px] px-2 text-[15px] font-semibold text-muted" onClick={onClose}>
            Close
          </button>
        </div>

        {mode === "menu" && (
          <div className="grid gap-2">
            <button type="button" className="min-h-[52px] rounded-[14px] bg-panel2 px-4 text-left text-[16px] font-semibold" onClick={() => setMode("task")}>
              Add task
            </button>
            <button type="button" className="min-h-[52px] rounded-[14px] bg-panel2 px-4 text-left text-[16px] font-semibold" onClick={onNewJob}>
              New job
            </button>
            <button type="button" className="min-h-[52px] rounded-[14px] bg-panel2 px-4 text-left text-[16px] font-semibold" onClick={() => setMode("note")}>
              Quick note
            </button>
          </div>
        )}

        {mode === "task" && (
          <div className="grid gap-2">
            <select className="min-h-[44px] rounded-[12px] bg-panel2 px-3 text-[16px]" value={job?.id ?? ""} onChange={(e) => { setJobId(e.target.value); setRoomId(jobs.find((j) => j.id === e.target.value)?.rooms[0]?.id ?? ""); }}>
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>{j.name}</option>
              ))}
            </select>
            <input className="apple-focus min-h-[44px] rounded-[12px] bg-panel2 px-3 text-[16px]" placeholder="Task" value={title} onChange={(e) => setTitle(e.target.value)} />
            <select className="min-h-[44px] rounded-[12px] bg-panel2 px-3 text-[16px]" value={roomId} onChange={(e) => setRoomId(e.target.value)}>
              {(job?.rooms ?? []).map((r) => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
            <select className="min-h-[44px] rounded-[12px] bg-panel2 px-3 text-[16px]" value={employee} onChange={(e) => setEmployee(e.target.value)}>
              <option value="">Unassigned</option>
              {employees.map((e) => (
                <option key={e}>{e}</option>
              ))}
            </select>
            <input type="date" className="min-h-[44px] rounded-[12px] bg-panel2 px-3 text-[16px]" value={due} onChange={(e) => setDue(e.target.value)} />
            <button
              type="button"
              className="min-h-[48px] rounded-[14px] bg-accent text-[16px] font-semibold text-white"
              onClick={() => {
                if (!job || !title.trim()) return;
                onAddTask(job.id, title.trim(), roomId, employee, due);
              }}
            >
              Save task
            </button>
          </div>
        )}

        {mode === "note" && (
          <div className="grid gap-2">
            <select className="min-h-[44px] rounded-[12px] bg-panel2 px-3 text-[16px]" value={job?.id ?? ""} onChange={(e) => setJobId(e.target.value)}>
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>{j.name}</option>
              ))}
            </select>
            <textarea className="apple-focus min-h-[96px] rounded-[12px] bg-panel2 px-3 py-2 text-[16px]" placeholder="Note" value={note} onChange={(e) => setNote(e.target.value)} />
            <button
              type="button"
              className="min-h-[48px] rounded-[14px] bg-accent text-[16px] font-semibold text-white"
              onClick={() => {
                if (!job || !note.trim()) return;
                onNote(job.id, note.trim());
              }}
            >
              Save note
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
