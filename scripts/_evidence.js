// 审计用：解析 efidata 真实 plist，抽取可用于核对 Conf 的证据
const fs = require('fs');
const path = require('path');

const { parsePlist } = require('./_plist');

const base = __dirname + '/..';
const cacheFile = path.join(base, '_plist_evidence.json');

function extract(file) {
  const p = parsePlist(fs.readFileSync(file, 'utf8'));
  const kexts = (((p.Kernel || {}).Add) || []).filter(k => k.Enabled !== false).map(k => (k.BundlePath || '').replace(/\.kext$/, ''));
  const acpi = (((p.ACPI || {}).Add) || []).filter(k => k.Enabled !== false).map(k => k.Path || '');
  const dp = {};
  const dpAdd = ((p.DeviceProperties || {}).Add) || {};
  for (const dev of Object.keys(dpAdd)) {
    const props = dpAdd[dev] || {};
    dp[dev] = props;
  }
  const smbios = (((p.PlatformInfo || {}).Generic) || {}).SystemProductName || '';
  const bootArgs = (((p.NVRAM || {}).Add) || {})['7C436110-AB2A-4BBB-A880-FE41995C9F82'] || {};
  return { kexts, acpi, dp, smbios, bootArgs: bootArgs['boot-args'] || '' };
}

const out = {};
const dirs = fs.readdirSync(path.join(base, 'efidata')).filter(d => fs.statSync(path.join(base, 'efidata', d)).isDirectory());
for (const d of dirs) {
  for (const f of fs.readdirSync(path.join(base, 'efidata', d))) {
    if (!f.endsWith('.plist')) continue;
    try {
      out[f] = Object.assign({ category: d }, extract(path.join(base, 'efidata', d, f)));
    } catch (e) {
      out[f] = { category: d, error: e.message };
    }
  }
}
fs.writeFileSync(cacheFile, JSON.stringify(out));
const errs = Object.entries(out).filter(([, v]) => v.error);
console.log('parsed', Object.keys(out).length, 'errors', errs.length, errs.slice(0, 3));
