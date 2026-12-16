// move-overrides: for each custom move file, in the order table.js merges them into MOVES3D, counts its CUSTOM keys and how many
// stay live (are not defined again by a file merged later). MOVES3D_V2 merges no a-h at all. Reads the vendor files.
const fs = require('fs'),
  path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const { parse } = require(path.join(ROOT, 'node_modules/@babel/parser'));
const dir = path.join(ROOT, 'vendor/pixelmon-battle/view3d/moves/custom/');
const cache = {};
const keys = (file) => (cache[file] ??= readKeys(file));
function readKeys(file) {
  const ast = parse(fs.readFileSync(dir + file + '.js', 'utf8'), { sourceType: 'module' });
  let local;
  for (const n of ast.program.body)
    if (n.type === 'ExportNamedDeclaration') for (const s of n.specifiers) if (s.exported.name === 'CUSTOM') local = s.local.name;
  let obj;
  (function walk(n) {
    if (!n || typeof n !== 'object' || obj) return;
    if (n.type === 'VariableDeclarator' && n.id.name === local) obj = n.init;
    for (const k in n) if (k !== 'loc') walk(n[k]);
  })(ast.program);
  if (obj.type !== 'ObjectExpression') throw file + ' CUSTOM is ' + obj.type;
  return obj.properties.map((p) => (p.type === 'SpreadElement' ? '...' + p.argument.name : (p.key.name ?? p.key.value)));
}
const order = ['famH', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'v2', 'v2b', 'famA', 'famB', 'famC', 'famD', 'famE', 'famF', 'famG', 'rend'];
const K = Object.fromEntries(order.map((f) => [f, keys(f)]));
for (const [i, f] of order.entries()) {
  const later = new Set(order.slice(i + 1).flatMap((g) => K[g]));
  const live = K[f].filter((k) => !later.has(k));
  console.log(f, K[f].length, 'keys,', live.length, 'live in MOVES3D', live.length < 8 ? JSON.stringify(live) : '');
}
