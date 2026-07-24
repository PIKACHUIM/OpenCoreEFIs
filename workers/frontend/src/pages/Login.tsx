import { useState, useEffect, useRef, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useI18n } from "../contexts/i18n";
import { useAuth } from "../contexts/auth";

declare global { interface Window { turnstile: { render: (el: string | HTMLElement, opts: Record<string,unknown>) => string; reset: (id: string) => void; remove: (id: string) => void } | undefined } }

// ══════════════════════ shared Turnstile hook ══════════════════════
export function useTurnstile() {
  const [siteKey, setSiteKey] = useState("");
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState("");
  const widgetRef = useRef<{ id: string } | null>(null);

  useEffect(() => {
    // 1) fetch site key
    fetch("/api/auth/turnstile-key").then(r => r.json()).then(d => {
      if (d.success && d.data.siteKey) setSiteKey(d.data.siteKey);
    }).catch(() => {});

    // 2) load Turnstile script (only once)
    if (document.querySelector('script[src*="turnstile"]')) {
      // already loaded — if window.turnstile exists, we're ready
      if (window.turnstile) setReady(true);
      else {
        // script tag exists but not yet executed — poll
        const id = setInterval(() => { if (window.turnstile) { setReady(true); clearInterval(id); } }, 200);
      }
    } else {
      const s = document.createElement("script");
      s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      s.async = true; s.defer = true;
      s.onload = () => setReady(true);
      document.head.appendChild(s);
    }
    return () => {}; // no cleanup needed — widget cleaned up on unmount via ref
  }, []);

  const mountRef = useCallback((el: HTMLDivElement | null) => {
    if (!el) { widgetRef.current = null; return; }
    if (!siteKey || !window.turnstile) return;
    // prevent double-render
    if (widgetRef.current) window.turnstile.remove(widgetRef.current.id);
    widgetRef.current = { id: window.turnstile.render(el, {
      sitekey: siteKey,
      callback: (t: string) => setToken(t),
      "expired-callback": () => setToken(""),
    })};
  }, [siteKey, ready]);  // re-run when either siteKey OR turnstile script becomes ready

  const reset = () => {
    if (widgetRef.current && window.turnstile) {
      window.turnstile.reset(widgetRef.current.id);
      setToken("");
    }
  };

  return { siteKey, token, mountRef, reset };
}

// ══════════════════════ Login ══════════════════════
export function Login() {
  const { t } = useI18n();
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { siteKey, token, mountRef, reset } = useTurnstile();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setError("");
    if (siteKey && !token) { setError("Please complete the CAPTCHA"); return; }
    setLoading(true);
    try {
      const result = await login(email, password, token);
      if (result.success) { navigate("/"); return; }
      setError(result.error || "Login failed"); reset();
    } catch { setError("Network error"); reset(); }
    setLoading(false);
  };

  return (
    <div className="max-w-sm mx-auto px-4 py-20">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-8 text-center">{t("auth.login")}</h1>
      <form onSubmit={handleSubmit} className="glass-card rounded-2xl p-6 space-y-4">
        <div><label className="text-sm text-gray-500">Email</label><input type="email" value={email} onChange={e => setEmail(e.target.value)} required className="w-full mt-1 px-3 py-2 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500/30" /></div>
        <div><label className="text-sm text-gray-500">{t("auth.password")}</label><input type="password" value={password} onChange={e => setPassword(e.target.value)} required className="w-full mt-1 px-3 py-2 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500/30" /></div>
        {siteKey && <div ref={mountRef} className="flex justify-center" />}
        {error && <p className="text-sm text-red-500">{error}</p>}
        <button type="submit" disabled={loading} className="btn-primary w-full">{loading ? t("common.loading") : t("auth.login")}</button>
        <p className="text-sm text-center text-gray-500">{t("auth.noAccount")} <Link to="/register" className="text-blue-500 hover:underline">{t("auth.register")}</Link></p>
      </form>
    </div>
  );
}
