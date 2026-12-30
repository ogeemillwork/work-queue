"use client";

import { useEffect, useState } from "react";
import { findApproval } from "@/lib/shop";
import { loadData, saveData } from "@/lib/storage";
import { getSupabaseBrowser } from "@/lib/supabaseBrowser";
import { ApprovalRequest, Job } from "@/lib/types";

export default function ApprovePage({ token }: { token: string }) {
  const [job, setJob] = useState<Job | null>(null);
  const [approval, setApproval] = useState<ApprovalRequest | null>(null);
  const [note, setNote] = useState("");
  const [name, setName] = useState("");
  const [missing, setMissing] = useState(false);
  const [done, setDone] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const sb = getSupabaseBrowser();
      if (!sb) {
        const found = findApproval(loadData().jobs, token);
        if (cancelled) return;
        if (!found) setMissing(true);
        else {
          setJob(found.job);
          setApproval(found.approval);
          setName(found.job.client);
        }
        return;
      }
      try {
        const res = await fetch(`/api/approve?token=${encodeURIComponent(token)}`);
        if (!res.ok) {
          if (!cancelled) setMissing(true);
          return;
        }
        const body = await res.json();
        if (!cancelled) {
          setJob(body.job);
          setApproval(body.approval);
          setName(body.job?.client ?? "");
        }
      } catch {
        if (!cancelled) setMissing(true);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function respond(status: "Approved" | "Changes Requested") {
    if (!job || !approval) return;
    const sb = getSupabaseBrowser();
    if (!sb) {
      const data = loadData();
      const nextJobs = data.jobs.map((j) => {
        if (j.id !== job.id) return j;
        return {
          ...j,
          approvals: (j.approvals ?? []).map((a) =>
            a.token === token
              ? { ...a, status, note, signedBy: name || j.client, respondedAt: new Date().toISOString() }
              : a
          ),
          activity: [
            ...(j.activity ?? []),
            {
              id: `act-${Date.now()}`,
              at: new Date().toISOString(),
              text: `${name || j.client || "Customer"} ${status === "Approved" ? "approved" : "requested changes on"} ${approval.title}.`,
              by: name || j.client,
            },
          ],
        };
      });
      saveData({ ...data, jobs: nextJobs });
      setDone(status);
      return;
    }
    const res = await fetch("/api/approve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, status, note, signedBy: name }),
    });
    if (res.ok) setDone(status);
  }

  if (missing) {
    return (
      <main className="mx-auto flex min-h-screen max-w-[430px] items-center px-4">
        <div className="w-full rounded-[22px] bg-white p-6 text-center shadow-card ring-1 ring-black/[0.06]">
          <h1 className="text-[22px] font-semibold">Link not found</h1>
          <p className="mt-2 text-[14px] text-muted">This approval link is invalid or has expired.</p>
        </div>
      </main>
    );
  }

  if (!job || !approval) return <main className="min-h-screen bg-canvas" />;

  const room = job.rooms.find((r) => r.id === approval.roomId);

  return (
    <main className="mx-auto min-h-screen max-w-[430px] bg-canvas px-4 py-8">
      <div className="rounded-[24px] bg-white p-5 shadow-card ring-1 ring-black/[0.06]">
        <div className="text-[12px] font-medium uppercase tracking-[0.08em] text-muted">OGEE Millwork</div>
        <h1 className="mt-2 text-[26px] font-semibold tracking-[-0.03em]">{approval.title}</h1>
        <p className="mt-1 text-[14px] text-muted">
          {job.name}
          {room ? ` · ${room.name}` : ""}
        </p>
        <p className="mt-4 text-[14px] leading-relaxed text-ink">
          Please review the drawings and selections for this room. Approve if everything looks right, or request changes
          and tell us what to revise.
        </p>

        {done || approval.status !== "Pending" ? (
          <div className="mt-5 rounded-[16px] bg-panel2 px-4 py-3 text-[14px] font-semibold">
            {done || approval.status}
            {approval.respondedAt ? ` · ${new Date(approval.respondedAt).toLocaleString()}` : ""}
          </div>
        ) : (
          <>
            <label className="mt-4 grid gap-1 text-[13px] font-medium">
              Your name
              <input className="apple-focus rounded-[12px] border-0 bg-panel2 px-3 py-2.5" value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <label className="mt-3 grid gap-1 text-[13px] font-medium">
              Note
              <textarea className="apple-focus rounded-[12px] border-0 bg-panel2 px-3 py-2.5" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
            </label>
            <button
              type="button"
              className="mt-4 w-full rounded-[16px] bg-accent py-3.5 text-[16px] font-semibold text-white"
              onClick={() => respond("Approved")}
            >
              Approve
            </button>
            <button
              type="button"
              className="mt-2 w-full rounded-[16px] bg-panel2 py-3.5 text-[16px] font-semibold"
              onClick={() => respond("Changes Requested")}
            >
              Request Changes
            </button>
          </>
        )}
      </div>
    </main>
  );
}
