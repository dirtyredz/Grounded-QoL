// text-icon.js - the door post's own name and icon: two English string-table entries and a new Texture2D package.
// Builds from stock UAssetGUI JSON (UE 4.27); used by doorpost.js (patch + read-back asserts).
const { assert, clone, same, one, prop, exportNamed, renameName, PASS } = require('./jsonutil');
const { MIP_SIZES, postIconMips } = require('./icon-art');

const NAME_ID = 90001; // far above the stock max (952) so a game update that appends ids cannot collide
const DESC_ID = 90002;
const NAME_TEXT = 'Wooden Post';
const DESC_TEXT = 'A single wooden post.';
const NEW_ENTRIES = [[NAME_ID, NAME_TEXT], [DESC_ID, DESC_TEXT]];
const BUILDINGS_TABLE = 'game/buildings';
const BUILDINGS_STRING_TABLE_ID = 22;

// ---- text: Text_enus / Text_en (StringTableBundleSet, one export) ------------------------------------------------
const tables = (doc) => prop(doc.Exports[0].Data, 'StringTables', 'text').Value;
const buildingsEntries = (doc) => {
  const t = one(tables(doc), ([k]) => k.Value === BUILDINGS_TABLE, `${BUILDINGS_TABLE} table`);
  return prop(t[1].Value, 'Entries', BUILDINGS_TABLE).Value;
};
const entryText = (e) => prop(e[1].Value, 'DefaultText', 'entry').Value;
const entryId = (e) => prop(e[1].Value, 'ID', 'entry').Value;

function makeText(stock) {
  const doc = clone(stock);
  const ent = buildingsEntries(doc);
  assert(ent.length > 100, `${BUILDINGS_TABLE}: ${ent.length} entries`);
  for (const [id] of NEW_ENTRIES) assert(!ent.some((e) => e[0].Value === id), `text id ${id} already exists`);
  const src = ent[0];
  for (const n of ['FemaleText', 'GenderNeutralText']) assert(prop(src[1].Value, n, 'entry').Value == null, `stock entry ${n} is not null`);
  for (const [id, text] of NEW_ENTRIES) {
    const c = clone(src);
    c[0].Value = id;
    prop(c[1].Value, 'ID', 'entry').Value = id;
    prop(c[1].Value, 'DefaultText', 'entry').Value = text;
    ent.push(c);
  }
  return doc;
}

function verifyText(what, stock, intended, back) {
  const s = buildingsEntries(stock), b = buildingsEntries(back);
  assert(b.length === s.length + 2, `${what}: ${b.length} ${BUILDINGS_TABLE} entries, stock ${s.length}`);
  assert(same(b.slice(0, s.length), s), `${what}: a stock ${BUILDINGS_TABLE} entry changed`);
  NEW_ENTRIES.forEach(([id, text], i) => {
    const e = b[s.length + i];
    assert(e[0].Value === id && entryId(e) === id && entryText(e) === text, `${what}: new entry ${i} is ${e[0].Value} "${entryText(e)}"`);
  });
  const rest = (doc) => tables(doc).filter(([k]) => k.Value !== BUILDINGS_TABLE);
  assert(same(rest(back), rest(stock)), `${what}: another string table changed`);
  assert(same(prop(back.Exports[0].Data, 'Hash', what), prop(stock.Exports[0].Data, 'Hash', what)), `${what}: Hash changed`);
  assert(same(buildingsEntries(intended), b), `${what}: ${BUILDINGS_TABLE} differs from the intended entries`);
  PASS(`${what}: ${s.length} stock ${BUILDINGS_TABLE} entries byte-equal + ${NAME_ID} "${NAME_TEXT}" and ${DESC_ID} "${DESC_TEXT}"; other tables and Hash unchanged`);
}

// ---- icon: Texture2D cloned from a stock icon, new DXT5 pixels ---------------------------------------------------
// Cooked mip table after 'PF_DXT5\0': FirstMip, NumMips, then per mip bCooked i32, flags u32, count i32, size i32,
// offset i64, payload (inline unless flag 0x100 = in the .ubulk), width/height/depth i32.
function mipTable(extras) {
  const b = Buffer.from(extras, 'base64');
  const at = b.indexOf(Buffer.from('PF_DXT5\0'));
  assert(at >= 0, 'icon: no PF_DXT5');
  let p = at + 8 + 8;
  assert(b.readInt32LE(at + 12) === 8, `icon: ${b.readInt32LE(at + 12)} mips, expected 8`);
  const mips = [];
  for (let m = 0; m < 8; m++) {
    const flags = b.readUInt32LE(p + 4), size = b.readInt32LE(p + 12);
    p += 24;
    const inline = !(flags & 0x100);
    mips.push({ size, inline, at: p });
    if (inline) p += size;
    mips[m].w = b.readInt32LE(p);
    mips[m].h = b.readInt32LE(p + 4);
    p += 12;
  }
  return { buf: b, mips };
}

function makeIcon(stock, stockName, newName, stockDoorBulk) {
  const doc = clone(stock);
  for (const n of doc.NameMap.filter((x) => x.includes(stockName))) renameName(doc, n, n.split(stockName).join(newName));
  assert(doc.FolderName.endsWith('/' + stockName), `icon FolderName ${doc.FolderName}`);
  doc.FolderName = doc.FolderName.split(stockName).join(newName);
  const ex = exportNamed(doc, stockName);
  ex.ObjectName = newName;
  const mipData = postIconMips(stockDoorBulk);
  const { buf, mips } = mipTable(ex.Extras);
  assert(same(mips.map((m) => m.size), MIP_SIZES) && same(mips.map((m) => m.w), [128, 64, 32, 16, 8, 4, 4, 4]) && mips.every((m) => m.w === m.h), `icon: stock mip table ${mips.map((m) => m.w + 'x' + m.h + ':' + m.size)}`);
  assert(!mips[0].inline && mips.slice(1).every((m) => m.inline), 'icon: stock mip 0 is not the only .ubulk mip');
  mips.forEach((m, i) => { if (m.inline) mipData[i].copy(buf, m.at); });
  ex.Extras = buf.toString('base64');
  assert(JSON.stringify(doc).split(stockName).length === 1, 'icon: a stock name survived the rename');
  return { doc, bulk: mipData[0] };
}

function verifyIcon(stock, intended, back, authoredMip0, bulkChunk, name) {
  assert(back.FolderName === intended.FolderName, `icon package ${back.FolderName}`);
  const ex = exportNamed(back, name);
  assert(same(ex.Data, stock.Exports[0].Data), 'icon texture properties differ from the stock icon (LODGroup/ImportedSize/...)');
  const b = mipTable(ex.Extras), i = mipTable(exportNamed(intended, name).Extras);
  assert(b.mips.length === 8 && b.mips.every((m) => m.w === [128, 64, 32, 16, 8, 4, 4, 4][b.mips.indexOf(m)] && m.w === m.h), `icon mips ${b.mips.map((m) => m.w + 'x' + m.h)}`);
  assert(same(b.mips.map((m) => m.size), MIP_SIZES), 'icon mip sizes');
  b.mips.forEach((m, k) => { if (m.inline) assert(b.buf.subarray(m.at, m.at + m.size).equals(i.buf.subarray(i.mips[k].at, i.mips[k].at + m.size)), `icon mip ${k} differs from the authored mip`); });
  assert(bulkChunk.equals(authoredMip0), 'icon BulkData chunk differs from the authored mip 0');
  PASS(`icon ${name}: PF_DXT5 128x128, 8 mips (${MIP_SIZES.join('/')} B), inline mips 1-7 equal the authored data, BulkData chunk (${bulkChunk.length} B) equals authored mip 0, texture properties equal the stock icon's`);
}

module.exports = { NAME_ID, DESC_ID, NAME_TEXT, BUILDINGS_STRING_TABLE_ID, makeText, verifyText, makeIcon, verifyIcon };
