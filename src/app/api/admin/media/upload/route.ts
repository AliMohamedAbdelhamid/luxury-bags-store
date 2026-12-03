import { getDb } from "@/db";
import {
  adminJson,
  handleAdminApiError,
  requireAdminApi,
} from "@/lib/admin/api-response";
import {
  ADMIN_PRODUCT_MAX_UPLOAD_BYTES,
  createServerMediaStorage,
  uploadProductMediaAsset,
} from "@/lib/admin/media";
import {
  ADMIN_MAX_UPLOAD_MB,
  MediaStorageError,
} from "@/lib/media/storage";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    await requireAdminApi(request);

    const formData = await request.formData().catch(() => null);
    if (!formData) {
      throw new MediaStorageError(
        "VALIDATION_ERROR",
        "Upload must be submitted as multipart/form-data.",
        400,
      );
    }

    const fileEntry = formData.get("file");
    if (!(fileEntry instanceof File)) {
      throw new MediaStorageError(
        "VALIDATION_ERROR",
        "Image file field 'file' is required.",
        400,
      );
    }

    if (fileEntry.size <= 0) {
      throw new MediaStorageError(
        "VALIDATION_ERROR",
        "Uploaded image file is empty.",
        400,
      );
    }

    if (fileEntry.size > ADMIN_PRODUCT_MAX_UPLOAD_BYTES) {
      throw new MediaStorageError(
        "VALIDATION_ERROR",
        `Image exceeds the ${ADMIN_MAX_UPLOAD_MB} MB maximum upload size limit.`,
        400,
      );
    }

    const altEnRaw = formData.get("altEn");
    const altArRaw = formData.get("altAr");
    const folderRaw = formData.get("folder");
    const folder =
      folderRaw === "collections"
        ? "collections"
        : folderRaw === "library"
          ? "library"
          : "products";

    const storage = await createServerMediaStorage();
    const db = await getDb();

    const mediaAsset = await uploadProductMediaAsset(db, storage, {
      file: fileEntry,
      fileName: fileEntry.name || "product-image",
      mimeType: fileEntry.type || "",
      altEn: typeof altEnRaw === "string" ? altEnRaw : null,
      altAr: typeof altArRaw === "string" ? altArRaw : null,
      folder,
    });

    return adminJson({ mediaAsset }, 201);
  } catch (error) {
    return handleAdminApiError(error);
  }
}
