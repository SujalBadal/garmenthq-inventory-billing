import { useEffect, useState } from "react";
import api from "../../services/api.js";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";

export default function Categories() {
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState("");
  const [formName, setFormName] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadCategories = async () => {
    setLoading(true); setError("");
    try { const { data } = await api.get("/shop/categories", { params: { search } }); setCategories(data.categories); }
    catch (err) { setError(err.response?.data?.message || "Could not load categories."); }
    finally { setLoading(false); }
  };
  useEffect(() => { const timer = window.setTimeout(loadCategories, 200); return () => window.clearTimeout(timer); }, [search]);

  const submit = async event => {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    try {
      if (editingId) await api.patch(`/shop/categories/${editingId}`, { name: formName });
      else await api.post("/shop/categories", { name: formName });
      setFormName(""); setEditingId(null); setNotice(editingId ? "Category updated." : "Category created."); await loadCategories();
    } catch (err) { setError(err.response?.data?.message || "Could not save the category."); }
    finally { setSaving(false); }
  };
  const edit = category => { setEditingId(category._id); setFormName(category.name); setError(""); setNotice(""); };
  const cancelEdit = () => { setEditingId(null); setFormName(""); setError(""); };
  const remove = async category => {
    setDeleting(true);
    setError(""); setNotice("");
    try { await api.delete(`/shop/categories/${category._id}`); setDeleteTarget(null); setNotice("Category deleted."); if (editingId === category._id) cancelEdit(); await loadCategories(); }
    catch (err) { setError(err.response?.data?.message || "Could not delete the category."); }
    finally { setDeleting(false); }
  };

  return <section className="taxonomy-page">
    <div className="taxonomy-intro"><div><p className="muted-overline">PRODUCT ORGANIZATION</p><p>Create top-level groups for your shop’s catalog.</p></div><span className="taxonomy-count">{categories.length} shown</span></div>
    {error && <div role="alert" aria-live="assertive" className="alert alert-error">{error}</div>}{notice && <div role="status" aria-live="polite" className="alert alert-success">{notice}</div>}
    <div className="taxonomy-layout">
      <form className="shop-panel taxonomy-form" onSubmit={submit}><div className="shop-panel-title"><div><h3>{editingId ? "Edit category" : "Add a category"}</h3><span>{editingId ? "Change this category name." : "Categories belong to your shop only."}</span></div></div>
        <label>Category name<input value={formName} onChange={event => setFormName(event.target.value)} maxLength="80" placeholder="e.g. Ethnic Wear" required/></label>
        <div className="taxonomy-form-actions"><button className="button button-primary" disabled={saving}>{saving ? "Saving…" : editingId ? "Save category" : "Add category"}</button>{editingId && <button type="button" className="button button-light" onClick={cancelEdit}>Cancel</button>}</div>
      </form>
      <article className="shop-panel taxonomy-list-panel"><div className="taxonomy-list-heading"><div><h3>Categories</h3><span>Search and manage your category list.</span></div><label className="taxonomy-search"><span aria-hidden="true">⌕</span><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search categories" aria-label="Search categories"/></label></div>
        {loading ? <div className="shop-panel-state" role="status" aria-live="polite">Loading categories…</div> : categories.length === 0 ? <div className="taxonomy-empty"><span>▤</span><strong>{search ? "No matching categories" : "No categories yet"}</strong><small>{search ? "Try a different search." : "Add your first category using the form."}</small></div> : <div className="taxonomy-list">{categories.map((category, index) => <div className="taxonomy-row" key={category._id}><span className="taxonomy-index">{String(index + 1).padStart(2, "0")}</span><div className="taxonomy-row-name"><strong>{category.name}</strong><span>Added {new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" }).format(new Date(category.createdAt))}</span></div><div className="taxonomy-actions"><button type="button" onClick={() => edit(category)}>Edit</button><button type="button" className="delete-action" onClick={() => setDeleteTarget(category)}>Delete</button></div></div>)}</div>}
      </article>
      <ConfirmDialog open={Boolean(deleteTarget)} title={`Delete ${deleteTarget?.name}?`} description="Categories with subcategories or linked products cannot be deleted." confirmLabel="Delete category" tone="danger" busy={deleting} onCancel={() => setDeleteTarget(null)} onConfirm={() => remove(deleteTarget)} />
    </div>
  </section>;
}

