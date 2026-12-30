"use client";

import { useState } from "react";
import { applySubtaskStatus } from "@/lib/blockers";
import { Job, Status, Subtask } from "@/lib/types";

export default function TodosView({
  jobs,
  employees,
  canEdit,
  onSaveJob,
  onOpenRoom,
}: {
  jobs: Job[];
  employees: string[];
  canEdit: boolean;
  onSaveJob: (job: Job) => void;
  onOpenRoom: (jobId: string, roomId: string) => void;
}) {
  const [person, setPerson] = useState("");
  const [jobId, setJobId] = useState("");
  const [status, setStatus] = useState<"" | Status>("");
  const [title, setTitle] = useState("");
  const [targetJob, setTargetJob] = useState(jobs[0]?.id ?? "");

  const rows = jobs.flatMap((job) =>
    job.subtasks
      .filter((s) => !s.done)
      .filter((s) => !person || s.employee === person)
      .filter(() => !jobId || job.id === jobId)
      .filter((s) => !status || (s.status ?? "Queued") === status)
      .map((task) => ({ job, task }))
  );

  function checkOff(job: Job, task: Subtask) {
    onSaveJob({
      ...job,
      subtasks: job.subtasks.map((s) => (s.id === task.id ? applySubtaskStatus(s, "Complete") : s)),
    });
  }

  function addTask() {
    const job = jobs.find((j) => j.id === targetJob);
    if (!job || !title.trim()) return;
    const room = job.rooms[0];
    onSaveJob({
      ...job,
      subtasks: [
        ...job.subtasks,
        {
          id: `st-${Date.now()}`,
          title: title.trim(),
          employee: person,
          due: "",
          done: false,
          status: "Queued",
          state: room?.state ?? "Discovery",
          roomId: room?.id,
        },
      ],
    });
    setTitle("");
  }

  return (
    <div className="mx-auto max-w-[980px] px-4 py-5 sm:px-6">
      <h2 className="text-[28px] font-semibold tracking-[-0.03em]">To-Dos</h2>
      <p className="mt-1 text-[14px] text-muted">Every open task across the shop.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <select className="min-h-[44px] rounded-full bg-white px-3 py-1.5 text-[16px] ring-1 ring-black/[0.06] md:text-[13px]" value={person} onChange={(e) => setPerson(e.target.value)}>
          <option value="">All people</option>
          {employees.map((e) => (
            <option key={e}>{e}</option>
          ))}
        </select>
        <select className="min-h-[44px] max-w-full rounded-full bg-white px-3 py-1.5 text-[16px] ring-1 ring-black/[0.06] md:text-[13px]" value={jobId} onChange={(e) => setJobId(e.target.value)}>
          <option value="">All jobs</option>
          {jobs.map((j) => (
            <option key={j.id} value={j.id}>
              {j.name}
            </option>
          ))}
        </select>
        <select className="min-h-[44px] rounded-full bg-white px-3 py-1.5 text-[16px] ring-1 ring-black/[0.06] md:text-[13px]" value={status} onChange={(e) => setStatus(e.target.value as "" | Status)}>
          <option value="">All statuses</option>
          <option>Queued</option>
          <option>In Progress</option>
          <option>Blocked</option>
          <option>Install</option>
        </select>
      </div>

      {canEdit && (
        <div className="mt-3 flex flex-wrap gap-2">
          <select className="min-h-[44px] w-full rounded-[12px] bg-white px-3 py-2 text-[16px] ring-1 ring-black/[0.06] md:w-auto md:text-[13px]" value={targetJob} onChange={(e) => setTargetJob(e.target.value)}>
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.name}
              </option>
            ))}
          </select>
          <input
            className="apple-focus min-h-[44px] w-full min-w-0 flex-1 rounded-[12px] border-0 bg-white px-3 py-2 text-[16px] ring-1 ring-black/[0.06] md:min-w-[220px] md:text-[14px]"
            placeholder="New task"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addTask()}
          />
          <button type="button" className="min-h-[44px] rounded-full bg-accent px-4 py-2 text-[15px] font-semibold text-white" onClick={addTask}>
            + Add Task
          </button>
        </div>
      )}

      <div className="mt-4 overflow-hidden rounded-[16px] bg-white shadow-card ring-1 ring-black/[0.06]">
        {rows.length === 0 && <p className="px-4 py-10 text-center text-[14px] text-muted">No open tasks match.</p>}
        {rows.map(({ job, task }) => (
          <div key={task.id} className="flex items-center gap-3 border-b border-black/[0.06] px-4 py-3 last:border-0">
            <label className="flex h-11 w-11 shrink-0 items-center justify-center">
              <input
                type="checkbox"
                className="h-5 w-5 accent-accent"
                disabled={!canEdit}
                onChange={() => checkOff(job, task)}
              />
            </label>
            <button type="button" className="min-w-0 flex-1 text-left" onClick={() => onOpenRoom(job.id, task.roomId ?? job.rooms[0]?.id)}>
              <div className="text-[14px] font-semibold">{task.title}</div>
              <div className="text-[12px] text-muted">
                {job.name} · {task.employee || "Unassigned"} · {task.status ?? "Queued"}
              </div>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
