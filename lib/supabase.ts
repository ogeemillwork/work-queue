import { createClient, SupabaseClient } from "@supabase/supabase-js";

// Server-side only. When the env vars are missing the API routes return 503
// and the frontend falls back to localStorage.
// Next.js patches fetch and can cache supabase-js reads across requests.
// Every database call must bypass that cache so a PUT is visible to the next GET.
function noStoreFetch(input: RequestInfo | URL, init?: RequestInit) {
  return fetch(input, { ...init, cache: "no-store" });
}

function env(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return { url, key };
}

export function isDbConfigured(): boolean {
  return env() !== null;
}

// Client acting as the calling user: RLS on jobs/profiles is the enforcement
// point, so routes just pass the caller's access token through.
export function getSupabaseForToken(token: string): SupabaseClient | null {
  const e = env();
  if (!e) return null;
  return createClient(e.url, e.key, {
    auth: { persistSession: false },
    global: { fetch: noStoreFetch, headers: { Authorization: `Bearer ${token}` } },
  });
}

/** Anon client for token-checked bot-board RPCs. No service role key needed. */
export function getSupabaseAnon(): SupabaseClient | null {
  const e = env();
  if (!e) return null;
  return createClient(e.url, e.key, {
    auth: { persistSession: false },
    global: { fetch: noStoreFetch },
  });
}

/** Service-role client for the Grok Bot API. Null when the key is unset. */
export function getSupabaseServiceRole(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false },
    global: { fetch: noStoreFetch },
  });
}
