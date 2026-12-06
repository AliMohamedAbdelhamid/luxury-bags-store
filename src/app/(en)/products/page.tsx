import type { Metadata } from "next";
import { ProductsView } from "@/features/storefront/ProductsView";
import { generateStaticPageMetadata } from "@/lib/storefront/seo";

export async function generateMetadata(): Promise<Metadata> {
  return generateStaticPageMetadata("products", "en");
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
