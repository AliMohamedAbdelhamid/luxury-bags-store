import "server-only";

import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, inArray, ne, notInArray, sql } from "drizzle-orm";
import type { AppDatabase } from "@/db";
import {
  collections,
  mediaAssets,
  productCollections,
  productImages,
  products,
  productVariants,
  storeSettings,
  type AvailabilityStatus,
  type ProductStatus,
} from "@/db/schema";
import type { MediaStorageProvider } from "@/lib/media/storage";
import { deleteMediaAssetIfUnreferenced } from "./media";
import {
  isProductLowStock,
  validateAdminProductPayload,
  type InventoryMode,
  type NormalizedAdminProductPayload,
} from "./product-validation";

export class AdminProductServiceError extends Error {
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
    this.name = "AdminProductServiceError";
    this.code = code;
    this.statusCode = statusCode;
    this.fieldErrors = fieldErrors;
  }
}

export type AdminProductSortKey =
  | "updated_desc"
  | "updated_asc"
  | "name_asc"
  | "price_asc"
  | "price_desc"
  | "stock_asc"
  | "sort_asc";

export interface AdminProductsListFilters {
  q?: string;
  status?: ProductStatus | "all";
  availability?: AvailabilityStatus | "all";
  collectionId?: string;
  sort?: AdminProductSortKey;
  page?: number;
  pageSize?: number;
}

export interface AdminProductCollectionOption {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  isVisible: boolean;
  isArchived: boolean;
}

export interface AdminProductListItem {
  id: string;
  slug: string;
  sku: string | null;
  status: ProductStatus;
  category: string | null;
  nameEn: string;
  nameAr: string;
  priceAmount: number;
  isFeatured: boolean;
  isBestSeller: boolean;
  isNewArrival: boolean;
  inventoryMode: InventoryMode;
  availability: AvailabilityStatus;
  effectiveStock: number;
  variantCount: number;
  activeVariantCount: number;
  hasLowStockWarning: boolean;
  sortOrder: number;
  publishedAt: Date | null;
  updatedAt: Date;
  coverImageUrl: string | null;
  collections: Array<{ id: string; nameEn: string }>;
}

export interface AdminProductsListResult {
  items: AdminProductListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  currency: string;
  collections: AdminProductCollectionOption[];
}

export interface AdminProductDetail {
  id: string;
  slug: string;
  sku: string | null;
  status: ProductStatus;
  category: string | null;
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  materialEn: string | null;
  materialAr: string | null;
  dimensionsEn: string | null;
  dimensionsAr: string | null;
  priceAmount: number;
  isFeatured: boolean;
  isBestSeller: boolean;
  isNewArrival: boolean;
  inventoryMode: InventoryMode;
  availability: AvailabilityStatus;
  stockQuantity: number;
  lowStockThreshold: number;
  sortOrder: number;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  collectionIds: string[];
  variants: Array<{
    id: string;
    colorNameEn: string;
    colorNameAr: string;
    colorHex: string;
    sku: string | null;
    stockQuantity: number;
    lowStockThreshold: number;
    availability: AvailabilityStatus;
    sortOrder: number;
    isActive: boolean;
  }>;
  images: Array<{
    id: string;
    mediaAssetId: string;
    variantId: string | null;
    url: string;
    fileName: string;
    altEn: string | null;
    altAr: string | null;
    width: number | null;
    height: number | null;
    sortOrder: number;
    isPrimary: boolean;
  }>;
}

export function parseAdminProductSort(
  raw: string | null | undefined,
): AdminProductSortKey {
  switch (raw) {
    case "updated_asc":
    case "name_asc":
    case "price_asc":
    case "price_desc":
    case "stock_asc":
    case "sort_asc":
      return raw;
    default:
      return "updated_desc";
  }
}

export async function queryAdminProductFormMeta(db: AppDatabase): Promise<{
  currency: string;
  collections: AdminProductCollectionOption[];
}> {
  const [settingsRow, collectionRows] = await Promise.all([
    db
      .select({ currency: storeSettings.currency })
      .from(storeSettings)
      .where(eq(storeSettings.id, "default"))
      .get(),
    db
      .select({
        id: collections.id,
        slug: collections.slug,
        nameEn: collections.nameEn,
        nameAr: collections.nameAr,
        isVisible: collections.isVisible,
        archivedAt: collections.archivedAt,
      })
      .from(collections)
      .orderBy(asc(collections.sortOrder), asc(collections.nameEn))
      .all(),
  ]);

  return {
    currency: settingsRow?.currency || "EGP",
    collections: collectionRows.map((col) => ({
      id: col.id,
      slug: col.slug,
      nameEn: col.nameEn,
      nameAr: col.nameAr,
      isVisible: col.isVisible,
      isArchived: Boolean(col.archivedAt),
    })),
  };
}

export async function queryAdminProductsList(
  db: AppDatabase,
  filters: AdminProductsListFilters = {},
): Promise<AdminProductsListResult> {
  const pageSize = Math.min(50, Math.max(1, Math.trunc(filters.pageSize ?? 12)));
  const requestedPage = Math.max(1, Math.trunc(filters.page ?? 1));
  const sortKey = parseAdminProductSort(filters.sort);

  const [meta, productRows, allVariants, allImages, allCollectionLinks] =
    await Promise.all([
      queryAdminProductFormMeta(db),
      db.select().from(products).orderBy(desc(products.updatedAt)).all(),
      db
        .select()
        .from(productVariants)
        .orderBy(asc(productVariants.sortOrder))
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
      db
        .select({
          productId: productCollections.productId,
          collectionId: collections.id,
          nameEn: collections.nameEn,
        })
        .from(productCollections)
        .innerJoin(collections, eq(productCollections.collectionId, collections.id))
        .orderBy(asc(collections.sortOrder))
        .all(),
    ]);

  const variantsByProduct = new Map<string, Array<typeof productVariants.$inferSelect>>();
  for (const variant of allVariants) {
    const list = variantsByProduct.get(variant.productId) ?? [];
    list.push(variant);
    variantsByProduct.set(variant.productId, list);
  }

  const coverByProduct = new Map<string, string>();
  for (const img of allImages) {
    if (!coverByProduct.has(img.productId) || img.isPrimary) {
      coverByProduct.set(img.productId, img.url);
    }
  }

  const collectionsByProduct = new Map<
    string,
    Array<{ id: string; nameEn: string }>
  >();
  for (const link of allCollectionLinks) {
    const list = collectionsByProduct.get(link.productId) ?? [];
    list.push({ id: link.collectionId, nameEn: link.nameEn });
    collectionsByProduct.set(link.productId, list);
  }

  const normalizedQuery = filters.q?.trim().toLowerCase() || "";
  const statusFilter = filters.status && filters.status !== "all" ? filters.status : null;
  const availabilityFilter =
    filters.availability && filters.availability !== "all"
      ? filters.availability
      : null;
  const collectionFilter =
    filters.collectionId && filters.collectionId !== "all"
      ? filters.collectionId
      : null;

  const hydrated: AdminProductListItem[] = [];
  for (const row of productRows) {
    const rowVariants = variantsByProduct.get(row.id) ?? [];
    const activeVariants = rowVariants.filter((variant) => variant.isActive);
    const inventoryMode: InventoryMode =
      activeVariants.length > 0 ? "variants" : "product";
    const effectiveStock =
      inventoryMode === "variants"
        ? activeVariants.reduce((sum, variant) => sum + variant.stockQuantity, 0)
        : row.stockQuantity;
    const rowCollections = collectionsByProduct.get(row.id) ?? [];

    if (statusFilter && row.status !== statusFilter) {
      continue;
    }
    if (availabilityFilter && row.availability !== availabilityFilter) {
      continue;
    }
    if (collectionFilter === "none" && rowCollections.length > 0) {
      continue;
    }
    if (
      collectionFilter &&
      collectionFilter !== "none" &&
      !rowCollections.some((col) => col.id === collectionFilter)
    ) {
      continue;
    }
    if (normalizedQuery) {
      const matchesProduct =
        row.nameEn.toLowerCase().includes(normalizedQuery) ||
        row.nameAr.toLowerCase().includes(normalizedQuery) ||
        row.slug.toLowerCase().includes(normalizedQuery) ||
        (row.sku?.toLowerCase().includes(normalizedQuery) ?? false) ||
        (row.category?.toLowerCase().includes(normalizedQuery) ?? false);
      const matchesVariantSku = rowVariants.some(
        (variant) => variant.sku?.toLowerCase().includes(normalizedQuery) ?? false,
      );
      if (!matchesProduct && !matchesVariantSku) {
        continue;
      }
    }

    hydrated.push({
      id: row.id,
      slug: row.slug,
      sku: row.sku,
      status: row.status,
      category: row.category,
      nameEn: row.nameEn,
      nameAr: row.nameAr,
      priceAmount: row.priceAmount,
      isFeatured: row.isFeatured,
      isBestSeller: row.isBestSeller,
      isNewArrival: row.isNewArrival,
      inventoryMode,
      availability: row.availability,
      effectiveStock,
      variantCount: rowVariants.length,
      activeVariantCount: activeVariants.length,
      hasLowStockWarning: isProductLowStock({
        status: row.status,
        availability: row.availability,
        stockQuantity: row.stockQuantity,
        lowStockThreshold: row.lowStockThreshold,
        variants: rowVariants,
      }),
      sortOrder: row.sortOrder,
      publishedAt: row.publishedAt,
      updatedAt: row.updatedAt,
      coverImageUrl: coverByProduct.get(row.id) ?? null,
      collections: rowCollections,
    });
  }

  hydrated.sort((a, b) => {
    switch (sortKey) {
      case "updated_asc":
        return a.updatedAt.getTime() - b.updatedAt.getTime();
      case "name_asc":
        return a.nameEn.localeCompare(b.nameEn);
      case "price_asc":
        return a.priceAmount - b.priceAmount || a.nameEn.localeCompare(b.nameEn);
      case "price_desc":
        return b.priceAmount - a.priceAmount || a.nameEn.localeCompare(b.nameEn);
      case "stock_asc":
        return a.effectiveStock - b.effectiveStock || a.nameEn.localeCompare(b.nameEn);
      case "sort_asc":
        return a.sortOrder - b.sortOrder || b.updatedAt.getTime() - a.updatedAt.getTime();
      case "updated_desc":
      default:
        return b.updatedAt.getTime() - a.updatedAt.getTime();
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
    currency: meta.currency,
    collections: meta.collections,
  };
}

export async function queryAdminProductDetail(
  db: AppDatabase,
  productId: string,
): Promise<AdminProductDetail | null> {
  const row = await db
    .select()
    .from(products)
    .where(eq(products.id, productId))
    .get();

  if (!row) {
    return null;
  }

  const [variantRows, imageRows, collectionRows] = await Promise.all([
    db
      .select()
      .from(productVariants)
      .where(eq(productVariants.productId, productId))
      .orderBy(asc(productVariants.sortOrder))
      .all(),
    db
      .select({
        id: productImages.id,
        mediaAssetId: productImages.mediaAssetId,
        variantId: productImages.variantId,
        sortOrder: productImages.sortOrder,
        isPrimary: productImages.isPrimary,
        url: mediaAssets.url,
        fileName: mediaAssets.fileName,
        altEn: mediaAssets.altEn,
        altAr: mediaAssets.altAr,
        width: mediaAssets.width,
        height: mediaAssets.height,
      })
      .from(productImages)
      .innerJoin(mediaAssets, eq(productImages.mediaAssetId, mediaAssets.id))
      .where(eq(productImages.productId, productId))
      .orderBy(asc(productImages.sortOrder))
      .all(),
    db
      .select({ collectionId: productCollections.collectionId })
      .from(productCollections)
      .where(eq(productCollections.productId, productId))
      .all(),
  ]);

  return {
    id: row.id,
    slug: row.slug,
    sku: row.sku,
    status: row.status,
    category: row.category,
    nameEn: row.nameEn,
    nameAr: row.nameAr,
    descriptionEn: row.descriptionEn,
    descriptionAr: row.descriptionAr,
    materialEn: row.materialEn,
    materialAr: row.materialAr,
    dimensionsEn: row.dimensionsEn,
    dimensionsAr: row.dimensionsAr,
    priceAmount: row.priceAmount,
    isFeatured: row.isFeatured,
    isBestSeller: row.isBestSeller,
    isNewArrival: row.isNewArrival,
    inventoryMode: variantRows.length > 0 ? "variants" : "product",
    availability: row.availability,
    stockQuantity: row.stockQuantity,
    lowStockThreshold: row.lowStockThreshold,
    sortOrder: row.sortOrder,
    publishedAt: row.publishedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    collectionIds: collectionRows.map((c) => c.collectionId),
    variants: variantRows.map((v) => ({
      id: v.id,
      colorNameEn: v.colorNameEn,
      colorNameAr: v.colorNameAr,
      colorHex: v.colorHex,
      sku: v.sku,
      stockQuantity: v.stockQuantity,
      lowStockThreshold: v.lowStockThreshold,
      availability: v.availability,
      sortOrder: v.sortOrder,
      isActive: v.isActive,
    })),
    images: imageRows,
  };
}

async function assertUniqueSlugAndSkus(
  db: AppDatabase,
  payload: NormalizedAdminProductPayload,
  excludeProductId?: string,
): Promise<void> {
  const fieldErrors: Record<string, string> = {};

  const existingSlug = await db
    .select({ id: products.id })
    .from(products)
    .where(
      excludeProductId
        ? and(eq(products.slug, payload.slug), ne(products.id, excludeProductId))
        : eq(products.slug, payload.slug),
    )
    .get();

  if (existingSlug) {
    fieldErrors.slug = `Slug "${payload.slug}" is already used by another product.`;
  }

  const skuTargets: Array<{ sku: string; fieldKey: string }> = [];
  if (payload.sku) {
    skuTargets.push({ sku: payload.sku, fieldKey: "sku" });
  }
  payload.variants.forEach((variant, index) => {
    if (variant.sku) {
      skuTargets.push({ sku: variant.sku, fieldKey: `variants.${index}.sku` });
    }
  });

  if (skuTargets.length > 0) {
    const lowerSkus = skuTargets.map((item) => item.sku.toLowerCase());
    const [matchingProducts, matchingVariants] = await Promise.all([
      db
        .select({ id: products.id, sku: products.sku })
        .from(products)
        .where(
          excludeProductId
            ? and(
                ne(products.id, excludeProductId),
                sql`lower(${products.sku}) IN (${sql.join(
                  lowerSkus.map((s) => sql`${s}`),
                  sql`, `,
                )})`,
              )
            : sql`lower(${products.sku}) IN (${sql.join(
                lowerSkus.map((s) => sql`${s}`),
                sql`, `,
              )})`,
        )
        .all(),
      db
        .select({
          id: productVariants.id,
          productId: productVariants.productId,
          sku: productVariants.sku,
        })
        .from(productVariants)
        .where(
          excludeProductId
            ? and(
                ne(productVariants.productId, excludeProductId),
                sql`lower(${productVariants.sku}) IN (${sql.join(
                  lowerSkus.map((s) => sql`${s}`),
                  sql`, `,
                )})`,
              )
            : sql`lower(${productVariants.sku}) IN (${sql.join(
                lowerSkus.map((s) => sql`${s}`),
                sql`, `,
              )})`,
        )
        .all(),
    ]);

    const takenSkus = new Set<string>();
    for (const row of matchingProducts) {
      if (row.sku) takenSkus.add(row.sku.toLowerCase());
    }
    for (const row of matchingVariants) {
      if (row.sku) takenSkus.add(row.sku.toLowerCase());
    }

    for (const target of skuTargets) {
      if (takenSkus.has(target.sku.toLowerCase())) {
        fieldErrors[target.fieldKey] =
          `SKU "${target.sku}" is already assigned to another product or variant.`;
      }
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    throw new AdminProductServiceError(
      "CONFLICT",
      "Slug or SKU conflicts with an existing catalog record.",
      409,
      fieldErrors,
    );
  }
}

async function assertReferencesExist(
  db: AppDatabase,
  payload: NormalizedAdminProductPayload,
): Promise<void> {
  if (payload.collectionIds.length > 0) {
    const foundCols = await db
      .select({ id: collections.id })
      .from(collections)
      .where(inArray(collections.id, payload.collectionIds))
      .all();
    if (foundCols.length !== payload.collectionIds.length) {
      throw new AdminProductServiceError(
        "VALIDATION_ERROR",
        "One or more selected collections no longer exist.",
        400,
        { collectionIds: "One or more selected collections were not found." },
      );
    }
  }

  if (payload.images.length > 0) {
    const assetIds = payload.images.map((img) => img.mediaAssetId);
    const foundAssets = await db
      .select({ id: mediaAssets.id })
      .from(mediaAssets)
      .where(inArray(mediaAssets.id, assetIds))
      .all();
    if (foundAssets.length !== assetIds.length) {
      throw new AdminProductServiceError(
        "VALIDATION_ERROR",
        "One or more uploaded images were not found in media storage.",
        400,
        { images: "One or more referenced images no longer exist." },
      );
    }
  }
}

export async function createAdminProduct(
  db: AppDatabase,
  rawInput: unknown,
): Promise<AdminProductDetail> {
  const validated = validateAdminProductPayload(rawInput);
  if (!validated.ok) {
    throw new AdminProductServiceError(
      "VALIDATION_ERROR",
      validated.message,
      400,
      validated.fieldErrors,
    );
  }

  const payload = validated.data;
  await Promise.all([
    assertUniqueSlugAndSkus(db, payload),
    assertReferencesExist(db, payload),
  ]);

  const productId = randomUUID();
  const now = new Date();
  const publishedAt = payload.status === "published" ? now : null;

  await db
    .insert(products)
    .values({
      id: productId,
      slug: payload.slug,
      sku: payload.sku,
      status: payload.status,
      category: payload.category,
      nameEn: payload.nameEn,
      nameAr: payload.nameAr,
      descriptionEn: payload.descriptionEn,
      descriptionAr: payload.descriptionAr,
      materialEn: payload.materialEn,
      materialAr: payload.materialAr,
      dimensionsEn: payload.dimensionsEn,
      dimensionsAr: payload.dimensionsAr,
      priceAmount: payload.priceAmount,
      isFeatured: payload.isFeatured,
      isBestSeller: payload.isBestSeller,
      isNewArrival: payload.isNewArrival,
      availability: payload.availability,
      stockQuantity: payload.stockQuantity,
      lowStockThreshold: payload.lowStockThreshold,
      sortOrder: payload.sortOrder,
      publishedAt,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  const variantIdMap = new Map<string, string>();
  for (const variant of payload.variants) {
    const serverVariantId = randomUUID();
    if (variant.id) {
      variantIdMap.set(variant.id, serverVariantId);
    }
    await db
      .insert(productVariants)
      .values({
        id: serverVariantId,
        productId,
        colorNameEn: variant.colorNameEn,
        colorNameAr: variant.colorNameAr,
        colorHex: variant.colorHex,
        sku: variant.sku,
        stockQuantity: variant.stockQuantity,
        lowStockThreshold: variant.lowStockThreshold,
        availability: variant.availability,
        sortOrder: variant.sortOrder,
        isActive: variant.isActive,
        createdAt: now,
        updatedAt: now,
      })
      .run();
  }

  for (const [i, collectionId] of payload.collectionIds.entries()) {
    await db
      .insert(productCollections)
      .values({
        productId,
        collectionId,
        sortOrder: i,
      })
      .run();
  }

  for (const img of payload.images) {
    const resolvedVariantId = img.variantId
      ? (variantIdMap.get(img.variantId) ?? null)
      : null;

    if (img.altEn !== null || img.altAr !== null) {
      await db
        .update(mediaAssets)
        .set({
          altEn: img.altEn,
          altAr: img.altAr,
          updatedAt: now,
        })
        .where(eq(mediaAssets.id, img.mediaAssetId))
        .run();
    }

    await db
      .insert(productImages)
      .values({
        id: randomUUID(),
        productId,
        mediaAssetId: img.mediaAssetId,
        variantId: resolvedVariantId,
        sortOrder: img.sortOrder,
        isPrimary: img.isPrimary,
        createdAt: now,
      })
      .run();
  }

  const created = await queryAdminProductDetail(db, productId);
  if (!created) {
    throw new AdminProductServiceError("INTERNAL_ERROR", "Created product could not be reloaded.", 500);
  }
  return created;
}

export async function updateAdminProduct(
  db: AppDatabase,
  productId: string,
  rawInput: unknown,
  storage?: MediaStorageProvider | null,
): Promise<AdminProductDetail> {
  const existing = await db
    .select()
    .from(products)
    .where(eq(products.id, productId))
    .get();

  if (!existing) {
    throw new AdminProductServiceError("NOT_FOUND", "Product not found.", 404);
  }

  const validated = validateAdminProductPayload(rawInput);
  if (!validated.ok) {
    throw new AdminProductServiceError(
      "VALIDATION_ERROR",
      validated.message,
      400,
      validated.fieldErrors,
    );
  }

  const payload = validated.data;
  await Promise.all([
    assertUniqueSlugAndSkus(db, payload, productId),
    assertReferencesExist(db, payload),
  ]);

  const [existingVariants, existingImages] = await Promise.all([
    db
      .select({ id: productVariants.id })
      .from(productVariants)
      .where(eq(productVariants.productId, productId))
      .all(),
    db
      .select({ mediaAssetId: productImages.mediaAssetId })
      .from(productImages)
      .where(eq(productImages.productId, productId))
      .all(),
  ]);

  const existingVariantIds = new Set(existingVariants.map((v) => v.id));
  const now = new Date();
  const publishedAt =
    payload.status === "published" ? (existing.publishedAt ?? now) : existing.publishedAt;

  await db
    .update(products)
    .set({
      slug: payload.slug,
      sku: payload.sku,
      status: payload.status,
      category: payload.category,
      nameEn: payload.nameEn,
      nameAr: payload.nameAr,
      descriptionEn: payload.descriptionEn,
      descriptionAr: payload.descriptionAr,
      materialEn: payload.materialEn,
      materialAr: payload.materialAr,
      dimensionsEn: payload.dimensionsEn,
      dimensionsAr: payload.dimensionsAr,
      priceAmount: payload.priceAmount,
      isFeatured: payload.isFeatured,
      isBestSeller: payload.isBestSeller,
      isNewArrival: payload.isNewArrival,
      availability: payload.availability,
      stockQuantity: payload.stockQuantity,
      lowStockThreshold: payload.lowStockThreshold,
      sortOrder: payload.sortOrder,
      publishedAt,
      updatedAt: now,
    })
    .where(eq(products.id, productId))
    .run();

  // Clear product_images first so deleted variants or removed images detach cleanly.
  await db
    .delete(productImages)
    .where(eq(productImages.productId, productId))
    .run();

  const retainedVariantIds: string[] = [];
  const variantIdMap = new Map<string, string>();
  for (const variant of payload.variants) {
    if (variant.id && existingVariantIds.has(variant.id)) {
      retainedVariantIds.push(variant.id);
      variantIdMap.set(variant.id, variant.id);
    }
  }

  if (retainedVariantIds.length === 0) {
    await db
      .delete(productVariants)
      .where(eq(productVariants.productId, productId))
      .run();
  } else {
    await db
      .delete(productVariants)
      .where(
        and(
          eq(productVariants.productId, productId),
          notInArray(productVariants.id, retainedVariantIds),
        ),
      )
      .run();
    // Clear existing SKUs momentarily so swapping SKUs between variants never hits UNIQUE transiently.
    await db
      .update(productVariants)
      .set({ sku: null })
      .where(eq(productVariants.productId, productId))
      .run();
  }

  for (const variant of payload.variants) {
    if (variant.id && existingVariantIds.has(variant.id)) {
      await db
        .update(productVariants)
        .set({
          colorNameEn: variant.colorNameEn,
          colorNameAr: variant.colorNameAr,
          colorHex: variant.colorHex,
          sku: variant.sku,
          stockQuantity: variant.stockQuantity,
          lowStockThreshold: variant.lowStockThreshold,
          availability: variant.availability,
          sortOrder: variant.sortOrder,
          isActive: variant.isActive,
          updatedAt: now,
        })
        .where(eq(productVariants.id, variant.id))
        .run();
    } else {
      const serverVariantId = randomUUID();
      if (variant.id) {
        variantIdMap.set(variant.id, serverVariantId);
      }
      await db
        .insert(productVariants)
        .values({
          id: serverVariantId,
          productId,
          colorNameEn: variant.colorNameEn,
          colorNameAr: variant.colorNameAr,
          colorHex: variant.colorHex,
          sku: variant.sku,
          stockQuantity: variant.stockQuantity,
          lowStockThreshold: variant.lowStockThreshold,
          availability: variant.availability,
          sortOrder: variant.sortOrder,
          isActive: variant.isActive,
          createdAt: now,
          updatedAt: now,
        })
        .run();
    }
  }

  await db
    .delete(productCollections)
    .where(eq(productCollections.productId, productId))
    .run();

  for (const [i, collectionId] of payload.collectionIds.entries()) {
    await db
      .insert(productCollections)
      .values({
        productId,
        collectionId,
        sortOrder: i,
      })
      .run();
  }

  const nextAssetIds = new Set<string>();
  for (const img of payload.images) {
    nextAssetIds.add(img.mediaAssetId);
    const resolvedVariantId = img.variantId
      ? (variantIdMap.get(img.variantId) ?? null)
      : null;

    if (img.altEn !== null || img.altAr !== null) {
      await db
        .update(mediaAssets)
        .set({
          altEn: img.altEn,
          altAr: img.altAr,
          updatedAt: now,
        })
        .where(eq(mediaAssets.id, img.mediaAssetId))
        .run();
    }

    await db
      .insert(productImages)
      .values({
        id: randomUUID(),
        productId,
        mediaAssetId: img.mediaAssetId,
        variantId: resolvedVariantId,
        sortOrder: img.sortOrder,
        isPrimary: img.isPrimary,
        createdAt: now,
      })
      .run();
  }

  const removedAssetIds = Array.from(
    new Set(
      existingImages
        .map((row) => row.mediaAssetId)
        .filter((assetId) => !nextAssetIds.has(assetId)),
    ),
  );
  for (const removedAssetId of removedAssetIds) {
    await deleteMediaAssetIfUnreferenced(db, removedAssetId, storage);
  }

  const updated = await queryAdminProductDetail(db, productId);
  if (!updated) {
    throw new AdminProductServiceError("NOT_FOUND", "Updated product could not be reloaded.", 404);
  }
  return updated;
}

export async function updateAdminProductStatus(
  db: AppDatabase,
  productId: string,
  nextStatus: ProductStatus,
): Promise<AdminProductDetail> {
  if (!["draft", "published", "archived"].includes(nextStatus)) {
    throw new AdminProductServiceError("VALIDATION_ERROR", "Invalid product status.", 400);
  }

  const existing = await queryAdminProductDetail(db, productId);
  if (!existing) {
    throw new AdminProductServiceError("NOT_FOUND", "Product not found.", 404);
  }

  if (nextStatus === "published") {
    if (!existing.nameEn.trim() || !existing.nameAr.trim() || !existing.slug.trim()) {
      throw new AdminProductServiceError(
        "VALIDATION_ERROR",
        "Product must have English name, Arabic name, and slug before publishing.",
        400,
      );
    }
    if (
      existing.inventoryMode === "variants" &&
      !existing.variants.some((variant) => variant.isActive)
    ) {
      throw new AdminProductServiceError(
        "VALIDATION_ERROR",
        "Variant-mode products require at least one active variant before publishing.",
        400,
      );
    }
  }

  const now = new Date();
  await db
    .update(products)
    .set({
      status: nextStatus,
      publishedAt:
        nextStatus === "published" ? (existing.publishedAt ?? now) : existing.publishedAt,
      updatedAt: now,
    })
    .where(eq(products.id, productId))
    .run();

  const updated = await queryAdminProductDetail(db, productId);
  if (!updated) {
    throw new AdminProductServiceError("NOT_FOUND", "Product not found after status update.", 404);
  }
  return updated;
}
