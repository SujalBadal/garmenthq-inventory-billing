import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api from "../../services/api.js";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";

const currency = value => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(value) || 0);

export default function Products() {
  const [params, setParams] = useSearchParams();
  const [searchText, setSearchText] = useState(params.get("search") || "");
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 0, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const search = params.get("search") || "";
  const categoryId = params.get("categoryId") || "";
  const lowStock = params.get("lowStock") === "true";
  const page = Number(params.get("page") || 1);

  useEffect(() => { api.get("/shop/categories").then(({ data }) => setCategories(data.categories)).catch(err => setError(err.response?.data?.message || "Could not load category filters.")); }, []);
  useEffect(() => { setSearchText(search); }, [search]);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (searchText.trim() !== search) setParams(current => { const next = new URLSearchParams(current); searchText.trim() ? next.set("search", searchText.trim()) : next.delete("search"); next.delete("page"); return next; });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchText, search, setParams]);
  useEffect(() => {
    let active = true; setLoading(true); setError("");
    api.get("/shop/products", { params: { search, categoryId: categoryId || undefined, lowStock: lowStock ? "true" : undefined, page, limit: 12 } })
      .then(({ data }) => { if (active) { setProducts(data.products); setPagination(data.pagination); } })
      .catch(err => { if (active) setError(err.response?.data?.message || "Could not load products."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [search, categoryId, lowStock, page]);

  const setFilter = (key, value) => setParams(current => { const next = new URLSearchParams(current); value ? next.set(key, value) : next.delete(key); next.delete("page"); return next; });
  const remove = async product => {
    setDeleting(true); setError("");
    try { await api.delete(`/shop/products/${product._id}`); setDeleteTarget(null); setProducts(current => current.filter(item => item._id !== product._id)); setPagination(current => ({ ...current, total: Math.max(0, current.total - 1) })); }
    catch (err) { setError(err.response?.data?.message || "Could not delete this product."); }
    finally { setDeleting(false); }
  };

  return <section className="products-page">
    <div className="products-intro"><div><p className="muted-overline">YOUR INVENTORY</p><p>Manage product details and stock for this shop.</p></div><Link className="button button-primary" to="/shop/products/new">＋ Add product</Link></div>
    {error && <div role="alert" aria-live="assertive" className="alert alert-error">{error}</div>}
    <div className="product-filter-panel"><label className="taxonomy-search product-search"><span>⌕</span><input value={searchText} onChange={event => setSearchText(event.target.value)} placeholder="Search by name or SAR number" aria-label="Search products by name or SAR number"/></label>
      <label className="product-category-filter"><span>Category</span><select value={categoryId} onChange={event => setFilter("categoryId", event.target.value)}><option value="">All categories</option>{categories.map(category => <option key={category._id} value={category._id}>{category.name}</option>)}</select></label>
      <label className="low-stock-toggle"><input type="checkbox" checked={lowStock} onChange={event => setFilter("lowStock", event.target.checked ? "true" : "")}/><span>Low stock only</span></label>
      <span className="products-total">{pagination.total} product{pagination.total === 1 ? "" : "s"}</span>
    </div>
    {loading ? <div className="shop-panel-state" role="status" aria-live="polite">Loading products…</div> : products.length === 0 ? <div className="products-empty"><div>▦</div><h3>{search || categoryId || lowStock ? "No matching products" : "No products yet"}</h3><p>{search || categoryId || lowStock ? "Try adjusting your search or filters." : "Add your first product to start organizing your inventory."}</p>{!search && !categoryId && !lowStock && <Link className="button button-primary" to="/shop/products/new">Add a product</Link>}</div> : <div className="product-card-grid">{products.map(product => <article className="product-card" key={product._id}>
      <Link className="product-image-frame" to={`/shop/products/${product._id}`}>{product.image ? <img src={product.image} alt={product.name}/> : <span>{product.name?.[0]?.toUpperCase() || "P"}</span>}<span className={product.qty <= 5 ? "product-stock-tag low" : "product-stock-tag"}>{product.qty <= 5 ? "Low stock" : "In stock"}</span></Link>
      <div className="product-card-body"><div className="product-card-title"><div><Link to={`/shop/products/${product._id}`}>{product.name}</Link><span>{product.productId}</span></div><div className="product-card-actions"><Link to={`/shop/products/${product._id}/edit`} aria-label={`Edit ${product.name}`}>Edit</Link><button type="button" onClick={() => setDeleteTarget(product)} aria-label={`Delete ${product.name}`}>×</button></div></div>
        <div className="product-card-meta"><span>{product.categoryId?.name || "Category"}{product.subcategoryId?.name ? ` · ${product.subcategoryId.name}` : ""}</span><b>{product.qty.toLocaleString("en-IN")} units</b></div><div className="product-card-price"><strong>{currency(product.sellingPrice)}</strong><span>Purchase {currency(product.purchasePrice)}</span></div></div>
    </article>)}</div>}
    {!loading && pagination.pages > 1 && <div className="products-pagination"><span>Page {page} of {pagination.pages}</span><div><button disabled={page <= 1} onClick={() => setFilter("page", String(page - 1))}>Previous</button><button disabled={page >= pagination.pages} onClick={() => setFilter("page", String(page + 1))}>Next</button></div></div>}
    <ConfirmDialog open={Boolean(deleteTarget)} title={`Delete ${deleteTarget?.name}?`} description={`Product ${deleteTarget?.productId} will be removed from this shop’s catalog.`} confirmLabel="Delete product" tone="danger" busy={deleting} onCancel={() => setDeleteTarget(null)} onConfirm={() => remove(deleteTarget)} />
  </section>;
}

