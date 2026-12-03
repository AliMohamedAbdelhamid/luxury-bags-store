import { getDb } from "@/db";
import {
  adminJson,
  handleAdminApiError,
  requireAdminApi,
} from "@/lib/admin/api-response";
import {
  parseAdminInventoryProductScope,
  parseAdminInventorySort,
  parseAdminInventorySourceFilter,
  parseAdminInventoryStatusFilter,
  queryAdminInventoryList,
} from "@/lib/admin/inventory";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireAdminApi(request);
    const { searchParams } = new URL(request.url);
    const page = Number.parseInt(searchParams.get("page") ?? "1", 10);
    const pageSize = Number.parseInt(searchParams.get("pageSize") ?? "12", 10);

    const db = await getDb();
    const result = await queryAdminInventoryList(db, {
      q: searchParams.get("q") ?? undefined,
      availability: parseAdminInventoryStatusFilter(
        searchParams.get("availability"),
      ),
      sourceOfTruth: parseAdminInventorySourceFilter(
        searchParams.get("sourceOfTruth"),
      ),
      productScope: parseAdminInventoryProductScope(
        searchParams.get("productScope"),
      ),
      sort: parseAdminInventorySort(searchParams.get("sort")),
      page: Number.isFinite(page) ? page : 1,
      pageSize: Number.isFinite(pageSize) ? pageSize : 12,
    });

    return adminJson(result, 200);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
