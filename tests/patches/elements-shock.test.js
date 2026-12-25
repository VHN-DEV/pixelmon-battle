// Electricity in water (engine/patches/57-elements/shock.js): whom it strikes, how hard, where it does not go; and that the water it goes
// by (patch 09's PbFlood) is the same whether it is drawn or not.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const sourceOf = (file) => fs.readFileSync(path.join(__dirname, '../../engine/patches', file), 'utf8');
// The names of the engine (and of other patches) the code uses.
const ENGINE = {
  pbCellHash: () => 0.5,
  pbLakeAt: (b, x, y) => !!b.pbLakeAt?.(x, y),
  pbPoolAt: () => false,
  pbPuddleAt: () => false,
  aAt: (f) => !f.flies && !(f.z > 10),
};
const { pbShockWater, pbShockMisses, pbReachesDivers, pbWetShock, pbWetTempts, PB_SHOCK } = new Function(
  ...Object.keys(ENGINE),
  `${sourceOf('57-elements/shock.js')}\nreturn { pbShockWater, pbShockMisses, pbReachesDivers, pbWetShock, pbWetTempts, PB_SHOCK };`,
)(...Object.values(ENGINE));

const BOLT = { name: 'Thunderbolt', type: 'electric', cat: 'spec', power: 90 };
const PUNCH = { name: 'Thunder Punch', type: 'electric', cat: 'phys', power: 75 };
/** The middle of the floor is dry; there is water on both sides of it. */
const HAS_PUDDLE = (x) => x < 200 || x > 230;

/** A battle on such a floor; the fighters stand at the given x. run(n) lets n ticks pass; hits: whom the water has struck, with what share of the move. */
function battle(...at) {
  let visuals = [];
  const b = {
    tick: 100,
    hits: [],
    pbFlood: { covers: () => true, holds: HAS_PUDDLE },
    fx: { add() {} },
    sfx() {},
    visual: (v) => visuals.push(v),
    hit: (user, f, move, { frac }) => b.hits.push([b.fighters.indexOf(f), frac]),
    run(ticks) {
      for (let n = 0; n < ticks; n++) {
        b.tick++;
        visuals = visuals.filter((v) => !v.update());
      }
    },
  };
  b.fighters = at.map((x, n) => ({ b, x, y: 100, z: 0, radius: 8, side: n % 2, lastUsed: {}, types: ['normal'] }));
  b.actor = b.fighters[0];
  return b;
}

test('it strikes the others in the same water, less the further off; not its user, whom the move struck, or who stands elsewhere', () => {
  const b = battle(100, 120, 140, 170, 250); // the user, its target, two more there, one across the dry ground
  pbShockWater(b, b.fighters[0], b.fighters[1], BOLT);
  b.run(PB_SHOCK.lasts);
  assert.deepEqual(
    b.hits.map(([n]) => n),
    [2, 3],
  );
  const [[, near], [, far]] = b.hits;
  assert.ok(near < PB_SHOCK.share && far < near && far > PB_SHOCK.share * (1 - PB_SHOCK.fades), `${near}, ${far}`);
});

test('a weak move does not run as far as a strong one, and nothing happens on dry ground or with a flier', () => {
  const reached = (power, change = () => {}) => {
    const b = battle(10, 20, 100);
    change(b);
    pbShockWater(b, b.fighters[0], b.fighters[1], { ...BOLT, power });
    b.run(PB_SHOCK.lasts);
    return b.hits.length;
  };
  assert.deepEqual([reached(40), reached(110)], [0, 1]);
  assert.equal(
    reached(110, (b) => (b.pbFlood.holds = () => false)),
    0,
  );
  assert.equal(
    reached(110, (b) => (b.fighters[2].flies = true)),
    0,
  );
  assert.equal(
    reached(110, (b) => (b.fighters[1].flying = true)),
    0,
  );
});

test('a giant whose middle is on dry ground still has a foot in the water', () => {
  const struck = (radius) => {
    const b = battle(100, 120, 215);
    b.fighters[2].radius = radius;
    pbShockWater(b, b.fighters[0], b.fighters[1], { ...BOLT, power: 150 });
    b.run(PB_SHOCK.lasts);
    return b.hits.length;
  };
  assert.deepEqual([struck(8), struck(40)], [0, 1]);
});

test('a bolt that misses comes down in the water: its target feels it a little later, unless it has got out; a punch does not', () => {
  const after = (move, change = () => {}) => {
    const b = battle(100, 120);
    pbShockWater(b, b.fighters[0], b.fighters[1], move); // (the engine's hit, which finds that it misses)
    pbShockMisses(b, b.fighters[1], move);
    b.run(PB_SHOCK.missWaits - 1);
    assert.equal(b.hits.length, 0);
    change(b.fighters[1]);
    b.run(PB_SHOCK.lasts);
    return b.hits.length;
  };
  assert.equal(after(BOLT), 1);
  assert.equal(
    after(BOLT, (f) => (f.x = 215)),
    0,
  );
  assert.equal(after(PUNCH), 0);
});

test('it finds those who dive in a lake, and leaves those under who dig, or whom it does not strike', () => {
  const b = battle(100, 120, 140, 160),
    [user, struck, digger, diver] = b.fighters;
  Object.assign(b, { pbLakeAt: () => true, pbIsDiving: (f) => f === diver, pbFindsDivers: ({ name }) => name === 'Surf' });
  const seen = [];
  b.hit = (_, f) => seen.push([b.fighters.indexOf(f), !!f.underground]);
  diver.underground = digger.underground = true;
  assert.equal(pbReachesDivers(b, { ...BOLT, type: 'ice' }, user), null);
  const putUnder = pbReachesDivers(b, BOLT, user);
  assert.deepEqual([diver.underground, digger.underground], [false, true], 'while the move strikes');
  putUnder();
  assert.ok(diver.underground);
  const putBack = pbReachesDivers(b, { name: 'Surf', type: 'water', cat: 'spec', power: 90 }, user);
  assert.deepEqual([diver.underground, digger.underground], [false, true], 'a wave finds it as well');
  putBack();
  assert.equal(pbWetTempts(user, diver, BOLT), PB_SHOCK.tempts, 'the computer sees its shadow');
  pbShockWater(b, user, struck, BOLT);
  b.run(PB_SHOCK.lasts);
  assert.deepEqual(seen, [[3, false]], 'through the water, from one beside it');
  assert.ok(diver.underground);
  // one that a move has brought up stays up
  const goesOn = pbReachesDivers(b, BOLT, user);
  b.pbIsDiving = () => false;
  goesOn();
  assert.ok(!diver.underground);
});

test('one use of a move, however many hits it has, runs through the water once', () => {
  const b = battle(100, 120, 140),
    [user, target] = b.fighters;
  user.lastUsed.Thunderbolt = 90;
  for (let n = 0; n < 4; n++) pbShockWater(b, user, target, BOLT);
  b.run(PB_SHOCK.lasts);
  assert.equal(b.hits.length, 1);
  user.lastUsed.Thunderbolt = 200;
  pbShockWater(b, user, target, BOLT);
  b.run(PB_SHOCK.lasts);
  assert.equal(b.hits.length, 2);
});

test('what stands in water takes more of it, and the computer knows, unless its partner stands there too', () => {
  const b = battle(100, 120, 215, 215), // (all but the first two on dry ground)
    [user, wet, partner, dry] = b.fighters;
  assert.deepEqual(
    [pbWetShock(b, wet, BOLT), pbWetShock(b, dry, BOLT), pbWetShock(b, wet, { ...BOLT, type: 'fire' })],
    [PB_SHOCK.wet, 1, 1],
  );
  assert.deepEqual([pbWetTempts(user, wet, BOLT), pbWetTempts(user, dry, BOLT)], [PB_SHOCK.tempts, 1]);
  partner.x = 150;
  assert.equal(pbWetTempts(user, wet, BOLT), 1);
  b.pbLakeAt = () => true; // (a battle field's lake has a rule of its own for that)
  assert.equal(pbWetShock(b, wet, BOLT), 1);
});

test('off the way of a wave, ground that is soaked lets it through, damp ground does not', () => {
  const struck = (wet) => {
    const b = battle(100, 120, 140);
    Object.assign(b, { pbFlood: null, pbSoak: { at: () => wet } });
    pbShockWater(b, b.fighters[0], b.fighters[1], BOLT);
    b.run(PB_SHOCK.lasts);
    return b.hits.length;
  };
  assert.deepEqual([struck(PB_SHOCK.soaked), struck(PB_SHOCK.soaked - 0.05)], [1, 0]);
});
