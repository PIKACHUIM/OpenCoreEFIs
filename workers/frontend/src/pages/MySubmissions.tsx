import { useState, useEffect } from "react";
import { useI18n } from "../contexts/i18n";
import { Edit3, X as XIcon, Check } from "lucide-react";

interface Sub {
  id: string; platform: string; vendor: string; chipset: string; board_model: string;
  cpu: string; igpu: string; dgpu: string; audio: string; disk: string; os_version: string;
  special_devices: string; status: "pending" | "approved" | "rejected"; created_at: string;
}

const FIELDS = ["platform","vendor","chipset","board_model","cpu","igpu","dgpu","audio","disk","os_version"];

const statusBadge = (s: string, t: (k: string) => string) => {
  const map: Record<string,string> = { pending: "bg-yellow-500/10 text-yellow-600", approved: "bg-emerald-500/10 text-emerald-600", rejected: "bg-red-500/10 text-red-500" };
  return <span className={`px-2 py-0.5 rounded text-xs font-medium ${map[s]||map.pending}`}>{t(`submission.${s}`)}</span>;
};

export function MySubmissions() {
  const { t } = useI18n();
  const [items, setItems] = useState<Sub[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Sub | null>(null);
  const [editForm, setEditForm] = useState<Record<string,string>>({});
  const [saving, setSaving] = useState(false);

  const load = () => {
    fetch("/api/submissions/my", { credentials: "include" })
      .then(r => r.json()).then(d => { if (d.success) setItems(d.data.items || []); })
      .catch(console.error).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const openEdit = (sub: Sub) => {
    setEditing(sub);
    const f: Record<string,string> = {};
    FIELDS.forEach(k => { f[k] = (sub as any)[k] || ""; });
    setEditForm(f);
  };

  const saveEdit = async () => {
    if (!editing) return;
    setSaving(true);
    await fetch(`/api/submissions/${editing.id}`, {
      method: "PUT", headers: { "Content-Type": "application/json" }, credentials: "include",
      body: JSON.stringify(editForm),
    });
    setSaving(false); setEditing(null);
    load();
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-12">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">My Submissions</h1>

      {loading ? <div className="space-y-2">{[1,2,3].map(i => <div key={i} className="h-10 bg-white/5 rounded animate-pulse"/>)}</div> : items.length === 0 ? (
        <div className="text-center py-12 text-gray-400">No submissions yet.</div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-white/10">
          <table className="w-full text-sm">
            <thead><tr className="bg-gray-50 dark:bg-white/[0.03]">
              {["Platform","Vendor","Chipset","Model","CPU","iGPU","Status",""].map(h => <th key={h} className="px-3 py-2.5 text-left text-xs font-medium text-gray-400 uppercase">{h}</th>)}
            </tr></thead>
            <tbody>
              {items.map(s => (
                <tr key={s.id} className="border-b border-gray-100 dark:border-white/5 hover:bg-white/[0.02]">
                  <td className="px-3 py-2.5 text-xs">{s.platform}</td>
                  <td className="px-3 py-2.5 text-xs">{s.vendor}</td>
                  <td className="px-3 py-2.5 text-xs font-mono">{s.chipset}</td>
                  <td className="px-3 py-2.5 text-xs max-w-[120px] truncate">{s.board_model}</td>
                  <td className="px-3 py-2.5 text-xs">{s.cpu}</td>
                  <td className="px-3 py-2.5 text-xs">{s.igpu}</td>
                  <td className="px-3 py-2.5">{statusBadge(s.status, t)}</td>
                  <td className="px-3 py-2.5">
                    {s.status === "pending" && (
                      <button onClick={() => openEdit(s)} className="p-1 rounded text-gray-400 hover:text-blue-500"><Edit3 size={14}/></button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setEditing(null)}>
          <div className="bg-white dark:bg-[#1e293b] rounded-2xl shadow-2xl w-full max-w-lg max-h-[80vh] overflow-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200 dark:border-white/10 sticky top-0 bg-white dark:bg-[#1e293b]">
              <h3 className="font-semibold text-gray-900 dark:text-white">Edit Pending Submission</h3>
              <button onClick={() => setEditing(null)} className="p-1 hover:bg-white/10 rounded"><XIcon size={16}/></button>
            </div>
            <div className="p-5 space-y-3">
              {FIELDS.map(k => (
                <div key={k}><label className="text-xs text-gray-500">{k}</label>
                  <input value={editForm[k]||""} onChange={e => setEditForm({...editForm,[k]:e.target.value})}
                    className="w-full mt-0.5 px-3 py-1.5 text-sm bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg outline-none focus:ring-2 focus:ring-blue-500/30"/>
                </div>
              ))}
              <button onClick={saveEdit} disabled={saving} className="btn-primary w-full text-sm">{saving ? "Saving..." : "Save Changes"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
