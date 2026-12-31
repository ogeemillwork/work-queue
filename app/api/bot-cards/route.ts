import { NextRequest, NextResponse } from "next/server";
import { isBotStatus } from "@/lib/botBoard";
import { getSupabaseAnon, isDbConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";

const PRIORITIES = new Set(["low", "normal", "high"]);

function bearer(req: NextRequest): string {
  const header = req.headers.get("authorization") ?? "";
  return header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
}

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

function rpcStatus(message: string): number {
  if (/invalid token/i.test(message)) return 401;
  if (/required|invalid|cannot be empty|must be an object|not found/i.test(message)) return 400;
  return 500;
}

function validateCard(card: unknown, creatingHint: boolean): string | null {
  if (!card || typeof card !== "object" || Array.isArray(card)) return "card must be an object";
  const row = card as Record<string, unknown>;
  const creating = creatingHint && !row.id && !(row.bot && row.external_id);
  if (creating) {
    if (!String(row.bot ?? "").trim() || !String(row.title ?? "").trim()) return "title and bot required";
  }
  if (row.status != null && row.status !== "" && !isBotStatus(String(row.status))) return "invalid status";
  if (row.priority != null && row.priority !== "" && !PRIORITIES.has(String(row.priority))) return "invalid priority";
  return null;
}

export async function GET(req: NextRequest) {
  if (!isDbConfigured()) return jsonError("Database not configured", 503);
  const token = bearer(req);
  if (!token) return jsonError("invalid token", 401);
  const supabase = getSupabaseAnon();
  if (!supabase) return jsonError("Database not configured", 503);

  const bot = req.nextUrl.searchParams.get("bot");
  const status = req.nextUrl.searchParams.get("status");
  if (status && !isBotStatus(status)) return jsonError("invalid status", 400);

  const { data, error } = await supabase.rpc("bot_cards_list", {
    p_token: token,
    p_bot: bot,
    p_status: status,
  });
  if (error) return jsonError(error.message.replace(/^.*invalid token.*$/i, "invalid token"), rpcStatus(error.message));
  return NextResponse.json({ cards: data ?? [] });
}

export async function POST(req: NextRequest) {
  if (!isDbConfigured()) return jsonError("Database not configured", 503);
  const token = bearer(req);
  if (!token) return jsonError("invalid token", 401);
  const supabase = getSupabaseAnon();
  if (!supabase) return jsonError("Database not configured", 503);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("invalid JSON", 400);
  }

  const batch = body && typeof body === "object" && Array.isArray((body as { cards?: unknown }).cards);
  const cards = batch ? ((body as { cards: unknown[] }).cards ?? []) : [body];
  if (cards.length === 0) return jsonError("no cards", 400);

  const saved: unknown[] = [];
  for (const card of cards) {
    const problem = validateCard(card, true);
    if (problem) return jsonError(problem, 400);
    const { data, error } = await supabase.rpc("bot_card_upsert", { p_token: token, p_card: card });
    if (error) return jsonError(error.message.replace(/^.*invalid token.*$/i, "invalid token"), rpcStatus(error.message));
    saved.push(data);
  }

  return NextResponse.json(batch ? { cards: saved } : saved[0]);
}
