import {
  SUPPORTED_LANGUAGES,
  type SupportedLanguage,
} from "@/db/schema/site";
import { normalizeWhatsAppDigits } from "@/lib/storefront/whatsapp";

export interface StoreSettingsUpdateInput {
  brandNameEn?: string;
  brandNameAr?: string;
  brandDescriptionEn?: string | null;
  brandDescriptionAr?: string | null;
  logoMediaId?: string | null;
  faviconMediaId?: string | null;
  ogMediaId?: string | null;
  whatsappNumber?: string | null;
  instagramUrl?: string | null;
  tiktokUrl?: string | null;
  facebookUrl?: string | null;
  contactEmail?: string | null;
  contactLocationEn?: string | null;
  contactLocationAr?: string | null;
  seoTitleEn?: string | null;
  seoTitleAr?: string | null;
  seoDescriptionEn?: string | null;
  seoDescriptionAr?: string | null;
  currency?: string;
  defaultLanguage?: SupportedLanguage;
  supportedLanguages?: SupportedLanguage[];
}

export interface SiteContentUpdateInput {
  announcementEn?: string | null;
  announcementAr?: string | null;
  showAnnouncement?: boolean;
  heroTitleEn?: string | null;
  heroTitleAr?: string | null;
  heroDescriptionEn?: string | null;
  heroDescriptionAr?: string | null;
  heroCtaTextEn?: string | null;
  heroCtaTextAr?: string | null;
  heroCtaHref?: string | null;
  heroMediaId?: string | null;
  showFeaturedCollections?: boolean;
  showCategories?: boolean;
  showBestSellers?: boolean;
  showNewArrivals?: boolean;
  showBrandStory?: boolean;
  showCraftsmanship?: boolean;
  showInstagramGallery?: boolean;
  brandStoryTitleEn?: string | null;
  brandStoryTitleAr?: string | null;
  brandStoryBodyEn?: string | null;
  brandStoryBodyAr?: string | null;
  craftsmanshipTitleEn?: string | null;
  craftsmanshipTitleAr?: string | null;
  craftsmanshipBodyEn?: string | null;
  craftsmanshipBodyAr?: string | null;
  aboutTitleEn?: string | null;
  aboutTitleAr?: string | null;
  aboutBodyEn?: string | null;
  aboutBodyAr?: string | null;
  instagramGalleryUrls?: string[];
  homeSeoTitleEn?: string | null;
  homeSeoTitleAr?: string | null;
  homeSeoDescriptionEn?: string | null;
  homeSeoDescriptionAr?: string | null;
  productsSeoTitleEn?: string | null;
  productsSeoTitleAr?: string | null;
  productsSeoDescriptionEn?: string | null;
  productsSeoDescriptionAr?: string | null;
  collectionsSeoTitleEn?: string | null;
  collectionsSeoTitleAr?: string | null;
  collectionsSeoDescriptionEn?: string | null;
  collectionsSeoDescriptionAr?: string | null;
  aboutSeoTitleEn?: string | null;
  aboutSeoTitleAr?: string | null;
  aboutSeoDescriptionEn?: string | null;
  aboutSeoDescriptionAr?: string | null;
  contactSeoTitleEn?: string | null;
  contactSeoTitleAr?: string | null;
  contactSeoDescriptionEn?: string | null;
  contactSeoDescriptionAr?: string | null;
}

export interface AdminSettingsUpdateInput {
  storeSettings?: StoreSettingsUpdateInput;
  siteContent?: SiteContentUpdateInput;
}

export type NormalizedStoreSettingsPatch = {
  brandNameEn?: string;
  brandNameAr?: string;
  brandDescriptionEn?: string | null;
  brandDescriptionAr?: string | null;
  logoMediaId?: string | null;
  faviconMediaId?: string | null;
  ogMediaId?: string | null;
  whatsappNumber?: string | null;
  instagramUrl?: string | null;
  tiktokUrl?: string | null;
  facebookUrl?: string | null;
  contactEmail?: string | null;
  contactLocationEn?: string | null;
  contactLocationAr?: string | null;
  seoTitleEn?: string | null;
  seoTitleAr?: string | null;
  seoDescriptionEn?: string | null;
  seoDescriptionAr?: string | null;
  currency?: string;
  defaultLanguage?: SupportedLanguage;
  supportedLanguages?: SupportedLanguage[];
};

export type NormalizedSiteContentPatch = {
  announcementEn?: string | null;
  announcementAr?: string | null;
  showAnnouncement?: boolean;
  heroTitleEn?: string | null;
  heroTitleAr?: string | null;
  heroDescriptionEn?: string | null;
  heroDescriptionAr?: string | null;
  heroCtaTextEn?: string | null;
  heroCtaTextAr?: string | null;
  heroCtaHref?: string | null;
  heroMediaId?: string | null;
  showFeaturedCollections?: boolean;
  showCategories?: boolean;
  showBestSellers?: boolean;
  showNewArrivals?: boolean;
  showBrandStory?: boolean;
  showCraftsmanship?: boolean;
  showInstagramGallery?: boolean;
  brandStoryTitleEn?: string | null;
  brandStoryTitleAr?: string | null;
  brandStoryBodyEn?: string | null;
  brandStoryBodyAr?: string | null;
  craftsmanshipTitleEn?: string | null;
  craftsmanshipTitleAr?: string | null;
  craftsmanshipBodyEn?: string | null;
  craftsmanshipBodyAr?: string | null;
  aboutTitleEn?: string | null;
  aboutTitleAr?: string | null;
  aboutBodyEn?: string | null;
  aboutBodyAr?: string | null;
  instagramGalleryUrls?: string[];
  homeSeoTitleEn?: string | null;
  homeSeoTitleAr?: string | null;
  homeSeoDescriptionEn?: string | null;
  homeSeoDescriptionAr?: string | null;
  productsSeoTitleEn?: string | null;
  productsSeoTitleAr?: string | null;
  productsSeoDescriptionEn?: string | null;
  productsSeoDescriptionAr?: string | null;
  collectionsSeoTitleEn?: string | null;
  collectionsSeoTitleAr?: string | null;
  collectionsSeoDescriptionEn?: string | null;
  collectionsSeoDescriptionAr?: string | null;
  aboutSeoTitleEn?: string | null;
  aboutSeoTitleAr?: string | null;
  aboutSeoDescriptionEn?: string | null;
  aboutSeoDescriptionAr?: string | null;
  contactSeoTitleEn?: string | null;
  contactSeoTitleAr?: string | null;
  contactSeoDescriptionEn?: string | null;
  contactSeoDescriptionAr?: string | null;
};

export interface NormalizedAdminSettingsUpdate {
  storeSettingsPatch: NormalizedStoreSettingsPatch;
  siteContentPatch: NormalizedSiteContentPatch;
  hasStoreSettingsUpdates: boolean;
  hasSiteContentUpdates: boolean;
}

export type AdminSettingsValidationResult =
  | { ok: true; data: NormalizedAdminSettingsUpdate }
  | { ok: false; message: string; fieldErrors: Record<string, string> };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CURRENCY_PATTERN = /^[A-Z]{3}$/;
const CONTROL_CHAR_PATTERN = /[\u0000-\u001F\u007F]/;

function hasOwn(obj: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key) && obj[key] !== undefined;
}

function validateOptionalText(
  obj: Record<string, unknown>,
  key: string,
  errorKey: string,
  label: string,
  maxLength: number,
  fieldErrors: Record<string, string>,
): string | null | undefined {
  if (!hasOwn(obj, key)) {
    return undefined;
  }
  const raw = obj[key];
  if (raw === null) {
    return null;
  }
  if (typeof raw !== "string") {
    fieldErrors[errorKey] = `${label} must be a string.`;
    return undefined;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  if (trimmed.length > maxLength) {
    fieldErrors[errorKey] = `${label} must be at most ${maxLength} characters.`;
  }
  return trimmed;
}

function validateRequiredText(
  obj: Record<string, unknown>,
  key: string,
  errorKey: string,
  label: string,
  maxLength: number,
  fieldErrors: Record<string, string>,
): string | undefined {
  if (!hasOwn(obj, key)) {
    return undefined;
  }
  const raw = obj[key];
  if (typeof raw !== "string") {
    fieldErrors[errorKey] = `${label} must be a string.`;
    return undefined;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    fieldErrors[errorKey] = `${label} is required.`;
    return undefined;
  }
  if (trimmed.length > maxLength) {
    fieldErrors[errorKey] = `${label} must be at most ${maxLength} characters.`;
  }
  return trimmed;
}

function validateOptionalMediaId(
  obj: Record<string, unknown>,
  key: string,
  errorKey: string,
  label: string,
  fieldErrors: Record<string, string>,
): string | null | undefined {
  if (!hasOwn(obj, key)) {
    return undefined;
  }
  const raw = obj[key];
  if (raw === null) {
    return null;
  }
  if (typeof raw !== "string") {
    fieldErrors[errorKey] = `${label} reference must be a media ID string or null.`;
    return undefined;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  if (trimmed.length > 128 || CONTROL_CHAR_PATTERN.test(trimmed)) {
    fieldErrors[errorKey] = `${label} ID format is invalid.`;
    return undefined;
  }
  return trimmed;
}

function validateOptionalHttpUrl(
  obj: Record<string, unknown>,
  key: string,
  errorKey: string,
  label: string,
  fieldErrors: Record<string, string>,
): string | null | undefined {
  if (!hasOwn(obj, key)) {
    return undefined;
  }
  const raw = obj[key];
  if (raw === null) {
    return null;
  }
  if (typeof raw !== "string") {
    fieldErrors[errorKey] = `${label} must be a string.`;
    return undefined;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  if (trimmed.length > 500) {
    fieldErrors[errorKey] = `${label} must be at most 500 characters.`;
    return undefined;
  }
  try {
    const parsed = new URL(trimmed);
    if (
      (parsed.protocol !== "https:" && parsed.protocol !== "http:") ||
      !parsed.hostname ||
      parsed.username ||
      parsed.password
    ) {
      fieldErrors[errorKey] = `${label} must be a valid HTTP/HTTPS URL without embedded credentials.`;
      return undefined;
    }
    return parsed.toString();
  } catch {
    fieldErrors[errorKey] = `${label} must be a valid HTTP/HTTPS URL.`;
    return undefined;
  }
}

function validateHeroCtaHref(
  obj: Record<string, unknown>,
  fieldErrors: Record<string, string>,
): string | null | undefined {
  if (!hasOwn(obj, "heroCtaHref")) {
    return undefined;
  }
  const raw = obj.heroCtaHref;
  if (raw === null) {
    return null;
  }
  if (typeof raw !== "string") {
    fieldErrors["siteContent.heroCtaHref"] = "Hero CTA link must be a string.";
    return undefined;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  if (trimmed.length > 500 || CONTROL_CHAR_PATTERN.test(trimmed)) {
    fieldErrors["siteContent.heroCtaHref"] = "Hero CTA link contains invalid characters or exceeds 500 characters.";
    return undefined;
  }
  if (trimmed.startsWith("/")) {
    if (trimmed.startsWith("//") || trimmed.includes("\\")) {
      fieldErrors["siteContent.heroCtaHref"] =
        "Relative Hero CTA paths must start with a single '/' and stay on this storefront.";
      return undefined;
    }
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" || !parsed.hostname || parsed.username || parsed.password) {
      fieldErrors["siteContent.heroCtaHref"] =
        "External Hero CTA links must use HTTPS without embedded credentials.";
      return undefined;
    }
    return parsed.toString();
  } catch {
    fieldErrors["siteContent.heroCtaHref"] =
      "Hero CTA link must be a relative path (e.g. /products) or a valid HTTPS URL.";
    return undefined;
  }
}

function validateBooleanField(
  obj: Record<string, unknown>,
  key: string,
  errorKey: string,
  label: string,
  fieldErrors: Record<string, string>,
): boolean | undefined {
  if (!hasOwn(obj, key)) {
    return undefined;
  }
  const raw = obj[key];
  if (typeof raw !== "boolean") {
    fieldErrors[errorKey] = `${label} visibility flag must be true or false.`;
    return undefined;
  }
  return raw;
}

function validateInstagramGalleryUrls(
  obj: Record<string, unknown>,
  fieldErrors: Record<string, string>,
): string[] | undefined {
  if (!hasOwn(obj, "instagramGalleryUrls")) {
    return undefined;
  }
  const raw = obj.instagramGalleryUrls;
  if (!Array.isArray(raw)) {
    fieldErrors["siteContent.instagramGalleryUrls"] =
      "Instagram gallery URLs must be provided as an array.";
    return undefined;
  }
  if (raw.length > 12) {
    fieldErrors["siteContent.instagramGalleryUrls"] =
      "Instagram gallery supports at most 12 image URLs.";
    return undefined;
  }

  const normalized: string[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < raw.length; i += 1) {
    const entry = raw[i];
    if (typeof entry !== "string") {
      fieldErrors["siteContent.instagramGalleryUrls"] =
        `Instagram gallery item #${i + 1} must be a URL string.`;
      return undefined;
    }
    const trimmed = entry.trim();
    if (!trimmed) {
      continue;
    }
    if (CONTROL_CHAR_PATTERN.test(trimmed) || trimmed.length > 1000) {
      fieldErrors["siteContent.instagramGalleryUrls"] =
        `Instagram gallery item #${i + 1} URL is invalid.`;
      return undefined;
    }

    let safeUrl: string;
    if (trimmed.startsWith("/")) {
      if (trimmed.startsWith("//") || trimmed.includes("\\")) {
        fieldErrors["siteContent.instagramGalleryUrls"] =
          `Instagram gallery item #${i + 1} path is invalid.`;
        return undefined;
      }
      safeUrl = trimmed;
    } else {
      try {
        const parsed = new URL(trimmed);
        if (parsed.protocol !== "https:" || !parsed.hostname || parsed.username || parsed.password) {
          fieldErrors["siteContent.instagramGalleryUrls"] =
            `Instagram gallery item #${i + 1} must use HTTPS or a storefront asset path.`;
          return undefined;
        }
        safeUrl = parsed.toString();
      } catch {
        fieldErrors["siteContent.instagramGalleryUrls"] =
          `Instagram gallery item #${i + 1} is not a valid URL.`;
        return undefined;
      }
    }

    if (!seen.has(safeUrl)) {
      seen.add(safeUrl);
      normalized.push(safeUrl);
    }
  }

  return normalized;
}

const OPTIONAL_STORE_TEXT_SPECS: Array<{
  key: keyof NormalizedStoreSettingsPatch;
  label: string;
  maxLength: number;
}> = [
  { key: "brandDescriptionEn", label: "English store description", maxLength: 1000 },
  { key: "brandDescriptionAr", label: "Arabic store description", maxLength: 1000 },
  { key: "contactLocationEn", label: "English contact location", maxLength: 300 },
  { key: "contactLocationAr", label: "Arabic contact location", maxLength: 300 },
  { key: "seoTitleEn", label: "Global English SEO title", maxLength: 160 },
  { key: "seoTitleAr", label: "Global Arabic SEO title", maxLength: 160 },
  { key: "seoDescriptionEn", label: "Global English SEO description", maxLength: 320 },
  { key: "seoDescriptionAr", label: "Global Arabic SEO description", maxLength: 320 },
];

const OPTIONAL_SITE_TEXT_SPECS: Array<{
  key: keyof NormalizedSiteContentPatch;
  label: string;
  maxLength: number;
}> = [
  { key: "announcementEn", label: "English announcement banner", maxLength: 300 },
  { key: "announcementAr", label: "Arabic announcement banner", maxLength: 300 },
  { key: "heroTitleEn", label: "English hero title", maxLength: 180 },
  { key: "heroTitleAr", label: "Arabic hero title", maxLength: 180 },
  { key: "heroDescriptionEn", label: "English hero description", maxLength: 1200 },
  { key: "heroDescriptionAr", label: "Arabic hero description", maxLength: 1200 },
  { key: "heroCtaTextEn", label: "English hero CTA text", maxLength: 120 },
  { key: "heroCtaTextAr", label: "Arabic hero CTA text", maxLength: 120 },
  { key: "brandStoryTitleEn", label: "English brand story title", maxLength: 180 },
  { key: "brandStoryTitleAr", label: "Arabic brand story title", maxLength: 180 },
  { key: "brandStoryBodyEn", label: "English brand story copy", maxLength: 4000 },
  { key: "brandStoryBodyAr", label: "Arabic brand story copy", maxLength: 4000 },
  { key: "craftsmanshipTitleEn", label: "English craftsmanship title", maxLength: 180 },
  { key: "craftsmanshipTitleAr", label: "Arabic craftsmanship title", maxLength: 180 },
  { key: "craftsmanshipBodyEn", label: "English craftsmanship copy", maxLength: 4000 },
  { key: "craftsmanshipBodyAr", label: "Arabic craftsmanship copy", maxLength: 4000 },
  { key: "aboutTitleEn", label: "English About page title", maxLength: 180 },
  { key: "aboutTitleAr", label: "Arabic About page title", maxLength: 180 },
  { key: "aboutBodyEn", label: "English About page copy", maxLength: 6000 },
  { key: "aboutBodyAr", label: "Arabic About page copy", maxLength: 6000 },
  { key: "homeSeoTitleEn", label: "Home English SEO title", maxLength: 160 },
  { key: "homeSeoTitleAr", label: "Home Arabic SEO title", maxLength: 160 },
  { key: "homeSeoDescriptionEn", label: "Home English SEO description", maxLength: 320 },
  { key: "homeSeoDescriptionAr", label: "Home Arabic SEO description", maxLength: 320 },
  { key: "productsSeoTitleEn", label: "Products English SEO title", maxLength: 160 },
  { key: "productsSeoTitleAr", label: "Products Arabic SEO title", maxLength: 160 },
  { key: "productsSeoDescriptionEn", label: "Products English SEO description", maxLength: 320 },
  { key: "productsSeoDescriptionAr", label: "Products Arabic SEO description", maxLength: 320 },
  { key: "collectionsSeoTitleEn", label: "Collections English SEO title", maxLength: 160 },
  { key: "collectionsSeoTitleAr", label: "Collections Arabic SEO title", maxLength: 160 },
  { key: "collectionsSeoDescriptionEn", label: "Collections English SEO description", maxLength: 320 },
  { key: "collectionsSeoDescriptionAr", label: "Collections Arabic SEO description", maxLength: 320 },
  { key: "aboutSeoTitleEn", label: "About English SEO title", maxLength: 160 },
  { key: "aboutSeoTitleAr", label: "About Arabic SEO title", maxLength: 160 },
  { key: "aboutSeoDescriptionEn", label: "About English SEO description", maxLength: 320 },
  { key: "aboutSeoDescriptionAr", label: "About Arabic SEO description", maxLength: 320 },
  { key: "contactSeoTitleEn", label: "Contact English SEO title", maxLength: 160 },
  { key: "contactSeoTitleAr", label: "Contact Arabic SEO title", maxLength: 160 },
  { key: "contactSeoDescriptionEn", label: "Contact English SEO description", maxLength: 320 },
  { key: "contactSeoDescriptionAr", label: "Contact Arabic SEO description", maxLength: 320 },
];

const SITE_VISIBILITY_SPECS: Array<{
  key:
    | "showAnnouncement"
    | "showFeaturedCollections"
    | "showCategories"
    | "showBestSellers"
    | "showNewArrivals"
    | "showBrandStory"
    | "showCraftsmanship"
    | "showInstagramGallery";
  label: string;
}> = [
  { key: "showAnnouncement", label: "Announcement banner" },
  { key: "showFeaturedCollections", label: "Featured collections section" },
  { key: "showCategories", label: "Shop by category section" },
  { key: "showBestSellers", label: "Best sellers section" },
  { key: "showNewArrivals", label: "New arrivals section" },
  { key: "showBrandStory", label: "Brand story section" },
  { key: "showCraftsmanship", label: "Craftsmanship section" },
  { key: "showInstagramGallery", label: "Instagram gallery section" },
];

function validateStoreSettingsSection(
  rawSection: unknown,
  fieldErrors: Record<string, string>,
): NormalizedStoreSettingsPatch {
  if (!rawSection || typeof rawSection !== "object" || Array.isArray(rawSection)) {
    fieldErrors.storeSettings = "storeSettings must be an object when provided.";
    return {};
  }

  const obj = rawSection as Record<string, unknown>;
  const patch: NormalizedStoreSettingsPatch = {};

  const brandNameEn = validateRequiredText(
    obj,
    "brandNameEn",
    "storeSettings.brandNameEn",
    "English brand name",
    120,
    fieldErrors,
  );
  if (brandNameEn !== undefined) patch.brandNameEn = brandNameEn;

  const brandNameAr = validateRequiredText(
    obj,
    "brandNameAr",
    "storeSettings.brandNameAr",
    "Arabic brand name",
    120,
    fieldErrors,
  );
  if (brandNameAr !== undefined) patch.brandNameAr = brandNameAr;

  for (const spec of OPTIONAL_STORE_TEXT_SPECS) {
    const val = validateOptionalText(
      obj,
      spec.key,
      `storeSettings.${spec.key}`,
      spec.label,
      spec.maxLength,
      fieldErrors,
    );
    if (val !== undefined) {
      (patch as Record<string, unknown>)[spec.key] = val;
    }
  }

  const logoMediaId = validateOptionalMediaId(
    obj,
    "logoMediaId",
    "storeSettings.logoMediaId",
    "Store logo media",
    fieldErrors,
  );
  if (logoMediaId !== undefined) patch.logoMediaId = logoMediaId;

  const faviconMediaId = validateOptionalMediaId(
    obj,
    "faviconMediaId",
    "storeSettings.faviconMediaId",
    "Favicon media",
    fieldErrors,
  );
  if (faviconMediaId !== undefined) patch.faviconMediaId = faviconMediaId;

  const ogMediaId = validateOptionalMediaId(
    obj,
    "ogMediaId",
    "storeSettings.ogMediaId",
    "OpenGraph image media",
    fieldErrors,
  );
  if (ogMediaId !== undefined) patch.ogMediaId = ogMediaId;

  if (hasOwn(obj, "whatsappNumber")) {
    const rawWa = obj.whatsappNumber;
    if (rawWa === null) {
      patch.whatsappNumber = null;
    } else if (typeof rawWa !== "string") {
      fieldErrors["storeSettings.whatsappNumber"] = "WhatsApp number must be a string.";
    } else if (!rawWa.trim()) {
      patch.whatsappNumber = null;
    } else {
      const normalizedDigits = normalizeWhatsAppDigits(rawWa);
      if (!normalizedDigits) {
        fieldErrors["storeSettings.whatsappNumber"] =
          "Enter a valid WhatsApp number with country code (7 to 15 digits).";
      } else {
        patch.whatsappNumber = normalizedDigits;
      }
    }
  }

  const instagramUrl = validateOptionalHttpUrl(
    obj,
    "instagramUrl",
    "storeSettings.instagramUrl",
    "Instagram URL",
    fieldErrors,
  );
  if (instagramUrl !== undefined) patch.instagramUrl = instagramUrl;

  const tiktokUrl = validateOptionalHttpUrl(
    obj,
    "tiktokUrl",
    "storeSettings.tiktokUrl",
    "TikTok URL",
    fieldErrors,
  );
  if (tiktokUrl !== undefined) patch.tiktokUrl = tiktokUrl;

  const facebookUrl = validateOptionalHttpUrl(
    obj,
    "facebookUrl",
    "storeSettings.facebookUrl",
    "Facebook URL",
    fieldErrors,
  );
  if (facebookUrl !== undefined) patch.facebookUrl = facebookUrl;

  if (hasOwn(obj, "contactEmail")) {
    const rawEmail = obj.contactEmail;
    if (rawEmail === null) {
      patch.contactEmail = null;
    } else if (typeof rawEmail !== "string") {
      fieldErrors["storeSettings.contactEmail"] = "Contact email must be a string.";
    } else {
      const trimmed = rawEmail.trim().toLowerCase();
      if (!trimmed) {
        patch.contactEmail = null;
      } else if (trimmed.length > 254 || !EMAIL_PATTERN.test(trimmed)) {
        fieldErrors["storeSettings.contactEmail"] = "Contact email must be a valid email address.";
      } else {
        patch.contactEmail = trimmed;
      }
    }
  }

  if (hasOwn(obj, "currency")) {
    const rawCur = obj.currency;
    if (typeof rawCur !== "string") {
      fieldErrors["storeSettings.currency"] = "Currency code must be a 3-letter ISO code (e.g. EGP).";
    } else {
      const upper = rawCur.trim().toUpperCase();
      if (!CURRENCY_PATTERN.test(upper)) {
        fieldErrors["storeSettings.currency"] = "Currency code must be a 3-letter uppercase code (e.g. EGP, USD, SAR).";
      } else {
        patch.currency = upper;
      }
    }
  }

  if (hasOwn(obj, "defaultLanguage")) {
    const rawLang = obj.defaultLanguage;
    if (
      typeof rawLang !== "string" ||
      !(SUPPORTED_LANGUAGES as readonly string[]).includes(rawLang)
    ) {
      fieldErrors["storeSettings.defaultLanguage"] =
        "Default language must be 'en' or 'ar'.";
    } else {
      patch.defaultLanguage = rawLang as SupportedLanguage;
    }
  }

  if (hasOwn(obj, "supportedLanguages")) {
    const rawLangs = obj.supportedLanguages;
    if (!Array.isArray(rawLangs)) {
      fieldErrors["storeSettings.supportedLanguages"] =
        "Supported languages must be an array.";
    } else {
      const deduped = Array.from(
        new Set(
          rawLangs.filter(
            (lang): lang is SupportedLanguage =>
              typeof lang === "string" &&
              (SUPPORTED_LANGUAGES as readonly string[]).includes(lang),
          ),
        ),
      );
      if (
        deduped.length !== rawLangs.length ||
        !deduped.includes("en") ||
        !deduped.includes("ar")
      ) {
        fieldErrors["storeSettings.supportedLanguages"] =
          "Both English ('en') and Arabic ('ar') must remain enabled on the storefront.";
      } else {
        patch.supportedLanguages = deduped;
      }
    }
  }

  return patch;
}

function validateSiteContentSection(
  rawSection: unknown,
  fieldErrors: Record<string, string>,
): NormalizedSiteContentPatch {
  if (!rawSection || typeof rawSection !== "object" || Array.isArray(rawSection)) {
    fieldErrors.siteContent = "siteContent must be an object when provided.";
    return {};
  }

  const obj = rawSection as Record<string, unknown>;
  const patch: NormalizedSiteContentPatch = {};

  for (const spec of OPTIONAL_SITE_TEXT_SPECS) {
    const val = validateOptionalText(
      obj,
      spec.key,
      `siteContent.${spec.key}`,
      spec.label,
      spec.maxLength,
      fieldErrors,
    );
    if (val !== undefined) {
      (patch as Record<string, unknown>)[spec.key] = val;
    }
  }

  for (const vis of SITE_VISIBILITY_SPECS) {
    const val = validateBooleanField(
      obj,
      vis.key,
      `siteContent.${vis.key}`,
      vis.label,
      fieldErrors,
    );
    if (val !== undefined) {
      patch[vis.key] = val;
    }
  }

  const heroCtaHref = validateHeroCtaHref(obj, fieldErrors);
  if (heroCtaHref !== undefined) patch.heroCtaHref = heroCtaHref;

  const heroMediaId = validateOptionalMediaId(
    obj,
    "heroMediaId",
    "siteContent.heroMediaId",
    "Homepage hero media",
    fieldErrors,
  );
  if (heroMediaId !== undefined) patch.heroMediaId = heroMediaId;

  const instagramGalleryUrls = validateInstagramGalleryUrls(obj, fieldErrors);
  if (instagramGalleryUrls !== undefined) patch.instagramGalleryUrls = instagramGalleryUrls;

  return patch;
}

/**
 * Validates partial or complete admin updates to singleton `store_settings` and `site_content`.
 * Omitted properties are excluded from the normalized patch so partial updates never overwrite existing values with defaults.
 */
export function validateAdminSettingsPayload(
  rawInput: unknown,
): AdminSettingsValidationResult {
  if (!rawInput || typeof rawInput !== "object" || Array.isArray(rawInput)) {
    return {
      ok: false,
      message: "Settings update payload must be an object.",
      fieldErrors: {},
    };
  }

  const obj = rawInput as Record<string, unknown>;
  const hasStoreSettings = hasOwn(obj, "storeSettings");
  const hasSiteContent = hasOwn(obj, "siteContent");

  if (!hasStoreSettings && !hasSiteContent) {
    return {
      ok: false,
      message: "Provide at least storeSettings or siteContent fields to update.",
      fieldErrors: {},
    };
  }

  const fieldErrors: Record<string, string> = {};
  const storeSettingsPatch = hasStoreSettings
    ? validateStoreSettingsSection(obj.storeSettings, fieldErrors)
    : {};
  const siteContentPatch = hasSiteContent
    ? validateSiteContentSection(obj.siteContent, fieldErrors)
    : {};

  const hasStoreSettingsUpdates = Object.keys(storeSettingsPatch).length > 0;
  const hasSiteContentUpdates = Object.keys(siteContentPatch).length > 0;

  if (Object.keys(fieldErrors).length === 0 && !hasStoreSettingsUpdates && !hasSiteContentUpdates) {
    return {
      ok: false,
      message: "At least one updatable setting field must be provided.",
      fieldErrors: {},
    };
  }

  if (Object.keys(fieldErrors).length > 0) {
    const firstError = Object.values(fieldErrors)[0] ?? "Please fix invalid settings fields.";
    return {
      ok: false,
      message: firstError,
      fieldErrors,
    };
  }

  return {
    ok: true,
    data: {
      storeSettingsPatch,
      siteContentPatch,
      hasStoreSettingsUpdates,
      hasSiteContentUpdates,
    },
  };
}
