// The sheets, shiny colours, portraits and card pictures of Browt and Pombon, the Grass and Fire first partners of Pokémon Winds and Waves (2027),
// and the shiny portraits of Gecqua, the Water one (its sheets: gecqua.js; its card: gecqua-art.js). What they are made of (docs/ghi-cong.md credits it):
//   Browt    TobalCR's walking sheet, four ways (docs/pmd-tai-ve). Drawn here in its colours: the four ways between, both feet on the ground,
//            closed eyes
//   Pombon   SpriteCollab's Idle and Rotate, all eight ways (it keeps the three under number 0000: 0000/0013 to 0015), which stay as they
//            are. Drawn here: its feet lifted as it walks, closed eyes
//   portraits: Emmuffin's, of SpriteCollab, in public/assets/portraits as they are; cards: BluebirdDxD's moving sprites (docs/pmd-tai-ve)
// The animations nobody drew posing.js makes out of these drawings. No official shiny is known: Browt's here is the colour of cream with leaves
// as in autumn, Pombon's of cream with a blue flame.
//
// Run from the repository root: node tools/sprites/winds-waves.js   (it writes all of it again each time)
const fs = require('node:fs');
const path = require('node:path');
const { readPng, writePng } = require('./png');
const { writeGif } = require('./gif');
const { ROWS, bakeSheet, markerGrid, addToAnimData, writeJsonEntry } = require('./sheets');
const { PUBLIC, makeAnimations } = require('./posing');
const { standing, shadowOf, tallOf } = require('./idle-only');
const { commonShadow } = require('./showdown');

const SOURCES = path.join(__dirname, '..', '..', 'docs', 'pmd-tai-ve');
const BROWT = '1026', POMBON = '1029', GECQUA = '1032'; // prettier-ignore

/* ------------------------------------------------------------------------------------------------ shiny colours */

/** Colours of one kind (hue, degrees; at least so strong and so bright, 0 to 1) turn to one of `to`, from dark to light, as light as they are. */
const SHINY = {
  [BROWT]: [
    { hues: [38, 66], strong: 0.25, bright: 0, to: [[70, 50, 54], [128, 96, 92], [176, 140, 126], [222, 190, 172], [255, 252, 240]] }, // its down
    { hues: [66, 130], strong: 0.3, bright: 0, to: [[96, 28, 24], [176, 56, 30], [232, 106, 42], [250, 172, 84], [255, 214, 140]] }, // its leaves
  ],
  [POMBON]: [
    { hues: [16, 62], strong: 0.25, bright: 0, to: [[48, 36, 54], [104, 82, 100], [176, 152, 162], [240, 226, 214], [255, 250, 240]] }, // its fur
    { hues: [350, 376], strong: 0.625, bright: 0, to: [[20, 40, 120], [32, 84, 196], [62, 140, 240], [130, 206, 255], [220, 246, 255]] }, // its flame and its eyes, not its mouth
  ],
}; // prettier-ignore
/** The colours behind the portraits: they stay. */
const BACKDROPS = new Set(['132,208,213', '193,234,179', '255,253,172', '119,199,215', '178,221,201', '90,161,130', '239,255,200']);
/** How light a colour looks, 0 to 1. */
const lightness = ([r, g, b]) => (0.3 * r + 0.59 * g + 0.11 * b) / 255;

function shinyColour(dex, rgb) {
  const most = Math.max(...rgb), span = most - Math.min(...rgb), [r, g, b] = rgb; // prettier-ignore
  if (!span || BACKDROPS.has(rgb.join())) return rgb;
  const sixth = most === r ? (g - b) / span + (g < b ? 6 : 0) : most === g ? (b - r) / span + 2 : (r - g) / span + 4,
    hue = sixth * 60;
  const kind = SHINY[dex].find(
    ({ hues: [from, to], strong, bright }) =>
      span / most >= strong && most / 255 >= bright && ((hue >= from && hue < to) || (hue + 360 >= from && hue + 360 < to)),
  );
  if (!kind) return rgb;
  const at = lightness(rgb) * (kind.to.length - 1), i = Math.min(kind.to.length - 2, Math.floor(at)); // prettier-ignore
  return kind.to[i].map((from, c) => Math.round(from + (kind.to[i + 1][c] - from) * (at - i)));
}

/** A picture's pixels (RGBA) in the shiny colours. */
function inShiny(dex, data) {
  const out = Uint8Array.from(data);
  for (let o = 0; o < out.length; o += 4) if (out[o + 3]) out.set(shinyColour(dex, [...out.subarray(o, o + 3)]), o);
  return out;
}

/* ------------------------------------------------------------------------------------------------ drawings, as rows of letters */

const mirrored = (grid) => grid.map((line) => [...line].reverse().join(''));
const rowsOf = (text) => text.trim().split('\n').map((line) => line.trim()); // prettier-ignore

/** As posing.js takes a drawing; marks: center, head, lh, rh as [x, y]. */
function stillOf(dex, grid, colours, ground, marks) {
  const w = grid[0].length, h = grid.length, normal = new Uint8Array(w * h * 4); // prettier-ignore
  grid.forEach((line, y) => [...line].forEach((letter, x) => letter !== '.' && normal.set([...colours[letter], 255], (y * w + x) * 4)));
  const spots = Object.fromEntries(Object.entries(marks).map(([key, spot]) => [key, { x: spot[0], y: spot[1] }]));
  return { w, h, looks: { normal, shiny: inShiny(dex, normal) }, ground, marks: spots };
}

/** The ways a Pokémon goes, down and on to its right: the last three are the mirrored ones on its other side. */
const allWays = (five, mirror) => [...five, ...[3, 2, 1].map((way) => mirror(five[way]))];

/** What every one of them does with its eyes shut or on its feet: drawings 1 (shut), 2 and 4 (a step), 3 and 5 (between steps). */
const FEW = {
  Walk: { durations: [4, 4, 4, 4], poses: [{ still: 2 }, { still: 3, up: 1 }, { still: 4 }, { still: 5, up: 1 }] },
  Hurt: { durations: [2, 8], poses: [{ still: 1, lean: -9, ahead: -1 }, { still: 1, lean: -14, ahead: -1, sink: 1 }] },
  Sleep: { durations: [30, 35], rows: 1, poses: [{ still: 1, stretch: 0.8 }, { still: 1, stretch: 0.76 }] },
}; // prettier-ignore

/**
 * Writes all animations of a Pokémon.
 * @param {{ stand, shut, stepA, betweenA, stepB, betweenB }[]} ways  its drawings (posing.js: Still), each of the eight ways
 * @param {{ size: number, shadow: object[] }} body
 * @param {Record<string, object>} drawn  the table of the animations somebody drew, which stay
 */
function animate(dex, ways, body, drawn = {}) {
  const lone = ways.map(({ stand }) => [stand]),
    few = ways.map(({ stand, shut, stepA, betweenA, stepB, betweenB }) => [stand, shut, stepA, betweenA, stepB, betweenB]);
  const anims = {
    ...drawn,
    ...makeAnimations(dex, lone, { ...body, skip: [...Object.keys(drawn), ...Object.keys(FEW)] }),
    ...makeAnimations(dex, few, { ...body, animations: FEW }),
  };
  const file = path.join(PUBLIC, 'assets/sprites', dex, 'AnimData.xml');
  if (!fs.existsSync(file))
    fs.writeFileSync(file, '<?xml version="1.0" ?>\n<AnimData>\n\t<ShadowSize>1</ShadowSize>\n\t<Anims>\n\t</Anims>\n</AnimData>\n');
  for (const [name, anim] of Object.entries(anims)) if (!drawn[name]) addToAnimData(file, name, anim);
  writeJsonEntry(path.join(PUBLIC, 'adventure/anims.json'), dex, { shadowSize: 1, anims });
  console.log(`${dex}: ${body.size} px tall, ${Object.keys(anims).join(', ')}`);
}

/* ------------------------------------------------------------------------------------------------ Browt */

const BROWT_COLOURS = {
  '#': [16, 16, 16], a: [244, 205, 97], b: [255, 255, 137], c: [76, 132, 42], d: [121, 188, 42], e: [177, 210, 89], f: [255, 255, 255],
  g: [49, 49, 41], h: [213, 160, 121], i: [88, 104, 120], j: [48, 56, 64],
}; // prettier-ignore
const TALL = 21, WIDE = 16, LEGS = 15; // a drawing's size; its rows from LEGS on are its tail and legs
const BROWT_GROUND = { x: 7, y: 18 };

/** Its way down to the right and up to the right, but for its legs. */
const BROWT_DOWN_RIGHT = rowsOf(`
  .......##.......
  ......#a##......
  ......#aa#......
  ......##a#......
  ....##bbbb##....
  ...#bbbbbbbb#...
  ..#bbccbbbbbc#..
  ..#bbdeccbbcce#.
  .#bbbeeecbbcee#.
  .#abaccddbbddc#.
  .#aaafggfccfgf#.
  .#aaafgfgddfgf#.
  ..#aaafgddddgf#.
  ##bbaaaachhca###
  #babbbbbbccbbab#`);
const BROWT_UP_RIGHT = rowsOf(`
  .......##.......
  ......#a##......
  ......#aa#......
  ......##a#......
  ....##bbbb##....
  ...#abbbbbba#...
  ..#bbbbbbbbbc#..
  ..#bbbbbbbbbcd#.
  .#bbbbbbbbbbced#
  .#abbbbbbbbbaf#.
  .#aaabbbbbbaag#.
  .#aaaaaaaaaaad#.
  ..#aaaaaaaaaad#.
  ##bbaaaaaaaab###
  #babbbbbbbbbbab#`);
/** Both feet on the ground: from the front or the back, and from the side. */
const BROWT_FEET = rowsOf(`
  .##bbbaaaabbb##.
  ..#iiaaiiaaii#..
  ...##iiiiii##...
  ....#jj##jj#....
  ...#iji##iji#...
  ....#.#..#.#....`);
const BROWT_FEET_SIDE = rowsOf(`
  .#bbbaa##abbbb#.
  ..#iaaiiiaaii#..
  ..#ijjiiiii##...
  ...##jj#jj##....
  ....#iji#iji#...
  .....#.#.#.#....`);
/** Its eyes shut, by the first of the rows that change. */
const BROWT_SHUT = [
  [10, rowsOf(`
    .#abbbbccbbbba#.
    .#aggggddgggga#.
    ..#aaaddddaaa#..`)],
  [10, rowsOf(`
    .#aaabbbbccbbb#.
    .#aaaggggddggg#.
    ..#aaaaaddddaa#.`)],
  [9, rowsOf(`
    .#abbbbbbbbbbc#.
    .#aaabbbbggggd#.
    .#aaaaaaaaaaddd#`)],
  [9, rowsOf(`
    .#abbbbbbbbbaa#.
    .#aaabbbbbbaaa#.`)],
  [0, []],
]; // prettier-ignore
/** Where its beak (from behind: the back of its head) and its wings are, by the way it goes. */
const BROWT_MARKS = [
  { center: [7, 11], head: [7, 12], lh: [1, 14], rh: [14, 14] },
  { center: [7, 11], head: [11, 12], lh: [13, 14], rh: [2, 14] },
  { center: [7, 11], head: [14, 11], lh: [7, 14], rh: [7, 15] },
  { center: [7, 11], head: [13, 11], lh: [2, 14], rh: [13, 14] },
  { center: [7, 11], head: [7, 8], lh: [14, 14], rh: [1, 14] },
];

/** One of TobalCR's drawings: 32 px square, each of its pixels two wide on the sheet. */
function walking(sheet, row, column) {
  const names = new Map(Object.entries(BROWT_COLOURS).map(([letter, colour]) => [colour.join(), letter]));
  const letterAt = (x, y) => {
    const o = ((row * 32 + y) * 2 * sheet.width + (column * 32 + x) * 2) * 4;
    return sheet.data[o + 3] ? names.get(sheet.data.subarray(o, o + 3).join()) : '.';
  };
  return Array.from({ length: TALL }, (_, y) => Array.from({ length: WIDE }, (__, x) => letterAt(x + 8, y + 10)).join(''));
}

function browt() {
  const sheet = readPng(path.join(SOURCES, 'browt_pokemon_overworld_sprite_by_tobalcr.png')),
    FRONT = 0, SIDE = 2, BACK = 3; // prettier-ignore
  // a body, and the drawings whose legs it walks on
  const bodies = [
    [walking(sheet, FRONT, 0), FRONT],
    [BROWT_DOWN_RIGHT, FRONT],
    [walking(sheet, SIDE, 0), SIDE],
    [BROWT_UP_RIGHT, BACK],
    [walking(sheet, BACK, 0), BACK],
  ];
  const ways = bodies.map(([whole, legs], way) => {
    const body = whole.slice(0, LEGS),
      on = (feet) => [...body, ...feet],
      stand = on(legs === SIDE ? BROWT_FEET_SIDE : BROWT_FEET),
      [from, lids] = BROWT_SHUT[way];
    const step = [0, 2].map((column) => on(walking(sheet, legs, column).slice(LEGS)));
    const shut = stand.map((line, y) => lids[y - from] || line);
    return { stand, shut, stepA: step[0], betweenA: step[0], stepB: step[1], betweenB: step[1] };
  });
  const still = (grid, way) => stillOf(BROWT, grid, BROWT_COLOURS, BROWT_GROUND, BROWT_MARKS[way]);
  // (mirrored, the spot it stands on is a pixel further: the middle of its 16 px lies between two)
  const turned = (grid, way) => {
    const marks = Object.fromEntries(Object.entries(BROWT_MARKS[way]).map(([key, [x, y]]) => [key, [WIDE - 1 - x, y]]));
    return stillOf(BROWT, mirrored(grid), BROWT_COLOURS, { ...BROWT_GROUND, x: WIDE - 1 - BROWT_GROUND.x }, marks);
  };
  const drawn = (each, way) => Object.fromEntries(Object.entries(ways[way]).map(([name, grid]) => [name, each(grid, way)]));
  const all = allWays([0, 1, 2, 3, 4], (way) => -way).map((way) => (way < 0 ? drawn(turned, -way) : drawn(still, way)));
  animate(BROWT, all, { size: TALL, shadow: commonShadow() });
}

/* ------------------------------------------------------------------------------------------------ Pombon */

const POMBON_IDLE = { w: 24, h: 32, durations: [6, 6], rush: null, hit: null, ret: null, file: 'Idle-Anim.png' };
const POMBON_ROTATE = { w: 24, h: 32, durations: Array(9).fill(2), rush: null, hit: 8, ret: null, file: 'Rotate-Anim.png' };
const LINE = '0,0,0', EYE = '172,50,50', FACE_TOP = 10; // (its flame has an eye's red too, higher up)
/** Its two steps, each way: a foot (columns; the row of its sole) comes up by a pixel (-1) or goes down by one (1). */
const POMBON_STEPS = [
  [[7, 9, 21, -1], [13, 15, 21, -1]],
  [[11, 13, 21, -1], [8, 10, 20, 1]],
  [[8, 10, 20, -1], [13, 15, 20, -1]],
  [[10, 12, 20, -1], [13, 15, 19, 1]],
  [[7, 9, 20, -1], [13, 15, 20, -1]],
]; // prettier-ignore

/** A drawing with some pixels changed; change(at, set): colours as 'r,g,b', '' for none. */
function changed(still, change) {
  const { w } = still, normal = Uint8Array.from(still.looks.normal); // prettier-ignore
  const at = (x, y) => (normal[(y * w + x) * 4 + 3] ? normal.subarray((y * w + x) * 4, (y * w + x) * 4 + 3).join() : '');
  const set = (x, y, colour) => normal.set(colour ? [...colour.split(',').map(Number), 255] : [0, 0, 0, 0], (y * w + x) * 4);
  change(at, set);
  return { ...still, looks: { normal, shiny: inShiny(POMBON, normal) } };
}

/** An eye is a black pixel over a dark red one: shut, it is a black line. */
const eyesShut = (still) =>
  changed(still, (at, set) => {
    const eyes = [];
    for (let y = FACE_TOP; y < still.h - 1; y++)
      for (let x = 1; x < still.w - 1; x++) if (at(x, y) === LINE && at(x, y + 1) === EYE) eyes.push([x, y]);
    for (const [x, y] of eyes) {
      set(x, y, at(x - 1, y) === LINE ? at(x + 1, y) : at(x - 1, y));
      for (const lid of [x, x < still.w / 2 ? x - 1 : x + 1]) set(lid, y + 1, LINE);
    }
  });

const footMoved = (still, [left, right, sole, by]) =>
  changed(still, (at, set) => {
    for (let x = left; x <= right; x++) {
      if (by < 0) (set(x, sole - 1, at(x, sole)), set(x, sole, ''));
      else (set(x, sole + 1, at(x, sole)), set(x, sole, at(x, sole - 1)));
    }
  });

function pombon() {
  const stills = standing(POMBON, POMBON_IDLE).map(([still]) => changed(still, () => {})),
    steps = allWays(POMBON_STEPS, (two) => two.map(([left, right, ...rest]) => [23 - right, 23 - left, ...rest]));
  const ways = stills.map((stand, way) => {
    const [stepA, stepB] = steps[way].map((foot) => footMoved(stand, foot));
    return { stand, shut: eyesShut(stand), stepA, betweenA: stand, stepB, betweenB: stand };
  });
  const drawn = { Idle: POMBON_IDLE, Rotate: POMBON_ROTATE };
  // the drawn sheets in the shiny's colours, as the engine reads them
  const folder = path.join(PUBLIC, 'assets/sprites', POMBON), shinyFolder = path.join(PUBLIC, 'baked2/shiny', POMBON), markers = {}; // prettier-ignore
  fs.mkdirSync(shinyFolder, { recursive: true });
  for (const [name, { w, h }] of Object.entries(drawn)) {
    const sheet = (kind) => readPng(path.join(folder, `${name}-${kind}.png`)), img = sheet('Anim'); // prettier-ignore
    writePng(path.join(shinyFolder, `${name}.png`), bakeSheet({ ...img, data: inShiny(POMBON, img.data) }, w, h));
    markers[name] = { offs: markerGrid(sheet('Offsets'), w, h), shad: markerGrid(sheet('Shadow'), w, h) };
  }
  fs.writeFileSync(`${shinyFolder}.json`, JSON.stringify(markers));
  animate(POMBON, ways, { size: tallOf(stills.map((still) => [still]), POMBON_IDLE), shadow: shadowOf(POMBON, POMBON_IDLE) }, drawn);
}

/* ------------------------------------------------------------------------------------------------ portraits and cards */

const PORTRAIT = 40;
const RIM = '112,168,41', DOWN_IN_SHADE = [157, 137, 70]; // prettier-ignore
/** What Gecqua's shiny (gecqua.js) has in other colours, on each of its faces: [x, y, w, h] of the drop on its forehead and of its belly. */
const GECQUA_PARTS = {
  Normal: { drop: [23, 7, 8, 12], belly: [13, 26, 8, 14] },
  Determined: { drop: [26, 7, 8, 16], belly: [12, 27, 8, 13] },
  Pain: { drop: [24, 9, 9, 15], belly: [0, 0, 0, 0] },
};
const PALE = '172,212,232', SHADE = '113,173,201', PALEST = '207,236,245'; // prettier-ignore
const GECQUA_SHINY = {
  drop: { [PALE]: [254, 207, 48], [SHADE]: [255, 141, 15], [PALEST]: [255, 236, 150] },
  belly: { [PALE]: [235, 99, 173], [SHADE]: [186, 45, 153], [PALEST]: [250, 160, 208] },
};

function portraits() {
  const read = (name) => readPng(path.join(PUBLIC, 'assets/portraits', `${name}.png`));
  const write = (name, data) =>
    writePng(path.join(PUBLIC, 'baked2/shiny/portraits', `${name}.png`), { width: PORTRAIT, height: PORTRAIT, data });
  const colourAt = (data, x, y) => data.subarray((y * PORTRAIT + x) * 4, (y * PORTRAIT + x) * 4 + 3).join();
  // (the rim of Browt's down is drawn in a green of its leaves: before the backdrop it is down)
  const down = read(`${BROWT}_Normal`).data, before = Uint8Array.from(down), BESIDE = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // prettier-ignore
  for (let y = 1; y < PORTRAIT - 1; y++)
    for (let x = 1; x < PORTRAIT - 1; x++)
      if (colourAt(before, x, y) === RIM && BESIDE.some(([dx, dy]) => BACKDROPS.has(colourAt(before, x + dx, y + dy))))
        down.set(DOWN_IN_SHADE, (y * PORTRAIT + x) * 4);
  write(`${BROWT}_Normal`, inShiny(BROWT, down));
  write(`${POMBON}_Normal`, inShiny(POMBON, read(`${POMBON}_Normal`).data));
  for (const [face, parts] of Object.entries(GECQUA_PARTS)) {
    const data = Uint8Array.from(read(`${GECQUA}_${face}`).data);
    for (const [part, [left, top, w, h]] of Object.entries(parts))
      for (let y = top; y < top + h; y++)
        for (let x = left; x < left + w; x++) {
          const o = (y * PORTRAIT + x) * 4, to = GECQUA_SHINY[part][data.subarray(o, o + 3).join()]; // prettier-ignore
          if (to) data.set(to, o);
        }
    write(`${GECQUA}_${face}`, data);
  }
}

const CARD_FRAME = 96, CARD_MS = 100; // BluebirdDxD's frames, side by side on one strip // prettier-ignore

function card(dex, name) {
  const strip = readPng(path.join(SOURCES, `${name}_battle_sprite_by_bluebirddxd.png`)),
    count = strip.width / CARD_FRAME;
  const xs = [], ys = []; // prettier-ignore
  for (let i = 0; i < strip.width * strip.height; i++)
    if (strip.data[i * 4 + 3]) (xs.push(i % strip.width % CARD_FRAME), ys.push(Math.floor(i / strip.width)));
  const [left, top] = [xs, ys].map((line) => line.reduce((a, b) => Math.min(a, b))),
    [w, h] = [xs, ys].map((line, i) => line.reduce((a, b) => Math.max(a, b)) - [left, top][i] + 1);
  const frame = (n) => {
    const data = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) {
      const from = ((top + y) * strip.width + n * CARD_FRAME + left) * 4;
      data.set(strip.data.subarray(from, from + w * 4), y * w * 4);
    }
    return data;
  };
  const frames = Array.from({ length: count }, (_, n) => frame(n));
  for (const [folder, look] of [['cards', (data) => data], ['cards/shiny', (data) => inShiny(dex, data)]]) // prettier-ignore
    writeGif(path.join(PUBLIC, 'assets', folder, `${dex}.gif`), { w, h, frames: frames.map((data) => ({ data: look(data), ms: CARD_MS })) });
}

if (require.main === module) {
  if (ROWS !== 8) throw new Error('eight ways are drawn here');
  browt();
  pombon();
  portraits();
  card(BROWT, 'browt');
  card(POMBON, 'pombon');
}
