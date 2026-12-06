import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLdScript } from "@/components/storefront/JsonLdScript";
import { ProductCard } from "@/components/storefront/ProductCard";
import { ProductDetailClient } from "@/components/storefront/ProductDetailClient";
import {
  getDictionary,
  localizePath,
  type Locale,
} from "@/lib/storefront/i18n";
import {
  getPublishedProductBySlugCached,
  getStorefrontSettings,
} from "@/lib/storefront/queries";
import {
  generateProductSeoMetadata,
  resolveStorefrontOrigin,
} from "@/lib/storefront/seo";
import {
  buildBreadcrumbJsonLd,
  buildProductJsonLd,
} from "@/lib/storefront/structured-data";
import { pickLocalized } from "@/lib/storefront/i18n";

export async function generateProductDetailMetadata(
  locale: Locale,
  slug: string,
) {
  return generateProductSeoMetadata(locale, slug);
}

export async function ProductDetailView({
  locale,
  slug,
}: {
  locale: Locale;
  slug: string;
}) {
  const dict = getDictionary(locale);
  const [settings, detail, trustedOrigin] = await Promise.all([
    getStorefrontSettings(),
    getPublishedProductBySlugCached(slug),
    resolveStorefrontOrigin(),
  ]);

  if (!detail) {
    notFound();
  }

  const relativePath = localizePath(`/products/${detail.product.slug}`, locale);
  const productAbsoluteUrl = trustedOrigin
    ? `${trustedOrigin}${relativePath}`
    : relativePath;

  const productName = pickLocalized(
    locale,
    detail.product.nameEn,
    detail.product.nameAr,
  );
  const productJsonLd = buildProductJsonLd({
    locale,
    product: detail.product,
    settings,
    origin: trustedOrigin,
  });
  const breadcrumbJsonLd = buildBreadcrumbJsonLd({
    locale,
    origin: trustedOrigin,
    items: [
      { name: dict.nav.home, path: "/" },
      { name: dict.nav.products, path: "/products" },
      { name: productName, path: `/products/${detail.product.slug}` },
    ],
  });

  return (
    <>
      <JsonLdScript data={productJsonLd} />
      <JsonLdScript data={breadcrumbJsonLd} />
      <section className="section-tight">
        <div className="container">
          <p className="eyebrow" style={{ marginBottom: "1.5rem" }}>
            <Link href={localizePath("/products", locale)}>
              {dict.common.backToProducts}
            </Link>
          </p>

          <ProductDetailClient
            product={detail.product}
            locale={locale}
            currency={settings.currency}
            whatsappNumber={settings.whatsappNumber}
            productAbsoluteUrl={productAbsoluteUrl}
            dict={dict}
          />
        </div>
      </section>

      {detail.relatedProducts.length > 0 ? (
        <section className="section section-surface">
          <div className="container">
            <div className="section-header">
              <h2 className="section-title">{dict.products.relatedTitle}</h2>
              <Link
                href={localizePath("/products", locale)}
                className="button button-outline"
              >
                {dict.common.viewAllProducts}
              </Link>
            </div>
            <div className="grid-products">
              {detail.relatedProducts.map((item) => (
                <ProductCard
                  key={item.id}
                  product={item}
                  currency={settings.currency}
                  locale={locale}
                />
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}
