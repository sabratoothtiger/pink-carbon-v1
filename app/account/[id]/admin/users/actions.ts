"use server";

import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export interface InviteResult {
  ok: boolean;
  message: string;
}

/**
 * Invites someone by email and adds them to the account. New people get an invite email
 * to set a password; people who already have a login are just added.
 */
export async function inviteMember(
  accountId: number,
  email: string,
  role: "admin" | "staff",
  firstName?: string
): Promise<InviteResult> {
  const cleanEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return { ok: false, message: "Enter a valid email address." };
  if (role !== "admin" && role !== "staff") return { ok: false, message: "Invalid role." };

  // The caller must be an admin of this account.
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: "Not signed in." };
  const { data: me } = await supabase
    .from("account_users")
    .select("role")
    .eq("account_id", accountId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (me?.role !== "admin") return { ok: false, message: "Only account admins can invite people." };

  const admin = createAdminClient();
  if (!admin) {
    return { ok: false, message: "Invitations aren't set up yet: SUPABASE_SERVICE_ROLE_KEY is missing on the server." };
  }

  // Shown in the invite email ("join <account name>").
  const { data: account } = await supabase.from("accounts").select("display_name").eq("id", accountId).maybeSingle();

  const origin = (await headers()).get("origin") ?? process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const name = firstName?.trim();

  let userId: string | null = null;
  let existing = false;

  const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(cleanEmail, {
    redirectTo: `${origin}/auth/confirm?next=/reset-password`,
    data: { ...(name ? { first_name: name } : {}), invited_to: account?.display_name ?? "" },
  });

  if (inviteError) {
    const alreadyRegistered =
      (inviteError as any).code === "email_exists" || /already (been )?registered/i.test(inviteError.message);
    if (!alreadyRegistered) {
      console.error("inviteUserByEmail failed:", inviteError);
      return { ok: false, message: inviteError.message };
    }
    const { data: foundId, error: lookupError } = await admin.rpc("get_user_id_by_email", { p_email: cleanEmail });
    if (lookupError || !foundId) return { ok: false, message: "Couldn't find that user." };
    userId = foundId as string;
    existing = true;
  } else {
    userId = invited.user.id;
  }

  const { data: already } = await admin
    .from("account_users")
    .select("user_id")
    .eq("account_id", accountId)
    .eq("user_id", userId)
    .maybeSingle();
  if (already) return { ok: false, message: "That person is already in this account." };

  const { error: insertError } = await admin
    .from("account_users")
    .insert({ account_id: accountId, user_id: userId, role });
  if (insertError) {
    console.error("account_users insert failed:", insertError);
    return { ok: false, message: "Couldn't add them to the account." };
  }

  return {
    ok: true,
    message: existing
      ? `${cleanEmail} already had a login and now has access.`
      : `Invitation sent to ${cleanEmail}.`,
  };
}
