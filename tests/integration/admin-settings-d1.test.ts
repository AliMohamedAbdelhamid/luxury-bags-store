import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDb } from "@/db";
import { mediaAssets } from "@/db/schema/catalog";
import { ADMIN_PRODUCT_MAX_UPLOAD_BYTES, uploadProductMediaAsset } from "@/lib/admin/media";
import {
  AdminSettingsServiceError,
  queryAdminSettingsBundle,
  updateAdminSettingsBundle,
} from "@/lib/admin/settings";
import { ImageKitMediaAdapter } from "@/lib/media/imagekit-adapter";
import { createIsolatedD1Proxy } from "./d1-isolated";

const PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

describe("M4.5 admin settings singleton service D1 integration", () => {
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
            fileId: `ik_m45_${seq}_${randomUUID().slice(0, 6)}`,
            name: `brand-${seq}.png`,
            url: `https://ik.imagekit.io/demo-store/branding/brand-${seq}.png`,
            filePath: `/branding/brand-${seq}.png`,
            size: PNG_BYTES.byteLength,
            width: 1200,
            height: 630,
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

  it("provides safe defaults when singleton rows are missing, upserts settings/content, preserves omitted fields on partial updates, and validates media references", async () => {
    const db = createDb(proxy.env.DB);
    const storage = createMockAdapter();

    // 1. Missing singleton fallback behavior
    const emptyInitial = await queryAdminSettingsBundle(db);
    expect(emptyInitial.storeSettings.id).toBe("default");
    expect(emptyInitial.storeSettings.currency).toBe("EGP");
    expect(emptyInitial.storeSettings.defaultLanguage).toBe("en");
    expect(emptyInitial.storeSettings.supportedLanguages).toEqual(["en", "ar"]);
    expect(emptyInitial.storeSettings.logoMedia).toBeNull();
    expect(emptyInitial.storeSettings.faviconMedia).toBeNull();
    expect(emptyInitial.storeSettings.ogMedia).toBeNull();
    expect(emptyInitial.siteContent.showAnnouncement).toBe(true);
    expect(emptyInitial.siteContent.showFeaturedCollections).toBe(true);
    expect(emptyInitial.siteContent.showInstagramGallery).toBe(true);
    expect(emptyInitial.siteContent.heroMedia).toBeNull();

    // Upload real D1 media rows for logo, favicon, og, and hero
    const logoAsset = await uploadProductMediaAsset(db, storage, {
      bytes: PNG_BYTES,
      fileName: "logo.png",
      mimeType: "image/png",
      folder: "library",
    });
    const favAsset = await uploadProductMediaAsset(db, storage, {
      bytes: PNG_BYTES,
      fileName: "favicon.png",
      mimeType: "image/png",
      folder: "library",
    });
    const ogAsset = await uploadProductMediaAsset(db, storage, {
      bytes: PNG_BYTES,
      fileName: "og.png",
      mimeType: "image/png",
      folder: "library",
    });
    const heroAsset = await uploadProductMediaAsset(db, storage, {
      bytes: PNG_BYTES,
      fileName: "hero.png",
      mimeType: "image/png",
      folder: "library",
    });

    // 2. Reject nonexistent media asset IDs without writing anything
    await expect(
      updateAdminSettingsBundle(db, {
        storeSettings: {
          brandNameEn: "Should Not Persist",
          logoMediaId: "nonexistent-media-id",
        },
      }),
    ).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
      statusCode: 400,
    });

    const stillMissing = await queryAdminSettingsBundle(db);
    expect(stillMissing.storeSettings.brandNameEn).toBe("Placeholder Brand");

    // 3. Full singleton upsert across Store Settings & Site Content
    const saved = await updateAdminSettingsBundle(
      db,
      {
        storeSettings: {
          brandNameEn: "Atelier Qamar",
          brandNameAr: "أتيليه قمر",
          brandDescriptionEn: "Architectural leather handbags crafted in small runs.",
          brandDescriptionAr: "حقائب جلدية مصممة بعناية.",
          logoMediaId: logoAsset.id,
          faviconMediaId: favAsset.id,
          ogMediaId: ogAsset.id,
          whatsappNumber: "+20 100-555-7788",
          instagramUrl: "https://instagram.com/atelierqamar",
          tiktokUrl: "https://www.tiktok.com/@atelierqamar",
          facebookUrl: "https://www.facebook.com/atelierqamar",
          contactEmail: "hello@atelierqamar.example",
          contactLocationEn: "Maadi, Cairo",
          contactLocationAr: "المعادي، القاهرة",
          seoTitleEn: "Atelier Qamar Luxury Bags",
          seoTitleAr: "أتيليه قمر للحقائب",
          seoDescriptionEn: "Global luxury leather storefront.",
          seoDescriptionAr: "متجر حقائب جلدية فاخرة.",
          currency: "EGP",
          defaultLanguage: "ar",
          supportedLanguages: ["en", "ar"],
        },
        siteContent: {
          announcementEn: "Complimentary wrapping on studio orders",
          announcementAr: "تغليف مجاني لطلبات الأتيليه",
          showAnnouncement: true,
          heroTitleEn: "Architectural Evening",
          heroTitleAr: "إطلالة مسائية أنيقة",
          heroCtaHref: "/collections/evening",
          heroMediaId: heroAsset.id,
          showBestSellers: false,
          showNewArrivals: true,
          homeSeoTitleEn: "Atelier Qamar Home",
          productsSeoTitleEn: "All Handbags | Atelier Qamar",
          collectionsSeoTitleEn: "Curated Collections | Atelier Qamar",
          aboutSeoTitleEn: "Our Heritage | Atelier Qamar",
          contactSeoTitleEn: "Contact Concierge | Atelier Qamar",
          instagramGalleryUrls: [heroAsset.url],
        },
      },
      storage,
    );

    expect(saved.storeSettings.brandNameEn).toBe("Atelier Qamar");
    expect(saved.storeSettings.logoMedia?.id).toBe(logoAsset.id);
    expect(saved.storeSettings.faviconMedia?.id).toBe(favAsset.id);
    expect(saved.storeSettings.ogMedia?.id).toBe(ogAsset.id);
    expect(saved.storeSettings.whatsappNumber).toBe("201005557788");
    expect(saved.storeSettings.defaultLanguage).toBe("ar");
    expect(saved.siteContent.heroMedia?.id).toBe(heroAsset.id);
    expect(saved.siteContent.showBestSellers).toBe(false);
    expect(saved.siteContent.showNewArrivals).toBe(true);
    expect(saved.siteContent.productsSeoTitleEn).toBe("All Handbags | Atelier Qamar");

    const ogAssetBeforeDetach = await db
      .select({ providerFileId: mediaAssets.providerFileId })
      .from(mediaAssets)
      .where(eq(mediaAssets.id, ogAsset.id))
      .get();

    // 4. Partial update must NOT overwrite omitted existing settings with defaults
    const partiallyUpdated = await updateAdminSettingsBundle(
      db,
      {
        storeSettings: {
          currency: "USD",
          defaultLanguage: "en",
          ogMediaId: null,
        },
      },
      storage,
    );

    expect(partiallyUpdated.storeSettings.currency).toBe("USD");
    expect(partiallyUpdated.storeSettings.defaultLanguage).toBe("en");
    expect(partiallyUpdated.storeSettings.ogMediaId).toBeNull();
    // Preserved untouched fields:
    expect(partiallyUpdated.storeSettings.brandNameEn).toBe("Atelier Qamar");
    expect(partiallyUpdated.storeSettings.brandNameAr).toBe("أتيليه قمر");
    expect(partiallyUpdated.storeSettings.logoMediaId).toBe(logoAsset.id);
    expect(partiallyUpdated.storeSettings.faviconMediaId).toBe(favAsset.id);
    expect(partiallyUpdated.storeSettings.whatsappNumber).toBe("201005557788");
    expect(partiallyUpdated.storeSettings.tiktokUrl).toBe("https://www.tiktok.com/@atelierqamar");
    expect(partiallyUpdated.siteContent.heroMediaId).toBe(heroAsset.id);
    expect(partiallyUpdated.siteContent.showBestSellers).toBe(false);

    // Detached unreferenced OG media asset is safely cleaned up while still-referenced assets remain
    expect(
      await db.select().from(mediaAssets).where(eq(mediaAssets.id, ogAsset.id)).get(),
    ).toBeUndefined();
    expect(deletedRemoteIds).toContain(ogAssetBeforeDetach?.providerFileId);
    expect(
      await db.select().from(mediaAssets).where(eq(mediaAssets.id, favAsset.id)).get(),
    ).toBeDefined();

    // Validation errors surface AdminSettingsServiceError cleanly
    await expect(
      updateAdminSettingsBundle(db, {
        storeSettings: { supportedLanguages: ["en"] },
      }),
    ).rejects.toBeInstanceOf(AdminSettingsServiceError);
  });
});
