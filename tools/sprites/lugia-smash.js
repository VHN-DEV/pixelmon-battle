// Builds Lugia's "Smash" skin (0249s, species.json lugiasmash) from XxAlexsmashxX's Smash-style sheet "Lugia - Sprite sheet - Credits desc"
// (deviantart.com/xxalexsmashxx; kept in docs/battle, not in git; its credits point to the Pokémon Mystery Dungeon: Explorers of
// Time/Darkness sheet on The Spriters Resource). The sheet draws Lugia from the side, facing right, one pose per frame.
//
// Each of the engine's anims for Lugia (0249) keeps its cell size, frame count and durations (public/assets/sprites/anims.json; the
// skin's copy is public/adventure/anims.json 0249s; moves time their hits by frame), each frame drawn by a Smash pose (FRAMES): the
// right-facing pose for DownRight and Right, mirrored for Left and DownLeft. The sheet has no front or back views, so Down, UpRight,
// Up and UpLeft (PMD_ROWS) are PMD Lugia's own frames (public/assets/sprites/0249, the same table), in the sheet's colours: the sheet
// draws Lugia in PMD's palette cut to 5 bits a channel (255 → 248), so each colour is the PMD one with its low 3 bits cleared.
// Their markers are the engine's for PMD Lugia (public/baked2/shiny/0249.json, the normal sheets' markers).
//
//   normal: public/baked2/0249s/<Anim>.png and its markers in public/baked2/0249s.json
//   shiny:  public/baked2/shiny/0249s/<Anim>.png and public/baked2/shiny/0249s.json, recoloured as the sheet's own shiny Lugia
//   the builder's picture: public/assets/sprites/0249s/Idle-Anim.png (the baked Idle sheet); portraits: Lugia's own (FACES)
//   its table: public/adventure/anims.json 0249s, Lugia's and the anims in EXTRA
//
// Lugia itself (0249) keeps its PMD sheets.
// Baked as the engine bakes a sheet: each frame's edge cleared, then a 1 px outline of rgb(26,16,24) round the opaque pixels.
// Markers: head at the front of the eye mask, center and centroid at the pose's centroid, the wings (rh, lh) at its front-most
// point halfway down and that point mirrored, the ground (shad) under the centroid at the foot line, LIFT lower for a flying pose.
//
// Run from the repository root: node tools/sprites/lugia-smash.js   (it writes all of the above again each time)
const fs = require('node:fs');
const path = require('node:path');
const { readPng, writePng } = require('./png');
const { learnShiny } = require('./lugia-smash-shiny');

const ROOT = path.resolve(__dirname, '..', '..');
const SHEET = path.join(ROOT, 'docs/battle/lugia_sprite_sheet_credits_desc_by_xxalexsmashxx_dllcj7b.png');
const SOURCE_DEX = '0249'; // the table the cells come from, and the portraits
const DEX = '0249s';
const FACES = ['Normal', 'Determined', 'Pain']; // species.json lugiasmash faces
const BACKGROUND = '145,142,255';
const EYE_MASK = '48,56,136';
const BREATH = new Set(['181,239,255', '41,209,224', '223,255,255']); // the gust drawn into the blowing poses: the moves draw their own
const SWIPE = new Set(['233,241,245', '224,0,219', '222,141,230']); // the blows' trails (white, magenta, pink): no part of the body
const OUTLINE = [26, 16, 24];
const LIFT = 8; // how far above the ground a flying pose's lowest pixel is
const MIRRORED = [false, false, false, false, true, true, true, true]; // Down, DownRight, Right, UpRight, Up, UpLeft, Left, DownLeft
const PMD_ROWS = new Set([0, 3, 4, 5]); // Down, UpRight, Up, UpLeft: PMD Lugia's frames
const PMD_MARKERS = JSON.parse(fs.readFileSync(path.join(ROOT, `public/baked2/shiny/${SOURCE_DEX}.json`), 'utf8'));

// The poses used, [x, y, w, h] on the sheet, by the sheet's own headings.
const STAND = [[166, 47, 61, 53], [232, 45, 60, 56]];
const WALK = [[34, 146, 63, 39], [111, 147, 63, 39]];
const BLOW = [[34, 573, 39, 60], [81, 577, 49, 54], [142, 589, 68, 47], [285, 589, 68, 47], [427, 589, 68, 47], [575, 589, 68, 47], [710, 589, 68, 47], [852, 589, 70, 47]]; // "Left/Right Smash"
const HIT = [[34, 390, 40, 56], [78, 401, 49, 45], [131, 401, 82, 45], [217, 401, 82, 45], [303, 400, 80, 46], [388, 400, 58, 46], [450, 392, 74, 54], [528, 392, 48, 54], [581, 392, 49, 54], [644, 388, 74, 58]]; // "Attacks"
const JUMP = [[32, 317, 63, 45], [99, 311, 73, 46], [175, 311, 73, 48], [511, 322, 62, 37]];
const SPIN = [[255, 483, 60, 57], [319, 481, 51, 58], [376, 476, 43, 60], [424, 481, 60, 52], [489, 486, 59, 52], [553, 492, 54, 54]]; // "(Aerial)"
const HURT = [[33, 1920, 65, 59], [112, 1917, 60, 57]]; // "Damage"
const SLEEP = [[628, 2123, 48, 53], [688, 2124, 48, 52]]; // "Asleep"
const FLAP = [[99, 311, 73, 46], [175, 311, 73, 48], [252, 311, 85, 46], [341, 311, 81, 46], [426, 311, 78, 46]]; // "Jump": wings down → up
const REAR = [[33, 1585, 39, 60], [96, 1597, 60, 46]]; // "B Moves": upright, a wing to the face; reared back, wings high, beak open
const TAUNT = [[33, 2320, 39, 60], [80, 2321, 63, 56], [148, 2334, 60, 46], [214, 2335, 63, 45]]; // "Taunt": roaring, beak open
const INTRO = [[34, 2240, 78, 46], [126, 2245, 95, 46], [226, 2247, 92, 44], [324, 2247, 87, 44], [418, 2254, 62, 37], [510, 2253, 62, 37]]; // "Intro": dive, crash into the ground, rise
const WINGS = [...HIT, [721, 399, 71, 47], [796, 399, 69, 47], [869, 399, 70, 47]]; // "Attacks" whole: three wing blows, down, up and over
const SOMERSAULT = [[34, 492, 65, 46], [103, 499, 72, 38], [179, 500, 72, 38], ...SPIN.slice(0, 5), [553, 492, 54, 50], [611, 499, 72, 38]]; // "Attacks (Aerial)"
const TAIL_SWEEP = [[34, 687, 57, 46], [97, 690, 43, 45], [146, 687, 60, 54], [214, 689, 33, 51], [257, 690, 62, 53], [327, 691, 79, 48], [417, 667, 77, 71], [516, 683, 64, 54], [593, 692, 57, 46]]; // "(Tilt)"
const TAIL_THRUST = [[32, 856, 63, 47], [100, 856, 57, 44], [166, 857, 43, 45], [213, 856, 60, 52], [281, 856, 33, 51], [323, 857, 62, 53], [395, 858, 79, 48], [481, 857, 91, 47], [581, 833, 77, 71], [683, 849, 62, 54]]; // "(Tilt) (Aerial)", its Dragon Tail: the tail strikes behind it
const HEAD_WHIP = [[36, 1154, 52, 25], [94, 1151, 49, 28], [148, 1143, 45, 36], [199, 1111, 60, 67], [266, 1112, 63, 63], [338, 1115, 61, 61], [409, 1121, 52, 56], [471, 1124, 52, 51], [531, 1153, 65, 26], [603, 1142, 60, 38]]; // "(Up Tilt)"
const LOW_HEADBUTT = [[35, 1438, 52, 25], [91, 1435, 49, 28], [145, 1427, 45, 36], [196, 1422, 87, 41], [289, 1421, 83, 42], [379, 1434, 83, 29], [468, 1432, 87, 31], [560, 1439, 60, 24]]; // "(Down Tilt)", its Zen Headbutt
const TAIL_DROP = [[31, 1512, 72, 38], [108, 1497, 51, 58], [165, 1497, 60, 52], [230, 1497, 62, 57], [297, 1508, 55, 56], [356, 1515, 64, 40]]; // "Down + A (Aerial)"
const RUN = [[32, 227, 71, 42], [119, 229, 71, 42]];
const ROLL = [[37, 2015, 43, 60], [85, 2020, 60, 52], [150, 2025, 59, 52], [214, 2031, 54, 54]]; // "Other moves": rolling
const pick = (poses, order) => order.map((i) => poses[i]);

// Anims Lugia's table lacks that the engine plays for the skin's moves (it falls back to Idle without them): RearUp (Psyshock,
// Blizzard, Dragon Rush, Waterfall; SpAttack, for Future Sight and Calm Mind, is a copy of it as Rayquaza's is), FlapAround
// (Facade), Stomp (Earthquake: frames 3-4 held while it rises, frame 6 the landing) and Roar (Surf). Cell sizes hold the PMD frames
// their rows take (FRAMES pmd) and the sheet's poses.
const EXTRA = {
  RearUp: { w: 88, h: 128, durations: [10, 6, 2, 2, 2, 2], rush: null, hit: 1, ret: null },
  FlapAround: { w: 104, h: 112, durations: Array(16).fill(2), rush: null, hit: 4, ret: 15 },
  Stomp: { w: 120, h: 136, durations: [2, 2, 2, 3, 3, 2, 5, 3, 3, 3, 3], rush: null, hit: 6, ret: 8 },
  Roar: { w: 96, h: 128, durations: [3, 3, 4, 6, 6, 4, 3, 3], rush: null, hit: 3, ret: null },
  // its basic attacks, its dash and its dodge (engine patch 24-lugia-smash-melee)
  WingCombo: { w: 136, h: 128, durations: [3, 3, 3, 2, 2, 3, 3, 3, 2, 3, 3, 2, 3], rush: null, hit: 2, ret: null },
  Somersault: { w: 120, h: 128, durations: [2, 2, 2, 2, 2, 2, 2, 2, 2, 3], rush: null, hit: 3, ret: null },
  TailSweep: { w: 136, h: 128, durations: [3, 2, 2, 2, 2, 3, 3, 3, 3], rush: null, hit: 5, ret: null },
  TailThrust: { w: 144, h: 128, durations: [2, 2, 2, 2, 2, 2, 2, 4, 3, 3], rush: null, hit: 7, ret: null },
  HeadWhip: { w: 112, h: 128, durations: [2, 2, 2, 3, 2, 3, 2, 2, 3, 3], rush: null, hit: 3, ret: null },
  LowHeadbutt: { w: 136, h: 128, durations: [2, 2, 2, 4, 3, 2, 2, 3], rush: null, hit: 3, ret: null },
  TailDrop: { w: 120, h: 128, durations: [3, 3, 2, 3, 3, 3], rush: null, hit: 3, ret: null },
  Run: { w: 96, h: 96, durations: [4, 4], rush: null, hit: null, ret: null },
  Roll: { w: 120, h: 128, durations: [3, 3, 3, 3], rush: null, hit: null, ret: null },
};
const COPIES = { SpAttack: 'RearUp' };
const WIDER = { Hover: 104 }; // the skin's cell width where its poses outgrow Lugia's (frames and timing kept)

// Per sheet file (anims.json `file`; Strike draws Attack's): one pose per frame, whether the poses fly (one for all, or per frame),
// and for the anims PMD Lugia lacks, which of its anims and frames the PMD rows take (pmd). `turned`: the poses strike to the left.
const FRAMES = {
  Idle: { poses: STAND },
  Walk: { poses: WALK, flying: true },
  Hover: { poses: pick(FLAP, [4, 3, 2, 1, 0, 0, 1, 2, 3, 4, 4, 4]), flying: true }, // a wingbeat, gliding a moment with wings high
  RearUp: { poses: pick(REAR, [0, 1, 1, 1, 0, 0]).map((p, i) => (i === 5 ? STAND[1] : p)), pmd: { anim: 'Shoot', frames: [0, 1, 2, 3, 1, 0] } },
  FlapAround: { poses: pick(FLAP, [4, 3, 2, 1, 0, 1, 2, 3, 4, 3, 2, 1, 0, 1, 2, 3]), flying: true, pmd: { anim: 'Hover', frames: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0, 1, 2, 3] } },
  Stomp: {
    poses: [STAND[1], FLAP[1], FLAP[3], FLAP[4], FLAP[2], ...INTRO],
    flying: [false, true, true, true, true, true, false, false, false, false, false],
    pmd: { anim: 'Hop', frames: [0, 1, 2, 3, 4, 8, 0, 0, 0, 0, 0] },
  },
  Roar: { poses: [STAND[1], ...pick(TAUNT, [0, 1, 1, 2, 2, 3]), STAND[1]], pmd: { anim: 'Shoot', frames: [0, 1, 2, 3, 4, 5, 6, 0] } },
  Shoot: { poses: pick(BLOW, [0, 1, 2, 3, 4, 5, 6, 7, 7, 7, 7]) }, // held on frame 1 (rearing back) while a beam gathers
  Charge: { poses: pick(BLOW, [0, 1, 1, 1, 1, 1, 1, 1, 1, 0]) },
  Attack: { poses: pick(HIT, [0, 1, 2, 3, 4, 5, 5, 0, 0, 0]) }, // hits on frame 3, the wing's sweep
  Swing: { poses: pick(HIT, [0, 1, 6, 7, 8, 9, 9, 8, 0]) },
  Double: { poses: pick(HIT, [0, 1, 2, 3, 4, 5, 1, 2, 3, 4, 5, 6, 9, 8, 0, 0]) },
  Hop: { poses: pick(JUMP, [0, 1, 2, 2, 1, 1, 2, 3, 3, 0]) },
  Rotate: { poses: pick(SPIN, [0, 1, 2, 3, 4, 5, 0, 1, 2]) },
  Hurt: { poses: HURT },
  Sleep: { poses: SLEEP },
  WingCombo: { poses: WINGS, pmd: { anim: 'Attack', frames: [0, 1, 3, 5, 9, 1, 3, 5, 9, 2, 4, 5, 9] } },
  Somersault: { poses: SOMERSAULT, flying: true, pmd: { anim: 'Swing', frames: [0, 1, 2, 3, 4, 5, 6, 7, 8, 8] } },
  TailSweep: { poses: TAIL_SWEEP, pmd: { anim: 'Swing', frames: [0, 0, 1, 2, 3, 4, 5, 6, 8] } },
  TailThrust: { poses: TAIL_THRUST, flying: true, turned: true, pmd: { anim: 'Swing', frames: [0, 0, 1, 2, 2, 3, 3, 4, 5, 8] } },
  HeadWhip: { poses: HEAD_WHIP, pmd: { anim: 'Shoot', frames: [0, 0, 1, 2, 3, 4, 5, 6, 10, 10] } },
  LowHeadbutt: { poses: LOW_HEADBUTT, pmd: { anim: 'Shoot', frames: [0, 0, 1, 2, 3, 4, 5, 10] } },
  TailDrop: { poses: TAIL_DROP, flying: true, pmd: { anim: 'Swing', frames: [0, 2, 3, 4, 6, 8] } },
  Run: { poses: RUN, flying: true, pmd: { anim: 'Walk', frames: [0, 1] } },
  Roll: { poses: ROLL, flying: true, pmd: { anim: 'Swing', frames: [0, 2, 4, 6] } },
};

const sheet = readPng(SHEET);
const colourAt = (x, y) => {
  const o = (y * sheet.width + x) * 4;
  return `${sheet.data[o]},${sheet.data[o + 1]},${sheet.data[o + 2]}`;
};
const quarter = (v) => Math.round(v * 4) / 4;

/** A pose: its pixels (background and gust cleared), its centroid, eye mask front (head) and front-most point halfway down. */
function cutPose([x0, y0, w, h]) {
  const px = new Uint8Array(w * h * 4);
  let sumX = 0, sumY = 0, count = 0;
  const mask = [];
  let wing = null;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const colour = colourAt(x0 + x, y0 + y);
      if (colour === BACKGROUND || BREATH.has(colour)) continue;
      const o = ((y0 + y) * sheet.width + x0 + x) * 4;
      px.set(sheet.data.subarray(o, o + 4), (y * w + x) * 4);
      if (SWIPE.has(colour)) continue;
      sumX += x;
      sumY += y;
      count++;
      if (colour === EYE_MASK) mask.push([x, y]);
      if (y >= h * 0.35 && y <= h * 0.65 && (!wing || x > wing.x)) wing = { x, y };
    }
  const front = Math.max(...mask.map(([x]) => x));
  const eye = mask.filter(([x]) => x >= front - 6);
  if (!eye.length) throw new Error(`pose ${[x0, y0]}: no eye mask`);
  return {
    w,
    h,
    px,
    centroid: { x: sumX / count, y: sumY / count },
    head: { x: eye.reduce((s, [x]) => s + x, 0) / eye.length, y: eye.reduce((s, [, y]) => s + y, 0) / eye.length },
    wing,
  };
}

/** The engine's bake of one cell: its edge cleared, then every clear pixel next to an opaque one (4 ways; a blow's trail has no outline) painted OUTLINE. */
function bakeCell(img, cx, cy, w, h) {
  const at = (x, y) => ((cy + y) * img.width + cx + x) * 4;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!x || !y || x === w - 1 || y === h - 1) img.data.fill(0, at(x, y), at(x, y) + 4);
  const opaque = (x, y) => x >= 0 && y >= 0 && x < w && y < h && img.data[at(x, y) + 3] > 0;
  const body = (x, y) => opaque(x, y) && !SWIPE.has(img.data.slice(at(x, y), at(x, y) + 3).join(','));
  const edge = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (!opaque(x, y) && (body(x - 1, y) || body(x + 1, y) || body(x, y - 1) || body(x, y + 1))) edge.push(at(x, y));
  for (const o of edge) img.data.set([...OUTLINE, 255], o);
}

/**
 * PMD Lugia's frame (from, row) of an anim's sheet (cells sw x sh) into the frame (to, row) of img (cells w x h), moved by (dx, dy),
 * its colours cut to the sheet's 5 bits a channel.
 */
function copyPmdCell(img, pmd, { sw, sh, from }, { w, h, to }, row, dx, dy) {
  for (let y = 0; y < sh; y++)
    for (let x = 0; x < sw; x++) {
      const s = ((row * sh + y) * pmd.width + from * sw + x) * 4;
      if (!pmd.data[s + 3]) continue;
      const cx = x + dx, cy = y + dy;
      if (cx < 0 || cy < 0 || cx >= w || cy >= h) throw new Error(`PMD frame ${from} does not fit a ${w}x${h} cell`); // (its edge is cleared by the bake, as the engine's)
      img.data.set([pmd.data[s] & 0xf8, pmd.data[s + 1] & 0xf8, pmd.data[s + 2] & 0xf8, 255], ((row * h + cy) * img.width + to * w + cx) * 4);
    }
}

/** Every {x, y} point of a marker entry, moved by (dx, dy). */
const moveMarkers = (entry, dx, dy) =>
  Object.fromEntries(Object.entries(entry).map(([key, p]) => [key, p && { x: p.x + dx, y: p.y + dy }]));

/** An anim's baked sheet (frames across, the 8 directions down) and its markers, in the cell the table gives it. */
function buildAnim(name, { w, h, durations }) {
  const { poses: boxes, flying, turned = false, pmd: pmdSource = { anim: name, frames: durations.map((_, i) => i) } } = FRAMES[name];
  if (boxes.length !== durations.length) throw new Error(`${name}: ${boxes.length} poses for ${durations.length} frames`);
  const poses = boxes.map(cutPose);
  // PMD's frames for the rows it has 8 directions of (its Sleep is one row, the same every way: the Smash pose sleeps in all 8),
  // from the PMD anim pmdSource names, its cell centred across and down in this one
  const source = table[pmdSource.anim];
  const pmd = readPng(path.join(ROOT, `public/assets/sprites/${SOURCE_DEX}/${source.file}`));
  if (pmd.width !== source.w * source.durations.length) throw new Error(`${pmdSource.anim}: PMD sheet is not its table's frames`);
  const pmdRows = pmd.height === source.h * MIRRORED.length ? PMD_ROWS : new Set();
  const dx = Math.round((w - source.w) / 2), dy = Math.round((h - source.h) / 2);
  const ground = h - 3; // the foot line, near the cell's foot: the tallest pose stands clear of the top
  const img = { width: w * poses.length, height: h * MIRRORED.length, data: new Uint8Array(w * poses.length * h * MIRRORED.length * 4) };
  const offs = [], shad = [];
  MIRRORED.forEach((toLeft, row) => {
    const mirror = toLeft !== turned;
    offs.push([]);
    shad.push([]);
    poses.forEach((pose, col) => {
      if (pmdRows.has(row)) {
        const from = pmdSource.frames[col], marks = PMD_MARKERS[source.file.replace('-Anim.png', '')];
        copyPmdCell(img, pmd, { sw: source.w, sh: source.h, from }, { w, h, to: col }, row, dx, dy);
        bakeCell(img, col * w, row * h, w, h);
        offs[row].push(moveMarkers(marks.offs[row][from], dx, dy));
        shad[row].push(moveMarkers(marks.shad[row][from], dx, dy));
        return;
      }
      const lifted = Array.isArray(flying) ? flying[col] : flying;
      const top = ground - (lifted ? LIFT : 0) - pose.h;
      // The centroid on the cell's middle, unless that would cut the pose (a wing's sweep trailing far ahead).
      const left = Math.min(Math.max(1, Math.round(w / 2 - pose.centroid.x)), w - 1 - pose.w);
      if (top < 1 || left < 1) throw new Error(`${name}: a ${pose.w}x${pose.h} pose does not fit its ${w}x${h} cell`);
      for (let y = 0; y < pose.h; y++)
        for (let x = 0; x < pose.w; x++) {
          const s = (y * pose.w + x) * 4;
          if (!pose.px[s + 3]) continue;
          const cellX = mirror ? w - 1 - (left + x) : left + x;
          img.data.set(pose.px.subarray(s, s + 4), ((row * h + top + y) * img.width + col * w + cellX) * 4);
        }
      bakeCell(img, col * w, row * h, w, h);
      const place = (p) => ({ x: quarter(mirror ? w - 1 - (left + p.x) : left + p.x), y: quarter(top + p.y) });
      const centroid = place(pose.centroid), wing = place(pose.wing);
      offs[row].push({ head: place(pose.head), center: centroid, lh: { x: quarter(2 * centroid.x - wing.x), y: wing.y }, rh: wing, centroid });
      shad[row].push({ centroid: { x: centroid.x, y: ground } });
    });
  });
  return { img, markers: { offs, shad } };
}

/** img with each colour the map has replaced; `unmapped` collects the colours it lacks (outline aside). */
function recolour(img, colours, unmapped = new Set()) {
  const out = { ...img, data: Uint8Array.from(img.data) };
  for (let o = 0; o < out.data.length; o += 4) {
    if (!out.data[o + 3]) continue;
    const key = `${out.data[o]},${out.data[o + 1]},${out.data[o + 2]}`, to = colours.get(key);
    if (to) out.data.set(to, o);
    else if (key !== OUTLINE.join(',')) unmapped.add(key);
  }
  return out;
}

const lugia = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/assets/sprites/anims.json'), 'utf8'))[SOURCE_DEX];
const table = lugia.anims;
// The skin's table (public/adventure/anims.json 0249s): Lugia's, and the EXTRA anims and their COPIES
const skinAnims = { ...table, ...Object.fromEntries(Object.entries(EXTRA).map(([name, a]) => [name, { ...a, file: `${name}-Anim.png` }])) };
for (const [name, w] of Object.entries(WIDER)) skinAnims[name] = { ...skinAnims[name], w };
for (const [name, of] of Object.entries(COPIES)) skinAnims[name] = { ...skinAnims[of], copyOf: of };
const ADVENTURE_ANIMS = path.join(ROOT, 'public/adventure/anims.json');
const adventureAnims = JSON.parse(fs.readFileSync(ADVENTURE_ANIMS, 'utf8'));
adventureAnims[DEX] = { ...lugia, anims: skinAnims };
fs.writeFileSync(ADVENTURE_ANIMS, JSON.stringify(adventureAnims));
const files = new Map(Object.values(skinAnims).filter((a) => a.file).map((a) => [a.file.replace('-Anim.png', ''), a]));
const shinyColours = learnShiny(sheet);
const markers = {}, unmapped = new Set();
for (const dir of [`public/baked2/${DEX}`, `public/baked2/shiny/${DEX}`, `public/assets/sprites/${DEX}`]) fs.mkdirSync(path.join(ROOT, dir), { recursive: true });
for (const [name, anim] of files) {
  const { img, markers: m } = buildAnim(name, anim);
  writePng(path.join(ROOT, `public/baked2/${DEX}/${name}.png`), img);
  writePng(path.join(ROOT, `public/baked2/shiny/${DEX}/${name}.png`), recolour(img, shinyColours, unmapped));
  markers[name] = m;
}
if (unmapped.size) console.warn(`colours the shiny map lacks (left as they are): ${[...unmapped].join('  ')}`);
fs.writeFileSync(path.join(ROOT, `public/baked2/${DEX}.json`), JSON.stringify(markers));
fs.writeFileSync(path.join(ROOT, `public/baked2/shiny/${DEX}.json`), JSON.stringify(markers));
fs.copyFileSync(path.join(ROOT, `public/baked2/${DEX}/Idle.png`), path.join(ROOT, `public/assets/sprites/${DEX}/Idle-Anim.png`));
for (const face of FACES)
  fs.copyFileSync(path.join(ROOT, `public/assets/portraits/${SOURCE_DEX}_${face}.png`), path.join(ROOT, `public/assets/portraits/${DEX}_${face}.png`));
console.log(`${DEX}: ${[...files.keys()].join(', ')} (normal and shiny)`);
