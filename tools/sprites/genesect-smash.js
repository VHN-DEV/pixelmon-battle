// Builds the poses Genesect has for its basic attacks and its own looks of moves (engine patch 126-genesect-moves) from the Smash-style sheet
// "Genesect" of XxAlexsmashxX (deviantart.com/xxalexsmashxx; kept in docs/smash). It keeps its PMD sheets for everything else; the engine adds
// these poses to them as it loads them (engine patch 25-sheet-art). How to do the same for another Pokémon: docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/<dex>s/<Pose>.png and its markers in public/baked2/<dex>s.json (its shiny ones in public/baked2/shiny)
//   the poses' tables: public/adventure/anims.json
//   <dex>: 0649, and 0649-0001 to -0004 with a Drive, whose colour is all that is different
//
// How the poses are laid out and baked: smash-poses.js. The sheet draws Genesect 63 px tall, PMD 31: every pose is cut down by one SCALE, so
// that it neither swells nor shrinks as it goes from one to the other (tests/sprites/smash-poses.test.js), takes PMD's colours, and has its
// eye drawn anew, which would be lost. What its blows leave in the air stays in the poses, without an outline; what its cannon fires is left
// out: genesect-smash-fx.js cuts that. The head marker is at its mouth, or, in the poses it fires in, at the muzzle of its cannon
// (AimsClaws: at its claw), for what the engine has leave the head; `cannon` is at the muzzle in all of them, the hands' (rh, lh) at what it strikes with.
//
// Run from the repository root: node tools/sprites/genesect-smash.js   (it writes all of the above again each time)
const { beside, buildPose, cutPose, drawSmall, pmdSprite, smashSheet, smearOf, trunk, writeLooks } = require('./smash-poses');

const SCALE = 0.5;
/** How much a pixel of a line within the body counts as the frame is made smaller. */
const LINE_WEIGHT = 0.62;

// PMD Genesect's colours, and the sheet's
const BLACK = '0,0,0', DARK = '72,46,89', VIOLET = '123,67,158', LIGHT = '160,102,196', STEEL = '205,180,255', STEEL_SHADE = '165,141,211'; // prettier-ignore
const EYE = '211,100,80', EYE_LIGHT = '244,134,115', EYE_DARK = '173,71,53', DRIVE = '243,174,57', DRIVE_SHADE = '216,151,45', AIR = '219,186,226'; // prettier-ignore
const COLOURS = {
  '0,0,0': BLACK, '93,39,114': DARK, '127,60,135': VIOLET, '161,94,156': LIGHT, '165,163,164': STEEL, '139,121,133': STEEL, '118,91,114': STEEL_SHADE, '163,165,163': STEEL,
  '157,65,51': VIOLET, '114,0,35': VIOLET, '135,15,15': VIOLET, '246,190,49': DRIVE, '193,139,28': DRIVE_SHADE, '160,102,0': DRIVE_SHADE,
}; // prettier-ignore
const RED = new Set(['157,65,51', '114,0,35', '135,15,15']), METAL = new Set(['165,163,164', '139,121,133', '118,91,114']), YELLOW = new Set(['246,190,49', '193,139,28', '160,102,0']); // prettier-ignore
/** What a blow leaves in the air; the trail of its flight is drawn in its body's LIGHT too. */
const SMEAR = '182,132,167',
  TRAIL = [SMEAR, '161,94,156'];
const BODY = new Set([BLACK, DARK, VIOLET, LIGHT, STEEL, STEEL_SHADE, EYE, EYE_LIGHT, EYE_DARK, DRIVE, DRIVE_SHADE]);
/** PMD's colours in its shiny sheets (which are the same drawings). */
const SHINY = {
  [VIOLET]: '186,59,59', [DARK]: '140,42,42', [LIGHT]: '229,78,78', [STEEL]: '255,180,205', [STEEL_SHADE]: '189,123,148', '188,147,214': '255,112,112', '44,25,56': '94,23,23',
  [EYE_DARK]: '149,155,178', [EYE_LIGHT]: '213,218,239', [EYE]: '185,190,215', '251,198,201': '255,255,255', [AIR]: '255,196,196',
}; // prettier-ignore
/** The Drives in its cannon, by the dex of the Genesect that carries them: their light and their dark. */
const DRIVES = { '0649': null, '0649-0001': ['13,180,255', '2,142,227'], '0649-0002': ['255,155,1', '219,131,0'], '0649-0003': ['255,50,64', '224,38,50'], '0649-0004': ['181,255,255', '131,209,226'] }; // prettier-ignore

// The poses, [x, y, w, h] on the sheet, under the sheet's own headings. `base`: the y of the ground under a row, or null: each frame's own
// lowest pixel; `how`: `air`: what a blow leaves in the air is there too; `left`: it looks to the left; `aims`: which way its cannon points
// ('up' or 'down'; else ahead); `fires`: its head marker is at the muzzle; `foot`: it strikes with what reaches lowest or farthest ahead.
const row = (base, boxes, how) => boxes.map((box) => ({ base: base ?? box[1] + box[3], box, ...how }));
const pick = (frames, order) => order.map((i) => frames[i]);
const off = (up, frames) => frames.map((frame, i) => ({ ...frame, base: frame.base + (Array.isArray(up) ? up[i] : up) }));
/** The frames, those whose numbers are in `which` with `how` too. */
const but = (frames, which, how) => frames.map((frame, i) => (which.includes(i) ? { ...frame, ...how } : frame));
const air = (frames, which) => but(frames, which, { air: true });
const STAND = row(110, [
  [31, 45, 46, 65],
  [88, 47, 46, 63],
  [201, 48, 45, 62],
  [257, 49, 45, 61],
  [370, 47, 45, 63],
]); // "Stand"
const CROUCH = row(111, [
  [519, 55, 50, 56],
  [580, 76, 57, 35],
  [645, 55, 50, 56],
]); // "Crouch"
const RUN = row(293, [
  [31, 227, 46, 66],
  [87, 235, 50, 58],
  [145, 250, 55, 43],
  [205, 254, 57, 39],
  [271, 254, 66, 39],
  [343, 254, 63, 39],
  [417, 254, 58, 39],
  [484, 254, 61, 39],
  [556, 254, 60, 39],
  [622, 254, 65, 39],
  [698, 254, 57, 39],
  [765, 250, 55, 43],
  [830, 235, 50, 58],
  [889, 227, 46, 66],
]); // "Run": folded up, it flies
const JUMP = row(null, [
  [29, 328, 44, 61],
  [81, 328, 45, 61],
  [138, 322, 45, 66],
  [193, 319, 45, 68],
  [250, 321, 44, 66],
  [308, 323, 45, 64],
  [362, 331, 50, 58],
]); // "Jump"
const FLIP = row(null, [
  [453, 323, 50, 58],
  [512, 323, 43, 55],
  [565, 331, 57, 39],
  [634, 322, 39, 57],
  [682, 330, 57, 39],
  [748, 321, 39, 57],
  [800, 331, 57, 39],
  [868, 322, 43, 55],
  [919, 323, 50, 58],
]); // beside it
const JABS = air(
  row(480, [
    [29, 417, 46, 63],
    [84, 417, 45, 63],
    [138, 417, 45, 63],
    [192, 417, 48, 63],
    [247, 417, 47, 63],
    [300, 417, 45, 63],
    [354, 417, 44, 63],
    [408, 417, 45, 63],
    [463, 417, 45, 63],
    [516, 417, 52, 63],
    [574, 417, 56, 63],
    [635, 417, 51, 63],
    [694, 417, 45, 63],
    [747, 417, 46, 63],
    [804, 417, 46, 63],
    [857, 417, 47, 63],
    [911, 417, 52, 63],
    [970, 417, 53, 63],
    [1030, 417, 52, 63],
    [1089, 417, 51, 63],
    [1149, 417, 45, 63],
  ]),
  [1, 2, 9, 15, 16],
); // "Attacks"
const WHIRL = air(
  row(null, [
    [29, 517, 50, 58],
    [89, 517, 58, 55],
    [159, 514, 59, 65],
    [229, 513, 65, 60],
    [304, 505, 65, 73],
    [381, 515, 65, 60],
    [458, 514, 59, 65],
    [526, 516, 58, 55],
    [592, 517, 50, 58],
  ]),
  [1, 2, 3, 4, 5, 6, 7],
); // its "(Aerial)"
const SMASH = row(
  671,
  [
    [28, 608, 46, 63],
    [86, 608, 48, 63],
    [139, 613, 60, 58],
    [208, 613, 60, 58],
    [276, 613, 60, 58],
    [348, 612, 60, 59],
    [441, 611, 60, 60],
    [571, 616, 55, 55],
    [701, 616, 55, 55],
    [840, 610, 45, 61],
    [963, 608, 46, 63],
  ],
  { fires: true },
); // "Left / Right Smash"
const KICK = but(
  row(
    767,
    [
      [29, 704, 46, 63],
      [86, 704, 46, 63],
      [143, 702, 54, 65],
      [207, 702, 58, 65],
      [274, 702, 54, 65],
      [339, 704, 46, 63],
      [395, 704, 46, 63],
    ],
    { foot: true },
  ),
  [1, 2, 3],
  { air: true },
); // "(Tilt)"
const LOW_SPIN = air(
  row(767, [
    [503, 728, 53, 39],
    [566, 728, 49, 39],
    [624, 728, 56, 39],
    [689, 728, 49, 39],
    [746, 728, 56, 39],
    [810, 728, 53, 39],
  ]),
  [1, 2, 3, 4],
); // beside it
const AIR_SHOT = row(
  null,
  [
    [30, 797, 45, 66],
    [85, 808, 46, 58],
    [141, 816, 54, 53],
    [203, 822, 61, 49],
    [273, 818, 46, 53],
    [326, 810, 46, 61],
    [384, 805, 45, 66],
  ],
  { fires: true },
); // its "(Aerial)"
const BACKFLIP = air(
  row(
    null,
    [
      [30, 884, 45, 66],
      [118, 880, 53, 70],
      [203, 887, 63, 56],
      [292, 893, 66, 45],
      [380, 885, 70, 53],
      [468, 886, 70, 52],
      [550, 887, 78, 51],
      [636, 893, 66, 45],
      [712, 887, 63, 56],
      [787, 880, 53, 70],
      [855, 884, 45, 66],
    ],
    { heels: true },
  ),
  [5, 6],
); // under it
const DOWN_SHOT = but(
  row(
    1055,
    [
      [28, 992, 46, 63],
      [84, 998, 66, 57],
      [158, 1006, 72, 49],
      [241, 1006, 72, 49],
      [325, 1006, 72, 49],
      [408, 1003, 68, 49],
      [490, 995, 58, 57],
      [558, 984, 46, 65],
      [618, 981, 47, 68],
    ],
    { fires: true },
  ),
  [1, 2, 3, 4, 5],
  { aims: 'down' },
); // "Up + A"
const HOOK = air(
  row(
    1158,
    [
      [28, 1095, 46, 63],
      [83, 1095, 45, 63],
      [138, 1096, 45, 62],
      [192, 1095, 45, 63],
      [245, 1090, 45, 65],
      [297, 1082, 45, 71],
      [349, 1079, 45, 71],
      [403, 1082, 45, 71],
      [457, 1090, 45, 65],
      [511, 1095, 45, 63],
      [566, 1095, 46, 63],
    ],
    { up: true },
  ),
  [4, 5],
); // "(Up Tilt)"
const UP_SHOT = but(
  row(
    1259,
    [
      [28, 1185, 45, 66],
      [84, 1183, 45, 71],
      [141, 1183, 44, 74],
      [198, 1179, 41, 80],
      [250, 1194, 44, 65],
      [303, 1192, 45, 67],
      [357, 1193, 45, 66],
    ],
    { fires: true },
  ),
  [2, 3, 4],
  { aims: 'up' },
); // its "(Aerial)"
const ROUND_SHOT = but(
  air(
    row(
      1340,
      [
        [29, 1301, 53, 39],
        [92, 1295, 54, 45],
        [155, 1292, 55, 48],
        [218, 1292, 55, 48],
        [283, 1292, 55, 48],
        [348, 1291, 55, 49],
        [433, 1297, 49, 43],
        [514, 1291, 55, 49],
        [579, 1298, 49, 42],
        [640, 1291, 55, 49],
        [727, 1291, 55, 49],
        [796, 1293, 55, 47],
        [859, 1296, 54, 44],
        [919, 1301, 53, 39],
      ],
      { fires: true },
    ),
    [6, 7, 8, 9],
  ),
  [7],
  { left: true },
); // "Down + A"
const SWEEP = but(
  row(
    1434,
    [
      [27, 1371, 45, 63],
      [82, 1372, 45, 62],
      [138, 1376, 52, 58],
      [201, 1377, 54, 57],
      [265, 1376, 52, 58],
      [327, 1372, 45, 62],
      [382, 1371, 45, 63],
    ],
    { foot: true },
  ),
  [1, 2],
  { air: true },
); // "(Down Tilt)"
const HEEL = air(
  row(
    1537,
    [
      [27, 1465, 45, 66],
      [82, 1467, 49, 70],
      [140, 1467, 48, 72],
      [203, 1467, 46, 70],
      [261, 1465, 45, 66],
    ],
    { foot: true },
  ),
  [1],
); // its "(Aerial)"
const FLIP_KICK = air(
  row(
    1062,
    [
      [1563, 996, 45, 66],
      [1618, 998, 56, 63],
      [1683, 1002, 70, 53],
      [1763, 1004, 70, 49],
      [1845, 1006, 72, 48],
      [1927, 1003, 70, 46],
      [2003, 1002, 70, 53],
      [2083, 998, 56, 63],
      [2153, 996, 45, 66],
    ],
    { foot: true },
  ),
  [3],
); // on the right
const STOMP = air(
  row(
    1157,
    [
      [1897, 1081, 45, 66],
      [1954, 1079, 53, 70],
      [2021, 1079, 52, 70],
      [2087, 1079, 51, 78],
      [2152, 1082, 45, 66],
    ],
    { foot: true, low: true },
  ),
  [2, 3],
); // under it
const BLAZE = air(
  row(
    1246,
    [
      [1595, 1183, 46, 63],
      [1652, 1183, 46, 63],
      [1709, 1181, 54, 65],
      [1783, 1181, 73, 65],
      [1862, 1181, 72, 65],
      [1941, 1181, 61, 65],
      [2020, 1181, 54, 65],
      [2101, 1183, 46, 63],
      [2157, 1183, 46, 63],
    ],
    { foot: true },
  ),
  [1],
); // "Blaze kick"
const SHOT = row(
  1629,
  [
    [24, 1566, 46, 63],
    [80, 1568, 46, 61],
    [135, 1574, 54, 55],
    [198, 1574, 55, 55],
    [262, 1574, 55, 55],
    [522, 1571, 59, 58],
    [785, 1571, 59, 58],
  ],
  { fires: true },
); // "B moves"
const MAGNET = row(
  2193,
  [
    [28, 2130, 46, 63],
    [87, 2132, 45, 61],
    [141, 2138, 55, 55],
    [205, 2138, 56, 55],
    [270, 2138, 59, 55],
    [336, 2137, 63, 56],
    [405, 2138, 59, 55],
    [473, 2138, 56, 55],
    [542, 2138, 55, 55],
    [608, 2132, 45, 61],
    [664, 2130, 46, 63],
  ],
  { fires: true },
); // "magnetbomb"
const DASH = row(
  2399,
  [
    [165, 2358, 63, 43],
    [239, 2358, 80, 43],
    [326, 2358, 94, 43],
    [427, 2357, 104, 44],
    [537, 2358, 88, 43],
    [634, 2358, 85, 43],
  ],
  { trail: true },
); // "(B + Up)"
const LOADS = row(2490, [
  [29, 2427, 46, 63],
  [82, 2427, 45, 63],
  [135, 2428, 45, 62],
  [188, 2429, 45, 61],
  [241, 2428, 45, 62],
  [294, 2427, 45, 63],
  [347, 2427, 46, 63],
]); // "(B + Down)": it puts a Drive in
const HURT = row(3246, [
  [32, 3178, 45, 66],
  [95, 3179, 45, 67],
  [153, 3184, 45, 62],
  [211, 3176, 46, 70],
]); // "Damage"
const ROLL = but(
  row(3364, [
    [29, 3325, 53, 39],
    [89, 3325, 41, 39],
    [137, 3325, 53, 39],
    [199, 3325, 41, 39],
    [249, 3325, 53, 39],
    [312, 3325, 41, 39],
    [362, 3325, 53, 39],
  ]),
  [2, 6],
  { left: true },
); // "(Rolling)"
const GUARD = row(3337, [
  [446, 3275, 45, 62],
  [551, 3276, 45, 61],
  [605, 3275, 45, 62],
  [658, 3274, 45, 63],
]); // "(Guarding)"
const DODGE = row(3338, [
  [739, 3275, 46, 63],
  [796, 3277, 45, 61],
  [852, 3283, 55, 55],
  [918, 3277, 45, 61],
  [974, 3275, 46, 63],
]); // "Dodge"
const ARMS_UP = row(3345, [[1127, 3274, 45, 71]], { up: true }); // beside it
const TUMBLE = row(null, [
  [741, 3349, 44, 66],
  [798, 3353, 46, 58],
  [852, 3358, 58, 46],
  [918, 3353, 46, 58],
  [975, 3360, 58, 46],
  [1040, 3349, 44, 66],
]); // "Dodge air"
const TECH = row(3463, [
  [33, 3394, 45, 68],
  [89, 3397, 44, 66],
  [144, 3402, 45, 61],
]); // "Tech"
const GRAB = air(
  row(3560, [
    [29, 3497, 45, 63],
    [84, 3497, 45, 63],
    [137, 3497, 52, 63],
    [195, 3497, 56, 63],
    [256, 3497, 51, 63],
    [315, 3497, 45, 63],
    [368, 3497, 46, 63],
  ]),
  [2],
); // "Grab"
const COMES = row(3650, [
  [26, 3586, 39, 57],
  [78, 3596, 57, 39],
  [146, 3587, 43, 55],
  [197, 3588, 50, 58],
  [257, 3595, 55, 55],
  [322, 3589, 45, 61],
  [376, 3587, 46, 63],
]); // "Intro"
const SCREAM = row(3739, [[30, 3676, 46, 63]]); // "Scream"
const SHOWS = but(
  air(
    row(
      3907,
      [
        [26, 3858, 55, 48],
        [91, 3857, 55, 49],
        [176, 3863, 49, 43],
        [257, 3857, 55, 49],
        [318, 3857, 61, 49],
        [387, 3859, 55, 47],
        [453, 3864, 49, 42],
        [510, 3859, 55, 47],
        [574, 3847, 60, 59],
        [667, 3846, 60, 60],
        [797, 3851, 55, 55],
      ],
      { fires: true },
    ),
    [2, 3, 6],
  ),
  [3, 4],
  { left: true },
); // "Win"
const CLAPS = row(3994, [
  [1301, 3931, 49, 63],
  [1355, 3931, 45, 63],
]); // "Lose"

// Each pose sheet the engine gets (buildPose in smash-poses.js); `pmd`: the PMD sprite's anim its rows not drawn on the sheet show, its
// blow on the pose's. The basic attacks' hits are in patch 126.
const POSES = {
  // basic attacks and quick moves
  ClawFlick: { side: pick(JABS, [0, 1, 2, 3, 4]), ticks: [3, 3, 5, 4, 4], hit: 2, pmd: 'Attack' },
  ClawThrust: { side: pick(JABS, [8, 9, 10, 11, 12]), ticks: [3, 3, 5, 4, 4], hit: 2, pmd: 'Attack' },
  TwinClaws: { side: pick(JABS, [14, 15, 16, 17, 18, 19]), ticks: [3, 3, 5, 5, 4, 4], hit: 2, pmd: 'Swing' },
  GearSpin: { side: pick(WHIRL, [1, 2, 3, 4, 5, 6, 7]), ticks: [3, 3, 3, 3, 3, 3, 3], hit: 3, pmd: 'Swing' },
  SideKick: { side: pick(KICK, [0, 1, 2, 3, 4, 5]), ticks: [3, 3, 3, 5, 4, 3], hit: 3, pmd: 'Swing' },
  CrouchSpin: { side: LOW_SPIN, ticks: [3, 3, 3, 3, 3, 4], hit: 1, pmd: 'Swing' },
  TailWhip: { side: pick(BACKFLIP, [1, 2, 3, 4, 5, 6, 7, 8, 9]), ticks: [3, 3, 3, 3, 3, 4, 3, 3, 3], hit: 5, pmd: 'Swing' },
  HookUp: { side: pick(HOOK, [2, 3, 4, 5, 6, 7, 8]), ticks: [3, 3, 3, 4, 5, 4, 3], hit: 3, pmd: 'Swing' },
  FootSweep: { side: pick(SWEEP, [0, 1, 2, 3, 4, 5]), ticks: [3, 3, 3, 5, 4, 3], hit: 2, pmd: 'Attack' },
  HeelDrop: { side: HEEL, ticks: [3, 4, 5, 4, 4], hit: 1, pmd: 'Attack' },
  FlipKick: { side: pick(FLIP_KICK, [1, 2, 3, 4, 5, 6, 7]), ticks: [3, 3, 4, 3, 3, 3, 3], hit: 2, pmd: 'Swing' },
  StompDown: { side: STOMP, ticks: [3, 4, 4, 6, 4], hit: 3, pmd: 'Attack' },
  RollsRound: { side: pick(ROLL, [0, 1, 2, 3]), ticks: [3, 3, 3, 3], pmd: { anim: 'Rotate', frames: [0, 2, 4, 6] } },
  // its flight, folded up
  FoldsUp: { side: pick(RUN, [0, 1, 2, 3]), ticks: [2, 2, 2, 2], pmd: { anim: 'Hop', frames: [0, 0, 1, 1] } },
  SpeedFlight: { side: pick(RUN, [4, 5, 6, 7, 8, 9]), ticks: [3, 3, 3, 3, 3, 3], flying: true, pmd: { anim: 'Hop', frames: [4, 5, 4, 5, 4, 5] } },
  SpeedDash: { side: DASH, ticks: [3, 3, 3, 3, 3, 3], flying: true, hit: 3, pmd: { anim: 'Hop', frames: [4, 5, 4, 5, 4, 5] } },
  Unfolds: { side: pick(RUN, [10, 11, 12, 13]), ticks: [3, 3, 3, 3], pmd: { anim: 'Hop', frames: [8, 8, 9, 9] } },
  // its cannon
  TakesAim: { side: [SHOT[0], SHOT[1], SHOT[3], SHOT[4]], ticks: [4, 4, 5, 5], pmd: { anim: 'Charge', frames: [0, 2, 4, 5] } },
  FiresCannon: { side: pick(SMASH, [4, 5, 6, 7, 8]), ticks: [3, 4, 4, 4, 4], hit: 1, pmd: 'Shoot' },
  LowersCannon: { side: pick(SMASH, [8, 9, 10]), ticks: [4, 5, 5], pmd: { anim: 'Shoot', frames: [7, 8, 9] } },
  AirShot: { side: pick(AIR_SHOT, [1, 2, 3, 4, 5]), ticks: [4, 4, 5, 4, 4], hit: 2, pmd: 'Shoot' },
  FiresDown: { side: pick(DOWN_SHOT, [1, 2, 3, 4, 5, 6]), ticks: [4, 4, 4, 4, 4, 4], hit: 1, pmd: 'Shoot' },
  FiresUp: { side: pick(UP_SHOT, [1, 2, 3, 4, 5]), ticks: [4, 4, 6, 5, 4], hit: 2, pmd: 'Shoot' },
  FiresRound: { side: pick(ROUND_SHOT, [4, 5, 6, 7, 8, 9, 10]), ticks: [3, 4, 3, 4, 3, 4, 4], hit: 1, pmd: 'Double' },
  ShootsMagnet: { side: pick(MAGNET, [2, 3, 4, 5, 6, 7, 8]), ticks: [4, 3, 3, 4, 3, 3, 4], hit: 3, pmd: 'Shoot' },
  LoadsDrive: { side: pick(LOADS, [1, 2, 3, 4, 5]), ticks: [4, 5, 6, 5, 4], pmd: { anim: 'Charge', frames: [0, 2, 5, 7, 9] } },
  AimsClaws: { side: pick(JABS, [17, 18]).map((frame) => ({ ...frame, fires: 'claw' })), ticks: [4, 4], pmd: { anim: 'Shoot', frames: [4, 5] } },
  // its other moves
  BlazeKicks: { side: pick(BLAZE, [0, 1, 2, 3, 4, 5, 6, 7]), ticks: [3, 3, 3, 4, 4, 4, 3, 3], hit: 2, pmd: 'Swing' },
  Seizes: { side: pick(GRAB, [1, 2, 3, 4, 5]), ticks: [3, 3, 5, 5, 4], hit: 2, pmd: 'Attack' },
  Somersault: { side: pick(FLIP, [1, 2, 3, 4, 5, 6, 7]), ticks: [3, 3, 3, 3, 3, 3, 3], pmd: { anim: 'Hop', frames: [2, 3, 4, 5, 5, 6, 7] } },
  Tumbles: { side: pick(TUMBLE, [1, 2, 3, 4]), ticks: [3, 3, 3, 3], pmd: { anim: 'Hop', frames: [3, 4, 5, 6] } },
  Leaps: { side: pick(JUMP, [1, 2, 3, 4]), ticks: [4, 4, 4, 4], pmd: { anim: 'Hop', frames: [1, 3, 4, 5] } },
  Ducks: { side: CROUCH, ticks: [4, 6, 4], pmd: { anim: 'Hop', frames: [0, 0, 9] } },
  GuardArms: { side: pick(GUARD, [0, 1, 2, 3]), ticks: [4, 6, 6, 4], pmd: { anim: 'Hurt', frames: [0, 0, 0, 0] } },
  SwaysBack: { side: pick(DODGE, [1, 2, 3]), ticks: [4, 6, 4], pmd: { anim: 'Hop', frames: [0, 1, 0] } },
  ArmsUp: { side: [ARMS_UP[0]], ticks: [8], pmd: { anim: 'Double', frames: [0] } },
  Reels: { side: HURT, ticks: [4, 4, 5, 4], pmd: { anim: 'Hurt', frames: [0, 1, 1, 0] } },
  Lands: { side: TECH, ticks: [4, 4, 5], pmd: { anim: 'Hop', frames: [7, 8, 9] } },
  DropsIn: { side: COMES, ticks: [3, 3, 3, 3, 5, 4, 4], pmd: { anim: 'Hop', frames: [3, 4, 5, 7, 8, 9, 9] } },
  Screeches: { side: [STAND[1], SCREAM[0]], ticks: [4, 8], pmd: { anim: 'Charge', frames: [0, 5] } },
  FlexesClaws: { side: pick(STAND, [0, 1, 2, 3, 4]), ticks: [5, 5, 5, 5, 5], pmd: { anim: 'Idle', frames: [0, 1, 2, 3, 0] } },
  Claps: { side: CLAPS, ticks: [5, 5], pmd: { anim: 'Double', frames: [0, 8] } },
  Win: { side: pick(SHOWS, [0, 1, 2, 3, 6, 4, 5, 10, 8, 9, 10]), ticks: [6, 5, 4, 5, 4, 5, 6, 12, 5, 7, 60] },
}; // prettier-ignore

const img = smashSheet('genesect_sprite_sheet_credits_desc_by_xxalexsmashxx_dllco57.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0);
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]], NEAR = [...AROUND, [1, 1], [1, -1], [-1, 1], [-1, -1]]; // prettier-ignore

/** The parts of `on` (a list of pixel numbers of a picture `w` wide) that hang together, 8 ways, the largest first. */
function partsOf(on, w) {
  const rest = new Set(on), parts = []; // prettier-ignore
  for (const start of rest) {
    const part = [start];
    rest.delete(start);
    for (const i of part) for (const [dx, dy] of NEAR) if ((i % w) + dx >= 0 && (i % w) + dx < w && rest.delete(i + dy * w + dx)) part.push(i + dy * w + dx); // prettier-ignore
    parts.push(part);
  }
  return parts.sort((a, b) => b.length - a.length);
}

/** The pixels of a frame as 'r,g,b' of the sheet: its largest drawing, and with `air` what its blow leaves in the air there. */
function cutOut({ box, air: hasAir, trail }) {
  const [x0, y0, w, h] = box, gone = trail ? smearOf({ box, smear: TRAIL }, at, BACKGROUND) : new Set(); // prettier-ignore
  const px = Array.from({ length: w * h }, (_, i) => [x0 + (i % w), y0 + Math.floor(i / w)]).map(([x, y]) =>
    gone.has(`${x},${y}`) ? null : at(x, y),
  );
  const own = new Set(
    partsOf(
      [...px.keys()].filter((i) => COLOURS[px[i]] || (hasAir && px[i] === SMEAR)),
      w,
    )[0],
  ); // (the sweep of a claw may part it from its legs)
  return px.map((colour, i) => (own.has(i) || (hasAir && colour === SMEAR) ? colour : null));
}

const middle = (points) => [0, 1].map((n) => points.reduce((sum, p) => sum + p[n], 0) / points.length);
const most = (points, of) => points.reduce((best, p) => (of(p) > of(best) ? p : best));

/** A frame PMD's size and in its colours, as a picture of its own with 1 px round it (drawSmall); its muzzle and its mouth there, [x, y]. */
function drawing(frame) {
  const { box: [, , w, h], left, aims } = frame, px = cutOut(frame), ahead = left ? -1 : 1; // prettier-ignore
  const get = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? px[y * w + x] : null), pixels = (which) => [...px.keys()].filter((i) => which.has(px[i])); // prettier-ignore
  const isEdge = (x, y) => get(x, y) === BLACK && AROUND.some(([dx, dy]) => !get(x + dx, y + dy) || get(x + dx, y + dy) === SMEAR);
  const colourAt = (x, y) => (isEdge(x, y) || !get(x, y) ? null : get(x, y) === SMEAR ? AIR : COLOURS[get(x, y)]);
  const small = drawSmall({ w, h, scale: SCALE, colourAt, isEdge, lineWeight: LINE_WEIGHT });
  const put = (x, y, colour) => {
    const o = (y * small.width + x) * 4;
    if (x >= 0 && y >= 0 && x < small.width && y < small.height && small.data[o + 3])
      small.data.set([...colour.split(',').map(Number), 255], o);
  };
  const point = ([x, y]) => [(x + 0.5) * SCALE + 1, (y + 0.5) * SCALE + 1], spot = (p) => point(p).map(Math.floor), xy = (i) => [i % w, Math.floor(i / w)]; // prettier-ignore
  // its eye as PMD draws it (from the front it has two), and the Drive in its cannon
  const eyes = partsOf(pixels(RED), w).filter((part) => part.length > 2).slice(0, 2).map((part) => middle(part.map(xy))); // prettier-ignore
  for (const [x, y] of eyes.map(spot)) {
    for (const [dx, dy, colour] of [[-1, 0, EYE], [0, 0, EYE], [1, 0, EYE_DARK], [-1, -1, EYE_LIGHT], [0, -1, EYE]]) put(x + dx * ahead, y + dy, colour); // prettier-ignore
  }
  const [drive] = partsOf(pixels(YELLOW), w);
  if (drive?.length > 2) { const [x, y] = spot(middle(drive.map(xy))); put(x, y, DRIVE), put(x - ahead, y, DRIVE_SHADE); } // prettier-ignore
  // its cannon: the steel that reaches highest, or farthest the way it aims
  const reach = ([x, y]) => (aims === 'up' ? -y : aims === 'down' ? y : x * ahead);
  const steel = partsOf(pixels(METAL), w).filter((part) => part.length > 14).map((part) => part.map(xy)); // prettier-ignore
  const barrel = steel.length && (aims ? most(steel, (part) => reach(most(part, reach))) : most(steel, (part) => -middle(part)[1]));
  const tip = barrel ? reach(most(barrel, reach)) : 0, muzzle = barrel ? middle(barrel.filter((p) => tip - reach(p) < 3)) : [w / 2, h * 0.2]; // prettier-ignore
  const eye = eyes.length ? most(eyes, ([x]) => x * ahead) : [w * 0.7, h * 0.35];
  return { small, muzzle: point(muzzle), mouth: point([eye[0] + 6 * ahead, eye[1] + 4]) };
}

/** The poses of a row of the sheet, PMD's size. */
const posesOf = (frames) =>
  frames.map((frame) => {
    const { small, muzzle, mouth } = drawing(frame), ahead = frame.left ? -1 : 1, base = Math.round((frame.base - frame.box[1]) * SCALE) + 2; // prettier-ignore
    const how = { base, left: frame.left };
    const pose = cutPose({ img: small, toColour: (colour) => colour, isBody: (colour) => BODY.has(colour), head: () => [frame.fires ? muzzle : mouth] }, [0, 0, small.width, small.height], how); // prettier-ignore
    // what it strikes with: what reaches farthest forward below its head, or, `up`, highest, or, `low`, lowest, or, `heels`, farthest back
    const points = Array.from(pose.body, (on, i) => on && [i % pose.w, Math.floor(i / pose.w)]).filter(Boolean); // prettier-ignore
    const limbs = points.filter(([, y]) => frame.up || y > pose.h * (frame.foot ? 0.25 : 0.42));
    const reach = ([x, y]) =>
      (frame.up ? -y * 3 : frame.low ? y * 3 : 0) + x * ahead * (frame.up || frame.low ? 0.2 : frame.heels ? -1 : 1);
    const [x, y] = most(limbs, reach), [x2, y2] = most(limbs, ([x]) => -x * ahead); // prettier-ignore
    if (frame.fires === 'claw') pose.head = { x, y };
    return {
      ...pose,
      centroid: trunk(pose),
      marks: { rh: { x: x - ahead, y }, lh: { x: x2 + ahead, y: y2 }, cannon: { x: muzzle[0], y: muzzle[1] } },
    };
  });

/** `read`, which reads each of its PMD sheets once only: many poses share one. */
const once =
  (read, kept = new Map()) =>
  (anim) =>
    kept.get(anim) || kept.set(anim, read(anim)).get(anim);
const { species, table, pmdSheet, pmdMarkers } = pmdSprite('0649');
const look = { poses: posesOf, table, pmdSheet: once(pmdSheet), pmdMarkers: once(pmdMarkers) };
const built = Object.entries(POSES).map(([name, spec]) => {
  const pmd = typeof spec.pmd === 'string' ? { anim: spec.pmd, frames: beside(species.anims[spec.pmd], spec.ticks.length, spec.hit) } : spec.pmd; // prettier-ignore
  return buildPose(name, { ...spec, pmd }, look);
});
const coloursOf = (drive, isShiny) =>
  new Map(Object.entries({ ...(isShiny && SHINY), ...(drive && { [DRIVE]: drive[0], [DRIVE_SHADE]: drive[1] }) }).map(([colour, to]) => [colour, to.split(',').map(Number)])); // prettier-ignore
writeLooks(Object.entries(DRIVES).flatMap(([dex, drive]) => [false, true].map((shiny) => ({ dex: `${dex}s`, shiny, built, colours: coloursOf(drive, shiny), species })))); // prettier-ignore
console.log(built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
