// Fire on what grows (engine/patches/57-elements/blaze.js): how much of it lights the grass, whom it hurts, what puts it out, and that what
// has burnt does not burn again.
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
  PB_FIRE_UP: { x: 0, y: -1 },
  pbPacked: () => 0,
  pbCellHash: () => 0.5,
  pbFloorAt: () => ({}),
  Y: (v, from, to) => Math.min(to, Math.max(from, v)),
  aAt: (f) => !f.flies,
};
const { pbReachGround, pbGrowsAt, PB_BLAZE } = new Function(
  ...Object.keys(ENGINE),
  `${['ground.js', 'crates.js', 'blaze.js', 'weather.js', 'traps.js'].map(sourceOf).join('\n')}\nreturn { pbReachGround, pbGrowsAt, PB_BLAZE };`,
)(...Object.values(ENGINE));

/** An arena whose left half is grass; run(n) lets n ticks pass. */
function arenaWith(...fighters) {
  let visuals = [];
  const b = {
    W: 600,
    H: 400,
    tick: 1,
    fighters,
    rng: { chance: () => false },
    fx: { add() {} },
    sfx() {},
    decals: { blob() {} },
    visual: (v) => visuals.push(v),
    chip: (f, much) => (f.hp -= much),
    props: { crates: [], smash() {} },
    pbGrowsAt: (x) => x < 300,
    run(ticks) {
      for (let n = 0; n < ticks; n++) {
        b.tick++;
        visuals = visuals.filter((v) => !v.update());
      }
    },
  };
  return b;
}
const monAt = (x, y, more) => ({ x, y, hp: 160, maxHp: 160, types: ['normal'], ...more });

test('enough fire lights the grass, at once or bit by bit; bare floor does not burn', () => {
  const b = arenaWith();
  pbReachGround(b, 100, 100, 15, 'fire'); // a fireball flies over it
  assert.equal(b.pbBlaze.fires.length, 0);
  pbReachGround(b, 100, 100, 15, 'fire', 0.3); // some more of it
  assert.equal(b.pbBlaze.fires.length, 1);
  pbReachGround(b, 450, 100, 36, 'fire');
  pbReachGround(b, 100, 300, 36, 'fire');
  assert.equal(b.pbBlaze.fires.length, 2);
  for (let n = 0; n < 40; n++) {
    pbReachGround(b, 200, 200, 8, 'fire', 0.05); // a spark now and then: it goes out each time
    b.run(20);
  }
  assert.ok(!b.pbBlaze.fires.some(({ x }) => x === 200));
});

test('it hurts who stands in it, not Fire types nor those in the air, then leaves ash that does not burn', () => {
  const [stands, ofFire, flies, away] = [
      monAt(100, 100),
      monAt(100, 100, { types: ['fire'] }),
      monAt(100, 100, { flies: true }),
      monAt(200, 300),
    ],
    b = arenaWith(stands, ofFire, flies, away);
  pbReachGround(b, 100, 100, 36, 'fire');
  assert.ok(b.pbBlaze.wayOut(stands) != null && b.pbBlaze.wayOut(away) == null);
  b.run(PB_BLAZE.burns + 1);
  assert.ok(stands.hp < 160 && stands.hp >= 110, `${stands.hp}`);
  assert.deepEqual(
    [ofFire, flies, away].map(({ hp }) => hp),
    [160, 160, 160],
  );
  assert.equal(b.pbBlaze.fires.length, 0);
  pbReachGround(b, 100, 100, 36, 'fire');
  assert.equal(b.pbBlaze.fires.length, 0);
});

test('enough water puts it out', () => {
  const b = arenaWith();
  pbReachGround(b, 100, 100, 36, 'fire');
  pbReachGround(b, 100, 100, 6, 'water');
  b.run(1);
  assert.equal(b.pbBlaze.fires.length, 1);
  pbReachGround(b, 100, 100, 26, 'water');
  b.run(1);
  assert.equal(b.pbBlaze.fires.length, 0);
});

test('wet grass takes far more fire', () => {
  const b = arenaWith();
  b.pbSoak = { at: () => 1 };
  pbReachGround(b, 100, 100, 36, 'fire');
  assert.equal(b.pbBlaze.fires.length, 0);
  pbReachGround(b, 100, 100, 36, 'fire');
  assert.equal(b.pbBlaze.fires.length, 1);
});

test('Grassy Terrain burns on any floor, and a fire eats it up', () => {
  const b = arenaWith(),
    terrain = { kind: 'grassy', x: 450, y: 200, r: 80, born: 0, until: 1000 };
  b.rkTerrains = [terrain];
  assert.ok(pbGrowsAt(b, 450, 200) && !pbGrowsAt(b, 550, 200));
  pbReachGround(b, 450, 200, 36, 'fire');
  b.run(PB_BLAZE.burns);
  assert.ok(terrain.until < 700, `${terrain.until}`);
});
