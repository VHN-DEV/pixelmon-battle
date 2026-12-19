// node docs/battle/cong-cu/tim-engine.js <text> [before=200] [after=400] [max=6]: every occurrence of a text in the patched engine
// (engine/build.js's output: minified, one line), with what is round it.
const { buildEngine } = require('../../../engine/build.js');
const engine = buildEngine(), [needle, before = 200, after = 400, max = 6] = process.argv.slice(2);
let hits = 0;
for (let i = engine.indexOf(needle); i >= 0; i = engine.indexOf(needle, i + 1))
  if (hits++ < +max) console.log(`@${i}: ${engine.slice(Math.max(0, i - before), i + needle.length + +after)}\n`);
console.log(`${hits} hits`);
