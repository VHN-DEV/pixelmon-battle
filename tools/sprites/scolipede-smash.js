// Builds the poses Scolipede has for its basic attacks and its own looks of moves (engine patch 102-scolipede-moves) from XxAlexsmashxX's
// Smash-style sheet "Scolipede" (deviantart.com/xxalexsmashxx; kept in docs/smash). It keeps its PMD sheets for everything else; the
// engine adds these poses to them as it loads them (engine patch 25-sheet-art). How to do the same for another Pokémon:
// docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/0545s/<Pose>.png and its markers in public/baked2/0545s.json; the same in public/baked2/shiny
//   the poses' tables: public/adventure/anims.json
//
// How the poses are laid out and baked: smash-poses.js. The sheet's segments are a tenth thicker than PMD's: every pose is cut down by one
// SCALE, so that it neither swells nor shrinks as it goes from one to the other (tests/sprites/smash-poses.test.js), and takes PMD's
// colours. What its horns and its tail leave in the air stays in the poses, without an outline; the bursts, the poison and the earth are
// left out: the engine draws them (scolipede-smash-fx.js). The head marker is at its mouth, both hands' at the tips of its horns, that it
// strikes with; in a pose that strikes with its tail (`tail`), they are at the end of that.
//
// Run from the repository root: node tools/sprites/scolipede-smash.js   (it writes all of the above again each time)
const { beside, buildPose, cutPose, drawSmall, pmdSprite, smashSheet, smearOf, writeLooks } = require('./smash-poses');

const SCALE = 0.9, DEX = '0545'; // prettier-ignore
/** How much a pixel of a line within the body counts as the frame is made smaller. */
const LINE_WEIGHT = 0.5;

// The sheet's colours to PMD Scolipede's
const BLACK = '0,0,0', LIGHT = '224,92,94', RED = '209,61,91', DARK = '161,26,53', PINK = '193,120,186', PURPLE = '160,80,172', GREY = '79,79,79', SHADE = '56,54,54', EYE = '245,231,105'; // prettier-ignore
const COLOURS = {
  '215,0,75': LIGHT, '183,4,67': LIGHT, '116,5,44': RED, '58,1,21': DARK, '158,87,147': PINK, '88,54,90': PURPLE, '82,85,89': GREY, '59,60,62': SHADE, '34,35,36': SHADE,
  '247,190,21': EYE, '0,0,0': BLACK, '26,26,26': BLACK, '24,18,11': BLACK,
}; // prettier-ignore
/** What of it glows, in the sheet's own colours: its horns (Megahorn) and its tail (Iron Tail, Poison Tail). */
const STEEL = { '212,229,247': '236,244,252', '142,168,203': '160,186,220', '39,69,109': '70,102,150' };
const VENOM = { '237,217,252': '244,226,255', '194,133,252': '204,142,255', '145,36,253': '150,48,250' };
/** The tail of a flip, whose drawings have it poisoned, as steel. */
const VENOM_AS_STEEL = { '237,217,252': '236,244,252', '194,133,252': '160,186,220', '145,36,253': '70,102,150' };
/** What a blow leaves in the air: of its horns, of its tail, and of its glowing tail. */
const HORN_AIR = { '215,0,75': '246,128,136', '183,4,67': '238,108,122', '116,5,44': '224,84,108', '58,1,21': '190,60,90', '158,87,147': '214,148,206', '88,54,90': '190,116,196' }; // prettier-ignore
const TAIL_AIR = { '158,87,147': '206,140,200' }, VENOM_AIR = { '179,105,252': '188,120,255' }, STEEL_AIR = { '212,229,247': '226,238,250' }, VENOM_AIR_AS_STEEL = { '179,105,252': '214,230,248' }; // prettier-ignore
/** The horns are swept round, forward or backward: `within`, from x to x and down to y of the frame, all of their colours are in the air. */
const HORNS = { air: HORN_AIR, within: [36, 55, 16] }, HORNS_BACK = { air: HORN_AIR, within: [0, 18, 16] };
/** What PMD's colours are in its shiny sheets (which are the same drawings). */
const SHINY = { [LIGHT]: '231,79,71', [RED]: '207,23,23', [DARK]: '159,0,0', [PINK]: '103,191,231', [PURPLE]: '71,143,167', [GREY]: '71,103,111', [SHADE]: '39,71,79', [EYE]: '143,255,103', '246,128,136': '255,128,110', '238,108,122': '246,100,92', '224,84,108': '230,70,66', '190,60,90': '196,40,40', '214,148,206': '150,214,244', '190,116,196': '110,180,206', '206,140,200': '140,208,240' }; // prettier-ignore

// The poses, [x, y, w, h] on the sheet, under the sheet's own headings. `base`: the y of the ground under a row, or null: each frame's
// own lowest pixel; `how`: `air`: what a blow leaves in the air is there too, in these colours; `lit`: what glows; `tail`: it strikes with
// its tail; `back`: its head is turned back.
const row = (base, boxes, how) => boxes.map((box) => ({ base: base ?? box[1] + box[3], box, ...how }));
const pick = (frames, order) => order.map((i) => frames[i]);
const off = (up, frames) => frames.map((frame) => ({ ...frame, base: frame.base + up }));
/** The frames, those whose numbers are in `hows` with what is said there. */
const but = (frames, hows) => frames.map((frame, i) => ({ ...frame, ...hows[i] }));
const CROUCH = row(94, [[318, 60, 50, 34], [376, 74, 53, 20]]); // "Crouch"
const RUN = row(263, [[26, 228, 50, 35], [80, 228, 51, 35], [136, 230, 50, 33]]); // "Run"
const JUMP = row(null, [[25, 316, 48, 34], [77, 304, 39, 45], [123, 307, 41, 42], [171, 322, 52, 28]]); // "Jump"
const COMBO = but(row(438, [[24, 396, 40, 42], [70, 394, 39, 44], [117, 397, 54, 41], [177, 410, 52, 28], [235, 404, 48, 34], [288, 410, 50, 28], [343, 408, 65, 30], [412, 408, 59, 30], [483, 395, 41, 43], [531, 397, 32, 41], [569, 403, 45, 35], [621, 403, 41, 35], [670, 397, 32, 41]]), { 2: HORNS, 9: { back: true }, 10: { air: TAIL_AIR, tail: true }, 11: { tail: true }, 12: { back: true } }); // "Attacks"
const SPIT = row(614, [[25, 572, 40, 42], [536, 580, 50, 34], [667, 586, 52, 28]]); // "Left/Right Smash", but for those with the poison before its mouth
const DASH = row(698, [[313, 663, 50, 35], [367, 663, 51, 35], [423, 665, 50, 33]]); // beside "(Tilt)"
const UP_TILT = row(1023, [[25, 988, 45, 36], [74, 995, 52, 28], [131, 967, 45, 56], [181, 971, 40, 52], [228, 981, 40, 42], [276, 989, 50, 34]]); // "(Up Tilt)"
const SHAKE = but(row(1185, [[23, 1149, 45, 36], [72, 1157, 52, 28], [129, 1142, 40, 43], [179, 1139, 39, 46], [226, 1144, 54, 41], [286, 1157, 52, 28], [344, 1150, 41, 35], [389, 1150, 40, 35], [437, 1139, 39, 46], [481, 1144, 54, 41], [541, 1157, 52, 28], [599, 1151, 48, 34], [654, 1150, 41, 35], [704, 1144, 32, 41]]), { 4: HORNS, 8: { back: true }, 9: { back: true, ...HORNS_BACK }, 10: { back: true }, 11: { back: true }, 12: { back: true }, 13: { back: true } }); // "Down + A"
const LOW = but(row(1254, [[24, 1234, 53, 20], [96, 1223, 55, 31], [168, 1237, 63, 17], [240, 1236, 61, 18]]), { 1: HORNS }); // "(Down Tilt)"
const SLAM = but(row(1329, [[25, 1286, 40, 43], [77, 1282, 39, 46], [127, 1281, 26, 61], [163, 1289, 42, 53], [214, 1288, 42, 37], [263, 1287, 45, 37]]), { 3: { air: TAIL_AIR, tail: true }, 4: { tail: true } }); // its "(Aerial)"
const JAB = but(row(1418, [[26, 1376, 40, 42], [73, 1377, 54, 41], [133, 1390, 52, 28]]), { 1: HORNS }); // "B": Poison Jab
const ROLL = row(null, [[76, 1440, 37, 42], [124, 1440, 38, 38], [172, 1440, 38, 38], [220, 1440, 38, 38], [268, 1440, 38, 38]]); // "B + Left/Right": Rollout
const DIG = row(1617, [[27, 1589, 52, 28], [84, 1597, 53, 20], [146, 1597, 36, 20], [234, 1572, 39, 45], [279, 1583, 48, 34]]); // "B + Down": Dig
const HURT = but(row(1708, [[25, 1659, 40, 44], [74, 1675, 52, 28], [133, 1688, 53, 20], [194, 1669, 42, 37], [243, 1659, 39, 45], [289, 1676, 52, 28]]), { 0: { base: 1703 }, 1: { base: 1703 }, 4: { base: 1704 }, 5: { base: 1704 } }); // "Damage"
const GUARD = row(1787, [[680, 1751, 45, 36]]); // "(Guarding)", without its shield
const TAUNT = row(2080, [[24, 2038, 40, 42], [70, 2036, 39, 44], [528, 2037, 40, 42]]); // "Taunt", without the swords
const WIN = row(2223, [[24, 2182, 40, 41]], { back: true }); // "Win"
const LOSE = row(2224, [[116, 2204, 53, 20]]); // "Lose"
const STEEL_TAIL = but(row(1097, [[1598, 1054, 41, 43], [1646, 1056, 32, 41], [1684, 1062, 45, 35], [1735, 1062, 46, 35], [1787, 1062, 41, 35], [1845, 1062, 41, 35], [1894, 1056, 32, 41]], { lit: STEEL, tail: true }), { 1: { back: true }, 2: { air: STEEL_AIR }, 6: { back: true, tail: false } }); // on the right: Iron Tail
const VENOM_TAIL = but(row(878, [[1582, 835, 41, 43], [1630, 837, 32, 41], [1668, 843, 45, 35], [1719, 843, 46, 35], [1771, 843, 41, 35], [1829, 843, 41, 35], [1878, 837, 32, 41]], { lit: VENOM, tail: true }), { 1: { back: true }, 2: { air: VENOM_AIR }, 6: { back: true, tail: false } }); // Poison Tail
const HORNS_LIT = row(1041, [[1494, 1000, 42, 41], [1543, 1007, 50, 34], [1601, 1021, 53, 20], [1660, 1021, 53, 20], [1721, 1012, 52, 29], [1779, 1007, 50, 34], [1835, 1013, 52, 28]], { lit: STEEL }); // Megahorn
const REACH = but(row(1172, [[1632, 1130, 40, 42], [1680, 1131, 54, 41], [1738, 1135, 60, 37], [1803, 1135, 59, 37]]), { 1: HORNS }); // X-Scissor
const LUNGE = row(1236, [[1427, 1199, 50, 37], [1483, 1208, 52, 28], [1543, 1208, 61, 26], [1879, 1202, 50, 34], [1935, 1200, 45, 36]]); // beneath it, but for those behind its burst
const FLIP = but(row(null, [[1613, 1281, 45, 37], [1670, 1278, 37, 42], [1715, 1279, 51, 48], [1772, 1265, 48, 51], [1831, 1267, 51, 48], [1888, 1272, 42, 64], [1939, 1274, 40, 43]]), { 2: { air: TAIL_AIR, tail: true }, 3: { air: TAIL_AIR, tail: true }, 4: { air: TAIL_AIR, tail: true }, 5: { air: TAIL_AIR } });
const LIT_FLIP = but(row(null, [[485, 1511, 45, 37], [542, 1508, 37, 42], [587, 1509, 51, 48], [644, 1495, 48, 51], [703, 1497, 51, 48], [760, 1502, 42, 64], [811, 1504, 40, 43]], { lit: VENOM, tail: true }), { 2: { air: VENOM_AIR }, 3: { air: VENOM_AIR }, 4: { air: VENOM_AIR }, 5: { air: VENOM_AIR } }); // "B + Up": Poison Tail
const STOMP = but(row(1563, [[1227, 1535, 52, 28], [1284, 1520, 40, 43], [1334, 1517, 39, 46], [1381, 1522, 54, 41], [1441, 1535, 52, 28], [1499, 1529, 48, 34]]), { 3: HORNS }); // on the right, beside the earth it throws up
const inSteel = (frames) => frames.map((frame) => ({ ...frame, lit: VENOM_AS_STEEL, ...(frame.air && { air: VENOM_AIR_AS_STEEL }) }));
/** A flip leaves the ground and comes down again. */
const aloft = (frames) => frames.map((frame, i) => ({ ...frame, base: frame.base + [0, 8, 18, 24, 18, 8, 0][i] }));

// Each pose sheet the engine gets (buildPose in smash-poses.js); `pmd`: the PMD sprite's anim its rows not drawn on the sheet show, its
// blow on the pose's, or those `frames` of it; without it they show the pose from the side. The basic attacks' hits are in patch 102.
const POSES = {
  // basic attacks and quick moves
  HornSwipe: { side: pick(COMBO, [0, 1, 2, 3]), ticks: [4, 3, 4, 6], hit: 2, pmd: 'Attack' },
  HeadThrust: { side: pick(COMBO, [4, 5, 6, 7]), ticks: [4, 3, 6, 5], hit: 2, pmd: 'Attack' },
  TailSwipe: { side: pick(COMBO, [8, 9, 10, 11, 12]), ticks: [3, 3, 3, 6, 4], hit: 2, pmd: 'Swing' },
  HornsUp: { side: UP_TILT, ticks: [3, 4, 5, 4, 4, 3], hit: 2, pmd: 'Attack' },
  BothWays: { side: SHAKE, ticks: [2, 3, 2, 2, 5, 3, 2, 2, 2, 5, 3, 3, 2, 2], hit: 4, pmd: 'Swing' },
  LowThrust: { side: LOW, ticks: [4, 3, 6, 5], hit: 2, pmd: 'Attack' },
  TailSlam: { side: off(16, SLAM), ticks: [3, 3, 3, 4, 5, 4], hit: 3, pmd: 'Swing' },
  TailFlip: { side: aloft(FLIP), ticks: [3, 3, 3, 3, 3, 5, 4], hit: 4, pmd: 'Strike' },
  BodyLunge: { side: LUNGE, ticks: [3, 4, 7, 4, 4], hit: 2, pmd: 'Attack' },
  HornStomp: { side: STOMP, ticks: [4, 3, 4, 5, 6, 4], hit: 3, pmd: 'Attack' },
  RollRing: { side: ROLL.slice(1), ticks: [2, 2, 2, 2], pmd: { anim: 'Strike', frames: [5, 6, 7, 8] } },
  LeanRun: { side: RUN, ticks: [3, 3, 3], pmd: 'Walk' },
  // its moves
  Curling: { side: [TAUNT[0], ...ROLL.slice(0, 2)], ticks: [5, 5, 4], pmd: { anim: 'Strike', frames: [0, 4, 5] } },
  Spits: { side: SPIT, ticks: [5, 6, 6], hit: 1, pmd: 'Shoot' },
  Rears: { side: pick(TAUNT, [0, 1]), ticks: [8, 8], pmd: 'Shoot' },
  Bends: { side: [GUARD[0], CROUCH[0], CROUCH[1]], ticks: [6, 6, 6], pmd: 'Charge' },
  HornJab: { side: JAB, ticks: [4, 5, 6], hit: 1, pmd: 'Attack' },
  HornReach: { side: REACH, ticks: [4, 3, 6, 5], hit: 2, pmd: 'Attack' },
  LitHorns: { side: HORNS_LIT, ticks: [4, 4, 5, 5, 6, 5, 4], hit: 4, pmd: 'Attack' },
  Rams: { side: DASH, ticks: [3, 3, 3], pmd: 'Walk' },
  SteelTail: { side: STEEL_TAIL, ticks: [5, 3, 3, 4, 4, 4, 4], hit: 2, pmd: 'Swing' },
  VenomTail: { side: VENOM_TAIL, ticks: [5, 3, 3, 4, 4, 4, 4], hit: 2, pmd: 'Swing' },
  SteelFlip: { side: aloft(inSteel(LIT_FLIP)), ticks: [3, 3, 3, 3, 3, 5, 4], hit: 4, pmd: 'Strike' },
  VenomFlip: { side: aloft(LIT_FLIP), ticks: [3, 3, 3, 3, 3, 5, 4], hit: 4, pmd: 'Strike' },
  Burrows: { side: pick(DIG, [0, 1, 2]), ticks: [4, 4, 6], pmd: 'Charge' },
  Surfaces: { side: pick(DIG, [3, 4]), ticks: [6, 6], pmd: 'Attack' },
  Leaps: { side: [JUMP[0], ...off(8, pick(JUMP, [1, 2])), JUMP[3]], ticks: [4, 5, 5, 4], hit: 1, pmd: 'Hop' },
  Winces: { side: pick(HURT, [0, 1]), ticks: [5, 5], pmd: { anim: 'Hurt', frames: [0, 1] } },
  OnItsBack: { side: pick(HURT, [2, 3, 4, 5]), ticks: [10, 5, 5, 5], pmd: { anim: 'Strike', frames: [4, 5, 0, 9] } },
  Slumps: { side: [CROUCH[0], LOSE[0]], ticks: [6, 12], pmd: 'Charge' },
  Win: { side: [TAUNT[0], TAUNT[1], WIN[0], TAUNT[0], TAUNT[1], WIN[0]], ticks: [14, 14, 40, 14, 14, 80] },
}; // prettier-ignore

const numbers = (colour) => colour.split(',').map(Number);
const img = smashSheet('scolipede_sprite_sheet_credits_desc_by_xxalexsmashxx_dllcokd.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0), AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]]; // prettier-ignore

/** The pixels of a frame as 'r,g,b' of the sheet, of the `colours` that are its own, but for the pieces that do not hang together with its largest drawing. */
function cutOut([x0, y0, w, h], colours) {
  const px = Array.from({ length: w * h }, (_, i) => at(x0 + (i % w), y0 + Math.floor(i / w))).map((colour) => (colours[colour] ? colour : null)); // prettier-ignore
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
function drawing({ box, air = {}, within: [from, to, down] = [0, Infinity, Infinity], lit = {} }) {
  const [, , w, h] = box, colours = { ...air, ...COLOURS, ...lit }; // prettier-ignore
  const px = cutOut(box, colours), get = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? px[y * w + x] : null); // prettier-ignore
  const left = smearOf({ box: [0, 0, w, h], smear: Object.keys(air) }, (x, y) => get(x, y) || BACKGROUND, BACKGROUND);
  const isAir = (x, y) => x >= from && x < to && y < down && left.has(`${x},${y}`);
  const isEdge = (x, y) => COLOURS[get(x, y)] === BLACK && AROUND.some(([dx, dy]) => !get(x + dx, y + dy) || isAir(x + dx, y + dy));
  const colourAt = (x, y) => (!get(x, y) || isEdge(x, y) ? null : isAir(x, y) ? air[get(x, y)] : colours[get(x, y)]);
  return drawSmall({ w, h, scale: SCALE, colourAt, isEdge, lineWeight: LINE_WEIGHT });
}

/** Its pixels, [x, y, colour]. */
const pixels = (px, w, h) => Array.from({ length: w * h }, (_, i) => [i % w, Math.floor(i / w), px[i * 4 + 3] && px.subarray(i * 4, i * 4 + 3).join()]).filter(([, , colour]) => colour); // prettier-ignore
const middle = (points, i) => points.reduce((sum, p) => sum + p[i], 0) / points.length;
const BODY = new Set(Object.values(COLOURS)), GLOW = new Set([STEEL, VENOM, VENOM_AS_STEEL].flatMap((lit) => Object.values(lit)));

/** The poses of a row of the sheet, PMD's size. */
const posesOf = (frames) =>
  frames.map((frame) => {
    const small = drawing(frame), ahead = frame.back ? -1 : 1; // prettier-ignore
    /** The pixels whose middle is its mouth: before its eye and beneath it; where that is not to be seen, all of it. */
    const head = (px, w, h) => {
      const all = pixels(px, w, h), eye = all.filter(([, , colour]) => colour === EYE); // prettier-ignore
      return (eye.length ? eye : all).map(([x, y]) => (eye.length ? [x + 5 * ahead, y + 3] : [x, y]));
    };
    const pose = cutPose({ img: small, toColour: (colour) => colour, isBody: (colour) => BODY.has(colour), head }, [0, 0, small.width, small.height], { base: Math.round((frame.base - frame.box[1]) * SCALE) + 2 }); // prettier-ignore
    // its horns are what reaches farthest up and forward; the end of its tail what glows, or what reaches farthest forward
    const all = pixels(pose.px, pose.w, pose.h), glowing = all.filter(([, , colour]) => GLOW.has(colour)); // prettier-ignore
    const farthest = (reach) => all.filter(([, , colour]) => BODY.has(colour)).reduce((best, p) => (reach(p) > reach(best) ? p : best)); // prettier-ignore
    const [x, y] = !frame.tail ? farthest(([px, py]) => px * ahead - py) : glowing.length ? [middle(glowing, 0), middle(glowing, 1)] : farthest(([px]) => px); // prettier-ignore
    // (what the engine gathers at its head for Megahorn belongs to its horns)
    return { ...pose, marks: { rh: { x, y }, lh: { x, y }, ...(frame.lit && !frame.tail && { head: { x, y } }) } };
  });

/** `read`, which reads each of its PMD sheets once only: many poses share one. */
const once = (read, kept = new Map()) => (anim) => kept.get(anim) || kept.set(anim, read(anim)).get(anim);
const { species, table, pmdSheet, pmdMarkers } = pmdSprite(DEX);
const look = { poses: posesOf, table, pmdSheet: once(pmdSheet), pmdMarkers: once(pmdMarkers) };
const built = Object.entries(POSES).map(([name, spec]) => {
  const pmd = typeof spec.pmd === 'string' ? { anim: spec.pmd, frames: beside(species.anims[spec.pmd], spec.ticks.length, spec.hit) } : spec.pmd; // prettier-ignore
  return buildPose(name, { ...spec, pmd }, look);
});
const colours = new Map(Object.entries(SHINY).map(([colour, to]) => [colour, numbers(to)]));
writeLooks([{ dex: `${DEX}s`, built, species }, { dex: `${DEX}s`, shiny: true, built, colours, species }]); // prettier-ignore
console.log(built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
