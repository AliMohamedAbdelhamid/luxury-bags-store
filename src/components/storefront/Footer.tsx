import Image from "next/image";
import Link from "next/link";
import {
  localizePath,
  pickLocalized,
  type Locale,
  type StorefrontDictionary,
} from "@/lib/storefront/i18n";
import type { StorefrontSettingsData } from "@/lib/storefront/queries";
import { buildStorefrontImageUrl } from "@/lib/storefront/media-url";
import {
  sanitizeExternalHttpUrl,
  sanitizeStorefrontMediaSrc,
} from "@/lib/storefront/url";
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
  const brandDescription =
    pickLocalized(
      locale,
      settings.brandDescriptionEn,
      settings.brandDescriptionAr,
    ) || dict.footer.editorialNote;
  const rawLogoUrl = sanitizeStorefrontMediaSrc(settings.logo?.url);
  const logoUrl = rawLogoUrl
    ? buildStorefrontImageUrl(
        {
          url: rawLogoUrl,
          width: settings.logo?.width ?? null,
          height: settings.logo?.height ?? null,
        },
        "logo",
      )
    : null;
  const logoAlt =
    pickLocalized(locale, settings.logo?.altEn, settings.logo?.altAr) ||
    brandName;
  const locationText = pickLocalized(
    locale,
    settings.contactLocationEn,
    settings.contactLocationAr,
  );
  const whatsappDigits = normalizeWhatsAppDigits(settings.whatsappNumber);
  const instagramUrl = sanitizeExternalHttpUrl(settings.instagramUrl);
  const tiktokUrl = sanitizeExternalHttpUrl(settings.tiktokUrl);
  const facebookUrl = sanitizeExternalHttpUrl(settings.facebookUrl);
  const contactEmail = settings.contactEmail?.trim() || null;

  const hasAnyContact = Boolean(
    whatsappDigits ||
      instagramUrl ||
      tiktokUrl ||
      facebookUrl ||
      contactEmail ||
      locationText,
  );

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            {logoUrl ? (
              <Link
                href={localizePath("/", locale)}
                className="footer-brand-mark"
                aria-label={brandName}
              >
                <span className="footer-logo-frame">
                  <Image
                    src={logoUrl}
                    alt={logoAlt}
                    width={140}
                    height={36}
                    sizes="140px"
                    className="footer-logo-img"
                  />
                </span>
              </Link>
            ) : (
              <p className="brand-title" style={{ margin: "0 0 0.85rem" }}>
                {brandName}
              </p>
            )}
            <p
              style={{
                margin: 0,
                maxWidth: "38ch",
                color: "var(--nude)",
                fontSize: "0.94rem",
              }}
            >
              {brandDescription}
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
              {instagramUrl ? (
                <a
                  href={instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {dict.contact.instagramTitle}
                </a>
              ) : null}
              {tiktokUrl ? (
                <a
                  href={tiktokUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {dict.contact.tiktokTitle}
                </a>
              ) : null}
              {facebookUrl ? (
                <a
                  href={facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {dict.contact.facebookTitle}
                </a>
              ) : null}
              {contactEmail ? (
                <a href={`mailto:${contactEmail}`}>{contactEmail}</a>
              ) : null}
              {locationText ? <span>{locationText}</span> : null}
              {!hasAnyContact ? (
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
              aria-label={dict.nav.switchLanguageLabel}
            >
              {dict.nav.switchLanguageText}
            </Link>
          </span>
        </div>
      </div>
    </footer>
  );
}
