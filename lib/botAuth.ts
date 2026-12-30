import { NextRequest, NextResponse } from "next/server";
import { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseServiceRole, isDbConfigured } from "./supabase";

function presentedKey(req: NextRequest): string {
  const header = req.headers.get("authorization") ?? "";
  if (header.toLowerCase().startsWith("bearer ")) return header.slice(7).trim();
  return (req.headers.get("x-api-key") ?? "").trim();
}

/** Guard for /api/bot/*: API key plus a service-role Supabase client. */
export function botFromRequest(
  req: NextRequest
): { supabase: SupabaseClient; error?: never } | { supabase?: never; error: NextResponse } {
  const expected = process.env.WORKQUEUE_API_KEY;
  if (!expected) {
    return { error: NextResponse.json({ error: "WORKQUEUE_API_KEY is not configured" }, { status: 503 }) };
  }
  const got = presentedKey(req);
  if (!got || got !== expected) {
    return { error: NextResponse.json({ error: "Invalid API key" }, { status: 401 }) };
  }
  if (!isDbConfigured()) {
    return { error: NextResponse.json({ error: "Database not configured" }, { status: 503 }) };
  }
  const supabase = getSupabaseServiceRole();
  if (!supabase) {
    return {
      error: NextResponse.json({ error: "SUPABASE_SERVICE_ROLE_KEY is not configured" }, { status: 503 }),
    };
  }
  return { supabase };
}
