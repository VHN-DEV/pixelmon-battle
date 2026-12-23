// Builds the poses Blaziken has for its basic attacks and its own looks of moves (engine patch 62-blaziken-moves) from XxAlexsmashxX's
// Smash-style sheet "Blaziken" (deviantart.com/xxalexsmashxx; kept in docs/smash). Blaziken (0257) keeps its PMD sheets for everything
// else, and so do the female (0257-f), the Alternate one (0257-0002) and Mega Blaziken (0257m), of whom the sheet has fewer poses; the
// engine adds these poses to them as it loads them (engine patch 25-sheet-art). How to do the same for another Pokémon:
// docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/<dex>/<Pose>.png and its markers in public/baked2/<dex>.json, <dex>: 0257s, 0257ms, 0257-fs and 0257-0002s
//   the same in public/baked2/shiny, but for the Alternate one, which has no shiny
//   the poses' tables: public/assets/sprites/anims.json, 0257s and 0257ms (species of the site); public/adventure/anims.json, the others
//
// How the poses are laid out and baked: smash-poses.js. Every pose is cut down by one SCALE, so that Blaziken neither swells nor shrinks
// as it goes from the PMD sheets to these (tests/sprites/smash-poses.test.js), and takes PMD's colours.
// The fire drawn with it is left out: the engine draws it, where the markers are: rh its foremost hand (the highest, in poses with `up`),
// foot the foot it kicks with, head its beak.
//
// Run from the repository root: node tools/sprites/blaziken-smash.js   (it writes all of the above again each time)
const { bakedSprite, beside, buildPose, cutPose, pmdSprite, smashSheet, smearOf, trunk, writeLooks } = require('./smash-poses');
const { shrink } = require('./sheets');

const SCALE = 0.75;
const SITE = 'public/assets/sprites/anims.json', ADVENTURE = 'public/adventure/anims.json'; // prettier-ignore

// The sheet's colours to PMD Blaziken's
const BLACK = '0,0,0', HAIR = '255,231,159', HAIR_SHADE = '215,167,0', FOOT = '255,247,0', FOOT_SHADE = '215,167,0', ARM = '159,159,159', DARK_ARM = '111,111,111', WHITE = '255,255,255', IRIS = '79,159,215', EYE = '255,247,2'; // prettier-ignore
const LINE = '20,20,21'; // a line within the body, for the shrinking, which would count BLACK twice
const COLOURS = {
  '226,62,24': '255,87,15', '164,30,30': '159,0,0', '245,243,237': HAIR, '186,177,162': HAIR_SHADE, '242,240,133': FOOT, '184,144,59': FOOT_SHADE,
  '81,72,66': ARM, '51,48,45': DARK_ARM, '55,45,38': DARK_ARM, '255,255,255': WHITE, '247,247,247': WHITE, '255,255,0': EYE, '0,89,255': IRIS, '0,0,0': BLACK,
}; // prettier-ignore
const HOT = '255,250,225'; // the heart of a fire
/** The light some blows leave behind, and the fire on its foot, kept in poses with `lit`. */
const LIGHT = { '244,79,0': '255,122,26', '244,212,55': '255,214,64', '252,250,232': HOT, '245,235,188': '255,240,170', '112,37,8': '206,62,24' }; // prettier-ignore
/** Mega Blaziken's, whose legs are dark. */
const MEGA = {
  '226,62,24': '239,61,24', '164,30,30': '140,16,32', '245,243,237': '246,233,182', '186,177,162': '220,201,138', '84,83,82': '85,80,92', '36,34,35': '46,43,52', '7,7,7': BLACK,
}; // prettier-ignore
/** A colour one shade of blue off: that of a smear, so that it is not taken for the body (drawing). */
const blurOf = (colour) => colour.replace(/\d+$/, (blue) => blue ^ 1);
/** What the colours of PMD Blaziken's sheets are in its shiny ones, the female's shiny ones, the Alternate one's and Mega Blaziken's shiny ones. */
const shades = (colours) => new Map(Object.entries(colours).flatMap(([from, to]) => [[from, to], [blurOf(from), blurOf(to.join()).split(',').map(Number)]])); // prettier-ignore
const SHINY = {
  '255,87,15': [198, 82, 52], '159,0,0': [108, 26, 10], '215,167,0': [206, 183, 183], [HAIR]: [255, 255, 255], '167,95,31': [198, 82, 52], [FOOT]: [248, 196, 60], [EYE]: [248, 196, 60],
  [IRIS]: [35, 84, 80], '223,119,31': [153, 60, 42], [DARK_ARM]: [144, 112, 120], [ARM]: [206, 183, 183], '215,231,223': [232, 224, 216],
}; // prettier-ignore
const SHINY_FEMALE = {
  '255,87,15': [214, 75, 25], '159,0,0': [127, 29, 29], '215,167,0': [198, 151, 57], [HAIR]: [255, 242, 204], '167,95,31': [153, 78, 29], [FOOT]: [239, 207, 0], [EYE]: [239, 207, 0],
  '223,119,31': [188, 113, 37], [DARK_ARM]: [109, 103, 103], [ARM]: [158, 151, 151], '215,231,223': [215, 209, 223],
}; // prettier-ignore
const ALTERNATE = {
  '255,87,15': [246, 108, 96], '159,0,0': [169, 35, 58], '215,167,0': [233, 183, 50], [HAIR]: [252, 254, 210], '167,95,31': [186, 130, 30], [FOOT]: [252, 225, 128], [EYE]: [252, 225, 128],
  [IRIS]: [73, 128, 217], '223,119,31': [221, 65, 68], [DARK_ARM]: [126, 133, 115], [ARM]: [191, 183, 171], '215,231,223': [224, 212, 206],
}; // prettier-ignore
const SHINY_MEGA = {
  '246,233,182': [228, 226, 221], '220,201,138': [195, 192, 184], '220,47,31': [151, 41, 65], '140,16,32': [78, 19, 44], [FOOT]: [148, 143, 111], [EYE]: [148, 143, 111], '192,170,102': [154, 115, 81], '168,32,30': [106, 33, 54],
  '122,20,32': [64, 19, 38], '244,230,174': [223, 222, 215], '239,61,24': [169, 35, 52], '255,154,30': [249, 138, 89], [DARK_ARM]: [109, 103, 103], [ARM]: [158, 151, 151], '215,231,223': [215, 209, 223], '85,80,92': [54, 54, 59],
  '46,43,52': [17, 17, 19], '255,232,74': [251, 206, 131], '242,84,63': [204, 42, 71], '196,47,44': [134, 47, 71], '130,26,36': [73, 24, 43], '168,146,90': [123, 96, 76],
}; // prettier-ignore

// The poses, [x, y, w, h] on the sheet, under the sheet's own headings. `base`: the y of the ground under a row, or null: each frame's own
// lowest pixel; `how`: left: they face left; lit: with the light their blow leaves, or their fire; up: their hand is the highest one.
const row = (base, boxes, how) => boxes.map((box) => ({ base: base ?? box[1] + box[3], box, ...how }));
const pick = (frames, order) => order.map((i) => frames[i]);
const RUN = row(216, [[29, 184, 35, 32], [72, 182, 36, 34], [113, 180, 39, 35], [166, 180, 43, 34], [214, 181, 41, 35], [261, 181, 40, 35], [305, 180, 43, 34], [355, 181, 40, 35], [400, 181, 39, 35]]); // "Running"
const JUMP = row(null, [[26, 252, 35, 34], [65, 253, 33, 33], [108, 247, 28, 37], [143, 247, 28, 37], [177, 245, 43, 36], [225, 241, 43, 40], [272, 237, 45, 47], [321, 237, 45, 47], [373, 252, 37, 35], [416, 254, 37, 33]]); // "Jump"
const BLOWS = row(354, [[25, 316, 43, 38], [88, 318, 44, 36], [147, 318, 44, 36], [206, 317, 35, 37], [263, 316, 36, 38], [327, 316, 41, 38], [386, 316, 45, 38], [445, 316, 44, 38], [504, 315, 32, 39], [557, 314, 42, 40], [612, 314, 34, 40], [654, 313, 43, 41], [710, 313, 42, 41], [767, 312, 42, 42], [822, 315, 38, 39], [873, 318, 34, 36]]); // "Attacks"
const SIDE_KICKS = row(null, [[26, 393, 28, 29], [85, 392, 29, 28], [145, 387, 55, 36], [207, 386, 58, 39], [269, 386, 53, 39], [332, 386, 52, 41], [393, 386, 55, 39], [455, 386, 55, 39], [519, 383, 41, 44]]); // its "(Aerial)"
const PUNCH = row(496, [[28, 459, 39, 37], [76, 459, 34, 37], [117, 459, 37, 37], [162, 459, 38, 37], [211, 459, 69, 37], [286, 459, 69, 37], [360, 459, 68, 37], [434, 459, 66, 37], [509, 459, 65, 37], [583, 459, 58, 37], [655, 461, 38, 35]]); // "Left/Right Smash"
const AXE = row(580, [[30, 549, 31, 31], [84, 542, 45, 38], [144, 537, 45, 37], [206, 540, 45, 38], [258, 543, 53, 37], [315, 551, 54, 29], [374, 555, 51, 25], [435, 549, 39, 31], [494, 546, 35, 34]]); // "(Tilt)"
const CHOP = row(580, [[587, 544, 32, 35], [646, 541, 30, 38], [703, 539, 32, 40], [763, 538, 47, 39], [824, 538, 49, 41], [882, 538, 48, 41], [940, 543, 42, 36], [998, 544, 43, 35], [1054, 541, 42, 38]]); // beside it
const RISING = row(null, [[27, 617, 39, 37], [74, 618, 38, 34], [118, 617, 52, 36], [177, 614, 56, 40], [237, 612, 56, 40], [303, 616, 46, 37], [359, 615, 52, 40]]); // its "(Aerial)"
const BACK = row(null, [[30, 686, 31, 41], [72, 686, 29, 40], [111, 686, 31, 38], [149, 689, 64, 30], [221, 690, 58, 29], [288, 690, 56, 31], [355, 687, 45, 37], [412, 680, 36, 44]], { left: true }); // ... behind it
const HIGH = row(818, [[31, 783, 33, 35], [76, 785, 34, 33], [121, 766, 42, 52], [172, 763, 55, 55], [238, 761, 52, 57], [301, 773, 51, 45], [362, 778, 28, 40], [425, 784, 29, 34], [484, 781, 40, 37]]); // "Up + A"
const KNEE = row(899, [[30, 864, 33, 35], [74, 867, 36, 32], [119, 858, 35, 38], [162, 853, 42, 38], [209, 852, 43, 40], [256, 856, 37, 37], [304, 858, 36, 41]]); // "(Up Tilt)"
const FLIP = row(null, [[30, 941, 38, 40], [76, 951, 44, 26], [129, 929, 42, 47], [181, 929, 41, 49], [234, 931, 48, 46], [299, 933, 37, 42], [346, 931, 31, 48]]); // its "(Aerial)"
const FIST_UP = row(1065, [[29, 1030, 35, 35], [73, 1031, 34, 34], [115, 1028, 35, 37], [159, 1019, 48, 47], [218, 1020, 48, 46], [270, 1019, 56, 46], [331, 1020, 55, 45], [392, 1017, 54, 48], [453, 1015, 40, 50], [523, 1019, 31, 46], [581, 1023, 34, 42], [632, 1026, 39, 39]], { up: true }); // "Down + A"
const SWEEP = row(1136, [[31, 1106, 33, 30], [75, 1104, 38, 32], [123, 1105, 31, 28], [164, 1106, 51, 30], [224, 1105, 49, 31], [281, 1104, 43, 32], [343, 1103, 33, 33]]); // "(Down Tilt)"
const DIVE = row(null, [[30, 1172, 32, 32], [74, 1173, 33, 30], [122, 1164, 36, 45], [166, 1168, 35, 37], [210, 1168, 36, 37], [263, 1178, 25, 35], [302, 1181, 29, 32], [342, 1180, 31, 33]]); // its "(Aerial)"
const BLAZE = row(1290, [[33, 1252, 39, 38], [82, 1254, 31, 36], [132, 1249, 28, 41], [179, 1240, 31, 50], [227, 1244, 45, 46], [282, 1244, 39, 46], [335, 1247, 39, 43], [388, 1248, 39, 42], [438, 1251, 39, 39], [489, 1252, 36, 38], [536, 1257, 64, 33], [611, 1256, 67, 34], [690, 1256, 67, 34], [767, 1253, 61, 37], [844, 1251, 42, 39]], { lit: true }); // "(B)", its foot hidden by the fire on it
const ROLL = row(null, [[31, 1523, 31, 30], [73, 1524, 27, 28], [114, 1517, 27, 36], [149, 1503, 38, 29], [195, 1501, 39, 37], [247, 1510, 44, 32], [301, 1525, 43, 29], [353, 1526, 41, 28], [406, 1526, 37, 25], [457, 1522, 32, 34], [502, 1525, 38, 34]]); // "(B + Left/Right)"
const UPPER = row(null, [[28, 1591, 28, 35], [66, 1592, 42, 34], [116, 1590, 40, 36], [168, 1572, 33, 59], [219, 1572, 35, 54], [271, 1570, 32, 56], [323, 1570, 29, 56], [376, 1570, 25, 56], [422, 1577, 22, 49], [466, 1582, 29, 44], [503, 1589, 29, 36]], { up: true, lit: true }); // "(B + Up)"
const FISTS = row(1624, [[542, 1583, 30, 37], [585, 1583, 27, 36], [625, 1585, 40, 39], [678, 1585, 38, 39], [729, 1585, 40, 39], [782, 1585, 38, 39], [829, 1588, 37, 37]]); // beside it
const THROW = row(1680, [[30, 1642, 41, 38], [78, 1642, 41, 38], [129, 1642, 42, 38], [180, 1642, 41, 38], [232, 1642, 46, 38], [286, 1643, 48, 37], [342, 1643, 42, 37], [398, 1642, 41, 38]]); // "(B + Down)"
const TUMBLE = row(1822, [[30, 1798, 34, 24], [73, 1790, 35, 34], [117, 1783, 33, 41], [159, 1783, 39, 39], [206, 1780, 45, 38], [259, 1785, 35, 39]]); // "(Rolling)"
const GUARD = row(1837, [[331, 1801, 42, 36], [379, 1800, 43, 37], [427, 1800, 42, 37], [475, 1799, 41, 38], [522, 1798, 37, 39], [570, 1799, 39, 38]]); // "(Guarding)"
const DODGE = row(1838, [[643, 1800, 32, 37]]); // "(Dodge)"
const AIR_DODGE = row(null, [[715, 1801, 31, 37], [754, 1800, 29, 39], [790, 1799, 29, 40], [827, 1801, 38, 37], [873, 1800, 43, 37], [920, 1797, 43, 40]]);
const LAND = row(1947, [[30, 1911, 30, 36], [69, 1911, 30, 36], [108, 1914, 30, 33], [146, 1911, 35, 36]]);
const GRAB = row(2028, [[28, 1990, 43, 38], [91, 1992, 44, 36], [150, 1992, 44, 36], [209, 1991, 35, 37], [266, 1990, 36, 38], [340, 1991, 42, 37]]); // "Grab"
const TAUNT = row(2207, [[31, 2170, 37, 37], [75, 2172, 35, 35], [116, 2171, 32, 36], [155, 2167, 35, 40], [197, 2166, 40, 41], [243, 2166, 42, 41], [291, 2166, 34, 41], [332, 2166, 35, 41], [375, 2167, 35, 40], [419, 2168, 35, 39], [460, 2167, 36, 40], [637, 2166, 41, 41], [686, 2167, 36, 40], [733, 2171, 33, 36], [774, 2170, 37, 37]]); // "Taunt"
const WON = row(2286, [[29, 2251, 33, 35], [69, 2253, 34, 33], [111, 2253, 30, 33], [150, 2248, 42, 38], [197, 2247, 35, 39], [241, 2246, 31, 40], [279, 2246, 28, 40], [316, 2252, 29, 34], [354, 2249, 40, 37], [399, 2248, 39, 38], [448, 2250, 31, 36], [498, 2245, 28, 41], [545, 2236, 31, 50], [593, 2240, 45, 46], [648, 2240, 39, 46], [701, 2243, 39, 43], [754, 2244, 39, 42], [804, 2247, 39, 39]]).map((frame, i) => (i > 10 ? { ...frame, lit: true } : frame)); // "Win", ending as "(B)" does

const TWO = (count) => Array(count).fill(2), THREE = (count) => Array(count).fill(3); // prettier-ignore
// Each pose sheet the engine gets (buildPose in smash-poses.js); `pmd`: the PMD sprite's anim its rows not drawn on the sheet show, its
// blow on the pose's. The basic attacks' hits are in patch 62-blaziken-moves.
const POSES = {
  // basic attacks and quick moves
  FistJab: { side: pick(BLOWS, [0, 1, 2, 3]), ticks: [3, 3, 3, 4], hit: 1, pmd: 'Attack' },
  RisingHook: { side: pick(BLOWS, [4, 5, 6, 7, 8]), ticks: [3, 3, 3, 3, 4], hit: 2, pmd: 'Attack' },
  ElbowKnee: { side: pick(BLOWS, [9, 10, 11, 12, 13, 14]), ticks: [3, 3, 3, 3, 3, 3], hit: 2, pmd: 'Attack' },
  SideKick: { side: pick(SIDE_KICKS, [0, 1, 2, 3, 6, 7, 8]), ticks: [3, 3, 2, 3, 3, 3, 4], hit: 2, pmd: 'Kick' },
  KickBarrage: { side: pick(SIDE_KICKS, [1, 2, 4, 5, 3, 4, 5, 6, 8]), ticks: [4, 3, 3, 3, 3, 3, 3, 4, 4], hit: 1, pmd: 'Kick' },
  StraightPunch: { side: PUNCH, ticks: [3, 3, 4, 3, 3, 3, 2, 2, 2, 2, 3], hit: 4, pmd: 'Attack' },
  AxeKick: { side: AXE, ticks: [3, 3, 3, 3, 3, 3, 3, 3, 3], hit: 3, pmd: 'Kick' },
  HandChop: { side: [...pick(CHOP, [0, 1, 2, 3, 4, 5]), BLOWS[4]], ticks: [3, 3, 4, 3, 3, 4, 4], hit: 3, pmd: 'Swing' },
  RisingKick: { side: RISING, ticks: [3, 3, 3, 3, 3, 3, 3], hit: 3, pmd: 'Kick' },
  BackKick: { side: BACK, ticks: [2, 2, 3, 3, 3, 3, 3, 3], hit: 3, pmd: 'Kick' },
  SplitKick: { side: HIGH, ticks: [3, 3, 3, 3, 3, 3, 3, 3, 3], hit: 3, pmd: 'Kick' },
  KneeLift: { side: KNEE, ticks: [3, 3, 2, 3, 3, 3, 3], hit: 2, pmd: 'Kick' },
  BicycleKick: { side: FLIP, ticks: [3, 3, 3, 3, 3, 3, 3], hit: 2, pmd: 'Rotate' },
  FistRaise: { side: pick(FIST_UP, [0, 1, 2, 7, 8, 9, 10, 11]), ticks: [3, 4, 3, 3, 4, 4, 3, 3], hit: 3, pmd: 'Attack' },
  LegSweep: { side: SWEEP, ticks: [3, 3, 2, 3, 3, 3, 4], hit: 2, pmd: 'Swing' },
  DiveKick: { side: DIVE, ticks: [3, 3, 3, 4, 4, 3, 3, 3], hit: 3, pmd: 'Kick' },
  Clinch: { side: GRAB, ticks: [3, 3, 3, 4, 4, 4], hit: 1, pmd: 'Attack' },
  Tumble: { side: TUMBLE, ticks: THREE(6), pmd: 'Rotate' },
  Sprint: { side: RUN, ticks: TWO(9), pmd: 'Walk' },
  // its own looks of moves
  BlazeSpin: { side: BLAZE, ticks: [3, 3, 3, 4, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3], hit: 10, pmd: 'Kick' },
  FireRoll: { side: ROLL, ticks: [3, 3, 3, 3, 3, 3, 4, 4, 4, 3, 3], hit: 6, pmd: 'Rotate' },
  SkyUpper: { side: UPPER, ticks: [3, 3, 4, 2, 2, 3, 3, 3, 3, 3, 3], hit: 3, pmd: 'Hop' },
  FistsCharge: { side: FISTS, ticks: [4, 4, 4, 4, 4, 4, 4], pmd: 'Charge' },
  FireToss: { side: THROW, ticks: [3, 3, 3, 3, 3, 3, 4, 3], hit: 4, pmd: 'Shoot' },
  GuardUp: { side: GUARD, ticks: THREE(6), pmd: 'Charge' },
  SlipAway: { side: [...DODGE, ...AIR_DODGE], ticks: THREE(7), pmd: 'Rotate' },
  Vault: { side: JUMP, ticks: THREE(10), hit: 6, pmd: 'Hop' },
  Landing: { side: LAND, ticks: [3, 3, 4, 4], pmd: 'Hop' },
  LegUp: { side: TAUNT, ticks: THREE(15), hit: 4, pmd: 'Charge' },
  // (these two are Talonflame's Brave Bird's, patch 55: up into the air, and down with its head first)
  HoverBeat: { side: pick(JUMP, [0, 1, 2, 3, 4, 5, 6, 7, 6]), ticks: THREE(9), pmd: 'Hop' },
  BraveDive: { side: [ROLL[4], ROLL[8], JUMP[6], JUMP[8]], ticks: [6, 30, 4, 4], hit: 1, pmd: 'Attack' },
  Win: { side: WON, ticks: THREE(18) },
}; // prettier-ignore
// Mega Blaziken's poses, those the sheet draws with its own hair; for the others it plays its own sheets (PB_BZ_STAND_INS, patch 62).
// `wrists`: where in the frame's box its wrists are, the rear one first: the fire on them is PMD's (FLAME), which the sheet leaves out.
const megaRow = (base, frames) => frames.map(([box, wrists]) => ({ base: base ?? box[1] + box[3], box, wrists }));
const MEGA_STANCE = megaRow(2448, [[[778, 2401, 23, 47], [[3, 23], [20, 23]]], [[818, 2405, 27, 43], [[2, 21], [18, 23]]], [[855, 2404, 35, 44], [[3, 20], [31, 28]]], [[899, 2404, 37, 44], [[5, 20], [32, 30]]]]); // prettier-ignore
const MEGA_CRANE = megaRow(2522, [[[902, 2471, 53, 51], [[3, 23], [34, 39]]]]);
const MEGA_DIVE = megaRow(null, [[[251, 2533, 23, 40], [[2, 24], [20, 24]]], [[296, 2534, 24, 38], [[2, 24], [20, 23]]], [[334, 2533, 36, 45], [[3, 10], [32, 14]]], [[378, 2537, 39, 44], [[3, 16], [32, 17]]], [[422, 2537, 36, 47], [[4, 17], [33, 17]]]]); // prettier-ignore
const MEGA_LAND = megaRow(2588, [[[475, 2550, 29, 38], [[2, 18], [26, 19]]], [[516, 2549, 33, 39], [[2, 18], [27, 26]]], [[559, 2542, 39, 46], [[7, 23], [34, 32]]]]); // prettier-ignore
const MEGA_POSES = {
  DiveKick: { ...POSES.DiveKick, side: [...MEGA_DIVE, ...MEGA_LAND] },
  SideKick: { side: [...pick(MEGA_DIVE, [0, 1, 3, 4, 4, 1]), MEGA_LAND[1]], ticks: [3, 3, 3, 3, 4, 3, 4], hit: 2, pmd: 'Kick' },
  FistsCharge: { ...POSES.FistsCharge, side: pick(MEGA_STANCE, [3, 1, 1, 0, 1, 2, 3]) },
  GuardUp: { ...POSES.GuardUp, side: pick(MEGA_STANCE, [3, 1, 1, 1, 1, 3]) },
  Landing: { ...POSES.Landing, side: [...MEGA_LAND, MEGA_STANCE[3]] },
  // (these three made up of the others' frames, for its moves: it kicks where Blaziken itself flies at the target head first)
  BlazeSpin: { ...POSES.BlazeSpin, side: [MEGA_STANCE[1], MEGA_STANCE[2], MEGA_DIVE[0], MEGA_DIVE[1], ...Array(6).fill(MEGA_STANCE[0]), MEGA_DIVE[3], MEGA_DIVE[4], MEGA_DIVE[4], MEGA_DIVE[1], MEGA_LAND[1]] },
  FireRoll: { ...POSES.FireRoll, side: [MEGA_LAND[1], MEGA_LAND[0], ...pick(MEGA_DIVE, [0, 1, 0, 1, 3, 4, 1]), MEGA_LAND[1], MEGA_LAND[2]] },
  BraveDive: { ...POSES.BraveDive, side: [...pick(MEGA_DIVE, [1, 3, 1]), MEGA_LAND[1]] },
  LegUp: { side: [MEGA_STANCE[1], ...Array(4).fill(MEGA_STANCE[0]), MEGA_STANCE[1], MEGA_STANCE[2], MEGA_CRANE[0], MEGA_CRANE[0], MEGA_STANCE[3]], ticks: Array(10).fill(4), hit: 6, pmd: 'Charge' },
  Win: { side: [MEGA_STANCE[1], MEGA_STANCE[0], MEGA_STANCE[0], MEGA_STANCE[1], MEGA_STANCE[2], MEGA_CRANE[0]], ticks: [6, 10, 10, 4, 4, 40] },
}; // prettier-ignore
/** The fire at PMD Mega Blaziken's wrists, blown back from the last pixel of its fourth line. */
const FLAME = ['..ee......', '.eRReeeee.', 'eROORRRRRe', '.eOOOYYYYO', '..eROOYYYY', '...eeRRRO.'], FLAMES = { e: '122,20,32', R: '239,61,24', O: '255,154,30', Y: '255,232,74' }; // prettier-ignore

const img = smashSheet('blaziken_sprite_sheet_credits_desc_by_xxalexsmashxx_dllcku7.png');
const names = new Map(); // each colour's 'r,g,b', by its number: asked for millions of times
/** The colour of a pixel of the sheet. */
const at = (x, y) => {
  const o = (y * img.width + x) * 4, number = (img.data[o] << 16) | (img.data[o + 1] << 8) | img.data[o + 2]; // prettier-ignore
  return names.get(number) || (names.set(number, img.data.subarray(o, o + 3).join()), names.get(number));
};
const BACKGROUND = at(0, 0);
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // prettier-ignore
const SMEAR = ['242,240,133', '184,144,59', '255,255,255', '247,247,247', '81,72,66', '51,48,45', '244,79,0', '244,212,55'];
const numbers = (colour) => colour.split(',').map(Number);

/**
 * A frame in a look's colours, as a picture of its own, without the line round it: poses() draws that again, for shrunk with it Blaziken
 * would be mostly black. `edge`: the pixels that line was at. Within the body a line is LINE. The hair's shade is a rim, as PMD's, and the
 * smears are one shade of blue off, so that they are not taken for the body.
 */
function drawing(frame, colours) {
  const [x0, y0, w, h] = frame.box, data = new Uint8Array(w * h * 4), edge = new Set(), blurred = smearOf({ box: frame.box, smear: SMEAR }, at, BACKGROUND); // prettier-ignore
  const isOut = (x, y) => x < x0 || y < y0 || x >= x0 + w || y >= y0 + h || at(x, y) === BACKGROUND || (!frame.lit && LIGHT[at(x, y)]);
  for (let y = y0; y < y0 + h; y++)
    for (let x = x0; x < x0 + w; x++) {
      const colour = at(x, y), nextTo = (test) => AROUND.some(([dx, dy]) => test(x + dx, y + dy)); // prettier-ignore
      if (isOut(x, y)) continue;
      let to = colours[colour] || LIGHT[colour];
      if (!to) throw new Error(`frame ${[x0, y0]}: the colour ${colour} at ${[x, y]} is not in COLOURS`);
      if (to === BLACK && nextTo(isOut)) {
        edge.add((y - y0) * w + x - x0);
        continue;
      }
      if (to === BLACK) to = LINE;
      if (colour === '186,177,162' && nextTo((u, v) => at(u, v) === '245,243,237')) to = colours['245,243,237'];
      data.set([...numbers(blurred.has(`${x},${y}`) ? blurOf(to) : to), 255], ((y - y0) * w + x - x0) * 4);
    }
  return { px: data, w, h, edge };
}

/** A shrunk frame with a line of BLACK again where the sheet has one, and `room` px round it. */
function outlined({ px, w, h }, { w: fullW, edge }, room) {
  const big = { w: w + 2 * room, h: h + 2 * room, px: new Uint8Array((w + 2 * room) * (h + 2 * room) * 4) }, isThere = (x, y) => x >= 0 && y >= 0 && x < w && y < h && px[(y * w + x) * 4 + 3]; // prettier-ignore
  const hadLine = (x, y) => {
    for (let v = Math.floor((y - 0.5) / SCALE); v < (y + 1.5) / SCALE; v++) for (let u = Math.max(0, Math.floor((x - 0.5) / SCALE)); u < Math.min(fullW, (x + 1.5) / SCALE); u++) if (edge.has(v * fullW + u)) return true; // prettier-ignore
    return false;
  };
  for (let y = -1; y <= h; y++)
    for (let x = -1; x <= w; x++) {
      const to = ((y + room) * big.w + x + room) * 4, from = (y * w + x) * 4; // prettier-ignore
      if (isThere(x, y)) big.px.set(px.subarray(from, from + 4), to);
      else if (AROUND.some(([dx, dy]) => isThere(x + dx, y + dy)) && hadLine(x, y)) big.px.set([0, 0, 0, 255], to);
    }
  return big;
}

/** Its eyes in a frame: where the iris is on the shrunk one, and to which side of it (dx, dy) the yellow of the eye is. */
function eyesOf({ box: [x0, y0, w, h] }, room) {
  const eyes = [], small = (v) => Math.floor((v + 0.5) * SCALE) + room; // prettier-ignore
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (at(x0 + x, y0 + y) !== '0,89,255' || eyes.some((eye) => Math.abs(eye.fromX - x) + Math.abs(eye.fromY - y) < 3)) continue;
      const [dx, dy] = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]].find(([u, v]) => at(x0 + x + u, y0 + y + v) === '255,255,0') || [-1, 0]; // prettier-ignore
      eyes.push({ fromX: x, fromY: y, x: small(x), y: small(y), dx, dy });
    }
  return eyes;
}

/** The head's pixels, whose middle is its beak: before and under its eyes; or, seen from behind or upside down, the top of its trunk. */
function head(px, w, h, { eyes, left }) {
  if (eyes.length) return eyes.map(({ x, y }) => [x + (eyes.length > 1 ? 0 : left ? -3 : 3), y + 2]);
  const { x, y } = trunk({ w, h, body: Array.from({ length: w * h }, (_, i) => px[i * 4 + 3]) });
  return [[x, y - 6]];
}

/** The pixel of a pose, of some of its colours, that scores highest: { x, y }, or nothing. */
function farthest({ px, w, h }, colours, score) {
  let best = null;
  for (let i = 0; i < w * h; i++) {
    const x = i % w, y = Math.floor(i / w), value = px[i * 4 + 3] && colours.has(px.subarray(i * 4, i * 4 + 3).join()) ? score(x, y) : -Infinity; // prettier-ignore
    if (value > (best?.value ?? -Infinity)) best = { x, y, value };
  }
  return best && { x: best.x, y: best.y };
}

/** The middle of a pose's pixels of one colour, or nothing where it has less than 3. */
function middleOf({ px, w, h }, colour) {
  const found = Array.from({ length: w * h }, (_, i) => i).filter((i) => px[i * 4 + 3] && px.subarray(i * 4, i * 4 + 3).join() === colour), mean = (of) => found.reduce((sum, i) => sum + of(i), 0) / found.length; // prettier-ignore
  return found.length > 2 && { x: mean((i) => i % w), y: mean((i) => Math.floor(i / w)) };
}

/** The poses of a row of the sheet, PMD's size, in a look's colours. */
const posesOf = (colours) => {
  const body = new Set([...Object.values(colours), ...Object.values(FLAMES)]), arms = new Set([ARM, DARK_ARM].flatMap((colour) => [colour, blurOf(colour)])); // prettier-ignore
  const feet = new Set((colours === COLOURS ? [FOOT, FOOT_SHADE] : [colours['226,62,24']]).flatMap((colour) => [colour, blurOf(colour)]));
  return (frames) =>
    frames.map((frame) => {
      const room = frame.wrists ? FLAME[0].length : 1, own = drawing(frame, colours), small = outlined(shrink(own, SCALE), own, room), eyes = eyesOf(frame, room), { left, up } = frame; // prettier-ignore
      const dot = (x, y, colour) => x >= 0 && x < small.w && small.px.set([...numbers(colour), 255], (y * small.w + x) * 4), clear = (x, y) => x >= 0 && y >= 0 && x < small.w && y < small.h && !small.px[(y * small.w + x) * 4 + 3]; // prettier-ignore
      // the eyes as PMD draws them, which the shrinking may lose
      for (const { x, y, dx, dy } of eyes) dot(x, y, IRIS), dot(x + dx, y + dy, EYE);
      for (const [i, [x, y]] of (frame.wrists || []).entries())
        FLAME.forEach((line, v) => [...line].forEach((key, u) => {
          const back = i ? line.length - 1 - u : u - line.length + 1, [px, py] = [Math.round(x * SCALE) + room + back, Math.round(y * SCALE) + room + v - 4]; // prettier-ignore
          if (FLAMES[key] && clear(px, py)) dot(px, py, FLAMES[key]);
        })); // prettier-ignore
      let last = small.h; // (its lowest line with anything on it)
      while (last > 1 && !small.px.subarray((last - 1) * small.w * 4, last * small.w * 4).some(Boolean)) last--;
      const sheet = { img: { width: small.w, height: small.h, data: small.px }, toColour: (colour) => (colour === LINE ? BLACK : colour), isBody: (colour) => body.has(colour), head }; // prettier-ignore
      const pose = cutPose(sheet, [0, 0, small.w, last], { base: last + Math.round((frame.base - frame.box[1] - frame.box[3]) * SCALE), left, eyes });
      const centroid = trunk(pose), ahead = left ? -1 : 1, above = frame.wrists ? centroid.y + 2 : -Infinity; // (Mega Blaziken's feet are the red of the fire at its wrists, which is above them)
      const hand = farthest(pose, arms, (x, y) => (up ? -y : ahead * x)) || pose.hand, foot = middleOf(pose, HOT) || farthest(pose, feet, (x, y) => (y < above ? -Infinity : 0) + Math.hypot(x - centroid.x, y - centroid.y) + (ahead * (x - centroid.x)) / 2) || pose.hand; // prettier-ignore
      return { ...pose, centroid, hand, marks: { foot } };
    });
};

const siteLook = bakedSprite('0257', SITE), female = pmdSprite('0257-f'), mega = bakedSprite('0257m', SITE); // prettier-ignore
/** `read`, which reads each of its PMD sheets once only: many poses share one. */
const once = (read, kept = new Map()) => (anim) => kept.get(anim) || kept.set(anim, read(anim)).get(anim);
const build = (poses, colours, { species, table, pmdSheet, pmdMarkers }) => {
  const look = { poses: posesOf(colours), table, pmdSheet: once(pmdSheet), pmdMarkers: once(pmdMarkers) };
  return Object.entries(poses).map(([name, spec]) => {
    const pmd = spec.pmd && { anim: spec.pmd, frames: beside(species.anims[spec.pmd], spec.ticks.length, spec.hit) };
    return buildPose(name, { ...spec, pmd }, look);
  });
};
const built = build(POSES, COLOURS, siteLook), megaBuilt = build(MEGA_POSES, { ...COLOURS, ...MEGA }, mega), femaleBuilt = build(POSES, COLOURS, female); // prettier-ignore
writeLooks([{ dex: '0257s', built, species: siteLook.species }, { dex: '0257s', shiny: true, built, colours: shades(SHINY), species: siteLook.species }, { dex: '0257ms', built: megaBuilt, species: mega.species }, { dex: '0257ms', shiny: true, built: megaBuilt, colours: shades(SHINY_MEGA), species: mega.species }], SITE); // prettier-ignore
writeLooks([{ dex: '0257-fs', built: femaleBuilt, species: female.species }, { dex: '0257-fs', shiny: true, built: femaleBuilt, colours: shades(SHINY_FEMALE), species: female.species }, { dex: '0257-0002s', built, colours: shades(ALTERNATE), species: pmdSprite('0257-0002').species }], ADVENTURE); // prettier-ignore
console.log(built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
