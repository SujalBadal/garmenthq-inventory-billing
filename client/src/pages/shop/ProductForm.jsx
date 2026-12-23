import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../../services/api.js";

export default function ProductForm() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);
  const [subcategories, setSubcategories] = useState([]);
  const [form, setForm] = useState({ name: "", categoryId: "", subcategoryId: "", purchasePrice: "", sellingPrice: "", qty: "0", rackLocation: "" });
  const [imageFile, setImageFile] = useState(null);
  const [filePreview, setFilePreview] = useState("");
  const [currentImage, setCurrentImage] = useState("");
  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/shop/categories").then(({ data }) => setCategories(data.categories)).catch(err => setError(err.response?.data?.message || "Could not load categories."));
    if (!editing) return;
    api.get(`/shop/products/${id}`).then(({ data }) => {
      const product = data.product;
      setForm({ name: product.name, categoryId: product.categoryId?._id || product.categoryId, subcategoryId: product.subcategoryId?._id || product.subcategoryId || "", purchasePrice: String(product.purchasePrice), sellingPrice: String(product.sellingPrice), qty: String(product.qty), rackLocation: product.rackLocation || "" });
      setCurrentImage(product.image || "");
    }).catch(err => setError(err.response?.data?.message || "Could not load product." )).finally(() => setLoading(false));
  }, [editing, id]);

  useEffect(() => {
    if (!form.categoryId) { setSubcategories([]); return; }
    api.get("/shop/subcategories", { params: { categoryId: form.categoryId } }).then(({ data }) => setSubcategories(data.subcategories)).catch(err => { setSubcategories([]); setError(err.response?.data?.message || "Could not load subcategories."); });
  }, [form.categoryId]);

  useEffect(() => {
    if (!imageFile) { setFilePreview(""); return undefined; }
    const url = URL.createObjectURL(imageFile);
    setFilePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  const update = event => setForm(current => ({ ...current, [event.target.name]: event.target.value, ...(event.target.name === "categoryId" ? { subcategoryId: "" } : {}) }));
  const submit = async event => {
    event.preventDefault(); setSaving(true); setError("");
    const body = new FormData();
    Object.entries(form).forEach(([key, value]) => body.append(key, value));
    if (imageFile) body.append("image", imageFile);
    try {
      const { data } = editing ? await api.patch(`/shop/products/${id}`, body) : await api.post("/shop/products", body);
      navigate(`/shop/products/${data.product._id}`, { replace: true });
    } catch (err) { setError(err.response?.data?.message || "Could not save product."); }
    finally { setSaving(false); }
  };

  if (loading) return <div className="shop-panel-state" role="status" aria-live="polite">Loading product…</div>;
  return <section className="product-edit-page"><Link className="back-link" to={editing ? `/shop/products/${id}` : "/shop/products"}>← {editing ? "Product details" : "All products"}</Link>
    <div className="product-form-heading"><div><p className="muted-overline">PRODUCT CATALOG</p><h2>{editing ? "Edit product" : "Add a product"}</h2><p>Product IDs and QR codes are generated automatically for your shop.</p></div>{editing && <span className="product-id-chip">{id ? "Editing product" : ""}</span>}</div>
    {error && <div role="alert" aria-live="assertive" className="alert alert-error">{error}</div>}
    <form className="product-form-grid" onSubmit={submit}><article className="shop-panel product-form-card"><div className="shop-panel-title"><div><h3>Product information</h3><span>Product name and classification.</span></div></div>
      <label className="product-form-wide">Product name<input name="name" value={form.name} onChange={update} maxLength="150" placeholder="e.g. Cotton kurta" required/></label>
      <label>Category<select name="categoryId" value={form.categoryId} onChange={update} required><option value="">Select a category</option>{categories.map(category => <option key={category._id} value={category._id}>{category.name}</option>)}</select></label>
      <label>Subcategory<select name="subcategoryId" value={form.subcategoryId} onChange={update} disabled={!form.categoryId}><option value="">No subcategory</option>{subcategories.map(item => <option key={item._id} value={item._id}>{item.name}</option>)}</select></label>
      {categories.length === 0 && <p className="form-hint product-form-wide">Create a category before adding products. <Link to="/shop/categories">Manage categories →</Link></p>}
    </article>
    <article className="shop-panel product-form-card"><div className="shop-panel-title"><div><h3>Pricing and stock</h3><span>Enter the current shop inventory values.</span></div></div>
      <div className="product-input-row"><label>Purchase price<input name="purchasePrice" type="number" min="0" step="0.01" value={form.purchasePrice} onChange={update} required/></label><label>Selling price<input name="sellingPrice" type="number" min="0" step="0.01" value={form.sellingPrice} onChange={update} required/></label></div>
      <div className="product-input-row"><label>Quantity<input name="qty" type="number" min="0" step="1" value={form.qty} onChange={update} required/></label><label>Rack location<input name="rackLocation" value={form.rackLocation} onChange={update} maxLength="80" placeholder="e.g. A-12"/></label></div>
    </article>
    <article className="shop-panel product-form-card product-image-form"><div className="shop-panel-title"><div><h3>Product image</h3><span>Optional · JPG, PNG, or WebP up to 5 MB.</span></div></div>
      <label className="product-image-picker">{imageFile ? imageFile.name : currentImage ? "Choose a replacement image" : "Choose an image"}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={event => setImageFile(event.target.files?.[0] || null)}/></label>
      {(imageFile || currentImage) && <div className="product-image-preview">{imageFile ? <img src={filePreview} alt="Selected product"/> : <img src={currentImage} alt="Current product"/>}</div>}
      <p className="form-hint">Images are stored in Cloudinary. QR codes are generated when a product is saved.</p>
    </article>
    <div className="product-form-footer"><Link className="button button-light" to={editing ? `/shop/products/${id}` : "/shop/products"}>Cancel</Link><button className="button button-primary" disabled={saving || categories.length === 0}>{saving ? "Saving…" : editing ? "Save product" : "Create product"}</button></div>
    </form>
  </section>;
}

