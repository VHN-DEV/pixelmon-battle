// Pokémon run and chase each other (engine/patches/80-lively-pace): who chases whom, how long, and who leads whom.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/80-lively-pace/prelude.js'), 'utf8');
const dusts = [];
// The names of the engine (and of other patches) the code uses.
const ENGINE = {
  xGa: (b, f) => f.seat,
  pbIsTold: (b, f) => !f.seat.bot && !!(f.seat.wantMove || f.seat.manual),
  pbOpenWay: (b, f, ang) => ang,
  pbRoomierSide: () => 1,
  pbRunsToGather: (b, f) => !!f.gathers, // (83-gather-power)
  pbWalks: (f) => f.walks,
  pbFlyingOf: (f) => (f.airborne ? {} : null), // (31-flight)
  pbFlightPace: () => 1.4,
  PB_KEEPS_AWAY: new Set(['kite', 'dart', 'away']),
  Q0: (...dust) => dusts.push(dust),
};
const NAMES = 'PB_PACE, PB_CHASE, PB_RUNNERS, pbOwnPace, pbLegsAt, pbSprint, pbRunsTo, pbSteersTo, pbRunDust';
const E = new Function(...Object.keys(ENGINE), `${source}\nreturn { ${NAMES} };`)(...Object.values(ENGINE));

/** Two of the computer's `gap` apart in the midst of a battle, the first with one way of fighting, the second with another. */
function pair(way, itsWay, gap = 120) {
  const b = { rk: {}, tick: 1000, rng: { chance: () => true, int: (least) => least } },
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
