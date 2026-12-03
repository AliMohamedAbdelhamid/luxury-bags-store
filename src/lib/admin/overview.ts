import "server-only";

import { and, asc, desc, eq, lte, ne, or, sql } from "drizzle-orm";
import type { AppDatabase } from "@/db";
import {
  collections,
  products,
  productVariants,
  storeSettings,
  type AvailabilityStatus,
  type ProductStatus,
} from "@/db/schema";

export interface LowStockVariantItem {
  variantId: string;
  productId: string;
  productSlug: string;
  productNameEn: string;
  productStatus: ProductStatus;
  colorNameEn: string;
  colorHex: string;
  sku: string | null;
  stockQuantity: number;
  lowStockThreshold: number;
  availability: AvailabilityStatus;
}

export interface RecentProductUpdateItem {
  id: string;
  slug: string;
  nameEn: string;
  status: ProductStatus;
  availability: AvailabilityStatus;
  priceAmount: number;
  updatedAt: Date;
}

export interface LowStockStandaloneProductItem {
  productId: string;
  productSlug: string;
  productNameEn: string;
  productStatus: ProductStatus;
  sku: string | null;
  stockQuantity: number;
  lowStockThreshold: number;
  availability: AvailabilityStatus;
}

export interface AdminOverviewData {
  currency: string;
  counts: {
    totalProducts: number;
    publishedProducts: number;
    draftProducts: number;
    archivedProducts: number;
    totalCollections: number;
    visibleCollections: number;
    lowStockVariantsCount: number;
    lowStockStandaloneProductsCount?: number;
  };
  lowStockVariants: LowStockVariantItem[];
  lowStockStandaloneProducts?: LowStockStandaloneProductItem[];
  recentProducts: RecentProductUpdateItem[];
}

/**
 * Shared predicate for active variants needing inventory attention:
 * - Requires an active variant belonging to a non-archived product.
 * - Excludes `made_to_order` variants so low numeric stock never flags custom-order pieces.
 * - Flags variants at/below threshold or explicitly marked `low_stock` / `out_of_stock`.
 */
function buildLowStockVariantPredicate() {
  return and(
    eq(productVariants.isActive, true),
    ne(products.status, "archived"),
    ne(productVariants.availability, "made_to_order"),
    or(
      lte(productVariants.stockQuantity, productVariants.lowStockThreshold),
      eq(productVariants.availability, "low_stock"),
      eq(productVariants.availability, "out_of_stock"),
    ),
  );
}

/**
 * Queries real catalog, collection, variant low-stock, and recent product update
 * metrics from D1. Does not fabricate metrics or mutate existing storefront data.
 */
export async function queryAdminOverviewData(
  db: AppDatabase,
): Promise<AdminOverviewData> {
  const lowStockWhere = buildLowStockVariantPredicate();
  const standaloneLowStockWhere = and(
    ne(products.status, "archived"),
    ne(products.availability, "made_to_order"),
    sql`NOT EXISTS (SELECT 1 FROM ${productVariants} pv WHERE pv.product_id = ${products.id} AND pv.is_active = 1)`,
    or(
      lte(products.stockQuantity, products.lowStockThreshold),
      eq(products.availability, "low_stock"),
      eq(products.availability, "out_of_stock"),
    ),
  );

  const [
    productCountsRows,
    collectionCountsRow,
    settingsRow,
    lowStockCountRow,
    lowStockRows,
    standaloneLowStockCountRow,
    standaloneLowStockRows,
    recentRows,
  ] = await Promise.all([
    db
      .select({
        status: products.status,
        count: sql<number>`count(*)`,
      })
      .from(products)
      .groupBy(products.status)
      .all(),
    db
      .select({
        total: sql<number>`count(*)`,
        visible: sql<number>`coalesce(sum(case when ${collections.isVisible} = 1 and ${collections.archivedAt} is null then 1 else 0 end), 0)`,
      })
      .from(collections)
      .get(),
    db
      .select({ currency: storeSettings.currency })
      .from(storeSettings)
      .where(eq(storeSettings.id, "default"))
      .get(),
    db
      .select({
        count: sql<number>`count(*)`,
      })
      .from(productVariants)
      .innerJoin(products, eq(productVariants.productId, products.id))
      .where(lowStockWhere)
      .get(),
    db
      .select({
        variantId: productVariants.id,
        productId: products.id,
        productSlug: products.slug,
        productNameEn: products.nameEn,
        productStatus: products.status,
        colorNameEn: productVariants.colorNameEn,
        colorHex: productVariants.colorHex,
        sku: productVariants.sku,
        stockQuantity: productVariants.stockQuantity,
        lowStockThreshold: productVariants.lowStockThreshold,
        availability: productVariants.availability,
      })
      .from(productVariants)
      .innerJoin(products, eq(productVariants.productId, products.id))
      .where(lowStockWhere)
      .orderBy(asc(productVariants.stockQuantity), desc(productVariants.updatedAt))
      .limit(10)
      .all(),
    db
      .select({
        count: sql<number>`count(*)`,
      })
      .from(products)
      .where(standaloneLowStockWhere)
      .get(),
    db
      .select({
        productId: products.id,
        productSlug: products.slug,
        productNameEn: products.nameEn,
        productStatus: products.status,
        sku: products.sku,
        stockQuantity: products.stockQuantity,
        lowStockThreshold: products.lowStockThreshold,
        availability: products.availability,
      })
      .from(products)
      .where(standaloneLowStockWhere)
      .orderBy(asc(products.stockQuantity), desc(products.updatedAt))
      .limit(10)
      .all(),
    db
      .select({
        id: products.id,
        slug: products.slug,
        nameEn: products.nameEn,
        status: products.status,
        availability: products.availability,
        priceAmount: products.priceAmount,
        updatedAt: products.updatedAt,
      })
      .from(products)
      .orderBy(desc(products.updatedAt))
      .limit(6)
      .all(),
  ]);

  let publishedProducts = 0;
  let draftProducts = 0;
  let archivedProducts = 0;
  for (const row of productCountsRows) {
    const n = Number(row.count ?? 0);
    if (row.status === "published") publishedProducts += n;
    else if (row.status === "draft") draftProducts += n;
    else if (row.status === "archived") archivedProducts += n;
  }

  return {
    currency: settingsRow?.currency || "EGP",
    counts: {
      totalProducts: publishedProducts + draftProducts + archivedProducts,
      publishedProducts,
      draftProducts,
      archivedProducts,
      totalCollections: Number(collectionCountsRow?.total ?? 0),
      visibleCollections: Number(collectionCountsRow?.visible ?? 0),
      lowStockVariantsCount: Number(lowStockCountRow?.count ?? 0),
      lowStockStandaloneProductsCount: Number(standaloneLowStockCountRow?.count ?? 0),
    },
    lowStockVariants: lowStockRows,
    lowStockStandaloneProducts: standaloneLowStockRows,
    recentProducts: recentRows,
  };
}
