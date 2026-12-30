// Builds the poses Incineroar has for its basic attacks and its own looks of moves (engine patch 108-incineroar-moves) from
// XxAlexsmashxX's Smash-style sheet "Incineroar" (deviantart.com/xxalexsmashxx; kept in docs/smash). It keeps its PMD sheets for
// everything else; the engine adds these poses to them as it loads them (engine patch 25-sheet-art). How to do the same for another
// Pokémon: docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/0727s/<Pose>.png and its markers in public/baked2/0727s.json; the same in public/baked2/shiny
//   the poses' tables: public/assets/sprites/anims.json
//
// How the poses are laid out and baked: smash-poses.js. The sheet draws Incineroar 40 px tall, PMD 31: every pose is cut down by one
// SCALE, so that it neither swells nor shrinks as it goes from one to the other (tests/sprites/smash-poses.test.js), and takes PMD's
// colours (its chest is grey, not blue). What its fists and feet leave in the air stays in the poses, paler and without an outline; the
// fire round its arms is left out: the engine draws it. The head marker is at its mouth, or, where its fire shoots out of its belt
// (`belt`), there; the hands' at the fist or the foot it strikes with.
//
// Run from the repository root: node tools/sprites/incineroar-smash.js   (it writes all of the above again each time)
const { bakedSprite, beside, buildPose, cutPose, drawSmall, smashSheet, smearOf, trunk, writeLooks } = require('./smash-poses');

const SCALE = 0.78, SITE = 'public/assets/sprites/anims.json'; // prettier-ignore
/** How much a pixel of a line within the body counts as the frame is made smaller. */
const LINE_WEIGHT = 0.5;

// The sheet's colours to PMD Incineroar's
const BLACK = '0,0,0', RED = '207,71,63', DEEP = '159,23,47', FUR = '63,55,55', SHEEN = '79,79,79', CHEST = '167,167,167', CHEST_SHADE = '119,119,119', FLAME = '255,151,71', GLOW = '255,247,0', EYE = '95,183,39', WHITE = '255,255,255'; // prettier-ignore
const COLOURS = {
  '0,0,0': BLACK, '204,42,42': RED, '221,88,75': RED, '144,22,38': DEEP, '30,30,32': FUR, '47,47,51': FUR, '60,59,66': SHEEN, '60,55,55': SHEEN,
  '169,171,240': CHEST, '126,130,182': CHEST_SHADE, '82,86,131': CHEST_SHADE, '42,46,75': FUR, '208,200,200': WHITE, '163,150,150': CHEST, '107,100,100': CHEST_SHADE,
  '244,216,5': GLOW, '247,242,197': GLOW, '244,153,5': FLAME, '244,110,5': FLAME, '244,79,5': FLAME, '156,35,10': DEEP, '193,131,9': FLAME, '5,72,4': EYE,
}; // prettier-ignore
/** What a blow leaves in the air. */
const AIR = { '204,42,42': '240,104,84', '144,22,38': '200,48,60', '163,150,150': '214,208,208', '208,200,200': '250,248,248', '107,100,100': '160,154,154' };
/** The fire round its arms, that the engine draws: not of its body. */
const FIRE = ['156,35,10', '244,79,5', '244,110,5', '244,153,5', '244,216,5', '247,242,197'];
/** What PMD's colours are in its shiny sheets (which are the same drawings). */
const SHINY = { [RED]: '254,185,171', [DEEP]: '161,40,42', [FUR]: '218,218,210', [SHEEN]: '255,255,255', [CHEST]: '172,175,178', [CHEST_SHADE]: '123,127,130', [FLAME]: '255,185,118', [GLOW]: '255,241,81', [EYE]: '95,146,92', '240,104,84': '255,214,204', '200,48,60': '236,120,112' }; // prettier-ignore

// The poses, [x, y, w, h] on the sheet, under the sheet's own headings. `base`: the y of the ground under a row, or null: each frame's
// own lowest pixel; `how`: `air`: what a blow leaves in the air is there too; `fire`: fire round its arms, to leave out; `left`: it faces
// left; `foot`: it strikes with its foot, or holds both hands out, `up`: with what it holds highest; `belt`: its fire shoots out of its belt.
const row = (base, boxes, how) => boxes.map((box) => ({ base: base ?? box[1] + box[3], box, ...how }));
const pick = (frames, order) => order.map((i) => frames[i]);
const off = (up, frames) => frames.map((frame, i) => ({ ...frame, base: frame.base + (Array.isArray(up) ? up[i] : up) }));
/** The frames, those whose numbers are in `which` with `how` too. */
const but = (frames, which, how) => frames.map((frame, i) => (which.includes(i) ? { ...frame, ...how } : frame));
const air = (frames, which) => but(frames, which, { air: true });
const JUMP = row(null, [[18, 98, 39, 33], [65, 87, 28, 46], [103, 88, 31, 45], [147, 88, 31, 43], [187, 91, 31, 39], [230, 94, 33, 39], [270, 102, 42, 29], [319, 97, 39, 34]]); // "Jump"
const FLIP = row(null, [[15, 141, 36, 41], [63, 152, 29, 24], [105, 151, 27, 24], [143, 153, 30, 21], [182, 147, 30, 37], [221, 142, 30, 44], [259, 140, 31, 45]]); // under it
const RUN = row(243, [[21, 204, 39, 39], [67, 208, 34, 35], [106, 205, 35, 38], [146, 204, 35, 39], [187, 206, 40, 37], [233, 203, 40, 40]]), TURN = row(238, [[320, 208, 39, 30]], { left: true }); // "Running", "(Turning)"
const SPRINT = row(307, [[21, 270, 40, 37], [67, 270, 37, 36], [113, 270, 34, 37], [156, 272, 33, 35], [198, 269, 34, 37], [243, 271, 34, 36]]); // "(Faster)"
const JABS = air(row(368, [[21, 328, 40, 40], [77, 334, 54, 34], [146, 333, 44, 35], [215, 330, 42, 38], [281, 329, 40, 39], [342, 333, 40, 35]]), [1]); // "Attacks"
const SPUN_KICK = air(row(368, [[404, 330, 29, 38], [454, 333, 47, 35], [514, 331, 40, 37], [575, 330, 38, 38], [631, 327, 26, 41], [678, 328, 32, 40]], { foot: true }), [1]);
const HOOK = air(row(368, [[732, 330, 31, 38], [789, 336, 29, 32], [843, 326, 39, 42], [905, 331, 34, 37], [962, 331, 37, 37], [1019, 329, 36, 39]], { up: true }), [2]);
const ON_ITS_BACK = row(null, [[23, 399, 34, 39], [68, 403, 35, 30], [113, 402, 47, 32], [171, 400, 43, 32], [224, 403, 48, 30], [282, 410, 52, 22], [339, 409, 51, 25], [397, 404, 40, 32], [446, 401, 41, 39], [492, 400, 38, 39], [540, 396, 31, 43]]); // their "(Aerial)"
const SWING_UP = air(row(519, [[26, 482, 35, 37], [79, 489, 35, 30], [135, 491, 31, 28], [189, 490, 39, 29], [245, 484, 46, 35], [308, 461, 64, 58], [392, 461, 57, 58], [472, 464, 48, 55], [537, 475, 48, 44], [598, 478, 46, 41], [660, 478, 43, 41], [723, 478, 42, 41]]), [4, 5, 6, 7, 8]); // "Up + A"
const HEAD_DOWN = air(row(597, [[24, 560, 36, 36], [73, 563, 38, 34], [125, 543, 49, 42], [192, 543, 51, 49], [260, 559, 46, 33], [319, 559, 47, 37], [379, 563, 40, 35], [432, 570, 35, 27], [479, 567, 43, 30], [533, 559, 41, 38]]), [2, 3, 4]); // "(Up Tilt)"
const FLIP_KICK = air(row(null, [[26, 636, 33, 38], [74, 640, 42, 34], [123, 620, 54, 57], [185, 620, 47, 48], [261, 636, 42, 35], [334, 635, 35, 38], [389, 635, 28, 42]], { foot: true, up: true }), [2, 3]); // its "(Aerial)"
const LARIAT = but(air(row(739, [[25, 703, 36, 36], [73, 705, 33, 34], [121, 708, 35, 31], [171, 706, 47, 33], [231, 705, 53, 34], [294, 703, 53, 36], [360, 705, 53, 34], [423, 703, 49, 36], [482, 706, 52, 33], [545, 703, 67, 36], [638, 704, 38, 35], [714, 703, 35, 36], [794, 703, 34, 36], [860, 700, 39, 39]]), [3, 4, 5, 6, 7]), [8, 9], { fire: true }); // "Down + A"
const LOW_KICK = air(row(796, [[33, 763, 30, 32], [163, 772, 45, 24], [217, 770, 52, 26], [278, 772, 57, 24], [343, 768, 62, 28], [412, 768, 39, 28], [463, 768, 36, 28], [511, 768, 38, 28], [558, 768, 38, 28]], { foot: true }), [3, 4, 5]); // "(Down Tilt)"
const STAMP = air(row(860, [[26, 823, 37, 36], [88, 825, 42, 27], [153, 826, 41, 28], [217, 821, 38, 57], [281, 822, 39, 40], [346, 821, 33, 41], [412, 821, 31, 41], [475, 821, 29, 42]]), [3, 4]); // its "(Aerial)"
const DROP_KICK = air(row(939, [[21, 906, 38, 33], [94, 907, 36, 32], [168, 902, 30, 37], [240, 897, 30, 42], [307, 898, 24, 39], [362, 906, 72, 31], [456, 907, 60, 28], [529, 904, 43, 31], [603, 902, 43, 34], [668, 909, 50, 30], [733, 914, 54, 25], [804, 913, 46, 26], [868, 916, 53, 23], [950, 917, 51, 22], [1029, 915, 45, 24], [1085, 908, 36, 31], [1156, 904, 32, 35], [1222, 901, 33, 38]], { foot: true }), [5, 6]); // "Left/Right Smash"
const CLAWS = row(1013, [[23, 973, 39, 39], [83, 977, 37, 35], [146, 979, 34, 33], [198, 979, 56, 33], [271, 981, 42, 31], [345, 980, 35, 32], [419, 978, 39, 34], [476, 976, 40, 36]]); // "(Tilt)"
const KNEE = air(row(1013, [[570, 977, 31, 36], [614, 978, 32, 35], [654, 972, 50, 40], [711, 972, 50, 40], [767, 972, 50, 40], [826, 971, 45, 42], [878, 974, 36, 40], [935, 979, 33, 34], [979, 986, 36, 28], [1027, 984, 35, 30], [1073, 979, 32, 35]], { foot: true }), [2, 3, 4]); // beside it
const HEEL = air(row(null, [[24, 1039, 34, 44], [69, 1045, 28, 36], [104, 1045, 71, 39], [185, 1040, 66, 46], [260, 1041, 36, 45], [307, 1041, 39, 43], [353, 1038, 40, 43], [401, 1038, 31, 43]], { left: true, foot: true }), [2, 3]); // its "(Aerial)"
const FLYING_KICK = air(row(null, [[25, 1101, 33, 41], [73, 1106, 34, 27], [122, 1104, 28, 31], [164, 1099, 72, 35], [243, 1102, 46, 33], [324, 1099, 47, 39], [406, 1099, 33, 41], [452, 1096, 29, 40], [490, 1107, 41, 22], [543, 1101, 33, 29]], { foot: true }), [3]); // under it
const CALL = row(1212, [[28, 1177, 35, 35], [80, 1188, 35, 24], [141, 1182, 34, 30], [203, 1170, 25, 42], [258, 1174, 28, 38], [312, 1173, 31, 39], [363, 1171, 37, 41], [418, 1172, 43, 40], [475, 1188, 35, 24], [525, 1188, 42, 24], [584, 1181, 60, 31], [657, 1179, 52, 33], [722, 1176, 46, 36], [782, 1174, 42, 38]]); // "B"
const LUNGE = row(1270, [[22, 1233, 31, 36], [66, 1229, 37, 40], [115, 1238, 39, 31], [168, 1240, 40, 29], [219, 1235, 60, 33], [289, 1235, 56, 34], [355, 1235, 56, 34], [419, 1235, 53, 34], [483, 1238, 38, 31], [537, 1239, 36, 30], [585, 1237, 35, 32], [638, 1229, 36, 40], [692, 1228, 36, 41], [752, 1235, 56, 34], [824, 1238, 52, 31], [890, 1233, 42, 36]]); // "B + Left/Right"
const CROSS = row(null, [[16, 1305, 39, 30], [69, 1291, 23, 47], [118, 1292, 22, 45], [165, 1292, 31, 44], [215, 1295, 42, 39], [275, 1298, 42, 32], [333, 1292, 22, 45], [375, 1297, 31, 33], [423, 1300, 35, 25], [474, 1299, 33, 31], [519, 1300, 28, 29], [563, 1294, 31, 31], [608, 1290, 40, 45], [661, 1291, 38, 42], [723, 1304, 29, 24], [781, 1303, 27, 24], [829, 1305, 30, 21], [877, 1299, 30, 37], [928, 1294, 30, 44], [976, 1303, 30, 32]]); // "B + Up"
const DARE = row(1398, [[20, 1369, 35, 29], [70, 1358, 35, 40], [123, 1360, 34, 38], [178, 1360, 32, 38], [232, 1359, 34, 39], [288, 1364, 39, 34], [352, 1349, 33, 49], [416, 1355, 33, 43], [479, 1360, 35, 38], [542, 1358, 40, 40]]); // "B + Down"
const HURT = row(1477, [[22, 1440, 41, 36], [78, 1444, 31, 30], [122, 1439, 39, 38], [175, 1445, 37, 31], [230, 1434, 27, 39]]); // "Damage"
const STEP_IN = row(1547, [[17, 1514, 35, 33], [70, 1514, 31, 33], [122, 1508, 38, 38], [182, 1508, 40, 34], [236, 1510, 40, 36], [292, 1515, 34, 32], [344, 1512, 37, 35], [390, 1509, 39, 38]]); // "Other moves"
const GUARD = row(1547, [[477, 1511, 33, 36]]); // "(Guarding)"
const SUPLEX = row(1635, [[18, 1599, 42, 36], [70, 1595, 38, 40], [118, 1604, 34, 31], [168, 1601, 27, 34], [210, 1603, 28, 32], [254, 1601, 29, 34], [297, 1618, 40, 17], [352, 1614, 38, 21], [404, 1616, 36, 19], [454, 1615, 37, 20], [501, 1608, 31, 27], [546, 1602, 29, 33], [588, 1599, 31, 36]]); // under "(Rolling)"
const PALM = but(but(row(1693, [[16, 1657, 42, 36], [70, 1655, 37, 38], [121, 1661, 42, 32], [176, 1655, 45, 38], [238, 1647, 38, 46], [294, 1665, 40, 28], [350, 1662, 42, 31], [406, 1659, 47, 34], [468, 1656, 43, 37], [522, 1654, 43, 39]]), [4], { up: true }), [2, 3], { foot: true }); // (it holds a ball before that hand)
const BOMB = row(1765, [[13, 1729, 42, 36], [67, 1733, 42, 32], [127, 1734, 31, 31], [176, 1709, 36, 53], [234, 1707, 32, 45], [291, 1724, 32, 40], [348, 1740, 40, 25], [408, 1735, 32, 30], [453, 1736, 47, 29], [509, 1736, 41, 29], [565, 1729, 37, 36]]);
const THUMP = row(1916, [[15, 1876, 40, 40], [64, 1881, 31, 35], [106, 1881, 37, 35], [153, 1880, 38, 36], [201, 1885, 37, 31], [249, 1878, 40, 38], [312, 1879, 40, 37], [370, 1879, 45, 37], [425, 1878, 45, 38], [482, 1877, 46, 39]]); // "Taunt"
const ROAR = row(1959, [[16, 1931, 39, 28], [61, 1929, 38, 30], [107, 1924, 39, 35], [156, 1924, 39, 35], [207, 1925, 40, 34], [256, 1923, 41, 36]]); // under it
const WIN = row(2030, [[14, 1993, 37, 37], [58, 1995, 34, 35], [100, 1993, 33, 37], [139, 1979, 44, 51], [192, 1982, 41, 48]]); // "Win"
/** A leap leaves the ground and comes down again. */
const arc = (high, frames) => off(frames.map((_, i) => Math.round(Math.sin((i / (frames.length - 1)) * Math.PI) * high)), frames);
const BELT = { belt: true };

// Each pose sheet the engine gets (buildPose in smash-poses.js); `pmd`: the PMD sprite's anim its rows not drawn on the sheet show, its
// blow on the pose's; without it they show the pose from the side. The basic attacks' hits are in patch 108.
const POSES = {
  // basic attacks and quick moves
  ClubPunch: { side: pick(JABS, [0, 1, 2, 3]), ticks: [4, 3, 6, 4], hit: 1, pmd: 'Attack' },
  SpunKick: { side: pick(SPUN_KICK, [0, 1, 2, 3, 4]), ticks: [4, 3, 5, 4, 3], hit: 1, pmd: 'Attack' },
  RisingHook: { side: HOOK, ticks: [4, 4, 3, 5, 4, 3], hit: 2, pmd: 'Swing' },
  SwingsUp: { side: pick(SWING_UP, [0, 1, 3, 4, 5, 6, 7, 8, 9]), ticks: [3, 4, 4, 2, 3, 3, 3, 3, 4], hit: 4, pmd: 'Swing' },
  HeadSmash: { side: pick(HEAD_DOWN, [0, 1, 2, 3, 4, 5, 6, 8]), ticks: [3, 4, 3, 3, 4, 5, 4, 3], hit: 3, pmd: 'Attack' },
  FlipKick: { side: arc(10, FLIP_KICK), ticks: [3, 3, 3, 4, 4, 4, 3], hit: 2, pmd: 'Hop' },
  LowSweep: { side: pick(LOW_KICK, [1, 2, 3, 4, 5, 6, 7]), ticks: [4, 3, 3, 3, 5, 4, 3], hit: 2, pmd: 'Attack' },
  StampDown: { side: off([4, 10, 14, 14, 10, 6, 0], pick(STAMP, [0, 1, 2, 3, 4, 5, 6])), ticks: [3, 3, 3, 4, 5, 4, 3], hit: 3, pmd: 'Hop' },
  DropKick: { side: pick(DROP_KICK, [1, 3, 4, 5, 6, 8, 9, 12, 14, 15, 16]), ticks: [4, 3, 3, 4, 4, 3, 3, 5, 4, 4, 3], hit: 3, pmd: 'Attack' },
  ClawJab: { side: pick(CLAWS, [1, 2, 3, 4, 5, 6]), ticks: [3, 4, 4, 4, 3, 3], hit: 2, pmd: 'Punch' },
  KneeKick: { side: pick(KNEE, [0, 1, 2, 3, 4, 5, 6, 7, 9]), ticks: [3, 3, 3, 3, 3, 3, 3, 3, 3], hit: 2, pmd: 'Kick' },
  HeelKick: { side: arc(8, pick(HEEL, [0, 1, 2, 3, 4])), ticks: [3, 4, 3, 5, 4], hit: 2, pmd: 'Kick' },
  FlyingKick: { side: arc(14, pick(FLYING_KICK, [0, 2, 3, 4, 5, 6, 8, 9])), ticks: [3, 4, 4, 5, 3, 3, 3, 3], hit: 2, pmd: 'Kick' },
  ElbowDrop: { side: off([8, 14, 14, 10, 4, 0, 0], pick(ON_ITS_BACK, [1, 2, 3, 4, 5, 6, 7])), ticks: [3, 3, 3, 3, 3, 6, 4], hit: 5, pmd: 'Attack' },
  LariatTurn: { side: pick(LARIAT, [2, 3, 4, 5, 6, 7, 10, 11]), ticks: [4, 3, 3, 3, 3, 3, 5, 4], hit: 3, pmd: 'Swing' },
  PalmSlam: { side: pick(PALM, [2, 3, 4, 5, 6, 7, 8]), ticks: [3, 4, 4, 5, 4, 3, 3], hit: 3, pmd: 'Attack' },
  LeapSlam: { side: off([0, 0, 4, 10, 4, 0, 0, 0], pick(BOMB, [1, 2, 3, 4, 5, 6, 7, 9])), ticks: [3, 4, 3, 4, 3, 6, 4, 4], hit: 5, pmd: 'Hop' },
  StepPunch: { side: pick(STEP_IN, [0, 1, 2, 3, 4, 5, 6]), ticks: [3, 3, 3, 4, 4, 4, 3], hit: 3, pmd: 'Punch' },
  LungeGrab: { side: pick(LUNGE, [2, 3, 4, 7, 14, 15]), ticks: [4, 3, 5, 5, 4, 4], hit: 2, pmd: 'Punch' },
  TumbleBall: { side: off(4, [FLIP[1], CROSS[14], FLIP[2], CROSS[16]]), ticks: [3, 3, 3, 3], pmd: { anim: 'Rotate', frames: [0, 2, 4, 6] } },
  RingRun: { side: SPRINT, ticks: [3, 3, 3, 3, 3, 3], pmd: { anim: 'Walk', frames: [0, 1, 1, 2, 3, 3] } },
  // its moves
  LariatWhirl: { side: pick(LARIAT, [3, 4, 5, 6, 7]), ticks: [2, 2, 2, 2, 2] },
  LariatEnd: { side: pick(LARIAT, [9, 10, 11, 12, 13]), ticks: [9, 5, 5, 5, 5], pmd: 'Swing' },
  LariatWinds: { side: pick(LARIAT, [0, 1, 2]), ticks: [4, 5, 7], pmd: 'Idle' },
  RopeLean: { side: TURN, ticks: [8], pmd: { anim: 'Hurt', frames: [0] } },
  CrossesUp: { side: pick(CROSS, [0, 1, 2]), ticks: [5, 4, 6], pmd: { anim: 'Hop', frames: [0, 2, 4] } },
  CrossDive: { side: off(4, [CROSS[12], CROSS[13]]), ticks: [4, 4], pmd: { anim: 'Hop', frames: [5, 6] } },
  TurnsOver: { side: pick(CROSS, [6, 7, 8, 9, 10, 11]), ticks: [3, 3, 3, 3, 3, 3], pmd: { anim: 'Rotate', frames: [0, 1, 3, 5, 7, 8] } },
  LandsFist: { side: [CROSS[19], CALL[8], CALL[2]], ticks: [6, 7, 5], pmd: { anim: 'Hurt', frames: [0, 1, 1] } },
  BodyPress: { side: off(2, [ON_ITS_BACK[6], ON_ITS_BACK[5]]), ticks: [5, 5], pmd: { anim: 'Hurt', frames: [0, 1] } },
  LeapUp: { side: [JUMP[0], ...off(6, pick(JUMP, [1, 2, 3]))], ticks: [5, 4, 5, 5], hit: 1, pmd: 'Hop' },
  SquatsLow: { side: [CALL[1], CALL[8], CALL[9]], ticks: [6, 6, 6], pmd: { anim: 'Charge', frames: [0, 2, 4] } },
  ArmsHigh: { side: pick(CALL, [2, 3, 4, 5, 6]), ticks: [4, 8, 6, 5, 5], hit: 1, pmd: { anim: 'Pose', frames: [0, 1, 2, 2, 2] } },
  PointsAt: { side: pick(CALL, [9, 10, 11, 12, 13]), ticks: [5, 12, 5, 4, 4], hit: 1, pmd: { anim: 'Charge', frames: [0, 2, 4, 6, 8] } },
  ChestThump: { side: pick(THUMP, [0, 1, 2, 1, 2, 3, 4, 5, 6]), ticks: [4, 4, 4, 4, 4, 4, 5, 8, 8], hit: 7, pmd: { anim: 'Pose', frames: [0, 0, 0, 0, 0, 0, 1, 2, 2] } },
  Beckons: { side: pick(THUMP, [7, 8, 9, 8]), ticks: [6, 5, 7, 5], pmd: { anim: 'Charge', frames: [0, 3, 6, 9] } },
  RoarsLoud: { side: ROAR, ticks: [5, 5, 7, 7, 5, 4], hit: 2, pmd: { anim: 'Pose', frames: [0, 1, 2, 2, 1, 0] } },
  DaresIt: { side: pick(DARE, [0, 1, 2, 3, 4]), ticks: [5, 5, 5, 5, 5], pmd: { anim: 'Charge', frames: [0, 2, 4, 6, 8] } },
  FingerUp: { side: pick(DARE, [5, 6, 7, 8, 9]), ticks: [5, 9, 7, 5, 5], hit: 1, pmd: { anim: 'Pose', frames: [0, 1, 2, 2, 0] } },
  GuardArms: { side: [GUARD[0], GUARD[0]], ticks: [6, 6], pmd: { anim: 'Hurt', frames: [0, 0] } },
  Winces: { side: pick(HURT, [2, 0, 3]), ticks: [5, 6, 6], pmd: { anim: 'Hurt', frames: [0, 1, 1] } },
  BeltBlast: { side: but([DARE[0], DARE[2], DARE[3], DARE[4]], [0, 1, 2, 3], BELT), ticks: [6, 5, 5, 5], hit: 1, pmd: { anim: 'Charge', frames: [0, 2, 4, 6] } },
  BeltWinds: { side: but(pick(ROAR, [0, 1]), [0, 1], BELT), ticks: [6, 6], pmd: { anim: 'Charge', frames: [0, 5] } },
  Suplex: { side: SUPLEX, ticks: [4, 4, 4, 3, 3, 3, 6, 5, 4, 4, 4, 3, 3], hit: 6, pmd: 'Swing' },
  BigSteps: { side: RUN, ticks: [4, 4, 4, 4, 4, 4], pmd: { anim: 'Walk', frames: [0, 1, 1, 2, 3, 3] } },
  Win: { side: WIN, ticks: [9, 7, 9, 12, 60] },
}; // prettier-ignore

const numbers = (colour) => colour.split(',').map(Number);
const img = smashSheet('incineroar_sprite_sheet_credits_desc_roa_by_xxalexsmashxx_df4m20d.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0), AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // prettier-ignore

/** The pixels of a frame as 'r,g,b' of the sheet, but for the fire round it (`fire`) and the pieces that do not hang together with its largest drawing. */
function cutOut([x0, y0, w, h], isOnFire) {
  const px = Array.from({ length: w * h }, (_, i) => at(x0 + (i % w), y0 + Math.floor(i / w))).map((colour) => (COLOURS[colour] ? colour : null)); // prettier-ignore
  if (isOnFire) for (const key of smearOf({ box: [0, 0, w, h], smear: FIRE }, (x, y) => px[y * w + x] || BACKGROUND, BACKGROUND)) (([x, y]) => (px[y * w + x] = null))(key.split(',').map(Number)); // prettier-ignore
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

const EYES = new Set(['5,72,4']), MANE = new Set(['221,88,75']), MUZZLE = new Set(['163,150,150', '208,200,200', '107,100,100']), WAIST = new Set(FIRE); // prettier-ignore
/** A frame PMD's size and in its colours, as a picture of its own with 1 px round it (drawSmall), its mouth and its belt there, [x, y]. */
function drawing({ box, air: hasAir, fire, left }) {
  const [, , w, h] = box, px = cutOut(box, fire), get = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? px[y * w + x] : null);
  const smear = hasAir ? smearOf({ box: [0, 0, w, h], smear: Object.keys(AIR) }, (x, y) => get(x, y) || BACKGROUND, BACKGROUND) : new Set();
  const isAir = (x, y) => smear.has(`${x},${y}`);
  const isEdge = (x, y) => COLOURS[get(x, y)] === BLACK && AROUND.some(([dx, dy]) => !get(x + dx, y + dy) || isAir(x + dx, y + dy));
  const colourAt = (x, y) => (!get(x, y) || isEdge(x, y) ? null : isAir(x, y) ? AIR[get(x, y)] : COLOURS[get(x, y)]);
  const those = (which, near) => px.flatMap((colour, i) => (which.has(colour) && !isAir(i % w, Math.floor(i / w)) && (!near || Math.hypot((i % w) - near[0], Math.floor(i / w) - near[1]) < 9) ? [[i % w, Math.floor(i / w)]] : [])); // prettier-ignore
  const middle = (points) => points.length && [0, 1].map((n) => points.reduce((sum, p) => sum + p[n], 0) / points.length), small = ([x, y]) => [x * SCALE + 1, y * SCALE + 1]; // prettier-ignore
  const eye = middle(those(EYES)), mane = middle(those(MANE)) || [w / 2, h / 4], belt = middle(those(WAIST, null).filter(([, y]) => y > h * 0.35)) || [w / 2, h * 0.6]; // prettier-ignore
  const mouth = eye ? middle(those(MUZZLE, eye)) || [eye[0] + (left ? -2 : 2), eye[1] + 4] : [mane[0] + (left ? -4 : 4), mane[1] + 3];
  return { small: drawSmall({ w, h, scale: SCALE, colourAt, isEdge, lineWeight: LINE_WEIGHT }), mouth: small(mouth), belt: small(belt) };
}

/** The poses of a row of the sheet, PMD's size. */
const BODY = new Set(Object.values(COLOURS));
const posesOf = (frames) =>
  frames.map((frame) => {
    const { small, mouth, belt } = drawing(frame), ahead = frame.left ? -1 : 1;
    const pose = cutPose({ img: small, toColour: (colour) => colour, isBody: (colour) => BODY.has(colour), head: () => [frame.belt ? [belt[0] + 3, belt[1]] : mouth] }, [0, 0, small.width, small.height], { base: Math.round((frame.base - frame.box[1]) * SCALE) + 2, left: frame.left }); // prettier-ignore
    // a foot is what reaches farthest forward of all of it, or, `up`, highest
    const points = Array.from(pose.body, (on, i) => on && [i % pose.w, Math.floor(i / pose.w)]).filter(Boolean);
    const [x, y] = points.reduce((best, p) => ((frame.up ? best[1] - p[1] : (p[0] - best[0]) * ahead) > 0 ? p : best));
    return { ...pose, centroid: trunk(pose), ...((frame.foot || frame.up) && { marks: { rh: { x, y }, lh: { x, y } } }) };
  });

/** `read`, which reads each of its PMD sheets once only: many poses share one. */
const once = (read, kept = new Map()) => (anim) => kept.get(anim) || kept.set(anim, read(anim)).get(anim);
const { species, table, pmdSheet, pmdMarkers } = bakedSprite('0727', SITE);
const look = { poses: posesOf, table, pmdSheet: once(pmdSheet), pmdMarkers: once(pmdMarkers) };
const built = Object.entries(POSES).map(([name, spec]) => {
  const pmd = typeof spec.pmd === 'string' ? { anim: spec.pmd, frames: beside(species.anims[spec.pmd], spec.ticks.length, spec.hit) } : spec.pmd; // prettier-ignore
  return buildPose(name, { ...spec, pmd }, look);
});
const colours = new Map(Object.entries(SHINY).map(([colour, to]) => [colour, numbers(to)]));
writeLooks([{ dex: '0727s', built, species }, { dex: '0727s', shiny: true, built, colours, species }], SITE); // prettier-ignore
console.log(built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
