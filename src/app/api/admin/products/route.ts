import { getDb } from "@/db";
import type { AvailabilityStatus, ProductStatus } from "@/db/schema/catalog";
import {
  adminJson,
  handleAdminApiError,
  requireAdminApi,
} from "@/lib/admin/api-response";
import {
  createAdminProduct,
  parseAdminProductSort,
  queryAdminProductsList,
} from "@/lib/admin/products";

export const dynamic = "force-dynamic";

function parseStatusFilter(raw: string | null): ProductStatus | "all" {
  if (raw === "draft" || raw === "published" || raw === "archived") {
    return raw;
  }
  return "all";
}

function parseAvailabilityFilter(raw: string | null): AvailabilityStatus | "all" {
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

export async function GET(request: Request) {
  try {
    await requireAdminApi(request);
    const { searchParams } = new URL(request.url);
    const page = Number.parseInt(searchParams.get("page") ?? "1", 10);
    const pageSize = Number.parseInt(searchParams.get("pageSize") ?? "12", 10);

    const db = await getDb();
    const result = await queryAdminProductsList(db, {
      q: searchParams.get("q") ?? undefined,
      status: parseStatusFilter(searchParams.get("status")),
      availability: parseAvailabilityFilter(searchParams.get("availability")),
      collectionId: searchParams.get("collectionId") ?? "all",
      sort: parseAdminProductSort(searchParams.get("sort")),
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
    const product = await createAdminProduct(db, body);
    return adminJson({ product }, 201);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
