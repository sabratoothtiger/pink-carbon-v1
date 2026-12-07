import AuthenticatedShell from "@/components/navigation_shell/authenticated-shell";
import SettingsForm from "@/components/settings/settings-form";
import { createClient } from "@/lib/supabase/server";

interface SettingsPageProps {
  params: Promise<{ id: string }>;
}

export default async function SettingsPage({ params }: SettingsPageProps) {
  const { id: accountId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <AuthenticatedShell accountId={accountId} requireAccountAccess={true}>
      <div className="mx-auto max-w-2xl">
        <h1 className="mb-6 mt-0 text-2xl font-semibold text-app-text">Your settings</h1>
        <SettingsForm
          email={user?.email ?? ""}
          firstName={user?.user_metadata?.first_name ?? ""}
        />
      </div>
    </AuthenticatedShell>
  );
}
