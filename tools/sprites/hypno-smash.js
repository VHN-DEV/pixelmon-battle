// Builds the poses Hypno has for its basic attacks and its own looks of moves (engine patch 125-hypno-moves) from the Smash-style sheet
// "Hypno" of XxAlexsmashxX (deviantart.com/xxalexsmashxx; art by Davidgreen123; kept in docs/smash). It keeps its PMD sheets for
// everything else; the engine adds these poses to them as it loads them (engine patch 25-sheet-art). How to do the same for another
// Pokémon: docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/0097s/<Pose>.png and its markers in public/baked2/0097s.json; the same in public/baked2/shiny
//   the poses' tables: public/assets/sprites/anims.json
//
// How the poses are laid out and baked: smash-poses.js. The sheet draws Hypno 43 px tall, PMD 26: every pose is cut down by one SCALE, so
// that it neither swells nor shrinks as it goes from one to the other (tests/sprites/smash-poses.test.js), and takes PMD's colours. What a
// kick leaves in the air stays in the poses, paler and without an outline; the light it gives off is left out: the engine draws it
// (hypno-smash-fx.js). The head marker is at its mouth, the hands' at the hand, foot or head it strikes with, and `coin` is its pendulum's.
//
// Run from the repository root: node tools/sprites/hypno-smash.js   (it writes all of the above again each time)
const { bakedSprite, beside, buildPose, cutPose, drawSmall, smashSheet, trunk, writeLooks } = require('./smash-poses');

const SCALE = 0.62, SITE = 'public/assets/sprites/anims.json'; // prettier-ignore
/** How much a pixel of a line within the body counts as the frame is made smaller. */
const LINE_WEIGHT = 0.42;

// The sheet's colours to PMD Hypno's
const BLACK = '0,0,0', YELLOW = '255,247,0', GOLD = '223,183,0', BROWN = '167,111,0', WHITE = '255,255,255', FUR = '191,207,247', STEEL = '103,135,175', LIT = '255,0,128'; // prettier-ignore
const COLOURS = {
  '0,0,0': BLACK, '8,8,8': BLACK, '17,19,19': BLACK, '255,255,0': YELLOW, '255,242,0': YELLOW, '244,140,0': GOLD, '230,132,0': GOLD, '69,8,0': BROWN, '118,33,0': BROWN,
  '236,236,255': WHITE, '185,185,255': FUR, '246,239,235': WHITE, '255,0,128': LIT, '192,209,230': FUR, '236,245,255': WHITE, '144,152,162': STEEL, '190,1,5': BROWN, '254,48,53': BROWN,
}; // prettier-ignore
/** The black of its eyes: apart from the lines while the frame is made smaller, that it may not be lost. */
const PUPIL = '0,0,1', EYES = new Set(['246,239,235', '255,0,128']); // prettier-ignore
/** Its pendulum's. */
const COIN = new Set(['192,209,230', '236,245,255', '144,152,162']);
/** What a kick leaves in the air. */
const AIR = { '255,255,0': '255,251,176', '244,140,0': '250,226,120' };
/** What PMD's colours are in its shiny sheets (which are the same drawings), and the air's beside them. */
const SHINY = { [YELLOW]: '255,171,202', [GOLD]: '227,115,184', [BROWN]: '149,74,108', [FUR]: '224,208,170', [STEEL]: '165,122,78', '255,251,176': '255,226,238', '250,226,120': '250,190,220' }; // prettier-ignore

// The poses, [x, y, w, h], under the sheet's own headings. `base`: the y of the ground under a row, or null: each frame's own lowest
// pixel; `how`: `air`: what a kick leaves in the air is there too, within these [left, top, right, bottom] of the box; `without`: parts of
// the box that are not its own; `foot`: it strikes with its foot, or its hand, that reaches farthest; `up`: with what it holds highest;
// `brow`: with its head, `down`: which it has bent down; `at`: with its hand there; `blur`: too fast for a line round it.
const row = (base, boxes, how) => boxes.map((box) => ({ base: base ?? box[1] + box[3], box, ...how }));
const pick = (frames, order) => order.map((i) => frames[i]);
const off = (up, frames) => frames.map((frame, i) => ({ ...frame, base: frame.base + (Array.isArray(up) ? up[i] : up) }));
/** The frames, those whose numbers are in `which` with `how` too. */
const but = (frames, which, how) => frames.map((frame, i) => (which.includes(i) ? { ...frame, ...how } : frame));
const FAR = { foot: true }, HIGH = { up: true }, BROW = { brow: true }, DOWN = { down: true }; // prettier-ignore
const CROUCH = row(79, [[323, 44, 36, 35]]); // "Crouch"
const RUN = row(216, [[23, 176, 45, 40], [75, 178, 42, 39], [124, 177, 42, 40], [168, 176, 47, 40], [221, 178, 43, 39], [271, 177, 42, 40]]); // "Running"
const JUMP = row(null, [[20, 264, 34, 39], [60, 250, 34, 50], [99, 246, 34, 49], [136, 248, 39, 53], [182, 264, 36, 39]]); // "Jump"
const JABS = but(row(381, [[22, 342, 33, 39], [59, 342, 33, 39], [96, 346, 45, 35], [144, 344, 43, 37], [193, 342, 37, 39], [234, 344, 28, 37], [269, 345, 48, 37], [320, 345, 42, 37], [366, 342, 34, 39], [405, 342, 41, 39], [451, 343, 40, 38], [496, 339, 41, 42]], FAR), [5], { at: [5, 9] }); // "Attacks" (the sixth's fist is drawn back)
const HIGH_KICK = row(null, [[23, 424, 36, 42]], FAR); // their "(Aerial)"
const BUTT = but(row(549, [[24, 504, 38, 45], [73, 501, 40, 49], [117, 501, 45, 49], [223, 519, 49, 30], [276, 517, 43, 32], [327, 510, 34, 39]], BROW), [3, 4], DOWN); // "Left/Right Smash", Headbutt
const SWING = but(but(row(633, [[23, 594, 34, 39], [67, 598, 45, 35], [120, 594, 43, 39], [169, 594, 52, 39], [226, 591, 51, 42], [328, 590, 43, 43], [374, 594, 35, 39]], FAR), [3], { without: [[42, 12, 52, 39]] }), [4], { without: [[35, 0, 51, 8], [40, 8, 51, 42]] }); // "(Tilt)"
const LEAP = row(633, [[467, 593, 34, 39], [747, 582, 49, 51]], FAR); // beside it
const JET = but(row(null, [[1234, 997, 32, 50], [1270, 995, 44, 53], [1320, 995, 44, 53], [1370, 995, 42, 53], [1421, 1001, 32, 43], [1463, 1002, 51, 39], [1519, 1002, 45, 39], [1573, 1000, 29, 45]], FAR), [4], { at: [7, 9] }); // its "(Aerial)"
const SPIN = but(but(row(null, [[24, 736, 22, 41], [59, 736, 75, 43], [140, 735, 72, 46], [215, 734, 33, 47], [262, 732, 36, 47], [305, 731, 44, 46]], { back: true }), [1], { air: [[0, 9, 24, 35], [24, 26, 38, 35], [48, 32, 52, 35]] }), [2], { air: [[0, 8, 24, 30]] }); // under it: it kicks behind itself
const RAISED = but(but(row(1002, [[22, 963, 28, 39], [61, 958, 39, 44], [111, 959, 38, 43], [158, 959, 37, 43], [206, 960, 35, 42]], HIGH), [1], { air: [[19, 0, 39, 12], [26, 12, 39, 28], [22, 25, 30, 28]] }), [2], { without: [[23, 0, 38, 7], [13, 0, 16, 6]] }); // "(Up Tilt)"
const FLIP = but(but(but(row(null, [[22, 1051, 33, 42], [62, 1049, 42, 45], [110, 1039, 54, 57], [175, 1040, 50, 48], [244, 1040, 49, 47], [318, 1048, 35, 44], [366, 1050, 28, 46]], HIGH), [2], { air: [[14, 0, 54, 16], [41, 12, 54, 45], [28, 12, 41, 20]] }), [3], { air: [[0, 0, 14, 27], [14, 0, 50, 13], [14, 13, 21, 22]] }), [4], { without: [[0, 0, 11, 26], [11, 0, 49, 9]] }); // its "(Aerial)"
const GLEAM = row(895, [[21, 848, 49, 47], [74, 849, 48, 46], [679, 855, 40, 41], [726, 857, 47, 39]]); // "Up + A", Dazzling Gleam
const REACH = but(row(1189, [[20, 1144, 59, 45], [84, 1132, 53, 57], [147, 1133, 34, 56], [188, 1135, 33, 54], [228, 1150, 42, 39], [319, 1151, 40, 38], [787, 1150, 42, 39], [835, 1150, 38, 39]]), [1], { air: [[0, 0, 13, 32], [43, 0, 53, 32]] }); // "Down + A"
const LOW = row(1265, [[21, 1231, 36, 34], [157, 1232, 40, 33], [204, 1231, 36, 34]], FAR); // "(Down Tilt)", Low Kick
const STOMP = row(null, [[1453, 1572, 41, 42], [1502, 1569, 49, 61], [1559, 1570, 49, 55]], { low: true }); // its "(Aerial)"
const PENDULUM = row(1437, [[21, 1398, 41, 39], [67, 1399, 40, 38], [112, 1395, 41, 42]], FAR); // "B", Hypnosis
const CUT = but(row(1516, [[25, 1477, 34, 39], [118, 1475, 36, 41], [165, 1477, 38, 39]], FAR), [1], { at: [33, 27] }); // "B + Left/Right", Psycho Cut
const RISE = row(1580, [[23, 1549, 34, 31], [64, 1525, 26, 55], [101, 1525, 26, 52], [134, 1525, 45, 49]], HIGH); // "B + Up", Zen Headbutt
const HURT = row(1750, [[21, 1708, 47, 42], [75, 1711, 47, 39], [131, 1708, 22, 41], [161, 1704, 43, 43], [211, 1727, 64, 26], [279, 1727, 56, 26], [342, 1717, 26, 33], [379, 1710, 28, 39], [427, 1711, 36, 39]]); // "Damage"
const BALL = row(null, [[21, 1779, 22, 25], [50, 1782, 25, 22], [82, 1779, 22, 25], [109, 1782, 25, 22]], { blur: true, by: 1.15 }); // "(Rolling)", drawn a little small there for a body curled up
const SMUG = row(null, [[158, 1774, 43, 43]]), LEAPS = row(null, [[158, 1831, 47, 49], [697, 1776, 35, 50]]), SITS = row(null, [[687, 1842, 26, 35], [717, 1843, 26, 34]]); // "Other moves"
const GUARD = row(null, [[1521, 945, 37, 39], [1565, 946, 35, 38]]); // "(Guarding)"
const IDLY = row(2071, [[22, 2029, 35, 42], [66, 2029, 33, 42], [110, 2029, 30, 42]]); // "Taunt"
const MEDITATES = row(1755, [[1198, 1710, 59, 45], [1327, 1699, 34, 56], [1371, 1701, 33, 54], [1501, 1717, 28, 38], [1536, 1716, 28, 39], [1572, 1716, 34, 39]]); // "dthrow"
const PALM = but(row(2202, [[21, 2163, 35, 39], [65, 2163, 34, 39], [110, 2165, 45, 37], [161, 2165, 39, 37], [207, 2162, 34, 39]], FAR), [0], { at: [27, 20] }); // "fthrow", Shadow Ball
const WIN = row(null, [[20, 2506, 45, 47]]), LOSES = row(null, [[105, 2516, 37, 34]]), FOLDS = row(2550, [[163, 2508, 29, 42], [201, 2508, 29, 42], [239, 2508, 29, 42], [277, 2508, 29, 42]]); // "Win", "Lose"
const WILD = but(row(2649, [[17, 2604, 59, 45], [81, 2592, 53, 57], [144, 2593, 34, 56], [185, 2595, 33, 54]]), [1], { air: [[0, 0, 13, 32], [43, 0, 53, 32]] }); // "Final Smash": its eyes are alight
const DIVE = but(but(but(but(row(null, [[1216, 1850, 30, 45], [1254, 1862, 39, 33], [1302, 1841, 45, 44], [1362, 1843, 52, 48], [1423, 1859, 49, 33], [1481, 1865, 42, 31], [1530, 1859, 32, 39], [1570, 1857, 32, 42]], BROW), [2], { air: [[0, 0, 28, 14], [0, 14, 19, 45]] }), [3], { ...DOWN, air: [[0, 0, 40, 21], [40, 0, 52, 27], [43, 33, 52, 48]] }), [4], { ...DOWN, without: [[43, 0, 52, 9], [40, 18, 49, 33]] }), [5], { ...DOWN, without: [[38, 6, 52, 48]] }); // "up air": a somersault, head first
const LEAP_KICK = row(null, [[1465, 1643, 25, 39], [1497, 1646, 41, 34], [1545, 1643, 25, 39]], BROW); // beside it
/** A leap leaves the ground and comes down again. */
const arc = (high, frames) => off(frames.map((_, i) => Math.round(Math.sin((i / (frames.length - 1)) * Math.PI) * high)), frames);

// Each pose sheet the engine gets (buildPose in smash-poses.js); `pmd`: the PMD sprite's anim its rows not drawn on the sheet show, its
// blow on the pose's. The basic attacks' hits are in patch 125.
const charge = (...frames) => ({ anim: 'Charge', frames });
const POSES = {
  // basic attacks and quick moves
  CoinJab: { side: pick(JABS, [0, 2, 3, 4]), ticks: [3, 4, 5, 4], hit: 1, pmd: 'Attack' },
  LongJab: { side: pick(JABS, [5, 6, 7, 8]), ticks: [4, 5, 4, 4], hit: 1, pmd: 'Punch' },
  CoinSwing: { side: pick(SWING, [0, 1, 2, 3, 4, 5]), ticks: [3, 4, 3, 4, 4, 4], hit: 3, pmd: 'Swing' },
  LeapSwipe: { side: off([0, 6, 8, 2], [LEAP[0], LEAP[1], LEAP[1], JUMP[4]]), ticks: [4, 4, 4, 4], hit: 1, pmd: 'Swing' },
  AirPunch: { side: off([4, 6, 7, 7, 6, 5, 4], pick(JET, [0, 1, 2, 4, 5, 6, 7])), ticks: [3, 3, 3, 3, 5, 3, 3], hit: 4, pmd: 'Punch' },
  BackKick: { side: off([3, 5, 6, 5, 4, 2], SPIN), ticks: [3, 4, 4, 3, 3, 3], hit: 1, turned: true, pmd: 'Attack' },
  LiftedHand: { side: RAISED, ticks: [4, 4, 4, 3, 4], hit: 1, pmd: 'Swing' },
  FlipKick: { side: off([2, 6, 8, 9, 8, 5, 2], FLIP), ticks: [3, 3, 4, 4, 3, 3, 3], hit: 2, pmd: 'Attack' },
  HeelDrop: { side: off([10, 8, 0, 0], [STOMP[0], STOMP[0], STOMP[1], STOMP[2]]), ticks: [4, 3, 5, 5], hit: 2, pmd: 'Hop' },
  LowSweep: { side: pick(LOW, [0, 1, 1, 2]), ticks: [4, 3, 6, 4], hit: 1, pmd: 'Attack' },
  HighKick: { side: off([0, 4, 5, 0], [JABS[5], HIGH_KICK[0], HIGH_KICK[0], JABS[8]]), ticks: [4, 4, 4, 4], hit: 1, pmd: 'Attack' },
  Vaults: { side: off([4, 6, 4, 0], [LEAP_KICK[0], LEAP_KICK[1], LEAP_KICK[1], LEAP_KICK[2]]), ticks: [3, 4, 4, 4], hit: 1, pmd: 'Attack' },
  BrowSmash: { side: pick(BUTT, [0, 1, 2, 3, 3, 4, 5]), ticks: [4, 5, 6, 3, 6, 4, 4], hit: 3, pmd: 'Attack' },
  Tumbles: { side: off([4, 7, 9, 9, 6, 4, 2, 0], DIVE), ticks: [3, 3, 3, 4, 4, 3, 3, 3], hit: 3, pmd: 'Attack' },
  HandCut: { side: pick(CUT, [0, 1, 1, 2]), ticks: [5, 3, 6, 4], hit: 1, pmd: 'Swing' },
  RollsUp: { side: off(2, BALL), ticks: [2, 2, 2, 2], pmd: 'Rotate' },
  Sprints: { side: RUN, ticks: [3, 3, 3, 3, 3, 3], pmd: { anim: 'Walk', frames: [0, 1, 1, 2, 3, 3] } },
  // its moves
  SwaysCoin: { side: pick(PENDULUM, [0, 1, 2, 1]), ticks: [7, 6, 7, 6], hit: 0, pmd: charge(2, 4, 6, 4) },
  PointsAt: { side: [JABS[8], JABS[9], JABS[10], JABS[11]], ticks: [4, 6, 6, 6], hit: 1, pmd: 'Shoot' },
  SwaysIdly: { side: pick(IDLY, [0, 1, 2, 1]), ticks: [6, 6, 6, 6], pmd: charge(0, 2, 4, 2) },
  LiftsArms: { side: pick(REACH, [0, 1, 2, 3]), ticks: [5, 3, 6, 6], pmd: charge(0, 3, 5, 7) },
  EyesShut: { side: pick(REACH, [4, 5, 6, 5]), ticks: [6, 6, 6, 6], hit: 0, pmd: 'Double' },
  EyesLit: { side: WILD, ticks: [5, 3, 6, 6], pmd: charge(0, 3, 5, 7) },
  Exults: { side: pick(GLEAM, [0, 1]), ticks: [6, 6], pmd: charge(2, 4) },
  Crouches: { side: pick(GLEAM, [2, 3]), ticks: [8, 6], hit: 0, pmd: charge(5, 6) },
  Palms: { side: PALM, ticks: [5, 5, 4, 8, 4], hit: 2, pmd: 'Shoot' },
  Springs: { side: RISE, ticks: [5, 4, 5, 5], hit: 1, pmd: 'Hop' },
  SitsStill: { side: pick(MEDITATES, [3, 4, 3, 4]), ticks: [8, 8, 8, 8], pmd: { anim: 'Sleep', frames: [0, 1, 0, 1] } },
  Dozes: { side: pick(SITS, [0, 1]), ticks: [14, 14], pmd: { anim: 'Sleep', frames: [0, 1] } },
  GuardsFace: { side: GUARD, ticks: [6, 6], pmd: { anim: 'Hurt', frames: [0, 0] } },
  FoldsArms: { side: FOLDS, ticks: [6, 6, 6, 6], pmd: charge(0, 2, 4, 6) },
  LeansBack: { side: [SMUG[0], SMUG[0]], ticks: [7, 7], pmd: charge(2, 4) },
  LeapsUp: { side: off([0, 4, 6, 6, 2], [CROUCH[0], LEAPS[1], LEAPS[1], LEAPS[0], JUMP[4]]), ticks: [4, 4, 4, 6, 4], hit: 1, pmd: 'Hop' },
  Hangs: { side: off([6, 8, 8, 5], pick(JUMP, [1, 2, 3, 3])), ticks: [5, 5, 5, 5], pmd: { anim: 'Hop', frames: [2, 4, 6, 8] } },
  Reels: { side: pick(HURT, [0, 1, 0]), ticks: [5, 6, 6], pmd: 'Hurt' },
  FliesBack: { side: off([4, 8, 4], pick(HURT, [2, 3, 3])), ticks: [4, 6, 5], pmd: { anim: 'Hurt', frames: [0, 1, 1] } },
  LiesFlat: { side: pick(HURT, [4, 5, 6, 7, 8]), ticks: [7, 7, 6, 6, 5], pmd: { anim: 'Hurt', frames: [0, 1, 1, 1, 0] } },
  Sulks: { side: [LOSES[0], LOSES[0]], ticks: [9, 9], pmd: { anim: 'Sleep', frames: [0, 1] } },
  Win: { viewer: [...arc(10, pick(JUMP, [0, 1, 2, 3, 4])), PENDULUM[0], PENDULUM[1], PENDULUM[2], SMUG[0], WIN[0]], ticks: [4, 4, 4, 4, 5, 8, 7, 8, 12, 60] },
}; // prettier-ignore

const numbers = (colour) => colour.split(',').map(Number);
const img = smashSheet('hypno_sprite_sheet_credits_desc_by_xxalexsmashxx_dllcdyj.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]], NEAR = [...AROUND, [1, 1], [1, -1], [-1, 1], [-1, -1]]; // prettier-ignore

const isIn = (parts, x, y) => parts.some(([left, top, right, bottom]) => x >= left && x < right && y >= top && y < bottom);
/** The pixels of a frame as 'r,g,b' of the sheet, but for the light on it and the pieces that do not hang together with it: the drawing with the most of the black line. */
function cutOut({ box: [x0, y0, w, h], without = [] }) {
  const px = Array.from({ length: w * h }, (_, i) => [i % w, Math.floor(i / w)]).map(([x, y]) => (COLOURS[at(x0 + x, y0 + y)] && !isIn(without, x, y) ? at(x0 + x, y0 + y) : null)); // prettier-ignore
  const rest = new Set(px.keys().filter((i) => px[i]));
  let largest = [], most = 0;
  for (const start of rest) {
    const part = [start];
    rest.delete(start);
    for (const i of part) for (const [dx, dy] of NEAR) if ((i % w) + dx >= 0 && (i % w) + dx < w && rest.delete(i + dy * w + dx)) part.push(i + dy * w + dx); // prettier-ignore
    const weight = part.reduce((sum, i) => sum + (COLOURS[px[i]] === BLACK ? 100 : 1), 0);
    if (weight > most) (largest = part), (most = weight);
  }
  const joined = new Set(largest);
  return px.map((colour, i) => (joined.has(i) ? colour : null));
}

const middle = (points) => points.length && [0, 1].map((n) => points.reduce((sum, p) => sum + p[n], 0) / points.length);
/** A frame PMD's size and in its colours, as a picture of its own with 1 px round it (drawSmall), and its mouth and its coin there, [x, y]. */
function drawing(frame) {
  const { box, air = [], blur, by = 1 } = frame, scale = SCALE * by, [, , w, h] = box, px = cutOut(frame), get = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? px[y * w + x] : null); // prettier-ignore
  const isBlack = (x, y) => COLOURS[get(x, y)] === BLACK, beside = (x, y, is) => AROUND.filter(([dx, dy]) => is(x + dx, y + dy)).length;
  const isAir = (x, y) => Boolean(AIR[get(x, y)]) && isIn(air, x, y);
  const isEdge = (x, y) => !blur && isBlack(x, y) && AROUND.some(([dx, dy]) => !get(x + dx, y + dy) || isAir(x + dx, y + dy));
  // (its shaded side is darkest along its lines)
  const paint = (x, y) => (COLOURS[get(x, y)] === GOLD && beside(x, y, isBlack) > 1 ? BROWN : isBlack(x, y) && beside(x, y, (u, v) => EYES.has(get(u, v))) ? PUPIL : COLOURS[get(x, y)]); // prettier-ignore
  const colourAt = (x, y) => (!get(x, y) || isEdge(x, y) ? null : isAir(x, y) ? AIR[get(x, y)] : paint(x, y));
  const small = drawSmall({ w, h, scale, colourAt, isEdge, lineWeight: LINE_WEIGHT });
  // the pendulum's string, a line with nothing beside it, which the smaller picture would lose
  const isString = (x, y) => isBlack(x, y) && !blur && NEAR.every(([dx, dy]) => !get(x + dx, y + dy) || isBlack(x + dx, y + dy)); // prettier-ignore
  const points = px.map((_, i) => [i % w, Math.floor(i / w)]);
  for (const [x, y] of points.filter(([x, y]) => isString(x, y))) {
    const o = (Math.floor((y + 0.5) * scale + 1) * small.width + Math.floor((x + 0.5) * scale + 1)) * 4;
    if (!small.data[o + 3]) small.data.set([...numbers(BLACK), 255], o);
  }
  const which = (is) => middle(points.filter(([x, y]) => is(get(x, y)))), place = ([x, y]) => [x * scale + 1, y * scale + 1];
  const eyes = which((c) => EYES.has(c)), ear = which((c) => c === '69,8,0' || c === '118,33,0'), coin = which((c) => COIN.has(c)); // prettier-ignore
  const mouth = frame.down ? [ear[0] - 3, ear[1] + 6] : eyes ? [eyes[0] + 5, eyes[1] + 6] : ear ? [ear[0] + 11, ear[1] + 11] : [w * 0.6, h * 0.3]; // prettier-ignore
  const brow = frame.down ? [ear[0] + 4, ear[1]] : [mouth[0] + 2, mouth[1] - 8], hand = frame.at || (frame.brow && brow);
  return { small, mouth: place(mouth), coin: coin && place(coin), hand: hand && place(hand) };
}

/** The poses of a row of the sheet, PMD's size. */
const BODY = new Set(Object.values(COLOURS));
const posesOf = (frames) =>
  frames.map((frame) => {
    const { small, mouth, coin, hand: told } = drawing(frame);
    const pose = cutPose({ img: small, toColour: (colour) => (colour === PUPIL ? BLACK : colour), isBody: (colour) => BODY.has(colour), head: () => [mouth] }, [0, 0, small.width, small.height], { base: Math.round((frame.base - frame.box[1]) * SCALE * (frame.by || 1)) + 2 }); // prettier-ignore
    // what it strikes with: what reaches farthest forward of it but for its pendulum, or, `up`, highest, `low`, lowest, `back`, behind it
    const points = Array.from(pose.body, (on, i) => on && [i % pose.w, Math.floor(i / pose.w)]).filter((p) => p && (!coin || Math.hypot(p[0] - coin[0], p[1] - coin[1]) > 4)); // prettier-ignore
    const reach = ([x, y]) => (frame.up ? -y : frame.low ? y : frame.back ? -x : x);
    const [x, y] = points.reduce((best, p) => (reach(p) > reach(best) ? p : best)), hand = told ? { x: told[0], y: told[1] } : { x, y }; // prettier-ignore
    const strikes = told || frame.foot || frame.up || frame.low || frame.back;
    return { ...pose, centroid: trunk(pose), marks: { ...(strikes && { rh: hand, lh: hand }), ...(coin && { coin: { x: coin[0], y: coin[1] } }) } };
  });

/** `read`, which reads each of its PMD sheets once only: many poses share one. */
const once = (read, kept = new Map()) => (anim) => kept.get(anim) || kept.set(anim, read(anim)).get(anim);
const { species, table, pmdSheet, pmdMarkers } = bakedSprite('0097', SITE);
const look = { poses: posesOf, table, pmdSheet: once(pmdSheet), pmdMarkers: once(pmdMarkers) };
const built = Object.entries(POSES).map(([name, spec]) => {
  const pmd = typeof spec.pmd === 'string' ? { anim: spec.pmd, frames: beside(species.anims[spec.pmd], spec.ticks.length, spec.hit) } : spec.pmd; // prettier-ignore
  return buildPose(name, { ...spec, pmd }, look);
});
const colours = new Map(Object.entries(SHINY).map(([colour, to]) => [colour, numbers(to)]));
writeLooks([{ dex: '0097s', built, species }, { dex: '0097s', shiny: true, built, colours, species }], SITE); // prettier-ignore
console.log(built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
