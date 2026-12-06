import type { Metadata } from "next";
import { AboutView } from "@/features/storefront/AboutView";
import { generateStaticPageMetadata } from "@/lib/storefront/seo";

export async function generateMetadata(): Promise<Metadata> {
  return generateStaticPageMetadata("about", "ar");
}

export default async function ArabicAboutPage() {
  return <AboutView locale="ar" />;
}
