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
  logoMediaId: text("logo_media_id").references(() => mediaAssets.id, {
    onDelete: "set null",
  }),
  whatsappNumber: text("whatsapp_number"),
  instagramUrl: text("instagram_url"),
  contactEmail: text("contact_email"),
  contactLocationEn: text("contact_location_en"),
  contactLocationAr: text("contact_location_ar"),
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
 * Singleton structured editorial content for homepage and About page sections.
 */
export const siteContent = sqliteTable("site_content", {
  id: text("id").primaryKey().default("default"),
  announcementEn: text("announcement_en"),
  announcementAr: text("announcement_ar"),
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
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .default(timestampMsNow)
    .$onUpdate(() => new Date()),
});

export type StoreSettingsRecord = typeof storeSettings.$inferSelect;
export type SiteContentRecord = typeof siteContent.$inferSelect;
