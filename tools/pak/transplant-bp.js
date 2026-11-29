// transplant-bp.js - build a BP-only pak by patching the STOCK BP_SurvivalPlayerCharacter zen chunk in place.
// Why: retoc to-zen corrupts this package (384 bundles, From=-1 arcs, 152 bogus "UnknownExport" imports).
// Here the stock chunk (bundles, import map, arcs) is kept byte-for-byte; only three same-size values change.
//   node tools/pak/transplant-bp.js --out <dir> [--name zzGroundedQoL_BP_P] [--paks <Paks dir>] [--retoc <retoc.exe>]
//                                   [--hauling 20] [--radius 20000] [--typeradius 20000]
// Defaults: paks = the Steam game Paks dir, retoc = C:\Tools\grounded\retoc.exe; hauling/radius come from
// qol-values.json (the one place for these numbers). Output <out>/<name>.{pak,ucas,utoc}. Ends "OK" or "FAILED" (exit 2).
// The container id is derived from <name> by retoc and written into the header chunk, so any name works.
const fs = require('fs'), path = require('path'), cp = require('child_process');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const out = arg('out'), name = arg('name', 'zzGroundedQoL_BP_P');
const paks = arg('paks', 'C:\\Program Files (x86)\\Steam\\steamapps\\common\\Grounded\\Maine\\Content\\Paks');
const retoc = arg('retoc', 'C:\\Tools\\grounded\\retoc.exe');
const BP_ID = 'aee653a2e9c280ed'; // chunk-id hex of /Game/Blueprints/Player/BP_SurvivalPlayerCharacter
const STUB = Buffer.from('CgAAAC4uLy4uLy4uLwAAAAAAAAAAAAAAAAABAAAAcgAAAAAAAAAIAAAAAAAAAAX+QFdTFm8SVVnnyaxVhlTxB8fpAQAAAHoAAAAAAAAABAAAAAAAAACQacp450UKKFFzQxs+UsXCUpnkcwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADhEm9aCwAAAAAAAAAAAAAAcgAAAAAAAACs6Ff8Bop5HKMkqZ44TwYp0YxsTQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=', 'base64'); // empty .pak stub; identical for every container name
const EDITS = [ // export, property, stock value, qol-values.json key
  { exp: 'HaulingComponent', prop: 'Capacity', base: 5, float: false, key: 'hauling', val: arg('hauling') },
  { exp: 'ProximityInventoryComponent', prop: 'StorageRadius', base: 2000, float: true, key: 'storageRadius', val: arg('radius') },
  { exp: 'ProximityInventoryComponent', prop: 'TypeRestrictedStorageRadius', base: 4000, float: true, key: 'typeRestrictedRadius', val: arg('typeradius') },
];
const fail = (m) => { console.error('FAILED: ' + m); process.exit(2); };
const run = (...a) => { const r = cp.spawnSync(retoc, a, { encoding: 'utf8', maxBuffer: 1 << 28 }); if (r.status !== 0) fail('retoc ' + a[0] + ': ' + (r.stderr || r.stdout)); return r.stdout + r.stderr; };
if (!out) fail('usage: --out <dir> [--name N] [--paks D] [--hauling N] [--radius N]');
const values = JSON.parse(fs.readFileSync(path.join(__dirname, 'qol-values.json'), 'utf8'));
for (const e of EDITS) {
  if (e.val === undefined) e.val = values[e.key];
  e.val = Number(e.val);
}
fs.mkdirSync(out, { recursive: true });
const tmp = fs.mkdtempSync(path.join(out, '.work-'));
const le = (h) => h.match(/../g).reverse().join(''); // u64 hex <-> chunk-id hex (byte reversal)

// 1. stock BP chunk + stock container header
const stockUtoc = path.join(paks, 'pakchunk0-WindowsNoEditor.utoc');
const chunkFile = path.join(tmp, 'bp.chunk'), hdrFile = path.join(tmp, 'stock.hdr');
run('get', stockUtoc, BP_ID + '00000002', chunkFile);
const hdrLine = run('list', stockUtoc).split(/\r?\n/).find((l) => /ContainerHeader/.test(l));
if (!hdrLine) fail('stock container header not found');
run('get', stockUtoc, hdrLine.trim().split(/\s+/)[1], hdrFile);
const stock = fs.readFileSync(chunkFile), b = Buffer.from(stock);

// 2. locate exports by name (zen name map) and their data in bundle order
const u32 = (o) => b.readUInt32LE(o);
const S = { nameOff: u32(24), nameSize: u32(28), hashSize: u32(36), exportOff: u32(44), bundlesOff: u32(48), graphOff: u32(52), graphSize: u32(56) };
const nExp = (S.bundlesOff - S.exportOff) / 72, nNames = (S.hashSize - 8) / 8;
const names = []; let o = S.nameOff;
for (let i = 0; i < nNames; i++) { let n = b.readInt16BE(o); o += 2; if (n < 0) { n = -n; names.push(b.toString('utf16le', o, o + 2 * n)); o += 2 * n; } else { names.push(b.toString('latin1', o, o + n)); o += n; } }
if (o - S.nameOff !== S.nameSize) fail('name map parse mismatch');
const size = [], nameIx = [];
for (let i = 0; i < nExp; i++) { size.push(Number(b.readBigUInt64LE(S.exportOff + 72 * i + 8))); nameIx.push(u32(S.exportOff + 72 * i + 16)); }
o = S.bundlesOff; let sum = 0;
while (sum < nExp * 2) { sum += u32(o + 4); o += 8; }
let p = S.graphOff + S.graphSize; const pos = [];
for (let i = 0; i < sum; i++, o += 8) if (u32(o + 4) === 1) { pos[u32(o)] = p; p += size[u32(o)]; }
if (p !== stock.length) fail('export data does not end at chunk end');

// 3. same-size in-place edits; tag = size 4, arrayIndex 0, hasGuid 0, value (13 bytes), must occur exactly once
for (const e of EDITS) {
  const ix = names.indexOf(e.exp), hits = nameIx.map((n, i) => (n === ix ? i : -1)).filter((i) => i >= 0);
  if (ix < 0 || hits.length !== 1) fail(e.exp + ': export matched ' + hits.length + ' times');
  const pat = Buffer.alloc(13); pat.writeInt32LE(4, 0); e.float ? pat.writeFloatLE(e.base, 9) : pat.writeInt32LE(e.base, 9);
  const reg = b.subarray(pos[hits[0]], pos[hits[0]] + size[hits[0]]), at = reg.indexOf(pat);
  if (at < 0 || reg.indexOf(pat, at + 1) >= 0) fail(e.exp + '.' + e.prop + ': stock value ' + e.base + ' not found exactly once (game patched? update table)');
  e.at = pos[hits[0]] + at + 9;
  e.float ? b.writeFloatLE(e.val, e.at) : b.writeInt32LE(e.val, e.at);
  console.log('patched ' + e.exp + '.' + e.prop + ' ' + e.base + ' -> ' + e.val + ' @' + e.at);
}
const diff = []; for (let i = 0; i < b.length; i++) if (b[i] !== stock[i]) diff.push(i);
if (b.length !== stock.length || diff.some((i) => !EDITS.some((e) => i >= e.at && i < e.at + 4))) fail('unexpected byte difference');
console.log('chunk differs from stock in ' + diff.length + ' bytes, all inside the ' + EDITS.length + ' edited values; size unchanged (' + b.length + ')');

// 4. container header = stock store entry for the BP (2 bundles, 126 imported ids, load order) under this container's id
const sh = fs.readFileSync(hdrFile);
let q = 12; for (let k = 0; k < 2; k++) q += 4 + sh.readInt32LE(q);
const nIds = sh.readUInt32LE(q); q += 4; let idx = -1;
for (let i = 0; i < nIds; i++) if (sh.readBigUInt64LE(q + 8 * i).toString(16).padStart(16, '0') === le(BP_ID)) { idx = i; break; }
if (idx < 0) fail('BP not in stock container header');
const e0 = q + 8 * nIds + 4 + 32 * idx, num = sh.readUInt32LE(e0 + 24), offs = sh.readUInt32LE(e0 + 28);
const entry = Buffer.alloc(32 + 8 * num);
sh.copy(entry, 0, e0, e0 + 24); entry.writeUInt32LE(num, 24); entry.writeUInt32LE(8, 28);
for (let k = 0; k < num; k++) sh.copy(entry, 32 + 8 * k, e0 + 24 + offs + 8 * k, e0 + 32 + offs + 8 * k);
const u = (n) => { const x = Buffer.alloc(4); x.writeUInt32LE(n); return x; };
const mkHeader = (cidLE) => Buffer.concat([Buffer.from(cidLE, 'hex'), u(1), u(0), u(8), Buffer.from('000064c100000000', 'hex'), u(1), Buffer.from(BP_ID, 'hex'), u(entry.length), entry, Buffer.alloc(8)]);
const raw = path.join(tmp, 'raw'); fs.mkdirSync(path.join(raw, 'chunks'), { recursive: true });
fs.writeFileSync(path.join(raw, 'manifest.json'), JSON.stringify({ chunk_paths: { [BP_ID + '00000002']: '../../../Maine/Content/Blueprints/Player/BP_SurvivalPlayerCharacter.uasset' }, version: 'PartitionSize', mount_point: '../../../' }));
fs.writeFileSync(path.join(raw, 'chunks', BP_ID + '00000002'), b);
// pass 1 learns the container id retoc derives from <name>; pass 2 writes the header chunk under that id
const hdrChunk = (cidLE) => path.join(raw, 'chunks', cidLE + '0000000a');
const zero = '0000000000000000'; fs.writeFileSync(hdrChunk(zero), mkHeader(zero));
const probe = path.join(tmp, 'probe'); fs.mkdirSync(probe);
const cidOf = (utoc) => run('info', utoc).match(/FIoContainerId\(([0-9a-f]+)\)/)[1].padStart(16, '0');
run('pack-raw', raw, path.join(probe, name + '.utoc'));
const cid = cidOf(path.join(probe, name + '.utoc')), cidLE = le(cid);
fs.rmSync(hdrChunk(zero)); fs.writeFileSync(hdrChunk(cidLE), mkHeader(cidLE));
for (const x of ['pak', 'ucas', 'utoc']) fs.rmSync(path.join(out, name + '.' + x), { force: true });
const utoc = path.join(out, name + '.utoc');
run('pack-raw', raw, utoc);
if (cidOf(utoc) !== cid) fail('container id unstable');
fs.writeFileSync(path.join(out, name + '.pak'), STUB);
console.log('container id ' + cid + ', header chunk ' + cidLE + '0000000a');

// 5. verify: retoc verify, header chunk matches the container id, BP chunk reads back as patched
run('verify', utoc);
if (!run('list', utoc).includes(cidLE + '0000000a')) fail('container header chunk id does not match container id');
const back = path.join(tmp, 'back.chunk'); run('get', utoc, BP_ID + '00000002', back);
if (Buffer.compare(fs.readFileSync(back), b) !== 0) fail('BP chunk readback differs');
fs.rmSync(tmp, { recursive: true, force: true });
console.log('OK ' + path.join(out, name) + '.{pak,ucas,utoc}');
