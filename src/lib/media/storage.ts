export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
] as const;

export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

/** ImageKit Forever Free maximum single-image upload allowance (25 MB). */
export const MAX_IMAGE_SIZE_BYTES = 25 * 1024 * 1024;

/** Application-level maximum single-image upload size (20 MB, within ImageKit Free 25 MB & Cloudflare 100 MB request limits). */
export const ADMIN_MAX_UPLOAD_MB = 20;
export const ADMIN_MAX_UPLOAD_BYTES = ADMIN_MAX_UPLOAD_MB * 1024 * 1024;

export const ADMIN_MEDIA_UPLOAD_FOLDERS = [
  "products",
  "collections",
  "library",
  "branding",
] as const;

export type AdminMediaUploadFolder = (typeof ADMIN_MEDIA_UPLOAD_FOLDERS)[number];

/**
 * Validates and normalizes the target upload subfolder within ImageKit.
 * Empty/omitted values default to "products"; unrecognized values fail validation cleanly.
 */
export function normalizeAdminMediaUploadFolder(
  rawFolder: unknown,
): AdminMediaUploadFolder {
  if (rawFolder === undefined || rawFolder === null) {
    return "products";
  }
  if (typeof rawFolder !== "string") {
    throw new MediaStorageError(
      "VALIDATION_ERROR",
      "Upload folder must be a string.",
      400,
    );
  }
  const normalized = rawFolder.trim().toLowerCase();
  if (!normalized) {
    return "products";
  }
  if ((ADMIN_MEDIA_UPLOAD_FOLDERS as readonly string[]).includes(normalized)) {
    return normalized as AdminMediaUploadFolder;
  }
  throw new MediaStorageError(
    "VALIDATION_ERROR",
    `Unsupported upload folder "${rawFolder}". Allowed: ${ADMIN_MEDIA_UPLOAD_FOLDERS.join(", ")}.`,
    400,
  );
}

export interface UploadImageInput {
  file: Blob | Uint8Array;
  fileName: string;
  mimeType: string;
  /** Optional declared size; if provided, must match the actual payload byte length. */
  sizeBytes?: number;
  folder?: string;
  tags?: string[];
}

export interface StoredImage {
  fileId: string;
  url: string;
  filePath: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  width?: number;
  height?: number;
  provider: string;
}

export interface GetImageUrlOptions {
  width?: number;
  height?: number;
  quality?: number;
  format?: "auto" | "webp" | "avif" | "jpg" | "png";
}

export type MediaStorageErrorCode =
  | "CONFIG_ERROR"
  | "VALIDATION_ERROR"
  | "UPLOAD_FAILED"
  | "DELETE_FAILED"
  | "URL_ERROR"
  | "SERVER_ONLY_ERROR";

export class MediaStorageError extends Error {
  readonly code: MediaStorageErrorCode;
  readonly statusCode: number;

  constructor(code: MediaStorageErrorCode, message: string, statusCode = 500) {
    super(message);
    this.name = "MediaStorageError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export interface MediaStorageProvider {
  uploadImage(input: UploadImageInput): Promise<StoredImage>;
  deleteImage(fileId: string): Promise<void>;
  getImageUrl(filePathOrUrl: string, options?: GetImageUrlOptions): string;
}

export function isAllowedImageMimeType(mimeType: string): mimeType is AllowedImageMimeType {
  return (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(mimeType.toLowerCase());
}

/**
 * Returns the actual byte length of a supported upload payload.
 */
export function getPayloadByteLength(file: Blob | Uint8Array): number {
  if (file instanceof Blob) {
    return file.size;
  }
  if (file instanceof Uint8Array) {
    return file.byteLength;
  }
  throw new MediaStorageError("VALIDATION_ERROR", "Unsupported image payload type.", 400);
}

/**
 * Validates image upload metadata and actual payload size against supported formats and limits.
 */
export function validateImageInput(
  input: UploadImageInput,
  maxSizeBytes = MAX_IMAGE_SIZE_BYTES,
): { sanitizedFileName: string; normalizedMimeType: AllowedImageMimeType; actualSizeBytes: number } {
  const trimmedName = input.fileName.trim();
  if (!trimmedName) {
    throw new MediaStorageError("VALIDATION_ERROR", "Image file name must not be empty.", 400);
  }

  const normalizedMime = input.mimeType.trim().toLowerCase();
  if (!isAllowedImageMimeType(normalizedMime)) {
    throw new MediaStorageError(
      "VALIDATION_ERROR",
      `Unsupported image MIME type "${input.mimeType}". Allowed: ${ALLOWED_IMAGE_MIME_TYPES.join(", ")}.`,
      400,
    );
  }

  const actualSizeBytes = getPayloadByteLength(input.file);
  if (actualSizeBytes <= 0) {
    throw new MediaStorageError("VALIDATION_ERROR", "Image file payload must not be empty.", 400);
  }

  if (actualSizeBytes > maxSizeBytes) {
    throw new MediaStorageError(
      "VALIDATION_ERROR",
      `Image file size (${actualSizeBytes} bytes) exceeds the ${maxSizeBytes} byte limit.`,
      400,
    );
  }

  if (input.sizeBytes !== undefined) {
    if (!Number.isFinite(input.sizeBytes) || input.sizeBytes <= 0) {
      throw new MediaStorageError(
        "VALIDATION_ERROR",
        "Declared image file size must be greater than zero.",
        400,
      );
    }
    if (input.sizeBytes !== actualSizeBytes) {
      throw new MediaStorageError(
        "VALIDATION_ERROR",
        `Declared image file size (${input.sizeBytes} bytes) does not match actual payload size (${actualSizeBytes} bytes).`,
        400,
      );
    }
  }

  const sanitizedFileName = trimmedName
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");

  if (!sanitizedFileName) {
    throw new MediaStorageError("VALIDATION_ERROR", "Image file name contains no valid characters.", 400);
  }

  return {
    sanitizedFileName,
    normalizedMimeType: normalizedMime,
    actualSizeBytes,
  };
}
