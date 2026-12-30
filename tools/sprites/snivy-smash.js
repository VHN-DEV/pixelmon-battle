// Builds the poses Snivy has for its basic attacks and its own looks of moves (engine patch 113-snivy-moves) from XxAlexsmashxX's
// Smash-style sheet "Snivy" (deviantart.com/xxalexsmashxx; kept in docs/smash). It keeps its PMD sheets for everything else; the engine
// adds these poses to them as it loads them (engine patch 25-sheet-art). How to do the same for another Pokémon:
// docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/0495s/<Pose>.png and its markers in public/baked2/0495s.json; the same in public/baked2/shiny
//   the poses' table: public/adventure/anims.json, 0495s
//
// How the poses are laid out and baked: smash-poses.js. The sheet draws Snivy 39 px tall, PMD 19: every pose is cut down by one SCALE,
// so that it neither swells nor shrinks as it goes from one to the other (tests/sprites/smash-poses.test.js), and takes PMD's colours:
// its hood a shade lighter than its body, which the sheet draws in the same two greens. What its tail and its vines leave in the air stays
// in the poses that strike with them, without an outline; the long vines are left out: the engine draws them as far as the foe is. The head
// marker is at its mouth, the hands' at what it strikes with: its tail, a vine, or the leaf in its hand.
//
// Run from the repository root: node tools/sprites/snivy-smash.js   (it writes all of the above again each time)
const { beside, buildPose, cutPose, drawSmall, pmdSprite, smashSheet, trunk, writeLooks } = require('./smash-poses');

const SCALE = 0.48;
/** How much a pixel of a line within the body counts as the frame is made smaller. */
const LINE_WEIGHT = 0.45;

// PMD Snivy's colours
const BLACK = '0,0,0', LIGHT = '159,207,111', GREEN = '95,183,71', DARK = '39,135,63', YELLOW = '248,240,0', GOLD = '216,176,0', CREAM = '255,231,159', CREAM_SHADE = '223,175,103', RED = '215,63,0', PINK = '255,135,95', WHITE = '255,255,255'; // prettier-ignore
// The sheet's two greens, and what each is on its body and on its hood
const LEAF = '27,150,62', SHADE = '5,117,50';
const ON_BODY = { [LEAF]: GREEN, [SHADE]: DARK }, ON_HOOD = { [LEAF]: LIGHT, [SHADE]: GREEN }; // prettier-ignore
const LINES = ['0,0,0', '8,8,8', '20,20,20', '23,23,23', '30,30,30', '32,32,32', '49,49,49'];
const COLOURS = {
  ...ON_BODY, ...Object.fromEntries(LINES.map((line) => [line, BLACK])), '242,205,57': YELLOW, '221,162,51': GOLD, '239,231,171': CREAM, '210,171,74': CREAM_SHADE,
  '184,88,66': RED, '153,62,58': RED, '222,138,104': PINK, '255,165,181': PINK, '248,248,248': WHITE,
}; // prettier-ignore
/** The leaf it has for a blade in its hand, and the flash as it grows and wilts. */
const BLADE = { '163,198,75': '196,232,96', '72,150,9': '104,190,40', '8,115,0': '44,140,36', '0,49,0': BLACK }, FLASH = { '223,223,223': '236,250,232' }; // prettier-ignore
/** Its tail of steel (Iron Tail), and what it leaves in the air. */
const STEEL = { '255,255,255': '246,250,255', '212,229,247': '206,222,242', '142,168,203': '150,172,206', '39,69,109': BLACK };
/** The same alight, as in the anime (episodes 702, 703): white at its heart, then the green of a young leaf (Leaf Blade). */
const ALIGHT = { '255,255,255': '255,255,226', '212,229,247': '214,255,92', '142,168,203': '150,228,48', '39,69,109': '70,170,30' };
/** What its tail or a vine leaves in the air: a shade off the body's greens, so that it is not taken for it. */
const SMEAR = { [LEAF]: '130,206,96', [SHADE]: '104,184,88' };
/** What PMD's colours are in its shiny sheets (which are the same drawings), and the smears' beside them. */
const SHINY = {
  [LIGHT]: '127,215,175', [GREEN]: '71,151,119', [DARK]: '55,119,103', [CREAM_SHADE]: '215,183,71',
  '130,206,96': '104,186,150', '104,184,88': '84,164,132',
}; // prettier-ignore

// The poses, [x, y, w, h] on the sheet, under the sheet's own headings. `base`: the y of the ground under a row, or null: each frame's
// own lowest pixel; `how`: `air`: where ([x, y, w, h], ...) what a blow leaves in the air is; `thin`: where its vines are, too thin to
// be left without their outline as the frame is made smaller; `tail`: the colours of its tail; what it strikes with is what reaches
// `far`thest forward of it, or highest (`up`).
const row = (base, boxes, how) => boxes.map((box) => ({ base: base ?? box[1] + box[3], box, ...how }));
const pick = (frames, order) => order.map((i) => frames[i]);
const off = (up, frames) => frames.map((frame, i) => ({ ...frame, base: frame.base + (Array.isArray(up) ? up[i] : up) }));
/** The frames, those whose numbers are in `which` with `how` too. */
const but = (frames, which, how) => frames.map((frame, i) => (which.includes(i) ? { ...frame, ...how } : frame));
/** Frame `i` with `how` too. */
const one = (frames, i, how) => but(frames, [i], how);
/** A leap leaves the ground and comes down again. */
const arc = (high, frames) => off(frames.map((_, i) => Math.round(Math.sin((i / (frames.length - 1)) * Math.PI) * high)), frames);

const CROUCH = row(87, [[377, 61, 55, 26]]); // "Crouch"
const RUN = row(255, [[21, 220, 41, 35], [65, 220, 42, 35], [110, 220, 42, 35], [155, 221, 42, 34], [200, 220, 41, 35], [244, 220, 42, 35], [289, 220, 42, 35], [334, 221, 42, 34]]); // "Run"
const JUMP = row(null, [[21, 301, 56, 37], [79, 303, 55, 35], [135, 296, 57, 39], [192, 296, 57, 39], [251, 296, 55, 39], [311, 298, 47, 36], [363, 298, 41, 38]]); // "Jump"
const FLIP = row(null, [[558, 297, 21, 39], [588, 299, 35, 36], [632, 291, 38, 51], [672, 295, 57, 39], [733, 297, 41, 38]]); // beside it
const LASH = row(440, [[30, 398, 42, 42], [83, 395, 45, 45], [137, 389, 48, 51], [195, 390, 120, 50], [321, 400, 93, 40], [420, 401, 83, 39], [512, 392, 116, 48], [634, 384, 103, 56], [745, 386, 85, 54], [841, 398, 42, 42]]); // "Attacks"
const LASHES = one(one(one(one(LASH, 2, { thin: [[150, 385, 45, 19]] }), 4, { thin: [[357, 415, 57, 20]] }), 3, { air: [[251, 385, 70, 60], [238, 414, 13, 12]] }), 6, { air: [[564, 385, 70, 60]] }); // prettier-ignore
const TURN = row(517, [[25, 479, 25, 38], [58, 480, 43, 37], [106, 479, 25, 38], [135, 480, 43, 37]]); // its "(Aerial)"
const HUGS = row(606, [[29, 568, 21, 38], [54, 567, 30, 39], [88, 568, 21, 38], [115, 567, 30, 39], [150, 568, 21, 38], [175, 567, 30, 39], [209, 568, 21, 38], [236, 567, 30, 39]]); // "Left/Right Smash": it hugs its tail, turning
const WHACK = one(row(606, [[275, 561, 45, 45], [329, 560, 25, 46], [363, 565, 31, 41], [403, 571, 58, 40], [468, 571, 53, 40], [527, 568, 40, 38], [572, 568, 40, 38]]), 3, { air: [[432, 571, 30, 31]] }); // and strikes with it
const SWAT = one(one(row(697, [[22, 657, 45, 40], [78, 655, 46, 42], [137, 655, 86, 42], [230, 653, 82, 44], [321, 654, 64, 43], [393, 657, 45, 40]]), 2, { air: [[179, 650, 50, 50], [170, 667, 10, 13]] }), 3, { air: [[273, 650, 45, 30]] }); // "(Tilt)"
const SOMERSAULT = row(null, [[526, 651, 36, 40], [568, 654, 40, 36], [616, 652, 36, 40], [657, 653, 40, 36], [703, 652, 44, 41], [754, 657, 45, 33], [803, 659, 52, 33], [863, 644, 39, 58], [908, 651, 58, 39], [972, 645, 39, 58], [1017, 665, 41, 38]]); // beside it
const FAN = row(null, [[28, 731, 30, 37], [65, 733, 34, 33], [109, 734, 26, 34], [147, 729, 36, 44], [192, 736, 41, 37], [242, 737, 51, 43], [301, 738, 29, 55], [336, 737, 42, 35], [386, 734, 40, 36]]); // its "(Aerial)"
const SWORD_UP = row(null, [[26, 806, 38, 36], [73, 805, 51, 37], [132, 805, 53, 38], [195, 803, 61, 43], [262, 803, 62, 44], [329, 803, 61, 44]]); // under it: the leaf in its hand
const SWORD_OUT = row(null, [[1488, 1455, 36, 44], [1531, 1453, 42, 41], [1580, 1455, 62, 38], [1649, 1456, 79, 39], [1735, 1456, 71, 41], [1814, 1456, 71, 41], [1893, 1456, 56, 39], [1956, 1456, 49, 39]]); // on the right, the same turned round
const SWORD_DOWN = row(null, [[1709, 839, 29, 38], [1757, 837, 29, 42], [1792, 843, 66, 37], [1869, 844, 50, 45], [1976, 846, 25, 38]]); // "Fair"
const STILTS = row(958, [[27, 917, 42, 42], [77, 920, 41, 39], [125, 926, 39, 34], [172, 897, 37, 62], [218, 896, 36, 63], [264, 897, 40, 62], [313, 885, 36, 74], [357, 890, 40, 69], [404, 896, 36, 63]]).map((frame) => ({ ...frame, thin: [[frame.box[0], 929, frame.box[3] > 60 ? 40 : 0, 30]] })); // "Up + A": on its vines
const STILTS_END = row(1244, [[1806, 1186, 41, 58], [1855, 1199, 52, 37], [1913, 1212, 40, 32]]); // on the right
const OVERHEAD = row(1062, [[23, 1027, 38, 32], [68, 1031, 59, 31], [139, 1004, 25, 58], [175, 1022, 52, 40], [234, 1026, 54, 36], [295, 1022, 52, 40], [355, 1027, 38, 32]]); // "(Up Tilt)"
const WHEEL = one(one(one(row(null, [[24, 1133, 41, 38], [73, 1124, 37, 52], [122, 1120, 39, 58], [170, 1114, 59, 61], [238, 1097, 55, 59], [302, 1111, 53, 52]]), 3, { air: [[220, 1131, 12, 50], [207, 1148, 13, 30]] }), 4, { air: [[262, 1095, 33, 20]] }), 5, { air: [[300, 1108, 19, 30]] }); // its "(Aerial)"
const ROAR = row(1269, [[24, 1231, 32, 38], [64, 1230, 31, 39], [104, 1221, 24, 48], [133, 1219, 24, 50], [166, 1214, 25, 55], [198, 1217, 25, 52], [228, 1217, 25, 52], [260, 1217, 25, 52], [291, 1230, 31, 39], [332, 1231, 32, 38]]); // "Down + A": to the viewer
const SWEEP = row(1350, [[20, 1325, 55, 26], [83, 1318, 38, 32], [128, 1314, 36, 36], [172, 1318, 74, 33], [252, 1314, 58, 37], [319, 1314, 53, 37], [380, 1314, 36, 36], [424, 1318, 38, 32]]); // "(Down Tilt)"
const ARMS = row(1524, [[25, 1484, 45, 40], [87, 1482, 42, 42], [146, 1482, 42, 42], [205, 1482, 42, 42], [264, 1482, 42, 42], [320, 1484, 45, 40], [378, 1485, 48, 39], [433, 1487, 56, 37], [496, 1485, 48, 39], [556, 1484, 45, 40]]); // "B"
const AXE = one(row(1617, [[255, 1571, 37, 51], [298, 1559, 31, 39], [343, 1538, 24, 61], [383, 1542, 60, 70], [457, 1554, 55, 68], [524, 1581, 20, 36]]), 3, { air: [[411, 1538, 28, 58]] }); // "B + Left/Right"
const WHIRL = row(null, [[25, 1641, 36, 50], [70, 1635, 39, 58], [117, 1639, 58, 39], [184, 1640, 21, 36], [216, 1639, 62, 39], [286, 1640, 20, 36], [315, 1639, 62, 39], [387, 1640, 21, 36], [419, 1639, 62, 39], [491, 1640, 20, 36], [853, 1647, 41, 38]]); // "B + Up": on its head
const HURT = row(1844, [[22, 1803, 51, 37], [85, 1801, 42, 39], [137, 1803, 45, 35], [201, 1823, 39, 21], [249, 1823, 46, 20], [303, 1814, 46, 27], [357, 1804, 50, 32], [417, 1793, 32, 50], [456, 1804, 58, 40]]); // "Damage"
const SPIN_UP = row(1844, [[714, 1805, 32, 37], [752, 1803, 62, 39], [824, 1806, 20, 36], [852, 1803, 62, 39], [924, 1806, 23, 36]]); // beside it
const ROLL = row(null, [[26, 1873, 40, 36], [80, 1871, 36, 40], [130, 1874, 40, 36], [184, 1871, 36, 40]]); // "(Rolling)"
const GUARD = row(1911, [[277, 1875, 27, 36]]); // "(Guarding)"
const DODGE = row(null, [[336, 1881, 52, 33], [410, 1878, 41, 38]]); // "dodge", "Air dodge"
const DIZZY = row(2084, [[24, 2045, 48, 39], [80, 2045, 48, 39], [136, 2046, 48, 38], [190, 2045, 48, 39], [244, 2045, 48, 39], [298, 2045, 48, 39], [353, 2046, 47, 38]]); // "Dizzy"
const BUTT = row(1556, [[1674, 1519, 50, 37], [1730, 1518, 44, 39], [1781, 1516, 58, 40], [1846, 1510, 42, 46], [1897, 1510, 43, 46], [1947, 1521, 55, 35]]); // on the right: it butts with its head
const REACH = row(1110, [[1717, 1074, 40, 32], [1774, 1072, 45, 38], [1819, 1072, 45, 38], [1865, 1072, 44, 38], [1911, 1072, 43, 38], [1957, 1072, 45, 38]]); // on the right: its arm held out
const PLANTS = row(1433, [[1690, 1400, 38, 32], [1735, 1404, 59, 31]]); // on the right: its hands on the ground
const STEEL_TWIRL = row(1903, [[1587, 1858, 62, 39], [1659, 1861, 42, 36], [1714, 1858, 64, 45], [1787, 1851, 50, 46], [1850, 1848, 25, 48], [1908, 1862, 52, 33], [1969, 1856, 36, 39]]); // on the right
const TWIRL = row(947, [[1583, 908, 62, 39], [1655, 911, 42, 36], [1710, 908, 64, 45], [1783, 901, 50, 46], [1846, 900, 25, 46], [1904, 912, 52, 33], [1965, 906, 36, 39]]); // "Extra"
const TWIRLS = one(one(one(one(TWIRL, 1, { air: [[1650, 925, 28, 30]] }), 2, { air: [[1751, 930, 25, 30], [1706, 948, 50, 10]] }), 3, { air: [[1811, 895, 25, 60], [1795, 942, 20, 20]] }), 4, { air: [[1872, 905, 30, 25]] }); // prettier-ignore
const SKY_AXE = one(one(row(1042, [[1753, 971, 37, 54], [1800, 962, 68, 95], [1878, 962, 54, 76], [1940, 966, 39, 38]]), 1, { air: [[1839, 972, 30, 90], [1798, 995, 42, 65]] }), 2, { air: [[1906, 973, 21, 66], [1880, 996, 30, 45]] }); // "Extra"
const SMUG = row(2760, [[23, 2720, 47, 40], [73, 2719, 50, 41], [126, 2719, 50, 41], [179, 2719, 50, 41], [241, 2718, 42, 42], [294, 2718, 42, 42], [338, 2719, 50, 41], [391, 2719, 50, 41]]); // "Taunt"
const STRUT = row(2809, [[29, 2771, 41, 38], [90, 2770, 36, 39], [139, 2772, 40, 37], [192, 2772, 40, 37], [239, 2771, 41, 38]]); // under it
const WIN = row(2879, [[20, 2837, 42, 42], [65, 2837, 42, 42], [110, 2838, 42, 41], [155, 2839, 42, 40], [200, 2838, 42, 41], [245, 2839, 42, 40], [290, 2838, 42, 41], [336, 2841, 41, 38], [394, 2841, 21, 38], [433, 2840, 30, 39], [484, 2841, 21, 38], [513, 2842, 40, 37], [557, 2842, 40, 37], [602, 2842, 40, 37]]); // "Win"

// Each pose sheet the engine gets (buildPose in smash-poses.js); `pmd`: the PMD sprite's anim its rows not drawn on the sheet show, its
// blow on the pose's; without it they show the pose from the side. The basic attacks' hits are in patch 113.
const FAR = { far: true }, UP = { up: true }, IN_STEEL = { tail: STEEL }, IS_ALIGHT = { tail: ALIGHT }; // prettier-ignore
const POSES = {
  // basic attacks and quick moves
  VineLash: { side: but(pick(LASHES, [0, 1, 2, 3, 4, 0]), [3, 4], FAR), ticks: [3, 3, 3, 4, 4, 3], hit: 3, pmd: 'Strike' },
  VineFlick: { side: but(pick(LASHES, [5, 6, 7, 8, 9]), [1, 2], FAR), ticks: [4, 4, 4, 4, 3], hit: 1, pmd: 'Strike' },
  VineSwat: { side: but(SWAT, [2, 3], FAR), ticks: [3, 3, 4, 4, 3, 3], hit: 2, pmd: 'Strike' },
  TailWhack: { side: but(WHACK, [3, 4], FAR), ticks: [4, 3, 3, 4, 4, 3, 3], hit: 3, pmd: 'Swing' },
  TailSweep: { side: but(pick(SWEEP, [1, 2, 3, 4, 5, 6, 7]), [2, 3], FAR), ticks: [3, 3, 4, 3, 3, 3, 3], hit: 2, pmd: 'Swing' },
  TailOver: { side: but(OVERHEAD, [2, 3, 4], UP), ticks: [3, 3, 3, 4, 3, 3, 3], hit: 3, pmd: 'Swing' },
  TailWheel: { side: but(off([0, 6, 12, 16, 14, 4], WHEEL), [3, 4], UP), ticks: [3, 3, 3, 4, 4, 3], hit: 3, pmd: 'Rotate' },
  TailFan: { side: but(off([2, 4, 6, 6, 4, 2, 0, 0], pick(FAN, [0, 1, 2, 3, 4, 5, 6, 7])), [3, 4, 5], FAR), ticks: [3, 3, 3, 3, 3, 4, 3, 3], hit: 4, pmd: 'Swing' },
  TailTwirl: { side: but(TWIRLS, [2, 3], FAR), ticks: [3, 3, 4, 4, 3, 3, 3], hit: 2, pmd: 'Swing' },
  LeafCut: { side: but(off([0, 2, 4, 6, 4, 2], SWORD_UP), [3, 4, 5], FAR), ticks: [3, 3, 3, 3, 4, 4], hit: 3, pmd: 'Strike' },
  LeafStab: { side: but(off([2, 3, 4, 4, 4, 3, 2, 0], SWORD_OUT), [2, 3, 4, 5], FAR), ticks: [3, 3, 3, 5, 3, 3, 3, 3], hit: 3, pmd: 'Strike' },
  LeafChop: { side: but(off([2, 4, 4, 2, 0], SWORD_DOWN), [2, 3], FAR), ticks: [3, 3, 4, 4, 3], hit: 2, pmd: 'Strike' },
  HeadButts: { side: but(BUTT, [3, 4], FAR), ticks: [4, 4, 3, 5, 4, 3], hit: 3, pmd: 'Attack' },
  VineStilts: { side: but([...pick(STILTS, [1, 2, 3, 4, 5, 6, 7, 8]), ...STILTS_END], [3, 4, 5, 6, 7], UP), ticks: [3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3], hit: 5, pmd: 'Hop' },
  RollsBy: { side: ROLL, ticks: [3, 3, 3, 3] },
  Sprints: { side: RUN, ticks: [2, 2, 2, 2, 2, 2, 2, 2], pmd: 'Walk' },
  // its moves
  SteelTail: { side: but(STEEL_TWIRL, [2, 3], FAR), look: IN_STEEL, ticks: [4, 3, 4, 4, 4, 3, 3], hit: 2, pmd: 'Swing' },
  BladeTail: { side: but(STEEL_TWIRL, [2, 3], FAR), look: IS_ALIGHT, ticks: [4, 3, 4, 4, 4, 3, 3], hit: 2, pmd: 'Swing' },
  TailAxe: { side: but([...pick(AXE, [0, 1, 2, 3]), WHACK[4], WHACK[6]], [3, 4], FAR), ticks: [3, 4, 4, 5, 4, 3], hit: 3, pmd: 'Swing' },
  SkyAxe: { side: [JUMP[1], ...but(SKY_AXE, [1, 2], UP)], ticks: [3, 4, 4, 3, 4], hit: 2, pmd: 'Hop' },
  CrossesArms: { side: ARMS, ticks: [4, 4, 4, 4, 4, 4, 4, 5, 4, 4], hit: 7, pmd: 'Shoot' },
  HoldsOut: { side: but(REACH, [1, 2, 3, 4, 5], FAR), ticks: [5, 5, 5, 5, 5, 5], hit: 1, pmd: 'Shoot' },
  PlantsHands: { side: [OVERHEAD[0], CROUCH[0], ...PLANTS.slice(1), OVERHEAD[0]], ticks: [4, 4, 6, 4], hit: 2, pmd: 'Charge' },
  CallsUp: { viewer: ROAR, ticks: [4, 4, 4, 4, 5, 5, 5, 5, 4, 4], hit: 4 },
  WhirlsTail: { side: off([4, 8, 10, 10, 10, 10, 10, 10, 10, 10, 2], WHIRL), ticks: [3, 3, 2, 2, 2, 2, 2, 2, 2, 2, 4], hit: 2 },
  Sways: { side: HUGS, ticks: [5, 5, 5, 5, 5, 5, 5, 5] }, // (Attract, patch 103, asks for it and BlowsKiss by name)
  BlowsKiss: { side: [SMUG[4], SMUG[5], STRUT[1], STRUT[2], STRUT[3]], ticks: [5, 5, 5, 6, 6], hit: 3, pmd: 'Shoot' },
  GuardCoil: { side: [DODGE[1], GUARD[0]], ticks: [4, 8], pmd: 'Hurt' },
  Smirks: { side: pick(SMUG, [0, 1, 2, 3, 4, 5, 6, 7]), ticks: [5, 5, 6, 6, 6, 6, 6, 6], pmd: 'Idle' },
  Struts: { side: STRUT, ticks: [4, 5, 5, 6, 5], pmd: 'Pose' },
  Chuckles: { side: pick(WIN, [0, 1, 2, 3, 4, 5, 6]), ticks: [5, 5, 5, 5, 5, 5, 5], pmd: 'Idle' },
  Pirouettes: { side: [TURN[3], TURN[0], TURN[1], TURN[2]], ticks: [3, 3, 3, 3] },
  TwirlsUp: { side: SPIN_UP, ticks: [3, 3, 3, 3, 3] },
  Springs: { side: [JUMP[0], JUMP[1], ...arc(6, pick(JUMP, [2, 3, 4, 5, 6]))], ticks: [3, 3, 3, 3, 3, 3, 3], pmd: 'Hop' },
  LeapsTurn: { side: arc(6, FLIP), ticks: [3, 3, 3, 3, 3], pmd: 'Hop' },
  Somersaults: { side: arc(12, pick(SOMERSAULT, [5, 6, 7, 8, 9, 10])), ticks: [3, 3, 3, 3, 3, 3], pmd: 'Rotate' },
  Ducks: { side: [CROUCH[0], DODGE[0]], ticks: [6, 6], pmd: 'Charge' },
  Reels: { side: DIZZY, ticks: [6, 6, 6, 6, 6, 6, 6], pmd: 'Hurt' },
  Tumbles: { side: arc(8, pick(HURT, [2, 5, 6, 7, 8])), ticks: [3, 3, 3, 3, 3], pmd: 'Rotate' },
  Win: { side: pick(WIN, [0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 13]), ticks: [6, 6, 6, 6, 6, 6, 5, 4, 4, 4, 6, 6, 60] },
}; // prettier-ignore

const numbers = (colour) => colour.split(',').map(Number);
const img = smashSheet('snivy_sprite_sheet_credits_desc_by_xxalexsmashxx_dll686v.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // prettier-ignore
const FACE = new Set(['242,205,57', '221,162,51', '184,88,66', '153,62,58', '248,248,248']);

/** The groups of pixels of a frame (numbers y * w + x) that `belongs`, joined 4 ways, the largest first. */
function groupsOf(w, h, belongs) {
  const rest = new Set(Array.from({ length: w * h }, (_, i) => i).filter(belongs)), groups = [];
  for (const start of rest) {
    const group = [start];
    rest.delete(start);
    for (const i of group) for (const [dx, dy] of AROUND) if ((i % w) + dx >= 0 && (i % w) + dx < w && rest.delete(i + dy * w + dx)) group.push(i + dy * w + dx);
    groups.push(group);
  }
  return groups.sort((a, b) => b.length - a.length);
}

/**
 * A frame PMD's size and in its colours, as a picture of its own with 1 px round it (drawSmall), and its mouth there, [x, y]. The hood is
 * the green round the largest yellow of the frame, that is its face; its snout is what of the head is farthest from there.
 */
function drawing(frame) {
  const { box: [x0, y0, w, h], air = [], thin = [], tail = {} } = frame; // prettier-ignore
  const isIn = (boxes, i) => boxes.some(([x, y, bw, bh]) => x0 + (i % w) >= x && x0 + (i % w) < x + bw && y0 + Math.floor(i / w) >= y && y0 + Math.floor(i / w) < y + bh);
  const isAir = (i) => isIn(air, i);
  const px = Array.from({ length: w * h }, (_, i) => at(x0 + (i % w), y0 + Math.floor(i / w)));
  const known = { ...COLOURS, ...BLADE, ...FLASH, ...tail };
  const drawn = px.map((colour, i) => (isAir(i) ? SMEAR[colour] : isIn(thin, i) && known[colour] === BLACK ? DARK : known[colour]) || null);
  const middleOf = (group) => [0, 1].map((n) => group.reduce((sum, i) => sum + (n ? Math.floor(i / w) : i % w), 0) / group.length);
  const [face] = groupsOf(w, h, (i) => !isAir(i) && FACE.has(px[i])), eye = face ? middleOf(face) : [w / 2, h / 4];
  const nearFace = new Set((face || []).flatMap((i) => [i, i - 1, i + 1, i - w, i + w]));
  const isGreen = (i) => !isAir(i) && (px[i] === LEAF || px[i] === SHADE);
  for (const group of groupsOf(w, h, isGreen)) if (group.length > 12 && group.some((i) => nearFace.has(i)) && Math.hypot(...middleOf(group).map((v, n) => v - eye[n])) < 13) for (const i of group) drawn[i] = ON_HOOD[px[i]]; // prettier-ignore
  const get = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? drawn[y * w + x] : null);
  const isEdge = (x, y) => get(x, y) === BLACK && AROUND.some(([dx, dy]) => !get(x + dx, y + dy) || isAir((y + dy) * w + x + dx));
  // from its eye to the farthest of its cream chin or its hood is its snout; its mouth is two thirds of the way there
  let snout = eye, far = 0;
  drawn.forEach((colour, i) => {
    const x = i % w, y = Math.floor(i / w), away = Math.hypot(x - eye[0], y - eye[1]);
    if ((colour === CREAM || colour === LIGHT) && away > far && away < 23) (snout = [x, y]), (far = away);
  });
  const mouth = eye.map((v, n) => v + (snout[n] - v) * 0.75);
  return { small: drawSmall({ w, h, scale: SCALE, colourAt: (x, y) => (isEdge(x, y) ? null : get(x, y)), isEdge, lineWeight: LINE_WEIGHT }), mouth: mouth.map((v) => v * SCALE + 1) };
} // prettier-ignore

/** The poses of a row of the sheet, PMD's size. */
const BODY = new Set([...Object.values(COLOURS), ...Object.values(ON_HOOD), ...Object.values(BLADE), STEEL['255,255,255'], ALIGHT['255,255,255']]);
const TRUNK = new Set([...Object.values(COLOURS), ...Object.values(ON_HOOD)]);
const posesOf = (frames, _, { look = {} }) =>
  frames.map((plain) => {
    const frame = { ...plain, ...look }, { small, mouth } = drawing(frame), strikes = frame.far || frame.up; // prettier-ignore
    const how = { base: Math.round((frame.base - frame.box[1]) * SCALE) + 2, hand: strikes ? [0, 1] : undefined }, sheet = { img: small, toColour: (colour) => colour, head: () => [mouth] }; // prettier-ignore
    const cut = (isBody) => cutPose({ ...sheet, isBody }, [0, 0, small.width, small.height], how);
    const pose = cut((colour) => BODY.has(colour)), shown = Array.from(pose.px, (v, o) => o % 4 === 3 && v && [((o - 3) / 4) % pose.w, Math.floor((o - 3) / 4 / pose.w)]).filter(Boolean); // prettier-ignore
    const [x, y] = shown.reduce((best, p) => ((frame.up ? best[1] - p[1] : p[0] - best[0]) > 0 ? p : best));
    return { ...pose, centroid: trunk(cut((colour) => TRUNK.has(colour))), ...(strikes && { marks: { rh: { x, y }, lh: { x, y } } }) };
  });

/** `read`, which reads each of its PMD sheets once only: many poses share one. */
const once = (read, kept = new Map()) => (anim) => kept.get(anim) || kept.set(anim, read(anim)).get(anim);
const { species, table, pmdSheet, pmdMarkers } = pmdSprite('0495');
const look = { poses: posesOf, table, pmdSheet: once(pmdSheet), pmdMarkers: once(pmdMarkers) };
const built = Object.entries(POSES).map(([name, spec]) => {
  const pmd = spec.pmd && { anim: spec.pmd, frames: beside(species.anims[spec.pmd], spec.ticks.length, spec.hit) };
  return buildPose(name, { ...spec, pmd }, look);
});
const colours = new Map(Object.entries(SHINY).map(([colour, to]) => [colour, numbers(to)]));
writeLooks([{ dex: '0495s', built, species }, { dex: '0495s', shiny: true, built, colours, species }]); // prettier-ignore
console.log(built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
