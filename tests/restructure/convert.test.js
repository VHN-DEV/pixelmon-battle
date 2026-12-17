// tools/restructure/convert.js: format and rename keep the program the same, and a rename that would change it is refused.
const test = require('node:test');
const assert = require('node:assert');
const { canonicalize } = require('../equivalence/canonicalize');
const { formatModule, renameBindings } = require('../../tools/restructure/convert');

test('format lays the module out and spells !0 / !1 as true / false', async () => {
  const minified = 'export const a=!0,b=!1;export function f(e){return e?!0:!1}';
  const formatted = await formatModule(minified);
  assert.match(formatted, /a = true/);
  assert.match(formatted, /return e \? true : false;/);
  assert.strictEqual(canonicalize(formatted), canonicalize(minified));
});

test('format writes strings with their characters, keeping the escapes a string needs', async () => {
  const minified = "export const a='Pok\\xE9mon \\u25B2',b='line\\nbreak';";
  const formatted = await formatModule(minified);
  assert.match(formatted, /a = 'Pokémon ▲'/);
  assert.match(formatted, /b = 'line\\nbreak'/);
  assert.strictEqual(canonicalize(formatted), canonicalize(minified));
});

test('rename follows every reference, by name or by line', async () => {
  const code = 'function f(e) {\n  return e + 1;\n}\nfunction g(e) {\n  return e * 2;\n}\nexport { f, g };\n';
  const renamed = await renameBindings(code, { '1:e': 'count', '4:e': 'size', f: 'addOne' });
  assert.match(renamed, /function addOne\(count\) \{\n {2}return count \+ 1;/);
  assert.match(renamed, /function g\(size\) \{\n {2}return size \* 2;/);
  assert.match(renamed, /export \{ addOne as f, g \}/);
  assert.strictEqual(canonicalize(renamed), canonicalize(code));
});

test('several bindings of one name on one line take an array of names, left to right', async () => {
  const code = 'export const f = (list) => list.some((t) => t > 1) && list.every((t) => t < 9);\n';
  const renamed = await renameBindings(code, { '1:t': ['count', 'size'] });
  assert.match(renamed, /some\(\(count\) => count > 1\) && list\.every\(\(size\) => size < 9\)/);
});

test('a new name may be one that another rename gives up, whatever the order', async () => {
  const code = 'function y(rows) { for (let a = 0; a < rows; a++); }\nexport { y as replay };\n';
  const renamed = await renameBindings(code, { a: 'y', y: 'replay' });
  assert.match(renamed, /function replay\(rows\) \{\n {2}for \(let y = 0; y < rows; y\+\+\);/);
  assert.strictEqual(canonicalize(renamed), canonicalize(code));
});

test('rename keeps a hand-written layout, and the public half of a shorthand', async () => {
  const code = [
    "import { a } from './m.js';",
    'const b = 1;',
    'export function f(c) {',
    '  const { d = 2 } = c,',
    '    rows = [{ kind: c, x: 1, y: 2 }, { kind: d, x: 3, y: 4 }, { kind: a, x: 5, y: 6 }, { kind: b, x: 7, y: 8 }, { kind: a, x: 9 }];',
    '  return { c, rows };',
    '}',
    'export { b };',
    '',
  ].join('\n');
  const renamed = await renameBindings(code, { a: 'alpha', b: 'base', c: 'options', d: 'depth' });
  assert.match(renamed, /import \{ a as alpha \} from/);
  assert.match(renamed, /export function f\(options\)/);
  assert.match(renamed, /const \{ d: depth = 2 \} = options,/);
  assert.match(renamed, /\n {6}\{ kind: options, x: 1, y: 2 \},\n/); // one object a line, as written: not opened up
  assert.match(renamed, /return \{ c: options, rows \};/);
  assert.match(renamed, /export \{ base as b \};/);
  assert.strictEqual(canonicalize(renamed), canonicalize(code));
});

test('rename refuses a name that is ambiguous, shadowed or a global the module uses', async () => {
  const twoNamedE = 'function f(e) { return e; }\nfunction g(e) { return e; }\n';
  await assert.rejects(renameBindings(twoNamedE, { e: 'x' }), /2 bindings match, 1 names given \(e is declared at lines 1, 2\)/);
  await assert.rejects(renameBindings('function f(e) { let t = 2; return e + t; }', { e: 't' }), /t is already declared at line 1/);
  await assert.rejects(renameBindings('function f(e) { return document.title + e; }', { e: 'document' }), /uses the global document/);
});
