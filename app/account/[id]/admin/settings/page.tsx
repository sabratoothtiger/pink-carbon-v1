import { createClient } from "@/lib/supabase/server";
import AccountSettings from "@/components/admin/account-settings";
import DashboardSettings from "@/components/admin/dashboard-settings";
import StatusSettings, { type StatusRow } from "@/components/admin/status-settings";
import { DEFAULT_DASHBOARD_SETTINGS, type DashboardSettings as DashboardSettingsValue } from "@/lib/supabase/types";
import type { StatusOverrides } from "@/lib/supabase/fetch-data";

interface AdminSettingsPageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminSettingsPage({ params }: AdminSettingsPageProps) {
  const { id: accountId } = await params;
  const supabase = await createClient();

  const [{ data: statuses }, { data: account }] = await Promise.all([
    supabase
      .from("statuses")
      .select("id, name_internal, name_external, description_external, severity_color, sort_order")
      .order("sort_order", { ascending: true })
      .order("id", { ascending: true }),
    supabase.from("accounts").select("display_name, status_overrides, dashboard_settings").eq("id", accountId).maybeSingle(),
  ]);

  return (
    <div>
      <h1 className="mb-1 mt-0 text-2xl font-semibold text-app-text">Settings</h1>
      <p className="mb-6 mt-0 text-sm text-app-muted">Configure how this account works.</p>
      <div className="grid gap-6">
      <AccountSettings accountId={Number(accountId)} displayName={account?.display_name ?? ""} />
      <DashboardSettings
        accountId={Number(accountId)}
        initial={{ ...DEFAULT_DASHBOARD_SETTINGS, ...((account?.dashboard_settings ?? {}) as Partial<DashboardSettingsValue>) }}
      />
      <StatusSettings
        accountId={Number(accountId)}
        statuses={(statuses ?? []) as StatusRow[]}
        initialOverrides={(account?.status_overrides ?? {}) as StatusOverrides}
      />
      </div>
    </div>
  );
}
