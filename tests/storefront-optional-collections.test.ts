import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";
import { CollectionsViewContent } from "@/features/storefront/CollectionsView";
import { HomeViewContent } from "@/features/storefront/HomeView";
import type {
  StorefrontCollectionSummary,
  StorefrontProductSummary,
  StorefrontSettingsData,
  StorefrontSiteContentData,
} from "@/lib/storefront/queries";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(""),
}));

const SETTINGS: StorefrontSettingsData = {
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

const SITE: StorefrontSiteContentData = {
  announcementEn: null,
  announcementAr: null,
  showAnnouncement: true,
  heroTitleEn: "Editorial Handbags",
  heroTitleAr: "حقائب جلدية",
  heroDescriptionEn: "Quiet luxury carry.",
  heroDescriptionAr: "أناقة هادئة.",
  heroCtaTextEn: "View All Pieces",
  heroCtaTextAr: "عرض جميع الحقائب",
  heroCtaHref: "/products",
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

const COLLECTION_ITEM: StorefrontCollectionSummary = {
  id: "col-1",
  slug: "signature-edit",
  nameEn: "Signature Edit",
  nameAr: "الإصدار الكلاسيكي",
  descriptionEn: "Timeless silhouettes",
  descriptionAr: "تصاميم خالدة",
  sortOrder: 1,
  coverImage: null,
  bannerImage: null,
  productCount: 2,
};

const PRODUCT_ITEM: StorefrontProductSummary = {
  id: "prod-1",
  slug: "solo-tote",
  sku: "SOLO-01",
  category: "Totes",
  nameEn: "Solo Leather Tote",
  nameAr: "حقيبة توت منفردة",
  priceAmount: 4500,
  isFeatured: true,
  isBestSeller: true,
  isNewArrival: true,
  availability: "in_stock",
  sortOrder: 1,
  publishedAt: new Date("2026-11-01T00:00:00Z"),
  createdAt: new Date("2026-11-01T00:00:00Z"),
  coverImage: null,
  variants: [],
};

describe("optional collections storefront behavior", () => {
  it("hides Collections navigation links when hasCollections is false (EN and AR) and shows them when true", () => {
    const enHidden = renderToStaticMarkup(
      StorefrontShell({
        locale: "en",
        settings: SETTINGS,
        site: SITE,
        hasCollections: false,
        children: createElement("div", null, "Body"),
      }),
    );

    expect(enHidden).not.toContain('href="/collections"');
    expect(enHidden).not.toContain(">Collections<");
    expect(enHidden).toContain('href="/products"');

    const arHidden = renderToStaticMarkup(
      StorefrontShell({
        locale: "ar",
        settings: SETTINGS,
        site: SITE,
        hasCollections: false,
        children: createElement("div", null, "المحتوى"),
      }),
    );

    expect(arHidden).not.toContain('href="/ar/collections"');
    expect(arHidden).not.toContain(">المجموعات<");
    expect(arHidden).toContain('href="/ar/products"');

    const enVisible = renderToStaticMarkup(
      StorefrontShell({
        locale: "en",
        settings: SETTINGS,
        site: SITE,
        hasCollections: true,
        children: createElement("div", null, "Body"),
      }),
    );

    expect(enVisible).toContain('href="/collections"');
    expect(enVisible).toContain(">Collections<");
  });

  it("hides homepage Featured Collections section and hero Collections CTA when no collections exist, and shows them when collections exist", () => {
    const homeWithoutCollections = renderToStaticMarkup(
      HomeViewContent({
        locale: "en",
        settings: SETTINGS,
        site: SITE,
        collections: [],
        products: [PRODUCT_ITEM],
      }),
    );

    expect(homeWithoutCollections).not.toContain("Featured Collections");
    expect(homeWithoutCollections).not.toContain('href="/collections"');
    expect(homeWithoutCollections).toContain("Solo Leather Tote");

    const homeWithCollections = renderToStaticMarkup(
      HomeViewContent({
        locale: "en",
        settings: SETTINGS,
        site: SITE,
        collections: [COLLECTION_ITEM],
        products: [PRODUCT_ITEM],
      }),
    );

    expect(homeWithCollections).toContain("Featured Collections");
    expect(homeWithCollections).toContain("Signature Edit");
    expect(homeWithCollections).toContain('href="/collections/signature-edit"');
  });

  it("renders a localized Products CTA on the empty Collections page in both EN and AR", () => {
    const emptyEn = renderToStaticMarkup(
      CollectionsViewContent({
        locale: "en",
        collections: [],
      }),
    );

    expect(emptyEn).toContain("No Collections Published Yet");
    expect(emptyEn).toContain('href="/products"');
    expect(emptyEn).toContain(">View All Pieces<");

    const emptyAr = renderToStaticMarkup(
      CollectionsViewContent({
        locale: "ar",
        collections: [],
      }),
    );

    expect(emptyAr).toContain("لا توجد مجموعات منشورة بعد");
    expect(emptyAr).toContain('href="/ar/products"');
    expect(emptyAr).toContain(">عرض جميع الحقائب<");
  });
});
