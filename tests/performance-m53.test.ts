import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CollectionCard } from "@/components/storefront/CollectionCard";
import { Footer } from "@/components/storefront/Footer";
import { ProductCard } from "@/components/storefront/ProductCard";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";
import { HomeViewContent } from "@/features/storefront/HomeView";
import { getDictionary } from "@/lib/storefront/i18n";
import { buildStorefrontImageUrl } from "@/lib/storefront/media-url";
import type {
  StorefrontCollectionSummary,
  StorefrontProductSummary,
  StorefrontSettingsData,
  StorefrontSiteContentData,
} from "@/lib/storefront/queries";

function makeSettings(): StorefrontSettingsData {
  return {
    brandNameEn: "Atelier Qamar",
    brandNameAr: "أتيليه قمر",
    brandDescriptionEn: "Leather goods crafted in Cairo.",
    brandDescriptionAr: "حقائب جلدية مصنوعة في القاهرة.",
    logo: {
      id: "logo-1",
      url: "https://ik.imagekit.io/demo/branding/logo.png",
      altEn: "Atelier Qamar logo",
      altAr: "شعار أتيليه قمر",
      width: 600,
      height: 180,
    },
    favicon: null,
    ogImage: null,
    whatsappNumber: "+201005550199",
    instagramUrl: "https://instagram.com/atelier_qamar",
    tiktokUrl: null,
    facebookUrl: null,
    contactEmail: "hello@atelier.example",
    contactLocationEn: "Zamalek, Cairo",
    contactLocationAr: "الزمالك، القاهرة",
    seoTitleEn: null,
    seoTitleAr: null,
    seoDescriptionEn: null,
    seoDescriptionAr: null,
    currency: "EGP",
    defaultLanguage: "en",
    supportedLanguages: ["en", "ar"],
  };
}

function makeSiteContent(): StorefrontSiteContentData {
  return {
    announcementEn: null,
    announcementAr: null,
    showAnnouncement: false,
    heroTitleEn: "Sculpted in Cairo",
    heroTitleAr: "مصنوعة في القاهرة",
    heroDescriptionEn: "Refined leather bags.",
    heroDescriptionAr: "حقائب جلدية.",
    heroCtaTextEn: "Explore",
    heroCtaTextAr: "استكشف",
    heroCtaHref: "/products",
    heroImage: {
      id: "hero-1",
      url: "https://ik.imagekit.io/demo/branding/hero.jpg",
      altEn: "Hero editorial bag",
      altAr: "حقيبة رئيسية",
      width: 2400,
      height: 2800,
    },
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
    instagramGalleryUrls: [
      "https://ik.imagekit.io/demo/gallery/ig-1.jpg",
      "https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=800",
    ],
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
}

const SAMPLE_COLLECTION: StorefrontCollectionSummary = {
  id: "col-1",
  slug: "evening-edit",
  nameEn: "Evening Edit",
  nameAr: "إصدار المساء",
  descriptionEn: "Clean architectural silhouettes.",
  descriptionAr: "تصاميم مسائية.",
  sortOrder: 1,
  coverImage: {
    id: "col-img-1",
    url: "https://ik.imagekit.io/demo/collections/evening.jpg",
    altEn: "Evening Edit cover",
    altAr: "غلاف المساء",
    width: 1800,
    height: 2250,
  },
  bannerImage: null,
  productCount: 4,
};

const SAMPLE_PRODUCT: StorefrontProductSummary = {
  id: "prod-1",
  slug: "qamar-tote",
  sku: "QM-001",
  category: "totes",
  nameEn: "Qamar Tote",
  nameAr: "حقيبة قمر",
  priceAmount: 18500,
  isFeatured: true,
  isBestSeller: true,
  isNewArrival: true,
  availability: "in_stock",
  sortOrder: 1,
  publishedAt: new Date("2026-01-01T00:00:00Z"),
  createdAt: new Date("2026-01-01T00:00:00Z"),
  coverImage: {
    id: "prod-img-1",
    url: "https://ik.imagekit.io/demo/products/qamar-tote.jpg",
    altEn: "Qamar Tote front",
    altAr: "حقيبة قمر",
    width: 2000,
    height: 2500,
  },
  variants: [],
};

describe("M5.3 storefront image presets & responsive delivery", () => {
  it("applies preset ImageKit width, quality, and f-auto transforms while preserving non-ImageKit URLs", () => {
    const hiRes = {
      url: "https://ik.imagekit.io/demo/catalog/hero.jpg?updatedAt=123",
      width: 2800,
      height: 3200,
    };

    expect(new URL(buildStorefrontImageUrl(hiRes, "card")).searchParams.get("tr")).toBe(
      "w-720,q-80,f-auto",
    );
    expect(new URL(buildStorefrontImageUrl(hiRes, "hero")).searchParams.get("tr")).toBe(
      "w-1440,q-84,f-auto",
    );
    expect(new URL(buildStorefrontImageUrl(hiRes, "banner")).searchParams.get("tr")).toBe(
      "w-1600,q-82,f-auto",
    );
    expect(new URL(buildStorefrontImageUrl(hiRes, "logo")).searchParams.get("tr")).toBe(
      "w-320,q-85,f-auto",
    );
    expect(
      new URL(
        buildStorefrontImageUrl(
          "https://ik.imagekit.io/demo/gallery/tile.jpg",
          "gallery",
        ),
      ).searchParams.get("tr"),
    ).toBe("w-640,q-80,f-auto");
    expect(
      new URL(buildStorefrontImageUrl(hiRes, "card")).searchParams.get("updatedAt"),
    ).toBe("123");

    // Never upscales smaller originals
    const small = {
      url: "https://ik.imagekit.io/demo/catalog/small-logo.png",
      width: 180,
      height: 48,
    };
    expect(new URL(buildStorefrontImageUrl(small, "logo")).searchParams.get("tr")).toBe(
      "w-180,q-85,f-auto",
    );

    // Local SVG placeholders and external non-ImageKit URLs remain untouched
    expect(
      buildStorefrontImageUrl("/placeholders/hero-editorial.svg", "hero"),
    ).toBe("/placeholders/hero-editorial.svg");
    const unsplash = "https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=800";
    expect(buildStorefrontImageUrl(unsplash, "gallery")).toBe(unsplash);
  });

  it("renders ImageKit f-auto transforms and responsive sizes across cards, logos, hero, and gallery while keeping external URLs intact", () => {
    const settings = makeSettings();
    const site = makeSiteContent();
    const decodeFully = (html: string) =>
      decodeURIComponent(decodeURIComponent(html));

    const productHtml = renderToStaticMarkup(
      createElement(ProductCard, {
        product: SAMPLE_PRODUCT,
        currency: "EGP",
        locale: "en",
      }),
    );
    expect(decodeFully(productHtml)).toContain("w-720,q-80,f-auto");
    expect(productHtml).toContain("sizes=\"");

    const collectionHtml = renderToStaticMarkup(
      createElement(CollectionCard, {
        collection: SAMPLE_COLLECTION,
        locale: "en",
      }),
    );
    expect(decodeFully(collectionHtml)).toContain("w-720,q-80,f-auto");
    expect(collectionHtml).toContain("sizes=\"");

    const placeholderProductHtml = renderToStaticMarkup(
      createElement(ProductCard, {
        product: { ...SAMPLE_PRODUCT, coverImage: null },
        currency: "EGP",
        locale: "en",
      }),
    );
    expect(placeholderProductHtml).toContain("/placeholders/bag-espresso.svg");
    expect(placeholderProductHtml).not.toContain("tr=");

    const homeHtml = renderToStaticMarkup(
      createElement(
        StorefrontShell,
        {
          locale: "en",
          settings,
          site,
          hasCollections: true,
        } as unknown as Parameters<typeof StorefrontShell>[0],
        createElement(HomeViewContent, {
          locale: "en",
          settings,
          site,
          collections: [SAMPLE_COLLECTION],
          products: [SAMPLE_PRODUCT],
        }),
      ),
    );
    const decodedHome = decodeFully(homeHtml);
    expect(decodedHome).toContain("w-320,q-85,f-auto");
    expect(decodedHome).toContain("w-1440,q-84,f-auto");
    expect(decodedHome).toContain("w-640,q-80,f-auto");
    expect(homeHtml).toContain("images.unsplash.com");
    expect(homeHtml).toContain("sizes=\"");

    const footerHtml = renderToStaticMarkup(
      Footer({
        locale: "en",
        settings,
        hasCollections: true,
        dict: getDictionary("en"),
      }),
    );
    expect(decodeFully(footerHtml)).toContain("w-320,q-85,f-auto");
  });
});
