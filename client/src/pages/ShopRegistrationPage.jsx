import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import api from "../services/api.js";
import BrandLogo from "../components/BrandLogo.jsx";

export default function ShopRegistrationPage() {
  const { setSessionExpired } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "", shopName: "", phone: "", shopEmail: "", address: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const update = event => setForm(current => ({ ...current, [event.target.name]: event.target.value }));

  const submit = async event => {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const { data } = await api.post("/auth/register", form);
      setSessionExpired(false);
      const email = data.email || form.email.trim().toLowerCase();
      navigate(`/verify-email?email=${encodeURIComponent(email)}`, {
        replace: true,
        state: { email, otpSentAt: Date.now(), emailDeliveryPending: data.emailDeliveryPending }
      });
    } catch (err) { setError(err.response?.data?.message || "Registration failed. Check your details and try again."); }
    finally { setBusy(false); }
  };

  return <main className="register-screen"><section className="register-card"><BrandLogo className="brand-mark shop-brand register-brand"/><p className="muted-overline">SHOPKEEPER REGISTRATION</p><h1>Register your shop</h1><p className="register-intro">Create your owner account. Your shop will be available after platform approval.</p>{error && <div role="alert" aria-live="assertive" className="alert alert-error">{error}</div>}
    <form className="register-grid" onSubmit={submit}>
      <label>Owner name<input name="name" value={form.name} onChange={update} autoComplete="name" required/></label>
      <label>Account email<input name="email" type="email" value={form.email} onChange={update} autoComplete="email" required/></label>
      <label className="register-wide">Password<input name="password" type="password" minLength="8" value={form.password} onChange={update} autoComplete="new-password" required/></label>
      <label className="register-wide">Shop name<input name="shopName" value={form.shopName} onChange={update} required/></label>
      <label>Phone<input name="phone" value={form.phone} onChange={update} autoComplete="tel" required/></label>
      <label>Shop email<input name="shopEmail" type="email" value={form.shopEmail} onChange={update} placeholder="Optional"/></label>
      <label className="register-wide">Shop address<textarea name="address" value={form.address} onChange={update} rows="3" required/></label>
      <button className="button button-primary register-wide" disabled={busy}>{busy ? "Submitting…" : "Create shop account"}<span>→</span></button>
    </form>
    <p className="register-footer">Already registered? <Link to="/login">Sign in</Link></p>
  </section></main>;
}

