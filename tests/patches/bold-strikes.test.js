// The shapes of the eight redrawn moves (engine/patches/43-bold-strikes/prelude.js): each is drawn, points where the move goes, stays
// near what it belongs to and wears away to nothing.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const read = (patch) => fs.readFileSync(path.join(__dirname, '../../engine/patches', patch, 'prelude.js'), 'utf8');
const shapes = new Function(
  `${['07-legend-moves', '09-water-moves', '33-fire-blast', '43-bold-strikes'].map(read).join('\n')};
  return { pbDrawCrystal, pbDrawBlade, pbDrawProw, pbDrawBuzzWave, pbDrawVenomSpikes, pbStrikeBurst, pbSeedBursts, pbSteelTail, pbVenomClings, pbDrawPowerGem, pbOnlyIn3D, PB_STRIKE };`,
)();
const { PB_STRIKE } = shapes;

/** The pixels `draw` lights, as [x, y]. */
function pixelsOf(draw) {
  const lit = new Map();
  draw({
    beginPath() {},
    fill() {},
    rect: (x, y, w) => {
      for (let i = 0; i < w; i++) lit.set(`${x + i},${y}`, [x + i, y]);
    },
  });
  return [...lit.values()];
}
const farthest = (pixels, angle) => Math.max(...pixels.map(([x, y]) => x * Math.cos(angle) + y * Math.sin(angle)));

test('crystals, prows and spikes point the way they go, whichever it is', () => {
  for (const angle of [0, Math.PI / 4, Math.PI / 2, Math.PI, -Math.PI / 2, -2.5]) {
    const crystal = pixelsOf((ctx) => shapes.pbDrawCrystal(ctx, 0, 0, 16, 8, angle, PB_STRIKE.ice));
    assert.ok(farthest(crystal, angle) > farthest(crystal, angle + Math.PI / 2) + 2, `crystal at ${angle}`);
    const prow = pixelsOf((ctx) => shapes.pbDrawProw(ctx, 0, 0, angle, { half: 24, thick: 9, trail: 20 }, PB_STRIKE.steel, 5));
    assert.ok(farthest(prow, angle) <= 3, `the prow at ${angle} reaches past its nose`);
    assert.ok(farthest(prow, angle + Math.PI) > 20, `the prow at ${angle} is not swept back`);
    const spikes = pixelsOf((ctx) => shapes.pbDrawVenomSpikes(ctx, 0, 0, angle, 40, 12, 0));
    assert.ok(farthest(spikes, angle) > 34 && farthest(spikes, angle + Math.PI) < 6, `spikes at ${angle}`);
  }
});

test('a blade keeps to its swing and wears away to nothing', () => {
  const blade = (worn) =>
    pixelsOf((ctx) => shapes.pbDrawBlade(ctx, 0, 0, { radius: 30, lead: 0.4, sweep: 2.6, thick: 14, worn }, PB_STRIKE.steel));
  assert.ok(blade(0).length > 300);
  assert.ok(blade(0).every(([x, y]) => Math.hypot(x, y) < 33 && Math.hypot(x, y) > 13));
  assert.ok(blade(0.6).length < blade(0).length / 2);
  assert.strictEqual(blade(1).length, 0);
});

test('a wave of sound goes the way it is sent, and fades', () => {
  const wave = (left) => pixelsOf((ctx) => shapes.pbDrawBuzzWave(ctx, 0, 0, 60, 0, 0.62, left, 1));
  assert.ok(wave(1).length > 150 && wave(1).every(([x]) => x > 20));
  assert.ok(wave(0.4).length < wave(1).length);
  assert.strictEqual(wave(0).length, 0);
});

test('bursts and what clings end by themselves', () => {
  const visuals = [],
    battle = { visual: (v) => visuals.push(v) },
    target = { x: 0, y: 0, z: 0, bodyH: 40 };
  shapes.pbStrikeBurst(battle, 0, 0, 24, PB_STRIKE.steel);
  shapes.pbSeedBursts(battle, 0, 0, 1);
  shapes.pbVenomClings(battle, target);
  assert.strictEqual(visuals.length, 4);
  for (const { life, draw } of visuals) {
    assert.ok(life > 0);
    assert.ok(pixelsOf((ctx) => draw(ctx, 3, 3)).length > 10);
  }
  target.fainted = true;
  assert.strictEqual(pixelsOf((ctx) => visuals[3].draw(ctx, 3, 3)).length, 0, 'venom hangs in the air where its target fainted');
});

test('the steel of the tail goes when it is swung', () => {
  const visuals = [],
    tail = shapes.pbSteelTail({ visual: (v) => visuals.push(v) }, { x: 0, y: 0, z: 0, ang: 0, bodyH: 30, radius: 10 });
  assert.strictEqual(pixelsOf((ctx) => visuals[0].draw(ctx, 9)).length, 0);
  tail.steel = 1;
  assert.ok(pixelsOf((ctx) => visuals[0].draw(ctx, 9)).length > 60);
  assert.ok(!visuals[0].update());
  tail.isSwung = true;
  assert.ok(visuals[0].update());
});

test("the 2.5D and 3D view shows the engine's drawing, the 2D view the new one", () => {
  const visuals = [],
    battle = { visual: (v) => visuals.push(v) },
    old = { draw: (ctx) => ctx.rect(0, 0, 20) },
    isDrawn = ({ draw }) => pixelsOf((ctx) => draw(ctx, 3, 3)).length > 10;
  shapes.pbStrikeBurst(battle, 0, 0, 24, PB_STRIKE.steel);
  shapes.pbOnlyIn3D(battle, old);
  assert.deepStrictEqual([isDrawn(visuals[0]), isDrawn(old)], [true, false]);
  battle.pbIs3DView = true; // the battle goes over to the 2.5D view while they show
  assert.deepStrictEqual([isDrawn(visuals[0]), isDrawn(old)], [false, true]);
});

test('a crystal waits in the ring, then comes onto the path the engine flies it on', () => {
  const gem = { k: 3, x: 0, y: -20 }, // over the head; its place in the ring is under the user
    middle = (t) => {
      const ys = pixelsOf((ctx) => shapes.pbDrawPowerGem(ctx, gem, { x: 0, y: 0 }, t, () => {})).map(([, y]) => y);
      return (Math.min(...ys) + Math.max(...ys)) / 2;
    };
  middle(0);
  assert.ok(middle(20) > 5, 'it does not stand in its place in the ring');
  Object.assign(gem, { vx: 4, vy: 0, trav: 0 });
  assert.ok(middle(21) > 0, 'it jumps as it sets off');
  gem.trav = 40;
  assert.ok(Math.abs(middle(31) - gem.y) < 6, "it flies beside the engine's path");
});
