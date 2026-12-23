// Builds the poses Braixen has for its basic attacks and its own looks of moves (engine patch 61-braixen-moves) from XxAlexsmashxX's
// Smash-style sheet "Braixen (RoA)" (deviantart.com/xxalexsmashxx; kept in docs/smash). Braixen (0654) keeps its PMD sheets for
// everything else; the engine adds these poses to them as it loads them (engine patch 25-sheet-art). How to do the same for another
// Pokémon: docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/0654s/<Pose>.png and its markers in public/baked2/0654s.json
//   the same in public/baked2/shiny
//   the poses' table: public/adventure/anims.json, 0654s
//
// How the poses are laid out and baked: smash-poses.js. The sheet draws Braixen 45 px tall, PMD 27: every pose is cut down by one SCALE,
// so that it neither swells nor shrinks as it goes from one to the other (tests/sprites/smash-poses.test.js), and takes PMD's colours.
// The head marker is at its mouth, as PMD's; the marker `tip` at the end of its stick, where its fire burns.
//
// Run from the repository root: node tools/sprites/braixen-smash.js   (it writes all of the above again each time)
const { beside, buildPose, cutPose, pmdSprite, smashSheet, smearOf, trunk, writeLooks } = require('./smash-poses');
const { shrink } = require('./sheets');

const DEX = '0654';
const SCALE = 0.6;

// The sheet's colours to PMD Braixen's. Its red has a third shade in PMD's, where the light falls on it (LIT).
const BLACK = '0,0,0', YELLOW = '255,221,62', OCHRE = '222,167,59', WHITE = '255,255,255', GREY = '212,197,192', RED = '245,98,0', DARK_RED = '203,72,24', FUR = '56,59,60', DARK_FUR = '39,41,42', STICK = '121,68,44', DARK_STICK = '89,54,45'; // prettier-ignore
const LIT = '255,141,43', LINE = '20,20,21'; // prettier-ignore
const COLOURS = {
  '255,247,103': YELLOW, '255,196,31': OCHRE, '255,255,255': WHITE, '173,173,173': GREY, '255,72,72': RED, '164,32,32': DARK_RED,
  '64,64,64': FUR, '18,18,18': DARK_FUR, '143,86,59': STICK, '102,57,49': DARK_STICK, '63,31,9': DARK_STICK, '27,27,27': BLACK, '36,16,13': BLACK, '0,0,0': BLACK,
  '36,36,36': DARK_FUR, '255,81,0': RED,
  // what shows through the light it guards itself with
  '239,192,105': OCHRE, '236,179,119': OCHRE, '238,182,148': OCHRE, '242,81,68': RED, '233,81,115': RED, '66,25,68': BLACK, '83,32,86': BLACK, '94,42,97': DARK_FUR, '188,137,191': GREY, '238,187,241': WHITE,
}; // prettier-ignore
/** What is drawn into the poses besides its body, kept without the body's outline: the fire of its stick. */
const EFFECTS = { '251,242,54': '255,242,120', '251,220,54': '255,222,72', '251,199,54': '255,196,48', '251,178,54': '255,196,48', '255,235,129': '255,242,120', '231,154,57': '255,160,48', '223,113,38': '244,120,32', '172,50,50': '206,62,24', '191,78,0': '206,62,24' }; // prettier-ignore
const RINGS = '215,123,186'; // of light on the ground under it as it turns, left out
const BODY = new Set([...Object.values(COLOURS), LIT, LINE]);
const isStick = (colour) => colour === STICK || colour === DARK_STICK;
/** What a blow leaves in the air: of its stick white, of its tail in the tail's colours. */
const SMEARS = { '255,255,255': WHITE, '246,246,246': WHITE, '219,219,219': YELLOW, '132,126,135': OCHRE, '102,57,49': DARK_STICK };
/** PMD Braixen's colours in its shiny sheets, and those of a smear, one shade of blue off (drawing). */
const SHINY = new Map(Object.entries({ [YELLOW]: [161, 132, 191], [OCHRE]: [125, 103, 180], [RED]: [213, 41, 35], [DARK_RED]: [137, 52, 52], [LIT]: [255, 99, 90] }).flatMap(([from, [r, g, b]]) => [[from, [r, g, b]], [from.replace(/\d+$/, (blue) => +blue - 1), [r, g, b - 1]]])); // prettier-ignore

// The poses, [x, y, w, h] on the sheet, under the sheet's own headings. `base`: the y of the ground under a row, or null: each frame's own
// lowest pixel; `how`: smear, the colours of what a blow leaves in the air; left: they face left; bare: without the fire or the light drawn with them.
const row = (base, boxes, how) => boxes.map((box) => ({ base: base ?? box[1] + box[3], box, ...how }));
const pick = (frames, order) => order.map((i) => frames[i]);
const SMEAR = { smear: ['255,255,255', '246,246,246', '219,219,219', '132,126,135'] }, BLUR = { smear: ['102,57,49'] }; // prettier-ignore
const SLASH = row(354, [[17, 315, 38, 39], [72, 315, 59, 39], [146, 300, 50, 54], [215, 295, 56, 59], [294, 312, 45, 42], [356, 313, 41, 41], [413, 308, 59, 46], [483, 312, 67, 42], [564, 312, 46, 42], [628, 309, 44, 45], [684, 309, 51, 45], [752, 312, 37, 42], [800, 315, 40, 39]], SMEAR); // "Attacks"
const WHEEL = row(440, [[17, 395, 41, 43], [72, 395, 42, 44], [128, 395, 41, 45], [180, 392, 72, 48], [260, 390, 70, 50], [336, 394, 68, 46], [416, 392, 72, 48], [496, 390, 70, 50], [576, 394, 68, 46], [656, 392, 72, 48], [735, 394, 68, 46], [813, 390, 70, 50], [895, 395, 50, 45], [966, 395, 48, 44], [1046, 395, 41, 43]], SMEAR); // its "(Aerial)"
const RISE = row(553, [[18, 515, 43, 38], [72, 510, 35, 43], [119, 508, 57, 45], [847, 492, 69, 61], [962, 491, 73, 62], [1079, 492, 72, 61], [1187, 505, 56, 48], [1302, 510, 33, 43], [1345, 514, 42, 39]], { ...SMEAR, bare: true }); // "Up + A"
const HOOP = row(638, [[16, 589, 35, 49], [63, 597, 36, 41], [113, 596, 53, 42], [174, 586, 51, 52], [237, 591, 37, 47], [301, 592, 32, 46], [360, 596, 56, 42], [427, 596, 51, 42]], SMEAR); // "(Up Tilt)"
const TWIRL = row(718, [[16, 673, 40, 45], [65, 673, 40, 45], [110, 672, 48, 46], [166, 662, 43, 56], [217, 662, 42, 56], [268, 662, 41, 56], [316, 662, 43, 56], [369, 662, 40, 56], [421, 662, 38, 56], [466, 662, 43, 56], [510, 672, 48, 46], [565, 673, 40, 45]], BLUR); // its "(Aerial)"
const LIT_TWIRL = row(1560, [[1568, 1515, 40, 45], [1617, 1515, 40, 45], [1662, 1514, 48, 46], [1718, 1506, 43, 54], [1769, 1505, 42, 55], [1820, 1505, 41, 55], [1868, 1505, 43, 55], [1921, 1505, 40, 55], [1973, 1509, 38, 51], [2018, 1505, 43, 55], [2062, 1514, 48, 46], [2117, 1515, 40, 45]], BLUR); // ... and with its stick alight, on the right
const ARMS = row(782, [[24, 743, 40, 39], [87, 743, 35, 39], [149, 743, 40, 39], [258, 740, 77, 42], [345, 740, 78, 42], [435, 740, 78, 42], [523, 740, 78, 42], [713, 743, 40, 39], [771, 743, 35, 39]], { bare: true }); // "Down + A", facing the viewer
const SPIT = row(850, [[17, 819, 42, 31], [69, 818, 45, 32], [125, 821, 68, 29], [204, 826, 77, 24], [294, 826, 76, 24], [383, 818, 50, 32], [443, 819, 49, 31]], SMEAR); // "(Down Tilt)"
const TAIL = row(937, [[20, 892, 38, 45], [65, 891, 37, 43], [109, 888, 39, 44], [154, 888, 39, 55], [196, 888, 42, 65], [244, 888, 39, 57], [289, 888, 39, 55], [331, 888, 42, 51], [380, 891, 37, 43], [425, 892, 38, 45]], SMEAR); // its "(Aerial)"
const SMASH = row(1052, [[22, 991, 40, 61], [71, 993, 46, 59], [131, 1008, 41, 44], [186, 1010, 53, 42], [248, 1005, 37, 47], [311, 1006, 32, 46], [368, 1010, 56, 42], [433, 1010, 51, 42]], SMEAR); // "Left/Right Smash"
const RING = row(1135, [[20, 1091, 33, 43], [67, 1091, 27, 43], [110, 1092, 31, 42], [151, 1093, 41, 41], [203, 1092, 45, 42], [263, 1091, 37, 43], [338, 1090, 40, 44], [418, 1088, 40, 46], [510, 1087, 45, 47], [607, 1091, 36, 43], [693, 1095, 41, 39]], { ...SMEAR, bare: true }); // "(Tilt)", without its ring
const DASH = row(1133, [[791, 1095, 42, 38], [844, 1094, 42, 39], [900, 1094, 37, 39], [950, 1094, 35, 39], [998, 1091, 37, 42], [1048, 1095, 60, 38], [1121, 1096, 48, 37], [1180, 1096, 48, 37], [1243, 1096, 52, 37], [1308, 1096, 52, 37], [1369, 1096, 52, 37], [1433, 1097, 41, 36], [1485, 1096, 44, 37]], SMEAR); // beside it
const THRUST = row(1232, [[18, 1186, 46, 44], [82, 1188, 58, 44], [153, 1186, 68, 45], [231, 1187, 69, 45], [691, 1184, 58, 45], [760, 1186, 52, 44]], SMEAR); // its "(Forward Aerial)"
const BACK = row(1305, [[21, 1265, 36, 41], [73, 1261, 44, 44], [126, 1261, 56, 44], [195, 1261, 68, 44], [269, 1261, 79, 44], [354, 1261, 79, 44], [443, 1261, 76, 44], [561, 1261, 43, 44], [646, 1261, 43, 44], [703, 1261, 32, 43], [746, 1261, 36, 42], [795, 1261, 35, 42]], { left: true }); // its "(Back Aerial)"
const AIM = row(1283, [[1670, 1238, 67, 45]]); // beside it
const DROP = row(1366, [[1064, 1323, 45, 39], [1119, 1302, 44, 64], [1176, 1304, 45, 58], [1231, 1302, 46, 59], [1286, 1311, 65, 47], [1360, 1311, 64, 49], [1430, 1323, 69, 43], [1503, 1321, 69, 45], [1578, 1323, 49, 43], [1633, 1324, 49, 42], [1693, 1331, 46, 36], [1751, 1329, 44, 37]], SMEAR); // its "(Down Aerial)", with what follows it
const LEAP = row(1517, [[23, 1480, 40, 37], [74, 1480, 45, 37], [129, 1453, 44, 64], [186, 1457, 45, 58], [241, 1455, 46, 59], [296, 1464, 65, 47], [369, 1466, 68, 47], [446, 1466, 49, 53], [503, 1474, 49, 43], [563, 1482, 46, 36], [621, 1480, 44, 37]], SMEAR); // "(B + Left/Right)"
const RIDE = [...row(1595, [[26, 1552, 41, 43]]), ...row(1591, [[80, 1551, 49, 40]]), ...row(1605, [[137, 1552, 81, 47], [777, 1548, 60, 57]]), ...row(1611, [[852, 1568, 41, 43]]), ...row(1620, [[906, 1577, 42, 43]])]; // "(B + Up)"
const PLANT = row(1703, [[21, 1659, 51, 44], [83, 1664, 39, 39], [138, 1664, 42, 39], [194, 1659, 41, 44], [249, 1659, 44, 44], [306, 1659, 41, 44], [357, 1664, 44, 39]], { bare: true }); // "(B + Down)"
const TAIL_HOOP = row(1686, [[1500, 1646, 50, 39], [1555, 1648, 41, 37], [1601, 1648, 69, 37], [1673, 1647, 72, 38], [1748, 1647, 71, 38], [1824, 1647, 71, 38], [1899, 1647, 45, 38], [1972, 1647, 45, 38], [2047, 1644, 55, 41], [2115, 1647, 41, 38]], { bare: true }); // on the right of the sheet
const ROLL = row(1853, [[22, 1816, 41, 37], [69, 1811, 35, 43], [121, 1811, 27, 43], [167, 1812, 31, 42], [205, 1811, 37, 43], [247, 1813, 41, 41], [295, 1811, 37, 43], [336, 1817, 42, 37]]); // "(Rolling)"
const FOCUS = row(1851, [[440, 1810, 33, 41], [485, 1810, 33, 41], [530, 1810, 33, 45], [575, 1810, 33, 46], [620, 1810, 33, 46], [665, 1810, 33, 45]]); // "(Dodge)"
const GUARD = row(1930, [[23, 1891, 40, 39], [84, 1891, 37, 39], [145, 1888, 36, 42], [204, 1886, 47, 44], [264, 1886, 47, 44], [325, 1888, 37, 42], [384, 1891, 37, 39]], { bare: true }); // "(Guarding)"
const POKE = row(2055, [[22, 2017, 58, 38], [88, 2016, 58, 39], [157, 2016, 55, 39], [224, 2015, 58, 40], [289, 2017, 41, 38]], SMEAR); // "Grab"
const PUSH = row(2115, [[23, 2077, 41, 38], [70, 2075, 50, 40], [127, 2075, 46, 40], [205, 2075, 46, 40], [289, 2075, 45, 40], [381, 2075, 45, 40], [468, 2075, 45, 40], [543, 2077, 41, 38]], { bare: true }); // its throw forward
const THROW = row(1428, [[1778, 1389, 50, 39], [1838, 1390, 41, 37], [1887, 1389, 48, 38], [1941, 1390, 42, 37], [1991, 1389, 45, 38], [2045, 1386, 55, 41], [2113, 1389, 41, 38]], SMEAR); // on the right of the sheet
const TOSS = row(2254, [[22, 2211, 33, 43], [69, 2211, 27, 43], [102, 2206, 36, 48], [144, 2210, 41, 44], [192, 2193, 61, 61], [258, 2187, 58, 67], [323, 2187, 39, 67], [375, 2212, 33, 42], [414, 2212, 56, 42], [479, 2212, 51, 42]]); // its throw up
const PIROUETTE = row(140, [[387, 95, 40, 45], [432, 95, 40, 43], [476, 95, 44, 43], [523, 95, 40, 41], [572, 95, 35, 42]]); // "Jump"
const RUN = row(268, [[18, 231, 41, 37], [62, 232, 42, 37], [107, 232, 43, 37], [152, 231, 42, 37], [198, 232, 41, 37], [246, 232, 38, 37]]); // "Running", faster
const RAISE = row(2523, [[18, 2486, 43, 37], [69, 2478, 44, 45], [134, 2473, 41, 49], [195, 2474, 43, 47], [249, 2469, 46, 54], [318, 2457, 39, 66], [378, 2453, 40, 70], [438, 2453, 40, 70], [494, 2465, 42, 58], [550, 2472, 45, 51], [618, 2486, 43, 37]]); // "Taunt"; its "(B)" in the same poses
const CALM = row(2525, [[710, 2486, 40, 39], [757, 2480, 49, 45], [811, 2477, 39, 48], [857, 2479, 38, 46], [903, 2479, 39, 46], [947, 2479, 39, 46], [990, 2480, 40, 45]]); // beside it
const WIN = row(2629, [[18, 2584, 40, 45], [66, 2584, 40, 43], [113, 2584, 44, 43], [165, 2584, 40, 41], [213, 2579, 44, 46], [269, 2576, 41, 49], [320, 2577, 43, 47], [375, 2573, 49, 54], [443, 2564, 41, 65], [503, 2559, 41, 70], [563, 2559, 41, 70]]); // "Win"
const CONDUCT = row(2853, [[25, 2815, 29, 38], [68, 2808, 44, 45], [122, 2807, 55, 46], [189, 2806, 52, 47], [249, 2807, 50, 46], [307, 2807, 49, 46], [364, 2808, 44, 45], [425, 2815, 29, 38], [466, 2808, 44, 45], [523, 2807, 49, 46], [580, 2807, 50, 46], [638, 2806, 52, 47], [702, 2807, 55, 46], [767, 2808, 44, 45], [819, 2814, 42, 39]], { bare: true }); // "(Final Smash)", facing the viewer

const TWO = (count) => Array(count).fill(2), THREE = (count) => Array(count).fill(3); // prettier-ignore
// Each pose sheet the engine gets (buildPose in smash-poses.js); `pmd`: the PMD sprite's anim its rows not drawn on the sheet show, its
// blow on the pose's. The basic attacks' hits are in patch 61-braixen-moves.
const POSES = {
  // basic attacks and quick moves
  TorchSlash: { side: pick(SLASH, [0, 1, 2, 3, 4]), ticks: [3, 3, 3, 5, 4], hit: 1, pmd: 'Attack' },
  TorchJab: { side: pick(SLASH, [5, 6, 7, 12]), ticks: [3, 3, 6, 4], hit: 2, pmd: 'Attack' },
  TorchSweep: { side: pick(SLASH, [8, 9, 10, 11]), ticks: [3, 3, 5, 4], hit: 2, pmd: 'Swing' },
  WheelTwirl: { side: WHEEL, ticks: TWO(15), hit: 4, pmd: 'Swing' },
  TorchRise: { side: RISE, ticks: [3, 3, 3, 3, 3, 3, 3, 3, 3], hit: 3, pmd: 'Hop' },
  HoopSwing: { side: HOOP, ticks: THREE(8), hit: 3, pmd: 'Swing' },
  StickTwirl: { side: TWIRL, ticks: TWO(12), hit: 4, pmd: 'Rotate' },
  LowSpit: { side: SPIT, ticks: [3, 3, 3, 4, 4, 3, 3], hit: 3, pmd: 'Shoot' },
  TailSweep: { side: TAIL, ticks: [2, 2, 2, 3, 3, 3, 2, 2, 2, 2], hit: 4, pmd: 'Swing' },
  TorchSmash: { side: SMASH, ticks: [3, 3, 3, 4, 3, 3, 4, 4], hit: 3, pmd: 'Attack' },
  DashSwipe: { side: DASH, ticks: TWO(13), hit: 5, pmd: 'Attack' },
  StickThrust: { side: THRUST, ticks: [3, 3, 3, 5, 3, 3], hit: 2, pmd: 'Attack' },
  BackFlame: { side: BACK, ticks: [3, 2, 2, 3, 3, 3, 3, 2, 2, 2, 2, 2], hit: 4, pmd: 'Shoot' },
  TorchDrop: { side: DROP, ticks: [3, 3, 3, 3, 3, 3, 4, 4, 3, 3, 3, 3], hit: 6, pmd: 'Hop' },
  StickPoke: { side: POKE, ticks: [3, 3, 4, 4, 3], hit: 1, pmd: 'Attack' },
  BoomerangThrow: { side: THROW, ticks: THREE(7), hit: 3, pmd: 'Swing' },
  TailHoop: { side: TAIL_HOOP, ticks: [3, 3, 3, 3, 3, 3, 3, 3, 3, 3], hit: 3, pmd: 'Swing' },
  SpinStep: { side: ROLL, ticks: TWO(8), pmd: 'Rotate' },
  Sprint: { side: RUN, ticks: TWO(6), pmd: 'Walk' },
  // its own looks of moves
  FireTwirl: { side: LIT_TWIRL, ticks: TWO(12), hit: 11, pmd: 'Rotate' },
  TorchLeap: { side: LEAP, ticks: [3, 3, 3, 3, 3, 3, 4, 4, 3, 3, 3], hit: 6, pmd: 'Hop' },
  StickAim: { side: AIM, ticks: [8], aims: true, pmd: 'Shoot' },
  RingCast: { side: RING, ticks: [2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3], hit: 6, pmd: 'Shoot' },
  BroomRide: { side: RIDE, ticks: [3, 3, 8, 4, 3, 3], hit: 2, pmd: 'Hop' },
  StickPlant: { side: PLANT, ticks: [3, 3, 3, 4, 4, 4, 4], hit: 3, pmd: 'Charge' },
  FocusFlame: { side: FOCUS, ticks: [4, 4, 4, 4, 4, 4], pmd: 'Charge' },
  MindGuard: { side: GUARD, ticks: [3, 3, 3, 5, 5, 3, 3], hit: 3, pmd: 'Charge' },
  MindPush: { side: PUSH, ticks: [3, 3, 3, 4, 4, 4, 4, 3], hit: 3, pmd: 'Shoot' },
  HoopToss: { side: TOSS, ticks: THREE(10), hit: 4, pmd: 'Swing' },
  Pirouette: { side: PIROUETTE, ticks: THREE(5), pmd: 'Rotate' },
  TorchRaise: { side: RAISE, ticks: [3, 3, 3, 3, 3, 3, 5, 5, 3, 3, 3], hit: 6, aims: true, pmd: 'Hop' },
  StickCalm: { side: CALM, ticks: [4, 4, 5, 6, 6, 6, 5], pmd: 'DeepBreath' },
  ArmsWide: { viewer: ARMS, ticks: [3, 3, 3, 4, 4, 4, 4, 3, 3], hit: 3, pmd: 'Charge' },
  Conduct: { viewer: CONDUCT, ticks: THREE(15), hit: 2, pmd: 'Charge' },
  Win: { viewer: WIN, ticks: [3, 3, 3, 3, 3, 3, 3, 3, 4, 5, 40] },
}; // prettier-ignore

const img = smashSheet('braixen_roa_sprite_sheet_credits_desc_by_xxalexsmashxx_dgjsj89.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0);
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // prettier-ignore

/** Whether the light falls on a pixel: no more than 3 px under the top of what is of its colour. */
const isLit = (x, y, colour) => [1, 2, 3].some((up) => at(x, y - up) !== colour);

/**
 * A frame in PMD's colours, as a picture of its own, without the line round it, which poses() draws again: shrunk with it, Braixen would be
 * mostly black. Of the line round its stick the lower half stays, in the stick's own dark colour: the stick itself is 1 px thick. The
 * lines within it are LINE for the shrinking, which would count BLACK twice. The smear is one shade of blue off, so that it is not taken
 * for the body.
 */
function drawing(frame) {
  const [x0, y0, w, h] = frame.box, data = new Uint8Array(w * h * 4), blurred = smearOf(frame, at, BACKGROUND); // prettier-ignore
  const own = (x, y) => (x < x0 || y < y0 || x >= x0 + w || y >= y0 + h ? undefined : COLOURS[at(x, y)]);
  const isClear = (x, y) => !own(x, y);
  for (let y = y0; y < y0 + h; y++)
    for (let x = x0; x < x0 + w; x++) {
      const colour = at(x, y), isSmear = blurred.has(`${x},${y}`); // prettier-ignore
      if (colour === BACKGROUND || colour === RINGS) continue;
      let to = isSmear ? !frame.bare && SMEARS[colour] : own(x, y) || (!frame.bare && EFFECTS[colour]);
      if (!to && !frame.bare) throw new Error(`frame ${[x0, y0]}: the colour ${colour} at ${[x, y]} is not in COLOURS`);
      if (to === RED && isLit(x, y, colour)) to = LIT;
      if (to === BLACK) to = !AROUND.some(([dx, dy]) => isClear(x + dx, y + dy)) ? LINE : isStick(own(x, y - 1)) || isStick(own(x - 1, y)) ? DARK_STICK : null;
      if (!to) continue;
      const [r, g, b] = to.split(',').map(Number);
      data.set([r, g, isSmear ? b - 1 : b, 255], ((y - y0) * w + x - x0) * 4);
    }
  return { width: w, height: h, data };
}

/** Draws a line of BLACK round the body of a pose, which grows by 1 px on each side for it. */
function outlined({ px, w, h }) {
  const big = { w: w + 2, h: h + 2, px: new Uint8Array((w + 2) * (h + 2) * 4) }, isBody = (x, y) => x >= 0 && y >= 0 && x < w && y < h && px[(y * w + x) * 4 + 3] && BODY.has(px.subarray((y * w + x) * 4, (y * w + x) * 4 + 3).join()); // prettier-ignore
  for (let y = -1; y <= h; y++)
    for (let x = -1; x <= w; x++) {
      const to = ((y + 1) * big.w + x + 1) * 4, from = (y * w + x) * 4; // prettier-ignore
      if (isBody(x, y) || (x >= 0 && y >= 0 && x < w && y < h && px[from + 3] && !AROUND.some(([dx, dy]) => isBody(x + dx, y + dy)))) big.px.set(px.subarray(from, from + 4), to);
      else if (AROUND.some(([dx, dy]) => isBody(x + dx, y + dy))) big.px.set([0, 0, 0, 255], to);
    }
  return big;
}

/**
 * Its eyes in a frame, [x, y] in its box: the red pixels, no more than two together, right before the white of them. Of the red round the pupils of a face turned to the viewer, the outermost ones.
 */
function eyesOf({ box: [x0, y0, w, h], left }, viewer) {
  const colour = (x, y) => COLOURS[at(x0 + x, y0 + y)], front = left ? -1 : 1, eyes = []; // prettier-ignore
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      if (colour(x, y) !== RED || [[0, 1], [0, -1]].some(([dx, dy]) => colour(x + dx, y + dy) === RED) || colour(x - 1, y) === RED || (colour(x + 1, y) === RED && colour(x + 2, y) === RED)) continue; // prettier-ignore
      if (colour(x - front, y) === WHITE || (viewer && colour(x + 1, y) === WHITE)) eyes.push([x, y]);
    }
  return viewer && eyes.length > 2 ? [eyes[0], eyes.at(-1)] : eyes;
}

/** The head's pixels, whose middle is its mouth: before and under its eyes; or, seen from behind, over its trunk. */
function head(px, w, h, { eyes, viewer, left }) {
  if (eyes.length) return eyes.map(([x, y]) => [x + (viewer ? 0 : left ? -2 : 2), y + 2]);
  const { x, y } = trunk({ w, h, body: Array.from({ length: w * h }, (_, i) => px[i * 4 + 3]) });
  return [[x, y - 6]];
}

/** The end of its stick: the stick's pixel farthest from its trunk, or its hand where it holds none. */
function tipOf({ px, w, h, hand }, { x: tx, y: ty }) {
  let tip = hand, far = 0;
  for (let i = 0; i < w * h; i++) {
    const [r, g, b, on] = px.subarray(i * 4, i * 4 + 4), x = i % w, y = Math.floor(i / w), away = Math.hypot(x - tx, y - ty); // prettier-ignore
    if (on && away > far && (isStick(`${r},${g},${b}`) || isStick(`${r},${g},${b + 1}`))) (tip = { x, y }), (far = away); // (or its blur's)
  }
  return tip;
}

/** The poses of a row of the sheet, PMD's size. `aims`: what the engine sends out of its mouth leaves the end of its stick there. */
const poses = (frames, behind, { viewer, aims }) =>
  frames.map((frame) => {
    const own = drawing(frame), small = outlined(shrink({ px: own.data, w: own.width, h: own.height }, SCALE)); // prettier-ignore
    const eyes = eyesOf(frame, viewer).map((p) => p.map((v) => Math.floor((v + 0.5) * SCALE) + 1));
    // the eyes as PMD draws them, which the shrinking loses: red, dark above it or behind it
    const dot = (x, y, colour) => small.px.set([...colour.split(',').map(Number), 255], (y * small.w + x) * 4);
    for (const [x, y] of eyes) dot(x, y, RED), viewer ? dot(x, y - 1, BLACK) : dot(x + (frame.left ? 1 : -1), y, BLACK);
    const sheet = { img: { width: small.w, height: small.h, data: small.px }, toColour: (colour) => (colour === LINE ? BLACK : colour), isBody: (colour) => BODY.has(colour), head }; // prettier-ignore
    const base = small.h + Math.round((frame.base - frame.box[1] - own.height) * SCALE);
    const pose = cutPose(sheet, [0, 0, small.w, small.h], { base, left: frame.left, viewer, eyes, clean: true });
    const centroid = trunk(pose), tip = tipOf(pose, centroid); // prettier-ignore
    return { ...pose, centroid, marks: { tip, ...(aims && { head: tip }) } };
  });

const { species, ...sprite } = pmdSprite(DEX);
const built = Object.entries(POSES).map(([name, spec]) => {
  const pmd = spec.pmd && { anim: spec.pmd, frames: beside(species.anims[spec.pmd], spec.ticks.length, spec.hit) };
  return buildPose(name, { ...spec, pmd }, { poses, ...sprite });
});
writeLooks([{ dex: `${DEX}s`, built, species }, { dex: `${DEX}s`, shiny: true, built, colours: SHINY, species }]); // prettier-ignore
console.log(built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
