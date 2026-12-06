import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Footer } from "@/components/storefront/Footer";
import { StorefrontShell } from "@/components/storefront/StorefrontShell";
import { HomeViewContent } from "@/features/storefront/HomeView";
import { formatPrice } from "@/lib/storefront/format";
import { getDictionary, getDirection } from "@/lib/storefront/i18n";
import type {
  StorefrontCollectionSummary,
  StorefrontProductDetail,
  StorefrontProductSummary,
  StorefrontSettingsData,
  StorefrontSiteContentData,
} from "@/lib/storefront/queries";
import {
  buildCollectionDetailMetadata,
  buildProductDetailMetadata,
  buildStaticPageMetadata,
} from "@/lib/storefront/seo";
import {
  resolveHeroCtaTarget,
  sanitizeExternalHttpUrl,
  sanitizeStorefrontMediaSrc,
} from "@/lib/storefront/url";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(""),
}));

function makeSettings(
  overrides: Partial<StorefrontSettingsData> = {},
): StorefrontSettingsData {
  return {
    brandNameEn: "Atelier Qamar",
    brandNameAr: "دار قمر",
    brandDescriptionEn: "Architectural Cairo leather craftsmanship.",
    brandDescriptionAr: "مصنوعات جلدية معمارية من القاهرة.",
    logo: {
      id: "med-logo",
      url: "https://ik.imagekit.io/demo/branding/logo.png",
      altEn: "Atelier Qamar Mark",
      altAr: "شعار دار قمر",
      width: 280,
      height: 72,
    },
    favicon: {
      id: "med-fav",
      url: "https://ik.imagekit.io/demo/branding/favicon.png",
      altEn: "Favicon",
      altAr: "أيقونة الموقع",
      width: 64,
      height: 64,
    },
    ogImage: {
      id: "med-og",
      url: "https://ik.imagekit.io/demo/branding/og-share.jpg",
      altEn: "Atelier Qamar Share Banner",
      altAr: "صورة مشاركة دار قمر",
      width: 1200,
      height: 630,
    },
    whatsappNumber: "+20 100 555 0199",
    instagramUrl: "https://instagram.com/atelier_qamar",
    tiktokUrl: "https://www.tiktok.com/@atelier_qamar",
    facebookUrl: "https://www.facebook.com/atelierqamar",
    contactEmail: "concierge@atelier-qamar.test",
    contactLocationEn: "Zamalek, Cairo",
    contactLocationAr: "الزمالك، القاهرة",
    seoTitleEn: "Atelier Qamar — Global Default SEO",
    seoTitleAr: "دار قمر — العنوان الافتراضي",
    seoDescriptionEn: "Global default EN SEO description.",
    seoDescriptionAr: "الوصف الافتراضي العام بالعربية.",
    currency: "USD",
    defaultLanguage: "en",
    supportedLanguages: ["en", "ar"],
    ...overrides,
  };
}

function makeSiteContent(
  overrides: Partial<StorefrontSiteContentData> = {},
): StorefrontSiteContentData {
  return {
    announcementEn: "Private Cairo appointments open.",
    announcementAr: "مواعيد الزيارة الخاصة متاحة الآن.",
    showAnnouncement: true,
    heroTitleEn: "Sculpted Saddle Silhouettes",
    heroTitleAr: "تصاميم جلدية منحوتة",
    heroDescriptionEn: "Hand-finished full grain bags.",
    heroDescriptionAr: "حقائب جلد طبيعي مشغولة يدوياً.",
    heroCtaTextEn: "Explore Pieces",
    heroCtaTextAr: "استكشفي القطع",
    heroCtaHref: "/products",
    heroImage: {
      id: "med-hero",
      url: "https://ik.imagekit.io/demo/branding/hero.jpg",
      altEn: "Hero editorial bag",
      altAr: "حقيبة العرض الرئيسية",
      width: 1200,
      height: 1400,
    },
    showFeaturedCollections: true,
    showCategories: true,
    showBestSellers: true,
    showNewArrivals: true,
    showBrandStory: true,
    showCraftsmanship: true,
    showInstagramGallery: true,
    brandStoryTitleEn: "Rooted in Zamalek",
    brandStoryTitleAr: "جذورنا في الزمالك",
    brandStoryBodyEn: "Small-batch leather editions.",
    brandStoryBodyAr: "إصدارات محدودة من الجلد الطبيعي.",
    craftsmanshipTitleEn: "Hand-Burnished Edges",
    craftsmanshipTitleAr: "حواف مصقولة يدوياً",
    craftsmanshipBodyEn: "Precision saddlery stitching.",
    craftsmanshipBodyAr: "خياطة سروجية دقيقة.",
    aboutTitleEn: "About Atelier Qamar",
    aboutTitleAr: "عن دار قمر",
    aboutBodyEn: "Founded for quiet longevity.",
    aboutBodyAr: "تأسست لأناقة هادئة تدوم.",
    instagramGalleryUrls: [
      "https://ik.imagekit.io/demo/gallery-1.jpg",
      "/placeholders/bag-espresso.svg",
    ],
    homeSeoTitleEn: "Custom Home Title EN",
    homeSeoTitleAr: "عنوان الرئيسية المخصص",
    homeSeoDescriptionEn: "Custom Home Desc EN",
    homeSeoDescriptionAr: "وصف الرئيسية المخصص",
    productsSeoTitleEn: null,
    productsSeoTitleAr: null,
    productsSeoDescriptionEn: null,
    productsSeoDescriptionAr: null,
    collectionsSeoTitleEn: "Collections Override EN",
    collectionsSeoTitleAr: null,
    collectionsSeoDescriptionEn: null,
    collectionsSeoDescriptionAr: "وصف المجموعات المخصص",
    aboutSeoTitleEn: null,
    aboutSeoTitleAr: null,
    aboutSeoDescriptionEn: null,
    aboutSeoDescriptionAr: null,
    contactSeoTitleEn: null,
    contactSeoTitleAr: null,
    contactSeoDescriptionEn: null,
    contactSeoDescriptionAr: null,
    ...overrides,
  };
}

const SAMPLE_COLLECTION: StorefrontCollectionSummary = {
  id: "col-1",
  slug: "nile-editions",
  nameEn: "Nile Editions",
  nameAr: "إصدارات النيل",
  descriptionEn: "Clean architectural day bags.",
  descriptionAr: "حقائب نهارية بتصاميم معمارية.",
  sortOrder: 1,
  coverImage: {
    id: "med-col",
    url: "https://ik.imagekit.io/demo/col-cover.jpg",
    altEn: "Nile Editions cover",
    altAr: "غلاف إصدارات النيل",
    width: 900,
    height: 1100,
  },
  bannerImage: {
    id: "med-col-banner",
    url: "https://ik.imagekit.io/demo/col-banner.jpg",
    altEn: "Nile Editions banner",
    altAr: "بانر إصدارات النيل",
    width: 1400,
    height: 600,
  },
  productCount: 2,
};

const SAMPLE_PRODUCT: StorefrontProductSummary = {
  id: "prod-1",
  slug: "solstice-tote",
  sku: "AQ-01",
  category: "Totes",
  nameEn: "Solstice Leather Tote",
  nameAr: "حقيبة سولستيس توت",
  priceAmount: 950,
  isFeatured: true,
  isBestSeller: true,
  isNewArrival: true,
  availability: "in_stock",
  sortOrder: 1,
  publishedAt: new Date("2026-11-10T00:00:00Z"),
  createdAt: new Date("2026-11-10T00:00:00Z"),
  coverImage: {
    id: "med-prod",
    url: "https://ik.imagekit.io/demo/solstice.jpg",
    altEn: "Solstice tote",
    altAr: "حقيبة سولستيس",
    width: 800,
    height: 1000,
  },
  variants: [],
};

const SAMPLE_PRODUCT_DETAIL: StorefrontProductDetail = {
  ...SAMPLE_PRODUCT,
  descriptionEn: "Supple calfskin tote with brass clasp.",
  descriptionAr: "حقيبة جلد عجل مرنة بمشبك نحاسي.",
  materialEn: "Calfskin",
  materialAr: "جلد عجل",
  dimensionsEn: "30 x 22 x 12 cm",
  dimensionsAr: "٣٠ × ٢٢ × ١٢ سم",
  images: [
    {
      id: "pi-1",
      variantId: null,
      isPrimary: true,
      sortOrder: 0,
      media: SAMPLE_PRODUCT.coverImage!,
    },
  ],
  collections: [
    {
      id: SAMPLE_COLLECTION.id,
      slug: SAMPLE_COLLECTION.slug,
      nameEn: SAMPLE_COLLECTION.nameEn,
      nameAr: SAMPLE_COLLECTION.nameAr,
    },
  ],
};

describe("M4.5 Step 5 URL sanitization & Hero CTA helpers", () => {
  it("accepts only valid http/https external links and rejects unsafe schemes", () => {
    expect(sanitizeExternalHttpUrl("https://www.tiktok.com/@brand")).toBe(
      "https://www.tiktok.com/@brand",
    );
    expect(sanitizeExternalHttpUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizeExternalHttpUrl("   ")).toBeNull();
    expect(sanitizeExternalHttpUrl("not-a-url")).toBeNull();
    expect(sanitizeExternalHttpUrl("/relative/path")).toBeNull();

    expect(sanitizeStorefrontMediaSrc("/placeholders/bag-espresso.svg")).toBe(
      "/placeholders/bag-espresso.svg",
    );
    expect(sanitizeStorefrontMediaSrc("//evil.example/img.png")).toBeNull();
    expect(sanitizeStorefrontMediaSrc("https://ik.imagekit.io/demo/logo.png")).toBe(
      "https://ik.imagekit.io/demo/logo.png",
    );
  });

  it("resolves internal localized hero CTA paths and external HTTPS hero CTAs safely", () => {
    expect(resolveHeroCtaTarget("/collections", "en")).toEqual({
      href: "/collections",
      isExternal: false,
    });
    expect(resolveHeroCtaTarget("/collections", "ar")).toEqual({
      href: "/ar/collections",
      isExternal: false,
    });
    expect(resolveHeroCtaTarget("https://example.com/lookbook", "ar")).toEqual({
      href: "https://example.com/lookbook",
      isExternal: true,
    });
    expect(resolveHeroCtaTarget("javascript:void(0)", "en")).toEqual({
      href: "/products",
      isExternal: false,
    });
  });
});

describe("M4.5 Step 5 homepage visibility, content, branding, social links, and currency", () => {
  it("hides every disabled homepage section and announcement bar cleanly without empty wrappers", () => {
    const settings = makeSettings();
    const disabledSite = makeSiteContent({
      showAnnouncement: false,
      showFeaturedCollections: false,
      showCategories: false,
      showBestSellers: false,
      showNewArrivals: false,
      showBrandStory: false,
      showCraftsmanship: false,
      showInstagramGallery: false,
    });

    const shellHtml = renderToStaticMarkup(
      StorefrontShell({
        locale: "en",
        settings,
        site: disabledSite,
        hasCollections: true,
        children: createElement(
          HomeViewContent,
          {
            locale: "en",
            settings,
            site: disabledSite,
            collections: [SAMPLE_COLLECTION],
            products: [SAMPLE_PRODUCT],
          },
        ),
      }),
    );

    expect(shellHtml).not.toContain('class="announcement-bar"');
    expect(shellHtml).toContain("Sculpted Saddle Silhouettes");
    expect(shellHtml).not.toContain("Featured Collections");
    expect(shellHtml).not.toContain("Curated Categories");
    expect(shellHtml).not.toContain("Best Sellers &amp; Highlights");
    expect(shellHtml).not.toContain("New Arrivals");
    expect(shellHtml).not.toContain("Rooted in Zamalek");
    expect(shellHtml).not.toContain("Hand-Burnished Edges");
    expect(shellHtml).not.toContain("editorial-split");
    expect(shellHtml).not.toContain("On Instagram");
  });

  it("renders partial editorial section as single full-width column when only one editorial flag is enabled", () => {
    const settings = makeSettings();
    const storyOnlyHtml = renderToStaticMarkup(
      HomeViewContent({
        locale: "en",
        settings,
        site: makeSiteContent({ showBrandStory: true, showCraftsmanship: false }),
        collections: [SAMPLE_COLLECTION],
        products: [SAMPLE_PRODUCT],
      }),
    );
    expect(storyOnlyHtml).toContain('data-single="true"');
    expect(storyOnlyHtml).toContain("Rooted in Zamalek");
    expect(storyOnlyHtml).not.toContain("Hand-Burnished Edges");
  });

  it("applies configured logo across header and footer, brand description, currency, and valid social links", () => {
    const settings = makeSettings({
      tiktokUrl: "https://www.tiktok.com/@atelier_qamar",
      facebookUrl: "javascript:alert(1)",
    });
    const site = makeSiteContent();

    const enHtml = renderToStaticMarkup(
      StorefrontShell({
        locale: "en",
        settings,
        site,
        hasCollections: true,
        children: createElement(HomeViewContent, {
          locale: "en",
          settings,
          site,
          collections: [SAMPLE_COLLECTION],
          products: [SAMPLE_PRODUCT],
        }),
      }),
    );

    const encodedLogo = encodeURIComponent(
      "https://ik.imagekit.io/demo/branding/logo.png",
    );
    expect(enHtml).toContain("Private Cairo appointments open.");
    expect(enHtml).toContain(encodedLogo);
    expect(enHtml).toContain("brand-logo-img");
    expect(enHtml).toContain("footer-logo-img");
    expect(enHtml).toContain("Architectural Cairo leather craftsmanship.");
    expect(enHtml).toContain(formatPrice(950, "USD", "en"));
    expect(enHtml).toContain("https://wa.me/201005550199");
    expect(enHtml).toContain("https://instagram.com/atelier_qamar");
    expect(enHtml).toContain("https://www.tiktok.com/@atelier_qamar");
    expect(enHtml).not.toContain("javascript:alert(1)");
    expect(enHtml).not.toContain(">Facebook<");

    const footerArHtml = renderToStaticMarkup(
      Footer({
        locale: "ar",
        settings,
        hasCollections: true,
        dict: getDictionary("ar"),
      }),
    );
    expect(footerArHtml).toContain("مصنوعات جلدية معمارية من القاهرة.");
    expect(footerArHtml).toContain("الزمالك، القاهرة");
    expect(getDirection("ar")).toBe("rtl");
  });
});

describe("M4.5 Step 5 dynamic bilingual SEO, Open Graph, favicon, and alternates", () => {
  it("enforces priority: page override -> global SEO default -> localized page content across EN and AR", () => {
    const settings = makeSettings({ defaultLanguage: "ar" });
    const site = makeSiteContent();

    // 1. Page override present on Home (EN)
    const homeEn = buildStaticPageMetadata({
      page: "home",
      locale: "en",
      settings,
      site,
      origin: "https://shop.example.com",
    });
    expect(homeEn.title).toBe("Custom Home Title EN");
    expect(homeEn.description).toBe("Custom Home Desc EN");
    expect(homeEn.alternates?.canonical).toBe("/");
    expect(homeEn.alternates?.languages).toEqual({
      en: "/",
      ar: "/ar",
      "x-default": "/ar",
    });
    expect(homeEn.icons).toMatchObject({
      icon: [{ url: "https://ik.imagekit.io/demo/branding/favicon.png" }],
    });
    expect(homeEn.openGraph).toMatchObject({
      title: "Custom Home Title EN",
      locale: "en_US",
      siteName: "Atelier Qamar",
      images: [
        {
          url: "https://ik.imagekit.io/demo/branding/og-share.jpg",
          width: 1200,
          height: 630,
        },
      ],
    });

    // 2. Arabic Collections page: title falls back to Arabic Global SEO default (not EN override!), description uses AR override
    const collectionsAr = buildStaticPageMetadata({
      page: "collections",
      locale: "ar",
      settings,
      site,
      origin: "https://shop.example.com",
    });
    expect(collectionsAr.title).toBe("دار قمر — العنوان الافتراضي");
    expect(collectionsAr.description).toBe("وصف المجموعات المخصص");
    expect(collectionsAr.alternates?.canonical).toBe("/ar/collections");
    expect(collectionsAr.alternates?.languages).toEqual({
      en: "/collections",
      ar: "/ar/collections",
      "x-default": "/ar/collections",
    });
    expect(collectionsAr.openGraph).toMatchObject({
      locale: "ar_EG",
      alternateLocale: ["en_US"],
      siteName: "دار قمر",
    });

    // 3. When both page override and global SEO are empty, falls back safely to localized page content
    const emptySeoSettings = makeSettings({
      seoTitleEn: null,
      seoTitleAr: null,
      seoDescriptionEn: null,
      seoDescriptionAr: null,
    });
    const aboutEnFallback = buildStaticPageMetadata({
      page: "about",
      locale: "en",
      settings: emptySeoSettings,
      site,
    });
    expect(aboutEnFallback.title).toBe("About Atelier Qamar | Atelier Qamar");
    expect(aboutEnFallback.description).toBe("Founded for quiet longevity.");

    const contactArFallback = buildStaticPageMetadata({
      page: "contact",
      locale: "ar",
      settings: emptySeoSettings,
      site,
    });
    expect(contactArFallback.title).toContain("دار قمر");
    expect(contactArFallback.description).toBe(
      getDictionary("ar").contact.subtitle,
    );
  });

  it("derives product and collection metadata automatically from localized names, descriptions, and imagery", () => {
    const settings = makeSettings();

    const prodAr = buildProductDetailMetadata({
      locale: "ar",
      product: SAMPLE_PRODUCT_DETAIL,
      settings,
      origin: "https://shop.example.com",
    });
    expect(prodAr.title).toBe("حقيبة سولستيس توت | دار قمر");
    expect(prodAr.description).toBe("حقيبة جلد عجل مرنة بمشبك نحاسي.");
    expect(prodAr.alternates?.canonical).toBe("/ar/products/solstice-tote");
    expect(prodAr.alternates?.languages).toEqual({
      en: "/products/solstice-tote",
      ar: "/ar/products/solstice-tote",
      "x-default": "/products/solstice-tote",
    });
    expect(prodAr.openGraph).toMatchObject({
      locale: "ar_EG",
      images: [
        {
          url: "https://ik.imagekit.io/demo/solstice.jpg",
          width: 800,
          height: 1000,
        },
      ],
    });

    const colEn = buildCollectionDetailMetadata({
      locale: "en",
      collection: SAMPLE_COLLECTION,
      settings,
      origin: "https://shop.example.com",
    });
    expect(colEn.title).toBe("Nile Editions | Atelier Qamar");
    expect(colEn.description).toBe("Clean architectural day bags.");
    expect(colEn.alternates?.canonical).toBe("/collections/nile-editions");
    expect(colEn.openGraph).toMatchObject({
      images: [
        {
          url: "https://ik.imagekit.io/demo/col-banner.jpg",
          width: 1400,
          height: 600,
        },
      ],
    });
  });
});
