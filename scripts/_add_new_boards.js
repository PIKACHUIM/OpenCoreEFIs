// 新增板型：把网上采集的真实 config.plist 转成 mbconfs 结构，并登记来源
// 用法: node scripts/_add_new_boards.js [--apply]
const fs = require('fs');
const path = require('path');
const { parsePlist } = require('./_plist');
const base = path.join(__dirname, '..');
const APPLY = process.argv.includes('--apply');

const CONF_BASE = {
  macOS: 'macOS 26 Tahoe',
  cpu: '', igpu: '', dgpu_vendor: '', dgpu_model: '',
  audio_vendor: 'Realtek', audio_model: '', audio_type: 'onboard', audio_layout_id: 0,
  disk_vendor: '', disk_model: '', disk_type: '',
  eth: '', wifi: '', usb_eth: '',
  kb_type: 'USB', input_type: 'mouse', special: [],
};

const ITEMS = [
  {
    src: 'C:/Users/pikachuren/AppData/Local/Temp/newcfg/gb-z790aero.plist',
    repo: 'kilinrax/gigabyte-z790-aero-g-efi',
    gen: 'Intel 13th Gen (Raptor Lake, LGA1700)', vendor: 'Gigabyte', vcode: 'Z790A', model: 'Gigabyte-Z790-AERO-G',
    file: 'Intel-Gigabyte-Z790AEROG-I9-13900K-UHD770-W6600-ALC1220-I225-AX211__gigabyte-z790-aero-g-efi.plist',
    category: 'Intel-13th-RaptorLake',
    conf: { cpu: 'Intel Core i9-13900K', igpu: 'UHD 770', dgpu_vendor: 'AMD', dgpu_model: 'Radeon Pro W6600', audio_model: 'ALC1220', audio_layout_id: 1, eth: 'Intel I225-V (2.5GbE)', wifi: 'Intel AX211' },
  },
  {
    src: 'C:/Users/pikachuren/AppData/Local/Temp/newcfg/asus-b760i.plist',
    repo: 'leolivm/ROG-STRIX-B760-I-RX7900XT-EFI',
    gen: 'Intel 13th Gen (Raptor Lake, LGA1700)', vendor: 'ASUS', vcode: 'B760I', model: 'ASUS-ROG-STRIX-B760-I-GAMING-WIFI',
    file: 'Intel-ASUS-ROGSTRIXB760I-I7-13700K-UHD770-RX7900XT-ALC1220-I226-AX211__ROG-STRIX-B760-I-RX.plist',
    category: 'Intel-13th-RaptorLake',
    conf: { cpu: 'Intel Core i7-13700K', igpu: 'UHD 770', dgpu_vendor: 'AMD', dgpu_model: 'RX 7900 XT', audio_model: 'ALC1220 (S1220A)', audio_layout_id: 7, eth: 'Intel I226-V (2.5GbE)', wifi: 'Intel AX211' },
  },
  {
    src: 'C:/Users/pikachuren/AppData/Local/Temp/newcfg/msi-b760m-bomber.plist',
    repo: 'mingyang2009/b760m-13400f-hackintosh-tahoe',
    gen: 'Intel 13th Gen (Raptor Lake, LGA1700)', vendor: 'MSI', vcode: 'B760M', model: 'MSI-B760M-BOMBER-DDR4',
    file: 'Intel-MSI-B760MBOMBER-I5-13400F-RX6650XT-ALC897-RTL8125__b760m-13400f-hackin.plist',
    category: 'Intel-13th-RaptorLake',
    conf: { cpu: 'Intel Core i5-13400F', igpu: '', dgpu_vendor: 'AMD', dgpu_model: 'RX 6650 XT', audio_model: 'ALC897', audio_layout_id: 11, eth: 'Realtek RTL8125 (2.5GbE)', wifi: '' },
  },
  {
    src: 'C:/Users/pikachuren/AppData/Local/Temp/newcfg/gb-b650m-d3hp.plist',
    repo: 'akirakani-kei/7950X-6650XT-B650M-Hackintosh',
    gen: 'AMD Zen4 (Ryzen 7000, AM5)', vendor: 'Gigabyte', vcode: 'B650M', model: 'Gigabyte-B650M-D3HP',
    file: 'AMD-Gigabyte-B650MD3HP-R9-7950X-RX6650XT-ALC897-RTL8125__7950X-6650XT-B650M-Ha.plist',
    category: 'AMD-Zen4-Ryzen7000',
    conf: { cpu: 'AMD Ryzen 9 7950X', igpu: '', dgpu_vendor: 'AMD', dgpu_model: 'RX 6650 XT', audio_model: 'ALC897', audio_layout_id: 1, eth: 'Realtek RTL8125 (2.5GbE)', wifi: '' },
  },
  {
    src: 'C:/Users/pikachuren/AppData/Local/Temp/newcfg/asrock-b650m-riptide.plist',
    repo: 'dippyshere/ASRock-B650M-AM5-OC-EFI',
    gen: 'AMD Zen4 (Ryzen 7000, AM5)', vendor: 'ASRock', vcode: 'B650M', model: 'ASRock-B650M-PG-Riptide',
    file: 'AMD-ASRock-B650MPGRIPTIDE-R5-7600X-WX7100-ALC897-RTL8125-AX210__ASRock-B650M-AM5-OC-E.plist',
    category: 'AMD-Zen4-Ryzen7000',
    conf: { cpu: 'AMD Ryzen 5 7600X', igpu: '', dgpu_vendor: 'AMD', dgpu_model: 'Radeon Pro WX 7100', audio_model: 'ALC897', audio_layout_id: 11, eth: 'Realtek RTL8125 (2.5GbE)', wifi: 'Intel AX210' },
  },
  {
    src: 'C:/Users/pikachuren/AppData/Local/Temp/newcfg/colorfire-b650m.plist',
    repo: 'KawaiiHachimi/B650M-9900X-7800XT-hackintosh',
    gen: 'AMD Zen5 (Ryzen 9000, AM5)', vendor: 'Colorful', vcode: 'B650M', model: 'COLORFIRE-B650M',
    file: 'AMD-Colorful-COLORFIREB650M-R9-9900X-RX7800XT-ALC897-RTL8125-AX200__B650M-9900X-7800XT-.plist',
    category: 'AMD-Zen5-Ryzen9000',
    conf: { cpu: 'AMD Ryzen 9 9900X', igpu: '', dgpu_vendor: 'AMD', dgpu_model: 'RX 7800 XT', audio_model: 'ALC897', audio_layout_id: 1, eth: 'Realtek RTL8125 (2.5GbE)', wifi: 'Intel AX200' },
  },
];

const hexify = v => (typeof v === 'string' && v.startsWith('hex:') ? v.slice(4) : v);
const toLayout = v => {
  if (typeof v === 'number') return v;
  if (typeof v === 'string' && v.startsWith('hex:')) {
    const h = v.slice(4);
    if (h.length >= 8) return parseInt(h.slice(6, 8) + h.slice(4, 6) + h.slice(2, 4) + h.slice(0, 2), 16);
  }
  return 0;
};

function convert(plist) {
  const p = parsePlist(fs.readFileSync(plist, 'utf8'));
  const acpi = ((p.ACPI || {}).Add || []).filter(x => x.Enabled !== false).map(x => x.Path);
  const dpAdd = {};
  for (const [dev, props] of Object.entries(((p.DeviceProperties || {}).Add) || {})) {
    const o = {};
    for (const [k, v] of Object.entries(props)) o[k] = hexify(v);
    if (Object.keys(o).length) dpAdd[dev] = o;
  }
  const kexts = ((p.Kernel || {}).Add || []).filter(x => x.Enabled !== false).map(x => x.BundlePath);
  const patches = ((p.Kernel || {}).Patch || []).filter(x => x.Enabled !== false);
  const misc = p.Misc || {};
  const nvramAdd = (p.NVRAM || {}).Add || {};
  const keep = ['4D1EDE05-38C7-4A6A-9CC6-4BCCA8B38C14', '4D1FDA02-38C7-4A6A-9CC6-4BCCA8B30102', '7C436110-AB2A-4BBB-A880-FE41995C9F82'];
  const nvram = {};
  for (const k of keep) if (nvramAdd[k]) nvram[k] = nvramAdd[k];
  const pi = p.PlatformInfo || {};
  const g = (pi.Generic || {});
  const out = {
    ACPI: { Add: acpi },
    Booter: { Quirks: (p.Booter || {}).Quirks || {} },
    DP: { Add: dpAdd },
    Kernel: { Add: kexts, Patch: patches },
    Misc: {
      Boot: { HibernateMode: (misc.Boot || {}).HibernateMode || 'None' },
      Security: {
        AllowSetDefault: (misc.Security || {}).AllowSetDefault,
        DmgLoading: (misc.Security || {}).DmgLoading,
        ExposeSensitiveData: (misc.Security || {}).ExposeSensitiveData,
        HaltLevel: (misc.Security || {}).HaltLevel,
        SecureBootModel: (misc.Security || {}).SecureBootModel,
      },
    },
    NVRAM: nvram,
    PI: {
      Automatic: pi.Automatic !== false,
      UpdateSMBIOSMode: pi.UpdateSMBIOSMode || 'Custom',
      Generic: {
        AdviseFeatures: g.AdviseFeatures,
        MaxBIOSVersion: g.MaxBIOSVersion,
        ProcessorType: g.ProcessorType,
        SpoofVendor: g.SpoofVendor,
        SystemMemoryStatus: g.SystemMemoryStatus,
        SystemProductName: g.SystemProductName,
      },
      UpdateDataHub: pi.UpdateDataHub !== false,
      UpdateNVRAM: pi.UpdateNVRAM !== false,
      UpdateSMBIOS: pi.UpdateSMBIOS !== false,
      UseRawUuidEncoding: !!pi.UseRawUuidEncoding,
      CustomMemory: !!pi.CustomMemory,
    },
    UEFI: { Quirks: (p.UEFI || {}).Quirks || {} },
  };
  // 递归去掉 hex: 前缀（Kernel Patch 的 Find/Replace 也用十六进制字符串）
  const stripHex = o => {
    if (typeof o === 'string') return o.startsWith('hex:') ? o.slice(4) : o;
    if (Array.isArray(o)) return o.map(stripHex);
    if (o && typeof o === 'object') { const r = {}; for (const k of Object.keys(o)) r[k] = stripHex(o[k]); return r; }
    return o;
  };
  const cleaned = stripHex(out);
  Object.keys(out).forEach(k => delete out[k]);
  Object.assign(out, cleaned);
  // 隐私字段确认未带入
  const raw = JSON.stringify(out);
  for (const bad of ['MLB', 'SystemSerialNumber', 'SystemUUID', 'ROM']) {
    if (raw.includes('"' + bad + '"')) throw new Error('privacy field leaked: ' + bad);
  }
  // SMBIOS 缺失则拒绝
  if (!out.PI.Generic.SystemProductName) throw new Error('missing SMBIOS SystemProductName');
  // layout-id 取 DP，缺省用 boot-args 的 alcid
  let layout = 0;
  for (const dev of Object.keys(dpAdd)) if (dpAdd[dev]['layout-id'] !== undefined) layout = toLayout(dpAdd[dev]['layout-id']);
  if (!layout) {
    const args = (nvram['7C436110-AB2A-4BBB-A880-FE41995C9F82'] || {})['boot-args'] || '';
    const m = String(args).match(/alcid=(\d+)/);
    if (m) layout = parseInt(m[1], 10);
  }
  return { out, layout };
}

const mbFile = path.join(base, 'mbconfs.json');
const data = JSON.parse(fs.readFileSync(mbFile, 'utf8'));
const efidataFile = path.join(base, 'efidata.json');
const efidata = JSON.parse(fs.readFileSync(efidataFile, 'utf8'));

const report = [];
for (const it of ITEMS) {
  // 已存在则跳过
  if (data[it.gen]?.[it.vendor]?.[it.vcode]?.[it.model]) { report.push([it.model, 'SKIP exists']); continue; }
  const archived = path.join(base, 'efidata', it.category, it.file);
  const src = fs.existsSync(archived) ? archived : it.src;
  const { out, layout } = convert(src);
  const conf = Object.assign({}, CONF_BASE, it.conf);
  conf.audio_layout_id = it.conf.audio_layout_id || layout;
  out.Conf = conf;
  report.push([it.model, `ok layout=${conf.audio_layout_id} smbios=${out.PI.Generic.SystemProductName} acpi=${out.ACPI.Add.length} kexts=${out.Kernel.Add.length}`]);
  if (!APPLY) continue;
  // 1) efidata 原件
  const catDir = path.join(base, 'efidata', it.category);
  fs.mkdirSync(catDir, { recursive: true });
  if (!fs.existsSync(path.join(catDir, it.file))) fs.copyFileSync(it.src, path.join(catDir, it.file));
  const [plat, ...rest] = it.category.split('-');
  const sub = rest.join('-');
  efidata[plat] = efidata[plat] || {};
  efidata[plat][sub] = efidata[plat][sub] || {};
  efidata[plat][sub][it.file] = { name: it.file, category: it.category, type: 'github', addr: it.repo };
  // 2) mbconfs 条目
  if (!data[it.gen]) data[it.gen] = {};
  if (!data[it.gen][it.vendor]) data[it.gen][it.vendor] = {};
  if (!data[it.gen][it.vendor][it.vcode]) data[it.gen][it.vendor][it.vcode] = {};
  data[it.gen][it.vendor][it.vcode][it.model] = out;
}

for (const [m, s] of report) console.log(m.padEnd(42), s);

if (APPLY) {
  // Zen5 分组放到 Zen4 之后
  const keys = Object.keys(data);
  const zi = keys.indexOf('AMD Zen5 (Ryzen 9000, AM5)');
  const z4 = keys.indexOf('AMD Zen4 (Ryzen 7000, AM5)');
  if (zi > -1 && z4 > -1 && zi !== z4 + 1) {
    const reordered = {};
    for (const k of keys) {
      if (k === 'AMD Zen5 (Ryzen 9000, AM5)') continue;
      reordered[k] = data[k];
      if (k === 'AMD Zen4 (Ryzen 7000, AM5)') reordered['AMD Zen5 (Ryzen 9000, AM5)'] = data['AMD Zen5 (Ryzen 9000, AM5)'];
    }
    for (const k of Object.keys(data)) delete data[k];
    Object.assign(data, reordered);
  }
  fs.writeFileSync(mbFile, JSON.stringify(data, null, 2));
  fs.writeFileSync(efidataFile, JSON.stringify(efidata, null, 2));
  let total = 0;
  for (const g of Object.keys(data)) for (const v of Object.keys(data[g])) for (const c of Object.keys(data[g][v])) total += Object.keys(data[g][v][c]).length;
  console.log('APPLIED total boards', total);
} else {
  console.log('DRY-RUN');
}
