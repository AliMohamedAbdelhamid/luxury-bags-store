"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AvailabilityStatus } from "@/db/schema/catalog";
import type {
  AdminInventoryItem,
  AdminInventoryListResult,
  AdminInventoryProductScope,
  AdminInventorySortKey,
  AdminInventorySourceFilter,
  AdminInventoryStatusFilter,
} from "@/lib/admin/inventory";
import { computeAutomaticAvailability } from "@/lib/admin/inventory-validation";
import { deriveAggregateVariantAvailability } from "@/lib/admin/product-validation";

interface AdminInventoryClientProps {
  initialData: AdminInventoryListResult;
  initialFilters: {
    q: string;
    availability: AdminInventoryStatusFilter;
    sourceOfTruth: AdminInventorySourceFilter;
    productScope: AdminInventoryProductScope;
    sort: AdminInventorySortKey;
    page: number;
  };
}

interface StandaloneDraft {
  stockQuantity: string;
  lowStockThreshold: string;
  madeToOrder: boolean;
}

interface VariantDraftMap {
  [variantId: string]: {
    stockQuantity: string;
    lowStockThreshold: string;
    madeToOrder: boolean;
  };
}

const AVAILABILITY_LABELS: Record<AvailabilityStatus, string> = {
  in_stock: "In Stock",
  low_stock: "Low Stock",
  made_to_order: "Made to Order",
  out_of_stock: "Out of Stock",
};

function parseWholeInt(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return Number.NaN;
  const n = Number(trimmed);
  return Number.isInteger(n) ? n : Number.NaN;
}

function buildStandaloneDrafts(
  items: AdminInventoryItem[],
): Record<string, StandaloneDraft> {
  const map: Record<string, StandaloneDraft> = {};
  for (const item of items) {
    if (item.sourceOfTruth === "product") {
      map[item.productId] = {
        stockQuantity: String(item.stockQuantity),
        lowStockThreshold: String(item.lowStockThreshold),
        madeToOrder: item.madeToOrder,
      };
    }
  }
  return map;
}

function buildVariantDrafts(
  items: AdminInventoryItem[],
): Record<string, VariantDraftMap> {
  const map: Record<string, VariantDraftMap> = {};
  for (const item of items) {
    if (item.sourceOfTruth === "variants") {
      const inner: VariantDraftMap = {};
      for (const v of item.activeVariants) {
        inner[v.id] = {
          stockQuantity: String(v.stockQuantity),
          lowStockThreshold: String(v.lowStockThreshold),
          madeToOrder: v.madeToOrder,
        };
      }
      map[item.productId] = inner;
    }
  }
  return map;
}

export function AdminInventoryClient({
  initialData,
  initialFilters,
}: AdminInventoryClientProps) {
  const router = useRouter();
  const [data, setData] = useState<AdminInventoryListResult>(initialData);
  const [searchInput, setSearchInput] = useState(initialFilters.q);
  const [appliedQuery, setAppliedQuery] = useState(initialFilters.q);
  const [availabilityFilter, setAvailabilityFilter] =
    useState<AdminInventoryStatusFilter>(initialFilters.availability);
  const [sourceFilter, setSourceFilter] =
    useState<AdminInventorySourceFilter>(initialFilters.sourceOfTruth);
  const [scopeFilter, setScopeFilter] = useState<AdminInventoryProductScope>(
    initialFilters.productScope,
  );
  const [sortKey, setSortKey] = useState<AdminInventorySortKey>(
    initialFilters.sort,
  );
  const [page, setPage] = useState(initialFilters.page);

  const [standaloneDrafts, setStandaloneDrafts] = useState<
    Record<string, StandaloneDraft>
  >(() => buildStandaloneDrafts(initialData.items));
  const [variantDrafts, setVariantDrafts] = useState<
    Record<string, VariantDraftMap>
  >(() => buildVariantDrafts(initialData.items));

  const [loading, setLoading] = useState(false);
  const [savingProductId, setSavingProductId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const didMountRef = useRef(false);

  const syncDraftsFromItems = (items: AdminInventoryItem[]) => {
    setStandaloneDrafts(buildStandaloneDrafts(items));
    setVariantDrafts(buildVariantDrafts(items));
  };

  const buildQueryString = useCallback(
    (overrides?: {
      q?: string;
      availability?: AdminInventoryStatusFilter;
      sourceOfTruth?: AdminInventorySourceFilter;
      productScope?: AdminInventoryProductScope;
      sort?: AdminInventorySortKey;
      page?: number;
    }) => {
      const params = new URLSearchParams();
      const qVal = (overrides?.q ?? appliedQuery).trim();
      const availVal = overrides?.availability ?? availabilityFilter;
      const srcVal = overrides?.sourceOfTruth ?? sourceFilter;
      const scopeVal = overrides?.productScope ?? scopeFilter;
      const sortVal = overrides?.sort ?? sortKey;
      const pageVal = overrides?.page ?? page;

      if (qVal) params.set("q", qVal);
      if (availVal !== "all") params.set("availability", availVal);
      if (srcVal !== "all") params.set("sourceOfTruth", srcVal);
      if (scopeVal !== "active") params.set("productScope", scopeVal);
      if (sortVal !== "stock_asc") params.set("sort", sortVal);
      if (pageVal > 1) params.set("page", String(pageVal));
      return params.toString();
    },
    [
      appliedQuery,
      availabilityFilter,
      page,
      scopeFilter,
      sortKey,
      sourceFilter,
    ],
  );

  const loadInventory = useCallback(
    async (overrides?: {
      q?: string;
      availability?: AdminInventoryStatusFilter;
      sourceOfTruth?: AdminInventorySourceFilter;
      productScope?: AdminInventoryProductScope;
      sort?: AdminInventorySortKey;
      page?: number;
    }) => {
      setLoading(true);
      const qs = buildQueryString(overrides);
      router.replace(qs ? `/admin/inventory?${qs}` : "/admin/inventory", {
        scroll: false,
      });

      try {
        const res = await fetch(
          qs ? `/api/admin/inventory?${qs}` : "/api/admin/inventory",
          {
            method: "GET",
            credentials: "same-origin",
            cache: "no-store",
          },
        );
        const payload = (await res.json().catch(() => null)) as
          | (AdminInventoryListResult & { error?: string })
          | null;

        if (!res.ok || !payload) {
          setFeedback({
            tone: "error",
            message: payload?.error ?? "Unable to load inventory data.",
          });
          return;
        }

        setData(payload);
        syncDraftsFromItems(payload.items);
      } catch {
        setFeedback({
          tone: "error",
          message: "Network error while refreshing inventory.",
        });
      } finally {
        setLoading(false);
      }
    },
    [buildQueryString, router],
  );

  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    const timer = setTimeout(() => {
      const trimmed = searchInput.trim();
      if (trimmed !== appliedQuery) {
        setAppliedQuery(trimmed);
        setPage(1);
        void loadInventory({ q: trimmed, page: 1 });
      }
    }, 280);
    return () => clearTimeout(timer);
  }, [appliedQuery, loadInventory, searchInput]);

  const handleFilterChange = (next: {
    availability?: AdminInventoryStatusFilter;
    sourceOfTruth?: AdminInventorySourceFilter;
    productScope?: AdminInventoryProductScope;
    sort?: AdminInventorySortKey;
    page?: number;
  }) => {
    if (next.availability !== undefined) setAvailabilityFilter(next.availability);
    if (next.sourceOfTruth !== undefined) setSourceFilter(next.sourceOfTruth);
    if (next.productScope !== undefined) setScopeFilter(next.productScope);
    if (next.sort !== undefined) setSortKey(next.sort);
    const nextPage = next.page ?? 1;
    setPage(nextPage);
    void loadInventory({ ...next, page: nextPage });
  };

  const handleClearFilters = () => {
    setSearchInput("");
    setAppliedQuery("");
    setAvailabilityFilter("all");
    setSourceFilter("all");
    setScopeFilter("active");
    setSortKey("stock_asc");
    setPage(1);
    void loadInventory({
      q: "",
      availability: "all",
      sourceOfTruth: "all",
      productScope: "active",
      sort: "stock_asc",
      page: 1,
    });
  };

  const saveStandaloneStock = async (item: AdminInventoryItem) => {
    const draft = standaloneDrafts[item.productId];
    if (!draft) return;

    const stockQuantity = parseWholeInt(draft.stockQuantity);
    const lowStockThreshold = parseWholeInt(draft.lowStockThreshold);

    if (!Number.isInteger(stockQuantity) || stockQuantity < 0) {
      setFeedback({
        tone: "error",
        message: `"${item.nameEn}": stock quantity must be a whole number 0 or greater.`,
      });
      return;
    }
    if (!Number.isInteger(lowStockThreshold) || lowStockThreshold < 0) {
      setFeedback({
        tone: "error",
        message: `"${item.nameEn}": low-stock threshold must be a whole number 0 or greater.`,
      });
      return;
    }

    setSavingProductId(item.productId);
    setFeedback(null);

    try {
      const res = await fetch(`/api/admin/inventory/${item.productId}`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "product",
          stockQuantity,
          lowStockThreshold,
          madeToOrder: draft.madeToOrder,
        }),
      });
      const payload = (await res.json().catch(() => null)) as {
        error?: string;
        item?: AdminInventoryItem;
      } | null;

      if (!res.ok || !payload?.item) {
        setFeedback({
          tone: "error",
          message: payload?.error ?? "Could not update product inventory.",
        });
        return;
      }

      setFeedback({
        tone: "success",
        message: `Updated product-level inventory for "${item.nameEn}" (${AVAILABILITY_LABELS[payload.item.availability]}).`,
      });
      await loadInventory();
    } catch {
      setFeedback({
        tone: "error",
        message: "Network error while saving inventory.",
      });
    } finally {
      setSavingProductId(null);
    }
  };

  const saveVariantStock = async (item: AdminInventoryItem) => {
    const draftGroup = variantDrafts[item.productId];
    if (!draftGroup) return;

    const variantPatches: Array<{
      variantId: string;
      stockQuantity: number;
      lowStockThreshold: number;
      madeToOrder: boolean;
    }> = [];

    for (const variant of item.activeVariants) {
      const draft = draftGroup[variant.id];
      if (!draft) continue;

      const stockQuantity = parseWholeInt(draft.stockQuantity);
      const lowStockThreshold = parseWholeInt(draft.lowStockThreshold);

      if (!Number.isInteger(stockQuantity) || stockQuantity < 0) {
        setFeedback({
          tone: "error",
          message: `"${item.nameEn}" (${variant.colorNameEn}): stock quantity must be a whole number 0 or greater.`,
        });
        return;
      }
      if (!Number.isInteger(lowStockThreshold) || lowStockThreshold < 0) {
        setFeedback({
          tone: "error",
          message: `"${item.nameEn}" (${variant.colorNameEn}): threshold must be a whole number 0 or greater.`,
        });
        return;
      }

      variantPatches.push({
        variantId: variant.id,
        stockQuantity,
        lowStockThreshold,
        madeToOrder: draft.madeToOrder,
      });
    }

    setSavingProductId(item.productId);
    setFeedback(null);

    try {
      const res = await fetch(`/api/admin/inventory/${item.productId}`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "variants",
          variants: variantPatches,
        }),
      });
      const payload = (await res.json().catch(() => null)) as {
        error?: string;
        item?: AdminInventoryItem;
      } | null;

      if (!res.ok || !payload?.item) {
        setFeedback({
          tone: "error",
          message: payload?.error ?? "Could not update variant inventory.",
        });
        return;
      }

      setFeedback({
        tone: "success",
        message: `Updated variant-level inventory for "${item.nameEn}" (${AVAILABILITY_LABELS[payload.item.availability]}, ${payload.item.effectiveStock} total active units).`,
      });
      await loadInventory();
    } catch {
      setFeedback({
        tone: "error",
        message: "Network error while saving variant inventory.",
      });
    } finally {
      setSavingProductId(null);
    }
  };

  const hasActiveFilters =
    Boolean(appliedQuery) ||
    availabilityFilter !== "all" ||
    sourceFilter !== "all" ||
    scopeFilter !== "active" ||
    sortKey !== "stock_asc";

  return (
    <div>
      <header className="admin-page-head admin-page-head-row">
        <div>
          <h1 className="admin-page-title">Inventory Management</h1>
          <p className="admin-page-subtitle">
            Exclusive source-of-truth stock control: products without active
            variants track stock on the product; products with active variants
            track stock per variant and derive product availability automatically.
          </p>
        </div>
        <div className="admin-header-actions">
          <Link href="/admin/products" className="button button-outline">
            Manage Products
          </Link>
        </div>
      </header>

      <section
        className="admin-stats-grid"
        aria-label="Inventory summary counts"
      >
        <article className="admin-stat-card">
          <span className="admin-stat-label">Tracked Products</span>
          <span className="admin-stat-value">
            {data.summary.totalTrackedProducts}
          </span>
          <span className="admin-stat-note">
            {data.summary.standaloneCount} product-level ·{" "}
            {data.summary.variantTrackedCount} variant-level
          </span>
        </article>
        <article className="admin-stat-card">
          <span className="admin-stat-label">In Stock</span>
          <span className="admin-stat-value">{data.summary.inStockCount}</span>
          <span className="admin-stat-note">Above low-stock threshold</span>
        </article>
        <article className="admin-stat-card">
          <span className="admin-stat-label">Low Stock</span>
          <span className="admin-stat-value">{data.summary.lowStockCount}</span>
          <span className="admin-stat-note">At or below threshold</span>
        </article>
        <article className="admin-stat-card">
          <span className="admin-stat-label">Out / Made to Order</span>
          <span className="admin-stat-value">
            {data.summary.outOfStockCount} / {data.summary.madeToOrderCount}
          </span>
          <span className="admin-stat-note">
            {data.summary.outOfStockCount} out ·{" "}
            {data.summary.madeToOrderCount} made to order
          </span>
        </article>
      </section>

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

      <section className="admin-panel" aria-label="Inventory filters and list">
        <form
          className="admin-filter-bar"
          onSubmit={(event) => {
            event.preventDefault();
            const trimmed = searchInput.trim();
            setAppliedQuery(trimmed);
            setPage(1);
            void loadInventory({ q: trimmed, page: 1 });
          }}
        >
          <div className="admin-filter-field admin-filter-search">
            <label htmlFor="inventory-search" className="admin-label">
              Search
            </label>
            <input
              id="inventory-search"
              type="search"
              className="admin-input"
              placeholder="Product EN/AR, slug, SKU, or variant..."
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
          </div>

          <div className="admin-filter-field">
            <label htmlFor="inventory-status-filter" className="admin-label">
              Inventory Status
            </label>
            <select
              id="inventory-status-filter"
              className="admin-input"
              value={availabilityFilter}
              onChange={(event) =>
                handleFilterChange({
                  availability: event.target.value as AdminInventoryStatusFilter,
                })
              }
            >
              <option value="all">All Statuses</option>
              <option value="in_stock">In Stock</option>
              <option value="low_stock">Low Stock</option>
              <option value="out_of_stock">Out of Stock</option>
              <option value="made_to_order">Made to Order</option>
            </select>
          </div>

          <div className="admin-filter-field">
            <label htmlFor="inventory-source-filter" className="admin-label">
              Source of Truth
            </label>
            <select
              id="inventory-source-filter"
              className="admin-input"
              value={sourceFilter}
              onChange={(event) =>
                handleFilterChange({
                  sourceOfTruth: event.target.value as AdminInventorySourceFilter,
                })
              }
            >
              <option value="all">All Sources</option>
              <option value="product">Product Level (No Variants)</option>
              <option value="variants">Variant Level (With Variants)</option>
            </select>
          </div>

          <div className="admin-filter-field">
            <label htmlFor="inventory-scope-filter" className="admin-label">
              Catalog Scope
            </label>
            <select
              id="inventory-scope-filter"
              className="admin-input"
              value={scopeFilter}
              onChange={(event) =>
                handleFilterChange({
                  productScope: event.target.value as AdminInventoryProductScope,
                })
              }
            >
              <option value="active">Active (Draft &amp; Published)</option>
              <option value="archived">Archived Only</option>
              <option value="all">All Products</option>
            </select>
          </div>

          <div className="admin-filter-field">
            <label htmlFor="inventory-sort-select" className="admin-label">
              Sort By
            </label>
            <select
              id="inventory-sort-select"
              className="admin-input"
              value={sortKey}
              onChange={(event) =>
                handleFilterChange({
                  sort: event.target.value as AdminInventorySortKey,
                })
              }
            >
              <option value="stock_asc">Lowest Stock First</option>
              <option value="stock_desc">Highest Stock First</option>
              <option value="updated_desc">Recently Updated</option>
              <option value="name_asc">Name (A–Z)</option>
            </select>
          </div>

          {hasActiveFilters ? (
            <div className="admin-filter-actions">
              <button
                type="button"
                className="admin-btn-secondary"
                onClick={handleClearFilters}
              >
                Reset
              </button>
            </div>
          ) : null}
        </form>

        <div className="admin-list-meta">
          <span>
            {loading
              ? "Refreshing inventory..."
              : `Showing ${data.items.length} of ${data.total} product${data.total === 1 ? "" : "s"}`}
          </span>
        </div>

        {data.items.length > 0 ? (
          <div className="admin-inventory-list">
            {data.items.map((item) => {
              const isSaving = savingProductId === item.productId;

              if (item.sourceOfTruth === "product") {
                const draft = standaloneDrafts[item.productId] ?? {
                  stockQuantity: String(item.stockQuantity),
                  lowStockThreshold: String(item.lowStockThreshold),
                  madeToOrder: item.madeToOrder,
                };
                const qty = parseWholeInt(draft.stockQuantity);
                const thr = parseWholeInt(draft.lowStockThreshold);
                const previewStatus =
                  Number.isInteger(qty) &&
                  qty >= 0 &&
                  Number.isInteger(thr) &&
                  thr >= 0
                    ? computeAutomaticAvailability({
                        stockQuantity: qty,
                        lowStockThreshold: thr,
                        madeToOrder: draft.madeToOrder,
                      })
                    : item.availability;

                return (
                  <article
                    key={item.productId}
                    className="admin-inventory-card"
                    data-product-id={item.productId}
                  >
                    <div className="admin-inventory-card-head">
                      <div>
                        <div className="admin-inventory-title-row">
                          <Link
                            href={`/admin/products/${item.productId}`}
                            className="admin-row-title-link"
                          >
                            {item.nameEn}
                          </Link>
                          <span
                            className="admin-status-pill"
                            data-tone={item.productStatus}
                          >
                            {item.productStatus}
                          </span>
                          <span className="admin-source-badge" data-source="product">
                            Source of Truth: Product Level
                          </span>
                        </div>
                        <div
                          dir="rtl"
                          lang="ar"
                          style={{
                            fontSize: "0.84rem",
                            color: "var(--espresso-soft)",
                          }}
                        >
                          {item.nameAr}
                        </div>
                        <div style={{ fontSize: "0.78rem", color: "var(--taupe)" }}>
                          /{item.slug}
                          {item.sku ? ` · SKU: ${item.sku}` : ""}
                          {item.inactiveVariantCount > 0
                            ? ` · ${item.inactiveVariantCount} inactive variant(s) excluded`
                            : ""}
                        </div>
                      </div>

                      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                        <span
                          className="admin-status-pill"
                          data-tone={previewStatus}
                        >
                          {AVAILABILITY_LABELS[previewStatus]}
                        </span>
                      </div>
                    </div>

                    <div className="admin-inventory-controls-row">
                      <div className="admin-field">
                        <label
                          htmlFor={`inv-stock-${item.productId}`}
                          className="admin-label"
                        >
                          Stock Quantity
                        </label>
                        <div className="admin-stepper-group">
                          <button
                            type="button"
                            className="admin-btn-secondary"
                            aria-label={`Decrease stock for ${item.nameEn}`}
                            disabled={isSaving || (Number.isInteger(qty) && qty <= 0)}
                            onClick={() => {
                              setStandaloneDrafts((prev) => {
                                const curDraft = prev[item.productId] ?? draft;
                                const parsed = parseWholeInt(curDraft.stockQuantity);
                                const current = Number.isInteger(parsed) ? parsed : 0;
                                return {
                                  ...prev,
                                  [item.productId]: {
                                    ...curDraft,
                                    stockQuantity: String(Math.max(0, current - 1)),
                                  },
                                };
                              });
                            }}
                          >
                            -1
                          </button>
                          <input
                            id={`inv-stock-${item.productId}`}
                            type="number"
                            min={0}
                            step={1}
                            className="admin-input admin-qty-input"
                            value={draft.stockQuantity}
                            onChange={(event) => {
                              const val = event.target.value;
                              setStandaloneDrafts((prev) => {
                                const curDraft = prev[item.productId] ?? draft;
                                return {
                                  ...prev,
                                  [item.productId]: {
                                    ...curDraft,
                                    stockQuantity: val,
                                  },
                                };
                              });
                            }}
                          />
                          <button
                            type="button"
                            className="admin-btn-secondary"
                            aria-label={`Increase stock for ${item.nameEn}`}
                            disabled={isSaving}
                            onClick={() => {
                              setStandaloneDrafts((prev) => {
                                const curDraft = prev[item.productId] ?? draft;
                                const parsed = parseWholeInt(curDraft.stockQuantity);
                                const current = Number.isInteger(parsed) ? parsed : 0;
                                return {
                                  ...prev,
                                  [item.productId]: {
                                    ...curDraft,
                                    stockQuantity: String(current + 1),
                                  },
                                };
                              });
                            }}
                          >
                            +1
                          </button>
                        </div>
                      </div>

                      <div className="admin-field" style={{ maxWidth: "11rem" }}>
                        <label
                          htmlFor={`inv-thr-${item.productId}`}
                          className="admin-label"
                        >
                          Low-Stock Threshold
                        </label>
                        <input
                          id={`inv-thr-${item.productId}`}
                          type="number"
                          min={0}
                          step={1}
                          className="admin-input"
                          value={draft.lowStockThreshold}
                          onChange={(event) => {
                            const val = event.target.value;
                            setStandaloneDrafts((prev) => ({
                              ...prev,
                              [item.productId]: {
                                ...draft,
                                lowStockThreshold: val,
                              },
                            }));
                          }}
                        />
                      </div>

                      <label className="admin-checkbox-label">
                        <input
                          type="checkbox"
                          checked={draft.madeToOrder}
                          onChange={(event) => {
                            const checked = event.target.checked;
                            setStandaloneDrafts((prev) => ({
                              ...prev,
                              [item.productId]: {
                                ...draft,
                                madeToOrder: checked,
                              },
                            }));
                          }}
                        />
                        <span>Made to Order (preserve status)</span>
                      </label>

                      <button
                        type="button"
                        className="button button-primary"
                        disabled={isSaving}
                        onClick={() => void saveStandaloneStock(item)}
                      >
                        {isSaving ? "Saving..." : "Save Stock"}
                      </button>
                    </div>
                  </article>
                );
              }

              const vDrafts = variantDrafts[item.productId] ?? {};
              const previewVariants = item.activeVariants.map((v) => {
                const d = vDrafts[v.id];
                if (!d) {
                  return {
                    isActive: true,
                    availability: v.availability,
                    stock: v.stockQuantity,
                  };
                }
                const q = parseWholeInt(d.stockQuantity);
                const t = parseWholeInt(d.lowStockThreshold);
                const valid =
                  Number.isInteger(q) && q >= 0 && Number.isInteger(t) && t >= 0;
                return {
                  isActive: true,
                  availability: valid
                    ? computeAutomaticAvailability({
                        stockQuantity: q,
                        lowStockThreshold: t,
                        madeToOrder: d.madeToOrder,
                      })
                    : v.availability,
                  stock: valid ? q : v.stockQuantity,
                };
              });
              const derivedPreview = deriveAggregateVariantAvailability(previewVariants);
              const summedPreviewStock = previewVariants.reduce(
                (sum, pv) => sum + pv.stock,
                0,
              );

              return (
                <article
                  key={item.productId}
                  className="admin-inventory-card"
                  data-product-id={item.productId}
                >
                  <div className="admin-inventory-card-head">
                    <div>
                      <div className="admin-inventory-title-row">
                        <Link
                          href={`/admin/products/${item.productId}`}
                          className="admin-row-title-link"
                        >
                          {item.nameEn}
                        </Link>
                        <span
                          className="admin-status-pill"
                          data-tone={item.productStatus}
                        >
                          {item.productStatus}
                        </span>
                        <span className="admin-source-badge" data-source="variants">
                          Source of Truth: Variant Level ({item.activeVariants.length} active)
                        </span>
                      </div>
                      <div
                        dir="rtl"
                        lang="ar"
                        style={{
                          fontSize: "0.84rem",
                          color: "var(--espresso-soft)",
                        }}
                      >
                        {item.nameAr}
                      </div>
                      <div style={{ fontSize: "0.78rem", color: "var(--taupe)" }}>
                        /{item.slug}
                        {item.sku ? ` · Master SKU: ${item.sku}` : ""} ·
                        Product-level stock excluded (no double counting) ·{" "}
                        <strong>{summedPreviewStock} total active units</strong>
                      </div>
                    </div>

                    <div className="admin-header-actions">
                      <span
                        className="admin-status-pill"
                        data-tone={derivedPreview}
                      >
                        Derived: {AVAILABILITY_LABELS[derivedPreview]}
                      </span>
                      <button
                        type="button"
                        className="button button-primary"
                        disabled={isSaving}
                        onClick={() => void saveVariantStock(item)}
                      >
                        {isSaving ? "Saving..." : "Save Variants"}
                      </button>
                    </div>
                  </div>

                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th>Color Variant</th>
                          <th>SKU</th>
                          <th>Stock Quantity</th>
                          <th>Threshold</th>
                          <th>Made to Order</th>
                          <th>Effective Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {item.activeVariants.map((variant) => {
                          const d = vDrafts[variant.id] ?? {
                            stockQuantity: String(variant.stockQuantity),
                            lowStockThreshold: String(variant.lowStockThreshold),
                            madeToOrder: variant.madeToOrder,
                          };
                          const q = parseWholeInt(d.stockQuantity);
                          const t = parseWholeInt(d.lowStockThreshold);
                          const variantPreview =
                            Number.isInteger(q) &&
                            q >= 0 &&
                            Number.isInteger(t) &&
                            t >= 0
                              ? computeAutomaticAvailability({
                                  stockQuantity: q,
                                  lowStockThreshold: t,
                                  madeToOrder: d.madeToOrder,
                                })
                              : variant.availability;

                          return (
                            <tr key={variant.id} data-variant-id={variant.id}>
                              <td>
                                <span
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "0.45rem",
                                  }}
                                >
                                  <span
                                    className="swatch-dot"
                                    style={{ backgroundColor: variant.colorHex }}
                                  />
                                  <span>{variant.colorNameEn}</span>
                                </span>
                                <div
                                  dir="rtl"
                                  lang="ar"
                                  style={{
                                    fontSize: "0.78rem",
                                    color: "var(--taupe)",
                                  }}
                                >
                                  {variant.colorNameAr}
                                </div>
                              </td>
                              <td style={{ fontSize: "0.82rem" }}>
                                {variant.sku ?? "—"}
                              </td>
                              <td>
                                <div className="admin-stepper-group">
                                  <button
                                    type="button"
                                    className="admin-btn-secondary"
                                    aria-label={`Decrease stock for ${variant.colorNameEn}`}
                                    disabled={isSaving || (Number.isInteger(q) && q <= 0)}
                                    onClick={() => {
                                      setVariantDrafts((prev) => {
                                        const curMap = prev[item.productId] ?? vDrafts;
                                        const curVar = curMap[variant.id] ?? d;
                                        const parsed = parseWholeInt(curVar.stockQuantity);
                                        const cur = Number.isInteger(parsed) ? parsed : 0;
                                        return {
                                          ...prev,
                                          [item.productId]: {
                                            ...curMap,
                                            [variant.id]: {
                                              ...curVar,
                                              stockQuantity: String(Math.max(0, cur - 1)),
                                            },
                                          },
                                        };
                                      });
                                    }}
                                  >
                                    -1
                                  </button>
                                  <input
                                    type="number"
                                    min={0}
                                    step={1}
                                    aria-label={`Stock quantity for ${variant.colorNameEn}`}
                                    className="admin-input admin-qty-input"
                                    value={d.stockQuantity}
                                    onChange={(event) => {
                                      const val = event.target.value;
                                      setVariantDrafts((prev) => {
                                        const curMap = prev[item.productId] ?? vDrafts;
                                        const curVar = curMap[variant.id] ?? d;
                                        return {
                                          ...prev,
                                          [item.productId]: {
                                            ...curMap,
                                            [variant.id]: {
                                              ...curVar,
                                              stockQuantity: val,
                                            },
                                          },
                                        };
                                      });
                                    }}
                                  />
                                  <button
                                    type="button"
                                    className="admin-btn-secondary"
                                    aria-label={`Increase stock for ${variant.colorNameEn}`}
                                    disabled={isSaving}
                                    onClick={() => {
                                      setVariantDrafts((prev) => {
                                        const curMap = prev[item.productId] ?? vDrafts;
                                        const curVar = curMap[variant.id] ?? d;
                                        const parsed = parseWholeInt(curVar.stockQuantity);
                                        const cur = Number.isInteger(parsed) ? parsed : 0;
                                        return {
                                          ...prev,
                                          [item.productId]: {
                                            ...curMap,
                                            [variant.id]: {
                                              ...curVar,
                                              stockQuantity: String(cur + 1),
                                            },
                                          },
                                        };
                                      });
                                    }}
                                  >
                                    +1
                                  </button>
                                </div>
                              </td>
                              <td>
                                <input
                                  type="number"
                                  min={0}
                                  step={1}
                                  aria-label={`Low-stock threshold for ${variant.colorNameEn}`}
                                  className="admin-input"
                                  style={{ width: "5.25rem" }}
                                  value={d.lowStockThreshold}
                                  onChange={(event) => {
                                    const val = event.target.value;
                                    setVariantDrafts((prev) => ({
                                      ...prev,
                                      [item.productId]: {
                                        ...vDrafts,
                                        [variant.id]: {
                                          ...d,
                                          lowStockThreshold: val,
                                        },
                                      },
                                    }));
                                  }}
                                />
                              </td>
                              <td>
                                <label className="admin-checkbox-label">
                                  <input
                                    type="checkbox"
                                    checked={d.madeToOrder}
                                    onChange={(event) => {
                                      const checked = event.target.checked;
                                      setVariantDrafts((prev) => ({
                                        ...prev,
                                        [item.productId]: {
                                          ...vDrafts,
                                          [variant.id]: {
                                            ...d,
                                            madeToOrder: checked,
                                          },
                                        },
                                      }));
                                    }}
                                  />
                                  <span>MTO</span>
                                </label>
                              </td>
                              <td>
                                <span
                                  className="admin-status-pill"
                                  data-tone={variantPreview}
                                >
                                  {AVAILABILITY_LABELS[variantPreview]}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="admin-empty-box">
            {hasActiveFilters ? (
              <>
                No inventory items match your filters.{" "}
                <button
                  type="button"
                  className="admin-inline-link-btn"
                  onClick={handleClearFilters}
                >
                  Clear all filters
                </button>
                .
              </>
            ) : (
              <>
                No catalog products found yet.{" "}
                <Link
                  href="/admin/products/new"
                  style={{ textDecoration: "underline" }}
                >
                  Create your first product
                </Link>
                .
              </>
            )}
          </div>
        )}

        {data.totalPages > 1 ? (
          <div className="admin-pagination">
            <button
              type="button"
              className="admin-btn-secondary"
              disabled={loading || data.page <= 1}
              onClick={() => handleFilterChange({ page: data.page - 1 })}
            >
              Previous
            </button>
            <span style={{ fontSize: "0.84rem", color: "var(--espresso-soft)" }}>
              Page {data.page} of {data.totalPages}
            </span>
            <button
              type="button"
              className="admin-btn-secondary"
              disabled={loading || data.page >= data.totalPages}
              onClick={() => handleFilterChange({ page: data.page + 1 })}
            >
              Next
            </button>
          </div>
        ) : null}
      </section>
    </div>
  );
}
