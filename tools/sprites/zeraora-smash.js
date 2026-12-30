// Builds the poses Zeraora has for its basic attacks and its own looks of moves (engine patch 95-zeraora-moves) from XxAlexsmashxX's
// Smash-style sheet "Zeraora (new moveset)" (deviantart.com/xxalexsmashxx; kept in docs/smash; what the older of the two sheets draws is
// on it too, down its right side). It keeps its PMD sheets for everything else; the engine adds these poses to them as it loads them
// (engine patch 25-sheet-art). Mega Zeraora has another body, and none of the poses. How to do the same for another Pokémon:
// docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/0807s/<Pose>.png and its markers in public/baked2/0807s.json; the same in public/baked2/shiny
//   the poses' tables: public/adventure/anims.json
//
// How the poses are laid out and baked: smash-poses.js. The sheet draws Zeraora 44 px tall, PMD 27: every pose is cut down by one SCALE,
// so that it neither swells nor shrinks as it goes from one to the other (tests/sprites/smash-poses.test.js), and takes PMD's colours.
// What its limbs leave in the air stays in the poses, without an outline; the lightning is cut out by zeraora-smash-fx.js. The head
// marker is at its mouth, the right hand's at its front-most hand; where both its fists are charged, the left hand's is at the other.
//
// Run from the repository root: node tools/sprites/zeraora-smash.js   (it writes all of the above again each time)
const { beside, buildPose, cutPose, drawSmall, pmdSprite, smashSheet, smearOf, trunk, writeLooks } = require('./smash-poses');

const SCALE = 0.61;
/** How much a pixel of a line within the body counts as the frame is made smaller. */
const LINE_WEIGHT = 0.5;

// The sheet's colours to PMD Zeraora's
const BLACK = '0,0,0', WHITE = '255,255,255', PALE = '201,222,222', LIGHT = '255,242,115', YELLOW = '242,211,86', SHADE = '171,129,46', GREY = '111,126,133', DARK = '65,87,92', CYAN = '119,250,255', BLUE = '56,192,229', MOUTH = '167,50,34'; // prettier-ignore
const COLOURS = {
  '0,0,0': BLACK, '8,8,8': BLACK, '14,14,14': BLACK, '31,31,31': BLACK,
  '255,241,43': LIGHT, '245,209,32': YELLOW, '237,203,31': YELLOW, '191,156,13': SHADE,
  '75,75,75': GREY, '74,74,74': GREY, '54,54,54': DARK, '40,40,40': DARK,
  '0,117,255': CYAN, '0,64,173': BLUE, '24,99,231': CYAN, '6,82,164': BLUE, '7,41,175': BLUE,
  '255,255,255': WHITE, '244,242,244': PALE, '224,228,226': PALE, '197,207,188': PALE, '190,189,189': PALE, '255,0,0': MOUTH,
}; // prettier-ignore
/** The white of its eye is beside a blue iris, which tells it from its claws. */
const EYE_WHITES = new Set(['255,255,255', '244,242,244', '224,228,226', '197,207,188']), IRIS = new Set(['0,117,255', '0,64,173']); // prettier-ignore
/** What its limbs leave in the air, one shade off their own colours, so that it is not taken for its body. */
const blurOf = (colour) => (colour === BLACK ? '26,24,34' : colour === WHITE ? '255,254,255' : colour.split(',').map((v, i) => (i ? v : Number(v) + (v === '255' ? -1 : 1))).join()); // prettier-ignore
/** What PMD's colours are in its shiny sheets (which are the same drawings). */
const SHINY = new Map([[YELLOW, [219, 239, 239]], [LIGHT, [255, 255, 255]], [SHADE, [155, 170, 184]], [GREY, [74, 140, 150]], [DARK, [65, 104, 113]], [CYAN, [253, 254, 49]], [BLUE, [249, 211, 37]], [PALE, [219, 239, 239]]]); // prettier-ignore
for (const [colour, to] of [...SHINY]) SHINY.set(blurOf(colour), blurOf(to.join()).split(',').map(Number));
// (PMD's other colours, in the rows its own frames fill)
for (const [colour, to] of [['234,179,68', [187, 205, 205]], ['60,223,226', [249, 211, 37]], ['154,161,168', [123, 172, 184]]]) SHINY.set(colour, to); // prettier-ignore

// The poses, [x, y, w, h] on the sheet, under the sheet's own headings; then, in the frame's own pixels, where its mouth is, for those
// whose eye is not seen. `base`: the y of the ground under a row, or null: each frame's own lowest pixel.
const row = (base, boxes, more) => boxes.map(([x, y, w, h, ...mouth]) => ({ base: base ?? y + h, box: [x, y, w, h], ...(mouth.length && { mouth }), ...more }));
const pick = (frames, order) => order.map((i) => frames[i]);
const off = (up, frames) => frames.map((frame) => ({ ...frame, base: frame.box[1] + frame.box[3] + up }));
const left = (frames) => frames.map((frame) => ({ ...frame, left: true }));
/** Some of the frames with what a limb leaves in the air: where that is, [from x, y, to x, y] in the frame. */
const swung = (frames, blurs) => frames.map((frame, i) => (blurs[i] ? { ...frame, blur: blurs[i] } : frame));
/** Frames in which both its fists are charged: where they are. */
const fists = (frames, places) => frames.map((frame, i) => (places[i] ? { ...frame, fists: places[i] } : frame));
const RUN = row(null, [[20, 214, 42, 44], [64, 215, 42, 44], [110, 216, 39, 44], [149, 214, 42, 44], [193, 215, 42, 44], [239, 216, 39, 44]]); // "Run"
const STAND = row(87, [[22, 43, 38, 44]]); // "Stand"
const COMBO = swung(row(427, [[30, 383, 38, 44], [89, 381, 43, 46], [149, 381, 43, 46], [206, 376, 31, 51], [255, 379, 38, 48], [311, 389, 39, 38], [364, 387, 44, 40], [421, 384, 32, 43], [471, 386, 35, 41], [518, 376, 33, 51], [570, 385, 33, 42], [616, 385, 33, 42], [656, 381, 42, 46], [704, 394, 42, 33], [752, 397, 42, 30], [800, 395, 41, 32], [847, 384, 44, 43], [895, 384, 31, 43], [943, 384, 31, 43], [990, 383, 38, 44]]), { 16: [22, 0, 44, 43] }); // "Attacks"
const AIR_KICK = row(null, [[28, 465, 30, 46, 5, 17], [90, 468, 26, 44, 5, 16], [139, 468, 56, 40], [199, 468, 53, 40], [380, 468, 30, 44], [436, 465, 33, 43]]); // their "(Aerial)"
const SMASH = row(590, [[26, 546, 41, 44], [80, 554, 36, 36], [130, 554, 36, 36], [181, 554, 46, 36], [231, 554, 44, 36], [280, 546, 38, 44]]); // "Left/Right Smash"
const TILT = row(675, [[23, 634, 35, 41], [70, 624, 33, 51], [122, 633, 33, 42], [168, 633, 33, 42], [208, 629, 42, 46], [256, 643, 39, 32], [297, 632, 36, 43]]); // "(Tilt)"
const BLUR = row(null, [[559, 641, 64, 29, 58, 12]], { isBlur: true }); // beside it
const HEEL = [...row(null, [[19, 778, 30, 46, 26, 16]]), ...left(row(null, [[86, 774, 42, 53], [143, 773, 57, 49], [235, 776, 32, 48]])), ...row(null, [[300, 775, 34, 49], [368, 775, 40, 52]])]; // the second row of its "(Aerial)"
const ARMS_UP = swung(row(936, [[15, 893, 36, 43], [56, 896, 39, 40], [100, 890, 40, 46], [147, 862, 58, 74, 34, 47], [217, 877, 36, 59, 25, 31], [275, 884, 36, 52, 25, 24], [368, 893, 36, 43]]), { 3: [0, 0, 58, 70], 4: [0, 0, 36, 12] }); // "Up + A"
const HOOK = swung(row(1037, [[19, 996, 33, 41], [76, 992, 38, 45], [132, 968, 47, 69, 35, 42], [189, 984, 38, 53, 35, 26], [245, 992, 38, 45, 35, 18], [410, 989, 34, 48]]), { 2: [0, 0, 47, 69], 3: [0, 0, 38, 14] }); // "(Up Tilt)"
const AIR_CLAP = row(null, [[19, 1075, 34, 50], [58, 1078, 32, 48], [100, 1066, 28, 59, 21, 21], [140, 1066, 28, 59, 20, 22], [179, 1075, 34, 49]]); // its "(Aerial)"
const LUNGE = row(1201, [[20, 1160, 35, 41], [184, 1168, 44, 33], [238, 1168, 52, 33], [292, 1168, 52, 33], [454, 1165, 36, 36, 28, 15]]); // "Down + A"
const SWEEP = row(1275, [[22, 1239, 30, 36], [66, 1239, 43, 38], [110, 1239, 44, 36], [154, 1239, 40, 38]]); // "(Down Tilt)"
const STOMPS = row(null, [[24, 1312, 32, 48], [59, 1316, 37, 35], [96, 1316, 37, 44], [134, 1316, 37, 47], [211, 1316, 37, 35], [249, 1316, 37, 43], [287, 1316, 37, 46], [366, 1312, 32, 48]]); // its "(Aerial)"
const SLAM = row(1458, [[203, 1414, 32, 43], [244, 1417, 39, 40], [291, 1406, 36, 51, 24, 25], [336, 1405, 36, 52, 24, 26], [382, 1407, 38, 50, 28, 40], [429, 1420, 36, 37, 28, 24], [475, 1416, 31, 41], [517, 1413, 38, 44]]); // "(B)"
const FISTS = fists(row(1458, [[33, 1415, 32, 43], [73, 1420, 39, 38, 27, 15], [121, 1413, 35, 45]]), [[[29, 21], [10, 24]], [[33, 20], [6, 22]], [[32, 24], [8, 23]]]); // beside it, as its "Example" has them
const PUNCH = row(1520, [[29, 1476, 41, 44], [83, 1484, 36, 36], [133, 1484, 36, 36], [184, 1484, 46, 36], [234, 1484, 44, 36], [285, 1480, 44, 40], [392, 1477, 32, 43], [444, 1472, 31, 48]]); // "(B + Left/Right)"
const RISE = row(null, [[35, 1548, 41, 45], [83, 1546, 32, 48]]); // "(B + Up)"
const CURL = row(null, [[31, 1622, 41, 45], [93, 1627, 39, 40], [153, 1616, 36, 51, 24, 25], [210, 1615, 36, 52, 24, 26], [263, 1615, 32, 52, 20, 38], [816, 1623, 29, 44, 18, 31], [884, 1623, 29, 44, 18, 31], [951, 1622, 41, 45]]); // "(B + Down)"
const HURT = row(1759, [[28, 1709, 35, 50, 21, 15], [68, 1721, 36, 36, 28, 14], [112, 1709, 37, 49, 22, 12]]); // "Damage"
const DOWNED = row(1759, [[158, 1744, 57, 16, 8, 11], [220, 1726, 42, 33, 11, 16], [286, 1723, 30, 36]]); // beside it
const ROLL = row(null, [[21, 1796, 30, 36], [75, 1798, 36, 35, 27, 16], [133, 1800, 36, 30, 26, 20], [190, 1797, 37, 35, 22, 28], [251, 1796, 30, 36, 14, 28], [307, 1795, 36, 35, 11, 25], [365, 1798, 36, 30, 10, 12], [425, 1796, 35, 36, 11, 11]]); // "(Rolling)"
const GUARD = row(null, [[504, 1791, 33, 50, 12, 24]]); // "(Guarding)"
const HOP = row(null, [[576, 1791, 38, 50], [578, 1857, 34, 49, 20, 19]]); // beside it
const ARM_HIGH = row(null, [[668, 1788, 29, 57, 19, 21]]);
const BROKEN = row(null, [[19, 1882, 35, 43, 28, 17]]); // "broken"
const TUMBLE = row(null, [[25, 1941, 33, 43, 12, 32], [80, 1938, 33, 43, 12, 32], [136, 1943, 36, 30, 10, 12], [192, 1942, 35, 36, 11, 11], [241, 1951, 42, 33, 13, 16], [298, 1948, 30, 36], [358, 1940, 30, 44]]); // "Ukemi"
const REACH = row(2068, [[24, 2027, 33, 41], [81, 2023, 38, 45], [139, 2025, 46, 42], [199, 2023, 38, 44]]); // "Grab"
const JAB = row(2127, [[22, 2083, 38, 44], [81, 2081, 43, 46], [141, 2081, 43, 46]]); // under it
const STRETCH = row(null, [[584, 2248, 36, 36, 20, 14], [519, 2252, 48, 26, 28, 10], [181, 2259, 79, 14, 48, 5], [276, 2265, 126, 3, 78, 1]]).map((frame, i) => ({ ...frame, isBlur: i > 1 })); // "Intro"
const UPRIGHT = row(null, [[133, 2243, 26, 47, 15, 16], [82, 2232, 18, 70, 10, 24], [35, 2218, 7, 101, 4, 36]]).map((frame, i) => ({ ...frame, isBlur: i > 0 }));
const TAUNT = row(2404, [[30, 2361, 32, 43], [74, 2367, 36, 37, 28, 24], [120, 2363, 31, 41], [161, 2355, 37, 49, 21, 13], [210, 2360, 38, 44]]); // "Taunt"
const FOLDED = left(row(2494, [[37, 2446, 34, 48], [84, 2444, 31, 50, 6, 15]])); // "Win"
const BOWED = left(row(2494, [[208, 2445, 31, 50, 11, 17]])); // "Lose"
const AIMS = row(null, [[1785, 926, 41, 45], [1830, 926, 41, 45], [1874, 927, 41, 44], [1920, 926, 41, 45], [1965, 925, 41, 46], [2010, 926, 41, 45], [2054, 927, 41, 44], [2100, 926, 41, 45]]); // on the right, from the top
const BACKHAND = row(1186, [[1412, 1135, 31, 51], [1526, 1138, 38, 48], [1654, 1145, 31, 41], [1719, 1144, 41, 42], [2016, 1144, 46, 42], [2136, 1142, 38, 44]]);
const JUMP_KICK = row(null, [[1839, 1331, 30, 44], [1881, 1331, 42, 45], [1924, 1331, 41, 45], [1967, 1331, 41, 45], [2010, 1331, 42, 45], [2142, 1330, 32, 48]]);
const FLIP = swung(row(null, [[1599, 1550, 30, 44], [1647, 1546, 42, 53, 20, 16], [1706, 1537, 41, 58, 17, 25], [1764, 1538, 58, 50, 21, 34], [1835, 1547, 58, 41, 19, 26], [2056, 1540, 42, 53, 22, 41], [2122, 1551, 49, 34, 40, 20]]), { 2: [24, 0, 41, 26], 3: [0, 0, 58, 26] });
const DIVE = row(null, [[2007, 1675, 33, 43], [2137, 1675, 33, 43]]); // on both sides of its slanting blur
const HAUGHTY = row(1906, [[1917, 1865, 33, 41], [1974, 1861, 38, 45], [2028, 1858, 34, 48], [2092, 1856, 31, 50, 25, 15], [2140, 1858, 34, 48]]);

// Each pose sheet the engine gets (buildPose in smash-poses.js); `pmd`: the PMD sprite's anim its rows not drawn on the sheet show, its
// blow on the pose's; without it they show the pose from the side. The basic attacks' hits are in patch 95.
const POSES = {
  // basic attacks and quick moves
  QuickJab: { side: pick(JAB, [0, 1, 2, 0]), ticks: [3, 4, 5, 3], hit: 1, pmd: 'Attack' },
  BackhandRake: { side: pick(BACKHAND, [0, 1, 1, 2]), ticks: [4, 3, 5, 4], hit: 1, pmd: 'Strike' },
  LowPalm: { side: [COMBO[5], COMBO[6], COMBO[6], COMBO[7]], ticks: [4, 3, 5, 4], hit: 1, pmd: 'Attack' },
  OverClaw: { side: TILT, ticks: [2, 3, 3, 2, 4, 5, 4], hit: 4, pmd: 'Strike' },
  RisingClaw: { side: pick(COMBO, [13, 14, 15, 16, 17, 18, 19]), ticks: [3, 3, 3, 3, 4, 4, 4], hit: 3, pmd: 'Swing' },
  FlyingKick: { side: off(5, AIR_KICK), ticks: [3, 3, 3, 7, 3, 3], hit: 2, pmd: 'Hop' },
  HeelSpin: { side: off(6, HEEL), ticks: [3, 3, 6, 3, 3, 3], hit: 2, pmd: 'Rotate' },
  LongPunch: { side: SMASH, ticks: [4, 4, 5, 4, 6, 4], hit: 3, pmd: 'Attack' },
  CrossRise: { side: ARMS_UP, ticks: [3, 4, 5, 3, 4, 7, 4], hit: 3, pmd: 'Charge' },
  HookOver: { side: HOOK, ticks: [3, 4, 3, 3, 7, 4], hit: 2, pmd: 'Swing' },
  AirClap: { side: off(8, AIR_CLAP), ticks: [3, 4, 3, 6, 4], hit: 2, pmd: 'Hop' },
  LowLunge: { side: LUNGE, ticks: [5, 3, 4, 6, 4], hit: 2, pmd: 'Attack' },
  SweepKick: { side: SWEEP, ticks: [4, 3, 5, 3], hit: 1, pmd: 'Swing' },
  AirStomps: { side: off(9, STOMPS), ticks: [3, 3, 3, 4, 3, 3, 4, 4], hit: 3, pmd: 'Hop' },
  JumpKick: { side: off(6, JUMP_KICK), ticks: [3, 3, 3, 3, 6, 4], hit: 2, pmd: 'Attack' },
  MoonKick: { side: off(9, FLIP), ticks: [3, 3, 3, 3, 6, 3, 3], hit: 3, pmd: 'Rotate' },
  TumbleRoll: { side: ROLL, ticks: [2, 2, 2, 2, 2, 2, 2, 2] },
  FastRun: { side: off(2, RUN), ticks: [2, 2, 2, 2, 2, 2], pmd: 'Walk' },
  // its own looks of moves
  FistsLit: { side: FISTS, ticks: [6, 6, 6], pmd: 'Charge' },
  FloorSlam: { side: [SLAM[0], SLAM[1], ...off(10, pick(SLAM, [2, 3])), ...pick(SLAM, [4, 5, 5, 6, 7])], ticks: [4, 4, 4, 6, 3, 8, 8, 5, 5], hit: 4, pmd: 'Hop' },
  FistAim: { side: AIMS, ticks: [3, 3, 3, 3, 3, 3, 3, 3], pmd: 'Attack' },
  FullPunch: { side: PUNCH, ticks: [4, 5, 5, 3, 6, 5, 4, 4], hit: 3, pmd: 'Attack' },
  TailUp: { side: [RISE[0], ...off(9, [RISE[1], HOP[0], HOP[1]])], ticks: [6, 6, 6, 6], hit: 1, pmd: 'Hop' },
  CurlUp: { side: pick(CURL, [0, 1, 2, 3, 4, 5, 6, 7]), ticks: [4, 4, 4, 6, 3, 8, 8, 5], hit: 4, pmd: 'Charge' },
  DiveDown: { side: off(8, DIVE), ticks: [4, 4], pmd: 'Hop' },
  LineDash: { side: off(7, [BLUR[0], BLUR[0]]), ticks: [2, 2] },
  FlashOut: { side: STRETCH, ticks: [2, 2, 2, 2] },
  FlashUp: { side: UPRIGHT, ticks: [2, 2, 2] },
  ReachOut: { side: REACH, ticks: [4, 5, 7, 5], hit: 2, pmd: 'Attack' },
  GuardArm: { side: [REACH[0], GUARD[0], GUARD[0]], ticks: [4, 8, 8], hit: 1, pmd: 'Charge' },
  ArmHigh: { side: [REACH[1], ...ARM_HIGH, ...ARM_HIGH], ticks: [5, 8, 8], hit: 1, pmd: 'Charge' },
  Prowl: { side: pick(TAUNT, [0, 1, 1]), ticks: [4, 8, 8], hit: 1, pmd: 'Idle' },
  WideRoar: { side: pick(TAUNT, [2, 3, 3]), ticks: [4, 8, 8], hit: 1, pmd: 'Charge' },
  Unfazed: { side: HAUGHTY, ticks: [5, 7, 8, 14, 8], pmd: 'Idle' },
  BowsHead: { side: BOWED, ticks: [10] },
  Winces: { side: [...HURT, ...BROKEN], ticks: [5, 5, 5, 6], pmd: 'Hurt' },
  LiesFlat: { side: DOWNED, ticks: [12, 6, 6], pmd: 'Sleep' },
  SpringsUp: { side: TUMBLE, ticks: [3, 3, 3, 3, 3, 4, 4] },
  Win: { side: [STAND[0], TAUNT[1], TAUNT[3], ...FOLDED, FOLDED[1]], ticks: [10, 12, 26, 10, 40, 60] },
}; // prettier-ignore

const numbers = (colour) => colour.split(',').map(Number);
const img = smashSheet('zeraora_new_moveset_sprite_sheet_credits_desc_by_xxalexsmashxx_dkvzrzd.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0), AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // prettier-ignore

/** The pixels of a frame as 'r,g,b' of the sheet: those that hang together with its largest drawing, or all of them, where it leaves something in the air. */
function cutOut([x0, y0, w, h], isLoose) {
  const px = Array.from({ length: w * h }, (_, i) => at(x0 + (i % w), y0 + Math.floor(i / w))).map((colour) => (COLOURS[colour] ? colour : null)); // prettier-ignore
  if (isLoose) return px;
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

/** A frame PMD's size and in its colours, as a picture of its own with 1 px round it (drawSmall), its eye as PMD's; its eye's place there. */
function drawing({ box, isBlur, blur, mouth, fists: held, left: isLeft }) {
  const [, , w, h] = box, px = cutOut(box, Boolean(blur || isBlur)), get = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? px[y * w + x] : null);
  const smear = [...new Set(px)].filter(Boolean);
  const blurred = blur ? smearOf({ box: [blur[0], blur[1], blur[2] - blur[0], blur[3] - blur[1]], smear: smear.filter((colour) => COLOURS[colour] !== BLACK) }, (x, y) => get(x, y) || BACKGROUND, BACKGROUND) : new Set();
  // (the lines of an arc: what does not hang together with its body)
  if (blur) cutOut(box).forEach((own, i) => !own && px[i] && blurred.add(`${i % w},${Math.floor(i / w)}`));
  const isSmear = (x, y) => isBlur || blurred.has(`${x},${y}`);
  const isEdge = (x, y) => !isSmear(x, y) && COLOURS[get(x, y)] === BLACK && AROUND.some(([dx, dy]) => !get(x + dx, y + dy));
  const colourAt = (x, y) => (!get(x, y) || isEdge(x, y) ? null : isSmear(x, y) ? blurOf(COLOURS[get(x, y)]) : COLOURS[get(x, y)]);
  const small = drawSmall({ w, h, scale: SCALE, colourAt, isEdge, lineWeight: LINE_WEIGHT }), toSmall = (v) => Math.floor((v + 0.5) * SCALE) + 1;
  const eye = isBlur ? [] : [...px.keys()].map((i) => [i % w, Math.floor(i / w)]).filter(([x, y]) => EYE_WHITES.has(get(x, y)) && [1, 2].some((d) => IRIS.has(get(x + (isLeft ? -d : d), y)))); // prettier-ignore
  const put = (x, y, colour) => small.data.set([...numbers(colour), 255], (y * small.width + x) * 4);
  if (!mouth && !eye.length) throw new Error(`no eye at ${box}`);
  const seen = eye.length ? eye[0].map(toSmall) : null;
  if (seen && !mouth) put(...seen, WHITE), put(seen[0] + (isLeft ? -1 : 1), seen[1], BLACK);
  return { small, eye: seen, mouth: mouth?.map(toSmall), fists: held?.map((p) => p.map(toSmall)) };
}

/** The head's pixel, its mouth: where the frame has it, or before and under its eye. */
const head = (px, w, h, { eye, mouth, left: isLeft }) => [mouth || [eye[0] + (isLeft ? -3 : 3), eye[1] + 3]];

/** The poses of a row of the sheet, PMD's size. */
const BODY = new Set(Object.values(COLOURS));
const posesOf = (frames) =>
  frames.map((frame) => {
    const { small, eye, mouth, fists: held } = drawing(frame), place = ([x, y]) => ({ x, y });
    const pose = cutPose({ img: small, toColour: (colour) => colour, isBody: (colour) => frame.isBlur || BODY.has(colour), head }, [0, 0, small.width, small.height], { base: Math.round((frame.base - frame.box[1]) * SCALE) + 2, eye, mouth, left: frame.left }); // prettier-ignore
    if (held) pose.marks = { rh: place(held[0]), lh: place(held[1]) };
    return { ...pose, centroid: trunk(pose), body: frame.isBlur ? new Uint8Array(pose.body.length) : pose.body };
  });

/** `read`, which reads each of its PMD sheets once only: many poses share one. */
const once = (read, kept = new Map()) => (anim) => kept.get(anim) || kept.set(anim, read(anim)).get(anim);
const { species, table, pmdSheet, pmdMarkers } = pmdSprite('0807');
const look = { poses: posesOf, table, pmdSheet: once(pmdSheet), pmdMarkers: once(pmdMarkers) };
const built = Object.entries(POSES).map(([name, spec]) => {
  const pmd = spec.pmd && { anim: spec.pmd, frames: beside(species.anims[spec.pmd], spec.ticks.length, spec.hit) };
  return buildPose(name, { ...spec, pmd }, look);
});
writeLooks([{ dex: '0807s', built, species }, { dex: '0807s', shiny: true, built, colours: SHINY, species }]); // prettier-ignore
console.log(built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
