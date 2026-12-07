import { createClient } from "@/lib/supabase/client";

/** Per-user preferences stored in profiles.settings (jsonb). Add keys here as settings grow. */
export interface UserSettings {
  theme?: "dark" | "light";
}

export async function fetchUserSettings(): Promise<UserSettings | null> {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase.from("profiles").select("settings").eq("id", user.id).maybeSingle();
  if (error) return null;
  return (data?.settings as UserSettings) ?? {};
}

/** Merges `patch` into the signed-in user's saved settings. Failures are non-fatal (preference just won't sync). */
export async function saveUserSettings(patch: UserSettings): Promise<void> {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const current = (await fetchUserSettings()) ?? {};
  await supabase
    .from("profiles")
    .upsert({ id: user.id, settings: { ...current, ...patch }, updated_at: new Date().toISOString() });
}
