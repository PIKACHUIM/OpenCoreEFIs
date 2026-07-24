import { useState, useEffect } from "react";
import { Check, X, Trash2, RefreshCw, ChevronDown, ChevronRight } from "lucide-react";
import { useI18n } from "../../contexts/i18n";

export function AdminSubmissions() {
  const { t } = useI18n();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("pending");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [detail, setDetail] = useState<any>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const load = () => {
    setLoading(true);
    fetch(`/api/admin/submissions?status=${filter}&pageSize=100`, { credentials: "include" })
      .then(r => r.json()).then(d => d.success && setItems(d.data.items || [])).catch(console.error).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [filter]);

  const action = async (id: string, act: string) => {
    await fetch(`/api/admin/submissions/${id}/${act}`, { method: "PUT", credentials: "include" });
    load(); setExpanded(null);
  };

  const deleteItem = async (id: string) => {
    if (!confirm("Delete?")) return;
    await fetch(`/api/admin/submissions/${id}`, { method: "DELETE", credentials: "include" });
    load(); setExpanded(null);
  };

  const toggleExpand = async (id: string) => {
    if (expanded === id) { setExpanded(null); setDetail(null); return; }
    setExpanded(id);
    setDetailLoading(true); setDetail(null);
    const r = await fetch(`/api/admin/submissions/${id}`, { credentials: "include" });
    const d = await r.json();
    if (d.success) setDetail(d.data);
    setDetailLoading(false);
  };

  const statusBadge = (s: string) => {
    const m: Record<string,string> = { pending: "bg-yellow-500/10 text-yellow-600", approved: "bg-emerald-500/10 text-emerald-600", rejected: "bg-red-500/10 text-red-500" };
    return <span className={`px-2 py-0.5 rounded text-xs font-medium ${m[s]||m.pending}`}>{t(`submission.${s}`)}</span>;
  };

  const detailFields = detail ? {
    "Platform": detail.platform, "Vendor": detail.vendor, "Chipset": detail.chipset,
    "Board Model": detail.board_model, "CPU": detail.cpu, "iGPU": detail.igpu,
    "dGPU": detail.dgpu, "Audio": detail.audio, "Disk": detail.disk,
    "macOS": detail.os_version, "Special Devices": detail.special_devices,
    "Config R2": detail.config_r2_key, "EFI R2": detail.efi_zip_r2_key,
    "User ID": detail.user_id, "Created": detail.created_at,
  } : {};

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">{t("admin.submissions")}</h2>
      <div className="flex gap-2 mb-4">
        {["pending","approved","rejected"].map(s => (
          <button key={s} onClick={() => setFilter(s)} className={`px-3 py-1.5 rounded-lg text-sm font-medium ${filter===s?"bg-blue-500 text-white":"bg-white/5 text-gray-600 dark:text-gray-400 hover:bg-white/10"}`}>
            {t(`submission.${s}`)}
          </button>
        ))}
      </div>
      {loading ? <p className="text-gray-500">{t("common.loading")}</p> : (
        <div className="space-y-2">
          {items.map((s: any) => (
            <div key={s.id}>
              <div className="glass-card rounded-xl p-4 flex items-center justify-between cursor-pointer hover:bg-white/[0.02]" onClick={() => toggleExpand(s.id)}>
                <div className="flex items-center gap-3">
                  {expanded===s.id ? <ChevronDown size={14} className="text-gray-400"/> : <ChevronRight size={14} className="text-gray-400"/>}
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">{s.vendor} {s.board_model}</p>
                    <p className="text-sm text-gray-500">{s.platform} | {s.chipset} | {s.cpu} | {s.igpu}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {statusBadge(s.status)}
                  <div className="flex gap-1" onClick={e => e.stopPropagation()}>
                    {s.status==="pending" && (<>
                      <button onClick={()=>action(s.id,"approve")} className="p-2 rounded-lg bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20"><Check size={16}/></button>
                      <button onClick={()=>action(s.id,"reject")} className="p-2 rounded-lg bg-red-500/10 text-red-500 hover:bg-red-500/20"><X size={16}/></button>
                    </>)}
                    {s.status!=="pending" && (
                      <button onClick={()=>action(s.id,"revert")} title="Revert to pending" className="p-2 rounded-lg bg-yellow-500/10 text-yellow-500 hover:bg-yellow-500/20"><RefreshCw size={16}/></button>
                    )}
                    <button onClick={()=>deleteItem(s.id)} className="p-2 rounded-lg bg-gray-500/10 text-gray-400 hover:bg-red-500/10 hover:text-red-500"><Trash2 size={16}/></button>
                  </div>
                </div>
              </div>
              {/* Expanded detail */}
              {expanded===s.id && (
                <div className="mt-1 ml-6 p-4 bg-white/[0.02] rounded-b-xl border border-t-0 border-gray-200 dark:border-white/10">
                  {detailLoading ? <p className="text-xs text-gray-400">Loading...</p> : detail ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                      {Object.entries(detailFields).map(([k,v]) => (
                        <div key={k}><span className="text-gray-400">{k}: </span><span className="text-gray-700 dark:text-gray-300 font-mono">{String(v||"—")}</span></div>
                      ))}
                    </div>
                  ) : <p className="text-xs text-gray-400">No details</p>}
                </div>
              )}
            </div>
          ))}
          {items.length===0&&<p className="text-gray-500">{t("common.noData")}</p>}
        </div>
      )}
    </div>
  );
}
