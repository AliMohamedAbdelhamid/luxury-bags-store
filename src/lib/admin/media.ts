import "server-only";

import { randomUUID } from "node:crypto";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { desc, eq } from "drizzle-orm";
import type { AppDatabase } from "@/db";
import {
  collections,
  mediaAssets,
  productImages,
  products,
  siteContent,
  storeSettings,
} from "@/db/schema";
import {
  createImageKitConfigFromEnv,
  ImageKitMediaAdapter,
} from "@/lib/media/imagekit-adapter";
import {
  ADMIN_MAX_UPLOAD_BYTES,
  MediaStorageError,
  normalizeAdminMediaUploadFolder,
  type AdminMediaUploadFolder,
  type AllowedImageMimeType,
  type MediaStorageProvider,
  validateImageInput,
} from "@/lib/media/storage";

export const ADMIN_PRODUCT_MAX_UPLOAD_BYTES = ADMIN_MAX_UPLOAD_BYTES;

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

export type MediaReferenceLocation =
  | "product_image"
  | "collection_cover"
  | "collection_banner"
  | "store_logo"
  | "store_favicon"
  | "store_og_image"
  | "homepage_hero"
  | "instagram_gallery";

export interface MediaReferenceItem {
  location: MediaReferenceLocation;
  label: string;
  detail: string;
  href?: string;
}

export interface MediaReferenceSummary {
  totalCount: number;
  byLocation: {
    productImages: number;
    collectionCovers: number;
    collectionBanners: number;
    storeLogo: number;
    storeFavicon: number;
    storeOgImage: number;
    homepageHero: number;
    instagramGallery: number;
  };
  items: MediaReferenceItem[];
}

export type AdminMediaUsageFilter = "all" | "referenced" | "unused";
export type AdminMediaMimeFilter =
  | "all"
  | "image/jpeg"
  | "image/png"
  | "image/webp"
  | "image/avif"
  | "other";
export type AdminMediaSortKey =
  | "newest"
  | "oldest"
  | "name_asc"
  | "size_desc"
  | "most_used";

export interface AdminMediaLibraryFilters {
  q?: string;
  usage?: AdminMediaUsageFilter;
  mimeType?: AdminMediaMimeFilter;
  sort?: AdminMediaSortKey;
  page?: number;
  pageSize?: number;
}

export interface AdminMediaLibraryItem {
  id: string;
  provider: string;
  url: string;
  filePath: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  altEn: string | null;
  altAr: string | null;
  createdAt: Date;
  updatedAt: Date;
  references: MediaReferenceSummary;
}

export interface AdminMediaLibrarySummary {
  totalAssets: number;
  referencedAssets: number;
  unusedAssets: number;
  totalSizeBytes: number;
}

export interface AdminMediaLibraryResult {
  items: AdminMediaLibraryItem[];
  summary: AdminMediaLibrarySummary;
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export function parseAdminMediaUsageFilter(
  raw: string | null | undefined,
): AdminMediaUsageFilter {
  if (raw === "referenced" || raw === "unused") {
    return raw;
  }
  return "all";
}

export function parseAdminMediaMimeFilter(
  raw: string | null | undefined,
): AdminMediaMimeFilter {
  if (
    raw === "image/jpeg" ||
    raw === "image/png" ||
    raw === "image/webp" ||
    raw === "image/avif" ||
    raw === "other"
  ) {
    return raw;
  }
  return "all";
}

export function parseAdminMediaSort(
  raw: string | null | undefined,
): AdminMediaSortKey {
  switch (raw) {
    case "oldest":
    case "name_asc":
    case "size_desc":
    case "most_used":
      return raw;
    default:
      return "newest";
  }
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

/**
 * Checks whether an `instagram_gallery_urls` entry references a media asset URL or path,
 * including ImageKit transformed variants (`?tr=...` or `/tr:.../`).
 */
export function doesGalleryUrlMatchMediaAsset(
  galleryUrlRaw: string,
  asset: { url: string; filePath: string },
): boolean {
  const galleryUrl = galleryUrlRaw.trim();
  const assetUrl = asset.url.trim();
  const normalizedFilePath = asset.filePath.startsWith("/")
    ? asset.filePath
    : `/${asset.filePath}`;

  if (!galleryUrl) {
    return false;
  }
  if (galleryUrl === assetUrl || galleryUrl === normalizedFilePath) {
    return true;
  }

  try {
    const parsedGallery = new URL(galleryUrl);
    const parsedAsset = new URL(assetUrl);
    if (parsedGallery.origin !== parsedAsset.origin) {
      return false;
    }
    const cleanGalleryPath = parsedGallery.pathname.replace(/\/+$/, "");
    const cleanAssetPath = parsedAsset.pathname.replace(/\/+$/, "");
    if (cleanGalleryPath === cleanAssetPath) {
      return true;
    }
    if (
      normalizedFilePath.length > 1 &&
      cleanGalleryPath.endsWith(normalizedFilePath) &&
      cleanGalleryPath.includes("/tr:")
    ) {
      return true;
    }
  } catch {
    return false;
  }

  return false;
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
      "ImageKit credentials in environment are placeholders. Configure real IMAGEKIT_URL_ENDPOINT and IMAGEKIT_PRIVATE_KEY to enable live uploads and remote deletions.",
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

/**
 * Returns configured server media storage if credentials are present, or `null` when
 * cleanup should degrade gracefully without blocking non-media D1 saves.
 */
export async function createOptionalServerMediaStorage(): Promise<MediaStorageProvider | null> {
  try {
    return await createServerMediaStorage();
  } catch {
    return null;
  }
}

const FOLDER_TAGS: Record<AdminMediaUploadFolder, string> = {
  products: "product",
  collections: "collection",
  library: "library",
  branding: "branding",
};

export async function uploadProductMediaAsset(
  db: AppDatabase,
  storage: MediaStorageProvider,
  input: {
    file?: Blob;
    bytes?: Uint8Array;
    fileName: string;
    mimeType: string;
    altEn?: string | null;
    altAr?: string | null;
    folder?: string;
  },
): Promise<UploadedAdminMediaAsset> {
  const payload = input.file ?? input.bytes;
  if (!payload) {
    throw new MediaStorageError("VALIDATION_ERROR", "Image file payload must not be empty.", 400);
  }

  const declaredSize = input.file ? input.file.size : input.bytes!.byteLength;
  const { normalizedMimeType } = validateImageInput(
    {
      file: payload,
      fileName: input.fileName,
      mimeType: input.mimeType,
      sizeBytes: declaredSize,
    },
    ADMIN_PRODUCT_MAX_UPLOAD_BYTES,
  );

  // Inspect only the leading 16 bytes so large (up to 20 MB) uploads do not duplicate the full buffer in Worker RAM.
  const headerBytes = input.file
    ? new Uint8Array(await input.file.slice(0, 16).arrayBuffer())
    : input.bytes!;
  const detectedMime = detectImageMagicMimeType(headerBytes);
  if (!detectedMime || detectedMime !== normalizedMimeType) {
    throw new MediaStorageError(
      "VALIDATION_ERROR",
      "Uploaded file contents do not match the declared image format.",
      400,
    );
  }

  const targetFolder = normalizeAdminMediaUploadFolder(input.folder);
  const stored = await storage.uploadImage({
    file: payload,
    fileName: input.fileName,
    mimeType: normalizedMimeType,
    sizeBytes: declaredSize,
    folder: targetFolder,
    tags: [FOLDER_TAGS[targetFolder]],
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

interface AllReferenceSnapshot {
  productImageRows: Array<{
    mediaAssetId: string;
    productId: string;
    productNameEn: string;
    productSlug: string;
    isPrimary: boolean;
  }>;
  collectionRows: Array<{
    id: string;
    nameEn: string;
    slug: string;
    coverMediaId: string | null;
    bannerMediaId: string | null;
  }>;
  settingsRows: Array<{
    id: string;
    brandNameEn: string;
    logoMediaId: string | null;
    faviconMediaId: string | null;
    ogMediaId: string | null;
  }>;
  siteRows: Array<{
    id: string;
    heroMediaId: string | null;
    instagramGalleryUrls: string[];
  }>;
}

async function loadReferenceSnapshot(
  db: AppDatabase,
): Promise<AllReferenceSnapshot> {
  const [productImageRows, collectionRows, settingsRows, siteRows] =
    await Promise.all([
      db
        .select({
          mediaAssetId: productImages.mediaAssetId,
          productId: products.id,
          productNameEn: products.nameEn,
          productSlug: products.slug,
          isPrimary: productImages.isPrimary,
        })
        .from(productImages)
        .innerJoin(products, eq(productImages.productId, products.id))
        .all(),
      db
        .select({
          id: collections.id,
          nameEn: collections.nameEn,
          slug: collections.slug,
          coverMediaId: collections.coverMediaId,
          bannerMediaId: collections.bannerMediaId,
        })
        .from(collections)
        .all(),
      db
        .select({
          id: storeSettings.id,
          brandNameEn: storeSettings.brandNameEn,
          logoMediaId: storeSettings.logoMediaId,
          faviconMediaId: storeSettings.faviconMediaId,
          ogMediaId: storeSettings.ogMediaId,
        })
        .from(storeSettings)
        .all(),
      db
        .select({
          id: siteContent.id,
          heroMediaId: siteContent.heroMediaId,
          instagramGalleryUrls: siteContent.instagramGalleryUrls,
        })
        .from(siteContent)
        .all(),
    ]);

  return {
    productImageRows,
    collectionRows,
    settingsRows,
    siteRows,
  };
}

function buildReferenceSummaryFromSnapshot(
  asset: { id: string; url: string; filePath: string },
  snapshot: AllReferenceSnapshot,
): MediaReferenceSummary {
  const items: MediaReferenceItem[] = [];
  const byLocation = {
    productImages: 0,
    collectionCovers: 0,
    collectionBanners: 0,
    storeLogo: 0,
    storeFavicon: 0,
    storeOgImage: 0,
    homepageHero: 0,
    instagramGallery: 0,
  };

  for (const row of snapshot.productImageRows) {
    if (row.mediaAssetId === asset.id) {
      byLocation.productImages += 1;
      items.push({
        location: "product_image",
        label: `Product: ${row.productNameEn}`,
        detail: row.isPrimary ? "Primary Cover Image" : "Product Gallery Image",
        href: `/admin/products/${row.productId}`,
      });
    }
  }

  for (const col of snapshot.collectionRows) {
    if (col.coverMediaId === asset.id) {
      byLocation.collectionCovers += 1;
      items.push({
        location: "collection_cover",
        label: `Collection: ${col.nameEn}`,
        detail: "Collection Cover Image",
        href: `/admin/collections/${col.id}`,
      });
    }
    if (col.bannerMediaId === asset.id) {
      byLocation.collectionBanners += 1;
      items.push({
        location: "collection_banner",
        label: `Collection: ${col.nameEn}`,
        detail: "Collection Banner Image",
        href: `/admin/collections/${col.id}`,
      });
    }
  }

  for (const setting of snapshot.settingsRows) {
    if (setting.logoMediaId === asset.id) {
      byLocation.storeLogo += 1;
      items.push({
        location: "store_logo",
        label: `Store Settings (${setting.brandNameEn})`,
        detail: "Store Brand Logo",
      });
    }
    if (setting.faviconMediaId === asset.id) {
      byLocation.storeFavicon += 1;
      items.push({
        location: "store_favicon",
        label: `Store Settings (${setting.brandNameEn})`,
        detail: "Store Favicon Icon",
      });
    }
    if (setting.ogMediaId === asset.id) {
      byLocation.storeOgImage += 1;
      items.push({
        location: "store_og_image",
        label: `Store Settings (${setting.brandNameEn})`,
        detail: "Default Social Share (OG) Image",
      });
    }
  }

  for (const site of snapshot.siteRows) {
    if (site.heroMediaId === asset.id) {
      byLocation.homepageHero += 1;
      items.push({
        location: "homepage_hero",
        label: "Homepage Content",
        detail: "Homepage Hero Image",
      });
    }
    const galleryUrls = Array.isArray(site.instagramGalleryUrls)
      ? site.instagramGalleryUrls
      : [];
    galleryUrls.forEach((rawUrl, index) => {
      if (
        typeof rawUrl === "string" &&
        doesGalleryUrlMatchMediaAsset(rawUrl, asset)
      ) {
        byLocation.instagramGallery += 1;
        items.push({
          location: "instagram_gallery",
          label: "Instagram Gallery",
          detail: `Gallery Slot #${index + 1}`,
        });
      }
    });
  }

  return {
    totalCount: items.length,
    byLocation,
    items,
  };
}

/**
 * Inspects all 6 approved reference locations for a media asset:
 * 1. `product_images`
 * 2. Collection cover images
 * 3. Collection banner images
 * 4. Store logo
 * 5. Homepage hero images
 * 6. Instagram gallery URLs
 */
export async function inspectMediaAssetReferences(
  db: AppDatabase,
  mediaAssetId: string,
): Promise<MediaReferenceSummary | null> {
  const existing = await db
    .select({
      id: mediaAssets.id,
      url: mediaAssets.url,
      filePath: mediaAssets.filePath,
    })
    .from(mediaAssets)
    .where(eq(mediaAssets.id, mediaAssetId))
    .get();

  if (!existing) {
    return null;
  }

  const snapshot = await loadReferenceSnapshot(db);
  return buildReferenceSummaryFromSnapshot(existing, snapshot);
}

export async function countMediaAssetReferences(
  db: AppDatabase,
  mediaAssetId: string,
): Promise<number> {
  const summary = await inspectMediaAssetReferences(db, mediaAssetId);
  return summary?.totalCount ?? 0;
}

export async function queryAdminMediaLibrary(
  db: AppDatabase,
  filters: AdminMediaLibraryFilters = {},
): Promise<AdminMediaLibraryResult> {
  const pageSize = Math.min(48, Math.max(1, Math.trunc(filters.pageSize ?? 12)));
  const requestedPage = Math.max(1, Math.trunc(filters.page ?? 1));
  const sortKey = parseAdminMediaSort(filters.sort);
  const usageFilter = filters.usage ?? "all";
  const mimeFilter = filters.mimeType ?? "all";
  const q = filters.q?.trim().toLowerCase() || "";

  const [assetRows, snapshot] = await Promise.all([
    db.select().from(mediaAssets).orderBy(desc(mediaAssets.createdAt)).all(),
    loadReferenceSnapshot(db),
  ]);

  const summary: AdminMediaLibrarySummary = {
    totalAssets: 0,
    referencedAssets: 0,
    unusedAssets: 0,
    totalSizeBytes: 0,
  };

  const hydrated: AdminMediaLibraryItem[] = [];
  for (const row of assetRows) {
    const references = buildReferenceSummaryFromSnapshot(row, snapshot);
    summary.totalAssets += 1;
    summary.totalSizeBytes += row.sizeBytes;
    if (references.totalCount > 0) {
      summary.referencedAssets += 1;
    } else {
      summary.unusedAssets += 1;
    }

    if (usageFilter === "referenced" && references.totalCount === 0) continue;
    if (usageFilter === "unused" && references.totalCount > 0) continue;

    if (mimeFilter !== "all") {
      if (mimeFilter === "other") {
        if (
          [
            "image/jpeg",
            "image/png",
            "image/webp",
            "image/avif",
          ].includes(row.mimeType.toLowerCase())
        ) {
          continue;
        }
      } else if (row.mimeType.toLowerCase() !== mimeFilter) {
        continue;
      }
    }

    if (q) {
      const matches =
        row.fileName.toLowerCase().includes(q) ||
        row.filePath.toLowerCase().includes(q) ||
        row.url.toLowerCase().includes(q) ||
        (row.altEn?.toLowerCase().includes(q) ?? false) ||
        (row.altAr?.toLowerCase().includes(q) ?? false);
      if (!matches) continue;
    }

    hydrated.push({
      id: row.id,
      provider: row.provider,
      url: row.url,
      filePath: row.filePath,
      fileName: row.fileName,
      mimeType: row.mimeType,
      sizeBytes: row.sizeBytes,
      width: row.width,
      height: row.height,
      altEn: row.altEn,
      altAr: row.altAr,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      references,
    });
  }

  hydrated.sort((a, b) => {
    switch (sortKey) {
      case "oldest":
        return a.createdAt.getTime() - b.createdAt.getTime();
      case "name_asc":
        return a.fileName.localeCompare(b.fileName);
      case "size_desc":
        return b.sizeBytes - a.sizeBytes || b.createdAt.getTime() - a.createdAt.getTime();
      case "most_used":
        return (
          b.references.totalCount - a.references.totalCount ||
          b.createdAt.getTime() - a.createdAt.getTime()
        );
      case "newest":
      default:
        return b.createdAt.getTime() - a.createdAt.getTime();
    }
  });

  const total = hydrated.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(requestedPage, totalPages);
  const start = (safePage - 1) * pageSize;

  return {
    items: hydrated.slice(start, start + pageSize),
    summary,
    total,
    page: safePage,
    pageSize,
    totalPages,
  };
}

export async function deleteMediaAssetStrict(
  db: AppDatabase,
  mediaAssetId: string,
  storage: MediaStorageProvider | null,
): Promise<
  | { deleted: true }
  | { deleted: false; reason: "not_found" }
  | { deleted: false; reason: "in_use"; references: MediaReferenceSummary }
> {
  const existing = await db
    .select()
    .from(mediaAssets)
    .where(eq(mediaAssets.id, mediaAssetId))
    .get();

  if (!existing) {
    return { deleted: false, reason: "not_found" };
  }

  const snapshot = await loadReferenceSnapshot(db);
  const references = buildReferenceSummaryFromSnapshot(existing, snapshot);
  if (references.totalCount > 0) {
    return { deleted: false, reason: "in_use", references };
  }

  if (existing.provider === "imagekit") {
    if (!storage) {
      throw new MediaStorageError(
        "CONFIG_ERROR",
        "ImageKit credentials are not configured. Configure IMAGEKIT_URL_ENDPOINT and IMAGEKIT_PRIVATE_KEY before deleting ImageKit assets.",
        503,
      );
    }
    await storage.deleteImage(existing.providerFileId);
  }

  await db.delete(mediaAssets).where(eq(mediaAssets.id, mediaAssetId)).run();
  return { deleted: true };
}

export async function deleteMediaAssetIfUnreferenced(
  db: AppDatabase,
  mediaAssetId: string,
  storage?: MediaStorageProvider | null,
): Promise<{
  deleted: boolean;
  reason?: "not_found" | "in_use";
  references?: MediaReferenceSummary;
}> {
  const existing = await db
    .select()
    .from(mediaAssets)
    .where(eq(mediaAssets.id, mediaAssetId))
    .get();

  if (!existing) {
    return { deleted: false, reason: "not_found" };
  }

  const snapshot = await loadReferenceSnapshot(db);
  const references = buildReferenceSummaryFromSnapshot(existing, snapshot);
  if (references.totalCount > 0) {
    return { deleted: false, reason: "in_use", references };
  }

  if (storage && existing.provider === "imagekit") {
    try {
      await storage.deleteImage(existing.providerFileId);
    } catch {
      // Passive product/collection orphan cleanup keeps D1 save non-blocking.
    }
  }

  await db.delete(mediaAssets).where(eq(mediaAssets.id, mediaAssetId)).run();
  return { deleted: true };
}
