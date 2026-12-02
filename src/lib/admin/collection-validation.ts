export interface AdminCollectionInput {
  nameEn: string;
  nameAr: string;
  slug?: string | null;
  descriptionEn?: string | null;
  descriptionAr?: string | null;
  coverMediaId?: string | null;
  bannerMediaId?: string | null;
  sortOrder?: number;
  isVisible: boolean;
  productIds?: string[];
}

export interface NormalizedAdminCollectionPayload {
  nameEn: string;
  nameAr: string;
  slug: string;
  descriptionEn: string | null;
  descriptionAr: string | null;
  coverMediaId: string | null;
  bannerMediaId: string | null;
  sortOrder: number;
  isVisible: boolean;
  productIds: string[];
}

export type CollectionValidationResult =
  | { ok: true; data: NormalizedAdminCollectionPayload }
  | { ok: false; message: string; fieldErrors: Record<string, string> };

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function slugifyCollectionName(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

function normalizeOptionalString(
  raw: unknown,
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

export function validateAdminCollectionPayload(
  rawInput: unknown,
): CollectionValidationResult {
  if (!rawInput || typeof rawInput !== "object") {
    return {
      ok: false,
      message: "Invalid collection payload.",
      fieldErrors: {},
    };
  }

  const input = rawInput as Partial<AdminCollectionInput>;
  const fieldErrors: Record<string, string> = {};

  const nameEn = typeof input.nameEn === "string" ? input.nameEn.trim() : "";
  const nameAr = typeof input.nameAr === "string" ? input.nameAr.trim() : "";

  if (!nameEn) {
    fieldErrors.nameEn = "English collection name is required.";
  } else if (nameEn.length > 200) {
    fieldErrors.nameEn = "English collection name must be at most 200 characters.";
  }

  if (!nameAr) {
    fieldErrors.nameAr = "Arabic collection name is required.";
  } else if (nameAr.length > 200) {
    fieldErrors.nameAr = "Arabic collection name must be at most 200 characters.";
  }

  const rawSlug =
    typeof input.slug === "string" && input.slug.trim().length > 0
      ? input.slug.trim().toLowerCase()
      : slugifyCollectionName(nameEn);

  if (!rawSlug) {
    fieldErrors.slug = "URL slug is required.";
  } else if (rawSlug.length > 140 || !SLUG_PATTERN.test(rawSlug)) {
    fieldErrors.slug =
      "Slug must contain lowercase letters, numbers, and single hyphens only.";
  }

  const descriptionEn = normalizeOptionalString(
    input.descriptionEn,
    3000,
    "descriptionEn",
    "English description",
    fieldErrors,
  );
  const descriptionAr = normalizeOptionalString(
    input.descriptionAr,
    3000,
    "descriptionAr",
    "Arabic description",
    fieldErrors,
  );

  const coverMediaId =
    typeof input.coverMediaId === "string" && input.coverMediaId.trim().length > 0
      ? input.coverMediaId.trim()
      : null;
  const bannerMediaId =
    typeof input.bannerMediaId === "string" && input.bannerMediaId.trim().length > 0
      ? input.bannerMediaId.trim()
      : null;

  const sortOrder =
    input.sortOrder === undefined || input.sortOrder === null
      ? 0
      : Number(input.sortOrder);
  if (!Number.isInteger(sortOrder) || sortOrder < -10000 || sortOrder > 100000) {
    fieldErrors.sortOrder = "Sort order must be a valid integer.";
  }

  const rawProductIds = Array.isArray(input.productIds) ? input.productIds : [];
  const productIds = Array.from(
    new Set(
      rawProductIds
        .filter((value): value is string => typeof value === "string")
        .map((value) => value.trim())
        .filter(Boolean),
    ),
  );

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
      descriptionEn,
      descriptionAr,
      coverMediaId,
      bannerMediaId,
      sortOrder,
      isVisible: Boolean(input.isVisible),
      productIds,
    },
  };
}
