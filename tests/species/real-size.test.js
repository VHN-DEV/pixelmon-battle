// What a species pulled from the site, imported, or given new sprites needs to fight, at its real size:
// - its line in the engine's height table (engine patch 02-mon-size): its real height, and for a ranked one the height its idle
//   sprite shows now. Without it, it is drawn at the wrong size;
// - an adventure species' `from`, the species the engine copies to build it, is a ranked one: from another adventure species it is
//   never built, and its battles do not start.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '../..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const { PB_SIZE } = vm.runInNewContext(`${read('engine/patches/02-mon-size/heights.js')}; ({ PB_SIZE })`);
const roster = JSON.parse(read('public/roster.json'));
const adventure = Object.values(JSON.parse(read('public/adventure/species.json')));

test('every ranked Pokémon has its real height and the height of its sprite in PB_SIZE', () => {
  const wrong = roster
    .filter((mon) => !(PB_SIZE[mon.dex]?.[0] > 0) || PB_SIZE[mon.dex][1] !== mon.idleVis)
    .map((mon) => `${mon.key} '${mon.dex}': table ${JSON.stringify(PB_SIZE[mon.dex])}, sprite ${mon.idleVis} px`);
  assert.deepStrictEqual(wrong, []);
});

test('every form, Mega and adventure species has its real height', () => {
  const dexes = [...roster, ...adventure].flatMap((mon) => [mon.dex, mon.megaDex, mon.altMegaDex]).filter(Boolean);
  assert.deepStrictEqual(
    [...new Set(dexes)].filter((dex) => !(PB_SIZE[dex]?.[0] > 0 && PB_SIZE[dex][1] > 0)),
    [],
  );
});

test('every adventure species is built from a ranked one', () => {
  const ranked = new Set(roster.map((mon) => mon.key));
  assert.deepStrictEqual(
    adventure.filter((mon) => !ranked.has(mon.key) && !ranked.has(mon.from)).map((mon) => `${mon.key} from ${mon.from}`),
    [],
  );
});
