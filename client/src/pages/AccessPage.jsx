import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";

export default function AccessPage({ forbidden = false }) {
  const { user, shop, logout } = useAuth();
  const [switching, setSwitching] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const home = user?.role === "superAdmin" ? "/admin" : shop?.status === "approved" ? "/shop" : "/shop/status";
  if (!forbidden && user) return <Navigate to={home} replace />;
  if (!forbidden && !user) return <main className="access-screen"><section className="access-card"><span className="muted-overline">SIGN IN REQUIRED</span><h1>Sign in to continue</h1><p>You need an active account session to open this page.</p><Link className="button button-primary" to="/login" state={{ from: location.state?.from }}>Go to sign in</Link></section></main>;
  if (forbidden && !user) return <Navigate to="/unauthorized" replace state={{ from: location }} />;
  const switchAccount = async () => { setSwitching(true); await logout(); navigate("/login", { replace: true }); };
  return <main className="access-screen"><section className="access-card"><span className="muted-overline">ACCESS CONTROL</span><h1>This page isn’t available to your account</h1><p>Your account does not have permission to open that area. Return to the workspace assigned to your role.</p><div className="access-actions"><Link className="button button-primary" to={home}>Return to my workspace</Link><button className="button button-light" disabled={switching} onClick={switchAccount}>{switching ? "Signing out…" : "Sign in to another account"}</button></div></section></main>;
}

