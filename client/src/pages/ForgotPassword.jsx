import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import BrandLogo from "../components/BrandLogo.jsx";
import api from "../services/api.js";

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [step, setStep] = useState("email");
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [now, setNow] = useState(Date.now());
  const secondsLeft = useMemo(() => Math.max(0, Math.ceil((cooldownUntil - now) / 1000)), [cooldownUntil, now]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, []);

  const requestOtp = async (event, isResend = false) => {
    event?.preventDefault();
    if (isResend && secondsLeft > 0) return;
    if (isResend) setResending(true); else setBusy(true);
    setError(""); setMessage("");
    try {
      const { data } = await api.post("/auth/forgot-password", { email });
      setStep("reset"); setMessage(data.message);
      setCooldownUntil(Date.now() + 60_000);
    } catch (requestError) {
      const delay = Math.max(1, Number(requestError.response?.headers?.["retry-after"]) || 60);
      if (isResend) setCooldownUntil(Date.now() + delay * 1000);
      setError(requestError.response?.data?.message || "We couldn't process that request. Please try again.");
    } finally { setBusy(false); setResending(false); }
  };

  const reset = async event => {
    event.preventDefault(); setError(""); setMessage("");
    if (password !== confirmPassword) { setError("The passwords do not match."); return; }
    setBusy(true);
    try {
      await api.post("/auth/reset-password", { email, otp, newPassword: password });
      navigate("/login", { replace: true, state: { passwordReset: true } });
    } catch (requestError) {
      setError(requestError.response?.data?.message || "We couldn't reset the password. Check the code and try again.");
    } finally { setBusy(false); }
  };

  return <main className="register-screen"><section className="register-card auth-flow-card">
    <BrandLogo className="brand-mark auth-flow-brand"/>
    <p className="muted-overline">ACCOUNT RECOVERY</p><h1>{step === "email" ? "Forgot your password?" : "Choose a new password"}</h1>
    <p className="register-intro">{step === "email" ? "Enter your account email and we'll send a reset code if an account matches." : `Enter the code sent to ${email}, then choose a new password.`}</p>
    {error && <div className="alert alert-error" role="alert">{error}</div>}{message && <div className="alert alert-success" role="status">{message}</div>}
    {step === "email" ? <form className="register-grid" onSubmit={requestOtp}>
      <label className="register-wide">Email address<input type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} required/></label>
      <button className="button button-primary register-wide" disabled={busy}>{busy ? "Sending…" : "Send reset code"}</button>
    </form> : <>
      <form className="register-grid" onSubmit={reset}>
        <label className="register-wide">Six-digit reset code<input value={otp} onChange={event => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength="6" placeholder="000000" required/></label>
        <label className="register-wide">New password<input type="password" autoComplete="new-password" minLength="8" maxLength="72" value={password} onChange={event => setPassword(event.target.value)} required/></label>
        <label className="register-wide">Confirm new password<input type="password" autoComplete="new-password" minLength="8" maxLength="72" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} required/></label>
        <button className="button button-primary register-wide" disabled={busy || otp.length !== 6}>{busy ? "Updating password…" : "Reset password"}</button>
      </form>
      <div className="otp-resend-row"><span>{secondsLeft ? `You can request another code in ${secondsLeft}s` : "Need a new code?"}</span><button type="button" className="text-link otp-resend-button" disabled={resending || secondsLeft > 0} onClick={() => requestOtp(undefined, true)}>{resending ? "Sending…" : "Resend code"}</button></div>
    </>}
    <p className="register-footer"><Link to="/login">Back to sign in</Link></p>
  </section></main>;
}
