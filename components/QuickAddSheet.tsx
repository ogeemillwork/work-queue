"use client";

import { useState } from "react";
import { Job } from "@/lib/types";
import { SheetFrame } from "./ui";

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
    <SheetFrame onClose={onClose}>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-[22px] font-semibold tracking-[-0.03em]">{mode === "menu" ? "Add" : mode === "task" ? "Add task" : "Quick note"}</h2>
        <button type="button" className="min-h-[44px] px-2 text-[15px] font-semibold text-muted" onClick={onClose}>
          Close
        </button>
      </div>

      {mode === "menu" && (
        <div className="grid gap-2">
          <MenuRow title="Add task" detail="Put work on a job and room" onClick={() => setMode("task")} />
          <MenuRow title="New job" detail="Start a job with a first room" onClick={onNewJob} />
          <MenuRow title="Quick note" detail="Append a note to a job" onClick={() => setMode("note")} />
        </div>
      )}

      {mode === "task" && (
        <div className="grid gap-2">
          <select className="field" value={job?.id ?? ""} onChange={(e) => { setJobId(e.target.value); setRoomId(jobs.find((j) => j.id === e.target.value)?.rooms[0]?.id ?? ""); }}>
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>{j.name}</option>
            ))}
          </select>
          <input className="field" placeholder="Task" value={title} onChange={(e) => setTitle(e.target.value)} />
          <select className="field" value={roomId} onChange={(e) => setRoomId(e.target.value)}>
            {(job?.rooms ?? []).map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
          <select className="field" value={employee} onChange={(e) => setEmployee(e.target.value)}>
            <option value="">Unassigned</option>
            {employees.map((e) => (
              <option key={e}>{e}</option>
            ))}
          </select>
          <input type="date" className="field" value={due} onChange={(e) => setDue(e.target.value)} />
          <button
            type="button"
            className="btn btn-primary mt-1"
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
          <select className="field" value={job?.id ?? ""} onChange={(e) => setJobId(e.target.value)}>
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>{j.name}</option>
            ))}
          </select>
          <textarea className="field min-h-[96px]" placeholder="Note" value={note} onChange={(e) => setNote(e.target.value)} />
          <button
            type="button"
            className="btn btn-primary mt-1"
            onClick={() => {
              if (!job || !note.trim()) return;
              onNote(job.id, note.trim());
            }}
          >
            Save note
          </button>
        </div>
      )}
    </SheetFrame>
  );
}

function MenuRow({ title, detail, onClick }: { title: string; detail: string; onClick: () => void }) {
  return (
    <button type="button" className="pressable flex min-h-[64px] items-center justify-between rounded-[16px] bg-panel2 px-4 text-left" onClick={onClick}>
      <span>
        <span className="block text-[16px] font-semibold tracking-[-0.02em]">{title}</span>
        <span className="text-[13px] text-muted">{detail}</span>
      </span>
      <span className="text-[18px] text-faint">›</span>
    </button>
  );
}
