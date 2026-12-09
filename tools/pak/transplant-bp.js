// transplant-bp.js - build a pak by patching STOCK zen chunks in place (player BP, death pack, backpack UI).
// Why: retoc to-zen corrupts BP_SurvivalPlayerCharacter (384 bundles, From=-1 arcs, 152 bogus "UnknownExport" imports)
// and splits widget bundles. Here each stock chunk (bundles, import map, arcs) is kept byte-for-byte; only listed
// same-size values change. The table ASSETS below is the whole patch; numbers come from qol-values.json.
//   node tools/pak/transplant-bp.js --out <dir> [--name zzGroundedQoL_BP_P] [--paks <Paks dir>] [--retoc <retoc.exe>]
// Defaults: paks = the Steam game Paks dir, retoc = C:\Tools\grounded\retoc.exe. Output <out>/<name>.{pak,ucas,utoc}.
// Ends "OK" or "FAILED" (exit 2). The container id is derived from <name> by retoc and written into the header chunk.
const fs = require('fs'), path = require('path'), cp = require('child_process');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const out = arg('out'), name = arg('name', 'zzGroundedQoL_BP_P');
const paks = arg('paks', 'C:\\Program Files (x86)\\Steam\\steamapps\\common\\Grounded\\Maine\\Content\\Paks');
const check = process.argv.includes('--check'); // validate the patch table against the stock chunks only; writes no pak
const retoc = arg('retoc', 'C:\\Tools\\grounded\\retoc.exe');
const STUB = Buffer.from('CgAAAC4uLy4uLy4uLwAAAAAAAAAAAAAAAAABAAAAcgAAAAAAAAAIAAAAAAAAAAX+QFdTFm8SVVnnyaxVhlTxB8fpAQAAAHoAAAAAAAAABAAAAAAAAACQacp450UKKFFzQxs+UsXCUpnkcwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADhEm9aCwAAAAAAAAAAAAAAcgAAAAAAAACs6Ff8Bop5HKMkqZ44TwYp0YxsTQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=', 'base64'); // empty .pak stub; identical for every container name
const fail = (m) => { console.error('FAILED: ' + m); process.exit(2); };
const run = (...a) => { const r = cp.spawnSync(retoc, a, { encoding: 'utf8', maxBuffer: 1 << 28 }); if (r.status !== 0) fail('retoc ' + a[0] + ': ' + (r.stderr || r.stdout)); return r.stdout + r.stderr; };
if (!out) fail('usage: --out <dir> [--name N] [--paks D]');

// ---- the patch table -------------------------------------------------------------------------------------------
const V = JSON.parse(fs.readFileSync(path.join(__dirname, 'qol-values.json'), 'utf8'));
const slots = Number(V.backpackSlots);
if (!(slots >= 40 && slots % 10 === 0)) fail('backpackSlots must be a multiple of 10, at least 40 (rows of 10)');
const rows = slots / 10, shift = (rows - 4) * 90; // stock: 4 rows, one row = 90 px on the main screen
const deathPack = slots + 10; // stock pack holds the 40-slot backpack + 10 gear
const i32hex = (n) => { const x = Buffer.alloc(4); x.writeInt32LE(n); return x.toString('hex'); };
// tag edit: export (name as in the legacy asset, e.g. CanvasPanelSlot_3), property, Int|Float, stock value, new value
const tag = (exp, prop, type, base, val) => ({ exp, what: exp + '.' + prop + ' ' + base + ' -> ' + val, prop, type, base, val });
// byte edit: export, stock hex, new hex (same length)
const bytes = (exp, what, from, to) => ({ exp, what: exp + ' ' + what, from: Buffer.from(from, 'hex'), to: Buffer.from(to, 'hex') });
const pack = (p, id, base) => ({ path: p, id, edits: [tag('InventoryComponent', 'MaxSize', 'Int', base, deathPack)] });
const LD = 'LiteData/Blueprints/Items/';
const ASSETS = [
  { path: 'Blueprints/Player/BP_SurvivalPlayerCharacter', id: 'aee653a2e9c280ed', edits: [
    tag('HaulingComponent', 'Capacity', 'Int', 5, V.hauling),
    tag('ProximityInventoryComponent', 'StorageRadius', 'Float', 2000, V.storageRadius),
    tag('ProximityInventoryComponent', 'TypeRestrictedStorageRadius', 'Float', 4000, V.typeRestrictedRadius),
    tag('InventoryComponent', 'MaxSize', 'Int', 40, slots),
  ] },
  // death pack: the BP and all five LiteData twins (which one spawns is unknown; base 50, gendered 40)
  pack('Blueprints/Items/BP_Backpack_Player', 'b97a16a7cff7442f', 50),
  pack(LD + 'LD_Backpack_Player', '18a92b6691be446d', 50),
  pack(LD + 'LD_Backpack_Player_Female01', 'c19502879ad2d9e1', 40),
  pack(LD + 'LD_Backpack_Player_Female02', '347afe19f8cc8b6a', 40),
  pack(LD + 'LD_Backpack_Player_Male01', '63bb9487f5f32529', 40),
  pack(LD + 'LD_Backpack_Player_Male02', '9f6df4f60a6c3ca1', 40),
  { path: 'UI/UI_InventoryInterface', id: 'fbdb927e1b2eca63', edits: [
    bytes('ExecuteUbergraph_UI_InventoryInterface', 'PopulateItemGrid(IntConst 4, IntConst 10) -> (' + rows + ', 10)', '1d040000001d0a000000', '1d' + i32hex(rows) + '1d0a000000'),
    // ItemGridInvalidationBox: point anchor, alignment 0.5/0.5, so Top is the centre and Bottom the height: grow the
    // height by the shift and move the centre half of it down, which keeps row 1 and the header above it in place.
    tag('CanvasPanelSlot_3', 'Top', 'Float', -232, -232 + shift / 2),
    tag('CanvasPanelSlot_3', 'Bottom', 'Float', 360, 360 + shift),
    tag('CanvasPanelSlot_14', 'Top', 'Float', -48, -48 + shift), // ItemDescriptionBox, under the grid
    tag('CanvasPanelSlot_13', 'Top', 'Float', 268, 268 + shift), // Hotpouch
  ] },
  { path: 'UI/UI_InventoryGridSection_Backpack', id: '9e45bc2e3edf0236', edits: [tag('PlayerInventoryGrid', 'MaxRows', 'Int', 4, rows)] },
  // station screens embedding the shared backpack section: Equipment/Hauling sits under it at a fixed Padding.Top (412 = 4 rows)
  { path: 'UI/UI_ItemEnhancementInterface', id: '26c95a1eaee958be', edits: [tag('OverlaySlot_11', 'Top', 'Float', 412, 412 + shift)] },
  { path: 'UI/UI_ItemDuplicator', id: 'f0d026d611a5cad5', edits: [tag('OverlaySlot_17', 'Top', 'Float', 412, 412 + shift)] },
  { path: 'UI/ResourceAnalyzer/UI_ResourceAnalyzer', id: 'c5c2ce53bc9f879a', edits: [tag('OverlaySlot_17', 'Top', 'Float', 412, 412 + shift)] },
  // shared "medium" popup panel (Smithing, Resource Analyzer, and 8 other screens): a fixed 665 px panel, height-anchored at the
  // screen centre (alignment 0.5: Top is the centre, Bottom the height). Grow it down by the shift: centre +shift/2, height +shift.
  { path: 'UI/UI_PopupMediumBG', id: 'a8445ff98e930281', edits: [
    tag('CanvasPanelSlot_3', 'Top', 'Float', -103.33333587646484, -103.33333587646484 + shift / 2), // BGInner
    tag('CanvasPanelSlot_3', 'Bottom', 'Float', 659.3333129882812, 659.3333129882812 + shift),
    tag('CanvasPanelSlot_4', 'Top', 'Float', -101.55554962158203, -101.55554962158203 + shift / 2), // InterfaceBorder
    tag('CanvasPanelSlot_4', 'Bottom', 'Float', 664.888916015625, 664.888916015625 + shift),
  ] },
  // chest/shared backpack panel: top-left anchored, so Bottom is the height of the scroll box and its two backdrops
  { path: 'UI/Container/UI_Container_BackpackSide', id: '9776fd889ac44a7c', edits: [
    tag('CanvasPanelSlot_3', 'Bottom', 'Float', 375, 375 + shift), // ScrollBox
    tag('CanvasPanelSlot_4', 'Bottom', 'Float', 372.8666687011719, 372.8666687011719 + shift), // Darkener
    tag('CanvasPanelSlot_5', 'Bottom', 'Float', 373, 373 + shift), // Background
  ] },
  // chest screen: both description blocks sit under the backpack panel (point anchor, top-left alignment: Top is the edge)
  { path: 'UI/Container/UI_ContainerInterface', id: '3c31abdd0e09f75d', edits: [
    tag('CanvasPanelSlot_0', 'Top', 'Float', 52.2099609375, 52.2099609375 + shift), // UI_ItemDescriptionBox
    tag('CanvasPanelSlot_17', 'Top', 'Float', 56, 56 + shift), // ItemDescription
  ] },
  // station screens with their own backpack grid (instance override MaxRows 4) and their own layout. Pitch 90 px/row.
  // Centre-anchored slots: Top is the centre, so grow Bottom (height) by the shift and move Top half of it. Values are exact stock float32.
  // CanvasPanelSlot_0/1 names repeat inside Item Processing and Garden: patchAsset picks the one export holding the stock value.
  { path: 'UI/UI_ItemProcessingInterface', id: '5a0f465ed911ed06', edits: [ // Drying Rack and other processing buildings
    tag('PlayerInventoryGrid', 'MaxRows', 'Int', 4, rows),
    tag('CanvasPanelSlot_1', 'Top', 'Float', 47.599998474121094, 47.599998474121094 + shift / 2), // SpecificBG
    tag('CanvasPanelSlot_1', 'Bottom', 'Float', 370.20001220703125, 370.20001220703125 + shift),
    tag('CanvasPanelSlot_11', 'Top', 'Float', -380, -380 - shift / 2), // PanelBox: cancels the canvas re-centre
    tag('CanvasPanelSlot_0', 'Top', 'Float', 164, 164 + shift), // BottomButtonsHorizontalBox
  ] },
  { path: 'UI/UI_DisplayCase', id: 'b3d5c33d5178c002', edits: [
    tag('PlayerInventoryGrid', 'MaxRows', 'Int', 4, rows),
    tag('CanvasPanelSlot_8', 'Top', 'Float', 32, 32 + shift / 2), // GearText
    tag('CanvasPanelSlot_0', 'Top', 'Float', 100, 100 + shift / 2), // GearHolder
    tag('CanvasPanelSlot_11', 'Top', 'Float', 160, 160 + shift / 2), // UI_ItemDescriptionBox
  ] },
  { path: 'UI/UI_GardenInterface', id: 'a87555370489cf92', edits: [ // border is the shared UI_PopupMediumBG, grown above
    tag('PlayerInventoryGrid', 'MaxRows', 'Int', 4, rows),
    tag('CanvasPanelSlot_1', 'Top', 'Float', 47.77777862548828, 47.77777862548828 + shift / 2), // SpecificBG
    tag('CanvasPanelSlot_1', 'Bottom', 'Float', 362.5555725097656, 362.5555725097656 + shift),
    tag('CanvasPanelSlot_11', 'Top', 'Float', -326, -326 - shift / 2), // PanelBox
    tag('CanvasPanelSlot_3', 'Top', 'Float', 116, 116 + shift), // GrowingBorder
    tag('CanvasPanelSlot_13', 'Top', 'Float', 116, 116 + shift), // ReadyStartBorder
    tag('CanvasPanelSlot_0', 'Top', 'Float', 116, 116 + shift), // HarvestBorder
    tag('CanvasPanelSlot_7', 'Top', 'Float', 184, 184 + shift), // ReadyArrow
  ] },
  // Pet Home: grid in a flow VerticalBox, so MaxRows alone; details-vs-buttons overlap is unverified (see GOTCHAS)
  { path: 'UI/PetHome/UI_PetHomeInterface', id: '48bd73028d3bafa1', edits: [tag('PlayerInventoryGrid', 'MaxRows', 'Int', 4, rows)] },
  { path: 'UI/UI_ProductionInterface', id: '044e0b76cd72e93b', edits: [
    tag('PlayerInventory', 'MaxRows', 'Int', 4, rows),
    tag('CanvasPanelSlot_9', 'Top', 'Float', -49, -49 + shift / 2), // SpecificBG
    tag('CanvasPanelSlot_9', 'Bottom', 'Float', 371, 371 + shift),
    tag('CanvasPanelSlot_18', 'Top', 'Float', 180, 180 + shift), // Ingredients
    tag('CanvasPanelSlot_13', 'Top', 'Float', 300, 300 + shift), // RetainerBox_0 (no-items text)
  ] },
  { path: 'UI/UI_RecycleInterface', id: 'c6fa4a908850587f', edits: [
    tag('PlayerInventory', 'MaxRows', 'Int', 4, rows),
    tag('CanvasPanelSlot_9', 'Top', 'Float', -127.37037658691406, -127.37037658691406 + shift / 2), // SpecificBG
    tag('CanvasPanelSlot_9', 'Bottom', 'Float', 368.3333435058594, 368.3333435058594 + shift),
    tag('CanvasPanelSlot_10', 'Top', 'Float', 70.22222137451172, 70.22222137451172 + shift), // DescBG: top moves, bottom edge stays
    tag('CanvasPanelSlot_10', 'Bottom', 'Float', 287.36334228515625, 287.36334228515625 - shift),
    tag('CanvasPanelSlot_17', 'Top', 'Float', 60, 60 + shift), // UI_ItemDescriptionBox
  ] },
  { path: 'UI/UI_WaftInterface', id: '4cd5a69704961429', edits: [
    tag('PlayerInventory', 'MaxRows', 'Int', 4, rows),
    tag('CanvasPanelSlot_9', 'Top', 'Float', -127.37037658691406, -127.37037658691406 + shift / 2), // SpecificBG
    tag('CanvasPanelSlot_9', 'Bottom', 'Float', 368.3333435058594, 368.3333435058594 + shift),
    tag('CanvasPanelSlot_10', 'Top', 'Float', 70.22222137451172, 70.22222137451172 + shift), // DescBG
    tag('CanvasPanelSlot_10', 'Bottom', 'Float', 287.36334228515625, 287.36334228515625 - shift),
    tag('CanvasPanelSlot_11', 'Top', 'Float', 72, 72 + shift), // SelectedItemName
    tag('CanvasPanelSlot_12', 'Top', 'Float', 116, 116 + shift), // FactionName
    tag('CanvasPanelSlot_16', 'Top', 'Float', 156, 156 + shift), // RageBox
  ] },
];

// ---- zen chunk mechanics ---------------------------------------------------------------------------------------
fs.mkdirSync(out, { recursive: true });
const tmp = fs.mkdtempSync(path.join(out, '.work-'));
const le = (h) => h.match(/../g).reverse().join(''); // u64 hex <-> chunk-id hex (byte reversal)
const stockUtoc = path.join(paks, 'pakchunk0-WindowsNoEditor.utoc');
const onlyOnce = (reg, pat) => { const at = reg.indexOf(pat); return at >= 0 && reg.indexOf(pat, at + 1) < 0 ? at : -1; };

// parse a zen package chunk: name map, export names (legacy style Name_N), export data ranges in bundle order
function parseZen(b) {
  const u32 = (o) => b.readUInt32LE(o);
  const S = { nameOff: u32(24), nameSize: u32(28), hashSize: u32(36), exportOff: u32(44), bundlesOff: u32(48), graphOff: u32(52), graphSize: u32(56) };
  const nExp = (S.bundlesOff - S.exportOff) / 72, nNames = (S.hashSize - 8) / 8;
  const names = []; let o = S.nameOff;
  for (let i = 0; i < nNames; i++) { let n = b.readInt16BE(o); o += 2; if (n < 0) { n = -n; names.push(b.toString('utf16le', o, o + 2 * n)); o += 2 * n; } else { names.push(b.toString('latin1', o, o + n)); o += n; } }
  if (o - S.nameOff !== S.nameSize) fail('name map parse mismatch');
  const exps = [];
  for (let i = 0; i < nExp; i++) {
    const e = S.exportOff + 72 * i, num = u32(e + 20);
    exps.push({ size: Number(b.readBigUInt64LE(e + 8)), name: names[u32(e + 16)] + (num ? '_' + (num - 1) : '') });
  }
  o = S.bundlesOff; let sum = 0;
  while (sum < nExp * 2) { sum += u32(o + 4); o += 8; }
  let p = S.graphOff + S.graphSize;
  for (let i = 0; i < sum; i++, o += 8) if (u32(o + 4) === 1) { exps[u32(o)].pos = p; p += exps[u32(o)].size; }
  if (p !== b.length) fail('export data does not end at chunk end');
  return { names, exps };
}

// tag = Name FName, Type FName, Size 4, ArrayIndex 0, HasGuid 0, value; must occur exactly once in the export
function tagPattern(names, e, value) {
  const ni = names.indexOf(e.prop), ti = names.indexOf(e.type + 'Property');
  if (ni < 0 || ti < 0) fail(e.what + ': property or type name not in the name map');
  const p = Buffer.alloc(29); p.writeUInt32LE(ni, 0); p.writeUInt32LE(ti, 8); p.writeInt32LE(4, 16);
  e.type === 'Float' ? p.writeFloatLE(value, 25) : p.writeInt32LE(value, 25);
  return p;
}

function patchAsset(a) {
  const file = path.join(tmp, a.id + '.chunk');
  run('get', stockUtoc, a.id + '00000002', file);
  const stock = fs.readFileSync(file), b = Buffer.from(stock), z = parseZen(b), ranges = [];
  for (const e of a.edits) {
    let hits = z.exps.filter((x) => x.name === e.exp);
    if (hits.length > 1) { // repeated slot names: keep only the export that holds the stock value
      const want = e.from || tagPattern(z.names, e, e.base);
      hits = hits.filter((x) => onlyOnce(b.subarray(x.pos, x.pos + x.size), want) >= 0);
    }
    if (hits.length !== 1) fail(a.path + ' ' + e.exp + ': export matched ' + hits.length + ' times');
    const x = hits[0], reg = b.subarray(x.pos, x.pos + x.size);
    const from = e.from || tagPattern(z.names, e, e.base), to = e.to || tagPattern(z.names, e, e.val);
    if (from.length !== to.length) fail(e.what + ': edit changes size');
    const at = onlyOnce(reg, from);
    if (at < 0) fail(a.path + ' ' + e.what + ': stock pattern not found exactly once (game patched? update table)');
    to.copy(b, x.pos + at); ranges.push([x.pos + at, x.pos + at + to.length]);
    console.log('patched ' + path.basename(a.path) + ' ' + e.what + ' @' + (x.pos + at));
  }
  let diff = 0;
  for (let i = 0; i < b.length; i++) if (b[i] !== stock[i]) { diff++; if (!ranges.some(([s, t]) => i >= s && i < t)) fail(a.path + ': unexpected byte difference @' + i); }
  console.log(path.basename(a.path) + ': ' + diff + ' bytes differ from stock, all inside the ' + a.edits.length + ' edits; size unchanged (' + b.length + ')');
  a.data = b;
}

// container header: the stock store entry of every asset (bundles, imported ids, load order) under this container's id
function storeEntries() {
  const hdrLine = run('list', stockUtoc).split(/\r?\n/).find((l) => /ContainerHeader/.test(l));
  if (!hdrLine) fail('stock container header not found');
  const hdrFile = path.join(tmp, 'stock.hdr'); run('get', stockUtoc, hdrLine.trim().split(/\s+/)[1], hdrFile);
  const sh = fs.readFileSync(hdrFile);
  let q = 12; for (let k = 0; k < 2; k++) q += 4 + sh.readInt32LE(q);
  const nIds = sh.readUInt32LE(q); q += 4;
  const ids = []; for (let i = 0; i < nIds; i++) ids.push(sh.readBigUInt64LE(q + 8 * i).toString(16).padStart(16, '0'));
  const heads = [], datas = [];
  for (const a of ASSETS) {
    const idx = ids.indexOf(le(a.id));
    if (idx < 0 || ids.indexOf(le(a.id), idx + 1) >= 0) fail(a.path + ' not in the stock container header exactly once');
    const e0 = q + 8 * nIds + 4 + 32 * idx, num = sh.readUInt32LE(e0 + 24), offs = sh.readUInt32LE(e0 + 28);
    heads.push(sh.subarray(e0, e0 + 24)); datas.push({ num, ids: sh.subarray(e0 + 24 + offs, e0 + 24 + offs + 8 * num) });
  }
  // entry table first, then each entry's imported-id array; offsets are relative to the entry's array field (+24)
  const n = ASSETS.length, table = Buffer.alloc(32 * n); let dataOff = 32 * n;
  heads.forEach((h, k) => { h.copy(table, 32 * k); table.writeUInt32LE(datas[k].num, 32 * k + 24); table.writeUInt32LE(dataOff - (32 * k + 24), 32 * k + 28); dataOff += datas[k].ids.length; });
  return Buffer.concat([table, ...datas.map((d) => d.ids)]);
}

// ---- build ---------------------------------------------------------------------------------------------------
ASSETS.forEach(patchAsset);
if (check) { fs.rmSync(tmp, { recursive: true, force: true }); console.log('OK check: ' + ASSETS.length + ' packages, every edit matched stock exactly once'); process.exit(0); }
const entries = storeEntries();
const u = (n) => { const x = Buffer.alloc(4); x.writeUInt32LE(n); return x; };
const mkHeader = (cidLE) => Buffer.concat([Buffer.from(cidLE, 'hex'), u(ASSETS.length), u(0), u(8), Buffer.from('000064c100000000', 'hex'),
  u(ASSETS.length), ...ASSETS.map((a) => Buffer.from(a.id, 'hex')), u(entries.length), entries, Buffer.alloc(8)]);
const raw = path.join(tmp, 'raw'); fs.mkdirSync(path.join(raw, 'chunks'), { recursive: true });
const chunkPaths = {};
for (const a of ASSETS) {
  chunkPaths[a.id + '00000002'] = '../../../Maine/Content/' + a.path + '.uasset';
  fs.writeFileSync(path.join(raw, 'chunks', a.id + '00000002'), a.data);
}
fs.writeFileSync(path.join(raw, 'manifest.json'), JSON.stringify({ chunk_paths: chunkPaths, version: 'PartitionSize', mount_point: '../../../' }));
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
console.log('container id ' + cid + ', header chunk ' + cidLE + '0000000a, ' + ASSETS.length + ' packages');

// ---- verify: retoc verify, header chunk id, every chunk listed once and read back as patched --------------------
run('verify', utoc);
const listing = run('list', utoc);
if (!listing.includes(cidLE + '0000000a')) fail('container header chunk id does not match container id');
for (const a of ASSETS) {
  if (listing.split(a.id + '00000002').length !== 2) fail(a.path + ': chunk not listed exactly once');
  const back = path.join(tmp, a.id + '.back'); run('get', utoc, a.id + '00000002', back);
  if (Buffer.compare(fs.readFileSync(back), a.data) !== 0) fail(a.path + ': chunk readback differs');
}
const hb = path.join(tmp, 'hdr.back'); run('get', utoc, cidLE + '0000000a', hb);
if (Buffer.compare(fs.readFileSync(hb), mkHeader(cidLE)) !== 0) fail('container header readback differs');
console.log('readback: ' + ASSETS.length + ' chunks + header identical to patched');
fs.rmSync(tmp, { recursive: true, force: true });
console.log('OK ' + path.join(out, name) + '.{pak,ucas,utoc}');
