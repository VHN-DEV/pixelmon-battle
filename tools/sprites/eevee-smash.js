// Builds the poses Eevee has for its basic attacks and its own looks of moves (engine patch 114-eevee-moves) from XxAlexsmashxX's
// Smash-style sheet "Eevee" (deviantart.com/xxalexsmashxx; kept in docs/smash). It keeps its PMD sheets for everything else, and so do
// its female (0133-f) and its Alternate skin (0133-0002, with a female), who share them: all a female differs in is the end of its tail.
// The engine adds these poses to them as it loads them (engine patch 25-sheet-art). How to do the same for another Pokémon:
// docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/<dex>/<Pose>.png and its markers in public/baked2/<dex>.json, <dex>: 0133s and 0133-0002s; the shiny one's in
//   public/baked2/shiny; the poses' tables: public/adventure/anims.json
//
// How the poses are laid out and baked: smash-poses.js. The sheet draws Eevee half as large again as PMD: every pose is cut down by one
// SCALE, so that it neither swells nor shrinks as it goes from one to the other (tests/sprites/smash-poses.test.js), and takes PMD's
// colours. What its tail leaves in the air as it swings stays in the poses, without an outline; the dust, the stars and the light are
// left out: the engine draws them, eevee-smash-fx.js cuts them out. The head marker is at its mouth.
//
// Run from the repository root: node tools/sprites/eevee-smash.js   (it writes all of the above again each time)
const { beside, buildPose, cutPose, drawSmall, pmdSprite, smashSheet, smearOf, trunk, writeLooks } = require('./smash-poses');

const DEX = '0133', SKIN = '0133-0002', SCALE = 0.62; // prettier-ignore
/** How much a pixel of a line within the body counts as the frame is made smaller. */
const LINE_WEIGHT = 0.4;

// The sheet's colours to PMD Eevee's
const BLACK = '0,0,0', FUR = '223,119,31', SHADE = '167,95,31', DARK = '119,63,0', CREAM = '255,247,159', TAN = '215,191,103', DIM = '183,135,39', EYE = '255,255,255', RED = '207,71,63', PINK = '239,135,143'; // prettier-ignore
const COLOURS = {
  '0,0,0': BLACK, '199,151,104': FUR, '199,150,103': FUR, '204,162,116': FUR, '166,123,88': SHADE, '128,85,42': SHADE, '41,24,8': DARK, '98,58,22': DARK, '56,33,10': DARK, '95,56,17': DARK,
  '246,242,222': CREAM, '237,217,180': CREAM, '237,219,180': CREAM, '206,190,157': TAN, '227,219,200': TAN, '113,85,73': SHADE, '101,75,76': PINK, '255,255,240': EYE, '255,255,255': EYE,
  '255,0,0': RED, '255,2,0': RED, '194,0,0': RED, '254,127,159': PINK, '252,136,150': PINK,
}; // prettier-ignore
/** Its tail turned to steel; and shining, in Refresh. */
const STEEL = { '205,216,224': '205,218,232', '141,148,153': '146,162,184', '250,247,236': '240,246,252', '253,251,248': '250,252,255', '255,255,255': '250,252,255' };
const SHINING = ['255,254,240', '255,246,196'];
/** Dust, in a colour its fur has a few pixels of. */
const DUST = '204,162,116';
/** What its tail leaves in the air, one shade off the body's own colours, so that it is not taken for it. */
const AIR = { '246,242,222': '254,246,190', '237,217,180': '250,234,170', '206,190,157': '222,198,120', '166,123,88': '180,108,44', '255,255,255': '250,252,255', '205,216,224': '206,220,236' };
/** What PMD's colours are in its shiny sheets, and in its Alternate skin's. */
const SHINY = { [FUR]: '219,217,196', [SHADE]: '173,171,157', [DARK]: '99,98,93', [CREAM]: '239,251,254', [TAN]: '212,225,240', [DIM]: '193,194,203', '254,246,190': '236,246,250', '250,234,170': '226,236,244', '222,198,120': '208,220,234', '180,108,44': '182,180,166' }; // prettier-ignore
const ALTERNATE = { [FUR]: '190,133,75', [SHADE]: '152,95,54', [DARK]: '104,58,15', [CREAM]: '243,233,171', [TAN]: '200,179,118', [DIM]: '165,121,76', '254,246,190': '240,230,184', '250,234,170': '232,220,166', '222,198,120': '206,186,128', '180,108,44': '160,104,62' }; // prettier-ignore

// The poses, [x, y, w, h] on the sheet, under the sheet's own headings. `base`: the y of the ground under a row, or null: each frame's
// own lowest pixel; `how`: `air`: what its tail leaves in the air is there too; `tail`: it strikes with its tail; `lit`: what its
// tail is of; `shines`: its tail shines white; `dust`: there is dust round it.
const row = (base, boxes, how) => boxes.map((box) => ({ base: base ?? box[1] + box[3], box, ...how }));
const pick = (frames, order) => order.map((i) => frames[i]);
const off = (up, frames) => frames.map((frame, i) => ({ ...frame, base: frame.base + (Array.isArray(up) ? up[i] : up) }));
/** The frames, those whose numbers are in `which` with `how` too. */
const but = (frames, which, how) => frames.map((frame, i) => (which.includes(i) ? { ...frame, ...how } : frame));
const RUN = row(254, [[23, 222, 32, 32], [55, 223, 34, 30], [92, 223, 30, 29], [128, 225, 30, 28], [161, 225, 32, 29], [196, 225, 32, 29]]); // "Run"
const BRAKES = row(255, [[257, 226, 28, 29]]);
const JUMP = row(null, [[17, 307, 32, 31], [52, 312, 33, 26], [89, 308, 34, 30], [127, 306, 36, 32], [165, 307, 32, 30], [203, 306, 30, 30], [236, 306, 31, 30], [272, 306, 31, 30]]); // "Jump"
const FLIP = row(null, [[681, 307, 29, 30], [717, 303, 35, 35], [758, 310, 30, 29], [793, 306, 35, 35], [838, 307, 29, 30], [872, 306, 35, 35], [911, 305, 30, 29], [948, 303, 35, 35], [985, 307, 29, 30]]); // its second leap
const LUNGE = row(429, [[17, 403, 28, 26], [53, 403, 28, 26], [89, 403, 27, 26], [122, 406, 36, 23], [162, 403, 30, 26], [197, 403, 29, 26]]); // "Attacks"
const CROUCH = row(608, [[21, 583, 35, 25], [747, 583, 35, 25]]); // "Left/Right Smash": before and after the ball
const WHIRL = row(704, [[26, 673, 28, 31], [68, 673, 28, 31], [109, 673, 36, 31], [151, 673, 39, 31], [202, 673, 29, 31], [243, 673, 29, 31], [284, 673, 29, 31], [325, 673, 29, 31], [359, 673, 37, 31], [404, 673, 39, 31], [450, 673, 29, 31], [491, 673, 28, 31], [532, 673, 28, 31], [573, 673, 28, 31]], { air: true, tail: true }); // "(Tilt)"
const RAM = row(704, [[669, 673, 32, 31], [703, 674, 34, 30], [739, 672, 36, 32], [778, 676, 30, 25], [815, 676, 29, 25], [849, 676, 31, 25], [886, 671, 31, 30], [925, 675, 28, 29], [957, 673, 32, 31]]); // beside it, and "B + Left/Right"
const REAR = row(805, [[25, 770, 26, 33], [330, 765, 34, 35], [411, 765, 32, 35]]); // its "(Aerial)", without the pane before it
const SNAP = row(null, [[24, 830, 26, 32], [57, 830, 26, 32], [83, 829, 33, 34], [123, 830, 24, 32], [149, 829, 33, 34], [189, 830, 26, 32]], { tail: true }); // the "(Aerial)" with its tail
const CRY = row(953, [[24, 927, 32, 26], [62, 926, 32, 27], [100, 926, 32, 27], [218, 926, 29, 27]]); // "Up + A", without its rings
const ARCH = row(1039, [[23, 1009, 32, 30], [64, 1010, 32, 29], [103, 1011, 34, 28], [144, 1011, 34, 28], [185, 1011, 34, 28], [225, 1014, 36, 25], [265, 1005, 41, 34], [306, 1005, 41, 34], [350, 1005, 38, 34], [396, 1005, 33, 34], [437, 1009, 29, 30], [477, 1011, 30, 28]]); // "(Up Tilt)"
const STEEL_TAIL = row(1126, [[27, 1102, 35, 24], [68, 1101, 33, 25], [109, 1101, 32, 25], [153, 1093, 31, 33], [193, 1092, 33, 34], [235, 1094, 31, 32], [273, 1093, 31, 33], [308, 1101, 33, 25], [347, 1101, 34, 25]]); // its "(Aerial)"
const FRENZY = row(1213, [[25, 1187, 29, 26], [64, 1181, 32, 32], [101, 1182, 34, 30], [143, 1182, 30, 29], [184, 1184, 30, 28], [304, 1182, 28, 31], [348, 1182, 28, 31], [386, 1181, 32, 32], [427, 1182, 34, 30], [469, 1182, 30, 29], [508, 1184, 30, 28], [1186, 1184, 28, 29]]); // "Down + A"
const FLAT = row(1302, [[24, 1271, 32, 30], [69, 1273, 34, 28], [178, 1277, 48, 26], [310, 1280, 41, 21], [386, 1270, 30, 31], [443, 1271, 33, 30]], { dust: true }); // "(Down Tilt)"
const DASH = row(1381, [[29, 1353, 30, 28], [68, 1353, 33, 28], [112, 1353, 34, 28], [157, 1353, 34, 28], [201, 1353, 34, 28], [247, 1353, 32, 28], [288, 1353, 30, 28]]); // its "(Aerial)"
const LANDS = row(1381, [[828, 1353, 37, 28], [890, 1352, 38, 29], [958, 1353, 33, 28]], { dust: true });
const SWIFT = row(1470, [[23, 1440, 32, 30], [72, 1441, 32, 29], [119, 1442, 34, 28], [168, 1442, 34, 28], [217, 1442, 34, 28], [264, 1445, 35, 25], [513, 1441, 32, 29], [565, 1441, 29, 29]]); // "B"
const SWAY = row(1600, [[24, 1572, 32, 27], [62, 1573, 33, 26], [98, 1574, 36, 25], [178, 1572, 34, 27], [258, 1572, 32, 27], [340, 1572, 34, 27]]); // "B + Up", but for the pale ones
const FIRM = row(1668, [[23, 1637, 32, 30], [69, 1642, 35, 25], [118, 1642, 35, 25], [169, 1640, 33, 27], [365, 1640, 33, 27], [415, 1638, 32, 29], [464, 1637, 32, 30]]); // "B + Down", but for the red ones
const HURT = row(null, [[22, 1727, 30, 31], [61, 1725, 27, 34], [96, 1731, 27, 27], [133, 1733, 27, 27]]); // "Damage"
const GUARD = row(1840, [[398, 1813, 32, 27]]); // "Shield"
const DIZZY = row(1938, [[26, 1908, 27, 29], [58, 1908, 25, 29], [86, 1908, 27, 29], [116, 1909, 30, 28], [148, 1910, 30, 27], [181, 1908, 27, 29]]); // "Pratfall"
const FALLS = row(null, [[299, 1910, 30, 29]]);
const POUNCE = row(2012, [[25, 1981, 32, 31], [59, 1982, 34, 30], [95, 1980, 36, 32]]); // "Grab"
const GNAW = row(2059, [[26, 2033, 28, 26], [98, 2033, 27, 26], [131, 2036, 36, 23], [171, 2033, 30, 26], [206, 2033, 29, 26]]);
const TAUNT = row(2224, [[29, 2197, 32, 27], [70, 2198, 33, 26], [109, 2199, 36, 25], [151, 2199, 36, 25], [195, 2197, 34, 27], [236, 2197, 32, 27], [277, 2198, 33, 26], [316, 2199, 36, 25], [358, 2199, 36, 25], [402, 2197, 34, 27]]); // "Taunt", without its sparkle
const HAPPY = row(2310, [[405, 2284, 29, 26], [438, 2284, 32, 26], [473, 2284, 33, 26]]); // "Win"
const LEAP = row(2310, [[27, 2280, 32, 29], [67, 2278, 29, 30], [364, 2280, 32, 29]]);
const SITS = row(2312, [[553, 2281, 28, 31]]); // "Lose"
const BEAM = row(2394, [[24, 2363, 32, 30], [92, 2365, 34, 28], [127, 2365, 34, 28], [196, 2368, 35, 25], [236, 2364, 30, 29], [270, 2364, 31, 29], [302, 2364, 34, 29], [374, 2364, 32, 29]]); // "Final Smash"
const WHITE_TAIL = row(839, [[606, 812, 32, 27], [645, 813, 33, 26], [726, 814, 36, 25], [768, 812, 34, 27], [811, 812, 31, 27], [853, 812, 32, 27], [937, 814, 36, 25], [1117, 810, 29, 29], [1156, 810, 30, 29], [1195, 810, 33, 29], [1237, 810, 33, 29]], { shines: true }); // on the right
const SHOUT = row(840, [[1524, 812, 34, 27], [1609, 810, 29, 30], [1659, 810, 30, 30], [1709, 810, 33, 30], [1868, 810, 29, 29]]); // beside it, without the red lines
const DIG = row(890, [[1258, 865, 35, 25], [1301, 864, 28, 26], [1337, 866, 30, 24], [1379, 868, 29, 22]]); // its "Dig"
const COMES_UP = row(888, [[1457, 858, 32, 30], [1495, 857, 30, 30], [1600, 857, 31, 30], [1780, 862, 29, 26]]);
/** A leap leaves the ground and comes down again. */
const arc = (high, frames) => off(frames.map((_, i) => Math.round(Math.sin((i / (frames.length - 1)) * Math.PI) * high)), frames);

// Each pose sheet the engine gets (buildPose in smash-poses.js); `pmd`: the PMD sprite's anim its rows not drawn on the sheet show, its
// blow on the pose's; without it they show the pose from the side. The basic attacks' hits are in patch 114.
const POSES = {
  // basic attacks and quick moves
  HeadLunge: { side: LUNGE, ticks: [3, 3, 3, 6, 4, 3], hit: 3, pmd: 'Attack' },
  TailRound: { side: WHIRL, ticks: [3, 2, 2, 4, 2, 2, 2, 2, 2, 4, 2, 2, 2, 3], hit: 3, pmd: 'Swing' },
  BrowRam: { side: pick(RAM, [0, 1, 2, 3, 4, 7, 8]), ticks: [3, 3, 3, 4, 4, 4, 3], hit: 3, pmd: 'Attack' },
  TailSnap: { side: off([0, 4, 10, 12, 8, 0], but(SNAP, [2, 4], { air: true })), ticks: [3, 3, 4, 3, 4, 4], hit: 2, pmd: 'Swing' },
  TailArch: { side: but(pick(ARCH, [0, 2, 4, 5, 6, 7, 8, 9, 10, 11]), [4, 5, 6, 7], { air: true }), ticks: [3, 3, 3, 4, 4, 3, 3, 3, 3, 3], hit: 4, pmd: 'Swing' },
  Frenzy: { side: FRENZY, ticks: [4, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 4], hit: 2, pmd: 'Attack' },
  FlatDrop: { side: off([0, 8, 0, 0, 0, 0], FLAT), ticks: [3, 4, 6, 5, 4, 3], hit: 2, pmd: 'Hop' },
  CryUp: { side: pick(CRY, [0, 1, 2, 3, 3, 0]), ticks: [3, 3, 3, 6, 5, 3], hit: 3, pmd: 'Shoot' },
  PawPounce: { side: off([0, 0, 6, 0, 0, 0], [...POUNCE, GNAW[2], GNAW[3], GNAW[4]]), ticks: [3, 3, 4, 5, 4, 3], hit: 2, pmd: 'Attack' },
  SomerSlam: { side: arc(16, FLIP), ticks: [2, 2, 2, 2, 2, 2, 3, 3, 4], hit: 6, pmd: 'Hop' },
  BoundKick: { side: off([0, 6, 10, 8, 0, 0], [DASH[0], DASH[2], DASH[4], DASH[5], LANDS[2], LANDS[2]]), ticks: [3, 3, 3, 3, 5, 4], hit: 4, pmd: 'Hop' },
  Scampers: { side: RUN, ticks: [3, 3, 3, 3, 3, 3], pmd: { anim: 'Walk', frames: [0, 1, 2, 3, 4, 5] } },
  SideTumble: { side: off(6, pick(FLIP, [1, 2, 3, 4, 5, 6, 7])), ticks: [2, 2, 2, 2, 2, 2, 2], pmd: { anim: 'Rotate', frames: [0, 1, 2, 3, 5, 6, 7] } },
  // its moves
  Ducks: { side: [CROUCH[0], CROUCH[0]], ticks: [6, 6], pmd: { anim: 'Charge', frames: [4, 5] } },
  LowShot: { side: [CROUCH[0], CROUCH[1], CROUCH[1]], ticks: [4, 6, 6], hit: 1, pmd: 'Shoot' },
  Charges: { side: off(3, pick(RAM, [3, 4, 5])), ticks: [3, 3, 3], pmd: { anim: 'Walk', frames: [1, 3, 5] } },
  Leaps: { side: [JUMP[1], ...off([4, 10, 14, 10], pick(JUMP, [2, 3, 4, 6]))], ticks: [4, 4, 5, 5, 5], hit: 2, pmd: 'Hop' },
  Brakes: { side: [BRAKES[0], BRAKES[0]], ticks: [6, 6], pmd: { anim: 'Hurt', frames: [0, 0] } },
  RearsUp: { side: REAR, ticks: [6, 8, 8], pmd: { anim: 'Hop', frames: [3, 4, 5] } },
  SteelTail: { side: but(but(STEEL_TAIL, [4], { air: true }), [1, 2, 3, 4, 5], { lit: STEEL, tail: true }), ticks: [4, 3, 3, 4, 5, 4, 4, 3, 3], hit: 4, pmd: 'Swing' },
  TailSwing: { side: SWIFT, ticks: [4, 4, 4, 4, 4, 5, 5, 4], hit: 5, pmd: 'Swing' },
  TailSwish: { side: TAUNT, ticks: [4, 4, 4, 4, 4, 4, 4, 4, 4, 4], pmd: { anim: 'Idle', frames: [0, 0, 0, 0, 0, 1, 1, 1, 1, 1] } },
  Sways: { side: SWAY, ticks: [4, 4, 4, 4, 4, 4], pmd: { anim: 'Walk', frames: [0, 1, 2, 3, 4, 5] } },
  StandsFirm: { side: FIRM, ticks: [6, 6, 6, 6, 6, 5, 5], pmd: { anim: 'Charge', frames: [0, 2, 3, 4, 5, 7, 9] } },
  Winces: { side: pick(HURT, [0, 1]), ticks: [5, 6], pmd: { anim: 'Hurt', frames: [0, 1] } },
  TumblesBack: { side: off([4, 6], pick(HURT, [2, 3])), ticks: [5, 5], pmd: { anim: 'Hurt', frames: [0, 1] } },
  Dazed: { side: DIZZY, ticks: [4, 4, 4, 4, 4, 4], pmd: { anim: 'Hurt', frames: [0, 0, 1, 1, 0, 0] } },
  Drops: { side: off([10, 10], [FALLS[0], FALLS[0]]), ticks: [5, 5], pmd: { anim: 'Hop', frames: [6, 7] } },
  Huddles: { side: [GUARD[0], GUARD[0]], ticks: [6, 6], pmd: { anim: 'Hurt', frames: [0, 0] } },
  BeamStance: { side: BEAM, ticks: [5, 5, 5, 8, 6, 6, 6, 6], hit: 4, pmd: 'Shoot' },
  TailShines: { side: WHITE_TAIL, ticks: [4, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5], pmd: { anim: 'Charge', frames: [0, 1, 2, 3, 4, 4, 5, 6, 7, 8, 9] } },
  Shouts: { side: SHOUT, ticks: [5, 5, 5, 5, 5], hit: 1, pmd: 'Shoot' },
  DigsIn: { side: DIG, ticks: [5, 4, 4, 4], pmd: { anim: 'Charge', frames: [2, 3, 4, 5] } },
  DigsOut: { side: off([4, 12, 6, 0], COMES_UP), ticks: [4, 5, 5, 5], hit: 0, pmd: { anim: 'Hop', frames: [3, 5, 7, 9] } },
  SitsUp: { side: [SITS[0], SITS[0]], ticks: [8, 8], pmd: { anim: 'Charge', frames: [0, 1] } },
  Win: { viewer: [LEAP[0], ...arc(18, pick(FLIP, [1, 2, 3, 4, 5, 6, 7])), LEAP[2], HAPPY[0], HAPPY[1], HAPPY[2], HAPPY[1], HAPPY[0]], ticks: [6, 3, 3, 3, 3, 3, 3, 3, 6, 9, 9, 9, 9, 60] },
}; // prettier-ignore

const numbers = (colour) => colour.split(',').map(Number);
const img = smashSheet('eevee_sprite_sheet_credits_desc_by_xxalexsmashxx_dkvzzyu.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 100), AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // prettier-ignore

/** The pixels of a frame as 'r,g,b' of the sheet, of its own colours; without `air`, but for the pieces that do not hang together with its largest drawing. */
function cutOut({ box: [x0, y0, w, h], air, lit, shines, dust }) {
  const known = { ...(air && AIR), ...COLOURS, ...lit };
  // the light on its shining tail has a hundred shades
  const inLight = (colour) => { const [least, ...rest] = numbers(colour).sort((a, b) => a - b); return rest[1] < 110 ? '0,0,0' : least > 236 ? SHINING[0] : least > 140 ? SHINING[1] : null; }; // prettier-ignore
  const kept = (colour) => (colour === BACKGROUND || (dust && colour === DUST) ? null : known[colour] ? colour : shines ? inLight(colour) : null);
  const px = Array.from({ length: w * h }, (_, i) => kept(at(x0 + (i % w), y0 + Math.floor(i / w))));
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
  return px.map((colour, i) => (air || own.has(i) ? colour : null));
}

/** A frame PMD's size and in its colours, as a picture of its own with 1 px round it (drawSmall), its eyes as PMD's, its mouth red if open; and where its eyes are. */
function drawing(frame) {
  const [, , w, h] = frame.box, px = cutOut(frame), get = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? px[y * w + x] : null); // prettier-ignore
  const left = frame.air ? smearOf({ box: [0, 0, w, h], smear: Object.keys(AIR) }, (x, y) => get(x, y) || BACKGROUND, BACKGROUND) : new Set(); // prettier-ignore
  const known = { ...COLOURS, ...frame.lit, ...Object.fromEntries(SHINING.map((colour) => [colour, colour])) }, isAir = (x, y) => left.has(`${x},${y}`);
  const isEdge = (x, y) => known[get(x, y)] === BLACK && AROUND.some(([dx, dy]) => !get(x + dx, y + dy) || isAir(x + dx, y + dy));
  const colourAt = (x, y) => (!get(x, y) || isEdge(x, y) ? null : isAir(x, y) ? AIR[get(x, y)] : known[get(x, y)]);
  const small = drawSmall({ w, h, scale: SCALE, colourAt, isEdge, lineWeight: LINE_WEIGHT }), toSmall = (v) => Math.floor((v + 0.5) * SCALE) + 1;
  const placesOf = (isIt) => [...px.keys()].filter((i) => px[i] && isIt(px[i])).map((i) => [toSmall(i % w), toSmall(Math.floor(i / w))]);
  // the light in its eye, on the sheet's 3 px: PMD draws one of black over it
  const eyes = placesOf((colour) => colour === '255,255,240'), mouth = placesOf((colour) => COLOURS[colour] === RED); // prettier-ignore
  const put = (x, y, colour) => small.data.set([...numbers(colour), 255], (y * small.width + x) * 4);
  for (const [x, y] of eyes) put(x, y, BLACK), put(x, y - 1, BLACK);
  if (mouth.length > 2) for (const p of mouth) put(...p, RED);
  return { small, eyes };
}

/** The pixels whose middle is its mouth: between and under its eyes; its eyes shut or turned away, before its trunk. */
function head(px, w, h, { eyes, mouth }) {
  if (mouth) return [mouth];
  if (eyes.length) return eyes.map(([x, y]) => [x, y + 3]);
  const { x, y } = trunk({ w, h, body: Array.from({ length: w * h }, (_, i) => px[i * 4 + 3]) });
  return [[x + 4, y - 2]];
}

/** The poses of a row of the sheet, PMD's size. */
const BODY = new Set([...Object.values(COLOURS), ...Object.values(STEEL), ...SHINING]);
const posesOf = (frames) =>
  frames.map((frame) => {
    const { small, eyes } = drawing(frame);
    const pose = cutPose({ img: small, toColour: (colour) => colour, isBody: (colour) => BODY.has(colour), head }, [0, 0, small.width, small.height], { base: Math.round((frame.base - frame.box[1]) * SCALE) + 2, eyes, mouth: frame.mouth }); // prettier-ignore
    const middle = trunk(pose), hand = pose.hand ?? middle; // prettier-ignore
    return { ...pose, centroid: middle, hand };
  });

/** `read`, which reads each of its PMD sheets once only: many poses share one. */
const once = (read, kept = new Map()) => (anim) => kept.get(anim) || kept.set(anim, read(anim)).get(anim);
const { species, table, pmdSheet, pmdMarkers } = pmdSprite(DEX);
const look = { poses: posesOf, table, pmdSheet: once(pmdSheet), pmdMarkers: once(pmdMarkers) };
const built = Object.entries(POSES).map(([name, spec]) => {
  const pmd = typeof spec.pmd === 'string' ? { anim: spec.pmd, frames: beside(species.anims[spec.pmd], spec.ticks.length, spec.hit) } : spec.pmd; // prettier-ignore
  return buildPose(name, { ...spec, pmd }, look);
});
const shades = (colours) => new Map(Object.entries(colours).map(([colour, to]) => [colour, numbers(to)]));
writeLooks([
  { dex: `${DEX}s`, built, species },
  { dex: `${DEX}s`, shiny: true, built, colours: shades(SHINY), species },
  { dex: `${SKIN}s`, built, colours: shades(ALTERNATE), species: pmdSprite(SKIN).species },
]);
console.log(built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
