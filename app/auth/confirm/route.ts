import { createClient } from "@/lib/supabase/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

// Email links (invites, recovery) point here with ?token_hash=...&type=...&next=/path.
// Verifying sets the session cookie server-side, then we continue to `next`.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const next = url.searchParams.get("next") ?? "/account";
  // Only allow same-site paths.
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/account";

  if (tokenHash && type) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return NextResponse.redirect(`${url.origin}${safeNext}`);
  }

  return NextResponse.redirect(`${url.origin}/sign-in?error=${encodeURIComponent("That link is invalid or has expired.")}`);
}
