import "server-only";

import { and, asc, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { cache } from "react";
import { createDb, getDb, type AppDatabase } from "@/db";
import {
  collections,
  mediaAssets,
  productCollections,
  productImages,
  products,
  productVariants,
  siteContent,
  storeSettings,
  type AvailabilityStatus,
  type SupportedLanguage,
} from "@/db/schema";

export interface StorefrontMediaItem {
  id: string;
  url: string;
  altEn: string | null;
  altAr: string | null;
  width: number | null;
  height: number | null;
}

export interface StorefrontVariantItem {
  id: string;
  colorNameEn: string;
  colorNameAr: string;
  colorHex: string;
  sku: string | null;
  availability: AvailabilityStatus;
  sortOrder: number;
}

export interface StorefrontProductImageItem {
  id: string;
  variantId: string | null;
  isPrimary: boolean;
  sortOrder: number;
  media: StorefrontMediaItem;
}

export interface StorefrontProductSummary {
  id: string;
  slug: string;
  sku: string | null;
  category: string | null;
  nameEn: string;
  nameAr: string;
  priceAmount: number;
  isFeatured: boolean;
  isBestSeller: boolean;
  isNewArrival: boolean;
  availability: AvailabilityStatus;
  sortOrder: number;
  publishedAt: Date | null;
  createdAt: Date;
  coverImage: StorefrontMediaItem | null;
  variants: StorefrontVariantItem[];
}

export interface StorefrontProductDetail extends StorefrontProductSummary {
  descriptionEn: string;
  descriptionAr: string;
  materialEn: string | null;
  materialAr: string | null;
  dimensionsEn: string | null;
  dimensionsAr: string | null;
  images: StorefrontProductImageItem[];
  collections: Array<{
    id: string;
    slug: string;
    nameEn: string;
    nameAr: string;
  }>;
}

export interface StorefrontCollectionSummary {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  descriptionEn: string | null;
  descriptionAr: string | null;
  sortOrder: number;
  coverImage: StorefrontMediaItem | null;
  bannerImage: StorefrontMediaItem | null;
  productCount: number;
}

export interface StorefrontSettingsData {
  brandNameEn: string;
  brandNameAr: string;
  brandDescriptionEn: string | null;
  brandDescriptionAr: string | null;
  logo: StorefrontMediaItem | null;
  favicon: StorefrontMediaItem | null;
  ogImage: StorefrontMediaItem | null;
  whatsappNumber: string | null;
  instagramUrl: string | null;
  tiktokUrl: string | null;
  facebookUrl: string | null;
  contactEmail: string | null;
  contactLocationEn: string | null;
  contactLocationAr: string | null;
  seoTitleEn: string | null;
  seoTitleAr: string | null;
  seoDescriptionEn: string | null;
  seoDescriptionAr: string | null;
  currency: string;
  defaultLanguage: SupportedLanguage;
  supportedLanguages: SupportedLanguage[];
}

export interface StorefrontSiteContentData {
  announcementEn: string | null;
  announcementAr: string | null;
  showAnnouncement: boolean;
  heroTitleEn: string | null;
  heroTitleAr: string | null;
  heroDescriptionEn: string | null;
  heroDescriptionAr: string | null;
  heroCtaTextEn: string | null;
  heroCtaTextAr: string | null;
  heroCtaHref: string | null;
  heroImage: StorefrontMediaItem | null;
  showFeaturedCollections: boolean;
  showCategories: boolean;
  showBestSellers: boolean;
  showNewArrivals: boolean;
  showBrandStory: boolean;
  showCraftsmanship: boolean;
  showInstagramGallery: boolean;
  brandStoryTitleEn: string | null;
  brandStoryTitleAr: string | null;
  brandStoryBodyEn: string | null;
  brandStoryBodyAr: string | null;
  craftsmanshipTitleEn: string | null;
  craftsmanshipTitleAr: string | null;
  craftsmanshipBodyEn: string | null;
  craftsmanshipBodyAr: string | null;
  aboutTitleEn: string | null;
  aboutTitleAr: string | null;
  aboutBodyEn: string | null;
  aboutBodyAr: string | null;
  instagramGalleryUrls: string[];
  homeSeoTitleEn: string | null;
  homeSeoTitleAr: string | null;
  homeSeoDescriptionEn: string | null;
  homeSeoDescriptionAr: string | null;
  productsSeoTitleEn: string | null;
  productsSeoTitleAr: string | null;
  productsSeoDescriptionEn: string | null;
  productsSeoDescriptionAr: string | null;
  collectionsSeoTitleEn: string | null;
  collectionsSeoTitleAr: string | null;
  collectionsSeoDescriptionEn: string | null;
  collectionsSeoDescriptionAr: string | null;
  aboutSeoTitleEn: string | null;
  aboutSeoTitleAr: string | null;
  aboutSeoDescriptionEn: string | null;
  aboutSeoDescriptionAr: string | null;
  contactSeoTitleEn: string | null;
  contactSeoTitleAr: string | null;
  contactSeoDescriptionEn: string | null;
  contactSeoDescriptionAr: string | null;
}

const DEFAULT_SETTINGS: StorefrontSettingsData = {
  brandNameEn: "Placeholder Brand",
  brandNameAr: "اسم العلامة التجريبي",
  brandDescriptionEn: null,
  brandDescriptionAr: null,
  logo: null,
  favicon: null,
  ogImage: null,
  whatsappNumber: null,
  instagramUrl: null,
  tiktokUrl: null,
  facebookUrl: null,
  contactEmail: null,
  contactLocationEn: null,
  contactLocationAr: null,
  seoTitleEn: null,
  seoTitleAr: null,
  seoDescriptionEn: null,
  seoDescriptionAr: null,
  currency: "EGP",
  defaultLanguage: "en",
  supportedLanguages: ["en", "ar"],
};

const DEFAULT_SITE_CONTENT: StorefrontSiteContentData = {
  announcementEn: null,
  announcementAr: null,
  showAnnouncement: true,
  heroTitleEn: null,
  heroTitleAr: null,
  heroDescriptionEn: null,
  heroDescriptionAr: null,
  heroCtaTextEn: null,
  heroCtaTextAr: null,
  heroCtaHref: null,
  heroImage: null,
  showFeaturedCollections: true,
  showCategories: true,
  showBestSellers: true,
  showNewArrivals: true,
  showBrandStory: true,
  showCraftsmanship: true,
  showInstagramGallery: true,
  brandStoryTitleEn: null,
  brandStoryTitleAr: null,
  brandStoryBodyEn: null,
  brandStoryBodyAr: null,
  craftsmanshipTitleEn: null,
  craftsmanshipTitleAr: null,
  craftsmanshipBodyEn: null,
  craftsmanshipBodyAr: null,
  aboutTitleEn: null,
  aboutTitleAr: null,
  aboutBodyEn: null,
  aboutBodyAr: null,
  instagramGalleryUrls: [],
  homeSeoTitleEn: null,
  homeSeoTitleAr: null,
  homeSeoDescriptionEn: null,
  homeSeoDescriptionAr: null,
  productsSeoTitleEn: null,
  productsSeoTitleAr: null,
  productsSeoDescriptionEn: null,
  productsSeoDescriptionAr: null,
  collectionsSeoTitleEn: null,
  collectionsSeoTitleAr: null,
  collectionsSeoDescriptionEn: null,
  collectionsSeoDescriptionAr: null,
  aboutSeoTitleEn: null,
  aboutSeoTitleAr: null,
  aboutSeoDescriptionEn: null,
  aboutSeoDescriptionAr: null,
  contactSeoTitleEn: null,
  contactSeoTitleAr: null,
  contactSeoDescriptionEn: null,
  contactSeoDescriptionAr: null,
};

const PRODUCT_SUMMARY_COLUMNS = {
  id: products.id,
  slug: products.slug,
  sku: products.sku,
  category: products.category,
  nameEn: products.nameEn,
  nameAr: products.nameAr,
  priceAmount: products.priceAmount,
  isFeatured: products.isFeatured,
  isBestSeller: products.isBestSeller,
  isNewArrival: products.isNewArrival,
  availability: products.availability,
  sortOrder: products.sortOrder,
  publishedAt: products.publishedAt,
  createdAt: products.createdAt,
};

const VARIANT_SUMMARY_COLUMNS = {
  id: productVariants.id,
  productId: productVariants.productId,
  colorNameEn: productVariants.colorNameEn,
  colorNameAr: productVariants.colorNameAr,
  colorHex: productVariants.colorHex,
  sku: productVariants.sku,
  availability: productVariants.availability,
  sortOrder: productVariants.sortOrder,
};

const MEDIA_SUMMARY_COLUMNS = {
  id: mediaAssets.id,
  url: mediaAssets.url,
  altEn: mediaAssets.altEn,
  altAr: mediaAssets.altAr,
  width: mediaAssets.width,
  height: mediaAssets.height,
};

type ProductSummaryRow = {
  id: string;
  slug: string;
  sku: string | null;
  category: string | null;
  nameEn: string;
  nameAr: string;
  priceAmount: number;
  isFeatured: boolean;
  isBestSeller: boolean;
  isNewArrival: boolean;
  availability: AvailabilityStatus;
  sortOrder: number;
  publishedAt: Date | null;
  createdAt: Date;
};

function toMediaItem(
  row:
    | {
        id: string;
        url: string;
        altEn: string | null;
        altAr: string | null;
        width: number | null;
        height: number | null;
      }
    | null
    | undefined,
): StorefrontMediaItem | null {
  if (!row) {
    return null;
  }
  return {
    id: row.id,
    url: row.url,
    altEn: row.altEn,
    altAr: row.altAr,
    width: row.width,
    height: row.height,
  };
}

async function fetchMediaMap(
  db: AppDatabase,
  rawIds: Array<string | null | undefined>,
): Promise<Map<string, StorefrontMediaItem>> {
  const mediaIds = Array.from(
    new Set(rawIds.filter((id): id is string => Boolean(id))),
  );
  const mediaMap = new Map<string, StorefrontMediaItem>();
  if (mediaIds.length === 0) {
    return mediaMap;
  }

  const mediaRows = await db
    .select(MEDIA_SUMMARY_COLUMNS)
    .from(mediaAssets)
    .where(inArray(mediaAssets.id, mediaIds))
    .all();

  for (const mediaRow of mediaRows) {
    const item = toMediaItem(mediaRow);
    if (item) {
      mediaMap.set(mediaRow.id, item);
    }
  }
  return mediaMap;
}

function mapStoreSettingsRow(
  row: typeof storeSettings.$inferSelect | undefined,
  mediaMap: Map<string, StorefrontMediaItem>,
): StorefrontSettingsData {
  if (!row) {
    return DEFAULT_SETTINGS;
  }

  return {
    brandNameEn: row.brandNameEn,
    brandNameAr: row.brandNameAr,
    brandDescriptionEn: row.brandDescriptionEn,
    brandDescriptionAr: row.brandDescriptionAr,
    logo: row.logoMediaId ? (mediaMap.get(row.logoMediaId) ?? null) : null,
    favicon: row.faviconMediaId ? (mediaMap.get(row.faviconMediaId) ?? null) : null,
    ogImage: row.ogMediaId ? (mediaMap.get(row.ogMediaId) ?? null) : null,
    whatsappNumber: row.whatsappNumber,
    instagramUrl: row.instagramUrl,
    tiktokUrl: row.tiktokUrl,
    facebookUrl: row.facebookUrl,
    contactEmail: row.contactEmail,
    contactLocationEn: row.contactLocationEn,
    contactLocationAr: row.contactLocationAr,
    seoTitleEn: row.seoTitleEn,
    seoTitleAr: row.seoTitleAr,
    seoDescriptionEn: row.seoDescriptionEn,
    seoDescriptionAr: row.seoDescriptionAr,
    currency: row.currency,
    defaultLanguage: row.defaultLanguage,
    supportedLanguages: row.supportedLanguages,
  };
}

function mapSiteContentRow(
  row: typeof siteContent.$inferSelect | undefined,
  mediaMap: Map<string, StorefrontMediaItem>,
): StorefrontSiteContentData {
  if (!row) {
    return DEFAULT_SITE_CONTENT;
  }

  return {
    announcementEn: row.announcementEn,
    announcementAr: row.announcementAr,
    showAnnouncement: Boolean(row.showAnnouncement),
    heroTitleEn: row.heroTitleEn,
    heroTitleAr: row.heroTitleAr,
    heroDescriptionEn: row.heroDescriptionEn,
    heroDescriptionAr: row.heroDescriptionAr,
    heroCtaTextEn: row.heroCtaTextEn,
    heroCtaTextAr: row.heroCtaTextAr,
    heroCtaHref: row.heroCtaHref,
    heroImage: row.heroMediaId ? (mediaMap.get(row.heroMediaId) ?? null) : null,
    showFeaturedCollections: Boolean(row.showFeaturedCollections),
    showCategories: Boolean(row.showCategories),
    showBestSellers: Boolean(row.showBestSellers),
    showNewArrivals: Boolean(row.showNewArrivals),
    showBrandStory: Boolean(row.showBrandStory),
    showCraftsmanship: Boolean(row.showCraftsmanship),
    showInstagramGallery: Boolean(row.showInstagramGallery),
    brandStoryTitleEn: row.brandStoryTitleEn,
    brandStoryTitleAr: row.brandStoryTitleAr,
    brandStoryBodyEn: row.brandStoryBodyEn,
    brandStoryBodyAr: row.brandStoryBodyAr,
    craftsmanshipTitleEn: row.craftsmanshipTitleEn,
    craftsmanshipTitleAr: row.craftsmanshipTitleAr,
    craftsmanshipBodyEn: row.craftsmanshipBodyEn,
    craftsmanshipBodyAr: row.craftsmanshipBodyAr,
    aboutTitleEn: row.aboutTitleEn,
    aboutTitleAr: row.aboutTitleAr,
    aboutBodyEn: row.aboutBodyEn,
    aboutBodyAr: row.aboutBodyAr,
    instagramGalleryUrls: row.instagramGalleryUrls ?? [],
    homeSeoTitleEn: row.homeSeoTitleEn,
    homeSeoTitleAr: row.homeSeoTitleAr,
    homeSeoDescriptionEn: row.homeSeoDescriptionEn,
    homeSeoDescriptionAr: row.homeSeoDescriptionAr,
    productsSeoTitleEn: row.productsSeoTitleEn,
    productsSeoTitleAr: row.productsSeoTitleAr,
    productsSeoDescriptionEn: row.productsSeoDescriptionEn,
    productsSeoDescriptionAr: row.productsSeoDescriptionAr,
    collectionsSeoTitleEn: row.collectionsSeoTitleEn,
    collectionsSeoTitleAr: row.collectionsSeoTitleAr,
    collectionsSeoDescriptionEn: row.collectionsSeoDescriptionEn,
    collectionsSeoDescriptionAr: row.collectionsSeoDescriptionAr,
    aboutSeoTitleEn: row.aboutSeoTitleEn,
    aboutSeoTitleAr: row.aboutSeoTitleAr,
    aboutSeoDescriptionEn: row.aboutSeoDescriptionEn,
    aboutSeoDescriptionAr: row.aboutSeoDescriptionAr,
    contactSeoTitleEn: row.contactSeoTitleEn,
    contactSeoTitleAr: row.contactSeoTitleAr,
    contactSeoDescriptionEn: row.contactSeoDescriptionEn,
    contactSeoDescriptionAr: row.contactSeoDescriptionAr,
  };
}

export async function queryStoreSettings(db: AppDatabase): Promise<StorefrontSettingsData> {
  const row = await db.select().from(storeSettings).where(eq(storeSettings.id, "default")).get();
  if (!row) {
    return DEFAULT_SETTINGS;
  }

  const mediaMap = await fetchMediaMap(db, [
    row.logoMediaId,
    row.faviconMediaId,
    row.ogMediaId,
  ]);
  return mapStoreSettingsRow(row, mediaMap);
}

export async function querySiteContent(db: AppDatabase): Promise<StorefrontSiteContentData> {
  const row = await db.select().from(siteContent).where(eq(siteContent.id, "default")).get();
  if (!row) {
    return DEFAULT_SITE_CONTENT;
  }

  const mediaMap = await fetchMediaMap(db, [row.heroMediaId]);
  return mapSiteContentRow(row, mediaMap);
}

async function querySettingsAndSiteContent(
  db: AppDatabase,
): Promise<{ settings: StorefrontSettingsData; site: StorefrontSiteContentData }> {
  const [settingsRow, siteRow] = await Promise.all([
    db.select().from(storeSettings).where(eq(storeSettings.id, "default")).get(),
    db.select().from(siteContent).where(eq(siteContent.id, "default")).get(),
  ]);

  const mediaMap = await fetchMediaMap(db, [
    settingsRow?.logoMediaId,
    settingsRow?.faviconMediaId,
    settingsRow?.ogMediaId,
    siteRow?.heroMediaId,
  ]);

  return {
    settings: mapStoreSettingsRow(settingsRow, mediaMap),
    site: mapSiteContentRow(siteRow, mediaMap),
  };
}

export async function queryVisibleCollections(
  db: AppDatabase,
): Promise<StorefrontCollectionSummary[]> {
  const rows = await db
    .select({
      id: collections.id,
      slug: collections.slug,
      nameEn: collections.nameEn,
      nameAr: collections.nameAr,
      descriptionEn: collections.descriptionEn,
      descriptionAr: collections.descriptionAr,
      sortOrder: collections.sortOrder,
      coverMediaId: collections.coverMediaId,
      bannerMediaId: collections.bannerMediaId,
    })
    .from(collections)
    .where(and(eq(collections.isVisible, true), isNull(collections.archivedAt)))
    .orderBy(asc(collections.sortOrder))
    .all();

  if (rows.length === 0) {
    return [];
  }

  const collectionIds = rows.map((row) => row.id);
  const [mediaMap, countRows] = await Promise.all([
    fetchMediaMap(
      db,
      rows.flatMap((row) => [row.coverMediaId, row.bannerMediaId]),
    ),
    db
      .select({
        collectionId: productCollections.collectionId,
        productCount: sql<number>`count(*)`,
      })
      .from(productCollections)
      .innerJoin(products, eq(productCollections.productId, products.id))
      .where(
        and(
          inArray(productCollections.collectionId, collectionIds),
          eq(products.status, "published"),
        ),
      )
      .groupBy(productCollections.collectionId)
      .all(),
  ]);

  const countMap = new Map<string, number>();
  for (const row of countRows) {
    countMap.set(row.collectionId, Number(row.productCount) || 0);
  }

  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    nameEn: row.nameEn,
    nameAr: row.nameAr,
    descriptionEn: row.descriptionEn,
    descriptionAr: row.descriptionAr,
    sortOrder: row.sortOrder,
    coverImage: row.coverMediaId ? (mediaMap.get(row.coverMediaId) ?? null) : null,
    bannerImage: row.bannerMediaId ? (mediaMap.get(row.bannerMediaId) ?? null) : null,
    productCount: countMap.get(row.id) ?? 0,
  }));
}

async function hydrateProductSummaries(
  db: AppDatabase,
  productRows: ProductSummaryRow[],
): Promise<StorefrontProductSummary[]> {
  if (productRows.length === 0) {
    return [];
  }

  const productIds = productRows.map((p) => p.id);

  // Fetch active swatches and primary cover images in parallel; only query secondary rows
  // for products that do not have an explicit `isPrimary = true` image.
  const [variantRows, primaryImageRows] = await Promise.all([
    db
      .select(VARIANT_SUMMARY_COLUMNS)
      .from(productVariants)
      .where(and(inArray(productVariants.productId, productIds), eq(productVariants.isActive, true)))
      .orderBy(asc(productVariants.sortOrder))
      .all(),
    db
      .select({
        productId: productImages.productId,
        media: MEDIA_SUMMARY_COLUMNS,
      })
      .from(productImages)
      .innerJoin(mediaAssets, eq(productImages.mediaAssetId, mediaAssets.id))
      .where(
        and(
          inArray(productImages.productId, productIds),
          eq(productImages.isPrimary, true),
        ),
      )
      .orderBy(asc(productImages.sortOrder))
      .all(),
  ]);

  const variantsByProduct = new Map<string, StorefrontVariantItem[]>();
  for (const v of variantRows) {
    const list = variantsByProduct.get(v.productId) ?? [];
    list.push({
      id: v.id,
      colorNameEn: v.colorNameEn,
      colorNameAr: v.colorNameAr,
      colorHex: v.colorHex,
      sku: v.sku,
      availability: v.availability,
      sortOrder: v.sortOrder,
    });
    variantsByProduct.set(v.productId, list);
  }

  const coverByProduct = new Map<string, StorefrontMediaItem>();
  for (const img of primaryImageRows) {
    if (!coverByProduct.has(img.productId)) {
      coverByProduct.set(img.productId, img.media);
    }
  }

  const missingCoverIds = productIds.filter((id) => !coverByProduct.has(id));
  if (missingCoverIds.length > 0) {
    const fallbackRows = await db
      .select({
        productId: productImages.productId,
        media: MEDIA_SUMMARY_COLUMNS,
      })
      .from(productImages)
      .innerJoin(mediaAssets, eq(productImages.mediaAssetId, mediaAssets.id))
      .where(inArray(productImages.productId, missingCoverIds))
      .orderBy(asc(productImages.sortOrder))
      .all();

    for (const img of fallbackRows) {
      if (!coverByProduct.has(img.productId)) {
        coverByProduct.set(img.productId, img.media);
      }
    }
  }

  return productRows.map((row) => ({
    id: row.id,
    slug: row.slug,
    sku: row.sku,
    category: row.category,
    nameEn: row.nameEn,
    nameAr: row.nameAr,
    priceAmount: row.priceAmount,
    isFeatured: row.isFeatured,
    isBestSeller: row.isBestSeller,
    isNewArrival: row.isNewArrival,
    availability: row.availability,
    sortOrder: row.sortOrder,
    publishedAt: row.publishedAt,
    createdAt: row.createdAt,
    coverImage: coverByProduct.get(row.id) ?? null,
    variants: variantsByProduct.get(row.id) ?? [],
  }));
}

export async function queryPublishedProducts(
  db: AppDatabase,
): Promise<StorefrontProductSummary[]> {
  const rows = await db
    .select(PRODUCT_SUMMARY_COLUMNS)
    .from(products)
    .where(eq(products.status, "published"))
    .orderBy(asc(products.sortOrder))
    .all();

  return hydrateProductSummaries(db, rows);
}

export async function queryCollectionDetailBySlug(
  db: AppDatabase,
  slug: string,
): Promise<{
  collection: StorefrontCollectionSummary;
  products: StorefrontProductSummary[];
} | null> {
  const col = await db
    .select({
      id: collections.id,
      slug: collections.slug,
      nameEn: collections.nameEn,
      nameAr: collections.nameAr,
      descriptionEn: collections.descriptionEn,
      descriptionAr: collections.descriptionAr,
      sortOrder: collections.sortOrder,
      coverMediaId: collections.coverMediaId,
      bannerMediaId: collections.bannerMediaId,
    })
    .from(collections)
    .where(and(eq(collections.slug, slug), eq(collections.isVisible, true), isNull(collections.archivedAt)))
    .get();

  if (!col) {
    return null;
  }

  const [mediaMap, linkRows] = await Promise.all([
    fetchMediaMap(db, [col.coverMediaId, col.bannerMediaId]),
    db
      .select({
        product: PRODUCT_SUMMARY_COLUMNS,
      })
      .from(productCollections)
      .innerJoin(products, eq(productCollections.productId, products.id))
      .where(and(eq(productCollections.collectionId, col.id), eq(products.status, "published")))
      .orderBy(asc(productCollections.sortOrder), asc(products.sortOrder))
      .all(),
  ]);

  const hydratedProducts = await hydrateProductSummaries(
    db,
    linkRows.map((entry) => entry.product),
  );

  return {
    collection: {
      id: col.id,
      slug: col.slug,
      nameEn: col.nameEn,
      nameAr: col.nameAr,
      descriptionEn: col.descriptionEn,
      descriptionAr: col.descriptionAr,
      sortOrder: col.sortOrder,
      coverImage: col.coverMediaId ? (mediaMap.get(col.coverMediaId) ?? null) : null,
      bannerImage: col.bannerMediaId ? (mediaMap.get(col.bannerMediaId) ?? null) : null,
      productCount: hydratedProducts.length,
    },
    products: hydratedProducts,
  };
}

export async function queryPublishedProductBySlug(
  db: AppDatabase,
  slug: string,
): Promise<{
  product: StorefrontProductDetail;
  relatedProducts: StorefrontProductSummary[];
} | null> {
  const row = await db
    .select()
    .from(products)
    .where(and(eq(products.slug, slug), eq(products.status, "published")))
    .get();

  if (!row) {
    return null;
  }

  const [variantRows, imageRows, collectionLinks, relatedRows] = await Promise.all([
    db
      .select(VARIANT_SUMMARY_COLUMNS)
      .from(productVariants)
      .where(and(eq(productVariants.productId, row.id), eq(productVariants.isActive, true)))
      .orderBy(asc(productVariants.sortOrder))
      .all(),
    db
      .select({
        id: productImages.id,
        variantId: productImages.variantId,
        isPrimary: productImages.isPrimary,
        sortOrder: productImages.sortOrder,
        media: MEDIA_SUMMARY_COLUMNS,
      })
      .from(productImages)
      .innerJoin(mediaAssets, eq(productImages.mediaAssetId, mediaAssets.id))
      .where(eq(productImages.productId, row.id))
      .orderBy(asc(productImages.sortOrder))
      .all(),
    db
      .select({
        id: collections.id,
        slug: collections.slug,
        nameEn: collections.nameEn,
        nameAr: collections.nameAr,
      })
      .from(productCollections)
      .innerJoin(collections, eq(productCollections.collectionId, collections.id))
      .where(
        and(
          eq(productCollections.productId, row.id),
          eq(collections.isVisible, true),
          isNull(collections.archivedAt),
        ),
      )
      .orderBy(asc(collections.sortOrder))
      .all(),
    db
      .select(PRODUCT_SUMMARY_COLUMNS)
      .from(products)
      .where(and(eq(products.status, "published"), ne(products.id, row.id)))
      .orderBy(asc(products.sortOrder))
      .limit(4)
      .all(),
  ]);

  const sortedImages: StorefrontProductImageItem[] = [...imageRows].sort((a, b) => {
    if (a.isPrimary !== b.isPrimary) {
      return a.isPrimary ? -1 : 1;
    }
    return a.sortOrder - b.sortOrder;
  });

  const relatedProducts = await hydrateProductSummaries(db, relatedRows);

  return {
    product: {
      id: row.id,
      slug: row.slug,
      sku: row.sku,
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
      availability: row.availability,
      sortOrder: row.sortOrder,
      publishedAt: row.publishedAt,
      createdAt: row.createdAt,
      coverImage: sortedImages[0]?.media ?? null,
      variants: variantRows.map((v) => ({
        id: v.id,
        colorNameEn: v.colorNameEn,
        colorNameAr: v.colorNameAr,
        colorHex: v.colorHex,
        sku: v.sku,
        availability: v.availability,
        sortOrder: v.sortOrder,
      })),
      images: sortedImages,
      collections: collectionLinks,
    },
    relatedProducts,
  };
}

export async function queryHasVisibleCollections(
  db: AppDatabase,
): Promise<boolean> {
  const row = await db
    .select({ id: collections.id })
    .from(collections)
    .where(and(eq(collections.isVisible, true), isNull(collections.archivedAt)))
    .limit(1)
    .get();

  return Boolean(row);
}

const getSettingsAndSiteBundle = cache(async () => {
  const db = await getDb();
  return querySettingsAndSiteContent(db);
});

export const getStorefrontSettings = cache(async (): Promise<StorefrontSettingsData> => {
  const { settings } = await getSettingsAndSiteBundle();
  return settings;
});

export const getStorefrontSiteContent = cache(async (): Promise<StorefrontSiteContentData> => {
  const { site } = await getSettingsAndSiteBundle();
  return site;
});

export const getHasVisibleCollections = cache(async (): Promise<boolean> => {
  const db = await getDb();
  return queryHasVisibleCollections(db);
});

export const getVisibleCollections = cache(async (): Promise<StorefrontCollectionSummary[]> => {
  const db = await getDb();
  return queryVisibleCollections(db);
});

export const getPublishedProducts = cache(async (): Promise<StorefrontProductSummary[]> => {
  const db = await getDb();
  return queryPublishedProducts(db);
});

export const getPublishedProductBySlugCached = cache(async (slug: string) => {
  const db = await getDb();
  return queryPublishedProductBySlug(db, slug);
});

export const getCollectionDetailBySlugCached = cache(async (slug: string) => {
  const db = await getDb();
  return queryCollectionDetailBySlug(db, slug);
});

export const getStorefrontChromeData = cache(async () => {
  const [settings, site, hasCollections] = await Promise.all([
    getStorefrontSettings(),
    getStorefrontSiteContent(),
    getHasVisibleCollections(),
  ]);
  return { settings, site, hasCollections };
});

export const getHomePageData = cache(async () => {
  const [settings, site, visibleCollections, publishedProducts] = await Promise.all([
    getStorefrontSettings(),
    getStorefrontSiteContent(),
    getVisibleCollections(),
    getPublishedProducts(),
  ]);

  return {
    settings,
    site,
    collections: visibleCollections,
    products: publishedProducts,
  };
});

export interface StorefrontSitemapData {
  defaultLanguage: SupportedLanguage;
  products: Array<{ slug: string; lastModified: Date }>;
  collections: Array<{ slug: string; lastModified: Date }>;
}

export async function querySitemapEntries(
  db: AppDatabase,
): Promise<StorefrontSitemapData> {
  const [settingsRow, productRows, collectionRows] = await Promise.all([
    db
      .select({ defaultLanguage: storeSettings.defaultLanguage })
      .from(storeSettings)
      .where(eq(storeSettings.id, "default"))
      .get(),
    db
      .select({
        slug: products.slug,
        updatedAt: products.updatedAt,
        publishedAt: products.publishedAt,
      })
      .from(products)
      .where(eq(products.status, "published"))
      .orderBy(asc(products.sortOrder))
      .all(),
    db
      .select({
        slug: collections.slug,
        updatedAt: collections.updatedAt,
      })
      .from(collections)
      .where(and(eq(collections.isVisible, true), isNull(collections.archivedAt)))
      .orderBy(asc(collections.sortOrder))
      .all(),
  ]);

  const fallbackDate = new Date();
  return {
    defaultLanguage: settingsRow?.defaultLanguage ?? "en",
    products: productRows.map((row) => ({
      slug: row.slug,
      lastModified: row.updatedAt ?? row.publishedAt ?? fallbackDate,
    })),
    collections: collectionRows.map((row) => ({
      slug: row.slug,
      lastModified: row.updatedAt ?? fallbackDate,
    })),
  };
}

export const getSitemapEntries = cache(async (): Promise<StorefrontSitemapData> => {
  const db = await getDb();
  return querySitemapEntries(db);
});

export function createStorefrontDb(d1: D1Database): AppDatabase {
  return createDb(d1);
}
