import type { ReactNode } from "react";
import {
  getDictionary,
  getDirection,
  pickLocalized,
  type Locale,
} from "@/lib/storefront/i18n";
import type {
  StorefrontSettingsData,
  StorefrontSiteContentData,
} from "@/lib/storefront/queries";
import { buildStorefrontImageUrl } from "@/lib/storefront/media-url";
import { sanitizeStorefrontMediaSrc } from "@/lib/storefront/url";
import { Footer } from "./Footer";
import { HeaderNav } from "./HeaderNav";
import { LocaleDocumentSync } from "./LocaleDocumentSync";

interface StorefrontShellProps {
  locale: Locale;
  settings: StorefrontSettingsData;
  site: StorefrontSiteContentData;
  hasCollections?: boolean;
  children: ReactNode;
}

export function StorefrontShell({
  locale,
  settings,
  site,
  hasCollections = true,
  children,
}: StorefrontShellProps) {
  const dict = getDictionary(locale);
  const dir = getDirection(locale);
  const brandName = pickLocalized(
    locale,
    settings.brandNameEn,
    settings.brandNameAr,
  );
  const announcement = pickLocalized(
    locale,
    site.announcementEn,
    site.announcementAr,
  );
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

  const isPlaceholderBrand =
    settings.brandNameEn.toLowerCase().includes("placeholder") ||
    settings.brandNameAr.includes("التجريبي");

  return (
    <div
      className="storefront-root"
      lang={locale}
      dir={dir}
      style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}
    >
      <LocaleDocumentSync locale={locale} />

      <a href="#main-content" className="skip-link">
        {dict.skipToContent}
      </a>

      {site.showAnnouncement && announcement ? (
        <div className="announcement-bar">{announcement}</div>
      ) : null}

      <HeaderNav
        locale={locale}
        brandName={brandName}
        logoUrl={logoUrl}
        logoAlt={logoAlt}
        hasCollections={hasCollections}
        dict={dict}
      />

      {isPlaceholderBrand ? (
        <div className="placeholder-ribbon">{dict.common.placeholderNotice}</div>
      ) : null}

      <main id="main-content" style={{ flex: 1 }}>
        {children}
      </main>

      <Footer
        locale={locale}
        settings={settings}
        hasCollections={hasCollections}
        dict={dict}
      />
    </div>
  );
}
