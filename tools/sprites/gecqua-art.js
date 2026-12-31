// Gecqua's portraits and its card's picture, out of the large drawing on XxAlexsmashxX's sheet (by FelixBl0bDev; gecqua.js says more):
// SpriteCollab and Pokémon Showdown have none of it (checked 2026-12-31).
//   public/assets/portraits/1032_<Face>.png       its head, 40 px, before the backdrop SpriteCollab gives each face; the drawing has one
//                                                 look only: its lids are drawn lower for Determined and shut for Pain
//   public/assets/cards/1032.gif                  all of it, half as large, breathing
// and the shiny ones of both (its colours: gecqua.js).
//
// Run from the repository root: node tools/sprites/gecqua-art.js   (it writes them again each time)
const fs = require('node:fs');
const path = require('node:path');
const { readPng, writePng } = require('./png');
const { writeGif } = require('./gif');
const { drawSmall, smashSheet, ROOT } = require('./smash-poses');
const { SHINY } = require('./gecqua');

const PUBLIC = path.join(ROOT, 'public');
const SHEET = smashSheet('gecqua_sprite_sheet_credits_desc_by_xxalexsmashxx_dlns2bo.png');
const BACKGROUND = '28,97,157';
const LINE = '0,0,0';
const DRAWING = [1024, 36, 214, 224]; // x, y, w, h on the sheet
const HEAD = [1050, 30, 144, 144]; // what a portrait shows
const SIZE = 40;
const LINE_WEIGHT = 0.9; // how much a pixel of a line counts as the drawing is made smaller

const COLOURS = {
  '#': LINE, H: '40,155,240', B: '13,112,185', D: '0,70,139', L: '134,201,217', g: '51,112,140', P: '196,130,171', k: '42,48,48', W: '251,255,255',
  w: '189,225,234', l: '130,199,215', G: '40,103,131', m: '125,194,210',
}; // prettier-ignore
const SHINY_COLOURS = new Map(Object.entries(SHINY).map(([letter, colour]) => [COLOURS[letter], colour]));
/** What a face changes in the portrait, rows of letters from [x, y]; '.': as it was. */
const FACES = {
  Normal: [],
  Determined: [
    [6, 16, ['##gLLLLLLLLLLLL', '#kk###gLLLLLLLL', 'HkkkkW###gLLLLL', 'D#kkk#WWk###gLL', 'H#kkP#W#kkkk##B']],
    [31, 16, ['LLLLL##k#', 'LLLL##kk#', 'LLL#Wkk#', 'gL#WWkk##', 'BB##WPPk#']],
  ],
  Pain: [
    [6, 16, ['gLLLLLLLLLLLLLL', '#gLLLLLLLLLLLLLL', '#gLLLLLLLLLLLLLL', 'D#gLLLLLLLLLLLL#', 'D##ggLLLLLLLL##B', 'DDD###ggggg###BB', 'DDDDDD######BBBB', 'DDDDDDDDDDDDBBBB', 'DDDDDDDDDDDBBBBB', 'DDDDDDDDDDDBBB']],
    [31, 16, ['LLLLLLL##', 'LLLLLLL##', 'LLLLLLL#', '#LLLLLL##', 'B##LLL###', 'BBB###D##', 'BBBBDDD#', 'BBBBDD#', 'BBBBB##']],
    [8, 8, ['.W', '.W', 'WWW', 'WwW', '.w']],
  ],
}; // prettier-ignore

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

/** SpriteCollab's backdrop of a face, of the commonest kind: rows of a pattern 4 px wide, read near the sides, where few heads reach. */
function backdropOf(face) {
  const folder = path.join(PUBLIC, 'assets/portraits');
  const all = fs.readdirSync(folder).filter((file) => new RegExp(`^\\d{4}_${face}\\.png$`).test(file) && !file.startsWith('1032')).map((file) => readPng(path.join(folder, file))).filter((img) => img.width === SIZE); // prettier-ignore
  const most = (values) => {
    const times = new Map();
    for (const value of values) times.set(value, (times.get(value) || 0) + 1);
    return [...times].sort((a, b) => b[1] - a[1])[0][0];
  };
  const at = (img, i) => img.data.subarray(i * 4, i * 4 + 4).join(), first = most(all.map((img) => at(img, 0))); // prettier-ignore
  const same = all.filter((img) => at(img, 0) === first);
  const row = (y) => [0, 1, 2, 3].map((x) => most(same.flatMap((img) => [0, 4, 32, 36].map((side) => at(img, y * SIZE + side + x)))));
  const rows = Array.from({ length: SIZE }, (_, y) => row(y).map((colour) => colour.split(',').map(Number)));
  return Array.from({ length: SIZE * SIZE }, (_, i) => rows[(i / SIZE) | 0][i % 4]);
}

function portraits() {
  const head = drawn(HEAD, SIZE / HEAD[2]); // (1 px round it)
  for (const [face, changes] of Object.entries(FACES)) {
    const own = { width: SIZE, height: SIZE, data: new Uint8Array(SIZE * SIZE * 4) };
    for (let y = 0; y < SIZE; y++)
      own.data.set(head.data.subarray(((y + 1) * head.width + 1) * 4, ((y + 1) * head.width + 1 + SIZE) * 4), y * SIZE * 4);
    for (const [x0, y0, rows] of changes)
      rows.forEach((row, y) =>
        [...row].forEach(
          (letter, x) => letter !== '.' && own.data.set([...COLOURS[letter].split(',').map(Number), 255], ((y0 + y) * SIZE + x0 + x) * 4),
        ),
      );
    const backdrop = backdropOf(face);
    for (const [img, folder] of [
      [own, 'assets/portraits'],
      [inShiny(own), 'baked2/shiny/portraits'],
    ]) {
      // prettier-ignore
      backdrop.forEach((colour, i) => img.data[i * 4 + 3] || img.data.set(colour, i * 4));
      writePng(path.join(PUBLIC, folder, `1032_${face}.png`), img);
    }
  }
}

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

portraits();
card();
