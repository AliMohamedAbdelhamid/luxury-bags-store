import type { Metadata } from "next";
import { AboutView } from "@/features/storefront/AboutView";
import { generateStaticPageMetadata } from "@/lib/storefront/seo";

export async function generateMetadata(): Promise<Metadata> {
  return generateStaticPageMetadata("about", "en");
}

export default async function EnglishAboutPage() {
  return <AboutView locale="en" />;
}
