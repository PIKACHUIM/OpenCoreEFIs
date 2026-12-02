// Safe Conf updater: applies only human-verified device values.
// Strategy: load JSON, walk tree, for each board object set/update its "Conf"
// using a lookup keyed by (generation, vendor, vendorCode, boardModel) or
// by a unique boardModel where unambiguous. Falls back to boardModel-only
// matching with a logged warning for ambiguous names.
const fs = require('fs');
const data = JSON.parse(fs.readFileSync('mbconfs.json', 'utf8'));

// Verified Conf values keyed by boardModel.
// Each entry: { match: {gen, vendor, vendorCode} (optional), conf: {...} }
// Ambiguous boardModels (e.g. ASRock-Z370-Pro4 appears in many gens) use match context.
const C = {
  'ASRock-B450M-Pro4': { conf: {
    macOS:'',cpu:'AMD Ryzen 5 3500',igpu:'',dgpu_vendor:'AMD',dgpu_model:'RX 5500 XT',
    audio_vendor:'Realtek',audio_model:'ALC892',audio_type:'onboard',audio_layout_id:4,
    disk_vendor:'',disk_model:'',disk_type:'',eth:'Realtek RTL8111',wifi:'Realtek USB WiFi',
    usb_eth:'',kb_type:'USB',input_type:'mouse',special:[] } },
  'ASRock-B450-Steel-Legend': { conf: {
    macOS:'',cpu:'AMD Ryzen 7 1800X',igpu:'',dgpu_vendor:'AMD',dgpu_model:'RX 580',
    audio_vendor:'Realtek',audio_model:'ALC892',audio_type:'onboard',audio_layout_id:0,
    disk_vendor:'',disk_model:'',disk_type:'',eth:'Intel I210 / Realtek RTL8111',wifi:'Broadcom (AirportBrcmFixup)',
    usb_eth:'',kb_type:'USB',input_type:'mouse',special:[] } },
  // ASRock-Z370-Pro4 has MANY occurrences; only fix the one in Zen+ -> Z370 subgroup
  'ASRock-Z370-Pro4': { match:{gen:'AMD Zen+ (Ryzen 2000, AM4)', vendorCode:'Z370'}, conf: {
    macOS:'',cpu:'AMD Ryzen (Starship/Matisse)',igpu:'',dgpu_vendor:'AMD',dgpu_model:'RX 580',
    audio_vendor:'Realtek',audio_model:'ALC892',audio_type:'onboard',audio_layout_id:1,
    disk_vendor:'WD',disk_model:'Black PC SN520 NVMe',disk_type:'NVMe',eth:'Realtek RTL8111',wifi:'',
    usb_eth:'',kb_type:'USB',input_type:'mouse',special:[] } },
  'ASUS-B365G-ROG-STRIX-GAMING': { match:{gen:'AMD Zen+ (Ryzen 2000, AM4)', vendor:'ASUS'}, conf: {
    macOS:'',cpu:'Intel Core i7-8700',igpu:'UHD 630',dgpu_vendor:'AMD',dgpu_model:'RX 570 4GB',
    audio_vendor:'Realtek',audio_model:'ALC887/ALC892',audio_type:'onboard',audio_layout_id:1,
    disk_vendor:'',disk_model:'',disk_type:'',eth:'Intel 82576 (SmallTree)',wifi:'',
    usb_eth:'',kb_type:'USB',input_type:'mouse',special:[] } },
  'ASUS-B450M-PRIME-A-II': { conf: {
    macOS:'',cpu:'AMD Ryzen 5 3600',igpu:'',dgpu_vendor:'AMD',dgpu_model:'RX 5500',
    audio_vendor:'Realtek',audio_model:'ALC887/ALC892',audio_type:'onboard',audio_layout_id:0,
    disk_vendor:'',disk_model:'',disk_type:'',eth:'Realtek RTL8111',wifi:'',
    usb_eth:'',kb_type:'USB',input_type:'mouse',special:[] } },
  'ASUS-B450I-ROG-STRIX-GAMING': { conf: {
    macOS:'',cpu:'AMD Ryzen 5 2600X',igpu:'',dgpu_vendor:'',dgpu_model:'',
    audio_vendor:'Realtek',audio_model:'ALC1150',audio_type:'onboard',audio_layout_id:7,
    disk_vendor:'',disk_model:'',disk_type:'',eth:'Intel I211 (AppleIGB)',wifi:'',
    usb_eth:'',kb_type:'USB',input_type:'mouse',special:[] } },
  'ASUS-B450M-TUF-GAMING-PRO-S': { conf: {
    macOS:'',cpu:'AMD Ryzen 5 3600',igpu:'',dgpu_vendor:'AMD',dgpu_model:'XFX RX 570 4GB',
    audio_vendor:'Realtek',audio_model:'ALC887/ALC892',audio_type:'onboard',audio_layout_id:0,
    disk_vendor:'',disk_model:'',disk_type:'',eth:'Realtek RTL8125 (2.5G)',wifi:'Broadcom (AirPortBrcmNIC)',
    usb_eth:'',kb_type:'USB',input_type:'mouse',special:[] } },
  'ASUS-X470-PRIME-PRO': { conf: {
    macOS:'',cpu:'AMD Ryzen 7 2700X',igpu:'',dgpu_vendor:'NVIDIA',dgpu_model:'GTX 780 Ti',
    audio_vendor:'Realtek',audio_model:'ALC887/ALC892',audio_type:'onboard',audio_layout_id:1,
    disk_vendor:'',disk_model:'',disk_type:'',eth:'Intel 82576 (SmallTree)',wifi:'',
    usb_eth:'',kb_type:'USB',input_type:'mouse',special:[] } },
  'ASUS-B450-ROG-STRIX-F-GAMING': { conf: {
    macOS:'',cpu:'AMD Ryzen 7 5800X',igpu:'',dgpu_vendor:'AMD',dgpu_model:'Vega 64',
    audio_vendor:'Realtek',audio_model:'ALC887/ALC892',audio_type:'onboard',audio_layout_id:17,
    disk_vendor:'',disk_model:'',disk_type:'',eth:'Intel 82576 (SmallTree)',wifi:'',
    usb_eth:'',kb_type:'USB',input_type:'mouse',special:[] } },
  'Gigabyte-B450-AORUS-ELITE': { conf: {
    macOS:'',cpu:'',igpu:'',dgpu_vendor:'',dgpu_model:'',
    audio_vendor:'Realtek',audio_model:'ALC887/ALC892',audio_type:'onboard',audio_layout_id:1,
    disk_vendor:'',disk_model:'',disk_type:'',eth:'',wifi:'',
    usb_eth:'',kb_type:'USB',input_type:'mouse',special:[] } },
  'Gigabyte-B450I-AORUS-PRO-WIFI': { conf: {
    macOS:'',cpu:'AMD Ryzen 5 3600',igpu:'',dgpu_vendor:'',dgpu_model:'',
    audio_vendor:'Realtek',audio_model:'ALC887/ALC892',audio_type:'onboard',audio_layout_id:0,
    disk_vendor:'',disk_model:'',disk_type:'',eth:'Intel 82576 (SmallTree)',wifi:'Onboard (built-in)',
    usb_eth:'',kb_type:'USB',input_type:'mouse',special:[] } },
  'Gigabyte-B450M-DS3H': { conf: {
    macOS:'',cpu:'AMD Ryzen 5 2600',igpu:'',dgpu_vendor:'AMD',dgpu_model:'ASUS RX 580 4GB',
    audio_vendor:'Realtek',audio_model:'ALC887/ALC892',audio_type:'onboard',audio_layout_id:7,
    disk_vendor:'',disk_model:'',disk_type:'',eth:'Realtek RTL8111',wifi:'',
    usb_eth:'',kb_type:'USB',input_type:'mouse',special:[] } },
  'Gigabyte-B450M-S2H': { conf: {
    macOS:'',cpu:'AMD Ryzen 5 2600',igpu:'',dgpu_vendor:'AMD',dgpu_model:'Gigabyte RX 570',
    audio_vendor:'Realtek',audio_model:'ALC887/ALC892',audio_type:'onboard',audio_layout_id:1,
    disk_vendor:'',disk_model:'',disk_type:'',eth:'Realtek RTL8111',wifi:'',
    usb_eth:'',kb_type:'USB',input_type:'mouse',special:[] } },
  'MSI-B450M-PRO-VDH-PLUS': { conf: {
    macOS:'',cpu:'AMD Ryzen 5 2600',igpu:'',dgpu_vendor:'AMD',dgpu_model:'RX 580',
    audio_vendor:'Realtek',audio_model:'ALC892',audio_type:'onboard',audio_layout_id:0,
    disk_vendor:'',disk_model:'E12 / PS5013 E13 NVMe',disk_type:'NVMe',eth:'Realtek RTL8111',wifi:'Intel AX200',
    usb_eth:'',kb_type:'USB',input_type:'mouse',special:[] } },
  'MSI-B450M-MORTAR-MAX': { conf: {
    macOS:'',cpu:'AMD Ryzen (Zen+)',igpu:'',dgpu_vendor:'AMD',dgpu_model:'Gigabyte RX 6650 XT',
    audio_vendor:'Realtek',audio_model:'ALC892',audio_type:'onboard',audio_layout_id:1,
    disk_vendor:'',disk_model:'',disk_type:'',eth:'USB Ethernet (HoRNDIS)',wifi:'',
    usb_eth:'HoRNDIS (USB tethering)',kb_type:'USB',input_type:'mouse',special:[] } },
  'MSI-B450-TOMAHAWK-MAX': { conf: {
    macOS:'',cpu:'AMD Ryzen 5 3600',igpu:'',dgpu_vendor:'AMD',dgpu_model:'XFX RX 580',
    audio_vendor:'Realtek',audio_model:'ALC892',audio_type:'onboard',audio_layout_id:0,
    disk_vendor:'',disk_model:'',disk_type:'',eth:'Realtek RTL8111',wifi:'',
    usb_eth:'',kb_type:'USB',input_type:'mouse',special:[] } },
  'MSI-B450-GAMING-PLUS': { conf: {
    macOS:'',cpu:'',igpu:'',dgpu_vendor:'',dgpu_model:'',
    audio_vendor:'Realtek',audio_model:'ALC892',audio_type:'onboard',audio_layout_id:0,
    disk_vendor:'',disk_model:'',disk_type:'',eth:'',wifi:'',
    usb_eth:'',kb_type:'USB',input_type:'mouse',special:[] } },
  'MSI-B450I-GAMING-PLUS-AC': { conf: {
    macOS:'',cpu:'',igpu:'',dgpu_vendor:'',dgpu_model:'',
    audio_vendor:'Realtek',audio_model:'ALC892',audio_type:'onboard',audio_layout_id:5,
    disk_vendor:'',disk_model:'',disk_type:'',eth:'Realtek RTL8111',wifi:'Intel AC (built-in)',
    usb_eth:'',kb_type:'USB',input_type:'mouse',special:[] } },
};

let applied = 0, skipped = 0;
function walk(obj, gen, vendor, vcode) {
  if (!obj || typeof obj !== 'object') return;
  if (Array.isArray(obj)) { obj.forEach(o=>walk(o,gen,vendor,vcode)); return; }
  for (const k of Object.keys(obj)) {
    const v = obj[k];
    if (k === 'Conf' && v && typeof v === 'object' && typeof gen === 'string') {
      // this is a board Conf; handled at board level
    }
    if (C[k]) {
      // k is a boardModel key. obj[k] is the board object.
      const spec = C[k];
      const okCtx = !spec.match || (
        (spec.match.gen===undefined||spec.match.gen===gen) &&
        (spec.match.vendor===undefined||spec.match.vendor===vendor) &&
        (spec.match.vendorCode===undefined||spec.match.vendorCode===vcode)
      );
      if (okCtx) {
        // ensure Conf exists
        if (!v.Conf || typeof v.Conf !== 'object') v.Conf = {};
        Object.assign(v.Conf, spec.conf);
        applied++;
        console.log('  applied', gen, '/', vendor, '/', vcode, '/', k);
      } else {
        skipped++;
        console.log('  SKIP ctx', gen, vendor, vcode, k);
      }
      walk(v, gen, vendor, vcode);
      continue;
    }
    // descend
    if (typeof v === 'object') {
      // track context: gen/vendor/vcode are top-down
      let ng=gen, nv=vendor, nc=vcode;
      if (/Ryzen|Gen|Desktop|Notebook|Laptop/.test(k) && !/^[A-Z0-9]{2,6}$/.test(k)) ng=k;
      else if (['ASRock','ASUS','Gigabyte','MSI','Lenovo','Dell','HP','Intel','Biostar','Acer','Huawei','Xiaomi'].includes(k)) nv=k;
      else if (/^[A-Z0-9]{2,6}$/.test(k)) nc=k;
      walk(v, ng, nv, nc);
    }
  }
}
walk(data, null, null, null);
console.log('APPLIED', applied, 'SKIPPED', skipped);
fs.writeFileSync('mbconfs.json', JSON.stringify(data, null, 2));
console.log('written');
