"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  AdminCollectionLifecycleAction,
  AdminCollectionListItem,
  AdminCollectionMembershipFilter,
  AdminCollectionSortKey,
  AdminCollectionsListResult,
  AdminCollectionStateFilter,
} from "@/lib/admin/collections";

interface AdminCollectionsListClientProps {
  initialData: AdminCollectionsListResult;
  initialFilters: {
    q: string;
    state: AdminCollectionStateFilter;
    membership: AdminCollectionMembershipFilter;
    sort: AdminCollectionSortKey;
    page: number;
  };
}

function getCollectionStatusMeta(item: AdminCollectionListItem): {
  label: string;
  tone: string;
} {
  if (item.archivedAt) {
    return { label: "Archived", tone: "archived" };
  }
  if (item.isVisible) {
    return { label: "Visible", tone: "published" };
  }
  return { label: "Hidden", tone: "draft" };
}

export function AdminCollectionsListClient({
  initialData,
  initialFilters,
}: AdminCollectionsListClientProps) {
  const router = useRouter();
  const [data, setData] = useState<AdminCollectionsListResult>(initialData);
  const [searchInput, setSearchInput] = useState(initialFilters.q);
  const [appliedQuery, setAppliedQuery] = useState(initialFilters.q);
  const [stateFilter, setStateFilter] = useState<AdminCollectionStateFilter>(
    initialFilters.state,
  );
  const [membershipFilter, setMembershipFilter] =
    useState<AdminCollectionMembershipFilter>(initialFilters.membership);
  const [sortKey, setSortKey] = useState<AdminCollectionSortKey>(
    initialFilters.sort,
  );
  const [page, setPage] = useState(initialFilters.page);

  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmArchiveId, setConfirmArchiveId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const didMountRef = useRef(false);

  const buildQueryString = useCallback(
    (overrides?: {
      q?: string;
      state?: AdminCollectionStateFilter;
      membership?: AdminCollectionMembershipFilter;
      sort?: AdminCollectionSortKey;
      page?: number;
    }) => {
      const params = new URLSearchParams();
      const qVal = (overrides?.q ?? appliedQuery).trim();
      const stateVal = overrides?.state ?? stateFilter;
      const memberVal = overrides?.membership ?? membershipFilter;
      const sortVal = overrides?.sort ?? sortKey;
      const pageVal = overrides?.page ?? page;

      if (qVal) params.set("q", qVal);
      if (stateVal !== "all") params.set("state", stateVal);
      if (memberVal !== "all") params.set("membership", memberVal);
      if (sortVal !== "sort_asc") params.set("sort", sortVal);
      if (pageVal > 1) params.set("page", String(pageVal));
      return params.toString();
    },
    [appliedQuery, membershipFilter, page, sortKey, stateFilter],
  );

  const loadCollections = useCallback(
    async (overrides?: {
      q?: string;
      state?: AdminCollectionStateFilter;
      membership?: AdminCollectionMembershipFilter;
      sort?: AdminCollectionSortKey;
      page?: number;
    }) => {
      setLoading(true);
      const qs = buildQueryString(overrides);
      router.replace(qs ? `/admin/collections?${qs}` : "/admin/collections", {
        scroll: false,
      });

      try {
        const res = await fetch(
          qs ? `/api/admin/collections?${qs}` : "/api/admin/collections",
          {
            method: "GET",
            credentials: "same-origin",
            cache: "no-store",
          },
        );
        const payload = (await res.json().catch(() => null)) as
          | (AdminCollectionsListResult & { error?: string })
          | null;

        if (!res.ok || !payload) {
          setFeedback({
            tone: "error",
            message: payload?.error ?? "Unable to load collections right now.",
          });
          return;
        }

        setData(payload);
      } catch {
        setFeedback({
          tone: "error",
          message: "Network error while refreshing collections.",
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
        void loadCollections({ q: trimmed, page: 1 });
      }
    }, 280);
    return () => clearTimeout(timer);
  }, [appliedQuery, loadCollections, searchInput]);

  const handleFilterChange = (next: {
    state?: AdminCollectionStateFilter;
    membership?: AdminCollectionMembershipFilter;
    sort?: AdminCollectionSortKey;
    page?: number;
  }) => {
    if (next.state !== undefined) setStateFilter(next.state);
    if (next.membership !== undefined) setMembershipFilter(next.membership);
    if (next.sort !== undefined) setSortKey(next.sort);
    const nextPage = next.page ?? 1;
    setPage(nextPage);
    void loadCollections({ ...next, page: nextPage });
  };

  const handleClearFilters = () => {
    setSearchInput("");
    setAppliedQuery("");
    setStateFilter("all");
    setMembershipFilter("all");
    setSortKey("sort_asc");
    setPage(1);
    void loadCollections({
      q: "",
      state: "all",
      membership: "all",
      sort: "sort_asc",
      page: 1,
    });
  };

  const handleLifecycle = async (
    item: AdminCollectionListItem,
    action: AdminCollectionLifecycleAction,
  ) => {
    setBusyId(item.id);
    setConfirmArchiveId(null);
    setFeedback(null);

    try {
      const res = await fetch(`/api/admin/collections/${item.id}/lifecycle`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const payload = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!res.ok) {
        setFeedback({
          tone: "error",
          message: payload?.error ?? "Could not update collection status.",
        });
        return;
      }

      const labels: Record<AdminCollectionLifecycleAction, string> = {
        publish: "published to storefront",
        unpublish: "hidden from storefront",
        archive: "archived",
        restore: "restored as hidden",
      };
      setFeedback({
        tone: "success",
        message: `"${item.nameEn}" ${labels[action]}.`,
      });
      await loadCollections();
    } catch {
      setFeedback({
        tone: "error",
        message: "Network error while updating collection status.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const hasActiveFilters =
    Boolean(appliedQuery) ||
    stateFilter !== "all" ||
    membershipFilter !== "all" ||
    sortKey !== "sort_asc";

  return (
    <div>
      <header className="admin-page-head admin-page-head-row">
        <div>
          <h1 className="admin-page-title">Collections</h1>
          <p className="admin-page-subtitle">
            Organize optional curated handbag collections with bilingual names,
            cover/banner imagery, visibility controls, and ordered product assignments.
          </p>
        </div>
        <div className="admin-header-actions">
          <Link href="/admin/collections/new" className="button button-primary">
            + New Collection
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

      <section className="admin-panel" aria-label="Collection search and filters">
        <form
          className="admin-filter-bar admin-collection-filter-bar"
          onSubmit={(event) => {
            event.preventDefault();
            const trimmed = searchInput.trim();
            setAppliedQuery(trimmed);
            setPage(1);
            void loadCollections({ q: trimmed, page: 1 });
          }}
        >
          <div className="admin-filter-field admin-filter-search">
            <label htmlFor="collections-search" className="admin-label">
              Search
            </label>
            <input
              id="collections-search"
              type="search"
              className="admin-input"
              placeholder="Name (EN/AR) or slug..."
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
          </div>

          <div className="admin-filter-field">
            <label htmlFor="collections-state-filter" className="admin-label">
              Visibility
            </label>
            <select
              id="collections-state-filter"
              className="admin-input"
              value={stateFilter}
              onChange={(event) =>
                handleFilterChange({
                  state: event.target.value as AdminCollectionStateFilter,
                })
              }
            >
              <option value="all">All Collections</option>
              <option value="visible">Visible (Published)</option>
              <option value="hidden">Hidden (Draft)</option>
              <option value="archived">Archived</option>
            </select>
          </div>

          <div className="admin-filter-field">
            <label htmlFor="collections-membership-filter" className="admin-label">
              Products
            </label>
            <select
              id="collections-membership-filter"
              className="admin-input"
              value={membershipFilter}
              onChange={(event) =>
                handleFilterChange({
                  membership: event.target.value as AdminCollectionMembershipFilter,
                })
              }
            >
              <option value="all">Any Count</option>
              <option value="non_empty">Has Products</option>
              <option value="empty">Empty (0 Products)</option>
            </select>
          </div>

          <div className="admin-filter-field">
            <label htmlFor="collections-sort-select" className="admin-label">
              Sort By
            </label>
            <select
              id="collections-sort-select"
              className="admin-input"
              value={sortKey}
              onChange={(event) =>
                handleFilterChange({
                  sort: event.target.value as AdminCollectionSortKey,
                })
              }
            >
              <option value="sort_asc">Display Sort Order</option>
              <option value="updated_desc">Recently Updated</option>
              <option value="updated_asc">Oldest Updated</option>
              <option value="name_asc">Name (A–Z)</option>
              <option value="products_desc">Most Products</option>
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
              ? "Refreshing collections..."
              : `Showing ${data.items.length} of ${data.total} collection${data.total === 1 ? "" : "s"}`}
          </span>
        </div>

        {data.items.length > 0 ? (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Collection</th>
                  <th>Visibility</th>
                  <th>Products</th>
                  <th>Order</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((item) => {
                  const statusMeta = getCollectionStatusMeta(item);
                  const isBusy = busyId === item.id;
                  const confirmingArchive = confirmArchiveId === item.id;
                  const thumb = item.coverImageUrl ?? item.bannerImageUrl;

                  return (
                    <tr key={item.id}>
                      <td>
                        <div className="admin-product-cell">
                          {thumb ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={thumb}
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
                              href={`/admin/collections/${item.id}`}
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
                              /collections/{item.slug}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td>
                        <span
                          className="admin-status-pill"
                          data-tone={statusMeta.tone}
                        >
                          {statusMeta.label}
                        </span>
                      </td>

                      <td>
                        <div>
                          {item.totalProductCount} total
                        </div>
                        <div style={{ fontSize: "0.78rem", color: "var(--taupe)" }}>
                          {item.publishedProductCount} published
                        </div>
                      </td>

                      <td>{item.sortOrder}</td>

                      <td>
                        <div className="admin-row-actions">
                          <Link
                            href={`/admin/collections/${item.id}`}
                            className="admin-btn-secondary"
                          >
                            Edit
                          </Link>

                          {!item.archivedAt && item.isVisible ? (
                            <Link
                              href={`/collections/${item.slug}`}
                              className="admin-btn-secondary"
                              target="_blank"
                            >
                              Storefront ↗
                            </Link>
                          ) : null}

                          {item.archivedAt ? (
                            <button
                              type="button"
                              className="admin-btn-secondary"
                              disabled={isBusy}
                              onClick={() => void handleLifecycle(item, "restore")}
                            >
                              Restore
                            </button>
                          ) : (
                            <>
                              {item.isVisible ? (
                                <button
                                  type="button"
                                  className="admin-btn-secondary"
                                  disabled={isBusy}
                                  onClick={() =>
                                    void handleLifecycle(item, "unpublish")
                                  }
                                >
                                  Hide
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="admin-btn-secondary"
                                  disabled={isBusy}
                                  onClick={() =>
                                    void handleLifecycle(item, "publish")
                                  }
                                >
                                  Publish
                                </button>
                              )}

                              {confirmingArchive ? (
                                <span className="admin-inline-confirm">
                                  <button
                                    type="button"
                                    className="admin-btn-danger"
                                    disabled={isBusy}
                                    onClick={() =>
                                      void handleLifecycle(item, "archive")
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
                              )}
                            </>
                          )}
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
                No collections match your current search or filters.{" "}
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
                No collections have been created yet. Collections are optional —
                your storefront shows Products directly until you publish a
                collection.{" "}
                <Link
                  href="/admin/collections/new"
                  style={{ textDecoration: "underline" }}
                >
                  Create your first collection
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
