import type { Metadata } from "next";
import { AdminInventoryClient } from "@/components/admin/AdminInventoryClient";
import { getDb } from "@/db";
import {
  parseAdminInventoryProductScope,
  parseAdminInventorySort,
  parseAdminInventorySourceFilter,
  parseAdminInventoryStatusFilter,
  queryAdminInventoryList,
} from "@/lib/admin/inventory";
import { requireAdmin } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Inventory",
};

export default async function AdminInventoryPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    availability?: string;
    sourceOfTruth?: string;
    productScope?: string;
    sort?: string;
    page?: string;
  }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const q = params.q?.trim() ?? "";
  const availability = parseAdminInventoryStatusFilter(params.availability);
  const sourceOfTruth = parseAdminInventorySourceFilter(params.sourceOfTruth);
  const productScope = parseAdminInventoryProductScope(params.productScope);
  const sort = parseAdminInventorySort(params.sort);
  const parsedPage = Number.parseInt(params.page ?? "1", 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const db = await getDb();
  const initialData = await queryAdminInventoryList(db, {
    q: q || undefined,
    availability,
    sourceOfTruth,
    productScope,
    sort,
    page,
    pageSize: 12,
  });

  return (
    <AdminInventoryClient
      initialData={initialData}
      initialFilters={{
        q,
        availability,
        sourceOfTruth,
        productScope,
        sort,
        page: initialData.page,
      }}
    />
  );
}
