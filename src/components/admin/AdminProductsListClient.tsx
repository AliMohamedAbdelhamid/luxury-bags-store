"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AvailabilityStatus, ProductStatus } from "@/db/schema/catalog";
import type {
  AdminProductListItem,
  AdminProductsListResult,
  AdminProductSortKey,
} from "@/lib/admin/products";
import { formatPrice } from "@/lib/storefront/format";

interface AdminProductsListClientProps {
  initialData: AdminProductsListResult;
  initialFilters: {
    q: string;
    status: ProductStatus | "all";
    availability: AvailabilityStatus | "all";
    collectionId: string;
    sort: AdminProductSortKey;
    page: number;
  };
}

const AVAILABILITY_LABELS: Record<AvailabilityStatus, string> = {
  in_stock: "In Stock",
  low_stock: "Low Stock",
  made_to_order: "Made to Order",
  out_of_stock: "Out of Stock",
};

export function AdminProductsListClient({
  initialData,
  initialFilters,
}: AdminProductsListClientProps) {
  const router = useRouter();
  const [data, setData] = useState<AdminProductsListResult>(initialData);
  const [searchInput, setSearchInput] = useState(initialFilters.q);
  const [appliedQuery, setAppliedQuery] = useState(initialFilters.q);
  const [statusFilter, setStatusFilter] = useState<ProductStatus | "all">(
    initialFilters.status,
  );
  const [availabilityFilter, setAvailabilityFilter] = useState<
    AvailabilityStatus | "all"
  >(initialFilters.availability);
  const [collectionFilter, setCollectionFilter] = useState(
    initialFilters.collectionId,
  );
  const [sortKey, setSortKey] = useState<AdminProductSortKey>(initialFilters.sort);
  const [page, setPage] = useState(initialFilters.page);

  const [loading, setLoading] = useState(false);
  const [busyProductId, setBusyProductId] = useState<string | null>(null);
  const [confirmArchiveId, setConfirmArchiveId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const didMountRef = useRef(false);

  const buildQueryString = useCallback(
    (overrides?: {
      q?: string;
      status?: ProductStatus | "all";
      availability?: AvailabilityStatus | "all";
      collectionId?: string;
      sort?: AdminProductSortKey;
      page?: number;
    }) => {
      const params = new URLSearchParams();
      const qVal = (overrides?.q ?? appliedQuery).trim();
      const statusVal = overrides?.status ?? statusFilter;
      const availVal = overrides?.availability ?? availabilityFilter;
      const colVal = overrides?.collectionId ?? collectionFilter;
      const sortVal = overrides?.sort ?? sortKey;
      const pageVal = overrides?.page ?? page;

      if (qVal) params.set("q", qVal);
      if (statusVal !== "all") params.set("status", statusVal);
      if (availVal !== "all") params.set("availability", availVal);
      if (colVal !== "all") params.set("collectionId", colVal);
      if (sortVal !== "updated_desc") params.set("sort", sortVal);
      if (pageVal > 1) params.set("page", String(pageVal));
      return params.toString();
    },
    [appliedQuery, availabilityFilter, collectionFilter, page, sortKey, statusFilter],
  );

  const loadProducts = useCallback(
    async (overrides?: {
      q?: string;
      status?: ProductStatus | "all";
      availability?: AvailabilityStatus | "all";
      collectionId?: string;
      sort?: AdminProductSortKey;
      page?: number;
    }) => {
      setLoading(true);
      const qs = buildQueryString(overrides);
      router.replace(qs ? `/admin/products?${qs}` : "/admin/products", {
        scroll: false,
      });

      try {
        const res = await fetch(
          qs ? `/api/admin/products?${qs}` : "/api/admin/products",
          {
            method: "GET",
            credentials: "same-origin",
            cache: "no-store",
          },
        );
        const payload = (await res.json().catch(() => null)) as
          | (AdminProductsListResult & { error?: string })
          | null;

        if (!res.ok || !payload) {
          setFeedback({
            tone: "error",
            message: payload?.error ?? "Unable to load products right now.",
          });
          return;
        }

        setData(payload);
      } catch {
        setFeedback({
          tone: "error",
          message: "Network error while refreshing the products list.",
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
        void loadProducts({ q: trimmed, page: 1 });
      }
    }, 280);
    return () => clearTimeout(timer);
  }, [appliedQuery, loadProducts, searchInput]);

  const handleFilterChange = (next: {
    status?: ProductStatus | "all";
    availability?: AvailabilityStatus | "all";
    collectionId?: string;
    sort?: AdminProductSortKey;
    page?: number;
  }) => {
    if (next.status !== undefined) setStatusFilter(next.status);
    if (next.availability !== undefined) setAvailabilityFilter(next.availability);
    if (next.collectionId !== undefined) setCollectionFilter(next.collectionId);
    if (next.sort !== undefined) setSortKey(next.sort);
    const nextPage = next.page ?? 1;
    setPage(nextPage);
    void loadProducts({ ...next, page: nextPage });
  };

  const handleClearFilters = () => {
    setSearchInput("");
    setAppliedQuery("");
    setStatusFilter("all");
    setAvailabilityFilter("all");
    setCollectionFilter("all");
    setSortKey("updated_desc");
    setPage(1);
    void loadProducts({
      q: "",
      status: "all",
      availability: "all",
      collectionId: "all",
      sort: "updated_desc",
      page: 1,
    });
  };

  const handleStatusTransition = async (
    item: AdminProductListItem,
    nextStatus: ProductStatus,
  ) => {
    setBusyProductId(item.id);
    setConfirmArchiveId(null);
    setFeedback(null);

    try {
      const res = await fetch(`/api/admin/products/${item.id}/status`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });

      const payload = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!res.ok) {
        setFeedback({
          tone: "error",
          message: payload?.error ?? "Could not update product status.",
        });
        return;
      }

      const actionLabel =
        nextStatus === "published"
          ? "published"
          : nextStatus === "archived"
            ? "archived"
            : "moved to draft";
      setFeedback({
        tone: "success",
        message: `"${item.nameEn}" ${actionLabel}.`,
      });
      await loadProducts();
    } catch {
      setFeedback({
        tone: "error",
        message: "Network error while updating product status.",
      });
    } finally {
      setBusyProductId(null);
    }
  };

  const hasActiveFilters =
    Boolean(appliedQuery) ||
    statusFilter !== "all" ||
    availabilityFilter !== "all" ||
    collectionFilter !== "all" ||
    sortKey !== "updated_desc";

  return (
    <div>
      <header className="admin-page-head admin-page-head-row">
        <div>
          <h1 className="admin-page-title">Products</h1>
          <p className="admin-page-subtitle">
            Manage bilingual catalog entries, color variants, ImageKit galleries,
            and exclusive stock levels.
          </p>
        </div>
        <div className="admin-header-actions">
          <Link href="/admin/products/new" className="button button-primary">
            + New Product
          </Link>
        </div>
      </header>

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

      <section className="admin-panel" aria-label="Product search and filters">
        <form
          className="admin-filter-bar"
          onSubmit={(event) => {
            event.preventDefault();
            const trimmed = searchInput.trim();
            setAppliedQuery(trimmed);
            setPage(1);
            void loadProducts({ q: trimmed, page: 1 });
          }}
        >
          <div className="admin-filter-field admin-filter-search">
            <label htmlFor="products-search" className="admin-label">
              Search
            </label>
            <input
              id="products-search"
              type="search"
              className="admin-input"
              placeholder="Name (EN/AR), slug, or SKU..."
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
          </div>

          <div className="admin-filter-field">
            <label htmlFor="products-status-filter" className="admin-label">
              Status
            </label>
            <select
              id="products-status-filter"
              className="admin-input"
              value={statusFilter}
              onChange={(event) =>
                handleFilterChange({
                  status: event.target.value as ProductStatus | "all",
                })
              }
            >
              <option value="all">All Statuses</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </select>
          </div>

          <div className="admin-filter-field">
            <label htmlFor="products-availability-filter" className="admin-label">
              Availability
            </label>
            <select
              id="products-availability-filter"
              className="admin-input"
              value={availabilityFilter}
              onChange={(event) =>
                handleFilterChange({
                  availability: event.target.value as AvailabilityStatus | "all",
                })
              }
            >
              <option value="all">All Availability</option>
              <option value="in_stock">In Stock</option>
              <option value="low_stock">Low Stock</option>
              <option value="made_to_order">Made to Order</option>
              <option value="out_of_stock">Out of Stock</option>
            </select>
          </div>

          <div className="admin-filter-field">
            <label htmlFor="products-collection-filter" className="admin-label">
              Collection
            </label>
            <select
              id="products-collection-filter"
              className="admin-input"
              value={collectionFilter}
              onChange={(event) =>
                handleFilterChange({ collectionId: event.target.value })
              }
            >
              <option value="all">All Collections</option>
              <option value="none">Unassigned (No Collection)</option>
              {data.collections.map((col) => (
                <option key={col.id} value={col.id}>
                  {col.nameEn}
                </option>
              ))}
            </select>
          </div>

          <div className="admin-filter-field">
            <label htmlFor="products-sort-select" className="admin-label">
              Sort By
            </label>
            <select
              id="products-sort-select"
              className="admin-input"
              value={sortKey}
              onChange={(event) =>
                handleFilterChange({
                  sort: event.target.value as AdminProductSortKey,
                })
              }
            >
              <option value="updated_desc">Recently Updated</option>
              <option value="updated_asc">Oldest Updated</option>
              <option value="name_asc">Name (A–Z)</option>
              <option value="price_asc">Price (Low to High)</option>
              <option value="price_desc">Price (High to Low)</option>
              <option value="stock_asc">Lowest Stock First</option>
              <option value="sort_asc">Manual Sort Order</option>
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
              ? "Refreshing catalog..."
              : `Showing ${data.items.length} of ${data.total} product${data.total === 1 ? "" : "s"}`}
          </span>
        </div>

        {data.items.length > 0 ? (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Status</th>
                  <th>Inventory</th>
                  <th>Price</th>
                  <th>Collections</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((item) => {
                  const isBusy = busyProductId === item.id;
                  const confirmingArchive = confirmArchiveId === item.id;

                  return (
                    <tr key={item.id}>
                      <td>
                        <div className="admin-product-cell">
                          {item.coverImageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={item.coverImageUrl}
                              alt={item.nameEn}
                              className="admin-thumb"
                            />
                          ) : (
                            <div className="admin-thumb admin-thumb-empty">
                              No Img
                            </div>
                          )}
                          <div>
                            <Link
                              href={`/admin/products/${item.id}`}
                              className="admin-row-title-link"
                            >
                              {item.nameEn}
                            </Link>
                            <div
                              dir="rtl"
                              lang="ar"
                              style={{
                                fontSize: "0.82rem",
                                color: "var(--espresso-soft)",
                              }}
                            >
                              {item.nameAr}
                            </div>
                            <div
                              style={{
                                fontSize: "0.75rem",
                                color: "var(--taupe)",
                              }}
                            >
                              /{item.slug}
                              {item.sku ? ` · SKU: ${item.sku}` : ""}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td>
                        <span
                          className="admin-status-pill"
                          data-tone={item.status}
                        >
                          {item.status}
                        </span>
                      </td>

                      <td>
                        <div
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: "0.25rem",
                            alignItems: "flex-start",
                          }}
                        >
                          <span
                            className="admin-status-pill"
                            data-tone={item.availability}
                          >
                            {AVAILABILITY_LABELS[item.availability]}
                          </span>
                          <span
                            style={{
                              fontSize: "0.78rem",
                              color: item.hasLowStockWarning
                                ? "var(--burgundy)"
                                : "var(--taupe)",
                            }}
                          >
                            {item.effectiveStock} in stock ·{" "}
                            {item.inventoryMode === "variants"
                              ? `${item.activeVariantCount} active variant${item.activeVariantCount === 1 ? "" : "s"}`
                              : "Standalone"}
                          </span>
                        </div>
                      </td>

                      <td>
                        {formatPrice(item.priceAmount, data.currency, "en")}
                      </td>

                      <td>
                        {item.collections.length > 0 ? (
                          <span style={{ fontSize: "0.82rem" }}>
                            {item.collections.map((c) => c.nameEn).join(", ")}
                          </span>
                        ) : (
                          <span
                            style={{
                              fontSize: "0.8rem",
                              color: "var(--taupe)",
                            }}
                          >
                            Optional (None)
                          </span>
                        )}
                      </td>

                      <td>
                        <div className="admin-row-actions">
                          <Link
                            href={`/admin/products/${item.id}`}
                            className="admin-btn-secondary"
                          >
                            Edit
                          </Link>

                          {item.status === "published" ? (
                            <button
                              type="button"
                              className="admin-btn-secondary"
                              disabled={isBusy}
                              onClick={() =>
                                void handleStatusTransition(item, "draft")
                              }
                            >
                              Unpublish
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="admin-btn-secondary"
                              disabled={isBusy}
                              onClick={() =>
                                void handleStatusTransition(item, "published")
                              }
                            >
                              Publish
                            </button>
                          )}

                          {item.status !== "archived" ? (
                            confirmingArchive ? (
                              <span className="admin-inline-confirm">
                                <button
                                  type="button"
                                  className="admin-btn-danger"
                                  disabled={isBusy}
                                  onClick={() =>
                                    void handleStatusTransition(item, "archived")
                                  }
                                >
                                  Confirm Archive
                                </button>
                                <button
                                  type="button"
                                  className="admin-btn-secondary"
                                  disabled={isBusy}
                                  onClick={() => setConfirmArchiveId(null)}
                                >
                                  Cancel
                                </button>
                              </span>
                            ) : (
                              <button
                                type="button"
                                className="admin-btn-secondary"
                                disabled={isBusy}
                                onClick={() => setConfirmArchiveId(item.id)}
                              >
                                Archive
                              </button>
                            )
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="admin-empty-box">
            {hasActiveFilters ? (
              <>
                No products match your current search or filters.{" "}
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
                No products exist yet.{" "}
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
