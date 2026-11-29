import type { Metadata } from "next";
import { AboutView } from "@/features/storefront/AboutView";
import { getDictionary } from "@/lib/storefront/i18n";

export function generateMetadata(): Metadata {
  const dict = getDictionary("en");
  return {
    title: dict.nav.about,
    description: dict.about.fallbackBody,
  };
}

export default async function EnglishAboutPage() {
  return <AboutView locale="en" />;
}
