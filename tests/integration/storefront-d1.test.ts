import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import { createDb } from "@/db";
import { collections, products } from "@/db/schema";
import {
  queryCollectionDetailBySlug,
  queryHasVisibleCollections,
  queryPublishedProductBySlug,
  queryPublishedProducts,
  querySiteContent,
  queryStoreSettings,
  queryVisibleCollections,
} from "@/lib/storefront/queries";
import { seedStorefrontDemoData } from "@/lib/storefront/seed-demo";

describe("local D1 storefront queries and seeded catalog visibility", () => {
  let proxy: Awaited<ReturnType<typeof getPlatformProxy<{ DB: D1Database }>>>;
  const cleanupCollectionIds: string[] = [];
  const cleanupProductIds: string[] = [];

  beforeAll(async () => {
    proxy = await getPlatformProxy<{ DB: D1Database }>({
      configPath: "./wrangler.jsonc",
    });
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
});
