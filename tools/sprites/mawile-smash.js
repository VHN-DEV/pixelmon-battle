// Builds the poses Mawile has for its basic attacks and its own looks of moves (engine patch 71-mawile-moves) from XxAlexsmashxX's
// Smash-style sheet "Mawile" (deviantart.com/xxalexsmashxx; kept in docs/smash). Mawile (0303) and its Altcolor skin (0303-0003) keep
// their PMD sheets for everything else; the engine adds these poses to them as it loads them (engine patch 25-sheet-art). Mega Mawile has
// one frame on the sheet, and keeps to its own sheets. How to do the same for another Pokémon: docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/<dex>/<Pose>.png and its markers in public/baked2/<dex>.json, <dex>: 0303s and 0303-0003s; the same in public/baked2/shiny
//   the poses' tables: public/assets/sprites/anims.json
//
// How the poses are laid out and baked: smash-poses.js. The sheet is drawn PMD's size and in PMD's lines, so nothing is made smaller, and
// only the colours change. The blur of a blow stays in the poses; the white marks of a bite are left out: the engine draws them
// (mawile-smash-fx.js), where the markers are: head, for a pose its jaws bite or breathe in, the middle of those, otherwise its face.
//
// Run from the repository root: node tools/sprites/mawile-smash.js   (it writes all of the above again each time)
const { bakedSprite, beside, buildPose, cutPose, smashSheet, smearOf, trunk, writeLooks } = require('./smash-poses');

const TABLE = 'public/assets/sprites/anims.json';

// The sheet's colours to PMD Mawile's; its eyes and a smear one shade off, so that they are not taken for its mouth and its body
const BLACK = '0,0,0', SKIN = '71,103,111', BLUR = '71,103,112', MOUTH = ['159,0,0', '215,63,0', '255,135,95'], EYES = ['159,0,1', '215,63,1']; // prettier-ignore
const DARK = '55,55,55';
const COLOURS = {
  '0,0,0': BLACK, [DARK]: SKIN, '95,95,95': '127,143,151', '248,224,152': '255,231,159', '216,168,96': '223,175,103', '184,112,32': '191,119,39', '248,248,248': '255,255,255', '255,255,255': '255,255,255',
  '152,0,0': MOUTH[0], '208,56,0': MOUTH[1], '248,128,88': MOUTH[2], '156,74,106': EYES[0], '189,98,139': EYES[1], '168,176,184': '175,183,191', '208,216,216': '215,223,223',
}; // prettier-ignore
/** The whirl it rolls up in is drawn in shades between those: each to the nearest. */
const WHIRL = [BLACK, SKIN, '127,143,151', '255,231,159', '223,175,103', '255,255,255'];
/** What PMD Mawile's colours are in its shiny sheets, and in its Altcolor skin's. */
const looks = (skin, light, dress, shade, dark, mouth, tongue, blur = [skin[0], skin[1], skin[2] + 1]) =>
  new Map(Object.entries({ [SKIN]: skin, [BLUR]: blur, '127,143,151': light, '255,231,159': dress, '223,175,103': shade, '191,119,39': dark, [MOUTH[0]]: mouth, [EYES[0]]: mouth, [MOUTH[1]]: tongue, [EYES[1]]: tongue }));
const SHINY = looks([106, 47, 77], [157, 90, 124], [255, 231, 159], [223, 189, 103], [191, 130, 39], [168, 12, 25], [221, 54, 11]);
const ALT = looks([82, 93, 96], [136, 138, 140], [255, 231, 159], [223, 189, 103], [191, 130, 39], [159, 0, 0], [215, 63, 0]);
const SHINY_ALT = looks([123, 35, 72], [191, 88, 135], [255, 215, 159], [223, 155, 103], [191, 93, 39], [168, 12, 25], [221, 54, 11]);

// The poses, [x, y, w, h] on the sheet, under the sheet's own headings. `base`: the y of the ground under a row, or null: each frame's own
// lowest pixel; `jaws`: it bites or breathes with its jaws, and `mouth` is where on the sheet, when that is not the middle of their red.
const row = (base, boxes, more) => boxes.map(([x, y, w, h, ...mouth]) => ({ base: base ?? y + h, box: [x, y, w, h], ...(mouth.length && { mouth }), ...more }));
const pick = (frames, order) => order.map((i) => frames[i]);
const off = (up, frames) => frames.map((frame) => ({ ...frame, base: frame.box[1] + frame.box[3] + up }));
const JAWS = { jaws: true };
const CROUCH = row(71, [[128, 44, 26, 27], [158, 39, 26, 32]]); // "Crouch"
const RUN = row(185, [[23, 160, 41, 25], [68, 160, 41, 24], [113, 160, 41, 24]]); // "Run"
const JUMP = row(null, [[26, 220, 26, 32], [55, 227, 26, 20], [84, 214, 26, 34], [115, 220, 26, 32], [145, 225, 26, 27]]); // "Jump"
const JABS = row(314, [[23, 289, 27, 25], [54, 290, 27, 23], [84, 291, 26, 25], [113, 292, 22, 26], [138, 290, 26, 24], [168, 290, 40, 24], [213, 289, 27, 25], [244, 289, 21, 25], [268, 286, 26, 27], [298, 280, 28, 33], [329, 277, 39, 36], [372, 286, 48, 28], [440, 296, 48, 18], [511, 290, 37, 23], [553, 289, 19, 24]], JAWS); // "Attacks"
const WHEEL = row(null, [[23, 362, 29, 20], [56, 360, 47, 22], [108, 356, 39, 27], [154, 341, 26, 42], [189, 369, 42, 26], [236, 369, 26, 42], [268, 357, 42, 26]], JAWS); // its "(Aerial)"
const SLAM = row(480, [[26, 459, 43, 21], [72, 463, 48, 21], [123, 461, 46, 19], [172, 429, 23, 50], [204, 429, 38, 51], [247, 432, 25, 48]], JAWS); // "Left/Right Smash"
const SWING = row(541, [[27, 517, 38, 24], [69, 520, 20, 20], [93, 525, 26, 18], [123, 517, 43, 24], [168, 517, 37, 23], [212, 516, 19, 25]], JAWS); // "(Tilt)"
const SPARE = row(540, [[275, 508, 26, 32], [308, 511, 20, 26], [334, 506, 28, 33]]); // beside it
const HOP_SLAM = row(620, [[26, 598, 43, 21], [72, 602, 48, 21], [123, 600, 46, 19], [172, 568, 23, 50], [200, 567, 43, 53], [246, 594, 40, 26], [291, 599, 20, 21], [315, 597, 39, 23]], JAWS); // its "(Aerial)"
const BACK = row(669, [[27, 640, 33, 29], [65, 633, 38, 35], [124, 640, 47, 28], [194, 651, 47, 18], [244, 643, 42, 26]], JAWS); // under it
const UP = row(766, [[26, 745, 29, 20], [59, 743, 47, 22], [110, 740, 35, 26], [150, 726, 29, 40], [183, 723, 35, 43], [226, 714, 18, 52], [265, 714, 18, 52], [292, 717, 25, 48]], JAWS); // "Up + A"
const UP_SWING = row(838, [[27, 814, 38, 24], [70, 817, 20, 20], [94, 791, 55, 46], [154, 791, 31, 46]], JAWS); // "(Up Tilt)"
UP_SWING[2].dress = [120, 831]; // (cut in pieces by its arms: the spot on its jaws is larger)
const UP_LEAP = row(927, [[25, 894, 34, 32], [64, 884, 35, 43], [107, 876, 18, 51], [146, 876, 18, 51], [173, 878, 25, 48]], JAWS); // its "(Aerial)"
const SWEEP = row(989, [[27, 965, 38, 24], [69, 968, 20, 20], [93, 973, 26, 18], [123, 965, 43, 24], [170, 961, 38, 26], [212, 959, 45, 29], [260, 962, 48, 26], [313, 972, 48, 16], [365, 968, 26, 20]], JAWS); // "Down + A", and its "B + Up"
const LOW = row(1045, [[26, 1024, 43, 21]]); // "(Down Tilt)"
const DROP = row(null, [[27, 1078, 42, 26], [72, 1081, 39, 26, 78, 1092], [114, 1081, 39, 23, 119, 1092]], JAWS); // its "(Aerial)"
const CANNON = row(1178, [[26, 1155, 27, 23], [56, 1156, 26, 25], [88, 1156, 24, 26], [118, 1154, 38, 25, 151, 1171], [160, 1154, 36, 24, 190, 1165], [200, 1138, 36, 40, 228, 1159], [241, 1145, 32, 33, 266, 1163], [277, 1155, 39, 23, 310, 1166], [322, 1154, 26, 24]], JAWS); // "B Moves"
const LUNGE = row(null, [[29, 1213, 26, 32], [62, 1219, 41, 25], [468, 1207, 26, 34], [497, 1214, 30, 29]]); // "(B + Left/Right)"
const BITE_DOWN = row(1424, [[26, 1401, 27, 23], [59, 1400, 34, 24, 64, 1411]], JAWS); // "(B + Down)"
const HURT = row(1493, [[172, 1473, 36, 20], [212, 1471, 27, 22]]); // the end of "Damage"
const ROLL = row(null, [[24, 1526, 30, 27], [60, 1523, 27, 30], [94, 1526, 30, 27], [129, 1525, 27, 30]], { isWhirl: true }); // "(Rolling)"
const GUARD = row(1557, [[190, 1525, 26, 32], [244, 1523, 26, 34]]); // "(Guarding)"
const WINCE = row(1608, [[247, 1586, 27, 22], [284, 1586, 26, 22]]); // under it
const GRAB = row(1667, [[25, 1642, 27, 25], [56, 1642, 21, 25], [80, 1639, 26, 27], [110, 1633, 28, 33], [141, 1630, 39, 36], [184, 1650, 48, 16], [236, 1649, 48, 21]], JAWS); // "Grab"
const TAUNT = row(null, [[25, 1763, 26, 32], [54, 1772, 26, 20], [83, 1759, 26, 34], [112, 1766, 30, 29]]); // "Taunt"
const BECKON = row(1835, [[26, 1810, 19, 25], [53, 1809, 28, 26]]); // under it
const WON = row(1895, [[25, 1868, 24, 27], [55, 1868, 24, 27]]); // "Win"
const LOST = row(1892, [[131, 1868, 19, 24], [153, 1868, 19, 24], [175, 1868, 19, 24]]); // "Lose"
const GAPE = row(757, [[1104, 734, 27, 23], [1135, 734, 39, 23, 1141, 745], [1180, 725, 26, 32]], JAWS); // on the right, before the swirls
const FLIP = row(null, [[1374, 897, 32, 46], [1418, 921, 34, 30], [1460, 917, 34, 30]]); // on the right, without a heading

// Each pose sheet the engine gets (buildPose in smash-poses.js); `pmd`: the PMD sprite's anim its rows not drawn on the sheet show, its
// blow on the pose's; `turned`: its jaws strike behind it, so it turns its back on the foe. The basic attacks' hits are in patch 71.
const POSES = {
  // basic attacks and quick moves
  JawSwat: { side: pick(JABS, [1, 2, 3, 4, 5]), ticks: [3, 3, 3, 3, 6], hit: 4, turned: true, pmd: 'Swing' },
  JawSnap: { side: pick(JABS, [7, 8, 9, 10, 11, 12, 13, 14]), ticks: [2, 3, 3, 4, 3, 4, 3, 3], hit: 4, pmd: 'Attack' },
  JawSlam: { side: SLAM, ticks: [3, 3, 4, 3, 5, 4], hit: 4, pmd: 'Swing' },
  JawSwing: { side: SWING, ticks: [3, 3, 3, 3, 4, 3], hit: 3, pmd: 'Swing' },
  JawHop: { side: off(3, HOP_SLAM), ticks: [3, 3, 3, 3, 4, 3, 3, 3], hit: 4, pmd: 'Swing' },
  BackBite: { side: BACK, ticks: [3, 4, 4, 4, 3], hit: 2, turned: true, pmd: 'Attack' },
  UpBite: { side: UP, ticks: [2, 2, 3, 3, 4, 3, 4, 3], hit: 5, pmd: 'Attack' },
  UpSwing: { side: UP_SWING, ticks: [4, 3, 5, 5], hit: 2, pmd: 'Swing' },
  LeapBite: { side: off(4, UP_LEAP), ticks: [4, 4, 3, 5, 3], hit: 2, pmd: 'Attack' },
  JawSweep: { side: SWEEP, ticks: [3, 3, 3, 3, 3, 3, 3, 4, 3], hit: 3, pmd: 'Swing' },
  JawRoll: { side: off(2, WHEEL), ticks: [3, 3, 3, 3, 4, 3, 3], hit: 4, pmd: 'Rotate' },
  DropBite: { side: off(4, pick(DROP, [1, 2, 0])), ticks: [4, 5, 6], hit: 2, turned: true, pmd: 'Attack' },
  LowRam: { side: [RUN[0], ...LOW, ...LOW, RUN[2]], ticks: [3, 3, 4, 3], hit: 1, pmd: 'Attack' },
  JawQuake: { side: pick(BITE_DOWN, [1, 1, 0, 0]), ticks: [4, 4, 5, 6], hit: 2, turned: true, pmd: 'Attack' },
  Pounce: { side: [CROUCH[0], ...off(6, [FLIP[1], FLIP[2]]), CROUCH[1]], ticks: [4, 4, 5, 4], hit: 2, pmd: 'Hop' },
  JawRun: { side: RUN, ticks: [3, 3, 3], pmd: 'Walk' },
  Whirling: { side: off(1, ROLL), ticks: [2, 2, 2, 2], pmd: 'Rotate' },
  // its own looks of moves
  JawHold: { side: pick(GRAB, [1, 2, 3, 4, 5, 6]), ticks: [2, 3, 3, 5, 5, 5], hit: 4, pmd: 'Bite' },
  JawCannon: { side: CANNON, ticks: [3, 3, 3, 3, 4, 4, 4, 4, 4], hit: 5, pmd: 'Shoot' },
  JawGape: { side: GAPE, ticks: [5, 5, 5], hit: 1, turned: true, pmd: 'Shoot' },
  RoughPlay: { side: off(1, LUNGE), ticks: [5, 5, 5, 5], hit: 1, pmd: 'Hop' },
  SkyFlip: { side: [...off(8, [FLIP[0]]), ...off(2, pick(UP_LEAP, [4]))], ticks: [5, 5], pmd: 'Rotate' },
  Bound: { side: [JUMP[1], ...off(5, pick(JUMP, [0, 2, 3])), JUMP[4]], ticks: [4, 4, 4, 4, 4], hit: 2, pmd: 'Hop' },
  LowStance: { side: CROUCH, ticks: [6, 6], pmd: 'Charge' },
  JawGuard: { side: [...GUARD, SPARE[2]], ticks: [6, 6, 6], pmd: 'Charge' },
  Giggle: { side: TAUNT, ticks: [5, 5, 5, 5], pmd: 'Charge' },
  Beckon: { viewer: BECKON, ticks: [6, 10] },
  Weep: { viewer: LOST, ticks: [8, 8, 8] },
  Wince: { side: WINCE, ticks: [6, 6], pmd: 'Charge' },
  WornOut: { side: HURT, ticks: [12, 12], pmd: 'Sleep' },
  Win: { viewer: pick(WON, [0, 1, 0, 1, 0]), ticks: [10, 8, 8, 8, 60] },
}; // prettier-ignore

const numbers = (colour) => colour.split(',').map(Number);
const img = smashSheet('mawile_sprite_sheet_credits_desc_by_xxalexsmashxx_dllclqv.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0);
const nearest = (colour) => {
  const from = numbers(colour), far = (to) => numbers(to).reduce((sum, c, i) => sum + (c - from[i]) ** 2, 0); // prettier-ignore
  return WHIRL.reduce((best, to) => (far(to) < far(best) ? to : best));
};

/** A frame in PMD's colours, without the white marks of a bite, as a picture of its own. */
function drawing({ box: [x0, y0, w, h], isWhirl }) {
  const data = new Uint8Array(w * h * 4), blurred = smearOf({ box: [x0, y0, w, h], smear: [DARK] }, at, BACKGROUND);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const drawn = at(x0 + x, y0 + y), colour = drawn === BACKGROUND ? null : isWhirl ? nearest(drawn) : blurred.has(`${x0 + x},${y0 + y}`) ? BLUR : COLOURS[drawn]; // prettier-ignore
      if (colour) data.set([...numbers(colour), 255], (y * w + x) * 4);
    }
  return { width: w, height: h, data };
}

/** The head's pixels, whose middle its head is: the red of its jaws if it uses them, or its eyes; or, seen from behind, over its trunk. */
function head(px, w, h, { jaws, mouth }) {
  if (mouth) return [mouth];
  const of = (colours) => Array.from({ length: w * h }, (_, i) => i).filter((i) => px[i * 4 + 3] && colours.includes(px.subarray(i * 4, i * 4 + 3).join())).map((i) => [i % w, Math.floor(i / w)]); // prettier-ignore
  const red = jaws ? of(MOUTH) : [], eyes = of(EYES); // prettier-ignore
  if (red.length > 4) return red;
  if (eyes.length) return eyes;
  const { x, y } = trunk({ w, h, body: Array.from({ length: w * h }, (_, i) => px[i * 4 + 3]) });
  return [[x, y - 4]];
}

/**
 * The middle of its own small body, the largest patch of yellow (the spot on its jaws is a smaller one): PMD stands it there, and so its body
 * stays where it is while its jaws reach out.
 */
function dress({ px, w, h }) {
  const YELLOW = ['255,231,159', '223,175,103', '191,119,39'], left = new Set(Array.from({ length: w * h }, (_, i) => i).filter((i) => px[i * 4 + 3] && YELLOW.includes(px.subarray(i * 4, i * 4 + 3).join()))); // prettier-ignore
  let largest = [];
  for (const start of left) {
    const patch = [start];
    left.delete(start);
    for (const i of patch) for (const n of [i - 1, i + 1, i - w, i + w]) if (left.delete(n)) patch.push(n);
    if (patch.length > largest.length) largest = patch;
  }
  const mean = (of) => largest.reduce((sum, i) => sum + of(i), 0) / largest.length;
  return { x: mean((i) => i % w), y: mean((i) => Math.floor(i / w)) };
}

const isBody = (colour) => colour !== BLUR;
const poses = (frames) =>
  frames.map((frame) => {
    const own = drawing(frame), [x, y, w, h] = frame.box, mouth = frame.mouth && [frame.mouth[0] - x, frame.mouth[1] - y]; // prettier-ignore
    const pose = cutPose({ img: own, toColour: (colour) => colour, isBody, head }, [0, 0, w, h], { base: frame.base - y, clean: !frame.isWhirl, jaws: frame.jaws, mouth });
    return { ...pose, centroid: frame.dress ? { x: frame.dress[0] - x, y: frame.dress[1] - y } : frame.isWhirl ? trunk(pose) : dress(pose) };
  });

const { species, table, pmdSheet, pmdMarkers } = bakedSprite('0303', TABLE), kept = new Map(); // prettier-ignore
/** (each PMD sheet is read once only: many poses share one) */
const once = (read, name) => (anim) => kept.get(name + anim) || kept.set(name + anim, read(anim)).get(name + anim);
const look = { poses, table, pmdSheet: once(pmdSheet, 'sheet '), pmdMarkers: once(pmdMarkers, 'markers ') };
const built = Object.entries(POSES).map(([name, spec]) => {
  const pmd = spec.pmd && { anim: spec.pmd, frames: beside(table[spec.pmd], spec.ticks.length, spec.hit) };
  return buildPose(name, { ...spec, pmd }, look);
});
writeLooks([{ dex: '0303s', built, species }, { dex: '0303s', shiny: true, built, colours: SHINY, species }, { dex: '0303-0003s', built, colours: ALT, species }, { dex: '0303-0003s', shiny: true, built, colours: SHINY_ALT, species }], TABLE); // prettier-ignore
console.log(built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
