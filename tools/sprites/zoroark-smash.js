// Builds the poses Zoroark has for its basic attacks and its own looks of moves (engine patch 93-zoroark-moves) from XxAlexsmashxX's
// Smash-style sheet "Zoroark" (deviantart.com/xxalexsmashxx; kept in docs/smash). It keeps its PMD sheets for everything else; the
// engine adds these poses to them as it loads them (engine patch 25-sheet-art). What it turns into is a pose of its own too: Raikou, Entei
// and Suicune, as in the film, and the doll. Hisuian Zoroark has another body, and no sheet. How to do the same for another Pokémon:
// docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/0571s/<Pose>.png and its markers in public/baked2/0571s.json; the same in public/baked2/shiny
//   the poses' tables: public/assets/sprites/anims.json
//
// How the poses are laid out and baked: smash-poses.js. The sheet draws Zoroark nearly twice as large as PMD: every pose of it is cut down
// by one SCALE, so that it neither swells nor shrinks as it goes from one to the other (tests/sprites/smash-poses.test.js), and takes PMD's
// colours. The violet arcs of its claws and the blur of its limbs stay in the poses, without an outline; the other effects are cut out by
// zoroark-smash-fx.js. The head marker is at its mouth, the hand markers at its front-most hand.
//
// Run from the repository root: node tools/sprites/zoroark-smash.js   (it writes all of the above again each time)
const { bakedSprite, beside, buildPose, cutPose, drawSmall, smashSheet, smearOf, trunk, writeLooks } = require('./smash-poses');

const SCALE = 0.6, DOLL_SCALE = 0.75; // prettier-ignore
const BEAST_SCALE = 1; // (the sheet draws the beasts as small as other games do: this is their size beside its own, heights.js)
/** How much a pixel of a line within the body counts as the frame is made smaller. */
const LINE_WEIGHT = 0.5;
const TABLE = 'public/assets/sprites/anims.json';

// The sheet's colours to PMD Zoroark's.
const BLACK = '0,0,0', WHITE = '255,255,255', GREY = '123,116,127', DARK = '88,86,91', BLUE = '59,70,117', NIGHT = '40,44,67', RED = '185,37,51', WINE = '134,35,58', CYAN = '79,214,243', TEAL = '41,137,140'; // prettier-ignore
const COLOURS = {
  '0,0,0': BLACK, '8,8,8': BLACK, '10,10,10': BLACK, '16,16,16': BLACK, '32,32,32': BLACK, '22,24,31': BLACK, '62,6,5': BLACK,
  '186,36,26': RED, '138,22,22': WINE, '100,26,26': WINE, '132,26,26': WINE,
  '110,102,102': GREY, '112,112,96': GREY, '75,75,75': DARK, '68,68,68': DARK, '48,48,48': DARK,
  '46,52,68': BLUE, '38,43,55': NIGHT, '30,34,43': NIGHT,
  '37,219,207': CYAN, '21,183,180': CYAN, '18,155,153': TEAL, '250,250,250': WHITE, '228,224,228': WHITE,
}; // prettier-ignore
const EYE = '37,219,207';
/** What its claws leave in the air, and Zorua in its mane: colours of their own. */
const same = (...colours) => Object.fromEntries(colours.map((colour) => [colour, colour]));
const ARC = same('133,0,242', '185,100,255', '72,0,132');
const ZORUA = same('119,119,149', '90,90,115', '65,65,82', '227,21,88', '32,32,49', '54,54,82', '172,16,65', '24,180,180', '255,255,255');
/** It as light, as it turns into something else: white on the sheet, magenta in the film. */
const SHAPE = { '255,255,255': '255,236,252', '248,248,248': '255,236,252', '254,254,254': '255,236,252', '244,245,239': '255,236,252', '193,193,255': '255,170,240', '28,100,142': '196,40,168' }; // prettier-ignore
/** What its limbs leave in the air, one shade off their own colours, so that it is not taken for its body. */
const shade = (colour) => colour.split(',').map((v, i) => (i ? v : Number(v) + 1)).join(); // prettier-ignore
const blurOf = (colour) => (colour === BLACK ? '26,24,34' : colour === WHITE ? '255,254,255' : shade(colour));
/** What PMD's colours are in its shiny sheets. */
const SHINY = new Map([[NIGHT, [71, 47, 55]], [BLUE, [111, 79, 87]], [WINE, [111, 71, 175]], [RED, [151, 119, 191]], [DARK, [79, 79, 79]], [GREY, [103, 95, 119]], [CYAN, [255, 231, 55]], [TEAL, [191, 167, 7]]]); // prettier-ignore
for (const [colour, to] of [...SHINY]) SHINY.set(blurOf(colour), to);

// The poses, [x, y, w, h] on the sheet, under the sheet's own headings; then, in the frame's own pixels, where its mouth is, for those
// whose eyes are not seen. `base`: the y of the ground under a row, or null: each frame's own lowest pixel.
const row = (base, boxes, more) => boxes.map(([x, y, w, h, ...mouth]) => ({ base: base ?? y + h, box: [x, y, w, h], ...(mouth.length && { mouth }), ...more }));
const pick = (frames, order) => order.map((i) => frames[i]);
const off = (up, frames) => frames.map((frame) => ({ ...frame, base: frame.box[1] + frame.box[3] + up }));
/** Some of the frames with an arc of its claws; and some with a blur of its limbs, each with where that is: [from x, y, to x, y] in the frame. */
const arced = (frames, which) => frames.map((frame, i) => (which.includes(i) ? { ...frame, hasArc: true } : frame));
const swung = (frames, blurs) => frames.map((frame, i) => (blurs[i] ? { ...frame, blur: blurs[i] } : frame));
const RUN = row(null, [[21, 138, 63, 44], [89, 137, 63, 45], [158, 139, 65, 43], [227, 138, 61, 44], [293, 136, 62, 46], [361, 134, 62, 48], [431, 134, 62, 48], [499, 135, 62, 47], [565, 139, 61, 43]]); // "Run"
const JUMP = row(274, [[20, 220, 48, 54], [79, 209, 36, 64], [123, 208, 40, 61], [169, 210, 44, 55], [217, 211, 45, 52], [268, 220, 44, 54]]); // "Jump"
const CLAWS = swung(arced(row(362, [[24, 305, 44, 57], [73, 309, 56, 53], [134, 311, 51, 51], [192, 311, 40, 51], [241, 308, 44, 54], [295, 306, 44, 57], [343, 312, 54, 50, 40, 14], [400, 319, 56, 43, 51, 14], [459, 320, 50, 42, 46, 13], [515, 308, 37, 55]]), [2]), { 6: [34, 14, 54, 34], 7: [36, 13, 56, 28] }); // "Attacks"
const KICK = swung(row(361, [[561, 306, 39, 55, 30, 14], [607, 308, 39, 53], [651, 304, 61, 58], [717, 304, 56, 51], [777, 304, 53, 55], [836, 305, 45, 55], [886, 307, 48, 54]]), { 1: [14, 34, 39, 53], 2: [27, 18, 61, 58], 3: [32, 18, 56, 51], 4: [43, 14, 53, 40] }); // beside them; "(Tilt)" has the same drawings
const PULSE = row(null, [[22, 399, 37, 55], [64, 397, 44, 57], [120, 382, 62, 69], [188, 399, 37, 55]]); // their "(Aerial)"
const SMASH = row(541, [[24, 482, 37, 59], [65, 485, 46, 56], [117, 498, 36, 43, 24, 20], [157, 482, 41, 58, 30, 13], [202, 487, 51, 54, 36, 15]]); // "Left/Right Smash"
const GLOW = row(null, [[259, 487, 51, 54, 36, 15], [314, 486, 51, 54, 36, 15]], { isShape: true }); // the same as light
const LOW_KICK = row(632, [[459, 587, 52, 44], [517, 593, 80, 39, 42, 17], [603, 587, 52, 44]]); // beside "(Tilt)"
const AIR_RAKE = arced(row(null, [[24, 660, 44, 57], [72, 656, 70, 55], [148, 656, 54, 55], [210, 662, 44, 51], [263, 661, 45, 55]]), [1]); // "(Aerial)"
const ZORUAS = row(970, [[25, 911, 37, 59], [66, 904, 46, 66], [116, 900, 46, 70], [166, 896, 46, 74], [216, 900, 46, 70], [267, 905, 46, 65], [321, 911, 37, 59]], { hasZorua: true }); // "(Up Tilt)"
const OVER = arced(row(null, [[24, 1005, 39, 64], [71, 1011, 36, 54, 26, 15], [117, 990, 58, 79, 28, 31], [187, 989, 66, 81, 32, 32], [266, 1004, 64, 61], [337, 1010, 45, 55]]), [2, 3, 4]); // its "(Aerial)"
const LOW = row(1234, [[23, 1187, 48, 47], [75, 1197, 49, 36], [129, 1203, 54, 30], [189, 1204, 63, 30], [258, 1200, 53, 33], [318, 1187, 48, 47]]); // "(Down Tilt)"
const DIVE = arced(row(null, [[25, 1277, 44, 58], [76, 1272, 47, 66, 37, 38], [130, 1267, 51, 84, 29, 62], [190, 1264, 51, 88, 29, 65], [298, 1283, 45, 55]]), [2]); // its "(Aerial)"
const NIGHT_CALL = row(1440, [[24, 1381, 37, 59], [65, 1384, 46, 56], [117, 1397, 36, 43, 24, 20], [157, 1381, 41, 58, 30, 13], [200, 1377, 56, 61], [264, 1377, 68, 60], [340, 1382, 44, 57], [385, 1384, 37, 55]]); // "(B)"
const SLASH = swung(row(1513, [[23, 1458, 44, 57], [71, 1463, 54, 50, 40, 14], [128, 1470, 56, 43, 51, 14], [187, 1470, 50, 42, 46, 13], [243, 1459, 37, 55], [294, 1458, 40, 55], [341, 1462, 51, 50], [401, 1454, 49, 59], [459, 1454, 49, 59], [512, 1458, 37, 55]]), { 1: [34, 14, 54, 34], 2: [36, 13, 56, 28], 6: [42, 14, 51, 30], 7: [0, 16, 16, 34] }); // "(B + Left/Right)"
const RISE = arced(row(1599, [[22, 1544, 42, 54], [71, 1534, 46, 63], [124, 1534, 46, 63], [175, 1529, 37, 66], [221, 1534, 40, 61], [266, 1536, 44, 55], [314, 1537, 45, 52]]), [1]); // "(B + Up)"
const HURT = row(1740, [[25, 1686, 44, 54, 32, 19], [75, 1686, 45, 52, 29, 16], [126, 1687, 48, 52, 43, 22], [181, 1686, 49, 54, 36, 14]]); // "Damage"
const DOWNED = row(1740, [[240, 1716, 59, 24, 12, 16], [307, 1696, 52, 44], [367, 1693, 48, 47]]); // beside it
const LOOM = row(null, [[440, 1679, 53, 62, 27, 19]]); // beside it, at the viewer
const ROLL = row(null, [[23, 1762, 36, 43, 24, 20], [67, 1761, 40, 45, 30, 20], [118, 1769, 43, 36, 24, 20], [167, 1766, 45, 40, 24, 19], [24, 1818, 36, 43, 18, 26], [68, 1817, 40, 45, 20, 28], [119, 1818, 43, 36, 17, 16], [169, 1817, 45, 40, 17, 17]]); // "(Rolling)"
const GUARD = row(null, [[295, 1775, 43, 58], [364, 1775, 41, 58, 30, 13], [438, 1778, 37, 55]]); // "Shield", and the steps before and after it
const ARM_UP = row(null, [[300, 1845, 39, 68]]); // under them
const BACK = row(null, [[705, 2128, 40, 57], [752, 2130, 37, 55]]); // "Taunt", itself again
const WIN = row(2287, [[25, 2231, 46, 56], [77, 2244, 36, 43, 24, 20], [117, 2228, 41, 58, 30, 13], [160, 2224, 56, 61], [222, 2231, 51, 54], [520, 2224, 47, 58]], { hasZorua: true }); // "Win"
const FOLDED = row(null, [[630, 2214, 41, 62], [630, 2214, 41, 62]]); // "Lose"
const BLUR = row(null, [[223, 2349, 71, 31, 62, 15]], { isBlur: true }); // "Final Smash"
const FRONT = row(null, [[94, 2484, 39, 51]]); // between its blurs, at the viewer
const SQUAT = row(null, [[1529, 1041, 34, 44], [1601, 1040, 43, 44, 28, 16]]); // on the right, from the top
const POISE = row(null, [[1648, 1023, 36, 61], [1725, 1022, 32, 62], [1763, 1022, 41, 62], [1805, 1027, 37, 58]]);
const STEPS = row(null, [[1390, 1101, 48, 54], [1448, 1098, 43, 58], [1493, 1095, 40, 61], [1548, 1099, 40, 57], [1593, 1101, 51, 54]]).map((frame, i) => ({ ...frame, left: i === 1 || i === 2 }));
const CRAWL = row(null, [[1654, 1119, 49, 36], [1713, 1125, 63, 30], [1789, 1121, 58, 35]]);
const LIGHT_LEAP = row(1436, [[1668, 1372, 36, 64, 27, 18], [1712, 1371, 40, 61, 27, 18], [1758, 1373, 44, 55, 34, 20], [1806, 1374, 45, 52, 31, 17]], { isShape: true });
const TOSS = row(null, [[1749, 1464, 52, 51]]);
// What it turns into: light, pale, and then the thing itself.
const beast = (boxes, more) => row(null, boxes, { scale: BEAST_SCALE, isOther: true, ...more }).map((frame, i) => ({ ...frame, isShape: i === 0 }));
const RAIKOU = beast([[375, 494, 54, 45, 46, 22], [436, 494, 54, 45, 46, 22], [497, 494, 54, 45, 46, 22], [556, 494, 55, 46, 46, 24], [617, 491, 56, 47, 48, 26], [681, 495, 53, 43, 45, 18]]); // "Left/Right Smash"
const ENTEI = beast([[373, 826, 49, 46, 41, 20], [430, 826, 49, 46, 41, 20], [491, 826, 49, 46, 41, 20], [545, 827, 50, 45, 40, 21], [603, 826, 49, 45, 39, 21], [658, 822, 50, 49, 43, 15], [717, 824, 52, 47, 43, 14], [776, 823, 53, 48, 42, 14], [836, 822, 54, 48, 43, 14]]); // "Up + A"
const SUICUNE = beast([[378, 1104, 52, 50, 46, 28], [447, 1104, 52, 50, 46, 28], [508, 1104, 52, 50, 47, 30], [566, 1106, 48, 48, 44, 29], [622, 1108, 56, 46, 46, 29], [686, 1106, 54, 48, 46, 29], [748, 1103, 44, 48, 40, 31], [798, 1084, 40, 66, 30, 28], [845, 1084, 40, 66, 30, 28], [892, 1105, 48, 45, 41, 20], [948, 1110, 50, 44, 45, 27]]); // "Down + A"
const DOLL = beast([[377, 2156, 30, 29, 20, 14], [416, 2156, 30, 29, 20, 14], [455, 2156, 30, 29, 20, 14], [494, 2156, 30, 29, 20, 14]], { scale: DOLL_SCALE }); // "Taunt"

// Each pose sheet the engine gets (buildPose in smash-poses.js); `pmd`: the PMD sprite's anim its rows not drawn on the sheet show, its
// blow on the pose's; without it they show the pose from the side. The basic attacks' hits are in patch 93.
const POSES = {
  // basic attacks and quick moves
  PalmJab: { side: pick(CLAWS, [0, 1, 4]), ticks: [4, 6, 5], hit: 1, pmd: 'Attack' },
  LowRake: { side: pick(CLAWS, [4, 2, 3, 4]), ticks: [4, 3, 5, 4], hit: 1, pmd: 'Swing' },
  LungeRake: { side: pick(CLAWS, [5, 6, 7, 8, 9]), ticks: [4, 3, 3, 6, 4], hit: 2, pmd: 'Attack' },
  RoundKick: { side: KICK, ticks: [3, 3, 4, 4, 3, 3, 3], hit: 2, pmd: 'Rotate' },
  SlideKick: { side: LOW_KICK, ticks: [4, 7, 5], hit: 1, pmd: 'Swing' },
  AirRake: { side: off(6, AIR_RAKE), ticks: [4, 3, 5, 4, 3], hit: 1, pmd: 'Attack' },
  ZoruaPeek: { side: ZORUAS, ticks: [3, 3, 3, 7, 3, 3, 3], hit: 3, pmd: 'Charge' },
  OverArcs: { side: off(7, OVER), ticks: [3, 3, 3, 4, 4, 3], hit: 2, pmd: 'Hop' },
  LowSwipe: { side: LOW, ticks: [3, 3, 3, 6, 4, 3], hit: 3, pmd: 'Attack' },
  DiveRake: { side: off(4, DIVE), ticks: [3, 3, 3, 6, 4], hit: 2, pmd: 'Hop' },
  RiseRake: { side: RISE, ticks: [4, 3, 4, 5, 3, 3, 3], hit: 1, pmd: 'Swing' },
  OrbToss: { side: [TOSS[0], CLAWS[1], CLAWS[0]], ticks: [7, 6, 5], hit: 1, pmd: 'Shoot' },
  BodyRoll: { side: ROLL, ticks: [2, 2, 2, 2, 2, 2, 2, 2], pmd: 'Rotate' },
  SwiftRun: { side: off(2, RUN), ticks: [2, 2, 2, 2, 2, 2, 2, 2, 2], pmd: 'Walk' },
  // its own looks of moves
  NightCall: { side: NIGHT_CALL, ticks: [5, 6, 10, 5, 10, 8, 5, 4], hit: 4, pmd: 'Charge' },
  PulseLeap: { side: [PULSE[0], PULSE[1], ...off(8, [PULSE[2]]), PULSE[3]], ticks: [4, 5, 12, 5], hit: 2, pmd: 'Charge' },
  LeapSlash: { side: [...pick(SLASH, [5, 6]), ...off(8, pick(SLASH, [7, 8])), SLASH[9]], ticks: [4, 3, 3, 6, 4], hit: 2, pmd: 'Attack' },
  SlowRise: { side: [JUMP[0], ...off(8, pick(JUMP, [1, 2, 3, 4])), JUMP[5]], ticks: [4, 4, 4, 4, 4, 5], hit: 1, pmd: 'Hop' },
  LightLeap: { side: off(8, LIGHT_LEAP), ticks: [3, 3, 3, 3], pmd: 'Hop' },
  BlurDash: { side: off(8, [BLUR[0], BLUR[0]]), ticks: [2, 2] },
  BlinkFront: { viewer: off(5, [FRONT[0], FRONT[0]]), ticks: [3, 3] },
  Stalk: { side: CRAWL, ticks: [5, 5, 5], pmd: 'Walk' },
  GuardArms: { side: GUARD, ticks: [4, 10, 4], hit: 1, pmd: 'Charge' },
  ArmHigh: { side: [TOSS[0], ARM_UP[0], ARM_UP[0]], ticks: [6, 8, 8], hit: 1, pmd: 'Charge' },
  Haughty: { side: pick(POISE, [0, 1, 1, 3, 2, 2]), ticks: [6, 8, 8, 10, 8, 8], pmd: 'Idle' },
  Luring: { side: pick(SQUAT, [0, 1, 0, 1]), ticks: [6, 7, 6, 7], pmd: 'Idle' },
  ArmsFolded: { side: FOLDED, ticks: [8, 8], pmd: 'Idle' },
  SlySteps: { side: STEPS, ticks: [4, 4, 4, 4, 4], pmd: 'Rotate' },
  LoomOver: { viewer: [LOOM[0], LOOM[0]], ticks: [8, 8] },
  Staggered: { side: off(3, HURT), ticks: [5, 5, 5, 6], pmd: 'Hurt' },
  LyingDown: { side: DOWNED, ticks: [12, 8, 8], pmd: 'Sleep' },
  Win: { side: pick(WIN, [0, 1, 2, 3, 4, 5, 5]), ticks: [8, 12, 5, 30, 10, 40, 60] },
  // what it turns into
  ShapeShift: { side: [...pick(SMASH, [0, 1, 2, 3, 4]), ...GLOW], ticks: [4, 4, 6, 4, 4, 5, 4], hit: 6, pmd: 'Charge' },
  ShapeBack: { side: [GLOW[1], GLOW[0], ...BACK], ticks: [4, 4, 5, 4] },
  RaikouForm: { side: RAIKOU, ticks: [4, 4, 5, 5, 5, 8], hit: 5 },
  EnteiForm: { side: ENTEI, ticks: [4, 4, 5, 5, 5, 6, 6, 6, 6], hit: 5 },
  SuicuneForm: { side: SUICUNE, ticks: [4, 4, 5, 5, 5, 5, 5, 8, 8, 5, 5], hit: 7 },
  DollForm: { side: DOLL, ticks: [4, 4, 4, 8] },
}; // prettier-ignore

const numbers = (colour) => colour.split(',').map(Number);
const img = smashSheet('zoroark_sprite_sheet_credits_desc_by_xxalexsmashxx_dgsr3i4.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0), AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // prettier-ignore

/** What a colour of the sheet is drawn in, in a frame: nothing where it is not Zoroark's, nor what it is then. */
function paletteOf({ isShape, isOther, hasArc, hasZorua }) {
  if (isOther) return (colour) => (colour === BACKGROUND ? null : (isShape && SHAPE[colour]) || (SHINY.has(colour) ? shade(colour) : colour));
  const known = { ...(hasZorua && ZORUA), ...COLOURS, ...(hasArc && ARC), ...(isShape && SHAPE) };
  return (colour) => known[colour];
}

/** The pixels of a frame as 'r,g,b' of the sheet: those that hang together with its largest drawing, or all of them, where it leaves something in the air. */
function cutOut([x0, y0, w, h], known, isLoose) {
  const px = Array.from({ length: w * h }, (_, i) => at(x0 + (i % w), y0 + Math.floor(i / w))).map((colour) => (known(colour) ? colour : null)); // prettier-ignore
  if (isLoose) return px;
  const left = new Set(px.keys().filter((i) => px[i]));
  let largest = [];
  for (const start of left) {
    const part = [start];
    left.delete(start);
    for (const i of part)
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((i % w) + dx >= 0 && (i % w) + dx < w && left.delete(i + dy * w + dx)) part.push(i + dy * w + dx); // prettier-ignore
    if (part.length > largest.length) largest = part;
  }
  const own = new Set(largest);
  return px.map((colour, i) => (own.has(i) ? colour : null));
}

/** A frame PMD's size and in its colours, as a picture of its own with 1 px round it (drawSmall), its eyes as PMD's; its eyes' places there. */
function drawing(frame) {
  const { box, scale = SCALE, isShape, isBlur, isOther, left, blur } = frame, [x0, y0, w, h] = box, known = paletteOf(frame), px = cutOut(box, known, Boolean(blur || isBlur || frame.hasArc));
  const get = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? px[y * w + x] : null);
  // a blur has no black line round it: it is what the background reaches through colours other than that
  const smear = [...new Set(px)].filter((colour) => colour && known(colour) !== BLACK);
  const blurred = blur ? smearOf({ box: [blur[0], blur[1], blur[2] - blur[0], blur[3] - blur[1]], smear }, (x, y) => get(x, y) || BACKGROUND, BACKGROUND) : new Set();
  const isSmear = (x, y) => isBlur || blurred.has(`${x},${y}`), isLight = isShape || isBlur;
  const isEdge = (x, y) => !isLight && known(get(x, y)) === BLACK && AROUND.some(([dx, dy]) => !get(x + dx, y + dy));
  const colourAt = (x, y) => (!get(x, y) || isEdge(x, y) ? null : isSmear(x, y) ? blurOf(known(get(x, y))) : known(get(x, y)));
  const small = drawSmall({ w, h, scale, colourAt, isEdge, lineWeight: LINE_WEIGHT }), toSmall = (v) => Math.floor((v + 0.5) * scale) + 1;
  const eyes = isOther ? [] : [...px.keys()].filter((i) => px[i] === EYE).map((i) => ({ x: i % w, y: Math.floor(i / w) })).filter((eye, n, all) => !all.slice(0, n).some(({ x, y }) => Math.abs(x - eye.x) < 4 && Math.abs(y - eye.y) < 4)); // prettier-ignore
  const drawn = eyes.map(({ x, y }) => ({ x: toSmall(x), y: toSmall(y) })), put = (x, y, colour) => small.data.set([...numbers(colour), 255], (y * small.width + x) * 4);
  for (const { x, y } of drawn) put(x, y, isLight ? blurOf(CYAN) : CYAN), drawn.length < 2 && put(x + (left ? 1 : -1), y - 1, isLight ? blurOf(WHITE) : WHITE);
  return { small, eyes: drawn, mouth: frame.mouth?.map(toSmall) };
}

/** The head's pixels, whose middle is its mouth: where the frame has it, or before and under its eyes. */
const head = (px, w, h, { eyes, mouth, left }) => (mouth ? [mouth] : eyes.map(({ x, y }) => [x + (eyes.length > 1 ? 0 : left ? -3 : 3), y + 3]));

/** The poses of a row of the sheet, PMD's size. */
const BODY = new Set([...Object.values(COLOURS), ...Object.values(ZORUA)]), EFFECTS = new Set(Object.values(ARC));
const posesOf = (frames) =>
  frames.map((frame) => {
    const { small, eyes, mouth } = drawing(frame), { scale = SCALE, isOther, left } = frame, isLight = frame.isShape || frame.isBlur, all = isLight || isOther;
    const isBody = (colour) => (all || BODY.has(colour)) && !EFFECTS.has(colour);
    const pose = cutPose({ img: small, toColour: (colour) => colour, isBody, head }, [0, 0, small.width, small.height], { base: Math.round((frame.base - frame.box[1]) * scale) + 2, eyes, mouth, left });
    return { ...pose, centroid: trunk(pose), body: isLight ? new Uint8Array(pose.body.length) : pose.body };
  });

/** `read`, which reads each of its PMD sheets once only: many poses share one. */
const once = (read, kept = new Map()) => (anim) => kept.get(anim) || kept.set(anim, read(anim)).get(anim);
const { species, table, pmdSheet, pmdMarkers } = bakedSprite('0571', TABLE);
const look = { poses: posesOf, table, pmdSheet: once(pmdSheet), pmdMarkers: once(pmdMarkers) };
const built = Object.entries(POSES).map(([name, spec]) => {
  const pmd = spec.pmd && { anim: spec.pmd, frames: beside(species.anims[spec.pmd], spec.ticks.length, spec.hit) };
  return buildPose(name, { ...spec, pmd }, look);
});
writeLooks([{ dex: '0571s', built, species }, { dex: '0571s', shiny: true, built, colours: SHINY, species }], TABLE); // prettier-ignore
console.log(built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
