import { NextRequest, NextResponse } from "next/server";
import { isChecklistKey } from "@/lib/stageChecklists";
import { getSupabaseAnon, isDbConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";

function bearer(req: NextRequest): string {
  const header = req.headers.get("authorization") ?? "";
  return header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
}

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

function rpcStatus(message: string): number {
  if (/invalid token/i.test(message)) return 401;
  if (/stale version/i.test(message)) return 409;
  if (/unknown|invalid|required|must be|cannot be changed/i.test(message)) return 400;
  if (/does not exist|schema cache/i.test(message)) return 503;
  return 500;
}

function validatePayload(body: unknown): string | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return "payload must be an object";
  const row = body as Record<string, unknown>;
  if (!isChecklistKey(String(row.key ?? ""))) return "unknown checklist key";
  if (row.items !== undefined) {
    if (!Array.isArray(row.items)) return "invalid items";
    const ids = new Set<string>();
    for (const item of row.items) {
      if (!item || typeof item !== "object") return "invalid items";
      const rec = item as Record<string, unknown>;
      const id = String(rec.id ?? "").trim();
      const text = String(rec.text ?? "").trim();
      if (!id || !text) return "invalid items";
      if (ids.has(id)) return "invalid items";
      ids.add(id);
    }
  }
  return null;
}

export async function GET(req: NextRequest) {
  if (!isDbConfigured()) return jsonError("Database not configured", 503);
  const token = bearer(req);
  if (!token) return jsonError("invalid token", 401);
  const supabase = getSupabaseAnon();
  if (!supabase) return jsonError("Database not configured", 503);
  const { data, error } = await supabase.rpc("stage_checklists_list", { p_token: token });
  if (error) return jsonError(error.message.replace(/^.*invalid token.*$/i, "invalid token"), rpcStatus(error.message));
  return NextResponse.json(
    { checklists: data ?? [] },
    { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
  );
}

export async function PUT(req: NextRequest) {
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
  const problem = validatePayload(body);
  if (problem) return jsonError(problem, 400);

  const { data, error } = await supabase.rpc("stage_checklist_replace", { p_token: token, p_payload: body });
  if (error) return jsonError(error.message.replace(/^.*invalid token.*$/i, "invalid token"), rpcStatus(error.message));
  return NextResponse.json(data);
}
