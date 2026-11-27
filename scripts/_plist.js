// 极简 XML plist 解析器（只读，够用）
function parsePlist(s) {
  let i = 0;
  const ws = () => { while (i < s.length && /\s/.test(s[i])) i++; };
  const skipMisc = () => {
    for (;;) {
      ws();
      if (s.startsWith('<?', i)) { i = s.indexOf('?>', i) + 2; continue; }
      if (s.startsWith('<!--', i)) { i = s.indexOf('-->', i) + 3; continue; }
      if (s.startsWith('<!DOCTYPE', i)) { i = s.indexOf('>', i) + 1; continue; }
      break;
    }
  };
  const readTagName = () => {
    skipMisc();
    if (s[i] !== '<') throw new Error('tag expected @' + i);
    const e = s.indexOf('>', i);
    const raw = s.slice(i + 1, e);
    i = e + 1;
    return raw;
  };
  const readTextUntil = (close) => {
    const e = s.indexOf(close, i);
    if (e < 0) throw new Error('close tag missing: ' + close);
    const t = s.slice(i, e);
    i = e + close.length;
    return t;
  };
  function value() {
    const raw = readTagName();
    if (raw.endsWith('/')) return raw.startsWith('true') ? true : raw.startsWith('false') ? false : null;
    const name = raw.split(/\s/)[0];
    if (name === 'dict') {
      const o = {};
      for (;;) {
        skipMisc();
        if (s.startsWith('</dict>', i)) { i += 7; return o; }
        const kt = readTagName();
        if (kt !== 'key') throw new Error('key expected, got ' + kt);
        const k = readTextUntil('</key>');
        o[k.trim()] = value();
      }
    }
    if (name === 'array') {
      const a = [];
      for (;;) {
        skipMisc();
        if (s.startsWith('</array>', i)) { i += 8; return a; }
        a.push(value());
      }
    }
    if (name === 'true') { skipMisc(); i = s.indexOf('</true>', i) + 7; return true; }
    if (name === 'false') { skipMisc(); i = s.indexOf('</false>', i) + 8; return false; }
    if (name === 'string') return readTextUntil('</string>');
    if (name === 'integer') return parseInt(readTextUntil('</integer>'), 10);
    if (name === 'real') return parseFloat(readTextUntil('</real>'));
    if (name === 'data') return 'hex:' + Buffer.from(readTextUntil('</data>').replace(/\s+/g, ''), 'base64').toString('hex');
    if (name === 'date') return readTextUntil('</date>');
    throw new Error('unknown tag ' + name);
  }
  skipMisc();
  const root = readTagName().split(/\s/)[0];
  if (root !== 'plist') throw new Error('plist expected, got ' + root);
  return value();
}

module.exports = { parsePlist };
