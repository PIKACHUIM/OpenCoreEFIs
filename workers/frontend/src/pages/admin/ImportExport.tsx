import { useState } from "react";
import { Upload, Download } from "lucide-react";
import { useI18n } from "../../contexts/i18n";

const EXPORT_TABLES = [
  { key: "users", label: "Users" },
  { key: "igpu_configs", label: "iGPU Configs → iigpufb.json (original hierarchy)" },
  { key: "mb_configs", label: "MB Configs → mbconfs.json (original hierarchy)" },
  { key: "submissions", label: "Submissions" },
  { key: "hardware_presets", label: "Hardware Presets" },
];

export function AdminImportExport() {
  const { t } = useI18n();
  const [tab, setTab] = useState<"import" | "export">("import");

  // ── Import state ──
  const [importType, setImportType] = useState<string>("mbconfig");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [importResult, setImportResult] = useState("");

  // ── Export state ──
  const [selected, setSelected] = useState<string[]>(["users", "mb_configs", "igpu_configs", "submissions"]);
  const [exporting, setExporting] = useState(false);

  const toggleTable = (key: string) => {
    setSelected(prev => prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]);
  };

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    setImportResult("");
    const fd = new FormData();
    fd.append("file", file);
    fd.append("type", importType);
    try {
      const res = await fetch("/api/admin/import/upload-json", { method: "POST", body: fd, credentials: "include" });
      const data = await res.json();
      setImportResult(data.success ? `Uploaded: ${data.data.key}` : `Error: ${data.error}`);
    } catch (e: any) {
      setImportResult(`Error: ${e.message}`);
    }
    setUploading(false);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const res = await fetch("/api/admin/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tables: selected, format: "original" }),
        credentials: "include",
      });
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `hackintosh-export-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) { console.error(e); }
    setExporting(false);
  };

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">
        {t("admin.import")}
      </h2>

      {/* Tabs */}
      <div className="flex gap-2 mb-6">
        <button onClick={() => setTab("import")}
          className={`px-4 py-1.5 rounded-lg text-sm font-medium ${tab === "import" ? "bg-blue-500 text-white" : "bg-white/5 text-gray-500 hover:bg-white/10"}`}>
          <Upload size={14} className="inline mr-1.5" /> Upload Backup
        </button>
        <button onClick={() => setTab("export")}
          className={`px-4 py-1.5 rounded-lg text-sm font-medium ${tab === "export" ? "bg-blue-500 text-white" : "bg-white/5 text-gray-500 hover:bg-white/10"}`}>
          <Download size={14} className="inline mr-1.5" /> Download Backup
        </button>
      </div>

      {/* Import Tab */}
      {tab === "import" && (
        <div className="glass-card rounded-2xl p-6 space-y-4 max-w-xl">
          <div>
            <label className="text-sm text-gray-500 dark:text-gray-400">Import Type</label>
            <select value={importType} onChange={e => setImportType(e.target.value)}
              className="w-full mt-1 px-3 py-2 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg text-sm outline-none">
              <option value="mbconfig">Motherboard Configs (mbconfs.json)</option>
              <option value="igpu">iGPU Configs (iigpufb.json)</option>
            </select>
          </div>

          <div className="border-2 border-dashed border-gray-300 dark:border-white/10 rounded-xl p-8 text-center">
            <Upload size={32} className="mx-auto mb-3 text-gray-400" />
            <p className="text-sm text-gray-500 mb-2">Upload JSON file to R2</p>
            <input type="file" accept=".json" onChange={e => setFile(e.target.files?.[0] || null)} />
            {file && <p className="mt-2 text-xs text-emerald-500">{file.name} ({(file.size / 1024).toFixed(1)}KB)</p>}
          </div>

          <button onClick={handleUpload} disabled={!file || uploading} className="btn-primary">
            {uploading ? t("common.loading") : "Upload to R2"}
          </button>

          {importResult && (
            <div className="p-3 rounded-lg bg-white/5 border border-white/10">
              <p className="text-sm font-mono text-gray-600 dark:text-gray-400 break-all">{importResult}</p>
            </div>
          )}

          <div className="pt-4 border-t border-gray-200 dark:border-white/10">
            <p className="text-sm text-gray-500 mb-2">
              For large datasets, use CLI seed instead:
            </p>
            <code className="text-xs text-gray-400 bg-white/5 p-2 rounded block">npm run db:setup</code>
          </div>
        </div>
      )}

      {/* Export Tab */}
      {tab === "export" && (
        <div className="glass-card rounded-2xl p-6 space-y-4 max-w-md">
          <p className="text-sm text-gray-500">Select tables to export:</p>
          <div className="space-y-2">
            {EXPORT_TABLES.map(table => (
              <label key={table.key} className="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" checked={selected.includes(table.key)} onChange={() => toggleTable(table.key)}
                  className="w-4 h-4 rounded border-gray-300 text-blue-500 focus:ring-blue-500" />
                <span className="text-sm text-gray-700 dark:text-gray-300">{table.label}</span>
              </label>
            ))}
          </div>
          <button onClick={handleExport} disabled={exporting || selected.length === 0}
            className="btn-primary flex items-center gap-2">
            <Download size={16} />
            {exporting ? t("common.loading") : t("admin.exportJson")}
          </button>
        </div>
      )}
    </div>
  );
}
