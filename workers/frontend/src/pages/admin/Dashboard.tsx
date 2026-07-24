import { useState, useEffect } from "react";
import { Users, FileCheck, Database, Cpu } from "lucide-react";
import { useI18n } from "../../contexts/i18n";

interface Stats {
  totalUsers: number;
  pendingSubmissions: number;
  approvedSubmissions: number;
  totalMbConfigs: number;
  totalIgpuConfigs: number;
}

export function AdminDashboard() {
  const { t } = useI18n();
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    fetch("/api/admin/stats", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => d.success && setStats(d.data))
      .catch(console.error);
  }, []);

  if (!stats) return <div className="text-gray-500">{t("common.loading")}</div>;

  const cards = [
    { icon: Users, label: t("admin.stats.totalUsers"), value: stats.totalUsers, color: "text-blue-500" },
    { icon: FileCheck, label: t("admin.stats.pending"), value: stats.pendingSubmissions, color: "text-yellow-500" },
    { icon: FileCheck, label: t("admin.stats.approved"), value: stats.approvedSubmissions, color: "text-emerald-500" },
    { icon: Database, label: t("admin.stats.totalConfigs"), value: stats.totalMbConfigs, color: "text-purple-500" },
    { icon: Cpu, label: t("admin.stats.totalIgpu"), value: stats.totalIgpuConfigs, color: "text-cyan-500" },
  ];

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">{t("admin.dashboard")}</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map(({ icon: Icon, label, value, color }) => (
          <div key={label} className="glass-card rounded-xl p-5 space-y-2">
            <Icon size={24} className={color} />
            <p className="text-2xl font-bold text-gray-900 dark:text-white">{value}</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
