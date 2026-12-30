// Builds the poses Meowscarada has for its basic attacks and its own looks of moves (engine patch 106-meowscarada-moves) from
// XxAlexsmashxX's Smash-style sheet "Meowscarada" (deviantart.com/xxalexsmashxx; kept in docs/smash). It keeps its PMD sheets for
// everything else; the engine adds these poses to them as it loads them (engine patch 25-sheet-art). How to do the same for another
// Pokémon: docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/0908s/<Pose>.png and its markers in public/baked2/0908s.json; the same in public/baked2/shiny
//   the poses' tables: public/assets/sprites/anims.json
//
// How the poses are laid out and baked: smash-poses.js. The sheet draws Meowscarada two and a half times as large as PMD: every pose is
// cut down by one SCALE, so that it neither swells nor shrinks as it goes from one to the other (tests/sprites/smash-poses.test.js), and
// takes PMD's colours; its eyes, too small to survive that, are drawn again as PMD draws them. What its arms and its legs leave in the
// air stays in the poses, without an outline; petals, leaves, darkness and light are left out: the engine draws them
// (meowscarada-smash-fx.js). The head marker is at its mouth, or, where it holds out its palm, there; the hands' at the paw or the foot
// it strikes with.
//
// Run from the repository root: node tools/sprites/meowscarada-smash.js   (it writes all of the above again each time)
const { beside, buildPose, cutPose, drawSmall, pmdSprite, smashSheet, smearOf, trunk, writeLooks } = require('./smash-poses');

const SCALE = 0.42, DEX = '0908'; // prettier-ignore
/** How much a pixel of a line within the body counts as the frame is made smaller. */
const LINE_WEIGHT = 0.5;

// The sheet's colours to PMD Meowscarada's
const BLACK = '0,0,0', WHITE = '255,255,255', FUR = '225,242,201', FUR_SHADE = '156,201,136', MASK = '36,46,43', MASK_SHADE = '19,35,32', LEG = '65,68,65', LEAF = '108,167,76', LEAF_SHADE = '80,137,88', LEAF_DEEP = '44,75,48', COLLAR = '231,63,103', PETAL = '255,149,180', MARK = '22,130,27'; // prettier-ignore
const EYE_WHITES = new Set(['249,251,251', '252,252,252']), EYES = new Set([...EYE_WHITES, '239,117,173', '181,81,118']);
const COLOURS = {
  '209,231,185': FUR, '139,153,123': FUR_SHADE, '82,85,74': LEG, '49,69,41': MASK, '33,47,26': MASK_SHADE, '82,116,63': LEG, '40,153,57': LEAF, '36,111,42': LEAF_SHADE, '22,78,33': LEAF_DEEP,
  '222,77,132': PETAL, '152,54,81': COLLAR, '249,251,251': MASK, '239,117,173': MASK, '181,81,118': MASK, '43,70,40': MASK, '53,120,58': LEAF_SHADE,
  '0,0,0': BLACK, '9,32,13': BLACK, '127,0,0': BLACK, '4,4,4': BLACK, '1,1,1': BLACK, '9,0,1': BLACK, '98,66,0': BLACK, '43,43,43': BLACK, '6,6,6': BLACK, '20,20,20': BLACK, '23,23,23': BLACK, '10,21,13': BLACK, '26,36,20': BLACK, '33,36,33': BLACK,
  '231,124,148': PETAL, '201,74,116': COLLAR, '228,92,92': COLLAR, '252,252,252': MASK, // its rose, the pads of its paws
}; // prettier-ignore
/** What a blow leaves in the air: its paw's, its claws' in the dark, and its bare claws'. */
const PAW_AIR = { '209,231,185': '238,248,222', '139,153,123': '196,220,178' };
const DARK_AIR = { '177,101,202': '190,90,226', '226,170,237': '236,190,250', '112,46,133': '116,44,150', '241,214,245': '250,232,255' };
const CLAW_AIR = { '222,223,227': '246,248,250', '138,139,140': '176,186,190', '187,188,187': '214,220,222', '82,83,87': '120,130,134' };
const LEG_AIR = { '49,69,41': '74,92,84' };
/** Its foot, where the sheet has it glow for Low Sweep. */
const FOOT = { '255,134,0': MASK };
/** Its hand in the dark ("dthrow"). */
const DARK_HAND = { '226,170,237': '236,190,250', '177,101,202': '190,90,226', '112,46,133': '116,44,150' };
/** The petals and the bolts at its paw as it is a blur. */
const BLUR = { '33,47,26': MASK, '237,28,36': '255,70,120', '214,112,165': '255,170,206', '69,8,37': '120,16,72', '243,24,93': '250,50,120', '116,14,63': '170,24,90', '11,3,111': '96,20,110' };
const BOLT_BLUR = { '33,47,26': MASK, '237,28,36': '255,190,40', '247,247,247': '255,255,250', '247,165,0': '255,190,40', '255,255,8': '255,240,80', '255,189,53': '255,214,80', '196,132,0': '226,160,20' };
/** The jewel over its head as it is Terastallized, a bunch of flowers of light, and its fur as it shines. */
const JEWEL = {
  '192,197,103': '214,206,90', '167,154,65': '184,160,56', '251,251,109': '255,248,120', '79,32,45': '110,30,56', '66,166,64': '66,166,84', '145,57,66': '176,46,80', '174,238,180': '174,238,190', '106,221,121': '106,221,140',
  '208,90,112': '236,96,130', '255,254,236': WHITE, '213,136,79': '226,136,70', '226,154,167': '255,170,190', '164,104,51': '170,96,46', '111,70,34': '120,70,34', '120,214,136': '120,214,150', '44,86,133': '60,110,190', '24,49,75': '40,70,130', '46,136,184': '80,170,230', '255,253,229': WHITE,
  '235,244,223': FUR, '235,146,180': PETAL,
}; // prettier-ignore
/** What PMD's colours are in its shiny sheets (which are the same drawings). */
const SHINY = { [FUR]: '215,238,209', [FUR_SHADE]: '136,201,152', [MASK]: '36,44,46', [MASK_SHADE]: '19,33,35', [LEG]: '62,74,73', [LEAF]: '76,167,125', [LEAF_SHADE]: '80,137,111', [LEAF_DEEP]: '44,75,70', [COLLAR]: '122,95,181', [PETAL]: '167,142,209', [MARK]: '55,142,111' };

// The poses, [x, y, w, h] on the sheet, under the sheet's own headings. `base`: the y of the ground under a row, or null: each frame's
// own lowest pixel; `how`: `air`: what a blow leaves in the air is there too, in these colours; `lit`: what is not its body; `left`: it
// faces left; `foot`: it strikes with its foot; `palm`: it holds out its palm, where what it throws leaves it; `hand`: its paw, where that is not the
// front-most of it.
const row = (base, boxes, how) => boxes.map((box) => ({ base: base ?? box[1] + box[3], box, ...how }));
const pick = (frames, order) => order.map((i) => frames[i]);
const off = (up, frames) => frames.map((frame, i) => ({ ...frame, base: frame.base + (Array.isArray(up) ? up[i] : up) }));
/** The frames, those whose numbers are in `hows` with what is said there. */
const but = (frames, hows) => frames.map((frame, i) => ({ ...frame, ...hows[i] }));
const CROUCH = row(113, [[596, 62, 47, 52]]); // "Crouch"
const RUN = row(293, [[339, 230, 47, 63], [387, 229, 46, 64], [433, 229, 47, 65], [480, 230, 47, 63], [528, 229, 46, 64], [574, 229, 47, 65]]); // "Run"
const JUMP = row(null, [[26, 321, 49, 64], [80, 315, 47, 67], [130, 311, 47, 69], [182, 315, 46, 66], [231, 321, 51, 64]]); // "Jump"
const COMBO = but(row(476, [[25, 412, 49, 64], [79, 412, 49, 64], [136, 412, 56, 64], [197, 412, 53, 64], [257, 412, 47, 64], [336, 412, 59, 64], [406, 412, 61, 64], [475, 412, 54, 64], [535, 412, 49, 64], [590, 412, 47, 64], [651, 412, 71, 64], [733, 412, 56, 64], [804, 412, 49, 64]]), { 2: { air: PAW_AIR }, 5: { air: PAW_AIR }, 10: { air: PAW_AIR }, 11: { air: PAW_AIR } }); // "Attacks"
const SPREAD = row(null, [[26, 505, 47, 67], [77, 506, 47, 66], [127, 506, 47, 66]]); // their "(Aerial)"
const DARK_SLAP = but(row(667, [[31, 603, 47, 64], [87, 603, 71, 64], [164, 603, 56, 64], [243, 603, 49, 64]]), { 1: { air: DARK_AIR }, 2: { air: DARK_AIR } }); // "Left/Right Smash"
const KICK = but(row(766, [[31, 694, 47, 72], [99, 694, 70, 72], [170, 694, 72, 72], [244, 694, 58, 72]], { foot: true }), { 1: { air: LEG_AIR } }); // "(Tilt)"
const POUNCE = row(766, [[379, 703, 49, 64], [433, 700, 49, 65], [490, 701, 67, 65], [562, 720, 63, 47], [631, 714, 59, 53], [697, 715, 40, 52], [744, 703, 49, 64]]); // beside it
const KNEE = but(row(null, [[23, 790, 47, 66], [90, 790, 67, 66], [158, 790, 64, 66], [224, 790, 47, 66]]), { 1: { air: DARK_AIR }, 2: { air: DARK_AIR } }); // its "(Aerial)"
const BACK_KICK = row(null, [[75, 871, 61, 57], [140, 871, 69, 57], [213, 871, 77, 57], [296, 870, 61, 57]], { left: true, foot: true }); // under it
const UP = but(row(1195, [[25, 1131, 47, 64], [76, 1118, 51, 77], [127, 1118, 51, 77], [178, 1118, 51, 77], [229, 1132, 51, 63], [285, 1131, 51, 64]]), { 1: { air: PAW_AIR }, 2: { air: PAW_AIR }, 3: { air: PAW_AIR } }); // "(Up Tilt)"
const OVERHEAD = but(row(null, [[24, 1234, 47, 70], [77, 1235, 47, 69], [132, 1224, 69, 83], [204, 1241, 73, 67], [297, 1237, 47, 66]]), { 2: { air: { ...PAW_AIR, ...DARK_AIR } } }); // its "(Aerial)"
const PALMS = row(1402, [[23, 1331, 47, 72], [75, 1331, 47, 72], [126, 1339, 49, 64], [190, 1351, 50, 52], [286, 1352, 52, 51], [411, 1353, 51, 50], [690, 1339, 49, 64]]); // "Down + A"
const SWEEP = row(1479, [[25, 1428, 47, 52], [112, 1427, 50, 53], [199, 1427, 62, 53], [286, 1427, 62, 53], [373, 1427, 51, 53]], { lit: FOOT, foot: true }); // "(Down Tilt)"
const STOMP = row(null, [[26, 1505, 47, 67], [74, 1505, 47, 69], [122, 1505, 47, 66], [170, 1505, 47, 69], [218, 1505, 47, 66], [267, 1504, 47, 69]], { lit: FOOT, foot: true }); // its "(Aerial)"
const WAVE = row(1669, [[25, 1597, 65, 72], [100, 1597, 65, 72], [173, 1597, 65, 72], [244, 1597, 65, 72]]); // "B": Flower Trick
const WIND_UP = [...row(1746, [[27, 1681, 49, 65]]), ...row(1746, [[80, 1681, 52, 65]], { hand: [93, 1700], lit: { '243,24,93': FUR, '237,28,36': FUR } })]; // "B + Left/Right": Foul Play
const DASH = row(1746, [[283, 1699, 90, 47], [377, 1705, 92, 41]], { lit: BLUR, isBlur: true }), BOLT_DASH = row(2384, [[1460, 2338, 90, 46], [1553, 2344, 90, 40]], { lit: BOLT_BLUR, isBlur: true }); // its dash; on the right: Thunder Punch's
const TWIRL = row(null, [[25, 1845, 47, 67], [80, 1850, 47, 62]]); // "B + Up": Petal Blizzard
const VINE = row(1999, [[27, 1935, 49, 64], [86, 1947, 47, 53], [139, 1949, 47, 51], [192, 1949, 47, 51], [240, 1935, 49, 64]]); // "B + Down": Grass Knot
const HURT = row(2100, [[24, 2036, 55, 64], [90, 2046, 50, 54], [222, 2029, 45, 71]]); // "Damage"
const ROLL = row(null, [[24, 2129, 38, 54], [68, 2128, 45, 55], [119, 2138, 54, 38], [180, 2133, 55, 45], [29, 2190, 38, 54], [74, 2190, 45, 55], [123, 2203, 54, 38], [183, 2193, 55, 45]]); // "(Rolling)"
const LOOKS_ROUND = row(2198, [[265, 2125, 49, 73]]), GUARD = row(2198, [[335, 2135, 51, 64]]), TURNED = row(2198, [[416, 2131, 59, 66]], { left: true }); // "Shield", and beside it
const FLOATS = row(null, [[433, 2222, 58, 69], [499, 2222, 52, 69]]); // "swim"
const GRAB = row(2344, [[33, 2281, 42, 64], [81, 2281, 52, 64], [139, 2281, 45, 64]], { palm: true }); // under it
const HOLDS = row(null, [[37, 2354, 52, 64], [92, 2350, 51, 67]], { palm: true });
const DARK_PAW = but(row(2480, [[32, 2429, 47, 52], [89, 2429, 54, 52], [145, 2429, 55, 52], [200, 2429, 47, 52]], { lit: DARK_HAND }), {}); // "dthrow"
const INTRO = row(2585, [[332, 2512, 47, 69], [384, 2516, 46, 66], [433, 2522, 51, 64], [490, 2534, 47, 52], [542, 2522, 49, 64]]); // "Intro"
const TAUNT = row(2687, [[28, 2615, 58, 72], [89, 2615, 58, 72], [150, 2615, 56, 72], [209, 2615, 56, 72], [267, 2615, 56, 72], [327, 2613, 56, 74], [387, 2620, 58, 67], [448, 2615, 58, 72]]); // "Taunt"
const STRETCH = row(2706, [[635, 2672, 47, 34], [756, 2659, 61, 47], [819, 2660, 61, 46], [882, 2661, 61, 45], [950, 2672, 47, 34]]); // beside it
const WIN = row(2789, [[28, 2711, 52, 78], [84, 2711, 52, 78], [139, 2711, 48, 78], [190, 2711, 48, 78], [241, 2711, 48, 78], [293, 2714, 48, 75], [345, 2717, 55, 72]], { left: true }); // "Win"
const LOSE = row(2793, [[446, 2721, 56, 72], [506, 2721, 56, 72], [567, 2721, 56, 72]]); // "Lose"
const TERA = row(2911, [[430, 2814, 57, 97], [495, 2812, 50, 99], [549, 2814, 57, 97], [610, 2814, 67, 97], [680, 2811, 67, 100], [752, 2811, 67, 100], [895, 2811, 67, 100], [965, 2811, 67, 100]], { lit: JEWEL }); // "(Final Smash)"
const BARE_CLAWS = but(row(1972, [[1606, 1903, 47, 69], [1666, 1903, 71, 69], [1750, 1903, 54, 69], [1821, 1903, 47, 69]]), { 1: { air: CLAW_AIR }, 2: { air: CLAW_AIR } }); // on the right, from the top: Slash
const HANDSTAND = row(null, [[1121, 1820, 57, 61], [1198, 1812, 57, 69], [1275, 1806, 57, 77], [1352, 1812, 57, 69], [1429, 1820, 57, 61]], { foot: true }); // "Upair"
const AIR_JAB = row(null, [[1410, 1718, 47, 66], [1469, 1718, 54, 66], [1526, 1718, 55, 66], [1583, 1718, 46, 66]]); // "Nair"
const FLOWN_KICK = row(null, [[1695, 1715, 47, 71], [1746, 1721, 69, 57], [1821, 1716, 47, 69]], { foot: true }); // beside it
const LOW_PAW = row(1964, [[1334, 1912, 47, 52], [1391, 1912, 54, 52], [1447, 1912, 55, 52], [1502, 1912, 47, 52]]);
const LOW_KICK = row(1972, [[1071, 1903, 46, 67], [1134, 1905, 53, 64], [1192, 1905, 53, 64], [1245, 1903, 46, 67]], { foot: true });
const JAB = row(1701, [[1440, 1638, 47, 64], [1494, 1638, 59, 64], [1558, 1638, 61, 64], [1759, 1638, 54, 64], [1819, 1638, 49, 64]], { palm: true }); // beside "Upsmash"
const SPRINT = row(2214, [[1360, 2143, 47, 72], [1412, 2143, 47, 72], [1463, 2151, 49, 64], [1517, 2154, 47, 60], [1569, 2153, 46, 60], [1621, 2155, 47, 60], [1672, 2155, 47, 60], [1724, 2151, 49, 64]]); // "dash"
/** A leap leaves the ground and comes down again. */
const arc = (high, frames) => off(frames.map((_, i) => Math.round(Math.sin((i / (frames.length - 1)) * Math.PI) * high)), frames);

// Each pose sheet the engine gets (buildPose in smash-poses.js); `pmd`: the PMD sprite's anim its rows not drawn on the sheet show, its
// blow on the pose's; without it they show the pose from the side. The basic attacks' hits are in patch 106.
const POSES = {
  // basic attacks and quick moves
  PalmPunch: { side: pick(COMBO, [0, 1, 2, 3, 4]), ticks: [3, 4, 3, 5, 4], hit: 2, pmd: 'Attack' },
  JabThrust: { side: pick(COMBO, [8, 5, 6, 7]), ticks: [3, 3, 6, 4], hit: 2, pmd: 'Attack' },
  SlapSpin: { side: pick(COMBO, [9, 10, 11, 12]), ticks: [4, 3, 5, 5], hit: 1, pmd: 'Swing' },
  HighKick: { side: KICK, ticks: [4, 3, 6, 5], hit: 1, pmd: 'Attack' },
  PounceRake: { side: POUNCE, ticks: [3, 3, 4, 5, 5, 4, 3], hit: 2, pmd: 'Attack' },
  KneeSlash: { side: off(10, KNEE), ticks: [4, 4, 4, 5], hit: 1, pmd: 'Attack' },
  BackKick: { side: arc(12, [JUMP[0], ...BACK_KICK, JUMP[4]]), ticks: [3, 3, 3, 5, 3, 3], hit: 3, pmd: 'Attack' },
  HandstandKick: { side: arc(18, HANDSTAND), ticks: [4, 3, 6, 3, 4], hit: 2, pmd: 'Hop' },
  RiseArm: { side: UP, ticks: [3, 3, 3, 4, 4, 4], hit: 1, pmd: 'Swing' },
  OverClaws: { side: arc(12, OVERHEAD), ticks: [3, 4, 4, 5, 4], hit: 2, pmd: 'Swing' },
  TwinPalms: { side: PALMS, ticks: [3, 3, 3, 3, 6, 5, 3], hit: 4, pmd: 'Attack' },
  LegSweep: { side: SWEEP, ticks: [4, 3, 5, 4, 4], hit: 2, pmd: 'Swing' },
  AirStomp: { side: off(10, STOMP), ticks: [3, 4, 3, 4, 3, 3], hit: 1, pmd: 'Hop' },
  LowPaw: { side: LOW_PAW, ticks: [4, 3, 6, 4], hit: 1, pmd: 'Attack' },
  LowKicks: { side: LOW_KICK, ticks: [4, 3, 6, 4], hit: 1, pmd: 'Attack' },
  AirJab: { side: off(9, AIR_JAB), ticks: [4, 3, 6, 4], hit: 1, pmd: 'Attack' },
  FlownKick: { side: arc(12, FLOWN_KICK), ticks: [4, 8, 5], hit: 1, pmd: 'Attack' },
  BareClaws: { side: BARE_CLAWS, ticks: [4, 3, 5, 5], hit: 1, pmd: 'Swing' },
  PalmLeaf: { side: JAB, ticks: [4, 3, 6, 4, 4], hit: 2, pmd: 'Shoot' },
  TumbleRoll: { side: ROLL, ticks: [2, 2, 2, 2, 2, 2, 2, 2], pmd: 'Rotate' },
  LeanRun: { side: RUN, ticks: [2, 2, 2, 2, 2, 2], pmd: 'Walk' },
  // its moves
  DarkSlap: { side: DARK_SLAP, ticks: [4, 3, 5, 5], hit: 1, pmd: 'Swing' },
  Sprints: { side: pick(SPRINT, [3, 4, 5, 6]), ticks: [2, 2, 2, 2], pmd: 'Walk' },
  CrossesArms: { side: pick(SPRINT, [0, 1, 2]), ticks: [5, 5, 5], pmd: 'Charge' },
  ToeSpin: { side: off(4, SPREAD), ticks: [6, 5, 5], pmd: { anim: 'Rotate', frames: [0, 3, 6] } },
  CapeWave: { side: WAVE, ticks: [6, 6, 6, 8], hit: 3, pmd: 'Double' },
  VineCall: { side: VINE, ticks: [5, 5, 6, 6, 5], hit: 1, pmd: 'Attack' },
  WindUp: { side: WIND_UP, ticks: [5, 8], pmd: 'Charge' },
  BlurDash: { side: DASH, ticks: [2, 2], pmd: { anim: 'Walk', frames: [0, 2] } },
  BoltDash: { side: BOLT_DASH, ticks: [2, 2], pmd: { anim: 'Walk', frames: [0, 2] } },
  Twirling: { side: off(5, TWIRL), ticks: [4, 4], pmd: { anim: 'Rotate', frames: [2, 6] } },
  PalmOut: { side: GRAB, ticks: [5, 6, 7], hit: 1, pmd: 'Shoot' },
  PalmHold: { side: [HOLDS[0], HOLDS[0]], ticks: [8, 8], pmd: 'Shoot' },
  DarkPaw: { side: DARK_PAW, ticks: [5, 4, 6, 5], hit: 1, pmd: 'Attack' },
  RoseTrick: { side: TAUNT, ticks: [10, 6, 4, 4, 6, 5, 9, 9], pmd: 'Double' },
  HandsFolded: { side: LOSE, ticks: [8, 8, 8], pmd: 'Idle' },
  CatStretch: { side: STRETCH, ticks: [8, 7, 9, 9, 8], pmd: 'Charge' },
  Preens: { side: [LOOKS_ROUND[0], TAUNT[5], TAUNT[6]], ticks: [10, 6, 12], pmd: 'Idle' },
  Floats: { side: off(8, FLOATS), ticks: [6, 6], pmd: { anim: 'Hop', frames: [4, 5] } },
  GuardArms: { side: [GUARD[0], TURNED[0]], ticks: [6, 6], pmd: 'Charge' },
  Leaps: { side: [CROUCH[0], ...off(10, pick(JUMP, [1, 2, 3])), JUMP[4]], ticks: [5, 4, 5, 5, 5], hit: 2, pmd: 'Hop' },
  LandsLow: { side: [INTRO[2], INTRO[3], INTRO[4]], ticks: [5, 7, 5], pmd: 'Hurt' },
  Winces: { side: HURT, ticks: [5, 5, 6], pmd: 'Hurt' },
  TeraStand: { side: pick(TERA, [0, 1, 2]), ticks: [7, 7, 8] },
  TeraCast: { side: pick(TERA, [3, 4, 5, 6, 7]), ticks: [6, 5, 5, 6, 6], hit: 3 },
  Win: { side: WIN, ticks: [16, 7, 5, 5, 7, 8, 60] },
}; // prettier-ignore

const numbers = (colour) => colour.split(',').map(Number);
const img = smashSheet('meowscarada_sprite_sheet_credits_desc_by_xxalexsmashxx_dgsr5ag.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0), AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // prettier-ignore

/** The parts of a frame that hang together by the pixels `test` takes, as lists of their numbers. */
function parts(px, w, test) {
  const rest = new Set(px.keys().filter((i) => test(px[i], i))), found = []; // prettier-ignore
  for (const start of rest) {
    const part = [start];
    rest.delete(start);
    for (const i of part)
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((i % w) + dx >= 0 && (i % w) + dx < w && rest.delete(i + dy * w + dx)) part.push(i + dy * w + dx); // prettier-ignore
    found.push(part);
  }
  return found;
}

/** The pixels of a frame as 'r,g,b' of the sheet, of the `colours` that are its own: those that hang together with its largest drawing, or all (`isBlur`). */
function cutOut([x0, y0, w, h], colours, isBlur) {
  const px = Array.from({ length: w * h }, (_, i) => at(x0 + (i % w), y0 + Math.floor(i / w))).map((colour) => (colours[colour] ? colour : null)); // prettier-ignore
  if (isBlur) return px;
  const own = new Set(parts(px, w, Boolean).sort((a, b) => b.length - a.length)[0]);
  return px.map((colour, i) => (own.has(i) ? colour : null));
}

/** A frame PMD's size and in its colours, as a picture of its own with 1 px round it (drawSmall), and its eyes there, left to right, [x, y]. */
function drawing({ box, air = {}, lit = {}, isBlur, left: isLeft }) {
  const [, , w, h] = box, colours = { ...air, ...COLOURS, ...lit }; // prettier-ignore
  const px = cutOut(box, colours, isBlur), get = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? px[y * w + x] : null); // prettier-ignore
  const eyes = parts(px, w, (colour) => EYES.has(colour)).filter((part) => part.some((i) => EYE_WHITES.has(px[i]))).map((part) => [0, 1].map((n) => part.reduce((sum, i) => sum + (n ? Math.floor(i / w) : i % w), 0) / part.length)).sort((a, b) => a[0] - b[0]); // prettier-ignore
  // (the marks of its mask, beside its eyes)
  const marks = new Set(parts(px, w, (colour) => colour === '40,153,57' || colour === '36,111,42').filter((part) => part.length < 40 && eyes.some(([x, y]) => part.every((i) => Math.abs((i % w) - x) < 12 && Math.abs(Math.floor(i / w) - y) < 12))).flat()); // prettier-ignore
  const smear = smearOf({ box: [0, 0, w, h], smear: Object.keys(air) }, (x, y) => get(x, y) || BACKGROUND, BACKGROUND);
  const isAir = (x, y) => smear.has(`${x},${y}`);
  const isEdge = (x, y) => !isBlur && COLOURS[get(x, y)] === BLACK && AROUND.some(([dx, dy]) => !get(x + dx, y + dy) || isAir(x + dx, y + dy)); // prettier-ignore
  const colourAt = (x, y) => (!get(x, y) || isEdge(x, y) ? null : isAir(x, y) ? air[get(x, y)] : marks.has(y * w + x) ? MARK : colours[get(x, y)]);
  const small = drawSmall({ w, h, scale: SCALE, colourAt, isEdge, lineWeight: LINE_WEIGHT });
  // its eyes as PMD draws them: pink, white behind it (or, both seen, on the outside), a mark of its mask over it and one under it
  const put = (x, y, colour) => small.data.set([...numbers(colour), 255], (y * small.width + x) * 4), seen = eyes.map((eye) => eye.map((v) => Math.floor((v + 0.5) * SCALE) + 1)); // prettier-ignore
  seen.forEach(([x, y], n) => {
    const white = seen.length > 1 ? (n ? 1 : -1) : isLeft ? 1 : -1;
    put(x, y, COLLAR), put(x + white, y, WHITE), put(x, y - 1, MARK);
    if (seen.length === 1) put(x, y + 1, MARK);
  });
  return { small, eyes: seen };
}

/** Its pixels, [x, y, colour]. */
const pixels = (px, w, h) => Array.from({ length: w * h }, (_, i) => [i % w, Math.floor(i / w), px[i * 4 + 3] && px.subarray(i * 4, i * 4 + 3).join()]).filter(([, , colour]) => colour); // prettier-ignore

/** The pixels whose middle is its mouth: before and under its eyes; its eyes shut or away, over its collar; a blur has none. */
function head(px, w, h, { eyes, left: isLeft }) {
  const ahead = isLeft ? -1 : 1;
  if (eyes.length) return eyes.map(([x, y]) => [x + (eyes.length > 1 ? 0.5 : 2) * ahead, y + 3]);
  const collar = pixels(px, w, h).filter(([, y, colour]) => (colour === COLLAR || colour === PETAL) && y < h * 0.7);
  return collar.length ? collar.map(([x, y]) => [x + ahead, y - 3]) : [[w >> 1, h >> 1]];
}

/** The poses of a row of the sheet, PMD's size. */
const BODY = new Set([...Object.values(COLOURS), MARK, WHITE]);
const posesOf = (frames) =>
  frames.map((frame) => {
    const { small, eyes } = drawing(frame), ahead = frame.left ? -1 : 1; // prettier-ignore
    const pose = cutPose({ img: small, toColour: (colour) => colour, isBody: (colour) => BODY.has(colour), head }, [0, 0, small.width, small.height], { base: Math.round((frame.base - frame.box[1]) * SCALE) + 2, left: frame.left, eyes }); // prettier-ignore
    // a foot is what reaches farthest forward of all of it, or, upside down, up
    const body = pixels(pose.px, pose.w, pose.h).filter(([, , colour]) => BODY.has(colour)), isUp = HANDSTAND.some(({ box }) => box === frame.box);
    const [x, y] = body.reduce((best, p) => ((isUp ? best[1] - p[1] : (p[0] - best[0]) * ahead) > 0 ? p : best));
    const hand = frame.hand && { x: (frame.hand[0] - frame.box[0]) * SCALE + 1, y: (frame.hand[1] - frame.box[1]) * SCALE + 1 };
    const marks = hand ? { rh: hand, lh: hand } : frame.foot ? { rh: { x, y }, lh: { x, y } } : frame.palm ? { lh: pose.hand, head: { x: pose.hand.x + 2, y: pose.hand.y } } : null;
    return { ...pose, centroid: trunk(pose), body: frame.isBlur ? new Uint8Array(pose.body.length) : pose.body, ...(marks && { marks }) };
  });

/** `read`, which reads each of its PMD sheets once only: many poses share one. */
const once = (read, kept = new Map()) => (anim) => kept.get(anim) || kept.set(anim, read(anim)).get(anim);
const { species, table, pmdSheet, pmdMarkers } = pmdSprite(DEX);
const look = { poses: posesOf, table, pmdSheet: once(pmdSheet), pmdMarkers: once(pmdMarkers) };
const built = Object.entries(POSES).map(([name, spec]) => {
  const pmd = typeof spec.pmd === 'string' ? { anim: spec.pmd, frames: beside(species.anims[spec.pmd], spec.ticks.length, spec.hit) } : spec.pmd; // prettier-ignore
  return buildPose(name, { ...spec, pmd }, look);
});
const colours = new Map(Object.entries(SHINY).map(([colour, to]) => [colour, numbers(to)]));
writeLooks([{ dex: `${DEX}s`, built, species }, { dex: `${DEX}s`, shiny: true, built, colours, species }], 'public/assets/sprites/anims.json'); // prettier-ignore
console.log(built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
