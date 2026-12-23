import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";

export default function AdminNavbar({ title, menuOpen = false, onMenuToggle = () => {} }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const initials = user?.name?.split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase() || "A";

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <header className="admin-navbar">
      <button type="button" className="mobile-menu-toggle" aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"} aria-controls="admin-sidebar" aria-expanded={menuOpen} onClick={onMenuToggle}><span aria-hidden="true">☰</span></button>
      <div className="navbar-heading"><div className="crumb">ADMINISTRATION <span>/</span> {title.toUpperCase()}</div><h1>{title}</h1></div>
      <div className="navbar-user"><span className="avatar">{initials}</span><div className="user-copy"><strong>{user?.name}</strong><span>Super Admin</span></div><button className="logout-button" onClick={handleLogout}>Sign out</button></div>
    </header>
  );
}

