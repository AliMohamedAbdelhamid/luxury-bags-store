import Link from "next/link";
import type { AdminOverviewData } from "@/lib/admin/overview";
import { formatPrice } from "@/lib/storefront/format";

function formatShortTimestamp(dateValue: Date): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    }).format(dateValue);
  } catch {
    return "";
  }
}

export function AdminOverviewContent({ data }: { data: AdminOverviewData }) {
  const { counts, lowStockVariants, recentProducts, currency } = data;

  return (
    <div>
      <header className="admin-page-head">
        <h1 className="admin-page-title">Dashboard Overview</h1>
        <p className="admin-page-subtitle">
          Live D1 catalog, collection, and active variant inventory metrics.
        </p>
      </header>

      <section
        className="admin-stats-grid"
        aria-label="Store catalog summary metrics"
      >
        <article className="admin-stat-card">
          <span className="admin-stat-label">Total Products</span>
          <span className="admin-stat-value">{counts.totalProducts}</span>
          <span className="admin-stat-note">
            {counts.draftProducts} draft · {counts.archivedProducts} archived
          </span>
        </article>

        <article className="admin-stat-card">
          <span className="admin-stat-label">Published Products</span>
          <span className="admin-stat-value">{counts.publishedProducts}</span>
          <span className="admin-stat-note">Visible on public storefront</span>
        </article>

        <article className="admin-stat-card">
          <span className="admin-stat-label">Visible Collections</span>
          <span className="admin-stat-value">{counts.visibleCollections}</span>
          <span className="admin-stat-note">
            {counts.totalCollections} total in database
          </span>
        </article>

        <article className="admin-stat-card">
          <span className="admin-stat-label">Low-Stock Variants</span>
          <span className="admin-stat-value">
            {counts.lowStockVariantsCount}
          </span>
          <span className="admin-stat-note">
            Active variants at/below threshold or marked low/out
          </span>
        </article>
      </section>

      <div className="admin-panels-grid">
        <section className="admin-panel" aria-label="Low-stock variants">
          <div>
            <h2 className="admin-panel-title">Low-Stock Variants</h2>
            <p className="admin-panel-note">
              Tracks active color variants in `product_variants`. Standalone
              product-level stock is scheduled for M4.3.
            </p>
          </div>

          {lowStockVariants.length > 0 ? (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Variant</th>
                    <th>Stock</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {lowStockVariants.map((item) => (
                    <tr key={item.variantId}>
                      <td>
                        <div>{item.productNameEn}</div>
                        {item.sku ? (
                          <div
                            style={{
                              fontSize: "0.78rem",
                              color: "var(--taupe)",
                            }}
                          >
                            {item.sku}
                          </div>
                        ) : null}
                      </td>
                      <td>
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "0.45rem",
                          }}
                        >
                          <span
                            className="swatch-dot"
                            style={{ backgroundColor: item.colorHex }}
                          />
                          <span>{item.colorNameEn}</span>
                        </span>
                      </td>
                      <td>
                        {item.stockQuantity} / {item.lowStockThreshold}
                      </td>
                      <td>
                        <span
                          className="admin-status-pill"
                          data-tone={item.availability}
                        >
                          {item.availability}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="admin-empty-box">
              No active low-stock or out-of-stock variants currently flagged in
              D1.
            </div>
          )}
        </section>

        <section className="admin-panel" aria-label="Recent product updates">
          <div>
            <h2 className="admin-panel-title">Recent Product Updates</h2>
            <p className="admin-panel-note">
              Ordered by latest `updated_at` timestamp in `products`.
            </p>
          </div>

          {recentProducts.length > 0 ? (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Status</th>
                    <th>Price</th>
                    <th>Updated</th>
                  </tr>
                </thead>
                <tbody>
                  {recentProducts.map((item) => (
                    <tr key={item.id}>
                      <td>
                        {item.status === "published" ? (
                          <Link
                            href={`/products/${item.slug}`}
                            style={{ textDecoration: "underline" }}
                          >
                            {item.nameEn}
                          </Link>
                        ) : (
                          <span>{item.nameEn}</span>
                        )}
                      </td>
                      <td>
                        <span
                          className="admin-status-pill"
                          data-tone={item.status}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td>{formatPrice(item.priceAmount, currency, "en")}</td>
                      <td style={{ color: "var(--taupe)", fontSize: "0.82rem" }}>
                        {formatShortTimestamp(item.updatedAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="admin-empty-box">
              No products exist in the database yet. Product management is
              scheduled for M4.3.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
