// Cuts the battle fields' water effects out of XxAlexsmashxX's sheet "Blastoise - Sprite sheet - Credits desc" (kept in
// docs/smash/da-them) into an atlas for src/offline/js/field-swim.js:
//   splash: its Up + A geyser in six frames: the surface swelling, the column, its burst, its crown, the crown breaking up, the last
//           drops. The sheet draws it in three violets; here it is in the water field's colours;
//   splashLava: the same in the lava field's colours;
//   wake: the spray of its run, two frames, running right.
// A piece is [atlas x, y, w, h, pivot x, y]: its pivot is the point put on the surface: the middle of the geyser's foot, the wake's front.
//
//   public/assets/fx/water-splash.png and public/assets/fx/water-splash.json
//
// Run from the repository root: node tools/sprites/water-splash.js   (it writes both again each time)
const fs = require('node:fs');
const path = require('node:path');
const { readPng, writePng } = require('./png');

const ROOT = path.resolve(__dirname, '..', '..');
const SHEET = path.join(ROOT, 'docs/smash/da-them/blastoise_sprite_sheet_credits_desc_by_xxalexsmashxx_dllcc8u.png');
const OUT = path.join(ROOT, 'public/assets/fx/water-splash');
const BACKGROUND = [83, 164, 194];

// Each frame: the sheet's region it is in [x, y, w, h] and its pivot, in the sheet's pixels.
const SURFACE_Y = 1158;
const GEYSER = [
  [[508, 1145, 48, 14], [532, SURFACE_Y]],
  [[566, 1100, 50, 60], [590, SURFACE_Y]],
  [[622, 1090, 94, 70], [679, SURFACE_Y]],
  [[728, 1090, 102, 70], [786, SURFACE_Y]],
  [[840, 1090, 104, 70], [892, SURFACE_Y]],
  [[951, 1090, 104, 70], [1003, SURFACE_Y]],
];
const WAKE = [
  [[280, 256, 100, 36], [378, 289]],
  [[388, 256, 100, 36], [486, 289]],
];
/** The geyser's three tones, light to dark, in each liquid's colours. */
const TONES = {
  splash: [[240, 251, 255], [132, 202, 240], [58, 136, 206]],
  splashLava: [[255, 228, 132], [246, 128, 40], [186, 54, 22]],
};

const sheet = readPng(SHEET);
const colourAt = (x, y) => sheet.data.subarray((y * sheet.width + x) * 4, (y * sheet.width + x) * 4 + 3);
const isBackground = (colour) => BACKGROUND.every((c, i) => c === colour[i]);
const luminance = ([r, g, b]) => r * 0.3 + g * 0.59 + b * 0.11;
/** Which of the geyser's three violets a pixel is: 0 light, 1 middle, 2 dark. */
const toneOf = (colour) => (luminance(colour) > 170 ? 0 : luminance(colour) > 105 ? 1 : 2);

/** A region cut tight to the pixels of the effect in it. */
function tight([x, y, w, h]) {
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (let yy = y; yy < y + h; yy++)
    for (let xx = x; xx < x + w; xx++)
      if (!isBackground(colourAt(xx, yy))) [x0, y0, x1, y1] = [Math.min(x0, xx), Math.min(y0, yy), Math.max(x1, xx), Math.max(y1, yy)];
  if (x1 < 0) throw new Error(`nothing in [${x}, ${y}, ${w}, ${h}]`);
  return [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
}

// One row of frames for each kind, 1 px apart.
const rows = [['splash', GEYSER, TONES.splash], ['splashLava', GEYSER, TONES.splashLava], ['wake', WAKE, null]].map(([kind, frames, tones]) => {
  const cuts = frames.map(([region, pivot]) => ({ from: tight(region), pivot }));
  return { kind, tones, cuts, width: cuts.reduce((sum, cut) => sum + cut.from[2] + 1, 0), height: Math.max(...cuts.map((cut) => cut.from[3])) };
});
const width = Math.max(...rows.map((row) => row.width)), height = rows.reduce((sum, row) => sum + row.height + 1, 0);
const atlas = { width, height, data: new Uint8Array(width * height * 4) };
const json = {};
let top = 0;
for (const { kind, tones, cuts, height: rowHeight } of rows) {
  let left = 0;
  json[kind] = cuts.map(({ from: [sx, sy, w, h], pivot: [px, py] }) => {
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const colour = colourAt(sx + x, sy + y);
        if (!isBackground(colour)) atlas.data.set([...(tones ? tones[toneOf(colour)] : colour), 255], ((top + y) * width + left + x) * 4);
      }
    const piece = [left, top, w, h, px - sx, py - sy];
    left += w + 1;
    return piece;
  });
  top += rowHeight + 1;
}
fs.mkdirSync(path.dirname(OUT), { recursive: true });
writePng(`${OUT}.png`, atlas);
fs.writeFileSync(`${OUT}.json`, JSON.stringify(json) + '\n');
console.log(`atlas ${width}x${height}`, JSON.stringify(json));
