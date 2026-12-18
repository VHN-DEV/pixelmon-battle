// Cuts the move effects of Lugia's "Smash" skin (0249s) out of XxAlexsmashxX's sheet "Lugia - Sprite sheet - Credits desc" (kept in
// docs/battle, not in git; see lugia-smash.js) into an atlas for engine patch 21-lugia-smash-moves:
//   aeroblast: its Final Smash beam: the sparkle that gathers at the mouth (spark), the burst at the mouth as it fires (start), the
//              beam itself in two frames (flare at the mouth, body tiles, the head where it strikes), and its fading (fade: four
//              frames of flare and body, thinner and thinner);
//   hydroPump: its "Hidrobomba" beam in three frames: the orb at the mouth (orb), the jet (body tiles), the foaming head (head);
//   shadowBall, zap (B + Down's electric lash and its crystal burst), sphere (B + Down's marking sphere and its flares) and
//   waterPulse (the B move's ball of water): see PIECES.
// The sheet draws each beam from the left (the mouth) to the right. A piece is [atlas x, y, w, h, pivot x, y]: its pivot is the point
// put on the beam's line: the flares', starts', orbs' and bodies' at their left end (an orb's at its middle), a head's where it meets
// the target, a spark's at its middle.
//
//   public/assets/fx/lugia-smash.png and public/assets/fx/lugia-smash.json
//
// Run from the repository root: node tools/sprites/lugia-smash-fx.js   (it writes both again each time)
const fs = require('node:fs');
const path = require('node:path');
const { readPng, writePng } = require('./png');

const ROOT = path.resolve(__dirname, '..', '..');
const SHEET = path.join(ROOT, 'docs/battle/lugia_sprite_sheet_credits_desc_by_xxalexsmashxx_dllcj7b.png');
const OUT = path.join(ROOT, 'public/assets/fx/lugia-smash');
const BACKGROUND = [145, 142, 255];
const ATLAS_W = 512;

// Each piece: the sheet's region it is in [x, y, w, h] (cut tight to its pixels) and its pivot, in the sheet's pixels (a pixel x spans
// x..x+1). A beam's line runs through the middle of its body's rows: AXIS.
const AXIS = { aeroblast: 2878, fade: [2878.5, 2880.5, 2880.5, 2880.5], hydroPump: [1572.5, 1574.5, 1574.5] };
const left = ([x], y) => [x, y];
const middle = (r) => [r, [r[0] + r[2] / 2, r[1] + r[3] / 2]];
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
    burst: [[2699, 1380, 53, 47], [2707, 1247, 53, 48]].map((r) => [r, [r[0] + r[2] / 2, r[1] + r[3]]]),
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
};

const sheet = readPng(SHEET);
const isBackground = (x, y) => {
  const o = (y * sheet.width + x) * 4;
  return sheet.data[o] === BACKGROUND[0] && sheet.data[o + 1] === BACKGROUND[1] && sheet.data[o + 2] === BACKGROUND[2];
};

/** The region [x, y, w, h] cut tight to the pixels in it that are not the background. */
function tight([x, y, w, h]) {
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (let yy = y; yy < y + h; yy++)
    for (let xx = x; xx < x + w; xx++)
      if (!isBackground(xx, yy)) [x0, y0, x1, y1] = [Math.min(x0, xx), Math.min(y0, yy), Math.max(x1, xx), Math.max(y1, yy)];
  if (x1 < 0) throw new Error(`nothing in [${x}, ${y}, ${w}, ${h}]`);
  return [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
}

// Shelf packing, in the order above, 1 px apart.
const cuts = [];
for (const [move, kinds] of Object.entries(PIECES))
  for (const [kind, list] of Object.entries(kinds)) list.forEach(([region, pivot]) => cuts.push({ move, kind, from: tight(region), pivot }));
let shelfX = 0, shelfY = 0, shelfH = 0;
for (const cut of cuts) {
  const [, , w, h] = cut.from;
  if (shelfX + w > ATLAS_W) [shelfX, shelfY, shelfH] = [0, shelfY + shelfH + 1, 0];
  cut.at = [shelfX, shelfY];
  shelfX += w + 1;
  shelfH = Math.max(shelfH, h);
}
const atlas = { width: ATLAS_W, height: shelfY + shelfH, data: new Uint8Array(ATLAS_W * (shelfY + shelfH) * 4) };
const json = {};
for (const { move, kind, from: [sx, sy, w, h], pivot: [px, py], at: [ax, ay] } of cuts) {
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (isBackground(sx + x, sy + y)) continue;
      const o = ((sy + y) * sheet.width + sx + x) * 4;
      atlas.data.set(sheet.data.subarray(o, o + 3), ((ay + y) * ATLAS_W + ax + x) * 4);
      atlas.data[((ay + y) * ATLAS_W + ax + x) * 4 + 3] = 255;
    }
  ((json[move] ??= {})[kind] ??= []).push([ax, ay, w, h, px - sx, py - sy]);
}
fs.mkdirSync(path.dirname(OUT), { recursive: true });
writePng(`${OUT}.png`, atlas);
fs.writeFileSync(`${OUT}.json`, JSON.stringify(json) + '\n');
console.log(`${cuts.length} pieces, atlas ${atlas.width}x${atlas.height}`);
