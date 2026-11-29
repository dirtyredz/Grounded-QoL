// dxt.js - locates the DXT5 mip data inside a cooked Texture2D export payload (stdlib only).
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
module.exports = { locate };
