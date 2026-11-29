import {
  CollectionDetailView,
  generateCollectionDetailMetadata,
} from "@/features/storefront/CollectionDetailView";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return generateCollectionDetailMetadata("ar", slug);
}

export default async function ArabicCollectionDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ sort?: string }>;
}) {
  const [{ slug }, { sort }] = await Promise.all([params, searchParams]);
  return <CollectionDetailView locale="ar" slug={slug} sortParam={sort} />;
}
