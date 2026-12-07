import { createClient } from "@/lib/supabase/server";
import WidgetInstructions from "@/components/admin/widget-instructions";

interface AdminWidgetPageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminWidgetPage({ params }: AdminWidgetPageProps) {
  const { id: accountId } = await params;
  const supabase = await createClient();

  // Access and role are already enforced by the admin layout.
  const { data: account } = await supabase.from("accounts").select("subdomain").eq("id", accountId).maybeSingle();

  return (
    <div>
      <h1 className="mb-1 mt-0 text-2xl font-semibold text-app-text">Website widget</h1>
      <p className="mb-6 mt-0 text-sm text-app-muted">
        Let your clients check their return status from your own website.
      </p>
      <WidgetInstructions subdomain={account?.subdomain ?? ""} />
    </div>
  );
}
