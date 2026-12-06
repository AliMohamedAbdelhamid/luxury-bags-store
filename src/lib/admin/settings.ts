import "server-only";

import { eq, inArray } from "drizzle-orm";
import type { AppDatabase } from "@/db";
import {
  mediaAssets,
  siteContent,
  storeSettings,
  type SiteContentRecord,
  type StoreSettingsRecord,
  type SupportedLanguage,
} from "@/db/schema";
import type { MediaStorageProvider } from "@/lib/media/storage";
import { deleteMediaAssetIfUnreferenced } from "./media";
import { validateAdminSettingsPayload } from "./settings-validation";

export class AdminSettingsServiceError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly fieldErrors: Record<string, string>;

  constructor(
    code: string,
    message: string,
    statusCode = 400,
    fieldErrors: Record<string, string> = {},
  ) {
    super(message);
    this.name = "AdminSettingsServiceError";
    this.code = code;
    this.statusCode = statusCode;
    this.fieldErrors = fieldErrors;
  }
}

export interface AdminSettingsMediaSummary {
  id: string;
  url: string;
  fileName: string;
  width: number | null;
  height: number | null;
  altEn: string | null;
  altAr: string | null;
}

export interface AdminStoreSettingsView {
  id: string;
  brandNameEn: string;
  brandNameAr: string;
  brandDescriptionEn: string | null;
  brandDescriptionAr: string | null;
  logoMediaId: string | null;
  logoMedia: AdminSettingsMediaSummary | null;
  faviconMediaId: string | null;
  faviconMedia: AdminSettingsMediaSummary | null;
  ogMediaId: string | null;
  ogMedia: AdminSettingsMediaSummary | null;
  whatsappNumber: string | null;
  instagramUrl: string | null;
  tiktokUrl: string | null;
  facebookUrl: string | null;
  contactEmail: string | null;
  contactLocationEn: string | null;
  contactLocationAr: string | null;
  seoTitleEn: string | null;
  seoTitleAr: string | null;
  seoDescriptionEn: string | null;
  seoDescriptionAr: string | null;
  currency: string;
  defaultLanguage: SupportedLanguage;
  supportedLanguages: SupportedLanguage[];
  updatedAt: Date;
}

export interface AdminSiteContentView {
  id: string;
  announcementEn: string | null;
  announcementAr: string | null;
  showAnnouncement: boolean;
  heroTitleEn: string | null;
  heroTitleAr: string | null;
  heroDescriptionEn: string | null;
  heroDescriptionAr: string | null;
  heroCtaTextEn: string | null;
  heroCtaTextAr: string | null;
  heroCtaHref: string | null;
  heroMediaId: string | null;
  heroMedia: AdminSettingsMediaSummary | null;
  showFeaturedCollections: boolean;
  showCategories: boolean;
  showBestSellers: boolean;
  showNewArrivals: boolean;
  showBrandStory: boolean;
  showCraftsmanship: boolean;
  showInstagramGallery: boolean;
  brandStoryTitleEn: string | null;
  brandStoryTitleAr: string | null;
  brandStoryBodyEn: string | null;
  brandStoryBodyAr: string | null;
  craftsmanshipTitleEn: string | null;
  craftsmanshipTitleAr: string | null;
  craftsmanshipBodyEn: string | null;
  craftsmanshipBodyAr: string | null;
  aboutTitleEn: string | null;
  aboutTitleAr: string | null;
  aboutBodyEn: string | null;
  aboutBodyAr: string | null;
  instagramGalleryUrls: string[];
  homeSeoTitleEn: string | null;
  homeSeoTitleAr: string | null;
  homeSeoDescriptionEn: string | null;
  homeSeoDescriptionAr: string | null;
  productsSeoTitleEn: string | null;
  productsSeoTitleAr: string | null;
  productsSeoDescriptionEn: string | null;
  productsSeoDescriptionAr: string | null;
  collectionsSeoTitleEn: string | null;
  collectionsSeoTitleAr: string | null;
  collectionsSeoDescriptionEn: string | null;
  collectionsSeoDescriptionAr: string | null;
  aboutSeoTitleEn: string | null;
  aboutSeoTitleAr: string | null;
  aboutSeoDescriptionEn: string | null;
  aboutSeoDescriptionAr: string | null;
  contactSeoTitleEn: string | null;
  contactSeoTitleAr: string | null;
  contactSeoDescriptionEn: string | null;
  contactSeoDescriptionAr: string | null;
  updatedAt: Date;
}

export interface AdminSettingsBundle {
  storeSettings: AdminStoreSettingsView;
  siteContent: AdminSiteContentView;
}

const SINGLETON_ID = "default";

const STORE_SETTINGS_FALLBACK_DEFAULTS: Omit<StoreSettingsRecord, "updatedAt"> = {
  id: SINGLETON_ID,
  brandNameEn: "Placeholder Brand",
  brandNameAr: "اسم العلامة التجريبي",
  brandDescriptionEn: null,
  brandDescriptionAr: null,
  logoMediaId: null,
  faviconMediaId: null,
  ogMediaId: null,
  whatsappNumber: null,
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

const SITE_CONTENT_FALLBACK_DEFAULTS: Omit<SiteContentRecord, "updatedAt"> = {
  id: SINGLETON_ID,
  announcementEn: null,
  announcementAr: null,
  showAnnouncement: true,
  heroTitleEn: null,
  heroTitleAr: null,
  heroDescriptionEn: null,
  heroDescriptionAr: null,
  heroCtaTextEn: null,
  heroCtaTextAr: null,
  heroCtaHref: null,
  heroMediaId: null,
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

/**
 * Reads the singleton `store_settings` and `site_content` records with safe fallbacks
 * and hydrated global media asset metadata (`logoMedia`, `faviconMedia`, `ogMedia`, `heroMedia`).
 */
export async function queryAdminSettingsBundle(
  db: AppDatabase,
): Promise<AdminSettingsBundle> {
  const [settingsRow, siteRow] = await Promise.all([
    db.select().from(storeSettings).where(eq(storeSettings.id, SINGLETON_ID)).get(),
    db.select().from(siteContent).where(eq(siteContent.id, SINGLETON_ID)).get(),
  ]);

  const effectiveSettings: StoreSettingsRecord = settingsRow ?? {
    ...STORE_SETTINGS_FALLBACK_DEFAULTS,
    updatedAt: new Date(0),
  };
  const effectiveSite: SiteContentRecord = siteRow ?? {
    ...SITE_CONTENT_FALLBACK_DEFAULTS,
    updatedAt: new Date(0),
  };

  const mediaIds = Array.from(
    new Set(
      [
        effectiveSettings.logoMediaId,
        effectiveSettings.faviconMediaId,
        effectiveSettings.ogMediaId,
        effectiveSite.heroMediaId,
      ].filter((id): id is string => Boolean(id)),
    ),
  );

  const mediaRows =
    mediaIds.length > 0
      ? await db
          .select({
            id: mediaAssets.id,
            url: mediaAssets.url,
            fileName: mediaAssets.fileName,
            width: mediaAssets.width,
            height: mediaAssets.height,
            altEn: mediaAssets.altEn,
            altAr: mediaAssets.altAr,
          })
          .from(mediaAssets)
          .where(inArray(mediaAssets.id, mediaIds))
          .all()
      : [];

  const mediaMap = new Map<string, AdminSettingsMediaSummary>(
    mediaRows.map((m) => [m.id, m]),
  );

  return {
    storeSettings: {
      ...effectiveSettings,
      supportedLanguages:
        Array.isArray(effectiveSettings.supportedLanguages) &&
        effectiveSettings.supportedLanguages.length > 0
          ? effectiveSettings.supportedLanguages
          : ["en", "ar"],
      logoMedia: effectiveSettings.logoMediaId
        ? (mediaMap.get(effectiveSettings.logoMediaId) ?? null)
        : null,
      faviconMedia: effectiveSettings.faviconMediaId
        ? (mediaMap.get(effectiveSettings.faviconMediaId) ?? null)
        : null,
      ogMedia: effectiveSettings.ogMediaId
        ? (mediaMap.get(effectiveSettings.ogMediaId) ?? null)
        : null,
    },
    siteContent: {
      ...effectiveSite,
      instagramGalleryUrls: Array.isArray(effectiveSite.instagramGalleryUrls)
        ? effectiveSite.instagramGalleryUrls
        : [],
      heroMedia: effectiveSite.heroMediaId
        ? (mediaMap.get(effectiveSite.heroMediaId) ?? null)
        : null,
    },
  };
}

/**
 * Validates and applies partial or full singleton updates to `store_settings` and `site_content`.
 * - Preserves omitted fields on existing rows (never overwrites with defaults on partial updates).
 * - Verifies all referenced media asset IDs exist in D1 before assigning.
 * - Cleans up detached global media assets safely via `deleteMediaAssetIfUnreferenced`.
 */
export async function updateAdminSettingsBundle(
  db: AppDatabase,
  rawInput: unknown,
  storage?: MediaStorageProvider | null,
): Promise<AdminSettingsBundle> {
  const validated = validateAdminSettingsPayload(rawInput);
  if (!validated.ok) {
    throw new AdminSettingsServiceError(
      "VALIDATION_ERROR",
      validated.message,
      400,
      validated.fieldErrors,
    );
  }

  const {
    storeSettingsPatch,
    siteContentPatch,
    hasStoreSettingsUpdates,
    hasSiteContentUpdates,
  } = validated.data;

  // Verify all requested media IDs exist before writing anything to D1.
  const mediaChecks: Array<{ fieldErrorKey: string; mediaId: string; label: string }> = [];
  if (storeSettingsPatch.logoMediaId) {
    mediaChecks.push({
      fieldErrorKey: "storeSettings.logoMediaId",
      mediaId: storeSettingsPatch.logoMediaId,
      label: "Store logo media asset",
    });
  }
  if (storeSettingsPatch.faviconMediaId) {
    mediaChecks.push({
      fieldErrorKey: "storeSettings.faviconMediaId",
      mediaId: storeSettingsPatch.faviconMediaId,
      label: "Favicon media asset",
    });
  }
  if (storeSettingsPatch.ogMediaId) {
    mediaChecks.push({
      fieldErrorKey: "storeSettings.ogMediaId",
      mediaId: storeSettingsPatch.ogMediaId,
      label: "OpenGraph image media asset",
    });
  }
  if (siteContentPatch.heroMediaId) {
    mediaChecks.push({
      fieldErrorKey: "siteContent.heroMediaId",
      mediaId: siteContentPatch.heroMediaId,
      label: "Homepage hero media asset",
    });
  }

  if (mediaChecks.length > 0) {
    const requestedIds = Array.from(new Set(mediaChecks.map((item) => item.mediaId)));
    const existingMediaRows = await db
      .select({ id: mediaAssets.id })
      .from(mediaAssets)
      .where(inArray(mediaAssets.id, requestedIds))
      .all();
    const existingSet = new Set(existingMediaRows.map((row) => row.id));

    const missingErrors: Record<string, string> = {};
    for (const check of mediaChecks) {
      if (!existingSet.has(check.mediaId)) {
        missingErrors[check.fieldErrorKey] = `${check.label} does not exist in Media Library.`;
      }
    }

    if (Object.keys(missingErrors).length > 0) {
      const firstErr = Object.values(missingErrors)[0] ?? "Referenced media asset was not found.";
      throw new AdminSettingsServiceError(
        "VALIDATION_ERROR",
        firstErr,
        400,
        missingErrors,
      );
    }
  }

  const [existingSettings, existingSite] = await Promise.all([
    db.select().from(storeSettings).where(eq(storeSettings.id, SINGLETON_ID)).get(),
    db.select().from(siteContent).where(eq(siteContent.id, SINGLETON_ID)).get(),
  ]);

  const previousMediaIds: string[] = [];
  const retainedMediaIds = new Set<string>();
  const now = new Date();

  if (hasStoreSettingsUpdates) {
    if (existingSettings) {
      if (existingSettings.logoMediaId) previousMediaIds.push(existingSettings.logoMediaId);
      if (existingSettings.faviconMediaId) previousMediaIds.push(existingSettings.faviconMediaId);
      if (existingSettings.ogMediaId) previousMediaIds.push(existingSettings.ogMediaId);

      await db
        .update(storeSettings)
        .set({
          ...storeSettingsPatch,
          updatedAt: now,
        })
        .where(eq(storeSettings.id, SINGLETON_ID))
        .run();
    } else {
      await db
        .insert(storeSettings)
        .values({
          ...STORE_SETTINGS_FALLBACK_DEFAULTS,
          ...storeSettingsPatch,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: storeSettings.id,
          set: {
            ...storeSettingsPatch,
            updatedAt: now,
          },
        })
        .run();
    }
  }

  if (hasSiteContentUpdates) {
    if (existingSite) {
      if (existingSite.heroMediaId) previousMediaIds.push(existingSite.heroMediaId);

      await db
        .update(siteContent)
        .set({
          ...siteContentPatch,
          updatedAt: now,
        })
        .where(eq(siteContent.id, SINGLETON_ID))
        .run();
    } else {
      await db
        .insert(siteContent)
        .values({
          ...SITE_CONTENT_FALLBACK_DEFAULTS,
          ...siteContentPatch,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: siteContent.id,
          set: {
            ...siteContentPatch,
            updatedAt: now,
          },
        })
        .run();
    }
  }

  // Reload updated singleton rows cleanly before pruning detached global media.
  const reloaded = await queryAdminSettingsBundle(db);
  if (reloaded.storeSettings.logoMediaId) retainedMediaIds.add(reloaded.storeSettings.logoMediaId);
  if (reloaded.storeSettings.faviconMediaId) {
    retainedMediaIds.add(reloaded.storeSettings.faviconMediaId);
  }
  if (reloaded.storeSettings.ogMediaId) retainedMediaIds.add(reloaded.storeSettings.ogMediaId);
  if (reloaded.siteContent.heroMediaId) retainedMediaIds.add(reloaded.siteContent.heroMediaId);

  for (const prevId of new Set(previousMediaIds)) {
    if (!retainedMediaIds.has(prevId)) {
      await deleteMediaAssetIfUnreferenced(db, prevId, storage);
    }
  }

  return reloaded;
}
