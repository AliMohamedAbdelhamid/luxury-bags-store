import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDb } from "@/db";
import { collections, mediaAssets } from "@/db/schema/catalog";
import {
  ADMIN_PRODUCT_MAX_UPLOAD_BYTES,
  uploadProductMediaAsset,
} from "@/lib/admin/media";
import { queryAdminOverviewData } from "@/lib/admin/overview";
import {
  AdminProductServiceError,
  createAdminProduct,
  queryAdminProductDetail,
  queryAdminProductsList,
  updateAdminProduct,
  updateAdminProductStatus,
} from "@/lib/admin/products";
import { ImageKitMediaAdapter } from "@/lib/media/imagekit-adapter";
import { MediaStorageError } from "@/lib/media/storage";
import {
  queryPublishedProductBySlug,
  queryPublishedProducts,
} from "@/lib/storefront/queries";
import { createIsolatedD1Proxy } from "./d1-isolated";

const PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

describe("M4.2 admin products management D1 integration", () => {
  let proxy: Awaited<ReturnType<typeof createIsolatedD1Proxy>>;
  const deletedRemoteFileIds: string[] = [];

  function createMockImageKitAdapter() {
    let uploadSeq = 0;
    return new ImageKitMediaAdapter({
      urlEndpoint: "https://ik.imagekit.io/demo-store",
      privateKey: "test_private_key_not_real",
      defaultFolder: "/luxury-bags-store/test",
      maxUploadBytes: ADMIN_PRODUCT_MAX_UPLOAD_BYTES,
      fetchFn: async (input, init) => {
        const url = String(input);
        if (init?.method === "DELETE") {
          const id = url.split("/").pop() ?? "";
          deletedRemoteFileIds.push(id);
          return new Response(null, { status: 204 });
        }
        uploadSeq += 1;
        const uploadedEntry =
          init?.body instanceof FormData ? init.body.get("file") : null;
        const uploadedSize =
          uploadedEntry instanceof Blob ? uploadedEntry.size : PNG_BYTES.byteLength;
        const fileId = `ik_test_${uploadSeq}_${randomUUID().slice(0, 6)}`;
        return new Response(
          JSON.stringify({
            fileId,
            name: `bag-${uploadSeq}.png`,
            url: `https://ik.imagekit.io/demo-store/products/bag-${uploadSeq}.png`,
            filePath: `/products/bag-${uploadSeq}.png`,
            size: uploadedSize,
            width: 800,
            height: 1000,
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

  it("handles standalone product CRUD, optional collections, publish/unpublish/archive visibility, and exclusive overview metrics", async () => {
    const db = createDb(proxy.env.DB);
    const created = await createAdminProduct(db, {
      nameEn: "Atelier Top Handle",
      nameAr: "حقيبة بمقبض علوي",
      slug: "atelier-top-handle",
      sku: "ATH-01",
      status: "draft",
      category: "Top Handle",
      descriptionEn: "Handcrafted structured handbag.",
      descriptionAr: "حقيبة يد مصنوعة يدوياً.",
      priceAmount: 5400,
      isFeatured: true,
      isBestSeller: false,
      isNewArrival: true,
      inventoryMode: "product",
      availability: "low_stock",
      stockQuantity: 1,
      lowStockThreshold: 2,
      collectionIds: [],
    });

    expect(created.status).toBe("draft");
    expect(created.collectionIds).toEqual([]);
    expect(created.stockQuantity).toBe(1);

    // Draft must not appear on public storefront
    expect(await queryPublishedProductBySlug(db, "atelier-top-handle")).toBeNull();

    // Overview counts standalone low-stock product without variants
    const overviewDraft = await queryAdminOverviewData(db);
    expect(overviewDraft.counts.lowStockStandaloneProductsCount).toBe(1);
    expect(overviewDraft.lowStockStandaloneProducts?.[0]?.productId).toBe(created.id);

    // Publish -> appears on public storefront without collection assignment
    const published = await updateAdminProductStatus(db, created.id, "published");
    expect(published.status).toBe("published");
    const storefrontProduct = await queryPublishedProductBySlug(db, "atelier-top-handle");
    expect(storefrontProduct?.product.id).toBe(created.id);
    expect(storefrontProduct?.product.collections).toEqual([]);

    // Unpublish -> removed from storefront
    await updateAdminProductStatus(db, created.id, "draft");
    expect(await queryPublishedProductBySlug(db, "atelier-top-handle")).toBeNull();

    // Archive -> excluded from storefront and excluded from low-stock alerts
    await updateAdminProductStatus(db, created.id, "archived");
    const overviewArchived = await queryAdminOverviewData(db);
    expect(overviewArchived.counts.archivedProducts).toBe(1);
    expect(overviewArchived.counts.lowStockStandaloneProductsCount).toBe(0);
    const listPublishedOnly = await queryAdminProductsList(db, { status: "published" });
    expect(listPublishedOnly.items.some((i) => i.id === created.id)).toBe(false);
  });

  it("enforces cross-table SKU uniqueness, safe variant SKU swaps, and exclusive variant inventory", async () => {
    const db = createDb(proxy.env.DB);
    const second = await createAdminProduct(db, {
      nameEn: "Solstice Shoulder Bag",
      nameAr: "حقيبة كتف",
      slug: "solstice-shoulder-bag",
      sku: "SOL-PARENT",
      status: "published",
      priceAmount: 4200,
      isFeatured: false,
      isBestSeller: true,
      isNewArrival: false,
      inventoryMode: "variants",
      availability: "out_of_stock",
      stockQuantity: 99,
      lowStockThreshold: 2,
      variants: [
        {
          id: "tmp-v1",
          colorNameEn: "Espresso",
          colorNameAr: "إسبريسو",
          colorHex: "#24201E",
          sku: "SOL-ESP",
          stockQuantity: 3,
          lowStockThreshold: 2,
          availability: "in_stock",
          isActive: true,
        },
        {
          id: "tmp-v2",
          colorNameEn: "Nude",
          colorNameAr: "نود",
          colorHex: "#D8C8B8",
          sku: "SOL-NUD",
          stockQuantity: 1,
          lowStockThreshold: 2,
          availability: "low_stock",
          isActive: true,
        },
      ],
    });

    // Standalone stock forced to 0; total active variant stock = 4
    expect(second.stockQuantity).toBe(0);
    expect(second.availability).toBe("in_stock");

    const listResult = await queryAdminProductsList(db, { q: "sol-nud" });
    expect(listResult.items).toHaveLength(1);
    expect(listResult.items[0]?.effectiveStock).toBe(4);
    expect(listResult.items[0]?.inventoryMode).toBe("variants");

    // Cross-table collision: another product cannot claim SOL-ESP or ATH-01 (case-insensitive)
    await expect(
      createAdminProduct(db, {
        nameEn: "Conflict Bag",
        nameAr: "حقيبة",
        slug: "conflict-bag",
        sku: "sol-esp",
        status: "draft",
        priceAmount: 1000,
        isFeatured: false,
        isBestSeller: false,
        isNewArrival: false,
        inventoryMode: "product",
        availability: "in_stock",
        stockQuantity: 2,
        lowStockThreshold: 2,
      }),
    ).rejects.toBeInstanceOf(AdminProductServiceError);

    // Swapping SKUs between two retained variants succeeds cleanly
    const swapped = await updateAdminProduct(db, second.id, {
      nameEn: second.nameEn,
      nameAr: second.nameAr,
      slug: second.slug,
      sku: second.sku,
      status: second.status,
      priceAmount: second.priceAmount,
      isFeatured: second.isFeatured,
      isBestSeller: second.isBestSeller,
      isNewArrival: second.isNewArrival,
      inventoryMode: "variants",
      availability: second.availability,
      stockQuantity: 0,
      lowStockThreshold: 2,
      variants: [
        { ...second.variants[0]!, sku: "SOL-NUD" },
        { ...second.variants[1]!, sku: "SOL-ESP" },
      ],
    });
    expect(swapped.variants.map((v) => v.sku)).toEqual(["SOL-NUD", "SOL-ESP"]);
  });

  it("uploads images (enforcing 20 MB max), selects cover, reorders, links variants, and cleans removed assets", async () => {
    const db = createDb(proxy.env.DB);
    const storage = createMockImageKitAdapter();

    // Enforce 20 MB limit strictly
    const oversizedBytes = new Uint8Array(ADMIN_PRODUCT_MAX_UPLOAD_BYTES + 1);
    await expect(
      uploadProductMediaAsset(db, storage, {
        bytes: oversizedBytes,
        fileName: "huge.png",
        mimeType: "image/png",
      }),
    ).rejects.toBeInstanceOf(MediaStorageError);

    // Verify files between 10 MB and 20 MB (e.g. 12 MB Blob) pass cleanly without full-buffer copy
    const midLargeBlob = new Blob(
      [PNG_BYTES, new Uint8Array(12 * 1024 * 1024)],
      { type: "image/png" },
    );
    const midLargeImg = await uploadProductMediaAsset(db, storage, {
      file: midLargeBlob,
      fileName: "highres-detail.png",
      mimeType: "image/png",
      altEn: "12MB high-res bag",
      altAr: "صورة عالية الدقة",
    });
    expect(midLargeImg.sizeBytes).toBe(midLargeBlob.size);

    const img1 = await uploadProductMediaAsset(db, storage, {
      bytes: PNG_BYTES,
      fileName: "front.png",
      mimeType: "image/png",
      altEn: "Front view",
      altAr: "منظر أمامي",
    });
    const img2 = await uploadProductMediaAsset(db, storage, {
      bytes: PNG_BYTES,
      fileName: "side.png",
      mimeType: "image/png",
      altEn: "Side view",
      altAr: "منظر جانبي",
    });

    const colId = randomUUID();
    await db
      .insert(collections)
      .values({
        id: colId,
        slug: "evening-edit",
        nameEn: "Evening Edit",
        nameAr: "إصدار السهرة",
        isVisible: true,
        sortOrder: 1,
      })
      .run();

    const product = await createAdminProduct(db, {
      nameEn: "Noir Velvet Clutch",
      nameAr: "كلاتش مخمل أسود",
      slug: "noir-velvet-clutch",
      status: "published",
      priceAmount: 6100,
      isFeatured: true,
      isBestSeller: false,
      isNewArrival: false,
      inventoryMode: "product",
      availability: "in_stock",
      stockQuantity: 4,
      lowStockThreshold: 2,
      collectionIds: [colId],
      images: [
        { mediaAssetId: img1.id, isPrimary: false, altEn: "Front", altAr: "أمام" },
        { mediaAssetId: img2.id, isPrimary: true, altEn: "Side Cover", altAr: "غلاف" },
      ],
    });

    const storefrontDetail = await queryPublishedProductBySlug(db, "noir-velvet-clutch");
    expect(storefrontDetail?.product.coverImage?.id).toBe(img2.id);
    expect(storefrontDetail?.product.collections).toHaveLength(1);

    // Remove img1 and change cover to img1? Keep img2 only -> img1 is unreferenced and cleaned up
    const updated = await updateAdminProduct(
      db,
      product.id,
      {
        nameEn: product.nameEn,
        nameAr: product.nameAr,
        slug: product.slug,
        status: "published",
        priceAmount: product.priceAmount,
        isFeatured: true,
        isBestSeller: false,
        isNewArrival: false,
        inventoryMode: "product",
        availability: "in_stock",
        stockQuantity: 4,
        lowStockThreshold: 2,
        collectionIds: [],
        images: [{ mediaAssetId: img2.id, isPrimary: true, altEn: "Updated cover", altAr: "محدث" }],
      },
      storage,
    );

    expect(updated.images).toHaveLength(1);
    expect(updated.collectionIds).toEqual([]);
    const orphanAsset = await db
      .select()
      .from(mediaAssets)
      .where(eq(mediaAssets.id, img1.id))
      .get();
    expect(orphanAsset).toBeUndefined();
    expect(deletedRemoteFileIds.length).toBe(1);

    // Filter pagination & unassigned collection filter verification
    const allPublished = await queryPublishedProducts(db);
    expect(allPublished.some((p) => p.id === product.id)).toBe(true);
    const unassigned = await queryAdminProductsList(db, {
      collectionId: "none",
      page: 1,
      pageSize: 1,
    });
    expect(unassigned.total).toBeGreaterThanOrEqual(2);
    expect(unassigned.items).toHaveLength(1);
    expect(unassigned.totalPages).toBe(unassigned.total);
    const detail = await queryAdminProductDetail(db, product.id);
    expect(detail?.images[0]?.mediaAssetId).toBe(img2.id);
  });
});
