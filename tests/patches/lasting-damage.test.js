// What stays on the arena's floor until the battle ends (engine patch 99-lasting-damage, prelude.js): soot and broken ground, not water,
// frost or light; and what has been wiped off since does not come back.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const E = new Function(
  `${fs.readFileSync(path.join(__dirname, '../../engine/patches/99-lasting-damage/prelude.js'), 'utf8')}
  return { pbMarkLasts, pbLayMark, pbFadeMarks, pbPaintMarks, pbLeaveOnFloor, PB_MARK_FADES };`,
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
  decals.dirty = false; // (painted)
  fade(3);
  assert.strictEqual(decals.dirty, false);
  decals.img.data.fill(0); // (another floor: the arena changed, or the ice broke there)
  mark(6, WET, 0.5);
  fade(E.PB_MARK_FADES);
  assert.strictEqual(seen(6)[3], 0);
});

test('only the box that has changed is painted, and looked through to fade: the picture is that of the whole floor', () => {
  const W = 60,
    H = 40,
    isSame = (a, b) => Buffer.from(a.buffer).equals(Buffer.from(b.buffer));
  /** Marks laid at random, with pauses in which all that goes has gone; isWhole: painted and faded as a whole each time. */
  const play = (isWhole) => {
    const image = () => ({ data: new Uint8ClampedArray(W * H * 4) }),
      painted = image().data,
      decals = { W, H, img: image(), dirty: false };
    let sent = 0,
      seed = 7;
    const chance = (to) => (seed = (seed * 16807) % 2147483647) % to;
    decals.g = {
      createImageData: image,
      putImageData(img, _x, _y, left = 0, top = 0, width = W, height = H) {
        sent += width * height;
        for (let y = top; y < top + height; y++)
          painted.set(img.data.subarray((y * W + left) * 4, (y * W + left + width) * 4), (y * W + left) * 4);
      },
    };
    for (let tick = 0; tick < 3000; tick++) {
      if (tick % 1000 < 300 && !chance(9)) {
        const [x, y, colour] = [chance(W - 4), chance(H - 3), [SOOT, CRACK, WET, FROST, LIGHT][chance(5)]];
        for (let n = 0; n < 12; n++) E.pbLayMark(decals, ((y + (n >> 2)) * W + x + (n & 3)) * 4, colour, 0.7, E.pbMarkLasts(colour));
      }
      if (tick === 1500) (decals.img.data.fill(0, 0, W * 40), (decals.dirty = true)); // (wiped off: the water of a pool came there)
      if (tick % 5 === 0) {
        if (isWhole && decals.pbFading) decals.pbFading = { left: 0, top: 0, right: W, bottom: H };
        E.pbFadeMarks(decals, 0.975);
      }
      if (isWhole) decals.dirty = true;
      if (decals.dirty) (E.pbPaintMarks(decals), (decals.dirty = false));
      assert.ok(isSame(painted, decals.img.data), `painted as it is, tick ${tick}`);
    }
    return { painted, sent };
  };
  const [whole, boxes] = [play(true), play(false)];
  assert.ok(isSame(whole.painted, boxes.painted));
  assert.ok(whole.painted.some(Boolean));
  assert.ok(boxes.sent < whole.sent / 5, `${boxes.sent} of ${whole.sent} px painted`);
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
