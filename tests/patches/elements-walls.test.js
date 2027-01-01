// Walls of stone and ice (engine/patches/57-elements/walls.js) and how the computer uses them (cover.js): what raises one, what it stops and
// for how long, how a wave parts round it, and when a Pokémon hides behind it and leaps out again. Rocks and trees: arena-things.test.js.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const sourceOf = (file) => fs.readFileSync(path.join(__dirname, '../../engine/patches/57-elements', file), 'utf8');
const seats = new WeakMap();
// The names of the engine (and of other patches) the code uses.
const ENGINE = {
  PB_WATER_STOPS: { steam: [], foam: [] },
  PB_EMBER: [],
  PB_SMOKE: [],
  PB_BODY_LENGTHS: ['x', 'y', 'z', 'radius', 'bodyH'],
  pbSpace: 1,
  pbInSpace: (_, k, run) => run(),
  pbTargetOf: (f) => f.opp,
  pbCellHash: () => 0.5,
  pbCratePuff: () => ({}),
  pbWeatherNow: () => ({ lights: 1 }),
  pbOrbMove: (f) => f.lastMove,
  pbStrength: (f, power) => power * (f.strong ?? 1),
  pbWhoMissed: (b, target) => b.fighters.find((f) => f !== target),
  t1s: null,
  Io: (type, types) => (type === 'fire' && types[0] === 'grass' ? 2 : 1),
  xGa: (_, f) => seats.get(f),
  pbIsShot: ({ cat }) => cat === 'spec', // (38-size-logic)
  pbIsTold: () => false, // (77-ways-of-fighting)
};
const NAMES =
  'PB_WALL, PB_ICE_WAVE_WALL, pbRaiseWall, pbPastWalls, pbAimAt, pbMeetWalls, pbLeeOf, pbIsInLee, pbIsWalled, pbWallTempts, pbCoverPlan, pbKeepNear, pbNeedsNoGuard';
const E = new Function(...Object.keys(ENGINE), `${['walls.js', 'cover.js'].map(sourceOf).join('\n')}\nreturn { ${NAMES} };`)(
  ...Object.values(ENGINE),
);
globalThis.rkWalkK = () => 1;

const STONE_EDGE = { name: 'Stone Edge', type: 'rock', cat: 'phys', power: 100, range: [40, 200] };
const AVALANCHE = { name: 'Avalanche', type: 'ice', cat: 'phys', power: 60, range: [40, 200] };
const FLAMETHROWER = { name: 'Flamethrower', type: 'fire', cat: 'spec', power: 90, range: [40, 200], beam: true };
const FIRE_BLAST = { name: 'Fire Blast', type: 'fire', cat: 'spec', power: 110, range: [40, 200] };
const THUNDERBOLT = { name: 'Thunderbolt', type: 'electric', cat: 'spec', power: 90, range: [40, 200] };
const SURF = { name: 'Surf', type: 'water', cat: 'spec', power: 90, range: [40, 260] };

/** A battle between two Pokémon 150 apart; the second one's Stone Edge (or another move) has raised a wall before the first. */
function battleOf(raisedBy = STONE_EDGE) {
  const visuals = [],
    b = {
      W: 660,
      H: 450,
      tick: 100,
      texts: [],
      threats: [],
      sfx() {},
      wet() {},
      shakeAdd() {},
      text: (x, y, text) => b.texts.push(text),
      visual: (v) => visuals.push(v),
      run(ticks) {
        for (let n = 0; n < ticks; n++) {
          b.tick++;
          for (const v of [...visuals]) if (v.update?.()) visuals.splice(visuals.indexOf(v), 1);
          for (const f of b.fighters) b.terrain?.(f);
        }
      },
    };
  b.fighters = [230, 380].map((x, side) => ({
    b,
    side,
    x,
    y: 225,
    z: 0,
    kvx: 0,
    kvy: 0,
    radius: 12,
    bodyH: 36,
    hp: 100,
    maxHp: 100,
    types: ['normal'],
    style: { speed: 1, airSpeed: 1 },
    moves: [],
    actionSerial: 1,
    ai: { nextAttack: 1e9, plan: null },
    moveAnim() {},
  }));
  const [one, other] = b.fighters;
  Object.assign(one, { opp: other });
  Object.assign(other, { opp: one });
  if (raisedBy) {
    E.pbRaiseWall(b, other, one, raisedBy);
    b.run(E.PB_WALL.waits + E.PB_WALL.rises);
  }
  return b;
}
const uses = (f, move) => Object.assign(f, { lastMove: move, action: {}, actionIsMove: true, actionSerial: f.actionSerial + 1 });
const noPick = () => null;

test('Stone Edge leaves a wall before its target; not without room, and no more than two at a time', () => {
  const b = battleOf(),
    [one, other] = b.fighters,
    [wall] = b.pbWalls.walls;
  assert.ok(wall.stands() && wall.x > one.x + one.radius && wall.x < other.x, 'between them');
  other.x = one.x + 40;
  other.actionSerial++;
  E.pbRaiseWall(b, other, one, STONE_EDGE);
  assert.equal(b.pbWalls.walls.length, 1, 'no room');
  for (let n = 0; n < 2; n++) {
    other.x = 380 + 30 * n;
    other.actionSerial++;
    E.pbRaiseWall(b, other, one, STONE_EDGE);
    b.run(1);
  }
  assert.equal(b.pbWalls.walls.length, 2);
  b.run(E.PB_WALL.waits + E.PB_WALL.stands + E.PB_WALL.sinks);
  assert.equal(b.pbWalls.walls.length, 0, 'gone after a while');
});

test('it stops the fire and the water of both sides, and nothing else', () => {
  const b = battleOf(),
    [one, other] = b.fighters,
    [wall] = b.pbWalls.walls;
  assert.equal(E.pbPastWalls(b, one, other, FLAMETHROWER, { frac: 0.1 }), null);
  assert.equal(E.pbPastWalls(b, other, one, { ...SURF, name: 'Water Gun', power: 40 }, {}), null);
  assert.ok(E.pbIsWalled(b, other), 'that was no miss');
  assert.ok(wall.left < 1 && wall.left > 0.3, `${wall.left}`);
  const opts = {};
  assert.deepEqual(E.pbPastWalls(b, one, other, THUNDERBOLT, opts), [other, opts]);
  one.z = 200;
  assert.equal(E.pbPastWalls(b, one, other, FLAMETHROWER, opts)[1], opts, 'from high up it goes over');
});

test('fire melts ice, and what is left of it goes on; stone takes far more', () => {
  const leftOver = (raisedBy) => {
    const b = battleOf(raisedBy),
      past = E.pbPastWalls(b, ...b.fighters, FIRE_BLAST, {});
    return past ? past[1].frac : 0;
  };
  assert.equal(leftOver(STONE_EDGE), 0);
  const ice = leftOver(AVALANCHE);
  assert.ok(ice > 0.4 && ice < 0.7, `${ice}`);
});

test('a move aims at the wall as long as it stands, then at the target', () => {
  const b = battleOf(),
    [one, other] = b.fighters,
    [wall] = b.pbWalls.walls,
    aim = E.pbAimAt(b, one, other, FLAMETHROWER);
  assert.ok(Math.abs(aim.x - wall.x) < 12 && aim.pbReal === other);
  aim.hp = 1;
  assert.equal(other.hp, 100, 'nothing it does to the wall reaches the target');
  wall.fall(0);
  b.run(1);
  assert.equal(aim.x, other.x);
  assert.equal(E.pbAimAt(battleOf(), one, other, THUNDERBOLT), other);
});

test('nobody walks through it; one thrown into it breaks it', () => {
  const b = battleOf(),
    [one] = b.fighters,
    [wall] = b.pbWalls.walls;
  one.x = wall.x - 3;
  b.run(1);
  assert.ok(wall.x - one.x >= E.PB_WALL.deep, 'held back');
  Object.assign(one, { x: wall.x - 5, kvx: 6 });
  b.run(2);
  assert.equal(b.pbWalls.walls.length, 0);
});

test('a wave parts round it and closes again; one much stronger runs it down', () => {
  const meet = (strong) => {
    const b = battleOf(),
      [one] = b.fighters,
      [wall] = b.pbWalls.walls,
      S = { s: wall.x - one.x },
      // (it runs to the right, straight at the wall)
      wave = { wave14: { ux: 1, uy: 0, nx: 0, ny: 1, ox: one.x, oy: one.y, f: Object.assign(one, { lastMove: SURF, strong }) } };
    E.pbMeetWalls({ b, S, wave }, () => 0);
    return { b, S };
  };
  const { b, S } = meet(1);
  assert.equal(b.pbWalls.walls.length, 1);
  assert.ok(E.pbIsInLee(S, S.s + 30, 0) && !E.pbIsInLee(S, S.s + 30, 80) && !E.pbIsInLee(S, S.s + E.PB_WALL.lee + 10, 0));
  S.s += 30;
  assert.equal(E.pbLeeOf(S, 0), 0);
  assert.equal(E.pbLeeOf(S, 120), 1);
  S.s += E.PB_WALL.lee;
  assert.equal(E.pbLeeOf(S, 0), 1);
  const smashed = meet(3);
  smashed.b.run(1);
  assert.ok(!smashed.S.lees && !smashed.b.pbWalls.walls.length);
});

test('the computer runs behind a wall from a flame, holds still there, and shoots what the wall does not stop', () => {
  const b = battleOf(),
    [hider, foe] = b.fighters,
    [wall] = b.pbWalls.walls;
  hider.y += 50; // out of its cover
  assert.equal(E.pbCoverPlan(b, hider, foe, noPick), null, 'nothing is coming');
  uses(foe, FLAMETHROWER);
  const run = E.pbCoverPlan(b, hider, foe, noPick);
  assert.equal(run.name, 'escape');
  for (let n = 0; n < 200; n++) {
    seats.set(hider, { dodgeReady: 1e9 }); // (it can not dash again yet: it runs)
    E.pbCoverPlan(b, hider, foe, noPick);
    b.run(1);
  }
  assert.ok(E.pbNeedsNoGuard(b, hider, foe) && wall.crossedBy(foe, hider) != null, 'behind it');
  const { x } = hider;
  assert.deepEqual(E.pbCoverPlan(b, hider, foe, noPick), {});
  assert.equal(hider.x, x, 'it holds still');
  hider.ai.nextAttack = 0;
  assert.equal(E.pbCoverPlan(b, hider, foe, () => THUNDERBOLT).move, THUNDERBOLT);
  hider.ai.plan = null;
  assert.equal(E.pbCoverPlan(b, hider, foe, () => FLAMETHROWER).move, undefined);
  E.pbPastWalls(b, foe, hider, FLAMETHROWER, { frac: 0.1 });
  assert.ok(E.pbCoverPlan(b, hider, foe, noPick));
  b.run(30);
  assert.equal(E.pbCoverPlan(b, hider, foe, noPick), null, 'the flame is over');
  assert.ok(E.pbWallTempts(hider, foe, FLAMETHROWER) < 1 && E.pbWallTempts(hider, foe, THUNDERBOLT) === 1);
});

test('it leaps aside before the wall breaks, and does not trust one that will not hold', () => {
  const b = battleOf(AVALANCHE),
    [one, other] = b.fighters,
    [wall] = b.pbWalls.walls;
  uses(one, FLAMETHROWER);
  assert.deepEqual(E.pbCoverPlan(b, other, one, noPick), {}, 'it waits behind the ice');
  while (E.pbPastWalls(b, one, other, FLAMETHROWER, { frac: 0.1 }) === null) {
    const plan = E.pbCoverPlan(b, other, one, noPick);
    if (!plan.name) continue;
    assert.equal(plan.name, 'dodge');
    assert.ok(Math.abs(Math.sin(plan.ang)) > 0.9, 'to the side');
    assert.ok(wall.left > 0, 'in time');
    assert.ok(E.pbNeedsNoGuard(b, other, one), 'and does not guard instead');
    return;
  }
  assert.fail('the ice broke first');
});

test('whom the player tells what to do does not hide; one that is weak to fire stays near a wall between its moves', () => {
  const b = battleOf(),
    [one, other] = b.fighters;
  uses(one, FLAMETHROWER);
  seats.set(other, { wantMove: {} });
  assert.equal(E.pbCoverPlan(b, other, one, noPick), null);
  one.moves = [FLAMETHROWER];
  other.y += 60;
  assert.equal(E.pbKeepNear(b, other, one), null);
  other.types = ['grass'];
  assert.ok(E.pbKeepNear(b, other, one).y < 0, 'back to it');
});
