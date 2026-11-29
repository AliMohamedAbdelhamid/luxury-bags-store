import type { Locale } from "./i18n";

export interface WhatsAppInquiryInput {
  phoneNumber: string | null | undefined;
  productName: string;
  productUrl: string;
  variantName?: string | null;
  sku?: string | null;
  locale: Locale;
}

export interface WhatsAppInquiryResult {
  configured: boolean;
  href: string | null;
  message: string;
}

/**
 * Normalizes a configured WhatsApp number to digits suitable for `https://wa.me/<digits>`.
 */
export function normalizeWhatsAppDigits(raw: string | null | undefined): string | null {
  if (!raw) {
    return null;
  }
  const digits = raw.replace(/[^\d]/g, "");
  if (digits.length < 7 || digits.length > 15) {
    return null;
  }
  return digits;
}

/**
 * Builds a pre-filled WhatsApp inquiry link containing product name, URL, selected variant, and SKU.
 */
export function buildWhatsAppInquiry(input: WhatsAppInquiryInput): WhatsAppInquiryResult {
  const lines =
    input.locale === "ar"
      ? [
          "مرحباً، أود الاستفسار عن هذه الحقيبة:",
          `المنتج: ${input.productName}`,
          input.variantName ? `اللون / الاختيار: ${input.variantName}` : null,
          input.sku ? `رمز القطعة (SKU): ${input.sku}` : null,
          `الرابط: ${input.productUrl}`,
        ]
      : [
          "Hello, I would like to inquire about this piece:",
          `Product: ${input.productName}`,
          input.variantName ? `Color / Variant: ${input.variantName}` : null,
          input.sku ? `SKU: ${input.sku}` : null,
          `Link: ${input.productUrl}`,
        ];

  const message = lines.filter((line): line is string => Boolean(line)).join("\n");
  const digits = normalizeWhatsAppDigits(input.phoneNumber);

  if (!digits) {
    return {
      configured: false,
      href: null,
      message,
    };
  }

  return {
    configured: true,
    href: `https://wa.me/${digits}?text=${encodeURIComponent(message)}`,
    message,
  };
}
