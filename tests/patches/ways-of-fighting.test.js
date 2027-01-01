// Each Pokémon of the computer's fights in its own way (engine/patches/77-ways-of-fighting): which one it takes against whom, and where that
// leads it.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const source = ['prelude.js', 'ambush.js', 'bold.js']
  .map((file) => fs.readFileSync(path.join(__dirname, '../../engine/patches/77-ways-of-fighting', file), 'utf8'))
  .join('\n');
globalThis.rkWalkK = () => 1;
// The names of the engine (and of other patches) the code uses.
const ENGINE = {
  Io: (type, types) => ({ 'water>fire': 2, 'fire>water': 0.5 })[`${type}>${types[0]}`] ?? 1,
  TI1: () => false,
  pbTargetOf: (f) => f.opp,
  mu0: (f, move) => f.b.tick - (f.lastUsed[move.name] ?? -1e9) >= move.cooldown && (f.energy ?? 60) >= 60,
  t1s: (f, cat) => f.st[cat === 'phys' ? 'atk' : 'spa'],
  xGa: (b, f) => f.seat,
  // (74-energy: a move of 60, ten a second)
  pbEnergyCost: () => 60,
  pbEnergyOf: (b, f) => f.energy,
  PB_ENERGY: { perTick: 10 / 60 },
  pbEnergyFor: () => 1,
  pbIsLed: (b, f) => !f.seat.bot,
  m0: (ang, to, most) => {
    const turn = Math.atan2(Math.sin(to - ang), Math.cos(to - ang));
    return ang + Math.max(-most, Math.min(most, turn));
  },
  pbGap: (f, foe) => Math.hypot(foe.x - f.x, foe.y - f.y),
  pbFarOn: (one) => one.range[1],
  pbSprint: () => null, // (80-lively-pace: no chases here)
  pbRunsTo: () => null,
  pbSteersTo: () => null,
  pbFliesTo: () => null, // (31-flight)
  pbRunsToGather: () => false, // (83-gather-power)
  pbIsElectric: ({ type }) => type === 'electric', // (57-elements)
  pbIsInLava: (f) => !!f.isInLava, // (92-legends-aura)
  pbIsShot: ({ name }) => name === 'Flamethrower', // (38-size-logic)
  jw1: ({ cat }) => cat === 'phys',
  pbPuddleAt: (b, x, y) => !!b.puddle?.(x, y), // (82-arena-things)
  PB_SHOCK: { wet: 1.25 },
  O: ({ x, y }) => ({ x, y }),
  // (57-elements: one rock, and the spot behind it)
  PB_COVER: { speed: 4.8 },
  pbShelters: (b) => (b.cover ? [{}] : []),
  pbFliesStraight: ({ name }) => name === 'Flamethrower',
  pbNearestCover: (b, f) => b.cover && { ...b.cover, far: Math.hypot(b.cover.x - f.x, b.cover.y - f.y) },
  pbAsideOf: () => 0,
  pbWouldStruggle: (one, other) => one.name === 'Flamethrower' && other.name === 'Flamethrower', // (69-battle-wits)
};
const NAMES = `pbLetsFoeBegin, pbGainsRoom, PB_WAYS, pbWayToFight, pbStepsOf, pbLiesLow, pbWaitsForDiver, pbSwimsUnder, pbBreaksAway, pbWayTempts,
  PB_BOLD, pbIsBold, pbTurnsBold, PB_AMBUSH, pbAmbush, pbWatches, pbLooksAbout, pbTurnsTo, pbGoesRound`;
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
  const quick = duel({ speed: 1.5, st: { def: 40 } }, {}, 40);
  E.pbStepsOf(quick.b, quick.f, quick.foe, null, 40);
  assert.equal(quick.f.ai.pbWay.way.name, 'dart');
  Object.assign(quick.f.ai, { plan: CRUNCH, nextAttack: 0 });
  assert.equal(E.pbBreaksAway(quick.b, quick.f, quick.foe), null, 'its turn has come');
  Object.assign(one.f.ai, { dashReady: 0, plan: FLAMETHROWER, nextAttack: 0 });
  assert.equal(E.pbBreaksAway(one.b, one.f, one.foe)?.name, 'dash-out', 'one that fights from afar gets away first');
});

test('one that fights from afar keeps its distance also when it is winning, and one that does not stays at it', () => {
  const MIGHTY = { spa: 800 };
  assert.equal(duel({ moves: [FLAMETHROWER], st: MIGHTY }).way(), 'kite', 'not press');
  assert.equal(duel({ moves: [FLAMETHROWER], st: MIGHTY }, { speed: 2 }).way(), 'duel', 'from one too fast to run from as well');
  assert.equal(duel({ moves: [FLAMETHROWER, CRUNCH], st: { spa: 800, atk: 1600 } }).way(), 'press', 'its blows are its strength');
  assert.equal(duel({ speed: 1.5, st: { def: 40, spd: 40 } }, { moves: [FLAMETHROWER] }).way(), 'close', 'no darting out of its reach');
  assert.equal(duel({ lastUsed: { Crunch: 950 } }, { moves: [FLAMETHROWER] }).way(), 'close', 'nor while its blow is on its wait');
  assert.equal(duel({ st: { atk: 800 } }, { moves: [FLAMETHROWER] }).way(), 'close');
});

test('one that fights from afar and cannot get away shoots at once, and does not wait for a foe that only comes nearer', () => {
  const due = (its) => {
    const one = duel({ moves: [FLAMETHROWER] }, its, 90);
    Object.assign(one.f.ai, { mode: 'normal', plan: FLAMETHROWER, nextAttack: 1000 });
    Object.assign(one.foe.ai, { nextAttack: 1020 });
    E.pbStepsOf(one.b, one.f, one.foe, FLAMETHROWER, 90);
    return one;
  };
  const gainsRoom = ({ b, f, foe }) => E.pbGainsRoom(b, f, foe),
    lets = ({ b, f, foe }) => E.pbLetsFoeBegin(b, f, foe);
  assert.equal(gainsRoom(due({})), true);
  assert.equal(gainsRoom(due({ speed: 2 })), false);
  assert.equal(lets(due({})), false);
  assert.equal(lets(due({ moves: [FLAMETHROWER] })), true, 'beam against beam');
});

test('one that closes in runs to where its foe will be, fastest while that one is busy shooting', () => {
  const one = duel({}, { moves: [FLAMETHROWER], mvx: 0, mvy: 2 }, 200),
    step = () => E.pbStepsOf(one.b, one.f, one.foe, null, 200);
  assert.ok(step().y > 0.2, 'ahead of it');
  const { k } = step();
  Object.assign(one.foe, { action: {}, actionIsMove: true });
  assert.ok(step().k > k);
});

test('it goes round its foe to where it stands better: out of a corner, over water, away from a puddle', () => {
  const round = (b, f, foe) => E.pbGoesRound(b, f, foe, 150),
    spot = ({ f, foe }, turn) => {
      const ang = Math.atan2(f.y - foe.y, f.x - foe.x) + turn;
      return { x: foe.x + Math.cos(ang) * 150, y: foe.y + Math.sin(ang) * 150 };
    };
  const free = duel({}, {}, 150);
  assert.ok(Math.abs(round(free.b, free.f, free.foe)) < 1e-9, 'well where it is');
  const cornered = duel();
  Object.assign(cornered.f, { x: 30, y: 30 });
  Object.assign(cornered.foe, { x: 110, y: 110 });
  const out = spot(cornered, round(cornered.b, cornered.f, cornered.foe));
  assert.ok(Math.min(out.x, out.y) > 30 && Math.max(out.x, out.y) > 200, `out of the corner: ${out.x}, ${out.y}`);

  // a lake to the north, where it is fast and its foe wades
  const shore = duel({}, {}, 150);
  shore.b.pbPaceAt = (one, x, y) => (y > 200 ? 1 : one === shore.f ? 1.25 : 0.5);
  assert.ok(spot(shore, round(shore.b, shore.f, shore.foe)).y < 200);
  shore.f.ai.pbPlace = null;
  shore.b.pbPaceAt = (one, x, y) => (y > 200 ? 1 : 0);
  assert.ok(spot(shore, round(shore.b, shore.f, shore.foe)).y > 200, 'not where it cannot stand');

  // a puddle where it stands, and a foe with electricity
  const BOLT = move('Thunderbolt', 'electric', 'spec', [40, 200]);
  for (const [theirs, leaves] of [
    [CRUNCH, false],
    [BOLT, true],
  ]) {
    const wet = duel({}, { moves: [theirs] }, 150);
    wet.b.puddle = (x, y) => Math.hypot(x - wet.f.x, y - wet.f.y) < 40;
    assert.equal(Math.abs(round(wet.b, wet.f, wet.foe)) > 0.1, leaves);
  }
});

test('with a foe all but down it likes a move that cannot miss, or a quick one', () => {
  const tempts = (hp, more) => {
    const { f, foe } = duel({}, { hp });
    return E.pbWayTempts(f, foe, { ...CRUNCH, ...more });
  };
  assert.ok(tempts(3, { sureHit: true }) > tempts(3, { windup: 20 }) && tempts(3, { windup: 20 }) > tempts(3, {}));
  assert.equal(tempts(60, { sureHit: true }), tempts(60, {}));
});

test('one about to shoot gets room first from a foe close by, for a moment, but a blow, an order and a helpless foe do not wait', () => {
  const near = (more, gap = 60) => {
    const one = duel({ moves: [FLAMETHROWER], ...more }, { moves: [FLAMETHROWER] }, gap);
    Object.assign(one.f.ai, { mode: 'normal', plan: FLAMETHROWER, nextAttack: 1000 });
    E.pbStepsOf(one.b, one.f, one.foe, FLAMETHROWER, gap);
    return one;
  };
  const { b, f, foe } = near();
  assert.equal(E.pbGainsRoom(b, f, foe), true);
  assert.ok(E.pbStepsOf(b, f, foe, FLAMETHROWER, 60).x < 0, 'away from it');
  assert.equal(E.pbBreaksAway(b, f, foe).name, 'dash-out');
  b.tick += E.PB_WAYS.room.lasts;
  assert.equal(E.pbGainsRoom(b, f, foe), false, 'then it shoots from where it is');
  const gainsRoom = ({ b, f, foe }) => E.pbGainsRoom(b, f, foe);
  assert.equal(gainsRoom(near({}, 180)), false, 'far enough');
  assert.equal(gainsRoom(near({ isInLava: true }, 180)), true, "out of Groudon's lava");
  const blow = near();
  blow.f.ai.plan = CRUNCH;
  assert.equal(gainsRoom(blow), false);
  const punish = near();
  punish.f.ai.mode = 'punish';
  assert.equal(gainsRoom(punish), false);
  assert.equal(gainsRoom(near({ seat: { bot: false, level: 3, wantMove: { name: 'Flamethrower' } } })), false, "the player's order");
});

test('one whose turn has come lets a foe begin that is about to strike, for a moment, once for each attack of its own', () => {
  const due = (mine = {}, its = {}) => {
    const one = duel(mine, its, 90);
    Object.assign(one.f.ai, { mode: 'normal', nextAttack: 1000, ...mine.ai });
    Object.assign(one.foe.ai, { nextAttack: 1020, ...its.ai });
    return one;
  };
  const lets = ({ b, f, foe }) => E.pbLetsFoeBegin(b, f, foe);
  const one = due();
  assert.equal(lets(one), true);
  Object.assign(one.foe.ai, { mode: 'normal', nextAttack: 1000 });
  assert.equal(E.pbLetsFoeBegin(one.b, one.foe, one.f), false, 'of two one strikes');
  Object.assign(one.foe, { action: {}, actionIsMove: true });
  assert.equal(lets(one), false, 'while its foe is at it, it strikes itself');
  one.foe.action = null;
  one.b.tick += E.PB_WAYS.lets.lasts[1];
  assert.equal(lets(one), false, 'long enough');
  one.f.lastMove = CRUNCH;
  one.f.lastUsed.Crunch = one.b.tick;
  one.foe.ai.nextAttack = one.b.tick;
  assert.equal(lets(one), true, 'before its next attack again');

  assert.equal(lets(due({ ai: { mode: 'punish' } })), false, 'a helpless foe');
  assert.equal(lets(due({}, { ai: { nextAttack: 1500 } })), false, 'one that will not strike for long');
  assert.equal(lets(due({}, { lastUsed: { Crunch: 990 } })), false, 'one that has nothing ready');
  assert.equal(lets(due({ seat: { bot: false, level: 3, wantMove: CRUNCH } })), false, "the player's order");
  assert.equal(lets(due({ seat: { bot: true, level: 3, dodgeReady: 1e9, guardReady: 1e9 } })), false, 'it could not answer');
  const beam = { moves: [FLAMETHROWER], seat: { bot: true, level: 3, dodgeReady: 1e9, guardReady: 1e9 } };
  assert.equal(lets(due(beam, { moves: [FLAMETHROWER] })), true, 'but a beam with a beam');
  assert.equal(lets(due(beam)), false, 'not a blow');
  const elsewhere = due();
  elsewhere.foe.opp = {};
  assert.equal(lets(elsewhere), false, 'one that is after somebody else');
});

test('one that kites likes the moves that reach further than its foe', () => {
  const { b, f, foe } = duel({ moves: [FLAMETHROWER] });
  E.pbStepsOf(b, f, foe, null, 150);
  assert.ok(E.pbWayTempts(f, foe, FLAMETHROWER) > E.pbWayTempts(f, foe, { ...CRUNCH, range: [20, 80] }));
});

test('it likes an attack less that its foe has sent back before', () => {
  const { b, f, foe } = duel({ moves: [FLAMETHROWER, PSYCHIC] }),
    tempts = (one) => (E.pbStepsOf(b, f, foe, null, 150), E.pbWayTempts(f, foe, one)),
    before = [FLAMETHROWER, PSYCHIC].map(tempts);
  foe.pbSendsBack = ({ name }) => name === 'Flamethrower'; // (Hoopa's rings)
  assert.ok(tempts(FLAMETHROWER) < before[0] / 2);
  assert.equal(tempts(PSYCHIC), before[1]);
});

test('it knows what the battle field does to its moves; electricity in water is weighed elsewhere', () => {
  const { b, f, foe } = duel({ moves: [FLAMETHROWER] }),
    before = E.pbWayTempts(f, foe, FLAMETHROWER);
  b.pbFieldTimes = (user, target, { type }) => ({ fire: 0.5, electric: 1.5 })[type] ?? 1;
  assert.equal(E.pbWayTempts(f, foe, FLAMETHROWER), before / 2);
  assert.equal(E.pbWayTempts(f, foe, PSYCHIC), before);
  assert.equal(E.pbWayTempts(f, foe, move('Thunderbolt', 'electric', 'spec', [49, 220])), before);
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
  assert.ok(E.pbWaitsForDiver(b, f, foe), "the player's own on Auto waits as well");
  f.seat = { bot: false, wantMove: CRUNCH };
  assert.ok(!E.pbWaitsForDiver(b, f, foe), 'the player says when');
});

test('one in danger likes a move that takes it out of sight', () => {
  const DIG = move('Dig', 'ground', 'phys', [30, 140]);
  const { b, f, foe } = duel({ moves: [CRUNCH, DIG], hp: 30 });
  E.pbStepsOf(b, f, foe, null, 150);
  assert.ok(E.pbWayTempts(f, foe, DIG) > E.pbWayTempts(f, foe, CRUNCH));
});

/** A diver whose turn is near, west of its foe, which looks at it; its way leads round to the foe's back. */
function lurk(its = {}) {
  const { b, f, foe } = duel({ ai: { nextAttack: 1060, dashReady: 0, mode: 'normal', plan: CRUNCH } }, { ang: Math.PI, ...its }, 90),
    said = [];
  for (const one of [f, foe])
    Object.assign(one, {
      ang: one.ang ?? 0,
      bodyH: 20,
      face: (ang) => (one.ang = ang),
      moveAnim: () => {},
    });
  Object.assign(b, {
    pbIsDiving: (one) => !!one.underground,
    pbDives: () => true,
    pbFindsDivers: (one) => one.type === 'electric',
    pbHuntsBelow: () => false,
    pbWayRound(one) {
      const spots = [{ x: foe.x + 60, y: 250 }];
      if (one.x < foe.x - 8) spots.unshift({ x: foe.x, y: 330 }); // (round to the south of it)
      return { spots, far: 200, pace: 2.2, times: 1, brakes: 1, near: 8 };
    },
    pbStaysUnder: () => {},
    pbBoils: () => (b.boils = (b.boils || 0) + 1),
    pbBurstsOut: (one) => (one.underground = false),
    text: (x, y, words) => said.push(words),
  });
  /** Lets both go on, until it strikes or gives up: the move it came up with, or null. */
  const goesOn = (ticks = 400) => {
    for (let n = 0; n < ticks; n++, b.tick++) {
      const step = E.pbAmbush(b, f, foe);
      if (!step) return null;
      if (step.move) return step.move;
      f.underground = !!f.pbHides; // (as field.js does)
      E.pbWatches(b, foe, f, Math.atan2(f.y - foe.y, f.x - foe.x));
    }
    return null;
  };
  return { b, f, foe, said, goesOn };
}

test('one that dives comes up behind its foe, which has lost sight of it, and strikes when its turn has come', () => {
  const { b, f, foe, said, goesOn } = lurk({ seat: { bot: true, level: 0 } }); // (such a one never makes out the shape)
  assert.equal(goesOn(), CRUNCH);
  assert.ok(f.x > foe.x + 40, 'on the other side of its foe');
  assert.ok(b.tick >= 1060 && b.tick < 1060 + 90, `not before its turn: ${b.tick}`);
  assert.equal(b.boils, E.PB_AMBUSH.boils, 'the water has given it away for a moment');
  assert.ok(!f.underground && !f.pbHides && f.vz > 0, 'out of the water');
  assert.deepEqual(f.pbUnseen, { by: foe, since: b.tick });
  assert.deepEqual(said, ['AMBUSH!', '!']);
  assert.ok(foe.ai.nextAttack > b.tick, 'it is startled');
});

test('a foe that follows the shape under the water is not surprised', () => {
  const { f, foe, said, goesOn } = lurk(); // (here every chance above none comes true)
  assert.equal(goesOn(), CRUNCH);
  assert.ok(foe.ai.pbLost.follows);
  assert.equal(f.pbUnseen, null);
  assert.deepEqual(said, []);
});

test('nobody goes round a foe that can find it there, without a way, on dry land or against the word of the player', () => {
  const BOLT = move('Thunderbolt', 'electric', 'spec', [40, 200]);
  const seen = lurk({ moves: [BOLT] });
  assert.equal(E.pbAmbush(seen.b, seen.f, seen.foe), null, 'a move that finds it is ready');
  const shallow = lurk();
  shallow.b.pbWayRound = () => null;
  assert.equal(E.pbAmbush(shallow.b, shallow.f, shallow.foe), null);
  const dry = lurk();
  delete dry.b.pbWayRound;
  assert.equal(E.pbAmbush(dry.b, dry.f, dry.foe), null);
  const led = lurk();
  led.f.seat = { bot: false, manual: true };
  assert.equal(E.pbAmbush(led.b, led.f, led.foe), null);
  led.f.seat = { bot: false };
  assert.ok(E.pbAmbush(led.b, led.f, led.foe), "the player's own on Auto does it");
});

test('one that hunts from below, Lugia, goes under nearly every time, also from the air over the land', () => {
  const tries = (hunts) => {
    const { b, f, foe } = lurk({ seat: { bot: true, level: 3 } });
    Object.assign(b, { pbHuntsBelow: () => hunts, pbLakeAt: () => false });
    Object.assign(f, { flying: true, z: 40 });
    b.rng.chance = (chance) => (b.chance = chance) > 0.9;
    const step = E.pbAmbush(b, f, foe);
    return { step, chance: b.chance, again: f.ai.pbAmbushAt - b.tick };
  };
  const [lugia, other] = [tries(true), tries(false)];
  assert.ok(lugia.step && lugia.chance > 0.9, `a chance of ${lugia.chance}`);
  assert.ok(!other.step && other.chance === undefined, 'another one plunges only into the water below it');
  assert.equal(E.PB_AMBUSH.hunter.again, 12);
});

test('it gives up as its foe begins a move that finds it, or gets out of its reach', () => {
  const struck = lurk();
  assert.equal(struck.goesOn(30), null);
  assert.ok(struck.f.ai.pbLurks, 'under way');
  Object.assign(struck.foe, { action: {}, actionIsMove: true, lastMove: move('Thunderbolt', 'electric', 'spec', [40, 200]) });
  assert.equal(E.pbAmbush(struck.b, struck.f, struck.foe), null);
  assert.ok(!struck.f.ai.pbLurks && !struck.f.pbSneaks);
  const gone = lurk();
  for (let n = 0; n < 300 && !gone.f.ai.pbLurks?.rises; n++) gone.goesOn(1);
  assert.ok(gone.f.ai.pbLurks.rises, 'the water boils over it');
  gone.foe.x += 400;
  assert.equal(gone.goesOn(), null);
  assert.equal(gone.f.pbUnseen, undefined);
});

test('one that has lost its foe stands and looks about where it went down; it turns to it as that one comes up', () => {
  const { b, f, foe } = lurk({ seat: { bot: true, level: 0 } }),
    looks = [];
  f.underground = true;
  foe.ai.plan = null;
  for (let n = 0; n < 200; n++, b.tick++) {
    f.x = 400 + n; // (it swims on past its foe)
    E.pbWatches(b, foe, f, Math.atan2(f.y - foe.y, f.x - foe.x));
    looks.push(Math.PI - Math.atan2(Math.sin(foe.ang), Math.cos(foe.ang)));
    assert.ok(E.pbLooksAbout(b, foe, f) && foe.mvx === 0);
  }
  assert.ok(looks.some((ang) => ang > 0.6 && ang < 1) && looks.some((ang) => ang > 5.3 && ang < 5.7), 'to both sides');
  foe.seat = { bot: false, wantMove: CRUNCH };
  assert.ok(!E.pbLooksAbout(b, foe, f), 'an order of the player is carried out at once');
  foe.seat = { bot: true, level: 0 };
  f.underground = false;
  E.pbWatches(b, foe, f, 0);
  assert.ok(!E.pbLooksAbout(b, foe, f));
  for (let n = 0; n < 12; n++) E.pbWatches(b, foe, f, 0);
  assert.ok(Math.cos(foe.ang) > 0.99 && !foe.ai.pbLost);
});

test('a move begins toward the foe, unless that one is out of sight under the water', () => {
  const { f, foe } = lurk();
  Object.assign(foe, { ang: 0, opp: f });
  foe.ai.pbLost = { foe: f };
  f.underground = true;
  E.pbTurnsTo(foe, CRUNCH);
  assert.equal(foe.ang, 0);
  f.underground = false;
  E.pbTurnsTo(foe, CRUNCH);
  assert.ok(Math.cos(foe.ang) < -0.99);
});

test('one that fights from afar waits for its turn behind a rock, if its foe has a shot ready that the rock would stop', () => {
  const steps = (mine = {}, its = {}, gap = 150, more = {}) => {
    const one = duel({ moves: [FLAMETHROWER], ...mine }, { moves: [FLAMETHROWER], ...its }, gap);
    Object.assign(one.b, { cover: { x: one.f.x, y: one.f.y + 60 } }, more);
    return { ...one, to: E.pbStepsOf(one.b, one.f, one.foe, FLAMETHROWER, gap) };
  };
  const isThere = ({ to }) => Math.abs(to.x) < 1e-9 && to.y === 1;
  const waits = steps();
  assert.ok(isThere(waits), 'straight to it');
  assert.equal(E.pbBreaksAway(waits.b, waits.f, waits.foe)?.ang, Math.PI / 2, 'with a dash');
  waits.f.y += 60;
  assert.ok(
    Math.hypot(...Object.values(E.pbStepsOf(waits.b, waits.f, waits.foe, FLAMETHROWER, 150)).slice(0, 2)) < 1e-9,
    'it stands still there',
  );
  assert.ok(!isThere(steps({ ai: { nextAttack: 1000, plan: FLAMETHROWER } })), 'its turn has come');
  assert.ok(!isThere(steps({}, { moves: [CRUNCH] })), 'from blows a rock keeps nobody');
  assert.ok(!isThere(steps({}, { lastUsed: { Flamethrower: 999 } })), 'that one cannot shoot for long');
  assert.ok(!isThere(steps({}, {}, 60)), 'it is too close');
  assert.ok(!isThere(steps({ moves: [CRUNCH] })), 'one that strikes with its body goes at its foe');
});

test('a side that is behind has nothing to lose when the time is nearly up', () => {
  const late = (share, left = E.PB_BOLD.left - 60, more = {}) => {
    const one = duel({ hp: share * 100, ...more }, {}, 150),
      { b, f, foe } = one,
      texts = [];
    Object.assign(b, { frame: 0, rk: { limitFrame: left }, text: (x, y, text) => texts.push(text), glint() {} });
    b.teams = [f, foe].map((mon, side) => ({ side, mons: [mon, { hp: 50, maxHp: 100 }, { fainted: true, hp: 0, maxHp: 100 }] }));
    f.bodyH = 30;
    return { ...one, texts };
  };
  const isBold = ({ b, f }) => E.pbIsBold(b, f);
  const behind = late(0.6);
  assert.ok(isBold(behind) && !E.pbIsBold(behind.b, behind.foe));
  assert.ok(!isBold(late(0.95)), 'too little to matter');
  assert.ok(!isBold(late(0.6, E.PB_BOLD.left + 60)), 'there is time');
  const { b, f, foe, texts } = behind;
  assert.equal(E.pbWayToFight(b, f, foe).name, 'press');
  E.pbTurnsBold(b, f);
  E.pbTurnsBold(b, f);
  assert.deepEqual(texts, ['ALL OR NOTHING!'], 'once');
  assert.equal(f.ai.nextAttack, b.tick + E.PB_BOLD.waits, 'in a hurry');
  const likes = (power) => E.pbWayTempts(f, foe, { ...CRUNCH, power });
  assert.ok(likes(120) > likes(80) && likes(80) > likes(40));
  const told = late(0.6, 60, { seat: { bot: false, level: 3, wantMove: CRUNCH } });
  E.pbTurnsBold(told.b, told.f);
  assert.ok(!told.texts.length && told.f.ai.nextAttack === 1100, 'whom the player leads is left alone');
  // a Free-for-all goes by its points
  const ffa = late(1);
  Object.assign(ffa.b, { royale: { pts: [120, 180, 90, 40] } });
  Object.assign(ffa.f, { team14: { royale: 0 } });
  Object.assign(ffa.foe, { team14: { royale: 1 } });
  assert.ok(isBold(ffa) && !E.pbIsBold(ffa.b, ffa.foe));
});
