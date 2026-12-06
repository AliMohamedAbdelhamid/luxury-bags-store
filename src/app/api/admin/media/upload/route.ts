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
  normalizeAdminMediaUploadFolder,
} from "@/lib/media/storage";

export const dynamic = "force-dynamic";

/** Allows up to 64 KB of multipart headers/metadata fields beyond the 20 MB binary payload. */
export const MAX_UPLOAD_MULTIPART_OVERHEAD_BYTES = 64 * 1024;
export const MAX_UPLOAD_REQUEST_BYTES =
  ADMIN_PRODUCT_MAX_UPLOAD_BYTES + MAX_UPLOAD_MULTIPART_OVERHEAD_BYTES;
const STRICT_NON_NEGATIVE_INT_PATTERN = /^\d+$/;

function assertValidPreParseUploadRequest(request: Request): string {
  const rawContentType = request.headers.get("content-type")?.trim() ?? "";
  if (!rawContentType.toLowerCase().startsWith("multipart/form-data")) {
    throw new MediaStorageError(
      "VALIDATION_ERROR",
      "Upload must be submitted as multipart/form-data.",
      400,
    );
  }

  const rawContentLength = request.headers.get("content-length");
  if (rawContentLength !== null) {
    const trimmedLength = rawContentLength.trim();
    if (!STRICT_NON_NEGATIVE_INT_PATTERN.test(trimmedLength)) {
      throw new MediaStorageError(
        "VALIDATION_ERROR",
        "Invalid Content-Length header on upload request.",
        400,
      );
    }
    const contentLength = Number.parseInt(trimmedLength, 10);
    if (!Number.isSafeInteger(contentLength) || contentLength < 0) {
      throw new MediaStorageError(
        "VALIDATION_ERROR",
        "Invalid Content-Length header on upload request.",
        400,
      );
    }
    if (contentLength === 0) {
      throw new MediaStorageError(
        "VALIDATION_ERROR",
        "Uploaded image request body is empty.",
        400,
      );
    }
    if (contentLength > MAX_UPLOAD_REQUEST_BYTES) {
      throw new MediaStorageError(
        "VALIDATION_ERROR",
        `Upload request exceeds the ${ADMIN_MAX_UPLOAD_MB} MB maximum upload size limit.`,
        413,
      );
    }
  }

  return rawContentType;
}

/**
 * Parses `multipart/form-data` through a single-pass byte-counting stream so missing or
 * understated `Content-Length` headers cannot cause unbounded request buffering.
 */
async function parseBoundedMultipartFormData(
  request: Request,
  rawContentType: string,
): Promise<FormData> {
  if (!request.body) {
    throw new MediaStorageError(
      "VALIDATION_ERROR",
      "Uploaded image request body is empty.",
      400,
    );
  }

  const reader = request.body.getReader();
  let totalBytes = 0;
  let limitExceeded = false;

  const boundedStream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { done, value } = await reader.read();
      if (done) {
        controller.close();
        return;
      }
      if (value) {
        totalBytes += value.byteLength;
        if (totalBytes > MAX_UPLOAD_REQUEST_BYTES) {
          limitExceeded = true;
          await reader.cancel("Upload request size limit exceeded").catch(() => {});
          controller.error(
            new MediaStorageError(
              "VALIDATION_ERROR",
              `Upload request exceeds the ${ADMIN_MAX_UPLOAD_MB} MB maximum upload size limit.`,
              413,
            ),
          );
          return;
        }
        controller.enqueue(value);
      }
    },
    async cancel(reason) {
      await reader.cancel(reason).catch(() => {});
    },
  });

  const boundedRequest = new Request(request.url, {
    method: "POST",
    headers: { "content-type": rawContentType },
    body: boundedStream,
    duplex: "half",
  } as RequestInit);

  let formData: FormData | null = null;
  try {
    formData = await boundedRequest.formData();
  } catch {
    if (limitExceeded) {
      throw new MediaStorageError(
        "VALIDATION_ERROR",
        `Upload request exceeds the ${ADMIN_MAX_UPLOAD_MB} MB maximum upload size limit.`,
        413,
      );
    }
    throw new MediaStorageError(
      "VALIDATION_ERROR",
      "Upload must be submitted as multipart/form-data.",
      400,
    );
  }

  if (limitExceeded) {
    throw new MediaStorageError(
      "VALIDATION_ERROR",
      `Upload request exceeds the ${ADMIN_MAX_UPLOAD_MB} MB maximum upload size limit.`,
      413,
    );
  }

  return formData;
}

export async function POST(request: Request) {
  try {
    await requireAdminApi(request);
    const rawContentType = assertValidPreParseUploadRequest(request);
    const formData = await parseBoundedMultipartFormData(request, rawContentType);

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
    const folder = normalizeAdminMediaUploadFolder(formData.get("folder"));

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
