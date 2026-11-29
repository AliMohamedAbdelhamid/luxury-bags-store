"use client";

import { useEffect } from "react";
import { getDirection, type Locale } from "@/lib/storefront/i18n";

/**
 * Keeps `<html>` `lang` and `dir` synchronized during Next.js App Router
 * client-side transitions between unprefixed English (`/`) and Arabic (`/ar/`).
 */
export function LocaleDocumentSync({ locale }: { locale: Locale }) {
  useEffect(() => {
    const dir = getDirection(locale);
    if (document.documentElement.lang !== locale) {
      document.documentElement.lang = locale;
    }
    if (document.documentElement.dir !== dir) {
      document.documentElement.dir = dir;
    }
  }, [locale]);

  return null;
}
