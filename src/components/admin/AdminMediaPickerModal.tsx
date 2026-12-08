"use client";

import { useEffect, useRef, useState } from "react";
import type { AdminMediaLibraryItem, AdminMediaLibraryResult } from "@/lib/admin/media";
import type { AdminSettingsMediaSummary } from "@/lib/admin/settings";
import {
  ADMIN_MAX_UPLOAD_BYTES,
  ADMIN_MAX_UPLOAD_MB,
  ALLOWED_IMAGE_MIME_TYPES,
  type AdminMediaUploadFolder,
} from "@/lib/media/storage";

interface AdminMediaPickerModalProps {
  isOpen: boolean;
  title: string;
  uploadFolder: AdminMediaUploadFolder;
  selectedMediaId?: string | null;
  onSelect: (media: AdminSettingsMediaSummary) => void;
  onClose: () => void;
}

const ALLOWED_MIME_SET = new Set<string>(ALLOWED_IMAGE_MIME_TYPES);

export function AdminMediaPickerModal({
  isOpen,
  title,
  uploadFolder,
  selectedMediaId,
  onSelect,
  onClose,
}: AdminMediaPickerModalProps) {
  const [items, setItems] = useState<AdminMediaLibraryItem[]>([]);
  const [q, setQ] = useState("");
  const [appliedQ, setAppliedQ] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loadedQueryKey, setLoadedQueryKey] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const queryKey = `${appliedQ.trim()}::${page}`;
  const loading = isOpen && loadedQueryKey !== queryKey && error === null;

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    const params = new URLSearchParams();
    params.set("pageSize", "12");
    params.set("page", String(page));
    params.set("sort", "newest");
    if (appliedQ.trim()) params.set("q", appliedQ.trim());

    fetch(`/api/admin/media?${params.toString()}`, {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
    })
      .then(async (res) => {
        const payload = (await res.json().catch(() => null)) as
          | (AdminMediaLibraryResult & { error?: string })
          | null;
        if (cancelled) return;
        if (!res.ok || !payload) {
          setError(payload?.error ?? "Unable to load Media Library assets.");
          return;
        }
        setError(null);
        setItems(payload.items);
        setTotalPages(payload.totalPages);
        setLoadedQueryKey(`${appliedQ.trim()}::${payload.page}`);
      })
      .catch(() => {
        if (!cancelled) {
          setError("Network error while loading Media Library.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [appliedQ, isOpen, page]);

  useEffect(() => {
    if (!isOpen) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    closeButtonRef.current?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key === "Tab" && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focusables.length > 0) {
          const first = focusables[0]!;
          const last = focusables[focusables.length - 1]!;
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      previouslyFocused?.focus?.();
    };
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  const handleUploadNew = async (fileList: FileList | null) => {
    const file = fileList?.[0];
    if (!file) return;

    if (!ALLOWED_MIME_SET.has(file.type.toLowerCase())) {
      setError(`"${file.name}": unsupported format. Allowed: JPEG, PNG, WebP, AVIF.`);
      return;
    }
    if (file.size > ADMIN_MAX_UPLOAD_BYTES) {
      setError(`"${file.name}": exceeds the ${ADMIN_MAX_UPLOAD_MB} MB maximum upload limit.`);
      return;
    }

    setUploading(true);
    setError(null);

    const fd = new FormData();
    fd.append("file", file);
    fd.append("folder", uploadFolder);

    try {
      const res = await fetch("/api/admin/media/upload", {
        method: "POST",
        credentials: "same-origin",
        body: fd,
      });
      const payload = (await res.json().catch(() => null)) as {
        error?: string;
        mediaAsset?: AdminSettingsMediaSummary;
      } | null;

      if (!res.ok || !payload?.mediaAsset) {
        setError(payload?.error ?? "Upload failed.");
        return;
      }

      onSelect(payload.mediaAsset);
      onClose();
    } catch {
      setError("Network error while uploading image.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      ref={dialogRef}
      className="admin-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="admin-modal-card">
        <div className="admin-page-head-row" style={{ marginBottom: 0 }}>
          <div>
            <h2 className="admin-panel-title">{title}</h2>
            <p className="admin-panel-note">
              Pick an existing Media Library asset or upload a new image directly to{" "}
              <code>/{uploadFolder}</code> (up to {ADMIN_MAX_UPLOAD_MB} MB).
            </p>
          </div>
          <div className="admin-header-actions">
            <label
              className="button button-primary"
              style={{ cursor: uploading ? "wait" : "pointer" }}
            >
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                disabled={uploading}
                style={{ display: "none" }}
                onChange={(event) => {
                  void handleUploadNew(event.target.files);
                  event.target.value = "";
                }}
              />
              {uploading ? "Uploading..." : "+ Upload New"}
            </label>
            <button
              ref={closeButtonRef}
              type="button"
              className="admin-btn-secondary"
              onClick={onClose}
            >
              Close
            </button>
          </div>
        </div>

        <form
          className="admin-modal-search-row"
          onSubmit={(event) => {
            event.preventDefault();
            setPage(1);
            setAppliedQ(q);
          }}
        >
          <label htmlFor="admin-media-picker-search" className="sr-only">
            Search Media Library
          </label>
          <input
            id="admin-media-picker-search"
            type="search"
            className="admin-input"
            aria-label="Search Media Library by filename or alt text"
            placeholder="Search Media Library by filename or alt text..."
            value={q}
            onChange={(event) => setQ(event.target.value)}
          />
          <button type="submit" className="admin-btn-secondary">
            Search
          </button>
        </form>

        {error ? (
          <div className="admin-alert" role="alert">
            {error}
          </div>
        ) : null}

        <div className="admin-modal-body">
          {loading ? (
            <div className="admin-empty-box">Loading Media Library assets...</div>
          ) : items.length > 0 ? (
            <div className="admin-modal-media-grid">
              {items.map((item) => {
                const isSelected = item.id === selectedMediaId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="admin-modal-media-tile"
                    data-selected={isSelected}
                    onClick={() => {
                      onSelect({
                        id: item.id,
                        url: item.url,
                        fileName: item.fileName,
                        width: item.width,
                        height: item.height,
                        altEn: item.altEn,
                        altAr: item.altAr,
                      });
                      onClose();
                    }}
                  >
                    <div className="admin-modal-media-thumb">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={item.url} alt={item.altEn || item.fileName} />
                      {item.references.totalCount > 0 ? (
                        <span className="admin-cover-badge">
                          {item.references.totalCount} in use
                        </span>
                      ) : null}
                    </div>
                    <span className="admin-modal-media-name">{item.fileName}</span>
                    <span className="admin-modal-media-meta">
                      {item.mimeType}
                      {item.width && item.height ? ` · ${item.width}×${item.height}` : ""}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="admin-empty-box">
              No Media Library assets found. Upload an image above to add and assign it.
            </div>
          )}
        </div>

        {totalPages > 1 ? (
          <div className="admin-pagination">
            <button
              type="button"
              className="admin-btn-secondary"
              disabled={loading || page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </button>
            <span style={{ fontSize: "0.84rem", color: "var(--espresso-soft)" }}>
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              className="admin-btn-secondary"
              disabled={loading || page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
