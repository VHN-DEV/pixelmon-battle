// Wind over the arena (engine/patches/57-elements/wind.js): it blows a small fire out and fans a big one, which catches on downwind, goes by
// the strength of its move, and blows only when that comes through.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const sourceOf = (file) => fs.readFileSync(path.join(__dirname, '../../engine/patches/57-elements', file), 'utf8');
const canvas = () => ({
  getContext: () => ({ createImageData: (w, h) => ({ data: { buffer: new ArrayBuffer(w * h * 4) } }), putImageData() {} }),
});
// The names of the engine (and of other patches) the code uses.
const ENGINE = {
  pbStrikeThings() {},
  pbBlowThings() {},
  document: { createElement: canvas },
  v0: { fire: [] },
  PB_WATER_STOPS: { steam: [] },
  PB_HEAT: 2,
  PB_SOAK: { shields: 3 },
  pbSoakFloor() {},
  pbShockWater() {},
  pbTargetOf: (f) => f.opp,
  pbRaiseWall() {},
  PB_FIRE_UP: { x: 0, y: -1 },
  pbPacked: () => 0,
  pbCellHash: () => 0.5,
  pbFloorAt: () => ({}),
  Y: (v, from, to) => Math.min(to, Math.max(from, v)),
  aAt: () => true,
};
const { pbReachGround, pbStrikeGround, pbRaiseWind, pbWindMisses, PB_GALE } = new Function(
  ...Object.keys(ENGINE),
  `${['ground.js', 'crates.js', 'blaze.js', 'wind.js', 'weather.js', 'traps.js', 'dust.js'].map(sourceOf).join('\n')}
  return { pbReachGround, pbStrikeGround, pbRaiseWind, pbWindMisses, PB_GALE };`,
)(...Object.values(ENGINE));

const GUST = { name: 'Gust', type: 'flying', power: 40, cat: 'spec' },
  HURRICANE = { name: 'Hurricane', type: 'flying', power: 110, cat: 'spec' },
  WHIRLWIND = { name: 'Whirlwind', type: 'normal', power: 0, cat: 'status' };

/** An arena all of grass, a Pokémon at (50, 200) and its foe at (350, 200); run(n) lets n ticks pass. */
function battle(...crates) {
  const mon = (x) => ({ x, y: 200, hp: 160, maxHp: 160, types: ['fire'], action: {} }),
    [user, foe] = [mon(50), mon(350)];
  let visuals = [];
  const b = {
    W: 600,
    H: 400,
    tick: 1,
    fighters: [user, foe],
    fx: { list: [], add: (p) => p },
    sfx() {},
    decals: { blob() {} },
    visual: (v) => visuals.push(v),
    props: { crates: crates.map(([x, y]) => ({ x, y, alive: true })) },
    pbGrowsAt: () => true,
    run(ticks) {
      for (let n = 0; n < ticks; n++) {
        b.tick++;
        visuals = visuals.filter((v) => !v.update());
      }
    },
  };
  Object.assign(user, { opp: foe });
  return { b, user, foe };
}
/** A fire of that radius halfway, grown for so many ticks, and a move that strikes over it: the fires there are then. */
function firesAfter(move, radius, grown) {
  const { b, user, foe } = battle();
  pbReachGround(b, 200, 200, radius, 'fire');
  b.run(grown);
  pbRaiseWind(b, user, move);
  if (move.power) pbStrikeGround(b, user, foe, move);
  b.run(PB_GALE.waits + PB_GALE.lasts + 1);
  return b.pbBlaze.fires;
}

test('a small fire goes out, a big one is fanned and catches on downwind', () => {
  assert.equal(firesAfter(HURRICANE, 18, 10).length, 0);
  assert.equal(firesAfter(WHIRLWIND, 18, 10).length, 0);
  const [old, next, ...more] = firesAfter(HURRICANE, 38, 90);
  assert.ok(next.x > old.x + old.r * 0.9 && next.y === old.y && !more.length);
  assert.ok(old.wind.x > 0);
});

test('a light wind puts out only what has just caught', () => {
  assert.equal(firesAfter(GUST, 18, 2).length, 0);
  assert.equal(firesAfter(GUST, 38, 90).length, 2);
});

test('it blows when the move strikes or misses, not when it is broken off, and never without a wind', () => {
  for (const [strikes, left] of [
    [(b, user, foe) => pbStrikeGround(b, user, foe, HURRICANE), 0],
    [(b, user, foe) => pbWindMisses(b, foe, HURRICANE), 0],
    [(b, user) => (user.action = null), 1],
  ]) {
    const { b, user, foe } = battle();
    pbReachGround(b, 200, 200, 18, 'fire');
    pbRaiseWind(b, user, HURRICANE);
    b.run(10);
    assert.equal(b.pbBlaze.fires.length, 1);
    strikes(b, user, foe);
    b.run(40);
    assert.equal(b.pbBlaze.fires.length, left);
  }
  assert.equal(firesAfter({ name: 'Tackle', type: 'normal', power: 40, cat: 'phys' }, 18, 2).length, 1);
});

test('a burning crate burns faster, and its sparks light what stands downwind', () => {
  const { b, user, foe } = battle([200, 200], [240, 200]),
    [crate, next] = b.props.crates;
  b.pbGrowsAt = () => false;
  crate.heat = 60;
  pbReachGround(b, 190, 200, 12, 'fire');
  b.run(40);
  assert.ok(crate.burning && !next.burning);
  const { burnt } = crate;
  pbRaiseWind(b, user, HURRICANE);
  pbStrikeGround(b, user, foe, HURRICANE);
  b.run(30);
  assert.ok(crate.burnt > burnt + 30 / 300 + 0.05);
  assert.ok(next.burning);
});
