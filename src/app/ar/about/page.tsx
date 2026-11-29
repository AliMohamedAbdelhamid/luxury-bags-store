import type { Metadata } from "next";
import { AboutView } from "@/features/storefront/AboutView";
import { getDictionary } from "@/lib/storefront/i18n";

export function generateMetadata(): Metadata {
  const dict = getDictionary("ar");
  return {
    title: dict.nav.about,
    description: dict.about.fallbackBody,
  };
}

export default async function ArabicAboutPage() {
  return <AboutView locale="ar" />;
}
