// jsonutil.js - assert/lookup helpers over UAssetGUI JSON, shared by the doorpost build modules (stdlib only).
function assert(ok, msg) {
  if (!ok) throw new Error(msg);
}
const clone = (x) => JSON.parse(JSON.stringify(x));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const one = (list, pred, what) => {
  const m = list.filter(pred);
  assert(m.length === 1, `${what}: ${m.length} matches, expected 1`);
  return m[0];
};
const prop = (data, name, what) => one(data, (p) => p.Name === name, `${what}.${name}`);
// dotted lookup through struct values: field(row.Value, 'PlacementData.SlotType')
function field(data, dotted, what) {
  let cur = { Value: data };
  for (const part of dotted.split('.')) cur = prop(cur.Value, part, what);
  return cur;
}
const exportNamed = (doc, name) => one(doc.Exports, (e) => e.ObjectName === name, `export ${name}`);
const ensureName = (doc, s) => {
  if (!doc.NameMap.includes(s)) doc.NameMap.push(s);
};
function renameName(doc, from, to) {
  const at = doc.NameMap.indexOf(from);
  assert(at >= 0 && doc.NameMap.indexOf(from, at + 1) < 0, `NameMap: ${from} not present exactly once`);
  assert(!doc.NameMap.includes(to), `NameMap: ${to} already present`);
  doc.NameMap[at] = to;
}
const PASS = (m) => console.log('PASS ' + m);
module.exports = { assert, clone, same, one, prop, field, exportNamed, ensureName, renameName, PASS };
