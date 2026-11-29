// transplant-crosshair.js - build the optional per-client crosshair pak (zzGroundedQoL_Crosshair_P) by patching STOCK zen chunks in place.
// Why not to-zen: retoc to-zen splits the export bundles of UI_Crosshair, which the engine rejects; so, as in transplant-bp.js,
// the stock chunks (bundles, import map, arcs) are kept byte-for-byte and only these things change:
//   UI_Crosshair                 : ImageSize 16x16 -> 64x64 (FirstPersonCrosshair, ...Outer, Default__UI_Crosshair_C);
//                                  outer-opacity cap MapRange(opacity,0,1,0,0.5) -> (0,1,0,1) in the ubergraph (inner stays = ReticleOpacity)
//   T_UI_HUD_ReticleInner / Outer: the 16384 DXT5 pixel bytes only (artwork from crosshair-art.js)
// Standalone on purpose (shares the pak stub / chunk-parsing idiom with transplant-bp.js, but that script is shipping code).
//   node tools/pak/transplant-crosshair.js --out <dir> [--name zzGroundedQoL_Crosshair_P] [--paks <Paks dir>] [--retoc <retoc.exe>]
// --paks must hold the STOCK pakchunk0-WindowsNoEditor.utoc. Output <out>/<name>.{pak,ucas,utoc}; deterministic; ends "OK" or "FAILED" (exit 2).
const fs = require('fs'), path = require('path'), cp = require('child_process');
const D = require('./dxt.js'), ART = require('./crosshair-art.js');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const out = arg('out'), name = arg('name', 'zzGroundedQoL_Crosshair_P'), retoc = arg('retoc', 'C:/Tools/grounded/retoc.exe');
const paks = arg('paks', 'C:/Program Files (x86)/Steam/steamapps/common/Grounded/Maine/Content/Paks');
const SIZE = 64;
const fail = (m) => { console.error('FAILED: ' + m); process.exit(2); };
const run = (...a) => { const r = cp.spawnSync(retoc, a, { encoding: 'utf8', maxBuffer: 1 << 30 }); if (r.status !== 0) fail('retoc ' + a[0] + ': ' + (r.error || r.stderr || r.stdout)); return r.stdout + r.stderr; };
if (!out) fail('usage: --out <dir> [--name N] [--paks <stock Paks dir>] [--retoc <retoc.exe>]');
const STUB = Buffer.from('CgAAAC4uLy4uLy4uLwAAAAAAAAAAAAAAAAABAAAAcgAAAAAAAAAIAAAAAAAAAAX+QFdTFm8SVVnnyaxVhlTxB8fpAQAAAHoAAAAAAAAABAAAAAAAAACQacp450UKKFFzQxs+UsXCUpnkcwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADhEm9aCwAAAAAAAAAAAAAAcgAAAAAAAACs6Ff8Bop5HKMkqZ44TwYp0YxsTQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=', 'base64'); // empty .pak stub, identical for every container name
const le = (h) => h.match(/../g).reverse().join('');
const ASSETS = [
  { id: 'e6eebd26c17ef8d3', p: 'Maine/Content/UI/HUD/UI_Crosshair', kind: 'ui' },
  { id: 'c55f32d101a7e2f2', p: 'Maine/Content/UI/Images/T_UI_HUD_ReticleInner', kind: 'tex', art: 'inner' },
  { id: '51c1778fd01180cb', p: 'Maine/Content/UI/Images/T_UI_HUD_ReticleOuter', kind: 'tex', art: 'outer' },
];
const f32 = (v) => { const b = Buffer.alloc(4); b.writeFloatLE(v); return b; };
const PAIR16 = Buffer.concat([f32(16), f32(16)]), PAIRN = Buffer.concat([f32(SIZE), f32(SIZE)]);
// EX_FloatConst 0, 1, 0, 0.5 = MapRangeClamped(opacity, 0, 1, 0, 0.5): the outer (black) layer's opacity cap
const op = (v) => Buffer.concat([Buffer.from([0x1e]), f32(v)]);
const CAP = Buffer.concat([op(0), op(1), op(0), op(0.5)]), CAPNEW = Buffer.concat([op(0), op(1), op(0), op(1)]);

fs.mkdirSync(out, { recursive: true });
const tmp = fs.mkdtempSync(path.join(out, '.work-'));
const stockUtoc = path.join(paks, 'pakchunk0-WindowsNoEditor.utoc');
const hdrLine = run('list', stockUtoc).split(/\r?\n/).find((l) => /ContainerHeader/.test(l));
const hdrFile = path.join(tmp, 'stock.hdr'); run('get', stockUtoc, hdrLine.trim().split(/\s+/)[1], hdrFile);
const sh = fs.readFileSync(hdrFile);
let q = 12; for (let k = 0; k < 2; k++) q += 4 + sh.readInt32LE(q);
const nIds = sh.readUInt32LE(q); q += 4; const ids = [];
for (let i = 0; i < nIds; i++) ids.push(sh.readBigUInt64LE(q + 8 * i).toString(16).padStart(16, '0'));
const entBase = q + 8 * nIds + 4;

function parseChunk(b) {
  const u32 = (o) => b.readUInt32LE(o);
  const S = { nameOff: u32(24), nameSize: u32(28), hashSize: u32(36), exportOff: u32(44), bundlesOff: u32(48), graphOff: u32(52), graphSize: u32(56) };
  const nExp = (S.bundlesOff - S.exportOff) / 72, nNames = (S.hashSize - 8) / 8, names = []; let o = S.nameOff;
  for (let i = 0; i < nNames; i++) { let n = b.readInt16BE(o); o += 2; if (n < 0) { n = -n; names.push(b.toString('utf16le', o, o + 2 * n)); o += 2 * n; } else { names.push(b.toString('latin1', o, o + n)); o += n; } }
  if (o - S.nameOff !== S.nameSize) fail('name map parse mismatch');
  const size = [], nameIx = [];
  for (let i = 0; i < nExp; i++) { size.push(Number(b.readBigUInt64LE(S.exportOff + 72 * i + 8))); nameIx.push(u32(S.exportOff + 72 * i + 16)); }
  o = S.bundlesOff; let sum = 0; while (sum < nExp * 2) { sum += u32(o + 4); o += 8; }
  let p = S.graphOff + S.graphSize; const pos = [];
  for (let i = 0; i < sum; i++, o += 8) if (u32(o + 4) === 1) { pos[u32(o)] = p; p += size[u32(o)]; }
  if (p !== b.length) fail('export data does not end at chunk end');
  return { names, size, nameIx, pos, hdrEnd: S.graphOff + S.graphSize };
}
function exportRange(c, nm) { const ix = c.names.indexOf(nm), hits = c.nameIx.map((n, i) => (n === ix ? i : -1)).filter((i) => i >= 0); if (ix < 0 || hits.length !== 1) fail(nm + ': export matched ' + hits.length + ' times'); return [c.pos[hits[0]], c.pos[hits[0]] + c.size[hits[0]]]; }
function replaceAll(b, [lo, hi], from, to, expect, what) {
  let n = 0, at = b.indexOf(from, lo); while (at >= 0 && at + from.length <= hi) { to.copy(b, at); n++; at = b.indexOf(from, at + from.length); }
  if (n !== expect) fail(what + ': pattern found ' + n + ' times, expected ' + expect + ' (game patched?)'); console.log('  ' + what + ': ' + n + ' edit(s)');
}

const art = ART.build();
const chunks = {}, entries = [], allowed = {};
for (const a of ASSETS) {
  const cf = path.join(tmp, a.id + '.chunk'); run('get', stockUtoc, a.id + '00000002', cf);
  const stock = fs.readFileSync(cf), b = Buffer.from(stock), c = parseChunk(b); const ranges = [];
  console.log(a.p);
  if (a.kind === 'ui') {
    for (const [nm, n] of [['FirstPersonCrosshair', 1], ['FirstPersonCrosshairOuter', 1], ['Default__UI_Crosshair_C', 4]]) { const r = exportRange(c, nm); replaceAll(b, r, PAIR16, PAIRN, n, nm + ' ImageSize 16->' + SIZE); ranges.push(r); }
    const r = exportRange(c, 'ExecuteUbergraph_UI_Crosshair'); replaceAll(b, r, CAP, CAPNEW, 1, 'outer opacity cap 0.5->1.0'); ranges.push(r);
  } else {
    const pay = stock.subarray(c.hdrEnd), L = D.locate(pay), m = L.mips[0];
    if (L.n !== 1 || m.w !== 128 || m.h !== 128 || m.sz !== 16384 || m.dataOff !== 378) fail(a.p + ' unexpected texture layout ' + JSON.stringify(L));
    art[a.art].copy(b, c.hdrEnd + 378); ranges.push([c.hdrEnd + 378, c.hdrEnd + 378 + 16384]);
  }
  let n = 0; for (let i = 0; i < b.length; i++) if (b[i] !== stock[i]) { n++; if (!ranges.some(([lo, hi]) => i >= lo && i < hi)) fail(a.p + ': diff outside edited exports at ' + i); }
  if (b.length !== stock.length) fail('size changed');
  console.log('  differs from stock in ' + n + ' bytes; size ' + b.length + ' unchanged');
  chunks[a.id] = b;
  const idx = ids.indexOf(le(a.id)); if (idx < 0) fail(a.id + ' not in stock header');
  const e0 = entBase + 32 * idx, num = sh.readUInt32LE(e0 + 24), offs = sh.readUInt32LE(e0 + 28);
  entries.push({ id: a.id, head: Buffer.from(sh.subarray(e0, e0 + 24)), imps: Buffer.from(sh.subarray(e0 + 24 + offs, e0 + 24 + offs + 8 * num)), num });
}
// container header: ids sorted by u64 value (stock order); store-entry blob = N fixed entries then every import list
entries.sort((x, y) => (BigInt('0x' + le(x.id)) < BigInt('0x' + le(y.id)) ? -1 : 1));
const N = entries.length; let impPos = 32 * N; const fixed = [], tail = [];
entries.forEach((e, k) => {
  const f = Buffer.alloc(32); e.head.copy(f, 0); f.writeUInt32LE(e.num, 24); f.writeUInt32LE(e.num ? impPos - (32 * k + 24) : 0, 28);
  fixed.push(f); tail.push(e.imps); impPos += e.imps.length;
});
const blob = Buffer.concat([...fixed, ...tail]);
const u = (n) => { const x = Buffer.alloc(4); x.writeUInt32LE(n); return x; };
const mkHeader = (cidLE) => Buffer.concat([Buffer.from(cidLE, 'hex'), u(N), u(0), u(8), Buffer.from('000064c100000000', 'hex'), u(N), ...entries.map((e) => Buffer.from(e.id, 'hex')), u(blob.length), blob, Buffer.alloc(8)]);
const raw = path.join(tmp, 'raw'); fs.mkdirSync(path.join(raw, 'chunks'), { recursive: true });
const cpaths = {}; for (const a of ASSETS) { cpaths[a.id + '00000002'] = '../../../' + a.p + '.uasset'; fs.writeFileSync(path.join(raw, 'chunks', a.id + '00000002'), chunks[a.id]); }
fs.writeFileSync(path.join(raw, 'manifest.json'), JSON.stringify({ chunk_paths: cpaths, version: 'PartitionSize', mount_point: '../../../' }));
const hdrChunk = (c) => path.join(raw, 'chunks', c + '0000000a'); const zero = '0000000000000000'; fs.writeFileSync(hdrChunk(zero), mkHeader(zero));
const probe = path.join(tmp, 'probe'); fs.mkdirSync(probe); const cidOf = (t) => run('info', t).match(/FIoContainerId\(([0-9a-f]+)\)/)[1].padStart(16, '0');
run('pack-raw', raw, path.join(probe, name + '.utoc')); const cid = cidOf(path.join(probe, name + '.utoc')), cidLE = le(cid);
fs.rmSync(hdrChunk(zero)); fs.writeFileSync(hdrChunk(cidLE), mkHeader(cidLE));
for (const x of ['pak', 'ucas', 'utoc']) fs.rmSync(path.join(out, name + '.' + x), { force: true });
const utoc = path.join(out, name + '.utoc'); run('pack-raw', raw, utoc); if (cidOf(utoc) !== cid) fail('container id unstable');
fs.writeFileSync(path.join(out, name + '.pak'), STUB);
run('verify', utoc); if (!run('list', utoc).includes(cidLE + '0000000a')) fail('header chunk id mismatch');
for (const a of ASSETS) { const bk = path.join(tmp, a.id + '.back'); run('get', utoc, a.id + '00000002', bk); if (Buffer.compare(fs.readFileSync(bk), chunks[a.id]) !== 0) fail(a.id + ' readback differs'); }
fs.rmSync(tmp, { recursive: true, force: true }); console.log('container id ' + cid + '\nOK ' + path.join(out, name) + '.{pak,ucas,utoc}');
