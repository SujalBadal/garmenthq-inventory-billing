import { NavLink } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import BrandLogo from "../BrandLogo.jsx";

export default function ShopSidebar({ open = false, onNavigate = () => {} }) {
  const { shop } = useAuth();
  const linkClass = ({ isActive }) => `shop-nav-link ${isActive ? "selected" : ""}`;
  return (
    <aside id="shop-sidebar" className={`shop-sidebar${open ? " drawer-open" : ""}`}>
      <BrandLogo className="brand-mark shop-brand" />
      <div className="shop-current"><span className="shop-avatar">{shop?.shopName?.[0]?.toUpperCase() || "S"}</span><div><strong>{shop?.shopName || "Your shop"}</strong><span>Shop workspace</span></div></div>
      <div className="shop-nav-label">WORKSPACE</div>
      <nav className="shop-nav">
        <NavLink to="/shop" end onClick={onNavigate} className={linkClass}><span>▦</span> Dashboard</NavLink>
        <NavLink to="/shop/profile" onClick={onNavigate} className={({ isActive }) => `${linkClass({ isActive })} shop-profile-nav-link`}><span>⚙</span> Shop Profile</NavLink>
        <NavLink to="/shop/products" onClick={onNavigate} className={linkClass}><span>▣</span> Products</NavLink>
        <NavLink to="/shop/billing" onClick={onNavigate} className={linkClass}><span>＄</span> Billing</NavLink>
        <NavLink to="/shop/invoices" onClick={onNavigate} className={linkClass}><span>▤</span> Invoices</NavLink>
        <NavLink to="/shop/reports" onClick={onNavigate} className={linkClass}><span>▥</span> Reports</NavLink>
        <NavLink to="/shop/categories" onClick={onNavigate} className={linkClass}><span>▤</span> Categories</NavLink>
        <NavLink to="/shop/subcategories" onClick={onNavigate} className={linkClass}><span>◇</span> Subcategories</NavLink>
      </nav>
      <div className="shop-sidebar-foot"><span className="tiny-shop-dot"/> Private shop workspace</div>
    </aside>
  );
}





