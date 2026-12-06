import { describe, expect, it } from "vitest";
import { validateAdminSettingsPayload } from "@/lib/admin/settings-validation";
import {
  ADMIN_MAX_UPLOAD_BYTES,
  ADMIN_MEDIA_UPLOAD_FOLDERS,
  MediaStorageError,
  normalizeAdminMediaUploadFolder,
} from "@/lib/media/storage";

describe("M4.5 settings validation", () => {
  it("validates a complete bilingual settings & homepage content payload", () => {
    const result = validateAdminSettingsPayload({
      storeSettings: {
        brandNameEn: "  Maison Caire  ",
        brandNameAr: " دار القاهرة ",
        brandDescriptionEn: "Quiet luxury leather handbags.",
        brandDescriptionAr: "حقائب جلدية فاخرة بتصميم هادئ.",
        logoMediaId: "media-logo-1",
        faviconMediaId: "media-fav-1",
        ogMediaId: "media-og-1",
        whatsappNumber: "+20 100-123-4567",
        instagramUrl: "https://instagram.com/maisoncaire",
        tiktokUrl: "https://www.tiktok.com/@maisoncaire",
        facebookUrl: "https://www.facebook.com/maisoncaire",
        contactEmail: "  Concierge@MaisonCaire.Example ",
        contactLocationEn: "Zamalek, Cairo",
        contactLocationAr: "الزمالك، القاهرة",
        seoTitleEn: "Maison Caire — Leather Handbags",
        seoTitleAr: "دار القاهرة — حقائب جلدية",
        seoDescriptionEn: "Architectural silhouettes handcrafted in small batches.",
        seoDescriptionAr: "تصاميم جلدية متقنة.",
        currency: "usd",
        defaultLanguage: "ar",
        supportedLanguages: ["en", "ar"],
      },
      siteContent: {
        announcementEn: "Private Autumn Preview Now Open",
        announcementAr: "عرض الخريف الخاص متاح الآن",
        showAnnouncement: true,
        heroTitleEn: "Sculpted Calm",
        heroTitleAr: "هدوء منحوت",
        heroDescriptionEn: "Handcrafted structured carryalls.",
        heroDescriptionAr: "حقائب منظمة مصنوعة يدوياً.",
        heroCtaTextEn: "Explore Pieces",
        heroCtaTextAr: "استكشفي القطع",
        heroCtaHref: "/collections/autumn-edit",
        heroMediaId: "media-hero-1",
        showFeaturedCollections: true,
        showCategories: false,
        showBestSellers: true,
        showNewArrivals: false,
        showBrandStory: true,
        showCraftsmanship: false,
        showInstagramGallery: true,
        instagramGalleryUrls: [
          "https://ik.imagekit.io/demo/insta-1.jpg",
          "/placeholders/bag-espresso.svg",
          "https://ik.imagekit.io/demo/insta-1.jpg",
        ],
        homeSeoTitleEn: "Home SEO EN",
        productsSeoTitleEn: "Products SEO EN",
        collectionsSeoTitleEn: "Collections SEO EN",
        aboutSeoTitleEn: "About SEO EN",
        contactSeoTitleEn: "Contact SEO EN",
      },
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.data.hasStoreSettingsUpdates).toBe(true);
    expect(result.data.hasSiteContentUpdates).toBe(true);
    expect(result.data.storeSettingsPatch.brandNameEn).toBe("Maison Caire");
    expect(result.data.storeSettingsPatch.brandNameAr).toBe("دار القاهرة");
    expect(result.data.storeSettingsPatch.whatsappNumber).toBe("201001234567");
    expect(result.data.storeSettingsPatch.contactEmail).toBe("concierge@maisoncaire.example");
    expect(result.data.storeSettingsPatch.currency).toBe("USD");
    expect(result.data.storeSettingsPatch.defaultLanguage).toBe("ar");
    expect(result.data.siteContentPatch.showCategories).toBe(false);
    expect(result.data.siteContentPatch.instagramGalleryUrls).toEqual([
      "https://ik.imagekit.io/demo/insta-1.jpg",
      "/placeholders/bag-espresso.svg",
    ]);
    expect(result.data.siteContentPatch.productsSeoTitleEn).toBe("Products SEO EN");
  });

  it("preserves partial update boundaries by omitting unprovided keys and clearing explicit empty optionals", () => {
    const result = validateAdminSettingsPayload({
      storeSettings: {
        whatsappNumber: "01001234567",
        tiktokUrl: "",
        instagramUrl: null,
      },
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.data.hasStoreSettingsUpdates).toBe(true);
    expect(result.data.hasSiteContentUpdates).toBe(false);
    expect(result.data.storeSettingsPatch).toEqual({
      whatsappNumber: "01001234567",
      tiktokUrl: null,
      instagramUrl: null,
    });
    expect("brandNameEn" in result.data.storeSettingsPatch).toBe(false);
    expect("currency" in result.data.storeSettingsPatch).toBe(false);
    expect("defaultLanguage" in result.data.storeSettingsPatch).toBe(false);
  });

  it("rejects malformed social URLs, invalid hero CTA paths, invalid WhatsApp/email, missing language support, and invalid currency", () => {
    const invalid = validateAdminSettingsPayload({
      storeSettings: {
        brandNameEn: "   ",
        whatsappNumber: "123",
        instagramUrl: "javascript:alert(1)",
        tiktokUrl: "not a url",
        facebookUrl: "https://user:pass@facebook.com/page",
        contactEmail: "not-an-email",
        currency: "EG",
        defaultLanguage: "fr",
        supportedLanguages: ["en"],
      },
      siteContent: {
        heroCtaHref: "//evil.example.com/phish",
        showBestSellers: "yes",
        instagramGalleryUrls: ["http://insecure.example/photo.jpg"],
      },
    });

    expect(invalid.ok).toBe(false);
    if (invalid.ok) return;

    expect(invalid.fieldErrors["storeSettings.brandNameEn"]).toBeDefined();
    expect(invalid.fieldErrors["storeSettings.whatsappNumber"]).toBeDefined();
    expect(invalid.fieldErrors["storeSettings.instagramUrl"]).toBeDefined();
    expect(invalid.fieldErrors["storeSettings.tiktokUrl"]).toBeDefined();
    expect(invalid.fieldErrors["storeSettings.facebookUrl"]).toBeDefined();
    expect(invalid.fieldErrors["storeSettings.contactEmail"]).toBeDefined();
    expect(invalid.fieldErrors["storeSettings.currency"]).toBeDefined();
    expect(invalid.fieldErrors["storeSettings.defaultLanguage"]).toBeDefined();
    expect(invalid.fieldErrors["storeSettings.supportedLanguages"]).toBeDefined();
    expect(invalid.fieldErrors["siteContent.heroCtaHref"]).toBeDefined();
    expect(invalid.fieldErrors["siteContent.showBestSellers"]).toBeDefined();
    expect(invalid.fieldErrors["siteContent.instagramGalleryUrls"]).toBeDefined();
  });

  it("allows safe HTTPS external Hero CTA URLs and relative paths while rejecting HTTP URLs", () => {
    const okHttps = validateAdminSettingsPayload({
      siteContent: { heroCtaHref: "https://example.com/lookbook" },
    });
    expect(okHttps.ok).toBe(true);

    const badHttp = validateAdminSettingsPayload({
      siteContent: { heroCtaHref: "http://example.com/lookbook" },
    });
    expect(badHttp.ok).toBe(false);
  });

  it("validates branding upload folder whitelist cleanly without altering the 20 MB limit", () => {
    expect(ADMIN_MAX_UPLOAD_BYTES).toBe(20 * 1024 * 1024);
    expect(ADMIN_MEDIA_UPLOAD_FOLDERS).toContain("branding");
    expect(normalizeAdminMediaUploadFolder(undefined)).toBe("products");
    expect(normalizeAdminMediaUploadFolder("")).toBe("products");
    expect(normalizeAdminMediaUploadFolder("branding")).toBe("branding");
    expect(normalizeAdminMediaUploadFolder("  BRANDING  ")).toBe("branding");
    expect(normalizeAdminMediaUploadFolder("collections")).toBe("collections");
    expect(normalizeAdminMediaUploadFolder("library")).toBe("library");
    expect(normalizeAdminMediaUploadFolder("products")).toBe("products");
    expect(() => normalizeAdminMediaUploadFolder("../etc")).toThrow(MediaStorageError);
  });
});
