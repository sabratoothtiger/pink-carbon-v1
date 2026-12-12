"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { buttonVariants } from "@/components/ui/button";
import type { DashboardSettings as Settings } from "@/lib/supabase/types";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const selectClass = "p-inputtext p-component h-11 !px-3";

/** A month + day picker over an "MM-DD" string. */
function MonthDay({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  const [mm, dd] = value.split("-").map(Number);
  const set = (m: number, d: number) => onChange(`${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
  return (
    <div className="grid gap-2">
      <label htmlFor={`${id}-month`} className="text-sm font-medium text-app-text">{label}</label>
      <div className="flex gap-2">
        <select id={`${id}-month`} className={selectClass} value={mm} onChange={(e) => set(Number(e.target.value), dd)}>
          {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
        </select>
        <select aria-label={`${label} day`} className={selectClass} value={dd} onChange={(e) => set(mm, Number(e.target.value))}>
          {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
      </div>
    </div>
  );
}

export default function DashboardSettings({ accountId, initial }: { accountId: number; initial: Settings }) {
  const [saved, setSaved] = useState(initial);
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const dirty = JSON.stringify(form) !== JSON.stringify(saved);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    const { error } = await createClient().rpc("update_account_dashboard_settings", {
      p_account_id: accountId,
      p_settings: form,
    });
    setSaving(false);
    if (error) {
      setMessage({ ok: false, text: error.message });
      return;
    }
    setSaved(form);
    setMessage({ ok: true, text: "Saved." });
  };

  return (
    <form onSubmit={save} className="app-card overflow-hidden">
      <div className="border-b border-app-border px-6 py-4">
        <h2 className="m-0 text-base font-semibold text-app-text">Dashboard</h2>
        <p className="mb-0 mt-1 text-sm text-app-muted">
          Filing dates the dashboard measures open returns against. A return for tax year 2025 is due in 2026.
        </p>
      </div>
      <div className="grid gap-6 px-6 py-6 sm:grid-cols-3">
        <MonthDay id="orig" label="Original filing date" value={form.original_deadline} onChange={(v) => { setForm({ ...form, original_deadline: v }); setMessage(null); }} />
        <MonthDay id="ext" label="Extended filing date" value={form.extended_deadline} onChange={(v) => { setForm({ ...form, extended_deadline: v }); setMessage(null); }} />
        <div className="grid gap-2">
          <label htmlFor="at-risk" className="text-sm font-medium text-app-text">Flag as at risk within (days)</label>
          <input
            id="at-risk"
            type="number"
            min={0}
            max={120}
            className="p-inputtext p-component h-11 w-32 !px-4"
            value={form.at_risk_days}
            onChange={(e) => { setForm({ ...form, at_risk_days: Math.max(0, Math.min(120, Number(e.target.value) || 0)) }); setMessage(null); }}
          />
        </div>
      </div>
      <div className="flex items-center justify-end gap-4 border-t border-app-border px-6 py-4">
        {message && (
          <span role="status" className={`text-sm ${message.ok ? "text-app-muted" : "text-red-500"}`}>
            {message.text}
          </span>
        )}
        <button type="submit" disabled={!dirty || saving} className={buttonVariants({ variant: "brand", size: "default" })}>
          {saving ? "Saving…" : "Save changes"}
        </button>
      </div>
    </form>
  );
}
