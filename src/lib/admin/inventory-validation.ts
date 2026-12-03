import type { AvailabilityStatus } from "@/db/schema/catalog";

export type InventorySourceOfTruth = "product" | "variants";

export interface InventoryStateInput {
  stockQuantity: number;
  lowStockThreshold: number;
  madeToOrder: boolean;
}

export interface NormalizedVariantInventoryPatch {
  variantId: string;
  stockQuantity: number;
  lowStockThreshold: number;
  madeToOrder: boolean;
  availability: AvailabilityStatus;
}

export type InventoryPatchValidationResult =
  | {
      ok: true;
      mode: "product";
      data: {
        stockQuantity: number;
        lowStockThreshold: number;
        madeToOrder: boolean;
        availability: AvailabilityStatus;
      };
    }
  | {
      ok: true;
      mode: "variants";
      variants: NormalizedVariantInventoryPatch[];
    }
  | {
      ok: false;
      message: string;
      fieldErrors: Record<string, string>;
    };

/**
 * Computes product or variant availability under the mandatory M4.4 rules:
 * - `made_to_order` is preserved and never overwritten by stock calculations.
 * - stock = 0 -> `out_of_stock`
 * - 1 <= stock <= lowStockThreshold -> `low_stock`
 * - stock > lowStockThreshold -> `in_stock`
 */
export function computeAutomaticAvailability(
  input: InventoryStateInput,
): AvailabilityStatus {
  if (input.madeToOrder) {
    return "made_to_order";
  }
  if (input.stockQuantity <= 0) {
    return "out_of_stock";
  }
  if (input.stockQuantity <= input.lowStockThreshold) {
    return "low_stock";
  }
  return "in_stock";
}

export function isInventoryItemLowOrOut(input: {
  availability: AvailabilityStatus;
  stockQuantity: number;
  lowStockThreshold: number;
}): boolean {
  if (input.availability === "made_to_order") {
    return false;
  }
  return (
    input.availability === "low_stock" ||
    input.availability === "out_of_stock" ||
    input.stockQuantity <= input.lowStockThreshold
  );
}

export function validateInventoryAdjustmentPayload(
  rawInput: unknown,
): InventoryPatchValidationResult {
  if (!rawInput || typeof rawInput !== "object") {
    return {
      ok: false,
      message: "Invalid inventory adjustment payload.",
      fieldErrors: {},
    };
  }

  const input = rawInput as Record<string, unknown>;
  const fieldErrors: Record<string, string> = {};

  if (input.mode === "product") {
    const stockQuantity = Number(input.stockQuantity);
    const lowStockThreshold = Number(input.lowStockThreshold ?? 2);
    const madeToOrder = Boolean(input.madeToOrder);

    if (!Number.isInteger(stockQuantity) || stockQuantity < 0 || stockQuantity > 1000000) {
      fieldErrors.stockQuantity =
        "Stock quantity must be a whole number 0 or greater.";
    }
    if (
      !Number.isInteger(lowStockThreshold) ||
      lowStockThreshold < 0 ||
      lowStockThreshold > 100000
    ) {
      fieldErrors.lowStockThreshold =
        "Low-stock threshold must be a whole number 0 or greater.";
    }

    if (Object.keys(fieldErrors).length > 0) {
      return {
        ok: false,
        message: "Please fix the highlighted inventory values.",
        fieldErrors,
      };
    }

    return {
      ok: true,
      mode: "product",
      data: {
        stockQuantity,
        lowStockThreshold,
        madeToOrder,
        availability: computeAutomaticAvailability({
          stockQuantity,
          lowStockThreshold,
          madeToOrder,
        }),
      },
    };
  }

  if (input.mode === "variants") {
    if (!Array.isArray(input.variants) || input.variants.length === 0) {
      return {
        ok: false,
        message: "At least one variant adjustment is required.",
        fieldErrors: { variants: "Provide at least one active variant update." },
      };
    }

    const normalizedVariants: NormalizedVariantInventoryPatch[] = [];
    const seenIds = new Set<string>();

    input.variants.forEach((rawVariant, index) => {
      if (!rawVariant || typeof rawVariant !== "object") {
        fieldErrors[`variants.${index}`] = "Invalid variant update entry.";
        return;
      }

      const v = rawVariant as Record<string, unknown>;
      const variantId =
        typeof v.variantId === "string" ? v.variantId.trim() : "";
      const stockQuantity = Number(v.stockQuantity);
      const lowStockThreshold = Number(v.lowStockThreshold ?? 2);
      const madeToOrder = Boolean(v.madeToOrder);

      if (!variantId) {
        fieldErrors[`variants.${index}.variantId`] = "Variant ID is required.";
      } else if (seenIds.has(variantId)) {
        fieldErrors[`variants.${index}.variantId`] = "Duplicate variant ID.";
      } else {
        seenIds.add(variantId);
      }

      if (
        !Number.isInteger(stockQuantity) ||
        stockQuantity < 0 ||
        stockQuantity > 1000000
      ) {
        fieldErrors[`variants.${index}.stockQuantity`] =
          "Stock quantity must be a whole number 0 or greater.";
      }
      if (
        !Number.isInteger(lowStockThreshold) ||
        lowStockThreshold < 0 ||
        lowStockThreshold > 100000
      ) {
        fieldErrors[`variants.${index}.lowStockThreshold`] =
          "Low-stock threshold must be a whole number 0 or greater.";
      }

      normalizedVariants.push({
        variantId,
        stockQuantity,
        lowStockThreshold,
        madeToOrder,
        availability: computeAutomaticAvailability({
          stockQuantity: Number.isInteger(stockQuantity) ? stockQuantity : 0,
          lowStockThreshold: Number.isInteger(lowStockThreshold)
            ? lowStockThreshold
            : 2,
          madeToOrder,
        }),
      });
    });

    if (Object.keys(fieldErrors).length > 0) {
      return {
        ok: false,
        message: "Please fix the highlighted variant inventory values.",
        fieldErrors,
      };
    }

    return {
      ok: true,
      mode: "variants",
      variants: normalizedVariants,
    };
  }

  return {
    ok: false,
    message: "Inventory update mode must be 'product' or 'variants'.",
    fieldErrors: { mode: "Invalid inventory mode." },
  };
}
