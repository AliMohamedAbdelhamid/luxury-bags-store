import { getDb } from "@/db";
import type { ProductStatus } from "@/db/schema/catalog";
import {
  adminJson,
  handleAdminApiError,
  requireAdminApi,
} from "@/lib/admin/api-response";
import {
  AdminProductServiceError,
  updateAdminProductStatus,
} from "@/lib/admin/products";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdminApi(request);
    const { id } = await context.params;
    const body = (await request.json().catch(() => null)) as {
      status?: ProductStatus;
    } | null;

    if (!body?.status) {
      throw new AdminProductServiceError(
        "VALIDATION_ERROR",
        "Target status is required.",
        400,
      );
    }

    const db = await getDb();
    const product = await updateAdminProductStatus(db, id, body.status);
    return adminJson({ product }, 200);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
