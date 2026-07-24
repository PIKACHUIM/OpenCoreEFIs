import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { Copy, Download, Check, ChevronDown, ChevronRight, ArrowLeft, Table, FileCode, FileText } from "lucide-react";
import { useI18n } from "../contexts/i18n";

interface MbDetail {
  platform: string; vendor: string; chipset: string;
  board_model: string; generation: string; config_data?: string;
}

// ── Recursive config table row ──
function ConfigRow({ label, value, depth }: { label: string; value: unknown; depth: number }) {
  const [open, setOpen] = useState(depth < 2);
  const [copied, setCopied] = useState(false);
  const pad = { marginLeft: depth * 16 + "px" };

  const copyPair = async () => {
    const text = typeof value === "object" && value !== null
      ? `${label}: ${JSON.stringify(value)}`
      : `${label}: ${value}`;
    await navigator.clipboard.writeText(text);
    setCopied(true); setTimeout(() => setCopied(false), 1500);
  };

  // string / number / bool / null
  if (typeof value !== "object" || value === null) {
    const display = value === null ? "null" : value === true ? "true" : value === false ? "false" : String(value);
    const cls = value === true ? "text-emerald-500" : value === false ? "text-red-400" : "text-blue-400";
    return (
      <tr className="border-b border-gray-100 dark:border-white/[0.04] hover:bg-white/[0.02]">
        <td className="px-3 py-1.5 text-xs font-mono text-gray-500 dark:text-gray-400 whitespace-nowrap" style={pad}>{label}</td>
        <td className="px-3 py-1.5 text-xs font-mono"><span className={cls}>{display}</span></td>
        <td className="px-2 py-1.5 w-8">
          <button onClick={copyPair} className="p-0.5 rounded text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-white/10">
            {copied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
          </button>
        </td>
      </tr>
    );
  }

  // array
  if (Array.isArray(value)) {
    const arr = value as unknown[];
    return (
      <>
        <tr className="border-b border-gray-100 dark:border-white/[0.04] cursor-pointer hover:bg-white/[0.02]" onClick={() => setOpen(!open)}>
          <td className="px-3 py-1.5 text-xs font-mono text-yellow-500 dark:text-yellow-400 whitespace-nowrap" style={pad}>
            {open ? <ChevronDown size={12} className="inline mr-1" /> : <ChevronRight size={12} className="inline mr-1" />}{label}
          </td>
          <td className="px-3 py-1.5 text-xs text-gray-500">[{arr.length} items]</td>
          <td className="px-2 py-1.5 w-8">
            <button onClick={e => { e.stopPropagation(); copyPair(); }} className="p-0.5 rounded text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-white/10">
              {copied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
            </button>
          </td>
        </tr>
        {open && arr.map((item, i) => (<ConfigRow key={i} label={`[${i}]`} value={item} depth={depth + 1} />))}
      </>
    );
  }

  // object
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length === 0) {
    return (
      <tr><td className="px-3 py-1.5 text-xs font-mono text-gray-500" style={pad}>{label}</td><td className="px-3 py-1.5 text-xs text-gray-500 italic">— empty —</td><td className="px-2 py-1.5 w-8" /></tr>
    );
  }

  return (
    <>
      <tr className="border-b border-gray-100 dark:border-white/[0.04] cursor-pointer hover:bg-white/[0.02]" onClick={() => setOpen(!open)}>
        <td className="px-3 py-1.5 text-xs font-mono text-purple-500 dark:text-purple-400 whitespace-nowrap font-semibold" style={pad}>
          {open ? <ChevronDown size={12} className="inline mr-1" /> : <ChevronRight size={12} className="inline mr-1" />}{label}
        </td>
        <td className="px-3 py-1.5 text-xs text-gray-500">{entries.length} fields</td>
        <td className="px-2 py-1.5 w-8">
          <button onClick={e => { e.stopPropagation(); copyPair(); }} className="p-0.5 rounded text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-white/10">
            {copied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
          </button>
        </td>
      </tr>
      {open && entries.map(([k, v]) => (<ConfigRow key={k} label={k} value={v} depth={depth + 1} />))}
    </>
  );
}

// ── Section card with per-section 3-view tabs ──
function SectionCard({ label, value }: { label: string; value: unknown }) {
  const [mode, setMode] = useState<"table" | "json" | "plist">("table");
  const [copied, setCopied] = useState(false);
  const plist = generateMiniPlist(value);

  const copyAll = async () => {
    await navigator.clipboard.writeText(mode === "json" ? JSON.stringify(value, null, 2) : plist);
    setCopied(true); setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="glass-card rounded-2xl overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 bg-white/[0.03] border-b border-gray-200 dark:border-white/10">
        <span className="text-xs font-semibold text-purple-500 dark:text-purple-400 font-mono">{label}</span>
        <div className="flex items-center gap-1">
          <div className="flex gap-0.5 bg-gray-100 dark:bg-white/[0.03] rounded p-0.5 mr-2">
            {(["table", "json", "plist"] as const).map(m => (
              <button key={m} onClick={() => setMode(m)}
                className={`px-2 py-0.5 text-[11px] rounded ${mode === m ? "bg-white dark:bg-[#1e293b] text-gray-900 dark:text-white shadow-sm" : "text-gray-500 hover:text-gray-700"}`}>
                {m === "table" ? "Table" : m === "json" ? "JSON" : "Plist"}
              </button>
            ))}
          </div>
          {mode !== "table" && (
            <button onClick={copyAll} className="p-0.5 rounded text-gray-400 hover:text-gray-600">
              {copied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
            </button>
          )}
        </div>
      </div>
      <div className="overflow-auto max-h-[500px]">
        {mode === "table" ? (
          <table className="w-full"><tbody><ConfigRow key={label} label="" value={value} depth={0} /></tbody></table>
        ) : mode === "json" ? (
          <pre className="text-xs p-3 bg-[#1a1b26] text-gray-300 font-mono">{JSON.stringify(value, null, 2)}</pre>
        ) : (
          <pre className="text-xs p-3 bg-[#1a1b26] text-gray-300 font-mono">{plist}</pre>
        )}
      </div>
    </div>
  );
}

function generateMiniPlist(data: unknown): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const vn = (v: unknown, i: number): string => {
    const p = '  '.repeat(i);
    if (typeof v === 'boolean') return p + (v ? '<true/>' : '<false/>');
    if (typeof v === 'number') return p + `<integer>${v}</integer>`;
    if (typeof v === 'string') return p + `<string>${esc(v)}</string>`;
    if (Array.isArray(v)) return [p + '<array>', ...v.map(x => vn(x, i + 1)), p + '</array>'].join('\n');
    if (v && typeof v === 'object') {
      const e = Object.entries(v as Record<string, unknown>);
      return [p + '<dict>', ...e.map(([k, val]) => `  ${p}<key>${esc(k)}</key>\n${vn(val, i + 1)}`), p + '</dict>'].join('\n');
    }
    return p + `<string>${esc(String(v))}</string>`;
  };
  return `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0">\n${vn(data, 1)}\n</plist>\n`;
}

// ── Config Detail Page ──
export function ConfigDetail() {
  const { id } = useParams<{ id: string }>();
  const { t } = useI18n();
  const [config, setConfig] = useState<MbDetail | null>(null);
  const [configJson, setConfigJson] = useState<Record<string, unknown> | null>(null);
  const [plistText, setPlistText] = useState("");
  const [copiedPlist, setCopiedPlist] = useState(false);
  const [showPlist, setShowPlist] = useState(false);
  const [viewMode, setViewMode] = useState<"table" | "json" | "plist">("table");
  const [copiedJson, setCopiedJson] = useState(false);

  useEffect(() => {
    if (!id) return;
    fetch(`/api/motherboards/${id}`)
      .then(r => r.json())
      .then(d => {
        if (d.success) {
          setConfig(d.data);
          if (d.data.config_data) {
            try { setConfigJson(JSON.parse(d.data.config_data)); } catch { setConfigJson(null); }
          }
          return fetch("/api/configs/plist/generate", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ mbConfigId: parseInt(id) }),
          });
        }
        return null;
      })
      .then(r => r?.json())
      .then(d => { if (d?.success) setPlistText(d.data.plist); })
      .catch(console.error);
  }, [id]);

  const copyPlist = async () => {
    await navigator.clipboard.writeText(plistText);
    setCopiedPlist(true); setTimeout(() => setCopiedPlist(false), 2000);
  };
  const downloadPlist = () => {
    const blob = new Blob([plistText], { type: "application/xml" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = `${config?.platform}-${config?.vendor}-${config?.board_model || "config"}.plist`;
    a.click();
  };

  if (!config) return <div className="max-w-5xl mx-auto px-4 py-16 text-center text-gray-400">{t("common.loading")}</div>;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <Link to="/browse" className="inline-flex items-center gap-1 text-sm text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 mb-6">
        <ArrowLeft size={14} /> Back to Browse
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Sidebar */}
        <aside className="lg:col-span-1 space-y-4">
          <div className="glass-card rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-gray-900 dark:text-white">Hardware Info</h2>
            {[
              ["Platform", config.platform],
              ["Vendor", config.vendor],
              ["Chipset", config.chipset],
              ["Board", config.board_model],
              ["Generation", config.generation || "-"],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between items-center group">
                <span className="text-xs text-gray-400">{k}</span>
                <div className="flex items-center gap-1">
                  <span className="text-sm text-gray-900 dark:text-white">{v}</span>
                  <button onClick={() => navigator.clipboard.writeText(v)} className="opacity-0 group-hover:opacity-100 p-0.5 text-gray-400 hover:text-gray-600">
                    <Copy size={11} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-2">
            <button onClick={copyPlist} className="btn-primary flex items-center justify-center gap-2 text-sm py-2.5">
              {copiedPlist ? <Check size={16} /> : <Copy size={16} />}
              {copiedPlist ? t("config.copied") : t("config.copy")}
            </button>
            <button onClick={downloadPlist} className="btn-ghost flex items-center justify-center gap-2 text-sm py-2.5 border border-gray-200 dark:border-white/10 rounded-lg">
              <Download size={16} /> {t("config.download")}
            </button>
          </div>
        </aside>

        {/* Main */}
        <main className="lg:col-span-2 space-y-4">
          {/* View mode tabs + download */}
          <div className="flex items-center gap-2">
            <div className="flex-1 flex gap-1 bg-gray-100 dark:bg-white/[0.03] rounded-lg p-1">
              {(["table", "json", "plist"] as const).map(m => (
                <button key={m} onClick={() => setViewMode(m)}
                  className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium transition-colors ${viewMode === m ? "bg-white dark:bg-[#1e293b] text-gray-900 dark:text-white shadow-sm" : "text-gray-500 hover:text-gray-700"}`}>
                  {m === "table" && <Table size={13} />}
                  {m === "json" && <FileCode size={13} />}
                  {m === "plist" && <FileText size={13} />}
                  {m === "table" ? "Table" : m === "json" ? "Config JSON" : "Plist"}
                </button>
              ))}
            </div>
            <button onClick={downloadPlist} className="btn-primary flex items-center gap-1.5 text-xs py-2 px-3">
              <Download size={13} /> Plist
            </button>
          </div>

          {/* Table view */}
          {viewMode === "table" && (
            configJson && Object.keys(configJson).length > 0 ? (
              <div className="space-y-3">
                {Object.entries(configJson).map(([key, val]) => (
                  <SectionCard key={key} label={key} value={val} />
                ))}
              </div>
            ) : (
              <div className="glass-card rounded-2xl p-6 text-sm text-gray-400 text-center">No structured config data available</div>
            )
          )}

          {/* JSON view */}
          {viewMode === "json" && (
            <div className="glass-card rounded-2xl overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2 border-b border-gray-200 dark:border-white/10">
                <span className="text-xs font-medium text-gray-400">config.json</span>
                <button onClick={async() => {
                  if (!config?.config_data) return;
                  await navigator.clipboard.writeText(JSON.stringify(JSON.parse(config.config_data),null,2));
                  setCopiedJson(true); setTimeout(() => setCopiedJson(false), 1500);
                }} className="flex items-center gap-1 px-2 py-1 text-xs rounded hover:bg-white/10 text-gray-400 hover:text-gray-600">
                  {copiedJson ? <Check size={12} className="text-emerald-400"/> : <Copy size={12}/>}
                </button>
              </div>
              <pre className="text-xs p-4 overflow-auto max-h-[70vh] bg-[#1a1b26] text-gray-300 font-mono">
                {config?.config_data ? JSON.stringify(JSON.parse(config.config_data), null, 2) : "{}"}
              </pre>
            </div>
          )}

          {/* Plist view */}
          {viewMode === "plist" && (
            <div className="glass-card rounded-2xl overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2 border-b border-gray-200 dark:border-white/10">
                <span className="text-xs font-medium text-gray-400">config.plist</span>
                <div className="flex items-center gap-1">
                  <button onClick={copyPlist} className="flex items-center gap-1 px-2 py-1 text-xs rounded hover:bg-white/10 text-gray-400 hover:text-gray-600">
                    {copiedPlist ? <Check size={12} className="text-emerald-400"/> : <Copy size={12}/>}
                    {copiedPlist ? "Copied" : "Copy"}
                  </button>
                  <button onClick={downloadPlist} className="flex items-center gap-1 px-2 py-1 text-xs rounded hover:bg-white/10 text-gray-400 hover:text-gray-600">
                    <Download size={12}/> Download
                  </button>
                </div>
              </div>
              <pre className="text-xs p-4 overflow-auto max-h-[70vh] bg-[#1a1b26] text-gray-300 font-mono">
                {plistText || t("common.loading")}
              </pre>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
