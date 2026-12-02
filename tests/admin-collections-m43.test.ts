import { describe, expect, it } from "vitest";
import {
  slugifyCollectionName,
  validateAdminCollectionPayload,
} from "@/lib/admin/collection-validation";

describe("M4.3 collection validation", () => {
  it("validates bilingual EN/AR names, slug generation, optional imagery, and empty product assignments", () => {
    expect(slugifyCollectionName("Signature Silhouettes (2026)!")).toBe(
      "signature-silhouettes-2026",
    );

    const invalid = validateAdminCollectionPayload({
      nameEn: "",
      nameAr: "",
      slug: "Bad Slug!!",
      isVisible: true,
    });
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.fieldErrors.nameEn).toBeDefined();
      expect(invalid.fieldErrors.nameAr).toBeDefined();
      expect(invalid.fieldErrors.slug).toBeDefined();
    }

    const validEmptyCollection = validateAdminCollectionPayload({
      nameEn: "Atelier Heritage",
      nameAr: "تراث أتيليه",
      descriptionEn: "Timeless crafted daily pieces.",
      descriptionAr: "قطع يومية مصنوعة بإتقان.",
      isVisible: false,
      productIds: [],
    });

    expect(validEmptyCollection.ok).toBe(true);
    if (validEmptyCollection.ok) {
      expect(validEmptyCollection.data.slug).toBe("atelier-heritage");
      expect(validEmptyCollection.data.coverMediaId).toBeNull();
      expect(validEmptyCollection.data.bannerMediaId).toBeNull();
      expect(validEmptyCollection.data.productIds).toEqual([]);
      expect(validEmptyCollection.data.isVisible).toBe(false);
    }
  });

  it("deduplicates product assignments while preserving order", () => {
    const result = validateAdminCollectionPayload({
      nameEn: "Evening Edit",
      nameAr: "إصدار السهرة",
      slug: "evening-edit",
      sortOrder: 3,
      isVisible: true,
      coverMediaId: "media-cover",
      bannerMediaId: "media-banner",
      productIds: ["p-2", "p-1", "p-2", "  "],
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.productIds).toEqual(["p-2", "p-1"]);
      expect(result.data.sortOrder).toBe(3);
      expect(result.data.coverMediaId).toBe("media-cover");
      expect(result.data.bannerMediaId).toBe("media-banner");
    }
  });
});
