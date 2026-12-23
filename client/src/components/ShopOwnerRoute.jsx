import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

export function ShopOwnerRoute() {
  const { user, loading, sessionExpired } = useAuth();
  const location = useLocation();
  if (loading) return <div className="screen-state" role="status" aria-live="polite">Checking your session…</div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location, sessionExpired }} />;
  if (user.role !== "shopOwner") return <Navigate to="/forbidden" replace />;
  return <Outlet />;
}

