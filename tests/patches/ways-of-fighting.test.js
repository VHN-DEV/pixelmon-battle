// Each Pokémon of the computer's fights in its own way (engine/patches/77-ways-of-fighting): which one it takes against whom, and where that
// leads it.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/77-ways-of-fighting/prelude.js'), 'utf8');
globalThis.rkWalkK = () => 1;
// The names of the engine (and of other patches) the code uses.
const ENGINE = {
  Io: (type, types) => ({ 'water>fire': 2, 'fire>water': 0.5 })[`${type}>${types[0]}`] ?? 1,
  TI1: () => false,
  mu0: (f, move) => f.b.tick - (f.lastUsed[move.name] ?? -1e9) >= move.cooldown && (f.energy ?? 60) >= 60,
  t1s: (f, cat) => f.st[cat === 'phys' ? 'atk' : 'spa'],
  xGa: (b, f) => f.seat,
  // (74-energy: a move of 60, ten a second)
  pbEnergyCost: () => 60,
  pbEnergyOf: (b, f) => f.energy,
  PB_ENERGY: { perTick: 10 / 60 },
  pbIsLed: (b, f) => !f.seat.bot,
  pbGap: (f, foe) => Math.hypot(foe.x - f.x, foe.y - f.y),
};
const NAMES = 'PB_WAYS, pbWayToFight, pbStepsOf, pbLiesLow, pbWaitsForDiver, pbSwimsUnder, pbBreaksAway, pbWayTempts';
const E = new Function(...Object.keys(ENGINE), `${source}\nreturn { ${NAMES} };`)(...Object.values(ENGINE));

const move = (name, type, cat, range, more) => ({ name, type, cat, range, power: 90, cooldown: 200, ...more });
const FLAMETHROWER = move('Flamethrower', 'fire', 'spec', [49, 220]);
const PSYCHIC = move('Psychic', 'psychic', 'spec', [40, 126]);
const CRUNCH = move('Crunch', 'dark', 'phys', [20, 110]);

/** A battle of two of the computer's; what each has more: moves, speed, st, hp, types. */
function duel(mine = {}, its = {}, gap = 150) {
  const b = { rk: {}, tick: 1000, W: 800, H: 500, rng: { chance: (p) => p > 0, int: (least) => least } };
  const one = (side, x, { speed = 1, st, ...more }) => ({
    b,
    side,
    x,
    y: 250,
    z: 0,
    radius: 10,
    hp: 100,
    maxHp: 100,
    types: ['normal'],
    spec: {},
    style: { speed },
    st: { atk: 100, def: 100, spa: 100, spd: 100, ...st },
    moves: [CRUNCH],
    lastUsed: {},
    ai: { nextAttack: 1100, dashReady: 0 },
    seat: { bot: true, level: 3 },
    ...more,
  });
  const [f, foe] = (b.fighters = [one(0, 400, mine), one(1, 400 + gap, its)]);
  Object.assign(f, { opp: foe });
  Object.assign(foe, { opp: f });
  return { b, f, foe, way: () => E.pbWayToFight(b, f, foe).name };
}

test('its way goes by reach, speed, power and defence', () => {
  assert.equal(duel({ moves: [FLAMETHROWER] }).way(), 'kite', 'it reaches further');
  assert.equal(duel({}, { moves: [FLAMETHROWER] }).way(), 'close', 'its foe reaches further');
  assert.equal(duel({ speed: 1.5, st: { def: 40 } }).way(), 'dart', 'fast, but it would lose blow for blow');
  assert.equal(duel({ st: { def: 220 } }).way(), 'press', 'thick skin');
  assert.equal(duel({ st: { atk: 200 } }).way(), 'press', 'power');
  assert.equal(duel().way(), 'duel', 'an even match');
});

test('it fights differently as the battle turns', () => {
  assert.equal(duel({ moves: [PSYCHIC] }, { moves: [PSYCHIC], hp: 30 }).way(), 'press', 'its foe is nearly beaten');
  assert.equal(duel({ moves: [PSYCHIC], speed: 1.3, hp: 30 }, { moves: [PSYCHIC] }).way(), 'dart', 'it is itself');
  assert.notEqual(duel({ moves: [FLAMETHROWER] }, { speed: 2 }).way(), 'kite', 'it cannot run from one so fast');
  assert.equal(duel({ lastUsed: { Crunch: 950 } }).way(), 'away', 'its only move is on its wait');
  assert.equal(duel({ lastUsed: { Crunch: 810 } }).way(), 'duel', 'which is nearly over');
});

/** Lets one step by its way for a while, its foe standing or coming on: the gap at the end and the least distance to an edge. */
function walk({ b, f, foe }, ticks, foeSpeed = 0) {
  let edge = Infinity;
  for (let n = 0; n < ticks; n++, b.tick++) {
    const gap = ENGINE.pbGap(f, foe),
      step = E.pbStepsOf(b, f, foe, f.ai.plan, gap),
      size = Math.max(1, Math.hypot(step.x, step.y));
    f.x += (step.x / size) * step.k * f.style.speed;
    f.y += (step.y / size) * step.k * f.style.speed;
    foe.x += ((f.x - foe.x) / gap) * foeSpeed;
    foe.y += ((f.y - foe.y) / gap) * foeSpeed;
    edge = Math.min(edge, f.x, b.W - f.x, f.y, b.H - f.y);
  }
  return { gap: ENGINE.pbGap(f, foe), edge };
}

test('one that kites stays where only it can strike, and does not let itself be cornered', () => {
  const near = duel({ moves: [FLAMETHROWER] }, {}, 60);
  near.f.ai.nextAttack = 1e9;
  const { gap } = walk(near, 300);
  assert.ok(gap > 115 && gap < 215, `${gap} apart: beyond Crunch, within Flamethrower`);
  const chased = duel({ moves: [FLAMETHROWER] }, {}, 60);
  chased.f.ai.nextAttack = 1e9;
  const run = walk(chased, 900, 0.9);
  assert.ok(run.edge > 0 && run.gap > 60, `${run.gap} apart, ${run.edge} from the edge`);
});

test('in a Battle Royale it runs back into the ring, and does not back off out of it', () => {
  const one = duel({ moves: [FLAMETHROWER] }, {}, 60);
  one.f.ai.nextAttack = 1e9;
  one.b.royale = { ring: { x: 400, y: 250, r: 120 } };
  let far = 0;
  for (let n = 0; n < 20; n++) {
    walk(one, 20, 0.5);
    far = Math.max(far, Math.hypot(one.f.x - 400, one.f.y - 250));
  }
  assert.ok(far < 120, `${far} from its middle`);
  one.f.x = 200;
  assert.ok(E.pbStepsOf(one.b, one.f, one.foe, null, 200).x > 0.9);
});

test('one that is outreached runs in to where its foe strikes badly', () => {
  const one = duel({}, { moves: [FLAMETHROWER] }, 260);
  assert.ok(walk(one, 200).gap < 100);
});

test('it breaks away with a dash from a foe that has come too near, but not from its own blow', () => {
  const one = duel({ moves: [FLAMETHROWER] }, {}, 40);
  E.pbStepsOf(one.b, one.f, one.foe, null, 40);
  const dash = E.pbBreaksAway(one.b, one.f, one.foe);
  assert.equal(dash.name, 'dash-out');
  assert.ok(Math.cos(dash.ang) < 0, 'away from it');
  assert.equal(E.pbBreaksAway(one.b, one.f, one.foe), null, 'the dash has its wait');
  Object.assign(one.f.ai, { dashReady: 0, plan: FLAMETHROWER, nextAttack: 0 });
  assert.equal(E.pbBreaksAway(one.b, one.f, one.foe), null);
});

test('one that kites likes the moves that reach further than its foe', () => {
  const { b, f, foe } = duel({ moves: [FLAMETHROWER] });
  E.pbStepsOf(b, f, foe, null, 150);
  assert.ok(E.pbWayTempts(f, foe, FLAMETHROWER) > E.pbWayTempts(f, foe, { ...CRUNCH, range: [20, 80] }));
});

test("the player's Pokémon that waits for an order goes by the moves it knows", () => {
  const { b, f, foe } = duel({ moves: [], pbMoves: [FLAMETHROWER], seat: { bot: false } });
  assert.equal(E.pbWayToFight(b, f, foe).name, 'kite');
});

test('while its strong moves are on their wait, one that dives hides under deep water, others run', () => {
  const TACKLE = { ...CRUNCH, name: 'Tackle', power: 30 };
  assert.equal(duel({ moves: [CRUNCH, TACKLE], lastUsed: { Crunch: 950 } }).way(), 'duel', 'the strong one is long gone: it makes do');
  const one = duel({ moves: [CRUNCH, TACKLE], lastUsed: { Crunch: 850 }, ai: { nextAttack: 1000, dashReady: 0, plan: TACKLE } }, {}, 90);
  assert.equal(one.way(), 'away', 'it is back soon');
  assert.ok(E.pbStepsOf(one.b, one.f, one.foe, TACKLE, 90).x < 0, 'away from its foe');
  assert.ok(one.f.ai.nextAttack > 1050, 'it saves its turn for it');
  // a lake to the north of it
  Object.assign(one.b, { pbLakeAt: (x, y) => y < 200, pbDives: () => true });
  const step = E.pbStepsOf(one.b, one.f, one.foe, TACKLE, 90);
  assert.ok(step.y < 0 && one.f.pbHides);
  one.f.y = 150;
  Object.assign(one.f, { hp: 30, lastUsed: {}, flying: true, flyT: 1, ai: { nextAttack: 1100, dashReady: 0 } });
  E.pbStepsOf(one.b, one.f, one.foe, CRUNCH, 90);
  assert.ok(one.f.pbHides && one.f.flyT > 1, 'one in danger dives between its attacks where it is, and stays in the air');
  one.f.moveAnim = () => {};
  E.pbSwimsUnder(one.b, one.f, one.foe);
  assert.ok(Math.hypot(one.f.x - 400, one.f.y - 150) > 0.9 && one.f.y < 180, 'struck at, it swims on under the deep water');
  one.f.ai.nextAttack = 1000;
  E.pbStepsOf(one.b, one.f, one.foe, CRUNCH, 90);
  assert.ok(!one.f.pbHides, 'but not when it is its turn');
  one.f.ai.nextAttack = 1100;
  one.b.pbFindsDivers = () => true;
  E.pbStepsOf(one.b, one.f, one.foe, CRUNCH, 90);
  assert.ok(!one.f.pbHides, 'nor from a foe that has a move ready which finds it there');
  Object.assign(one.b, { pbFindsDivers: () => false, pbDives: () => false });
  E.pbStepsOf(one.b, one.f, one.foe, TACKLE, 90);
  assert.ok(!one.f.pbHides);
});

test('where battles have energy, an empty Pokémon goes away, and one whose foe is empty presses it', () => {
  const empty = duel({ energy: 45 });
  empty.b.pbUsesEnergy = true;
  assert.equal(empty.way(), 'away', 'a second and a half to go');
  empty.f.energy = 58;
  assert.equal(empty.way(), 'duel', 'all but there');
  assert.equal(duel({}, { energy: 10 }).way(), 'press');
});

test('it chooses its move again once the strong one is back', () => {
  const TACKLE = { ...CRUNCH, name: 'Tackle', power: 30 },
    { b, f, foe } = duel({ moves: [CRUNCH, TACKLE], lastUsed: { Crunch: 850 }, ai: { nextAttack: 1000, dashReady: 0, plan: TACKLE } });
  E.pbStepsOf(b, f, foe, TACKLE, 150);
  assert.equal(f.ai.plan, TACKLE);
  b.tick = 1051;
  E.pbStepsOf(b, f, foe, TACKLE, 150);
  assert.equal(f.ai.plan, null);
  assert.equal(f.ai.nextAttack, 1000, 'and its turn is as before');
});

test('under the water it lies low while its foe strikes, but not under a move that finds it there', () => {
  const f = { underground: true, b: { pbFindsDivers: (one) => one.name === 'Earthquake' } };
  const strikes = (move) => ({ action: {}, actionIsMove: true, lastMove: move });
  assert.ok(E.pbLiesLow(f, strikes({ name: 'Stone Edge' })));
  assert.ok(!E.pbLiesLow(f, strikes({ name: 'Earthquake' })));
  assert.ok(E.pbLiesLow(f, { ...strikes({ name: 'Earthquake' }), action: null }), 'the quake is over');
  assert.ok(!E.pbLiesLow({}, strikes({})));
});

test('it does not strike over one that is under the water: it takes a move that finds it there, or waits', () => {
  const BOLT = move('Thunderbolt', 'electric', 'spec', [40, 200]);
  const { b, f, foe } = duel({ moves: [CRUNCH, BOLT], ai: { plan: CRUNCH } });
  Object.assign(b, { pbIsDiving: (one) => !!one.isUnder, pbFindsDivers: (one) => one.type === 'electric' });
  assert.ok(!E.pbWaitsForDiver(b, f, foe), 'it is not under the water');
  foe.isUnder = true;
  assert.ok(E.pbWaitsForDiver(b, f, foe));
  assert.equal(f.ai.plan, BOLT);
  assert.ok(!E.pbWaitsForDiver(b, f, foe), 'now it strikes');
  Object.assign(f, { ai: { plan: CRUNCH }, lastUsed: { Thunderbolt: 990 } });
  assert.ok(E.pbWaitsForDiver(b, f, foe) && f.ai.plan === CRUNCH, 'nothing ready that finds it');
  f.seat = { bot: false };
  assert.ok(!E.pbWaitsForDiver(b, f, foe), 'the player says when');
});

test('one in danger likes a move that takes it out of sight', () => {
  const DIG = move('Dig', 'ground', 'phys', [30, 140]);
  const { b, f, foe } = duel({ moves: [CRUNCH, DIG], hp: 30 });
  E.pbStepsOf(b, f, foe, null, 150);
  assert.ok(E.pbWayTempts(f, foe, DIG) > E.pbWayTempts(f, foe, CRUNCH));
});
