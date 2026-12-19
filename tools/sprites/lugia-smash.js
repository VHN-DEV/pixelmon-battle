// Builds Lugia's poses for its basic attacks and its own moves (engine patches 21-lugia-moves and 24-basic-attacks) from
// XxAlexsmashxX's Smash-style sheet "Lugia - Sprite sheet - Credits desc" (deviantart.com/xxalexsmashxx; kept in docs/battle, not in
// git; its credits point to the Pokémon Mystery Dungeon: Explorers of Time/Darkness sheet on The Spriters Resource). Lugia (0249) and
// its Shadow skin (0249-0001) keep their PMD sheets for everything else; the engine adds these poses to them as it loads them
// (engine patch 25-sheet-art). How to do the same for another Pokémon: docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/<dex>/<Pose>.png and its markers in public/baked2/<dex>.json, <dex>: 0249s and 0249-0001s
//   public/baked2/shiny/0249s/<Pose>.png and public/baked2/shiny/0249s.json
//   the poses' table: public/adventure/anims.json, 0249s and 0249-0001s
//
// A sheet has the engine's 8 directions down and the frames across. Most poses are drawn from the side only: those serve DownRight and
// Right, mirrored for Left and DownLeft, while Down, UpRight, Up and UpLeft show PMD Lugia's own frames (`pmd`). The large flying
// poses come seen from the front and from behind (`front`, `back`), and serve all eight. A pose facing the viewer is the same in all.
// Baked as the engine bakes a sheet: each frame's edge cleared, then a 1 px outline of rgb(26,16,24) round the body (not round the
// trails, ice, earth and water drawn with it).
// Markers: head at the front of the eye mask (from behind: the top of the head), center and centroid at the pose's centroid, the wings
// (rh, lh) at its front-most point halfway down and that point mirrored, the ground (shad) under the centroid at the foot line.
//
// Run from the repository root: node tools/sprites/lugia-smash.js   (it writes all of the above again each time)
const fs = require('node:fs');
const path = require('node:path');
const { readPng, writePng } = require('./png');
const { shrink } = require('./sheets');
const { LARGE_SCALE, learnColours } = require('./lugia-smash-colours');

const ROOT = path.resolve(__dirname, '..', '..');
const SHEET = path.join(ROOT, 'docs/battle/lugia_sprite_sheet_credits_desc_by_xxalexsmashxx_dllcj7b.png');
const PMD_DEX = '0249'; // the sheets the PMD rows come from
/** What is written: the look (learnColours), the dex its sheets are kept under, whether as that dex's shiny. */
const OUTPUTS = [
  { look: 'normal', dex: '0249s' },
  { look: 'shiny', dex: '0249s', shiny: true },
  { look: 'shadow', dex: '0249-0001s' },
];
const BACKGROUND = '145,142,255';
const EYE_MASK = '48,56,136';
const GUST = new Set(['181,239,255', '41,209,224', '223,255,255']); // drawn into the blowing poses: the moves draw their own
const PALE = '233,241,245'; // the large poses' light edge; in the others the white of a trail or of spray
const OUTLINE = [26, 16, 24];
const LIFT = 8; // how far above the ground a flying pose's foot line is
const ROWS = ['Down', 'DownRight', 'Right', 'UpRight', 'Up', 'UpLeft', 'Left', 'DownLeft'];
const FROM_BEHIND = new Set(['UpRight', 'Up', 'UpLeft']);
const PMD_ROWS = new Set(['Down', 'UpRight', 'Up', 'UpLeft']);
const isMirrored = (row) => row >= 4; // Up, UpLeft, Left, DownLeft
const PMD_MARKERS = JSON.parse(fs.readFileSync(path.join(ROOT, `public/baked2/shiny/${PMD_DEX}.json`), 'utf8')); // (the normal sheets' too)

// The poses, [x, y, w, h] on the sheet, under the sheet's own headings. `base`: the y of the ground under a row that leaves it (a pose
// without one stands on its own lowest pixel); `left`: they face left.
const at = (base, boxes, more) => ({ base, boxes, ...more });
const HIT = [[34, 390, 40, 56], [78, 401, 49, 45], [131, 401, 82, 45], [217, 401, 82, 45], [303, 400, 80, 46], [388, 400, 58, 46], [450, 392, 74, 54], [528, 392, 48, 54], [581, 392, 49, 54], [644, 388, 74, 58]]; // "Attacks"
const WINGS = [...HIT, [721, 399, 71, 47], [796, 399, 69, 47], [869, 399, 70, 47]]; // ... whole: three wing blows, down, up and over
const SPIN = [[255, 483, 60, 57], [319, 481, 51, 58], [376, 476, 43, 60], [424, 481, 60, 52], [489, 486, 59, 52]];
const SOMERSAULT = [[34, 492, 65, 46], [103, 499, 72, 38], [179, 500, 72, 38], ...SPIN, [553, 492, 54, 50], [611, 499, 72, 38]]; // "Attacks (Aerial)"
const TAIL_SWEEP = [[34, 687, 57, 46], [97, 690, 43, 45], [146, 687, 60, 54], [214, 689, 33, 51], [257, 690, 62, 53], [327, 691, 79, 48], [417, 667, 77, 71], [516, 683, 64, 54], [593, 692, 57, 46]]; // "(Tilt)"
const TAIL_THRUST = [[32, 856, 63, 47], [100, 856, 57, 44], [166, 857, 43, 45], [213, 856, 60, 52], [281, 856, 33, 51], [323, 857, 62, 53], [395, 858, 79, 48], [481, 857, 91, 47], [581, 833, 77, 71], [683, 849, 62, 54]]; // "(Tilt) (Aerial)", its Dragon Tail: the tail strikes behind it
const HEAD_WHIP = [[36, 1154, 52, 25], [94, 1151, 49, 28], [148, 1143, 45, 36], [199, 1111, 60, 67], [266, 1112, 63, 63], [338, 1115, 61, 61], [409, 1121, 52, 56], [471, 1124, 52, 51], [531, 1153, 65, 26], [603, 1142, 60, 38]]; // "(Up Tilt)"
const LOW_HEADBUTT = [[35, 1438, 52, 25], [91, 1435, 49, 28], [145, 1427, 45, 36], [196, 1422, 87, 41], [289, 1421, 83, 42], [379, 1434, 83, 29], [468, 1432, 87, 31], [560, 1439, 60, 24]]; // "(Down Tilt)", its Zen Headbutt
const TAIL_DROP = [[31, 1512, 72, 38], [108, 1497, 51, 58], [165, 1497, 60, 52], [230, 1497, 62, 57], [297, 1508, 55, 56], [356, 1515, 64, 40]]; // "Down + A (Aerial)"
const ROLL = [[37, 2015, 43, 60], [85, 2020, 60, 52], [150, 2025, 59, 52], [214, 2031, 54, 54]]; // "Other moves (Rolling)"
const LEAP = [[35, 1354, 63, 33], [103, 1331, 66, 53], [177, 1327, 62, 54], [246, 1325, 58, 50], [311, 1322, 59, 45]]; // crouch, then up
const ICE_SLAM = at(1387, [...LEAP, [402, 1338, 95, 49], [503, 1334, 92, 53], [606, 1343, 91, 45], [707, 1350, 67, 37], [810, 1350, 62, 37]]); // "Down + A": it comes down in a burst of ice
const GROUND_SLAM = at(1212, [[1980, 1179, 63, 33], [2048, 1156, 66, 53], [2122, 1152, 62, 54], [2191, 1150, 58, 50], [2256, 1147, 59, 45], [2322, 1166, 95, 46], [2422, 1168, 92, 44], [2520, 1168, 87, 44], [2614, 1175, 62, 37], [2706, 1174, 62, 37]]); // "Down Smash": ... breaking the ground
const BLOW = [[34, 573, 39, 60], [81, 577, 49, 54], [142, 589, 68, 47], [285, 589, 68, 47], [427, 589, 68, 47], [575, 589, 68, 47], [710, 589, 68, 47], [852, 589, 70, 47]]; // "Left/Right Smash"
const AIR_BLOW = [[34, 766, 49, 54], [748, 778, 70, 47]]; // "(Aerial)": rearing back, then its neck stretched out (the breath is an effect)
const PILLAR = [[37, 1031, 55, 52], [97, 1040, 33, 43], [207, 1028, 70, 55], [566, 1029, 70, 54], [786, 1033, 79, 50]]; // "Up + A", without its water
const HALO = [[35, 1248, 63, 45], [654, 1234, 64, 59]]; // "(Aerial)" under it, without its rings
const DARK_CAST = [[36, 1828, 40, 56], [80, 1839, 49, 45], [133, 1839, 82, 45], [219, 1839, 82, 45], [305, 1838, 80, 46], [390, 1838, 58, 46]]; // "(B + Down)"
const PSY_CAST = [[33, 2139, 40, 56], [77, 2150, 49, 45], [130, 2150, 82, 45], [216, 2150, 82, 45], [302, 2149, 80, 46], [387, 2149, 58, 46]]; // "Grab (Telekinesis)"
const TAUNT = [[33, 2320, 39, 60], [80, 2321, 63, 56], [148, 2334, 60, 46], [214, 2335, 63, 45]]; // "Taunt": roaring, beak open
const RISE_SPIN = at(1813, [[33, 1768, 63, 45], [102, 1751, 39, 60], [149, 1754, 49, 54], [203, 1754, 42, 58], [254, 1755, 30, 60], [291, 1751, 42, 58], [338, 1751, 49, 54], [395, 1748, 39, 60], [439, 1749, 33, 59], [478, 1752, 70, 53]]); // "(B + Up)"
const GUARD = [[676, 2026, 63, 45]]; // "(Guarding)", without its panel
const WIN = [[33, 2470, 55, 52], [93, 2479, 33, 43], [130, 2467, 70, 55], [208, 2472, 79, 50]];
// The large poses, cut down to PMD Lugia's size (LARGE_SCALE), right of the page and under "Final Smash": wings beating, wings crossed
// then thrown open with a roar, gliding, and spinning upwards wrapped in water, seen from above.
const FLAP = {
  front: at(1617, [[2683, 1522, 93, 95], [2305, 1533, 103, 86], [2421, 1557, 102, 74], [2555, 1558, 124, 76]]),
  back: at(1872, [[2688, 1776, 91, 94], [2299, 1784, 102, 96], [2416, 1783, 96, 99], [2530, 1784, 119, 87]], { left: true }),
};
const FINAL_SMASH = {
  front: at(2912, [[32, 2815, 93, 95], [136, 2836, 77, 81], [218, 2838, 77, 81], [303, 2837, 89, 78], [399, 2820, 87, 93], [506, 2821, 84, 93], [603, 2824, 90, 94]]),
  back: at(2266, [[2686, 2171, 91, 94], [2596, 2180, 83, 86], [2505, 2178, 82, 88], [2416, 2179, 83, 86], [2319, 2151, 94, 115], [2228, 2156, 88, 115], [2116, 2160, 89, 109]], { left: true }),
};
const GLIDE = {
  front: at(2503, [[2038, 2440, 115, 63], [2169, 2441, 114, 62], [2298, 2440, 115, 63], [2420, 2442, 114, 62], [2540, 2440, 114, 63], [2661, 2441, 115, 62]]),
  back: at(2592, [[2043, 2512, 112, 82], [2171, 2513, 114, 77], [2303, 2512, 112, 80], [2425, 2514, 109, 81], [2542, 2512, 114, 78], [2666, 2513, 112, 79]]),
};
const SPIRAL = at(2130, [[1608, 1997, 65, 132], [1690, 1995, 64, 132], [1761, 1997, 66, 132], [1843, 1997, 67, 133], [1916, 1995, 64, 134], [1985, 1997, 66, 133]]);
/** Poses of a row of the sheet in another order, or some again. */
const pick = (row, order) => (Array.isArray(row) ? order.map((i) => row[i]) : { ...row, boxes: order.map((i) => row.boxes[i]) });
const pickBoth = ({ front, back }, order) => ({ front: pick(front, order), back: pick(back, order) });

// Each pose sheet the engine gets. One of: `side` (a row drawn from the side) with `pmd` (the PMD anim and frames its other rows
// take, or none: then all its rows are the side pose), `viewer` (facing the viewer, the same every way) or `front` and `back`. ticks: how long each frame lasts; hit: the frame it
// strikes on (the basic attacks' hits are in patch 24); flying: drawn LIFT above the ground; turned: the poses strike to the left;
// large: PALE is the body's; clean: the sparkles round the body are dropped (the moves draw their own).
const POSES = {
  // basic attacks and quick moves (patch 24-basic-attacks)
  WingCombo: { side: WINGS, ticks: [3, 3, 3, 2, 2, 3, 3, 3, 2, 3, 3, 2, 3], hit: 2, pmd: { anim: 'Attack', frames: [0, 1, 3, 5, 9, 1, 3, 5, 9, 2, 4, 5, 9] } },
  Somersault: { side: SOMERSAULT, ticks: [2, 2, 2, 2, 2, 2, 2, 2, 2, 3], hit: 3, flying: true, pmd: { anim: 'Swing', frames: [0, 1, 2, 3, 4, 5, 6, 7, 8, 8] } },
  TailSweep: { side: TAIL_SWEEP, ticks: [3, 2, 2, 2, 2, 3, 3, 3, 3], hit: 5, pmd: { anim: 'Swing', frames: [0, 0, 1, 2, 3, 4, 5, 6, 8] } },
  TailThrust: { side: TAIL_THRUST, ticks: [2, 2, 2, 2, 2, 2, 2, 4, 3, 3], hit: 7, flying: true, turned: true, pmd: { anim: 'Swing', frames: [0, 0, 1, 2, 2, 3, 3, 4, 5, 8] } },
  HeadWhip: { side: HEAD_WHIP, ticks: [2, 2, 2, 3, 2, 3, 2, 2, 3, 3], hit: 3, pmd: { anim: 'Shoot', frames: [0, 0, 1, 2, 3, 4, 5, 6, 10, 10] } },
  LowHeadbutt: { side: LOW_HEADBUTT, ticks: [2, 2, 2, 4, 3, 2, 2, 3], hit: 3, pmd: { anim: 'Shoot', frames: [0, 0, 1, 2, 3, 4, 5, 10] } },
  TailDrop: { side: TAIL_DROP, ticks: [3, 3, 2, 3, 3, 3], hit: 3, flying: true, pmd: { anim: 'Swing', frames: [0, 2, 3, 4, 6, 8] } },
  IceSlam: { side: ICE_SLAM, ticks: [3, 2, 2, 2, 3, 5, 4, 4, 3, 3], hit: 5 },
  AirBlow: { side: pick(AIR_BLOW, [0, 1, 1]), ticks: [8, 16, 5], hit: 1, flying: true, pmd: { anim: 'Shoot', frames: [1, 3, 10] } },
  Roll: { side: ROLL, ticks: [3, 3, 3, 3], flying: true, pmd: { anim: 'Swing', frames: [0, 2, 4, 6] } },
  Glide: { ...GLIDE, ticks: [4, 4, 4, 4, 4, 4], flying: true, large: true },
  // its moves (patch 21-lugia-moves)
  Blow: { side: pick(BLOW, [0, 1, 2, 3, 4, 5, 6, 7]), ticks: [4, 20, 4, 4, 4, 4, 4, 4], hit: 2, pmd: { anim: 'Shoot', frames: [0, 1, 2, 3, 4, 5, 6, 10] } },
  SeaPillar: { viewer: pick(PILLAR, [0, 1, 2, 3, 4]), ticks: [5, 14, 6, 40, 8], hit: 3 },
  DarkCast: { side: DARK_CAST, ticks: [4, 8, 4, 4, 5, 5], hit: 2, pmd: { anim: 'Attack', frames: [0, 1, 3, 4, 5, 9] } },
  PsyCast: { side: PSY_CAST, ticks: [4, 8, 4, 4, 5, 5], hit: 2, pmd: { anim: 'Attack', frames: [0, 1, 3, 4, 5, 9] } },
  Howl: { side: pick(TAUNT, [0, 1, 2, 1, 3]), ticks: [10, 5, 5, 5, 6], hit: 1, pmd: { anim: 'Shoot', frames: [1, 2, 3, 4, 10] } },
  Halo: { side: HALO, ticks: [4, 40], hit: 1, pmd: { anim: 'Charge', frames: [0, 4] } },
  Guard: { side: GUARD, ticks: [30], pmd: { anim: 'Idle', frames: [0] } },
  GroundSlam: { side: GROUND_SLAM, ticks: [6, 2, 2, 2, 4, 5, 5, 5, 3, 3], hit: 5 },
  RiseSpin: { side: RISE_SPIN, ticks: [4, 3, 2, 2, 2, 2, 2, 2, 3, 4], pmd: { anim: 'Rotate', frames: [0, 1, 2, 3, 4, 5, 6, 7, 8, 8] } },
  Flap: { ...FLAP, ticks: [5, 4, 3, 5], flying: true, large: true },
  FinalSmash: { ...FINAL_SMASH, ticks: [6, 8, 8, 8, 3, 3, 3], hit: 4, flying: true, large: true, clean: true },
  Spiral: { viewer: SPIRAL, ticks: [2, 2, 2, 2, 2, 2], large: true, fromAbove: true },
  Win: { viewer: WIN, ticks: [10, 12, 24, 30] },
};

const sheet = readPng(SHEET);
const colourAt = (x, y) => {
  const o = (y * sheet.width + x) * 4;
  return `${sheet.data[o]},${sheet.data[o + 1]},${sheet.data[o + 2]}`;
};
const quarter = (v) => Math.round(v * 4) / 4;
const bodyColours = learnColours('normal'); // the colours of Lugia itself; any other is an effect's

/** Clears the drawings of `pose` (px, w, h) that are not joined to its largest one. */
function keepLargest({ px, w, h }) {
  const part = new Int32Array(w * h), sizes = [0];
  for (let start = 0; start < w * h; start++) {
    if (part[start] || !px[start * 4 + 3]) continue;
    const id = sizes.length, queue = [start];
    let size = 0;
    part[start] = id;
    while (queue.length) {
      const i = queue.pop(), x = i % w, y = (i - x) / w;
      size++;
      for (let yy = Math.max(0, y - 1); yy <= Math.min(h - 1, y + 1); yy++)
        for (let xx = Math.max(0, x - 1); xx <= Math.min(w - 1, x + 1); xx++) {
          const n = yy * w + xx;
          if (!part[n] && px[n * 4 + 3]) (part[n] = id), queue.push(n);
        }
    }
    sizes.push(size);
  }
  const largest = sizes.indexOf(Math.max(...sizes));
  part.forEach((id, i) => id !== largest && px.fill(0, i * 4, i * 4 + 4));
}

/**
 * A pose cut from the sheet: its pixels, which of them are the body's, its centroid, head and wing points, and how far its lowest
 * pixel is above the ground (`rise`, negative below it).
 */
function cutPose([x0, y0, w, h], { base = y0 + h, left = false, behind = false, large = false, clean = false }) {
  let px = new Uint8Array(w * h * 4), rise = base - (y0 + h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let colour = colourAt(x0 + x, y0 + y);
      if (colour === BACKGROUND || GUST.has(colour)) continue;
      if (large && colour === PALE) colour = '248,248,248';
      px.set([...colour.split(',').map(Number), 255], (y * w + x) * 4);
    }
  if (clean) keepLargest({ px, w, h });
  if (large) ({ px, w, h } = shrink({ px, w, h }, LARGE_SCALE)), (rise = Math.round(rise * LARGE_SCALE));
  const body = new Uint8Array(w * h), mask = [], top = [];
  let sumX = 0, sumY = 0, count = 0, wing = null;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4, colour = `${px[o]},${px[o + 1]},${px[o + 2]}`;
      if (!px[o + 3] || !bodyColours.has(colour)) continue;
      body[y * w + x] = 1;
      sumX += x;
      sumY += y;
      count++;
      if (colour === EYE_MASK) mask.push([x, y]);
      const ahead = left ? -x : x;
      if (y >= h * 0.35 && y <= h * 0.65 && (!wing || ahead > (left ? -wing.x : wing.x))) wing = { x, y };
      if (top.length < 12 && (behind === 'above' || (left ? x < w * 0.5 : x > w * 0.5))) top.push([x, y]); // from behind: the head is the top of that half
    }
  const front = Math.max(...mask.map(([x]) => x)), eye = behind ? top : mask.filter(([x]) => x >= front - 6);
  if (!eye.length) throw new Error(`pose ${[x0, y0]}: no head found`);
  const mean = (i) => eye.reduce((sum, p) => sum + p[i], 0) / eye.length;
  return { w, h, px, body, left, rise, centroid: { x: sumX / count, y: sumY / count }, head: { x: mean(0), y: mean(1) + (behind ? 4 : 0) }, wing };
}

/** The engine's bake of one cell: its edge cleared, then every clear pixel next to one of the body (4 ways) painted OUTLINE. */
function bakeCell(img, isBody, cx, cy, w, h) {
  const index = (x, y) => (cy + y) * img.width + cx + x;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!x || !y || x === w - 1 || y === h - 1) img.data.fill(0, index(x, y) * 4, index(x, y) * 4 + 4);
  const body = (x, y) => x >= 0 && y >= 0 && x < w && y < h && isBody[index(x, y)] && img.data[index(x, y) * 4 + 3] > 0;
  const edge = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (!img.data[index(x, y) * 4 + 3] && (body(x - 1, y) || body(x + 1, y) || body(x, y - 1) || body(x, y + 1))) edge.push(index(x, y) * 4);
  for (const o of edge) img.data.set([...OUTLINE, 255], o);
}

/** Every {x, y} point of a marker entry, moved by (dx, dy). */
const moveMarkers = (entry, dx, dy) => Object.fromEntries(Object.entries(entry).map(([key, p]) => [key, p && { x: p.x + dx, y: p.y + dy }]));

/** A pose sheet (frames across, the 8 directions down) in the sheet's own colours, its cell size and its markers. */
function buildPose(name, spec) {
  const { ticks, flying = false, turned = false, large = false, clean = false, fromAbove = false, pmd: pmdSource } = spec;
  const cut = (row, behind) => (Array.isArray(row) ? row : row.boxes).map((box) => cutPose(box, { base: row.base, left: row.left, behind, large, clean }));
  const sideways = cut(spec.side || spec.viewer || spec.front, fromAbove && 'above'), behind = spec.back && cut(spec.back, 'back');
  for (const row of [sideways, behind, pmdSource?.frames]) if (row && row.length !== ticks.length) throw new Error(`${name}: ${row.length} poses for ${ticks.length} frames`);
  const source = pmdSource && table[pmdSource.anim], pmd = source && readPng(path.join(ROOT, `public/assets/sprites/${PMD_DEX}/${source.file}`));
  // a cell that holds every pose, its centroid on the middle, the foot line 3 px from the bottom (as PMD's), and PMD's cell
  const lift = flying ? LIFT : 0, all = [...sideways, ...(behind || [])];
  const below = Math.max(0, ...all.map((p) => -p.rise - lift));
  const even = (v) => 2 * Math.ceil(v / 2);
  const w = even(Math.max(source?.w || 0, ...all.map((p) => 2 * Math.max(p.centroid.x, p.w - p.centroid.x) + 6)));
  const h = even(Math.max(source?.h || 0, ...all.map((p) => p.h + p.rise + lift + below + 6)));
  const ground = h - 3 - below;
  const img = { width: w * ticks.length, height: h * ROWS.length, data: new Uint8Array(w * ticks.length * h * ROWS.length * 4) };
  const isBody = new Uint8Array(img.width * img.height), offs = [], shad = [];
  ROWS.forEach((direction, row) => {
    offs.push([]);
    shad.push([]);
    ticks.forEach((_, col) => {
      if (pmd && PMD_ROWS.has(direction)) {
        const from = pmdSource.frames[col], marks = PMD_MARKERS[source.file.replace('-Anim.png', '')];
        const dx = Math.round((w - source.w) / 2), dy = h - source.h - Math.max(0, Math.round((h - source.h) / 2));
        for (let y = 0; y < source.h; y++)
          for (let x = 0; x < source.w; x++) {
            const s = ((row * source.h + y) * pmd.width + from * source.w + x) * 4, i = (row * h + y + dy) * img.width + col * w + x + dx;
            if (!pmd.data[s + 3]) continue;
            img.data.set([pmd.data[s] & 0xf8, pmd.data[s + 1] & 0xf8, pmd.data[s + 2] & 0xf8, 255], i * 4);
            isBody[i] = 1;
          }
        bakeCell(img, isBody, col * w, row * h, w, h);
        offs[row].push(moveMarkers(marks.offs[row][from], dx, dy));
        shad[row].push(moveMarkers(marks.shad[row][from], dx, dy));
        return;
      }
      const pose = (behind && FROM_BEHIND.has(direction) ? behind : sideways)[col];
      const mirror = !spec.viewer && (isMirrored(row) !== turned) !== pose.left;
      const top = ground - lift - pose.rise - pose.h, left = Math.round(w / 2 - pose.centroid.x);
      for (let y = 0; y < pose.h; y++)
        for (let x = 0; x < pose.w; x++) {
          const s = y * pose.w + x;
          if (!pose.px[s * 4 + 3]) continue;
          const i = (row * h + top + y) * img.width + col * w + (mirror ? w - 1 - (left + x) : left + x);
          img.data.set(pose.px.subarray(s * 4, s * 4 + 4), i * 4);
          isBody[i] = pose.body[s];
        }
      bakeCell(img, isBody, col * w, row * h, w, h);
      const place = (p) => ({ x: quarter(mirror ? w - 1 - (left + p.x) : left + p.x), y: quarter(top + p.y) });
      const centroid = place(pose.centroid), wing = place(pose.wing);
      offs[row].push({ head: place(pose.head), center: centroid, lh: { x: quarter(2 * centroid.x - wing.x), y: wing.y }, rh: wing, centroid });
      shad[row].push({ centroid: { x: centroid.x, y: ground } });
    });
  });
  return { img, w, h, markers: { offs, shad } };
}

/** `img` with each body colour of the sheet in the look's. */
function recolour(img, colours) {
  const out = { ...img, data: Uint8Array.from(img.data) };
  for (let o = 0; o < out.data.length; o += 4) {
    const to = out.data[o + 3] && colours.get(`${out.data[o]},${out.data[o + 1]},${out.data[o + 2]}`);
    if (to) out.data.set(to, o);
  }
  return out;
}

const lugia = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/assets/sprites/anims.json'), 'utf8'))[PMD_DEX], table = lugia.anims;
const built = Object.entries(POSES).map(([name, spec]) => ({ name, ...buildPose(name, spec), durations: spec.ticks, hit: spec.hit ?? null }));
const markers = JSON.stringify(Object.fromEntries(built.map(({ name, markers: m }) => [name, m])));
const anims = Object.fromEntries(built.map(({ name, w, h, durations, hit }) => [name, { w, h, durations, rush: null, hit, ret: null, file: `${name}-Anim.png` }]));
const ANIMS_FILE = path.join(ROOT, 'public/adventure/anims.json');
const tables = JSON.parse(fs.readFileSync(ANIMS_FILE, 'utf8'));
for (const { look, dex, shiny } of OUTPUTS) {
  const folder = path.join(ROOT, 'public/baked2', shiny ? 'shiny' : '', dex), colours = learnColours(look);
  fs.rmSync(folder, { recursive: true, force: true });
  fs.mkdirSync(folder, { recursive: true });
  for (const { name, img } of built) writePng(path.join(folder, `${name}.png`), recolour(img, colours));
  fs.writeFileSync(`${folder}.json`, markers);
  tables[dex] = { ...lugia, anims };
}
fs.writeFileSync(ANIMS_FILE, JSON.stringify(tables));
console.log(built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
