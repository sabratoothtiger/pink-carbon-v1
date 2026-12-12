import AuthenticatedShell from "@/components/navigation_shell/authenticated-shell";
import DashboardClient from "@/components/dashboard/dashboard-client";
import { loadDashboard } from "@/lib/dashboard-data";

interface DashboardPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ year?: string }>;
}

export default async function DashboardPage({ params, searchParams }: DashboardPageProps) {
  const { id: accountId } = await params;
  const { year } = await searchParams;
  const data = await loadDashboard(accountId, year);

  return (
    <AuthenticatedShell accountId={accountId} requireAccountAccess={true}>
      <DashboardClient data={data} />
    </AuthenticatedShell>
  );
}
