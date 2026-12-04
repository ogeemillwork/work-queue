"use client";

import { useCallback, useEffect, useState } from "react";
import { getSupabaseBrowser } from "@/lib/supabaseBrowser";
import { Profile } from "@/lib/types";

const inputCls = "w-full rounded-[10px] border border-line bg-[#0f151c] px-2.5 py-[9px] text-ink";

function EmailField({ name, email, onSetEmail }: { name: string; email: string; onSetEmail: (email: string) => void }) {
  const [value, setValue] = useState(email);

  function commit() {
    const next = value.trim();
    setValue(next);
    onSetEmail(next);
  }

  return (
    <input
      type="email"
      className="w-full rounded-[10px] border border-line bg-[#0f151c] px-2.5 py-[5px] text-[13px] text-ink placeholder:text-muted"
      placeholder="Add email…"
      aria-label={`Email for ${name}`}
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          commit();
        }
      }}
    />
  );
}

// Admin-only: every approved account, with a switch that grants or removes
// admin. Accounts are matched to an employee name by email where possible.
function AccountsSection({ selfId, emails }: { selfId: string; emails: Record<string, string> }) {
  const [profiles, setProfiles] = useState<Profile[] | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState("");

  const load = useCallback(async () => {
    const supabase = getSupabaseBrowser();
    if (!supabase) return;
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("approved", true)
      .order("created_at", { ascending: true });
    if (error) setError(error.message);
    else setProfiles(data as Profile[]);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function setAdmin(p: Profile, is_admin: boolean) {
    const supabase = getSupabaseBrowser();
    // Never let an admin demote themselves — they could lock everyone out.
    if (!supabase || p.id === selfId) return;
    if (!is_admin && !confirm(`Remove admin from ${p.email || "this account"}?`)) return;
    setError("");
    setSaving(p.id);
    // select() so an update that RLS silently filtered out reads as a failure
    const { data, error } = await supabase.from("profiles").update({ is_admin }).eq("id", p.id).select("id");
    if (error) setError(error.message);
    else if (!data?.length) setError("Couldn't change that account — you may no longer be an admin.");
    await load();
    setSaving("");
  }

  const nameByEmail = new Map<string, string>();
  for (const [name, email] of Object.entries(emails)) nameByEmail.set(email.trim().toLowerCase(), name);

  return (
    <div className="mt-5 border-t border-line pt-4">
      <h3 className="text-[16px] font-bold">Accounts</h3>
      <div className="text-[13px] text-muted">Turn on Admin to let an account manage jobs, employees, and approvals</div>

      {error && <p className="mt-2 text-[13px] text-[#ff9d9d]">{error}</p>}

      <div className="mt-2">
        {profiles === null && !error && <p className="text-[13px] text-muted">Loading…</p>}
        {profiles?.length === 0 && <p className="text-[13px] text-muted">No approved accounts yet.</p>}
        {profiles?.map((p) => {
          const employee = nameByEmail.get(p.email.trim().toLowerCase());
          const isSelf = p.id === selfId;
          return (
            <div key={p.id} className="flex items-center justify-between gap-2 border-b border-line py-[9px]">
              <div className="min-w-0">
                <div className="truncate text-[14px] [font-weight:650]">{p.email || p.id}</div>
                <div className="text-xs text-muted">{[employee, isSelf ? "You" : ""].filter(Boolean).join(" · ")}</div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {p.is_admin && (
                  <span className="rounded-full border border-[#427193] px-[7px] py-[3px] text-[11px] font-bold text-[#8ec8ef]">
                    Admin
                  </span>
                )}
                <button
                  role="switch"
                  aria-checked={p.is_admin}
                  aria-label={`Admin: ${p.email || p.id}`}
                  title={isSelf ? "You can't remove your own admin access" : undefined}
                  disabled={isSelf || saving === p.id}
                  onClick={() => setAdmin(p, !p.is_admin)}
                  className={`relative h-5 w-9 shrink-0 rounded-full border transition-colors disabled:opacity-50 ${
                    p.is_admin ? "border-warn bg-accent" : "border-line bg-panel"
                  }`}
                >
                  <span
                    className={`absolute top-[2px] h-[14px] w-[14px] rounded-full transition-all ${
                      p.is_admin ? "left-[18px] bg-[#17130c]" : "left-[2px] bg-muted"
                    }`}
                  />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function EmployeesDialog({
  employees,
  emails,
  adminSelfId,
  onAdd,
  onSetEmail,
  onRemove,
  onClose,
}: {
  employees: string[];
  emails: Record<string, string>;
  /** Signed-in admin's user id; when set, the dialog also manages who is admin. */
  adminSelfId?: string;
  onAdd: (name: string, email: string) => void;
  onSetEmail: (name: string, email: string) => void;
  onRemove: (name: string) => void;
  onClose: () => void;
}) {
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");

  function add() {
    const name = newName.trim();
    if (!name) return;
    onAdd(name, newEmail.trim());
    setNewName("");
    setNewEmail("");
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4" onMouseDown={onClose}>
      <div className="w-full max-w-[520px] rounded-[18px] border border-line bg-[#151c24] p-[18px] shadow-dialog" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-2xl font-bold">Employees</h2>
            <div className="text-[13px] text-muted">Names available for leads, subtasks, and filters</div>
          </div>
          <button className="px-2 text-[25px] leading-none" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>

        <div className="mt-4">
          {employees.length === 0 && <p className="text-[13px] text-muted">No employees yet — add one below.</p>}
          {employees.map((name) => (
            <div key={name} className="grid grid-cols-[110px_1fr_auto] items-center gap-2 border-b border-line py-[9px]">
              <div className="truncate text-[14px] [font-weight:650]">{name}</div>
              <EmailField key={`${name}-${emails[name] ?? ""}`} name={name} email={emails[name] ?? ""} onSetEmail={(email) => onSetEmail(name, email)} />
              <button
                className="rounded-[10px] border border-line bg-panel2 px-[11px] py-[5px] text-xs font-bold"
                aria-label={`Remove ${name}`}
                onClick={() => onRemove(name)}
              >
                ×
              </button>
            </div>
          ))}
        </div>

        <div className="mt-3 grid grid-cols-[1fr_1fr_auto] gap-2">
          <input
            className={inputCls}
            placeholder="New employee name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              }
            }}
          />
          <input
            type="email"
            className={inputCls}
            placeholder="Email (optional)"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              }
            }}
          />
          <button className="rounded-[10px] border border-line bg-panel2 px-[11px] py-2 font-bold" onClick={add}>
            Add
          </button>
        </div>

        <p className="mt-3 text-xs text-muted">
          Emails save when you press Enter or click away. Removing a name doesn&apos;t change jobs it&apos;s already
          assigned to — it just leaves the pick lists.
        </p>

        {adminSelfId && <AccountsSection selfId={adminSelfId} emails={emails} />}
      </div>
    </div>
  );
}
