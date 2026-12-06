import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import {
  getDictionary,
  isLocale,
  localizePath,
  type Locale,
} from "@/lib/storefront/i18n";

export const metadata: Metadata = {
  title: "Page Not Found",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function NotFound() {
  const headerStore = await headers();
  const headerLocale = headerStore.get("x-site-locale");
  const locale: Locale =
    headerLocale && isLocale(headerLocale) ? headerLocale : "en";
  const dict = getDictionary(locale);

  return (
    <div className="section">
      <div className="container">
        <div className="editorial-panel" style={{ maxWidth: "42rem" }}>
          <p className="eyebrow">404</p>
          <h1 className="section-title">{dict.errors.notFoundTitle}</h1>
          <p className="lead-copy">{dict.errors.notFoundBody}</p>
          <div>
            <Link
              href={localizePath("/", locale)}
              className="button button-primary"
            >
              {dict.common.returnHome}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
