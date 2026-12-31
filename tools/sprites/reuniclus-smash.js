// Builds the poses Reuniclus has for its basic attacks and its own looks of moves (engine patch 117-reuniclus-moves) from the Smash-style
// sheet "Reuniclus" of XxAlexsmashxX (deviantart.com/xxalexsmashxx; art by Inv3rted; kept in docs/smash). It keeps its PMD sheets for
// everything else; the engine adds these poses to them as it loads them (engine patch 25-sheet-art). How to do the same for another
// Pokémon: docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/0579s/<Pose>.png and its markers in public/baked2/0579s.json (its shiny ones in public/baked2/shiny)
//   the poses' tables: public/adventure/anims.json
//
// How the poses are laid out and baked: smash-poses.js. The sheet draws the body within its arms 33 px tall with its ears, PMD 26: every
// pose is cut down by one SCALE, so that it neither swells nor shrinks as it goes from one to the other
// (tests/sprites/smash-poses.test.js), and takes PMD's colours (its jelly is a deeper green). What its fists leave in the air stays in the
// poses, paler and without an outline; stars, bolts, orbs and bursts are left out: reuniclus-smash-fx.js cuts them. The head marker is at
// its mouth, the hands' at the fist it strikes or casts with.
//
// Run from the repository root: node tools/sprites/reuniclus-smash.js   (it writes all of the above again each time)
const { beside, buildPose, cutPose, drawSmall, pmdSprite, smashSheet, trunk, writeLooks } = require('./smash-poses');

const SCALE = 0.82;
/** How much a pixel of a line within the body counts as the frame is made smaller. */
const LINE_WEIGHT = 0.5;
/** How far above the ground it floats, in pixels of a pose, as its PMD sprite does. */
const FLOATS = 4;

// The sheet's colours, and PMD Reuniclus's
const JELLY = '137,234,95', SHADE = '84,167,48', PALE = '194,255,167', INNER = '39,59,30', FACE_SHADE = '116,180,88', RED = '180,64,64', WHITE = '255,255,255'; // prettier-ignore
const BLACK = '0,0,0', DEEP = '0,107,0', GREEN = '16,165,82', MINT = '74,222,140', SHEEN = '140,255,206', CORE = '214,239,165', CORE_GREEN = '123,222,82', CORE_DEEP = '90,181,33', JOINT = '222,125,123', MOUTH = '214,57,0', THROAT = '156,0,0', SPOT = '213,137,57', SPOT_SHADE = '177,77,8'; // prettier-ignore
/** Its eyes, black: apart from the lines while the frame is made smaller, that they may not be lost. */
const EYE = '0,0,1';
/** What a blow leaves in the air. */
const AIR = '226,255,238';
/** What PMD's colours are in its shiny sheets (which are the same drawings), and the air's beside them. */
const SHINY = {
  [DEEP]: '57,67,100', [GREEN]: '96,107,192', [MINT]: '147,169,214', [SHEEN]: '170,239,248', [CORE]: '209,235,188', [CORE_GREEN]: '162,203,151', [CORE_DEEP]: '112,144,148',
  [JOINT]: '105,222,237', [MOUTH]: '39,140,140', [THROAT]: '57,67,100', [SPOT]: '86,196,73', [SPOT_SHADE]: '79,126,100', '144,111,39': '79,126,100', [AIR]: '222,238,255',
}; // prettier-ignore
const PLAIN = { '0,0,0': BLACK, '8,8,8': BLACK, '26,26,26': BLACK, '24,18,11': BLACK, '121,43,43': THROAT, '84,20,20': THROAT, '222,185,53': SPOT, '171,128,18': SPOT_SHADE, [FACE_SHADE]: CORE_DEEP, [SHADE]: GREEN, [INNER]: DEEP }; // prettier-ignore
const KNOWN = new Set([...Object.keys(PLAIN), JELLY, PALE, RED]);
const BODY = new Set([BLACK, DEEP, GREEN, MINT, SHEEN, CORE, CORE_GREEN, CORE_DEEP, JOINT, MOUTH, THROAT, SPOT, SPOT_SHADE]);

// The poses, [x, y, w, h] on the sheet, under the sheet's own headings. `base`: the y of the ground under a row, or null: each frame's
// own lowest pixel; `how`: `air`: what a blow leaves in the air is there too; `left`: it strikes to the left; `up`: its hand is what
// reaches highest; `lies`: it lies on the ground.
const row = (base, boxes, how) => boxes.map((box) => ({ base: base ?? box[1] + box[3], box, ...how }));
const pick = (frames, order) => order.map((i) => frames[i]);
const off = (up, frames) => frames.map((frame, i) => ({ ...frame, base: frame.base + (Array.isArray(up) ? up[i] : up) }));
/** The frames, those whose numbers are in `which` with `how` too. */
const but = (frames, which, how) => frames.map((frame, i) => (which.includes(i) ? { ...frame, ...how } : frame));
const air = (frames, which) => but(frames, which, { air: true });
const RUN = row(155, [[16, 121, 54, 33], [75, 121, 56, 34], [135, 122, 56, 33], [197, 121, 55, 33], [256, 121, 54, 32]]); // "Running"
const DASH = row(153, [[338, 119, 64, 33], [407, 118, 65, 34], [476, 119, 64, 33]]); // beside it
const JUMP = row(null, [[17, 252, 61, 34], [84, 249, 51, 37], [145, 245, 45, 42], [196, 245, 45, 41], [247, 245, 58, 34], [310, 245, 59, 34], [374, 246, 60, 33], [442, 258, 47, 26], [494, 252, 60, 32]]); // "Jump"
const ROLL = row(null, [[608, 255, 36, 30], [652, 255, 28, 31], [689, 259, 27, 30], [724, 259, 31, 29], [762, 251, 38, 30], [806, 256, 60, 28]]); // "Mid-jump"
const JAB = air(row(357, [[25, 321, 37, 36], [67, 326, 72, 29], [145, 323, 73, 35], [225, 324, 61, 34], [312, 325, 62, 33]]), [1, 2]); // "Attacks"
const CURL = row(439, [[17, 409, 47, 31], [71, 409, 31, 31], [110, 400, 23, 42], [141, 411, 63, 29], [210, 408, 61, 32], [275, 411, 63, 29], [343, 409, 60, 31], [406, 408, 61, 32], [472, 407, 60, 33]]); // its "(Aerial)"
const SMASH = air(row(542, [[18, 508, 52, 34], [76, 509, 26, 33], [109, 509, 51, 32], [167, 508, 49, 33], [221, 512, 73, 29], [300, 511, 69, 33], [380, 509, 37, 34], [426, 509, 51, 33], [482, 508, 46, 32], [536, 506, 23, 34], [568, 507, 48, 34]]), [4, 5]); // "Left/Right Smash"
const SWING = air(row(650, [[16, 614, 57, 33], [78, 611, 36, 39], [120, 610, 35, 41], [162, 611, 58, 43], [239, 612, 57, 39], [321, 615, 58, 33]]), [3]); // "(Tilt)"
const WINDMILL = air(row(652, [[449, 614, 44, 44], [500, 614, 36, 38], [542, 615, 35, 36], [583, 608, 75, 53], [665, 604, 63, 62], [734, 609, 83, 53], [841, 614, 39, 46], [907, 615, 41, 45], [960, 614, 45, 41]]), [3, 4, 5]); // beside it
const LONG_PUNCH = row(728, [[18, 693, 64, 33], [92, 693, 60, 33], [169, 693, 47, 40], [232, 693, 44, 38], [285, 699, 50, 23], [363, 697, 62, 28], [450, 694, 63, 31], [547, 693, 43, 35], [651, 692, 33, 37], [691, 691, 57, 33]]); // "(Aerial)"
const TWO_FISTS = row(815, [[17, 782, 49, 33], [71, 782, 41, 38], [120, 780, 37, 31], [166, 780, 37, 31], [265, 782, 47, 28], [375, 780, 48, 34], [494, 780, 48, 34], [614, 780, 45, 45], [667, 779, 57, 43], [730, 780, 62, 33]], { left: true }); // under it
const OVERHEAD = but(row(951, [[15, 918, 63, 32], [83, 910, 54, 41], [144, 906, 28, 47], [181, 903, 24, 52], [217, 920, 75, 32], [302, 918, 75, 33], [388, 918, 75, 33], [472, 920, 75, 32], [573, 914, 24, 40], [630, 905, 28, 47], [699, 905, 28, 47]]), [1, 2, 3, 8, 9, 10], { up: true }); // "Up + A"
const HOOK = but(air(row(1037, [[17, 1004, 58, 33], [79, 1003, 54, 33], [137, 1004, 54, 31], [197, 991, 50, 52], [251, 991, 46, 46], [302, 992, 46, 46], [356, 1003, 34, 35], [403, 1003, 31, 34], [441, 1004, 58, 33]]), [3, 4]), [3, 4, 5, 6], { up: true }); // "(Up Tilt)"
const CLAPS = but(air(row(1126, [[18, 1092, 64, 34], [86, 1094, 68, 31], [159, 1081, 54, 46], [219, 1083, 35, 43], [259, 1083, 35, 43], [300, 1085, 61, 41], [365, 1092, 67, 34], [439, 1083, 35, 43], [480, 1082, 35, 44], [524, 1080, 40, 63], [574, 1090, 42, 56], [626, 1093, 45, 40]]), [9, 10]), [1, 2, 3, 4, 7, 8], { up: true }); // its "(Aerial)"
const SEIZE = row(1247, [[21, 1212, 53, 34], [80, 1210, 26, 38], [111, 1211, 45, 35], [163, 1210, 47, 36], [216, 1212, 70, 33], [291, 1211, 66, 35], [361, 1212, 64, 34], [436, 1211, 66, 35], [508, 1211, 68, 35]]); // "Down + A": it reaches out for the foe...
const SLAMS = air(row(1249, [[582, 1192, 50, 53], [639, 1194, 81, 55], [749, 1206, 58, 44], [838, 1206, 64, 42], [909, 1192, 53, 53], [968, 1194, 80, 55], [1053, 1206, 58, 44], [1141, 1211, 68, 35], [1510, 1206, 58, 42], [1575, 1209, 39, 43], [1620, 1213, 44, 40]]), [0, 1, 2, 4, 5, 6]); // ... and slams it down behind it, before it, behind it
const LOW_JAB = air(row(1326, [[23, 1300, 26, 26], [58, 1300, 33, 26], [98, 1300, 36, 26], [141, 1304, 66, 22], [216, 1301, 58, 25], [307, 1299, 42, 27]], { lies: true }), [3]); // "(Down Tilt)"
const CALL = but(row(1452, [[21, 1417, 60, 35], [85, 1413, 53, 39], [149, 1408, 35, 44], [199, 1406, 31, 48], [398, 1424, 33, 44], [481, 1423, 42, 45], [584, 1421, 38, 43], [683, 1422, 53, 38], [788, 1421, 58, 31]]), [0, 1, 2, 3], { up: true }); // its "(Aerial)"
const MIND = row(1575, [[23, 1542, 51, 33], [81, 1542, 42, 33], [128, 1541, 42, 34], [175, 1541, 42, 34], [223, 1542, 41, 33], [269, 1542, 41, 33], [316, 1543, 42, 32], [365, 1543, 42, 32], [413, 1547, 66, 28], [484, 1542, 60, 33]]); // "B"
const POINT = row(1575, [[578, 1534, 37, 42], [619, 1531, 47, 45], [677, 1543, 73, 33], [757, 1542, 70, 35], [836, 1542, 70, 35], [922, 1542, 23, 34]]); // beside it
const BALL = but(row(1665, [[20, 1631, 54, 34], [79, 1630, 50, 35], [141, 1631, 38, 34], [189, 1631, 38, 34], [241, 1631, 38, 34], [288, 1631, 38, 34], [336, 1631, 38, 34], [382, 1631, 35, 34], [427, 1631, 35, 34], [473, 1631, 35, 34], [519, 1631, 35, 34]]), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], { up: true, back: true }); // "B + Left/Right", its other fist up behind it...
const PUNCHES_IT = row(1665, [[588, 1628, 38, 40], [633, 1634, 37, 31], [695, 1630, 43, 34], [760, 1629, 43, 34], [825, 1633, 45, 36], [886, 1633, 44, 37], [949, 1632, 58, 33]]); // ... and how it swings it round
const TOSS = but(air(row(1779, [[19, 1747, 45, 29], [71, 1730, 33, 48], [110, 1731, 35, 46], [151, 1731, 35, 46], [193, 1731, 35, 46], [236, 1733, 44, 43], [285, 1743, 64, 34], [380, 1731, 35, 46], [420, 1729, 36, 47], [465, 1751, 41, 35], [515, 1749, 35, 41], [559, 1729, 33, 47], [599, 1729, 31, 47], [641, 1732, 76, 47], [729, 1759, 54, 20], [811, 1759, 55, 20], [897, 1759, 48, 20], [953, 1744, 35, 34], [995, 1745, 47, 34]]), [13]), [13, 14, 15, 16], { lies: true }); // "B + Up"
const FINGER = but(row(1858, [[18, 1825, 62, 33], [86, 1819, 62, 39], [156, 1808, 52, 50], [216, 1810, 56, 49], [278, 1810, 57, 49], [339, 1809, 56, 50], [404, 1825, 59, 33], [475, 1823, 56, 37], [545, 1824, 63, 33], [615, 1825, 65, 33], [687, 1825, 62, 33]]), [1, 2, 3, 4, 5], { up: true }); // "B + Down"
const HURT = but(row(1937, [[20, 1893, 53, 34], [77, 1896, 39, 32], [120, 1894, 57, 34], [182, 1895, 38, 32], [227, 1896, 36, 36], [269, 1905, 33, 31], [306, 1903, 59, 34], [369, 1902, 52, 35], [427, 1907, 46, 30], [480, 1895, 56, 35], [542, 1900, 61, 34]]), [5, 6, 7, 8], { lies: true }); // "Damage"
const TURN = row(1999, [[17, 1965, 53, 34], [76, 1965, 25, 34], [107, 1967, 74, 33], [188, 1965, 25, 34], [219, 1965, 53, 34]]); // "Other moves"
const TUMBLE = row(null, [[17, 2017, 60, 28], [82, 2012, 38, 30], [126, 2020, 31, 29], [167, 2020, 27, 30], [201, 2016, 28, 31], [235, 2016, 36, 30]]); // "(Rolling)"
const GUARD = row(2004, [[327, 1969, 30, 35], [571, 1971, 52, 33], [628, 1971, 62, 33]]); // "Shield"
const FENDS = row(2006, [[729, 1970, 35, 34], [772, 1970, 24, 34], [803, 1972, 72, 37], [881, 1970, 69, 39], [957, 1971, 35, 33], [1001, 1970, 24, 34]]); // beside it
const THINKS = row(2070, [[392, 2037, 42, 33], [439, 2038, 41, 32], [486, 2039, 42, 31]]); // under it
const FLEX = row(2373, [[20, 2340, 55, 33], [81, 2337, 37, 36], [124, 2336, 39, 37], [171, 2329, 47, 44], [223, 2339, 54, 31], [283, 2337, 50, 35], [338, 2337, 50, 35], [395, 2338, 56, 34], [458, 2336, 33, 40], [496, 2339, 52, 35]]); // "Taunt"
const WIN = row(2467, [[15, 2434, 55, 33], [76, 2431, 37, 36], [119, 2430, 39, 37], [166, 2423, 47, 44], [218, 2432, 56, 34], [277, 2430, 33, 40], [319, 2433, 52, 35]]); // "Win"
const CHEER = row(2466, [[419, 2432, 38, 34], [459, 2432, 38, 34], [500, 2432, 38, 34], [543, 2432, 38, 34]]); // "Lose": it claps
const TRANCE = row(2550, [[327, 2517, 51, 33], [385, 2517, 42, 33], [432, 2516, 42, 34], [479, 2516, 42, 34], [527, 2517, 41, 33], [573, 2517, 41, 33], [620, 2518, 42, 32], [669, 2518, 42, 32], [717, 2522, 66, 28], [788, 2517, 60, 33]]); // "Final Smash"

// Each pose sheet the engine gets (buildPose in smash-poses.js); `pmd`: the PMD sprite's anim its rows not drawn on the sheet show, its
// blow on the pose's. The basic attacks' hits are in patch 117.
const POSES = {
  // basic attacks and quick moves
  LongJab: { side: JAB, ticks: [5, 3, 4, 4, 3], hit: 1, pmd: 'Attack' },
  OverSwing: { side: SWING, ticks: [3, 3, 4, 3, 5, 4], hit: 3, pmd: 'Swing' },
  Windmill: { side: WINDMILL, ticks: [3, 3, 3, 3, 3, 3, 3, 3, 4], hit: 3, pmd: 'Swing' },
  RisingFist: { side: HOOK, ticks: [3, 3, 4, 3, 3, 4, 3, 3, 3], hit: 3, pmd: 'Swing' },
  ClapOver: { side: pick(CLAPS, [1, 2, 3, 4, 5]), ticks: [4, 3, 4, 3, 4], hit: 2, pmd: 'Attack' },
  TwoArmSlam: { side: pick(CLAPS, [6, 7, 8, 9, 10, 11]), ticks: [3, 3, 5, 3, 4, 5], hit: 3, pmd: 'Attack' },
  LowJab: { side: LOW_JAB, ticks: [3, 3, 4, 3, 4, 4], hit: 3, pmd: 'Attack' },
  TwinFists: { side: pick(TWO_FISTS, [0, 1, 2, 3, 4, 5, 6, 7, 8]), ticks: [3, 3, 3, 4, 3, 4, 4, 3, 3], hit: 4, pmd: 'Attack' },
  StarPunch: { side: pick(SMASH, [0, 1, 2, 3, 4, 5, 6, 7, 8]), ticks: [3, 3, 3, 4, 3, 5, 4, 3, 3], hit: 4, pmd: 'Attack' },
  FloatDash: { side: DASH, ticks: [4, 4, 4], pmd: { anim: 'Walk', frames: [0, 2, 4] } },
  FloatRun: { side: RUN, ticks: [4, 4, 4, 4, 4], pmd: { anim: 'Walk', frames: [0, 1, 3, 5, 6] } },
  RollsOver: { side: off(3, pick(TUMBLE, [1, 2, 3, 4])), ticks: [3, 3, 3, 3], pmd: { anim: 'Rotate', frames: [0, 2, 4, 6] } },
  Unrolls: { side: off([4, 6, 6, 4, 2, 0], ROLL), ticks: [3, 3, 3, 3, 4, 4], pmd: { anim: 'Rotate', frames: [0, 2, 4, 6, 8, 8] } },
  // its moves
  LoadsFist: { side: but(pick(LONG_PUNCH, [0, 1, 2, 3]), [1, 2, 3], { low: true }), ticks: [4, 4, 5, 5], pmd: { anim: 'Charge', frames: [0, 2, 4, 6] } },
  RocketFist: { side: pick(LONG_PUNCH, [6, 6, 7, 8, 9]), ticks: [5, 8, 4, 4, 4], hit: 0, pmd: 'Attack' },
  CurlsUp: { side: pick(CURL, [0, 1, 2]), ticks: [5, 5, 6], pmd: { anim: 'Charge', frames: [0, 3, 6] } },
  SpreadsOut: { side: pick(CURL, [3, 4, 5, 6, 7, 8]), ticks: [4, 4, 4, 4, 4, 4], pmd: { anim: 'Double', frames: [0, 3, 6, 9, 12, 15] } },
  JoinsHands: { side: pick(OVERHEAD, [0, 1, 2, 3]), ticks: [5, 5, 5, 6], pmd: { anim: 'Charge', frames: [0, 2, 4, 6] } },
  HoldsOrb: { side: pick(OVERHEAD, [4, 5, 6, 7]), ticks: [4, 4, 4, 4], pmd: { anim: 'Charge', frames: [4, 5, 6, 7] } },
  ThrowsHigh: { side: pick(OVERHEAD, [3, 9, 10]), ticks: [4, 5, 5], hit: 0, pmd: 'Shoot' },
  Seizes: { side: pick(SEIZE, [0, 1, 2, 3, 4, 5, 6]), ticks: [3, 3, 3, 3, 4, 5, 4], hit: 4, pmd: 'Attack' },
  SlamsRound: { side: SLAMS, ticks: [4, 3, 4, 3, 4, 3, 4, 3, 4, 3, 3], hit: 1, pmd: 'Swing' },
  CallsStorm: { side: pick(CALL, [0, 1, 2, 3]), ticks: [6, 6, 6, 6], pmd: { anim: 'Charge', frames: [0, 3, 5, 7] } },
  Crackles: { side: pick(CALL, [4, 5, 6, 7, 8]), ticks: [5, 5, 5, 4, 4], hit: 0, pmd: 'Shoot' },
  Focuses: { side: pick(MIND, [0, 1, 2, 3, 4, 5, 6, 7]), ticks: [4, 4, 4, 4, 4, 4, 4, 4], pmd: { anim: 'Charge', frames: [0, 1, 2, 3, 4, 5, 6, 7] } },
  OpensMind: { side: pick(MIND, [8, 9]), ticks: [6, 6], hit: 0, pmd: 'Double' },
  PointsAt: { side: POINT, ticks: [4, 4, 6, 5, 5, 4], hit: 2, pmd: 'Shoot' },
  LiftsBall: { side: BALL, ticks: [4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4], pmd: { anim: 'Charge', frames: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9] } },
  PunchesBall: { side: PUNCHES_IT, ticks: [3, 4, 4, 4, 4, 4, 4], hit: 1, pmd: 'Attack' },
  HandsHigh: { side: pick(TOSS, [0, 1, 2, 3, 4, 5]), ticks: [4, 4, 4, 4, 4, 4], hit: 1, pmd: 'Shoot' },
  HurlsDown: { side: off([0, 2, 8, 12, 10, 6, 0, 0, 0, 0], pick(TOSS, [7, 8, 9, 10, 11, 12, 13, 14, 15, 17])), ticks: [4, 4, 3, 3, 3, 3, 3, 5, 5, 4], hit: 6, pmd: 'Attack' },
  LiftsFinger: { side: pick(FINGER, [0, 1, 2, 3, 4, 5]), ticks: [4, 4, 4, 4, 4, 4], pmd: { anim: 'Charge', frames: [0, 2, 4, 5, 6, 7] } },
  SweepsDown: { side: pick(FINGER, [6, 7, 8, 9]), ticks: [5, 5, 4, 4], hit: 0, pmd: 'Shoot' },
  Reels: { side: pick(HURT, [1, 2, 3]), ticks: [4, 4, 4], pmd: { anim: 'Hurt', frames: [0, 1, 1] } },
  LiesFlat: { side: pick(HURT, [5, 6, 7, 8, 10]), ticks: [4, 6, 6, 5, 4], pmd: { anim: 'Hurt', frames: [0, 1, 1, 1, 0] } },
  TurnsRound: { side: pick(TURN, [0, 1, 2, 3]), ticks: [3, 3, 3, 3], pmd: { anim: 'Rotate', frames: [0, 2, 4, 6] } },
  GuardsUp: { side: [GUARD[0], GUARD[2]], ticks: [6, 6], pmd: { anim: 'Hurt', frames: [0, 0] } },
  Fends: { side: FENDS, ticks: [3, 3, 4, 4, 3, 3], hit: 2, pmd: 'Swing' },
  Thinks: { side: pick(THINKS, [0, 1, 2]), ticks: [5, 5, 5], pmd: { anim: 'Charge', frames: [2, 4, 6] } },
  Flexes: { side: pick(FLEX, [0, 1, 2, 3, 4, 5, 6, 7]), ticks: [4, 4, 4, 5, 5, 6, 6, 4], hit: 4, pmd: 'Double' },
  ArmsUp: { side: pick(WIN, [0, 1, 2, 3]), ticks: [4, 4, 5, 6], pmd: { anim: 'Double', frames: [0, 4, 8, 12] } },
  Claps: { side: CHEER, ticks: [4, 4, 4, 4], pmd: { anim: 'Double', frames: [0, 4, 8, 12] } },
  Trance: { side: pick(TRANCE, [0, 1, 2, 3, 4, 5, 6, 7]), ticks: [4, 4, 4, 4, 4, 4, 4, 4], pmd: { anim: 'Charge', frames: [0, 1, 2, 3, 4, 5, 6, 7] } },
  Hangs: { side: pick(JUMP, [2, 4, 5, 7]), ticks: [5, 5, 5, 5], pmd: { anim: 'Hop', frames: [2, 4, 6, 9] } },
  Win: { side: [...pick(WIN, [0, 1, 2, 3, 4, 5, 6])], ticks: [9, 5, 5, 9, 6, 6, 60] },
}; // prettier-ignore

const img = smashSheet('reuniclus_sprite_sheet_roa_credits_desc_by_xxalexsmashxx_dgspcya.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0);
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]], NEAR = [...AROUND, [1, 1], [1, -1], [-1, 1], [-1, -1]]; // prettier-ignore

/** The parts of `on` (a list of pixel numbers of a picture `w` wide) that hang together, 8 ways, the largest first. */
function partsOf(on, w) {
  const rest = new Set(on), parts = [];
  for (const start of rest) {
    const part = [start];
    rest.delete(start);
    for (const i of part) for (const [dx, dy] of NEAR) if ((i % w) + dx >= 0 && (i % w) + dx < w && rest.delete(i + dy * w + dx)) part.push(i + dy * w + dx); // prettier-ignore
    parts.push(part);
  }
  return parts.sort((a, b) => b.length - a.length);
}

/** The pixels of a frame as 'r,g,b' of the sheet: its largest drawing, and with `air` what its blow leaves in the air there. A bolt drawn over its body is filled in with what lies beside it. */
function cutOut([x0, y0, w, h], hasAir) {
  const drawn = Array.from({ length: w * h }, (_, i) => at(x0 + (i % w), y0 + Math.floor(i / w)));
  const beside = (i, way) => [1, 2, 3, 4, 5].map((n) => i + n * way).find((n) => Math.floor(n / w) === Math.floor(i / w) && KNOWN.has(drawn[n])); // prettier-ignore
  const px = drawn.map((colour, i) => {
    if (KNOWN.has(colour) || colour === BACKGROUND || colour === WHITE) return colour;
    const left = beside(i, -1), right = beside(i, 1); // prettier-ignore
    return left == null || right == null ? colour : drawn[i - left < right - i ? left : right];
  });
  const own = new Set(partsOf(px.keys().filter((i) => KNOWN.has(px[i])), w)[0]); // prettier-ignore
  return px.map((colour, i) => (own.has(i) || (hasAir && colour === WHITE) ? colour : null));
}

/** The colour a pixel of a frame has in PMD's palette: lighter within its jelly than along its rim, its core paler than either. */
function painter(px, w, h) {
  const get = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? px[y * w + x] : null);
  const pale = partsOf(px.keys().filter((i) => px[i] === PALE), w); // prettier-ignore
  const core = new Set(pale.filter((part) => part.length > 14 || part.some((i) => NEAR.some(([dx, dy]) => get((i % w) + dx, Math.floor(i / w) + dy) === FACE_SHADE))).flat()); // prettier-ignore
  return (x, y) => {
    const colour = get(x, y), near = (which, ways = AROUND) => ways.filter(([dx, dy]) => which(get(x + dx, y + dy))).length; // prettier-ignore
    if (!colour) return null;
    if (colour === WHITE) return AIR;
    if (colour === PALE) return !core.has(y * w + x) ? SHEEN : near((c) => c === FACE_SHADE || c === INNER, NEAR) ? CORE_GREEN : CORE;
    if (colour === JELLY) return near((c) => PLAIN[c] === BLACK || c === SHADE || c === INNER) ? GREEN : MINT;
    if (colour === RED) return near((c) => c === RED) === 4 ? JOINT : MOUTH;
    if (colour === INNER) return near((c) => c === INNER) >= 2 ? EYE : DEEP; // (its eyes are drawn in it, two pixels wide)
    return PLAIN[colour];
  };
}

/** A frame PMD's size and in its colours, as a picture of its own with 1 px round it (drawSmall), and its mouth there, [x, y]. */
function drawing({ box, air: hasAir, left }) {
  const [, , w, h] = box, px = cutOut(box, hasAir), get = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? px[y * w + x] : null);
  const paint = painter(px, w, h), isEdge = (x, y) => PLAIN[get(x, y)] === BLACK && AROUND.some(([dx, dy]) => !get(x + dx, y + dy) || get(x + dx, y + dy) === WHITE); // prettier-ignore
  const colourAt = (x, y) => (isEdge(x, y) ? null : paint(x, y));
  const core = px.flatMap((colour, i) => ([CORE, CORE_GREEN].includes(colour && paint(i % w, Math.floor(i / w))) ? [[i % w, Math.floor(i / w)]] : [])); // prettier-ignore
  const middle = (points) => [0, 1].map((n) => points.reduce((sum, p) => sum + p[n], 0) / points.length);
  const [x, y] = core.length ? middle(core) : [w / 2, h * 0.6];
  return { small: drawSmall({ w, h, scale: SCALE, colourAt, isEdge, lineWeight: LINE_WEIGHT }), mouth: [(x + (left ? -2 : 2)) * SCALE + 1, (y + 1) * SCALE + 1] };
}

/** The poses of a row of the sheet, PMD's size. */
const posesOf = (frames) =>
  frames.map((frame) => {
    const { small, mouth } = drawing(frame), ahead = frame.left || frame.back ? -1 : 1;
    const base = Math.round((frame.base - frame.box[1]) * SCALE) + 2 + (frame.lies ? 0 : FLOATS);
    const pose = cutPose({ img: small, toColour: (colour) => (colour === EYE ? BLACK : colour), isBody: (colour) => BODY.has(colour), head: () => [mouth] }, [0, 0, small.width, small.height], { base, left: frame.left }); // prettier-ignore
    // its fist: what reaches farthest forward of all of it, or, `up`, highest (and, `back`, behind it), or, `low`, lowest
    const points = Array.from(pose.body, (on, i) => on && [i % pose.w, Math.floor(i / pose.w)]).filter(Boolean);
    const reach = ([x, y]) => (frame.up ? -y * 3 : frame.low ? y * 3 : 0) + x * ahead * ((frame.up && !frame.back) || frame.low ? 0.2 : 1);
    const most = (of) => points.reduce((best, p) => (of(p) > of(best) ? p : best));
    const [x, y] = most(reach), [x2, y2] = most(([x, y]) => -x * ahead - (frame.up ? y : 0)); // (its other fist: farthest the other way)
    return { ...pose, centroid: trunk(pose), marks: { rh: { x: x - 2 * ahead * (frame.up ? 0 : 1), y: y + (frame.up ? 2 : frame.low ? -4 : 0) }, lh: { x: x2 + 3 * ahead, y: y2 } } };
  });

/** `read`, which reads each of its PMD sheets once only: many poses share one. */
const once = (read, kept = new Map()) => (anim) => kept.get(anim) || kept.set(anim, read(anim)).get(anim);
const { species, table, pmdSheet, pmdMarkers } = pmdSprite('0579');
const look = { poses: posesOf, table, pmdSheet: once(pmdSheet), pmdMarkers: once(pmdMarkers) };
const built = Object.entries(POSES).map(([name, spec]) => {
  const pmd = typeof spec.pmd === 'string' ? { anim: spec.pmd, frames: beside(species.anims[spec.pmd], spec.ticks.length, spec.hit) } : spec.pmd; // prettier-ignore
  return buildPose(name, { ...spec, pmd }, look);
});
const colours = new Map(Object.entries(SHINY).map(([colour, to]) => [colour, to.split(',').map(Number)]));
writeLooks([{ dex: '0579s', built, species }, { dex: '0579s', shiny: true, built, colours, species }]); // prettier-ignore
console.log(built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
