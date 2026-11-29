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
  return generateProductDetailMetadata("ar", slug);
}

export default async function ArabicProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <ProductDetailView locale="ar" slug={slug} />;
}
