import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDb } from "@/db";
import {
  collections,
  mediaAssets,
  productCollections,
  productImages,
  products,
} from "@/db/schema";
import { updateAdminSettingsBundle } from "@/lib/admin/settings";
import {
  queryCollectionDetailBySlug,
  queryHasVisibleCollections,
  queryPublishedProductBySlug,
  queryPublishedProducts,
  querySitemapEntries,
  querySiteContent,
  queryStoreSettings,
  queryVisibleCollections,
} from "@/lib/storefront/queries";
import { buildSitemapEntries } from "@/lib/storefront/seo-routes";
import { seedStorefrontDemoData } from "@/lib/storefront/seed-demo";
import { createIsolatedD1Proxy } from "./d1-isolated";

describe("local D1 storefront queries and seeded catalog visibility", () => {
  let proxy: Awaited<ReturnType<typeof createIsolatedD1Proxy>>;
  const cleanupCollectionIds: string[] = [];
  const cleanupProductIds: string[] = [];

  beforeAll(async () => {
    proxy = await createIsolatedD1Proxy();
  });

  afterAll(async () => {
    const db = createDb(proxy.env.DB);
    for (const productId of cleanupProductIds) {
      await db.delete(products).where(eq(products.id, productId)).run();
    }
    for (const collectionId of cleanupCollectionIds) {
      await db.delete(collections).where(eq(collections.id, collectionId)).run();
    }
    await proxy.dispose();
  });

  it("seeds idempotent demo catalog data and hydrates storefront queries cleanly", async () => {
    const first = await seedStorefrontDemoData(proxy.env.DB);
    const second = await seedStorefrontDemoData(proxy.env.DB);

    expect(first.collectionsCount).toBeGreaterThanOrEqual(3);
    expect(second.productsCount).toBe(first.productsCount);

    const db = createDb(proxy.env.DB);
    const [settings, site, visibleCollections, publishedProducts] =
      await Promise.all([
        queryStoreSettings(db),
        querySiteContent(db),
        queryVisibleCollections(db),
        queryPublishedProducts(db),
      ]);

    expect(settings.currency).toBe("EGP");
    expect(settings.whatsappNumber).toBeNull();
    expect(site.heroTitleEn).toBeTruthy();
    expect(site.heroTitleAr).toBeTruthy();
    expect(visibleCollections.length).toBeGreaterThanOrEqual(3);
    expect(publishedProducts.length).toBeGreaterThanOrEqual(5);

    const firstCollection = visibleCollections[0];
    if (!firstCollection) {
      throw new Error("Expected at least one seeded visible collection");
    }
    const colDetail = await queryCollectionDetailBySlug(
      db,
      firstCollection.slug,
    );
    expect(colDetail).not.toBeNull();
    expect(colDetail!.products.length).toBeGreaterThan(0);

    const firstProduct = publishedProducts[0];
    if (!firstProduct) {
      throw new Error("Expected at least one seeded published product");
    }
    const prodDetail = await queryPublishedProductBySlug(db, firstProduct.slug);
    expect(prodDetail).not.toBeNull();
    expect(prodDetail!.product.images.length).toBeGreaterThan(0);
    expect(prodDetail!.product.variants.length).toBeGreaterThan(0);
    expect(prodDetail!.relatedProducts.length).toBeGreaterThan(0);
  });

  it("excludes draft products and hidden or archived collections from public queries", async () => {
    const db = createDb(proxy.env.DB);
    const suffix = randomUUID().slice(0, 8);
    const now = new Date();

    const hiddenColId = `hidden-col-${suffix}`;
    const archivedColId = `archived-col-${suffix}`;
    const draftProductId = `draft-prod-${suffix}`;
    cleanupCollectionIds.push(hiddenColId, archivedColId);
    cleanupProductIds.push(draftProductId);

    await db
      .insert(collections)
      .values([
        {
          id: hiddenColId,
          slug: hiddenColId,
          nameEn: "Hidden Collection",
          nameAr: "مجموعة مخفية",
          isVisible: false,
          sortOrder: 99,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: archivedColId,
          slug: archivedColId,
          nameEn: "Archived Collection",
          nameAr: "مجموعة مؤرشفة",
          isVisible: true,
          archivedAt: now,
          sortOrder: 100,
          createdAt: now,
          updatedAt: now,
        },
      ])
      .run();

    await db
      .insert(products)
      .values({
        id: draftProductId,
        slug: draftProductId,
        sku: `DRAFT-${suffix}`,
        nameEn: "Unpublished Draft Piece",
        nameAr: "قطعة مسودة غير منشورة",
        descriptionEn: "Draft only",
        descriptionAr: "مسودة فقط",
        priceAmount: 9999,
        status: "draft",
        availability: "in_stock",
        isFeatured: true,
        isBestSeller: false,
        isNewArrival: true,
        sortOrder: 1,
        createdAt: now,
        updatedAt: now,
      })
      .run();

    const [visibleCollections, publishedProducts, hiddenDetail, archivedDetail, draftDetail] =
      await Promise.all([
        queryVisibleCollections(db),
        queryPublishedProducts(db),
        queryCollectionDetailBySlug(db, hiddenColId),
        queryCollectionDetailBySlug(db, archivedColId),
        queryPublishedProductBySlug(db, draftProductId),
      ]);

    expect(visibleCollections.some((c) => c.id === hiddenColId)).toBe(false);
    expect(visibleCollections.some((c) => c.id === archivedColId)).toBe(false);
    expect(publishedProducts.some((p) => p.id === draftProductId)).toBe(false);
    expect(hiddenDetail).toBeNull();
    expect(archivedDetail).toBeNull();
    expect(draftDetail).toBeNull();
  });

  it("publishes products without collection assignments and reports hasCollections accurately", async () => {
    const db = createDb(proxy.env.DB);
    const suffix = randomUUID().slice(0, 8);
    const now = new Date();
    const standaloneProductId = `standalone-prod-${suffix}`;
    cleanupProductIds.push(standaloneProductId);

    await db
      .insert(products)
      .values({
        id: standaloneProductId,
        slug: standaloneProductId,
        sku: `SOLO-${suffix}`,
        category: "Totes",
        nameEn: "Standalone Tote Piece",
        nameAr: "حقيبة توت مستقلة",
        descriptionEn: "Published with no collection link",
        descriptionAr: "منشورة بدون ربط بمجموعة",
        priceAmount: 5400,
        status: "published",
        availability: "in_stock",
        isFeatured: false,
        isBestSeller: false,
        isNewArrival: true,
        sortOrder: 50,
        publishedAt: now,
        createdAt: now,
        updatedAt: now,
      })
      .run();

    const currentlyVisibleIds = (await queryVisibleCollections(db)).map((c) => c.id);
    expect(await queryHasVisibleCollections(db)).toBe(currentlyVisibleIds.length > 0);

    try {
      if (currentlyVisibleIds.length > 0) {
        await db
          .update(collections)
          .set({ isVisible: false })
          .where(inArray(collections.id, currentlyVisibleIds))
          .run();
      }

      expect(await queryHasVisibleCollections(db)).toBe(false);
      expect(await queryVisibleCollections(db)).toEqual([]);

      const [listWhenEmptyCols, standaloneDetail] = await Promise.all([
        queryPublishedProducts(db),
        queryPublishedProductBySlug(db, standaloneProductId),
      ]);

      expect(listWhenEmptyCols.some((p) => p.id === standaloneProductId)).toBe(true);
      expect(standaloneDetail).not.toBeNull();
      expect(standaloneDetail!.product.collections).toEqual([]);
    } finally {
      if (currentlyVisibleIds.length > 0) {
        await db
          .update(collections)
          .set({ isVisible: true })
          .where(inArray(collections.id, currentlyVisibleIds))
          .run();
      }
    }
  });

  it("hydrates storefront settings, visibility toggles, branding media, and SEO fields from admin settings updates", async () => {
    const db = createDb(proxy.env.DB);
    const suffix = randomUUID().slice(0, 8);
    const now = new Date();
    const mediaIds = [`m45-fav-${suffix}`, `m45-og-${suffix}`, `m45-logo-${suffix}`];

    await db
      .insert(mediaAssets)
      .values(
        mediaIds.map((id, idx) => ({
          id,
          providerFileId: `pk-${id}`,
          url: `https://ik.imagekit.io/demo/branding/${id}.png`,
          filePath: `/branding/${id}.png`,
          fileName: `${id}.png`,
          mimeType: "image/png",
          sizeBytes: 256,
          width: idx === 1 ? 1200 : 128,
          height: idx === 1 ? 630 : 128,
          createdAt: now,
        })),
      )
      .run();

    try {
      await updateAdminSettingsBundle(db, {
        storeSettings: {
          brandNameEn: `Maison Step5 ${suffix}`,
          brandNameAr: `دار خطوة ${suffix}`,
          brandDescriptionEn: "Bespoke leather studio.",
          brandDescriptionAr: "استوديو جلود فاخرة.",
          logoMediaId: mediaIds[2],
          faviconMediaId: mediaIds[0],
          ogMediaId: mediaIds[1],
          tiktokUrl: "https://www.tiktok.com/@step5_luxury",
          facebookUrl: "https://www.facebook.com/step5luxury",
          seoTitleEn: "Step 5 Global EN",
          seoTitleAr: "عنوان عام",
          currency: "USD",
          defaultLanguage: "ar",
        },
        siteContent: {
          showAnnouncement: false,
          showBestSellers: false,
          showInstagramGallery: false,
          productsSeoTitleEn: "Custom Step 5 Products",
        },
      });

      const [settings, site] = await Promise.all([
        queryStoreSettings(db),
        querySiteContent(db),
      ]);

      expect(settings.brandNameEn).toBe(`Maison Step5 ${suffix}`);
      expect(settings.brandDescriptionAr).toBe("استوديو جلود فاخرة.");
      expect(settings.logo?.id).toBe(mediaIds[2]);
      expect(settings.favicon?.id).toBe(mediaIds[0]);
      expect(settings.ogImage?.id).toBe(mediaIds[1]);
      expect(settings.tiktokUrl).toBe("https://www.tiktok.com/@step5_luxury");
      expect(settings.facebookUrl).toBe("https://www.facebook.com/step5luxury");
      expect(settings.seoTitleEn).toBe("Step 5 Global EN");
      expect(settings.currency).toBe("USD");
      expect(settings.defaultLanguage).toBe("ar");

      expect(site.showAnnouncement).toBe(false);
      expect(site.showBestSellers).toBe(false);
      expect(site.showInstagramGallery).toBe(false);
      expect(site.showFeaturedCollections).toBe(true);
      expect(site.productsSeoTitleEn).toBe("Custom Step 5 Products");
    } finally {
      await db.delete(mediaAssets).where(inArray(mediaAssets.id, mediaIds)).run();
    }
  });

  it("hydrates primary cover images and fallback covers cleanly alongside SQL GROUP BY collection counts", async () => {
    const db = createDb(proxy.env.DB);
    const suffix = randomUUID().slice(0, 8);
    const now = new Date();

    const colId = `m53-col-${suffix}`;
    const colSlug = `m53-col-${suffix}`;
    const prodPrimaryId = `m53-prod-prim-${suffix}`;
    const prodFallbackId = `m53-prod-fall-${suffix}`;
    const prodDraftId = `m53-prod-draft-${suffix}`;
    const mediaIds = [
      `m53-m1-${suffix}`,
      `m53-m2-${suffix}`,
      `m53-m3-${suffix}`,
      `m53-m4-${suffix}`,
    ];

    await db
      .insert(mediaAssets)
      .values(
        mediaIds.map((id, idx) => ({
          id,
          provider: "imagekit",
          providerFileId: `pf-${id}`,
          url: `https://ik.imagekit.io/demo/m53/${id}.jpg`,
          filePath: `/m53/${id}.jpg`,
          fileName: `${id}.jpg`,
          mimeType: "image/jpeg",
          sizeBytes: 1024 + idx * 100,
          width: 1600,
          height: 2000,
          createdAt: now,
        })),
      )
      .run();

    await db
      .insert(collections)
      .values({
        id: colId,
        slug: colSlug,
        nameEn: `M5.3 Collection ${suffix}`,
        nameAr: `مجموعة ${suffix}`,
        isVisible: true,
        sortOrder: 90,
        createdAt: now,
        updatedAt: now,
      })
      .run();

    await db
      .insert(products)
      .values([
        {
          id: prodPrimaryId,
          slug: `m53-primary-${suffix}`,
          nameEn: "Primary Cover Bag",
          nameAr: "حقيبة غلاف",
          descriptionEn: "Primary cover test.",
          descriptionAr: "اختبار.",
          priceAmount: 5000,
          status: "published",
          sortOrder: 91,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: prodFallbackId,
          slug: `m53-fallback-${suffix}`,
          nameEn: "Fallback Cover Bag",
          nameAr: "حقيبة بديلة",
          descriptionEn: "Fallback cover test.",
          descriptionAr: "اختبار.",
          priceAmount: 6000,
          status: "published",
          sortOrder: 92,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: prodDraftId,
          slug: `m53-draft-${suffix}`,
          nameEn: "Draft Hidden Bag",
          nameAr: "مسودة",
          descriptionEn: "Draft.",
          descriptionAr: "مسودة.",
          priceAmount: 4000,
          status: "draft",
          sortOrder: 93,
          createdAt: now,
          updatedAt: now,
        },
      ])
      .run();

    await db
      .insert(productCollections)
      .values([
        { productId: prodPrimaryId, collectionId: colId, sortOrder: 0 },
        { productId: prodFallbackId, collectionId: colId, sortOrder: 1 },
        { productId: prodDraftId, collectionId: colId, sortOrder: 2 },
      ])
      .run();

    // Primary product has non-primary sortOrder=0 and primary sortOrder=1;
    // Fallback product has ONLY non-primary rows at sortOrder=0 and sortOrder=1.
    await db
      .insert(productImages)
      .values([
        {
          id: `pi-1-${suffix}`,
          productId: prodPrimaryId,
          mediaAssetId: mediaIds[0]!,
          isPrimary: false,
          sortOrder: 0,
          createdAt: now,
        },
        {
          id: `pi-2-${suffix}`,
          productId: prodPrimaryId,
          mediaAssetId: mediaIds[1]!,
          isPrimary: true,
          sortOrder: 1,
          createdAt: now,
        },
        {
          id: `pi-3-${suffix}`,
          productId: prodFallbackId,
          mediaAssetId: mediaIds[2]!,
          isPrimary: false,
          sortOrder: 0,
          createdAt: now,
        },
        {
          id: `pi-4-${suffix}`,
          productId: prodFallbackId,
          mediaAssetId: mediaIds[3]!,
          isPrimary: false,
          sortOrder: 1,
          createdAt: now,
        },
      ])
      .run();

    try {
      const [cols, prods] = await Promise.all([
        queryVisibleCollections(db),
        queryPublishedProducts(db),
      ]);

      const col = cols.find((c) => c.id === colId);
      expect(col?.productCount).toBe(2);

      const pPrim = prods.find((p) => p.id === prodPrimaryId);
      const pFall = prods.find((p) => p.id === prodFallbackId);
      expect(pPrim?.coverImage?.id).toBe(mediaIds[1]);
      expect(pFall?.coverImage?.id).toBe(mediaIds[2]);
    } finally {
      await db
        .delete(products)
        .where(inArray(products.id, [prodPrimaryId, prodFallbackId, prodDraftId]))
        .run();
      await db.delete(collections).where(eq(collections.id, colId)).run();
      await db.delete(mediaAssets).where(inArray(mediaAssets.id, mediaIds)).run();
    }
  });

  it("queries dynamic sitemap entries with only published products and visible non-archived collections", async () => {
    const db = createDb(proxy.env.DB);
    const suffix = randomUUID().slice(0, 8);
    const now = new Date();

    const pubProdId = `m54-pub-${suffix}`;
    const draftProdId = `m54-draft-${suffix}`;
    const archProdId = `m54-arch-${suffix}`;
    const visColId = `m54-vis-${suffix}`;
    const hidColId = `m54-hid-${suffix}`;
    const archColId = `m54-archcol-${suffix}`;

    await db
      .insert(products)
      .values([
        {
          id: pubProdId,
          slug: `m54-pub-${suffix}`,
          nameEn: "Published SEO Bag",
          nameAr: "حقيبة منشورة",
          descriptionEn: "Published.",
          descriptionAr: "منشورة.",
          priceAmount: 7500,
          status: "published",
          sortOrder: 95,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: draftProdId,
          slug: `m54-draft-${suffix}`,
          nameEn: "Draft SEO Bag",
          nameAr: "مسودة",
          descriptionEn: "Draft.",
          descriptionAr: "مسودة.",
          priceAmount: 7500,
          status: "draft",
          sortOrder: 96,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: archProdId,
          slug: `m54-arch-${suffix}`,
          nameEn: "Archived SEO Bag",
          nameAr: "مؤرشفة",
          descriptionEn: "Archived.",
          descriptionAr: "مؤرشفة.",
          priceAmount: 7500,
          status: "archived",
          sortOrder: 97,
          createdAt: now,
          updatedAt: now,
        },
      ])
      .run();

    await db
      .insert(collections)
      .values([
        {
          id: visColId,
          slug: `m54-vis-${suffix}`,
          nameEn: "Visible SEO Collection",
          nameAr: "مجموعة ظاهرة",
          isVisible: true,
          sortOrder: 95,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: hidColId,
          slug: `m54-hid-${suffix}`,
          nameEn: "Hidden SEO Collection",
          nameAr: "مجموعة مخفية",
          isVisible: false,
          sortOrder: 96,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: archColId,
          slug: `m54-archcol-${suffix}`,
          nameEn: "Archived SEO Collection",
          nameAr: "مجموعة مؤرشفة",
          isVisible: true,
          archivedAt: now,
          sortOrder: 97,
          createdAt: now,
          updatedAt: now,
        },
      ])
      .run();

    try {
      const sitemapData = await querySitemapEntries(db);
      const prodSlugs = sitemapData.products.map((p) => p.slug);
      const colSlugs = sitemapData.collections.map((c) => c.slug);

      expect(prodSlugs).toContain(`m54-pub-${suffix}`);
      expect(prodSlugs).not.toContain(`m54-draft-${suffix}`);
      expect(prodSlugs).not.toContain(`m54-arch-${suffix}`);

      expect(colSlugs).toContain(`m54-vis-${suffix}`);
      expect(colSlugs).not.toContain(`m54-hid-${suffix}`);
      expect(colSlugs).not.toContain(`m54-archcol-${suffix}`);

      const built = buildSitemapEntries({
        origin: "https://shop.example.com",
        defaultLanguage: sitemapData.defaultLanguage,
        products: sitemapData.products,
        collections: sitemapData.collections,
      });
      const builtUrls = built.map((item) => item.url);
      expect(builtUrls).toContain(`https://shop.example.com/products/m54-pub-${suffix}`);
      expect(builtUrls).toContain(`https://shop.example.com/ar/products/m54-pub-${suffix}`);
      expect(builtUrls).toContain(`https://shop.example.com/collections/m54-vis-${suffix}`);
      expect(builtUrls).toContain(`https://shop.example.com/ar/collections/m54-vis-${suffix}`);
      expect(builtUrls).not.toContain(`https://shop.example.com/products/m54-draft-${suffix}`);
      expect(builtUrls).not.toContain(`https://shop.example.com/collections/m54-hid-${suffix}`);
    } finally {
      await db
        .delete(products)
        .where(inArray(products.id, [pubProdId, draftProdId, archProdId]))
        .run();
      await db
        .delete(collections)
        .where(inArray(collections.id, [visColId, hidColId, archColId]))
        .run();
    }
  });
});
