import { sql } from "drizzle-orm";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { mediaAssets } from "./catalog";

const timestampMsNow = sql`(cast(unixepoch('subsecond') * 1000 as integer))`;

export const SUPPORTED_LANGUAGES = ["en", "ar"] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

/**
 * Singleton store configuration managed through the admin dashboard.
 * Placeholder defaults avoid hardcoding real business handles or contacts.
 */
export const storeSettings = sqliteTable("store_settings", {
  id: text("id").primaryKey().default("default"),
  brandNameEn: text("brand_name_en").notNull().default("Placeholder Brand"),
  brandNameAr: text("brand_name_ar").notNull().default("اسم العلامة التجريبي"),
  brandDescriptionEn: text("brand_description_en"),
  brandDescriptionAr: text("brand_description_ar"),
  logoMediaId: text("logo_media_id").references(() => mediaAssets.id, {
    onDelete: "set null",
  }),
  faviconMediaId: text("favicon_media_id").references(() => mediaAssets.id, {
    onDelete: "set null",
  }),
  ogMediaId: text("og_media_id").references(() => mediaAssets.id, {
    onDelete: "set null",
  }),
  whatsappNumber: text("whatsapp_number"),
  instagramUrl: text("instagram_url"),
  tiktokUrl: text("tiktok_url"),
  facebookUrl: text("facebook_url"),
  contactEmail: text("contact_email"),
  contactLocationEn: text("contact_location_en"),
  contactLocationAr: text("contact_location_ar"),
  seoTitleEn: text("seo_title_en"),
  seoTitleAr: text("seo_title_ar"),
  seoDescriptionEn: text("seo_description_en"),
  seoDescriptionAr: text("seo_description_ar"),
  currency: text("currency").notNull().default("EGP"),
  defaultLanguage: text("default_language", { enum: SUPPORTED_LANGUAGES })
    .notNull()
    .default("en"),
  supportedLanguages: text("supported_languages", { mode: "json" })
    .$type<SupportedLanguage[]>()
    .notNull()
    .default(["en", "ar"]),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .default(timestampMsNow)
    .$onUpdate(() => new Date()),
});

/**
 * Singleton structured editorial content for homepage, About page sections, visibility flags, and static page SEO.
 */
export const siteContent = sqliteTable("site_content", {
  id: text("id").primaryKey().default("default"),
  announcementEn: text("announcement_en"),
  announcementAr: text("announcement_ar"),
  showAnnouncement: integer("show_announcement", { mode: "boolean" })
    .notNull()
    .default(true),
  heroTitleEn: text("hero_title_en"),
  heroTitleAr: text("hero_title_ar"),
  heroDescriptionEn: text("hero_description_en"),
  heroDescriptionAr: text("hero_description_ar"),
  heroCtaTextEn: text("hero_cta_text_en"),
  heroCtaTextAr: text("hero_cta_text_ar"),
  heroCtaHref: text("hero_cta_href"),
  heroMediaId: text("hero_media_id").references(() => mediaAssets.id, {
    onDelete: "set null",
  }),
  showFeaturedCollections: integer("show_featured_collections", { mode: "boolean" })
    .notNull()
    .default(true),
  showCategories: integer("show_categories", { mode: "boolean" })
    .notNull()
    .default(true),
  showBestSellers: integer("show_best_sellers", { mode: "boolean" })
    .notNull()
    .default(true),
  showNewArrivals: integer("show_new_arrivals", { mode: "boolean" })
    .notNull()
    .default(true),
  showBrandStory: integer("show_brand_story", { mode: "boolean" })
    .notNull()
    .default(true),
  showCraftsmanship: integer("show_craftsmanship", { mode: "boolean" })
    .notNull()
    .default(true),
  showInstagramGallery: integer("show_instagram_gallery", { mode: "boolean" })
    .notNull()
    .default(true),
  brandStoryTitleEn: text("brand_story_title_en"),
  brandStoryTitleAr: text("brand_story_title_ar"),
  brandStoryBodyEn: text("brand_story_body_en"),
  brandStoryBodyAr: text("brand_story_body_ar"),
  craftsmanshipTitleEn: text("craftsmanship_title_en"),
  craftsmanshipTitleAr: text("craftsmanship_title_ar"),
  craftsmanshipBodyEn: text("craftsmanship_body_en"),
  craftsmanshipBodyAr: text("craftsmanship_body_ar"),
  aboutTitleEn: text("about_title_en"),
  aboutTitleAr: text("about_title_ar"),
  aboutBodyEn: text("about_body_en"),
  aboutBodyAr: text("about_body_ar"),
  instagramGalleryUrls: text("instagram_gallery_urls", { mode: "json" })
    .$type<string[]>()
    .notNull()
    .default([]),
  homeSeoTitleEn: text("home_seo_title_en"),
  homeSeoTitleAr: text("home_seo_title_ar"),
  homeSeoDescriptionEn: text("home_seo_description_en"),
  homeSeoDescriptionAr: text("home_seo_description_ar"),
  productsSeoTitleEn: text("products_seo_title_en"),
  productsSeoTitleAr: text("products_seo_title_ar"),
  productsSeoDescriptionEn: text("products_seo_description_en"),
  productsSeoDescriptionAr: text("products_seo_description_ar"),
  collectionsSeoTitleEn: text("collections_seo_title_en"),
  collectionsSeoTitleAr: text("collections_seo_title_ar"),
  collectionsSeoDescriptionEn: text("collections_seo_description_en"),
  collectionsSeoDescriptionAr: text("collections_seo_description_ar"),
  aboutSeoTitleEn: text("about_seo_title_en"),
  aboutSeoTitleAr: text("about_seo_title_ar"),
  aboutSeoDescriptionEn: text("about_seo_description_en"),
  aboutSeoDescriptionAr: text("about_seo_description_ar"),
  contactSeoTitleEn: text("contact_seo_title_en"),
  contactSeoTitleAr: text("contact_seo_title_ar"),
  contactSeoDescriptionEn: text("contact_seo_description_en"),
  contactSeoDescriptionAr: text("contact_seo_description_ar"),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .default(timestampMsNow)
    .$onUpdate(() => new Date()),
});

export type StoreSettingsRecord = typeof storeSettings.$inferSelect;
export type SiteContentRecord = typeof siteContent.$inferSelect;
