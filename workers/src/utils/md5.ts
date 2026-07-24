/**
 * MD5 哈希工具 — subtle.digest('MD5') 优先，纯 JS 兜底
 */
export async function md5Hash(data: Uint8Array | ArrayBuffer): Promise<string> {
  const input = data instanceof ArrayBuffer ? new Uint8Array(data) : data;
  try {
    const hashBuffer = await crypto.subtle.digest("MD5", input);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  } catch {
    return md5HashPure(input);
  }
}

/** 纯 JS MD5 实现（兜底） */
function md5HashPure(input: Uint8Array): string {
  function md5cycle(x: number[], k: number[]) {
    let a = x[0], b = x[1], c = x[2], d = x[3];

    const ff = (a: number, b: number, c: number, d: number, x: number, s: number, t: number) => {
      const n = a + ((b & c) | (~b & d)) + x + t;
      return ((n << s) | (n >>> (32 - s))) + b;
    };
    const gg = (a: number, b: number, c: number, d: number, x: number, s: number, t: number) => {
      const n = a + ((b & d) | (c & ~d)) + x + t;
      return ((n << s) | (n >>> (32 - s))) + b;
    };
    const hh = (a: number, b: number, c: number, d: number, x: number, s: number, t: number) => {
      const n = a + (b ^ c ^ d) + x + t;
      return ((n << s) | (n >>> (32 - s))) + b;
    };
    const ii = (a: number, b: number, c: number, d: number, x: number, s: number, t: number) => {
      const n = a + (c ^ (b | ~d)) + x + t;
      return ((n << s) | (n >>> (32 - s))) + b;
    };

    const s11 = 7, s12 = 12, s13 = 17, s14 = 22;
    const s21 = 5, s22 = 9, s23 = 14, s24 = 20;
    const s31 = 4, s32 = 11, s33 = 16, s34 = 23;
    const s41 = 6, s42 = 10, s43 = 15, s44 = 21;

    a = ff(a, b, c, d, k[0], s11, 0xd76aa478);
    d = ff(d, a, b, c, k[1], s12, 0xe8c7b756);
    c = ff(c, d, a, b, k[2], s13, 0x242070db);
    b = ff(b, c, d, a, k[3], s14, 0xc1bdceee);
    a = ff(a, b, c, d, k[4], s11, 0xf57c0faf);
    d = ff(d, a, b, c, k[5], s12, 0x4787c62a);
    c = ff(c, d, a, b, k[6], s13, 0xa8304613);
    b = ff(b, c, d, a, k[7], s14, 0xfd469501);
    a = ff(a, b, c, d, k[8], s11, 0x698098d8);
    d = ff(d, a, b, c, k[9], s12, 0x8b44f7af);
    c = ff(c, d, a, b, k[10], s13, 0xffff5bb1);
    b = ff(b, c, d, a, k[11], s14, 0x895cd7be);
    a = ff(a, b, c, d, k[12], s11, 0x6b901122);
    d = ff(d, a, b, c, k[13], s12, 0xfd987193);
    c = ff(c, d, a, b, k[14], s13, 0xa679438e);
    b = ff(b, c, d, a, k[15], s14, 0x49b40821);

    a = gg(a, b, c, d, k[1], s21, 0xf61e2562);
    d = gg(d, a, b, c, k[6], s22, 0xc040b340);
    c = gg(c, d, a, b, k[11], s23, 0x265e5a51);
    b = gg(b, c, d, a, k[0], s24, 0xe9b6c7aa);
    a = gg(a, b, c, d, k[5], s21, 0xd62f105d);
    d = gg(d, a, b, c, k[10], s22, 0x02441453);
    c = gg(c, d, a, b, k[15], s23, 0xd8a1e681);
    b = gg(b, c, d, a, k[4], s24, 0xe7d3fbc8);
    a = gg(a, b, c, d, k[9], s21, 0x21e1cde6);
    d = gg(d, a, b, c, k[14], s22, 0xc33707d6);
    c = gg(c, d, a, b, k[3], s23, 0xf4d50d87);
    b = gg(b, c, d, a, k[8], s24, 0x455a14ed);
    a = gg(a, b, c, d, k[13], s21, 0xa9e3e905);
    d = gg(d, a, b, c, k[2], s22, 0xfcefa3f8);
    c = gg(c, d, a, b, k[7], s23, 0x676f02d9);
    b = gg(b, c, d, a, k[12], s24, 0x8d2a4c8a);

    a = hh(a, b, c, d, k[5], s31, 0xfffa3942);
    d = hh(d, a, b, c, k[8], s32, 0x8771f681);
    c = hh(c, d, a, b, k[11], s33, 0x6d9d6122);
    b = hh(b, c, d, a, k[14], s34, 0xfde5380c);
    a = hh(a, b, c, d, k[1], s31, 0xa4beea44);
    d = hh(d, a, b, c, k[4], s32, 0x4bdecfa9);
    c = hh(c, d, a, b, k[7], s33, 0xf6bb4b60);
    b = hh(b, c, d, a, k[10], s34, 0xbebfbc70);
    a = hh(a, b, c, d, k[13], s31, 0x289b7ec6);
    d = hh(d, a, b, c, k[0], s32, 0xeaa127fa);
    c = hh(c, d, a, b, k[3], s33, 0xd4ef3085);
    b = hh(b, c, d, a, k[6], s34, 0x04881d05);
    a = hh(a, b, c, d, k[9], s31, 0xd9d4d039);
    d = hh(d, a, b, c, k[12], s32, 0xe6db99e5);
    c = hh(c, d, a, b, k[15], s33, 0x1fa27cf8);
    b = hh(b, c, d, a, k[2], s34, 0xc4ac5665);

    a = ii(a, b, c, d, k[0], s41, 0xf4292244);
    d = ii(d, a, b, c, k[7], s42, 0x432aff97);
    c = ii(c, d, a, b, k[14], s43, 0xab9423a7);
    b = ii(b, c, d, a, k[5], s44, 0xfc93a039);
    a = ii(a, b, c, d, k[12], s41, 0x655b59c3);
    d = ii(d, a, b, c, k[3], s42, 0x8f0ccc92);
    c = ii(c, d, a, b, k[10], s43, 0xffeff47d);
    b = ii(b, c, d, a, k[1], s44, 0x85845dd1);
    a = ii(a, b, c, d, k[8], s41, 0x6fa87e4f);
    d = ii(d, a, b, c, k[15], s42, 0xfe2ce6e0);
    c = ii(c, d, a, b, k[6], s43, 0xa3014314);
    b = ii(b, c, d, a, k[13], s44, 0x4e0811a1);
    a = ii(a, b, c, d, k[4], s41, 0xf7537e82);
    d = ii(d, a, b, c, k[11], s42, 0xbd3af235);
    c = ii(c, d, a, b, k[2], s43, 0x2ad7d2bb);
    b = ii(b, c, d, a, k[9], s44, 0xeb86d391);

    x[0] = (x[0] + a) >>> 0;
    x[1] = (x[1] + b) >>> 0;
    x[2] = (x[2] + c) >>> 0;
    x[3] = (x[3] + d) >>> 0;
  }

  const msgLen = input.length;
  const paddedLen = (((msgLen + 8) >>> 6) + 1) * 16;
  const padded = new Array<number>(paddedLen);
  for (let i = 0; i < paddedLen; i++) {
    padded[i] = 0;
    if (i < msgLen) padded[i] = input[i];
  }
  padded[msgLen] = 0x80;
  const bits = msgLen * 8;
  padded[paddedLen - 2] = bits & 0xff;
  padded[paddedLen - 1] = (bits >>> 8) & 0xff;

  const state = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476];
  for (let i = 0; i < paddedLen; i += 16) {
    const block: number[] = [];
    for (let j = 0; j < 16; j++) {
      block[j] =
        (padded[i + j * 4 + 3] << 24) |
        (padded[i + j * 4 + 2] << 16) |
        (padded[i + j * 4 + 1] << 8) |
        padded[i + j * 4];
    }
    md5cycle(state, block);
  }

  const toHex = (n: number) => ("0000000" + (n >>> 0).toString(16)).slice(-8);
  return toHex(state[0]) + toHex(state[1]) + toHex(state[2]) + toHex(state[3]);
}
