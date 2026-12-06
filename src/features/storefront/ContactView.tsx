import { JsonLdScript } from "@/components/storefront/JsonLdScript";
import {
  getDictionary,
  pickLocalized,
  type Locale,
} from "@/lib/storefront/i18n";
import { getStorefrontSettings } from "@/lib/storefront/queries";
import { resolveStorefrontOrigin } from "@/lib/storefront/seo";
import { buildStaticPageBreadcrumbJsonLd } from "@/lib/storefront/structured-data";
import { sanitizeExternalHttpUrl } from "@/lib/storefront/url";
import { normalizeWhatsAppDigits } from "@/lib/storefront/whatsapp";

export async function ContactView({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const [settings, origin] = await Promise.all([
    getStorefrontSettings(),
    resolveStorefrontOrigin(),
  ]);

  const whatsappDigits = normalizeWhatsAppDigits(settings.whatsappNumber);
  const instagramUrl = sanitizeExternalHttpUrl(settings.instagramUrl);
  const tiktokUrl = sanitizeExternalHttpUrl(settings.tiktokUrl);
  const facebookUrl = sanitizeExternalHttpUrl(settings.facebookUrl);
  const contactEmail = settings.contactEmail?.trim() || null;
  const locationText = pickLocalized(
    locale,
    settings.contactLocationEn,
    settings.contactLocationAr,
  );

  const breadcrumbJsonLd = buildStaticPageBreadcrumbJsonLd({
    locale,
    origin,
    page: "contact",
  });

  return (
    <>
      <JsonLdScript data={breadcrumbJsonLd} />
      <section className="page-header">
        <div className="container">
          <p className="eyebrow">{dict.contact.eyebrow}</p>
          <h1 className="page-title">{dict.contact.title}</h1>
          <p className="lead-copy">{dict.contact.subtitle}</p>
        </div>
      </section>

      <section className="section">
        <div className="container contact-grid">
          <article className="contact-card">
            <h2 className="section-title" style={{ fontSize: "1.65rem" }}>
              {dict.contact.whatsappTitle}
            </h2>
            {whatsappDigits ? (
              <>
                <p className="lead-copy">
                  <span dir="ltr" className="ltr-isolate">
                    +{whatsappDigits}
                  </span>
                </p>
                <div>
                  <a
                    href={`https://wa.me/${whatsappDigits}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="button button-burgundy"
                  >
                    {dict.contact.whatsappAction}
                  </a>
                </div>
              </>
            ) : (
              <p className="lead-copy">{dict.contact.unconfiguredLabel}</p>
            )}
          </article>

          <article className="contact-card">
            <h2 className="section-title" style={{ fontSize: "1.65rem" }}>
              {dict.contact.instagramTitle}
            </h2>
            {instagramUrl ? (
              <div>
                <a
                  href={instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="button button-outline"
                >
                  {dict.contact.instagramAction}
                </a>
              </div>
            ) : (
              <p className="lead-copy">{dict.contact.unconfiguredLabel}</p>
            )}
          </article>

          <article className="contact-card">
            <h2 className="section-title" style={{ fontSize: "1.65rem" }}>
              {dict.contact.emailTitle}
            </h2>
            {contactEmail ? (
              <a
                href={`mailto:${contactEmail}`}
                className="lead-copy"
                style={{ textDecoration: "underline" }}
              >
                <span dir="ltr" className="ltr-isolate">
                  {contactEmail}
                </span>
              </a>
            ) : (
              <p className="lead-copy">{dict.contact.unconfiguredLabel}</p>
            )}
          </article>

          <article className="contact-card">
            <h2 className="section-title" style={{ fontSize: "1.65rem" }}>
              {dict.contact.locationTitle}
            </h2>
            <p className="lead-copy">
              {locationText || dict.contact.unconfiguredLabel}
            </p>
          </article>

          {tiktokUrl ? (
            <article className="contact-card">
              <h2 className="section-title" style={{ fontSize: "1.65rem" }}>
                {dict.contact.tiktokTitle}
              </h2>
              <div>
                <a
                  href={tiktokUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="button button-outline"
                >
                  {dict.contact.tiktokAction}
                </a>
              </div>
            </article>
          ) : null}

          {facebookUrl ? (
            <article className="contact-card">
              <h2 className="section-title" style={{ fontSize: "1.65rem" }}>
                {dict.contact.facebookTitle}
              </h2>
              <div>
                <a
                  href={facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="button button-outline"
                >
                  {dict.contact.facebookAction}
                </a>
              </div>
            </article>
          ) : null}
        </div>
      </section>
    </>
  );
}
