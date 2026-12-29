// Builds the poses Absol has for its basic attacks and its own looks of moves (engine patch 86-absol-moves) from XxAlexsmashxX's
// Smash-style sheet "Absol" (deviantart.com/xxalexsmashxx; kept in docs/smash). Absol (0359) and its Alternate skin (0359-0004) keep their
// PMD sheets for everything else; the engine adds these poses to them as it loads them (engine patch 25-sheet-art). Mega Absol is on the
// sheet sitting, seen from the front: that is how it wins. How to do the same for another Pokémon: docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/<dex>/<Pose>.png and its markers in public/baked2/<dex>.json, <dex>: 0359s, 0359-0004s and 0359ms (Mega); the same in
//   public/baked2/shiny, but for the skin, which has no shiny
//   the poses' tables: public/assets/sprites/anims.json
//
// How the poses are laid out and baked: smash-poses.js. The sheet draws Absol lilac and half as large again as PMD: every pose is cut down
// by one SCALE (Mega Absol by its own), so that it neither swells nor shrinks as it goes from one to the other (tests/sprites/smash-poses.test.js), and takes PMD's
// colours. The arcs its horn and its tail draw stay in the poses; the marks of its claws, the stones and the light of its other moves are
// cut out by absol-smash-fx.js. The head marker is at its mouth, as PMD's.
//
// Run from the repository root: node tools/sprites/absol-smash.js   (it writes all of the above again each time)
const { bakedSprite, beside, buildPose, cutPose, drawSmall, smashSheet, smearOf, trunk, writeLooks } = require('./smash-poses');

const SCALE = 0.55;
/** Mega Absol's, which the sheet draws larger still beside its PMD sprite. */
const MEGA_SCALE = 0.48;
/** How much a pixel of a line within the body counts as the frame is made smaller. */
const LINE_WEIGHT = 0.55;
const TABLE = 'public/assets/sprites/anims.json';

// The sheet's colours to PMD Absol's. Its fur is one lilac on the sheet, and white with a shade in PMD's: white where the light falls on it.
const BLACK = '0,0,0', WHITE = '255,255,255', PALE = '215,223,223', SHADE = '175,183,191', HORN = '127,143,151', DARK_HORN = '71,103,111', EYE = '159,0,0'; // prettier-ignore
const FUR = '164,159,192';
const COLOURS = {
  [FUR]: PALE, '96,83,138': SHADE, '96,96,128': SHADE, '214,211,250': PALE, '202,185,212': PALE, '241,240,244': WHITE, '244,242,244': WHITE, '246,239,235': WHITE, '224,248,248': WHITE, '255,255,255': WHITE,
  '59,50,131': HORN, '40,35,86': DARK_HORN, '0,0,25': BLACK, '128,32,64': EYE, '96,32,64': EYE, '0,0,0': BLACK, '8,8,8': BLACK, '26,26,26': BLACK, '24,18,11': BLACK, '5,8,12': BLACK,
}; // prettier-ignore
/** The curled-up body it rolls as is all in the paler lilac: that is white, but for its shade. */
const BALL = { ...COLOURS, '214,211,250': WHITE };
/** Sitting, seen from the front, its fur is white and has two shades. */
const SITTING = { ...COLOURS, [FUR]: SHADE };
/** Its tail turned to steel, and the arcs its horn and its tail leave: not PMD's, and not outlined. */
const STEEL = { '212,229,247': '224,234,248', '184,224,248': '224,234,248', '142,168,203': '158,176,204', '39,69,109': '58,74,104' };
/** The rock it stands on when it has won. */
const ROCK = { '140,119,106': '150,124,104', '102,81,67': '110,86,70', '63,45,34': '72,52,40' };
/** The blur of its horn, one shade off the horn's own colours, so that it is not taken for its body. */
const BLUR = { '59,50,131': '127,143,152', '40,35,86': '71,103,112' };
/** What PMD Absol's colours are in its shiny sheets, and in its Alternate skin's. */
const looks = (horn, dark, pale, shade, eye) => new Map(Object.entries({ [HORN]: horn, [BLUR['59,50,131']]: horn, [DARK_HORN]: dark, [BLUR['40,35,86']]: dark, [PALE]: pale, [SHADE]: shade, [EYE]: eye })); // prettier-ignore
const SHINY = looks([207, 109, 93], [166, 60, 52], [239, 223, 247], [190, 158, 207], [12, 182, 166]);
const ALTERNATE = looks([107, 122, 170], [92, 90, 153], [215, 222, 235], [175, 176, 201], [179, 64, 67]);
/** Mega Absol's, plain and shiny. */
const MEGA = { ...SITTING, '96,83,138': '166,180,193', [FUR]: '215,223,223', '59,50,131': '107,126,158', '40,35,86': '79,98,130', '128,32,64': '152,0,0', '96,32,64': '152,0,0' };
const SHINY_MEGA = new Map(Object.entries({ '215,223,223': [230, 231, 235], '166,180,193': [191, 199, 217], '107,126,158': [222, 121, 102], '79,98,130': [182, 80, 101], '152,0,0': [34, 169, 132] }));

// The poses, [x, y, w, h] on the sheet, under the sheet's own headings. `base`: the y of the ground under a row, or null: each frame's own
// lowest pixel; `shades`: its colours, where they are not COLOURS; `detail`: how much
// its lines count there.
const row = (base, boxes, more) => boxes.map(([x, y, w, h]) => ({ base: base ?? y + h, box: [x, y, w, h], ...more }));
const pick = (frames, order) => order.map((i) => frames[i]);
const off = (up, frames) => frames.map((frame) => ({ ...frame, base: frame.box[1] + frame.box[3] + up }));
const BALLED = { shades: BALL };
const CROUCH = row(93, [[316, 38, 55, 55], [382, 46, 59, 47]]); // "Crouch"
const RUN = row(264, [[14, 215, 65, 49], [87, 215, 63, 49], [160, 216, 67, 45], [233, 213, 64, 51]]); // "Run"
const JUMP = row(null, [[15, 300, 66, 56], [92, 288, 38, 68], [140, 285, 48, 67], [200, 298, 61, 47], [269, 302, 55, 54]]); // "Jump"
const TURN = row(441, [[768, 386, 55, 55], [829, 384, 58, 57], [902, 384, 54, 56], [978, 390, 46, 51], [1042, 387, 35, 54], [1089, 396, 43, 47], [1138, 387, 55, 57], [1201, 387, 59, 54], [1269, 382, 50, 61], [1326, 381, 50, 63]]); // "Attacks", its third and fourth hit
const WHEEL = row(null, [[16, 492, 47, 41], [71, 492, 48, 41], [125, 492, 53, 48], [182, 484, 48, 53], [235, 477, 53, 48], [294, 480, 48, 53], [349, 492, 53, 48], [406, 484, 48, 41], [461, 472, 48, 72], [516, 487, 61, 47]], BALLED); // its "(Aerial)"
const CLEAVE = row(634, [[15, 571, 50, 63], [74, 572, 50, 61], [131, 577, 59, 54], [198, 577, 55, 57], [259, 586, 52, 47], [318, 587, 59, 47]]); // "Left/Right Smash"; Psycho Cut's too
const GORE = row(727, [[579, 672, 55, 55], [645, 670, 49, 57], [706, 677, 68, 50], [785, 676, 55, 51], [849, 673, 35, 54], [896, 680, 43, 47], [946, 680, 59, 47]]); // beside "(Tilt)"
const TAIL_WHEEL = row(null, [[18, 768, 40, 35], [65, 771, 35, 40], [106, 771, 40, 35], [154, 764, 35, 40], [201, 750, 71, 72], [286, 756, 55, 62], [358, 758, 61, 47]], BALLED); // its "(Aerial)"
const STEEL_TAIL = row(889, [[17, 836, 63, 53], [91, 836, 57, 53], [153, 836, 63, 53], [220, 836, 66, 53], [295, 836, 60, 53], [365, 836, 54, 53], [427, 836, 53, 53], [486, 836, 60, 53]]); // under it
const LIFT = row(980, [[13, 927, 55, 53], [75, 934, 52, 46], [133, 925, 55, 55], [195, 920, 50, 60], [252, 925, 59, 54], [318, 919, 50, 61]]); // "Up + A"
const JAB_UP = row(1084, [[17, 1029, 55, 55], [80, 1021, 50, 63], [136, 1010, 54, 70], [199, 1016, 57, 65], [264, 1021, 50, 62]]); // "(Up Tilt)"
const HORN_ARC = row(1186, [[16, 1125, 50, 61], [73, 1129, 59, 54], [140, 1125, 66, 58], [214, 1120, 41, 64], [266, 1111, 53, 66], [324, 1113, 57, 69], [389, 1136, 61, 47]]); // its "(Aerial)"
const STOMP = row(2025, [[2296, 1962, 50, 63], [2355, 1962, 50, 62], [2412, 1958, 57, 64], [2477, 1970, 55, 55], [2540, 1977, 59, 48], [2609, 1978, 59, 47]]); // "Down + A", drawn again on the right without the stones
const TAP = row(1378, [[15, 1323, 55, 55], [77, 1315, 49, 61], [136, 1315, 58, 61], [200, 1315, 50, 61]]); // "(Down Tilt)"
const STEEL_WHEEL = row(null, [[18, 1420, 35, 40], [59, 1420, 40, 35], [107, 1413, 35, 40], [154, 1407, 67, 59], [238, 1407, 55, 62], [311, 1407, 61, 47], [383, 1407, 61, 47]], BALLED); // its "(Aerial)"
const RISE = row(1734, [[19, 1669, 50, 63], [78, 1670, 50, 61], [135, 1675, 59, 54], [202, 1675, 55, 57], [264, 1675, 64, 54], [337, 1663, 40, 64], [389, 1661, 53, 59], [447, 1667, 57, 58], [512, 1679, 61, 47]]); // "B + Up"
const STALK = row(1816, [[19, 1766, 61, 47], [90, 1759, 67, 45], [167, 1757, 66, 56], [245, 1761, 55, 55], [309, 1769, 59, 47]]); // "B + Down"
const DASH_CLAW = row(1816, [[1011, 1760, 66, 56], [1088, 1759, 75, 45], [1169, 1763, 78, 53], [1252, 1769, 63, 47], [1343, 1769, 60, 47], [1438, 1761, 55, 55]]); // the last part of it
const HURT = row(1906, [[21, 1843, 50, 63], [82, 1845, 50, 61], [140, 1852, 59, 54], [213, 1845, 53, 59], [275, 1856, 69, 42], [351, 1877, 77, 29]]); // "Damage"
const ROLL = row(null, [[20, 1948, 40, 35], [67, 1951, 35, 39], [108, 1951, 40, 35], [156, 1944, 35, 40]], BALLED); // "(Rolling)"
const SIT = row(2309, [[20, 2246, 51, 63], [82, 2251, 48, 58], [140, 2251, 48, 58], [197, 2254, 51, 55]]); // "Taunt"
const WON = row(2419, [[18, 2345, 80, 74], [106, 2350, 82, 69]]); // "Win"
const SWIPE = row(1293, [[2355, 1238, 55, 55], [2416, 1238, 63, 55], [2489, 1234, 56, 59], [2555, 1234, 53, 59], [2617, 1235, 49, 58]]); // on the right: the first hit of "Attacks", without its marks
const RAKE = row(1361, [[2350, 1307, 55, 52], [2412, 1307, 58, 52], [2476, 1308, 55, 51], [2538, 1315, 67, 44], [2612, 1307, 55, 55]]); // under it: the second
const LUNGE = row(1526, [[2130, 1467, 66, 56], [2207, 1468, 67, 45], [2285, 1473, 61, 47], [2354, 1471, 55, 55]]); // "Feint"
const BREATH = row(1606, [[1876, 1551, 55, 55], [1937, 1562, 67, 44], [2009, 1562, 67, 44]]); // before the bolts
const CURL = row(null, [[2009, 1893, 47, 41], [2065, 1893, 47, 41], [2446, 1869, 54, 72], [2612, 1869, 48, 72]], BALLED); // in the violet rings
const FRONT = row(null, [[2616, 814, 49, 71]], { shades: SITTING, detail: 1 }), MEGA_FRONT = row(null, [[2537, 811, 77, 74]], { detail: 1, scale: MEGA_SCALE }); // sitting, on the right

// Each pose sheet the engine gets (buildPose in smash-poses.js); `pmd`: the PMD sprite's anim its rows not drawn on the sheet show, its
// blow on the pose's. The basic attacks' hits are in patch 86.
const POSES = {
  // basic attacks and quick moves
  PawSwipe: { side: SWIPE, ticks: [3, 3, 3, 4, 4], hit: 3, pmd: 'Attack' },
  PawRake: { side: RAKE, ticks: [3, 3, 3, 4, 4], hit: 2, pmd: 'Attack' },
  PawTap: { side: TAP, ticks: [3, 4, 5, 4], hit: 2, pmd: 'Attack' },
  DashClaw: { side: [DASH_CLAW[0], ...off(4, [DASH_CLAW[1]]), ...DASH_CLAW.slice(2)], ticks: [3, 4, 4, 4, 4, 4], hit: 2, pmd: 'QuickStrike' },
  HornTurn: { side: TURN, ticks: [2, 3, 3, 3, 3, 3, 3, 3, 3, 3], hit: 6, pmd: 'Swing' },
  HornCleave: { side: CLEAVE, ticks: [4, 4, 5, 2, 3, 7], hit: 4, pmd: 'Swing' },
  HornGore: { side: GORE, ticks: [3, 3, 4, 3, 3, 3, 5], hit: 5, pmd: 'Swing' },
  HornJab: { side: JAB_UP, ticks: [3, 3, 4, 4, 4], hit: 2, pmd: 'Attack' },
  HornArc: { side: [...HORN_ARC.slice(0, 3), ...off(5, HORN_ARC.slice(3, 5)), HORN_ARC[5], ...off(3, [HORN_ARC[6]])], ticks: [3, 3, 3, 3, 4, 4, 3], hit: 4, pmd: 'Swing' },
  HornWheel: { side: off(3, WHEEL), ticks: [3, 2, 2, 2, 2, 2, 2, 2, 3, 3], hit: 4, pmd: 'Rotate' },
  TailScythe: { side: off(3, TAIL_WHEEL), ticks: [2, 2, 2, 2, 5, 4, 3], hit: 4, pmd: 'Rotate' },
  StoneLift: { side: LIFT, ticks: [3, 4, 3, 4, 7, 4], hit: 3, pmd: 'Attack' },
  PawStomp: { side: STOMP, ticks: [3, 3, 5, 3, 4, 8], hit: 4, pmd: 'Attack' },
  CurlPulse: { side: off(5, CURL), ticks: [4, 6, 5, 5], hit: 1, pmd: 'Rotate' },
  Gallop: { side: RUN, ticks: [3, 3, 3, 3], pmd: 'Walk' },
  DodgeRoll: { side: off(1, ROLL), ticks: [2, 2, 2, 2], pmd: 'Rotate' },
  // its own looks of moves
  SteelTail: { side: STEEL_TAIL, ticks: [4, 3, 3, 3, 3, 3, 3, 3], hit: 5, pmd: 'Charge' },
  SteelWheel: { side: off(4, STEEL_WHEEL), ticks: [2, 2, 2, 5, 4, 3, 3], hit: 3, pmd: 'Rotate' },
  HornRise: { side: [...RISE.slice(0, 5), ...off(5, RISE.slice(5, 7)), RISE[7], ...off(3, [RISE[8]])], ticks: [3, 3, 4, 3, 3, 3, 4, 4, 3], hit: 5, pmd: 'Swing' },
  LongLeap: { side: [LUNGE[0], ...off(5, [LUNGE[1]]), LUNGE[2], LUNGE[3]], ticks: [4, 6, 4, 4], hit: 1, pmd: 'QuickStrike' },
  LowBreath: { side: BREATH, ticks: [4, 5, 5], hit: 1, pmd: 'Shoot' },
  LowStalk: { side: [...CROUCH, STALK[4]], ticks: [5, 6, 6], pmd: 'Charge' },
  Bound: { side: [JUMP[0], ...off(6, pick(JUMP, [2, 3])), JUMP[4]], ticks: [4, 5, 5, 4], hit: 1, pmd: 'Hop' },
  HeadHigh: { side: pick(HURT, [0, 1, 2]), ticks: [4, 5, 8], hit: 2, pmd: 'Charge' },
  SitProud: { side: SIT, ticks: [5, 5, 8, 12], pmd: 'Charge' },
  Flung: { side: off(4, pick(HURT, [3, 4])), ticks: [6, 6], pmd: 'Hurt' },
  WornOut: { side: [HURT[5], HURT[5]], ticks: [12, 12], pmd: 'Sleep' },
  SitFront: { viewer: [...FRONT, ...FRONT], ticks: [10, 10] },
  Win: { viewer: pick(WON, [0, 1, 0]), ticks: [14, 26, 60] },
}; // prettier-ignore
const MEGA_POSES = { Win: { viewer: [...MEGA_FRONT, ...MEGA_FRONT], ticks: [30, 60] } };

const numbers = (colour) => colour.split(',').map(Number);
const img = smashSheet('absol_sprite_sheet_credits_desc_by_xxalexsmashxx_dllcn6u.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0), AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // prettier-ignore

/** The pixels of a frame that hang together with its largest drawing, as 'r,g,b' of the sheet; null: the others, the background, the marks of its claws. */
function cutOut([x0, y0, w, h], known) {
  const px = Array.from({ length: w * h }, (_, i) => at(x0 + (i % w), y0 + Math.floor(i / w))).map((colour) => (known[colour] ? colour : null)); // prettier-ignore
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

/** Of a line within its body the shrinking may leave a dot here and there: a shade is all that is left of it. */
function shadeDots({ width, height, data }) {
  const colour = (i) => (data[i * 4 + 3] ? data.subarray(i * 4, i * 4 + 3).join() : null), near = [-width - 1, -width, -width + 1, -1, 1, width - 1, width, width + 1]; // prettier-ignore
  const dots = Array.from({ length: width * height }, (_, i) => i).filter((i) => colour(i) === BLACK && near.every((n) => colour(i + n)) && near.filter((n) => colour(i + n) === BLACK).length < 2);
  for (const i of dots) data.set(numbers(SHADE), i * 4);
}

/** A frame PMD's size and in the look's `colours`, as a picture of its own with 1 px round it (drawSmall), and its eyes there ([x, y]). */
function drawing({ box, shades = COLOURS, detail = LINE_WEIGHT, scale = SCALE }, colours) {
  const [x0, y0, w, h] = box, known = { ...(colours === COLOURS ? shades : colours), ...STEEL, ...ROCK }, px = cutOut(box, known); // prettier-ignore
  const get = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? px[y * w + x] : null);
  const blurred = smearOf({ box, smear: Object.keys({ ...BLUR, ...STEEL }) }, (x, y) => get(x - x0, y - y0) || BACKGROUND, BACKGROUND);
  const isEdge = (x, y) => known[get(x, y)] === BLACK && AROUND.some(([dx, dy]) => !get(x + dx, y + dy));
  // the light falls on its fur: no more than 5 px under the top of it
  const isLit = (x, y) => [1, 2, 3, 4, 5].some((up) => ![FUR, '241,240,244'].includes(get(x, y - up)));
  const colourAt = (x, y) => {
    const colour = get(x, y);
    if (!colour || isEdge(x, y)) return null;
    if (blurred.has(`${x0 + x},${y0 + y}`) && BLUR[colour]) return BLUR[colour];
    return colour === FUR && known[FUR] === PALE && isLit(x, y) ? WHITE : known[colour];
  };
  const small = drawSmall({ w, h, scale, colourAt, isEdge, lineWeight: detail }), eyes = [];
  shadeDots(small);
  // its eyes, which the shrinking loses: red, a pixel for each
  for (let i = 0; i < w * h; i++) {
    if (known[px[i]] !== known['128,32,64'] || known[px[i - 1]] === known[px[i]] || known[px[i - w]] === known[px[i]]) continue;
    const [x, y] = [i % w, Math.floor(i / w)].map((v) => Math.floor((v + 0.5) * scale) + 1);
    if (eyes.some(([ex, ey]) => Math.abs(ex - x) < 2 && Math.abs(ey - y) < 2)) continue;
    eyes.push([x, y]);
    small.data.set([...numbers(known['128,32,64']), 255], (y * small.width + x) * 4);
  }
  return { small, eyes };
}

/** The head's pixels, whose middle is its mouth: before and under its eyes; or, its face turned away, over the front of its trunk. */
function head(px, w, h, { eyes, viewer }) {
  if (eyes.length) return eyes.map(([x, y]) => [x + (viewer ? 0 : 2), y + 2]);
  const { x, y } = trunk({ w, h, body: Array.from({ length: w * h }, (_, i) => px[i * 4 + 3]) });
  return [[x + 5, y - 5]];
}

/** The poses of a row of the sheet, PMD's size, in a look's colours. */
const posesOf = (colours) => {
  const body = new Set([...Object.values(colours), BLACK]);
  return (frames, behind, { viewer }) =>
    frames.map((frame) => {
      const { small, eyes } = drawing(frame, colours);
      const pose = cutPose({ img: small, toColour: (colour) => colour, isBody: (colour) => body.has(colour), head }, [0, 0, small.width, small.height], { base: Math.round((frame.base - frame.box[1]) * (frame.scale ?? SCALE)) + 2, eyes, viewer });
      return { ...pose, centroid: trunk(pose) };
    });
};

/** `read`, which reads each of its PMD sheets once only: many poses share one. */
const once = (read, kept = new Map()) => (anim) => kept.get(anim) || kept.set(anim, read(anim)).get(anim);
const build = (poses, colours, { species, table, pmdSheet, pmdMarkers }) => {
  const look = { poses: posesOf(colours), table, pmdSheet: once(pmdSheet), pmdMarkers: once(pmdMarkers) };
  return Object.entries(poses).map(([name, spec]) => {
    const pmd = spec.pmd && { anim: spec.pmd, frames: beside(species.anims[spec.pmd], spec.ticks.length, spec.hit) };
    return buildPose(name, { ...spec, pmd }, look);
  });
};
const plain = bakedSprite('0359', TABLE), mega = bakedSprite('0359m', TABLE), built = build(POSES, COLOURS, plain), megaBuilt = build(MEGA_POSES, MEGA, mega); // prettier-ignore
writeLooks([{ dex: '0359s', built, species: plain.species }, { dex: '0359s', shiny: true, built, colours: SHINY, species: plain.species }, { dex: '0359-0004s', built, colours: ALTERNATE, species: plain.species }, { dex: '0359ms', built: megaBuilt, species: mega.species }, { dex: '0359ms', shiny: true, built: megaBuilt, colours: SHINY_MEGA, species: mega.species }], TABLE); // prettier-ignore
console.log(built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
