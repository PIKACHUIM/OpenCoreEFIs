import { Link, useLocation } from "react-router-dom";
import { Sun, Moon, Globe, ExternalLink } from "lucide-react";
import { useTheme } from "../../contexts/theme";
import { useI18n } from "../../contexts/i18n";
import { useAuth } from "../../contexts/auth";

export function Header() {
  const { theme, toggleTheme } = useTheme();
  const { lang, setLang, t } = useI18n();
  const { user, logout } = useAuth();
  const location = useLocation();

  const isActive = (path: string) => location.pathname === path || location.pathname.startsWith(path + "/");

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-white/80 dark:bg-[#0A0A0F]/80 backdrop-blur-xl border-b border-gray-200/50 dark:border-white/5">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-400 flex items-center justify-center text-white text-sm font-bold">
            HC
          </div>
          <span className="text-lg font-semibold text-gray-900 dark:text-white hidden sm:block">
            Hackintosh Config
          </span>
        </Link>

        {/* Nav */}
        <nav className="hidden md:flex items-center gap-1">
          {[
            { to: "/", label: t("nav.home") },
            { to: "/browse", label: t("nav.browse") },
            { to: "/igpu", label: t("nav.igpuBrowse") },
            { to: "/submit", label: t("nav.submit") },
            ...(user?.role === "admin" ? [{ to: "/admin", label: t("nav.admin") }] : []),
          ].map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                isActive(item.to)
                  ? "bg-blue-500/10 text-blue-600 dark:text-blue-400"
                  : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/5"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-1.5">
          {/* Theme toggle */}
          <button onClick={toggleTheme} className="p-2 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors" title="Toggle theme">
            {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          {/* Language toggle */}
          <button
            onClick={() => setLang(lang === "zh-CN" ? "en-US" : "zh-CN")}
            className="p-2 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors flex items-center gap-1"
            title="Switch language"
          >
            <Globe size={18} />
            <span className="text-xs font-medium hidden sm:inline">{lang === "zh-CN" ? "EN" : "中"}</span>
          </button>

          {/* GitHub */}
          <a href="https://github.com/pikachuren/OpenCoreEFIs" target="_blank" rel="noopener noreferrer"
            className="p-2 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
            title="GitHub"
          >
            <ExternalLink size={18} />
          </a>

          {/* User */}
          {user ? (
            <div className="flex items-center gap-2 ml-2 pl-2 border-l border-gray-200 dark:border-white/10">
              <Link to="/my-submissions" className="text-sm text-gray-500 hover:text-blue-500 hidden sm:inline">{t("nav.mySubmissions")}</Link>
              <button onClick={logout} className="text-sm px-3 py-1.5 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-red-500/10 hover:text-red-500 transition-colors">
                {t("nav.logout")}
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="ml-2 px-4 py-1.5 rounded-lg bg-blue-500 text-white text-sm font-medium hover:bg-blue-600 transition-colors"
            >
              {t("nav.login")}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
