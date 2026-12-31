"use client";

import { useState } from "react";
import { JOB_STATES, Job, JobState } from "@/lib/types";
import { ChecklistRun, openRunFor, runProgress } from "@/lib/stageChecklists";
import FadeIn from "./FadeIn";
import StageChecklist from "./StageChecklist";

export default function ShopFloorBoard({
  jobs,
  canEdit,
  checklistRuns,
  canAnswer,
  onAnswerChecklist,
  onOpenRoom,
  onAdvance,
}: {
  jobs: Job[];
  canEdit: boolean;
  checklistRuns: ChecklistRun[];
  canAnswer: boolean;
  onAnswerChecklist: (itemId: string, answer: "yes" | "no" | "na", note: string) => void;
  onOpenRoom: (jobId: string, roomId: string) => void;
  onAdvance: (jobId: string, roomId: string) => void;
}) {
  const [openChecklist, setOpenChecklist] = useState<string | null>(null);
  const rooms = jobs.flatMap((job) => job.rooms.map((room) => ({ job, room })));
  const stages = JOB_STATES.filter((state) => rooms.some(({ room }) => room.state === state));

  return (
    <FadeIn>
    <div className="px-4 py-5">
      <div className="mx-auto max-w-[1280px]">
        <h1 className="text-[28px] font-semibold tracking-[-0.03em]">Shop Floor</h1>
        <p className="mt-1 text-[14px] text-muted">Rooms by stage. Swipe sideways on a phone.</p>
      </div>
      {rooms.length === 0 && <p className="mx-auto mt-6 max-w-[1280px] text-[14px] text-muted">No rooms on the floor right now.</p>}
      <div className="mt-4 flex snap-x snap-mandatory items-start gap-3 overflow-x-auto pb-3">
        {stages.map((stage: JobState) => {
          const col = rooms.filter(({ room }) => room.state === stage);
          return (
            <section key={stage} className="w-[min(86vw,300px)] shrink-0 snap-start rounded-[16px] bg-white/80 p-2 ring-1 ring-black/[0.06] md:w-[260px]">
              <h2 className="px-2 py-2 text-[13px] font-semibold">
                {stage} <span className="tabular-nums text-muted">{col.length}</span>
              </h2>
              {col.map(({ job, room }) => {
                const run = openRunFor(checklistRuns, job.id, room.id, room.state);
                const progress = runProgress(run);
                return (
                <article key={`${room.id}-${room.state}`} className="stage-move pressable mb-2 rounded-[14px] bg-white p-3 shadow-card ring-1 ring-black/[0.06]">
                  <button type="button" className="w-full text-left" onClick={() => onOpenRoom(job.id, room.id)}>
                    <div className="text-[15px] font-semibold">{room.name}</div>
                    <div className="text-[13px] text-muted">{job.name}</div>
                  </button>
                  {run && progress.total > 0 && (
                    <button
                      type="button"
                      className="mt-2 min-h-[44px] w-full rounded-full bg-panel2 text-[13px] font-semibold"
                      onClick={() => setOpenChecklist(openChecklist === room.id ? null : room.id)}
                    >
                      Checklist {progress.done} of {progress.total}
                    </button>
                  )}
                  {openChecklist === room.id && (
                    <StageChecklist run={run} canAnswer={canAnswer} onAnswer={onAnswerChecklist} />
                  )}
                  {canEdit && room.state !== "Complete" && (
                    <button
                      type="button"
                      className="pressable mt-2 min-h-[44px] w-full rounded-full bg-accent text-[13px] font-semibold text-white"
                      onClick={() => onAdvance(job.id, room.id)}
                    >
                      Move to next stage
                    </button>
                  )}
                </article>
                );
              })}
            </section>
          );
        })}
      </div>
    </div>
    </FadeIn>
  );
}
