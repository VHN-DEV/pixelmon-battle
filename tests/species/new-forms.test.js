// The forms added on 2026-12-22 (tools/species/new-species.js) that a table elsewhere must know, or they fail to load, stay as small as
// their species, or never change form: each Totem Pokémon and second Mega (engine patch 42-new-forms), the two fused Necrozma (Ultra Burst).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { TOTEMS } = require('../../tools/species/new-species.js');

const read = (file) => fs.readFileSync(path.join(__dirname, '../..', file), 'utf8');
const species = JSON.parse(read('public/adventure/species.json'));
const roster = JSON.parse(read('public/roster.json'));
const speciesOf = (key) => species[key] || roster.find((mon) => mon.key === key);

test('every Totem Pokémon is drawn with the sheets of its species, and larger', () => {
  const { PB_TOTEMS, PB_SIZE } = vm.runInNewContext(
    `var PB_DEX_DIR = {}; ${read('engine/patches/02-mon-size/heights.js')}\n${read('engine/patches/42-new-forms/prelude.js')}; ({ PB_TOTEMS, PB_SIZE })`,
  );
  const totems = Object.values(species).filter((mon) => mon.skin === 'Totem');
  assert.deepStrictEqual(totems.map((mon) => mon.skinOf).sort(), [...TOTEMS].sort());
  assert.deepStrictEqual(totems.map((mon) => mon.dex).sort(), Object.keys(PB_TOTEMS).sort());
  for (const { key, dex, skinOf } of totems) {
    assert.strictEqual(PB_TOTEMS[dex], speciesOf(skinOf).dex, key);
    assert.ok(PB_SIZE[dex][0] > PB_SIZE[PB_TOTEMS[dex]][0], `${key}: ${PB_SIZE[dex][0]} m`);
  }
});

test('the engine loads the second Mega of every Pokémon that has one', () => {
  const { PB_SECOND_MEGAS } = vm.runInNewContext(`var PB_DEX_DIR = {}; ${read('engine/patches/42-new-forms/prelude.js')}; ({ PB_SECOND_MEGAS })`);
  const entries = Object.values(species).filter((mon) => mon.altMegaOf);
  assert.deepStrictEqual({ ...PB_SECOND_MEGAS }, Object.fromEntries(entries.map((mon) => [mon.altMegaOf, mon.key])));
  for (const { key, altMegaOf } of entries) assert.ok(speciesOf(altMegaOf).mega, `${key}: the first Mega of ${altMegaOf}`);
});

test('Ultra Burst starts from Necrozma fused with either of the two', () => {
  const main = read('src/offline/js/main.js');
  for (const fused of ['necrozmaduskmane', 'necrozmadawnwings', 'necrozma']) {
    assert.ok(speciesOf(fused), fused);
    assert.ok(main.includes(`['${fused}', 'necrozmaultra']`), `${fused}: FORMS of main.js`);
  }
});
