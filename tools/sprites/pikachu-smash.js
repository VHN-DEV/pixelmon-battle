// Builds the poses Pikachu has for its basic attacks and its own looks of moves (engine patch 56-pikachu-moves) from XxAlexsmashxX's
// Smash-style sheet "Pikachu" (deviantart.com/xxalexsmashxx; kept in docs/smash). Pikachu (0025) keeps its PMD sheets for everything
// else, and so do the two forms drawn alike but for the end of their tail: the female (0025-f, blunt) and Cosplay Pikachu (0025-0007,
// black); the engine adds these poses to them as it loads them (engine patch 25-sheet-art). How to do the same for another Pokémon:
// docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/<dex>/<Pose>.png and its markers in public/baked2/<dex>.json, <dex>: 0025s, 0025-fs and 0025-0007s
//   the same in public/baked2/shiny
//   the poses' tables: public/assets/sprites/anims.json, 0025s (a species of the site); public/adventure/anims.json, the forms
//
// How the poses are laid out and baked: smash-poses.js. The sheet draws Pikachu 34 px tall, PMD 24: every pose is cut down by one SCALE,
// so that it neither swells nor shrinks as it goes from one to the other (tests/sprites/smash-poses.test.js), and takes PMD's colours.
// The head marker is at its mouth, as PMD's; the poses also mark the end of its tail (`tail`).
//
// Run from the repository root: node tools/sprites/pikachu-smash.js   (it writes all of the above again each time)
const fs = require('node:fs');
const path = require('node:path');
const { readPng } = require('./png');
const { markerGrid } = require('./sheets');
const { ROOT, OUTLINE, buildPose, cutPose, smashSheet, trunk, writeLooks } = require('./smash-poses');

const SCALE = 0.7;
const SITE = 'public/assets/sprites/anims.json', ADVENTURE = 'public/adventure/anims.json'; // prettier-ignore

// The sheet's colours to PMD Pikachu's
const YELLOW = '255,247,0', SHADE = '223,183,0', BROWN = '167,111,0', CHEEK = '215,63,0', MOUTH = '191,119,39', BLACK = '0,0,0', WHITE = '255,255,255'; // prettier-ignore
const COLOURS = {
  '251,243,0': YELLOW, '255,255,0': YELLOW, '247,230,82': YELLOW, '233,173,95': SHADE, '217,166,0': SHADE, '143,112,0': SHADE, '228,131,0': BROWN, '161,80,0': BROWN, '161,95,0': BROWN,
  '240,57,0': CHEEK, '255,0,0': CHEEK, '237,28,36': CHEEK, '122,229,218': CHEEK, '230,90,66': CHEEK, '170,62,0': MOUTH, '159,36,0': MOUTH, '197,33,25': MOUTH, '255,255,255': WHITE, '247,247,247': WHITE, '244,242,244': WHITE,
}; // prettier-ignore
/** A tail of steel (IronFlip) instead. */
const STEEL = { [YELLOW]: '250,252,255', [SHADE]: '190,204,220', [BROWN]: '126,142,162' };
const COSPLAY_BLACK = '33,41,41';
const BODY = new Set([...Object.values(COLOURS), BLACK, COSPLAY_BLACK, ...Object.values(STEEL)]);
/** PMD Pikachu's colours in its shiny sheets. */
const SHINY = new Map(Object.entries({
  '255,247,0': [239, 191, 55], '223,183,0': [239, 127, 0], '167,111,0': [183, 47, 0], '215,63,0': [183, 47, 15], '255,135,95': [231, 103, 71], '191,119,39': [111, 31, 0], '223,175,103': [231, 167, 0],
})); // prettier-ignore

// The poses, [x, y, w, h] on the sheet, under the sheet's own headings. `base`: the y of the ground under a row; `tails`: where in its box
// the end of a frame's tail is, where tailEnd does not find it; null: hidden, or seen from its edge.
const row = (base, boxes, tails = {}) => boxes.map((box, i) => ({ base, box, tail: tails[i] }));
const pick = (frames, order) => order.map((i) => frames[i]);
const HEADBUTT = row(333, [[19, 295, 47, 38], [72, 313, 57, 20], [136, 291, 41, 42], [187, 290, 31, 43], [227, 296, 32, 37], [268, 296, 35, 37], [310, 299, 28, 34], [344, 300, 34, 33]]); // "Attacks"
const WHEEL = row(412, [[19, 358, 34, 40], [57, 351, 30, 51], [90, 365, 41, 31], [135, 373, 36, 31], [175, 374, 25, 38], [204, 380, 37, 34], [245, 378, 37, 28], [285, 366, 31, 39], [319, 358, 26, 44], [351, 374, 38, 39], [392, 374, 45, 32], [440, 372, 53, 29], [496, 366, 40, 43]]); // "(Aerial)"
const BACKFLIP = row(496, [[19, 456, 35, 40], [56, 469, 53, 27], [112, 463, 47, 33], [161, 454, 34, 42], [198, 460, 30, 32], [231, 460, 40, 30], [275, 449, 31, 41], [308, 443, 50, 36], [361, 426, 37, 53], [403, 446, 49, 30], [455, 458, 50, 31], [508, 464, 58, 29], [569, 476, 38, 20], [611, 465, 35, 31], [649, 463, 31, 33], [684, 462, 28, 34]], { 5: [3, 24], 7: [46, 25] }); // "Up + A"
const OVERHEAD = row(562, [[19, 521, 38, 41], [61, 538, 44, 24], [109, 540, 42, 22], [157, 536, 47, 26], [209, 523, 44, 39], [258, 506, 28, 56], [292, 522, 42, 40], [338, 538, 44, 24], [385, 532, 37, 30], [427, 533, 38, 29], [469, 529, 29, 33], [504, 528, 26, 34]], { 8: null, 9: null, 10: null, 11: null }); // "(Up Tilt)"
const FLICK = row(638, [[20, 617, 43, 24], [65, 605, 49, 30], [118, 580, 34, 54], [155, 578, 31, 56], [189, 590, 46, 43], [236, 603, 55, 29], [293, 601, 44, 31], [341, 602, 35, 31], [377, 601, 27, 33], [407, 605, 26, 31], [436, 608, 32, 31], [470, 608, 40, 31], [512, 600, 39, 38], [555, 587, 27, 50]], { 9: null }); // its "(Aerial)"
const GROUND_SPIN = row(695, [[19, 663, 34, 31], [54, 665, 28, 29], [86, 660, 31, 34], [119, 668, 36, 26], [158, 673, 37, 22], [198, 667, 55, 27], [256, 668, 41, 26], [301, 672, 32, 22], [339, 673, 37, 24], [379, 671, 43, 23], [425, 673, 39, 22], [467, 671, 26, 23], [498, 666, 38, 29], [538, 666, 43, 29], [585, 659, 25, 36], [612, 659, 30, 36], [644, 657, 37, 38], [684, 656, 32, 39], [719, 657, 30, 38], [753, 661, 33, 34], [790, 661, 30, 34]], { 0: [26, 10], 1: [22, 10], 2: [29, 2], 11: null }); // "Down + A"
const LOW_SWEEP = row(760, [[22, 737, 29, 23], [57, 734, 25, 25], [86, 732, 31, 27], [123, 731, 42, 27], [169, 732, 65, 28], [239, 733, 44, 29], [287, 734, 34, 28], [325, 734, 46, 27], [373, 736, 41, 24], [419, 737, 35, 23]], { 0: null, 1: null, 2: null, 3: null, 9: null }); // "(Down Tilt)"
const SCREW = row(860, [[20, 808, 27, 48], [55, 806, 31, 48], [90, 799, 29, 53], [127, 795, 26, 56], [157, 795, 26, 53], [186, 793, 27, 51], [218, 797, 28, 46], [250, 805, 20, 62], [274, 808, 19, 57], [298, 810, 20, 53], [322, 810, 22, 52], [349, 809, 21, 51], [375, 808, 18, 51], [398, 805, 20, 52], [423, 806, 19, 48], [446, 805, 21, 47], [471, 807, 26, 45], [501, 810, 19, 40], [525, 817, 25, 30], [554, 826, 35, 19], [592, 825, 42, 27], [639, 824, 21, 44], [665, 830, 36, 24], [708, 810, 37, 44], [748, 807, 33, 47]]); // its "(Aerial)"
const THRUST = row(935, [[14, 899, 32, 36], [50, 900, 41, 35], [95, 899, 30, 36], [130, 900, 35, 35], [170, 900, 33, 35], [206, 905, 60, 29], [268, 903, 61, 31], [331, 887, 50, 47], [385, 890, 53, 44], [441, 887, 50, 47], [494, 902, 61, 32], [558, 887, 50, 47], [610, 890, 53, 44], [666, 894, 45, 40], [715, 902, 42, 33], [761, 902, 34, 33], [799, 900, 34, 35]]); // "Left/Right Smash"
const KICK = row(996, [[19, 962, 40, 34], [63, 967, 43, 29], [112, 970, 36, 26], [154, 963, 29, 33], [188, 966, 52, 30], [247, 967, 47, 29], [300, 968, 43, 28], [349, 966, 43, 30], [396, 965, 37, 31], [438, 963, 33, 33], [478, 968, 36, 28], [517, 965, 27, 31]], { 11: null }); // "(Tilt)"
const RAM = row(997, [[591, 965, 48, 32], [645, 969, 48, 27], [700, 966, 41, 25], [749, 967, 41, 26], [797, 973, 44, 23], [848, 981, 57, 16], [910, 978, 53, 19], [973, 963, 33, 34], [1019, 967, 27, 30], [1053, 968, 38, 29]], { 8: [24, 3] }); // beside it: its dash attack
const FLAT_SPIN = row(1062, [[23, 1017, 36, 41], [61, 1024, 41, 34], [107, 1016, 37, 43], [147, 1019, 53, 41], [203, 1016, 44, 41], [251, 1031, 46, 29], [300, 1033, 46, 24], [348, 1035, 45, 38], [396, 1035, 40, 40], [439, 1036, 37, 38], [480, 1033, 33, 25]], { 3: [33, 2], 5: [44, 3], 6: [41, 15], 10: [22, 4] }); // its "(Aerial)"
const DRILL = row(1120, [[21, 1081, 34, 36], [60, 1087, 39, 30], [103, 1087, 31, 32], [138, 1088, 26, 32], [169, 1091, 27, 28], [201, 1084, 30, 38], [234, 1088, 45, 31], [283, 1095, 53, 20], [340, 1097, 47, 18], [391, 1096, 45, 25], [440, 1098, 47, 19], [492, 1094, 45, 23], [541, 1097, 48, 24], [593, 1097, 49, 21], [645, 1093, 48, 27], [696, 1090, 41, 33], [743, 1087, 28, 31], [779, 1091, 20, 24], [806, 1089, 26, 27], [839, 1089, 31, 25], [875, 1084, 17, 30], [901, 1083, 22, 32], [929, 1081, 29, 34]], { 3: [2, 5], 17: null, 18: null, 20: null, 21: null }); // under it
const JOLT = row(1187, [[13, 1150, 35, 37], [53, 1150, 33, 37], [90, 1150, 32, 37], [127, 1148, 31, 39], [163, 1148, 31, 39], [197, 1144, 33, 43], [234, 1140, 34, 47], [271, 1134, 31, 53], [304, 1128, 33, 59], [339, 1129, 34, 58], [375, 1150, 33, 37], [411, 1155, 36, 32], [451, 1155, 35, 32], [490, 1154, 35, 33], [528, 1153, 34, 34]]); // "(B)"
const SKULL = row(1236, [[12, 1205, 29, 31], [45, 1205, 29, 31], [77, 1203, 29, 33], [108, 1203, 30, 33], [140, 1204, 31, 32], [174, 1205, 31, 31], [209, 1205, 28, 31], [241, 1206, 25, 30], [270, 1208, 25, 28], [299, 1209, 25, 27], [327, 1211, 28, 25], [361, 1208, 32, 29], [395, 1209, 48, 28], [445, 1209, 47, 29], [494, 1211, 56, 24], [552, 1212, 52, 21], [607, 1209, 51, 24], [660, 1211, 51, 26], [714, 1213, 50, 20], [766, 1212, 53, 25], [822, 1209, 51, 24], [875, 1211, 51, 26], [928, 1213, 50, 20], [981, 1212, 49, 22], [1032, 1211, 49, 27], [1085, 1215, 43, 26], [1130, 1222, 45, 22], [1177, 1219, 47, 23], [1226, 1207, 37, 32], [1265, 1206, 28, 30], [1298, 1200, 25, 36], [1326, 1200, 36, 36], [1362, 1200, 40, 36], [1404, 1200, 35, 36], [1442, 1203, 36, 33], [1481, 1203, 35, 33]], { 6: [3, 10], 7: [3, 10], 8: null, 9: null }); // "(B + Left/Right)"
const DASH = row(1378, [[13, 1345, 31, 33], [47, 1350, 27, 28], [78, 1351, 27, 27], [139, 1342, 26, 36], [169, 1339, 30, 40], [204, 1323, 27, 54], [441, 1325, 33, 51], [516, 1345, 34, 33], [553, 1334, 40, 45], [598, 1331, 36, 48], [638, 1331, 28, 48], [671, 1354, 32, 25], [745, 1345, 26, 33]], { 0: [9, 1], 1: [24, 3], 2: [25, 5] }); // "(B + Up)", without its smears
const CALL = row(1449, [[12, 1417, 33, 32], [50, 1418, 36, 31], [90, 1419, 38, 30], [133, 1421, 33, 28], [170, 1422, 36, 27], [209, 1424, 40, 25], [252, 1425, 42, 24], [301, 1424, 40, 25], [344, 1417, 38, 31], [387, 1411, 34, 37], [428, 1412, 34, 37], [466, 1412, 35, 37], [508, 1412, 35, 35], [551, 1410, 35, 36], [592, 1411, 38, 35], [635, 1407, 37, 39], [678, 1407, 34, 38], [719, 1408, 35, 37], [759, 1409, 37, 36], [803, 1410, 37, 35], [846, 1411, 35, 35], [887, 1414, 33, 34], [928, 1418, 31, 30], [963, 1420, 30, 29], [999, 1417, 36, 33], [1041, 1418, 38, 31], [1083, 1416, 34, 33], [1121, 1417, 32, 32], [1158, 1418, 32, 31], [1195, 1418, 33, 31]]); // "(B + Down)"
const ROLL = row(1586, [[18, 1557, 31, 28], [55, 1560, 34, 26], [94, 1560, 31, 28], [134, 1556, 24, 34], [163, 1556, 30, 29], [198, 1555, 33, 23], [236, 1554, 26, 30], [267, 1548, 37, 36]]); // "(Rolling)"
const STEP = row(1650, [[19, 1616, 34, 34], [57, 1628, 45, 22], [106, 1628, 52, 22], [162, 1619, 50, 31], [215, 1615, 41, 35]]); // under it
const GUARD = row(1636, [[297, 1606, 27, 30]], { 0: null }); // "(Guarding)"
const TOSS = row(1760, [[8, 1728, 42, 32], [55, 1725, 34, 35], [95, 1731, 32, 29], [131, 1732, 33, 28], [170, 1730, 41, 30], [216, 1729, 43, 31], [264, 1726, 44, 34], [314, 1721, 41, 39], [360, 1726, 41, 34], [406, 1733, 45, 27], [455, 1735, 48, 25], [507, 1732, 48, 28]]); // the throws: forward
const GRAB = row(1815, [[9, 1781, 36, 34], [51, 1782, 39, 33], [96, 1779, 43, 36], [145, 1776, 34, 39], [185, 1777, 30, 38], [245, 1777, 42, 38], [292, 1778, 37, 36]]); // "grab"
const RUB = row(1868, [[16, 1837, 32, 31], [53, 1839, 34, 29], [94, 1838, 30, 31], [130, 1841, 38, 27], [174, 1836, 37, 33], [216, 1830, 38, 38], [259, 1823, 41, 45], [306, 1830, 38, 38], [351, 1823, 41, 45], [395, 1830, 38, 38], [438, 1823, 41, 45], [484, 1838, 46, 28], [533, 1840, 47, 27], [584, 1842, 56, 25], [645, 1847, 51, 20], [702, 1843, 40, 24]]); // "left"
const HEAVE = row(1925, [[14, 1889, 31, 36], [50, 1894, 28, 31], [86, 1898, 29, 27], [121, 1900, 33, 25], [159, 1894, 43, 33], [207, 1881, 50, 36], [262, 1878, 49, 36], [318, 1877, 52, 39], [376, 1884, 45, 37], [427, 1893, 31, 33], [464, 1895, 28, 30], [499, 1888, 32, 37], [535, 1888, 34, 37]], { 2: [2, 9] }); // "up"
const hiddenFrom = (first, last) => Object.fromEntries(Array.from({ length: last - first + 1 }, (_, i) => [first + i, null]));
const WAVING = row(2083, [[13, 2049, 29, 34], [49, 2046, 26, 37], [80, 2046, 27, 37], [112, 2045, 26, 38], [143, 2045, 27, 38], [175, 2047, 26, 36], [206, 2046, 26, 37], [236, 2046, 27, 37], [268, 2045, 27, 38], [299, 2046, 26, 37], [332, 2045, 27, 38], [363, 2045, 26, 38], [394, 2045, 27, 38], [427, 2047, 26, 36], [459, 2046, 26, 37], [489, 2046, 27, 37], [521, 2045, 27, 38], [554, 2046, 26, 37], [585, 2049, 29, 34]], hiddenFrom(1, 17)); // "Taunt"
const ON_ITS_BACK = row(2085, [[659, 2058, 26, 27], [690, 2056, 38, 29], [733, 2056, 43, 29], [779, 2053, 35, 32], [821, 2046, 27, 39], [854, 2051, 33, 34], [893, 2047, 30, 38], [928, 2046, 32, 39], [964, 2047, 37, 38]], { 0: null, 4: null }); // beside it
const WIN = row(2167, [[20, 2132, 24, 35], [54, 2130, 23, 37], [83, 2125, 27, 40], [116, 2125, 27, 37], [148, 2126, 27, 28], [180, 2128, 26, 34], [212, 2122, 24, 45], [241, 2125, 25, 38], [270, 2125, 25, 34], [299, 2121, 26, 30], [330, 2115, 24, 42], [358, 2120, 24, 39], [389, 2128, 24, 27], [418, 2127, 25, 39], [448, 2126, 25, 41], [480, 2125, 25, 38], [512, 2125, 25, 34], [543, 2121, 26, 30], [576, 2115, 24, 42], [608, 2120, 24, 39], [640, 2115, 24, 42], [670, 2119, 23, 40], [699, 2127, 26, 36], [731, 2131, 29, 36], [764, 2139, 41, 28], [811, 2136, 39, 31], [854, 2128, 42, 39], [900, 2128, 39, 39], [945, 2128, 37, 39]], { 2: null, 3: null, 4: null, 8: [22, 16], 9: [24, 3], 12: null, 16: [22, 16], 17: [24, 3], 22: null, 28: [35, 13] }); // "Win"
const TURNING = row(2166, [[988, 2128, 31, 39], [1025, 2127, 22, 39], [1051, 2126, 35, 39], [1089, 2126, 48, 38], [1174, 2128, 34, 37], [1212, 2131, 46, 36], [1264, 2130, 41, 37], [1314, 2128, 25, 39], [1343, 2130, 23, 37], [1369, 2129, 27, 38], [1400, 2128, 40, 39], [1445, 2129, 49, 38], [1500, 2127, 53, 40], [1558, 2128, 41, 39], [1605, 2129, 30, 38]], { 0: [28, 17], 1: null, 7: [23, 7], 8: null }); // ... and its second one, without the frame a line runs through
const CLAPPING = row(2234, [[20, 2201, 24, 33], [50, 2202, 23, 32], [80, 2201, 23, 33], [110, 2201, 23, 33], [140, 2200, 24, 34]], hiddenFrom(0, 4)); // "Lose"
const JUMP = row(146, [[14, 124, 36, 22], [57, 95, 29, 45], [89, 95, 35, 43], [129, 95, 29, 45], [165, 96, 23, 34], [196, 104, 30, 25], [233, 97, 27, 37], [266, 99, 42, 30], [314, 99, 44, 28], [364, 98, 38, 34], [412, 95, 27, 35], [449, 82, 29, 54], [486, 114, 28, 24], [520, 124, 36, 22]], { 4: null, 5: null, 6: [25, 4], 10: null }); // "Jump"; the end of the "Final Smash" is its end
const UPRIGHT_RUN = row(209, [[17, 170, 36, 39], [59, 172, 36, 37], [103, 173, 37, 36], [148, 174, 38, 35], [193, 173, 38, 36], [236, 170, 38, 39], [280, 173, 39, 36], [325, 173, 43, 36], [375, 171, 48, 38], [430, 168, 48, 41], [485, 166, 49, 43], [538, 165, 44, 44], [588, 166, 39, 43]]); // "Running"
const FAST_RUN = row(272, [[18, 248, 49, 23], [70, 245, 48, 27], [122, 243, 45, 31], [170, 238, 42, 36], [216, 239, 41, 35], [261, 235, 35, 39], [300, 236, 34, 38], [338, 238, 34, 36], [377, 236, 36, 38], [419, 237, 38, 37], [460, 239, 42, 35], [505, 243, 45, 29], [554, 245, 48, 27], [606, 247, 49, 24]]); // "(Faster)"
// on the right of the sheet, without headings
const SITTING = row(616, [[1686, 582, 25, 34], [1719, 580, 24, 36]], { 1: null });
const TO_ITS_CHEEK = row(727, [[1269, 691, 35, 36], [1311, 691, 35, 36], [1354, 690, 32, 37], [1393, 689, 32, 38], [1434, 689, 32, 38], [1473, 689, 32, 38]]);
const DARTING = row(772, [[1442, 748, 43, 23], [1494, 748, 35, 20], [1536, 749, 35, 21], [1576, 746, 37, 27], [1619, 748, 31, 24], [1654, 747, 37, 23], [1697, 751, 44, 20]], { 1: [6, 4], 2: [28, 4], 4: [30, 6], 5: null });
const SURFING = row(817, [[1579, 783, 35, 34]]);
const BURSTING = row(895, [[1422, 855, 34, 36], [1461, 861, 39, 30], [1504, 861, 31, 32], [1539, 862, 26, 32], [1570, 865, 27, 28], [1602, 860, 31, 33], [1639, 854, 30, 40], [1674, 838, 27, 54], [1706, 841, 29, 54]], { 3: [2, 5], 4: [2, 3] });
const FORWARD_FLIP = row(1030, [[1338, 980, 39, 47], [1382, 971, 34, 55], [1421, 967, 31, 58], [1460, 972, 40, 52], [1508, 981, 41, 43], [1553, 999, 49, 21], [1606, 991, 44, 37], [1654, 988, 30, 47], [1689, 995, 51, 33]]);

const TWO = (count) => Array(count).fill(2);
// Each pose sheet the engine gets (buildPose in smash-poses.js); `pmd`: the PMD sprite's anim its rows not drawn on the sheet show, its
// blow on the pose's. The basic attacks' hits are in patch 56-pikachu-moves.
const POSES = {
  // basic attacks and quick moves
  HeadJab: { side: HEADBUTT, ticks: [3, 2, 3, 3, 2, 2, 2, 2], hit: 1, pmd: 'Attack' },
  LowSweep: { side: LOW_SWEEP, ticks: [2, 2, 2, 2, 3, 3, 2, 2, 2, 2], hit: 4, pmd: 'Swing' },
  TailArc: { side: OVERHEAD, ticks: [2, 2, 2, 2, 2, 3, 3, 3, 2, 2, 2, 2], hit: 5, pmd: 'Swing' },
  MuleKick: { side: KICK, ticks: [2, 2, 2, 2, 3, 3, 3, 2, 2, 2, 2, 2], hit: 4, pmd: 'Attack' },
  BellyRam: { side: RAM, ticks: [2, 3, 3, 3, 3, 4, 3, 3, 3, 3], hit: 2, pmd: 'Attack' },
  SkyWheel: { side: WHEEL, ticks: TWO(13), hit: 3, pmd: 'Rotate' },
  TailFlick: { side: FLICK, ticks: [2, 2, 2, 2, 3, 3, 2, 2, 2, 2, 2, 2, 2, 2], hit: 4, pmd: 'Swing' },
  TailWhirl: { side: pick(GROUND_SPIN, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 16, 18, 20]), ticks: TWO(18), hit: 5, pmd: 'Rotate' },
  TailSmash: { side: BACKFLIP, ticks: [2, 2, 3, 3, 2, 2, 2, 3, 3, 2, 2, 2, 2, 2, 2, 2], hit: 7, pmd: 'Swing' },
  FlatSpin: { side: FLAT_SPIN, ticks: TWO(11), hit: 3, pmd: 'Rotate' },
  JoltCast: { side: JOLT, ticks: [2, 2, 2, 2, 2, 2, 2, 3, 4, 3, 2, 2, 2, 2, 2], hit: 7, pmd: 'Shoot' },
  RollAway: { side: ROLL, ticks: [2, 3, 3, 3, 3, 3, 3, 3], pmd: 'Rotate' },
  SideHop: { side: STEP, ticks: [3, 3, 4, 3, 3], pmd: 'Hop' },
  Sprint: { side: FAST_RUN, ticks: TWO(14), pmd: 'Walk' },
  // its own looks of moves
  RunUp: { side: UPRIGHT_RUN, ticks: TWO(13), pmd: 'Walk' },
  SparkThrust: { side: pick(THRUST, [0, 1, 2, 3, 4, 5, 6, 7, 8, 13, 14, 15, 16]), ticks: [3, 3, 3, 3, 3, 2, 3, 4, 4, 3, 3, 3, 3], hit: 5, pmd: 'Shoot' },
  // gathering 0-6, leaping off 7-9, a turn of the drill 10-15, down 16-19, on its feet 20-26
  SkullDrill: { side: pick(SKULL, [0, 2, 4, 6, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 35]), ticks: TWO(27), hit: 10, pmd: 'Attack' },
  // crouching 0-5, where it arrives 6-12
  QuickDash: { side: DASH, ticks: TWO(13), hit: 6, pmd: 'QuickStrike' },
  // crouching 0-10, leaping up 11-13, calling 14-18, down again 19-24
  ThunderCall: { side: pick(CALL, [0, 2, 4, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 23, 24, 25, 26, 27, 29]), ticks: TWO(25), hit: 13, pmd: 'Shock' },
  Leap: { side: JUMP, ticks: TWO(14), hit: 11, pmd: 'Hop' },
  SparkBurst: { side: BURSTING, ticks: [3, 3, 3, 3, 3, 3, 3, 3, 3], hit: 1, pmd: 'Shock' },
  TailFlip: { side: FORWARD_FLIP, ticks: [3, 3, 2, 2, 3, 3, 3, 3, 3], hit: 4, pmd: 'Swing' },
  IronFlip: { side: FORWARD_FLIP, steel: [24, 24, 24, 24, 24, 17, 24, 13, 24], ticks: [3, 3, 2, 2, 3, 3, 3, 3, 3], hit: 4, pmd: 'Swing' },
  // gathering 0-4, a turn of the drill 5-11, breaking off 12-17
  DrillSpin: { side: pick(DRILL, [0, 1, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 22]), ticks: TWO(18), hit: 5, pmd: 'Attack' },
  // turning over 0-5, a turn of the screw 6-15, up again 16-22
  ScrewDive: { side: pick(SCREW, [0, 1, 2, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 24]), ticks: TWO(23), hit: 6, pmd: 'Rotate' },
  CheekRub: { side: pick(RUB, [3, 4, 5, 6, 11, 12, 13, 14, 15]), ticks: [3, 3, 4, 4, 3, 3, 3, 3, 3], hit: 2, pmd: 'Shoot' },
  LeanToss: { side: TOSS, ticks: [3, 3, 3, 3, 3, 3, 2, 3, 3, 3, 3, 3], hit: 7, pmd: 'Swing' },
  // taking hold 0-2, bending under it 3-6, heaving it up 7-10, down again 11-14
  HeaveUp: { side: [...GRAB.slice(0, 3), ...pick(HEAVE, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12])], ticks: TWO(15), hit: 8, pmd: 'Swing' },
  TurnAbout: { side: TURNING, ticks: TWO(15), pmd: 'Rotate' },
  Dart: { side: DARTING, ticks: TWO(7), pmd: 'Rotate' },
  RollPlay: { side: ON_ITS_BACK, ticks: [3, 3, 3, 3, 3, 3, 3, 3, 3], pmd: 'Rotate' },
  CheekTouch: { side: TO_ITS_CHEEK, ticks: [3, 3, 3, 4, 5, 5], pmd: 'Charge' },
  SurfRide: { side: SURFING, ticks: [8], pmd: 'Shoot' },
  Brace: { side: GUARD, ticks: [8], pmd: 'Charge' },
  Wave: { viewer: WAVING, ticks: Array(19).fill(3) },
  Clap: { viewer: CLAPPING, ticks: [3, 3, 3, 2, 4], hit: 4 },
  SitCalm: { viewer: SITTING, ticks: [8, 8] },
  Win: { viewer: pick(WIN, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 20, 21, 22, 23, 24, 25, 26, 27, 28]), ticks: [4, 4, 3, 3, ...TWO(14), 3, 3, 3, 4, 4, 4, 5, 5, 40] },
}; // prettier-ignore

const img = smashSheet('pikachu_sprite_sheet_by_xxalexsmashxx_dfhvbii.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0);
const isDark = (colour) => colour.split(',').reduce((sum, v) => sum + +v, 0) < 120;

/** How many steps, to any of the 8 pixels round one, each pixel of `on` is from the pixel `from`; Infinity where none leads there. */
function stepsFrom(on, w, h, from) {
  const steps = new Array(w * h).fill(Infinity), next = [from];
  steps[from] = 0;
  for (const i of next)
    for (let y = Math.max(0, Math.floor(i / w) - 1); y <= Math.min(h - 1, Math.floor(i / w) + 1); y++)
      for (let x = Math.max(0, (i % w) - 1); x <= Math.min(w - 1, (i % w) + 1); x++) if (on[y * w + x] && steps[y * w + x] === Infinity) (steps[y * w + x] = steps[i] + 1), next.push(y * w + x);
  return steps;
}

/**
 * How many steps each pixel of a frame is from the end of its tail, through its colours (not its black lines), and where that end is, or
 * null where it is hidden: the frame says so, or it is the pixel of colour farthest from the middle of the trunk, as the body goes.
 */
function tailOf({ box: [, , w, h], tail }, colours) {
  if (tail === null) return null;
  const on = colours.map((colour) => colour !== BACKGROUND), isColour = colours.map((colour, i) => on[i] && !isDark(colour));
  let end = tail && tail[1] * w + tail[0];
  if (!tail) {
    const middle = trunk({ w, h, body: on }), far = stepsFrom(on, w, h, Math.round(middle.y) * w + Math.round(middle.x));
    end = isColour.reduce((best, is, i) => (is && far[i] < Infinity && !(far[i] <= far[best]) ? i : best), -1);
  }
  return { x: end % w, y: Math.floor(end / w), steps: stepsFrom(isColour, w, h, end) };
}

/**
 * A frame in PMD's colours, as a picture of its own, the middle of its tail's end, and its eyes: each white pixel, with the side of it the
 * dark of the eye is on (-1 left, 1 right).
 * @param {number} steel  how much of its tail is of steel
 * @param {'blunt' | 'black' | undefined} tailEnd  what the end of the tail is like: cut off square, and black too
 */
function drawing(frame, { steel = 0, tailEnd } = {}) {
  const [x0, y0, w, h] = frame.box, data = new Uint8Array(w * h * 4), eyes = [];
  const colours = Array.from({ length: w * h }, (_, i) => at(x0 + (i % w), y0 + Math.floor(i / w)));
  const tail = tailOf(frame, colours), from = (i) => tail?.steps[i] ?? Infinity;
  colours.forEach((colour, i) => {
    if (colour === BACKGROUND) return;
    let to = isDark(colour) ? BLACK : COLOURS[colour];
    if (!to) throw new Error(`frame ${frame.box}: the colour ${colour} is not in COLOURS`);
    if (to === WHITE && !(COLOURS[colours[i - 1]] === WHITE || COLOURS[colours[i - w]] === WHITE)) eyes.push([i % w, Math.floor(i / w), isDark(colours[i - 1]) ? -1 : 1]);
    if (tailEnd && from(i) < 4) to = from(i) < 2 ? null : BLACK;
    else if (from(i) < steel) to = STEEL[to] || to;
    else if (tailEnd === 'black' && from(i) < 11) to = COSPLAY_BLACK;
    if (to) data.set([...to.split(',').map(Number), 255], i * 4);
  });
  return { img: { width: w, height: h, data }, eyes, tail };
}

/** The head's pixels, whose middle is its mouth: a little before and under its eyes, or before its cheek; or, seen from behind, over its trunk. */
function head(px, w, h, { eyes, viewer }) {
  if (eyes.length) return eyes.map(([x, y]) => [x + (viewer ? 0 : 1.5), y + 2.5]);
  const body = Array.from({ length: w * h }, (_, i) => px[i * 4 + 3]), cheek = [];
  body.forEach((on, i) => on && px.subarray(i * 4, i * 4 + 3).join() === CHEEK && cheek.push([(i % w) + (viewer ? 0 : 2), Math.floor(i / w)]));
  const { x, y } = trunk({ w, h, body });
  return cheek.length ? cheek : [[x + (viewer ? 0 : 4), y - 3]];
}

/** The poses of a row of the sheet, PMD's size; `tailEnd`: as in drawing. */
const posesOf = (tailEnd) => (frames, behind, { viewer, steel }) =>
  frames.map((frame, i) => {
    const { img: own, eyes, tail } = drawing(frame, { steel: steel?.[i], tailEnd }), small = (v) => Math.floor((v + 0.5) * SCALE);
    const seen = eyes.map(([x, y, side]) => [small(x), small(y), side]);
    const how = { base: frame.base - frame.box[1], scale: SCALE, clean: true, eyes: seen, viewer };
    const pose = cutPose({ img: own, toColour: (colour) => colour, isBody: (colour) => BODY.has(colour), head }, [0, 0, own.width, own.height], how);
    // the eyes as PMD draws them, which the shrinking loses: white, dark beside it and under it
    const dot = (x, y, colour) => x >= 0 && x < pose.w && y < pose.h && pose.px[(y * pose.w + x) * 4 + 3] && pose.px.set(colour.split(',').map(Number), (y * pose.w + x) * 4);
    for (const [x, y, side] of seen) dot(x + side, y, BLACK), dot(x, y + 1, BLACK);
    for (const [x, y] of seen) dot(x, y, WHITE);
    return { ...pose, centroid: trunk(pose), tail: tail && { x: (tail.x + 0.5) * SCALE, y: (tail.y + 0.5) * SCALE } };
  });

/** A PMD sprite as buildPose takes it: its line in the table of anims, its sheets, its markers. */
function pmdSprite(dex, table) {
  const species = JSON.parse(fs.readFileSync(path.join(ROOT, table), 'utf8'))[dex];
  const own = (anim, kind) => readPng(path.join(ROOT, `public/assets/sprites/${dex}/${anim}-${kind}.png`));
  const grid = (anim, kind) => markerGrid(own(anim, kind), species.anims[anim].w, species.anims[anim].h);
  if (table === ADVENTURE) return { species, table: species.anims, pmdSheet: (anim) => own(anim, 'Anim'), pmdMarkers: (anim) => ({ offs: grid(anim, 'Offsets'), shad: grid(anim, 'Shadow') }) };
  // a species of the site is baked: without the outline the bake gave it, which buildPose draws again
  const markers = JSON.parse(fs.readFileSync(path.join(ROOT, `public/baked2/${dex}.json`), 'utf8')), outline = OUTLINE.join();
  const pmdSheet = (anim) => {
    const pmd = readPng(path.join(ROOT, `public/baked2/${dex}/${anim}.png`));
    for (let o = 0; o < pmd.data.length; o += 4) if (pmd.data.subarray(o, o + 3).join() === outline) pmd.data[o + 3] = 0;
    return pmd;
  };
  return { species, table: species.anims, pmdSheet, pmdMarkers: (anim) => markers[anim] };
}

/** `count` frames of a PMD anim: its blow on the pose's (`hit`), those before and after it spread evenly. */
function beside({ durations, hit: blow }, count, hit) {
  const last = durations.length - 1;
  if (hit == null || blow == null) return Array.from({ length: count }, (_, i) => (count > 1 ? Math.round((i * last) / (count - 1)) : blow ?? 0));
  return Array.from({ length: count }, (_, i) => (i <= hit ? Math.round((i * blow) / Math.max(1, hit)) : blow + Math.round(((i - hit) * (last - blow)) / (count - 1 - hit))));
}

for (const { dex, table, tailEnd } of [{ dex: '0025', table: SITE }, { dex: '0025-f', table: ADVENTURE, tailEnd: 'blunt' }, { dex: '0025-0007', table: ADVENTURE, tailEnd: 'black' }]) {
  const { species, ...sprite } = pmdSprite(dex, table), poses = posesOf(tailEnd);
  const built = Object.entries(POSES).map(([name, spec]) => {
    const pmd = spec.pmd && { anim: spec.pmd, frames: beside(species.anims[spec.pmd], spec.ticks.length, spec.hit) };
    return buildPose(name, { ...spec, pmd }, { poses, ...sprite });
  });
  writeLooks([{ dex: `${dex}s`, built, species }, { dex: `${dex}s`, shiny: true, built, colours: SHINY, species }], table);
  if (!tailEnd) console.log(built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
}
