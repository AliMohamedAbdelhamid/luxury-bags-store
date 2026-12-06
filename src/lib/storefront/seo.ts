import "server-only";

import type { Metadata } from "next";
import { headers } from "next/headers";
import { getDictionary, localizePath, pickLocalized, type Locale } from "./i18n";
import {
  getCollectionDetailBySlugCached,
  getPublishedProductBySlugCached,
  getStorefrontSettings,
  getStorefrontSiteContent,
  type StorefrontCollectionSummary,
  type StorefrontMediaItem,
  type StorefrontProductDetail,
  type StorefrontSettingsData,
  type StorefrontSiteContentData,
} from "./queries";
import { sanitizeStorefrontMediaSrc } from "./url";

export type StorefrontStaticPageKey =
  | "home"
  | "products"
  | "collections"
  | "about"
  | "contact";

function pickActiveLocaleText(
  locale: Locale,
  enValue: string | null | undefined,
  arValue: string | null | undefined,
): string {
  const value = locale === "ar" ? arValue : enValue;
  return value?.trim() || "";
}

function normalizeOrigin(raw: string | null | undefined): string | null {
  if (!raw) {
    return null;
  }
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

export async function resolveStorefrontOrigin(): Promise<string | null> {
  try {
    const headerStore = await headers();
    const host =
      headerStore.get("x-forwarded-host")?.split(",")[0]?.trim() ||
      headerStore.get("host")?.trim();
    if (host) {
      const rawProto = headerStore.get("x-forwarded-proto")?.split(",")[0]?.trim();
      const isLocal =
        host.startsWith("127.0.0.1") ||
        host.startsWith("localhost") ||
        host.startsWith("[::1]");
      const proto = rawProto === "http" || rawProto === "https" ? rawProto : isLocal ? "http" : "https";
      const fromHeaders = normalizeOrigin(`${proto}://${host}`);
      if (fromHeaders) {
        return fromHeaders;
      }
    }
  } catch {
    // Outside Next.js request context (e.g. unit tests)
  }

  return (
    normalizeOrigin(process.env.NEXT_PUBLIC_SITE_URL) ||
    normalizeOrigin(process.env.BETTER_AUTH_URL) ||
    null
  );
}

function buildSharedMetadataEnvelope(input: {
  locale: Locale;
  basePath: string;
  title: string;
  description: string;
  settings: StorefrontSettingsData;
  ogMedia: StorefrontMediaItem | null;
  origin?: string | null;
}): Metadata {
  const { locale, basePath, title, description, settings, ogMedia, origin } = input;
  const brandName = pickLocalized(
    locale,
    settings.brandNameEn,
    settings.brandNameAr,
  );
  const canonicalPath = localizePath(basePath, locale);
  const enPath = localizePath(basePath, "en");
  const arPath = localizePath(basePath, "ar");
  const defaultPath = localizePath(basePath, settings.defaultLanguage);

  const faviconUrl = sanitizeStorefrontMediaSrc(settings.favicon?.url);
  const ogImageUrl = sanitizeStorefrontMediaSrc(ogMedia?.url);

  const metadataBase = origin ? new URL(origin) : undefined;

  return {
    ...(metadataBase ? { metadataBase } : {}),
    title,
    description,
    ...(faviconUrl
      ? {
          icons: {
            icon: [{ url: faviconUrl }],
            shortcut: [{ url: faviconUrl }],
            apple: [{ url: faviconUrl }],
          },
        }
      : {}),
    alternates: {
      canonical: canonicalPath,
      languages: {
        en: enPath,
        ar: arPath,
        "x-default": defaultPath,
      },
    },
    openGraph: {
      title,
      description,
      type: "website",
      locale: locale === "ar" ? "ar_EG" : "en_US",
      alternateLocale: [locale === "ar" ? "en_US" : "ar_EG"],
      siteName: brandName,
      url: canonicalPath,
      ...(ogImageUrl
        ? {
            images: [
              {
                url: ogImageUrl,
                ...(ogMedia?.width ? { width: ogMedia.width } : {}),
                ...(ogMedia?.height ? { height: ogMedia.height } : {}),
                alt:
                  pickLocalized(locale, ogMedia?.altEn, ogMedia?.altAr) || title,
              },
            ],
          }
        : {}),
    },
  };
}

export function buildStaticPageMetadata(input: {
  page: StorefrontStaticPageKey;
  locale: Locale;
  settings: StorefrontSettingsData;
  site: StorefrontSiteContentData;
  origin?: string | null;
}): Metadata {
  const { page, locale, settings, site, origin } = input;
  const dict = getDictionary(locale);
  const brandName = pickLocalized(
    locale,
    settings.brandNameEn,
    settings.brandNameAr,
  );
  const brandDescription = pickActiveLocaleText(
    locale,
    settings.brandDescriptionEn,
    settings.brandDescriptionAr,
  );
  const globalSeoTitle = pickActiveLocaleText(
    locale,
    settings.seoTitleEn,
    settings.seoTitleAr,
  );
  const globalSeoDescription = pickActiveLocaleText(
    locale,
    settings.seoDescriptionEn,
    settings.seoDescriptionAr,
  );

  let basePath = "/";
  let pageSeoTitle = "";
  let pageSeoDescription = "";
  let fallbackTitle = "";
  let fallbackDescription = "";

  if (page === "home") {
    basePath = "/";
    pageSeoTitle = pickActiveLocaleText(
      locale,
      site.homeSeoTitleEn,
      site.homeSeoTitleAr,
    );
    pageSeoDescription = pickActiveLocaleText(
      locale,
      site.homeSeoDescriptionEn,
      site.homeSeoDescriptionAr,
    );
    const heroTitle = pickActiveLocaleText(
      locale,
      site.heroTitleEn,
      site.heroTitleAr,
    );
    const heroDescription = pickActiveLocaleText(
      locale,
      site.heroDescriptionEn,
      site.heroDescriptionAr,
    );
    fallbackTitle = heroTitle || `${brandName} — ${dict.nav.home}`;
    fallbackDescription =
      heroDescription || brandDescription || dict.footer.editorialNote;
  } else if (page === "products") {
    basePath = "/products";
    pageSeoTitle = pickActiveLocaleText(
      locale,
      site.productsSeoTitleEn,
      site.productsSeoTitleAr,
    );
    pageSeoDescription = pickActiveLocaleText(
      locale,
      site.productsSeoDescriptionEn,
      site.productsSeoDescriptionAr,
    );
    fallbackTitle = `${dict.products.title} | ${brandName}`;
    fallbackDescription = dict.products.subtitle || brandDescription;
  } else if (page === "collections") {
    basePath = "/collections";
    pageSeoTitle = pickActiveLocaleText(
      locale,
      site.collectionsSeoTitleEn,
      site.collectionsSeoTitleAr,
    );
    pageSeoDescription = pickActiveLocaleText(
      locale,
      site.collectionsSeoDescriptionEn,
      site.collectionsSeoDescriptionAr,
    );
    fallbackTitle = `${dict.collections.title} | ${brandName}`;
    fallbackDescription = dict.collections.subtitle || brandDescription;
  } else if (page === "about") {
    basePath = "/about";
    pageSeoTitle = pickActiveLocaleText(
      locale,
      site.aboutSeoTitleEn,
      site.aboutSeoTitleAr,
    );
    pageSeoDescription = pickActiveLocaleText(
      locale,
      site.aboutSeoDescriptionEn,
      site.aboutSeoDescriptionAr,
    );
    const aboutTitle =
      pickActiveLocaleText(locale, site.aboutTitleEn, site.aboutTitleAr) ||
      dict.nav.about;
    const aboutBody = pickActiveLocaleText(
      locale,
      site.aboutBodyEn,
      site.aboutBodyAr,
    );
    fallbackTitle = `${aboutTitle} | ${brandName}`;
    fallbackDescription =
      aboutBody || brandDescription || dict.about.fallbackBody;
  } else {
    basePath = "/contact";
    pageSeoTitle = pickActiveLocaleText(
      locale,
      site.contactSeoTitleEn,
      site.contactSeoTitleAr,
    );
    pageSeoDescription = pickActiveLocaleText(
      locale,
      site.contactSeoDescriptionEn,
      site.contactSeoDescriptionAr,
    );
    fallbackTitle = `${dict.contact.title} | ${brandName}`;
    fallbackDescription = dict.contact.subtitle || brandDescription;
  }

  const title = pageSeoTitle || globalSeoTitle || fallbackTitle;
  const description =
    pageSeoDescription || globalSeoDescription || fallbackDescription;

  const ogMedia =
    settings.ogImage ?? (page === "home" ? site.heroImage : null) ?? settings.logo;

  return buildSharedMetadataEnvelope({
    locale,
    basePath,
    title,
    description,
    settings,
    ogMedia,
    origin,
  });
}

export function buildProductDetailMetadata(input: {
  locale: Locale;
  product: StorefrontProductDetail;
  settings: StorefrontSettingsData;
  origin?: string | null;
}): Metadata {
  const { locale, product, settings, origin } = input;
  const dict = getDictionary(locale);
  const brandName = pickLocalized(
    locale,
    settings.brandNameEn,
    settings.brandNameAr,
  );
  const brandDescription = pickActiveLocaleText(
    locale,
    settings.brandDescriptionEn,
    settings.brandDescriptionAr,
  );
  const globalSeoDescription = pickActiveLocaleText(
    locale,
    settings.seoDescriptionEn,
    settings.seoDescriptionAr,
  );

  const productName = pickLocalized(locale, product.nameEn, product.nameAr);
  const productDescription =
    pickLocalized(locale, product.descriptionEn, product.descriptionAr) ||
    globalSeoDescription ||
    brandDescription ||
    dict.products.subtitle;

  const ogMedia =
    product.coverImage ??
    product.images[0]?.media ??
    settings.ogImage ??
    settings.logo;

  return buildSharedMetadataEnvelope({
    locale,
    basePath: `/products/${product.slug}`,
    title: `${productName} | ${brandName}`,
    description: productDescription,
    settings,
    ogMedia,
    origin,
  });
}

export function buildCollectionDetailMetadata(input: {
  locale: Locale;
  collection: StorefrontCollectionSummary;
  settings: StorefrontSettingsData;
  origin?: string | null;
}): Metadata {
  const { locale, collection, settings, origin } = input;
  const dict = getDictionary(locale);
  const brandName = pickLocalized(
    locale,
    settings.brandNameEn,
    settings.brandNameAr,
  );
  const brandDescription = pickActiveLocaleText(
    locale,
    settings.brandDescriptionEn,
    settings.brandDescriptionAr,
  );
  const globalSeoDescription = pickActiveLocaleText(
    locale,
    settings.seoDescriptionEn,
    settings.seoDescriptionAr,
  );

  const collectionName = pickLocalized(
    locale,
    collection.nameEn,
    collection.nameAr,
  );
  const collectionDescription =
    pickLocalized(locale, collection.descriptionEn, collection.descriptionAr) ||
    globalSeoDescription ||
    brandDescription ||
    dict.collections.subtitle;

  const ogMedia =
    collection.bannerImage ??
    collection.coverImage ??
    settings.ogImage ??
    settings.logo;

  return buildSharedMetadataEnvelope({
    locale,
    basePath: `/collections/${collection.slug}`,
    title: `${collectionName} | ${brandName}`,
    description: collectionDescription,
    settings,
    ogMedia,
    origin,
  });
}

export async function generateStaticPageMetadata(
  page: StorefrontStaticPageKey,
  locale: Locale,
): Promise<Metadata> {
  const [settings, site, origin] = await Promise.all([
    getStorefrontSettings(),
    getStorefrontSiteContent(),
    resolveStorefrontOrigin(),
  ]);
  return buildStaticPageMetadata({
    page,
    locale,
    settings,
    site,
    origin,
  });
}

export async function generateProductSeoMetadata(
  locale: Locale,
  slug: string,
): Promise<Metadata> {
  const [settings, detail, origin] = await Promise.all([
    getStorefrontSettings(),
    getPublishedProductBySlugCached(slug),
    resolveStorefrontOrigin(),
  ]);
  if (!detail) {
    return {};
  }
  return buildProductDetailMetadata({
    locale,
    product: detail.product,
    settings,
    origin,
  });
}

export async function generateCollectionSeoMetadata(
  locale: Locale,
  slug: string,
): Promise<Metadata> {
  const [settings, detail, origin] = await Promise.all([
    getStorefrontSettings(),
    getCollectionDetailBySlugCached(slug),
    resolveStorefrontOrigin(),
  ]);
  if (!detail) {
    return {};
  }
  return buildCollectionDetailMetadata({
    locale,
    collection: detail.collection,
    settings,
    origin,
  });
}
