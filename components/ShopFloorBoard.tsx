"use client";

import { useState } from "react";
import { stageTone } from "@/lib/design";
import { JOB_STATES, Job, JobState } from "@/lib/types";
import { ChecklistRun, openRunFor, runProgress } from "@/lib/stageChecklists";
import FadeIn from "./FadeIn";
import StageChecklist from "./StageChecklist";
import { EmptyState, PageHeader } from "./ui";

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
    <div className="px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-[1440px]">
        <PageHeader title="Shop Floor" subtitle="Rooms by stage. Swipe sideways on a phone." />
      </div>
      {rooms.length === 0 && (
        <div className="mx-auto mt-6 max-w-[1440px] surface">
          <EmptyState title="The floor is clear" detail="Rooms appear here as soon as a job is in the shop." />
        </div>
      )}
      <div className="mx-auto mt-5 flex max-w-[1440px] snap-x snap-mandatory items-start gap-3 overflow-x-auto pb-4">
        {stages.map((stage: JobState) => {
          const col = rooms.filter(({ room }) => room.state === stage);
          const tone = stageTone(stage);
          return (
            <section
              key={stage}
              className="w-[min(86vw,300px)] shrink-0 snap-start rounded-[22px] p-2.5 md:w-[272px]"
              style={{ background: tone.column, boxShadow: `inset 0 0 0 1px ${tone.bar}22` }}
            >
              <h2 className="flex items-center justify-between px-2 py-2 text-[13px] font-semibold">
                <span className="flex items-center gap-2" style={{ color: tone.fg }}>
                  <span className="h-2 w-2 rounded-full" style={{ background: tone.bar }} />
                  {stage}
                </span>
                <span className="rounded-full bg-white/80 px-2 py-0.5 tabular-nums text-muted">{col.length}</span>
              </h2>
              {col.map(({ job, room }) => {
                const run = openRunFor(checklistRuns, job.id, room.id, room.state);
                const progress = runProgress(run);
                return (
                <article key={`${room.id}-${room.state}`} className="stage-move pressable mb-2 rounded-[16px] bg-white p-3.5 shadow-card">
                  <button type="button" className="w-full text-left" onClick={() => onOpenRoom(job.id, room.id)}>
                    <div className="text-[16px] font-semibold tracking-[-0.02em]">{room.name}</div>
                    <div className="mt-0.5 text-[13px] text-muted">{job.name}</div>
                    <div className="mt-2 text-[12px] text-muted">{job.client || "No client"}</div>
                  </button>
                  {run && progress.total > 0 && (
                    <button
                      type="button"
                      className="mt-3 min-h-[44px] w-full rounded-[12px] bg-panel2 text-[13px] font-semibold"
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
                      className="pressable mt-2 min-h-[44px] w-full rounded-[12px] bg-accentSoft text-[13px] font-semibold text-accent"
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
