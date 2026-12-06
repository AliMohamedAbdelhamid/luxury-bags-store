import type { Metadata } from "next";
import { CollectionsView } from "@/features/storefront/CollectionsView";
import { generateStaticPageMetadata } from "@/lib/storefront/seo";

export async function generateMetadata(): Promise<Metadata> {
  return generateStaticPageMetadata("collections", "en");
}

export default async function EnglishCollectionsPage() {
  return <CollectionsView locale="en" />;
}
