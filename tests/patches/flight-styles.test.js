// The way each flying or floating Pokémon moves through the air (engine/patches/31-flight/styles.js). One that is added to the game must
// be placed there: which way it moves, docs/battle/ke-hoach-bay.md, 3.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '../..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const flightFile = (name) => read(`engine/patches/31-flight/${name}`);
const { pbFlies, pbFlightStyleOf, PB_FLIGHT_STYLES } = new Function(
  `${flightFile('prelude.js')};${flightFile('styles.js')};return { pbFlies, pbFlightStyleOf, PB_FLIGHT_STYLES };`,
)();
const cards = [...JSON.parse(read('public/roster.json')), ...Object.values(JSON.parse(read('public/adventure/species.json')))];

/** Those only the engine's own species table lifts: Mewtwo, Mew, Flygon, Castform, Rayquaza, Cryogonal, Hydreigon, Volcarona, Reshiram,
 *  Zekrom, Eternal Floette, Vikavolt, Comfey, Dragapult, Flutter Mane, Iron Moth, Roaring Moon. */
const ENGINE_LIFTS = new Set([150, 151, 330, 351, 384, 615, 635, 637, 643, 644, '0670e', 738, 764, 887, 987, 994, 1005]);

/** The cards of the Pokémon that take to the air. */
async function airborneCards() {
  const { floats } = await import('../../src/offline/js/hover.js');
  return cards.filter(
    ({ dex, types }) => pbFlies({ dex, types }) || floats(dex) || ENGINE_LIFTS.has(dex) || ENGINE_LIFTS.has(parseInt(dex, 10)),
  );
}

test('every Pokémon that flies or floats has its way of moving through the air', async () => {
  const airborne = await airborneCards();
  assert.ok(airborne.length > 270);
  assert.deepEqual(
    airborne.filter(({ dex }) => !pbFlightStyleOf(dex)).map(({ dex, name }) => `${name} '${dex}'`),
    [],
  );
});

test('nobody is listed twice, or without ever leaving the ground', async () => {
  const listed = [...flightFile('styles.js').matchAll(/^ {4}\w+: \[([^\]]*)\]/gm)].flatMap(([, ids]) => ids.match(/'[^']+'|\d+/g));
  assert.equal(listed.length, PB_FLIGHT_STYLES.size);
  const airborne = await airborneCards();
  const [ids, numbers] = [new Set(airborne.map(({ dex }) => dex)), new Set(airborne.map(({ dex }) => parseInt(dex, 10)))];
  ids.add('0487o'); // (Giratina's Origin Forme when it changes in battle)
  assert.deepEqual(
    [...PB_FLIGHT_STYLES.keys()].filter((id) => !ids.has(id) && !numbers.has(id)),
    [],
  );
});

test('a form can move another way than its species; one on the ground has none', () => {
  assert.deepEqual(['0373', '0373-0001', '0641', '0641-0001', '0006-0003', '0009'].map(pbFlightStyleOf), [
    'hunter',
    'jet',
    'cloudRider',
    'hunter',
    'hunter',
    undefined,
  ]);
});
