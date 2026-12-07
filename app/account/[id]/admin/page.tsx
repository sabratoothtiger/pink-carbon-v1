import { redirect } from "next/navigation";

interface AdminPageProps {
  params: Promise<{ id: string }>;
}

// Settings is the landing tab; the layout supplies the tab bar.
export default async function AdminPage({ params }: AdminPageProps) {
  const { id: accountId } = await params;
  return redirect(`/account/${accountId}/admin/settings`);
}
