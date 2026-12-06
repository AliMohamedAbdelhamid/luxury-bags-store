"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { SupportedLanguage } from "@/db/schema/site";
import type { AdminSettingsBundle, AdminSettingsMediaSummary } from "@/lib/admin/settings";
import { validateAdminSettingsPayload } from "@/lib/admin/settings-validation";
import type { AdminMediaUploadFolder } from "@/lib/media/storage";
import { AdminMediaPickerModal } from "./AdminMediaPickerModal";

type SettingsTabId = "identity" | "homepage" | "branding" | "seo" | "preferences";

type PickerTarget =
  | { kind: "slot"; slot: "logo" | "favicon" | "og" | "hero"; folder: AdminMediaUploadFolder; title: string }
  | { kind: "instagram"; folder: "library"; title: string };

interface SettingsFormState {
  brandNameEn: string;
  brandNameAr: string;
  brandDescriptionEn: string;
  brandDescriptionAr: string;
  logoMedia: AdminSettingsMediaSummary | null;
  faviconMedia: AdminSettingsMediaSummary | null;
  ogMedia: AdminSettingsMediaSummary | null;
  whatsappNumber: string;
  instagramUrl: string;
  tiktokUrl: string;
  facebookUrl: string;
  contactEmail: string;
  contactLocationEn: string;
  contactLocationAr: string;
  seoTitleEn: string;
  seoTitleAr: string;
  seoDescriptionEn: string;
  seoDescriptionAr: string;
  currency: string;
  defaultLanguage: SupportedLanguage;
  supportedLanguages: SupportedLanguage[];
  announcementEn: string;
  announcementAr: string;
  showAnnouncement: boolean;
  heroTitleEn: string;
  heroTitleAr: string;
  heroDescriptionEn: string;
  heroDescriptionAr: string;
  heroCtaTextEn: string;
  heroCtaTextAr: string;
  heroCtaHref: string;
  heroMedia: AdminSettingsMediaSummary | null;
  showFeaturedCollections: boolean;
  showCategories: boolean;
  showBestSellers: boolean;
  showNewArrivals: boolean;
  showBrandStory: boolean;
  showCraftsmanship: boolean;
  showInstagramGallery: boolean;
  brandStoryTitleEn: string;
  brandStoryTitleAr: string;
  brandStoryBodyEn: string;
  brandStoryBodyAr: string;
  craftsmanshipTitleEn: string;
  craftsmanshipTitleAr: string;
  craftsmanshipBodyEn: string;
  craftsmanshipBodyAr: string;
  aboutTitleEn: string;
  aboutTitleAr: string;
  aboutBodyEn: string;
  aboutBodyAr: string;
  instagramGalleryUrls: string[];
  homeSeoTitleEn: string;
  homeSeoTitleAr: string;
  homeSeoDescriptionEn: string;
  homeSeoDescriptionAr: string;
  productsSeoTitleEn: string;
  productsSeoTitleAr: string;
  productsSeoDescriptionEn: string;
  productsSeoDescriptionAr: string;
  collectionsSeoTitleEn: string;
  collectionsSeoTitleAr: string;
  collectionsSeoDescriptionEn: string;
  collectionsSeoDescriptionAr: string;
  aboutSeoTitleEn: string;
  aboutSeoTitleAr: string;
  aboutSeoDescriptionEn: string;
  aboutSeoDescriptionAr: string;
  contactSeoTitleEn: string;
  contactSeoTitleAr: string;
  contactSeoDescriptionEn: string;
  contactSeoDescriptionAr: string;
}

const SETTINGS_TABS: Array<{ id: SettingsTabId; label: string }> = [
  { id: "identity", label: "Identity & Contact" },
  { id: "homepage", label: "Homepage & Editorial" },
  { id: "branding", label: "Branding & Media" },
  { id: "seo", label: "SEO & Metadata" },
  { id: "preferences", label: "Language & Preferences" },
];

const VISIBILITY_FLAG_OPTIONS: Array<{
  key:
    | "showAnnouncement"
    | "showFeaturedCollections"
    | "showCategories"
    | "showBestSellers"
    | "showNewArrivals"
    | "showBrandStory"
    | "showCraftsmanship"
    | "showInstagramGallery";
  title: string;
  note: string;
}> = [
  {
    key: "showAnnouncement",
    title: "Top Announcement Bar",
    note: "Shows above the storefront header when announcement text is set.",
  },
  {
    key: "showFeaturedCollections",
    title: "Featured Collections",
    note: "Shown when visible collections exist on the catalog.",
  },
  {
    key: "showCategories",
    title: "Shop by Category",
    note: "Derived automatically from published product categories.",
  },
  {
    key: "showBestSellers",
    title: "Best Sellers",
    note: "Displays products flagged as best sellers or featured pieces.",
  },
  {
    key: "showNewArrivals",
    title: "New Arrivals",
    note: "Displays newly launched handbags.",
  },
  {
    key: "showBrandStory",
    title: "Brand Story Panel",
    note: "Editorial house story block paired with /about.",
  },
  {
    key: "showCraftsmanship",
    title: "Craftsmanship Panel",
    note: "Editorial craft & materials block paired with /contact.",
  },
  {
    key: "showInstagramGallery",
    title: "Instagram Gallery",
    note: "Lookbook strip showing up to 4 configured gallery photos.",
  },
];

const PAGE_SEO_GROUPS: Array<{
  id: string;
  label: string;
  routeHint: string;
  titleEnKey: keyof SettingsFormState;
  titleArKey: keyof SettingsFormState;
  descEnKey: keyof SettingsFormState;
  descArKey: keyof SettingsFormState;
  apiPrefix: string;
}> = [
  {
    id: "home",
    label: "Home Page",
    routeHint: "/ and /ar",
    titleEnKey: "homeSeoTitleEn",
    titleArKey: "homeSeoTitleAr",
    descEnKey: "homeSeoDescriptionEn",
    descArKey: "homeSeoDescriptionAr",
    apiPrefix: "homeSeo",
  },
  {
    id: "products",
    label: "Products Catalog Page",
    routeHint: "/products and /ar/products",
    titleEnKey: "productsSeoTitleEn",
    titleArKey: "productsSeoTitleAr",
    descEnKey: "productsSeoDescriptionEn",
    descArKey: "productsSeoDescriptionAr",
    apiPrefix: "productsSeo",
  },
  {
    id: "collections",
    label: "Collections Directory Page",
    routeHint: "/collections and /ar/collections",
    titleEnKey: "collectionsSeoTitleEn",
    titleArKey: "collectionsSeoTitleAr",
    descEnKey: "collectionsSeoDescriptionEn",
    descArKey: "collectionsSeoDescriptionAr",
    apiPrefix: "collectionsSeo",
  },
  {
    id: "about",
    label: "About Page",
    routeHint: "/about and /ar/about",
    titleEnKey: "aboutSeoTitleEn",
    titleArKey: "aboutSeoTitleAr",
    descEnKey: "aboutSeoDescriptionEn",
    descArKey: "aboutSeoDescriptionAr",
    apiPrefix: "aboutSeo",
  },
  {
    id: "contact",
    label: "Contact Page",
    routeHint: "/contact and /ar/contact",
    titleEnKey: "contactSeoTitleEn",
    titleArKey: "contactSeoTitleAr",
    descEnKey: "contactSeoDescriptionEn",
    descArKey: "contactSeoDescriptionAr",
    apiPrefix: "contactSeo",
  },
];

const CURRENCY_PRESETS = ["EGP", "USD", "AED", "SAR", "EUR", "GBP"];

function bundleToFormState(bundle: AdminSettingsBundle): SettingsFormState {
  const s = bundle.storeSettings;
  const c = bundle.siteContent;
  return {
    brandNameEn: s.brandNameEn ?? "",
    brandNameAr: s.brandNameAr ?? "",
    brandDescriptionEn: s.brandDescriptionEn ?? "",
    brandDescriptionAr: s.brandDescriptionAr ?? "",
    logoMedia: s.logoMedia ?? null,
    faviconMedia: s.faviconMedia ?? null,
    ogMedia: s.ogMedia ?? null,
    whatsappNumber: s.whatsappNumber ?? "",
    instagramUrl: s.instagramUrl ?? "",
    tiktokUrl: s.tiktokUrl ?? "",
    facebookUrl: s.facebookUrl ?? "",
    contactEmail: s.contactEmail ?? "",
    contactLocationEn: s.contactLocationEn ?? "",
    contactLocationAr: s.contactLocationAr ?? "",
    seoTitleEn: s.seoTitleEn ?? "",
    seoTitleAr: s.seoTitleAr ?? "",
    seoDescriptionEn: s.seoDescriptionEn ?? "",
    seoDescriptionAr: s.seoDescriptionAr ?? "",
    currency: s.currency ?? "EGP",
    defaultLanguage: s.defaultLanguage ?? "en",
    supportedLanguages:
      Array.isArray(s.supportedLanguages) && s.supportedLanguages.length > 0
        ? s.supportedLanguages
        : ["en", "ar"],
    announcementEn: c.announcementEn ?? "",
    announcementAr: c.announcementAr ?? "",
    showAnnouncement: c.showAnnouncement ?? true,
    heroTitleEn: c.heroTitleEn ?? "",
    heroTitleAr: c.heroTitleAr ?? "",
    heroDescriptionEn: c.heroDescriptionEn ?? "",
    heroDescriptionAr: c.heroDescriptionAr ?? "",
    heroCtaTextEn: c.heroCtaTextEn ?? "",
    heroCtaTextAr: c.heroCtaTextAr ?? "",
    heroCtaHref: c.heroCtaHref ?? "",
    heroMedia: c.heroMedia ?? null,
    showFeaturedCollections: c.showFeaturedCollections ?? true,
    showCategories: c.showCategories ?? true,
    showBestSellers: c.showBestSellers ?? true,
    showNewArrivals: c.showNewArrivals ?? true,
    showBrandStory: c.showBrandStory ?? true,
    showCraftsmanship: c.showCraftsmanship ?? true,
    showInstagramGallery: c.showInstagramGallery ?? true,
    brandStoryTitleEn: c.brandStoryTitleEn ?? "",
    brandStoryTitleAr: c.brandStoryTitleAr ?? "",
    brandStoryBodyEn: c.brandStoryBodyEn ?? "",
    brandStoryBodyAr: c.brandStoryBodyAr ?? "",
    craftsmanshipTitleEn: c.craftsmanshipTitleEn ?? "",
    craftsmanshipTitleAr: c.craftsmanshipTitleAr ?? "",
    craftsmanshipBodyEn: c.craftsmanshipBodyEn ?? "",
    craftsmanshipBodyAr: c.craftsmanshipBodyAr ?? "",
    aboutTitleEn: c.aboutTitleEn ?? "",
    aboutTitleAr: c.aboutTitleAr ?? "",
    aboutBodyEn: c.aboutBodyEn ?? "",
    aboutBodyAr: c.aboutBodyAr ?? "",
    instagramGalleryUrls: Array.isArray(c.instagramGalleryUrls) ? c.instagramGalleryUrls : [],
    homeSeoTitleEn: c.homeSeoTitleEn ?? "",
    homeSeoTitleAr: c.homeSeoTitleAr ?? "",
    homeSeoDescriptionEn: c.homeSeoDescriptionEn ?? "",
    homeSeoDescriptionAr: c.homeSeoDescriptionAr ?? "",
    productsSeoTitleEn: c.productsSeoTitleEn ?? "",
    productsSeoTitleAr: c.productsSeoTitleAr ?? "",
    productsSeoDescriptionEn: c.productsSeoDescriptionEn ?? "",
    productsSeoDescriptionAr: c.productsSeoDescriptionAr ?? "",
    collectionsSeoTitleEn: c.collectionsSeoTitleEn ?? "",
    collectionsSeoTitleAr: c.collectionsSeoTitleAr ?? "",
    collectionsSeoDescriptionEn: c.collectionsSeoDescriptionEn ?? "",
    collectionsSeoDescriptionAr: c.collectionsSeoDescriptionAr ?? "",
    aboutSeoTitleEn: c.aboutSeoTitleEn ?? "",
    aboutSeoTitleAr: c.aboutSeoTitleAr ?? "",
    aboutSeoDescriptionEn: c.aboutSeoDescriptionEn ?? "",
    aboutSeoDescriptionAr: c.aboutSeoDescriptionAr ?? "",
    contactSeoTitleEn: c.contactSeoTitleEn ?? "",
    contactSeoTitleAr: c.contactSeoTitleAr ?? "",
    contactSeoDescriptionEn: c.contactSeoDescriptionEn ?? "",
    contactSeoDescriptionAr: c.contactSeoDescriptionAr ?? "",
  };
}

function formStateToPayload(form: SettingsFormState) {
  return {
    storeSettings: {
      brandNameEn: form.brandNameEn,
      brandNameAr: form.brandNameAr,
      brandDescriptionEn: form.brandDescriptionEn,
      brandDescriptionAr: form.brandDescriptionAr,
      logoMediaId: form.logoMedia?.id ?? null,
      faviconMediaId: form.faviconMedia?.id ?? null,
      ogMediaId: form.ogMedia?.id ?? null,
      whatsappNumber: form.whatsappNumber,
      instagramUrl: form.instagramUrl,
      tiktokUrl: form.tiktokUrl,
      facebookUrl: form.facebookUrl,
      contactEmail: form.contactEmail,
      contactLocationEn: form.contactLocationEn,
      contactLocationAr: form.contactLocationAr,
      seoTitleEn: form.seoTitleEn,
      seoTitleAr: form.seoTitleAr,
      seoDescriptionEn: form.seoDescriptionEn,
      seoDescriptionAr: form.seoDescriptionAr,
      currency: form.currency,
      defaultLanguage: form.defaultLanguage,
      supportedLanguages: form.supportedLanguages,
    },
    siteContent: {
      announcementEn: form.announcementEn,
      announcementAr: form.announcementAr,
      showAnnouncement: form.showAnnouncement,
      heroTitleEn: form.heroTitleEn,
      heroTitleAr: form.heroTitleAr,
      heroDescriptionEn: form.heroDescriptionEn,
      heroDescriptionAr: form.heroDescriptionAr,
      heroCtaTextEn: form.heroCtaTextEn,
      heroCtaTextAr: form.heroCtaTextAr,
      heroCtaHref: form.heroCtaHref,
      heroMediaId: form.heroMedia?.id ?? null,
      showFeaturedCollections: form.showFeaturedCollections,
      showCategories: form.showCategories,
      showBestSellers: form.showBestSellers,
      showNewArrivals: form.showNewArrivals,
      showBrandStory: form.showBrandStory,
      showCraftsmanship: form.showCraftsmanship,
      showInstagramGallery: form.showInstagramGallery,
      brandStoryTitleEn: form.brandStoryTitleEn,
      brandStoryTitleAr: form.brandStoryTitleAr,
      brandStoryBodyEn: form.brandStoryBodyEn,
      brandStoryBodyAr: form.brandStoryBodyAr,
      craftsmanshipTitleEn: form.craftsmanshipTitleEn,
      craftsmanshipTitleAr: form.craftsmanshipTitleAr,
      craftsmanshipBodyEn: form.craftsmanshipBodyEn,
      craftsmanshipBodyAr: form.craftsmanshipBodyAr,
      aboutTitleEn: form.aboutTitleEn,
      aboutTitleAr: form.aboutTitleAr,
      aboutBodyEn: form.aboutBodyEn,
      aboutBodyAr: form.aboutBodyAr,
      instagramGalleryUrls: form.instagramGalleryUrls,
      homeSeoTitleEn: form.homeSeoTitleEn,
      homeSeoTitleAr: form.homeSeoTitleAr,
      homeSeoDescriptionEn: form.homeSeoDescriptionEn,
      homeSeoDescriptionAr: form.homeSeoDescriptionAr,
      productsSeoTitleEn: form.productsSeoTitleEn,
      productsSeoTitleAr: form.productsSeoTitleAr,
      productsSeoDescriptionEn: form.productsSeoDescriptionEn,
      productsSeoDescriptionAr: form.productsSeoDescriptionAr,
      collectionsSeoTitleEn: form.collectionsSeoTitleEn,
      collectionsSeoTitleAr: form.collectionsSeoTitleAr,
      collectionsSeoDescriptionEn: form.collectionsSeoDescriptionEn,
      collectionsSeoDescriptionAr: form.collectionsSeoDescriptionAr,
      aboutSeoTitleEn: form.aboutSeoTitleEn,
      aboutSeoTitleAr: form.aboutSeoTitleAr,
      aboutSeoDescriptionEn: form.aboutSeoDescriptionEn,
      aboutSeoDescriptionAr: form.aboutSeoDescriptionAr,
      contactSeoTitleEn: form.contactSeoTitleEn,
      contactSeoTitleAr: form.contactSeoTitleAr,
      contactSeoDescriptionEn: form.contactSeoDescriptionEn,
      contactSeoDescriptionAr: form.contactSeoDescriptionAr,
    },
  };
}

function getTabForErrorKey(key: string): SettingsTabId {
  if (
    key.startsWith("storeSettings.logo") ||
    key.startsWith("storeSettings.favicon") ||
    key.startsWith("storeSettings.og")
  ) {
    return "branding";
  }
  if (
    key.startsWith("storeSettings.seo") ||
    key.includes("Seo")
  ) {
    return "seo";
  }
  if (
    key.startsWith("storeSettings.defaultLanguage") ||
    key.startsWith("storeSettings.supportedLanguages")
  ) {
    return "preferences";
  }
  if (key.startsWith("siteContent.")) {
    return "homepage";
  }
  return "identity";
}

function formatUtcTimestamp(value: Date | string): string {
  try {
    const dt = value instanceof Date ? value : new Date(value);
    if (dt.getTime() <= 0) return "Not saved in D1 yet (using safe defaults)";
    return new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "UTC",
    }).format(dt) + " UTC";
  } catch {
    return "";
  }
}

interface MediaSlotCardProps {
  label: string;
  hint: string;
  media: AdminSettingsMediaSummary | null;
  error?: string;
  aspect?: "wide" | "square";
  onOpenPicker: () => void;
  onClear: () => void;
}

function MediaSlotCard({
  label,
  hint,
  media,
  error,
  aspect = "square",
  onOpenPicker,
  onClear,
}: MediaSlotCardProps) {
  return (
    <div className="admin-media-slot">
      <div className="admin-media-slot-head">
        <div>
          <strong style={{ fontSize: "0.94rem" }}>{label}</strong>
          <p className="admin-panel-note">{hint}</p>
        </div>
        <div className="admin-row-actions">
          <button
            type="button"
            className="admin-btn-secondary"
            onClick={onOpenPicker}
          >
            {media ? "Replace Image" : "Select / Upload"}
          </button>
          {media ? (
            <button
              type="button"
              className="admin-btn-secondary"
              onClick={onClear}
            >
              Remove
            </button>
          ) : null}
        </div>
      </div>

      {media ? (
        <div className="admin-media-slot-preview" data-aspect={aspect}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={media.url} alt={media.altEn || media.fileName} />
          <div className="admin-media-slot-meta">
            <span style={{ fontWeight: 500, wordBreak: "break-word" }}>
              {media.fileName}
            </span>
            {media.width && media.height ? (
              <span style={{ color: "var(--taupe)", fontSize: "0.78rem" }}>
                {media.width} × {media.height}
              </span>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="admin-empty-box" style={{ padding: "0.9rem" }}>
          No image currently assigned. Existing asset cleanup or deletion is managed in{" "}
          <Link href="/admin/media" style={{ textDecoration: "underline" }}>
            Media Library
          </Link>
          .
        </div>
      )}

      {error ? <p className="admin-field-error">{error}</p> : null}
    </div>
  );
}

export function AdminSettingsClient({
  initialBundle,
}: {
  initialBundle: AdminSettingsBundle;
}) {
  const [activeTab, setActiveTab] = useState<SettingsTabId>("identity");
  const [savedBundle, setSavedBundle] = useState<AdminSettingsBundle>(initialBundle);
  const [form, setForm] = useState<SettingsFormState>(() =>
    bundleToFormState(initialBundle),
  );
  const [saving, setSaving] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);
  const [pickerTarget, setPickerTarget] = useState<PickerTarget | null>(null);
  const [newInstaUrlInput, setNewInstaUrlInput] = useState("");
  const [instaUrlError, setInstaUrlError] = useState<string | null>(null);

  const savedSnapshot = useMemo(
    () => JSON.stringify(bundleToFormState(savedBundle)),
    [savedBundle],
  );
  const currentSnapshot = useMemo(() => JSON.stringify(form), [form]);
  const isDirty = currentSnapshot !== savedSnapshot;

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  const errorTabs = useMemo(() => {
    const set = new Set<SettingsTabId>();
    for (const key of Object.keys(fieldErrors)) {
      set.add(getTabForErrorKey(key));
    }
    return set;
  }, [fieldErrors]);

  const updateField = <K extends keyof SettingsFormState>(
    key: K,
    value: SettingsFormState[K],
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async (event?: FormEvent) => {
    event?.preventDefault();
    setFeedback(null);

    const payload = formStateToPayload(form);
    const clientCheck = validateAdminSettingsPayload(payload);
    if (!clientCheck.ok) {
      setFieldErrors(clientCheck.fieldErrors);
      setFeedback({
        tone: "error",
        message: clientCheck.message,
      });
      const firstKey = Object.keys(clientCheck.fieldErrors)[0];
      if (firstKey) {
        setActiveTab(getTabForErrorKey(firstKey));
      }
      return;
    }

    setFieldErrors({});
    setSaving(true);

    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const body = (await res.json().catch(() => null)) as
        | (AdminSettingsBundle & {
            error?: string;
            fieldErrors?: Record<string, string>;
          })
        | null;

      if (!res.ok || !body || !body.storeSettings) {
        const returnedFieldErrors = body?.fieldErrors ?? {};
        setFieldErrors(returnedFieldErrors);
        setFeedback({
          tone: "error",
          message: body?.error ?? "Unable to save settings. Please review highlighted fields.",
        });
        const firstKey = Object.keys(returnedFieldErrors)[0];
        if (firstKey) {
          setActiveTab(getTabForErrorKey(firstKey));
        }
        return;
      }

      setSavedBundle(body);
      setForm(bundleToFormState(body));
      setFieldErrors({});
      setFeedback({
        tone: "success",
        message: "Store settings and homepage configuration saved.",
      });
    } catch {
      setFeedback({
        tone: "error",
        message: "Network error while saving settings.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleReloadFromServer = async () => {
    if (isDirty) {
      const confirmed = window.confirm(
        "Discard your unsaved edits and reload the latest settings from D1?",
      );
      if (!confirmed) return;
    }

    setReloading(true);
    setFeedback(null);
    setFieldErrors({});

    try {
      const res = await fetch("/api/admin/settings", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
      });
      const body = (await res.json().catch(() => null)) as
        | (AdminSettingsBundle & { error?: string })
        | null;

      if (!res.ok || !body?.storeSettings) {
        setFeedback({
          tone: "error",
          message: body?.error ?? "Failed to reload settings from server.",
        });
        return;
      }

      setSavedBundle(body);
      setForm(bundleToFormState(body));
      setFeedback({
        tone: "success",
        message: "Reloaded persisted settings from D1.",
      });
    } catch {
      setFeedback({
        tone: "error",
        message: "Network error while reloading settings.",
      });
    } finally {
      setReloading(false);
    }
  };

  const handleDiscard = () => {
    if (!isDirty) return;
    setForm(bundleToFormState(savedBundle));
    setFieldErrors({});
    setFeedback(null);
  };

  const handleAddInstagramUrl = () => {
    const trimmed = newInstaUrlInput.trim();
    if (!trimmed) return;
    if (form.instagramGalleryUrls.length >= 12) {
      setInstaUrlError("At most 12 Instagram gallery images are supported.");
      return;
    }
    if (!trimmed.startsWith("/") && !trimmed.startsWith("https://")) {
      setInstaUrlError("Gallery entry must start with '/' or 'https://'.");
      return;
    }
    if (form.instagramGalleryUrls.includes(trimmed)) {
      setInstaUrlError("That image URL is already in the gallery list.");
      return;
    }
    setInstaUrlError(null);
    updateField("instagramGalleryUrls", [...form.instagramGalleryUrls, trimmed]);
    setNewInstaUrlInput("");
  };

  const handleMoveInstagram = (index: number, delta: -1 | 1) => {
    const next = [...form.instagramGalleryUrls];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target]!, next[index]!];
    updateField("instagramGalleryUrls", next);
  };

  return (
    <form onSubmit={(event) => void handleSave(event)} noValidate>
      <header className="admin-page-head admin-page-head-row">
        <div>
          <h1 className="admin-page-title">Store &amp; Site Settings</h1>
          <p className="admin-page-subtitle">
            Bilingual storefront identity, homepage sections, global branding media, SEO defaults,
            and localization preferences.
          </p>
        </div>

        <div className="admin-header-actions">
          {isDirty ? (
            <span className="admin-dirty-pill" role="status">
              Unsaved changes
            </span>
          ) : null}
          <button
            type="button"
            className="admin-btn-secondary"
            disabled={saving || reloading}
            onClick={() => void handleReloadFromServer()}
          >
            {reloading ? "Reloading..." : "Reload"}
          </button>
          {isDirty ? (
            <button
              type="button"
              className="admin-btn-secondary"
              disabled={saving}
              onClick={handleDiscard}
            >
              Discard Changes
            </button>
          ) : null}
          <button
            type="submit"
            className="button button-primary"
            disabled={saving}
          >
            {saving ? "Saving..." : "Save Settings"}
          </button>
        </div>
      </header>

      <div className="admin-list-meta" style={{ marginBottom: "1rem" }}>
        <span>
          Last Store Settings update:{" "}
          <strong>{formatUtcTimestamp(savedBundle.storeSettings.updatedAt)}</strong>
        </span>
        {" · "}
        <span>
          Homepage Content update:{" "}
          <strong>{formatUtcTimestamp(savedBundle.siteContent.updatedAt)}</strong>
        </span>
      </div>

      {feedback ? (
        <div
          className={
            feedback.tone === "error"
              ? "admin-alert admin-feedback-banner"
              : "admin-success-banner admin-feedback-banner"
          }
          role={feedback.tone === "error" ? "alert" : "status"}
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            className="admin-phase-dismiss"
            onClick={() => setFeedback(null)}
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Section Navigation Tabs */}
      <div className="admin-tabs-bar" role="tablist" aria-label="Settings sections">
        {SETTINGS_TABS.map((tab) => {
          const isSelected = activeTab === tab.id;
          const hasTabError = errorTabs.has(tab.id);
          return (
            <button
              key={tab.id}
              id={`settings-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`settings-panel-${tab.id}`}
              className="admin-tab-btn"
              data-active={isSelected}
              data-has-error={hasTabError}
              onClick={() => setActiveTab(tab.id)}
            >
              <span>{tab.label}</span>
              {hasTabError ? <span className="admin-tab-error-dot" aria-hidden="true" /> : null}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Store Identity & Contact */}
      {activeTab === "identity" ? (
        <div
          id="settings-panel-identity"
          role="tabpanel"
          aria-labelledby="settings-tab-identity"
          className="admin-settings-stack"
        >
          <section className="admin-panel">
            <div>
              <h2 className="admin-panel-title">Brand Identity</h2>
              <p className="admin-panel-note">
                Displayed across storefront headers, footers, WhatsApp greetings, and page titles.
              </p>
            </div>

            <div className="admin-bilingual-grid">
              <div className="admin-field">
                <label htmlFor="settings-brand-name-en" className="admin-label">
                  Store Name (EN) *
                </label>
                <input
                  id="settings-brand-name-en"
                  type="text"
                  className="admin-input"
                  value={form.brandNameEn}
                  onChange={(e) => updateField("brandNameEn", e.target.value)}
                />
                {fieldErrors["storeSettings.brandNameEn"] ? (
                  <p className="admin-field-error">{fieldErrors["storeSettings.brandNameEn"]}</p>
                ) : null}
              </div>

              <div className="admin-field">
                <label htmlFor="settings-brand-name-ar" className="admin-label">
                  Store Name (AR) *
                </label>
                <input
                  id="settings-brand-name-ar"
                  type="text"
                  dir="rtl"
                  lang="ar"
                  className="admin-input"
                  value={form.brandNameAr}
                  onChange={(e) => updateField("brandNameAr", e.target.value)}
                />
                {fieldErrors["storeSettings.brandNameAr"] ? (
                  <p className="admin-field-error">{fieldErrors["storeSettings.brandNameAr"]}</p>
                ) : null}
              </div>
            </div>

            <div className="admin-bilingual-grid">
              <div className="admin-field">
                <label htmlFor="settings-brand-desc-en" className="admin-label">
                  Store Description (EN)
                </label>
                <textarea
                  id="settings-brand-desc-en"
                  className="admin-input admin-textarea"
                  rows={3}
                  value={form.brandDescriptionEn}
                  onChange={(e) => updateField("brandDescriptionEn", e.target.value)}
                  placeholder="Optional store blurb shown in footer and brand summaries..."
                />
                {fieldErrors["storeSettings.brandDescriptionEn"] ? (
                  <p className="admin-field-error">
                    {fieldErrors["storeSettings.brandDescriptionEn"]}
                  </p>
                ) : null}
              </div>

              <div className="admin-field">
                <label htmlFor="settings-brand-desc-ar" className="admin-label">
                  Store Description (AR)
                </label>
                <textarea
                  id="settings-brand-desc-ar"
                  dir="rtl"
                  lang="ar"
                  className="admin-input admin-textarea"
                  rows={3}
                  value={form.brandDescriptionAr}
                  onChange={(e) => updateField("brandDescriptionAr", e.target.value)}
                  placeholder="وصف موجز للدار يظهر في التذييل والملخصات..."
                />
                {fieldErrors["storeSettings.brandDescriptionAr"] ? (
                  <p className="admin-field-error">
                    {fieldErrors["storeSettings.brandDescriptionAr"]}
                  </p>
                ) : null}
              </div>
            </div>
          </section>

          <section className="admin-panel">
            <div>
              <h2 className="admin-panel-title">Contact &amp; Social Channels</h2>
              <p className="admin-panel-note">
                WhatsApp digits normalize cleanly for direct inquiry links. Optional social fields
                may be left empty.
              </p>
            </div>

            <div className="admin-bilingual-grid">
              <div className="admin-field">
                <label htmlFor="settings-whatsapp" className="admin-label">
                  WhatsApp Number (with country code)
                </label>
                <input
                  id="settings-whatsapp"
                  type="tel"
                  className="admin-input"
                  placeholder="e.g. +20 100 123 4567"
                  value={form.whatsappNumber}
                  onChange={(e) => updateField("whatsappNumber", e.target.value)}
                />
                {fieldErrors["storeSettings.whatsappNumber"] ? (
                  <p className="admin-field-error">
                    {fieldErrors["storeSettings.whatsappNumber"]}
                  </p>
                ) : null}
              </div>

              <div className="admin-field">
                <label htmlFor="settings-contact-email" className="admin-label">
                  Contact Email
                </label>
                <input
                  id="settings-contact-email"
                  type="email"
                  className="admin-input"
                  placeholder="concierge@yourmaison.example"
                  value={form.contactEmail}
                  onChange={(e) => updateField("contactEmail", e.target.value)}
                />
                {fieldErrors["storeSettings.contactEmail"] ? (
                  <p className="admin-field-error">{fieldErrors["storeSettings.contactEmail"]}</p>
                ) : null}
              </div>
            </div>

            <div className="admin-bilingual-grid">
              <div className="admin-field">
                <label htmlFor="settings-location-en" className="admin-label">
                  Showroom / Location (EN)
                </label>
                <input
                  id="settings-location-en"
                  type="text"
                  className="admin-input"
                  value={form.contactLocationEn}
                  onChange={(e) => updateField("contactLocationEn", e.target.value)}
                />
                {fieldErrors["storeSettings.contactLocationEn"] ? (
                  <p className="admin-field-error">
                    {fieldErrors["storeSettings.contactLocationEn"]}
                  </p>
                ) : null}
              </div>

              <div className="admin-field">
                <label htmlFor="settings-location-ar" className="admin-label">
                  Showroom / Location (AR)
                </label>
                <input
                  id="settings-location-ar"
                  type="text"
                  dir="rtl"
                  lang="ar"
                  className="admin-input"
                  value={form.contactLocationAr}
                  onChange={(e) => updateField("contactLocationAr", e.target.value)}
                />
                {fieldErrors["storeSettings.contactLocationAr"] ? (
                  <p className="admin-field-error">
                    {fieldErrors["storeSettings.contactLocationAr"]}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="admin-bilingual-grid">
              <div className="admin-field">
                <label htmlFor="settings-instagram-url" className="admin-label">
                  Instagram Profile URL
                </label>
                <input
                  id="settings-instagram-url"
                  type="url"
                  className="admin-input"
                  placeholder="https://www.instagram.com/yourhandle"
                  value={form.instagramUrl}
                  onChange={(e) => updateField("instagramUrl", e.target.value)}
                />
                {fieldErrors["storeSettings.instagramUrl"] ? (
                  <p className="admin-field-error">{fieldErrors["storeSettings.instagramUrl"]}</p>
                ) : null}
              </div>

              <div className="admin-field">
                <label htmlFor="settings-tiktok-url" className="admin-label">
                  TikTok Profile URL
                </label>
                <input
                  id="settings-tiktok-url"
                  type="url"
                  className="admin-input"
                  placeholder="https://www.tiktok.com/@yourhandle"
                  value={form.tiktokUrl}
                  onChange={(e) => updateField("tiktokUrl", e.target.value)}
                />
                {fieldErrors["storeSettings.tiktokUrl"] ? (
                  <p className="admin-field-error">{fieldErrors["storeSettings.tiktokUrl"]}</p>
                ) : null}
              </div>
            </div>

            <div className="admin-field" style={{ maxWidth: "34rem" }}>
              <label htmlFor="settings-facebook-url" className="admin-label">
                Facebook Page URL
              </label>
              <input
                id="settings-facebook-url"
                type="url"
                className="admin-input"
                placeholder="https://www.facebook.com/yourpage"
                value={form.facebookUrl}
                onChange={(e) => updateField("facebookUrl", e.target.value)}
              />
              {fieldErrors["storeSettings.facebookUrl"] ? (
                <p className="admin-field-error">{fieldErrors["storeSettings.facebookUrl"]}</p>
              ) : null}
            </div>
          </section>
        </div>
      ) : null}

      {/* TAB 2: Homepage & Editorial Content */}
      {activeTab === "homepage" ? (
        <div
          id="settings-panel-homepage"
          role="tabpanel"
          aria-labelledby="settings-tab-homepage"
          className="admin-settings-stack"
        >
          <section className="admin-panel">
            <div>
              <h2 className="admin-panel-title">Announcement Banner &amp; Hero</h2>
              <p className="admin-panel-note">
                Configure storefront announcement ribbon, homepage hero headline/CTA, and focal visual.
              </p>
            </div>

            <div className="admin-bilingual-grid">
              <div className="admin-field">
                <label htmlFor="settings-announcement-en" className="admin-label">
                  Announcement Text (EN)
                </label>
                <input
                  id="settings-announcement-en"
                  type="text"
                  className="admin-input"
                  value={form.announcementEn}
                  onChange={(e) => updateField("announcementEn", e.target.value)}
                />
                {fieldErrors["siteContent.announcementEn"] ? (
                  <p className="admin-field-error">
                    {fieldErrors["siteContent.announcementEn"]}
                  </p>
                ) : null}
              </div>

              <div className="admin-field">
                <label htmlFor="settings-announcement-ar" className="admin-label">
                  Announcement Text (AR)
                </label>
                <input
                  id="settings-announcement-ar"
                  type="text"
                  dir="rtl"
                  lang="ar"
                  className="admin-input"
                  value={form.announcementAr}
                  onChange={(e) => updateField("announcementAr", e.target.value)}
                />
                {fieldErrors["siteContent.announcementAr"] ? (
                  <p className="admin-field-error">
                    {fieldErrors["siteContent.announcementAr"]}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="admin-bilingual-grid">
              <div className="admin-field">
                <label htmlFor="settings-hero-title-en" className="admin-label">
                  Hero Title (EN)
                </label>
                <input
                  id="settings-hero-title-en"
                  type="text"
                  className="admin-input"
                  value={form.heroTitleEn}
                  onChange={(e) => updateField("heroTitleEn", e.target.value)}
                />
                {fieldErrors["siteContent.heroTitleEn"] ? (
                  <p className="admin-field-error">{fieldErrors["siteContent.heroTitleEn"]}</p>
                ) : null}
              </div>

              <div className="admin-field">
                <label htmlFor="settings-hero-title-ar" className="admin-label">
                  Hero Title (AR)
                </label>
                <input
                  id="settings-hero-title-ar"
                  type="text"
                  dir="rtl"
                  lang="ar"
                  className="admin-input"
                  value={form.heroTitleAr}
                  onChange={(e) => updateField("heroTitleAr", e.target.value)}
                />
                {fieldErrors["siteContent.heroTitleAr"] ? (
                  <p className="admin-field-error">{fieldErrors["siteContent.heroTitleAr"]}</p>
                ) : null}
              </div>
            </div>

            <div className="admin-bilingual-grid">
              <div className="admin-field">
                <label htmlFor="settings-hero-desc-en" className="admin-label">
                  Hero Description (EN)
                </label>
                <textarea
                  id="settings-hero-desc-en"
                  className="admin-input admin-textarea"
                  rows={3}
                  value={form.heroDescriptionEn}
                  onChange={(e) => updateField("heroDescriptionEn", e.target.value)}
                />
                {fieldErrors["siteContent.heroDescriptionEn"] ? (
                  <p className="admin-field-error">
                    {fieldErrors["siteContent.heroDescriptionEn"]}
                  </p>
                ) : null}
              </div>

              <div className="admin-field">
                <label htmlFor="settings-hero-desc-ar" className="admin-label">
                  Hero Description (AR)
                </label>
                <textarea
                  id="settings-hero-desc-ar"
                  dir="rtl"
                  lang="ar"
                  className="admin-input admin-textarea"
                  rows={3}
                  value={form.heroDescriptionAr}
                  onChange={(e) => updateField("heroDescriptionAr", e.target.value)}
                />
                {fieldErrors["siteContent.heroDescriptionAr"] ? (
                  <p className="admin-field-error">
                    {fieldErrors["siteContent.heroDescriptionAr"]}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="admin-bilingual-grid">
              <div className="admin-field">
                <label htmlFor="settings-hero-cta-en" className="admin-label">
                  Hero CTA Label (EN)
                </label>
                <input
                  id="settings-hero-cta-en"
                  type="text"
                  className="admin-input"
                  value={form.heroCtaTextEn}
                  onChange={(e) => updateField("heroCtaTextEn", e.target.value)}
                />
              </div>

              <div className="admin-field">
                <label htmlFor="settings-hero-cta-ar" className="admin-label">
                  Hero CTA Label (AR)
                </label>
                <input
                  id="settings-hero-cta-ar"
                  type="text"
                  dir="rtl"
                  lang="ar"
                  className="admin-input"
                  value={form.heroCtaTextAr}
                  onChange={(e) => updateField("heroCtaTextAr", e.target.value)}
                />
              </div>
            </div>

            <div className="admin-field" style={{ maxWidth: "34rem" }}>
              <label htmlFor="settings-hero-cta-href" className="admin-label">
                Hero CTA Destination (relative `/path` or HTTPS URL)
              </label>
              <input
                id="settings-hero-cta-href"
                type="text"
                className="admin-input"
                placeholder="/products or /collections/signature"
                value={form.heroCtaHref}
                onChange={(e) => updateField("heroCtaHref", e.target.value)}
              />
              {fieldErrors["siteContent.heroCtaHref"] ? (
                <p className="admin-field-error">{fieldErrors["siteContent.heroCtaHref"]}</p>
              ) : null}
            </div>

            <MediaSlotCard
              label="Homepage Hero Image"
              hint="Featured composition displayed in the storefront hero section."
              media={form.heroMedia}
              aspect="wide"
              error={fieldErrors["siteContent.heroMediaId"]}
              onOpenPicker={() =>
                setPickerTarget({
                  kind: "slot",
                  slot: "hero",
                  folder: "library",
                  title: "Choose or Upload Hero Image",
                })
              }
              onClear={() => updateField("heroMedia", null)}
            />
          </section>

          <section className="admin-panel">
            <div>
              <h2 className="admin-panel-title">Homepage Section Visibility</h2>
              <p className="admin-panel-note">
                Control which editorial and catalog sections appear on the public homepage.
              </p>
            </div>

            <div className="admin-toggle-grid">
              {VISIBILITY_FLAG_OPTIONS.map((item) => (
                <label key={item.key} className="admin-toggle-card">
                  <input
                    type="checkbox"
                    checked={form[item.key]}
                    onChange={(e) => updateField(item.key, e.target.checked)}
                  />
                  <div>
                    <div style={{ fontWeight: 500, fontSize: "0.9rem" }}>{item.title}</div>
                    <div style={{ fontSize: "0.78rem", color: "var(--taupe)" }}>{item.note}</div>
                  </div>
                </label>
              ))}
            </div>
          </section>

          <section className="admin-panel">
            <div>
              <h2 className="admin-panel-title">Brand Story, Craftsmanship &amp; About Content</h2>
              <p className="admin-panel-note">
                Bilingual editorial blocks displayed on the homepage and `/about` page.
              </p>
            </div>

            <div className="admin-bilingual-grid">
              <div className="admin-field">
                <label htmlFor="settings-story-title-en" className="admin-label">
                  Brand Story Title (EN)
                </label>
                <input
                  id="settings-story-title-en"
                  type="text"
                  className="admin-input"
                  value={form.brandStoryTitleEn}
                  onChange={(e) => updateField("brandStoryTitleEn", e.target.value)}
                />
              </div>
              <div className="admin-field">
                <label htmlFor="settings-story-title-ar" className="admin-label">
                  Brand Story Title (AR)
                </label>
                <input
                  id="settings-story-title-ar"
                  type="text"
                  dir="rtl"
                  lang="ar"
                  className="admin-input"
                  value={form.brandStoryTitleAr}
                  onChange={(e) => updateField("brandStoryTitleAr", e.target.value)}
                />
              </div>
            </div>

            <div className="admin-bilingual-grid">
              <div className="admin-field">
                <label htmlFor="settings-story-body-en" className="admin-label">
                  Brand Story Copy (EN)
                </label>
                <textarea
                  id="settings-story-body-en"
                  className="admin-input admin-textarea"
                  rows={3}
                  value={form.brandStoryBodyEn}
                  onChange={(e) => updateField("brandStoryBodyEn", e.target.value)}
                />
              </div>
              <div className="admin-field">
                <label htmlFor="settings-story-body-ar" className="admin-label">
                  Brand Story Copy (AR)
                </label>
                <textarea
                  id="settings-story-body-ar"
                  dir="rtl"
                  lang="ar"
                  className="admin-input admin-textarea"
                  rows={3}
                  value={form.brandStoryBodyAr}
                  onChange={(e) => updateField("brandStoryBodyAr", e.target.value)}
                />
              </div>
            </div>

            <div className="admin-bilingual-grid">
              <div className="admin-field">
                <label htmlFor="settings-craft-title-en" className="admin-label">
                  Craftsmanship Title (EN)
                </label>
                <input
                  id="settings-craft-title-en"
                  type="text"
                  className="admin-input"
                  value={form.craftsmanshipTitleEn}
                  onChange={(e) => updateField("craftsmanshipTitleEn", e.target.value)}
                />
              </div>
              <div className="admin-field">
                <label htmlFor="settings-craft-title-ar" className="admin-label">
                  Craftsmanship Title (AR)
                </label>
                <input
                  id="settings-craft-title-ar"
                  type="text"
                  dir="rtl"
                  lang="ar"
                  className="admin-input"
                  value={form.craftsmanshipTitleAr}
                  onChange={(e) => updateField("craftsmanshipTitleAr", e.target.value)}
                />
              </div>
            </div>

            <div className="admin-bilingual-grid">
              <div className="admin-field">
                <label htmlFor="settings-craft-body-en" className="admin-label">
                  Craftsmanship Copy (EN)
                </label>
                <textarea
                  id="settings-craft-body-en"
                  className="admin-input admin-textarea"
                  rows={3}
                  value={form.craftsmanshipBodyEn}
                  onChange={(e) => updateField("craftsmanshipBodyEn", e.target.value)}
                />
              </div>
              <div className="admin-field">
                <label htmlFor="settings-craft-body-ar" className="admin-label">
                  Craftsmanship Copy (AR)
                </label>
                <textarea
                  id="settings-craft-body-ar"
                  dir="rtl"
                  lang="ar"
                  className="admin-input admin-textarea"
                  rows={3}
                  value={form.craftsmanshipBodyAr}
                  onChange={(e) => updateField("craftsmanshipBodyAr", e.target.value)}
                />
              </div>
            </div>

            <div className="admin-bilingual-grid">
              <div className="admin-field">
                <label htmlFor="settings-about-title-en" className="admin-label">
                  About Page Headline (EN)
                </label>
                <input
                  id="settings-about-title-en"
                  type="text"
                  className="admin-input"
                  value={form.aboutTitleEn}
                  onChange={(e) => updateField("aboutTitleEn", e.target.value)}
                />
              </div>
              <div className="admin-field">
                <label htmlFor="settings-about-title-ar" className="admin-label">
                  About Page Headline (AR)
                </label>
                <input
                  id="settings-about-title-ar"
                  type="text"
                  dir="rtl"
                  lang="ar"
                  className="admin-input"
                  value={form.aboutTitleAr}
                  onChange={(e) => updateField("aboutTitleAr", e.target.value)}
                />
              </div>
            </div>

            <div className="admin-bilingual-grid">
              <div className="admin-field">
                <label htmlFor="settings-about-body-en" className="admin-label">
                  About Page Lead Copy (EN)
                </label>
                <textarea
                  id="settings-about-body-en"
                  className="admin-input admin-textarea"
                  rows={4}
                  value={form.aboutBodyEn}
                  onChange={(e) => updateField("aboutBodyEn", e.target.value)}
                />
              </div>
              <div className="admin-field">
                <label htmlFor="settings-about-body-ar" className="admin-label">
                  About Page Lead Copy (AR)
                </label>
                <textarea
                  id="settings-about-body-ar"
                  dir="rtl"
                  lang="ar"
                  className="admin-input admin-textarea"
                  rows={4}
                  value={form.aboutBodyAr}
                  onChange={(e) => updateField("aboutBodyAr", e.target.value)}
                />
              </div>
            </div>
          </section>

          <section className="admin-panel">
            <div className="admin-page-head-row" style={{ marginBottom: 0 }}>
              <div>
                <h2 className="admin-panel-title">Instagram Gallery Images</h2>
                <p className="admin-panel-note">
                  Select assets from Media Library or add HTTPS URLs (up to 12; storefront shows first 4).
                </p>
              </div>
              <button
                type="button"
                className="admin-btn-secondary"
                disabled={form.instagramGalleryUrls.length >= 12}
                onClick={() =>
                  setPickerTarget({
                    kind: "instagram",
                    folder: "library",
                    title: "Add Image to Instagram Gallery",
                  })
                }
              >
                + Pick / Upload Image
              </button>
            </div>

            <div className="admin-modal-search-row">
              <input
                type="text"
                className="admin-input"
                placeholder="Or paste HTTPS image URL / storefront asset path..."
                value={newInstaUrlInput}
                onChange={(e) => {
                  setNewInstaUrlInput(e.target.value);
                  setInstaUrlError(null);
                }}
              />
              <button
                type="button"
                className="admin-btn-secondary"
                onClick={handleAddInstagramUrl}
              >
                Add URL
              </button>
            </div>

            {instaUrlError || fieldErrors["siteContent.instagramGalleryUrls"] ? (
              <p className="admin-field-error">
                {instaUrlError || fieldErrors["siteContent.instagramGalleryUrls"]}
              </p>
            ) : null}

            {form.instagramGalleryUrls.length > 0 ? (
              <div className="admin-gallery-grid">
                {form.instagramGalleryUrls.map((url, idx) => (
                  <div key={`${url}-${idx}`} className="admin-gallery-card">
                    <div className="admin-gallery-media">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url} alt={`Instagram gallery slot ${idx + 1}`} />
                      <span className="admin-cover-badge">Slot #{idx + 1}</span>
                    </div>
                    <div className="admin-row-actions">
                      <button
                        type="button"
                        className="admin-btn-secondary"
                        disabled={idx === 0}
                        onClick={() => handleMoveInstagram(idx, -1)}
                      >
                        ←
                      </button>
                      <button
                        type="button"
                        className="admin-btn-secondary"
                        disabled={idx === form.instagramGalleryUrls.length - 1}
                        onClick={() => handleMoveInstagram(idx, 1)}
                      >
                        →
                      </button>
                      <button
                        type="button"
                        className="admin-btn-danger"
                        onClick={() =>
                          updateField(
                            "instagramGalleryUrls",
                            form.instagramGalleryUrls.filter((_, i) => i !== idx),
                          )
                        }
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="admin-empty-box">
                No gallery images configured yet. Add items using the picker or URL field above.
              </div>
            )}
          </section>
        </div>
      ) : null}

      {/* TAB 3: Branding & Media */}
      {activeTab === "branding" ? (
        <div
          id="settings-panel-branding"
          role="tabpanel"
          aria-labelledby="settings-tab-branding"
          className="admin-settings-stack"
        >
          <section className="admin-panel">
            <div>
              <h2 className="admin-panel-title">Global Brand Assets</h2>
              <p className="admin-panel-note">
                Uploaded assets store under <code>/branding</code> in ImageKit and integrate with
                Media Library deletion protection. Unassigning an image here removes only the
                setting link when an asset is shared elsewhere.
              </p>
            </div>

            <div className="admin-settings-media-grid">
              <MediaSlotCard
                label="Store Brand Logo"
                hint="Shown in the storefront navigation header when assigned."
                media={form.logoMedia}
                error={fieldErrors["storeSettings.logoMediaId"]}
                onOpenPicker={() =>
                  setPickerTarget({
                    kind: "slot",
                    slot: "logo",
                    folder: "branding",
                    title: "Choose or Upload Brand Logo",
                  })
                }
                onClear={() => updateField("logoMedia", null)}
              />

              <MediaSlotCard
                label="Site Favicon"
                hint="Square icon recommended (e.g. PNG) used for browser tabs."
                media={form.faviconMedia}
                error={fieldErrors["storeSettings.faviconMediaId"]}
                onOpenPicker={() =>
                  setPickerTarget({
                    kind: "slot",
                    slot: "favicon",
                    folder: "branding",
                    title: "Choose or Upload Favicon",
                  })
                }
                onClear={() => updateField("faviconMedia", null)}
              />

              <MediaSlotCard
                label="Default OpenGraph Image"
                hint="Default social sharing image (e.g. 1200×630) for static & fallback pages."
                media={form.ogMedia}
                aspect="wide"
                error={fieldErrors["storeSettings.ogMediaId"]}
                onOpenPicker={() =>
                  setPickerTarget({
                    kind: "slot",
                    slot: "og",
                    folder: "branding",
                    title: "Choose or Upload Default OpenGraph Image",
                  })
                }
                onClear={() => updateField("ogMedia", null)}
              />
            </div>
          </section>
        </div>
      ) : null}

      {/* TAB 4: SEO & Metadata */}
      {activeTab === "seo" ? (
        <div
          id="settings-panel-seo"
          role="tabpanel"
          aria-labelledby="settings-tab-seo"
          className="admin-settings-stack"
        >
          <section className="admin-panel">
            <div>
              <h2 className="admin-panel-title">Global SEO Defaults</h2>
              <p className="admin-panel-note">
                Used as storefront-wide fallback metadata and title templates across English (`/`)
                and Arabic (`/ar/`) routes. Product detail pages and collection pages derive SEO
                metadata automatically from their localized product/collection names and descriptions.
              </p>
            </div>

            <div className="admin-bilingual-grid">
              <div className="admin-field">
                <label htmlFor="settings-global-seo-title-en" className="admin-label">
                  Global Default SEO Title (EN)
                </label>
                <input
                  id="settings-global-seo-title-en"
                  type="text"
                  className="admin-input"
                  value={form.seoTitleEn}
                  onChange={(e) => updateField("seoTitleEn", e.target.value)}
                />
                {fieldErrors["storeSettings.seoTitleEn"] ? (
                  <p className="admin-field-error">{fieldErrors["storeSettings.seoTitleEn"]}</p>
                ) : null}
              </div>

              <div className="admin-field">
                <label htmlFor="settings-global-seo-title-ar" className="admin-label">
                  Global Default SEO Title (AR)
                </label>
                <input
                  id="settings-global-seo-title-ar"
                  type="text"
                  dir="rtl"
                  lang="ar"
                  className="admin-input"
                  value={form.seoTitleAr}
                  onChange={(e) => updateField("seoTitleAr", e.target.value)}
                />
                {fieldErrors["storeSettings.seoTitleAr"] ? (
                  <p className="admin-field-error">{fieldErrors["storeSettings.seoTitleAr"]}</p>
                ) : null}
              </div>
            </div>

            <div className="admin-bilingual-grid">
              <div className="admin-field">
                <label htmlFor="settings-global-seo-desc-en" className="admin-label">
                  Global Default SEO Description (EN)
                </label>
                <textarea
                  id="settings-global-seo-desc-en"
                  className="admin-input admin-textarea"
                  rows={2}
                  value={form.seoDescriptionEn}
                  onChange={(e) => updateField("seoDescriptionEn", e.target.value)}
                />
                {fieldErrors["storeSettings.seoDescriptionEn"] ? (
                  <p className="admin-field-error">
                    {fieldErrors["storeSettings.seoDescriptionEn"]}
                  </p>
                ) : null}
              </div>

              <div className="admin-field">
                <label htmlFor="settings-global-seo-desc-ar" className="admin-label">
                  Global Default SEO Description (AR)
                </label>
                <textarea
                  id="settings-global-seo-desc-ar"
                  dir="rtl"
                  lang="ar"
                  className="admin-input admin-textarea"
                  rows={2}
                  value={form.seoDescriptionAr}
                  onChange={(e) => updateField("seoDescriptionAr", e.target.value)}
                />
                {fieldErrors["storeSettings.seoDescriptionAr"] ? (
                  <p className="admin-field-error">
                    {fieldErrors["storeSettings.seoDescriptionAr"]}
                  </p>
                ) : null}
              </div>
            </div>
          </section>

          {PAGE_SEO_GROUPS.map((group) => {
            const titleEnErr = fieldErrors[`siteContent.${group.apiPrefix}TitleEn`];
            const titleArErr = fieldErrors[`siteContent.${group.apiPrefix}TitleAr`];
            const descEnErr = fieldErrors[`siteContent.${group.apiPrefix}DescriptionEn`];
            const descArErr = fieldErrors[`siteContent.${group.apiPrefix}DescriptionAr`];
            return (
              <section key={group.id} className="admin-panel">
                <div>
                  <h3 className="admin-panel-title">{group.label}</h3>
                  <p className="admin-panel-note">
                    Optional bilingual overrides for routes: <code>{group.routeHint}</code>
                  </p>
                </div>

                <div className="admin-bilingual-grid">
                  <div className="admin-field">
                    <label htmlFor={`seo-${group.id}-title-en`} className="admin-label">
                      SEO Title (EN)
                    </label>
                    <input
                      id={`seo-${group.id}-title-en`}
                      type="text"
                      className="admin-input"
                      value={String(form[group.titleEnKey] ?? "")}
                      onChange={(e) => updateField(group.titleEnKey, e.target.value)}
                    />
                    {titleEnErr ? <p className="admin-field-error">{titleEnErr}</p> : null}
                  </div>
                  <div className="admin-field">
                    <label htmlFor={`seo-${group.id}-title-ar`} className="admin-label">
                      SEO Title (AR)
                    </label>
                    <input
                      id={`seo-${group.id}-title-ar`}
                      type="text"
                      dir="rtl"
                      lang="ar"
                      className="admin-input"
                      value={String(form[group.titleArKey] ?? "")}
                      onChange={(e) => updateField(group.titleArKey, e.target.value)}
                    />
                    {titleArErr ? <p className="admin-field-error">{titleArErr}</p> : null}
                  </div>
                </div>

                <div className="admin-bilingual-grid">
                  <div className="admin-field">
                    <label htmlFor={`seo-${group.id}-desc-en`} className="admin-label">
                      SEO Description (EN)
                    </label>
                    <textarea
                      id={`seo-${group.id}-desc-en`}
                      className="admin-input admin-textarea"
                      rows={2}
                      value={String(form[group.descEnKey] ?? "")}
                      onChange={(e) => updateField(group.descEnKey, e.target.value)}
                    />
                    {descEnErr ? <p className="admin-field-error">{descEnErr}</p> : null}
                  </div>
                  <div className="admin-field">
                    <label htmlFor={`seo-${group.id}-desc-ar`} className="admin-label">
                      SEO Description (AR)
                    </label>
                    <textarea
                      id={`seo-${group.id}-desc-ar`}
                      dir="rtl"
                      lang="ar"
                      className="admin-input admin-textarea"
                      rows={2}
                      value={String(form[group.descArKey] ?? "")}
                      onChange={(e) => updateField(group.descArKey, e.target.value)}
                    />
                    {descArErr ? <p className="admin-field-error">{descArErr}</p> : null}
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      ) : null}

      {/* TAB 5: Language & Preferences */}
      {activeTab === "preferences" ? (
        <div
          id="settings-panel-preferences"
          role="tabpanel"
          aria-labelledby="settings-tab-preferences"
          className="admin-settings-stack"
        >
          <section className="admin-panel">
            <div>
              <h2 className="admin-panel-title">Localization &amp; Routing Policy</h2>
              <p className="admin-panel-note">
                English remains served at <code>/</code> and Arabic remains served at{" "}
                <code>/ar/</code>. Changing the default language preference sets storefront metadata
                and preference defaults without altering or redirecting existing URLs.
              </p>
            </div>

            <div className="admin-bilingual-grid">
              <div className="admin-field">
                <label htmlFor="settings-default-language" className="admin-label">
                  Default Language Preference
                </label>
                <select
                  id="settings-default-language"
                  className="admin-input"
                  value={form.defaultLanguage}
                  onChange={(e) =>
                    updateField("defaultLanguage", e.target.value as SupportedLanguage)
                  }
                >
                  <option value="en">English (en — default route /)</option>
                  <option value="ar">Arabic (ar — route /ar/)</option>
                </select>
                {fieldErrors["storeSettings.defaultLanguage"] ? (
                  <p className="admin-field-error">
                    {fieldErrors["storeSettings.defaultLanguage"]}
                  </p>
                ) : null}
              </div>

              <div className="admin-field">
                <span className="admin-label">Supported Storefront Languages</span>
                <div className="admin-reference-box">
                  <strong>English (en)</strong> &amp; <strong>Arabic (ar)</strong> are both
                  permanently active across all storefront routes.
                </div>
                {fieldErrors["storeSettings.supportedLanguages"] ? (
                  <p className="admin-field-error">
                    {fieldErrors["storeSettings.supportedLanguages"]}
                  </p>
                ) : null}
              </div>
            </div>
          </section>

          <section className="admin-panel">
            <div>
              <h2 className="admin-panel-title">Display Currency</h2>
              <p className="admin-panel-note">
                Used to format product prices across storefront views and the admin dashboard
                (default: <code>EGP</code>).
              </p>
            </div>

            <div className="admin-bilingual-grid">
              <div className="admin-field">
                <label htmlFor="settings-currency" className="admin-label">
                  3-Letter ISO Currency Code *
                </label>
                <input
                  id="settings-currency"
                  type="text"
                  maxLength={3}
                  className="admin-input"
                  style={{ textTransform: "uppercase", maxWidth: "12rem" }}
                  value={form.currency}
                  onChange={(e) => updateField("currency", e.target.value.toUpperCase())}
                />
                {fieldErrors["storeSettings.currency"] ? (
                  <p className="admin-field-error">{fieldErrors["storeSettings.currency"]}</p>
                ) : null}
              </div>

              <div className="admin-field">
                <span className="admin-label">Quick Presets</span>
                <div className="admin-row-actions">
                  {CURRENCY_PRESETS.map((code) => (
                    <button
                      key={code}
                      type="button"
                      className="admin-btn-secondary"
                      data-active={form.currency === code}
                      onClick={() => updateField("currency", code)}
                    >
                      {code}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </div>
      ) : null}

      {/* Bottom Sticky/Action Save Bar */}
      <div className="admin-panel admin-submit-bar" style={{ marginTop: "1.5rem" }}>
        <div style={{ fontSize: "0.84rem", color: "var(--espresso-soft)" }}>
          {isDirty
            ? "You have unsaved changes across settings tabs."
            : "All displayed changes match saved D1 configuration."}
        </div>
        <div className="admin-header-actions">
          {isDirty ? (
            <button
              type="button"
              className="admin-btn-secondary"
              disabled={saving}
              onClick={handleDiscard}
            >
              Discard Changes
            </button>
          ) : null}
          <button
            type="submit"
            className="button button-primary"
            disabled={saving}
          >
            {saving ? "Saving..." : "Save Settings"}
          </button>
        </div>
      </div>

      <AdminMediaPickerModal
        isOpen={pickerTarget !== null}
        title={pickerTarget?.title ?? "Select Media Asset"}
        uploadFolder={pickerTarget?.folder ?? "library"}
        selectedMediaId={
          pickerTarget?.kind === "slot"
            ? pickerTarget.slot === "logo"
              ? form.logoMedia?.id
              : pickerTarget.slot === "favicon"
                ? form.faviconMedia?.id
                : pickerTarget.slot === "og"
                  ? form.ogMedia?.id
                  : form.heroMedia?.id
            : null
        }
        onClose={() => setPickerTarget(null)}
        onSelect={(selected) => {
          if (!pickerTarget) return;
          if (pickerTarget.kind === "instagram") {
            if (
              form.instagramGalleryUrls.length < 12 &&
              !form.instagramGalleryUrls.includes(selected.url)
            ) {
              updateField("instagramGalleryUrls", [
                ...form.instagramGalleryUrls,
                selected.url,
              ]);
            }
            return;
          }
          if (pickerTarget.slot === "logo") updateField("logoMedia", selected);
          if (pickerTarget.slot === "favicon") updateField("faviconMedia", selected);
          if (pickerTarget.slot === "og") updateField("ogMedia", selected);
          if (pickerTarget.slot === "hero") updateField("heroMedia", selected);
        }}
      />
    </form>
  );
}
