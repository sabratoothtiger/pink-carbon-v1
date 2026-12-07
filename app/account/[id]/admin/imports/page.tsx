import ImportPage from "@/components/admin/import-page";

interface AdminImportPageProps {
  params: Promise<{ id: string }>;
}

// Access and role are enforced by the admin layout.
export default async function AdminImport({ params }: AdminImportPageProps) {
  const { id: accountId } = await params;
  return <ImportPage accountId={parseInt(accountId)} />;
}
