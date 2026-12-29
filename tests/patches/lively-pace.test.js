// Pokémon run and chase each other (engine/patches/80-lively-pace): who chases whom, how long, and who leads whom.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const source = ['prelude.js', 'air-chase.js']
  .map((file) => fs.readFileSync(path.join(__dirname, '../../engine/patches/80-lively-pace', file), 'utf8'))
  .join('\n');
const dusts = [];
// The names of the engine (and of other patches) the code uses.
const ENGINE = {
  xGa: (b, f) => f.seat,
  pbIsTold: (b, f) => !f.seat.bot && !!(f.seat.wantMove || f.seat.manual),
  pbOpenWay: (b, f, ang) => ang,
  pbRoomierSide: () => 1,
  pbRunsToGather: (b, f) => !!f.gathers, // (83-gather-power)
  pbWalks: (f) => f.walks,
  pbFlyingOf: (f) => (f.airborne ? { passes: f.hasWings } : null), // (31-flight)
  pbFlightPace: () => 1.4,
  pbHeadingOf: (f) => f.heading,
  pbTurnRate: (f) => f.turns ?? 0.13,
  pbIsWorn: (f) => !!f.isWorn,
  pbSeatChance: (b, f) => f.sees || 0, // (77-ways-of-fighting: whether it notices)
  pbDodgeLook: (f) => (f.jinks = (f.jinks || 0) + 1),
  PB_PASS: { dives: 20 },
  pbBides: (b, { ai }) => (ai.nextAttack = Math.max(ai.nextAttack, b.tick + 2)), // (69-battle-wits)
  PB_KEEPS_AWAY: new Set(['kite', 'dart', 'away']),
  pbIsShot: (move) => !!move.shoots, // (38-size-logic)
  TI1: (move, foe) => foe.shrugs === move.type,
  pbBaBlow: (blow) => blow,
  pbLmBody: ({ x, y }) => ({ x, y }),
  pbLmOrbAtMouth: ({ x, y }) => ({ x, y }),
  pbLmDistance: (p, q) => Math.hypot(q.x - p.x, q.y - p.y),
  pbLmAngle: (from, to) => Math.atan2(to.y - from.y, to.x - from.x),
  pbLmCanHit: () => true,
  Q0: (...dust) => dusts.push(dust),
};
const NAMES =
  'PB_PACE, PB_CHASE, PB_TAIL, PB_TRICKS, PB_RUNNERS, pbOwnPace, pbLegsAt, pbSprint, pbRunsTo, pbTailOf, pbTailShotOf, pbTailHeight, pbTrickOf, pbTricksOf, pbSteersTo, pbRunDust';
const E = new Function(...Object.keys(ENGINE), `${source}\nreturn { ${NAMES} };`)(...Object.values(ENGINE));

/** Two of the computer's `gap` apart in the midst of a battle, the first with one way of fighting, the second with another. */
function pair(way, itsWay, gap = 120) {
  const b = {
      rk: {},
      tick: 1000,
      rng: { chance: (chance) => chance > 0, int: (least) => least, range: (least, most) => (least + most) / 2 },
    },
    one = (x, name) => ({
      x,
      y: 0,
      mvx: 0,
      mvy: 0,
      walks: 1.8,
      radius: 10,
      seat: { bot: true },
      ai: { nextAttack: 1000, plan: {}, pbWay: { way: { name } } },
    }),
    [f, foe] = [one(0, way), one(gap, itsWay)];
  Object.assign(f, { opp: foe, lastHitBy: foe });
  Object.assign(foe, { opp: f });
  f.ai.pbWay.foe = foe;
  foe.ai.pbWay.foe = f;
  /** The steps of one of them now. */
  const steps = (who) => {
    const other = who === f ? foe : f;
    return E.pbSprint(b, who, other, Math.hypot(other.x - who.x, other.y - who.y), ENGINE.PB_KEEPS_AWAY.has(who.ai.pbWay.way?.name));
  };
  return { b, f, foe, steps };
}

test('one that does not keep away runs after one that does; both hold their attacks, and go no faster than a dash', () => {
  const { b, f, foe, steps } = pair('press', 'kite'),
    [after, from] = [steps(f), steps(foe)];
  assert.ok(after.x > 0.9 && from.x > 0.9, 'the same way, one behind the other');
  assert.ok(after.k > 1.5 && from.k > 1.5);
  assert.ok(f.ai.nextAttack > b.tick && foe.ai.nextAttack > b.tick);
  const lost = pair('press', 'kite');
  lost.steps(lost.foe);
  lost.f.ai.pbWay.way = null;
  assert.ok(lost.steps(lost.f).k > 1.5, 'one that has no way of its own at the moment comes along');
  f.walks = 3.5;
  assert.ok(steps(f).k * f.walks <= E.PB_CHASE.fastest + 1e-9);
  f.walks = 6;
  assert.equal(steps(f).k, 1, 'one faster than that anyway just walks');
});

test('there is no chase between two that keep away, two that do not, or too near each other, nor while the foe strikes', () => {
  for (const [way, its, gap] of [
    ['kite', 'dart', 120],
    ['press', 'duel', 120],
    ['press', 'kite', 30],
    ['press', 'kite', 400],
  ]) {
    const one = pair(way, its, gap);
    assert.equal(one.steps(one.f), null, `${way}, ${its}, ${gap}`);
  }
  const gathers = pair('away', 'kite', 30);
  Object.assign(gathers.f, { gathers: true }).ai.nextAttack = 1002; // (held: pbThinksOfGathering)
  assert.ok(gathers.steps(gathers.f).x < 0, 'but one that is to gather power runs whenever it can');
  const under = pair('press', 'kite');
  under.foe.underground = true;
  assert.equal(under.steps(under.f), null, 'one that hides under the water stays there');
  const busy = pair('press', 'kite');
  busy.foe.action = {};
  assert.equal(busy.steps(busy.f), null);
});

test('nobody runs off before the two have struck each other', () => {
  const { f, foe, steps } = pair('press', 'kite');
  f.lastHitBy = null;
  assert.deepEqual([steps(f), steps(foe)], [null, null]);
  foe.lastHitBy = f;
  assert.ok(steps(foe), 'whichever of them was struck');
});

test('one the player steers looks where it goes, else at its foe', () => {
  const { b, f } = pair('press', 'kite'),
    looks = (seat, status) => E.pbSteersTo(b, Object.assign(f, { seat, status }));
  assert.equal(looks({ manual: true, dir: 1 }), 0);
  assert.equal(looks({ manual: true, dir: 5 }), Math.PI);
  for (const [seat, status] of [[{ manual: true, dir: 0 }], [{ manual: false, dir: 5 }], [{ manual: true, dir: 5 }, 'slp']])
    assert.equal(looks(seat, status), null, JSON.stringify([seat, status]));
});

test('the one behind strikes as it catches up; the other turns round once its turn has come', () => {
  const caught = pair('close', 'kite');
  caught.steps(caught.f);
  caught.foe.x = 40;
  assert.equal(caught.steps(caught.f), null);
  assert.ok(caught.f.ai.nextAttack <= caught.b.tick);
  const turns = pair('close', 'kite');
  turns.steps(turns.f);
  turns.b.tick = turns.f.ai.pbChase.held;
  assert.equal(E.pbRunsTo(turns.b, turns.foe), null, 'it has not run yet');
  turns.b.tick--;
  turns.steps(turns.foe);
  turns.b.tick++;
  assert.ok(Math.cos(E.pbRunsTo(turns.b, turns.foe)) > 0.9, 'it looks where it runs');
  assert.equal(turns.steps(turns.foe), null, 'its turn');
  turns.b.tick++;
  assert.equal(E.pbRunsTo(turns.b, turns.foe), null, 'and turns round');
  assert.equal(E.pbRunsTo(turns.b, turns.f), null, 'the one behind looks at its foe');
  assert.ok(turns.steps(turns.f), 'the one behind still comes');
});

test('after a chase both get their breath back first', () => {
  const { b, f, steps } = pair('press', 'kite');
  steps(f);
  const { until, rested } = f.ai.pbChase;
  b.tick = until;
  assert.equal(steps(f), null);
  b.tick = rested;
  assert.ok(steps(f));
});

test("the player's word comes first, and one the player steers away is run after", () => {
  const told = pair('press', 'kite');
  told.f.seat = { bot: false, wantMove: {} };
  assert.equal(told.steps(told.f), null);
  assert.equal(told.f.ai.nextAttack, 1000);
  const led = pair('press', 'duel');
  led.foe.seat = { bot: false, manual: true };
  assert.equal(led.steps(led.f), null, 'it stands');
  led.foe.mvx = 2;
  let ran = 0;
  for (let n = 0; n < 30; n++, led.b.tick++) ran += !!led.steps(led.f);
  assert.ok(ran > 10, `${ran} of 30`);
});

/** Two birds in the air, face to face in an arena of 1200 by 700 px; each goes on by its steps as it flies, in curves. */
function birds(way = 'press', itsWay = 'press') {
  const two = pair(way, itsWay),
    { b, f, foe, steps } = two;
  const visuals = [];
  two.hits = [];
  Object.assign(b, {
    bounds: { minX: 0, maxX: 1200, minY: 0, maxY: 700 },
    visual: (one) => visuals.push(Object.assign(one, { age: 0 })),
    hit: (...hit) => two.hits.push(hit),
    sfx() {},
  });
  Object.assign(f, { x: 500, y: 350, heading: 0 });
  Object.assign(foe, { x: 620, y: 350, heading: Math.PI });
  for (const one of [f, foe])
    Object.assign(one, {
      b,
      airborne: true,
      hasWings: true,
      bodyH: 30,
      flyT: 0,
      z: 40,
      ang: 0,
      spec: {},
      pbAir: { leapt: null },
      moves: [],
      types: ['flying'],
    });
  /** A tick of both; whether they are in a chase through the air. */
  two.fly = () => {
    for (const one of [f, foe]) {
      steps(one);
      const tail = E.pbTailOf(one);
      if (!tail) continue;
      const turn = Math.atan2(Math.sin(tail.heads - one.heading), Math.cos(tail.heads - one.heading)),
        most = E.pbTrickOf(one) ? Math.PI : 0.13;
      one.heading += Math.max(-most, Math.min(most, turn));
      Object.assign(one, { mvx: tail.speed * Math.cos(one.heading), mvy: tail.speed * Math.sin(one.heading) });
      one.x += one.mvx;
      one.y += one.mvy;
    }
    for (const shot of visuals.splice(0)) if (!shot.update(++shot.age)) visuals.push(shot);
    b.tick++;
    return !!E.pbTailOf(f) && b.tick < f.ai.pbChase.until;
  };
  return two;
}

test('two with wings chase each other through the air, one on the tail of the other, whatever their ways; then they go for each other', () => {
  const two = birds(),
    { b, f, foe, fly } = two;
  f.heading = Math.PI; // (it has just swept past)
  assert.ok(fly());
  assert.ok(f.ai.pbChase.flees && !foe.ai.pbChase.flees, 'the one that flies away has the other after it');
  let ticks = 1;
  for (; fly(); ticks++) {
    assert.ok(f.ai.nextAttack > b.tick && foe.ai.nextAttack > b.tick, 'neither strikes');
    for (const { x, y } of [f, foe]) assert.ok(x > 40 && x < 1160 && y > 40 && y < 660, `clear of the walls: ${x | 0}, ${y | 0}`);
    if (ticks < 50 || f.ai.pbChase.until - b.tick < E.PB_TAIL.parts) continue;
    const [x, y] = [foe.x - f.x, foe.y - f.y],
      gap = Math.hypot(x, y);
    assert.ok(gap > 25 && gap < 120, `${gap | 0} px`);
    assert.ok(x * Math.cos(f.heading) + y * Math.sin(f.heading) < 0, 'behind it');
  }
  assert.ok(ticks >= E.PB_TAIL.lasts[0] - 1, `${ticks} ticks`);
  assert.ok(Math.hypot(foe.x - f.x, foe.y - f.y) > 150, 'they part');
  assert.ok(f.ai.nextAttack <= b.tick + 2 && foe.ai.nextAttack <= b.tick + 2, 'and strike at once');
  assert.ok(f.jinks > 0 && !foe.jinks, 'the one ahead dodges the shots');
  assert.equal(foe.ai.pbChase.shot, E.PB_TAIL.shots.most, 'the one behind shoots');
  assert.equal(f.ai.pbChase.shot, 0);
  assert.deepEqual(two.hits, []);
  Object.assign(foe, { x: f.x + 100, y: f.y });
  assert.ok(!fly(), 'not again so soon');
  b.tick = f.ai.pbChase.rested;
  assert.ok(fly());
});

test('a shot it does not dodge hits it lightly, and the chase goes on', () => {
  const two = birds(),
    { b, f, foe, fly } = two,
    { dodged, most } = E.PB_TAIL.shots;
  f.heading = Math.PI;
  b.rng.chance = (chance) => chance !== dodged;
  let ticks = 1;
  while (fly()) ticks++;
  assert.ok(ticks >= E.PB_TAIL.lasts[0] - 1);
  assert.equal(two.hits.length, most);
  for (const [user, target, blow, how] of two.hits) {
    assert.ok(user === foe && target === f && blow.type === 'flying');
    assert.ok(how.frac < 0.3, 'from 0.3 on the engine staggers whom it hits');
  }
  assert.ok(!f.jinks);
});

test('it shoots what a move of its own shoots, else wind off its wings', () => {
  const shotOf = (moves, types, foe = {}) => E.pbTailShotOf({ moves, types }, foe),
    dragon = { type: 'dragon', shoots: true };
  assert.equal(shotOf([{ type: 'steel' }, dragon], ['dragon', 'flying']), 'dragon');
  assert.equal(shotOf([dragon], ['dragon', 'flying'], { shrugs: 'dragon' }), 'flying', 'not what does nothing to its foe');
  assert.equal(shotOf([{ type: 'normal', shoots: true }], ['normal', 'flying']), 'flying');
  assert.equal(shotOf([{ type: 'dragon' }], ['dragon', 'ghost']), null, 'one with neither only chases');
});

/** How far `one` is ahead of the other, along the way that one flies. */
const aheadOf = (one, { x, y, heading }) => (one.x - x) * Math.cos(heading) + (one.y - y) * Math.sin(heading);
/** Two birds at the start of a long chase, f ahead with an eye for an opening. */
function watchful() {
  const two = birds();
  Object.assign(two.f, { heading: Math.PI, sees: 1 });
  for (const one of [two.f, two.foe]) one.walks = 2.6; // (as fast as birds are)
  two.b.rng.int = (least, most) => most;
  return two;
}
/** Such a chase up to the end of f's trick; kind: the only one its foe has not seen yet. */
function tricks(kind, isFallenFor) {
  const two = watchful(),
    { b, f, foe, fly } = two;
  foe.pbTricksSeen = Object.fromEntries(Object.keys(E.PB_TRICKS.lasts).map((name) => [name, name === kind ? 0 : 3]));
  fly();
  if (!isFallenFor) b.rng.chance = (chance) => chance === 1 || chance === E.PB_TAIL.shots.dodged;
  while (fly() && !E.pbTrickOf(f));
  two.trick = E.pbTrickOf(f);
  two.heights = [];
  while (fly() && E.pbTrickOf(f)) two.heights.push(two.trick.z);
  return two;
}

for (const kind of ['brakes', 'loops', 'circles']) {
  test(`the one ahead gets behind the other (${kind}), and is the one that chases now`, () => {
    const { b, f, foe, fly, trick, heights } = tricks(kind, true);
    assert.equal(trick.kind, kind);
    assert.equal(b.tick - trick.at, E.PB_TRICKS.lasts[kind] + 1);
    assert.ok(!f.ai.pbChase.flees && foe.ai.pbChase.flees);
    assert.ok(aheadOf(foe, f) > 25, `the other one has flown past it: ${aheadOf(foe, f) | 0} px`);
    assert.ok(kind === 'circles' ? heights.every((z) => z === 40) : Math.max(...heights) > 60 && Math.abs(heights.at(-1) - 40) < 5);
    let ticks = 0;
    for (; fly(); ticks++) for (const { x, y } of [f, foe]) assert.ok(x > 20 && x < 1180 && y > 20 && y < 680, `${x | 0}, ${y | 0}`);
    assert.ok(ticks > 100, 'the chase goes on');
    assert.ok(f.ai.pbChase.shot > 0, 'and it shoots now');
  });

  test(`one that sees through it (${kind}) hangs back, and is still behind`, () => {
    const { b, f, foe, fly } = tricks(kind, false);
    assert.ok(f.ai.pbChase.flees && !foe.ai.pbChase.flees);
    assert.ok(aheadOf(f, foe) > 0);
    assert.ok(foe.ai.pbChase.shot > 0 && foe.ai.pbChase.shootsAt > b.tick + E.PB_TAIL.shots.every - 4, 'and has just shot at it');
    while (fly()) assert.ok(!E.pbTrickOf(f), 'it tries once in a chase');
    assert.ok(b.tick >= f.ai.pbChase.until);
  });
}

test('it takes the trick that suits it and its foe, and one its foe has seen works less well', () => {
  const odds = (own = {}, its = {}, gap = 50) => {
    const [f, foe] = [own, its].map((one, i) => ({ bodyH: 30, ang: 0, heading: 0, x: -gap * i, y: 0, ...one }));
    return E.pbTricksOf(f, foe);
  };
  const best = (chances) => Object.keys(chances).reduce((one, other) => (chances[other] > chances[one] ? other : one));
  assert.equal(best(odds()), 'loops');
  assert.equal(best(odds({ turns: 0.27 }, { turns: 0.1 })), 'circles', 'a small bird before a jet');
  assert.equal(best(odds({}, { bodyH: 75 })), 'brakes', 'before a heavy one');
  assert.equal(odds({ heading: Math.PI / 2 }).loops, 0, 'no loop towards the one who watches');
  const giant = odds({ turns: 0.04, bodyH: 110 }, {});
  assert.ok(
    Object.values(giant).every((chance) => chance < E.PB_TRICKS.least),
    'a giant shakes no small bird off',
  );
  assert.ok(odds({}, { pbTricksSeen: { loops: 1 } }).loops < odds().loops - 0.2);
});

test('it tries nothing without an opening, without room, too late, or worn out', () => {
  for (const [what, change] of Object.entries({
    'no eye for it': ({ f }) => (f.sees = 0),
    'worn out': ({ f }) => (f.isWorn = true),
    'no room before the wall': ({ b }) => (b.bounds = { minX: 440, maxX: 680, minY: 230, maxY: 470 }),
    'nothing it is good at': ({ foe }) => (foe.pbTricksSeen = { brakes: 3, loops: 3, circles: 3 }),
  })) {
    const two = watchful();
    change(two);
    while (two.fly()) assert.ok(!E.pbTrickOf(two.f), what);
  }
  const { b, f, fly } = watchful();
  fly();
  f.ai.pbChase.until = b.tick + 160;
  while (fly()) assert.ok(!E.pbTrickOf(f), 'too late: the first shot has gone by as they are about to part');
});

test('they fly up and down, the one behind a moment later, and are low again for the blow', () => {
  const { b, f, foe, fly } = birds();
  const heights = { f: [], foe: [] };
  while (fly()) {
    heights.f.push(E.pbTailHeight(f, f.ai.pbChase));
    heights.foe.push(E.pbTailHeight(foe, foe.ai.pbChase));
  }
  assert.ok(Math.max(...heights.f) > 35 && Math.min(...heights.f) < 5);
  const [first, second] = f.ai.pbChase.flees ? [heights.f, heights.foe] : [heights.foe, heights.f];
  for (let n = 20; n < 100; n++) assert.ok(Math.abs(second[n] - first[n - 15]) < 1e-9);
  assert.equal(E.pbTailHeight(f, { flees: true, until: b.tick + 10 }), 0);
});

test('only two birds that are free chase each other like that', () => {
  assert.ok(birds().fly());
  for (const [what, change] of Object.entries({
    'one that hovers': ({ foe }) => (foe.hasWings = false),
    'one on the ground': ({ foe }) => Object.assign(foe, { airborne: false, pbAir: null }),
    'one the player steers': ({ foe }) => (foe.seat = { bot: false, manual: true }),
    'one asleep': ({ foe }) => (foe.status = 'slp'),
    'one that gathers its strength': ({ foe }) => (foe.pbGathers = {}),
    'two that have not struck yet': ({ f }) => (f.lastHitBy = null),
    'two against two': ({ b }) => (b.doubles = {}),
  })) {
    const two = birds();
    change(two);
    assert.ok(!two.fly(), what);
  }
});

test('a hit ends the chase through the air for both; the call of a trainer of the computer waits', () => {
  const { f, foe, fly } = birds();
  fly();
  f.seat.wantMove = {};
  assert.ok(fly());
  assert.equal(f.seat.wantMove, null);
  foe.stagger = 12;
  fly();
  assert.ok(!E.pbTailOf(foe) && f.ai.pbChase.until <= f.b.tick);
});

test('the legs move faster with the speed, but do not flicker; dust flies up behind one that runs on the ground', () => {
  assert.equal(E.pbLegsAt(1), 0.6 + 0.8); // (as the engine has it)
  assert.ok(E.pbLegsAt(4.2) > E.pbLegsAt(1.6) && E.pbLegsAt(4.2) < 2.7);
  const runner = { x: 100, y: 50, mvx: 3, mvy: 0, radius: 10, spec: {} },
    b = { rk: {}, tick: 1000 };
  E.pbRunDust(b, runner, 3);
  assert.equal(dusts.length, 1);
  assert.equal(dusts[0][1], 90, 'at its heels');
  E.pbRunDust(b, { ...runner, airborne: true }, 3);
  E.pbRunDust(b, { ...runner, spec: { hover: 12 } }, 3);
  E.pbRunDust(b, runner, 1.5);
  assert.equal(dusts.length, 1);
});

test('one runs as fast as its Pokédex entry says, in every form, and flies at the pace of its flight', () => {
  const pace = (dex, airborne = false) => E.pbOwnPace({ spec: { dex }, airborne });
  assert.ok(pace('0059') > pace('0078') && pace('0078') > pace('0956'), 'Arcanine, Rapidash, Espathra');
  assert.equal(pace('0059h'), pace('0059'), 'Hisuian Arcanine');
  assert.ok(pace('0079') < 1, 'Slowpoke');
  assert.equal(pace('0143'), 1, 'one of whose speed the Pokédex says nothing');
  assert.ok(pace('0145ga') > 1, 'Galarian Zapdos runs');
  assert.equal(pace('0145'), 1, "but Kanto's does not");
  assert.equal(pace('0142', true), 1.4, 'Aerodactyl in the air');
  assert.ok(pace('0142') < 1, 'and on its feet');
  for (const [dex, own] of Object.entries(E.PB_RUNNERS)) assert.ok(own >= 0.8 && own <= 1.35, `${dex}: ${own}`);
});

test('Dodrio cannot run as fast as Doduo, though its Speed is higher', () => {
  const walks = (spe) => 1 + (0.6 * ((spe - 80) / 45)) / Math.hypot(1, (spe - 80) / 45); // (the engine's INa)
  assert.ok(walks(110) * E.PB_RUNNERS[85] < walks(75) * E.PB_RUNNERS[84]);
});
