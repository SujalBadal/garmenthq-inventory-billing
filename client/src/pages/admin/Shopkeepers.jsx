import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api from "../../services/api.js";

const filters = ["all", "pending", "approved", "rejected", "suspended"];
const dateLabel = value => new Intl.DateTimeFormat(undefined, { day: "2-digit", month: "short", year: "numeric" }).format(new Date(value));

export default function Shopkeepers() {
  const [params, setParams] = useSearchParams();
  const [searchText, setSearchText] = useState(params.get("search") || "");
  const [result, setResult] = useState({ shops: [], pagination: { page: 1, pages: 0, total: 0 } });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const status = params.get("status") || "all";
  const page = Number(params.get("page") || 1);
  const search = params.get("search") || "";

  useEffect(() => { setSearchText(search); }, [search]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (searchText.trim() !== search) setParams(current => { const next = new URLSearchParams(current); searchText.trim() ? next.set("search", searchText.trim()) : next.delete("search"); next.delete("page"); return next; });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchText, search, setParams]);
  useEffect(() => {
    let current = true;
    setLoading(true); setError("");
    api.get("/admin/shops", { params: { status, page, search, limit: 10 } })
      .then(({ data }) => { if (current) setResult(data); })
      .catch(err => { if (current) setError(err.response?.data?.message || "Could not load shops."); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [status, page, search]);

  const updateParams = values => setParams(current => { const next = new URLSearchParams(current); Object.entries(values).forEach(([key, value]) => value ? next.set(key, value) : next.delete(key)); return next; });

  return (
    <section>
      <div className="page-intro list-intro"><div><p className="muted-overline">REGISTRATION DIRECTORY</p><p className="intro-copy">Review shop profiles and manage platform access.</p></div><span className="total-pill">{result.pagination.total} shops</span></div>
      <div className="filter-panel">
        <label className="search-box"><span>⌕</span><input value={searchText} onChange={event => setSearchText(event.target.value)} placeholder="Search shop, owner or email" aria-label="Search shops" /></label>
        <div className="filter-tabs" role="group" aria-label="Filter shop status">
          {filters.map(value => <button type="button" key={value} aria-pressed={status === value} className={status === value ? "filter-tab selected" : "filter-tab"} onClick={() => updateParams({ status: value === "all" ? "" : value, page: "" })}>{value === "all" ? "All shops" : value[0].toUpperCase() + value.slice(1)}</button>)}
        </div>
      </div>
      {error && <div role="alert" aria-live="assertive" className="alert alert-error">{error}</div>}
      <div className="table-panel">
        <div className="table-heading"><div><h2>Registered shops</h2><span>Shop profile, owner and activity</span></div><span className="results-label">{result.pagination.total} results</span></div>
        {loading ? <div className="panel-state" role="status" aria-live="polite">Loading shops…</div> : result.shops.length === 0 ? <div className="empty-state"><span>⌕</span><h3>No shops found</h3><p>Try changing the status filter or search phrase.</p></div> : <div className="table-scroll"><table><thead><tr><th>SHOP</th><th>OWNER</th><th>STATUS</th><th>PRODUCTS</th><th>INVOICES</th><th>REGISTERED</th><th></th></tr></thead><tbody>
          {result.shops.map(shop => <tr key={shop._id}>
            <td><Link className="shop-name-link" to={`/admin/shops/${shop._id}`}>{shop.shopName}</Link><span className="sub-cell">{shop.email || shop.phone}</span></td>
            <td><strong>{shop.owner?.name || "Owner unavailable"}</strong><span className="sub-cell">{shop.owner?.email || "—"}</span></td>
            <td><span className={`status-badge status-${shop.status}`}>{shop.status}</span></td>
            <td>{shop.productCount.toLocaleString()}</td><td>{shop.invoiceCount.toLocaleString()}</td><td>{dateLabel(shop.createdAt)}</td>
            <td><Link className="row-action" to={`/admin/shops/${shop._id}`} aria-label={`View ${shop.shopName}`}>View <span>→</span></Link></td>
          </tr>)}
        </tbody></table></div>}
        {!loading && result.pagination.pages > 1 && <div className="pagination"><span>Page {page} of {result.pagination.pages}</span><div><button disabled={page <= 1} onClick={() => updateParams({ page: String(page - 1) })}>Previous</button><button disabled={page >= result.pagination.pages} onClick={() => updateParams({ page: String(page + 1) })}>Next</button></div></div>}
      </div>
    </section>
  );
}

