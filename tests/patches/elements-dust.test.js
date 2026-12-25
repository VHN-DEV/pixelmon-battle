// Powder and poison gas in the air (engine/patches/57-elements/dust.js): when a move leaves a cloud, what a flame does to it, by how much of
// it is left, and what takes it away.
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
  pbReachPlants() {},
  pbSoakFloor() {},
  pbShockWater() {},
  pbRaiseWall() {},
};
const FILES = ['ground.js', 'crates.js', 'wind.js', 'weather.js', 'traps.js', 'dust.js'];
const NAMES = 'pbReachGround, pbStrikeGround, pbThrowDust, pbDustTempts, pbDustOf, PbGale, PB_DUST, PB_DUSTS, PB_BLAST';
const { pbReachGround, pbStrikeGround, pbThrowDust, pbDustTempts, pbDustOf, PbGale, PB_DUST, PB_DUSTS, PB_BLAST } = new Function(
  ...Object.keys(ENGINE),
  `${FILES.map(sourceOf).join('\n')}\nreturn { ${NAMES} };`,
)(...Object.values(ENGINE));

const POWDER = { name: 'Sleep Powder', type: 'grass', cat: 'status', power: 0 };

/** A battle between Pokémon at these places (every second one of side 1); run(n) lets n ticks pass. */
function battleOf(...places) {
  const visuals = [];
  const b = {
    W: 660,
    H: 450,
    tick: 0,
    frame: 0,
    rk: {},
    fx: { add() {}, list: [] },
    sfx() {},
    texts: [],
    text: (x, y, text) => b.texts.push(text),
    shakeAdd() {},
    decals: { blob() {} },
    visual: (v) => visuals.push(v),
    props: { crates: [] },
    rng: { chance: (p) => p > 0.2 },
    applyStatus: (_, f, status) => (f.status = status),
    chip: (f, hp) => (f.hp -= hp),
    run(ticks) {
      for (let n = 0; n < ticks; n++) {
        b.tick++;
        for (const v of [...visuals]) if (v.update()) visuals.splice(visuals.indexOf(v), 1);
      }
    },
  };
  b.fighters = places.map(([x, y, type = 'normal'], n) => ({
    x,
    y,
    z: 0,
    b,
    side: n % 2,
    types: [type],
    radius: 12,
    bodyH: 36,
    maxHp: 800,
    hp: 800,
    kvx: 0,
    kvy: 0,
  }));
  b.fighters.forEach((f, n) => (f.opp = b.fighters[n ^ 1]));
  return b;
}
/** The first dusts the second, which falls asleep after 50 ticks. */
function dusted(b) {
  const [user, target] = b.fighters;
  pbThrowDust(b, user, POWDER);
  user.action = {};
  b.run(50);
  assert.ok(!b.pbDust.clouds.length, 'on its way');
  target.status = 'slp';
  b.run(1);
  return b.pbDust.clouds[0];
}

test('a powder leaves a cloud where it comes down on its target, not if it is broken off, and settles', () => {
  const b = battleOf([100, 100], [200, 100]),
    cloud = dusted(b);
  assert.deepEqual([cloud.x, cloud.y], [200, 100]);
  b.run(PB_DUST.lasts + 1);
  assert.equal(b.pbDust.clouds.length, 0);

  const broken = battleOf([100, 100], [200, 100]);
  pbThrowDust(broken, broken.fighters[0], POWDER);
  broken.fighters[0].action = {};
  broken.run(10);
  broken.fighters[0].action = null;
  broken.run(60);
  assert.ok(!broken.pbDust.clouds.length);
  pbThrowDust(broken, broken.fighters[0], { ...POWDER, name: 'Growl' });
  assert.ok(!broken.pbDust.thrown.length);
});

test('a flame sets it off: it hurts all who stand in it by how dense it is, Fire types half as much', () => {
  const b = battleOf([215, 100], [200, 100], [185, 100, 'fire'], [330, 100]),
    [own, target, fire, far] = b.fighters;
  pbDustOf(b).lay(target, PB_DUSTS['Sleep Powder']);
  pbReachGround(b, 120, 100, 20, 'fire'); // beside it
  assert.equal(b.pbDust.clouds.length, 1);
  pbStrikeGround(b, own, target, { type: 'fire', cat: 'phys', power: 40, name: 'Ember' });
  assert.equal(b.pbDust.clouds.length, 0);
  assert.equal(target.hp, 800, 'the fire has yet to run through it');
  b.run(PB_BLAST.strikes);
  assert.equal(target.hp, 800 - 800 * PB_BLAST.hurts);
  assert.equal(target.status, 'brn');
  assert.ok(own.hp < 800 && own.kvx !== 0, 'its own side too');
  const [lost, lostByFire] = [800 - own.hp, 800 - fire.hp];
  assert.ok(Math.abs(lostByFire - lost / 2) <= 1 && !fire.status, `${lost}, ${lostByFire}`);
  assert.equal(far.hp, 800);
  assert.deepEqual(b.texts, ['THE POWDER EXPLODED!']);

  const thinner = battleOf([100, 100], [200, 100]);
  pbDustOf(thinner).lay(thinner.fighters[1], PB_DUSTS['Sleep Powder'], 0.5);
  pbReachGround(thinner, 200, 100, 10, 'fire');
  thinner.run(PB_BLAST.strikes);
  assert.equal(thinner.fighters[1].hp, 750);
  pbDustOf(thinner).lay(thinner.fighters[1], PB_DUSTS['Sleep Powder'], 0.2);
  pbReachGround(thinner, 200, 100, 10, 'fire');
  thinner.run(PB_BLAST.strikes);
  assert.equal(thinner.fighters[1].hp, 750, 'too thin: it only flares up');
});

test('one cloud sets off the next, and burns a web', () => {
  const b = battleOf([200, 100], [260, 100]);
  b._b20Web = [{ x: 200, y: 110, R: 50, sq: 0.42, seed: 1 }, null];
  for (const f of b.fighters) pbDustOf(b).lay(f, PB_DUSTS['Poison Gas']);
  pbReachGround(b, 165, 100, 6, 'fire');
  assert.equal(b.pbDust.clouds.length, 1);
  b.run(2 * PB_BLAST.strikes);
  assert.equal(b.pbDust.clouds.length, 0);
  assert.ok(b.fighters.every(({ hp }) => hp < 800));
  assert.equal(b._b20Web[0], null);
});

test('water and rain bring it down, a wind carries it off, a wave swallows it', () => {
  const left = (act) => {
    const b = battleOf([100, 100], [200, 100]);
    pbDustOf(b).lay(b.fighters[1], PB_DUSTS.Spore);
    const [cloud] = b.pbDust.clouds;
    act(b);
    return { amount: b.pbDust.clouds.length ? cloud.amount : 0, x: cloud.x };
  };
  const dry = left((b) => b.run(100)).amount;
  assert.ok(left((b) => ((b.rk.weather = { kind: 'rain', until: 1e9, at: 0 }), b.run(100))).amount < dry - 0.3);
  assert.ok(left((b) => pbReachGround(b, 200, 100, 8, 'water')).amount > 0.7, 'a splash');
  assert.ok(left((b) => pbReachGround(b, 200, 100, 38, 'water')).amount < 0.1);
  const blown = left((b) => {
    const gale = new PbGale(b, b.fighters[0], { name: 'Hurricane', type: 'flying', power: 110 });
    gale.blow(b.fighters[1]);
    for (let n = 0; n < 30; n++) (b.run(1), gale.tick());
  });
  assert.ok(blown.x > 260 && blown.amount < 0.4, `${blown.x}, ${blown.amount}`);
  assert.equal(left((b) => (b.pbDust.wash(() => 0), b.run(1))).amount, 0);
});

test('the computer likes to set it off round its target, not round itself or its partner', () => {
  const b = battleOf([100, 100], [200, 100], [400, 100]),
    [user, target, partner] = b.fighters,
    tempts = (type = 'fire') => pbDustTempts(user, target, { type });
  assert.equal(tempts(), 1);
  pbDustOf(b).lay(target, PB_DUSTS['Sleep Powder']);
  assert.ok(tempts() > 1);
  assert.equal(tempts('water'), 1);
  pbDustOf(b).lay(partner, PB_DUSTS['Sleep Powder']);
  assert.ok(tempts() < 1);
});
