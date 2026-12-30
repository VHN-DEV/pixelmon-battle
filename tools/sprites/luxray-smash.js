// Builds the poses Luxray has for its basic attacks and its own looks of moves (engine patch 109-luxray-moves) from XxAlexsmashxX's
// Smash-style sheet "Luxray" (deviantart.com/xxalexsmashxx; kept in docs/smash). It keeps its PMD sheets for everything else, and so do
// its female (0405-f) and its Altcolor skin (0405-0001, with a female), who share them: all a female differs in is a few pixels of the
// mane. The engine adds these poses to them as it loads them (engine patch 25-sheet-art). How to do the same for another Pokémon:
// docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/<dex>/<Pose>.png and its markers in public/baked2/<dex>.json, <dex>: 0405s and 0405-0001s; the same in public/baked2/shiny
//   the poses' tables: public/assets/sprites/anims.json (0405s) and public/adventure/anims.json (0405-0001s)
//
// How the poses are laid out and baked: smash-poses.js. The sheet draws Luxray twice as large as PMD: every pose is cut down by one
// SCALE, so that it neither swells nor shrinks as it goes from one to the other (tests/sprites/smash-poses.test.js), and takes PMD's
// colours, whose fur is a lighter grey. The arcs its paw and its tail draw and the flash at its brow stay in the poses, without an
// outline; the electricity is left out: the engine draws it, luxray-smash-fx.js cuts it out. The head marker is at its mouth; the hands'
// at what it strikes with.
//
// Run from the repository root: node tools/sprites/luxray-smash.js   (it writes all of the above again each time)
const { bakedSprite, beside, buildPose, cutPose, drawSmall, pmdSprite, smashSheet, smearOf, trunk, writeLooks } = require('./smash-poses');

const SCALE = 0.5, SITE = 'public/assets/sprites/anims.json', ADVENTURE = 'public/adventure/anims.json'; // prettier-ignore
/** How much a pixel of a line within the body counts as the frame is made smaller. */
const LINE_WEIGHT = 0.4;

// The sheet's colours to PMD Luxray's
const BLACK = '0,0,0', FUR = '151,151,175', SHADE = '111,111,135', DARK = '63,71,103', SHEEN = '215,207,231', SKY = '143,231,255', BLUE = '103,191,223', DEEP = '71,135,167', GOLD = '255,231,103', AMBER = '223,191,87', BRONZE = '199,143,63', RED = '231,87,87'; // prettier-ignore
const COLOURS = {
  '16,16,16': BLACK, '0,0,0': BLACK, '74,74,99': FUR, '49,49,66': SHADE, '74,74,115': DARK, '99,99,123': SHEEN, '122,173,247': SKY, '99,123,181': BLUE,
  '255,230,90': GOLD, '180,156,90': AMBER, '115,98,82': BRONZE, '230,74,82': RED, '148,57,82': RED,
}; // prettier-ignore
/** Its tail turned to steel. */
const STEEL = { '255,255,255': '255,255,255', '212,229,247': '226,238,250', '142,168,203': '170,192,220', '109,134,177': '134,158,196', '39,69,109': '66,92,130' };
/** What a blow leaves in the air, one shade off the body's own colours, so that it is not taken for it. */
const AIR = { '49,49,66': '196,200,220', '255,230,90': '255,236,120', '248,248,248': '254,254,250' };
/** What PMD's colours are in its shiny sheets (which are the same drawings), and in its Altcolor skin's. */
const SHINY = { [BLUE]: '213,171,57', [DEEP]: '150,114,42', [SKY]: '255,215,72', [BRONZE]: '165,90,39', [GOLD]: '255,140,58', [AMBER]: '211,113,48', '255,236,120': '255,150,70' };
const ALTCOLOR = { [SHEEN]: '115,108,134', [SHADE]: '55,55,69', [DARK]: '36,40,56', [FUR]: '79,79,93' };

// The poses, [x, y, w, h] on the sheet, under the sheet's own headings. `base`: the y of the ground under a row, or null: each frame's
// own lowest pixel; `how`: `air`: the colour of what a blow leaves in the air there; `steel`: its tail is of steel; what it strikes with, where
// that is not its fore paw: `tail` (its rear-most pixel), `up` (its highest), `foot` (its lowest).
const row = (base, boxes, how) => boxes.map((box) => ({ base: base ?? box[1] + box[3], box, ...how }));
const pick = (frames, order) => order.map((i) => frames[i]);
const off = (up, frames) => frames.map((frame, i) => ({ ...frame, base: frame.base + (Array.isArray(up) ? up[i] : up) }));
/** The frames, those whose numbers are in `which` with `how` too. */
const but = (frames, which, how) => frames.map((frame, i) => (which.includes(i) ? { ...frame, ...how } : frame));
const air = (frames, which, colour) => but(frames, which, { air: colour });
const CROUCH = row(100, [[877, 53, 88, 47]]); // "Crouch"
const RUN = row(276, [[21, 228, 95, 48], [123, 230, 94, 46], [225, 229, 93, 47], [329, 225, 91, 51], [426, 225, 91, 51], [525, 229, 95, 46], [629, 230, 94, 46]]); // "Run"
const TURN = row(276, [[767, 212, 68, 63], [853, 218, 79, 58]]); // "Turn", "Broken"
const JUMP = row(null, [[21, 321, 55, 66], [86, 314, 58, 69], [148, 318, 78, 65], [236, 311, 82, 71], [334, 311, 100, 64], [443, 320, 95, 49], [560, 318, 83, 57], [660, 325, 58, 56], [733, 328, 79, 57], [818, 325, 82, 60]]); // "Jump"
const LEAP = row(null, [[947, 322, 99, 60], [1053, 320, 108, 53], [1175, 318, 86, 65]]); // beside it
const PAWS = air(row(478, [[21, 433, 89, 45], [117, 434, 93, 44], [216, 433, 99, 45], [321, 433, 88, 45], [413, 434, 94, 44], [512, 434, 92, 44], [607, 435, 85, 43], [696, 431, 84, 47], [785, 431, 84, 47], [876, 428, 86, 50], [974, 431, 100, 47], [1082, 431, 88, 47], [1181, 417, 90, 61]]), [10], '49,49,66'); // "Attacks"
const SNAP = row(478, [[1282, 429, 99, 49], [1389, 428, 84, 50], [1480, 418, 93, 60], [1582, 427, 79, 51], [1683, 420, 72, 58]]); // the end of it: with its fangs, in a ring of sparks
const BRACED = row(null, [[16, 565, 100, 64], [1093, 574, 95, 49]]); // their "(Aerial)"
const FANGS = row(773, [[23, 715, 56, 58], [85, 709, 55, 64], [154, 715, 49, 57], [211, 725, 63, 47], [283, 720, 56, 52], [355, 720, 56, 52], [421, 713, 78, 60]]); // "Left/Right Smash"
const CHIN = row(867, [[19, 808, 94, 59], [127, 817, 97, 49], [231, 818, 83, 48], [320, 815, 79, 51], [403, 808, 72, 58]]); // "(Tilt)"
const KICKS = row(869, [[535, 809, 82, 60], [627, 806, 63, 61], [700, 805, 65, 61], [775, 805, 65, 61], [848, 805, 65, 61], [919, 805, 65, 61], [992, 805, 65, 61], [1064, 808, 65, 58], [1138, 812, 69, 57], [1224, 812, 79, 57], [1309, 809, 82, 60]]); // beside it
const STEEL_TAIL = row(1030, [[21, 973, 83, 57], [113, 962, 70, 68], [196, 963, 67, 67], [270, 978, 98, 50], [373, 972, 90, 58], [474, 972, 82, 58], [568, 970, 84, 60], [664, 973, 83, 57]], { steel: true, tail: true }); // its "(Aerial)"
const TAIL = row(1005, [[2173, 939, 95, 52], [2323, 936, 70, 68], [2405, 937, 68, 67], [2480, 946, 90, 58], [2581, 946, 82, 58], [2675, 944, 84, 60]], { tail: true }); // the same on the right, its tail as it is
const REAR = row(1142, [[20, 1083, 45, 58], [72, 1088, 47, 53], [126, 1093, 48, 48], [179, 1094, 61, 47], [246, 1086, 56, 55], [313, 1084, 53, 64], [374, 1082, 50, 64], [436, 1085, 49, 56], [495, 1089, 56, 52]]); // "Up + A"
const BUTT_UP = row(1253, [[21, 1188, 55, 66], [84, 1190, 70, 61], [158, 1186, 78, 65], [245, 1175, 74, 75], [328, 1179, 82, 71], [418, 1201, 91, 50], [516, 1192, 72, 58]]); // "(Up Tilt)"
const BUTT = air(row(1360, [[23, 1301, 61, 58], [90, 1296, 74, 64], [172, 1284, 90, 61], [266, 1291, 88, 56], [360, 1296, 94, 52], [459, 1301, 78, 52], [545, 1300, 60, 57], [614, 1303, 58, 56]]), [2, 3], '248,248,248'); // its "(Aerial)"
const STANCE = row(1500, [[19, 1436, 72, 63], [99, 1436, 72, 63], [655, 1432, 81, 67], [743, 1434, 72, 65]]); // "Down + A"
const STAMP = row(1703, [[19, 1641, 61, 58], [91, 1634, 77, 68], [179, 1632, 76, 101], [262, 1632, 80, 71]], { foot: true }); // "(Down Tilt)"'s "(Aerial)"
const TAIL_UP = row(1828, [[304, 1764, 71, 62], [380, 1764, 74, 62], [459, 1765, 75, 61], [539, 1768, 81, 60]]); // "B"
const BOLT = row(null, [[19, 1977, 61, 58], [160, 1956, 36, 94], [466, 1991, 140, 28], [230, 2000, 224, 12], [688, 1978, 45, 58], [744, 1955, 46, 91], [798, 1995, 47, 53], [852, 2000, 48, 48], [905, 2001, 61, 47], [973, 1996, 56, 52]]); // "B + Up"
const DUCK = row(2250, [[20, 2186, 50, 63], [76, 2187, 49, 62], [131, 2188, 48, 61], [183, 2193, 48, 56], [236, 2209, 52, 40], [294, 2194, 56, 56], [356, 2187, 55, 62], [418, 2188, 58, 61], [483, 2190, 57, 59]]); // "B + Down"
const HURT = row(null, [[17, 2279, 66, 62], [88, 2277, 72, 64], [167, 2280, 77, 63], [263, 2283, 62, 56], [344, 2281, 83, 60], [436, 2281, 95, 52], [541, 2292, 89, 46], [642, 2299, 96, 49], [746, 2303, 94, 41], [851, 2308, 99, 36], [1063, 2298, 93, 45], [1163, 2293, 85, 50], [1252, 2281, 74, 60]]); // "Damage"
const ROLL = row(null, [[20, 2371, 51, 65], [85, 2374, 65, 50], [166, 2373, 51, 65], [226, 2387, 65, 50]]); // "(Rolling)"
const DODGE = row(2434, [[318, 2370, 68, 63], [409, 2371, 62, 60], [492, 2373, 81, 58]]); // "Dodge", "(Guarding)", "Air Dodge"
const GAPE = row(2782, [[26, 2718, 77, 64], [107, 2718, 70, 64], [182, 2722, 55, 59], [241, 2729, 56, 52], [304, 2722, 60, 60], [404, 2732, 57, 49], [605, 2729, 56, 52]]); // "Grab"
const PAST = row(2867, [[26, 2814, 56, 52], [89, 2807, 60, 60], [153, 2804, 73, 63], [1146, 2831, 132, 31], [1288, 2829, 90, 35], [1388, 2816, 92, 48], [1487, 2819, 85, 47], [1579, 2809, 79, 57], [1666, 2806, 82, 60], [1760, 2805, 68, 61]]); // its throw forward
const SWEEP = air(row(2949, [[366, 2883, 67, 66], [438, 2894, 97, 55], [541, 2891, 90, 58], [642, 2891, 82, 58], [736, 2890, 84, 59], [829, 2891, 77, 58]], { tail: true }), [0, 1], '255,230,90'); // its throw backwards
const TOSS = row(3027, [[131, 2970, 48, 56], [183, 2986, 52, 40], [240, 2971, 70, 56], [316, 2964, 84, 62], [406, 2965, 88, 61], [501, 2967, 57, 59], [595, 2968, 57, 58], [781, 2967, 55, 59]], { up: true }); // its throw up
const HOWL = row(3288, [[22, 3222, 59, 66], [92, 3229, 56, 59], [156, 3236, 60, 52], [221, 3220, 50, 68], [279, 3224, 55, 64], [343, 3222, 59, 66]]); // "Taunt"
const LIES = row(null, [[21, 3316, 85, 51], [113, 3313, 68, 56], [190, 3326, 58, 38], [255, 3326, 58, 38]]); // under it
const WIN = row(3463, [[22, 3401, 65, 60], [91, 3402, 50, 59], [148, 3398, 42, 66], [196, 3402, 59, 62], [261, 3400, 49, 61], [319, 3423, 62, 39]]); // "Win"
const SITS = row(null, [[447, 3400, 63, 60]]); // "Lose"
const TUMBLE = row(3653, [[691, 3584, 61, 58], [765, 3589, 65, 50], [846, 3588, 51, 65], [906, 3602, 65, 50], [980, 3586, 51, 65], [1040, 3589, 86, 63], [1140, 3586, 100, 64]]); // "Final Smash"
/** A leap leaves the ground and comes down again. */
const arc = (high, frames) => off(frames.map((_, i) => Math.round(Math.sin((i / (frames.length - 1)) * Math.PI) * high)), frames);

// Each pose sheet the engine gets (buildPose in smash-poses.js); `pmd`: the PMD sprite's anim its rows not drawn on the sheet show, its
// blow on the pose's; without it they show the pose from the side. The basic attacks' hits are in patch 109.
const POSES = {
  // basic attacks and quick moves
  LowPaw: { side: pick(PAWS, [0, 1, 2, 3, 4, 5]), ticks: [3, 3, 5, 4, 3, 3], hit: 2, pmd: 'Attack' },
  HighPaw: { side: pick(PAWS, [6, 7, 8, 9, 10, 11, 12]), ticks: [3, 3, 3, 4, 5, 4, 3], hit: 4, pmd: 'Attack' },
  RingSnap: { side: SNAP, ticks: [4, 3, 6, 4, 4], hit: 2, pmd: 'Shoot' },
  ChinToss: { side: CHIN, ticks: [3, 4, 4, 5, 4], hit: 2, pmd: 'Shoot' },
  PounceKicks: { side: off([0, 8, 8, 8, 8, 8, 8, 8, 4, 0, 0], KICKS), ticks: [3, 3, 3, 3, 3, 3, 3, 3, 3, 4, 4], hit: 4, pmd: 'Attack' },
  TailWhirl: { side: pick(TAIL, [1, 2, 3, 4, 5]), ticks: [3, 3, 5, 4, 4], hit: 2, pmd: 'Swing', turned: true },
  TailSweep: { side: SWEEP, ticks: [4, 5, 4, 4, 4, 4], hit: 1, pmd: 'Swing', turned: true },
  RearStamp: { side: pick(REAR, [1, 2, 3, 4, 5, 6, 7, 8]), ticks: [3, 4, 4, 3, 5, 5, 3, 3], hit: 4, pmd: 'Attack' },
  ButtUp: { side: pick(BUTT_UP, [1, 2, 3, 4, 5, 6]), ticks: [4, 3, 5, 4, 4, 3], hit: 2, pmd: 'Swing' },
  SkullBash: { side: pick(BUTT, [1, 2, 3, 4, 5, 6]), ticks: [4, 5, 4, 4, 4, 3], hit: 1, pmd: 'Attack' },
  HindStamp: { side: off([8, 14, 8, 8], STAMP), ticks: [4, 4, 6, 5], hit: 2, pmd: 'Hop' },
  JawBite: { side: pick(GAPE, [0, 1, 2, 5, 6, 4]), ticks: [3, 5, 3, 5, 4, 3], hit: 2, pmd: 'Attack' },
  BoltToss: { side: TOSS, ticks: [3, 4, 3, 5, 4, 4, 3, 3], hit: 3, pmd: 'Swing' },
  DartPast: { side: pick(PAST, [1, 2, 3, 4, 5, 6, 7, 9]), ticks: [3, 3, 3, 3, 4, 4, 4, 3], hit: 3, pmd: 'Attack' },
  LongPounce: { side: arc(16, pick(JUMP, [3, 4, 5, 6, 7, 8])), ticks: [3, 4, 4, 3, 4, 4], hit: 2, pmd: 'Hop' },
  TumbleClaw: { side: off([0, 14, 18, 18, 14, 6, 0], TUMBLE), ticks: [3, 3, 3, 3, 3, 4, 5], hit: 5, pmd: 'Hop' },
  PadRun: { side: RUN, ticks: [3, 3, 3, 3, 3, 3, 3], pmd: { anim: 'Walk', frames: [0, 0, 1, 1, 2, 3, 3] } },
  SideRoll: { side: off(4, ROLL), ticks: [3, 3, 3, 3], pmd: { anim: 'Rotate', frames: [0, 2, 4, 6] } },
  // its moves
  FangBite: { side: FANGS, ticks: [5, 8, 3, 6, 4, 3, 4], hit: 3, pmd: 'Attack' },
  SteelTail: { side: STEEL_TAIL, ticks: [4, 3, 4, 5, 4, 3, 3, 3], hit: 3, pmd: 'Swing', turned: true },
  TailLifts: { side: pick(TAIL_UP, [0, 1, 2, 3]), ticks: [5, 5, 5, 6], pmd: { anim: 'Charge', frames: [0, 2, 4, 5] } },
  Braces: { side: pick(STANCE, [0, 1, 2]), ticks: [6, 6, 6], pmd: { anim: 'Charge', frames: [0, 4, 8] } },
  AirBraced: { side: off(8, BRACED), ticks: [6, 6], pmd: { anim: 'Hop', frames: [4, 5] } },
  Crouches: { side: [CROUCH[0], CROUCH[0]], ticks: [6, 6], pmd: { anim: 'Charge', frames: [4, 5] } },
  Skids: { side: [TURN[1], TURN[1]], ticks: [6, 6], pmd: { anim: 'Hurt', frames: [0, 0] } },
  LooksBack: { side: [TURN[0], TURN[0]], ticks: [6, 6], pmd: { anim: 'Rotate', frames: [2, 2] } },
  LeapsUp: { side: [JUMP[0], ...off([2, 6, 10], pick(JUMP, [1, 2, 3]))], ticks: [5, 4, 5, 6], hit: 2, pmd: 'Hop' },
  LongLeap: { side: off([6, 10, 6], LEAP), ticks: [5, 6, 6], hit: 1, pmd: 'Hop' },
  Streaks: { side: off([4, 20, 26, 20], pick(BOLT, [1, 2, 3, 2])), ticks: [3, 2, 3, 2], pmd: { anim: 'Hop', frames: [2, 4, 5, 6] } },
  Lands: { side: pick(BOLT, [4, 6, 7, 8, 9]), ticks: [4, 4, 5, 4, 4], hit: 2, pmd: { anim: 'Hurt', frames: [0, 0, 1, 1, 1] } },
  HeadDown: { side: pick(DUCK, [2, 3, 4]), ticks: [4, 5, 6], pmd: { anim: 'Charge', frames: [0, 3, 5] } },
  HeadHigh: { side: pick(DUCK, [5, 6, 7, 8]), ticks: [4, 6, 6, 5], hit: 1, pmd: 'Shoot' },
  Winces: { side: pick(HURT, [0, 1, 2]), ticks: [5, 6, 6], pmd: { anim: 'Hurt', frames: [0, 1, 1] } },
  Flung: { side: off([6, 8, 4], pick(HURT, [3, 5, 6])), ticks: [5, 5, 5], pmd: { anim: 'Hurt', frames: [0, 1, 1] } },
  WornOut: { side: pick(HURT, [8, 9]), ticks: [10, 16], pmd: { anim: 'Sleep', frames: [0, 1] } },
  GetsUp: { side: pick(HURT, [10, 11, 12]), ticks: [6, 6, 6], pmd: { anim: 'Hurt', frames: [1, 1, 0] } },
  Guards: { side: [DODGE[1], DODGE[1]], ticks: [6, 6], pmd: { anim: 'Hurt', frames: [0, 0] } },
  Ducks: { side: [DODGE[0], DODGE[2]], ticks: [5, 5], pmd: { anim: 'Hurt', frames: [0, 1] } },
  Howls: { side: HOWL, ticks: [5, 5, 6, 7, 7, 5], hit: 3, pmd: 'Shoot' },
  LiesLow: { side: pick(LIES, [0, 1, 2, 3]), ticks: [6, 6, 8, 8], pmd: { anim: 'Sleep', frames: [0, 0, 1, 1] } },
  SitsBack: { side: [SITS[0], SITS[0]], ticks: [8, 8], pmd: { anim: 'Charge', frames: [0, 1] } },
  Win: { viewer: WIN, ticks: [9, 9, 12, 9, 12, 60] },
}; // prettier-ignore

const numbers = (colour) => colour.split(',').map(Number);
const img = smashSheet('luxray_sprite_sheet_credits_desc_by_xxalexsmashxx_dllcnnf.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0), AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // prettier-ignore

/** The pixels of a frame as 'r,g,b' of the sheet, but for its electricity and, without `air`, the pieces that do not hang together with its largest drawing; and where on the sheet that begins. */
function cutOut({ box: [x0, y0, w, h], air: hasAir, steel }) {
  const known = { ...COLOURS, ...(steel && STEEL), ...(hasAir && AIR) };
  const px = Array.from({ length: w * h }, (_, i) => at(x0 + (i % w), y0 + Math.floor(i / w))).map((colour) => (known[colour] ? colour : null)); // prettier-ignore
  const rest = new Set(px.keys().filter((i) => px[i]));
  let largest = [];
  for (const start of rest) {
    const part = [start];
    rest.delete(start);
    for (const i of part)
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((i % w) + dx >= 0 && (i % w) + dx < w && rest.delete(i + dy * w + dx)) part.push(i + dy * w + dx); // prettier-ignore
    if (part.length > largest.length) largest = part;
  }
  const own = new Set(largest), left = [...px.keys()].filter((i) => px[i] && (hasAir || own.has(i))); // prettier-ignore
  const xs = left.map((i) => i % w), ys = left.map((i) => Math.floor(i / w)), [x1, y1] = [Math.min(...xs), Math.min(...ys)]; // prettier-ignore
  const kept = new Set(left), size = { w: Math.max(...xs) - x1 + 1, h: Math.max(...ys) - y1 + 1 }; // prettier-ignore
  const pixel = (x, y) => (kept.has((y + y1) * w + x + x1) ? px[(y + y1) * w + x + x1] : null);
  return { ...size, y: y0 + y1, get: (x, y) => (x >= 0 && y >= 0 && x < size.w && y < size.h ? pixel(x, y) : null) };
}

const MOUTH = new Set(['230,74,82', '148,57,82']), STAR = new Set(['255,230,90', '180,156,90']), LIGHT = '99,99,123', GREYS = new Set(['74,74,99', '49,49,66', '74,74,115', LIGHT]); // prettier-ignore
/** The pixels reached from `start` over those that `isOn` says, 8 ways ([x, y] each). */
function joined(start, isOn) {
  const found = new Set(start.map(String)), all = [...start];
  for (const [x, y] of all)
    for (let i = 0; i < 9; i++) {
      const next = [x + (i % 3) - 1, y + Math.floor(i / 3) - 1];
      if (isOn(...next) && !found.has(String(next))) found.add(String(next)), all.push(next);
    }
  return all;
}
/** A disc THICK px wide does not fit in its tail. */
const THICK = 9;
/** The star at its tail's end has WHOLE_STAR pixels at least, more than the stripes on its legs, or, half hidden, HALF: then it is the rear-most of its yellow parts. */
const WHOLE_STAR = 28, HALF = 5;
/** Black that drawSmall takes for a colour, not for a line. */
const TAIL_BLACK = '0,0,1';
/** The pixels ('x,y') of its tail, which PMD draws black: the thin ones that hang together with the star at its end. */
function tailOf({ w, h, get }) {
  const reach = (THICK - 1) / 2, disc = Array.from({ length: THICK * THICK }, (_, i) => [(i % THICK) - reach, Math.floor(i / THICK) - reach]).filter(([x, y]) => Math.hypot(x, y) < reach + 0.5); // prettier-ignore
  const thick = new Set(), golds = [], places = Array.from({ length: w * h }, (_, i) => [i % w, Math.floor(i / w)]); // prettier-ignore
  for (const [x, y] of places) if (disc.every(([dx, dy]) => get(x + dx, y + dy))) for (const [dx, dy] of disc) thick.add(`${x + dx},${y + dy}`); // prettier-ignore
  for (const at of places) if (STAR.has(get(...at)) && !golds.flat().some(([x, y]) => x === at[0] && y === at[1])) golds.push(joined([at], (x, y) => STAR.has(get(x, y)))); // prettier-ignore
  const first = (gold) => Math.min(...gold.map(([x]) => x)), sorted = golds.filter((gold) => gold.length >= HALF).sort((a, b) => (b.length >= WHOLE_STAR) - (a.length >= WHOLE_STAR) || (a.length >= WHOLE_STAR ? b.length - a.length : first(a) - first(b))); // prettier-ignore
  const star = sorted[0] || []; // prettier-ignore
  const nearStar = (x, y) => star.some(([sx, sy]) => Math.max(Math.abs(sx - x), Math.abs(sy - y)) < 3); // its outline too
  return new Set(joined(star, (x, y) => get(x, y) && (!thick.has(`${x},${y}`) || nearStar(x, y))).map(String));
}
/** A frame PMD's size and in its colours, as a picture of its own with 1 px round it (drawSmall), its mouth there ([x, y], null: not seen) and the y it begins at. */
function drawing(frame) {
  const { w, h, y: top, get } = cutOut(frame), known = { ...COLOURS, ...STEEL };
  const smear = frame.air ? smearOf({ box: [0, 0, w, h], smear: [frame.air] }, (x, y) => get(x, y) || BACKGROUND, BACKGROUND) : new Set();
  const isAir = (x, y) => smear.has(`${x},${y}`);
  const isEdge = (x, y) => known[get(x, y)] === BLACK && AROUND.some(([dx, dy]) => !get(x + dx, y + dy) || isAir(x + dx, y + dy));
  const tail = frame.steel ? new Set() : tailOf({ w, h, get });
  // the light falls on its mane: no more than 4 px under the top of a lock
  const isLit = (x, y) => [1, 2, 3, 4].some((up) => get(x, y - up) !== LIGHT);
  const colourAt = (x, y) => {
    const colour = get(x, y);
    if (!colour || isEdge(x, y)) return null;
    if (isAir(x, y)) return AIR[colour];
    if (tail.has(`${x},${y}`) && GREYS.has(colour)) return TAIL_BLACK;
    return colour === LIGHT && !isLit(x, y) ? FUR : known[colour];
  };
  const mouth = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (MOUTH.has(get(x, y))) mouth.push([x * SCALE + 1, y * SCALE + 1]);
  const small = drawSmall({ w, h, scale: SCALE, colourAt, isEdge, lineWeight: LINE_WEIGHT });
  for (let o = 0; o < small.data.length; o += 4) if (small.data.subarray(o, o + 3).join() === TAIL_BLACK) small.data[o + 2] = 0;
  return { small, mouth, top };
}

/** The poses of a row of the sheet, PMD's size. */
const BODY = new Set([...Object.values(COLOURS), ...Object.values(STEEL).filter((colour) => colour !== '255,255,255')]);
const posesOf = (frames) =>
  frames.map((frame) => {
    const { small, mouth, top } = drawing(frame);
    // its face turned away or hidden in a blur: over the front of its trunk
    const head = (px, w, h) => {
      if (mouth.length) return mouth;
      const { x, y } = trunk({ w, h, body: Array.from({ length: w * h }, (_, i) => px[i * 4 + 3]) });
      return [[x + 7, y - 5]];
    };
    const pose = cutPose({ img: small, toColour: (colour) => colour, isBody: (colour) => BODY.has(colour), head }, [0, 0, small.width, small.height], { base: Math.round((frame.base - top) * SCALE) + 2 }); // prettier-ignore
    const points = Array.from(pose.body, (on, i) => on && [i % pose.w, Math.floor(i / pose.w)]).filter(Boolean);
    const farther = frame.tail ? (p, q) => p[0] < q[0] : frame.up ? (p, q) => p[1] < q[1] : frame.foot ? (p, q) => p[1] > q[1] : null;
    const [x, y] = farther ? points.reduce((best, p) => (farther(p, best) ? p : best)) : [];
    return { ...pose, centroid: trunk(pose), ...(farther && { marks: { rh: { x, y }, lh: { x, y } } }) };
  });

/** `read`, which reads each of its PMD sheets once only: many poses share one. */
const once = (read, kept = new Map()) => (anim) => kept.get(anim) || kept.set(anim, read(anim)).get(anim);
const { species, table, pmdSheet, pmdMarkers } = bakedSprite('0405', SITE);
const look = { poses: posesOf, table, pmdSheet: once(pmdSheet), pmdMarkers: once(pmdMarkers) };
const built = Object.entries(POSES).map(([name, spec]) => {
  const pmd = typeof spec.pmd === 'string' ? { anim: spec.pmd, frames: beside(species.anims[spec.pmd], spec.ticks.length, spec.hit) } : spec.pmd; // prettier-ignore
  return buildPose(name, { ...spec, pmd }, look);
});
const shades = (colours) => new Map(Object.entries(colours).map(([colour, to]) => [colour, numbers(to)])), skin = pmdSprite('0405-0001').species; // prettier-ignore
writeLooks([{ dex: '0405s', built, species }, { dex: '0405s', shiny: true, built, colours: shades(SHINY), species }], SITE); // prettier-ignore
writeLooks([{ dex: '0405-0001s', built, colours: shades(ALTCOLOR), species: skin }, { dex: '0405-0001s', shiny: true, built, colours: shades({ ...SHINY, ...ALTCOLOR }), species: skin }], ADVENTURE); // prettier-ignore
console.log(built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
