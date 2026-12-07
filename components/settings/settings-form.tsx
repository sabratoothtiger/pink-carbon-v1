"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { buttonVariants } from "@/components/ui/button";

// Add new personal settings as further sections/fields in this card.
export default function SettingsForm({ email, firstName }: { email: string; firstName: string }) {
  const router = useRouter();
  const [name, setName] = useState(firstName);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const dirty = name.trim() !== firstName && name.trim() !== "";

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    const supabase = createClient();
    const first_name = name.trim();
    const { data: { user } } = await supabase.auth.getUser();
    // The profile is the source of truth; auth metadata is kept in sync for the sidebar.
    const { error } = user
      ? await supabase.from("profiles").upsert({ id: user.id, first_name, updated_at: new Date().toISOString() })
      : { error: { message: "Not signed in" } };
    if (!error) await supabase.auth.updateUser({ data: { first_name } });
    setSaving(false);
    if (error) {
      setMessage({ ok: false, text: error.message });
      return;
    }
    setMessage({ ok: true, text: "Saved." });
    router.refresh();
  };

  return (
    <form onSubmit={save} className="app-card overflow-hidden">
      <div className="border-b border-app-border px-6 py-4">
        <h2 className="m-0 text-base font-semibold text-app-text">Profile</h2>
      </div>
      <div className="grid gap-6 px-6 py-6">
        <div className="grid gap-2">
          <label htmlFor="first-name" className="text-sm font-medium text-app-text">
            Name
          </label>
          <input
            id="first-name"
            className="p-inputtext p-component block h-11 w-full !px-4"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="given-name"
            maxLength={80}
          />
        </div>
        <div className="grid gap-2">
          <label htmlFor="email" className="text-sm font-medium text-app-text">
            Email
          </label>
          <input id="email" className="p-inputtext p-component block h-11 w-full !px-4 opacity-70" value={email} disabled readOnly />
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
