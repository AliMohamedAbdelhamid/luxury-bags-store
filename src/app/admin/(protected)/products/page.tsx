import type { Metadata } from "next";
import { AdminProductsListClient } from "@/components/admin/AdminProductsListClient";
import { getDb } from "@/db";
import type { AvailabilityStatus, ProductStatus } from "@/db/schema/catalog";
import {
  parseAdminProductSort,
  queryAdminProductsList,
} from "@/lib/admin/products";
import { requireAdmin } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Products",
};

function parseStatusParam(raw: string | undefined): ProductStatus | "all" {
  if (raw === "draft" || raw === "published" || raw === "archived") {
    return raw;
  }
  return "all";
}

function parseAvailabilityParam(
  raw: string | undefined,
): AvailabilityStatus | "all" {
  if (
    raw === "in_stock" ||
    raw === "low_stock" ||
    raw === "made_to_order" ||
    raw === "out_of_stock"
  ) {
    return raw;
  }
  return "all";
}

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    status?: string;
    availability?: string;
    collectionId?: string;
    sort?: string;
    page?: string;
  }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const q = params.q?.trim() ?? "";
  const status = parseStatusParam(params.status);
  const availability = parseAvailabilityParam(params.availability);
  const collectionId = params.collectionId?.trim() || "all";
  const sort = parseAdminProductSort(params.sort);
  const parsedPage = Number.parseInt(params.page ?? "1", 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const db = await getDb();
  const initialData = await queryAdminProductsList(db, {
    q: q || undefined,
    status,
    availability,
    collectionId,
    sort,
    page,
    pageSize: 12,
  });

  return (
    <AdminProductsListClient
      initialData={initialData}
      initialFilters={{
        q,
        status,
        availability,
        collectionId,
        sort,
        page: initialData.page,
      }}
    />
  );
}
