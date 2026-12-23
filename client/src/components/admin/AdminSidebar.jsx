import { NavLink } from "react-router-dom";
import BrandLogo from "../BrandLogo.jsx";

export default function AdminSidebar({ open = false, onNavigate = () => {} }) {
  return (
    <aside id="admin-sidebar" className={`admin-sidebar${open ? " drawer-open" : ""}`}>
      <BrandLogo />
      <div className="sidebar-caption">PLATFORM</div>
      <nav className="side-nav">
        <NavLink to="/admin" end onClick={onNavigate} className={({ isActive }) => `side-link ${isActive ? "active" : ""}`}>
          <span className="nav-symbol">▦</span> Overview
        </NavLink>
        <NavLink to="/admin/shops" onClick={onNavigate} className={({ isActive }) => `side-link ${isActive ? "active" : ""}`}>
          <span className="nav-symbol">▤</span> Shop Management
        </NavLink>
      </nav>
      <div className="sidebar-bottom"><span className="status-dot" /> Platform is running</div>
    </aside>
  );
}

