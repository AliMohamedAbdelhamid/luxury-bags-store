import { getDb } from "@/db";
import {
  getDictionary,
  pickLocalized,
  type Locale,
} from "@/lib/storefront/i18n";
import { queryStoreSettings } from "@/lib/storefront/queries";
import { normalizeWhatsAppDigits } from "@/lib/storefront/whatsapp";

export async function ContactView({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const db = await getDb();
  const settings = await queryStoreSettings(db);

  const whatsappDigits = normalizeWhatsAppDigits(settings.whatsappNumber);
  const locationText = pickLocalized(
    locale,
    settings.contactLocationEn,
    settings.contactLocationAr,
  );

  return (
    <>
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
            {settings.instagramUrl ? (
              <div>
                <a
                  href={settings.instagramUrl}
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
            {settings.contactEmail ? (
              <a
                href={`mailto:${settings.contactEmail}`}
                className="lead-copy"
                style={{ textDecoration: "underline" }}
              >
                <span dir="ltr" className="ltr-isolate">
                  {settings.contactEmail}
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
        </div>
      </section>
    </>
  );
}
