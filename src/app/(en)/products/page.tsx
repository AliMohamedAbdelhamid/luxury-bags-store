import type { Metadata } from "next";
import { ProductsView } from "@/features/storefront/ProductsView";
import { getDictionary } from "@/lib/storefront/i18n";

export function generateMetadata(): Metadata {
  const dict = getDictionary("en");
  return {
    title: dict.products.title,
    description: dict.products.subtitle,
  };
}

export default async function EnglishProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ sort?: string; category?: string }>;
}) {
  const { sort, category } = await searchParams;
  return (
    <ProductsView locale="en" sortParam={sort} categoryParam={category} />
  );
}
