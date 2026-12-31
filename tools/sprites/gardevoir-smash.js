// Builds the poses Gardevoir has for its basic attacks and its own looks of moves (engine patch 89-gardevoir-moves) from five
// Smash-style sheets kept in docs/smash: XxAlexsmashxX's two (deviantart.com/xxalexsmashxx) and PurpleShadow738's three, "my versions", "WIP
// 2" and "WIP 3", drawn after them (deviantart.com/purpleshadow738). Gardevoir (0282) and Mega Gardevoir (0282m) keep their PMD sheets for everything
// else; the engine adds these poses to them as it loads them (engine patch 25-sheet-art). The Mega is drawn in its wide gown on
// XxAlexsmashxX's second sheet. How to do the same for another Pokémon: docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/<dex>/<Pose>.png and its markers in public/baked2/<dex>.json, <dex>: 0282s and 0282ms (Mega); the same in
//   public/baked2/shiny
//   the poses' tables: public/assets/sprites/anims.json
//
// How the poses are laid out and baked: smash-poses.js. The sheets draw Gardevoir nearly twice as large as PMD, in a green of its own: every
// pose is cut down by one SCALE (the Mega by its own), so that it neither swells nor shrinks as it goes from one to the other
// (tests/sprites/smash-poses.test.js), and takes PMD's colours. What its hands leave in the air stays in the poses; the arcs, the orbs, the
// leaves and the bolts are cut out by gardevoir-smash-fx.js. The head marker is at its mouth, the hand markers at the hand it casts with.
//
// Run from the repository root: node tools/sprites/gardevoir-smash.js   (it writes all of the above again each time)
const { bakedSprite, beside, buildPose, cutPose, drawSmall, smashSheet, smearOf, trunk, writeLooks } = require('./smash-poses');

const SCALE = 0.55, MEGA_SCALE = 0.6; // prettier-ignore
/** How much a pixel of a line within the body counts as the frame is made smaller. */
const LINE_WEIGHT = 0.5;
const TABLE = 'public/assets/sprites/anims.json';

// The sheet's colours to PMD Gardevoir's.
const BLACK = '0,0,0', WHITE = '255,255,255', PALE = '215,223,223', SHADE = '175,183,191', DARK = '127,143,151', LIGHT = '143,255,103', GREEN = '95,199,55', DEEP = '39,135,0', RED = '231,63,103', PINK = '255,143,175'; // prettier-ignore
const HIGHLIGHT = '181,247,149', LEAF = '141,231,141'; // (the first: only its hair has it)
const COLOURS = {
  '0,0,0': BLACK, '8,8,8': BLACK, '28,38,20': BLACK, '32,32,32': BLACK,
  '239,239,255': WHITE, '247,247,255': WHITE, '248,248,248': WHITE, '252,252,252': WHITE, '255,255,255': WHITE, '197,206,222': PALE, '182,182,182': PALE, '165,181,206': SHADE, '165,181,207': SHADE, '154,154,175': SHADE, '132,148,181': SHADE, '123,141,181': DARK,
  [HIGHLIGHT]: LIGHT, [LEAF]: GREEN, '115,189,115': GREEN, '131,183,149': GREEN, '49,123,67': DEEP, '49,123,74': DEEP,
  // (the later sheets': their lines are dark green)
  '5,66,58': BLACK, '6,84,73': BLACK, '57,58,81': BLACK, '242,242,249': WHITE, '205,205,230': PALE, '197,197,219': PALE, '177,179,224': PALE, '132,138,168': SHADE, '151,156,178': SHADE, '159,161,202': SHADE, '121,117,173': SHADE, '123,139,180': DARK,
  '188,255,155': LIGHT, '139,230,139': GREEN, '97,187,143': GREEN, '96,186,144': GREEN, '51,124,104': DEEP,
  '206,70,122': RED, '175,42,115': RED, '178,42,99': RED, '178,60,105': RED, '119,28,78': RED, '255,123,147': PINK, '255,173,180': PINK,
  '213,74,115': RED, '215,75,115': RED, '237,84,88': RED, '131,41,74': RED, '133,41,75': RED, '165,30,27': RED, '255,123,148': PINK, '255,123,149': PINK, '254,135,152': PINK,
}; // prettier-ignore
/** What is not PMD's: its eyes as its mind reaches out, violet or blue. */
const GAZE = { '102,0,102': '176,40,214', '153,0,153': '176,40,214', '0,255,255': '70,226,255', '0,198,231': '70,226,255', '90,255,255': '70,226,255', '223,255,255': '70,226,255' };
/** The colours that lie beside the red of an open eye. */
const EYE_WHITE = new Set(['248,248,248', '182,182,182', '252,252,252', '154,154,175', '159,161,202']);
const EYES = new Set(['213,74,115', '131,41,74', '215,75,115', '133,41,75', '237,84,88', '165,30,27', '175,42,115', '178,60,105']);
/** It gone but for its shape, as it teleports: not outlined. */
const SHAPE = { '234,235,224': '252,250,255' };
/** What its arms and its hair leave in the air, one shade off their own colours, so that it is not taken for its body. */
const BLUR = { '141,231,141': '143,255,104', '115,189,115': '95,199,56', '49,123,67': '39,135,1', '49,123,74': '39,135,1', [HIGHLIGHT]: '143,255,104', '139,230,139': '143,255,104', '188,255,155': '143,255,104', '97,187,143': '95,199,56', '51,124,104': '39,135,1', '205,205,230': '215,223,224', '239,239,255': '254,254,255' };
/** What PMD's colours are in its shiny sheets, plain and Mega. */
const greens = (light, green, deep) => ({ [LIGHT]: light, [GREEN]: green, [DEEP]: deep, '143,255,104': light, '95,199,56': green, '39,135,1': deep });
const SHINY = new Map(Object.entries({ ...greens([182, 222, 246], [126, 164, 202], [71, 98, 122]), [SHADE]: [181, 175, 187], [DARK]: [139, 135, 143], [RED]: [186, 108, 49], [PINK]: [255, 155, 79], [PALE]: [222, 222, 232] })); // prettier-ignore
const SHINY_MEGA = new Map(Object.entries({ ...greens([137, 228, 255], [80, 191, 237], [18, 132, 185]), [WHITE]: [80, 80, 80], [PALE]: [66, 66, 66], [SHADE]: [53, 53, 53], [DARK]: [37, 37, 37], [RED]: [222, 84, 23], [PINK]: [255, 143, 94] })); // prettier-ignore

// The poses, [x, y, w, h] on the sheet, under the sheet's own headings. `sheet`: which one (SHEETS), the first unless it says so; `base`: the y of the ground under a row, or null: each frame's own
// lowest pixel; `smear`: the colours a swing leaves in the air there; `isGazing`: its eyes shine (GAZE).
const row = (base, boxes, more) => boxes.map(([x, y, w, h]) => ({ base: base ?? y + h, box: [x, y, w, h], ...more }));
const pick = (frames, order) => order.map((i) => frames[i]);
const off = (up, frames) => frames.map((frame) => ({ ...frame, base: frame.box[1] + frame.box[3] + up }));
const ARM = [LEAF, '115,189,115']; // (its hair ends in a darker green)
const blurred = (frames, which, smear = ARM) => frames.map((frame, i) => (which.includes(i) ? { ...frame, smear } : frame));
const RUN = row(269, [[19, 219, 35, 50], [59, 219, 36, 50]]); // "Run"
const JUMP = row(360, [[18, 313, 35, 47], [60, 315, 35, 45], [102, 315, 37, 45], [141, 315, 37, 45], [184, 303, 38, 55], [228, 303, 38, 55], [271, 304, 40, 56], [318, 315, 38, 45], [362, 317, 45, 43], [414, 313, 39, 47]]); // "Jump"
const ALOFT = row(null, [[541, 304, 38, 56], [581, 304, 39, 56], [625, 304, 42, 56]]); // "fly"
const ARMS = blurred(row(446, [[15, 399, 41, 47], [58, 399, 38, 47], [97, 401, 36, 45], [136, 401, 37, 45], [177, 400, 45, 46], [224, 399, 45, 47], [270, 399, 42, 47], [313, 399, 35, 47], [356, 399, 41, 47], [399, 399, 42, 47], [444, 399, 41, 47], [493, 399, 43, 47], [542, 399, 37, 47], [580, 399, 40, 47]]), [8, 11]); // "Attacks"; "Left/Right Smash" and the grabs have the same drawings
const AIR_PALM = blurred(row(null, [[19, 484, 41, 56], [62, 484, 34, 56], [105, 484, 40, 56], [148, 484, 41, 56], [193, 484, 40, 56]]), [2]); // its "(Aerial)"
const KICK = row(712, [[24, 672, 27, 40], [57, 667, 32, 45], [93, 666, 36, 46], [134, 666, 36, 46], [175, 667, 32, 45], [213, 672, 27, 40]]); // "(Tilt)"
const GLIDE = row(714, [[287, 671, 39, 43], [330, 672, 39, 42], [373, 672, 39, 42]]); // beside it
const AIR_SLASH = blurred(row(null, [[20, 758, 34, 44], [69, 761, 34, 43], [110, 761, 34, 43]]), [1]); // "(Aerial)"
const OVER_SWEEP = blurred(row(955, [[20, 906, 37, 49], [60, 906, 37, 49], [99, 906, 37, 49], [139, 906, 37, 49]]), [1]); // "Up + A"; "(Up Tilt)" has the same drawings
const AIR_SWEEP = blurred(row(null, [[20, 1104, 36, 43], [59, 1104, 35, 43], [95, 1104, 36, 43], [131, 1104, 36, 43]]), [1]); // its "(Aerial)"
const CALL = row(1230, [[24, 1183, 35, 47], [66, 1185, 35, 45], [108, 1185, 37, 45], [147, 1185, 37, 45], [188, 1184, 37, 45], [231, 1184, 37, 45], [272, 1184, 37, 45], [312, 1182, 39, 47]]); // "Down + A"
const KNEEL = row(1302, [[25, 1266, 25, 36], [54, 1266, 31, 36], [88, 1266, 31, 36], [124, 1266, 31, 36]]); // "(Down Tilt)"
const HEELS = row(null, [[23, 1343, 30, 55], [58, 1340, 37, 55], [103, 1337, 31, 54], [137, 1338, 31, 50]]); // its "(Aerial)"
const THROW = blurred(row(1484, [[24, 1439, 27, 45], [56, 1441, 32, 43], [91, 1441, 34, 43], [130, 1441, 28, 43], [168, 1441, 28, 43], [202, 1441, 29, 43]]), [2]); // "(B)"
const CAST = row(1558, [[26, 1515, 28, 43], [58, 1515, 25, 43], [90, 1516, 23, 42], [119, 1515, 28, 43], [152, 1515, 28, 43], [184, 1515, 25, 43]]); // "(B + Left/Right)"
const GAZING = row(1739, [[26, 1696, 25, 43], [64, 1696, 24, 43], [100, 1696, 25, 43], [134, 1696, 24, 43]], { isGazing: true }); // "(B + Down)"
const HURT = row(1840, [[24, 1792, 36, 48], [64, 1788, 38, 52], [103, 1788, 41, 52], [147, 1788, 37, 51]]); // "Damage"
const DOWNED = row(null, [[260, 1817, 55, 23], [318, 1801, 28, 35], [351, 1796, 27, 40], [382, 1793, 27, 43]]); // beside it
const SHAPES = row(null, [[20, 1900, 35, 47], [63, 1900, 35, 47], [107, 1918, 34, 30], [151, 1878, 26, 74], [190, 1878, 26, 74], [230, 1918, 34, 30], [273, 1900, 35, 47], [313, 1900, 35, 47]]); // "Other moves"
const GUARD = row(null, [[444, 1904, 35, 47], [501, 1902, 38, 47], [541, 1902, 38, 47], [510, 1970, 37, 46]]); // "Shield"
const POISE = row(2268, [[20, 2217, 38, 51], [60, 2217, 38, 51], [100, 2217, 38, 51]]); // "Taunt"
const TURN = row(2267, [[167, 2222, 19, 45], [196, 2224, 25, 43], [237, 2223, 19, 45], [267, 2225, 25, 43]]); // beside it
const AIR_TURN = row(null, [[1328, 1062, 49, 42], [1381, 1062, 33, 42], [1415, 1062, 49, 42], [1470, 1062, 33, 42]]); // the same in the air, on the right
const BOW = row(2364, [[21, 2314, 38, 50], [62, 2314, 38, 50]]); // "Win"
const FOLDED = row(2364, [[257, 2314, 34, 50], [299, 2314, 34, 50], [341, 2314, 34, 50], [383, 2314, 34, 50]]); // "Lose"
const FISTS = row(2470, [[20, 2416, 34, 54]]); // "Final Smash", under the Mega Stone
const CURTSY = row(857, [[1379, 814, 26, 43], [1409, 814, 27, 43], [1442, 816, 27, 41], [1475, 817, 27, 40]]); // on the right, from the top
const SPIN = blurred(row(913, [[626, 873, 27, 40], [658, 870, 25, 43], [691, 870, 28, 43], [726, 879, 85, 34], [823, 879, 78, 34], [912, 879, 86, 34], [1010, 879, 85, 34], [1106, 879, 78, 34], [1197, 879, 86, 34], [1291, 870, 60, 43], [1368, 870, 32, 43], [1475, 870, 29, 43]]), [3, 4, 5, 6, 7, 8, 9], [...ARM, '49,123,67', '49,123,74', HIGHLIGHT]); // under it
const LEAVES = blurred(row(977, [[1259, 934, 25, 43], [1294, 934, 25, 43], [1330, 934, 25, 43]]), [1]); // under it
const AIR_POINT = row(null, [[1417, 993, 37, 56], [1458, 993, 44, 56]]);
const PUNCH = blurred(row(1164, [[1362, 1119, 31, 45], [1405, 1121, 28, 43], [1439, 1121, 30, 43], [1473, 1121, 28, 43]]), [2]);
const MIND = blurred(row(1410, [[1123, 1367, 25, 43], [1151, 1365, 27, 45], [1190, 1367, 28, 43], [1224, 1367, 30, 43], [1258, 1367, 28, 43]], { isGazing: true }), [3]); // beside the black holes
// XxAlexsmashxX's second sheet, from the top
const NEW = { sheet: 'new' }, LONG_ARM = ['139,230,139', '97,187,143', '51,124,104']; // (its arm, a blur)
const DARK_TWIRL = row(null, [[27, 152, 29, 48], [58, 155, 31, 45], [95, 154, 29, 46], [127, 152, 27, 48], [159, 156, 38, 44], [201, 150, 37, 51], [243, 150, 36, 51], [595, 150, 41, 49]], NEW); // it turns, its arms spread, it is a shadow (gardevoir-smash-fx.js), and it is back
const CROSS = row(280, [[23, 237, 38, 43], [73, 236, 37, 44], [120, 237, 37, 43], [176, 236, 38, 44], [227, 236, 37, 43], [278, 236, 38, 43], [327, 234, 37, 46]], NEW); // beside the golden star; "Confusion" has the same drawings
const LOW_PUNCH = blurred(row(349, [[174, 301, 33, 47], [220, 300, 22, 49], [247, 302, 39, 46], [290, 303, 39, 46], [339, 301, 28, 49]], NEW), [2], LONG_ARM); // under it
const MEGA = { ...NEW, scale: MEGA_SCALE }; // the Mega, over the "black hole"
const MEGA_THROW = row(420, [[25, 373, 30, 47], [64, 373, 30, 47], [101, 372, 30, 48], [142, 372, 30, 48], [186, 373, 35, 47], [234, 373, 33, 47], [280, 373, 33, 47], [326, 373, 30, 47]], MEGA);
const MEGA_CAST = row(421, [[385, 374, 33, 47], [428, 374, 30, 47], [467, 374, 37, 47], [514, 374, 34, 47]], MEGA);
const SHADOW_THROW = row(650, [[27, 602, 34, 48], [70, 603, 33, 46], [110, 602, 40, 48], [157, 603, 31, 48]], NEW); // "Shadow Ball"
const SINGING = row(721, [[22, 674, 37, 46], [63, 677, 37, 43], [104, 678, 36, 41], [144, 677, 37, 43], [185, 674, 37, 46], [227, 673, 36, 47], [264, 672, 35, 49], [300, 672, 36, 48], [336, 673, 35, 48], [374, 674, 35, 47], [411, 674, 35, 48], [447, 674, 36, 47], [483, 674, 34, 48], [523, 674, 36, 48]], NEW); // "Disarming Voice"
const GLARE = blurred(row(790, [[22, 742, 31, 48], [56, 742, 31, 48], [91, 742, 31, 48], [125, 745, 42, 44], [169, 746, 38, 43]], { ...NEW, isGazing: true }), [3], LONG_ARM); // "Disable": its eyes flash
const GLEAM = row(null, [[20, 803, 36, 56], [58, 812, 41, 48], [422, 809, 41, 48]], NEW); // "Dazzling Gleam", before the ball of light and after
const HOLDING = blurred(row(922, [[21, 876, 30, 46], [57, 874, 38, 48], [100, 874, 36, 48], [143, 875, 37, 47], [191, 875, 37, 47], [237, 875, 37, 47], [284, 875, 36, 47]], NEW), [3], LONG_ARM); // "Telekinesis"
// PurpleShadow738's "my versions"
const MINE = { sheet: 'mine' };
const HAIR = blurred(row(444, [[27, 399, 38, 45], [82, 401, 51, 43], [142, 404, 50, 40], [196, 406, 42, 38], [247, 404, 38, 41]], MINE), [1, 2], LONG_ARM); // "Attacks": it whirls its hair and its arm forward...
const BACK_HAIR = blurred(row(446, [[298, 404, 37, 41], [340, 395, 43, 51], [382, 395, 43, 51], [426, 397, 31, 50], [466, 403, 38, 43]], MINE), [0, 1, 2], LONG_ARM); // ... and once more, its back turned
const DROP_KICK = blurred(row(null, [[410, 737, 38, 44], [451, 737, 38, 44], [497, 736, 40, 45], [541, 730, 39, 52], [586, 734, 40, 49], [632, 743, 56, 34], [692, 743, 56, 34], [753, 744, 56, 34], [814, 735, 40, 45], [861, 737, 39, 43], [914, 734, 40, 46]], MINE), [4, 5, 6], ['205,205,230', '239,239,255']); // "(Tilt)", the second row
const FLIP = blurred(row(null, [[26, 983, 39, 46], [69, 978, 48, 51], [124, 977, 50, 53], [184, 976, 49, 49], [241, 981, 53, 43], [306, 1166, 38, 53]], MINE), [1, 2, 3, 4], ['205,205,230', '239,239,255']); // "Up + A", and how it lands in the air
const UPLIFT = [...row(1296, [[27, 1252, 37, 43], [73, 1252, 38, 43], [123, 1249, 36, 46], [177, 1248, 31, 48], [177, 1248, 31, 48]], MINE), ...row(1354, [[415, 1305, 40, 45], [584, 1311, 37, 43], [625, 1308, 37, 46]], MINE)]; // "Down + A", without the ball of light round it
const STOMP = row(null, [[20, 1464, 46, 49], [77, 1459, 42, 55], [125, 1459, 43, 55]], MINE); // its "(Aerial)"
const BOTH_HANDS = row(null, [[184, 1983, 38, 43], [234, 1980, 36, 46], [277, 1978, 31, 48], [317, 1979, 33, 48], [390, 1977, 42, 55], [390, 1977, 42, 55], [912, 1978, 43, 56], [970, 1991, 39, 43], [1023, 1988, 40, 46]], MINE); // under "Damage"
const PALM_STAR = row(2396, [[418, 2349, 36, 47], [455, 2348, 37, 48], [490, 2347, 34, 49], [527, 2347, 42, 49], [570, 2347, 42, 49], [656, 2347, 42, 49]], MINE); // "Grab", the second row
const ARM_UP = blurred(row(2397, [[750, 2350, 39, 47], [790, 2347, 38, 50], [831, 2348, 40, 49], [872, 2350, 38, 47], [913, 2350, 38, 47]], MINE), [1, 2], LONG_ARM); // behind it
// PurpleShadow738's "WIP 2"
const LAST = { sheet: 'last' };
const KICKS = row(null, [[2, 705, 34, 47], [38, 707, 38, 44], [79, 706, 41, 45], [125, 704, 39, 47], [165, 703, 35, 49], [208, 702, 35, 50], [246, 707, 39, 45], [289, 711, 56, 42], [4, 768, 55, 39], [64, 767, 55, 39], [129, 761, 42, 45], [174, 761, 44, 43], [224, 764, 42, 41], [268, 760, 41, 45]], LAST); // one kick high up, and one round
const WHIRL = row(null, [[6, 649, 35, 47], [53, 648, 42, 48], [106, 648, 39, 48], [152, 647, 40, 51], [199, 648, 44, 43], [251, 647, 40, 49], [294, 647, 40, 49]], LAST); // its gown whirls

// and "WIP 3", which has all of that and one row more
const SPRING = row(1261, [[558, 1209, 40, 52], [647, 1223, 34, 38], [690, 1210, 41, 51], [737, 1209, 38, 52], [788, 1227, 39, 36], [834, 1216, 36, 41], [913, 1219, 38, 45], [957, 1218, 38, 49], [1001, 1217, 35, 51]], { sheet: 'third' }); // it goes over on its hands

// Each pose sheet the engine gets (buildPose in smash-poses.js); `pmd`: the PMD sprite's anim its rows not drawn on the sheet show, its
// blow on the pose's. The basic attacks' hits are in patch 89.
const POSES = {
  // basic attacks and quick moves
  PalmPush: { side: pick(ARMS, [7, 8, 9, 13]), ticks: [4, 2, 6, 5], hit: 2, pmd: 'Attack' },
  ArmSweep: { side: pick(ARMS, [10, 11, 12, 13]), ticks: [4, 3, 6, 5], hit: 1, pmd: 'Attack' },
  AirPalm: { side: off(5, AIR_PALM), ticks: [4, 3, 2, 6, 4], hit: 3, pmd: 'Attack' },
  GownKick: { side: KICK, ticks: [3, 3, 4, 4, 3, 3], hit: 2, pmd: 'Swing' },
  GlidePush: { side: off(3, GLIDE), ticks: [3, 4, 5], hit: 1, pmd: 'Attack' },
  AirSlashDown: { side: off(4, AIR_SLASH), ticks: [4, 3, 6], hit: 1, pmd: 'Attack' },
  OverSweep: { side: OVER_SWEEP, ticks: [4, 3, 4, 6], hit: 2, pmd: 'Attack' },
  AirSweep: { side: off(5, AIR_SWEEP), ticks: [4, 3, 4, 6], hit: 2, pmd: 'Attack' },
  KneelPush: { side: KNEEL, ticks: [4, 3, 4, 6], hit: 2, pmd: 'Attack' },
  HeelDrop: { side: off(5, HEELS), ticks: [4, 5, 4, 4], hit: 1, pmd: 'Hop' },
  GownSpin: { side: SPIN, ticks: [3, 3, 3, 2, 2, 2, 2, 2, 2, 3, 3, 3], hit: 6, pmd: 'Rotate' },
  FadeOut: { side: pick(SHAPES, [0, 1, 2, 3]), ticks: [2, 2, 2, 3], pmd: 'Charge' },
  FadeIn: { side: pick(SHAPES, [4, 5, 6, 7]), ticks: [3, 2, 2, 2], pmd: 'Charge' },
  GlideRun: { side: off(2, RUN), ticks: [5, 5], pmd: 'Walk' },
  HairWhip: { side: HAIR, ticks: [4, 3, 3, 4, 4], hit: 1, pmd: 'Attack' },
  BackWhip: { side: BACK_HAIR, ticks: [4, 3, 3, 4, 4], hit: 1, pmd: 'Rotate' },
  DropKick: { side: DROP_KICK, ticks: [2, 2, 3, 3, 2, 4, 3, 3, 3, 3, 3], hit: 5, pmd: 'Swing' },
  FlipKick: { side: off(4, FLIP), ticks: [4, 3, 3, 3, 3, 5], hit: 2, pmd: 'Hop' },
  KickCombo: { side: KICKS, ticks: [3, 2, 4, 3, 2, 3, 2, 4, 3, 3, 2, 3, 3, 3], hit: 2, pmd: 'Swing' },
  GownWhirl: { side: off(3, WHIRL), ticks: [4, 3, 3, 3, 3, 3, 3], hit: 1, pmd: 'Rotate' },
  Handspring: { side: SPRING, ticks: [3, 3, 3, 4, 3, 3, 4, 3, 3], hit: 3, pmd: 'Hop' },
  HeelStomp: { side: off(5, STOMP), ticks: [4, 6, 5], hit: 1, pmd: 'Hop' },
  LowPunch: { side: LOW_PUNCH, ticks: [4, 4, 3, 6, 5], hit: 2, pmd: 'Attack' },
  UpSwipe: { side: ARM_UP, ticks: [4, 3, 4, 4, 4], hit: 1, pmd: 'Attack' },
  StarPalm: { side: PALM_STAR, ticks: [4, 3, 4, 4, 5, 4], hit: 3, pmd: 'Attack' },
  TwinBlast: { side: BOTH_HANDS, ticks: [4, 3, 3, 3, 6, 6, 4, 4, 3], hit: 4, pmd: 'Charge' },
  // its own looks of moves
  CrossSweep: { side: CROSS, ticks: [4, 4, 4, 3, 5, 5, 4], hit: 3, pmd: 'Attack' },
  ShadowThrow: { side: SHADOW_THROW, ticks: [6, 6, 8, 6], hit: 2, pmd: 'Shoot' },
  DarkTwirl: { side: DARK_TWIRL, ticks: [3, 3, 3, 3, 3, 4, 4, 5], pmd: 'Rotate' },
  Sings: { side: SINGING, ticks: Array(14).fill(5), pmd: 'Charge' },
  Glares: { side: GLARE, ticks: [5, 5, 5, 4, 8], hit: 3, pmd: 'Charge' },
  GleamLeap: { side: GLEAM, ticks: [6, 8, 8], hit: 1, pmd: 'Hop' },
  MindHold: { side: HOLDING, ticks: [5, 5, 5, 3, 6, 6, 6], hit: 3, pmd: 'Shoot' },
  BurstLift: { side: UPLIFT, ticks: [5, 5, 5, 5, 5, 6, 5, 5], hit: 5, pmd: 'Charge' },
  StarPoint: { side: pick(ARMS, [0, 1, 2, 3, 4, 5, 6]), ticks: [3, 4, 4, 5, 3, 6, 5], hit: 4, pmd: 'Charge' },
  OrbThrow: { side: THROW, ticks: [5, 5, 3, 6, 6, 5], hit: 3, pmd: 'Shoot' },
  BeamCast: { side: CAST, ticks: [5, 5, 4, 6, 6, 5], hit: 3, pmd: 'Shoot' },
  MindGaze: { side: GAZING, ticks: [6, 5, 8, 6], hit: 2, pmd: 'Charge' },
  MindThrow: { side: MIND, ticks: [6, 5, 5, 3, 8], hit: 4, pmd: 'Shoot' },
  LeafThrow: { side: LEAVES, ticks: [5, 3, 7], hit: 1, pmd: 'Attack' },
  HookPunch: { side: PUNCH, ticks: [5, 5, 3, 8], hit: 3, pmd: 'Attack' },
  ArmsWide: { side: CALL, ticks: [4, 4, 4, 5, 4, 5, 5, 5], hit: 4, pmd: 'Charge' },
  GownLeap: { side: [...pick(JUMP, [0, 3]), ...off(9, pick(JUMP, [4, 5, 6])), ...pick(JUMP, [7, 8, 9])], ticks: [4, 4, 4, 4, 4, 4, 5, 4], hit: 5, pmd: 'Hop' },
  Aloft: { side: off(6, ALOFT), ticks: [8, 8, 8], pmd: 'Idle' },
  AloftPoint: { side: off(6, [AIR_POINT[0], AIR_POINT[1], AIR_POINT[1]]), ticks: [6, 4, 8], hit: 1, pmd: 'Shoot' },
  GuardArm: { side: pick(GUARD, [3, 0, 0]), ticks: [4, 8, 8], pmd: 'Charge' },
  LongStep: { side: pick(GUARD, [1, 2]), ticks: [4, 6], pmd: 'Walk' },
  Poise: { side: POISE, ticks: [8, 8, 8], pmd: 'Idle' },
  FoldedArms: { side: FOLDED, ticks: [8, 8, 8, 8], pmd: 'Idle' },
  FistsUp: { side: [...FISTS, ...FISTS], ticks: [8, 8], pmd: 'Charge' },
  Curtsy: { side: CURTSY, ticks: [5, 5, 6, 10], pmd: 'Charge' },
  Reeling: { side: off(4, HURT), ticks: [5, 5, 5, 6], pmd: 'Hurt' },
  WornOut: { side: DOWNED, ticks: [12, 10, 8, 6], pmd: 'Sleep' },
  GownTwirl: { viewer: TURN, ticks: [5, 5, 5, 5] },
  AirTwirl: { viewer: off(6, AIR_TURN), ticks: [4, 4, 4, 4] },
  Win: { side: pick(BOW, [0, 1, 1]), ticks: [16, 30, 60] },
}; // prettier-ignore
/** Mega Gardevoir's: under the same names as many frames, that strike on the same one. */
const mega = (name, side) => [name, { side, ticks: POSES[name].ticks, hit: POSES[name].hit, pmd: POSES[name].pmd }];
const MEGA_POSES = Object.fromEntries([
  mega('ArmSweep', pick(MEGA_THROW, [3, 4, 6, 7])),
  mega('StarPalm', pick(MEGA_CAST, [0, 1, 1, 2, 2, 3])),
  mega('StarPoint', pick(MEGA_CAST, [0, 0, 1, 1, 2, 2, 3])),
  mega('OrbThrow', pick(MEGA_THROW, [1, 2, 4, 5, 6, 7])),
  mega('BeamCast', pick(MEGA_CAST, [0, 0, 1, 2, 2, 3])),
  mega('MindGaze', pick(MEGA_THROW, [0, 1, 1, 1])),
  mega('MindThrow', pick(MEGA_THROW, [1, 2, 3, 4, 5])),
  mega('LeafThrow', pick(MEGA_THROW, [2, 4, 7])),
  mega('HookPunch', pick(MEGA_THROW, [1, 2, 4, 5])),
  mega('ArmsWide', pick(MEGA_CAST, [0, 3, 1, 1, 2, 2, 3, 0])),
  mega('GuardArm', pick(MEGA_THROW, [1, 3, 3])),
  mega('Poise', pick(MEGA_CAST, [0, 3, 3])),
  mega('FoldedArms', pick(MEGA_THROW, [1, 1, 1, 1])),
  mega('CrossSweep', pick(MEGA_THROW, [1, 2, 3, 4, 5, 6, 7])),
  mega('ShadowThrow', pick(MEGA_THROW, [2, 3, 5, 7])),
  mega('Sings', pick(MEGA_CAST, [0, 0, 3, 3, 1, 1, 3, 3, 0, 0, 3, 3, 2, 2])),
  mega('Glares', pick(MEGA_CAST, [0, 3, 1, 2, 2])),
  mega('MindHold', pick(MEGA_THROW, [1, 2, 3, 4, 5, 6, 7])),
  mega('BurstLift', [...pick(MEGA_CAST, [0, 3, 3, 1, 1, 1]), ...pick(MEGA_CAST, [3, 0])]),
]); // prettier-ignore

const numbers = (colour) => colour.split(',').map(Number);
const SHEETS = {
  first: smashSheet('gardevoir_sprite_sheet_credits_desc_by_xxalexsmashxx_dgspbkv.png'),
  new: smashSheet('gardevoir_sprite_sheet_credits_desc_by_xxalexsmashxx_dkvul3e.png'),
  mine: smashSheet('gardevoir_sprite_sheet_my_versions_by_purpleshadow738_dhk6i0l.png'),
  last: smashSheet('gardevoir_wip_2_by_purpleshadow738_dhwu5or.png'),
  third: smashSheet('gardevoir_wip3_by_purpleshadow738_divw2av.png'),
};
const at = (img, x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = 'none', AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // prettier-ignore
const KNOWN = { ...COLOURS, ...SHAPE }, KNOWN_GAZING = { ...KNOWN, ...GAZE }; // prettier-ignore

/** The pixels of a frame that hang together with its largest drawing, as 'r,g,b' of the sheet; null: the others, the background, the effects. */
function cutOut(img, [x0, y0, w, h], known, isLoose) {
  const px = Array.from({ length: w * h }, (_, i) => at(img, x0 + (i % w), y0 + Math.floor(i / w))).map((colour) => (known[colour] ? colour : null)); // prettier-ignore
  if (isLoose) return px;
  const left = new Set(px.keys().filter((i) => px[i]));
  let largest = [];
  for (const start of left) {
    const part = [start];
    left.delete(start);
    for (const i of part)
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((i % w) + dx >= 0 && (i % w) + dx < w && left.delete(i + dy * w + dx)) part.push(i + dy * w + dx); // prettier-ignore
    if (part.length > largest.length) largest = part;
  }
  const own = new Set(largest);
  return px.map((colour, i) => (own.has(i) ? colour : null));
}

/** The eyes of a frame, which the shrinking loses: the topmost pixel of each, and its colour. An open eye has white beside its red. */
function eyesOf(px, w, h) {
  const found = [], isEye = (i) => GAZE[px[i]] || (EYES.has(px[i]) && [i - 1, i + 1, i - w, i + w].some((n) => EYE_WHITE.has(px[n])));
  for (let i = 0; i < w * h; i++) {
    const [x, y] = [i % w, Math.floor(i / w)];
    if (isEye(i) && !found.some((eye) => Math.abs(eye.x - x) < 5 && Math.abs(eye.y - y) < 7)) found.push({ x, y, colour: GAZE[px[i]] || RED });
  }
  // (one that looks aside shows its white alone)
  if (!found.length) for (let i = 0; i < w * h; i++) if (px[i] === '248,248,248' && px[i - 1] === '57,58,81') return [{ x: i % w, y: Math.floor(i / w), colour: RED }];
  return found;
}

/** A frame PMD's size and in its colours, as a picture of its own with 1 px round it (drawSmall); its eyes and the light on its hair there. */
function drawing({ sheet = 'first', box, scale = SCALE, smear, isGazing }) {
  const [x0, y0, w, h] = box, known = isGazing ? KNOWN_GAZING : KNOWN, px = cutOut(SHEETS[sheet], box, known, Boolean(smear));
  const get = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? px[y * w + x] : null);
  const blur = smear ? smearOf({ box, smear }, (x, y) => get(x - x0, y - y0) || BACKGROUND, BACKGROUND) : new Set();
  const isEdge = (x, y) => known[get(x, y)] === BLACK && AROUND.some(([dx, dy]) => !get(x + dx, y + dy));
  // the light on its hair spreads a little, as in PMD's
  const isLit = (x, y) => (get(x, y) === LEAF || get(x, y) === '139,230,139') && [0, 1, 2, 3].some((dy) => [-2, -1, 0, 1, 2].some((dx) => get(x + dx, y + dy) === HIGHLIGHT || get(x + dx, y - dy) === HIGHLIGHT));
  const colourAt = (x, y) => (!get(x, y) || isEdge(x, y) ? null : blur.has(`${x0 + x},${y0 + y}`) ? BLUR[get(x, y)] : isLit(x, y) ? LIGHT : known[get(x, y)]);
  const small = drawSmall({ w, h, scale, colourAt, isEdge, lineWeight: LINE_WEIGHT }), toSmall = (v) => Math.floor((v + 0.5) * scale) + 1;
  const eyes = eyesOf(px, w, h).map(({ x, y, colour }) => ({ x: toSmall(x), y: toSmall(y), colour }));
  for (const { x, y, colour } of eyes) for (const down of [0, 1]) small.data.set([...numbers(colour), 255], ((y + down) * small.width + x) * 4);
  const light = [...px.keys()].filter((i) => px[i] === HIGHLIGHT || px[i] === '188,255,155'), mean = (of) => light.reduce((sum, i) => sum + of(i), 0) / light.length;
  return { small, eyes, hair: light.length ? { x: toSmall(mean((i) => i % w)), y: toSmall(mean((i) => Math.floor(i / w))) } : null };
}

/** The head's pixels, whose middle is its mouth: before and under its eyes; its eyes shut or turned away, under the light on its hair. */
function head(px, w, h, { eyes, hair, viewer }) {
  if (eyes.length) return eyes.map(({ x, y }) => [x + (viewer || eyes.length > 1 ? 0 : 1), y + 4]);
  return [hair ? [hair.x + (viewer ? 0 : 1), hair.y + 7] : [w / 2, 7]];
}

/** The poses of a row of the sheet, PMD's size. */
const BODY = new Set([...Object.values(COLOURS), ...Object.values(GAZE)]), SHAPED = new Set(Object.values(SHAPE));
const posesOf = (frames, behind, { viewer }) =>
  frames.map((frame) => {
    const { small, eyes, hair } = drawing(frame), scale = frame.scale ?? SCALE;
    const pose = cutPose({ img: small, toColour: (colour) => colour, isBody: (colour) => BODY.has(colour) || SHAPED.has(colour), head }, [0, 0, small.width, small.height], { base: Math.round((frame.base - frame.box[1]) * scale) + 2, eyes, hair, viewer });
    const isShape = hair === null, centroid = trunk(pose);
    return { ...pose, centroid, body: isShape ? new Uint8Array(pose.body.length) : pose.body };
  });

/** `read`, which reads each of its PMD sheets once only: many poses share one. */
const once = (read, kept = new Map()) => (anim) => kept.get(anim) || kept.set(anim, read(anim)).get(anim);
const build = (poses, { species, table, pmdSheet, pmdMarkers }) => {
  const look = { poses: posesOf, table, pmdSheet: once(pmdSheet), pmdMarkers: once(pmdMarkers) };
  return Object.entries(poses).map(([name, spec]) => {
    const pmd = spec.pmd && { anim: spec.pmd, frames: beside(species.anims[spec.pmd], spec.ticks.length, spec.hit) };
    return buildPose(name, { ...spec, pmd }, look);
  });
};
const plain = bakedSprite('0282', TABLE), gowned = bakedSprite('0282m', TABLE), built = build(POSES, plain), megaBuilt = build(MEGA_POSES, gowned); // prettier-ignore
writeLooks([{ dex: '0282s', built, species: plain.species }, { dex: '0282s', shiny: true, built, colours: SHINY, species: plain.species }, { dex: '0282ms', built: megaBuilt, species: gowned.species }, { dex: '0282ms', shiny: true, built: megaBuilt, colours: SHINY_MEGA, species: gowned.species }], TABLE); // prettier-ignore
console.log(built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
