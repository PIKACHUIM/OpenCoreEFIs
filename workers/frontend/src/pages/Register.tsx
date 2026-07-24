import { useState } from "react";
import { Link } from "react-router-dom";
import { useI18n } from "../contexts/i18n";
import { useTurnstile } from "./Login";

export function Register() {
  const { t } = useI18n();
  const [step, setStep] = useState<"form" | "verify" | "done">("form");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { siteKey, token, mountRef, reset } = useTurnstile();

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault(); setError("");
    if (siteKey && !token) { setError("Please complete the CAPTCHA"); return; }
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password, turnstileToken: token }),
      });
      const data = await res.json();
      if (data.success) setStep("verify");
      else { setError(data.error || "Registration failed"); reset(); }
    } catch { setError("Network error"); reset(); }
    setLoading(false);
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault(); setError(""); setLoading(true);
    try {
      const res = await fetch("/api/auth/verify-email", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), code }),
      });
      const data = await res.json();
      if (data.success) setStep("done");
      else setError(data.error || "Verification failed");
    } catch { setError("Network error"); }
    setLoading(false);
  };

  const handleResend = async () => {
    await fetch("/api/auth/resend-code", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim() }),
    });
    setError("Code resent. Check your email.");
  };

  if (step === "done") {
    return (
      <div className="max-w-sm mx-auto px-4 py-20 text-center">
        <div className="glass-card rounded-2xl p-8 space-y-4">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">Verified!</h2>
          <p className="text-sm text-gray-500">Your email has been verified. You can now log in.</p>
          <Link to="/login" className="btn-primary inline-block">{t("auth.login")}</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-sm mx-auto px-4 py-20">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-8 text-center">
        {step === "form" ? t("auth.register") : "Verify Email"}
      </h1>
      {step === "form" ? (
        <form onSubmit={handleRegister} className="glass-card rounded-2xl p-6 space-y-4">
          <div><label className="text-sm text-gray-500">Email</label><input type="email" value={email} onChange={e => setEmail(e.target.value)} required className="w-full mt-1 px-3 py-2 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500/30" /></div>
          <div><label className="text-sm text-gray-500">{t("auth.password")}</label><input type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={6} className="w-full mt-1 px-3 py-2 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500/30" /></div>
          {siteKey && <div ref={mountRef} className="flex justify-center" />}
          {error && <p className="text-sm text-red-500">{error}</p>}
          <button type="submit" disabled={loading} className="btn-primary w-full">{loading ? t("common.loading") : t("auth.register")}</button>
          <p className="text-sm text-center text-gray-500">{t("auth.hasAccount")} <Link to="/login" className="text-blue-500 hover:underline">{t("auth.login")}</Link></p>
        </form>
      ) : (
        <form onSubmit={handleVerify} className="glass-card rounded-2xl p-6 space-y-4">
          <p className="text-sm text-gray-500 text-center">A 6-digit verification code has been sent to <strong>{email}</strong></p>
          <div><label className="text-sm text-gray-500">Verification Code</label><input type="text" value={code} onChange={e => setCode(e.target.value.replace(/\D/g,"").slice(0,6))} required maxLength={6} className="w-full mt-1 px-3 py-2 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg text-lg text-center font-mono tracking-[0.5em] outline-none focus:ring-2 focus:ring-blue-500/30" placeholder="000000" /></div>
          {error && <p className="text-sm text-red-500">{error}</p>}
          <button type="submit" disabled={loading || code.length !== 6} className="btn-primary w-full">{loading ? "Verifying..." : "Verify"}</button>
          <button type="button" onClick={handleResend} className="w-full text-sm text-blue-500 hover:underline">Resend code</button>
        </form>
      )}
    </div>
  );
}
