// What stays on the arena's floor until the battle ends (engine patch 99-lasting-damage, prelude.js): soot and broken ground, not water,
// frost or light; and what has been wiped off since does not come back.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const E = new Function(
  `${fs.readFileSync(path.join(__dirname, '../../engine/patches/99-lasting-damage/prelude.js'), 'utf8')}
  return { pbMarkLasts, pbLayMark, pbFadeMarks, pbLeaveOnFloor, PB_MARK_FADES };`,
)();

/** Marks on a floor of 8 by 8 px, as the engine keeps them; mark(at, colour, alpha) lays a pixel, seen(at) tells it. */
function floor() {
  const image = () => ({ data: new Uint8ClampedArray(8 * 8 * 4) }),
    decals = { W: 8, H: 8, img: image(), g: { createImageData: image }, dirty: false };
  const mark = (at, colour, alpha, lasts = E.pbMarkLasts(colour)) => E.pbLayMark(decals, 4 * at, colour, alpha, lasts);
  const fade = (times) => {
    for (let n = 0; n < times; n++) E.pbFadeMarks(decals, 0.975);
  };
  return { decals, mark, fade, seen: (at) => [...decals.img.data.slice(4 * at, 4 * at + 4)] };
}
const SOOT = [30, 20, 16],
  CRACK = [140, 124, 100],
  WET = [40, 52, 66],
  FROST = [200, 232, 250],
  LIGHT = [255, 230, 120];

test('soot, cracks and craters stay as they are; water, frost and light go', () => {
  const { mark, fade, seen } = floor();
  [SOOT, CRACK, WET, FROST, LIGHT].forEach((colour, at) => mark(at, colour, 0.8));
  const [soot, crack] = [seen(0), seen(1)];
  assert.ok(soot[3] > 200);
  fade(E.PB_MARK_FADES);
  assert.deepStrictEqual([seen(0), seen(1)], [soot, crack]);
  for (const at of [2, 3, 4]) assert.strictEqual(seen(at)[3], 0);
});

test('what is wet, or white with frost, dries to the soot beneath it', () => {
  const { mark, fade, seen } = floor();
  mark(5, SOOT, 0.8);
  const soot = seen(5);
  mark(5, FROST, 0.6);
  assert.ok(seen(5)[2] > 100);
  fade(E.PB_MARK_FADES);
  assert.deepStrictEqual(seen(5), soot);
});

test('where nothing has to go no work is done, and a floor that was wiped off stays clean', () => {
  const { decals, mark, fade, seen } = floor();
  mark(6, SOOT, 0.8);
  fade(3);
  assert.strictEqual(decals.dirty, false);
  decals.img.data.fill(0); // (another floor: the arena changed, or the ice broke there)
  mark(6, WET, 0.5);
  fade(E.PB_MARK_FADES);
  assert.strictEqual(seen(6)[3], 0);
});

test('a piece of rock becomes part of the floor as it lies, turned', () => {
  const pixels = [],
    b = { decals: { px: (...pixel) => pixels.push(pixel) } },
    red = 0xff0000ff,
    blue = 0xffff0000;
  E.pbLeaveOnFloor(b, new Uint32Array([red, red, red, blue]), 4, 1, 10, 20, Math.PI / 2);
  assert.strictEqual(pixels.length, 4);
  assert.ok(pixels.every(([x, , , alpha, lasts]) => Math.abs(x - 10) <= 1 && alpha === 1 && lasts));
  const [down] = pixels.filter(([, , [r]]) => r === 0);
  assert.ok(pixels.every(([, y]) => y <= down[1]));
});
