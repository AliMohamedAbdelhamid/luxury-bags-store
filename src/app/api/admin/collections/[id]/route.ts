import { getDb } from "@/db";
import {
  adminJson,
  handleAdminApiError,
  requireAdminApi,
} from "@/lib/admin/api-response";
import {
  AdminCollectionServiceError,
  queryAdminCollectionDetail,
  updateAdminCollection,
} from "@/lib/admin/collections";
import { createServerMediaStorage } from "@/lib/admin/media";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdminApi(request);
    const { id } = await context.params;
    const db = await getDb();
    const collection = await queryAdminCollectionDetail(db, id);
    if (!collection) {
      throw new AdminCollectionServiceError(
        "NOT_FOUND",
        "Collection not found.",
        404,
      );
    }
    return adminJson({ collection }, 200);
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

    const collection = await updateAdminCollection(db, id, body, storage);
    return adminJson({ collection }, 200);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
