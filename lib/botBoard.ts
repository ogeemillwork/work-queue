export const BOT_STATUSES = ["needs_andrew", "todo", "working", "ready", "shipped"] as const;
export type BotStatus = (typeof BOT_STATUSES)[number];
export type BotPriority = "low" | "normal" | "high";

export const BOT_STATUS_LABEL: Record<BotStatus, string> = {
  needs_andrew: "Needs Andrew",
  todo: "Todo",
  working: "Working",
  ready: "Ready",
  shipped: "Shipped",
};

export interface BotCrew {
  bot: string;
  color: string;
  emoji: string;
  description: string;
  sort: number;
}

export interface BotCard {
  id: string;
  bot: string;
  external_id: string | null;
  title: string;
  detail: string | null;
  status: BotStatus;
  needs: string | null;
  job: string | null;
  link: string | null;
  priority: BotPriority;
  due: string | null;
  created_at: string;
  updated_at: string;
  shipped_at: string | null;
  approved_at: string | null;
  approved_note: string | null;
}

export const DEFAULT_BOT_CREW: BotCrew[] = [
  { bot: "Work Queue", color: "#0071E3", emoji: "📋", description: "Keeps the shop work queue current", sort: 1 },
  { bot: "Shop Manager", color: "#FF9F0A", emoji: "🛠️", description: "Runs day-to-day shop operations", sort: 2 },
  { bot: "Ogee Project Manager", color: "#5856D6", emoji: "📁", description: "Tracks jobs, clients, and schedules", sort: 3 },
  { bot: "Ogee Estimating", color: "#34C759", emoji: "💵", description: "Quotes, allowances, and bid follow-up", sort: 4 },
  { bot: "Drafting Bot", color: "#AF52DE", emoji: "📐", description: "Shop drawings and revisions", sort: 5 },
  { bot: "Engineering Bot", color: "#FF2D55", emoji: "📏", description: "Engineering, cut lists, and hardware", sort: 6 },
  { bot: "Mozaik Bot", color: "#00C7BE", emoji: "🧩", description: "Mozaik cabinets and assemblies", sort: 7 },
  { bot: "NC Nest Bot", color: "#64D2FF", emoji: "🪚", description: "CNC nesting and sheet yield", sort: 8 },
  { bot: "Fantom 2136 Ops Assistant", color: "#FF6B00", emoji: "🏭", description: "Fantom 2136 machine operations", sort: 9 },
  { bot: "Koch Bot", color: "#8E8E93", emoji: "⚙️", description: "Koch dowel and machining programs", sort: 10 },
  { bot: "Server Bot", color: "#1D1D1F", emoji: "🖥️", description: "Shop servers, backups, and uptime", sort: 11 },
  { bot: "Marketing Bot", color: "#FF375F", emoji: "📣", description: "Photos, posts, and client-facing copy", sort: 12 },
  { bot: "Simon", color: "#30B0C7", emoji: "🤖", description: "General shop assistant", sort: 13 },
  { bot: "Spiritual Guidance", color: "#BF5AF2", emoji: "🕯️", description: "Reflection and personal counsel", sort: 14 },
];

function ago(hours: number): string {
  return new Date(Date.now() - hours * 3_600_000).toISOString();
}

function dayOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function card(
  id: string,
  bot: string,
  title: string,
  status: BotStatus,
  extra: Partial<BotCard> = {}
): BotCard {
  return {
    id,
    bot,
    external_id: extra.external_id ?? id.toUpperCase(),
    title,
    detail: extra.detail ?? null,
    status,
    needs: extra.needs ?? null,
    job: extra.job ?? null,
    link: extra.link ?? null,
    priority: extra.priority ?? "normal",
    due: extra.due ?? null,
    created_at: extra.created_at ?? ago(20),
    updated_at: extra.updated_at ?? ago(2),
    shipped_at: extra.shipped_at ?? (status === "shipped" ? ago(6) : null),
    approved_at: extra.approved_at ?? null,
    approved_note: extra.approved_note ?? null,
  };
}

export const DEFAULT_BOT_CARDS: BotCard[] = [
  card("sm-12", "Shop Manager", "Draft email to Chris about install window", "needs_andrew", {
    external_id: "SM-12",
    needs: "Approve draft email to Chris",
    job: "156 Liberty Street",
    detail: "Chris asked for a two-day install window next week. Draft is ready to send.",
    priority: "high",
    due: dayOffset(1),
    updated_at: ago(1),
  }),
  card("est-4", "Ogee Estimating", "Hardware allowance for pantry package", "needs_andrew", {
    external_id: "EST-4",
    needs: "Choose $1,800 or $2,400 hardware allowance",
    job: "600 Wisconsin",
    detail: "Client is waiting on the pantry hardware number before signing.",
    priority: "high",
    due: dayOffset(0),
    updated_at: ago(3),
  }),
  card("fan-7", "Fantom 2136 Ops Assistant", "Hold Thursday morning for 156 Liberty kitchen", "needs_andrew", {
    external_id: "FAN-7",
    needs: "Approve Thursday 7am CNC window",
    job: "156 Liberty Street",
    detail: "Kitchen carcasses are ready to cut if the Fantom is free Thursday morning.",
    updated_at: ago(4),
  }),
  card("dr-9", "Drafting Bot", "Kitchen shop drawings revision C", "working", {
    external_id: "DR-9",
    job: "600 Wisconsin",
    detail: "Updating elevations after the appliance spec change.",
    due: dayOffset(2),
    updated_at: ago(2),
  }),
  card("eng-3", "Engineering Bot", "Confirm Blum hinge counts", "todo", {
    external_id: "ENG-3",
    job: "505 Montgomery",
    detail: "Lobby panels need a final hardware takeoff before the order goes out.",
    updated_at: ago(8),
  }),
  card("moz-2", "Mozaik Bot", "Cabinet cut list ready for review", "ready", {
    external_id: "MOZ-2",
    job: "156 Liberty Street",
    detail: "Cut list and sheet count are ready. Approve to release to nesting.",
    priority: "high",
    updated_at: ago(1),
  }),
  card("nc-5", "NC Nest Bot", "Nest maple plywood for kitchen boxes", "working", {
    external_id: "NC-5",
    job: "156 Liberty Street",
    detail: "18 sheets nested at 86% yield. Waiting on the cut-list approval.",
    updated_at: ago(5),
  }),
  card("wq-1", "Work Queue", "Weekly queue digest", "ready", {
    external_id: "WQ-1",
    detail: "Summary of stalled rooms, missing parts, and jobs due this week.",
    updated_at: ago(6),
  }),
  card("mkt-3", "Marketing Bot", "Shop photo set for Instagram", "todo", {
    external_id: "MKT-3",
    detail: "Need 6 finished-job photos from 156 Liberty and 20 Conifer.",
    updated_at: ago(12),
  }),
  card("srv-2", "Server Bot", "Nightly backup check", "todo", {
    external_id: "SRV-2",
    detail: "Confirm last night's shop server backup completed.",
    updated_at: ago(10),
  }),
  card("koch-1", "Koch Bot", "Dowel program for wellness vanity", "working", {
    external_id: "KOCH-1",
    job: "156 Liberty Street",
    detail: "Program is loaded. Waiting on the vanity parts from assembly.",
    updated_at: ago(7),
  }),
  card("pm-8", "Ogee Project Manager", "Update 505 Montgomery install week", "working", {
    external_id: "PM-8",
    job: "505 Montgomery",
    detail: "GC asked whether lobby install can move to the week of the 12th.",
    due: dayOffset(3),
    updated_at: ago(9),
  }),
  card("sim-6", "Simon", "Collect missing field dims for pantry", "todo", {
    external_id: "SIM-6",
    job: "600 Wisconsin",
    detail: "Need finished opening sizes before the pantry boxes can be released.",
    updated_at: ago(11),
  }),
  card("sg-1", "Spiritual Guidance", "Morning note for Andrew", "todo", {
    external_id: "SG-1",
    detail: "A short note is ready whenever you want it.",
    updated_at: ago(14),
  }),
  card("sm-9", "Shop Manager", "Spoilboard order confirmation", "shipped", {
    external_id: "SM-9",
    job: "Shop & Equipment",
    detail: "Replacement CNC spoilboard was ordered and confirmed.",
    shipped_at: ago(18),
    approved_at: ago(18),
    updated_at: ago(18),
  }),
];

const STORAGE_KEY = "ogee-bot-board-v1";

export function isBotStatus(value: string): value is BotStatus {
  return (BOT_STATUSES as readonly string[]).includes(value);
}

export function crewFor(bot: string, crew: BotCrew[]): BotCrew {
  return (
    crew.find((c) => c.bot === bot) ?? {
      bot,
      color: "#8E8E93",
      emoji: "•",
      description: "",
      sort: 999,
    }
  );
}

export function mergeCrew(crew: BotCrew[], cards: BotCard[]): BotCrew[] {
  const known = new Map(crew.map((c) => [c.bot, c]));
  for (const card of cards) {
    if (!known.has(card.bot)) known.set(card.bot, crewFor(card.bot, crew));
  }
  return Array.from(known.values()).sort((a, b) => a.sort - b.sort || a.bot.localeCompare(b.bot));
}

export function openCount(cards: BotCard[], bot?: string): number {
  return cards.filter((c) => c.status !== "shipped" && (!bot || c.bot === bot)).length;
}

export function needsAndrewCount(cards: BotCard[]): number {
  return cards.filter((c) => c.status === "needs_andrew").length;
}

export function shippedRecently(card: BotCard, now = Date.now()): boolean {
  if (card.status !== "shipped") return false;
  const stamp = Date.parse(card.shipped_at || card.updated_at);
  return Number.isFinite(stamp) && now - stamp <= 7 * 86_400_000;
}

export function relativeTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const ms = Date.now() - Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  const min = Math.max(0, Math.round(ms / 60_000));
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr}h ago`;
  return `${Math.round(hr / 24)}d ago`;
}

export function loadLocalBotBoard(): { crew: BotCrew[]; cards: BotCard[] } {
  if (typeof window === "undefined") return { crew: DEFAULT_BOT_CREW, cards: DEFAULT_BOT_CARDS };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { crew: DEFAULT_BOT_CREW, cards: DEFAULT_BOT_CARDS };
    const parsed = JSON.parse(raw) as { crew?: BotCrew[]; cards?: BotCard[] };
    return {
      crew: parsed.crew?.length ? parsed.crew : DEFAULT_BOT_CREW,
      cards: parsed.cards?.length ? parsed.cards : DEFAULT_BOT_CARDS,
    };
  } catch {
    return { crew: DEFAULT_BOT_CREW, cards: DEFAULT_BOT_CARDS };
  }
}

export function saveLocalBotBoard(crew: BotCrew[], cards: BotCard[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ crew, cards }));
}

export function normalizeBotCard(row: Record<string, unknown>): BotCard {
  const status = String(row.status ?? "todo");
  const priority = String(row.priority ?? "normal");
  return {
    id: String(row.id ?? ""),
    bot: String(row.bot ?? ""),
    external_id: row.external_id ? String(row.external_id) : null,
    title: String(row.title ?? ""),
    detail: row.detail ? String(row.detail) : null,
    status: isBotStatus(status) ? status : "todo",
    needs: row.needs ? String(row.needs) : null,
    job: row.job ? String(row.job) : null,
    link: row.link ? String(row.link) : null,
    priority: priority === "low" || priority === "high" ? priority : "normal",
    due: row.due ? String(row.due).slice(0, 10) : null,
    created_at: String(row.created_at ?? ""),
    updated_at: String(row.updated_at ?? ""),
    shipped_at: row.shipped_at ? String(row.shipped_at) : null,
    approved_at: row.approved_at ? String(row.approved_at) : null,
    approved_note: row.approved_note ? String(row.approved_note) : null,
  };
}
