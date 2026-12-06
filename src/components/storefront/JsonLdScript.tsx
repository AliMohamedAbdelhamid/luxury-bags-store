import {
  serializeJsonLd,
  type JsonLdObject,
} from "@/lib/storefront/structured-data";

export function JsonLdScript({ data }: { data: JsonLdObject | null }) {
  if (!data) {
    return null;
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
