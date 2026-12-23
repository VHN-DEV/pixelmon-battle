// Builds the poses Talonflame has for its basic attacks and its own looks of moves (engine patch 55-talonflame-moves) from XxAlexsmashxX's
// Smash-style sheet "Talonflame" (deviantart.com/xxalexsmashxx; kept in docs/smash). Talonflame (0663) keeps its PMD sheets for everything
// else; the engine adds these poses to them as it loads them (engine patch 25-sheet-art). How to do the same for another Pokémon:
// docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/0663s/<Pose>.png and its markers in public/baked2/0663s.json
//   public/baked2/shiny/0663s/<Pose>.png and public/baked2/shiny/0663s.json
//   the poses' table: public/assets/sprites/anims.json, 0663s (Talonflame is a species of the site, not of the Adventure's species.json)
//
// How the poses are laid out and baked: smash-poses.js. The sheet draws Talonflame at PMD's size, in flat colours of its own: they become
// PMD's, shaded as PMD shades them. The head marker is at the beak, the hand markers at the wings' tips.
//
// Run from the repository root: node tools/sprites/talonflame-smash.js   (it writes all of the above again each time)
const fs = require('node:fs');
const path = require('node:path');
const { readPng } = require('./png');
const { ROOT, OUTLINE, buildPose, cutPose, smashSheet, writeLooks } = require('./smash-poses');

const DEX = '0663';
const TABLE = 'public/assets/sprites/anims.json';
const BLACK = '0,0,0', WHITE = '243,243,243'; // prettier-ignore

// The sheet's colours to PMD Talonflame's. Two are shaded, by what is round the pixel (shaded): its orange and its light grey.
const ORANGE = '255,113,0', GREY = '117,117,117'; // prettier-ignore
const LIT = { [ORANGE]: '255,109,58', [GREY]: '179,179,180' };
const SHADE = { [ORANGE]: '218,59,29', [GREY]: '146,146,148' };
const COLOURS = {
  '26,26,26': BLACK, '0,0,0': BLACK, '229,104,4': '218,59,29', '199,85,0': '148,46,33', '117,108,108': '146,146,148', '99,92,92': '111,111,113',
  '82,82,67': '79,77,77', '69,69,61': '52,50,50', '246,246,0': '254,218,12', '203,177,22': '239,171,0', '173,173,9': '199,138,21', '255,255,255': WHITE,
}; // prettier-ignore
/** Effects drawn into the poses, kept without the body's outline: a wing of steel and the arc it cuts, the ring of heat, the tongue. */
const EFFECTS = {
  '240,240,240': '250,252,255', '194,194,194': '214,226,238', '151,151,151': '178,194,212', '153,153,153': '178,194,212',
  '255,161,87': '255,176,84', '255,83,208': '236,122,122', '255,0,124': '184,52,62',
}; // prettier-ignore
const TONGUE = new Set(['236,122,122', '184,52,62']), YELLOW = new Set(['254,218,12', '239,171,0']);
/** PMD Talonflame's colours in its shiny sheets. */
const SHINY_COLOURS = {
  '218,59,29': [219, 58, 58], '255,109,58': [235, 101, 91], '79,77,77': [153, 63, 63], '146,146,148': [160, 125, 88], '179,179,180': [180, 149, 106],
  '52,50,50': [83, 26, 25], '111,111,113': [128, 85, 60], '239,171,0': [255, 214, 67], '254,218,12': [248, 244, 122], '199,138,21': [226, 174, 74],
}; // prettier-ignore
/** ... and those of a smear, one shade of blue off (drawing). */
const SHINY = new Map(Object.entries(SHINY_COLOURS).flatMap(([from, [r, g, b]]) => [[from, [r, g, b]], [from.replace(/\d+$/, (blue) => +blue + 1), [r, g, b + 1]]]));

// The poses, [x, y, w, h] on the sheet, under the sheet's own headings. `base`: the y of the ground under a row; `smear`: the colours of
// what a blow leaves in the air, where they are the body's own: outside its outline, they are not the body's.
const row = (base, boxes, smear) => boxes.map((box) => ({ base, box, smear }));
const pick = (frames, order) => order.map((i) => frames[i]);
const PECK = row(432, [[23, 400, 37, 32], [65, 399, 35, 33], [108, 398, 32, 34], [149, 394, 33, 38], [190, 402, 32, 30], [228, 399, 35, 33]], [ORANGE]); // "Attacks": the beak shines
const HEAT_RING = row(523, [[106, 485, 48, 36], [161, 490, 50, 33], [216, 496, 42, 33], [266, 498, 42, 33], [371, 482, 48, 39], [426, 484, 50, 39]]); // "(Aerial)", facing the viewer; without the frame its light hides it in
const LUNGE = row(608, [[28, 576, 37, 32], [70, 575, 35, 33], [113, 574, 32, 34], [159, 571, 36, 37], [206, 577, 39, 27], [254, 577, 39, 28], [299, 577, 39, 27], [347, 572, 35, 36], [390, 578, 36, 30]]); // "Left/Right Smash"
const BRAVE = row(698, [[330, 663, 35, 33], [372, 669, 36, 18], [417, 663, 35, 33], [460, 659, 35, 37], [507, 661, 36, 37]]); // "Brave Bird"
const STEEL_SPIN = row(788, [[23, 750, 35, 38], [67, 749, 47, 39], [125, 752, 35, 35], [170, 748, 56, 40], [233, 750, 59, 38], [302, 751, 37, 37], [373, 751, 35, 37]]); // "(Aerial)": the wing whitens and cuts round it
const WING_CROSS = row(848, [[26, 812, 38, 36], [73, 814, 40, 34], [123, 814, 31, 34], [164, 808, 41, 40], [212, 808, 38, 40], [258, 808, 35, 40]], ['82,82,67', '99,92,92']); // "(Back) (Aerial)"
const FLAME_RISE = row(944, [[31, 903, 25, 41], [65, 909, 33, 33], [107, 909, 34, 32], [153, 909, 35, 31], [200, 907, 35, 34], [245, 914, 36, 30]]); // "Up + A"
const BEAK_RISE = row(1041, [[24, 1009, 37, 32], [67, 1010, 37, 31], [112, 1012, 36, 29], [153, 1015, 37, 26], [196, 1005, 39, 36], [240, 1005, 42, 36], [286, 1005, 32, 36], [328, 1005, 35, 36], [371, 1011, 36, 30]], [ORANGE]); // "Up Tilt"
const TWIRL = row(1133, [[30, 1091, 25, 42], [64, 1098, 33, 33], [106, 1095, 18, 36], [136, 1096, 21, 35], [169, 1095, 18, 36], [199, 1096, 21, 35], [228, 1095, 18, 36], [256, 1101, 35, 31], [301, 1099, 35, 34], [345, 1096, 35, 37]]); // "(Up) (Aerial)", and its Fire Spin
const HEAT_BEAT = row(1216, [[76, 1182, 52, 34], [136, 1180, 48, 36], [190, 1172, 48, 44], [245, 1183, 50, 33], [300, 1189, 42, 33], [347, 1185, 48, 34]]); // "Down + A", facing the viewer
const LOW_BEAK = row(1295, [[28, 1269, 37, 26], [71, 1270, 35, 25], [111, 1272, 33, 23], [150, 1267, 32, 28]], [ORANGE]); // "Down Tilt"
const BEAK_DIVE = row(1383, [[29, 1349, 35, 33], [72, 1350, 30, 30], [114, 1349, 35, 33], [159, 1346, 36, 37]]); // "(Down) (Aerial)"
const BREATH = row(1460, [[26, 1428, 37, 32], [72, 1424, 34, 36], [114, 1424, 32, 36], [156, 1427, 36, 33], [200, 1424, 38, 36], [250, 1424, 37, 36], [294, 1426, 36, 34]]); // "(B)", and its Flamethrower
const BARREL_ROLL = row(1523, [[25, 1488, 35, 33], [69, 1494, 35, 21], [111, 1494, 36, 18], [155, 1494, 35, 21], [198, 1498, 36, 18], [244, 1488, 35, 33], [289, 1484, 35, 37], [334, 1488, 35, 33], [377, 1489, 34, 33], [419, 1489, 37, 33]]); // "(B + Left/Right)"
const SKY_BEAT = row(1590, [[78, 1554, 52, 34], [142, 1556, 48, 34], [199, 1552, 52, 36], [262, 1544, 48, 44], [323, 1552, 52, 35]]); // "(B + Up)", facing the viewer
const WING_SLASH = row(1652, [[29, 1619, 35, 33], [72, 1615, 35, 37], [115, 1619, 35, 33], [157, 1620, 35, 33], [199, 1620, 38, 32], [243, 1620, 35, 33]]); // "(B + Down)", its Air Cutter and its Razor Wind
const SIDE_STEP = row(1820, [[491, 1786, 28, 33], [524, 1787, 33, 32], [562, 1787, 36, 32], [605, 1786, 34, 34], [647, 1783, 35, 37]]); // "Air dodge"
const SPRINT = row(256, [[23, 222, 39, 34], [69, 225, 39, 31], [117, 228, 39, 27], [165, 228, 39, 28], [210, 228, 39, 27], [257, 225, 39, 31]]); // "Running"
const SCREECH = row(2083, [[23, 2048, 34, 33], [65, 2043, 34, 37], [104, 2050, 34, 33], [145, 2053, 35, 32], [185, 2052, 38, 31], [227, 2051, 35, 32]]); // "Taunt": beak open
const TALONS = row(2084, [[319, 2052, 37, 32], [365, 2052, 37, 32], [411, 2052, 37, 32], [458, 2052, 37, 32]]); // "Hone Claws"
const BLAZE = row(2291, [[235, 2257, 48, 34], [292, 2251, 48, 36], [347, 2256, 50, 33], [402, 2262, 42, 33], [452, 2264, 42, 33], [557, 2248, 48, 39], [612, 2250, 50, 39], [672, 2254, 52, 35]]); // "Final Smash", facing the viewer; without the frame its light hides it in
const WIN = [
  ...row(2162, [[17, 2123, 35, 38], [61, 2122, 47, 39], [119, 2125, 35, 35], [164, 2121, 56, 40], [227, 2123, 59, 38], [296, 2124, 37, 37], [367, 2124, 35, 37], [429, 2125, 36, 37]], [GREY, '99,92,92']),
  ...row(2219, [[18, 2186, 42, 33], [67, 2181, 48, 34], [122, 2175, 48, 36]]),
];

// Each pose sheet the engine gets (buildPose in smash-poses.js). The basic attacks' hits are in patch 55-talonflame-moves.
// None is `flying`: PMD Talonflame is drawn on the ground too, wings beating, and the engine lifts it.
const POSES = {
  // basic attacks and quick moves
  BeakJab: { side: PECK, ticks: [2, 2, 3, 3, 3, 3], hit: 3, pmd: { anim: 'Attack', frames: [0, 1, 2, 4, 6, 10] } },
  BeakRise: { side: BEAK_RISE, ticks: [2, 2, 2, 3, 2, 3, 3, 2, 2], hit: 4, pmd: { anim: 'Attack', frames: [0, 0, 1, 2, 3, 5, 7, 9, 10] } },
  LowBeak: { side: LOW_BEAK, ticks: [3, 3, 4, 3], hit: 1, pmd: { anim: 'Attack', frames: [0, 4, 6, 10] } },
  WingCross: { side: WING_CROSS, ticks: [3, 2, 3, 3, 3, 3], hit: 3, pmd: { anim: 'Swing', frames: [0, 1, 3, 4, 6, 8] } },
  HeatRing: { viewer: HEAT_RING, ticks: [3, 3, 3, 4, 4, 3], hit: 4, pmd: { anim: 'Charge', frames: [0, 1, 2, 4, 6, 8] } },
  Twirl: { side: TWIRL, ticks: [3, 2, 2, 2, 2, 2, 2, 2, 2, 3], hit: 3, pmd: { anim: 'Rotate', frames: [0, 0, 1, 2, 3, 4, 5, 6, 7, 8] } },
  BeakDive: { side: BEAK_DIVE, ticks: [4, 7, 3, 3], hit: 1, pmd: { anim: 'Attack', frames: [1, 5, 8, 10] } },
  FlameRise: { side: FLAME_RISE, ticks: [4, 3, 3, 3, 3, 3], hit: 1, pmd: { anim: 'Shoot', frames: [2, 4, 6, 8, 10, 13] } },
  SideStep: { side: SIDE_STEP, ticks: [3, 3, 3, 3, 3], pmd: { anim: 'Hover', frames: [0, 2, 4, 6, 8] } },
  Sprint: { side: SPRINT, ticks: [2, 2, 2, 2, 2, 2], pmd: { anim: 'Attack', frames: [3, 4, 5, 6, 7, 8] } },
  // its own looks of moves
  FireBreath: { side: BREATH, ticks: [4, 4, 4, 3, 20, 5, 4], hit: 4, pmd: { anim: 'Shoot', frames: [0, 1, 2, 4, 7, 11, 13] } },
  FlameRush: { side: LUNGE, ticks: [4, 4, 4, 5, 3, 3, 3, 4, 4], hit: 4, pmd: { anim: 'Shoot', frames: [0, 1, 2, 3, 5, 6, 7, 11, 13] } },
  BraveDive: { side: BRAVE, ticks: [6, 30, 4, 4, 4], hit: 1, pmd: { anim: 'Shoot', frames: [2, 6, 11, 12, 13] } },
  SteelSpin: { side: STEEL_SPIN, ticks: [6, 2, 2, 3, 3, 3, 3], hit: 3, pmd: { anim: 'Swing', frames: [0, 1, 2, 4, 5, 6, 8] } },
  BarrelRoll: { side: BARREL_ROLL, ticks: [4, 2, 2, 2, 2, 3, 3, 3, 3, 3], hit: 2, pmd: { anim: 'Rotate', frames: [0, 1, 2, 3, 4, 5, 6, 7, 8, 8] } },
  WingSlash: { side: WING_SLASH, ticks: [4, 6, 3, 2, 5, 5], hit: 3, pmd: { anim: 'Shoot', frames: [0, 2, 3, 5, 7, 11] } },
  SkyBeat: { viewer: SKY_BEAT, ticks: [3, 4, 3, 4, 3], hit: 1, pmd: { anim: 'Hover', frames: [0, 2, 4, 6, 8] } },
  HeatBeat: { viewer: HEAT_BEAT, ticks: [4, 4, 6, 3, 5, 4], hit: 4, pmd: { anim: 'Hover', frames: [0, 2, 4, 6, 8, 10] } },
  Screech: { side: SCREECH, ticks: [4, 4, 4, 4, 4, 4], hit: 1, pmd: { anim: 'Shoot', frames: [0, 1, 3, 5, 7, 9] } },
  TalonScrape: { side: TALONS, ticks: [4, 4, 4, 4], hit: 1, pmd: { anim: 'Walk', frames: [0, 1, 2, 3] } },
  BlazeBurst: { viewer: BLAZE, ticks: [4, 4, 4, 5, 5, 6, 6, 5], hit: 5, pmd: { anim: 'Charge', frames: [0, 1, 2, 3, 4, 5, 6, 7] } },
  Win: { viewer: WIN, ticks: [5, 4, 4, 5, 5, 5, 5, 5, 6, 6, 50] },
}; // prettier-ignore

const img = smashSheet('talonflame_sprite_sheet_credits_desc_by_xxalexsmashxx_dkvzw1b.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0);
const BODY = new Set([...Object.values(COLOURS), ...Object.values(LIT), ...Object.values(SHADE)]);
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // prettier-ignore

/** The body's shaded colours as PMD shades them: dark under and behind, where the outline or the other colour begins. */
function shaded(colour, x, y) {
  const other = colour === ORANGE ? [GREY, '117,108,108', '82,82,67'] : [];
  const below = COLOURS[at(x, y + 1)] === BLACK || COLOURS[at(x - 1, y)] === BLACK;
  return (below || AROUND.some(([dx, dy]) => other.includes(at(x + dx, y + dy))) ? SHADE : LIT)[colour];
}

/** The pixels of a frame its smear covers: of the smear's colours, and joined to the background through them. */
function smearOf({ box: [x0, y0, w, h], smear = [] }) {
  const found = new Set(), next = [];
  const isOut = (x, y) => x < x0 || y < y0 || x >= x0 + w || y >= y0 + h || at(x, y) === BACKGROUND;
  const take = (x, y) => isOut(x, y) || found.has(`${x},${y}`) || !smear.includes(at(x, y)) || (found.add(`${x},${y}`), next.push([x, y]));
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (AROUND.some(([dx, dy]) => isOut(x + dx, y + dy))) take(x, y);
  while (next.length) for (const [x, y] of next.splice(0)) for (const [dx, dy] of AROUND) take(x + dx, y + dy);
  return found;
}

/** A frame in PMD's colours, as a picture of its own. The smear is one shade of blue off, so that it is not taken for the body. */
function drawing(frame) {
  const [x0, y0, w, h] = frame.box, data = new Uint8Array(w * h * 4), smear = smearOf(frame);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const colour = at(x0 + x, y0 + y), to = LIT[colour] ? shaded(colour, x0 + x, y0 + y) : COLOURS[colour] || EFFECTS[colour];
      if (!to) continue;
      const [r, g, b] = to.split(',').map(Number);
      data.set(smear.has(`${x0 + x},${y0 + y}`) ? [r, g, b + 1, 255] : [r, g, b, 255], (y * w + x) * 4);
    }
  return { width: w, height: h, data };
}

/** The head's pixels: its tongue where the beak is open; or between the eye's white and the beak; or, the eye shut, the yellow round them; or, seen from behind, its orange. */
function head(px, w, h, { viewer }) {
  const tongue = [], eye = [], beak = [], back = [];
  for (let y = 0; y < h * 0.8; y++)
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4, colour = px[o + 3] && px.subarray(o, o + 3).join();
      if (TONGUE.has(colour)) tongue.push([x + 1, y]);
      if (colour === WHITE) eye.push(viewer ? [x, y] : [x + 3, y + 1]);
      if (YELLOW.has(colour) && y < h * 0.65) beak.push([x + 1, y]);
      if (colour === LIT[ORANGE] && y < h / 2) back.push([x + 2, y]);
    }
  const front = (pixels) => (viewer ? pixels : pixels.sort((a, b) => b[0] - a[0])).slice(0, 8); // (its tail is yellow too)
  return [tongue, eye, front(beak), front(back)].find((pixels) => pixels.length) || [];
}

/** The poses of a row of the sheet. */
const poses = (frames, behind, { viewer }) =>
  frames.map((frame) => {
    const own = drawing(frame), how = { base: frame.base - frame.box[1], hand: [0, 0.45], handBehind: !viewer, viewer };
    return cutPose({ img: own, toColour: (colour) => colour, isBody: (colour) => BODY.has(colour), head }, [0, 0, own.width, own.height], how);
  });

const species = JSON.parse(fs.readFileSync(path.join(ROOT, TABLE), 'utf8'))[DEX];
const PMD_MARKERS = JSON.parse(fs.readFileSync(path.join(ROOT, `public/baked2/${DEX}.json`), 'utf8'));
/** A baked sheet of PMD Talonflame's, without the outline the bake gave it: buildPose draws it again. */
function pmdSheet(anim) {
  const pmd = readPng(path.join(ROOT, `public/baked2/${DEX}/${anim}.png`)), outline = OUTLINE.join();
  for (let o = 0; o < pmd.data.length; o += 4) if (pmd.data.subarray(o, o + 3).join() === outline) pmd.data[o + 3] = 0;
  return pmd;
}

const built = Object.entries(POSES).map(([name, spec]) => buildPose(name, spec, { poses, table: species.anims, pmdSheet, pmdMarkers: (anim) => PMD_MARKERS[anim] }));
writeLooks([{ dex: `${DEX}s`, built, species }, { dex: `${DEX}s`, shiny: true, built, colours: SHINY, species }], TABLE);
console.log(built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
