import { Link, Navigate } from "react-router-dom";
import { useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";

const statusCopy = {
  pending: { icon: "◷", title: "Your shop is under review", body: "Your registration has been received. A Super Admin must approve your shop before you can open the dashboard.", tone: "pending" },
  rejected: { icon: "×", title: "Shop registration was rejected", body: "This shop cannot access the dashboard. Review your shop profile or contact the platform administrator for next steps.", tone: "rejected" },
  suspended: { icon: "Ⅱ", title: "Shop access is suspended", body: "Dashboard access is paused while this shop is suspended. Contact the platform administrator for help.", tone: "suspended" }
};

export default function ShopStatusPage() {
  const { user, shop, loading, refreshSession, logout } = useAuth();
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  if (loading) return <div className="screen-state">Checking your session…</div>;
  if (!user) return <Navigate to="/login" replace/>;
  if (user.role === "superAdmin") return <Navigate to="/admin" replace/>;
  if (shop?.status === "approved") return <Navigate to="/shop" replace/>;
  const status = statusCopy[shop?.status] || statusCopy.pending;
  const checkAgain = async () => {
    setChecking(true); setError("");
    try { await refreshSession(); } catch { setError("Could not refresh shop status. Check your connection and try again."); }
    finally { setChecking(false); }
  };
  const signOut = async () => { await logout(); };
  return <main className="approval-screen"><section className="approval-card"><div className={`approval-icon ${status.tone}`}>{status.icon}</div><span className={`status-badge status-${status.tone}`}>{shop?.status || "pending"}</span><h1>{status.title}</h1><p>{status.body}</p>{error && <div role="alert" aria-live="assertive" className="alert alert-error">{error}</div>}<div className="approval-actions"><button className="button button-primary" disabled={checking} onClick={checkAgain}>{checking ? "Checking…" : "Check approval status"}</button>{shop?.status !== "suspended" && <Link className="button button-light" to="/shop/profile">Review shop profile</Link>}</div><button className="approval-signout" onClick={signOut}>Sign out</button></section></main>;
}

