import { useState, useEffect, useCallback } from "react";
import { useI18n } from "../contexts/i18n";
import { Copy, Check, ChevronLeft, ChevronRight, ExternalLink, X as XIcon, Table, FileCode, FileText, Download } from "lucide-react";


interface IgpuFull {
  id: number; generation: string; cpu_model: string; igpu: string;
  platform_id: string; device_id: string; model: string;
  device_properties: string; _note: string; _source: string;
}

function DetailRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  const isJson = value?.startsWith("{");
  const copy = async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true); setTimeout(() => setCopied(false), 1500);
  };
  return (
    <tr className="border-b border-gray-100 dark:border-white/5 group hover:bg-white/[0.02]">
      <td className="px-4 py-2 text-xs font-medium text-gray-400 w-36">{label}</td>
      <td className="px-4 py-2 text-sm text-gray-900 dark:text-white">
        {isJson ? (
          <details className="text-xs"><summary className="cursor-pointer text-blue-500">View JSON</summary><pre className="mt-1 p-2 bg-gray-100 dark:bg-white/5 rounded text-xs overflow-auto max-h-48">{JSON.stringify(JSON.parse(value), null, 2)}</pre></details>
        ) : (<span className="font-mono text-xs">{value}</span>)}
      </td>
      <td className="px-2 py-2 w-10">
        <button onClick={copy} className="opacity-0 group-hover:opacity-100 p-1 rounded text-gray-400 hover:text-gray-600">
          {copied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
        </button>
      </td>
    </tr>
  );
}

function IgpuDetailModal({ detail, onClose }: { detail: IgpuFull; onClose: () => void }) {
  const [dpView, setDpView] = useState<"table" | "json" | "plist">("table");
  let dpObj: Record<string,unknown> | null = null;
  try { dpObj = JSON.parse(detail.device_properties || "{}"); } catch {}
  const dpPlist = dpObj ? generateMiniPlist(dpObj) : "";

  const fields: [string, string][] = [
    ["Generation", detail.generation], ["CPU Model", detail.cpu_model], ["iGPU", detail.igpu],
    ["Platform ID", detail.platform_id], ["Device ID", detail.device_id], ["Model", detail.model],
    ["Source", detail._source], ["Note", detail._note || "—"],
  ];
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="bg-white dark:bg-[#1e293b] rounded-2xl shadow-2xl w-full max-w-3xl max-h-[85vh] overflow-auto" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200 dark:border-white/10 sticky top-0 bg-white dark:bg-[#1e293b]">
          <h3 className="font-semibold text-gray-900 dark:text-white">{detail.cpu_model} — {detail.igpu}</h3>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 dark:hover:bg-white/10 rounded"><XIcon size={16} /></button>
        </div>

        {/* Basic fields */}
        <table className="w-full text-sm"><tbody>
          {fields.map(([k,v]) => <DetailRow key={k} label={k} value={v} />)}
        </tbody></table>

        {/* Device Properties — 3 view modes */}
        <div className="border-t border-gray-200 dark:border-white/10 px-4 py-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-gray-400">Device Properties</span>
            <div className="flex gap-0.5 bg-gray-100 dark:bg-white/[0.03] rounded p-0.5">
              {(["table","json","plist"] as const).map(m => (
                <button key={m} onClick={() => setDpView(m)}
                  className={`px-2 py-1 text-xs rounded ${dpView===m?"bg-white dark:bg-[#1e293b] text-gray-900 dark:text-white shadow-sm":"text-gray-500"}`}>
                  {m==="table"?"Table":m==="json"?"JSON":"Plist"}
                </button>
              ))}
            </div>
          </div>
          {dpView==="table" && dpObj && (
            <div className="max-h-48 overflow-auto bg-gray-50 dark:bg-white/[0.02] rounded-lg border border-gray-200 dark:border-white/10">
              <table className="w-full text-xs"><tbody>{Object.entries(dpObj).map(([k,v])=>(
                <DpTableRow key={k} label={k} value={v}/>
              ))}</tbody></table>
            </div>
          )}
          {dpView==="json" && (<pre className="text-xs p-3 bg-[#1a1b26] text-gray-300 font-mono rounded-lg overflow-auto max-h-48">{JSON.stringify(dpObj,null,2)}</pre>)}
          {dpView==="plist" && (<pre className="text-xs p-3 bg-[#1a1b26] text-gray-300 font-mono rounded-lg overflow-auto max-h-48">{dpPlist}</pre>)}
        </div>
      </div>
    </div>
  );
}

function DpTableRow({ label, value }: { label: string; value: unknown }) {
  const [copied, setCopied] = useState(false);
  const d = typeof value === "object" && value !== null ? JSON.stringify(value) : String(value);
  return (
    <tr className="border-b border-gray-100 dark:border-white/5">
      <td className="px-3 py-1.5 font-mono text-gray-500 w-44">{label}</td>
      <td className="px-3 py-1.5">{d}</td>
      <td className="px-2 py-1.5"><button onClick={async()=>{await navigator.clipboard.writeText(`${label}: ${d}`);setCopied(true);setTimeout(()=>setCopied(false),1500)}} className="p-0.5 text-gray-400 hover:text-gray-600">{copied?<Check size={12} className="text-emerald-400"/>:<Copy size={12}/>}</button></td>
    </tr>
  );
}

function generateMiniPlist(obj: Record<string,unknown>): string {
  const esc = (s:string)=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const vn = (v:unknown,i:number):string=>{
    const p='  '.repeat(i);
    if(typeof v==='boolean')return p+(v?'<true/>':'<false/>');
    if(typeof v==='number')return p+`<integer>${v}</integer>`;
    if(typeof v==='string')return p+`<string>${esc(v)}</string>`;
    if(v&&typeof v==='object'){
      const e=Object.entries(v as Record<string,unknown>);
      return [p+'<dict>',...e.map(([k,val])=>`  ${p}<key>${esc(k)}</key>\n${vn(val,i+1)}`),p+'</dict>'].join('\n');
    }
    return p+`<string>${esc(String(v))}</string>`;
  };
  return ['<?xml version="1.0" encoding="UTF-8"?>','<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">','<plist version="1.0">',vn({...obj},0),'</plist>',''].join('\n');
}

export function IgpuBrowse() {
  const { t } = useI18n();
  const [items, setItems] = useState<IgpuFull[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ generation: "", cpu: "", igpu: "", q: "" });
  const [genOptions, setGenOptions] = useState<string[]>([]);
  const [cpuOptions, setCpuOptions] = useState<string[]>([]);
  const [igpuOptions, setIgpuOptions] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [copying, setCopying] = useState<number | null>(null);
  const [detail, setDetail] = useState<IgpuFull | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const pageSize = 25;

  useEffect(() => {
    fetch("/api/igpu/generations").then(r => r.json()).then(d => d.success && setGenOptions(d.data)).catch(() => {});
    fetch("/api/hardware/presets").then(r => r.json()).then(d => {
      if (d.success) { const m: Record<string, string[]> = {}; d.data.forEach((p: { category: string; value: string }) => { if (!m[p.category]) m[p.category] = []; m[p.category].push(p.value) }); setIgpuOptions(m.igpu || []); }
    }).catch(() => {});
  }, []);

  useEffect(() => {
    const p = new URLSearchParams(); if (filters.generation) p.set("generation", filters.generation);
    fetch(`/api/igpu?${p}&pageSize=300`).then(r => r.json()).then(d => {
      if (d.success) { const cpus = [...new Set((d.data.items || []).map((x: IgpuFull) => x.cpu_model))] as string[]; setCpuOptions(cpus.sort()); }
    }).catch(() => {});
  }, [filters.generation]);

  useEffect(() => {
    setLoading(true);
    const p = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    if (filters.generation) p.set("generation", filters.generation);
    if (filters.cpu) p.set("cpu", filters.cpu);
    if (filters.igpu) p.set("igpu", filters.igpu);
    if (filters.q) p.set("q", filters.q);
    fetch(`/api/igpu?${p}`).then(r => r.json()).then(d => {
      if (d.success) { setItems(d.data.items || []); setTotal(d.data.total || 0); }
    }).catch(console.error).finally(() => setLoading(false));
  }, [filters, page]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const copyRow = useCallback(async (item: IgpuFull) => {
    setCopying(item.id);
    await navigator.clipboard.writeText(`AAPL,ig-platform-id: ${item.platform_id}\ndevice-id: ${item.device_id}\n${item.cpu_model} — ${item.igpu}`);
    setTimeout(() => setCopying(null), 1500);
  }, []);
  const openDetail = async (id: number) => {
    setDetailLoading(true); setDetail(null);
    const r = await fetch(`/api/igpu/${id}`); const d = await r.json();
    if (d.success) setDetail(d.data);
    setDetailLoading(false);
  };

  const selCls = "px-3 py-1.5 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg text-xs outline-none";

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">{t("nav.igpuBrowse")} <span className="text-base font-normal text-gray-400">({total})</span></h1>

      <div className="flex flex-wrap gap-2 mb-4">
        <input value={filters.q} onChange={e => { setFilters({ ...filters, q: e.target.value }); setPage(1); }} placeholder="Search all fields..."
          className="px-3 py-1.5 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg text-xs outline-none w-56 focus:ring-2 focus:ring-blue-500/30" />
        <select value={filters.generation} onChange={e => { setFilters({ generation: e.target.value, cpu: "", igpu: "", q: filters.q }); setPage(1) }} className={selCls}><option value="">All Generations</option>{genOptions.map(g => <option key={g} value={g}>{g}</option>)}</select>
        <select value={filters.cpu} onChange={e => { setFilters({ ...filters, cpu: e.target.value }); setPage(1) }} className={selCls}><option value="">All CPUs</option>{cpuOptions.map(c => <option key={c} value={c}>{c}</option>)}</select>
        <select value={filters.igpu} onChange={e => { setFilters({ ...filters, igpu: e.target.value }); setPage(1) }} className={selCls}><option value="">All iGPUs</option>{igpuOptions.map(g => <option key={g} value={g}>{g}</option>)}</select>
        {(filters.generation||filters.cpu||filters.igpu||filters.q) && <button onClick={() => { setFilters({ generation:"",cpu:"",igpu:"",q:"" }); setPage(1) }} className="px-3 py-1.5 text-xs text-gray-500 hover:text-gray-700 dark:hover:text-gray-300">Clear</button>}
      </div>

      {loading ? <div className="space-y-2">{[1, 2, 3, 4, 5, 6].map(i => <div key={i} className="h-10 bg-white/5 rounded animate-pulse" />)}</div> : (
        <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-white/10">
          <table className="w-full text-sm">
            <thead><tr className="bg-gray-50 dark:bg-white/[0.03]">{["Generation", "CPU Model", "iGPU", "Platform ID", "Device ID", "Model", "Actions"].map(h => <th key={h} className="px-3 py-2.5 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">{h}</th>)}</tr></thead>
            <tbody>
              {items.map(it => (<tr key={it.id} className="border-b border-gray-100 dark:border-white/5 hover:bg-gray-50 dark:hover:bg-white/[0.02] group">
                <td className="px-3 py-2.5 text-xs text-gray-500 max-w-[160px] truncate">{it.generation}</td>
                <td className="px-3 py-2.5 text-sm font-medium text-gray-900 dark:text-white">{it.cpu_model}</td>
                <td className="px-3 py-2.5"><span className="px-1.5 py-0.5 rounded text-xs font-mono bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">{it.igpu}</span></td>
                <td className="px-3 py-2.5 text-xs font-mono text-gray-500">{it.platform_id}</td>
                <td className="px-3 py-2.5 text-xs font-mono text-gray-500">{it.device_id}</td>
                <td className="px-3 py-2.5 text-sm text-gray-500">{it.model}</td>
                <td className="px-3 py-2.5">
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={() => copyRow(it)} className="p-1 rounded text-gray-400 hover:text-blue-500 hover:bg-blue-500/10">{copying === it.id ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}</button>
                    <button onClick={() => openDetail(it.id)} className="p-1 rounded text-gray-400 hover:text-blue-500 hover:bg-blue-500/10"><ExternalLink size={12} /></button>
                  </div>
                </td>
              </tr>))}
              {items.length === 0 && <tr><td colSpan={7} className="px-3 py-16 text-center text-gray-400">{t("config.noMatch")}</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      {totalPages > 1 && (<div className="flex justify-center items-center gap-3 mt-4"><button onClick={() => setPage(Math.max(1, page - 1))} disabled={page === 1} className="p-1.5 rounded text-gray-400 hover:text-gray-600 disabled:opacity-30"><ChevronLeft size={16} /></button><span className="text-xs text-gray-500">Page {page} / {totalPages}</span><button onClick={() => setPage(page + 1)} disabled={page >= totalPages} className="p-1.5 rounded text-gray-400 hover:text-gray-600"><ChevronRight size={16} /></button></div>)}

      {detailLoading && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"><div className="bg-white dark:bg-[#1e293b] rounded-2xl p-8 text-gray-500">Loading...</div></div>}
      {detail && <IgpuDetailModal detail={detail} onClose={() => setDetail(null)} />}
    </div>
  );
}
