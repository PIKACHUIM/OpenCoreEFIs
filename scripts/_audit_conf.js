// 审计：结构分类 + Conf 污染 + 真实 plist 证据匹配
const fs = require('fs');
const path = require('path');
const base = path.join(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(base, 'mbconfs.json'), 'utf8'));
const ev = JSON.parse(fs.readFileSync(path.join(base, '_plist_evidence.json'), 'utf8'));

const VENDOR_TOKENS = ['asrock', 'asus', 'gigabyte', 'msi', 'biostar', 'colorful', 'galaxy', 'onda', 'maxsun', 'shenqi', 'jingye', 'huannan', 'huawei', 'lenovo', 'dell', 'hp', 'acer', 'honor', 'apple', 'intel', 'amd'];
const norm = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
const toks = s => String(s).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

// ---- 1. 收集板型 ----
const boards = [];
for (const gen of Object.keys(data)) {
  for (const vendor of Object.keys(data[gen])) {
    for (const vcode of Object.keys(data[gen][vendor])) {
      for (const model of Object.keys(data[gen][vendor][vcode])) {
        boards.push({ gen, vendor, vcode, model, node: data[gen][vendor][vcode][model] });
      }
    }
  }
}

// ---- 2. 芯片组 / 期望平台 ----
const CHIPSET_RE = /\b([ABHXZQ])(\d{2,3})([A-Z]{0,3})\b/i;
function chipsetOf(model) {
  const m = model.match(/(?:^|-)([ABHXZQ])(\d{2,3})([A-Z]{0,3})(?:-|$)/i);
  if (!m) return '';
  return (m[1] + m[2]).toUpperCase();
}
const INTEL_GEN = {
  '6XX': 'Intel 6th Gen (Skylake, LGA1151)', '7XX': 'Intel 7th Gen (Kaby Lake, LGA1151)',
  '8XX': 'Intel 8th Gen (Coffee Lake, LGA1151)', '9XX': 'Intel 9th Gen (Coffee Lake, LGA1151)',
};
const GEN_CHIPSETS = {
  'Intel 2nd Gen (Sandy Bridge, LGA1155)': ['H61', 'H67', 'P67', 'Z68', 'B75', 'Q67', 'Q65'],
  'Intel 3rd Gen (Ivy Bridge, LGA1155)': ['B75', 'Z75', 'Z77', 'H77', 'Q77', 'H61'],
  'Intel 4th Gen (Haswell, LGA1150)': ['H81', 'B85', 'H87', 'Z87', 'H97', 'Z97', 'Q87'],
  'Intel 5th Gen (Broadwell, LGA1150)': ['H81', 'B85', 'H87', 'Z87', 'H97', 'Z97'],
  'Intel 6th Gen (Skylake, LGA1151)': ['H110', 'B150', 'H170', 'Z170', 'Q170', 'C232', 'C236'],
  'Intel 7th Gen (Kaby Lake, LGA1151)': ['B250', 'H270', 'Z270', 'H110', 'B150', 'H170', 'Z170', 'C232', 'C236'],
  'Intel 8th Gen (Coffee Lake, LGA1151)': ['H310', 'B360', 'H370', 'Z370', 'B365', 'Z390', 'Q370'],
  'Intel 9th Gen (Coffee Lake, LGA1151)': ['H310', 'B360', 'H370', 'Z370', 'B365', 'Z390', 'Q370'],
  'Intel 8-9th Gen (Coffee Lake, LGA1151)': ['H310', 'B360', 'H370', 'Z370', 'B365', 'Z390', 'Q370'],
  'Intel 10th Gen (Comet Lake, LGA1200)': ['H410', 'B460', 'H470', 'Z490', 'W480', 'Q470'],
  'Intel 11th Gen (Rocket Lake, LGA1200)': ['H510', 'B560', 'H570', 'Z590', 'W580', 'Q570'],
  'Intel 12th Gen (Alder Lake, LGA1700)': ['H610', 'B660', 'H670', 'Z690', 'W680', 'Q670'],
  'Intel 13th Gen (Raptor Lake, LGA1700)': ['B760', 'H770', 'Z790', 'H610', 'B660', 'H670', 'Z690'],
  'Intel HEDT': ['X99', 'X299', 'X58', 'X79'],
  'AMD Zen1 (Ryzen 1000, AM4)': ['A320', 'B350', 'X370'],
  'AMD Zen+ (Ryzen 2000, AM4)': ['A320', 'B350', 'X370', 'B450', 'X470'],
  'AMD Zen2 (Ryzen 3000, AM4)': ['B450', 'X470', 'A520', 'B550', 'X570'],
  'AMD Zen3 (Ryzen 5000, AM4)': ['B450', 'X470', 'A520', 'B550', 'X570'],
  'AMD Zen4 (Ryzen 7000, AM5)': ['A620', 'B650', 'X670', 'B650E', 'X670E'],
};
function genCompatible(gen, cs) {
  if (!cs) return true;
  if (gen.startsWith('Intel (')) return true; // 厂商分组，不判
  const allowed = GEN_CHIPSETS[gen];
  if (!allowed) return true;
  return allowed.includes(cs);
}

// ---- 3. 匹配真实 plist ----
const evKeys = Object.keys(ev);
const evNorm = evKeys.map(k => ({ k, n: norm(k), addr: norm((ev[k] && ev[k].addr) || '') }));
function matchPlist(model, vendor) {
  const t = toks(model).filter(x => !VENDOR_TOKENS.includes(x));
  if (!t.length) return [];
  const cs = chipsetOf(model);
  const scored = [];
  for (const e of evNorm) {
    let hit = 0;
    for (const tok of t) if (tok.length >= 2 && e.n.includes(tok)) hit++;
    if (cs && (e.n.includes(norm(cs)) || e.addr.includes(norm(cs)))) hit += 0.5;
    if (vendor && e.n.includes(norm(vendor))) hit += 0.5;
    if (hit >= Math.max(2, t.length * 0.6)) scored.push({ file: e.k, score: hit / t.length });
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, 5);
}

// ---- 4. 证据归纳 ----
const NET = [
  [/^RealtekRTL8111|^RealtekRTL8100|^RTL8111/i, 'Realtek RTL8111'],
  [/^LucyRTL8125/i, 'Realtek RTL8125 (2.5GbE)'],
  [/^RealtekRTL8125/i, 'Realtek RTL8125 (2.5GbE)'],
  [/^IntelMausi/i, 'Intel I219'],
  [/^AppleIGB/i, 'Intel I210/I211'],
  [/^SmallTreeIntel82576/i, 'Intel 82576'],
  [/^AppleIntelE1000e/i, 'Intel 82574/82579'],
  [/^AtherosE2200/i, 'Atheros Killer E2200'],
  [/^Intel82599|^AppleIntel82599/i, 'Intel 82599'],
  [/^AppleIntelI210/i, 'Intel I210'],
];
const WIFI = [
  [/^AirportBrcmFixup|^BrcmPatchRAM|^AirportBrcmNIC|^BlueToolFixup|^AirportBrcm4360/i, 'Broadcom'],
  [/^AirportItlwm|^itlwm/i, 'Intel'],
  [/^RtWlanU/i, 'Realtek USB'],
  [/^MT7921|^mt7921/i, 'MediaTek'],
  [/^Ath3k|^Atheros/i, 'Atheros'],
  [/^IntelBluetoothFirmware/i, 'Intel'],
];
function summarize(files) {
  const out = { kexts: new Set(), net: new Set(), wifi: new Set(), layouts: new Set(), igplat: 0, dgpuModels: new Set(), smbios: new Set(), acpi: new Set() };
  for (const f of files) {
    const e = ev[f];
    if (!e || e.error) continue;
    e.kexts.forEach(k => out.kexts.add(k));
    for (const k of e.kexts) {
      for (const [re, name] of NET) if (re.test(k)) out.net.add(name);
      for (const [re, name] of WIFI) if (re.test(k)) out.wifi.add(name);
    }
    for (const dev of Object.keys(e.dp || {})) {
      const p = e.dp[dev];
      let lid = p['layout-id'];
      if (typeof lid === 'string' && lid.startsWith('hex:')) {
        const h = lid.slice(4);
        if (h.length >= 8) lid = parseInt(h.slice(6, 8) + h.slice(4, 6) + h.slice(2, 4) + h.slice(0, 2), 16);
      }
      if (typeof lid === 'number') out.layouts.add(lid);
      if (p['AAPL,ig-platform-id'] || p['ig-platform-id']) out.igplat++;
      if (p['model']) out.dgpuModels.add(String(p['model']));
    }
    if (e.smbios) out.smbios.add(e.smbios);
    (e.acpi || []).forEach(a => out.acpi.add(a));
  }
  return {
    kexts: [...out.kexts], net: [...out.net], wifi: [...out.wifi], layouts: [...out.layouts].sort((a, b) => a - b),
    igplat: out.igplat > 0, dgpuModels: [...out.dgpuModels], smbios: [...out.smbios], acpi: [...out.acpi],
  };
}

// ---- 5. 输出 ----
const report = [];
for (const b of boards) {
  const cs = chipsetOf(b.model);
  const files = matchPlist(b.model, b.vendor).map(x => x.file);
  const s = summarize(files);
  const conf = b.node.Conf || {};
  report.push({
    gen: b.gen, vendor: b.vendor, vcode: b.vcode, model: b.model, chipset: cs,
    genMismatch: !genCompatible(b.gen, cs),
    conf, matchCount: files.length, files, evidence: s,
  });
}
fs.writeFileSync(path.join(base, '_audit_report.json'), JSON.stringify(report, null, 1));

const cnt = k => report.filter(r => r[k]).length;
console.log('boards', report.length);
console.log('no plist match', report.filter(r => !r.matchCount).length);
console.log('gen mismatch', cnt('genMismatch'));
const byGen = {};
report.filter(r => r.genMismatch).forEach(r => { const k = r.gen + ' -> ' + r.expectedGen; byGen[k] = (byGen[k] || 0) + 1; });
console.log(JSON.stringify(byGen, null, 1));
console.log('HD8000 igpu', report.filter(r => r.conf.igpu === 'HD8000').length);
console.log('audio stacked(>=3)', report.filter(r => (r.conf.audio_model || '').split('/').length >= 3).length);
console.log('layout 0', report.filter(r => r.conf.audio_layout_id === 0).length);
console.log('eth weird', report.filter(r => /I(8700|4770|7500|3240|3600|4590|4570|6500|1231|218|226|225)|;/.test(r.conf.eth || '')).length);
console.log('wifi generic', report.filter(r => /Intel;|Broadcom;/.test(r.conf.wifi || '')).length);
