import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { mediaAssets } from "@/db/schema";
import {
  adminJson,
  handleAdminApiError,
  requireAdminApi,
} from "@/lib/admin/api-response";
import {
  createServerMediaStorage,
  deleteMediaAssetStrict,
  inspectMediaAssetReferences,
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

    const existing = await db
      .select({ id: mediaAssets.id, provider: mediaAssets.provider })
      .from(mediaAssets)
      .where(eq(mediaAssets.id, id))
      .get();

    if (!existing) {
      return adminJson(
        { error: "Media asset not found.", code: "NOT_FOUND" },
        404,
      );
    }

    const references = await inspectMediaAssetReferences(db, id);
    if (references && references.totalCount > 0) {
      return adminJson(
        {
          error:
            "Cannot delete media asset while it is still referenced on the storefront or catalog.",
          code: "MEDIA_IN_USE",
          references,
        },
        409,
      );
    }

    const storage =
      existing.provider === "imagekit"
        ? await createServerMediaStorage()
        : null;

    const result = await deleteMediaAssetStrict(db, id, storage);
    if (!result.deleted) {
      if (result.reason === "not_found") {
        return adminJson(
          { error: "Media asset not found.", code: "NOT_FOUND" },
          404,
        );
      }
      return adminJson(
        {
          error:
            "Cannot delete media asset while it is still referenced on the storefront or catalog.",
          code: "MEDIA_IN_USE",
          references: result.references,
        },
        409,
      );
    }

    return adminJson({ deleted: true }, 200);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
