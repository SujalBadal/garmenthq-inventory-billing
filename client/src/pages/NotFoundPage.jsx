import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

export default function NotFoundPage() {
  const { user, shop } = useAuth();
  const home = user?.role === "superAdmin" ? "/admin" : shop?.status === "approved" ? "/shop" : user ? "/shop/status" : "/login";
  return <main className="access-screen"><section className="access-card"><span className="muted-overline">404 · PAGE NOT FOUND</span><h1>We couldn’t find that page</h1><p>The address may have changed, or the link may be incomplete.</p><div className="access-actions"><Link className="button button-primary" to={home}>Return to my workspace</Link><Link className="button button-light" to="/">Go to home</Link></div></section></main>;
}
