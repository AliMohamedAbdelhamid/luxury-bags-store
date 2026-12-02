import { sql } from "drizzle-orm";
import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";

const timestampMsNow = sql`(cast(unixepoch('subsecond') * 1000 as integer))`;

export const PRODUCT_STATUSES = ["draft", "published", "archived"] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export const AVAILABILITY_STATUSES = [
  "in_stock",
  "low_stock",
  "made_to_order",
  "out_of_stock",
] as const;
export type AvailabilityStatus = (typeof AVAILABILITY_STATUSES)[number];

/**
 * Provider-independent media metadata stored in D1. Actual image binaries live in ImageKit.
 */
export const mediaAssets = sqliteTable(
  "media_assets",
  {
    id: text("id").primaryKey(),
    provider: text("provider").notNull().default("imagekit"),
    providerFileId: text("provider_file_id").notNull().unique(),
    url: text("url").notNull(),
    filePath: text("file_path").notNull(),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    width: integer("width"),
    height: integer("height"),
    altEn: text("alt_en"),
    altAr: text("alt_ar"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(timestampMsNow),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .default(timestampMsNow)
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("media_assets_provider_idx").on(table.provider),
    index("media_assets_file_path_idx").on(table.filePath),
  ],
);

export const collections = sqliteTable(
  "collections",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    nameEn: text("name_en").notNull(),
    nameAr: text("name_ar").notNull(),
    descriptionEn: text("description_en"),
    descriptionAr: text("description_ar"),
    coverMediaId: text("cover_media_id").references(() => mediaAssets.id, {
      onDelete: "set null",
    }),
    bannerMediaId: text("banner_media_id").references(() => mediaAssets.id, {
      onDelete: "set null",
    }),
    sortOrder: integer("sort_order").notNull().default(0),
    isVisible: integer("is_visible", { mode: "boolean" }).notNull().default(false),
    archivedAt: integer("archived_at", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(timestampMsNow),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .default(timestampMsNow)
      .$onUpdate(() => new Date()),
  },
  (table) => [index("collections_visible_sort_idx").on(table.isVisible, table.sortOrder)],
);

export const products = sqliteTable(
  "products",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    sku: text("sku").unique(),
    status: text("status", { enum: PRODUCT_STATUSES }).notNull().default("draft"),
    category: text("category"),
    nameEn: text("name_en").notNull(),
    nameAr: text("name_ar").notNull(),
    descriptionEn: text("description_en").notNull().default(""),
    descriptionAr: text("description_ar").notNull().default(""),
    materialEn: text("material_en"),
    materialAr: text("material_ar"),
    dimensionsEn: text("dimensions_en"),
    dimensionsAr: text("dimensions_ar"),
    /** Price stored in integer currency units (or minor units consistently) to avoid float drift. */
    priceAmount: integer("price_amount").notNull(),
    isFeatured: integer("is_featured", { mode: "boolean" }).notNull().default(false),
    isBestSeller: integer("is_best_seller", { mode: "boolean" }).notNull().default(false),
    isNewArrival: integer("is_new_arrival", { mode: "boolean" }).notNull().default(false),
    availability: text("availability", { enum: AVAILABILITY_STATUSES })
      .notNull()
      .default("in_stock"),
    stockQuantity: integer("stock_quantity").notNull().default(0),
    lowStockThreshold: integer("low_stock_threshold").notNull().default(2),
    sortOrder: integer("sort_order").notNull().default(0),
    publishedAt: integer("published_at", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(timestampMsNow),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .default(timestampMsNow)
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("products_status_sort_idx").on(table.status, table.sortOrder),
    index("products_featured_idx").on(table.isFeatured),
    index("products_bestseller_idx").on(table.isBestSeller),
    index("products_new_arrival_idx").on(table.isNewArrival),
  ],
);

export const productCollections = sqliteTable(
  "product_collections",
  {
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    collectionId: text("collection_id")
      .notNull()
      .references(() => collections.id, { onDelete: "cascade" }),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [
    primaryKey({ columns: [table.productId, table.collectionId] }),
    index("product_collections_collection_idx").on(table.collectionId, table.sortOrder),
  ],
);

/**
 * Product color variants and single-store inventory tracking.
 */
export const productVariants = sqliteTable(
  "product_variants",
  {
    id: text("id").primaryKey(),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    colorNameEn: text("color_name_en").notNull(),
    colorNameAr: text("color_name_ar").notNull(),
    colorHex: text("color_hex").notNull(),
    sku: text("sku").unique(),
    stockQuantity: integer("stock_quantity").notNull().default(0),
    lowStockThreshold: integer("low_stock_threshold").notNull().default(2),
    availability: text("availability", { enum: AVAILABILITY_STATUSES })
      .notNull()
      .default("in_stock"),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(timestampMsNow),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .default(timestampMsNow)
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("product_variants_product_sort_idx").on(table.productId, table.sortOrder),
    index("product_variants_stock_idx").on(table.stockQuantity),
  ],
);

export const productImages = sqliteTable(
  "product_images",
  {
    id: text("id").primaryKey(),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    mediaAssetId: text("media_asset_id")
      .notNull()
      .references(() => mediaAssets.id, { onDelete: "restrict" }),
    variantId: text("variant_id").references(() => productVariants.id, {
      onDelete: "set null",
    }),
    sortOrder: integer("sort_order").notNull().default(0),
    isPrimary: integer("is_primary", { mode: "boolean" }).notNull().default(false),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().default(timestampMsNow),
  },
  (table) => [
    index("product_images_product_sort_idx").on(table.productId, table.sortOrder),
    index("product_images_media_idx").on(table.mediaAssetId),
  ],
);

export type MediaAssetRecord = typeof mediaAssets.$inferSelect;
export type CollectionRecord = typeof collections.$inferSelect;
export type ProductRecord = typeof products.$inferSelect;
export type ProductVariantRecord = typeof productVariants.$inferSelect;
export type ProductImageRecord = typeof productImages.$inferSelect;
