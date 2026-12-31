// Builds the poses Machamp has for its basic attacks and its own looks of moves (engine patch 116-machamp-moves) from XxAlexsmashxX's
// Smash-style sheets "Machamp" and "Machamp - New movements" (deviantart.com/xxalexsmashxx; kept in docs/smash). It keeps its PMD
// sheets for everything else; the engine adds these poses to them as it loads them (engine patch 25-sheet-art). How to do the same for
// another Pokémon: docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/0068s/<Pose>.png and its markers in public/baked2/0068s.json; the same in public/baked2/shiny
//   the poses' tables: public/assets/sprites/anims.json
//
// How the poses are laid out and baked: smash-poses.js. The sheets draw Machamp 53 px tall, PMD 31: every pose is cut down by one SCALE,
// so that it neither swells nor shrinks as it goes from one to the other (tests/sprites/smash-poses.test.js), and takes PMD's colours. What
// its arms and feet leave in the air stays in the poses, paler and without an outline; the light on its fists, the fists that fly round it
// and its rock are left out: the engine draws them (machamp-smash-fx.js). The head marker is at its mouth, the hands' at the fist or the
// foot it strikes with.
//
// Run from the repository root: node tools/sprites/machamp-smash.js   (it writes all of the above again each time)
const { bakedSprite, beside, buildPose, cutPose, drawSmall, smashSheet, trunk, writeLooks } = require('./smash-poses');

const SCALE = 0.62, SITE = 'public/assets/sprites/anims.json'; // prettier-ignore
/** How much a pixel of a line within the body counts as the frame is made smaller. */
const LINE_WEIGHT = 0.42;

// The sheets' colours to PMD Machamp's
const BLACK = '0,0,0', LIGHT = '215,231,223', HALF = '183,207,207', MIDDLE = '143,175,183', DARK = '71,135,111', TRUNKS = '31,31,39', CREST = '255,231,159', GOLD = '215,167,0', BRONZE = '167,95,31', EYE = '159,0,0', MOUTH = '255,87,15', WHITE = '255,255,255'; // prettier-ignore
const COLOURS = {
  '0,0,0': BLACK, '8,8,8': BLACK, '5,5,5': BLACK, '198,215,222': LIGHT, '165,182,181': HALF, '132,142,148': MIDDLE, '66,81,99': DARK,
  '23,23,23': TRUNKS, '26,26,26': TRUNKS, '41,41,41': TRUNKS, '34,41,51': TRUNKS, '247,239,156': CREST, '206,199,99': CREST, '173,158,66': GOLD, '132,113,41': BRONZE, '121,113,62': BRONZE,
  '189,0,0': EYE, '138,0,0': EYE, '255,255,255': WHITE, '247,247,247': WHITE, '95,103,178': DARK, '10,78,203': DARK,
}; // prettier-ignore
/** The red it turns for its Final Smash, as its own grey. */
const FROM_RED = { '243,138,120': '198,215,222', '239,68,40': '165,182,181', '174,39,19': '132,142,148', '97,26,20': '66,81,99' }; // prettier-ignore
/** The light round its fists. */
const LIGHTS = new Set(['253,168,64', '215,124,11', '161,93,6']);
/** What a blow leaves in the air. */
const AIR = { '198,215,222': '236,244,244', '165,182,181': '214,226,230', '132,142,148': '188,204,212', '66,81,99': '150,172,184', '255,255,255': '250,252,252' }; // prettier-ignore
/** What PMD's colours are in its shiny sheets (which are the same drawings), and what lies between them. */
const SHINY = { [LIGHT]: '176,208,96', [HALF]: '156,192,64', [MIDDLE]: '136,176,32', [DARK]: '80,128,0', [CREST]: '248,224,152', '236,244,244': '222,238,170', '214,226,230': '204,226,140', '188,204,212': '184,212,110', '150,172,184': '152,184,80' }; // prettier-ignore

// The poses, [x, y, w, h], under the sheets' own headings; `base`: the y of the ground under a row, or null: each frame's own lowest pixel;
// `how`: `new`: on the second sheet; `air`: what a blow leaves in the air is there too, within these [left, top, right, bottom] of the box;
// `fast`: its arms are a blur, whose loose streaks go; `lit`: the rim of light round its fists becomes their line; `without`: parts of the
// box that are not its own; `by`: how much larger the sheet draws it than elsewhere; `foot`: it strikes with its foot, or its fist, that
// reaches farthest; `up`: with what it holds highest; `red`: it has turned red.
const row = (base, boxes, how) => boxes.map((box) => ({ base: base ?? box[1] + box[3], box, ...how }));
const pick = (frames, order) => order.map((i) => frames[i]);
const off = (up, frames) => frames.map((frame, i) => ({ ...frame, base: frame.base + (Array.isArray(up) ? up[i] : up) }));
/** The frames, those whose numbers are in `which` with `how` too. */
const but = (frames, which, how) => frames.map((frame, i) => (which.includes(i) ? { ...frame, ...how } : frame));
const fast = (frames, which) => but(frames, which, { fast: true });
const FAR = { foot: true }, NEW = { new: true }; // prettier-ignore
const RUN = row(176, [[34, 124, 43, 51], [91, 128, 52, 47], [162, 127, 36, 49], [214, 125, 41, 50], [270, 125, 51, 51], [333, 125, 36, 50]]); // "Running"
const JUMP = row(null, [[33, 211, 44, 51], [81, 209, 49, 48], [135, 202, 49, 57], [187, 202, 45, 61], [235, 229, 46, 37]]); // "Jump", "Landing"
const JABS = fast(row(431, [[26, 380, 49, 51], [81, 380, 45, 51], [143, 382, 58, 49], [205, 382, 58, 49], [266, 382, 57, 49], [332, 375, 44, 56], [386, 379, 44, 51], [444, 381, 61, 48], [513, 381, 61, 48], [579, 381, 57, 48]], FAR), [1, 2, 6, 7]); // "Attacks"
const AIR_PUNCH = fast(row(null, [[30, 466, 36, 61], [78, 470, 32, 57], [136, 472, 49, 56], [205, 472, 49, 56]], FAR), [1, 2]); // their "(Aerial)"
const LEAN_KICK = row(null, [[27, 573, 44, 51], [82, 573, 37, 46], [130, 575, 53, 38], [195, 575, 66, 37], [270, 571, 49, 51], [326, 573, 49, 57], [377, 592, 46, 37]], FAR); // "Left/Right Smash"
const STEP = fast(row(724, [[28, 672, 49, 51], [84, 671, 54, 49], [141, 675, 54, 44], [199, 672, 45, 51], [261, 674, 58, 49], [323, 674, 58, 49], [384, 674, 57, 49], [449, 669, 42, 54], [499, 670, 42, 53]], FAR), [1, 3, 4]); // "(Tilt)"
const HOP_KICK = row(null, [[26, 756, 49, 48], [94, 765, 53, 38], [159, 765, 66, 37]], FAR); // its "(Aerial)"
const LIT_FIST = row(971, [[40, 919, 43, 52], [86, 897, 45, 74], [136, 899, 47, 72], [188, 900, 31, 71], [223, 919, 43, 52], [270, 918, 42, 53]], { up: true, lit: true }); // "Up + A"
const RISING_FIST = but(but(row(1074, [[41, 1022, 41, 52], [87, 1002, 45, 72], [137, 1004, 47, 70], [189, 1005, 30, 69], [223, 1020, 44, 54], [272, 1020, 42, 54]], { up: true }), [1], { air: [[27, 0, 45, 26], [39, 26, 45, 52], [34, 41, 45, 52]] }), [2], { air: [[27, 0, 47, 70]] }); // "(Up Tilt)"
const ARMS_UP = row(null, [[41, 1103, 39, 67], [89, 1103, 39, 67]], { up: true }); // its "(Aerial)"
const DIVE = row(null, [[52, 1212, 44, 51], [112, 1214, 62, 43]], FAR); // "Down + A"
const LOW_KICK = row(null, [[39, 1290, 53, 38], [104, 1290, 66, 37]], FAR); // "(Down Tilt)"
const STAMP = row(null, [[41, 1368, 37, 46], [84, 1362, 34, 55], [123, 1362, 34, 54], [165, 1368, 37, 46]]); // its "(Aerial)"
const LIT = fast(row(1496, [[43, 1443, 42, 53], [94, 1442, 43, 54], [146, 1443, 47, 53], [206, 1444, 43, 51], [256, 1447, 61, 49], [322, 1447, 64, 49], [392, 1443, 42, 53]], { ...FAR, lit: true }), [3, 4]); // "B"
const CHOP_RUN = fast(row(1586, [[39, 1535, 49, 51], [93, 1507, 71, 75], [160, 1507, 68, 76], [235, 1535, 49, 51]], FAR), [1, 2]); // "B + Left/Right"
const LIFT = fast(row(1746, [[43, 1709, 46, 37], [95, 1693, 42, 53], [143, 1686, 46, 60], [198, 1695, 43, 51], [248, 1697, 61, 49], [314, 1697, 64, 49], [384, 1693, 42, 53]], FAR), [3, 4]), HOLDS_UP = row(1759, [[1048, 1699, 53, 60]]); // "B + Down"
const HURT = row(1840, [[42, 1786, 45, 54], [95, 1787, 49, 53], [158, 1826, 64, 14]]); // "Damage"
const BALL = row(null, [[47, 1881, 22, 25], [76, 1884, 25, 22], [108, 1881, 22, 25], [135, 1884, 25, 22]], { blur: true, by: 1.3 }); // "(Rolling)", drawn too small there for a body curled up
const GUARD = row(null, [[217, 1875, 62, 62]], { by: 0.8 }), FALLS = row(null, [[309, 1896, 45, 61]]), GRAB = row(null, [[459, 1904, 51, 50]], FAR); // "(Guarding)", "fall", "grab"
const FISTS_HIGH = row(2206, [[48, 2153, 42, 53], [104, 2146, 46, 60]]); // "Taunt"
const WIN = row(null, [[45, 2235, 62, 62]], { by: 0.8 }), KNEELS = row(null, [[189, 2237, 46, 37], [245, 2238, 46, 36]]); // "Win", "Lose"
const STORM = row(2456, [[41, 2401, 66, 55], [141, 2401, 65, 55], [230, 2401, 44, 55], [320, 2401, 65, 55], [411, 2401, 72, 55]], { red: true, fast: true, without: [[34, 0, 72, 44], [0, 0, 12, 42]] }); // "(Final Smash)"
const READY = row(88, [[18, 28, 48, 60], [72, 28, 50, 60], [126, 30, 50, 58], [180, 28, 50, 60]], NEW);
const LEAP_CHOP = but(but(but(row(null, [[17, 108, 44, 67], [82, 111, 54, 65], [153, 115, 53, 63], [221, 116, 55, 62], [294, 126, 45, 52], [362, 126, 52, 50]], { ...NEW, ...FAR }), [1], { air: [[32, 0, 54, 12]] }), [2], { air: [[42, 0, 53, 40], [34, 37, 53, 63], [26, 57, 53, 63]] }), [3], { air: [[43, 18, 55, 62], [37, 42, 55, 62], [12, 58, 55, 62]] });
const RAM = fast(row(255, [[10, 199, 44, 56], [59, 204, 51, 51], [115, 195, 46, 60], [164, 194, 52, 61], [219, 197, 53, 58], [276, 198, 54, 57]], { ...NEW, ...FAR }), [2]);
const FLEX = row(338, [[8, 272, 45, 66], [60, 287, 48, 51], [116, 270, 46, 68], [170, 280, 49, 58]], NEW), POINT = row(337, [[259, 276, 53, 61], [319, 276, 53, 61], [378, 280, 55, 57], [441, 276, 53, 61], [496, 278, 47, 59]], NEW); // prettier-ignore
const SHOW = row(419, [[13, 363, 37, 56], [58, 351, 45, 68], [106, 353, 45, 66], [155, 357, 45, 62]], NEW);
const HOIST = but(row(488, [[10, 432, 46, 56], [62, 436, 54, 52], [121, 434, 51, 54], [180, 434, 38, 54], [227, 437, 36, 51], [267, 429, 39, 59], [308, 427, 43, 61], [353, 420, 45, 68], [398, 415, 53, 73], [455, 440, 34, 48], [497, 441, 34, 47], [539, 432, 37, 56]], { ...NEW, ...FAR }), [8], { air: [[15, 0, 53, 19], [30, 0, 53, 46], [39, 46, 53, 58]] });
const CHOP = but(row(562, [[8, 506, 46, 56], [60, 510, 54, 52], [119, 500, 51, 62], [176, 499, 51, 63], [233, 512, 53, 50], [292, 510, 51, 52]], { ...NEW, ...FAR }), [3], { air: [[24, 0, 51, 11]] });
const OVER = row(634, [[12, 574, 46, 60], [67, 573, 44, 61], [119, 581, 67, 52], [191, 598, 55, 37], [253, 590, 46, 45], [305, 589, 45, 45], [356, 581, 43, 54]], NEW), SITS = row(null, [[441, 580, 49, 47]], NEW); // prettier-ignore
const CHARGE = row(711, [[11, 655, 48, 56], [67, 655, 51, 56], [127, 654, 50, 57], [185, 653, 47, 58], [239, 653, 49, 58], [294, 656, 53, 55], [357, 655, 48, 56], [412, 652, 45, 59]], { ...NEW, ...FAR }); // "dash or left right B (tackle)"
const RISE = row(null, [[10, 727, 33, 62], [58, 726, 54, 66], [121, 725, 54, 66], [186, 728, 53, 60], [250, 731, 44, 59]], { ...NEW, up: true }); // "new up B"
const CROSS = row(null, [[10, 819, 42, 40], [65, 813, 41, 58], [114, 813, 42, 58], [168, 802, 40, 71], [223, 813, 43, 58], [285, 807, 50, 73], [343, 826, 43, 54]], NEW);
const POUND = row(945, [[12, 889, 44, 56], [59, 888, 44, 57], [108, 895, 45, 50], [151, 891, 49, 54], [196, 891, 43, 54]], NEW); // "earthquake"
const SWEEP = { air: [[44, 5, 65, 32], [0, 23, 21, 30]] };
const COUNTER = but(fast(row(1017, [[13, 961, 37, 56], [56, 959, 43, 58], [104, 960, 55, 57], [165, 960, 59, 57], [231, 960, 52, 57], [291, 963, 65, 54], [364, 961, 65, 56], [435, 963, 57, 54], [499, 960, 51, 57]], { ...NEW, ...FAR }), [4]), [5], SWEEP); // "counter"
const STRAIGHT = row(1088, [[10, 1029, 47, 59], [60, 1031, 55, 57], [122, 1031, 59, 57], [184, 1037, 67, 51], [257, 1037, 70, 51], [333, 1037, 51, 51], [391, 1034, 43, 54]], { ...NEW, ...FAR });
const HOOK = but(fast(row(1159, [[9, 1100, 47, 59], [61, 1102, 55, 57], [122, 1102, 59, 57], [188, 1102, 52, 57], [248, 1105, 65, 54], [321, 1103, 65, 56], [392, 1105, 57, 54], [456, 1102, 51, 57]], { ...NEW, ...FAR }), [3]), [4], SWEEP); // "thunder punch, fire punch, ice punch"
/** A leap leaves the ground and comes down again. */
const arc = (high, frames) => off(frames.map((_, i) => Math.round(Math.sin((i / (frames.length - 1)) * Math.PI) * high)), frames);

// Each pose sheet the engine gets (buildPose in smash-poses.js); `pmd`: the PMD sprite's anim its rows not drawn on the sheet show, its
// blow on the pose's; without it they show the pose from the side. The basic attacks' hits are in patch 116.
const POSES = {
  // basic attacks and quick moves
  OneTwo: { side: pick(JABS, [0, 1, 2, 3, 6, 7, 9]), ticks: [3, 3, 3, 4, 3, 4, 4], hit: 2, pmd: 'Punch' },
  LeapPunch: { side: off([2, 8, 9, 4], AIR_PUNCH), ticks: [4, 3, 4, 5], hit: 2, pmd: 'Punch' },
  LeanKick: { side: off([0, 3, 4, 4, 0], pick(LEAN_KICK, [0, 1, 2, 3, 4])), ticks: [3, 3, 3, 6, 4], hit: 3, pmd: 'Kick' },
  StepPunch: { side: pick(STEP, [0, 1, 2, 3, 4, 5, 8]), ticks: [3, 3, 3, 3, 4, 4, 4], hit: 4, pmd: 'Punch' },
  HopKick: { side: off([4, 8, 6], HOP_KICK), ticks: [4, 4, 6], hit: 2, pmd: 'Kick' },
  RisingFist: { side: RISING_FIST, ticks: [4, 3, 4, 5, 3, 4], hit: 1, pmd: 'Swing' },
  DiveSlam: { side: [...off([4, 12, 12], [ARMS_UP[0], ARMS_UP[1], DIVE[1]]), JUMP[4], JUMP[4]], ticks: [4, 4, 4, 6, 4], hit: 3, pmd: 'Hop' },
  LowSpin: { side: pick(LOW_KICK, [0, 1, 1, 0]), ticks: [4, 3, 5, 4], hit: 1, pmd: 'Kick' },
  FootStamp: { side: off([4, 12, 3, 2], STAMP), ticks: [4, 5, 5, 3], hit: 2, pmd: 'Hop' },
  LeapChop: { side: off([2, 8, 6, 2, 0, 0], LEAP_CHOP), ticks: [4, 4, 3, 4, 4, 4], hit: 2, pmd: 'Swing' },
  ShoulderRam: { side: RAM, ticks: [4, 4, 3, 5, 4, 4], hit: 3, pmd: 'Attack' },
  HandChop: { side: CHOP, ticks: [4, 5, 4, 3, 5, 4], hit: 3, pmd: 'Swing' },
  Straight: { side: STRAIGHT, ticks: [3, 3, 4, 3, 6, 3, 3], hit: 3, pmd: 'Punch' },
  WideHook: { side: HOOK, ticks: [3, 3, 4, 3, 4, 5, 3, 3], hit: 4, pmd: 'Punch' },
  RollsUp: { side: off(2, BALL), ticks: [2, 2, 2, 2], pmd: 'Rotate' },
  Barrels: { side: CHARGE, ticks: [3, 3, 3, 3, 3, 3, 3, 3], pmd: { anim: 'Walk', frames: [0, 0, 1, 1, 2, 2, 3, 3] } },
  Sprints: { side: RUN, ticks: [3, 3, 3, 3, 3, 3], pmd: { anim: 'Walk', frames: [0, 1, 1, 2, 3, 3] } },
  // its moves
  ReadyArms: { side: READY, ticks: [6, 6, 6, 6], pmd: 'Idle' },
  Flexes: { side: FLEX, ticks: [8, 7, 8, 8], pmd: { anim: 'Charge', frames: [0, 2, 4, 6] } },
  ShowsOff: { side: SHOW, ticks: [6, 7, 7, 7], pmd: { anim: 'Charge', frames: [0, 2, 4, 6] } },
  PointsOut: { side: POINT, ticks: [6, 5, 6, 5, 5], pmd: { anim: 'Charge', frames: [0, 2, 4, 6, 8] } },
  FistsLit: { side: [...pick(LIT, [0, 1, 2, 2])], ticks: [5, 5, 4, 4], pmd: { anim: 'Charge', frames: [0, 2, 4, 6] } },
  LitPunch: { side: [STEP[3], ...pick(LIT, [4, 5, 6])], ticks: [3, 3, 7, 5], hit: 1, pmd: 'Punch' },
  LitUppercut: { side: LIT_FIST, ticks: [4, 3, 5, 6, 4, 4], hit: 1, pmd: 'Swing' },
  ChopRun: { side: CHOP_RUN, ticks: [5, 4, 5, 5], hit: 1, pmd: 'Swing' },
  LiftsUp: { side: [LIFT[0], LIFT[0], HOLDS_UP[0], HOLDS_UP[0]], ticks: [6, 6, 6, 6], pmd: { anim: 'Hop', frames: [0, 1, 2, 3] } },
  HurlsRock: { side: [LIFT[2], STEP[3], ...pick(LIFT, [4, 5, 6])], ticks: [5, 3, 3, 7, 5], hit: 2, pmd: 'Punch' },
  Stormy: { side: STORM, ticks: [2, 2, 2, 2, 2], pmd: { anim: 'Punch', frames: [2, 4, 5, 6, 8] } },
  CrossesArms: { side: [CROSS[6], CROSS[4], CROSS[4]], ticks: [5, 7, 7], pmd: { anim: 'Charge', frames: [0, 4, 6] } },
  CrossLeap: { side: off([4, 6], [CROSS[5], CROSS[3]]), ticks: [5, 5], pmd: { anim: 'Hop', frames: [2, 4] } },
  LeapsUp: { side: off([0, 4, 4, 4, 2], RISE), ticks: [4, 5, 5, 4, 4], pmd: { anim: 'Hop', frames: [0, 2, 4, 6, 8] } },
  SeizesIt: { side: pick(HOIST, [0, 1, 2, 3, 4]), ticks: [4, 5, 4, 4, 5], hit: 1, pmd: 'Attack' },
  Hoists: { side: pick(HOIST, [5, 6, 7, 7]), ticks: [4, 5, 6, 6], pmd: { anim: 'Hop', frames: [1, 2, 3, 4] } },
  ThrowsDown: { side: pick(HOIST, [8, 9, 10, 11]), ticks: [4, 6, 6, 5], hit: 0, pmd: { anim: 'Attack', frames: [6, 8, 10, 12] } },
  ThrowsOver: { side: OVER, ticks: [5, 4, 4, 7, 5, 5, 4], hit: 3, pmd: { anim: 'Attack', frames: [0, 2, 4, 6, 8, 10, 12] } },
  PoundsGround: { side: POUND, ticks: [6, 7, 7, 6, 5], hit: 2, pmd: 'Attack' },
  PaysBack: { side: COUNTER, ticks: [3, 4, 4, 4, 3, 4, 6, 4, 5], hit: 5, pmd: 'Punch' },
  GuardArms: { side: [GUARD[0], GUARD[0]], ticks: [6, 6], pmd: { anim: 'Hurt', frames: [0, 0] } },
  Reels: { side: pick(HURT, [0, 1, 0]), ticks: [5, 6, 6], pmd: 'Hurt' },
  FlatOut: { side: [HURT[2], KNEELS[0], KNEELS[1]], ticks: [9, 7, 6], pmd: 'Hurt' },
  FallsDown: { side: off(4, [FALLS[0], SITS[0]]), ticks: [5, 5], pmd: { anim: 'Hop', frames: [5, 7] } },
  Curls: { side: off(4, [CROSS[0], CROSS[0]]), ticks: [5, 5], pmd: { anim: 'Hop', frames: [3, 4] } },
  Grips: { side: [GRAB[0], GRAB[0]], ticks: [5, 5], hit: 0, pmd: { anim: 'Attack', frames: [5, 6] } },
  FistsHigh: { side: pick(FISTS_HIGH, [0, 1, 1]), ticks: [6, 8, 8], pmd: { anim: 'Charge', frames: [0, 4, 6] } },
  Win: { viewer: [...arc(10, pick(JUMP, [0, 1, 2, 3, 4])), FISTS_HIGH[1], FLEX[1], FLEX[2], FLEX[3], WIN[0]], ticks: [4, 4, 4, 4, 6, 10, 9, 10, 12, 60] },
}; // prettier-ignore

const numbers = (colour) => colour.split(',').map(Number);
const SHEETS = ['machamp_sprite_sheet_by_xxalexsmashxx_df4lrtj.png', 'machamp_new_movements_sprite_sheet_by_xxalexsmashxx_dfhv55o.png'].map((name) => smashSheet(name));
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // prettier-ignore

const isIn = (parts, x, y) => parts.some(([left, top, right, bottom]) => x >= left && x < right && y >= top && y < bottom);
/** The pixels of a frame as 'r,g,b' of the sheet, but for the light on it and the pieces that do not hang together with it: the drawing with the most of the black line. */
function cutOut({ box: [x0, y0, w, h], new: isNew, red, lit, fast, without = [] }) {
  const sheet = SHEETS[isNew ? 1 : 0], at = (x, y) => sheet.data.subarray((y * sheet.width + x) * 4, (y * sheet.width + x) * 4 + 3).join(); // prettier-ignore
  const all = Array.from({ length: w * h }, (_, i) => (isIn(without, i % w, Math.floor(i / w)) ? null : at(x0 + (i % w), y0 + Math.floor(i / w)))); // prettier-ignore
  let px = all.map((colour) => (red && FROM_RED[colour]) || (COLOURS[colour] ? colour : null));
  const own = (i, dx, dy) => (i % w) + dx >= 0 && (i % w) + dx < w && px[i + dy * w + dx];
  if (lit) px = px.map((colour, i) => colour || (LIGHTS.has(all[i]) && [-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => own(i, dx, dy))) ? '0,0,0' : null)); // prettier-ignore
  if (fast) px = px.map((colour, i) => (COLOURS[colour] !== BLACK && !own(i, 0, -1) && !own(i, 0, 1) ? null : colour));
  const rest = new Set(px.keys().filter((i) => px[i]));
  let largest = [], most = 0;
  for (const start of rest) {
    const part = [start];
    rest.delete(start);
    for (const i of part)
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((i % w) + dx >= 0 && (i % w) + dx < w && rest.delete(i + dy * w + dx)) part.push(i + dy * w + dx); // prettier-ignore
    const weight = part.reduce((sum, i) => sum + (COLOURS[px[i]] === BLACK ? 100 : 1), 0);
    if (weight > most) (largest = part), (most = weight);
  }
  const joined = new Set(largest);
  return px.map((colour, i) => (joined.has(i) ? colour : null));
}

const EYES = new Set(['189,0,0', '138,0,0']);
/** A frame PMD's size and in its colours, as a picture of its own with 1 px round it (drawSmall), and its mouth there, [x, y]. */
function drawing(frame) {
  const { box, air = [], blur, by = 1 } = frame, scale = SCALE * by, [, , w, h] = box, px = cutOut(frame), get = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? px[y * w + x] : null); // prettier-ignore
  const isAir = (x, y) => Boolean(AIR[get(x, y)]) && isIn(air, x, y);
  const isEdge = (x, y) => !blur && COLOURS[get(x, y)] === BLACK && AROUND.some(([dx, dy]) => !get(x + dx, y + dy) || isAir(x + dx, y + dy));
  const colourAt = (x, y) => (!get(x, y) || isEdge(x, y) ? null : isAir(x, y) ? AIR[get(x, y)] : COLOURS[get(x, y)]);
  // (its belt has the red of its eyes too)
  const eyes = px.flatMap((colour, i) => (EYES.has(colour) && Math.floor(i / w) < h * 0.42 ? [[i % w, Math.floor(i / w)]] : [])); // prettier-ignore
  const middle = eyes.length ? [0, 1].map((n) => eyes.reduce((sum, p) => sum + p[n], 0) / eyes.length) : [w * 0.6, h * 0.25];
  return { small: drawSmall({ w, h, scale, colourAt, isEdge, lineWeight: LINE_WEIGHT }), mouth: [middle[0] + 1, middle[1] + 5].map((v) => v * scale + 1) };
}

/** The poses of a row of the sheet, PMD's size. */
const BODY = new Set(Object.values(COLOURS));
const posesOf = (frames) =>
  frames.map((frame) => {
    const { small, mouth } = drawing(frame);
    const pose = cutPose({ img: small, toColour: (colour) => colour, isBody: (colour) => BODY.has(colour), head: () => [mouth] }, [0, 0, small.width, small.height], { base: Math.round((frame.base - frame.box[1]) * SCALE * (frame.by || 1)) + 2 }); // prettier-ignore
    const points = Array.from(pose.body, (on, i) => on && [i % pose.w, Math.floor(i / pose.w)]).filter(Boolean);
    const [x, y] = points.reduce((best, p) => ((frame.up ? best[1] - p[1] : p[0] - best[0]) > 0 ? p : best));
    return { ...pose, centroid: trunk(pose), ...((frame.foot || frame.up) && { marks: { rh: { x, y }, lh: { x, y } } }) };
  });

/** `read`, which reads each of its PMD sheets once only: many poses share one. */
const once = (read, kept = new Map()) => (anim) => kept.get(anim) || kept.set(anim, read(anim)).get(anim);
const { species, table, pmdSheet, pmdMarkers } = bakedSprite('0068', SITE);
const look = { poses: posesOf, table, pmdSheet: once(pmdSheet), pmdMarkers: once(pmdMarkers) };
const built = Object.entries(POSES).map(([name, spec]) => {
  const pmd = typeof spec.pmd === 'string' ? { anim: spec.pmd, frames: beside(species.anims[spec.pmd], spec.ticks.length, spec.hit) } : spec.pmd; // prettier-ignore
  return buildPose(name, { ...spec, pmd }, look);
});
const colours = new Map(Object.entries(SHINY).map(([colour, to]) => [colour, numbers(to)]));
writeLooks([{ dex: '0068s', built, species }, { dex: '0068s', shiny: true, built, colours, species }], SITE); // prettier-ignore
console.log(built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
