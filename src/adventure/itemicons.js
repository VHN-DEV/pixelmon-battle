// A picture for every item in the Bag (the blind visual review, 2026-12-06: "items are words only"): 16 x 16 pixel art drawn in
// code (original drawings; no picture files), in the hand of the badges (web/adventure/badges.js): layers of shapes, each in a
// four-step ramp, lit from the top left, inked round the outside. Families share a body (the balls, the sprays, the vials, the
// stones, the TM discs) and differ in colour and mark, so a pocket reads at a glance.
//   itemPixels(id, item) -> { w, h, data } (plain arithmetic: it also runs in Node); itemCanvas(id, item) for the page.
// This copy shows the games' own picture of an item (public/assets/items, the battles' too: tools/sprites/item-icons.js) and keeps the
// drawings for the items only this Adventure has.
//   item: the item's row in world.js ITEMS (its kind picks a stand-in for an item with no drawing of its own).
export const ITEM_SIZE = 16;
import { itemIconURL } from '../shared/itemicons.js';
import { circle, ell, poly, any, all, not, bar, box, ngon, ring, star4, renderBig } from './pixart.js'; // (the shapes and the hand: shared with the badges)
// (the pictures are square)
const SIDE = ITEM_SIZE;
// a ramp: [glint, light, mid, dark]
const RAMPS = {
  red: ['#ffffff', '#ff9080', '#e8382c', '#9a1a1c'],
  sea: ['#ffffff', '#9fd8ff', '#3f8fe6', '#2450a8'],
  sky: ['#ffffff', '#cfeaff', '#7cc0f4', '#3f80cc'],
  pearl: ['#ffffff', '#ffffff', '#e4e0d4', '#a09a8c'],
  char: ['#c8ccd8', '#737a94', '#41465f', '#22253e'],
  gold: ['#fffbe0', '#ffe58a', '#f2b632', '#b0741a'],
  teal: ['#e8fffa', '#84e6d2', '#2cae9a', '#156e66'],
  pine: ['#dcf2c4', '#62a652', '#33743e', '#1a472c'],
  rose: ['#fff2f7', '#ffb6d0', '#f0709e', '#a83460'],
  lime: ['#fbffd4', '#dcee62', '#a2c62e', '#5e7e16'],
  leaf: ['#f4ffd0', '#b6e86a', '#5fb83c', '#2f7a2c'],
  wood: ['#f8e4c6', '#cc9e66', '#92663a', '#583a1e'],
  violet: ['#f8e4ff', '#bc84ea', '#8046c6', '#4a227e'],
  slate: ['#eaecf4', '#a2a8c0', '#646a88', '#383c54'],
  fire: ['#fff6c0', '#ffc23c', '#f0621e', '#a8280e'],
  ember: ['#fff6c0', '#ffe07a', '#ffb02e', '#e0701a'],
  steel: ['#ffffff', '#dfe6ee', '#9aa6b6', '#586474'],
  ice: ['#ffffff', '#e4f8ff', '#96d8f2', '#4e90c4'],
  sand: ['#fffbe0', '#f6dc8a', '#dba94a', '#9a6a26'],
  rock: ['#f0e6d2', '#c2ac86', '#8e7a58', '#584a34'],
  ink: ['#41465f', '#22253e', '#22253e', '#22253e'],
  cocoa: ['#e8c8a0', '#a8703c', '#7a4a24', '#4a2a12'],
  orange: ['#fff0d0', '#ffb45a', '#f08024', '#a84c10'],
};

// ---- the families
const BALL = circle(0, 0, 6.4),
  TOP = all(BALL, (x, y) => y < -0.5);
// The family bodies, each a list of layers: ball(top ramp, marks on the top [[shape, ramp]], { bottom, band } ramps),
// spray(ramp, cap), vial(ramp, cork), can(ramp, band), stone(ramp, mark shape, mark ramp), disc(ramp), berry(ramp, body shape),
// saddle(ramp, trim). flame, drop and bolt below are marks.
const ball = (top, marks = [], options = {}) => [
  [BALL, options.bottom || 'pearl'],
  [TOP, top],
  ...marks.map(([shape, ramp]) => [all(TOP, shape), ramp]),
  [all(BALL, (x, y) => Math.abs(y) <= 1), options.band || 'ink'],
  [circle(0, 0, 2.5), options.band || 'ink'],
  [circle(0, 0, 1.5), 'pearl'],
];
const spray = (ramp, cap = 'steel') => [
  [any(box(-3.6, -1.2, 3.6, 5.2), box(-2.6, 5, 2.6, 6.6), box(-2.6, -2.4, 2.6, -1)), ramp],
  [box(-3.6, 1.2, 3.6, 3.4), 'pearl'],
  [box(-1.4, -4.6, 1.4, -2.2), 'steel'],
  [any(box(-1.6, -6.6, 3.6, -4.4), box(2.4, -4.6, 3.6, -3.2)), cap],
];
const vial = (ramp, cork = 'wood') => [
  [any(circle(0, 2.4, 4.3), box(-1.6, -3.6, 1.6, 0)), 'ice'],
  [all(circle(0, 2.4, 4.3), (x, y) => y > 0.6), ramp],
  [box(-2.6, -4.6, 2.6, -3.4), 'ice'],
  [box(-1.6, -6.6, 1.6, -4.6), cork],
];
const can = (ramp, band) => [
  [any(box(-3.6, -2.6, 3.6, 5.6), ell(0, 5.4, 3.6, 1.3)), ramp],
  [box(-3.6, 0.2, 3.6, 2.4), band],
  [any(ell(0, -2.8, 3.6, 1.3), box(-1.4, -5, 1.4, -3)), 'steel'],
  [box(-2.4, -6.6, 1.6, -4.8), 'char'],
];
const GEM = ngon(8, 6.7, Math.PI / 8),
  FACET = ngon(8, 4.5, Math.PI / 8);
const stone = (ramp, mark, markRamp) => [
  [GEM, ramp],
  [mark, markRamp],
];
const disc = (ramp) => [
  [circle(0, 0, 6.4), ramp],
  [all(ring(0, 0, 5.2, 1), (x, y) => x * y < 0 && Math.abs(Math.abs(x) - Math.abs(y)) < 3.2), 'pearl'],
  [circle(0, 0, 2.6), 'pearl'],
  [circle(0, 0, 1.1), 'ink'],
];
const berry = (ramp, body) => [
  [body, ramp],
  [bar(0.4, -4.6, 1, -6.4, 0.55), 'wood'],
  [ell(-2.2, -5, 2.4, 1.3, 0.35), 'leaf'],
];
// (a saddle from the side: the horn in front, the raised back, the seat dipping between them, a flap and a stirrup under it)
const saddle = (ramp, trim) => [
  [bar(0, 2, 0, 5.2, 0.5), 'wood'],
  [ring(0, 5.2, 1.9, 0.9), trim],
  [
    poly([
      [-6.8, -2.6],
      [-5, -5.4],
      [-3.2, -4.6],
      [-1.6, -1.6],
      [2, -1.6],
      [4.4, -5],
      [6.8, -3.2],
      [6, 0.6],
      [3.6, 1.6],
      [3, 4.2],
      [-3, 4.2],
      [-3.6, 1.6],
      [-6, 0.6],
    ]),
    ramp,
  ],
  [
    poly([
      [-3.6, 0.2],
      [3.6, 0.2],
      [3, 2.8],
      [-3, 2.8],
    ]),
    trim,
  ],
];
const flame = any(
  all(circle(0, 1.4, 3.1), not(circle(-4.4, -1.6, 2.9))),
  poly([
    [-1.4, 0],
    [0.4, -4.4],
    [2.6, 0],
  ]),
);
const drop = any(
  circle(0, 1.2, 2.9),
  poly([
    [-2.4, 0],
    [0, -4.4],
    [2.4, 0],
  ]),
);
const bolt = poly([
  [1.6, -4.8],
  [-2.8, 0.6],
  [-0.4, 0.6],
  [-1.8, 4.8],
  [2.8, -1],
  [0.4, -1],
]);
const DESIGNS = {
  // balls: one body, the top half tells them apart
  pokeball: ball('red'),
  greatball: ball('sea', [[any(ell(-3.7, -3.5, 1.7, 1.2, -0.6), ell(3.7, -3.5, 1.7, 1.2, 0.6)), 'red']]),
  ultraball: ball('char', [[any(bar(-2.2, -1, -3.2, -6, 0.75), bar(2.2, -1, 3.2, -6, 0.75)), 'gold']]),
  netball: ball('teal', [
    [any(bar(-6, -4.2, 0, -0.6, 0.35), bar(0, -0.6, 6, -4.2, 0.35), bar(-3, -6.2, 3, -1.2, 0.35), bar(3, -6.2, -3, -1.2, 0.35)), 'ink'],
  ]),
  diveball: ball('sky', [[(x, y) => Math.abs(y + 3.4 - Math.sin(x * 1.3) * 0.9) < 0.75, 'pearl']]),
  duskball: ball('pine', [[all(ring(0, 0, 5.2, 1.3), (x, y) => y < -1.6), 'orange']], { bottom: 'char' }),
  quickball: ball('sea', [[any(bar(0, -1, -4.4, -5.2, 0.7), bar(0, -1, 4.4, -5.2, 0.7), bar(0, -1, 0, -6.4, 0.6)), 'gold']]),
  timerball: ball('pearl', [[(x, y) => Math.abs(y + 2.9) < 0.6 || Math.abs(y + 5.1) < 0.6, 'red']], { bottom: 'red' }),
  repeatball: ball('red', [[all(ring(0, 0, 4.9, 1.2), (x, y) => y < -1.6), 'gold']], { bottom: 'gold' }),
  premierball: ball('pearl', [], { band: 'red' }),
  masterball: ball('violet', [
    [any(ell(-3.9, -3.3, 1.6, 1.2, -0.6), ell(3.9, -3.3, 1.6, 1.2, 0.6)), 'rose'],
    [any(bar(-1.4, -2.6, -1.4, -5, 0.3), bar(1.4, -2.6, 1.4, -5, 0.3), bar(-1.4, -5, 0, -3.4, 0.3), bar(1.4, -5, 0, -3.4, 0.3)), 'pearl'],
  ]),
  // medicine: sprays heal, vials cure
  potion: spray('violet'),
  superpotion: spray('orange'),
  hyperpotion: spray('rose'),
  maxpotion: spray('sea'),
  fullrestore: spray('leaf', 'gold'),
  revive: [
    [star4(0, 0, 6.8, 0.5), 'gold'],
    [star4(0, 0, 3.4, 0.5), 'ember'],
  ],
  maxrevive: [
    [star4(-1, 0.6, 6.4, 0.5), 'gold'],
    [star4(-1, 0.6, 3.2, 0.5), 'ember'],
    [star4(4, -4, 2.8, 0.4), 'gold'],
  ],
  freshwater: [
    [any(box(-3.2, -2.4, 3.2, 6.6), box(-1.6, -5, 1.6, -2.4)), 'sky'],
    [box(-3.2, 0.6, 3.2, 3.2), 'pearl'],
    [box(-2.2, -6.6, 2.2, -4.8), 'sea'],
  ],
  hotcocoa: [
    [any(box(-5.4, -2.4, 2.4, 6.4), ring(3.4, 1.8, 3, 1.3)), 'pearl'],
    [box(-5.4, 1.2, 2.4, 2.8), 'red'],
    [ell(-1.5, -2.6, 3.9, 1.3), 'cocoa'],
    [any(bar(-3, -4.6, -3, -6.2, 0.4), bar(0, -4.8, 0, -6.6, 0.4)), 'pearl'],
  ],
  oranberry: berry('sea', circle(0, 1.2, 5.2)),
  sitrusberry: berry('gold', any(circle(0, 2, 4.6), circle(0, -1.6, 3.4))),
  antidote: vial('lime'),
  parlyzheal: vial('gold'),
  burnheal: vial('red'),
  awakening: vial('sky'),
  iceheal: vial('teal'),
  fullheal: vial('rose', 'gold'),
  // odds and ends
  escaperope: [
    [any(all(ell(0, 1.6, 6.6, 4.6), not(ell(0, 1.4, 2.6, 1.3))), bar(4.6, -1, 5.6, -6, 1)), 'sand'],
    [all(ell(0, 1.6, 6.6, 4.6), not(ell(0, 1.4, 2.6, 1.3)), (x, y) => (((Math.atan2(y - 1.5, x) * 5) % 2) + 2) % 2 < 0.5), 'wood'],
  ],
  repel: can('leaf', 'pearl'),
  superrepel: can('sea', 'gold'),
  maxrepel: can('red', 'gold'),
  rarecandy: [
    [
      any(
        poly([
          [-2.4, 0],
          [-6.8, -3.6],
          [-6.8, 3.6],
        ]),
        poly([
          [2.4, 0],
          [6.8, -3.6],
          [6.8, 3.6],
        ]),
      ),
      'sky',
    ],
    [circle(0, 0, 4.1), 'sea'],
    [bar(-1.6, 2, 2, -1.6, 0.6), 'sky'],
  ],
  nugget: [
    [
      poly([
        [-6, 3.4],
        [-4.4, -2.2],
        [-0.6, -4.6],
        [4.2, -3.2],
        [6.4, 1.6],
        [3.4, 5.2],
        [-3.2, 5.4],
      ]),
      'gold',
    ],
    [
      poly([
        [-2.2, -1],
        [1.4, -2.6],
        [3.6, 0.6],
        [0.4, 2.6],
        [-2.6, 1.6],
      ]),
      'ember',
    ],
  ],
  pearl: [[circle(0, 0.6, 4.4), 'pearl']],
  bigpearl: [
    [circle(0, 0, 6.5), 'pearl'],
    [all(ring(0, 0, 4.9, 1), (x, y) => x > 0.6 && y > 0.6), 'rose'],
  ],
  stardust: [
    [
      poly([
        [-6.8, 5.6],
        [-4, 0.6],
        [-0.6, -1.8],
        [3.2, 0.2],
        [6.8, 5.6],
      ]),
      'rose',
    ],
    [any(star4(-1, -4.6, 2.4), star4(4.6, -2.8, 1.8), circle(-0.6, 2.6, 0.7), circle(2.6, 3.8, 0.7), circle(-3.4, 3.6, 0.7)), 'pearl'],
  ],
  // stones: one cut gem, its colour and the sign inside
  firestone: stone('red', flame, 'ember'),
  waterstone: stone('sea', drop, 'sky'),
  thunderstone: stone('leaf', bolt, 'gold'),
  leafstone: stone('sand', all(circle(-3.2, -3.2, 7.4), circle(3.2, 3.2, 7.4)), 'leaf'),
  moonstone: stone('slate', all(circle(0, 0, 4.4), not(circle(2.4, -1.4, 3.6))), 'pearl'),
  icestone: stone('ice', any(bar(0, -4.4, 0, 4.4, 0.5), bar(-3.8, -2.2, 3.8, 2.2, 0.5), bar(-3.8, 2.2, 3.8, -2.2, 0.5)), 'pearl'),
  duskstone: stone(
    'violet',
    all(ring(0, 0, 3.9, 1.5), (x, y) => !(x > 0.4 && y < -0.4)),
    'char',
  ),
  dawnstone: stone('teal', any(circle(0, 0, 2.3), bar(-4.4, 0, 4.4, 0, 0.45), bar(0, -4.4, 0, 4.4, 0.45)), 'pearl'),
  shinystone: stone('pearl', star4(0, 0, 4.9, 0.4), 'gold'),
  // key items
  leafcutter: [
    [
      any(
        poly([
          [-0.4, 1],
          [-4.4, -6.6],
          [-1.6, -6.2],
          [1, 0.4],
        ]),
        poly([
          [0.4, 1],
          [4.4, -6.6],
          [1.6, -6.2],
          [-1, 0.4],
        ]),
      ),
      'steel',
    ],
    [any(ring(-3.2, 4.2, 2.6, 1.3), ring(3.2, 4.2, 2.6, 1.3), bar(-1, 1.6, -2, 2.6, 0.7), bar(1, 1.6, 2, 2.6, 0.7)), 'leaf'],
    [circle(0, 0.4, 1), 'gold'],
  ],
  smashglove: [
    [any(ell(0.6, -1.6, 5.4, 4.6), ell(-4.6, 0.6, 2.1, 2.9)), 'red'],
    [box(-3.4, 3, 4.6, 6.6), 'sand'],
    [any(bar(-1.2, -5.4, -1.2, -2.6, 0.3), bar(1.4, -5.8, 1.4, -2.8, 0.3), bar(3.8, -5, 3.8, -2.6, 0.3)), 'ink'],
  ],
  surfsaddle: saddle('sea', 'gold'),
  skysaddle: saddle('pearl', 'sky'),
  glowlantern: [
    [ring(0, -4.6, 2.4, 1.1), 'steel'],
    [box(-3.2, -2.6, 3.2, 4.2), 'ember'],
    [
      any(
        circle(0, 1.8, 1.7),
        poly([
          [-1.2, 1],
          [0.2, -1.8],
          [1.4, 1],
        ]),
      ),
      'pearl',
    ],
    [
      any(
        poly([
          [-2.4, -4.2],
          [2.4, -4.2],
          [3.8, -2.4],
          [-3.8, -2.4],
        ]),
        box(-3.8, 4, 3.8, 6.6),
      ),
      'steel',
    ],
  ],
  divemask: [
    [any(bar(5.4, -0.4, 5.4, -6, 0.9), bar(5.4, -6, 3.4, -6.4, 0.7)), 'gold'],
    [any(ell(-0.8, 1.2, 6.2, 4.4), box(-6.8, 0.2, 5.6, 2)), 'sea'],
    [any(ell(-3.6, 1.2, 2.3, 2.4), ell(2, 1.2, 2.3, 2.4)), 'ice'],
  ],
  bicycle: [
    [any(ring(-4.1, 3.2, 3.3, 1.3), ring(4.1, 3.2, 3.3, 1.3)), 'char'],
    [
      any(
        bar(-4.1, 3.2, -1.2, -2, 0.55),
        bar(-1.2, -2, 3, -2, 0.55),
        bar(3, -2, 4.1, 3.2, 0.55),
        bar(-1.2, -2, 0.4, 3.2, 0.55),
        bar(0.4, 3.2, 3, -2, 0.45),
      ),
      'red',
    ],
    [any(bar(-2.8, -3.6, 0.2, -3.6, 0.7), bar(3, -2, 3.6, -5.4, 0.5), bar(3.6, -5.4, 5.6, -5, 0.6)), 'char'],
  ],
  townmap: [
    [
      any(
        poly([
          [-6.8, -4],
          [-2.2, -5.6],
          [-2.2, 5],
          [-6.8, 6.4],
        ]),
        poly([
          [2.2, -4],
          [6.8, -5.6],
          [6.8, 5],
          [2.2, 6.4],
        ]),
      ),
      'pearl',
    ],
    [
      poly([
        [-2.2, -5.6],
        [2.2, -4],
        [2.2, 6.4],
        [-2.2, 5],
      ]),
      'sand',
    ],
    [any(bar(-5.6, 2.6, -3.2, 0, 0.5), bar(-3.2, 0, 0, 1.6, 0.5), bar(0, 1.6, 2.6, -1, 0.5)), 'sea'],
    [any(bar(3.6, 1, 5.6, 3, 0.4), bar(5.6, 1, 3.6, 3, 0.4)), 'red'],
    [circle(-4.4, -2.2, 0.9), 'leaf'],
  ],
  letter: [
    [box(-6.8, -4.4, 6.8, 5.2), 'pearl'],
    [
      poly([
        [-6.8, -4.4],
        [0, 1.6],
        [6.8, -4.4],
      ]),
      'sand',
    ],
    [circle(0, 1.2, 1.9), 'red'],
  ],
  dexnav: [
    [box(-5.6, -6.8, 5.6, 6.8), 'char'],
    [box(-4.2, -5.4, 4.2, 1.6), 'sea'],
    [any(ring(0, -1.9, 2.2, 0.7), bar(1.6, -0.3, 3, 1.1, 0.45)), 'pearl'],
    [any(circle(-2.4, 4.2, 1.2), circle(2.4, 4.2, 1.2)), 'lime'],
  ], // (the DexNav: a handheld with a lens on its screen, 2026-12-19)
  // held items (2026-12-10): orbs are one body, the mark inside tells them apart
  lifeorb: [
    [circle(0, 0, 6.2), 'violet'],
    [all(ring(0, 0, 3.4, 1.2), (x, y) => !(x > 0 && y < 0)), 'rose'],
    [circle(-2.4, -2.6, 1.2), 'pearl'],
  ],
  flameorb: [
    [circle(0, 0, 6.2), 'fire'],
    [flame, 'ember'],
    [circle(-2.6, -2.8, 1.1), 'pearl'],
  ],
  toxicorb: [
    [circle(0, 0, 6.2), 'char'],
    [drop, 'lime'],
    [circle(-2.6, -2.8, 1.1), 'pearl'],
  ],
  choiceband: [
    [all(ring(0, 0.6, 5.2, 1.9), (x, y) => y > -3.4), 'red'],
    [
      any(
        poly([
          [-1, -4.4],
          [-5.6, -6.8],
          [-4.4, -2.8],
        ]),
        poly([
          [1, -4.4],
          [5.6, -6.8],
          [4.4, -2.8],
        ]),
      ),
      'red',
    ],
    [circle(0, -4.4, 1.6), 'gold'],
  ],
  choicespecs: [
    [
      any(
        ring(-3.4, 1, 2.9, 1.1),
        ring(3.4, 1, 2.9, 1.1),
        bar(-0.8, 0, 0.8, 0, 0.45),
        bar(-6.2, 0, -6.8, -3, 0.45),
        bar(6.2, 0, 6.8, -3, 0.45),
      ),
      'sea',
    ],
    [any(circle(-3.4, 1, 1.9), circle(3.4, 1, 1.9)), 'ice'],
  ],
  choicescarf: [
    [any(bar(-6.2, -3.6, 4.6, -3.6, 1.5), (x, y) => x > 1.6 && x < 4.4 && y > -3.6 && y < 6.2 - (x - 1.6) * 0.4), 'rose'],
    [any(bar(-6.2, -3.2, 4.6, -3.2, 0.35), bar(2.2, 2, 4, 2, 0.35)), 'pearl'],
  ],
  expertbelt: [
    [box(-6.8, -1.8, 6.8, 1.8), 'char'],
    [ring(0, 0, 2.9, 1.1), 'gold'],
    [bar(0, 0, 2.6, 0, 0.4), 'gold'],
  ],
  assaultvest: [
    [
      poly([
        [-5.8, -4.6],
        [-2.4, -6],
        [-1.2, -3],
        [1.2, -3],
        [2.4, -6],
        [5.8, -4.6],
        [5.4, 6.4],
        [-5.4, 6.4],
      ]),
      'pine',
    ],
    [bar(0, -2.6, 0, 6.2, 0.4), 'ink'],
    [any(box(-4.4, 1.6, -1.6, 3.4), box(1.6, 1.6, 4.4, 3.4)), 'sand'],
  ],
  eviolite: stone(
    'violet',
    all(circle(0, 0, 4.4), (x, y) => Math.abs(x) + Math.abs(y) < 3.6),
    'rose',
  ),
  lumberry: berry('leaf', any(circle(-1.6, 1.6, 3.8), circle(1.8, 1.2, 3.6))),
  whiteherb: [
    [any(ell(-2.6, -1.6, 2.2, 4.4, -0.5), ell(2.6, -1.6, 2.2, 4.4, 0.5), ell(0, -3, 2, 4)), 'pearl'],
    [any(bar(0, 0.6, 0, 6.6, 0.55), bar(0, 3, -2, 1.4, 0.4)), 'leaf'],
  ],
  shedshell: [
    [
      any(
        all(circle(0, 3.6, 7.6), (x, y) => y < 3.6),
        box(-2.2, 3.4, 2.2, 6),
      ),
      'sand',
    ],
    [all(circle(0, 3.6, 7.6), (x, y) => y < 3 && Math.abs((((Math.atan2(y - 3.6, x) * 180) / Math.PI + 360) % 22.5) - 11) < 3), 'wood'],
    [box(-2.2, 4.6, 2.2, 6), 'wood'],
  ],
  fieldhourglass: [
    [any(box(-5, -6.6, 5, -5.2), box(-5, 5.2, 5, 6.6)), 'wood'],
    [
      any(
        poly([
          [-4, -5.2],
          [4, -5.2],
          [0.6, 0],
          [-0.6, 0],
        ]),
        poly([
          [-0.6, 0],
          [0.6, 0],
          [4, 5.2],
          [-4, 5.2],
        ]),
      ),
      'ice',
    ],
    [
      any(
        poly([
          [-2.2, -3.2],
          [2.2, -3.2],
          [0.4, -0.6],
          [-0.4, -0.6],
        ]),
        poly([
          [-3.4, 5.2],
          [3.4, 5.2],
          [0, 2.4],
        ]),
      ),
      'sand',
    ],
  ],
  boosterenergy: [
    [box(-3.8, -4.4, 3.8, 6), 'gold'],
    [box(-1.8, -6.4, 1.8, -4.4), 'steel'],
    [bolt, 'sea'],
  ],
  // the Key Stone (2026-12-10, Calder's gift): a round stone set in a steel band, the helix of a Mega Stone inside
  keystone: [
    [ring(0, 0, 6.2, 1.5), 'steel'],
    [circle(0, 0, 4.6), 'pearl'],
    [all(circle(0, 0, 4.6), (x, y) => Math.abs(y - Math.sin(x * 0.9) * 2) < 0.9), 'rose'],
    [all(circle(0, 0, 4.6), (x, y) => Math.abs(y + Math.sin(x * 0.9) * 2) < 0.9), 'sea'],
    [any(box(-1.4, -7.4, 1.4, -6), box(-1.4, 6, 1.4, 7.4)), 'steel'],
  ],
  // the Dynamax Band (2026-12-10, the Tower Brain's gift): a wrist band, a red-and-pink gem in its clasp
  dynamaxband: [
    [all(ring(0, 0.6, 6, 2), (x, y) => y > -3.2), 'char'],
    [all(ring(0, 0.6, 6, 2), (x, y) => y > -3.2 && Math.abs(x) > 4.4), 'red'],
    [circle(0, -3, 3), 'red'],
    [all(circle(0, -3, 3), (x, y) => x + y < -3.4), 'rose'],
    [circle(-1, -4, 0.8), 'pearl'],
  ],
  // Max Soup: a steaming bowl, red Max Mushrooms in it
  maxsoup: [
    [all(circle(0, -0.6, 6.4), (x, y) => y > 0.4), 'wood'],
    [ell(0, 0.6, 6.2, 1.5), 'rose'],
    [any(circle(-2.4, -0.6, 1.5), circle(1.8, -0.2, 1.3)), 'red'],
    [any(bar(-2.4, -3.4, -1.6, -6.4, 0.45), bar(1.4, -3, 2.2, -6, 0.45)), 'pearl'],
  ],
  windchart: [
    [box(-5, -5, 5, 5), 'sand'],
    [any(bar(-6, -5.6, 6, -5.6, 1.1), bar(-6, 5.6, 6, 5.6, 1.1)), 'wood'],
    [
      any(
        all(ring(-0.6, 0.2, 3.3, 0.9), (x, y) => !(x < -0.6 && y > 0.2)),
        bar(-0.6, 0.4, 2.2, 0.4, 0.45),
      ),
      'sea',
    ],
  ],
};
// a Mega Stone (2026-12-10): a marble, its two halves in the colours of its Pokémon, a pale wave along the seam
const megaStone = (upperRamp, lowerRamp) => [
  [circle(0, 0, 6), upperRamp],
  [all(circle(0, 0, 6), (x, y) => x + y > 0), lowerRamp],
  [all(circle(0, 0, 4.8), (x, y) => Math.abs((x + y) * 0.7 - Math.sin((x - y) * 0.75) * 1.1) < 0.6), 'pearl'],
  [circle(-2.6, -2.6, 0.9), 'pearl'],
];
const MEGA_RAMP = {
  venusaurite: ['leaf', 'rose'],
  charizarditex: ['char', 'sea'],
  charizarditey: ['orange', 'gold'],
  blastoisinite: ['sea', 'sand'],
  raichunitex: ['gold', 'orange'],
  raichunitey: ['gold', 'sky'],
  alakazite: ['sand', 'wood'],
  gengarite: ['violet', 'rose'],
  gyaradosite: ['sea', 'gold'],
  dragoninite: ['orange', 'sea'],
  steelixite: ['steel', 'slate'],
  skarmorite: ['steel', 'red'],
  houndoominite: ['char', 'orange'],
  tyranitarite: ['pine', 'rock'],
  sceptilite: ['leaf', 'red'],
  blazikenite: ['red', 'gold'],
  swampertite: ['sea', 'orange'],
  gardevoirite: ['pearl', 'leaf'],
  mawilite: ['cocoa', 'sand'],
  aggronite: ['steel', 'char'],
  manectite: ['gold', 'sea'],
  sharpedonite: ['sea', 'red'],
  cameruptite: ['rock', 'fire'],
  altarianite: ['sky', 'pearl'],
  glalitite: ['ice', 'char'],
  metagrossite: ['sea', 'steel'],
  lopunnite: ['cocoa', 'sand'],
  garchompite: ['sea', 'red'],
  lucarionite: ['sea', 'char'],
  galladite: ['pearl', 'leaf'],
  froslassite: ['ice', 'violet'],
  excadrite: ['rock', 'red'],
  eelektrossite: ['sea', 'gold'],
  delphoxite: ['red', 'gold'],
  greninjite: ['sea', 'rose'],
  floettite: ['rose', 'leaf'],
  golisopite: ['violet', 'pearl'],
};
// a TM is a disc in its move's type colour (the move's type comes from the page; the id is the stand-in)
const TM_RAMP = {
  flying: 'sky',
  bug: 'lime',
  water: 'sea',
  ground: 'sand',
  fire: 'fire',
  steel: 'steel',
  psychic: 'rose',
  ice: 'ice',
  ghost: 'violet',
  rock: 'rock',
  electric: 'gold',
  grass: 'leaf',
  dark: 'char',
  dragon: 'violet',
  fighting: 'red',
  poison: 'violet',
  normal: 'pearl',
  fairy: 'rose',
};
const TM_TYPE = {
  tm_aerialace: 'flying',
  tm_xscissor: 'bug',
  tm_waterpulse: 'water',
  tm_dig: 'ground',
  tm_flamethrower: 'fire',
  tm_flashcannon: 'steel',
  tm_psychic: 'psychic',
  tm_icebeam: 'ice',
  tm_shadowball: 'ghost',
  tm_rockslide: 'rock',
  tm_thunderbolt: 'electric',
  tm_earthquake: 'ground',
};
// an item with no drawing of its own: its kind's stand-in (a new ball is a ball, a new TM a disc, anything else a small pouch)
const POUCH = [
  [any(ell(0, 2, 5.6, 4.6), box(-2, -4.4, 2, -1)), 'sand'],
  [box(-2.8, -3.2, 2.8, -1.8), 'wood'],
  [ell(0, -5.2, 2.8, 1.5), 'sand'],
];
const standIn = (id, item, type) =>
  item?.mega
    ? megaStone(...(MEGA_RAMP[id] || ['slate', 'pearl']))
    : item?.kind === 'ball'
      ? ball('slate')
      : item?.kind === 'tm' || /^tm_/.test(id)
        ? disc(TM_RAMP[type || TM_TYPE[id]] || 'slate')
        : item?.kind === 'heal'
          ? spray('slate')
          : item?.kind === 'status'
            ? vial('slate')
            : item?.kind === 'evo'
              ? stone('slate', star4(0, 0, 4, 0.4), 'pearl')
              : POUCH;
// every item that has a drawing of its own
export const ITEM_IDS = Object.keys(DESIGNS);

// pictures already drawn, by id and move type
const pictureCache = {};
/** An item's drawing at the size of the games' pictures, { w, h, data } (24 x 24 RGBA); type: a TM's move type, for its colour. */
export function itemPixels(id, item, type) {
  const key = id + '|' + (type || '');
  if (pictureCache[key]) return pictureCache[key];
  return (pictureCache[key] = itemPixelsBig(id, item, type, PICTURE_SIDE / SIDE));
}
const PICTURE_SIDE = 24;
const gamePictures = {};
/** The games' picture of an item, loaded or loading; an item they do not have never loads. */
function gamePicture(id, type) {
  const url = itemIconURL(/^tm_/.test(id) ? `tm ${type || TM_TYPE[id]}` : id);
  return (gamePictures[url] ||= Object.assign(new Image(), { src: url }));
}
// an item on a canvas (24 x 24; the page scales it by a whole number): the games' picture of it once that is here, else its drawing
export function itemCanvas(id, item, type) {
  const canvas = document.createElement('canvas'),
    picture = gamePicture(id, type);
  canvas.width = canvas.height = PICTURE_SIDE;
  const show = () => {
    const ctx = canvas.getContext('2d');
    if (picture.naturalWidth) ctx.drawImage(picture, 0, 0);
    else ctx.putImageData(new ImageData(new Uint8ClampedArray(itemPixels(id, item, type).data), PICTURE_SIDE, PICTURE_SIDE), 0, 0);
  };
  if (picture.complete) show();
  else for (const event of ['load', 'error']) picture.addEventListener(event, show, { once: true });
  return canvas;
}
// an item as a hero picture: the games', else its drawing at three times the grain (for its own moment, web/adventure/ow.js itemScene)
export async function itemCanvasBig(id, item, type, S = 3) {
  const picture = gamePicture(id, type);
  if (await picture.decode().then(() => true, () => false)) return itemCanvas(id, item, type);
  const pixels = renderBig(DESIGNS[id] || standIn(id, item, type), SIDE, SIDE, RAMPS, 1, S),
    canvas = document.createElement('canvas');
  canvas.width = pixels.w;
  canvas.height = pixels.h;
  canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(pixels.data), pixels.w, pixels.h), 0, 0);
  return canvas;
}
// the hero picture's pixels, without a canvas
export const itemPixelsBig = (id, item, type, S = 3) => renderBig(DESIGNS[id] || standIn(id, item, type), SIDE, SIDE, RAMPS, 1, S);
