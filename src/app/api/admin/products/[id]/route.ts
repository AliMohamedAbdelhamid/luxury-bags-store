import { getDb } from "@/db";
import {
  adminJson,
  handleAdminApiError,
  requireAdminApi,
} from "@/lib/admin/api-response";
import { createServerMediaStorage } from "@/lib/admin/media";
import {
  AdminProductServiceError,
  queryAdminProductDetail,
  updateAdminProduct,
} from "@/lib/admin/products";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdminApi(request);
    const { id } = await context.params;
    const db = await getDb();
    const product = await queryAdminProductDetail(db, id);
    if (!product) {
      throw new AdminProductServiceError("NOT_FOUND", "Product not found.", 404);
    }
    return adminJson({ product }, 200);
  } catch (error) {
    return handleAdminApiError(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdminApi(request);
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const db = await getDb();

    let storage = null;
    try {
      storage = await createServerMediaStorage();
    } catch {
      storage = null;
    }

    const product = await updateAdminProduct(db, id, body, storage);
    return adminJson({ product }, 200);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
