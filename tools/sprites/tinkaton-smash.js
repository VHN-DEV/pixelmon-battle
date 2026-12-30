// Builds the poses Tinkaton has for its basic attacks and its own looks of moves (engine patch 100-tinkaton-moves) from XxAlexsmashxX's
// Smash-style sheet "Tinkaton" (deviantart.com/xxalexsmashxx; kept in docs/smash). It keeps its PMD sheets for everything else; the
// engine adds these poses to them as it loads them (engine patch 25-sheet-art). How to do the same for another Pokémon:
// docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/0959s/<Pose>.png and its markers in public/baked2/0959s.json; the same in public/baked2/shiny
//   the poses' tables: public/assets/sprites/anims.json
//
// How the poses are laid out and baked: smash-poses.js. The sheet draws Tinkaton and its hammer 58 px tall, PMD 47: every pose is cut
// down by one SCALE, so that it neither swells nor shrinks as it goes from one to the other (tests/sprites/smash-poses.test.js), and
// takes PMD's colours. What its hammer and its foot leave in the air stays in the poses, without an outline; the effects are cut out by
// tinkaton-smash-fx.js. A pose stands where Tinkaton itself does, not where it and its hammer have their middle: else it would jump to
// and fro as it swings. The head marker is at its mouth, both hands' in the middle of its hammer, that it strikes with; where it stretches a
// hand out, the right hand's and the head's are at that, as it gathers and fires there; and as it swings back for a heavy blow (`gathers`) the head's
// is at the hammer, that the engine lets its strength gather over.
//
// Run from the repository root: node tools/sprites/tinkaton-smash.js   (it writes all of the above again each time)
const { bakedSprite, beside, buildPose, cutPose, drawSmall, smashSheet, smearOf, writeLooks } = require('./smash-poses');

const SCALE = 0.8, SITE = 'public/assets/sprites/anims.json'; // prettier-ignore
/** How much a pixel of a line within the body counts as the frame is made smaller. */
const LINE_WEIGHT = 0.5;
/** How far before the middle of Tinkaton itself, which is that of its hair, PMD has the middle of the sprite. */
const AHEAD = 5;

// The sheet's colours to PMD Tinkaton's, and to those of what a blow leaves in the air
const BLACK = '0,0,0', HAIR = '253,249,250', TRESS = '240,211,211', ZIGZAG = '242,157,199', FACE = '231,87,135', CHEEK = '203,87,144', LEGS = '159,23,71', EYE = '101,99,163'; // prettier-ignore
const STEEL = '117,96,144', DARK = '46,28,96', VIOLET = '76,47,114', SHINE = '171,154,209', GOLD = '192,175,98';
const COLOURS = {
  '0,0,0': BLACK, '113,99,145': STEEL, '58,23,94': DARK, '87,58,156': VIOLET, '184,176,214': SHINE, '222,224,250': SHINE, '141,135,222': STEEL, '245,240,171': GOLD,
  '250,212,226': HAIR, '224,146,190': TRESS, '240,127,176': ZIGZAG, '235,99,173': FACE, '212,70,155': CHEEK, '186,45,153': LEGS, '255,255,255': HAIR, '113,105,209': EYE,
}; // prettier-ignore
const HAMMER_AIR = { '87,58,156': '150,124,222', '58,23,94': '104,80,180', '113,99,145': '176,160,226', '184,176,214': '222,214,250', '222,224,250': '244,242,255', '245,240,171': '255,250,214', '141,135,222': '176,160,226' }; // prettier-ignore
const SWATH = { '87,58,156': HAMMER_AIR['87,58,156'] }, FOOT = { '186,45,153': '236,92,176' };
/** What PMD's colours are in its shiny sheets (which are the same drawings). */
const SHINY = { [VIOLET]: '113,34,57', [DARK]: '78,18,33', [STEEL]: '156,88,66', [SHINE]: '211,138,115', [GOLD]: '198,192,164', '150,124,222': '232,150,120', '104,80,180': '190,96,84', '176,160,226': '240,178,150', '222,214,250': '250,216,200', '244,242,255': '255,244,236' }; // prettier-ignore

// The poses, [x, y, w, h] on the sheet, under the sheet's own headings. `base`: the y of the ground under a row, or null: each frame's
// own lowest pixel; its hammer, before it, may reach below. `air`: what a blow leaves in the air is there too.
const row = (base, boxes) => boxes.map((box) => ({ base: base ?? box[1] + box[3], box }));
const pick = (frames, order) => order.map((i) => frames[i]);
const off = (up, frames) => frames.map((frame) => ({ ...frame, base: frame.base + up }));
/**
 * Those of the frames whose numbers are in `blows` with what the blow leaves in the air. A swath is of one colour, `SWATH` or `FOOT`; a
 * crescent has all the hammer's own colours and runs into it: `blows` tells where the sheet has the same drawing without it, as the
 * [x, y] there of the frame's top left corner, and the x that drawing begins at, if another is in the way.
 */
const swung = (frames, blows) => frames.map((frame, i) => (blows[i] ? { ...frame, ...(Array.isArray(blows[i]) ? { air: HAMMER_AIR, plain: blows[i] } : { air: blows[i] }) } : frame)); // prettier-ignore
/** The hammer swung over its head, without its crescent. */
const RAISED = [155, 1129, 186];
const STAND = row(92, [[23, 34, 60, 58], [88, 35, 60, 57]]); // "Stand"
const CROUCH = row(93, [[199, 38, 63, 55]]); // "Crouch"
const RUN = row(266, [[20, 208, 60, 58], [87, 207, 60, 58], [154, 207, 60, 58], [224, 208, 60, 58], [292, 207, 60, 58], [358, 207, 60, 58]]); // "Run"
const JUMP = row(null, [[21, 294, 60, 59], [91, 297, 69, 56], [165, 296, 63, 58], [232, 297, 65, 55], [300, 295, 67, 57], [370, 296, 67, 57], [440, 298, 67, 58], [516, 303, 69, 56]]); // "Jump"
const COMBO = swung(row(437, [[19, 388, 54, 49], [82, 401, 101, 57], [190, 401, 70, 57], [270, 378, 72, 58], [357, 397, 40, 39], [405, 400, 87, 42], [497, 394, 92, 48], [595, 394, 56, 43]]), { 1: SWATH, 6: SWATH }); // "Attacks"
const AIR_COMBO = swung(row(545, [[18, 496, 54, 49], [81, 508, 101, 78], [192, 508, 75, 78], [278, 509, 69, 38]]), { 1: SWATH }); // its "(Aerial)"
const SMASH = swung(row(696, [[21, 640, 69, 56], [94, 638, 72, 58], [172, 659, 62, 52], [239, 644, 62, 52], [306, 610, 92, 70], [404, 616, 79, 92], [488, 643, 72, 67], [563, 645, 69, 38], [640, 659, 69, 37]]), { 4: RAISED, 5: [488, 618] }); // "Left/Right Smash"
const TILT = swung(row(805, [[21, 768, 62, 52], [88, 735, 92, 70], [184, 752, 78, 65], [270, 767, 78, 50], [355, 767, 69, 37]]), { 1: RAISED, 2: [270, 752] }); // "(Tilt)"
const SPIN = swung(row(817, [[512, 759, 72, 58], [596, 779, 40, 39], [644, 780, 86, 41], [734, 782, 45, 36], [782, 780, 88, 41], [874, 782, 45, 36], [924, 776, 92, 48], [1022, 776, 56, 43]]), { 6: SWATH }); // beside it
const AIR_OVER = swung(row(891, [[20, 853, 62, 52], [86, 857, 72, 67], [170, 857, 72, 67], [245, 854, 69, 38]]), { 1: [170, 857] }); // its "(Aerial)"
const AIR_SWEEP = swung(row(981, [[18, 932, 54, 49], [81, 943, 101, 59], [189, 943, 75, 59], [270, 946, 69, 38]]), { 1: SWATH }); // under it
const UP = swung(row(1094, [[24, 1057, 69, 37], [100, 1036, 72, 58], [184, 1056, 40, 39], [233, 1031, 100, 66], [342, 1031, 60, 64], [411, 1052, 56, 43]]), { 3: SWATH }); // "Up + A"
const UP_TILT = swung(row(1199, [[23, 1162, 62, 52], [90, 1129, 92, 70], [186, 1134, 61, 65], [252, 1162, 69, 37]]), { 1: RAISED }); // "(Up Tilt)"
const UP_AIR = swung(row(1314, [[22, 1277, 62, 52], [89, 1243, 92, 70], [187, 1276, 72, 67], [271, 1276, 72, 66], [346, 1278, 69, 38]]), { 1: RAISED, 2: [271, 1276] }); // its "(Aerial)"
const LOW_KICK = row(1525, [[21, 1469, 60, 56], [86, 1472, 60, 52], [152, 1472, 60, 52], [217, 1471, 61, 53]]); // "(Down Tilt)"
const DROP = swung(row(1611, [[19, 1573, 69, 38], [98, 1552, 75, 59], [180, 1569, 55, 94], [241, 1572, 41, 92], [584, 1574, 72, 66], [659, 1576, 69, 38]]), { 2: SWATH }); // its "(Aerial)", without the star at its hammer
const HEAVY = swung(row(1776, [[23, 1720, 69, 56], [99, 1739, 69, 37], [175, 1718, 72, 58], [253, 1739, 62, 51], [320, 1724, 62, 52], [387, 1690, 92, 70], [485, 1723, 73, 67], [569, 1723, 72, 67], [644, 1725, 69, 38], [721, 1739, 69, 37]]), { 5: RAISED, 6: [569, 1723] }); // "B moves"
const HURT = row(2178, [[20, 2120, 65, 57], [92, 2119, 62, 59], [159, 2127, 57, 55], [221, 2148, 59, 39], [284, 2132, 54, 46], [344, 2116, 62, 59]]); // "Damage"
const ROLL = row(2268, [[57, 2219, 54, 45], [116, 2212, 45, 54], [163, 2239, 54, 45], [222, 2239, 45, 54]]); // "(Rolling)"
const GUARD = row(null, [[308, 2237, 69, 37], [403, 2228, 65, 57]]); // "(Guarding)"
const GRAB = row(2397, [[23, 2340, 69, 56], [96, 2339, 67, 58], [169, 2339, 66, 58], [239, 2340, 60, 58], [306, 2340, 69, 56]]).map((frame) => ({ ...frame, hand: [0.6, 0.85] })); // "Grab": how far down its hand is
const CALLS = row(null, [[277, 2439, 65, 55], [345, 2437, 67, 57], [415, 2438, 67, 57], [485, 2440, 67, 58], [561, 2445, 69, 56]]); // "Intro"
const TAUNT = row(2585, [[30, 2527, 60, 58], [95, 2526, 60, 59], [207, 2524, 60, 60], [274, 2517, 56, 67], [336, 2524, 60, 60], [401, 2524, 60, 60], [468, 2524, 60, 60], [538, 2524, 60, 60], [608, 2524, 60, 60]]); // "Taunt"
const WIN = row(2674, [[23, 2614, 60, 60], [91, 2616, 60, 58], [157, 2614, 60, 60]]); // "Win"
const LOSE = row(2671, [[272, 2636, 62, 47], [338, 2636, 62, 47]]); // "Lose"
const KICK = swung(row(1720, [[1771, 1663, 69, 57], [1845, 1660, 65, 66], [1915, 1660, 65, 64], [1984, 1658, 65, 61]]), { 1: FOOT, 2: FOOT }); // on the right, from the top
const BACK_SLAM = swung(row(2017, [[1535, 1981, 73, 62], [1612, 1953, 63, 63], [1679, 1952, 63, 65], [1746, 1952, 64, 65], [1814, 1938, 81, 92], [1900, 1980, 78, 50], [1985, 1980, 69, 37]]), { 1: [1679, 1952], 4: [1900, 1938] });
const TWO_SWINGS = swung(row(2176, [[1561, 2127, 54, 49], [1624, 2139, 101, 78], [1734, 2106, 92, 70], [1832, 2139, 72, 67], [1916, 2139, 72, 66], [1991, 2141, 69, 38]]), { 1: SWATH, 2: RAISED, 3: [1916, 2139] });

// Each pose sheet the engine gets (buildPose in smash-poses.js); `pmd`: the PMD sprite's anim its rows not drawn on the sheet show, its
// blow on the pose's; without it they show the pose from the side. The basic attacks' hits are in patch 100.
const POSES = {
  // basic attacks and quick moves
  LowSwing: { side: pick(COMBO, [0, 1, 2, 2]), ticks: [4, 4, 5, 5], hit: 1, pmd: 'Swing' },
  RoundSwing: { side: pick(COMBO, [3, 4, 5, 6, 7]), ticks: [4, 2, 2, 6, 6], hit: 3, pmd: 'Twirl' },
  AirSwing: { side: off(8, AIR_COMBO), ticks: [4, 4, 5, 5], hit: 1, pmd: 'Swing' },
  GroundSmash: { side: pick(SMASH, [1, 2, 3, 4, 5, 6, 7, 8]), ticks: [3, 4, 3, 3, 4, 6, 4, 4], hit: 4, pmd: 'Attack' },
  Overhead: { side: TILT, ticks: [4, 3, 4, 6, 4], hit: 2, pmd: 'Attack' },
  SpinRound: { side: SPIN, ticks: [3, 2, 2, 2, 2, 2, 5, 5], hit: 2, pmd: 'Twirl' },
  AirHammer: { side: off(8, AIR_OVER), ticks: [4, 4, 5, 5], hit: 1, pmd: 'Attack' },
  AirSweep: { side: off(8, AIR_SWEEP), ticks: [4, 4, 5, 5], hit: 1, pmd: 'Swing' },
  UpSwing: { side: UP, ticks: [4, 3, 2, 5, 5, 5], hit: 3, pmd: 'Swing' },
  OverShoulder: { side: UP_TILT, ticks: [4, 4, 5, 5], hit: 1, pmd: 'Attack' },
  LeapOver: { side: off(10, UP_AIR), ticks: [3, 4, 4, 5, 4], hit: 2, pmd: 'Attack' },
  LowKick: { side: LOW_KICK, ticks: [4, 4, 5, 4], hit: 1, pmd: 'Hop' },
  SideKick: { side: KICK, ticks: [4, 3, 5, 5], hit: 1, pmd: 'Hop' },
  DropHammer: { side: [DROP[0], ...off(24, [DROP[1]]), ...off(44, [DROP[2], DROP[3], DROP[3]]), ...off(16, [DROP[4]]), DROP[5]], ticks: [3, 4, 3, 5, 4, 4, 4], hit: 2, pmd: 'Attack' },
  BackSlam: { side: BACK_SLAM, ticks: [3, 4, 3, 3, 4, 6, 4], hit: 4, pmd: 'Attack' },
  TwoSwings: { side: off(8, TWO_SWINGS), ticks: [3, 4, 4, 4, 5, 4], hit: 1, pmd: 'Swing' },
  TumbleRoll: { side: [...ROLL, ...ROLL], ticks: [2, 2, 2, 2, 2, 2, 2, 2] },
  LeanRun: { side: RUN, ticks: [2, 2, 2, 2, 2, 2], pmd: 'Walk' },
  // its moves
  HeavySwing: { side: HEAVY.map((frame, i) => ({ ...frame, gathers: i > 0 && i < 5 })), ticks: [5, 6, 6, 8, 6, 4, 4, 8, 6, 6], hit: 6, pmd: 'Attack' },
  HammerUp: { side: GUARD, ticks: [8, 6], pmd: 'Charge' },
  HandOut: { side: GRAB, ticks: [5, 5, 8, 5, 5], hit: 2, pmd: 'Attack' },
  Calls: { side: off(3, CALLS), ticks: [5, 5, 7, 6, 5], hit: 2, pmd: 'Hop' },
  HandsOnHips: { side: pick(TAUNT, [0, 1]), ticks: [9, 9], pmd: 'Idle' },
  Winks: { side: pick(TAUNT, [2, 3, 4, 5, 6, 7, 8]), ticks: [5, 5, 6, 5, 5, 5, 5], hit: 2, pmd: 'Hop' },
  Leaps: { side: [JUMP[0], CROUCH[0], ...off(10, pick(JUMP, [1, 2, 3, 4, 5, 6])), JUMP[7]], ticks: [3, 4, 4, 4, 4, 4, 4, 4, 4], hit: 4, pmd: 'Hop' },
  Winces: { side: pick(HURT, [0, 1]), ticks: [5, 5], pmd: 'Hurt' },
  LiesFlat: { side: pick(HURT, [2, 3, 4, 5]), ticks: [5, 12, 6, 5], pmd: 'Sleep' },
  Weeps: { side: LOSE, ticks: [10, 10], pmd: 'Sleep' },
  Win: { side: [...pick(TAUNT, [2, 3, 4, 5]), ...WIN, STAND[0], STAND[1]], ticks: [8, 6, 10, 16, 12, 12, 16, 40, 60] },
}; // prettier-ignore

const numbers = (colour) => colour.split(',').map(Number);
const img = smashSheet('tinkaton_sprite_sheet_credits_desc_by_xxalexsmashxx_dlld50n.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0), AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // prettier-ignore

/** The pixels of a frame as 'r,g,b' of the sheet, but for the pieces that do not hang together with its largest drawing. */
function cutOut([x0, y0, w, h]) {
  const px = Array.from({ length: w * h }, (_, i) => at(x0 + (i % w), y0 + Math.floor(i / w))).map((colour) => (COLOURS[colour] ? colour : null)); // prettier-ignore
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
function drawing({ box, air, plain }) {
  const [, , w, h] = box, px = cutOut(box), get = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? px[y * w + x] : null);
  const left = air ? smearOf({ box: [0, 0, w, h], smear: Object.keys(air) }, (x, y) => get(x, y) || BACKGROUND, BACKGROUND) : new Set();
  const isAir = (x, y) => left.has(`${x},${y}`) && (!plain || plain[0] + x < plain[2] || at(plain[0] + x, plain[1] + y) === BACKGROUND);
  const isEdge = (x, y) => COLOURS[get(x, y)] === BLACK && AROUND.some(([dx, dy]) => !get(x + dx, y + dy) || isAir(x + dx, y + dy));
  const colourAt = (x, y) => (!get(x, y) || isEdge(x, y) ? null : isAir(x, y) ? air[get(x, y)] : COLOURS[get(x, y)]);
  return drawSmall({ w, h, scale: SCALE, colourAt, isEdge, lineWeight: LINE_WEIGHT });
}

const ITSELF = new Set([HAIR, TRESS, ZIGZAG, FACE, CHEEK, LEGS]), PINK = new Set([FACE, CHEEK, LEGS]), HAMMER = new Set([STEEL, DARK, VIOLET, SHINE, GOLD]);
/** Where its pixels of the colours `which` are: [x, y]. */
const those = (px, w, h, which) => Array.from({ length: w * h }, (_, i) => [i % w, Math.floor(i / w), px[i * 4 + 3] && px.subarray(i * 4, i * 4 + 3).join()]).filter(([, , colour]) => which.has(colour)); // prettier-ignore
/** The pixels whose middle is its mouth: its face is the uppermost pink there is; where it turns its back, its hair. */
function head(px, w, h) {
  const pink = those(px, w, h, PINK), top = Math.min(...pink.map(([, y]) => y));
  return (pink.length > 20 ? pink.filter(([, y]) => y < top + 9) : those(px, w, h, ITSELF)).map(([x, y]) => [x + 2, y + 1]);
}

/** The poses of a row of the sheet, PMD's size. */
const BODY = new Set(Object.values(COLOURS));
const posesOf = (frames) =>
  frames.map((frame) => {
    const small = drawing(frame);
    const pose = cutPose({ img: small, toColour: (colour) => colour, isBody: (colour) => BODY.has(colour), head }, [0, 0, small.width, small.height], { base: Math.round((frame.base - frame.box[1]) * SCALE) + 2, hand: frame.hand }); // prettier-ignore
    const middle = (which) => {
      const points = those(pose.px, pose.w, pose.h, which), mean = (i) => points.reduce((sum, p) => sum + p[i], 0) / points.length;
      return { x: mean(0), y: mean(1) };
    };
    const own = middle(ITSELF), hammer = middle(HAMMER);
    return { ...pose, centroid: { x: own.x + AHEAD, y: own.y + 2 }, marks: { lh: hammer, ...(frame.hand ? { head: pose.hand } : { rh: hammer }), ...(frame.gathers && { head: { x: hammer.x + 3, y: hammer.y + 6 } }) } };
  });

/** `read`, which reads each of its PMD sheets once only: many poses share one. */
const once = (read, kept = new Map()) => (anim) => kept.get(anim) || kept.set(anim, read(anim)).get(anim);
const { species, table, pmdSheet, pmdMarkers } = bakedSprite('0959', SITE);
const look = { poses: posesOf, table, pmdSheet: once(pmdSheet), pmdMarkers: once(pmdMarkers) };
const built = Object.entries(POSES).map(([name, spec]) => {
  const pmd = spec.pmd && { anim: spec.pmd, frames: beside(species.anims[spec.pmd], spec.ticks.length, spec.hit) };
  return buildPose(name, { ...spec, pmd }, look);
});
const colours = new Map(Object.entries(SHINY).map(([colour, to]) => [colour, numbers(to)]));
writeLooks([{ dex: '0959s', built, species }, { dex: '0959s', shiny: true, built, colours, species }], SITE); // prettier-ignore
console.log(built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
