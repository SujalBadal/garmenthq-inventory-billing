import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import AdminSidebar from "../components/admin/AdminSidebar.jsx";
import AdminNavbar from "../components/admin/AdminNavbar.jsx";

export default function AdminLayout() {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const title = location.pathname.includes("/shops/") ? "Shop details" : location.pathname.endsWith("/shops") ? "Shopkeepers" : "Overview";
  useEffect(() => setMenuOpen(false), [location.pathname]);
  useEffect(() => {
    if (!menuOpen) return undefined;
    const closeOnEscape = event => { if (event.key === "Escape") setMenuOpen(false); };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [menuOpen]);
  return (
    <div className={`admin-shell${menuOpen ? " menu-open" : ""}`}>
      <AdminSidebar open={menuOpen} onNavigate={() => setMenuOpen(false)} />
      <button className="mobile-nav-backdrop" type="button" aria-label="Close navigation menu" tabIndex={menuOpen ? 0 : -1} onClick={() => setMenuOpen(false)} />
      <div className="admin-main">
        <AdminNavbar title={title} menuOpen={menuOpen} onMenuToggle={() => setMenuOpen(value => !value)} />
        <main className="admin-content"><Outlet /></main>
      </div>
    </div>
  );
}

