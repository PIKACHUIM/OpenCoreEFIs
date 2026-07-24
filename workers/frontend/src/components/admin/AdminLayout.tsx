import { NavLink, Outlet } from "react-router-dom";
import { LayoutDashboard, FileCheck, Users, Database, ArrowUpDown } from "lucide-react";
import { useI18n } from "../../contexts/i18n";

export function AdminLayout() {
  const { t } = useI18n();

  const links = [
    { to: "/admin", icon: LayoutDashboard, label: t("admin.dashboard"), end: true },
    { to: "/admin/submissions", icon: FileCheck, label: t("admin.submissions") },
    { to: "/admin/users", icon: Users, label: t("admin.users") },
    { to: "/admin/data", icon: Database, label: t("admin.dataManager") },
    { to: "/admin/import", icon: ArrowUpDown, label: t("admin.import") },
  ];

  return (
    <div className="flex min-h-[calc(100vh-4rem)]">
      {/* Sidebar */}
      <aside className="w-56 border-r border-gray-200 dark:border-white/5 bg-white/50 dark:bg-[#0A0A0F]/50 p-4 flex-shrink-0 hidden md:block">
        <nav className="space-y-1">
          {links.map(({ to, icon: Icon, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-blue-500/10 text-blue-600 dark:text-blue-400"
                    : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5 hover:text-gray-900 dark:hover:text-white"
                }`
              }
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* Main */}
      <main className="flex-1 p-6 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}
