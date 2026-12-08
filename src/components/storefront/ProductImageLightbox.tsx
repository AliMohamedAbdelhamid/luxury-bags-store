"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { pickLocalized, type Locale, type StorefrontDictionary } from "@/lib/storefront/i18n";
import { buildStorefrontGalleryImageUrl } from "@/lib/storefront/media-url";
import type { StorefrontProductImageItem } from "@/lib/storefront/queries";

interface ProductImageLightboxProps {
  gallery: StorefrontProductImageItem[];
  activeIndex: number;
  productName: string;
  locale: Locale;
  dict: StorefrontDictionary;
  onChangeIndex: (index: number) => void;
  onClose: () => void;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const ZOOM_STEP = 0.5;
const DOUBLE_CLICK_ZOOM = 2.5;

interface Point {
  x: number;
  y: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function distanceBetweenPoints(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function ProductImageLightbox({
  gallery,
  activeIndex,
  productName,
  locale,
  dict,
  onChangeIndex,
  onClose,
}: ProductImageLightboxProps) {
  const safeIndex = clamp(activeIndex, 0, Math.max(0, gallery.length - 1));
  const activeItem = gallery[safeIndex] ?? gallery[0];

  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const [scale, setScale] = useState(1);
  const [pan, setPan] = useState<Point>({ x: 0, y: 0 });
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [fallbackForId, setFallbackForId] = useState<string | null>(null);
  const [erroredSrc, setErroredSrc] = useState<string | null>(null);
  const [retrySeed, setRetrySeed] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const activePointersRef = useRef<Map<number, Point>>(new Map());
  const dragOriginRef = useRef<{ pointerX: number; pointerY: number; panX: number; panY: number } | null>(null);
  const pinchStateRef = useRef<{
    initialDistance: number;
    initialScale: number;
    initialPan: Point;
    lastMidpoint: Point;
  } | null>(null);

  const transformedZoomUrl = activeItem
    ? buildStorefrontGalleryImageUrl(activeItem.media, "zoom")
    : "";
  const rawUrl = activeItem?.media.url ?? "";
  const useFallbackRawUrl = Boolean(activeItem && fallbackForId === activeItem.id);
  const currentSrc = useFallbackRawUrl ? rawUrl : transformedZoomUrl;
  const isLoaded = Boolean(currentSrc && loadedSrc === currentSrc);
  const hasError = Boolean(currentSrc && erroredSrc === currentSrc);

  const altText = activeItem
    ? pickLocalized(locale, activeItem.media.altEn, activeItem.media.altAr) || productName
    : productName;

  const clampPanOffsets = useCallback((nextX: number, nextY: number, nextScale: number): Point => {
    if (nextScale <= 1) {
      return { x: 0, y: 0 };
    }
    const stage = stageRef.current;
    const img = imgRef.current;
    if (!stage || !img) {
      return { x: 0, y: 0 };
    }

    const stageW = stage.clientWidth;
    const stageH = stage.clientHeight;
    // Measure unscaled image display size when scale transform is centered.
    const rect = img.getBoundingClientRect();
    const baseW = rect.width > 0 ? rect.width / scale : stageW * 0.8;
    const baseH = rect.height > 0 ? rect.height / scale : stageH * 0.8;

    const maxOffsetX = Math.max(0, (baseW * nextScale - stageW) / 2);
    const maxOffsetY = Math.max(0, (baseH * nextScale - stageH) / 2);

    return {
      x: clamp(nextX, -maxOffsetX, maxOffsetX),
      y: clamp(nextY, -maxOffsetY, maxOffsetY),
    };
  }, [scale]);

  const applyZoom = useCallback(
    (nextScaleRaw: number, nextPanRaw?: Point) => {
      const clampedScale = clamp(Number(nextScaleRaw.toFixed(2)), MIN_ZOOM, MAX_ZOOM);
      setScale(clampedScale);
      setPan((prev) => clampPanOffsets(nextPanRaw?.x ?? prev.x, nextPanRaw?.y ?? prev.y, clampedScale));
    },
    [clampPanOffsets],
  );

  const resetZoom = useCallback(() => {
    setScale(1);
    setPan({ x: 0, y: 0 });
    setIsDragging(false);
    activePointersRef.current.clear();
    dragOriginRef.current = null;
    pinchStateRef.current = null;
  }, []);

  const handlePrev = useCallback(() => {
    if (gallery.length <= 1) return;
    resetZoom();
    onChangeIndex(safeIndex === 0 ? gallery.length - 1 : safeIndex - 1);
  }, [gallery.length, onChangeIndex, resetZoom, safeIndex]);

  const handleNext = useCallback(() => {
    if (gallery.length <= 1) return;
    resetZoom();
    onChangeIndex(safeIndex === gallery.length - 1 ? 0 : safeIndex + 1);
  }, [gallery.length, onChangeIndex, resetZoom, safeIndex]);

  // Mark already-cached image loaded via animation frame callback (no sync setState in effect).
  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      const img = imgRef.current;
      if (img && img.complete && img.naturalWidth > 0 && currentSrc) {
        setLoadedSrc(currentSrc);
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [currentSrc, retrySeed]);

  // Body scroll lock, initial focus, focus trap, and keyboard navigation.
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        if (locale === "ar") {
          handleNext();
        } else {
          handlePrev();
        }
        return;
      }

      if (event.key === "ArrowRight") {
        event.preventDefault();
        if (locale === "ar") {
          handlePrev();
        } else {
          handleNext();
        }
        return;
      }

      if (event.key === "+" || event.key === "=") {
        event.preventDefault();
        applyZoom(scale + ZOOM_STEP);
        return;
      }

      if (event.key === "-" || event.key === "_") {
        event.preventDefault();
        applyZoom(scale - ZOOM_STEP);
        return;
      }

      if (event.key === "0") {
        event.preventDefault();
        resetZoom();
        return;
      }

      if (event.key === "Tab" && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [tabindex]:not([tabindex="-1"])',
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

    const onResize = () => {
      setPan((prev) => clampPanOffsets(prev.x, prev.y, scale));
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onResize);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
      previouslyFocused?.focus?.();
    };
  }, [applyZoom, clampPanOffsets, handleNext, handlePrev, locale, onClose, resetZoom, scale]);

  // Non-passive wheel listener so wheel zooming inside the stage does not scroll the underlying page.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const handleWheel = (event: WheelEvent) => {
      if (!isLoaded || hasError) return;
      event.preventDefault();

      const direction = event.deltaY < 0 ? 1 : -1;
      const factor = Math.min(0.45, Math.max(0.15, Math.abs(event.deltaY) / 300));
      const nextScale = clamp(
        Number((scale + direction * scale * factor).toFixed(2)),
        MIN_ZOOM,
        MAX_ZOOM,
      );

      if (nextScale === scale) return;

      if (nextScale <= 1) {
        resetZoom();
        return;
      }

      const rect = stage.getBoundingClientRect();
      const pointerOffsetX = event.clientX - (rect.left + rect.width / 2);
      const pointerOffsetY = event.clientY - (rect.top + rect.height / 2);
      const ratio = nextScale / scale;
      const targetPanX = pointerOffsetX - (pointerOffsetX - pan.x) * ratio;
      const targetPanY = pointerOffsetY - (pointerOffsetY - pan.y) * ratio;

      applyZoom(nextScale, { x: targetPanX, y: targetPanY });
    };

    stage.addEventListener("wheel", handleWheel, { passive: false });
    return () => stage.removeEventListener("wheel", handleWheel);
  }, [applyZoom, hasError, isLoaded, pan.x, pan.y, resetZoom, scale]);

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isLoaded || hasError) return;
    if (event.button !== 0 && event.pointerType === "mouse") return;

    try {
      event.currentTarget.setPointerCapture?.(event.pointerId);
    } catch {
      // Ignore synthetic pointer events without an active native pointer id.
    }
    activePointersRef.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });

    const pts = Array.from(activePointersRef.current.values());
    if (pts.length === 2) {
      dragOriginRef.current = null;
      setIsDragging(false);
      pinchStateRef.current = {
        initialDistance: Math.max(10, distanceBetweenPoints(pts[0]!, pts[1]!)),
        initialScale: scale,
        initialPan: pan,
        lastMidpoint: {
          x: (pts[0]!.x + pts[1]!.x) / 2,
          y: (pts[0]!.y + pts[1]!.y) / 2,
        },
      };
      return;
    }

    if (pts.length === 1 && scale > 1) {
      pinchStateRef.current = null;
      dragOriginRef.current = {
        pointerX: event.clientX,
        pointerY: event.clientY,
        panX: pan.x,
        panY: pan.y,
      };
      setIsDragging(true);
    }
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointersRef.current.has(event.pointerId)) return;
    activePointersRef.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });

    const pts = Array.from(activePointersRef.current.values());
    if (pts.length === 2 && pinchStateRef.current) {
      const currentDist = distanceBetweenPoints(pts[0]!, pts[1]!);
      const ratio = currentDist / pinchStateRef.current.initialDistance;
      const nextScale = clamp(
        Number((pinchStateRef.current.initialScale * ratio).toFixed(2)),
        MIN_ZOOM,
        MAX_ZOOM,
      );
      const midX = (pts[0]!.x + pts[1]!.x) / 2;
      const midY = (pts[0]!.y + pts[1]!.y) / 2;
      const deltaMidX = midX - pinchStateRef.current.lastMidpoint.x;
      const deltaMidY = midY - pinchStateRef.current.lastMidpoint.y;

      applyZoom(nextScale, {
        x: pinchStateRef.current.initialPan.x + deltaMidX,
        y: pinchStateRef.current.initialPan.y + deltaMidY,
      });
      return;
    }

    if (pts.length === 1 && dragOriginRef.current && scale > 1) {
      const dx = event.clientX - dragOriginRef.current.pointerX;
      const dy = event.clientY - dragOriginRef.current.pointerY;
      setPan(
        clampPanOffsets(
          dragOriginRef.current.panX + dx,
          dragOriginRef.current.panY + dy,
          scale,
        ),
      );
    }
  };

  const handlePointerUpOrCancel = (event: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(event.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchStateRef.current = null;
    }
    if (activePointersRef.current.size === 0) {
      dragOriginRef.current = null;
      setIsDragging(false);
    }
  };

  const handleImageDoubleClick = () => {
    if (!isLoaded || hasError) return;
    if (scale > 1) {
      resetZoom();
    } else {
      applyZoom(DOUBLE_CLICK_ZOOM, { x: 0, y: 0 });
    }
  };

  const handleImageError = () => {
    if (activeItem && !useFallbackRawUrl && transformedZoomUrl !== rawUrl && rawUrl) {
      setFallbackForId(activeItem.id);
      return;
    }
    setErroredSrc(currentSrc);
  };

  if (!activeItem) return null;

  return (
    <div
      ref={dialogRef}
      className="pdp-lightbox-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`${dict.products.lightboxLabel}: ${productName}`}
      dir={locale === "ar" ? "rtl" : "ltr"}
    >
      {/* Top Toolbar */}
      <div className="pdp-lightbox-toolbar">
        <div className="pdp-lightbox-meta">
          <span className="pdp-lightbox-counter" dir="ltr">
            {safeIndex + 1} / {gallery.length}
          </span>
          <span className="pdp-lightbox-title">{productName}</span>
        </div>

        <div className="pdp-lightbox-controls">
          <button
            type="button"
            className="pdp-lightbox-ctrl-btn"
            aria-label={dict.products.zoomOut}
            disabled={!isLoaded || hasError || scale <= MIN_ZOOM}
            onClick={() => applyZoom(scale - ZOOM_STEP)}
          >
            −
          </button>
          <button
            type="button"
            className="pdp-lightbox-ctrl-btn pdp-lightbox-reset-btn"
            aria-label={dict.products.resetZoom}
            disabled={!isLoaded || hasError || scale <= MIN_ZOOM}
            onClick={resetZoom}
          >
            <span dir="ltr">{Math.round(scale * 100)}%</span>
          </button>
          <button
            type="button"
            className="pdp-lightbox-ctrl-btn"
            aria-label={dict.products.zoomIn}
            disabled={!isLoaded || hasError || scale >= MAX_ZOOM}
            onClick={() => applyZoom(scale + ZOOM_STEP)}
          >
            +
          </button>
          <button
            ref={closeButtonRef}
            type="button"
            className="pdp-lightbox-ctrl-btn pdp-lightbox-close-btn"
            aria-label={dict.products.closeLightbox}
            onClick={onClose}
          >
            ×
          </button>
        </div>
      </div>

      {/* Interactive Zoom & Pan Stage */}
      <div
        ref={stageRef}
        className="pdp-lightbox-stage"
        data-zoomed={scale > 1}
        data-dragging={isDragging}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUpOrCancel}
        onPointerCancel={handlePointerUpOrCancel}
        onDoubleClick={handleImageDoubleClick}
      >
        {!isLoaded && !hasError ? (
          <div className="pdp-lightbox-status" role="status" aria-live="polite">
            <span className="pdp-lightbox-spinner" aria-hidden="true" />
            <span>{dict.products.zoomLoading}</span>
          </div>
        ) : null}

        {hasError ? (
          <div className="pdp-lightbox-status" role="alert">
            <p style={{ margin: 0 }}>{dict.products.zoomError}</p>
            <button
              type="button"
              className="button button-outline pdp-lightbox-retry-btn"
              onClick={() => {
                setFallbackForId(null);
                setErroredSrc(null);
                setLoadedSrc(null);
                resetZoom();
                setRetrySeed((prev) => prev + 1);
              }}
            >
              {dict.products.retryZoom}
            </button>
          </div>
        ) : (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            ref={imgRef}
            key={`${activeItem.id}-${retrySeed}-${useFallbackRawUrl ? "raw" : "tr"}`}
            src={currentSrc}
            alt={altText}
            draggable={false}
            className="pdp-lightbox-img"
            data-loaded={isLoaded}
            style={{
              transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${scale})`,
            }}
            onLoad={() => {
              setErroredSrc(null);
              setLoadedSrc(currentSrc);
            }}
            onError={handleImageError}
          />
        )}

        {gallery.length > 1 ? (
          <>
            <button
              type="button"
              className="pdp-lightbox-arrow pdp-lightbox-arrow-prev"
              aria-label={dict.products.previousImage}
              onClick={handlePrev}
              onPointerDown={(e) => e.stopPropagation()}
            >
              {locale === "ar" ? "›" : "‹"}
            </button>
            <button
              type="button"
              className="pdp-lightbox-arrow pdp-lightbox-arrow-next"
              aria-label={dict.products.nextImage}
              onClick={handleNext}
              onPointerDown={(e) => e.stopPropagation()}
            >
              {locale === "ar" ? "‹" : "›"}
            </button>
          </>
        ) : null}
      </div>

      {/* Bottom Thumbnail Strip */}
      {gallery.length > 1 ? (
        <div className="pdp-lightbox-thumbs" aria-label={dict.products.imagePreviewPrefix}>
          {gallery.map((item, idx) => {
            const thumbAlt =
              pickLocalized(locale, item.media.altEn, item.media.altAr) ||
              `${dict.products.imagePreviewPrefix} ${idx + 1}`;
            return (
              <button
                key={item.id}
                type="button"
                className="pdp-lightbox-thumb-btn"
                data-active={idx === safeIndex}
                aria-pressed={idx === safeIndex}
                aria-label={`${dict.products.imagePreviewPrefix} ${idx + 1}`}
                onClick={() => {
                  resetZoom();
                  onChangeIndex(idx);
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={buildStorefrontGalleryImageUrl(item.media, "thumb")}
                  alt={thumbAlt}
                />
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
