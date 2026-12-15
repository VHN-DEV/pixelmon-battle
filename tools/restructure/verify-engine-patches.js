// One-time check of the restructure's engine step (option B): the engine built from engine/pb-ranked + engine/patches is the same
// program as vendor/pixelmon-battle/engine.bundle.js, the engine the game ran until then.
// - the engine's own code, with the patches' edits, must be byte for byte the vendor engine's;
// - the vendor engine's header (its pb* helpers and tables) and the patches' preludes must declare the same names, each with the
//   same canonical form (tests/equivalence/canonicalize.js): only names of locals, layout and comments may differ.
// Run: node tools/restructure/verify-engine-patches.js
const fs = require('node:fs');
const path = require('node:path');
const { parse } = require('@babel/parser');
const { buildEngine } = require('../../engine/build');
const { canonicalize } = require('../../tests/equivalence/canonicalize');

const ROOT = path.join(__dirname, '..', '..');
const VENDOR_ENGINE = path.join(ROOT, 'vendor', 'pixelmon-battle', 'engine.bundle.js');
const BODY_START = 'var Hba=Object.defineProperty'; // the PB Ranked engine's own first statement

/** Top-level declarations of a script fragment: name → its source text. */
function declarationsOf(code) {
  const declarations = new Map();
  for (const statement of parse(code, { sourceType: 'module' }).program.body) {
    const names = statement.type === 'VariableDeclaration' ? statement.declarations.map((d) => d.id.name) : [statement.id.name];
    if (names.length !== 1) throw new Error(`one declaration per statement expected, got ${names.join(', ')}`);
    declarations.set(names[0], code.slice(statement.start, statement.end));
  }
  return declarations;
}

const vendor = fs.readFileSync(VENDOR_ENGINE, 'utf8').replace(/\r\n/g, '\n');
const built = buildEngine();
const split = (code) => [code.slice(0, code.indexOf(BODY_START)), code.slice(code.indexOf(BODY_START))];
const [vendorHeader, vendorBody] = split(vendor);
const [builtPreludes, builtBody] = split(built);

if (builtBody !== vendorBody) {
  let at = 0;
  while (builtBody[at] === vendorBody[at]) at++;
  throw new Error(
    `engine code differs at character ${at}:\n vendor: ${vendorBody.slice(at, at + 120)}\n built:  ${builtBody.slice(at, at + 120)}`,
  );
}
console.log(`engine code: byte-identical (${builtBody.length} characters)`);

const expected = declarationsOf(vendorHeader);
const actual = declarationsOf(builtPreludes);
const names = (map) => [...map.keys()].sort().join(', ');
if (names(expected) !== names(actual)) throw new Error(`declared names differ:\n vendor: ${names(expected)}\n built:  ${names(actual)}`);
for (const [name, source] of expected) {
  if (canonicalize(source) !== canonicalize(actual.get(name))) throw new Error(`${name}: not the same program as in the vendor engine`);
  console.log(`${name}: same canonical form`);
}
console.log('the built engine is the same program as the vendor engine');
