// The power round the bodies of legendary Pokémon (engine patch 92-legends-aura): it starts at the flames, the mane or the plume of every
// sheet they have, streams the way it should, thins out at the ground, and rises and dies away with what the Pokémon does.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { readPng } = require('../../tools/sprites/png');

const root = path.join(__dirname, '../..');
const read = (file) => fs.readFileSync(path.join(root, 'engine/patches', file), 'utf8');
const patch = new Function(
  `const pbLmNoise = (n) => { const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); }, pbLmLerp = (a, b, u) => a + (b - a) * u, PB_PK_STOPS = [], PB_PK_LIGHT = [], pbWaterPixels = () => ({ list: [], add(shade, x, y) { this.list.push([x, y]); }, draw(ctx) { ctx.drawn = this.list; } });
  ${read('33-fire-blast/prelude.js')}
  ${read('92-legends-aura/prelude.js')}
  ${read('92-legends-aura/looks.js')}
  return { SIZES: PB_AURA, LOOKS: PB_AURA_LOOKS, RAINBOW: PB_AURA_RAINBOW, wind: pbDrawAuraWind, powerOf: pbAuraOf, starts: pbAuraStarts, warmth: pbAuraWarmth, paint: pbPaintAuraStream, flow: pbAuraFlow, bolts: pbAuraBolts, shades: pbAuraShades };`,
)();

/** A frame of `w` × `h` px, clear but for one block of `colour`. */
function frameWith([x0, y0, wide, high], [r, g, b], w = 40, h = 60) {
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = y0; y < y0 + high; y++) for (let x = x0; x < x0 + wide; x++) px.set([r, g, b, 255], (y * w + x) * 4);
  return px;
}

test('every sheet has the pixels the power starts at: normal, shiny and the skins', () => {
  // [dex, its sheets, the least and the most of the body that may be such pixels]
  const baked = (dex) => [`public/baked2/${dex}`, `public/baked2/shiny/${dex}`],
    skin = (dex) => [`public/assets/sprites/${dex}`],
    sheets = [
      ...[['0146', baked('0146'), 0.2, 0.7], ['0146-0003', skin('0146-0003'), 0.2, 0.7], ['0146ga', baked('0146ga'), 0.2, 0.7]], // prettier-ignore
      ...[['0243', baked('0243'), 0.05, 0.5], ['0244', baked('0244'), 0.03, 0.4], ['0244-0002', skin('0244-0002'), 0.03, 0.4]], // prettier-ignore
      ...[['0245', baked('0245'), 0.08, 0.5], ['0245-0002', skin('0245-0002'), 0.08, 0.5]], // prettier-ignore
      ['0249-0001', [...skin('0249-0001'), 'public/baked2/0249-0001s'], 0.3, 0.95],
    ];
  for (const [dex, folders, least, most] of sheets) {
    const colours = new Set([...patch.LOOKS[dex].from].map((colour) => colour.split(',').reduce((all, part) => all * 256 + +part, 0)));
    for (const folder of folders) {
      const files = fs.readdirSync(path.join(root, folder)).filter((name) => /\.png$/.test(name) && !/-(Offsets|Shadow)\.png$/.test(name));
      assert.ok(files.length > 5, folder);
      for (const file of files) {
        const { data } = readPng(path.join(root, folder, file));
        let body = 0,
          starts = 0;
        for (let i = 0; i < data.length; i += 4) {
          if (data[i + 3] <= 200) continue;
          body++;
          if (colours.has((data[i] * 256 + data[i + 1]) * 256 + data[i + 2])) starts++;
        }
        assert.ok(starts > least * body && starts < most * body, `${folder}/${file}: ${starts} of ${body} px`);
      }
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

test('it is quiet at rest, stronger in flight, strongest in a move, and dies away as they faint', () => {
  const f = { b: { tick: 0 }, x: 0, y: 0, z: 0 };
  const run = (ticks, each = () => {}) => {
    for (let i = 0; i < ticks; i++) (f.b.tick++, each(), patch.powerOf(f));
    return f.pbAura.k;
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

test("Raikou's bolts leap from the thundercloud, also to where there is none", () => {
  const px = frameWith([8, 15, 24, 30], [223, 183, 0]);
  for (let y = 15; y < 25; y++) for (let x = 8; x < 32; x++) px.set([143, 103, 191, 255], (y * 40 + x) * 4);
  const frame = patch.starts(px, 40, 60, patch.LOOKS['0243'].from),
    bolts = Array.from({ length: 200 }, (_, tick) => patch.bolts(frame, tick, 1)).flat();
  assert.ok(bolts.length > 0 && bolts.every(([[, y]]) => y < 25));
  assert.ok(bolts.some((bolt) => bolt.at(-1)[1] > 27));
});

test("Ho-Oh's rainbow only trails it: red next to it, violet at the end, each band as wide as the next", () => {
  const { pad } = patch.SIZES,
    frame = patch.starts(frameWith([10, 10, 20, 10], [215, 63, 0]), 40, 60, undefined, 0),
    flow = { x: 0, y: 1 },
    warm = patch.warmth(frame, flow, 28, new Float32Array(frame.w * frame.h)),
    px = new Uint8ClampedArray(frame.w * frame.h * 4);
  patch.paint(px, frame, warm, flow, 0, 1, 0, patch.RAINBOW, Infinity, 0);
  const column = Array.from({ length: frame.h }, (_, y) =>
    patch.RAINBOW.findIndex(([r, g, b]) => [r, g, b].every((c, i) => c === px[(y * frame.w + pad + 20) * 4 + i])),
  );
  const below = column.slice(pad + 20).filter((band) => band >= 0);
  assert.deepStrictEqual([...new Set(below)], [5, 4, 3, 2, 1, 0]);
  for (const band of [1, 2, 3, 4]) assert.ok(Math.abs(below.filter((b) => b === band).length - 3.5) <= 1, `band ${band}`);
  assert.ok(
    column.slice(0, pad + 10).every((band) => band < 0),
    'none before it',
  );
});

test("Lugia's wind whirls round it, half of it behind and half before it, more of it in a move, and is blown back in flight", () => {
  const frame = patch.starts(frameWith([5, 10, 30, 40], [255, 255, 255]), 40, 60),
    ctx = Object.fromEntries(['save', 'restore', 'translate', 'rotate', 'scale'].map((name) => [name, () => {}])),
    now = { a: { w: 40, h: 60 }, sx: 1, sy: 1, x: 0, y: 0, z: 0 };
  const drawn = (k, vx) =>
    [false, true].map((isFront) => {
      const power = { k, vx, vy: 0, turned: 1 };
      patch.wind(ctx, { b: { tick: 9 } }, now, { power, row: 0, frame }, isFront);
      return ctx.drawn;
    });
  const mean = (list, i) => list.reduce((sum, spot) => sum + spot[i], 0) / list.length;
  const [behind, before] = drawn(1, 0);
  assert.ok(mean(behind, 1) < mean(before, 1), 'farther off is higher up');
  assert.ok(behind.length + before.length > 1.5 * drawn(0.5, 0).flat().length);
  assert.ok(mean(drawn(1, 3).flat(), 0) < mean([...behind, ...before], 0) - 2, 'it flies to the right');
});

test('who has it', () => {
  const birds = ['0144', '0144-0003', '0145', '0145-0003', '0146', '0146-0003', '0146ga'];
  assert.deepStrictEqual(Object.keys(patch.LOOKS).sort(), [
    ...birds,
    '0243',
    '0244',
    '0244-0002',
    '0245',
    '0245-0002',
    '0249',
    '0249-0001',
    '0250',
    '0250-0001',
  ]);
});
