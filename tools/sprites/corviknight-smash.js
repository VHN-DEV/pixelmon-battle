// Builds the poses Corviknight has for its basic attacks and its own looks of moves (engine patch 87-corviknight-moves) from
// XxAlexsmashxX's Smash-style sheet "Corviknight" (deviantart.com/xxalexsmashxx; kept in docs/smash). Corviknight (0823) keeps its PMD
// sheets for everything else; the engine adds these poses to them as it loads them (engine patch 25-sheet-art). How to do the same for
// another Pokémon: docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/0823s/<Pose>.png and its markers in public/baked2/0823s.json
//   public/baked2/shiny/0823s/<Pose>.png and public/baked2/shiny/0823s.json
//   the poses' table: public/assets/sprites/anims.json, 0823s (Corviknight is a species of the site, not of the Adventure's species.json)
//
// How the poses are laid out and baked: smash-poses.js. The sheet draws Corviknight at PMD's size, nearly black and in flat colours: they
// become PMD's blue, shaded as PMD shades them. The poses that Talonflame's sheet has too bear the same names and have the same frames, so
// that Talonflame's looks of moves (patch 55) can be played in them. The head marker is at the beak, the hand markers at the wings' tips.
//
// Run from the repository root: node tools/sprites/corviknight-smash.js   (it writes all of the above again each time)
const { bakedSprite, beside, buildPose, cutPose, smashSheet, smearOf, writeLooks } = require('./smash-poses');

const DEX = '0823';
const TABLE = 'public/assets/sprites/anims.json';
const BLACK = '0,0,0', DARK = '39,31,71', MID = '63,63,127', LIT = '95,95,151', LIGHT = '119,143,183', EYE = '255,111,79', SHADED_EYE = '111,31,0'; // prettier-ignore

// The sheet's colours to PMD Corviknight's. Three go by where the pixel is (shaded): its plumage, the inside of its wings, its eyes.
const PLUMAGE = '72,70,107', INSIDE = '115,118,180', RED = '194,22,39', SHADED = [PLUMAGE, INSIDE, RED]; // prettier-ignore
const COLOURS = {
  '0,0,0': BLACK, '8,8,8': BLACK, '11,11,11': BLACK, '24,18,11': BLACK, '20,8,4': BLACK, '0,0,25': BLACK, '18,16,37': BLACK, '25,25,58': DARK, '23,28,61': DARK, '39,38,68': DARK, '43,50,88': DARK, '53,51,83': DARK,
  '61,68,109': MID, '65,72,80': '95,95,103', '38,42,47': '71,63,63', '226,29,34': EYE, '226,172,172': EYE,
}; // prettier-ignore
/** Effects drawn into the poses, kept without the body's outline: a wing of steel and the arc it cuts, the gleam of its beak, the ring of its burst. */
const EFFECTS = { '240,240,240': '250,252,255', '255,255,255': '250,252,255', '194,194,194': '214,226,238', '151,151,151': '178,194,212', '153,153,153': '178,194,212', '148,255,255': '190,236,252' }; // prettier-ignore
/** What its beak, its head and its wings leave in the air is of its plumage's colour on the sheet: here a shade off it, so that it is not taken for the body. */
const SMEAR = '95,95,152';
/** PMD Corviknight's colours in its shiny sheets. */
const SHINY = new Map(Object.entries({ [MID]: [127, 111, 111], [DARK]: [70, 61, 61], [LIT]: [159, 151, 135], [LIGHT]: [191, 191, 183], [SMEAR]: [159, 151, 136] }));

// The poses, [x, y, w, h] on the sheet, under the sheet's own headings. `base`: the y of the ground under a row; `smear`: the colours of
// what a blow leaves in the air.
const row = (base, boxes, smear) => boxes.map((box) => ({ base, box, smear }));
const pick = (frames, order) => order.map((i) => frames[i]);
const CROUCH = row(88, [[629, 57, 38, 31], [670, 60, 39, 28]]); // "Crouch"
const SPRINT = row(256, [[23, 222, 40, 34], [69, 225, 40, 31], [117, 226, 40, 29], [165, 226, 40, 30], [210, 226, 40, 29], [257, 225, 40, 31]]); // "Run"
const TAKE_OFF = row(342, [[24, 314, 38, 30], [66, 311, 36, 33], [109, 305, 30, 37], [225, 308, 36, 35], [267, 306, 37, 37]]); // "Jump"
const PECK = row(432, [[23, 398, 39, 34], [65, 397, 37, 35], [108, 395, 34, 37], [149, 394, 35, 38], [190, 402, 34, 30], [228, 397, 37, 35]], [PLUMAGE]); // "Attacks"
const RING = row(523, [[106, 485, 48, 36], [161, 490, 50, 33], [216, 496, 42, 33], [371, 482, 48, 39], [426, 484, 50, 39]]); // its "(Aerial)", facing the viewer; without the frames its light hides it in
const RAM = row(608, [[28, 574, 39, 34], [70, 573, 37, 35], [113, 571, 34, 37], [156, 571, 38, 37], [300, 573, 75, 33], [379, 573, 74, 34], [457, 573, 76, 33], [538, 569, 38, 40], [582, 578, 38, 30]]); // "Take Down", without its glow (corviknight-smash-fx.js)
const DIVE = row(698, [[330, 663, 37, 33], [372, 669, 38, 18], [417, 663, 37, 33], [460, 659, 37, 37], [507, 661, 38, 37]]); // beside "(Tilt)"
const STEEL_SPIN = row(788, [[23, 750, 36, 38], [67, 749, 47, 39], [125, 752, 35, 35], [170, 748, 56, 40], [233, 750, 59, 38], [302, 751, 59, 37], [373, 751, 37, 37]]); // its "(Aerial)": a wing whitens and cuts round it
const WING_CROSS = row(848, [[26, 812, 38, 36], [73, 813, 40, 35], [123, 813, 31, 35], [164, 808, 41, 40], [212, 808, 38, 40], [258, 808, 35, 40]], [PLUMAGE]); // under it
const STEEL_RISE = row(939, [[25, 906, 41, 33], [70, 907, 38, 32], [114, 908, 35, 35], [159, 898, 41, 40], [207, 898, 38, 40], [253, 898, 35, 40], [299, 909, 38, 30]]); // "Up + A"
const WING_RISE = row(1467, [[1646, 1434, 41, 33], [1691, 1435, 38, 32], [1735, 1436, 35, 35], [1780, 1426, 41, 40], [1828, 1426, 38, 40], [1874, 1426, 35, 40], [1920, 1437, 38, 30]], [PLUMAGE]); // the same on the right, its wings not of steel
const BEAK_RISE = row(1036, [[24, 1002, 39, 34], [67, 1003, 39, 33], [112, 1005, 38, 31], [153, 1008, 39, 28], [196, 998, 39, 38], [240, 996, 42, 40], [286, 996, 32, 40], [328, 998, 36, 38], [371, 1006, 38, 30]], [PLUMAGE]); // "(Up Tilt)"
const TWIRL = row(1133, [[30, 1091, 25, 42], [64, 1094, 35, 37], [106, 1093, 18, 38], [136, 1096, 21, 35], [169, 1093, 18, 38], [199, 1096, 21, 35], [228, 1093, 18, 38], [256, 1099, 37, 33], [301, 1099, 37, 34], [345, 1096, 37, 37]]); // its "(Aerial)"
const GUST = row(1216, [[76, 1182, 52, 34], [136, 1180, 48, 36], [190, 1172, 48, 44], [245, 1183, 50, 33], [300, 1189, 42, 33], [347, 1185, 48, 34]]); // "Down + A", facing the viewer
const LOW_BEAK = row(1295, [[25, 1267, 39, 28], [68, 1270, 37, 25], [108, 1272, 35, 23], [147, 1267, 34, 28]], [PLUMAGE]); // "(Down Tilt)"
const down = (frames) => frames.map((frame) => ({ ...frame, isHeadFirst: true }));
const DRILL = [...row(1381, [[25, 1344, 37, 33]]), ...down(row(1381, [[70, 1340, 18, 38], [96, 1340, 21, 35], [129, 1340, 18, 38], [159, 1340, 21, 35], [192, 1340, 18, 38], [220, 1346, 30, 30]])), ...row(1381, [[260, 1344, 40, 35], [307, 1352, 34, 30], [345, 1347, 37, 35]])]; // its "(Aerial)"
const CANNON = row(1460, [[26, 1426, 39, 34], [72, 1422, 36, 38], [114, 1420, 33, 40], [156, 1427, 38, 33], [200, 1424, 40, 36], [250, 1424, 39, 36], [294, 1426, 37, 34]]); // "Flash Cannon", and "Steel Beam"
const BARREL_ROLL = row(1574, [[25, 1539, 37, 33], [69, 1545, 35, 21], [111, 1545, 38, 18], [155, 1545, 35, 21], [198, 1549, 38, 18], [244, 1539, 37, 33], [289, 1535, 37, 37], [334, 1538, 37, 34], [377, 1538, 35, 35], [419, 1538, 37, 35]]); // "(B + Left/Right)"
const SKY_BEAT = row(1688, [[270, 1652, 52, 34], [334, 1654, 48, 34], [391, 1650, 52, 36], [454, 1642, 48, 44], [515, 1650, 52, 35]]); // "(B + Up)", facing the viewer
const WING_SLASH = row(1779, [[22, 1744, 37, 34], [65, 1741, 37, 37], [108, 1744, 37, 34], [150, 1744, 35, 35], [192, 1744, 38, 34], [236, 1744, 35, 35]]); // "Air Cutter"
const HURT = row(1882, [[26, 1847, 31, 35], [65, 1843, 33, 39], [108, 1848, 37, 34], [153, 1864, 36, 18], [198, 1859, 35, 23], [237, 1854, 34, 28]]); // "Damage"
const VISOR = row(1962, [[17, 1926, 35, 33], [60, 1922, 35, 37], [145, 1927, 35, 33], [187, 1927, 38, 32]]); // "(Rolling)": its helmet over its eyes
const WRAPPED = row(2015, [[315, 1982, 33, 33]]); // "Shield", the pose under it
const SIDE_STEP = row(1961, [[488, 1924, 30, 36], [521, 1925, 35, 35], [559, 1925, 38, 35], [602, 1926, 36, 35], [644, 1924, 37, 37]]); // "air dodge"
const TALONS = row(2220, [[31, 2186, 39, 34], [77, 2186, 39, 34], [123, 2186, 39, 34], [170, 2186, 39, 34]]); // "Hone Claws"
const LOST = row(2304, [[523, 2269, 43, 34], [571, 2269, 35, 35]]); // "Lose"
const WIN = [
  ...row(2302, [[14, 2264, 36, 38], [58, 2263, 47, 39], [116, 2266, 35, 35], [161, 2262, 56, 40], [224, 2264, 59, 38], [293, 2265, 59, 37], [364, 2265, 37, 37], [426, 2266, 38, 37]], [PLUMAGE, INSIDE]),
  ...row(2355, [[15, 2327, 42, 33], [64, 2322, 48, 34], [119, 2316, 48, 36]]),
];

// Each pose sheet the engine gets (buildPose in smash-poses.js); `pmd`: the PMD sprite's anim its rows not drawn on the sheet show, its
// blow on the pose's. The basic attacks' hits are in patch 87.
// None is `flying`: PMD Corviknight is drawn on the ground too, wings beating, and the engine lifts it.
const POSES = {
  // basic attacks and quick moves
  BeakJab: { side: PECK, ticks: [2, 2, 3, 3, 3, 3], hit: 3, pmd: 'Attack' },
  BeakRise: { side: BEAK_RISE, ticks: [2, 2, 2, 3, 2, 3, 3, 2, 2], hit: 4, pmd: 'Attack' },
  LowBeak: { side: LOW_BEAK, ticks: [3, 3, 4, 3], hit: 1, pmd: 'Attack' },
  WingCross: { side: WING_CROSS, ticks: [3, 2, 3, 3, 3, 3], hit: 3, pmd: 'Swing' },
  WingRise: { side: WING_RISE, ticks: [3, 3, 3, 3, 3, 3, 3], hit: 3, pmd: 'Swing' },
  SteelRise: { side: STEEL_RISE, ticks: [3, 3, 4, 3, 3, 4, 4], hit: 3, pmd: 'Swing' },
  RingBurst: { viewer: RING, ticks: [3, 3, 5, 4, 4], hit: 3, pmd: 'Charge' },
  GustBeat: { viewer: GUST, ticks: [3, 3, 5, 2, 5, 4], hit: 4, pmd: 'Charge' },
  Twirl: { side: TWIRL, ticks: [3, 2, 2, 2, 2, 2, 2, 2, 2, 3], hit: 3, pmd: 'Rotate' },
  DrillDown: { side: DRILL, ticks: [3, 2, 2, 2, 2, 2, 4, 3, 3, 3], hit: 6, pmd: 'Attack' },
  SideStep: { side: SIDE_STEP, ticks: [3, 3, 3, 3, 3], pmd: 'Hover' },
  Sprint: { side: SPRINT, ticks: [2, 2, 2, 2, 2, 2], pmd: 'Walk' },
  // its own looks of moves
  BeakCannon: { side: CANNON, ticks: [4, 4, 4, 3, 20, 5, 4], hit: 4, pmd: 'Shoot' },
  RamRush: { side: RAM, ticks: [4, 4, 4, 5, 3, 3, 3, 4, 4], hit: 4, pmd: 'Attack' },
  BraveDive: { side: DIVE, ticks: [6, 30, 4, 4, 4], hit: 1, pmd: 'Attack' },
  SteelSpin: { side: STEEL_SPIN, ticks: [6, 2, 2, 3, 3, 3, 3], hit: 3, pmd: 'Swing' },
  BarrelRoll: { side: BARREL_ROLL, ticks: [4, 2, 2, 2, 2, 3, 3, 3, 3, 3], hit: 2, pmd: 'Rotate' },
  WingSlash: { side: WING_SLASH, ticks: [4, 6, 3, 2, 5, 5], hit: 3, pmd: 'Shoot' },
  SkyBeat: { viewer: SKY_BEAT, ticks: [3, 4, 3, 4, 3], hit: 1, pmd: 'Hover' },
  TakeOff: { side: TAKE_OFF, ticks: [4, 4, 4, 4, 4], hit: 2, pmd: 'Hop' },
  LowPerch: { side: CROUCH, ticks: [5, 8], pmd: 'Idle' },
  TalonScrape: { side: TALONS, ticks: [4, 4, 4, 4], hit: 1, pmd: 'Idle' },
  VisorDown: { side: [...VISOR, ...WRAPPED], ticks: [4, 4, 4, 4, 10], hit: 2, pmd: 'Charge' },
  Rocked: { side: pick(HURT, [1, 2, 0]), ticks: [4, 4, 6], hit: 0, pmd: 'Hurt' },
  LaidLow: { side: pick(HURT, [3, 4, 5]), ticks: [12, 6, 6], pmd: 'Sleep' },
  Bowed: { side: LOST, ticks: [8, 8], pmd: 'Idle' },
  Win: { viewer: WIN, ticks: [5, 4, 4, 5, 5, 5, 5, 5, 6, 6, 50] },
}; // prettier-ignore

const img = smashSheet('corviknight_sprite_sheet_credits_desc_by_xxalexsmashxx_dlld4in.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0), AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // prettier-ignore
const BODY = new Set([...Object.values(COLOURS), MID, LIT, LIGHT, SHADED_EYE]);

/** Its eyes, its plumage and the inside of its wings as PMD shades them: light where the light falls on them from above, dark over the line under them. */
function shaded(colour, x, y) {
  const isLine = (up) => COLOURS[at(x, y - up)] === BLACK;
  // (seen from the front its eyes have no glint: that is where they shine)
  if (colour === RED) return AROUND.some(([dx, dy]) => COLOURS[at(x + dx, y + dy)] === EYE) ? SHADED_EYE : EYE;
  if (colour === INSIDE) return isLine(1) || isLine(2) ? LIGHT : LIT;
  return isLine(-1) ? DARK : isLine(1) || isLine(2) ? LIT : MID;
}

/** A frame in PMD's colours, as a picture of its own. */
function drawing({ box, smear }) {
  const [x0, y0, w, h] = box, data = new Uint8Array(w * h * 4), blur = smearOf({ box, smear }, at, BACKGROUND);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const [sx, sy] = [x0 + x, y0 + y], colour = at(sx, sy);
      const to = blur.has(`${sx},${sy}`) ? SMEAR : SHADED.includes(colour) ? shaded(colour, sx, sy) : COLOURS[colour] || EFFECTS[colour];
      if (to) data.set([...to.split(',').map(Number), 255], (y * w + x) * 4);
    }
  return { width: w, height: h, data };
}

/**
 * The head's pixels: at the beak, before and under its eyes; or, those not seen, the end of it that is ahead: falling its lowest, flying
 * its front, facing the viewer its top over its middle, and standing the front of its upper half.
 */
function head(px, w, h, { viewer, isHeadFirst }) {
  const body = [], eyes = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4, colour = px[o + 3] && px.subarray(o, o + 3).join();
      if (colour === EYE || colour === SHADED_EYE) eyes.push(viewer ? [x, y + 2] : isHeadFirst ? [x, y + 4] : [x + 4, y + 2]);
      if (BODY.has(colour)) body.push([x, y]);
    }
  if (eyes.length) return eyes;
  const isFlat = w > h * 1.4, ahead = isHeadFirst ? ([, y]) => y : viewer ? ([, y]) => -y : ([x]) => x;
  const there = isHeadFirst || (isFlat && !viewer) ? body : body.filter(([x, y]) => (viewer ? Math.abs(x - w / 2) < 3 : y < h * 0.55));
  return there.sort((p, q) => ahead(q) - ahead(p)).slice(0, 12);
}

/** The poses of a row of the sheet. */
const poses = (frames, behind, { viewer }) =>
  frames.map((frame) => {
    const own = drawing(frame), how = { base: frame.base - frame.box[1], hand: [0, 0.45], handBehind: !viewer, viewer, isHeadFirst: frame.isHeadFirst };
    return cutPose({ img: own, toColour: (colour) => colour, isBody: (colour) => BODY.has(colour), head }, [0, 0, own.width, own.height], how);
  });

const { species, ...sprite } = bakedSprite(DEX, TABLE);
const built = Object.entries(POSES).map(([name, spec]) =>
  buildPose(name, { ...spec, pmd: spec.pmd && { anim: spec.pmd, frames: beside(species.anims[spec.pmd], spec.ticks.length, spec.hit) } }, { poses, ...sprite }),
);
writeLooks([{ dex: `${DEX}s`, built, species }, { dex: `${DEX}s`, shiny: true, built, colours: SHINY, species }], TABLE); // prettier-ignore
console.log(built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
