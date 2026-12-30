// Builds the poses Iron Valiant has for its basic attacks and its own looks of moves (engine patch 98-iron-valiant-moves) from
// XxAlexsmashxX's Smash-style sheet "Iron Valiant" (deviantart.com/xxalexsmashxx; kept in docs/smash). It keeps its PMD sheets for
// everything else; the engine adds these poses to them as it loads them (engine patch 25-sheet-art). How to do the same for another
// Pokémon: docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/1006s/<Pose>.png and its markers in public/baked2/1006s.json; the same in public/baked2/shiny
//   the poses' tables: public/assets/sprites/anims.json
//
// How the poses are laid out and baked: smash-poses.js. The sheet draws Iron Valiant 50 px tall, PMD 30: every pose is cut down by one
// SCALE, so that it neither swells nor shrinks as it goes from one to the other (tests/sprites/smash-poses.test.js), and takes PMD's
// colours. The light its blades leave in the air stays in the poses, without an outline; the effects are cut out by
// iron-valiant-smash-fx.js. The head marker is at its mouth, or, where it holds out its palm, there; the right hand's at the front-most of
// it: the tip of its blade, or its hand where it holds none.
//
// Run from the repository root: node tools/sprites/iron-valiant-smash.js   (it writes all of the above again each time)
const { bakedSprite, beside, buildPose, cutPose, drawSmall, smashSheet, smearOf, trunk, writeLooks } = require('./smash-poses');

const SCALE = 0.6, SITE = 'public/assets/sprites/anims.json'; // prettier-ignore
/** How much a pixel of a line within the body counts as the frame is made smaller. */
const LINE_WEIGHT = 0.5;

// The sheet's colours to PMD Iron Valiant's, and to those the light of its blades has
const BLACK = '0,0,0', WHITE = '255,255,255', PALE = '199,199,207', GREY = '103,119,127', GREEN = '0,143,41', DEEP = '0,103,59', LIGHT = '102,184,88', BLUE = '101,188,228', CREST = '41,123,168', PINK = '251,90,150'; // prettier-ignore
const HELMET = '40,208,64', BLADE = '248,160,248';
const COLOURS = { '0,0,0': BLACK, '240,240,240': WHITE, '176,176,200': PALE, '112,112,137': GREY, '64,128,80': GREEN, '232,144,32': DEEP, '115,198,41': CREST, [HELMET]: LIGHT, '152,240,208': BLUE, '224,16,48': PINK, [BLADE]: PINK }; // prettier-ignore
const GLOW = { [BLADE]: '255,166,199', '240,240,240': '255,254,255' };
/** What PMD's colours are in its shiny sheets (which are the same drawings). */
const SHINY = { [GREEN]: '143,151,159', [DEEP]: '103,119,127', [LIGHT]: '199,199,207', [BLUE]: '166,174,178', '173,220,110': '255,255,255', '41,123,168': '103,119,127' };

// The poses, [x, y, w, h] on the sheet, under the sheet's own headings. `base`: the y of the ground under a row, or null: each frame's
// own lowest pixel. `isLit`: what its blades leave in the air is there too.
const row = (base, boxes) => boxes.map((box) => ({ base: base ?? box[1] + box[3], box }));
const pick = (frames, order) => order.map((i) => frames[i]);
const off = (up, frames) => frames.map((frame) => ({ ...frame, base: frame.box[1] + frame.box[3] + up }));
const left = (frames) => frames.map((frame) => ({ ...frame, left: true }));
/** Its hands' and its mouth's markers on the palm it holds out: what is gathered between them, and the beams, lie before it, not before its chest or face. */
const palm = (frames) => frames.map((frame) => ({ ...frame, isPalm: true }));
/** Those of the frames whose numbers are `which`, lit. */
const lit = (frames, ...which) => frames.map((frame, i) => (which.includes(i) ? { ...frame, isLit: true } : frame));
const STAND = row(94, [[34, 44, 48, 50], [106, 44, 48, 50]]); // "Stand"
const CROUCH = row(92, [[584, 51, 26, 41]]); // "Crouch"
const RUN = row(265, [[31, 221, 33, 44], [76, 220, 33, 44], [128, 222, 33, 42], [184, 221, 33, 43], [236, 221, 33, 44], [291, 218, 33, 45], [341, 220, 33, 44], [399, 220, 33, 44]]); // "Run"
const JUMP = row(null, [[33, 310, 30, 41], [80, 299, 30, 49], [129, 310, 26, 41]]); // "Jump"
const COMBO = lit(row(446, [[32, 390, 48, 56], [93, 392, 74, 54], [176, 392, 57, 54], [244, 393, 55, 54], [309, 392, 55, 54], [378, 388, 39, 58], [435, 394, 38, 52], [492, 398, 46, 46], [553, 379, 47, 65], [626, 379, 39, 65], [680, 379, 36, 65], [727, 389, 48, 56], [784, 388, 38, 56], [825, 390, 79, 64], [908, 399, 48, 55], [963, 392, 46, 53]]), 1, 2, 3, 8, 13); // "Attacks"
const WHIRL = lit(row(null, [[31, 484, 58, 53], [96, 484, 53, 53], [151, 484, 45, 53], [208, 484, 60, 53]]), 0, 1, 2, 3); // their "(Aerial)"
const RAISES = row(636, [[33, 585, 36, 53], [621, 586, 46, 50]]); // "Left/Right Smash", before its blow, that "Down + A" has too, and after it
const KICK = row(722, [[31, 675, 19, 47], [58, 669, 37, 53], [101, 669, 39, 53], [147, 669, 28, 53], [182, 670, 28, 52]]); // "(Tilt)"
const BLUR = { base: 722, box: [438, 693, 64, 29], isBlur: true }; // beside it
const AIR_CUT = lit(row(null, [[29, 761, 46, 50], [81, 758, 36, 53], [126, 756, 43, 55], [189, 758, 68, 64], [275, 766, 57, 56], [341, 762, 46, 50]]), 3); // its "(Aerial)"
const UP = lit(row(998, [[29, 942, 39, 58], [86, 948, 38, 52], [143, 952, 46, 46], [204, 933, 47, 65], [262, 944, 72, 54], [345, 943, 72, 55], [429, 933, 36, 65]]), 3, 4, 5); // "Up + A"
const OVERHEAD = lit(row(1095, [[30, 1043, 46, 53], [84, 1038, 38, 56], [130, 1030, 79, 65], [221, 1046, 53, 49], [279, 1042, 55, 54]]), 2); // "(Up Tilt)"
const LEAP = lit(row(null, [[27, 1142, 46, 46], [88, 1123, 47, 65], [161, 1123, 39, 65], [215, 1123, 36, 65]]), 1); // its "(Aerial)"
const CLEAVE = lit(row(1278, [[29, 1225, 36, 53], [83, 1220, 66, 57], [166, 1231, 67, 45], [247, 1233, 58, 45], [319, 1233, 58, 45], [382, 1233, 58, 45], [444, 1233, 58, 45]]), 1, 2); // "Down + A"
const SHIN = row(1351, [[31, 1306, 28, 45], [68, 1307, 31, 45], [110, 1306, 28, 45]]); // "(Down Tilt)"
const DROP = row(null, [[30, 1391, 38, 56], [75, 1392, 43, 55], [131, 1394, 36, 53], [179, 1403, 58, 45], [251, 1404, 58, 44], [324, 1403, 58, 45]]); // its "(Aerial)"
const GUST = row(1624, [[26, 1569, 48, 56], [83, 1568, 38, 56], [131, 1572, 37, 51], [175, 1572, 53, 55], [244, 1570, 46, 53]]); // "B + Left/Right"
const SKY = row(null, [[29, 1667, 58, 43], [99, 1662, 64, 48], [169, 1653, 38, 56]]); // "B + Up"
const HURT = row(1892, [[32, 1840, 29, 51], [81, 1839, 28, 53], [130, 1843, 35, 46], [180, 1869, 49, 18], [250, 1848, 30, 41]]); // "Damage"
const ROLL = row(null, [[31, 1936, 39, 30], [76, 1934, 35, 35], [123, 1933, 30, 39], [160, 1935, 35, 35], [201, 1938, 39, 30], [247, 1935, 35, 35], [290, 1931, 30, 39], [331, 1934, 35, 35]]); // "(Rolling)"
const GUARD = row(1976, [[409, 1919, 38, 56], [745, 1923, 46, 53]]); // "(Guarding)", without the shield
const THROWN_UP = row(null, [[413, 2006, 29, 48]]); // under it
const GRAB = palm(row(2087, [[31, 2038, 32, 48], [70, 2037, 42, 50], [119, 2037, 37, 50]])); // "Grab"
const FOLDED = row(2520, [[361, 2471, 26, 49], [398, 2471, 26, 49]]); // "Lose"
const BARE = row(989, [[1467, 942, 31, 49], [1527, 937, 28, 53], [1577, 937, 28, 53], [1624, 937, 28, 53], [1670, 937, 28, 53], [1713, 933, 53, 57], [1777, 943, 30, 49], [1821, 936, 29, 53], [1877, 936, 28, 53]]); // on the right, from the top: without its blades
const HAND_UP = row(926, [[1784, 881, 25, 45], [1821, 878, 27, 48]]);
const UNDER = lit(row(null, [[1546, 1146, 46, 50], [1598, 1140, 38, 56], [1646, 1143, 68, 64], [1722, 1144, 73, 72], [1801, 1143, 49, 69], [1862, 1146, 46, 50]]), 2, 3); // "Down air"
const CAST = row(1288, [[1372, 1233, 48, 56], [1429, 1232, 38, 56], [1478, 1236, 23, 51], [1516, 1236, 28, 51], [1557, 1234, 28, 53], [1597, 1237, 37, 50], [1802, 1232, 64, 55], [1873, 1230, 38, 56]]); // "Side B"
const FLIES = row(null, [[1733, 1492, 43, 28], [1786, 1492, 64, 28]]); // "fly/dash"
const THRUST = row(2218, [[1153, 2165, 46, 53], [1207, 2161, 38, 56], [1255, 2168, 71, 50]]); // "Smash electric"

// Each pose sheet the engine gets (buildPose in smash-poses.js); `pmd`: the PMD sprite's anim its rows not drawn on the sheet show, its
// blow on the pose's; without it they show the pose from the side. The basic attacks' hits are in patch 98.
const POSES = {
  // basic attacks and quick moves
  WideCut: { side: pick(COMBO, [0, 1, 2, 3, 4]), ticks: [4, 4, 3, 4, 5], hit: 1, pmd: 'Slice' },
  RisingCut: { side: pick(COMBO, [5, 6, 7, 8, 9, 10]), ticks: [3, 3, 4, 4, 5, 4], hit: 3, pmd: 'Swing' },
  SweepingCut: { side: pick(COMBO, [11, 12, 13, 14, 15]), ticks: [4, 4, 4, 6, 4], hit: 2, pmd: 'Slice' },
  WhirlCut: { side: off(5, [...WHIRL, ...WHIRL]), ticks: [2, 2, 2, 2, 2, 2, 2, 2], hit: 2, pmd: 'Twirl' },
  GroundCleave: { side: [...pick(CLEAVE, [0, 1, 2, 3, 4, 5]), RAISES[1]], ticks: [5, 3, 4, 4, 4, 4, 4], hit: 1, pmd: 'Slice' },
  LongKick: { side: KICK, ticks: [4, 3, 6, 4, 3], hit: 2, pmd: 'Attack' },
  AirCleave: { side: off(6, AIR_CUT), ticks: [3, 3, 3, 4, 5, 4], hit: 3, pmd: 'Slice' },
  UpperWhirl: { side: UP, ticks: [3, 3, 3, 4, 3, 3, 5], hit: 3, pmd: 'Twirl' },
  HighSweep: { side: left(OVERHEAD), ticks: [4, 4, 4, 6, 4], hit: 2, pmd: 'Swing' },
  LeapCut: { side: off(7, LEAP), ticks: [4, 4, 5, 5], hit: 1, pmd: 'Hop' },
  ShinKick: { side: SHIN, ticks: [4, 6, 4], hit: 1, pmd: 'Attack' },
  DropCleave: { side: off(6, DROP), ticks: [3, 3, 3, 4, 4, 4], hit: 3, pmd: 'Slice' },
  UnderCut: { side: off(7, UNDER), ticks: [3, 3, 3, 4, 5, 4], hit: 3, pmd: 'Swing' },
  GustCut: { side: GUST, ticks: [4, 4, 4, 6, 4], hit: 2, pmd: 'Slice' },
  LongThrust: { side: THRUST, ticks: [5, 5, 8], hit: 2, pmd: 'Attack' },
  TumbleRoll: { side: ROLL, ticks: [2, 2, 2, 2, 2, 2, 2, 2] },
  LeanRun: { side: off(2, RUN), ticks: [2, 2, 2, 2, 2, 2, 2, 2], pmd: 'Walk' },
  // its own looks of moves
  SkyCut: { side: [SKY[0], ...off(9, pick(SKY, [1, 2]))], ticks: [5, 7, 5], hit: 1, pmd: 'Hop' },
  LineDash: { side: [BLUR, BLUR], ticks: [2, 2] },
  FliesFlat: { side: off(9, FLIES), ticks: [3, 3], pmd: 'Walk' },
  PalmOut: { side: GRAB, ticks: [5, 5, 7], hit: 1, pmd: 'Attack' },
  PalmHold: { side: [BARE[1], ...palm([BARE[0], BARE[0]])], ticks: [5, 8, 8], hit: 1, pmd: 'Charge' },
  HandsLow: { side: pick(BARE, [1, 2, 3, 4]), ticks: [6, 6, 6, 6], pmd: 'Charge' },
  FrontStand: { side: pick(BARE, [7, 6, 8]), ticks: [6, 8, 6], pmd: 'Charge' },
  HandHigh: { side: [HAND_UP[0], HAND_UP[1], ...off(8, THROWN_UP)], ticks: [5, 7, 7], hit: 1, pmd: 'Hop' },
  BladeGuard: { side: GUARD, ticks: [8, 6], pmd: 'Charge' },
  BladeCast: { side: CAST, ticks: [4, 4, 4, 6, 6, 6, 5, 5], hit: 0, pmd: 'Slice' },
  BladePoints: { side: [GUST[2], GUST[3], STAND[0], STAND[1]], ticks: [5, 8, 8, 8], pmd: 'Idle' },
  Descends: { side: [...off(12, [JUMP[1]]), JUMP[0], JUMP[2], CROUCH[0]], ticks: [6, 5, 5, 5], pmd: 'Hop' },
  Winces: { side: pick(HURT, [0, 1, 2]), ticks: [5, 5, 6], pmd: 'Hurt' },
  LiesFlat: { side: pick(HURT, [3, 4]), ticks: [12, 6], pmd: 'Sleep' },
  FoldsArms: { side: FOLDED, ticks: [10, 10], pmd: 'Idle' },
  Win: { side: [COMBO[0], COMBO[12], COMBO[13], COMBO[14], COMBO[15], ...STAND, ...FOLDED], ticks: [8, 6, 5, 8, 10, 16, 16, 40, 60] },
}; // prettier-ignore

const numbers = (colour) => colour.split(',').map(Number);
const img = smashSheet('iron_valiant_sprite_sheet_credits_desc_by_xxalexsmashxx_dlld6fa.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0), AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // prettier-ignore

/** Paints the drawing `by` [x, y] away over `area` of the sheet, whose own pixels go, but for those of the light it leaves (`keepsLight`). */
function mend([x0, y0, w, h], [dx, dy], keepsLight) {
  for (let y = y0; y < y0 + h; y++)
    for (let x = x0; x < x0 + w; x++) {
      const clean = at(x + dx, y + dy);
      if (clean !== BACKGROUND || !keepsLight || at(x, y) !== BLADE) img.data.set(numbers(clean), (y * img.width + x) * 4);
    }
}
// (the star and the splinters where its blade strikes the ground hide its end: its own drawing a few frames on has it whole)
mend([117, 1249, 34, 29], [163, 2]);
mend([190, 1229, 45, 49], [81, 2], true);
// (and its light, that ended at the star, reaches down to the blade)
for (let y = 1249; y < 1266; y++) for (let x = 119 + ((y - 1249) >> 1); x < 136 + (y - 1249) / 3; x++) if (at(x, y) === BACKGROUND) img.data.set(numbers(BLADE), (y * img.width + x) * 4); // prettier-ignore

/** The pixels of a frame as 'r,g,b' of the sheet: those that hang together with its largest drawing, or all of them, where light is left in the air. */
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

/** A frame PMD's size and in its colours, as a picture of its own with 1 px round it (drawSmall). */
function drawing({ box, isBlur, isLit }) {
  const [, , w, h] = box, px = cutOut(box, isBlur || isLit), get = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? px[y * w + x] : null);
  const light = isLit ? smearOf({ box: [0, 0, w, h], smear: Object.keys(GLOW) }, (x, y) => get(x, y) || BACKGROUND, BACKGROUND) : new Set();
  const isLight = (x, y) => light.has(`${x},${y}`);
  const isEdge = (x, y) => !isBlur && COLOURS[get(x, y)] === BLACK && AROUND.some(([dx, dy]) => !get(x + dx, y + dy));
  const colourAt = (x, y) => (!get(x, y) || isEdge(x, y) ? null : isLight(x, y) ? GLOW[get(x, y)] : COLOURS[get(x, y)]);
  return drawSmall({ w, h, scale: SCALE, colourAt, isEdge, lineWeight: LINE_WEIGHT });
}

/** The head's pixels, whose middle is its mouth: under and before the green of its helmet. */
function head(px, w, h, { left: isLeft }) {
  const helmet = Array.from({ length: w * h }, (_, i) => i).filter((i) => px[i * 4 + 3] && px.subarray(i * 4, i * 4 + 3).join() === LIGHT);
  return helmet.length ? helmet.map((i) => [(i % w) + (isLeft ? -1 : 1), Math.floor(i / w) + 4]) : [[w >> 1, h >> 1]];
}

/** The poses of a row of the sheet, PMD's size. */
const BODY = new Set(Object.values(COLOURS));
const posesOf = (frames) =>
  frames.map((frame) => {
    const small = drawing(frame);
    const pose = cutPose({ img: small, toColour: (colour) => colour, isBody: (colour) => BODY.has(colour), head }, [0, 0, small.width, small.height], { base: Math.round((frame.base - frame.box[1]) * SCALE) + 2, left: frame.left }); // prettier-ignore
    return { ...pose, centroid: trunk(pose), body: frame.isBlur ? new Uint8Array(pose.body.length) : pose.body, ...(frame.isPalm && { marks: { lh: { x: pose.hand.x - 3, y: pose.hand.y }, head: pose.hand } }) };
  });

/** `read`, which reads each of its PMD sheets once only: many poses share one. */
const once = (read, kept = new Map()) => (anim) => kept.get(anim) || kept.set(anim, read(anim)).get(anim);
const { species, table, pmdSheet, pmdMarkers } = bakedSprite('1006', SITE);
const look = { poses: posesOf, table, pmdSheet: once(pmdSheet), pmdMarkers: once(pmdMarkers) };
const built = Object.entries(POSES).map(([name, spec]) => {
  const pmd = spec.pmd && { anim: spec.pmd, frames: beside(species.anims[spec.pmd], spec.ticks.length, spec.hit) };
  return buildPose(name, { ...spec, pmd }, look);
});
const colours = new Map(Object.entries(SHINY).map(([colour, to]) => [colour, numbers(to)]));
writeLooks([{ dex: '1006s', built, species }, { dex: '1006s', shiny: true, built, colours, species }], SITE); // prettier-ignore
console.log(built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
