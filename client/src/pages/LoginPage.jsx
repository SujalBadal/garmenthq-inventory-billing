import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import api from "../services/api.js";
import BrandLogo from "../components/BrandLogo.jsx";

function roleLanding(user, shop) {
  if (user?.role === "superAdmin") return "/admin";
  return shop?.status === "approved" ? "/shop" : "/shop/status";
}

export default function LoginPage() {
  const { user, shop, setUser, setShop, loading, setSessionExpired } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [unverifiedEmail, setUnverifiedEmail] = useState("");
  useEffect(() => { if (!loading && user) navigate(roleLanding(user, shop), { replace: true }); }, [loading, user, shop, navigate]);
  if (loading) return <div className="screen-state">Checking your session…</div>;
  if (user) return <Navigate to={roleLanding(user, shop)} replace/>;

  const submit = async event => {
    event.preventDefault(); setBusy(true); setError(""); setUnverifiedEmail("");
    try {
      const { data } = await api.post("/auth/login", { email, password });
      setUser(data.user); setShop(data.shop); setSessionExpired(false);
      const destination = roleLanding(data.user, data.shop);
      const requested = location.state?.from?.pathname;
      const canResume = data.user.role === "superAdmin" ? requested?.startsWith("/admin") : data.shop?.status === "approved" && requested?.startsWith("/shop/");
      navigate(canResume ? requested : destination, { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || "Unable to sign in. Check the API connection and try again.");
      if (err.response?.data?.code === "EMAIL_NOT_VERIFIED") setUnverifiedEmail(email.trim().toLowerCase());
    }
    finally { setBusy(false); }
  };

  return <main className="login-screen"><div className="login-decoration"><BrandLogo className="brand-mark light-brand"/><div className="login-art"><span className="art-orbit orbit-one"/><span className="art-orbit orbit-two"/><span className="art-center">G</span></div><p>One platform.<br/>Every shop, in view.</p><span className="login-footnote">GARMENT MANAGEMENT PLATFORM</span></div>
    <div className="login-form-side"><form className="login-form" onSubmit={submit}><p className="muted-overline">WELCOME BACK</p><h1>Sign in to your account</h1><p className="login-subtitle">Use your registered email and password to continue.</p>{location.state?.emailVerified && <div className="alert alert-success" role="status">Your email is verified. You can sign in now.</div>}{location.state?.passwordReset && <div className="alert alert-success" role="status">Your password was changed. Sign in with the new password.</div>}{location.state?.sessionExpired && <div className="alert alert-error" role="alert">Your session expired. Sign in again to continue.</div>}{error && <div className="alert alert-error" role="alert">{error}{unverifiedEmail && <div className="login-verification-link"><Link to={`/verify-email?email=${encodeURIComponent(unverifiedEmail)}`} state={{ email: unverifiedEmail }}>Verify your email</Link></div>}</div>}
      <label>Email address<input type="email" autoComplete="username" value={email} onChange={event => setEmail(event.target.value)} placeholder="you@yourshop.com" required/></label>
      <label>Password<input type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} placeholder="Enter your password" required/></label>
      <div className="login-forgot-row"><Link to="/forgot-password">Forgot password?</Link></div>
      <button className="button button-primary login-submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}<span>→</span></button>
      <p className="login-help">Shopkeeper? <Link to="/register">Register your shop</Link>. Need a Super Admin account? Use the server seed script; admin registration is not public.</p>
    </form></div>
  </main>;
}

