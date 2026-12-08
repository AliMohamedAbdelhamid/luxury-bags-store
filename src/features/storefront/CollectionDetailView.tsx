import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLdScript } from "@/components/storefront/JsonLdScript";
import { ProductCard } from "@/components/storefront/ProductCard";
import { ProductSortSelect } from "@/components/storefront/ProductSortSelect";
import { parseProductSortKey, sortProducts } from "@/lib/storefront/format";
import {
  getDictionary,
  localizePath,
  pickLocalized,
  type Locale,
} from "@/lib/storefront/i18n";
import { buildStorefrontImageUrl } from "@/lib/storefront/media-url";
import {
  getCollectionDetailBySlugCached,
  getStorefrontSettings,
} from "@/lib/storefront/queries";
import {
  generateCollectionSeoMetadata,
  resolveStorefrontOrigin,
} from "@/lib/storefront/seo";
import {
  buildBreadcrumbJsonLd,
  buildCollectionPageJsonLd,
} from "@/lib/storefront/structured-data";

export async function generateCollectionDetailMetadata(
  locale: Locale,
  slug: string,
) {
  return generateCollectionSeoMetadata(locale, slug);
}

export async function CollectionDetailView({
  locale,
  slug,
  sortParam,
}: {
  locale: Locale;
  slug: string;
  sortParam?: string;
}) {
  const dict = getDictionary(locale);
  const [settings, detail, origin] = await Promise.all([
    getStorefrontSettings(),
    getCollectionDetailBySlugCached(slug),
    resolveStorefrontOrigin(),
  ]);

  if (!detail) {
    notFound();
  }

  const sortKey = parseProductSortKey(sortParam);
  const sortedProducts = sortProducts(detail.products, sortKey);
  const title = pickLocalized(
    locale,
    detail.collection.nameEn,
    detail.collection.nameAr,
  );
  const description = pickLocalized(
    locale,
    detail.collection.descriptionEn,
    detail.collection.descriptionAr,
  );
  const heroImage =
    detail.collection.bannerImage ?? detail.collection.coverImage;
  const countLabel =
    sortedProducts.length === 1
      ? `${sortedProducts.length} ${dict.collections.pieceSingular}`
      : `${sortedProducts.length} ${dict.collections.piecePlural}`;

  const collectionJsonLd = buildCollectionPageJsonLd({
    locale,
    collection: detail.collection,
    products: sortedProducts,
    origin,
  });
  const breadcrumbJsonLd = buildBreadcrumbJsonLd({
    locale,
    origin,
    items: [
      { name: dict.nav.home, path: "/" },
      { name: dict.nav.collections, path: "/collections" },
      { name: title, path: `/collections/${detail.collection.slug}` },
    ],
  });

  return (
    <>
      <JsonLdScript data={collectionJsonLd} />
      <JsonLdScript data={breadcrumbJsonLd} />
      <section className="page-header">
        <div className="container">
          <p className="eyebrow">
            <Link href={localizePath("/collections", locale)}>
              {dict.common.backToCollections}
            </Link>
          </p>
          <h1 className="page-title">{title}</h1>
          {description ? <p className="lead-copy">{description}</p> : null}

          {heroImage ? (
            <div
              style={{
                marginTop: "2rem",
                maxHeight: "340px",
                overflow: "hidden",
                border: "1px solid var(--hairline)",
                backgroundColor: "var(--ivory-card)",
              }}
            >
              <Image
                src={buildStorefrontImageUrl(heroImage, "banner")}
                alt={
                  pickLocalized(locale, heroImage.altEn, heroImage.altAr) ||
                  title
                }
                width={heroImage.width ?? 1200}
                height={heroImage.height ?? 600}
                sizes="(max-width: 1280px) 100vw, 1200px"
                style={{ width: "100%", height: "340px", objectFit: "cover" }}
              />
            </div>
          ) : null}
        </div>
      </section>

      <section className="section">
        <div className="container">
          <h2 className="sr-only">{dict.nav.products}</h2>
          <div className="toolbar">
            <span className="eyebrow" style={{ margin: 0 }}>
              {countLabel}
            </span>
            <ProductSortSelect
              value={sortKey}
              dict={dict}
              selectId="collection-sort"
            />
          </div>

          {sortedProducts.length > 0 ? (
            <div className="grid-products">
              {sortedProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  currency={settings.currency}
                  locale={locale}
                />
              ))}
            </div>
          ) : (
            <div className="notice-box">
              {dict.collections.emptyCollectionProducts}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
