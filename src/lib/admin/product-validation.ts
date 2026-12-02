import {
  AVAILABILITY_STATUSES,
  PRODUCT_STATUSES,
  type AvailabilityStatus,
  type ProductStatus,
} from "@/db/schema/catalog";

export const INVENTORY_MODES = ["product", "variants"] as const;
export type InventoryMode = (typeof INVENTORY_MODES)[number];

export const MAX_PRODUCT_IMAGES = 20;
export const MAX_PRODUCT_VARIANTS = 25;

export interface AdminProductVariantInput {
  id?: string | null;
  colorNameEn: string;
  colorNameAr: string;
  colorHex: string;
  sku?: string | null;
  stockQuantity: number;
  lowStockThreshold: number;
  availability: AvailabilityStatus;
  sortOrder?: number;
  isActive: boolean;
}

export interface AdminProductImageInput {
  id?: string | null;
  mediaAssetId: string;
  variantId?: string | null;
  altEn?: string | null;
  altAr?: string | null;
  sortOrder?: number;
  isPrimary: boolean;
}

export interface AdminProductInput {
  nameEn: string;
  nameAr: string;
  slug?: string | null;
  sku?: string | null;
  status: ProductStatus;
  category?: string | null;
  descriptionEn?: string | null;
  descriptionAr?: string | null;
  materialEn?: string | null;
  materialAr?: string | null;
  dimensionsEn?: string | null;
  dimensionsAr?: string | null;
  priceAmount: number;
  isFeatured: boolean;
  isBestSeller: boolean;
  isNewArrival: boolean;
  inventoryMode: InventoryMode;
  availability: AvailabilityStatus;
  stockQuantity: number;
  lowStockThreshold: number;
  sortOrder?: number;
  collectionIds?: string[];
  variants?: AdminProductVariantInput[];
  images?: AdminProductImageInput[];
}

export interface NormalizedProductVariant {
  id: string | null;
  colorNameEn: string;
  colorNameAr: string;
  colorHex: string;
  sku: string | null;
  stockQuantity: number;
  lowStockThreshold: number;
  availability: AvailabilityStatus;
  sortOrder: number;
  isActive: boolean;
}

export interface NormalizedProductImage {
  id: string | null;
  mediaAssetId: string;
  variantId: string | null;
  altEn: string | null;
  altAr: string | null;
  sortOrder: number;
  isPrimary: boolean;
}

export interface NormalizedAdminProductPayload {
  nameEn: string;
  nameAr: string;
  slug: string;
  sku: string | null;
  status: ProductStatus;
  category: string | null;
  descriptionEn: string;
  descriptionAr: string;
  materialEn: string | null;
  materialAr: string | null;
  dimensionsEn: string | null;
  dimensionsAr: string | null;
  priceAmount: number;
  isFeatured: boolean;
  isBestSeller: boolean;
  isNewArrival: boolean;
  inventoryMode: InventoryMode;
  availability: AvailabilityStatus;
  stockQuantity: number;
  lowStockThreshold: number;
  sortOrder: number;
  collectionIds: string[];
  variants: NormalizedProductVariant[];
  images: NormalizedProductImage[];
}

export type ProductValidationResult =
  | { ok: true; data: NormalizedAdminProductPayload }
  | { ok: false; message: string; fieldErrors: Record<string, string> };

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SKU_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const HEX_PATTERN = /^#[0-9A-Fa-f]{6}$/;

export function slugifyProductName(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

export function normalizeSku(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") {
    return null;
  }
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeOptionalText(
  raw: string | null | undefined,
  maxLength: number,
  fieldKey: string,
  fieldLabel: string,
  fieldErrors: Record<string, string>,
): string | null {
  if (typeof raw !== "string") {
    return null;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  if (trimmed.length > maxLength) {
    fieldErrors[fieldKey] = `${fieldLabel} must be at most ${maxLength} characters.`;
  }
  return trimmed;
}

export function validateAvailabilityAndStock(
  availability: AvailabilityStatus,
  stockQuantity: number,
  lowStockThreshold: number,
): string | null {
  if (!Number.isInteger(stockQuantity) || stockQuantity < 0) {
    return "Stock quantity must be a whole number 0 or greater.";
  }
  if (!Number.isInteger(lowStockThreshold) || lowStockThreshold < 0) {
    return "Low-stock threshold must be a whole number 0 or greater.";
  }

  if (availability === "out_of_stock" && stockQuantity > 0) {
    return "Out-of-stock status requires stock quantity to be 0.";
  }
  if (availability === "in_stock" && stockQuantity <= 0) {
    return "In-stock status requires stock quantity greater than 0.";
  }
  if (availability === "low_stock" && stockQuantity <= 0) {
    return "Low-stock status requires stock quantity greater than 0 (use Out of Stock for 0).";
  }

  return null;
}

/**
 * Derives aggregate product-level availability exclusively from active variants.
 */
export function deriveAggregateVariantAvailability(
  variants: ReadonlyArray<{ isActive: boolean; availability: AvailabilityStatus }>,
): AvailabilityStatus {
  const active = variants.filter((variant) => variant.isActive);
  if (active.length === 0) {
    return "out_of_stock";
  }
  if (active.some((variant) => variant.availability === "in_stock")) {
    return "in_stock";
  }
  if (active.some((variant) => variant.availability === "low_stock")) {
    return "low_stock";
  }
  if (active.some((variant) => variant.availability === "made_to_order")) {
    return "made_to_order";
  }
  return "out_of_stock";
}

export function isProductLowStock(input: {
  status: ProductStatus;
  availability: AvailabilityStatus;
  stockQuantity: number;
  lowStockThreshold: number;
  variants?: ReadonlyArray<{
    isActive: boolean;
    availability: AvailabilityStatus;
    stockQuantity: number;
    lowStockThreshold: number;
  }>;
}): boolean {
  if (input.status === "archived") {
    return false;
  }

  const variants = input.variants ?? [];
  if (variants.length > 0) {
    return variants.some(
      (variant) =>
        variant.isActive &&
        variant.availability !== "made_to_order" &&
        (variant.stockQuantity <= variant.lowStockThreshold ||
          variant.availability === "low_stock" ||
          variant.availability === "out_of_stock"),
    );
  }

  if (input.availability === "made_to_order") {
    return false;
  }
  return (
    input.stockQuantity <= input.lowStockThreshold ||
    input.availability === "low_stock" ||
    input.availability === "out_of_stock"
  );
}

export function validateAdminProductPayload(
  rawInput: unknown,
): ProductValidationResult {
  if (!rawInput || typeof rawInput !== "object") {
    return {
      ok: false,
      message: "Invalid product payload.",
      fieldErrors: {},
    };
  }

  const input = rawInput as Partial<AdminProductInput>;
  const fieldErrors: Record<string, string> = {};

  const nameEn = typeof input.nameEn === "string" ? input.nameEn.trim() : "";
  const nameAr = typeof input.nameAr === "string" ? input.nameAr.trim() : "";

  if (!nameEn) {
    fieldErrors.nameEn = "English product name is required.";
  } else if (nameEn.length > 200) {
    fieldErrors.nameEn = "English product name must be at most 200 characters.";
  }

  if (!nameAr) {
    fieldErrors.nameAr = "Arabic product name is required.";
  } else if (nameAr.length > 200) {
    fieldErrors.nameAr = "Arabic product name must be at most 200 characters.";
  }

  const rawSlug =
    typeof input.slug === "string" && input.slug.trim().length > 0
      ? input.slug.trim().toLowerCase()
      : slugifyProductName(nameEn);

  if (!rawSlug) {
    fieldErrors.slug = "URL slug is required.";
  } else if (rawSlug.length > 140 || !SLUG_PATTERN.test(rawSlug)) {
    fieldErrors.slug =
      "Slug must contain lowercase letters, numbers, and single hyphens only.";
  }

  const status = input.status ?? "draft";
  if (!(PRODUCT_STATUSES as readonly string[]).includes(status)) {
    fieldErrors.status = "Invalid product status.";
  }

  const priceAmount = Number(input.priceAmount);
  if (!Number.isInteger(priceAmount) || priceAmount < 0) {
    fieldErrors.priceAmount = "Price must be a whole number 0 or greater.";
  }

  const sortOrder =
    input.sortOrder === undefined || input.sortOrder === null
      ? 0
      : Number(input.sortOrder);
  if (!Number.isInteger(sortOrder) || sortOrder < -10000 || sortOrder > 100000) {
    fieldErrors.sortOrder = "Sort order must be a valid integer.";
  }

  const descriptionEn =
    typeof input.descriptionEn === "string" ? input.descriptionEn.trim() : "";
  const descriptionAr =
    typeof input.descriptionAr === "string" ? input.descriptionAr.trim() : "";

  if (descriptionEn.length > 5000) {
    fieldErrors.descriptionEn = "English description must be at most 5000 characters.";
  }
  if (descriptionAr.length > 5000) {
    fieldErrors.descriptionAr = "Arabic description must be at most 5000 characters.";
  }

  const category = normalizeOptionalText(
    input.category,
    100,
    "category",
    "Category",
    fieldErrors,
  );
  const materialEn = normalizeOptionalText(
    input.materialEn,
    300,
    "materialEn",
    "English material",
    fieldErrors,
  );
  const materialAr = normalizeOptionalText(
    input.materialAr,
    300,
    "materialAr",
    "Arabic material",
    fieldErrors,
  );
  const dimensionsEn = normalizeOptionalText(
    input.dimensionsEn,
    300,
    "dimensionsEn",
    "English dimensions",
    fieldErrors,
  );
  const dimensionsAr = normalizeOptionalText(
    input.dimensionsAr,
    300,
    "dimensionsAr",
    "Arabic dimensions",
    fieldErrors,
  );

  const inventoryMode: InventoryMode =
    input.inventoryMode === "variants" ? "variants" : "product";
  if (
    input.inventoryMode !== undefined &&
    !(INVENTORY_MODES as readonly string[]).includes(input.inventoryMode)
  ) {
    fieldErrors.inventoryMode = "Invalid inventory mode.";
  }

  const productSku = normalizeSku(input.sku);
  if (productSku && !SKU_PATTERN.test(productSku)) {
    fieldErrors.sku =
      "SKU may only contain letters, numbers, dots, underscores, and hyphens (max 64 characters).";
  }

  const seenSkus = new Map<string, string>();
  if (productSku) {
    seenSkus.set(productSku.toLowerCase(), "sku");
  }

  const rawVariants = Array.isArray(input.variants) ? input.variants : [];
  if (inventoryMode === "product" && rawVariants.length > 0) {
    fieldErrors.inventoryMode =
      "Standalone inventory mode cannot contain variants. Switch to Variant-level inventory or remove variants.";
  }
  if (inventoryMode === "variants" && rawVariants.length === 0) {
    fieldErrors.variants =
      "Add at least one color variant or switch to standalone product inventory.";
  }
  if (rawVariants.length > MAX_PRODUCT_VARIANTS) {
    fieldErrors.variants = `A product may have at most ${MAX_PRODUCT_VARIANTS} variants.`;
  }

  const normalizedVariants: NormalizedProductVariant[] = [];
  if (inventoryMode === "variants") {
    rawVariants.forEach((variant, index) => {
      const colorNameEn =
        typeof variant.colorNameEn === "string" ? variant.colorNameEn.trim() : "";
      const colorNameAr =
        typeof variant.colorNameAr === "string" ? variant.colorNameAr.trim() : "";
      const colorHexRaw =
        typeof variant.colorHex === "string" ? variant.colorHex.trim() : "";
      const variantSku = normalizeSku(variant.sku);
      const stockQuantity = Number(variant.stockQuantity ?? 0);
      const lowStockThreshold = Number(variant.lowStockThreshold ?? 2);
      const availability = (variant.availability ?? "in_stock") as AvailabilityStatus;
      const isActive = variant.isActive !== false;

      if (!colorNameEn) {
        fieldErrors[`variants.${index}.colorNameEn`] =
          "English color name is required.";
      } else if (colorNameEn.length > 100) {
        fieldErrors[`variants.${index}.colorNameEn`] =
          "English color name must be at most 100 characters.";
      }

      if (!colorNameAr) {
        fieldErrors[`variants.${index}.colorNameAr`] =
          "Arabic color name is required.";
      } else if (colorNameAr.length > 100) {
        fieldErrors[`variants.${index}.colorNameAr`] =
          "Arabic color name must be at most 100 characters.";
      }

      if (!HEX_PATTERN.test(colorHexRaw)) {
        fieldErrors[`variants.${index}.colorHex`] =
          "Color hex must be a valid #RRGGBB value.";
      }

      if (variantSku && !SKU_PATTERN.test(variantSku)) {
        fieldErrors[`variants.${index}.sku`] =
          "Variant SKU may only use letters, numbers, dots, underscores, and hyphens.";
      } else if (variantSku) {
        const key = variantSku.toLowerCase();
        const existingKey = seenSkus.get(key);
        if (existingKey) {
          fieldErrors[`variants.${index}.sku`] =
            "Duplicate SKU found within this product.";
        } else {
          seenSkus.set(key, `variants.${index}.sku`);
        }
      }

      if (!(AVAILABILITY_STATUSES as readonly string[]).includes(availability)) {
        fieldErrors[`variants.${index}.availability`] =
          "Invalid variant availability status.";
      } else {
        const consistencyError = validateAvailabilityAndStock(
          availability,
          stockQuantity,
          lowStockThreshold,
        );
        if (consistencyError) {
          fieldErrors[`variants.${index}.stockQuantity`] = consistencyError;
        }
      }

      normalizedVariants.push({
        id:
          typeof variant.id === "string" && variant.id.trim().length > 0
            ? variant.id.trim()
            : null,
        colorNameEn,
        colorNameAr,
        colorHex: colorHexRaw.toUpperCase(),
        sku: variantSku,
        stockQuantity: Number.isInteger(stockQuantity) ? stockQuantity : 0,
        lowStockThreshold: Number.isInteger(lowStockThreshold)
          ? lowStockThreshold
          : 2,
        availability,
        sortOrder: index,
        isActive,
      });
    });

    if (
      normalizedVariants.length > 0 &&
      !normalizedVariants.some((variant) => variant.isActive)
    ) {
      fieldErrors.variants =
        "At least one variant must remain active when using variant-level inventory.";
    }
  }

  let productAvailability = (input.availability ?? "in_stock") as AvailabilityStatus;
  let productStockQuantity = Number(input.stockQuantity ?? 0);
  let productLowStockThreshold = Number(input.lowStockThreshold ?? 2);

  if (inventoryMode === "product") {
    if (!(AVAILABILITY_STATUSES as readonly string[]).includes(productAvailability)) {
      fieldErrors.availability = "Invalid product availability status.";
    } else {
      const consistencyError = validateAvailabilityAndStock(
        productAvailability,
        productStockQuantity,
        productLowStockThreshold,
      );
      if (consistencyError) {
        fieldErrors.stockQuantity = consistencyError;
      }
    }
  } else {
    // Exclusive source of truth: variant-mode clears standalone stock so stock is never double-counted.
    productStockQuantity = 0;
    productLowStockThreshold = 2;
    productAvailability = deriveAggregateVariantAvailability(normalizedVariants);
  }

  const rawCollections = Array.isArray(input.collectionIds)
    ? input.collectionIds
    : [];
  const collectionIds = Array.from(
    new Set(
      rawCollections
        .filter((value): value is string => typeof value === "string")
        .map((value) => value.trim())
        .filter(Boolean),
    ),
  );

  const rawImages = Array.isArray(input.images) ? input.images : [];
  if (rawImages.length > MAX_PRODUCT_IMAGES) {
    fieldErrors.images = `A product may have at most ${MAX_PRODUCT_IMAGES} images.`;
  }

  const normalizedImages: NormalizedProductImage[] = [];
  const seenMediaAssetIds = new Set<string>();
  rawImages.forEach((img, index) => {
    const mediaAssetId =
      typeof img.mediaAssetId === "string" ? img.mediaAssetId.trim() : "";
    if (!mediaAssetId) {
      fieldErrors[`images.${index}.mediaAssetId`] = "Media asset reference is required.";
      return;
    }
    if (seenMediaAssetIds.has(mediaAssetId)) {
      return;
    }
    seenMediaAssetIds.add(mediaAssetId);

    const altEn = normalizeOptionalText(
      img.altEn,
      250,
      `images.${index}.altEn`,
      "Image English alt text",
      fieldErrors,
    );
    const altAr = normalizeOptionalText(
      img.altAr,
      250,
      `images.${index}.altAr`,
      "Image Arabic alt text",
      fieldErrors,
    );

    normalizedImages.push({
      id: typeof img.id === "string" && img.id.trim().length > 0 ? img.id.trim() : null,
      mediaAssetId,
      variantId:
        typeof img.variantId === "string" && img.variantId.trim().length > 0
          ? img.variantId.trim()
          : null,
      altEn,
      altAr,
      sortOrder: normalizedImages.length,
      isPrimary: Boolean(img.isPrimary),
    });
  });

  if (normalizedImages.length > 0) {
    let foundPrimary = false;
    for (const img of normalizedImages) {
      if (img.isPrimary && !foundPrimary) {
        foundPrimary = true;
      } else {
        img.isPrimary = false;
      }
    }
    if (!foundPrimary && normalizedImages[0]) {
      normalizedImages[0].isPrimary = true;
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      message: "Please review the highlighted validation errors.",
      fieldErrors,
    };
  }

  return {
    ok: true,
    data: {
      nameEn,
      nameAr,
      slug: rawSlug,
      sku: productSku,
      status: status as ProductStatus,
      category,
      descriptionEn,
      descriptionAr,
      materialEn,
      materialAr,
      dimensionsEn,
      dimensionsAr,
      priceAmount,
      isFeatured: Boolean(input.isFeatured),
      isBestSeller: Boolean(input.isBestSeller),
      isNewArrival: Boolean(input.isNewArrival),
      inventoryMode,
      availability: productAvailability,
      stockQuantity: productStockQuantity,
      lowStockThreshold: productLowStockThreshold,
      sortOrder,
      collectionIds,
      variants: normalizedVariants,
      images: normalizedImages,
    },
  };
}
