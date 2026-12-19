// Who flies in battle and for how long (engine/patches/31-flight/prelude.js, with the floaters of src/offline/js/hover.js). A legendary
// that is added must be placed: a flier, a floater, or in ON_FOOT below. Sources and how to choose: docs/battle/bay-luon.md.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '../..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const { pbFlies, pbFlightClock, pbFlightHeight, pbShadowShare, PB_FLY_TICKS } = new Function(
  `${read('engine/patches/31-flight/prelude.js')}; return { pbFlies, pbFlightClock, pbFlightHeight, pbShadowShare, PB_FLY_TICKS };`,
)();
const species = [...JSON.parse(read('public/roster.json')), ...Object.values(JSON.parse(read('public/adventure/species.json')))].filter((mon) => !mon.skinOf);
const label = (mon) => `${mon.name} '${mon.dex}'`;

/** Legendaries the engine itself keeps in the air: Mewtwo, Mew, Rayquaza, Reshiram, Zekrom. */
const ENGINE_LIFTS = new Set(['0150', '0151', '0384', '0643', '0644']);
/** Legendaries that fight on foot (or swim), by number, or by sprite id where another form of theirs flies. */
const ON_FOOT = new Set([
  243, 244, 245, 377, 378, 379, 382, 383, 485, 486, 489, 490, 638, 639, 640, 647, 649, 716, 718, 721, 772, 773, 801, 802, 807, 808, 809, 888, 889,
  891, 892, 893, 894, 896, 897, 1001, 1002, 1003, 1007, 1008, 1014, 1015, 1017, 1024,
  '0145ga', '0492', '0646', '0648-0001',
]);

test('every legendary flies, floats, or is known to fight on foot', async () => {
  const { isLegend } = await import('../../src/shared/balance.js');
  const { floats } = await import('../../src/offline/js/hover.js');
  const wrong = species.filter(isLegend).filter((mon) => {
    const inTheAir = ENGINE_LIFTS.has(mon.dex) || pbFlies(mon) || floats(mon.dex);
    return inTheAir === (ON_FOOT.has(mon.num) || ON_FOOT.has(mon.dex));
  });
  assert.deepStrictEqual(wrong.map(label), []);
});

test('Flying types fly, but for those that cannot', async () => {
  const { fliesOver } = await import('../../src/offline/js/field-fit.js');
  const flying = species.filter((mon) => mon.types.includes('flying'));
  assert.ok(flying.filter(pbFlies).length > 100);
  assert.deepStrictEqual(flying.filter((mon) => pbFlies(mon) && !fliesOver(mon)).map(label), []);
  assert.equal(pbFlies({ dex: '0566', types: ['rock', 'flying'], flies: true }), false, 'Archen is built from Archeops, not its wings');
});

test('what the engine floats, soars or makes a giant stays as it is', () => {
  assert.equal(pbFlies({ dex: '0384', types: ['dragon', 'flying'], hover: 30 }), false);
  assert.equal(pbFlies({ dex: '0006g', types: ['fire', 'flying'], flies: false, rkGmax: true }), false);
  assert.equal(pbFlies({ dex: '0637', types: ['bug', 'fire'], flies: true }), true);
});

test('a big flier cruises higher, so that it does not look as if it stood', () => {
  assert.equal(pbFlightHeight({ bodyH: 20 }), 15);
  assert.equal(pbFlightHeight({ bodyH: 100 }), 40);
});

test('the shadow below shrinks and fades the higher it is, but never goes', () => {
  const shares = [0, 15, 30, 500].map((z) => pbShadowShare({ z, bodyH: 20 }));
  assert.equal(shares[0], 1);
  assert.deepStrictEqual(shares, [...shares].sort((a, b) => b - a));
  assert.ok(shares[1] > 0.75 && shares[3] >= 0.4);
  assert.equal(pbShadowShare({ z: 40, bodyH: 100 }), shares[1], 'a big one keeps as much at its own cruise height');
});

/** Plays `ticks` of a flier's clock; `at` runs at the start of each. @returns {number} ticks spent flying */
function fly(fighter, ticks, at = () => {}) {
  let flown = 0;
  for (let i = 0; i < ticks; i++) {
    fighter.b.tick++;
    at(fighter.b.tick);
    pbFlightClock(fighter);
    if (fighter.flying) flown++;
  }
  return flown;
}
const flier = () => ({
  flies: true, flying: false, flyT: 0, status: null,
  b: { tick: 0, rng: { int: (low) => low } },
  setFlying(on) { this.flying = on; },
});

test('a flier takes off as it comes out, and is nearly always in the air', () => {
  const bird = flier();
  assert.equal(fly(bird, 1), 1);
  assert.ok(fly(bird, 6000) > 6000 * 0.9);
});

test('knocked down it walks, then takes off again; asleep it stays down', () => {
  const bird = flier();
  const knockDown = (tick) => { if (tick === 10) Object.assign(bird, { flying: false, pbUpAt: tick + 150 }); };
  assert.equal(fly(bird, 159, knockDown), 9);
  assert.equal(fly(bird, 1), 1);
  bird.status = 'slp';
  assert.equal(fly(bird, 2 * PB_FLY_TICKS[1]), 0);
  bird.status = null;
  assert.equal(fly(bird, 1), 1);
});

test('one that does not fly is never lifted', () => {
  assert.equal(fly({ ...flier(), flies: false }, 1000), 0);
});
