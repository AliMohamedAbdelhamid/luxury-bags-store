import { getDb } from "@/db";
import {
  adminJson,
  handleAdminApiError,
  requireAdminApi,
} from "@/lib/admin/api-response";
import {
  createAdminCollection,
  parseAdminCollectionMembershipFilter,
  parseAdminCollectionSort,
  parseAdminCollectionStateFilter,
  queryAdminCollectionsList,
} from "@/lib/admin/collections";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await requireAdminApi(request);
    const { searchParams } = new URL(request.url);
    const page = Number.parseInt(searchParams.get("page") ?? "1", 10);
    const pageSize = Number.parseInt(searchParams.get("pageSize") ?? "12", 10);

    const db = await getDb();
    const result = await queryAdminCollectionsList(db, {
      q: searchParams.get("q") ?? undefined,
      state: parseAdminCollectionStateFilter(searchParams.get("state")),
      membership: parseAdminCollectionMembershipFilter(
        searchParams.get("membership"),
      ),
      sort: parseAdminCollectionSort(searchParams.get("sort")),
      page: Number.isFinite(page) ? page : 1,
      pageSize: Number.isFinite(pageSize) ? pageSize : 12,
    });

    return adminJson(result, 200);
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    await requireAdminApi(request);
    const body = await request.json().catch(() => null);
    const db = await getDb();
    const collection = await createAdminCollection(db, body);
    return adminJson({ collection }, 201);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
