import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductCard } from "@/components/storefront/ProductCard";
import { ProductDetailClient } from "@/components/storefront/ProductDetailClient";
import { getDb } from "@/db";
import {
  getDictionary,
  localizePath,
  pickLocalized,
  type Locale,
} from "@/lib/storefront/i18n";
import {
  queryPublishedProductBySlug,
  queryStoreSettings,
} from "@/lib/storefront/queries";

export async function generateProductDetailMetadata(
  locale: Locale,
  slug: string,
) {
  const db = await getDb();
  const detail = await queryPublishedProductBySlug(db, slug);
  if (!detail) {
    return {};
  }
  const title = pickLocalized(
    locale,
    detail.product.nameEn,
    detail.product.nameAr,
  );
  const description = pickLocalized(
    locale,
    detail.product.descriptionEn,
    detail.product.descriptionAr,
  );
  return { title, description: description || undefined };
}

export async function ProductDetailView({
  locale,
  slug,
}: {
  locale: Locale;
  slug: string;
}) {
  const dict = getDictionary(locale);
  const db = await getDb();
  const [settings, detail, headerStore] = await Promise.all([
    queryStoreSettings(db),
    queryPublishedProductBySlug(db, slug),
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
