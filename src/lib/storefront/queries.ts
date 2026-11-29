import "server-only";

import { and, asc, eq, inArray, isNull, ne } from "drizzle-orm";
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
  logo: StorefrontMediaItem | null;
  whatsappNumber: string | null;
  instagramUrl: string | null;
  contactEmail: string | null;
  contactLocationEn: string | null;
  contactLocationAr: string | null;
  currency: string;
  defaultLanguage: SupportedLanguage;
  supportedLanguages: SupportedLanguage[];
}

export interface StorefrontSiteContentData {
  announcementEn: string | null;
  announcementAr: string | null;
  heroTitleEn: string | null;
  heroTitleAr: string | null;
  heroDescriptionEn: string | null;
  heroDescriptionAr: string | null;
  heroCtaTextEn: string | null;
  heroCtaTextAr: string | null;
  heroCtaHref: string | null;
  heroImage: StorefrontMediaItem | null;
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
}

const DEFAULT_SETTINGS: StorefrontSettingsData = {
  brandNameEn: "Placeholder Brand",
  brandNameAr: "اسم العلامة التجريبي",
  logo: null,
  whatsappNumber: null,
  instagramUrl: null,
  contactEmail: null,
  contactLocationEn: null,
  contactLocationAr: null,
  currency: "EGP",
  defaultLanguage: "en",
  supportedLanguages: ["en", "ar"],
};

const DEFAULT_SITE_CONTENT: StorefrontSiteContentData = {
  announcementEn: null,
  announcementAr: null,
  heroTitleEn: null,
  heroTitleAr: null,
  heroDescriptionEn: null,
  heroDescriptionAr: null,
  heroCtaTextEn: null,
  heroCtaTextAr: null,
  heroCtaHref: null,
  heroImage: null,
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

export async function queryStoreSettings(db: AppDatabase): Promise<StorefrontSettingsData> {
  const row = await db.select().from(storeSettings).where(eq(storeSettings.id, "default")).get();
  if (!row) {
    return DEFAULT_SETTINGS;
  }

  let logo: StorefrontMediaItem | null = null;
  if (row.logoMediaId) {
    const mediaRow = await db
      .select()
      .from(mediaAssets)
      .where(eq(mediaAssets.id, row.logoMediaId))
      .get();
    logo = toMediaItem(mediaRow);
  }

  return {
    brandNameEn: row.brandNameEn,
    brandNameAr: row.brandNameAr,
    logo,
    whatsappNumber: row.whatsappNumber,
    instagramUrl: row.instagramUrl,
    contactEmail: row.contactEmail,
    contactLocationEn: row.contactLocationEn,
    contactLocationAr: row.contactLocationAr,
    currency: row.currency,
    defaultLanguage: row.defaultLanguage,
    supportedLanguages: row.supportedLanguages,
  };
}

export async function querySiteContent(db: AppDatabase): Promise<StorefrontSiteContentData> {
  const row = await db.select().from(siteContent).where(eq(siteContent.id, "default")).get();
  if (!row) {
    return DEFAULT_SITE_CONTENT;
  }

  let heroImage: StorefrontMediaItem | null = null;
  if (row.heroMediaId) {
    const mediaRow = await db
      .select()
      .from(mediaAssets)
      .where(eq(mediaAssets.id, row.heroMediaId))
      .get();
    heroImage = toMediaItem(mediaRow);
  }

  return {
    announcementEn: row.announcementEn,
    announcementAr: row.announcementAr,
    heroTitleEn: row.heroTitleEn,
    heroTitleAr: row.heroTitleAr,
    heroDescriptionEn: row.heroDescriptionEn,
    heroDescriptionAr: row.heroDescriptionAr,
    heroCtaTextEn: row.heroCtaTextEn,
    heroCtaTextAr: row.heroCtaTextAr,
    heroCtaHref: row.heroCtaHref,
    heroImage,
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
  };
}

export async function queryVisibleCollections(
  db: AppDatabase,
): Promise<StorefrontCollectionSummary[]> {
  const rows = await db
    .select()
    .from(collections)
    .where(and(eq(collections.isVisible, true), isNull(collections.archivedAt)))
    .orderBy(asc(collections.sortOrder))
    .all();

  if (rows.length === 0) {
    return [];
  }

  const mediaIds = Array.from(
    new Set(
      rows.flatMap((row) => [row.coverMediaId, row.bannerMediaId]).filter((id): id is string => Boolean(id)),
    ),
  );

  const mediaMap = new Map<string, StorefrontMediaItem>();
  if (mediaIds.length > 0) {
    const mediaRows = await db
      .select()
      .from(mediaAssets)
      .where(inArray(mediaAssets.id, mediaIds))
      .all();
    for (const m of mediaRows) {
      const item = toMediaItem(m);
      if (item) {
        mediaMap.set(m.id, item);
      }
    }
  }

  const collectionIds = rows.map((row) => row.id);
  const links = await db
    .select({
      collectionId: productCollections.collectionId,
      productStatus: products.status,
    })
    .from(productCollections)
    .innerJoin(products, eq(productCollections.productId, products.id))
    .where(
      and(
        inArray(productCollections.collectionId, collectionIds),
        eq(products.status, "published"),
      ),
    )
    .all();

  const countMap = new Map<string, number>();
  for (const link of links) {
    countMap.set(link.collectionId, (countMap.get(link.collectionId) ?? 0) + 1);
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
  productRows: Array<typeof products.$inferSelect>,
): Promise<StorefrontProductSummary[]> {
  if (productRows.length === 0) {
    return [];
  }

  const productIds = productRows.map((p) => p.id);

  const [variantRows, imageRows] = await Promise.all([
    db
      .select()
      .from(productVariants)
      .where(and(inArray(productVariants.productId, productIds), eq(productVariants.isActive, true)))
      .orderBy(asc(productVariants.sortOrder))
      .all(),
    db
      .select({
        productId: productImages.productId,
        isPrimary: productImages.isPrimary,
        sortOrder: productImages.sortOrder,
        media: {
          id: mediaAssets.id,
          url: mediaAssets.url,
          altEn: mediaAssets.altEn,
          altAr: mediaAssets.altAr,
          width: mediaAssets.width,
          height: mediaAssets.height,
        },
      })
      .from(productImages)
      .innerJoin(mediaAssets, eq(productImages.mediaAssetId, mediaAssets.id))
      .where(inArray(productImages.productId, productIds))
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
  for (const img of imageRows) {
    const existing = coverByProduct.get(img.productId);
    if (!existing || img.isPrimary) {
      coverByProduct.set(img.productId, img.media);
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
    .select()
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
    .select()
    .from(collections)
    .where(and(eq(collections.slug, slug), eq(collections.isVisible, true), isNull(collections.archivedAt)))
    .get();

  if (!col) {
    return null;
  }

  const [coverRow, bannerRow, linkRows] = await Promise.all([
    col.coverMediaId
      ? db.select().from(mediaAssets).where(eq(mediaAssets.id, col.coverMediaId)).get()
      : Promise.resolve(undefined),
    col.bannerMediaId
      ? db.select().from(mediaAssets).where(eq(mediaAssets.id, col.bannerMediaId)).get()
      : Promise.resolve(undefined),
    db
      .select({
        product: products,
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
      coverImage: toMediaItem(coverRow),
      bannerImage: toMediaItem(bannerRow),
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

  const [variantRows, imageRows, collectionLinks] = await Promise.all([
    db
      .select()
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
        media: {
          id: mediaAssets.id,
          url: mediaAssets.url,
          altEn: mediaAssets.altEn,
          altAr: mediaAssets.altAr,
          width: mediaAssets.width,
          height: mediaAssets.height,
        },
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
  ]);

  const sortedImages: StorefrontProductImageItem[] = [...imageRows].sort((a, b) => {
    if (a.isPrimary !== b.isPrimary) {
      return a.isPrimary ? -1 : 1;
    }
    return a.sortOrder - b.sortOrder;
  });

  const relatedRows = await db
    .select()
    .from(products)
    .where(and(eq(products.status, "published"), ne(products.id, row.id)))
    .orderBy(asc(products.sortOrder))
    .limit(4)
    .all();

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

export const getStorefrontChromeData = cache(async () => {
  const db = await getDb();
  const [settings, site, hasCollections] = await Promise.all([
    queryStoreSettings(db),
    querySiteContent(db),
    queryHasVisibleCollections(db),
  ]);
  return { settings, site, hasCollections };
});

export const getHomePageData = cache(async () => {
  const db = await getDb();
  const [settings, site, visibleCollections, publishedProducts] = await Promise.all([
    queryStoreSettings(db),
    querySiteContent(db),
    queryVisibleCollections(db),
    queryPublishedProducts(db),
  ]);

  return {
    settings,
    site,
    collections: visibleCollections,
    products: publishedProducts,
  };
});

export function createStorefrontDb(d1: D1Database): AppDatabase {
  return createDb(d1);
}
