import type { Metadata } from "next";
import { AdminMediaLibraryClient } from "@/components/admin/AdminMediaLibraryClient";
import { getDb } from "@/db";
import {
  parseAdminMediaMimeFilter,
  parseAdminMediaSort,
  parseAdminMediaUsageFilter,
  queryAdminMediaLibrary,
} from "@/lib/admin/media";
import { requireAdmin } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Media Library",
};

export default async function AdminMediaPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    usage?: string;
    mimeType?: string;
    sort?: string;
    page?: string;
  }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const q = params.q?.trim() ?? "";
  const usage = parseAdminMediaUsageFilter(params.usage);
  const mimeType = parseAdminMediaMimeFilter(params.mimeType);
  const sort = parseAdminMediaSort(params.sort);
  const parsedPage = Number.parseInt(params.page ?? "1", 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const db = await getDb();
  const initialData = await queryAdminMediaLibrary(db, {
    q: q || undefined,
    usage,
    mimeType,
    sort,
    page,
    pageSize: 12,
  });

  return (
    <AdminMediaLibraryClient
      initialData={initialData}
      initialFilters={{
        q,
        usage,
        mimeType,
        sort,
        page: initialData.page,
      }}
    />
  );
}
