// dxt.js - the little DXT5 / PNG helpers transplant-crosshair.js needs (stdlib only).
const zlib = require('zlib');
const c565 = (v) => [((v >> 11) & 31) * 255 / 31 | 0, ((v >> 5) & 63) * 255 / 63 | 0, (v & 31) * 255 / 31 | 0];
// Decode a w x h DXT5 image to RGBA (used to check the built texture reads back as authored).
function decodeDXT5(buf, w, h) {
  const out = Buffer.alloc(w * h * 4); let o = 0;
  for (let by = 0; by < h / 4; by++) for (let bx = 0; bx < w / 4; bx++, o += 16) {
    const a0 = buf[o], a1 = buf[o + 1], al = [a0, a1];
    if (a0 > a1) { for (let i = 1; i < 7; i++) al.push(((7 - i) * a0 + i * a1) / 7 | 0); } else { for (let i = 1; i < 5; i++) al.push(((5 - i) * a0 + i * a1) / 5 | 0); al.push(0, 255); }
    let ab = 0n; for (let i = 0; i < 6; i++) ab |= BigInt(buf[o + 2 + i]) << BigInt(8 * i);
    const v0 = buf.readUInt16LE(o + 8), v1 = buf.readUInt16LE(o + 10), C0 = c565(v0), C1 = c565(v1), cs = [C0, C1];
    if (v0 > v1) cs.push(C0.map((x, i) => (2 * x + C1[i]) / 3 | 0), C0.map((x, i) => (x + 2 * C1[i]) / 3 | 0)); else cs.push(C0.map((x, i) => (x + C1[i]) / 2 | 0), [0, 0, 0]);
    const ci = buf.readUInt32LE(o + 12);
    for (let p = 0; p < 16; p++) {
      const d = ((by * 4 + (p >> 2)) * w + bx * 4 + (p & 3)) * 4, c = cs[(ci >> (2 * p)) & 3];
      out[d] = c[0]; out[d + 1] = c[1]; out[d + 2] = c[2]; out[d + 3] = al[Number((ab >> BigInt(3 * p)) & 7n)];
    }
  }
  return out;
}
const crc32 = (b) => { let c, crc = 0xffffffff; for (let n = 0; n < b.length; n++) { c = (crc ^ b[n]) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; } return (crc ^ 0xffffffff) >>> 0; };
function png(rgba, w, h) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); }
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]), c = Buffer.alloc(4); c.writeUInt32BE(crc32(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
// Locate mip 0 in a cooked Texture2D export payload: after 'PF_DXT5\0' come FirstMip, NumMips, then per mip
// bCooked i32, flags u32, count i32, size i32, offset i64, data, then width/height/depth.
function locate(uexp) {
  const i = uexp.indexOf(Buffer.from('PF_DXT5\0')); if (i < 0) throw new Error('no PF_DXT5 in texture');
  let p = i + 8; const first = uexp.readInt32LE(p); p += 4; const n = uexp.readInt32LE(p); p += 4; const mips = [];
  for (let m = 0; m < n; m++) {
    const cnt = uexp.readInt32LE(p + 8), sz = uexp.readInt32LE(p + 12); p += 24;
    mips.push({ cnt, sz, dataOff: p }); p += sz;
    mips[m].w = uexp.readInt32LE(p); mips[m].h = uexp.readInt32LE(p + 4); p += 12;
  }
  return { first, n, mips };
}
module.exports = { decodeDXT5, png, locate };
