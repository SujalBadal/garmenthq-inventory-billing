import { useEffect, useRef, useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import api from "../../services/api.js";

const timezones = ["Asia/Kolkata", "Asia/Dubai", "Asia/Singapore", "Europe/London", "America/New_York", "UTC"];
const blankForm = { shopName: "", ownerName: "", phone: "", email: "", address: "", businessTimezone: "Asia/Kolkata" };
const dateTime = value => value ? new Intl.DateTimeFormat(undefined, { dateStyle: "long", timeStyle: "short" }).format(new Date(value)) : "—";

export default function ShopProfile() {
  const { user, shop: authShop, setUser, setShop } = useAuth();
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState(blankForm);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState("");
  const fileRef = useRef(null);

  const populateForm = shop => setForm({ shopName: shop.shopName || "", ownerName: shop.owner?.name || "", phone: shop.phone || "", email: shop.email || "", address: shop.address || "", businessTimezone: shop.businessTimezone || "Asia/Kolkata" });
  useEffect(() => {
    api.get("/shops/profile")
      .then(({ data }) => { setProfile(data.shop); populateForm(data.shop); })
      .catch(err => setError(err.response?.data?.message || "Could not load shop profile."))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => () => { if (logoPreview.startsWith("blob:")) URL.revokeObjectURL(logoPreview); }, [logoPreview]);

  const beginEdit = () => { populateForm(profile); setLogoFile(null); setLogoPreview(""); setError(""); setNotice(""); setEditing(true); };
  const cancelEdit = () => { populateForm(profile); setLogoFile(null); setLogoPreview(""); setError(""); setEditing(false); if (fileRef.current) fileRef.current.value = ""; };
  const updateField = event => setForm(current => ({ ...current, [event.target.name]: event.target.value }));
  const chooseLogo = event => {
    const file = event.target.files?.[0];
    if (!file) return;
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
  };

  const saveProfile = async event => {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    try {
      const body = new FormData();
      Object.entries(form).forEach(([key, value]) => body.append(key, value));
      if (logoFile) body.append("logo", logoFile);
      const { data } = await api.put("/shops/profile", body);
      setProfile(data.shop); populateForm(data.shop); setLogoFile(null); setLogoPreview(""); setEditing(false);
      setUser({ ...user, name: data.shop.owner.name });
      setShop({ ...authShop, shopName: data.shop.shopName, businessTimezone: data.shop.businessTimezone, status: data.shop.status, logo: data.shop.logo });
      setNotice(data.message);
    } catch (err) { setError(err.response?.data?.message || "Could not save shop profile."); }
    finally { setSaving(false); }
  };

  if (loading) return <div className="shop-panel-state" role="status" aria-live="polite">Loading shop profile…</div>;
  if (!profile) return <div role="alert" aria-live="assertive" className="alert alert-error">{error || "Shop profile unavailable."}</div>;
  const logoSource = logoPreview || profile.logo;
  return <section className="profile-page">
    <div className="profile-page-intro"><div><p className="muted-overline">YOUR STORE DETAILS</p><p>Manage the information shown for your shop.</p></div><span className={`status-badge status-${profile.status}`}>{profile.status}</span></div>
    {error && <div role="alert" aria-live="assertive" className="alert alert-error">{error}</div>}{notice && <div role="status" aria-live="polite" className="alert alert-success">{notice}</div>}
    <form className="profile-grid" onSubmit={saveProfile}>
      <div className="shop-panel profile-form">
        <div className="shop-panel-title"><div><h3>Shop information</h3><span>Shop changes are saved against your existing shop record.</span></div>{!editing && <button type="button" className="button button-primary" onClick={beginEdit}>Edit Profile</button>}</div>
        <label>Shop name<input name="shopName" value={form.shopName} onChange={updateField} required maxLength="150" disabled={!editing}/></label>
        <label>Owner name<input name="ownerName" value={form.ownerName} onChange={updateField} required maxLength="100" disabled={!editing}/></label>
        <div className="profile-form-row"><label>Phone<input name="phone" value={form.phone} onChange={updateField} required maxLength="30" disabled={!editing}/></label><label>Shop email<input name="email" type="email" value={form.email} onChange={updateField} required maxLength="254" disabled={!editing}/></label></div>
        <label>Business timezone<select name="businessTimezone" value={form.businessTimezone} onChange={updateField} disabled={!editing}>{!timezones.includes(form.businessTimezone) && <option value={form.businessTimezone}>{form.businessTimezone}</option>}{timezones.map(zone => <option key={zone} value={zone}>{zone}</option>)}</select><small>Reports use this timezone for their date boundaries.</small></label>
        <label>Address<textarea name="address" rows="3" value={form.address} onChange={updateField} required maxLength="500" disabled={!editing}/></label>
        <label>Owner login email<input value={profile.owner?.email || ""} readOnly/><small>Login email is separate from the shop contact email.</small></label>
        <div className="profile-form-footer"><span>Registered {dateTime(profile.createdAt)}<br/>Updated {dateTime(profile.updatedAt)}</span>{editing && <div className="profile-edit-actions"><button type="button" className="button button-light" disabled={saving} onClick={cancelEdit}>Cancel</button><button className="button button-primary" disabled={saving}>{saving ? "Saving…" : "Save Changes"}</button></div>}</div>
      </div>
      <article className="shop-panel logo-panel"><div className="shop-panel-title"><div><h3>Shop logo</h3><span>PNG, JPG, or WebP up to 5 MB.</span></div></div><div className="logo-preview">{logoSource ? <img src={logoSource} alt={`${profile.shopName} logo preview`}/> : <span>{profile.shopName?.[0]?.toUpperCase() || "G"}</span>}</div>{editing && <><input ref={fileRef} className="visually-hidden" type="file" accept="image/png,image/jpeg,image/webp" onChange={chooseLogo}/><button type="button" className="button button-light logo-upload" disabled={saving} onClick={() => fileRef.current?.click()}>{logoFile ? "Choose a different logo" : profile.logo ? "Change logo" : "Upload logo"}</button><p>The new logo is saved with your profile.</p></>}</article>
    </form>
  </section>;
}
