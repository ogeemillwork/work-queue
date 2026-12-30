"use client";

import { useState } from "react";
import { SupabaseClient } from "@supabase/supabase-js";

const inputCls =
  "apple-focus w-full rounded-[12px] border-0 bg-panel2 px-3 py-[11px] text-[15px] text-ink placeholder:text-muted";

export default function LoginScreen({ supabase }: { supabase: SupabaseClient }) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function signInWithGoogle() {
    setError("");
    setNotice("");
    setBusy(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin },
    });
    if (error) {
      setError(error.message);
      setBusy(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) setError(error.message);
      } else {
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) setError(error.message);
        else if (!data.session) setNotice("Check your email to confirm your account, then log in.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas p-4">
      <form
        onSubmit={submit}
        className="w-full max-w-[400px] rounded-[22px] bg-white/80 p-7 shadow-dialog ring-1 ring-black/[0.06] backdrop-blur-xl"
      >
        <h1 className="text-center text-[28px] font-semibold tracking-[-0.03em]">Ogee Millwork</h1>
        <p className="mt-1 text-center text-[14px] text-muted">
          {mode === "login" ? "Sign in to the shop queue" : "Sign up — an admin approves new accounts"}
        </p>

        <label className="mb-3 mt-6 grid gap-1.5 text-[13px] font-medium">
          Email
          <input
            type="email"
            className={inputCls}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />
        </label>
        <label className="mb-3 grid gap-1.5 text-[13px] font-medium">
          Password
          <input
            type="password"
            className={inputCls}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            minLength={6}
            required
          />
        </label>

        {error && <p className="mb-3 text-[13px] text-[#D70015]">{error}</p>}
        {notice && <p className="mb-3 text-[13px] text-ok">{notice}</p>}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-[12px] bg-accent py-[11px] text-[15px] font-semibold text-white disabled:opacity-60"
        >
          {busy ? "…" : mode === "login" ? "Sign In" : "Sign Up"}
        </button>

        <div className="my-4 flex items-center gap-3 text-[12px] text-muted">
          <span className="h-px flex-1 bg-black/[0.08]" />
          or
          <span className="h-px flex-1 bg-black/[0.08]" />
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={signInWithGoogle}
          className="flex w-full items-center justify-center gap-2 rounded-[12px] bg-panel2 py-[11px] text-[15px] font-semibold disabled:opacity-60"
        >
          Continue with Google
        </button>

        <button
          type="button"
          className="mt-4 w-full text-center text-[13px] font-medium text-accent"
          onClick={() => {
            setMode(mode === "login" ? "signup" : "login");
            setError("");
            setNotice("");
          }}
        >
          {mode === "login" ? "New here? Sign up" : "Have an account? Sign in"}
        </button>
      </form>
    </div>
  );
}
