import type { Metadata } from "next";
import { CollectionsView } from "@/features/storefront/CollectionsView";
import { generateStaticPageMetadata } from "@/lib/storefront/seo";

export async function generateMetadata(): Promise<Metadata> {
  return generateStaticPageMetadata("collections", "ar");
}

export default async function ArabicCollectionsPage() {
  return <CollectionsView locale="ar" />;
}
