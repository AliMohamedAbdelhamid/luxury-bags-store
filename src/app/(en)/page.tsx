import { generateHomeMetadata, HomeView } from "@/features/storefront/HomeView";

export async function generateMetadata() {
  return generateHomeMetadata("en");
}

export default async function EnglishHomePage() {
  return <HomeView locale="en" />;
}
