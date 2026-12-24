// Mud (engine/patches/57-elements/mud.js): how much water it takes, where, whom it slows, what dries it.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const sourceOf = (file) => fs.readFileSync(path.join(__dirname, '../../engine/patches/57-elements', file), 'utf8');
const PB_FLOORS = { soil: {}, stone: {} };
// The names of the engine (and of other patches) the code uses.
const ENGINE = {
  PB_FLOORS,
  PB_FLOOD_TILES: {},
  PB_HEAT: 2,
  pbPacked: () => 0,
  pbCellHash: () => 0.5,
  pbFloorAt: (b, x) => (x < 300 ? PB_FLOORS.soil : PB_FLOORS.stone), // earth on the left, tiles on the right
  pbGrowsAt: (b, x, y) => y > 300, // grass at the bottom
  pbReachPlants() {},
  aAt: (f) => !f.flies,
};
const { pbReachGround, pbSoakBehind, pbMudSlows, PB_SOAK } = new Function(
  ...Object.keys(ENGINE),
  `${['ground.js', 'crates.js', 'mud.js', 'weather.js', 'traps.js'].map(sourceOf).join('\n')}\nreturn { pbReachGround, pbSoakBehind, pbMudSlows, PB_SOAK };`,
)(...Object.values(ENGINE));

/** An arena; run(n) lets n ticks pass; speedAt: how fast one that walks there can. */
function arena() {
  let visuals = [];
  const b = {
    W: 600,
    H: 400,
    tick: 1,
    fighters: [],
    pbIs3DView: true, // (the rules are the same there, and nothing is drawn)
    fx: { add() {} },
    props: { crates: [] },
    get visuals() {
      return visuals;
    },
    visual: (v) => (visuals.push(v), v),
    run(ticks) {
      for (let n = 0; n < ticks; n++) {
        b.tick++;
        for (const v of visuals) v.isOver = v.update(); // (as the engine does: first the loop, then those that are over go)
        visuals = visuals.filter((v) => !v.isOver);
      }
    },
    speedAt: (x, y, more) => pbMudSlows({ b, x, y, types: ['normal'], ...more }),
  };
  return b;
}
/** The way of a wave from the left, 200 wide, along the middle. */
const WAVE = { ox: 0, oy: 200, ux: 1, uy: 0, nx: 0, ny: 1, half: 100 };

test('enough water turns bare earth to mud, not tiles, nor what is under grass', () => {
  const b = arena();
  for (const x of [100, 400]) pbReachGround(b, x, 200, 34, 'water');
  pbReachGround(b, 100, 360, 34, 'water');
  pbReachGround(b, 200, 200, 8, 'water');
  assert.ok(b.speedAt(100, 200) < 0.85, `${b.speedAt(100, 200)}`);
  assert.deepEqual([b.speedAt(400, 200), b.speedAt(100, 360), b.speedAt(200, 200), b.speedAt(100, 100)], [1, 1, 1, 1]);
  for (let n = 0; n < 6; n++) pbReachGround(b, 200, 200, 8, 'water'); // a stream that goes on
  assert.ok(b.speedAt(200, 200) < 1);
});

test('a wave soaks all it runs over; Water and Ground types and those in the air are not slowed', () => {
  const b = arena();
  pbSoakBehind(b, WAVE, 0, 200);
  assert.equal(b.speedAt(150, 150), 1 - PB_SOAK.slows);
  assert.equal(b.speedAt(150, 60), 1);
  assert.equal(b.speedAt(250, 200), 1);
  for (const more of [{ types: ['water'] }, { types: ['poison', 'ground'] }, { flies: true }]) assert.equal(b.speedAt(150, 150, more), 1);
});

test('it moves under the other visuals, and none of them misses a turn or has two', () => {
  const b = arena(),
    turns = [0, 0, 0];
  for (const n of [0, 1]) b.visual({ update: () => void turns[n]++ });
  pbReachGround(b, 100, 200, 34, 'water');
  b.visual({ update: () => void turns[2]++ });
  b.run(3);
  assert.deepEqual(turns, [3, 3, 3]);
  assert.equal(b.visuals[0], b.pbSoak.visual);
});

test('it dries by itself, sooner under Fire, and Ice makes it hard', () => {
  const b = arena();
  pbSoakBehind(b, WAVE, 0, 250);
  b.run(300);
  assert.ok(b.speedAt(100, 200) < 1 && b.speedAt(100, 200) > 1 - PB_SOAK.slows);
  pbReachGround(b, 60, 200, 34, 'fire');
  pbReachGround(b, 200, 200, 34, 'ice');
  assert.deepEqual([b.speedAt(60, 200), b.speedAt(200, 200)], [1, 1]);
  b.run(600);
  assert.equal(b.speedAt(100, 200), 1);
  b.run(200);
  assert.equal(b.pbSoak, null);
});
