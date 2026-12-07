import { createClient } from "@/lib/supabase/server";
import UsersPage, { type Member } from "@/components/admin/users-page";

interface AdminUsersPageProps {
  params: Promise<{ id: string }>;
}

// Access and role are enforced by the admin layout (and again inside the database functions).
export default async function AdminUsers({ params }: AdminUsersPageProps) {
  const { id: accountId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data, error } = await supabase.rpc("get_account_members", { p_account_id: Number(accountId) });
  if (error) console.error("get_account_members failed:", error);

  return (
    <UsersPage
      accountId={Number(accountId)}
      currentUserId={user?.id ?? ""}
      members={(data ?? []) as Member[]}
      loadFailed={!!error}
    />
  );
}
