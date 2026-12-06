import Link from "next/link";
import { JsonLdScript } from "@/components/storefront/JsonLdScript";
import {
  getDictionary,
  localizePath,
  pickLocalized,
  type Locale,
} from "@/lib/storefront/i18n";
import { getStorefrontChromeData } from "@/lib/storefront/queries";
import { resolveStorefrontOrigin } from "@/lib/storefront/seo";
import { buildStaticPageBreadcrumbJsonLd } from "@/lib/storefront/structured-data";

export async function AboutView({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const [{ settings, site, hasCollections }, origin] = await Promise.all([
    getStorefrontChromeData(),
    resolveStorefrontOrigin(),
  ]);

  const title =
    pickLocalized(locale, site.aboutTitleEn, site.aboutTitleAr) ||
    dict.about.fallbackTitle;
  const body =
    pickLocalized(locale, site.aboutBodyEn, site.aboutBodyAr) ||
    pickLocalized(locale, settings.brandDescriptionEn, settings.brandDescriptionAr) ||
    dict.about.fallbackBody;
  const storyTitle =
    pickLocalized(locale, site.brandStoryTitleEn, site.brandStoryTitleAr) ||
    dict.home.brandStoryEyebrow;
  const storyBody =
    pickLocalized(locale, site.brandStoryBodyEn, site.brandStoryBodyAr) ||
    dict.about.fallbackBody;
  const craftTitle =
    pickLocalized(
      locale,
      site.craftsmanshipTitleEn,
      site.craftsmanshipTitleAr,
    ) || dict.home.craftsmanshipEyebrow;
  const craftBody =
    pickLocalized(locale, site.craftsmanshipBodyEn, site.craftsmanshipBodyAr) ||
    dict.about.fallbackBody;

  const breadcrumbJsonLd = buildStaticPageBreadcrumbJsonLd({
    locale,
    origin,
    page: "about",
    pageLabel: title,
  });

  return (
    <>
      <JsonLdScript data={breadcrumbJsonLd} />
      <section className="page-header">
        <div className="container">
          <p className="eyebrow">{dict.about.eyebrow}</p>
          <h1 className="page-title">{title}</h1>
          <p className="lead-copy" style={{ whiteSpace: "pre-line" }}>
            {body}
          </p>
        </div>
      </section>

      <section className="section">
        <div className="container editorial-split">
          <article className="editorial-panel">
            <div>
              <p className="eyebrow">{dict.home.brandStoryEyebrow}</p>
              <h2 className="section-title" style={{ marginBottom: "1rem" }}>
                {storyTitle}
              </h2>
              <p className="lead-copy">{storyBody}</p>
            </div>
            <div>
              {hasCollections ? (
                <Link
                  href={localizePath("/collections", locale)}
                  className="button button-outline"
                >
                  {dict.common.viewAllCollections}
                </Link>
              ) : (
                <Link
                  href={localizePath("/contact", locale)}
                  className="button button-outline"
                >
                  {dict.nav.contact}
                </Link>
              )}
            </div>
          </article>

          <article className="editorial-panel editorial-panel-dark">
            <div>
              <p className="eyebrow">{dict.home.craftsmanshipEyebrow}</p>
              <h2 className="section-title" style={{ marginBottom: "1rem" }}>
                {craftTitle}
              </h2>
              <p className="lead-copy">{craftBody}</p>
            </div>
            <div>
              <Link
                href={localizePath("/products", locale)}
                className="button button-burgundy"
              >
                {dict.common.viewAllProducts}
              </Link>
            </div>
          </article>
        </div>
      </section>
    </>
  );
}
