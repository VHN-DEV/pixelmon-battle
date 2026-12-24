// Builds the poses Gengar has for its basic attacks and its own looks of moves (engine patch 66-gengar-moves) from XxAlexsmashxX's
// Smash-style sheet "Gengar" (deviantart.com/xxalexsmashxx; kept in docs/smash). Gengar (0094) keeps its PMD sheets for everything else,
// and so does Mega Gengar (0094m, and 0094-0001 of the team builder), of whom the sheet has fewer poses (its Final Smash); the engine adds
// these poses to them as it loads them (engine patch 25-sheet-art). How to do the same for another Pokémon: docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/<dex>/<Pose>.png and its markers in public/baked2/<dex>.json, <dex>: 0094s and 0094ms; the same in public/baked2/shiny
//   the poses' tables: public/assets/sprites/anims.json
//
// How the poses are laid out and baked: smash-poses.js. Every pose is cut down by one SCALE, so that Gengar neither swells nor shrinks as
// it goes from the PMD sheets to these (tests/sprites/smash-poses.test.js), and takes PMD's colours; the Mega is drawn PMD's size already.
// Its tongue, the shadow round its claws and its fist, and the blur of a blow stay in the poses; the rest of what is drawn with them (bursts,
// slime, flames, lines) is left out: the engine draws it (gengar-smash-fx.js), where the markers are: head its mouth, rh its foremost hand.
//
// Run from the repository root: node tools/sprites/gengar-smash.js   (it writes all of the above again each time)
const { bakedSprite, beside, buildPose, cutPose, smashSheet, trunk, writeLooks } = require('./smash-poses');

const SCALE = 0.72;
/** How much a pixel of a line within the body counts as the frame is made smaller. */
const LINE_WEIGHT = 0.6;
const TABLE = 'public/assets/sprites/anims.json';

// The sheet's colours to PMD Gengar's
const BLACK = '0,0,0', WHITE = '255,255,255', SKIN = '143,103,191', SHADE = '87,47,159', TEETH = '191,207,247'; // prettier-ignore
const COLOURS = {
  '90,68,157': SKIN, '61,45,134': SHADE, '108,21,71': SHADE, '238,45,50': '215,63,0', '255,127,39': '255,135,95', '158,11,15': '159,0,0', '255,255,255': WHITE, '184,198,226': TEETH, '0,0,0': BLACK,
}; // prettier-ignore
/** Mega Gengar's; the ends of its body and of its hands are magenta. */
const MEGA = {
  '90,68,157': '92,62,117', '61,45,134': '83,42,99', '108,21,71': '47,24,50', '33,24,73': '47,24,50', '35,52,86': '47,24,50', '138,85,177': '143,11,121', '198,82,161': '186,5,150', '207,112,176': '186,5,150',
  '238,45,50': '215,63,0', '255,127,39': '255,135,95', '167,27,27': '159,0,0', '179,124,55': '219,174,34', '227,185,36': '219,174,34', '236,206,104': '252,219,111',
  '255,255,255': WHITE, '248,248,248': WHITE, '184,198,226': '150,140,158', '0,0,0': BLACK,
}; // prettier-ignore
/**
 * What the sheet's glaring colours are on the frames that keep them: its tongue, in the colours of PMD's; the shadow its claws and its fist are
 * wrapped in, dark violet as in the anime; and the blur of its arm.
 */
const KEPT = {
  tongue: { '255,0,255': '215,63,0', '248,136,248': '255,135,95', '176,24,176': '183,31,0', '128,0,104': '159,0,1' },
  shadow: { '248,136,248': '206,170,255', '255,0,255': '132,72,232', '176,24,176': '84,36,168', '128,0,104': '48,16,96', '46,49,146': '48,16,96', '224,248,0': '206,170,255', '160,216,0': '132,72,232', '64,184,0': '84,36,168' },
  swipe: { '46,49,146': '87,47,160', '255,0,255': '143,103,192', '176,24,176': '87,47,160', '128,0,104': '87,47,160' },
}; // prettier-ignore
/** What the colours of PMD Gengar's sheets are in its shiny ones, and Mega Gengar's. */
const shades = (colours) => new Map(Object.entries(colours));
const SHINY = { [SKIN]: [104, 104, 128], '143,103,192': [104, 104, 129], [SHADE]: [56, 64, 96], '87,47,160': [56, 64, 97] }; // prettier-ignore
const SHINY_MEGA = { '92,62,117': [246, 231, 245], '83,42,99': [206, 180, 209], '47,24,50': [116, 94, 118], '143,11,121': [230, 123, 211], '186,5,150': [219, 62, 187], '159,0,0': [79, 82, 79], '150,140,158': [134, 134, 134] }; // prettier-ignore

// The poses, [x, y, w, h] on the sheet, under the sheet's own headings. `base`: the y of the ground under a row, or null: each frame's own
// lowest pixel; `keeps`: which of KEPT it keeps.
const row = (base, boxes, keeps) => boxes.map((box) => ({ base: base ?? box[1] + box[3], box, keeps }));
const pick = (frames, order) => order.map((i) => frames[i]);
const off = (up, frames) => frames.map((frame) => ({ ...frame, base: frame.box[1] + frame.box[3] + up }));
const CROUCH = row(66, [[833, 38, 34, 28], [872, 48, 39, 18], [915, 43, 37, 23]]); // "Crouch"
const JUMP = row(null, [[18, 98, 40, 32], [66, 101, 40, 29], [113, 97, 37, 32], [156, 97, 37, 32], [199, 95, 37, 34], [241, 93, 38, 34], [284, 94, 37, 33], [326, 94, 37, 33], [372, 105, 41, 25], [419, 99, 43, 31]]); // "Jump"
const TUMBLE = row(null, [[506, 99, 37, 32], [548, 102, 37, 30], [590, 100, 39, 31], [635, 100, 39, 29], [680, 100, 38, 29], [723, 99, 37, 33]]); // "Mid-jump"
const GLIDE = row(248, [[16, 216, 36, 32], [56, 216, 36, 32], [96, 215, 36, 32], [136, 215, 36, 32], [176, 215, 36, 32], [215, 215, 36, 31], [255, 215, 36, 31], [295, 215, 36, 32], [334, 215, 36, 32], [374, 215, 36, 32], [414, 216, 36, 32], [455, 216, 36, 32]]); // "(Faster)"
const JABS = row(312, [[18, 278, 34, 33], [60, 277, 34, 34], [101, 277, 34, 34], [147, 275, 46, 36], [198, 274, 52, 37], [260, 276, 41, 35], [315, 277, 38, 34], [366, 277, 37, 34], [412, 276, 41, 35], [460, 276, 42, 35], [510, 275, 52, 36], [568, 277, 54, 34], [628, 278, 45, 33], [694, 277, 30, 34]], 'swipe'); // "Attacks"
const CLAWS = row(null, [[11, 361, 41, 34], [56, 362, 46, 34], [109, 363, 46, 33], [162, 364, 46, 38], [216, 351, 54, 49], [279, 349, 54, 51], [343, 361, 42, 36], [484, 359, 33, 34], [522, 361, 43, 36], [569, 360, 45, 37], [619, 360, 44, 37], [669, 349, 48, 46], [722, 349, 53, 54], [780, 350, 54, 54], [845, 363, 35, 43]], 'shadow'); // its "(Aerial)"
const TONGUE_DOWN = row(null, [[900, 361, 39, 33], [945, 359, 37, 33], [989, 365, 35, 32], [1030, 365, 40, 33], [1075, 365, 38, 33], [1118, 365, 35, 34], [1159, 354, 54, 46], [1219, 353, 41, 44], [1266, 363, 39, 33], [1311, 361, 37, 35]], 'tongue'); // the end of that row
const EARS = row(503, [[18, 470, 34, 33], [57, 470, 39, 33], [100, 470, 39, 33], [143, 469, 30, 34], [179, 472, 34, 31], [217, 468, 31, 35], [255, 472, 30, 31], [292, 473, 34, 31], [329, 472, 35, 32]]); // "Up + A"
const TONGUE_OVER = row(582, [[23, 547, 39, 35], [69, 549, 37, 33], [114, 549, 38, 33], [162, 553, 44, 29], [216, 532, 54, 50], [281, 537, 54, 45], [345, 545, 51, 37], [407, 553, 38, 29], [451, 550, 36, 32]], 'tongue'); // "(Up Tilt)"
const STAR = row(728, [[19, 695, 36, 33], [62, 695, 39, 33], [110, 695, 39, 33], [155, 699, 44, 29], [389, 690, 97, 38], [494, 690, 103, 37], [604, 694, 37, 33], [650, 695, 36, 33]]); // "Down + A"
const TONGUE_LOW = row(786, [[20, 762, 36, 24], [65, 762, 34, 24], [110, 762, 33, 24], [157, 761, 57, 25], [231, 762, 59, 24], [301, 762, 46, 24], [375, 762, 38, 24]], 'tongue'); // "(Down Tilt)"
const TREAD = row(null, [[20, 817, 31, 39], [57, 818, 32, 32], [92, 820, 42, 44], [140, 819, 41, 45], [188, 816, 33, 34], [231, 820, 43, 44], [279, 820, 42, 44], [327, 820, 42, 35]]); // its "(Aerial)"
const FIST = row(935, [[17, 904, 47, 31], [70, 898, 53, 37], [133, 894, 51, 41], [192, 893, 55, 42], [255, 898, 69, 37], [334, 899, 66, 36], [409, 900, 63, 35], [478, 901, 34, 34]], 'shadow'); // "Left/Right Smash"
const LICKS = row(1001, [[21, 970, 36, 31], [62, 971, 33, 30], [103, 970, 31, 31], [141, 968, 54, 33], [201, 969, 68, 32], [279, 968, 52, 33], [354, 969, 62, 32], [425, 968, 51, 33], [493, 969, 60, 32], [560, 968, 53, 33], [629, 969, 42, 32], [700, 968, 39, 33], [770, 968, 37, 33]], 'tongue'); // "(Tilt)"
const TONGUE_ROUND = row(null, [[906, 964, 38, 36], [950, 963, 39, 38], [994, 964, 39, 37], [1041, 963, 34, 40], [1080, 961, 55, 41], [1143, 956, 53, 44], [1201, 965, 50, 35], [1261, 966, 39, 33], [1308, 966, 34, 33], [1347, 966, 35, 33]], 'tongue'); // the end of that row
const ROLL = row(null, [[19, 1035, 34, 37], [59, 1036, 34, 34], [99, 1037, 35, 33], [141, 1041, 40, 33], [187, 1042, 44, 34], [236, 1041, 44, 37], [286, 1037, 38, 35]], 'swipe'); // "(Aerial)"
const CLEAVE = row(null, [[18, 1098, 39, 34], [60, 1096, 41, 38], [108, 1096, 42, 38], [156, 1100, 37, 35], [203, 1089, 69, 49], [280, 1090, 75, 44], [363, 1089, 74, 42], [449, 1098, 39, 33], [495, 1101, 30, 31]], 'shadow'); // under it
const BALL = row(1196, [[21, 1162, 38, 34], [68, 1161, 41, 35], [119, 1161, 42, 35], [216, 1160, 42, 36], [355, 1162, 42, 34], [401, 1161, 40, 37], [448, 1161, 39, 35], [496, 1167, 51, 29], [552, 1163, 46, 33], [605, 1163, 45, 33], [657, 1163, 42, 33], [704, 1163, 38, 33]]); // "(B)", but for the frames it blinks on
const GLINT = row(1266, [[22, 1233, 35, 33], [61, 1231, 39, 34], [106, 1231, 38, 32], [149, 1225, 42, 39], [198, 1226, 45, 38], [251, 1225, 42, 39], [303, 1228, 40, 37], [350, 1235, 43, 31]]); // "(B + Left/Right)"
const SHRINK = row(1322, [[19, 1288, 38, 34], [61, 1287, 39, 35], [107, 1286, 41, 37], [156, 1293, 29, 26], [191, 1299, 17, 15]]); // "(B + Up)"
const OPEN = row(1323, [[524, 1288, 21, 35], [911, 1285, 21, 35], [552, 1290, 61, 35], [620, 1290, 67, 36], [693, 1290, 71, 28], [769, 1289, 39, 29], [815, 1288, 36, 34]]); // ... and back
const FLAMES = row(1323, [[943, 1277, 53, 49], [1007, 1274, 59, 54], [1086, 1272, 48, 46], [1167, 1274, 44, 44]]); // "(Version Hex)"
const TWIST = row(null, [[15, 1361, 37, 37], [59, 1361, 35, 38], [103, 1362, 36, 38], [146, 1362, 36, 38], [189, 1364, 48, 33], [243, 1361, 58, 47], [310, 1350, 55, 55], [377, 1345, 65, 48], [450, 1345, 57, 60], [532, 1349, 67, 59], [623, 1350, 54, 54], [687, 1345, 66, 48], [763, 1345, 60, 61], [847, 1348, 57, 60], [918, 1349, 56, 57], [983, 1362, 34, 36]]); // "(B + Down)"
const DRILL = row(null, [[1355, 1364, 46, 34], [1404, 1362, 44, 35], [1454, 1362, 35, 35], [1494, 1361, 48, 47]], 'shadow'); // ... up out of its shadow
const CURL = row(null, [[1745, 1359, 35, 39], [1786, 1362, 30, 33], [1858, 1352, 82, 57], [1945, 1349, 95, 65], [2044, 1346, 92, 72], [2158, 1363, 39, 34]]); // ... and curled up till it bursts
const HAMMER = row(1534, [[13, 1500, 38, 34], [56, 1500, 38, 34], [100, 1499, 38, 35], [147, 1501, 39, 33], [192, 1507, 41, 27], [238, 1503, 38, 31]]); // "Other moves"
const SINK = row(1571, [[9, 1543, 34, 28], [48, 1553, 39, 18], [90, 1548, 38, 23], [133, 1548, 38, 23], [177, 1547, 38, 24], [219, 1549, 37, 22], [261, 1553, 39, 18], [304, 1542, 34, 29]]); // "(Rolling)"
const GUARD = row(1522, [[349, 1491, 43, 31]]); // "(Guarding)"
const TRANCE = row(1640, [[11, 1607, 35, 33], [50, 1607, 35, 33], [90, 1606, 34, 34], [129, 1607, 38, 33]]); // "(grab)"
const TAUNT = row(1817, [[19, 1782, 40, 35], [64, 1782, 40, 35], [110, 1785, 41, 32], [155, 1783, 41, 34]]); // "Taunt"
const WON = row(null, [[18, 1864, 35, 33], [57, 1862, 39, 34], [102, 1862, 38, 32], [145, 1856, 42, 39], [194, 1857, 45, 38], [247, 1856, 42, 39], [299, 1859, 40, 37], [346, 1866, 43, 31]]); // "Win"
const LOST = row(1897, [[651, 1866, 36, 31], [692, 1867, 33, 30], [733, 1866, 31, 31]]); // "Lose"
const WHEEL = row(null, [[1671, 989, 38, 34], [1713, 988, 39, 35], [1757, 984, 39, 39], [1802, 984, 35, 39], [1842, 984, 39, 39], [1886, 986, 39, 35], [1930, 984, 39, 39], [1975, 984, 35, 39], [2017, 984, 39, 39]]); // on the right: head over heels
const LOOM = row(1104, [[1679, 1071, 35, 33], [1719, 1067, 42, 37], [1765, 1067, 42, 37], [1811, 1067, 42, 37], [1856, 1067, 42, 37], [1903, 1072, 37, 34]]); // under it: a fright
const BUTT = row(null, [[1846, 1126, 33, 36], [1884, 1126, 41, 36], [1929, 1127, 42, 36], [1979, 1124, 45, 35], [2030, 1131, 39, 29], [2075, 1131, 39, 31], [2121, 1133, 37, 30], [2164, 1130, 37, 33], [2206, 1132, 43, 31]]); // under it: its "Up + A (Aerial)", and over

const TWO = (count) => Array(count).fill(2), THREE = (count) => Array(count).fill(3); // prettier-ignore
// Each pose sheet the engine gets (buildPose in smash-poses.js); `pmd`: the PMD sprite's anim its rows not drawn on the sheet show, its
// blow on the pose's. The basic attacks' hits are in patch 66-gengar-moves.
const POSES = {
  // basic attacks and quick moves
  ShadeJab: { side: pick(JABS, [0, 1, 2, 3, 4, 5]), ticks: [2, 2, 3, 3, 3, 3], hit: 3, pmd: 'Attack' },
  ShadeHook: { side: pick(JABS, [8, 9, 10, 11, 12, 13]), ticks: [3, 3, 3, 2, 3, 3], hit: 2, pmd: 'Swing' },
  EarSpike: { side: EARS, ticks: [3, 3, 4, 2, 2, 2, 3, 3, 3], hit: 3, pmd: 'Attack' },
  EarSlam: { side: HAMMER, ticks: [3, 3, 4, 3, 4, 4], hit: 3, pmd: 'Attack' },
  HeadRoll: { side: off(4, BUTT), ticks: [3, 3, 4, 3, 2, 2, 2, 3, 3], hit: 3, pmd: 'Rotate' },
  LickArc: { side: TONGUE_OVER, ticks: [3, 3, 4, 2, 3, 2, 3, 3, 3], hit: 4, pmd: 'Attack' },
  LickLow: { side: TONGUE_LOW, ticks: [3, 3, 4, 3, 3, 3, 3], hit: 3, pmd: 'Attack' },
  LickFlurry: { side: LICKS, ticks: [3, 3, 3, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3], hit: 3, pmd: 'Attack' },
  LickWhirl: { side: off(6, TONGUE_ROUND), ticks: [3, 3, 3, 2, 3, 2, 2, 3, 3, 3], hit: 4, pmd: 'Rotate' },
  LickDive: { side: off(6, TONGUE_DOWN), ticks: [3, 3, 3, 3, 3, 2, 3, 2, 3, 3], hit: 6, pmd: 'Attack' },
  ClawRake: { side: off(4, pick(CLAWS, [0, 1, 2, 3, 4, 5, 6])), ticks: [3, 3, 3, 2, 3, 2, 3], hit: 4, pmd: 'Swing' },
  ClawTurn: { side: off(4, pick(CLAWS, [7, 8, 9, 10, 11, 12, 13, 14])), ticks: [3, 3, 3, 3, 2, 3, 2, 3], hit: 5, pmd: 'Swing' },
  ClawCleave: { side: off(4, CLEAVE), ticks: [3, 3, 4, 2, 3, 3, 2, 3, 3], hit: 4, pmd: 'Swing' },
  RollKick: { side: off(4, ROLL), ticks: [3, 3, 3, 2, 3, 3, 3], hit: 3, pmd: 'Rotate' },
  StarDrop: { side: STAR, ticks: [3, 3, 4, 3, 5, 5, 3, 3], hit: 4, pmd: 'Attack' },
  Treading: { side: off(4, TREAD), ticks: [3, 3, 3, 3, 3, 3, 3, 3], hit: 2, pmd: 'Double' },
  ShadeGlide: { side: GLIDE, ticks: TWO(12), pmd: 'Walk' },
  Submerge: { side: SINK, ticks: [2, 2, 3, 3, 3, 3, 2, 2], pmd: 'Charge' },
  // its own looks of moves
  FistForth: { side: FIST, ticks: [4, 3, 3, 3, 3, 3, 3, 4], hit: 4, pmd: 'Strike' },
  BallToss: { side: BALL.map((frame, i) => (i < 7 ? { ...frame, hand: [0, 0.4], handBehind: true } : frame)), ticks: [4, 4, 4, 4, 4, 3, 3, 3, 4, 4, 3, 3], hit: 7, pmd: 'Strike' },
  Glower: { side: GLINT, ticks: [4, 4, 4, 3, 4, 4, 4, 4], hit: 3, pmd: 'Charge' },
  Shrinking: { side: SHRINK, ticks: [4, 4, 4, 3, 3], pmd: 'Hop' },
  PopOut: { side: OPEN, ticks: [2, 2, 3, 3, 3, 3, 4], hit: 2, pmd: 'Hop' },
  FlameRing: { side: FLAMES, ticks: [4, 4, 4, 4], hit: 0, pmd: 'Shoot' },
  SlimeSpin: { side: TWIST, ticks: [3, 3, 3, 3, ...TWO(9), 3, 3, 3], hit: 4, pmd: 'Rotate' },
  DrillUp: { side: DRILL, ticks: TWO(4), pmd: 'Rotate' },
  CurlBurst: { side: CURL, ticks: [5, 5, 4, 4, 4, 4], hit: 2, pmd: 'Hop' },
  Entrance: { side: TRANCE, ticks: [4, 4, 4, 5], hit: 2, pmd: 'Charge' },
  Cackle: { side: TAUNT, ticks: [5, 4, 4, 4], pmd: 'Shoot' },
  Looming: { side: LOOM, ticks: [6, 4, 4, 4, 4, 4], hit: 1, pmd: 'Shoot' },
  Wheel: { side: off(2, WHEEL), ticks: [4, 4, ...TWO(7)], pmd: 'Rotate' },
  ShadeGuard: { side: [...GUARD, ...pick(BALL, [1])], ticks: [6, 6], pmd: 'Charge' },
  LowCrouch: { side: CROUCH, ticks: [4, 6, 6], pmd: 'Charge' },
  Vault: { side: JUMP, ticks: THREE(10), hit: 5, pmd: 'Hop' },
  Somersault: { side: off(3, TUMBLE), ticks: THREE(6), pmd: 'Rotate' },
  Spent: { side: LOST, ticks: [8, 12, 12], pmd: 'Charge' },
  Win: { side: WON, ticks: [6, 4, 6, 4, 6, 6, 5, 60] },
}; // prettier-ignore
// Mega Gengar's poses, those of the sheet's Final Smash, from the side and from before; for the others it plays its own sheets.
const SIDE = row(2186, [[659, 2159, 36, 27], [717, 2158, 36, 28], [776, 2157, 36, 29], [835, 2158, 36, 28]]);
const FRONT = row(2118, [[658, 2095, 41, 23], [716, 2094, 41, 24], [775, 2093, 41, 25], [834, 2093, 41, 25], [878, 2094, 41, 25], [922, 2094, 43, 25], [967, 2093, 41, 26], [1010, 2095, 41, 24], [1052, 2095, 41, 24], [1094, 2095, 41, 24], [1136, 2095, 41, 24], [1178, 2095, 41, 24], [1220, 2095, 41, 24], [1262, 2095, 41, 24], [1304, 2095, 41, 24]]);
const MEGA_POSES = {
  Glower: { ...POSES.Glower, side: null, viewer: pick(FRONT, [0, 3, 7, 8, 9, 10, 11, 12]) },
  Cackle: { ...POSES.Cackle, side: pick(SIDE, [0, 3, 3, 3]) },
  Looming: { ...POSES.Looming, side: null, viewer: pick(FRONT, [3, 4, 5, 6, 5, 6]) },
  FlameRing: { ...POSES.FlameRing, side: null, viewer: pick(FRONT, [4, 5, 6, 13]) },
  ShadeGuard: { ...POSES.ShadeGuard, side: null, viewer: pick(FRONT, [1, 2]) },
  Entrance: { ...POSES.Entrance, side: pick(SIDE, [0, 1, 2, 1]) },
  Win: { viewer: pick(FRONT, [0, 1, 3, 4, 5, 6, 5, 14]), ticks: POSES.Win.ticks },
}; // prettier-ignore

const numbers = (colour) => colour.split(',').map(Number);
const img = smashSheet('gengar_sprite_sheet_credits_desc_roa_by_xxalexsmashxx_dfsvhz1.png');
/** The colours of the effects drawn with it. */
const EFFECTS = Object.keys(KEPT.shadow), BACKGROUND = '0,89,138'; // prettier-ignore
const KNOWN = [BACKGROUND, ...EFFECTS, ...Object.keys({ ...COLOURS, ...MEGA })].map((colour) => [colour, numbers(colour)]);
const names = new Map(); // each colour's 'r,g,b', by its number: asked for millions of times
/** The colour of a pixel of the sheet, or of the known one it is a shade off. */
const at = (x, y) => {
  const o = (y * img.width + x) * 4, rgb = img.data.subarray(o, o + 3), number = (rgb[0] << 16) | (rgb[1] << 8) | rgb[2]; // prettier-ignore
  if (!names.has(number)) names.set(number, (KNOWN.find(([colour]) => colour === rgb.join()) || KNOWN.find(([, known]) => known.every((c, i) => Math.abs(c - rgb[i]) < 9)) || [BACKGROUND])[0]);
  return names.get(number);
};
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]], ROUND = [...AROUND, [1, 1], [1, -1], [-1, 1], [-1, -1]]; // prettier-ignore

/** The pixels of a frame that belong to Gengar, as 'r,g,b' of the sheet, or null: what hangs together with its body (`isWhole`: all of it). */
function cutOut([x0, y0, w, h], kept, isWhole) {
  const px = Array.from({ length: w * h }, (_, i) => at(x0 + (i % w), y0 + Math.floor(i / w))).map((colour) => (colour === BACKGROUND || (EFFECTS.includes(colour) && !kept[colour]) ? null : colour)); // prettier-ignore
  if (isWhole) return px;
  const seen = new Uint8Array(w * h);
  let largest = [];
  for (let start = 0; start < w * h; start++) {
    if (seen[start] || !px[start]) continue;
    const next = [start];
    seen[start] = 1;
    for (const i of next)
      for (const [dx, dy] of ROUND) {
        const x = (i % w) + dx, y = Math.floor(i / w) + dy, n = y * w + x; // prettier-ignore
        if (x >= 0 && y >= 0 && x < w && y < h && !seen[n] && px[n]) (seen[n] = 1), next.push(n);
      }
    if (next.length > largest.length) largest = next;
  }
  const own = new Set(largest);
  return px.map((colour, i) => (own.has(i) ? colour : null));
}

/**
 * A frame PMD's size and in a look's colours, as a picture of its own with 1 px round it.
 * The line round it is taken off before it is made smaller, or it would be there in some places and not in others, and drawn after.
 */
function drawing(frame, colours, scale) {
  const [x0, y0, w, h] = frame.box, kept = KEPT[frame.keeps] || {}, px = cutOut(frame.box, kept, colours === MEGA); // prettier-ignore
  const get = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? px[y * w + x] : null);
  const known = (colour) => kept[colour] || colours[colour];
  const isEdge = (x, y) => get(x, y) === BLACK && AROUND.some(([dx, dy]) => !get(x + dx, y + dy));
  const to = (x, y) => (!get(x, y) || isEdge(x, y) ? null : known(get(x, y)));
  const small = { w: Math.ceil(w * scale) + 2, h: Math.ceil(h * scale) + 2 }, data = new Uint8Array(small.w * small.h * 4);
  const put = (x, y, colour) => data.set([...numbers(colour), 255], (y * small.w + x) * 4), covered = (cell, i) => Math.min((cell + 1) / scale, i + 1) - Math.max(cell / scale, i);
  for (let y = 0; y < small.h - 2; y++)
    for (let x = 0; x < small.w - 2; x++) {
      const votes = new Map();
      for (let v = Math.floor(y / scale); v < Math.min(h, (y + 1) / scale); v++)
        for (let u = Math.floor(x / scale); u < Math.min(w, (x + 1) / scale); u++) {
          const colour = to(u, v);
          votes.set(colour, (votes.get(colour) || 0) + covered(x, u) * covered(y, v) * (colour === BLACK ? LINE_WEIGHT : 1));
        }
      const most = [...votes].sort((a, b) => b[1] - a[1])[0]?.[0];
      if (most) put(x + 1, y + 1, most);
    }
  // the line again, where the sheet has one: round the body, not round its tongue or a shadow
  const isThere = (x, y) => x >= 0 && y >= 0 && x < small.w && y < small.h && data[(y * small.w + x) * 4 + 3], outline = [];
  const hadLine = (x, y) => {
    for (let v = Math.floor((y - 1.5) / scale); v < (y + 0.5) / scale; v++) for (let u = Math.floor((x - 1.5) / scale); u < (x + 0.5) / scale; u++) if (get(u, v) && isEdge(u, v)) return true; // prettier-ignore
    return false;
  };
  for (let y = 0; y < small.h; y++) for (let x = 0; x < small.w; x++) if (!isThere(x, y) && AROUND.some(([dx, dy]) => isThere(x + dx, y + dy)) && hadLine(x, y)) outline.push([x, y]); // prettier-ignore
  for (const [x, y] of outline) put(x, y, BLACK);
  return { width: small.w, height: small.h, data };
}

/** The head's pixels, whose middle is its mouth: its teeth; or, its face turned away, the middle of its trunk's upper half. */
function head(px, w, h) {
  const places = Array.from({ length: w * h }, (_, i) => i).filter((i) => px[i * 4 + 3]), colour = (i) => px.subarray(i * 4, i * 4 + 3).join(); // prettier-ignore
  const teeth = places.filter((i) => [WHITE, TEETH, '150,140,158'].includes(colour(i)));
  if (teeth.length > 4) return teeth.map((i) => [i % w, Math.floor(i / w)]);
  const { x, y } = trunk({ w, h, body: Array.from({ length: w * h }, (_, i) => px[i * 4 + 3]) });
  return [[x + 3, y - 1]];
}

/** The middle of the shadow a frame keeps, darkest where the fist or the claws are; nothing if it keeps none. */
function shadowed({ px, w, h }, { keeps }) {
  const { '128,0,104': dark, '255,0,255': light } = KEPT.shadow, places = Array.from({ length: w * h }, (_, i) => i), of = (colour) => places.filter((i) => px.subarray(i * 4, i * 4 + 3).join() === colour); // prettier-ignore
  const its = keeps === 'shadow' ? [of(dark), of(light)].find((part) => part.length > 3) : null;
  return its && { x: its.reduce((sum, i) => sum + (i % w), 0) / its.length, y: its.reduce((sum, i) => sum + Math.floor(i / w), 0) / its.length };
}

/** The poses of a row of the sheet, PMD's size, in a look's colours. */
const posesOf = (colours, scale) => {
  const body = new Set(Object.values(colours));
  return (frames) =>
    frames.map((frame) => {
      const own = drawing(frame, colours, scale);
      const pose = cutPose({ img: own, toColour: (colour) => colour, isBody: (colour) => body.has(colour), head }, [0, 0, own.width, own.height], { base: Math.round((frame.base - frame.box[1]) * scale) + 2, hand: frame.hand, handBehind: frame.handBehind });
      return { ...pose, centroid: trunk(pose), hand: shadowed(pose, frame) || pose.hand };
    });
};

/** `read`, which reads each of its PMD sheets once only: many poses share one. */
const once = (read, kept = new Map()) => (anim) => kept.get(anim) || kept.set(anim, read(anim)).get(anim);
/** The frames of PMD's Strike whose fist is on fire: the same blow without it is its frame 6. */
const FIERY = [4, 5];
const build = (poses, colours, scale, { species, table, pmdSheet, pmdMarkers }) => {
  const look = { poses: posesOf(colours, scale), table, pmdSheet: once(pmdSheet), pmdMarkers: once(pmdMarkers) };
  return Object.entries(poses).map(([name, spec]) => {
    const pmd = spec.pmd && { anim: spec.pmd, frames: beside(species.anims[spec.pmd], spec.ticks.length, spec.hit).map((n) => (spec.pmd === 'Strike' && FIERY.includes(n) ? 6 : n)) };
    return buildPose(name, { ...spec, pmd }, look);
  });
};
const plain = bakedSprite('0094', TABLE), mega = bakedSprite('0094m', TABLE), built = build(POSES, COLOURS, SCALE, plain), megaBuilt = build(MEGA_POSES, MEGA, 1, mega); // prettier-ignore
writeLooks([{ dex: '0094s', built, species: plain.species }, { dex: '0094s', shiny: true, built, colours: shades(SHINY), species: plain.species }, { dex: '0094ms', built: megaBuilt, species: mega.species }, { dex: '0094ms', shiny: true, built: megaBuilt, colours: shades(SHINY_MEGA), species: mega.species }], TABLE); // prettier-ignore
console.log(built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
