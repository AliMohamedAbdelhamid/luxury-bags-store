import type { Metadata } from "next";
import { AdminCollectionsListClient } from "@/components/admin/AdminCollectionsListClient";
import { getDb } from "@/db";
import {
  parseAdminCollectionMembershipFilter,
  parseAdminCollectionSort,
  parseAdminCollectionStateFilter,
  queryAdminCollectionsList,
} from "@/lib/admin/collections";
import { requireAdmin } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Collections",
};

export default async function AdminCollectionsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    state?: string;
    membership?: string;
    sort?: string;
    page?: string;
  }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const q = params.q?.trim() ?? "";
  const state = parseAdminCollectionStateFilter(params.state);
  const membership = parseAdminCollectionMembershipFilter(params.membership);
  const sort = parseAdminCollectionSort(params.sort);
  const parsedPage = Number.parseInt(params.page ?? "1", 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const db = await getDb();
  const initialData = await queryAdminCollectionsList(db, {
    q: q || undefined,
    state,
    membership,
    sort,
    page,
    pageSize: 12,
  });

  return (
    <AdminCollectionsListClient
      initialData={initialData}
      initialFilters={{
        q,
        state,
        membership,
        sort,
        page: initialData.page,
      }}
    />
  );
}
