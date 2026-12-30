// The computer reads the attack that comes at it (engine/patches/69-battle-wits): which way out it takes, when it goes it, and what a leap
// or a move that takes it out of reach evades.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/69-battle-wits/prelude.js'), 'utf8');
const leaps = [];
// The names of the engine (and of other patches) the code uses.
const ENGINE = {
  Gp5: {},
  PB_BEAMY: new Set(['Dark Pulse']),
  Np5: (move) => move.name !== 'Earthquake',
  Io: (type, types) => ({ 'fire>water': 0.5, 'normal>ghost': 0 })[`${type}>${types[0]}`] ?? 1,
  TI1: () => false,
  pbTargetOf: (f) => f.opp,
  LE0: (b, f, move) => b.tick - (f.lastUsed[move.name] ?? -1e9) >= (move.cooldown || 0),
  xGa: (b, f) => b.seats.get(f),
  t1s: null,
  aIt(b, f, seat) {
    leaps.push(f);
    seat.dodgeReady = b.tick + 90;
    ENGINE.dodges?.(b, f); // (as edits.js makes the engine's aIt do)
  },
  uGa: (b, f, seat) => b.tick >= (seat.guardReady || 0) && !(f.action && f.actionIsMove),
  pGa(b, f) {
    f.actionIsMove = false;
    f.action = (function* () {
      f.guarding = true;
      yield;
    })();
  },
  pbStrength: (f, power) => power * (f.strong ?? 1),
  pbPaceOf: () => 1,
  pbBodyWays: () => [], // (patch 96-brawlers)
  pbGap: (f, foe) => Math.hypot(foe.x - f.x, foe.y - f.y),
  pbOrbLastSeen: new WeakMap(),
  pbSpotAside: (b, f) => ({ x: f.x, y: f.y + 45 }),
  pbHurryTo: (b, f, { x, y }, name) => ({ name, ang: Math.atan2(y - f.y, x - f.x), len: 15 }),
};
const NAMES = 'PB_WITS, pbAnswer, pbLeapAway, pbHasAnswer, pbWades, pbDodges';
const E = new Function(...Object.keys(ENGINE), `${source}\nreturn { ${NAMES} };`)(...Object.values(ENGINE));
ENGINE.dodges = E.pbDodges;

const move = (name, type, more) => ({ name, type, cat: 'spec', power: 90, range: [20, 200], cooldown: 200, ...more });
const FLAMETHROWER = move('Flamethrower', 'fire', { beam: true, windup: 30 });
const ICE_BEAM = move('Ice Beam', 'ice', { beam: true, windup: 30 });
const SHADOW_SNEAK = move('Shadow Sneak', 'ghost', { cat: 'phys', power: 40 });
const PHANTOM_FORCE = move('Phantom Force', 'ghost', { cat: 'phys' });
const TACKLE = move('Tackle', 'normal', { cat: 'phys', melee: true, power: 40, range: [10, 60] });
const PROTECT = move('Protect', 'normal', { cat: 'status', power: 0 });

/** A battle of a user, whose attack has just begun, and a fighter of the computer's, who sees it at once and weighs nothing by chance. */
function duel({ attack = FLAMETHROWER, moves = [], types = ['grass'], seat = {}, foe, gap = 130 } = {}) {
  const body = { y: 200, z: 0, radius: 10, bodyH: 20, stagger: 0, hp: 100, maxHp: 100, types: ['normal'], spec: {} };
  const user = {
    ...body,
    x: 100,
    side: 0,
    ai: {},
    action: {},
    actionIsMove: true,
    lastMove: attack,
    lastUsed: { [attack.name]: 0 },
    ...foe,
  };
  const f = { ...body, x: 100 + gap, side: 1, ai: {}, lastUsed: {}, types, moves };
  const b = { rk: {}, tick: 0, W: 600, H: 400, beams: [], threats: [], fighters: [user, f] };
  b.seats = new Map([[f, { bot: true, level: 3, ...seat }]]);
  b.rng = { chance: () => true, int: (least) => least, range: () => 1 };
  user.opp = f;
  f.opp = user;
  const pick = (one) => one.moves.find((x) => ENGINE.LE0(b, one, x)) ?? null;
  /** The ticks until it does something, and what. */
  const wait = (ticks, each = () => {}) => {
    for (; b.tick < ticks; b.tick++) {
      each();
      const answer = E.pbAnswer(b, f, pick);
      if (answer) return { at: b.tick, answer };
    }
  };
  return { b, user, f, wait };
}

/** The beam of a user, fired at a tick: it grows by 12 battle units a tick. */
const beamOf =
  ({ b, user }, fired) =>
  () => {
    if (b.tick === fired) b.beams.push({ alive: true, owner: user, x0: user.x, y0: user.y, len: 0 });
    if (b.tick > fired) b.beams[0].len += 12;
  };

test('it leaps aside just before a beam arrives, and the beam misses it', () => {
  const one = duel();
  const { at, answer } = one.wait(60, beamOf(one, 30));
  assert.equal(answer.name, 'dodge');
  assert.ok(at >= 30 && at < 30 + 130 / 12, `leapt at ${at}`);
  assert.ok(one.f.dodgedFrom.owner === one.user && one.f.dodgedFrom.until > 30 + 130 / 12);
});

test('what it does not see come it leaps away from as it strikes, if it can dash again', () => {
  for (const [dodgeReady, evades] of [
    [0, true],
    [80, false],
  ]) {
    const one = duel({ attack: move('Zen Shock', 'psychic') });
    one.wait(40);
    one.b.seats.get(one.f).dodgeReady = dodgeReady;
    leaps.length = 0;
    E.pbLeapAway(one.b, one.user, one.f, one.user.lastMove);
    assert.equal(leaps.length === 1 && one.f.dodgedFrom?.owner === one.user, evades);
  }
});

test('a hop of its own does not keep it from leaping away, a move does', () => {
  for (const [actionIsMove, leapt] of [
    [false, 1],
    [true, 0],
  ]) {
    const one = duel({ attack: move('Zen Shock', 'psychic') });
    one.wait(40);
    Object.assign(one.f, { action: {}, actionIsMove, lastMove: TACKLE });
    one.b.abort = (f) => (f.action = null);
    leaps.length = 0;
    E.pbLeapAway(one.b, one.user, one.f, one.user.lastMove);
    assert.equal(leaps.length, leapt);
  }
});

test('one that cannot leap has its guard up as what it did not see come strikes', () => {
  for (const [guardReady, guards] of [
    [0, true],
    [90, false],
  ]) {
    const one = duel({ attack: move('Zen Shock', 'psychic'), seat: { dodgeReady: 1e9 }, gap: 250 });
    one.wait(30);
    one.b.seats.get(one.f).guardReady = guardReady;
    E.pbLeapAway(one.b, one.user, one.f, one.user.lastMove);
    assert.equal(!!one.f.guarding, guards);
  }
});

test('it begins nothing of its own in the moment before it sees what comes', () => {
  const one = duel();
  one.b.rng.int = () => 10;
  one.f.ai.nextAttack = 0;
  E.pbAnswer(one.b, one.f, () => null);
  assert.ok(!one.f.ai.pbRead.way && one.f.ai.nextAttack > one.b.tick);
});

test('a move that takes it out of reach is its answer, if that is in time', () => {
  const slow = move('Slow Shot', 'normal', { windup: 60 });
  assert.equal(duel({ moves: [SHADOW_SNEAK] }).wait(60).answer.move, SHADOW_SNEAK);
  assert.equal(duel({ moves: [PHANTOM_FORCE], attack: slow }).wait(60).answer.move, PHANTOM_FORCE);
  const quick = duel({ moves: [PHANTOM_FORCE], attack: { ...FLAMETHROWER, windup: 20 } });
  assert.equal(quick.wait(60, beamOf(quick, 20)).answer.name, 'dodge');
});

test('while it is out of reach nothing that was fired before hits it', () => {
  const { b, user, f } = duel();
  Object.assign(f, { action: {}, actionIsMove: true, lastMove: SHADOW_SNEAK, lastUsed: { 'Shadow Sneak': 10 } });
  for (const [tick, evades] of [
    [12, false],
    [20, true],
    [70, false],
  ]) {
    b.tick = tick;
    f.dodgedFrom = null;
    E.pbLeapAway(b, user, f, FLAMETHROWER);
    assert.equal(!!f.dodgedFrom, evades, `at ${tick}`);
  }
});

test('a beam meets a beam, but not one much stronger', () => {
  assert.equal(duel({ moves: [ICE_BEAM] }).wait(60).answer.move, ICE_BEAM);
  const weak = duel({ moves: [ICE_BEAM], foe: { strong: 2 } });
  assert.equal(weak.wait(60, beamOf(weak, 30)).answer.name, 'dodge');
});

test('a ball meets a ball, but not a ring round its user, nor when it would leave too late', () => {
  const sphere = move('Aura Sphere', 'fighting', { pbLetsGo: 50 }),
    ball = move('Shadow Ball', 'ghost', { pbLetsGo: 36 }),
    ring = move('Dark Pulse', 'dark', { pbLetsGo: 0 });
  assert.equal(duel({ attack: sphere, moves: [ball] }).wait(60).answer.move, ball);
  assert.notEqual(duel({ attack: ring, moves: [ball] }).wait(60)?.answer.move, ball);
  assert.equal(duel({ attack: ring, moves: [ICE_BEAM] }).wait(60).answer.move, ICE_BEAM, 'against a beam it is a beam itself');
  const late = { ...ball, pbLetsGo: 120 };
  assert.notEqual(duel({ attack: sphere, moves: [late] }).wait(60)?.answer.move, late);
});

test('it wades through what it resists, up to its foe, and strikes there; badly hurt it does not, unless it is immune', () => {
  const one = duel({ types: ['water'], moves: [TACKLE] });
  const { answer } = one.wait(60);
  assert.equal(answer.name, 'chase');
  assert.ok(Math.abs(Math.abs(answer.ang) - Math.PI) < 1e-6, 'toward the foe');
  assert.ok(E.pbWades(one.f, one.user) && E.pbHasAnswer(one.f, one.user));
  one.user.action = null; // (it goes on, though the attack is over)
  assert.equal(E.pbAnswer(one.b, one.f).name, 'chase');
  one.f.x = one.user.x + 50;
  assert.equal(E.pbAnswer(one.b, one.f, (f) => f.moves[0]).move, TACKLE);
  for (const [attack, types, wades] of [
    [FLAMETHROWER, ['water'], false],
    [TACKLE, ['ghost'], true],
  ]) {
    const hurt = duel({ attack, types, moves: [TACKLE] });
    hurt.f.hp = 20;
    assert.equal(hurt.wait(60, attack.beam ? beamOf(hurt, 30) : undefined)?.answer.name === 'chase', wades, attack.name);
  }
});

test('Protect goes up shortly before the attack arrives', () => {
  const one = duel({ moves: [PROTECT] });
  const { at, answer } = one.wait(60, beamOf(one, 30));
  assert.equal(answer.move, PROTECT);
  assert.ok(at > 14 && at < 41, `at ${at}`);
});

test('Counter throws back a physical attack, Mirror Coat a special one', () => {
  const [counter, coat] = ['Counter', 'Mirror Coat'].map((name) => move(name, 'normal', { cat: 'status', power: 0 }));
  assert.equal(duel({ attack: TACKLE, moves: [coat, counter] }).wait(60).answer.move, counter);
  assert.equal(duel({ moves: [counter, coat] }).wait(60).answer.move, coat);
});

test('nobody answers for a player who steers or has told it what to do, nor against a move that does not hurt', () => {
  assert.equal(duel({ moves: [ICE_BEAM], seat: { bot: false, wantMove: { name: 'Ice Beam' } } }).wait(60), undefined);
  assert.equal(duel({ moves: [ICE_BEAM], attack: PROTECT }).wait(60), undefined);
});

test('what comes from behind it sees less often, unless it faces that foe', () => {
  const chances = [];
  const { b, f, user } = duel();
  b.rng.chance = (p) => chances.push(p) && false;
  f.ang = 0; // (the user stands on the other side)
  const sees = () => (E.pbAnswer(b, f, () => null), (f.ai = {}), chances.at(-1));
  const often = sees();
  f.opp = { ...user, x: 300 };
  assert.ok(sees() < often / 2);
  f.ang = Math.PI;
  assert.equal(sees(), often);
});

test('an attack from an ambush it sees less often still, and does not leap aside from it by reflex', () => {
  const chances = [];
  const { b, f, user } = duel();
  f.opp = user;
  b.rng.chance = (p) => chances.push(p) && false;
  const threat = { owner: user, target: f, seen: false };
  const looks = () => {
    Object.assign(threat, { seen: false });
    b.threats = [threat];
    f.ai = {};
    E.pbAnswer(b, f, () => null);
    return chances.at(-1);
  };
  const often = looks();
  assert.equal(threat.seen, false, "the engine's own leap is left to it");
  user.pbUnseen = { by: f, since: user.lastUsed[user.lastMove.name] };
  assert.ok(looks() < often / 2);
  assert.ok(threat.seen);
  user.pbUnseen.since -= 100; // (that was an attack before this one)
  assert.equal(looks(), often);
});
