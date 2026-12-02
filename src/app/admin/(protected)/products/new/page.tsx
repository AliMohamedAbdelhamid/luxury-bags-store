import type { Metadata } from "next";
import { AdminProductForm } from "@/components/admin/AdminProductForm";
import { getDb } from "@/db";
import { queryAdminProductFormMeta } from "@/lib/admin/products";
import { requireAdmin } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "New Product",
};

export default async function AdminNewProductPage() {
  await requireAdmin();
  const db = await getDb();
  const meta = await queryAdminProductFormMeta(db);

  return (
    <AdminProductForm
      mode="create"
      currency={meta.currency}
      collections={meta.collections}
    />
  );
}
