import "server-only";

import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, inArray, ne } from "drizzle-orm";
import type { AppDatabase } from "@/db";
import {
  collections,
  mediaAssets,
  productCollections,
  productImages,
  products,
  type ProductStatus,
} from "@/db/schema";
import type { MediaStorageProvider } from "@/lib/media/storage";
import {
  validateAdminCollectionPayload,
  type NormalizedAdminCollectionPayload,
} from "./collection-validation";
import { deleteMediaAssetIfUnreferenced } from "./media";

export class AdminCollectionServiceError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly fieldErrors: Record<string, string>;

  constructor(
    code: string,
    message: string,
    statusCode = 400,
    fieldErrors: Record<string, string> = {},
  ) {
    super(message);
    this.name = "AdminCollectionServiceError";
    this.code = code;
    this.statusCode = statusCode;
    this.fieldErrors = fieldErrors;
  }
}

export type AdminCollectionStateFilter = "all" | "visible" | "hidden" | "archived";
export type AdminCollectionMembershipFilter = "all" | "empty" | "non_empty";
export type AdminCollectionSortKey =
  | "sort_asc"
  | "updated_desc"
  | "updated_asc"
  | "name_asc"
  | "products_desc";

export type AdminCollectionLifecycleAction =
  | "publish"
  | "unpublish"
  | "archive"
  | "restore";

export interface AdminCollectionsListFilters {
  q?: string;
  state?: AdminCollectionStateFilter;
  membership?: AdminCollectionMembershipFilter;
  sort?: AdminCollectionSortKey;
  page?: number;
  pageSize?: number;
}

export interface AdminCollectionMediaSummary {
  id: string;
  url: string;
  fileName: string;
  altEn: string | null;
  altAr: string | null;
}

export interface AdminCollectionListItem {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  isVisible: boolean;
  archivedAt: Date | null;
  sortOrder: number;
  updatedAt: Date;
  coverImageUrl: string | null;
  bannerImageUrl: string | null;
  totalProductCount: number;
  publishedProductCount: number;
}

export interface AdminCollectionsListResult {
  items: AdminCollectionListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface AdminCollectionProductOption {
  id: string;
  slug: string;
  sku: string | null;
  nameEn: string;
  nameAr: string;
  status: ProductStatus;
  coverImageUrl: string | null;
}

export interface AdminCollectionDetail {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  descriptionEn: string | null;
  descriptionAr: string | null;
  coverMedia: AdminCollectionMediaSummary | null;
  bannerMedia: AdminCollectionMediaSummary | null;
  sortOrder: number;
  isVisible: boolean;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  productIds: string[];
}

export function parseAdminCollectionStateFilter(
  raw: string | null | undefined,
): AdminCollectionStateFilter {
  if (raw === "visible" || raw === "hidden" || raw === "archived") {
    return raw;
  }
  return "all";
}

export function parseAdminCollectionMembershipFilter(
  raw: string | null | undefined,
): AdminCollectionMembershipFilter {
  if (raw === "empty" || raw === "non_empty") {
    return raw;
  }
  return "all";
}

export function parseAdminCollectionSort(
  raw: string | null | undefined,
): AdminCollectionSortKey {
  switch (raw) {
    case "updated_desc":
    case "updated_asc":
    case "name_asc":
    case "products_desc":
      return raw;
    default:
      return "sort_asc";
  }
}

export async function queryAdminCollectionFormMeta(db: AppDatabase): Promise<{
  products: AdminCollectionProductOption[];
}> {
  const [productRows, imageRows] = await Promise.all([
    db
      .select({
        id: products.id,
        slug: products.slug,
        sku: products.sku,
        nameEn: products.nameEn,
        nameAr: products.nameAr,
        status: products.status,
      })
      .from(products)
      .orderBy(asc(products.sortOrder), asc(products.nameEn))
      .all(),
    db
      .select({
        productId: productImages.productId,
        isPrimary: productImages.isPrimary,
        sortOrder: productImages.sortOrder,
        url: mediaAssets.url,
      })
      .from(productImages)
      .innerJoin(mediaAssets, eq(productImages.mediaAssetId, mediaAssets.id))
      .orderBy(asc(productImages.sortOrder))
      .all(),
  ]);

  const coverByProduct = new Map<string, string>();
  for (const img of imageRows) {
    if (!coverByProduct.has(img.productId) || img.isPrimary) {
      coverByProduct.set(img.productId, img.url);
    }
  }

  return {
    products: productRows.map((p) => ({
      ...p,
      coverImageUrl: coverByProduct.get(p.id) ?? null,
    })),
  };
}

export async function queryAdminCollectionsList(
  db: AppDatabase,
  filters: AdminCollectionsListFilters = {},
): Promise<AdminCollectionsListResult> {
  const pageSize = Math.min(50, Math.max(1, Math.trunc(filters.pageSize ?? 12)));
  const requestedPage = Math.max(1, Math.trunc(filters.page ?? 1));
  const sortKey = parseAdminCollectionSort(filters.sort);

  const [collectionRows, linkRows] = await Promise.all([
    db
      .select()
      .from(collections)
      .orderBy(asc(collections.sortOrder), desc(collections.updatedAt))
      .all(),
    db
      .select({
        collectionId: productCollections.collectionId,
        productStatus: products.status,
      })
      .from(productCollections)
      .innerJoin(products, eq(productCollections.productId, products.id))
      .all(),
  ]);

  const mediaIds = Array.from(
    new Set(
      collectionRows
        .flatMap((row) => [row.coverMediaId, row.bannerMediaId])
        .filter((id): id is string => Boolean(id)),
    ),
  );

  const mediaUrlMap = new Map<string, string>();
  if (mediaIds.length > 0) {
    const mediaRows = await db
      .select({ id: mediaAssets.id, url: mediaAssets.url })
      .from(mediaAssets)
      .where(inArray(mediaAssets.id, mediaIds))
      .all();
    for (const m of mediaRows) {
      mediaUrlMap.set(m.id, m.url);
    }
  }

  const totalCountMap = new Map<string, number>();
  const publishedCountMap = new Map<string, number>();
  for (const link of linkRows) {
    totalCountMap.set(
      link.collectionId,
      (totalCountMap.get(link.collectionId) ?? 0) + 1,
    );
    if (link.productStatus === "published") {
      publishedCountMap.set(
        link.collectionId,
        (publishedCountMap.get(link.collectionId) ?? 0) + 1,
      );
    }
  }

  const q = filters.q?.trim().toLowerCase() || "";
  const stateFilter = filters.state ?? "all";
  const membershipFilter = filters.membership ?? "all";

  const hydrated: AdminCollectionListItem[] = [];
  for (const row of collectionRows) {
    const isArchived = Boolean(row.archivedAt);
    if (stateFilter === "archived" && !isArchived) continue;
    if (stateFilter === "visible" && (isArchived || !row.isVisible)) continue;
    if (stateFilter === "hidden" && (isArchived || row.isVisible)) continue;

    const totalProductCount = totalCountMap.get(row.id) ?? 0;
    const publishedProductCount = publishedCountMap.get(row.id) ?? 0;

    if (membershipFilter === "empty" && totalProductCount > 0) continue;
    if (membershipFilter === "non_empty" && totalProductCount === 0) continue;

    if (q) {
      const matches =
        row.nameEn.toLowerCase().includes(q) ||
        row.nameAr.toLowerCase().includes(q) ||
        row.slug.toLowerCase().includes(q);
      if (!matches) continue;
    }

    hydrated.push({
      id: row.id,
      slug: row.slug,
      nameEn: row.nameEn,
      nameAr: row.nameAr,
      isVisible: row.isVisible,
      archivedAt: row.archivedAt,
      sortOrder: row.sortOrder,
      updatedAt: row.updatedAt,
      coverImageUrl: row.coverMediaId ? (mediaUrlMap.get(row.coverMediaId) ?? null) : null,
      bannerImageUrl: row.bannerMediaId
        ? (mediaUrlMap.get(row.bannerMediaId) ?? null)
        : null,
      totalProductCount,
      publishedProductCount,
    });
  }

  hydrated.sort((a, b) => {
    switch (sortKey) {
      case "updated_desc":
        return b.updatedAt.getTime() - a.updatedAt.getTime();
      case "updated_asc":
        return a.updatedAt.getTime() - b.updatedAt.getTime();
      case "name_asc":
        return a.nameEn.localeCompare(b.nameEn);
      case "products_desc":
        return (
          b.totalProductCount - a.totalProductCount || a.sortOrder - b.sortOrder
        );
      case "sort_asc":
      default:
        return a.sortOrder - b.sortOrder || b.updatedAt.getTime() - a.updatedAt.getTime();
    }
  });

  const total = hydrated.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(requestedPage, totalPages);
  const start = (safePage - 1) * pageSize;

  return {
    items: hydrated.slice(start, start + pageSize),
    total,
    page: safePage,
    pageSize,
    totalPages,
  };
}

export async function queryAdminCollectionDetail(
  db: AppDatabase,
  collectionId: string,
): Promise<AdminCollectionDetail | null> {
  const row = await db
    .select()
    .from(collections)
    .where(eq(collections.id, collectionId))
    .get();

  if (!row) {
    return null;
  }

  const mediaIds = Array.from(
    new Set([row.coverMediaId, row.bannerMediaId].filter((id): id is string => Boolean(id))),
  );

  const [mediaRows, productLinks] = await Promise.all([
    mediaIds.length > 0
      ? db
          .select({
            id: mediaAssets.id,
            url: mediaAssets.url,
            fileName: mediaAssets.fileName,
            altEn: mediaAssets.altEn,
            altAr: mediaAssets.altAr,
          })
          .from(mediaAssets)
          .where(inArray(mediaAssets.id, mediaIds))
          .all()
      : Promise.resolve([]),
    db
      .select({ productId: productCollections.productId })
      .from(productCollections)
      .where(eq(productCollections.collectionId, collectionId))
      .orderBy(asc(productCollections.sortOrder))
      .all(),
  ]);

  const mediaMap = new Map(mediaRows.map((m) => [m.id, m]));

  return {
    id: row.id,
    slug: row.slug,
    nameEn: row.nameEn,
    nameAr: row.nameAr,
    descriptionEn: row.descriptionEn,
    descriptionAr: row.descriptionAr,
    coverMedia: row.coverMediaId ? (mediaMap.get(row.coverMediaId) ?? null) : null,
    bannerMedia: row.bannerMediaId ? (mediaMap.get(row.bannerMediaId) ?? null) : null,
    sortOrder: row.sortOrder,
    isVisible: row.isVisible,
    archivedAt: row.archivedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    productIds: productLinks.map((link) => link.productId),
  };
}

async function assertUniqueCollectionSlug(
  db: AppDatabase,
  slug: string,
  excludeCollectionId?: string,
): Promise<void> {
  const existing = await db
    .select({ id: collections.id })
    .from(collections)
    .where(
      excludeCollectionId
        ? and(eq(collections.slug, slug), ne(collections.id, excludeCollectionId))
        : eq(collections.slug, slug),
    )
    .get();

  if (existing) {
    throw new AdminCollectionServiceError(
      "CONFLICT",
      `Slug "${slug}" is already used by another collection.`,
      409,
      { slug: `Slug "${slug}" is already used by another collection.` },
    );
  }
}

async function assertCollectionReferencesExist(
  db: AppDatabase,
  payload: NormalizedAdminCollectionPayload,
): Promise<void> {
  const mediaIds = Array.from(
    new Set(
      [payload.coverMediaId, payload.bannerMediaId].filter((id): id is string =>
        Boolean(id),
      ),
    ),
  );

  if (mediaIds.length > 0) {
    const foundMedia = await db
      .select({ id: mediaAssets.id })
      .from(mediaAssets)
      .where(inArray(mediaAssets.id, mediaIds))
      .all();
    const foundSet = new Set(foundMedia.map((m) => m.id));

    const fieldErrors: Record<string, string> = {};
    if (payload.coverMediaId && !foundSet.has(payload.coverMediaId)) {
      fieldErrors.coverMediaId = "Cover image was not found in media storage.";
    }
    if (payload.bannerMediaId && !foundSet.has(payload.bannerMediaId)) {
      fieldErrors.bannerMediaId = "Banner image was not found in media storage.";
    }
    if (Object.keys(fieldErrors).length > 0) {
      throw new AdminCollectionServiceError(
        "VALIDATION_ERROR",
        "Referenced media asset was not found.",
        400,
        fieldErrors,
      );
    }
  }

  if (payload.productIds.length > 0) {
    const foundProducts = await db
      .select({ id: products.id })
      .from(products)
      .where(inArray(products.id, payload.productIds))
      .all();
    if (foundProducts.length !== payload.productIds.length) {
      throw new AdminCollectionServiceError(
        "VALIDATION_ERROR",
        "One or more selected products were not found.",
        400,
        { productIds: "One or more selected products no longer exist." },
      );
    }
  }
}

export async function createAdminCollection(
  db: AppDatabase,
  rawInput: unknown,
): Promise<AdminCollectionDetail> {
  const validated = validateAdminCollectionPayload(rawInput);
  if (!validated.ok) {
    throw new AdminCollectionServiceError(
      "VALIDATION_ERROR",
      validated.message,
      400,
      validated.fieldErrors,
    );
  }

  const payload = validated.data;
  await Promise.all([
    assertUniqueCollectionSlug(db, payload.slug),
    assertCollectionReferencesExist(db, payload),
  ]);

  const id = randomUUID();
  const now = new Date();

  await db
    .insert(collections)
    .values({
      id,
      slug: payload.slug,
      nameEn: payload.nameEn,
      nameAr: payload.nameAr,
      descriptionEn: payload.descriptionEn,
      descriptionAr: payload.descriptionAr,
      coverMediaId: payload.coverMediaId,
      bannerMediaId: payload.bannerMediaId,
      sortOrder: payload.sortOrder,
      isVisible: payload.isVisible,
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  for (const [index, productId] of payload.productIds.entries()) {
    await db
      .insert(productCollections)
      .values({
        productId,
        collectionId: id,
        sortOrder: index,
      })
      .run();
  }

  const created = await queryAdminCollectionDetail(db, id);
  if (!created) {
    throw new AdminCollectionServiceError(
      "INTERNAL_ERROR",
      "Created collection could not be reloaded.",
      500,
    );
  }
  return created;
}

export async function updateAdminCollection(
  db: AppDatabase,
  collectionId: string,
  rawInput: unknown,
  storage?: MediaStorageProvider | null,
): Promise<AdminCollectionDetail> {
  const existing = await db
    .select()
    .from(collections)
    .where(eq(collections.id, collectionId))
    .get();

  if (!existing) {
    throw new AdminCollectionServiceError(
      "NOT_FOUND",
      "Collection not found.",
      404,
    );
  }

  const validated = validateAdminCollectionPayload(rawInput);
  if (!validated.ok) {
    throw new AdminCollectionServiceError(
      "VALIDATION_ERROR",
      validated.message,
      400,
      validated.fieldErrors,
    );
  }

  const payload = validated.data;
  await Promise.all([
    assertUniqueCollectionSlug(db, payload.slug, collectionId),
    assertCollectionReferencesExist(db, payload),
  ]);

  // Keep archived collections hidden unless restored cleanly via lifecycle restore.
  const effectiveIsVisible = existing.archivedAt ? false : payload.isVisible;
  const now = new Date();

  await db
    .update(collections)
    .set({
      slug: payload.slug,
      nameEn: payload.nameEn,
      nameAr: payload.nameAr,
      descriptionEn: payload.descriptionEn,
      descriptionAr: payload.descriptionAr,
      coverMediaId: payload.coverMediaId,
      bannerMediaId: payload.bannerMediaId,
      sortOrder: payload.sortOrder,
      isVisible: effectiveIsVisible,
      updatedAt: now,
    })
    .where(eq(collections.id, collectionId))
    .run();

  await db
    .delete(productCollections)
    .where(eq(productCollections.collectionId, collectionId))
    .run();

  for (const [index, productId] of payload.productIds.entries()) {
    await db
      .insert(productCollections)
      .values({
        productId,
        collectionId,
        sortOrder: index,
      })
      .run();
  }

  const previousMediaIds = [existing.coverMediaId, existing.bannerMediaId].filter(
    (id): id is string => Boolean(id),
  );
  const nextMediaSet = new Set(
    [payload.coverMediaId, payload.bannerMediaId].filter((id): id is string =>
      Boolean(id),
    ),
  );
  for (const prevId of new Set(previousMediaIds)) {
    if (!nextMediaSet.has(prevId)) {
      await deleteMediaAssetIfUnreferenced(db, prevId, storage);
    }
  }

  const updated = await queryAdminCollectionDetail(db, collectionId);
  if (!updated) {
    throw new AdminCollectionServiceError(
      "NOT_FOUND",
      "Updated collection could not be reloaded.",
      404,
    );
  }
  return updated;
}

export async function updateAdminCollectionLifecycle(
  db: AppDatabase,
  collectionId: string,
  action: AdminCollectionLifecycleAction,
): Promise<AdminCollectionDetail> {
  const existing = await db
    .select()
    .from(collections)
    .where(eq(collections.id, collectionId))
    .get();

  if (!existing) {
    throw new AdminCollectionServiceError(
      "NOT_FOUND",
      "Collection not found.",
      404,
    );
  }

  const now = new Date();
  if (action === "publish") {
    if (existing.archivedAt) {
      throw new AdminCollectionServiceError(
        "VALIDATION_ERROR",
        "Restore an archived collection before making it visible.",
        400,
      );
    }
    await db
      .update(collections)
      .set({ isVisible: true, updatedAt: now })
      .where(eq(collections.id, collectionId))
      .run();
  } else if (action === "unpublish") {
    await db
      .update(collections)
      .set({ isVisible: false, updatedAt: now })
      .where(eq(collections.id, collectionId))
      .run();
  } else if (action === "archive") {
    await db
      .update(collections)
      .set({ archivedAt: existing.archivedAt ?? now, isVisible: false, updatedAt: now })
      .where(eq(collections.id, collectionId))
      .run();
  } else if (action === "restore") {
    await db
      .update(collections)
      .set({ archivedAt: null, isVisible: false, updatedAt: now })
      .where(eq(collections.id, collectionId))
      .run();
  } else {
    throw new AdminCollectionServiceError(
      "VALIDATION_ERROR",
      "Invalid collection lifecycle action.",
      400,
    );
  }

  const updated = await queryAdminCollectionDetail(db, collectionId);
  if (!updated) {
    throw new AdminCollectionServiceError(
      "NOT_FOUND",
      "Collection not found after lifecycle update.",
      404,
    );
  }
  return updated;
}
