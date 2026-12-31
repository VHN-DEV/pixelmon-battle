// Builds the poses Sceptile and Mega Sceptile have for their basic attacks and their own looks of moves (engine patch 122-sceptile-moves)
// from Jhony Rex's sheet "Sprite Sceptile Super Smash Flash 2" (deviantart.com/jhony-rex; kept in docs/smash) and the small one that came
// with it, of one more move (LOOSES). They keep their PMD sheets for everything else; the engine adds these poses to them as it loads them (engine patch 25-sheet-art). How to do the same for another
// Pokémon: docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/0254s/<Pose>.png and its markers in public/baked2/0254s.json, Mega Sceptile's in 0254ms; the same in public/baked2/shiny
//   the poses' tables: public/assets/sprites/anims.json
//
// How the poses are laid out and baked: smash-poses.js. The picture has every pixel of the sheet 2x2, so it is halved first; the boxes
// below are those of the half. It draws Sceptile 58 px tall, standing up straight, where PMD's crouches: every pose is cut down by one
// SCALE, so that it neither swells nor shrinks as it goes from one to the other (tests/sprites/smash-poses.test.js), and takes PMD's
// colours. What its arms and its tail leave in the air stays in the poses, paler and without an outline; the blades of light, leaves and
// sparks are left out (the engine draws them), and so is the twig in its mouth, which its own sprite has not. The head marker is at its
// mouth, the hands' at what it strikes with, `tail` at the end of its tail where the pose tells it.
//
// Run from the repository root: node tools/sprites/sceptile-smash.js   (it writes all of the above again each time)
const { bakedSprite, beside, buildPose, cutPose, drawSmall, smashSheet, trunk, writeLooks } = require('./smash-poses');

const SCALE = 0.53, SITE = 'public/assets/sprites/anims.json'; // prettier-ignore
/** How much a pixel of a line within the body counts as the frame is made smaller. */
const LINE_WEIGHT = 0.42;

// The sheet's colours to PMD Sceptile's (the darkest green of its tail is Mega Sceptile's)
const BLACK = '0,0,0', PALE = '215,239,167', LIGHT = '159,207,111', GREEN = '95,183,39', DARK = '39,135,0', DEEP = '32,87,23', RED = '215,63,0', BLOOD = '159,0,0', ROSE = '255,135,95', YELLOW = '255,247,0', GOLD = '223,183,0', BRONZE = '167,111,0', WHITE = '255,255,255'; // prettier-ignore
const COLOURS = {
  '14,24,7': BLACK, '26,46,14': BLACK, '47,12,9': BLACK, '0,0,0': BLACK, '107,201,77': PALE, '82,181,68': LIGHT, '66,143,54': GREEN, '40,107,31': DARK, '35,80,29': DARK, '39,71,22': DEEP,
  '191,46,34': RED, '126,30,22': BLOOD, '103,24,18': BLOOD, '247,73,50': ROSE, '248,248,64': YELLOW, '239,207,58': YELLOW, '195,161,42': GOLD, '104,87,9': BRONZE, '255,255,255': WHITE,
  '104,58,17': BLOOD, '128,72,21': BLOOD, '191,113,34': RED, '249,149,49': ROSE,
  // as the light of the sun falls on it
  '98,66,0': BLACK, '70,48,0': BLACK, '89,104,36': DARK, '63,79,30': DEEP,
  // and that of its own blades
  '68,181,71': LIGHT, '54,143,56': GREEN, '29,80,30': DARK,
}; // prettier-ignore
/** What a blow leaves in the air. */
const AIR = { '91,200,105': '196,242,150' };
/** What PMD's colours are in its shiny sheets (which are the same drawings). */
const SHINY = { [PALE]: '189,247,255', [LIGHT]: '132,223,226', [GREEN]: '90,175,179', [DARK]: '46,108,117', [DEEP]: '49,91,101', [RED]: '230,178,80', [BLOOD]: '170,123,26', [ROSE]: '255,249,72', [YELLOW]: '255,135,95', [GOLD]: '215,63,0', [BRONZE]: '159,0,0' }; // prettier-ignore

// The poses, [x, y, w, h], under the sheet's own headings; `base`: the y of the ground under a row, or null: each frame's own lowest pixel;
// `how`: `air`: what a blow leaves in the air is there too; `foot`: it strikes with what reaches farthest; `up`: with what it holds
// highest; `left`: it strikes to the left; `streaks`: it is a blur, all of whose pieces are its own;
// `glare`: the white on it is light.
const row = (base, boxes, how) => boxes.map((box) => ({ base: base ?? box[1] + box[3], box, ...how }));
const pick = (frames, order) => order.map((i) => frames[i]);
const off = (up, frames) => frames.map((frame, i) => ({ ...frame, base: frame.base + (Array.isArray(up) ? up[i] : up) }));
/** The frames, those whose numbers are in `which` with `how` too. */
const but = (frames, which, how) => frames.map((frame, i) => (which.includes(i) ? { ...frame, ...how } : frame));
/** The frames with where the light on its arm is (the mark `lh`), [x, y] each. */
const wrists = (spots, frames) => frames.map((frame, i) => ({ ...frame, wrist: spots[i] }));
const FAR = { foot: true }, UP = { up: true }, AIRY = { foot: true, air: true }; // prettier-ignore
const STANCE = row(216, [
  [3, 158, 56, 58],
  [63, 159, 56, 57],
  [125, 160, 55, 56],
  [183, 159, 56, 57],
]); // "Stance"
const RUN = row(303, [
  [477, 257, 72, 46],
  [554, 256, 72, 47],
  [631, 258, 72, 45],
  [708, 258, 72, 45],
  [785, 256, 72, 47],
  [862, 259, 72, 44],
]).map((frame) => ({ ...frame, wrist: [frame.box[0] + 32, frame.box[1] + 10], foot: true })); // "Run"
const DASH = row(302, [
  [984, 254, 69, 48],
  [1054, 254, 69, 48],
  [1128, 254, 69, 48],
  [1201, 251, 57, 52],
]); // "Dash"
const BALL = row(null, [
  [79, 348, 35, 39],
  [120, 349, 39, 35],
  [165, 347, 35, 39],
  [205, 349, 39, 35],
]); // "Jump"
const AIRBORNE = row(null, [[250, 343, 62, 57]]),
  LAND = row(409, [
    [316, 360, 62, 49],
    [381, 359, 62, 50],
  ]); // beside it
const DUCK = row(525, [
    [65, 475, 67, 50],
    [136, 488, 71, 37],
  ]),
  GUARD = row(525, [[267, 468, 56, 57]]),
  FADE = row(
    525,
    [
      [451, 467, 55, 58],
      [517, 456, 56, 69],
    ],
    { streaks: true },
  ); // "Down", "Shiel", "Evade"
const HURT = row(637, [
    [2, 577, 53, 60],
    [60, 590, 60, 47],
    [125, 577, 60, 60],
  ]),
  STUN = row(637, [[196, 581, 64, 56]]); // "Taking damage", "Stun"
const FLUNG = row(null, [
    [347, 591, 72, 38],
    [422, 585, 72, 52],
    [650, 592, 72, 42],
  ]),
  FLAT = row(638, [[725, 616, 72, 22]]),
  RISES = row(638, [
    [803, 588, 50, 54],
    [860, 588, 55, 50],
  ]); // "Knocked out"
const SITS = row(
  724,
  [
    [6, 677, 51, 52],
    [61, 677, 53, 56],
    [126, 677, 48, 52],
    [180, 676, 70, 48],
  ],
  FAR,
); // "Get up with a bang"
const DIZZY = row(724, [
  [512, 668, 62, 56],
  [575, 669, 63, 55],
  [647, 670, 64, 54],
]); // "Dizzy"
const COMBO = row(
  843,
  [
    [0, 788, 64, 55],
    [68, 779, 61, 64],
    [134, 785, 72, 58],
    [206, 794, 66, 49],
    [284, 790, 57, 53],
    [342, 785, 68, 58],
    [412, 788, 79, 55],
    [493, 788, 75, 55],
    [570, 790, 57, 53],
    [633, 779, 55, 64],
    [691, 779, 59, 58],
    [752, 787, 78, 54],
    [838, 787, 78, 54],
  ],
  AIRY,
); // "Attack"
const LOW_CLAWS = row(
  842,
  [
    [1040, 806, 77, 36],
    [1119, 801, 74, 41],
    [1200, 797, 81, 45],
    [1285, 797, 76, 45],
  ],
  AIRY,
); // "Attack Run"
const TAIL_BACK = row(
  941,
  [
    [66, 898, 57, 45],
    [128, 901, 65, 44],
    [204, 890, 79, 51],
  ],
  AIRY,
); // "Attack" to the right
const BACKHAND = row(
  941,
  [
    [517, 889, 62, 52],
    [586, 887, 37, 54],
    [634, 893, 57, 48],
    [696, 885, 82, 60],
    [785, 885, 72, 60],
    [862, 899, 48, 48],
  ],
  AIRY,
); // "C-Attack" to the right
const TAIL_HIGH = row(
  1026,
  [
    [2, 972, 58, 54],
    [66, 968, 59, 58],
    [129, 967, 66, 58],
    [200, 965, 54, 60],
    [257, 965, 58, 60],
    [319, 964, 54, 61],
  ],
  FAR,
); // "Attack" up
const RISING = row(
  1026,
  [
    [516, 982, 65, 44],
    [582, 975, 73, 51],
    [663, 952, 70, 72],
    [744, 947, 64, 76],
    [815, 950, 41, 68],
    [862, 953, 62, 68],
    [932, 973, 57, 53],
  ],
  AIRY,
); // "C-Attack" up
const FOOT_LOW = row(
  1111,
  [
    [61, 1067, 65, 44],
    [131, 1072, 62, 39],
    [198, 1067, 45, 44],
  ],
  FAR,
); // "Attack" down
const TAIL_ROUND = row(
  1111,
  [
    [518, 1062, 53, 49],
    [577, 1057, 74, 56],
    [669, 1068, 43, 48],
    [754, 1067, 73, 44],
    [830, 1065, 68, 46],
  ],
  FAR,
); // "C-Attack" down
const SPEAR = row(
  null,
  [
    [2, 1183, 57, 57],
    [72, 1175, 66, 71],
  ],
  FAR,
); // "Jump-Attack"
const AIR_TAIL = row(
  null,
  [
    [17, 1275, 49, 48],
    [74, 1272, 55, 50],
    [142, 1273, 57, 52],
    [213, 1268, 53, 58],
  ],
  FAR,
); // to the right
const TAIL_OVER = row(
  null,
  [
    [5, 1354, 58, 59],
    [77, 1362, 73, 52],
    [164, 1355, 56, 64],
    [227, 1373, 61, 46],
  ],
  { foot: true, left: true },
); // to the left: it strikes behind it
const TAIL_UP = row(
  null,
  [
    [11, 1448, 53, 59],
    [75, 1447, 67, 52],
    [148, 1435, 50, 72],
    [207, 1458, 61, 46],
  ],
  { up: true },
); // up
const DIVE = row(
  null,
  [
    [6, 1536, 60, 46],
    [79, 1531, 74, 62],
    [166, 1544, 47, 49],
  ],
  FAR,
); // down
const GRAB = row(
    1704,
    [
      [0, 1648, 63, 56],
      [70, 1650, 68, 54],
      [144, 1651, 67, 53],
      [292, 1653, 67, 51],
    ],
    FAR,
  ),
  BECKONS = row(
    1704,
    [
      [463, 1650, 63, 54],
      [536, 1645, 49, 58],
      [594, 1638, 50, 66],
    ],
    { up: true },
  ); // "Grab", "Grab punch", "Assist trophies"
const FLYING_KICK = row(
  null,
  [
    [347, 1736, 60, 60],
    [418, 1736, 60, 63],
    [483, 1732, 52, 56],
    [549, 1731, 67, 60],
  ],
  FAR,
); // "Grab" to the right
const BACK_KICK = row(
  1885,
  [
    [394, 1827, 80, 58],
    [485, 1824, 58, 61],
  ],
  { foot: true, left: true },
); // to the left
const TURNS_BACK = row(
    null,
    [
      [344, 1907, 62, 64],
      [541, 1907, 62, 64],
    ],
    { up: true },
  ),
  LUNGE = row(null, [[791, 1906, 87, 60]], FAR); // up
const SLAM = row(
  2072,
  [
    [319, 2016, 51, 56],
    [383, 2019, 51, 53],
    [452, 2023, 47, 49],
  ],
  { up: true },
); // down
const SWING = wrists(
  [
    [1646, 41],
    [1738, 45],
    [1860, 57],
    [1890, 45],
    [2030, 45],
  ],
  row(
    88,
    [
      [1628, 33, 67, 55],
      [1732, 33, 54, 55],
      [1794, 36, 70, 51],
      [1870, 35, 62, 57],
      [2010, 34, 62, 57],
      [2151, 34, 63, 57],
      [2228, 40, 48, 52],
    ],
    FAR,
  ),
); // "Especial"
const SUN = wrists(
    [
      [1667, 330],
      [1734, 330],
      [1808, 329],
      [1887, 329],
    ],
    row(
      378,
      [
        [1630, 328, 66, 50],
        [1702, 326, 69, 52],
        [1776, 314, 69, 64],
        [1852, 313, 71, 65],
      ],
      FAR,
    ),
  ),
  THRUST = wrists(
    [
      [2190, 345],
      [2297, 347],
    ],
    row(
      378,
      [
        [2129, 328, 79, 50],
        [2219, 328, 81, 50],
      ],
      { foot: true, glare: true },
    ),
  ); // "Especial" to the right
const LEAP = row(
    null,
    [
      [1774, 517, 67, 72],
      [1853, 510, 67, 72],
      [1944, 498, 67, 72],
    ],
    { up: true },
  ),
  OVER = row(null, [[2023, 505, 72, 50]]),
  HEADLONG = row(null, [
    [2122, 510, 56, 77],
    [2193, 510, 46, 76],
    [2255, 510, 46, 76],
    [2316, 510, 56, 77],
  ]); // "Especial Up"
const SEEDS = row(
  null,
  [
    [1698, 859, 64, 65],
    [1766, 861, 72, 58],
    [1846, 852, 73, 61],
    [1930, 856, 73, 61],
  ],
  FAR,
); // "Especial Down"
const TURNS = row(1142, [
  [1626, 1081, 53, 61],
  [1686, 1080, 53, 62],
  [1745, 1089, 47, 53],
  [1802, 1090, 46, 52],
]); // "Final Smash"
const CROSSES = row(1586, [
  [1625, 1527, 55, 59],
  [1687, 1526, 52, 60],
]); // "TAUNT 1"
const SPREADS = row(
  1665,
  [
    [1626, 1617, 64, 48],
    [1764, 1615, 67, 50],
    [1912, 1615, 67, 50],
  ],
  FAR,
); // "TAUNT 2"
const FOURS = row(1743, [
  [1632, 1693, 67, 50],
  [1703, 1706, 71, 37],
  [1777, 1710, 71, 33],
  [1851, 1710, 71, 33],
  [1925, 1710, 71, 33],
  [1999, 1710, 71, 33],
]); // "TAUNT 3"
const HONES = row(1878, [
    [1568, 1829, 60, 49],
    [1632, 1828, 55, 50],
    [1756, 1828, 55, 50],
    [1817, 1829, 60, 49],
  ]),
  BOWS = row(1946, [
    [1570, 1895, 55, 51],
    [1635, 1895, 55, 51],
    [1701, 1896, 55, 50],
    [1770, 1896, 65, 50],
    [1844, 1897, 61, 49],
  ]),
  SAT = row(1942, [[2235, 1884, 50, 58]]); // "WIN", "LOSE"
const MEGA_STAND = row(1144, [[2323, 1088, 95, 56]], { left: true }),
  MEGA_HOLDS = wrists(
    [
      [1590, 1207],
      [1976, 1203],
    ],
    row(
      1260,
      [
        [1565, 1205, 98, 55],
        [1949, 1185, 100, 73],
      ],
      { left: true, up: true },
    ),
  ),
  MEGA_RUN = wrists([[1784, 1335]], row(null, [[1717, 1273, 147, 99]], FAR)),
  MEGA_CUT = wrists(
    [
      [1954, 1337],
      [2055, 1335],
      [2157, 1327],
    ],
    row(
      1376,
      [
        [1875, 1266, 92, 113],
        [1976, 1279, 135, 97],
        [2116, 1307, 70, 79],
        [2195, 1318, 69, 68],
      ],
      FAR,
    ),
  ); // "Final Smash"
/** The small sheet's: it gathers light in its hand behind it, and flings it out. */
const LOOSES = wrists(
  [
    [90, 66],
    [164, 66],
    [246, 71],
    [366, 62],
    [430, 36],
    [509, 43],
    [560, 60],
  ],
  row(
    104,
    [
      [66, 53, 69, 51],
      [142, 53, 69, 51],
      [217, 48, 65, 56],
      [294, 46, 75, 58],
      [392, 32, 57, 72],
      [467, 39, 60, 65],
      [535, 44, 60, 60],
    ],
    { foot: true, small: true },
  ),
);
/** A leap leaves the ground and comes down again. */
const arc = (high, frames) =>
  off(
    frames.map((_, i) => Math.round(Math.sin((i / (frames.length - 1)) * Math.PI) * high)),
    frames,
  );

// Each pose sheet the engine gets (buildPose in smash-poses.js); `pmd`: the PMD sprite's anim its rows not drawn on the sheet show, its
// blow on the pose's; without it they show the pose from the side. The basic attacks' hits are in patch 122.
const POSES = {
  // basic attacks and quick moves
  BladeChop: { side: pick(COMBO, [0, 1, 2, 3]), ticks: [4, 4, 4, 5], hit: 2, pmd: 'Attack' },
  HeelTurn: { side: pick(COMBO, [4, 5, 6, 7, 8]), ticks: [3, 3, 4, 5, 3], hit: 2, pmd: 'Swing' },
  PalmsOut: { side: [COMBO[9], ...off(3, [COMBO[10]]), COMBO[11], COMBO[12]], ticks: [4, 4, 4, 7], hit: 2, pmd: 'Attack' },
  LowClaws: { side: LOW_CLAWS, ticks: [3, 4, 4, 6], hit: 2, pmd: 'Attack' },
  TailBack: { side: TAIL_BACK, ticks: [4, 4, 8], hit: 2, pmd: 'Swing' },
  BackBlade: { side: BACKHAND, ticks: [4, 3, 3, 4, 5, 3], hit: 3, pmd: 'Swing' },
  TailHigh: { side: TAIL_HIGH, ticks: [4, 4, 4, 4, 3, 3], hit: 2, pmd: 'Swing' },
  RiseBlade: { side: off([0, 0, 4, 9, 8, 4, 0], RISING), ticks: [4, 3, 4, 3, 3, 3, 4], hit: 2, pmd: 'Hop' },
  FootLow: { side: FOOT_LOW, ticks: [4, 6, 4], hit: 1, pmd: 'Swing' },
  TailRound: { side: TAIL_ROUND, ticks: [4, 4, 3, 4, 4], hit: 1, pmd: 'Swing' },
  HandSpear: { side: [...off(6, [SPEAR[0]]), ...off(4, [SPEAR[1]]), ...off(2, [SPEAR[1]])], ticks: [5, 5, 5], hit: 1, pmd: 'Attack' },
  AirTail: { side: off([4, 8, 7, 3], AIR_TAIL), ticks: [4, 3, 5, 4], hit: 2, pmd: 'Swing' },
  TailBehind: { side: off([5, 8, 5, 3], TAIL_OVER), ticks: [4, 5, 4, 4], hit: 1, pmd: 'Swing' },
  TailUp: { side: off([4, 14, 6, 3], TAIL_UP), ticks: [4, 4, 5, 4], hit: 2, pmd: 'Hop' },
  DiveDown: { side: [...off(16, [DIVE[0]]), ...off(4, [DIVE[1]]), DIVE[2]], ticks: [5, 5, 6], hit: 1, pmd: 'Hop' },
  FlyKick: { side: off([6, 5, 8, 14], FLYING_KICK), ticks: [4, 4, 4, 5], hit: 1, pmd: 'Attack' },
  BackKick: { side: pick(BACK_KICK, [1, 0, 0, 1]), ticks: [4, 3, 5, 4], hit: 1, pmd: 'Swing' },
  LungeCut: { side: [...off(2, TURNS_BACK), ...off(3, LUNGE), LAND[0]], ticks: [3, 3, 7, 4], hit: 2, pmd: 'Attack' },
  SlamDown: { side: [...off(14, AIRBORNE), ...pick(SLAM, [1, 2, 2])], ticks: [4, 4, 4, 4], hit: 1, pmd: 'Hop' },
  SitPunch: { side: SITS, ticks: [4, 5, 4, 4], hit: 1, pmd: 'Attack' },
  RollsUp: { side: off(2, BALL), ticks: [2, 2, 2, 2], pmd: 'Rotate' },
  Sprints: { side: RUN, ticks: [3, 3, 3, 3, 3, 3], pmd: { anim: 'Walk', frames: [0, 1, 1, 2, 3, 3] } },
  DashesIn: { side: pick(DASH, [0, 1, 2, 3]), ticks: [3, 3, 3, 5], pmd: { anim: 'Attack', frames: [2, 3, 4, 8] } },
  // its moves
  BladeSwing: { side: SWING, ticks: [5, 5, 3, 4, 4, 5, 4], hit: 3, pmd: 'Swing' },
  LeapsUp: { side: off([4, 6, 8], LEAP), ticks: [3, 4, 4], pmd: { anim: 'Hop', frames: [2, 3, 4] } },
  TurnsOver: { side: off(6, [OVER[0], OVER[0]]), ticks: [3, 3], pmd: { anim: 'Hop', frames: [4, 5] } },
  SpinsDown: { side: off(3, HEADLONG), ticks: [2, 2, 2, 2], pmd: { anim: 'Rotate', frames: [0, 2, 4, 6] } },
  CastsSeeds: { side: off([2, 5, 6, 5], SEEDS), ticks: [5, 5, 5, 6], hit: 2, pmd: 'Shoot' },
  LoosesDragon: { side: LOOSES, ticks: [5, 5, 4, 5, 6, 6, 5], hit: 3, pmd: 'Shoot' },
  SunCuts: { side: [DASH[0], THRUST[0], THRUST[1], LAND[0]], ticks: [3, 6, 8, 5], hit: 1, pmd: 'Attack' },
  DrawsSun: { side: SUN, ticks: [6, 6, 6, 6], pmd: { anim: 'Charge', frames: [0, 2, 4, 6] } },
  SquaresUp: { side: TURNS, ticks: [7, 7, 6, 8], pmd: { anim: 'Charge', frames: [0, 2, 4, 6] } },
  CrossesArms: { side: pick(CROSSES, [0, 1, 1]), ticks: [5, 7, 7], pmd: { anim: 'Charge', frames: [0, 4, 6] } },
  SpreadsArms: { side: SPREADS, ticks: [5, 7, 7], hit: 1, pmd: { anim: 'Charge', frames: [0, 4, 6] } },
  OnFours: { side: FOURS, ticks: [5, 6, 6, 6, 6, 8], pmd: { anim: 'Charge', frames: [0, 2, 4, 6, 8, 9] } },
  HonesBlades: { side: HONES, ticks: [5, 4, 6, 4], pmd: { anim: 'Charge', frames: [0, 2, 4, 6] } },
  LooksSkyward: { side: BECKONS, ticks: [5, 6, 9], pmd: { anim: 'Charge', frames: [0, 4, 6] } },
  Grips: { side: GRAB, ticks: [5, 5, 5, 4], hit: 1, pmd: 'Attack' },
  Ducks: { side: DUCK, ticks: [4, 5], pmd: { anim: 'Charge', frames: [0, 4] } },
  GuardArms: { side: [GUARD[0], GUARD[0]], ticks: [6, 6], pmd: { anim: 'Charge', frames: [0, 2] } },
  Blurs: { side: FADE, ticks: [2, 2], pmd: { anim: 'Rotate', frames: [0, 4] } },
  Lands: { side: LAND, ticks: [4, 5], pmd: { anim: 'Hop', frames: [8, 9] } },
  Reels: { side: [...HURT, ...STUN], ticks: [5, 6, 5, 6], pmd: 'Hurt' },
  FallsFlat: { side: [...off([8, 12, 3], FLUNG), FLAT[0], FLAT[0], ...RISES], ticks: [4, 4, 4, 9, 9, 6, 5], pmd: 'Hurt' },
  HoldsHead: { side: DIZZY, ticks: [6, 6, 6], pmd: { anim: 'Hurt', frames: [1, 1, 1] } },
  SitsDown: { side: [SAT[0], SAT[0]], ticks: [8, 8], pmd: { anim: 'Sleep', frames: [0, 1] } },
  Win: { side: [HONES[0], HONES[1], HONES[2], HONES[3], HONES[0], HONES[1], HONES[2], ...BOWS], ticks: [6, 4, 9, 4, 6, 4, 9, 7, 6, 6, 9, 60] },
}; // prettier-ignore
/** Mega Sceptile's, whose leaves of light the engine draws: whirling over its head, held out as it runs, and cutting. */
const MEGA_POSES = {
  BladesWhirl: { side: [MEGA_HOLDS[0], MEGA_HOLDS[1]], ticks: [5, 6], pmd: { anim: 'Charge', frames: [0, 5] } },
  BladesRun: { side: off(2, [MEGA_RUN[0], MEGA_RUN[0]]), ticks: [4, 4], pmd: { anim: 'Walk', frames: [0, 2] } },
  BladesCut: { side: MEGA_CUT, ticks: [4, 5, 6, 6], hit: 1, pmd: 'Swing' },
  BracesUp: { side: [MEGA_STAND[0], MEGA_STAND[0]], ticks: [6, 6], pmd: { anim: 'Charge', frames: [0, 4] } },
}; // prettier-ignore

const numbers = (colour) => colour.split(',').map(Number);
/** The sheets, one pixel for each 2x2 of the picture. */
const img = smashSheet('sprite_sceptile_super_smash_flash_2_by_jhony_rex_df20r98.png'), smallImg = smashSheet('df20r98-7febccc3-3b73-45c2-93d0-f9a4d26f8d6e.png'); // prettier-ignore
const at = (x, y, sheet = img) => sheet.data.subarray((y * 2 * sheet.width + x * 2) * 4, (y * 2 * sheet.width + x * 2) * 4 + 3).join();
const BACKGROUND = at(1300, 1100), SMALL_BACKGROUND = at(300, 200, smallImg), GROUND = '51,51,51', TWIG = new Set(['58,43,27', '108,80,49']); // prettier-ignore
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]], BESIDE = [...AROUND, [1, 1], [-1, 1], [1, -1], [-1, -1]]; // prettier-ignore

/** The pixels of a frame as 'r,g,b' of the sheet: the largest drawing in it, without the light on it, and what a blow leaves in the air. */
function cutOut({ box: [x0, y0, w, h], air, streaks, small, glare }) {
  const all = Array.from({ length: w * h }, (_, i) => at(x0 + (i % w), y0 + Math.floor(i / w), small ? smallImg : img));
  let px = all.map((colour) => (COLOURS[colour] && !(glare && COLOURS[colour] === WHITE) ? colour : null));
  const around = (i) =>
    BESIDE.filter(([dx]) => (i % w) + dx >= 0 && (i % w) + dx < w)
      .map(([dx, dy]) => px[i + dx + dy * w])
      .filter(Boolean);
  // where a leaf or a spark of light lies on it, it is what is round that
  for (let n = 0; n < 4; n++)
    px = px.map((colour, i) => {
      if (colour || all[i] === BACKGROUND || all[i] === SMALL_BACKGROUND || all[i] === GROUND || TWIG.has(all[i]) || (air && AIR[all[i]]))
        return colour;
      const near = around(i);
      return near.length > 4
        ? near.reduce((best, c) => (near.filter((o) => o === c).length > near.filter((o) => o === best).length ? c : best))
        : null;
    });
  const rest = new Set(px.keys().filter((i) => px[i]));
  let largest = streaks ? [...rest] : [];
  for (const start of streaks ? [] : rest) {
    const part = [start];
    rest.delete(start);
    for (const i of part) for (const [dx, dy] of BESIDE) if ((i % w) + dx >= 0 && (i % w) + dx < w && rest.delete(i + dx + dy * w)) part.push(i + dx + dy * w); // prettier-ignore
    if (part.length > largest.length) largest = part;
  }
  const own = new Set(largest);
  return px.map((colour, i) => (own.has(i) ? colour : air && AIR[all[i]] ? all[i] : null));
}

const REDS = new Set(['191,46,34', '247,73,50', '126,30,22', '47,12,9']),
  BELT = 18;
/** The mouth of those that show their back or hide their face, by the corner of their box. */
const MOUTHS = {
  '342,785': [14, 9], '2122,510': [31, 72], '2316,510': [25, 72], '1701,1896': [45, 15], '517,889': [54, 16], '493,788': [14, 27], '66,898': [20, 10], '586,887': [24, 13], '785,885': [45, 12], '862,899': [25, 5], '66,968': [10, 12], '129,967': [5, 12], '663,952': [53, 16],
  '744,947': [30, 14], '862,953': [18, 9], '131,1072': [12, 17], '166,1544': [38, 28], '347,1736': [8, 18], '418,1736': [8, 18], '485,1824': [27, 17], '344,1907': [32, 10], '541,1907': [28, 10],
  '383,2019': [24, 26], '452,2023': [38, 24], '1870,35': [38, 9], '2010,34': [38, 10], '2151,34': [38, 10], '1698,859': [51, 14], '725,616': [6, 11], '517,456': [41, 14], '2116,1307': [38, 16], '2195,1318': [38, 12],
}; // prettier-ignore
/** The middle of the red of its eye and mouth in a frame: the topmost red there is, but for that of its belt, which is larger and lower. */
function mouthOf({ box: [x0, y0, w, h] }, px) {
  if (MOUTHS[`${x0},${y0}`]) return MOUTHS[`${x0},${y0}`];
  const rest = new Set(px.keys().filter((i) => REDS.has(px[i]))),
    parts = [];
  for (const start of rest) {
    const part = [start];
    rest.delete(start);
    for (const i of part) for (const [dx, dy] of BESIDE) if (rest.delete(i + dx + dy * w)) part.push(i + dx + dy * w);
    if (part.length > 2 && (part.length < BELT || part[0] < w * h * 0.4)) parts.push(part);
  }
  if (!parts.length) throw new Error(`${x0},${y0}: no mouth found`);
  const top = Math.floor(parts[0][0] / w),
    face = parts.filter((part) => Math.floor(part[0] / w) < top + 5).flat();
  return [face.reduce((sum, i) => sum + (i % w), 0) / face.length, face.reduce((sum, i) => sum + Math.floor(i / w), 0) / face.length + 1];
}

/** A frame PMD's size and in its colours, as a picture of its own with 1 px round it (drawSmall), and its mouth there, [x, y]. */
function drawing(frame) {
  const { box: [, , w, h], streaks } = frame, px = cutOut(frame), get = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? px[y * w + x] : null); // prettier-ignore
  const isEdge = (x, y) =>
    !streaks && COLOURS[get(x, y)] === BLACK && AROUND.some(([dx, dy]) => !get(x + dx, y + dy) || AIR[get(x + dx, y + dy)]);
  const colourAt = (x, y) => (!get(x, y) || isEdge(x, y) ? null : AIR[get(x, y)] || (streaks && COLOURS[get(x, y)] === BLACK ? DEEP : COLOURS[get(x, y)])); // prettier-ignore
  return {
    small: drawSmall({ w, h, scale: SCALE, colourAt, isEdge, lineWeight: LINE_WEIGHT }),
    mouth: mouthOf(frame, px).map((v) => v * SCALE + 1),
  };
}

/** The poses of a row of the sheet, PMD's size. */
const BODY = new Set(Object.values(COLOURS));
const posesOf = (frames) =>
  frames.map((frame) => {
    const { small, mouth } = drawing(frame),
      spot = ([x, y]) => ({ x: (x - frame.box[0]) * SCALE + 1, y: (y - frame.box[1]) * SCALE + 1 });
    const pose = cutPose({ img: small, toColour: (colour) => colour, isBody: (colour) => BODY.has(colour), head: () => [mouth] }, [0, 0, small.width, small.height], { base: Math.round((frame.base - frame.box[1]) * SCALE) + 2, left: frame.left }); // prettier-ignore
    const points = Array.from(pose.body, (on, i) => on && [i % pose.w, Math.floor(i / pose.w)]).filter(Boolean);
    const [x, y] = points.reduce((best, p) => ((frame.up ? best[1] - p[1] : (p[0] - best[0]) * (frame.left ? -1 : 1)) > 0 ? p : best));
    return {
      ...pose,
      centroid: trunk(pose),
      ...((frame.foot || frame.up) && { marks: { rh: { x, y }, lh: frame.wrist ? spot(frame.wrist) : { x, y } } }),
    };
  });

/** `read`, which reads each of its PMD sheets once only: many poses share one. */
const once =
  (read, kept = new Map()) =>
  (anim) =>
    kept.get(anim) || kept.set(anim, read(anim)).get(anim);
const SHINY_COLOURS = new Map(Object.entries(SHINY).map(([colour, to]) => [colour, numbers(to)]));
for (const [dex, poses] of [
  ['0254', POSES],
  ['0254m', MEGA_POSES],
]) {
  const { species, table, pmdSheet, pmdMarkers } = bakedSprite(dex, SITE);
  const look = { poses: posesOf, table, pmdSheet: once(pmdSheet), pmdMarkers: once(pmdMarkers) };
  const built = Object.entries(poses).map(([name, spec]) => {
    const pmd = typeof spec.pmd === 'string' ? { anim: spec.pmd, frames: beside(species.anims[spec.pmd], spec.ticks.length, spec.hit) } : spec.pmd; // prettier-ignore
    return buildPose(name, { ...spec, pmd }, look);
  });
  writeLooks([{ dex: `${dex}s`, built, species }, { dex: `${dex}s`, shiny: true, built, colours: SHINY_COLOURS, species }], SITE); // prettier-ignore
  console.log(built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
}
