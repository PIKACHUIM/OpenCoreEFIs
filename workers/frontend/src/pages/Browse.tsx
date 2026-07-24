import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { useI18n } from "../contexts/i18n";
import { Copy, Check, ExternalLink, ChevronLeft, ChevronRight, X as XIcon } from "lucide-react";

interface ConfigItem {
  id: number; platform: string; vendor: string; vendor_code: string;
  chipset: string; board_model: string; generation: string;
}
interface ConfigFull extends ConfigItem { config_data?: string }

function MbDetailRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  const isJson = value?.startsWith("{");
  return (
    <tr className="border-b border-gray-100 dark:border-white/5 group hover:bg-white/[0.02]">
      <td className="px-4 py-2 text-xs font-medium text-gray-400 w-32">{label}</td>
      <td className="px-4 py-2 text-sm text-gray-900 dark:text-white">
        {isJson ? (
          <details className="text-xs"><summary className="cursor-pointer text-blue-500">View Config JSON</summary><pre className="mt-1 p-2 bg-gray-100 dark:bg-white/5 rounded text-xs overflow-auto max-h-64">{JSON.stringify(JSON.parse(value), null, 2)}</pre></details>
        ) : (<span>{value}</span>)}
      </td>
      <td className="px-2 py-2 w-10">
        <button onClick={async () => { await navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1500); }} className="opacity-0 group-hover:opacity-100 p-1 rounded text-gray-400 hover:text-gray-600">
          {copied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
        </button>
      </td>
    </tr>
  );
}

function MbDetailModal({ detail, onClose }: { detail: ConfigFull; onClose: () => void }) {
  const fields: [string, string][] = [
    ["Platform", detail.platform], ["Vendor", detail.vendor], ["Vendor Code", detail.vendor_code],
    ["Chipset", detail.chipset], ["Board Model", detail.board_model], ["Generation", detail.generation || "—"],
    ["Config Data", detail.config_data || "{}"],
  ];
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="bg-white dark:bg-[#1e293b] rounded-2xl shadow-2xl w-full max-w-3xl max-h-[85vh] overflow-auto" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200 dark:border-white/10 sticky top-0 bg-white dark:bg-[#1e293b]">
          <h3 className="font-semibold text-gray-900 dark:text-white">{detail.vendor} {detail.board_model}</h3>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 dark:hover:bg-white/10 rounded"><XIcon size={16} /></button>
        </div>
        <table className="w-full text-sm"><tbody>{fields.map(([k, v]) => <MbDetailRow key={k} label={k} value={v} />)}</tbody></table>
      </div>
    </div>
  );
}

export function Browse() {
  const { t } = useI18n();
  const [configs, setConfigs] = useState<ConfigItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ platform: "", vendor: "", chipset: "", q: "" });
  const [vendors, setVendors] = useState<string[]>([]);
  const [chipsets, setChipsets] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [copying, setCopying] = useState<number | null>(null);
  const [detail, setDetail] = useState<ConfigFull | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const pageSize = 25;

  useEffect(() => {
    const p = filters.platform ? `?platform=${filters.platform}` : "";
    fetch(`/api/motherboards/distinct/vendor${p}`).then(r => r.json()).then(d => { if (d.success) setVendors(d.data) }).catch(() => {});
  }, [filters.platform]);

  useEffect(() => {
    const q = new URLSearchParams();
    if (filters.platform) q.set("platform", filters.platform);
    if (filters.vendor) q.set("vendor", filters.vendor);
    const qs = q.toString() ? `?${q}` : "";
    fetch(`/api/motherboards/distinct/chipset${qs}`).then(r => r.json()).then(d => { if (d.success) setChipsets(d.data) }).catch(() => {});
  }, [filters.platform, filters.vendor]);

  useEffect(() => {
    setLoading(true);
    const p = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    if (filters.platform) p.set("platform", filters.platform);
    if (filters.vendor) p.set("vendor", filters.vendor);
    if (filters.chipset) p.set("chipset", filters.chipset);
    if (filters.q) p.set("q", filters.q);
    fetch(`/api/configs/search?${p}`).then(r => r.json()).then(d => {
      if (d.success) { setConfigs(d.data.items || []); setTotal(d.data.total || 0); }
    }).catch(console.error).finally(() => setLoading(false));
  }, [filters, page]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const copyPlist = useCallback(async (id: number) => {
    setCopying(id);
    try {
      const r = await fetch("/api/configs/plist/generate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mbConfigId: id }) });
      const d = await r.json();
      if (d.success) await navigator.clipboard.writeText(d.data.plist || d.data);
    } catch {}
    setTimeout(() => setCopying(null), 1500);
  }, []);
  const openDetail = async (id: number) => {
    setDetailLoading(true); setDetail(null);
    const r = await fetch(`/api/motherboards/${id}`); const d = await r.json();
    if (d.success) setDetail(d.data);
    setDetailLoading(false);
  };

  const sel = "px-2 py-1.5 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg text-xs outline-none";

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">{t("nav.browse")} <span className="text-base font-normal text-gray-400">({total})</span></h1>
      <div className="flex flex-wrap gap-2 mb-4">
        <input value={filters.q} onChange={e => { setFilters({ ...filters, q: e.target.value }); setPage(1); }} placeholder="Search all fields..."
          className="px-3 py-1.5 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg text-xs outline-none w-56 focus:ring-2 focus:ring-blue-500/30" />
        <select value={filters.platform} onChange={e => { setFilters({ platform: e.target.value, vendor: "", chipset: "", q: filters.q }); setPage(1) }} className={sel}><option value="">{t("selector.platform")}</option><option value="Intel">Intel</option><option value="AMD">AMD</option></select>
        <select value={filters.vendor} onChange={e => { setFilters({ ...filters, vendor: e.target.value, chipset: "" }); setPage(1) }} className={sel}><option value="">{t("selector.vendor")}</option>{vendors.map(v => <option key={v} value={v}>{v}</option>)}</select>
        <select value={filters.chipset} onChange={e => { setFilters({ ...filters, chipset: e.target.value }); setPage(1) }} className={sel}><option value="">{t("selector.chipset")}</option>{chipsets.map(c => <option key={c} value={c}>{c}</option>)}</select>
        {(filters.platform||filters.vendor||filters.chipset||filters.q) && <button onClick={() => { setFilters({ platform: "", vendor: "", chipset: "", q: "" }); setPage(1) }} className="px-3 py-1.5 text-xs text-gray-500">Clear</button>}
      </div>
      {loading ? <div className="space-y-2">{[1, 2, 3, 4, 5, 6].map(i => <div key={i} className="h-10 bg-white/5 rounded animate-pulse" />)}</div> : (
        <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-white/10"><table className="w-full text-sm">
          <thead><tr className="bg-gray-50 dark:bg-white/[0.03]">{["Platform", "Vendor", "Chipset", "Model", "Generation", "Actions"].map(h => <th key={h} className="px-3 py-2.5 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">{h}</th>)}</tr></thead>
          <tbody>{configs.map(c => (<tr key={c.id} className="border-b border-gray-100 dark:border-white/5 hover:bg-gray-50 dark:hover:bg-white/[0.02] group">
            <td className="px-3 py-2.5"><span className={`px-1.5 py-0.5 rounded text-xs font-medium ${c.platform === "Intel" ? "bg-blue-500/10 text-blue-600" : "bg-orange-500/10 text-orange-600"}`}>{c.platform}</span></td>
            <td className="px-3 py-2.5 font-medium text-gray-900 dark:text-white">{c.vendor}</td>
            <td className="px-3 py-2.5"><span className="font-mono text-xs text-gray-500">{c.chipset}</span></td>
            <td className="px-3 py-2.5 max-w-[280px]"><span className="truncate block" title={c.board_model}>{c.board_model}</span></td>
            <td className="px-3 py-2.5 text-xs text-gray-400 max-w-[160px] truncate">{c.generation}</td>
            <td className="px-3 py-2.5"><div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <button onClick={() => copyPlist(c.id)} title="Copy plist" className="p-1 rounded text-gray-400 hover:text-blue-500 hover:bg-blue-500/10">{copying === c.id ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}</button>
              <button onClick={() => openDetail(c.id)} title="View details" className="p-1 rounded text-gray-400 hover:text-blue-500 hover:bg-blue-500/10"><ExternalLink size={12} /></button>
            </div></td>
          </tr>))}{configs.length === 0 && <tr><td colSpan={6} className="px-3 py-16 text-center text-gray-400">{t("config.noMatch")}</td></tr>}</tbody>
        </table></div>
      )}
      {totalPages > 1 && <div className="flex justify-center items-center gap-3 mt-4"><button onClick={() => setPage(Math.max(1, page - 1))} disabled={page === 1} className="p-1.5 rounded text-gray-400 hover:text-gray-600 disabled:opacity-30"><ChevronLeft size={16} /></button><span className="text-xs text-gray-500">Page {page} / {totalPages}</span><button onClick={() => setPage(page + 1)} disabled={page >= totalPages} className="p-1.5 rounded text-gray-400 hover:text-gray-600"><ChevronRight size={16} /></button></div>}
      {detailLoading && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"><div className="bg-white dark:bg-[#1e293b] rounded-2xl p-8 text-gray-500">Loading...</div></div>}
      {detail && <MbDetailModal detail={detail} onClose={() => setDetail(null)} />}
    </div>
  );
}
