import type { Metadata } from "next";
import { CollectionsView } from "@/features/storefront/CollectionsView";
import { getDictionary } from "@/lib/storefront/i18n";

export function generateMetadata(): Metadata {
  const dict = getDictionary("en");
  return {
    title: dict.collections.title,
    description: dict.collections.subtitle,
  };
}

export default async function EnglishCollectionsPage() {
  return <CollectionsView locale="en" />;
}
