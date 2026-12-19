// Cuts the effects of Lugia's own moves out of XxAlexsmashxX's sheet "Lugia - Sprite sheet - Credits desc" (kept in docs/battle, not in
// git; see lugia-smash.js, which cuts its poses) into an atlas for engine patch 21-lugia-moves:
//   aeroblast: its Final Smash beam (Tera Blast): the sparkle that gathers at the mouth (spark), the burst at the mouth as it fires
//              (start), the beam itself in two frames (flare at the mouth, body tiles, the head where it strikes), and its fading
//              (four frames of flare and body, thinner and thinner);
//   hydroPump: its "Hidrobomba" beam in three frames (Brine): the orb at the mouth, the jet (body tiles), the foaming head;
//   shadowBall (Ominous Wind), zap (Psychic Noise: the lash and its crystal burst), sphere (Telekinesis), waterPulse and pillar
//   (Chilling Water), whirl (Gust, Whirlwind), halo (Psych Up), spin (Scale Shot, Dive), rush (Scale Shot's hits),
//   swipe (Punishment, Secret Power), breath (a basic attack): see PIECES.
// A piece is [atlas x, y, w, h, pivot x, y]. The sheet draws beams from the left (the mouth) to the right: their pivots are on the
// beam's line, the flares', starts' and bodies' at their left end, an orb's at its middle, a head's where it meets the target.
//
//   public/assets/fx/lugia-smash.png and public/assets/fx/lugia-smash.json
//
// Run from the repository root: node tools/sprites/lugia-smash-fx.js   (it writes both again each time)
const fs = require('node:fs');
const path = require('node:path');
const { readPng, writePng } = require('./png');
const { shrink } = require('./sheets');
const { LARGE_SCALE, learnColours } = require('./lugia-smash-colours');

const ROOT = path.resolve(__dirname, '..', '..');
const SHEET = path.join(ROOT, 'docs/battle/lugia_sprite_sheet_credits_desc_by_xxalexsmashxx_dllcj7b.png');
const OUT = path.join(ROOT, 'public/assets/fx/lugia-smash');
const BACKGROUND = [145, 142, 255];
const ATLAS_W = 512;

// Each piece: the sheet's region it is in [x, y, w, h] (cut tight to its pixels) and its pivot, in the sheet's pixels (a pixel x spans
// x..x+1). A beam's line runs through the middle of its body's rows: AXIS.
const AXIS = { aeroblast: 2878, fade: [2878.5, 2880.5, 2880.5, 2880.5], hydroPump: [1572.5, 1574.5, 1574.5] };
const left = ([x], y) => [x, y];
const onGround = (r) => [r, [r[0] + r[2] / 2, r[1] + r[3]]]; // the middle of its bottom edge
const middle = (r) => [r, [r[0] + r[2] / 2, r[1] + r[3] / 2]];
const SPIN_BODY = [[813, 671, 132, 66], [956, 672, 132, 64], [1095, 671, 132, 65], [1241, 669, 133, 66], [1382, 672, 134, 64], [1525, 672, 133, 67]].map(
  (r) => [r, [r[0] + r[2] / 2, 704]],
);
const LARGE = new Set(['spin', 'rush']); // drawn with the sheet's large Lugia, so cut down with it
const PIECES = {
  aeroblast: {
    spark: [[736, 2745, 40, 45], [790, 2737, 60, 57], [859, 2737, 60, 60], [930, 2738, 53, 60], [991, 2739, 57, 56], [1058, 2739, 57, 57]].map(
      (r) => [r, [r[0] + r[2] / 2, 2767.5]],
    ),
    start: [[736, 2846, 37, 64]].map((r) => [r, left(r, AXIS.aeroblast)]),
    flare: [[777, 2814, 126, 128], [906, 2814, 126, 128]].map((r) => [r, left(r, AXIS.aeroblast)]),
    body: [[1035, 2851, 64, 54], [1100, 2851, 64, 54]].map((r) => [r, left(r, AXIS.aeroblast)]),
    // the head meets the target at the middle of its dome, 60 px in
    head: [[1167, 2818, 126, 120], [1296, 2814, 126, 128]].map((r) => [r, [r[0] + 60, AXIS.aeroblast]]),
    fadeFlare: [[1439, 2831, 126, 96], [1642, 2848, 126, 64], [1845, 2865, 126, 32], [2047, 2874, 126, 13]].map((r, i) => [r, left(r, AXIS.fade[i])]),
    fadeBody: [[1567, 2861, 64, 36], [1770, 2867, 64, 27], [1973, 2875, 64, 12], [2175, 2878, 64, 5]].map((r, i) => [r, left(r, AXIS.fade[i])]),
  },
  hydroPump: {
    // the orb's middle is 17 px in from its right edge; the jet starts at that edge
    orb: [[751, 1528, 46, 79], [886, 1528, 47, 83], [1011, 1535, 48, 76]].map((r, i) => [r, [r[0] + r[2] - 17, AXIS.hydroPump[i]]]),
    body: [[797, 1566, 24, 13], [934, 1569, 24, 11], [1060, 1570, 24, 9]].map((r, i) => [r, left(r, AXIS.hydroPump[i])]),
    // the head meets the target at the middle of its foam, 16 px in from its right edge
    head: [[833, 1540, 39, 70], [968, 1540, 41, 70], [1098, 1540, 37, 70]].map((r, i) => [r, [r[0] + r[2] - 16, AXIS.hydroPump[i]]]),
  },
  // Shadow Ball: its two frames, pivot in the middle
  shadowBall: { ball: [[2332, 1323, 24, 24], [2358, 1323, 24, 24]].map(middle) },
  // the B + Down move's electric lash (Thunder Wave): a spark with a bolt running right from it (pivot: the spark's middle), and
  // the crystal burst where it strikes (pivot: the middle of its bottom edge)
  zap: {
    bolt: [
      [[2313, 1387, 116, 31], [2327.4, 1402.6]],
      [[2438, 1389, 116, 29], [2452.6, 1404.5]],
      [[2563, 1393, 117, 25], [2577.3, 1405.1]],
    ],
    burst: [[2699, 1380, 53, 47], [2707, 1247, 53, 48]].map(onGround),
  },
  // the B + Down move's sphere that marks its target and strikes later (Future Sight): six frames, pivot in the middle of the ball;
  // and its three flares, pivot in the middle
  sphere: {
    ball: [[519, 1846, 25, 25], [559, 1841, 25, 29], [597, 1839, 33, 34], [643, 1846, 28, 25], [681, 1845, 28, 26], [723, 1846, 26, 24]].map(
      (r, i) => [r, [[531.5, 572, 614.5, 655.5, 695.5, 736][i], 1858.5]],
    ),
    flare: [[773, 1837, 90, 11], [765, 1856, 106, 7], [761, 1872, 113, 5]].map(middle),
  },
  // the B move's Hydro Pump, a ball of water with its trail behind it (Water Pulse): four frames, pivot in the middle of the ball at
  // its front
  waterPulse: { blob: [[194, 1608, 68, 22], [291, 1607, 106, 34], [423, 1609, 106, 30], [564, 1609, 96, 26]].map((r) => [r, [r[0] + r[2] - r[3] / 2, r[1] + r[3] / 2]]) },
  // two whirlwinds of the same three frames, one of wind and water (Twister), one of sand (Sandstorm): pivot in the middle of the
  // bottom, where it stands
  whirl: {
    wind: [[2424, 1248, 73, 48], [2524, 1249, 71, 47], [2613, 1248, 74, 48]].map((r) => [r, [r[0] + r[2] / 2, 1296]]),
    sand: [[2496, 1310, 73, 48], [2596, 1311, 71, 47], [2685, 1310, 74, 48]].map((r) => [r, [r[0] + r[2] / 2, 1358]]),
  },
  // the halo over Lugia's head, eight frames rising off it and shrinking (Calm Mind): pivot on the top of the head under it, in the
  // middle of the ring. Lugia's pose under it is the same in every frame and in the bare one at x 654: the halo is what differs
  // from that one.
  halo: {
    ring: [103, 172, 241, 310, 378, 447, 516, 585].map((x) => [[x, 1195, 64, 48], [x + 32, 1237], 654 - x]),
  },
  // the spinning dash (Brave Bird): Lugia seen from above, head to the right, spinning as it charges with the wind streaming off it
  // (body: six frames, pivot in the middle; bodyShiny, bodyShadow: the same in those colours), and the cyan ring of water it drills
  // through (front: six frames, the life of one ring: it bursts out, opens wide, breaks up; pivot in the middle)
  spin: {
    body: SPIN_BODY,
    bodyShiny: SPIN_BODY,
    bodyShadow: SPIN_BODY,
    front: [[1348, 812, 29, 33], [1410, 799, 38, 60], [1468, 774, 50, 110], [1531, 766, 59, 126], [1596, 766, 38, 126], [1644, 788, 13, 82]].map(
      (r) => [r, [r[0] + r[2] / 2, 829]],
    ),
  },
  // Dragon Rush (B + Left/Right): the shock front Lugia charges behind, five frames growing then breaking up: pivot in the middle
  rush: {
    arc: [[1095, 1674, 39, 60], [1147, 1648, 52, 112], [1215, 1640, 60, 128], [1296, 1640, 39, 128], [1345, 1662, 13, 84]].map(
      (r) => [r, [r[0] + r[2] / 2, 1704]],
    ),
  },
  // swipes, pivot in the middle: the magenta streak of the spinning aerial marked Zen Headbutt (five frames, running right) and
  // the white streaks of Dragon Tail (three frames, running left)
  swipe: {
    magenta: [[2205, 1453, 25, 45], [2287, 1455, 29, 48], [2344, 1454, 47, 46], [2426, 1458, 39, 24], [2516, 1464, 19, 9]].map(middle),
    white: [[2559, 1466, 82, 34], [2659, 1445, 48, 51], [2743, 1455, 9, 26]].map(middle),
  },
  // the jet of water Up + A shoots straight up out of the mouth: a tile of it (pivot: the middle of its bottom edge), the splash at
  // its top (three frames, the same pivot) and what is left of it as it breaks off (pivot: the middle of its top edge)
  pillar: {
    body: [[380, 957, 10, 48]].map(onGround),
    splash: [[374, 941, 21, 12], [450, 940, 15, 12], [521, 940, 17, 12]].map(onGround),
    drop: [[596, 946, 10, 46]].map((r) => [r, [r[0] + r[2] / 2, r[1]]]),
  },
  // "(Aerial)": a breath of dark blue and cyan, two full frames, then breaking up and thinning: pivot at the mouth. The pose is the
  // one without a breath at x 748.
  breath: { blast: [95, 219, 343, 471, 606].map((x, i) => [[x + 45, 778, [74, 76, 80, 86, 92][i], 47], [x + 63, 797], 748 - x]) },
};

const sheet = readPng(SHEET);
const isBackground = (x, y) => {
  const o = (y * sheet.width + x) * 4;
  return sheet.data[o] === BACKGROUND[0] && sheet.data[o + 1] === BACKGROUND[1] && sheet.data[o + 2] === BACKGROUND[2];
};

const samePixel = (x, y, x2) => {
  const o = (y * sheet.width + x) * 4, o2 = (y * sheet.width + x2) * 4;
  return [0, 1, 2].every((c) => sheet.data[o + c] === sheet.data[o2 + c]);
};
/** Whether the sheet's pixel (x, y) is the effect's: not the background, nor (with `bare`) the same as the pixel `bare` to its
 *  right, in a copy of the frame without the effect. */
const isEffect = (x, y, bare) => !isBackground(x, y) && !(bare && samePixel(x, y, x + bare));

/** The region [x, y, w, h] cut tight to the effect's pixels in it. */
function tight([x, y, w, h], bare) {
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (let yy = y; yy < y + h; yy++)
    for (let xx = x; xx < x + w; xx++)
      if (isEffect(xx, yy, bare)) [x0, y0, x1, y1] = [Math.min(x0, xx), Math.min(y0, yy), Math.max(x1, xx), Math.max(y1, yy)];
  if (x1 < 0) throw new Error(`nothing in [${x}, ${y}, ${w}, ${h}]`);
  return [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
}

// Lugia's own body (spin's) is drawn in its colours: normal, or the look its kind is named for.
const BODIES = { body: learnColours('normal'), bodyShiny: learnColours('shiny'), bodyShadow: learnColours('shadow') };

/** A piece cut out: its pixels and its pivot in them. */
function cutPiece(move, kind, [region, [pivotX, pivotY], bare]) {
  const [sx, sy, w, h] = tight(region, bare), px = new Uint8Array(w * h * 4), scale = LARGE.has(move) ? LARGE_SCALE : 1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!isEffect(sx + x, sy + y, bare)) continue;
      const o = ((sy + y) * sheet.width + sx + x) * 4, colour = sheet.data.subarray(o, o + 3);
      px.set([...((move === 'spin' && BODIES[kind]?.get(colour.join(','))) || colour), 255], (y * w + x) * 4);
    }
  return { move, kind, ...(scale === 1 ? { px, w, h } : shrink({ px, w, h }, scale)), pivot: [(pivotX - sx) * scale, (pivotY - sy) * scale] };
}

// Shelf packing, in the order above, 1 px apart.
const cuts = [];
for (const [move, kinds] of Object.entries(PIECES))
  for (const [kind, list] of Object.entries(kinds)) list.forEach((piece) => cuts.push(cutPiece(move, kind, piece)));
let shelfX = 0, shelfY = 0, shelfH = 0;
for (const cut of cuts) {
  const { w, h } = cut;
  if (shelfX + w > ATLAS_W) [shelfX, shelfY, shelfH] = [0, shelfY + shelfH + 1, 0];
  cut.at = [shelfX, shelfY];
  shelfX += w + 1;
  shelfH = Math.max(shelfH, h);
}
const atlas = { width: ATLAS_W, height: shelfY + shelfH, data: new Uint8Array(ATLAS_W * (shelfY + shelfH) * 4) };
const json = {};
for (const { move, kind, px, w, h, pivot, at: [ax, ay] } of cuts) {
  for (let y = 0; y < h; y++) atlas.data.set(px.subarray(y * w * 4, (y + 1) * w * 4), ((ay + y) * ATLAS_W + ax) * 4);
  ((json[move] ??= {})[kind] ??= []).push([ax, ay, w, h, ...pivot]);
}
fs.mkdirSync(path.dirname(OUT), { recursive: true });
writePng(`${OUT}.png`, atlas);
fs.writeFileSync(`${OUT}.json`, JSON.stringify(json) + '\n');
console.log(`${cuts.length} pieces, atlas ${atlas.width}x${atlas.height}`);
