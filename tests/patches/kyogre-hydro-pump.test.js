// The charge of Kyogre's Hydro Pump (engine/patches/14-kyogre-hydro-pump/prelude.js): the whirlpool sits in front of the mouth and
// none of its pixels reach back over the head, whichever way Kyogre faces; nothing is drawn before the charge starts.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const read = (patch) => fs.readFileSync(path.join(__dirname, '../../engine/patches', patch, 'prelude.js'), 'utf8');
// The tip of the head is at (100, 100); patch 07's pbLmOrbAtMouth puts an orb of radius r its radius + 2 in front of it.
const tip = { x: 100, y: 100 };
const pbLmOrbAtMouth = (user, facing, r) => ({ x: tip.x + Math.cos(facing) * (r + 2), y: tip.y + Math.sin(facing) * (r + 2) });
const { pbKyogreVortex, pbKyogreBlowhole } = new Function(
  'pbLmOrbAtMouth',
  'pbLmPixels',
  `${read('09-water-moves')}\n${read('14-kyogre-hydro-pump')}; return { pbKyogreVortex, pbKyogreBlowhole };`,
)(pbLmOrbAtMouth, (sheet) => sheet);

/** A canvas that keeps the pixels drawn (pbWaterPixels draws them as 1-high rects); the glow is not a pixel. */
function recordingCanvas() {
  const pixels = [];
  return {
    pixels,
    save() {},
    restore() {},
    beginPath() {},
    fill() {},
    fillRect() {},
    createRadialGradient: () => ({ addColorStop() {} }),
    rect: (x, y, w) => {
      for (let i = 0; i < w; i++) pixels.push({ x: x + i + 0.5, y: y + 0.5 });
    },
  };
}

test('nothing is drawn before the charge starts', () => {
  const ctx = recordingCanvas();
  pbKyogreVortex(ctx, 10, { ang: 0, y: 140 }, 0, 0, 1.4);
  assert.strictEqual(ctx.pixels.length, 0);
});

test('the whirlpool grows steadily from a drop', () => {
  const sizes = [0.05, 0.25, 0.5, 0.75, 1].map((orb) => {
    const ctx = recordingCanvas();
    pbKyogreVortex(ctx, 30, { ang: 0, y: tip.y + 40 }, orb, 0, 1.4);
    return ctx.pixels.length;
  });
  assert.ok(sizes[0] < 30, `starts at ${sizes[0]} pixels, not a drop`);
  for (let i = 1; i < sizes.length; i++) assert.ok(sizes[i] > sizes[i - 1], `does not grow: ${sizes.join(', ')} pixels`);
});

test('the whirlpool stays in front of the mouth, off the head', () => {
  for (const ang of [0, Math.PI / 4, Math.PI / 2, Math.PI, -Math.PI / 4])
    for (const orb of [0.1, 0.5, 1])
      for (const t of [0, 17, 90]) {
        const ctx = recordingCanvas();
        // rise 0: only the whirlpool (the spout comes up from the ground under it).
        pbKyogreVortex(ctx, t, { ang, y: tip.y + 40 }, orb, 0, 1.4);
        assert.ok(ctx.pixels.length > 0, `facing ${ang}, orb ${orb}: nothing drawn`);
        const behind = Math.min(...ctx.pixels.map((p) => (p.x - tip.x) * Math.cos(ang) + (p.y - tip.y) * Math.sin(ang)));
        assert.ok(behind > -1.5, `facing ${ang}, orb ${orb}, frame ${t}: a pixel ${-behind.toFixed(1)} behind the tip of the head`);
      }
});

test('it blows from the top of its head, between its middle and its mouth', () => {
  // A frame of 20 by 20 px: a body from row 6 down, its middle at (8, 12), its mouth at (16, 12).
  const sheet = { width: 20, height: 20, data: new Uint8ClampedArray(20 * 20 * 4) };
  for (let i = 6 * 20; i < 400; i++) sheet.data[i * 4 + 3] = 255;
  const points = { center: { x: 8, y: 12 }, head: { x: 16, y: 12 } };
  const user = {
    anim: 'Idle',
    dir: 0,
    sx: 1,
    sy: 1,
    scale: 5,
    frameIndex: () => 0,
    anim_: () => ({ w: 20, h: 20, rows: 1, sheet, offs: [[points]] }),
    pt: (name) => ({ x: points[name].x * 5, y: points[name].y * 5 }),
  };
  assert.deepStrictEqual(pbKyogreBlowhole(user), { x: 70, y: 32 });
});
