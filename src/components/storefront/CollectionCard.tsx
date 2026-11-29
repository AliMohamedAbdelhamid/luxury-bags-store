import Image from "next/image";
import Link from "next/link";
import {
  getDictionary,
  localizePath,
  pickLocalized,
  type Locale,
} from "@/lib/storefront/i18n";
import type { StorefrontCollectionSummary } from "@/lib/storefront/queries";

interface CollectionCardProps {
  collection: StorefrontCollectionSummary;
  locale: Locale;
}

export function CollectionCard({ collection, locale }: CollectionCardProps) {
  const dict = getDictionary(locale);
  const name = pickLocalized(locale, collection.nameEn, collection.nameAr);
  const description = pickLocalized(
    locale,
    collection.descriptionEn,
    collection.descriptionAr,
  );
  const image = collection.coverImage ?? collection.bannerImage;
  const imageAlt =
    pickLocalized(locale, image?.altEn, image?.altAr) || name;
  const countLabel =
    collection.productCount === 1
      ? `${collection.productCount} ${dict.collections.pieceSingular}`
      : `${collection.productCount} ${dict.collections.piecePlural}`;

  return (
    <Link
      href={localizePath(`/collections/${collection.slug}`, locale)}
      className="collection-card"
    >
      <div className="collection-card-media">
        {image ? (
          <Image
            src={image.url}
            alt={imageAlt}
            width={image.width ?? 800}
            height={image.height ?? 1000}
          />
        ) : (
          <Image
            src="/placeholders/bag-taupe.svg"
            alt={name}
            width={800}
            height={1000}
          />
        )}
      </div>
      <div className="collection-card-body">
        <h3 className="collection-card-title">{name}</h3>
        {description ? (
          <p className="collection-card-desc">{description}</p>
        ) : null}
        <div className="collection-card-meta">
          <span>{countLabel}</span>
          <span>{dict.common.exploreCollection}</span>
        </div>
      </div>
    </Link>
  );
}
