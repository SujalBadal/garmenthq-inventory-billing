import { useEffect, useState } from "react";
import api from "../../services/api.js";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";

export default function Subcategories() {
  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState("");
  const [subcategories, setSubcategories] = useState([]);
  const [filterCategory, setFilterCategory] = useState("");
  const [search, setSearch] = useState("");
  const [form, setForm] = useState({ name: "", categoryId: "" });
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    api.get("/shop/categories").then(({ data }) => { if (active) setCategories(data.categories); }).catch(err => { if (active) setCategoriesError(err.response?.data?.message || "Could not load parent categories."); }).finally(() => { if (active) setCategoriesLoading(false); });
    return () => { active = false; };
  }, []);
  const loadSubcategories = async () => {
    setLoading(true); setError("");
    try { const { data } = await api.get("/shop/subcategories", { params: { categoryId: filterCategory || undefined, search: search || undefined } }); setSubcategories(data.subcategories); }
    catch (err) { setError(err.response?.data?.message || "Could not load subcategories."); }
    finally { setLoading(false); }
  };
  useEffect(() => { const timer = window.setTimeout(loadSubcategories, 200); return () => window.clearTimeout(timer); }, [filterCategory, search]);

  const updateForm = event => setForm(current => ({ ...current, [event.target.name]: event.target.value }));
  const submit = async event => {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    try {
      if (editingId) await api.patch(`/shop/subcategories/${editingId}`, form);
      else await api.post("/shop/subcategories", form);
      setForm({ name: "", categoryId: "" }); setEditingId(null); setNotice(editingId ? "Subcategory updated." : "Subcategory created."); await loadSubcategories();
    } catch (err) { setError(err.response?.data?.message || "Could not save the subcategory."); }
    finally { setSaving(false); }
  };
  const edit = item => { setEditingId(item._id); setForm({ name: item.name, categoryId: item.categoryId?._id || item.categoryId }); setNotice(""); setError(""); };
  const cancelEdit = () => { setEditingId(null); setForm({ name: "", categoryId: "" }); setError(""); };
  const remove = async item => {
    setDeleting(true);
    setError(""); setNotice("");
    try { await api.delete(`/shop/subcategories/${item._id}`); setDeleteTarget(null); setNotice("Subcategory deleted."); if (editingId === item._id) cancelEdit(); await loadSubcategories(); }
    catch (err) { setError(err.response?.data?.message || "Could not delete the subcategory."); }
    finally { setDeleting(false); }
  };

  return <section className="taxonomy-page">
    <div className="taxonomy-intro"><div><p className="muted-overline">PRODUCT ORGANIZATION</p><p>Place subcategories under one of your shop’s categories.</p></div><span className="taxonomy-count">{subcategories.length} shown</span></div>
    {categoriesError && <div role="alert" aria-live="assertive" className="alert alert-error">{categoriesError}</div>}{error && <div role="alert" aria-live="assertive" className="alert alert-error">{error}</div>}{notice && <div role="status" aria-live="polite" className="alert alert-success">{notice}</div>}
    <div className="taxonomy-layout">
      <form className="shop-panel taxonomy-form" onSubmit={submit}><div className="shop-panel-title"><div><h3>{editingId ? "Edit subcategory" : "Add a subcategory"}</h3><span>Choose a parent category from your shop.</span></div></div>
        <label>Parent category<select name="categoryId" value={form.categoryId} onChange={updateForm} required><option value="">Select a category</option>{categories.map(category => <option value={category._id} key={category._id}>{category.name}</option>)}</select></label>
        <label>Subcategory name<input name="name" value={form.name} onChange={updateForm} maxLength="80" placeholder="e.g. Kurtas" required/></label>
        {!categoriesLoading && !categoriesError && categories.length === 0 && <small className="form-hint">Create a category before adding subcategories.</small>}
        <div className="taxonomy-form-actions"><button className="button button-primary" disabled={saving || categoriesLoading || categories.length === 0}>{saving ? "Saving…" : categoriesLoading ? "Loading categories…" : editingId ? "Save subcategory" : "Add subcategory"}</button>{editingId && <button type="button" className="button button-light" onClick={cancelEdit}>Cancel</button>}</div>
      </form>
      <article className="shop-panel taxonomy-list-panel"><div className="taxonomy-list-heading"><div><h3>Subcategories</h3><span>Filter by parent or search by name.</span></div><label className="taxonomy-search"><span>⌕</span><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search subcategories" aria-label="Search subcategories"/></label></div>
        <div className="taxonomy-filters"><label>Parent category<select value={filterCategory} onChange={event => setFilterCategory(event.target.value)}><option value="">All categories</option>{categories.map(category => <option key={category._id} value={category._id}>{category.name}</option>)}</select></label></div>
        {loading ? <div className="shop-panel-state" role="status" aria-live="polite">Loading subcategories…</div> : subcategories.length === 0 ? <div className="taxonomy-empty"><span>◇</span><strong>{search || filterCategory ? "No matching subcategories" : "No subcategories yet"}</strong><small>{categories.length ? "Add one using the form." : "Create a category first."}</small></div> : <div className="taxonomy-list">{subcategories.map((item, index) => <div className="taxonomy-row" key={item._id}><span className="taxonomy-index">{String(index + 1).padStart(2, "0")}</span><div className="taxonomy-row-name"><strong>{item.name}</strong><span>Under {item.categoryId?.name || "Category"}</span></div><div className="taxonomy-actions"><button type="button" onClick={() => edit(item)}>Edit</button><button type="button" className="delete-action" onClick={() => setDeleteTarget(item)}>Delete</button></div></div>)}</div>}
      </article>
      <ConfirmDialog open={Boolean(deleteTarget)} title={`Delete ${deleteTarget?.name}?`} description="Subcategories linked to products cannot be deleted." confirmLabel="Delete subcategory" tone="danger" busy={deleting} onCancel={() => setDeleteTarget(null)} onConfirm={() => remove(deleteTarget)} />
    </div>
  </section>;
}

