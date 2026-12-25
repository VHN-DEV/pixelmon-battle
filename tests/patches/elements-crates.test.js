// The wooden crates of an arena under the moves (engine/patches/57-elements/crates.js): how much fire lights one, what puts it out, what is
// left of it, and what a wave does with those in its way.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const sourceOf = (file) => fs.readFileSync(path.join(__dirname, '../../engine/patches/57-elements', file), 'utf8');
// The names of the engine (and of other patches) the code uses.
const ENGINE = {
  pbStrikeThings() {},
  v0: { fire: [] },
  PB_WATER_STOPS: { steam: [] },
  PB_HEAT: 2,
  pbCellHash: () => 0.5,
  pbReachPlants() {},
  pbSoakFloor() {},
  pbSoakBehind() {},
  pbShockWater() {},
  pbRaiseWall() {},
  pbMeetWalls() {},
  pbIsInLee: () => false,
};
const { pbReachGround, pbStrikeGround, PbCargo, PB_CRATE } = new Function(
  ...Object.keys(ENGINE),
  `${['ground.js', 'crates.js', 'weather.js', 'traps.js', 'dust.js'].map(sourceOf).join('\n')}\nreturn { pbReachGround, pbStrikeGround, PbCargo, PB_CRATE };`,
)(...Object.values(ENGINE));

/** An arena with crates; run(n) lets n ticks pass. */
function arenaWith(...places) {
  const visuals = [];
  const b = {
    W: 660,
    H: 450,
    bounds: { minX: 10, maxX: 650, minY: 10, maxY: 440 },
    tick: 0,
    frame: 0,
    fx: { add() {} },
    sfx() {},
    decals: { blob() {} },
    visual: (v) => visuals.push(v),
    smashed: [],
    props: {
      crates: places.map(([x, y]) => ({ x, y, alive: true })),
      smash(crate) {
        crate.alive = false;
        b.smashed.push(crate);
      },
    },
    run(ticks) {
      for (let n = 0; n < ticks; n++) {
        b.tick++;
        for (const v of [...visuals]) if (v.update()) visuals.splice(visuals.indexOf(v), 1);
      }
    },
  };
  return b;
}

test('a crate burns only from enough fire, falls in, and water puts it out before that', () => {
  const b = arenaWith([100, 100], [300, 100], [500, 100]),
    [near, far, doused] = b.props.crates;
  pbReachGround(b, 100, 100, 6, 'fire'); // a lick of a flame
  assert.ok(!near.burning, 'singed only');
  pbReachGround(b, 100, 100, 34, 'fire');
  pbReachGround(b, 500, 100, 34, 'fire');
  assert.ok(near.burning && doused.burning && !far.heat);
  b.run(60);
  pbReachGround(b, 500, 100, 6, 'water'); // too little
  assert.ok(doused.burning);
  pbReachGround(b, 500, 100, 34, 'water');
  assert.ok(!doused.burning && doused.alive);
  b.run(PB_CRATE.burns);
  assert.ok(!near.alive, 'burnt down');
  assert.ok(doused.alive && far.alive);
});

test('a wet crate takes more fire, until it has dried', () => {
  const b = arenaWith([100, 100]),
    [crate] = b.props.crates;
  pbReachGround(b, 100, 100, 20, 'water');
  pbReachGround(b, 100, 100, 20, 'fire');
  assert.ok(!crate.burning);
  b.run(PB_CRATE.wettest / -PB_CRATE.settles);
  pbReachGround(b, 100, 100, 20, 'fire');
  assert.ok(crate.burning);
});

test('a beam of fire lights what it passes on its way, a blow only what stands by its target', () => {
  const users = [
    { x: 50, y: 100 },
    { x: 350, y: 100 },
  ];
  for (const [cat, lights] of [
    ['spec', true],
    ['phys', false],
  ]) {
    const b = arenaWith([200, 100]);
    pbStrikeGround(b, ...users, { type: 'fire', cat, power: 90 });
    assert.equal(!!b.props.crates[0].burning, lights, cat);
  }
});

test('a wave lifts the crates in its way, puts them out, carries them and dashes them to pieces', () => {
  const b = arenaWith([200, 100], [200, 400]),
    [inWay, beside] = b.props.crates,
    S = { s: 0, h: 60 }, // the wave runs along x from (100, 100)
    pos = (across, along) => ({ x: 100 + along, y: 100 + across }),
    wave = { wave14: { w: S, pos, hAt: () => S.h, half: 150, ox: 100, oy: 100, ux: 1, uy: 0, nx: 0, ny: 1 } };
  pbReachGround(b, 200, 100, 34, 'fire');
  const cargo = new PbCargo(b, wave);
  for (; S.s < 250; S.s += 2) b.run(1);
  assert.ok(!inWay.alive && !inWay.burning, 'it is in the wave');
  assert.equal(cargo.things.length, 1);
  assert.ok(Math.abs(cargo.things[0].x - 345) < 12 && cargo.things[0].z > 30, 'near its front, high up');
  assert.ok(beside.alive);
  wave.dead = true;
  b.run(90);
  assert.deepEqual(b.smashed, [inWay]);
  assert.equal(cargo.things.length, 0);
});
