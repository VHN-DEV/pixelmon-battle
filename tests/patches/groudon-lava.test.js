// Groudon's lava (engine patch 92-legends-aura, lava.js): it runs ahead of Groudon the way it walks, lies where it has been, closes over
// with crust from the oldest end and is black rock then; none on water, none under one in the air, and nobody else has any. It hurts and slows who
// stands in it, and the computer keeps out of it.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const read = (file) => fs.readFileSync(path.join(__dirname, '../../engine/patches', file), 'utf8');
const waters = read('09-water-moves/floor-water.js'),
  cut = (from, to) => waters.slice(waters.indexOf(from), waters.indexOf(to, waters.indexOf(from)) + to.length);
const E = new Function(
  'pbFloorAt',
  'aAt',
  'pbStrikesSoon',
  'pbRunsTo',
  `${cut('const pbPacked = ', ';')}\n${cut('function pbCellHash', '\n}')}\n${read('92-legends-aura/lava.js')}
  return { pbPourLava, pbLavaTone, pbLavaSlows, pbLavaWayOut, pbRoundLava, PB_LAVA, PB_LAVA_FROM, PB_LAVA_PLATES };`,
)(
  (b, x, y) => b.floorAt(x, y),
  (f) => !f.flies && !(f.z > 10), // (on its feet)
  (f) => !!f.ai?.isDue,
  () => null,
);

/** A Groudon that walks to the right at 1.5 px a tick, for so many ticks. */
function walk(ticks, { dex = '0383', z = 0, floorAt = () => ({}) } = {}) {
  const b = {
    W: 1440,
    H: 720,
    tick: 0,
    phase: 'fight',
    fighters: [],
    floorAt,
    heated: [],
    fireAt: (...at) => b.heated.push(at),
    visual: (visual) => visual,
    rock: new Set(),
    decals: { px: (x, y, [r], alpha, lasts) => r < 90 && lasts && b.rock.add(y * 10000 + x) },
  };
  const f = { b, spec: { dex }, x: 200, y: 360, z, radius: 40, ang: 0, mvx: 1.5, mvy: 0, side: 0 };
  while (b.tick < ticks) {
    b.tick++;
    E.pbPourLava(f);
    b.pbLava?.tick();
    f.x += f.mvx;
  }
  return { b, f };
}
/** How long, in ticks, the ground at a spot stays molten yet. */
const leftAt = ({ pbLava: lava, tick }, x, y = 362) => lava.cold[Math.round(y / 4) * lava.wide + Math.round(x / 4)] - tick;

globalThis.OffscreenCanvas = class {
  getContext() {
    return { createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} };
  }
};

test('it runs ahead of Groudon the way it walks, and lies where it has been, older further back', () => {
  const { b, f } = walk(200);
  const { cold, wide } = b.pbLava,
    furthest = Math.max(
      ...Array.from(cold.keys())
        .filter((i) => cold[i] > b.tick)
        .map((i) => (i % wide) * 4),
    );
  assert.ok(furthest > f.x + 2 * f.radius, `only ${furthest - f.x} px ahead of it`);
  assert.ok(leftAt(b, f.x) > leftAt(b, f.x - 150) && leftAt(b, f.x - 150) > leftAt(b, f.x - 280) && leftAt(b, f.x - 280) > 0);
});

test('behind it the ground cools; cold, it is black rock, part of the floor, but where there is no ground any more', () => {
  const { b, f } = walk(700);
  assert.ok(leftAt(b, 200) < 0);
  const { rock, pbLava: lava } = b,
    cellOf = (at) => Math.floor(at / 40000) * lava.wide + Math.floor((at % 10000) / 4);
  assert.ok(rock.size > 5000, `${rock.size} px of rock`);
  assert.ok(![...rock].some((at) => lava.cold[cellOf(at)] > b.tick), 'hard where it is molten');
  f.fainted = true;
  b.floorAt = () => null;
  rock.clear();
  for (let i = 0; i < 600 && b.pbLava; i++) (b.tick++, E.pbPourLava(f), b.pbLava.tick());
  assert.ok(!b.pbLava && !rock.size);
});

test('crust grows over it as it cools, the seams glow longest', () => {
  const share = (left, isOf) =>
    E.PB_LAVA_PLATES.at.filter((plate) => isOf(E.pbLavaTone(left, plate, 0.5))).length / E.PB_LAVA_PLATES.at.length;
  const crusts = [500, 200, 100, 20].map((left) => share(left, (tone) => tone <= 1));
  crusts.forEach((crust, i) => i && assert.ok(crust > crusts[i - 1], `${crusts}`));
  assert.ok(crusts[0] > 0.03 && crusts[0] < 0.3 && crusts[3] > 0.7, `${crusts}`);
  assert.ok(E.pbLavaTone(100, 0, 0.5) >= 2 && E.pbLavaTone(-10, 0, 1) === 0 && E.pbLavaTone(-E.PB_LAVA.fades, 0, 1) === -1);
});

test('none under one in the air, none on water, none from anybody else; Primal Groudon stands in more of it', () => {
  assert.ok(!walk(60, { z: 40 }).b.pbLava);
  assert.ok(!walk(60, { dex: '0382' }).b.pbLava);
  const { b } = walk(120, { floorAt: (x) => (x < 300 ? {} : null) });
  assert.ok(leftAt(b, 280) > 0 && !(leftAt(b, 320) > 0));
  const molten = ({ b: { pbLava: lava, tick } }) => lava.cold.filter((cold) => cold > tick).length;
  assert.ok(molten(walk(120, { dex: '0383p' })) > 1.2 * molten(walk(120)));
});

test('its heat melts ice', () => {
  assert.ok(walk(60, { floorAt: () => ({ freezes: true }) }).b.heated.length > 5);
  assert.strictEqual(walk(60).b.heated.length, 0);
});

test('who stands in it while it is hot is hurt now and then, may be burned, and is slower', () => {
  const { b, f: groudon } = walk(200),
    one = (more) => ({
      b,
      opp: groudon,
      x: groudon.x + 10,
      y: 362,
      z: 0,
      radius: 13,
      side: 1,
      types: ['normal'],
      spec: { dex: '0143' },
      maxHp: 480,
      ...more,
    }),
    hurtBy = (f, ticks = 180) => {
      const seen = { hp: 0, burns: 0 };
      Object.assign(b, {
        fighters: [f],
        chip: (of, hp) => (seen.hp += hp),
        rng: { chance: (share) => share > 0 },
        applyStatus: () => seen.burns++,
      });
      for (let i = 0; i < ticks; i++) (b.pbLava.scorch(f), b.tick++);
      b.tick -= ticks;
      return seen;
    };
  const { hurts, hurtsEvery, slows } = E.PB_LAVA;
  assert.deepStrictEqual(hurtBy(one()), { hp: (180 / hurtsEvery) * 480 * hurts, burns: 180 / hurtsEvery });
  assert.strictEqual(E.pbLavaSlows(one()), 1 - slows);
  for (const [what, spared] of Object.entries({
    'a Fire type': { types: ['fire'] },
    'a Groudon': { spec: { dex: '0383p' } },
    'its own side': { side: 0 },
    'one that flies': { flies: true },
    'one in a leap': { z: 40 },
    'one beside it': { x: 200, y: 600 },
    'one off the arena': { x: -30 },
  })) {
    assert.deepStrictEqual(hurtBy(one(spared)), { hp: 0, burns: 0 }, what);
    assert.strictEqual(E.pbLavaSlows(one(spared)), 1, what);
  }
  b.tick += E.PB_LAVA_FROM['0383'].stays - E.PB_LAVA.bears; // (the crust bears)
  assert.deepStrictEqual(hurtBy(one()), { hp: 0, burns: 0 });
});

test('the computer leaps out of it the shortest way and walks round it, but not on its way to a strike by hand', () => {
  const { b, f: groudon } = walk(200),
    one = (more) => ({ b, opp: groudon, x: 400, y: 340, z: 0, radius: 13, side: 1, types: ['normal'], spec: { dex: '0143' }, ...more }),
    lava = b.pbLava,
    inIt = one(),
    way = E.pbLavaWayOut(inIt);
  assert.ok(lava.isHotFor(inIt, inIt.x, inIt.y) && Math.sin(way) < 0, 'out over the nearer edge');
  assert.ok([30, 55, 80].some((far) => !lava.isHotFor(inIt, 400 + Math.cos(way) * far, 340 + Math.sin(way) * far)));
  inIt.opp = { x: 400, y: 200 };
  assert.strictEqual(E.pbLavaWayOut(inIt), way, 'it keeps to it');
  assert.deepStrictEqual(E.pbRoundLava(inIt, 0, 1), [Math.cos(way), Math.sin(way)]);
  const beside = one({ y: 300 }),
    [x, y] = E.pbRoundLava(beside, 0, 1);
  assert.strictEqual(E.pbLavaWayOut(beside), null);
  assert.ok(Math.abs(Math.hypot(x, y) - 1) < 1e-9 && y < 0.9, `along its edge: ${x}, ${y}`);
  const [again] = E.pbRoundLava(beside, 0, 1);
  assert.strictEqual(Math.sign(again), Math.sign(x), 'to the same side');
  assert.strictEqual(E.pbRoundLava(beside, 0, -1)[1], -1, 'away from it as it likes');
  for (const plan of ['phys', 'spec']) {
    const ai = { plan: { cat: plan }, isDue: true },
      minds = plan !== 'phys';
    assert.strictEqual(E.pbLavaWayOut(one({ ai })) !== null, minds);
    assert.strictEqual(E.pbRoundLava(one({ ai, y: 300 }), 0, 1)[1] !== 1, minds);
  }
});
