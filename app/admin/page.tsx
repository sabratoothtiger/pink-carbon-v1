import Shell from "@/components/navigation_shell/shell";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { Button } from "primereact/button";
import Link from "next/link";
import AuthenticatedShell from "@/components/navigation_shell/authenticated-shell";

export default async function GlobalAdminPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return redirect("/sign-in");
  }

  // Get all accounts for the user
  const { data: accountUsersData, error: accountUsersError } = await supabase
    .from('account_users')
    .select('account_id, role')
    .eq('user_id', user.id);

  if (accountUsersError || !accountUsersData || accountUsersData.length === 0) {
    console.error('Failed to fetch account data:', accountUsersError);
    return redirect("/account");
  }

  // Get account details
  const accountIds = accountUsersData.map(au => au.account_id);
  const roleByAccountId = new Map(accountUsersData.map(au => [au.account_id, au.role]));
  const { data: accountsData, error: accountsError } = await supabase
    .from('accounts')
    .select('id, display_name, created_at')
    .in('id', accountIds);

  function AdminContent() {
    return (
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-app-text mb-2">
            Global Administration
          </h1>
          <p className="text-app-muted">
            Manage settings across all your accounts
          </p>
        </div>

        {/* Global Admin Options */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
          {/* User Profile */}
          <div className="app-card p-6">
            <div className="flex items-center gap-3 mb-4">
              <i className="pi pi-user text-app-accent text-2xl" />
              <h3 className="text-lg font-semibold text-app-text">Profile</h3>
            </div>
            <p className="text-app-muted text-sm mb-4">
              Manage your personal account settings and preferences.
            </p>
            <Button 
              label="Manage Profile" 
              icon="pi pi-arrow-right" 
              iconPos="right"
              className="p-button-sm w-full"
              disabled
            />
          </div>

          {/* Security */}
          <div className="app-card p-6">
            <div className="flex items-center gap-3 mb-4">
              <i className="pi pi-shield text-app-accent text-2xl" />
              <h3 className="text-lg font-semibold text-app-text">Security</h3>
            </div>
            <p className="text-app-muted text-sm mb-4">
              Manage passwords, two-factor authentication, and security settings.
            </p>
            <Button 
              label="Security Settings" 
              icon="pi pi-arrow-right" 
              iconPos="right"
              className="p-button-sm w-full"
              disabled
            />
          </div>

          {/* Notifications */}
          <div className="app-card p-6">
            <div className="flex items-center gap-3 mb-4">
              <i className="pi pi-bell text-app-accent text-2xl" />
              <h3 className="text-lg font-semibold text-app-text">Notifications</h3>
            </div>
            <p className="text-app-muted text-sm mb-4">
              Configure notification preferences across all accounts.
            </p>
            <Button 
              label="Notification Settings" 
              icon="pi pi-arrow-right" 
              iconPos="right"
              className="p-button-sm w-full"
              disabled
            />
          </div>
        </div>

        {/* Accounts */}
        <div className="app-card p-6">
          <h2 className="text-xl font-semibold text-app-text mb-4 flex items-center gap-2">
            <i className="pi pi-building text-app-accent" />
            Account Administration
          </h2>
          <p className="text-app-muted mb-6">
            Quick access to admin settings for each account you have access to.
          </p>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {accountsData?.map((account) => (
              <div key={account.id} className="bg-app-inset border border-app-border rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-app-text">{account.display_name}</h3>
                  <i className="pi pi-building text-app-accent" />
                </div>
                <div className="text-xs text-app-muted mb-3">
                  Created {new Date(account.created_at).toLocaleDateString()}
                </div>
                <div className="flex gap-2">
                  <Link href={`/account/${account.id}/workqueue`} className="flex-1">
                    <Button
                      label="Workqueue"
                      icon="pi pi-list"
                      className="p-button-sm w-full p-button-secondary"
                    />
                  </Link>
                  {roleByAccountId.get(account.id) === 'admin' && (
                    <Link href={`/account/${account.id}/admin`} className="flex-1">
                      <Button
                        label="Admin"
                        icon="pi pi-cog"
                        className="p-button-sm w-full"
                      />
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <AuthenticatedShell>
      <AdminContent />
    </AuthenticatedShell>
  );
}