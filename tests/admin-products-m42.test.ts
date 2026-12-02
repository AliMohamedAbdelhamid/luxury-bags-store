import { describe, expect, it } from "vitest";
import { detectImageMagicMimeType } from "@/lib/admin/media";
import {
  deriveAggregateVariantAvailability,
  slugifyProductName,
  validateAdminProductPayload,
} from "@/lib/admin/product-validation";

describe("M4.2 product validation & exclusive inventory rules", () => {
  it("validates bilingual fields, optional collections, and standalone inventory consistency", () => {
    expect(slugifyProductName("Atelier Leather Tote 01!")).toBe("atelier-leather-tote-01");

    const invalidEmpty = validateAdminProductPayload({
      nameEn: "",
      nameAr: "",
      status: "draft",
      priceAmount: -5,
      inventoryMode: "product",
      availability: "in_stock",
      stockQuantity: 0,
      lowStockThreshold: 2,
    });
    expect(invalidEmpty.ok).toBe(false);
    if (!invalidEmpty.ok) {
      expect(invalidEmpty.fieldErrors.nameEn).toBeDefined();
      expect(invalidEmpty.fieldErrors.nameAr).toBeDefined();
      expect(invalidEmpty.fieldErrors.priceAmount).toBeDefined();
      expect(invalidEmpty.fieldErrors.stockQuantity).toBeDefined();
    }

    const outOfStockWithQty = validateAdminProductPayload({
      nameEn: "Mini Bag",
      nameAr: "حقيبة صغيرة",
      status: "draft",
      priceAmount: 3200,
      inventoryMode: "product",
      availability: "out_of_stock",
      stockQuantity: 3,
      lowStockThreshold: 2,
    });
    expect(outOfStockWithQty.ok).toBe(false);

    const validStandalone = validateAdminProductPayload({
      nameEn: "Atelier Structured Tote",
      nameAr: "حقيبة أتيليه المهندسة",
      status: "published",
      priceAmount: 4800,
      inventoryMode: "product",
      sku: "AT-001",
      availability: "in_stock",
      stockQuantity: 6,
      lowStockThreshold: 2,
      collectionIds: [],
      isFeatured: true,
      isBestSeller: false,
      isNewArrival: true,
    });
    expect(validStandalone.ok).toBe(true);
    if (validStandalone.ok) {
      expect(validStandalone.data.slug).toBe("atelier-structured-tote");
      expect(validStandalone.data.collectionIds).toEqual([]);
      expect(validStandalone.data.stockQuantity).toBe(6);
      expect(validStandalone.data.variants).toEqual([]);
    }
  });

  it("enforces exclusive variant-level inventory, single cover image, and intra-product SKU uniqueness", () => {
    const duplicateSkuResult = validateAdminProductPayload({
      nameEn: "Clutch Bag",
      nameAr: "حقيبة كلاتش",
      status: "draft",
      priceAmount: 2900,
      inventoryMode: "variants",
      sku: "CL-01",
      availability: "in_stock",
      stockQuantity: 99,
      lowStockThreshold: 2,
      variants: [
        {
          colorNameEn: "Espresso",
          colorNameAr: "إسبريسو",
          colorHex: "#24201e",
          sku: "cl-01",
          stockQuantity: 4,
          lowStockThreshold: 2,
          availability: "in_stock",
          isActive: true,
        },
      ],
    });
    expect(duplicateSkuResult.ok).toBe(false);
    if (!duplicateSkuResult.ok) {
      expect(duplicateSkuResult.fieldErrors["variants.0.sku"]).toBeDefined();
    }

    const validVariants = validateAdminProductPayload({
      nameEn: "Clutch Bag",
      nameAr: "حقيبة كلاتش",
      status: "published",
      priceAmount: 2900,
      inventoryMode: "variants",
      availability: "out_of_stock",
      stockQuantity: 50,
      lowStockThreshold: 2,
      variants: [
        {
          colorNameEn: "Burgundy",
          colorNameAr: "عنابي",
          colorHex: "#4a292d",
          sku: "CL-BG",
          stockQuantity: 0,
          lowStockThreshold: 2,
          availability: "out_of_stock",
          isActive: true,
        },
        {
          colorNameEn: "Taupe",
          colorNameAr: "توب",
          colorHex: "#795d50",
          sku: "CL-TP",
          stockQuantity: 1,
          lowStockThreshold: 2,
          availability: "low_stock",
          isActive: true,
        },
      ],
      images: [
        { mediaAssetId: "m-1", isPrimary: false },
        { mediaAssetId: "m-2", isPrimary: true },
        { mediaAssetId: "m-3", isPrimary: true },
      ],
    });

    expect(validVariants.ok).toBe(true);
    if (validVariants.ok) {
      // Standalone stock is zeroed so variant stock is exclusive source of truth.
      expect(validVariants.data.stockQuantity).toBe(0);
      expect(validVariants.data.availability).toBe("low_stock");
      expect(validVariants.data.variants[0]?.colorHex).toBe("#4A292D");
      expect(validVariants.data.images.map((i) => i.isPrimary)).toEqual([
        false,
        true,
        false,
      ]);
      expect(validVariants.data.images.map((i) => i.sortOrder)).toEqual([0, 1, 2]);
    }
  });

  it("derives aggregate variant availability accurately", () => {
    expect(
      deriveAggregateVariantAvailability([
        { isActive: true, availability: "out_of_stock" },
        { isActive: false, availability: "in_stock" },
      ]),
    ).toBe("out_of_stock");

    expect(
      deriveAggregateVariantAvailability([
        { isActive: true, availability: "made_to_order" },
        { isActive: true, availability: "low_stock" },
      ]),
    ).toBe("low_stock");
  });

  it("detects valid image magic bytes and rejects mismatched/spoofed payloads", () => {
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const jpgBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const fakeBytes = new TextEncoder().encode("not an image at all");

    expect(detectImageMagicMimeType(pngBytes)).toBe("image/png");
    expect(detectImageMagicMimeType(jpgBytes)).toBe("image/jpeg");
    expect(detectImageMagicMimeType(fakeBytes)).toBeNull();
  });
});
