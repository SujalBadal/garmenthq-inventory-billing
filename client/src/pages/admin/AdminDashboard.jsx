import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../services/api.js";

const cards = [
  ["Total shops", "totalShops", "All registrations", "navy"],
  ["Pending review", "pendingShops", "Awaiting your decision", "amber"],
  ["Approved shops", "approvedShops", "Active on the platform", "green"],
  ["Shopkeepers", "totalShopkeepers", "Registered owners", "blue"],
  ["Rejected", "rejectedShops", "Registration declined", "red"],
  ["Suspended", "suspendedShops", "Temporarily inactive", "slate"],
  ["Products", "totalProducts", "Across all shops", "violet"],
  ["Invoices", "totalInvoices", "Across all shops", "teal"]
];

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/admin/dashboard")
      .then(({ data }) => setStats(data.stats))
      .catch(err => setError(err.response?.data?.message || "Could not load dashboard statistics."))
      .finally(() => setLoading(false));
  }, []);

  return (
    <section>
      <div className="page-intro"><div><p className="muted-overline">YOUR PLATFORM AT A GLANCE</p><p className="intro-copy">Monitor shop registrations and platform activity.</p></div><Link className="button button-primary" to="/admin/shops">Manage shops <span>→</span></Link></div>
      {error && <div role="alert" aria-live="assertive" className="alert alert-error">{error}</div>}
      {loading ? <div className="panel-state" role="status" aria-live="polite">Loading platform statistics…</div> : stats && <div className="stats-grid">
        {cards.map(([label, key, note, tone]) => (
          <article className="stat-card" key={key}>
            <div className={`stat-icon ${tone}`}>{label === "Products" ? "◇" : label === "Invoices" ? "▧" : label === "Shopkeepers" ? "♙" : "▤"}</div>
            <div className="stat-label">{label}</div><strong className="stat-value">{stats[key].toLocaleString()}</strong><span className="stat-note">{note}</span>
          </article>
        ))}
      </div>}
      <div className="dashboard-bottom">
        <article className="welcome-panel"><div className="welcome-kicker">PLATFORM OPERATIONS</div><h2>Keep every shop moving.</h2><p>Review new applications, check shop activity, and manage access from one place.</p><Link to="/admin/shops?status=pending" className="text-link">Review pending applications <span>↗</span></Link></article>
        <article className="quick-panel"><div className="quick-symbol">✓</div><h3>Approval workflow</h3><p>New registrations stay locked until you approve the shop. Suspended shops can be reactivated here.</p></article>
      </div>
    </section>
  );
}

