// Builds the poses Lopunny has for its basic attacks and its own looks of moves (engine patch 103-lopunny-moves) from XxAlexsmashxX's
// Smash-style sheet "Lopunny (my version)" (deviantart.com/xxalexsmashxx; kept in docs/smash). It keeps its PMD sheets for everything else;
// the engine adds these poses to them as it loads them (engine patch 25-sheet-art). How to do the same for another Pokémon:
// docs/battle/nang-cap-pokemon.md. The other sheet, "Lopunny", has the same drawings in another order: only its hearts are taken
// (lopunny-smash-fx.js).
//
//   public/baked2/0428s/<Pose>.png and its markers in public/baked2/0428s.json; the same in public/baked2/shiny
//   public/baked2/0428ms, shiny/0428ms: the few poses the sheet has of Mega Lopunny, its Final Smash
//   the poses' tables: public/assets/sprites/anims.json
//
// How the poses are laid out and baked: smash-poses.js. The sheet draws Lopunny 37 px tall, PMD 28: every pose is cut down by one SCALE,
// so that it neither swells nor shrinks as it goes from one to the other (tests/sprites/smash-poses.test.js), and takes PMD's colours.
// What its ears and feet leave in the air stays in the poses, a little lighter and without an outline. The head marker is at its mouth, the
// right hand's at its front-most paw; where it holds a ball before its paw or fires from it (`fires`), the head's is there too.
//
// Run from the repository root: node tools/sprites/lopunny-smash.js   (it writes all of the above again each time)
const { bakedSprite, beside, buildPose, cutPose, drawSmall, smashSheet, smearOf, trunk, writeLooks } = require('./smash-poses');

const SCALE = 0.76, SITE = 'public/assets/sprites/anims.json'; // prettier-ignore
/** How much a pixel of a line within the body counts as the frame is made smaller. */
const LINE_WEIGHT = 0.5;

// The sheet's colours to PMD Lopunny's, and to those of what a blow leaves in the air
const BLACK = '0,0,0', WOOL = '255,247,159', WOOL_SHADE = '215,191,103', FUR = '167,95,31', FUR_SHADE = '119,63,0', EYE = '231,63,103', LEGS = '42,23,3', LEGS_SHADE = '27,14,1'; // prettier-ignore
const COLOURS = {
  '0,0,0': BLACK, '8,8,8': BLACK, '24,18,11': BLACK, '26,26,26': BLACK,
  '227,210,156': WOOL, '204,167,121': WOOL_SHADE, '204,159,124': WOOL_SHADE, '181,115,81': FUR, '154,82,69': FUR_SHADE, '161,79,64': FUR_SHADE, '120,57,54': FUR_SHADE,
  '208,159,162': EYE, '244,123,130': EYE, '238,49,58': EYE, '255,255,255': WOOL, '56,55,53': LEGS, '33,31,27': LEGS_SHADE,
}; // prettier-ignore
const AIR = { '227,210,156': '255,251,196', '204,167,121': '232,212,138', '204,159,124': '232,212,138', '181,115,81': '196,124,60', '154,82,69': '152,90,32', '161,79,64': '152,90,32' }; // prettier-ignore
/** The pink its feet leave, and the glints: drawn by the engine; its eyes, of the same pink, are not joined to the background. */
const PINK = '244,123,130';
/** What PMD's colours are in its shiny sheets (which are the same drawings). */
const SHINY = { [WOOL]: '255,161,150', [WOOL_SHADE]: '220,96,144', [FUR]: '189,148,123', [FUR_SHADE]: '157,91,103', '183,135,39': '133,63,100', '223,119,31': '237,186,155', [EYE]: '222,58,140', [LEGS]: '63,30,48', [LEGS_SHADE]: '30,14,23', '255,251,196': '255,196,188', '232,212,138': '236,134,172', '196,124,60': '208,172,150', '152,90,32': '178,116,128' }; // prettier-ignore

// The poses, [x, y, w, h] on the sheet, under the sheet's own headings. `base`: the y of the ground under a row, or null: each frame's
// own lowest pixel.
const row = (base, boxes) => boxes.map((box) => ({ base: base ?? box[1] + box[3], box }));
const pick = (frames, order) => order.map((i) => frames[i]);
const off = (up, frames) => frames.map((frame) => ({ ...frame, base: frame.box[1] + frame.box[3] + up }));
const left = (frames) => frames.map((frame) => ({ ...frame, left: true }));
/** Those of the frames whose numbers are in `blows` have what the blow leaves in the air. */
const swung = (frames, ...blows) => frames.map((frame, i) => (blows.includes(i) ? { ...frame, air: true } : frame));
/** It holds a ball before its paw, or fires from it. */
const fires = (frames) => frames.map((frame) => ({ ...frame, fires: true }));

const CROUCH = row(63, [[237, 28, 33, 35], [274, 34, 34, 29], [312, 34, 32, 29], [349, 36, 29, 27], [383, 35, 32, 28], [420, 28, 33, 35]]); // "Crouch"
const JUMP = row(131, [[14, 97, 33, 34], [51, 97, 26, 34], [81, 94, 32, 34], [117, 92, 30, 32], [152, 91, 31, 33], [189, 92, 31, 33], [225, 92, 33, 34], [263, 99, 26, 32], [297, 97, 26, 34], [328, 97, 33, 34]]); // "Jump"
const TUCK = row(null, [[393, 93, 27, 31], [424, 100, 33, 23], [463, 99, 32, 21], [498, 94, 32, 33]]); // "Mid-jump"
const RUN = row(253, [[18, 219, 30, 34], [53, 216, 33, 35], [91, 215, 31, 32], [128, 216, 32, 35]]); // "Running", "(Faster)"
const ATTACKS = swung(row(317, [[18, 282, 24, 35], [48, 282, 30, 35], [83, 280, 40, 37], [127, 280, 35, 37], [169, 280, 35, 37], [209, 282, 31, 35], [245, 281, 32, 36], [282, 280, 37, 37], [326, 280, 34, 37], [370, 280, 32, 37], [410, 280, 32, 37], [447, 280, 33, 37]]), 2, 3, 7, 8); // "Attacks"
const FLYING_KICK = row(null, [[17, 360, 32, 34], [53, 360, 41, 31], [100, 360, 37, 31], [145, 360, 36, 31], [185, 359, 29, 37], [219, 360, 29, 36]]); // its "(Aerial)"
const UP = swung(row(502, [[21, 466, 30, 36], [56, 468, 26, 34], [88, 471, 33, 31], [127, 429, 68, 73], [202, 438, 33, 64], [240, 446, 26, 56], [272, 447, 43, 55], [322, 463, 55, 39], [383, 465, 45, 37]]), 3, 4); // "Up + A"
const UP_TILT = swung(row(581, [[25, 544, 25, 37], [55, 546, 24, 35], [87, 550, 21, 31], [115, 522, 34, 59], [154, 526, 24, 55], [185, 539, 47, 42], [237, 545, 44, 36]]), 3, 4); // "(Up Tilt)"
const UP_AIR = swung(row(null, [[22, 620, 24, 35], [58, 619, 19, 36], [87, 622, 25, 33], [120, 609, 69, 45], [197, 612, 47, 45], [249, 625, 43, 31], [297, 625, 37, 31], [340, 625, 30, 33], [379, 625, 24, 32]]), 3, 4, 5); // its "(Aerial)"
const LOW_SPIN = swung(row(723, [[21, 687, 30, 36], [56, 693, 37, 32], [105, 696, 39, 27], [152, 690, 46, 33], [208, 689, 43, 34], [262, 688, 48, 37], [320, 689, 41, 36], [372, 689, 32, 34], [412, 690, 29, 32]]), 3, 4, 5, 6); // "Down + A"
const SLIDE = row(793, [[20, 758, 29, 34], [56, 762, 47, 31], [110, 762, 43, 31], [159, 762, 41, 31], [207, 758, 31, 34], [244, 756, 29, 36]]); // "(Down Tilt)"
const STOMP = row(null, [[22, 830, 23, 26], [49, 817, 25, 49], [78, 821, 25, 44]]); // its "(Aerial)"
const SMASH = swung(row(934, [[26, 891, 34, 43], [66, 889, 27, 45], [104, 891, 24, 43], [136, 889, 56, 45], [199, 901, 30, 33], [236, 901, 27, 33], [269, 896, 24, 38]]), 3, 4); // "Left/Right Smash"
const TURN = swung(row(1004, [[21, 965, 31, 39], [59, 962, 30, 42], [96, 966, 51, 38], [153, 958, 44, 46], [209, 966, 49, 38], [270, 965, 30, 39], [308, 965, 30, 39], [344, 963, 29, 41]]), 2, 3, 4); // "(Tilt)"
const AXE = swung(row(1003, [[424, 972, 33, 29], [462, 963, 42, 37], [509, 972, 39, 31], [553, 969, 30, 36], [586, 968, 36, 34], [626, 969, 36, 32], [667, 971, 42, 32], [714, 977, 44, 26], [762, 982, 42, 21], [808, 971, 26, 32]]), 2); // beside it
const BACK_EARS = left(swung(row(null, [[23, 1041, 24, 34], [55, 1041, 26, 36], [87, 1041, 50, 34], [143, 1039, 47, 36], [196, 1039, 43, 36], [246, 1041, 46, 35], [298, 1041, 38, 35]]), 2, 3)); // its "(Aerial)": they swing to the left
const EAR_SWING = swung(row(null, [[18, 1094, 36, 37], [58, 1095, 43, 36], [106, 1095, 43, 36], [153, 1094, 62, 37], [223, 1094, 38, 37], [270, 1089, 36, 42], [313, 1093, 32, 37], [352, 1095, 30, 35], [389, 1095, 26, 36]]), 3, 4, 5); // under it
const PUNCH = swung(row(1268, [[15, 1233, 31, 35], [51, 1232, 32, 36], [87, 1231, 39, 33], [132, 1231, 36, 35], [176, 1231, 33, 37], [216, 1231, 32, 37], [254, 1232, 32, 36]]), 2, 3); // "B + Left/Right" (and, with fire at its paw, "B")
const UPPERCUT = swung(row(1268, [[307, 1232, 33, 36], [346, 1232, 32, 36], [383, 1231, 34, 37], [423, 1231, 33, 37], [462, 1231, 32, 37], [499, 1231, 33, 37]]), 2, 3); // after it
const SPRING = row(1327, [[14, 1292, 31, 35], [49, 1295, 29, 32], [83, 1296, 30, 31], [115, 1297, 31, 30], [150, 1298, 28, 29], [185, 1291, 21, 36], [212, 1293, 22, 34], [239, 1292, 29, 33], [275, 1292, 27, 31], [308, 1299, 33, 23], [346, 1298, 32, 21]]); // "B + Up"
const KISS = row(1390, [[16, 1355, 26, 35], [48, 1356, 24, 34], [78, 1353, 35, 37], [118, 1353, 33, 37], [154, 1354, 32, 36]]); // "B + Down"
const HURT = row(1470, [[18, 1429, 46, 41], [71, 1430, 27, 39], [106, 1434, 28, 36], [139, 1436, 25, 34], [168, 1435, 21, 35], [195, 1435, 24, 35], [227, 1433, 25, 37], [257, 1451, 35, 23], [299, 1443, 29, 27], [333, 1442, 32, 28], [370, 1435, 33, 35]]); // "Damage"
const ROLL = row(null, [[18, 1509, 27, 31], [49, 1516, 33, 23], [88, 1515, 32, 21], [124, 1510, 24, 28]]); // "(Rolling)"
const GUARD = row(1544, [[167, 1508, 31, 36], [202, 1508, 23, 36], [229, 1506, 23, 38], [256, 1506, 31, 38], [317, 1505, 28, 37], [353, 1505, 25, 37]]); // "(Guarding)" and beside it
const TAUNT = row(1812, [[18, 1777, 28, 35], [51, 1780, 24, 32], [79, 1775, 43, 33], [125, 1774, 33, 36], [162, 1778, 28, 34], [225, 1776, 33, 36], [262, 1778, 31, 34], [297, 1775, 34, 37], [334, 1775, 32, 37], [370, 1775, 32, 37]]); // "Taunt"
const WIN = row(null, [[18, 1864, 22, 25], [45, 1842, 18, 48], [72, 1844, 28, 43], [108, 1844, 23, 43]]); // "Win"
const LOSE = row(1891, [[174, 1854, 33, 37], [210, 1855, 33, 36]]); // "Lose"
// on the right, from the top
const TWIRL_KICK = row(887, [[1083, 853, 31, 32], [1120, 848, 24, 40], [1149, 847, 24, 41], [1178, 848, 31, 42], [1214, 848, 34, 38], [1252, 844, 27, 42], [1286, 841, 26, 46], [1318, 853, 32, 33]]);
const FLURRY_BOXES = [[794, 893, 25, 35], [824, 896, 30, 32], [860, 894, 30, 34], [895, 895, 49, 33], [951, 896, 32, 32], [990, 895, 46, 33], [1042, 896, 32, 32], [1097, 895, 30, 33], [1148, 896, 50, 32], [1204, 898, 45, 30], [1257, 897, 29, 31], [1294, 895, 29, 33], [1329, 898, 26, 30]]; // prettier-ignore
const FLURRY = row(928, FLURRY_BOXES);
const TWIN_EARS = swung(row(981, [[1023, 945, 47, 36], [1074, 944, 55, 37], [1136, 940, 63, 42], [1206, 944, 40, 37], [1253, 944, 32, 37], [1293, 944, 25, 37], [1326, 944, 28, 37]]), 2, 3);
const STRIDE = row(null, [[1253, 996, 29, 33], [1288, 995, 31, 36], [1325, 993, 24, 39]]);
const STANCE = row(1076, [[1165, 1042, 29, 34], [1198, 1041, 28, 35], [1231, 1040, 27, 36], [1263, 1041, 27, 35], [1293, 1042, 29, 34], [1324, 1043, 30, 33]]);
const PAW_OUT = row(1117, [[1167, 1085, 29, 32], [1200, 1084, 28, 33], [1233, 1083, 27, 34], [1265, 1084, 27, 33], [1295, 1085, 29, 32], [1326, 1086, 30, 31]]);
const HOP = row(1163, [[1208, 1133, 24, 30], [1239, 1125, 19, 36], [1266, 1133, 24, 28], [1294, 1135, 26, 26], [1327, 1131, 25, 32]]);
const AIR_ROUND = swung(row(null, [[1123, 1172, 30, 34], [1158, 1172, 33, 32], [1198, 1172, 42, 41], [1245, 1172, 34, 36], [1286, 1173, 33, 35], [1325, 1173, 29, 35]]), 2);
const SIDE_KICK = swung(row(1259, [[1043, 1225, 30, 34], [1078, 1225, 34, 34], [1118, 1222, 33, 34], [1156, 1222, 43, 38], [1203, 1222, 40, 32], [1252, 1222, 37, 32], [1294, 1222, 28, 34], [1327, 1225, 26, 34]]), 3, 4);
const SPLIT = row(null, [[1091, 1276, 24, 32], [1121, 1278, 26, 29], [1152, 1275, 38, 32], [1195, 1267, 40, 38], [1241, 1269, 25, 43], [1269, 1270, 21, 44], [1297, 1271, 25, 38], [1329, 1277, 24, 28]]);
const CLAP = swung(row(null, [[1020, 1328, 49, 31], [1073, 1327, 51, 32], [1129, 1327, 58, 32], [1192, 1328, 62, 33], [1260, 1328, 30, 34], [1296, 1327, 23, 35], [1326, 1329, 26, 33]]), 3, 4);
const TOP = row(1411, [[1148, 1378, 33, 33], [1189, 1380, 39, 31], [1230, 1381, 28, 30], [1265, 1381, 28, 30], [1299, 1376, 24, 35], [1326, 1379, 26, 32]]);
const LOW_KICK = swung(row(1456, [[1049, 1423, 31, 33], [1085, 1426, 31, 30], [1121, 1426, 31, 29], [1156, 1425, 41, 33], [1203, 1425, 39, 30], [1246, 1425, 34, 30], [1284, 1425, 34, 29], [1323, 1426, 31, 30]]), 3, 4);
const EAR_SWEEP = swung(row(1503, [[1102, 1470, 31, 33], [1139, 1469, 35, 34], [1181, 1468, 49, 40], [1236, 1469, 46, 39], [1289, 1470, 32, 34], [1327, 1470, 25, 33]]), 2, 3);
const DROP = row(null, [[1151, 1519, 30, 39], [1192, 1519, 24, 34], [1227, 1519, 24, 34], [1260, 1524, 22, 43], [1291, 1524, 25, 42], [1324, 1524, 26, 39]]);
const LOW_EAR = swung(row(1609, [[1114, 1579, 29, 29], [1149, 1578, 30, 30], [1185, 1579, 49, 32], [1240, 1579, 42, 30], [1287, 1579, 32, 30], [1325, 1579, 30, 29]]), 2, 3);
// "Final Smash": Mega Lopunny
const MEGA_STANCE = row(1976, [[153, 1944, 29, 32], [186, 1943, 28, 33], [219, 1942, 27, 34], [251, 1943, 27, 33], [281, 1944, 29, 32], [312, 1945, 30, 31]]);
const MEGA_FLURRY = row(2018, [[20, 1983, 25, 35], [50, 1986, 30, 32], [86, 1984, 30, 34], [121, 1985, 49, 33], [177, 1986, 32, 32], [216, 1985, 46, 33], [268, 1986, 32, 32], [323, 1985, 30, 33], [374, 1986, 50, 32], [430, 1988, 45, 30], [483, 1987, 29, 31], [520, 1985, 29, 33], [555, 1988, 26, 30]]);

// Each pose sheet the engine gets (buildPose in smash-poses.js); `pmd`: the PMD sprite's anim its rows not drawn on the sheet show, its
// blow on the pose's; without it they show the pose from the side. The basic attacks' hits are in patch 103.
const FLURRY_POSE = { ticks: [3, 3, 3, 4, 3, 4, 4, 4, 6, 4, 3, 3, 3], hit: 8, pmd: 'Attack' };
const POSES = {
  // basic attacks and quick moves
  EarFlick: { side: pick(ATTACKS, [0, 1, 2, 3, 4, 5]), ticks: [3, 3, 4, 4, 3, 3], hit: 2, pmd: 'Attack' },
  PawJab: { side: pick(ATTACKS, [6, 7, 8, 9, 10, 11]), ticks: [4, 4, 4, 3, 3, 3], hit: 1, pmd: 'Attack' },
  FlyingHeel: { side: off(7, FLYING_KICK), ticks: [3, 6, 3, 3, 3, 3], hit: 1, pmd: 'Hop' },
  EarsUp: { side: UP, ticks: [3, 3, 4, 3, 4, 3, 3, 3, 3], hit: 3, pmd: 'Attack' },
  EarFling: { side: UP_TILT, ticks: [3, 3, 4, 4, 4, 3, 3], hit: 3, pmd: 'Attack' },
  EarArc: { side: off(6, UP_AIR), ticks: [3, 3, 3, 4, 4, 3, 3, 3, 3], hit: 3, pmd: 'Attack' },
  LowSpin: { side: LOW_SPIN, ticks: [3, 3, 3, 4, 3, 4, 4, 3, 3], hit: 5, pmd: 'Swing' },
  SlideOut: { side: SLIDE, ticks: [4, 7, 3, 3, 3, 3], hit: 1, pmd: 'QuickStrike' },
  HeelDrop: { side: [...off(16, [STOMP[0]]), ...off(10, [STOMP[1]]), ...off(2, [STOMP[1]]), ...off(6, [STOMP[2]])], ticks: [5, 3, 6, 5], hit: 2, pmd: 'Hop' },
  EarSlam: { side: SMASH, ticks: [4, 4, 4, 4, 5, 4, 3], hit: 3, pmd: 'Attack' },
  TurnKick: { side: TURN, ticks: [3, 3, 4, 3, 3, 3, 3, 3], hit: 2, pmd: 'Swing' },
  AxeWheel: { side: [...pick(AXE, [0]), ...off(5, pick(AXE, [1, 2, 3])), ...off(8, pick(AXE, [4, 5])), ...pick(AXE, [6, 7, 8, 9])], ticks: [3, 3, 3, 3, 3, 3, 5, 4, 3, 3], hit: 6, pmd: 'Rotate' },
  BackEars: { side: off(6, BACK_EARS), ticks: [3, 3, 4, 4, 3, 3, 3], hit: 2, pmd: 'Attack' },
  EarSwing: { side: off(5, EAR_SWING), ticks: [3, 3, 4, 4, 4, 3, 3, 3, 3], hit: 3, pmd: 'Attack' },
  TwirlKick: { side: TWIRL_KICK, ticks: [3, 3, 3, 4, 4, 3, 3, 3], hit: 3, pmd: 'Rotate' },
  KickFlurry: { side: FLURRY, ...FLURRY_POSE },
  TwinEars: { side: TWIN_EARS, ticks: [4, 4, 4, 4, 3, 3, 3], hit: 2, pmd: 'Attack' },
  AirRound: { side: off(5, AIR_ROUND), ticks: [3, 3, 4, 4, 4, 3], hit: 2, pmd: 'Swing' },
  HighSide: { side: SIDE_KICK, ticks: [3, 3, 3, 4, 4, 4, 3, 3], hit: 3, pmd: 'QuickStrike' },
  SplitLeap: { side: [SPLIT[0], ...off(6, pick(SPLIT, [1])), ...off(10, pick(SPLIT, [2, 3, 4, 5, 6])), SPLIT[7]], ticks: [3, 3, 4, 6, 3, 3, 3, 3], hit: 3, pmd: 'Hop' },
  EarClap: { side: off(4, CLAP), ticks: [3, 3, 4, 4, 5, 3, 3], hit: 3, pmd: 'Attack' },
  EarTop: { side: [TOP[0], TOP[1], TOP[2], TOP[1], TOP[3], TOP[1], TOP[4], TOP[5]], ticks: [3, 3, 2, 3, 2, 3, 3, 3], hit: 1, pmd: 'Rotate' },
  LowHeel: { side: LOW_KICK, ticks: [3, 3, 3, 4, 5, 3, 3, 3], hit: 3, pmd: 'QuickStrike' },
  EarSweep: { side: EAR_SWEEP, ticks: [3, 4, 4, 4, 4, 3], hit: 2, pmd: 'Swing' },
  EarStab: { side: LOW_EAR, ticks: [3, 4, 4, 5, 3, 3], hit: 2, pmd: 'Attack' },
  CurlRoll: { side: [...ROLL, ...ROLL], ticks: [2, 2, 2, 2, 2, 2, 2, 2] },
  LightRun: { side: RUN, ticks: [2, 2, 2, 2], pmd: 'Walk' },
  // its moves
  PawPunch: { side: fires(PUNCH), ticks: [4, 4, 5, 5, 4, 4, 4], hit: 2, pmd: 'Attack' },
  PawUpper: { side: UPPERCUT, ticks: [4, 4, 4, 5, 4, 4], hit: 2, pmd: 'Attack' },
  SpringUp: { side: [...pick(SPRING, [0, 1, 2, 3, 4]), ...off(8, pick(SPRING, [5, 6, 7, 8, 9, 10]))], ticks: [3, 4, 4, 4, 4, 3, 3, 3, 3, 3, 3], hit: 5, pmd: 'Hop' },
  TuckSpin: { side: off(10, TUCK), ticks: [3, 3, 3, 3], pmd: 'Rotate' },
  JumpsHigh: { side: [...pick(JUMP, [0, 1]), ...off(8, pick(JUMP, [2, 3, 4, 5, 6])), ...pick(JUMP, [7, 8, 9])], ticks: [3, 3, 3, 3, 3, 3, 3, 4, 3, 3], hit: 2, pmd: 'Hop' },
  FallFeetFirst: { side: off(6, DROP), ticks: [4, 4, 4, 4, 4, 4], pmd: 'Hop' },
  BlowsKiss: { side: KISS, ticks: [5, 5, 6, 6, 5], hit: 2, pmd: 'Appeal' },
  ReadyStance: { side: STANCE, ticks: [5, 5, 5, 5, 5, 5], pmd: 'Idle' },
  PawOut: { side: fires(PAW_OUT), ticks: [5, 5, 5, 5, 5, 5], pmd: 'Charge' },
  SkipsUp: { side: [HOP[0], ...off(8, pick(HOP, [1, 2, 3])), HOP[4]], ticks: [4, 5, 4, 4, 4], hit: 1, pmd: 'Hop' },
  Prances: { side: off(2, STRIDE), ticks: [4, 4, 4], pmd: 'Walk' },
  CrouchLow: { side: CROUCH, ticks: [3, 3, 4, 5, 4, 3], hit: 3, pmd: 'Charge' },
  HugsEars: { side: GUARD, ticks: [4, 4, 4, 4, 5, 6], pmd: 'Charge' },
  Winces: { side: pick(HURT, [0, 1, 2]), ticks: [6, 5, 4], pmd: 'Hurt' },
  Startled: { side: pick(HURT, [3, 4]), ticks: [5, 5], pmd: 'Hurt' },
  FallsFlat: { side: pick(HURT, [5, 6, 7, 8, 9, 10]), ticks: [4, 4, 12, 6, 5, 4], pmd: 'Hurt' },
  Sways: { side: pick(TAUNT, [0, 1, 2, 3, 4]), ticks: [5, 5, 8, 6, 5], hit: 2, pmd: 'Appeal' },
  PawToFace: { side: pick(TAUNT, [5, 6, 7, 8, 9]), ticks: [5, 5, 7, 7, 5], hit: 2, pmd: 'Appeal' },
  Droops: { side: LOSE, ticks: [9, 9], pmd: 'Idle' },
  Win: { side: [WIN[0], ...off(12, [WIN[1]]), WIN[2], WIN[3], WIN[2], WIN[3]], ticks: [8, 14, 12, 12, 12, 70] },
}; // prettier-ignore
const MEGA_POSES = {
  KickFlurry: { side: MEGA_FLURRY, ...FLURRY_POSE },
  ReadyStance: { side: MEGA_STANCE, ticks: [5, 5, 5, 5, 5, 5], pmd: 'Idle' },
};

const numbers = (colour) => colour.split(',').map(Number);
const img = smashSheet('lopunny_my_version_sprite_sheet_credits_desc_by_xxalexsmashxx_dg0v1g8.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0), AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // prettier-ignore

/** The pixels of a frame as 'r,g,b' of the sheet: those that hang together with its largest drawing, but for the pink its feet leave in the air. */
function cutOut([x0, y0, w, h]) {
  const all = Array.from({ length: w * h }, (_, i) => at(x0 + (i % w), y0 + Math.floor(i / w))).map((colour) => (COLOURS[colour] ? colour : BACKGROUND)); // prettier-ignore
  const trail = smearOf({ box: [0, 0, w, h], smear: [PINK] }, (x, y) => all[y * w + x], BACKGROUND);
  const px = all.map((colour, i) => (colour === BACKGROUND || trail.has(`${i % w},${Math.floor(i / w)}`) ? null : colour));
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

/** A frame PMD's size and in its colours, as a picture of its own with 1 px round it (drawSmall), its eyes as PMD's; and where they are. */
function drawing({ box, air }) {
  const [, , w, h] = box, px = cutOut(box), get = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? px[y * w + x] : null);
  const left = air ? smearOf({ box: [0, 0, w, h], smear: Object.keys(AIR) }, (x, y) => get(x, y) || BACKGROUND, BACKGROUND) : new Set(); // prettier-ignore
  const isAir = (x, y) => left.has(`${x},${y}`);
  const isEdge = (x, y) => COLOURS[get(x, y)] === BLACK && AROUND.some(([dx, dy]) => !get(x + dx, y + dy) || isAir(x + dx, y + dy));
  const colourAt = (x, y) => (!get(x, y) || isEdge(x, y) ? null : isAir(x, y) ? AIR[get(x, y)] : COLOURS[get(x, y)]);
  const small = drawSmall({ w, h, scale: SCALE, colourAt, isEdge, lineWeight: LINE_WEIGHT }), toSmall = (v) => Math.floor((v + 0.5) * SCALE) + 1;
  const isEye = (x, y) => COLOURS[get(x, y)] === EYE;
  const eyes = [...px.keys()].map((i) => [i % w, Math.floor(i / w)]).filter(([x, y]) => isEye(x, y) && !isEye(x, y - 1) && !isEye(x - 1, y)).map((p) => p.map(toSmall)); // prettier-ignore
  for (const [x, y] of eyes) small.data.set([...numbers(EYE), 255], (y * small.width + x) * 4);
  return { small, eyes };
}

/** The pixels whose middle is its mouth: before and under its eyes; its face hidden, over its trunk. */
function head(px, w, h, { eyes, left: isLeft }) {
  if (eyes.length) return eyes.map(([x, y]) => [x + (isLeft ? -1 : 1), y + 2]);
  const { x, y } = trunk({ w, h, body: Array.from({ length: w * h }, (_, i) => px[i * 4 + 3]) });
  return [[x, y - 6]];
}

/** The poses of a row of the sheet, PMD's size. */
const BODY = new Set(Object.values(COLOURS));
const posesOf = (frames) =>
  frames.map((frame) => {
    const { small, eyes } = drawing(frame);
    const pose = cutPose({ img: small, toColour: (colour) => colour, isBody: (colour) => BODY.has(colour), head }, [0, 0, small.width, small.height], { base: Math.round((frame.base - frame.box[1]) * SCALE) + 2, eyes, left: frame.left }); // prettier-ignore
    const middle = trunk(pose), hand = pose.hand ?? middle; // (its ears swing before all of it)
    return { ...pose, centroid: middle, hand, ...(frame.fires && { marks: { head: hand } }) };
  });

/** `read`, which reads each of its PMD sheets once only: many poses share one. */
const once = (read, kept = new Map()) => (anim) => kept.get(anim) || kept.set(anim, read(anim)).get(anim);
const SHINY_COLOURS = new Map(Object.entries(SHINY).map(([colour, to]) => [colour, numbers(to)]));
for (const [dex, poses] of [['0428', POSES], ['0428m', MEGA_POSES]]) {
  const { species, table, pmdSheet, pmdMarkers } = bakedSprite(dex, SITE);
  const look = { poses: posesOf, table, pmdSheet: once(pmdSheet), pmdMarkers: once(pmdMarkers) };
  const built = Object.entries(poses).map(([name, spec]) => {
    const pmd = spec.pmd && { anim: spec.pmd, frames: beside(species.anims[spec.pmd], spec.ticks.length, spec.hit) };
    return buildPose(name, { ...spec, pmd }, look);
  });
  writeLooks([{ dex: `${dex}s`, built, species }, { dex: `${dex}s`, shiny: true, built, colours: SHINY_COLOURS, species }], SITE); // prettier-ignore
  console.log(built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
} // prettier-ignore
