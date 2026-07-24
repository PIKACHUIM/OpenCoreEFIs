import { useState, useEffect } from "react";
import { Trash2, Shield, User } from "lucide-react";
import { useI18n } from "../../contexts/i18n";

export function AdminUsers() {
  const { t } = useI18n();
  const [users, setUsers] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    fetch("/api/admin/users", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => d.success && setUsers(d.data.items || []))
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const toggleRole = async (id: string, currentRole: string) => {
    const newRole = currentRole === "admin" ? "user" : "admin";
    await fetch(`/api/admin/users/${id}/role`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: newRole }),
      credentials: "include",
    });
    load();
  };

  const deleteUser = async (id: string) => {
    if (!confirm("Delete this user?")) return;
    await fetch(`/api/admin/users/${id}`, { method: "DELETE", credentials: "include" });
    load();
  };

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">{t("admin.users")}</h2>
      {loading ? (
        <p className="text-gray-500">{t("common.loading")}</p>
      ) : (
        <div className="space-y-3">
          {users.map((u: any) => (
            <div key={u.id} className="glass-card rounded-xl p-4 flex items-center justify-between">
              <div>
                <p className="font-medium text-gray-900 dark:text-white">{u.email}</p>
                <div className="flex items-center gap-2 mt-1">
                  <span className={`px-2 py-0.5 text-xs rounded-md ${u.role === "admin" ? "bg-purple-500/10 text-purple-500" : "bg-gray-500/10 text-gray-500"}`}>
                    {u.role}
                  </span>
                  <span className="text-xs text-gray-500">{new Date(u.created_at).toLocaleDateString()}</span>
                </div>
              </div>
              <div className="flex gap-2">
                <button onClick={() => toggleRole(u.id, u.role)}
                  className="p-2 rounded-lg bg-gray-500/10 text-gray-400 hover:bg-purple-500/10 hover:text-purple-500 transition-colors"
                  title="Toggle role"
                >
                  {u.role === "admin" ? <User size={16} /> : <Shield size={16} />}
                </button>
                <button onClick={() => deleteUser(u.id)}
                  className="p-2 rounded-lg bg-gray-500/10 text-gray-400 hover:bg-red-500/10 hover:text-red-500 transition-colors"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
