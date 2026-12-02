import { getDb } from "@/db";
import {
  adminJson,
  handleAdminApiError,
  requireAdminApi,
} from "@/lib/admin/api-response";
import {
  createServerMediaStorage,
  deleteMediaAssetIfUnreferenced,
} from "@/lib/admin/media";

export const dynamic = "force-dynamic";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdminApi(request);
    const { id } = await context.params;
    const db = await getDb();

    let storage = null;
    try {
      storage = await createServerMediaStorage();
    } catch {
      storage = null;
    }

    const result = await deleteMediaAssetIfUnreferenced(db, id, storage);
    if (!result.deleted) {
      if (result.reason === "not_found") {
        return adminJson(
          { error: "Media asset not found.", code: "NOT_FOUND" },
          404,
        );
      }
      return adminJson(
        {
          error: "Media asset is still referenced by catalog or site records.",
          code: "CONFLICT",
        },
        409,
      );
    }

    return adminJson({ deleted: true }, 200);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
