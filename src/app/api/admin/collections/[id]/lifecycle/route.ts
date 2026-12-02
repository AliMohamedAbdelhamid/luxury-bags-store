import { getDb } from "@/db";
import {
  adminJson,
  handleAdminApiError,
  requireAdminApi,
} from "@/lib/admin/api-response";
import {
  type AdminCollectionLifecycleAction,
  AdminCollectionServiceError,
  updateAdminCollectionLifecycle,
} from "@/lib/admin/collections";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdminApi(request);
    const { id } = await context.params;
    const body = (await request.json().catch(() => null)) as {
      action?: AdminCollectionLifecycleAction;
    } | null;

    if (!body?.action) {
      throw new AdminCollectionServiceError(
        "VALIDATION_ERROR",
        "Lifecycle action is required.",
        400,
      );
    }

    const db = await getDb();
    const collection = await updateAdminCollectionLifecycle(
      db,
      id,
      body.action,
    );
    return adminJson({ collection }, 200);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
