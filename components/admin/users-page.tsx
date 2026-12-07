"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { buttonVariants } from "@/components/ui/button";
import { inviteMember } from "@/app/account/[id]/admin/users/actions";

export interface Member {
  user_id: string;
  email: string;
  first_name: string | null;
  role: "admin" | "staff";
  last_sign_in_at: string | null;
  invited_at: string | null;
  email_confirmed_at: string | null;
}

const selectClass = "p-inputtext p-component block h-11 w-full !px-4";
const ROLES = [
  { value: "staff", label: "Staff" },
  { value: "admin", label: "Admin" },
];

export default function UsersPage({
  accountId,
  currentUserId,
  members,
  loadFailed,
}: {
  accountId: number;
  currentUserId: string;
  members: Member[];
  loadFailed: boolean;
}) {
  const router = useRouter();
  const supabase = createClient();

  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [role, setRole] = useState<"admin" | "staff">("staff");
  const [inviting, setInviting] = useState(false);
  const [inviteMsg, setInviteMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);

  const invite = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviting(true);
    setInviteMsg(null);
    const res = await inviteMember(accountId, email, role, firstName);
    setInviting(false);
    setInviteMsg({ ok: res.ok, text: res.message });
    if (res.ok) {
      setEmail("");
      setFirstName("");
      setRole("staff");
      router.refresh();
    }
  };

  const changeRole = async (m: Member, next: "admin" | "staff") => {
    setBusyId(m.user_id);
    setRowError(null);
    const { error } = await supabase.rpc("set_account_member_role", {
      p_account_id: accountId,
      p_user_id: m.user_id,
      p_role: next,
    });
    setBusyId(null);
    if (error) setRowError(error.message);
    router.refresh();
  };

  const remove = async (m: Member) => {
    setBusyId(m.user_id);
    setRowError(null);
    const { error } = await supabase.rpc("remove_account_member", { p_account_id: accountId, p_user_id: m.user_id });
    setBusyId(null);
    setConfirmRemove(null);
    if (error) setRowError(error.message);
    router.refresh();
  };

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="mb-1 mt-0 text-2xl font-semibold text-app-text">Users</h1>
        <p className="m-0 text-sm text-app-muted">Invite people to this account and manage what they can do.</p>
      </div>

      <form onSubmit={invite} className="app-card overflow-hidden">
        <div className="border-b border-app-border px-6 py-4">
          <h2 className="m-0 text-base font-semibold text-app-text">Invite someone</h2>
          <p className="mb-0 mt-1 text-sm text-app-muted">
            They&apos;ll get an email to set a password. If they already have a login, they&apos;re added right away.
          </p>
        </div>
        <div className="grid gap-5 px-6 py-6 md:grid-cols-[1fr_1fr_10rem]">
          <div className="grid gap-2">
            <label htmlFor="invite-email" className="text-sm font-medium text-app-text">
              Email
            </label>
            <input
              id="invite-email"
              type="email"
              required
              className={selectClass}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="off"
            />
          </div>
          <div className="grid gap-2">
            <label htmlFor="invite-name" className="text-sm font-medium text-app-text">
              Name <span className="font-normal text-app-muted">(optional)</span>
            </label>
            <input
              id="invite-name"
              className={selectClass}
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              maxLength={80}
              autoComplete="off"
            />
          </div>
          <div className="grid gap-2">
            <label htmlFor="invite-role" className="text-sm font-medium text-app-text">
              Role
            </label>
            <select id="invite-role" className={selectClass} value={role} onChange={(e) => setRole(e.target.value as "admin" | "staff")}>
              {ROLES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex items-center justify-end gap-4 border-t border-app-border px-6 py-4">
          {inviteMsg && (
            <span role="status" className={`text-sm ${inviteMsg.ok ? "text-app-muted" : "text-red-500"}`}>
              {inviteMsg.text}
            </span>
          )}
          <button type="submit" disabled={inviting || email.trim() === ""} className={buttonVariants({ variant: "brand", size: "default" })}>
            {inviting ? "Sending…" : "Send invite"}
          </button>
        </div>
      </form>

      <section className="app-card overflow-hidden">
        <div className="border-b border-app-border px-6 py-4">
          <h2 className="m-0 text-base font-semibold text-app-text">
            Members <span className="font-normal text-app-muted">({members.length})</span>
          </h2>
          <p className="mb-0 mt-1 text-sm text-app-muted">Admins can manage settings, imports, exports and users. Staff can work the queue.</p>
        </div>

        {loadFailed && <p className="m-0 px-6 py-4 text-sm text-red-500">Couldn&apos;t load members. Make sure the user-management SQL has been run.</p>}
        {rowError && <p role="alert" className="m-0 border-b border-app-border px-6 py-3 text-sm text-red-500">{rowError}</p>}

        <ul className="m-0 list-none divide-y divide-app-border p-0">
          {members.map((m) => {
            const isYou = m.user_id === currentUserId;
            const pending = !!m.invited_at && !m.email_confirmed_at;
            const name = m.first_name || m.email.split("@")[0];
            const busy = busyId === m.user_id;
            return (
              <li key={m.user_id} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-6 py-4">
                <span
                  className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full border border-app-accent bg-app-accent-soft text-sm font-medium text-app-accent"
                  aria-hidden="true"
                >
                  {name.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-sm font-medium text-app-text">
                    <span className="truncate">{name}</span>
                    {isYou && <span className="text-xs font-normal text-app-muted">You</span>}
                    {pending && (
                      <span className="rounded-full border border-app-border bg-app-inset px-2 py-0.5 text-xs font-normal text-app-muted">
                        Invite pending
                      </span>
                    )}
                  </div>
                  <div className="truncate text-xs text-app-muted">{m.email}</div>
                </div>

                <select
                  aria-label={`Role for ${name}`}
                  className="p-inputtext p-component block h-10 w-40 !py-0 !pl-4 !pr-10"
                  value={m.role}
                  disabled={busy || isYou}
                  onChange={(e) => changeRole(m, e.target.value as "admin" | "staff")}
                >
                  {ROLES.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>

                <div className="flex w-36 justify-end">
                  {isYou ? null : confirmRemove === m.user_id ? (
                    <span className="flex items-center gap-3 text-sm">
                      <button
                        type="button"
                        onClick={() => remove(m)}
                        disabled={busy}
                        className="border-0 bg-transparent p-0 font-medium text-red-500 hover:underline"
                      >
                        Remove
                      </button>
                      <button type="button" onClick={() => setConfirmRemove(null)} className="border-0 bg-transparent p-0 text-app-muted hover:underline">
                        Cancel
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmRemove(m.user_id)}
                      disabled={busy}
                      className="border-0 bg-transparent p-0 text-sm text-app-muted hover:text-red-500 hover:underline"
                    >
                      Remove from account
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
