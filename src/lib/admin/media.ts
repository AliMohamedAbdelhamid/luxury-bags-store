import "server-only";

import { randomUUID } from "node:crypto";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { eq, sql } from "drizzle-orm";
import type { AppDatabase } from "@/db";
import {
  collections,
  mediaAssets,
  productImages,
  siteContent,
  storeSettings,
} from "@/db/schema";
import {
  createImageKitConfigFromEnv,
  ImageKitMediaAdapter,
} from "@/lib/media/imagekit-adapter";
import {
  MediaStorageError,
  type AllowedImageMimeType,
  type MediaStorageProvider,
  validateImageInput,
} from "@/lib/media/storage";

export const ADMIN_PRODUCT_MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export interface UploadedAdminMediaAsset {
  id: string;
  url: string;
  filePath: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  altEn: string | null;
  altAr: string | null;
}

export function detectImageMagicMimeType(
  bytes: Uint8Array,
): AllowedImageMimeType | null {
  if (bytes.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  // AVIF: ....ftypavif or ....ftypavis
  if (
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70 &&
    bytes[8] === 0x61 &&
    bytes[9] === 0x76 &&
    bytes[10] === 0x69 &&
    (bytes[11] === 0x66 || bytes[11] === 0x73)
  ) {
    return "image/avif";
  }

  return null;
}

export async function createServerMediaStorage(options?: {
  fetchFn?: typeof fetch;
}): Promise<MediaStorageProvider> {
  const { env } = await getCloudflareContext({ async: true });
  const runtimeEnv = env as unknown as Record<string, unknown>;

  const envMap: Record<string, string | undefined> = {
    IMAGEKIT_URL_ENDPOINT:
      typeof runtimeEnv.IMAGEKIT_URL_ENDPOINT === "string"
        ? runtimeEnv.IMAGEKIT_URL_ENDPOINT
        : process.env.IMAGEKIT_URL_ENDPOINT,
    IMAGEKIT_PRIVATE_KEY:
      typeof runtimeEnv.IMAGEKIT_PRIVATE_KEY === "string"
        ? runtimeEnv.IMAGEKIT_PRIVATE_KEY
        : process.env.IMAGEKIT_PRIVATE_KEY,
    IMAGEKIT_PUBLIC_KEY:
      typeof runtimeEnv.IMAGEKIT_PUBLIC_KEY === "string"
        ? runtimeEnv.IMAGEKIT_PUBLIC_KEY
        : process.env.IMAGEKIT_PUBLIC_KEY,
    IMAGEKIT_UPLOAD_FOLDER:
      typeof runtimeEnv.IMAGEKIT_UPLOAD_FOLDER === "string"
        ? runtimeEnv.IMAGEKIT_UPLOAD_FOLDER
        : process.env.IMAGEKIT_UPLOAD_FOLDER,
  };

  if (
    envMap.IMAGEKIT_URL_ENDPOINT?.includes("your_imagekit_id") ||
    envMap.IMAGEKIT_PRIVATE_KEY === "private_placeholder_key"
  ) {
    throw new MediaStorageError(
      "CONFIG_ERROR",
      "ImageKit credentials in environment are placeholders. Configure real IMAGEKIT_URL_ENDPOINT and IMAGEKIT_PRIVATE_KEY to enable live uploads.",
      503,
    );
  }

  const config = createImageKitConfigFromEnv(envMap);
  return new ImageKitMediaAdapter({
    ...config,
    maxUploadBytes: ADMIN_PRODUCT_MAX_UPLOAD_BYTES,
    fetchFn: options?.fetchFn,
  });
}

export async function uploadProductMediaAsset(
  db: AppDatabase,
  storage: MediaStorageProvider,
  input: {
    bytes: Uint8Array;
    fileName: string;
    mimeType: string;
    altEn?: string | null;
    altAr?: string | null;
    folder?: string;
  },
): Promise<UploadedAdminMediaAsset> {
  const { normalizedMimeType } = validateImageInput(
    {
      file: input.bytes,
      fileName: input.fileName,
      mimeType: input.mimeType,
      sizeBytes: input.bytes.byteLength,
    },
    ADMIN_PRODUCT_MAX_UPLOAD_BYTES,
  );

  const detectedMime = detectImageMagicMimeType(input.bytes);
  if (!detectedMime || detectedMime !== normalizedMimeType) {
    throw new MediaStorageError(
      "VALIDATION_ERROR",
      "Uploaded file contents do not match the declared image format.",
      400,
    );
  }

  const stored = await storage.uploadImage({
    file: input.bytes,
    fileName: input.fileName,
    mimeType: normalizedMimeType,
    sizeBytes: input.bytes.byteLength,
    folder: input.folder ?? "products",
    tags: ["product"],
  });

  const altEn = input.altEn?.trim() || null;
  const altAr = input.altAr?.trim() || null;
  const id = randomUUID();
  const now = new Date();

  await db
    .insert(mediaAssets)
    .values({
      id,
      provider: stored.provider,
      providerFileId: stored.fileId,
      url: stored.url,
      filePath: stored.filePath,
      fileName: stored.name,
      mimeType: stored.mimeType,
      sizeBytes: stored.sizeBytes,
      width: stored.width ?? null,
      height: stored.height ?? null,
      altEn,
      altAr,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  return {
    id,
    url: stored.url,
    filePath: stored.filePath,
    fileName: stored.name,
    mimeType: stored.mimeType,
    sizeBytes: stored.sizeBytes,
    width: stored.width ?? null,
    height: stored.height ?? null,
    altEn,
    altAr,
  };
}

export async function countMediaAssetReferences(
  db: AppDatabase,
  mediaAssetId: string,
): Promise<number> {
  const [productImgRef, colCoverRef, colBannerRef, settingsLogoRef, siteHeroRef] =
    await Promise.all([
      db
        .select({ count: sql<number>`count(*)` })
        .from(productImages)
        .where(eq(productImages.mediaAssetId, mediaAssetId))
        .get(),
      db
        .select({ count: sql<number>`count(*)` })
        .from(collections)
        .where(eq(collections.coverMediaId, mediaAssetId))
        .get(),
      db
        .select({ count: sql<number>`count(*)` })
        .from(collections)
        .where(eq(collections.bannerMediaId, mediaAssetId))
        .get(),
      db
        .select({ count: sql<number>`count(*)` })
        .from(storeSettings)
        .where(eq(storeSettings.logoMediaId, mediaAssetId))
        .get(),
      db
        .select({ count: sql<number>`count(*)` })
        .from(siteContent)
        .where(eq(siteContent.heroMediaId, mediaAssetId))
        .get(),
    ]);

  return (
    Number(productImgRef?.count ?? 0) +
    Number(colCoverRef?.count ?? 0) +
    Number(colBannerRef?.count ?? 0) +
    Number(settingsLogoRef?.count ?? 0) +
    Number(siteHeroRef?.count ?? 0)
  );
}

export async function deleteMediaAssetIfUnreferenced(
  db: AppDatabase,
  mediaAssetId: string,
  storage?: MediaStorageProvider | null,
): Promise<{ deleted: boolean; reason?: "not_found" | "in_use" }> {
  const existing = await db
    .select()
    .from(mediaAssets)
    .where(eq(mediaAssets.id, mediaAssetId))
    .get();

  if (!existing) {
    return { deleted: false, reason: "not_found" };
  }

  const refCount = await countMediaAssetReferences(db, mediaAssetId);
  if (refCount > 0) {
    return { deleted: false, reason: "in_use" };
  }

  await db.delete(mediaAssets).where(eq(mediaAssets.id, mediaAssetId)).run();

  if (storage && existing.provider === "imagekit") {
    try {
      await storage.deleteImage(existing.providerFileId);
    } catch {
      // D1 reference cleanup already succeeded; ignore external cleanup failure
    }
  }

  return { deleted: true };
}
