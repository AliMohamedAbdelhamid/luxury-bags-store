import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminCollectionForm } from "@/components/admin/AdminCollectionForm";
import { getDb } from "@/db";
import {
  queryAdminCollectionDetail,
  queryAdminCollectionFormMeta,
} from "@/lib/admin/collections";
import { requireAdmin } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Edit Collection",
};

export default async function AdminEditCollectionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string }>;
}) {
  await requireAdmin();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const db = await getDb();
  const [meta, collection] = await Promise.all([
    queryAdminCollectionFormMeta(db),
    queryAdminCollectionDetail(db, id),
  ]);

  if (!collection) {
    notFound();
  }

  return (
    <AdminCollectionForm
      mode="edit"
      products={meta.products}
      initialCollection={collection}
      createdBanner={query.created === "1"}
    />
  );
}
