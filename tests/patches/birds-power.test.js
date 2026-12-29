// The legendary birds' power round their bodies (engine patch 92-birds-power): it starts at the flames of every sheet they have, streams
// the way it should, thins out at the ground, and rises and dies away with what the bird does.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { readPng } = require('../../tools/sprites/png');

const root = path.join(__dirname, '../..');
const read = (file) => fs.readFileSync(path.join(root, 'engine/patches', file), 'utf8');
const patch = new Function(
  `const pbLmNoise = (n) => { const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); }, pbLmLerp = (a, b, u) => a + (b - a) * u, PB_PK_STOPS = [], PB_PK_LIGHT = [];
  ${read('33-fire-blast/prelude.js')}
  ${read('92-birds-power/prelude.js')}
  ${read('92-birds-power/looks.js')}
  return { SIZES: PB_BIRD, LOOKS: PB_BIRD_LOOKS, MOLTRES: PB_MOLTRES_FLAMES, GALAR: PB_GALAR_MOLTRES_FLAMES, powerOf: pbBirdOf, starts: pbBirdStarts, warmth: pbBirdWarmth, paint: pbPaintBirdStream, flow: pbBirdFlow, bolts: pbZapdosBolts, shades: pbBirdShades };`,
)();

/** A frame of `w` × `h` px, clear but for one block of `colour`. */
function frameWith([x0, y0, wide, high], [r, g, b], w = 40, h = 60) {
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = y0; y < y0 + high; y++) for (let x = x0; x < x0 + wide; x++) px.set([r, g, b, 255], (y * w + x) * 4);
  return px;
}

test('every sheet of both Moltres has flames for the power to start at: normal, shiny and the skin', () => {
  const folders = [
    ...['public/baked2/0146', 'public/baked2/shiny/0146', 'public/assets/sprites/0146-0003'].map((folder) => [folder, patch.MOLTRES]),
    ...['public/baked2/0146ga', 'public/baked2/shiny/0146ga'].map((folder) => [folder, patch.GALAR]),
  ];
  for (const [folder, flames] of folders) {
    const colours = new Set(flames),
      files = fs.readdirSync(path.join(root, folder)).filter((name) => /\.png$/.test(name) && !/-(Offsets|Shadow)\.png$/.test(name));
    assert.ok(files.length > 5, folder);
    for (const file of files) {
      const { data } = readPng(path.join(root, folder, file));
      let body = 0,
        burning = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] <= 200) continue;
        body++;
        if (colours.has(`${data[i]},${data[i + 1]},${data[i + 2]}`)) burning++;
      }
      assert.ok(burning > 0.2 * body && burning < 0.7 * body, `${folder}/${file}: ${burning} of ${body} px`);
    }
  }
});

test('the warmth starts at the flames only, rises with the flow and is gone at its length', () => {
  const { pad } = patch.SIZES,
    colours = new Set(['215,63,0']);
  assert.strictEqual(patch.starts(frameWith([10, 30, 4, 4], [255, 247, 0]), 40, 60, colours).spots.length, 0, 'yellow does not burn');
  const frame = patch.starts(frameWith([10, 30, 4, 4], [215, 63, 0]), 40, 60, colours),
    warmAt = (warm, x, y) => warm[(y + pad) * frame.w + x + pad];
  assert.ok(frame.spots.length > 0);
  const up = patch.warmth(frame, { x: 0, y: -1 }, 20, new Float32Array(frame.w * frame.h));
  assert.ok(warmAt(up, 12, 25) > warmAt(up, 12, 17) && warmAt(up, 12, 17) > 0);
  assert.strictEqual(warmAt(up, 12, 6), 0);
  assert.strictEqual(warmAt(up, 12, 42), 0, 'none under it');
  const back = patch.warmth(frame, { x: -0.9, y: -Math.sqrt(1 - 0.81) }, 20, new Float32Array(frame.w * frame.h));
  assert.ok(warmAt(back, 0, 27) > 0 && warmAt(back, 24, 31) === 0, 'it leans back');
});

test('flames stream up and back from where it flies, mist down, also on a mirrored or a tilted sprite', () => {
  const still = { vx: 0, vy: 0 },
    right = { vx: 3, vy: 0 };
  assert.ok(patch.flow(still, { sx: 1, sy: 1 }, -1).y === -1);
  assert.ok(patch.flow(right, { sx: 1, sy: 1 }, -1).x < -0.5);
  assert.ok(patch.flow(right, { sx: -1, sy: 1 }, -1).x > 0.5);
  assert.ok(patch.flow(still, { sx: 1, sy: 1 }, 1).y > 0.9);
  assert.ok(patch.flow(still, { sx: 1, sy: 1, tilt: Math.PI }, -1).y > 0.9, 'upside down, up is down on the sheet');
});

test('the mist is gone by the ground', () => {
  const [w, h] = [30, 80],
    warm = new Float32Array(w * h).fill(1),
    shades = patch.shades([0, 1, 2, 3, 4, 5].map(() => [[200, 230, 255], 0.2])),
    painted = (ground) => {
      const px = new Uint8ClampedArray(w * h * 4);
      patch.paint(px, { w, h }, warm, { x: 0, y: 1 }, 4, 0.8, 0, shades, ground);
      return (y) => Array.from({ length: w }, (_, x) => px[(y * w + x) * 4 + 3]).filter(Boolean).length;
    };
  assert.strictEqual(painted(Infinity)(75), w);
  assert.strictEqual(painted(40)(27), w);
  assert.strictEqual(painted(40)(40), 0);
});

test('it is quiet at rest, stronger in flight, strongest in a move, and dies away as the bird faints', () => {
  const f = { b: { tick: 0 }, x: 0, y: 0, z: 0 };
  const run = (ticks, each = () => {}) => {
    for (let i = 0; i < ticks; i++) (f.b.tick++, each(), patch.powerOf(f));
    return f.pbBird.k;
  };
  patch.powerOf(f);
  const { rest, flight, move } = patch.SIZES;
  assert.strictEqual(run(40), rest);
  f.x += 300; // set down elsewhere at once: no flight
  assert.strictEqual(run(10), rest);
  assert.ok(Math.abs(run(60, () => (f.x += 3)) - (rest + flight)) < 0.01);
  Object.assign(f, { action: {}, actionIsMove: true });
  assert.strictEqual(run(30), move);
  f.fainted = true;
  assert.strictEqual(run(60), 0);
});

test("Zapdos's bolts run from one spot of its outline to another, more of them in a move", () => {
  const frame = patch.starts(frameWith([8, 15, 24, 30], [255, 247, 0]), 40, 60),
    isSpot = ([x, y]) => frame.spots.some(([sx, sy]) => Math.hypot(sx - x, sy - y) < 1e-6),
    count = (k) => Array.from({ length: 200 }, (_, tick) => patch.bolts(frame, tick, k).length).reduce((sum, n) => sum + n, 0);
  assert.deepStrictEqual(patch.bolts(frame, 50, 1), patch.bolts(frame, 50, 1), 'the same tick draws the same');
  for (let tick = 0; tick < 40; tick++) for (const bolt of patch.bolts(frame, tick, 1)) assert.ok(isSpot(bolt[0]) && isSpot(bolt.at(-1)));
  assert.ok(count(0.5) > 0 && count(1) > 1.4 * count(0.5));
});

test('only the three birds and Galarian Moltres have it', () => {
  assert.deepStrictEqual(Object.keys(patch.LOOKS).sort(), ['0144', '0144-0003', '0145', '0145-0003', '0146', '0146-0003', '0146ga']);
});
