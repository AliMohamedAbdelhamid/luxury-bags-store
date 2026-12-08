import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Footer } from "@/components/storefront/Footer";
import { HeaderNav } from "@/components/storefront/HeaderNav";
import { ProductCard } from "@/components/storefront/ProductCard";
import { ProductDetailClient } from "@/components/storefront/ProductDetailClient";
import { CollectionsViewContent } from "@/features/storefront/CollectionsView";
import { HomeViewContent } from "@/features/storefront/HomeView";
import { getDictionary } from "@/lib/storefront/i18n";
import type {
  StorefrontCollectionSummary,
  StorefrontProductDetail,
  StorefrontProductSummary,
  StorefrontSettingsData,
  StorefrontSiteContentData,
} from "@/lib/storefront/queries";

vi.mock("next/navigation", () => ({
  usePathname: () => "/products",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn() }),
}));

const SETTINGS: StorefrontSettingsData = {
  brandNameEn: "Atelier Qamar",
  brandNameAr: "أتيليه قمر",
  brandDescriptionEn: "Leather goods crafted in Cairo.",
  brandDescriptionAr: "حقائب جلدية مصنوعة في القاهرة.",
  logo: null,
  favicon: null,
  ogImage: null,
  whatsappNumber: "+201005550199",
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
  showAnnouncement: false,
  heroTitleEn: "Quiet Craft",
  heroTitleAr: "حرفية هادئة",
  heroDescriptionEn: "Leather handbags.",
  heroDescriptionAr: "حقائب جلدية.",
  heroCtaTextEn: "Explore",
  heroCtaTextAr: "استكشف",
  heroCtaHref: "/products",
  heroImage: null,
  showFeaturedCollections: true,
  showCategories: true,
  showBestSellers: true,
  showNewArrivals: true,
  showBrandStory: false,
  showCraftsmanship: false,
  showInstagramGallery: false,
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

const PRODUCT_SUMMARY: StorefrontProductSummary = {
  id: "prod-1",
  slug: "nile-tote",
  sku: "NL-1",
  category: "totes",
  nameEn: "Nile Tote",
  nameAr: "حقيبة النيل",
  priceAmount: 18500,
  isFeatured: true,
  isBestSeller: true,
  isNewArrival: true,
  availability: "in_stock",
  sortOrder: 1,
  publishedAt: new Date("2026-01-01T00:00:00Z"),
  createdAt: new Date("2026-01-01T00:00:00Z"),
  coverImage: null,
  variants: [],
};

const PRODUCT_DETAIL: StorefrontProductDetail = {
  ...PRODUCT_SUMMARY,
  descriptionEn: "Handcrafted calfskin.",
  descriptionAr: "جلد طبيعي.",
  materialEn: "Calfskin",
  materialAr: "جلد",
  dimensionsEn: null,
  dimensionsAr: null,
  collections: [],
  variants: [
    {
      id: "var-1",
      colorNameEn: "Espresso",
      colorNameAr: "إسبريسو",
      colorHex: "#24201e",
      sku: "NL-1-ESP",
      availability: "in_stock",
      sortOrder: 0,
    },
    {
      id: "var-2",
      colorNameEn: "Burgundy",
      colorNameAr: "عنابي",
      colorHex: "#4a292d",
      sku: "NL-1-BUR",
      availability: "in_stock",
      sortOrder: 1,
    },
  ],
  images: [
    {
      id: "img-1",
      variantId: "var-1",
      isPrimary: true,
      sortOrder: 0,
      media: {
        id: "m-1",
        url: "/placeholders/bag-espresso.svg",
        altEn: "Espresso angle",
        altAr: "زاوية إسبريسو",
        width: 800,
        height: 1000,
      },
    },
    {
      id: "img-2",
      variantId: "var-2",
      isPrimary: false,
      sortOrder: 1,
      media: {
        id: "m-2",
        url: "/placeholders/bag-burgundy.svg",
        altEn: "Burgundy angle",
        altAr: "زاوية عنابي",
        width: 800,
        height: 1000,
      },
    },
  ],
};

const COLLECTION: StorefrontCollectionSummary = {
  id: "col-1",
  slug: "signature",
  nameEn: "Signature",
  nameAr: "توقيع",
  descriptionEn: "Signature edit.",
  descriptionAr: "إصدار.",
  sortOrder: 1,
  coverImage: null,
  bannerImage: null,
  productCount: 1,
};

describe("M5.5 accessibility fixes", () => {
  it("exposes semantic <nav> landmark and aria-current in HeaderNav and accessible label in Footer", () => {
    const headerHtml = renderToStaticMarkup(
      createElement(HeaderNav, {
        locale: "en",
        brandName: "Atelier Qamar",
        logoUrl: null,
        logoAlt: "Atelier Qamar",
        hasCollections: true,
        dict: getDictionary("en"),
      }),
    );
    expect(headerHtml).toContain('<nav id="mobile-nav-drawer"');
    expect(headerHtml).toContain('aria-current="page"');

    const footerHtml = renderToStaticMarkup(
      createElement(Footer, {
        locale: "ar",
        settings: SETTINGS,
        hasCollections: true,
        dict: getDictionary("ar"),
      }),
    );
    expect(footerHtml).toContain(
      `aria-label="${getDictionary("ar").nav.switchLanguageLabel}"`,
    );
  });

  it("removes duplicate keyboard Tab stop on ProductCard and preserves heading hierarchy on CollectionsViewContent", () => {
    const cardHtml = renderToStaticMarkup(
      createElement(ProductCard, {
        product: PRODUCT_SUMMARY,
        currency: "EGP",
        locale: "en",
      }),
    );
    expect(cardHtml).toContain('tabindex="-1"');
    expect(cardHtml).toContain('aria-hidden="true"');

    const colHtml = renderToStaticMarkup(
      createElement(CollectionsViewContent, {
        locale: "en",
        collections: [COLLECTION],
      }),
    );
    expect(colHtml).toContain("<h1");
    expect(colHtml).toContain('<h2 class="sr-only">');
    expect(colHtml).toContain("<h3");
  });

  it("sets aria-pressed on PDP variant and thumbnail buttons and formats category pill accessible text", () => {
    const pdpHtml = renderToStaticMarkup(
      createElement(ProductDetailClient, {
        product: PRODUCT_DETAIL,
        locale: "en",
        currency: "EGP",
        whatsappNumber: "+201005550199",
        productAbsoluteUrl: "https://shop.example.com/products/nile-tote",
        dict: getDictionary("en"),
      }),
    );
    expect(pdpHtml).toContain('aria-pressed="true"');
    expect(pdpHtml).toContain('aria-pressed="false"');

    const homeHtml = renderToStaticMarkup(
      createElement(HomeViewContent, {
        locale: "en",
        settings: SETTINGS,
        site: SITE,
        collections: [COLLECTION],
        products: [PRODUCT_SUMMARY],
      }),
    );
    expect(homeHtml).toContain('aria-label="Structured Totes: 1 piece"');
  });
});
