import type { Metadata } from "next";
import { AdminCollectionForm } from "@/components/admin/AdminCollectionForm";
import { getDb } from "@/db";
import { queryAdminCollectionFormMeta } from "@/lib/admin/collections";
import { requireAdmin } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "New Collection",
};

export default async function AdminNewCollectionPage() {
  await requireAdmin();
  const db = await getDb();
  const meta = await queryAdminCollectionFormMeta(db);

  return <AdminCollectionForm mode="create" products={meta.products} />;
}
