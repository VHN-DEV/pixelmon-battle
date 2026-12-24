// Builds the poses Garchomp has for its basic attacks and its own looks of moves (engine patch 65-garchomp-moves) from XxAlexsmashxX's
// Smash-style sheet "Garchomp" (deviantart.com/xxalexsmashxx; kept in docs/smash). Garchomp (0445) keeps its PMD sheets for everything
// else, and so do the female (0445-f), the Altcolor one (0445-0003) and its female (0445-0003-f), and Mega Garchomp (0445z), of whom the
// sheet has fewer poses (its Final Smash); the engine adds these poses to them as it loads them (engine patch 25-sheet-art). How to do the
// same for another Pokémon: docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/<dex>/<Pose>.png and its markers in public/baked2/<dex>.json, <dex>: 0445s, 0445zs, 0445-fs, 0445-0003s and 0445-0003-fs
//   the same in public/baked2/shiny, but for the two Altcolor ones, which have no shiny
//   the poses' tables: public/assets/sprites/anims.json, 0445s and 0445zs (species of the site); public/adventure/anims.json, the others
//
// How the poses are laid out and baked: smash-poses.js. Every pose is cut down by one SCALE, so that Garchomp neither swells nor shrinks
// as it goes from the PMD sheets to these (tests/sprites/smash-poses.test.js), and takes PMD's colours.
// The rock, the earth, the sand and the rings of wind drawn with it are left out: the engine draws them (garchomp-smash-fx.js), where the
// markers are: rh its foremost claw, head its mouth.
//
// Run from the repository root: node tools/sprites/garchomp-smash.js   (it writes all of the above again each time)
const { bakedSprite, beside, buildPose, cutPose, pmdSprite, smashSheet, smearOf, trunk, writeLooks } = require('./smash-poses');

const SCALE = 0.72;
/** How much a pixel of a line within the body counts as the frame is made smaller. */
const LINE_WEIGHT = 0.55;
const SITE = 'public/assets/sprites/anims.json', ADVENTURE = 'public/adventure/anims.json'; // prettier-ignore

// The sheet's colours to PMD Garchomp's
const BLACK = '0,0,0', WHITE = '255,255,255', GREY = '215,215,215', SKIN = '111,159,231', SHADE = '79,111,183', DARK = '55,71,143', BELLY = '207,71,63', DARK_BELLY = '159,23,47', EYE = '255,215,0'; // prettier-ignore
const COLOURS = {
  '95,103,178': SKIN, '65,75,135': SHADE, '72,82,145': SHADE, '80,89,156': SHADE, '36,44,78': DARK, '39,53,139': DARK, '47,49,93': DARK, '225,92,42': BELLY, '183,62,18': DARK_BELLY, '215,129,97': '255,111,87', '255,236,21': EYE, '197,148,16': '207,167,47',
  '244,244,244': WHITE, '244,242,244': WHITE, '255,255,255': WHITE, '174,174,174': GREY, '166,172,204': GREY, '184,224,248': GREY, '139,139,139': '167,175,167', '0,0,0': BLACK, '8,8,8': BLACK, '26,26,26': BLACK,
}; // prettier-ignore
/** Mega Garchomp's; the scythes of its arms are red. */
const MEGA = { '95,103,178': '86,82,110', '65,75,135': '56,57,80', '72,82,145': '56,57,80', '80,89,156': '56,57,80', '36,44,78': '34,35,52', '39,53,139': '34,35,52', '47,49,93': '34,35,52', '225,92,42': '207,71,38', '183,62,18': '150,45,35', '215,129,97': '225,100,60' }; // prettier-ignore
/** The light of a blow, kept in poses with `lit`; elsewhere it is the fin or the claw it is on. */
const LIT = { '227,40,66': '244,52,72', '181,39,59': '188,30,62', '108,54,242': '124,64,244', '47,237,195': '64,240,200', '59,161,138': '30,178,148', '46,121,104': '22,120,108' }; // prettier-ignore
const UNLIT = { '227,40,66': SKIN, '181,39,59': SHADE, '108,54,242': DARK, '47,237,195': SKIN, '59,161,138': SHADE, '46,121,104': DARK }; // prettier-ignore
/** A colour one shade of blue off: that of a smear, so that it is not taken for the body (drawing). */
const blurOf = (colour) => colour.replace(/\d+$/, (blue) => blue ^ 1);
/** What the colours of PMD Garchomp's sheets are in its shiny ones, the Altcolor one's and Mega Garchomp's shiny ones. */
const shades = (colours) => new Map(Object.entries(colours).flatMap(([from, to]) => [[from, to], [blurOf(from), blurOf(to.join()).split(',').map(Number)]])); // prettier-ignore
const SHINY = { [SKIN]: [106, 134, 153], [SHADE]: [66, 84, 102], [DARK]: [37, 46, 61], [BELLY]: [189, 74, 0], [DARK_BELLY]: [132, 16, 0], '255,111,87': [255, 140, 57] }; // prettier-ignore
const ALTCOLOR = { [SKIN]: [91, 96, 140], [SHADE]: [73, 77, 112], [DARK]: [51, 51, 91], [BELLY]: [226, 92, 57], [DARK_BELLY]: [179, 72, 45], '255,111,87': [255, 122, 87] }; // prettier-ignore
const SHINY_MEGA = { '86,82,110': [175, 87, 194], '207,71,38': [255, 73, 178], '150,45,35': [254, 14, 179], '225,100,60': [255, 113, 188], '167,175,167': [214, 215, 210] }; // prettier-ignore

// The poses, [x, y, w, h] on the sheet, under the sheet's own headings. `base`: the y of the ground under a row, or null: each frame's own
// lowest pixel; `how`: lit: with the light of its blow.
const row = (base, boxes, how) => boxes.map((box) => ({ base: base ?? box[1] + box[3], box, ...how }));
const pick = (frames, order) => order.map((i) => frames[i]);
const off = (up, frames) => frames.map((frame) => ({ ...frame, base: frame.box[1] + frame.box[3] + up }));
const JUMP = row(null, [[21, 116, 47, 39], [80, 92, 40, 59], [135, 91, 46, 60], [190, 91, 46, 54], [244, 94, 46, 48], [298, 96, 47, 48], [350, 116, 47, 39], [401, 116, 45, 39], [463, 112, 44, 43], [523, 112, 44, 43]]); // "Jump"
const GLIDE = row(297, [[16, 253, 70, 44], [95, 254, 71, 43], [175, 255, 71, 42], [255, 256, 71, 41], [335, 255, 71, 42], [415, 254, 71, 43]]); // "(Faster)"
const BLOWS = row(369, [[16, 320, 44, 49], [66, 331, 54, 38], [124, 325, 48, 44], [175, 331, 54, 38], [233, 330, 53, 39], [290, 329, 54, 40], [348, 328, 54, 41], [406, 328, 54, 41], [464, 326, 48, 43], [516, 328, 54, 41], [574, 320, 54, 49], [632, 320, 46, 49], [682, 320, 46, 49], [732, 320, 46, 49], [782, 321, 47, 48]]); // "Attacks"
const FLIP = row(444, [[16, 398, 49, 45], [70, 394, 52, 45], [126, 394, 46, 53], [177, 402, 53, 48], [236, 393, 47, 54], [292, 393, 45, 54], [346, 393, 37, 54], [396, 398, 38, 48], [441, 400, 47, 43]]); // its "(Aerial)"
const HEAD_UP = row(525, [[21, 472, 39, 53], [64, 483, 51, 42], [119, 481, 52, 44], [175, 483, 51, 42], [231, 466, 45, 59], [281, 466, 33, 59], [322, 466, 32, 59], [362, 469, 36, 56], [403, 474, 42, 51]]); // "Up + A"
const FIN_UP = row(605, [[18, 560, 47, 45], [73, 555, 41, 50], [121, 549, 51, 56], [177, 549, 51, 56], [233, 549, 51, 56], [287, 557, 43, 48]]); // "(Up Tilt)"
const BLADES = row(691, [[17, 635, 43, 56], [65, 631, 52, 59], [121, 620, 47, 68], [175, 622, 58, 65], [238, 636, 58, 52]]); // its "(Aerial)"
const STOMP = row(760, [[15, 717, 45, 43], [65, 721, 46, 39], [114, 723, 48, 37], [168, 707, 40, 59], [214, 706, 44, 60], [266, 706, 43, 54], [312, 709, 45, 48], [360, 711, 43, 48]]).concat(row(763, [[411, 726, 51, 37], [476, 726, 51, 37], [555, 725, 53, 38], [655, 725, 53, 38], [1021, 724, 46, 39], [1096, 720, 45, 43]])); // "Down + A"
const CROUCH = row(831, [[20, 797, 55, 34]]);
const TAIL = row(841, [[161, 805, 50, 36], [214, 801, 47, 40], [265, 805, 53, 37], [323, 805, 43, 37], [370, 805, 43, 37], [416, 805, 43, 36], [464, 806, 36, 35], [506, 807, 43, 34]]); // "(Down Tilt)"
const DROP = row(904, [[14, 863, 49, 39], [67, 861, 46, 37], [123, 853, 37, 46], [169, 861, 46, 37], [221, 860, 37, 46], [266, 856, 47, 50], [316, 856, 47, 50], [367, 856, 48, 48]]); // its "(Aerial)"
const DRAG = row(984, [[18, 941, 52, 43], [76, 938, 52, 46], [133, 941, 52, 43], [190, 939, 40, 45], [268, 934, 47, 50], [366, 934, 47, 50], [457, 933, 47, 51], [773, 937, 45, 47]]); // "Left/Right Smash"
const LEGS = row(1065, [[19, 1020, 46, 45], [72, 1019, 52, 46], [126, 1017, 54, 48], [185, 1017, 51, 48], [241, 1012, 50, 53], [295, 1012, 42, 53], [342, 1018, 46, 47], [394, 1018, 43, 47], [442, 1012, 42, 53], [488, 1017, 48, 48], [540, 1017, 52, 48], [597, 1016, 52, 49]]); // "(Tilt)"
const CLEAVE = row(1068, [[866, 1025, 68, 43], [939, 1020, 60, 48], [1004, 1020, 58, 48], [1067, 1016, 55, 52], [1126, 1016, 55, 52], [1185, 1017, 59, 51], [1247, 1019, 54, 49], [1305, 1022, 54, 46], [1365, 1026, 46, 42]]); // beside it
const SCOOP = row(1155, [[14, 1106, 58, 49], [77, 1106, 58, 47], [140, 1109, 58, 44], [203, 1109, 58, 44], [266, 1109, 58, 44], [329, 1110, 51, 43]]); // its "(Aerial)"
const GLIDE_KICK = row(1226, [[15, 1168, 43, 58], [63, 1170, 43, 53], [113, 1172, 62, 43], [182, 1172, 56, 43], [244, 1171, 44, 51], [294, 1171, 43, 51], [343, 1171, 45, 48]]); // under it
const CLAWS = row(1297, [[15, 1254, 52, 43], [72, 1251, 52, 46], [129, 1254, 52, 43], [187, 1252, 42, 45], [233, 1248, 45, 49], [282, 1247, 42, 50], [329, 1246, 40, 51], [374, 1246, 40, 51], [419, 1247, 42, 50], [466, 1248, 43, 49], [513, 1250, 45, 47]], { lit: true }); // "(B)"
const BURROW = row(1364, [[13, 1322, 48, 42], [63, 1328, 54, 36], [123, 1335, 51, 29], [178, 1340, 44, 24], [226, 1344, 42, 20], [272, 1346, 42, 18], [318, 1344, 42, 20], [366, 1346, 42, 18], [415, 1354, 42, 10]]); // "(B + Left/Right)"
const BURST = row(1364, [[514, 1342, 58, 22], [587, 1325, 54, 39], [645, 1309, 53, 51], [703, 1309, 53, 51], [760, 1309, 53, 51], [817, 1309, 53, 51], [874, 1309, 53, 51], [931, 1313, 43, 49], [979, 1313, 41, 49]]); // ... and out of it
const RUSH = row(null, [[13, 1403, 43, 47], [60, 1403, 40, 46], [105, 1403, 37, 45], [147, 1404, 56, 37], [208, 1402, 64, 40], [598, 1402, 64, 40], [673, 1405, 61, 36], [741, 1408, 58, 37], [804, 1408, 50, 38]]); // its "(Air)"
const RISEN = row(1451, [[980, 1438, 42, 13], [1026, 1420, 44, 31], [1075, 1404, 51, 47], [1129, 1398, 46, 53], [1179, 1401, 46, 48], [1229, 1403, 47, 48], [1279, 1411, 47, 40]]); // ... out of the ground
const RAGE_FLIP = row(1525, [[257, 1479, 49, 45], [311, 1475, 52, 45], [369, 1475, 46, 53], [421, 1483, 53, 48], [480, 1474, 47, 54], [535, 1473, 53, 47], [594, 1475, 46, 53], [644, 1483, 53, 48], [705, 1474, 45, 54], [756, 1474, 37, 54], [800, 1479, 38, 48], [844, 1481, 47, 43]], { lit: true }); // "(B + Up)", but for the leap before it, which is Jump's
const SPIN = row(1604, [[18, 1557, 46, 47], [68, 1556, 44, 48], [118, 1555, 44, 49], [169, 1556, 43, 48], [216, 1559, 42, 45], [262, 1561, 52, 43], [318, 1558, 52, 46], [376, 1559, 45, 45], [427, 1558, 52, 46], [485, 1561, 52, 43], [543, 1556, 43, 48], [594, 1557, 43, 47]]); // "(B + Down)"
const DODGE = row(null, [[21, 1719, 49, 47], [328, 1720, 42, 47]]); // "(Rolling)"
const GUARD = row(null, [[508, 196, 44, 46], [32, 1777, 44, 46]]); // "(Turning)", "(Guarding)"
const GRAB = row(1946, [[10, 1907, 53, 39], [67, 1906, 54, 40], [127, 1905, 54, 41], [185, 1903, 48, 43], [240, 1905, 50, 41], [296, 1905, 50, 41], [351, 1901, 47, 45]]);
const TAUNT = row(2122, [[14, 2075, 47, 47], [65, 2075, 43, 47], [113, 2075, 44, 47], [160, 2078, 51, 44], [215, 2077, 60, 45], [278, 2077, 61, 45], [342, 2077, 60, 45], [405, 2077, 61, 45], [469, 2078, 56, 44], [528, 2077, 51, 45]]); // "Taunt"
const WON = row(2199, [[13, 2186, 42, 13], [59, 2168, 44, 31], [108, 2152, 51, 47], [163, 2142, 43, 54], [213, 2145, 45, 48], [263, 2147, 43, 48], [314, 2162, 51, 37], [379, 2162, 51, 37]]); // "Win"
const LOST = row(null, [[1122, 2161, 45, 39], [1170, 2163, 45, 37]]); // "Lose"

const TWO = (count) => Array(count).fill(2), THREE = (count) => Array(count).fill(3); // prettier-ignore
// Each pose sheet the engine gets (buildPose in smash-poses.js); `pmd`: the PMD sprite's anim its rows not drawn on the sheet show, its
// blow on the pose's. The basic attacks' hits are in patch 65-garchomp-moves.
const POSES = {
  // basic attacks and quick moves
  ForeClaw: { side: pick(BLOWS, [4, 5, 6, 7, 8]), ticks: [4, 2, 2, 3, 3], hit: 1, pmd: 'Attack' },
  BackClaw: { side: pick(BLOWS, [8, 9, 10, 11, 12, 13, 14]), ticks: [2, 3, 2, 2, 2, 3, 3], hit: 2, pmd: 'Swing' },
  HeadThrust: { side: pick(BLOWS, [0, 2, 1, 3, 2]), ticks: [3, 3, 4, 3, 3], hit: 2, pmd: 'Attack' },
  HornSwing: { side: HEAD_UP, ticks: [3, 3, 4, 2, 2, 2, 3, 3, 3], hit: 4, pmd: 'Attack' },
  FinUpper: { side: FIN_UP, ticks: [3, 3, 2, 2, 3, 3], hit: 2, pmd: 'Swing' },
  BladesUp: { side: off(9, BLADES), ticks: [3, 3, 4, 3, 4], hit: 3, pmd: 'Swing' },
  FinFlip: { side: FLIP, ticks: [3, 2, 2, 2, 2, 2, 2, 3, 3], hit: 3, pmd: 'Rotate' },
  DropKick: { side: off(6, DROP), ticks: [3, 2, 2, 2, 2, 3, 3, 4], hit: 5, pmd: 'Rotate' },
  TailSweep: { side: TAIL, ticks: [3, 3, 2, 2, 2, 3, 3, 3], hit: 2, pmd: 'Rotate' },
  RockUpper: { side: DRAG, ticks: [3, 3, 3, 2, 4, 4, 4, 3], hit: 3, pmd: 'Attack' },
  TalonKick: { side: pick(LEGS, [0, 1, 3, 4, 5]), ticks: [3, 3, 3, 3, 4], hit: 2, pmd: 'Attack' },
  SpinFins: { side: pick(LEGS, [6, 7, 8, 9, 10, 11]), ticks: THREE(6), hit: 3, pmd: 'Swing' },
  ClawCatch: { side: GRAB, ticks: [3, 3, 3, 3, 3, 3, 3], hit: 1, pmd: 'Attack' },
  FinCleave: { side: CLEAVE, ticks: [3, 3, 3, 2, 2, 2, 2, 3, 4], hit: 5, pmd: 'Swing' },
  FinScoop: { side: off(5, SCOOP), ticks: [4, 2, 2, 2, 3, 4], hit: 1, pmd: 'Attack' },
  GlideKick: { side: off(5, GLIDE_KICK), ticks: [3, 3, 4, 3, 3, 3, 3], hit: 2, pmd: 'Attack' },
  QuakeStomp: { side: [...pick(STOMP, [0, 1, 2]), ...off(8, pick(STOMP, [3, 4, 5, 6, 7])), ...pick(STOMP, [8, 9, 10, 11, 12, 13])], ticks: [2, 2, 3, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3], hit: 8, pmd: 'Hop' },
  Sprint: { side: GLIDE, ticks: TWO(6), pmd: 'Walk' },
  BackGlide: { side: DODGE, ticks: [8, 6], pmd: 'Rotate' },
  // its own looks of moves
  DragonClaws: { side: CLAWS, ticks: [3, 3, 3, 2, 2, 2, 2, 2, 2, 3, 3], hit: 3, pmd: 'Attack' },
  Burrow: { side: pick(BURROW, [0, 1, 2, 3]), ticks: [3, 3, 3, 3], pmd: 'Charge' },
  FinSwim: { side: pick(BURROW, [4, 5, 6, 7, 8]), ticks: THREE(5) },
  BurstOut: { side: BURST, ticks: [2, 2, 3, 3, 3, 3, 3, 3, 3], hit: 1, pmd: 'Hop' },
  RageWing: { side: BURST.slice(1).map((frame) => ({ ...frame, lit: true })), ticks: [2, 2, 2, 2, 3, 3, 3, 3], hit: 1, pmd: 'Attack' },
  RageFlip: { side: RAGE_FLIP, ticks: [3, 2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3], hit: 2, pmd: 'Rotate' },
  RushSpin: { side: pick(RUSH, [0, 1, 2, 3]), ticks: [4, 3, 3, 3], pmd: 'RearUp' },
  RushDive: { side: pick(RUSH, [5, 4]), ticks: [3, 3], pmd: 'Charge' },
  RushEnd: { side: pick(RUSH, [6, 7, 8]), ticks: [4, 4, 4], pmd: 'Rotate' },
  RiseOut: { side: RISEN, ticks: [4, 3, 3, 3, 3, 3, 4], pmd: 'Hop' },
  SandSpin: { side: SPIN, ticks: TWO(12), pmd: 'Rotate' },
  Bellow: { side: TAUNT, ticks: [3, 3, 3, 3, 4, 4, 4, 4, 3, 3], hit: 4, pmd: 'Shoot' },
  FinGuard: { side: GUARD, ticks: [6, 6], pmd: 'Charge' },
  LowCrouch: { side: [...CROUCH, ...pick(JUMP, [7])], ticks: [6, 6], pmd: 'Charge' },
  Spent: { side: LOST, ticks: [14, 14], pmd: 'Charge' },
  Vault: { side: JUMP, ticks: THREE(10), hit: 6, pmd: 'Hop' },
  Landing: { side: pick(JUMP, [6, 7, 8, 9]), ticks: [3, 3, 4, 4], pmd: 'Hop' },
  Win: { side: WON, ticks: [6, 4, 4, 4, 4, 4, 5, 60] },
}; // prettier-ignore
// Mega Garchomp's poses, those of the sheet's Final Smash, in which its arms are scythes; for the others it plays its own sheets.
const SCYTHES = row(2299, [[177, 2253, 47, 46], [228, 2260, 53, 39], [286, 2259, 54, 40], [346, 2258, 54, 41], [407, 2251, 59, 48], [472, 2251, 58, 48], [539, 2247, 55, 52], [598, 2247, 55, 52], [657, 2248, 59, 51], [719, 2250, 54, 49], [780, 2253, 54, 46], [838, 2257, 48, 42], [888, 2263, 54, 36], [949, 2270, 51, 29], [1004, 2275, 44, 24], [1052, 2279, 42, 20], [1097, 2281, 42, 18], [1146, 2289, 42, 10]]); // prettier-ignore
const MEGA_RISEN = row(2383, [[59, 2370, 42, 13], [105, 2352, 44, 31], [154, 2336, 51, 47]]), MEGA_LEAP = off(8, pick(MEGA_RISEN, [2])); // prettier-ignore
const MEGA_POSES = {
  ForeClaw: { ...POSES.ForeClaw, side: pick(SCYTHES, [1, 2, 2, 3, 0]) },
  FinCleave: { ...POSES.FinCleave, side: pick(SCYTHES, [4, 5, 5, 6, 7, 8, 9, 10, 11]) },
  QuakeStomp: { ...POSES.QuakeStomp, side: [SCYTHES[0], SCYTHES[11], SCYTHES[12], ...Array(5).fill(MEGA_LEAP[0]), ...Array(4).fill(SCYTHES[12]), SCYTHES[11], SCYTHES[0]] },
  Burrow: { ...POSES.Burrow, side: pick(SCYTHES, [11, 12, 13, 14]) },
  FinSwim: { ...POSES.FinSwim, side: pick(SCYTHES, [15, 16, 15, 16, 17]) },
  BurstOut: { ...POSES.BurstOut, side: [...MEGA_RISEN, ...Array(3).fill(MEGA_LEAP[0]), MEGA_RISEN[2], SCYTHES[11], SCYTHES[0]] },
  RiseOut: { ...POSES.RiseOut, side: [...MEGA_RISEN, MEGA_LEAP[0], MEGA_RISEN[2], SCYTHES[11], SCYTHES[0]] },
  // (these made up of the others' frames, for its moves)
  DragonClaws: { ...POSES.DragonClaws, side: pick(SCYTHES, [1, 1, 2, 2, 3, 4, 6, 7, 8, 9, 11]) },
  Landing: { ...POSES.Landing, side: pick(SCYTHES, [12, 12, 11, 0]) },
  LowCrouch: { ...POSES.LowCrouch, side: pick(SCYTHES, [12, 12]) },
  Win: { side: [...MEGA_RISEN, MEGA_LEAP[0], SCYTHES[11], SCYTHES[0]], ticks: [6, 4, 4, 4, 4, 60] },
}; // prettier-ignore

const numbers = (colour) => colour.split(',').map(Number);
const img = smashSheet('garchomp_sprite_sheet_credits_desc_roa_by_xxalexsmashxx_df4lwqu.png');
/** The rock and the earth. */
const GROUND = ['78,65,49', '132,113,64', '60,50,44', '103,84,58', '190,171,115', '146,128,83', '29,26,24', '24,18,11'];
const BACKGROUND = '28,42,212', KNOWN = [BACKGROUND, ...GROUND, ...Object.keys({ ...COLOURS, ...LIT })].map((colour) => [colour, numbers(colour)]); // prettier-ignore
const names = new Map(); // each colour's 'r,g,b', by its number: asked for millions of times
/** The colour of a pixel of the sheet, or of the known one it is a shade off. */
const at = (x, y) => {
  const o = (y * img.width + x) * 4, rgb = img.data.subarray(o, o + 3), number = (rgb[0] << 16) | (rgb[1] << 8) | rgb[2]; // prettier-ignore
  if (!names.has(number)) names.set(number, (KNOWN.find(([colour]) => colour === rgb.join()) || KNOWN.find(([, known]) => known.every((c, i) => Math.abs(c - rgb[i]) < 9)) || [rgb.join()])[0]);
  return names.get(number);
};
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]], ROUND = [...AROUND, [1, 1], [1, -1], [-1, 1], [-1, -1]]; // prettier-ignore
/** What a blow leaves in the air behind it, that is not the body's own. */
const SMEAR = ['36,44,78', '244,244,244', '244,242,244', '255,255,255', '174,174,174', '166,172,204', '184,224,248', '227,40,66', '181,39,59', '108,54,242', '47,237,195', '59,161,138', '46,121,104']; // prettier-ignore

/** The groups of a w x h picture's pixels (their places) of which `test` is true, joined 8 ways. */
function parts(w, h, test) {
  const seen = new Uint8Array(w * h), found = [];
  for (let start = 0; start < w * h; start++) {
    if (seen[start] || !test(start)) continue;
    const next = [start];
    seen[start] = 1;
    for (const i of next)
      for (const [dx, dy] of ROUND) {
        const x = (i % w) + dx, y = Math.floor(i / w) + dy, n = y * w + x; // prettier-ignore
        if (x >= 0 && y >= 0 && x < w && y < h && !seen[n] && test(n)) (seen[n] = 1), next.push(n);
      }
    found.push(next);
  }
  return found;
}

/** The pixels of a frame that belong to Garchomp, as 'r,g,b' of the sheet, or null: what hangs together with its body. */
function cutOut([x0, y0, w, h]) {
  const px = Array.from({ length: w * h }, (_, i) => at(x0 + (i % w), y0 + Math.floor(i / w))).map((colour) => (colour === BACKGROUND || GROUND.includes(colour) ? null : colour)); // prettier-ignore
  const largest = new Set(parts(w, h, (i) => px[i]).sort((a, b) => b.length - a.length)[0]);
  return px.map((colour, i) => (largest.has(i) ? colour : null));
}

/**
 * A frame PMD's size and in a look's colours, as a picture of its own with 1 px round it; its eyes there ([x, y]), and its foremost claw.
 * The line round it is taken off before it is made smaller, or it would be there in some places and not in others, and drawn after.
 */
function drawing(frame, colours) {
  const [x0, y0, w, h] = frame.box, px = cutOut(frame.box), light = frame.lit ? LIT : UNLIT; // prettier-ignore
  const get = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? px[y * w + x] : null);
  const blurred = smearOf({ box: frame.box, smear: SMEAR }, (x, y) => get(x - x0, y - y0) || BACKGROUND, BACKGROUND);
  const known = (colour) => {
    const to = light[colour] || colours[colour];
    if (!to) throw new Error(`frame ${[x0, y0]}: the colour ${colour} is not in COLOURS`);
    return colours[Object.keys(COLOURS).find((key) => COLOURS[key] === to)] || to; // (an unlit fin is in the look's own colours)
  };
  const isEdge = (x, y) => known(get(x, y)) === BLACK && AROUND.some(([dx, dy]) => !get(x + dx, y + dy));
  const to = (x, y) => (!get(x, y) || isEdge(x, y) ? null : blurred.has(`${x0 + x},${y0 + y}`) ? blurOf(known(get(x, y))) : known(get(x, y)));
  const small = { w: Math.ceil(w * SCALE) + 2, h: Math.ceil(h * SCALE) + 2 }, data = new Uint8Array(small.w * small.h * 4);
  const put = (x, y, colour) => data.set([...numbers(colour), 255], (y * small.w + x) * 4), covered = (cell, i) => Math.min((cell + 1) / SCALE, i + 1) - Math.max(cell / SCALE, i);
  for (let y = 0; y < small.h - 2; y++)
    for (let x = 0; x < small.w - 2; x++) {
      const votes = new Map();
      for (let v = Math.floor(y / SCALE); v < Math.min(h, (y + 1) / SCALE); v++)
        for (let u = Math.floor(x / SCALE); u < Math.min(w, (x + 1) / SCALE); u++) {
          const colour = to(u, v);
          votes.set(colour, (votes.get(colour) || 0) + covered(x, u) * covered(y, v) * (colour === BLACK ? LINE_WEIGHT : 1));
        }
      const most = [...votes].sort((a, b) => b[1] - a[1])[0]?.[0];
      if (most) put(x + 1, y + 1, most);
    }
  // the line again, where the sheet has one: round the body, not round a smear
  const isThere = (x, y) => x >= 0 && y >= 0 && x < small.w && y < small.h && data[(y * small.w + x) * 4 + 3], outline = [];
  const hadLine = (x, y) => {
    for (let v = Math.floor((y - 1.5) / SCALE); v < (y + 0.5) / SCALE; v++) for (let u = Math.floor((x - 1.5) / SCALE); u < (x + 0.5) / SCALE; u++) if (get(u, v) && isEdge(u, v)) return true; // prettier-ignore
    return false;
  };
  for (let y = 0; y < small.h; y++) for (let x = 0; x < small.w; x++) if (!isThere(x, y) && AROUND.some(([dx, dy]) => isThere(x + dx, y + dy)) && hadLine(x, y)) outline.push([x, y]); // prettier-ignore
  for (const [x, y] of outline) put(x, y, BLACK);
  // its eyes, which the shrinking may lose: a few yellow pixels, one of them darker
  const toSmall = (v) => Math.floor((v + 0.5) * SCALE) + 1, middle = (part) => [part.reduce((sum, i) => sum + (i % w), 0) / part.length, part.reduce((sum, i) => sum + Math.floor(i / w), 0) / part.length]; // prettier-ignore
  const yellow = parts(w, h, (i) => px[i] === '255,236,21' || px[i] === '197,148,16');
  const eyes = yellow.filter((part) => part.length < 5 && part.some((i) => px[i] === '197,148,16') && part.some((i) => px[i] === '255,236,21')).map((part) => middle(part).map(toSmall));
  for (const [x, y] of eyes) put(x, y, EYE);
  if (colours !== COLOURS) armMega(data, small, eyes);
  // its claws (or scythes): the largest white pieces above its legs
  const claws = parts(w, h, (i) => (px[i] === '244,244,244' || px[i] === '244,242,244') && !blurred.has(`${x0 + (i % w)},${y0 + Math.floor(i / w)}`)).filter((part) => part.length > 5 && middle(part)[1] < h * 0.78);
  const claw = claws.map((part) => part.map((i) => [i % w, Math.floor(i / w)]).sort((a, b) => b[0] - a[0])[0]).sort((a, b) => b[0] - a[0])[0];
  return { img: { width: small.w, height: small.h, data }, eyes, claw: claw && { x: toSmall(claw[0]), y: toSmall(claw[1]) } };
}

/** What the game's Mega Garchomp has that the sheet's has not: a red face, before and under its eyes, and white teeth along its scythes. */
function armMega(data, { w, h }, eyes) {
  const get = (i) => data[i * 4 + 3] && data.subarray(i * 4, i * 4 + 3).join(), put = (i, colour) => data.set(numbers(colour), i * 4); // prettier-ignore
  const [red, darkRed, skin, shade] = ['225,92,42', '183,62,18', '95,103,178', '65,75,135'].map((colour) => MEGA[colour]);
  for (const part of parts(w, h, (i) => get(i) === red || get(i) === darkRed)) {
    const isBelly = part.some((i) => ROUND.some(([dx, dy]) => [EYE, MEGA['215,129,97']].includes(get(i + dy * w + dx))));
    if (part.length > 7 && !isBelly) for (const i of part) if ((i % w) % 2 && [i + 1, i + w].some((n) => get(n) === BLACK) && !get(i + 2 * w + 1)) put(i, WHITE); // prettier-ignore
  }
  for (const [x, y] of eyes) for (let dy = 0; dy < 5; dy++) for (let dx = 0; dx < 5 - dy / 2; dx++) if ([skin, shade].includes(get((y + dy) * w + x + dx))) put((y + dy) * w + x + dx, dy + dx > 4 ? darkRed : red); // prettier-ignore
}

/** The head's pixels, whose middle is its mouth: before and under its eye; or, its face hidden, over its trunk. */
function head(px, w, h, { eyes }) {
  if (eyes.length) return eyes.map(([x, y]) => [x + 2, y + 2]);
  const { x, y } = trunk({ w, h, body: Array.from({ length: w * h }, (_, i) => px[i * 4 + 3]) });
  return [[x + 2, y - 7]];
}

/** The poses of a row of the sheet, PMD's size, in a look's colours. */
const posesOf = (colours) => {
  const body = new Set(Object.values(colours));
  return (frames) =>
    frames.map((frame) => {
      const { img: own, eyes, claw } = drawing(frame, colours);
      const pose = cutPose({ img: own, toColour: (colour) => colour, isBody: (colour) => body.has(colour), head }, [0, 0, own.width, own.height], { base: Math.round((frame.base - frame.box[1]) * SCALE) + 2, eyes });
      return { ...pose, centroid: trunk(pose), hand: claw || pose.hand };
    });
};

/** `read`, which reads each of its PMD sheets once only: many poses share one. */
const once = (read, kept = new Map()) => (anim) => kept.get(anim) || kept.set(anim, read(anim)).get(anim);
const build = (poses, colours, { species, table, pmdSheet, pmdMarkers }) => {
  const look = { poses: posesOf(colours), table, pmdSheet: once(pmdSheet), pmdMarkers: once(pmdMarkers) };
  return Object.entries(poses).map(([name, spec]) => {
    const pmd = spec.pmd && { anim: spec.pmd, frames: beside(species.anims[spec.pmd], spec.ticks.length, spec.hit) };
    return buildPose(name, { ...spec, pmd }, look);
  });
};
const siteLook = bakedSprite('0445', SITE), female = pmdSprite('0445-f'), mega = bakedSprite('0445z', SITE); // prettier-ignore
const built = build(POSES, COLOURS, siteLook), megaBuilt = build(MEGA_POSES, { ...COLOURS, ...MEGA }, mega), femaleBuilt = build(POSES, COLOURS, female); // prettier-ignore
writeLooks([{ dex: '0445s', built, species: siteLook.species }, { dex: '0445s', shiny: true, built, colours: shades(SHINY), species: siteLook.species }, { dex: '0445zs', built: megaBuilt, species: mega.species }, { dex: '0445zs', shiny: true, built: megaBuilt, colours: shades(SHINY_MEGA), species: mega.species }], SITE); // prettier-ignore
writeLooks([{ dex: '0445-fs', built: femaleBuilt, species: female.species }, { dex: '0445-fs', shiny: true, built: femaleBuilt, colours: shades(SHINY), species: female.species }, { dex: '0445-0003s', built, colours: shades(ALTCOLOR), species: pmdSprite('0445-0003').species }, { dex: '0445-0003-fs', built: femaleBuilt, colours: shades(ALTCOLOR), species: pmdSprite('0445-0003-f').species }], ADVENTURE); // prettier-ignore
console.log(built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
