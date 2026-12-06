import type { AvailabilityStatus } from "@/db/schema";
import { getDictionary, localizePath, pickLocalized, type Locale } from "./i18n";
import type {
  StorefrontCollectionSummary,
  StorefrontProductDetail,
  StorefrontProductSummary,
  StorefrontSettingsData,
} from "./queries";
import { sanitizeExternalHttpUrl, sanitizeStorefrontMediaSrc } from "./url";
import { normalizeWhatsAppDigits } from "./whatsapp";

export type JsonLdObject = Record<string, unknown>;

export interface BreadcrumbInputItem {
  name: string;
  path: string;
}

export function isPlaceholderBrandSettings(
  settings: Pick<StorefrontSettingsData, "brandNameEn" | "brandNameAr">,
): boolean {
  const en = settings.brandNameEn.trim();
  const ar = settings.brandNameAr.trim();
  return (
    !en ||
    !ar ||
    en.toLowerCase().includes("placeholder") ||
    ar.includes("التجريبي")
  );
}

/**
 * Safely serializes JSON-LD to prevent `</script>` breakout injection from admin-authored text.
 */
export function serializeJsonLd(data: JsonLdObject): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function toAbsoluteUrl(
  rawUrl: string | null | undefined,
  origin: string | null,
): string | null {
  const safe = sanitizeStorefrontMediaSrc(rawUrl);
  if (!safe) {
    return null;
  }
  if (safe.startsWith("/")) {
    return origin ? `${origin}${safe}` : null;
  }
  return safe;
}

export function mapSchemaAvailability(status: AvailabilityStatus): string {
  switch (status) {
    case "in_stock":
      return "https://schema.org/InStock";
    case "low_stock":
      return "https://schema.org/LimitedAvailability";
    case "made_to_order":
      return "https://schema.org/PreOrder";
    case "out_of_stock":
    default:
      return "https://schema.org/OutOfStock";
  }
}

export function buildOrganizationJsonLd(input: {
  locale: Locale;
  settings: StorefrontSettingsData;
  origin: string | null;
}): JsonLdObject | null {
  const { locale, settings, origin } = input;
  if (!origin || isPlaceholderBrandSettings(settings)) {
    return null;
  }

  const name = pickLocalized(
    locale,
    settings.brandNameEn,
    settings.brandNameAr,
  ).trim();
  const description = pickLocalized(
    locale,
    settings.brandDescriptionEn,
    settings.brandDescriptionAr,
  ).trim();
  const logoUrl = toAbsoluteUrl(settings.logo?.url, origin);
  const email = settings.contactEmail?.trim() || null;
  const phoneDigits = normalizeWhatsAppDigits(settings.whatsappNumber);
  const locationText = pickLocalized(
    locale,
    settings.contactLocationEn,
    settings.contactLocationAr,
  ).trim();
  const sameAs = [
    sanitizeExternalHttpUrl(settings.instagramUrl),
    sanitizeExternalHttpUrl(settings.tiktokUrl),
    sanitizeExternalHttpUrl(settings.facebookUrl),
  ].filter((url): url is string => Boolean(url));

  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name,
    url: origin,
    ...(description ? { description } : {}),
    ...(logoUrl ? { logo: logoUrl } : {}),
    ...(email ? { email } : {}),
    ...(phoneDigits ? { telephone: `+${phoneDigits}` } : {}),
    ...(locationText
      ? {
          address: {
            "@type": "PostalAddress",
            addressLocality: locationText,
          },
        }
      : {}),
    ...(sameAs.length > 0 ? { sameAs } : {}),
  };
}

export function buildWebSiteJsonLd(input: {
  locale: Locale;
  settings: StorefrontSettingsData;
  origin: string | null;
}): JsonLdObject | null {
  const { locale, settings, origin } = input;
  if (!origin || isPlaceholderBrandSettings(settings)) {
    return null;
  }

  const name = pickLocalized(
    locale,
    settings.brandNameEn,
    settings.brandNameAr,
  ).trim();

  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name,
    url: `${origin}${localizePath("/", locale)}`,
    inLanguage: locale === "ar" ? "ar" : "en",
  };
}

export function buildBreadcrumbJsonLd(input: {
  locale: Locale;
  origin: string | null;
  items: BreadcrumbInputItem[];
}): JsonLdObject | null {
  const { locale, origin, items } = input;
  if (items.length === 0) {
    return null;
  }

  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((entry, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: entry.name,
      ...(origin
        ? { item: `${origin}${localizePath(entry.path, locale)}` }
        : {}),
    })),
  };
}

export function buildProductJsonLd(input: {
  locale: Locale;
  product: StorefrontProductDetail;
  settings: StorefrontSettingsData;
  origin: string | null;
}): JsonLdObject {
  const { locale, product, settings, origin } = input;
  const name = pickLocalized(locale, product.nameEn, product.nameAr).trim();
  const description = pickLocalized(
    locale,
    product.descriptionEn,
    product.descriptionAr,
  ).trim();
  const material = pickLocalized(
    locale,
    product.materialEn,
    product.materialAr,
  ).trim();

  const imageSet = new Set<string>();
  const coverAbs = toAbsoluteUrl(product.coverImage?.url, origin);
  if (coverAbs) {
    imageSet.add(coverAbs);
  }
  for (const img of product.images) {
    const abs = toAbsoluteUrl(img.media.url, origin);
    if (abs) {
      imageSet.add(abs);
    }
  }
  const images = Array.from(imageSet);

  const productUrl = origin
    ? `${origin}${localizePath(`/products/${product.slug}`, locale)}`
    : null;

  const hasRealBrand = !isPlaceholderBrandSettings(settings);
  const brandName = pickLocalized(
    locale,
    settings.brandNameEn,
    settings.brandNameAr,
  ).trim();

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name,
    ...(description ? { description } : {}),
    ...(images.length > 0 ? { image: images } : {}),
    ...(product.sku?.trim() ? { sku: product.sku.trim() } : {}),
    ...(material ? { material } : {}),
    ...(hasRealBrand
      ? {
          brand: {
            "@type": "Brand",
            name: brandName,
          },
        }
      : {}),
    offers: {
      "@type": "Offer",
      priceCurrency: settings.currency || "EGP",
      price: product.priceAmount,
      availability: mapSchemaAvailability(product.availability),
      ...(productUrl ? { url: productUrl } : {}),
    },
  };
}

export function buildCollectionPageJsonLd(input: {
  locale: Locale;
  collection: StorefrontCollectionSummary;
  products: StorefrontProductSummary[];
  origin: string | null;
}): JsonLdObject {
  const { locale, collection, products, origin } = input;
  const name = pickLocalized(
    locale,
    collection.nameEn,
    collection.nameAr,
  ).trim();
  const description = pickLocalized(
    locale,
    collection.descriptionEn,
    collection.descriptionAr,
  ).trim();
  const url = origin
    ? `${origin}${localizePath(`/collections/${collection.slug}`, locale)}`
    : null;
  const imageUrl = toAbsoluteUrl(
    collection.bannerImage?.url ?? collection.coverImage?.url,
    origin,
  );

  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name,
    ...(description ? { description } : {}),
    ...(url ? { url } : {}),
    ...(imageUrl ? { image: imageUrl } : {}),
    inLanguage: locale === "ar" ? "ar" : "en",
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: products.length,
      itemListElement: products.slice(0, 24).map((item, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        name: pickLocalized(locale, item.nameEn, item.nameAr),
        ...(origin
          ? { url: `${origin}${localizePath(`/products/${item.slug}`, locale)}` }
          : {}),
      })),
    },
  };
}

export function buildHomeStructuredData(input: {
  locale: Locale;
  settings: StorefrontSettingsData;
  origin: string | null;
}): JsonLdObject[] {
  const items: JsonLdObject[] = [];
  const org = buildOrganizationJsonLd(input);
  if (org) {
    items.push(org);
  }
  const site = buildWebSiteJsonLd(input);
  if (site) {
    items.push(site);
  }
  return items;
}

export function buildStaticPageBreadcrumbJsonLd(input: {
  locale: Locale;
  origin: string | null;
  page: "products" | "collections" | "about" | "contact";
  pageLabel?: string;
}): JsonLdObject | null {
  const dict = getDictionary(input.locale);
  const defaultLabels: Record<typeof input.page, string> = {
    products: dict.nav.products,
    collections: dict.nav.collections,
    about: dict.nav.about,
    contact: dict.nav.contact,
  };
  return buildBreadcrumbJsonLd({
    locale: input.locale,
    origin: input.origin,
    items: [
      { name: dict.nav.home, path: "/" },
      {
        name: input.pageLabel?.trim() || defaultLabels[input.page],
        path: `/${input.page}`,
      },
    ],
  });
}
