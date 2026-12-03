"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import {
  slugifyCollectionName,
  validateAdminCollectionPayload,
} from "@/lib/admin/collection-validation";
import type {
  AdminCollectionDetail,
  AdminCollectionLifecycleAction,
  AdminCollectionMediaSummary,
  AdminCollectionProductOption,
} from "@/lib/admin/collections";
import {
  ADMIN_MAX_UPLOAD_BYTES,
  ADMIN_MAX_UPLOAD_MB,
} from "@/lib/media/storage";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);

interface AdminCollectionFormProps {
  mode: "create" | "edit";
  products: AdminCollectionProductOption[];
  initialCollection?: AdminCollectionDetail;
  createdBanner?: boolean;
}

export function AdminCollectionForm({
  mode,
  products,
  initialCollection,
  createdBanner = false,
}: AdminCollectionFormProps) {
  const router = useRouter();

  const [nameEn, setNameEn] = useState(initialCollection?.nameEn ?? "");
  const [nameAr, setNameAr] = useState(initialCollection?.nameAr ?? "");
  const [slug, setSlug] = useState(initialCollection?.slug ?? "");
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(
    Boolean(initialCollection?.slug),
  );
  const [descriptionEn, setDescriptionEn] = useState(
    initialCollection?.descriptionEn ?? "",
  );
  const [descriptionAr, setDescriptionAr] = useState(
    initialCollection?.descriptionAr ?? "",
  );
  const [sortOrder, setSortOrder] = useState(
    initialCollection ? String(initialCollection.sortOrder) : "0",
  );
  const [isVisible, setIsVisible] = useState(
    initialCollection?.isVisible ?? false,
  );
  const [archivedAt, setArchivedAt] = useState<Date | null>(
    initialCollection?.archivedAt ?? null,
  );

  const [coverMedia, setCoverMedia] =
    useState<AdminCollectionMediaSummary | null>(
      initialCollection?.coverMedia ?? null,
    );
  const [coverUploadedInSession, setCoverUploadedInSession] = useState(false);

  const [bannerMedia, setBannerMedia] =
    useState<AdminCollectionMediaSummary | null>(
      initialCollection?.bannerMedia ?? null,
    );
  const [bannerUploadedInSession, setBannerUploadedInSession] = useState(false);

  const [assignedProductIds, setAssignedProductIds] = useState<string[]>(
    initialCollection?.productIds ?? [],
  );
  const [productSearch, setProductSearch] = useState("");

  const [uploadingSlot, setUploadingSlot] = useState<"cover" | "banner" | null>(
    null,
  );
  const [submitting, setSubmitting] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formBanner, setFormBanner] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(
    createdBanner
      ? {
          tone: "success",
          message:
            "Collection created. Assign products or publish it to the storefront whenever ready.",
        }
      : null,
  );

  const productMap = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products],
  );

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.nameEn.toLowerCase().includes(q) ||
        p.nameAr.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        (p.sku?.toLowerCase().includes(q) ?? false),
    );
  }, [productSearch, products]);

  const isArchived = Boolean(archivedAt);

  const handleToggleProduct = (productId: string) => {
    setAssignedProductIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId],
    );
  };

  const handleMoveAssignedProduct = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= assignedProductIds.length) return;
    setAssignedProductIds((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      if (moved) {
        copy.splice(target, 0, moved);
      }
      return copy;
    });
  };

  const handleMediaUpload = async (
    slot: "cover" | "banner",
    fileList: FileList | null,
  ) => {
    const file = fileList?.[0];
    if (!file) return;

    if (!ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
      setFormBanner({
        tone: "error",
        message: `"${file.name}": unsupported format. Allowed: JPEG, PNG, WebP, AVIF.`,
      });
      return;
    }
    if (file.size > ADMIN_MAX_UPLOAD_BYTES) {
      setFormBanner({
        tone: "error",
        message: `"${file.name}": exceeds the ${ADMIN_MAX_UPLOAD_MB} MB maximum upload limit.`,
      });
      return;
    }

    setUploadingSlot(slot);
    setFormBanner(null);

    const fd = new FormData();
    fd.append("file", file);
    fd.append("folder", "collections");
    if (nameEn.trim()) fd.append("altEn", nameEn.trim());
    if (nameAr.trim()) fd.append("altAr", nameAr.trim());

    try {
      const res = await fetch("/api/admin/media/upload", {
        method: "POST",
        credentials: "same-origin",
        body: fd,
      });
      const payload = (await res.json().catch(() => null)) as {
        error?: string;
        mediaAsset?: AdminCollectionMediaSummary;
      } | null;

      if (!res.ok || !payload?.mediaAsset) {
        setFormBanner({
          tone: "error",
          message: payload?.error ?? "Image upload failed.",
        });
        return;
      }

      if (slot === "cover") {
        setCoverMedia(payload.mediaAsset);
        setCoverUploadedInSession(true);
      } else {
        setBannerMedia(payload.mediaAsset);
        setBannerUploadedInSession(true);
      }
    } catch {
      setFormBanner({
        tone: "error",
        message: "Network error during image upload.",
      });
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleRemoveSlotMedia = async (slot: "cover" | "banner") => {
    const current = slot === "cover" ? coverMedia : bannerMedia;
    const uploadedHere =
      slot === "cover" ? coverUploadedInSession : bannerUploadedInSession;

    if (slot === "cover") {
      setCoverMedia(null);
      setCoverUploadedInSession(false);
    } else {
      setBannerMedia(null);
      setBannerUploadedInSession(false);
    }

    if (current && uploadedHere) {
      await fetch(`/api/admin/media/${current.id}`, {
        method: "DELETE",
        credentials: "same-origin",
      }).catch(() => {});
    }
  };

  const submitCollection = async (overrideVisibility?: boolean) => {
    setConfirmArchive(false);
    setFieldErrors({});
    setFormBanner(null);

    const parsedSortOrder = Number(sortOrder.trim() || "0");
    const targetVisibility =
      overrideVisibility !== undefined ? overrideVisibility : isVisible;

    const candidatePayload = {
      nameEn,
      nameAr,
      slug,
      descriptionEn,
      descriptionAr,
      coverMediaId: coverMedia?.id ?? null,
      bannerMediaId: bannerMedia?.id ?? null,
      sortOrder: Number.isInteger(parsedSortOrder) ? parsedSortOrder : Number.NaN,
      isVisible: isArchived ? false : targetVisibility,
      productIds: assignedProductIds,
    };

    const clientCheck = validateAdminCollectionPayload(candidatePayload);
    if (!clientCheck.ok) {
      setFieldErrors(clientCheck.fieldErrors);
      setFormBanner({
        tone: "error",
        message: clientCheck.message,
      });
      return;
    }

    setSubmitting(true);
    try {
      const endpoint =
        mode === "create"
          ? "/api/admin/collections"
          : `/api/admin/collections/${initialCollection!.id}`;
      const method = mode === "create" ? "POST" : "PATCH";

      const res = await fetch(endpoint, {
        method,
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(candidatePayload),
      });
      const payload = (await res.json().catch(() => null)) as {
        error?: string;
        fieldErrors?: Record<string, string>;
        collection?: AdminCollectionDetail;
      } | null;

      if (!res.ok || !payload?.collection) {
        setFieldErrors(payload?.fieldErrors ?? {});
        setFormBanner({
          tone: "error",
          message:
            payload?.error ??
            "Could not save collection. Please review your inputs.",
        });
        return;
      }

      if (mode === "create") {
        router.push(`/admin/collections/${payload.collection.id}?created=1`);
        return;
      }

      setIsVisible(payload.collection.isVisible);
      setArchivedAt(payload.collection.archivedAt);
      setCoverMedia(payload.collection.coverMedia);
      setBannerMedia(payload.collection.bannerMedia);
      setCoverUploadedInSession(false);
      setBannerUploadedInSession(false);
      setAssignedProductIds(payload.collection.productIds);
      setFormBanner({
        tone: "success",
        message: "Collection changes saved.",
      });
      router.refresh();
    } catch {
      setFormBanner({
        tone: "error",
        message: "Network error while saving collection. Your edits were preserved.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleLifecycleAction = async (
    action: AdminCollectionLifecycleAction,
  ) => {
    if (!initialCollection) return;
    setConfirmArchive(false);
    setSubmitting(true);
    setFormBanner(null);

    try {
      const res = await fetch(
        `/api/admin/collections/${initialCollection.id}/lifecycle`,
        {
          method: "PATCH",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        },
      );
      const payload = (await res.json().catch(() => null)) as {
        error?: string;
        collection?: AdminCollectionDetail;
      } | null;

      if (!res.ok || !payload?.collection) {
        setFormBanner({
          tone: "error",
          message: payload?.error ?? "Could not update collection status.",
        });
        return;
      }

      setIsVisible(payload.collection.isVisible);
      setArchivedAt(payload.collection.archivedAt);
      setFormBanner({
        tone: "success",
        message:
          action === "archive"
            ? "Collection archived and removed from public storefront."
            : "Collection restored as hidden.",
      });
      router.refresh();
    } catch {
      setFormBanner({
        tone: "error",
        message: "Network error while updating collection status.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submitCollection();
  };

  const statusTone = isArchived
    ? "archived"
    : isVisible
      ? "published"
      : "draft";
  const statusLabel = isArchived
    ? "Archived"
    : isVisible
      ? "Visible"
      : "Hidden";

  return (
    <form className="admin-product-form" onSubmit={handleSubmit} noValidate>
      <header className="admin-page-head admin-page-head-row">
        <div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.75rem",
              flexWrap: "wrap",
            }}
          >
            <h1 className="admin-page-title">
              {mode === "create"
                ? "Create Collection"
                : initialCollection?.nameEn || "Edit Collection"}
            </h1>
            <span className="admin-status-pill" data-tone={statusTone}>
              {statusLabel}
            </span>
          </div>
          <p className="admin-page-subtitle">
            {mode === "create"
              ? "Curate an optional bilingual collection with cover/banner media and product ordering."
              : `Editing collection · /collections/${slug || initialCollection?.slug}`}
          </p>
        </div>

        <div className="admin-header-actions">
          <Link href="/admin/collections" className="admin-btn-secondary">
            Back to Collections
          </Link>
          {mode === "edit" && !isArchived && isVisible && initialCollection ? (
            <Link
              href={`/collections/${initialCollection.slug}`}
              className="admin-btn-secondary"
              target="_blank"
            >
              View on Storefront ↗
            </Link>
          ) : null}
        </div>
      </header>

      {formBanner ? (
        <div
          className={
            formBanner.tone === "error"
              ? "admin-alert admin-feedback-banner"
              : "admin-success-banner admin-feedback-banner"
          }
          role={formBanner.tone === "error" ? "alert" : "status"}
        >
          <span>{formBanner.message}</span>
          <button
            type="button"
            className="admin-phase-dismiss"
            onClick={() => setFormBanner(null)}
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {isArchived ? (
        <div className="admin-alert" role="status">
          This collection is currently archived and hidden from the public
          storefront. Assigned products remain published independently. Restore
          it before publishing again.
        </div>
      ) : null}

      {/* Section 1: Bilingual Names & Descriptions */}
      <section className="admin-panel" aria-label="Bilingual collection details">
        <div>
          <h2 className="admin-panel-title">Bilingual Collection Information</h2>
          <p className="admin-panel-note">
            English (LTR) and Arabic (RTL) collection copy side by side.
          </p>
        </div>

        <div className="admin-bilingual-grid">
          <div className="admin-field">
            <label htmlFor="collection-name-en" className="admin-label">
              Collection Name (EN) *
            </label>
            <input
              id="collection-name-en"
              name="nameEn"
              type="text"
              required
              className="admin-input"
              value={nameEn}
              onChange={(event) => {
                const next = event.target.value;
                setNameEn(next);
                if (!slugManuallyEdited) {
                  setSlug(slugifyCollectionName(next));
                }
              }}
            />
            {fieldErrors.nameEn ? (
              <span className="admin-field-error">{fieldErrors.nameEn}</span>
            ) : null}
          </div>

          <div className="admin-field">
            <label htmlFor="collection-name-ar" className="admin-label">
              Collection Name (AR) *
            </label>
            <input
              id="collection-name-ar"
              name="nameAr"
              type="text"
              dir="rtl"
              lang="ar"
              required
              className="admin-input"
              value={nameAr}
              onChange={(event) => setNameAr(event.target.value)}
            />
            {fieldErrors.nameAr ? (
              <span className="admin-field-error">{fieldErrors.nameAr}</span>
            ) : null}
          </div>

          <div className="admin-field">
            <label htmlFor="collection-description-en" className="admin-label">
              Description (EN)
            </label>
            <textarea
              id="collection-description-en"
              name="descriptionEn"
              rows={3}
              className="admin-input admin-textarea"
              value={descriptionEn}
              onChange={(event) => setDescriptionEn(event.target.value)}
            />
            {fieldErrors.descriptionEn ? (
              <span className="admin-field-error">
                {fieldErrors.descriptionEn}
              </span>
            ) : null}
          </div>

          <div className="admin-field">
            <label htmlFor="collection-description-ar" className="admin-label">
              Description (AR)
            </label>
            <textarea
              id="collection-description-ar"
              name="descriptionAr"
              rows={3}
              dir="rtl"
              lang="ar"
              className="admin-input admin-textarea"
              value={descriptionAr}
              onChange={(event) => setDescriptionAr(event.target.value)}
            />
            {fieldErrors.descriptionAr ? (
              <span className="admin-field-error">
                {fieldErrors.descriptionAr}
              </span>
            ) : null}
          </div>
        </div>

        <div className="admin-meta-grid">
          <div className="admin-field">
            <label htmlFor="collection-slug" className="admin-label">
              URL Slug *
            </label>
            <div style={{ display: "flex", gap: "0.4rem" }}>
              <input
                id="collection-slug"
                name="slug"
                type="text"
                required
                className="admin-input"
                value={slug}
                onChange={(event) => {
                  setSlugManuallyEdited(true);
                  setSlug(event.target.value.toLowerCase());
                }}
              />
              <button
                type="button"
                className="admin-btn-secondary"
                onClick={() => {
                  setSlug(slugifyCollectionName(nameEn));
                  setSlugManuallyEdited(false);
                }}
              >
                Auto
              </button>
            </div>
            {fieldErrors.slug ? (
              <span className="admin-field-error">{fieldErrors.slug}</span>
            ) : null}
          </div>

          <div className="admin-field">
            <label htmlFor="collection-sort-order" className="admin-label">
              Display Sort Order
            </label>
            <input
              id="collection-sort-order"
              name="sortOrder"
              type="number"
              step={1}
              className="admin-input"
              value={sortOrder}
              onChange={(event) => setSortOrder(event.target.value)}
            />
            {fieldErrors.sortOrder ? (
              <span className="admin-field-error">{fieldErrors.sortOrder}</span>
            ) : null}
          </div>
        </div>

        {!isArchived ? (
          <label className="admin-checkbox-label">
            <input
              type="checkbox"
              checked={isVisible}
              onChange={(event) => setIsVisible(event.target.checked)}
            />
            <span>
              Visible on public storefront (Collections navigation &amp;
              homepage section remain hidden whenever zero collections are visible)
            </span>
          </label>
        ) : null}
      </section>

      {/* Section 2: Cover & Banner Images */}
      <section className="admin-panel" aria-label="Collection imagery">
        <div>
          <h2 className="admin-panel-title">Cover &amp; Banner Images (ImageKit)</h2>
          <p className="admin-panel-note">
            Optional collection card cover and detail hero banner (JPEG, PNG, WebP, or AVIF up to {ADMIN_MAX_UPLOAD_MB} MB).
          </p>
        </div>

        <div className="admin-bilingual-grid">
          <div className="admin-gallery-card">
            <div className="admin-variant-card-head">
              <strong>Cover Image</strong>
              <label
                className="admin-btn-secondary"
                style={{ cursor: uploadingSlot === "cover" ? "wait" : "pointer" }}
              >
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  disabled={uploadingSlot !== null}
                  style={{ display: "none" }}
                  onChange={(event) => {
                    void handleMediaUpload("cover", event.target.files);
                    event.target.value = "";
                  }}
                />
                {uploadingSlot === "cover" ? "Uploading..." : coverMedia ? "Replace Cover" : "Upload Cover"}
              </label>
            </div>
            {coverMedia ? (
              <>
                <div className="admin-gallery-media">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={coverMedia.url} alt={coverMedia.altEn || coverMedia.fileName} />
                </div>
                <div className="admin-row-actions">
                  <span style={{ fontSize: "0.8rem", color: "var(--taupe)" }}>
                    {coverMedia.fileName}
                  </span>
                  <button
                    type="button"
                    className="admin-btn-danger"
                    onClick={() => void handleRemoveSlotMedia("cover")}
                  >
                    Remove Cover
                  </button>
                </div>
              </>
            ) : (
              <div className="admin-empty-box">No cover image selected.</div>
            )}
          </div>

          <div className="admin-gallery-card">
            <div className="admin-variant-card-head">
              <strong>Banner Image</strong>
              <label
                className="admin-btn-secondary"
                style={{ cursor: uploadingSlot === "banner" ? "wait" : "pointer" }}
              >
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  disabled={uploadingSlot !== null}
                  style={{ display: "none" }}
                  onChange={(event) => {
                    void handleMediaUpload("banner", event.target.files);
                    event.target.value = "";
                  }}
                />
                {uploadingSlot === "banner" ? "Uploading..." : bannerMedia ? "Replace Banner" : "Upload Banner"}
              </label>
            </div>
            {bannerMedia ? (
              <>
                <div className="admin-gallery-media">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={bannerMedia.url} alt={bannerMedia.altEn || bannerMedia.fileName} />
                </div>
                <div className="admin-row-actions">
                  <span style={{ fontSize: "0.8rem", color: "var(--taupe)" }}>
                    {bannerMedia.fileName}
                  </span>
                  <button
                    type="button"
                    className="admin-btn-danger"
                    onClick={() => void handleRemoveSlotMedia("banner")}
                  >
                    Remove Banner
                  </button>
                </div>
              </>
            ) : (
              <div className="admin-empty-box">No banner image selected.</div>
            )}
          </div>
        </div>
      </section>

      {/* Section 3: Product-to-Collection Assignments */}
      <section className="admin-panel" aria-label="Assigned products">
        <div>
          <h2 className="admin-panel-title">Assigned Products (Optional)</h2>
          <p className="admin-panel-note">
            Assign products to appear inside this collection and control their display order. Empty collections remain valid, and products remain publishable even with zero collection assignments.
          </p>
        </div>

        {assignedProductIds.length > 0 ? (
          <div className="admin-field">
            <span className="admin-label">
              Selected Display Order ({assignedProductIds.length})
            </span>
            <div className="admin-assigned-list">
              {assignedProductIds.map((prodId, index) => {
                const prod = productMap.get(prodId);
                if (!prod) return null;
                return (
                  <div key={prodId} className="admin-assigned-row">
                    <div>
                      <strong>{prod.nameEn}</strong>{" "}
                      <span className="admin-status-pill" data-tone={prod.status}>
                        {prod.status}
                      </span>
                      <div style={{ fontSize: "0.78rem", color: "var(--taupe)" }}>
                        /{prod.slug}
                        {prod.sku ? ` · ${prod.sku}` : ""}
                      </div>
                    </div>
                    <div className="admin-row-actions">
                      <button
                        type="button"
                        className="admin-btn-secondary"
                        disabled={index === 0}
                        onClick={() => handleMoveAssignedProduct(index, -1)}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        className="admin-btn-secondary"
                        disabled={index === assignedProductIds.length - 1}
                        onClick={() => handleMoveAssignedProduct(index, 1)}
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        className="admin-btn-secondary"
                        onClick={() => handleToggleProduct(prodId)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="admin-empty-box">
            No products assigned yet — this collection can be saved empty or you can check products below.
          </div>
        )}

        {products.length > 0 ? (
          <div className="admin-field">
            <label htmlFor="collection-product-search" className="admin-label">
              Filter Catalog Products to Assign / Remove
            </label>
            <input
              id="collection-product-search"
              type="search"
              className="admin-input"
              placeholder="Search products by EN/AR name, slug, or SKU..."
              value={productSearch}
              onChange={(event) => setProductSearch(event.target.value)}
            />
            <div className="admin-product-picker-grid">
              {filteredProducts.map((prod) => {
                const checked = assignedProductIds.includes(prod.id);
                return (
                  <label
                    key={prod.id}
                    className="admin-product-picker-item"
                    data-selected={checked}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggleProduct(prod.id)}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 500 }}>{prod.nameEn}</div>
                      <div
                        dir="rtl"
                        lang="ar"
                        style={{ fontSize: "0.8rem", color: "var(--espresso-soft)" }}
                      >
                        {prod.nameAr}
                      </div>
                      <div style={{ fontSize: "0.75rem", color: "var(--taupe)" }}>
                        {prod.status}
                        {prod.sku ? ` · ${prod.sku}` : ""}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="admin-empty-box">
            No products exist in the catalog yet.{" "}
            <Link
              href="/admin/products/new"
              style={{ textDecoration: "underline" }}
            >
              Create a product
            </Link>
            .
          </div>
        )}
      </section>

      {/* Section 4: Save & Lifecycle Bar */}
      <section className="admin-panel admin-submit-bar" aria-label="Save and collection lifecycle">
        <div className="admin-header-actions">
          <button
            type="submit"
            className="button button-primary"
            disabled={submitting || uploadingSlot !== null}
          >
            {submitting
              ? "Saving..."
              : mode === "create"
                ? "Create Collection"
                : "Save Changes"}
          </button>

          {!isArchived ? (
            !isVisible ? (
              <button
                type="button"
                className="button button-outline"
                disabled={submitting || uploadingSlot !== null}
                onClick={() => void submitCollection(true)}
              >
                Save &amp; Publish
              </button>
            ) : (
              <button
                type="button"
                className="admin-btn-secondary"
                disabled={submitting || uploadingSlot !== null}
                onClick={() => void submitCollection(false)}
              >
                Hide from Storefront
              </button>
            )
          ) : null}
        </div>

        {mode === "edit" ? (
          <div className="admin-header-actions">
            {isArchived ? (
              <button
                type="button"
                className="button button-outline"
                disabled={submitting}
                onClick={() => void handleLifecycleAction("restore")}
              >
                Restore Collection
              </button>
            ) : confirmArchive ? (
              <span className="admin-inline-confirm">
                <button
                  type="button"
                  className="admin-btn-danger"
                  disabled={submitting}
                  onClick={() => void handleLifecycleAction("archive")}
                >
                  Confirm Archive
                </button>
                <button
                  type="button"
                  className="admin-btn-secondary"
                  disabled={submitting}
                  onClick={() => setConfirmArchive(false)}
                >
                  Cancel
                </button>
              </span>
            ) : (
              <button
                type="button"
                className="admin-btn-secondary"
                disabled={submitting}
                onClick={() => setConfirmArchive(true)}
              >
                Archive Collection
              </button>
            )}
          </div>
        ) : null}
      </section>
    </form>
  );
}
