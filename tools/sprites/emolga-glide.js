// Draws Emolga (0587) gliding, its arms out and its membranes taut: none of its sheets shows that. Makes its Hover, two frames: Idle's
// with the membranes half open, then the same head, tail and feet with the membranes drawn below in the sheet's own colours.
//
//   assets/sprites/0587/Hover-Anim / -Offsets / -Shadow.png, AnimData.xml, baked2/0587/Hover.png and its markers in baked2/0587.json,
//   and the entries in assets/sprites/anims.json and adventure/anims.json
//
// Run from the repository root: node tools/sprites/emolga-glide.js && node tools/sprites/shiny-sheets.js 0587 Hover
const path = require('node:path');
const { readPng, writePng } = require('./png');
const { ROWS, blankSheet, readMarkers, markerGrid, bakeSheet, editJson, editJsonEntry, addToAnimData } = require('./sheets');

const DEX = '0587';
const IDLE = { w: 32, h: 48, col: 2 };
const PAD = 4; // more room on the left and right than in Idle
const HOVER = { w: IDLE.w + PAD * 2, h: IDLE.h, durations: [5, 5], rush: null, hit: null, ret: null, file: 'Hover-Anim.png' };
const PUBLIC = path.resolve(__dirname, '..', '..', 'public');
const sprites = (file) => path.join(PUBLIC, 'assets/sprites', DEX, file);

const COLOURS = {
  K: [0, 0, 0],
  D: [65, 65, 65],
  G: [104, 104, 104],
  Y: [200, 200, 200],
  y: [255, 255, 255],
  W: [213, 164, 49],
  w: [240, 216, 88],
};
const MARKER_COLOURS = { center: [0, 255, 0], lh: [255, 0, 0], rh: [0, 0, 255], head: [0, 0, 0] };

/** By direction, Down to Up (the ones facing left are mirrored): what takes the place of Idle's lines from `top` down, and the hands. */
const GLIDE = [
  {
    top: 14,
    hands: [
      [3, 15],
      [28, 15],
    ],
    lines: `
..KK......KWwyyGyywWKGGDK...KK..
.KyYK....KGKWYyyyYWKGKGGDK.KYyK.
.KYGGKKKKGDKKDDDKKDGKKKKKKKGGYK.
..KWDGGGGDDKGYYYGKDDGGGGGDWK....
..KwwWWDDWWKKYyyYKKWWDDWWwwK....
...KwwwwwwwwGyyyyyGwwwwwwwwK....
....KKwwwwwwKYyyyYKwwwwwwKK.....
......KKwwwWYGKKKGYWwwwKK.......
........KKWKYyK.KyYKWKK.........
..........KKKK...KKKK...........`,
  },
  {
    top: 12,
    hands: [
      [2, 19],
      [27, 13],
    ],
    lines: `
..KKDGGDK....KwDYyGyYyyK...KK...
....KDGGDK..KDGYyyyyyyKK..KYyK..
...KDGGGGDK.KDGyyKyyyGyKKKGGYK..
....KKDGGDK.KDYywDKyyyKGGGDWK...
....KDGGGK...KGWwwyyYKDDDWwK....
.....KKDGKKKKYKDWYYKKWWwwwK.....
..KK.KKKKGGDyyyYKKKYGwwwwK......
.KyYKGGGGDDWWKYyyYYGwwwKK.......
.KYGGGDDWWwwGYyyyyYKWKK.........
..KWwWWwwwwwKYYyyYGKK...........
...KKwwwwwwWYGKKKYK.............
.....KKKwwWKyK...K..............
........KKKKK...................`,
  },
  {
    top: 14,
    hands: [
      [3, 18],
      [25, 15],
    ],
    lines: `
....KDGGGGDKKDGYywGKyyK.KK......
.....KKDGGDK.KDYWwwyyK.KYyK.....
.....KDGGGK..KKKYWYYKKKGGYK.....
...KK.KKDGKKKGyYKDDKYGGDWK......
..KyYKKKGGGGDDKYyyYKWDWwK.......
..KYGGGGDDDWWWGYyyyyGwwwK.......
...KWDDWWwwwwwKYYyyGWwwK........
....KwwwwwwwWWYKGYGKKKK.........
.....KKKwwwWKKyK.KYK............
........KKKK.KK...K.............`,
  },
  {
    top: 17,
    hands: [
      [3, 19],
      [29, 21],
    ],
    lines: `
.......KDGGGKDKDDGGDDGK.........
...KK...KKDGKGDKKDDDDKKK........
..KyYKKKKKKKGKGGDKKKDGGGKKK.....
..KYGGGGGGGKKWDGGGGGGGGGGGGKKK..
...KDGGGGGGDKKKGGGGGGGGGGGGGYyK.
....KKDDGGGGDDDGGGGGGGGGGGGDKYK.
......KKDDGDKYKDDGGDGGGGDDDKKK..
........KKKKKK.KKDDDDGDDKKK.....
.................KYKKKKK........
..................K.............`,
  },
  {
    top: 15,
    hands: [
      [2, 16],
      [28, 16],
    ],
    lines: `
..KK...KDGGGGDKGGGGDDK......KK..
.KyYK...KKDGGDKGGDDDK......KYyK.
.KYGGKKKKDGGGKDDDDDKDKKKKKKGGYK.
..KDGGGGKKKDGKDDDKKDGGGGGGGDK...
..KDGGGGGGGKKGKGGGDGGGGGGGGDK...
...KDGGGGGGGGKWKGGGGGGGGGGDK....
....KKDGGGGGGGKDDGGGGGGGDKK.....
......KKDDGGDDDDDDDGGDDKK.......
........KKDDGYYYYYGDDKK.........
..........KKKyKKKKKyKKK.........
.............K.....K............`,
  },
];

const idle = {
  anim: readPng(sprites('Idle-Anim.png')),
  offsets: readPng(sprites('Idle-Offsets.png')),
  shadow: readPng(sprites('Idle-Shadow.png')),
};
const blank = () => blankSheet(HOVER.w * HOVER.durations.length, HOVER.h * ROWS);
const hover = { anim: blank(), offsets: blank(), shadow: blank() };

for (let row = 0; row < ROWS; row++) {
  const put = (sheet, frame, x, y, rgb) =>
    sheet.data.set([...rgb, 255], ((row * HOVER.h + y) * sheet.width + frame * HOVER.w + PAD + x) * 4);
  /** Copies Idle's lines above `end` of one of its sheets. */
  const copy = (name, frame, end = IDLE.h) => {
    for (let y = 0; y < end; y++)
      for (let x = 0; x < IDLE.w; x++) {
        const o = ((row * IDLE.h + y) * idle[name].width + IDLE.col * IDLE.w + x) * 4;
        if (idle[name].data[o + 3]) put(hover[name], frame, x, y, idle[name].data.subarray(o, o + 3));
      }
  };
  for (const name of ['anim', 'offsets', 'shadow']) copy(name, 0);

  const view = row > ROWS / 2 ? ROWS - row : row;
  const { top, hands, lines } = GLIDE[view];
  const markers = readMarkers(idle.offsets, IDLE.w, IDLE.h, IDLE.col, row);
  const drawnAt = readMarkers(idle.offsets, IDLE.w, IDLE.h, IDLE.col, view).center.x;
  const place = (x) => (view === row ? x : markers.center.x + drawnAt - x); // the mirror image, round the body's middle
  copy('anim', 1, top);
  copy('shadow', 1);
  lines
    .trim()
    .split('\n')
    .forEach((line, i) => [...line].forEach((c, x) => c !== '.' && put(hover.anim, 1, place(x), top + i, COLOURS[c])));
  const [left, right] = hands.map(([x, y]) => ({ x: place(x), y })).sort((a, b) => a.x - b.x);
  const isLeftFirst = markers.lh.x < markers.rh.x;
  const glide = { ...markers, lh: isLeftFirst ? left : right, rh: isLeftFirst ? right : left };
  for (const [key, rgb] of Object.entries(MARKER_COLOURS)) put(hover.offsets, 1, glide[key].x, glide[key].y, rgb);
}

writePng(sprites('Hover-Anim.png'), hover.anim);
writePng(sprites('Hover-Offsets.png'), hover.offsets);
writePng(sprites('Hover-Shadow.png'), hover.shadow);
writePng(path.join(PUBLIC, 'baked2', DEX, 'Hover.png'), bakeSheet(hover.anim, HOVER.w, HOVER.h));
editJson(path.join(PUBLIC, 'baked2', `${DEX}.json`), (all) => {
  all.Hover = { offs: markerGrid(hover.offsets, HOVER.w, HOVER.h), shad: markerGrid(hover.shadow, HOVER.w, HOVER.h) };
});
addToAnimData(sprites('AnimData.xml'), 'Hover', HOVER);
for (const table of ['assets/sprites/anims.json', 'adventure/anims.json'])
  editJsonEntry(path.join(PUBLIC, table), DEX, (entry) => (entry.anims.Hover = HOVER));
