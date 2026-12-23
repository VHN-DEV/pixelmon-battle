// Builds the poses Decidueye has for its basic attacks and its own looks of moves (engine patch 58-decidueye-moves) from XxAlexsmashxX's
// Smash-style sheet "Decidueye" (deviantart.com/xxalexsmashxx; kept in docs/smash). Decidueye (0724) keeps its PMD sheets for everything
// else; the engine adds these poses to them as it loads them (engine patch 25-sheet-art). Hisuian Decidueye (0724h) is drawn otherwise and
// has none of them. How to do the same for another Pokémon: docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/0724s/<Pose>.png and its markers in public/baked2/0724s.json
//   the same in public/baked2/shiny
//   the poses' table: public/assets/sprites/anims.json, 0724s (Decidueye is a species of the site)
//
// How the poses are laid out and baked: smash-poses.js. The sheet draws Decidueye 55 px tall, PMD 28: every pose is cut down by one SCALE,
// so that it neither swells nor shrinks as it goes from one to the other (tests/sprites/smash-poses.test.js), and takes PMD's colours.
// The head marker is at its beak; the hand marker at the tip of its foremost wing, or of the arrow on its bow.
//
// Run from the repository root: node tools/sprites/decidueye-smash.js   (it writes all of the above again each time)
const { bakedSprite, beside, buildPose, cutPose, smashSheet, smearOf, trunk, writeLooks } = require('./smash-poses');

const DEX = '0724';
const TABLE = 'public/assets/sprites/anims.json';
const SCALE = 0.52;

// The sheet's colours to PMD Decidueye's. Its greens and its light brown have a third shade in PMD's, where the light falls on them (LIT).
const BLACK = '0,0,0', GREEN = '8,97,63', DARK_GREEN = '14,69,37', BROWN = '188,124,82', DARK_BROWN = '148,95,58', CREAM = '204,204,196', GREY = '140,140,135', WHITE = '232,232,223', RED = '231,101,46', DARK_RED = '181,68,20', BEAK = '20,92,107', DARK_BEAK = '12,54,63', BLOOD = '112,7,7'; // prettier-ignore
const LIT = { [GREEN]: '11,130,85', [BROWN]: '202,152,119' };
const COLOURS = {
  '0,168,121': GREEN, '0,118,85': GREEN, '11,100,73': DARK_GREEN, '5,79,46': DARK_GREEN, '0,67,48': DARK_GREEN, '32,55,41': '12,54,63', '18,31,24': BLACK,
  '219,167,118': BROWN, '187,116,49': BROWN, '161,112,81': DARK_BROWN, '136,80,48': DARK_BROWN, '96,56,32': DARK_BROWN, '149,73,49': DARK_BROWN, '113,78,57': DARK_BROWN, '208,196,117': LIT[BROWN], '255,235,194': LIT[BROWN],
  '243,240,220': CREAM, '246,239,235': CREAM, '255,255,235': CREAM, '197,179,167': GREY, '125,131,155': GREY, '109,122,123': GREY, '144,151,128': GREY,
  '244,242,244': WHITE, '225,225,225': WHITE, '248,248,248': WHITE, '255,255,255': WHITE, '254,254,254': WHITE, '250,250,250': WHITE, '184,224,248': WHITE, '224,248,248': WHITE, '217,255,255': WHITE, '231,231,239': WHITE,
  '236,113,74': RED, '196,63,21': RED, '184,54,48': DARK_RED, '232,104,0': RED, '199,21,21': BLOOD, '33,81,103': BEAK, '31,71,85': DARK_BEAK, '0,173,214': BEAK,
  '39,117,41': GREEN, '63,159,73': GREEN, '209,233,185': CREAM, '248,192,0': RED,
}; // prettier-ignore
/** What is drawn into the poses besides its body, kept without the body's outline: wings of leaf green light, wings of steel, the arrow
 *  lit up, the eyes of its shadow. */
const EFFECTS = {
  '205,255,207': '232,255,214', '86,255,90': '122,240,72',
  '239,239,247': '246,249,255', '192,192,224': '204,212,236', '160,160,192': '158,170,206', '247,247,247': '246,249,255', '224,224,224': '204,212,236',
  '244,234,34': '255,226,70', '186,19,19': '255,58,40',
}; // prettier-ignore
const BODY = new Set([...Object.values(COLOURS), ...Object.values(LIT), BLACK]);
/** PMD Decidueye's colours in its shiny sheets, and those of a smear, one shade of blue off (drawing). */
const SHINY = new Map(Object.entries({
  '231,101,46': [214, 57, 0], '181,68,20': [156, 0, 0], '8,97,63': [32, 104, 128], '11,130,85': [64, 136, 160], '14,69,37': [0, 72, 88], '188,124,82': [56, 88, 96], '202,152,119': [88, 120, 112], '148,95,58': [32, 64, 72],
}).flatMap(([from, [r, g, b]]) => [[from, [r, g, b]], [from.replace(/\d+$/, (blue) => +blue + 1), [r, g, b + 1]]])); // prettier-ignore

// The poses, [x, y, w, h] on the sheet, under the sheet's own headings. `base`: the y of the ground under a row, or null: each frame's own
// lowest pixel; `how`: smear, the colours of what a blow leaves in the air; left: they face left; dotted: with a haze of dots, left out.
const row = (base, boxes, how) => boxes.map((box) => ({ base: base ?? box[1] + box[3], box, ...how }));
const pick = (frames, order) => order.map((i) => frames[i]);
const SMEAR = { smear: ['219,167,118', '161,112,81'] };
const SWEEP = row(454, [[21, 402, 71, 52], [97, 387, 73, 67], [170, 391, 65, 63], [248, 391, 68, 63], [327, 391, 70, 63], [406, 392, 50, 62], [461, 398, 36, 56], [508, 399, 38, 55], [557, 398, 36, 56], [604, 398, 35, 56]], SMEAR); // "Attacks"
const TWIRL = row(454, [[649, 393, 70, 61], [727, 393, 71, 61], [806, 391, 68, 63], [885, 386, 77, 68], [967, 388, 78, 66], [1054, 386, 77, 68], [1137, 388, 79, 66], [1224, 386, 68, 68]], SMEAR); // ... and an arrow twirled round its wing
const KICK = row(791, [[25, 736, 34, 55], [70, 736, 38, 55], [116, 739, 44, 52], [169, 739, 71, 53]]); // "(Tilt)"
const RUSH = row(791, [[409, 739, 71, 52], [487, 740, 71, 51], [570, 753, 62, 30]]); // beside it, and its "(B + Left/Right)"
const FLAP = row(906, [[22, 846, 54, 60], [85, 845, 54, 58], [148, 843, 48, 60], [204, 842, 33, 61], [244, 842, 33, 61]], SMEAR); // its "(Aerial)"
const STEEL = row(989, [[24, 934, 34, 55], [69, 934, 38, 55], [118, 933, 36, 56], [165, 933, 35, 56], [210, 928, 70, 61], [288, 928, 71, 61], [367, 926, 68, 63], [446, 927, 68, 62]], { left: true }); // under it
const CALL = row(1141, [[25, 1087, 71, 52], [106, 1078, 65, 63], [184, 1078, 68, 63], [258, 1079, 50, 62], [313, 1085, 36, 56], [360, 1086, 38, 55], [409, 1086, 34, 55]], SMEAR); // "Up + A"
const BEAT = row(1245, [[22, 1194, 71, 51], [99, 1183, 54, 58], [163, 1184, 48, 58], [216, 1184, 57, 59], [278, 1194, 71, 51]], SMEAR); // "(Up Tilt)"
const FLIP = row(1376, [[25, 1319, 34, 55], [70, 1319, 38, 55], [119, 1318, 36, 56], [165, 1313, 70, 61], [247, 1300, 59, 76], [316, 1313, 74, 60], [399, 1313, 60, 76], [466, 1318, 63, 60]]); // its "(Aerial)"
const CLOAK = row(1494, [[23, 1436, 45, 58], [591, 1435, 86, 59]]); // "Down + A", facing the viewer
const SLIDE = row(1597, [[18, 1541, 71, 52], [95, 1542, 71, 52], [172, 1548, 80, 49]]); // "(Down Tilt)"
const DIVE = row(1696, [[22, 1630, 71, 50], [106, 1641, 57, 47], [171, 1645, 71, 51]], { dotted: true }); // its "(Aerial)"
const BOW = row(1791, [[20, 1724, 71, 67], [102, 1733, 66, 58], [180, 1729, 64, 62], [248, 1728, 67, 63], [330, 1728, 66, 63], [409, 1728, 68, 63]], SMEAR); // "(B)"
const LIT_BOW = row(2885, [[511, 2827, 66, 58], [589, 2823, 64, 62]]); // ... its arrow lit up: the end of the "Final Smash"
const FADE = row(2007, [[29, 1951, 26, 56], [64, 1950, 29, 57], [234, 1948, 71, 56]]); // "(B + Up)", without what is half gone: the engine fades it
const SINK = row(2086, [[30, 2030, 26, 56], [79, 2034, 28, 52], [120, 2058, 39, 28]]); // "(B + Down)": into its shadow...
const RISE = row(2085, [[206, 2030, 48, 56], [260, 2030, 51, 54], [324, 2023, 86, 59], [424, 2025, 86, 58]]); // ... and out of it, facing the viewer
const GUARD = row(2266, [[320, 2211, 34, 55], [365, 2211, 38, 55]]); // "(Guarding)"
const HAIL = row(2274, [[550, 2214, 46, 60]]); // beside it
const LEAP_KICK = row(2398, [[24, 2346, 71, 52], [102, 2347, 71, 51], [188, 2339, 71, 50], [279, 2340, 85, 53]]); // "Grab"
const HOVER = row(2588, [[27, 2536, 71, 51], [108, 2523, 62, 58], [175, 2528, 54, 60], [238, 2522, 54, 58], [302, 2523, 48, 58], [355, 2523, 57, 59], [416, 2527, 57, 59], [483, 2528, 54, 60], [544, 2537, 71, 51]], SMEAR); // "Taunt", and its jumps
const WIN = row(2677, [[28, 2621, 26, 56], [64, 2622, 34, 55], [109, 2622, 38, 55], [158, 2621, 36, 56], [205, 2621, 35, 56], [249, 2620, 53, 57], [308, 2620, 52, 57]]); // "Win"
const RAISE = row(2800, [[24, 2745, 34, 55], [69, 2745, 38, 55], [118, 2744, 36, 56], [165, 2744, 35, 56], [210, 2741, 50, 59], [268, 2744, 46, 56], [321, 2745, 45, 55]]); // "(Final Smash)"
const RUN = row(265, [[21, 212, 71, 51]]); // "Running"
// on the right of the sheet, without headings
const STEEL_CUT = row(null, [[2152, 1380, 74, 56], [2240, 1384, 80, 56]], { left: true, dotted: true });
const AIM = row(null, [[1893, 1375, 71, 61], [1886, 1467, 83, 67], [1999, 1473, 83, 66]], { left: true });
const CROSS = row(null, [[1882, 1593, 70, 54], [1968, 1589, 92, 54]], { left: true });
const KICKS = row(1807, [[2176, 1753, 71, 50], [2267, 1754, 85, 53], [2366, 1753, 71, 50], [2456, 1754, 86, 49]]);
const LEAF = row(1889, [[2055, 1834, 34, 55], [2100, 1834, 38, 55], [2149, 1833, 36, 56], [2196, 1833, 35, 56], [2241, 1828, 70, 61], [2319, 1828, 71, 61], [2398, 1826, 68, 63], [2477, 1827, 68, 62]]); // the "Left/Right Smash", all of the wing alight
const LEAF_FADES = row(1962, [[2316, 1901, 71, 61], [2395, 1899, 68, 63], [2474, 1900, 68, 62]]);
const LOOP = row(2720, [[1846, 2666, 71, 52], [1924, 2667, 71, 51], [2008, 2677, 62, 30], [2080, 2668, 71, 50], [2171, 2669, 85, 53], [2272, 2670, 57, 47], [2350, 2665, 47, 57], [2413, 2670, 57, 47], [2478, 2674, 71, 51]], { dotted: true }); // "Side B or Grab"
const CLIMB = row(2798, [[1895, 2746, 71, 52], [1975, 2747, 71, 51], [2058, 2735, 32, 59], [2108, 2737, 71, 56]]); // "Up B"

const THREE = (count) => Array(count).fill(3);
// Each pose sheet the engine gets (buildPose in smash-poses.js); `pmd`: the PMD sprite's anim its rows not drawn on the sheet show, and
// which frame of that strikes. BraveDive, SteelSpin, WingCross and SideStep mean what Talonflame's do, so that its looks of moves (patch
// 55) serve both. The basic attacks' hits are in patch 58-decidueye-moves.
const POSES = {
  // basic attacks and quick moves
  WingCross: { side: pick(SWEEP, [0, 2, 4, 5, 6, 8]), ticks: [3, 3, 3, 3, 3, 4], hit: 3, pmd: ['Swing', 5] },
  WingRise: { side: pick(SWEEP, [0, 1, 2, 3]), ticks: [4, 3, 4, 5], hit: 1, pmd: ['Swing', 5] },
  QuillTwirl: { side: TWIRL, ticks: [3, 3, 3, 3, 3, 3, 3, 4], hit: 3, pmd: ['Double', 6] },
  TalonKick: { side: KICK, ticks: [3, 3, 3, 8], hit: 3, pmd: ['Attack', 6] },
  SlideKick: { side: SLIDE, ticks: [3, 3, 9], hit: 2, pmd: ['Attack', 6] },
  WingBeat: { side: BEAT, ticks: [4, 3, 3, 3, 4], hit: 1, pmd: ['Hop', 4] },
  TalonDive: { side: DIVE, ticks: [5, 7, 5], hit: 1, pmd: ['Attack', 6] },
  KickFlurry: { side: KICKS, ticks: [3, 6, 3, 8], hit: 1, pmd: ['Double', 6] },
  CloakOpen: { viewer: CLOAK, ticks: [7, 16], hit: 1, pmd: ['Charge', 5] },
  QuillShot: { side: BOW, ticks: [4, 4, 6, 3, 4, 5], hit: 3, pmd: ['Shoot', 3] },
  FadeAway: { side: pick(FADE, [0, 1, 1, 0]), ticks: [2, 6, 6, 3], pmd: ['Rotate'] },
  Sprint: { side: [...RUN, RUSH[1]], ticks: [8, 8], pmd: ['Attack', 6] },
  // its own looks of moves
  BowAim: { side: [AIM[0], BOW[0], AIM[1], AIM[2], ...pick(BOW, [4, 5])], ticks: [4, 5, 20, 6, 5, 5], hit: 3, pmd: ['Shoot', 3] },
  BowGleam: { side: [...LIT_BOW, BOW[3]], ticks: [4, 4, 5], hit: 2, pmd: ['Shoot', 3] },
  LeafSpin: { side: [...LEAF.slice(0, 7), ...LEAF_FADES.slice(1)], ticks: [3, 3, 3, 8, 2, 3, 4, 4, 4], hit: 4, pmd: ['Swing', 5] },
  LeafFlip: { side: FLIP, ticks: [3, 3, 3, 2, 3, 3, 3, 5], hit: 3, pmd: ['Rotate'] },
  SteelSpin: { side: pick(STEEL, [3, 3, 4, 5, 6, 7, 0]), ticks: [6, 2, 2, 3, 3, 3, 3], hit: 3, pmd: ['Swing', 5] },
  SteelCut: { side: STEEL_CUT, ticks: [4, 8], hit: 1, pmd: ['Swing', 5] },
  BraveDive: { side: [RUSH[1], RUSH[2], HOVER[5], HOVER[1], RUN[0]], ticks: [6, 30, 4, 4, 4], hit: 1, pmd: ['Attack', 6] },
  LeapKick: { side: LEAP_KICK, ticks: [4, 4, 4, 8], hit: 3, pmd: ['Attack', 6] },
  LoopBack: { side: LOOP, ticks: THREE(9), hit: 4, pmd: ['Attack', 6] },
  SkyLeap: { side: CLIMB, ticks: [4, 4, 8, 6], hit: 2, pmd: ['Hop', 4] },
  CrossFling: { side: CROSS, ticks: [6, 8], hit: 1, pmd: ['Swing', 5] },
  LeafFlap: { side: FLAP, ticks: [5, 3, 3, 4, 4], hit: 1, pmd: ['Shoot', 3] },
  WingCall: { side: CALL, ticks: [4, 4, 5, 3, 4, 4, 4], hit: 3, pmd: ['Swing', 5] },
  WingRaise: { side: RAISE, ticks: [3, 3, 4, 4, 4, 5, 6], hit: 4, pmd: ['Charge', 5] },
  HoverBeat: { side: HOVER, ticks: THREE(9), hit: 3, pmd: ['Charge', 5] },
  WingHail: { side: HAIL, ticks: [8], pmd: ['Charge'] },
  CloakGuard: { side: GUARD, ticks: [4, 8], pmd: ['Charge'] },
  ShadowSink: { side: SINK, ticks: [4, 4, 4], pmd: ['Charge'] },
  ShadowRise: { viewer: RISE, ticks: [3, 3, 4, 6], hit: 2 },
  Win: { viewer: WIN, ticks: [8, 6, 5, 5, 6, 6, 50] },
}; // prettier-ignore

const img = smashSheet('decidueye_sprite_sheet_credits_desc_by_xxalexsmashxx_dlld35a.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0);
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // prettier-ignore

/** Whether a pixel is of a dot of a haze: no more than 6 px that touch each other and nothing else. */
function isDot(x, y) {
  const dot = [[x, y]],
    seen = new Set([`${x},${y}`]);
  for (let i = 0; i < dot.length && dot.length < 7; i++)
    for (const [dx, dy] of AROUND) {
      const next = [dot[i][0] + dx, dot[i][1] + dy];
      if (at(...next) !== BACKGROUND && !seen.has(next.join())) (dot.push(next), seen.add(next.join()));
    }
  return dot.length < 7;
}

/** Whether the light falls on a pixel: no more than 3 px under the top of what is of its colour. */
const isLit = (x, y, colour) => [1, 2, 3].some((up) => at(x, y - up) !== colour);

/** A frame in PMD's colours, as a picture of its own. The smear is one shade of blue off, so that it is not taken for the body. */
function drawing({ box: [x0, y0, w, h], smear, dotted }) {
  const data = new Uint8Array(w * h * 4),
    blurred = smearOf({ box: [x0, y0, w, h], smear }, at, BACKGROUND);
  for (let y = y0; y < y0 + h; y++)
    for (let x = x0; x < x0 + w; x++) {
      const colour = at(x, y);
      if (colour === BACKGROUND || (dotted && isDot(x, y))) continue;
      const isDark = colour.split(',').reduce((sum, v) => sum + +v, 0) < 60,
        own = isDark ? BLACK : COLOURS[colour];
      const to = LIT[own] && isLit(x, y, colour) ? LIT[own] : own || EFFECTS[colour];
      if (!to) throw new Error(`frame ${[x0, y0]}: the colour ${colour} at ${[x, y]} is not in COLOURS`);
      const [r, g, b] = to.split(',').map(Number);
      data.set([r, g, blurred.has(`${x},${y}`) ? b + 1 : b, 255], ((y - y0) * w + x - x0) * 4);
    }
  return { width: w, height: h, data };
}

/** The head's pixels, whose middle is its beak: those of the beak; or, seen from behind or as a shadow, the greens of its hood. */
function head(px, w, h) {
  const beak = [],
    hood = [],
    top = [];
  for (let i = 0; i < w * h; i++) {
    const colour = px[i * 4 + 3] && px.subarray(i * 4, i * 4 + 3).join(),
      at = [i % w, Math.floor(i / w)];
    if (colour === BEAK || colour === DARK_BEAK) beak.push(at);
    if (colour === GREEN || colour === LIT[GREEN]) hood.push(at);
    if (colour && at[1] < h * 0.35) top.push(at);
  }
  // (its claws are of the beak's colour too: only what is near the hood)
  const mean = (i) => hood.reduce((sum, p) => sum + p[i], 0) / hood.length;
  const near = beak.filter(([x, y]) => Math.hypot(x - mean(0), y - mean(1)) < 9);
  return near.length ? near : hood.length ? hood : top;
}

/** The poses of a row of the sheet, PMD's size. */
const poses = (frames, behind, { viewer }) =>
  frames.map((frame) => {
    const own = drawing(frame),
      how = { base: frame.base - frame.box[1], scale: SCALE, left: frame.left, viewer, hand: [0.15, 0.7] };
    const pose = cutPose(
      { img: own, toColour: (colour) => colour, isBody: (colour) => BODY.has(colour), head },
      [0, 0, own.width, own.height],
      how,
    );
    return { ...pose, centroid: trunk(pose) };
  });

const { species, ...sprite } = bakedSprite(DEX, TABLE);
const built = Object.entries(POSES).map(([name, spec]) => {
  const [anim, blow = null] = spec.pmd || [],
    pmd = anim && { anim, frames: beside({ ...species.anims[anim], hit: blow }, spec.ticks.length, spec.hit) };
  return buildPose(name, { ...spec, pmd }, { poses, ...sprite });
});
writeLooks(
  [
    { dex: `${DEX}s`, built, species },
    { dex: `${DEX}s`, shiny: true, built, colours: SHINY, species },
  ],
  TABLE,
);
console.log(built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
