const fs = require('fs');
const lines = fs.readFileSync('mbconfs.json', 'utf8').split('\n');
let bal = 0, inStr = false, esc = false;
let prev = 0;
for (let i = 0; i < lines.length; i++) {
  const s = lines[i];
  for (let j = 0; j < s.length; j++) {
    const c = s[j];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; }
    else { if (c === '"') inStr = true; else if (c === '{') bal++; else if (c === '}') bal--; }
  }
  const t = s.trim();
  if (bal < 0) console.log('NEG', i + 1, JSON.stringify(t).slice(0, 50));
  if (Math.abs(bal - prev) > 1 && !/^"/.test(t) && i > 5 && bal >= 0) {
    console.log('WARP', i + 1, prev, '->', bal, JSON.stringify(t).slice(0, 50));
  }
  prev = bal;
}
console.log('final', bal);
