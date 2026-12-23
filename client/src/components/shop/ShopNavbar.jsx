import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";

export default function ShopNavbar({ title, menuOpen = false, onMenuToggle = () => {} }) {
  const { user, shop, logout } = useAuth();
  const navigate = useNavigate();
  const initials = user?.name?.split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase() || "O";
  const signOut = async () => { await logout(); navigate("/login", { replace: true }); };
  return (
    <header className="shop-navbar"><button type="button" className="mobile-menu-toggle" aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"} aria-controls="shop-sidebar" aria-expanded={menuOpen} onClick={onMenuToggle}><span aria-hidden="true">☰</span></button><div className="navbar-heading"><div className="shop-crumb">SHOP WORKSPACE <span>/</span> {title.toUpperCase()}</div><h1>{title}</h1></div>
      <div className="shop-nav-user"><span className={`status-badge status-${shop?.status || "pending"}`}>{shop?.status || "pending"}</span><span className="shop-owner-initials">{initials}</span><div className="shop-user-name"><strong>{user?.name}</strong><span>Shop owner</span></div><button className="shop-signout" onClick={signOut}>Sign out</button></div>
    </header>
  );
}

