import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../../services/api.js";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";

const currency = value => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(value) || 0);

export default function ProductDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  useEffect(() => {
    api.get(`/shop/products/${id}`).then(({ data }) => setProduct(data.product)).catch(err => setError(err.response?.data?.message || "Could not load product details.")).finally(() => setLoading(false));
  }, [id]);

  const remove = async () => {
    setDeleting(true);
    try { await api.delete(`/shop/products/${id}`); setConfirmDelete(false); navigate("/shop/products", { replace: true }); }
    catch (err) { setError(err.response?.data?.message || "Could not delete product."); }
    finally { setDeleting(false); }
  };
  if (loading) return <div className="shop-panel-state" role="status" aria-live="polite">Loading product details…</div>;
  if (!product) return <div><div role="alert" aria-live="assertive" className="alert alert-error">{error || "Product not found."}</div><Link className="text-link" to="/shop/products">← All products</Link></div>;

  return <section className="product-detail-page"><Link className="back-link" to="/shop/products">← All products</Link>{error && <div role="alert" aria-live="assertive" className="alert alert-error">{error}</div>}
    <div className="product-detail-heading no-print"><div><p className="muted-overline">PRODUCT DETAILS</p><h2>{product.name}</h2><span className="product-id-chip">{product.productId}</span></div><div className="product-detail-actions"><Link className="button button-light" to={`/shop/products/${id}/edit`}>Edit product</Link><button type="button" className="button button-light" onClick={() => window.print()}>Print QR</button><button type="button" className="button button-danger-outline" onClick={() => setConfirmDelete(true)}>Delete</button></div></div>
    <div className="product-detail-grid"><article className="shop-panel product-detail-info"><div className="product-detail-image">{product.image ? <img src={product.image} alt={product.name}/> : <span>{product.name?.[0]?.toUpperCase() || "P"}</span>}</div><div className="product-detail-fields"><div><span>Category</span><strong>{product.categoryId?.name || "—"}</strong></div><div><span>Subcategory</span><strong>{product.subcategoryId?.name || "—"}</strong></div><div><span>Purchase price</span><strong>{currency(product.purchasePrice)}</strong></div><div><span>Selling price</span><strong>{currency(product.sellingPrice)}</strong></div><div><span>Quantity</span><strong className={product.qty <= 5 ? "detail-low-stock" : ""}>{product.qty} units</strong></div><div><span>Rack location</span><strong>{product.rackLocation || "—"}</strong></div><div><span>Created</span><strong>{new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(product.createdAt))}</strong></div></div></article>
      <article className="shop-panel product-qr-panel qr-print-area"><div className="shop-panel-title no-print"><div><h3>Product QR code</h3><span>Scan to identify this product.</span></div></div><div className="product-qr-image">{product.qrCode ? <img src={product.qrCode} alt={`QR code for ${product.productId}`}/> : <span>QR unavailable</span>}</div><strong>{product.productId}</strong><p className="no-print">The QR code contains this shop’s product ID.</p>{product.qrCode && <a className="button button-light no-print" href={product.qrCode} download={`${product.productId}-qr.png`}>Download QR</a>}</article>
    </div>
    <ConfirmDialog open={confirmDelete} title={`Delete ${product.name}?`} description={`Product ${product.productId} will be removed from this shop’s catalog.`} confirmLabel="Delete product" tone="danger" busy={deleting} onCancel={() => setConfirmDelete(false)} onConfirm={remove} />
  </section>;
}

