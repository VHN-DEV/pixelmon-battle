// Builds Lugia's poses for its basic attacks and its own moves (engine patches 21-lugia-moves and 24-basic-attacks) from
// XxAlexsmashxX's Smash-style sheet "Lugia - Sprite sheet - Credits desc" (deviantart.com/xxalexsmashxx; kept in docs/smash;
// its credits point to the Pokémon Mystery Dungeon: Explorers of Time/Darkness sheet on The Spriters Resource). Lugia (0249) and
// its Shadow skin (0249-0001) keep their PMD sheets for everything else; the engine adds these poses to them as it loads them
// (engine patch 25-sheet-art). Three poses more, seen from the front or darting, come from the same artist's "Shadow Lugia - Sprite sheet -
// Credits desc" (engine patch 119-shadow-lugia), which draws both of them. How to do the same for another Pokémon: docs/battle/nang-cap-pokemon.md.
//
//   public/baked2/<dex>/<Pose>.png and its markers in public/baked2/<dex>.json, <dex>: 0249s and 0249-0001s
//   public/baked2/shiny/0249s/<Pose>.png and public/baked2/shiny/0249s.json
//   the poses' table: public/adventure/anims.json, 0249s and 0249-0001s
//
// How the poses are laid out and baked: smash-poses.js. The large flying ones come seen from the front and from behind (`front`,
// `back`), and serve all eight directions. The head marker is at the front of the eye mask (from behind: the top of the head), the hand
// markers at the wings.
//
// Run from the repository root: node tools/sprites/lugia-smash.js   (it writes all of the above again each time)
const fs = require('node:fs');
const path = require('node:path');
const { readPng } = require('./png');
const { ROOT, buildPose, cutPose, smashSheet, writeLooks } = require('./smash-poses');
const { LARGE_SCALE, SKY_EYES, SKY_SCALE, learnColours, skyColour } = require('./lugia-smash-colours');

const PMD_DEX = '0249'; // the sheets the PMD rows come from
/** What is written: the look (learnColours), the dex its sheets are kept under, whether as that dex's shiny. */
const OUTPUTS = [
  { look: 'normal', dex: '0249s' },
  { look: 'shiny', dex: '0249s', shiny: true },
  { look: 'shadow', dex: '0249-0001s' },
];
const BACKGROUND = '145,142,255';
const EYE_MASK = '48,56,136';
const GUST = new Set(['181,239,255', '41,209,224', '223,255,255']); // drawn into the blowing poses: the moves draw their own
const PALE = '233,241,245'; // the large poses' light edge; in the others the white of a trail or of spray
const PMD_MARKERS = JSON.parse(fs.readFileSync(path.join(ROOT, `public/baked2/shiny/${PMD_DEX}.json`), 'utf8')); // (the normal sheets' too)

// The poses, [x, y, w, h] on the sheet, under the sheet's own headings. `base`: the y of the ground under a row that leaves it (a pose
// without one stands on its own lowest pixel); `left`: they face left.
const at = (base, boxes, more) => ({ base, boxes, ...more });
const HIT = [[34, 390, 40, 56], [78, 401, 49, 45], [131, 401, 82, 45], [217, 401, 82, 45], [303, 400, 80, 46], [388, 400, 58, 46], [450, 392, 74, 54], [528, 392, 48, 54], [581, 392, 49, 54], [644, 388, 74, 58]]; // "Attacks"
const WINGS = [...HIT, [721, 399, 71, 47], [796, 399, 69, 47], [869, 399, 70, 47]]; // ... whole: three wing blows, down, up and over
const SPIN = [[255, 483, 60, 57], [319, 481, 51, 58], [376, 476, 43, 60], [424, 481, 60, 52], [489, 486, 59, 52]];
const SOMERSAULT = [[34, 492, 65, 46], [103, 499, 72, 38], [179, 500, 72, 38], ...SPIN, [553, 492, 54, 50], [611, 499, 72, 38]]; // "Attacks (Aerial)"
const TAIL_SWEEP = [[34, 687, 57, 46], [97, 690, 43, 45], [146, 687, 60, 54], [214, 689, 33, 51], [257, 690, 62, 53], [327, 691, 79, 48], [417, 667, 77, 71], [516, 683, 64, 54], [593, 692, 57, 46]]; // "(Tilt)"
const TAIL_THRUST = [[32, 856, 63, 47], [100, 856, 57, 44], [166, 857, 43, 45], [213, 856, 60, 52], [281, 856, 33, 51], [323, 857, 62, 53], [395, 858, 79, 48], [481, 857, 91, 47], [581, 833, 77, 71], [683, 849, 62, 54]]; // "(Tilt) (Aerial)", its Dragon Tail: the tail strikes behind it
const HEAD_WHIP = [[36, 1154, 52, 25], [94, 1151, 49, 28], [148, 1143, 45, 36], [199, 1111, 60, 67], [266, 1112, 63, 63], [338, 1115, 61, 61], [409, 1121, 52, 56], [471, 1124, 52, 51], [531, 1153, 65, 26], [603, 1142, 60, 38]]; // "(Up Tilt)"
const LOW_HEADBUTT = [[35, 1438, 52, 25], [91, 1435, 49, 28], [145, 1427, 45, 36], [196, 1422, 87, 41], [289, 1421, 83, 42], [379, 1434, 83, 29], [468, 1432, 87, 31], [560, 1439, 60, 24]]; // "(Down Tilt)", its Zen Headbutt
const TAIL_DROP = [[31, 1512, 72, 38], [108, 1497, 51, 58], [165, 1497, 60, 52], [230, 1497, 62, 57], [297, 1508, 55, 56], [356, 1515, 64, 40]]; // "Down + A (Aerial)"
const ROLL = [[37, 2015, 43, 60], [85, 2020, 60, 52], [150, 2025, 59, 52], [214, 2031, 54, 54]]; // "Other moves (Rolling)"
const LEAP = [[35, 1354, 63, 33], [103, 1331, 66, 53], [177, 1327, 62, 54], [246, 1325, 58, 50], [311, 1322, 59, 45]]; // crouch, then up
const ICE_SLAM = at(1387, [...LEAP, [402, 1338, 95, 49], [503, 1334, 92, 53], [606, 1343, 91, 45], [707, 1350, 67, 37], [810, 1350, 62, 37]]); // "Down + A": it comes down in a burst of ice
const GROUND_SLAM = at(1212, [[1980, 1179, 63, 33], [2048, 1156, 66, 53], [2122, 1152, 62, 54], [2191, 1150, 58, 50], [2256, 1147, 59, 45], [2322, 1166, 95, 46], [2422, 1168, 92, 44], [2520, 1168, 87, 44], [2614, 1175, 62, 37], [2706, 1174, 62, 37]]); // "Down Smash": ... breaking the ground
const BLOW = [[34, 573, 39, 60], [81, 577, 49, 54], [142, 589, 68, 47], [285, 589, 68, 47], [427, 589, 68, 47], [575, 589, 68, 47], [710, 589, 68, 47], [852, 589, 70, 47]]; // "Left/Right Smash"
const AIR_BLOW = [[34, 766, 49, 54], [748, 778, 70, 47]]; // "(Aerial)": rearing back, then its neck stretched out (the breath is an effect)
const PILLAR = [[37, 1031, 55, 52], [97, 1040, 33, 43], [207, 1028, 70, 55], [566, 1029, 70, 54], [786, 1033, 79, 50]]; // "Up + A", without its water
const HALO = [[35, 1248, 63, 45], [654, 1234, 64, 59]]; // "(Aerial)" under it, without its rings
const DARK_CAST = [[36, 1828, 40, 56], [80, 1839, 49, 45], [133, 1839, 82, 45], [219, 1839, 82, 45], [305, 1838, 80, 46], [390, 1838, 58, 46]]; // "(B + Down)"
const PSY_CAST = [[33, 2139, 40, 56], [77, 2150, 49, 45], [130, 2150, 82, 45], [216, 2150, 82, 45], [302, 2149, 80, 46], [387, 2149, 58, 46]]; // "Grab (Telekinesis)"
const TAUNT = [[33, 2320, 39, 60], [80, 2321, 63, 56], [148, 2334, 60, 46], [214, 2335, 63, 45]]; // "Taunt": roaring, beak open
const RISE_SPIN = at(1813, [[33, 1768, 63, 45], [102, 1751, 39, 60], [149, 1754, 49, 54], [203, 1754, 42, 58], [254, 1755, 30, 60], [291, 1751, 42, 58], [338, 1751, 49, 54], [395, 1748, 39, 60], [439, 1749, 33, 59], [478, 1752, 70, 53]]); // "(B + Up)"
const GUARD = [[676, 2026, 63, 45]]; // "(Guarding)", without its panel
const WIN = [[33, 2470, 55, 52], [93, 2479, 33, 43], [130, 2467, 70, 55], [208, 2472, 79, 50]];
// The large poses, cut down to PMD Lugia's size (LARGE_SCALE), right of the page and under "Final Smash": wings beating, wings crossed
// then thrown open with a roar, gliding, and spinning upwards wrapped in water, seen from above.
const FLAP = {
  front: at(1617, [[2683, 1522, 93, 95], [2305, 1533, 103, 86], [2421, 1557, 102, 74], [2555, 1558, 124, 76]]),
  back: at(1872, [[2688, 1776, 91, 94], [2299, 1784, 102, 96], [2416, 1783, 96, 99], [2530, 1784, 119, 87]], { left: true }),
};
const FINAL_SMASH = {
  front: at(2912, [[32, 2815, 93, 95], [136, 2836, 77, 81], [218, 2838, 77, 81], [303, 2837, 89, 78], [399, 2820, 87, 93], [506, 2821, 84, 93], [603, 2824, 90, 94]]),
  back: at(2266, [[2686, 2171, 91, 94], [2596, 2180, 83, 86], [2505, 2178, 82, 88], [2416, 2179, 83, 86], [2319, 2151, 94, 115], [2228, 2156, 88, 115], [2116, 2160, 89, 109]], { left: true }),
};
const GLIDE = {
  front: at(2503, [[2038, 2440, 115, 63], [2169, 2441, 114, 62], [2298, 2440, 115, 63], [2420, 2442, 114, 62], [2540, 2440, 114, 63], [2661, 2441, 115, 62]]),
  back: at(2592, [[2043, 2512, 112, 82], [2171, 2513, 114, 77], [2303, 2512, 112, 80], [2425, 2514, 109, 81], [2542, 2512, 114, 78], [2666, 2513, 112, 79]]),
};
const SPIRAL = at(2130, [[1608, 1997, 65, 132], [1690, 1995, 64, 132], [1761, 1997, 66, 132], [1843, 1997, 67, 133], [1916, 1995, 64, 134], [1985, 1997, 66, 133]]);
// The Shadow Lugia sheet's (`sky`), out of the rows that draw Lugia itself: hovering, seen from the front, a whole wingbeat (without the frame at x 700, a stray mark on its wings); its wings
// folded round it, crossed before its face, then flung open; and darting past.
// They hang 10 px (6 as drawn) below the line they stand on in the sheet, as PMD Lugia's body does in the air: else it would leap up as it takes them.
const FRONT_BEAT = at(831, [[46, 741, 142, 97], [197, 742, 118, 97], [325, 744, 104, 96], [438, 745, 114, 96], [560, 743, 132, 97], [856, 736, 160, 98], [1024, 737, 144, 98], [1179, 738, 130, 98], [1319, 739, 128, 98], [1455, 741, 138, 97]], { sky: true });
const WINGS_BURST = at(964, [[44, 876, 160, 94], [213, 879, 69, 91], [292, 882, 61, 92], [362, 883, 60, 92], [428, 877, 158, 93], [594, 879, 140, 93], [744, 884, 118, 87], [870, 883, 118, 89], [997, 879, 152, 93]], { sky: true });
/** Poses of a row of the sheet in another order, or some again. */
const pick = (row, order) => (Array.isArray(row) ? order.map((i) => row[i]) : { ...row, boxes: order.map((i) => row.boxes[i]) });
const pickBoth = ({ front, back }, order) => ({ front: pick(front, order), back: pick(back, order) });
const DART = { front: at(813, [[1613, 764, 146, 49]], { left: true, sky: true }), back: pick(GLIDE.back, [0]) };

// Each pose sheet the engine gets (buildPose in smash-poses.js; the basic attacks' hits are in patch 24). large: cut down to LARGE_SCALE,
// PALE is the body's; fromAbove: seen from above; clean: the sparkles round the body are dropped (the moves draw their own).
const POSES = {
  // basic attacks and quick moves (patch 24-basic-attacks)
  WingCombo: { side: WINGS, ticks: [3, 3, 3, 2, 2, 3, 3, 3, 2, 3, 3, 2, 3], hit: 2, pmd: { anim: 'Attack', frames: [0, 1, 3, 5, 9, 1, 3, 5, 9, 2, 4, 5, 9] } },
  Somersault: { side: SOMERSAULT, ticks: [2, 2, 2, 2, 2, 2, 2, 2, 2, 3], hit: 3, flying: true, pmd: { anim: 'Swing', frames: [0, 1, 2, 3, 4, 5, 6, 7, 8, 8] } },
  TailSweep: { side: TAIL_SWEEP, ticks: [3, 2, 2, 2, 2, 3, 3, 3, 3], hit: 5, pmd: { anim: 'Swing', frames: [0, 0, 1, 2, 3, 4, 5, 6, 8] } },
  TailThrust: { side: TAIL_THRUST, ticks: [2, 2, 2, 2, 2, 2, 2, 4, 3, 3], hit: 7, flying: true, turned: true, pmd: { anim: 'Swing', frames: [0, 0, 1, 2, 2, 3, 3, 4, 5, 8] } },
  HeadWhip: { side: HEAD_WHIP, ticks: [2, 2, 2, 3, 2, 3, 2, 2, 3, 3], hit: 3, pmd: { anim: 'Shoot', frames: [0, 0, 1, 2, 3, 4, 5, 6, 10, 10] } },
  LowHeadbutt: { side: LOW_HEADBUTT, ticks: [2, 2, 2, 4, 3, 2, 2, 3], hit: 3, pmd: { anim: 'Shoot', frames: [0, 0, 1, 2, 3, 4, 5, 10] } },
  TailDrop: { side: TAIL_DROP, ticks: [3, 3, 2, 3, 3, 3], hit: 3, flying: true, pmd: { anim: 'Swing', frames: [0, 2, 3, 4, 6, 8] } },
  IceSlam: { side: ICE_SLAM, ticks: [3, 2, 2, 2, 3, 5, 4, 4, 3, 3], hit: 5 },
  AirBlow: { side: pick(AIR_BLOW, [0, 1, 1]), ticks: [8, 16, 5], hit: 1, flying: true, pmd: { anim: 'Shoot', frames: [1, 3, 10] } },
  Roll: { side: ROLL, ticks: [3, 3, 3, 3], flying: true, pmd: { anim: 'Swing', frames: [0, 2, 4, 6] } },
  Glide: { ...GLIDE, ticks: [4, 4, 4, 4, 4, 4], flying: true, large: true },
  // its moves (patch 21-lugia-moves)
  Blow: { side: pick(BLOW, [0, 1, 2, 3, 4, 5, 6, 7]), ticks: [4, 20, 4, 4, 4, 4, 4, 4], hit: 2, pmd: { anim: 'Shoot', frames: [0, 1, 2, 3, 4, 5, 6, 10] } },
  SeaPillar: { viewer: pick(PILLAR, [0, 1, 2, 3, 4]), ticks: [5, 14, 6, 40, 8], hit: 3 },
  DarkCast: { side: DARK_CAST, ticks: [4, 8, 4, 4, 5, 5], hit: 2, pmd: { anim: 'Attack', frames: [0, 1, 3, 4, 5, 9] } },
  PsyCast: { side: PSY_CAST, ticks: [4, 8, 4, 4, 5, 5], hit: 2, pmd: { anim: 'Attack', frames: [0, 1, 3, 4, 5, 9] } },
  Howl: { side: pick(TAUNT, [0, 1, 2, 1, 3]), ticks: [10, 5, 5, 5, 6], hit: 1, pmd: { anim: 'Shoot', frames: [1, 2, 3, 4, 10] } },
  Halo: { side: HALO, ticks: [4, 40], hit: 1, pmd: { anim: 'Charge', frames: [0, 4] } },
  Guard: { side: GUARD, ticks: [30], pmd: { anim: 'Idle', frames: [0] } },
  GroundSlam: { side: GROUND_SLAM, ticks: [6, 2, 2, 2, 4, 5, 5, 5, 3, 3], hit: 5 },
  RiseSpin: { side: RISE_SPIN, ticks: [4, 3, 2, 2, 2, 2, 2, 2, 3, 4], pmd: { anim: 'Rotate', frames: [0, 1, 2, 3, 4, 5, 6, 7, 8, 8] } },
  Flap: { ...FLAP, ticks: [5, 4, 3, 5], flying: true, large: true },
  FinalSmash: { ...FINAL_SMASH, ticks: [6, 8, 8, 8, 3, 3, 3], hit: 4, flying: true, large: true, clean: true },
  Spiral: { viewer: SPIRAL, ticks: [2, 2, 2, 2, 2, 2], large: true, fromAbove: true },
  Win: { viewer: WIN, ticks: [10, 12, 24, 30] },
  // both Lugias' (patch 119-shadow-lugia)
  FrontBeat: { viewer: FRONT_BEAT, ticks: [4, 3, 3, 3, 4, 4, 3, 3, 3, 3] },
  WingsBurst: { viewer: WINGS_BURST, ticks: [6, 6, 10, 10, 2, 3, 5, 5, 8], hit: 5 },
  DartFlight: { ...DART, ticks: [6], flying: true, large: true },
};

const img = smashSheet('lugia_sprite_sheet_credits_desc_by_xxalexsmashxx_dllcj7b.png');
const skyImg = smashSheet('shadow_lugia_sprite_sheet_credits_desc_by_xxalexsmashxx_dllck7e.png');
const bodyColours = learnColours('normal'); // the colours of Lugia itself; any other is an effect's
const isBody = (colour) => bodyColours.has(colour);
const isAny = () => true; // (the sky poses are nothing but its body)

/** The head's pixels: the front of the eye mask, or from behind and above the top of its half. */
function head(px, w, h, { left, behind }) {
  const mask = [], top = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4, colour = px.subarray(o, o + 3).join();
      if (!px[o + 3] || !isBody(colour)) continue;
      if (colour === EYE_MASK) mask.push([x, y]);
      if (top.length < 12 && (behind === 'above' || (left ? x < w * 0.5 : x > w * 0.5))) top.push([x, y + 4]);
    }
  const front = Math.max(...mask.map(([x]) => x));
  return behind ? top : mask.filter(([x]) => x >= front - 6);
}

/** The mouth's pixels in a sky pose; in the darting one, the beak's. */
const MOUTH = new Set(['129,68,101', '175,82,130', '91,49,71']);
function skyHead(px, w, h, { left }) {
  const body = [];
  for (let i = 0; i < w * h; i++) if (px[i * 4 + 3]) body.push([i % w, Math.floor(i / w), px.subarray(i * 4, i * 4 + 3).join()]);
  const front = Math.min(...body.map(([x]) => x));
  return body.filter(([x, , colour]) => (left ? x <= front + 4 : MOUTH.has(colour)));
}

/** A front pose's box, wider and higher by what puts its mouth on the same spot of the grid it is made smaller by (5 px to 3): else
 *  the face would come out a little different in every frame. */
const GRID = 5, MOUTH_AT = [3, 1];
function steady([x, y, w, h]) {
  const colourAt = (i) => skyColour(skyImg.data.subarray(((y + Math.floor(i / w)) * skyImg.width + x + (i % w)) * 4).subarray(0, 3).join());
  const mouth = Array.from({ length: w * h }, (_, i) => i).find((i) => MOUTH.has(colourAt(i)));
  const pad = [mouth % w, Math.floor(mouth / w)].map((at, k) => (((MOUTH_AT[k] - at) % GRID) + GRID) % GRID);
  return [x - pad[0], y - pad[1], w + pad[0], h + pad[1]];
}

/** The poses of a row of the sheet. */
function poses(row, behind, { large, clean, fromAbove }) {
  const toColour = (colour) => (colour === BACKGROUND || GUST.has(colour) ? null : large && colour === PALE ? '248,248,248' : colour);
  if (row.sky) return row.boxes.map((box) => cutPose({ img: skyImg, toColour: skyColour, isBody: isAny, head: skyHead }, row.left ? box : steady(box), { base: row.base, left: row.left, scale: SKY_SCALE }));
  const how = { base: row.base, left: row.left, behind: behind || (fromAbove && 'above'), clean, scale: large ? LARGE_SCALE : 1 };
  return (Array.isArray(row) ? row : row.boxes).map((box) => cutPose({ img, toColour, isBody, head }, box, how));
}

/** A sheet of PMD Lugia's, its colours cut to 5 bits a channel as the Smash sheet's are. */
function pmdSheet(anim) {
  const pmd = readPng(path.join(ROOT, `public/assets/sprites/${PMD_DEX}/${anim}-Anim.png`));
  return { ...pmd, data: pmd.data.map((v, i) => (i % 4 === 3 ? v : v & 0xf8)) };
}

const species = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/assets/sprites/anims.json'), 'utf8'))[PMD_DEX];
const built = Object.entries(POSES).map(([name, spec]) => buildPose(name, spec, { poses, table: species.anims, pmdSheet, pmdMarkers: (anim) => PMD_MARKERS[anim] }));
writeLooks(OUTPUTS.map(({ look, dex, shiny }) => ({ dex, shiny, built, colours: new Map([...learnColours(look), ...SKY_EYES[look]]), species })));
console.log(built.map(({ name, w, h, durations }) => `${name} ${durations.length}x${w}x${h}`).join(', '));
