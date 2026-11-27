// 结构校对：把主板放到正确的 generation（按芯片组/插槽）和 vendor（按型号前缀）
// 默认 dry-run，--apply 写回
const fs = require('fs');
const path = require('path');
const base = path.join(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(base, 'mbconfs.json'), 'utf8'));
const APPLY = process.argv.includes('--apply');

const SOCKET = {
  'Intel 2nd Gen (Sandy Bridge, LGA1155)': 'LGA1155',
  'Intel 3rd Gen (Ivy Bridge, LGA1155)': 'LGA1155',
  'Intel 4th Gen (Haswell, LGA1150)': 'LGA1150',
  'Intel 5th Gen (Broadwell, LGA1150)': 'LGA1150',
  'Intel 6th Gen (Skylake, LGA1151)': 'LGA1151-1',
  'Intel 7th Gen (Kaby Lake, LGA1151)': 'LGA1151-1',
  'Intel 8th Gen (Coffee Lake, LGA1151)': 'LGA1151-2',
  'Intel 9th Gen (Coffee Lake, LGA1151)': 'LGA1151-2',
  'Intel 8-9th Gen (Coffee Lake, LGA1151)': 'LGA1151-2',
  'Intel 10th Gen (Comet Lake, LGA1200)': 'LGA1200',
  'Intel 11th Gen (Rocket Lake, LGA1200)': 'LGA1200',
  'Intel 12th Gen (Alder Lake, LGA1700)': 'LGA1700',
  'Intel 13th Gen (Raptor Lake, LGA1700)': 'LGA1700',
  'Intel HEDT': 'HEDT',
  'AMD Zen1 (Ryzen 1000, AM4)': 'AM4',
  'AMD Zen+ (Ryzen 2000, AM4)': 'AM4',
  'AMD Zen2 (Ryzen 3000, AM4)': 'AM4',
  'AMD Zen3 (Ryzen 5000, AM4)': 'AM4',
  'AMD Zen4 (Ryzen 7000, AM5)': 'AM5',
};
// 芯片组 → 规范分组（仅用于跨插槽/跨平台纠错）
const CHIPSET_GROUP = {
  H61: 'Intel 2nd Gen (Sandy Bridge, LGA1155)', H67: 'Intel 2nd Gen (Sandy Bridge, LGA1155)',
  P67: 'Intel 2nd Gen (Sandy Bridge, LGA1155)', Z68: 'Intel 2nd Gen (Sandy Bridge, LGA1155)',
  B75: 'Intel 3rd Gen (Ivy Bridge, LGA1155)', Z75: 'Intel 3rd Gen (Ivy Bridge, LGA1155)',
  Z77: 'Intel 3rd Gen (Ivy Bridge, LGA1155)', H77: 'Intel 3rd Gen (Ivy Bridge, LGA1155)',
  H81: 'Intel 4th Gen (Haswell, LGA1150)', B85: 'Intel 4th Gen (Haswell, LGA1150)',
  H87: 'Intel 4th Gen (Haswell, LGA1150)', Z87: 'Intel 4th Gen (Haswell, LGA1150)',
  H97: 'Intel 4th Gen (Haswell, LGA1150)', Z97: 'Intel 4th Gen (Haswell, LGA1150)',
  H110: 'Intel 6th Gen (Skylake, LGA1151)', B150: 'Intel 6th Gen (Skylake, LGA1151)',
  H170: 'Intel 6th Gen (Skylake, LGA1151)', Z170: 'Intel 6th Gen (Skylake, LGA1151)',
  B250: 'Intel 7th Gen (Kaby Lake, LGA1151)', H270: 'Intel 7th Gen (Kaby Lake, LGA1151)',
  Z270: 'Intel 7th Gen (Kaby Lake, LGA1151)',
  H310: 'Intel 8-9th Gen (Coffee Lake, LGA1151)', B360: 'Intel 8-9th Gen (Coffee Lake, LGA1151)',
  H370: 'Intel 8-9th Gen (Coffee Lake, LGA1151)', Z370: 'Intel 8-9th Gen (Coffee Lake, LGA1151)',
  B365: 'Intel 8-9th Gen (Coffee Lake, LGA1151)', Z390: 'Intel 8-9th Gen (Coffee Lake, LGA1151)',
  H410: 'Intel 10th Gen (Comet Lake, LGA1200)', B460: 'Intel 10th Gen (Comet Lake, LGA1200)',
  H470: 'Intel 10th Gen (Comet Lake, LGA1200)', Z490: 'Intel 10th Gen (Comet Lake, LGA1200)',
  W480: 'Intel 10th Gen (Comet Lake, LGA1200)',
  H510: 'Intel 11th Gen (Rocket Lake, LGA1200)', B560: 'Intel 11th Gen (Rocket Lake, LGA1200)',
  H570: 'Intel 11th Gen (Rocket Lake, LGA1200)', Z590: 'Intel 11th Gen (Rocket Lake, LGA1200)',
  H610: 'Intel 12th Gen (Alder Lake, LGA1700)', B660: 'Intel 12th Gen (Alder Lake, LGA1700)',
  H670: 'Intel 12th Gen (Alder Lake, LGA1700)', Z690: 'Intel 12th Gen (Alder Lake, LGA1700)',
  B760: 'Intel 13th Gen (Raptor Lake, LGA1700)', H770: 'Intel 13th Gen (Raptor Lake, LGA1700)',
  Z790: 'Intel 13th Gen (Raptor Lake, LGA1700)',
  X99: 'Intel HEDT', X299: 'Intel HEDT',
  A320: 'AMD Zen1 (Ryzen 1000, AM4)', B350: 'AMD Zen1 (Ryzen 1000, AM4)', X370: 'AMD Zen1 (Ryzen 1000, AM4)',
  B450: 'AMD Zen+ (Ryzen 2000, AM4)', X470: 'AMD Zen+ (Ryzen 2000, AM4)',
  A520: 'AMD Zen2 (Ryzen 3000, AM4)', B550: 'AMD Zen2 (Ryzen 3000, AM4)', X570: 'AMD Zen2 (Ryzen 3000, AM4)',
  A620: 'AMD Zen4 (Ryzen 7000, AM5)', B650: 'AMD Zen4 (Ryzen 7000, AM5)', X670: 'AMD Zen4 (Ryzen 7000, AM5)',
};
const VENDORS = ['ASRock', 'ASUS', 'Gigabyte', 'MSI', 'Biostar', 'Colorful', 'MAXSUN', 'ONDA', 'Galaxy', 'ShenQi', 'Jingye', 'HuaNan', 'Huawei', 'Lenovo', 'Dell', 'HP', 'Acer', 'Honor'];
const LAPTOP_RE = /VivoBook|ThinkPad|Thinkpad|Magicbook|MateBook|MateStation|Swift|Legion|Yoga|IdeaPad|R9000|E14|X390|T14|T480|X1|Notebook|Laptop|8250U|Q737|M428|X15|E570|14S|E460|T440|T430|L440|Elitebook|ProBook|Book/i;

function chipsetOf(model) {
  const m = model.match(/(?:^|[-_ ])([ABHXZQ])(\d{2,3})([A-Z]{0,3})(?:[-_ /]|$)/i);
  return m ? (m[1] + m[2]).toUpperCase() : '';
}

const boards = [];
for (const gen of Object.keys(data)) for (const vendor of Object.keys(data[gen])) for (const vcode of Object.keys(data[gen][vendor])) for (const model of Object.keys(data[gen][vendor][vcode])) {
  boards.push({ gen, vendor, vcode, model, node: data[gen][vendor][vcode][model] });
}
const keyOf = b => `${b.gen}|${b.vendor}|${b.vcode}|${b.model}`;
const existing = new Set(boards.map(keyOf));

const moves = [];
const skipped = [];
for (const b of boards) {
  if (LAPTOP_RE.test(b.model)) { skipped.push({ ...b, reason: 'laptop' }); continue; }
  if (/^Intel \(/.test(b.gen)) { skipped.push({ ...b, reason: 'vendor-group' }); continue; }
  const cs = chipsetOf(b.model);
  const tgtGen = cs && CHIPSET_GROUP[cs] ? CHIPSET_GROUP[cs] : null;
  const curSocket = SOCKET[b.gen];
  const tgtSocket = tgtGen ? SOCKET[tgtGen] : null;
  let gen = b.gen;
  if (tgtGen && tgtSocket && curSocket && tgtSocket !== curSocket) gen = tgtGen;
  // vendor 前缀纠正
  let vendor = b.vendor;
  const pre = VENDORS.find(v => b.model.toLowerCase().startsWith(v.toLowerCase() + '-'));
  if (pre && pre.toLowerCase() !== b.vendor.toLowerCase()) vendor = pre;
  if (gen !== b.gen || vendor !== b.vendor) moves.push({ ...b, targetGen: gen, targetVendor: vendor, chipset: cs });
}

// 目标位置已有同名板 → 放弃移动（不删数据）
const existing2 = new Set(boards.map(keyOf));
const skippedCollision = [];
const finalMoves = [];
for (const m of moves) {
  const k = `${m.targetGen}|${m.targetVendor}|${m.vcode}|${m.model}`;
  if (existing2.has(k)) { skippedCollision.push(m); continue; }
  existing2.add(k);          // 同一批次内多个源指向同一目标时，只保留第一个
  finalMoves.push(m);
}
moves.length = 0;
moves.push(...finalMoves);

console.log('boards', boards.length, 'moves', moves.length);
const byMove = {};
for (const m of moves) { const k = `${m.gen} -> ${m.targetGen} | ${m.vendor} -> ${m.targetVendor}`; byMove[k] = (byMove[k] || 0) + 1; }
console.log(byMove);

// 冲突：目标位置已有同名板（已放弃）
console.log('collisions skipped', skippedCollision.length);
for (const c of skippedCollision) console.log('  ', c.gen, c.vendor, c.model, '=>', c.targetGen, c.targetVendor);

if (APPLY) {
  // 1) 删除源
  const payload = new Map();
  for (const m of moves) {
    payload.set(`${m.targetGen}|${m.targetVendor}|${m.vcode}|${m.model}`, m.node);
    delete data[m.gen][m.vendor][m.vcode][m.model];
  }
  // 2) 清理空容器
  for (const gen of Object.keys(data)) {
    for (const vendor of Object.keys(data[gen])) {
      for (const vcode of Object.keys(data[gen][vendor])) {
        if (!Object.keys(data[gen][vendor][vcode]).length) delete data[gen][vendor][vcode];
      }
      if (!Object.keys(data[gen][vendor]).length) delete data[gen][vendor];
    }
    if (!Object.keys(data[gen]).length) delete data[gen];
  }
  // 3) 写入目标（冲突则保留已有条目，不覆盖）
  let added = 0, dropped = 0;
  for (const [k, node] of payload) {
    const [gen, vendor, vcode, model] = k.split('|');
    if (data[gen] && data[gen][vendor] && data[gen][vendor][vcode] && data[gen][vendor][vcode][model]) { dropped++; continue; }
    if (!data[gen]) data[gen] = {};
    if (!data[gen][vendor]) data[gen][vendor] = {};
    if (!data[gen][vendor][vcode]) data[gen][vendor][vcode] = {};
    data[gen][vendor][vcode][model] = node;
    added++;
  }
  fs.writeFileSync(path.join(base, 'mbconfs.json'), JSON.stringify(data, null, 2));
  let total = 0;
  for (const g of Object.keys(data)) for (const v of Object.keys(data[g])) for (const c of Object.keys(data[g][v])) total += Object.keys(data[g][v][c]).length;
  fs.writeFileSync(path.join(base, '_structure_moves.json'), JSON.stringify(moves.map(m => ({ from: `${m.gen}/${m.vendor}/${m.vcode}/${m.model}`, to: `${m.targetGen}/${m.targetVendor}/${m.vcode}/${m.model}` })), null, 1));
  console.log('APPLIED added', added, 'dropped(conflict)', dropped, 'total boards', total);
  if (total !== boards.length) throw new Error('board count changed: ' + boards.length + ' -> ' + total);
} else {
  console.log('DRY-RUN');
  for (const m of moves) console.log('  ', m.gen, '|', m.vendor, '|', m.model, '=>', m.targetGen, '|', m.targetVendor);
}
