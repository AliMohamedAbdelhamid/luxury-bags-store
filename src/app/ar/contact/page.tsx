import type { Metadata } from "next";
import { ContactView } from "@/features/storefront/ContactView";
import { generateStaticPageMetadata } from "@/lib/storefront/seo";

export async function generateMetadata(): Promise<Metadata> {
  return generateStaticPageMetadata("contact", "ar");
}

export default async function ArabicContactPage() {
  return <ContactView locale="ar" />;
}
