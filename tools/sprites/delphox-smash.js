// Builds the poses Delphox has for its basic attacks and its own looks of moves (engine patch 64-delphox-moves) from XxAlexsmashxX's
// Smash-style sheet "Delphox" (deviantart.com/xxalexsmashxx; kept in docs/smash). Delphox (0655) and Mega Delphox (0655m) keep their PMD
// sheets for everything else; the engine adds these poses to them as it loads them (engine patch 25-sheet-art). How to do the same for
// another Pokémon: docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/<dex>/<Pose>.png and its markers in public/baked2/<dex>.json, <dex>: 0655s and 0655ms
//   the same in public/baked2/shiny
//   the poses' tables: public/assets/sprites/anims.json, 0655s and 0655ms
//
// How the poses are laid out and baked: smash-poses.js. The sheet draws Delphox 75 px tall, PMD 30: every pose is cut down by one SCALE,
// so that it neither swells nor shrinks as it goes from one to the other (tests/sprites/smash-poses.test.js). So much smaller, a drawing
// keeps few of its lines: its outline is taken off first and drawn again after, black as PMD's, and so are its eyes (drawing).
// The head marker is at its mouth, as PMD's; the marker `tip` at the forked end of its stick, where its fire burns. The fire drawn at that
// end is left out: the game burns its own there.
//
// Run from the repository root: node tools/sprites/delphox-smash.js   (it writes all of the above again each time)
const { bakedSprite, beside, buildPose, cutPose, smashSheet, trunk, writeLooks } = require('./smash-poses');

const SCALE = 0.4, LARGE = 0.37; // (the second: of the drawings of it that are larger than the others)
const LINE_WEIGHT = 1.2; // how much a dark pixel counts for when several become one
const TABLE = 'public/assets/sprites/anims.json';

// The sheet's colours to PMD Delphox's. The sheet has one red for the shade of its ears and for its robe, PMD two (EAR).
const BLACK = '0,0,0', WHITE = '255,255,255', YELLOW = '255,221,62', ORANGE = '251,103,4', RED = '198,63,65', HAND = '48,48,48', STICK = '172,91,37', DARK_STICK = '104,48,20'; // prettier-ignore
const COLOURS = {
  '178,53,38': RED, '139,48,52': '142,54,54', '86,48,31': '104,29,29', '237,94,45': ORANGE, '241,133,53': ORANGE, // its robe, and the outside of its ears
  '255,223,112': YELLOW, '217,170,71': '229,172,59', '175,112,69': '228,145,31', '128,42,26': '122,39,14', // its fur
  '254,254,254': WHITE, '189,186,193': '193,174,168', '64,64,80': HAND, '32,32,48': HAND, '63,63,79': HAND, '32,32,32': HAND, '17,17,17': BLACK, '142,0,0': RED, '0,0,0': BLACK,
  '172,91,37': STICK, '129,37,8': DARK_STICK, '59,11,0': DARK_STICK, // its stick, and what it leaves in the air
  '118,92,37': '149,79,9', '151,65,13': '149,79,9', '208,165,132': '229,172,59',
}; // prettier-ignore
const EAR = '203,72,24';
/** Mega Delphox's, in PMD's purples; its broom and torches are the sheet's. */
const MEGA = { '76,46,92': '74,52,88', '47,26,64': '42,30,54', '61,60,71': HAND, '101,99,100': HAND, '54,57,62': HAND, '82,90,95': HAND, '120,132,139': '193,174,168', '190,190,190': '193,174,168', '141,69,46': '104,29,29', '130,41,32': '104,29,29' }; // prettier-ignore
/** The fire its stick leaves in the air, and that of Mega Delphox's torches: kept without the body's outline. */
const FIRE = { '255,224,128': '255,226,120', '255,128,0': '248,140,36', '218,11,11': '214,66,24', '255,225,17': '255,240,160', '251,94,77': '242,88,26' }; // prettier-ignore
/** What the colours of its body are where they draw the fire of Mega Delphox's broom and torches (`fires`). */
const BURNING = { '178,53,38': '218,11,11', '139,48,52': '218,11,11', '76,46,92': '218,11,11', '47,26,64': '218,11,11', '237,94,45': '251,94,77', '217,170,71': '255,128,0', '241,133,53': '255,128,0', '255,223,112': '255,225,17' }; // prettier-ignore
const AURA = '211,81,219'; // round it as it uses its mind: the game draws that round the pose
const BODY = new Set([...Object.values(COLOURS), ...Object.values(MEGA), EAR]);
const LINES = new Set(['0,0,0', '86,48,31', '175,112,69', '128,42,26', '59,11,0', '129,37,8', '141,69,46', '130,41,32']); // what outlines are drawn in
const STICKS = new Set([STICK, DARK_STICK]);
/** PMD Delphox's colours in its shiny sheets, and Mega Delphox's. */
const SHINY = new Map(Object.entries({
  [YELLOW]: [212, 212, 206], '229,172,59': [173, 170, 164], '228,145,31': [149, 145, 138], '149,79,9': [112, 108, 101], '193,174,168': [185, 183, 176],
  [ORANGE]: [243, 86, 79], [EAR]: [208, 50, 56], '122,39,14': [117, 19, 30], [RED]: [112, 87, 129], '142,54,54': [90, 64, 98], '104,29,29': [65, 52, 92], '74,52,88': [57, 42, 89],
})); // prettier-ignore

// The poses, [x, y, w, h] on the sheet, under the sheet's own headings. `base`: the y of the ground under a row, null where each frame
// stands on its own; `more`: for some of its frames (by their number) a part of the sheet that is left out (`without`), the parts where fire
// is drawn in its body's colours (`fires`), whether all that is in the box belongs to it (`whole`), not only the largest drawing,
// the colour of what its stick leaves in the air, where that is its paws' (`blur`), and how many times its size on the sheet it is, where
// not SCALE (`scale`). LARGE ones hold a twig 2 px thick for a stick.
const row = (base, boxes, more = {}) => boxes.map((box, i) => ({ base: base ?? box[1] + box[3], box, ...more[i] }));
const pick = (frames, order) => order.map((i) => frames[i]);
const RUN = row(347, [[29, 271, 58, 73], [90, 269, 59, 78], [153, 269, 63, 77]]); // "Run"
const JUMP = row(459, [[27, 385, 58, 74], [88, 380, 58, 76], [151, 380, 60, 77], [214, 382, 61, 75], [284, 386, 61, 73]]); // "Jump"
const SLASH = row(575, [[30, 500, 55, 75], [97, 500, 74, 75], [176, 501, 90, 74], [273, 501, 80, 74], [364, 501, 79, 74], [454, 500, 74, 75], [534, 500, 93, 75], [633, 500, 55, 75], [700, 500, 74, 75], [783, 501, 76, 74], [867, 501, 65, 74], [938, 501, 57, 74], [1001, 501, 61, 74], [1069, 501, 63, 74]]); // "Attacks"
const OPEN = row(724, [[29, 648, 53, 76], [87, 648, 54, 77], [632, 649, 53, 75]]); // its "(Aerial)", without the rays round it
const TILT = row(959, [[30, 884, 55, 75], [100, 882, 74, 75], [184, 883, 76, 74]]); // "(Tilt)"
const LIFT = row(958, [[410, 884, 70, 74], [491, 884, 72, 74], [572, 884, 59, 75]]); // "Flame Charge"
const FIRE_CHOP = row(1098, [[32, 1020, 63, 74], [99, 995, 75, 103], [188, 1006, 90, 93], [292, 1022, 87, 76], [392, 1022, 70, 74]]); // its "(Aerial)"
const FIRE_SLASH = row(1191, [[29, 1112, 55, 75], [92, 1111, 76, 75], [172, 1112, 92, 74], [271, 1117, 80, 74], [364, 1118, 79, 74], [469, 1117, 55, 74]]); // under it
const SCOOP = row(1496, [[29, 1422, 76, 74], [115, 1393, 76, 103], [202, 1412, 81, 84], [296, 1422, 79, 74]]); // "(Up Tilt)"
const FIRE_SCOOP = row(1638, [[28, 1564, 76, 74], [114, 1535, 76, 103], [201, 1554, 81, 84], [295, 1564, 79, 74]]); // its "(Aerial)"
const LOW_SWEEP = row(1860, [[27, 1799, 55, 61], [92, 1799, 73, 61], [171, 1799, 71, 61]]); // "(Down Tilt)"
const FIRE_CIRCLE = row(1971, [[29, 1896, 55, 75], [92, 1895, 76, 75], [174, 1896, 87, 76], [268, 1896, 74, 91], [353, 1895, 74, 75]], { 3: { base: 1970 } }); // its "(Aerial)"
const AIM = row(2102, [[32, 2027, 55, 75], [102, 2025, 74, 75], [186, 2026, 76, 74]]); // "(B)"
const HURL = row(2197, [[30, 2122, 74, 75], [110, 2123, 103, 74], [217, 2123, 55, 74]], { 1: { blur: '32,32,48' } }); // "(B + Left/Right)"
const RISE = row(2299, [[31, 2221, 55, 78], [88, 2221, 56, 79], [148, 2222, 55, 77], [207, 2221, 60, 77], [270, 2223, 61, 75]]); // "(B + Up)"
const GUARD = [...row(2671, [[146, 2595, 53, 76]]), ...row(2671, [[671, 2590, 82, 81]], { 0: { scale: LARGE } })]; // "(Guarding)"
const TORCH_UP = [...row(3033, [[28, 2956, 70, 77]], { 0: { without: [88, 2954, 12, 25], scale: LARGE } }), ...row(3033, [[107, 2944, 87, 89]], { 0: { without: [174, 2944, 20, 22], scale: LARGE } })]; // "Taunt"
const WIN = row(3154, [[25, 3080, 65, 74], [96, 3080, 57, 74], [159, 3080, 61, 74], [227, 3080, 63, 74], [302, 3051, 76, 103], [391, 3070, 81, 84], [483, 3075, 63, 82]], { 6: { without: [529, 3075, 17, 21], base: 3157, scale: LARGE } }); // "Win"
const LOSE = row(3154, [[615, 3077, 61, 77], [684, 3077, 61, 77]]); // "Lose"
// on the right of the sheet
const SIT = row(1627, [[2172, 1566, 53, 61]]); // "Sit down"
const FRONT = row(1751, [[1704, 1674, 63, 77], [1771, 1674, 63, 77]]); // "Jumping"
const DRAW = row(1859, [[1656, 1782, 53, 77], [1720, 1782, 67, 77], [1797, 1782, 69, 77], [1986, 1783, 53, 77], [2043, 1784, 53, 75], [2104, 1787, 56, 70], [2175, 1784, 53, 75]]); // "Attack mode"
const SHOWN = row(1966, [[2157, 1878, 73, 89]], { 0: { without: [2211, 1874, 24, 21], scale: LARGE } }); // the last of the lit ones under it
const WHEEL = row(2079, [[1638, 2002, 63, 74], [1705, 1977, 75, 103], [1794, 1988, 90, 91], [1890, 2004, 72, 91], [1973, 2004, 80, 74], [2066, 2005, 79, 73], [2171, 2004, 55, 74]], { 3: { base: 2078 } });
const CROUCH = row(2171, [[1776, 2110, 53, 61], [1839, 2110, 55, 61], [1904, 2110, 73, 61], [1986, 2110, 71, 61]]);
const CHOP = row(2289, [[1715, 2211, 63, 74], [1782, 2186, 75, 103], [1871, 2197, 90, 91], [1975, 2213, 87, 74], [2075, 2213, 70, 74], [2172, 2214, 55, 74]]);
const RAISE = row(2507, [[1837, 2429, 63, 74], [1904, 2404, 75, 103], [1993, 2403, 69, 103], [2077, 2419, 73, 87], [2159, 2432, 72, 74]]);
// Mega Delphox ("Final Smash"): on its broom, its robe streaming, and its torches flying round it
const BROOM = [[29, 3191, 74, 78], [192, 3191, 75, 80], [357, 3192, 75, 75], [524, 3191, 75, 77], [693, 3191, 75, 78], [857, 3190, 74, 79], [1017, 3189, 75, 76], [1181, 3189, 74, 77], [1347, 3190, 74, 77], [1513, 3190, 74, 76], [1678, 3190, 74, 78], [1838, 3188, 74, 81]].map((box) => ({ base: box[1] + box[3], box, fires: [[box[0], box[1] + box[3] - 14, 17, 14]] }));
const TORCHES = row(null, [[24, 3302, 91, 84], [127, 3300, 91, 91], [230, 3301, 94, 92]], { 0: { whole: true }, 1: { whole: true }, 2: { whole: true, fires: [[230, 3371, 30, 23], [236, 3310, 18, 17], [293, 3326, 14, 16]] } });

const THREE = (count) => Array(count).fill(3);
// Each pose sheet the engine gets (buildPose in smash-poses.js); `pmd`: the PMD sprite's anim its rows not drawn on the sheet show, its
// blow on the pose's; `aims`: what the engine sends out of its mouth leaves the end of its stick there. The basic attacks' hits are in
// patch 64-delphox-moves.
const POSES = {
  // basic attacks and quick moves
  TorchSlash: { side: FIRE_SLASH, ticks: [3, 3, 3, 3, 4, 3], hit: 2, pmd: 'Swing' },
  TorchChop: { side: FIRE_CHOP, ticks: [3, 3, 3, 4, 4], hit: 2, pmd: 'Attack' },
  TorchScoop: { side: FIRE_SCOOP, ticks: [3, 3, 4, 4], hit: 1, pmd: 'Swing' },
  TorchCircle: { side: FIRE_CIRCLE, ticks: [3, 3, 3, 4, 4], hit: 2, pmd: 'Swing' },
  StickSlash: { side: pick(SLASH, [0, 1, 2, 3, 4, 5]), ticks: [3, 3, 3, 3, 3, 3], hit: 2, pmd: 'Swing' },
  StickWhirl: { side: pick(SLASH, [5, 6, 7, 8, 9]), ticks: [3, 3, 3, 3, 5], hit: 3, pmd: 'Attack' },
  StickScoop: { side: SCOOP, ticks: [3, 3, 4, 4], hit: 1, pmd: 'Swing' },
  StickPoke: { side: TILT, ticks: [3, 3, 7], hit: 2, pmd: 'Attack' },
  StickChop: { side: CHOP, ticks: [3, 3, 3, 3, 4, 3], hit: 2, pmd: 'Attack' },
  StickWheel: { side: WHEEL, ticks: THREE(7), hit: 2, pmd: 'Swing' },
  LowSweep: { side: [CROUCH[0], ...LOW_SWEEP], ticks: [2, 3, 3, 6], hit: 2, pmd: 'Attack' },
  StickHurl: { side: HURL, ticks: [4, 4, 13], hit: 1, pmd: 'Swing' },
  RobeOpen: { side: OPEN, ticks: [5, 12, 4], hit: 1, pmd: 'Charge' },
  Glide: { side: RUN, ticks: THREE(3), pmd: 'Walk' },
  FloatBack: { side: JUMP, ticks: THREE(5), pmd: 'Hop' },
  // its own looks of moves
  StickDraw: { side: pick(DRAW, [0, 1, 2]), ticks: [4, 4, 6], hit: 2, pmd: 'Charge' },
  StickAim: { side: AIM, ticks: [3, 3, 8], hit: 2, aims: true, pmd: 'Shoot' },
  StickLift: { side: LIFT, ticks: [4, 4, 8], hit: 2, pmd: 'Charge' },
  StickRaise: { side: RAISE, ticks: [3, 3, 3, 8, 4], hit: 3, aims: true, pmd: 'Hop' },
  StickPlant: { side: [...pick(CHOP, [0, 1, 2]), CHOP[4], CROUCH[1]], ticks: [3, 3, 3, 4, 8], hit: 3, pmd: 'Attack' },
  MindRise: { side: RISE, ticks: [5, 5, 5, 5, 5], hit: 1, pmd: 'Charge' },
  MindPush: { side: pick(DRAW, [4, 5, 6]), ticks: [4, 6, 8], hit: 2, pmd: 'Shoot' },
  MindGuard: { side: GUARD, ticks: [4, 8], hit: 1, pmd: 'Charge' },
  TorchShow: { side: TORCH_UP, ticks: [6, 8], hit: 1, pmd: 'Charge' },
  TorchPose: { side: SHOWN, ticks: [8], pmd: 'Charge' },
  SitCalm: { side: [...SIT, CROUCH[0]], ticks: [8, 8], pmd: 'Charge' },
  Spent: { side: LOSE, ticks: [8, 8], pmd: 'Idle' },
  ArmsWide: { viewer: FRONT, ticks: [6, 6], hit: 0, pmd: 'Charge' },
  Win: { viewer: WIN, ticks: [4, 4, 4, 4, 4, 5, 60] },
}; // prettier-ignore
/** Mega Delphox's; for the others it plays its own sheets (PB_MT_STAND_INS, patch 64). */
const MEGA_POSES = {
  Glide: { side: BROOM, ticks: THREE(12), pmd: 'Walk' },
  StickAim: { side: pick(TORCHES, [2, 1, 0]), ticks: [3, 3, 8], hit: 2, pmd: 'Shoot' },
  StickRaise: { side: pick(TORCHES, [0, 2, 1, 1, 0]), ticks: [3, 3, 3, 8, 4], hit: 3, pmd: 'Hop' },
  MindRise: { side: pick(TORCHES, [0, 2, 1, 2, 0]), ticks: [5, 5, 5, 5, 5], hit: 1, pmd: 'Charge' },
}; // prettier-ignore

const img = smashSheet('delphox_sprite_sheet_credits_desc_by_xxalexsmashxx_dllcru7.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0);
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]], ROUND = [...AROUND, [1, 1], [1, -1], [-1, 1], [-1, -1]]; // prettier-ignore
const numbers = (colour) => colour.split(',').map(Number);

/** The colour of the sheet a pixel is meant to be: where the sheet's aura shows through, the nearest of the body's. */
const nearest = new Map();
function known(colour) {
  if (COLOURS[colour] || MEGA[colour] || FIRE[colour]) return colour;
  const away = (other) => numbers(other).reduce((sum, v, i) => sum + Math.abs(v - numbers(colour)[i]), 0);
  if (!nearest.has(colour)) nearest.set(colour, Object.keys(COLOURS).sort((a, b) => away(a) - away(b))[0]);
  return nearest.get(colour);
}

/** The parts of a frame that hang together by colours `test` takes, as lists of pixel numbers. */
function parts({ w, h, px }, test) {
  const seen = new Uint8Array(w * h), found = [];
  px.forEach((_, start) => {
    if (seen[start] || !test(px[start])) return;
    const next = [start];
    seen[start] = 1;
    for (const i of next)
      for (const [dx, dy] of ROUND) {
        const x = (i % w) + dx, y = Math.floor(i / w) + dy, n = y * w + x;
        if (x >= 0 && y >= 0 && x < w && y < h && !seen[n] && test(px[n])) (seen[n] = 1), next.push(n);
      }
    found.push(next);
  });
  return found;
}

/** The pixels of a frame that belong to it, as 'r,g,b' of the sheet, or null. */
function cutOut({ box: [x0, y0, w, h], without, fires = [], whole }) {
  const isIn = ([left, top, width, height], x, y) => x >= left && y >= top && x < left + width && y < top + height;
  const px = Array.from({ length: w * h }, (_, i) => {
    const x = x0 + (i % w), y = y0 + Math.floor(i / w), colour = at(x, y);
    if (colour === BACKGROUND || colour === AURA || (without && isIn(without, x, y))) return null;
    return (fires.some((fire) => isIn(fire, x, y)) && BURNING[colour]) || known(colour);
  });
  if (whole) return { w, h, px };
  const largest = new Set(parts({ w, h, px }, Boolean).sort((a, b) => b.length - a.length)[0]);
  return { w, h, px: px.map((colour, i) => (largest.has(i) ? colour : null)) };
}

/** Its eyes in a frame, however it is turned: where the red of one is ([x, y]), and on which side of it is its white (-1 left, 1 right). */
function eyesOf(get, w, h) {
  const eyes = [], isWhite = (x, y) => get(x, y) === '254,254,254', isBlack = (x, y) => get(x, y) === BLACK, isRed = (x, y) => get(x, y) === '178,53,38', isOrange = (x, y) => get(x, y) === '237,94,45'; // prettier-ignore
  for (let y = 1; y < h; y++)
    for (let x = 1; x < w; x++) {
      const white = isWhite(x - 1, y) ? -1 : isWhite(x + 1, y) ? 1 : 0, pupil = x - white; // (the white is on the side it looks away from)
      if (!white || eyes.some((eye) => Math.abs(eye[0] - x) < 3 && y - eye[1] < 3)) continue;
      if (get(x, y) === '128,42,26' ? (isBlack(x, y - 1) && isRed(pupil, y)) || isBlack(pupil, y) || isBlack(x - 2, y) || isOrange(x, y + 1) : isRed(x, y) || isOrange(x, y) ? isWhite(pupil, y) || (isRed(x, y) && get(pupil, y) === '128,42,26') || (isBlack(pupil, y) && (isRed(x, y - 1) || isBlack(x, y - 1) || get(x, y - 1) === '217,170,71')) : false) eyes.push([x, y, white]); // prettier-ignore
    }
  return eyes;
}

/**
 * A frame PMD's size and in its colours, as a picture of its own with 1 px round it; its eyes there, and which way each has its white.
 * The outline is taken off before the frame is made smaller, or it would be there in some places and not in others, and drawn after.
 * @param {object} colours  what each colour of the sheet becomes
 */
function drawing(frame, colours) {
  const { w, h, px } = cutOut(frame), { scale = SCALE } = frame, small = { w: Math.ceil(w * scale) + 2, h: Math.ceil(h * scale) + 2 };
  if (frame.blur) px.forEach((colour, i) => colour === frame.blur && (px[i] = '129,37,8'));
  const get = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? px[y * w + x] : null), eyes = eyesOf(get, w, h);
  const isEdge = (x, y) => LINES.has(get(x, y)) && !(scale === LARGE && STICKS.has(colours[get(x, y)])) && ROUND.some(([dx, dy]) => !get(x + dx, y + dy));
  // its ears: where the red hangs together with the orange, over its mouth
  const mouth = eyes.length ? eyes[0][1] + 6 : h * 0.4, ears = new Set();
  for (const part of parts({ w, h, px }, (colour) => colour === '178,53,38' || colour === '237,94,45' || colour === '241,133,53')) {
    const orange = part.filter((i) => px[i] !== '178,53,38').length, middle = part.reduce((sum, i) => sum + Math.floor(i / w), 0) / part.length;
    if (middle < mouth && orange > part.length * 0.15) part.forEach((i) => ears.add(i));
  }
  const to = (x, y) => (!get(x, y) || isEdge(x, y) ? null : ears.has(y * w + x) && get(x, y) === '178,53,38' ? EAR : colours[get(x, y)] || FIRE[get(x, y)]);
  const data = new Uint8Array(small.w * small.h * 4), put = (x, y, colour) => data.set([...numbers(colour), 255], (y * small.w + x) * 4);
  const covered = (cell, i) => Math.min((cell + 1) / scale, i + 1) - Math.max(cell / scale, i);
  for (let y = 0; y < small.h - 2; y++)
    for (let x = 0; x < small.w - 2; x++) {
      const votes = new Map();
      for (let v = Math.floor(y / scale); v < Math.min(h, (y + 1) / scale); v++)
        for (let u = Math.floor(x / scale); u < Math.min(w, (x + 1) / scale); u++) {
          const colour = to(u, v);
          // (its stick is 3 px thick, less than a pixel of PMD's)
          votes.set(colour, (votes.get(colour) || 0) + covered(x, u) * covered(y, v) * (colour === BLACK ? LINE_WEIGHT : STICKS.has(colour) ? 2 : 1));
        }
      const [[most]] = [...votes].sort((a, b) => b[1] - a[1]);
      if (most) put(x + 1, y + 1, most);
    }
  const colourAt = (x, y) => x >= 0 && y >= 0 && x < small.w && y < small.h && data[(y * small.w + x) * 4 + 3] && data.subarray((y * small.w + x) * 4, (y * small.w + x) * 4 + 3).join();
  const isBody = (x, y) => BODY.has(colourAt(x, y)) && !STICKS.has(colourAt(x, y)), outline = []; // prettier-ignore
  for (let y = 0; y < small.h; y++) for (let x = 0; x < small.w; x++) if (!colourAt(x, y) && AROUND.some(([dx, dy]) => isBody(x + dx, y + dy))) outline.push([x, y]);
  for (const [x, y] of outline) put(x, y, BLACK);
  // the eyes as PMD draws them: orange, dark over it, white beside it
  const seen = eyes.map(([x, y, white]) => [Math.floor((x + 0.5) * scale) + 1, Math.floor((y + 0.5) * scale) + 1, white]);
  for (const [x, y, white] of seen) put(x, y - 1, BLACK), put(x, y, ORANGE), put(x + white, y, WHITE);
  return { img: { width: small.w, height: small.h, data }, eyes: seen };
}

/** The head's pixels, whose middle is its mouth: before and under its eye (under both, seen from the front); or, its face hidden, over its trunk. */
function head(px, w, h, { eyes, viewer }) {
  if (eyes.length) return eyes.map(([x, y]) => [x + (viewer ? 0 : 2), y + 2]);
  const { x, y } = trunk({ w, h, body: Array.from({ length: w * h }, (_, i) => px[i * 4 + 3]) });
  return [[x + 1, y - 8]];
}

/** The end of its stick: the stick's pixel farthest from its trunk, or its hand where it holds none. */
function tipOf({ px, w, h, hand }, { x: tx, y: ty }) {
  let tip = hand, far = 0;
  for (let i = 0; i < w * h; i++) {
    const x = i % w, y = Math.floor(i / w), away = Math.hypot(x - tx, y - ty);
    if (px[i * 4 + 3] && away > far && STICKS.has(px.subarray(i * 4, i * 4 + 3).join())) (tip = { x, y }), (far = away);
  }
  return tip;
}

/** The poses of a row of the sheet, PMD's size, in a look's colours. */
const posesOf = (colours) => (frames, behind, { viewer, aims }) =>
  frames.map((frame) => {
    const { img: own, eyes } = drawing(frame, colours);
    const sheet = { img: own, toColour: (colour) => colour, isBody: (colour) => BODY.has(colour), head };
    const pose = cutPose(sheet, [0, 0, own.width, own.height], { base: Math.round((frame.base - frame.box[1]) * (frame.scale || SCALE)) + 2, eyes, viewer });
    const centroid = trunk(pose), tip = tipOf(pose, centroid);
    return { ...pose, centroid, marks: { tip, ...(aims && { head: tip }) } };
  });

/** `read`, which reads each of its PMD sheets once only: many poses share one. */
const once = (read, kept = new Map()) => (anim) => kept.get(anim) || kept.set(anim, read(anim)).get(anim);

for (const { dex, poses, colours } of [{ dex: '0655', poses: POSES, colours: COLOURS }, { dex: '0655m', poses: MEGA_POSES, colours: { ...COLOURS, ...MEGA } }]) {
  const { species, table, pmdSheet, pmdMarkers } = bakedSprite(dex, TABLE), look = { poses: posesOf(colours), table, pmdSheet: once(pmdSheet), pmdMarkers };
  const built = Object.entries(poses).map(([name, spec]) => {
    const pmd = spec.pmd && { anim: spec.pmd, frames: beside(species.anims[spec.pmd], spec.ticks.length, spec.hit) };
    return buildPose(name, { ...spec, pmd }, look);
  });
  writeLooks([{ dex: `${dex}s`, built, species }, { dex: `${dex}s`, shiny: true, built, colours: SHINY, species }], TABLE);
  console.log(`${dex}s: ${built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', ')}`);
}
