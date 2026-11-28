import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import { createDb } from "@/db";
import {
  collections,
  mediaAssets,
  productCollections,
  productImages,
  products,
  productVariants,
  siteContent,
  storeSettings,
} from "@/db/schema";

describe("local D1 schema, migrations, and catalog/site CRUD", () => {
  let proxy: Awaited<ReturnType<typeof getPlatformProxy<{ DB: D1Database }>>>;

  beforeAll(async () => {
    proxy = await getPlatformProxy<{ DB: D1Database }>({
      configPath: "./wrangler.jsonc",
    });
  });

  afterAll(async () => {
    await proxy.dispose();
  });

  it("has all 14 migrated tables in local D1", async () => {
    const result = await proxy.env.DB.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name",
    ).all<{ name: string }>();

    const names = result.results.map((r) => r.name);
    for (const expectedTable of [
      "infra_checks",
      "user",
      "session",
      "account",
      "verification",
      "rate_limit",
      "media_assets",
      "collections",
      "products",
      "product_collections",
      "product_variants",
      "product_images",
      "store_settings",
      "site_content",
    ]) {
      expect(names).toContain(expectedTable);
    }
  });

  it("performs CRUD, relational queries, unique constraints, and restrict/cascade deletes", async () => {
    const db = createDb(proxy.env.DB);
    const suffix = randomUUID().slice(0, 8);
    const mediaId = `media-${suffix}`;
    const collectionId = `col-${suffix}`;
    const productId = `prod-${suffix}`;
    const variantId = `var-${suffix}`;
    const productImageId = `pimg-${suffix}`;
    const settingsId = `settings-${suffix}`;
    const contentId = `content-${suffix}`;

    try {
      await db
        .insert(mediaAssets)
        .values({
          id: mediaId,
          provider: "imagekit",
          providerFileId: `ik_${suffix}`,
          url: `https://ik.imagekit.io/placeholder/test-${suffix}.webp`,
          filePath: `/test-${suffix}.webp`,
          fileName: `test-${suffix}.webp`,
          mimeType: "image/webp",
          sizeBytes: 12345,
          width: 1200,
          height: 1500,
          altEn: "Placeholder bag angle",
          altAr: "صورة حقيبة تجريبية",
        })
        .run();

      await db
        .insert(collections)
        .values({
          id: collectionId,
          slug: `collection-${suffix}`,
          nameEn: "Test Collection",
          nameAr: "مجموعة تجريبية",
          coverMediaId: mediaId,
          sortOrder: 1,
          isVisible: true,
        })
        .run();

      await db
        .insert(products)
        .values({
          id: productId,
          slug: `bag-${suffix}`,
          sku: `SKU-${suffix}`,
          status: "draft",
          nameEn: "Placeholder Handbag",
          nameAr: "حقيبة يد تجريبية",
          descriptionEn: "Editorial placeholder description.",
          descriptionAr: "وصف تجريبي.",
          priceAmount: 4500,
          isFeatured: true,
        })
        .run();

      await db
        .insert(productCollections)
        .values({
          productId,
          collectionId,
          sortOrder: 0,
        })
        .run();

      await db
        .insert(productVariants)
        .values({
          id: variantId,
          productId,
          colorNameEn: "Espresso",
          colorNameAr: "إسبريسو",
          colorHex: "#24201E",
          sku: `SKU-${suffix}-ESP`,
          stockQuantity: 5,
          lowStockThreshold: 2,
          availability: "in_stock",
        })
        .run();

      await db
        .insert(productImages)
        .values({
          id: productImageId,
          productId,
          mediaAssetId: mediaId,
          variantId,
          sortOrder: 0,
          isPrimary: true,
        })
        .run();

      // Enforce unique slug constraint
      await expect(
        db
          .insert(products)
          .values({
            id: `dup-${suffix}`,
            slug: `bag-${suffix}`,
            nameEn: "Duplicate",
            nameAr: "مكرر",
            priceAmount: 1000,
          })
          .run(),
      ).rejects.toThrow();

      // Update product and variant inventory
      await db
        .update(products)
        .set({ status: "published", publishedAt: new Date() })
        .where(eq(products.id, productId))
        .run();

      await db
        .update(productVariants)
        .set({ stockQuantity: 1, availability: "low_stock" })
        .where(eq(productVariants.id, variantId))
        .run();

      const loadedProduct = await db.query.products.findFirst({
        where: eq(products.id, productId),
        with: {
          collectionLinks: { with: { collection: true } },
          variants: true,
          images: { with: { mediaAsset: true } },
        },
      });

      expect(loadedProduct?.status).toBe("published");
      expect(loadedProduct?.variants[0]?.stockQuantity).toBe(1);
      expect(loadedProduct?.variants[0]?.availability).toBe("low_stock");
      expect(loadedProduct?.collectionLinks[0]?.collection.slug).toBe(`collection-${suffix}`);
      expect(loadedProduct?.images[0]?.mediaAsset.providerFileId).toBe(`ik_${suffix}`);

      // Referential integrity: cannot delete mediaAsset while referenced by product_images (onDelete: restrict)
      await expect(
        db.delete(mediaAssets).where(eq(mediaAssets.id, mediaId)).run(),
      ).rejects.toThrow();

      // Store settings & site content CRUD
      await db
        .insert(storeSettings)
        .values({
          id: settingsId,
          currency: "EGP",
          defaultLanguage: "en",
          supportedLanguages: ["en", "ar"],
        })
        .run();

      await db
        .insert(siteContent)
        .values({
          id: contentId,
          heroTitleEn: "Placeholder Hero",
          heroTitleAr: "عنوان تجريبي",
          instagramGalleryUrls: ["https://instagram.com/placeholder"],
        })
        .run();

      const savedSettings = await db
        .select()
        .from(storeSettings)
        .where(eq(storeSettings.id, settingsId))
        .get();
      expect(savedSettings?.currency).toBe("EGP");
      expect(savedSettings?.supportedLanguages).toEqual(["en", "ar"]);

      // Deleting product cascades to variants, collection links, and product_images
      await db.delete(products).where(eq(products.id, productId)).run();
      const remainingVariants = await db
        .select()
        .from(productVariants)
        .where(eq(productVariants.productId, productId))
        .all();
      expect(remainingVariants).toHaveLength(0);

      // Now mediaAsset can be deleted safely (collection coverMediaId sets to null on delete)
      await db.delete(mediaAssets).where(eq(mediaAssets.id, mediaId)).run();
      const updatedCollection = await db
        .select()
        .from(collections)
        .where(eq(collections.id, collectionId))
        .get();
      expect(updatedCollection?.coverMediaId).toBeNull();
    } finally {
      await db.delete(productImages).where(eq(productImages.id, productImageId)).run().catch(() => {});
      await db.delete(productCollections).where(eq(productCollections.productId, productId)).run().catch(() => {});
      await db.delete(productVariants).where(eq(productVariants.id, variantId)).run().catch(() => {});
      await db.delete(products).where(eq(products.id, productId)).run().catch(() => {});
      await db.delete(collections).where(eq(collections.id, collectionId)).run().catch(() => {});
      await db.delete(mediaAssets).where(eq(mediaAssets.id, mediaId)).run().catch(() => {});
      await db.delete(storeSettings).where(eq(storeSettings.id, settingsId)).run().catch(() => {});
      await db.delete(siteContent).where(eq(siteContent.id, contentId)).run().catch(() => {});
    }
  });
});
