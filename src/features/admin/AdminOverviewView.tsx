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
  const {
    counts,
    lowStockVariants,
    lowStockStandaloneProducts = [],
    recentProducts,
    currency,
  } = data;

  const standaloneLowStockCount = counts.lowStockStandaloneProductsCount ?? 0;

  return (
    <div>
      <header className="admin-page-head admin-page-head-row">
        <div>
          <h1 className="admin-page-title">Dashboard Overview</h1>
          <p className="admin-page-subtitle">
            Live D1 catalog, collection, and inventory metrics.
          </p>
        </div>
        <div className="admin-header-actions">
          <Link href="/admin/settings" className="button button-outline">
            Settings
          </Link>
          <Link href="/admin/inventory" className="button button-outline">
            Inventory
          </Link>
          <Link href="/admin/media" className="button button-outline">
            Media Library
          </Link>
          <Link href="/admin/collections" className="button button-outline">
            Manage Collections
          </Link>
          <Link href="/admin/products" className="button button-outline">
            Manage Products
          </Link>
          <Link href="/admin/products/new" className="button button-primary">
            New Product
          </Link>
        </div>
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
          <span className="admin-stat-label">Low-Stock Items</span>
          <span className="admin-stat-value">
            {counts.lowStockVariantsCount + standaloneLowStockCount}
          </span>
          <span className="admin-stat-note">
            {counts.lowStockVariantsCount} variant · {standaloneLowStockCount}{" "}
            standalone
          </span>
        </article>
      </section>

      <div className="admin-panels-grid">
        <section className="admin-panel" aria-label="Low-stock inventory">
          <div>
            <h2 className="admin-panel-title">Low-Stock Variants &amp; Products</h2>
            <p className="admin-panel-note">
              Tracks active variants and standalone products without double-counting.
            </p>
          </div>

          {lowStockVariants.length > 0 || lowStockStandaloneProducts.length > 0 ? (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Variant / Mode</th>
                    <th>Stock</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {lowStockVariants.map((item) => (
                    <tr key={item.variantId}>
                      <td>
                        <Link
                          href={`/admin/products/${item.productId}`}
                          style={{ textDecoration: "underline" }}
                        >
                          {item.productNameEn}
                        </Link>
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
                  {lowStockStandaloneProducts.map((item) => (
                    <tr key={`standalone-${item.productId}`}>
                      <td>
                        <Link
                          href={`/admin/products/${item.productId}`}
                          style={{ textDecoration: "underline" }}
                        >
                          {item.productNameEn}
                        </Link>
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
                      <td style={{ color: "var(--taupe)", fontSize: "0.82rem" }}>
                        Standalone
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
                        <Link
                          href={`/admin/products/${item.id}`}
                          style={{ textDecoration: "underline" }}
                        >
                          {item.nameEn}
                        </Link>
                        {item.status === "published" ? (
                          <div>
                            <Link
                              href={`/products/${item.slug}`}
                              style={{
                                fontSize: "0.76rem",
                                color: "var(--taupe)",
                              }}
                            >
                              Storefront ↗
                            </Link>
                          </div>
                        ) : null}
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
              No products exist in the database yet.{" "}
              <Link
                href="/admin/products/new"
                style={{ textDecoration: "underline" }}
              >
                Create your first product
              </Link>
              .
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
