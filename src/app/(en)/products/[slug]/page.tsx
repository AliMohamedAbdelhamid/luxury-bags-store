import {
  generateProductDetailMetadata,
  ProductDetailView,
} from "@/features/storefront/ProductDetailView";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return generateProductDetailMetadata("en", slug);
}

export default async function EnglishProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <ProductDetailView locale="en" slug={slug} />;
}
