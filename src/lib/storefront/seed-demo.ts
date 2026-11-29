import { drizzle } from "drizzle-orm/d1";
import * as schema from "@/db/schema";

export interface DemoSeedResult {
  collectionsCount: number;
  productsCount: number;
  variantsCount: number;
  mediaCount: number;
}

const DEMO_MEDIA = [
  {
    id: "demo-media-hero",
    provider: "placeholder-local",
    providerFileId: "placeholder-hero-01",
    url: "/placeholders/hero-editorial.svg",
    filePath: "/placeholders/hero-editorial.svg",
    fileName: "hero-editorial.svg",
    mimeType: "image/svg+xml",
    sizeBytes: 1200,
    width: 1200,
    height: 900,
    altEn: "Placeholder editorial leather handbag hero composition",
    altAr: "صورة تجريبية لحقيبة جلدية رئيسية",
  },
  {
    id: "demo-media-espresso",
    provider: "placeholder-local",
    providerFileId: "placeholder-bag-espresso",
    url: "/placeholders/bag-espresso.svg",
    filePath: "/placeholders/bag-espresso.svg",
    fileName: "bag-espresso.svg",
    mimeType: "image/svg+xml",
    sizeBytes: 1000,
    width: 800,
    height: 1000,
    altEn: "Placeholder dark espresso structured handbag",
    altAr: "صورة تجريبية لحقيبة جلدية بلون إسبريسو",
  },
  {
    id: "demo-media-taupe",
    provider: "placeholder-local",
    providerFileId: "placeholder-bag-taupe",
    url: "/placeholders/bag-taupe.svg",
    filePath: "/placeholders/bag-taupe.svg",
    fileName: "bag-taupe.svg",
    mimeType: "image/svg+xml",
    sizeBytes: 1000,
    width: 800,
    height: 1000,
    altEn: "Placeholder leather taupe shoulder bag",
    altAr: "صورة تجريبية لحقيبة كتف بلون توب جلدي",
  },
  {
    id: "demo-media-burgundy",
    provider: "placeholder-local",
    providerFileId: "placeholder-bag-burgundy",
    url: "/placeholders/bag-burgundy.svg",
    filePath: "/placeholders/bag-burgundy.svg",
    fileName: "bag-burgundy.svg",
    mimeType: "image/svg+xml",
    sizeBytes: 1000,
    width: 800,
    height: 1000,
    altEn: "Placeholder deep burgundy top-handle bag",
    altAr: "صورة تجريبية لحقيبة يد بلون عنابي داكن",
  },
  {
    id: "demo-media-nude",
    provider: "placeholder-local",
    providerFileId: "placeholder-bag-nude",
    url: "/placeholders/bag-nude.svg",
    filePath: "/placeholders/bag-nude.svg",
    fileName: "bag-nude.svg",
    mimeType: "image/svg+xml",
    sizeBytes: 1000,
    width: 800,
    height: 1000,
    altEn: "Placeholder soft nude evening clutch",
    altAr: "صورة تجريبية لحقيبة سهرة بلون نود ناعم",
  },
];

const DEMO_COLLECTIONS = [
  {
    id: "demo-col-signature",
    slug: "signature-edition-demo",
    nameEn: "Signature Silhouettes (Demo)",
    nameAr: "الإصدار الكلاسيكي (تجريبي)",
    descriptionEn: "Placeholder editorial collection showcasing structured daily leather handbags.",
    descriptionAr: "مجموعة تجريبية تعرض الحقائب اليومية ذات الخطوط المهندسة.",
    coverMediaId: "demo-media-espresso",
    bannerMediaId: "demo-media-hero",
    sortOrder: 1,
    isVisible: true,
  },
  {
    id: "demo-col-atelier",
    slug: "atelier-day-demo",
    nameEn: "Atelier Day Carry (Demo)",
    nameAr: "مجموعة النهار (تجريبي)",
    descriptionEn: "Placeholder supple shoulder and crossbody silhouettes for effortless movement.",
    descriptionAr: "مجموعة تجريبية بتصاميم عملية للكتف والاستخدام اليومي.",
    coverMediaId: "demo-media-taupe",
    bannerMediaId: "demo-media-taupe",
    sortOrder: 2,
    isVisible: true,
  },
  {
    id: "demo-col-evening",
    slug: "evening-edit-demo",
    nameEn: "Evening Edit (Demo)",
    nameAr: "مجموعة المساء (تجريبي)",
    descriptionEn: "Placeholder compact evening clutches and refined top-handle editions.",
    descriptionAr: "مجموعة تجريبية من حقائب المساء والمناسبات بتفاصيل رقيقة.",
    coverMediaId: "demo-media-burgundy",
    bannerMediaId: "demo-media-burgundy",
    sortOrder: 3,
    isVisible: true,
  },
];

const DEMO_PRODUCTS = [
  {
    id: "demo-prod-01",
    slug: "demo-structured-tote-01",
    sku: "DEMO-BAG-01",
    status: "published" as const,
    category: "Totes",
    nameEn: "Demo Structured Tote 01",
    nameAr: "حقيبة توت تجريبية ٠١",
    descriptionEn:
      "Placeholder description for a structured calfskin-inspired tote with clean architectural gussets and restrained brass-tone clasp.",
    descriptionAr:
      "وصف تجريبي لحقيبة توت مهيكلة بتفاصيل جلدية هادئة وقفل معدني بسيط.",
    materialEn: "Placeholder Full-Grain Leather",
    materialAr: "جلد طبيعي (بيانات تجريبية)",
    dimensionsEn: "32 × 24 × 12 cm (Placeholder)",
    dimensionsAr: "٣٢ × ٢٤ × ١٢ سم (بيانات تجريبية)",
    priceAmount: 4800,
    isFeatured: true,
    isBestSeller: true,
    isNewArrival: false,
    availability: "in_stock" as const,
    sortOrder: 1,
    collectionId: "demo-col-signature",
    images: [
      { id: "demo-img-01-a", mediaAssetId: "demo-media-espresso", isPrimary: true, sortOrder: 0 },
      { id: "demo-img-01-b", mediaAssetId: "demo-media-taupe", isPrimary: false, sortOrder: 1 },
    ],
    variants: [
      {
        id: "demo-var-01-esp",
        colorNameEn: "Espresso",
        colorNameAr: "إسبريسو",
        colorHex: "#24201E",
        sku: "DEMO-BAG-01-ESP",
        stockQuantity: 4,
        availability: "in_stock" as const,
        sortOrder: 0,
      },
      {
        id: "demo-var-01-tau",
        colorNameEn: "Leather Taupe",
        colorNameAr: "توب جلدي",
        colorHex: "#795D50",
        sku: "DEMO-BAG-01-TAU",
        stockQuantity: 2,
        availability: "low_stock" as const,
        sortOrder: 1,
      },
    ],
  },
  {
    id: "demo-prod-02",
    slug: "demo-shoulder-bag-02",
    sku: "DEMO-BAG-02",
    status: "published" as const,
    category: "Shoulder Bags",
    nameEn: "Demo Supple Shoulder 02",
    nameAr: "حقيبة كتف مرنة تجريبية ٠٢",
    descriptionEn:
      "Placeholder editorial shoulder silhouette featuring an adjustable strap and softly contoured flap.",
    descriptionAr:
      "وصف تجريبي لحقيبة كتف انسيابية بحزام قابل للتعديل وطيّة أمامية ناعمة.",
    materialEn: "Placeholder Pebbled Leather",
    materialAr: "جلد محبب ناعم (بيانات تجريبية)",
    dimensionsEn: "27 × 18 × 8 cm (Placeholder)",
    dimensionsAr: "٢٧ × ١٨ × ٨ سم (بيانات تجريبية)",
    priceAmount: 3900,
    isFeatured: true,
    isBestSeller: true,
    isNewArrival: true,
    availability: "in_stock" as const,
    sortOrder: 2,
    collectionId: "demo-col-atelier",
    images: [
      { id: "demo-img-02-a", mediaAssetId: "demo-media-taupe", isPrimary: true, sortOrder: 0 },
      { id: "demo-img-02-b", mediaAssetId: "demo-media-nude", isPrimary: false, sortOrder: 1 },
    ],
    variants: [
      {
        id: "demo-var-02-tau",
        colorNameEn: "Leather Taupe",
        colorNameAr: "توب جلدي",
        colorHex: "#795D50",
        sku: "DEMO-BAG-02-TAU",
        stockQuantity: 5,
        availability: "in_stock" as const,
        sortOrder: 0,
      },
      {
        id: "demo-var-02-nud",
        colorNameEn: "Soft Nude",
        colorNameAr: "نود ناعم",
        colorHex: "#D8C8B8",
        sku: "DEMO-BAG-02-NUD",
        stockQuantity: 3,
        availability: "in_stock" as const,
        sortOrder: 1,
      },
    ],
  },
  {
    id: "demo-prod-03",
    slug: "demo-top-handle-03",
    sku: "DEMO-BAG-03",
    status: "published" as const,
    category: "Top Handle",
    nameEn: "Demo Top Handle 03",
    nameAr: "حقيبة يد علوية تجريبية ٠٣",
    descriptionEn:
      "Placeholder refined top-handle handbag proportioned for day-to-evening transitions.",
    descriptionAr:
      "وصف تجريبي لحقيبة بمقبض علوي أنيق تناسب الإطلالات النهارية والمسائية.",
    materialEn: "Placeholder Box Leather",
    materialAr: "جلد مصقول (بيانات تجريبية)",
    dimensionsEn: "24 × 19 × 10 cm (Placeholder)",
    dimensionsAr: "٢٤ × ١٩ × ١٠ سم (بيانات تجريبية)",
    priceAmount: 5200,
    isFeatured: true,
    isBestSeller: false,
    isNewArrival: true,
    availability: "made_to_order" as const,
    sortOrder: 3,
    collectionId: "demo-col-evening",
    images: [
      { id: "demo-img-03-a", mediaAssetId: "demo-media-burgundy", isPrimary: true, sortOrder: 0 },
      { id: "demo-img-03-b", mediaAssetId: "demo-media-espresso", isPrimary: false, sortOrder: 1 },
    ],
    variants: [
      {
        id: "demo-var-03-bur",
        colorNameEn: "Deep Burgundy",
        colorNameAr: "عنابي داكن",
        colorHex: "#4A292D",
        sku: "DEMO-BAG-03-BUR",
        stockQuantity: 1,
        availability: "made_to_order" as const,
        sortOrder: 0,
      },
      {
        id: "demo-var-03-esp",
        colorNameEn: "Espresso",
        colorNameAr: "إسبريسو",
        colorHex: "#24201E",
        sku: "DEMO-BAG-03-ESP",
        stockQuantity: 3,
        availability: "in_stock" as const,
        sortOrder: 1,
      },
    ],
  },
  {
    id: "demo-prod-04",
    slug: "demo-evening-clutch-04",
    sku: "DEMO-BAG-04",
    status: "published" as const,
    category: "Clutches",
    nameEn: "Demo Envelope Clutch 04",
    nameAr: "كلاتش مسائي تجريبي ٠٤",
    descriptionEn:
      "Placeholder minimalist envelope clutch finished with a quiet gold-tone bar closure.",
    descriptionAr:
      "وصف تجريبي لحقيبة كلاتش مسائية بتصميم بسيط وقفل بلون ذهبي مطفأ.",
    materialEn: "Placeholder Smooth Calfskin",
    materialAr: "جلد ناعم (بيانات تجريبية)",
    dimensionsEn: "25 × 14 × 4 cm (Placeholder)",
    dimensionsAr: "٢٥ × ١٤ × ٤ سم (بيانات تجريبية)",
    priceAmount: 3100,
    isFeatured: false,
    isBestSeller: true,
    isNewArrival: true,
    availability: "in_stock" as const,
    sortOrder: 4,
    collectionId: "demo-col-evening",
    images: [
      { id: "demo-img-04-a", mediaAssetId: "demo-media-nude", isPrimary: true, sortOrder: 0 },
      { id: "demo-img-04-b", mediaAssetId: "demo-media-burgundy", isPrimary: false, sortOrder: 1 },
    ],
    variants: [
      {
        id: "demo-var-04-nud",
        colorNameEn: "Soft Nude",
        colorNameAr: "نود ناعم",
        colorHex: "#D8C8B8",
        sku: "DEMO-BAG-04-NUD",
        stockQuantity: 6,
        availability: "in_stock" as const,
        sortOrder: 0,
      },
    ],
  },
  {
    id: "demo-prod-05",
    slug: "demo-crossbody-satchel-05",
    sku: "DEMO-BAG-05",
    status: "published" as const,
    category: "Crossbody",
    nameEn: "Demo Crossbody Satchel 05",
    nameAr: "حقيبة كروس تجريبية ٠٥",
    descriptionEn:
      "Placeholder compact crossbody bag designed with clean saddle stitching and internal card divider.",
    descriptionAr:
      "وصف تجريبي لحقيبة كروس مدمجة بخياطة دقيقة وتقسيم داخلي عملي.",
    materialEn: "Placeholder Saddle Leather",
    materialAr: "جلد سادل (بيانات تجريبية)",
    dimensionsEn: "22 × 16 × 7 cm (Placeholder)",
    dimensionsAr: "٢٢ × ١٦ × ٧ سم (بيانات تجريبية)",
    priceAmount: 3600,
    isFeatured: false,
    isBestSeller: false,
    isNewArrival: true,
    availability: "low_stock" as const,
    sortOrder: 5,
    collectionId: "demo-col-atelier",
    images: [
      { id: "demo-img-05-a", mediaAssetId: "demo-media-espresso", isPrimary: true, sortOrder: 0 },
    ],
    variants: [
      {
        id: "demo-var-05-esp",
        colorNameEn: "Espresso",
        colorNameAr: "إسبريسو",
        colorHex: "#24201E",
        sku: "DEMO-BAG-05-ESP",
        stockQuantity: 1,
        availability: "low_stock" as const,
        sortOrder: 0,
      },
    ],
  },
];

/**
 * Seeds clearly labeled placeholder/demo records into D1 idempotently for local M3 verification.
 * Does not invent real brand names, phone numbers, or social handles.
 */
export async function seedStorefrontDemoData(d1: D1Database): Promise<DemoSeedResult> {
  const db = drizzle(d1, { schema });
  const now = new Date();

  for (const media of DEMO_MEDIA) {
    await db
      .insert(schema.mediaAssets)
      .values({ ...media, createdAt: now, updatedAt: now })
      .onConflictDoNothing()
      .run();
  }

  await db
    .insert(schema.storeSettings)
    .values({
      id: "default",
      brandNameEn: "Maison Placeholder",
      brandNameAr: "دار الحقائب (تجريبي)",
      currency: "EGP",
      defaultLanguage: "en",
      supportedLanguages: ["en", "ar"],
      updatedAt: now,
    })
    .onConflictDoNothing()
    .run();

  await db
    .insert(schema.siteContent)
    .values({
      id: "default",
      announcementEn: "Placeholder Storefront Preview — Demo Catalog Active",
      announcementAr: "معاينة تجريبية للمتجر — كتالوج افتراضي مؤقت",
      heroTitleEn: "Quiet Craft, Carried Daily.",
      heroTitleAr: "حرفية هادئة تلازمك كل يوم.",
      heroDescriptionEn:
        "Placeholder editorial introduction for a leather handbag house built on proportion, restraint, and enduring materials.",
      heroDescriptionAr:
        "مقدمة تحريرية تجريبية لدار حقائب جلدية ترتكز على التوازن والبساطة وجودة الخامات.",
      heroCtaTextEn: "Explore the Collection",
      heroCtaTextAr: "استكشفي المجموعة",
      heroCtaHref: "/products",
      heroMediaId: "demo-media-hero",
      brandStoryTitleEn: "A Considered Silhouette (Placeholder)",
      brandStoryTitleAr: "تصميم مدروس (نص تجريبي)",
      brandStoryBodyEn:
        "Placeholder brand story text describing timeless feminine leather craftsmanship without excessive ornamentation.",
      brandStoryBodyAr:
        "نص تجريبي يستعرض فلسفة العلامة في تقديم حقائب جلدية راقية خالية من التكلف.",
      craftsmanshipTitleEn: "Materials & Finishing (Placeholder)",
      craftsmanshipTitleAr: "الخامات والتشطيب (نص تجريبي)",
      craftsmanshipBodyEn:
        "Placeholder craftsmanship note covering full-grain leather selection, hand-painted edges, and brushed muted-gold hardware.",
      craftsmanshipBodyAr:
        "نص تجريبي حول اختيار الجلود الطبيعية وتشطيب الحواف والإكسسوارات المعدنية الهادئة.",
      aboutTitleEn: "About the Maison (Placeholder)",
      aboutTitleAr: "عن الدار (نص تجريبي)",
      aboutBodyEn:
        "This placeholder About page will be replaced directly by the store owner through the admin dashboard in Milestone 4.",
      aboutBodyAr:
        "سيتم تحديث محتوى صفحة عن العلامة مباشرة عبر لوحة التحكم في المرحلة الرابعة.",
      instagramGalleryUrls: [],
      updatedAt: now,
    })
    .onConflictDoNothing()
    .run();

  for (const col of DEMO_COLLECTIONS) {
    await db
      .insert(schema.collections)
      .values({ ...col, createdAt: now, updatedAt: now })
      .onConflictDoNothing()
      .run();
  }

  let totalVariants = 0;
  for (const item of DEMO_PRODUCTS) {
    await db
      .insert(schema.products)
      .values({
        id: item.id,
        slug: item.slug,
        sku: item.sku,
        status: item.status,
        category: item.category,
        nameEn: item.nameEn,
        nameAr: item.nameAr,
        descriptionEn: item.descriptionEn,
        descriptionAr: item.descriptionAr,
        materialEn: item.materialEn,
        materialAr: item.materialAr,
        dimensionsEn: item.dimensionsEn,
        dimensionsAr: item.dimensionsAr,
        priceAmount: item.priceAmount,
        isFeatured: item.isFeatured,
        isBestSeller: item.isBestSeller,
        isNewArrival: item.isNewArrival,
        availability: item.availability,
        sortOrder: item.sortOrder,
        publishedAt: now,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing()
      .run();

    await db
      .insert(schema.productCollections)
      .values({
        productId: item.id,
        collectionId: item.collectionId,
        sortOrder: item.sortOrder,
      })
      .onConflictDoNothing()
      .run();

    for (const v of item.variants) {
      totalVariants++;
      await db
        .insert(schema.productVariants)
        .values({
          ...v,
          productId: item.id,
          lowStockThreshold: 2,
          isActive: true,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoNothing()
        .run();
    }

    for (const img of item.images) {
      await db
        .insert(schema.productImages)
        .values({
          ...img,
          productId: item.id,
          createdAt: now,
        })
        .onConflictDoNothing()
        .run();
    }
  }

  return {
    collectionsCount: DEMO_COLLECTIONS.length,
    productsCount: DEMO_PRODUCTS.length,
    variantsCount: totalVariants,
    mediaCount: DEMO_MEDIA.length,
  };
}
