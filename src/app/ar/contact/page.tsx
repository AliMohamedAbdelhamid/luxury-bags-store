import type { Metadata } from "next";
import { ContactView } from "@/features/storefront/ContactView";
import { getDictionary } from "@/lib/storefront/i18n";

export function generateMetadata(): Metadata {
  const dict = getDictionary("ar");
  return {
    title: dict.contact.title,
    description: dict.contact.subtitle,
  };
}

export default async function ArabicContactPage() {
  return <ContactView locale="ar" />;
}
