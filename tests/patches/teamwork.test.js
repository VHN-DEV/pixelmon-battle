// Two against two the computer's Pokémon fight as a team (engine/patches/73-teamwork): whom they strike, where they stand, when they strike,
// and what one lays out for the other.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/73-teamwork/prelude.js'), 'utf8');
const isUp = (f) => f && !f.hidden && !f.fainted;
// The names of the engine (and of other patches) the code uses.
const ENGINE = {
  PB_WITS: { reads: [0, 1, 1, 1, 1, 1, 1] },
  PB_DUSTS: { 'Sleep Powder': {} },
  TD0: (f) => f.b.fighters.find((one) => one !== f && one.side === f.side && isUp(one)) || null,
  xGa: (b, f) => f.seat,
  O: ({ x, y }) => ({ x, y }),
  Io: (type, types) => ({ 'electric>ground': 0 })[`${type}>${types[0]}`] ?? 1,
  TI1: () => false,
  pbTargetOf: (f) => f.opp,
  LE0: () => true,
  mu0: () => true,
  pbGap: (f, foe) => Math.hypot(foe.x - f.x, foe.y - f.y),
  pbFeetInWater: (b, f) => (f.isWet ? f : null),
  pbWetTempts: (f, foe, { type }) =>
    type === 'electric' && foe.isWet && !f.b.fighters.some((one) => one.side === f.side && one.isWet) ? 1.5 : 1,
  pbDustTempts: () => 1,
};
const NAMES = 'PB_TEAM, pbTeamAim, pbTeamNews, pbSurrounds, pbStrikesNow, pbUsesChance, pbTeamTempts';
const E = new Function(...Object.keys(ENGINE), `${source}\nreturn { ${NAMES} };`)(...Object.values(ENGINE));

const move = (name, type, power = 90) => ({ name, type, power, range: [20, 200] });
const THUNDERBOLT = move('Thunderbolt', 'electric');
const WATER_GUN = move('Water Gun', 'water', 40);
const RAIN_DANCE = move('Rain Dance', 'water', 0);

/** Doubles: a and mate (side 0) against foe and other (side 1), all led by the computer. */
function doubles() {
  const b = { rk: {}, doubles: true, tick: 100, says: [], text: (x, y, text) => b.says.push(text), rng: { chance: (p) => p > 0 } };
  const one = (side, dblFi, x, y) => ({
    b,
    side,
    dblFi,
    x,
    y,
    hp: 100,
    maxHp: 100,
    types: ['normal'],
    moves: [],
    seat: { bot: true, level: 3 },
    dbl: {},
    ai: {},
  });
  const [a, foe, mate, other] = (b.fighters = [one(0, 0, 100, 200), one(1, 1, 220, 200), one(0, 2, 100, 240), one(1, 3, 220, 300)]);
  for (const f of [a, mate]) Object.assign(f, { foe, opp: foe });
  for (const f of [foe, other]) Object.assign(f, { foe: a, opp: a });
  return { b, a, mate, foe, other };
}

test('both go for the foe that is nearly beaten, stuck, or after a partner in danger', () => {
  const { b, a, mate, foe, other } = doubles();
  const likes = () => E.pbTeamAim(b, a, other) - E.pbTeamAim(b, a, foe);
  assert.ok(likes() < 0, 'the one its partner strikes, if nothing else counts');
  other.hp = 30;
  assert.ok(likes() > 0, 'the one with little HP left');
  other.hp = 100;
  other.status = 'slp';
  assert.ok(likes() > 0, 'the one asleep');
  other.status = null;
  Object.assign(mate, { hp: 20 });
  other.foe = mate;
  assert.ok(likes() > 0, 'the one after its partner in danger');
});

test("it follows the player's Pokémon, which itself is left alone", () => {
  const { b, a, mate, foe } = doubles();
  const before = E.pbTeamAim(b, a, foe);
  mate.seat = { bot: false };
  assert.ok(E.pbTeamAim(b, a, foe) > before);
  assert.equal(E.pbTeamAim(b, mate, foe), 0);
  mate.ai = { plan: THUNDERBOLT, nextAttack: b.tick + 5 };
  Object.assign(a, { action: {}, actionIsMove: true, lastMove: WATER_GUN });
  assert.equal(E.pbStrikesNow(b, mate, foe), false, 'its moment is its own');
});

test('a foe that its partner is about to fell it leaves to it', () => {
  const { b, a, mate, foe, other } = doubles();
  foe.hp = 5;
  assert.ok(E.pbTeamAim(b, a, foe) > E.pbTeamAim(b, a, other));
  Object.assign(mate, { action: {}, actionIsMove: true, lastMove: THUNDERBOLT });
  assert.ok(E.pbTeamAim(b, a, foe) < E.pbTeamAim(b, a, other));
});

test('it looks again whom to strike as soon as something comes up, once', () => {
  const { b, a, foe, other } = doubles();
  const news = () => E.pbTeamNews(b, a, [foe, other]);
  assert.deepEqual([news(), news()], [false, false]);
  other.hp = 35;
  assert.deepEqual([news(), news()], [true, false]);
});

test('from one side they go round the foe they both strike until it has them on two sides', () => {
  const { b, a, mate, foe, other } = doubles();
  for (let n = 0; n < 200; n++)
    for (const f of [a, mate]) {
      const step = E.pbSurrounds(b, f, foe);
      f.x += step.x;
      f.y += step.y;
    }
  const apart = Math.abs(Math.atan2(a.y - foe.y, a.x - foe.x) - Math.atan2(mate.y - foe.y, mate.x - foe.x));
  assert.ok(Math.min(apart, 2 * Math.PI - apart) > 2, `${apart} radians apart`);
  a.ai = { plan: { ...THUNDERBOLT, range: [0, 5] }, nextAttack: 0 };
  mate.x = a.x;
  mate.y = a.y;
  const round = () => Math.hypot(...Object.values(E.pbSurrounds(b, a, foe))),
    onItsWay = round();
  a.ai = {};
  assert.ok(onItsWay > 0 && onItsWay < round(), 'less so on its way to a blow that is due');
  mate.opp = other;
  assert.equal(round(), 0, 'each has its own foe');
});

test('as one begins its attack the other joins in, a little early', () => {
  const { b, a, mate, foe, other } = doubles();
  a.ai = { plan: THUNDERBOLT, nextAttack: 130 };
  assert.equal(E.pbStrikesNow(b, a, foe), false);
  Object.assign(mate, { action: {}, actionIsMove: true, lastMove: WATER_GUN, opp: other });
  assert.equal(E.pbStrikesNow(b, a, foe), false, 'its partner strikes the other foe');
  mate.opp = foe;
  assert.equal(E.pbStrikesNow(b, a, foe), true);
  assert.deepEqual(b.says, ['TOGETHER!']);
  assert.equal(E.pbStrikesNow(b, a, foe), false, 'once for each attack');
  mate.action = {};
  a.ai.nextAttack = b.tick + E.PB_TEAM.joins + 1;
  assert.equal(E.pbStrikesNow(b, a, foe), false, 'not when its own is still far off');
});

test('one lays water out for the Electric move of the other, which uses it at once', () => {
  const { b, a, mate, foe } = doubles();
  assert.equal(E.pbTeamTempts(mate, foe, WATER_GUN), 1);
  a.moves = [THUNDERBOLT];
  assert.ok(E.pbTeamTempts(mate, foe, WATER_GUN) > 1);
  assert.equal(E.pbTeamTempts(mate, { ...foe, types: ['ground'] }, WATER_GUN), 1, 'not where that does nothing');
  assert.equal(E.pbTeamTempts(mate, foe, RAIN_DANCE), 1);
  a.ai = { plan: WATER_GUN, nextAttack: 160 };
  E.pbUsesChance(b, a, foe);
  assert.equal(a.ai.plan, WATER_GUN);
  foe.isWet = true;
  E.pbUsesChance(b, a, foe);
  assert.equal(a.ai.plan, THUNDERBOLT);
  assert.ok(a.ai.nextAttack < 120);
  mate.isWet = true;
  a.ai = { plan: WATER_GUN, nextAttack: 160 };
  E.pbUsesChance(b, a, foe);
  assert.equal(a.ai.plan, WATER_GUN, 'not while its partner stands in water too');
});

test('a weather is chosen for the partner it serves, not against it', () => {
  const { a, mate, foe } = doubles();
  mate.moves = [WATER_GUN];
  assert.ok(E.pbTeamTempts(a, foe, RAIN_DANCE) > 1);
  mate.moves = [move('Ember', 'fire', 40)];
  assert.ok(E.pbTeamTempts(a, foe, RAIN_DANCE) < 1);
});
