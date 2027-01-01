// One that is about to lose runs until its strongest attack is back and turns round with it (engine/patches/83-gather-power): when it
// does so, what it waits for, and when it is over.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../../engine/patches/83-gather-power/prelude.js'), 'utf8');
const readyIn = (f, move) => (f.lastUsed[move.name] ?? -1e9) + move.cooldown - f.b.tick;
// The names of the engine (and of other patches) the code uses.
const ENGINE = {
  xGa: (b, f) => f.seat,
  P90: (b, f, move) => f.forbidden === move.name,
  TI1: (move, foe) => foe.immuneTo === move.type,
  pbTakes: (f, foe, { power }) => power / 200 / (foe.hp / foe.maxHp),
  pbReadyIn: readyIn,
  pbMightOf: (f, foe) => ({
    reach: 80,
    best: Math.max(0, ...f.moves.filter((move) => readyIn(f, move) <= 0).map((move) => ENGINE.pbTakes(f, foe, move))),
  }),
  pbSeatChance: (b, f, chances, forPlayer) => (f.seat.bot ? chances[f.seat.level] : forPlayer),
  pbIsTold: (b, f) => !f.seat.bot && !!(f.seat.wantMove || f.seat.manual || f.seat.holdFire),
  pbGap: () => 120,
  PB_WAYS: { fights: 600 },
  pbIsBold: (b) => !!b.isLate, // (77-ways-of-fighting)
  O: (f) => ({ x: f.x, y: f.y }),
  pbCmTypeRgb: () => [255, 120, 0],
  pbCmLighten: (rgb) => rgb,
  pbCmStops: () => [],
};
const NAMES = 'PB_GATHER, pbThinksOfGathering, pbRunsToGather, pbGathersAway';
const E = new Function(...Object.keys(ENGINE), `${source}\nreturn { ${NAMES} };`)(...Object.values(ENGINE));

const move = (name, power, cooldown, type = 'fire') => ({ name, power, cooldown, type });

/** A battle in which the first one has 20% of its HP left, its Fire Blast is back in 120 ticks, and only Ember is ready. */
function losing(seat = { bot: true, level: 6 }) {
  const b = {
      rk: {},
      phase: 'fight',
      tick: 1000,
      texts: [],
      shown: [],
      heard: [],
      vrng: { range: (least) => least, int: (least) => least },
    },
    one = (hp, own) => ({
      ...{ b, hp, maxHp: 100, x: 0, y: 0, z: 0, bodyH: 20, radius: 10, mvx: 0, mvy: 0, sx: 1, sy: 1, scale: 1, spec: {} },
      ...{ moves: [move('Ember', 40, 60), move('Fire Blast', 110, 300)], lastUsed: {}, ai: { nextAttack: 1000 }, seat: own },
    }),
    [f, foe] = [one(20, seat), one(60, { bot: true, level: 6 })];
  f.lastUsed['Fire Blast'] = 820;
  Object.assign(b, {
    fighters: [f, foe],
    rng: { chance: (chance) => chance >= 0.8 },
    text: (x, y, text) => b.texts.push(text),
    visual: (visual) => b.shown.push(visual),
    sfx: (name) => b.heard.push(name),
    glint: () => {},
    fx: { add: () => {} },
  });
  f.opp = foe;
  foe.opp = f;
  f.afterimage = () => {};
  /** It thinks, and what is shown goes on, for so many ticks. */
  const go = (ticks) => {
    for (let n = 0; n < ticks; n++, b.tick++) {
      E.pbThinksOfGathering(b, f);
      b.shown = b.shown.filter((visual) => !visual.update());
    }
  };
  return { b, f, foe, go };
}

test('the computer runs for the strongest attack that is soon back, holds its others, then goes at its foe with it', () => {
  const { b, f, foe, go } = losing();
  go(1);
  assert.equal(f.pbGathers.move.name, 'Fire Blast');
  assert.ok(E.pbRunsToGather(b, f));
  assert.equal(E.pbGathersAway(b, f, foe).name, 'away');
  go(100);
  assert.ok(f.ai.nextAttack > b.tick - 1, 'no attack meanwhile');
  assert.ok(!f.ai.plan);
  go(25);
  assert.ok(!E.pbRunsToGather(b, f), 'it is back: it turns round');
  assert.equal(f.ai.plan.name, 'Fire Blast');
  assert.ok(f.ai.nextAttack <= b.tick);
  assert.deepEqual(b.texts, ['BUYING TIME!']);
  assert.ok(b.heard.includes('lc45d_surge'));
  f.lastUsed['Fire Blast'] = b.tick;
  go(1);
  assert.equal(f.pbGathers, null, 'used: over');
  assert.equal(b.shown.length, 0);
  f.lastUsed['Fire Blast'] = b.tick - 200;
  go(300);
  assert.equal(f.pbGathers, null, 'once a battle');
});

test('it fights on when it is not that badly off, has something as good ready, would wait too long, or could fell its foe now', () => {
  const cases = {
    'enough HP': ({ f }) => (f.hp = 30),
    'its foe is no better off': ({ foe }) => (foe.hp = 25),
    'another strong attack is ready': ({ f }) => f.moves.push(move('Flamethrower', 90, 200)),
    'the attack is long in coming': ({ f }) => (f.lastUsed['Fire Blast'] = 990),
    'its strongest one is ready': ({ f }) => (f.lastUsed = {}),
    'the foe is immune to it': ({ foe }) => (foe.immuneTo = 'fire'),
    'the attack is forbidden': ({ f }) => (f.forbidden = 'Fire Blast'),
    'only one that fells its user is to come': ({ f }) => (f.moves[1].name = 'Explosion'),
    'it is asleep': ({ f }) => (f.status = 'slp'),
    'it seldom thinks of it': ({ f }) => (f.seat.level = 1),
    'the time is nearly up and its side behind': ({ b }) => (b.isLate = true),
  };
  for (const [name, change] of Object.entries(cases)) {
    const set = losing();
    change(set);
    set.go(3);
    assert.ok(!set.f.pbGathers, name);
  }
  for (const seat of [{ manual: true }, { holdFire: true }, { wantMove: { name: 'Ember' } }]) {
    const set = losing(seat);
    set.go(3);
    assert.ok(!set.f.pbGathers, `the player's: ${Object.keys(seat)}`);
  }
  const auto = losing({});
  auto.go(1);
  assert.ok(auto.f.pbGathers, "the player's on Auto does it by itself");
});

test('it is over when the Pokémon falls, is called back, or has not landed the attack in time', () => {
  for (const [name, change] of Object.entries({
    'it falls': ({ f }) => (f.fainted = true),
    'it is called back': ({ f }) => (f.seat = null),
    'its time is up': ({ b }) => (b.tick += 120 + E.PB_GATHER.strikes),
    'the player gives it an order': ({ f }) => (f.seat = { wantMove: { name: 'Ember' } }),
    'the player takes over': ({ f }) => (f.seat = { manual: true }),
  })) {
    const set = losing();
    set.go(1);
    assert.ok(set.f.pbGathers);
    change(set);
    set.go(2);
    assert.ok(!set.f.pbGathers, name);
    assert.equal(set.b.shown.length, 0, name);
  }
});
