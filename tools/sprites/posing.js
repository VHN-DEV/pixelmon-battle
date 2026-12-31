// Battle animations for a Pokémon nobody has drawn them for, made out of the drawings there are of it (one standing frame a direction, or a
// short loop): the drawing leans, sinks, leaps and lunges as Pokémon Mystery Dungeon sprites do, frame for frame at their pace.
// Used by idle-only.js (Pokémon whose PMD sheets stop at Idle), showdown.js (Pokémon there are only front and back sprites of) and
// mewtwo-megas.js.
//
// It writes what the engine reads (SpriteCollab's format):
//   normal: public/assets/sprites/<dex>/<Anim>-Anim / -Offsets / -Shadow.png, AnimData.xml; the caller adds the table to anims.json
//   shiny: public/baked2/shiny/<dex>/<Anim>.png and its markers in public/baked2/shiny/<dex>.json
const fs = require('node:fs');
const path = require('node:path');
const { writePng } = require('./png');
const { ROWS, blankSheet, markerGrid, bakeSheet } = require('./sheets');

const PUBLIC = path.resolve(__dirname, '..', '..', 'public');
const AHEAD = [
  [0, 1],
  [1, 1],
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, -1],
  [-1, 0],
  [-1, 1],
]; // towards the foe on the sheet, by row
const MARKER_COLOURS = { center: [0, 255, 0, 255], lh: [255, 0, 0, 255], rh: [0, 0, 255, 255], head: [0, 0, 0, 255] };
const SMOOTH = 8; // a drawing is turned from one this many times as large, or its lines break up

/**
 * One drawing of a Pokémon.
 * @typedef {object} Still
 * @property {number} w
 * @property {number} h
 * @property {{ normal: Uint8Array, shiny?: Uint8Array }} looks  RGBA, the same drawing in its colours
 * @property {{ x: number, y: number }} ground  where it touches the ground: its shadow's middle
 * @property {{ center: Point, head: Point, lh: Point, rh: Point }} marks  its body's middle, its mouth (moves come out there), its hands
 * @property {boolean} [isStep]  a step of its walk, shown as it is drawn: nothing is done to it
 */
/**
 * What is done to a drawing. lean: degrees towards the foe (back when negative). sink: rows taken out of its legs, px. stretch: its height,
 * 1 as drawn. ahead: px towards the foe. up: px off the ground. breath: a sink for a direction with one drawing only.
 * @typedef {{ still?: number, turn?: number, lean?: number, sink?: number, stretch?: number, ahead?: number, up?: number, breath?: number }} Pose
 */

/** Scale2x: the places of a drawing (index + 1, 0 where it is empty) on one twice as large, its edges kept sharp. */
function doubled({ w, h, cells }, colours) {
  const out = new Int32Array(w * h * 4),
    at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : cells[y * w + x]);
  const same = (a, b) => (a ? colours[a - 1] : -1) === (b ? colours[b - 1] : -1);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const own = at(x, y),
        a = at(x, y - 1),
        b = at(x + 1, y),
        c = at(x - 1, y),
        d = at(x, y + 1),
        o = y * 4 * w + x * 2;
      out[o] = same(c, a) && !same(c, d) && !same(a, b) ? a : own;
      out[o + 1] = same(a, b) && !same(a, c) && !same(b, d) ? b : own;
      out[o + 2 * w] = same(d, c) && !same(d, b) && !same(c, a) ? c : own;
      out[o + 2 * w + 1] = same(b, d) && !same(b, a) && !same(d, c) ? d : own;
    }
  return { w: w * 2, h: h * 2, cells: out };
}

const largeOnes = new WeakMap(),
  placesOf = new WeakMap();
/** A drawing's places, as large as asked (1 or SMOOTH times). */
function places(still, scale) {
  const kept = scale === 1 ? placesOf : largeOnes;
  if (!kept.has(still)) {
    const { w, h } = still,
      data = still.looks.normal,
      cells = new Int32Array(w * h),
      colours = new Int32Array(w * h);
    for (let i = 0; i < cells.length; i++)
      if (data[i * 4 + 3]) ((cells[i] = i + 1), (colours[i] = (data[i * 4] << 16) | (data[i * 4 + 1] << 8) | data[i * 4 + 2]));
    let grid = { w, h, cells };
    for (let n = 1; n < scale; n *= 2) grid = doubled(grid, colours);
    kept.set(still, grid);
  }
  return kept.get(still);
}

/** A picture (px: RGBA, w, h) `by` times as large, its edges kept sharp. */
function enlarge({ px, w, h }, by) {
  const large = places({ w, h, looks: { normal: px } }, SMOOTH),
    out = { px: null, w: Math.round(w * by), h: Math.round(h * by) },
    at = (v) => Math.floor(((v + 0.5) / by) * SMOOTH);
  out.px = new Uint8Array(out.w * out.h * 4);
  for (let y = 0; y < out.h; y++)
    for (let x = 0; x < out.w; x++) {
      const cell = large.cells[Math.min(at(y), large.h - 1) * large.w + Math.min(at(x), large.w - 1)];
      if (cell) out.px.set(px.subarray((cell - 1) * 4, cell * 4), (y * out.w + x) * 4);
    }
  return out;
}

/**
 * A drawing in a pose: its pixels and markers round the spot on the ground it stands on (y grows downwards).
 * @param {Still} still
 * @param {Pose} pose
 * @param {number} row  the direction it faces: its lean and its way ahead follow
 * @returns {{ pixels: { x: number, y: number, from: number }[], marks: Record<string, Point> }}  from: the pixel of the drawing
 */
function strike(still, { lean = 0, sink = 0, stretch = 1, ahead = 0, up = 0 }, row) {
  const [dx, dy] = AHEAD[row],
    slant = dx && dy ? Math.SQRT1_2 : 1;
  // seen from the front or the back a lean does not turn the drawing: it comes nearer the ground, or rises
  const angle = (lean * dx * slant * Math.PI) / 180,
    height = stretch * (dx ? 1 : 1 - Math.max(-6, lean) * 0.006 * dy);
  const cos = Math.cos(angle),
    sin = Math.sin(angle),
    shift = { x: Math.round(ahead * dx * slant), y: Math.round(ahead * dy * slant - up) };
  const isPlain = !angle && height === 1,
    scale = isPlain ? 1 : SMOOTH,
    { w, h, cells } = places(still, scale),
    { ground } = still;
  const reach = Math.ceil(Math.hypot(still.w, still.h)),
    pixels = [],
    knees = Math.max(2, Math.round(still.h * 0.08));
  for (let y = -reach; y <= reach; y++)
    for (let x = -reach; x <= reach; x++) {
      const tx = x * cos + y * sin,
        ty = (-x * sin + y * cos) / height;
      // (sunk: the body that much lower, the feet where they are)
      const from = ty <= -knees ? ty - sink : ty;
      const sx = Math.floor((tx + ground.x + 0.5) * scale + 1e-6),
        sy = Math.floor((from + ground.y + 0.5) * scale + 1e-6);
      const cell = sx < 0 || sy < 0 || sx >= w || sy >= h ? 0 : cells[sy * w + sx];
      if (cell) pixels.push({ x: x + shift.x, y: y + shift.y, from: cell - 1 });
    }
  const marks = Object.fromEntries(
    Object.entries(still.marks).map(([key, spot]) => {
      const mx = spot.x - ground.x,
        my = (spot.y - ground.y + (spot.y - ground.y < -knees ? sink : 0)) * height;
      return [key, { x: Math.round(mx * cos - my * sin) + shift.x, y: Math.round(mx * sin + my * cos) + shift.y }];
    }),
  );
  return { pixels, marks };
}

/** Poses by animation, for a Pokémon `size` px tall with `loop` drawings a direction; timing (ticks) and the frames that count: PMD's own. */
function battlePoses(size, loop) {
  const px = (part) => Math.max(1, Math.round(size * part)),
    next = (i) => i % loop,
    frames = (n, pose) => Array.from({ length: n }, (_, i) => pose(i));
  const leap = [0, 0.1, 0.26, 0.4, 0.48, 0.48, 0.4, 0.26, 0.1, 0];
  return {
    Walk: {
      durations: Array(8).fill(4),
      poses: frames(8, (i) => ({
        still: next(i),
        lean: [0, 3, 5, 3, 0, -2, -3, -2][i],
        up: [0, 1, 2, 1, 0, 1, 2, 1][i] * (size > 60 ? 2 : 1),
      })),
    },
    Attack: {
      durations: [2, 4, 1, 1, 1, 2, 2, 2, 2, 4],
      rush: 1,
      hit: 3,
      ret: 6,
      poses: [
        { sink: 1 },
        { lean: -11, sink: px(0.05), ahead: -px(0.08) },
        { lean: 6, ahead: px(0.08), up: px(0.05) },
        { lean: 16, ahead: px(0.24), up: px(0.04) },
        { lean: 18, ahead: px(0.28) },
        { lean: 14, ahead: px(0.25) },
        { lean: 9, ahead: px(0.17) },
        { lean: 4, ahead: px(0.09) },
        { lean: 0, ahead: px(0.03) },
        {},
      ].map((pose, i) => ({ still: next(i), ...pose })),
    },
    // up, and down on the foe with all its weight
    Strike: {
      durations: [3, 5, 2, 2, 1, 2, 3, 2, 2],
      rush: 1,
      hit: 5,
      ret: 6,
      poses: [
        { sink: 1 },
        { sink: px(0.09), stretch: 0.95 },
        { lean: -7, up: px(0.2), ahead: px(0.05), stretch: 1.04 },
        { lean: 3, up: px(0.32), ahead: px(0.14) },
        { lean: 14, up: px(0.18), ahead: px(0.22) },
        { lean: 10, ahead: px(0.27), stretch: 0.88 },
        { lean: 6, ahead: px(0.24), stretch: 0.93 },
        { lean: 2, ahead: px(0.12) },
        {},
      ].map((pose, i) => ({ still: next(i), ...pose })),
    },
    // round on itself, into the foe
    Swing: {
      durations: [2, 1, 2, 2, 3, 2, 2, 1, 1],
      hit: 5,
      ret: 5,
      poses: frames(9, (i) => ({
        still: next(i),
        turn: -i,
        ahead: Math.round(px(0.22) * Math.sin((i / 8) * Math.PI)),
        up: Math.round(px(0.06) * Math.sin((i / 8) * Math.PI)),
        sink: i === 0 ? 2 : 0,
      })),
    },
    // one blow, then the other
    Double: {
      durations: [2, 2, 2, 2, 2, 2, 3, 3, 3, 2, 3, 2, 2, 2, 2, 2],
      poses: [-6, -9, 5, 13, 15, 9, 2, -5, -8, 6, 15, 17, 12, 7, 3, 0].map((lean, i) => ({
        still: next(i),
        lean,
        ahead: Math.round(px(0.013) * lean),
        sink: lean < -5 ? px(0.04) : 0,
      })),
    },
    // drawing breath, then all of it forward
    Shoot: {
      durations: [2, 3, 6, 2, 2, 2, 2, 2, 2, 2],
      hit: 2,
      ret: 4,
      poses: [
        { sink: 1 },
        { lean: -7, sink: px(0.04) },
        { lean: -9, sink: px(0.05), ahead: -px(0.04) },
        { lean: 8, ahead: px(0.07) },
        { lean: 11, ahead: px(0.1) },
        { lean: 10, ahead: px(0.09) },
        { lean: 11, ahead: px(0.1) },
        { lean: 7, ahead: px(0.06) },
        { lean: 3, ahead: px(0.02) },
        {},
      ].map((pose, i) => ({ still: next(i), ...pose })),
    },
    Charge: {
      durations: Array(10).fill(2),
      hit: 5,
      ret: 9,
      poses: frames(10, (i) => ({ still: next(i >> 1), sink: px(0.05), lean: -3, ahead: i % 2 })),
    },
    Hop: {
      durations: [2, 1, 2, 3, 4, 4, 3, 2, 1, 2],
      hit: 9,
      poses: frames(10, (i) => ({
        still: next(i),
        up: Math.round(size * leap[i]),
        sink: i % 9 ? 0 : px(0.06),
        stretch: i > 0 && i < 3 ? 1.04 : 1,
      })),
    },
    Hurt: {
      durations: [2, 8],
      poses: [
        { lean: -9, ahead: -px(0.04) },
        { still: next(1), lean: -14, ahead: -px(0.07), sink: px(0.04) },
      ],
    },
    Sleep: { durations: [30, 35], rows: 1, poses: [{ stretch: 0.8 }, { stretch: 0.76 }] }, // one direction, as every Sleep sheet
    Rotate: { durations: Array(9).fill(2), hit: 8, poses: frames(9, (i) => ({ turn: -i })) },
  };
}
/** A lone drawing breathes: its chest sinks a little and comes up again. */
const breathing = (size) => ({ durations: [26, 8, 26, 8], poses: [0, 1, size > 45 ? 2 : 1, 1].map((sink) => ({ sink })) });

/**
 * Draws one animation's sheets.
 * @param {Still[][]} stills  [row][drawing]
 * @param {{ durations: number[], poses: Pose[], rows?: number }} animation
 * @param {{ x: number, y: number, colour: number[] }[]} shadow  the shadow's pixels round its middle
 */
function drawSheets(stills, { poses, rows = ROWS }, shadow) {
  const frames = Array.from({ length: rows }, (_, row) =>
    poses.map((pose) => {
      const facing = (row + (pose.turn || 0) + ROWS * 4) % ROWS,
        still = stills[facing][(pose.still || 0) % stills[facing].length],
        isLone = stills[facing].length === 1;
      if (still.isStep) return { still, ...strike(still, {}, facing) };
      const { ahead = 0, ...rest } = pose,
        sink = (pose.sink || 0) + (isLone ? pose.breath || 0 : 0);
      // (turning on itself, it still goes towards the foe)
      const [dx, dy] = AHEAD[row],
        slant = dx && dy ? Math.SQRT1_2 : 1,
        moved = pose.turn ? { x: Math.round(ahead * dx * slant), y: Math.round(ahead * dy * slant) } : { x: 0, y: 0 };
      const { pixels, marks } = strike(still, pose.turn ? rest : { ...pose, sink }, facing);
      if (!pose.turn) return { still, pixels, marks };
      return {
        still,
        pixels: pixels.map((p) => ({ ...p, x: p.x + moved.x, y: p.y + moved.y })),
        marks: Object.fromEntries(Object.entries(marks).map(([key, p]) => [key, { x: p.x + moved.x, y: p.y + moved.y }])),
      };
    }),
  );
  let left = 0,
    right = 0,
    top = 0,
    bottom = 0;
  const take = ({ x, y }) => (
    (left = Math.min(left, x)),
    (right = Math.max(right, x)),
    (top = Math.min(top, y)),
    (bottom = Math.max(bottom, y))
  );
  for (const { pixels, marks } of frames.flat()) (pixels.forEach(take), Object.values(marks).forEach(take));
  shadow.forEach(take);
  // an even frame round the spot it stands on, a pixel to spare for its outline
  const half = Math.max(-left, right) + 2,
    w = Math.ceil((half * 2) / 8) * 8,
    h = Math.ceil((bottom - top + 5) / 8) * 8,
    at = { x: w / 2, y: 2 - top };
  const size = [w * poses.length, h * rows],
    hasShiny = !!stills[0][0].looks.shiny;
  const sheets = {
    normal: blankSheet(...size),
    offsets: blankSheet(...size),
    shadow: blankSheet(...size),
    shiny: hasShiny ? blankSheet(...size) : null,
  };
  frames.forEach((line, row) =>
    line.forEach(({ still, pixels, marks }, col) => {
      const put = (sheet, x, y, rgba) => sheet.data.set(rgba, ((row * h + at.y + y) * sheet.width + col * w + at.x + x) * 4);
      for (const look of hasShiny ? ['normal', 'shiny'] : ['normal'])
        for (const p of pixels) put(sheets[look], p.x, p.y, still.looks[look].subarray(p.from * 4, p.from * 4 + 4));
      const taken = new Set();
      for (const key of Object.keys(MARKER_COLOURS)) {
        let { x, y } = marks[key];
        while (taken.has(`${x},${y}`)) x++; // two on one pixel: one of them would be lost
        taken.add(`${x},${y}`);
        put(sheets.offsets, x, y, MARKER_COLOURS[key]);
      }
      for (const p of shadow) put(sheets.shadow, p.x, p.y, p.colour);
    }),
  );
  return { w, h, sheets };
}

/**
 * Makes a Pokémon's animations and writes their sheets.
 * @param {string} dex
 * @param {Still[][]} stills  [row][drawing]
 * @param {{ size: number, shadow: object[], loop?: { durations: number[] }, skip?: string[], only?: string[], animations?: object }} options  size: the body's height,
 *   px; loop: the drawings are its idle loop, this long each; skip: the animations it has already; only: none but these; animations:
 *   made instead of the usual ones, each { durations, rush?, hit?, ret?, rows?, poses: Pose[] }
 * @returns {Record<string, object>}  the animations' table, as anims.json keeps it
 */
function makeAnimations(dex, stills, { size, shadow, loop, skip = [], only, animations }) {
  const idle = loop
    ? {
        durations: loop.durations,
        poses: loop.durations.map((_, still, { length }) => ({
          still,
          breath: Math.round((size > 45 ? 1 : 0.5) * (1 - Math.cos((still / length) * 2 * Math.PI))),
        })),
      }
    : breathing(size);
  const table = {},
    all = animations || { Idle: idle, ...battlePoses(size, stills[0].length) },
    dir = path.join(PUBLIC, 'assets/sprites', dex),
    shinyDir = path.join(PUBLIC, 'baked2/shiny', dex),
    markers = {};
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, animation] of Object.entries(all)) {
    if (skip.includes(name) || (only && !only.includes(name))) continue;
    const { w, h, sheets } = drawSheets(stills, animation, shadow);
    writePng(path.join(dir, `${name}-Anim.png`), sheets.normal);
    writePng(path.join(dir, `${name}-Offsets.png`), sheets.offsets);
    writePng(path.join(dir, `${name}-Shadow.png`), sheets.shadow);
    if (sheets.shiny) {
      fs.mkdirSync(shinyDir, { recursive: true });
      writePng(path.join(shinyDir, `${name}.png`), bakeSheet(sheets.shiny, w, h));
      markers[name] = { offs: markerGrid(sheets.offsets, w, h), shad: markerGrid(sheets.shadow, w, h) };
    }
    const { durations, rush = null, hit = null, ret = null } = animation;
    table[name] = { w, h, durations, rush, hit, ret, file: `${name}-Anim.png` };
  }
  if (Object.keys(markers).length) {
    const file = path.join(PUBLIC, 'baked2/shiny', `${dex}.json`),
      kept = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
    fs.writeFileSync(file, JSON.stringify({ ...kept, ...markers }));
  }
  return table;
}

module.exports = { PUBLIC, ROWS, makeAnimations, battlePoses, enlarge, strike };
