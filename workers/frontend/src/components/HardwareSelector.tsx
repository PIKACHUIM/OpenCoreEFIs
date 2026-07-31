import { useState, useEffect } from "react";
import { Plus, X } from "lucide-react";
import { useI18n } from "../contexts/i18n";
import { cn } from "../lib/utils";

interface Props { onSearch: (selection: Record<string, string>) => void; }

const FIELD_KEYS = ["platform", "vendor", "chipset", "cpu", "igpu", "dgpu", "audio", "disk", "osVersion"];

// Built-in presets not covered by HP hierarchy
const BUILTIN: Record<string, string[]> = {
  platform: ["Intel", "AMD"],
  osVersion: ["10.13 High Sierra", "10.14 Mojave", "10.15 Catalina", "11 Big Sur", "12 Monterey", "13 Ventura", "14 Sonoma", "15 Sequoia"],
  cpu: ["i3-12100", "i5-12400", "i5-13600K", "i7-12700K", "i7-13700K", "i9-12900K", "i9-13900K", "i9-14900K", "Ryzen 5 5600X", "Ryzen 7 5800X", "Ryzen 9 5950X", "Ryzen 9 7950X"],
  vendor: ["ASUS", "Gigabyte", "ASRock", "MSI", "Lenovo", "Dell", "HP", "Intel", "Biostar", "Acer", "Huawei", "Xiaomi"],
  chipset: ["Z490", "Z590", "Z690", "Z790", "B460", "B560", "B660", "B760", "H410", "H510", "H610", "X570", "B550", "B450", "A520", "X670", "B650"],
  igpu: ["HD3000", "HD4000", "HD4600", "HD530", "HD630", "UHD630", "UHD730", "UHD770", "Vega 8", "Vega 11", "Radeon Graphics"],
  dgpu: ["RX6600", "RX6600XT", "RX6800", "RX6800XT", "RX6900XT", "RX5700XT", "RX560", "RX580", "Vega 56", "Vega 64", "Radeon VII", "RX 7900 XTX"],
  audio: ["ALC887", "ALC892", "ALC897", "ALC1220", "ALC1150", "ALC898", "ALC1200", "ALC282", "ALC283", "ALC298", "ALC255"],
  disk: ["Samsung 970 EVO Plus", "Samsung 980 Pro", "Samsung 990 Pro", "WD Black SN850X", "WD Blue SN570", "Crucial P5 Plus", "Kingston KC3000", "Intel 660p"],
};

export function HardwareSelector({ onSearch }: Props) {
  const { t } = useI18n();
  const [selection, setSelection] = useState<Record<string, string>>({});
  const [specialDevices, setSpecialDevices] = useState<string[]>([]);
  const [cascadeData, setCascadeData] = useState<Record<string, Record<string, string[]>>>({});
  const [presets, setPresets] = useState<Record<string, string[]>>({});
  const [inputMode, setInputMode] = useState<Record<string, boolean>>({});

  useEffect(() => {
    fetch("/api/hardware/cascade").then(r => r.json()).then(d => d.success && setCascadeData(d.data.hierarchy || {})).catch(() => {});
    fetch("/api/hardware/presets").then(r => r.json()).then(d => {
      if (d.success) {
        const m: Record<string, string[]> = {};
        d.data.forEach((p: { category: string; value: string }) => {
          if (!m[p.category]) m[p.category] = [];
          m[p.category].push(p.value);
        });
        setPresets(m);
      }
    }).catch(() => {});
  }, []);

  const addSpecialDevice = () => setSpecialDevices([...specialDevices, ""]);
  const updateSpecialDevice = (i: number, val: string) => { const u = [...specialDevices]; u[i] = val; setSpecialDevices(u); };
  const removeSpecialDevice = (i: number) => setSpecialDevices(specialDevices.filter((_, j) => j !== i));

  const handleSubmit = () => {
    const result = { ...selection };
    if (specialDevices.filter(Boolean).length) result.specialDevices = JSON.stringify(specialDevices.filter(Boolean));
    onSearch(result);
  };

  const getOptions = (field: string): string[] => {
    if (BUILTIN[field]) return BUILTIN[field];
    if (field === "vendor" && selection.platform && cascadeData[selection.platform])
      return Object.keys(cascadeData[selection.platform]);
    if (field === "chipset" && selection.platform && selection.vendor && cascadeData[selection.platform]?.[selection.vendor])
      return cascadeData[selection.platform][selection.vendor];
    // igpu / dgpu / audio from presets API
    return presets[field] || [];
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {FIELD_KEYS.map(field => {
          const options = getOptions(field);
          const isManual = inputMode[field];
          return (
            <div key={field} className="space-y-1.5">
              <label className="text-sm font-medium text-gray-500 dark:text-gray-400">{t(`selector.${field}`)}</label>
              {isManual || !options.length ? (
                <div className="flex gap-1">
                  <input type="text" placeholder={t("selector.manualInput")} value={selection[field] || ""} onChange={e => setSelection({ ...selection, [field]: e.target.value })}
                    className="flex-1 px-3 py-2 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500/30" />
                  {options.length > 0 && <button onClick={() => { setInputMode(p => ({ ...p, [field]: false })); setSelection(s => ({ ...s, [field]: "" })); }} className="px-2 text-xs text-blue-500 hover:text-blue-400">List</button>}
                </div>
              ) : (
                <div className="flex gap-1">
                  <select value={selection[field] || ""} onChange={e => setSelection({ ...selection, [field]: e.target.value })}
                    className={cn("flex-1 px-3 py-2 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500/30", !selection[field] && "text-gray-400")}>
                    <option value="">{t("selector.selectPlaceholder")}</option>
                    <option value="__all__">{t("selector.all")}</option>
                    {options.map(o => <option key={o} value={o}>{o}</option>)}
                  </select>
                  <button onClick={() => setInputMode(p => ({ ...p, [field]: true }))} className="px-2 text-xs text-blue-500 hover:text-blue-400">Edit</button>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="space-y-2">
        <label className="text-sm font-medium text-gray-500 dark:text-gray-400">{t("selector.specialDevices")}</label>
        {specialDevices.map((dev, i) => (
          <div key={i} className="flex gap-2 items-center">
            <input value={dev} onChange={e => updateSpecialDevice(i, e.target.value)} placeholder="e.g. AX200, BCM94360, TB3 Card..." className="flex-1 px-3 py-2 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500/30" />
            <button onClick={() => removeSpecialDevice(i)} className="p-1 text-gray-400 hover:text-red-500"><X size={16} /></button>
          </div>
        ))}
        <button onClick={addSpecialDevice} className="flex items-center gap-1 text-sm text-blue-500 hover:text-blue-400"><Plus size={14} />{t("selector.addDevice")}</button>
      </div>
      <button onClick={handleSubmit} className="btn-primary w-full text-center mt-4">{t("selector.findConfig")}</button>
    </div>
  );
}
