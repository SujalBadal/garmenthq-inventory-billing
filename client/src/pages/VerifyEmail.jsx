import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import BrandLogo from "../components/BrandLogo.jsx";
import api from "../services/api.js";

export default function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const email = location.state?.email || searchParams.get("email") || "";
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const initialSentAt = location.state?.emailDeliveryPending ? 0 : Number(location.state?.otpSentAt) || 0;
  const [cooldownUntil, setCooldownUntil] = useState(initialSentAt ? initialSentAt + 60_000 : 0);
  const [now, setNow] = useState(Date.now());
  const secondsLeft = useMemo(() => Math.max(0, Math.ceil((cooldownUntil - now) / 1000)), [cooldownUntil, now]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, []);

  const verify = async event => {
    event.preventDefault();
    if (!email) { setError("Open the verification link from registration or enter the email used to create the account."); return; }
    setBusy(true); setError(""); setMessage("");
    try {
      await api.post("/auth/verify-signup-otp", { email, otp });
      navigate("/login", { replace: true, state: { emailVerified: true, email } });
    } catch (requestError) {
      setError(requestError.response?.data?.message || "We couldn't verify that code. Please try again.");
    } finally { setBusy(false); }
  };

  const resend = async () => {
    if (!email || secondsLeft > 0) return;
    setResending(true); setError(""); setMessage("");
    try {
      await api.post("/auth/resend-signup-otp", { email });
      setMessage("If the account is waiting for verification, a new code has been sent.");
      setCooldownUntil(Date.now() + 60_000);
    } catch (requestError) {
      const delay = Math.max(1, Number(requestError.response?.headers?.["retry-after"]) || 60);
      setCooldownUntil(Date.now() + delay * 1000);
      setError(requestError.response?.data?.message || "We couldn't send another code. Try again shortly.");
    } finally { setResending(false); }
  };

  return <main className="register-screen"><section className="register-card auth-flow-card">
    <BrandLogo className="brand-mark auth-flow-brand"/>
    <p className="muted-overline">EMAIL VERIFICATION</p><h1>Check your inbox</h1>
    <p className="register-intro">Enter the six-digit code sent to <strong>{email || "your registration email"}</strong>. The code expires in 10 minutes.</p>
    {location.state?.emailDeliveryPending && <div className="alert alert-error" role="status">Email delivery was unavailable. You can request a code again below.</div>}
    {error && <div className="alert alert-error" role="alert">{error}</div>}{message && <div className="alert alert-success" role="status">{message}</div>}
    <form className="register-grid" onSubmit={verify}>
      <label className="register-wide">Six-digit code<input value={otp} onChange={event => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength="6" placeholder="000000" required/></label>
      <button className="button button-primary register-wide" disabled={busy || !email || otp.length !== 6}>{busy ? "Verifying…" : "Verify email"}</button>
    </form>
    <div className="otp-resend-row"><span>{secondsLeft ? `You can request another code in ${secondsLeft}s` : "Didn't receive the code?"}</span><button type="button" className="text-link otp-resend-button" disabled={resending || secondsLeft > 0 || !email} onClick={resend}>{resending ? "Sending…" : "Resend code"}</button></div>
    <p className="register-footer"><Link to="/login">Back to sign in</Link></p>
  </section></main>;
}
