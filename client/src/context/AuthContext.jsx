import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [shop, setShop] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);

  const refreshSession = useCallback(async () => {
    const { data } = await api.get("/auth/me");
    setUser(data.user);
    setShop(data.shop);
    return data;
  }, []);

  useEffect(() => {
    let mounted = true;
    api.get("/auth/me", { skipAuthRedirect: true })
      .then(({ data }) => { if (mounted) { setUser(data.user); setShop(data.shop); } })
      .catch(() => { if (mounted) { setUser(null); setShop(null); } })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    const handleExpiry = () => { setUser(null); setShop(null); setSessionExpired(true); };
    const handleForbidden = () => navigate("/forbidden", { replace: true });
    window.addEventListener("app:session-expired", handleExpiry);
    window.addEventListener("app:forbidden", handleForbidden);
    return () => { window.removeEventListener("app:session-expired", handleExpiry); window.removeEventListener("app:forbidden", handleForbidden); };
  }, [navigate]);

  const logout = async () => {
    try { await api.post("/auth/logout"); } catch { /* Clear local state even if the API is unavailable. */ }
    setUser(null);
    setShop(null);
    setSessionExpired(false);
  };

  return <AuthContext.Provider value={{ user, shop, setUser, setShop, loading, logout, refreshSession, sessionExpired, setSessionExpired }}>{children}</AuthContext.Provider>;
}

export function useAuth() { return useContext(AuthContext); }

