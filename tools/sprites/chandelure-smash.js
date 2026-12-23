// Builds the poses Chandelure has for its basic attacks and its own looks of moves (engine patch 63-chandelure-moves) from XxAlexsmashxX's
// Smash-style sheet "Chandelure" (deviantart.com/xxalexsmashxx; kept in docs/smash). Chandelure (0609) keeps its PMD sheets for everything
// else; the engine adds these poses to them as it loads them (engine patch 25-sheet-art). How to do the same for another Pokémon:
// docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/0609s/<Pose>.png and its markers in public/baked2/0609s.json
//   the same in public/baked2/shiny
//   the poses' table: public/assets/sprites/anims.json, 0609s (Chandelure is a species of the site)
//
// How the poses are laid out and baked: smash-poses.js. The sheet draws Chandelure 50 px tall and wide, PMD 31 by 35: every pose is cut
// down by one SCALE, so that it neither swells nor shrinks as it goes from one to the other (tests/sprites/smash-poses.test.js), and takes
// PMD's colours. The head marker is between its eyes; where it breathes fire (`fire`) it is in the flame on its head, that the fire
// comes out of, as in the anime. The hand marker is at the tip of its foremost arm.
//
// Run from the repository root: node tools/sprites/chandelure-smash.js   (it writes all of the above again each time)
const { bakedSprite, beside, buildPose, cutPose, smashSheet, smearOf, trunk, writeLooks } = require('./smash-poses');

const DEX = '0609';
const TABLE = 'public/assets/sprites/anims.json';
const SCALE = 0.7;
const FLOATS = 4; // px on the sheet its lowest tip is under the ground's line, as PMD's is

// The sheet's colours to PMD Chandelure's. Its metal is kept black until it has been cut down, so that its thin arms do not break (METAL).
const FLAME = '156,132,188', FLAME_EDGE = '115,82,230', FLAME_HEART = '156,206,252', GLASS = '112,144,227', GLASS_SHADE = '132,140,220', PANE = '156,206,252', EYE = '255,230,32', DARK = '16,16,16', LIGHT = '19,19,19'; // prettier-ignore
const COLOURS = {
  '65,41,180': FLAME_EDGE, '61,38,168': GLASS_SHADE, '115,82,230': FLAME, '172,164,246': FLAME_HEART,
  '113,79,230': GLASS_SHADE, '164,154,245': GLASS, '197,213,213': PANE, '178,191,193': PANE, '248,249,249': PANE, '123,139,139': GLASS_SHADE, '105,126,130': GLASS_SHADE,
  '255,230,32': EYE, '254,174,7': EYE,
  '13,13,23': DARK, '14,14,27': DARK, '15,15,28': DARK, '28,29,45': LIGHT, '32,33,53': LIGHT, '37,38,61': LIGHT,
}; // prettier-ignore
const METAL = { [DARK]: [49, 49, 49], [LIGHT]: [90, 90, 90] };
/** What is drawn into the poses besides its body, kept without the body's outline: the lines it comes back in, the dust it raises. */
const EFFECTS = { '255,0,255': '226,96,255', '192,242,250': '222,250,255', '255,255,255': '244,246,252', '206,202,227': '206,202,227' }; // prettier-ignore
/** The smear of a blow, one shade of blue off its flame's. */
const SMEAR_COLOUR = [150, 116, 247];
const BODY = new Set([...Object.values(COLOURS), '0,0,0']);
/** PMD Chandelure's colours in its shiny sheets. */
const SHINY = new Map(Object.entries({
  [FLAME_EDGE]: [204, 74, 0], [FLAME]: [255, 132, 0], [GLASS]: [255, 195, 84], [PANE]: [255, 195, 84], [GLASS_SHADE]: [255, 161, 0], [EYE]: [248, 95, 166], '49,49,49': [47, 58, 39], '90,90,90': [74, 97, 77], [SMEAR_COLOUR]: [255, 150, 40],
})); // prettier-ignore

// The poses, [x, y, w, h] on the sheet, under the sheet's own headings. `base`: the y its lowest tip has under a row as it stands; `how`:
// left: they face, or strike, left; fire: it breathes fire.
const row = (base, boxes, how) => boxes.map((box) => ({ base, box, ...how }));
const pick = (frames, order) => order.map((i) => frames[i]);
const LASH = row(437, [[24, 386, 49, 51], [80, 387, 29, 50], [116, 388, 58, 49], [181, 387, 74, 53], [260, 386, 77, 59], [343, 387, 59, 50]]); // "Attacks"
const LASH_BACK = row(437, [[410, 386, 29, 51], [447, 388, 39, 49], [494, 388, 61, 49], [562, 387, 75, 50], [645, 387, 76, 50], [729, 387, 41, 50]]); // ... turned away
const CHOP = row(437, [[944, 404, 49, 32], [998, 387, 32, 50], [1037, 407, 52, 31], [1101, 389, 56, 57], [1440, 415, 43, 34], [1497, 387, 36, 50]]); // ... with its flame
const PULSE = row(533, [[24, 483, 51, 50], [79, 485, 46, 48], [131, 486, 45, 47], [182, 481, 58, 51], [691, 481, 50, 51], [763, 484, 50, 48]]); // its "(Aerial)"
const FIRE = row(680, [[25, 630, 48, 50], [76, 628, 33, 52], [117, 633, 27, 47], [151, 653, 50, 34], [207, 652, 51, 33], [266, 633, 29, 47], [305, 629, 36, 51]], { fire: true }); // "Left/Right Smash"
const SCOOP = row(775, [[24, 724, 31, 51], [63, 725, 44, 50], [115, 725, 46, 50], [164, 725, 72, 62], [242, 725, 57, 57], [305, 725, 43, 50]]); // "(Tilt)"
const HAMMER = row(775, [[394, 724, 32, 51], [435, 725, 32, 50], [474, 727, 66, 67], [548, 751, 50, 37], [603, 725, 36, 50]]);
const DRILL = row(777, [[955, 744, 49, 32], [1009, 744, 51, 33], [1065, 738, 50, 45], [1121, 738, 50, 45], [1177, 739, 50, 45], [1231, 745, 51, 33], [1286, 744, 50, 33], [1340, 739, 49, 45], [1394, 745, 50, 33], [1449, 744, 51, 33]]); // beside it
const WHIP = row(877, [[150, 844, 49, 32], [204, 827, 32, 50], [245, 829, 56, 57], [306, 857, 66, 56], [379, 857, 68, 54], [454, 827, 54, 66], [513, 827, 43, 50]]); // its "(Aerial)"
const REAR = row(981, [[119, 932, 36, 49], [163, 932, 61, 49], [231, 931, 76, 50], [313, 931, 76, 50], [482, 933, 49, 48], [537, 931, 74, 53], [618, 931, 75, 68], [698, 931, 74, 66], [778, 931, 59, 50]], { left: true }); // under it
const BEAM = row(1230, [[23, 1180, 51, 50], [78, 1182, 46, 48], [130, 1183, 45, 47], [368, 1179, 58, 51], [432, 1182, 50, 48]]); // "Up + A", without its beam
const OVER = row(1314, [[82, 1263, 51, 50], [138, 1264, 35, 49], [185, 1260, 43, 54], [238, 1262, 60, 52], [308, 1264, 53, 50]]); // "(Up Tilt)"
const CROWN = row(1411, [[77, 1363, 46, 48], [129, 1364, 45, 47], [738, 1378, 58, 33], [738, 1378, 58, 33], [801, 1372, 50, 39], [855, 1363, 50, 48], [910, 1361, 51, 50]]); // its "(Aerial)": its flame is out, and burns again
const SLIDE = row(1615, [[75, 1564, 33, 51], [115, 1565, 32, 50], [157, 1591, 43, 26], [205, 1591, 44, 26], [254, 1591, 43, 26], [306, 1591, 42, 26], [360, 1566, 32, 51]]); // "(Down Tilt)"
const DROP = row(1709, [[80, 1651, 45, 50], [134, 1650, 46, 59], [191, 1652, 50, 57], [247, 1660, 55, 49], [310, 1661, 56, 51], [443, 1661, 48, 49]]); // its "(Aerial)"
const HANG = row(1890, [[88, 1834, 52, 36], [144, 1839, 30, 49], [181, 1839, 31, 51], [222, 1839, 32, 50], [264, 1839, 35, 52]]); // "(B + Left/Right)": it swings on a thread
const FADE = row(1964, [[81, 1916, 46, 48], [133, 1917, 45, 47], [184, 1920, 35, 41], [226, 1929, 24, 27]]); // "(B + Up)": it goes...
const COME = row(1964, [[539, 1914, 48, 51], [651, 1911, 42, 57], [595, 1914, 48, 51]]); // ... and comes back
const TURN = row(2231, [[24, 2181, 45, 50], [77, 2180, 33, 51], [115, 2181, 33, 50], [157, 2182, 45, 49], [209, 2181, 33, 50], [247, 2180, 33, 51]]); // "(Rolling)"
const GRAB = row(2383, [[61, 2333, 36, 50], [103, 2333, 44, 50], [155, 2332, 29, 51], [190, 2333, 36, 50], [235, 2334, 54, 50], [297, 2333, 43, 50]]); // "Grab"
const CLAWS = row(2451, [[23, 2401, 42, 66], [71, 2400, 48, 63], [125, 2401, 42, 66], [172, 2402, 48, 61], [323, 2401, 46, 50], [372, 2401, 72, 62], [450, 2401, 57, 57], [513, 2401, 43, 50]]); // "fthrow"
const TOSS = row(2542, [[21, 2491, 32, 51], [58, 2492, 52, 50], [115, 2492, 41, 50], [162, 2492, 36, 50], [204, 2492, 37, 50]], { left: true }); // "bthrow"
const LIFT = row(2670, [[23, 2620, 51, 50], [78, 2622, 46, 48], [130, 2623, 45, 47], [179, 2619, 58, 51], [243, 2622, 50, 48]]); // "uthrow"
const CALM = row(2942, [[24, 2892, 51, 50], [82, 2891, 56, 50]]); // "Taunt"
const HIDE = row(3016, [[83, 2966, 48, 50], [139, 2966, 35, 50], [190, 2967, 38, 49], [251, 2966, 35, 50], [310, 2967, 37, 49], [420, 2966, 35, 50]]); // under it, without the glints
const WIN = row(3093, [[24, 3043, 51, 50], [78, 3043, 50, 50], [131, 3042, 36, 51], [172, 3043, 36, 50], [211, 3044, 51, 49], [266, 3043, 36, 50], [307, 3042, 36, 51], [346, 3043, 50, 50], [401, 3045, 46, 48], [453, 3046, 45, 47]]); // "Win"
const ROLL = row(3265, [[64, 3216, 36, 49], [108, 3233, 51, 33], [164, 3232, 50, 33], [219, 3226, 49, 45], [272, 3233, 50, 33], [326, 3232, 51, 33], [381, 3226, 50, 45], [605, 3216, 36, 49]], { fire: true }); // "Final Smash"
const WIDE = row(3520, [[26, 3470, 56, 50], [87, 3470, 55, 50], [147, 3469, 40, 51], [193, 3470, 40, 50], [238, 3471, 56, 49], [300, 3470, 40, 50], [346, 3469, 40, 51], [391, 3470, 55, 50]]); // "Pokken Tournament"
// on the right of the sheet, without headings
const ROTOR = row(1618, [[2004, 1571, 27, 47], [2038, 1591, 50, 34], [2094, 1590, 110, 45], [2210, 1590, 110, 45], [2324, 1590, 114, 45], [2443, 1590, 114, 45], [2563, 1590, 50, 34], [2619, 1566, 33, 52]]);
const STAND = row(1734, [[1793, 1685, 44, 49], [1842, 1686, 55, 48], [1902, 1657, 63, 76], [1971, 1658, 67, 73], [2046, 1656, 67, 66], [2122, 1658, 52, 50], [2181, 1674, 48, 51]]); // on its arms
const TORCH = row(2091, [[1949, 2041, 38, 50], [1994, 2043, 49, 48], [2049, 2041, 74, 53], [2128, 2041, 77, 58], [2211, 2041, 59, 50]]);
const UNDER = row(2254, [[1822, 2203, 35, 62], [1863, 2204, 33, 74], [1902, 2203, 44, 68], [1953, 2204, 65, 70], [2027, 2204, 59, 69], [2615, 2204, 43, 50]]);
const SICKLE = row(2432, [[1953, 2382, 38, 50], [1998, 2384, 49, 48], [2053, 2382, 74, 53], [2132, 2382, 75, 68], [2213, 2382, 74, 66], [2294, 2382, 59, 50]]);

const TICKS = (count, each) => Array(count).fill(each);
// Each pose sheet the engine gets (buildPose in smash-poses.js); `pmd`: the PMD sprite's anim its rows not drawn on the sheet show, and
// which frame of that strikes. The basic attacks' hits are in patch 63-chandelure-moves.
const POSES = {
  // basic attacks and quick moves
  ArmLash: { side: LASH, ticks: [2, 3, 3, 3, 5, 4], hit: 3, pmd: ['Swing', 5] },
  BackLash: { side: LASH_BACK, ticks: [2, 3, 3, 3, 5, 4], hit: 3, pmd: ['Swing', 5] },
  FlameChop: { side: CHOP, ticks: [3, 2, 3, 4, 6, 4], hit: 3, pmd: ['Attack', 2] },
  ScoopLash: { side: SCOOP, ticks: [2, 3, 4, 3, 5, 4], hit: 3, pmd: ['Swing', 5] },
  HammerSwing: { side: HAMMER, ticks: [3, 4, 4, 6, 4], hit: 2, pmd: ['Attack', 2] },
  WhipDown: { side: WHIP, ticks: [3, 2, 3, 3, 3, 5, 4], hit: 3, pmd: ['Attack', 2] },
  RearLash: { side: REAR, ticks: [3, 2, 3, 4, 3, 3, 3, 4, 3], hit: 2, pmd: ['Swing', 5] },
  OverLash: { side: OVER, ticks: [3, 4, 3, 4, 5], hit: 2, pmd: ['Swing', 5] },
  UnderLash: { side: UNDER, ticks: [3, 3, 4, 3, 6, 4], hit: 3, pmd: ['Swing', 5] },
  SickleLash: { side: SICKLE, ticks: [2, 3, 3, 3, 6, 4], hit: 3, pmd: ['Swing', 5] },
  TorchJab: { side: TORCH, ticks: [2, 4, 3, 14, 4], hit: 3, pmd: ['Swing', 5] },
  ClawWhirl: { side: pick(CLAWS, [0, 1, 2, 3, 0, 1, 4, 5, 6, 7]), ticks: [3, 3, 3, 3, 3, 3, 4, 3, 6, 4], hit: 7, pmd: ['Double', 9] },
  RotorSpin: { side: pick(ROTOR, [0, 1, 2, 3, 4, 5, 2, 3, 6, 7]), ticks: [3, 3, 2, 2, 2, 2, 2, 2, 3, 3], hit: 6, pmd: ['Rotate', 8] },
  LowSlide: { side: SLIDE, ticks: [2, 3, 3, 3, 3, 3, 4], hit: 3, pmd: ['Attack', 2] },
  DropStomp: { side: DROP, ticks: [4, 4, 3, 3, 5, 5], hit: 3, pmd: ['Hop', 9] },
  PulseOpen: { viewer: PULSE, ticks: [3, 4, 5, 10, 4, 4], hit: 3, pmd: ['Charge', 5] },
  SkyBeam: { viewer: BEAM, ticks: [3, 3, 5, 14, 4], hit: 3, pmd: ['Charge', 5] },
  CrownBurst: { viewer: CROWN, ticks: [3, 5, 9, 14, 5, 4, 4], hit: 2, pmd: ['Emit', 4] },
  // its own looks of moves
  HeadFire: { side: FIRE, ticks: [4, 4, 4, 5, 5, 4, 4], hit: 3, pmd: ['Shoot', 7] },
  HeadRoll: { side: ROLL, ticks: TICKS(8, 3), hit: 1, pmd: ['Shoot', 7] },
  DrillRush: { side: DRILL, ticks: TICKS(10, 2), hit: 1, pmd: ['Attack', 2] },
  TurnRound: { viewer: TURN, ticks: TICKS(6, 3) },
  WideSpin: { viewer: WIDE, ticks: TICKS(8, 3) },
  ThreadSwing: { side: HANG, ticks: TICKS(5, 4), hit: 4, pmd: ['Attack', 2] },
  FadeOut: { viewer: FADE, ticks: [3, 3, 3, 3] },
  ComeBack: { viewer: COME, ticks: [4, 4, 4] },
  ArmStand: { viewer: STAND, ticks: [4, 5, 5, 5, 5, 4, 4], hit: 2, pmd: ['Hop', 9] },
  Reach: { side: GRAB, ticks: [3, 4, 3, 3, 8, 4], hit: 4, pmd: ['Shoot', 7] },
  BackToss: { side: TOSS, ticks: [4, 4, 6, 4, 4], hit: 1, pmd: ['Swing', 5] },
  RiseUp: { viewer: LIFT, ticks: [3, 4, 6, 8, 4], hit: 3, pmd: ['Charge', 5] },
  CalmFloat: { viewer: CALM, ticks: [12, 12], pmd: ['Charge'] },
  HideSmile: { viewer: HIDE, ticks: [4, 4, 5, 5, 5, 5], pmd: ['Charge'] },
  Win: { viewer: [...WIN, CROWN[2], CROWN[3], CROWN[4], CROWN[6]], ticks: [5, 3, 3, 3, 3, 3, 3, 4, 4, 5, 8, 14, 5, 40] },
}; // prettier-ignore

const img = smashSheet('chandelure_sprite_sheet_credits_desc_by_xxalexsmashxx_dllcqah.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0);
const SMEAR = ['115,82,230', '164,154,245', '172,164,246', '106,71,228', '152,141,243'];

/** A frame in PMD's colours, as a picture of its own, without the line round it: the bake draws that. */
function drawing({ box: [x0, y0, w, h] }) {
  const data = new Uint8Array(w * h * 4),
    blurred = smearOf({ box: [x0, y0, w, h], smear: SMEAR }, at, BACKGROUND);
  const isOutside = (x, y) => x < x0 || y < y0 || x >= x0 + w || y >= y0 + h || at(x, y) === BACKGROUND || blurred.has(`${x},${y}`);
  for (let y = y0; y < y0 + h; y++)
    for (let x = x0; x < x0 + w; x++) {
      const colour = at(x, y);
      if (colour === BACKGROUND) continue;
      const isLine = colour === '0,0,0' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => isOutside(x + dx, y + dy)); // prettier-ignore
      if (isLine) continue;
      const to = blurred.has(`${x},${y}`) ? SMEAR_COLOUR : (colour === '0,0,0' ? colour : COLOURS[colour] || EFFECTS[colour])?.split(',').map(Number);
      if (to) data.set([...to, 255], ((y - y0) * w + x - x0) * 4);
    }
  return { width: w, height: h, data };
}

/** The head's pixels, whose middle is where its power leaves it: its eyes; seen from behind, its glass; as it breathes fire, the front
 *  half of the flame on its head. */
function head(px, w, h, { fire }) {
  const found = { eyes: [], glass: [], flame: [], any: [] };
  for (let i = 0; i < w * h; i++) {
    const colour = px[i * 4 + 3] && px.subarray(i * 4, i * 4 + 3).join();
    if (!colour) continue;
    const place = [i % w, Math.floor(i / w)], isFlame = colour === FLAME_EDGE || colour === FLAME;
    found.any.push(place);
    if (colour === EYE) found.eyes.push(place);
    if (colour === GLASS || colour === GLASS_SHADE) found.glass.push(place);
    if (isFlame && place[0] > w * 0.7) found.flame.push(place);
  }
  if (fire && w > h && found.flame.length) return found.flame;
  return [found.eyes, found.glass, found.any].find((pixels) => pixels.length);
}

/** Its metal in its own greys, now that it has been cut down. */
function tempered(px) {
  for (let o = 0; o < px.length; o += 4) {
    const grey = px[o + 3] && METAL[px.subarray(o, o + 3).join()];
    if (grey) px.set(grey, o);
  }
  return px;
}

/** The poses of a row of the sheet, PMD's size. */
const poses = (frames, behind, { viewer }) =>
  frames.map((frame) => {
    const own = drawing(frame),
      how = { base: frame.base - FLOATS - frame.box[1], scale: SCALE, left: frame.left, fire: frame.fire, viewer };
    const pose = cutPose({ img: own, toColour: (colour) => colour, isBody: (colour) => BODY.has(colour), head }, [0, 0, own.width, own.height], how);
    return { ...pose, px: tempered(pose.px), centroid: trunk(pose) };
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
