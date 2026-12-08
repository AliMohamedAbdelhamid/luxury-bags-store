import Link from "next/link";
import { JsonLdScript } from "@/components/storefront/JsonLdScript";
import { ProductCard } from "@/components/storefront/ProductCard";
import { ProductSortSelect } from "@/components/storefront/ProductSortSelect";
import {
  formatCategoryLabel,
  parseProductSortKey,
  sortProducts,
} from "@/lib/storefront/format";
import {
  getDictionary,
  localizePath,
  type Locale,
} from "@/lib/storefront/i18n";
import {
  getPublishedProducts,
  getStorefrontSettings,
} from "@/lib/storefront/queries";
import { resolveStorefrontOrigin } from "@/lib/storefront/seo";
import { buildStaticPageBreadcrumbJsonLd } from "@/lib/storefront/structured-data";

export async function ProductsView({
  locale,
  sortParam,
  categoryParam,
}: {
  locale: Locale;
  sortParam?: string;
  categoryParam?: string;
}) {
  const dict = getDictionary(locale);
  const [settings, allProducts, origin] = await Promise.all([
    getStorefrontSettings(),
    getPublishedProducts(),
    resolveStorefrontOrigin(),
  ]);

  const activeCategory = categoryParam?.trim().toLowerCase() || null;
  const filteredProducts = activeCategory
    ? allProducts.filter(
        (item) => (item.category?.trim().toLowerCase() || "") === activeCategory,
      )
    : allProducts;

  const sortKey = parseProductSortKey(sortParam);
  const sortedProducts = sortProducts(filteredProducts, sortKey);

  const countLabel =
    sortedProducts.length === 1
      ? `${sortedProducts.length} ${dict.collections.pieceSingular}`
      : `${sortedProducts.length} ${dict.collections.piecePlural}`;

  const breadcrumbJsonLd = buildStaticPageBreadcrumbJsonLd({
    locale,
    origin,
    page: "products",
  });

  return (
    <>
      <JsonLdScript data={breadcrumbJsonLd} />
      <section className="page-header">
        <div className="container">
          <p className="eyebrow">{dict.home.heroEyebrow}</p>
          <h1 className="page-title">{dict.products.title}</h1>
          <p className="lead-copy">{dict.products.subtitle}</p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <h2 className="sr-only">{dict.products.title}</h2>
          <div className="toolbar">
            <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
              <span className="eyebrow" style={{ margin: 0 }}>
                {countLabel}
              </span>
              {activeCategory ? (
                <Link
                  href={localizePath("/products", locale)}
                  className="badge"
                >
                  {formatCategoryLabel(activeCategory, locale)} ×
                </Link>
              ) : null}
            </div>

            <ProductSortSelect value={sortKey} dict={dict} />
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
              <h2
                className="section-title"
                style={{ fontSize: "1.5rem", marginBottom: "0.5rem" }}
              >
                {dict.products.emptyTitle}
              </h2>
              <p style={{ margin: 0 }}>{dict.products.emptyBody}</p>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
