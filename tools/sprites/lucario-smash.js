// Builds the poses Lucario has for its basic attacks and for acting out its moves (engine patch 97-lucario-moves) from XxAlexsmashxX's
// sheet "Lucario SSF2" (deviantart.com/xxalexsmashxx; kept in docs/smash). It keeps its PMD sheets for everything else; the engine adds
// these poses to them as it loads them (engine patch 25-sheet-art). The sheet draws the body only, no effects. Alternate Lucario, the
// same sprite in other colours, has them too; Mega Lucario has another body, and none of the poses. How to do the same for another
// Pokémon: docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/0448s/<Pose>.png and its markers in public/baked2/0448s.json; the same in public/baked2/shiny, and 0448-0003s
//   the poses' tables: public/assets/sprites/anims.json; for 0448-0003s public/adventure/anims.json
//
// How the poses are laid out and baked: smash-poses.js. The sheet draws Lucario 50 px tall, PMD 28: every pose is cut down by one SCALE,
// so that it neither swells nor shrinks as it goes from one to the other (tests/sprites/smash-poses.test.js), and takes PMD's colours.
// The head marker is at its mouth, the right hand's at its front-most hand. Where it gathers a ball between its paws the hands' markers
// are at them, and where it fires from its paws the head's is there too: its beams start at that.
//
// Run from the repository root: node tools/sprites/lucario-smash.js   (it writes all of the above again each time)
const { bakedSprite, beside, buildPose, cutPose, drawSmall, pmdSprite, smashSheet, trunk, writeLooks } = require('./smash-poses');

const SCALE = 0.56, SITE = 'public/assets/sprites/anims.json'; // prettier-ignore
/** How much a pixel of a line within the body counts as the frame is made smaller. */
const LINE_WEIGHT = 0.5;

// The sheet's colours to PMD Lucario's
const BLACK = '0,0,0', WHITE = '255,255,255', PALE = '215,223,223', DULL = '175,183,191', BLUE = '31,167,231', DEEP = '0,103,183', GREY = '127,143,151', DARK = '71,103,111', CREAM = '255,215,135', TAN = '199,143,79', RED = '215,63,0'; // prettier-ignore
const COLOURS = {
  '0,0,0': BLACK, '1,0,1': BLACK, '8,8,8': BLACK, '16,33,51': BLACK, '16,32,51': BLACK, '43,38,26': BLACK, '24,18,11': BLACK, '26,26,26': BLACK, '0,0,25': BLACK, '20,8,4': BLACK,
  '45,137,200': BLUE, '30,91,150': DEEP, '19,60,97': DEEP,
  '73,62,66': GREY, '50,39,39': DARK, '25,19,21': DARK, '23,23,28': DARK, '109,63,91': GREY, '103,90,92': GREY,
  '225,207,167': CREAM, '246,239,235': CREAM, '248,240,209': CREAM, '156,140,103': TAN, '80,71,48': TAN,
  '255,255,255': WHITE, '247,248,249': WHITE, '248,248,248': WHITE, '221,228,234': WHITE, '205,205,205': PALE, '185,185,185': PALE, '145,148,153': PALE, '149,149,149': PALE, '125,131,155': DULL, '109,122,123': DULL, '96,120,128': DULL, '82,86,98': DULL,
  '244,242,244': WHITE, '234,251,255': WHITE, '224,248,248': WHITE, '217,255,255': WHITE, '219,255,255': WHITE, '184,224,248': WHITE, '161,198,206': PALE,
  '222,66,66': RED, '255,110,110': RED, '128,37,32': RED, '105,18,18': RED, '53,9,9': BLACK,
}; // prettier-ignore
const IRIS = '222,66,66', EYE_WHITES = new Set(['244,242,244', '234,251,255', '224,248,248', '217,255,255', '219,255,255', '184,224,248', '161,198,206']); // prettier-ignore
/** What PMD's colours are in its shiny sheets, and in Alternate Lucario's (which are the same drawings). */
const SHINY = { [DARK]: '57,86,93', [DEEP]: '169,158,62', [BLUE]: '213,221,99', [GREY]: '91,128,145', [TAN]: '62,114,138', [CREAM]: '112,180,196', [DULL]: '98,144,165', '127,207,255': '241,249,132', '255,247,175': '152,209,222', '255,135,223': '227,139,161' }; // prettier-ignore
const ALTERNATE = { [DARK]: '71,86,90', [DEEP]: '85,127,152', [BLUE]: '93,162,193', [GREY]: '124,131,134', [TAN]: '169,137,101', [CREAM]: '241,209,144', [RED]: '203,84,35', '255,247,175': '255,240,175', '255,135,223': '255,135,177' }; // prettier-ignore

// The poses, [x, y, w, h] on the sheet, under the sheet's own headings. `base`: the y of the ground under a row, or null: each frame's
// own lowest pixel.
const row = (base, boxes, more) => boxes.map(([x, y, w, h]) => ({ base: base ?? y + h, box: [x, y, w, h], ...more })); // prettier-ignore
const pick = (frames, order) => order.map((i) => frames[i]);
const off = (up, frames) => frames.map((frame) => ({ ...frame, base: frame.box[1] + frame.box[3] + up }));
const left = (frames) => frames.map((frame) => ({ ...frame, left: true }));
/** Frames with a ball between its paws, or fired from there: where they are, in the frame's own pixels: [x, y] of one, of the other; `fires`: its beams start between them. */
const paws = (frames, places, fires) => frames.map((frame, i) => ({ ...frame, paws: places[i] || places.at(-1), fires }));

const RUN = row(230, [[20, 202, 53, 31], [76, 202, 53, 31], [132, 201, 52, 32], [187, 200, 52, 33], [242, 202, 50, 31], [295, 203, 50, 30], [348, 201, 52, 32], [403, 201, 52, 32]]); // "Run"
const JUMP = row(null, [[19, 273, 42, 42], [64, 259, 44, 56], [115, 258, 35, 56], [153, 260, 33, 53], [189, 257, 36, 54], [228, 256, 39, 57], [272, 257, 48, 57], [323, 258, 46, 56], [374, 258, 46, 56], [426, 268, 44, 48]]); // "Jump"
const SOMERSAULT = row(null, [[585, 265, 47, 48], [635, 264, 44, 48], [684, 256, 29, 55], [718, 262, 41, 40], [765, 263, 34, 31], [803, 257, 37, 40], [846, 256, 31, 46], [880, 259, 46, 53]]); // beside it
const ATTACKS = row(411, [[18, 363, 38, 48], [59, 362, 43, 49], [107, 358, 41, 53], [152, 363, 58, 48], [213, 363, 40, 48], [256, 364, 39, 47], [299, 362, 39, 49], [342, 362, 40, 49], [385, 361, 43, 50], [432, 371, 38, 40], [473, 371, 46, 40], [522, 367, 66, 44], [591, 370, 56, 41], [650, 368, 48, 43], [701, 363, 47, 48], [751, 361, 44, 50], [799, 370, 46, 41], [850, 367, 41, 44], [895, 360, 37, 51], [935, 354, 56, 57], [994, 341, 40, 70], [1037, 346, 40, 65], [1080, 355, 48, 56], [1130, 355, 40, 56], [1173, 357, 45, 54], [1221, 357, 44, 54]]); // "Attacks"
const WHIRL = row(null, [[20, 443, 38, 52], [61, 442, 38, 53], [102, 441, 46, 54], [151, 441, 43, 54], [197, 443, 30, 52], [230, 442, 28, 54], [261, 440, 36, 56], [301, 443, 32, 53], [337, 446, 26, 48], [367, 444, 28, 52]]); // their "(Aerial)"
const SMASH_BOXES = row(578, [[21, 525, 46, 54], [70, 527, 49, 52], [122, 532, 46, 47], [171, 536, 45, 43], [220, 537, 67, 42], [290, 539, 54, 40], [347, 539, 53, 40], [404, 535, 49, 44], [457, 529, 50, 50]]); // "Left/Right Smash"
const SMASH = [...pick(SMASH_BOXES, [0, 1, 2]), ...paws(pick(SMASH_BOXES, [3, 4, 5, 6, 7, 8]), [[[36, 20], [36, 24]], [[60, 11], [62, 14]], [[48, 11], [50, 15]], [[47, 15], [49, 18]], [[43, 15], [45, 19]], [[45, 14], [47, 18]]], true)]; // (from the thrust on: at both its palms)
const TURN = row(658, [[23, 610, 31, 48], [57, 625, 36, 33], [96, 630, 42, 29], [142, 621, 55, 37], [201, 625, 56, 33], [262, 621, 50, 37], [316, 620, 51, 38], [372, 617, 47, 41], [423, 608, 47, 50]]); // "(Tilt)"
const FLIP = row(659, [[541, 619, 31, 37], [575, 620, 40, 31], [617, 616, 56, 35], [676, 618, 59, 34], [739, 629, 58, 26], [800, 632, 35, 28], [838, 630, 45, 29], [887, 621, 46, 38], [936, 610, 38, 49]]); // beside it
const CRESCENT = row(null, [[20, 693, 37, 42], [62, 691, 51, 42], [117, 691, 53, 39], [173, 687, 36, 53], [213, 687, 37, 53], [253, 685, 41, 55], [297, 686, 34, 54], [334, 687, 29, 53], [367, 688, 39, 52], [409, 687, 45, 52]]); // its "(Aerial)"
const SWIPE = row(null, [[19, 754, 33, 51], [55, 751, 37, 54], [95, 750, 31, 55], [129, 750, 45, 55], [177, 752, 32, 48], [212, 754, 47, 49], [262, 752, 46, 50], [311, 756, 35, 45], [350, 756, 36, 48], [389, 757, 42, 44], [433, 758, 44, 44], [481, 761, 39, 37]]); // under it
const RISING = row(903, [[20, 851, 46, 53], [70, 863, 38, 41], [112, 867, 25, 37], [142, 853, 34, 51], [181, 831, 29, 73], [215, 847, 33, 57], [253, 848, 42, 56], [298, 849, 44, 55], [346, 851, 44, 53]]); // "Up + A"
const OVER = row(992, [[22, 949, 31, 43], [57, 947, 38, 45], [98, 944, 47, 48], [148, 932, 34, 60], [185, 951, 46, 40], [235, 946, 47, 46], [286, 942, 32, 50], [323, 949, 33, 43], [359, 942, 40, 50]]); // "(Up Tilt)"
const HANDSTAND = row(null, [[21, 1029, 33, 49], [60, 1029, 39, 43], [103, 1015, 37, 58], [145, 1017, 49, 55], [197, 1019, 47, 51], [247, 1034, 46, 28], [297, 1026, 38, 40], [338, 1026, 39, 45]]); // its "(Aerial)"
const SPLIT = row(1163, [[21, 1109, 36, 54], [61, 1105, 27, 58], [93, 1106, 27, 57], [126, 1114, 31, 49], [162, 1137, 63, 26], [229, 1135, 50, 28], [284, 1129, 50, 34], [340, 1117, 45, 46], [390, 1111, 44, 52]]); // "Down + A"
const SLIDE = row(1235, [[18, 1196, 46, 39], [67, 1195, 37, 40], [107, 1193, 56, 42], [166, 1193, 50, 42], [219, 1196, 42, 39], [264, 1203, 40, 32]]); // "(Down Tilt)"
const STOMPS = row(null, [[17, 1266, 40, 41], [60, 1264, 38, 42], [101, 1262, 32, 36], [136, 1263, 27, 44], [168, 1262, 24, 41], [197, 1259, 28, 42], [228, 1257, 34, 49], [265, 1259, 42, 53]]); // its "(Aerial)"
const HOLDS = paws(row(1386, [[69, 1337, 41, 49], [115, 1339, 37, 47], [200, 1339, 38, 47], [285, 1340, 39, 46], [374, 1340, 40, 46], [466, 1340, 40, 46], [556, 1341, 42, 45], [651, 1340, 44, 46], [747, 1340, 43, 46]]), [[[4, 18], [10, 30]]], true); // "B"
const THROW = row(1386, [[796, 1342, 42, 44], [842, 1348, 44, 38], [891, 1346, 49, 40], [944, 1349, 48, 37], [995, 1346, 45, 40], [1044, 1343, 43, 43], [1091, 1335, 41, 51], [1136, 1332, 42, 54]]); // after it
const PALM = row(1457, [[15, 1407, 44, 50], [62, 1412, 45, 45], [110, 1419, 47, 38], [160, 1421, 44, 36], [207, 1420, 46, 37], [257, 1413, 34, 44], [294, 1412, 50, 45], [347, 1420, 58, 37], [408, 1420, 49, 37], [460, 1417, 47, 40], [511, 1410, 45, 47]]); // "B + Left/Right"
const SEIZE = row(1456, [[590, 1417, 54, 39], [648, 1416, 48, 40], [699, 1414, 42, 42], [744, 1414, 53, 42], [800, 1420, 58, 36], [861, 1419, 51, 37], [915, 1419, 45, 37], [963, 1413, 45, 43], [1012, 1407, 39, 49]]); // after it
const GATHER = row(1533, [[19, 1482, 41, 51], [63, 1483, 38, 50], [105, 1489, 40, 44]]); // "B + Up"
const TWIRL = row(null, [[149, 1480, 30, 53], [183, 1479, 29, 53], [215, 1479, 26, 53], [245, 1480, 30, 52], [279, 1480, 26, 53], [310, 1479, 29, 53], [343, 1480, 26, 53], [373, 1480, 30, 52]]);
const TUCK = row(null, [[406, 1487, 44, 43], [454, 1487, 35, 32], [492, 1489, 38, 39], [533, 1488, 31, 48], [567, 1484, 43, 37]]);
const LAND = row(1533, [[711, 1496, 45, 37], [760, 1490, 45, 43], [808, 1504, 57, 29], [868, 1512, 54, 21], [926, 1512, 46, 21], [1026, 1510, 48, 23], [1077, 1503, 50, 30], [1130, 1495, 49, 38], [1183, 1482, 51, 51]]);
const SKID = row(1532, [[1428, 1491, 53, 40], [1484, 1497, 47, 35], [1534, 1500, 47, 32], [1585, 1494, 49, 38], [1638, 1484, 40, 48]]); // its "side"
const BECKON = row(1606, [[23, 1553, 32, 53], [59, 1551, 33, 55], [96, 1551, 38, 55], [137, 1551, 38, 55]]); // "B + Down"
const RETURN = row(1606, [[179, 1553, 44, 53], [227, 1562, 47, 44], [278, 1563, 42, 43], [324, 1560, 50, 46], [378, 1557, 52, 49], [434, 1556, 50, 51]]);
const HURT = row(1687, [[21, 1649, 40, 38], [68, 1649, 42, 38], [117, 1651, 38, 36], [159, 1650, 44, 38]]); // "Damage"
const KIP_UP = row(1688, [[209, 1668, 54, 21], [269, 1660, 40, 29], [312, 1655, 40, 30], [355, 1654, 39, 32], [397, 1657, 44, 29], [445, 1654, 54, 30], [504, 1647, 60, 32], [567, 1647, 48, 37], [616, 1650, 41, 34], [661, 1637, 37, 47]]);
const LEAN = row(1773, [[17, 1728, 37, 45], [57, 1730, 31, 43], [92, 1731, 44, 42], [139, 1729, 43, 44], [185, 1725, 34, 48], [223, 1725, 32, 48], [260, 1726, 38, 47], [302, 1723, 45, 50]]); // "(Rolling)"
const GUARD = row(1773, [[396, 1722, 47, 51], [447, 1725, 44, 48]]); // "(Guarding)"
const BRACE = row(1774, [[537, 1724, 36, 50], [578, 1731, 38, 43], [620, 1734, 39, 40], [664, 1735, 40, 39], [708, 1731, 38, 43], [753, 1724, 30, 50]]); // beside it
const TWIST = row(null, [[533, 1794, 41, 51], [578, 1791, 35, 54], [619, 1791, 35, 53], [657, 1793, 33, 52], [694, 1793, 28, 51], [725, 1794, 28, 46], [757, 1794, 32, 48], [793, 1790, 43, 55]]); // under it
const CLIMB = row(null, [[962, 1747, 22, 66], [1050, 1756, 27, 56], [1081, 1755, 27, 54], [1112, 1753, 43, 52], [1158, 1744, 39, 45], [1203, 1738, 41, 38], [1248, 1726, 39, 48], [1292, 1722, 43, 51]]);
const ROLL = row(null, [[1412, 1742, 42, 33], [1457, 1748, 32, 27], [1492, 1742, 27, 32], [1521, 1747, 32, 27], [1556, 1742, 27, 32], [1587, 1731, 40, 43]]);
const CREEP = row(1859, [[1403, 1831, 44, 30], [1454, 1823, 56, 35], [1516, 1826, 59, 32], [1578, 1817, 53, 41], [1634, 1807, 40, 51]]); // under it
const WAVE = row(1930, [[21, 1879, 27, 50], [53, 1877, 31, 52], [87, 1876, 39, 52], [129, 1877, 42, 51], [173, 1881, 42, 47], [219, 1880, 33, 49], [257, 1877, 28, 51], [289, 1878, 29, 50], [323, 1878, 28, 50], [357, 1880, 26, 49]]);
const GLIDE = row(null, [[434, 1882, 28, 46], [473, 1881, 38, 46], [517, 1881, 41, 46], [562, 1882, 42, 45], [608, 1882, 42, 45], [654, 1879, 42, 47], [701, 1878, 40, 49], [747, 1876, 41, 51], [795, 1875, 38, 52], [842, 1876, 35, 51], [889, 1879, 34, 48], [938, 1881, 31, 46]]);
const REACH = row(2017, [[20, 1966, 42, 51], [74, 1966, 41, 51], [127, 1969, 41, 48], [180, 1972, 48, 45], [235, 1970, 37, 47], [287, 1968, 37, 49]]); // "Grab"
const HOLD = row(2065, [[19, 2025, 52, 40], [82, 2021, 50, 44], [138, 2022, 52, 43], [191, 2023, 54, 42]]);
const OPEN = row(1092, [[1930, 1060, 55, 32], [1990, 1050, 35, 42], [2032, 1042, 57, 50], [2093, 1044, 40, 48], [2138, 1044, 42, 48], [2184, 1039, 41, 53]]); // on the right, from the top (and in the third row of "Grab")
const HURL = row(2180, [[19, 2136, 51, 44], [76, 2133, 49, 46], [128, 2131, 37, 48], [171, 2135, 34, 44], [210, 2153, 50, 26], [264, 2152, 37, 28], [307, 2136, 39, 43], [354, 2138, 32, 41], [394, 2131, 40, 48]]); // the fourth row of "Grab"
const UPPER = row(1155, [[1799, 1116, 53, 39], [1858, 1126, 49, 29], [1915, 1125, 46, 30], [1968, 1118, 46, 37], [2020, 1107, 47, 48], [2075, 1111, 56, 44], [2137, 1109, 44, 46], [2191, 1106, 34, 49]]); // on the right (and in the fifth)
const SLAM = row(2319, [[19, 2281, 51, 38], [75, 2279, 46, 40], [125, 2266, 41, 52], [172, 2248, 39, 69], [216, 2263, 43, 54], [262, 2281, 49, 39], [316, 2279, 42, 40], [365, 2279, 40, 40], [410, 2269, 39, 50]]); // the sixth
const WHEEL = row(1216, [[1728, 1187, 55, 30], [1788, 1184, 40, 32], [1839, 1191, 30, 25], [1874, 1179, 58, 37], [1936, 1179, 32, 37], [1973, 1178, 55, 38], [2032, 1174, 41, 42], [2077, 1172, 26, 44], [2107, 1172, 29, 44], [2140, 1171, 34, 45], [2179, 1168, 47, 48]]); // on the right
const INTRO = row(null, [[24, 2354, 23, 56], [53, 2356, 25, 53], [84, 2356, 31, 52], [119, 2356, 33, 50], [194, 2358, 37, 53], [234, 2361, 41, 50]]); // "Intro"
const KATA = row(2487, [[19, 2437, 51, 49], [74, 2439, 52, 47], [130, 2440, 48, 46], [182, 2443, 43, 43], [229, 2444, 41, 42], [274, 2444, 41, 42], [319, 2445, 42, 41], [365, 2444, 45, 42], [413, 2441, 46, 45], [463, 2435, 38, 51], [506, 2432, 28, 54], [539, 2431, 36, 55], [578, 2431, 39, 55], [621, 2433, 45, 53], [670, 2435, 45, 51], [719, 2436, 48, 50]]); // "Taunt"
const HOWL = row(2552, [[18, 2505, 47, 47], [69, 2513, 44, 39], [118, 2503, 39, 49], [161, 2501, 34, 51], [200, 2500, 34, 49], [239, 2497, 36, 55], [279, 2507, 39, 45], [324, 2502, 45, 50]]); // under it
const SENSE = row(2620, [[17, 2568, 49, 52], [70, 2568, 49, 52], [122, 2568, 49, 52], [175, 2569, 50, 51], [228, 2570, 50, 50], [281, 2571, 50, 49], [334, 2571, 48, 49], [387, 2571, 48, 49], [439, 2571, 51, 49], [493, 2571, 51, 49], [547, 2571, 50, 49], [600, 2569, 48, 51]]);
const WIN = row(2707, [[22, 2653, 24, 53], [54, 2652, 28, 55], [90, 2654, 30, 53], [125, 2656, 36, 51], [166, 2659, 35, 48], [206, 2660, 41, 47], [251, 2659, 49, 48], [304, 2660, 44, 47], [352, 2662, 34, 45], [389, 2663, 27, 44], [421, 2663, 32, 44], [457, 2661, 34, 46], [495, 2662, 33, 45], [532, 2665, 33, 42], [571, 2664, 21, 43], [600, 2653, 25, 51], [629, 2651, 29, 53], [663, 2648, 26, 56], [696, 2647, 25, 57]]); // "Win"
const FOLDED = row(2706, [[818, 2652, 32, 54]]); // "Lose"
const RAISED = row(2796, [[17, 2747, 37, 49], [58, 2754, 36, 42], [97, 2760, 36, 36], [136, 2763, 36, 34], [176, 2761, 36, 35], [216, 2758, 37, 38], [258, 2752, 34, 44], [295, 2747, 35, 48]]); // "Final Smash"
const FLOAT = row(null, [[338, 2749, 41, 44], [382, 2747, 41, 46], [427, 2744, 41, 49], [472, 2743, 39, 52], [515, 2741, 36, 54], [556, 2742, 30, 51], [590, 2744, 31, 52], [626, 2742, 38, 54]]);
const OVERHEAD = row(null, [[668, 2744, 32, 52], [704, 2742, 31, 54], [739, 2744, 34, 52], [777, 2742, 34, 54], [816, 2744, 46, 51]]);
const DOWNWARD = row(null, [[865, 2747, 47, 42], [916, 2747, 46, 37], [965, 2748, 46, 37], [1014, 2750, 44, 37], [1061, 2750, 44, 38], [1108, 2747, 42, 43], [1155, 2747, 36, 45]]);

// Each pose sheet the engine gets (buildPose in smash-poses.js); `pmd`: the PMD sprite's anim its rows not drawn on the sheet show, its
// blow on the pose's; without it they show the pose from the side. The basic attacks' hits are in patch 97.
const POSES = {
  // basic attacks and quick moves
  PalmDrop: { side: pick(ATTACKS, [0, 1, 2, 3, 3, 6]), ticks: [3, 3, 3, 5, 3, 4], hit: 3, pmd: 'Strike' },
  BackPalm: { side: pick(ATTACKS, [4, 5, 6, 7, 8, 14]), ticks: [3, 3, 3, 3, 6, 4], hit: 4, pmd: 'Strike' },
  LongPalm: { side: pick(ATTACKS, [9, 10, 11, 12, 13, 14]), ticks: [4, 3, 6, 3, 4, 4], hit: 2, pmd: 'Attack' },
  TwoKicks: { side: pick(ATTACKS, [16, 17, 18, 19, 20, 21, 22, 23, 24]), ticks: [3, 3, 3, 5, 6, 3, 3, 3, 3], hit: 3, pmd: 'Strike' },
  WhirlPalms: { side: off(5, WHIRL), ticks: [3, 3, 4, 3, 3, 3, 4, 3, 3, 3], hit: 2, pmd: 'Rotate' },
  TwinPalms: { side: SMASH, ticks: [4, 4, 4, 3, 7, 4, 3, 3, 3], hit: 4, pmd: 'Attack' },
  LowTurn: { side: TURN, ticks: [3, 3, 3, 4, 5, 3, 3, 3, 3], hit: 3, pmd: 'Swing' },
  FlipKick: { side: FLIP, ticks: [3, 3, 4, 5, 3, 4, 3, 3, 3], hit: 2, pmd: 'Hop' },
  CrescentKick: { side: off(5, CRESCENT), ticks: [3, 3, 4, 4, 4, 3, 3, 3, 3, 3], hit: 3, pmd: 'Swing' },
  BackSwipe: { side: off(5, [SWIPE[0], ...left(pick(SWIPE, [1, 2, 3, 4, 5, 6, 7])), ...pick(SWIPE, [8, 9, 10])]), ticks: [2, 2, 3, 3, 2, 5, 4, 3, 3, 3, 3], hit: 5, pmd: 'Swing' },
  RisingPalm: { side: RISING, ticks: [3, 3, 4, 3, 7, 3, 3, 3, 3], hit: 4, pmd: 'RearUp' },
  OverKick: { side: OVER, ticks: [3, 3, 3, 6, 4, 3, 3, 3, 3], hit: 3, pmd: 'RearUp' },
  HandstandKick: { side: off(4, HANDSTAND), ticks: [3, 3, 5, 5, 3, 3, 3, 3], hit: 2, pmd: 'Hop' },
  SplitPalms: { side: SPLIT, ticks: [3, 4, 4, 3, 7, 3, 3, 3, 3], hit: 4, pmd: 'Swing' },
  SlideKick: { side: SLIDE, ticks: [3, 3, 6, 4, 4, 4], hit: 2, pmd: 'Attack' },
  HeelStomps: { side: off(8, STOMPS), ticks: [3, 4, 3, 4, 3, 3, 3, 3], hit: 1, pmd: 'Hop' },
  HeelWheel: { side: pick(WHEEL, [0, 1, 2, 3, 4, 5, 6, 7, 9]), ticks: [2, 3, 3, 5, 3, 6, 3, 3, 3], hit: 5, pmd: 'Rotate' },
  SpinUpper: { side: UPPER, ticks: [3, 3, 3, 3, 7, 4, 3, 3], hit: 4, pmd: 'RearUp' },
  OpenPalm: { side: OPEN, ticks: [4, 3, 7, 4, 3, 3], hit: 2, pmd: 'Strike' },
  CreepPalm: { side: CREEP, ticks: [3, 3, 6, 4, 4], hit: 2, pmd: 'Attack' },
  LowRun: { side: off(2, RUN), ticks: [2, 2, 2, 2, 2, 2, 2, 2], pmd: 'Walk' },
  LeanAway: { side: LEAN, ticks: [2, 2, 3, 3, 2, 2, 2, 2], pmd: 'Hop' },
  TumbleRoll: { side: ROLL, ticks: [2, 2, 2, 2, 2, 2] },
  // for acting out its moves
  AuraHold: { side: HOLDS, ticks: [6, 6, 6, 6, 6, 6, 6, 6, 6], hit: 0, pmd: 'Charge' },
  AuraThrow: { side: THROW, ticks: [3, 3, 6, 6, 5, 4, 4, 4], hit: 2, pmd: 'Strike' },
  ForcePalm: { side: PALM, ticks: [3, 3, 3, 4, 4, 3, 3, 8, 5, 4, 4], hit: 7, pmd: 'Attack' },
  SeizePalm: { side: SEIZE, ticks: [3, 4, 4, 3, 8, 4, 4, 4, 4], hit: 4, pmd: 'Strike' },
  GatherIn: { side: GATHER, ticks: [6, 6, 6], pmd: 'Charge' },
  TwirlUp: { side: TWIRL, ticks: [3, 3, 3, 3, 3, 3, 3, 3], pmd: 'Rotate' },
  TuckedTurn: { side: off(8, TUCK), ticks: [3, 3, 3, 3, 3], pmd: 'Tumble' },
  Somersault: { side: off(6, SOMERSAULT), ticks: [3, 3, 3, 3, 3, 3, 3, 3], pmd: 'Tumble' },
  LeapHigh: { side: [JUMP[0], JUMP[1], ...off(6, pick(JUMP, [2, 3, 4, 5, 6, 7])), JUMP[9]], ticks: [3, 3, 3, 3, 3, 3, 3, 3, 3], hit: 1, pmd: 'Hop' },
  LandLow: { side: LAND, ticks: [3, 3, 3, 3, 4, 4, 4, 4, 4], pmd: 'HitGround' },
  SkidStop: { side: SKID, ticks: [3, 3, 4, 4, 4], pmd: 'Charge' },
  Beckon: { side: BECKON, ticks: [6, 6, 6, 6], pmd: 'Charge' },
  ReturnPalm: { side: RETURN, ticks: [3, 4, 4, 7, 5, 4], hit: 3, pmd: 'Strike' },
  Winces: { side: HURT, ticks: [5, 5, 5, 5], pmd: 'Hurt' },
  KipUp: { side: KIP_UP, ticks: [10, 3, 3, 3, 3, 3, 3, 3, 3, 4], pmd: 'Wake' },
  GuardUp: { side: GUARD, ticks: [4, 8], pmd: 'Charge' },
  BraceLow: { side: BRACE, ticks: [4, 4, 5, 5, 4, 4], pmd: 'Charge' },
  TwistAway: { side: off(6, TWIST), ticks: [2, 2, 2, 2, 2, 2, 2, 2], pmd: 'Rotate' },
  ClimbUp: { side: CLIMB, ticks: [4, 4, 4, 4, 4, 4, 4, 4], pmd: 'Hop' },
  WaveArm: { side: WAVE, ticks: [5, 5, 5, 5, 5, 5, 5, 5, 5, 5], pmd: 'Pose' },
  GlideOn: { side: off(8, GLIDE), ticks: [4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4], pmd: 'Hop' },
  ReachOut: { side: REACH, ticks: [4, 4, 4, 7, 5, 4], hit: 3, pmd: 'Attack' },
  HoldFast: { side: HOLD, ticks: [5, 5, 5, 5], pmd: 'Attack' },
  HurlOver: { side: HURL, ticks: [4, 4, 4, 4, 6, 4, 4, 4, 4], hit: 4, pmd: 'Swing' },
  SlamDown: { side: SLAM, ticks: [4, 4, 4, 6, 3, 8, 4, 4, 4], hit: 5, pmd: 'Strike' },
  ArmsCrossed: { side: INTRO, ticks: [10, 6, 6, 5, 5, 5], pmd: 'Pose' },
  Kata: { side: KATA, ticks: [4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 5, 5, 4, 4, 4], pmd: 'Charge' },
  HeadThrown: { side: HOWL, ticks: [4, 5, 4, 5, 6, 8, 4, 4], hit: 5, pmd: 'LookUp' },
  AuraSense: { side: SENSE, ticks: [5, 5, 5, 5, 6, 6, 6, 6, 6, 6, 5, 5], pmd: 'Attack' },
  SensorsUp: { side: RAISED, ticks: [4, 4, 5, 5, 5, 5, 4, 4], pmd: 'Charge' },
  RiseUp: { side: off(8, FLOAT), ticks: [4, 4, 4, 4, 4, 4, 4, 4], pmd: 'RearUp' },
  OrbOverhead: { side: off(6, OVERHEAD), ticks: [6, 6, 6, 6, 6], pmd: 'RearUp' },
  PalmsDown: { side: off(6, DOWNWARD), ticks: [4, 4, 4, 4, 4, 4, 4], hit: 1, pmd: 'Hop' },
  FoldsArms: { side: left(FOLDED), ticks: [10], pmd: 'Pose' },
  Win: { side: [...left(pick(WIN, [0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 12, 13])), ...left(pick(WIN, [14, 15, 16, 17, 18]))], ticks: [8, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 8, 5, 5, 6, 60] },
}; // prettier-ignore

const numbers = (colour) => colour.split(',').map(Number);
const img = smashSheet('lucario_ssf2_sprite_sheet_credits_desc_by_xxalexsmashxx_dll68qn.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // prettier-ignore

/** The pixels of a frame as 'r,g,b' of the sheet: those that hang together with its largest drawing. */
function cutOut([x0, y0, w, h]) {
  const px = Array.from({ length: w * h }, (_, i) => at(x0 + (i % w), y0 + Math.floor(i / w))).map((colour) => (COLOURS[colour] ? colour : null)); // prettier-ignore
  const rest = new Set(px.keys().filter((i) => px[i]));
  let largest = [];
  for (const start of rest) {
    const part = [start];
    rest.delete(start);
    for (const i of part)
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((i % w) + dx >= 0 && (i % w) + dx < w && rest.delete(i + dy * w + dx)) part.push(i + dy * w + dx); // prettier-ignore
    if (part.length > largest.length) largest = part;
  }
  const own = new Set(largest);
  return px.map((colour, i) => (own.has(i) ? colour : null));
}

/** A frame PMD's size and in its colours, as a picture of its own with 1 px round it (drawSmall), its eyes as PMD's; where they and its paws are there. */
function drawing({ box, paws: held }) {
  const [, , w, h] = box, px = cutOut(box), get = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? px[y * w + x] : null);
  const isEdge = (x, y) => COLOURS[get(x, y)] === BLACK && AROUND.some(([dx, dy]) => !get(x + dx, y + dy));
  const colourAt = (x, y) => (!get(x, y) || isEdge(x, y) ? null : COLOURS[get(x, y)]);
  const small = drawSmall({ w, h, scale: SCALE, colourAt, isEdge, lineWeight: LINE_WEIGHT }), toSmall = (v) => Math.floor((v + 0.5) * SCALE) + 1;
  const put = (x, y, colour) => small.data.set([...numbers(colour), 255], (y * small.width + x) * 4);
  const irises = [...px.keys()].filter((i) => px[i] === IRIS && px[i - w] !== IRIS && px[i - 1] !== IRIS).map((i) => [i % w, Math.floor(i / w)]);
  const eyes = irises.map(([x, y]) => ({ at: [toSmall(x), toSmall(y)], white: [-1, 1].find((d) => EYE_WHITES.has(get(x + d, y)) || EYE_WHITES.has(get(x + 2 * d, y))) })).filter(({ white }) => white); // prettier-ignore
  for (const { at: [x, y], white } of eyes) put(x, y, RED), put(x + white, y, WHITE); // prettier-ignore
  return { small, eyes, paws: held?.map((p) => p.map(toSmall)) };
}

/** The head's pixels, whose middle is its mouth: before and under its eye; between its paws, where it fires from there; its face hidden, over its trunk. */
function head(px, w, h, { eyes, mouth, left: isLeft }) {
  if (mouth) return [mouth];
  if (eyes.length) return eyes.map(({ at: [x, y] }) => [x + (isLeft ? -2 : 2), y + 2]);
  const { x, y } = trunk({ w, h, body: Array.from({ length: w * h }, (_, i) => px[i * 4 + 3]) });
  return [[x + (isLeft ? -3 : 3), y - 6]];
}

/** The poses of a row of the sheet, PMD's size. */
const BODY = new Set(Object.values(COLOURS));
const posesOf = (frames) =>
  frames.map((frame) => {
    const { small, eyes, paws: held } = drawing(frame), place = ([x, y]) => ({ x, y });
    const mouth = frame.fires && held[0].map((v, i) => (v + held[1][i]) / 2);
    const pose = cutPose({ img: small, toColour: (colour) => colour, isBody: (colour) => BODY.has(colour), head }, [0, 0, small.width, small.height], { base: Math.round((frame.base - frame.box[1]) * SCALE) + 2, eyes, mouth, left: frame.left }); // prettier-ignore
    if (held) pose.marks = { rh: place(held[0]), lh: place(held[1]) };
    return { ...pose, centroid: trunk(pose) };
  });

/** `read`, which reads each of its PMD sheets once only: many poses share one. */
const once = (read, kept = new Map()) => (anim) => kept.get(anim) || kept.set(anim, read(anim)).get(anim);
const { species, table, pmdSheet, pmdMarkers } = bakedSprite('0448', SITE);
const look = { poses: posesOf, table, pmdSheet: once(pmdSheet), pmdMarkers: once(pmdMarkers) };
const built = Object.entries(POSES).map(([name, spec]) => {
  const pmd = spec.pmd && { anim: spec.pmd, frames: beside(species.anims[spec.pmd], spec.ticks.length, spec.hit) };
  return buildPose(name, { ...spec, pmd }, look);
});
const shades = (colours) => new Map(Object.entries(colours).map(([colour, to]) => [colour, numbers(to)]));
writeLooks([{ dex: '0448s', built, species }, { dex: '0448s', shiny: true, built, colours: shades(SHINY), species }], SITE); // prettier-ignore
writeLooks([{ dex: '0448-0003s', built, colours: shades(ALTERNATE), species: pmdSprite('0448-0003').species }]);
console.log(built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
