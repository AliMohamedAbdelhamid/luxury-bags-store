import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { JsonLdScript } from "@/components/storefront/JsonLdScript";
import { resolveTrustedSiteOrigin } from "@/lib/security/origin";
import {
  buildCollectionDetailMetadata,
  buildNotFoundMetadata,
  buildProductDetailMetadata,
  buildStaticPageMetadata,
} from "@/lib/storefront/seo";
import { resolveSeoOrigin } from "@/lib/storefront/seo-origin";
import { buildRobotsConfig, buildSitemapEntries } from "@/lib/storefront/seo-routes";
import type {
  StorefrontCollectionSummary,
  StorefrontProductDetail,
  StorefrontProductSummary,
  StorefrontSettingsData,
  StorefrontSiteContentData,
} from "@/lib/storefront/queries";
import {
  buildCollectionPageJsonLd,
  buildHomeStructuredData,
  buildProductJsonLd,
  buildStaticPageBreadcrumbJsonLd,
  serializeJsonLd,
} from "@/lib/storefront/structured-data";

function makeSettings(
  overrides: Partial<StorefrontSettingsData> = {},
): StorefrontSettingsData {
  return {
    brandNameEn: "Atelier Qamar",
    brandNameAr: "أتيليه قمر",
    brandDescriptionEn: "Architectural Cairo leather bags.",
    brandDescriptionAr: "حقائب جلدية معمارية.",
    logo: {
      id: "logo-1",
      url: "https://ik.imagekit.io/demo/branding/logo.png",
      altEn: "Logo",
      altAr: "الشعار",
      width: 400,
      height: 120,
    },
    favicon: null,
    ogImage: {
      id: "og-1",
      url: "https://ik.imagekit.io/demo/branding/og-share.jpg",
      altEn: "OG Share",
      altAr: "صورة المشاركة",
      width: 1200,
      height: 630,
    },
    whatsappNumber: "+201005550199",
    instagramUrl: "https://instagram.com/atelier_qamar",
    tiktokUrl: "https://tiktok.com/@atelier_qamar",
    facebookUrl: null,
    contactEmail: "concierge@atelier.example",
    contactLocationEn: "Zamalek, Cairo",
    contactLocationAr: "الزمالك، القاهرة",
    seoTitleEn: null,
    seoTitleAr: null,
    seoDescriptionEn: null,
    seoDescriptionAr: null,
    currency: "EGP",
    defaultLanguage: "en",
    supportedLanguages: ["en", "ar"],
    ...overrides,
  };
}

function makeSite(): StorefrontSiteContentData {
  return {
    announcementEn: null,
    announcementAr: null,
    showAnnouncement: false,
    heroTitleEn: "Quiet Craft",
    heroTitleAr: "حرفية هادئة",
    heroDescriptionEn: "Leather goods crafted in Cairo.",
    heroDescriptionAr: "حقائب جلدية.",
    heroCtaTextEn: "Explore",
    heroCtaTextAr: "استكشف",
    heroCtaHref: "/products",
    heroImage: null,
    showFeaturedCollections: true,
    showCategories: true,
    showBestSellers: true,
    showNewArrivals: true,
    showBrandStory: true,
    showCraftsmanship: true,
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
}

const SAMPLE_PRODUCT: StorefrontProductDetail = {
  id: "prod-1",
  slug: "nile-tote",
  sku: "NL-001",
  category: "totes",
  nameEn: "Nile Tote",
  nameAr: "حقيبة النيل",
  descriptionEn: "Supple calfskin </script><script>alert(1)</script> tote.",
  descriptionAr: "حقيبة جلد طبيعي.",
  materialEn: "Full-grain calfskin",
  materialAr: "جلد طبيعي",
  dimensionsEn: null,
  dimensionsAr: null,
  priceAmount: 19500,
  isFeatured: true,
  isBestSeller: true,
  isNewArrival: false,
  availability: "low_stock",
  sortOrder: 1,
  publishedAt: new Date("2026-02-01T00:00:00Z"),
  createdAt: new Date("2026-02-01T00:00:00Z"),
  coverImage: {
    id: "img-1",
    url: "https://ik.imagekit.io/demo/products/nile-tote-4k.jpg",
    altEn: "Nile Tote",
    altAr: "حقيبة النيل",
    width: 3200,
    height: 4000,
  },
  variants: [],
  images: [],
  collections: [],
};

const SAMPLE_COLLECTION: StorefrontCollectionSummary = {
  id: "col-1",
  slug: "evening-edit",
  nameEn: "Evening Edit",
  nameAr: "إصدار المساء",
  descriptionEn: "Architectural evening bags.",
  descriptionAr: "حقائب مسائية.",
  sortOrder: 1,
  coverImage: {
    id: "col-img-1",
    url: "https://ik.imagekit.io/demo/collections/evening.jpg",
    altEn: "Evening Edit",
    altAr: "إصدار المساء",
    width: 1200,
    height: 1500,
  },
  bannerImage: null,
  productCount: 1,
};

describe("M5.4 metadata completeness (Twitter cards, OG sizing, noindex 404)", () => {
  it("adds Twitter summary_large_image/summary cards and downsizes oversized >1600px ImageKit OG images", () => {
    const settings = makeSettings();
    const site = makeSite();

    const homeMeta = buildStaticPageMetadata({
      page: "home",
      locale: "en",
      settings,
      site,
      origin: "https://shop.example.com",
    });
    expect(homeMeta.twitter).toMatchObject({
      card: "summary_large_image",
      title: "Quiet Craft",
      images: ["https://ik.imagekit.io/demo/branding/og-share.jpg"],
    });

    const noImageMeta = buildStaticPageMetadata({
      page: "about",
      locale: "ar",
      settings: makeSettings({ ogImage: null, logo: null }),
      site,
      origin: "https://shop.example.com",
    });
    expect(noImageMeta.twitter).toMatchObject({
      card: "summary",
    });
    expect(noImageMeta.twitter).not.toHaveProperty("images");

    const hugeProdMeta = buildProductDetailMetadata({
      locale: "en",
      product: SAMPLE_PRODUCT,
      settings,
      origin: "https://shop.example.com",
    });
    expect(hugeProdMeta.openGraph).toMatchObject({
      images: [
        {
          url: "https://ik.imagekit.io/demo/products/nile-tote-4k.jpg?tr=w-1200%2Cq-82%2Cf-auto",
        },
      ],
    });
    expect(hugeProdMeta.twitter).toMatchObject({
      card: "summary_large_image",
      images: [
        "https://ik.imagekit.io/demo/products/nile-tote-4k.jpg?tr=w-1200%2Cq-82%2Cf-auto",
      ],
    });
  });

  it("emits noindex/nofollow metadata for localized 404 pages", () => {
    const en404 = buildNotFoundMetadata("en");
    const ar404 = buildNotFoundMetadata("ar");

    expect(en404.robots).toEqual({ index: false, follow: false });
    expect(ar404.robots).toEqual({ index: false, follow: false });
    expect(ar404.title).not.toBe(en404.title);
  });

  it("omits relative placeholder OG/Twitter images when origin is unavailable so localhost:3000 is never fabricated", () => {
    const placeholderCol: StorefrontCollectionSummary = {
      ...SAMPLE_COLLECTION,
      coverImage: {
        id: "col-ph",
        url: "/placeholders/hero-editorial.svg",
        altEn: "Editorial",
        altAr: "تحريري",
        width: 1200,
        height: 900,
      },
      bannerImage: null,
    };
    const settingsNoOg = makeSettings({ ogImage: null, logo: null });

    const metaWithoutOrigin = buildCollectionDetailMetadata({
      locale: "en",
      collection: placeholderCol,
      settings: settingsNoOg,
      origin: null,
    });
    expect(metaWithoutOrigin.metadataBase).toBeUndefined();
    expect(metaWithoutOrigin.openGraph).not.toHaveProperty("images");
    expect(metaWithoutOrigin.twitter).toMatchObject({ card: "summary" });
    expect(metaWithoutOrigin.twitter).not.toHaveProperty("images");

    const metaWithOrigin = buildCollectionDetailMetadata({
      locale: "en",
      collection: placeholderCol,
      settings: settingsNoOg,
      origin: "http://127.0.0.1:8790",
    });
    expect((metaWithOrigin.metadataBase as URL).origin).toBe("http://127.0.0.1:8790");
    expect(metaWithOrigin.openGraph).toMatchObject({
      images: [{ url: "/placeholders/hero-editorial.svg" }],
    });
    expect(metaWithOrigin.twitter).toMatchObject({
      card: "summary_large_image",
      images: ["/placeholders/hero-editorial.svg"],
    });
  });

  it("resolves SEO loopback origins only for local preview config + loopback Host without weakening M5.2 origin trust", () => {
    // M5.2 resolveTrustedSiteOrigin itself stays strictly fail-closed in production loopback
    expect(
      resolveTrustedSiteOrigin({
        env: { NODE_ENV: "production", BETTER_AUTH_URL: "http://127.0.0.1:8790" },
        requestHeaders: new Headers({ host: "127.0.0.1:8790" }),
      }),
    ).toBeNull();

    // Local preview (explicit loopback env + loopback Host) succeeds for SEO
    expect(
      resolveSeoOrigin({
        env: { NODE_ENV: "production", BETTER_AUTH_URL: "http://127.0.0.1:8790" },
        requestHeaders: new Headers({ host: "127.0.0.1:8790" }),
      }),
    ).toBe("http://127.0.0.1:8790");

    expect(
      resolveSeoOrigin({
        env: { NODE_ENV: "production", BETTER_AUTH_URL: "http://127.0.0.1:8790" },
        requestHeaders: new Headers({ host: "localhost:8790" }),
      }),
    ).toBe("http://localhost:8790");

    // Fails closed if production env has no configured origin even with loopback Host
    expect(
      resolveSeoOrigin({
        env: { NODE_ENV: "production" },
        requestHeaders: new Headers({ host: "127.0.0.1:8790" }),
      }),
    ).toBeNull();

    // Fails closed if env origin is malformed even with loopback Host
    expect(
      resolveSeoOrigin({
        env: { NODE_ENV: "production", NEXT_PUBLIC_SITE_URL: "not-a-url" },
        requestHeaders: new Headers({ host: "127.0.0.1:8790" }),
      }),
    ).toBeNull();

    // Fails closed if incoming Host or X-Forwarded-Host is non-loopback despite loopback env
    expect(
      resolveSeoOrigin({
        env: { NODE_ENV: "production", BETTER_AUTH_URL: "http://127.0.0.1:8790" },
        requestHeaders: new Headers({ host: "maison.example.com" }),
      }),
    ).toBeNull();

    expect(
      resolveSeoOrigin({
        env: { NODE_ENV: "production", BETTER_AUTH_URL: "http://127.0.0.1:8790" },
        requestHeaders: new Headers({
          host: "127.0.0.1:8790",
          "x-forwarded-host": "evil.attacker.test",
        }),
      }),
    ).toBeNull();

    // Production non-loopback origin always wins regardless of Host header
    expect(
      resolveSeoOrigin({
        env: {
          NODE_ENV: "production",
          NEXT_PUBLIC_SITE_URL: "https://maison.example.com",
        },
        requestHeaders: new Headers({
          host: "evil.attacker.test",
          "x-forwarded-host": "127.0.0.1:8790",
        }),
      }),
    ).toBe("https://maison.example.com");
  });
});

describe("M5.4 robots.txt and dynamic bilingual sitemap builders", () => {
  it("builds crawl-safe robots config disallowing /admin and /api and referencing sitemap only when origin is valid", () => {
    const robots = buildRobotsConfig("https://maison.example.com");
    expect(robots.rules).toEqual({
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/admin/", "/api", "/api/"],
    });
    expect(robots.sitemap).toBe("https://maison.example.com/sitemap.xml");

    const failClosed = buildRobotsConfig(null);
    expect(failClosed.sitemap).toBeUndefined();
    expect(failClosed.rules).toEqual({
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/admin/", "/api", "/api/"],
    });
  });

  it("generates EN + AR sitemap entries with hreflang alternates and omits /collections when zero visible collections exist", () => {
    const prodDate = new Date("2026-03-01T10:00:00Z");
    const colDate = new Date("2026-03-02T10:00:00Z");

    const withCollections = buildSitemapEntries({
      origin: "https://maison.example.com",
      defaultLanguage: "ar",
      products: [{ slug: "nile-tote", lastModified: prodDate }],
      collections: [{ slug: "evening-edit", lastModified: colDate }],
    });

    const urls = withCollections.map((entry) => entry.url);
    expect(urls).toContain("https://maison.example.com/");
    expect(urls).toContain("https://maison.example.com/ar");
    expect(urls).toContain("https://maison.example.com/collections");
    expect(urls).toContain("https://maison.example.com/ar/collections");
    expect(urls).toContain("https://maison.example.com/collections/evening-edit");
    expect(urls).toContain("https://maison.example.com/ar/collections/evening-edit");
    expect(urls).toContain("https://maison.example.com/products/nile-tote");
    expect(urls).toContain("https://maison.example.com/ar/products/nile-tote");
    expect(urls.some((url) => url.includes("/admin") || url.includes("/api"))).toBe(
      false,
    );

    const productEntry = withCollections.find(
      (entry) => entry.url === "https://maison.example.com/products/nile-tote",
    );
    expect(productEntry?.lastModified).toEqual(prodDate);
    expect(productEntry?.alternates?.languages).toEqual({
      en: "https://maison.example.com/products/nile-tote",
      ar: "https://maison.example.com/ar/products/nile-tote",
      "x-default": "https://maison.example.com/ar/products/nile-tote",
    });

    // Zero visible collections -> omit /collections and /ar/collections
    const withoutCollections = buildSitemapEntries({
      origin: "https://maison.example.com",
      defaultLanguage: "en",
      products: [{ slug: "nile-tote", lastModified: prodDate }],
      collections: [],
    });
    const noColUrls = withoutCollections.map((entry) => entry.url);
    expect(noColUrls).not.toContain("https://maison.example.com/collections");
    expect(noColUrls).not.toContain("https://maison.example.com/ar/collections");
    expect(noColUrls).toContain("https://maison.example.com/products");
    expect(noColUrls).toContain("https://maison.example.com/ar/products");

    // Fail-closed origin returns empty sitemap rather than localhost/relative URLs
    expect(
      buildSitemapEntries({
        origin: null,
        defaultLanguage: "en",
        products: [{ slug: "nile-tote", lastModified: prodDate }],
        collections: [],
      }),
    ).toEqual([]);
  });
});

describe("M5.4 bilingual JSON-LD structured data & XSS safety", () => {
  it("emits Organization and WebSite JSON-LD for configured brands and omits both when placeholder brand is active", () => {
    const realHome = buildHomeStructuredData({
      locale: "en",
      settings: makeSettings(),
      origin: "https://maison.example.com",
    });
    expect(realHome).toHaveLength(2);
    expect(realHome[0]).toMatchObject({
      "@type": "Organization",
      name: "Atelier Qamar",
      url: "https://maison.example.com",
      email: "concierge@atelier.example",
      telephone: "+201005550199",
      sameAs: [
        "https://instagram.com/atelier_qamar",
        "https://tiktok.com/@atelier_qamar",
      ],
    });
    expect(realHome[1]).toMatchObject({
      "@type": "WebSite",
      name: "Atelier Qamar",
      url: "https://maison.example.com/",
      inLanguage: "en",
    });

    const placeholderHome = buildHomeStructuredData({
      locale: "en",
      settings: makeSettings({
        brandNameEn: "Placeholder Brand",
        brandNameAr: "اسم العلامة التجريبي",
      }),
      origin: "https://maison.example.com",
    });
    expect(placeholderHome).toEqual([]);
  });

  it("emits valid Product, CollectionPage, and BreadcrumbList JSON-LD without fabricating brand, SKU, or reviews, and escapes script injection", () => {
    const placeholderSettings = makeSettings({
      brandNameEn: "Placeholder Brand",
      brandNameAr: "اسم العلامة التجريبي",
    });

    const productLd = buildProductJsonLd({
      locale: "en",
      product: { ...SAMPLE_PRODUCT, sku: null },
      settings: placeholderSettings,
      origin: "https://maison.example.com",
    });
    expect(productLd).toMatchObject({
      "@type": "Product",
      name: "Nile Tote",
      offers: {
        "@type": "Offer",
        priceCurrency: "EGP",
        price: 19500,
        availability: "https://schema.org/LimitedAvailability",
        url: "https://maison.example.com/products/nile-tote",
      },
    });
    expect(productLd).not.toHaveProperty("brand");
    expect(productLd).not.toHaveProperty("sku");
    expect(productLd).not.toHaveProperty("aggregateRating");
    expect(productLd).not.toHaveProperty("review");

    const serialized = serializeJsonLd(productLd);
    expect(serialized).not.toContain("</script>");
    expect(serialized).toContain("\\u003c/script\\u003e");

    const scriptHtml = renderToStaticMarkup(
      createElement(JsonLdScript, { data: productLd }),
    );
    expect(scriptHtml).toContain('type="application/ld+json"');
    expect(scriptHtml).not.toContain("<script>alert(1)</script>");

    const colSummary: StorefrontProductSummary = {
      ...SAMPLE_PRODUCT,
    };
    const collectionLd = buildCollectionPageJsonLd({
      locale: "ar",
      collection: SAMPLE_COLLECTION,
      products: [colSummary],
      origin: "https://maison.example.com",
    });
    expect(collectionLd).toMatchObject({
      "@type": "CollectionPage",
      name: "إصدار المساء",
      url: "https://maison.example.com/ar/collections/evening-edit",
      inLanguage: "ar",
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: 1,
      },
    });

    const breadcrumb = buildStaticPageBreadcrumbJsonLd({
      locale: "ar",
      origin: "https://maison.example.com",
      page: "about",
    });
    expect(breadcrumb).toMatchObject({
      "@type": "BreadcrumbList",
      itemListElement: [
        { position: 1, item: "https://maison.example.com/ar" },
        { position: 2, item: "https://maison.example.com/ar/about" },
      ],
    });
  });
});
