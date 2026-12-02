import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDb } from "@/db";
import { mediaAssets } from "@/db/schema/catalog";
import {
  AdminCollectionServiceError,
  createAdminCollection,
  queryAdminCollectionDetail,
  queryAdminCollectionsList,
  updateAdminCollection,
  updateAdminCollectionLifecycle,
} from "@/lib/admin/collections";
import {
  ADMIN_PRODUCT_MAX_UPLOAD_BYTES,
  uploadProductMediaAsset,
} from "@/lib/admin/media";
import { queryAdminOverviewData } from "@/lib/admin/overview";
import { createAdminProduct } from "@/lib/admin/products";
import { ImageKitMediaAdapter } from "@/lib/media/imagekit-adapter";
import {
  queryCollectionDetailBySlug,
  queryHasVisibleCollections,
  queryPublishedProductBySlug,
  queryVisibleCollections,
} from "@/lib/storefront/queries";
import { createIsolatedD1Proxy } from "./d1-isolated";

const PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

describe("M4.3 admin collections management D1 integration", () => {
  let proxy: Awaited<ReturnType<typeof createIsolatedD1Proxy>>;
  const deletedRemoteIds: string[] = [];

  function createMockAdapter() {
    let seq = 0;
    return new ImageKitMediaAdapter({
      urlEndpoint: "https://ik.imagekit.io/demo-store",
      privateKey: "test_private_key_not_real",
      maxUploadBytes: ADMIN_PRODUCT_MAX_UPLOAD_BYTES,
      fetchFn: async (input, init) => {
        if (init?.method === "DELETE") {
          deletedRemoteIds.push(String(input).split("/").pop() ?? "");
          return new Response(null, { status: 204 });
        }
        seq += 1;
        return new Response(
          JSON.stringify({
            fileId: `ik_col_${seq}_${randomUUID().slice(0, 6)}`,
            name: `col-${seq}.png`,
            url: `https://ik.imagekit.io/demo-store/collections/col-${seq}.png`,
            filePath: `/collections/col-${seq}.png`,
            size: PNG_BYTES.byteLength,
            width: 1200,
            height: 800,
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

  it("handles collection CRUD, cover/banner imagery, empty collections, product ordering, archive/restore, and storefront gating", async () => {
    const db = createDb(proxy.env.DB);
    const storage = createMockAdapter();

    // Initially zero collections -> storefront hides collections
    expect(await queryHasVisibleCollections(db)).toBe(false);
    expect(await queryVisibleCollections(db)).toEqual([]);

    // Standalone published product with zero collections remains publicly accessible
    const standaloneProd = await createAdminProduct(db, {
      nameEn: "Solo Leather Tote",
      nameAr: "حقيبة جلدية منفردة",
      slug: "solo-leather-tote",
      status: "published",
      priceAmount: 4500,
      isFeatured: true,
      isBestSeller: false,
      isNewArrival: false,
      inventoryMode: "product",
      availability: "in_stock",
      stockQuantity: 4,
      lowStockThreshold: 2,
      collectionIds: [],
    });

    const assignedProd = await createAdminProduct(db, {
      nameEn: "Atelier Evening Clutch",
      nameAr: "كلاتش سهرة",
      slug: "atelier-evening-clutch",
      status: "published",
      priceAmount: 3800,
      isFeatured: false,
      isBestSeller: true,
      isNewArrival: true,
      inventoryMode: "product",
      availability: "in_stock",
      stockQuantity: 3,
      lowStockThreshold: 2,
      collectionIds: [],
    });

    const coverImg = await uploadProductMediaAsset(db, storage, {
      bytes: PNG_BYTES,
      fileName: "cover.png",
      mimeType: "image/png",
      folder: "collections",
    });
    const bannerImg = await uploadProductMediaAsset(db, storage, {
      bytes: PNG_BYTES,
      fileName: "banner.png",
      mimeType: "image/png",
      folder: "collections",
    });

    // 1. Create hidden empty collection
    const created = await createAdminCollection(db, {
      nameEn: "Atelier Heritage",
      nameAr: "تراث أتيليه",
      slug: "atelier-heritage",
      descriptionEn: "Handcrafted essentials.",
      descriptionAr: "أساسيات مصنوعة يدوياً.",
      coverMediaId: coverImg.id,
      bannerMediaId: bannerImg.id,
      sortOrder: 1,
      isVisible: false,
      productIds: [],
    });

    expect(created.isVisible).toBe(false);
    expect(created.productIds).toEqual([]);
    expect(await queryHasVisibleCollections(db)).toBe(false);
    expect(await queryCollectionDetailBySlug(db, "atelier-heritage")).toBeNull();

    // Duplicate slug rejected cleanly
    await expect(
      createAdminCollection(db, {
        nameEn: "Duplicate",
        nameAr: "مكرر",
        slug: "atelier-heritage",
        isVisible: false,
      }),
    ).rejects.toBeInstanceOf(AdminCollectionServiceError);

    // 2. Publish empty collection -> visible on storefront with 0 products cleanly
    await updateAdminCollectionLifecycle(db, created.id, "publish");
    expect(await queryHasVisibleCollections(db)).toBe(true);
    const emptyDetail = await queryCollectionDetailBySlug(db, "atelier-heritage");
    expect(emptyDetail?.products).toEqual([]);
    expect(emptyDetail?.collection.coverImage?.id).toBe(coverImg.id);
    expect(emptyDetail?.collection.bannerImage?.id).toBe(bannerImg.id);

    // 3. Assign products in explicit order & remove banner -> banner asset cleaned up
    const updated = await updateAdminCollection(
      db,
      created.id,
      {
        nameEn: "Atelier Heritage Updated",
        nameAr: "تراث أتيليه محدث",
        slug: "atelier-heritage",
        descriptionEn: "Updated copy.",
        descriptionAr: "وصف محدث.",
        coverMediaId: coverImg.id,
        bannerMediaId: null,
        sortOrder: 2,
        isVisible: true,
        productIds: [assignedProd.id, standaloneProd.id],
      },
      storage,
    );

    expect(updated.productIds).toEqual([assignedProd.id, standaloneProd.id]);
    const orphanedBanner = await db
      .select()
      .from(mediaAssets)
      .where(eq(mediaAssets.id, bannerImg.id))
      .get();
    expect(orphanedBanner).toBeUndefined();
    expect(deletedRemoteIds.length).toBe(1);

    const populatedDetail = await queryCollectionDetailBySlug(db, "atelier-heritage");
    expect(populatedDetail?.products.map((p) => p.id)).toEqual([
      assignedProd.id,
      standaloneProd.id,
    ]);

    // Product detail includes visible collection link
    const pdpVisible = await queryPublishedProductBySlug(db, "atelier-evening-clutch");
    expect(pdpVisible?.product.collections).toHaveLength(1);

    // 4. Archive collection -> hidden from storefront, overview updates, but assigned products remain published!
    const archived = await updateAdminCollectionLifecycle(db, created.id, "archive");
    expect(archived.archivedAt).not.toBeNull();
    expect(archived.isVisible).toBe(false);
    expect(await queryHasVisibleCollections(db)).toBe(false);
    expect(await queryCollectionDetailBySlug(db, "atelier-heritage")).toBeNull();

    // Cannot directly publish while archived without restoring first
    await expect(
      updateAdminCollectionLifecycle(db, created.id, "publish"),
    ).rejects.toBeInstanceOf(AdminCollectionServiceError);

    // Product remains published and accessible without failing!
    const pdpAfterArchive = await queryPublishedProductBySlug(
      db,
      "atelier-evening-clutch",
    );
    expect(pdpAfterArchive?.product.id).toBe(assignedProd.id);
    expect(pdpAfterArchive?.product.collections).toEqual([]);

    const overview = await queryAdminOverviewData(db);
    expect(overview.counts.totalCollections).toBe(1);
    expect(overview.counts.visibleCollections).toBe(0);

    // 5. Restore -> unarchived in hidden state, preserves product assignments, then publish back cleanly
    const restored = await updateAdminCollectionLifecycle(db, created.id, "restore");
    expect(restored.archivedAt).toBeNull();
    expect(restored.isVisible).toBe(false);
    expect(restored.productIds).toEqual([assignedProd.id, standaloneProd.id]);

    const publishedAgain = await updateAdminCollectionLifecycle(
      db,
      created.id,
      "publish",
    );
    expect(publishedAgain.isVisible).toBe(true);
    expect(await queryHasVisibleCollections(db)).toBe(true);

    // 6. Filter/search/pagination verification
    const listFiltered = await queryAdminCollectionsList(db, {
      q: "updated",
      state: "visible",
      membership: "non_empty",
    });
    expect(listFiltered.items).toHaveLength(1);
    const reloaded = await queryAdminCollectionDetail(db, created.id);
    expect(reloaded?.nameEn).toBe("Atelier Heritage Updated");
  });
});
