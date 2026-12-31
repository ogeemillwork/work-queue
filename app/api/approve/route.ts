import { NextRequest, NextResponse } from "next/server";
import { jobExtendedRow, jobFromRow } from "@/lib/jobMap";
import { findApproval } from "@/lib/shop";
import { getSupabaseServiceRole, isDbConfigured } from "@/lib/supabase";
import { Job } from "@/lib/types";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";

async function loadJobs(): Promise<Job[] | null> {
  const supabase = getSupabaseServiceRole();
  if (!supabase) return null;
  const { data, error } = await supabase.from("jobs").select("*");
  if (error) throw new Error(error.message);
  return (data ?? []).map((row: Record<string, unknown>) => jobFromRow(row));
}

export async function GET(req: NextRequest) {
  if (!isDbConfigured()) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  const token = req.nextUrl.searchParams.get("token") ?? "";
  if (!token) return NextResponse.json({ error: "token is required" }, { status: 400 });
  try {
    const jobs = await loadJobs();
    if (!jobs) return NextResponse.json({ error: "Approvals need SUPABASE_SERVICE_ROLE_KEY" }, { status: 503 });
    const found = findApproval(jobs, token);
    if (!found) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({
      job: { id: found.job.id, name: found.job.name, client: found.job.client, rooms: found.job.rooms },
      approval: found.approval,
    });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Load failed" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  if (!isDbConfigured()) return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  const body = await req.json();
  const token = String(body.token ?? "");
  const status = body.status === "Changes Requested" ? "Changes Requested" : "Approved";
  if (!token) return NextResponse.json({ error: "token is required" }, { status: 400 });
  const supabase = getSupabaseServiceRole();
  if (!supabase) return NextResponse.json({ error: "Approvals need SUPABASE_SERVICE_ROLE_KEY" }, { status: 503 });
  try {
    const jobs = await loadJobs();
    const found = jobs ? findApproval(jobs, token) : null;
    if (!found) return NextResponse.json({ error: "Not found" }, { status: 404 });
    const respondedAt = new Date().toISOString();
    const job: Job = {
      ...found.job,
      approvals: (found.job.approvals ?? []).map((a) =>
        a.token === token
          ? { ...a, status, note: body.note ?? "", signedBy: body.signedBy ?? found.job.client, respondedAt }
          : a
      ),
      activity: [
        ...(found.job.activity ?? []),
        {
          id: `act-${Date.now()}`,
          at: respondedAt,
          text: `${body.signedBy || found.job.client || "Customer"} ${status === "Approved" ? "approved" : "requested changes on"} ${found.approval.title}.`,
          by: body.signedBy || found.job.client,
        },
      ],
    };
    const { error } = await supabase.from("jobs").upsert(jobExtendedRow(job));
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Save failed" }, { status: 500 });
  }
}
