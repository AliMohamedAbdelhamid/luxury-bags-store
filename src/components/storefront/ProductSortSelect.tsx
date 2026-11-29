"use client";

import { usePathname, useRouter } from "next/navigation";
import type { ProductSortKey } from "@/lib/storefront/format";
import type { StorefrontDictionary } from "@/lib/storefront/i18n";

interface ProductSortSelectProps {
  value: ProductSortKey;
  dict: StorefrontDictionary;
  selectId?: string;
}

export function ProductSortSelect({
  value,
  dict,
  selectId = "catalog-sort",
}: ProductSortSelectProps) {
  const router = useRouter();
  const pathname = usePathname() || "/";

  const handleChange = (nextValue: string) => {
    const params = new URLSearchParams(
      typeof window !== "undefined" ? window.location.search : "",
    );
    if (nextValue === "featured") {
      params.delete("sort");
    } else {
      params.set("sort", nextValue);
    }
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  return (
    <div className="sort-control">
      <label htmlFor={selectId} className="eyebrow" style={{ margin: 0 }}>
        {dict.common.sortLabel}
      </label>
      <select
        id={selectId}
        className="sort-select"
        value={value}
        onChange={(event) => handleChange(event.target.value)}
      >
        <option value="featured">{dict.common.sortFeatured}</option>
        <option value="newest">{dict.common.sortNewest}</option>
        <option value="price_asc">{dict.common.sortPriceAsc}</option>
        <option value="price_desc">{dict.common.sortPriceDesc}</option>
      </select>
    </div>
  );
}
