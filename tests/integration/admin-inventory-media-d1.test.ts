import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDb } from "@/db";
import { mediaAssets, productVariants, products } from "@/db/schema/catalog";
import { siteContent as siteContentTable, storeSettings as storeSettingsTable } from "@/db/schema/site";
import { createAdminCollection, updateAdminCollection } from "@/lib/admin/collections";
import {
  AdminInventoryServiceError,
  queryAdminInventoryList,
  updateAdminProductInventory,
} from "@/lib/admin/inventory";
import {
  ADMIN_PRODUCT_MAX_UPLOAD_BYTES,
  deleteMediaAssetStrict,
  inspectMediaAssetReferences,
  queryAdminMediaLibrary,
  uploadProductMediaAsset,
} from "@/lib/admin/media";
import { createAdminProduct } from "@/lib/admin/products";
import { ImageKitMediaAdapter } from "@/lib/media/imagekit-adapter";
import { MediaStorageError } from "@/lib/media/storage";
import { createIsolatedD1Proxy } from "./d1-isolated";

const PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

describe("M4.4 inventory & media library D1 integration", () => {
  let proxy: Awaited<ReturnType<typeof createIsolatedD1Proxy>>;
  const deletedRemoteIds: string[] = [];
  let failRemoteDelete = false;

  function createMockAdapter() {
    let seq = 0;
    return new ImageKitMediaAdapter({
      urlEndpoint: "https://ik.imagekit.io/demo-store",
      privateKey: "test_private_key_not_real",
      maxUploadBytes: ADMIN_PRODUCT_MAX_UPLOAD_BYTES,
      fetchFn: async (input, init) => {
        if (init?.method === "DELETE") {
          if (failRemoteDelete) {
            return new Response(JSON.stringify({ message: "Upstream error" }), {
              status: 502,
            });
          }
          deletedRemoteIds.push(String(input).split("/").pop() ?? "");
          return new Response(null, { status: 204 });
        }
        seq += 1;
        return new Response(
          JSON.stringify({
            fileId: `ik_m44_${seq}_${randomUUID().slice(0, 6)}`,
            name: `media-${seq}.png`,
            url: `https://ik.imagekit.io/demo-store/library/media-${seq}.png`,
            filePath: `/library/media-${seq}.png`,
            size: PNG_BYTES.byteLength,
            width: 1000,
            height: 1200,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      },
    });
  }

  beforeAll(async () => {
    proxy = await createIsolatedD1Proxy();
  });

  afterAll(async () => {
    await proxy.dispose();
  });

  it("enforces exclusive inventory source-of-truth, automatic availability transitions, threshold updates, and made_to_order preservation", async () => {
    const db = createDb(proxy.env.DB);

    const standalone = await createAdminProduct(db, {
      nameEn: "Atelier Solo Carry",
      nameAr: "حقيبة منفردة",
      slug: "atelier-solo-carry",
      sku: "SOLO-M44",
      status: "published",
      priceAmount: 4200,
      isFeatured: false,
      isBestSeller: false,
      isNewArrival: false,
      inventoryMode: "product",
      availability: "in_stock",
      stockQuantity: 6,
      lowStockThreshold: 2,
    });

    // Reject variant-mode patch against standalone product
    await expect(
      updateAdminProductInventory(db, standalone.id, {
        mode: "variants",
        variants: [
          {
            variantId: "nonexistent",
            stockQuantity: 2,
            lowStockThreshold: 2,
            madeToOrder: false,
          },
        ],
      }),
    ).rejects.toBeInstanceOf(AdminInventoryServiceError);

    // Stock 2 <= threshold 2 -> auto low_stock
    const lowStep = await updateAdminProductInventory(db, standalone.id, {
      mode: "product",
      stockQuantity: 2,
      lowStockThreshold: 2,
      madeToOrder: false,
    });
    expect(lowStep.sourceOfTruth).toBe("product");
    expect(lowStep.availability).toBe("low_stock");

    // Stock 0 -> auto out_of_stock
    const outStep = await updateAdminProductInventory(db, standalone.id, {
      mode: "product",
      stockQuantity: 0,
      lowStockThreshold: 2,
      madeToOrder: false,
    });
    expect(outStep.availability).toBe("out_of_stock");

    // Raise threshold to 5 when stock is 4 -> low_stock
    const thrStep = await updateAdminProductInventory(db, standalone.id, {
      mode: "product",
      stockQuantity: 4,
      lowStockThreshold: 5,
      madeToOrder: false,
    });
    expect(thrStep.availability).toBe("low_stock");

    // Set made_to_order -> never overwritten even with stock = 0 or 10
    const mtoZero = await updateAdminProductInventory(db, standalone.id, {
      mode: "product",
      stockQuantity: 0,
      lowStockThreshold: 2,
      madeToOrder: true,
    });
    expect(mtoZero.availability).toBe("made_to_order");

    // Variant-tracked product
    const withVariants = await createAdminProduct(db, {
      nameEn: "Solstice Duo Tote",
      nameAr: "حقيبة توت ثنائية",
      slug: "solstice-duo-tote",
      sku: "DUO-M44",
      status: "published",
      priceAmount: 5900,
      isFeatured: true,
      isBestSeller: false,
      isNewArrival: false,
      inventoryMode: "variants",
      availability: "in_stock",
      stockQuantity: 50,
      lowStockThreshold: 2,
      variants: [
        {
          colorNameEn: "Espresso",
          colorNameAr: "إسبريسو",
          colorHex: "#24201E",
          sku: "DUO-ESP",
          stockQuantity: 5,
          lowStockThreshold: 2,
          availability: "in_stock",
          isActive: true,
        },
        {
          colorNameEn: "Burgundy",
          colorNameAr: "عنابي",
          colorHex: "#4A292D",
          sku: "DUO-BRG",
          stockQuantity: 0,
          lowStockThreshold: 2,
          availability: "out_of_stock",
          isActive: true,
        },
      ],
    });

    // Reject product-mode patch on variant-tracked product
    await expect(
      updateAdminProductInventory(db, withVariants.id, {
        mode: "product",
        stockQuantity: 10,
        lowStockThreshold: 2,
        madeToOrder: false,
      }),
    ).rejects.toBeInstanceOf(AdminInventoryServiceError);

    const espVar = withVariants.variants[0]!;
    const brgVar = withVariants.variants[1]!;

    // Update Espresso to 1 (low_stock) and Burgundy to made_to_order (stock 0)
    const updatedVars = await updateAdminProductInventory(db, withVariants.id, {
      mode: "variants",
      variants: [
        {
          variantId: espVar.id,
          stockQuantity: 1,
          lowStockThreshold: 2,
          madeToOrder: false,
        },
        {
          variantId: brgVar.id,
          stockQuantity: 0,
          lowStockThreshold: 2,
          madeToOrder: true,
        },
      ],
    });

    expect(updatedVars.sourceOfTruth).toBe("variants");
    expect(updatedVars.stockQuantity).toBe(0);
    expect(updatedVars.effectiveStock).toBe(1);
    expect(updatedVars.availability).toBe("low_stock");
    expect(updatedVars.activeVariants[1]?.availability).toBe("made_to_order");

    // Verify products.stock_quantity remained 0 in D1 (no double counting!)
    const dbProductRow = await db
      .select()
      .from(products)
      .where(eq(products.id, withVariants.id))
      .get();
    expect(dbProductRow?.stockQuantity).toBe(0);

    // Search & filter in inventory list
    const filteredMto = await queryAdminInventoryList(db, {
      availability: "made_to_order",
    });
    expect(filteredMto.items.map((i) => i.productId).sort()).toEqual(
      [standalone.id, withVariants.id].sort(),
    );

    const searchBySku = await queryAdminInventoryList(db, { q: "DUO-BRG" });
    expect(searchBySku.items).toHaveLength(1);
    expect(searchBySku.items[0]?.productId).toBe(withVariants.id);

    // If all variants are deactivated, exclusive rule falls back to product-level source of truth
    await db
      .update(productVariants)
      .set({ isActive: false })
      .where(eq(productVariants.productId, withVariants.id))
      .run();

    const fallbackList = await queryAdminInventoryList(db, { q: "DUO-M44" });
    expect(fallbackList.items[0]?.sourceOfTruth).toBe("product");
    expect(fallbackList.items[0]?.inactiveVariantCount).toBe(2);
  });

  it("inspects all 6 media reference locations, prevents unsafe deletion, handles config/upstream delete errors, and removes unreferenced assets", async () => {
    const db = createDb(proxy.env.DB);
    const storage = createMockAdapter();

    const asset = await uploadProductMediaAsset(db, storage, {
      bytes: PNG_BYTES,
      fileName: "shared-check.png",
      mimeType: "image/png",
      folder: "library",
      altEn: "Shared editorial bag",
      altAr: "صورة حقيبة",
    });

    // 1. Referenced by product_images
    const prod = await createAdminProduct(db, {
      nameEn: "Media Linked Bag",
      nameAr: "حقيبة مرتبطة",
      slug: "media-linked-bag",
      status: "draft",
      priceAmount: 3000,
      isFeatured: false,
      isBestSeller: false,
      isNewArrival: false,
      inventoryMode: "product",
      availability: "in_stock",
      stockQuantity: 2,
      lowStockThreshold: 1,
      images: [{ mediaAssetId: asset.id, isPrimary: true }],
    });

    let refs = await inspectMediaAssetReferences(db, asset.id);
    expect(refs?.byLocation.productImages).toBe(1);
    expect(
      (await deleteMediaAssetStrict(db, asset.id, storage)).deleted,
    ).toBe(false);

    // Detach product image using non-deleting direct product update won't delete because we detach via collection/site setup next:
    // Keep testing remaining 5 locations first by deleting product and adding collection cover/banner + settings logo + hero + instagram gallery
    await db.delete(products).where(eq(products.id, prod.id)).run();

    // 2 & 3. Referenced by collection coverMediaId AND bannerMediaId
    const col = await createAdminCollection(db, {
      nameEn: "Media Collection",
      nameAr: "مجموعة صور",
      slug: "media-collection",
      coverMediaId: asset.id,
      bannerMediaId: asset.id,
      isVisible: false,
    });
    refs = await inspectMediaAssetReferences(db, asset.id);
    expect(refs?.byLocation.collectionCovers).toBe(1);
    expect(refs?.byLocation.collectionBanners).toBe(1);
    expect(
      (await deleteMediaAssetStrict(db, asset.id, storage)).deleted,
    ).toBe(false);
    // 4. Attach to store_settings.logo_media_id BEFORE detaching from collection so auto-prune preserves shared asset
    await db
      .insert(storeSettingsTable)
      .values({
        id: "default",
        logoMediaId: asset.id,
      })
      .onConflictDoUpdate({
        target: storeSettingsTable.id,
        set: { logoMediaId: asset.id },
      })
      .run();

    await updateAdminCollection(
      db,
      col.id,
      {
        nameEn: col.nameEn,
        nameAr: col.nameAr,
        slug: col.slug,
        coverMediaId: null,
        bannerMediaId: null,
        isVisible: false,
      },
      null,
    );

    refs = await inspectMediaAssetReferences(db, asset.id);
    expect(refs?.byLocation.collectionCovers).toBe(0);
    expect(refs?.byLocation.collectionBanners).toBe(0);
    expect(refs?.byLocation.storeLogo).toBe(1);
    expect(
      (await deleteMediaAssetStrict(db, asset.id, storage)).deleted,
    ).toBe(false);
    await db
      .update(storeSettingsTable)
      .set({ logoMediaId: null, faviconMediaId: asset.id, ogMediaId: asset.id })
      .where(eq(storeSettingsTable.id, "default"))
      .run();

    refs = await inspectMediaAssetReferences(db, asset.id);
    expect(refs?.byLocation.storeFavicon).toBe(1);
    expect(refs?.byLocation.storeOgImage).toBe(1);
    expect(
      (await deleteMediaAssetStrict(db, asset.id, storage)).deleted,
    ).toBe(false);

    await db
      .update(storeSettingsTable)
      .set({ faviconMediaId: null, ogMediaId: null })
      .where(eq(storeSettingsTable.id, "default"))
      .run();

    // 5. Referenced by site_content.hero_media_id
    await db
      .insert(siteContentTable)
      .values({
        id: "default",
        heroMediaId: asset.id,
        instagramGalleryUrls: [],
      })
      .onConflictDoUpdate({
        target: siteContentTable.id,
        set: { heroMediaId: asset.id, instagramGalleryUrls: [] },
      })
      .run();

    refs = await inspectMediaAssetReferences(db, asset.id);
    expect(refs?.byLocation.homepageHero).toBe(1);
    expect(
      (await deleteMediaAssetStrict(db, asset.id, storage)).deleted,
    ).toBe(false);

    // 6. Referenced ONLY by site_content.instagram_gallery_urls (with ImageKit query transform!)
    await db
      .update(siteContentTable)
      .set({
        heroMediaId: null,
        instagramGalleryUrls: [`${asset.url}?tr=w-600,q-80`],
      })
      .where(eq(siteContentTable.id, "default"))
      .run();

    refs = await inspectMediaAssetReferences(db, asset.id);
    expect(refs?.byLocation.instagramGallery).toBe(1);
    const blockedByInsta = await deleteMediaAssetStrict(db, asset.id, storage);
    expect(blockedByInsta.deleted).toBe(false);
    if (!blockedByInsta.deleted && blockedByInsta.reason === "in_use") {
      expect(blockedByInsta.references.totalCount).toBe(1);
      expect(blockedByInsta.references.items[0]?.location).toBe(
        "instagram_gallery",
      );
    }

    // Clear instagram gallery reference -> 0 references across all 6 locations
    await db
      .update(siteContentTable)
      .set({ instagramGalleryUrls: [] })
      .where(eq(siteContentTable.id, "default"))
      .run();

    // Media Library query reports unused cleanly
    const libraryUnused = await queryAdminMediaLibrary(db, {
      usage: "unused",
      q: "shared editorial",
    });
    expect(libraryUnused.items).toHaveLength(1);
    expect(libraryUnused.items[0]?.references.totalCount).toBe(0);

    // Missing ImageKit storage fails clearly with CONFIG_ERROR (503) without deleting D1 row
    await expect(
      deleteMediaAssetStrict(db, asset.id, null),
    ).rejects.toBeInstanceOf(MediaStorageError);

    // Upstream ImageKit delete failure fails cleanly without deleting D1 row
    failRemoteDelete = true;
    await expect(
      deleteMediaAssetStrict(db, asset.id, storage),
    ).rejects.toBeInstanceOf(MediaStorageError);
    failRemoteDelete = false;

    const stillPresent = await db
      .select()
      .from(mediaAssets)
      .where(eq(mediaAssets.id, asset.id))
      .get();
    expect(stillPresent).toBeDefined();

    // Successful ImageKit + D1 deletion when unreferenced
    const deleted = await deleteMediaAssetStrict(db, asset.id, storage);
    expect(deleted.deleted).toBe(true);
    expect(deletedRemoteIds.length).toBe(1);
    expect(
      await db.select().from(mediaAssets).where(eq(mediaAssets.id, asset.id)).get(),
    ).toBeUndefined();
  });
});
