import Link from "next/link";
import { CollectionCard } from "@/components/storefront/CollectionCard";
import { JsonLdScript } from "@/components/storefront/JsonLdScript";
import {
  getDictionary,
  localizePath,
  type Locale,
} from "@/lib/storefront/i18n";
import {
  getVisibleCollections,
  type StorefrontCollectionSummary,
} from "@/lib/storefront/queries";
import { resolveStorefrontOrigin } from "@/lib/storefront/seo";
import { buildStaticPageBreadcrumbJsonLd } from "@/lib/storefront/structured-data";

export function CollectionsViewContent({
  locale,
  collections,
}: {
  locale: Locale;
  collections: StorefrontCollectionSummary[];
}) {
  const dict = getDictionary(locale);

  return (
    <>
      <section className="page-header">
        <div className="container">
          <p className="eyebrow">{dict.home.featuredCollectionsEyebrow}</p>
          <h1 className="page-title">{dict.collections.title}</h1>
          <p className="lead-copy">{dict.collections.subtitle}</p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <h2 className="sr-only">{dict.collections.title}</h2>
          {collections.length > 0 ? (
            <div className="grid-collections">
              {collections.map((collection) => (
                <CollectionCard
                  key={collection.id}
                  collection={collection}
                  locale={locale}
                />
              ))}
            </div>
          ) : (
            <div className="editorial-panel" style={{ maxWidth: "42rem" }}>
              <div>
                <h2
                  className="section-title"
                  style={{ fontSize: "1.65rem", marginBottom: "0.65rem" }}
                >
                  {dict.collections.emptyTitle}
                </h2>
                <p className="lead-copy">{dict.collections.emptyBody}</p>
              </div>
              <div>
                <Link
                  href={localizePath("/products", locale)}
                  className="button button-primary"
                >
                  {dict.common.viewAllProducts}
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}

export async function CollectionsView({ locale }: { locale: Locale }) {
  const [collections, origin] = await Promise.all([
    getVisibleCollections(),
    resolveStorefrontOrigin(),
  ]);
  const breadcrumbJsonLd = buildStaticPageBreadcrumbJsonLd({
    locale,
    origin,
    page: "collections",
  });

  return (
    <>
      <JsonLdScript data={breadcrumbJsonLd} />
      <CollectionsViewContent locale={locale} collections={collections} />
    </>
  );
}
