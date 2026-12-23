import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../../services/api.js";
import ConfirmDialog from "../../components/ConfirmDialog.jsx";

const timezones = ["Asia/Kolkata", "Asia/Dubai", "Asia/Singapore", "Europe/London", "America/New_York", "UTC"];
const dateTime = value => value ? new Intl.DateTimeFormat(undefined, { dateStyle: "long", timeStyle: "short" }).format(new Date(value)) : "—";

export default function ShopDetails() {
  const { id } = useParams();
  const [shop, setShop] = useState(null);
  const [form, setForm] = useState({ shopName: "", ownerName: "", phone: "", email: "", address: "", businessTimezone: "Asia/Kolkata" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pendingStatus, setPendingStatus] = useState(null);
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState("");
  const fileRef = useRef(null);

  const populateForm = value => setForm({ shopName: value.shopName || "", ownerName: value.owner?.name || "", phone: value.phone || "", email: value.email || "", address: value.address || "", businessTimezone: value.businessTimezone || "Asia/Kolkata" });
  const loadShop = async () => {
    setLoading(true); setError("");
    try { const { data } = await api.get(`/admin/shops/${id}`); setShop(data.shop); populateForm(data.shop); }
    catch (err) { setError(err.response?.data?.message || "Could not load shop details."); }
    finally { setLoading(false); }
  };
  useEffect(() => { loadShop(); }, [id]);
  useEffect(() => () => { if (logoPreview.startsWith("blob:")) URL.revokeObjectURL(logoPreview); }, [logoPreview]);

  const beginEdit = () => { populateForm(shop); setLogoFile(null); setLogoPreview(""); setError(""); setNotice(""); setEditing(true); };
  const cancelEdit = () => { populateForm(shop); setLogoFile(null); setLogoPreview(""); setEditing(false); if (fileRef.current) fileRef.current.value = ""; };
  const updateField = event => setForm(current => ({ ...current, [event.target.name]: event.target.value }));
  const chooseLogo = event => { const file = event.target.files?.[0]; if (file) { setLogoFile(file); setLogoPreview(URL.createObjectURL(file)); } };

  const saveProfile = async event => {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    try {
      const body = new FormData();
      Object.entries(form).forEach(([key, value]) => body.append(key, value));
      if (logoFile) body.append("logo", logoFile);
      const { data } = await api.put(`/admin/shops/${id}`, body);
      setShop(data.shop); populateForm(data.shop); setLogoFile(null); setLogoPreview(""); setEditing(false); setNotice(data.message);
    } catch (err) { setError(err.response?.data?.message || "Could not save shop profile."); }
    finally { setSaving(false); }
  };
  const changeStatus = async status => {
    setSaving(true); setError(""); setNotice("");
    try { const { data } = await api.patch(`/admin/shops/${id}/status`, { status }); setNotice(data.message); setPendingStatus(null); await loadShop(); }
    catch (err) { setError(err.response?.data?.message || "Could not update shop status."); }
    finally { setSaving(false); }
  };

  if (loading) return <div className="panel-state" role="status" aria-live="polite">Loading shop profile…</div>;
  if (error && !shop) return <div><div role="alert" aria-live="assertive" className="alert alert-error">{error}</div><Link className="text-link" to="/admin/shops">← Back to shopkeepers</Link></div>;
  if (!shop) return null;
  const logoSource = logoPreview || shop.logo;

  return <section>
    <Link className="back-link" to="/admin/shops">← All shopkeepers</Link>
    {error && <div role="alert" aria-live="assertive" className="alert alert-error">{error}</div>}{notice && <div role="status" aria-live="polite" className="alert alert-success">{notice}</div>}
    <div className="detail-heading"><div className="admin-shop-title"><div className="admin-shop-logo">{logoSource ? <img src={logoSource} alt={`${shop.shopName} logo`}/> : <span>{shop.shopName?.[0]?.toUpperCase() || "S"}</span>}</div><div><p className="muted-overline">SHOP PROFILE</p><h2>{shop.shopName}</h2><span className={`status-badge status-${shop.status}`}>{shop.status}</span></div></div><div className="detail-actions">
      {!editing && <button className="button button-primary" disabled={saving} onClick={beginEdit}>Edit Shop</button>}
      {shop.status === "pending" && <><button className="button button-primary" disabled={saving} onClick={() => setPendingStatus("approved")}>Approve shop</button><button className="button button-danger-outline" disabled={saving} onClick={() => setPendingStatus("rejected")}>Reject</button></>}
      {shop.status === "approved" && <button className="button button-danger-outline" disabled={saving} onClick={() => setPendingStatus("suspended")}>Suspend shop</button>}
      {shop.status === "suspended" && <button className="button button-primary" disabled={saving} onClick={() => setPendingStatus("approved")}>Reactivate shop</button>}
    </div></div>
    <div className="detail-metrics"><div><span>Products</span><strong>{shop.productCount.toLocaleString()}</strong></div><div><span>Invoices</span><strong>{shop.invoiceCount.toLocaleString()}</strong></div><div><span>Registration date</span><strong>{dateTime(shop.createdAt)}</strong></div><div><span>Last updated</span><strong>{dateTime(shop.updatedAt)}</strong></div></div>
    {editing ? <form className="shop-panel admin-shop-edit" onSubmit={saveProfile}>
      <div className="shop-panel-title"><div><h3>Edit shop profile</h3><span>Changes to owner name are also saved to the associated User record.</span></div></div>
      <div className="admin-shop-edit-grid">
        <label>Shop name<input name="shopName" value={form.shopName} onChange={updateField} required maxLength="150"/></label>
        <label>Owner name<input name="ownerName" value={form.ownerName} onChange={updateField} required maxLength="100"/></label>
        <label>Phone<input name="phone" value={form.phone} onChange={updateField} required maxLength="30"/></label>
        <label>Shop email<input name="email" type="email" value={form.email} onChange={updateField} required maxLength="254"/></label>
        <label>Business timezone<select name="businessTimezone" value={form.businessTimezone} onChange={updateField}>{!timezones.includes(form.businessTimezone) && <option value={form.businessTimezone}>{form.businessTimezone}</option>}{timezones.map(zone => <option key={zone} value={zone}>{zone}</option>)}</select></label>
        <label className="admin-shop-address">Address<textarea name="address" rows="3" value={form.address} onChange={updateField} required maxLength="500"/></label>
        <div className="admin-shop-logo-control"><span>Shop logo</span><input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={chooseLogo}/><small>PNG, JPG, or WebP, up to 5 MB. A replacement is stored before the old asset is removed.</small></div>
      </div>
      <div className="profile-form-footer"><span>Registration date: {dateTime(shop.createdAt)}</span><div className="profile-edit-actions"><button type="button" className="button button-light" disabled={saving} onClick={cancelEdit}>Cancel</button><button className="button button-primary" disabled={saving}>{saving ? "Saving…" : "Save Changes"}</button></div></div>
    </form> : <div className="detail-grid">
      <article className="detail-card"><div className="card-eyebrow">SHOP INFORMATION</div><h3>Store details</h3><dl><div><dt>Shop name</dt><dd>{shop.shopName}</dd></div><div><dt>Phone</dt><dd>{shop.phone}</dd></div><div><dt>Email</dt><dd>{shop.email || "—"}</dd></div><div><dt>Address</dt><dd>{shop.address}</dd></div><div><dt>Business timezone</dt><dd>{shop.businessTimezone || "Asia/Kolkata"}</dd></div><div><dt>Registered</dt><dd>{dateTime(shop.createdAt)}</dd></div><div><dt>Last updated</dt><dd>{dateTime(shop.updatedAt)}</dd></div></dl></article>
      <article className="detail-card"><div className="card-eyebrow">ACCOUNT HOLDER</div><h3>Owner information</h3>{shop.owner ? <><div className="owner-card"><span className="avatar large">{shop.owner.name.split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase()}</span><div><strong>{shop.owner.name}</strong><span>{shop.owner.isActive ? "Active account" : "Inactive account"}</span></div></div><dl><div><dt>Login email</dt><dd>{shop.owner.email}</dd></div><div><dt>Account created</dt><dd>{dateTime(shop.owner.createdAt)}</dd></div></dl></> : <p className="sub-cell">Owner account not found.</p>}</article>
    </div>}
    <ConfirmDialog open={Boolean(pendingStatus)} title={`${pendingStatus === "approved" ? (shop.status === "suspended" ? "Reactivate" : "Approve") : pendingStatus === "rejected" ? "Reject" : "Suspend"} ${shop.shopName}?`} description={pendingStatus === "approved" ? "The shop owner will be able to access approved shop features." : pendingStatus === "rejected" ? "The shop owner will remain blocked from approved shop features." : "The shop owner will lose access to approved shop features until reactivated."} confirmLabel={pendingStatus === "approved" ? (shop.status === "suspended" ? "Reactivate shop" : "Approve shop") : pendingStatus === "rejected" ? "Reject shop" : "Suspend shop"} tone={pendingStatus === "rejected" || pendingStatus === "suspended" ? "danger" : "primary"} busy={saving} onCancel={() => setPendingStatus(null)} onConfirm={() => changeStatus(pendingStatus)} />
  </section>;
}
