"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  AdminMediaLibraryItem,
  AdminMediaLibraryResult,
  AdminMediaMimeFilter,
  AdminMediaSortKey,
  AdminMediaUsageFilter,
  MediaReferenceSummary,
} from "@/lib/admin/media";
import {
  ADMIN_MAX_UPLOAD_BYTES,
  ADMIN_MAX_UPLOAD_MB,
} from "@/lib/media/storage";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);

interface AdminMediaLibraryClientProps {
  initialData: AdminMediaLibraryResult;
  initialFilters: {
    q: string;
    usage: AdminMediaUsageFilter;
    mimeType: AdminMediaMimeFilter;
    sort: AdminMediaSortKey;
    page: number;
  };
}

function formatBytes(sizeBytes: number): string {
  if (sizeBytes < 1024) return `${sizeBytes} B`;
  if (sizeBytes < 1024 * 1024) return `${(sizeBytes / 1024).toFixed(1)} KB`;
  return `${(sizeBytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDateUtc(value: Date | string): string {
  try {
    const dateObj = value instanceof Date ? value : new Date(value);
    return new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    }).format(dateObj);
  } catch {
    return "";
  }
}

export function AdminMediaLibraryClient({
  initialData,
  initialFilters,
}: AdminMediaLibraryClientProps) {
  const router = useRouter();
  const [data, setData] = useState<AdminMediaLibraryResult>(initialData);
  const [searchInput, setSearchInput] = useState(initialFilters.q);
  const [appliedQuery, setAppliedQuery] = useState(initialFilters.q);
  const [usageFilter, setUsageFilter] = useState<AdminMediaUsageFilter>(
    initialFilters.usage,
  );
  const [mimeFilter, setMimeFilter] = useState<AdminMediaMimeFilter>(
    initialFilters.mimeType,
  );
  const [sortKey, setSortKey] = useState<AdminMediaSortKey>(
    initialFilters.sort,
  );
  const [page, setPage] = useState(initialFilters.page);

  const [uploadFolder, setUploadFolder] = useState<
    "library" | "products" | "collections"
  >("library");
  const [uploadAltEn, setUploadAltEn] = useState("");
  const [uploadAltAr, setUploadAltAr] = useState("");
  const [uploading, setUploading] = useState(false);

  const [loading, setLoading] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyDeleteId, setBusyDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const didMountRef = useRef(false);

  const buildQueryString = useCallback(
    (overrides?: {
      q?: string;
      usage?: AdminMediaUsageFilter;
      mimeType?: AdminMediaMimeFilter;
      sort?: AdminMediaSortKey;
      page?: number;
    }) => {
      const params = new URLSearchParams();
      const qVal = (overrides?.q ?? appliedQuery).trim();
      const usageVal = overrides?.usage ?? usageFilter;
      const mimeVal = overrides?.mimeType ?? mimeFilter;
      const sortVal = overrides?.sort ?? sortKey;
      const pageVal = overrides?.page ?? page;

      if (qVal) params.set("q", qVal);
      if (usageVal !== "all") params.set("usage", usageVal);
      if (mimeVal !== "all") params.set("mimeType", mimeVal);
      if (sortVal !== "newest") params.set("sort", sortVal);
      if (pageVal > 1) params.set("page", String(pageVal));
      return params.toString();
    },
    [appliedQuery, mimeFilter, page, sortKey, usageFilter],
  );

  const loadMedia = useCallback(
    async (overrides?: {
      q?: string;
      usage?: AdminMediaUsageFilter;
      mimeType?: AdminMediaMimeFilter;
      sort?: AdminMediaSortKey;
      page?: number;
    }) => {
      setLoading(true);
      const qs = buildQueryString(overrides);
      router.replace(qs ? `/admin/media?${qs}` : "/admin/media", {
        scroll: false,
      });

      try {
        const res = await fetch(
          qs ? `/api/admin/media?${qs}` : "/api/admin/media",
          {
            method: "GET",
            credentials: "same-origin",
            cache: "no-store",
          },
        );
        const payload = (await res.json().catch(() => null)) as
          | (AdminMediaLibraryResult & { error?: string })
          | null;

        if (!res.ok || !payload) {
          setFeedback({
            tone: "error",
            message: payload?.error ?? "Unable to load media library.",
          });
          return;
        }

        setData(payload);
      } catch {
        setFeedback({
          tone: "error",
          message: "Network error while refreshing media assets.",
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
        void loadMedia({ q: trimmed, page: 1 });
      }
    }, 280);
    return () => clearTimeout(timer);
  }, [appliedQuery, loadMedia, searchInput]);

  const handleFilterChange = (next: {
    usage?: AdminMediaUsageFilter;
    mimeType?: AdminMediaMimeFilter;
    sort?: AdminMediaSortKey;
    page?: number;
  }) => {
    if (next.usage !== undefined) setUsageFilter(next.usage);
    if (next.mimeType !== undefined) setMimeFilter(next.mimeType);
    if (next.sort !== undefined) setSortKey(next.sort);
    const nextPage = next.page ?? 1;
    setPage(nextPage);
    void loadMedia({ ...next, page: nextPage });
  };

  const handleClearFilters = () => {
    setSearchInput("");
    setAppliedQuery("");
    setUsageFilter("all");
    setMimeFilter("all");
    setSortKey("newest");
    setPage(1);
    void loadMedia({
      q: "",
      usage: "all",
      mimeType: "all",
      sort: "newest",
      page: 1,
    });
  };

  const handleUploadFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    setUploading(true);
    setFeedback(null);
    const errors: string[] = [];
    let uploadedCount = 0;

    for (const file of Array.from(fileList)) {
      if (!ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
        errors.push(
          `"${file.name}": unsupported format. Allowed: JPEG, PNG, WebP, AVIF.`,
        );
        continue;
      }
      if (file.size > ADMIN_MAX_UPLOAD_BYTES) {
        errors.push(`"${file.name}": exceeds the ${ADMIN_MAX_UPLOAD_MB} MB maximum upload limit.`);
        continue;
      }

      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", uploadFolder);
      if (uploadAltEn.trim()) fd.append("altEn", uploadAltEn.trim());
      if (uploadAltAr.trim()) fd.append("altAr", uploadAltAr.trim());

      try {
        const res = await fetch("/api/admin/media/upload", {
          method: "POST",
          credentials: "same-origin",
          body: fd,
        });
        const payload = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;

        if (!res.ok) {
          errors.push(`"${file.name}": ${payload?.error ?? "Upload failed."}`);
          continue;
        }
        uploadedCount += 1;
      } catch {
        errors.push(`"${file.name}": network error during upload.`);
      }
    }

    setUploading(false);
    if (errors.length > 0) {
      setFeedback({
        tone: "error",
        message: errors.join(" "),
      });
    } else if (uploadedCount > 0) {
      setUploadAltEn("");
      setUploadAltAr("");
      setFeedback({
        tone: "success",
        message: `Uploaded ${uploadedCount} image${uploadedCount === 1 ? "" : "s"} to ImageKit & media library.`,
      });
      await loadMedia({ page: 1 });
    }
  };

  const handleDeleteAsset = async (item: AdminMediaLibraryItem) => {
    setBusyDeleteId(item.id);
    setConfirmDeleteId(null);
    setFeedback(null);

    try {
      const res = await fetch(`/api/admin/media/${item.id}`, {
        method: "DELETE",
        credentials: "same-origin",
      });
      const payload = (await res.json().catch(() => null)) as {
        error?: string;
        references?: MediaReferenceSummary;
      } | null;

      if (!res.ok) {
        setFeedback({
          tone: "error",
          message: payload?.error ?? "Could not delete media asset.",
        });
        await loadMedia();
        return;
      }

      setFeedback({
        tone: "success",
        message: `Deleted unreferenced asset "${item.fileName}".`,
      });
      await loadMedia();
    } catch {
      setFeedback({
        tone: "error",
        message: "Network error while deleting media asset.",
      });
    } finally {
      setBusyDeleteId(null);
    }
  };

  const hasActiveFilters =
    Boolean(appliedQuery) ||
    usageFilter !== "all" ||
    mimeFilter !== "all" ||
    sortKey !== "newest";

  return (
    <div>
      <header className="admin-page-head admin-page-head-row">
        <div>
          <h1 className="admin-page-title">Media Library</h1>
          <p className="admin-page-subtitle">
            Centralized ImageKit asset browser with {ADMIN_MAX_UPLOAD_MB} MB server-side uploads,
            metadata inspection, and 6-point storefront reference protection.
          </p>
        </div>
      </header>

      <section
        className="admin-stats-grid"
        aria-label="Media library summary metrics"
      >
        <article className="admin-stat-card">
          <span className="admin-stat-label">Total Assets</span>
          <span className="admin-stat-value">{data.summary.totalAssets}</span>
          <span className="admin-stat-note">Tracked in `media_assets`</span>
        </article>
        <article className="admin-stat-card">
          <span className="admin-stat-label">In Use</span>
          <span className="admin-stat-value">
            {data.summary.referencedAssets}
          </span>
          <span className="admin-stat-note">Protected from unsafe deletion</span>
        </article>
        <article className="admin-stat-card">
          <span className="admin-stat-label">Unused</span>
          <span className="admin-stat-value">{data.summary.unusedAssets}</span>
          <span className="admin-stat-note">0 references across all 6 locations</span>
        </article>
        <article className="admin-stat-card">
          <span className="admin-stat-label">Stored Volume</span>
          <span className="admin-stat-value">
            {formatBytes(data.summary.totalSizeBytes)}
          </span>
          <span className="admin-stat-note">{ADMIN_MAX_UPLOAD_MB} MB max per upload</span>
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

      {/* Upload Box */}
      <section className="admin-panel" aria-label="Upload new image">
        <div className="admin-page-head-row" style={{ marginBottom: 0 }}>
          <div>
            <h2 className="admin-panel-title">Upload Image (ImageKit)</h2>
            <p className="admin-panel-note">
              Supports JPEG, PNG, WebP, and AVIF up to {ADMIN_MAX_UPLOAD_MB} MB via server-side
              ImageKit adapter. Private keys stay strictly on the server.
            </p>
          </div>
          <label
            className="button button-primary"
            style={{ cursor: uploading ? "wait" : "pointer" }}
          >
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              multiple
              disabled={uploading}
              style={{ display: "none" }}
              onChange={(event) => {
                void handleUploadFiles(event.target.files);
                event.target.value = "";
              }}
            />
            {uploading ? "Uploading..." : "+ Upload Image"}
          </label>
        </div>

        <div className="admin-meta-grid">
          <div className="admin-field">
            <label htmlFor="media-upload-folder" className="admin-label">
              Target Folder
            </label>
            <select
              id="media-upload-folder"
              className="admin-input"
              value={uploadFolder}
              onChange={(event) =>
                setUploadFolder(
                  event.target.value as "library" | "products" | "collections",
                )
              }
            >
              <option value="library">Library (/library)</option>
              <option value="products">Products (/products)</option>
              <option value="collections">Collections (/collections)</option>
            </select>
          </div>

          <div className="admin-field">
            <label htmlFor="media-upload-alt-en" className="admin-label">
              Default Alt Text (EN)
            </label>
            <input
              id="media-upload-alt-en"
              type="text"
              className="admin-input"
              placeholder="Optional English description"
              value={uploadAltEn}
              onChange={(event) => setUploadAltEn(event.target.value)}
            />
          </div>

          <div className="admin-field">
            <label htmlFor="media-upload-alt-ar" className="admin-label">
              Default Alt Text (AR)
            </label>
            <input
              id="media-upload-alt-ar"
              type="text"
              dir="rtl"
              lang="ar"
              className="admin-input"
              placeholder="وصف اختياري بالعربية"
              value={uploadAltAr}
              onChange={(event) => setUploadAltAr(event.target.value)}
            />
          </div>
        </div>
      </section>

      {/* Filters & Grid */}
      <section
        className="admin-panel"
        style={{ marginTop: "1.5rem" }}
        aria-label="Media assets browser"
      >
        <form
          className="admin-filter-bar admin-collection-filter-bar"
          onSubmit={(event) => {
            event.preventDefault();
            const trimmed = searchInput.trim();
            setAppliedQuery(trimmed);
            setPage(1);
            void loadMedia({ q: trimmed, page: 1 });
          }}
        >
          <div className="admin-filter-field admin-filter-search">
            <label htmlFor="media-search" className="admin-label">
              Search
            </label>
            <input
              id="media-search"
              type="search"
              className="admin-input"
              placeholder="Filename, path, URL, or alt text..."
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
          </div>

          <div className="admin-filter-field">
            <label htmlFor="media-usage-filter" className="admin-label">
              Usage
            </label>
            <select
              id="media-usage-filter"
              className="admin-input"
              value={usageFilter}
              onChange={(event) =>
                handleFilterChange({
                  usage: event.target.value as AdminMediaUsageFilter,
                })
              }
            >
              <option value="all">All Assets</option>
              <option value="referenced">In Use (Referenced)</option>
              <option value="unused">Unused (0 References)</option>
            </select>
          </div>

          <div className="admin-filter-field">
            <label htmlFor="media-mime-filter" className="admin-label">
              Format
            </label>
            <select
              id="media-mime-filter"
              className="admin-input"
              value={mimeFilter}
              onChange={(event) =>
                handleFilterChange({
                  mimeType: event.target.value as AdminMediaMimeFilter,
                })
              }
            >
              <option value="all">All Formats</option>
              <option value="image/jpeg">JPEG</option>
              <option value="image/png">PNG</option>
              <option value="image/webp">WebP</option>
              <option value="image/avif">AVIF</option>
              <option value="other">Other (e.g. Demo SVG)</option>
            </select>
          </div>

          <div className="admin-filter-field">
            <label htmlFor="media-sort-select" className="admin-label">
              Sort By
            </label>
            <select
              id="media-sort-select"
              className="admin-input"
              value={sortKey}
              onChange={(event) =>
                handleFilterChange({
                  sort: event.target.value as AdminMediaSortKey,
                })
              }
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="most_used">Most Referenced</option>
              <option value="size_desc">Largest File First</option>
              <option value="name_asc">Filename (A–Z)</option>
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
              ? "Refreshing media library..."
              : `Showing ${data.items.length} of ${data.total} asset${data.total === 1 ? "" : "s"}`}
          </span>
        </div>

        {data.items.length > 0 ? (
          <div className="admin-gallery-grid">
            {data.items.map((item) => {
              const refCount = item.references.totalCount;
              const isBusy = busyDeleteId === item.id;
              const confirming = confirmDeleteId === item.id;

              return (
                <article key={item.id} className="admin-gallery-card">
                  <div className="admin-gallery-media">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={item.url} alt={item.altEn || item.fileName} />
                    <span className="admin-cover-badge">
                      {refCount > 0 ? `${refCount} in use` : "Unused"}
                    </span>
                  </div>

                  <div className="admin-gallery-controls">
                    <div>
                      <div
                        style={{
                          fontWeight: 500,
                          wordBreak: "break-word",
                          fontSize: "0.9rem",
                        }}
                      >
                        {item.fileName}
                      </div>
                      <div
                        style={{
                          fontSize: "0.76rem",
                          color: "var(--taupe)",
                          wordBreak: "break-all",
                        }}
                      >
                        {item.filePath}
                      </div>
                    </div>

                    <div className="admin-media-meta-tags">
                      <span>{item.mimeType}</span>
                      <span>{formatBytes(item.sizeBytes)}</span>
                      {item.width && item.height ? (
                        <span>
                          {item.width} × {item.height}
                        </span>
                      ) : null}
                      <span>{formatDateUtc(item.createdAt)}</span>
                      <span>{item.provider}</span>
                    </div>

                    <div className="admin-reference-box">
                      <div className="admin-label" style={{ marginBottom: "0.3rem" }}>
                        References ({refCount})
                      </div>
                      {refCount > 0 ? (
                        <ul className="admin-reference-list">
                          {item.references.items.map((refItem, idx) => (
                            <li key={`${refItem.location}-${idx}`}>
                              {refItem.href ? (
                                <Link
                                  href={refItem.href}
                                  style={{ textDecoration: "underline" }}
                                >
                                  {refItem.label}
                                </Link>
                              ) : (
                                <span>{refItem.label}</span>
                              )}{" "}
                              <span style={{ color: "var(--taupe)" }}>
                                — {refItem.detail}
                              </span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <span
                          style={{
                            fontSize: "0.8rem",
                            color: "var(--taupe)",
                          }}
                        >
                          Not referenced in product images, collection covers/banners,
                          store logo, homepage hero, or Instagram gallery.
                        </span>
                      )}
                    </div>

                    <div className="admin-row-actions">
                      {refCount > 0 ? (
                        <span
                          className="admin-blocked-note"
                          title="Remove all storefront references above before deleting."
                        >
                          Referenced ({refCount}) — cannot delete while in use
                        </span>
                      ) : confirming ? (
                        <span className="admin-inline-confirm">
                          <button
                            type="button"
                            className="admin-btn-danger"
                            disabled={isBusy}
                            onClick={() => void handleDeleteAsset(item)}
                          >
                            {isBusy ? "Deleting..." : "Confirm Delete"}
                          </button>
                          <button
                            type="button"
                            className="admin-btn-secondary"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Cancel
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          className="admin-btn-secondary"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(item.id)}
                        >
                          Delete Asset
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="admin-empty-box">
            {hasActiveFilters ? (
              <>
                No media assets match your current filters.{" "}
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
              "No media assets uploaded yet. Upload an image above or from any Product or Collection editor."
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
