// Every ranked Pokémon has its real height in the engine's table (engine patch 02-mon-size), with the height its idle sprite shows
// now: a species pulled from the site, or given new sprites, without its line there is drawn at the wrong size.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '../..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');

test('every ranked Pokémon has its real height and the height of its sprite in PB_SIZE', () => {
  const { PB_SIZE } = vm.runInNewContext(`${read('engine/patches/02-mon-size/heights.js')}; ({ PB_SIZE })`);
  const wrong = JSON.parse(read('public/roster.json'))
    .filter((mon) => !(PB_SIZE[mon.dex]?.[0] > 0) || PB_SIZE[mon.dex][1] !== mon.idleVis)
    .map((mon) => `${mon.key} '${mon.dex}': table ${JSON.stringify(PB_SIZE[mon.dex])}, sprite ${mon.idleVis} px`);
  assert.deepStrictEqual(wrong, []);
});
