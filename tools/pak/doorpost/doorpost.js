// doorpost.js - the zzDoorPost_P prototype: one jamb of the grass door frame as its own buildable in a pillar slot.
// Builds from STOCK UAssetGUI JSON only (UE 4.27). Plan: <workspace>/docs/plans/door-post.md (Chosen scope).
//   node doorpost.js assets                         stock assets to extract (Maine/Content-relative), one per line
//   node doorpost.js outputs                        packages written: <JsonLeaf>|<content path>, one per line
//   node doorpost.js patch <stockJson> <outJson>    baseline asserts on stock, then write the 10 patched JSON files + the icon .ubulk
//   node doorpost.js verify <stockJson> <readbackJson> --retoc <exe> --stock-utoc <utoc> --built-utoc <utoc> --work <dir> [--preview <png>]
//                                                   read-back asserts on the built container (JSON, text, icon, Zen import maps, Zen arcs)
//   node doorpost.js fix-arcs --retoc <exe> --stock-utoc <utoc> --built-utoc <utoc> --work <dir>
//                                                   after to-zen: reset external From=-1 arcs to stock, re-pack the container in place
// Every check throws; the process ends "ERROR ..." with exit 2 on the first failure.
const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const { assert, clone, same, one, prop, field, exportNamed, ensureName, renameName, PASS } = require('./jsonutil');
const ti = require('./text-icon');
const iconArt = require('./icon-art');

const ROW = 'DoorPostGrass';
const BB = 'Blueprints/Items/Buildings/BaseBuilding/';
const LD = 'LiteData/Blueprints/Items/Buildings/BaseBuilding/';
const DOORS = 'Art/Items/Buildings/TS_EXT/EXT_Doors/';
const TEXT = 'Exported/BaseGame/Localized/';
const ICONS = 'Blueprints/Items/Icons/';
const STOCK = {
  frameBp: BB + 'BP_Door_Frame_A',
  pillarBp: BB + 'BP_Pillar_Log',
  frameMesh: DOORS + 'TS_EXT_Door_Grass_A_Frame',
  frameLd: LD + 'LD_Door_Frame_A',
  buildings: 'Blueprints/Items/BuildingTables/Table_Buildings_FortBuilding',
  allBuildings: 'Blueprints/Items/Table_AllBuildings',
  recipes: 'Blueprints/Items/BuildingRecipesTables/Table_BuildingRecipes_FortBuilding',
  allRecipes: 'Blueprints/Items/Table_BuildingRecipes',
  textEnus: TEXT + 'enus/Text/Text_enus',
  textEn: TEXT + 'en/Text/Text_en',
  iconPillar: ICONS + 'ICO_TS_EXT_Pillar_Log_A', // clone base of the post icon
  iconDoor: ICONS + 'ICO_TS_EXT_2m_Wll_Door_A_Frame', // pixel source: its right jamb
};
const OUT = {
  postBp: BB + 'BP_Door_Post_A',
  postMesh: DOORS + 'TS_EXT_Door_Grass_A_Post',
  postLd: LD + 'LD_Door_Post_A',
  buildings: STOCK.buildings,
  allBuildings: STOCK.allBuildings,
  recipes: STOCK.recipes,
  allRecipes: STOCK.allRecipes,
  textEnus: STOCK.textEnus, // our two string-table entries (English; Text_en as insurance for the fallback layer)
  textEn: STOCK.textEn,
  postIcon: ICONS + 'ICO_TS_EXT_Door_Post_A',
};
const SHAPE = { from: BB + 'SHAPE_Wall', to: BB + 'SHAPE_Pillar' };
const game = (p) => '/Game/' + p;
const leaf = (p) => path.basename(p);
const objPath = (p, suffix = '') => game(p) + '.' + leaf(p) + suffix; // /Game/X/Y.Y[_C]

// Mesh material slots (validated against the geometry below): 0 left wrap, 1 right wrap (the rope ring), 2 lintel, 3 left jamb, 4 right jamb.
const KEEP_MATS = [4];
const DROP_MATS = [0, 1, 2, 3];
const LODS = 6;
const SECTIONS = 5;
// The building row copies the stock pillar's placement configuration (Cell slot, alternate None, Encouraged, vertical zoop).
const PILLAR_ROW = 'PillarLog';
// Name and description are our own string-table entries (ids 90001/90002 of table 22 = game/buildings), the icon our own package.
const STRING_IDS = { LocalizedDisplayName: ti.NAME_ID, LocalizedDescription: ti.DESC_ID };
const POST_ICON = objPath(OUT.postIcon);
const PLACEMENT_FIELDS = ['SlotType', 'bUseAlternateSlotType', 'AlternateSlotType', 'EmbedMode', 'PlacementOriginOffset', 'AttachedPlacementOffset'];
const GRID_FIELDS = ['bOverrideZoopAxes', 'bPermitZoopX', 'bPermitZoopY', 'bPermitZoopZ', 'bZoopAlternateRotationZ'];
// Import ids retoc to-zen appends even when the UNMODIFIED stock asset is converted (feasibility control runs,
// .tmp/post-feasibility/exp*): they are a to-zen trait, not our edits. Anything else beyond the expected map fails.
// They are the legacy imports retoc to-legacy adds for cross-package preload arcs (mesh: StaticMeshSocket_4 of the
// _Combined mesh). The BP's two appended ids are computed: the post LD's TeamComponent, then StaticMeshSocket_6 of the post mesh.
const TOZEN_APPENDED = {
  mesh: ['abb3e251724feafa'],
};
// Mesh exports the BP imports (stock: non-public sockets). to-zen must resolve them inside our container, so they are
// made RF_Public in the post mesh (the stock cook dropped these imports instead).
const BP_SOCKET_IMPORTS = ['StaticMeshSocket_6'];
const BOGUS_IMPORT = 'bb87456e1e092ef9'; // the corrupt "UnknownExport" hash (docs/GOTCHAS.md, Build)
const NULL_ID = 'ffffffffffffffff';

// ---- generic JSON helpers ----------------------------------------------------------------------------------------
const load = (dir, p) => JSON.parse(fs.readFileSync(path.join(dir, leaf(p) + '.json'), 'utf8'));
const countOf = (text, s) => text.split(s).length - 1;
const tableRows = (doc) => one(doc.Exports, (e) => e.Table, 'data table export').Table.Data;
const importIndex = (doc, pred, what) => {
  const m = doc.Imports.map((x, i) => [x, -i - 1]).filter(([x]) => pred(x));
  assert(m.length === 1, `${what}: ${m.length} imports, expected 1`);
  return m[0][1];
};
const imp = (doc, idx) => doc.Imports[-idx - 1];

// ---- mesh: cooked render data (LOD sections + position buffers) and convex hulls --------------------------------
const meshExport = (doc) => one(doc.Exports, (e) => e.ClassIndex < 0 && imp(doc, e.ClassIndex).ObjectName === 'StaticMesh', 'StaticMesh export');

// Locate every LOD's section table (stride 48: material, first index, triangles, min vertex, max vertex) and its
// position buffer (stride 12, count, stride 12, count). Sections must own contiguous, disjoint vertex ranges.
function locateLods(buf, nslots) {
  const lods = [];
  for (let o = 0; o + 64 < buf.length; o++) {
    const cnt = buf.readInt32LE(o);
    if (cnt < 1 || cnt > 12) continue;
    let fi = 0, vmax = -1, ok = true;
    const secs = [];
    for (let s = 0; s < cnt; s++) {
      const p = o + 4 + s * 48;
      if (p + 48 > buf.length) { ok = false; break; }
      const mat = buf.readInt32LE(p), first = buf.readUInt32LE(p + 4), tris = buf.readUInt32LE(p + 8);
      const mn = buf.readUInt32LE(p + 12), mx = buf.readUInt32LE(p + 16);
      if (mat < 0 || mat >= nslots || first !== fi || tris < 4 || mn !== vmax + 1 || mx < mn) { ok = false; break; }
      fi = first + tris * 3;
      vmax = mx;
      secs.push({ mat, tris, mn, mx });
    }
    if (!ok) continue;
    const q = o + 4 + cnt * 48;
    let pos = -1;
    for (let k = q; k < q + 64 && k + 16 <= buf.length; k++) {
      if (buf.readUInt32LE(k) === 12 && buf.readUInt32LE(k + 4) === vmax + 1 && buf.readUInt32LE(k + 8) === 12 && buf.readUInt32LE(k + 12) === vmax + 1) { pos = k + 16; break; }
    }
    if (pos < 0) continue;
    assert(pos + (vmax + 1) * 12 <= buf.length, `LOD at ${o}: position buffer runs past the render data`);
    lods.push({ at: o, secs, pos, verts: vmax + 1 });
  }
  return lods;
}
const vert = (buf, L, v) => [0, 1, 2].map((a) => buf.readFloatLE(L.pos + v * 12 + a * 4));
function bbox(buf, L, secs) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const s of secs) for (let v = s.mn; v <= s.mx; v++) vert(buf, L, v).forEach((x, a) => { lo[a] = Math.min(lo[a], x); hi[a] = Math.max(hi[a], x); });
  return { lo, hi };
}

// Validate the stock layout: 6 LODs, 5 sections each, every material once, and the geometry each material must have.
function meshLayout(doc, what) {
  const m = meshExport(doc);
  const buf = Buffer.from(m.Extras, 'base64');
  const nslots = prop(m.Data, 'StaticMaterials', what).Value.length;
  assert(nslots === SECTIONS, `${what}: ${nslots} material slots, expected ${SECTIONS}`);
  const lods = locateLods(buf, nslots);
  assert(lods.length === LODS, `${what}: ${lods.length} LODs found, expected ${LODS}`);
  lods.forEach((L, i) => {
    assert(L.secs.length === SECTIONS, `${what} LOD${i}: ${L.secs.length} sections`);
    assert(same(L.secs.map((s) => s.mat).sort(), [0, 1, 2, 3, 4]), `${what} LOD${i}: materials ${L.secs.map((s) => s.mat)}`);
    const box = (mat) => bbox(buf, L, L.secs.filter((s) => s.mat === mat));
    for (const mat of [1, 4]) assert(box(mat).lo[1] > 100, `${what} LOD${i}: material ${mat} is not on the +Y (kept) side`);
    for (const mat of [0, 3]) assert(box(mat).hi[1] < -100, `${what} LOD${i}: material ${mat} is not on the -Y side`);
    const lintel = box(2);
    assert(lintel.lo[1] < -100 && lintel.hi[1] > 100 && lintel.lo[2] > 200, `${what} LOD${i}: material 2 is not the lintel`);
    const jamb = box(4);
    assert(jamb.lo[2] < 10 && jamb.hi[2] > 250, `${what} LOD${i}: material 4 is not a full-height jamb`);
  });
  return { m, buf, lods };
}

function hulls(doc, what) {
  const bs = one(doc.Exports, (e) => e.ObjectName.startsWith('BodySetup'), `${what} BodySetup`);
  const elems = prop(prop(bs.Data, 'AggGeom', what).Value, 'ConvexElems', what).Value;
  assert(elems.length === 3, `${what}: ${elems.length} convex hulls, expected 3`);
  return elems.map((el) => {
    const pts = prop(el.Value, 'VertexData', what).Value.map((v) => v.Value[0].Value);
    const lo = ['X', 'Y', 'Z'].map((k) => Math.min(...pts.map((p) => Number(p[k]))));
    const hi = ['X', 'Y', 'Z'].map((k) => Math.max(...pts.map((p) => Number(p[k]))));
    const kind = lo[1] > 100 ? 'right' : hi[1] < -100 ? 'left' : lo[1] < -100 && hi[1] > 100 ? 'lintel' : '?';
    return { el, lo, hi, kind, enabled: prop(el.Value, 'CollisionEnabled', what) };
  });
}
function rightHull(hs, what) {
  assert(same(hs.map((h) => h.kind).sort(), ['left', 'lintel', 'right']), `${what}: hulls are ${hs.map((h) => h.kind)}`);
  return hs.find((h) => h.kind === 'right');
}
// Post axis: XY midpoint of the kept jamb's collision hull, in mesh space.
const postAxis = (stockMesh) => {
  const r = rightHull(hulls(stockMesh, 'stock mesh'), 'stock mesh');
  return [(r.lo[0] + r.hi[0]) / 2, (r.lo[1] + r.hi[1]) / 2];
};

function makeMesh(stock) {
  const doc = clone(stock);
  const from = STOCK.frameMesh, to = OUT.postMesh;
  renameName(doc, game(from), game(to));
  renameName(doc, leaf(from), leaf(to));
  assert(doc.FolderName === game(from), 'mesh FolderName is not the stock package');
  doc.FolderName = game(to);
  exportNamed(doc, leaf(from)).ObjectName = leaf(to);
  for (const n of BP_SOCKET_IMPORTS) {
    const e = exportNamed(doc, n);
    assert(e.ObjectFlags === 'RF_Transactional', `mesh ${n} flags ${e.ObjectFlags}`);
    e.ObjectFlags = 'RF_Public, RF_Transactional';
  }
  const left = JSON.stringify(doc).replace(/TS_EXT_Door_Grass_A_Frame_Combined/g, '');
  assert(countOf(left, 'TS_EXT_Door_Grass_A_Frame') === 0, 'mesh: a stock self-reference survived the rename');

  const { m, buf, lods } = meshLayout(doc, 'stock mesh');
  lods.forEach((L) => {
    const keep = L.secs.filter((s) => KEEP_MATS.includes(s.mat));
    const c = [0, 0, 0];
    let n = 0;
    for (const s of keep) for (let v = s.mn; v <= s.mx; v++) { vert(buf, L, v).forEach((x, a) => { c[a] += x; }); n++; }
    const centre = c.map((x) => x / n);
    for (const s of L.secs.filter((x) => DROP_MATS.includes(x.mat))) {
      for (let v = s.mn; v <= s.mx; v++) centre.forEach((x, a) => buf.writeFloatLE(x, L.pos + v * 12 + a * 4));
    }
  });
  m.Extras = buf.toString('base64');
  // the stock link to the merged TS_EXT_Door_Grass_A_Frame_Combined mesh (which still holds the frame and the rope) is cut
  const aud = prop(m.Data, 'AssetUserData', 'stock mesh');
  assert(aud.Value.length === 1, `stock mesh AssetUserData has ${aud.Value.length} entries`);
  aud.Value = [];

  const hs = hulls(doc, 'stock mesh');
  rightHull(hs, 'stock mesh');
  ensureName(doc, 'ECollisionEnabled::NoCollision');
  for (const h of hs) {
    assert(h.enabled.EnumValue === 'ECollisionEnabled::QueryAndPhysics', `stock hull ${h.kind}: ${h.enabled.EnumValue}`);
    if (h.kind !== 'right') h.enabled.EnumValue = 'ECollisionEnabled::NoCollision';
  }
  return doc;
}

// ---- lite data: renamed copy of LD_Door_Frame_A pointing at the post (its mesh and class) ------------------------------
function makeLd(stock) {
  const text = JSON.stringify(stock);
  assert(countOf(text, 'LD_Door_Post_A') === 0, 'stock LD already mentions LD_Door_Post_A');
  const doc = JSON.parse(text.split(leaf(STOCK.frameLd)).join(leaf(OUT.postLd)).split(leaf(STOCK.frameBp)).join(leaf(OUT.postBp)).split(leaf(STOCK.frameMesh)).join(leaf(OUT.postMesh)));
  assert(doc.FolderName === game(OUT.postLd), `LD FolderName ${doc.FolderName}`);
  // the BP imports the LD's TeamComponent (cross-package preload arc): to-zen needs it public, as for the mesh sockets
  const team = exportNamed(doc, 'TeamComponent');
  assert(team.ObjectFlags === 'RF_NoFlags', `LD TeamComponent flags ${team.ObjectFlags}`);
  team.ObjectFlags = 'RF_Public';
  const d = exportNamed(doc, leaf(OUT.postLd)).Data;
  assert(prop(d, 'BlueprintMesh', 'LD').Value.AssetPath.AssetName === objPath(OUT.postMesh), 'LD BlueprintMesh is not the post mesh');
  const cls = prop(d, 'Classes', 'LD').Value;
  assert(cls[0].Value.AssetPath.AssetName === objPath(OUT.postBp, '_C'), `LD Classes[0] is ${cls[0].Value.AssetPath.AssetName}`);
  assert(countOf(JSON.stringify(doc), 'Door_Frame_A') === 0 && countOf(JSON.stringify(doc), 'Grass_A_Frame') === 0, 'LD still names the frame');
  return doc;
}

// ---- blueprint: renamed copy of BP_Door_Frame_A on SHAPE_Pillar with the post mesh ------------------------------
function makeBp(stock, pillar, axis) {
  const stockText = JSON.stringify(stock);
  assert(countOf(JSON.stringify(stock.Imports), 'BP_Door_Frame_A') === 0, 'BP imports reference BP_Door_Frame_A');
  const from = leaf(STOCK.frameBp), to = leaf(OUT.postBp);
  assert(countOf(stockText, 'BP_Door_Post_A') === 0, 'stock BP already mentions BP_Door_Post_A');
  const doc = JSON.parse(stockText.split(from).join(to)); // package, class, CDO, ubergraph names and FolderName

  // retarget the mesh and shape imports (object + package); their names must not be used anywhere else
  const exportsText = JSON.stringify(doc.Exports);
  for (const [a, b] of [[STOCK.frameMesh, OUT.postMesh], [SHAPE.from, SHAPE.to], [STOCK.frameLd, OUT.postLd]]) {
    const obj = importIndex(doc, (x) => x.ObjectName === leaf(a), `BP import ${leaf(a)}`);
    const pkg = imp(doc, obj).OuterIndex;
    assert(pkg < 0 && imp(doc, pkg).ObjectName === game(a) && imp(doc, pkg).ClassName === 'Package', `BP import ${leaf(a)}: outer is not ${game(a)}`);
    assert(!exportsText.includes(`"${leaf(a)}"`) && !exportsText.includes(`"${game(a)}"`), `BP exports use the name ${leaf(a)}`);
    renameName(doc, leaf(a), leaf(b));
    renameName(doc, game(a), game(b));
    imp(doc, obj).ObjectName = leaf(b);
    imp(doc, pkg).ObjectName = game(b);
  }
  const meshImp = importIndex(doc, (x) => x.ObjectName === leaf(OUT.postMesh), 'BP post mesh import');
  const fromMesh = doc.Imports.filter((x) => x.OuterIndex === meshImp).map((x) => x.ObjectName);
  assert(same(fromMesh, BP_SOCKET_IMPORTS), `BP imports from the mesh: ${fromMesh}`);

  const cdo = exportNamed(doc, `Default__${to}_C`).Data;
  const pcdo = exportNamed(pillar, `Default__${leaf(STOCK.pillarBp)}_C`).Data;
  const row = field(cdo, 'BuildingData.RowName', 'BP CDO');
  assert(row.Value === 'DoorFrame', `BP BuildingData.RowName is ${row.Value}`);
  row.Value = ROW;
  ensureName(doc, ROW);
  const inst = prop(cdo, 'bCanBeInstanced', 'BP CDO');
  assert(inst.Value === true, 'stock bCanBeInstanced is not true');
  inst.Value = false;
  assert(prop(cdo, 'bAutoPlacementLocations', 'BP CDO').Value === true, 'stock bAutoPlacementLocations is not true');
  // placement sockets follow the shape: take the stock pillar's (its 150 cm square) instead of the wall line
  for (const n of ['PlacementSocketLocations', 'PlacementSocketCenterOffset']) {
    prop(cdo, n, 'BP CDO').Value = clone(prop(pcdo, n, 'pillar CDO').Value);
  }
  // origin-centred post: the kept jamb's axis lands on the component (= actor) origin; Z unchanged
  const comp = exportNamed(doc, 'Building_GEN_VARIABLE').Data;
  assert(imp(doc, prop(comp, 'StaticMesh', 'Building').Value).ObjectName === leaf(OUT.postMesh), 'Building.StaticMesh is not the post mesh');
  const loc = prop(comp, 'RelativeLocation', 'Building').Value[0].Value;
  loc.X = -axis[0];
  loc.Y = -axis[1];
  assert(imp(doc, prop(cdo, 'Shape', 'BP CDO').Value).ObjectName === leaf(SHAPE.to), 'BP Shape is not SHAPE_Pillar');
  return doc;
}

// ---- tables: one new row each, cloned from DoorFrame ------------------------------------------------------------
function softPath(p, s) {
  p.Value.AssetPath.AssetName = s;
}
function addBuildingRow(stock) {
  const doc = clone(stock);
  const rows = tableRows(doc);
  assert(!rows.some((r) => r.Name === ROW), `${ROW} already in the building table`);
  const src = one(rows, (r) => r.Name === 'DoorFrame', 'building row DoorFrame');
  const pil = one(rows, (r) => r.Name === PILLAR_ROW, `building row ${PILLAR_ROW}`);
  const row = clone(src);
  row.Name = ROW;
  const actor = field(row.Value, 'PlacementData.Actor', ROW);
  assert(actor.Value.AssetPath.AssetName === objPath(STOCK.frameBp, '_C'), `DoorFrame actor is ${actor.Value.AssetPath.AssetName}`);
  softPath(actor, objPath(OUT.postBp, '_C'));
  softPath(field(row.Value, 'ModelViewerMeshOverride', ROW), objPath(OUT.postMesh));
  assert(field(row.Value, 'PlacementData.ActorFlipped', ROW).Value.AssetPath.AssetName === 'None', 'DoorFrame has a flipped actor');
  const copy = (group, names) => {
    const dst = field(row.Value, group, ROW).Value, srcv = field(pil.Value, group, PILLAR_ROW).Value;
    for (const n of names) dst[dst.indexOf(prop(dst, n, ROW))] = clone(prop(srcv, n, PILLAR_ROW));
  };
  copy('PlacementData', PLACEMENT_FIELDS);
  copy('GridPlacementData', GRID_FIELDS);
  for (const n of Object.keys(STRING_IDS)) {
    assert(field(row.Value, n + '.StringTableID', ROW).Value === ti.BUILDINGS_STRING_TABLE_ID, `DoorFrame ${n} is not in string table ${ti.BUILDINGS_STRING_TABLE_ID}`);
    field(row.Value, n + '.StringID', ROW).Value = STRING_IDS[n];
  }
  softPath(field(row.Value, 'Icon', ROW), POST_ICON);
  rows.splice(rows.indexOf(src) + 1, 0, row);
  for (const s of [ROW, objPath(OUT.postBp, '_C'), game(OUT.postBp), objPath(OUT.postMesh), game(OUT.postMesh), POST_ICON]) ensureName(doc, s);
  return doc;
}
function addRecipeRow(stock) {
  const doc = clone(stock);
  const rows = tableRows(doc);
  assert(!rows.some((r) => r.Name === ROW), `${ROW} already in the recipe table`);
  const src = one(rows, (r) => r.Name === 'DoorFrame', 'recipe row DoorFrame');
  const row = clone(src);
  row.Name = ROW;
  const b = field(row.Value, 'Building.RowName', ROW);
  assert(b.Value === 'DoorFrame', `DoorFrame recipe builds ${b.Value}`);
  b.Value = ROW;
  // own menu tile: the MetaBuilding of a stock recipe that has none
  const noMeta = rows.find((r) => ['Building', 'Variant'].every((k) => field(r.Value, `MetaBuilding.${k}.RowName`, r.Name).Value === 'None'));
  assert(noMeta, 'no stock recipe without a meta-building');
  const mb = field(row.Value, 'MetaBuilding', ROW);
  mb.Value = clone(field(noMeta.Value, 'MetaBuilding', noMeta.Name).Value);
  const vis = field(row.Value, 'Visibility', ROW);
  assert(vis.Value === 'ERecipeVisibility::RecipeRequired', `DoorFrame visibility ${vis.Value}`);
  vis.Value = 'ERecipeVisibility::Visible';
  const req = field(row.Value, 'Requirements', ROW);
  req.Value = req.Value.filter((r) => field(r.Value, 'Item.RowName', 'requirement').Value === 'Log');
  assert(req.Value.length === 1, 'DoorFrame recipe has no single Log (weed stem) requirement');
  prop(req.Value[0].Value, 'ItemCount', 'requirement').Value = 1;
  rows.splice(rows.indexOf(src) + 1, 0, row);
  for (const s of [ROW, 'ERecipeVisibility::Visible']) ensureName(doc, s);
  return doc;
}

// ---- patch: stock JSON -> the 10 package JSON files --------------------------------------------------------------
function build(stockDir) {
  const s = Object.fromEntries(Object.entries(STOCK).map(([k, p]) => [k, load(stockDir, p)]));
  s.iconDoorBulk = fs.readFileSync(path.join(stockDir, leaf(STOCK.iconDoor) + '.ubulk'));
  const axis = postAxis(s.frameMesh);
  const icon = ti.makeIcon(s.iconPillar, leaf(STOCK.iconPillar), leaf(OUT.postIcon), s.iconDoorBulk);
  return {
    axis,
    iconBulk: icon.bulk,
    docs: {
      textEnus: ti.makeText(s.textEnus),
      textEn: ti.makeText(s.textEn),
      postIcon: icon.doc,
      postMesh: makeMesh(s.frameMesh),
      postLd: makeLd(s.frameLd),
      postBp: makeBp(s.frameBp, s.pillarBp, axis),
      buildings: addBuildingRow(s.buildings),
      allBuildings: addBuildingRow(s.allBuildings),
      recipes: addRecipeRow(s.recipes),
      allRecipes: addRecipeRow(s.allRecipes),
    },
    stock: s,
  };
}
function patch(stockDir, outDir) {
  const { axis, docs, iconBulk } = build(stockDir);
  fs.mkdirSync(outDir, { recursive: true });
  for (const [k, doc] of Object.entries(docs)) {
    fs.writeFileSync(path.join(outDir, leaf(OUT[k]) + '.json'), JSON.stringify(doc));
    console.log(`patched ${OUT[k]}`);
  }
  fs.writeFileSync(path.join(outDir, leaf(OUT.postIcon) + '.ubulk'), iconBulk);
  console.log(`post axis (kept jamb hull XY midpoint): ${axis.map((x) => x.toFixed(3)).join(', ')} -> Building.RelativeLocation ${(-axis[0]).toFixed(3)}, ${(-axis[1]).toFixed(3)}`);
}

// ---- verify: read-back of the built container ------------------------------------------------------------------
const near = (a, b) => Math.abs(a - b) < 1e-3;

function verifyMesh(stock, back) {
  assert(back.FolderName === game(OUT.postMesh), `mesh package ${back.FolderName}`);
  assert(meshExport(back).ObjectName === leaf(OUT.postMesh), 'mesh export name');
  const s = meshLayout(stock, 'stock mesh');
  const b = meshExport(back);
  const bb = Buffer.from(b.Extras, 'base64');
  assert(bb.length === s.buf.length, 'mesh render data size changed');
  const lods = locateLods(bb, SECTIONS);
  assert(lods.length === LODS && lods.every((L, i) => L.pos === s.lods[i].pos && same(L.secs, s.lods[i].secs)), 'mesh LOD/section layout differs from stock');
  const allowed = new Uint8Array(bb.length);
  lods.forEach((L, i) => {
    const kept = L.secs.filter((x) => KEEP_MATS.includes(x.mat));
    for (const sec of kept) for (let v = sec.mn; v <= sec.mx; v++) assert(same(vert(bb, L, v), vert(s.buf, L, v)), `LOD${i}: kept vertex ${v} moved`);
    const box = bbox(s.buf, L, kept);
    for (const sec of L.secs.filter((x) => DROP_MATS.includes(x.mat))) {
      const p0 = vert(bb, L, sec.mn);
      assert(p0.every((x, a) => x >= box.lo[a] && x <= box.hi[a]), `LOD${i} material ${sec.mat}: collapse point outside the kept jamb`);
      for (let v = sec.mn; v <= sec.mx; v++) assert(same(vert(bb, L, v), p0), `LOD${i} material ${sec.mat}: vertex ${v} not collapsed`);
      allowed.fill(1, L.pos + sec.mn * 12, L.pos + (sec.mx + 1) * 12);
    }
  });
  for (let i = 0; i < bb.length; i++) assert(bb[i] === s.buf[i] || allowed[i], `render byte ${i} changed outside the collapsed position ranges`);
  PASS(`mesh: ${LODS} LODs x ${SECTIONS} sections, materials ${DROP_MATS} collapsed into the kept jamb, materials ${KEEP_MATS} and every other render byte stock`);
  const hs = hulls(back, 'built mesh');
  for (const h of hs) {
    const want = h.kind === 'right' ? 'ECollisionEnabled::QueryAndPhysics' : 'ECollisionEnabled::NoCollision';
    assert(h.enabled.EnumValue === want, `hull ${h.kind}: ${h.enabled.EnumValue}, want ${want}`);
  }
  rightHull(hs, 'built mesh');
  assert(prop(b.Data, 'AssetUserData', 'built mesh').Value.length === 0, 'built mesh still has AssetUserData (the CombinedMesh link)');
  PASS('mesh: AssetUserData empty (no CombinedMesh link); right jamb hull QueryAndPhysics, lintel and left jamb hulls NoCollision');
}

// The read-back to-legacy sees only global + our container, so an import into any other package comes back as an
// UnknownExport / /Engine/UnknownPackage placeholder (with its own placeholder outer appended) and to-legacy appends
// the imports it can name, i.e. packages in our container. Names are checked here; ids are checked by verifyZen.
const PLACEHOLDER = new Set(['UnknownExport', '/Engine/UnknownPackage']);
function verifyBpImports(intended, back) {
  const n = intended.Imports.length;
  assert(back.Imports.length >= n, `BP read back ${back.Imports.length} imports, intended ${n}`);
  intended.Imports.forEach((x, i) => {
    const y = back.Imports[i];
    assert(same(x, y) || PLACEHOLDER.has(y.ObjectName), `BP import ${-(i + 1)}: read back ${y.ObjectName}, intended ${x.ObjectName}`);
  });
  const ours = new Set(Object.values(OUT).flatMap((p) => [game(p), leaf(p)]).concat(BP_SOCKET_IMPORTS, ['TeamComponent']));
  const extra = back.Imports.slice(n).filter((y) => !PLACEHOLDER.has(y.ObjectName));
  assert(extra.every((y) => ours.has(y.ObjectName)), `BP read back named imports outside our container: ${extra.map((y) => y.ObjectName)}`);
  return back.Imports.length - n - extra.length;
}
const refIs = (intended, back, ref, name) => ref < 0 && imp(intended, ref).ObjectName === name && [name, 'UnknownExport'].includes(imp(back, ref).ObjectName);

function verifyBp(stockDocs, intended, back, axis) {
  const text = JSON.stringify(back);
  assert(countOf(text, 'BP_Door_Frame_A') === 0, 'BP still names BP_Door_Frame_A');
  assert(countOf(text, 'LD_Door_Frame_A') === 0, 'BP still names LD_Door_Frame_A');
  assert(back.FolderName === game(OUT.postBp), `BP package ${back.FolderName}`);
  for (const n of [`${leaf(OUT.postBp)}_C`, `Default__${leaf(OUT.postBp)}_C`, `ExecuteUbergraph_${leaf(OUT.postBp)}`]) exportNamed(back, n);
  const placeholders = verifyBpImports(intended, back);
  const cdo = exportNamed(back, `Default__${leaf(OUT.postBp)}_C`).Data;
  assert(refIs(intended, back, prop(cdo, 'Shape', 'CDO').Value, leaf(SHAPE.to)), 'BP Shape does not reference the SHAPE_Pillar import');
  assert(refIs(intended, back, prop(cdo, 'LiteData', 'CDO').Value, leaf(OUT.postLd)), 'BP LiteData does not reference the LD_Door_Post_A import');
  assert(field(cdo, 'BuildingData.RowName', 'CDO').Value === ROW, 'BP row name');
  assert(prop(cdo, 'bCanBeInstanced', 'CDO').Value === false, 'BP bCanBeInstanced');
  const pcdo = exportNamed(stockDocs.pillarBp, `Default__${leaf(STOCK.pillarBp)}_C`).Data;
  for (const n of ['PlacementSocketLocations', 'PlacementSocketCenterOffset']) assert(same(prop(cdo, n, 'CDO').Value, prop(pcdo, n, 'pillar').Value), `BP ${n} differs from the pillar's`);
  const comp = exportNamed(back, 'Building_GEN_VARIABLE').Data;
  assert(refIs(intended, back, prop(comp, 'StaticMesh', 'Building').Value, leaf(OUT.postMesh)), 'Building.StaticMesh does not reference the post mesh import');
  const loc = prop(comp, 'RelativeLocation', 'Building').Value[0].Value;
  const stockLoc = prop(exportNamed(stockDocs.frameBp, 'Building_GEN_VARIABLE').Data, 'RelativeLocation', 'stock Building').Value[0].Value;
  assert(near(Number(loc.X), -axis[0]) && near(Number(loc.Y), -axis[1]) && Number(loc.Z) === Number(stockLoc.Z), `RelativeLocation ${loc.X},${loc.Y},${loc.Z}`);
  const r = rightHull(hulls(stockDocs.frameMesh, 'stock mesh'), 'stock mesh');
  assert(near((r.lo[0] + r.hi[0]) / 2 + Number(loc.X), 0) && near((r.lo[1] + r.hi[1]) / 2 + Number(loc.Y), 0), 'kept jamb axis is not on the actor origin');
  PASS(`BP: imports match the intended ${intended.Imports.length} by name or out-of-container placeholder (+${placeholders} placeholder outers, only our packages named); BP_Door_Post_A_C, row ${ROW}, LiteData LD_Door_Post_A, SHAPE_Pillar, post mesh, not instanced, pillar sockets, jamb axis on the origin (RelativeLocation ${Number(loc.X).toFixed(3)}, ${Number(loc.Y).toFixed(3)}, ${loc.Z})`);
}

// The post LD must equal the stock LD with exactly the intended edits (renamed package/export, post mesh, post BP class).
function verifyLd(stock, intended, back) {
  assert(back.FolderName === game(OUT.postLd), `LD package ${back.FolderName}`);
  const d = exportNamed(back, leaf(OUT.postLd)).Data;
  assert(prop(d, 'BlueprintMesh', 'LD').Value.AssetPath.AssetName === objPath(OUT.postMesh), 'LD BlueprintMesh is not the post mesh');
  const cls = prop(d, 'Classes', 'LD').Value.map((c) => c.Value.AssetPath.AssetName);
  const sCls = prop(exportNamed(stock, leaf(STOCK.frameLd)).Data, 'Classes', 'stock LD').Value.map((c) => c.Value.AssetPath.AssetName);
  assert(cls[0] === objPath(OUT.postBp, '_C') && same(cls.slice(1), sCls.slice(1)), `LD Classes ${cls}`);
  assert(same(exportNamed(back, leaf(OUT.postLd)).Data, exportNamed(intended, leaf(OUT.postLd)).Data), 'LD data differs from the intended data');
  assert(countOf(JSON.stringify(back), 'Door_Frame_A') === 0 && countOf(JSON.stringify(back), 'Grass_A_Frame') === 0, 'LD still names the frame');
  PASS(`LD ${leaf(OUT.postLd)}: BlueprintMesh = post mesh, Classes[0] = BP_Door_Post_A_C then the stock ancestry, no frame name`);
}

function verifyTable(key, stock, expected, back) {
  const s = tableRows(stock), e = tableRows(expected), b = tableRows(back);
  assert(b.length === s.length + 1, `${leaf(OUT[key])}: ${b.length} rows, stock ${s.length}`);
  const stockNames = s.map((r) => r.Name);
  assert(same(b.map((r) => r.Name).filter((n) => n !== ROW), stockNames), `${leaf(OUT[key])}: stock rows reordered or renamed`);
  for (const r of s) assert(same(b.find((x) => x.Name === r.Name), r), `${leaf(OUT[key])}: stock row ${r.Name} changed`);
  const at = b.findIndex((r) => r.Name === ROW);
  assert(b[at - 1].Name === 'DoorFrame', `${leaf(OUT[key])}: ${ROW} is not right after DoorFrame`);
  assert(same(b[at], e.find((r) => r.Name === ROW)), `${leaf(OUT[key])}: ${ROW} differs from the intended row`);
  const row = b[at].Value;
  if (key === 'buildings' || key === 'allBuildings') {
    assert(field(row, 'PlacementData.Actor', ROW).Value.AssetPath.AssetName === objPath(OUT.postBp, '_C'), 'row actor');
    assert(field(row, 'ModelViewerMeshOverride', ROW).Value.AssetPath.AssetName === objPath(OUT.postMesh), 'row model-viewer mesh');
    const want = { SlotType: 'EBuildingSlotType::Cell', bUseAlternateSlotType: true, AlternateSlotType: 'EBuildingSlotType::None', EmbedMode: 'EBuildingGroundEmbedMode::Encouraged' };
    for (const [k, v] of Object.entries(want)) assert(field(row, 'PlacementData.' + k, ROW).Value === v, `row PlacementData.${k}`);
    assert(field(row, 'GridPlacementData.bPermitZoopZ', ROW).Value === true && field(row, 'GridPlacementData.bOverrideZoopAxes', ROW).Value === true, 'row zoop');
    for (const [n, id] of Object.entries(STRING_IDS)) {
      assert(field(row, n + '.StringID', ROW).Value === id && field(row, n + '.StringTableID', ROW).Value === ti.BUILDINGS_STRING_TABLE_ID, `row ${n} string id`);
    }
    assert(field(row, 'Icon', ROW).Value.AssetPath.AssetName === POST_ICON, 'row icon is not ICO_TS_EXT_Door_Post_A');
    PASS(`${leaf(OUT[key])}: ${s.length} stock rows unchanged + ${ROW} (actor BP_Door_Post_A_C, Cell slot, alternate None, Encouraged, vertical zoop, name "Wooden Post" (string 90001/90002 of table 22), icon ICO_TS_EXT_Door_Post_A)`);
  } else {
    assert(field(row, 'Building.RowName', ROW).Value === ROW, 'recipe Building.RowName');
    assert(field(row, 'Visibility', ROW).Value === 'ERecipeVisibility::Visible', 'recipe visibility');
    assert(field(row, 'MetaBuilding.Building.RowName', ROW).Value === 'None', 'recipe meta-building');
    assert(field(row, 'CategoryTag.TagName', ROW).Value === 'Recipe.Building.Structure.Passages', 'recipe category');
    const req = field(row, 'Requirements', ROW).Value;
    assert(req.length === 1 && field(req[0].Value, 'Item.RowName', 'req').Value === 'Log' && prop(req[0].Value, 'ItemCount', 'req').Value === 1, 'recipe cost is not 1 Log (weed stem)');
    PASS(`${leaf(OUT[key])}: ${s.length} stock rows unchanged + ${ROW} (builds ${ROW}, Visible, no meta-building, Passages, 1 Log = weed stem, no rope)`);
  }
}

function verifyIcon(o, stock, docs, backDir) {
  const name = leaf(OUT.postIcon);
  const chunk = bulkChunk(o.retoc, o.builtUtoc, OUT.postIcon, path.join(o.work, 'icon_bulk.bin'));
  ti.verifyIcon(stock.iconPillar, docs.postIcon, load(backDir, OUT.postIcon), o.iconBulk, chunk, name);
  if (o.preview) {
    fs.mkdirSync(path.dirname(o.preview), { recursive: true });
    fs.writeFileSync(o.preview, iconArt.previewPng(chunk));
    console.log(`icon preview: ${o.preview}`);
  }
}

// ---- Zen import maps: built chunk vs stock chunk + the explicit changes ------------------------------------------
function zenChunk(b) {
  const u32 = (o) => b.readUInt32LE(o);
  const nameOff = u32(24), hashSize = u32(36), importOff = u32(40), exportOff = u32(44), bundlesOff = u32(48);
  const names = [];
  let o = nameOff;
  for (let i = 0; i < (hashSize - 8) / 8; i++) {
    let n = b.readInt16BE(o);
    o += 2;
    if (n < 0) { n = -n; names.push(b.toString('utf16le', o, o + 2 * n)); o += 2 * n; } else { names.push(b.toString('latin1', o, o + n)); o += n; }
  }
  const hex = (x) => x.toString(16).padStart(16, '0');
  const imports = [];
  for (let p = importOff; p < exportOff; p += 8) imports.push(hex(b.readBigUInt64LE(p)));
  const exports = [];
  for (let p = exportOff; p < bundlesOff; p += 72) exports.push({ name: names[u32(p + 16)] + (u32(p + 20) ? '_' + (u32(p + 20) - 1) : ''), id: hex(b.readBigUInt64LE(p + 56)) });
  return { imports, exports };
}
function retocRun(retoc, args) {
  const r = cp.spawnSync(retoc, args, { encoding: 'utf8', maxBuffer: 1 << 28 });
  assert(r.status === 0, `retoc ${args[0]} failed: ${r.stderr || r.stdout}`);
  return r.stdout;
}
function chunkIds(retoc, utoc) {
  const ids = {};
  for (const line of retocRun(retoc, ['list', '--path', utoc]).split(/\r?\n/)) {
    const m = line.match(/\s([0-9a-f]{24})\s+ExportBundleData\s+\.\.\/\.\.\/\.\.\/Maine\/Content\/(.+)\.uasset\s*$/);
    if (m) ids[m[2]] = m[1];
  }
  return ids;
}
function bulkChunk(retoc, utoc, rel, dest) {
  const re = /\s([0-9a-f]{24})\s+BulkData\s+\.\.\/\.\.\/\.\.\/Maine\/Content\/(.+)\.ubulk\s*$/;
  const id = retocRun(retoc, ['list', '--path', utoc]).split(/\r?\n/).map((l) => l.match(re)).find((m) => m && m[2] === rel);
  assert(id, `no BulkData chunk for ${rel}`);
  retocRun(retoc, ['get', utoc, id[1], dest]);
  return fs.readFileSync(dest);
}
function verifyZen(o) {
  fs.mkdirSync(o.work, { recursive: true });
  const stockIds = chunkIds(o.retoc, o.stockUtoc), builtIds = chunkIds(o.retoc, o.builtUtoc);
  assert(same(Object.keys(builtIds).sort(), Object.values(OUT).sort()), `built container packages: ${Object.keys(builtIds).join(', ')}`);
  const get = (utoc, ids, p, tag) => {
    assert(ids[p], `no chunk for ${p}`);
    const f = path.join(o.work, tag + '_' + leaf(p) + '.bin');
    retocRun(o.retoc, ['get', utoc, ids[p], f]);
    return zenChunk(fs.readFileSync(f));
  };
  const stock = (p) => get(o.stockUtoc, stockIds, p, 'stock');
  const built = (p) => get(o.builtUtoc, builtIds, p, 'built');
  const exportId = (z, name) => one(z.exports, (e) => e.name === name, `zen export ${name}`).id;
  const check = (what, got, want) => {
    assert(!got.includes(BOGUS_IMPORT), `${what}: bogus UnknownExport import hash`);
    assert(same(got, want), `${what}: import map differs from expected\n  got  ${got.join(' ')}\n  want ${want.join(' ')}`);
  };
  for (const k of ['buildings', 'allBuildings', 'recipes', 'allRecipes']) {
    const s = stock(STOCK[k]).imports;
    check(leaf(OUT[k]), built(OUT[k]).imports, s);
    PASS(`zen ${leaf(OUT[k])}: import map identical to stock (${s.length})`);
  }
  const sMesh = stock(STOCK.frameMesh), bMesh = built(OUT.postMesh);
  check(leaf(OUT.postMesh), bMesh.imports, [...sMesh.imports, ...TOZEN_APPENDED.mesh]);
  const stockMeshId = exportId(sMesh, leaf(STOCK.frameMesh)), postMeshId = exportId(bMesh, leaf(OUT.postMesh));
  assert(stockMeshId !== postMeshId, 'post mesh has the stock frame mesh object id');
  PASS(`zen ${leaf(OUT.postMesh)}: stock imports (${sMesh.imports.length}) + to-zen trait ${TOZEN_APPENDED.mesh}; new object id ${postMeshId}`);
  const sLd = stock(STOCK.frameLd), bLd = built(OUT.postLd);
  check(leaf(OUT.postLd), bLd.imports, sLd.imports);
  const stockLdId = exportId(sLd, leaf(STOCK.frameLd)), postLdId = exportId(bLd, leaf(OUT.postLd));
  assert(stockLdId !== postLdId, 'post LD has the stock LD object id');
  PASS(`zen ${leaf(OUT.postLd)}: import map identical to stock LD (${sLd.imports.length}); new object id ${postLdId}`);
  const sBp = stock(STOCK.frameBp), bBp = built(OUT.postBp);
  const swap = {
    [stockMeshId]: postMeshId,
    [stockLdId]: postLdId,
    [exportId(stock(SHAPE.from), leaf(SHAPE.from))]: exportId(stock(SHAPE.to), leaf(SHAPE.to)),
  };
  assert(Object.keys(swap).every((id) => sBp.imports.filter((x) => x === id).length === 1), 'stock BP does not import the frame mesh, frame LD and SHAPE_Wall exactly once');
  check(leaf(OUT.postBp), bBp.imports, [...sBp.imports.map((x) => swap[x] || x), exportId(bLd, 'TeamComponent'), ...BP_SOCKET_IMPORTS.map((n) => exportId(bMesh, n))]);
  const sIds = new Set(sBp.exports.map((e) => e.id).filter((x) => x !== NULL_ID));
  assert(bBp.exports.every((e) => e.id === NULL_ID || !sIds.has(e.id)), 'BP exports reuse stock BP_Door_Frame_A object ids');
  for (const [k, from] of [['textEnus', 'textEnus'], ['textEn', 'textEn'], ['postIcon', 'iconPillar']]) {
    const s = stock(STOCK[from]).imports;
    check(leaf(OUT[k]), built(OUT[k]).imports, s);
    PASS(`zen ${leaf(OUT[k])}: import map identical to stock ${leaf(STOCK[from])} (${s.length}), no package arcs checked in verifyArcs`);
  }
  const iconBulk = bulkChunk(o.retoc, o.builtUtoc, OUT.postIcon, path.join(o.work, 'built_icon.ubulk'));
  assert(iconBulk.equals(o.iconBulk), 'icon BulkData chunk differs from the authored mip 0');
  PASS(`zen ${leaf(OUT.postIcon)}: BulkData chunk ${iconBulk.length} B equals the authored mip 0`);
  PASS(`zen ${leaf(OUT.postBp)}: stock imports (${sBp.imports.length}) with frame mesh -> post mesh, frame LD -> post LD and SHAPE_Wall -> SHAPE_Pillar, + post LD TeamComponent + post mesh ${BP_SOCKET_IMPORTS}; object ids all new`);
}

// ---- Zen graph data: external arcs must match stock ---------------------------------------------------------------
// retoc to-zen rewrites every external arc From from the stock 0 to -1 (wait for the whole package), which makes a
// load-order cycle Table_AllItems.b1 <-> Table_BuildingRecipes.b0 (docs/GOTCHAS.md). fixArcs puts stock's From back.
const STOCK_OF = { textEnus: 'textEnus', textEn: 'textEn', postIcon: 'iconPillar', postBp: 'frameBp', postMesh: 'frameMesh', postLd: 'frameLd', buildings: 'buildings', allBuildings: 'allBuildings', recipes: 'recipes', allRecipes: 'allRecipes' };
const le = (h) => h.match(/../g).reverse().join('');
function zenArcs(b) { // imported-package arcs of the graph data: [{ id (u64 as read LE), pos (of From), from, to }]
  const u32 = (o) => b.readUInt32LE(o);
  const arcs = [];
  let g = u32(52);
  const n = u32(g);
  g += 4;
  for (let i = 0; i < n; i++) {
    const id = b.readBigUInt64LE(g).toString(16).padStart(16, '0');
    const count = u32(g + 8);
    g += 12;
    for (let j = 0; j < count; j++, g += 8) arcs.push({ id, pos: g, from: b.readInt32LE(g), to: u32(g + 4) });
  }
  return arcs;
}
// per package: the Zen arcs of every built chunk, the stock From of each external package, and our own package ids
function arcContext(o, tmp) {
  const stockIds = chunkIds(o.retoc, o.stockUtoc), builtIds = chunkIds(o.retoc, o.builtUtoc);
  const own = new Set(Object.values(builtIds).map((c) => le(c.slice(0, 16))));
  const pkgs = Object.keys(OUT).map((k) => {
    const sf = path.join(tmp, 'stockarc_' + leaf(STOCK[STOCK_OF[k]]) + '.bin');
    retocRun(o.retoc, ['get', o.stockUtoc, stockIds[STOCK[STOCK_OF[k]]], sf]);
    const stockFrom = {};
    for (const a of zenArcs(fs.readFileSync(sf))) (stockFrom[a.id] = stockFrom[a.id] || new Set()).add(a.from);
    return { key: k, chunk: builtIds[OUT[k]], stockFrom };
  });
  return { own, pkgs };
}
// stock From for an external package; a package stock never imported (swapped or to-zen added) takes the stock-wide value
function wantFrom(stockFrom, id) {
  const all = new Set(Object.values(stockFrom).flatMap((s) => [...s]));
  assert(all.size === 1 && !all.has(-1), `stock external arcs are not uniform: ${[...all]}`);
  const s = stockFrom[id];
  assert(!s || (s.size === 1 && !s.has(-1)), `stock arcs for ${id} are not a single From`);
  return s ? [...s][0] : [...all][0];
}
function fixArcs(o) {
  const tmp = path.join(o.work, 'fixarcs');
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.mkdirSync(tmp, { recursive: true });
  const ctx = arcContext(o, tmp);
  const raw = path.join(tmp, 'raw');
  retocRun(o.retoc, ['unpack-raw', o.builtUtoc, raw]);
  let fixed = 0;
  for (const p of ctx.pkgs) {
    const f = path.join(raw, 'chunks', p.chunk), b = fs.readFileSync(f);
    for (const a of zenArcs(b)) {
      if (ctx.own.has(a.id) || a.from !== -1) continue;
      b.writeInt32LE(wantFrom(p.stockFrom, a.id), a.pos);
      fixed++;
    }
    fs.writeFileSync(f, b);
  }
  const name = path.basename(o.builtUtoc, '.utoc'), outDir = path.join(tmp, 'packed');
  fs.mkdirSync(outDir);
  retocRun(o.retoc, ['pack-raw', raw, path.join(outDir, name + '.utoc')]);
  const cidOf = (u) => retocRun(o.retoc, ['info', u]).match(/FIoContainerId\(([0-9a-f]+)\)/)[1];
  assert(cidOf(path.join(outDir, name + '.utoc')) === cidOf(o.builtUtoc), 'container id changed by re-pack');
  for (const x of ['ucas', 'utoc']) fs.copyFileSync(path.join(outDir, name + '.' + x), path.join(path.dirname(o.builtUtoc), name + '.' + x));
  fs.rmSync(tmp, { recursive: true, force: true });
  PASS(`arcs: ${fixed} external From=-1 arcs reset to stock in ${ctx.pkgs.length} chunks, container re-packed`);
}
const NO_ARC_KEYS = ['textEnus', 'textEn', 'postIcon']; // data/texture packages that import only script objects
function verifyArcs(o) {
  const tmp = path.join(o.work, 'verifyarcs');
  fs.mkdirSync(tmp, { recursive: true });
  const ctx = arcContext(o, tmp);
  let n = 0;
  for (const p of ctx.pkgs) {
    const f = path.join(tmp, 'built_' + p.key + '.bin');
    retocRun(o.retoc, ['get', o.builtUtoc, p.chunk, f]);
    const arcs = zenArcs(fs.readFileSync(f));
    if (NO_ARC_KEYS.includes(p.key)) assert(arcs.length === 0, `${p.key}: ${arcs.length} imported-package arcs, expected none`);
    for (const a of arcs) {
      if (ctx.own.has(a.id)) continue;
      assert(a.from !== -1, `${p.key}: From=-1 arc to stock package ${a.id}`);
      assert(a.from === wantFrom(p.stockFrom, a.id), `${p.key}: arc to ${a.id} From=${a.from}, stock ${[...(p.stockFrom[a.id] || [])]}`);
      n++;
    }
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  PASS(`zen arcs: ${n} external arcs to stock packages, none From=-1, all equal stock; text and icon packages have no imported-package arcs`);
}

function verify(stockDir, backDir, o) {
  const { axis, docs, stock, iconBulk } = build(stockDir);
  o.iconBulk = iconBulk;
  verifyMesh(stock.frameMesh, load(backDir, OUT.postMesh));
  verifyLd(stock.frameLd, docs.postLd, load(backDir, OUT.postLd));
  verifyBp(stock, docs.postBp, load(backDir, OUT.postBp), axis);
  for (const k of ['buildings', 'allBuildings', 'recipes', 'allRecipes']) verifyTable(k, stock[k], docs[k], load(backDir, OUT[k]));
  for (const k of ['textEnus', 'textEn']) ti.verifyText(leaf(OUT[k]), stock[k], docs[k], load(backDir, OUT[k]));
  verifyIcon(o, stock, docs, backDir);
  verifyZen(o);
  verifyArcs(o);
  console.log('ALL READ-BACK ASSERTS PASSED');
}

// ---- CLI -------------------------------------------------------------------------------------------------------
const argv = process.argv.slice(2);
const opt = (k) => {
  const i = argv.indexOf('--' + k);
  assert(i > 0 && argv[i + 1], `missing --${k}`);
  return argv[i + 1];
};
try {
  const [cmd, a1, a2] = argv;
  if (cmd === 'assets') console.log(Object.values(STOCK).join('\n'));
  else if (cmd === 'outputs') console.log(Object.values(OUT).map((p) => leaf(p) + '|' + p).join('\n'));
  else if (cmd === 'patch' && a1 && a2) patch(a1, a2);
  else if (cmd === 'fix-arcs') fixArcs({ retoc: opt('retoc'), stockUtoc: opt('stock-utoc'), builtUtoc: opt('built-utoc'), work: opt('work') });
  else if (cmd === 'verify' && a1 && a2) verify(a1, a2, { retoc: opt('retoc'), stockUtoc: opt('stock-utoc'), builtUtoc: opt('built-utoc'), work: opt('work'), preview: argv.includes('--preview') ? opt('preview') : null });
  else throw new Error('usage: doorpost.js assets | outputs | patch <stockJson> <outJson> | verify <stockJson> <readbackJson> --retoc --stock-utoc --built-utoc --work');
} catch (e) {
  console.error('ERROR ' + e.message);
  process.exit(2);
}
