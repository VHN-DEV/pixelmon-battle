// Builds the poses Blastoise has for its basic attacks and its own looks of moves (engine patch 59-blastoise-moves) from XxAlexsmashxX's
// Smash-style sheet "Blastoise" (deviantart.com/xxalexsmashxx; kept in docs/smash). Blastoise (0009) keeps its PMD sheets for everything
// else, and so do its skin (0009-0004) and Mega Blastoise (0009m), of whom the sheet has the poses with the cannon; the engine adds these
// poses to them as it loads them (engine patch 25-sheet-art). How to do the same for another Pokémon: docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/<dex>/<Pose>.png and its markers in public/baked2/<dex>.json, <dex>: 0009s, 0009ms and 0009-0004s
//   the same in public/baked2/shiny, but for the skin, which has no shiny
//   the poses' tables: public/assets/sprites/anims.json, 0009s and 0009ms (species of the site); public/adventure/anims.json, the skin
//
// How the poses are laid out and baked: smash-poses.js. The sheet draws Blastoise 67 px tall, PMD 27: every pose is cut down by one SCALE,
// so that it neither swells nor shrinks as it goes from one to the other (tests/sprites/smash-poses.test.js). So much smaller, a drawing
// keeps few of its lines: its outline is taken off first and drawn again after, black as PMD's, and so are its eyes (drawing).
// The head marker is at its mouth, and rh and lh are, as PMD's, the ends of its two cannons where it fires them (elsewhere a hand);
// Mega Blastoise's big cannon has its own (cannon).
//
// Run from the repository root: node tools/sprites/blastoise-smash.js   (it writes all of the above again each time)
const { bakedSprite, beside, buildPose, cutPose, pmdSprite, smashSheet, trunk, writeLooks } = require('./smash-poses');

const SCALE = 0.4, LARGE = 0.36; // (the second: of the drawings of it that are larger than the others)
const LINE = 1.2, SHELL_LINE = 2.8; // how much a dark pixel counts for when several become one, and one between the plates of its shell
const SITE = 'public/assets/sprites/anims.json', ADVENTURE = 'public/adventure/anims.json'; // prettier-ignore

// The sheet's colours to PMD Blastoise's
const BLACK = '0,0,0', WHITE = '255,255,255', IRIS = '119,63,0', NAVY = '55,63,143', BELLY_SHADE = '199,143,71'; // prettier-ignore
const COLOURS = {
  '144,168,224': '103,135,175', '88,136,200': '79,95,151', '32,96,168': NAVY, '8,56,96': NAVY, '0,64,139': NAVY, // its skin
  '242,192,139': '223,175,103', '212,166,119': BELLY_SHADE, '153,111,71': '175,103,31', '88,56,24': '119,63,0', '136,96,64': '119,63,0', // its belly
  '169,105,48': '175,103,31', '124,70,27': '175,103,31', '76,40,9': '119,63,0', // its shell
  '248,248,248': WHITE, '200,200,208': '183,191,199', '144,144,144': '103,135,175', // its cannons, claws and the rim of the shell
  '152,48,40': '152,48,40', '72,72,72': BLACK, '23,23,23': BLACK, '16,16,16': BLACK, '15,15,15': BLACK, '0,1,0': BLACK, '0,0,0': BLACK, // its mouth, and lines
}; // prettier-ignore
/** The skin's: other blues and browns, and a grey of its own where PMD's cannons are of one of the blues. */
const SKIN = {
  '144,168,224': '155,186,224', '88,136,200': '124,160,203', '32,96,168': '72,117,176', '8,56,96': '72,117,176', '0,64,139': '72,117,176',
  '242,192,139': '239,227,201', '212,166,119': '217,191,151', '153,111,71': '152,132,111', '88,56,24': '107,89,74', '136,96,64': '107,89,74',
  '169,105,48': '152,132,111', '124,70,27': '152,132,111', '76,40,9': '107,89,74', '144,144,144': '138,153,169',
}; // prettier-ignore
/** Mega Blastoise's, whose steel and shell PMD draws in more shades. */
const MEGA = { '200,200,208': '201,208,216', '144,144,144': '124,133,146', '248,248,248': '230,234,240', '169,105,48': '196,124,44' };
const SHELL = new Set(['169,105,48', '124,70,27', '76,40,9']);
/** The water some drawings have with the body: kept as it is, and not outlined. */
const WATER = new Set(['249,253,255', '208,240,255', '104,189,230']);
/** PMD Blastoise's colours in its shiny sheets, and Mega Blastoise's. */
const SHINY = new Map(Object.entries({
  '119,63,0': [47, 103, 23], [NAVY]: [111, 79, 143], '79,95,151': [159, 127, 183], '175,103,31': [95, 151, 63], '183,191,199': [199, 199, 207], '103,135,175': [207, 167, 247], '223,175,103': [223, 159, 39], [BELLY_SHADE]: [191, 127, 31],
  '230,234,240': [241, 241, 241], '201,208,216': [216, 216, 216], '124,133,146': [145, 148, 151], '196,124,44': [128, 190, 106],
})); // prettier-ignore

// The poses, [x, y, w, h] on the sheet, under the sheet's own headings. `base`: the y of the ground under a row, null
// where each frame stands on its own; `more`: for some of its
// frames (by their number) where in its box its mouth is, where no eye tells it (`mouth`), the ends of its cannons (`ends`: the near
// one, the far one, Mega Blastoise's big one), by how many quarter
// turns to the right it is turned (`turns`), and how many times its size on the sheet it is, where not SCALE (`scale`).
const row = (base, boxes, more = {}) => boxes.map((box, i) => ({ base: base ?? box[1] + box[3], box, ...more[i] }));
const pick = (frames, order) => order.map((i) => frames[i]);
const each = (count, what) => Object.fromEntries(Array.from({ length: count }, (_, i) => [i, what]));
const LEVEL = { ends: [[74, 10], [80, 14]] }, RAISED = { ends: [[43, 3], [67, 3]] }; // prettier-ignore
const ATTACKS = row(522, [[23, 454, 64, 68], [98, 456, 79, 66], [185, 454, 74, 68], [266, 456, 76, 66], [347, 454, 72, 68], [426, 454, 64, 68], [509, 459, 75, 61], [590, 459, 74, 61], [669, 454, 74, 68]]); // "Attacks"
const LUNGE = row(628, [[17, 556, 72, 67], [89, 561, 61, 64], [157, 559, 72, 68], [238, 561, 66, 64], [310, 561, 66, 64], [382, 561, 61, 64]]); // its "(Aerial)"
const WHEEL = row(760, [[180, 661, 84, 85], [272, 656, 95, 98], [386, 664, 85, 84], [481, 659, 98, 95], [590, 664, 84, 85], [683, 656, 95, 98], [795, 662, 85, 84], [894, 656, 98, 95]], each(8, { scale: LARGE })); // "Left/Right Smash": a cartwheel ...
const CLAW = row(744, [[1005, 672, 64, 72], [1076, 666, 72, 72], [1156, 666, 70, 73], [1237, 674, 61, 65], [1310, 685, 61, 61], [1388, 671, 72, 70]], { 3: { mouth: [28, 34] }, 4: { mouth: [31, 33] } }); // ... and a blow
const LEVELLED = row(862, [[17, 794, 72, 68], [101, 798, 72, 64], [186, 802, 80, 60], [274, 804, 83, 58], [357, 797, 72, 65], [445, 794, 74, 68]], { 2: LEVEL, 3: LEVEL }); // "(Tilt)"
const HANDSTAND = row(864, [[1027, 804, 78, 56], [1112, 801, 61, 61], [1181, 798, 76, 65], [1264, 803, 83, 53], [1361, 803, 81, 53], [1454, 809, 68, 51], [1538, 797, 73, 59], [1627, 799, 65, 61], [1704, 792, 72, 68]], { 1: { mouth: [31, 33] }, 6: { mouth: [24, 18] }, 7: { mouth: [22, 20] } }); // beside it
const HEAD_TOSS = row(1272, [[22, 1206, 76, 66], [104, 1216, 73, 56], [190, 1200, 64, 72], [265, 1204, 70, 68]]); // "(Up Tilt)"
const HEEL_FLIP = row(1384, [[23, 1311, 72, 67], [105, 1311, 72, 67], [182, 1307, 77, 70], [273, 1312, 65, 61], [348, 1311, 72, 68]], { 3: { mouth: [22, 20] } }); // its "(Aerial)"
const SLAM = row(1491, [[22, 1423, 67, 68], [112, 1424, 69, 67], [206, 1419, 64, 72], [295, 1419, 64, 72], [389, 1412, 78, 79], [478, 1435, 78, 56]]); // "Down + A"
const NOD = row(1599, [[23, 1531, 74, 68], [99, 1531, 74, 68], [175, 1525, 72, 74], [251, 1534, 72, 65], [327, 1531, 74, 68]]); // "(Down Tilt)"
const FIRING = row(1810, [[22, 1742, 72, 68], [106, 1746, 72, 64], [191, 1750, 80, 60], [275, 1752, 83, 58], [359, 1752, 81, 58], [443, 1752, 83, 58], [527, 1752, 81, 58], [611, 1752, 82, 58], [693, 1745, 72, 65], [781, 1742, 74, 68]], Object.fromEntries([2, 3, 4, 5, 6, 7].map((i) => [i, LEVEL]))); // "(B)"
const SPITTING = row(1901, [[23, 1833, 64, 68], [98, 1833, 72, 68], [174, 1833, 74, 68], [249, 1834, 74, 67], [324, 1833, 74, 68], [398, 1837, 72, 64], [473, 1834, 71, 67]]); // "(B + Left/Right)"
const DIVE = row(2008, [[1198, 1941, 76, 66], [1285, 1943, 76, 65], [1375, 1925, 59, 76], [1446, 1929, 65, 76], [1521, 1932, 65, 61], [1598, 1925, 72, 68]], { 1: { mouth: [52, 55] }, 2: { mouth: [45, 68] }, 3: { mouth: [12, 50] }, 4: { mouth: [22, 20] } }); // "(Up + B)"
const HURT = row(2230, [[25, 2163, 70, 66], [97, 2163, 69, 66], [172, 2156, 66, 73]], { 2: { mouth: [46, 14] } }); // "Damage"
const TUMBLE = [[252, 2177, 55, 51], [337, 2171, 51, 55]]; // prettier-ignore
const ROLLING = [0, 2].flatMap((turns) => TUMBLE.map((box) => ({ base: box[1] + box[3], box, turns }))); // ... and its shell, turned on
const SWEEP = row(2444, [[21, 2376, 74, 68], [102, 2378, 76, 66], [179, 2376, 64, 68], [266, 2381, 75, 61], [347, 2381, 74, 61], [426, 2376, 74, 68]], { 3: { mouth: [47, 11] }, 4: { mouth: [47, 11] } }); // under "(Rolling)"
const SHIELDED = row(2336, [[951, 2275, 61, 61]], { 0: { mouth: [48, 12] } }); // "Shield"
const ARM_UP = row(2345, [[1077, 2265, 78, 80]], { 0: { scale: LARGE } }); // beside it
const ABOUT = row(2520, [[26, 2459, 74, 61], [109, 2461, 72, 59]], { 0: { mouth: [47, 11] }, 1: { mouth: [47, 9] } });
const OUT_OF_ITS_SHELL = row(null, [[287, 2600, 66, 54], [363, 2580, 73, 69], [444, 2562, 81, 76], [530, 2557, 84, 81], [621, 2570, 77, 79], [706, 2593, 78, 69]], each(6, { scale: LARGE })); // "Intro"
const ROAR = row(2755, [[29, 2685, 59, 70], [103, 2687, 67, 68], [179, 2686, 59, 69], [252, 2687, 72, 68], [328, 2687, 74, 68], [403, 2688, 74, 67], [478, 2687, 74, 68], [553, 2688, 74, 67], [926, 2687, 72, 68], [1002, 2687, 67, 68]]); // "Taunt"
const WON = row(2854, [[32, 2792, 64, 61], [146, 2792, 66, 62]], { 0: { mouth: [48, 12] } }); // "Win"
const LEAP = row(null, [[189, 333, 73, 80], [270, 320, 81, 82], [356, 315, 84, 87], [447, 324, 77, 89], [532, 347, 78, 79], [617, 371, 77, 56], [700, 369, 84, 58], [790, 364, 85, 62]], each(8, { scale: LARGE })); // "Jump"
const SKIM = row(292, [[33, 236, 106, 56], [153, 236, 106, 56]]); // "Run"
// on the right of the sheet, some without headings
const DUCK = row(1386, [[2262, 1328, 63, 58]]);
const BRACED = row(1587, [[2627, 1514, 72, 73], [2546, 1514, 74, 73], [2453, 1511, 84, 76], [2354, 1510, 90, 77]], [[[58, 12], [70, 12]], [[34, 6], [62, 4]], [[78, 13], [83, 16]], [[84, 17], [89, 20]]].map((ends) => ({ scale: LARGE, ends })));
const LAUGH = row(1664, [[2360, 1602, 66, 62], [2426, 1604, 69, 60], [2494, 1604, 69, 60], [2563, 1603, 67, 61], [2632, 1600, 66, 64]]);
const KICK = row(1900, [[2223, 1829, 72, 67], [2305, 1829, 72, 67], [2382, 1830, 77, 65], [2469, 1830, 73, 59], [2558, 1832, 65, 61], [2633, 1831, 72, 68]], { 3: { mouth: [24, 18] }, 4: { mouth: [22, 20] } });
const HAND_TO_FACE = row(2071, [[2251, 2005, 72, 64], [2333, 2001, 74, 68], [2408, 1999, 70, 70], [2492, 1997, 64, 72], [2570, 1997, 64, 72], [2643, 1999, 59, 70]]);
const TENSE = row(2252, [[1854, 2184, 64, 68], [1933, 2184, 72, 68], [2013, 2185, 75, 67], [2095, 2188, 72, 64], [2174, 2185, 71, 67]]); // "Up smash"
const SPINNING = row(2424, [[1728, 2358, 76, 66], [1817, 2354, 72, 70], [1904, 2368, 73, 56], [1988, 2372, 68, 51], [2080, 2379, 62, 41], [2178, 2378, 51, 42], [2264, 2379, 62, 41], [2362, 2379, 51, 40], [2447, 2372, 68, 51], [2547, 2368, 78, 56], [2631, 2356, 74, 68]]);
const DISC = row(2502, [[2168, 2443, 83, 53], [2265, 2443, 81, 53]]);
const AIMING_UP = row(2614, [[2039, 2549, 69, 65], [2455, 2549, 70, 65]], each(2, RAISED)); // "Up smash"
const SALVO = row(2780, [[1491, 2716, 72, 64], [1573, 2712, 74, 68], [1648, 2710, 70, 70], [1732, 2708, 64, 72], [1810, 2708, 64, 72], [1883, 2710, 59, 70], [1958, 2716, 72, 64], [2043, 2720, 79, 60], [2126, 2722, 83, 58], [2210, 2722, 81, 58], [2294, 2722, 83, 58], [2378, 2722, 81, 58], [2462, 2722, 83, 58], [2545, 2715, 72, 65], [2633, 2712, 74, 68]], Object.fromEntries([7, 8, 9, 10, 11, 12].map((i) => [i, LEVEL])));
// Mega Blastoise ("Final Smash"): its cannon up, and levelled
const MEGA_UP = { ends: [[22, 58], [85, 53], [56, 6]] };
const MEGA_ROW = row(2981, [[29, 2894, 88, 87], [127, 2896, 88, 85], [225, 2897, 88, 84], [321, 2911, 88, 70]], { 0: MEGA_UP, 1: MEGA_UP, 2: MEGA_UP, 3: { ends: [[21, 41], [87, 35], [80, 9]] } });

const TWO = (count) => Array(count).fill(2);
// Each pose sheet the engine gets (buildPose in smash-poses.js); `pmd`: the PMD sprite's anim its rows not drawn on the sheet show, its
// blow on the pose's. The basic attacks' hits are in patch 59-blastoise-moves.
const POSES = {
  // basic attacks and quick moves
  ArmSwat: { side: pick(ATTACKS, [0, 1, 2, 4, 5, 8]), ticks: [3, 3, 4, 3, 3, 3], hit: 1, pmd: 'Attack' },
  BackSweep: { side: SWEEP, ticks: [2, 2, 3, 3, 4, 3], hit: 3, pmd: 'Swing' },
  BellyLeap: { side: LUNGE, ticks: [3, 3, 3, 3, 3, 3], hit: 2, pmd: 'Attack' },
  ClawSwipe: { side: pick(CLAW, [0, 1, 3, 3, 4, 5]), ticks: [3, 3, 2, 3, 4, 3], hit: 2, pmd: 'Attack' },
  CannonJab: { side: LEVELLED, ticks: [2, 2, 2, 4, 3, 2], hit: 3, pmd: 'Shoot' },
  HandSpin: { side: HANDSTAND, ticks: [3, 3, 3, 2, 2, 3, 3, 3, 3], hit: 3, pmd: 'Ricochet' },
  DropKick: { side: KICK, ticks: [2, 3, 3, 4, 3, 3], hit: 3, pmd: 'Attack' },
  HeadToss: { side: HEAD_TOSS, ticks: [3, 4, 4, 4], hit: 2, pmd: 'Attack' },
  HeelFlip: { side: HEEL_FLIP, ticks: [3, 3, 3, 3, 3], hit: 2, pmd: 'Rotate' },
  SlamDown: { side: SLAM, ticks: [2, 2, 3, 3, 2, 6], hit: 4, pmd: 'Hop' },
  HeadDip: { side: NOD, ticks: [2, 3, 2, 4, 3], hit: 2, pmd: 'Attack' },
  // in 0-3, a turn of the shell 4-7, out 8-10
  ShellSpin: { side: SPINNING, ticks: TWO(11), hit: 4, pmd: 'Ricochet' },
  SprayRun: { side: SKIM, ticks: [4, 4], pmd: 'Charge' },
  // its own looks of moves
  // aiming 0-2, firing 3-7, up again 8-9
  CannonFire: { side: FIRING, ticks: [3, 3, 3, 2, 2, 2, 2, 2, 3, 3], hit: 3, pmd: 'Shoot' },
  // roaring 0-5, aiming 6-7, firing 8-12, up again 13-14
  FullSalvo: { side: SALVO, ticks: [3, 3, 4, 4, 4, 3, 3, 3, 2, 2, 2, 2, 2, 3, 3], hit: 8, pmd: 'Shoot' },
  BraceFire: { side: BRACED, ticks: [4, 4, 3, 4], hit: 3, pmd: 'Shoot' },
  CannonsUp: { side: [FIRING[1], ...AIMING_UP], ticks: [4, 3, 3], hit: 1, pmd: 'Charge' },
  MouthFire: { side: SPITTING, ticks: [4, 3, 3, 3, 3, 3, 3], hit: 2, pmd: 'Shoot' },
  JetFlip: { side: DIVE, ticks: [3, 3, 4, 3, 3, 3], hit: 2, pmd: 'Rotate' },
  // on all fours 0-1, flying 2-3, down again 4-5
  SkullRam: { side: [SPINNING[2], DUCK[0], SPINNING[3], SPINNING[8], SPINNING[9], SPINNING[10]], ticks: [4, 6, 3, 3, 4, 4], hit: 2, pmd: 'Charge' },
  ShellDisc: { viewer: DISC, ticks: [2, 2] },
  ShellRoll: { side: ROLLING, ticks: [2, 2, 2, 2] },
  Cartwheel: { viewer: WHEEL, ticks: TWO(8) },
  // drawing back 0-1, its fist out 2-4
  PunchOut: { side: [ATTACKS[0], CLAW[1], LAUGH[0], LAUGH[1], LAUGH[3]], ticks: [4, 4, 3, 3, 4], hit: 2, pmd: 'Attack' },
  HoistUp: { side: [HEAD_TOSS[1], HEAD_TOSS[3], ARM_UP[0], CLAW[0], CLAW[3], CLAW[4]], ticks: [4, 4, 5, 3, 3, 4], hit: 2, pmd: 'Swing' },
  Beckon: { side: HAND_TO_FACE, ticks: [3, 3, 4, 4, 4, 3], hit: 2, pmd: 'Shoot' },
  TensedUp: { side: TENSE, ticks: [4, 4, 6, 3, 3], hit: 3, pmd: 'Charge' },
  Bellow: { side: ROAR, ticks: [3, 3, 3, 3, 3, 3, 3, 3, 3, 3], hit: 4, pmd: 'Charge' },
  SkyCall: { side: [ROAR[3], HURT[0], HURT[2]], ticks: [4, 4, 6], hit: 2, pmd: 'Charge' },
  GuardBack: { side: SHIELDED, ticks: [8], pmd: 'Withdraw' },
  ShellPop: { side: OUT_OF_ITS_SHELL, ticks: [6, 3, 3, 5, 3, 3], hit: 1, pmd: 'Hop' },
  // crouching 0-1, up 2-4, down on all fours 5-7, up again 8
  BigLeap: { side: pick(LEAP, [5, 0, 1, 2, 3, 4, 5, 6, 7]), ticks: [4, 4, 3, 4, 3, 3, 3, 3, 3], hit: 5, pmd: 'Hop' },
  Win: { side: [WON[0], ...ABOUT, WON[1], ...pick(LAUGH, [0, 1, 2, 3, 4, 3, 2, 3, 4, 3, 2, 3, 4])], ticks: [14, 5, 5, 6, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 60] },
}; // prettier-ignore
/** Mega Blastoise's: the same poses where it fires; for the others it plays its own sheets (PB_MT_STAND_INS, patch 59). */
const MEGA_POSES = Object.fromEntries(
  Object.entries({ CannonFire: [0, 1, 3, 3, 3, 3, 3, 3, 1, 0], FullSalvo: [0, 1, 2, 1, 2, 1, 0, 3, 3, 3, 3, 3, 3, 1, 0], BraceFire: [0, 1, 2, 3], CannonsUp: [0, 1, 2] }).map(([name, frames]) => [name, { ...POSES[name], side: pick(MEGA_ROW, frames) }]),
); // prettier-ignore

const img = smashSheet('blastoise_sprite_sheet_credits_desc_by_xxalexsmashxx_dllcc8u.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0);
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]], ROUND = [...AROUND, [1, 1], [1, -1], [-1, 1], [-1, -1]]; // prettier-ignore

/** The pixels of a frame that belong to its largest drawing, as 'r,g,b' or null; turned by its `turns`. */
function cutOut({ box: [x0, y0, w, h], turns = 0 }) {
  const colours = Array.from({ length: w * h }, (_, i) => at(x0 + (i % w), y0 + Math.floor(i / w))), part = new Int32Array(w * h), sizes = [0];
  colours.forEach((colour, start) => {
    if (colour === BACKGROUND || part[start]) return;
    const next = [start], id = sizes.length;
    part[start] = id;
    for (const i of next)
      for (const [dx, dy] of ROUND) {
        const x = (i % w) + dx, y = Math.floor(i / w) + dy, n = y * w + x;
        if (x >= 0 && y >= 0 && x < w && y < h && !part[n] && colours[n] !== BACKGROUND) (part[n] = id), next.push(n);
      }
    sizes.push(next.length);
  });
  const largest = sizes.indexOf(Math.max(...sizes)), px = colours.map((colour, i) => (part[i] === largest ? colour : null));
  return { w, h, px: turns === 2 ? px.reverse() : px };
}

/**
 * A frame PMD's size and in its colours, as a picture of its own with 1 px round it; its eyes there (where the iris is, and which way it
 * looks: 1 right, -1 left), and a function from a point of its box to the picture's.
 * The outline is taken off before the frame is made smaller, or it would be there in some places and not in others, and drawn after.
 * @param {object} colours  what each colour of the sheet becomes
 */
function drawing(frame, scale, colours) {
  const { w, h, px } = cutOut(frame), eyes = [], small = { w: Math.ceil(w * scale) + 2, h: Math.ceil(h * scale) + 2 };
  const get = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? px[y * w + x] : null);
  const to = (colour) => (WATER.has(colour) ? colour : colours[colour]), isLine = (colour) => colour && to(colour) === BLACK;
  const isEdge = (x, y) => isLine(get(x, y)) && ROUND.some(([dx, dy]) => !get(x + dx, y + dy));
  const onShell = (x, y) => AROUND.some(([dx, dy]) => SHELL.has(get(x + dx, y + dy)));
  // an iris: a brown pixel between the white of the eye and a black line
  px.forEach((colour, i) => {
    if (colour !== '212,166,119' && colour !== '153,111,71') return;
    const x = i % w, y = Math.floor(i / w), ahead = get(x - 1, y) === '248,248,248' && isLine(get(x + 1, y)) ? 1 : get(x + 1, y) === '248,248,248' && isLine(get(x - 1, y)) ? -1 : 0;
    const same = eyes.find((eye) => Math.abs(eye.x - x) < 3 && Math.abs(eye.y - y) < 4);
    if (ahead && !same) eyes.push({ x, y, ahead });
  });
  const data = new Uint8Array(small.w * small.h * 4), put = (x, y, colour) => data.set([...colour.split(',').map(Number), 255], (y * small.w + x) * 4);
  const covered = (cell, i) => Math.min((cell + 1) / scale, i + 1) - Math.max(cell / scale, i);
  for (let y = 0; y < small.h - 2; y++)
    for (let x = 0; x < small.w - 2; x++) {
      const votes = new Map();
      for (let v = Math.floor(y / scale); v < Math.min(h, (y + 1) / scale); v++)
        for (let u = Math.floor(x / scale); u < Math.min(w, (x + 1) / scale); u++) {
          const colour = get(u, v) && !isEdge(u, v) ? to(get(u, v)) : null;
          if (colour === undefined) throw new Error(`frame ${frame.box}: the colour ${get(u, v)} is not in COLOURS`);
          votes.set(colour, (votes.get(colour) || 0) + covered(x, u) * covered(y, v) * (colour !== BLACK ? 1 : onShell(u, v) ? SHELL_LINE : LINE));
        }
      const [[most]] = [...votes].sort((a, b) => b[1] - a[1]);
      if (most) put(x + 1, y + 1, most);
    }
  const point = ([x, y]) => [Math.floor((x + 0.5) * scale) + 1, Math.floor((y + 0.5) * scale) + 1];
  const isBody = (x, y) => x >= 0 && y >= 0 && x < small.w && y < small.h && data[(y * small.w + x) * 4 + 3] && !WATER.has(data.subarray((y * small.w + x) * 4, (y * small.w + x) * 4 + 3).join());
  const outline = [];
  for (let y = 0; y < small.h; y++) for (let x = 0; x < small.w; x++) if (!data[(y * small.w + x) * 4 + 3] && AROUND.some(([dx, dy]) => isBody(x + dx, y + dy))) outline.push([x, y]);
  for (const [x, y] of outline) put(x, y, BLACK);
  // the eyes as PMD draws them: white, the iris before it, a dark brow over both
  const seen = eyes.map(({ x, y, ahead }) => [...point([x, y]), ahead]);
  for (const [x, y, ahead] of seen) put(x, y, IRIS), put(x - ahead, y, WHITE), put(x, y - 1, colours['32,96,168']), put(x - ahead, y - 1, colours['32,96,168']);
  return { img: { width: small.w, height: small.h, data }, eyes: seen, point };
}

/** The head's pixels, whose middle is its mouth: before and under its eye (between two, seen from the front), or where the frame says; or, in its shell, at the front of it. */
function head(px, w, h, { eyes, mouth, viewer }) {
  if (mouth) return [mouth];
  if (eyes.length) return viewer ? eyes.map(([x, y]) => [x, y + 3]) : [[eyes[0][0] + 4 * eyes[0][2], eyes[0][1] + 2.5]];
  const { x, y } = trunk({ w, h, body: Array.from({ length: w * h }, (_, i) => px[i * 4 + 3]) });
  return [[viewer ? x : x + w * 0.3, y]];
}

/** The poses of a row of the sheet, PMD's size, in a look's colours. */
const posesOf = (colours) => (frames, behind, { viewer }) =>
  frames.map((frame) => {
    const { scale = SCALE } = frame, { img: own, eyes, point } = drawing(frame, scale, colours), [near, far, cannon] = (frame.ends || []).map(point).map(([x, y]) => ({ x, y }));
    const how = { base: Math.round((frame.base - frame.box[1]) * scale) + 2, eyes, mouth: frame.mouth && point(frame.mouth), viewer };
    const pose = cutPose({ img: own, toColour: (colour) => colour, isBody: (colour) => !WATER.has(colour), head }, [0, 0, own.width, own.height], how);
    return { ...pose, centroid: trunk(pose), marks: near && { rh: near, lh: far, ...(cannon && { cannon }) } };
  });

for (const { dex, table, poses = POSES, colours, noShiny } of [{ dex: '0009', table: SITE }, { dex: '0009m', table: SITE, poses: MEGA_POSES, colours: MEGA }, { dex: '0009-0004', table: ADVENTURE, colours: SKIN, noShiny: true }]) {
  const { species, ...sprite } = table === SITE ? bakedSprite(dex, table) : pmdSprite(dex), look = posesOf({ ...COLOURS, ...colours });
  const built = Object.entries(poses).map(([name, spec]) => {
    const pmd = spec.pmd && { anim: spec.pmd, frames: beside(species.anims[spec.pmd], spec.ticks.length, spec.hit) };
    return buildPose(name, { ...spec, pmd }, { poses: look, ...sprite });
  });
  writeLooks([{ dex: `${dex}s`, built, species }, ...(noShiny ? [] : [{ dex: `${dex}s`, shiny: true, built, colours: SHINY, species }])], table);
  if (!colours) console.log(built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
}
