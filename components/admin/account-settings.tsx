"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { buttonVariants } from "@/components/ui/button";

export default function AccountSettings({ accountId, displayName }: { accountId: number; displayName: string }) {
  const router = useRouter();
  const [saved, setSaved] = useState(displayName);
  const [name, setName] = useState(displayName);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const trimmed = name.trim();
  const dirty = trimmed !== "" && trimmed !== saved;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    const { error } = await createClient().rpc("update_account_display_name", {
      p_account_id: accountId,
      p_name: trimmed,
    });
    setSaving(false);
    if (error) {
      setMessage({ ok: false, text: error.message });
      return;
    }
    setSaved(trimmed);
    setName(trimmed);
    setMessage({ ok: true, text: "Saved." });
    router.refresh(); // updates the account name in the header
  };

  return (
    <form onSubmit={save} className="app-card overflow-hidden">
      <div className="border-b border-app-border px-6 py-4">
        <h2 className="m-0 text-base font-semibold text-app-text">Account</h2>
      </div>
      <div className="grid gap-2 px-6 py-6">
        <label htmlFor="org-name" className="text-sm font-medium text-app-text">
          Account name
        </label>
        <input
          id="org-name"
          className="p-inputtext p-component block h-11 w-full !px-4"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setMessage(null);
          }}
          maxLength={100}
          required
        />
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
