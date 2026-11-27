// 生成"修正计划"：严格匹配 board <-> 真实 plist，抽取证据，给出建议值（不写文件）
const fs = require('fs');
const path = require('path');
const base = path.join(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(base, 'mbconfs.json'), 'utf8'));
const ev = JSON.parse(fs.readFileSync(path.join(base, '_plist_evidence.json'), 'utf8'));

const norm = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
const toks = s => String(s).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const VENDOR_TOKENS = new Set(['asrock', 'asus', 'gigabyte', 'msi', 'biostar', 'colorful', 'galaxy', 'onda', 'maxsun', 'shenqi', 'jingye', 'huannan', 'huawei', 'lenovo', 'dell', 'hp', 'acer', 'honor', 'apple', 'intel', 'amd', 'desktop', 'laptop', 'notebook']);
const GENERIC = new Set(['gaming', 'wifi', 'ac', 'plus', 'pro', 'max', 'itx', 'matx', 'atx', 'v2', '2', '0', 'v', 'edition', 'gen']);

const boards = [];
for (const gen of Object.keys(data)) for (const vendor of Object.keys(data[gen])) for (const vcode of Object.keys(data[gen][vendor])) for (const model of Object.keys(data[gen][vendor][vcode])) {
  boards.push({ gen, vendor, vcode, model, node: data[gen][vendor][vcode][model] });
}

function chipsetOf(model) {
  const m = model.match(/(?:^|[-_ ])([ABHXZQ])(\d{2,3})([A-Z]{0,3})(?:[-_ ]|$)/i);
  return m ? (m[1] + m[2]).toUpperCase() : '';
}

// ---------- 证据字段 ----------
const NET_MAP = [
  [/RealtekRTL8111|RealtekRTL8100|RTL8111|RTL8168|RTL8100/i, 'Realtek RTL8111'],
  [/LucyRTL8125|RealtekRTL8125|RTL8125/i, 'Realtek RTL8125 (2.5GbE)'],
  [/IntelMausi/i, 'Intel I219-V'],
  [/AppleIGB|^IntelI21/i, 'Intel I210/I211'],
  [/SmallTreeIntel82576|82576/i, 'Intel 82576'],
  [/AppleIntelE1000e/i, 'Intel 82574/82579'],
  [/AtherosE2200/i, 'Atheros Killer E2200'],
  [/Intel82599/i, 'Intel 82599'],
];
const WIFI_MAP = [
  [/AirportBrcmFixup|BrcmPatchRAM|AirportBrcmNIC|AirportBrcm4360|BlueToolFixup/i, 'Broadcom'],
  [/AirportItlwm|^itlwm/i, 'Intel'],
  [/RtWlanU/i, 'Realtek USB'],
  [/MT7921|mt7921/i, 'MediaTek'],
  [/Ath3k/i, 'Atheros'],
  [/IntelBluetoothFirmware/i, 'Intel'],
];

function fnFields(name) {
  const up = name.toUpperCase();
  const out = {};
  const cpuIntel = up.match(/(?:INTEL|CORE)?I([3579])-?(\d{3,5})([A-Z]{0,3})/);
  const cpuAmd = up.match(/(?:RYZEN|AMD)?R(\d)-?(\d{3,4})([A-Z]{0,3})/);
  if (cpuIntel) out.cpu = `i${cpuIntel[1]}-${cpuIntel[2]}${cpuIntel[3] === 'F' ? 'F' : ''}`;
  if (cpuAmd) out.cpu = `R${cpuAmd[1]}-${cpuAmd[2]}`;
  const ig = up.match(/(UHD|HD)\s?(\d{3,4})/);
  if (ig) out.igpu = `${ig[1]} ${ig[2]}`;
  const dg = up.match(/(?:AMD|NVIDIA|GIGABYTE|ASUS|MSI|XFX|SAPPHIRE|POWERCOLOR|ASROCK)?(RX|GTX|RTX|GT|VEGA)\s?(\d{3,4})/);
  if (dg) out.dgpu = `${dg[1]} ${dg[2]}`;
  const au = up.match(/ALC\s?(\d{3,4})/);
  if (au) out.audio = `ALC${au[1]}`;
  const eth = up.match(/RTL\s?(\d{4})/) || up.match(/\b(I2\d{3}|I211|I225|I226|82576)\b/);
  if (eth) out.eth = eth[0];
  const wifi = up.match(/BCM\s?(\d{5})|(AX2\d{3})|(DW\d{4})/);
  if (wifi) out.wifi = wifi[0];
  return out;
}

function plistNet(kexts) {
  const s = new Set();
  for (const k of kexts) for (const [re, name] of NET_MAP) if (re.test(k)) s.add(name);
  return [...s];
}
function plistWifi(kexts) {
  const s = new Set();
  for (const k of kexts) for (const [re, name] of WIFI_MAP) if (re.test(k)) s.add(name);
  return [...s];
}
function layoutOf(e) {
  const out = [];
  for (const dev of Object.keys(e.dp || {})) {
    const p = e.dp[dev];
    let lid = p['layout-id'];
    if (typeof lid === 'string' && lid.startsWith('hex:')) {
      const h = lid.slice(4);
      if (h.length >= 8) lid = parseInt(h.slice(6, 8) + h.slice(4, 6) + h.slice(2, 4) + h.slice(0, 2), 16);
    }
    if (typeof lid === 'number' && p['AAPL,ig-platform-id'] === undefined) out.push(lid);
  }
  return out;
}

const evList = Object.keys(ev).map(k => ({ k, cat: ev[k].category, n: norm(k), a: norm(ev[k].addr || '') }));

function weightOf(tok) { return /\d/.test(tok) ? 3 : tok.length >= 4 ? 2 : 1; }

function score(boardTokens, cs, vendor, e) {
  if (cs && !e.n.includes(norm(cs))) return -1;
  let got = 0, total = 0;
  for (const t of boardTokens) {
    const w = weightOf(t);
    total += w;
    if (e.n.includes(t) || e.a.includes(t)) got += w;
  }
  if (vendor && e.n.includes(norm(vendor))) got += 0.5;
  return total ? got / total : -1;
}

// 互为最优
const boardTokens = boards.map(b => toks(b.model).filter(x => !VENDOR_TOKENS.has(x)));
const bestForPlist = new Map();
for (const e of evList) {
  let best = -1, bestIdx = [];
  boards.forEach((b, i) => {
    const s = score(boardTokens[i], chipsetOf(b.model), b.vendor, e);
    if (s > best) { best = s; bestIdx = [i]; } else if (s === best) bestIdx.push(i);
  });
  if (best >= 0.55 && bestIdx.length === 1) bestForPlist.set(e.k, { idx: bestIdx[0], score: best });
}
for (const b of boards) b.plists = [];
for (const [file, { idx, score: sc }] of bestForPlist) boards[idx].plists.push({ file, score: sc });

// ---------- 逐板建议 ----------
const plan = [];
for (const b of boards) {
  const conf = b.node.Conf || {};
  const sug = {};
  const files = b.plists.sort((x, y) => y.score - x.score).map(x => x.file);
  const fileScores = b.plists.sort((x, y) => y.score - x.score).map(x => ({ file: x.file, score: Math.round(x.score * 1000) / 1000 }));
  const recs = files.map(f => ev[f]).filter(e => e && !e.error);
  if (recs.length) {
    // 网卡/WiFi：多份 plist 都有的值才采用
    const tally = arr => {
      const m = new Map();
      for (const v of arr) m.set(v, (m.get(v) || 0) + 1);
      return [...m.entries()].filter(([, n]) => n >= Math.max(1, Math.ceil(recs.length * 0.6))).map(([v]) => v);
    };
    const nets = tally(recs.map(r => plistNet(r.kexts)));
    const wifs = tally(recs.map(r => plistWifi(r.kexts)));
    const layouts = tally(recs.map(r => layoutOf(r)));
    if (nets.length) sug.eth = nets.join('; ');
    if (wifs.length) sug.wifi = wifs.join('; ');
    if (layouts.length) sug.audio_layout_id = layouts.length === 1 ? layouts[0] : null;
    sug._igplat = recs.some(r => Object.values(r.dp || {}).some(p => p['AAPL,ig-platform-id'] !== undefined));
    sug._kexts = [...new Set(recs.flatMap(r => r.kexts))];
    sug._smbios = [...new Set(recs.map(r => r.smbios).filter(Boolean))];
    // 文件名线索
    const ff = files.map(fnFields);
    const agg = key => {
      const m = new Map();
      for (const o of ff) if (o[key]) m.set(o[key], (m.get(o[key]) || 0) + 1);
      return [...m.entries()].sort((a, b) => b[1] - a[1]);
    };
    for (const key of ['cpu', 'igpu', 'dgpu', 'audio', 'eth', 'wifi']) sug['_fn_' + key] = agg(key);
  }
  plan.push({ gen: b.gen, vendor: b.vendor, vcode: b.vcode, model: b.model, chipset: chipsetOf(b.model), conf, plists: files, fileScores, sug });
}
fs.writeFileSync(path.join(base, '_fix_plan.json'), JSON.stringify(plan, null, 1));

const withPl = plan.filter(p => p.plists.length);
console.log('boards', plan.length, 'with plist', withPl.length, 'plists assigned', bestForPlist.size);
console.log('unassigned boards', plan.filter(p => !p.plists.length).length);
