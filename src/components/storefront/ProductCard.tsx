import Image from "next/image";
import Link from "next/link";
import { formatPrice } from "@/lib/storefront/format";
import {
  getDictionary,
  localizePath,
  pickLocalized,
  type Locale,
} from "@/lib/storefront/i18n";
import { buildStorefrontImageUrl } from "@/lib/storefront/media-url";
import type { StorefrontProductSummary } from "@/lib/storefront/queries";

interface ProductCardProps {
  product: StorefrontProductSummary;
  currency: string;
  locale: Locale;
}

export function ProductCard({ product, currency, locale }: ProductCardProps) {
  const dict = getDictionary(locale);
  const name = pickLocalized(locale, product.nameEn, product.nameAr);
  const coverUrl = product.coverImage
    ? buildStorefrontImageUrl(product.coverImage, "card")
    : "/placeholders/bag-espresso.svg";
  const coverAlt =
    pickLocalized(
      locale,
      product.coverImage?.altEn,
      product.coverImage?.altAr,
    ) || name;

  const visibleVariants = product.variants.slice(0, 5);

  return (
    <article className="product-card">
      <Link
        href={localizePath(`/products/${product.slug}`, locale)}
        tabIndex={-1}
        aria-hidden="true"
      >
        <div className="product-card-media">
          <Image
            src={coverUrl}
            alt={coverAlt}
            width={product.coverImage?.width ?? 800}
            height={product.coverImage?.height ?? 1000}
            sizes="(max-width: 520px) 100vw, (max-width: 820px) 50vw, (max-width: 1080px) 33vw, 25vw"
          />
          {product.isNewArrival || product.isBestSeller ? (
            <div className="badge-row">
              {product.isNewArrival ? (
                <span className="badge badge-accent">{dict.common.newBadge}</span>
              ) : null}
              {product.isBestSeller ? (
                <span className="badge">{dict.common.bestSellerBadge}</span>
              ) : null}
            </div>
          ) : null}
        </div>
      </Link>

      <div className="product-card-info">
        <Link href={localizePath(`/products/${product.slug}`, locale)}>
          <h3 className="product-card-title">{name}</h3>
        </Link>
        <div className="product-card-price">
          {formatPrice(product.priceAmount, currency, locale)}
        </div>
        {visibleVariants.length > 0 ? (
          <div className="swatch-dots" aria-label={dict.products.colorLabel}>
            {visibleVariants.map((variant) => {
              const colorName = pickLocalized(
                locale,
                variant.colorNameEn,
                variant.colorNameAr,
              );
              return (
                <span
                  key={variant.id}
                  className="swatch-dot"
                  style={{ backgroundColor: variant.colorHex }}
                  title={colorName}
                />
              );
            })}
          </div>
        ) : null}
      </div>
    </article>
  );
}
