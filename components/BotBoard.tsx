"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BOT_STATUS_LABEL,
  BOT_STATUSES,
  BotCard,
  BotCrew,
  BotStatus,
  crewFor,
  mergeCrew,
  openCount,
  relativeTime,
  shippedRecently,
} from "@/lib/botBoard";
import { Job } from "@/lib/types";
import { EmptyState, PageHeader, SheetFrame } from "./ui";

export default function BotBoard({
  crew,
  cards,
  jobs,
  canEdit,
  focusStatus,
  onOpenJob,
  onPatch,
}: {
  crew: BotCrew[];
  cards: BotCard[];
  jobs: Job[];
  canEdit: boolean;
  focusStatus?: BotStatus | null;
  onOpenJob: (jobId: string) => void;
  onPatch: (id: string, patch: Partial<BotCard>) => void;
}) {
  const [botFilter, setBotFilter] = useState("All");
  const [column, setColumn] = useState<BotStatus>(focusStatus ?? "needs_andrew");
  const [openId, setOpenId] = useState<string | null>(null);
  const touchX = useRef<number | null>(null);

  useEffect(() => {
    if (focusStatus) setColumn(focusStatus);
  }, [focusStatus]);

  const roster = useMemo(() => mergeCrew(crew, cards), [crew, cards]);
  const visible = cards.filter((c) => botFilter === "All" || c.bot === botFilter);
  const selected = cards.find((c) => c.id === openId) ?? null;

  function cardsFor(status: BotStatus) {
    return visible
      .filter((c) => c.status === status && (status !== "shipped" || shippedRecently(c)))
      .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at));
  }

  function jobIdFor(name: string | null) {
    if (!name) return null;
    return jobs.find((j) => j.name === name)?.id ?? null;
  }

  function shiftColumn(dir: number) {
    const i = BOT_STATUSES.indexOf(column);
    const next = BOT_STATUSES[i + dir];
    if (next) setColumn(next);
  }

  return (
    <div className="px-4 py-6 sm:px-6">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-5 md:flex-row">
        <aside className="md:w-[220px] md:shrink-0">
          <PageHeader title="Bots" subtitle="Every assistant’s open work." />
          <div className="mt-4 flex gap-2 overflow-x-auto pb-1 md:flex-col md:overflow-visible">
            <CrewChip
              label="All"
              emoji="◎"
              color="#1D1D1F"
              count={openCount(cards)}
              active={botFilter === "All"}
              onClick={() => setBotFilter("All")}
            />
            {roster.map((member) => (
              <CrewChip
                key={member.bot}
                label={member.bot}
                emoji={member.emoji}
                color={member.color}
                count={openCount(cards, member.bot)}
                active={botFilter === member.bot}
                onClick={() => setBotFilter(member.bot)}
              />
            ))}
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <div className="mb-3 flex gap-2 overflow-x-auto pb-1 md:hidden">
            {BOT_STATUSES.map((status) => (
              <button
                key={status}
                type="button"
                className={`shrink-0 rounded-full px-3.5 py-2 text-[13px] font-semibold ${
                  column === status
                    ? status === "needs_andrew"
                      ? "bg-[#FF9F0A] text-white"
                      : "bg-ink text-white"
                    : "bg-white text-ink shadow-card"
                }`}
                onClick={() => setColumn(status)}
              >
                {BOT_STATUS_LABEL[status]} · {cardsFor(status).length}
              </button>
            ))}
          </div>

          <div
            className="md:hidden"
            onTouchStart={(e) => {
              touchX.current = e.changedTouches[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              if (touchX.current == null) return;
              const dx = (e.changedTouches[0]?.clientX ?? touchX.current) - touchX.current;
              if (dx < -40) shiftColumn(1);
              if (dx > 40) shiftColumn(-1);
              touchX.current = null;
            }}
          >
            <Column
              status={column}
              cards={cardsFor(column)}
              crew={roster}
              highlight={column === "needs_andrew"}
              jobIdFor={jobIdFor}
              onOpenJob={onOpenJob}
              onOpen={setOpenId}
            />
          </div>

          <div className="hidden gap-3 overflow-x-auto pb-2 md:flex md:overflow-visible">
            {BOT_STATUSES.map((status) => (
              <Column
                key={status}
                status={status}
                cards={cardsFor(status)}
                crew={roster}
                highlight={status === "needs_andrew"}
                jobIdFor={jobIdFor}
                onOpenJob={onOpenJob}
                onOpen={setOpenId}
              />
            ))}
          </div>
        </div>
      </div>

      {selected && (
        <CardSheet
          card={selected}
          crew={crewFor(selected.bot, roster)}
          canEdit={canEdit}
          jobId={jobIdFor(selected.job)}
          onOpenJob={onOpenJob}
          onClose={() => setOpenId(null)}
          onPatch={(patch) => onPatch(selected.id, patch)}
        />
      )}
    </div>
  );
}

function CrewChip({
  label,
  emoji,
  color,
  count,
  active,
  onClick,
}: {
  label: string;
  emoji: string;
  color: string;
  count: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-[44px] shrink-0 items-center gap-2 rounded-full px-3 py-2 text-left text-[13px] font-semibold md:w-full md:rounded-[14px] ${
        active ? "bg-ink text-white" : "bg-white text-ink shadow-card"
      }`}
    >
      <span
        className="flex h-7 w-7 items-center justify-center rounded-full text-[14px]"
        style={{ background: active ? "rgba(255,255,255,0.16)" : `${color}22` }}
      >
        {emoji}
      </span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <span className={`tabular-nums ${active ? "text-white/80" : "text-muted"}`}>{count}</span>
    </button>
  );
}

function Column({
  status,
  cards,
  crew,
  highlight,
  jobIdFor,
  onOpenJob,
  onOpen,
}: {
  status: BotStatus;
  cards: BotCard[];
  crew: BotCrew[];
  highlight: boolean;
  jobIdFor: (name: string | null) => string | null;
  onOpenJob: (jobId: string) => void;
  onOpen: (id: string) => void;
}) {
  return (
    <section
      className={`w-full shrink-0 rounded-[22px] p-2.5 md:min-w-0 md:flex-1 ${
        highlight ? "bg-[#FFF6E8] shadow-[inset_0_0_0_1px_rgba(255,159,10,0.28)]" : "bg-[#EEEEF2] shadow-[inset_0_0_0_1px_rgba(28,28,30,0.04)]"
      }`}
    >
      <h2 className="flex items-center justify-between px-2 py-2 text-[13px] font-semibold">
        <span>{BOT_STATUS_LABEL[status]}</span>
        <span className="rounded-full bg-white/80 px-2 py-0.5 tabular-nums text-muted">{cards.length}</span>
      </h2>
      {cards.length === 0 && <EmptyState title="Nothing here" detail="Cards in this column will show up as bots post work." />}
      {cards.map((card) => (
        <CardTile
          key={card.id}
          card={card}
          crew={crewFor(card.bot, crew)}
          jobId={jobIdFor(card.job)}
          onOpenJob={onOpenJob}
          onOpen={() => onOpen(card.id)}
        />
      ))}
    </section>
  );
}

function CardTile({
  card,
  crew,
  jobId,
  onOpenJob,
  onOpen,
}: {
  card: BotCard;
  crew: BotCrew;
  jobId: string | null;
  onOpenJob: (jobId: string) => void;
  onOpen: () => void;
}) {
  return (
    <article className="pressable mb-2 rounded-[16px] bg-white p-3.5 shadow-card">
      <button type="button" className="w-full text-left" onClick={onOpen}>
        <span
          className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold"
          style={{ background: `${crew.color}22`, color: crew.color === "#1D1D1F" ? "#1D1D1F" : crew.color }}
        >
          {crew.emoji} {card.bot}
        </span>
        <div className="mt-2 text-[15px] font-semibold tracking-[-0.02em]">{card.title}</div>
        {card.needs && (
          <div className={`mt-1 text-[13px] ${card.status === "needs_andrew" ? "font-semibold text-ink" : "text-muted"}`}>
            {card.needs}
          </div>
        )}
      </button>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px] text-muted">
        {card.job &&
          (jobId ? (
            <button
              type="button"
              className="rounded-full bg-panel2 px-2 py-1 font-semibold text-ink"
              onClick={() => onOpenJob(jobId)}
            >
              {card.job}
            </button>
          ) : (
            <span className="rounded-full bg-panel2 px-2 py-1 font-semibold">{card.job}</span>
          ))}
        {card.due && <span>Due {card.due}</span>}
        {card.link && (
          <a className="font-semibold text-accent" href={card.link} target="_blank" rel="noreferrer">
            Link
          </a>
        )}
        <span>{relativeTime(card.updated_at)}</span>
      </div>
    </article>
  );
}

function CardSheet({
  card,
  crew,
  canEdit,
  jobId,
  onOpenJob,
  onClose,
  onPatch,
}: {
  card: BotCard;
  crew: BotCrew;
  canEdit: boolean;
  jobId: string | null;
  onOpenJob: (jobId: string) => void;
  onClose: () => void;
  onPatch: (patch: Partial<BotCard>) => void;
}) {
  const [note, setNote] = useState(card.approved_note ?? "");

  return (
    <SheetFrame onClose={onClose} wide>
        <div className="mb-3 flex items-center justify-between">
          <span
            className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[12px] font-semibold"
            style={{ background: `${crew.color}22`, color: crew.color === "#1D1D1F" ? "#1D1D1F" : crew.color }}
          >
            {crew.emoji} {card.bot}
          </span>
          <button type="button" className="min-h-[44px] px-2 text-[15px] font-semibold text-muted" onClick={onClose}>
            Close
          </button>
        </div>
        <h2 className="text-[22px] font-semibold tracking-[-0.02em]">{card.title}</h2>
        {card.needs && <p className="mt-2 text-[15px] font-semibold">{card.needs}</p>}
        <p className="mt-2 whitespace-pre-wrap text-[14px] leading-relaxed text-muted">{card.detail || "No detail."}</p>
        <div className="mt-3 flex flex-wrap gap-2 text-[13px]">
          {card.job &&
            (jobId ? (
              <button type="button" className="rounded-full bg-panel2 px-3 py-2 font-semibold" onClick={() => onOpenJob(jobId)}>
                {card.job}
              </button>
            ) : (
              <span className="rounded-full bg-panel2 px-3 py-2">{card.job}</span>
            ))}
          {card.due && <span className="rounded-full bg-panel2 px-3 py-2">Due {card.due}</span>}
          {card.external_id && <span className="rounded-full bg-panel2 px-3 py-2">{card.external_id}</span>}
          {card.link && (
            <a className="rounded-full bg-panel2 px-3 py-2 font-semibold text-accent" href={card.link} target="_blank" rel="noreferrer">
              Open link
            </a>
          )}
        </div>
        {card.approved_note && <p className="mt-3 text-[13px] text-muted">Note: {card.approved_note}</p>}

        {canEdit && (
          <div className="mt-4 grid gap-2">
            {card.status === "ready" && (
              <button
                type="button"
                className="min-h-[48px] rounded-[14px] bg-accent text-[16px] font-semibold text-white"
                onClick={() =>
                  onPatch({
                    status: "shipped",
                    approved_at: new Date().toISOString(),
                    shipped_at: new Date().toISOString(),
                    updated_at: new Date().toISOString(),
                  })
                }
              >
                Approve & ship
              </button>
            )}
            {card.status === "needs_andrew" && (
              <>
                <textarea
                  className="apple-focus min-h-[72px] rounded-[12px] bg-panel2 px-3 py-2 text-[16px]"
                  placeholder="Optional note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
                <button
                  type="button"
                  className="min-h-[48px] rounded-[14px] bg-accent text-[16px] font-semibold text-white"
                  onClick={() =>
                    onPatch({
                      status: "working",
                      approved_at: new Date().toISOString(),
                      approved_note: note.trim() || null,
                      updated_at: new Date().toISOString(),
                    })
                  }
                >
                  Approve
                </button>
                <button
                  type="button"
                  className="min-h-[48px] rounded-[14px] bg-panel2 text-[16px] font-semibold"
                  onClick={() => {
                    if (!note.trim()) return;
                    onPatch({
                      status: "working",
                      approved_note: note.trim(),
                      updated_at: new Date().toISOString(),
                    });
                  }}
                >
                  Send back
                </button>
              </>
            )}
            <label className="text-[13px] font-semibold text-muted">
              Status
              <select
                className="mt-1 min-h-[44px] w-full rounded-[12px] bg-panel2 px-3 text-[16px] text-ink"
                value={card.status}
                onChange={(e) => {
                  const status = e.target.value as BotStatus;
                  onPatch({
                    status,
                    shipped_at: status === "shipped" ? card.shipped_at || new Date().toISOString() : card.shipped_at,
                    updated_at: new Date().toISOString(),
                  });
                }}
              >
                {BOT_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {BOT_STATUS_LABEL[status]}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
    </SheetFrame>
  );
}
