import Image from "next/image";
import Link from "next/link";
import {
  getDictionary,
  localizePath,
  pickLocalized,
  type Locale,
} from "@/lib/storefront/i18n";
import { buildStorefrontImageUrl } from "@/lib/storefront/media-url";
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
  const imageUrl = image
    ? buildStorefrontImageUrl(image, "card")
    : "/placeholders/bag-taupe.svg";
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
        <Image
          src={imageUrl}
          alt={imageAlt}
          width={image?.width ?? 800}
          height={image?.height ?? 1000}
          sizes="(max-width: 520px) 100vw, (max-width: 820px) 50vw, 33vw"
        />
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
