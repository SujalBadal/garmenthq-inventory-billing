import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import api from "../../services/api.js";

const currency = value => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(value) || 0);
const dateLabel = (value, timezone) => new Intl.DateTimeFormat(undefined, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: timezone }).format(new Date(value));
const metrics = [["Products", "totalProducts", "catalog items", "shop-metric-blue"], ["Stock units", "totalStockUnits", "available units", "shop-metric-green"], ["Today's sales", "todaySales", "turnover today", "shop-metric-violet"], ["Gross profit", "todayGrossProfit", "today's gross profit", "shop-metric-amber"]];

export default function ShopDashboard() {
  const { shop, refreshSession } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/shop/dashboard")
      .then(({ data: response }) => setData(response))
      .catch(async err => {
        if (err.response?.status === 403) { await refreshSession().catch(() => {}); }
        setError(err.response?.data?.message || "Could not load your dashboard.");
      })
      .finally(() => setLoading(false));
  }, [refreshSession]);

  return <section>
    <div className="shop-welcome"><div><p className="muted-overline">SHOP OVERVIEW</p><h2>Good to see you, {shop?.shopName || "shopkeeper"}.</h2><p>Your business at a glance. Review sales, stock levels, and business performance here.</p></div><div className="today-chip">◷ <span>{new Intl.DateTimeFormat(undefined, { weekday: "long", day: "numeric", month: "short", timeZone: data?.timezone }).format(new Date())}</span></div></div>
    {error && <div role="alert" aria-live="assertive" className="alert alert-error">{error}</div>}
    {loading ? <div className="shop-panel-state" role="status" aria-live="polite">Loading your shop summary…</div> : data && <>
      <div className="shop-metrics-grid">{metrics.map(([label, key, hint, tone]) => <article className="shop-metric" key={key}><span className={`shop-metric-icon ${tone}`}>{key === "todaySales" || key === "todayGrossProfit" ? "₹" : "▦"}</span><span className="shop-metric-label">{label}</span><strong>{key === "todaySales" || key === "todayGrossProfit" ? currency(data.stats[key]) : Number(data.stats[key] || 0).toLocaleString("en-IN")}</strong><small>{hint}</small></article>)}</div>
      <div className="shop-dashboard-grid">
        <article className="shop-panel"><div className="shop-panel-title"><div><h3>Low stock</h3><span>{data.stats.lowStockCount} product{data.stats.lowStockCount === 1 ? "" : "s"} at 5 units or less</span></div><span className="low-stock-mark">!</span></div>{data.lowStockProducts.length ? <div className="shop-list">{data.lowStockProducts.map(product => <div className="shop-list-row" key={product._id}><div><strong>{product.name || product.productId}</strong><span>{product.productId}{product.rackLocation ? ` · Rack ${product.rackLocation}` : ""}</span></div><b className="qty-warning">{product.qty} left</b></div>)}</div> : <div className="shop-empty"><span>✓</span><strong>Stock levels look good</strong><small>Products at 5 or fewer units will show here.</small></div>}</article>
        <article className="shop-panel"><div className="shop-panel-title"><div><h3>Recent invoices</h3><span>Latest sales from your shop</span></div><span className="panel-glyph">▧</span></div>{data.recentInvoices.length ? <div className="shop-list">{data.recentInvoices.map(invoice => <div className="shop-list-row" key={invoice._id}><div><strong>{invoice.invoiceNumber || "Invoice"}</strong><span>{invoice.customer?.name || "Walk-in customer"} · {dateLabel(invoice.createdAt, data.timezone)}</span></div><b>{currency(invoice.totalAmount)}</b></div>)}</div> : <div className="shop-empty"><span>▧</span><strong>No invoices yet</strong><small>Your recent sales will appear here.</small></div>}</article>
        <article className="shop-panel best-sellers-panel"><div className="shop-panel-title"><div><h3>Best-selling products</h3><span>Ranked by units sold</span></div><span className="panel-glyph">↗</span></div>{data.bestSellingProducts.length ? <div className="shop-list">{data.bestSellingProducts.map((product, index) => <div className="shop-list-row" key={product.productId || `${product.productId}-${index}`}><div className="ranked-name"><span className="rank-number">{String(index + 1).padStart(2, "0")}</span><div><strong>{product.productName || "Product"}</strong><span>{product.productId || ""}</span></div></div><b>{product.quantitySold} sold</b></div>)}</div> : <div className="shop-empty"><span>↗</span><strong>Sales insights will appear here</strong><small>Best sellers are calculated from invoice history.</small></div>}</article>
      </div>
      <p className="dashboard-data-note">Dashboard values are scoped to your shop. Business figures are calculated from shop inventory and invoice history.</p>
    </>}
  </section>;
}



