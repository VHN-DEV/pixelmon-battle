// The water of the engine's Water moves (engine/patches/35-water-shapes): which colours are water, what is a jet, and which moves have it.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '../..');
const {
  pbIsWater,
  pbWaterPath,
  pbIsJet,
  pbWaterJetsOf,
  pbWaterEdgeFoam,
  pbWaterWave,
  pbMarkWaterMoves,
  PB_WATER_AS_DRAWN,
  pbWaterJet,
  drawing,
  seenIn,
} = new Function(
  'let pbSpace = 1;' +
    ['09-water-moves/prelude.js', '35-water-shapes/moves.js', '35-water-shapes/prelude.js']
      .map((file) => fs.readFileSync(path.join(root, 'engine/patches', file), 'utf8'))
      .join('\n') +
    '; return { pbIsWater, pbWaterPath, pbIsJet, pbWaterJetsOf, pbWaterEdgeFoam, pbWaterWave, pbMarkWaterMoves, PB_WATER_AS_DRAWN, pbWaterJet, drawing: (water) => { pbWaterNow = water; }, seenIn: (space, ...tube) => { pbSpace = space; const seen = (pbWaterSeen = []); pbWaterTube(null, ...tube); pbWaterSeen = null; pbSpace = 1; return pbWaterJetsOf(seen); } };',
)();

const BLUE = ['#041c3a', '#0c5aa6', '#2a9ae6', '#a2e2ff', '#f4fdff'],
  BROWN = ['#4a3016', '#76522c', '#a8824e', '#d0b07a', '#f0e0c0'],
  FIRE = ['#2a0804', '#c81e0c', '#ff5a1e', '#ffc83c', '#ffffff'];

test('blue shapes are water while a Water move draws, brown ones only in a Muddy Water', () => {
  assert.strictEqual(pbIsWater(BLUE), false, 'water outside a Water move');
  drawing('water');
  assert.deepStrictEqual([BLUE, BROWN, FIRE, null, 'blue'].map(pbIsWater), [true, false, false, false, false]);
  drawing('mud');
  assert.deepStrictEqual([BLUE, BROWN, FIRE].map(pbIsWater), [true, true, false]);
  drawing(null);
});

test('a path is cut evenly, with its length, its widest place and round ends', () => {
  const line = pbWaterPath([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 60, y: 0 }], () => 5); // prettier-ignore
  assert.strictEqual(line.long, 60);
  assert.strictEqual(line.widest, 5);
  line.forEach((point, i) => assert.ok(Math.abs(point.x - (60 * i) / line.cuts) < 1e-9, `cut ${i} at ${point.x}`));
  assert.ok(line[0].r < 4 && line.at(-1).r < 4 && line[line.cuts >> 1].r === 5);
  assert.strictEqual(pbWaterPath([{ x: 3, y: 3 }, { x: 3, y: 4 }], () => 5), null, 'too short to draw'); // prettier-ignore
});

test('a long straight tube is a jet; a bent or a stubby one is a stream', () => {
  const straight = [0, 50, 100].map((x) => ({ x, y: x * 0.1 })),
    bent = Array.from({ length: 20 }, (_, i) => ({ x: Math.cos(i / 6) * 40, y: Math.sin(i / 6) * 40 }));
  assert.ok(pbIsJet(pbWaterPath(straight, () => 6)));
  assert.ok(!pbIsJet(pbWaterPath(bent, () => 6)));
  assert.ok(!pbIsJet(pbWaterPath(straight, () => 40)));
});

test("a jet keeps the short streams that feed it, as Blastoise's cannons feed its Hydro Pump", () => {
  const tube = (x0, y0, x1, y1, halfWidth, alpha = 1) => ({ line: pbWaterPath([{ x: x0, y: y0 }, { x: x1, y: y1 }], () => halfWidth), alpha }); // prettier-ignore
  const main = tube(24, 0, 130, 0, 8),
    cannons = [tube(0, -5, 24, 0, 4), tube(0, 5, 24, 0, 4)],
    glow = tube(24, 0, 130, 0, 11, 0.5),
    back = tube(130, 0, 24, 0, 8),
    spray = tube(140, 20, 160, 20, 4);
  const jets = pbWaterJetsOf([glow, main, ...cannons, back, spray]).map((jet) => [jet.line[0].x, jet.line[0].y]);
  assert.deepStrictEqual(jets, [[24, 0], [0, -5], [0, 5]]); // prettier-ignore
  // Two cannons firing side by side, as Blastoise's do in its adventure Hydro Pump: two jets, though they meet on the target.
  const twins = pbWaterJetsOf([tube(0, 0, 130, 4, 5), tube(0, 10, 130, 5, 5), tube(0, 0, 130, 4, 7, 0.5)]);
  assert.deepStrictEqual(twins.map((jet) => jet.line[0].y), [0, 10]); // prettier-ignore
});

test('a jet is as wide as its user is large, but no blob, and a jet whatever that is', () => {
  const ctx = new Proxy({}, { get: () => () => {}, set: () => true });
  const drawn = (space, long, half) => {
    const [{ line, space: seen, palette, alpha, t }] = seenIn(space, [{ x: 10, y: 20 }, { x: 10 + long, y: 20 }], () => half, BLUE, 1, 0); // prettier-ignore
    pbWaterJet(ctx, line, palette, alpha, t, seen);
    return [line[0].x, line.long, line.widest].map((n) => +n.toFixed(3));
  };
  assert.deepStrictEqual([0.7, 1, 2].map((space) => drawn(space, 100, 3)), [[7, 70, 2.1], [10, 100, 3], [20, 200, 6]]); // prettier-ignore
  assert.deepStrictEqual(drawn(2.5, 40, 13)[2], +(10 + (100 / 4 - 10) * 0.45).toFixed(3), 'a short one of a giant');
});

test('water runs either way along its path', () => {
  const ctx = new Proxy({}, { get: () => () => {}, set: () => true });
  for (const run of [-500, -3.5, 0, 500]) pbWaterEdgeFoam(ctx, pbWaterPath([{ x: 0, y: 0 }, { x: 90, y: 0 }], () => 6), 2, BLUE, 1, run); // prettier-ignore
});

test('a wave is drawn whichever way it runs, and not at all before it rises', () => {
  const draws = (angle, height) => {
    let fills = 0;
    const ctx = new Proxy({}, { get: (_, name) => (name === 'fill' ? () => fills++ : () => {}), set: (_, name, value) => {
      assert.ok(!Number.isNaN(value), `${String(name)} is not a number`);
      return true;
    } }); // prettier-ignore
    const [nx, ny] = [Math.cos(angle), Math.sin(angle)];
    pbWaterWave(ctx, {
      base: (u) => ({ x: -ny * u * 60, y: nx * u * 20, nx, ny }),
      h: () => height,
      P: { body: BLUE, face: BLUE, foam: BLUE },
    });
    return fills;
  };
  for (const angle of [0, 1, Math.PI / 2, Math.PI, -Math.PI / 2]) assert.ok(draws(angle, 40) > 8, `nothing at ${angle}`);
  assert.strictEqual(draws(0, 0), 0);
});

test('each Water move has its kind, also when species share it; the ones left as drawn have none', () => {
  const shared = { name: 'Surf', type: 'water' },
    rain = { name: 'Rain Dance', type: 'water' },
    table = {
      milotic: { moves: [shared, { name: 'Muddy Water', type: 'water' }, rain] },
      lapras: { moves: [shared, { name: 'Ice Beam', type: 'ice' }] },
      luvdisc: { moves: [rain] },
      ditto: {},
    };
  pbMarkWaterMoves(table);
  const marks = Object.values(table).flatMap(({ moves = [] }) => moves.map((move) => move.pbFlame));
  assert.deepStrictEqual(marks, ['water', 'mud', null, 'water', undefined, null]);
});

test('every move left as drawn exists', () => {
  const species = JSON.parse(fs.readFileSync(path.join(root, 'public/roster.json'), 'utf8')),
    pools = new Set(species.flatMap((mon) => (mon.pool || []).map((move) => move.id)));
  for (const id of PB_WATER_AS_DRAWN) assert.ok(pools.has(id), `${id} is in no pool`);
});
