import { useState, useEffect } from "react";
import { Upload, FileText, Plus, X as XIcon } from "lucide-react";
import { useI18n } from "../contexts/i18n";
import { useNavigate } from "react-router-dom";
import { useTurnstile } from "./Login";

const ROWS = [
  { cols: [
    { key:"platform", label:"平台", presets:["Intel","AMD"] },
    { key:"os_version", label:"macOS 版本", builtin:["10.13 High Sierra","10.14 Mojave","10.15 Catalina","11 Big Sur","12 Monterey","13 Ventura","14 Sonoma","15 Sequoia"] },
    { key:"board_model", label:"主板型号", placeholder:"例: ROG MAXIMUS Z790 HERO" },
  ]},
  { cols: [
    { key:"chipset", label:"芯片组", builtin:["Z490","Z590","Z690","Z790","B460","B560","B660","B760","H410","H510","H610","X570","B550","B450","A520","X670","B650","X870","B850","Z370","Z390","B360","H370","Q670","W680","TRX40","X399"] },
    { key:"cpu", label:"CPU", builtin:["i3-12100","i5-12400","i5-13600K","i7-12700K","i7-13700K","i9-12900K","i9-13900K","i9-14900K","Ryzen 5 5600X","Ryzen 7 5800X","Ryzen 9 5950X","Ryzen 9 7950X","Ryzen 7 7800X3D","Ryzen 9 7950X3D","Ultra 7 265K","Ultra 9 285K"] },
    { key:"igpu", label:"核显", builtin:["UHD630","UHD730","UHD770","HD630","HD530","HD4600","HD4000","HD3000","Iris Xe","Vega 8","Vega 11","Radeon Graphics (AM5)","无核显"], allowNone:true },
  ]},
  { cols: [
    { key:"dgpu_vendor", label:"独显厂商", presets:["Intel","AMD","NVIDIA","其他"], allowNone:true },
    { key:"dgpu_series", label:"独显系列", builtin:["RX 5000","RX 6000","RX 7000","RX 9000","RTX 20","RTX 30","RTX 40","RTX 50","GTX 10","GTX 16","GTX 900","GTX 700","Vega","Radeon VII"], allowNone:true },
    { key:"dgpu_model", label:"独显型号", placeholder:"例: RX 6600XT", allowNone:true },
  ]},
  { cols: [
    { key:"audio_vendor", label:"声卡厂商", presets:["Realtek","Intel","AMD","Creative","USB DAC","C-Media","VIA"], allowNone:true },
    { key:"audio_model", label:"声卡型号", builtin:["ALC887","ALC892","ALC897","ALC1220","ALC1150","ALC898","ALC1200","ALC282","ALC283","ALC298","ALC255","ALC269","ALC662","ALC888","ALC4080","ALC4082","CX20751/2","CX20753/4"], allowNone:true },
    { key:"audio_type", label:"声卡类型", presets:["板载PCI","USB"], allowNone:true },
  ]},
  { cols: [
    { key:"disk_vendor", label:"硬盘厂商", presets:["Samsung","WD","Crucial","Kingston","Intel","Seagate","Toshiba","SK Hynix","Kioxia","Sandisk","PNY"], allowNone:true },
    { key:"disk_model", label:"硬盘型号", builtin:["970 EVO Plus","980 Pro","990 Pro","990 EVO Plus","Black SN850X","Blue SN570","Blue SN580","P5 Plus","P3 Plus","KC3000","KC2500","NV3"], allowNone:true },
    { key:"disk_type", label:"硬盘类型", presets:["NVMe","SATA"], allowNone:true },
  ]},
  { cols: [
    { key:"eth", label:"有线网卡", builtin:["Intel I219-V","Intel I219-LM","Intel I225-V","Intel I226-V","Intel I210","Intel I211","Realtek RTL8111","Realtek RTL8111G","Realtek RTL8111H","Realtek RTL8125(2.5GbE)","Realtek RTL8168","Atheros Killer E2200","Atheros Killer E2400","Atheros Killer E2500","Atheros Killer E2600","Broadcom NetXtreme","Intel I350","Intel X550","Aquantia AQC107(10GbE)","Marvell AQtion 10G"], allowNone:true },
    { key:"wifi", label:"无线网卡", builtin:["Intel AX200","Intel AX201","Intel AX210","Intel AX211","Intel AX411","Intel BE200","Broadcom BCM94360CS2","Broadcom BCM94360CD","Broadcom BCM94352Z","Broadcom BCM943602","Broadcom BCM94350","Realtek RTL8821CE","Realtek RTL8822CE","MediaTek MT7921","Qualcomm(Killer) AX1650"], allowNone:true },
    { key:"usb_eth", label:"USB网卡", placeholder:"例: Realtek USB3", allowNone:true },
  ]},
  { cols: [
    { key:"kb_type", label:"键鼠类型", presets:["USB","PS2","蓝牙"], allowNone:true },
    { key:"input_type", label:"输入方式", presets:["仅鼠标","触摸板","触摸屏","TrackPoint"], allowNone:true },
    { key:"special_title", label:"特殊设备", placeholder:"例: Thunderbolt, SD读卡器" },
  ]},
];

export function Submit() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const initForm:Record<string,string>={platform:"",os_version:"",board_model:"",chipset:"",cpu:"",igpu:"",dgpu_vendor:"",dgpu_series:"",dgpu_model:"",audio_vendor:"",audio_model:"",audio_type:"",disk_vendor:"",disk_model:"",disk_type:"",eth:"",wifi:"",usb_eth:"",kb_type:"",input_type:"",special_title:""};
  const [form, setForm] = useState(initForm);
  const [specials, setSpecials] = useState<string[]>([]);
  const [presets, setPresets] = useState<Record<string,string[]>>({});
  const [customInputs, setCustomInputs] = useState<Record<string,boolean>>({});
  const [configFile, setConfigFile] = useState<File|null>(null);
  const [efiFile, setEfiFile] = useState<File|null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [step, setStep] = useState(1);
  const { siteKey, token, mountRef, reset } = useTurnstile();

  useEffect(() => {
    fetch("/api/hardware/presets").then(r=>r.json()).then(d=>{if(d.success){const m:Record<string,string[]>={};d.data.forEach((p:{category:string;value:string})=>{if(!m[p.category])m[p.category]=[];m[p.category].push(p.value)});setPresets(m)}}).catch(()=>{});
  }, []);

  const update = (key:string, v:string) => setForm(f=>({...f,[key]:v}));
  const handleSubmit = async () => {
    if (siteKey && !token) { setError("Please complete CAPTCHA"); return; }
    setError(""); setSubmitting(true);
    const fd = new FormData();
    Object.entries(form).forEach(([k,v])=>{if(v)fd.append(k,v)});
    fd.append("special_devices", JSON.stringify(specials.filter(Boolean)));
    if (configFile) fd.append("config", configFile);
    if (efiFile) fd.append("efi", efiFile);
    fd.append("cf-turnstile-response", token);
    const res = await fetch("/api/submissions", { method:"POST", body:fd, credentials:"include" });
    const data = await res.json(); setSubmitting(false);
      if (data.success) setDone(true);
    else { setError(data.error||"提交失败"); reset(); }
  };

  if (done) return (
    <div className="max-w-lg mx-auto px-4 py-16 text-center"><div className="glass-card rounded-2xl p-8 space-y-4"><div className="w-16 h-16 rounded-full bg-emerald-500/10 flex items-center justify-center mx-auto"><Upload size={28} className="text-emerald-500"/></div><h2 className="text-2xl font-bold text-gray-900 dark:text-white">提交成功!</h2><p className="text-gray-500 dark:text-gray-400">{t("submit.reviewNote")}</p><button onClick={()=>navigate("/")} className="btn-primary">返回首页</button></div></div>
  );

  const inputCls = "w-full mt-1 px-3 py-2 bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500/30";

  const renderField = (f:{key:string;label:string;presets?:string[];builtin?:string[];placeholder?:string;allowNone?:boolean}, idx:number) => {
    const list: string[] = (f.presets||f.builtin||presets[f.key]||[]) as string[];
    const isCustom = customInputs[f.key];
    return (
      <div key={f.key}>
        <label className="text-sm text-gray-500 dark:text-gray-400">{f.label}</label>
        {(!isCustom && list.length>0) ? (
          <select value={form[f.key]||""} onChange={e=>{const v=e.target.value;if(v==="__other__"){setCustomInputs(c=>({...c,[f.key]:true}));setForm(f=>({...f,[f.key]:""}))}else update(f.key,v)}} className={inputCls}>
            <option value="">— 请选择 —</option>
            {f.allowNone && <option value="None">无</option>}
            {list.map(v=><option key={v} value={v}>{v}</option>)}
            <option value="__other__">其他(手动输入)...</option>
          </select>
        ) : (
          <div className="flex gap-1 mt-1">
            <input value={form[f.key]||""} onChange={e=>update(f.key,e.target.value)} placeholder={f.placeholder||f.label} className={inputCls+" flex-1"}/>
            {list.length>0 && <button onClick={()=>{setCustomInputs(c=>({...c,[f.key]:false}));setForm(f=>({...f,[f.key]:""}))}} className="px-2 py-1.5 text-xs text-gray-400 hover:text-gray-600 border border-gray-200 dark:border-white/10 rounded-lg">列表</button>}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">{t("submit.title")}</h1>
      <p className="text-sm text-gray-500 dark:text-gray-400 mb-8">{t("submit.noLoginNote")||"Submit anonymously"}</p>
      <div className="flex items-center gap-2 mb-8">{[1,2,3].map(s=>(<div key={s} className="flex items-center gap-2"><div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${step>=s?"bg-blue-500 text-white":"bg-gray-200 dark:bg-white/5 text-gray-400"}`}>{s}</div><span className="text-sm text-gray-500">{t(`submit.step${s}`)}</span>{s<3&&<div className="w-8 h-px bg-gray-200 dark:bg-white/10"/>}</div>))}</div>

      {step===1&&(<div className="glass-card rounded-2xl p-6 space-y-6">
        {ROWS.map((row,rIdx)=>(
          <div key={rIdx} className="grid grid-cols-3 gap-4">
            {row.cols.map((col,cIdx)=>renderField(col,cIdx))}
          </div>
        ))}
        <div className="flex justify-end pt-2">
          <button onClick={()=>setStep(2)} className="btn-primary px-8">下一步 →</button>
        </div>
      </div>)}

      {step===2&&(<div className="glass-card rounded-2xl p-6 space-y-6">
        <div className="border-2 border-dashed border-gray-300 dark:border-white/10 rounded-xl p-8 text-center">
          <FileText size={32} className="mx-auto mb-3 text-gray-400"/>
          <p className="text-sm text-gray-500 mb-2">{t("submit.configHint")||"Upload config.plist (optional)"}</p>
          <input type="file" accept=".plist,.xml" onChange={e=>setConfigFile(e.target.files?.[0]||null)} className="text-sm"/>
          {configFile&&<p className="mt-2 text-xs text-emerald-500">✅ {configFile.name}</p>}
        </div>
        <div className="border-2 border-dashed border-gray-300 dark:border-white/10 rounded-xl p-8 text-center">
          <Upload size={32} className="mx-auto mb-3 text-gray-400"/>
          <p className="text-sm text-gray-500 mb-2">{t("submit.efiHint")||"Upload EFI.zip (optional)"}</p>
          <input type="file" accept=".zip" onChange={e=>setEfiFile(e.target.files?.[0]||null)} className="text-sm"/>
          {efiFile&&<p className="mt-2 text-xs text-emerald-500">✅ {efiFile.name}</p>}
        </div>
        <div className="flex gap-3"><button onClick={()=>setStep(1)} className="btn-ghost border border-gray-200 dark:border-white/10 px-6 py-2 rounded-lg">← 返回</button><button onClick={()=>setStep(3)} className="btn-primary px-8">预览 →</button></div>
      </div>)}

      {step===3&&(<div className="glass-card rounded-2xl p-6 space-y-4">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white">{t("submit.reviewNote")||"请确认提交信息"}</h3>
        {ROWS.map((row,rIdx)=>(
          <div key={rIdx} className="grid grid-cols-3 gap-2 text-sm">
            {row.cols.map(col=>form[col.key]&&(
              <div key={col.key} className="flex flex-col"><span className="text-gray-400 text-xs">{col.label}</span><span className="text-gray-900 dark:text-white truncate">{form[col.key]}</span></div>
            ))}
          </div>
        ))}
        {specials.filter(Boolean).length>0&&<div className="flex flex-col text-sm"><span className="text-gray-400 text-xs">特殊设备</span><span className="text-gray-900 dark:text-white">{specials.filter(Boolean).join(", ")}</span></div>}
        {configFile&&<p className="text-sm text-gray-500">📄 配置文件: {configFile.name}</p>}
        {efiFile&&<p className="text-sm text-gray-500">📦 EFI包: {efiFile.name}</p>}
        <div className="flex justify-center py-2"><div ref={mountRef}/></div>
        {error&&<p className="text-sm text-red-500">{error}</p>}
        <div className="flex gap-3"><button onClick={()=>setStep(2)} className="btn-ghost border border-gray-200 dark:border-white/10 px-6 py-2 rounded-lg">← 返回</button><button onClick={handleSubmit} disabled={submitting} className="btn-primary px-8">{submitting?t("common.loading"):t("submit.submitBtn")||"提交审核"}</button></div>
      </div>)}
    </div>
  );
}
