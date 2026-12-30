// Builds the poses Purrloin has for its basic attacks and its own looks of moves (engine patch 110-purrloin-moves) from XxAlexsmashxX's
// Smash-style sheet "Purrloin" (deviantart.com/xxalexsmashxx; kept in docs/smash). It keeps its PMD sheets for everything else; the engine
// adds these poses to them as it loads them (engine patch 25-sheet-art). How to do the same for another Pokémon:
// docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/0509s/<Pose>.png and its markers in public/baked2/0509s.json; the same in public/baked2/shiny
//   the poses' table: public/adventure/anims.json, 0509s
//
// How the poses are laid out and baked: smash-poses.js. The sheet draws Purrloin 31 px tall, PMD 24: every pose is cut down by one SCALE,
// so that it neither swells nor shrinks as it goes from one to the other (tests/sprites/smash-poses.test.js), and takes PMD's colours. What
// its claws and its tail leave in the air stays in the poses that strike with them, without an outline; every other effect is left out: the
// engine draws them (purrloin-smash-fx.js). The head marker is at its mouth, the hands' at the paw, or the tail, it strikes with.
//
// Run from the repository root: node tools/sprites/purrloin-smash.js   (it writes all of the above again each time)
const { beside, buildPose, cutPose, drawSmall, pmdSprite, smashSheet, smearOf, trunk, writeLooks } = require('./smash-poses');

const SCALE = 0.8;
/** How much a pixel of a line within the body counts as the frame is made smaller. */
const LINE_WEIGHT = 0.5;

// The sheet's colours to PMD Purrloin's
const BLACK = '0,0,0', FUR = '148,103,205', SHADE = '115,82,177', DARK = '87,63,105', CREAM = '255,222,172', CREAM_SHADE = '197,167,164', PINK = '216,112,152', ROSE = '168,92,121', EYE = '8,184,96', WHITE = '255,255,255'; // prettier-ignore
const COLOURS = {
  '0,0,0': BLACK, '123,82,123': FUR, '98,57,106': SHADE, '57,24,65': DARK, '98,57,65': DARK, '246,238,197': CREAM, '222,205,139': CREAM, '180,164,123': CREAM_SHADE,
  '222,115,156': PINK, '185,89,126': ROSE, '163,70,106': ROSE, '255,171,204': PINK, '148,255,189': EYE, '255,255,255': WHITE, '205,216,224': WHITE,
}; // prettier-ignore
/** The violet of its claws' arcs, and of the light round it in SHADE_CLAWS, and the magenta its claws glow in in the anime (episodes 742, 802). */
const GLOW = { '216,141,255': '255,200,255', '182,84,233': '248,108,246', '149,80,233': '222,66,232', '128,53,219': '172,36,206' };
/** What a blow leaves in the air (its own colours are a shade off the body's, so that it is not taken for it): the arcs of its claws and
 *  its tail; the sheet's dark red ones violet, as what is of the dark in the anime. */
const AIR = {
  '123,82,123': '170,128,222', '98,57,106': '134,98,196', '57,24,65': '98,70,150', '255,255,255': '250,250,255', '205,216,224': '214,220,240',
  '215,4,4': '196,96,250', '174,0,0': '150,60,220', '139,5,5': '104,36,172', '72,0,0': '58,18,104', ...GLOW,
}; // prettier-ignore
/** The gold it has stolen. */
const LOOT = Object.fromEntries(['185,146,45', '215,179,82', '141,141,141', '123,93,15', '119,65,8', '189,189,189', '84,43,0'].map((colour) => [colour, colour]));
/** What PMD's colours are in its shiny sheets (which are the same drawings). */
const SHINY = {
  [FUR]: '84,100,138', [SHADE]: '61,78,119', [DARK]: '40,57,95', [CREAM]: '239,237,193', [CREAM_SHADE]: '186,183,119', [PINK]: '173,123,214', [ROSE]: '127,79,166', [EYE]: '154,178,78',
  '170,128,222': '108,126,168', '134,98,196': '76,94,140', '98,70,150': '50,68,110',
}; // prettier-ignore

// The poses, [x, y, w, h] on the sheet, under the sheet's own headings. `base`: the y of the ground under a row, or null: each frame's
// own lowest pixel; `how`: `air`: what a blow leaves in the air is there too; `loot`: so is what it has stolen; `left`: it faces left;
// what it strikes with is what reaches `far`thest forward of it, or highest (`up`); `glows`: violet light is round it, to leave out; `blur`: it spins, without a line round it; `mouth`: where that is, if its face does not tell.
const row = (base, boxes, how) => boxes.map((box) => ({ base: base ?? box[1] + box[3], box, ...how }));
const pick = (frames, order) => order.map((i) => frames[i]);
const off = (up, frames) => frames.map((frame, i) => ({ ...frame, base: frame.base + (Array.isArray(up) ? up[i] : up) }));
/** The frames, those whose numbers are in `which` with `how` too. */
const but = (frames, which, how) => frames.map((frame, i) => (which.includes(i) ? { ...frame, ...how } : frame));
/** A leap leaves the ground and comes down again. */
const arc = (high, frames) => off(frames.map((_, i) => Math.round(Math.sin((i / (frames.length - 1)) * Math.PI) * high)), frames);
const SITS = row(76, [[374, 50, 25, 26], [405, 51, 22, 25], [434, 52, 21, 24], [460, 51, 22, 25], [489, 51, 26, 25], [521, 52, 30, 24], [558, 52, 29, 24], [593, 51, 30, 25], [628, 51, 33, 25], [666, 51, 30, 25], [701, 51, 26, 25], [733, 51, 25, 25]], { left: true }); // "Crouch"
const SPRINT = row(null, [[103, 230, 34, 24], [145, 231, 35, 20], [189, 231, 36, 20], [232, 232, 33, 18], [273, 233, 31, 19], [311, 234, 34, 18]]); // "(Run)"
const JUMP = row(null, [[62, 315, 27, 23], [98, 317, 27, 21], [134, 306, 22, 34], [164, 307, 26, 30], [198, 304, 27, 29], [232, 303, 27, 30], [267, 302, 29, 30], [303, 302, 26, 31], [335, 302, 21, 32]]); // "Jump"
const SPRING = row(null, [[530, 307, 27, 33], [564, 304, 33, 27], [602, 304, 32, 25], [639, 304, 29, 26], [675, 303, 26, 27]]); // beside it
const CLAWS = but(row(428, [[27, 397, 24, 31], [59, 398, 25, 30], [94, 403, 46, 25], [148, 405, 34, 23], [194, 401, 31, 27], [237, 403, 48, 25], [298, 404, 32, 24], [341, 401, 24, 27], [374, 399, 25, 29], [410, 396, 23, 32], [444, 395, 25, 33], [478, 395, 56, 33], [552, 405, 37, 23], [598, 407, 37, 21], [646, 399, 27, 29]]), [2, 5, 11], { air: true }); // "Attacks"
const SHADE_CLAWS = but(row(null, [[29, 493, 28, 32], [65, 494, 27, 28], [101, 493, 42, 28], [152, 495, 42, 25], [203, 496, 36, 25], [250, 495, 50, 25], [310, 495, 43, 28], [362, 496, 25, 27], [398, 494, 27, 30]]), [2, 5], { air: true, glows: true }); // its "(Aerial)"
const HANDS_OUT = row(608, [[37, 577, 20, 31], [68, 579, 28, 29], [107, 580, 30, 28], [149, 583, 21, 25], [180, 581, 37, 27], [229, 581, 37, 27], [274, 580, 27, 28], [310, 579, 29, 29]]); // "Left/Right Smash", "Grab"
const SPUN_CLAW = row(697, [[34, 669, 27, 28], [69, 672, 30, 25], [107, 673, 30, 24], [149, 667, 41, 30], [200, 664, 42, 32], [253, 663, 26, 32], [303, 670, 21, 27]]); // "(Tilt)"
const LOW_SCOOP = row(698, [[409, 675, 31, 23], [450, 681, 31, 17], [491, 681, 36, 16], [536, 682, 36, 16], [581, 677, 52, 21], [642, 678, 45, 19], [698, 673, 28, 24], [736, 671, 23, 27], [767, 667, 24, 31]]); // beside it
const STEEL_TAIL = but(row(null, [[29, 764, 18, 36], [58, 769, 23, 28], [92, 769, 31, 26], [135, 747, 37, 43], [184, 744, 51, 41], [244, 758, 41, 46], [298, 758, 35, 42], [353, 759, 28, 33], [406, 759, 26, 27]]), [1, 2, 3, 4, 5, 6], { air: true }); // its "(Aerial)"
const DARK_TAIL = but(row(null, [[1338, 1133, 18, 36], [1367, 1138, 23, 28], [1401, 1138, 31, 26], [1444, 1116, 37, 43], [1493, 1113, 51, 41], [1553, 1127, 41, 46], [1607, 1127, 35, 42], [1662, 1128, 28, 33], [1715, 1128, 26, 27]]), [2, 3, 4, 5, 6], { air: true }); // on the right, without heading
const RED_TAIL = row(null, [[26, 835, 27, 27], [62, 836, 22, 31], [118, 835, 21, 27], [165, 836, 27, 26], [210, 834, 24, 27], [241, 833, 27, 30]]); // under STEEL_TAIL
const TAIL_ARCH = but(row(966, [[29, 943, 26, 23], [65, 949, 32, 17], [107, 948, 34, 18], [153, 947, 34, 19], [196, 911, 50, 55], [258, 934, 38, 32], [308, 951, 39, 15], [357, 949, 34, 17], [403, 943, 28, 23], [443, 936, 19, 30]]), [4, 5], { air: true }); // "Up + A"
const WHIRL = but(row(null, [[26, 1034, 31, 21], [68, 1039, 29, 16], [111, 1040, 31, 15], [206, 1028, 23, 23], [243, 1023, 26, 27], [279, 1028, 23, 23], [311, 1024, 28, 29], [352, 1027, 23, 23], [385, 1027, 27, 26], [423, 1028, 23, 23], [458, 1024, 29, 28], [496, 1024, 23, 30], [529, 1023, 26, 30], [564, 1023, 24, 31]]), [4, 6, 8, 10], { blur: true }); // "(Up Tilt)"
const LANDS = row(1055, [[653, 1036, 53, 19], [719, 1033, 31, 22], [780, 1037, 56, 18], [850, 1039, 34, 16], [912, 1028, 27, 27]]); // beside it
const YOWL = row(null, [[27, 1123, 21, 32], [64, 1125, 16, 37], [96, 1126, 17, 32], [134, 1126, 22, 36], [181, 1128, 21, 35], [235, 1125, 25, 34], [300, 1120, 45, 37], [368, 1123, 25, 34]]); // its "(Aerial)"
const SWEEP = but(row(1234, [[32, 1209, 30, 25], [72, 1207, 32, 27], [115, 1202, 32, 32], [159, 1212, 26, 22], [196, 1209, 52, 25], [260, 1207, 34, 27], [305, 1204, 26, 30], [345, 1207, 17, 27], [376, 1210, 43, 24], [433, 1210, 21, 24], [469, 1205, 27, 27], [505, 1203, 21, 29], [540, 1202, 23, 31], [573, 1211, 31, 23], [613, 1207, 30, 27]]), [3, 4, 5, 8, 9], { air: true }); // "Down + A"
const KICK_BACK = row(1318, [[34, 1293, 25, 25], [73, 1294, 33, 24], [120, 1293, 32, 25], [177, 1293, 24, 25], [232, 1292, 27, 26]]); // "(Down Tilt)"
const TURNS_GREEN = row(null, [[33, 1367, 14, 33], [57, 1368, 20, 29], [370, 1378, 26, 19], [410, 1373, 24, 28], [447, 1379, 25, 17], [486, 1370, 18, 28]]); // its "(Aerial)"
const CALL = row(1474, [[29, 1444, 30, 30], [73, 1445, 29, 29], [117, 1440, 51, 34], [181, 1442, 52, 32], [244, 1449, 41, 25], [317, 1448, 34, 26], [378, 1447, 29, 27]]); // "B"
const JAB = row(1712, [[244, 1688, 53, 24], [308, 1688, 40, 24], [356, 1688, 36, 24], [401, 1689, 36, 23], [447, 1690, 33, 22], [490, 1689, 30, 23], [572, 1689, 30, 23], [610, 1685, 24, 27]]); // "B + Left/Right"
const SNEAK = row(855, [[1461, 823, 19, 32], [1489, 828, 28, 27], [1530, 831, 32, 24], [1572, 831, 31, 24]]); // on the right, how that starts
const WIGGLE = row(1777, [[23, 1754, 28, 23], [63, 1756, 24, 21], [98, 1757, 26, 20], [136, 1757, 24, 20], [170, 1756, 22, 21], [203, 1756, 25, 21], [239, 1755, 23, 22], [273, 1753, 21, 24]]); // "B + Up"
const POUNCE = row(null, [[306, 1749, 30, 32], [342, 1745, 33, 38], [383, 1747, 33, 35], [424, 1747, 28, 39], [494, 1747, 33, 32], [533, 1745, 27, 25]]); // beside it
const LEAPS_OFF = row(null, [[976, 1750, 30, 29], [1017, 1741, 27, 39], [1055, 1746, 23, 38], [1093, 1746, 20, 40], [1157, 1746, 24, 39], [1191, 1748, 25, 31], [1228, 1747, 25, 27], [1264, 1745, 25, 30]]); // beside that
const PLEAD = row(1849, [[22, 1818, 21, 31], [60, 1819, 19, 30], [93, 1819, 27, 30], [130, 1818, 31, 31], [172, 1817, 29, 32], [211, 1819, 27, 30], [245, 1820, 24, 29], [279, 1820, 23, 29], [308, 1818, 27, 31], [341, 1818, 27, 31], [375, 1818, 29, 31], [412, 1818, 28, 31]]); // "B + Down"
const HEART = row(1849, [[710, 1814, 22, 35], [754, 1813, 22, 36], [799, 1811, 21, 38], [839, 1818, 23, 31], [885, 1817, 22, 32], [961, 1818, 21, 31], [999, 1818, 22, 31], [1035, 1819, 22, 30]]); // beside it, without the heart it holds
const HURT = row(null, [[25, 1925, 35, 23], [71, 1928, 29, 19], [220, 1925, 24, 21], [254, 1922, 22, 24], [285, 1915, 21, 26], [315, 1915, 24, 23], [351, 1916, 28, 23], [390, 1922, 31, 21], [432, 1919, 30, 25], [476, 1915, 22, 32]]); // "Damage"
const ROLL = row(null, [[24, 1997, 30, 27], [64, 1998, 30, 25], [103, 2003, 23, 24], [136, 2004, 34, 23], [179, 2005, 37, 17], [226, 2002, 30, 22], [263, 1998, 20, 27]], { left: true }); // "(Rolling)"
const GUARD = row(null, [[333, 2003, 27, 26], [342, 2055, 21, 29]]); // "Shield"
const WEEP = row(2089, [[410, 2060, 24, 29], [627, 2066, 54, 23], [701, 2064, 56, 25], [771, 2063, 32, 26], [830, 2063, 31, 26], [886, 2063, 30, 26], [939, 2063, 30, 26], [977, 2063, 29, 26], [1013, 2061, 25, 28]]); // "Parry"
const WINK = row(2367, [[22, 2337, 22, 30], [59, 2337, 21, 30], [98, 2337, 23, 30], [140, 2336, 22, 31], [184, 2335, 22, 32], [224, 2339, 28, 28], [266, 2333, 28, 34], [310, 2335, 30, 32], [357, 2332, 28, 35], [406, 2331, 26, 36], [455, 2335, 23, 32], [498, 2336, 25, 31]]); // "Taunt"
const HOLDS_LOOT = row(2426, [[21, 2396, 29, 30], [58, 2396, 29, 30], [97, 2396, 28, 30], [139, 2395, 32, 31], [183, 2394, 27, 32], [223, 2398, 28, 28], [265, 2392, 28, 34], [309, 2394, 30, 32], [356, 2391, 28, 35], [403, 2390, 28, 36], [453, 2394, 24, 32], [497, 2395, 25, 31]], { loot: true }); // under it
const GROOM = row(2483, [[27, 2454, 18, 29], [53, 2457, 25, 26], [87, 2459, 21, 24], [116, 2459, 23, 24], [152, 2463, 24, 20], [195, 2462, 25, 21], [237, 2461, 19, 22]], { left: true }); // under that

// Each pose sheet the engine gets (buildPose in smash-poses.js); `pmd`: the PMD sprite's anim its rows not drawn on the sheet show, its
// blow on the pose's; without it they show the pose from the side. The basic attacks' hits are in patch 110.
const FAR = { far: true }, UP = { up: true }; // prettier-ignore
const POSES = {
  // basic attacks and quick moves
  PawSwipe: { side: but(pick(CLAWS, [0, 1, 2, 3]), [2], FAR), ticks: [3, 4, 5, 4], hit: 2, pmd: 'Strike' },
  BackSwipe: { side: but(pick(CLAWS, [4, 5, 6, 7]), [1], FAR), ticks: [4, 5, 4, 3], hit: 1, pmd: 'Strike' },
  HighRake: { side: but(pick(CLAWS, [8, 9, 10, 11, 12, 13, 14]), [1, 2], UP), ticks: [3, 3, 3, 5, 3, 4, 3], hit: 3, pmd: 'Strike' },
  TurnClaw: { side: but(but(SPUN_CLAW, [3, 4], { air: true }), [3], FAR), ticks: [3, 3, 4, 4, 4, 3, 3], hit: 3, pmd: 'Strike' },
  LowScoop: { side: but(LOW_SCOOP, [4, 5], { air: true, ...FAR }), ticks: [3, 3, 4, 4, 4, 4, 3, 3, 3], hit: 4, pmd: 'Strike' },
  TailFlip: { side: but(off([0, 6, 10, 14, 14, 10, 6, 3, 0], DARK_TAIL), [3, 4], UP), ticks: [3, 3, 3, 3, 4, 3, 3, 3, 3], hit: 4, pmd: 'Swing' },
  TailLash: { side: but(off([0, 2, 6, 6, 3, 0], RED_TAIL), [2, 3], { back: true }), ticks: [4, 4, 5, 4, 3, 3], hit: 2, turned: true, pmd: 'Swing' },
  TailArch: { side: but(TAIL_ARCH, [3, 4], UP), ticks: [3, 3, 3, 3, 4, 3, 3, 3, 3, 3], hit: 4, pmd: 'Swing' },
  TailWhirl: { side: off([0, 0, 0, 6, 9, 11, 12, 12, 10, 8, 6, 4, 2, 0], WHIRL), ticks: [3, 3, 3, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3], hit: 4, pmd: 'Rotate' },
  DuskSweep: { side: but(pick(SWEEP, [2, 3, 4, 5, 6, 7, 8, 9, 10, 12]), [2, 6], FAR), ticks: [3, 3, 4, 3, 3, 3, 4, 3, 3, 3], hit: 2, pmd: 'Swing' },
  JabClaw: { side: but([SNEAK[2], ...pick(JAB, [0, 1, 2, 3, 6])], [1], FAR), ticks: [3, 5, 4, 3, 3, 3], hit: 1, pmd: 'Strike' },
  RollsBy: { side: pick(ROLL, [1, 2, 3, 4, 5, 6]), ticks: [2, 3, 3, 3, 3, 2], pmd: 'Rotate' },
  Sprints: { side: SPRINT, ticks: [2, 2, 2, 2, 2, 2], pmd: 'Walk' },
  // its moves
  ShadeClaw: { side: but(off([4, 6, 6, 5, 5, 4, 2, 0], pick(SHADE_CLAWS, [0, 1, 2, 3, 4, 5, 6, 7])), [2, 5], FAR), ticks: [4, 5, 4, 4, 4, 5, 4, 4], hit: 2, pmd: 'Strike' },
  SteelTail: { side: but(off([0, 6, 10, 14, 14, 10, 6, 3, 0], STEEL_TAIL), [3, 4], UP), ticks: [4, 4, 3, 3, 4, 4, 3, 3, 3], hit: 4, pmd: 'Swing' },
  HandsOut: { side: but(HANDS_OUT, [4, 5], FAR), ticks: [3, 4, 4, 4, 6, 4, 4, 3], hit: 4, pmd: 'Attack' },
  Weeps: { side: WEEP, ticks: [5, 4, 4, 5, 5, 5, 5, 5, 4], pmd: 'Charge' },
  KicksSand: { side: but(KICK_BACK, [2, 3], FAR), ticks: [4, 5, 5, 5, 4], hit: 2, pmd: 'Swing' },
  TurnsGreen: { side: off([0, 4, 6, 8, 6, 0], TURNS_GREEN), ticks: [4, 5, 3, 3, 3, 4], pmd: 'Rotate' },
  CallsOut: { side: CALL, ticks: [6, 6, 5, 5, 5, 5, 4], hit: 2, pmd: 'Charge' },
  Stalks: { side: [TAIL_ARCH[0], TAIL_ARCH[1], WHIRL[1], WHIRL[2]], ticks: [5, 5, 5, 5], pmd: 'Charge' },
  Sneaks: { side: SNEAK, ticks: [4, 4, 4, 4], pmd: 'Charge' },
  Wiggles: { side: WIGGLE, ticks: [4, 4, 4, 4, 4, 4, 4, 4], pmd: 'Charge' },
  Pounces: { side: arc(6, POUNCE), ticks: [3, 4, 4, 4, 4, 4], hit: 3, pmd: 'Hop' },
  LeapsOff: { side: arc(6, LEAPS_OFF), ticks: [3, 3, 3, 3, 3, 3, 3, 3], pmd: 'Hop' },
  Springs: { side: arc(6, SPRING), ticks: [3, 3, 3, 3, 3], pmd: 'Hop' },
  LeapsUp: { side: [JUMP[1], ...arc(6, pick(JUMP, [2, 3, 4, 5, 6, 7]))], ticks: [4, 3, 3, 3, 3, 3, 3], pmd: 'Hop' },
  LandsLow: { side: LANDS, ticks: [5, 5, 5, 4, 4], pmd: 'Hurt' },
  Yowls: { side: off([0, 0, 0, 3, 5, 4, 2, 0], YOWL), ticks: [4, 4, 4, 5, 5, 5, 4, 4], hit: 3, pmd: 'Shoot' },
  Tumbles: { side: arc(8, pick(HURT, [2, 3, 4, 5, 6, 7, 8])), ticks: [3, 3, 3, 3, 3, 3, 3], pmd: 'Rotate' },
  Reels: { side: pick(HURT, [0, 1, 0]), ticks: [4, 6, 4], pmd: 'Hurt' },
  GuardPaws: { side: GUARD, ticks: [6, 6], pmd: 'Hurt' },
  Sways: { side: pick(PLEAD, [0, 2, 3, 4, 5]), ticks: [6, 6, 6, 6, 6], pmd: 'Charge' }, // (Attract, patch 103, asks for it and BlowsKiss by name)
  BlowsKiss: { side: pick(WINK, [1, 5, 6, 7, 8]), ticks: [5, 6, 5, 6, 6], hit: 3, pmd: 'Shoot' },
  PawOut: { side: pick(PLEAD, [6, 7, 8, 9, 10, 11]), ticks: [5, 5, 5, 5, 5, 5], pmd: 'Charge' },
  Struts: { side: HEART, ticks: [5, 5, 5, 5, 5, 5, 5, 5], pmd: 'Charge' },
  Giggles: { side: pick(WINK, [0, 1, 2, 3, 4, 11]), ticks: [5, 5, 5, 5, 5, 5], pmd: 'Charge' },
  ShowsLoot: { side: HOLDS_LOOT, ticks: [5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5] },
  SitsPretty: { side: pick(SITS, [1, 3, 5, 6, 8, 9, 10]), ticks: [5, 5, 5, 5, 5, 5, 5], pmd: 'Idle' },
  Grooms: { side: GROOM, ticks: [5, 5, 6, 7, 8, 8, 6], pmd: 'Charge' },
  Win: { side: pick(HOLDS_LOOT, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]), ticks: [6, 6, 6, 6, 6, 7, 6, 6, 6, 6, 60] },
}; // prettier-ignore

const numbers = (colour) => colour.split(',').map(Number);
const img = smashSheet('purrloin_sprite_sheet_credits_desc_by_xxalexsmashxx_dkvw0ou.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0), AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // prettier-ignore
/** The light on its claws and round its tail: white, on the outside of the body's line. */
const GLINTS = ['255,255,255', '205,216,224'];

/** The pixels of a frame as 'r,g,b' of the sheet, but for what is not its body, and the pieces that do not hang together with it: the drawing with the most of the black line (where there is none: the largest). */
function cutOut({ box: [x0, y0, w, h], air, loot, glows }) {
  const known = { ...COLOURS, ...(air && AIR), ...(loot && LOOT) };
  const px = Array.from({ length: w * h }, (_, i) => at(x0 + (i % w), y0 + Math.floor(i / w))).map((colour) => (known[colour] && !(glows && GLOW[colour]) ? colour : null)); // prettier-ignore
  const get = (x, y) => px[y * w + x] || BACKGROUND;
  if (!air) for (const key of smearOf({ box: [0, 0, w, h], smear: GLINTS }, get, BACKGROUND)) (([x, y]) => (px[y * w + x] = null))(key.split(',').map(Number)); // prettier-ignore
  const rest = new Set(px.keys().filter((i) => px[i]));
  let largest = [], most = 0;
  for (const start of rest) {
    const part = [start];
    rest.delete(start);
    for (const i of part)
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((i % w) + dx >= 0 && (i % w) + dx < w && rest.delete(i + dy * w + dx)) part.push(i + dy * w + dx); // prettier-ignore
    const weight = part.reduce((sum, i) => sum + (px[i] === '0,0,0' ? 100 : 1), 0);
    if (weight > most) (largest = part), (most = weight);
  }
  const own = new Set(largest);
  return px.map((colour, i) => (own.has(i) || (air && AIR[colour]) ? colour : null));
}

const FACE = new Set(['222,115,156', '185,89,126', '148,255,189']);
/** A frame PMD's size and in its colours, as a picture of its own with 1 px round it (drawSmall), and its mouth there, [x, y]. */
function drawing(frame) {
  const { box, air: hasAir, blur, left } = frame, [, , w, h] = box, px = cutOut(frame), get = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? px[y * w + x] : null); // prettier-ignore
  const smear = hasAir ? smearOf({ box: [0, 0, w, h], smear: Object.keys(AIR) }, (x, y) => get(x, y) || BACKGROUND, BACKGROUND) : new Set();
  const isAir = (x, y) => smear.has(`${x},${y}`);
  const isEdge = (x, y) => !blur && COLOURS[get(x, y)] === BLACK && AROUND.some(([dx, dy]) => !get(x + dx, y + dy) || isAir(x + dx, y + dy));
  const colourAt = (x, y) => (!get(x, y) || isEdge(x, y) ? null : isAir(x, y) ? AIR[get(x, y)] : COLOURS[get(x, y)] || AIR[get(x, y)] || LOOT[get(x, y)]);
  const face = px.flatMap((colour, i) => (FACE.has(colour) && !isAir(i % w, Math.floor(i / w)) ? [[i % w, Math.floor(i / w)]] : [])); // prettier-ignore
  const middle = face.length ? [0, 1].map((n) => face.reduce((sum, p) => sum + p[n], 0) / face.length) : [w * (left ? 0.3 : 0.7), h * 0.35];
  const mouth = frame.mouth || [middle[0] + (left ? -2 : 2), middle[1] + 4];
  return { small: drawSmall({ w, h, scale: SCALE, colourAt, isEdge, lineWeight: LINE_WEIGHT }), mouth: mouth.map((v) => v * SCALE + 1) };
}

/** The poses of a row of the sheet, PMD's size. */
const BODY = new Set(Object.values(COLOURS));
const posesOf = (frames) =>
  frames.map((frame) => {
    const { small, mouth } = drawing(frame), ahead = frame.left || frame.back ? -1 : 1; // prettier-ignore
    const pose = cutPose({ img: small, toColour: (colour) => colour, isBody: (colour) => BODY.has(colour), head: () => [mouth] }, [0, 0, small.width, small.height], { base: Math.round((frame.base - frame.box[1]) * SCALE) + 2, left: frame.left }); // prettier-ignore
    const points = Array.from(pose.body, (on, i) => on && [i % pose.w, Math.floor(i / pose.w)]).filter(Boolean);
    const [x, y] = points.reduce((best, p) => ((frame.up ? best[1] - p[1] : (p[0] - best[0]) * ahead) > 0 ? p : best));
    return { ...pose, centroid: trunk(pose), ...((frame.far || frame.up || frame.back) && { marks: { rh: { x, y }, lh: { x, y } } }) };
  });

/** `read`, which reads each of its PMD sheets once only: many poses share one. */
const once = (read, kept = new Map()) => (anim) => kept.get(anim) || kept.set(anim, read(anim)).get(anim);
const { species, table, pmdSheet, pmdMarkers } = pmdSprite('0509');
const look = { poses: posesOf, table, pmdSheet: once(pmdSheet), pmdMarkers: once(pmdMarkers) };
const built = Object.entries(POSES).map(([name, spec]) => {
  const pmd = typeof spec.pmd === 'string' ? { anim: spec.pmd, frames: beside(species.anims[spec.pmd], spec.ticks.length, spec.hit) } : spec.pmd; // prettier-ignore
  return buildPose(name, { ...spec, pmd }, look);
});
const colours = new Map(Object.entries(SHINY).map(([colour, to]) => [colour, numbers(to)]));
writeLooks([{ dex: '0509s', built, species }, { dex: '0509s', shiny: true, built, colours, species }]); // prettier-ignore
console.log(built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
