import Image from "next/image";
import Link from "next/link";
import { CollectionCard } from "@/components/storefront/CollectionCard";
import { JsonLdScript } from "@/components/storefront/JsonLdScript";
import { ProductCard } from "@/components/storefront/ProductCard";
import { formatCategoryLabel } from "@/lib/storefront/format";
import {
  getDictionary,
  localizePath,
  pickLocalized,
  type Locale,
} from "@/lib/storefront/i18n";
import { buildStorefrontImageUrl } from "@/lib/storefront/media-url";
import {
  getHomePageData,
  type StorefrontCollectionSummary,
  type StorefrontProductSummary,
  type StorefrontSettingsData,
  type StorefrontSiteContentData,
} from "@/lib/storefront/queries";
import {
  generateStaticPageMetadata,
  resolveStorefrontOrigin,
} from "@/lib/storefront/seo";
import { buildHomeStructuredData } from "@/lib/storefront/structured-data";
import {
  resolveHeroCtaTarget,
  sanitizeExternalHttpUrl,
  sanitizeStorefrontMediaSrc,
} from "@/lib/storefront/url";

export interface HomeViewContentProps {
  locale: Locale;
  settings: StorefrontSettingsData;
  site: StorefrontSiteContentData;
  collections: StorefrontCollectionSummary[];
  products: StorefrontProductSummary[];
}

export function HomeViewContent({
  locale,
  settings,
  site,
  collections,
  products,
}: HomeViewContentProps) {
  const dict = getDictionary(locale);

  const heroTitle =
    pickLocalized(locale, site.heroTitleEn, site.heroTitleAr) ||
    pickLocalized(locale, settings.brandNameEn, settings.brandNameAr);
  const heroDescription =
    pickLocalized(locale, site.heroDescriptionEn, site.heroDescriptionAr) ||
    pickLocalized(locale, settings.brandDescriptionEn, settings.brandDescriptionAr) ||
    dict.products.subtitle;
  const heroCtaText =
    pickLocalized(locale, site.heroCtaTextEn, site.heroCtaTextAr) ||
    dict.common.viewAllProducts;
  const heroCtaTarget = resolveHeroCtaTarget(site.heroCtaHref, locale);
  const rawHeroImageUrl =
    sanitizeStorefrontMediaSrc(site.heroImage?.url) ?? "/placeholders/hero-editorial.svg";
  const heroImageUrl = buildStorefrontImageUrl(
    {
      url: rawHeroImageUrl,
      width: site.heroImage?.width ?? null,
      height: site.heroImage?.height ?? null,
    },
    "hero",
  );
  const heroImageAlt =
    pickLocalized(locale, site.heroImage?.altEn, site.heroImage?.altAr) ||
    heroTitle;

  const featuredCollections = collections.slice(0, 3);
  const bestSellers = products
    .filter((product) => product.isBestSeller || product.isFeatured)
    .slice(0, 4);
  const bestSellersList =
    bestSellers.length > 0 ? bestSellers : products.slice(0, 4);

  const newArrivals = products
    .filter((product) => product.isNewArrival)
    .slice(0, 4);
  const newArrivalsList =
    newArrivals.length > 0 ? newArrivals : products.slice(0, 4);

  const categoryCounts = new Map<string, number>();
  for (const product of products) {
    if (product.category) {
      const key = product.category.trim();
      if (key) {
        categoryCounts.set(key, (categoryCounts.get(key) ?? 0) + 1);
      }
    }
  }
  const categoryEntries = Array.from(categoryCounts.entries());

  const brandStoryTitle =
    pickLocalized(locale, site.brandStoryTitleEn, site.brandStoryTitleAr) ||
    dict.about.fallbackTitle;
  const brandStoryBody =
    pickLocalized(locale, site.brandStoryBodyEn, site.brandStoryBodyAr) ||
    pickLocalized(locale, settings.brandDescriptionEn, settings.brandDescriptionAr) ||
    dict.about.fallbackBody;
  const craftsmanshipTitle =
    pickLocalized(
      locale,
      site.craftsmanshipTitleEn,
      site.craftsmanshipTitleAr,
    ) || dict.home.craftsmanshipEyebrow;
  const craftsmanshipBody =
    pickLocalized(locale, site.craftsmanshipBodyEn, site.craftsmanshipBodyAr) ||
    dict.about.fallbackBody;

  const safeInstagramUrl = sanitizeExternalHttpUrl(settings.instagramUrl);
  const safeGalleryUrls = site.instagramGalleryUrls
    .map((url) => sanitizeStorefrontMediaSrc(url))
    .filter((url): url is string => Boolean(url));

  return (
    <>
      <section className="hero-section">
        <div className="container hero-grid">
          <div>
            <p className="eyebrow">{dict.home.heroEyebrow}</p>
            <h1 className="hero-title">{heroTitle}</h1>
            <p className="hero-description">{heroDescription}</p>
            <div className="hero-actions">
              {heroCtaTarget.isExternal ? (
                <a
                  href={heroCtaTarget.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="button button-primary"
                >
                  {heroCtaText}
                </a>
              ) : (
                <Link href={heroCtaTarget.href} className="button button-primary">
                  {heroCtaText}
                </Link>
              )}
              {featuredCollections.length > 0 ? (
                <Link
                  href={localizePath("/collections", locale)}
                  className="button button-outline"
                >
                  {dict.common.viewAllCollections}
                </Link>
              ) : null}
            </div>
          </div>

          <div className="hero-media-frame">
            <Image
              src={heroImageUrl}
              alt={heroImageAlt}
              width={site.heroImage?.width ?? 1200}
              height={site.heroImage?.height ?? 1400}
              sizes="(max-width: 900px) 100vw, 48vw"
              priority
            />
          </div>
        </div>
      </section>

      {site.showFeaturedCollections && featuredCollections.length > 0 ? (
        <section className="section">
          <div className="container">
            <div className="section-header">
              <div>
                <p className="eyebrow">{dict.home.featuredCollectionsEyebrow}</p>
                <h2 className="section-title">
                  {dict.home.featuredCollectionsTitle}
                </h2>
              </div>
              <Link
                href={localizePath("/collections", locale)}
                className="button button-outline"
              >
                {dict.common.viewAllCollections}
              </Link>
            </div>

            <div className="grid-collections">
              {featuredCollections.map((collection) => (
                <CollectionCard
                  key={collection.id}
                  collection={collection}
                  locale={locale}
                />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {site.showCategories && categoryEntries.length > 0 ? (
        <section className="section section-surface">
          <div className="container">
            <div className="section-header">
              <div>
                <p className="eyebrow">{dict.home.categoriesEyebrow}</p>
                <h2 className="section-title">{dict.home.categoriesTitle}</h2>
              </div>
            </div>
            <div className="grid-categories">
              {categoryEntries.map(([slug, count]) => {
                const categoryLabel = formatCategoryLabel(slug, locale);
                const unitLabel =
                  count === 1
                    ? dict.collections.pieceSingular
                    : dict.collections.piecePlural;
                return (
                  <Link
                    key={slug}
                    href={localizePath(
                      `/products?category=${encodeURIComponent(slug)}`,
                      locale,
                    )}
                    className="category-pill"
                    aria-label={`${categoryLabel}: ${count} ${unitLabel}`}
                  >
                    <span className="category-pill-name">{categoryLabel}</span>{" "}
                    <span className="category-pill-count">
                      {count} {unitLabel}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      ) : null}

      {site.showBestSellers ? (
        <section className="section">
          <div className="container">
            <div className="section-header">
              <div>
                <p className="eyebrow">{dict.home.bestSellersEyebrow}</p>
                <h2 className="section-title">{dict.home.bestSellersTitle}</h2>
              </div>
              <Link
                href={localizePath("/products", locale)}
                className="button button-outline"
              >
                {dict.common.viewAllProducts}
              </Link>
            </div>

            {bestSellersList.length > 0 ? (
              <div className="grid-products">
                {bestSellersList.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    currency={settings.currency}
                    locale={locale}
                  />
                ))}
              </div>
            ) : (
              <div className="notice-box">{dict.home.emptyCatalogNotice}</div>
            )}
          </div>
        </section>
      ) : null}

      {site.showNewArrivals ? (
        <section className="section section-surface">
          <div className="container">
            <div className="section-header">
              <div>
                <p className="eyebrow">{dict.home.newArrivalsEyebrow}</p>
                <h2 className="section-title">{dict.home.newArrivalsTitle}</h2>
              </div>
              <Link
                href={localizePath("/products?sort=newest", locale)}
                className="button button-outline"
              >
                {dict.common.viewAllProducts}
              </Link>
            </div>

            {newArrivalsList.length > 0 ? (
              <div className="grid-products">
                {newArrivalsList.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    currency={settings.currency}
                    locale={locale}
                  />
                ))}
              </div>
            ) : (
              <div className="notice-box">{dict.home.emptyCatalogNotice}</div>
            )}
          </div>
        </section>
      ) : null}

      {site.showBrandStory || site.showCraftsmanship ? (
        <section className="section">
          <div
            className="container editorial-split"
            data-single={!(site.showBrandStory && site.showCraftsmanship)}
          >
            {site.showBrandStory ? (
              <article className="editorial-panel">
                <div>
                  <p className="eyebrow">{dict.home.brandStoryEyebrow}</p>
                  <h2 className="section-title" style={{ marginBottom: "1rem" }}>
                    {brandStoryTitle}
                  </h2>
                  <p className="lead-copy">{brandStoryBody}</p>
                </div>
                <div>
                  <Link
                    href={localizePath("/about", locale)}
                    className="button button-outline"
                  >
                    {dict.nav.about}
                  </Link>
                </div>
              </article>
            ) : null}

            {site.showCraftsmanship ? (
              <article className="editorial-panel editorial-panel-dark">
                <div>
                  <p className="eyebrow">{dict.home.craftsmanshipEyebrow}</p>
                  <h2 className="section-title" style={{ marginBottom: "1rem" }}>
                    {craftsmanshipTitle}
                  </h2>
                  <p className="lead-copy">{craftsmanshipBody}</p>
                </div>
                <div>
                  <Link
                    href={localizePath("/contact", locale)}
                    className="button button-burgundy"
                  >
                    {dict.nav.contact}
                  </Link>
                </div>
              </article>
            ) : null}
          </div>
        </section>
      ) : null}

      {site.showInstagramGallery ? (
        <section className="section section-surface">
          <div className="container">
            <div className="section-header">
              <div>
                <p className="eyebrow">{dict.home.instagramEyebrow}</p>
                <h2 className="section-title">{dict.home.instagramTitle}</h2>
              </div>
              {safeInstagramUrl ? (
                <a
                  href={safeInstagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="button button-outline"
                >
                  {dict.contact.instagramAction}
                </a>
              ) : null}
            </div>

            {safeGalleryUrls.length > 0 ? (
              <div className="instagram-grid">
                {safeGalleryUrls.slice(0, 4).map((url, idx) => (
                  <div key={`${url}-${idx}`} className="instagram-tile">
                    <Image
                      src={buildStorefrontImageUrl(url, "gallery")}
                      alt={`${dict.home.instagramTitle} ${idx + 1}`}
                      width={600}
                      height={600}
                      sizes="(max-width: 768px) 50vw, 25vw"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="notice-box">{dict.home.instagramFallbackText}</div>
            )}
          </div>
        </section>
      ) : null}
    </>
  );
}

export async function HomeView({ locale }: { locale: Locale }) {
  const [{ settings, site, collections, products }, origin] = await Promise.all([
    getHomePageData(),
    resolveStorefrontOrigin(),
  ]);
  const structuredData = buildHomeStructuredData({ locale, settings, origin });

  return (
    <>
      {structuredData.map((schema, index) => (
        <JsonLdScript key={`home-ld-${index}`} data={schema} />
      ))}
      <HomeViewContent
        locale={locale}
        settings={settings}
        site={site}
        collections={collections}
        products={products}
      />
    </>
  );
}

export async function generateHomeMetadata(locale: Locale) {
  return generateStaticPageMetadata("home", locale);
}
