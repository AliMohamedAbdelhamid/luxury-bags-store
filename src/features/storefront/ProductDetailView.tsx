import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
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
import { generateProductSeoMetadata } from "@/lib/storefront/seo";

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
  const [settings, detail, headerStore] = await Promise.all([
    getStorefrontSettings(),
    getPublishedProductBySlugCached(slug),
    headers(),
  ]);

  if (!detail) {
    notFound();
  }

  const host = headerStore.get("x-forwarded-host") || headerStore.get("host");
  const proto = headerStore.get("x-forwarded-proto") || "https";
  const relativePath = localizePath(`/products/${detail.product.slug}`, locale);
  const productAbsoluteUrl = host
    ? `${proto}://${host}${relativePath}`
    : relativePath;

  return (
    <>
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
