import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminProductForm } from "@/components/admin/AdminProductForm";
import { getDb } from "@/db";
import {
  queryAdminProductDetail,
  queryAdminProductFormMeta,
} from "@/lib/admin/products";
import { requireAdmin } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Edit Product",
};

export default async function AdminEditProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string }>;
}) {
  await requireAdmin();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const db = await getDb();
  const [meta, product] = await Promise.all([
    queryAdminProductFormMeta(db),
    queryAdminProductDetail(db, id),
  ]);

  if (!product) {
    notFound();
  }

  return (
    <AdminProductForm
      mode="edit"
      currency={meta.currency}
      collections={meta.collections}
      initialProduct={product}
      createdBanner={query.created === "1"}
    />
  );
}
