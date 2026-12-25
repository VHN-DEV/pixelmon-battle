// Arenas whose things had fixed places, on a bigger floor (engine/patches/51-arena-sizes): spread over it, along the same walls and
// beside the same furniture. The arenas themselves are the engine's; here a small plan of the same kind.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const code = fs.readFileSync(path.join(__dirname, '../../engine/patches/51-arena-sizes/prelude.js'), 'utf8');
const { pbSpread, pbSpreadOver, pbSpreadPlan, pbBoulders } = new Function(
  'F0',
  'XP',
  'pbUprightLayouts',
  `${code}; return { pbSpread, pbSpreadOver, pbSpreadPlan, pbBoulders };`,
)({ landscape: true }, { lab: { worldW: 480, worldH: 240 } }, {});

test('a place keeps its distance to a near edge, and its share of the floor between', () => {
  assert.deepStrictEqual(
    [-20, 30, 240, 450, 500].map((x) => pbSpread(x, 480, 1200)),
    [-20, 30, 600, 1170, 1220],
  );
  assert.deepStrictEqual(
    [-20, 30, 201, 450].map((x) => pbSpread(x, 480, 480)),
    [-20, 30, 201, 450],
    'nothing moves at its own size',
  );
  assert.deepStrictEqual(pbSpreadOver('lab', 1200, 600)(240, 608), [600, 608], 'one measured from the far edge already');
});

test("a long Silver Conference has more boulders, clear of each other and of the line between the trainers' Pokémon", () => {
  const own = [
    [0.22, -0.56, 22],
    [0.34, 0.54, 24],
    [0.52, -0.62, 20],
    [0.66, 0.4, 23],
    [0.78, -0.34, 21],
  ]; // (the engine's: KXa)
  assert.strictEqual(pbBoulders(own, 480, 240), own);
  for (const [long, wide] of [
    [1200, 600],
    [1125, 675],
  ]) {
    const all = pbBoulders(own, long, wide).map(([along, off, r]) => ({ x: along * long, y: off * (wide / 2 - 22), r }));
    assert.strictEqual(all.length, 10);
    assert.ok(all.every(({ y, r }) => Math.abs(y) > r + 15));
    all.forEach((a, i) => all.slice(i + 1).forEach((b) => assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > a.r + b.r + 40)));
  }
});

test('a plan is spread: courts grow, things keep their size, a chair stays by its desk, a cable by its machine', () => {
  const floor = {
    W: 1200,
    H: 600,
    plan() {
      return {
        court: { x0: 30, y0: 22, x1: this.W - 30, y1: this.H - 6 },
        ring: { cx: this.W / 2, cy: this.H / 2, r: 38 },
        panels: [{ x0: 220, x1: 260, z0: 14 }],
        desks: [{ x: 200, y: 30, w: 34 }],
        chairs: [{ x: 218, y: 44, over: false }],
        warps: [
          [240, 120],
          [460, 230, 7],
        ],
        cables: [
          [
            [185, 40],
            [240, 120],
          ],
        ],
        windows: [[-70, 240]],
        pitY: this.H + 34,
        lift: null,
      };
    },
  };
  const plan = pbSpreadPlan('lab', floor, ['desks']);
  assert.deepStrictEqual([floor.W, floor.H], [1200, 600], 'the floor keeps its size');
  assert.deepStrictEqual(plan.court, { x0: 30, y0: 22, x1: 1170, y1: 594 });
  assert.deepStrictEqual(plan.ring, { cx: 600, cy: 300, r: 38 });
  assert.deepStrictEqual(plan.panels, [{ x0: 580, x1: 620, z0: 14 }], 'as long as it was, about its middle');
  const [desk] = plan.desks,
    [chair] = plan.chairs;
  assert.ok(desk.x > 400 && desk.w === 34);
  assert.deepStrictEqual([chair.x - desk.x, chair.y - desk.y, chair.over], [18, 14, false]);
  assert.deepStrictEqual(plan.warps, [
    [600, 300],
    [1180, 590, 7],
  ]);
  assert.deepStrictEqual(plan.cables, [
    [
      [desk.x - 15, 40],
      [600, 300],
    ],
  ]);
  assert.deepStrictEqual([plan.windows, plan.pitY, plan.lift], [[[-70, 600]], 634, null]);
});
