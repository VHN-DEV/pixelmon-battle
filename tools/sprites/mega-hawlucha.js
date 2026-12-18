// Builds the battle animations Mega Hawlucha (0701-0001) has no sheets of: Attack (and Strike, its copy), Kick, Charge, Shoot, Hop,
// Hurt and Sleep. Nobody has drawn them yet, so they are made the way Hawlucha's artist made Hawlucha's (baked2/0701), out of Mega
// Hawlucha's own Idle frames: standing, wings raised, and those turned in the air for the headfirst dive and the feet-first kick.
// Where the body is in every frame, the timing, the kick's burst and the sweat drops are Hawlucha's own.
//
//   normal: assets/sprites/0701-0001/<Anim>-Anim / -Offsets / -Shadow.png, AnimData.xml and the entry in adventure/anims.json
//   shiny: baked2/shiny/0701-0001/<Anim>.png and its markers in baked2/shiny/0701-0001.json
//
// Run from the repository root: node tools/sprites/mega-hawlucha.js   (it writes all of the above again each time)
const fs = require('node:fs');
const path = require('node:path');
const { readPng, writePng } = require('./png');
const { ROWS, blankSheet, readMarkers, markerGrid, bakeSheet, editJson, editJsonEntry, addToAnimData } = require('./sheets');

const DEX = '0701-0001', BASE = '0701';
const PUBLIC = path.resolve(__dirname, '..', '..', 'public');
const sprites = (file) => path.join(PUBLIC, 'assets/sprites', DEX, file);
const shiny = (file) => path.join(PUBLIC, 'baked2/shiny', DEX, file);
const baked = (file) => path.join(PUBLIC, 'baked2', file);

const baseAnims = JSON.parse(fs.readFileSync(path.join(PUBLIC, 'assets/sprites/anims.json'), 'utf8'))[BASE].anims;
const baseMarkers = JSON.parse(fs.readFileSync(baked(`${BASE}.json`), 'utf8'));
const IDLE = { w: 48, h: 56 };
const idle = { normal: readPng(sprites('Idle-Anim.png')), shiny: readPng(shiny('Idle.png')), offsets: readPng(sprites('Idle-Offsets.png')), shadow: readPng(sprites('Idle-Shadow.png')) };

// ---------- poses: Idle frames, turned and cut ----------

const UP = 4, DOWN = 0; // rows of a sheet
const stand = (row) => ({ col: 0, row });
const raised = (row) => ({ col: 1, row });
// Drawing back for a shot, then throwing it. From the side it is the standing frame that leans forward, the raised one that holds back.
const isSideways = (row) => row % 4 === 2;
const crouch = (row) => ({ col: isSideways(row) ? 1 : 0, row, cut: 2 });
const thrust = (row) => ({ col: isSideways(row) ? 0 : 1, row });
const dive = (row) => ({ col: 1, row: UP, turn: 180 - 45 * row }); // seen from behind, its head towards the foe
// seen from the front, its feet towards the foe: a little aslant when they point straight down, from behind when it kicks upwards
const kick = (row) => (row === UP ? raised(UP) : { col: 1, row: DOWN, turn: row === DOWN ? -25 : -45 * row });
const asleep = (cut) => () => ({ col: 0, row: DOWN, cut }); // sunk down, its head bowed and its wings on the ground (the mask hides its eyes)

const times = (n, pose) => Array(n).fill(pose);
// What Hawlucha does in the same frames. `follow`: the base animation whose body positions are taken (Charge and Shoot: at rest).
// `move`: the body's shift in a frame, towards the foe (Shoot) or sideways (Charge's trembling).
const ANIMS = {
  Attack: { follow: 'Attack', poses: [stand, ...times(3, raised), ...times(8, dive), ...times(2, stand)] },
  Kick: { follow: 'Kick', poses: [stand, ...times(2, raised), ...times(7, kick), ...times(2, raised), stand], burst: 4 },
  Charge: { poses: times(10, crouch), move: (i) => [i % 2, 0] },
  Shoot: { poses: [...times(6, crouch), ...times(4, thrust)], move: (i, ahead) => (i < 6 ? [i % 2, 0] : ahead.map((v) => v * [2, 3, 3, 2][i - 6])) },
  Hop: { follow: 'Hop', poses: [stand, ...times(8, raised), stand] },
  Hurt: { follow: 'Hurt', poses: times(2, raised), drops: true },
  Sleep: { poses: [asleep(4), asleep(5)], rows: 1 }, // one direction, as every Sleep sheet
};
const AHEAD = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]]; // towards the foe, by row
const PAD = 8; // Mega Hawlucha is a little larger: this much more room on every side than in Hawlucha's frames

/** A frame of Idle as a grid of places in it (index + 1, 0 where it is empty): what turning and cutting move around. */
function idleFrame(col, row) {
  const cells = new Int32Array(IDLE.w * IDLE.h);
  for (let i = 0; i < cells.length; i++) if (idle.normal.data[sheetOffset(idle.normal, IDLE, col, row, i % IDLE.w, (i / IDLE.w) | 0) + 3]) cells[i] = i + 1;
  return { w: IDLE.w, h: IDLE.h, cells };
}
const sheetOffset = (img, { w, h }, col, row, x, y) => ((row * h + y) * img.width + col * w + x) * 4;

/** Scale2x: doubles a frame keeping its edges sharp, `same` telling whether two places have the same colour. */
function doubled({ w, h, cells }, same) {
  const out = new Int32Array(w * h * 4), at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : cells[y * w + x]);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const own = at(x, y), a = at(x, y - 1), b = at(x + 1, y), c = at(x - 1, y), d = at(x, y + 1), o = y * 4 * w + x * 2;
      out[o] = same(c, a) && !same(c, d) && !same(a, b) ? a : own;
      out[o + 1] = same(a, b) && !same(a, c) && !same(b, d) ? b : own;
      out[o + 2 * w] = same(d, c) && !same(d, b) && !same(c, a) ? c : own;
      out[o + 2 * w + 1] = same(b, d) && !same(b, a) && !same(d, c) ? d : own;
    }
  return { w: w * 2, h: h * 2, cells: out };
}

/** The pixels of a pose round its body's middle: [{ x, y, from: place in the Idle frame }], and its markers, both relative to that middle. */
function buildPose({ col, row, turn = 0, cut = 0 }) {
  const markers = readMarkers(idle.offsets, IDLE.w, IDLE.h, col, row), mid = markers.center;
  const angle = (((turn % 360) + 360) % 360) * (Math.PI / 180), cos = Math.cos(angle), sin = Math.sin(angle);
  const colour = (place) => (place ? idle.normal.data.subarray(...[0, 3].map((n) => sheetOffset(idle.normal, IDLE, col, row, (place - 1) % IDLE.w, ((place - 1) / IDLE.w) | 0) + n)).join() : '');
  let frame = idleFrame(col, row), scale = 1;
  if (turn % 90) for (const same = (a, b) => colour(a) === colour(b); scale < 8; scale *= 2) frame = doubled(frame, same); // a slanted turn: from a frame 8 times as large
  const pixels = [], reach = Math.max(IDLE.w, IDLE.h);
  for (let y = -reach; y <= reach; y++)
    for (let x = -reach; x <= reach; x++) {
      const sx = Math.floor((x * cos + y * sin + mid.x + 0.5) * scale + 1e-6), sy = Math.floor((-x * sin + y * cos + mid.y + 0.5) * scale + 1e-6);
      const from = sx < 0 || sy < 0 || sx >= frame.w || sy >= frame.h ? 0 : frame.cells[sy * frame.w + sx];
      if (from) pixels.push({ x, y, from: from - 1 });
    }
  const turned = Object.fromEntries(['head', 'lh', 'rh', 'center'].map((key) => {
    const dx = markers[key].x - mid.x, dy = markers[key].y - mid.y;
    return [key, { x: Math.round(dx * cos - dy * sin), y: Math.round(dx * sin + dy * cos) }];
  }));
  // Sinking down: `cut` rows of pixels taken out of the legs, all the rest that much lower.
  const ground = Math.max(...pixels.map((p) => p.y)), knees = ground - 2, legs = new Set(pixels.filter((p) => p.y > knees).map((p) => p.x));
  const isFoot = (p) => p.y > knees, isCut = (p) => legs.has(p.x) && p.y > knees - cut && !isFoot(p);
  return {
    pixels: cut ? pixels.filter((p) => !isCut(p)).map((p) => (isFoot(p) ? p : { ...p, y: Math.min(p.y + cut, ground) })) : pixels,
    markers: Object.fromEntries(Object.entries(turned).map(([key, p]) => [key, { x: p.x, y: p.y + cut }])),
  };
}

// ---------- Hawlucha's burst and sweat drops, round its body's middle ----------

const baseSheets = {};
/** The colour at (x, y) of a frame of Hawlucha's baked sheet, null where it is empty or the baked outline. */
function basePixel(anim, col, row, x, y) {
  const { w, h } = baseAnims[anim], img = (baseSheets[anim] ??= readPng(baked(`${BASE}/${anim}.png`)));
  if (x < 0 || y < 0 || x >= w || y >= h) return null;
  const o = sheetOffset(img, { w, h }, col, row, x, y), colour = img.data.slice(o, o + 4);
  return colour[3] && colour.subarray(0, 3).join() !== '26,16,24' ? colour : null;
}
function eachBasePixel(anim, col, row, visit) {
  const { w, h } = baseAnims[anim], mid = baseMarkers[anim].offs[row][col].center;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) visit(x, y, basePixel(anim, col, row, x, y), mid);
}

/** The kick's burst: what frame `col` shows in the burst's colours where the next frame, the same pose without it, does not. */
function burstOver(col, row) {
  const BURST = ['255,255,255', '255,255,79', '215,167,39'], next = baseMarkers.Kick.offs[row][col + 1].center, found = [];
  const isBurst = (x, y, mid) => {
    const colour = basePixel('Kick', col, row, x, y);
    return colour && BURST.includes(colour.subarray(0, 3).join()) && basePixel('Kick', col + 1, row, x + next.x - mid.x, y + next.y - mid.y)?.join() !== colour.join();
  };
  eachBasePixel('Kick', col, row, (x, y, colour, mid) => {
    // the body had the burst's very colour in a few places inside it: those have the burst on three sides
    const inside = () => [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => isBurst(x + dx, y + dy, mid)).length >= 3;
    if (isBurst(x, y, mid) || (colour && inside())) found.push({ x: x - mid.x, y: y - mid.y, colour });
  });
  return found;
}

const CREST = 4; // how much further back Mega Hawlucha's head reaches, seen from the side
/** Hurt's sweat drops: the small patches that do not touch the body. */
function sweatDrops(col, row) {
  const left = new Map(), found = [];
  eachBasePixel('Hurt', col, row, (x, y, colour, mid) => colour && left.set(`${x},${y}`, { x: x - mid.x, y: y - mid.y, colour, at: [x, y] }));
  while (left.size) {
    const patch = [], open = [left.keys().next().value];
    while (open.length) {
      const pixel = left.get(open[0]);
      if (left.delete(open.shift())) patch.push(pixel), open.push(...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => `${pixel.at[0] + dx},${pixel.at[1] + dy}`));
    }
    if (patch.length < 20) found.push(...patch.map((p) => (isSideways(row) ? { ...p, x: p.x - AHEAD[row][0] * CREST } : p)));
  }
  return found;
}

// ---------- the sheets ----------

const MARKER_COLOURS = { center: [0, 255, 0, 255], lh: [255, 0, 0, 255], rh: [0, 0, 255, 255], head: [0, 0, 0, 255] };

function build(name, { follow, poses, rows = ROWS, move = () => [0, 0], burst, drops }) {
  const from = follow ? baseAnims[follow] : IDLE, pad = follow ? PAD : PAD / 2;
  const w = from.w + pad * 2, h = from.h + pad * 2, size = [w * poses.length, h * rows];
  const sheets = { normal: blankSheet(...size), shiny: blankSheet(...size), offsets: blankSheet(...size), shadow: blankSheet(...size) };
  for (let row = 0; row < rows; row++)
    poses.forEach((poseOf, i) => {
      const pose = poseOf(row), { pixels, markers } = buildPose(pose);
      const put = (sheet, x, y, rgba) => {
        if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) throw new Error(`${name}: frame ${i}, row ${row} does not fit in ${w}x${h}`);
        sheet.data.set(rgba, ((row * h + y) * sheet.width + i * w + x) * 4);
      };
      // where the body's middle and the shadow's go in this frame
      const at = follow ? baseMarkers[follow].offs[row][i].center : readMarkers(idle.offsets, IDLE.w, IDLE.h, pose.col, pose.row).center;
      const ground = follow ? baseMarkers[follow].shad[row][i].center : readMarkers(idle.shadow, IDLE.w, IDLE.h, 0, row).center;
      const [dx, dy] = move(i, AHEAD[row]), mid = { x: at.x + pad + dx, y: at.y + pad + dy };
      for (const p of pixels)
        for (const look of ['normal', 'shiny']) {
          const o = sheetOffset(idle[look], IDLE, pose.col, pose.row, p.from % IDLE.w, (p.from / IDLE.w) | 0);
          put(sheets[look], mid.x + p.x, mid.y + p.y, idle[look].data.subarray(o, o + 4));
        }
      const over = burst === i ? burstOver(i, row) : drops ? sweatDrops(i, row) : [];
      for (const p of over) for (const look of ['normal', 'shiny']) put(sheets[look], mid.x + p.x, mid.y + p.y, p.colour);
      for (const key of Object.keys(MARKER_COLOURS)) put(sheets.offsets, mid.x + markers[key].x, mid.y + markers[key].y, MARKER_COLOURS[key]);
      const shadowMid = readMarkers(idle.shadow, IDLE.w, IDLE.h, 0, row).center;
      for (let y = 0; y < IDLE.h; y++)
        for (let x = 0; x < IDLE.w; x++) {
          const o = sheetOffset(idle.shadow, IDLE, 0, row, x, y);
          if (idle.shadow.data[o + 3]) put(sheets.shadow, x - shadowMid.x + ground.x + pad, y - shadowMid.y + ground.y + pad, idle.shadow.data.subarray(o, o + 4));
        }
    });

  writePng(sprites(`${name}-Anim.png`), sheets.normal);
  writePng(sprites(`${name}-Offsets.png`), sheets.offsets);
  writePng(sprites(`${name}-Shadow.png`), sheets.shadow);
  writePng(shiny(`${name}.png`), bakeSheet(sheets.shiny, w, h));
  editJson(path.join(PUBLIC, 'baked2/shiny', `${DEX}.json`), (all) => (all[name] = { offs: markerGrid(sheets.offsets, w, h), shad: markerGrid(sheets.shadow, w, h) }));
  const { durations, rush, hit, ret } = baseAnims[name];
  const anim = { w, h, durations, rush, hit, ret, file: `${name}-Anim.png` };
  describe(name, anim);
  if (name === 'Attack') describe('Strike', { ...anim, copyOf: 'Attack' });
  console.log(`${name}: ${poses.length} frames, directions: ${rows}, ${w}x${h}`);
}

/** Lists an animation in the two files that describe Mega Hawlucha's sheets. */
function describe(name, anim) {
  addToAnimData(sprites('AnimData.xml'), name, anim);
  editJsonEntry(path.join(PUBLIC, 'adventure/anims.json'), DEX, (entry) => (entry.anims[name] = anim));
}

for (const [name, spec] of Object.entries(ANIMS)) build(name, spec);
