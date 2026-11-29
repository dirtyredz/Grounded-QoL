// crosshair-art.js - generates the triangle reticle textures (no art files are stored; everything is computed here).
// An upward SOLID white triangle whose top tip is the centre of the 64 px widget box (the aim point), with a 4 px black outline.
// Texture is 128 px, so 1 screen px = 2x2 texels; every pixel is authored as a 2x2 texel block of one value, so the
// widget's pixel centres sample two identical texel pairs = exact, hard edges (exact diagonals). DXT5 alpha is binary per
// texel (a0=255, a1=0, a 3-bit index per texel) within each 4x4 block and the colour is one flat endpoint, so any
// per-pixel mask is exact. Returns the inner (white) and outer (black outline) DXT5 payloads, 16384 bytes each.
const GRID = 64, W = 128;
function triangle(h, outline) { // masks[y][x]; centre = boundary between px 31|32 and rows 31|32
  const white = [], black = [];
  for (let y = 0; y < GRID; y++) { white.push(new Array(GRID).fill(0)); black.push(new Array(GRID).fill(0)); }
  for (let r = 0; r < h; r++) { const hw = Math.ceil((r + 1) / 2); for (let x = 32 - hw; x < 32 + hw; x++) white[32 + r][x] = 1; }
  for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
    if (white[y][x]) { black[y][x] = 1; continue; }
    for (let v = -5; v <= 5 && !black[y][x]; v++) for (let u = -5; u <= 5; u++) {
      const yy = y + v, xx = x + u;
      if (yy >= 0 && yy < GRID && xx >= 0 && xx < GRID && white[yy][xx] && Math.hypot(u, v) <= outline + 0.3) { black[y][x] = 1; break; }
    }
  }
  return { white, black };
}
function encode(mask, rgb565) {
  const out = Buffer.alloc(W * W); let o = 0; // DXT5: 1 byte per texel
  for (let by = 0; by < W / 4; by++) for (let bx = 0; bx < W / 4; bx++, o += 16) {
    let bits = 0n;
    for (let p = 0; p < 16; p++) { const tx = bx * 4 + (p & 3), ty = by * 4 + (p >> 2); bits |= BigInt(mask[ty >> 1][tx >> 1] ? 0 : 1) << BigInt(3 * p); }
    out[o] = 255; out[o + 1] = 0; for (let i = 0; i < 6; i++) out[o + 2 + i] = Number((bits >> BigInt(8 * i)) & 0xffn);
    out.writeUInt16LE(rgb565, o + 8); out.writeUInt16LE(rgb565, o + 10); // colour indices stay 0
  }
  return out;
}
const rgb = (r, g, b) => (r << 11) | (g << 5) | b;
// The widget tint multiplies the texture, so the inner colour is (27/31, 59/63, 31/31): the default cream tint then shows near white.
function build({ h = 24, outline = 4, white = rgb(27, 59, 31) } = {}) {
  const m = triangle(h, outline); return { inner: encode(m.white, white), outer: encode(m.black, 0) };
}
module.exports = { build, GRID, W };
