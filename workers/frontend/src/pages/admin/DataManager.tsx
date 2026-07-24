import { useState, useEffect } from "react";
import { Trash2, Edit3, Plus, X, ChevronLeft, ChevronRight, Minus } from "lucide-react";
import { useI18n } from "../../contexts/i18n";

type TabType = "mb" | "igpu";

// ── Recursive Value Editor ──
// Edits any JSON value dynamically — no raw JSON visible unless broken.
function ValueEditor({ value, onChange, depth }: { value: unknown; onChange: (v: unknown) => void; depth: number }) {
  const prefix = "ml-" + depth * 16 + "px";

  // array
  if (Array.isArray(value)) {
    const items = value as unknown[];
    const updateItem = (i: number, v: unknown) => {
      const next = [...items]; next[i] = v; onChange(next);
    };
    const removeItem = (i: number) => {
      const next = [...items]; next.splice(i, 1); onChange(next);
    };
    const addItem = () => { onChange([...items, ""]); };

    return (
      <div className="space-y-1">
        {items.map((item, i) => (
          <div key={i} className="flex items-start gap-1" style={{ marginLeft: prefix }}>
            <span className="text-xs text-gray-400 font-mono pt-1">[{i}]</span>
            <div className="flex-1">
              <ValueEditor value={item} onChange={v => updateItem(i, v)} depth={depth + 1} />
            </div>
            <button onClick={() => removeItem(i)} className="p-0.5 text-gray-400 hover:text-red-500 mt-0.5"><Minus size={12} /></button>
          </div>
        ))}
        <button onClick={addItem} style={{ marginLeft: prefix }} className="text-xs text-blue-500 hover:text-blue-400 flex items-center gap-1 mt-1"><Plus size={12} /> Add item</button>
      </div>
    );
  }

  // object
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    const updateField = (key: string, v: unknown) => onChange({ ...value, [key]: v });
    const removeField = (key: string) => { const n = { ...value } as Record<string, unknown>; delete n[key]; onChange(n); };
    const addField = () => {
      const name = prompt("Field name:");
      if (name) onChange({ ...value, [name]: "" });
    };

    return (
      <div className="space-y-1.5">
        {entries.map(([key, val]) => (
          <div key={key} style={{ marginLeft: prefix }}>
            <div className="flex items-start gap-1">
              <button onClick={() => removeField(key)} className="p-0.5 text-gray-400 hover:text-red-500 mt-0.5 flex-shrink-0"><Minus size={12} /></button>
              <span className="text-xs font-mono text-blue-600 dark:text-blue-400 font-medium min-w-[80px] break-all pt-0.5">{key}</span>
              <div className="flex-1">
                <ValueEditor value={val} onChange={v => updateField(key, v)} depth={depth + 1} />
              </div>
            </div>
          </div>
        ))}
        <button onClick={addField} style={{ marginLeft: prefix }} className="text-xs text-blue-500 hover:text-blue-400 flex items-center gap-1 mt-1">
          <Plus size={12} /> Add field
        </button>
      </div>
    );
  }

  // boolean
  if (typeof value === "boolean") {
    return (
      <select value={String(value)} onChange={e => onChange(e.target.value === "true")}
        className="px-2 py-0.5 text-xs border border-gray-200 dark:border-white/10 rounded bg-white dark:bg-white/5 outline-none">
        <option value="true">true</option>
        <option value="false">false</option>
      </select>
    );
  }

  // number
  if (typeof value === "number") {
    return <input type="number" value={value} onChange={e => onChange(parseFloat(e.target.value) || 0)}
      className="px-2 py-0.5 text-xs font-mono w-full max-w-[200px] border border-gray-200 dark:border-white/10 rounded bg-white dark:bg-white/5 outline-none focus:ring-1 focus:ring-blue-500/20" />;
  }

  // null
  if (value === null) {
    return <span className="text-xs text-gray-400 italic">null</span>;
  }

  // string
  return (
    <input value={String(value)} onChange={e => onChange(e.target.value)}
      className="px-2 py-0.5 text-xs font-mono w-full border border-gray-200 dark:border-white/10 rounded bg-white dark:bg-white/5 outline-none focus:ring-1 focus:ring-blue-500/20" />
  );
}

// ── Top-level JSON editor wrapper ──
function JsonFieldEditor({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [parsed, setParsed] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState("");
  const [showRaw, setShowRaw] = useState(false);

  useEffect(() => {
    try {
      setParsed(JSON.parse(value || "{}"));
      setError("");
    } catch {
      setParsed(null);
      setError("Invalid JSON — fix raw");
    }
  }, [value]);

  const handleChange = (v: unknown) => {
    setParsed(v as Record<string, unknown>);
    onChange(JSON.stringify(v, null, 2));
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <label className="text-xs font-medium text-gray-500">{label}</label>
        <button onClick={() => setShowRaw(!showRaw)} className="text-xs text-gray-400 hover:text-gray-600">
          {showRaw ? "Dynamic Form" : "Edit Raw JSON"}
        </button>
      </div>

      {showRaw || error ? (
        <>
          <textarea value={value || "{}"} onChange={e => onChange(e.target.value)}
            rows={12} className="w-full px-3 py-2 text-sm font-mono bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg outline-none focus:ring-2 focus:ring-blue-500/30 resize-y" />
          {error && <p className="text-xs text-red-400 mt-1">{error}</p>}
        </>
      ) : parsed && Object.keys(parsed).length > 0 ? (
        <div className="border border-gray-200 dark:border-white/10 rounded-lg p-3 max-h-[500px] overflow-y-auto bg-gray-50/30 dark:bg-white/[0.02]">
          <ValueEditor value={parsed} onChange={handleChange} depth={0} />
        </div>
      ) : (
        <textarea value={value || "{}"} onChange={e => onChange(e.target.value)}
          rows={5} className="w-full px-3 py-2 text-sm font-mono bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg outline-none focus:ring-2 focus:ring-blue-500/30 resize-y" />
      )}
    </div>
  );
}

// ── Edit Modal ── (unchanged mostly)
function EditModal({ tab, item, onSave, onClose }: {
  tab: TabType; item: Record<string, string>; onSave: (data: Record<string, string>) => void; onClose: () => void;
}) {
  const [form, setForm] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  useEffect(() => { setForm({ ...item }); }, [item]);
  const update = (key: string, val: string) => setForm(f => ({ ...f, [key]: val }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setSaving(true);
    const { id, ...data } = form;
    await onSave(data);
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="bg-white dark:bg-[#1e293b] rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-auto" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-white/10 sticky top-0 bg-white dark:bg-[#1e293b] z-10">
          <h3 className="font-semibold text-gray-900 dark:text-white">{item.id ? `Edit #${item.id}` : "Add New"} — {tab === "mb" ? "Motherboard" : "iGPU"}</h3>
          <button onClick={onClose} className="p-1 rounded hover:bg-gray-100 dark:hover:bg-white/10"><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {tab === "mb" ? (
            <>
              <div className="grid grid-cols-3 gap-4">
                <div><label className="block text-xs font-medium text-gray-500 mb-1">Platform</label>
                  <select value={form.platform || ""} onChange={e => update("platform", e.target.value)} className="w-full px-3 py-2 text-sm bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg outline-none focus:ring-2 focus:ring-blue-500/30">
                    <option value="">—</option><option value="Intel">Intel</option><option value="AMD">AMD</option></select></div>
                <div><label className="block text-xs font-medium text-gray-500 mb-1">Vendor</label><input value={form.vendor || ""} onChange={e => update("vendor", e.target.value)} className="w-full px-3 py-2 text-sm bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg outline-none focus:ring-2 focus:ring-blue-500/30" /></div>
                <div><label className="block text-xs font-medium text-gray-500 mb-1">Vendor Code</label><input value={form.vendor_code || ""} onChange={e => update("vendor_code", e.target.value)} className="w-full px-3 py-2 text-sm bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg outline-none focus:ring-2 focus:ring-blue-500/30" /></div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div><label className="block text-xs font-medium text-gray-500 mb-1">Chipset</label><input value={form.chipset || ""} onChange={e => update("chipset", e.target.value)} className="w-full px-3 py-2 text-sm bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg outline-none focus:ring-2 focus:ring-blue-500/30" /></div>
                <div className="col-span-2"><label className="block text-xs font-medium text-gray-500 mb-1">Board Model</label><input value={form.board_model || ""} onChange={e => update("board_model", e.target.value)} className="w-full px-3 py-2 text-sm bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg outline-none focus:ring-2 focus:ring-blue-500/30" /></div>
              </div>
              <div><label className="block text-xs font-medium text-gray-500 mb-1">Generation</label><input value={form.generation || ""} onChange={e => update("generation", e.target.value)} className="w-full px-3 py-2 text-sm bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg outline-none focus:ring-2 focus:ring-blue-500/30" /></div>
              <JsonFieldEditor label="Config Data" value={form.config_data || "{}"} onChange={v => update("config_data", v)} />
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-xs font-medium text-gray-500 mb-1">Generation</label><input value={form.generation || ""} onChange={e => update("generation", e.target.value)} className="w-full px-3 py-2 text-sm bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg outline-none focus:ring-2 focus:ring-blue-500/30" /></div>
                <div><label className="block text-xs font-medium text-gray-500 mb-1">CPU Model</label><input value={form.cpu_model || ""} onChange={e => update("cpu_model", e.target.value)} className="w-full px-3 py-2 text-sm bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg outline-none focus:ring-2 focus:ring-blue-500/30" /></div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div><label className="block text-xs font-medium text-gray-500 mb-1">iGPU</label><input value={form.igpu || ""} onChange={e => update("igpu", e.target.value)} className="w-full px-3 py-2 text-sm bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg outline-none focus:ring-2 focus:ring-blue-500/30" /></div>
                <div><label className="block text-xs font-medium text-gray-500 mb-1">Platform ID</label><input value={form.platform_id || ""} onChange={e => update("platform_id", e.target.value)} className="w-full px-3 py-2 text-sm bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg outline-none focus:ring-2 focus:ring-blue-500/30" /></div>
                <div><label className="block text-xs font-medium text-gray-500 mb-1">Device ID</label><input value={form.device_id || ""} onChange={e => update("device_id", e.target.value)} className="w-full px-3 py-2 text-sm bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg outline-none focus:ring-2 focus:ring-blue-500/30" /></div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-xs font-medium text-gray-500 mb-1">Model</label><input value={form.model || ""} onChange={e => update("model", e.target.value)} className="w-full px-3 py-2 text-sm bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg outline-none focus:ring-2 focus:ring-blue-500/30" /></div>
                <div><label className="block text-xs font-medium text-gray-500 mb-1">Source</label><input value={form._source || "canonical"} onChange={e => update("_source", e.target.value)} className="w-full px-3 py-2 text-sm bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg outline-none focus:ring-2 focus:ring-blue-500/30" /></div>
              </div>
              <div><label className="block text-xs font-medium text-gray-500 mb-1">Note</label><input value={form._note || ""} onChange={e => update("_note", e.target.value)} className="w-full px-3 py-2 text-sm bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg outline-none focus:ring-2 focus:ring-blue-500/30" /></div>
              <JsonFieldEditor label="Device Properties" value={form.device_properties || "{}"} onChange={v => update("device_properties", v)} />
            </>
          )}
          <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-white/10 sticky bottom-0 bg-white dark:bg-[#1e293b] py-2">
            <button type="button" onClick={onClose} className="btn-ghost border border-gray-200 dark:border-white/10 text-sm">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary text-sm">{saving ? "Saving..." : "Save"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Table Row ──
function TableRow({ tab, item, onEdit, onDelete }: { tab: TabType; item: Record<string, string>; onEdit: () => void; onDelete: () => void }) {
  if (tab === "mb") return (
    <tr className="border-b border-gray-100 dark:border-white/5 hover:bg-gray-50 dark:hover:bg-white/[0.02]">
      <td className="px-3 py-2.5 text-sm">{item.platform}</td>
      <td className="px-3 py-2.5 text-sm font-medium text-gray-900 dark:text-white">{item.vendor}</td>
      <td className="px-3 py-2.5 text-sm text-gray-500">{item.vendor_code}</td>
      <td className="px-3 py-2.5 text-sm"><span className="px-1.5 py-0.5 rounded text-xs font-mono bg-blue-500/10 text-blue-600 dark:text-blue-400">{item.chipset}</span></td>
      <td className="px-3 py-2.5 text-sm max-w-[200px] truncate">{item.board_model}</td>
      <td className="px-3 py-2.5 text-xs text-gray-400 max-w-[150px] truncate">{item.generation}</td>
      <td className="px-3 py-2.5 text-sm"><div className="flex gap-1"><button onClick={onEdit} className="p-1 rounded text-gray-400 hover:text-blue-500 hover:bg-blue-500/10"><Edit3 size={14} /></button><button onClick={onDelete} className="p-1 rounded text-gray-400 hover:text-red-500 hover:bg-red-500/10"><Trash2 size={14} /></button></div></td>
    </tr>
  );
  return (
    <tr className="border-b border-gray-100 dark:border-white/5 hover:bg-gray-50 dark:hover:bg-white/[0.02]">
      <td className="px-3 py-2.5 text-sm text-gray-500">{item.generation}</td>
      <td className="px-3 py-2.5 text-sm font-medium text-gray-900 dark:text-white">{item.cpu_model}</td>
      <td className="px-3 py-2.5 text-sm"><span className="px-1.5 py-0.5 rounded text-xs font-mono bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">{item.igpu}</span></td>
      <td className="px-3 py-2.5 text-xs font-mono text-gray-500">{item.platform_id}</td>
      <td className="px-3 py-2.5 text-xs font-mono text-gray-500">{item.device_id}</td>
      <td className="px-3 py-2.5 text-sm text-gray-500">{item.model}</td>
      <td className="px-3 py-2.5 text-sm"><div className="flex gap-1"><button onClick={onEdit} className="p-1 rounded text-gray-400 hover:text-blue-500 hover:bg-blue-500/10"><Edit3 size={14} /></button><button onClick={onDelete} className="p-1 rounded text-gray-400 hover:text-red-500 hover:bg-red-500/10"><Trash2 size={14} /></button></div></td>
    </tr>
  );
}

// ── Main Page ──
export function AdminDataManager() {
  const { t } = useI18n();
  const [tab, setTab] = useState<TabType>("mb");
  const [items, setItems] = useState<Record<string, string>[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalItem, setModalItem] = useState<Record<string, string> | null>(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const pageSize = 35;
  const endpoint = tab === "mb" ? "/api/admin/mb-configs" : "/api/admin/igpu-configs";

  const load = () => { setLoading(true); fetch(`${endpoint}?page=${page}&pageSize=${pageSize}`, { credentials: "include" }).then(r => r.json()).then(d => { if (d.success) { setItems(d.data.items || []); setTotal(d.data.total || 0); } }).catch(console.error).finally(() => setLoading(false)); };
  useEffect(() => { load(); }, [tab, page]);

  const handleDelete = async (id: string) => { if (!confirm(`Delete #${id}?`)) return; await fetch(`${endpoint}/${id}`, { method: "DELETE", credentials: "include" }); load(); };
  const handleEdit = async (item: Record<string, string>) => { setModalLoading(true); setModalItem(null); try { const r = await fetch(`${endpoint}/${item.id}`, { credentials: "include" }); const d = await r.json(); setModalItem(d.success ? d.data : { ...item }); } catch { setModalItem({ ...item }); } finally { setModalLoading(false); } };
  const handleAdd = () => setModalItem({ platform: "", vendor: "", vendor_code: "", chipset: "", board_model: "", generation: "", config_data: "{}", cpu_model: "", igpu: "", platform_id: "", device_id: "", model: "", device_properties: "{}", _note: "", _source: "canonical" });
  const handleSave = async (data: Record<string, string>) => { if (modalItem?.id) { await fetch(`${endpoint}/${modalItem.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify(data) }); } else { await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify(data) }); } setModalItem(null); load(); };

  return (
    <div>
      <div className="flex items-center justify-between mb-6"><h2 className="text-2xl font-bold text-gray-900 dark:text-white">{t("admin.dataManager")}</h2><button onClick={handleAdd} className="btn-primary flex items-center gap-1.5 text-sm py-2"><Plus size={16} /> Add</button></div>
      <div className="flex gap-2 mb-4"><button onClick={() => { setTab("mb"); setPage(1); }} className={`px-4 py-1.5 rounded-lg text-sm font-medium ${tab === "mb" ? "bg-blue-500 text-white" : "bg-white/5 text-gray-500 hover:bg-white/10"}`}>Motherboards ({total})</button><button onClick={() => { setTab("igpu"); setPage(1); }} className={`px-4 py-1.5 rounded-lg text-sm font-medium ${tab === "igpu" ? "bg-blue-500 text-white" : "bg-white/5 text-gray-500 hover:bg-white/10"}`}>iGPU Configs ({total})</button></div>
      {loading ? (<div className="space-y-2">{[1,2,3,4,5].map(i => <div key={i} className="h-10 bg-white/5 rounded animate-pulse" />)}</div>) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-white/10"><table className="w-full">
          {tab === "mb" ? <thead><tr className="bg-gray-50 dark:bg-white/[0.03]">{["Platform","Vendor","Code","Chipset","Board","Generation",""].map(h => <th key={h} className="px-3 py-2.5 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">{h}</th>)}</tr></thead> : <thead><tr className="bg-gray-50 dark:bg-white/[0.03]">{["Generation","CPU","iGPU","Plat. ID","Dev. ID","Model",""].map(h => <th key={h} className="px-3 py-2.5 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">{h}</th>)}</tr></thead>}
          <tbody>{items.map(item => <TableRow key={item.id} tab={tab} item={item} onEdit={() => handleEdit(item)} onDelete={() => handleDelete(item.id!)} />)}{items.length === 0 && <tr><td colSpan={7} className="px-3 py-8 text-center text-gray-400">{t("common.noData")}</td></tr>}</tbody>
        </table></div>
      )}
      <div className="flex justify-center items-center gap-3 mt-4"><button onClick={() => setPage(Math.max(1, page - 1))} disabled={page <= 1} className="p-1.5 rounded text-gray-400 hover:text-gray-600 disabled:opacity-30"><ChevronLeft size={16} /></button><span className="text-sm text-gray-500">Page {page}</span><button onClick={() => setPage(page + 1)} className="p-1.5 rounded text-gray-400 hover:text-gray-600"><ChevronRight size={16} /></button></div>
      {modalLoading ? (<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"><div className="bg-white dark:bg-[#1e293b] rounded-2xl p-8 text-gray-500">Loading...</div></div>) : modalItem ? (<EditModal tab={tab} item={modalItem} onSave={handleSave} onClose={() => setModalItem(null)} />) : null}
    </div>
  );
}
