import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ProductDetailClient } from "@/components/storefront/ProductDetailClient";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";
import { formatCategoryLabel } from "@/lib/storefront/format";
import { getDictionary, getDirection } from "@/lib/storefront/i18n";
import type {
  StorefrontProductDetail,
  StorefrontSettingsData,
  StorefrontSiteContentData,
} from "@/lib/storefront/queries";

let mockedPathname = "/";
let mockedSearch = "";

vi.mock("next/navigation", () => ({
  usePathname: () => mockedPathname,
  useSearchParams: () => new URLSearchParams(mockedSearch),
}));

const MOCK_SETTINGS: StorefrontSettingsData = {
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
  contactEmail: "concierge@example.com",
  contactLocationEn: "Cairo",
  contactLocationAr: "القاهرة",
  seoTitleEn: null,
  seoTitleAr: null,
  seoDescriptionEn: null,
  seoDescriptionAr: null,
  currency: "EGP",
  defaultLanguage: "en",
  supportedLanguages: ["en", "ar"],
};

const MOCK_SITE: StorefrontSiteContentData = {
  announcementEn: "Complimentary concierge inquiry",
  announcementAr: "خدمة استفسار مباشرة",
  showAnnouncement: true,
  heroTitleEn: "Hero EN",
  heroTitleAr: "العنوان الرئيسي",
  heroDescriptionEn: "Desc EN",
  heroDescriptionAr: "الوصف",
  heroCtaTextEn: "View Pieces",
  heroCtaTextAr: "استعرض الحقائب",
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

const MOCK_PRODUCT: StorefrontProductDetail = {
  id: "prod-1",
  slug: "demo-structured-tote-01",
  sku: "DEMO-BAG-01",
  category: "Totes",
  nameEn: "Demo Structured Tote 01",
  nameAr: "حقيبة توت تجريبية ٠١",
  descriptionEn: "Structured silhouette",
  descriptionAr: "تصميم مهيكل",
  materialEn: "Full-Grain Leather",
  materialAr: "جلد طبيعي",
  dimensionsEn: "32 × 24 × 12 cm",
  dimensionsAr: "٣٢ × ٢٤ × ١٢ سم",
  priceAmount: 4800,
  isFeatured: true,
  isBestSeller: true,
  isNewArrival: false,
  availability: "in_stock",
  sortOrder: 1,
  publishedAt: new Date("2026-11-01T00:00:00Z"),
  createdAt: new Date("2026-11-01T00:00:00Z"),
  coverImage: null,
  variants: [
    {
      id: "var-esp",
      colorNameEn: "Espresso",
      colorNameAr: "إسبريسو",
      colorHex: "#24201E",
      sku: "DEMO-BAG-01-ESP",
      availability: "in_stock",
      sortOrder: 0,
    },
    {
      id: "var-tau",
      colorNameEn: "Leather Taupe",
      colorNameAr: "توب جلدي",
      colorHex: "#795D50",
      sku: "DEMO-BAG-01-TAU",
      availability: "low_stock",
      sortOrder: 1,
    },
  ],
  images: [
    {
      id: "img-1",
      variantId: null,
      isPrimary: true,
      sortOrder: 0,
      media: {
        id: "m-1",
        url: "/placeholders/bag-espresso.svg",
        altEn: "Espresso view",
        altAr: "عرض إسبريسو",
        width: 800,
        height: 1000,
      },
    },
    {
      id: "img-2",
      variantId: null,
      isPrimary: false,
      sortOrder: 1,
      media: {
        id: "m-2",
        url: "/placeholders/bag-taupe.svg",
        altEn: "Taupe view",
        altAr: "عرض توب",
        width: 800,
        height: 1000,
      },
    },
  ],
  collections: [],
};

describe("Arabic RTL & English LTR storefront shell rendering", () => {
  it("renders StorefrontShell with synchronous dir='rtl' and Arabic navigation for Arabic routes", () => {
    mockedPathname = "/ar/products";
    mockedSearch = "sort=price_asc";

    const html = renderToStaticMarkup(
      StorefrontShell({
        locale: "ar",
        settings: MOCK_SETTINGS,
        site: MOCK_SITE,
        children: createElement("section", null, "محتوى"),
      }),
    );

    expect(html).toContain('class="storefront-root" lang="ar" dir="rtl"');
    expect(html).toContain('href="/products?sort=price_asc"');
    expect(html).toContain(">الرئيسية<");
    expect(html).toContain(">المجموعات<");
    expect(html).toContain(">المنتجات<");
    expect(html).toContain(">EN<");
  });

  it("preserves dir='ltr' and English navigation for unprefixed English routes", () => {
    mockedPathname = "/products";
    mockedSearch = "sort=newest";

    const html = renderToStaticMarkup(
      StorefrontShell({
        locale: "en",
        settings: MOCK_SETTINGS,
        site: MOCK_SITE,
        children: createElement("section", null, "Content"),
      }),
    );

    expect(html).toContain('class="storefront-root" lang="en" dir="ltr"');
    expect(html).toContain('href="/ar/products?sort=newest"');
    expect(html).toContain(">Home<");
    expect(html).toContain(">Collections<");
    expect(html).toContain(">العربية<");
  });

  it("isolates technical SKU in LTR while keeping spec <dd> alignment RTL-compatible and mirrors gallery arrows", () => {
    const arHtml = renderToStaticMarkup(
      createElement(ProductDetailClient, {
        product: MOCK_PRODUCT,
        locale: "ar",
        currency: "EGP",
        whatsappNumber: null,
        productAbsoluteUrl:
          "http://127.0.0.1:8787/ar/products/demo-structured-tote-01",
        dict: getDictionary("ar"),
      }),
    );

    expect(arHtml).toContain('<dd><span dir="ltr" class="ltr-isolate">DEMO-BAG-01-ESP</span></dd>');
    expect(arHtml).not.toContain('<dd dir="ltr"');
    expect(arHtml).toContain('aria-label="الصورة السابقة">›</button>');
    expect(arHtml).toContain('aria-label="الصورة التالية">‹</button>');

    const enHtml = renderToStaticMarkup(
      createElement(ProductDetailClient, {
        product: MOCK_PRODUCT,
        locale: "en",
        currency: "EGP",
        whatsappNumber: null,
        productAbsoluteUrl:
          "http://127.0.0.1:8787/products/demo-structured-tote-01",
        dict: getDictionary("en"),
      }),
    );

    expect(enHtml).toContain('aria-label="Previous image">‹</button>');
    expect(enHtml).toContain('aria-label="Next image">›</button>');
  });

  it("localizes category labels cleanly and resolves getDirection", () => {
    expect(getDirection("ar")).toBe("rtl");
    expect(getDirection("en")).toBe("ltr");
    expect(formatCategoryLabel("Totes", "ar")).toBe("حقائب توت");
    expect(formatCategoryLabel("Shoulder Bags", "ar")).toBe("حقائب كتف");
    expect(formatCategoryLabel("Totes", "en")).toBe("Structured Totes");
  });

  it("uses logical horizontal CSS properties rather than physical margin/padding/text-align left/right in globals.css", () => {
    const cssPath = path.resolve(process.cwd(), "src/app/globals.css");
    const css = readFileSync(cssPath, "utf8");

    expect(css).not.toMatch(/margin-left|margin-right|padding-left|padding-right/i);
    expect(css).not.toMatch(/text-align\s*:\s*(left|right)/i);
    expect(css).toContain(".storefront-root[dir=\"rtl\"]");
    expect(css).toContain(".ltr-isolate");
  });
});
