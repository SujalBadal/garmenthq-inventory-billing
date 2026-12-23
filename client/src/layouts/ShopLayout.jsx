import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import ShopSidebar from "../components/shop/ShopSidebar.jsx";
import ShopNavbar from "../components/shop/ShopNavbar.jsx";

export default function ShopLayout() {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const path = location.pathname;
  const title = path.endsWith("/profile") ? "Shop profile" : path.includes("/billing") ? "Billing" : path.includes("/invoices") ? "Invoices" : path.includes("/reports") ? "Reports" : path.includes("/products") ? path.endsWith("/new") ? "Add product" : path.endsWith("/edit") ? "Edit product" : /^\/shop\/products\/[^/]+$/.test(path) ? "Product details" : "Products" : path.endsWith("/categories") ? "Categories" : path.endsWith("/subcategories") ? "Subcategories" : "Dashboard";
  useEffect(() => setMenuOpen(false), [location.pathname]);
  useEffect(() => {
    if (!menuOpen) return undefined;
    const closeOnEscape = event => { if (event.key === "Escape") setMenuOpen(false); };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [menuOpen]);
  return <div className={`shop-shell${menuOpen ? " menu-open" : ""}`}><ShopSidebar open={menuOpen} onNavigate={() => setMenuOpen(false)}/><button className="mobile-nav-backdrop" type="button" aria-label="Close navigation menu" tabIndex={menuOpen ? 0 : -1} onClick={() => setMenuOpen(false)}/><div className="shop-main"><ShopNavbar title={title} menuOpen={menuOpen} onMenuToggle={() => setMenuOpen(value => !value)}/><main className="shop-content"><Outlet/></main></div></div>;
}



