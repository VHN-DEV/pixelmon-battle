// Room furniture drawn in code, in the hand of the badges, the item pictures and the Bicycle (web/adventure/pixart.js: layers of
// shapes, lit from the top left, inked round the outside). The blind judges, 2026-12-06: a flat pink box for a sofa, a "vector"
// stove and fridge, rooms named Bath House, Bell Tower and Ice Studio with nothing of a bath, a bell or ice in them, and Centers
// with no healing machine. Each piece here is one object, bottom-centre on its footprint (web/adventure/paint.js furnSprite).
// Original designs: the healing machine is a tray of glass capsules under a lamp, no ball emblem.
// Sized to the people who use them (Sondre, 2026-12-06: the kit's bed, TV and table dwarfed the player, who is 16 wide and 22 tall):
// a bed is a little longer than a person and one and a half wide, a table comes to the waist, a shelf to just over the head.
//   roomPixels(kind, tone) -> { w, h, data } | null   tone: a ramp name, for the pieces a town colours its own way (TOWN_TONE)
//   (plain arithmetic: Node can look at a piece without a browser)
import { circle, ell, poly, any, all, not, bar, box, ring, render } from './pixart.js';
// the colour ramps a piece is drawn in: [glint, light, mid, dark] by name (pixart.js render)
const RAMPS = {
  wood: ['#e6c08e', '#b98a55', '#8a5f36', '#553820'],
  dark: ['#a98a6c', '#7a5a40', '#553a28', '#33221a'],
  pale: ['#fff6e0', '#ecd9b0', '#cdb382', '#9a8056'],
  red: ['#ffd2c6', '#e88a78', '#c45c52', '#8a3640'],
  rose: ['#fff0ea', '#f6b4a4', '#de8072', '#a84c4c'],
  blue: ['#e0f0ff', '#8cb8ec', '#5a86c8', '#345088'],
  teal: ['#e2fbf4', '#8fd8c8', '#52a89c', '#2c6c6c'],
  green: ['#e4f6c0', '#9ccc68', '#62983c', '#365c24'],
  white: ['#ffffff', '#f2f4f8', '#cfd6e0', '#8f9aac'],
  steel: ['#ffffff', '#dfe6ee', '#9aa6b6', '#586474'],
  iron: ['#b8c0cc', '#7c8696', '#525c6c', '#2c3340'],
  black: ['#6a7080', '#3c4250', '#262a36', '#14161e'],
  stone: ['#f0ece2', '#c9c2b4', '#9c9486', '#6a6458'],
  slate: ['#d6dce8', '#9aa4b8', '#6c768c', '#444c60'],
  gold: ['#fff6c0', '#ffd75a', '#d99a22', '#8a5a10'],
  brass: ['#fff2b8', '#e8c060', '#b88a2c', '#735014'],
  water: ['#f2fcff', '#a8e0f4', '#62b8e0', '#3a84b8'],
  ice: ['#ffffff', '#d8f2ff', '#a0d4f0', '#6a9cc8'],
  flame: ['#fff8d0', '#ffd24a', '#f08a28', '#b84a18'],
  glass: ['#ffffff', '#c8f0f0', '#84ccd4', '#4a8c9c'],
  lamp: ['#ffffff', '#c8ffd8', '#6ee09a', '#2c9c64'],
  cloth: ['#ffffff', '#f4ecdc', '#d8ccb4', '#a09478'],
  leaf: ['#d8f0a0', '#84c050', '#4c8c34', '#2a5a24'],
  clay: ['#f0b890', '#d08858', '#a86038', '#6c3a22'],
  spring: ['#f8fffb', '#d2f4e6', '#9cdcd0', '#62aeae'],
  moss: ['#dff0c4', '#a8c488', '#78986a', '#4c6c52'],
  ink: ['#5a5f7c', '#3a3f5c', '#262a44', '#161830'],
  paper: ['#ffffff', '#f6f0e0', '#dcd2b8', '#a89c80'],
  pink: ['#fff0f6', '#f8b8d0', '#e080a8', '#a84c78'],
};
// a piece is drawn in its own pixels, (0, 0) its top left: B a box by corner and size, E an ellipse, C a circle, L a line, G a polygon
// makePiece(w, h, drawLayers) -> (tone) -> [w, h, layers, glint 0]: drawLayers(helpers, tone) gives the layers
const makePiece = (w, h, drawLayers) => (tone) => {
  const X = -(w - 1) / 2,
    Y = -(h - 1) / 2;
  return [
    w,
    h,
    drawLayers(
      {
        B: (x, y, boxWidth, boxHeight) => box(X + x, Y + y, X + x + boxWidth - 1, Y + y + boxHeight - 1),
        E: (cx, cy, radiusX, radiusY) => ell(X + cx, Y + cy, radiusX, radiusY),
        C: (cx, cy, radius) => circle(X + cx, Y + cy, radius),
        L: (x0, y0, x1, y1, radius = 0.5) => bar(X + x0, Y + y0, X + x1, Y + y1, radius),
        G: (points) => poly(points.map(([x, y]) => [X + x, Y + y])),
      },
      tone,
    ),
    0,
  ];
};
const BOOKS = ['red', 'blue', 'green', 'gold', 'teal', 'pink', 'paper'],
  GOODS = ['teal', 'pink', 'gold', 'blue', 'rose', 'green'];
const bed = (cover) =>
  makePiece(24, 38, ({ B }) => [
    [B(0, 3, 24, 34), 'wood'],
    [B(2, 6, 20, 28), 'cloth'],
    [B(5, 7, 14, 7), 'white'],
    [B(2, 16, 20, 18), cover],
    [B(2, 16, 20, 3), 'cloth'],
    [B(0, 33, 24, 5), 'wood'],
    [B(0, 0, 24, 6), 'wood'],
    [B(3, 2, 18, 2), 'dark'],
  ]);
// (a shelf unit three boards high: what stands on the boards is `fill`: books, or a shop's jars and boxes)
const shelves = (frame, fill) =>
  makePiece(28, 30, ({ B }) => {
    const layers = [
      [B(0, 0, 28, 30), frame],
      [any(B(2, 2, 24, 7), B(2, 11, 24, 7), B(2, 20, 24, 7)), 'ink'],
    ];
    [3, 12, 21].forEach((y, row) => {
      let x = 3,
        item = row * 3;
      while (x < 24) {
        const width = fill === 'books' ? 2 + ((item * 7 + row) % 2) : 4,
          gap = fill === 'books' ? (item % 5 === 4 ? 2 : 0) : 1,
          shortBy = (item * 5 + row) % 3 === 0 ? 1 : 0;
        if (x + width > 25) break;
        if (fill === 'books') layers.push([B(x, y + shortBy, width, 6 - shortBy), BOOKS[(item * 3 + row * 2) % BOOKS.length]]);
        else {
          const tallBy = item % 2;
          layers.push([B(x, y + 2 - tallBy, width, 4 + tallBy), GOODS[(item + row * 2) % GOODS.length]]);
          if (tallBy) layers.push([B(x + 1, y, width - 2, 1), 'white']);
        }
        x += width + gap;
        item++;
      }
    });
    return layers;
  });
const PIECES = {
  // a two-seat sofa: a rounded back, two arms, two cushions, short wooden feet
  sofa: makePiece(30, 22, ({ B }) => [
    [any(B(3, 19, 2, 3), B(25, 19, 2, 3)), 'dark'],
    [any(B(2, 3, 26, 13), B(4, 1, 22, 3)), 'red'],
    [B(3, 15, 24, 4), 'red'],
    [any(B(4, 9, 11, 7), B(16, 9, 10, 7)), 'rose'],
    [any(B(0, 7, 4, 13), B(26, 7, 4, 13)), 'red'],
    [any(B(0, 7, 4, 2), B(26, 7, 4, 2)), 'rose'],
  ]),
  bed: bed('blue'),
  bed_wren: bed('teal'),
  bed_post: bed('red'),
  cot: bed('white'),
  // a television on a low stand
  tv: makePiece(22, 24, ({ B }) => [
    [any(B(1, 21, 3, 3), B(18, 21, 3, 3)), 'dark'],
    [B(0, 14, 22, 8), 'wood'],
    [B(2, 16, 18, 3), 'ink'],
    [B(3, 1, 16, 13), 'black'],
    [B(5, 3, 10, 8), 'slate'],
    [B(6, 4, 3, 1), 'white'],
    [any(B(16, 4, 2, 1), B(16, 7, 2, 1)), 'steel'],
  ]),
  // a table laid for tea: a cloth, a pot, two cups
  table: makePiece(30, 20, ({ B, E, C, L, G }) => [
    [any(B(2, 12, 3, 8), B(25, 12, 3, 8)), 'dark'],
    [B(1, 11, 28, 3), 'dark'],
    [B(0, 2, 30, 10), 'wood'],
    [
      G([
        [8, 7],
        [15, 3.5],
        [22, 7],
        [15, 10.5],
      ]),
      'cloth',
    ],
    [any(E(15, 6.5, 2.6, 2.1), L(17, 6, 19, 5, 0.5)), 'white'],
    [C(15, 5, 0.6), 'blue'],
    [any(B(5, 6, 2, 2), B(23, 7, 2, 2)), 'white'],
  ]),
  // a plain work table (the mill, the big house)
  table_mill: makePiece(30, 20, ({ B }) => [
    [any(B(2, 12, 3, 8), B(25, 12, 3, 8)), 'dark'],
    [B(1, 11, 28, 3), 'dark'],
    [B(0, 2, 30, 10), 'wood'],
    [B(6, 4, 7, 5), 'paper'],
    [B(19, 5, 4, 3), 'gold'],
  ]),
  shelf: shelves('wood', 'books'),
  shelf_store: shelves('pale', 'goods'),
  // the bike shop's rack: helmets on top, boxed parts, tyres at the bottom (no potion bottles in a bike shop: the blind judges, 2026-12-06)
  shelf_bike: makePiece(28, 30, ({ B, C }) => {
    const layers = [
      [B(0, 0, 28, 30), 'iron'],
      [any(B(2, 2, 24, 7), B(2, 11, 24, 7), B(2, 20, 24, 7)), 'ink'],
    ];
    [
      [6, 'red'],
      [14, 'blue'],
      [22, 'gold'],
    ].forEach(([x, ramp]) => {
      layers.push([all(C(x, 8.5, 4.2), B(x - 4, 3, 8, 6)), ramp]);
    });
    [
      [3, 5, 'pale'],
      [9, 4, 'clay'],
      [14, 6, 'pale'],
      [21, 4, 'teal'],
    ].forEach(([x, width, ramp]) => layers.push([B(x, 13, width, 5), ramp]));
    for (const x of [7, 14, 21]) layers.push([all(C(x, 23.5, 3.4), not(C(x, 23.5, 1.5))), 'slate']);
    return layers;
  }),
  // a low display case: wares on top, panelled front
  shelfl: makePiece(40, 18, ({ B }) => {
    const layers = [
      [B(0, 6, 40, 12), 'wood'],
      [any(B(3, 10, 15, 6), B(22, 10, 15, 6)), 'dark'],
      [B(0, 4, 40, 3), 'pale'],
    ];
    for (let i = 0; i < 6; i++) {
      layers.push([B(4 + i * 6, 1 - (i % 2), 3, 4 + (i % 2)), GOODS[i % GOODS.length]]);
      if (i % 2) layers.push([B(5 + i * 6, 0, 1, 1), 'white']);
    }
    return layers;
  }),
  // the bike shop's case: tyres and bells
  shelfl_bike: makePiece(40, 18, ({ B, C }) => {
    const layers = [
      [B(0, 6, 40, 12), 'wood'],
      [any(B(3, 10, 15, 6), B(22, 10, 15, 6)), 'dark'],
      [B(0, 4, 40, 3), 'red'],
    ];
    for (const x of [6, 16, 26]) layers.push([all(C(x, 1.5, 3.2), not(C(x, 1.5, 1.6))), 'black']);
    layers.push([any(C(33, 2.5, 1.8), C(37, 2.8, 1.5)), 'brass']);
    return layers;
  }),
  // a potted plant
  plant: makePiece(12, 20, ({ B, E, G }) => [
    [
      G([
        [3, 13],
        [9, 13],
        [8, 20],
        [4, 20],
      ]),
      'clay',
    ],
    [B(2, 12, 8, 2), 'clay'],
    [E(6, 6.5, 5, 6), 'leaf'],
    [any(E(3.5, 5, 1.8, 2.6), E(8.5, 8, 1.8, 2.4), E(6, 2.5, 1.6, 1.8)), 'green'],
  ]),
  // a bench with two cushions (a Center's waiting bench: the town's colour)
  bench: makePiece(40, 14, ({ B }, tone) => [
    [any(B(3, 10, 2, 4), B(35, 10, 2, 4)), 'dark'],
    [B(0, 4, 40, 7), 'wood'],
    [any(B(2, 2, 17, 6), B(21, 2, 17, 6)), tone || 'teal'],
  ]),
  // a dining table, two chairs behind it, set for two
  dining: makePiece(34, 26, ({ B, E }) => [
    [any(B(5, 0, 8, 10), B(21, 0, 8, 10)), 'wood'],
    [any(B(7, 2, 4, 5), B(23, 2, 4, 5)), 'dark'],
    [any(B(2, 19, 3, 7), B(29, 19, 3, 7)), 'dark'],
    [B(1, 17, 32, 3), 'dark'],
    [B(0, 8, 34, 10), 'wood'],
    [any(E(8.5, 12.5, 3, 2), E(25.5, 12.5, 3, 2)), 'white'],
    [E(17, 12.5, 2.6, 1.8), 'red'],
  ]),
  // a stone fireplace: a mantel, a fire on two logs
  fireplace: makePiece(30, 32, ({ B, E, C, L, G }) => [
    [B(0, 4, 30, 28), 'stone'],
    [any(B(7, 16, 16, 16), E(15, 16, 8, 5)), 'black'],
    [L(10, 29.5, 20, 29.5, 1.2), 'dark'],
    [
      G([
        [10, 30],
        [12, 23],
        [14, 26],
        [16, 19],
        [18, 25],
        [20, 22],
        [21, 30],
      ]),
      'flame',
    ],
    [E(15.5, 27, 2, 2.6), 'gold'],
    [B(0, 1, 30, 4), 'wood'],
    [any(B(4, 0, 3, 2), C(24, 0.5, 1.2)), 'brass'],
  ]),
  // a kitchen: a fridge, a stove with an oven
  fridge: makePiece(14, 28, ({ B }) => [
    [B(0, 0, 14, 28), 'white'],
    [B(0, 10, 14, 1), 'steel'],
    [any(B(11, 4, 1, 4), B(11, 13, 1, 6)), 'iron'],
  ]),
  stove: makePiece(20, 22, ({ B, C }) => [
    [B(0, 5, 20, 17), 'white'],
    [B(0, 0, 20, 3), 'steel'],
    [B(0, 2, 20, 5), 'black'],
    [any(C(5, 4, 1.6), C(14.5, 4, 1.6)), 'iron'],
    [B(3, 11, 14, 9), 'steel'],
    [B(5, 13, 10, 4), 'black'],
    [any(C(4, 8.5, 0.8), C(8, 8.5, 0.8), C(12, 8.5, 0.8), C(16, 8.5, 0.8)), 'red'],
  ]),
  // a vase of flowers
  vase: makePiece(10, 16, ({ B, E, C, L }) => [
    [any(L(5, 6, 3, 3, 0.4), L(5, 6, 7, 2, 0.4)), 'leaf'],
    [any(E(5, 11.5, 3.4, 4), B(4, 6, 3, 3)), 'pink'],
    [C(3, 2.5, 1.6), 'gold'],
    [C(7, 2, 1.6), 'red'],
    [C(5, 4.5, 1.3), 'white'],
  ]),
  // a Center's desk (the town's colour along its top, a heart on its front) and its healing machine: a tray of glass capsules under a lamp
  counter_healing: makePiece(72, 24, ({ B, C, G }, tone) => [
    [B(0, 6, 72, 18), 'white'],
    [any(B(4, 12, 18, 9), B(50, 12, 18, 9)), 'pale'],
    [B(27, 12, 18, 9), 'pale'],
    [
      any(
        C(34.4, 15.2, 1.9),
        C(37.6, 15.2, 1.9),
        G([
          [32.4, 15.6],
          [39.6, 15.6],
          [36, 20],
        ]),
      ),
      'rose',
    ],
    [B(0, 4, 72, 4), tone || 'teal'],
    [any(B(8, 1, 6, 4), B(9, 0, 4, 1)), 'paper'],
    [C(60, 3, 1.6), 'gold'],
  ]),
  healer: makePiece(26, 28, ({ B, C }) => [
    [B(0, 14, 26, 14), 'steel'],
    [any(B(1, 0, 2, 14), B(23, 0, 2, 14)), 'iron'],
    [B(1, 0, 24, 3), 'iron'],
    [B(4, 2, 18, 2), 'lamp'],
    [B(2, 11, 22, 5), 'slate'],
    [any(C(7, 9.5, 2.8), C(13, 9.5, 2.8), C(19, 9.5, 2.8)), 'glass'],
    [any(C(7, 10, 1.1), C(13, 10, 1.1), C(19, 10, 1.1)), 'lamp'],
    [B(15, 19, 8, 5), 'glass'],
    [B(3, 20, 4, 2), 'lamp'],
    [B(9, 20, 4, 2), 'gold'],
  ]),
  // a shop's counter: the town's colour along its top, a till, a few wares
  counter_store: makePiece(56, 22, ({ B }, tone) => [
    [B(0, 6, 56, 16), 'wood'],
    [any(B(4, 12, 14, 8), B(21, 12, 14, 8), B(38, 12, 14, 8)), 'dark'],
    [B(0, 4, 56, 4), tone || 'pale'],
    [B(41, 0, 10, 5), 'steel'],
    [B(43, 1, 4, 2), 'glass'],
    [B(6, 0, 2, 5), 'teal'],
    [B(10, 1, 2, 4), 'pink'],
    [B(14, 2, 3, 3), 'gold'],
  ]),
  counter_bike: makePiece(56, 22, ({ B, C }) => [
    [B(0, 6, 56, 16), 'wood'],
    [any(B(4, 12, 14, 8), B(21, 12, 14, 8), B(38, 12, 14, 8)), 'dark'],
    [B(0, 4, 56, 4), 'red'],
    [B(41, 0, 10, 5), 'steel'],
    [B(43, 1, 4, 2), 'glass'],
    [all(C(11, 2, 3.2), not(C(11, 2, 1.8))), 'black'],
  ]),
  // a storage terminal: a screen on a desk
  pc: makePiece(16, 26, ({ B, C }) => [
    [B(0, 14, 16, 12), 'steel'],
    [B(3, 19, 10, 2), 'iron'],
    [C(12.5, 23, 0.8), 'lamp'],
    [B(1, 12, 14, 3), 'slate'],
    [B(1, 0, 14, 12), 'white'],
    [B(3, 2, 10, 7), 'glass'],
    [B(4, 4, 5, 1), 'lamp'],
  ]),
  // the lab's table: three glass capsules on metal bases, each with its own light (an original design, not Poké Balls)
  balltable: makePiece(38, 22, ({ B, E, C }) => {
    const layers = [
      [any(B(2, 14, 3, 8), B(33, 14, 3, 8)), 'iron'],
      [B(0, 8, 38, 7), 'steel'],
      [B(3, 9, 32, 3), 'slate'],
    ];
    ['flame', 'water', 'leaf'].forEach((ramp, i) => {
      layers.push([B(5 + i * 11, 7, 6, 2), 'iron'], [E(7.5 + i * 11, 4.2, 3, 3.6), 'glass'], [E(7.5 + i * 11, 4.7, 2.1, 2.6), ramp]);
    });
    return layers;
  }),
  // the Bath House: a stone-rimmed pool of hot water, a stool and bucket
  // (the Bath House's pool is a hot spring: milky warm water in a ring of boulders, steam lying on it, one flat stone to step in from.
  //  The blind judges, 2026-12-06 round 4: "a flat rectangle of cool blue with white streaks, like a swimming pool")
  bath: makePiece(62, 40, ({ B, E, L }) => {
    const rocks = [],
      rockCount = 17;
    // the boulders round a squarish ring, none at the near side's middle (where the flat stone to step in from lies)
    for (let k = 0; k < rockCount; k++) {
      const angle = (k / rockCount) * Math.PI * 2 + 0.2,
        ringX = Math.abs(Math.cos(angle)) ** 0.7 * Math.sign(Math.cos(angle)),
        ringY = Math.abs(Math.sin(angle)) ** 0.7 * Math.sign(Math.sin(angle));
      if (ringY > 0.9 && Math.abs(ringX) < 0.3) continue;
      rocks.push([
        E(31 + ringX * 26, 19.5 + ringY * 15, 4.6 + ((k * 7) % 3) * 0.8, 3.4 + ((k * 5) % 3) * 0.6),
        k % 3 === 0 ? 'slate' : k % 3 === 1 ? 'stone' : 'moss',
      ]);
    }
    return [
      [any(B(5, 2, 52, 36), B(2, 5, 58, 30)), 'slate'],
      [any(B(8, 5, 46, 30), B(5, 8, 52, 24)), 'spring'],
      [any(E(20, 14, 7, 2.2), E(40, 24, 8, 2.4), E(27, 27, 5, 1.6), E(44, 12, 5, 1.6)), 'white'],
      [any(L(18, 13.5, 23, 13.5, 0.4), L(37, 23.5, 44, 23.5, 0.4)), 'spring'],
      ...rocks,
      [B(25, 33, 12, 7), 'stone'],
      [B(27, 35, 8, 1), 'slate'],
    ];
  }),
  bucket: makePiece(12, 12, ({ B, G, L }) => [
    [
      G([
        [1, 3],
        [10, 3],
        [9, 11.5],
        [2, 11.5],
      ]),
      'wood',
    ],
    [B(1, 5, 10, 1), 'iron'],
    [B(2, 2, 8, 2), 'water'],
    [L(8, 3, 11, 0, 0.4), 'wood'],
  ]),
  // the Bell Tower: a bell in its frame, the rope hanging
  bell: makePiece(28, 44, ({ B, C, L, G }) => [
    [B(0, 41, 28, 3), 'dark'],
    [any(B(1, 4, 3, 38), B(24, 4, 3, 38)), 'wood'],
    [L(14, 30, 14, 40, 0.5), 'cloth'],
    [C(14, 30.5, 1.7), 'iron'],
    [
      G([
        [9.5, 9],
        [18.5, 9],
        [20.5, 22],
        [24, 28.5],
        [4, 28.5],
        [7.5, 22],
      ]),
      'brass',
    ],
    [B(8, 14, 12, 1), 'gold'],
    [B(12, 6, 4, 4), 'iron'],
    [B(0, 2, 28, 4), 'wood'],
  ]),
  // the Ice Studio: a block of ice half carved, on a stand; the carver's bench
  icework: makePiece(22, 30, ({ B, G }) => [
    [B(2, 24, 18, 6), 'wood'],
    [
      G([
        [5, 24.5],
        [4, 10],
        [9, 2],
        [14, 3],
        [18, 11],
        [17, 24.5],
      ]),
      'ice',
    ],
    [
      G([
        [12, 12],
        [17.5, 12],
        [16.5, 24],
        [11, 24],
      ]),
      'water',
    ],
    [
      G([
        [9, 4],
        [13, 5],
        [11, 13],
        [7, 11],
      ]),
      'white',
    ],
  ]),
  workbench: makePiece(30, 20, ({ B, L, G }) => [
    [any(B(2, 12, 3, 8), B(25, 12, 3, 8)), 'dark'],
    [B(1, 11, 28, 3), 'dark'],
    [B(0, 2, 30, 10), 'wood'],
    [any(L(5, 5, 12, 8, 0.6), B(11, 7, 3, 2)), 'iron'],
    [
      G([
        [18, 4],
        [23, 4],
        [22, 9],
        [19, 9],
      ]),
      'ice',
    ],
    [B(24, 6, 3, 3), 'ice'],
  ]),
  // Dr. Sefa's House: a desk with papers and bottles, a medicine cabinet
  deskdr: makePiece(32, 22, ({ B }) => [
    [B(1, 12, 30, 10), 'dark'],
    [any(B(3, 14, 11, 6), B(18, 14, 11, 6)), 'wood'],
    [any(B(7, 16, 3, 1), B(22, 16, 3, 1)), 'brass'],
    [B(0, 4, 32, 9), 'wood'],
    [B(5, 5, 7, 5), 'paper'],
    [B(14, 6, 4, 4), 'paper'],
    [B(21, 1, 3, 7), 'teal'],
    [B(26, 2, 3, 6), 'rose'],
    [any(B(22, 0, 1, 1), B(27, 1, 1, 1)), 'white'],
  ]),
  cabinet: makePiece(18, 30, ({ B, C, G }) => [
    [B(0, 0, 18, 30), 'white'],
    [any(B(2, 2, 6, 14), B(10, 2, 6, 14)), 'glass'],
    [any(B(3, 5, 2, 3), B(11, 11, 2, 3), B(13, 5, 2, 3)), 'rose'],
    [any(B(5, 11, 2, 3), B(3, 11, 1, 3), B(11, 5, 1, 3)), 'teal'],
    [any(B(2, 9, 6, 1), B(10, 9, 6, 1)), 'steel'],
    [B(2, 18, 14, 10), 'pale'],
    [
      any(
        C(7.6, 21.6, 1.5),
        C(10.4, 21.6, 1.5),
        G([
          [6, 22],
          [12, 22],
          [9, 26],
        ]),
      ),
      'rose',
    ],
  ]),
  // the mill's sacks of flour: three, slumped, tied at the neck
  sacks: makePiece(30, 22, ({ B, E }) => [
    [any(E(7, 14, 6.5, 7.5), E(22, 14, 6.5, 7.5)), 'cloth'],
    [any(B(5, 5, 4, 2), B(20, 5, 4, 2)), 'dark'],
    [any(E(7, 4, 2.6, 1.6), E(22, 4, 2.6, 1.6)), 'cloth'],
    [E(15, 15.5, 6.5, 6.5), 'paper'],
    [B(13, 8, 4, 2), 'dark'],
    [E(15, 7, 2.6, 1.6), 'paper'],
  ]),
  // (what the named rooms are made of, so each is its own room and not the house kit plus one prop: the blind judges, 2026-12-06 round 4)
  spectank: makePiece(16, 32, ({ B, E, C }) => [
    [B(0, 26, 16, 6), 'steel'],
    [B(2, 28, 4, 2), 'lamp'],
    [B(1, 3, 14, 24), 'glass'],
    [B(2, 8, 12, 18), 'lamp'],
    [any(E(8, 18, 3, 4.5), C(8, 12.5, 2)), 'leaf'],
    [any(C(4.5, 11, 0.7), C(11.5, 15, 0.7), C(5, 21, 0.7)), 'white'],
    [B(0, 0, 16, 4), 'steel'],
    [B(3, 1, 10, 1), 'iron'],
  ]),
  screen: makePiece(34, 32, ({ B }) => [
    [any(B(0, 4, 12, 28), B(11, 0, 12, 29), B(22, 4, 12, 28)), 'wood'],
    [any(B(2, 6, 8, 22), B(13, 2, 8, 23), B(24, 6, 8, 22)), 'paper'],
    [any(B(2, 16, 8, 1), B(13, 13, 8, 1), B(24, 16, 8, 1), B(5, 6, 1, 22), B(16, 2, 1, 23), B(27, 6, 1, 22)), 'wood'],
  ]),
  towels: makePiece(22, 22, ({ B }, tone) => [
    [B(0, 0, 22, 22), 'wood'],
    [any(B(2, 2, 18, 8), B(2, 12, 18, 8)), 'ink'],
    [any(B(3, 6, 7, 4), B(12, 15, 7, 5)), 'white'],
    [any(B(3, 4, 7, 2), B(12, 13, 7, 2)), 'cloth'],
    [any(B(12, 5, 7, 5), B(3, 15, 7, 5)), tone || 'red'],
    [any(B(12, 3, 7, 2), B(3, 13, 7, 2)), 'white'],
  ]),
  stool: makePiece(12, 10, ({ B }) => [
    [any(B(1, 4, 2, 6), B(9, 4, 2, 6)), 'dark'],
    [B(0, 0, 12, 5), 'wood'],
    [B(2, 1, 8, 1), 'pale'],
  ]),
  ladder: makePiece(16, 48, ({ B }) => [
    [any(B(0, 0, 3, 48), B(13, 0, 3, 48)), 'wood'],
    [any(...[4, 10, 16, 22, 28, 34, 40].map((y) => B(3, y, 10, 2))), 'dark'],
  ]),
  gears: makePiece(30, 28, ({ B, C }) => {
    const cog = (cx, cy, radius, teeth) =>
      any(
        C(cx, cy, radius),
        ...Array.from({ length: teeth }, (_, k) =>
          C(cx + Math.cos((k / teeth) * 6.2832) * (radius + 0.8), cy + Math.sin((k / teeth) * 6.2832) * (radius + 0.8), 1.3),
        ),
      );
    return [
      [any(B(0, 24, 30, 4), B(2, 4, 3, 22), B(25, 4, 3, 22)), 'dark'],
      [B(0, 2, 30, 3), 'wood'],
      [cog(11, 15, 7, 10), 'brass'],
      [C(11, 15, 3.4), 'gold'],
      [C(11, 15, 1.2), 'iron'],
      [cog(22, 9.5, 3.6, 7), 'iron'],
      [C(22, 9.5, 1.3), 'brass'],
    ];
  }),
  crate: makePiece(16, 16, ({ B, L }) => [
    [B(0, 0, 16, 16), 'wood'],
    [B(2, 2, 12, 12), 'pale'],
    [any(L(2.5, 2.5, 13.5, 13.5, 0.7), B(2, 7, 12, 2)), 'wood'],
    [any(B(0, 0, 16, 2), B(0, 14, 16, 2)), 'dark'],
  ]),
  ropecoil: makePiece(14, 10, ({ E }) => [
    [E(7, 5.5, 6.5, 4), 'cloth'],
    [E(7, 5, 4.6, 2.6), 'pale'],
    [E(7, 4.8, 2.2, 1.1), 'dark'],
  ]),
  iceswan: makePiece(24, 30, ({ B, E, L, G }) => [
    [B(2, 24, 20, 6), 'wood'],
    [
      any(
        E(11, 19, 8, 5),
        G([
          [3, 19],
          [1, 12],
          [8, 16],
        ]),
      ),
      'ice',
    ],
    [any(L(17, 17, 18.5, 10, 1.3), L(18.5, 10, 16.5, 5, 1.3), L(16.5, 5, 13.5, 5.5, 1.2)), 'ice'],
    [
      G([
        [5, 15],
        [14, 13.5],
        [16, 19],
        [8, 21.5],
      ]),
      'white',
    ],
    [B(11, 6, 2, 1), 'water'],
  ]),
  iceflake: makePiece(24, 32, ({ B, C, L }) => {
    const cx = 12,
      cy = 11.5,
      arm = (angle) => {
        const cos = Math.cos(angle),
          sin = Math.sin(angle),
          tip = [cx + cos * 10, cy + sin * 10],
          mid = [cx + cos * 6, cy + sin * 6];
        return any(
          L(cx, cy, tip[0], tip[1], 1),
          L(mid[0], mid[1], mid[0] + Math.cos(angle + 1) * 3.4, mid[1] + Math.sin(angle + 1) * 3.4, 0.7),
          L(mid[0], mid[1], mid[0] + Math.cos(angle - 1) * 3.4, mid[1] + Math.sin(angle - 1) * 3.4, 0.7),
        );
      };
    return [
      [B(3, 26, 18, 6), 'wood'],
      [B(10, 20, 4, 7), 'water'],
      [any(...[0, 1, 2, 3, 4, 5].map((k) => arm((k * Math.PI) / 3 + Math.PI / 6))), 'ice'],
      [C(cx, cy, 2.6), 'white'],
    ];
  }),
  iceblock: makePiece(30, 28, ({ B, L, G }) => [
    [any(B(0, 24, 30, 4), B(3, 22, 2, 4), B(25, 22, 2, 4)), 'dark'],
    [B(3, 7, 24, 16), 'ice'],
    [
      G([
        [5, 9],
        [15, 9],
        [9, 21],
        [5, 21],
      ]),
      'white',
    ],
    [B(18, 13, 8, 10), 'water'],
    [L(17, 3, 24, 14, 0.9), 'steel'],
    [B(13, 0, 6, 4), 'wood'],
  ]),
};
// (a town colours its Center's desk and benches and its Mart's counter its own way)
export const toneRGB = (tone, step = 1) => {
  const hexColor = (RAMPS[tone] || RAMPS.teal)[step];
  return [1, 3, 5].map((start) => parseInt(hexColor.slice(start, start + 2), 16));
}; // a tone's colour, for the walls paint.js paints
export const TOWN_TONE = {
  corriden: 'teal',
  fenmoor: 'green',
  saltreach: 'blue',
  pearlcove: 'water',
  thornwick: 'gold',
  emberfall: 'red',
  ironvale: 'slate',
  mistral: 'pink',
  frostmere: 'ice',
  brackwater: 'teal',
};
// pictures already drawn, by kind and tone
const pieceCache = {};
export function roomPixels(kind, tone) {
  const key = kind + ':' + (tone || '');
  if (!(key in pieceCache)) {
    const piece = PIECES[kind];
    if (!piece) pieceCache[key] = null;
    else {
      const [w, h, layers, glint = 0] = piece(tone);
      pieceCache[key] = render(layers, w, h, RAMPS, glint);
    }
  }
  return pieceCache[key];
}
// every kind of piece there is
export const ROOM_KINDS = Object.keys(PIECES);
