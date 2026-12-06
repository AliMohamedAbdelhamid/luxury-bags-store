import type { Metadata } from "next";
import { ProductsView } from "@/features/storefront/ProductsView";
import { generateStaticPageMetadata } from "@/lib/storefront/seo";

export async function generateMetadata(): Promise<Metadata> {
  return generateStaticPageMetadata("products", "ar");
}

export default async function ArabicProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ sort?: string; category?: string }>;
}) {
  const { sort, category } = await searchParams;
  return (
    <ProductsView locale="ar" sortParam={sort} categoryParam={category} />
  );
}
