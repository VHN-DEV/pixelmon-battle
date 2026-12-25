// The traps on the floor under the moves (engine/patches/57-elements/traps.js): what a wave washes away and what it leaves, how much fire a
// sticky web takes, and what the computer makes of it.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const sourceOf = (file) => fs.readFileSync(path.join(__dirname, '../../engine/patches/57-elements', file), 'utf8');
// The names of the engine (and of other patches) the code uses.
const ENGINE = {
  pbStrikeThings() {},
  pbBlowThings() {},
  v0: { fire: [] },
  PB_WATER_STOPS: { steam: [] },
  PB_HEAT: 2,
  pbCellHash: () => 0.5,
  G: () => 0.5,
  pbReachPlants() {},
  pbSoakFloor() {},
  pbSoakBehind() {},
  pbShockWater() {},
  pbMeetWalls() {},
  pbIsInLee: () => false,
  XWs: ({ x, y }) => [-1, 0, 1].map((n) => ({ x: x + 20 * n, y })),
  uN: ({ cx, cy, stones }, n) => ({ x: cx, y: cy, z: stones[n], r: 4, seed: n }),
  eN1: (b, side) => (b.stealthRock[side] = null),
  yKe: (b, side) => (b.spikes[side]?.length || 0) + (b.toxicSpikes[side] ? 1 : 0) + (b.stealthRock[side] ? 1.5 : 0),
};
const FILES = ['ground.js', 'crates.js', 'weather.js', 'traps.js'];
const { pbReachGround, PbCargo, pbTendDeadWeb, pbWashTempts } = new Function(
  ...Object.keys(ENGINE),
  `${FILES.map(sourceOf).join('\n')}\nreturn { pbReachGround, PbCargo, pbTendDeadWeb, pbWashTempts };`,
)(...Object.values(ENGINE));

/** An arena with a trap of each kind at x = 200 (side 0) and at x = 400 (side 1). */
function arenaWithTraps() {
  const visuals = [],
    both = (trapAt) => [trapAt(200), trapAt(400)];
  const b = {
    W: 660,
    H: 450,
    bounds: { minX: 10, maxX: 650, minY: 10, maxY: 440 },
    tick: 0,
    frame: 0,
    rk: {},
    fx: { add() {} },
    sfx() {},
    texts: [],
    text: (x, y, text) => b.texts.push(text),
    visual: (v) => visuals.push(v),
    props: { crates: [] },
    spikes: both((x) => [{ x, y: 100 }]),
    toxicSpikes: both((x) => [{ x, y: 90 }]),
    stealthRock: both((x) => ({ cx: x, cy: 110, stones: [10, 14] })),
    _b20Web: both((x) => ({ x, y: 100, R: 60, sq: 0.42, seed: 5, hit: new Set() })),
    /** A wave runs along x, from x = 100 as far as `to`. */
    wave(to, h = 60) {
      const S = { s: 0, h },
        pos = (across, along) => ({ x: 100 + along, y: 100 + across }),
        wave = { wave14: { w: S, pos, hAt: () => S.h, half: 150, ox: 100, oy: 100, ux: 1, uy: 0, nx: 0, ny: 1 } };
      wave.cargo = new PbCargo(b, wave);
      for (; S.s < to - 100; S.s += 2) b.run(1);
      return wave;
    },
    run(ticks) {
      for (let n = 0; n < ticks; n++) {
        b.tick++;
        for (const v of [...visuals]) if (v.update()) visuals.splice(visuals.indexOf(v), 1);
      }
    },
    lie: (side) => [b.spikes[side].length > 0, !!b.toxicSpikes[side], !!b.stealthRock[side], !!b._b20Web[side]],
  };
  return b;
}
const ALL = [true, true, true, true],
  NONE = [false, false, false, false];

test('a wave washes away the traps its front comes to, on both sides, and leaves those before it', () => {
  const b = arenaWithTraps(),
    [web] = b._b20Web,
    wave = b.wave(300);
  assert.deepEqual([b.lie(0), b.lie(1)], [NONE, ALL], 'half way');
  assert.equal(b.toxicSpikes[0], null, 'the engine asks whether there is a list');
  assert.ok(web.dead && web.pbEnds);
  assert.equal(b.texts.length, 4, 'told once for each kind');
  assert.ok(wave.cargo.things.length >= 3 + 1 + 2, 'it carries them');
  b.run(200); // (it is frozen there)
  assert.ok(!pbTendDeadWeb(b, web));
  wave.dead = true;
  b.run(90);
  assert.ok(pbTendDeadWeb(b, web));
  assert.deepEqual([b.lie(0), b.lie(1), wave.cargo.things.length], [NONE, ALL, 0], 'and they do not come back');
  b.toxicSpikes[2] = [{ x: 420, y: 100 }]; // (a battle of more than two sides)
  b.wave(500);
  assert.deepEqual([b.lie(1), b.toxicSpikes[2]], [NONE, null]);
});

test('a ripple moves no traps, a low wave no stones that float above it, and no wave those that stay for good', () => {
  const b = arenaWithTraps();
  b.wave(500, 10);
  assert.deepEqual([b.lie(0), b.lie(1)], [ALL, ALL]);
  b.stealthRock[0].stones = [50];
  b.stealthRock[1].locked = true;
  b.wave(500, 40);
  for (const side of [0, 1]) assert.deepEqual(b.lie(side), [false, false, true, false]);
});

test('fire lights a web it reaches, and burns all of it; in rain it takes more', () => {
  const b = arenaWithTraps(),
    [web] = b._b20Web;
  pbReachGround(b, 200, 200, 30, 'fire'); // beside it
  pbReachGround(b, 200, 100, 30, 'water');
  pbReachGround(b, 200, 100, 3, 'fire'); // a spark
  assert.deepEqual(b.lie(0), ALL);
  b.rk.weather = { kind: 'rain', until: 1e9, at: 0 };
  pbReachGround(b, 200, 100, 3, 'fire');
  assert.ok(b._b20Web[0], 'wet silk');
  b.rk.weather = null;
  pbReachGround(b, 230, 100, 30, 'fire');
  assert.deepEqual([b.lie(0), b.lie(1)], [[true, true, true, false], ALL], 'only the web burns, and only that one');
  assert.ok(web.dead && web.pbEnds.fire.x === 30);
  let ticks = 0;
  while (!pbTendDeadWeb(b, web) && ticks < 1000) (b.tick++, ticks++);
  assert.ok(ticks > 60 && ticks < 180, `${ticks} ticks`);
});

test('the computer likes a wave more for the traps on its own side, less for those it has laid', () => {
  const b = arenaWithTraps(),
    team = (...fainted) => ({ mons: fainted.map((is) => ({ fainted: is })) }),
    tempts = (name = 'Surf') => pbWashTempts({ b, side: 0 }, { side: 1 }, { name });
  b.teams = [team(false, false), team(false, true)];
  assert.ok(tempts() > 1.5, 'the foe has nobody left to hurt');
  assert.equal(tempts('Water Gun'), 1);
  b.teams.reverse();
  assert.equal(tempts(), 0.5);
});
