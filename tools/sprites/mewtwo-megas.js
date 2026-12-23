// Draws what nobody has drawn yet of Mewtwo's Mega Evolutions, out of XxAlexsmashxX's Smash-style sheets (mewtwo-smash-sheets.js): the
// Shadow sheet has the Shadow's Mega Mewtwo X from the side and walking, the normal one Mega Mewtwo Y in the air.
//
//   0150-0001  Mega Mewtwo X          its walk, step by step (the rest of its sheets is showdown.js's), normal and shiny
//   0150-0004  Shadow Mega Mewtwo X   all its sheets, and its portrait
//   0150-0008  Shadow Mega Mewtwo Y   the same: Mega Mewtwo Y's (0150-0002) in the Shadow's colours
//   0150-0001s, 0150-0002s (shiny too), 0150-0004s, 0150-0008s: the poses of their moves (engine patch 54-mewtwo-moves), frame for frame
//   as Mewtwo's own (mewtwo-smash.js, which is run first)
//
// Shadow Mewtwo's Mega Evolutions: black where the plain ones are violet, and orange crystal at the tail's end and the horns' tips.
// Sizes: each drawing is brought to the size of the sprite it joins, so that no pose swells or shrinks it (SIDE, FRONT, FLOATING).
//
// Run from the repository root: node tools/sprites/mewtwo-megas.js   (it writes all of the above again each time)
const fs = require('node:fs');
const path = require('node:path');
const { readPng, writePng } = require('./png');
const { editJson } = require('./sheets');
const { ROOT, buildPose, recolour, writeLooks } = require('./smash-poses');
const { SHEETS, shadowColour, posesOf, pmdSprite } = require('./mewtwo-smash-sheets');
const { enlarge } = require('./posing');
const { writeSheets } = require('./showdown');

const PUBLIC = path.join(ROOT, 'public');
const SIDE = 0.85, FRONT = 67 / 62, FLOATING = 0.66; // times their size on the sheets: Mega Mewtwo X from the side and from the front, Mega Mewtwo Y

// The Shadow sheet's Mega Mewtwo X. box: [x, y, w, h]; base: the ground's y. Where its crystals are its tail, its horns' tips, the light
// on its shoulders (pads), or the spikes only the Shadow has. hand: between which parts of its height its hand is.
const side = (frame) => ({ base: 3292, scale: SIDE, ...frame });
const front = (frame) => ({ base: 1750, scale: FRONT, left: true, hand: [0.2, 0.45], ...frame });
const X = {
  crouch: side({ box: [23, 3237, 51, 55], tail: [[23, 3236, 15, 26]], horns: [[59, 3257, 16, 10]], pads: [[50, 3248, 12, 15]], hand: [0.5, 0.75], eye: [60, 3262] }), // power gathers in its hands
  crouch2: side({ box: [92, 3239, 51, 53], tail: [[92, 3238, 15, 25]], horns: [[128, 3258, 16, 10]], pads: [[118, 3249, 12, 14]], hand: [0.5, 0.75], eye: [128, 3263] }),
  push: side({ box: [145, 3207, 67, 85], tail: [[144, 3236, 22, 20]], horns: [[172, 3206, 15, 11]], spikes: [[169, 3214, 11, 9]], pads: [[178, 3217, 8, 9], [188, 3220, 5, 9]] }),
  rear: side({ box: [220, 3212, 60, 78], tail: [[219, 3249, 24, 16]], horns: [[234, 3216, 14, 7]], spikes: [[230, 3223, 13, 5]], pads: [[245, 3218, 8, 5], [253, 3215, 7, 8]], hand: [0.25, 0.45] }), // its head thrown back
  rear2: side({ box: [288, 3214, 60, 77], tail: [[287, 3250, 24, 16]], horns: [[304, 3218, 14, 7]], spikes: [[299, 3225, 13, 5]], pads: [[314, 3219, 8, 5], [322, 3217, 7, 8]], hand: [0.25, 0.45] }),
  push2: side({ box: [352, 3209, 67, 83], tail: [[351, 3238, 22, 20]], horns: [[379, 3208, 15, 11]], spikes: [[376, 3216, 11, 9]], pads: [[385, 3219, 8, 9], [395, 3222, 5, 9]] }),
  hold: side({ box: [422, 3206, 67, 86], tail: [[421, 3238, 22, 20]], horns: [[450, 3205, 8, 10], [461, 3205, 8, 10]], spikes: [[446, 3218, 9, 9]], pads: [[455, 3221, 8, 9], [465, 3224, 5, 9]] }),
  stand: front({ box: [1866, 1687, 49, 62], middle: 1885, tail: [[1904, 1694, 9, 18]], horns: [[1881, 1686, 7, 10], [1893, 1686, 8, 8]], spikes: [[1896, 1692, 9, 18]], pads: [[1880, 1699, 8, 8]] }),
  pass: front({ box: [1924, 1688, 48, 62], middle: 1952, tail: [[1923, 1695, 11, 13]], horns: [[1939, 1687, 6, 10], [1951, 1687, 7, 8]], spikes: [[1934, 1693, 8, 18]], pads: [[1952, 1704, 6, 4]] }),
  step: front({ box: [1984, 1683, 48, 67], middle: 2010, tail: [[1984, 1686, 11, 12]], horns: [[2004, 1682, 6, 10], [2015, 1685, 7, 6]], spikes: [[1995, 1686, 7, 18]], pads: [[2013, 1700, 6, 6]] }),
  step2: front({ box: [2044, 1685, 48, 66], middle: 2071, tail: [[2043, 1696, 10, 14]], horns: [[2056, 1686, 8, 9], [2068, 1683, 8, 9]], spikes: [[2053, 1694, 9, 18]], pads: [[2073, 1701, 6, 5]] }),
}; // prettier-ignore

/** What the Shadow's greys, by their brightest channel, are on Mega Mewtwo X (Showdown's colours); darker ones are its lines. */
const GREYS = [[86, '238,230,238'], [73, '222,213,230'], [60, '201,193,214'], [50, '180,172,197'], [36, '131,123,156'], [7, '57,57,82'], [0, '16,16,16']]; // prettier-ignore
const VIOLET = { light: '148,65,189', plain: '106,49,156', dark: '57,32,82' };
/** The Shadow's black fur, and its edges where light falls on them. */
const BLACK = new Set(['23,24,25', '24,25,26', '13,13,13', '10,11,12', '11,13,15', '29,30,31']);
const LIT = '36,38,43';
/** Colours only these frames have, and the sheet's usual ones for them. */
const USUAL = { '125,63,0': '151,68,0', '248,248,248': '246,246,246', '30,31,63': '29,30,31' };
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // prettier-ignore

const isIn = (boxes = [], x, y) => boxes.some(([bx, by, w, h]) => x >= bx && y >= by && x < bx + w && y < by + h);

/** The places ('x,y') of black fur in a frame: patches of 14 pixels and more, with their lit edges. Fewer are lines. */
function furOf(at, [x0, y0, w, h]) {
  const fur = new Set(), seen = new Set();
  for (let y = y0; y < y0 + h; y++)
    for (let x = x0; x < x0 + w; x++) {
      if (!BLACK.has(at(x, y)) || seen.has(`${x},${y}`)) continue;
      const patch = spread([[x, y]], (nx, ny) => BLACK.has(at(nx, ny)) || at(nx, ny) === LIT, seen);
      if (patch.filter(([px, py]) => BLACK.has(at(px, py))).length >= 14) for (const [px, py] of patch) fur.add(`${px},${py}`);
    }
  return fur;
}

/** A colour of the Shadow's drawing as Mega Mewtwo X's, or nothing for a crystal it has not. */
function plainColour(colour, x, y, frame, isFur) {
  const [r, g, b] = colour.split(',').map(Number), brightest = Math.max(r, g, b);
  if (r > 120 && b < 112 && r > b + 60) {
    const shade = r <= 240 ? 'dark' : g > 190 ? 'light' : 'plain'; // the crystals' edge, light and body
    if (isIn(frame.tail, x, y)) return VIOLET[shade];
    if (isIn(frame.horns, x, y)) return { light: '222,213,230', plain: '180,172,197', dark: '57,57,82' }[shade];
    if (isIn(frame.spikes, x, y)) return null;
    if (isIn(frame.pads, x, y)) return shade === 'dark' ? VIOLET.dark : VIOLET.light;
    return shade === 'dark' ? '131,123,156' : '180,172,197';
  }
  if (colour === '140,83,141') return '43,104,179'; // its eye
  if (brightest > 200) return '253,253,253';
  if (isFur) return colour === LIT ? VIOLET.light : brightest >= 20 ? VIOLET.plain : VIOLET.dark;
  return BLACK.has(colour) ? '131,123,156' : GREYS.find(([from]) => brightest >= from)[1];
}

/** What cuts a frame of Mega Mewtwo X out of the sheet: its picture, in the plain one's colours or the Shadow's, and its eyes (posesOf). */
const drawingX = (isShadow) => (frame) => {
  const { img, background } = SHEETS.shadow, [x0, y0, w, h] = frame.box, data = new Uint8Array(w * h * 4), eyes = [];
  const at = (x, y) => {
    if (x < x0 || y < y0 || x >= x0 + w || y >= y0 + h) return '';
    const colour = img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
    return USUAL[colour] || colour;
  };
  const fur = furOf(at, frame.box);
  for (let y = y0; y < y0 + h; y++)
    for (let x = x0; x < x0 + w; x++) {
      const colour = at(x, y), isFur = fur.has(`${x},${y}`);
      const to = !background.includes(colour) && (isShadow ? (isFur ? (colour === LIT ? '33,38,53' : '24,26,38') : shadowColour(colour)) : plainColour(colour, x, y, frame, isFur));
      if (!to) continue;
      data.set([...to.split(',').map(Number), 255], ((y - y0) * w + x - x0) * 4);
      if (colour === '140,83,141' || colour === '246,246,246') eyes.push([x - x0, y - y0, colour, to]);
    }
  return { img: { width: w, height: h, data }, eyes };
};

// The normal sheet's Mega Mewtwo Y, in the air: upright, its hands before it and at its sides; a palm out, twice; leaning back; flying,
// three times; coming to a stop; and upright again.
const Y = [[27, 2917, 36, 41], [68, 2918, 35, 39], [109, 2917, 33, 43], [145, 2914, 48, 48], [197, 2914, 47, 49], [249, 2914, 37, 44], [290, 2917, 91, 33], [391, 2916, 73, 35], [469, 2916, 74, 38], [547, 2914, 54, 46], [605, 2916, 49, 47], [658, 2916, 49, 48], [710, 2917, 50, 46]].map((box) => ({ box, base: 2963, hand: [0.5, 0.8] })); // prettier-ignore
Y[2].tailEnd = [[109, 2930, 9, 7], [109, 2943, 9, 9]]; // (seen on both sides of its hand)
/** Its colours there to PMD's. */
const Y_COLOURS = {
  '238,230,238': '255,255,255', '246,246,246': '255,255,255', '180,172,197': '215,223,223', '131,123,156': '151,159,167', '184,128,221': '215,151,223',
  '137,96,165': '175,111,183', '99,69,119': '135,63,135', '172,50,50': '221,60,92', '0,0,0': '0,0,0',
}; // prettier-ignore

/** What cuts a frame of Mega Mewtwo Y out of the sheet: its picture, in PMD's colours or the Shadow's, and its eyes (posesOf). */
const drawingY = (isShadow) => ({ box: [x0, y0, w, h], tailEnd }) => {
  const { img } = SHEETS.normal, data = new Uint8Array(w * h * 4), eyes = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const o = ((y0 + y) * img.width + x0 + x) * 4, colour = img.data.subarray(o, o + 3).join(), to = Y_COLOURS[colour];
      if (!to) continue;
      data.set([...to.split(',').map(Number), 255], (y * w + x) * 4);
      if (colour === '172,50,50') eyes.push([x, y, colour, to]);
    }
  const picture = { width: w, height: h, data };
  return { img: isShadow ? asShadowY(picture, w, h, tailEnd?.map(([x, y, ...size]) => [x - x0, y - y0, ...size])) : picture, eyes };
};

const TICK = 1000 / 60; // ms
const rgb = (colour) => colour.split(',').map(Number);

/** Mega Mewtwo X from behind, as its Idle sheet has it, the way showdown.js takes a sprite: { width, height, frames: { data, ms }[] }. */
function fromBehind() {
  const { w, h, durations } = pmdSprite('0150-0001').table.Idle, up = 4, img = readPng(path.join(PUBLIC, 'assets/sprites/0150-0001/Idle-Anim.png'));
  const frames = durations.map((ticks, col) => {
    const data = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) data.set(img.data.subarray(((up * h + y) * img.width + col * w) * 4, ((up * h + y) * img.width + (col + 1) * w) * 4), y * w * 4);
    return { data, ms: ticks * TICK };
  });
  return { width: w, height: h, frames };
}

/** What a Mega Evolution's colours are when it is shiny ('r,g,b' → [r, g, b]): read off its Idle sheets. */
function shinyColours(dex) {
  const plain = readPng(path.join(PUBLIC, `assets/sprites/${dex}/Idle-Anim.png`)).data, shiny = readPng(path.join(PUBLIC, `baked2/shiny/${dex}/Idle.png`)).data;
  const colours = new Map();
  for (let o = 0; o < plain.length; o += 4) if (plain[o + 3]) colours.set(plain.subarray(o, o + 3).join(), [...shiny.subarray(o, o + 3)]);
  return colours;
}

/** Frames of Mega Mewtwo X from the front as showdown.js takes a sprite: its middle and the ground on the same spot in each. */
function fromTheFront(frames, isShadow, colours = new Map()) {
  const [w, h] = [64, 72];
  const pictures = frames.map((frame) => {
    const { img } = drawingX(isShadow)(frame), { data } = recolour(img, colours), px = new Uint8Array(w * h * 4);
    const left = w / 2 - (frame.middle - frame.box[0]), top = h - 2 - (frame.base - frame.box[1]);
    for (let y = 0; y < img.height; y++) px.set(data.subarray(y * img.width * 4, (y + 1) * img.width * 4), ((top + y) * w + left) * 4);
    return enlarge({ px, w, h }, FRONT);
  });
  return { width: pictures[0].w, height: pictures[0].h, frames: pictures.map(({ px }) => ({ data: px, ms: 4 * TICK })) };
}

/** Mega Mewtwo X from behind, as its Shadow: black where it is violet; the tail's end and the horns' tips, crystal. */
function shadowFromBehind(sprite) {
  const [left, top] = [6, 2]; // of the drawing in its frame
  const CRYSTALS = [[14, 0, 7, 9], [30, 0, 5, 9], [38, 11, 9, 20]]; // prettier-ignore
  const crystal = { '218,218,242': '255,216,96', '172,172,191': '253,162,66', '150,67,191': '255,216,96', '110,49,140': '253,162,66' };
  const plain = { '218,218,242': '71,94,117', '172,172,191': '60,74,98', '122,122,153': '41,48,66', '54,54,77': '33,38,53', '16,16,16': '0,0,0', '150,67,191': '33,38,53', '110,49,140': '24,26,38', '70,31,89': '0,0,0', '85,164,242': '135,63,135' }; // prettier-ignore
  const { width: w, height: h } = sprite, data = Uint8Array.from(sprite.frames[0].data);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4, colour = data.subarray(o, o + 3).join();
      if (data[o + 3]) data.set(rgb(isIn(CRYSTALS, x - left, y - top) ? crystal[colour] || '151,68,0' : plain[colour] || colour), o);
    }
  return { ...sprite, frames: [{ data, ms: TICK }] };
}

/** Pictures of Mega Mewtwo Y in its Shadow's colours, frames `w` x `h`: black fur, and the end of what hangs from its head crystal: its
 *  outer half, or what `ends` (boxes) hold. */
function asShadowY(img, w, h, ends) {
  const BODY = { '255,255,255': '71,94,117', '215,223,223': '60,74,98', '151,159,167': '41,48,66', '127,135,151': '41,48,66' };
  const FUR = { '215,151,223': '33,38,53', '175,111,183': '24,26,38', '135,63,135': '16,17,26' };
  const CRYSTAL = { '215,151,223': '255,216,96', '175,111,183': '253,162,66', '135,63,135': '203,115,52' };
  const out = { ...img, data: Uint8Array.from(img.data) };
  for (let top = 0; top < img.height; top += h)
    for (let left = 0; left < img.width; left += w) {
      const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h || !img.data[((top + y) * img.width + left + x) * 4 + 3] ? '' : img.data.subarray(((top + y) * img.width + left + x) * 4, ((top + y) * img.width + left + x) * 4 + 3).join());
      const put = (x, y, colour) => out.data.set(rgb(colour), ((top + y) * img.width + left + x) * 4);
      // its violet parts; the largest is the tail
      const parts = [], seen = new Set();
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          if (BODY[at(x, y)]) put(x, y, BODY[at(x, y)]);
          if (!FUR[at(x, y)]) continue;
          put(x, y, FUR[at(x, y)]);
          if (!seen.has(`${x},${y}`)) parts.push(spread([[x, y]], (nx, ny) => FUR[at(nx, ny)], seen));
        }
      const tail = parts.sort((a, b) => b.length - a.length)[0];
      if (!tail) continue;
      if (ends) {
        for (const [x, y] of parts.flat()) if (isIn(ends, x, y)) put(x, y, CRYSTAL[at(x, y)]);
        continue;
      }
      // from where it joins the head, or the nearest there is to it, on to its end
      const joins = tail.filter(([x, y]) => AROUND.some(([dx, dy]) => BODY[at(x + dx, y + dy)]));
      const away = spread(joins.length ? joins : [tail[0]], (x, y) => FUR[at(x, y)], new Set()), end = away[away.length - 1][2];
      for (const [x, y, steps] of away) if (steps > end / 2) put(x, y, CRYSTAL[at(x, y)]);
    }
  return out;
}

/** The places joined to `starts` that `isPart`, nearest first, [x, y, steps away]; they are added to `seen`. */
function spread(starts, isPart, seen) {
  const found = starts.map(([x, y]) => [x, y, 0]);
  for (const [x, y] of found) seen.add(`${x},${y}`);
  for (const [x, y, steps] of found)
    for (const [dx, dy] of AROUND) {
      const key = `${x + dx},${y + dy}`;
      if (seen.has(key) || !isPart(x + dx, y + dy)) continue;
      seen.add(key);
      found.push([x + dx, y + dy, steps + 1]);
    }
  return found;
}

/**
 * A portrait in the Shadow's colours, its background as it is.
 * @param {string} from  the dex it is of
 * @param {string} dex  the Shadow's
 * @param {number[][]} white  boxes, [x, y, w, h]: the white of its eye
 * @param {number[][]} [iris]  its iris, where it is blue
 * @param {number[][]} [horns]  its horns: crystal
 */
function shadowPortrait(from, dex, white, iris, horns) {
  const SKIN = {
    '247,239,255': '96,114,123', '248,239,255': '96,114,123', '231,223,247': '79,95,113', '205,191,215': '63,74,90', '199,191,215': '63,74,90', '185,175,191': '59,67,84',
    '175,175,191': '59,67,84', '159,159,167': '51,54,72', '134,127,151': '51,54,72', '127,135,151': '51,54,72', '103,111,119': '41,43,58', '79,87,95': '30,31,42',
    '55,55,79': '30,31,42', '194,164,185': '51,54,72', '184,134,160': '44,46,62', '165,132,153': '44,46,62', '144,101,118': '36,38,50',
  }; // prettier-ignore
  const HORN = { '247,239,255': '255,240,170', '231,223,247': '255,216,96', '199,191,215': '253,162,66', '175,175,191': '253,162,66', '55,55,79': '151,68,0' };
  const IRIS = { '121,189,198': '135,63,135', '69,132,141': '102,74,140' };
  const img = readPng(path.join(PUBLIC, 'assets/portraits', `${from}_Normal.png`));
  for (let i = 0; i < img.width * img.height; i++) {
    const colour = img.data.subarray(i * 4, i * 4 + 3).join(), x = i % img.width, y = Math.floor(i / img.width);
    const to = isIn(iris, x, y) && IRIS[colour] ? IRIS[colour] : isIn(white, x, y) ? null : SKIN[colour] && isIn(horns, x, y) ? HORN[colour] || '203,115,52' : SKIN[colour];
    if (to) img.data.set(rgb(to), i * 4);
  }
  writePng(path.join(PUBLIC, 'assets/portraits', `${dex}_Normal.png`), img);
}

// Each pose of a Mega Evolution's moves: its frames, as many as Mewtwo's own pose has and striking with it; and which of its own animations
// is seen from the front and from behind. A pose missing here is played by one of those too (PB_MT_STAND_INS, patch 54).
const { crouch, crouch2, push, push2, hold, rear, rear2, pass } = X;
const y = (...frames) => frames.map((i) => Y[i]);
const POSES = {
  PsiPalm: { x: [rear, push, crouch, rear2, push2, rear, hold], y: y(5, 3, 0, 5, 4, 2, 12), own: 'Double' },
  TailLash: { x: Array(10).fill(crouch), y: Array(10).fill(Y[1]), own: 'Charge' }, // (Iron Tail holds its first frame)
  BodySpark: { x: [crouch, crouch2, crouch, crouch2, rear, rear2], y: y(0, 1, 0, 1, 5, 4), own: 'Charge' },
  Drift: { x: [crouch, crouch2, crouch, crouch2, crouch, crouch2], y: y(7, 8, 7, 8, 7, 8), own: 'Walk' },
  PsyLunge: { x: [crouch2, crouch, crouch2, crouch, crouch2, crouch, push, hold], y: y(1, 6, 7, 8, 7, 8, 9, 10), own: 'Attack' },
  TwinPalm: { x: [crouch, crouch2, crouch, crouch2, push, push2, push, hold, pass], y: y(2, 0, 1, 0, 3, 4, 3, 5, 12), own: 'Shoot' },
  MindGrip: { x: [crouch, crouch2, crouch, push, push2, hold], y: y(12, 5, 5, 3, 4, 9), own: 'Shoot' },
  ArmsOpen: { x: [crouch, crouch2, crouch, rear, rear2, hold], y: y(0, 1, 0, 3, 4, 12), own: 'Charge' },
  HandRaise: { x: [crouch, rear, rear2, rear, rear2, push, push2, hold], y: y(10, 5, 5, 5, 5, 3, 4, 9), own: 'Charge' },
  CallDown: { x: [rear, rear2, push, push2, hold], y: y(5, 5, 3, 4, 9), own: 'Shoot' },
  PalmThrust: { x: [crouch, crouch2, crouch2, rear, push, push2, hold], y: y(0, 1, 1, 2, 3, 4, 9), own: 'Attack' },
  Uppercut: { x: [crouch, crouch2, push, push, push2, push2, hold, pass], y: y(0, 1, 2, 3, 4, 5, 10, 12), own: 'Attack' },
  BladeDance: { x: [crouch, rear, push, rear2, push2, rear, hold], y: y(5, 5, 3, 5, 4, 9, 12), own: 'Double' },
  CurlFloat: { x: [crouch, crouch2, crouch, crouch2, crouch, crouch2, crouch, hold], y: y(0, 1, 0, 1, 0, 1, 0, 12), own: 'Charge' },
  PsyFlare: { x: [hold, pass, pass, pass, pass, hold], y: y(10, 11, 12, 11, 12, 10), own: 'Charge' },
  RedStare: { x: [crouch, hold, push, push, push2, push2, hold], y: y(10, 5, 3, 4, 3, 9, 12), own: 'Shoot' },
  LifeGrab: { x: [crouch, crouch2, push, push2, hold, pass], y: y(0, 1, 3, 4, 5, 12), own: 'Attack' },
  Win: { x: [crouch, crouch2, crouch, crouch2, rear, rear2, rear, rear2, hold, hold, hold, hold, hold], y: y(0, 1, 0, 1, 2, 5, 5, 11, 12, 11, 12, 11, 12), own: 'Charge' },
}; // prettier-ignore

/** Which frames of an animation of its own go with `count` frames that strike on `hit`: up to its own blow, and on to its end. */
function alongside({ durations, hit: ownHit }, count, hit) {
  const last = durations.length - 1, along = (i, n, from, to) => Math.round(from + ((to - from) * i) / Math.max(1, n));
  return Array.from({ length: count }, (_, i) => (hit == null || ownHit == null ? along(i, count - 1, 0, last) : i < hit ? along(i, hit, 0, ownHit) : along(i - hit, count - 1 - hit, ownHit, last)));
}

/** A Mega Evolution's poses as writeLooks takes them. frames: 'x' or 'y'; poses: posesOf's. */
function build(dex, frames, poses) {
  const pmd = pmdSprite(dex), mewtwo = pmdSprite('0150s').table;
  const built = Object.entries(POSES).map(([name, { own, ...drawn }]) => {
    const { durations: ticks, hit } = mewtwo[name];
    return buildPose(name, { side: drawn[frames], ticks, hit, pmd: { anim: own, frames: alongside(pmd.table[own], ticks.length, hit) } }, { poses, ...pmd });
  });
  return { dex: `${dex}s`, built, species: pmd.species };
}

/** Adds the Shadow look of a Mega Evolution to species.json: a skin of it, all else the same. */
function addSkin(parent, dex) {
  const { w, h } = pmdSprite(dex).table.Idle;
  editJson(path.join(PUBLIC, 'adventure/species.json'), (species) => {
    const icon = { file: `assets/sprites/${dex}/Idle-Anim.png`, w, h };
    species[`${parent}shadow`] = { ...species[parent], key: `${parent}shadow`, dex, faces: ['Normal'], idleH: h, icon, skinOf: parent, skin: 'Shadow', credit: 'XxAlexsmashxX (deviantart.com/xxalexsmashxx)' };
  });
}

function main() {
  const isBody = () => true, { stand, step, step2 } = X;
  const shinyX = shinyColours('0150-0001').set('201,193,214', [206, 201, 201]), shinyY = shinyColours('0150-0002');

  // Mega Mewtwo X's walk, and its Shadow
  const back = fromBehind(), shinyBack = { ...back, frames: back.frames.map(({ data, ms }) => ({ data: recolour({ data }, shinyX).data, ms })) }, blackBack = shadowFromBehind(back);
  const { x, y: top } = pmdSprite('0150-0001').pmdMarkers('Idle').offs[4][0].head, behind = [x, top];
  const steps = [pass, pass, step, step, pass, pass, step2, step2], walk = (...look) => ({ ...fromTheFront(steps, ...look), areSteps: true });
  writeSheets('Mega Mewtwo X, its walk', { dex: '0150-0001', mouth: [[25, 25], behind], front: walk(false), frontShiny: walk(false, shinyX), back, backShiny: shinyBack, only: ['Walk'] });
  writeSheets('Shadow Mega Mewtwo X', { dex: '0150-0004', mouth: [[35, 26], behind], front: fromTheFront([stand], true), back: blackBack });
  writeSheets('Shadow Mega Mewtwo X, its walk', { dex: '0150-0004', mouth: [[25, 25], behind], front: walk(true), back: blackBack, only: ['Walk'] });

  // Shadow Mega Mewtwo Y
  const [from, to] = ['0150-0002', '0150-0008'].map((dex) => path.join(PUBLIC, 'assets/sprites', dex));
  fs.cpSync(from, to, { recursive: true });
  for (const [name, { w, h, copyOf }] of Object.entries(pmdSprite('0150-0002').table)) if (!copyOf) writePng(path.join(to, `${name}-Anim.png`), asShadowY(readPng(path.join(from, `${name}-Anim.png`)), w, h));
  editJson(path.join(PUBLIC, 'adventure/anims.json'), (tables) => (tables['0150-0008'] = tables['0150-0002']));

  const lookX = (isShadow) => posesOf(drawingX(isShadow), { isBody, scale: SIDE, eyes: ['246,246,246', '140,83,141'] }), megaX = build('0150-0001', 'x', lookX(false));
  const lookY = (isShadow) => posesOf(drawingY(isShadow), { isBody, scale: FLOATING, eyes: ['172,50,50'] }), megaY = build('0150-0002', 'y', lookY(false));
  writeLooks([megaX, { ...megaX, shiny: true, colours: shinyX }, build('0150-0004', 'x', lookX(true)), megaY, { ...megaY, shiny: true, colours: shinyY }, build('0150-0008', 'y', lookY(true))]);

  shadowPortrait('0150-0001', '0150-0004', [[19, 21, 2, 4]], [[19, 21, 5, 6]], [[2, 0, 4, 9], [6, 0, 3, 8], [9, 0, 2, 6], [11, 0, 2, 4], [26, 0, 3, 7], [29, 0, 3, 8], [32, 0, 3, 7]]); // prettier-ignore
  shadowPortrait('0150-0002', '0150-0008', [[19, 24, 2, 4]]);
  addSkin('mewtwomegax', '0150-0004');
  addSkin('mewtwomegay', '0150-0008');
}

if (require.main === module) main();
