// Who flies in battle and for how long (engine/patches/31-flight/prelude.js, with the floaters of src/offline/js/hover.js). A legendary
// that is added must be placed: a flier, a floater, or in ON_FOOT below. Sources and how to choose: docs/battle/bay-luon.md.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '../..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const { pbFlies, pbFlightClock, pbFlightHeight, pbShadowShare, PB_FLY_TICKS, PB_WINGBEATS, pbByDex, pbAddHover, pbFly, pbBob, pbPoseFor } = new Function(
  `${read('engine/patches/29-stand-in-poses/prelude.js')};${read('engine/patches/31-flight/prelude.js')};const pbRunsUp = () => false;
  return { pbFlies, pbFlightClock, pbFlightHeight, pbShadowShare, PB_FLY_TICKS, PB_WINGBEATS, pbByDex, pbAddHover, pbFly, pbBob, pbPoseFor };`,
)();
const species = [...JSON.parse(read('public/roster.json')), ...Object.values(JSON.parse(read('public/adventure/species.json')))].filter((mon) => !mon.skinOf);
const label = (mon) => `${mon.name} '${mon.dex}'`;

/** Legendaries the engine itself keeps in the air: Mewtwo, Mew, Rayquaza, Reshiram, Zekrom. */
const ENGINE_LIFTS = new Set(['0150', '0151', '0384', '0643', '0644']);
/** Legendaries that fight on foot (or swim), by number, or by sprite id where another form of theirs flies. */
const ON_FOOT = new Set([
  243, 244, 245, 377, 378, 379, 383, 485, 486, 489, 490, 638, 639, 640, 647, 649, 716, 718, 721, 772, 773, 801, 802, 807, 808, 809, 888, 889,
  891, 892, 893, 894, 896, 897, 1001, 1002, 1003, 1007, 1008, 1014, 1015, 1017,
  '0145ga', '0150-0001', '0492', '0646', '0648-0001', '0898-0001', '0898-0002', '1024', '1024-0001',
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

// Its flight sheet, 12 frames of 2 and 3 ticks, as Lugia's
const onWing = (dex, bodyH) => {
  const durations = [2, 3, 2, 3, 2, 3, 2, 3, 2, 3, 2, 3];
  return {
    sp: { dex, anims: { Hover: { durations } } },
    spec: { dex },
    bodyH,
    b: { frame: 0 },
    side: 0,
    ensure(pose, options) {
      this.anim = pose;
      this.animOpts = options;
    },
    get frame() {
      let at = this.animT;
      return durations.findIndex((ticks) => (at -= ticks) < 0);
    },
  };
};
/** The frames it shows as it flies: [frame, ticks] runs. */
const shown = (fighter, ticks, moving) => {
  const runs = [];
  for (let tick = 0; tick < ticks; tick++) {
    pbFly(fighter, moving);
    if (runs.length && runs.at(-1)[0] === fighter.frame) runs.at(-1)[1]++;
    else runs.push([fighter.frame, 1]);
  }
  return runs;
};

test('Lugia beats its wings twice, slowly, glides, beats them once, glides', () => {
  const runs = shown(onWing('0249', 85), 520, true);
  assert.deepEqual(runs.map(([frame]) => frame).slice(0, 12), [1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3, 0]);
  const held = runs.filter(([frame]) => frame === 0).map(([, ticks]) => ticks);
  assert.ok(held[0] < 20 && held[1] > 150 && held[2] > 150, `${held}`);
});

test('hanging in one place it glides half as long, and a big one beats its wings slower than a small one', () => {
  const longest = (runs) => Math.max(...runs.map(([, ticks]) => ticks));
  const [moving, hanging, small] = [
    shown(onWing('0249', 85), 520, true),
    shown(onWing('0249', 85), 520, false),
    shown(onWing('0278', 12), 520, true),
  ].map(longest);
  assert.ok(hanging < moving * 0.65 && small < moving * 0.65, `${moving} ${hanging} ${small}`);
});

test('it rises on the beats and sinks as it glides; in a move it bobs as the engine has it', () => {
  const lugia = onWing('0249', 85);
  const heights = Array.from({ length: 290 }, () => (pbFly(lugia, true), pbBob(lugia)));
  assert.ok(heights[0] < -6 && heights[115] > 6 && heights[200] < heights[130] && heights[288] < -6);
  lugia.action = {};
  assert.equal(pbBob(lugia), 0);
});

test('insects and small birds keep beating their wings', () => {
  const butterfree = onWing('0012', 17);
  pbFly(butterfree, true);
  assert.deepEqual(butterfree.animOpts, { loop: true, speed: 1.2 });
});

test('every glider has the frames of its beat on its flight sheet', () => {
  const sheets = { ...JSON.parse(read('public/adventure/anims.json')), ...JSON.parse(read('public/assets/sprites/anims.json')) };
  const wrong = [];
  for (const [id, beat] of PB_WINGBEATS) {
    // (a set of extra poses for a Pokémon, as Lugia's 0249s, has no Idle)
    const dexes = Object.keys(sheets).filter(
      (dex) => sheets[dex].anims.Idle && pbByDex(PB_WINGBEATS, dex) === beat && (dex === id || parseInt(dex, 10) === id),
    );
    if (!dexes.length) wrong.push(`${id}: no sheets`);
    for (const dex of dexes) {
      const anims = { ...sheets[dex].anims };
      pbAddHover({ dex, anims });
      const { durations } = anims[pbPoseFor({ sp: { anims }, spec: { dex } }, 'Hover')];
      if (beat?.some((frame) => !durations[frame])) wrong.push(`${dex}: ${beat} of ${durations}`);
    }
  }
  assert.deepEqual(wrong, []);
});

test('Pidgeotto flies on the first beat of its FlapAround, which then turns about', () => {
  const anims = { Walk: {}, FlapAround: { w: 40, durations: [2, 2, 2, 2], total: 8 } };
  pbAddHover({ dex: '0017', anims });
  assert.deepEqual(anims.Hover, { w: 40, durations: [5, 5, 0, 0], total: 10, hit: null });
});
