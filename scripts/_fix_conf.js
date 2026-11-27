// Conf 校对脚本（默认 dry-run，--apply 写回）
// 规则：
//  1) 统一 CPU/核显/独显/声卡/网卡 的书写格式
//  2) 清除已知污染：HD8000 占位符、堆叠式声卡、CPU 型号误填进网卡、"Intel; Intel WiFi" 等
//  3) 平台矛盾（Intel 板写 AMD CPU 等）→ 留空，符合仓库"宁可留空不要填错"的约定
//  4) 有真实 plist 佐证（score>=0.85 且板型具体）时，用证据覆盖 layout-id / 网卡 / WiFi
const fs = require('fs');
const path = require('path');
const base = path.join(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(base, 'mbconfs.json'), 'utf8'));
const plan = JSON.parse(fs.readFileSync(path.join(base, '_fix_plan.json'), 'utf8'));
const ev = JSON.parse(fs.readFileSync(path.join(base, '_plist_evidence.json'), 'utf8'));
const APPLY = process.argv.includes('--apply');

const planMap = new Map(plan.map(p => [`${p.gen}||${p.vendor}||${p.vcode}||${p.model}`, p]));

// ---------- 平台判定 ----------
const AMD_CS = new Set(['A320', 'B350', 'X370', 'B450', 'X470', 'A520', 'B550', 'X570', 'A620', 'B650', 'X670', 'B650E', 'X670E', 'X870', 'X870E', 'B840', 'B850', 'TRX40', 'WRX80', 'X399']);
function chipsetOf(model) {
  const m = String(model).match(/(?:^|[-_ ])([ABHXZQ])(\d{2,3})([A-Z]{0,3})(?:[-_ /]|$)/i);
  return m ? (m[1] + m[2]).toUpperCase() : '';
}
function boardPlatform(model, gen) {
  const c = chipsetOf(model);
  if (c) {
    if (AMD_CS.has(c)) return 'AMD';
    if (/^(Z|B|H|Q|X)\d{2,3}$/.test(c)) return 'Intel';
  }
  return /AMD/i.test(gen) ? 'AMD' : 'Intel';
}

// ---------- CPU ----------
const CPU_MAP = {
  '': '',
  'AMD R5 3500X': 'AMD Ryzen 5 3500X',
  'i7 10700K': 'Intel Core i7-10700K',
  'AMD R5 5600': 'AMD Ryzen 5 5600',
  'i5 12400F': 'Intel Core i5-12400F',
  'AMD R5 5 500U': 'AMD Ryzen 5 5500U',
  'E3 1231V3': 'Intel Xeon E3-1231 v3',
  'E3 1230V5': 'Intel Xeon E3-1230 v5',
  'AMD R9 3900X': 'AMD Ryzen 9 3900X',
  'AMD R5 5500': 'AMD Ryzen 5 5500',
  'i7 13700K': 'Intel Core i7-13700K',
  'i7 7700': 'Intel Core i7-7700',
  'i3 10105F': 'Intel Core i3-10105F',
  'i5 10400': 'Intel Core i5-10400',
  'i5 12600K': 'Intel Core i5-12600K',
  'i5 12400': 'Intel Core i5-12400',
  'i7-10700': 'Intel Core i7-10700',
  'i3 12100F': 'Intel Core i3-12100F',
  'i3 3240': 'Intel Core i3-3240',
  'i5 4590': 'Intel Core i5-4590',
  'i7 8700': 'Intel Core i7-8700',
  '8250U': 'Intel Core i5-8250U',
  'R7-5800H': 'AMD Ryzen 7 5800H',
  '5600X': 'AMD Ryzen 5 5600X',
  'R5-5600': 'AMD Ryzen 5 5600',
  'i5-10500': 'Intel Core i5-10500',
  'i5 10400F': 'Intel Core i5-10400F',
  '13600KF': 'Intel Core i5-13600KF',
  'i5-13600K': 'Intel Core i5-13600K',
  '13900K': 'Intel Core i9-13900K',
  '13900KF': 'Intel Core i9-13900KF',
  '14900K': 'Intel Core i9-14900K',
  '12600KF': 'Intel Core i5-12600KF',
  'i3 4170': 'Intel Core i3-4170',
  'E3-1231v3': 'Intel Xeon E3-1231 v3',
  'E3-1231': 'Intel Xeon E3-1231 v3',
  '8700K': 'Intel Core i7-8700K',
  'i5 7500T': 'Intel Core i5-7500T',
  '5600U': 'AMD Ryzen 5 5600U',
  '5800H': 'AMD Ryzen 7 5800H',
  'i3 9100F': 'Intel Core i3-9100F',
  // 无法确认 / 明显错误 → 留空
  'Skylake': '', 'i5': '', '1': '', 'Vega 8(integrated GPU)': '',
  'i3 7600K': '', 'i5 6500U': '',
};

// ---------- 核显 ----------
const IGPU_MAP = {
  '': '',
  'HD8000': '',
  'UHD630': 'UHD 630',
  'Intel UHD Graphics 630 (iQSV)': 'UHD 630',
  'HD630': 'HD 630',
  'Intel HD Graphics 5500': 'HD 5500',
  'HD4000': 'HD 4000',
  'HD520': 'HD 520',
  'UHD770': 'UHD 770',
  'HD4400': 'HD 4400',
  'HD530': 'HD 530',
  'Intel UHD Graphics 620': 'UHD 620',
  'Intel UHD Graphics': '',
};

// ---------- 独显 ----------
const BRAND_RE = /^(GIGABYTE|ASUS|MSI|XFX|SAPPHIRE|POWERCOLOR|ASROCK|COLORFUL|ZOTAC|EVGA)\s*/i;
function normalizeDgpu(vendor, model) {
  let m = String(model || '').trim();
  let v = String(vendor || '').trim();
  if (!m) return { vendor: '', model: '' };
  // PCI ID 描述型 → 无法确定具体型号
  if (/HDMI Audio|\[Radeon|\[GeForce|OEM\//i.test(m)) return { vendor: '', model: '' };
  // APU 核显被误填成独显
  if (/^Radeon RX Vega (\d{1,2})$/i.test(m)) return { vendor: '', model: '', asIgpu: 'Vega ' + m.match(/(\d{1,2})$/)[1] };
  // 逐层剥离品牌/厂商前缀
  for (let i = 0; i < 4; i++) {
    const before = m;
    m = m.replace(BRAND_RE, '');
    m = m.replace(/^(AMD|NVIDIA|GeForce)\s+/i, '');
    m = m.replace(/^Radeon\s+(?!Pro\b|RRO\b)/i, '');
    if (m === before) break;
  }
  m = m.replace(/^RRO\s+/i, 'Pro ');
  m = m.replace(/^Radeon\s+RRO\s+(W\d{4}X)$/i, 'Pro $1');
  m = m.replace(/\s+(LIMITED EDITION|Triple Dissipation|GAMING OC)$/i, '')
       .replace(/\s+(Lexa|Ellesmere|Polaris\s?\d*|Navi\s?\d*)$/i, '')
       .replace(/\s+\d+GB$/i, '').trim();
  if (/^Pro\s+W(\d{4}X)$/i.test(m)) return { vendor: 'AMD', model: 'Radeon Pro W' + m.match(/W(\d{4}X)/i)[1] };
  if (/^Pro\s+(\d{3}X)$/i.test(m)) return { vendor: 'AMD', model: 'Radeon Pro ' + m.match(/(\d{3}X)/i)[1] };
  if (/^W\d{4}X$/i.test(m)) return { vendor: 'AMD', model: 'Radeon Pro ' + m };
  if (/^Radeon Pro W?\d{4}X?$/i.test(m)) return { vendor: 'AMD', model: m };
  const fam = m.match(/^(RX|GTX|RTX|GT|VEGA|ARC)\s?-?\s?(\d{3,4})\s*(XT|X|TI|GRE|SUPER)?$/i);
  if (fam) {
    const f = fam[1].toUpperCase();
    const num = fam[2];
    const suf = (fam[3] || '').toUpperCase();
    if (f === 'RX' || f === 'VEGA') v = 'AMD';
    else if (f === 'GTX' || f === 'RTX' || f === 'GT') v = 'NVIDIA';
    else if (f === 'ARC') v = 'Intel';
    let name;
    if (f === 'VEGA') name = `Vega ${num}`;
    else if (f === 'GT') name = `GT ${num}`;
    else name = `${f} ${num}${suf ? ' ' + suf : ''}`;
    return { vendor: v, model: name };
  }
  // 兜底：型号里带 RX/GTX 关键字则纠正厂商
  if (/\bRX\s?\d/i.test(m)) v = 'AMD';
  if (/\b(GTX|RTX|GT)\s?\d/i.test(m)) v = 'NVIDIA';
  return { vendor: v, model: m };
}

// ---------- 声卡 ----------
function normalizeAudio(model, evid) {
  const s = String(model || '').trim();
  const parts = s ? s.split('/').map(x => x.trim()).filter(Boolean) : [];
  if (parts.length >= 3 || parts.length === 0) {
    // 只有"当前值不可用"时才用 plist 文件名 codec 兜底
    if (evid && evid.audio) return { model: evid.audio };
    return { model: '' };
  }
  return { model: parts.join('/') };
}

// ---------- 网卡 ----------
const ETH_JUNK = /^(I\d{4})$/;
const ETH_CANON = new Set([
  'Realtek RTL8111', 'Realtek RTL8100', 'Realtek RTL8125 (2.5GbE)',
  'Intel I219-V', 'Intel I218-V', 'Intel I211 (AppleIGB)', 'Intel I210 (AppleIGB)',
  'Intel I225-V (2.5GbE)', 'Intel I226-V (2.5GbE)', 'Intel 82576 (SmallTree)',
  'Atheros Killer E2200',
]);
function canonEth(token) {
  const t = token.trim();
  if (!t) return '';
  if (ETH_CANON.has(t)) return t;
  if (/^Realtek RTL8125/.test(t)) return 'Realtek RTL8125 (2.5GbE)';
  if (/^Realtek RTL8111|^Realtek RTL8168/.test(t)) return 'Realtek RTL8111';
  if (/^Realtek RTL8100/.test(t)) return 'Realtek RTL8100';
  if (/^Intel I219/.test(t)) return 'Intel I219-V';
  if (/^Intel I218/.test(t)) return 'Intel I218-V';
  if (/^Intel I211/.test(t)) return 'Intel I211 (AppleIGB)';
  if (/^Intel I210/.test(t)) return 'Intel I210 (AppleIGB)';
  if (/^Intel I225/.test(t)) return 'Intel I225-V (2.5GbE)';
  if (/^Intel I226/.test(t)) return 'Intel I226-V (2.5GbE)';
  if (/^(Intel )?I?82576/.test(t)) return 'Intel 82576 (SmallTree)';
  if (/Atheros Killer E2200/.test(t)) return 'Atheros Killer E2200';
  if (ETH_JUNK.test(t)) return ''; // i8700 / i4770 之类：CPU 型号被误当网卡
  return '';
}
function normalizeEth(eth, evid) {
  const s = String(eth || '').trim();
  const parts = s ? [...new Set(s.split(';').map(canonEth).filter(Boolean))] : [];
  // 现有值可用（1~2 个网卡）→ 仅规范写法，不被 plist 覆盖
  if (parts.length >= 1 && parts.length <= 2) return parts.join('; ');
  if (evid && evid.eth) {
    const evp = [...new Set(String(evid.eth).split(';').map(canonEth).filter(Boolean))];
    if (evp.length >= 1 && evp.length <= 2) return evp.join('; ');
  }
  return '';
}

// ---------- WiFi ----------
const WIFI_CANON = new Set([
  'Broadcom (AirPortBrcmNIC)', 'Intel (itlwm)', 'Realtek USB',
  'Broadcom BCM943224', 'Broadcom BCM943602CS', 'Broadcom BCM94360CD',
]);
function wifiOk(s) {
  if (!s) return false;
  if (/;/.test(s)) return false;
  if (/^Intel$|^Intel WiFi$/.test(s)) return false;
  return true;
}
function normalizeWifi(wifi, evid) {
  let s = String(wifi || '').trim();
  if (wifiOk(s)) {
    if (/^Broadcom$/.test(s)) return 'Broadcom (AirPortBrcmNIC)';
    if (/^Broadcom BCM34360$/i.test(s)) s = 'Broadcom BCM94360CD';
    if (/^Broadcom BCM943602$/i.test(s)) s = 'Broadcom BCM943602CS';
    return s;
  }
  if (evid && evid.wifi && !/;/.test(evid.wifi)) return evid.wifi;
  return '';
}

// ---------- macOS 支持上限（基于 Dortania + 2025/2026 社区资料） ----------
const IGPU_MAX = [
  [/^HD 3000$/, 'macOS 10.13 High Sierra'],
  [/^HD [24]000$/, 'macOS 11 Big Sur'],
  [/^HD 4400$|^HD 4600$/, 'macOS 11 Big Sur'],
  [/^HD 5[235]0$|^Iris 5|^Iris Pro/, 'macOS 12 Monterey'],
  [/^HD 6[123]0$|^Iris Plus 6|^UHD 6[123]0$/, 'macOS 15 Sequoia'],
];
const CS_GEN = {
  H61: '2nd', B75: '3rd', Z77: '3rd', H77: '3rd',
  H81: '4th', B85: '4th', H87: '4th', Z87: '4th', H97: '4th', Z97: '4th',
  H110: '6th', B150: '6th', H170: '6th', Z170: '6th',
  B250: '7th', H270: '7th', Z270: '7th',
  H310: '8th', B360: '8th', H370: '8th', Z370: '8th', B365: '9th', Z390: '9th',
  H410: '10th', B460: '10th', H470: '10th', Z490: '10th', W480: '10th',
  H510: '11th', B560: '11th', H570: '11th', Z590: '11th',
  H610: '12th', B660: '12th', H670: '12th', Z690: '12th',
  B760: '13th', H770: '13th', Z790: '13th',
  X99: 'hedt', X299: 'hedt',
};
function maxMacOS(platform, gen, conf, isLaptop, chipset) {
  const dv = conf.dgpu_vendor || '';
  const dm = conf.dgpu_model || '';
  if (dv === 'NVIDIA') {
    if (/\b(RTX|MX)\b/i.test(dm)) return '';                    // 无驱动
    const nm = dm.match(/\b(GTX|GT)\s?(\d{3,4})/i);
    if (nm) {
      const n = parseInt(nm[2], 10);
      if (n >= 900) return 'macOS 10.13 High Sierra';           // Maxwell/Pascal 仅 Web Driver
      if (n >= 600) return 'macOS 11 Big Sur';                  // Kepler 原生支持到 Big Sur
    }
    return '';
  }
  if (platform === 'AMD') {
    if (isLaptop) return '';                                     // AMD APU 核显无驱动
    return 'macOS 26 Tahoe';
  }
  if (isLaptop) {
    const igpu = conf.igpu || '';
    for (const [re, mac] of IGPU_MAX) if (re.test(igpu)) return mac;
    return '';
  }
  const g = (chipset && CS_GEN[chipset]) || gen;
  if (/hedt/.test(g)) return 'macOS 15 Sequoia';
  if (/2nd/.test(g)) return 'macOS 10.13 High Sierra';
  if (/3rd/.test(g)) return 'macOS 11 Big Sur';
  if (/4th|5th/.test(g)) return 'macOS 11 Big Sur';
  if (/6th/.test(g)) return 'macOS 12 Monterey';
  if (/7th/.test(g)) return 'macOS 13 Ventura';
  if (/8th|9th/.test(g)) return 'macOS 15 Sequoia';
  if (/10th|11th|12th|13th/.test(g)) return 'macOS 26 Tahoe';
  return '';
}

// ---------- 证据 ----------
function trustedEvidence(p) {
  const files = (p.fileScores || []).filter(f => f.score >= 0.85).map(f => f.file);
  const tokens = p.model.split(/[^A-Za-z0-9]+/).filter(Boolean)
    .filter(t => !/^(ASRock|ASUS|Gigabyte|MSI|Biostar|Colorful|MAXSUN|ONDA|Galaxy|ShenQi|Jingye|HuaNan|Huawei|Lenovo|Dell|HP|Acer|Honor|Unknown|Unk)$/i.test(t));
  const hasSuffix = tokens.some(t => !/^[ABHXZQ]\d{2,3}$/i.test(t) && !/^(GAMING|WIFI|PLUS|PRO|MAX|AC|ITX)$/i.test(t) && t.length >= 2);
  if (files.length === 0 || files.length > 4 || !hasSuffix) return null;
  const recs = files.map(f => ev[f]).filter(e => e && !e.error);
  if (!recs.length) return null;

  const net = recs.map(r => netOf(r.kexts));
  const wifi = recs.map(r => wifiOf(r.kexts));
  const layouts = recs.map(r => layoutsOf(r));
  const agree = arr => {
    if (!arr.length) return null;
    const a = arr[0];
    if (!a.length) return null;
    return arr.every(x => x.length === a.length && a.every(v => x.includes(v))) ? a : null;
  };
  const nets = agree(net);
  const wifs = agree(wifi);
  const lays = agree(layouts);
  const out = {};
  if (nets && nets.length) out.eth = nets.join('; ');
  if (wifs && wifs.length) out.wifi = wifs.join('; ');
  if (lays && lays.length === 1) out.layout = lays[0];
  // 文件名里的声卡 codec（多份一致才采用）
  const auds = new Set();
  for (const f of files) {
    const m = f.toUpperCase().match(/ALC\s?(\d{3,4})/);
    if (m) auds.add('ALC' + m[1]);
  }
  if (auds.size === 1) out.audio = [...auds][0];
  return Object.keys(out).length ? out : null;
}

const NET_MAP = [
  [/RealtekRTL8111|RealtekRTL8100|RTL8111|RTL8168/i, 'Realtek RTL8111'],
  [/LucyRTL8125|RealtekRTL8125|RTL8125/i, 'Realtek RTL8125 (2.5GbE)'],
  [/IntelMausi/i, 'Intel I219-V'],
  [/AppleIGB|^IntelI21/i, 'Intel I210/I211'],
  [/SmallTreeIntel82576|82576/i, 'Intel 82576 (SmallTree)'],
  [/AppleIntelE1000e/i, 'Intel I218-V'],
  [/AtherosE2200/i, 'Atheros Killer E2200'],
];
const WIFI_MAP = [
  [/AirportBrcmFixup|BrcmPatchRAM|AirportBrcmNIC|AirportBrcm4360/i, 'Broadcom (AirPortBrcmNIC)'],
  [/AirportItlwm|^itlwm/i, 'Intel (itlwm)'],
  [/RtWlanU/i, 'Realtek USB'],
];
function netOf(kexts) { const s = new Set(); for (const k of kexts) for (const [re, n] of NET_MAP) if (re.test(k)) s.add(n); return [...s]; }
function wifiOf(kexts) { const s = new Set(); for (const k of kexts) for (const [re, n] of WIFI_MAP) if (re.test(k)) s.add(n); return [...s]; }
function layoutsOf(e) {
  const out = [];
  for (const dev of Object.keys(e.dp || {})) {
    const p = e.dp[dev];
    let lid = p['layout-id'];
    if (typeof lid === 'string' && lid.startsWith('hex:')) {
      const h = lid.slice(4);
      if (h.length >= 8) lid = parseInt(h.slice(6, 8) + h.slice(4, 6) + h.slice(2, 4) + h.slice(0, 2), 16);
    }
    if (typeof lid === 'number' && lid > 0 && !/Pci\(0x2,0x0\)/.test(dev)) out.push(lid);
  }
  return out;
}

const LAPTOP_RE = /VivoBook|ThinkPad|Thinkpad|Magicbook|MateBook|MateStation|Swift|Legion|Yoga|IdeaPad|R9000|E14|X390|T14|T480|X1|Notebook|Laptop|8250U|Q737|M428|X15|E570|14S|E460|T440|T430|L440|Elitebook|ProBook|Book/i;

// ---------- 主流程 ----------
const changes = [];
let applied = 0;
function setField(conf, field, value, reason, ctx) {
  if (conf[field] === value) return;
  changes.push({ ...ctx, field, from: conf[field], to: value, reason });
  conf[field] = value;
  applied++;
}

for (const gen of Object.keys(data)) {
  for (const vendor of Object.keys(data[gen])) {
    for (const vcode of Object.keys(data[gen][vendor])) {
      for (const model of Object.keys(data[gen][vendor][vcode])) {
        const node = data[gen][vendor][vcode][model];
        const conf = node.Conf;
        if (!conf) continue;
        const ctx = { gen, vendor, vcode, model };
        const p = planMap.get(`${gen}||${vendor}||${vcode}||${model}`);
        const evidence = p ? trustedEvidence(p) : null;
        const platform = boardPlatform(model, gen);
        const isLaptop = LAPTOP_RE.test(model);

        // CPU
        let cpu = CPU_MAP[conf.cpu] !== undefined ? CPU_MAP[conf.cpu] : conf.cpu;
        if (cpu && platform === 'Intel' && /^AMD/.test(cpu)) cpu = '';
        if (cpu && platform === 'AMD' && /^Intel/.test(cpu)) cpu = '';
        setField(conf, 'cpu', cpu, 'cpu 规范/平台矛盾', ctx);

        // iGPU
        let igpu = IGPU_MAP[conf.igpu] !== undefined ? IGPU_MAP[conf.igpu] : conf.igpu;
        if (platform === 'AMD' && /^(HD|UHD|Intel)/.test(igpu) && !isLaptop) igpu = '';
        if (platform === 'Intel' && /^(Vega|Radeon)/.test(igpu) && !isLaptop) igpu = '';
        // 独显是 APU 核显时回填
        const dg = normalizeDgpu(conf.dgpu_vendor, conf.dgpu_model);
        if (dg.asIgpu && !igpu) igpu = dg.asIgpu;
        setField(conf, 'igpu', igpu, 'igpu 占位符/平台矛盾', ctx);

        // dGPU
        setField(conf, 'dgpu_vendor', dg.vendor, '独显厂商与型号修正', ctx);
        setField(conf, 'dgpu_model', dg.model, '独显型号规范', ctx);

        // 声卡
        const au = normalizeAudio(conf.audio_model, evidence);
        setField(conf, 'audio_model', au.model, '堆叠式声卡码', ctx);
        if (evidence && evidence.layout !== undefined && !conf.audio_layout_id) {
          setField(conf, 'audio_layout_id', evidence.layout, 'plist DP layout-id（原值未知）', ctx);
        }

        // 网卡 / WiFi
        setField(conf, 'eth', normalizeEth(conf.eth, evidence), '网卡字段规范/证据覆盖', ctx);
        setField(conf, 'wifi', normalizeWifi(conf.wifi, evidence), 'WiFi 字段规范/证据覆盖', ctx);

        // 输入设备
        setField(conf, 'input_type', isLaptop ? 'touchpad' : 'mouse', '桌面/笔记本输入设备', ctx);

        // macOS 支持上限
        const mac = maxMacOS(platform, gen, conf, isLaptop, chipsetOf(model));
        if (mac) setField(conf, 'macOS', mac, 'macOS 支持上限', ctx);
      }
    }
  }
}

const byField = {};
for (const c of changes) byField[c.field] = (byField[c.field] || 0) + 1;
console.log('总修改字段数', changes.length);
console.log(JSON.stringify(byField, null, 1));
for (const f of Object.keys(byField)) {
  const samples = changes.filter(c => c.field === f).slice(0, 3);
  console.log('--', f);
  for (const s of samples) console.log('   ', JSON.stringify(s.from), '->', JSON.stringify(s.to), '|', s.model);
}
fs.writeFileSync(path.join(base, '_conf_changes.json'), JSON.stringify(changes, null, 1));

if (APPLY) {
  fs.writeFileSync(path.join(base, 'mbconfs.json'), JSON.stringify(data, null, 2));
  console.log('APPLIED');
} else {
  console.log('DRY-RUN (use --apply)');
}
