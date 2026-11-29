"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  getDictionary,
  getLocaleFromPathname,
  localizePath,
} from "@/lib/storefront/i18n";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const pathname = usePathname() || "/";
  const locale = getLocaleFromPathname(pathname);
  const dict = getDictionary(locale);

  return (
    <div className="section">
      <div className="container">
        <div className="editorial-panel" style={{ maxWidth: "42rem" }}>
          <h1 className="section-title">{dict.errors.errorTitle}</h1>
          <p className="lead-copy">{dict.errors.errorBody}</p>
          <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap" }}>
            <button
              type="button"
              className="button button-primary"
              onClick={() => reset()}
            >
              {dict.errors.retryButton}
            </button>
            <Link
              href={localizePath("/", locale)}
              className="button button-outline"
            >
              {dict.common.returnHome}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
