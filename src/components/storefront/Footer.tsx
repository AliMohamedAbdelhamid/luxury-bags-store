import Link from "next/link";
import {
  localizePath,
  pickLocalized,
  type Locale,
  type StorefrontDictionary,
} from "@/lib/storefront/i18n";
import type { StorefrontSettingsData } from "@/lib/storefront/queries";
import { normalizeWhatsAppDigits } from "@/lib/storefront/whatsapp";

interface FooterProps {
  locale: Locale;
  settings: StorefrontSettingsData;
  hasCollections?: boolean;
  dict: StorefrontDictionary;
}

export function Footer({
  locale,
  settings,
  hasCollections = true,
  dict,
}: FooterProps) {
  const brandName = pickLocalized(
    locale,
    settings.brandNameEn,
    settings.brandNameAr,
  );
  const locationText = pickLocalized(
    locale,
    settings.contactLocationEn,
    settings.contactLocationAr,
  );
  const whatsappDigits = normalizeWhatsAppDigits(settings.whatsappNumber);

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <p className="brand-title" style={{ margin: "0 0 0.85rem" }}>
              {brandName}
            </p>
            <p
              style={{
                margin: 0,
                maxWidth: "38ch",
                color: "var(--nude)",
                fontSize: "0.94rem",
              }}
            >
              {dict.footer.editorialNote}
            </p>
          </div>

          <div>
            <h2 className="footer-heading">{dict.footer.navigationHeading}</h2>
            <div className="footer-links">
              <Link href={localizePath("/", locale)}>{dict.nav.home}</Link>
              {hasCollections ? (
                <Link href={localizePath("/collections", locale)}>
                  {dict.nav.collections}
                </Link>
              ) : null}
              <Link href={localizePath("/products", locale)}>
                {dict.nav.products}
              </Link>
              <Link href={localizePath("/about", locale)}>{dict.nav.about}</Link>
              <Link href={localizePath("/contact", locale)}>
                {dict.nav.contact}
              </Link>
            </div>
          </div>

          <div>
            <h2 className="footer-heading">{dict.footer.contactHeading}</h2>
            <div className="footer-links">
              {whatsappDigits ? (
                <a
                  href={`https://wa.me/${whatsappDigits}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {dict.contact.whatsappAction}
                </a>
              ) : null}
              {settings.instagramUrl ? (
                <a
                  href={settings.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {dict.contact.instagramTitle}
                </a>
              ) : null}
              {settings.contactEmail ? (
                <a href={`mailto:${settings.contactEmail}`}>
                  {settings.contactEmail}
                </a>
              ) : null}
              {locationText ? <span>{locationText}</span> : null}
              {!whatsappDigits &&
              !settings.instagramUrl &&
              !settings.contactEmail &&
              !locationText ? (
                <Link href={localizePath("/contact", locale)}>
                  {dict.contact.title}
                </Link>
              ) : null}
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <span>
            {brandName} — {dict.footer.rightsReserved}
          </span>
          <span>
            <Link
              href={localizePath("/", locale === "en" ? "ar" : "en")}
              hrefLang={locale === "en" ? "ar" : "en"}
            >
              {dict.nav.switchLanguageText}
            </Link>
          </span>
        </div>
      </div>
    </footer>
  );
}
