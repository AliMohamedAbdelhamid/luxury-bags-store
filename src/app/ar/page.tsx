import { generateHomeMetadata, HomeView } from "@/features/storefront/HomeView";

export async function generateMetadata() {
  return generateHomeMetadata("ar");
}

export default async function ArabicHomePage() {
  return <HomeView locale="ar" />;
}
