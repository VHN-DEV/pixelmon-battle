// Self-check of the canonical form: renames, comments and layout must not count, anything that changes behaviour must.
const test = require('node:test');
const assert = require('node:assert');
const { canonicalize } = require('./canonicalize');

const same = (a, b) => assert.strictEqual(canonicalize(a), canonicalize(b));
const differ = (a, b) => assert.notStrictEqual(canonicalize(a), canonicalize(b));

test('local renames, comments and layout do not count', () => {
  same('const a=1;export const b=a+x;', '// count\nconst count = 1;\nexport const b = count + x;');
  same(
    'function f(a){let b=a*2;return b}f(1)',
    'function double(value) {\n  let result = value * 2; /* why */\n  return result;\n}\ndouble(1);',
  );
  same('f("x",.5,1e3)', "f('x', 0.5, 1000)");
  same('const s=(a+b)*c', 'const s = ((a + b)) * c');
});

test('import and export names are public, their locals are not', () => {
  same('import{a}from"m";a()', 'import { a as alpha } from "m"; alpha();');
  differ('import{a}from"m";a()', 'import { c as a } from "m"; a();');
  same('const a=1;export{a as b}', 'const count = 1; export { count as b };');
  differ('const a=1;export{a as b}', 'const a = 1; export { a as c };');
  differ('export function f(){}', 'export function g() {}');
  same('export function f(a){const b=a;return b}', 'export function f(value) { const copy = value; return copy; }');
  differ('export function f(a){return a}', 'export function f(a) { return b; }');
});

test('shorthand properties keep their key', () => {
  same('const{a}=o;f(a)', 'const { a: alpha } = o; f(alpha);');
  differ('const{a}=o;f(a)', 'const { alpha } = o; f(alpha);');
  same('const a=1;g({a})', 'const count = 1; g({ a: count });');
  differ('const a=1;g({a})', 'const count = 1; g({ count });');
});

test('quoted and plain property keys are the same key', () => {
  same('x={"maps":{"a b":1,"2":3}}', 'x = { maps: { "a b": 1, 2: 3 } }');
  same('class A{"run"(){}}', 'class A { run() {} }');
  differ('x={a:1}', 'x={b:1}');
  differ('x={[a]:1}', 'x={a:1}');
});

test('globals, property names and argument order count', () => {
  differ('f(window)', 'f(self)');
  differ('o.a', 'o.b');
  differ('let a=1,b=2;f(a,b)', 'let a=1,b=2;f(b,a)');
  differ('x=!0', 'x=false');
  differ('x=!a', 'x=a');
});

test("the minifier's !0 and !1 are true and false", () => {
  same('x=!0,y=!1', 'x = true, y = false');
  same('f({enumerable:!0})', 'f({ enumerable: true })');
});

test('shadowing is followed by scope, not by name', () => {
  same('let a=1;{let a=2;f(a)}f(a)', 'let outer=1;{let inner=2;f(inner)}f(outer)');
  differ('let a=1;{let a=2;f(a)}f(a)', 'let outer=1;{let inner=2;f(outer)}f(outer)');
});

test('labels are matched to their statement', () => {
  same('a:for(;;){for(;;){break a}}', 'outer: for (;;) { for (;;) { break outer; } }');
  differ('a:for(;;){b:for(;;){break a}}', 'a:for(;;){b:for(;;){break b}}');
});

test('long strings and templates are compared exactly through their digest', () => {
  const long = 'x'.repeat(300);
  same(`f("${long}")`, `f('${long}')`);
  differ(`f("${long}")`, `f("${long}y")`);
  same(`f(\`${long}\${a}\`)`, `f(\`${long}\${a}\`)`);
  differ(`f(\`${long}\${a}\`)`, `f(\`${long}z\${a}\`)`);
});

test('top-level await parses', () => {
  same('const a=await f();export{a}', 'const value = await f(); export { value as a };');
});
