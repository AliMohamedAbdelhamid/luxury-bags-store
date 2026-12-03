import { describe, expect, it } from "vitest";
import {
  computeAutomaticAvailability,
  validateInventoryAdjustmentPayload,
} from "@/lib/admin/inventory-validation";
import { doesGalleryUrlMatchMediaAsset } from "@/lib/admin/media";

describe("M4.4 inventory rules & media reference URL matching", () => {
  it("computes automatic availability from stock & threshold while preserving made_to_order", () => {
    expect(
      computeAutomaticAvailability({
        stockQuantity: 0,
        lowStockThreshold: 2,
        madeToOrder: false,
      }),
    ).toBe("out_of_stock");

    expect(
      computeAutomaticAvailability({
        stockQuantity: 1,
        lowStockThreshold: 2,
        madeToOrder: false,
      }),
    ).toBe("low_stock");

    expect(
      computeAutomaticAvailability({
        stockQuantity: 2,
        lowStockThreshold: 2,
        madeToOrder: false,
      }),
    ).toBe("low_stock");

    expect(
      computeAutomaticAvailability({
        stockQuantity: 3,
        lowStockThreshold: 2,
        madeToOrder: false,
      }),
    ).toBe("in_stock");

    // made_to_order is never overwritten regardless of numeric stock = 0 or > threshold
    expect(
      computeAutomaticAvailability({
        stockQuantity: 0,
        lowStockThreshold: 2,
        madeToOrder: true,
      }),
    ).toBe("made_to_order");

    expect(
      computeAutomaticAvailability({
        stockQuantity: 10,
        lowStockThreshold: 2,
        madeToOrder: true,
      }),
    ).toBe("made_to_order");
  });

  it("validates product-level and variant-level inventory adjustment payloads strictly", () => {
    const invalidNegative = validateInventoryAdjustmentPayload({
      mode: "product",
      stockQuantity: -1,
      lowStockThreshold: 2,
      madeToOrder: false,
    });
    expect(invalidNegative.ok).toBe(false);

    const invalidFraction = validateInventoryAdjustmentPayload({
      mode: "product",
      stockQuantity: 1.5,
      lowStockThreshold: 2,
      madeToOrder: false,
    });
    expect(invalidFraction.ok).toBe(false);

    const validProduct = validateInventoryAdjustmentPayload({
      mode: "product",
      stockQuantity: 2,
      lowStockThreshold: 5,
      madeToOrder: false,
    });
    expect(validProduct.ok).toBe(true);
    if (validProduct.ok && validProduct.mode === "product") {
      expect(validProduct.data.availability).toBe("low_stock");
    }

    const dupVariants = validateInventoryAdjustmentPayload({
      mode: "variants",
      variants: [
        { variantId: "v-1", stockQuantity: 2, lowStockThreshold: 1, madeToOrder: false },
        { variantId: "v-1", stockQuantity: 3, lowStockThreshold: 1, madeToOrder: false },
      ],
    });
    expect(dupVariants.ok).toBe(false);
  });

  it("matches exact, transformed, and relative URLs in Instagram gallery checks accurately", () => {
    const asset = {
      url: "https://ik.imagekit.io/demo-store/products/atelier-bag.webp",
      filePath: "/products/atelier-bag.webp",
    };

    expect(
      doesGalleryUrlMatchMediaAsset(
        "https://ik.imagekit.io/demo-store/products/atelier-bag.webp",
        asset,
      ),
    ).toBe(true);

    expect(
      doesGalleryUrlMatchMediaAsset(
        "https://ik.imagekit.io/demo-store/products/atelier-bag.webp?tr=w-800,q-80",
        asset,
      ),
    ).toBe(true);

    expect(
      doesGalleryUrlMatchMediaAsset(
        "https://ik.imagekit.io/demo-store/tr:w-600,f-auto/products/atelier-bag.webp",
        asset,
      ),
    ).toBe(true);

    expect(
      doesGalleryUrlMatchMediaAsset("/products/atelier-bag.webp", asset),
    ).toBe(true);

    expect(
      doesGalleryUrlMatchMediaAsset(
        "https://ik.imagekit.io/demo-store/products/different-bag.webp",
        asset,
      ),
    ).toBe(false);

    expect(
      doesGalleryUrlMatchMediaAsset(
        "https://evil.example/products/atelier-bag.webp",
        asset,
      ),
    ).toBe(false);
  });
});
