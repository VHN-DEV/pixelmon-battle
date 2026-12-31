// Gecqua's card's picture, public/assets/cards/1032.gif: the large drawing on XxAlexsmashxX's sheet (by FelixBl0bDev; gecqua.js says more), half as
// large, breathing; and the shiny one (its colours: gecqua.js). Its portraits are SpriteCollab's (winds-waves.js).
//
// Run from the repository root: node tools/sprites/gecqua-art.js   (it writes them again each time)
const fs = require('node:fs');
const path = require('node:path');
const { writeGif } = require('./gif');
const { drawSmall, smashSheet, ROOT } = require('./smash-poses');
const { SHINY } = require('./gecqua');

const PUBLIC = path.join(ROOT, 'public');
const SHEET = smashSheet('gecqua_sprite_sheet_credits_desc_by_xxalexsmashxx_dlns2bo.png');
const BACKGROUND = '28,97,157';
const LINE = '0,0,0';
const DRAWING = [1024, 36, 214, 224]; // x, y, w, h on the sheet
const LINE_WEIGHT = 0.9; // how much a pixel of a line counts as the drawing is made smaller

/** The colours the shiny has others for, by gecqua.js's letters. */
const COLOURS = { l: '130,199,215', G: '40,103,131', m: '125,194,210' };
const SHINY_COLOURS = new Map(Object.entries(COLOURS).map(([letter, colour]) => [colour, SHINY[letter]]));

/** A part of the large drawing, `scale` times its size. */
function drawn([x0, y0, w, h], scale) {
  const at = (x, y) =>
    x < 0 || y < 0 || x >= w || y >= h
      ? BACKGROUND
      : SHEET.data
          .subarray(((y0 + y) * SHEET.width + x0 + x) * 4)
          .subarray(0, 3)
          .join();
  const small = drawSmall({
    w,
    h,
    scale,
    colourAt: (x, y) => (at(x, y) === BACKGROUND ? undefined : at(x, y)),
    isEdge: (x, y) => at(x, y) === LINE,
    lineWeight: LINE_WEIGHT,
  });
  return small;
}

const inShiny = (img) => {
  const out = { ...img, data: Uint8Array.from(img.data) };
  for (let o = 0; o < out.data.length; o += 4) {
    const to = out.data[o + 3] && SHINY_COLOURS.get(out.data.subarray(o, o + 3).join());
    if (to) out.data.set(to, o);
  }
  return out;
};

/** Breathing: its head sinks and comes up again, its feet stay (Black and White's sprites do so). */
function card() {
  const still = drawn(DRAWING, 0.5), NECK = 54, FEET = 88; // prettier-ignore
  const sunk = (img, by) => {
    const out = new Uint8Array(img.data.length), line = img.width * 4; // prettier-ignore
    for (let y = by; y < img.height; y++) {
      const from = y < NECK + by ? y - by : y < FEET ? Math.round(NECK + ((y - NECK - by) * (FEET - NECK)) / (FEET - NECK - by)) : y;
      out.set(img.data.subarray(from * line, (from + 1) * line), y * line);
    }
    return out;
  };
  const LOOP = [[0, 420], [1, 160], [2, 420], [1, 160]]; // prettier-ignore
  for (const [img, folder] of [[still, 'cards'], [inShiny(still), 'cards/shiny']]) // prettier-ignore
    writeGif(path.join(PUBLIC, 'assets', folder, '1032.gif'), { w: img.width, h: img.height, frames: LOOP.map(([by, ms]) => ({ data: sunk(img, by), ms })) }); // prettier-ignore
}

card();
