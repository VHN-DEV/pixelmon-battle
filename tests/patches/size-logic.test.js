// Steps, reach, dodges and knockback by size (engine/patches/38-size-logic/prelude.js): a Pokémon of the usual size keeps the
// engine's own numbers, a small one gets less, a giant more, and nobody is left out of reach.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '../..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const NAMES =
  'pbPaceOf, pbStepOf, pbSpan, pbGap, pbReachOf, pbFarOn, pbAimedAt, pbTouch, pbDashOf, pbLightKnockback, pbFacing, PB_FIXED_REACH, PB_SIZE, pbHeightPx, pbDrawnMetres, pbSizeOf';
const size = vm.runInNewContext(
  [
    '02-mon-size/heights.js',
    '02-mon-size/prelude.js',
    '38-size-logic/moves.js',
    '38-size-logic/prelude.js',
    '39-effect-size/moves.js',
    '39-effect-size/prelude.js',
  ]
    .map((file) => read(`engine/patches/${file}`))
    .join('\n') + `; ({ ${NAMES} })`,
  { pbTargetOf: (f) => f.opp }, // (patch 78)
);
const roster = JSON.parse(read('public/roster.json'));
const adventure = Object.values(JSON.parse(read('public/adventure/species.json')));
const specOf = (key) => roster.find((mon) => mon.key === key);
const near = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);

test('a small Pokémon takes shorter steps than a giant, and no species has a step or pace out of bounds', () => {
  assert.ok(size.pbStepOf(specOf('pikachu')) < 1 && size.pbStepOf(specOf('wailord')) > 1.5);
  for (const mon of [...roster, ...adventure]) {
    const pace = size.pbPaceOf(mon),
      step = size.pbStepOf(mon);
    assert.ok(pace >= 0.85 && pace <= 1.5 && step >= 0.6 && step <= 2.2, `${mon.key}: pace ${pace}, step ${step}`);
  }
});

test('a move keeps a usable range on every Pokémon, longer on a giant, and stays the one it was underneath', () => {
  class Move {}
  const beam = Object.assign(new Move(), { name: 'Beam', range: [30, 160] });
  for (const mon of [...roster, ...adventure]) {
    const [moved] = size.pbReachOf({ ...mon, moves: [beam] }),
      [least, most] = moved.range;
    assert.ok(least >= 0 && most > least + 60, `${mon.key}: ${moved.range}`);
    assert.ok(moved instanceof Move && moved.pbPlain === beam);
  }
  const farOf = (key) => size.pbReachOf({ ...specOf(key), moves: [beam] })[0].range[1];
  assert.ok(farOf('pikachu') < 160 && farOf('wailord') > 200);
  assert.deepEqual(beam.range, [30, 160]);
});

test('a move usable from anywhere near still is, and one drawn to a set distance keeps its range on a giant it does not grow with', () => {
  const [touch] = size.pbReachOf({ ...specOf('wailord'), moves: [{ range: [0, 40] }] });
  assert.equal(touch.range[0], 0);
  const lunge = { range: [20, 100], pbFixedReach: true, pbOwnSize: true };
  assert.equal(size.pbReachOf({ ...specOf('wailord'), moves: [lunge] })[0], lunge);
  assert.ok(size.pbReachOf({ ...specOf('pikachu'), moves: [lunge] })[0].range[1] < 100);
  const [grown] = size.pbReachOf({ ...specOf('wailord'), moves: [{ range: [20, 100], pbFixedReach: true }] });
  assert.ok(grown.range[1] > 100 && grown.pbFixedReach, 'as large as its user, it covers more ground');
});

test('to a big foe a move reaches its edge; a lunge of a set length goes nearer first, but never needs to stand inside it', () => {
  const user = { x: 0, y: 0 },
    giant = { x: 180, y: 0, radius: 51 };
  assert.equal(size.pbGap(user, giant), 180 - 32);
  near(size.pbAimedAt({ range: [30, 160] }, giant).range[1], 192);
  assert.equal(size.pbFarOn({ range: [30, 160] }, giant), 160);
  near(size.pbFarOn({ range: [30, 160], pbFixedReach: true }, giant), 128);
  assert.equal(size.pbFarOn({ range: [0, 40], pbFixedReach: true }, giant), 20);
});

test('two small ones must come closer to touch, two of the usual size as near as before', () => {
  const small = { radius: 7 },
    usual = { radius: 11 };
  assert.equal(size.pbTouch(usual, usual, 32), 32);
  assert.ok(size.pbTouch(small, small, 32) < 32 && size.pbTouch(small, small, 32) >= 21, 'the engine keeps two bodies 18 px apart');
});

test('a dash is short for a small one, long for a giant, and left alone when it goes to a given spot', () => {
  const battle = { rk: {} },
    travel = ([speed, len]) => speed * len,
    dash = (key, options = {}) => size.pbDashOf(battle, { spec: specOf(key) }, options);
  assert.ok(travel(dash('pikachu')) < 4.6 * 11 && travel(dash('wailord')) > 1.8 * 4.6 * 11);
  assert.deepEqual([...dash('wailord', { speed: 9, len: 20, exact: true })], [9, 20]);
  assert.deepEqual([...size.pbDashOf({}, { spec: specOf('wailord') }, {})], [4.6, 11], 'only in ranked battles');
});

test('the lightest are thrown furthest; an unknown weight changes nothing', () => {
  assert.deepEqual([0.3, 6, 15, 60, 0].map(size.pbLightKnockback), [1.3, 1.2, 1.1, 1, 1]);
});

test('firing down at a foe beside it, a giant keeps facing the foe over the ground', () => {
  const beam = { alive: true, ang: 1.2 },
    user = { x: 0, y: 0, opp: { x: 90, y: 0 }, b: { beams: [beam] } };
  beam.owner = user;
  assert.equal(size.pbFacing(user, 1.2), 0);
  assert.equal(size.pbFacing(user, 0.2), 0.2, 'an angle that is not its beam');
});

test('every attack of PB_FIXED_REACH is in some pool', () => {
  const ids = new Set([...roster, ...adventure].flatMap((mon) => (mon.pool || []).map(({ id }) => id)));
  assert.deepEqual(
    [...size.PB_FIXED_REACH].filter((id) => !ids.has(id)),
    [],
  );
});
