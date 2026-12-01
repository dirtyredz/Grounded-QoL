// icon-art.js - the door post's own 128x128 DXT5 icon: the right jamb of the stock Door Frame icon, cropped and scaled
// 1.25x into a new image (plain tan stem pole, transparent background), encoded with an 8-mip chain (stdlib only).
const zlib = require('zlib');

const W = 128;
const MIP_SIZES = [16384, 4096, 1024, 256, 64, 16, 16, 16]; // 128,64,32,16,8,4,4,4 square DXT5 blocks
const c565 = (v) => [((v >> 11) & 31) * 255 / 31, ((v >> 5) & 63) * 255 / 63, (v & 31) * 255 / 31];
const p565 = (r, g, b) => (((r * 31 + 127) / 255) | 0) << 11 | (((g * 63 + 127) / 255) | 0) << 5 | (((b * 31 + 127) / 255) | 0);

function decodeDxt5(buf, w, h) {
  const out = Buffer.alloc(w * h * 4);
  for (let by = 0; by < h / 4; by++) for (let bx = 0; bx < w / 4; bx++) {
    const o = (by * (w / 4) + bx) * 16;
    const a0 = buf[o], a1 = buf[o + 1], al = [a0, a1];
    if (a0 > a1) for (let i = 1; i < 7; i++) al.push(((7 - i) * a0 + i * a1) / 7);
    else { for (let i = 1; i < 5; i++) al.push(((5 - i) * a0 + i * a1) / 5); al.push(0, 255); }
    let ab = 0n;
    for (let i = 0; i < 6; i++) ab |= BigInt(buf[o + 2 + i]) << BigInt(8 * i);
    const c0 = c565(buf.readUInt16LE(o + 8)).map(Math.round), c1 = c565(buf.readUInt16LE(o + 10)).map(Math.round);
    const cols = [c0, c1, c0.map((x, i) => Math.round((2 * x + c1[i]) / 3)), c0.map((x, i) => Math.round((x + 2 * c1[i]) / 3))];
    const cb = buf.readUInt32LE(o + 12);
    for (let p = 0; p < 16; p++) {
      const q = ((by * 4 + (p >> 2)) * w + bx * 4 + (p & 3)) * 4, c = cols[(cb >>> (2 * p)) & 3];
      out[q] = c[0]; out[q + 1] = c[1]; out[q + 2] = c[2]; out[q + 3] = Math.round(al[Number((ab >> BigInt(3 * p)) & 7n)]);
    }
  }
  return out;
}

// right jamb of the stock door-frame icon (x 76-104, y 36-127), alpha-premultiplied bilinear x1.25, centred, bottom-aligned
function artFromDoorIcon(px) {
  const X0 = 76, X1 = 104, Y0 = 36, Y1 = 127, S = 1.25;
  const ow = Math.round((X1 - X0 + 1) * S), oh = Math.round((Y1 - Y0 + 1) * S);
  const out = Buffer.alloc(W * W * 4), ox = Math.round((W - ow) / 2), oy = W - oh - 2;
  const g = (xx, yy, k) => { xx = Math.min(X1, xx); yy = Math.min(Y1, yy); const al = px[(yy * W + xx) * 4 + 3] / 255; return k === 3 ? al : px[(yy * W + xx) * 4 + k] * al; };
  const samp = (x, y, k) => {
    x = Math.max(X0, Math.min(X1, x)); y = Math.max(Y0, Math.min(Y1, y));
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    return g(x0, y0, k) * (1 - fx) * (1 - fy) + g(x0 + 1, y0, k) * fx * (1 - fy) + g(x0, y0 + 1, k) * (1 - fx) * fy + g(x0 + 1, y0 + 1, k) * fx * fy;
  };
  for (let y = 0; y < oh; y++) for (let x = 0; x < ow; x++) {
    const sx = X0 + x / S, sy = Y0 + y / S, al = samp(sx, sy, 3), q = ((oy + y) * W + ox + x) * 4;
    if (al > 0.01) {
      for (let k = 0; k < 3; k++) out[q + k] = Math.min(255, Math.round(samp(sx, sy, k) / al));
      out[q + 3] = Math.round(al * 255);
    }
  }
  return out;
}

function encodeDxt5(rgba, w, h) { // bbox endpoints, 8-step alpha, colour from opaque texels only
  const out = Buffer.alloc(w * h);
  let o = 0;
  for (let by = 0; by < h / 4; by++) for (let bx = 0; bx < w / 4; bx++, o += 16) {
    const t = [];
    for (let p = 0; p < 16; p++) {
      const x = Math.min(w - 1, bx * 4 + (p & 3)), y = Math.min(h - 1, by * 4 + (p >> 2)), q = (y * w + x) * 4;
      t.push([rgba[q], rgba[q + 1], rgba[q + 2], rgba[q + 3]]);
    }
    let amin = 255, amax = 0;
    for (const p of t) { amin = Math.min(amin, p[3]); amax = Math.max(amax, p[3]); }
    out[o] = amax; out[o + 1] = amin;
    const al = [amax, amin];
    for (let i = 1; i < 7; i++) al.push(((7 - i) * amax + i * amin) / 7);
    let ab = 0n;
    t.forEach((p, i) => {
      let bi = 0, bd = 1e9;
      al.forEach((v, k) => { const d = Math.abs(v - p[3]); if (d < bd) { bd = d; bi = k; } });
      ab |= BigInt(bi) << BigInt(3 * i);
    });
    for (let i = 0; i < 6; i++) out[o + 2 + i] = Number((ab >> BigInt(8 * i)) & 255n);
    const op = t.filter((p) => p[3] > 8), src = op.length ? op : t;
    const lo = [255, 255, 255], hi = [0, 0, 0];
    for (const p of src) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); }
    let e0 = p565(...hi), e1 = p565(...lo);
    if (e0 < e1) [e0, e1] = [e1, e0];
    if (e0 === e1) { if (e0 > 0) e1 = e0 - 1; else e0 = 1; }
    const a = c565(e0), b = c565(e1), pal = [a, b, a.map((x, i) => (2 * x + b[i]) / 3), a.map((x, i) => (x + 2 * b[i]) / 3)];
    let cb = 0;
    t.forEach((p, i) => {
      let bi = 0, bd = 1e12;
      pal.forEach((c, k) => { const d = (c[0] - p[0]) ** 2 + (c[1] - p[1]) ** 2 + (c[2] - p[2]) ** 2; if (d < bd) { bd = d; bi = k; } });
      cb |= bi << (2 * i);
    });
    out.writeUInt16LE(e0, o + 8); out.writeUInt16LE(e1, o + 10); out.writeUInt32LE(cb >>> 0, o + 12);
  }
  return out;
}

function downsample(rgba, w) { // 2x box filter, colour weighted by alpha
  const n = w / 2, o = Buffer.alloc(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let a = 0;
    const r = [0, 0, 0];
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
      const q = ((2 * y + dy) * w + 2 * x + dx) * 4, al = rgba[q + 3];
      a += al;
      for (let k = 0; k < 3; k++) r[k] += rgba[q + k] * al;
    }
    const q = (y * n + x) * 4;
    for (let k = 0; k < 3; k++) o[q + k] = a ? Math.round(r[k] / a) : 0;
    o[q + 3] = Math.round(a / 4);
  }
  return o;
}

// mip chain of the post icon from the stock door-frame icon's mip 0 (.ubulk, 16384 B): 8 DXT5 mips, 128..4 px
function postIconMips(stockDoorBulk) {
  assert16384(stockDoorBulk);
  let cur = artFromDoorIcon(decodeDxt5(stockDoorBulk, W, W)), w = W;
  const mips = [];
  for (let m = 0; m < 8; m++) {
    if (m > 0 && m <= 5) { cur = downsample(cur, w); w /= 2; }
    const sz = Math.max(4, w);
    mips.push(encodeDxt5(cur, sz, sz));
  }
  if (!mips.every((b, i) => b.length === MIP_SIZES[i])) throw new Error('icon mip sizes ' + mips.map((b) => b.length));
  return mips;
}
function assert16384(b) {
  if (b.length !== MIP_SIZES[0]) throw new Error(`stock door icon mip 0 is ${b.length} bytes, expected ${MIP_SIZES[0]}`);
}

function crc32(b) {
  let c = ~0;
  for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; }
  return ~c >>> 0;
}
function pngChunk(t, d) {
  const l = Buffer.alloc(4), c = Buffer.alloc(4), td = Buffer.concat([Buffer.from(t), d]);
  l.writeUInt32BE(d.length); c.writeUInt32BE(crc32(td));
  return Buffer.concat([l, td, c]);
}
// PNG of a DXT5 mip 0 composited on a mid-grey background (for the owner's eyes)
function previewPng(mip0) {
  const px = decodeDxt5(mip0, W, W), raw = Buffer.alloc((W * 4 + 1) * W);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const q = (y * W + x) * 4, a = px[q + 3] / 255, d = y * (W * 4 + 1) + 1 + x * 4;
    for (let k = 0; k < 3; k++) raw[d + k] = Math.round(px[q + k] * a + 90 * (1 - a));
    raw[d + 3] = 255;
  }
  const ih = Buffer.alloc(13);
  ih.writeUInt32BE(W, 0); ih.writeUInt32BE(W, 4); ih[8] = 8; ih[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), pngChunk('IHDR', ih), pngChunk('IDAT', zlib.deflateSync(raw)), pngChunk('IEND', Buffer.alloc(0))]);
}

module.exports = { MIP_SIZES, postIconMips, previewPng };
