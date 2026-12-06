export type Locale = "en" | "ar";
export type Direction = "ltr" | "rtl";

export function isLocale(value: string): value is Locale {
  return value === "en" || value === "ar";
}

export function getDirection(locale: Locale): Direction {
  return locale === "ar" ? "rtl" : "ltr";
}

export function getLocaleFromPathname(pathname: string): Locale {
  if (pathname === "/ar" || pathname.startsWith("/ar/")) {
    return "ar";
  }
  return "en";
}

/**
 * Removes an optional `/ar` prefix and normalizes to a leading-slash path.
 */
export function stripLocalePrefix(pathname: string): string {
  if (pathname === "/ar" || pathname === "/ar/") {
    return "/";
  }
  if (pathname.startsWith("/ar/")) {
    return pathname.slice(3);
  }
  return pathname.startsWith("/") ? pathname : `/${pathname}`;
}

/**
 * Maps an internal route path (with optional query string) to the target locale URL:
 * English is unprefixed (`/`), Arabic lives under `/ar/`.
 */
export function localizePath(pathWithOptionalQuery: string, locale: Locale): string {
  const [rawPath = "/", query = ""] = pathWithOptionalQuery.split("?", 2);
  const cleanPath = stripLocalePrefix(rawPath);
  const suffix = query ? `?${query}` : "";

  if (locale === "en") {
    return `${cleanPath}${suffix}`;
  }
  if (cleanPath === "/") {
    return `/ar${suffix}`;
  }
  return `/ar${cleanPath}${suffix}`;
}

/**
 * Selects the localized database field for the active locale, falling back gracefully.
 */
export function pickLocalized(
  locale: Locale,
  enValue: string | null | undefined,
  arValue: string | null | undefined,
): string {
  const primary = locale === "ar" ? arValue : enValue;
  const fallback = locale === "ar" ? enValue : arValue;
  return (primary?.trim() || fallback?.trim() || "");
}

export interface StorefrontDictionary {
  skipToContent: string;
  nav: {
    home: string;
    collections: string;
    products: string;
    about: string;
    contact: string;
    menuOpen: string;
    menuClose: string;
    switchLanguageLabel: string;
    switchLanguageText: string;
  };
  common: {
    placeholderNotice: string;
    exploreCollection: string;
    viewAllCollections: string;
    viewAllProducts: string;
    discoverPiece: string;
    newBadge: string;
    bestSellerBadge: string;
    featuredBadge: string;
    sortLabel: string;
    sortFeatured: string;
    sortNewest: string;
    sortPriceAsc: string;
    sortPriceDesc: string;
    backToCollections: string;
    backToProducts: string;
    returnHome: string;
  };
  home: {
    heroEyebrow: string;
    featuredCollectionsEyebrow: string;
    featuredCollectionsTitle: string;
    categoriesEyebrow: string;
    categoriesTitle: string;
    bestSellersEyebrow: string;
    bestSellersTitle: string;
    newArrivalsEyebrow: string;
    newArrivalsTitle: string;
    brandStoryEyebrow: string;
    craftsmanshipEyebrow: string;
    instagramEyebrow: string;
    instagramTitle: string;
    instagramFallbackText: string;
    emptyCatalogNotice: string;
  };
  collections: {
    title: string;
    subtitle: string;
    emptyTitle: string;
    emptyBody: string;
    pieceSingular: string;
    piecePlural: string;
    emptyCollectionProducts: string;
  };
  products: {
    title: string;
    subtitle: string;
    emptyTitle: string;
    emptyBody: string;
    colorLabel: string;
    skuLabel: string;
    materialLabel: string;
    dimensionsLabel: string;
    availabilityLabel: string;
    relatedTitle: string;
    whatsappCta: string;
    whatsappSubnote: string;
    whatsappUnconfigured: string;
    imagePreviewPrefix: string;
    previousImage: string;
    nextImage: string;
    openZoom: string;
    zoomHint: string;
    lightboxLabel: string;
    closeLightbox: string;
    zoomIn: string;
    zoomOut: string;
    resetZoom: string;
    zoomLoading: string;
    zoomError: string;
    retryZoom: string;
    availability: {
      in_stock: string;
      low_stock: string;
      made_to_order: string;
      out_of_stock: string;
    };
  };
  about: {
    eyebrow: string;
    fallbackTitle: string;
    fallbackBody: string;
  };
  contact: {
    eyebrow: string;
    title: string;
    subtitle: string;
    whatsappTitle: string;
    whatsappAction: string;
    instagramTitle: string;
    instagramAction: string;
    tiktokTitle: string;
    tiktokAction: string;
    facebookTitle: string;
    facebookAction: string;
    emailTitle: string;
    locationTitle: string;
    unconfiguredLabel: string;
  };
  footer: {
    navigationHeading: string;
    contactHeading: string;
    editorialNote: string;
    rightsReserved: string;
  };
  errors: {
    notFoundTitle: string;
    notFoundBody: string;
    errorTitle: string;
    errorBody: string;
    retryButton: string;
    loadingText: string;
  };
}

const EN_DICTIONARY: StorefrontDictionary = {
  skipToContent: "Skip to main content",
  nav: {
    home: "Home",
    collections: "Collections",
    products: "Products",
    about: "About",
    contact: "Contact",
    menuOpen: "Open menu",
    menuClose: "Close menu",
    switchLanguageLabel: "Switch language to Arabic",
    switchLanguageText: "العربية",
  },
  common: {
    placeholderNotice: "Preview catalog — placeholder/demo content active until final brand assets are added.",
    exploreCollection: "Explore Collection",
    viewAllCollections: "All Collections",
    viewAllProducts: "View All Pieces",
    discoverPiece: "View Piece",
    newBadge: "New",
    bestSellerBadge: "Best Seller",
    featuredBadge: "Featured",
    sortLabel: "Sort by",
    sortFeatured: "Curated Order",
    sortNewest: "Newest",
    sortPriceAsc: "Price: Low to High",
    sortPriceDesc: "Price: High to Low",
    backToCollections: "Back to Collections",
    backToProducts: "Back to All Products",
    returnHome: "Return to Home",
  },
  home: {
    heroEyebrow: "Quiet Luxury Leather Goods",
    featuredCollectionsEyebrow: "The Editions",
    featuredCollectionsTitle: "Featured Collections",
    categoriesEyebrow: "Silhouettes",
    categoriesTitle: "Curated Categories",
    bestSellersEyebrow: "Signature Pieces",
    bestSellersTitle: "Best Sellers & Highlights",
    newArrivalsEyebrow: "Latest Additions",
    newArrivalsTitle: "New Arrivals",
    brandStoryEyebrow: "Maison Story",
    craftsmanshipEyebrow: "Craftsmanship & Materials",
    instagramEyebrow: "Journal & Social",
    instagramTitle: "On Instagram",
    instagramFallbackText: "Official Instagram gallery links can be configured in the admin settings.",
    emptyCatalogNotice: "Catalog pieces are being curated. Check back soon or explore collections.",
  },
  collections: {
    title: "Collections",
    subtitle: "Seasonal and signature leather editions shaped with restrained hardware and clean lines.",
    emptyTitle: "No Collections Published Yet",
    emptyBody: "Collections will appear here once published from the store catalog.",
    pieceSingular: "piece",
    piecePlural: "pieces",
    emptyCollectionProducts: "No published pieces are assigned to this collection yet.",
  },
  products: {
    title: "The Collection",
    subtitle: "Handcrafted silhouettes designed for daily poise, quiet structure, and lasting leather character.",
    emptyTitle: "No Products Published Yet",
    emptyBody: "Published handbags will appear here once added to the catalog.",
    colorLabel: "Color",
    skuLabel: "Reference / SKU",
    materialLabel: "Material",
    dimensionsLabel: "Dimensions",
    availabilityLabel: "Availability",
    relatedTitle: "Complementary Pieces",
    whatsappCta: "Inquire via WhatsApp",
    whatsappSubnote: "Opens a direct WhatsApp conversation with your selected piece details — not an automated checkout.",
    whatsappUnconfigured: "Direct WhatsApp inquiry link will activate once the store WhatsApp number is configured.",
    imagePreviewPrefix: "View image",
    previousImage: "Previous image",
    nextImage: "Next image",
    openZoom: "Open full-resolution zoom view",
    zoomHint: "Zoom",
    lightboxLabel: "High-resolution product image viewer",
    closeLightbox: "Close viewer",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    resetZoom: "Reset zoom",
    zoomLoading: "Loading high-resolution detail...",
    zoomError: "Unable to load high-resolution image.",
    retryZoom: "Retry",
    availability: {
      in_stock: "Available",
      low_stock: "Limited Availability",
      made_to_order: "Made to Order",
      out_of_stock: "Currently Unavailable",
    },
  },
  about: {
    eyebrow: "Our Philosophy",
    fallbackTitle: "About the Maison",
    fallbackBody: "Editorial brand story, material sourcing, and craftsmanship notes will appear here once configured.",
  },
  contact: {
    eyebrow: "Client Concierge",
    title: "Contact & Inquiries",
    subtitle: "Reach our team directly via WhatsApp or Instagram for piece inquiries, availability, and personal guidance.",
    whatsappTitle: "WhatsApp Concierge",
    whatsappAction: "Message on WhatsApp",
    instagramTitle: "Instagram",
    instagramAction: "Visit Instagram",
    tiktokTitle: "TikTok",
    tiktokAction: "Visit TikTok",
    facebookTitle: "Facebook",
    facebookAction: "Visit Facebook",
    emailTitle: "Email",
    locationTitle: "Atelier / Location",
    unconfiguredLabel: "Not configured yet — update in Store Settings.",
  },
  footer: {
    navigationHeading: "Navigation",
    contactHeading: "Client Care",
    editorialNote: "Quiet luxury leather silhouettes crafted for timeless daily carry.",
    rightsReserved: "All rights reserved.",
  },
  errors: {
    notFoundTitle: "Page Not Found",
    notFoundBody: "The piece or page you requested could not be found or is no longer published.",
    errorTitle: "Unable to Load Page",
    errorBody: "A temporary issue occurred while loading this page. Please try again.",
    retryButton: "Try Again",
    loadingText: "Loading editorial catalog...",
  },
};

const AR_DICTIONARY: StorefrontDictionary = {
  skipToContent: "انتقل إلى المحتوى الرئيسي",
  nav: {
    home: "الرئيسية",
    collections: "المجموعات",
    products: "المنتجات",
    about: "عن العلامة",
    contact: "تواصل معنا",
    menuOpen: "فتح القائمة",
    menuClose: "إغلاق القائمة",
    switchLanguageLabel: "تبديل اللغة إلى الإنجليزية",
    switchLanguageText: "EN",
  },
  common: {
    placeholderNotice: "معاينة الكتالوج — محتوى تجريبي مؤقت لحين إضافة بيانات وهوية العلامة النهائية.",
    exploreCollection: "استكشف المجموعة",
    viewAllCollections: "جميع المجموعات",
    viewAllProducts: "عرض جميع الحقائب",
    discoverPiece: "عرض التفاصيل",
    newBadge: "جديد",
    bestSellerBadge: "الأكثر طلباً",
    featuredBadge: "مختار",
    sortLabel: "الترتيب حسب",
    sortFeatured: "الترتيب المختار",
    sortNewest: "الأحدث",
    sortPriceAsc: "السعر: من الأقل إلى الأعلى",
    sortPriceDesc: "السعر: من الأعلى إلى الأقل",
    backToCollections: "العودة إلى المجموعات",
    backToProducts: "العودة إلى المنتجات",
    returnHome: "العودة إلى الرئيسية",
  },
  home: {
    heroEyebrow: "مصنوعات جلدية بفخامة هادئة",
    featuredCollectionsEyebrow: "الإصدارات",
    featuredCollectionsTitle: "مجموعات مختارة",
    categoriesEyebrow: "التصاميم",
    categoriesTitle: "فئات مختارة",
    bestSellersEyebrow: "قطع مميزة",
    bestSellersTitle: "الأكثر طلباً والمختارات",
    newArrivalsEyebrow: "أحدث الإضافات",
    newArrivalsTitle: "وصل حديثاً",
    brandStoryEyebrow: "قصة العلامة",
    craftsmanshipEyebrow: "الحرفية والخامات",
    instagramEyebrow: "التواصل الاجتماعي",
    instagramTitle: "على إنستغرام",
    instagramFallbackText: "يمكن إضافة روابط معرض إنستغرام الرسمي من إعدادات المتجر.",
    emptyCatalogNotice: "جاري تنسيق القطع حالياً. تفضلي بالعودة قريباً أو استكشاف المجموعات.",
  },
  collections: {
    title: "المجموعات",
    subtitle: "إصدارات جلدية موسمية وكلاسيكية بتفاصيل هادئة وخطوط نقية.",
    emptyTitle: "لا توجد مجموعات منشورة بعد",
    emptyBody: "ستظهر المجموعات هنا فور نشرها من لوحة إدارة المتجر.",
    pieceSingular: "قطعة",
    piecePlural: "قطع",
    emptyCollectionProducts: "لا توجد قطع منشورة ضمن هذه المجموعة حالياً.",
  },
  products: {
    title: "الكتالوج الكامل",
    subtitle: "حقائب جلدية بتصاميم متوازنة تجمع بين العملية والأناقة الهادئة.",
    emptyTitle: "لا توجد منتجات منشورة بعد",
    emptyBody: "ستظهر الحقائب المنشورة هنا فور إضافتها إلى الكتالوج.",
    colorLabel: "اللون",
    skuLabel: "رمز القطعة / SKU",
    materialLabel: "الخامة",
    dimensionsLabel: "الأبعاد",
    availabilityLabel: "التوفر",
    relatedTitle: "قطع مقترحة",
    whatsappCta: "استفسار عبر واتساب",
    whatsappSubnote: "يفتح محادثة واتساب مباشرة بتفاصيل القطعة المختارة — وليس طلباً مدفوعاً تلقائياً.",
    whatsappUnconfigured: "سيتم تفعيل زر الاستفسار المباشر عبر واتساب فور إعداد رقم المتجر.",
    imagePreviewPrefix: "عرض الصورة",
    previousImage: "الصورة السابقة",
    nextImage: "الصورة التالية",
    openZoom: "فتح الصورة بدقة عالية للتكبير",
    zoomHint: "تكبير",
    lightboxLabel: "عارض صور المنتج عالي الدقة",
    closeLightbox: "إغلاق العارض",
    zoomIn: "تكبير",
    zoomOut: "تصغير",
    resetZoom: "إعادة الضبط",
    zoomLoading: "جارٍ تحميل التفاصيل عالية الدقة...",
    zoomError: "تعذر تحميل الصورة عالية الدقة.",
    retryZoom: "إعادة المحاولة",
    availability: {
      in_stock: "متوفر",
      low_stock: "كمية محدودة",
      made_to_order: "تُنفّذ حسب الطلب",
      out_of_stock: "غير متوفر حالياً",
    },
  },
  about: {
    eyebrow: "فلسفتنا",
    fallbackTitle: "عن العلامة",
    fallbackBody: "ستظهر هنا تفاصيل قصة العلامة واختيار الجلود والحرفية فور إعدادها.",
  },
  contact: {
    eyebrow: "خدمة العملاء",
    title: "التواصل والاستفسارات",
    subtitle: "تواصلي معنا مباشرة عبر واتساب أو إنستغرام للاستفسار عن القطع والتوفر والمقاسات.",
    whatsappTitle: "خدمة واتساب",
    whatsappAction: "مراسلة عبر واتساب",
    instagramTitle: "إنستغرام",
    instagramAction: "زيارة إنستغرام",
    tiktokTitle: "تيك توك",
    tiktokAction: "زيارة تيك توك",
    facebookTitle: "فيسبوك",
    facebookAction: "زيارة فيسبوك",
    emailTitle: "البريد الإلكتروني",
    locationTitle: "المعرض / الموقع",
    unconfiguredLabel: "غير مُعد بعد — يُحدّث من إعدادات المتجر.",
  },
  footer: {
    navigationHeading: "التصفح",
    contactHeading: "التواصل",
    editorialNote: "تصاميم حقائب جلدية بفخامة هادئة تلائم كل يوم.",
    rightsReserved: "جميع الحقوق محفوظة.",
  },
  errors: {
    notFoundTitle: "الصفحة غير موجودة",
    notFoundBody: "لم يتم العثور على الصفحة أو القطعة المطلوبة، أو لم تعد منشورة.",
    errorTitle: "تعذر تحميل الصفحة",
    errorBody: "حدث خطأ مؤقت أثناء تحميل هذه الصفحة. يرجى المحاولة مرة أخرى.",
    retryButton: "إعادة المحاولة",
    loadingText: "جاري تحميل الكتالوج...",
  },
};

export function getDictionary(locale: Locale): StorefrontDictionary {
  return locale === "ar" ? AR_DICTIONARY : EN_DICTIONARY;
}
