import "server-only";

import { asc, desc, eq } from "drizzle-orm";
import type { AppDatabase } from "@/db";
import {
  products,
  productVariants,
  type AvailabilityStatus,
  type ProductStatus,
} from "@/db/schema";
import {
  isInventoryItemLowOrOut,
  type InventorySourceOfTruth,
  validateInventoryAdjustmentPayload,
} from "./inventory-validation";
import { deriveAggregateVariantAvailability } from "./product-validation";

export class AdminInventoryServiceError extends Error {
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
    this.name = "AdminInventoryServiceError";
    this.code = code;
    this.statusCode = statusCode;
    this.fieldErrors = fieldErrors;
  }
}

export type AdminInventoryStatusFilter = AvailabilityStatus | "all";
export type AdminInventorySourceFilter = InventorySourceOfTruth | "all";
export type AdminInventoryProductScope = "active" | "archived" | "all";
export type AdminInventorySortKey =
  | "stock_asc"
  | "stock_desc"
  | "updated_desc"
  | "name_asc";

export interface AdminInventoryListFilters {
  q?: string;
  availability?: AdminInventoryStatusFilter;
  sourceOfTruth?: AdminInventorySourceFilter;
  productScope?: AdminInventoryProductScope;
  sort?: AdminInventorySortKey;
  page?: number;
  pageSize?: number;
}

export interface AdminInventoryVariantRow {
  id: string;
  colorNameEn: string;
  colorNameAr: string;
  colorHex: string;
  sku: string | null;
  stockQuantity: number;
  lowStockThreshold: number;
  availability: AvailabilityStatus;
  madeToOrder: boolean;
  needsAttention: boolean;
}

export interface AdminInventoryItem {
  productId: string;
  slug: string;
  sku: string | null;
  nameEn: string;
  nameAr: string;
  productStatus: ProductStatus;
  sourceOfTruth: InventorySourceOfTruth;
  availability: AvailabilityStatus;
  madeToOrder: boolean;
  /** Sole effective unit count: either `products.stockQuantity` (no active variants) or sum of active variants. */
  effectiveStock: number;
  stockQuantity: number;
  lowStockThreshold: number;
  inactiveVariantCount: number;
  needsAttention: boolean;
  updatedAt: Date;
  activeVariants: AdminInventoryVariantRow[];
}

export interface AdminInventorySummaryCounts {
  totalTrackedProducts: number;
  standaloneCount: number;
  variantTrackedCount: number;
  inStockCount: number;
  lowStockCount: number;
  outOfStockCount: number;
  madeToOrderCount: number;
}

export interface AdminInventoryListResult {
  items: AdminInventoryItem[];
  summary: AdminInventorySummaryCounts;
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export function parseAdminInventoryStatusFilter(
  raw: string | null | undefined,
): AdminInventoryStatusFilter {
  if (
    raw === "in_stock" ||
    raw === "low_stock" ||
    raw === "made_to_order" ||
    raw === "out_of_stock"
  ) {
    return raw;
  }
  return "all";
}

export function parseAdminInventorySourceFilter(
  raw: string | null | undefined,
): AdminInventorySourceFilter {
  if (raw === "product" || raw === "variants") {
    return raw;
  }
  return "all";
}

export function parseAdminInventoryProductScope(
  raw: string | null | undefined,
): AdminInventoryProductScope {
  if (raw === "archived" || raw === "all") {
    return raw;
  }
  return "active";
}

export function parseAdminInventorySort(
  raw: string | null | undefined,
): AdminInventorySortKey {
  switch (raw) {
    case "stock_desc":
    case "updated_desc":
    case "name_asc":
      return raw;
    default:
      return "stock_asc";
  }
}

function hydrateInventoryItem(
  row: typeof products.$inferSelect,
  variantRows: Array<typeof productVariants.$inferSelect>,
): AdminInventoryItem {
  const activeRaw = variantRows.filter((v) => v.isActive);
  const inactiveVariantCount = variantRows.length - activeRaw.length;
  const sourceOfTruth: InventorySourceOfTruth =
    activeRaw.length > 0 ? "variants" : "product";

  const activeVariants: AdminInventoryVariantRow[] = activeRaw.map((v) => ({
    id: v.id,
    colorNameEn: v.colorNameEn,
    colorNameAr: v.colorNameAr,
    colorHex: v.colorHex,
    sku: v.sku,
    stockQuantity: v.stockQuantity,
    lowStockThreshold: v.lowStockThreshold,
    availability: v.availability,
    madeToOrder: v.availability === "made_to_order",
    needsAttention: isInventoryItemLowOrOut({
      availability: v.availability,
      stockQuantity: v.stockQuantity,
      lowStockThreshold: v.lowStockThreshold,
    }),
  }));

  if (sourceOfTruth === "variants") {
    const derivedAvailability = deriveAggregateVariantAvailability(activeRaw);
    const effectiveStock = activeVariants.reduce(
      (sum, v) => sum + v.stockQuantity,
      0,
    );
    return {
      productId: row.id,
      slug: row.slug,
      sku: row.sku,
      nameEn: row.nameEn,
      nameAr: row.nameAr,
      productStatus: row.status,
      sourceOfTruth: "variants",
      availability: derivedAvailability,
      madeToOrder: derivedAvailability === "made_to_order",
      effectiveStock,
      // Explicitly zeroed in response because variant stock is the sole source of truth.
      stockQuantity: 0,
      lowStockThreshold: row.lowStockThreshold,
      inactiveVariantCount,
      needsAttention: activeVariants.some((v) => v.needsAttention),
      updatedAt: row.updatedAt,
      activeVariants,
    };
  }

  return {
    productId: row.id,
    slug: row.slug,
    sku: row.sku,
    nameEn: row.nameEn,
    nameAr: row.nameAr,
    productStatus: row.status,
    sourceOfTruth: "product",
    availability: row.availability,
    madeToOrder: row.availability === "made_to_order",
    effectiveStock: row.stockQuantity,
    stockQuantity: row.stockQuantity,
    lowStockThreshold: row.lowStockThreshold,
    inactiveVariantCount,
    needsAttention: isInventoryItemLowOrOut({
      availability: row.availability,
      stockQuantity: row.stockQuantity,
      lowStockThreshold: row.lowStockThreshold,
    }),
    updatedAt: row.updatedAt,
    activeVariants: [],
  };
}

export async function queryAdminInventoryList(
  db: AppDatabase,
  filters: AdminInventoryListFilters = {},
): Promise<AdminInventoryListResult> {
  const pageSize = Math.min(50, Math.max(1, Math.trunc(filters.pageSize ?? 12)));
  const requestedPage = Math.max(1, Math.trunc(filters.page ?? 1));
  const sortKey = parseAdminInventorySort(filters.sort);
  const scope = filters.productScope ?? "active";
  const availabilityFilter = filters.availability ?? "all";
  const sourceFilter = filters.sourceOfTruth ?? "all";
  const q = filters.q?.trim().toLowerCase() || "";

  const [productRows, allVariants] = await Promise.all([
    db.select().from(products).orderBy(desc(products.updatedAt)).all(),
    db
      .select()
      .from(productVariants)
      .orderBy(asc(productVariants.sortOrder))
      .all(),
  ]);

  const variantsByProduct = new Map<
    string,
    Array<typeof productVariants.$inferSelect>
  >();
  for (const variant of allVariants) {
    const list = variantsByProduct.get(variant.productId) ?? [];
    list.push(variant);
    variantsByProduct.set(variant.productId, list);
  }

  const summary: AdminInventorySummaryCounts = {
    totalTrackedProducts: 0,
    standaloneCount: 0,
    variantTrackedCount: 0,
    inStockCount: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
    madeToOrderCount: 0,
  };

  const scopedItems: AdminInventoryItem[] = [];
  for (const row of productRows) {
    if (scope === "active" && row.status === "archived") continue;
    if (scope === "archived" && row.status !== "archived") continue;

    const item = hydrateInventoryItem(row, variantsByProduct.get(row.id) ?? []);
    scopedItems.push(item);

    summary.totalTrackedProducts += 1;
    if (item.sourceOfTruth === "variants") {
      summary.variantTrackedCount += 1;
    } else {
      summary.standaloneCount += 1;
    }

    if (item.availability === "in_stock") summary.inStockCount += 1;
    else if (item.availability === "low_stock") summary.lowStockCount += 1;
    else if (item.availability === "out_of_stock") summary.outOfStockCount += 1;
    else if (item.availability === "made_to_order") summary.madeToOrderCount += 1;
  }

  const filtered = scopedItems.filter((item) => {
    if (sourceFilter !== "all" && item.sourceOfTruth !== sourceFilter) {
      return false;
    }
    if (availabilityFilter !== "all") {
      const matchesProduct = item.availability === availabilityFilter;
      const matchesAnyActiveVariant =
        item.sourceOfTruth === "variants" &&
        item.activeVariants.some((v) => v.availability === availabilityFilter);
      if (!matchesProduct && !matchesAnyActiveVariant) {
        return false;
      }
    }
    if (q) {
      const matchesProduct =
        item.nameEn.toLowerCase().includes(q) ||
        item.nameAr.toLowerCase().includes(q) ||
        item.slug.toLowerCase().includes(q) ||
        (item.sku?.toLowerCase().includes(q) ?? false);
      const matchesVariant = item.activeVariants.some(
        (v) =>
          v.colorNameEn.toLowerCase().includes(q) ||
          v.colorNameAr.toLowerCase().includes(q) ||
          (v.sku?.toLowerCase().includes(q) ?? false),
      );
      if (!matchesProduct && !matchesVariant) {
        return false;
      }
    }
    return true;
  });

  filtered.sort((a, b) => {
    switch (sortKey) {
      case "stock_desc":
        return b.effectiveStock - a.effectiveStock || a.nameEn.localeCompare(b.nameEn);
      case "updated_desc":
        return b.updatedAt.getTime() - a.updatedAt.getTime();
      case "name_asc":
        return a.nameEn.localeCompare(b.nameEn);
      case "stock_asc":
      default:
        return a.effectiveStock - b.effectiveStock || a.nameEn.localeCompare(b.nameEn);
    }
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(requestedPage, totalPages);
  const start = (safePage - 1) * pageSize;

  return {
    items: filtered.slice(start, start + pageSize),
    summary,
    total,
    page: safePage,
    pageSize,
    totalPages,
  };
}

export async function updateAdminProductInventory(
  db: AppDatabase,
  productId: string,
  rawInput: unknown,
): Promise<AdminInventoryItem> {
  const existing = await db
    .select()
    .from(products)
    .where(eq(products.id, productId))
    .get();

  if (!existing) {
    throw new AdminInventoryServiceError("NOT_FOUND", "Product not found.", 404);
  }

  const parsed = validateInventoryAdjustmentPayload(rawInput);
  if (!parsed.ok) {
    throw new AdminInventoryServiceError(
      "VALIDATION_ERROR",
      parsed.message,
      400,
      parsed.fieldErrors,
    );
  }

  const allVariants = await db
    .select()
    .from(productVariants)
    .where(eq(productVariants.productId, productId))
    .orderBy(asc(productVariants.sortOrder))
    .all();
  const activeVariants = allVariants.filter((v) => v.isActive);
  const now = new Date();

  if (parsed.mode === "product") {
    if (activeVariants.length > 0) {
      throw new AdminInventoryServiceError(
        "SOURCE_OF_TRUTH_CONFLICT",
        "This product has active variants; adjust stock at the variant level so variant inventory remains the sole source of truth.",
        409,
        {
          mode: "Cannot update standalone stock while active variants exist.",
        },
      );
    }

    await db
      .update(products)
      .set({
        stockQuantity: parsed.data.stockQuantity,
        lowStockThreshold: parsed.data.lowStockThreshold,
        availability: parsed.data.availability,
        updatedAt: now,
      })
      .where(eq(products.id, productId))
      .run();
  } else {
    if (activeVariants.length === 0) {
      throw new AdminInventoryServiceError(
        "SOURCE_OF_TRUTH_CONFLICT",
        "This product has no active variants; adjust standalone product-level inventory instead.",
        409,
        {
          mode: "Cannot update variant stock on a product without active variants.",
        },
      );
    }

    const activeVariantMap = new Map(activeVariants.map((v) => [v.id, v]));
    const fieldErrors: Record<string, string> = {};
    parsed.variants.forEach((patch, idx) => {
      if (!activeVariantMap.has(patch.variantId)) {
        fieldErrors[`variants.${idx}.variantId`] =
          "Active variant was not found on this product.";
      }
    });
    if (Object.keys(fieldErrors).length > 0) {
      throw new AdminInventoryServiceError(
        "VALIDATION_ERROR",
        "One or more variant references are invalid or inactive.",
        400,
        fieldErrors,
      );
    }

    for (const patch of parsed.variants) {
      await db
        .update(productVariants)
        .set({
          stockQuantity: patch.stockQuantity,
          lowStockThreshold: patch.lowStockThreshold,
          availability: patch.availability,
          updatedAt: now,
        })
        .where(eq(productVariants.id, patch.variantId))
        .run();
    }

    const refreshedVariants = await db
      .select()
      .from(productVariants)
      .where(eq(productVariants.productId, productId))
      .orderBy(asc(productVariants.sortOrder))
      .all();

    const derivedAvailability = deriveAggregateVariantAvailability(
      refreshedVariants.filter((v) => v.isActive),
    );

    await db
      .update(products)
      .set({
        // Enforce exclusive source of truth: product stock_quantity remains 0.
        stockQuantity: 0,
        availability: derivedAvailability,
        updatedAt: now,
      })
      .where(eq(products.id, productId))
      .run();
  }

  const [reloadedProduct, reloadedVariants] = await Promise.all([
    db.select().from(products).where(eq(products.id, productId)).get(),
    db
      .select()
      .from(productVariants)
      .where(eq(productVariants.productId, productId))
      .orderBy(asc(productVariants.sortOrder))
      .all(),
  ]);

  if (!reloadedProduct) {
    throw new AdminInventoryServiceError("NOT_FOUND", "Product not found.", 404);
  }
  return hydrateInventoryItem(reloadedProduct, reloadedVariants);
}
