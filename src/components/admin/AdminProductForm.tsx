"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import type { AvailabilityStatus, ProductStatus } from "@/db/schema/catalog";
import {
  deriveAggregateVariantAvailability,
  slugifyProductName,
  validateAdminProductPayload,
  type InventoryMode,
} from "@/lib/admin/product-validation";
import type {
  AdminProductCollectionOption,
  AdminProductDetail,
} from "@/lib/admin/products";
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

const CATEGORY_SUGGESTIONS = [
  "Structured Totes",
  "Shoulder Bags",
  "Crossbody Bags",
  "Top Handle",
  "Mini & Evening",
  "Clutches",
];

const AVAILABILITY_OPTIONS: ReadonlyArray<{
  value: AvailabilityStatus;
  label: string;
}> = [
  { value: "in_stock", label: "In Stock" },
  { value: "low_stock", label: "Low Stock" },
  { value: "made_to_order", label: "Made to Order" },
  { value: "out_of_stock", label: "Out of Stock" },
];

interface FormVariantRow {
  clientId: string;
  id: string | null;
  colorNameEn: string;
  colorNameAr: string;
  colorHex: string;
  sku: string;
  stockQuantity: string;
  lowStockThreshold: string;
  availability: AvailabilityStatus;
  isActive: boolean;
}

interface FormImageRow {
  mediaAssetId: string;
  url: string;
  fileName: string;
  variantId: string;
  altEn: string;
  altAr: string;
  isPrimary: boolean;
  uploadedInSession: boolean;
}

interface AdminProductFormProps {
  mode: "create" | "edit";
  currency: string;
  collections: AdminProductCollectionOption[];
  initialProduct?: AdminProductDetail;
  createdBanner?: boolean;
}

function makeTempVariantId(): string {
  return `tmp-var-${Math.random().toString(36).slice(2, 10)}`;
}

function parseNonNegativeInt(raw: string, fallback = 0): number {
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  const parsed = Number(trimmed);
  return Number.isInteger(parsed) ? parsed : Number.NaN;
}

export function AdminProductForm({
  mode,
  currency,
  collections,
  initialProduct,
  createdBanner = false,
}: AdminProductFormProps) {
  const router = useRouter();

  const [nameEn, setNameEn] = useState(initialProduct?.nameEn ?? "");
  const [nameAr, setNameAr] = useState(initialProduct?.nameAr ?? "");
  const [slug, setSlug] = useState(initialProduct?.slug ?? "");
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(
    Boolean(initialProduct?.slug),
  );
  const [sku, setSku] = useState(initialProduct?.sku ?? "");
  const [status, setStatus] = useState<ProductStatus>(
    initialProduct?.status ?? "draft",
  );
  const [category, setCategory] = useState(initialProduct?.category ?? "");
  const [descriptionEn, setDescriptionEn] = useState(
    initialProduct?.descriptionEn ?? "",
  );
  const [descriptionAr, setDescriptionAr] = useState(
    initialProduct?.descriptionAr ?? "",
  );
  const [materialEn, setMaterialEn] = useState(
    initialProduct?.materialEn ?? "",
  );
  const [materialAr, setMaterialAr] = useState(
    initialProduct?.materialAr ?? "",
  );
  const [dimensionsEn, setDimensionsEn] = useState(
    initialProduct?.dimensionsEn ?? "",
  );
  const [dimensionsAr, setDimensionsAr] = useState(
    initialProduct?.dimensionsAr ?? "",
  );
  const [priceAmount, setPriceAmount] = useState(
    initialProduct ? String(initialProduct.priceAmount) : "0",
  );
  const [sortOrder, setSortOrder] = useState(
    initialProduct ? String(initialProduct.sortOrder) : "0",
  );
  const [isFeatured, setIsFeatured] = useState(
    initialProduct?.isFeatured ?? false,
  );
  const [isBestSeller, setIsBestSeller] = useState(
    initialProduct?.isBestSeller ?? false,
  );
  const [isNewArrival, setIsNewArrival] = useState(
    initialProduct?.isNewArrival ?? false,
  );
  const [collectionIds, setCollectionIds] = useState<string[]>(
    initialProduct?.collectionIds ?? [],
  );

  const [inventoryMode, setInventoryMode] = useState<InventoryMode>(
    initialProduct?.inventoryMode ?? "product",
  );
  const [availability, setAvailability] = useState<AvailabilityStatus>(
    initialProduct?.availability ?? "in_stock",
  );
  const [stockQuantity, setStockQuantity] = useState(
    initialProduct ? String(initialProduct.stockQuantity) : "1",
  );
  const [lowStockThreshold, setLowStockThreshold] = useState(
    initialProduct ? String(initialProduct.lowStockThreshold) : "2",
  );

  const [variants, setVariants] = useState<FormVariantRow[]>(() =>
    (initialProduct?.variants ?? []).map((v) => ({
      clientId: v.id,
      id: v.id,
      colorNameEn: v.colorNameEn,
      colorNameAr: v.colorNameAr,
      colorHex: v.colorHex,
      sku: v.sku ?? "",
      stockQuantity: String(v.stockQuantity),
      lowStockThreshold: String(v.lowStockThreshold),
      availability: v.availability,
      isActive: v.isActive,
    })),
  );

  const [images, setImages] = useState<FormImageRow[]>(() =>
    (initialProduct?.images ?? []).map((img) => ({
      mediaAssetId: img.mediaAssetId,
      url: img.url,
      fileName: img.fileName,
      variantId: img.variantId ?? "",
      altEn: img.altEn ?? "",
      altAr: img.altAr ?? "",
      isPrimary: img.isPrimary,
      uploadedInSession: false,
    })),
  );

  const [submitting, setSubmitting] = useState(false);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formBanner, setFormBanner] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(
    createdBanner
      ? {
          tone: "success",
          message: "Product created. You can continue editing, upload images, or publish.",
        }
      : null,
  );

  const derivedVariantSummary = useMemo(() => {
    const active = variants.filter((v) => v.isActive);
    const derivedAvailability = deriveAggregateVariantAvailability(
      variants.map((v) => ({
        isActive: v.isActive,
        availability: v.availability,
      })),
    );
    const totalActiveStock = active.reduce((sum, v) => {
      const n = parseNonNegativeInt(v.stockQuantity, 0);
      return sum + (Number.isFinite(n) && n > 0 ? n : 0);
    }, 0);
    return {
      activeCount: active.length,
      derivedAvailability,
      totalActiveStock,
    };
  }, [variants]);

  const toggleCollection = (collectionId: string) => {
    setCollectionIds((prev) =>
      prev.includes(collectionId)
        ? prev.filter((id) => id !== collectionId)
        : [...prev, collectionId],
    );
  };

  const handleInventoryModeSwitch = (nextMode: InventoryMode) => {
    setInventoryMode(nextMode);
    if (nextMode === "variants" && variants.length === 0) {
      setVariants([
        {
          clientId: makeTempVariantId(),
          id: null,
          colorNameEn: "",
          colorNameAr: "",
          colorHex: "#24201E",
          sku: "",
          stockQuantity: "1",
          lowStockThreshold: "2",
          availability: "in_stock",
          isActive: true,
        },
      ]);
    }
  };

  const handleAddVariant = () => {
    setVariants((prev) => [
      ...prev,
      {
        clientId: makeTempVariantId(),
        id: null,
        colorNameEn: "",
        colorNameAr: "",
        colorHex: "#4A292D",
        sku: "",
        stockQuantity: "1",
        lowStockThreshold: "2",
        availability: "in_stock",
        isActive: true,
      },
    ]);
  };

  const handleRemoveVariant = (clientId: string) => {
    setVariants((prev) => prev.filter((v) => v.clientId !== clientId));
    setImages((prev) =>
      prev.map((img) =>
        img.variantId === clientId ? { ...img, variantId: "" } : img,
      ),
    );
  };

  const handleMoveVariant = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= variants.length) return;
    setVariants((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      if (moved) {
        copy.splice(target, 0, moved);
      }
      return copy;
    });
  };

  const handleImageUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    setUploadingImages(true);
    setFormBanner(null);
    const errors: string[] = [];

    for (const file of Array.from(fileList)) {
      if (!ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
        errors.push(
          `"${file.name}": unsupported format. Allowed: JPEG, PNG, WebP, AVIF.`,
        );
        continue;
      }
      if (file.size > ADMIN_MAX_UPLOAD_BYTES) {
        errors.push(`"${file.name}": exceeds the ${ADMIN_MAX_UPLOAD_MB} MB maximum upload limit.`);
        continue;
      }

      const fd = new FormData();
      fd.append("file", file);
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
          mediaAsset?: {
            id: string;
            url: string;
            fileName: string;
            altEn: string | null;
            altAr: string | null;
          };
        } | null;

        if (!res.ok || !payload?.mediaAsset) {
          errors.push(
            `"${file.name}": ${payload?.error ?? "Image upload failed."}`,
          );
          continue;
        }

        const asset = payload.mediaAsset;
        setImages((prev) => [
          ...prev,
          {
            mediaAssetId: asset.id,
            url: asset.url,
            fileName: asset.fileName,
            variantId: "",
            altEn: asset.altEn ?? "",
            altAr: asset.altAr ?? "",
            isPrimary: prev.length === 0,
            uploadedInSession: true,
          },
        ]);
      } catch {
        errors.push(`"${file.name}": network error during upload.`);
      }
    }

    setUploadingImages(false);
    if (errors.length > 0) {
      setFormBanner({
        tone: "error",
        message: errors.join(" "),
      });
    }
  };

  const handleRemoveImage = async (index: number) => {
    const target = images[index];
    if (!target) return;

    setImages((prev) => {
      const next = prev.filter((_, idx) => idx !== index);
      if (next.length > 0 && !next.some((img) => img.isPrimary) && next[0]) {
        next[0] = { ...next[0], isPrimary: true };
      }
      return next;
    });

    if (target.uploadedInSession) {
      await fetch(`/api/admin/media/${target.mediaAssetId}`, {
        method: "DELETE",
        credentials: "same-origin",
      }).catch(() => {});
    }
  };

  const handleSetPrimaryImage = (index: number) => {
    setImages((prev) =>
      prev.map((img, idx) => ({ ...img, isPrimary: idx === index })),
    );
  };

  const handleMoveImage = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= images.length) return;
    setImages((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      if (moved) {
        copy.splice(target, 0, moved);
      }
      return copy;
    });
  };

  const submitProduct = async (overrideStatus?: ProductStatus) => {
    const targetStatus = overrideStatus ?? status;
    setConfirmArchive(false);
    setFieldErrors({});
    setFormBanner(null);

    const candidatePayload = {
      nameEn,
      nameAr,
      slug,
      sku,
      status: targetStatus,
      category,
      descriptionEn,
      descriptionAr,
      materialEn,
      materialAr,
      dimensionsEn,
      dimensionsAr,
      priceAmount: parseNonNegativeInt(priceAmount, -1),
      sortOrder: parseNonNegativeInt(sortOrder, 0),
      isFeatured,
      isBestSeller,
      isNewArrival,
      collectionIds,
      inventoryMode,
      availability,
      stockQuantity: parseNonNegativeInt(stockQuantity, 0),
      lowStockThreshold: parseNonNegativeInt(lowStockThreshold, 2),
      variants:
        inventoryMode === "variants"
          ? variants.map((v, idx) => ({
              id: v.id ?? v.clientId,
              colorNameEn: v.colorNameEn,
              colorNameAr: v.colorNameAr,
              colorHex: v.colorHex,
              sku: v.sku,
              stockQuantity: parseNonNegativeInt(v.stockQuantity, 0),
              lowStockThreshold: parseNonNegativeInt(v.lowStockThreshold, 2),
              availability: v.availability,
              sortOrder: idx,
              isActive: v.isActive,
            }))
          : [],
      images: images.map((img, idx) => ({
        mediaAssetId: img.mediaAssetId,
        variantId: img.variantId || null,
        altEn: img.altEn || null,
        altAr: img.altAr || null,
        sortOrder: idx,
        isPrimary: img.isPrimary,
      })),
    };

    const clientCheck = validateAdminProductPayload(candidatePayload);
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
          ? "/api/admin/products"
          : `/api/admin/products/${initialProduct!.id}`;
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
        product?: AdminProductDetail;
      } | null;

      if (!res.ok || !payload?.product) {
        setFieldErrors(payload?.fieldErrors ?? {});
        setFormBanner({
          tone: "error",
          message: payload?.error ?? "Could not save product. Please review your input.",
        });
        return;
      }

      if (mode === "create") {
        router.push(`/admin/products/${payload.product.id}?created=1`);
        return;
      }

      setStatus(payload.product.status);
      setAvailability(payload.product.availability);
      setStockQuantity(String(payload.product.stockQuantity));
      setLowStockThreshold(String(payload.product.lowStockThreshold));
      setVariants(
        payload.product.variants.map((v) => ({
          clientId: v.id,
          id: v.id,
          colorNameEn: v.colorNameEn,
          colorNameAr: v.colorNameAr,
          colorHex: v.colorHex,
          sku: v.sku ?? "",
          stockQuantity: String(v.stockQuantity),
          lowStockThreshold: String(v.lowStockThreshold),
          availability: v.availability,
          isActive: v.isActive,
        })),
      );
      setImages(
        payload.product.images.map((img) => ({
          mediaAssetId: img.mediaAssetId,
          url: img.url,
          fileName: img.fileName,
          variantId: img.variantId ?? "",
          altEn: img.altEn ?? "",
          altAr: img.altAr ?? "",
          isPrimary: img.isPrimary,
          uploadedInSession: false,
        })),
      );
      setFormBanner({
        tone: "success",
        message: "Product changes saved.",
      });
      router.refresh();
    } catch {
      setFormBanner({
        tone: "error",
        message: "Network error while saving product. Your form input was preserved.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submitProduct();
  };

  return (
    <form className="admin-product-form" onSubmit={handleFormSubmit} noValidate>
      <header className="admin-page-head admin-page-head-row">
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
            <h1 className="admin-page-title">
              {mode === "create" ? "Create Product" : initialProduct?.nameEn || "Edit Product"}
            </h1>
            <span className="admin-status-pill" data-tone={status}>
              {status}
            </span>
          </div>
          <p className="admin-page-subtitle">
            {mode === "create"
              ? "Add a bilingual handbag entry with optional collections, images, and exclusive stock."
              : `Editing catalog product · /products/${slug || initialProduct?.slug}`}
          </p>
        </div>

        <div className="admin-header-actions">
          <Link href="/admin/products" className="admin-btn-secondary">
            Back to Products
          </Link>
          {mode === "edit" && status === "published" && initialProduct ? (
            <Link
              href={`/products/${initialProduct.slug}`}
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

      {/* Section 1: Bilingual Product Information (EN / AR side by side) */}
      <section className="admin-panel" aria-label="Bilingual product details">
        <div>
          <h2 className="admin-panel-title">Bilingual Product Information</h2>
          <p className="admin-panel-note">
            English (LTR) and Arabic (RTL) product fields side by side.
          </p>
        </div>

        <div className="admin-bilingual-grid">
          <div className="admin-field">
            <label htmlFor="product-name-en" className="admin-label">
              Product Name (EN) *
            </label>
            <input
              id="product-name-en"
              name="nameEn"
              type="text"
              required
              className="admin-input"
              value={nameEn}
              onChange={(event) => {
                const next = event.target.value;
                setNameEn(next);
                if (!slugManuallyEdited) {
                  setSlug(slugifyProductName(next));
                }
              }}
            />
            {fieldErrors.nameEn ? (
              <span className="admin-field-error">{fieldErrors.nameEn}</span>
            ) : null}
          </div>

          <div className="admin-field">
            <label htmlFor="product-name-ar" className="admin-label">
              Product Name (AR) *
            </label>
            <input
              id="product-name-ar"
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
            <label htmlFor="product-description-en" className="admin-label">
              Description (EN)
            </label>
            <textarea
              id="product-description-en"
              name="descriptionEn"
              rows={4}
              className="admin-input admin-textarea"
              value={descriptionEn}
              onChange={(event) => setDescriptionEn(event.target.value)}
            />
            {fieldErrors.descriptionEn ? (
              <span className="admin-field-error">{fieldErrors.descriptionEn}</span>
            ) : null}
          </div>

          <div className="admin-field">
            <label htmlFor="product-description-ar" className="admin-label">
              Description (AR)
            </label>
            <textarea
              id="product-description-ar"
              name="descriptionAr"
              rows={4}
              dir="rtl"
              lang="ar"
              className="admin-input admin-textarea"
              value={descriptionAr}
              onChange={(event) => setDescriptionAr(event.target.value)}
            />
            {fieldErrors.descriptionAr ? (
              <span className="admin-field-error">{fieldErrors.descriptionAr}</span>
            ) : null}
          </div>

          <div className="admin-field">
            <label htmlFor="product-material-en" className="admin-label">
              Material (EN)
            </label>
            <input
              id="product-material-en"
              name="materialEn"
              type="text"
              className="admin-input"
              value={materialEn}
              onChange={(event) => setMaterialEn(event.target.value)}
            />
          </div>

          <div className="admin-field">
            <label htmlFor="product-material-ar" className="admin-label">
              Material (AR)
            </label>
            <input
              id="product-material-ar"
              name="materialAr"
              type="text"
              dir="rtl"
              lang="ar"
              className="admin-input"
              value={materialAr}
              onChange={(event) => setMaterialAr(event.target.value)}
            />
          </div>

          <div className="admin-field">
            <label htmlFor="product-dimensions-en" className="admin-label">
              Dimensions (EN)
            </label>
            <input
              id="product-dimensions-en"
              name="dimensionsEn"
              type="text"
              className="admin-input"
              value={dimensionsEn}
              onChange={(event) => setDimensionsEn(event.target.value)}
            />
          </div>

          <div className="admin-field">
            <label htmlFor="product-dimensions-ar" className="admin-label">
              Dimensions (AR)
            </label>
            <input
              id="product-dimensions-ar"
              name="dimensionsAr"
              type="text"
              dir="rtl"
              lang="ar"
              className="admin-input"
              value={dimensionsAr}
              onChange={(event) => setDimensionsAr(event.target.value)}
            />
          </div>
        </div>
      </section>

      {/* Section 2: Catalog Details, Pricing & Optional Collections */}
      <section className="admin-panel" aria-label="Catalog metadata and optional collections">
        <div>
          <h2 className="admin-panel-title">Catalog, Pricing &amp; Optional Collections</h2>
          <p className="admin-panel-note">
            Collection assignment is strictly optional; standalone products publish directly to the catalog.
          </p>
        </div>

        <div className="admin-meta-grid">
          <div className="admin-field">
            <label htmlFor="product-slug" className="admin-label">
              URL Slug *
            </label>
            <div style={{ display: "flex", gap: "0.4rem" }}>
              <input
                id="product-slug"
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
                  setSlug(slugifyProductName(nameEn));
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
            <label htmlFor="product-category" className="admin-label">
              Category
            </label>
            <input
              id="product-category"
              name="category"
              type="text"
              list="admin-category-suggestions"
              className="admin-input"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            />
            <datalist id="admin-category-suggestions">
              {CATEGORY_SUGGESTIONS.map((cat) => (
                <option key={cat} value={cat} />
              ))}
            </datalist>
          </div>

          <div className="admin-field">
            <label htmlFor="product-price" className="admin-label">
              Price ({currency}) *
            </label>
            <input
              id="product-price"
              name="priceAmount"
              type="number"
              min={0}
              step={1}
              required
              className="admin-input"
              value={priceAmount}
              onChange={(event) => setPriceAmount(event.target.value)}
            />
            {fieldErrors.priceAmount ? (
              <span className="admin-field-error">{fieldErrors.priceAmount}</span>
            ) : null}
          </div>

          <div className="admin-field">
            <label htmlFor="product-sort-order" className="admin-label">
              Display Sort Order
            </label>
            <input
              id="product-sort-order"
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

        <div className="admin-checkbox-row">
          <label className="admin-checkbox-label">
            <input
              type="checkbox"
              checked={isFeatured}
              onChange={(event) => setIsFeatured(event.target.checked)}
            />
            <span>Featured on Storefront</span>
          </label>
          <label className="admin-checkbox-label">
            <input
              type="checkbox"
              checked={isBestSeller}
              onChange={(event) => setIsBestSeller(event.target.checked)}
            />
            <span>Best Seller</span>
          </label>
          <label className="admin-checkbox-label">
            <input
              type="checkbox"
              checked={isNewArrival}
              onChange={(event) => setIsNewArrival(event.target.checked)}
            />
            <span>New Arrival</span>
          </label>
        </div>

        <div className="admin-field">
          <span className="admin-label">Collections (Optional)</span>
          {collections.filter((col) => !col.isArchived || collectionIds.includes(col.id)).length > 0 ? (
            <div className="admin-collections-picker">
              {collections
                .filter((col) => !col.isArchived || collectionIds.includes(col.id))
                .map((col) => (
                  <label key={col.id} className="admin-checkbox-label">
                    <input
                      type="checkbox"
                      checked={collectionIds.includes(col.id)}
                      onChange={() => toggleCollection(col.id)}
                    />
                    <span>
                      {col.nameEn}
                      {col.isArchived
                        ? " (Archived)"
                        : !col.isVisible
                          ? " (Hidden)"
                          : ""}
                    </span>
                  </label>
                ))}
            </div>
          ) : (
            <div className="admin-empty-box">
              No collections exist yet — products can be saved and published without any collection assignment.
            </div>
          )}
          {fieldErrors.collectionIds ? (
            <span className="admin-field-error">{fieldErrors.collectionIds}</span>
          ) : null}
        </div>
      </section>

      {/* Section 3: Exclusive Inventory Source-of-Truth & Variants */}
      <section className="admin-panel" aria-label="Inventory and color variants">
        <div>
          <h2 className="admin-panel-title">Inventory &amp; Color Variants</h2>
          <p className="admin-panel-note">
            Exclusive source-of-truth design: inventory is tracked either at the product level (no variants) or per active color variant, never both.
          </p>
        </div>

        <div className="admin-mode-switch" role="radiogroup" aria-label="Inventory source of truth">
          <label className="admin-mode-option" data-selected={inventoryMode === "product"}>
            <input
              type="radio"
              name="inventoryMode"
              value="product"
              checked={inventoryMode === "product"}
              onChange={() => handleInventoryModeSwitch("product")}
            />
            <span>
              <strong>Standalone Product Inventory</strong>
              <small>No color variants — stock &amp; SKU live on this product.</small>
            </span>
          </label>

          <label className="admin-mode-option" data-selected={inventoryMode === "variants"}>
            <input
              type="radio"
              name="inventoryMode"
              value="variants"
              checked={inventoryMode === "variants"}
              onChange={() => handleInventoryModeSwitch("variants")}
            />
            <span>
              <strong>Variant-Level Inventory</strong>
              <small>Color variants track stock; product availability derives from active variants.</small>
            </span>
          </label>
        </div>

        {fieldErrors.inventoryMode ? (
          <span className="admin-field-error">{fieldErrors.inventoryMode}</span>
        ) : null}
        {fieldErrors.variants ? (
          <span className="admin-field-error">{fieldErrors.variants}</span>
        ) : null}

        {inventoryMode === "product" ? (
          <div className="admin-meta-grid">
            <div className="admin-field">
              <label htmlFor="product-sku" className="admin-label">
                Product SKU (Unique)
              </label>
              <input
                id="product-sku"
                name="sku"
                type="text"
                className="admin-input"
                placeholder="e.g. LB-TOTE-001"
                value={sku}
                onChange={(event) => setSku(event.target.value)}
              />
              {fieldErrors.sku ? (
                <span className="admin-field-error">{fieldErrors.sku}</span>
              ) : null}
            </div>

            <div className="admin-field">
              <label htmlFor="product-availability" className="admin-label">
                Availability Status
              </label>
              <select
                id="product-availability"
                name="availability"
                className="admin-input"
                value={availability}
                onChange={(event) => {
                  const nextAvail = event.target.value as AvailabilityStatus;
                  setAvailability(nextAvail);
                  if (nextAvail === "out_of_stock") {
                    setStockQuantity("0");
                  } else if (
                    (nextAvail === "in_stock" || nextAvail === "low_stock") &&
                    parseNonNegativeInt(stockQuantity, 0) <= 0
                  ) {
                    setStockQuantity("1");
                  }
                }}
              >
                {AVAILABILITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              {fieldErrors.availability ? (
                <span className="admin-field-error">{fieldErrors.availability}</span>
              ) : null}
            </div>

            <div className="admin-field">
              <label htmlFor="product-stock-qty" className="admin-label">
                Stock Quantity
              </label>
              <input
                id="product-stock-qty"
                name="stockQuantity"
                type="number"
                min={0}
                step={1}
                className="admin-input"
                value={stockQuantity}
                onChange={(event) => setStockQuantity(event.target.value)}
              />
              {fieldErrors.stockQuantity ? (
                <span className="admin-field-error">{fieldErrors.stockQuantity}</span>
              ) : null}
            </div>

            <div className="admin-field">
              <label htmlFor="product-low-stock-threshold" className="admin-label">
                Low-Stock Threshold
              </label>
              <input
                id="product-low-stock-threshold"
                name="lowStockThreshold"
                type="number"
                min={0}
                step={1}
                className="admin-input"
                value={lowStockThreshold}
                onChange={(event) => setLowStockThreshold(event.target.value)}
              />
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            <div className="admin-variant-summary-bar">
              <div className="admin-field" style={{ maxWidth: "18rem" }}>
                <label htmlFor="parent-product-sku" className="admin-label">
                  Optional Master SKU
                </label>
                <input
                  id="parent-product-sku"
                  name="sku"
                  type="text"
                  className="admin-input"
                  placeholder="Optional parent SKU"
                  value={sku}
                  onChange={(event) => setSku(event.target.value)}
                />
                {fieldErrors.sku ? (
                  <span className="admin-field-error">{fieldErrors.sku}</span>
                ) : null}
              </div>

              <div className="admin-derived-inventory-box">
                <span className="admin-label">Derived Product Availability</span>
                <div style={{ display: "flex", alignItems: "center", gap: "0.65rem", flexWrap: "wrap" }}>
                  <span
                    className="admin-status-pill"
                    data-tone={derivedVariantSummary.derivedAvailability}
                  >
                    {derivedVariantSummary.derivedAvailability}
                  </span>
                  <span style={{ fontSize: "0.84rem", color: "var(--espresso-soft)" }}>
                    {derivedVariantSummary.totalActiveStock} active units across{" "}
                    {derivedVariantSummary.activeCount} active variant
                    {derivedVariantSummary.activeCount === 1 ? "" : "s"} (product-level stock locked at 0)
                  </span>
                </div>
              </div>
            </div>

            <div className="admin-variant-list">
              {variants.map((variant, index) => (
                <div key={variant.clientId} className="admin-variant-card">
                  <div className="admin-variant-card-head">
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                      <span
                        className="swatch-dot"
                        style={{ backgroundColor: variant.colorHex }}
                      />
                      <strong>Variant #{index + 1}</strong>
                    </div>
                    <div className="admin-row-actions">
                      <label className="admin-checkbox-label">
                        <input
                          type="checkbox"
                          checked={variant.isActive}
                          onChange={(event) => {
                            const checked = event.target.checked;
                            setVariants((prev) =>
                              prev.map((row, idx) =>
                                idx === index ? { ...row, isActive: checked } : row,
                              ),
                            );
                          }}
                        />
                        <span>Active</span>
                      </label>
                      <button
                        type="button"
                        className="admin-btn-secondary"
                        disabled={index === 0}
                        onClick={() => handleMoveVariant(index, -1)}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        className="admin-btn-secondary"
                        disabled={index === variants.length - 1}
                        onClick={() => handleMoveVariant(index, 1)}
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        className="admin-btn-secondary"
                        onClick={() => handleRemoveVariant(variant.clientId)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>

                  <div className="admin-bilingual-grid">
                    <div className="admin-field">
                      <label className="admin-label">Color Name (EN) *</label>
                      <input
                        type="text"
                        className="admin-input"
                        value={variant.colorNameEn}
                        onChange={(event) => {
                          const val = event.target.value;
                          setVariants((prev) =>
                            prev.map((row, idx) =>
                              idx === index ? { ...row, colorNameEn: val } : row,
                            ),
                          );
                        }}
                      />
                      {fieldErrors[`variants.${index}.colorNameEn`] ? (
                        <span className="admin-field-error">
                          {fieldErrors[`variants.${index}.colorNameEn`]}
                        </span>
                      ) : null}
                    </div>

                    <div className="admin-field">
                      <label className="admin-label">Color Name (AR) *</label>
                      <input
                        type="text"
                        dir="rtl"
                        lang="ar"
                        className="admin-input"
                        value={variant.colorNameAr}
                        onChange={(event) => {
                          const val = event.target.value;
                          setVariants((prev) =>
                            prev.map((row, idx) =>
                              idx === index ? { ...row, colorNameAr: val } : row,
                            ),
                          );
                        }}
                      />
                      {fieldErrors[`variants.${index}.colorNameAr`] ? (
                        <span className="admin-field-error">
                          {fieldErrors[`variants.${index}.colorNameAr`]}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="admin-meta-grid">
                    <div className="admin-field">
                      <label className="admin-label">Color Hex *</label>
                      <div style={{ display: "flex", gap: "0.45rem", alignItems: "center" }}>
                        <input
                          type="color"
                          aria-label={`Variant ${index + 1} swatch picker`}
                          value={
                            /^#[0-9A-Fa-f]{6}$/.test(variant.colorHex)
                              ? variant.colorHex
                              : "#24201E"
                          }
                          onChange={(event) => {
                            const val = event.target.value.toUpperCase();
                            setVariants((prev) =>
                              prev.map((row, idx) =>
                                idx === index ? { ...row, colorHex: val } : row,
                              ),
                            );
                          }}
                          style={{ width: "2.4rem", height: "2.35rem", padding: 0, border: "none", background: "none" }}
                        />
                        <input
                          type="text"
                          className="admin-input"
                          value={variant.colorHex}
                          onChange={(event) => {
                            const val = event.target.value;
                            setVariants((prev) =>
                              prev.map((row, idx) =>
                                idx === index ? { ...row, colorHex: val } : row,
                              ),
                            );
                          }}
                        />
                      </div>
                      {fieldErrors[`variants.${index}.colorHex`] ? (
                        <span className="admin-field-error">
                          {fieldErrors[`variants.${index}.colorHex`]}
                        </span>
                      ) : null}
                    </div>

                    <div className="admin-field">
                      <label className="admin-label">Variant SKU</label>
                      <input
                        type="text"
                        className="admin-input"
                        value={variant.sku}
                        onChange={(event) => {
                          const val = event.target.value;
                          setVariants((prev) =>
                            prev.map((row, idx) =>
                              idx === index ? { ...row, sku: val } : row,
                            ),
                          );
                        }}
                      />
                      {fieldErrors[`variants.${index}.sku`] ? (
                        <span className="admin-field-error">
                          {fieldErrors[`variants.${index}.sku`]}
                        </span>
                      ) : null}
                    </div>

                    <div className="admin-field">
                      <label className="admin-label">Availability</label>
                      <select
                        className="admin-input"
                        value={variant.availability}
                        onChange={(event) => {
                          const nextAvail = event.target.value as AvailabilityStatus;
                          setVariants((prev) =>
                            prev.map((row, idx) => {
                              if (idx !== index) return row;
                              let nextStock = row.stockQuantity;
                              if (nextAvail === "out_of_stock") {
                                nextStock = "0";
                              } else if (
                                (nextAvail === "in_stock" ||
                                  nextAvail === "low_stock") &&
                                parseNonNegativeInt(row.stockQuantity, 0) <= 0
                              ) {
                                nextStock = "1";
                              }
                              return {
                                ...row,
                                availability: nextAvail,
                                stockQuantity: nextStock,
                              };
                            }),
                          );
                        }}
                      >
                        {AVAILABILITY_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="admin-field">
                      <label className="admin-label">Stock Quantity</label>
                      <input
                        type="number"
                        min={0}
                        step={1}
                        className="admin-input"
                        value={variant.stockQuantity}
                        onChange={(event) => {
                          const val = event.target.value;
                          setVariants((prev) =>
                            prev.map((row, idx) =>
                              idx === index ? { ...row, stockQuantity: val } : row,
                            ),
                          );
                        }}
                      />
                      {fieldErrors[`variants.${index}.stockQuantity`] ? (
                        <span className="admin-field-error">
                          {fieldErrors[`variants.${index}.stockQuantity`]}
                        </span>
                      ) : null}
                    </div>

                    <div className="admin-field">
                      <label className="admin-label">Low-Stock Threshold</label>
                      <input
                        type="number"
                        min={0}
                        step={1}
                        className="admin-input"
                        value={variant.lowStockThreshold}
                        onChange={(event) => {
                          const val = event.target.value;
                          setVariants((prev) =>
                            prev.map((row, idx) =>
                              idx === index
                                ? { ...row, lowStockThreshold: val }
                                : row,
                            ),
                          );
                        }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div>
              <button
                type="button"
                className="admin-btn-secondary"
                onClick={handleAddVariant}
              >
                + Add Color Variant
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Section 4: Product Image Upload, Cover Selection, Ordering & Removal */}
      <section className="admin-panel" aria-label="Product images">
        <div className="admin-page-head-row" style={{ marginBottom: 0 }}>
          <div>
            <h2 className="admin-panel-title">Product Images (ImageKit)</h2>
            <p className="admin-panel-note">
              Upload JPEG, PNG, WebP, or AVIF files up to {ADMIN_MAX_UPLOAD_MB} MB each. Choose a cover image, reorder gallery display, and optionally link images to color variants.
            </p>
          </div>
          <label className="admin-btn-secondary" style={{ cursor: uploadingImages ? "wait" : "pointer" }}>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              multiple
              disabled={uploadingImages}
              style={{ display: "none" }}
              onChange={(event) => {
                void handleImageUpload(event.target.files);
                event.target.value = "";
              }}
            />
            {uploadingImages ? "Uploading..." : "+ Upload Images"}
          </label>
        </div>

        {images.length > 0 ? (
          <div className="admin-gallery-grid">
            {images.map((img, index) => (
              <div key={img.mediaAssetId} className="admin-gallery-card">
                <div className="admin-gallery-media">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img.url} alt={img.altEn || img.fileName} />
                  {img.isPrimary ? (
                    <span className="admin-cover-badge">Cover Image</span>
                  ) : null}
                </div>

                <div className="admin-gallery-controls">
                  <div className="admin-row-actions">
                    <button
                      type="button"
                      className="admin-btn-secondary"
                      disabled={img.isPrimary}
                      onClick={() => handleSetPrimaryImage(index)}
                    >
                      {img.isPrimary ? "Primary Cover" : "Set as Cover"}
                    </button>
                    <button
                      type="button"
                      className="admin-btn-secondary"
                      disabled={index === 0}
                      onClick={() => handleMoveImage(index, -1)}
                    >
                      ←
                    </button>
                    <button
                      type="button"
                      className="admin-btn-secondary"
                      disabled={index === images.length - 1}
                      onClick={() => handleMoveImage(index, 1)}
                    >
                      →
                    </button>
                    <button
                      type="button"
                      className="admin-btn-danger"
                      onClick={() => void handleRemoveImage(index)}
                    >
                      Remove
                    </button>
                  </div>

                  {inventoryMode === "variants" && variants.length > 0 ? (
                    <div className="admin-field">
                      <label className="admin-label">Link to Variant</label>
                      <select
                        className="admin-input"
                        value={img.variantId}
                        onChange={(event) => {
                          const val = event.target.value;
                          setImages((prev) =>
                            prev.map((row, idx) =>
                              idx === index ? { ...row, variantId: val } : row,
                            ),
                          );
                        }}
                      >
                        <option value="">General Gallery (All Colors)</option>
                        {variants.map((v, vIdx) => (
                          <option key={v.clientId} value={v.clientId}>
                            {v.colorNameEn || `Variant #${vIdx + 1}`}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : null}

                  <div className="admin-bilingual-grid">
                    <div className="admin-field">
                      <label className="admin-label">Alt Text (EN)</label>
                      <input
                        type="text"
                        className="admin-input"
                        value={img.altEn}
                        onChange={(event) => {
                          const val = event.target.value;
                          setImages((prev) =>
                            prev.map((row, idx) =>
                              idx === index ? { ...row, altEn: val } : row,
                            ),
                          );
                        }}
                      />
                    </div>
                    <div className="admin-field">
                      <label className="admin-label">Alt Text (AR)</label>
                      <input
                        type="text"
                        dir="rtl"
                        lang="ar"
                        className="admin-input"
                        value={img.altAr}
                        onChange={(event) => {
                          const val = event.target.value;
                          setImages((prev) =>
                            prev.map((row, idx) =>
                              idx === index ? { ...row, altAr: val } : row,
                            ),
                          );
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="admin-empty-box">
            No product images attached yet. Upload images up to {ADMIN_MAX_UPLOAD_MB} MB each (storefront renders a placeholder until images are uploaded).
          </div>
        )}
      </section>

      {/* Section 5: Status & Save Action Bar */}
      <section className="admin-panel admin-submit-bar" aria-label="Save and status controls">
        <div className="admin-field" style={{ maxWidth: "15rem" }}>
          <label htmlFor="product-status-select" className="admin-label">
            Workflow Status
          </label>
          <select
            id="product-status-select"
            className="admin-input"
            value={status}
            onChange={(event) => setStatus(event.target.value as ProductStatus)}
          >
            <option value="draft">Draft (Hidden)</option>
            <option value="published">Published (Live)</option>
            <option value="archived">Archived (Hidden)</option>
          </select>
        </div>

        <div className="admin-header-actions">
          <button
            type="submit"
            className="button button-primary"
            disabled={submitting || uploadingImages}
          >
            {submitting
              ? "Saving..."
              : mode === "create"
                ? "Create Product"
                : "Save Changes"}
          </button>

          {status !== "published" ? (
            <button
              type="button"
              className="button button-outline"
              disabled={submitting || uploadingImages}
              onClick={() => void submitProduct("published")}
            >
              Save &amp; Publish
            </button>
          ) : (
            <button
              type="button"
              className="admin-btn-secondary"
              disabled={submitting || uploadingImages}
              onClick={() => void submitProduct("draft")}
            >
              Save as Draft (Unpublish)
            </button>
          )}

          {mode === "edit" && status !== "archived" ? (
            confirmArchive ? (
              <span className="admin-inline-confirm">
                <button
                  type="button"
                  className="admin-btn-danger"
                  disabled={submitting || uploadingImages}
                  onClick={() => void submitProduct("archived")}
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
                disabled={submitting || uploadingImages}
                onClick={() => setConfirmArchive(true)}
              >
                Archive Product
              </button>
            )
          ) : null}
        </div>
      </section>
    </form>
  );
}
