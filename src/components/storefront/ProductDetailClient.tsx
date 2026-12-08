"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ProductImageLightbox } from "@/components/storefront/ProductImageLightbox";
import { formatPrice } from "@/lib/storefront/format";
import {
  localizePath,
  pickLocalized,
  type Locale,
  type StorefrontDictionary,
} from "@/lib/storefront/i18n";
import { buildStorefrontGalleryImageUrl } from "@/lib/storefront/media-url";
import type { StorefrontProductDetail } from "@/lib/storefront/queries";
import { buildWhatsAppInquiry } from "@/lib/storefront/whatsapp";

interface ProductDetailClientProps {
  product: StorefrontProductDetail;
  locale: Locale;
  currency: string;
  whatsappNumber: string | null;
  productAbsoluteUrl: string;
  dict: StorefrontDictionary;
}

export function ProductDetailClient({
  product,
  locale,
  currency,
  whatsappNumber,
  productAbsoluteUrl,
  dict,
}: ProductDetailClientProps) {
  const fallbackImage = {
    id: "fallback",
    variantId: null,
    isPrimary: true,
    sortOrder: 0,
    media: {
      id: "fallback",
      url: "/placeholders/bag-espresso.svg",
      altEn: product.nameEn,
      altAr: product.nameAr,
      width: 900,
      height: 1125,
    },
  };

  const gallery = product.images.length > 0 ? product.images : [fallbackImage];

  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    product.variants[0]?.id ?? null,
  );

  const selectedVariant =
    product.variants.find((variant) => variant.id === selectedVariantId) ?? null;

  const activeImage = gallery[selectedImageIndex] ?? gallery[0] ?? fallbackImage;
  const productName = pickLocalized(locale, product.nameEn, product.nameAr);
  const description = pickLocalized(
    locale,
    product.descriptionEn,
    product.descriptionAr,
  );
  const material = pickLocalized(locale, product.materialEn, product.materialAr);
  const dimensions = pickLocalized(
    locale,
    product.dimensionsEn,
    product.dimensionsAr,
  );
  const selectedVariantName = selectedVariant
    ? pickLocalized(
        locale,
        selectedVariant.colorNameEn,
        selectedVariant.colorNameAr,
      )
    : null;
  const effectiveSku = selectedVariant?.sku ?? product.sku;
  const effectiveAvailability =
    selectedVariant?.availability ?? product.availability;
  const availabilityLabel = dict.products.availability[effectiveAvailability];

  const inquiry = buildWhatsAppInquiry({
    phoneNumber: whatsappNumber,
    productName,
    productUrl: productAbsoluteUrl,
    variantName: selectedVariantName,
    sku: effectiveSku,
    locale,
  });

  const handleSelectVariant = (variantId: string) => {
    setSelectedVariantId(variantId);
    const matchingImageIndex = gallery.findIndex(
      (item) => item.variantId === variantId,
    );
    if (matchingImageIndex >= 0) {
      setSelectedImageIndex(matchingImageIndex);
    }
  };

  const handlePrevImage = () => {
    setSelectedImageIndex((prev) =>
      prev === 0 ? gallery.length - 1 : prev - 1,
    );
  };

  const handleNextImage = () => {
    setSelectedImageIndex((prev) =>
      prev === gallery.length - 1 ? 0 : prev + 1,
    );
  };

  const activeAlt =
    pickLocalized(locale, activeImage.media.altEn, activeImage.media.altAr) ||
    productName;

  return (
    <>
      <div className="pdp-grid">
        <div className="pdp-gallery">
          <div className="pdp-main-frame">
            <button
              type="button"
              className="pdp-main-trigger"
              aria-label={`${dict.products.openZoom}: ${activeAlt}`}
              onClick={() => setLightboxOpen(true)}
            >
              <Image
                src={buildStorefrontGalleryImageUrl(activeImage.media, "main")}
                alt={activeAlt}
                width={activeImage.media.width ?? 900}
                height={activeImage.media.height ?? 1125}
                sizes="(max-width: 900px) 100vw, 55vw"
                priority
              />
              <span className="pdp-zoom-badge" aria-hidden="true">
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="M21 21l-4.35-4.35" />
                  <path d="M11 8v6M8 11h6" />
                </svg>
                <span>{dict.products.zoomHint}</span>
              </span>
            </button>
            {gallery.length > 1 ? (
              <div className="pdp-gallery-nav">
                <button
                  type="button"
                  className="pdp-nav-btn"
                  aria-label={dict.products.previousImage}
                  onClick={handlePrevImage}
                >
                  {locale === "ar" ? "›" : "‹"}
                </button>
                <button
                  type="button"
                  className="pdp-nav-btn"
                  aria-label={dict.products.nextImage}
                  onClick={handleNextImage}
                >
                  {locale === "ar" ? "‹" : "›"}
                </button>
              </div>
            ) : null}
          </div>

          {gallery.length > 1 ? (
            <div className="pdp-thumbs">
              {gallery.map((item, idx) => {
                const thumbAlt =
                  pickLocalized(locale, item.media.altEn, item.media.altAr) ||
                  `${dict.products.imagePreviewPrefix} ${idx + 1}`;
                const isActive = idx === selectedImageIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="pdp-thumb-btn"
                    data-active={isActive}
                    aria-pressed={isActive}
                    aria-label={`${dict.products.imagePreviewPrefix} ${idx + 1}`}
                    onClick={() => {
                      if (isActive) {
                        setLightboxOpen(true);
                      } else {
                        setSelectedImageIndex(idx);
                      }
                    }}
                  >
                    <Image
                      src={buildStorefrontGalleryImageUrl(item.media, "thumb")}
                      alt={thumbAlt}
                      width={item.media.width ?? 240}
                      height={item.media.height ?? 240}
                      sizes="96px"
                    />
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

      <div className="pdp-summary">
        <div>
          {product.collections.length > 0 ? (
            <p className="eyebrow" style={{ marginBottom: "0.5rem" }}>
              {product.collections.map((col, idx) => (
                <span key={col.id}>
                  {idx > 0 ? " · " : ""}
                  <Link href={localizePath(`/collections/${col.slug}`, locale)}>
                    {pickLocalized(locale, col.nameEn, col.nameAr)}
                  </Link>
                </span>
              ))}
            </p>
          ) : null}

          <h1 className="page-title" style={{ marginBottom: "0.5rem" }}>
            {productName}
          </h1>

          <div className="pdp-price">
            {formatPrice(product.priceAmount, currency, locale)}
          </div>
        </div>

        {product.isNewArrival || product.isBestSeller || product.isFeatured ? (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem" }}>
            {product.isNewArrival ? (
              <span className="badge badge-accent">{dict.common.newBadge}</span>
            ) : null}
            {product.isBestSeller ? (
              <span className="badge">{dict.common.bestSellerBadge}</span>
            ) : null}
            {product.isFeatured ? (
              <span className="badge">{dict.common.featuredBadge}</span>
            ) : null}
          </div>
        ) : null}

        {description ? <p className="pdp-description">{description}</p> : null}

        {product.variants.length > 0 ? (
          <div className="variant-group">
            <div style={{ fontSize: "0.9rem" }}>
              <strong>{dict.products.colorLabel}:</strong>{" "}
              <span>{selectedVariantName}</span>
            </div>
            <div className="variant-options">
              {product.variants.map((variant) => {
                const variantLabel = pickLocalized(
                  locale,
                  variant.colorNameEn,
                  variant.colorNameAr,
                );
                return (
                  <button
                    key={variant.id}
                    type="button"
                    className="variant-chip"
                    data-active={variant.id === selectedVariant?.id}
                    aria-pressed={variant.id === selectedVariant?.id}
                    onClick={() => handleSelectVariant(variant.id)}
                  >
                    <span
                      className="swatch-dot"
                      style={{ backgroundColor: variant.colorHex }}
                    />
                    <span>{variantLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        <div className="pdp-cta-box">
          {inquiry.configured && inquiry.href ? (
            <a
              href={inquiry.href}
              target="_blank"
              rel="noopener noreferrer"
              className="button button-burgundy"
            >
              {dict.products.whatsappCta}
            </a>
          ) : (
            <div className="notice-box" style={{ padding: "0.9rem 1rem" }}>
              {dict.products.whatsappUnconfigured}
            </div>
          )}
          <p
            style={{
              margin: 0,
              fontSize: "0.84rem",
              color: "var(--espresso-soft)",
            }}
          >
            {dict.products.whatsappSubnote}
          </p>
        </div>

        <dl className="pdp-specs">
          <div className="pdp-spec-row">
            <dt>{dict.products.availabilityLabel}</dt>
            <dd>{availabilityLabel}</dd>
          </div>
          {effectiveSku ? (
            <div className="pdp-spec-row">
              <dt>{dict.products.skuLabel}</dt>
              <dd>
                <span dir="ltr" className="ltr-isolate">
                  {effectiveSku}
                </span>
              </dd>
            </div>
          ) : null}
          {material ? (
            <div className="pdp-spec-row">
              <dt>{dict.products.materialLabel}</dt>
              <dd>{material}</dd>
            </div>
          ) : null}
          {dimensions ? (
            <div className="pdp-spec-row">
              <dt>{dict.products.dimensionsLabel}</dt>
              <dd>{dimensions}</dd>
            </div>
          ) : null}
        </dl>
      </div>
    </div>

      {lightboxOpen ? (
        <ProductImageLightbox
          gallery={gallery}
          activeIndex={selectedImageIndex}
          productName={productName}
          locale={locale}
          dict={dict}
          onChangeIndex={setSelectedImageIndex}
          onClose={() => setLightboxOpen(false)}
        />
      ) : null}
    </>
  );
}
