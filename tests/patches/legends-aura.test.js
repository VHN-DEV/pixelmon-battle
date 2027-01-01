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
  `const pbLmNoise = (n) => { const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); }, pbLmLerp = (a, b, u) => a + (b - a) * u, pbLmDistance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y), PB_PK_STOPS = [], PB_PETALS = [['p']], PB_PK_LIGHT = [], PB_WATER = {}, PB_TURBINES = { '0644': {} }, pbTbRelaxed = (f) => !!f.isResting, pbTurbineSheets = () => ({}), pbFloorAt = (b) => b.floor ?? null, pbHeightPx = (metres) => (36 * metres) / 1.7, pbDrawnMetres = () => 4, pbLsDrawStorm = (ctx, storm, height, half) => (ctx.whirls ||= []).push([height, half, storm.alpha]), pbTbPixelBolt = (ctx, f, points) => (ctx.struck ||= []).push(points), pbWaterPixels = () => ({ list: [], add(shade, x, y, w = 1) { this.list.push([x, y, w, shade]); }, draw(ctx) { ctx.drawn = this.list; } });
  ${read('33-fire-blast/prelude.js')}
  ${read('92-legends-aura/prelude.js')}
  ${read('92-legends-aura/drawing.js')}
  ${read('92-legends-aura/looks.js')}
  ${read('92-legends-aura/creation.js')}
  ${read('92-legends-aura/tao.js')}
  ${read('92-legends-aura/kalos.js')}
  ${read('92-legends-aura/alola.js')}
  ${read('92-legends-aura/galar.js')}
  ${read('92-legends-aura/paldea.js')}
  ${read('92-legends-aura/mythical.js')}
  ${read('92-legends-aura/unova.js')}
  ${read('92-legends-aura/rainbow.js')}
  ${read('92-legends-aura/sinnoh.js')}
  ${read('92-legends-aura/eon.js')}
  ${read('92-legends-aura/forces.js')}
  ${read('92-legends-aura/tapu.js')}
  ${read('92-legends-aura/ruin.js')}
  ${read('92-legends-aura/kitakami.js')}
  ${read('92-legends-aura/paradox.js')}
  ${read('92-legends-aura/titans.js')}
  ${read('92-legends-aura/crown.js')}
  ${read('92-legends-aura/lakes.js')}
  return { ripples: pbDrawAuraRipples, lakeLights: pbDrawLakeLights, breath: pbGlastrierBreath, ruin: pbDrawAuraRuin, seal: pbDrawAuraSeal, chain: pbDrawAuraChain, grid: pbDrawAuraGrid, whirlwind: pbDrawAuraWhirlwind, thundercloud: pbDrawAuraThundercloud, GRAIN: PB_LANDORUS_GRAIN, terrain: pbDrawAuraTerrain, magma: pbDrawAuraMagma, crescent: pbDrawAuraCrescent, MOON: PB_CRESCENT.moon, shade: pbDrawAuraShade, prism: pbDrawAuraPrism, SIZES: PB_AURA, LOOKS: PB_AURA_LOOKS, RAINBOW: PB_RAINBOW, rainbowStep: pbRainbowStep, rainbowWay: pbRainbowWay, rainbowSeen: pbRainbowSeen, rainbowTrail: pbDrawRainbowTrail, WIND: PB_AURA_WIND, WATER: PB_AURA_WATER, JET: PB_AURA_JET, whirl: pbDrawAuraWhirl, coil: pbDrawAuraCoil, sheds: pbAuraSheds, powerOf: pbAuraOf, starts: pbAuraStarts, gems: pbAuraGems, plates: pbDrawAuraPlates, platesStep: pbPlatesStep, roundWheel: pbRoundWheel, PLATES: PB_ARCEUS_PLATES, frost: pbDrawAuraFrost, spikes: pbDrawAuraSpikes, strikes: pbDrawAuraStrikes, charged: pbAuraCharged, meadow: pbDrawAuraMeadow, stone: pbDrawAuraStone, crackAt: pbCrackAt, comb: pbDrawAuraComb, cells: pbDrawAuraCells, GREEN: [PB_CELL_GREEN], corona: pbDrawAuraCorona, ECLIPSE: PB_BLACK_SUN, night: pbDrawAuraNight, moon: pbDrawAuraMoon, spectrum: pbDrawAuraSpectrum, mist: pbDrawAuraMist, swords: pbDrawAuraSwords, crest: pbDrawAuraCrest, SHIELD: PB_SHIELD_LIGHT, storm: pbDrawAuraStorm, asDrawn: pbAsDrawn, lances: pbDrawAuraLances, wheel: pbDrawAuraWheel, WHEELS: [PB_COLLISION_WHEEL, PB_DRIFT_WHEEL], pulse: pbDrawAuraPulse, PULSE: PB_PULSE, jets: pbDrawAuraJets, field: pbDrawAuraField, pieces: pbDrawAuraPieces, BUBBLES: PB_MEW_BUBBLES, cracks: pbDrawAuraCracks, curtain: pbDrawAuraCurtain, heart: pbDeoxysHeart, hoops: pbDrawAuraHoops, HOOPS: PB_HOOPA_HOOPS, victory: pbDrawAuraVictory, blade: pbDrawAuraBlade, byShine: pbByShine, warmth: pbAuraWarmth, paint: pbPaintAuraStream, flow: pbAuraFlow, bolts: pbAuraBolts, shades: pbAuraShades };`,
)();

/** A frame of `w` × `h` px, clear but for one block of `colour`. */
function frameWith([x0, y0, wide, high], [r, g, b], w = 40, h = 60) {
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = y0; y < y0 + high; y++) for (let x = x0; x < x0 + wide; x++) px.set([r, g, b, 255], (y * w + x) * 4);
  return px;
}

/** Arceus and its types: 0493-0001 to 0493-0018. */
const ARCEUS = ['0493', ...Array.from({ length: 18 }, (_, i) => `0493-${String(i + 1).padStart(4, '0')}`)];

const EONS = ['0380', '0380-0001', '0381', '0381-0001'];
/** 50%, 10%, Complete, Mega, and the skins of the last two. */
const ZYGARDE = ['0718', '0718-0001', '0718-0002', '0718-0005', '0718-0006', '0718-0007'];

test('every sheet has the pixels the power starts at: normal, shiny and the skins', () => {
  // [dex, its sheets, the least and the most of the body that may be such pixels]
  const baked = (dex) => [`public/baked2/${dex}`, `public/baked2/shiny/${dex}`],
    skin = (dex) => [`public/assets/sprites/${dex}`],
    sheets = [
      ...[['0146', baked('0146'), 0.2, 0.7], ['0146-0003', skin('0146-0003'), 0.2, 0.7], ['0146ga', baked('0146ga'), 0.2, 0.7]], // prettier-ignore
      ...[['0243', baked('0243'), 0.05, 0.5], ['0244', baked('0244'), 0.03, 0.4], ['0244-0002', skin('0244-0002'), 0.03, 0.4]], // prettier-ignore
      ...[['0245', baked('0245'), 0.08, 0.5], ['0245-0002', skin('0245-0002'), 0.08, 0.5]], // prettier-ignore
      ['0249-0001', [...skin('0249-0001'), 'public/baked2/0249-0001s'], 0.3, 0.95],
      ...['0483', '0483-0001', '0484', '0484-0001'].map((dex) => [dex, [...skin(dex), `public/baked2/shiny/${dex}`], 0.04, 0.13]),
      ...['0483-0002', '0483-0003', '0483-0006'].map((dex) => [dex, skin(dex), 0.04, 0.13]),
      ...['0487', '0487-0001', '0487-0002', '0487-0003'].map((dex) => [dex, [...skin(dex), `public/baked2/shiny/${dex}`], 0.025, 0.1]),
      // (one picture of each of Arceus's types: they differ in their colours only)
      ...ARCEUS.map((dex) => [dex, [...skin(dex), `public/baked2/shiny/${dex}`], 0.02, 0.25, /^Idle/]),
      ['0493-0019', skin('0493-0019'), 0.6, 0.8],
      ...[['0646', [...skin('0646'), 'public/baked2/shiny/0646'], 0.2, 0.45], ['0646-0101', skin('0646-0101'), 0.25, 0.45]], // prettier-ignore
      ...['0646-0002', '0646-0006'].map((dex) => [dex, [...skin(dex), `public/baked2/shiny/${dex}`], 0.15, 0.35]),
      ...['0646-0102', '0646-0103'].map((dex) => [dex, skin(dex), 0.05, 0.15]),
      ...['0716', '0716-0001'].map((dex) => [dex, [...skin(dex), `public/baked2/shiny/${dex}`], 0.1, 0.5]),
      ['0717', [...skin('0717'), 'public/baked2/shiny/0717'], 0.09, 0.6],
      ...ZYGARDE.map((dex) => [dex, [...skin(dex), `public/baked2/shiny/${dex}`], 0.04, 0.25]),
      ...['0791', '0792', '0800-0001', '0800-0002'].map((dex) => [dex, [...skin(dex), `public/baked2/shiny/${dex}`], 0.1, 0.45]),
      ...['0888-0001', '0889-0001', '0890'].map((dex) => [dex, [...skin(dex), `public/baked2/shiny/${dex}`], 0.1, 0.3]),
      ['0890-0001', skin('0890-0001'), 0.1, 0.3],
      ...['0898', '0898-0001'].map((dex) => [dex, [...skin(dex), `public/baked2/shiny/${dex}`], 0.15, 0.4]),
      ['0898-0002', [...skin('0898-0002'), 'public/baked2/shiny/0898-0002'], 0.1, 0.35],
      ['1007', skin('1007'), 0.1, 0.25], // (no shiny sheet of it yet)
      ['1008-0001', [...skin('1008-0001'), 'public/baked2/shiny/1008-0001'], 0.01, 0.2],
      ...[['0385', [...skin('0385'), 'public/baked2/shiny/0385'], 0.03, 0.12], ['0385-0001', skin('0385-0001'), 0.03, 0.12], ['0385-0003', skin('0385-0003'), 0.01, 0.25]], // prettier-ignore
      ...[['0494', [...skin('0494'), 'public/baked2/shiny/0494'], 0.15, 0.3], ['0721', baked('0721'), 0.025, 0.06]], // prettier-ignore
      ...[['1024', [...skin('1024'), 'public/baked2/shiny/1024'], 0.1, 0.3], ['1024-0001', skin('1024-0001'), 0.35, 0.45]], // prettier-ignore
      ['1024-0002', [...skin('1024-0002'), 'public/baked2/shiny/1024-0002'], 0.08, 0.3],
      ...[['0485', 0.02, 0.05], ['0485-0001', 0.3, 0.4], ['0488', 0.07, 0.3], ['0491', 0.05, 0.6]].map(([dex, ...share]) => [dex, [...skin(dex), `public/baked2/shiny/${dex}`], ...share]), // prettier-ignore
      ['0485-0002', skin('0485-0002'), 0.02, 0.05],
      ...['0491-0002', '0491-0003', '0491-0004'].map((dex) => [dex, skin(dex), 0.06, 0.65]),
      ...[['0642', [...skin('0642'), 'public/baked2/shiny/0642'], 0.1, 0.25], ['0642-0001', skin('0642-0001'), 0.1, 0.35]], // prettier-ignore
      ...['1017-0002', '1017-0010'].map((dex) => [dex, [...skin(dex), `public/baked2/shiny/${dex}`], 0.14, 0.45]),
      ...[['1017-0006', skin('1017-0006'), 0.3, 0.4], ['1009', baked('1009'), 0.2, 0.35], ['1020', baked('1020'), 0.16, 0.3], ['1021', baked('1021'), 0.04, 0.2]], // prettier-ignore
      // (Iron Leaves asleep, seen from above, shows none of its lights)
      ['1010', [...skin('1010'), 'public/baked2/shiny/1010'], 0.05, 0.2, /^(?!EventSleep|Float|Laying)/],
      ...['1022', '1023'].map((dex) => [dex, [...skin(dex), `public/baked2/shiny/${dex}`], 0.08, 0.25]),
      // (the titans: the dots of their faces, 1 px each)
      ...['0377', '0378', '0379', '0894', '0895'].map((dex) => [dex, [...skin(dex), `public/baked2/shiny/${dex}`], 0.001, 0.03]),
      ...['0377-0001', '0378-0001', '0379-0001'].map((dex) => [dex, skin(dex), 0.001, 0.03]),
      ...[['0896', skin('0896'), 0.2, 0.4], ['0897', [...skin('0897'), 'public/baked2/shiny/0897'], 0.2, 0.45]], // prettier-ignore
      ...['0893', '0893-0001'].map((dex) => [dex, [...skin(dex), `public/baked2/shiny/${dex}`], 0.05, 0.15]),
      // (Latias and Latios: where light breaks in their down, all of them but the outlines)
      ...EONS.map((dex) => [dex, [...skin(dex), `public/baked2/shiny/${dex}`], 0.45, 0.75]),
    ];
  for (const [dex, folders, least, most, which = /./] of sheets) {
    const colours = new Set(
      [...(patch.LOOKS[dex].from || patch.LOOKS[dex].gleams)].map((colour) =>
        colour.split(',').reduce((all, part) => all * 256 + +part, 0),
      ),
    );
    for (const folder of folders) {
      const files = fs
        .readdirSync(path.join(root, folder))
        .filter((name) => /\.png$/.test(name) && !/-(Offsets|Shadow)\.png$/.test(name) && which.test(name));
      assert.ok(files.length > 0, folder);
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

test('one with a turbine rests as it comes out, and wakes with the fight', () => {
  const f = { b: { tick: 0 }, x: 0, y: 0, z: 0, spec: { dex: '0644' }, isResting: true },
    run = (ticks) => {
      for (let i = 0; i < ticks; i++) (f.b.tick++, patch.powerOf(f));
      return f.pbAura.k;
    };
  patch.powerOf(f);
  assert.strictEqual(run(40), 0);
  f.isResting = false;
  assert.strictEqual(run(40), patch.SIZES.rest);
});

test('the power starts at what is lit on the sheet, or at colours where enough of them are together', () => {
  const white = [232, 232, 248],
    px = frameWith([8, 10, 24, 40], white),
    lit = frameWith([8, 10, 24, 5], [255, 0, 0]),
    low = ({ spots }) => Math.max(...spots.map(([, y]) => y));
  assert.ok(low(patch.starts(px, 40, 60)) > 45 && low(patch.starts(px, 40, 60, undefined, 4, lit)) < 15);
  // a wing of white, and a claw of as white
  const body = frameWith([8, 10, 24, 40], [90, 90, 90]);
  for (const [x0, y0, size] of [
    [8, 10, 10],
    [8, 46, 3],
  ])
    // prettier-ignore
    for (let y = y0; y < y0 + size; y++) for (let x = x0; x < x0 + size; x++) body.set([...white, 255], (y * 40 + x) * 4);
  const { from, among } = patch.LOOKS['0646-0002'];
  assert.ok(low(patch.starts(body, 40, 60, from)) > 45, 'the claw too');
  assert.ok(low(patch.starts(body, 40, 60, from, 4, undefined, among)) < 25, 'the wing alone');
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

test("Ho-Oh's rainbow lies along the way it flew: none while it hangs still, red on its upper side whichever way it goes", (t) => {
  const bands = [],
    small = { setTransform() {}, beginPath: () => bands.push([]), lineTo: (x, y) => bands.at(-1).push([x, y]), fill() {}, createRadialGradient: () => ({ addColorStop() {} }) }; // prettier-ignore
  globalThis.document = { createElement: () => ({ getContext: () => small }) };
  t.after(() => delete globalThis.document);
  const flown = (vx) => {
    const f = { x: 0, y: 200, z: 50, bodyH: 100 },
      power = {};
    for (let tick = 0; tick < 100; tick++, f.x += vx) patch.rainbowStep(f, power);
    bands.length = 0;
    patch.rainbowTrail({ save() {}, restore() {}, drawImage() {} }, f, power);
    return { f, power, way: patch.rainbowWay(f, power.path) };
  };
  const still = flown(0);
  assert.strictEqual(patch.rainbowSeen(still.f, still.way), 0);
  assert.strictEqual(bands.length, 0);
  for (const vx of [4, -4]) {
    const { f, power, way } = flown(vx);
    assert.strictEqual(patch.rainbowSeen(f, way), 1);
    assert.ok(way.at(-1).far <= patch.RAINBOW.trail.long * f.bodyH);
    assert.ok(
      way.every(({ x }) => Math.sign(vx) * (f.x - x) > 0),
      'behind it',
    );
    const heights = bands.map((band) => mean(band, 1));
    assert.strictEqual(heights.length, patch.RAINBOW.colours.length);
    assert.ok(heights.every((y, n) => !n || y > heights[n - 1]), 'red, the first, is the highest'); // prettier-ignore
    f.x += 500; // (put somewhere else, as by a blink)
    patch.rainbowStep(f, power);
    assert.strictEqual(power.path.length, 1);
  }
});

const drawingOn = () => Object.fromEntries(['save', 'restore', 'translate', 'rotate', 'scale'].map((name) => [name, () => {}]));
const mean = (list, i) => list.reduce((sum, spot) => sum + spot[i], 0) / list.length;

test("Lugia's wind and Kyogre's water whirl round it, half behind and half before it, more in a move, and are blown back in flight", () => {
  const frame = patch.starts(frameWith([5, 10, 30, 40], [255, 255, 255]), 40, 60),
    ctx = drawingOn(),
    now = { a: { w: 40, h: 60 }, sx: 1, sy: 1, x: 0, y: 0, z: 0 };
  for (const whirl of [patch.WIND, patch.WATER]) {
    const drawn = (k, vx) =>
      [false, true].map((isFront) => {
        const power = { k, vx, vy: 0, turned: 1 };
        patch.whirl(ctx, { b: { tick: 9, frame: 9 } }, now, { power, row: 0, frame }, whirl, isFront);
        return ctx.drawn;
      });
    const [behind, before] = drawn(1, 0);
    assert.ok(mean(behind, 1) < mean(before, 1), 'farther off is higher up');
    assert.ok(behind.length + before.length > 1.3 * drawn(0.5, 0).flat().length);
    assert.ok(mean(drawn(1, 3).flat(), 0) < mean([...behind, ...before], 0) - 2, 'it flies to the right');
    assert.ok([...behind, ...before].every(([, , , shade]) => whirl.shades[shade]));
  }
});

test('the winds round Rayquaza keep to its body, whichever way it bends, and have no gaps', () => {
  assert.match(read('84-rayquaza-flight/flight.js'), /live\.a\.body = curve/, 'its curve is handed over');
  // straight on, then round a half circle
  const body = Array.from({ length: 200 }, (_, s) => {
      const a = Math.max(0, s - 100) / 32;
      return s < 100 ? { x: s, y: 50 } : { x: 100 + 32 * Math.sin(a), y: 82 - 32 * Math.cos(a) };
    }),
    ctx = drawingOn(),
    now = { a: { w: 200, h: 200, body }, sx: 1, sy: 1, x: 0, y: 0, z: 0 },
    drawn = (turned, isFront) => {
      const power = { k: 1, vx: 0, vy: 0, turned };
      patch.coil(ctx, { b: { tick: 9 } }, now, { power, row: 0 }, { ...patch.JET, many: [1, 1] }, isFront);
      return ctx.drawn.filter(([, , , shade]) => shade === 'edge').flatMap(([x, y, w]) => Array.from({ length: w }, (_, i) => [x + i, y]));
    };
  const sides = [0, 0];
  for (const turned of [60, 120, 170, 220]) {
    const [behind, before] = [drawn(turned, false), drawn(turned, true)],
      all = [...behind, ...before];
    ((sides[0] += behind.length), (sides[1] += before.length));
    for (const [x, y] of all) assert.ok(Math.min(...body.map((p) => Math.hypot(p.x - x, p.y - y))) < patch.JET.wide + 4);
    // a single gust is one piece: from any pixel of it every other can be reached
    const left = new Set(all.map(String)),
      reached = [all[0]];
    left.delete(String(all[0]));
    for (const [x, y] of reached)
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) if (left.delete(`${x + dx},${y + dy}`)) reached.push([x + dx, y + dy]);
    assert.strictEqual(left.size, 0, `at ${turned}`);
  }
  assert.ok(sides[0] > 100 && sides[1] > 100, `${sides} px behind and before it`);
});

test('what comes off a giant is as much larger as its pixels are', () => {
  const sizeOff = (scale) => {
    const added = [],
      f = { scale, side: 0, b: { tick: 0, fx: { add: (particle) => added.push(particle) } } },
      now = { a: { w: 10, h: 10 }, sx: 1, sy: 1, x: 0, y: 0, z: 0 };
    patch.sheds(f, now, { power: { k: 1 }, row: 0, frame: { spots: [[5, 5]] } }, 1, () => ({ vy: -1, size: 2 }));
    return [added[0].size, added[0].vy];
  };
  assert.deepStrictEqual(sizeOff(1.2), [2, -1]);
  assert.deepStrictEqual(sizeOff(3.2), [4, -2]);
  assert.deepStrictEqual(sizeOff(0.5), [1, -0.5], 'off a tiny Mew smaller, or it hides behind it');
});

test('the diamond of Dialga and the pearls of Palkia are found on their sheets, from each side as many as one sees', () => {
  // rows: from the front, on round by its right side, back view the fifth
  const DIAMOND = [1, 1, 1, 0, 0, 0, 1, 1],
    PEARLS = [2, 2, 1, 1, 0, 1, 1, 2],
    sheets = {
      ...{ '0483': DIAMOND, '0483-0001': DIAMOND, '0483-0002': DIAMOND, '0483-0003': DIAMOND, '0483-0006': DIAMOND },
      ...{ '0484': [2, 1, 1, 1, 0, 1, 1, 1], '0484-0001': PEARLS },
    };
  for (const [dex, seen] of Object.entries(sheets)) {
    const folder = path.join(root, 'public/assets/sprites', dex),
      [, w, h] = fs
        .readFileSync(path.join(folder, 'AnimData.xml'), 'utf8')
        .match(/<Name>Charge<\/Name>[^]*?<FrameWidth>(\d+)<\/FrameWidth>\s*<FrameHeight>(\d+)/)
        .map(Number),
      shiny = path.join(root, 'public/baked2/shiny', dex, 'Charge.png');
    for (const file of [path.join(folder, 'Charge-Anim.png'), shiny].filter(fs.existsSync)) {
      const { data, width } = readPng(file);
      for (let col = 0; col < width / w; col++) {
        const found = seen.map((_, row) => {
          const px = new Uint8Array(w * h * 4);
          for (let y = 0; y < h; y++) {
            const from = ((row * h + y) * width + col * w) * 4;
            px.set(data.subarray(from, from + w * 4), y * w * 4);
          }
          return patch.gems(px, w, h, patch.LOOKS[dex].gems).length;
        });
        assert.deepStrictEqual(found, seen, `${file}, frame ${col}`);
      }
    }
  }
});

test('all 17 Plates stand in a ring round Arceus: an ellipse from the side, its far half behind the body', () => {
  patch.PLATES.sheet = {}; // (their pictures need a canvas)
  /** Where the Plates are, [behind, before] the body, `out` so far, on the sheet's `row`: [x, y] each. */
  const ringOf = (row, out = 1, turned = 0) => {
    const f = { b: { tick: 9, frame: 9 }, x: 0, y: 0, z: 0, scale: 1, bodyH: 40, action: {}, actionIsMove: true },
      power = { k: 1, isNew: true };
    patch.platesStep(f, { power, row });
    Object.assign(power, { platesOut: out, turned });
    return [false, true].map((isFront) => {
      const at = [],
        ctx = { ...drawingOn(), translate: (x, y) => at.push([x, y]), drawImage: () => at.push('Plate') };
      patch.plates(ctx, f, { power, row }, patch.PLATES, isFront);
      return at.filter((_, i) => at[i + 1] === 'Plate');
    });
  };
  const reach = (spots, i) => Math.max(...spots.map((spot) => spot[i])) - Math.min(...spots.map((spot) => spot[i]));
  for (let row = 0; row < 8; row++)
    for (const turned of [0, 0.1, 2]) {
      const [behind, before] = ringOf(row, 1, turned);
      assert.strictEqual(behind.length + before.length, 17, `row ${row}`);
      assert.ok(behind.length > 5 && before.length > 5, `row ${row}`);
    }
  const [front, side] = [0, 2].map((row) => ringOf(row));
  assert.ok(Math.abs(reach(front.flat(), 0) / reach(front.flat(), 1) - 1) < 0.1, 'round from the front');
  assert.ok(reach(side.flat(), 0) < 0.6 * reach(side.flat(), 1), 'narrow from the side');
  // it looks to the right, a little towards us: the left of the ring is nearer, and so lower than the right
  assert.ok(mean(side[1], 0) < 0 && mean(side[0], 0) > 0 && mean(side[1], 1) > mean(side[0], 1));
  assert.ok(reach(ringOf(0, 0.1).flat(), 1) < 0.35 * reach(front.flat(), 1), 'close round its belly as they leave it');
  assert.deepStrictEqual(ringOf(0, 0), [[], []]);
});

test("the Plates circle the wheel round Arceus's belly, not the middle between its head and its feet", () => {
  const [w, h] = [48, 88],
    { data, width } = readPng(path.join(root, 'public/assets/sprites/0493/Idle-Anim.png')),
    now = { a: { w, h }, i: 0, sx: 2, sy: 2 },
    f = { spec: { dex: '0493' }, x: 100, y: 200, z: 10 };
  // where the wheel is on the first frame of each way it looks, px of the sheet
  for (const [row, [x, y]] of [
    [23.5, 28],
    [21, 28],
    [23, 30],
    [24, 27],
    [23.5, 26],
  ].entries()) {
    const px = new Uint8Array(w * h * 4);
    for (let i = 0; i < h; i++) px.set(data.subarray((row * h + i) * width * 4, ((row * h + i) * width + w) * 4), i * w * 4);
    const frame = { gems: patch.gems(px, w, h, patch.LOOKS['0493'].gems) },
      at = patch.roundWheel(f, now, { power: { isNew: true }, row, frame });
    assert.ok(Math.abs(at.x - (100 + (x - 24) * 2)) <= 3, `row ${row}`);
    assert.ok(Math.abs(at.y - at.z - at.bodyH / 2 - (190 + (y - 66) * 2)) <= 3, `row ${row}`);
  }
});

test('the Plates come out as Arceus is sent out and as it uses a move, and go back in after', () => {
  const f = { b: { tick: 0 } },
    power = { k: 0 },
    after = (ticks) => {
      for (let i = 0; i < ticks; i++, f.b.tick++) patch.platesStep(f, { power: Object.assign(power, { isNew: true }), row: 0 });
      return power.platesOut;
    };
  assert.ok(after(10) > 0.2 && after(40) === 1);
  assert.strictEqual(after(100), 0);
  Object.assign(f, { action: {}, actionIsMove: true });
  assert.strictEqual(after(40), 1);
  f.action = null;
  assert.strictEqual(after(60), 1, 'they stay a while');
  f.fainted = true;
  assert.strictEqual(after(40), 0);
});

test("Zekrom's lightning leaps from all over it when its tail is out of sight, and strikes the ground in a move only", () => {
  const frame = patch.starts(frameWith([5, 10, 30, 40], [40, 40, 40]), 40, 60),
    now = { a: { w: 40, h: 60 }, sx: 3, sy: 3, x: 0, y: 0, z: 30 },
    f = { b: { tick: 0 }, x: 0, y: 0, bodyH: 120 },
    [seen, hidden] = [frame.outline.slice(0, 20), frame.outline.slice(0, 2)];
  assert.strictEqual(patch.charged({ frame: { ...frame, spots: seen } }).frame.spots, seen);
  assert.strictEqual(patch.charged({ frame: { ...frame, spots: hidden } }).frame.spots, frame.outline);
  const struck = (k) => {
    const ctx = { struck: [] };
    for (f.b.tick = 0; f.b.tick < 80; f.b.tick++) patch.strikes(ctx, f, now, { power: { k }, row: 0, frame }, {}, true);
    return ctx.struck;
  };
  assert.strictEqual(struck(patch.SIZES.rest + patch.SIZES.flight).length, 0);
  assert.ok(struck(1).length > 20 && struck(1).every((bolt) => bolt.at(-1).y > 0 && bolt.at(-1).y < 30));
});

test('the ground freezes round Kyurem: more of it in a move, spikes then only, none in the air or on water', () => {
  const ctx = drawingOn(),
    drawn = (draw, k, more = {}) => {
      ctx.drawn = [];
      draw(ctx, { b: { frame: 9, floor: {}, ...more.b }, x: 400, y: 300, z: more.z ?? 0, bodyH: 200 }, { power: { k } }, true);
      return ctx.drawn.reduce((sum, [, , w]) => sum + w, 0);
    };
  assert.ok(drawn(patch.frost, 0.5) > 100 && drawn(patch.frost, 1) > 2 * drawn(patch.frost, 0.5));
  assert.ok(drawn(patch.spikes, 1) > 50 && drawn(patch.spikes, 0.75) === 0);
  for (const draw of [patch.frost, patch.spikes]) assert.ok(!drawn(draw, 1, { z: 40 }) && !drawn(draw, 1, { b: { floor: null } }));
});

/** What `draw` puts down round one that stands at (400, 300): [x, y, how wide, shade] each. */
function groundOf(draw, k, more = {}, ...rest) {
  const ctx = drawingOn(),
    f = { b: { frame: 9, tick: 9, floor: {}, ...more.b }, x: more.x ?? 400, y: 300, z: more.z ?? 0, scale: 3, bodyH: 200 };
  ctx.drawn = [];
  draw(ctx, f, { power: { k, turned: 0 } }, ...rest);
  return ctx.drawn;
}

test('flowers spring up round Xerneas, more in a move, and keep to their places as it walks', () => {
  const flowers = (k, more) =>
    [false, true].flatMap((isFront) => groundOf(patch.meadow, k, more, isFront)).filter(([, , , shade]) => shade === 'heart');
  assert.ok(flowers(0.5).length > 5 && flowers(1).length > 1.5 * flowers(0.5).length);
  const walked = new Set(flowers(1, { x: 430 }).map(([x, y]) => `${x},${y}`));
  assert.ok(flowers(1).filter(([x, y]) => walked.has(`${x},${y}`)).length > 0.6 * flowers(1).length);
  assert.strictEqual(flowers(1, { z: 40 }).length + flowers(1, { b: { floor: null } }).length, 0, 'none in the air, none on water');
});

test('the ground under Yveltal turns to stone also as it flies: plates with cracks between them', () => {
  const cells = (k, more) => groundOf(patch.stone, k, more).reduce((sum, [, , w]) => sum + w, 0),
    cracks = groundOf(patch.stone, 1).filter(([, , , shade]) => shade === 'crack');
  assert.ok(cells(0.5, { z: 60 }) > 100 && cells(1) > 1.5 * cells(0.5) && cells(1, { b: { floor: null } }) === 0);
  const share = cracks.reduce((sum, [, , w]) => sum + w, 0) / cells(1);
  assert.ok(share > 0.05 && share < 0.3, `${share} of it cracks`);
  for (let x = 0; x < 60; x++) assert.ok(patch.crackAt(x, 20) >= 0);
});

test('the land lights up in cells round Zygarde, a few at rest, all of them in a move', () => {
  const lit = (k, more) =>
    [false, true].flatMap((isFront) => groundOf(patch.comb, k, more, patch.GREEN, isFront)).reduce((sum, [, , w]) => sum + w, 0);
  assert.ok(lit(0.5) > 0 && lit(1) > 3 * lit(0.5) && lit(1, { b: { floor: null } }) === 0);
  for (const isFront of [false, true])
    assert.ok(groundOf(patch.cells, 1, {}, patch.GREEN, isFront).length > 20, 'cells float behind it and before it');
});

test('the lights of the antlers of Xerneas are found with their own colours, and only the red of Yveltal gleams', () => {
  const px = frameWith([5, 5, 3, 3], [255, 174, 0]);
  for (const [x, y] of [[20, 8], [21, 8]]) px.set([48, 181, 222, 255], (y * 40 + x) * 4); // prettier-ignore
  const gems = patch.gems(px, 40, 60, patch.LOOKS['0716'].gems);
  assert.deepStrictEqual(gems.map(([, , rgb]) => rgb.join()).sort(), ['255,174,0', '48,181,222']);
  const { from, gleams } = patch.LOOKS['0717'];
  assert.ok(from.has('58,67,76') && !gleams.has('58,67,76') && gleams.has('158,23,23'));
});

test('the sun behind Solgaleo burns higher in a move, its tongues without gaps; the moon behind Lunala waxes to full', () => {
  const wide = (list, shades) => list.filter(([, , , shade]) => shades.includes(shade)).reduce((sum, [, , w]) => sum + Math.max(0, w), 0),
    flames = ['inner', 'outer', 'tips'],
    [low, high] = [0.5, 1].map((k) => groundOf(patch.corona, k, {}, patch.ECLIPSE));
  assert.ok(wide(low, ['rim']) > 50 && wide(high, flames) > 2 * wide(low, flames));
  // each way out of the sun: its disc, its rim, then paler and paler, and nothing twice
  const at = new Map();
  for (const [x, y, w, shade] of high)
    for (let i = 0; i < w; i++) {
      assert.ok(!at.has(`${x + i},${y}`), 'no px is drawn twice');
      at.set(`${x + i},${y}`, shade);
    }
  const out = Array.from({ length: 80 }, (_, x) => at.get(`${x},0`) ?? 'none');
  assert.strictEqual(out[0], 'disc');
  assert.ok(out.includes('rim') && out.includes('inner') && out.at(-1) === 'none');
  const lit = [0.5, 0.75, 1].map((k) => {
    const moon = groundOf(patch.moon, k, {}, {});
    return wide(moon, ['light', 'seas']) / wide(moon, ['light', 'seas', 'dark']);
  });
  assert.ok(lit[0] > 0.1 && lit[0] < 0.4 && lit[1] > lit[0] && lit[1] < 0.9 && lit[2] === 1, `lit: ${lit}`);
});

test('night falls round Lunala with stars, and round Necrozma with none; the light that breaks in Necrozma has seven colours', () => {
  const [lunalas, necrozmas] = [[], [0]].map((stars) => new Set(groundOf(patch.night, 1, {}, ...stars).map(([, , , shade]) => shade)));
  assert.ok(lunalas.has('star') && lunalas.has('night') && necrozmas.has('night') && !necrozmas.has('star'));
  const fans = (k) => {
    const filled = [],
      ctx = {
        ...drawingOn(),
        ...{ createRadialGradient: () => ({ addColorStop() {} }), beginPath() {}, moveTo() {}, lineTo() {} },
        fill: () => filled.push(ctx.fillStyle),
      };
    patch.spectrum(ctx, { b: { frame: 9 }, x: 0, y: 0, z: 0, scale: 1, bodyH: 60 }, { power: { k } }, [-1, 5]);
    return filled;
  };
  assert.strictEqual(new Set(fans(1)).size, 7);
  assert.deepStrictEqual([fans(0.5).length, fans(1).length], [2 * 7, 5 * 7]);
});

test('swords of light rise round Zacian in a move only, half of them behind it; the shield behind Zamazenta shines up then, in one piece', () => {
  const swords = (k, isFront) =>
    groundOf(patch.swords, k, {}, [84, 160, 255], isFront).filter(([, , , shade]) => shade === 'gold').length / 4;
  assert.deepStrictEqual([swords(0.75, false), swords(0.75, true), swords(1, false), swords(1, true)], [0, 0, 3, 3]);
  const [faint, full] = [0.5, 1].map((k) => groundOf(patch.crest, k, {}, patch.SHIELD)),
    px = (list) => list.reduce((sum, [, , w]) => sum + w, 0);
  assert.ok(px(full) > 1.2 * px(faint));
  // each row of it is one run after the other, from edge to edge, and it narrows to a point at its foot
  const rows = Map.groupBy(full, ([, y]) => y);
  for (const [y, runs] of rows) {
    const [from, to] = [Math.min(...runs.map(([x]) => x)), Math.max(...runs.map(([x, , w]) => x + w))];
    assert.strictEqual(px(runs), to - from, `row ${y}`);
  }
  const foot = Math.max(...rows.keys());
  assert.ok(px(rows.get(foot)) < 0.25 * px(rows.get(0)));
});

test('mist lies round the feet of the two wolves, more in a move, as wide round Zacian, whose own height is that of a small Pokémon', () => {
  const [low, high] = [0.5, 1].map((k) => [false, true].flatMap((isFront) => groundOf(patch.mist, k, {}, [230, 240, 250], isFront))),
    px = (list) => list.reduce((sum, [, , w]) => sum + w, 0);
  assert.ok(px(low) > 500 && px(high) > 1.3 * px(low));
  const zacian = { x: 7, bodyH: 32, spec: { dex: '0888' } },
    drawn = patch.asDrawn(zacian);
  assert.deepStrictEqual([drawn.x, Math.round(drawn.bodyH), zacian.bodyH], [7, 64, 32]);
});

test('a storm turns over Eternatus, wider in a move, red light in its black clouds', () => {
  const [low, high] = [0.5, 1].map((k) => groundOf(patch.storm, k)),
    px = (list, shades) => list.filter(([, , , shade]) => !shades || shades.includes(shade)).reduce((sum, [, , w]) => sum + w, 0);
  assert.ok(px(high) > 1.3 * px(low));
  // the card of the 2.5D view is as wide as it says it is
  const power = { k: 1, turned: 0 },
    ctx = drawingOn();
  patch.storm(ctx, { b: { frame: 9 }, x: 0, y: 0, z: 0, scale: 3, bodyH: 200 }, { power }, { wide: 1.9, cell: 2 });
  const widest = Math.max(...ctx.drawn.map(([x, , w]) => Math.max(-x, x + w))) * 3;
  assert.ok(widest <= power.reach + 6 && widest > 0.8 * power.reach, `${widest} of ${power.reach} px`);
  const red = px(high, ['glow', 'ember']) / px(high);
  assert.ok(red > 0.05 && red < 0.4, `${red} of it red`);
});

test('fields bloom under Calyrex also as it floats; five lances of ice stand behind its Ice Rider in a move only', () => {
  const flowers = (how) => groundOf(patch.meadow, 1, { z: 40 }, true, how).filter(([, , , shade]) => shade === 'heart').length;
  assert.ok(flowers({ highest: Infinity }) > 5 && flowers() === 0);
  assert.strictEqual(groundOf(patch.lances, 0.75).length, 0);
  // their points, by the way they point
  const lances = groundOf(patch.lances, 1).map(([x, y]) => ({ far: Math.hypot(x, y), turn: Math.atan2(y, x) })),
    farthest = Math.max(...lances.map(({ far }) => far)),
    turns = lances.filter(({ far }) => far > 0.75 * farthest).map(({ turn }) => turn).sort((a, b) => a - b); // prettier-ignore
  assert.strictEqual(turns.filter((turn, i) => i === 0 || turn - turns[i - 1] > 0.15).length, 5);
  assert.ok(
    turns.every((turn) => turn < 0),
    'all of them upwards',
  );
});

test('the wheels of Koraidon and Miraidon turn behind them in a move only, open in the middle, whole at any turn', () => {
  for (const wheel of patch.WHEELS) {
    assert.strictEqual(groundOf(patch.wheel, 0.75, {}, wheel).length, 0);
    const pictures = [0, 9, 50, 400].map((frame) => groundOf(patch.wheel, 1, { b: { frame } }, wheel));
    for (const px of pictures) {
      const r = Math.max(...px.map(([x, , w]) => x + w));
      assert.ok(px.every(([, , , shade]) => wheel.shades[shade]));
      assert.ok(!px.some(([x, y, w]) => Math.abs(y) < 0.3 * r && x < 0.3 * r && x + w > -0.3 * r), 'open in the middle');
      // so much of the ring is lit, and as much of it at every turn
      const share = px.reduce((sum, [, , w]) => sum + w, 0) / (Math.PI * r * r * (1 - 0.52 ** 2));
      assert.ok(share > 0.6 && share < 1.1, `${share} of it lit`);
      assert.ok(px.filter(([, , , shade]) => shade === 'white').length > 20);
    }
    assert.notDeepStrictEqual(pictures[0], pictures[1], 'it spins');
  }
});

test("Koraidon's pulse runs out over the ground twice, then rests; none of it is seen in the air", () => {
  const wide = (frame, more) => {
    const px = groundOf(patch.pulse, 0.5, { ...more, b: { frame } });
    return px.length && Math.max(...px.map(([x, , w]) => x + w)) - Math.min(...px.map(([x]) => x));
  };
  assert.ok(wide(4) > 0 && wide(12) > 1.5 * wide(4) && wide(36) > 1.5 * wide(12));
  assert.ok(wide(patch.PULSE.SECOND + patch.PULSE.RUNS - 4) > wide(36), 'the second one');
  assert.strictEqual(wide(patch.PULSE.SECOND + patch.PULSE.RUNS + 1), 0);
  assert.strictEqual(wide(12, { z: 40 }), 0);
});

test("Miraidon's jets are behind it as it runs, longer the faster, none as it stands; lightning runs over the ground in a move only", () => {
  const jets = (vx) => {
    const ctx = { ...drawingOn(), drawn: [] };
    patch.jets(ctx, { b: { frame: 9 }, x: 0, y: 0, z: 0, scale: 3, bodyH: 200 }, { power: { k: 0.75, vx, vy: 0 } });
    return ctx.drawn.map(([x]) => x);
  };
  assert.strictEqual(jets(0).length, 0);
  assert.ok(Math.max(...jets(1)) < 0 && Math.min(...jets(3)) < 1.3 * Math.min(...jets(1)) && Math.min(...jets(-3)) > 0);
  const struck = (k, floor = {}) => {
    const ctx = { struck: [] },
      f = { b: { tick: 0, floor }, x: 0, y: 0, bodyH: 200 };
    for (; f.b.tick < 60; f.b.tick += 3)
      for (const isFront of [false, true]) patch.field(ctx, f, { power: { k } }, [255, 214, 60], isFront);
    return ctx.struck.length;
  };
  assert.deepStrictEqual([struck(0.75), struck(1, null)], [0, 0]);
  assert.ok(struck(1) > 20);
});

test('what circles Mew keeps to one side of it at a time, more of it in a move', () => {
  const seen = (k) => [false, true].map((isFront) => groundOf(patch.pieces, k, {}, patch.BUBBLES, isFront).length);
  const [rest, move] = [seen(0.5), seen(1)];
  assert.ok(rest[0] + rest[1] > 0 && move[0] > 0 && move[1] > 0);
  assert.ok(move[0] + move[1] > rest[0] + rest[1]);
});

test('the ground splits under Regigigas and Terrakion, further out in a move, none of it in the air or on water', () => {
  const wide = (k, more) => {
    const px = groundOf(patch.cracks, k, more, [255, 200, 60], 1);
    return px.length && Math.max(...px.map(([x, , w]) => x + w)) - Math.min(...px.map(([x]) => x));
  };
  assert.ok(wide(0.5) > 0 && wide(1) > 1.2 * wide(0.5));
  assert.deepStrictEqual([wide(1, { z: 40 }), wide(1, { b: { floor: null } })], [0, 0]);
});

test("the aurora behind Deoxys is green at its hem, red at the top, and dies away at both ends; one crystal shines, its chest's", () => {
  const px = groundOf(patch.curtain, 1),
    rows = (part) => px.filter(([, , , shade]) => shade.startsWith(part)).map(([, y]) => y),
    middle = (part) => rows(part).reduce((sum, y) => sum + y, 0) / rows(part).length,
    r = Math.max(...px.map(([x]) => Math.abs(x))),
    brightest = (list) => Math.max(...list.map(([, , , shade]) => +shade.at(-1)));
  assert.ok(middle('hem') > middle('silk') && middle('silk') > middle('tip'));
  assert.ok(brightest(px.filter(([x]) => Math.abs(x) > 0.95 * r)) < brightest(px));
  // (as on a frame of the shiny sheet: its face, its chest, the shade on its arm)
  const gems = [[20, 10, []], [18, 18, []], [25, 21, []]], // prettier-ignore
    heart = patch.heart({ frame: { w: 32 + 2 * patch.SIZES.pad, gems } }).frame.gems;
  assert.deepStrictEqual(heart.map(([x, y]) => [x, y]), [[18, 18]]); // prettier-ignore
});

test("Hoopa's rings are empty at rest and open on somewhere else in a move only", () => {
  const shades = (k) => {
    const px = [false, true].flatMap((isFront) => groundOf(patch.hoops, k, {}, patch.HOOPS, isFront));
    return new Set(px.map(([, , , shade]) => shade));
  };
  assert.deepStrictEqual([...shades(0.5)].sort(), ['dark', 'gold', 'light']);
  assert.ok(shades(1).has('void') && shades(1).has('star'));
});

test('a V of fire stands over Victini in a move only: two arms, further apart the higher', () => {
  assert.strictEqual(groundOf(patch.victory, 0.75).length, 0);
  const px = groundOf(patch.victory, 1),
    top = Math.min(...px.map(([, y]) => y)),
    /** How wide the gap in the middle of the row that far up it is. */
    gapAt = (share) => {
      const row = px.filter(([, y]) => y === Math.round(top * share)).flatMap(([x, , w]) => Array.from({ length: w }, (_, i) => x + i));
      return Math.min(...row.filter((x) => x >= 0)) - Math.max(...row.filter((x) => x < 0));
    };
  assert.ok(gapAt(0.75) > 1.3 * gapAt(0.5) && gapAt(0.5) > 5 && gapAt(0.05) <= 1);
});

test('the blade of a Sword of Justice grows out of its brow in a move only, forwards and up; that of Virizion bends back', () => {
  const frame = patch.starts(frameWith([5, 20, 30, 30], [40, 90, 90]), 40, 60),
    now = { a: { w: 40, h: 60 }, sx: 1, sy: 1, x: 0, y: 0, z: 0 },
    drawn = (k, ang, curve) => {
      const ctx = { ...drawingOn(), drawn: [] };
      patch.blade(
        ctx,
        { b: { frame: 0 }, scale: 1, bodyH: 40, ang },
        now,
        { power: { k }, row: 0, frame: { ...frame } },
        { rgb: [], curve },
      );
      return ctx.drawn;
    },
    tip = (px) => px.reduce((best, spot) => (spot[1] < best[1] ? spot : best));
  assert.strictEqual(drawn(0.75, 0).length, 0);
  const [right, left, bent] = [drawn(1, 0), drawn(1, Math.PI), drawn(1, 0, 0.9)].map(tip);
  assert.ok(right[1] < -35 && left[1] < -35);
  assert.ok(right[0] > 10 && left[0] < -10 && bent[0] < right[0] - 5);
});

test('the ground melts under Heatran, a pool of magma in a move; none of it in the air or on water', () => {
  const cells = (k, more) => groundOf(patch.magma, k, more, 3),
    wide = (list) => list.reduce((sum, [, , w]) => sum + w, 0),
    hot = (list) => wide(list.filter(([, , , shade]) => shade === 'gold' || shade === 'white')) / wide(list);
  assert.ok(wide(cells(0.5)) > 100 && wide(cells(1)) > 1.5 * wide(cells(0.5)) && hot(cells(1)) > 1.5 * hot(cells(0.5)));
  assert.strictEqual(wide(cells(1, { z: 40 })) + wide(cells(1, { b: { floor: null } })), 0);
});

test('the moon behind Cresselia is a crescent also in a move, open to the upper right', () => {
  for (const k of [0.5, 1]) {
    const px = groundOf(patch.crescent, k, {}, patch.MOON),
      reach = (way) => Math.max(...px.map(([x, y, w]) => Math.max(way(x, y), way(x + w - 1, y))));
    assert.ok(
      px.every(([x, y, w]) => x > 0 || x + w < 0 || Math.abs(y) > 5),
      'nothing where it floats',
    );
    assert.ok(reach((x, y) => -x + y) > 1.2 * reach((x, y) => x - y));
  }
});

test('the shadow of Darkrai lies under it also as it floats, far round it in a move, its rim never cut off straight', () => {
  const cells = (k, more) => groundOf(patch.shade, k, more, 2),
    wide = (list) => list.reduce((sum, [, , w]) => sum + w, 0);
  assert.ok(wide(cells(0.5, { z: 40 })) > 50 && wide(cells(1)) > 2.5 * wide(cells(0.5)) && !cells(1, { b: { floor: null } }).length);
  const rows = cells(1).reduce((all, [, y, w]) => all.set(y, (all.get(y) || 0) + w), new Map()),
    last = [Math.min(...rows.keys()), Math.max(...rows.keys())].map((y) => rows.get(y));
  assert.ok(Math.max(...last) < 0.4 * Math.max(...rows.values()), `${last} of ${Math.max(...rows.values())}`);
});

test('a whirlwind stands under Tornadus from the ground to its cloud, round all of it in a move, none of it where there is no ground', () => {
  const whirlOf = (k, more = {}) => {
    const ctx = { ...drawingOn(), whirls: [] },
      f = { b: { frame: 9, floor: {}, ...more.b }, x: 400, y: 300, z: more.z ?? 60, scale: 2, bodyH: 40 };
    patch.whirlwind(ctx, f, { power: { k } }, {}, false);
    return ctx.whirls[0];
  };
  const [[low, slim, faint], [high, wide, strong]] = [whirlOf(0.5), whirlOf(1)];
  assert.ok(low * 2 > 60 && low * 2 < 80 && high * 2 > 90 && wide > slim && strong > faint, `${low} ${high}`);
  assert.ok(whirlOf(0.5, { z: 0 })[0] < 10 && !whirlOf(1, { b: { floor: null } }));
});

test('a thundercloud hangs over Thundurus in a move only; grain with ears grows under Landorus, and no flowers', () => {
  const cloud = groundOf(patch.thundercloud, 1, {}, [186, 176, 250], 0.9);
  assert.ok(cloud.length && !groundOf(patch.thundercloud, 0.5, {}, [186, 176, 250], 0.9).length);
  assert.ok(Math.max(...cloud.map(([, y]) => y)) < -(200 / 3) * 0.5, 'above its head');
  const grain = groundOf(patch.meadow, 1, { z: 40 }, true, patch.GRAIN).map(([, , , shade]) => shade);
  assert.ok(grain.includes('ear') && grain.includes('husk') && !grain.includes('heart'));
});

test('the terrain of a Tapu lies under it also as it floats, further round it in a move, none of it where there is no ground', () => {
  const cells = (k, more) =>
    groundOf((ctx, f, shown) => patch.terrain(ctx, f, shown, [[0, 0, 0], [0, 0, 0], [0, 0, 0]]), k, more).reduce((sum, [, , w]) => sum + w, 0); // prettier-ignore
  assert.ok(cells(0.5, { z: 8 }) > 300 && cells(1) > 2 * cells(0.5) && !cells(1, { b: { floor: null } }));
});

const widthOf = (cells) => cells.reduce((sum, [, , w]) => sum + w, 0);
test('black tongues lick up round a Treasure of Ruin, higher in a move, on the rim of a seal that is there in a move only', () => {
  const tongues = (k, more) => [false, true].map((isFront) => groundOf(patch.ruin, k, more, 1, isFront)),
    [rest, move] = [tongues(0.5).flat(), tongues(1)];
  assert.ok(rest.length && move[0].length && move[1].length && widthOf(move.flat()) > 4 * widthOf(rest));
  const seal = (k, more) => groundOf(patch.seal, k, more, 1),
    // (the seal is drawn in cells of 2 px, the tongues in pixels of the sheet, from its feet)
    rim = Math.max(...seal(1).map(([x]) => Math.abs(x * 2 - 400))),
    feet = Math.max(...move.flat().map(([x]) => Math.abs(x) * 3));
  assert.ok(Math.abs(rim - feet) < 40, `${rim} ${feet}`);
  assert.ok(seal(1).length > 50 && !seal(0.5).length && !seal(1, { b: { floor: null } }).length);
});

test('a few links of its chain are round Pecharunt at rest, two whole rings of them in a move, half of them behind it', () => {
  const links = (k) => [false, true].map((isFront) => groundOf(patch.chain, k, {}, isFront).length),
    [rest, move] = [links(0.5), links(1)];
  assert.ok(rest[0] + rest[1] > 0 && move[0] + move[1] > 3 * (rest[0] + rest[1]));
  assert.ok(Math.abs(move[0] - move[1]) < 0.2 * move[0], `${move}`);
});

test('a ring of the grid under an Iron one runs out at rest, all of it is lit in a move; none in the air or on water', () => {
  const grid = (k, more) => groundOf(patch.grid, k, more, [[255, 0, 0], [255, 200, 200]]), // prettier-ignore
    shades = (k) => new Set(grid(k).map(([, , , shade]) => shade));
  assert.ok(grid(0.5).length && !shades(0.5).has('faint') && shades(1).has('faint') && widthOf(grid(1)) > 2 * widthOf(grid(0.5)));
  assert.strictEqual(grid(1, { z: 40 }).length + grid(1, { b: { floor: null } }).length, 0);
});

test('the face of a titan is found on its sheets, seven dots or so, and the gems of the spirits of the lakes', () => {
  const front = (folder) => {
    const [file, xml] = [`Idle${fs.existsSync(path.join(root, folder, 'Idle.png')) ? '' : '-Anim'}.png`, 'AnimData.xml'],
      dex = folder.split('/').at(-1),
      text = fs.readFileSync(path.join(root, 'public/assets/sprites', dex, xml), 'utf8'),
      [, w, h] = text.match(/<Name>Idle<\/Name>[^]*?<FrameWidth>(\d+)<\/FrameWidth>\s*<FrameHeight>(\d+)/).map(Number),
      { data, width } = readPng(path.join(root, folder, file)),
      px = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) px.set(data.subarray(y * width * 4, (y * width + w) * 4), y * w * 4);
    return { px, w, h, look: patch.LOOKS[dex] };
  };
  for (const dex of ['0377', '0378', '0379', '0894', '0895', '0480', '0481', '0482'])
    for (const folder of [`public/assets/sprites/${dex}`, `public/baked2/shiny/${dex}`]) {
      const { px, w, h, look } = front(folder),
        found = look.gems ? patch.gems(px, w, h, look.gems).length : patch.starts(px, w, h, look.gleams).heat.filter((warm) => warm === 1).length; // prettier-ignore
      assert.ok(look.gems ? found >= 1 && found <= 5 : found >= 5 && found <= 24, `${folder}: ${found}`);
    }
});

test('rings run out under a spirit of a lake, not where there is no ground; the lights of all three circle it in a move only', () => {
  const drawn = (draw, k, more, ...rest) => {
    const at = [],
      names = ['beginPath', 'stroke', 'fill', 'lineTo', 'closePath'],
      ctx = { ...drawingOn(), ...Object.fromEntries(names.map((name) => [name, () => {}])), arc: (...circle) => at.push(circle) };
    draw(
      ctx,
      { b: { tick: 9, frame: 9, floor: {} }, x: 100, y: 100, z: 4, bodyH: 9, scale: 0.36, ...more },
      { power: { k, turned: 1 } },
      ...rest,
    );
    return at;
  };
  const widest = (k) => Math.max(...drawn(patch.ripples, k, {}, [255, 0, 0]).map(([, , r]) => r));
  assert.ok(widest(0.5) > 9 && widest(1) > 2 * widest(0.5));
  assert.strictEqual(drawn(patch.ripples, 1, { b: { frame: 9, floor: null } }, [255, 0, 0]).length, 0);
  const lights = (k) => [false, true].flatMap((isFront) => drawn(patch.lakeLights, k, {}, () => {}, isFront));
  assert.strictEqual(lights(0.5).length, 0);
  assert.strictEqual(lights(1).length, 3 * 2, 'each has a white heart');
  for (const [x, y] of lights(1)) assert.ok(Math.hypot(x - 100, y - 91.5) < 24);
});

test('Glastrier blows its cold breath out ahead of its muzzle, whichever way it looks, now and then', () => {
  const frame = patch.starts(frameWith([5, 10, 30, 40], [255, 255, 255]), 40, 60);
  for (const [ang, side] of [
    [0, 1],
    [Math.PI, -1],
  ]) {
    // prettier-ignore
    const puffs = [];
    let ticks = 0;
    for (let tick = 0; tick < 220; tick++) {
      const before = puffs.length;
      patch.breath({ ang, b: { tick, fx: { add: (puff) => puffs.push(puff) } } }, { a: { w: 40, h: 60 }, sx: 1, sy: 1, x: 0, y: 0, z: 0 }, { row: side, frame: { ...frame }, power: { k: 0.5 } }); // prettier-ignore
      if (puffs.length > before) ticks++;
    }
    assert.ok(ticks > 4 && ticks < 30, `${ticks}`);
    for (const { x, vx } of puffs) assert.ok(x * side > 10 && vx * side > 0, `${x} ${vx}`);
  }
});

test('a shiny one has the look of its own colours', () => {
  const lookOf = (name) => ({ behind: () => name, before: () => name, sheds: () => name }),
    look = patch.byShine(lookOf('own'), lookOf('shiny')),
    shiny = { rkShiny: true };
  assert.deepStrictEqual([look.behind({}, {}), look.before({}, {}), look.sheds({})], ['own', 'own', 'own']);
  assert.deepStrictEqual([look.behind({}, shiny), look.before({}, shiny), look.sheds(shiny)], ['shiny', 'shiny', 'shiny']);
});

test('who has it', () => {
  const birds = ['0144', '0144-0003', '0145', '0145-0003', '0146', '0146-0003', '0146ga'];
  assert.deepStrictEqual(
    Object.keys(patch.LOOKS).sort(),
    [
      ...birds,
      ...['0150', '0150-0001', '0150-0002', '0150-0003', '0150-0004', '0150-0006', '0150-0007', '0150-0008', '0151', '0151-0001'],
      '0243',
      '0244',
      '0244-0002',
      '0245',
      '0245-0002',
      '0249',
      '0249-0001',
      '0250',
      '0250-0001',
      '0251',
      ...EONS,
      '0382',
      '0382-0001',
      '0382-0002',
      '0382p',
      '0383',
      '0383-0001',
      '0383p',
      '0384',
      '0384-0001',
      '0384-0002',
      '0384m',
      ...['0385', '0385-0001', '0385-0003', '0386', '0386-0001', '0386-0002', '0386-0003'],
      ...['0386-0004', '0386-0005', '0386-0006', '0386-0007'],
      ...['0483', '0483-0001', '0483-0002', '0483-0003', '0483-0006', '0484', '0484-0001'],
      ...['0485', '0485-0001', '0485-0002', '0486', '0487', '0487-0001', '0487-0002', '0487-0003', '0487o'],
      ...['0488', '0491', '0491-0002', '0491-0003', '0491-0004'],
      ...ARCEUS,
      '0493-0019',
      ...['0494', '0638', '0639', '0640', '0641', '0641-0001', '0642', '0642-0001'],
      ...['0643', '0643-0001', '0644', '0645', '0645-0001', '0646', '0646-0001', '0646-0002', '0646-0006', '0646-0007'],
      ...['0646-0101', '0646-0102', '0646-0103', '0647', '0647-0001', '0648', '0648-0001'],
      ...['0716', '0716-0001', '0717', ...ZYGARDE, '0719', '0719-0001', '0720', '0720-0001', '0721'],
      ...[
        '0785',
        '0786',
        '0787',
        '0788',
        '0791',
        '0792',
        '0800',
        '0800-0001',
        '0800-0002',
        '0800-0003',
        '0801',
        '0801-0001',
        '0801-0002',
        '0801-0003',
        '0801ms',
        '0801s',
      ],
      ...['0888', '0888-0001', '0889', '0889-0001', '0890', '0890-0001'],
      ...['0898', '0898-0001', '0898-0002', '0905', '0905-0001', '1007', '1008-0001', '1024', '1024-0001', '1024-0002'],
      ...['1001', '1002', '1003', '1003-0001', '1004', '1009', '1010', '1020', '1021', '1022', '1023', '1025', '1017'],
      ...['0377', '0377-0001', '0378', '0378-0001', '0379', '0379-0001', '0480', '0481', '0482'],
      ...['0892', '0892-0001', '0893', '0893-0001', '0894', '0895', '0896', '0897'],
      ...Array.from({ length: 11 }, (_, i) => `1017-${String(i + 1).padStart(4, '0')}`), // every mask, as it is worn and in its Terastal form
    ].sort(),
  );
});
