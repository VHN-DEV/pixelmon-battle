// Makes what Rayquaza (0384) flies with, which its artists never drew: between moves its sheets only have it coiled up in a lump. Two
// animations in all 8 directions:
//
//   Front  what a battle draws it with live (engine patch 84-rayquaza-flight): head, neck, collar and arms alone: raised, stretched
//          out, and that with the mouth open, the collar's end on the shadow's mark; the fourth frame holds the colours of the body, by
//          PB_RQ_INK
//   Fly    a loop of it on its way, stretched out, waves running down its long body: what the player rides through the sky on in the
//          Adventure (src/adventure/ow.js, FLY_ANIM), with the rider's seat in each frame
//
// The front is the artists' own, cut out of Idle's coil and of the Attack and Shoot sheets' stretched poses; the body behind it is drawn by the
// patch's body.js along the curves of its flight.js.
//
//   normal 0384, Altcolor 0384-0002 (Front only): assets/sprites/<dex>/<Anim>-Anim / -Offsets / -Shadow.png, AnimData.xml, the animation table
//   shiny 0384: baked2/shiny/0384/<Anim>.png and its markers in baked2/shiny/0384.json
//   the seats: "rayquaza:Fly" in adventure/rideanchors.json
//
// Run from the repository root: node tools/sprites/rayquaza-flight.js   (it writes all of the above again each time)
const fs = require('node:fs');
const path = require('node:path');
const { readPng, writePng } = require('./png');
const { ROWS, blankSheet, readMarkers, markerGrid, bakeSheet, editJson, editJsonEntry, addToAnimData } = require('./sheets');

const PATCH = path.resolve(__dirname, '..', '..', 'engine/patches/84-rayquaza-flight');
const { PB_RQ_INK, PB_RQ_FLIES, PB_RQ_LIFT, pbRqRoom, pbRqDrawBody, pbRqCurve, pbRqFrontAt, pbRqRowHeading } = new Function(
  `${['body.js', 'flight.js'].map((file) => fs.readFileSync(path.join(PATCH, file), 'utf8')).join('\n')}
  return { PB_RQ_INK, PB_RQ_FLIES, PB_RQ_LIFT, pbRqRoom, pbRqDrawBody, pbRqCurve, pbRqFrontAt, pbRqRowHeading };`,
)();

const PUBLIC = path.resolve(__dirname, '..', '..', 'public');
const FRAMES = 16; // of Fly
const FIRST = 2; // where in its wave Fly begins: the Adventure sizes a mount by its first frames, here wide enough to be drawn 1:1
const SEAT = 14; // px of body behind the collar, where a rider sits
/** The normal sheets' colours, in the order of PB_RQ_INK. */
const NORMAL = [[0, 0, 0], [39, 135, 0], [95, 183, 39], [159, 207, 111], [215, 239, 167], [255, 247, 0], [223, 183, 0], [167, 111, 0], [215, 63, 0], [159, 0, 0], [255, 135, 95], [255, 255, 255], [183, 207, 255]];

const VERSIONS = [
  { dex: '0384', table: 'assets/sprites/anims.json', anims: ['Fly', 'Front'] },
  { dex: '0384-0002', table: 'adventure/anims.json', anims: ['Front'] },
  { dex: '0384', shiny: true, anims: ['Fly', 'Front'] },
];
const sheetFile = (version, anim) =>
  path.join(PUBLIC, version.shiny ? `baked2/shiny/${version.dex}/${anim}.png` : `assets/sprites/${version.dex}/${anim}-Anim.png`);

// ---------- the artists' part: head, neck, collar and arms ----------

const isIn = (x, y, x0, y0, x1, y1) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
const inkOf = new Map(NORMAL.map((rgb, i) => [rgb.join(), i + 1]));

// By direction, Down to Up (the ones facing left are mirrored), in px from the drawing's corner: `keep` tells the front part from the
// rest, `at` is where the body leaves the collar. `parts` are laid over it, each `by` px from its place in its own drawing; a head is
// turned too, by `turn` degrees about its nape: the artists let it hang from the stretched neck, in flight it lies in line with it.
const ATTACK = { anim: 'Attack', w: 176, h: 144, col: 5 }, REARS = { anim: 'Shoot', w: 112, h: 120, col: 1 }, SHOOTS = { anim: 'Shoot', w: 112, h: 120, col: 4 };
const HEAD_FROM_BEHIND = { sheet: REARS, isHead: true, turn: 18, about: [42, 26], by: [41, -12], keep: (x, y) => isIn(x, y, 23, 0, 57, 27) };
const STRETCHED = {
  sheet: ATTACK,
  rows: [
    { corner: [69, 28], at: [23.5, 41], keep: (x, y) => y >= 42 || isIn(x, y, 11, 37, 20, 41) },
    {
      corner: [40, 29],
      at: [53, 55.5],
      keep: (x, y) => (x >= 54 || (x >= 50 && y >= 60)) && (x <= (y <= 49 ? 68 : 69) || isIn(x, y, 70, 51, 79, 61)),
      parts: [{ sheet: ATTACK, isHead: true, turn: -20, about: [74, 57], keep: (x, y) => x >= 76 || (x >= 71 && y <= 56 && x - 71 >= (y - 50) * 0.8) || (x >= 69 && y <= 49) || (x >= 70 && y >= 62) }],
    },
    {
      corner: [16, 18],
      at: [69, 50.5],
      keep: (x, y) => x >= (y <= 49 ? 69 : y <= 53 ? 70 : y === 54 ? 71 : 72) && (x <= 88 || isIn(x, y, 89, 39, 98, 49) || isIn(x, y, 89, 52, 94, 60)),
      parts: [{ sheet: ATTACK, isHead: true, turn: -26, about: [96, 45], keep: (x, y) => x >= 96 || (x >= 89 && y <= 38) || isIn(x, y, 94, 48, 95, 52) }],
    },
    { corner: [29, 13], at: [70, 33.5], keep: (x, y) => (x - 65) * 6 - (y - 31) * 11 >= -2 && y >= 11 && (x <= 85 || y >= 28), parts: [{ ...HEAD_FROM_BEHIND, keep: (x, y) => isIn(x, y, 23, 0, 57, 27) && !(x >= 49 && y >= 21) }] },
    { corner: [52, 17], at: [35.5, 34], keep: (x, y) => y <= 34 },
  ],
};
/** The same with the mouth wide open, as it breathes fire or a beam. */
const BREATHING = {
  sheet: ATTACK,
  rows: STRETCHED.rows.map((row, i) => ({
    ...row,
    parts: [
      [{ sheet: SHOOTS, isHead: true, by: [-38, 11], keep: (x, y) => isIn(x, y, 53, 65, 62, 75) }],
      [{ sheet: SHOOTS, isHead: true, turn: -20, about: [81, 46], by: [-7, 11], keep: (x, y) => (x >= 83 && !(x <= 86 && y >= 59)) || (y <= 44 && x >= 73 + (y - 33) * 0.6) || (x >= 79 && y >= 55 && x <= 86 && y <= 59) }],
      [{ sheet: SHOOTS, isHead: true, turn: -16, about: [89, 37], by: [7, 8], keep: (x, y) => x >= 90 || (x >= 78 && y <= 30) || (x >= 87 && y >= 40 && y <= 44) }],
      [HEAD_FROM_BEHIND],
      [],
    ][i],
  })),
};
// Idle's coil lies against the arms: those of the two directions from behind come from the stretched pose.
const RAISED = {
  sheet: { anim: 'Idle', w: 80, h: 120, col: 0 },
  rows: [
    { corner: [12, 5], at: [29, 37], keep: (x, y) => y <= 27 || isIn(x, y, 18, 28, 43, 31) || isIn(x, y, 18, 32, 42, 35) || isIn(x, y, 25, 36, 42, 36) || isIn(x, y, 38, 37, 42, 38) },
    {
      corner: [15, 4],
      at: [19.5, 37],
      keep: (x, y) => y <= 25 || isIn(x, y, 10, 26, 38, 31) || isIn(x, y, 12, 32, 40, 35) || isIn(x, y, 11, 36, 23, 38) || isIn(x, y, 32, 36, 38, 37) || isIn(x, y, 12, 39, 18, 43),
    },
    {
      corner: [13, 3],
      at: [20.5, 41],
      keep: (x, y) => y <= 25 || (y <= 32 && x >= 16) || isIn(x, y, 10, 32, 29, 36) || isIn(x, y, 10, 37, 25, 42) || (isIn(x, y, 18, 43, 29, 50) && !(y === 43 && x > 28)),
    },
    { corner: [6, 6], at: [21.5, 44], keep: (x, y) => y <= 29 || isIn(x, y, 14, 30, 26, 45) || isIn(x, y, 27, 30, 31, 33), parts: [{ sheet: ATTACK, by: [-51, 9], keep: (x, y) => isIn(x, y, 77, 25, 81, 36) || isIn(x, y, 82, 28, 94, 36) }] },
    { corner: [17, 11], at: [22.5, 42], keep: (x, y) => y <= 23 || isIn(x, y, 17, 24, 28, 43), parts: [{ sheet: ATTACK, by: [-13, 9], keep: (x, y) => y >= 21 && y <= 32 && (x <= 28 || x >= 42) }] },
  ],
};

/** The drawing's corner in a sheet's direction: [0, 0] but in Attack, where the cuts are counted from STRETCHED's. */
const cornerOf = (sheet, row) => (sheet === ATTACK ? STRETCHED.rows[row].corner : [0, 0]);

/** The inks of the kept pixels of one direction, by "x,y" from the drawing's corner. */
function cutOut(sheet, row, [cx, cy], keep) {
  const img = (sheet.img ||= readPng(sheetFile(VERSIONS[0], sheet.anim))), pixels = new Map();
  for (let y = cy; y < sheet.h; y++)
    for (let x = cx; x < sheet.w; x++) {
      const o = ((row * sheet.h + y) * img.width + sheet.col * sheet.w + x) * 4;
      if (img.data[o + 3] && keep(x - cx, y - cy)) pixels.set(`${x - cx},${y - cy}`, inkOf.get(img.data.subarray(o, o + 3).join()));
    }
  return pixels;
}

const turnAbout = ([x, y], [cx, cy], deg) => {
  const cos = Math.cos((deg * Math.PI) / 180), sin = Math.sin((deg * Math.PI) / 180);
  return [cx + (x - cx) * cos - (y - cy) * sin, cy + (x - cx) * sin + (y - cy) * cos];
};

/** Pixels turned about a point as pixel art: drawn 8 times as large with smooth edges (Scale2x three times), then each new pixel's middle looked up. */
function turned(pixels, about, deg) {
  const SIZE = 128, out = new Map();
  let big = new Uint8Array(SIZE * SIZE), size = SIZE;
  for (const [key, ink] of pixels) {
    const [x, y] = key.split(',').map(Number);
    big[y * SIZE + x] = ink;
  }
  for (; size < 8 * SIZE; size *= 2) {
    const next = new Uint8Array(size * size * 4), at = (x, y) => (x < 0 || y < 0 || x >= size || y >= size ? 0 : big[y * size + x]);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const ink = at(x, y), up = at(x, y - 1), right = at(x + 1, y), left = at(x - 1, y), down = at(x, y + 1), o = y * 4 * size + x * 2;
        next[o] = left === up && left !== down && up !== right ? up : ink;
        next[o + 1] = up === right && up !== left && right !== down ? right : ink;
        next[o + 2 * size] = down === left && down !== right && left !== up ? left : ink;
        next[o + 2 * size + 1] = right === down && right !== up && down !== left ? down : ink;
      }
    big = next;
  }
  for (let y = -SIZE; y < SIZE; y++)
    for (let x = -SIZE; x < SIZE; x++) {
      const [u, v] = turnAbout([x, y], about, -deg).map((c) => Math.floor((c + 0.5) * 8)), ink = u >= 0 && v >= 0 && u < size && v < size && big[v * size + u];
      if (ink) out.set(`${x},${y}`, ink);
    }
  return out;
}

const marksOf = (sheet, row) => readMarkers((sheet.offsets ||= readPng(path.join(PUBLIC, `assets/sprites/0384/${sheet.anim}-Offsets.png`))), sheet.w, sheet.h, sheet.col, row);

/** One direction's front part: its pixels [x, y, ink] from where the body leaves it, and the sheet's own marks of it (hands, head...). */
function frontPart(source, row) {
  const { corner, at, keep, parts = [] } = source.rows[row], pixels = cutOut(source.sheet, row, corner, keep), marks = marksOf(source.sheet, row);
  for (const name in marks) marks[name] = [marks[name].x - corner[0], marks[name].y - corner[1]];
  for (const { sheet, isHead, turn = 0, about = [0, 0], by = [0, 0], keep } of parts) {
    const from = cornerOf(sheet, row), cut = cutOut(sheet, row, from, keep);
    for (const [key, ink] of turn ? turned(cut, about, turn) : cut) pixels.set(key.split(',').map((v, i) => +v + by[i]).join(), ink);
    const { head } = marksOf(sheet, row);
    if (isHead) marks.head = turnAbout([head.x - from[0], head.y - from[1]], about, turn).map((v, i) => Math.round(v) + by[i]);
  }
  // a black line where something else lay against it
  for (const [key, ink] of [...pixels])
    if (ink !== PB_RQ_INK.line)
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const [x, y] = key.split(','), beside = `${+x + dx},${+y + dy}`;
        if (!pixels.has(beside)) pixels.set(beside, PB_RQ_INK.line);
      }
  return {
    pixels: [...pixels].map(([key, ink]) => [...key.split(',').map((v, i) => +v - Math.round(at[i])), ink]),
    marks: ['head', 'lh', 'rh', 'center'].map((name) => [name, ...marks[name].map((v, i) => v - Math.round(at[i]))]),
  };
}

/** The front part in all 8 directions, from Down on. */
const fronts = (source) =>
  Array.from({ length: ROWS }, (_, row) => {
    if (row < 5) return frontPart(source, row);
    const { pixels, marks } = frontPart(source, ROWS - row), other = { lh: 'rh', rh: 'lh' };
    return { pixels: pixels.map(([x, y, ink]) => [-x, y, ink]), marks: marks.map(([mark, x, y]) => [other[mark] || mark, -x, y]) };
  });

// ---------- the frames ----------

const ROOM = 256; // the picture a frame is drawn in, before it is cut to the size all frames need
const FRONTS = [fronts(RAISED), fronts(STRETCHED), fronts(BREATHING)];

/** One moment of its flight: its inks (ROOM x ROOM, the body's middle at the centre), its marks and where a rider sits. */
function drawFrame(row, phase) {
  const room = pbRqRoom(ROOM, ROOM), heading = pbRqRowHeading(row), { cx, cy, place } = pbRqFrontAt(row, heading, 1, phase);
  const curve = pbRqCurve(ROOM / 2 + cx, ROOM / 2 + cy, () => heading, () => 1, phase);
  pbRqDrawBody(room, curve);
  const { pixels, marks } = FRONTS[1][row], seat = { x: Math.round(curve[SEAT].x), y: Math.round(curve[SEAT].y) };
  if (row === 2 || row === 6) while (room.inks[(seat.y - 1) * ROOM + seat.x]) seat.y--; // (seen from the side: on top of the back)
  for (const [x, y, ink] of pixels) {
    const [dx, dy] = place(x, y);
    room.inks[(ROOM / 2 + dy) * ROOM + ROOM / 2 + dx] = ink;
  }
  return { inks: room.inks, marks: marks.map(([mark, x, y]) => [mark, ...place(x, y).map((v) => v + ROOM / 2)]), seat };
}

// ---------- the sheets ----------

const MARK_COLOURS = { center: [0, 255, 0], lh: [255, 0, 0], rh: [0, 0, 255], head: [0, 0, 0] };

/** Each ink's colour in a version of the species: that of the same pixels of its sheet as in the normal one. */
function paletteOf(version) {
  const palette = NORMAL.map((rgb) => [...rgb, 255]);
  for (const { sheet } of [STRETCHED, RAISED]) {
    const normal = readPng(sheetFile(VERSIONS[0], sheet.anim)).data, own = readPng(sheetFile(version, sheet.anim)).data;
    const missing = new Map(NORMAL.map(([r, g, b], i) => [(r << 16) | (g << 8) | b, i]));
    for (let o = 0; o < normal.length && missing.size; o += 4) {
      const rgb = (normal[o] << 16) | (normal[o + 1] << 8) | normal[o + 2];
      if (!normal[o + 3] || !missing.has(rgb)) continue;
      palette[missing.get(rgb)] = [...own.subarray(o, o + 4)];
      missing.delete(rgb);
    }
  }
  return palette;
}

/** A sheet's inks and markers. frames: [row][col], each { inks, marks } round the middle of a ROOM; shade(x, y): whether the shadow marks it. */
function layOut(frames, w, h, above, shade) {
  const cols = frames[0].length, sheet = new Uint8Array(w * cols * h * ROWS), offsets = blankSheet(w * cols, h * ROWS), shadow = blankSheet(w * cols, h * ROWS);
  frames.forEach((line, row) =>
    line.forEach(({ inks, marks }, col) => {
      const at = (x, y) => (row * h + y) * w * cols + col * w + x, left = ROOM / 2 - w / 2, top = ROOM / 2 - above;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          sheet[at(x, y)] = inks[(y + top) * ROOM + x + left];
          if (shade(x - w / 2, y - above)) shadow.data.set([0, 255, 0, 255], at(x, y) * 4);
        }
      for (const [mark, x, y] of marks) offsets.data.set([...MARK_COLOURS[mark], 255], at(x - left, y - top) * 4);
    }),
  );
  return { w, h, cols, sheet, offsets, shadow };
}

/** The Fly sheet: all frames cut to one size, with the shadow's centre in the same place of each. seats: [row][col], in px of the frame. */
function drawFly() {
  const frames = Array.from({ length: ROWS }, (_, row) => Array.from({ length: FRAMES }, (__, col) => drawFrame(row, (2 * Math.PI * (col + FIRST)) / FRAMES)));
  let half = 0, above = 0, below = PB_RQ_LIFT + 8;
  for (const { inks } of frames.flat())
    inks.forEach((ink, i) => {
      if (!ink) return;
      half = Math.max(half, Math.abs((i % ROOM) - ROOM / 2) + 2);
      above = Math.max(above, ROOM / 2 - Math.floor(i / ROOM) + 2), below = Math.max(below, Math.floor(i / ROOM) - ROOM / 2 + 3);
    });
  const w = Math.ceil(half / 4) * 8, seats = frames.map((line) => line.map(({ seat: { x, y } }) => [x - ROOM / 2 + w / 2, y - ROOM / 2 + above]));
  return { ...layOut(frames, w, Math.ceil((above + below) / 8) * 8, above, (x, y) => Math.hypot(x / 12, (y - PB_RQ_LIFT) / 6) <= 1), seats };
}

/** Writes the seats into the Adventure's list of them: [x, y, x0, x1], x0 to x1 the stretch of back; facing the viewer, the front lies over the rider. */
function writeSeats({ w, h, cols, seats }) {
  const file = path.join(PUBLIC, 'adventure/rideanchors.json'), text = fs.readFileSync(file, 'utf8');
  const rows = Object.fromEntries([0, 2, 4, 6].map((row) => [row, seats[row].map(([x, y]) => [x, y, x - 4, x + 4, ...(row ? [] : [y, 0, w - 1])])]));
  const entry = { status: 'fixed', kind: 'air', anim: 'Fly', w, h, frames: cols, faces: { down: 0, right: 2, up: 4, left: 6 }, note: 'made by tools/sprites/rayquaza-flight.js', rows };
  const own = text.replace(/ *"rayquaza:Fly": .*\r?\n/, ''), next = '    "rayquaza:Walk": ';
  if (own.split(next).length !== 2) throw new Error(`${file}: "rayquaza:Walk" not found once`);
  fs.writeFileSync(file, own.replace(next, `    "rayquaza:Fly": ${JSON.stringify(entry)},${text.includes('\r\n') ? '\r\n' : '\n'}${next}`));
}

/** The Front sheet: the three fronts, and the palette. */
function drawFronts() {
  const frames = Array.from({ length: ROWS }, (_, row) =>
    [0, 1, 2, 3].map((frame) => {
      const inks = new Uint8Array(ROOM * ROOM), { pixels, marks } = FRONTS[frame]?.[row] || { pixels: [], marks: [] };
      for (const [x, y, ink] of pixels) inks[(ROOM / 2 + y) * ROOM + ROOM / 2 + x] = ink;
      if (frame === 3) for (const ink of Object.values(PB_RQ_INK)) inks[(ROOM / 2 - 46) * ROOM + ROOM / 2 - 56 + 4 * ink] = ink; // 4 px apart, 4 px down
      return { inks, marks: marks.map(([mark, x, y]) => [mark, x + ROOM / 2, y + ROOM / 2]) };
    }),
  );
  return layOut(frames, 112, 96, 50, (x, y) => x === 0 && y === 0);
}

if (require.main === module) {
  const sheets = { Fly: drawFly(), Front: drawFronts() }, ticks = { Fly: PB_RQ_FLIES.ticks / FRAMES, Front: 1 };
  writeSeats(sheets.Fly);
  for (const version of VERSIONS) {
    const palette = paletteOf(version);
    for (const name of version.anims) {
      const { w, h, cols, sheet, offsets, shadow } = sheets[name];
      const entry = { w, h, durations: Array(cols).fill(ticks[name]), rush: null, hit: null, ret: null, file: `${name}-Anim.png` }, img = blankSheet(w * cols, h * ROWS);
      sheet.forEach((ink, i) => ink && img.data.set(palette[ink - 1], i * 4));
      if (version.shiny) {
        writePng(sheetFile(version, name), bakeSheet(img, w, h));
        editJson(path.join(PUBLIC, `baked2/shiny/${version.dex}.json`), (all) => (all[name] = { offs: markerGrid(offsets, w, h), shad: markerGrid(shadow, w, h) }));
        continue;
      }
      const dir = path.join(PUBLIC, 'assets/sprites', version.dex);
      writePng(path.join(dir, `${name}-Anim.png`), img);
      writePng(path.join(dir, `${name}-Offsets.png`), offsets);
      writePng(path.join(dir, `${name}-Shadow.png`), shadow);
      addToAnimData(path.join(dir, 'AnimData.xml'), name, entry);
      editJsonEntry(path.join(PUBLIC, version.table), version.dex, (species) => (species.anims[name] = entry));
    }
    console.log(`${version.shiny ? 'shiny ' : ''}${version.dex}: ${version.anims.map((name) => `${name} ${sheets[name].cols} x ${sheets[name].w} x ${sheets[name].h}`).join(', ')}`);
  }
}

module.exports = { drawFly, drawFronts };
