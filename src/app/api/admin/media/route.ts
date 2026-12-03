import { getDb } from "@/db";
import {
  adminJson,
  handleAdminApiError,
  requireAdminApi,
} from "@/lib/admin/api-response";
import {
  parseAdminMediaMimeFilter,
  parseAdminMediaSort,
  parseAdminMediaUsageFilter,
  queryAdminMediaLibrary,
} from "@/lib/admin/media";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireAdminApi(request);
    const { searchParams } = new URL(request.url);
    const page = Number.parseInt(searchParams.get("page") ?? "1", 10);
    const pageSize = Number.parseInt(searchParams.get("pageSize") ?? "12", 10);

    const db = await getDb();
    const result = await queryAdminMediaLibrary(db, {
      q: searchParams.get("q") ?? undefined,
      usage: parseAdminMediaUsageFilter(searchParams.get("usage")),
      mimeType: parseAdminMediaMimeFilter(searchParams.get("mimeType")),
      sort: parseAdminMediaSort(searchParams.get("sort")),
      page: Number.isFinite(page) ? page : 1,
      pageSize: Number.isFinite(pageSize) ? pageSize : 12,
    });

    return adminJson(result, 200);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
