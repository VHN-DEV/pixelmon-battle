import { BRAND } from './brand.js'; // (which main-game designs this build shows: web/adventure/brand.js)
import { kitFor } from './kit.js';
import { roomPixels, toneRGB, TOWN_TONE } from './roomart.js'; // (room furniture in the hand of the badges and item pictures: web/adventure/roomart.js)   // (the Asterra asset kit Sondre accepted 2026-12-02: single-object sprites, web/adventure/kit.js)
import { isletPixels, farCloudPixels } from './skyart.js'; // (the sky route's islands and far clouds, pixel by pixel: web/adventure/skyart.js)
// The adventure's map art (docs/ADVENTURE.md "Camera and art"), in the ARENA STYLE (Sondre 2026-11-26, after the first slice:
// "THe art looks great ... Lets make it more like the arena style"). The arenas' standard (Route 30, Route 103: DS-era
// oblique pixel art, HGSS palette), painted in code, 1 world pixel = 1 art pixel:
//   - the map's 16 px tiles decide where things are and what blocks; the art is NOT drawn tile by tile. Paths, sand and water are
//     smooth pixel masks (rounded, wobbly edges, a dark rim on the dirt), the grass a soft four-tone field with the little
//     HGSS tuft marks scattered over it
//   - trees: big round lobed crowns with an ink outline, lit from the top-left, set on a jittered grid inside the forest tiles
//     (a ragged tree line, never a row of stamps), each with a soft shade on the ground; the crown sways
//   - tall grass: rows of small scalloped tufts on a staggered grid, drawn with the player by depth (in front of the feet they
//     hide the legs), swaying in a wave that runs over the patch
//   - houses with depth: a stone footing, a tall front wall, the eave's shadow on it, a roof seen at the arenas' angle (tapering
//     back, shingle rows, a fascia), a soft cast shadow
//   - hedges, fences, flowers swaying, cloud shadows drifting over everything and a soft daylight wash (as the arenas' sky)
// Original art for a new region: the arenas' technique and palette, not their pictures.
//
// paintMap(map) -> { ground, items: [{ y, x?, h?, draw(ctx, t, view) }], under(ctx, t, view), sky(ctx, t, view), W, H }

export const T = 16;
const TAU = Math.PI * 2;

// ---------------------------------------------------------------- noise and colour
const hash = (x, y, k = 0) => {
  let h = (x * 374761393 + y * 668265263 + k * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const smooth = (x, y, sc, k) => {
  const fx = x / sc,
    fy = y / sc,
    ix = Math.floor(fx),
    iy = Math.floor(fy),
    tx = fx - ix,
    ty = fy - iy,
    sx = tx * tx * (3 - 2 * tx),
    sy = ty * ty * (3 - 2 * ty);
  const a = hash(ix, iy, k),
    b = hash(ix + 1, iy, k),
    c = hash(ix, iy + 1, k),
    d = hash(ix + 1, iy + 1, k);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
};
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16); // (4x4 ordered dither)
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const rgb = (c) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
// (Discord 2026-12-09, Zale: route 3 at night went black, then patchy. Chrome can drop a big canvas's picture (GPU reset,
//  memory pressure) and says so with 'contextlost'; every map canvas made here counts that, and ow.js repaints the map)
export const ART_LOST = { n: 0 };
const mk = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  c.addEventListener('contextlost', () => {
    ART_LOST.n++;
  });
  return [c, g];
};
// a pixel painter on an ImageData-backed sprite
function sprite(w, h) {
  const [c, g] = mk(w, h),
    im = g.createImageData(w, h),
    d = im.data;
  const put = (x, y, col, a = 255) => {
    x |= 0;
    y |= 0;
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const i = (y * w + x) * 4;
    d[i] = col[0];
    d[i + 1] = col[1];
    d[i + 2] = col[2];
    d[i + 3] = a;
  };
  const has = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 0;
  const rect = (x, y, rw, rh, col) => {
    for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) put(x + i, y + j, col);
  };
  return {
    c,
    g,
    put,
    has,
    rect,
    done: () => {
      g.putImageData(im, 0, 0);
      return c;
    },
    d,
    w,
    h,
  };
}

// the palette: the arenas' HGSS route colours, plus the town's own
const C = {
  grass: [
    [64, 128, 16],
    [74, 144, 20],
    [84, 158, 24],
    [104, 172, 30],
  ],
  /* (blind A/B round 1: yellower, more saturated, no blue) */ /* (measured from the per-screen references: saturated, less blue) */ /* (measured from reference B) */ grassMark:
    [58, 116, 18],
  grassMarkL: [118, 182, 40],
  shade: [40, 84, 40], // (reference B: deeper, warmer greens)
  dirt: [
    [194, 150, 72],
    [201, 158, 76],
    [209, 166, 82],
  ],
  dirtD: [160, 124, 64],
  dirtL: [224, 190, 112],
  dirtRim: [80, 110, 36],
  sand: [
    [246, 228, 176],
    [250, 234, 184],
    [253, 240, 196],
  ],
  sandD: [196, 158, 100],
  sandWet: [216, 180, 114], // (Gemini reference, Brackwater shore: warm sand, brown specks, a golden wet band)
  water: [
    [14, 56, 110],
    [20, 82, 136],
    [30, 94, 148],
    [80, 146, 200],
  ],
  /* (blind A/B round 1: teal, not royal blue) */ foam: [226, 240, 248], // (reference B: deep teal-blue water)
  tallFloor: [10, 62, 22],
  tallFloorD: [4, 48, 16],
  ink: [30, 26, 36],
};
const TG = [
  [4, 40, 12],
  [8, 70, 20],
  [18, 92, 26],
  [34, 112, 30],
  [64, 142, 40],
]; // tall grass: ink, dark, mid, light, tip (reference B: deeper)   // tall grass: ink, dark, mid, light, tip
const TREE_PALS = [
  [
    [10, 26, 6],
    [24, 54, 14],
    [62, 110, 20],
    [98, 140, 26],
    [196, 178, 40],
  ] /* (blind A/B round 3: saturated greens, gold speckle tops) */,
  [
    [8, 24, 6],
    [22, 50, 12],
    [56, 102, 18],
    [90, 132, 24],
    [188, 170, 38],
  ],
  [
    [12, 30, 8],
    [28, 58, 16],
    [68, 116, 22],
    [106, 148, 28],
    [204, 186, 46],
  ],
];
// the temperate areas replicated to Gemini's screens: Route 1, then Route 2 (same country, same look)
const SAT_TREES = new WeakMap(); // (Route 5: saturated copies of the tree sprites)
const TINT_TREES = new WeakMap(); // (tintTree's copies, by the tree's canvas and the filter)
const GEM_TEMPERATE = new Set(['route1', 'route2', 'route3', 'mossgrove']); // (Mossgrove Woods, Gemini replica: the same smooth crowns, flat water, lighter shadows; its own crowns, water, trail and grass specks)
// Route 1's crowns (Gemini replica, measured from its screens): cooler mid greens, a darker shade side, olive-gold tops, not yellow
const R1_TREE_PALS = [
  [
    [30, 54, 26],
    [50, 98, 36],
    [72, 120, 36],
    [90, 137, 36],
    [170, 162, 46],
  ],
  [
    [28, 50, 24],
    [46, 92, 34],
    [68, 115, 34],
    [86, 131, 34],
    [158, 150, 42],
  ],
  [
    [32, 58, 28],
    [54, 104, 38],
    [76, 125, 38],
    [96, 143, 38],
    [178, 170, 50],
  ],
];
// Route 2's crowns (Gemini replica, measured from its colour-matched screens): Route 1's smooth crowns, but more of each crown in a brighter lime mid
const R2_TREE_PALS = [
  [
    [30, 52, 24],
    [50, 82, 34],
    [74, 118, 36],
    [96, 142, 34],
    [162, 166, 44],
  ],
  [
    [28, 48, 22],
    [46, 76, 32],
    [70, 112, 34],
    [90, 136, 32],
    [152, 156, 42],
  ],
  [
    [32, 56, 26],
    [54, 88, 36],
    [78, 124, 38],
    [102, 148, 36],
    [170, 172, 48],
  ],
];
// Route 3's crowns (Gemini replica, quantised from its screens): the shared greens with Route 1's smooth strokes, a lime-gold top, not orange-gold
const R3_TREE_PALS = [
  [
    [20, 32, 10],
    [40, 70, 20],
    [70, 108, 20],
    [100, 140, 24],
    [184, 178, 38],
  ],
  [
    [18, 30, 10],
    [36, 64, 18],
    [64, 100, 18],
    [94, 132, 22],
    [174, 168, 36],
  ],
  [
    [22, 36, 12],
    [44, 76, 22],
    [76, 114, 22],
    [106, 146, 26],
    [194, 186, 42],
  ],
];
const R3TALL = {
  pal: [
    [10, 48, 18],
    [18, 72, 28],
    [28, 92, 34],
    [40, 108, 38],
    [62, 130, 48],
  ],
  floor: [
    [12, 66, 26],
    [8, 54, 20],
  ],
  sway: 1,
}; // (Route 3's tall grass, Gemini replica, blind round 3: a softer, lower-contrast green)
const R2TALL = {
  pal: [
    [10, 48, 26],
    [26, 88, 48],
    [40, 106, 56],
    [54, 122, 66],
    [78, 146, 78],
  ],
  floor: [
    [26, 86, 46],
    [18, 72, 38],
  ],
  sway: 1,
}; // (Route 2's tall grass, Gemini replica: a deep blue-green, not Route 1's fresh green)
const R1TALL = {
  pal: [
    [14, 62, 26],
    [28, 98, 40],
    [46, 130, 48],
    [78, 166, 62],
    [116, 196, 80],
  ],
  floor: [
    [24, 88, 34],
    [18, 74, 28],
  ],
  sway: 1,
}; // (Route 1's tall grass, Gemini replica: a fresh bright green)
/* roofs re-measured against the Gemini reference (Brackwater c0_r0, 2026-11-27): deeper, more saturated */
const ROOF = {
  red: [
    [60, 12, 10],
    [112, 24, 18],
    [150, 36, 26],
    [184, 58, 40],
    [222, 108, 76],
  ],
  blue: [
    [14, 26, 70],
    [24, 46, 116],
    [34, 70, 156],
    [56, 100, 192],
    [116, 156, 230],
  ],
  teal: [
    [8, 54, 40],
    [14, 92, 70],
    [22, 128, 98],
    [48, 164, 128],
    [110, 204, 164],
  ],
  slate: [
    [30, 32, 40],
    [52, 56, 70],
    [76, 82, 100],
    [104, 112, 132],
    [150, 158, 178],
  ],
  green: [
    [18, 54, 18],
    [32, 92, 30],
    [46, 126, 40],
    [78, 162, 60],
    [130, 200, 100],
  ],
  orange: [
    [86, 34, 8],
    [146, 64, 14],
    [190, 92, 22],
    [224, 130, 44],
    [246, 180, 96],
  ],
  purple: [
    [44, 24, 64],
    [74, 44, 108],
    [104, 66, 150],
    [140, 98, 190],
    [190, 150, 230],
  ],
  sand: [
    [110, 84, 50],
    [160, 124, 76],
    [196, 160, 104],
    [222, 190, 134],
    [244, 222, 176],
  ],
};
const WALL = [
    [150, 132, 104],
    [204, 182, 144],
    [232, 212, 172],
    [244, 228, 192],
  ],
  WOOD = [
    [64, 40, 22],
    [104, 66, 36],
    [140, 92, 52],
    [176, 124, 76],
  ],
  WOOD0 = WOOD;
const STONE = [
    [92, 88, 84],
    [124, 120, 112],
    [156, 150, 140],
  ],
  GLASS = [
    [40, 64, 104],
    [96, 150, 208],
    [150, 196, 238],
    [214, 238, 252],
  ];

// ---------------------------------------------------------------- the kinds of ground (docs/adventure/CONTRACT.md tiles)
const DESERT = [
  [176, 132, 80],
  [214, 176, 112],
  [226, 190, 126],
  [236, 204, 144],
  [246, 222, 170],
];
const SNOW = [
  [150, 170, 200],
  [210, 222, 238],
  [226, 236, 246],
  [238, 244, 252],
  [250, 252, 255],
];
const ICE = [
  [96, 150, 200],
  [150, 200, 236],
  [172, 216, 244],
  [196, 232, 250],
  [236, 250, 255],
];
const VOLC = [
  [40, 32, 30],
  [70, 58, 54],
  [84, 70, 64],
  [98, 82, 74],
  [124, 104, 92],
];
const CAVE = [
  [70, 56, 44],
  [104, 86, 68],
  [116, 96, 76],
  [128, 108, 86],
  [150, 128, 104],
];
const CAVEW = [
  [34, 28, 26],
  [62, 52, 46],
  [86, 74, 64],
  [104, 90, 78],
  [126, 110, 96],
];
const DARKCLIFF = [
  [22, 18, 16],
  [46, 40, 36],
  [62, 54, 48],
  [80, 72, 62],
  [100, 92, 80],
]; // (Sparkfield's cliffs: dark storm-wet rock)
const CLIFF = [
  [52, 46, 40],
  [96, 84, 70],
  [140, 124, 102],
  [158, 142, 118],
  [182, 166, 140],
];
const SEABED = [
  [40, 84, 110],
  [70, 120, 146],
  [80, 132, 156],
  [92, 144, 166],
  [120, 170, 186],
];
const CLOUD = [
  [150, 176, 210],
  [206, 222, 240],
  [224, 236, 250],
  [238, 246, 255],
  [255, 255, 255],
];
const SKY = [
  [110, 172, 232],
  [126, 186, 240],
];
const LAVA = [
  [120, 20, 10],
  [200, 52, 16],
  [240, 104, 24],
  [255, 168, 48],
  [255, 228, 120],
];
const LEDGE = [
  [192, 240, 144],
  [88, 160, 64],
  [64, 136, 56],
  [48, 112, 48],
  [36, 88, 44],
];
const R3LEDGE = [
  [166, 224, 109],
  [78, 134, 42],
  [70, 120, 44],
  [62, 106, 48],
  [52, 90, 50],
]; // (Route 3, blind rounds 3-4: Gemini's ledge: a bright lip, a face fading from fresh green to a dull dark green)
const CAVEWATER = [
  [18, 34, 52],
  [26, 48, 70],
  [34, 62, 86],
  [62, 96, 118],
]; // (cave review: a dark still pool)
const SPARKWATER = [
  [48, 128, 204],
  [70, 160, 236],
  [96, 182, 248],
  [196, 236, 255],
]; // (Sparkfield's river: bright clear blue)
const DUSKCLIFF = [
  [8, 12, 30],
  [20, 26, 52],
  [30, 38, 68],
  [44, 54, 88],
  [64, 78, 114],
]; // (Duskhollow's cliffs: night-blue rock)
// Mossgrove's crowns (Gemini replica, measured from its 6 screens): Route 1's smooth strokes, olive mids, a warm olive-gold top
const MOSS_TREE_PALS = [
  [
    [22, 42, 10],
    [44, 80, 20],
    [68, 110, 22],
    [96, 138, 24],
    [180, 170, 34],
  ],
  [
    [20, 38, 8],
    [40, 74, 18],
    [64, 104, 20],
    [92, 132, 22],
    [170, 162, 32],
  ],
  [
    [24, 46, 12],
    [48, 86, 22],
    [72, 116, 24],
    [102, 144, 26],
    [190, 178, 38],
  ],
];
const MOSSWATER = [
  [26, 74, 118],
  [34, 84, 124],
  [38, 89, 128],
  [86, 136, 170],
]; // (Mossgrove, Gemini replica: its stream a clear mid blue, less grey than Route 1's)
const R7CLIFF = [
  [62, 52, 46],
  [94, 82, 72],
  [124, 110, 96],
  [152, 138, 118],
  [200, 180, 144],
]; // (Route 7, Gemini replica: the desert's rock faces a grey-brown, between Gemini's brown c0_r0/c1_r0 (76,48,45 / 149,107,73) and its grey c0_r2/c1_r1 (blind rounds 2 and 3: greyer))
// (Thornwick, Gemini replica: the town's rim and the ruins' outcrop are brown sandstone boulder faces, measured on c1_r0 and c1_r1
// after the grade: 52,34,24 / 92,64,42 / 132,96,62 / 176,136,92 / 214,178,124. TWGR is Thornwick's warm grade below; the colours here
// are taken back through it, so they come out as measured)
const TWGR = [1.9, 0.84, 0.95, 'warm'],
  twPre = (c) => {
    const l = (0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]) / TWGR[2];
    return c.map((v) => Math.round(l + (v / TWGR[2] - l) / TWGR[0]));
  };
const TWCLIFF = [
  [56, 36, 24],
  [100, 68, 42],
  [156, 114, 72],
  [202, 160, 106],
  [234, 200, 146],
].map(twPre); // (blind round 2: more contrast, light tan boulder tops over dark crevices; round 6: lighter, a craggy tan, not brown cobbles)
const TWBRUSH = [
  ...[
    [96, 66, 34],
    [140, 100, 52],
    [186, 142, 78],
  ].map(twPre),
  [130, 142, 72],
  [178, 190, 100],
]; // (Thornwick: dry brush on the sand and the rim tops, Gemini's c1_r0 / c1_r1; the last two the odd grey-green bush, which the grade only dims)
const MOSSCLIFF = [
  [58, 48, 38],
  [104, 90, 72],
  [142, 126, 102],
  [160, 142, 114],
  [184, 166, 136],
]; // (Mossgrove, blind round 1: its rocks a warm brown-grey)
const R2WATER = [
  [30, 72, 140],
  [42, 96, 166],
  [48, 104, 174],
  [96, 146, 196],
]; // (Route 2, blind round 2: Gemini's pond, a clear royal blue)
const R3WATER = [
  [30, 86, 132],
  [34, 90, 136],
  [36, 92, 138],
  [88, 140, 182],
]; // (blind round 3: a nearly flat fill)   // (Route 3, Gemini replica: its pond a flat steel blue)
const R4WATER = [
  [2, 86, 102],
  [4, 96, 110],
  [6, 91, 115],
  [8, 81, 124],
]; // (Route 4, Gemini replica: the marsh's teal-blue water, the majority of its 8 screens, greener out in the open, bluer along the banks, measured; blind round 2: a touch bluer)
const R1WATER = [
  [30, 74, 112],
  [40, 92, 128],
  [48, 102, 136],
  [92, 146, 176],
]; // (Route 1, blind round 3: Gemini's river and pond, a greyer teal-blue)
const DUSKWATER = [
  [22, 40, 96],
  [34, 60, 130],
  [50, 80, 156],
  [120, 146, 200],
]; // (Duskhollow's river: deep night blue)
const WYRMTALL = {
  pal: [
    [44, 74, 16],
    [92, 134, 30],
    [134, 174, 44],
    [178, 208, 70],
    [224, 238, 124],
  ],
  floor: [
    [72, 122, 32],
    [62, 108, 28],
  ],
  sway: 1,
}; // (Wyrmscale's tall grass: sunny yellow-green)
const DUSKTALL = {
  pal: [
    [14, 12, 28],
    [38, 34, 64],
    [58, 52, 94],
    [82, 76, 124],
    [114, 108, 156],
  ],
  floor: [
    [24, 22, 44],
    [18, 16, 36],
  ],
  sway: 1,
}; // (Duskhollow's tall grass: dark violet)
const BOGCLIFF = [
  [30, 20, 14],
  [70, 48, 30],
  [104, 74, 46],
  [134, 98, 60],
  [164, 126, 80],
]; // (Sourmire's banks: dark peat earth)
const IRONCLIFF = [
  [30, 22, 22],
  [66, 46, 38],
  [94, 66, 50],
  [120, 88, 64],
  [156, 120, 88],
]; // (Ironvale's canyon: rust-brown rock, iron-stained)
const IRONGROUND = [
  [70, 66, 64],
  [84, 80, 76],
  [98, 92, 86],
  [114, 106, 96],
]; // (Ironvale: cinder and grit, the forge city's ground)
const ironTop = (X, Y) => {
  const t = smooth(X, Y, 9, 2430),
    h = hash(X >> 1, Y >> 1, 2431);
  return h < 0.06 ? IRONCLIFF[1] : h > 0.97 ? IRONCLIFF[4] : mix(IRONCLIFF[2], IRONCLIFF[3], t);
}; // (Ironvale: the rock's top seen from above)
const MISTCLIFF = [
  [70, 76, 92],
  [150, 156, 170],
  [190, 194, 204],
  [216, 220, 228],
  [240, 242, 246],
]; // (Mistral Heights: pale limestone, white in the fog)
const FROSTCLIFF = [
  [38, 50, 74],
  [84, 102, 132],
  [120, 140, 170],
  [166, 186, 210],
  [222, 234, 246],
]; // (Frostmere: blue-grey granite under frost)
const R8CLIFF = [
  [34, 27, 25],
  [62, 50, 44],
  [92, 78, 68],
  [126, 108, 92],
  [164, 142, 114],
]; // (blind round 1: Gemini's north cliffs warmer and lighter than the step darker)
const R8RIM = [
  [72, 62, 54],
  [118, 106, 92],
  [148, 136, 118],
  [174, 162, 142],
  [198, 186, 164],
]; // (Route 8, blind round 1: the south half's low rims a pale lip along every plateau edge, as Gemini's)   // (Route 8, Gemini replica: its cliffs a dark grey-brown, measured on c0_r0's west ridge (46,38,38 / 78,64,58 / 113,100,91 / 134,119,104 / 162,142,115), a step darker as the columns' lit edges carry the light)
const VOLC8 = new Set(['route8', 'cinderhorn', 'emberfall']); // (the Gemini replicas of Route 8, Mt. Cinderhorn and Emberfall share their lava, glow, spires and vents; the first two their floor too)
const R8LAVA = [
  [150, 24, 4],
  [214, 50, 4],
  [244, 100, 6],
  [255, 150, 14],
  [255, 206, 60],
]; // (Route 8, Gemini replica: the lava a deeper red-orange, Gemini 234,107,17, ours 214,126,49)
const EMBERCLIFF = [
  [24, 18, 20],
  [50, 42, 44],
  [70, 60, 60],
  [92, 80, 78],
  [124, 108, 100],
]; // (Emberfall's cliffs: dark basalt slabs)
const WYRMCLIFF = [
  [58, 44, 34],
  [110, 88, 68],
  [148, 124, 96],
  [182, 158, 124],
  [214, 196, 158],
]; // (Wyrmscale's cliffs: warm tan sandstone blocks)
const WYRMWATER = [
  [18, 126, 160],
  [28, 166, 194],
  [76, 208, 222],
  [220, 250, 250],
]; // (Wyrmscale's river: bright turquoise)
const BST0 = [
  [66, 62, 58],
  [112, 108, 100],
  [148, 144, 134],
  [182, 178, 166],
  [214, 210, 198],
]; // (Breakstone's grey stone: the stairs)
const BWD0 = [
  [46, 26, 14],
  [92, 56, 30],
  [132, 86, 48],
  [170, 120, 72],
  [204, 160, 104],
]; // (Breakstone's wood: the posts in the pool)
const BRKCLIFF = [
  [50, 34, 22],
  [98, 70, 46],
  [134, 100, 66],
  [168, 132, 90],
  [204, 170, 122],
]; // (Breakstone's quarry rock: warm brown blocks)
const BRKWATER = [
  [46, 128, 164],
  [76, 168, 200],
  [118, 204, 226],
  [230, 250, 252],
]; // (Breakstone's pool: clear bright blue)
const BRKTALL = {
  pal: [
    [52, 74, 14],
    [104, 140, 26],
    [148, 180, 40],
    [190, 212, 64],
    [232, 240, 130],
  ],
  floor: [
    [84, 124, 30],
    [72, 110, 26],
  ],
  sway: 1,
}; // (Breakstone's tall grass: sunlit yellow-green)
const MMCLIFF = [
  [86, 54, 40],
  [138, 94, 62],
  [176, 128, 82],
  [206, 158, 100],
  [232, 194, 136],
]; // (Mirrormere's terrace faces: warm tan-ochre earth under the lavender)
const MMWATER = [
  [84, 146, 236],
  [112, 182, 250],
  [150, 214, 255],
  [244, 252, 255],
]; // (Mirrormere's pond: bright sparkling sky blue)
const GLWATER = [
  [36, 168, 228],
  [64, 204, 250],
  [150, 236, 255],
  [245, 255, 255],
]; // (Glimmer Glade's stream: clear bright sky blue)
const GLTALL = {
  pal: [
    [30, 86, 26],
    [60, 130, 36],
    [92, 164, 46],
    [132, 196, 62],
    [190, 230, 110],
  ],
  floor: [
    [70, 136, 40],
    [60, 122, 34],
  ],
  sway: 1,
}; // (Glimmer Glade's tall grass: fresh spring green)
const MMTALL = {
  pal: [
    [56, 40, 116],
    [104, 88, 186],
    [124, 150, 214],
    [150, 206, 228],
    [214, 240, 248],
  ],
  floor: [
    [130, 110, 204],
    [118, 98, 190],
  ],
  sway: 1,
}; // (Mirrormere's tall grass: blue-teal and lilac blades)
const BOGTALL = {
  pal: [
    [8, 26, 30],
    [22, 62, 68],
    [36, 96, 96],
    [62, 132, 120],
    [120, 180, 150],
  ],
  floor: [
    [20, 44, 36],
    [14, 34, 28],
  ],
  sway: 1,
}; // (Sourmire's reeds: tall dark teal)
const BOGTALLP = {
  pal: [
    [30, 10, 40],
    [72, 34, 96],
    [110, 60, 140],
    [150, 96, 180],
    [196, 150, 220],
  ],
  floor: [
    [30, 34, 30],
    [24, 26, 24],
  ],
  sway: 1,
}; // (purple reeds in the south-east)
const BOGPURPLE = [
    [70, 26, 118],
    [108, 46, 176],
    [144, 78, 214],
    [214, 160, 255],
  ],
  BOGGREEN = [
    [12, 108, 74],
    [28, 168, 98],
    [70, 220, 116],
    [176, 255, 176],
  ],
  BOGPINK = [
    [110, 22, 112],
    [160, 44, 164],
    [196, 80, 196],
    [246, 164, 246],
  ];
const BW = [
  [44, 28, 20],
  [86, 58, 38],
  [118, 84, 54],
  [146, 106, 70],
  [174, 134, 90],
]; // (Sourmire's boardwalk wood)
// how green Sourmire's water is at a world pixel (the east pool is toxic green, the west and the middle purple, swirling into each other)
const bogGreen = (x, y) => {
  const tx = x / T,
    ty = y / T,
    n = (smooth(x, y, 30, 1500) - 0.5) * 2.4;
  if (ty >= 17.5) return 0;
  if (ty < 2.6) return Math.max(0, Math.min(1, (tx - 26.5 + n) / 2.5));
  return Math.max(0, Math.min(1, (tx - 19 + n) / 4.5));
};
const SCORCH = [
  [22, 15, 11],
  [34, 24, 17],
  [46, 34, 24],
  [60, 44, 30],
];
const EMBERSPRING = [
  [46, 112, 112],
  [88, 160, 150],
  [120, 186, 168],
  [196, 230, 214],
]; // (Emberfall: milky, mineral hot springs)
const HOTSPRING = [
    [40, 120, 130],
    [70, 168, 172],
    [96, 190, 190],
    [150, 220, 214],
  ],
  COLDWATER = [
    [40, 90, 150],
    [70, 130, 190],
    [96, 156, 210],
    [150, 200, 236],
  ];
const band = (P, x, y, sc = 12, k = 90) => {
  const n = smooth(x, y, sc, k) * 0.65 + smooth(x, y, sc / 3, k + 1) * 0.35;
  return P[n < 0.33 ? 1 : n < 0.62 ? 2 : 3];
};
const BIOME_BASE = {
  temperate: 'grass',
  woods: 'grass',
  beach: 'grass',
  rain: 'grass',
  fields: 'grass',
  desert: 'desert',
  snow: 'snow',
  volcano: 'volcanic',
  cave: 'cave',
  underwater: 'seabed',
  sky: 'sky',
};
const TILE_GROUND = {
  p: 'dirt',
  D: 'dirt',
  s: 'sand',
  w: 'water',
  q: 'deep',
  h: 'deep',
  d: 'desert',
  y: 'desert',
  k: 'desert',
  n: 'snow',
  Y: 'snow',
  P: 'snow',
  i: 'ice',
  v: 'volcanic',
  a: 'volcanic',
  l: 'lava',
  B: 'water',
  Q: 'paving',
  '=': 'dirt',
  c: 'cave',
  u: 'cave',
  o: 'seabed',
  K: 'seabed',
  O: 'seabed',
  z: 'cloud',
  Z: 'cloud',
  G: 'grassy',
  e: 'scorch',
  F: 'water',
  '~': 'stormsky',
}; // (e: scorched earth, F: a waterfall: Sparkfield, 2026-11-27)   // (G: a meadow that stays green in any biome)   // (open ground, trees, fences, signs...: the biome's own base)
// each kind: its id, layer (higher wins where two meet), field threshold, and its pixel (x, y world; X, Y ints; f its field value)
// (Route 6, Gemini replica: how far a world pixel is into one of its lagoons, 0 at the middle, 1 at the edge, 9 outside)
const lagoonQ = (map, X, Y, glow) => {
  const MS = (map.scaledBy || 1) * T;
  let q = 9,
    g = 0;
  for (const [cx, cy, rx, ry, gA] of map.lagoons || []) {
    const v = ((X / MS - cx) / rx) ** 2 + ((Y / MS - cy) / ry) ** 2;
    if (v < q) {
      q = v;
      g = gA || 0;
    }
  }
  return glow ? g : q;
}; // (glow: a glow-only zone's strength, 0 for a lagoon)
const lagoonPx = (map, x, y, X, Y, q, n) => {
  const tx = Math.floor(X / T),
    ty = Math.floor(Y / T);
  let sand = false;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (map.at(tx + i, ty + j) === 's') sand = true;
  const v = Math.max(0, Math.min(1, (n - 0.35) * 1.6 + (0.6 - q) * 0.8 + (sand ? 0.35 : 0))),
    sw = smooth(x * 0.5, y * 1.6, 9, 1611);
  return sw > 0.72 ? [100, 208, 222] : mix([40, 174, 192], [80, 196, 214], v);
};
const GL = {
  grass: {
    id: 0,
    layer: 0,
    mark: [C.grassMark, C.grassMarkL],
    px: (x, y, X, Y, f, F, map) => {
      if (map?.id === 'frostmere') return GL.snow.px(x, y, X, Y, 1);
      /* (Frostmere: the cliff tops and lips are deep snow, not turf) */ const t = smooth(x, y, 28, 11) * 0.8 + smooth(x, y, 9, 12) * 0.2,
        td = t + ((X != null ? BAYER[(Y & 3) * 4 + (X & 3)] : 0.5) - 0.5) * 0.18;
      let c =
        td < 0.42 ? C.grass[1] : td < 0.62 ? C.grass[2] : mix(C.grass[2], C.grass[3], 0.6); /* (polish: calm, close shades, no blotches) */
      // (shade and sun lie on the grass in two flat steps with a dithered edge, not a smooth fade: under crisp pixel trees and houses the fades
      //  read as 'large soft darker blotches that look like blurred noise, not pixel shading'. The blind judges, 2026-12-06 round 4.)
      const stp = (a) =>
        X == null ? a : Math.min(1, Math.max(0, Math.floor(a * 2.5 + 0.5 + (BAYER[(Y & 3) * 4 + (X & 3)] - 0.5) * 0.45)) / 2.5);
      if (X != null) {
        const m = smooth(x, y, 44, 13);
        if (m < 0.38)
          c = mix(
            c,
            [50, 104, 16],
            stp((0.38 - m) * (map?.id === 'route1' ? 1.3 : map?.id === 'fenmoor' || map?.id === 'corriden' ? 1.6 : 2.2)),
          ); /* (Corriden, blind round 2: Gemini's shade patches paler) */ /* (Route 1, blind rounds 3 and 5: softer shade patches) */
        else if (m > 0.66) c = mix(c, [112, 178, 34], stp((m - 0.66) * 1.6));
      } /* (reference B: sun and shade patches) */
      if (X != null) {
        const cx = X >> 3,
          cy = Y >> 3,
          h = hash(cx, cy, 711);
        if (h > 0.94) {
          const ox = (cx << 3) + 3,
            oy = (cy << 3) + 4,
            d = Math.abs(X - ox) + Math.abs(Y - oy);
          if (h > 0.975 && d <= 1 && !GEM_TEMPERATE.has(map?.id) && map?.id !== 'corriden') c = d ? [96, 170, 70] : [214, 236, 150];
          else if (h <= 0.975 && map?.id === 'route3') {
            if (h > 0.958) {
              if (d === 0) c = [178, 198, 210];
              else if (d === 1) c = mix(c, [164, 188, 204], 0.4);
            }
          } else if (map?.id === 'mossgrove') {
            if (h > 0.955) {
              if (d === 0) c = mix(c, [196, 216, 224], 0.75);
              else if (d === 1) c = mix(c, [176, 200, 212], 0.3);
            }
          } /* (Corriden, blind round 1: no pale glints in Gemini's lawns) */
          /* (Mossgrove, blind round 2: Gemini's little pale sparkle crosses in the grass, no grey pebbles) */
          /* (blind round 4: fewer of them, greyer) */
          /* (Route 3, blind round 3: Gemini's pale blue specks, not grey pebbles) */ else if (
            h <= 0.975 &&
            X >= ox &&
            X <= ox + 1 &&
            Y === oy
          )
            c = Y === oy ? [170, 168, 150] : c;
        }
        if (h < 0.22) {
          const ox = (cx << 3) + 1 + Math.floor(hash(cx, cy, 712) * 5),
            oy = (cy << 3) + 2 + Math.floor(hash(cx, cy, 713) * 5); /* (polish: little blade marks break up the flat green) */
          if (Y === oy && (X === ox || X === ox + 2)) c = mix(c, C.grassMark, 0.75);
          else if (Y === oy - 1 && X === ox + 1) c = mix(c, C.grassMark, 0.55);
          else if (Y === oy - 1 && (X === ox || X === ox + 2) && h < 0.15) c = mix(c, C.grassMarkL, 0.6);
        }
      }
      const dv = F?.dirt?.(x, y) || 0;
      if (dv > 0.43)
        c = mix(
          c,
          [86, 142, 60],
          (X == null ? Math.min(1, (dv - 0.43) / 0.07) : dv > 0.465 + (BAYER[(Y & 3) * 4 + (X & 3)] - 0.5) * 0.03 ? 1 : 0) * 0.32,
        ); /* (a soft worn ring where grass meets a path) */
      if (map?.id === 'duskhollow') {
        const sh = smooth(x, y, 26, 1300) * 0.7 + smooth(x, y, 7, 1301) * 0.3;
        c = mix(c, sh < 0.4 ? [20, 56, 66] : sh < 0.62 ? [28, 74, 80] : [42, 96, 94], 0.88);
      } /* (Duskhollow: night teal grass) */
      if (map?.id === 'wyrmscale') {
        const sh = smooth(x, y, 26, 1600) * 0.7 + smooth(x, y, 7, 1601) * 0.3;
        c = mix(c, sh < 0.38 ? [86, 146, 36] : sh < 0.62 ? [112, 172, 44] : [136, 192, 58], 0.72);
      } /* (Wyrmscale: Gemini's sunny lime grass) */
      if (map?.id === 'glimmerglade') {
        const sh = smooth(x, y, 26, 2000) * 0.7 + smooth(x, y, 7, 2001) * 0.3;
        c = mix(
          [80, 154, 50],
          [136, 202, 70],
          Math.max(0, Math.min(1, sh * 1.5 - 0.25)) + ((X != null ? BAYER[(Y & 3) * 4 + (X & 3)] : 0.5) - 0.5) * 0.12,
        );
        {
          const dp = smooth(x, y, 11, 2003);
          if (dp > 0.62) c = mix(c, [56, 118, 56], Math.min(0.4, (dp - 0.62) * 2.2));
        } /* (blind round 1: deeper greens, dappled shade) */ /* (Glimmer Glade, Gemini's Fairy design: a bright spring lawn, sunlit patches, pink petals fallen on it) */
        if (X != null) {
          const hp = hash(X >> 2, Y >> 2, 2002);
          if (hp < 0.05 && (X & 3) < 2 && (Y & 3) === 1) c = (X & 3) === 0 ? [255, 196, 222] : [244, 150, 190];
          const ht = hash((X / 6) | 0, (Y / 6) | 0, 2007),
            tx = X % 6,
            ty = Y % 6;
          if (ht < 0.3 && ((ty === 4 && (tx === 1 || tx === 3)) || (ty === 3 && tx === 2))) c = mix(c, [44, 104, 40], 0.5);
          else if (ht < 0.3 && ty === 2 && tx === 2) c = mix(c, [176, 224, 110], 0.5);
        }
      } /* (blind round 4: little grass tufts) */
      if (map?.id === 'mirrormere') {
        const sh = smooth(x, y, 26, 1900) * 0.7 + smooth(x, y, 7, 1901) * 0.3;
        c = mix(
          [150, 130, 232],
          [184, 166, 252],
          Math.max(0, Math.min(1, sh * 1.5 - 0.25)) + ((X != null ? BAYER[(Y & 3) * 4 + (X & 3)] : 0.5) - 0.5) * 0.12,
        );
      } /* (blind round 7: a smooth gradient, no blotches) */ /* (Mirrormere: Gemini's soft lavender lawn) */
      if (map?.id === 'breakstone') {
        const sh = smooth(x, y, 26, 1800) * 0.7 + smooth(x, y, 7, 1801) * 0.3;
        c = mix(c, sh < 0.38 ? [110, 124, 30] : sh < 0.62 ? [142, 152, 42] : [176, 176, 62], 0.84);
      } /* (Breakstone: Gemini's warm olive-lime autumn grass) */
      if (map?.id === 'sourmire') {
        const sh = smooth(x, y, 26, 1500) * 0.7 + smooth(x, y, 7, 1501) * 0.3;
        c = mix(
          c,
          sh < 0.5
            ? mix([42, 70, 42], [64, 96, 50], Math.max(0, (sh - 0.25) * 4))
            : mix([64, 96, 50], [96, 124, 60], Math.min(1, (sh - 0.5) * 4)),
          0.86,
        ); /* (Sourmire: dark mossy bog grass, blades of light and dark through it) */
        if (X != null) {
          const hb = hash((X / 5) | 0, (Y / 7) | 0, 1505),
            bx = ((X % 5) + Math.floor(hb * 40)) % 5,
            by = ((Y % 7) + Math.floor(hb * 70)) % 7;
          if (hb < 0.22 && bx === 2 && by >= 3) c = by === 3 ? (hb < 0.2 ? [128, 168, 72] : [106, 148, 62]) : mix(c, [26, 52, 30], 0.5);
          else if (hb > 0.9 && bx === 1 && by >= 4) c = mix(c, [24, 48, 28], 0.4);
        }
      }
      if (map?.id === 'sparkfield') {
        const sh = smooth(x, y, 26, 1100) * 0.7 + smooth(x, y, 7, 1101) * 0.3;
        c = mix(c, sh < 0.4 ? [38, 78, 26] : sh < 0.62 ? [78, 130, 38] : [96, 148, 44], 0.66);
      } /* (Sparkfield: storm-dark olive grass) */
      if (map?.id === 'mossgrove')
        c = [
          c[0] + 2,
          c[1] - Math.max(0, c[1] - 148) * 0.4,
          Math.max(0, c[2] - 4),
        ]; /* (Mossgrove, Gemini replica: the woods' grass a touch more olive, its sunlit patches less green, measured) */
      if (map?.id === 'fenmoor')
        c = [c[0] - 5, c[1] + 1, Math.max(0, c[2] - 13)]; /* (Fenmoor, Gemini replica: the marsh grass a purer lime, less blue, measured) */
      if (map?.id === 'ironvale') {
        const sh =
          smooth(x, y, 22, 2400) * 0.7 + smooth(x, y, 6, 2401) * 0.3 + ((X != null ? BAYER[(Y & 3) * 4 + (X & 3)] : 0.5) - 0.5) * 0.14;
        c = sh < 0.4 ? IRONGROUND[1] : sh < 0.6 ? IRONGROUND[2] : mix(IRONGROUND[2], IRONGROUND[3], 0.6);
        c = [
          c[0] * 0.8,
          c[1] * 0.75,
          c[2] * 0.7,
        ]; /* (Ironvale: grey cinder grit, soot patches, rust flecks, a little scrub) */ /* (Gemini's last four pieces: the yards a darker, warmer soot, x0.8/0.75/0.7) */
        if (X != null) {
          const so = smooth(x, y, 40, 2402);
          if (so < 0.34) c = mix(c, [44, 40, 40], (0.34 - so) * 2);
          const h = hash(X >> 1, Y >> 1, 2403);
          if (h < 0.035) c = [150, 92, 52];
          else if (h < 0.07) c = IRONGROUND[0];
          else if (h > 0.985) c = [128, 122, 112];
          const g = smooth(x, y, 14, 2404);
          if (g > 0.84 && hash(X >> 1, Y, 2405) < 0.4) c = mix(c, [80, 92, 52], 0.5);
        }
      } /* (less scrub, darker: Gemini's yards are near bare) */
      if (map?.id === 'mistral') {
        c = mix(c, [196, 212, 196], 0.22);
        c = [c[0] - 20, c[1] - 6, Math.max(0, c[2] - 30)];
      } /* (Gemini replica: the lawns a purer green, measured on the twelve pieces: 135,175,102 -> Gemini about 122,170,83; the fog over them softens it, so the step is larger) */ /* (Mistral Heights: short alpine turf, paled by the height and the fog) */
      if (map?.id === 'brackwater') c = [c[0] - 8, c[1], c[2]]; // (Brackwater, Gemini replica: its lawns a touch more olive, measured on all six pieces: red -8)
      if (map?.id === 'corriden') c = [c[0], Math.min(255, c[1] + 7), c[2] + 10]; // (Corriden, blind round 3: Gemini's lawns a touch brighter and fresher, measured on all six pieces)
      if (map?.id === 'route1')
        c = [
          c[0],
          Math.min(255, c[1] + 8),
          c[2] + 16,
        ]; /* (Route 2's Gemini grass keeps the warmer shared green: measured, blind round 2) */ /* (Route 1, Gemini replica: the grass a touch cooler and fresher; no white sparkle pixels, above) */
      return c;
    },
  },
  grassy: { id: 0, layer: 0.5, px: (x, y) => GL.grass.px(x, y) },
  // a storm sky (Sparkfield, Gemini's Electric design: the scene's far edge opens onto the sky): dark cloud masses, lit gold where
  // the sun breaks through over the left, brightest down at the horizon; a dark grass fringe where the land ends
  stormsky: {
    id: 16,
    layer: 9,
    wob: 0.3,
    big: 0.3,
    px: (x, y, X, Y, f, F, map) => {
      if (map.id === 'duskhollow') {
        // (Duskhollow: the dark wood behind the giant trees, the moon's light pouring through the gap)
        const d = Math.hypot((x - 17.2 * T) / 1.4, y + 6) / 52,
          n = smooth(x, y, 9, 1310) * 0.6 + smooth(x, y, 4, 1311) * 0.4,
          lit = Math.max(0, 1 - d);
        const wood = n < 0.4 ? [6, 12, 24] : n < 0.6 ? [10, 20, 36] : [16, 30, 50];
        return mix(wood, d < 0.32 ? [236, 248, 252] : [150, 186, 220], Math.min(1, lit * lit * 1.6));
      }
      if (map.id === 'mistral') {
        // (Mistral Heights: the sea of clouds far below the town's rim: soft white billows lit from above, pale blue hollows between them, a pale rock lip where the land ends)
        if (f < 0.58) return f < 0.52 ? MISTCLIFF[3] : MISTCLIFF[1];
        const n = smooth(x, y * 1.5, 52, 2600) * 0.6 + smooth(x, y * 1.5, 20, 2601) * 0.3 + smooth(x, y, 8, 2602) * 0.1,
          n2 = smooth(x, (y - 8) * 1.5, 52, 2600) * 0.6 + smooth(x, (y - 8) * 1.5, 20, 2601) * 0.3 + smooth(x, y - 8, 8, 2602) * 0.1;
        const top = Math.max(0, Math.min(1, (n - n2) * 7)); // (the billows' lit tops: brighter where the cloud rises)
        // (the blind judges, round 4: "a smeared, low-contrast blue mush", "soft gradients that clash with the crisp pixel art". The same
        //  billows in four flat tones, their edges an ordered dither, the lit tops plain white)
        const bq = BAYER[(Y & 3) * 4 + (X & 3)] - 0.5,
          q = n + bq * 0.03,
          j = q < 0.3 ? 0 : q < 0.38 ? 1 : q < 0.5 ? 2 : 3;
        return j >= 2 && top + bq * 0.3 > 0.55
          ? [255, 255, 255]
          : [
              [168, 194, 232],
              [198, 214, 242],
              [224, 234, 249],
              [244, 248, 255],
            ][j];
      }
      if (map.id === 'wyrmscale') {
        // (Wyrmscale: open daylight sky beyond the plateau's back, far blue mountains, green hills under them)
        if (f < 0.56) return mix([150, 204, 76], [176, 222, 96], hash(X >> 1, Y, 1605) * 0.6);
        if (f < 0.6) return [44, 70, 30]; // (blind round 4: the plateau's far rim: a sunlit grass lip, a dark edge, then the drop to the valley)
        const ridge = 20 + Math.sin(x * 0.045 + 1) * 9 + smooth(x, 0, 10, 1602) * 12,
          hill = 46 + smooth(x, 0, 18, 1603) * 10;
        if (y > hill) return mix(mix([58, 112, 52], [86, 146, 62], smooth(x, y, 5, 1604)), [170, 200, 200], 0.3);
        if (y > ridge)
          return mix(mix([126, 172, 176], [96, 142, 146], Math.min(1, (y - ridge) / 22)), [150, 190, 186], x > ridge * 3 ? 0.2 : 0);
        return mix([148, 204, 236], [228, 242, 236], Math.min(1, y / 46));
      }
      if (f < 0.6) return BAYER[(Y & 3) * 4 + (X & 3)] < 0.5 ? [34, 58, 20] : [48, 76, 26];
      const n = smooth(x, y * 1.4, 40, 1130) * 0.6 + smooth(x, y * 1.4, 16, 1131) * 0.3 + smooth(x, y, 6, 1133) * 0.1,
        n2 = smooth(x, (y - 7) * 1.4, 40, 1130) * 0.6 + smooth(x, (y - 7) * 1.4, 16, 1131) * 0.3;
      const brk = Math.max(0, 1 - Math.abs(x / (map.w * T) - 0.22) * 3.5),
        th = 0.3 + brk * 0.28,
        st = (v) => Math.max(0, Math.min(1, v));
      const amt = st((n - th) / 0.1),
        under = st((th - n2) / 0.08) * amt,
        body = mix([92, 86, 74], [46, 42, 38], st((n - th - 0.05) / 0.2));
      const lightC = mix([150, 130, 86], [255, 240, 160], st(Math.min(1, y / 56) * 0.3 + brk * 0.9));
      return mix(mix(lightC, body, amt), brk > 0.3 ? [255, 228, 140] : [170, 150, 110], under * 0.8);
    },
  }, // (smooth billows: a dark body, lit gold underneath, the bright break over the left)
  // scorched earth (Sparkfield): dark churned soil, a mossy rim; its lightning cracks are drawn after the ground
  scorch: {
    id: 15,
    layer: 2.2,
    wob: 0.22,
    big: 0.22,
    px: (x, y, X, Y, f) => {
      if (f < 0.55) return BAYER[(Y & 3) * 4 + (X & 3)] < 0.5 ? [58, 84, 26] : [46, 66, 22];
      const n = smooth(x, y, 7, 1030) * 0.7 + hash(X, Y, 1031) * 0.3;
      return SCORCH[n < 0.3 ? 0 : n < 0.55 ? 1 : n < 0.8 ? 2 : 3];
    },
  }, // (grass laid over another biome's base: a meadow in the snow, the grass round a desert well)
  dirt: {
    id: 1,
    layer: 2,
    big: 0.24,
    wob: 0.16,
    under: 'pD',
    px: (x, y, X, Y, f, F, map) =>
      map.id === 'fenmoor'
        ? ((c) => [c[0] - 2, c[1] - 2, Math.max(0, c[2] - 14)])(GL.dirt.px0(x, y, X, Y, f, F, map))
        : /* (Fenmoor, Gemini replica: the lanes a warmer, less grey tan, measured) */ map.id === 'duskhollow'
          ? mix(GL.dirt.px0(x, y, X, Y, f, F, map), f >= 0.53 ? [84, 64, 80] : [30, 64, 66], 0.72)
          : map.id === 'breakstone'
            ? mix(GL.dirt.px0(x, y, X, Y, f, F, map), f >= 0.53 ? [214, 164, 84] : [120, 120, 40], 0.35)
            : /* (Breakstone: Gemini's orange-tan sand) */ map.id === 'sparkfield' && f >= 0.53
              ? mix(GL.dirt.px0(x, y, X, Y, f, F, map), [96, 74, 46], 0.55)
              : map.id === 'route3' && f >= 0.6
                ? ((c) => [c[0] - 6, c[1] - 3, Math.max(0, c[2] - 9)])(GL.dirt.px0(x, y, X, Y, f, F, map))
                : map.id === 'mossgrove' && f >= 0.6
                  ? ((c) => [c[0] - 5, c[1] - 3, Math.max(0, c[2] - 7)])(GL.dirt.px0(x, y, X, Y, f, F, map))
                  : /* (Mossgrove, Gemini replica: its trail a touch darker and more orange, measured; blind round 1: not too dark) */ GEM_TEMPERATE.has(
                        map.id,
                      ) &&
                      map.id !== 'route3' &&
                      f >= 0.6
                    ? /* (Route 3, blind round 1: its Gemini path a touch darker and browner than the shared tan) */ ((c) => [
                        Math.min(255, c[0] + 6),
                        Math.min(255, c[1] + 8),
                        c[2] + 14,
                      ])(GL.dirt.px0(x, y, X, Y, f, F, map))
                    : GL.dirt.px0(x, y, X, Y, f, F, map),
    /* (Route 1, blind round 3: the path a little paler and less orange) */ px0: (x, y, X, Y, f, F, map) => {
      const BP = PATHS[map.biome];
      if (BP)
        return f < 0.56
          ? BP[0]
          : hash(X, Y, 23) < (map.id === 'route7' ? 0.1 : 0.04)
            ? BP[0]
            : /* (Route 7, blind round 2: Gemini's road more speckled) */ band(BP, x, y, 9, 104);
      if (f < 0.53) return BAYER[(Y & 3) * 4 + (X & 3)] < 0.55 ? [64, 112, 30] : [92, 128, 40];
      if (f < 0.6) {
        /* (reference B: a mossy green fringe along the path) */ const q = (f - 0.515) / 0.085,
          b = BAYER[(Y & 3) * 4 + (X & 3)];
        if (b > q * 1.15) return mix(GL.grass.px(x, y, X, Y), [150, 150, 84], 0.3);
        return mix(C.dirt[0], [190, 158, 100], 0.6 * (1 - q));
      }
      /* (polish: worn grass dithers into the path) */ const t = smooth(x, y, 9, 21) * 0.7 + smooth(x, y, 3, 22) * 0.3,
        h = hash(X, Y, 23),
        moss = smooth(x, y, 11, 24) * 0.7 + smooth(x, y, 3, 25) * 0.3;
      const mT = map.id === 'mossgrove' ? 0.8 : 0.78;
      if (moss > mT) return BAYER[(Y & 3) * 4 + (X & 3)] < (moss - mT) * 6 ? [80, 124, 36] : [150, 140, 66];
      /* (Mossgrove, blind rounds 1-2: moss patches on the trail a little smaller) */ return h < 0.035
        ? C.dirtD
        : h < 0.05
          ? C.dirtL
          : C.dirt[Math.min(2, Math.floor(t * 3.2))];
    },
  },
  sand: {
    id: 2,
    layer: 3,
    wob: 0.18,
    under: 'sw',
    px: (x, y, X, Y, f, F, map) => {
      const n = smooth(x, y, 10, 21) * 0.88 + hash(X, Y, 22) * 0.12;
      let c = C.sand[Math.min(2, Math.floor(n * 3.2))];
      if (hash(X, Y, 23) < 0.012) c = C.sandD;
      if (F.water && F.water(x, y) > 0.3 && !GEM_TEMPERATE.has(map.id)) c = F.water(x, y) > 0.4 ? C.sandWet : mix(c, C.sandWet, 0.5);
      return f < 0.56 ? mix(c, (BIOME_BASE[map.biome] || 'grass') === 'grass' ? C.grass[0] : C.sandD, 0.35) : c;
    },
  },
  desert: {
    id: 4,
    layer: 1,
    wob: 0.2,
    mark: [DESERT[1], DESERT[4]],
    px: (x, y, X, Y, f) => {
      const r = Math.sin((y + smooth(x, y, 30, 91) * 34) * 0.22);
      let c = band(DESERT, x, y, 18, 92);
      {
        const d = (y * 0.6 + x * 0.25 + smooth(x, y, 48, 300) * 90) / 38,
          fr = d - Math.floor(d);
        if (fr < 0.06) c = DESERT[4];
        else if (fr < 0.2) c = mix(c, DESERT[1], 0.45 * (1 - (fr - 0.06) / 0.14));
      }
      /* (dunes: a lit crest, the lee in shade) */ if (r > 0.97) c = DESERT[1];
      else if (r > 0.9) c = DESERT[3];
      return f < 0.55 ? DESERT[1] : c;
    },
  },
  snow: { id: 5, layer: 1, wob: 0.2, mark: [SNOW[1], SNOW[4]], px: (x, y, X, Y, f) => (f < 0.55 ? SNOW[1] : band(SNOW, x, y, 16, 93)) },
  paving: {
    id: 14,
    layer: 2.5,
    big: 0.1,
    wob: 0.08,
    px: (x, y, X, Y, f, F, map) => {
      if (map.id === 'frostmere') {
        if (f < 0.54)
          return [150, 164, 190]; /* (Frostmere: grey-blue granite setts swept clear round the hearth, snow packed in the joints) */
        const row = Math.floor(Y / 8),
          sx = X + (row % 2) * 6,
          seam = Y % 8 === 7 || sx % 12 === 11,
          h0 = hash(Math.floor(sx / 12), row, 2710);
        if (seam) return smooth(x, y, 9, 2712) < 0.55 ? [236, 242, 250] : [96, 108, 128];
        let c = Y % 8 === 0 ? [176, 186, 202] : h0 < 0.3 ? [126, 136, 154] : h0 < 0.75 ? [142, 152, 170] : [158, 166, 182];
        if (smooth(x, y, 14, 2711) < 0.32) c = mix(c, [236, 242, 250], 0.55);
        return c;
      }
      if (map.id === 'mistral') {
        if (f < 0.54) return [150, 154, 160]; /* (Mistral Heights: whitewashed limestone flags in offset rows, pale grey joints) */
        const row = Math.floor(Y / 9),
          sx = X + (row % 2) * 7,
          seam = Y % 9 === 8 || sx % 14 === 13,
          h0 = hash(Math.floor(sx / 14), row, 2610);
        if (seam) return [176, 180, 188];
        let c = Y % 9 === 0 ? [252, 252, 250] : h0 < 0.3 ? [222, 224, 226] : h0 < 0.75 ? [234, 235, 236] : [244, 244, 242];
        if (smooth(x, y, 16, 2611) < 0.3) c = mix(c, [200, 204, 196], 0.35);
        return c;
      }
      if (map.id === 'ironvale') {
        if (f < 0.54) return [40, 40, 46];
        /* (Ironvale: blue-grey granite setts in offset rows, sooty seams) */ const row = Math.floor(Y / 8),
          sx = X + (row % 2) * 6,
          seam = Y % 8 === 7 || sx % 12 === 11,
          h0 = hash(Math.floor(sx / 12), row, 2410);
        if (seam) return [44, 44, 50];
        const B = [
          [92, 94, 104],
          [104, 106, 116],
          [116, 118, 126],
          [138, 140, 146],
        ];
        let c = Y % 8 === 0 ? B[3] : B[h0 < 0.25 ? 0 : h0 < 0.7 ? 1 : 2];
        if (smooth(x, y, 18, 2412) < 0.3) c = mix(c, [60, 58, 60], 0.3);
        return c;
      }
      if (map.id === 'emberfall') {
        if (f < 0.54) return [20, 18, 20];
        /* (Emberfall: black stone streets, setts of basalt in offset rows, dark seams, a little red ash in them) */ const row = Math.floor(
            Y / 7,
          ),
          sx = X + (row % 2) * 5,
          seam = Y % 7 === 6 || sx % 10 === 9,
          h0 = hash(Math.floor(sx / 10), row, 741);
        if (seam) return hash(X, Y, 742) < 0.12 ? [96, 44, 32] : [18, 16, 18];
        const B = [
          [34, 32, 36],
          [42, 40, 44],
          [50, 47, 50],
          [66, 62, 64],
        ];
        return Y % 7 === 0 ? B[3] : B[h0 < 0.25 ? 0 : h0 < 0.65 ? 1 : 2];
      }
      if (map.id === 'duskhollow' && f < 0.56) return GL.grass.px(x, y, X, Y, 1, null, map);
      /* (Duskhollow: a dark kerb round the shrine's paving) */ if (f < 0.54 && map.id !== 'mirrormere' && map.id !== 'glimmerglade')
        return [
          104, 120, 70,
        ]; /* (polish: a plaza of laid stone, offset rows, worn seams; reference B: rings round a fountain, moss in the seams) */
      const P = [
          [168, 156, 136],
          [186, 174, 152],
          [200, 188, 166],
          [216, 206, 184],
        ],
        fo = (map.objects || []).find(
          (o) => o.kind === 'fountain' && Math.abs((o.x + o.w / 2) * T - X) < 110 && Math.abs((o.y + 1.5) * T - Y) < 80,
        );
      if (fo) {
        const cx = (fo.x + fo.w / 2) * T,
          cy = (fo.y + 1.6) * T,
          d = Math.hypot(X - cx, (Y - cy) * 1.25),
          ring = Math.floor(d / 9),
          a = Math.atan2(Y - cy, X - cx),
          seg = Math.floor((a * (3 + ring * 2)) / Math.PI);
        const seam = d % 9 < 1.2 || Math.abs(Math.sin((a * (3 + ring * 2)) / 2)) < 0.06 * (1 + 3 / (ring + 1)),
          ringBand = ring === 4 && d % 9 > 1.2;
        if (seam) return hash(seg, ring, 733) < 0.3 ? [98, 128, 56] : [142, 132, 114];
        if (ringBand) return [154, 144, 124];
        const h1 = hash(seg, ring, 732);
        return P[h1 < 0.2 ? 0 : h1 < 0.6 ? 1 : h1 < 0.9 ? 2 : 3];
      }
      const row = Math.floor(Y / 7),
        sx = X + (row % 2) * 5,
        seam = Y % 7 === 6 || sx % 10 === 9,
        h0 = hash(Math.floor(sx / 10), row, 731);
      if (map.id === 'glimmerglade') {
        // (Glimmer Glade, Gemini's Fairy design: lanes of rounded cream cobbles, pale pink seams, a soft grass edge)
        const cell = (gx, gy) => [gx * 9 + hash(gx, gy, 2004) * 5, gy * 7 + hash(gx, gy, 2005) * 4];
        let d1 = 1e9,
          d2 = 1e9,
          best = 0;
        const gx0 = Math.floor(X / 9),
          gy0 = Math.floor(Y / 7);
        for (let j = -1; j <= 1; j++)
          for (let i = -1; i <= 1; i++) {
            const [cx, cy] = cell(gx0 + i, gy0 + j),
              dd = Math.hypot(X - cx, (Y - cy) * 1.25);
            if (dd < d1) {
              d2 = d1;
              d1 = dd;
              best = (gx0 + i) * 131 + gy0 + j;
            } else if (dd < d2) d2 = dd;
          }
        if (f < 0.55) return mix(GL.grass.px(x, y, X, Y, 1, null, map), [220, 230, 170], 0.25);
        const hb = hash(best, 0, 2006);
        if (d2 - d1 < 1.2) return [214, 186, 172];
        return mix(
          [
            [236, 220, 196],
            [242, 228, 206],
            [248, 238, 218],
            [252, 244, 228],
          ][hb < 0.3 ? 0 : hb < 0.6 ? 1 : hb < 0.9 ? 2 : 3],
          [255, 252, 244],
          d1 < 2.2 ? 0.35 : 0,
        );
      }
      if (map.id === 'mirrormere') {
        // (Mirrormere, Gemini's Psychic design: the rune circle: a white marble ring round a gold-inlaid disc of grey-blue stone; the walks of rounded cream stones)
        const ex = (X + 0.5 - 22.2 * T) / (3.5 * T),
          ey = (Y + 0.5 - 11.6 * T) / (2.45 * T),
          d = Math.hypot(ex, ey);
        if (X > 17 * T && X < 27 * T && Y > 8 * T && Y < 15 * T) {
          if (d > 1) return GL.grass.px(x, y, X, Y, 1, null, map);
          const r0 = d * 3.5 * T,
            a = Math.atan2(ey, ex);
          if (d > 0.965) return [176, 164, 190];
          if (d > 0.71) {
            const seg = Math.floor(((a + Math.PI) / TAU) * 24);
            return Math.abs(Math.sin((a + Math.PI) * 12)) < 0.07
              ? [204, 196, 210]
              : hash(seg, 0, 1902) < 0.5
                ? [250, 246, 244]
                : [238, 232, 236];
          } // the marble ring in slabs
          if (d > 0.685) return [150, 120, 70];
          if (d > 0.64) return [236, 196, 96];
          if (d > 0.61) return [176, 136, 60]; // the gold rim
          if (d > 0.5 && d < 0.61) {
            const t = Math.abs(Math.sin(a * 22));
            return t > 0.6 && Math.abs(d - 0.555) < 0.03 ? [226, 190, 96] : [84, 92, 122];
          } // the band of runes
          if (d > 0.48) return [226, 190, 96];
          const sw = Math.abs(d - 0.22 - 0.1 * Math.sin(a * 2 + d * 9)) < 0.025 || (Math.abs(Math.sin(a * 3 - d * 14)) < 0.05 && d < 0.38);
          if (sw) return [232, 194, 98]; // the gold swirl in the middle
          return mix([150, 170, 190], [206, 214, 226], smooth(x, y, 6, 1903));
        }
        const cell = (gx, gy) => [gx * 10 + hash(gx, gy, 1904) * 6, gy * 8 + hash(gx, gy, 1905) * 5];
        let d1 = 1e9,
          d2 = 1e9,
          best = 0;
        const gx0 = Math.floor(X / 10),
          gy0 = Math.floor(Y / 8);
        for (let j = -1; j <= 1; j++)
          for (let i = -1; i <= 1; i++) {
            const [cx, cy] = cell(gx0 + i, gy0 + j),
              dd = Math.hypot(X - cx, (Y - cy) * 1.25);
            if (dd < d1) {
              d2 = d1;
              d1 = dd;
              best = (gx0 + i) * 131 + gy0 + j;
            } else if (dd < d2) d2 = dd;
          }
        if (f < 0.55) return [200, 184, 230];
        const hb = hash(best, 0, 1906);
        if (d2 - d1 < 1.3) return [190, 172, 168];
        return mix(
          [
            [226, 212, 196],
            [236, 224, 208],
            [244, 236, 222],
            [250, 244, 232],
          ][hb < 0.3 ? 0 : hb < 0.6 ? 1 : hb < 0.9 ? 2 : 3],
          [255, 255, 250],
          d1 < 2.5 ? 0.3 : 0,
        );
      }
      if (map.id === 'breakstone') {
        // (Breakstone, Gemini's Fighting design: the sparring ring: grey stone bricks in offset courses, a carved double circle, a low kerb, its south edge a short face)
        const e = Math.min(X - 14 * T, 21 * T - 1 - X, Y - 10 * T, 15 * T - 1 - Y),
          BP = [
            [138, 134, 124],
            [158, 154, 144],
            [172, 168, 158],
            [188, 184, 172],
          ];
        if (f < 0.55 || e < 0) return [120, 114, 102];
        if (15 * T - 1 - Y < 4) return 15 * T - 1 - Y === 0 ? [70, 66, 60] : [104, 100, 92];
        if (e < 2) return e === 0 ? [98, 94, 86] : [204, 200, 188];
        const d = Math.hypot(X - 17.5 * T, (Y - 12.4 * T) * 1.25);
        if (Math.abs(d - 30) < 1 || Math.abs(d - 35) < 1) return [118, 114, 104];
        if (d > 30 && d < 35) return [150, 146, 136];
        const row = Math.floor(Y / 6),
          sx = X + (row % 2) * 7,
          hb = hash(Math.floor(sx / 14), row, 1806);
        if (Y % 6 === 5 || sx % 14 === 13) return [124, 120, 110];
        let c = BP[hb < 0.2 ? 0 : hb < 0.55 ? 1 : hb < 0.85 ? 2 : 3];
        if (smooth(x, y, 5, 1807) > 0.74) c = mix(c, [126, 150, 76], 0.35);
        return c;
      }
      if (map.id === 'wyrmscale') {
        // (Wyrmscale, Gemini's Dragon design: pale old flagstones, moss in the seams, a carved ring round the statue; cobbles on the walks)
        const plaza = X >= 5 * T && X < 13 * T && Y >= 7 * T && Y < 13 * T,
          WP = [
            [150, 142, 124],
            [172, 164, 144],
            [188, 180, 160],
            [204, 196, 176],
          ];
        if (f < 0.55) return [128, 120, 100];
        if (plaza) {
          const d = Math.hypot(X - 9.5 * T, (Y - 9.6 * T) * 1.15);
          if (Math.abs(d - 40) < 1.2 || Math.abs(d - 46) < 1.2) return [120, 112, 96];
          if (d > 40 && d < 46) return smooth(x, y, 4, 1605) > 0.62 ? [112, 150, 70] : [160, 152, 132];
          {
            const e = Math.min(X - 5 * T, 13 * T - 1 - X, Y - 7 * T, 13 * T - 1 - Y);
            if (X >= 8 * T + 2 && X < 11 * T - 2 && Y >= 13 * T - 12) {
              const k4 = (13 * T - 1 - Y) % 4;
              return X < 8 * T + 4 || X >= 11 * T - 4
                ? [92, 86, 74]
                : k4 === 3
                  ? [214, 206, 184]
                  : k4 === 0
                    ? [96, 90, 78]
                    : [170, 162, 142];
            }
            /* (blind round 2: three steps cut into the kerb) */ if (e < 6) {
              if (13 * T - 1 - Y < 4 && e === 13 * T - 1 - Y) return Y >= 13 * T - 2 ? [78, 72, 62] : [126, 118, 102];
              return e === 0 ? [92, 86, 74] : e === 5 ? [120, 112, 96] : (X + Y * 3) % 14 === 0 ? [120, 112, 96] : [204, 196, 174];
            }
          } // (blind round 1: a raised kerb of long stones round the plaza, its south edge a low face)
          const row = Math.floor(Y / 8),
            sx = X + (row % 2) * 6,
            hb = hash(Math.floor(sx / 12), row, 1606);
          if (Y % 8 === 7 || sx % 12 === 11) return hb < 0.3 || smooth(x, y, 6, 1607) > 0.6 ? [98, 136, 60] : [124, 116, 100];
          let c = WP[hb < 0.2 ? 0 : hb < 0.55 ? 1 : hb < 0.85 ? 2 : 3];
          if (smooth(x, y, 5, 1608) > 0.7) c = mix(c, [108, 150, 66], 0.55);
          return c;
        }
        const cell = (gx, gy) => [gx * 9 + hash(gx, gy, 1609) * 6, gy * 7 + hash(gx, gy, 1610) * 5];
        let d1 = 1e9,
          d2 = 1e9,
          best = 0;
        const gx0 = Math.floor(X / 9),
          gy0 = Math.floor(Y / 7);
        for (let j = -1; j <= 1; j++)
          for (let i = -1; i <= 1; i++) {
            const [cx, cy] = cell(gx0 + i, gy0 + j),
              dd = Math.hypot(X - cx, (Y - cy) * 1.2);
            if (dd < d1) {
              d2 = d1;
              d1 = dd;
              best = (gx0 + i) * 131 + gy0 + j;
            } else if (dd < d2) d2 = dd;
          }
        const hb = hash(best, 0, 1611);
        if (d2 - d1 < 1.1) return hb < 0.25 ? [100, 138, 62] : [118, 110, 94];
        return mix(WP[hb < 0.3 ? 0 : hb < 0.6 ? 1 : hb < 0.9 ? 2 : 3], [232, 226, 208], d1 < 2 ? 0.15 : 0);
      }
      if (map.id === 'duskhollow') {
        // (Duskhollow's shrine: old blue-grey slabs, cracked, moss in the seams)
        // (blind rounds 2-4: worn slabs laid flat in the ground: medium, irregular, low contrast, moss and grass growing through the gaps; no kerb, no relief)
        const cell = (gx, gy) => [gx * 11 + hash(gx, gy, 1322) * 8, gy * 9 + hash(gx, gy, 1323) * 6];
        let d1 = 1e9,
          d2 = 1e9,
          best = 0;
        const gx0 = Math.floor(X / 11),
          gy0 = Math.floor(Y / 9);
        for (let j = -1; j <= 1; j++)
          for (let i = -1; i <= 1; i++) {
            const [cx, cy] = cell(gx0 + i, gy0 + j),
              dd = Math.hypot(X - cx, (Y - cy) * 1.2);
            if (dd < d1) {
              d2 = d1;
              d1 = dd;
              best = (gx0 + i) * 131 + gy0 + j;
            } else if (dd < d2) d2 = dd;
          }
        const hb = hash(best, 0, 1324),
          e = d2 - d1,
          gr = smooth(x, y, 10, 1327);
        if (hb < 0.13 || gr > 0.7) return GL.grass.px(x, y, X, Y, 1, null, map); // (a slab gone, grass in its place)
        if (e < 1.2) return hb < 0.5 ? [40, 74, 62] : [52, 58, 76];
        const DP = [
          [78, 84, 104],
          [86, 92, 112],
          [94, 100, 120],
          [102, 108, 126],
        ];
        let c = DP[hb < 0.35 ? 0 : hb < 0.65 ? 1 : hb < 0.9 ? 2 : 3];
        if (smooth(x, y, 5, 1328) > 0.66) c = mix(c, [56, 96, 74], 0.5);
        return c;
      }
      if (seam) return hash(Math.floor(sx / 10), row, 734) < 0.18 ? [98, 128, 56] : [142, 132, 114];
      return P[h0 < 0.2 ? 0 : h0 < 0.6 ? 1 : h0 < 0.9 ? 2 : 3];
    },
  },
  ice: {
    id: 6,
    layer: 5,
    big: 0.2,
    px: (x, y, X, Y, f) => {
      if (f < 0.56) return ICE[0];
      const s = (X + Y * 2) % 23;
      return s === 0 || s === 1 ? ICE[4] : band(ICE, x, y, 20, 94);
    },
  },
  volcanic: {
    id: 7,
    layer: 1,
    wob: 0.18,
    mark: [VOLC[1], VOLC[4]],
    px: (x, y, X, Y, f, F, map) => {
      const cr = smooth(x, y, 7, 95),
        c = f < 0.55 ? VOLC[1] : cr > 0.48 && cr < 0.5 ? VOLC[0] : band(VOLC, x, y, 14, 96);
      if (!VOLC8.has(map?.id) || map.id === 'emberfall') return c;
      /* (Route 8, Gemini replica: dark pebbles strewn over the floor) */ if (f >= 0.55 && hash((X / 3) | 0, (Y / 3) | 0, 97) < 0.035)
        return hash(X, Y, 98) < 0.3 ? [92, 80, 70] : [34, 28, 24];
      return [c[0] * 0.75, c[1] * 0.68, c[2] * 0.56];
    },
  }, // (Route 8, Gemini replica: the valley floor a darker, warmer brown, measured: 90,77,68 -> Gemini 71,56,41)
  cave: { id: 8, layer: 1, mark: [CAVE[1], CAVE[4]], px: (x, y) => band(CAVE, x, y, 12, 97) },
  seabed: {
    id: 9,
    layer: 1,
    wob: 0.2,
    mark: [SEABED[1], SEABED[4]],
    px: (x, y) => {
      const r = Math.sin((x * 0.5 + y + smooth(x, y, 20, 98) * 18) * 0.5);
      return r > 0.9 ? SEABED[4] : band(SEABED, x, y, 16, 99);
    },
  },
  cloud: { id: 10, layer: 4, wob: 0.22, px: (x, y, X, Y, f) => (f < 0.56 ? CLOUD[1] : f < 0.62 ? CLOUD[2] : band(CLOUD, x, y, 10, 100)) },
  sky: { id: 11, layer: 0, px: (x, y) => SKY[smooth(x, y, 40, 101) < 0.5 ? 0 : 1] },
  lava: {
    id: 12,
    layer: 6,
    wob: 0.16,
    big: 0.3,
    px: (x, y, X, Y, f, F, map) => {
      const L = VOLC8.has(map?.id) ? R8LAVA : LAVA;
      if (f < 0.57) return VOLC[0];
      if (f < 0.62) return L[1];
      if (L === R8LAVA) {
        const m = smooth(x, y, 9, 103) * 0.75 + smooth(x, y, 3, 104) * 0.25;
        const ct = map.id === 'cinderhorn' ? 0.53 : 0.6;
        if (m > ct) return m > ct + 0.08 ? [190, 36, 4] : L[1];
        /* (Mt. Cinderhorn: more red crust, as Gemini's) */ if (m < (map.id === 'cinderhorn' ? 0.16 : 0.24)) return L[4];
      }
      /* (Route 8, Gemini replica: dark red crust mottling the lava) */ return band(L, x, y, 9, 102);
    },
  },
  water: {
    id: 3,
    layer: 7,
    at: 0.55,
    wob: 0.12,
    big: 0.3,
    under: 'qh',
    px: (x, y, X, Y, f, F, map) => {
      const deep = Math.min(1, (f - 0.55) * 3),
        n = smooth(x, y, 14, 11),
        Wp0 = map.id === 'sourmire' ? null : 0,
        Wp =
          map.id === 'glimmerglade'
            ? GLWATER
            : map.id === 'sparkfield'
              ? SPARKWATER
              : map.id === 'wyrmscale'
                ? WYRMWATER
                : map.id === 'mirrormere'
                  ? MMWATER
                  : map.id === 'breakstone'
                    ? BRKWATER
                    : map.id === 'duskhollow'
                      ? DUSKWATER
                      : map.id === 'route2'
                        ? R2WATER
                        : map.id === 'route3'
                          ? R3WATER
                          : map.id === 'mossgrove'
                            ? MOSSWATER
                            : map.id === 'route4'
                              ? R4WATER
                              : GEM_TEMPERATE.has(map.id)
                                ? R1WATER
                                : map.id === 'emberfall'
                                  ? EMBERSPRING
                                  : map.biome === 'volcano'
                                    ? HOTSPRING
                                    : map.biome === 'cave'
                                      ? CAVEWATER
                                      : map.biome === 'snow'
                                        ? COLDWATER
                                        : C.water;
      if (Wp0 === null) {
        const bq = BAYER[(Y & 3) * 4 + (X & 3)],
          st = (v0) => Math.max(0, Math.min(1, Math.floor(v0 * 4 + bq) / 4)),
          gk = st(bogGreen(x, y)),
          pk = st(Math.max(0, Math.min(1, (11 - x / T) / 6)) * (0.55 + smooth(x, y, 20, 1504) * 0.45)),
          /* (round 4: "a smeared gradient in two hues", "airbrushed, not pixel art": the hues go in four steps with a dithered edge, and so do the swirls) */ P0 =
            BOGPURPLE.map((c, j) =>
              mix(
                mix(mix(c, BOGPINK[j], pk), BOGGREEN[j], gk),
                [
                  [24, 90, 120],
                  [40, 140, 170],
                  [70, 190, 200],
                  [190, 250, 250],
                ][j],
                Math.max(0, 0.6 - Math.abs(gk - 0.45) * 2.2),
              ),
            ),
          sw = smooth(x + smooth(x, y, 22, 1503) * 40, y, 16, 1502),
          v =
            sw * 0.75 +
            (1 - deep) * 0.2 +
            (BAYER[(Y & 3) * 4 + (X & 3)] - 0.5) * 0.1; /* (Sourmire: glowing toxic water, swirls of light through it) */
        if (f < 0.6) return mix(P0[1], P0[2], 0.6);
        const vv = Math.max(0, Math.min(2.6, (v - 0.14) * 4.2)),
          j = Math.min(2, Math.floor(vv));
        return (vv - j) * (j === 2 ? 0.5 : 1) > 0.5 ? P0[j + 1] : P0[j];
      }
      if (map.id === 'saltreach') {
        const SW = [
            [78, 202, 208],
            [62, 152, 178],
            [53, 116, 160],
          ],
          t = Math.max(
            0,
            Math.min(
              2,
              (Y -
                (() => {
                  const tx = Math.floor(X / T);
                  let k = map.firstWater(tx);
                  while (k > 0 && map.at(tx, k - 1) === 'B') k--;
                  if (map._shore == null) {
                    const all = [];
                    for (let i = 0; i < map.w; i++) {
                      const q = map.firstWater(i);
                      if (q > 0 && q < map.h) all.push(q);
                    }
                    all.sort((a, b) => a - b);
                    map._shore = all.length ? all[all.length >> 1] : 0;
                  }
                  return k > map._shore + 2
                    ? map._shore
                    : k; /* (round 4: "a rectangular region of differently tinted water surrounds the lighthouse rock": under a rock the band began again; there the beach's own line holds) */
                })() *
                  T) /
                (0.85 * T) +
                (BAYER[(Y & 3) * 4 + (X & 3)] - 0.5) * 0.35,
            ),
          ),
          j = Math.min(1, Math.floor(t)); // (Saltreach, blind round 3: Gemini's harbour water a lighter blue with a bright cyan surf band along the beach, measured on c1_r2; set before the map's grade; round 4: the band starts at the shore, not again under a pier's end)
        return f < 0.6 ? [150, 222, 224] : mix(SW[j], SW[j + 1], t - j);
      }
      if (map.id === 'route5') {
        const MS = map.scaledBy || 1;
        if (X >= 30.5 * T * MS && X < 35.5 * T * MS && Y >= 16 * T * MS && Y < 21 * T * MS)
          return f < 0.62 ? [132, 200, 222] : mix([60, 146, 204], [100, 182, 222], n);
      } // (Route 5, blind round 3: Gemini's tide pool a lighter, clear cyan, not the sea's deep blue)
      if (map.id === 'route4')
        return f < 0.62
          ? Wp[3]
          : mix(
              Wp[3],
              Wp[1],
              Math.max(0, Math.min(1, (deep - 0.45) / 0.45 + (n - 0.5) * 0.25 + (BAYER[(Y & 3) * 4 + (X & 3)] - 0.5) * 0.3)),
            ); // (Route 4, Gemini replica: a bluer band along the banks, the open water greener; blind round 3: a smooth fade, no darker mottling)
      return f < 0.62 ? Wp[3] : Wp[deep > 0.85 ? 1 : n < 0.42 - deep * 0.2 ? 2 : deep < 0.25 ? 3 : 1];
    },
  },
  deep: {
    id: 13,
    layer: 8,
    at: 0.55,
    wob: 0.12,
    px: (x, y, X, Y, f, F, map) => {
      const rf = smooth(x, y, 26, 301);
      if (f > 0.7 && rf > 0.74 + (BAYER[(Y & 3) * 4 + (X & 3)] - 0.5) * 0.05) {
        const k = hash(X, Y, 302),
          cl = smooth(x, y, 5, 308);
        /* (reef shallows: a soft dithered rim, sand-and-weed floor, a few coral heads) */ if (rf < 0.77)
          return BAYER[(Y & 3) * 4 + (X & 3)] < 0.5 ? [44, 110, 160] : [52, 128, 170];
        if (cl > 0.72) return cl > 0.8 ? [226, 140, 160] : cl > 0.745 ? [196, 96, 132] : [128, 62, 104];
        /* (round 4: "teal blobs speckled with pink noise, like mould". A coral head is a lump now: a dark rim, a body, a lit top; no single-pixel specks) */ if (
          cl < 0.2
        )
          return [40, 104, 120];
        return smooth(x, y, 7, 303) > 0.5 ? [72, 158, 178] : [60, 142, 168];
      }
      const n = smooth(x, y, 16, 103),
        fx = x / T - 0.5,
        fy = y / T - 0.5,
        ix = Math.floor(fx),
        iy = Math.floor(fy),
        tx0 = fx - ix,
        ty0 = fy - iy,
        hv = (i, j) => (map.at(i, j) === 'h' ? 1 : 0);
      const dv =
          hv(ix, iy) * (1 - tx0) * (1 - ty0) +
          hv(ix + 1, iy) * tx0 * (1 - ty0) +
          hv(ix, iy + 1) * (1 - tx0) * ty0 +
          hv(ix + 1, iy + 1) * tx0 * ty0 +
          (smooth(x, y, 5, 306) - 0.5) * 0.25,
        dive = dv > 0.45;
      /* (a dive spot: a round dark pool over its tiles) */ if (dive) return n < 0.5 ? [22, 40, 92] : [30, 52, 110];
      if (f < 0.62) return map.id === 'saltreach' ? [53, 116, 160] : C.water[1];
      /* (art pass 2026-11-27: the open sea in soft dithered bands and long swells, not flat camouflage patches) */
      const sw = Math.sin((y * 0.55 + x * 0.12 + smooth(x, y, 40, 307) * 14) * 0.9) * 0.5 + 0.5,
        v = n * 0.75 + sw * 0.25 + (BAYER[(Y & 3) * 4 + (X & 3)] - 0.5) * 0.14;
      if (map.id === 'saltreach') {
        const tx = Math.floor(X / T),
          ty = Math.floor(Y / T);
        let k = 0;
        while (k < 3 && 'qh'.includes(map.at(tx, ty - 1 - k))) k++; // (round 4: "a perfectly straight horizontal seam separates the light shallow water from the deep water across the whole screen": the harbour's blue thins out into the open sea over three tiles, dithered)
        if ((k + Y / T - ty) / 3 + (smooth(x, y, 9, 309) - 0.5) * 0.3 < BAYER[(Y & 3) * 4 + (X & 3)] * 0.9 + 0.05) return [53, 116, 160];
      }
      const SEA = [
        [30, 64, 140],
        [36, 76, 158],
        [42, 88, 172],
        [50, 100, 186],
      ];
      return v > 0.8 && sw > 0.9 ? [86, 140, 206] : SEA[Math.max(0, Math.min(3, Math.floor(v * 4)))];
    },
  },
};
// (Route 6, Gemini replica: bright cyan lagoons round two islets and under the east cliffs: full over their shallows, a smooth fade at
// the edge, and a softer glow over the open sea round them; the reef's coral keeps its own colours. Blind round 1: no dithered edge)
for (const k of ['water', 'deep']) {
  const p0 = GL[k].px;
  GL[k].px = (x, y, X, Y, f, F, map) => {
    const c = p0(x, y, X, Y, f, F, map);
    if (map?.id !== 'route6') return c;
    const ch = map.at(Math.floor(X / T), Math.floor(Y / T));
    if (ch === 'h' || ch === 'F') return c;
    if (k === 'deep' && c[0] > 150)
      return c[1] > 180 && c[2] < 140 ? [60, 142, 168] : [Math.min(255, c[0] * 1.08), c[1] * 0.8, c[2] * 0.95]; // (blind round 4: Gemini's coral a brighter pink, no yellow specks)
    if (k === 'deep' && c[1] > c[2] * 0.72) return [c[0] * 0.85, Math.min(255, c[1] * 1.05), c[2] * 0.97]; // (blind round 1: the reefs a touch greener and brighter)
    const q = lagoonQ(map, X, Y),
      gA = lagoonQ(map, X, Y, true),
      a = k === 'water' && !gA ? Math.max(0, Math.min(1, (1.2 - q) / 0.2)) : Math.max(0, Math.min(gA || 0.6, (1 - q) / 0.6)); // (blind round 2: the shallows all lagoon, no rim; round 3: only a faint glow over the sea round them, the lagoon keeps its shape)
    return a > 0 ? mix(c, lagoonPx(map, x, y, X, Y, q, smooth(x, y, 14, 11)), a) : c;
  };
}
// (Pearlcove, Gemini replica: the shallows round the wreck a clear light cyan, as Gemini's c0_r2; the lagoon by the stilt huts and
// the rest keep the teal of its other pieces; an ellipse round 8.5,32 (9 x 6 tiles before the scaling) with a soft fade)
{
  const p0 = GL.water.px;
  GL.water.px = (x, y, X, Y, f, F, map) => {
    const c = p0(x, y, X, Y, f, F, map);
    if (map?.id !== 'pearlcove') return c;
    const MS = (map.scaledBy || 1) * T,
      q = ((X / MS - 8.5) / 9) ** 2 + ((Y / MS - 32) / 6) ** 2,
      a = Math.max(0, Math.min(1, (1 - q) / 0.35));
    return a > 0 ? mix(c, f < 0.62 ? [120, 200, 212] : mix([40, 136, 160], [56, 152, 172], smooth(x, y, 14, 11)), a) : c;
  };
}
// tall grass of each biome: its blade palette, the dark bed under it and how much it sways
const TALL = {
  g: { pal: TG, floor: [C.tallFloor, C.tallFloorD], sway: 1 },
  y: {
    pal: [
      [96, 72, 30],
      [150, 116, 52],
      [190, 152, 72],
      [222, 190, 104],
      [244, 222, 150],
    ],
    floor: [
      [188, 150, 92],
      [170, 132, 78],
    ],
    sway: 0.8,
  },
  Y: {
    pal: [
      [60, 96, 110],
      [110, 150, 160],
      [160, 196, 204],
      [214, 236, 240],
      [250, 252, 255],
    ],
    floor: [
      [190, 206, 222],
      [170, 188, 208],
    ],
    sway: 0.7,
  },
  a: {
    pal: [
      [40, 34, 34],
      [80, 70, 66],
      [112, 100, 92],
      [150, 138, 126],
      [200, 190, 176],
    ],
    floor: [
      [56, 46, 42],
      [46, 38, 34],
    ],
    sway: 0.6,
  },
  K: {
    pal: [
      [10, 50, 40],
      [20, 90, 64],
      [34, 130, 84],
      [70, 170, 110],
      [140, 220, 160],
    ],
    floor: [
      [50, 96, 120],
      [40, 84, 108],
    ],
    sway: 2,
  },
  u: {
    pal: [
      [34, 28, 26],
      [70, 60, 52],
      [100, 88, 76],
      [130, 116, 100],
      [168, 152, 132],
    ],
    floor: [
      [84, 70, 56],
      [72, 60, 48],
    ],
    sway: 0,
  },
  Z: {
    pal: [
      [160, 186, 220],
      [214, 228, 244],
      [236, 244, 252],
      [248, 252, 255],
      [255, 255, 255],
    ],
    floor: [
      [220, 232, 248],
      [206, 220, 240],
    ],
    sway: 0.6,
  },
};
const REEFKELP = {
  ...TALL.K,
  pal: TALL.K.pal.map(([r, g, b]) => [Math.round(r * 0.72), Math.round(g * 0.74), Math.round(b * 0.62)]),
  floor: [
    [34, 84, 92],
    [28, 72, 80],
  ],
}; // (Sunken Reef, Gemini replica: the kelp darker and greener, 46,121,104 -> Gemini about 34,90,69)
const PCTALL = {
  ...TALL.g,
  pal: [
    [0, 46, 6],
    [0, 80, 10],
    [0, 104, 11],
    [16, 126, 12],
    [47, 157, 25],
  ],
}; // (Pearlcove, Gemini replica: the tall grass a deeper, purer green, 37,103,34 -> Gemini 10,107,25)
const R7TALL = {
  ...TALL.y,
  pal: [
    [120, 84, 30],
    [186, 146, 62],
    [220, 180, 84],
    [242, 208, 110],
    [252, 232, 150],
  ],
  floor: [
    [190, 146, 76],
    [168, 126, 62],
  ],
}; // (Route 7, Gemini replica, blind round 1: the desert grass an amber gold, Gemini 166,108,39 / 216,157,68 after the grade, not straw yellow)
const SPARKBRUSH = {
  pal: [
    [56, 54, 8],
    [150, 130, 18],
    [214, 190, 34],
    [242, 220, 58],
    [255, 246, 132],
  ],
  floor: [
    [44, 62, 14],
    [34, 50, 10],
  ],
  sway: 1,
};
const BUILDINGS = new Set(['house', 'bighouse', 'center', 'mart', 'gym', 'lab']);
const PATHS = {
  volcano: [
    [70, 62, 58],
    [136, 126, 116],
    [148, 138, 128],
    [160, 150, 140],
    [182, 172, 160],
  ],
  snow: [
    [150, 166, 190],
    [196, 208, 224],
    [206, 216, 230],
    [216, 226, 238],
    [232, 238, 246],
  ],
  cave: [
    [80, 66, 52],
    [140, 120, 96],
    [150, 130, 104],
    [162, 142, 114],
    [180, 160, 130],
  ],
  desert: [
    [130, 92, 52],
    [176, 134, 82],
    [184, 144, 90],
    [192, 152, 98],
    [210, 174, 120],
  ],
};
const SHADE = {
  grass: [36, 90, 40],
  grassy: [36, 90, 40],
  /* (blind A/B round 2: shadows on grass a little blue) */ dirt: [130, 96, 54],
  sand: [176, 146, 96],
  desert: [160, 116, 64],
  snow: [146, 166, 200],
  ice: [96, 146, 196],
  volcanic: [22, 16, 14],
  cave: [34, 26, 20],
  seabed: [28, 60, 88],
  cloud: [150, 176, 214],
  sky: [90, 140, 200],
  lava: [90, 20, 10],
  water: [30, 70, 150],
  deep: [20, 40, 90],
  scorch: [20, 14, 10],
};
const KIND_NAME = Object.fromEntries(Object.entries(GL).map(([k, v]) => [v.id, k]));

// ---------------------------------------------------------------- sprites
let SPR = null;
function sprites() {
  if (SPR) return SPR;
  // round HGSS trees: overlapping round lobes, lit top-left, ink under each lobe and round the crown, a short trunk
  const mkTrees = (PALS, TH) => {
    const trees = []; // (PALS, TH: a map's own crown palettes and band thresholds; Route 1's Gemini replica)
    for (let v = 0; v < 12; v++) {
      const pal = PALS[v % 3],
        w = 28 + Math.floor(hash(v, 1, 300) * 12),
        ch = Math.round(w * (1.05 + hash(v, 2, 300) * 0.2)),
        PADT = 9,
        cw = w + 18,
        hh = ch + 10 + PADT,
        S = sprite(cw, hh); /* (polish 2026-11-27: room for every lobe: the crowns were cut flat at the canvas edge) */
      const tx = Math.round(cw / 2),
        base = hh - 2;
      for (let y = base - 11; y <= base; y++)
        for (let x = tx - 3; x <= tx + 2; x++)
          S.put(x, y, x === tx + 2 || x === tx - 3 ? [56, 36, 20] : x < tx ? [136, 92, 48] : [100, 64, 32]);
      S.put(tx - 4, base, [56, 36, 20]);
      S.put(tx + 3, base, [56, 36, 20]);
      const lobes = [];
      for (let r = 0; r < 3; r++) {
        const u = (r + 0.5) / 3,
          cy = PADT + 3 + (ch - 14) * u,
          rowW = w * (0.6 + 0.4 * Math.sin(u * Math.PI * 0.85 + 0.3)),
          n = r + 1;
        for (let i = 0; i < n; i++)
          lobes.push({
            x: cw / 2 + (i - (n - 1) / 2) * (rowW / n) * 0.9 + (hash(v, r * 7 + i, 301) - 0.5) * 3,
            y: cy + 2 + (hash(v, r * 7 + i, 302) - 0.5) * 2,
            r: (rowW / (n + 0.4)) * 0.72 + 4 + hash(v, r * 7 + i, 303) * 2,
          });
      }
      const inside = (x, y) => lobes.some((q) => Math.hypot(x - q.x, (y - q.y) * 1.08) < q.r);
      for (const q of lobes)
        for (let y = Math.floor(q.y - q.r - 1); y <= q.y + q.r + 1; y++)
          for (let x = Math.floor(q.x - q.r - 1); x <= q.x + q.r + 1; x++) {
            const dx = x + 0.5 - q.x,
              dy = y + 0.5 - q.y,
              dd = Math.hypot(dx, dy * 1.08);
            if (dd > q.r) continue;
            const s =
              0.55 -
              (dx * 0.45 + dy * 0.6) / q.r +
              (TH[3] == null
                ? (hash(x, y, v) - 0.5) * 0.22
                : (hash(x >> 1, y >> 1, v) - 0.5) * TH[3] +
                  (hash(x, y, v) - 0.5) * 0.06 +
                  Math.sin(dd * 0.9 + hash(Math.round(q.x), Math.round(q.y), v + 11) * 6) * 0.05) -
              Math.max(0, (y - PADT) / ch - 0.3) * 1.1 -
              Math.max(0, (x - cw / 2) / cw) *
                0.6; /* (reference B: the crown lit as one mass from the top left; its lower and right lobes in shade) */
            let band = s > TH[0] ? 4 : s > TH[1] ? 3 : s > TH[2] ? 2 : 1; // (reference B: most of the crown in deep green, only the sunlit top golden)
            if (dd > q.r - 1.3 && dy > -q.r * 0.2) band = 0;
            else if (dd > q.r - (TH[4] || 2.4) && dy > q.r * 0.25) band = Math.min(band, 1);
            if (band >= 2 && hash(x, y, v + 7) < (TH[5] ?? 0.1)) band--;
            if (band === 3 && hash(x >> 1, y >> 1, v + 9) < (TH[6] ?? 0.06))
              band = 4; /* (blind A/B round 2: dithered ochre speckle highlights, as the reference) */
            S.put(x, y, pal[band]);
          }
      const snap = new Uint8ClampedArray(S.d);
      for (let y = 0; y < hh; y++)
        for (let x = 0; x < cw; x++) {
          if (snap[(y * cw + x) * 4 + 3]) continue;
          if (
            [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1],
            ].some(([a, b]) => {
              const X = x + a,
                Y = y + b;
              return X >= 0 && Y >= 0 && X < cw && Y < hh && snap[(Y * cw + X) * 4 + 3] && inside(X + 0.5, Y + 0.5);
            })
          )
            S.put(x, y, pal[0]);
        }
      trees.push({ cv: S.done(), cw, hh, w, split: hh - 13 }); // (the whole crown sways over the trunk: a split through the crown tore it by a pixel)
    }
    return trees;
  };
  const trees = mkTrees(TREE_PALS, [1.1, 0.8, 0.34]),
    treesR1 = mkTrees(R1_TREE_PALS, [1.12, 0.98, 0.52, 0.2, 3.6, 0.04, 0.045]),
    treesR2 = mkTrees(R2_TREE_PALS, [1.06, 0.72, 0.4, 0.2, 3.6, 0.04, 0.045]),
    treesR3 = mkTrees(R3_TREE_PALS, [1.1, 0.8, 0.36, 0.2, 3.6, 0.04, 0.05]),
    treesMoss = mkTrees(
      MOSS_TREE_PALS,
      [1.12, 0.9, 0.46, 0.2, 3.6, 0.04, 0.045],
    ); /* (Route 2, blind round 1: more of each crown in the lit lime mid) */ /* (blind round 2: smooth highlight strokes along each crown's curve, less speckle, a deeper shade crescent under each rim) */
  // tall-grass tufts (10 x 11): a scalloped clump of leaf tips, light at the tips, dark at the foot, a crease in each valley
  const tuft = (prof, TG) => {
    const S = sprite(10, 11);
    for (let x = 0; x < 10; x++) {
      const top = prof[x],
        peak = (x === 0 || prof[x - 1] >= top) && (x === 9 || prof[x + 1] >= top),
        valley = x > 0 && prof[x - 1] < top && x < 9 && prof[x + 1] < top,
        lit = x > 0 && prof[x - 1] > top;
      for (let y = top; y < 11; y++) {
        const d = y - top;
        let c = d === 0 ? (valley ? TG[0] : peak || lit ? TG[4] : TG[3]) : d <= 2 ? (lit || peak ? TG[3] : TG[2]) : d <= 5 ? TG[2] : TG[1];
        if (x === 0 || x === 9) c = d === 0 ? TG[1] : TG[d > 4 ? 0 : 1];
        if (d >= 1 && d <= 2 && valley) c = TG[1];
        S.put(x, y, c);
      }
    }
    return S.done();
  };
  const PROFS = [
    [4, 2, 0, 2, 4, 3, 1, 3, 5, 7],
    [6, 3, 1, 3, 2, 0, 2, 4, 3, 5],
    [3, 1, 3, 5, 3, 1, 0, 2, 4, 6],
    [5, 3, 2, 0, 2, 4, 2, 1, 3, 5],
  ];
  const tuftCache = new Map(),
    tuftSet = (pal) => {
      if (!tuftCache.has(pal))
        tuftCache.set(
          pal,
          PROFS.map((p) => tuft(p, pal)),
        );
      return tuftCache.get(pal);
    };
  const tufts = tuftSet(TG);
  // a hedge bush (14 x 13)
  const bush = (() => {
    const S = sprite(14, 13),
      pal = TREE_PALS[1];
    for (let y = 0; y < 13; y++)
      for (let x = 0; x < 14; x++) {
        const dx = x + 0.5 - 7,
          dy = y + 0.5 - 7,
          d = Math.hypot(dx, dy * 1.15);
        if (d > 6.8) continue;
        const s = 0.5 - (dx * 0.45 + dy * 0.6) / 7 + (hash(x, y, 51) - 0.5) * 0.25;
        S.put(x, y, d > 5.9 ? pal[0] : s > 0.85 ? pal[4] : s > 0.5 ? pal[3] : s > 0.15 ? pal[2] : pal[1]);
      }
    return S.done();
  })();
  // a wooden sign board on one post
  const sign = (() => {
    const S = sprite(20, 22);
    S.rect(8, 11, 4, 11, [56, 36, 20]);
    S.rect(9, 11, 2, 11, [136, 92, 48]);
    S.rect(0, 0, 20, 14, [56, 36, 20]);
    S.rect(1, 1, 18, 12, [168, 112, 56]);
    S.rect(1, 1, 18, 1, [200, 144, 80]);
    S.rect(1, 12, 18, 1, [128, 80, 40]);
    S.rect(3, 3, 14, 8, [232, 216, 176]);
    S.rect(3, 10, 14, 1, [200, 184, 144]);
    for (const y of [5, 7]) S.rect(5, y, 10, 1, [120, 84, 52]);
    return S.done();
  })();
  const mailbox = (() => {
    const S = sprite(12, 20);
    S.rect(5, 9, 3, 11, [56, 36, 20]);
    S.rect(6, 9, 1, 11, [136, 92, 48]);
    S.rect(1, 1, 10, 9, C.ink);
    S.rect(2, 2, 8, 7, [236, 232, 222]);
    S.rect(2, 2, 8, 2, [252, 250, 244]);
    S.rect(2, 7, 8, 2, [196, 190, 178]);
    S.rect(9, 0, 2, 5, [216, 60, 56]);
    S.rect(9, 0, 1, 5, [248, 112, 96]);
    return S.done();
  })();
  // pines (the snowy mountain): a dark cone in tiers with snow on each tier's top
  const pines = [0, 1, 2].map((v) => {
    const w = 22 + v * 3,
      hh = 40 + v * 4,
      S = sprite(w + 2, hh);
    const cx = Math.floor((w + 2) / 2);
    S.rect(cx - 2, hh - 9, 4, 9, [72, 48, 30]);
    S.rect(cx - 1, hh - 9, 1, 9, [110, 76, 46]);
    for (let tier = 0; tier < 4; tier++) {
      const ty0 = 2 + (tier * (hh - 12)) / 4,
        half0 = 3 + (tier * (w / 2 - 3)) / 3;
      for (let y = 0; y < (hh - 8) / 4 + 4; y++) {
        const half = Math.round((half0 * (y + 3)) / ((hh - 8) / 4 + 6));
        for (let x = -half; x <= half; x++) {
          const lit = x < 0,
            edge = Math.abs(x) === half || y === Math.floor((hh - 8) / 4 + 3);
          S.put(cx + x, Math.round(ty0 + y), edge ? [20, 48, 40] : y < 2 ? [236, 244, 252] : lit ? [52, 104, 76] : [34, 78, 58]);
        }
      }
    }
    return S.done();
  });
  const cactus = (() => {
    const S = sprite(16, 26),
      G = [
        [28, 72, 40],
        [48, 120, 56],
        [80, 160, 72],
        [130, 200, 100],
      ];
    S.rect(6, 4, 5, 22, G[0]);
    S.rect(7, 5, 3, 21, G[2]);
    S.rect(7, 5, 1, 20, G[3]);
    S.rect(1, 10, 4, 3, G[0]);
    S.rect(1, 6, 3, 6, G[0]);
    S.rect(2, 7, 1, 5, G[2]);
    S.rect(11, 13, 4, 3, G[0]);
    S.rect(12, 8, 3, 7, G[0]);
    S.rect(13, 9, 1, 6, G[2]);
    for (let y = 6; y < 24; y += 4) S.put(9, y, [240, 236, 200]);
    S.put(8, 3, [248, 120, 160]);
    S.put(7, 3, [248, 168, 200]);
    return S.done();
  })();
  const boulder = (() => {
    const S = sprite(16, 14);
    for (let y = 0; y < 14; y++)
      for (let x = 0; x < 16; x++) {
        const dx = x + 0.5 - 8,
          dy = y + 0.5 - 8,
          d = Math.hypot(dx, dy * 1.25);
        if (d > 7.6) continue;
        const s0 = 0.5 - (dx * 0.5 + dy * 0.6) / 8 + (hash(x, y, 120) - 0.5) * 0.2;
        S.put(
          x,
          y,
          d > 6.8 ? [40, 36, 34] : s0 > 0.8 ? [196, 188, 172] : s0 > 0.45 ? [160, 152, 138] : s0 > 0.1 ? [124, 118, 106] : [92, 86, 78],
        );
      }
    return S.done();
  })();
  const smallTree = (() => {
    const S = sprite(16, 22),
      L = TREE_PALS[2];
    S.rect(7, 14, 3, 8, [80, 52, 28]);
    S.rect(7, 14, 1, 8, [130, 88, 48]);
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const dx = x + 0.5 - 8,
          dy = y + 0.5 - 8,
          d = Math.hypot(dx, dy * 1.1);
        if (d > 7) continue;
        const s0 = 0.5 - (dx * 0.5 + dy * 0.6) / 7;
        S.put(x, y, d > 6 ? L[0] : s0 > 0.8 ? L[4] : s0 > 0.45 ? L[3] : s0 > 0.1 ? L[2] : L[1]);
      }
    for (const [x, y] of [
      [4, 5],
      [10, 4],
      [7, 9],
    ])
      S.put(x, y, L[0]);
    return S.done();
  })();
  // coral: branching fans, round brain coral, tube sponges; five colours; drawn scattered and jittered so a reef never tiles
  const CORAL_COLS = [
    [
      [120, 30, 80],
      [220, 80, 140],
      [255, 170, 205],
    ],
    [
      [150, 70, 20],
      [240, 130, 60],
      [255, 205, 150],
    ],
    [
      [70, 40, 120],
      [150, 100, 220],
      [210, 180, 255],
    ],
    [
      [140, 110, 20],
      [235, 200, 70],
      [255, 240, 160],
    ],
    [
      [20, 100, 100],
      [60, 190, 170],
      [170, 245, 225],
    ],
  ];
  const coral = [];
  for (let v = 0; v < 15; v++) {
    const kind = v % 3,
      col = CORAL_COLS[Math.floor(v / 3)],
      S = sprite(18, 20),
      r = (i) => hash(v, i, 501);
    if (kind === 0) {
      // a branching fan: a trunk that forks twice, 2 px thick, tips lit
      const grow = (x, y, a, len, depth) => {
        let X = x,
          Y = y;
        for (let i = 0; i < len; i++) {
          X += Math.sin(a) * 0.9;
          Y -= Math.cos(a) * 0.9;
          const px = Math.round(X),
            py = Math.round(Y);
          S.put(px, py, col[0]);
          S.put(px + 1, py, col[1]);
        }
        if (depth > 0) {
          grow(X, Y, a - 0.45 - r(depth) * 0.3, len * 0.72, depth - 1);
          grow(X, Y, a + 0.45 + r(depth + 9) * 0.3, len * 0.72, depth - 1);
        } else {
          S.put(Math.round(X) + 1, Math.round(Y) - 1, col[2]);
          S.put(Math.round(X), Math.round(Y) - 1, col[2]);
        }
      };
      grow(8, 19, (r(1) - 0.5) * 0.3, 6 + r(2) * 2, 2);
    } else if (kind === 1) {
      // brain coral: a dome with wavy grooves
      const R = 6 + Math.round(r(3) * 2),
        cy = 19 - R * 0.75;
      for (let y = 0; y < 20; y++)
        for (let x = 0; x < 18; x++) {
          const dx = x + 0.5 - 9,
            dy = (y + 0.5 - cy) * 1.25,
            d = Math.hypot(dx, dy);
          if (d > R || y > 19) continue;
          const lit = 0.5 - (dx * 0.4 + dy * 0.6) / R,
            groove = Math.sin(x * 1.3 + Math.sin(y * 0.9 + v) * 2) > 0.55;
          S.put(x, y, d > R - 1 ? col[0] : groove ? col[0] : lit > 0.6 ? col[2] : col[1]);
        }
    } else {
      // tube sponges: three to five upright tubes with dark mouths
      const n = 3 + Math.floor(r(4) * 3);
      for (let k = 0; k < n; k++) {
        const x = 2 + Math.round(k * (13 / n) + r(10 + k) * 2),
          h = 6 + Math.round(r(20 + k) * 9);
        for (let i = 0; i < h; i++) {
          S.put(x, 19 - i, col[0]);
          S.put(x + 1, 19 - i, col[1]);
          S.put(x + 2, 19 - i, i > h - 3 ? col[2] : col[1]);
          S.put(x + 3, 19 - i, col[0]);
        }
        S.put(x + 1, 19 - h, col[0]);
        S.put(x + 2, 19 - h, col[0]);
        S.put(x + 1, 20 - h, [30, 20, 30]);
        S.put(x + 2, 20 - h, [30, 20, 30]);
      }
    }
    coral.push(S.done());
  }
  return (SPR = {
    trees,
    treesR1,
    treesR2,
    treesR3,
    treesMoss,
    tufts,
    tuftSet,
    bush,
    sign,
    mailbox,
    pines,
    cactus,
    boulder,
    smallTree,
    coral,
  });
}

// ---------------------------------------------------------------- set pieces (landmarks a biome is known by)
// Each: a sprite drawn by its foot (bottom centre) with an ink outline and the arenas' top-left light, plus an optional
// per-frame extra (steam, sparkle). Placed on maps as objects { kind, x, y, w, h } (their footprint blocks, as buildings do).
function inked(S, ink = C.ink) {
  // an ink outline round everything painted so far
  const snap = new Uint8ClampedArray(S.d);
  for (let y = 0; y < S.h; y++)
    for (let x = 0; x < S.w; x++) {
      if (snap[(y * S.w + x) * 4 + 3]) continue;
      if (
        [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].some(([a, b]) => {
          const X = x + a,
            Y = y + b;
          return X >= 0 && Y >= 0 && X < S.w && Y < S.h && snap[(Y * S.w + X) * 4 + 3];
        })
      )
        S.put(x, y, ink);
    }
  return S;
}
const lit = (P, dx, dy, r, n = 0) => {
  const s = 0.55 - (dx * 0.5 + dy * 0.55) / r + n;
  return P[s > 0.95 ? 4 : s > 0.62 ? 3 : s > 0.3 ? 2 : 1];
};
let PIECES = null;
function pieces() {
  if (PIECES) return PIECES;
  const P = {};
  // a volcanic rock spire: a jagged tapering column, glowing cracks
  P.spire = (() => {
    const w = 22,
      h = 46,
      S = sprite(w, h);
    for (let y = 2; y < h; y++) {
      const half = 2 + (y / h) * 8 + Math.sin(y * 0.7) * 1.2;
      for (let x = Math.round(w / 2 - half); x <= Math.round(w / 2 + half); x++)
        S.put(x, y, lit(VOLC, x - w / 2, y - h * 0.6, 10, (hash(x, y, 200) - 0.5) * 0.25));
    }
    for (let y = 10; y < h - 4; y += 7) {
      const x0 = Math.round(w / 2 - 2 + hash(y, 1, 201) * 4);
      for (let i = 0; i < 4; i++) S.put(x0 + (i & 1), y + i, LAVA[2 + (i % 2)]);
    }
    return { cv: inked(S).done(), fw: 16 };
  })();
  // Route 8 (Gemini replica): a basalt spire, near black, bright lava veins zigzagging down it
  P.spire8 = (() => {
    const w = 24,
      h = 50,
      S = sprite(w, h),
      BS = [
        [22, 18, 20],
        [36, 30, 32],
        [52, 44, 44],
        [70, 60, 58],
        [92, 80, 74],
      ];
    for (let y = 3; y < h; y++) {
      const half = 2 + (y / h) * 9 + Math.sin(y * 0.6) * 1.3;
      for (let x = Math.round(w / 2 - half); x <= Math.round(w / 2 + half); x++)
        S.put(x, y, lit(BS, x - w / 2, y - h * 0.6, 11, (hash(x, y, 210) - 0.5) * 0.3));
    }
    for (const [x0, y0, n] of [
      [11, 8, 16],
      [8, 24, 18],
      [15, 30, 14],
    ]) {
      let x = x0;
      for (let i = 0; i < n; i++) {
        const y = y0 + i;
        x += hash(x0, i, 211) < 0.35 ? 1 : hash(x0, i, 212) < 0.35 ? -1 : 0;
        S.put(x, y, R8LAVA[3 + (i % 3 === 0 ? 1 : 0)]);
        S.put(x + 1, y, R8LAVA[1]);
      }
    }
    return { cv: inked(S).done(), fw: 17 };
  })();
  // steam as pixel puffs (it was soft see-through circles, smooth blobs on a pixel world: the blind judges, 2026-12-06): a lumpy
  // little cloud in two flat tones with a dithered edge, drawn on whole pixels, fading in a few steps
  const PUFFS = new Map(),
    puffSprite = (r) => {
      r = Math.max(2, Math.round(r));
      if (PUFFS.has(r)) return PUFFS.get(r);
      const w = r * 2 + 1,
        S = sprite(w, w),
        B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
      for (let y = 0; y < w; y++)
        for (let x = 0; x < w; x++) {
          const u = x - r,
            v = y - r,
            j = (B4[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * 0.22,
            d =
              Math.min(
                Math.hypot(u, v * 1.15) / (r * 0.74),
                Math.hypot(u + r * 0.46, v - r * 0.22) / (r * 0.5),
                Math.hypot(u - r * 0.44, v - r * 0.16) / (r * 0.54),
              ) + j;
          if (d < 1) S.put(x, y, d < 0.5 && v < r * 0.2 ? [252, 253, 252] : [226, 232, 230]);
        }
      const cv = S.done();
      PUFFS.set(r, cv);
      return cv;
    };
  const puff = (c, x, y, r, a) => {
    a = a < 0.1 ? 0 : a < 0.26 ? 0.36 : 0.7;
    if (a <= 0) return;
    /* (round 4: still "soft, blurred, anti-aliased puffs". A puff is there or it is thin, nothing between, and it stays small) */ const cv =
        puffSprite(r),
      pa = c.globalAlpha;
    c.globalAlpha = pa * Math.min(1, a);
    c.drawImage(cv, Math.round(x - cv.width / 2), Math.round(y - cv.height / 2));
    c.globalAlpha = pa;
  };
  // a steam vent: a dark crack in the ground (steam drawn each frame)
  P.vent = (() => {
    const S = sprite(18, 10);
    for (let y = 0; y < 10; y++)
      for (let x = 0; x < 18; x++) {
        const d = Math.hypot((x - 9) / 9, (y - 5) / 5);
        if (d > 1) continue;
        S.put(x, y, d > 0.75 ? VOLC[3] : d > 0.5 ? VOLC[1] : d > 0.25 ? [60, 24, 16] : LAVA[1]);
      }
    return {
      cv: S.done(),
      fw: 14,
      flat: true,
      extra: (c, x, y, f) => {
        for (let i = 0; i < 5; i++) {
          const t = ((f + i * 23) % 110) / 110,
            r = 3 + t * 9;
          puff(c, x + Math.sin((f + i * 30) * 0.03) * 4 * t, y - 4 - t * 38, r, 0.6 * (1 - t));
        }
      },
    };
  })();
  // Route 8 (Gemini replica): a vent as a ring of dark stones round glowing embers, the same steam
  P.vent8 = (() => {
    const S = sprite(22, 14),
      BS = [
        [26, 22, 22],
        [48, 40, 38],
        [74, 64, 58],
        [104, 92, 82],
      ];
    for (let y = 0; y < 14; y++)
      for (let x = 0; x < 22; x++) {
        const d = Math.hypot((x - 11) / 7, (y - 7) / 4.5);
        if (d < 0.75) S.put(x, y, d < 0.35 ? R8LAVA[4] : d < 0.55 ? R8LAVA[2] : [90, 26, 10]);
      }
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2 + 0.3,
        cx = 11 + Math.cos(a) * 8,
        cy = 7 + Math.sin(a) * 4.6,
        r = 1.6 + hash(k, 0, 215) * 1.2;
      for (let y = -3; y <= 3; y++)
        for (let x = -3; x <= 3; x++) {
          const q = (x / r) ** 2 + (y / (r * 0.8)) ** 2;
          if (q > 1) continue;
          S.put(Math.round(cx + x), Math.round(cy + y), q > 0.65 ? BS[0] : y < 0 && x < 1 ? BS[3] : y < 0 ? BS[2] : BS[1]);
        }
    }
    return { cv: inked(S).done(), fw: 16, flat: true, extra: P.vent.extra };
  })();
  // Emberfall: steam lifting off a hot pool (no sprite, wide soft wisps that drift and fade), and a mine cart of ore on a stub of rails
  P.steam = (() => {
    const S = sprite(1, 1);
    return {
      cv: S.done(),
      fw: 1,
      extra: (c, x, y, f) => {
        for (let i = 0; i < 6; i++) {
          const t = ((f + i * 29 + x * 7) % 170) / 170,
            r = 4 + t * 6,
            dx = Math.sin((f + i * 40 + x) * 0.02) * 10 + (i - 2.5) * 5;
          puff(c, x + dx, y - 6 - t * 34, r, 0.42 * Math.sin(t * Math.PI));
        }
      },
    };
  })();
  // Ironvale: a brick smokestack (soot at its crown, an iron band, smoke rolling off it and now and then a spark), a forge (a brick
  // hearth under an iron hood, coals glowing, sparks jumping) and an anvil on a block
  P.smokestack = (() => {
    const w = 20,
      h = 84,
      S = sprite(w, h),
      BR = [
        [64, 26, 20],
        [110, 46, 34],
        [140, 62, 44],
        [168, 86, 62],
      ];
    for (let y = 4; y < h; y++) {
      const r = 6 + Math.floor((y - 4) / 30);
      for (let x = 10 - r; x < 10 + r; x++) {
        const row = y >> 2,
          sx = x + (row & 1) * 2,
          seam = (y & 3) === 3 || (sx & 3) === 3,
          side = (x - (10 - r)) / (2 * r);
        let c = seam ? BR[0] : side < 0.25 ? BR[3] : side < 0.7 ? BR[2] : BR[1];
        if (y < 16) c = mix(c, [24, 20, 20], (16 - y) / 14);
        S.put(x, y, c);
      }
    }
    for (const by of [5, 30, 58]) S.rect(3, by, 14, 2, [60, 62, 70]);
    S.rect(3, 5, 14, 1, [130, 132, 140]);
    S.rect(5, 2, 10, 3, [26, 22, 22]);
    return {
      cv: inked(S).done(),
      fw: 14,
      extra: (c, x, y, f) => {
        for (let i = 0; i < 7; i++) {
          const t = ((f * 0.7 + i * 26 + x * 3) % 180) / 180,
            r = 4 + t * 16,
            dx = t * 26 + Math.sin((f + i * 50) * 0.02) * 5;
          c.fillStyle = `rgba(${70 + t * 90},${68 + t * 90},${70 + t * 90},${0.5 * Math.sin(t * Math.PI)})`;
          c.beginPath();
          c.arc(x + dx, y - h - 2 - t * 40, r, 0, Math.PI * 2);
          c.fill();
        }
        if ((f + x * 5) % 140 < 14) {
          const t = ((f + x * 5) % 140) / 14;
          c.fillStyle = '#ffd070';
          c.fillRect(Math.round(x - 2 + t * 6), Math.round(y - h - 2 - t * 18), 1, 2);
        }
      },
    };
  })();
  P.forge = (() => {
    const w = 36,
      h = 40,
      S = sprite(w, h),
      BR = [
        [64, 26, 20],
        [110, 46, 34],
        [140, 62, 44],
        [168, 86, 62],
      ],
      IR = [
        [40, 40, 44],
        [74, 74, 80],
        [110, 110, 116],
        [150, 150, 156],
      ];
    for (let y = 22; y < h; y++)
      for (let x = 2; x < w - 2; x++) {
        const row = y >> 2,
          sx = x + (row & 1) * 3,
          seam = (y & 3) === 3 || sx % 6 === 5;
        S.put(x, y, seam ? BR[0] : y < 24 ? BR[3] : x < 8 ? BR[3] : BR[2]);
      } // the hearth
    for (let y = 26; y < 34; y++)
      for (let x = 9; x < w - 9; x++) S.put(x, y, y < 28 ? [255, 236, 140] : (x + y) % 3 ? [250, 140, 40] : [200, 60, 20]); // the coals in its mouth
    for (let y = 4; y < 22; y++) {
      const r = 4 + Math.round((y - 4) * 0.55);
      for (let x = 18 - r; x < 18 + r; x++) S.put(x, y, x < 18 - r + 2 ? IR[3] : x > 18 + r - 3 ? IR[1] : IR[2]);
    } // the hood
    S.rect(14, 0, 8, 5, IR[1]);
    S.rect(14, 0, 8, 1, IR[3]);
    return {
      cv: inked(S).done(),
      fw: 30,
      extra: (c, x, y, f) => {
        const k = 0.6 + 0.4 * Math.sin(f * 0.13),
          g = c.createRadialGradient(x, y - 10, 2, x, y - 10, 26);
        g.addColorStop(0, `rgba(255,150,60,${0.45 * k})`);
        g.addColorStop(1, 'rgba(255,150,60,0)');
        c.fillStyle = g;
        c.fillRect(x - 26, y - 36, 52, 52);
        for (let i = 0; i < 4; i++) {
          const t = ((f + i * 17) % 40) / 40;
          c.fillStyle = i % 2 ? '#ffe080' : '#ff9a40';
          c.fillRect(Math.round(x - 6 + i * 4 + Math.sin(i * 3 + f * 0.1) * 6 * t), Math.round(y - 12 - t * 20 + t * t * 14), 1, 1);
        }
      },
    };
  })();
  P.anvil = (() => {
    const w = 20,
      h = 18,
      S = sprite(w, h),
      IR = [
        [40, 40, 44],
        [74, 74, 80],
        [110, 110, 116],
        [150, 150, 156],
        [196, 196, 200],
      ];
    S.rect(5, 10, 10, 8, WOOD[1]);
    S.rect(5, 10, 10, 1, WOOD[3]);
    S.rect(6, 12, 1, 5, WOOD[0]); // the block
    S.rect(2, 3, 16, 3, IR[2]);
    S.rect(2, 3, 16, 1, IR[4]);
    S.rect(0, 4, 3, 1, IR[3]);
    S.rect(7, 6, 6, 3, IR[1]);
    S.rect(5, 8, 10, 2, IR[2]); // the horn, the face, the waist and the foot
    return {
      cv: inked(S).done(),
      fw: 14,
      extra: (c, x, y, f) => {
        const t = (f + x * 13) % 90;
        if (t > 12) return;
        for (let i = 0; i < 6; i++) {
          const a = -Math.PI * (0.15 + i * 0.14),
            d = t * 1.6;
          c.fillStyle = i % 2 ? '#ffe9a0' : '#ffa040';
          c.fillRect(Math.round(x + Math.cos(a) * d), Math.round(y - 14 + Math.sin(a) * d + t * t * 0.05), 1, 1);
        }
      },
    };
  })();
  P.minecart = (() => {
    const w = 30,
      h = 26,
      S = sprite(w, h),
      RU = [
        [60, 34, 24],
        [112, 60, 36],
        [150, 86, 52],
        [184, 120, 76],
      ],
      RL = [
        [70, 70, 78],
        [140, 140, 150],
      ];
    for (const ry of [21, 24]) {
      S.rect(0, ry, w, 1, RL[1]);
      S.rect(0, ry + 1, w, 1, RL[0]);
    }
    for (let x = 2; x < w; x += 6) S.rect(x, 20, 3, 6, WOOD[1]); // the rails on their sleepers
    for (let y = 8; y < 20; y++) {
      const i = Math.round((y - 8) * 0.25);
      S.rect(3 + i, y, w - 6 - i * 2, 1, y === 8 ? RU[3] : y % 5 === 0 ? RU[0] : RU[2]);
      S.put(3 + i, y, RU[1]);
      S.put(w - 4 - i, y, RU[0]);
    } // the tub, a band round it
    for (const [cx, cy] of [
      [9, 7],
      [14, 5],
      [20, 7],
      [12, 8],
      [17, 8],
    ])
      for (let y = -3; y <= 2; y++)
        for (let x = -3; x <= 3; x++)
          if (x * x + y * y * 1.6 <= 9)
            S.put(cx + x, cy + y, y < -1 ? [170, 160, 150] : (x + y) % 3 === 0 ? [200, 120, 60] : [110, 100, 96]); // ore
    for (const cx of [8, w - 9])
      for (let y = -3; y <= 3; y++)
        for (let x = -3; x <= 3; x++) if (x * x + y * y <= 9) S.put(cx + x, 20 + y, x * x + y * y <= 2 ? RL[1] : [40, 38, 44]); // wheels
    return { cv: inked(S).done(), fw: 26 };
  })();
  // a broken sandstone pillar (desert ruins)
  const SST = [
    [120, 86, 50],
    [176, 132, 82],
    [206, 164, 108],
    [226, 190, 134],
    [244, 218, 170],
  ];
  P.pillar = (() => {
    const w = 18,
      h = 42,
      S = sprite(w, h),
      top = 6 + Math.floor(hash(1, 2, 202) * 6);
    for (let y = top; y < h; y++)
      for (let x = 2; x < w - 2; x++) {
        const blk = Math.floor((y - top) / 8),
          seam = (y - top) % 8 === 7;
        let c = seam ? SST[1] : x < 6 ? SST[3] : x > w - 6 ? SST[1] : SST[2];
        if (y < top + 2 && hash(x, 0, 203) < 0.5) continue;
        if (hash(x >> 1, blk, 204) < 0.08) c = SST[1];
        S.put(x, y, c);
      }
    S.rect(0, h - 4, w, 4, SST[2]);
    S.rect(0, h - 4, w, 1, SST[4]);
    return { cv: inked(S).done(), fw: 14 };
  })();
  P.ruinwall = (() => {
    const w = 48,
      h = 26,
      S = sprite(w, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const topY = 4 + Math.round(Math.abs(Math.sin(x * 0.18)) * 8 + hash(x >> 2, 0, 205) * 4);
        if (y < topY) continue;
        const row = Math.floor(y / 6),
          seam = y % 6 === 5 || (x + row * 7) % 12 === 0;
        S.put(x, y, seam ? SST[1] : y < topY + 2 ? SST[4] : x > w - 8 ? SST[2] : SST[3]);
      }
    return { cv: inked(S).done(), fw: 44 };
  })();
  // a palm (beach, desert oasis)
  P.palm = (() => {
    const w = 40,
      h = 50,
      S = sprite(w, h),
      L = TREE_PALS[2];
    for (let y = 14; y < h; y++) {
      const x = Math.round(w / 2 + Math.sin((h - y) * 0.06) * 5);
      for (let k = -2; k <= 2; k++) S.put(x + k, y, y % 4 === 0 ? [96, 66, 34] : k < 0 ? [176, 128, 72] : [134, 94, 52]);
    }
    const cx = Math.round(w / 2 + Math.sin((h - 14) * 0.06) * 5),
      cy = 14;
    for (let a = 0; a < 7; a++) {
      const ang = -Math.PI + a * (Math.PI / 6) + 0.2,
        len = 15;
      for (let t = 0; t < len; t++) {
        const x = cx + Math.cos(ang) * t,
          y = cy + Math.sin(ang) * t * 0.6 + t * t * 0.03;
        S.put(x, y, L[3]);
        S.put(x, y + 1, L[2]);
        if (t % 3 === 0) S.put(x, y + 2, L[1]);
      }
    }
    for (const [dx, dy] of [
      [-2, 2],
      [1, 3],
      [3, 1],
    ]) {
      S.rect(cx + dx, cy + dy, 3, 3, [110, 70, 30]);
      S.put(cx + dx, cy + dy, [160, 110, 60]);
    }
    return { cv: inked(S).done(), fw: 10 };
  })();
  // crystals: faceted shards (cave: violet; ice: pale blue), sparkling
  const shardSprite = (pal) => {
    const w = 22,
      h = 26,
      S = sprite(w, h);
    const shard = (x0, base, hgt, lean, wdt) => {
      for (let y = 0; y < hgt; y++) {
        const half = Math.max(0, wdt * (1 - y / hgt));
        const cx = x0 + (lean * y) / hgt;
        for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) S.put(x, base - y, x < cx ? pal[3] : pal[1]);
        S.put(Math.round(cx), base - y, pal[4]);
      }
    };
    shard(11, 25, 22, 1, 4);
    shard(6, 25, 14, -3, 3);
    shard(16, 25, 12, 3, 3);
    shard(9, 25, 8, -1, 2);
    return {
      cv: inked(S).done(),
      fw: 16,
      extra: (c, x, y, f) => {
        if ((f >> 4) % 5) return;
        c.fillStyle = 'rgba(255,255,255,0.9)';
        c.fillRect(x - 1 + ((f >> 6) % 3) * 3, y - 18, 2, 2);
      },
    };
  };
  P.crystal = shardSprite([
    [60, 30, 90],
    [110, 70, 170],
    [150, 110, 210],
    [196, 160, 240],
    [240, 220, 255],
  ]);
  P.crystalEH = shardSprite([
    [70, 36, 110],
    [150, 106, 200],
    [176, 128, 228],
    [198, 150, 250],
    [245, 205, 255],
  ]); // (Echo Hollow, Gemini replica: a clearer, more saturated violet)
  P.icecrystal = shardSprite([
    [60, 100, 150],
    [120, 180, 230],
    [160, 210, 246],
    [200, 236, 252],
    [255, 255, 255],
  ]);
  // a stalagmite (caves)
  const stalagmites = (ink) => {
    const all = [];
    for (let v = 0; v < 3; v++) {
      const w = 12 + v * 4,
        h = 18 + v * 7,
        S = sprite(w, h),
        ST = [
          CAVEW[0],
          CAVEW[1],
          CAVEW[2],
          CAVEW[3],
          mix(CAVEW[4], [180, 166, 146], 0.4),
        ]; /* (cave review: three sizes, cave stone, no brighter than the walls' lip) */
      for (let y = 0; y < h; y++) {
        const half = 1 + (y / h) * (w / 2 - 1.5) + Math.sin(y * 0.9 + v) * 0.6;
        for (let x = Math.round(w / 2 - half); x <= Math.round(w / 2 + half); x++)
          S.put(x, y, lit(ST, x - w / 2, y - h * 0.7, w / 2, (hash(x, y, 206 + v) - 0.5) * 0.2));
      }
      if (v === 2)
        for (let y = 8; y < h; y++) {
          const half = 0.5 + ((y - 8) / h) * 3;
          for (let x = Math.round(3 - half); x <= Math.round(3 + half); x++) S.put(x, y, lit(ST, x - 3, y - h * 0.7, 3, 0));
        }
      all.push(inked(S, ink).done());
    }
    return { cv: all[1], fw: 10, variants: all };
  };
  P.stalagmite = stalagmites(C.ink);
  P.stalagmiteEH = stalagmites([30, 22, 18]); // (Echo Hollow, blind rounds 1 and 3: Gemini outlines its stalagmites in warm near-black, not navy)
  // a shipwreck half sunk in the seabed (the dive area)
  P.wreck = (() => {
    const w = 70,
      h = 40,
      S = sprite(w, h);
    for (let y = 12; y < h; y++) {
      const tilt = (y - 12) * 0.35;
      for (let x = Math.round(4 + tilt); x < w - 6 - (h - y) * 0.2; x++) {
        const plank = Math.floor(y / 4);
        let c = y % 4 === 3 ? WOOD[0] : x < 20 ? WOOD[3] : WOOD[2];
        if (hash(x >> 2, plank, 207) < 0.12) c = [40, 70, 80];
        S.put(x, y, mix(c, [40, 90, 120], 0.35));
      }
    }
    for (let y = 0; y < 18; y++) S.rect(40 + Math.round(y * 0.3), y, 3, 1, mix(WOOD[1], [40, 90, 120], 0.35));
    for (let x = 18; x < 28; x++) for (let y = 20; y < 26; y++) S.put(x, y, [20, 34, 50]);
    return { cv: inked(S).done(), fw: 60 };
  })();
  // a dead tree (volcano, desert)
  P.deadtree = (() => {
    const w = 30,
      h = 40,
      S = sprite(w, h),
      B = [
        [46, 34, 28],
        [80, 62, 50],
        [110, 88, 70],
      ];
    const branch = (x, y, len, ang, wd) => {
      for (let t = 0; t < len; t++) {
        const X = x + Math.cos(ang) * t,
          Y = y - Math.sin(ang) * t;
        for (let k = 0; k < wd; k++) S.put(X + k, Y, k === 0 ? B[2] : B[1]);
        if (t === Math.floor(len * 0.6) && wd > 1) {
          branch(X, Y, len * 0.5, ang + 0.6, wd - 1);
          branch(X, Y, len * 0.45, ang - 0.7, wd - 1);
        }
      }
    };
    branch(15, h - 1, 26, Math.PI / 2, 3);
    return { cv: inked(S).done(), fw: 8 };
  })();
  // Route 7's old gnarled dead tree (Gemini replica, blind round 1: drawn big, 2.5 tiles, with spread roots), a thick twisting trunk
  P.bigdeadtree = (() => {
    const w = 72,
      h = 70,
      S = sprite(w, h),
      B = [
        [46, 32, 26],
        [78, 56, 44],
        [112, 84, 64],
      ];
    const branch = (x, y, len, ang, wd, d) => {
      for (let t = 0; t < len; t++) {
        const a = ang + Math.sin(t * 0.35 + d) * 0.12,
          X = x + Math.cos(a) * t,
          Y = y - Math.sin(a) * t,
          ww = Math.max(1, Math.round(wd * (1 - (t / len) * 0.5)));
        for (let k = 0; k < ww; k++) S.put(X + k - (ww >> 1), Y, k === 0 ? B[2] : k === ww - 1 ? B[0] : B[1]);
        if (wd > 2 && t === Math.floor(len * (d ? 0.7 : 0.5))) {
          branch(X, Y, len * 0.62, a + 0.8, wd - 2, d + 1);
          branch(X, Y, len * 0.55, a - 0.85, wd - 2, d + 1.5);
        } else if (wd === 2 && t === Math.floor(len * 0.6)) branch(X, Y, len * 0.5, a + (d % 2 ? 0.7 : -0.7), 1, d + 1);
      }
    };
    for (const [dx, l] of [
      [-1, 12],
      [1, 11],
      [-0.5, 8],
      [0.6, 7],
      [-1.6, 6],
    ])
      for (let t = 0; t < l; t++) {
        S.put(36 + dx * t * 1.3, h - 2 + Math.min(1, t * 0.15), t < 2 ? B[1] : B[0]);
        S.put(36 + dx * t * 1.3, h - 3 + Math.min(1, t * 0.15), t < 4 ? B[1] : B[0]);
      } // the roots spread over the sand
    branch(36, h - 2, 40, Math.PI / 2 + 0.06, 7, 0);
    return { cv: inked(S).done(), fw: 12 };
  })();
  // an ice rock (the mountain)
  P.icerock = (() => {
    const w = 30,
      h = 22,
      S = sprite(w, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const dx = x - w / 2,
          dy = y - h * 0.6,
          d = Math.hypot(dx / 14, dy / 10);
        if (d > 1 || y < 3 + Math.abs(dx) * 0.3) continue;
        S.put(x, y, lit(ICE, dx, dy, 12));
      }
    return { cv: inked(S).done(), fw: 24 };
  })();
  // marsh reeds and cattails
  P.reeds = (() => {
    const S = sprite(20, 22),
      G = [
        [40, 80, 40],
        [70, 120, 56],
        [110, 160, 72],
      ];
    for (let i = 0; i < 7; i++) {
      const x = 2 + i * 2.6,
        hgt = 12 + Math.floor(hash(i, 3, 208) * 9);
      for (let y = 0; y < hgt; y++) S.put(x + Math.round(Math.sin(y * 0.2 + i) * 0.6), 21 - y, G[1 + (i & 1)]);
      if (i % 2) {
        S.rect(Math.round(x) - 1, 21 - hgt, 3, 4, [110, 70, 40]);
        S.put(Math.round(x) - 1, 21 - hgt, [150, 100, 60]);
      }
    }
    return { cv: S.done(), fw: 16 };
  })();
  // lily pads on water (flat)
  P.lilypads = (() => {
    const S = sprite(32, 16),
      G = [
        [30, 90, 50],
        [60, 140, 70],
        [100, 180, 90],
      ];
    for (const [cx, cy, r] of [
      [8, 6, 5],
      [20, 10, 4],
      [27, 4, 3],
    ]) {
      for (let y = -r; y <= r; y++)
        for (let x = -r; x <= r; x++) {
          if (Math.hypot(x, y * 1.3) > r || (x > 0 && Math.abs(y) < 1)) continue;
          S.put(cx + x, cy + y, Math.hypot(x, y * 1.3) > r - 1 ? G[0] : x + y < 0 ? G[2] : G[1]);
        }
    }
    S.rect(19, 9, 2, 2, [248, 168, 200]);
    S.put(19, 9, [255, 220, 236]);
    return { cv: S.done(), fw: 0, flat: true };
  })();
  // Route 3's pond (Gemini replica, blind round 1): three small round pads, no flower
  P.pondlily = (() => {
    const S = sprite(32, 16),
      G = [
        [28, 84, 46],
        [62, 140, 66],
        [110, 186, 92],
      ];
    for (const [cx, cy, r] of [
      [6, 9, 4],
      [16, 6, 3.3],
      [24, 11, 3.7],
    ]) {
      for (let y = -4; y <= 4; y++)
        for (let x = -4; x <= 4; x++) {
          const q = Math.hypot(x, y * 1.2);
          if (q > r || (x > 0 && y === 0 && q > 1)) continue;
          S.put(cx + x, cy + y, q > r - 1 ? G[0] : x + y < 0 ? G[2] : G[1]);
        }
      S.put(cx - 1, cy - 1, [214, 240, 196]);
    } /* (blind round 5: a little larger, a highlight pixel each) */
    return { cv: S.done(), fw: 0, flat: true };
  })();
  // a floating islet seen from above the clouds (the sky route): a grassy top over a rock underside
  // (the blind judges, 2026-12-06: "flat, smooth, gradient-shaded triangles": three islands drawn pixel by pixel, skyart.js)
  P.islet = (() => {
    const variants = [0, 1, 2].map((v) => {
      const B = isletPixels(v),
        S = sprite(B.w, B.h);
      S.d.set(B.data);
      return S.done();
    });
    return { cv: variants[0], variants, fw: 40 };
  })();
  // a cave mouth in a rock face: a dark arch with lit stones round it (stand on its foot to go in)
  P.cavemouth = (() => {
    const w = 24,
      h = 22,
      S = sprite(w, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const dx = (x - w / 2) / (w / 2),
          dy = (y - h) / h,
          outer = dx * dx + dy * dy * 1.3;
        if (outer > 1) continue;
        const inner = (dx / 0.66) ** 2 + ((y - h) / (h * 0.78)) ** 2 * 1.3;
        S.put(
          x,
          y,
          inner < 1
            ? inner < 0.55
              ? [8, 6, 10]
              : [24, 18, 20]
            : lit(CLIFF, x - w / 2, y - h * 0.4, 12, (hash(x >> 1, y >> 1, 209) - 0.5) * 0.3),
        );
      }
    return { cv: inked(S).done(), fw: 0 };
  })();
  // (Thornwick, Gemini replica, blind rounds 5 and 6: the way into the Dune Ruins a big stone-framed arch, about 2.5 tiles tall, cut into the outcrop's face; grey dressed blocks round a dark tunnel)
  P.cavearch = (() => {
    const w = 36,
      h = 38,
      S = sprite(w, h),
      cx = 18,
      cy = 17,
      ST = [
        [64, 60, 58],
        [106, 100, 94],
        [148, 142, 134],
        [184, 178, 168],
      ];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const dx = x + 0.5 - cx,
          dy = y + 0.5 - cy,
          r = dy < 0 ? Math.hypot(dx, dy) : Math.abs(dx);
        if (r > 17) continue;
        if (r < 11.5) {
          S.put(x, y, r > 10 || (dy < 0 && Math.hypot(dx, dy) > 9.5) ? [30, 22, 22] : [8, 6, 10]);
          continue;
        }
        const ang = dy < 0 ? Math.atan2(-dy, dx) : 0,
          seg = Math.PI / 7,
          blk = dy < 0 ? Math.floor(ang / seg) : 100 + Math.floor((y - cy) / 6),
          mortar = dy < 0 ? (ang % seg) * r < 1.1 : (y - cy) % 6 === 0,
          hb = hash(blk, x < cx ? 0 : 1, 2101);
        S.put(x, y, mortar || r > 16.2 || r < 12.3 ? ST[0] : r > 15.2 ? ST[1] : dy < -6 && dx < 0 ? ST[3] : hb < 0.45 ? ST[2] : ST[3]);
      }
    return { cv: inked(S).done(), fw: 0 };
  })();
  // town landmarks
  // a windmill: a stone tower, a cap, four sails turning (drawn each frame)
  P.windmill = (() => {
    const w = 30,
      h = 56,
      S = sprite(w, h); // (the sails stand still while WORLD_STATE.sailsStill: Team Harness's clamp, REGION step 4)
    for (let y = 14; y < h; y++) {
      const half = 7 + (y - 14) * 0.12;
      for (let x = Math.round(w / 2 - half); x <= Math.round(w / 2 + half); x++)
        S.put(x, y, lit(WALL.concat([[255, 255, 255]]), x - w / 2, y - 30, 10, (hash(x >> 1, y >> 2, 214) - 0.5) * 0.15));
    }
    S.rect(12, h - 12, 6, 12, WOOD[0]);
    S.rect(13, h - 11, 4, 11, WOOD[2]);
    S.rect(13, 29, 4, 3, GLASS[1]);
    S.rect(14, 28, 2, 5, GLASS[1]);
    S.put(14, 29, GLASS[3]); /* (Route 3, blind round 1: Gemini's small round window) */
    for (let y = 6; y < 16; y++) {
      const half = 3 + (y - 6) * 0.7;
      for (let x = Math.round(w / 2 - half); x <= Math.round(w / 2 + half); x++) S.put(x, y, lit(ROOF.red, x - w / 2, y - 10, 6));
    }
    return {
      cv: inked(S).done(),
      fw: 16,
      extra: (c, x, y, f) => {
        const hx = x,
          hy = y - 46,
          a0 = WORLD_STATE.sailsStill ? 0.35 : f * 0.02;
        for (let k = 0; k < 4; k++) {
          const a = a0 + (k * Math.PI) / 2,
            ex = hx + Math.cos(a) * 22,
            ey = hy + Math.sin(a) * 22,
            px = -Math.sin(a) * 4,
            py = Math.cos(a) * 4;
          c.fillStyle = '#5a3a22';
          c.beginPath();
          c.moveTo(hx, hy);
          c.lineTo(ex, ey);
          c.lineTo(ex + px * 0.3, ey + py * 0.3);
          c.closePath();
          c.lineWidth = 2;
          c.strokeStyle = '#3d2614';
          c.stroke();
          c.fillStyle = 'rgba(244,236,214,0.95)';
          c.beginPath();
          c.moveTo(hx + Math.cos(a) * 6, hy + Math.sin(a) * 6);
          c.lineTo(ex, ey);
          c.lineTo(ex + px, ey + py);
          c.lineTo(hx + Math.cos(a) * 6 + px, hy + Math.sin(a) * 6 + py);
          c.closePath();
          c.fill();
          c.strokeStyle = '#8a6a40';
          c.lineWidth = 0.6;
          c.stroke();
        }
        c.fillStyle = '#3d2614';
        c.fillRect(hx - 2, hy - 2, 4, 4);
      },
    };
  })();
  // a fountain: a round stone basin, water rising and falling (drawn each frame)
  // a plaza fountain (polish 2026-11-27: a centrepiece): a wide stone basin with a lit rim, rippling water, a raised bowl on a
  // pedestal in the middle, spray falling back into the basin
  P.fountain = (() => {
    const w = 66,
      h = 46,
      S = sprite(w, h),
      cx = 33,
      cy = 30,
      RX = 31,
      RY = 14,
      ST = [
        [84, 82, 88],
        [124, 122, 128],
        [164, 160, 160],
        [200, 196, 190],
        [228, 224, 216],
      ];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const d = Math.hypot((x + 0.5 - cx) / RX, (y + 0.5 - cy) / RY);
        if (d > 1) continue;
        const lit = (x - cx) * -0.6 + (y - cy) * -1;
        if (d > 0.84) S.put(x, y, y > cy + RY * 0.55 ? ST[1] : lit > 4 ? ST[4] : ST[3]);
        else if (d > 0.78) S.put(x, y, ST[0]);
        else S.put(x, y, d > 0.7 ? C.water[0] : Math.sin(d * 22 - x * 0.1) > 0.82 ? C.water[3] : d < 0.35 ? C.water[1] : C.water[2]);
      }
    for (let y = cy - 14; y < cy + 2; y++)
      for (let x = cx - 3; x <= cx + 2; x++) S.put(x, y, x === cx - 3 ? ST[4] : x === cx + 2 ? ST[1] : ST[2]); // the pedestal
    for (let y = 0; y < 12; y++)
      for (let x = 0; x < w; x++) {
        const d = Math.hypot((x + 0.5 - cx) / 11, (y + 0.5 - (cy - 15)) / 4.5);
        if (d > 1) continue;
        S.put(x, y + 0, d > 0.72 ? (y < cy - 15 ? ST[4] : ST[1]) : C.water[3]);
      }
    return {
      cv: inked(S).done(),
      fw: 58,
      extra: (c, x, y, f) => {
        const top = y - h + 2 + (cy - 15);
        for (let k = 0; k < 18; k++) {
          const t = ((f + k * 7) % 54) / 54,
            a = k * 0.35,
            r = t * 20,
            hh = Math.sin(t * Math.PI) * 12;
          c.fillStyle = `rgba(226,244,255,${0.95 - t * 0.6})`;
          c.fillRect(Math.round(x + Math.cos(a) * r), Math.round(top - hh + t * 14 + Math.sin(a) * r * 0.35), 2, 2);
        }
        c.fillStyle = 'rgba(240,250,255,0.9)';
        c.fillRect(x - 1, top - 8 - Math.round(Math.sin(f * 0.2) * 1.5), 2, 6);
      },
    };
  })();
  // a lantern post (warm light at dusk)
  P.lantern = (() => {
    const S = sprite(12, 32),
      I = [
        [34, 32, 40],
        [62, 60, 72],
        [96, 94, 108],
        [130, 128, 142],
      ]; /* (polish: a lamp post that matches the town's ink and light) */
    S.rect(3, 28, 6, 4, I[1]);
    S.rect(3, 28, 6, 1, I[3]);
    S.rect(4, 27, 4, 1, I[2]);
    for (let y = 11; y < 27; y++) {
      S.put(5, y, I[2]);
      S.put(6, y, I[1]);
    }
    S.rect(4, 11, 4, 1, I[1]);
    S.rect(4, 20, 4, 1, I[1]);
    S.rect(2, 2, 8, 9, I[0]);
    S.rect(3, 3, 6, 7, [255, 214, 120]);
    S.rect(3, 3, 3, 3, [255, 246, 206]);
    S.rect(5, 3, 1, 7, I[1]);
    S.rect(3, 6, 6, 1, I[1]);
    S.rect(1, 1, 10, 2, I[1]);
    S.rect(1, 1, 10, 1, I[3]);
    S.rect(4, 0, 4, 1, I[2]);
    S.rect(5, 11, 2, 1, I[0]);
    return {
      cv: S.done(),
      fw: 4,
      extra: (c, x, y, f) => {
        const k = 0.6 + Math.sin(f * 0.1 + x) * 0.15;
        c.fillStyle = `rgba(255,200,90,${0.18 * k})`;
        c.beginPath();
        c.arc(x, y - 24, 10, 0, Math.PI * 2);
        c.fill();
      },
    };
  })();
  // Emberfall's red paper lantern: a dark wooden post, a crossbeam, a round red lantern on a cord with black caps and ribs, its glow
  P.emberlantern = (() => {
    const S = sprite(14, 34),
      RD = [
        [96, 16, 14],
        [168, 34, 26],
        [214, 60, 38],
        [246, 128, 80],
      ],
      WD = [
        [40, 26, 18],
        [70, 46, 30],
        [100, 70, 44],
      ];
    S.rect(2, 30, 6, 4, WD[0]);
    S.rect(3, 30, 4, 1, WD[2]);
    for (let y = 2; y < 30; y++) {
      S.put(4, y, WD[2]);
      S.put(5, y, WD[1]);
    } // the post on its foot
    S.rect(3, 2, 10, 2, WD[1]);
    S.rect(3, 2, 10, 1, WD[2]);
    S.put(11, 4, WD[0]);
    S.put(11, 5, WD[0]); // the crossbeam, the cord
    S.rect(9, 6, 5, 1, WD[0]);
    S.rect(9, 17, 5, 1, WD[0]); // the black caps
    for (let y = 7; y < 17; y++) {
      const r = y < 9 || y > 14 ? 2 : 3;
      for (let x = 11 - r; x <= 11 + r; x++)
        if (x < 14) S.put(x, y, x === 11 - r ? RD[0] : x === 11 + r ? RD[1] : y === 9 || y === 13 ? RD[1] : x <= 10 ? RD[3] : RD[2]);
    } // the paper, lit from inside, its ribs
    S.put(11, 18, [220, 180, 60]);
    S.put(11, 19, [220, 180, 60]); // a tassel
    return {
      cv: inked(S).done(),
      fw: 4,
      extra: (c, x, y, f) => {
        const k = 0.65 + Math.sin(f * 0.09 + x * 0.3) * 0.15;
        c.fillStyle = `rgba(255,96,48,${0.2 * k})`;
        c.beginPath();
        c.arc(x + 4, y - 22, 11, 0, Math.PI * 2);
        c.fill();
      },
    };
  })();
  // Mistral Heights: a wind chime on its post (a pale wooden post under a little blue cap, a crossbeam, long glass and brass tubes
  // swinging in the wind, a glint running down them now and then)
  // Frostmere: a snowman (three packed snowballs lit from the upper left, coal eyes and buttons, a carrot nose, stick arms, a
  // knitted scarf in red, a little bucket hat; the scarf's tail stirs in the wind)
  P.snowman = (() => {
    const w = 26,
      h = 40,
      S = sprite(w, h),
      SN = [
        [150, 166, 196],
        [196, 210, 230],
        [226, 234, 246],
        [246, 250, 255],
        [255, 255, 255],
      ],
      cx = 13;
    for (const [cy, r] of [
      [31, 8.5],
      [19, 6.5],
      [10, 5],
    ])
      for (let y = Math.floor(cy - r); y <= cy + r; y++)
        for (let x = Math.floor(cx - r); x <= cx + r; x++) {
          const dx = x - cx,
            dy = y - cy;
          if (dx * dx + dy * dy <= r * r) S.put(x, y, lit(SN, dx, dy, r));
        }
    for (const [x, y] of [
      [11, 9],
      [15, 9],
      [13, 17],
      [13, 20],
      [13, 27],
      [13, 31],
    ]) {
      S.put(x, y, [30, 30, 36]);
      S.put(x + 1, y, [30, 30, 36]);
    } // coal
    S.rect(13, 11, 4, 1, [236, 120, 40]);
    S.put(17, 11, [200, 90, 30]); // the carrot
    S.rect(6, 14, 15, 2, [200, 40, 44]);
    S.rect(6, 14, 15, 1, [236, 84, 80]);
    S.rect(16, 15, 3, 6, [180, 34, 40]);
    S.put(17, 15, [236, 84, 80]); // the scarf
    for (let k = 0; k < 6; k++) {
      S.put(6 - k, 18 - k, [96, 66, 40]);
      S.put(20 + k, 18 - k, [96, 66, 40]);
    }
    S.put(0, 12, [96, 66, 40]);
    S.put(25, 12, [96, 66, 40]); // stick arms
    S.rect(9, 1, 9, 5, [60, 90, 150]);
    S.rect(9, 1, 9, 1, [100, 140, 200]);
    S.rect(7, 5, 13, 1, [44, 66, 120]); // the bucket hat
    return { cv: inked(S).done(), fw: 16 };
  })();
  // Frostmere: an ice fisher's spot (a three-legged stool, a bucket with a fish tail over its rim, a rod propped on a forked stick
  // leaning out over the hole, its line twitching now and then)
  P.icefishing = (() => {
    const w = 28,
      h = 22,
      S = sprite(w, h),
      BK = [
        [60, 70, 90],
        [110, 124, 146],
        [150, 164, 186],
      ];
    S.rect(2, 12, 9, 3, WOOD[2]);
    S.rect(2, 12, 9, 1, WOOD[3]);
    for (const lx of [3, 6, 9]) S.rect(lx, 15, 1, 6, WOOD[0]); // the stool
    for (let y = 13; y < 21; y++) S.rect(13 + (y < 15 ? 0 : 1), y, y < 15 ? 8 : 6, 1, y === 13 ? BK[2] : y < 17 ? BK[1] : BK[0]);
    S.rect(15, 11, 2, 2, [230, 150, 60]);
    S.put(17, 10, [230, 150, 60]);
    S.put(14, 10, [230, 150, 60]); // the bucket, a tail
    S.rect(22, 12, 1, 9, WOOD[1]);
    S.put(21, 11, WOOD[1]);
    S.put(23, 11, WOOD[1]); // the forked stick
    for (let k = 0; k < 14; k++) S.put(8 + k, 9 - Math.round(k * 0.55), k < 3 ? [40, 40, 40] : [120, 84, 50]); // the rod
    return {
      cv: inked(S).done(),
      fw: 20,
      extra: (c, x, y, f) => {
        const tw = (f + x * 3) % 160 < 8 ? 2 : 0;
        c.strokeStyle = 'rgba(240,248,255,0.9)';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(x - 14 + 21.5, y - 22 + 2);
        c.lineTo(x - 14 + 27, y - 22 + 16 + tw);
        c.stroke();
      },
    };
  })();
  P.windchime = (() => {
    const S = sprite(22, 52),
      WD = [
        [96, 78, 60],
        [150, 128, 100],
        [196, 176, 146],
      ],
      CAP = ROOF.blue;
    S.rect(2, 48, 8, 4, WD[0]);
    S.rect(3, 48, 6, 1, WD[2]);
    for (let y = 6; y < 48; y++) {
      S.rect(4, y, 2, 1, WD[2]);
      S.put(6, y, WD[1]);
    } // the post on its foot
    S.rect(2, 6, 20, 3, WD[1]);
    S.rect(2, 6, 20, 1, WD[2]); // the crossbeam
    for (let y = 0; y < 6; y++) {
      const half = 2 + y * 1.6;
      for (let x = Math.round(12 - half); x <= Math.round(12 + half); x++)
        if (x >= 0 && x < 22) S.put(x, y, y === 5 ? CAP[1] : x < 12 ? CAP[4] : CAP[3]);
    } // the cap
    return {
      cv: inked(S).done(),
      fw: 8,
      extra: (c, x, y, f) => {
        const L = [12, 17, 14, 19, 13],
          C2 = ['#e4eefa', '#e8c070', '#d4e4f6', '#e8c070', '#e4eefa'];
        for (let i = 0; i < 5; i++) {
          const sx = x - 11 + 9 + i * 2.6,
            sy = y - 52 + 9,
            a = Math.sin(f * 0.07 + i * 1.3 + x * 0.1) * 0.2,
            ex = sx + Math.sin(a) * L[i],
            ey = sy + 2 + Math.cos(a) * L[i];
          c.strokeStyle = 'rgba(60,50,40,0.85)';
          c.lineWidth = 1;
          c.beginPath();
          c.moveTo(sx, sy);
          c.lineTo(sx + Math.sin(a) * 2, sy + 2);
          c.stroke();
          c.strokeStyle = 'rgba(40,40,60,0.7)';
          c.lineWidth = 3;
          c.beginPath();
          c.moveTo(sx + Math.sin(a) * 2, sy + 2);
          c.lineTo(ex, ey);
          c.stroke();
          c.strokeStyle = C2[i];
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(sx + Math.sin(a) * 2, sy + 2);
          c.lineTo(ex, ey);
          c.stroke();
          if ((f + i * 23 + x) % 120 < 6) {
            c.fillStyle = '#ffffff';
            c.fillRect(Math.round(ex) - 1, Math.round(ey) - 3, 1, 3);
          }
        }
      },
    };
  })();
  // Mistral Heights: the bell tower (the Wind Keeper's tower, the top of the town): a tall whitewashed shaft of dressed stone, an
  // open belfry with the bronze bell swinging in it, a slate spire and a gold finial, a door at its foot, narrow windows
  P.mistraltower = (() => {
    const w = 46,
      h = 110,
      S = sprite(w, h),
      SL = ROOF.slate,
      WH = [
        [150, 152, 164],
        [204, 206, 214],
        [230, 232, 238],
        [246, 246, 250],
      ];
    for (let y = 50; y < h; y++)
      for (let x = 7; x < 39; x++) {
        const row = Math.floor(y / 7),
          seam = y % 7 === 6 || (x + (row % 2) * 6) % 12 === 0;
        S.put(x, y, seam ? WH[0] : x < 12 ? WH[3] : x > 34 ? WH[1] : WH[2]);
      } // the shaft
    for (let y = 24; y < 50; y++)
      for (let x = 5; x < 41; x++) {
        const inArch = x > 10 && x < 35 && y > 29 + Math.max(0, 5 - Math.sqrt(Math.max(0, 144 - (x - 23) ** 2)) * 0.45) && y < 47;
        S.put(x, y, inArch ? (y < 34 ? [30, 30, 46] : [52, 56, 76]) : x < 9 ? WH[3] : x > 37 ? WH[1] : WH[2]);
      } // the belfry and its arch
    S.rect(3, 46, 40, 5, WH[1]);
    S.rect(3, 46, 40, 2, WH[3]);
    S.rect(3, 21, 40, 4, WH[1]);
    S.rect(3, 21, 40, 2, WH[3]); // the cornices
    for (let y = 2; y < 22; y++) {
      const half = 1 + y * 1.0;
      for (let x = Math.round(23 - half); x <= Math.round(23 + half); x++) S.put(x, y, lit(SL, x - 23, y - 14, 12));
    } // the spire
    S.rect(22, 0, 3, 3, [240, 200, 72]);
    S.put(23, 0, [255, 240, 160]); // the finial
    S.rect(20, 60, 6, 11, [40, 60, 96]);
    S.rect(20, 60, 6, 2, WH[1]);
    S.rect(21, 62, 2, 4, [120, 160, 210]); // a narrow window
    S.rect(17, h - 20, 12, 20, WOOD[0]);
    S.rect(18, h - 19, 10, 19, WOOD[2]);
    S.rect(22, h - 19, 1, 19, WOOD[0]);
    for (let x = 17; x < 29; x++) {
      const ay = Math.round(Math.sqrt(Math.max(0, 36 - (x - 23) ** 2)));
      for (let y = h - 20 - ay; y < h - 20; y++) S.put(x, y, WOOD[1]);
    } // the door
    return {
      cv: inked(S).done(),
      fw: 30,
      extra: (c, x, y, f) => {
        const sw = Math.sin(f * 0.04) * 0.3;
        c.save();
        c.translate(x, y - h + 30);
        c.rotate(sw);
        c.fillStyle = '#5a3c14';
        c.fillRect(-1, 0, 2, 3);
        c.fillStyle = '#b4802c';
        c.beginPath();
        c.moveTo(-4, 3);
        c.lineTo(4, 3);
        c.lineTo(8, 14);
        c.lineTo(-8, 14);
        c.closePath();
        c.fill();
        c.fillStyle = '#e0b050';
        c.fillRect(-4, 5, 3, 7);
        c.fillStyle = '#7a5418';
        c.fillRect(-8, 13, 16, 2);
        c.fillStyle = '#3a2810';
        c.fillRect(-1, 14, 3, 3);
        c.restore();
      },
    };
  })();
  // a flagpole with a waving pennant (drawn each frame)
  P.flag = (() => {
    const S = sprite(8, 40);
    S.rect(3, 2, 2, 38, [150, 150, 160]);
    S.rect(3, 2, 1, 38, [210, 210, 220]);
    S.rect(1, 37, 6, 3, STONE[1]);
    S.rect(2, 0, 4, 2, [240, 200, 72]);
    return {
      cv: S.done(),
      fw: 4,
      extra: (c, x, y, f) => {
        c.fillStyle = '#e8341c';
        c.beginPath();
        c.moveTo(x + 1, y - 37);
        for (let i = 0; i <= 14; i++) c.lineTo(x + 1 + i, y - 37 + Math.sin(f * 0.12 + i * 0.5) * 1.5 + i * 0.15);
        for (let i = 14; i >= 0; i--) c.lineTo(x + 1 + i, y - 31 + Math.sin(f * 0.12 + i * 0.5) * 1.5);
        c.fill();
      },
    };
  })();
  // Team Harness's banner: a dark pole, a slate-violet banner with their pale "hush" mark (a closed eye), hanging still
  P.calmbanner = (() => {
    const S = sprite(16, 44);
    S.rect(7, 2, 2, 42, [60, 62, 74]);
    S.rect(7, 2, 1, 42, [110, 112, 126]);
    S.rect(4, 41, 8, 3, [70, 72, 84]);
    S.rect(2, 4, 12, 2, [60, 62, 74]);
    for (let y = 6; y < 26; y++)
      for (let x = 3; x < 13; x++) {
        if (y > 22 && Math.abs(x - 8) < (y - 22) * 1.4) continue;
        S.put(x, y, x < 5 ? [70, 66, 104] : x > 11 ? [56, 52, 86] : [88, 82, 128]);
      }
    for (let x = 5; x < 11; x++) S.put(x, 13 + Math.round(Math.abs(x - 7.5) * 0.5), [214, 210, 236]);
    S.put(6, 15, [214, 210, 236]);
    S.put(8, 16, [214, 210, 236]);
    S.put(10, 15, [214, 210, 236]);
    return { cv: inked(S).done(), fw: 6 };
  })();
  // the Harness Engine (Highcrest Spire): a grey steel drum on struts, three intake fans turning, warning lights, a humming glow
  P.engine = (() => {
    const w = 72,
      h = 56,
      S = sprite(w, h),
      ST = [
        [54, 58, 70],
        [86, 92, 108],
        [118, 124, 140],
        [150, 156, 172],
        [190, 196, 210],
      ];
    for (let y = 8; y < 44; y++)
      for (let x = 6; x < w - 6; x++) {
        const dx = (x - w / 2) / (w / 2 - 6),
          band = (y - 8) % 9 === 8;
        S.put(x, y, band ? ST[0] : lit(ST, dx * 10, y - 26, 12, 0));
      }
    for (let x = 6; x < w - 6; x++) {
      S.put(x, 8, ST[4]);
      S.put(x, 43, ST[0]);
    }
    for (const sx of [10, w - 14])
      for (let y = 44; y < h; y++) {
        S.rect(sx, y, 4, 1, ST[1]);
        S.put(sx, y, ST[3]);
      }
    S.rect(4, h - 3, w - 8, 3, ST[1]);
    S.rect(4, h - 3, w - 8, 1, ST[3]);
    for (const fx of [18, 36, 54])
      for (let y = 14; y < 30; y++)
        for (let x = fx - 8; x < fx + 8; x++) {
          const d = Math.hypot(x - fx + 0.5, y - 22 + 0.5);
          if (d < 8) S.put(x, y, d > 7 ? ST[0] : [36, 38, 48]);
        }
    return {
      cv: inked(S).done(),
      fw: 64,
      extra: (c, x, y, f) => {
        const top = y - h + 2,
          left = x - w / 2;
        for (const fx of [18, 36, 54]) {
          c.save();
          c.translate(left + fx, top + 22);
          c.rotate(f * 0.25);
          c.fillStyle = '#9aa0b4';
          for (let i = 0; i < 3; i++) {
            c.rotate(TAU / 3);
            c.fillRect(-1, -7, 2, 7);
          }
          c.restore();
        }
        const on = (f >> 4) & 1;
        c.fillStyle = on ? '#ff4040' : '#702020';
        c.fillRect(left + 8, top + 34, 3, 3);
        c.fillStyle = on ? '#702020' : '#ff4040';
        c.fillRect(left + w - 11, top + 34, 3, 3);
        c.fillStyle = `rgba(170,150,255,${0.18 + 0.12 * Math.sin(f * 0.08)})`;
        c.fillRect(left + 8, top + 36, w - 16, 5);
      },
    };
  })();
  // a lighthouse on a rocky point: a white tower with red bands, a gallery, a lamp room whose light sweeps round (drawn each frame)
  P.lighthouse = (() => {
    const w = 30,
      h = 92,
      S = sprite(w, h),
      RED = [
        [150, 30, 30],
        [200, 50, 44],
        [226, 80, 70],
      ];
    for (let y = 26; y < h - 6; y++) {
      const half = 6 + ((y - 26) / (h - 32)) * 4;
      for (let x = Math.round(w / 2 - half); x <= Math.round(w / 2 + half); x++) {
        const red = Math.floor((y - 26) / 12) % 2 === 1,
          dx = (x - w / 2) / half;
        const P0 = red ? RED : [WALL[1], WALL[2], WALL[3]];
        S.put(x, y, dx < -0.4 ? P0[2] : dx > 0.5 ? P0[0] : P0[1]);
      }
    }
    S.rect(5, 22, 20, 4, [60, 64, 74]);
    S.rect(5, 22, 20, 1, [120, 124, 136]);
    for (let y = 10; y < 22; y++)
      for (let x = 9; x < 21; x++) S.put(x, y, x === 9 || x === 20 || y === 10 ? [50, 54, 64] : [250, 236, 160]);
    for (let y = 2; y < 10; y++) for (let x = 15 - (y - 1); x <= 15 + (y - 1); x++) if (x >= 8 && x < 22) S.put(x, y, [170, 40, 36]);
    S.rect(4, h - 6, 22, 6, STONE[1]);
    S.rect(4, h - 6, 22, 1, STONE[2]);
    S.rect(12, h - 18, 6, 12, [70, 50, 34]);
    return {
      cv: inked(S).done(),
      fw: 24,
      extra: (c, x, y, f) => {
        c.save();
        c.globalAlpha = 0.25 + 0.15 * Math.sin(f * 0.06);
        c.fillStyle = '#fff6c0';
        c.beginPath();
        c.arc(x, y - h + 16, 7, 0, TAU);
        c.fill();
        c.restore();
      },
    };
  })();
  // a shaft of daylight through a crack in a cave roof: a soft slanted beam with dust motes (its floor pool is drawn with the glows)
  P.lightshaft = (() => {
    const S = sprite(4, 4);
    return {
      cv: S.done(),
      fw: 2,
      flat: true,
      extra: (c, x, y, f) => {
        c.save();
        const g = c.createLinearGradient(x, y - 90, x, y);
        g.addColorStop(0, 'rgba(255,244,210,0)');
        g.addColorStop(1, 'rgba(255,244,210,0.22)');
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(x - 6 - 20, y - 90);
        c.lineTo(x + 6 - 20, y - 90);
        c.lineTo(x + 16, y - 6);
        c.lineTo(x - 16, y - 6);
        c.closePath();
        c.fill();
        c.fillStyle = 'rgba(255,248,220,0.7)';
        for (let i = 0; i < 6; i++) {
          const t = ((f * 0.4 + i * 37) % 80) / 80;
          c.fillRect(Math.round(x - 18 + t * 26 + Math.sin(f * 0.03 + i) * 4), Math.round(y - 88 + t * 80), 1, 1);
        }
        c.restore();
      },
    };
  })();
  // a park bench (wooden slats on stone feet) and a flower pot (a stone planter of blooms), for squares and plazas
  P.parkbench = (() => {
    const w = 30,
      h = 16,
      S = sprite(w, h);
    S.rect(2, 10, 4, 6, STONE[1]);
    S.rect(w - 6, 10, 4, 6, STONE[1]);
    S.rect(2, 10, 4, 1, STONE[2]);
    S.rect(w - 6, 10, 4, 1, STONE[2]);
    for (let k = 0; k < 3; k++) {
      S.rect(0, 2 + k * 3, w, 2, WOOD[1]);
      S.rect(0, 2 + k * 3, w, 1, WOOD[3]);
    }
    return { cv: inked(S).done(), fw: 26 };
  })();
  P.planter = (() => {
    const w = 16,
      h = 16,
      S = sprite(w, h);
    for (let y = 8; y < 16; y++)
      for (let x = 2; x < 14; x++) {
        if (y === 15 && (x < 3 || x > 12)) continue;
        S.put(x, y, x < 5 ? STONE[2] : x > 11 ? STONE[0] : STONE[1]);
      }
    S.rect(2, 8, 12, 1, [210, 204, 194]);
    for (let k = 0; k < 14; k++) {
      const x = 3 + Math.floor(hash(k, 1, 790) * 10),
        y = 2 + Math.floor(hash(k, 2, 790) * 6);
      S.put(
        x,
        y,
        k % 3 === 0
          ? [60, 120, 50]
          : [
              [232, 80, 90],
              [250, 210, 80],
              [180, 120, 230],
              [255, 255, 255],
            ][k % 4],
      );
      S.put(x, y + 1, [44, 100, 40]);
    }
    return { cv: inked(S).done(), fw: 12 };
  })();
  // a little bird on the ground: pecks, hops a step now and then (drawn each frame); a sleeping cat curled up
  P.bird = (() => {
    const S = sprite(2, 2);
    return {
      cv: S.done(),
      fw: 2,
      flat: true,
      extra: (c, x, y, f) => {
        const ph = (f + x * 7) % 220,
          hop = ph > 200 ? Math.round(Math.sin(((ph - 200) / 20) * Math.PI) * 3) : 0,
          peck = ph % 40 < 6 ? 1 : 0,
          dx = Math.floor((f + x * 7) / 220) % 2 ? -3 : 0;
        const X = Math.round(x + dx),
          Y = Math.round(y - 2 - hop);
        c.fillStyle = 'rgba(0,0,0,0.25)';
        c.fillRect(X - 2, y, 5, 1);
        c.fillStyle = '#5a4a3a';
        c.fillRect(X - 2, Y - 3, 4, 3);
        c.fillStyle = '#8a7258';
        c.fillRect(X - 1, Y - 3, 2, 1);
        c.fillStyle = '#4a3a2a';
        c.fillRect(X + 2, Y - 4 + peck, 2, 2);
        c.fillStyle = '#e8b040';
        c.fillRect(X + 4, Y - 3 + peck, 1, 1);
      },
    };
  })();
  P.cat = (() => {
    const w = 14,
      h = 9,
      S = sprite(w, h),
      F = [
        [200, 120, 50],
        [232, 160, 80],
        [250, 200, 140],
      ];
    for (let y = 2; y < h; y++)
      for (let x = 1; x < w - 1; x++) {
        const d = Math.hypot((x - 7) / 6, (y - 5.5) / 3.5);
        if (d > 1) continue;
        S.put(x, y, d > 0.8 ? F[0] : y < 5 ? F[2] : F[1]);
      }
    S.put(3, 1, F[0]);
    S.put(5, 1, F[0]);
    S.put(3, 2, F[1]);
    S.put(5, 2, F[1]);
    for (let x = 9; x < 13; x++) S.put(x, 7, F[0]);
    S.put(4, 4, [60, 40, 30]);
    return { cv: inked(S).done(), fw: 10 };
  })();
  // reference B details: a laundry line between two posts (cloths sway), a pumpkin patch, a stone well with a roof, a watering can
  P.laundry = (() => {
    const w = 42,
      h = 30,
      S = sprite(w, h);
    for (const px of [1, w - 3]) {
      S.rect(px, 4, 2, h - 4, WOOD[0]);
      S.rect(px, 4, 1, h - 4, WOOD[2]);
    }
    return {
      cv: inked(S).done(),
      fw: 36,
      extra: (c, x, y, f) => {
        const L = x - w / 2 + 2,
          Rr = x + w / 2 - 2,
          ty = y - h + 7;
        c.strokeStyle = '#3a3030';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(L, ty);
        c.quadraticCurveTo(x, ty + 4, Rr, ty);
        c.stroke();
        [
          ['#f4f0e6', 6, 9],
          ['#7aa6d8', 14, 8],
          ['#e8b0b8', 22, 10],
          ['#f4f0e6', 30, 7],
        ].forEach(([col, dx, hh], i) => {
          const sw = Math.round(Math.sin(f * 0.06 + i) * 1.2),
            X = L + dx,
            Y = ty + 2 + Math.round(Math.sin((dx / (Rr - L)) * Math.PI) * 3);
          c.fillStyle = 'rgba(0,0,0,0.3)';
          c.fillRect(X + 1 + sw, Y + 1, 6, hh);
          c.fillStyle = col;
          c.fillRect(X + sw, Y, 6, hh);
          c.fillStyle = 'rgba(255,255,255,0.35)';
          c.fillRect(X + sw, Y, 2, hh);
        });
      },
    };
  })();
  P.pumpkins = (() => {
    const w = 30,
      h = 14,
      S = sprite(w, h),
      PK = [
        [150, 70, 20],
        [214, 110, 30],
        [240, 150, 50],
      ];
    for (const [px, py, r] of [
      [6, 9, 5],
      [16, 10, 4],
      [24, 8, 5],
    ]) {
      for (let y = -r; y <= r; y++)
        for (let x = -r - 1; x <= r + 1; x++) {
          if ((x / (r + 1)) ** 2 + (y / r) ** 2 > 1) continue;
          S.put(px + x, py + y, Math.abs(x) % 3 === 0 && Math.abs(y) < r - 1 ? PK[0] : y < 0 && x < 0 ? PK[2] : PK[1]);
        }
      S.put(px, py - r - 1, [70, 110, 40]);
      S.put(px + 1, py - r - 2, [70, 110, 40]);
    }
    for (let x = 2; x < w - 2; x += 3) S.put(x, h - 1, [60, 104, 40]);
    return { cv: inked(S).done(), fw: 26 };
  })();
  P.well = (() => {
    const w = 28,
      h = 40,
      S = sprite(w, h);
    for (let y = 22; y < h; y++)
      for (let x = 3; x < w - 3; x++) {
        const row = Math.floor((y - 22) / 4),
          seam = (y - 22) % 4 === 3 || (x + row * 3) % 7 === 0;
        S.put(x, y, seam ? STONE[0] : x < 7 ? STONE[2] : x > w - 8 ? STONE[0] : STONE[1]);
      }
    S.rect(4, 21, w - 8, 3, [40, 60, 90]);
    S.rect(5, 22, w - 10, 1, [70, 110, 150]);
    for (const px of [4, w - 6]) {
      S.rect(px, 6, 2, 16, WOOD[0]);
      S.rect(px, 6, 1, 16, WOOD[2]);
    }
    for (let y = 0; y < 8; y++)
      for (let x = 1 + (7 - y); x < w - 1 - (7 - y); x++)
        S.put(x, y + 1, y === 7 ? ROOF.red[0] : y < 2 ? ROOF.red[3] : (x + y) % 4 === 0 ? ROOF.red[1] : ROOF.red[2]);
    S.rect(9, 12, w - 18, 1, WOOD[1]);
    S.rect(13, 13, 2, 5, [80, 70, 60]);
    return { cv: inked(S).done(), fw: 22 };
  })();
  P.wateringcan = (() => {
    const S = sprite(12, 9);
    S.rect(2, 3, 6, 5, [90, 130, 150]);
    S.rect(2, 3, 6, 1, [150, 190, 210]);
    S.rect(8, 4, 3, 1, [90, 130, 150]);
    S.put(11, 3, [90, 130, 150]);
    S.rect(3, 1, 4, 1, [60, 90, 110]);
    return { cv: inked(S).done(), fw: 8 };
  })();
  // a market stall: a wooden table on posts under a striped awning, crates of fruit and fish on it (towns' markets)
  const mkStall = (GOODS) => {
    const w = 34,
      h = 34,
      S = sprite(w, h),
      AW = [
        [176, 40, 36],
        [226, 70, 60],
        [246, 236, 220],
        [214, 204, 186],
      ];
    for (const px of [3, w - 5])
      for (let y = 10; y < h - 2; y++) {
        S.put(px, y, WOOD[0]);
        S.put(px + 1, y, WOOD[2]);
      }
    S.rect(1, h - 14, w - 2, 4, WOOD[1]);
    S.rect(1, h - 14, w - 2, 1, WOOD[3]);
    S.rect(2, h - 10, w - 4, 8, WOOD[0]);
    S.rect(3, h - 10, w - 6, 7, WOOD[1]);
    for (let i = 0; i < 4; i++) {
      const cx = 4 + i * 7,
        col = GOODS[i];
      S.rect(cx, h - 18, 6, 4, WOOD[2]);
      for (let k = 0; k < 5; k++) S.put(cx + (k % 3) * 2, h - 19 - ((k >> 1) & 1), col);
    }
    for (let y = 2; y < 11; y++)
      for (let x = 0; x < w; x++) {
        const st = Math.floor(x / 4) % 2;
        S.put(x, y, y === 10 ? AW[0] : st ? AW[2] : AW[1]);
      }
    for (let x = 0; x < w; x += 4) {
      S.put(x + 1, 11, AW[1]);
      S.put(x + 2, 11, AW[1]);
    }
    return { cv: inked(S).done(), fw: 30 };
  };
  P.stall = mkStall([
    [240, 120, 40],
    [120, 200, 70],
    [230, 60, 70],
    [120, 170, 220],
  ]);
  P.stallflowers = mkStall([
    [246, 214, 60],
    [170, 110, 220],
    [250, 236, 120],
    [140, 90, 200],
  ]); // (Saltreach, blind round 2: Gemini's plaza stall sells yellow and purple flowers)
  // a bell tower: a tall white stone tower, an open arch with a bronze bell (swinging), a slate spire
  P.belltower = (() => {
    const w = 30,
      h = 84,
      S = sprite(w, h),
      SL = ROOF.slate;
    for (let y = 26; y < h; y++)
      for (let x = 5; x < 25; x++) {
        const row = Math.floor(y / 6),
          seam = y % 6 === 5 || (x + row * 5) % 10 === 0;
        S.put(x, y, seam ? WALL[1] : x < 9 ? WALL[3] : x > 21 ? WALL[1] : WALL[2]);
      }
    for (let y = 30; y < 44; y++)
      for (let x = 9; x < 21; x++) {
        const ay = Math.sqrt(Math.max(0, 1 - ((x - 15) / 6) ** 2)) * 4;
        if (y < 30 + 4 - ay) continue;
        S.put(x, y, [40, 34, 44]);
      }
    for (let y = 0; y < 26; y++) {
      const half = 1 + y * 0.5;
      for (let x = Math.round(15 - half); x <= Math.round(15 + half); x++) S.put(x, y, lit(SL, x - 15, y - 14, 10));
    }
    S.rect(3, 24, 24, 3, WALL[1]);
    S.rect(3, 24, 24, 1, WALL[3]);
    S.rect(12, h - 14, 6, 14, WOOD[0]);
    S.rect(13, h - 13, 4, 13, WOOD[2]);
    S.rect(14, 2, 2, 1, [240, 200, 72]);
    return {
      cv: inked(S).done(),
      fw: 18,
      extra: (c, x, y, f) => {
        const sw = Math.sin(f * 0.05) * 0.35,
          bx = x,
          by = y - 84 + 32;
        c.save();
        c.translate(bx, by);
        c.rotate(sw);
        c.fillStyle = '#b4802c';
        c.beginPath();
        c.moveTo(-4, 0);
        c.lineTo(4, 0);
        c.lineTo(6, 8);
        c.lineTo(-6, 8);
        c.closePath();
        c.fill();
        c.fillStyle = '#e8b85a';
        c.fillRect(-3, 1, 2, 6);
        c.fillStyle = '#5a3a14';
        c.fillRect(-1, 8, 2, 2);
        c.restore();
      },
    };
  })();
  // type homes (Glimmer Glade): a toadstool cluster (pink and red caps with white spots), and drifting motes of fairy light
  P.toadstool = (() => {
    const variants = [0, 1, 2].map((vk) => {
      const w = 20,
        h = 16,
        S = sprite(w, h),
        CAP =
          vk === 1
            ? [
                [150, 40, 70],
                [222, 84, 128],
                [250, 150, 186],
              ]
            : [
                [150, 30, 30],
                [214, 58, 50],
                [244, 120, 100],
              ];
      for (const [cx, cy, r] of [
        [6, 9, 4],
        [13, 7, 5],
        [16, 12, 3],
      ].slice(0, vk === 2 ? 2 : 3)) {
        S.rect(cx - 1, cy, 2, h - cy, [236, 226, 206]);
        S.rect(cx - 1, cy, 1, h - cy, [255, 250, 240]);
        for (let y = -r; y <= 0; y++)
          for (let x = -r - 1; x <= r + 1; x++) {
            if ((x / (r + 1)) ** 2 + (y / r) ** 2 > 1) continue;
            S.put(cx + x, cy + y, y < -r * 0.5 && x < 0 ? CAP[2] : x > r * 0.4 ? CAP[0] : CAP[1]);
          }
        S.put(cx - 2, cy - r + 2, [255, 255, 255]);
        S.put(cx + 1, cy - r + 1, [255, 255, 255]);
        S.put(cx + 2, cy - 2, [255, 255, 255]);
      }
      return inked(S).done();
    });
    return { cv: variants[0], variants, fw: 16 };
  })();
  P.glimmer = (() => {
    const S = sprite(2, 2);
    return {
      cv: S.done(),
      fw: 2,
      flat: true,
      extra: (c, x, y, f) => {
        c.save();
        for (let i = 0; i < 8; i++) {
          const t = ((f * 0.5 + i * 29 + x) % 160) / 160,
            a = 0.35 + 0.65 * Math.sin(t * Math.PI),
            px = x + Math.sin(f * 0.02 + i * 1.7) * 14 + (i - 2.5) * 5,
            py = y - 6 - t * 26 + Math.cos(f * 0.03 + i) * 3;
          c.fillStyle = `rgba(255,190,240,${0.22 * a})`;
          c.beginPath();
          c.arc(px, py, 4, 0, TAU);
          c.fill();
          c.fillStyle = `rgba(255,${210 + (i % 3) * 20},${240 - (i % 2) * 50},${0.95 * a})`;
          c.fillRect(Math.round(px) - 1, Math.round(py), 3, 1);
          c.fillRect(Math.round(px), Math.round(py) - 1, 1, 3);
        }
        const g = c.createRadialGradient(x, y - 10, 2, x, y - 10, 26);
        g.addColorStop(0, 'rgba(255,200,240,0.16)');
        g.addColorStop(1, 'rgba(255,200,240,0)');
        c.fillStyle = g;
        c.fillRect(x - 26, y - 36, 52, 52);
        c.restore();
      },
    };
  })();
  // type homes 2-7 (2026-11-27): Sparkfield (pylon, coil), Duskhollow (eyes), Sourmire (bubbles), Wyrmscale (nest), Breakstone (training post), Mirrormere (standing stone)
  P.pylon = (() => {
    const w = 26,
      h = 64,
      S = sprite(w, h),
      M = [
        [70, 76, 88],
        [130, 138, 150],
        [190, 196, 206],
      ];
    for (let y = 4; y < h; y++) {
      const half = 2 + (y / h) * 9;
      const L = Math.round(w / 2 - half),
        R = Math.round(w / 2 + half);
      S.put(L, y, M[0]);
      S.put(L + 1, y, M[2]);
      S.put(R, y, M[0]);
      S.put(R - 1, y, M[1]);
      if (y % 8 === 0) for (let x = L; x <= R; x++) S.put(x, y, M[1]);
      if (y % 8 < 8) {
        const t = (y % 8) / 8;
        S.put(Math.round(L + (R - L) * t), y, M[1]);
      }
    }
    for (const yy of [8, 18]) {
      S.rect(1, yy, w - 2, 2, M[1]);
      S.rect(1, yy, w - 2, 1, M[2]);
      for (const x of [1, w - 3]) {
        S.rect(x, yy + 2, 2, 3, [220, 220, 200]);
      }
    }
    S.rect(w / 2 - 1, 0, 2, 5, M[1]);
    return {
      cv: inked(S).done(),
      fw: 18,
      extra: (c, x, y, f) => {
        if ((f + x) % 150 < 4) {
          c.fillStyle = 'rgba(200,230,255,0.9)';
          c.fillRect(x - 12, y - 64 + 8, 2, 2);
          c.fillRect(x + 10, y - 64 + 18, 2, 2);
        }
      },
    };
  })();
  P.coil = (() => {
    const w = 18,
      h = 34,
      S = sprite(w, h);
    S.rect(4, h - 6, 10, 6, [70, 76, 88]);
    S.rect(4, h - 6, 10, 1, [150, 158, 170]);
    for (let y = 10; y < h - 6; y++) {
      S.put(7, y, y & 1 ? [184, 110, 50] : [230, 160, 80]);
      S.put(8, y, y & 1 ? [150, 84, 36] : [210, 140, 64]);
      S.put(9, y, y & 1 ? [184, 110, 50] : [230, 160, 80]);
      S.put(10, y, y & 1 ? [150, 84, 36] : [200, 130, 60]);
    }
    for (let y = 2; y < 11; y++)
      for (let x = 3; x < 15; x++) {
        const d = Math.hypot((x - 8.5) / 5.5, (y - 6) / 4.5);
        if (d <= 1) S.put(x, y, d > 0.8 ? [90, 96, 108] : y < 5 ? [230, 234, 240] : [170, 176, 188]);
      }
    return {
      cv: inked(S).done(),
      fw: 12,
      extra: (c, x, y, f) => {
        const k = (f + x * 3) % 90;
        if (k > 30) return;
        c.save();
        c.strokeStyle = `rgba(190,230,255,${0.9 - k / 40})`;
        c.lineWidth = 1;
        c.beginPath();
        let px = x,
          py = y - 28;
        c.moveTo(px, py);
        for (let i = 0; i < 5; i++) {
          px += (hash(f >> 2, i, x) - 0.5) * 14;
          py -= 3 + hash(i, f >> 2, x) * 4;
          c.lineTo(px, py);
        }
        c.stroke();
        c.fillStyle = 'rgba(160,210,255,0.25)';
        c.beginPath();
        c.arc(x, y - 30, 9, 0, TAU);
        c.fill();
        c.restore();
      },
    };
  })();
  P.eyes = (() => {
    const S = sprite(2, 2);
    return { cv: S.done(), fw: 2, flat: true };
  })(); // (drawn over the dusk in sky(): Duskhollow)
  P.bubbles = (() => {
    const S = sprite(2, 2);
    return {
      cv: S.done(),
      fw: 2,
      flat: true,
      extra: (c, x, y, f) => {
        for (let i = 0; i < 4; i++) {
          const t = ((f + i * 40 + x) % 160) / 160,
            r = 1.5 + t * 3,
            px = x + (i - 1.5) * 6 + Math.sin(f * 0.05 + i) * 2;
          c.strokeStyle = `rgba(220,160,255,${0.8 * (1 - t)})`;
          c.lineWidth = 1;
          c.beginPath();
          c.arc(px, y - t * 6, r, 0, TAU);
          c.stroke();
        }
        c.fillStyle = 'rgba(150,80,190,0.12)';
        c.beginPath();
        c.ellipse(x, y - 14, 22, 10, 0, 0, TAU);
        c.fill();
      },
    };
  })();
  P.nest = (() => {
    const w = 30,
      h = 14,
      S = sprite(w, h);
    for (let y = 2; y < h; y++)
      for (let x = 0; x < w; x++) {
        const d = Math.hypot((x - 15) / 15, (y - 8) / 6);
        if (d > 1) continue;
        S.put(x, y, d > 0.6 ? ((x + y) % 3 ? [120, 84, 46] : [168, 120, 66]) : [70, 48, 30]);
      }
    for (const [ex, col] of [
      [11, [150, 200, 230]],
      [16, [236, 210, 160]],
      [20, [150, 200, 230]],
    ]) {
      S.rect(ex, 5, 4, 4, col);
      S.put(ex, 5, [255, 255, 255]);
    }
    return { cv: inked(S).done(), fw: 24 };
  })();
  P.dummy = (() => {
    const w = 16,
      h = 34,
      S = sprite(w, h);
    S.rect(6, 4, 4, h - 4, WOOD[1]);
    S.rect(6, 4, 1, h - 4, WOOD[3]);
    S.rect(2, 12, 12, 3, WOOD[0]);
    S.rect(2, 12, 12, 1, WOOD[2]);
    for (let y = 16; y < 26; y++) S.rect(4, y, 8, 1, y & 1 ? [200, 176, 120] : [170, 146, 96]);
    S.rect(5, 0, 6, 5, [210, 186, 140]);
    return { cv: inked(S).done(), fw: 10 };
  })();
  P.menhir = (() => {
    const variants = [0, 1].map((v) => {
      const w = 16,
        h = 40 - v * 8,
        S = sprite(w, h);
      for (let y = 0; y < h; y++) {
        const half = 5 + Math.sin(y * 0.3 + v) * 0.8 - (y < 6 ? (6 - y) * 0.6 : 0);
        for (let x = Math.round(8 - half); x <= Math.round(8 + half); x++) S.put(x, y, x < 7 ? STONE[2] : x > 10 ? STONE[0] : STONE[1]);
      }
      for (let i = 0; i < 5; i++) S.put(7 + (i % 2), 10 + i * 4, [150, 120, 210]);
      for (let i = 0; i < 6; i++) S.put(4 + Math.floor(hash(i, v, 940) * 8), h - 3 - Math.floor(hash(v, i, 941) * 10), [70, 110, 50]);
      return inked(S).done();
    });
    return {
      cv: variants[0],
      variants,
      fw: 12,
      extra: (c, x, y, f) => {
        const a = 0.15 + 0.12 * Math.sin(f * 0.04 + x);
        c.fillStyle = `rgba(190,150,255,${a})`;
        c.beginPath();
        c.arc(x, y - 22, 9, 0, TAU);
        c.fill();
      },
    };
  })();
  // ---- Sparkfield, rebuilt toward Gemini's blind Electric design (Sondre 2026-11-27: "Yes all of these look great and we should
  // try and recreate them"): storm-struck silver trees, a rusted lattice pylon, lamp posts, glass coil jars, copper rocks, crackling
  // plants, a stone nest, gears, water wheels, a generator and a tank
  const RUST = [
      [52, 30, 20],
      [96, 56, 32],
      [140, 82, 44],
      [176, 112, 60],
      [214, 150, 90],
    ],
    IRON = [
      [40, 40, 44],
      [74, 74, 80],
      [110, 110, 116],
      [150, 150, 156],
      [196, 196, 200],
    ];
  const BOLT = [
      [255, 236, 90],
      [255, 252, 200],
    ],
    ARC = [
      [120, 226, 255],
      [220, 248, 255],
    ];
  P.stormtree = (() => {
    const variants = [0, 1].map((v) => {
      const w = 84,
        h = 112,
        S = sprite(w, h),
        B = [
          [66, 68, 74],
          [134, 136, 142],
          [176, 178, 184],
          [216, 218, 222],
        ];
      const glow = [];
      const branch = (x, y, len, ang, wd, d) => {
        for (let t = 0; t < len; t++) {
          const X = x + Math.cos(ang) * t + Math.sin(t * 0.4 + d) * 0.6,
            Y = y - Math.sin(ang) * t;
          for (let k = 0; k < wd; k++) S.put(X + k - wd / 2, Y, k === 0 ? B[3] : k === wd - 1 ? B[0] : k < wd / 2 ? B[2] : B[1]);
          if (wd >= 3 && hash(Math.round(X), Math.round(Y), 960 + v) < 0.22) glow.push([Math.round(X), Math.round(Y)]);
          if (d < 4 && t > len * 0.35 && hash(t, d, 961 + v) < 0.09)
            branch(
              X,
              Y,
              len * (0.42 + hash(t, d, 962) * 0.2),
              ang + (hash(t, d, 963) < 0.5 ? 0.7 : -0.7) + (hash(d, t, 964) - 0.5) * 0.4,
              Math.max(1, wd - 2),
              d + 1,
            );
        }
      };
      branch(42, h - 2, 68 + v * 6, Math.PI / 2 + (v ? 0.08 : -0.06), 10, 0);
      branch(42, h - 30, 36, Math.PI / 2 + 0.9, 5, 1);
      branch(42, h - 36, 38, Math.PI / 2 - 0.85, 5, 1);
      for (let x = 30; x < 55; x++)
        for (let y = h - 6; y < h; y++) if (Math.abs(x - 42) < 11 - (h - y) * 1.4) S.put(x, y, x < 42 ? B[2] : B[1]); // the root flare
      inked(S);
      let y0 = h - 6;
      for (let k = 0; k < 18; k++) {
        const X = 40 + Math.round(Math.sin(k * 0.9) * 2),
          Y = y0 - k * 3;
        S.put(X, Y, BOLT[0]);
        S.put(X, Y + 1, BOLT[0]);
        S.put(X + 1, Y + 2, BOLT[1]);
      } // a glowing scar up the trunk
      for (const [X, Y] of glow) {
        S.put(X, Y, BOLT[0]);
        S.put(X, Y + 1, BOLT[0]);
      }
      return S.done();
    });
    return {
      cv: variants[0],
      variants,
      fw: 14,
      extra: (c, x, y, f) => {
        const a = 0.12 + 0.1 * Math.sin(f * 0.07 + x);
        c.fillStyle = `rgba(255,220,80,${a})`;
        c.fillRect(x - 3, y - 60, 6, 56);
      },
    };
  })();
  P.bigpylon = (() => {
    const w = 64,
      h = 120,
      S = sprite(w, h),
      M = RUST;
    const L = (y) => Math.round(w / 2 - (5 + (y / h) * 22)),
      R = (y) => Math.round(w / 2 + (5 + (y / h) * 22));
    for (let y = 8; y < h - 4; y++) {
      for (let k = 0; k < 3; k++) {
        S.put(L(y) + k, y, M[k ? 2 : 3]);
        S.put(R(y) - k, y, M[k ? 1 : 0]);
      }
    }
    for (let y0 = 14; y0 < h - 10; y0 += 14) {
      const y1 = y0 + 14;
      for (let t = 0; t <= 1; t += 0.02) {
        const ya = y0 + (y1 - y0) * t;
        S.put(L(y0) + (R(y1) - L(y0)) * t, ya, M[2]);
        S.put(R(y0) - (R(y1) - L(y0)) * t, ya, M[1]);
      }
      for (let x = L(y0); x <= R(y0); x++) {
        S.put(x, y0, M[3]);
        S.put(x, y0 + 1, M[1]);
      }
    }
    for (const [yy, ww] of [
      [16, 30],
      [34, 26],
    ]) {
      S.rect(w / 2 - ww, yy, ww * 2, 3, M[2]);
      S.rect(w / 2 - ww, yy, ww * 2, 1, M[4]);
      S.rect(w / 2 - ww, yy + 3, ww * 2, 1, M[0]);
      for (const x of [w / 2 - ww + 1, w / 2 + ww - 3]) {
        S.rect(x, yy + 4, 2, 5, [210, 206, 190]);
        S.put(x, yy + 9, [120, 116, 104]);
      }
    }
    S.rect(w / 2 - 2, 0, 4, 10, M[2]);
    S.rect(w / 2 - 1, 0, 1, 10, M[4]);
    for (const [x, y] of [
      [L(h - 5) - 2, h - 6],
      [R(h - 5) - 4, h - 6],
    ])
      S.rect(x, y, 8, 6, STONE[1]);
    return {
      cv: inked(S).done(),
      fw: 40,
      extra: (c, x, y, f) => {
        if ((f + x) % 170 < 5) {
          c.fillStyle = 'rgba(200,240,255,0.95)';
          c.fillRect(x - 30, y - 100, 3, 3);
          c.fillRect(x + 27, y - 82, 3, 3);
        }
      },
    };
  })();
  P.streetlamp = (() => {
    const w = 14,
      h = 56,
      S = sprite(w, h),
      I = IRON;
    S.rect(3, h - 5, 8, 5, I[1]);
    S.rect(3, h - 5, 8, 1, I[3]);
    for (let y = 14; y < h - 5; y++) {
      S.put(6, y, I[3]);
      S.put(7, y, I[1]);
    }
    S.rect(4, 13, 6, 2, I[1]);
    S.rect(2, 2, 10, 11, I[0]);
    S.rect(3, 3, 8, 9, [255, 214, 110]);
    S.rect(3, 3, 4, 4, [255, 246, 210]);
    S.rect(1, 1, 12, 2, I[2]);
    S.rect(5, 0, 4, 1, I[2]);
    return {
      cv: inked(S).done(),
      fw: 6,
      extra: (c, x, y, f) => {
        const k = 0.8 + 0.2 * Math.sin(f * 0.09 + x),
          g = c.createRadialGradient(x, y - 49, 2, x, y - 49, 30);
        g.addColorStop(0, `rgba(255,220,120,${0.22 * k})`);
        g.addColorStop(1, 'rgba(255,220,120,0)');
        c.fillStyle = g;
        c.fillRect(x - 30, y - 79, 60, 60);
      },
    };
  })();
  P.coiljar = (() => {
    const w = 50,
      h = 74,
      S = sprite(w, h),
      cx = w / 2;
    for (let y = 44; y < h - 2; y++)
      for (let x = 5; x < w - 5; x++) {
        const dx = (x - cx) / 20,
          bot = y > h - 8 && Math.hypot(dx, (y - (h - 8)) / 5) > 1;
        if (Math.abs(dx) > 1 || bot) continue;
        let c = dx < -0.6 ? IRON[3] : dx < -0.1 ? IRON[2] : dx < 0.55 ? IRON[1] : IRON[0];
        c = mix(c, RUST[2], 0.45);
        if (smooth(x, y, 6, 970) > 0.6) c = mix(c, RUST[3], 0.5);
        if (y === 52 || y === 53) c = RUST[1];
        if (y === 50 && (x & 3) === 0) c = IRON[4];
        S.put(x, y, c);
      }
    for (let y = 38; y < 50; y++)
      for (let x = 3; x < w - 3; x++) {
        const q = Math.hypot((x - cx) / 22, (y - 44) / 6);
        if (q > 1) continue;
        S.put(x, y, q > 0.82 ? IRON[0] : y < 43 ? IRON[3] : IRON[2]);
      } // the steel rim (seen from above)
    S.rect(cx - 5, h - 22, 10, 15, IRON[0]);
    S.rect(cx - 4, h - 21, 8, 13, RUST[1]);
    for (let y = h - 19; y < h - 9; y += 2) S.rect(cx - 3, y, 6, 1, RUST[3]); // a hatch
    for (const [sx, sy] of [
      [0, 56],
      [w - 6, 56],
      [3, h - 10],
      [w - 9, h - 10],
    ]) {
      S.rect(sx, sy, 6, 5, IRON[2]);
      S.rect(sx, sy, 6, 1, IRON[4]);
    } // pipe stubs and feet
    for (let y = 12; y < 42; y++)
      for (let x = 10; x < w - 10; x++) {
        const dx = (x - cx) / 14,
          top = y < 24 ? Math.hypot(dx, (y - 24) / 12) : Math.abs(dx);
        if (top > 1) continue;
        S.put(
          x,
          y,
          top > 0.88 ? [196, 222, 232] : dx < -0.45 && y < 36 && y > 16 ? [240, 250, 255] : [190, 216, 230],
          top > 0.88 ? 255 : 60,
        );
      }
    for (const lx of [8, cx - 1, w - 10]) S.rect(lx, h - 6, 3, 6, RUST[1]); // stubby legs
    for (let y = 46; y < h - 6; y++) {
      S.put(w - 9, y, IRON[3]);
      S.put(w - 6, y, IRON[1]);
      if (y % 3 === 0) {
        S.put(w - 8, y, IRON[2]);
        S.put(w - 7, y, IRON[2]);
      }
    } // a ladder up the side
    for (let y = 22; y < 40; y++)
      for (let x = cx - 6; x <= cx + 6; x++) {
        const ph = (((y + (x - cx) * 0.5) % 4) + 4) % 4;
        if (ph < 1.2) S.put(x, y, Math.abs(x - cx) < 3 ? [255, 214, 120] : [196, 116, 48]);
        else if (Math.abs(x - cx) < 1.5) S.put(x, y, [255, 236, 120]);
      } // a copper spring round a glowing core
    S.rect(cx - 1, 15, 2, 6, [255, 240, 160]);
    return {
      cv: S.done(),
      fw: 36,
      extra: (c, x, y, f) => {
        const k = 0.55 + 0.45 * Math.sin(f * 0.13 + x * 0.3),
          g = c.createRadialGradient(x, y - 48, 3, x, y - 48, 34);
        g.addColorStop(0, `rgba(255,226,90,${0.45 * k})`);
        g.addColorStop(1, 'rgba(255,226,90,0)');
        c.fillStyle = g;
        c.fillRect(x - 34, y - 82, 68, 68);
        if ((f + x) % 50 < 12) {
          c.strokeStyle = 'rgba(255,240,140,0.95)';
          c.lineWidth = 1;
          c.beginPath();
          let px = x,
            py = y - 60;
          c.moveTo(px, py);
          for (let i = 0; i < 5; i++) {
            px += (hash(f >> 2, i, x) - 0.5) * 16;
            py += 4;
            c.lineTo(px, py);
          }
          c.stroke();
        }
      },
    };
  })();
  P.orerock = (() => {
    const CU = [
      [70, 30, 18],
      [128, 56, 34],
      [170, 84, 52],
      [204, 112, 70],
      [236, 156, 104],
    ]; // copper boulders: two or three faceted lumps piled up
    const variants = [
      [32, 28, 3],
      [22, 17, 1],
      [36, 34, 3],
      [20, 15, 2],
    ].map(([w, h, nL], v) => {
      const S = sprite(w, h);
      const L = [...Array(nL)].map((_, i) => [
        w / 2 + (i - (nL - 1) / 2) * w * 0.28 + (hash(i, v, 981) - 0.5) * 4,
        h * (i === 1 ? 0.45 : 0.62),
        w * (i === 1 ? 0.3 : 0.32),
        h * (i === 1 ? 0.42 : 0.36),
      ]);
      for (const [cx, cy, rx, ry] of L.sort((p, q) => p[1] - q[1]))
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            const dx = (x - cx) / rx,
              dy = (y - cy) / ry,
              a = Math.atan2(dy, dx),
              r = 0.9 + Math.sin(a * 3 + cx) * 0.08;
            if (dx * dx + dy * dy > r * r) continue;
            const fa = Math.round((a + Math.PI) / (TAU / 6)) % 6,
              nx = Math.cos((fa * TAU) / 6 - Math.PI),
              ny = Math.sin((fa * TAU) / 6 - Math.PI),
              inner = dx * dx + dy * dy < 0.25;
            const li = inner ? 0.62 - dx * 0.2 - dy * 0.3 : 0.5 - nx * 0.35 - ny * 0.45;
            let c = CU[li > 0.85 ? 4 : li > 0.6 ? 3 : li > 0.35 ? 2 : 1];
            if (hash(x, y, 980 + v) < 0.03) c = [250, 200, 140];
            S.put(x, y, c);
          }
      return inked(S).done();
    });
    return { cv: variants[0], variants, fw: 20 };
  })();
  P.stone = (() => {
    const variants = [0, 1].map((v) => {
      const w = 16,
        h = 11,
        S = sprite(w, h);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const q = ((x - 8) / (7 - v)) ** 2 + ((y - 6) / 5) ** 2;
          if (q <= 1) S.put(x, y, lit(IRON, x - 8, y - 6, 6));
        }
      return inked(S).done();
    });
    return { cv: variants[0], variants, fw: 12 };
  })();
  P.greyrocks = (() => {
    const variants = [0, 1].map((v) => {
      const w = 48,
        h = 34,
        S = sprite(w, h);
      for (const [cx, cy, rx, ry] of v
        ? [
            [14, 22, 11, 10],
            [30, 18, 13, 13],
            [40, 26, 8, 7],
          ]
        : [
            [12, 20, 10, 11],
            [28, 16, 14, 14],
            [38, 26, 9, 7],
            [20, 27, 8, 6],
          ])
        for (let y = cy - ry; y <= cy + ry; y++)
          for (let x = cx - rx; x <= cx + rx; x++) {
            const q = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
            if (q > 1 || (S.has(x, y) && y < cy)) continue;
            S.put(x, y, lit(IRON, x - cx, y - cy, rx, (hash(x, y, 990) - 0.5) * 0.2));
          }
      return inked(S).done();
    });
    return { cv: variants[0], variants, fw: 40 };
  })();
  P.sparkplant = (() => {
    const variants = [0, 1, 2].map((v) => {
      const w = 44,
        h = 40,
        S = sprite(w, h),
        L =
          v === 1
            ? [
                [20, 80, 110],
                [40, 150, 200],
                [110, 214, 248],
                [230, 250, 255],
              ]
            : [
                [20, 80, 110],
                [40, 150, 200],
                [100, 210, 245],
                [255, 230, 90],
              ];
      for (let k = 0; k < 11; k++) {
        const a = Math.PI * (0.1 + (0.8 * k) / 10) + (hash(k, v, 995) - 0.5) * 0.2,
          len = 18 + hash(k, v, 996) * 16 - Math.abs(k - 5) * 1.2;
        for (let t = 0; t < len; t++) {
          const X = 22 + Math.cos(a) * t,
            Y = h - 3 - Math.sin(a) * t * (1 - (t / len) * 0.15),
            wd = Math.max(1, Math.round(3.2 * (1 - t / len)));
          for (let q = 0; q < wd; q++) S.put(X + q, Y, t > len - 4 && v !== 1 ? L[3] : q === 0 ? L[2] : L[1]);
        }
      }
      return inked(S).done();
    });
    return {
      cv: variants[0],
      variants,
      fw: 24,
      extra: (c, x, y, f) => {
        if ((f + x * 7) % 120 > 6) return;
        c.fillStyle = 'rgba(200,250,255,0.95)';
        c.fillRect(x - 6 + (x % 11), y - 22, 2, 2);
      },
    };
  })();
  P.sparknest = (() => {
    const w = 60,
      h = 40,
      S = sprite(w, h);
    for (let a = 0; a < TAU; a += 0.33) {
      const cx = 30 + Math.cos(a) * 21,
        cy = 24 + Math.sin(a) * 10,
        r = 5 + hash(Math.round(a * 10), 1, 1000) * 2;
      for (let y = -r; y <= r; y++)
        for (let x = -r - 1; x <= r + 1; x++) if ((x / (r + 1)) ** 2 + (y / r) ** 2 <= 1) S.put(cx + x, cy + y, lit(DARKCLIFF, x, y, r));
    }
    for (let y = 18; y < 32; y++)
      for (let x = 14; x < 46; x++) if (((x - 30) / 15) ** 2 + ((y - 25) / 6) ** 2 < 1 && !S.has(x, y)) S.put(x, y, [60, 44, 30]);
    for (let y = 10; y < 26; y++)
      for (let x = 22; x < 38; x++) {
        const d = Math.hypot(x - 30, y - 18);
        if (d < 8) S.put(x, y, d < 3 ? [255, 250, 200] : y < 17 ? [255, 226, 80] : [228, 186, 40]);
      }
    return {
      cv: inked(S).done(),
      fw: 50,
      extra: (c, x, y, f) => {
        const k = 0.6 + 0.4 * Math.sin(f * 0.1),
          g = c.createRadialGradient(x, y - 22, 2, x, y - 22, 24);
        g.addColorStop(0, `rgba(255,230,90,${0.4 * k})`);
        g.addColorStop(1, 'rgba(255,230,90,0)');
        c.fillStyle = g;
        c.fillRect(x - 24, y - 46, 48, 48);
        if ((f + x) % 70 < 8) {
          c.fillStyle = '#fff6b0';
          c.fillRect(x - 10, y - 32, 2, 4);
          c.fillRect(x + 9, y - 30, 2, 4);
        }
      },
    };
  })();
  P.gear = (() => {
    const variants = [18, 24].map((r2) => {
      const S = sprite(r2, r2),
        r = r2 / 2;
      for (let y = 0; y < r2; y++)
        for (let x = 0; x < r2; x++) {
          const dx = x - r + 0.5,
            dy = y - r + 0.5,
            d = Math.hypot(dx, dy),
            a = Math.atan2(dy, dx),
            tooth = Math.cos(a * 8) > 0.2;
          if (d > r - 0.5 || (d > r - 3 && !tooth) || d < r * 0.32) continue;
          S.put(x, y, d > r * 0.7 ? (dy < 0 ? RUST[3] : RUST[2]) : RUST[1]);
        }
      return inked(S).done();
    });
    return { cv: variants[0], variants, fw: 2, flat: true };
  })();
  P.waterwheel = (() => {
    const S = sprite(4, 4);
    return {
      cv: S.done(),
      fw: 30,
      extra: (c, x, y, f) => {
        const cx = x,
          cy = y - 18,
          R = 19,
          k = 0.45,
          a0 = f * 0.025; // a wheel on the bank, seen at an angle, turning in the current
        c.fillStyle = rgb(WOOD[0]);
        c.fillRect(cx + 4, cy - 3, 18, 5);
        c.fillStyle = rgb(IRON[2]);
        c.fillRect(cx + 16, cy - 7, 9, 12);
        c.fillStyle = rgb(IRON[4]);
        c.fillRect(cx + 16, cy - 7, 9, 2);
        const P = [...Array(12)].map((_, i) => {
          const a = a0 + (i * TAU) / 12;
          return [cx + Math.cos(a) * R * k, cy + Math.sin(a) * R, Math.cos(a)];
        });
        for (const back of [true, false]) {
          c.strokeStyle = rgb(back ? WOOD[0] : WOOD[1]);
          c.lineWidth = back ? 3 : 4;
          c.beginPath();
          c.ellipse(cx + (back ? -4 : 0), cy, R * k, R, 0, 0, TAU);
          c.stroke();
          for (const [px, py, z] of P) {
            if (z < 0 !== back) continue;
            c.fillStyle = rgb(C.ink);
            c.fillRect(px - 6 + (back ? -4 : 0), py - 2, 10, 5);
            c.fillStyle = rgb(back ? WOOD[1] : WOOD[3]);
            c.fillRect(px - 5 + (back ? -4 : 0), py - 1, 8, 3);
          }
          if (back) {
            c.strokeStyle = rgb(WOOD[0]);
            c.lineWidth = 2;
            for (let i = 0; i < 6; i++) {
              const a = a0 + (i * TAU) / 6;
              c.beginPath();
              c.moveTo(cx - 2, cy);
              c.lineTo(cx - 2 + Math.cos(a) * R * k, cy + Math.sin(a) * (R - 2));
              c.stroke();
            }
          }
        }
        c.strokeStyle = rgb(WOOD[3]);
        c.lineWidth = 1;
        c.beginPath();
        c.ellipse(cx, cy, R * k - 1, R - 1, 0, Math.PI * 0.6, Math.PI * 1.4);
        c.stroke();
        c.fillStyle = rgb(RUST[1]);
        c.fillRect(cx - 3, cy - 3, 6, 6);
        for (let i = 0; i < 10; i++) {
          const t = ((f * 1.5 + i * 11) % 30) / 30,
            fx = cx - 14 + i * 3 + Math.sin(i * 2.1) * 2,
            fy = cy + R - 3 + t * 5;
          c.fillStyle = `rgba(240,250,255,${0.9 * (1 - t)})`;
          c.fillRect(Math.round(fx), Math.round(fy), 2 + (i % 2), 1);
        }
      },
    };
  })(); // (white water churned at its foot)
  P.generator = (() => {
    const w = 56,
      h = 118,
      S = sprite(w, h);
    for (const [px, top] of [
      [14, 0],
      [24, 12],
      [34, 4],
    ])
      for (let y = top; y < h - 40; y++) {
        S.put(px, y, RUST[3]);
        S.put(px + 1, y, RUST[2]);
        S.put(px + 2, y, RUST[1]);
        if (y % 26 === 0) S.rect(px - 1, y, 5, 2, RUST[0]);
      }
    S.rect(8, 2, 32, 4, RUST[2]);
    for (let y = h - 44; y < h - 4; y++)
      for (let x = 4; x < w - 6; x++) {
        let c = x < 12 ? RUST[3] : x < w - 16 ? RUST[2] : RUST[1];
        if (y < h - 40) c = RUST[4];
        if (hash(x >> 1, y >> 1, 1010) < 0.08) c = RUST[0];
        S.put(x, y, c);
      }
    S.rect(12, h - 34, 12, 8, IRON[0]);
    S.rect(13, h - 33, 3, 2, [120, 230, 140]);
    S.rect(18, h - 33, 3, 2, [250, 90, 60]);
    S.rect(28, h - 32, 14, 18, IRON[1]);
    for (let y = h - 30; y < h - 15; y += 3) S.rect(29, y, 12, 1, IRON[3]);
    for (let y = h - 30; y < h - 6; y++) {
      S.put(w - 5, y, RUST[2]);
      S.put(w - 4, y, RUST[1]);
    }
    S.rect(w - 8, h - 30, 6, 3, RUST[3]);
    return {
      cv: inked(S).done(),
      fw: 44,
      extra: (c, x, y, f) => {
        if ((f + x) % 90 < 10) {
          c.fillStyle = 'rgba(150,230,255,0.9)';
          c.fillRect(x + 22, y - 8 - ((f >> 1) % 6), 2, 2);
        }
      },
    };
  })();
  P.tank = (() => {
    const w = 46,
      h = 56,
      S = sprite(w, h);
    for (let y = 6; y < h - 2; y++)
      for (let x = 2; x < w - 2; x++) {
        let c = x < 10 ? IRON[3] : x < 30 ? IRON[2] : IRON[1];
        if (hash(x >> 2, y >> 2, 1020) < 0.25) c = mix(c, RUST[2], 0.7);
        if (y < 10) c = IRON[4];
        S.put(x, y, c);
      }
    S.rect(8, 18, 14, 12, mix(RUST[3], [220, 220, 220], 0.3));
    S.rect(10, 20, 10, 8, RUST[2]);
    for (let x = 2; x < w - 2; x += 11) S.rect(x, 6, 2, h - 8, IRON[0]);
    return { cv: inked(S).done(), fw: 40 };
  })();
  P.sparkfire = (() => {
    const w = 20,
      h = 16,
      S = sprite(w, h);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      S.rect(10 + Math.cos(a) * 7 - 2, 11 + Math.sin(a) * 3 - 1, 4, 3, STONE[(i % 2) + 1]);
    }
    S.rect(7, 5, 6, 6, [255, 230, 90]);
    S.rect(9, 2, 2, 5, [255, 250, 210]);
    return {
      cv: inked(S).done(),
      fw: 16,
      extra: (c, x, y, f) => {
        const k = 0.6 + 0.4 * Math.sin(f * 0.25),
          g = c.createRadialGradient(x, y - 8, 1, x, y - 8, 20);
        g.addColorStop(0, `rgba(255,220,80,${0.5 * k})`);
        g.addColorStop(1, 'rgba(255,220,80,0)');
        c.fillStyle = g;
        c.fillRect(x - 20, y - 28, 40, 40);
        c.fillStyle = '#fff3a0';
        for (let i = 0; i < 3; i++) {
          const t = ((f + i * 20) % 60) / 60;
          c.fillRect(x - 3 + i * 3 + Math.sin(f * 0.2 + i) * 2, y - 10 - t * 16, 1, 2);
        }
      },
    };
  })();
  // ---- Duskhollow (Gemini's blind Dark design, 2026-11-28): giant gnarled trees, a crescent-moon shrine, double lamps, stone
  // lanterns, glowing mushrooms, the old cave mouth; fireflies are drawn in sky()
  const BARK = [
      [8, 10, 22],
      [26, 34, 62],
      [46, 58, 96],
      [72, 90, 134],
      [108, 130, 176],
    ],
    DLEAF = [
      [8, 20, 30],
      [16, 36, 50],
      [26, 54, 70],
      [40, 76, 92],
    ];
  const gnarlTree = (w, h, trunkR, len0, depth, seed, leaves, BK = BARK, LF = DLEAF, post = null) => {
    const S = sprite(w, h); // (BK, LF, post: Sourmire's mossy swamp trees)
    const disc = (cx, cy, r, ax) => {
      for (let y = Math.floor(cy - r); y <= cy + r; y++)
        for (let x = Math.floor(cx - r); x <= cx + r; x++) {
          const dx = x + 0.5 - cx,
            dy = y + 0.5 - cy;
          if (dx * dx + dy * dy > r * r) continue;
          const side = (dx * Math.cos(ax) + dy * Math.sin(ax)) / Math.max(1, r),
            n = (hash(x, y >> 1, seed) - 0.5) * 0.35 + (Math.sin(y * 0.9 + x * 0.2) > 0.85 ? -0.3 : 0);
          S.put(x, y, BK[Math.max(1, Math.min(4, Math.round(2.4 - side * 1.6 + n)))]);
        }
    };
    const tips = [];
    const limb = (x, y, ang, len, r, d, k) => {
      const bend = (hash(k, d, seed + 1) - 0.5) * 0.9,
        n = Math.max(4, Math.ceil(len / 1.5));
      let px = x,
        py = y,
        a = ang;
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        a = ang + bend * Math.sin(t * Math.PI);
        px += (Math.cos(a) * len) / n;
        py -= (Math.sin(a) * len) / n;
        disc(px, py, Math.max(0.8, r * (1 - t * 0.35)), a + Math.PI / 2);
      }
      if (d <= 0 || r < 1.2) {
        tips.push([px, py]);
        return;
      }
      const nb = d >= depth - 1 ? 3 : 2;
      for (let b = 0; b < nb; b++) {
        const spread = 0.5 + hash(k, b, seed + 2) * 0.5,
          na = a + (nb === 3 ? (b - 1) * spread : (b ? 1 : -1) * spread * 0.9);
        limb(px, py, na, len * (0.62 + hash(k, b, seed + 3) * 0.2), r * 0.64, d - 1, k * 3 + b + 1);
      }
    };
    const bx = w / 2,
      by = h - 3;
    for (const [ra, rl] of [
      [Math.PI + 0.25, trunkR * 1.6],
      [-0.25, trunkR * 1.7],
      [Math.PI + 0.7, trunkR],
      [-0.75, trunkR * 1.1],
    ])
      limb(bx, by - 2, ra, rl, trunkR * 0.45, 0, 99); // roots
    limb(bx, by, Math.PI / 2 + (hash(seed, 1, 7) - 0.5) * 0.3, len0, trunkR, depth, 1);
    if (leaves)
      for (const [tx, ty] of tips)
        if (hash(Math.round(tx), Math.round(ty), seed + 4) < leaves) {
          const r = 5 + hash(Math.round(tx), 3, seed) * 6;
          for (let y = -r; y <= r; y++)
            for (let x = -r * 1.3; x <= r * 1.3; x++) {
              const q =
                (x / (r * 1.3)) ** 2 + (y / r) ** 2 + (hash(Math.round(tx + x) >> 1, Math.round(ty + y) >> 1, seed + 5) - 0.5) * 0.5;
              if (q > 1) continue;
              S.put(tx + x, ty + y, LF[q < 0.3 && y < 0 ? 3 : y < 0 ? 2 : q > 0.75 ? 0 : 1]);
            }
        }
    post?.(S, tips);
    return inked(S).done();
  };
  const giant = (lean, seed) => {
    const w = 130,
      h = 180,
      S = sprite(w, h),
      bx = w / 2,
      by = h - 3; // (blind round 2: a massive trunk leaning out from the gap, thick limbs, a dark canopy over the top)
    const disc = (cx, cy, r) => {
      for (let y = Math.floor(cy - r); y <= cy + r; y++)
        for (let x = Math.floor(cx - r); x <= cx + r; x++) {
          const dx = x + 0.5 - cx,
            dy = y + 0.5 - cy;
          if (dx * dx + dy * dy > r * r) continue;
          const side = (dx / Math.max(1, r)) * -lean,
            n = (hash(x >> 1, y >> 2, seed) - 0.5) * 0.5 + (Math.sin(y * 0.45 + x * 0.15 + seed) > 0.8 ? -0.5 : 0);
          S.put(x, y, BARK[Math.max(1, Math.min(4, Math.round(2.3 + side * 1.4 + n)))]);
        }
    };
    const path = (x0, y0, a0, len, r0, r1, curl) => {
      let x = x0,
        y = y0,
        a = a0;
      const n = Math.ceil(len);
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        a += curl / n;
        x += Math.cos(a);
        y -= Math.sin(a);
        disc(x, y, r0 + (r1 - r0) * t);
      }
      return [x, y, a];
    };
    const L = [];
    for (const [ra, rl, rr] of [
      [Math.PI + 0.15, 30, 7],
      [-0.15, 32, 7],
      [Math.PI + 0.6, 18, 5],
      [-0.55, 20, 5],
    ])
      path(bx, by - 4, ra, rl, rr, 2, 0); // roots
    const [tx, ty, ta] = path(bx, by, Math.PI / 2 + lean * 0.25, 70, 17, 12, lean * 0.35);
    for (const [da, ln, r0, cu] of [
      [0.55, 60, 10, 0.6],
      [-0.15, 70, 9, -0.3],
      [-0.75, 52, 7, -0.7],
    ]) {
      const [ex, ey, ea] = path(tx, ty, ta + da * (lean < 0 ? -1 : 1) + lean * 0.3, ln, r0, 3, cu * (lean < 0 ? -1 : 1));
      L.push([ex, ey]);
      for (const db of [-0.6, 0.5]) {
        const [fx, fy] = path(ex, ey, ea + db, 26, 3, 1, 0.3);
        L.push([fx, fy]);
      }
    }
    for (const [lx, ly] of L)
      for (let k = 0; k < 3; k++) {
        const cx = lx + (hash(k, Math.round(lx), seed + 1) - 0.5) * 30,
          cy = ly + (hash(k, Math.round(ly), seed + 2) - 0.5) * 16,
          r = 10 + hash(k, Math.round(lx + ly), seed + 3) * 8;
        for (let y = -r; y <= r; y++)
          for (let x = -r * 1.4; x <= r * 1.4; x++) {
            const q = (x / (r * 1.4)) ** 2 + (y / r) ** 2 + (hash(Math.round(cx + x) >> 1, Math.round(cy + y) >> 1, seed + 5) - 0.5) * 0.45;
            if (q > 1) continue;
            S.put(cx + x, cy + y, DLEAF[q < 0.3 && y < 0 ? 3 : y < -r * 0.2 ? 2 : q > 0.8 ? 0 : 1]);
          }
      }
    return inked(S).done();
  };
  P.gnarlbigl = { cv: giant(1, 1330), fw: 40 };
  P.gnarlbigr = { cv: giant(-1, 1341), fw: 40 }; // (giant(1) leans left)
  P.gnarl = (() => {
    const variants = [0, 1, 2].map((v) => gnarlTree(80, 90, 5 + v, 30 + v * 4, 3, 1360 + v * 7, 0));
    return { cv: variants[0], variants, fw: 12 };
  })();
  // the moon shrine: a crescent moon of old stone, moss on it, on a stepped pedestal
  P.moonstatue = (() => {
    const w = 48,
      h = 76,
      S = sprite(w, h),
      MS = [
        [30, 36, 52],
        [78, 86, 104],
        [110, 118, 134],
        [146, 154, 166],
        [190, 198, 206],
      ],
      cx = w / 2;
    for (let y = h - 9; y < h; y++)
      for (let x = 3; x < w - 3; x++) S.put(x, y, y === h - 9 ? MS[4] : x < 8 ? MS[3] : x > w - 9 ? MS[1] : MS[2]);
    for (let y = h - 30; y < h - 9; y++)
      for (let x = 9; x < w - 9; x++)
        S.put(x, y, y < h - 28 ? MS[4] : x < 13 ? MS[3] : x > w - 14 ? MS[1] : (y + x) % 9 === 0 ? MS[1] : MS[2]);
    S.rect(12, h - 22, w - 24, 6, MS[1]);
    S.rect(13, h - 21, w - 26, 4, MS[2]); // (a carved panel)
    const ox = cx,
      oy = 25,
      R = 21;
    for (let y = 2; y < h - 30; y++)
      for (let x = 0; x < w; x++) {
        const d1 = Math.hypot(x - ox, (y - oy) * 0.95),
          d2 = Math.hypot(x - ox - 9, (y - oy + 7) * 0.95);
        if (d1 > R || d2 < R - 3) continue;
        const s0 = 0.6 - ((x - ox) * 0.5 + (y - oy) * 0.6) / R + (hash(x >> 1, y >> 1, 1380) - 0.5) * 0.3;
        let c = MS[s0 > 0.95 ? 4 : s0 > 0.6 ? 3 : s0 > 0.25 ? 2 : 1];
        if (d2 < R - 1.5) c = MS[1];
        if (smooth(x, y, 4, 1381) > 0.66) c = mix(c, [70, 120, 90], 0.55);
        S.put(x, y, c);
      }
    for (let y = h - 34; y < h - 30; y++) for (let x = 15; x < w - 15; x++) S.put(x, y, MS[2]);
    return {
      cv: inked(S).done(),
      fw: 30,
      extra: (c, x, y, f) => {
        const k = 0.7 + 0.3 * Math.sin(f * 0.03),
          g = c.createRadialGradient(x, y - 50, 2, x, y - 50, 30);
        g.addColorStop(0, `rgba(200,230,255,${0.16 * k})`);
        g.addColorStop(1, 'rgba(200,230,255,0)');
        c.fillStyle = g;
        c.fillRect(x - 30, y - 80, 60, 60);
      },
    };
  })();
  // an ornate double lamp post: a fluted iron pole, scrolled arms, two lanterns hanging
  P.twinlamp = (() => {
    const w = 44,
      h = 66,
      S = sprite(w, h),
      I = [
        [16, 16, 22],
        [40, 40, 50],
        [66, 66, 80],
        [100, 100, 116],
      ],
      cx = 22;
    S.rect(cx - 6, h - 5, 12, 5, I[1]);
    S.rect(cx - 6, h - 5, 12, 1, I[3]);
    S.rect(cx - 4, h - 8, 8, 3, I[2]);
    for (let y = 14; y < h - 8; y++) {
      S.put(cx - 1, y, I[3]);
      S.put(cx, y, I[2]);
      S.put(cx + 1, y, I[1]);
    }
    S.rect(cx - 3, 30, 6, 2, I[2]);
    S.rect(cx - 2, 8, 4, 8, I[2]);
    S.rect(cx - 1, 3, 2, 5, I[3]);
    for (const sgn of [-1, 1]) {
      for (let t = 0; t <= 16; t++) {
        const x = cx + sgn * t,
          y = 14 - Math.round(Math.sin((t / 16) * Math.PI) * 3);
        S.put(x, y, I[2]);
        S.put(x, y + 1, I[1]);
      }
      for (let a = 0; a < TAU; a += 0.3) S.put(cx + sgn * 8 + Math.cos(a) * 2.5, 19 + Math.sin(a) * 2.5, I[2]); // (a scroll under each arm)
      const lx = cx + sgn * 16;
      S.put(lx, 15, I[2]);
      for (let k = 0; k < 4; k++) S.rect(lx - 1 - k, 16 + k, 3 + k * 2, 1, k === 3 ? I[3] : I[1]);
      S.rect(lx - 4, 20, 9, 9, I[0]);
      S.rect(lx - 3, 20, 7, 8, [255, 206, 104]);
      S.rect(lx - 3, 20, 3, 3, [255, 244, 200]);
      S.rect(lx, 20, 1, 8, I[1]);
      for (let k = 0; k < 3; k++) S.rect(lx - 3 + k, 29 + k, 7 - k * 2, 1, I[1]);
    }
    return {
      cv: inked(S).done(),
      fw: 8,
      extra: (c, x, y, f) => {
        for (const sgn of [-1, 1]) {
          const k = 0.85 + 0.15 * Math.sin(f * 0.08 + x + sgn),
            gx = x + sgn * 16,
            gy = y - 42,
            g = c.createRadialGradient(gx, gy, 2, gx, gy, 22);
          g.addColorStop(0, `rgba(255,214,120,${0.3 * k})`);
          g.addColorStop(1, 'rgba(255,214,120,0)');
          c.fillStyle = g;
          c.fillRect(gx - 22, gy - 22, 44, 44);
        }
      },
    };
  })();
  // a stone lantern (a tōrō): a footing, a post, the light box with a lit window, a wide upturned roof, a knob
  P.stonelantern = (() => {
    const w = 22,
      h = 38,
      S = sprite(w, h),
      G = [
        [34, 38, 54],
        [70, 76, 96],
        [98, 104, 122],
        [130, 136, 150],
      ];
    S.rect(3, h - 5, 16, 5, G[2]);
    S.rect(3, h - 5, 16, 1, G[3]);
    S.rect(8, h - 14, 6, 9, G[2]);
    S.rect(8, h - 14, 2, 9, G[3]);
    S.rect(5, h - 16, 12, 2, G[2]);
    S.rect(5, h - 26, 12, 10, G[1]);
    S.rect(8, h - 24, 6, 6, [255, 190, 90]);
    S.rect(8, h - 24, 3, 2, [255, 236, 170]);
    for (let y = 0; y < 5; y++) {
      const half = 6 + y * 1.2;
      for (let x = Math.round(11 - half); x <= Math.round(11 + half); x++) S.put(x, h - 31 + y, y === 0 ? G[3] : y === 4 ? G[0] : G[2]);
    }
    S.put(1, h - 28, G[2]);
    S.put(20, h - 28, G[2]);
    S.rect(9, h - 35, 4, 4, G[2]);
    S.rect(10, h - 37, 2, 2, G[3]);
    return {
      cv: inked(S).done(),
      fw: 12,
      extra: (c, x, y, f) => {
        const k = 0.8 + 0.2 * Math.sin(f * 0.07 + x),
          g = c.createRadialGradient(x, y - 18, 1, x, y - 18, 18);
        g.addColorStop(0, `rgba(255,190,90,${0.32 * k})`);
        g.addColorStop(1, 'rgba(255,190,90,0)');
        c.fillStyle = g;
        c.fillRect(x - 18, y - 36, 36, 36);
      },
    };
  })();
  // mushrooms by the shrine: glowing blue caps, tan, violet-pink
  const shroom = (CAP, glow) => {
    const S = sprite(22, 20);
    for (const [cx, cy, r] of [
      [7, 12, 4],
      [14, 10, 5],
      [18, 15, 3],
    ]) {
      S.rect(cx - 1, cy, 2, 19 - cy, [220, 214, 200]);
      S.rect(cx - 1, cy, 1, 19 - cy, [250, 246, 236]);
      for (let y = -r; y <= 1; y++)
        for (let x = -r - 1; x <= r + 1; x++) {
          if ((x / (r + 1)) ** 2 + (y / r) ** 2 > 1) continue;
          S.put(cx + x, cy + y, y === 1 ? CAP[0] : y < -r * 0.45 && x < 1 ? CAP[3] : x > r * 0.4 ? CAP[1] : CAP[2]);
        }
      S.put(cx - 2, cy - r + 2, [255, 255, 255]);
      S.put(cx + 1, cy - 2, [255, 255, 255]);
    }
    return {
      cv: inked(S).done(),
      fw: 2,
      extra: glow
        ? (c, x, y, f) => {
            const k = 0.7 + 0.3 * Math.sin(f * 0.05 + x),
              g = c.createRadialGradient(x, y - 8, 1, x, y - 8, 16);
            g.addColorStop(0, `rgba(${glow},${0.3 * k})`);
            g.addColorStop(1, `rgba(${glow},0)`);
            c.fillStyle = g;
            c.fillRect(x - 16, y - 24, 32, 32);
          }
        : null,
    };
  };
  P.shroomb = shroom(
    [
      [30, 70, 130],
      [70, 140, 210],
      [120, 190, 240],
      [200, 240, 255],
    ],
    '120,200,255',
  );
  P.shroomt = shroom(
    [
      [90, 54, 40],
      [150, 100, 76],
      [190, 140, 108],
      [226, 190, 160],
    ],
    null,
  );
  P.shroomp = shroom(
    [
      [90, 36, 90],
      [170, 80, 160],
      [210, 120, 196],
      [240, 186, 230],
    ],
    '230,140,230',
  );
  // the old cave mouth in the shelf's back wall: an arch of fitted stones round the dark
  P.duskcave = (() => {
    const w = 50,
      h = 50,
      S = sprite(w, h),
      G = [
        [24, 28, 44],
        [56, 62, 82],
        [80, 86, 106],
        [108, 114, 132],
        [140, 146, 160],
      ],
      cx = w / 2;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const dx = (x + 0.5 - cx) / 24,
          dy = (y + 0.5 - h) / 46,
          q = dx * dx + dy * dy;
        if (q > 1) continue;
        const qi = ((x + 0.5 - cx) / 15) ** 2 + ((y + 0.5 - h) / 36) ** 2;
        if (qi < 1) {
          S.put(x, y, qi < 0.7 ? [4, 4, 10] : mix([4, 4, 10], [26, 26, 40], (qi - 0.7) / 0.3));
          continue;
        }
        const a = Math.atan2(y + 0.5 - h, x + 0.5 - cx),
          seg = Math.floor((a + Math.PI) / (Math.PI / 9)),
          ring = q > 0.62 ? 1 : 0,
          seam = Math.abs(((a + Math.PI) / (Math.PI / 9)) % 1) < 0.12 || Math.abs(q - 0.62) < 0.04;
        S.put(x, y, seam ? G[0] : lit(G, x - cx, y - h * 0.5, 24, (hash(seg, ring, 1390) - 0.5) * 0.5));
      }
    return { cv: inked(S).done(), fw: 0 };
  })();
  P.duskrocks = (() => {
    const G = [
        [20, 22, 34],
        [70, 76, 96],
        [100, 106, 126],
        [132, 138, 156],
        [170, 176, 190],
      ],
      variants = [0, 1].map((v) => {
        const w = 48,
          h = 40,
          S = sprite(w, h); // (big night-grey boulders round the cottage)
        for (const [cx, cy, rx, ry] of v
          ? [
              [14, 26, 11, 12],
              [30, 20, 14, 16],
              [40, 30, 8, 8],
            ]
          : [
              [12, 24, 10, 13],
              [28, 18, 15, 16],
              [38, 30, 9, 8],
            ])
          for (let y = cy - ry; y <= cy + ry; y++)
            for (let x = cx - rx; x <= cx + rx; x++) {
              const q = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
              if (q > 1 || (S.has(x, y) && y < cy)) continue;
              S.put(x, y, lit(G, x - cx, y - cy, rx, (hash(x >> 1, y >> 1, 991) - 0.5) * 0.3));
            }
        return inked(S).done();
      });
    return { cv: variants[0], variants, fw: 40 };
  })();
  // the cottage on the north-east shelf: a narrow A-frame of dark boards under a steep slate roof, a chimney, lit windows and attic window
  P.duskcottage = (() => {
    const w = 84,
      h = 108,
      S = sprite(w, h),
      cx = w / 2,
      SL = [
        [14, 16, 28],
        [30, 34, 52],
        [44, 50, 72],
        [62, 70, 96],
      ],
      BD = [
        [30, 20, 18],
        [54, 38, 32],
        [72, 52, 42],
        [92, 68, 54],
      ];
    const wallTop = h - 40,
      apex = 6;
    for (let y = h - 5; y < h; y++)
      for (let x = 8; x < w - 8; x++) S.put(x, y, y === h - 5 ? STONE[2] : (x + (y & 1) * 3) % 6 === 0 ? STONE[0] : STONE[1]);
    for (let y = apex + 14; y < h - 5; y++) {
      const half = y < wallTop ? (y - apex - 8) * 0.62 : 32;
      for (let x = Math.round(cx - half); x < cx + half; x++) {
        const lx = x - Math.round(cx - half);
        S.put(x, y, lx % 6 === 0 ? BD[0] : (y + lx) % 13 === 0 ? BD[1] : x < cx - 20 ? BD[3] : BD[2]);
      }
    }
    for (let j = 0; j < 9; j++)
      for (const sgn of [-1, 1])
        for (let t = 0; t <= 44; t++) {
          const x = cx + sgn * (t * 0.86 + 1),
            y = apex + t * 1.28 + j;
          if (y > wallTop + 6) continue;
          S.put(x, y, j === 0 ? SL[3] : j === 8 ? SL[0] : (Math.floor(t / 3) + j) % 4 === 0 ? SL[1] : sgn < 0 ? SL[2] : SL[1]);
        } // (the two slopes of the roof, thick slate eaves)
    for (let y = wallTop + 4; y < wallTop + 8; y++) for (let x = 6; x < w - 6; x++) S.put(x, y, y === wallTop + 7 ? SL[0] : SL[2]);
    S.rect(58, 2, 9, 22, STONE[0]);
    S.rect(59, 3, 7, 20, STONE[1]);
    S.rect(59, 3, 2, 20, STONE[2]);
    S.rect(57, 0, 11, 3, STONE[0]); // the chimney
    const win = (x0, y0, ww, hh) => {
      S.rect(x0 - 2, y0 - 2, ww + 4, hh + 4, BD[0]);
      S.rect(x0, y0, ww, hh, [250, 190, 92]);
      S.rect(x0 + 1, y0 + 1, (ww >> 1) - 1, (hh >> 1) - 1, [255, 232, 160]);
      S.rect(x0 + (ww >> 1), y0, 1, hh, BD[0]);
      S.rect(x0, y0 + (hh >> 1), ww, 1, BD[0]);
      S.rect(x0 - 3, y0 + hh + 2, ww + 6, 2, BD[3]);
    };
    win(10, h - 32, 12, 12);
    win(w - 22, h - 32, 12, 12);
    win(cx - 5, wallTop - 22, 10, 10);
    S.rect(cx - 8, h - 30, 16, 25, C.ink);
    S.rect(cx - 7, h - 29, 14, 24, [36, 52, 44]);
    S.rect(cx - 6, h - 28, 1, 22, [56, 76, 64]);
    S.rect(cx - 1, h - 29, 1, 24, [24, 34, 30]);
    S.put(cx + 4, h - 17, [240, 208, 96]);
    return { cv: inked(S).done(), fw: 64 };
  })();
  P.fireflies = (() => {
    const S = sprite(2, 2);
    return { cv: S.done(), fw: 2, flat: true };
  })(); // (drawn over the night in sky(): Duskhollow)
  // ---- Sourmire Bog (Gemini's blind Poison design, 2026-11-28): the witch's moss-roofed cottage, a bubbling cauldron, a potion stump,
  // crates, a drying rack, giant glowing mushrooms, pitcher plants, crooked lantern posts, berry bushes, frogs, sludge blobs, mossy
  // swamp trees (the gnarled trees of Duskhollow in moss and bog green, with hanging moss)
  const glowFx =
    (dy, r, col, a, sp = 0.05) =>
    (c, x, y, f) => {
      const k = 0.8 + 0.2 * Math.sin(f * sp + x * 0.3),
        g = c.createRadialGradient(x, y + dy, 1, x, y + dy, r);
      g.addColorStop(0, `rgba(${col},${a * k})`);
      g.addColorStop(1, `rgba(${col},0)`);
      c.fillStyle = g;
      c.fillRect(x - r, y + dy - r, r * 2, r * 2);
    };
  P.boglily = (() => {
    const variants = [0, 1].map((v) => {
      const S = sprite(36, 20),
        G = [
          [24, 76, 44],
          [50, 120, 60],
          [84, 160, 74],
          [130, 196, 96],
        ];
      for (const [cx, cy, r] of v
        ? [
            [9, 9, 7],
            [26, 12, 6],
          ]
        : [
            [11, 11, 8],
            [27, 6, 5],
          ]) {
        const nA = hash(cx, cy, 1590) * TAU;
        for (let y = -r; y <= r; y++)
          for (let x = -r - 2; x <= r + 2; x++) {
            const q = Math.hypot((x / (r + 2)) * r, y),
              a = Math.atan2(y, x);
            if (q > r) continue;
            const da = Math.abs(((a - nA + Math.PI * 3) % TAU) - Math.PI);
            if (da < 0.35 && q > 1) continue;
            S.put(cx + x, cy + y, q > r - 1 ? G[0] : Math.round(a * 3) % 2 === 0 && q > 2 ? G[1] : x + y < 0 ? G[3] : G[2]);
          }
      }
      if (!v) {
        S.rect(25, 4, 3, 3, [248, 168, 220]);
        S.put(26, 4, [255, 230, 246]);
      }
      return S.done();
    });
    return { cv: variants[0], variants, fw: 0, flat: true };
  })();
  P.bogdome = (() => {
    const S = sprite(2, 2);
    return {
      cv: S.done(),
      fw: 2,
      flat: true,
      extra: (c, x, y, f) => {
        const gk = bogGreen(x, y - 8) > 0.5,
          P0 = gk
            ? [
                [40, 160, 80],
                [90, 220, 110],
                [170, 255, 160],
                [240, 255, 230],
              ]
            : [
                [110, 50, 170],
                [160, 90, 220],
                [210, 150, 250],
                [250, 230, 255],
              ],
          s = 1 + Math.round(Math.sin(f * 0.06 + x) * 0.6),
          cy = y - 8; // (a big toxic bubble dome swelling on the water)
        c.fillStyle = gk ? 'rgba(120,255,140,0.25)' : 'rgba(200,120,255,0.25)';
        c.beginPath();
        c.ellipse(x, cy + 2, 10, 4, 0, 0, TAU);
        c.fill();
        for (let yy = -5 - s; yy <= 1; yy++) {
          const half = Math.round(Math.sqrt(Math.max(0, 1 - (yy / (5 + s)) ** 2)) * (6 + s));
          for (let xx = -half; xx <= half; xx++) {
            c.fillStyle = rgb(yy === 1 || Math.abs(xx) === half ? P0[0] : yy < -2 && xx < 0 ? P0[2] : P0[1]);
            c.fillRect(x + xx, cy + yy, 1, 1);
          }
        }
        c.fillStyle = rgb(P0[3]);
        c.fillRect(x - 3, cy - 3 - s, 2, 1);
        c.fillRect(x - 4, cy - 2 - s, 1, 1);
      },
    };
  })();
  P.witchcottage = (() => {
    const w = 124,
      h = 132,
      S = sprite(w, h),
      cx = 62,
      RF = [
        [44, 20, 50],
        [78, 40, 84],
        [108, 60, 112],
        [138, 86, 138],
        [170, 120, 166],
      ],
      MS = [
        [36, 62, 28],
        [70, 104, 38],
        [108, 142, 52],
      ],
      PL = [
        [150, 132, 104],
        [206, 190, 156],
        [226, 212, 180],
        [240, 230, 204],
      ];
    const base = h - 1,
      wallTop = h - 58,
      ridge = 14;
    for (let y = base - 9; y < base; y++)
      for (let x = 9; x < w - 9; x++) {
        const ry = y - base + 9,
          row = Math.floor(ry / 4),
          sx = x + (row & 1) * 5;
        S.put(
          x,
          y,
          ry === 0
            ? STONE[2]
            : ry % 4 === 3 || sx % 10 === 0
              ? STONE[0]
              : hash(Math.floor(sx / 10), row, 1510) < 0.4
                ? STONE[1]
                : mix(STONE[1], STONE[2], 0.5),
        );
      } // the stone footing
    for (let y = wallTop; y < base - 9; y++)
      for (let x = 11; x < w - 11; x++) {
        const lx = x - 11,
          ly = y - wallTop,
          tv = lx % 25 < 3,
          th = ly < 3 || (ly >= 24 && ly < 27); // plaster between dark timbers
        S.put(x, y, tv || th ? (tv && lx % 25 === 0 ? BW[0] : BW[1]) : PL[hash(x >> 2, y >> 2, 1511) < 0.25 ? 1 : ly < 8 ? 1 : 2]);
      }
    // the potion shelves on the left, the door, dried herbs on the right
    S.rect(15, wallTop + 6, 30, 38, BW[0]);
    S.rect(17, wallTop + 8, 26, 34, [40, 28, 30]);
    for (const sy of [wallTop + 18, wallTop + 30, wallTop + 42]) {
      S.rect(16, sy, 28, 2, BW[3]);
      for (let k = 0; k < 4; k++) {
        const bx = 19 + k * 6 + (sy & 1),
          col = [
            [220, 60, 60],
            [80, 220, 100],
            [150, 90, 230],
            [90, 200, 220],
          ][(k + sy) % 4];
        S.rect(bx, sy - 7, 4, 7, col);
        S.rect(bx + 1, sy - 9, 2, 2, [190, 170, 140]);
        S.put(bx, sy - 6, [255, 255, 255]);
        S.put(bx + 3, sy - 2, mix(col, [0, 0, 0], 0.4));
      }
    }
    S.rect(cx - 11, base - 45, 22, 36, BW[0]);
    S.rect(cx - 9, base - 43, 18, 34, [96, 44, 110]);
    for (let x = cx - 9; x < cx + 9; x += 4) S.rect(x, base - 43, 1, 34, [66, 28, 80]);
    S.rect(cx - 9, base - 43, 18, 2, [130, 70, 146]);
    S.rect(cx - 6, base - 38, 12, 5, [56, 52, 70]);
    S.rect(cx + 4, base - 26, 2, 3, [236, 200, 90]);
    S.rect(cx - 13, base - 47, 26, 3, BW[1]);
    for (let k = 0; k < 4; k++) {
      const hx = 82 + k * 8,
        col = k % 2 ? [190, 160, 60] : [70, 130, 50];
      S.rect(hx, wallTop + 8, 1, 4, BW[0]);
      for (let j = 0; j < 12; j++)
        S.rect(
          hx - 2 + Math.round(Math.abs(j - 5) * 0.2),
          wallTop + 12 + j,
          5 - Math.round(Math.abs(j - 5) * 0.4),
          1,
          j < 2 ? BW[1] : mix(col, [0, 0, 0], (j % 3) * 0.15),
        );
    }
    S.rect(98, wallTop + 30, 8, 10, [70, 200, 110]);
    S.rect(100, wallTop + 26, 4, 4, [190, 170, 140]);
    S.put(99, wallTop + 31, [220, 255, 220]); // a green flask on the sill
    // the roof: a wide hipped roof of purple shingles, moss over it, a front gable over the door with a round window
    for (let y = ridge; y < wallTop + 6; y++) {
      const t = (y - ridge) / (wallTop + 6 - ridge),
        x0 = Math.round(22 - t * 22),
        x1 = Math.round(w - 22 + t * 22);
      for (let x = x0; x < x1; x++) {
        const row = Math.floor((y - ridge) / 5),
          sx = x + (row & 1) * 4,
          edge = (y - ridge) % 5 === 4 || (sx % 8 === 0 && (y - ridge) % 5 > 1);
        let c = edge ? RF[0] : hash(sx >> 3, row, 1512) < 0.3 ? RF[2] : RF[1];
        if ((y - ridge) % 5 === 0 && !edge) c = RF[3];
        if (x - x0 < 3) c = RF[3];
        if (x1 - x < 3) c = RF[0];
        const m = smooth(x, y, 9, 1513) + (hash(x >> 1, y >> 1, 1514) - 0.5) * 0.2;
        if (m > 0.62) c = MS[m > 0.74 ? 2 : edge ? 0 : 1];
        if (y >= wallTop + 3) c = RF[0];
        S.put(x, y, c);
      }
    }
    for (let y = ridge - 4; y < ridge; y++) for (let x = 24; x < w - 24; x++) S.put(x, y, y === ridge - 4 ? RF[4] : RF[2]); // the ridge
    for (let y = 26; y < wallTop + 4; y++) {
      const half = Math.round((y - 26) * 0.78);
      for (let x = cx - half; x <= cx + half; x++) {
        const d = half - Math.abs(x - cx); // the front gable: its plaster face, timbers, barge boards
        S.put(x, y, d < 5 ? (d < 2 ? BW[0] : BW[2]) : (x - cx) % 12 === 0 || y === wallTop + 3 ? BW[1] : PL[2]);
      }
    }
    for (let y = -8; y <= 8; y++)
      for (let x = -8; x <= 8; x++) {
        const q = Math.hypot(x, y);
        if (q > 8) continue;
        S.put(cx + x, wallTop - 16 + y, q > 6.5 ? BW[0] : q > 5 ? BW[2] : x === 0 || y === 0 ? BW[1] : [52, 40, 60]);
      }
    S.rect(86, 2, 12, 30, STONE[0]);
    S.rect(87, 3, 10, 28, STONE[1]);
    S.rect(87, 3, 3, 28, STONE[2]);
    for (let y = 6; y < 30; y += 5) S.rect(87, y, 10, 1, STONE[0]);
    S.rect(84, 0, 16, 3, STONE[0]); // the chimney
    return {
      cv: inked(S).done(),
      fw: 108,
      extra: (c, x, y, f) => {
        for (let i = 0; i < 6; i++) {
          const t = ((f * 0.5 + i * 30) % 180) / 180,
            px = x - 62 + 92 + Math.sin(f * 0.02 + i * 1.7) * 3 + t * 10,
            py = y - h + 2 - t * 40,
            r = 4 + t * 9; // purple smoke from the chimney
          c.fillStyle = `rgba(190,140,230,${0.45 * (1 - t)})`;
          c.beginPath();
          c.arc(px, py, r, 0, TAU);
          c.fill();
        }
      },
    };
  })();
  P.cauldron = (() => {
    const w = 30,
      h = 28,
      S = sprite(w, h),
      IR = [
        [16, 16, 22],
        [36, 36, 46],
        [58, 58, 72],
        [90, 90, 108],
      ];
    for (const lx of [8, 21]) S.rect(lx, h - 5, 2, 5, IR[0]);
    for (let k = 0; k < 3; k++) S.rect(7 + k * 5, h - 4, 6, 2, BW[1 + (k & 1)]);
    S.rect(10, h - 7, 10, 3, [255, 150, 40]);
    S.rect(12, h - 8, 6, 2, [255, 220, 110]);
    for (let y = 8; y < h - 5; y++)
      for (let x = 2; x < w - 2; x++) {
        const dx = (x + 0.5 - 15) / 13,
          dy = (y + 0.5 - 14) / 10;
        if (dx * dx + dy * dy > 1) continue;
        S.put(x, y, lit(IR.concat([[130, 130, 150]]), x - 15, y - 12, 12));
      }
    for (let x = 1; x < w - 1; x++)
      for (let y = 6; y < 11; y++) {
        const dx = (x + 0.5 - 15) / 14,
          dy = (y + 0.5 - 8.5) / 2.6;
        if (dx * dx + dy * dy > 1) continue;
        const inner = dx * dx * 1.25 + dy * dy * 1.6 < 1;
        S.put(x, y, inner ? (y < 8 ? [140, 255, 120] : [80, 220, 90]) : y < 8 ? IR[3] : IR[1]);
      }
    return {
      cv: inked(S).done(),
      fw: 24,
      extra: (c, x, y, f) => {
        glowFx(-20, 22, '120,255,110', 0.3)(c, x, y, f);
        glowFx(-4, 14, '255,160,60', 0.28, 0.2)(c, x, y, f);
        for (let i = 0; i < 4; i++) {
          const t = ((f * 0.6 + i * 25) % 100) / 100,
            px = x - 6 + i * 4 + Math.sin(f * 0.07 + i) * 1.5,
            py = y - 20 - t * 12;
          c.strokeStyle = `rgba(170,255,140,${0.9 * (1 - t)})`;
          c.lineWidth = 1;
          c.beginPath();
          c.arc(px, py, 1.5 + t * 1.5, 0, TAU);
          c.stroke();
        }
      },
    };
  })();
  P.potionstump = (() => {
    const w = 22,
      h = 24,
      S = sprite(w, h);
    for (let y = 12; y < h; y++)
      for (let x = 2; x < 20; x++)
        S.put(
          x,
          y,
          y < 15
            ? Math.hypot((x - 11) / 9, (y - 13.5) / 1.6) < 0.6
              ? [190, 150, 100]
              : BW[3]
            : x < 6
              ? BW[3]
              : (x + y) % 5 === 0
                ? BW[0]
                : BW[2],
        );
    for (const [bx, col, tall] of [
      [5, [90, 220, 110], 8],
      [10, [220, 70, 80], 10],
      [15, [160, 100, 230], 7],
    ]) {
      S.rect(bx - 2, 13 - tall + 3, 5, tall - 3, col);
      S.rect(bx - 1, 13 - tall, 3, 3, [200, 190, 170]);
      S.put(bx - 1, 13 - tall + 4, [255, 255, 255]);
    }
    return { cv: inked(S).done(), fw: 14, extra: glowFx(-10, 12, '140,255,140', 0.18) };
  })();
  P.crates = (() => {
    const w = 36,
      h = 30,
      S = sprite(w, h);
    const box = (x0, y0, bw, bh) => {
      for (let y = y0; y < y0 + bh; y++)
        for (let x = x0; x < x0 + bw; x++) {
          const lx = x - x0,
            ly = y - y0,
            rim = lx < 2 || ly < 2 || lx > bw - 3 || ly > bh - 3,
            diag = Math.abs(lx * (bh / bw) - ly) < 1.4 || Math.abs((bw - lx) * (bh / bw) - ly) < 1.4;
          S.put(x, y, rim ? (ly < 2 ? BW[4] : BW[1]) : diag ? BW[1] : ly % 5 === 4 ? BW[1] : BW[3]);
        }
    };
    box(2, 10, 17, 18);
    box(17, 2, 17, 17);
    box(19, 17, 15, 12);
    return { cv: inked(S).done(), fw: 30 };
  })();
  P.herbrack = (() => {
    const w = 36,
      h = 34,
      S = sprite(w, h);
    for (const px of [2, 32]) {
      S.rect(px, 4, 3, h - 4, BW[1]);
      S.rect(px, 4, 1, h - 4, BW[3]);
    }
    S.rect(1, 4, 35, 2, BW[2]);
    for (let k = 0; k < 6; k++) {
      const hx = 7 + k * 4.5,
        col = k % 2 ? [196, 168, 66] : [76, 136, 54],
        len = 10 + (k % 3) * 3;
      for (let j = 0; j < len; j++)
        S.rect(Math.round(hx) - 1 + (j > 3 ? 0 : 1), 6 + j, j > 3 ? 3 : 1, 1, mix(col, [20, 20, 0], (j % 4) * 0.12));
    }
    return { cv: inked(S).done(), fw: 28 };
  })();
  const bigshroom = (CAP, glow, seed) => {
    const w = 46,
      h = 46,
      S = sprite(w, h),
      cx = 23;
    for (let y = 20; y < h; y++) {
      const t = (y - 20) / (h - 20),
        half = 4 + t * 2 + (y > h - 5 ? 2 : 0),
        off = Math.round(Math.sin(t * 2.4 + seed) * 2);
      for (let x = Math.round(cx + off - half); x <= cx + off + half; x++) {
        const s = (x - cx - off) / half;
        S.put(x, y, s < -0.4 ? [244, 238, 226] : s < 0.4 ? [214, 206, 196] : [160, 150, 150]);
      }
    }
    for (let y = 0; y < 26; y++)
      for (let x = 0; x < w; x++) {
        const dx = (x + 0.5 - cx) / 22,
          dy = (y + 0.5 - 22) / 21;
        if (dy > 0.05 || dx * dx + dy * dy > 1) {
          if (y >= 21 && y < 25 && Math.abs(x + 0.5 - cx) < 20 - (y - 21) * 2) S.put(x, y, mix(CAP[0], [40, 30, 50], 0.4));
          continue;
        }
        let c = lit(CAP, x - cx, y - 12, 20);
        const sp = [
          [-10, 8, 3],
          [2, 4, 3.5],
          [12, 10, 3],
          [-3, 15, 2.5],
          [8, 17, 2],
          [-15, 16, 2],
          [16, 18, 1.6],
        ].some(([sx, sy, r]) => Math.hypot(x - cx - sx, y - sy) < r);
        if (sp) c = CAP[4];
        S.put(x, y, c);
      }
    for (const [mx, my, r] of [
      [8, h - 3, 4],
      [37, h - 2, 3.5],
      [14, h - 1, 2.5],
    ]) {
      S.rect(mx - 1, my - r, 2, r, [226, 220, 210]);
      for (let y = -r; y <= 0; y++)
        for (let x = -r - 1; x <= r + 1; x++) if ((x / (r + 1)) ** 2 + (y / r) ** 2 <= 1) S.put(mx + x, my - r + y, lit(CAP, x, y, r));
    } // (little ones at its foot)
    return { cv: inked(S).done(), fw: 12, extra: glowFx(-30, 34, glow, 0.3) };
  };
  P.bigshroomp = bigshroom(
    [
      [60, 26, 90],
      [116, 60, 168],
      [146, 88, 200],
      [180, 130, 226],
      [236, 214, 250],
    ],
    '200,120,255',
    1,
  );
  P.bigshroomt = bigshroom(
    [
      [16, 80, 90],
      [40, 150, 160],
      [70, 196, 200],
      [120, 230, 230],
      [220, 255, 250],
    ],
    '110,255,240',
    2,
  );
  P.pitcher = (() => {
    const w = 40,
      h = 48,
      S = sprite(w, h),
      G = [
        [22, 56, 18],
        [56, 104, 28],
        [96, 150, 44],
        [140, 192, 66],
        [190, 224, 110],
      ],
      RD = [
        [70, 10, 18],
        [130, 30, 36],
        [190, 60, 56],
        [230, 110, 90],
      ]; // (pitcher plants: curved green tubes, red throats under a hooded lid, leaves at the foot)
    for (let k = 0; k < 6; k++) {
      const a = -2.6 + k * 0.42 + hash(k, 1, 1600) * 0.2;
      for (let t = 0; t < 16; t++) {
        const r = Math.max(1, 3.4 - Math.abs(t - 7) * 0.4);
        for (let q = -r; q <= r; q++)
          S.put(20 + Math.cos(a) * t * 1.1 + Math.sin(a) * q * 0.5, h - 2 + Math.sin(a) * t * 0.55 + q * 0.5, q < 0 ? G[3] : G[1]);
      }
    }
    for (const [px, top, r, lean] of [
      [13, 16, 5, -0.18],
      [25, 6, 6.5, 0.1],
      [33, 22, 4, 0.25],
    ]) {
      for (let y = top; y < h - 3; y++) {
        const t = (y - top) / (h - 3 - top),
          half = r * (0.62 + Math.sin(Math.min(1, t * 1.2) * Math.PI) * 0.4) * (t > 0.85 ? 0.6 : 1),
          cx = px + lean * (h - 3 - y) * 0.6;
        for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) {
          const sx = (x - cx) / Math.max(1, half);
          S.put(x, y, sx < -0.55 ? G[3] : sx < 0.1 ? G[2] : sx < 0.7 ? G[1] : G[0]);
          if (Math.abs(sx) < 0.15 && (y - top) % 7 === 3) S.put(x, y, RD[1]);
        }
      }
      const cx = px + lean * (h - 3 - top) * 0.6;
      for (let y = -3; y <= 2; y++)
        for (let x = -r - 1; x <= r + 1; x++) {
          const q = (x / (r + 1)) ** 2 + (y / 3) ** 2;
          if (q > 1) continue;
          S.put(cx + x, top + y, q < 0.5 ? RD[0] : y < 0 ? RD[3] : RD[2]);
        } // the mouth, its red rim
      for (let y = 0; y < 8; y++)
        for (let x = -r; x <= r - y * 0.4; x++)
          S.put(cx + x + 2 + y * 0.3, top - 4 - y, y > 5 ? RD[2] : x < -r + 2 ? G[3] : (x + y) % 5 === 0 ? RD[1] : G[2]);
    } // the hooded lid
    return { cv: inked(S).done(), fw: 22 };
  })();
  P.boglamp = (() => {
    const w = 26,
      h = 52,
      S = sprite(w, h);
    for (let y = 8; y < h; y++) {
      const x = 8 + Math.round(Math.sin(y * 0.18) * 1.5);
      S.rect(x, y, 3, 1, BW[1]);
      S.put(x, y, BW[3]);
    }
    for (let t = 0; t < 12; t++) S.rect(9 + t, 8 + Math.round(Math.sin((t / 11) * Math.PI) * -3), 1, 2, BW[1]);
    S.rect(19, 9, 1, 5, [30, 30, 36]);
    S.rect(16, 14, 8, 2, [30, 30, 36]);
    S.rect(16, 16, 8, 10, [30, 30, 36]);
    S.rect(17, 17, 6, 8, [255, 210, 110]);
    S.rect(18, 18, 2, 3, [255, 246, 200]);
    S.rect(16, 26, 8, 2, [30, 30, 36]);
    return { cv: inked(S).done(), fw: 6, extra: glowFx(-30, 30, '255,214,120', 0.32, 0.12) };
  })();
  P.berrybush = (() => {
    const w = 40,
      h = 30,
      S = sprite(w, h),
      G = [
        [10, 30, 26],
        [24, 56, 40],
        [38, 80, 52],
        [60, 108, 62],
        [96, 140, 78],
      ];
    for (const [cx, cy, r] of [
      [12, 18, 10],
      [24, 14, 12],
      [32, 20, 8],
    ])
      for (let y = cy - r; y <= cy + r; y++)
        for (let x = cx - r - 2; x <= cx + r + 2; x++) {
          const q = ((x - cx) / (r + 2)) ** 2 + ((y - cy) / r) ** 2 + (hash(x >> 1, y >> 1, 1520) - 0.5) * 0.3;
          if (q > 1 || y > h - 2) continue;
          S.put(x, y, lit(G, x - cx, y - cy, r));
        }
    for (let k = 0; k < 11; k++) {
      const bx = 5 + Math.floor(hash(k, 1, 1521) * 30),
        by = 6 + Math.floor(hash(k, 2, 1521) * 18);
      if (!S.has(bx, by)) continue;
      S.rect(bx - 1, by - 1, 3, 3, [110, 50, 160]);
      S.put(bx - 1, by - 1, [200, 150, 240]);
      S.put(bx + 1, by + 1, [60, 24, 90]);
    }
    return { cv: inked(S).done(), fw: 30 };
  })();
  const frog = (G) => {
    const S = sprite(16, 12);
    for (let y = 2; y < 11; y++)
      for (let x = 1; x < 15; x++) {
        const q = ((x - 8) / 6.5) ** 2 + ((y - 7) / 4.2) ** 2;
        if (q > 1) continue;
        S.put(x, y, lit(G, x - 8, y - 6, 6));
      }
    for (const ex of [4, 11]) {
      S.rect(ex, 1, 3, 3, G[3]);
      S.put(ex + 1, 2, [20, 20, 20]);
    }
    S.rect(1, 9, 3, 2, G[1]);
    S.rect(12, 9, 3, 2, G[1]);
    S.rect(6, 8, 4, 1, G[0]);
    return { cv: inked(S).done(), fw: 2, flat: true };
  };
  P.frog = frog([
    [20, 70, 30],
    [40, 120, 50],
    [70, 170, 70],
    [130, 210, 100],
    [200, 240, 150],
  ]);
  P.frogo = frog([
    [110, 40, 10],
    [210, 90, 30],
    [240, 130, 40],
    [255, 180, 80],
    [255, 230, 160],
  ]);
  P.sludge = (() => {
    const w = 20,
      h = 16,
      S = sprite(w, h),
      PU = [
        [60, 26, 80],
        [118, 60, 160],
        [150, 92, 200],
        [186, 136, 230],
        [230, 200, 250],
      ];
    for (let y = 2; y < h; y++)
      for (let x = 0; x < w; x++) {
        const q = ((x + 0.5 - 10) / (9 - Math.max(0, 6 - y) * 0.6)) ** 2 + ((y + 0.5 - 11) / 9) ** 2;
        if (q > 1 || y > h - 2) continue;
        S.put(x, y, lit(PU, x - 10, y - 8, 8));
      }
    for (const ex of [6, 12]) {
      S.rect(ex, 7, 3, 3, [250, 250, 255]);
      S.put(ex + 1, 8, [20, 10, 30]);
    }
    S.rect(8, 12, 4, 1, PU[0]);
    return { cv: inked(S).done(), fw: 8 };
  })();
  const MBARK = [
      [10, 18, 16],
      [30, 44, 36],
      [50, 68, 52],
      [74, 94, 68],
      [104, 124, 90],
    ],
    MLEAF = [
      [14, 32, 18],
      [30, 58, 28],
      [52, 86, 40],
      [82, 118, 54],
    ];
  P.mosstree = (() => {
    const variants = [0, 1].map((v) =>
      gnarlTree(96, 104, 7 + v, 34 + v * 4, 3, 1530 + v * 9, 0.85, MBARK, MLEAF, (S, tips) => {
        // (hanging moss from the leaves and limbs)
        for (const [tx, ty] of tips)
          for (let k = 0; k < 3; k++) {
            const mx = Math.round(tx + (hash(Math.round(tx), k, 1540 + v) - 0.5) * 16),
              my = Math.round(ty + 2),
              len = 6 + Math.floor(hash(Math.round(ty), k, 1541 + v) * 14);
            for (let j = 0; j < len; j++)
              S.put(mx + Math.round(Math.sin(j * 0.5 + k) * 0.7), my + j, j > len - 3 ? MLEAF[3] : MLEAF[1 + (j & 1)]);
          }
      }),
    );
    return { cv: variants[0], variants, fw: 14 };
  })();
  // ---- Wyrmscale Canyon (Gemini's blind Dragon design): the coiled dragon statue, dragon-headed pillars, braziers, the dragon hall,
  // young dragons, old pines, firs, round green and golden trees
  const WST = [
    [64, 60, 54],
    [112, 106, 96],
    [150, 144, 132],
    [186, 180, 166],
    [220, 216, 202],
  ]; // (old pale stone)
  const wmoss = (S, x, y, c) => (smooth(x, y, 5, 1611) > 0.78 ? mix(c, [96, 140, 60], 0.55) : c);
  P.dragonstatue = (() => {
    const w = 68,
      h = 92,
      S = sprite(w, h),
      cx = 32;
    for (const [ty, rx, ry, th] of [
      [h - 7, 31, 8, 7],
      [h - 17, 26, 7, 6],
    ])
      for (let y = ty - ry - th; y <= ty + ry; y++)
        for (let x = cx - rx; x <= cx + rx; x++) {
          // the round pedestal: two drums
          const dx = (x + 0.5 - cx) / rx,
            top = (y + 0.5 - (ty - th)) / ry,
            bot = (y + 0.5 - ty) / ry;
          if (dx * dx > 1) continue;
          const onTop = dx * dx + top * top <= 1,
            inBody =
              (y >= ty - th - Math.sqrt(1 - dx * dx) * 0 && dx * dx + bot * bot <= 1) || (y >= ty - th && y <= ty && Math.abs(dx) <= 1);
          if (!onTop && !inBody) continue;
          let c = onTop
            ? dx * dx + top * top > 0.82
              ? WST[0]
              : top < -0.4
                ? WST[4]
                : WST[3]
            : dx < -0.6
              ? WST[2]
              : dx > 0.55
                ? WST[0]
                : WST[1];
          if (!onTop && (y - ty + th) % 3 === 0) c = mix(c, WST[0], 0.5);
          S.put(x, y, wmoss(S, x, y, c));
        }
    const tube = (px, py, r, ink = true) => {
      if (ink)
        for (let y = Math.floor(py - r - 1); y <= py + r + 1; y++)
          for (let x = Math.floor(px - r - 1); x <= px + r + 1; x++) {
            const dx = x + 0.5 - px,
              dy = y + 0.5 - py,
              q = dx * dx + dy * dy;
            if (q > (r + 1) ** 2 || q <= r * r || dy < 0) continue;
            S.put(x, y, WST[0]);
          }
      for (let y = Math.floor(py - r); y <= py + r; y++)
        for (let x = Math.floor(px - r); x <= px + r; x++) {
          const dx = x + 0.5 - px,
            dy = y + 0.5 - py;
          if (dx * dx + dy * dy > r * r) continue;
          S.put(x, y, wmoss(S, x, y, lit(WST, dx, dy, r, (hash(x, y, 1612) - 0.5) * 0.15)));
        }
    };
    // the coils: three loops stacked on the drum, back halves first, then the front halves over them
    for (let k = 0; k < 3; k++) {
      const ry = 7.5 - k,
        rx = 20 - k * 5,
        oy = h - 33 - k * 8,
        r = 5.2 - k * 0.5;
      for (const half of [0, 1])
        for (let a = 0; a < TAU; a += 0.04) {
          const front = Math.sin(a) > 0;
          if (front !== !!half) continue;
          tube(cx + Math.cos(a) * rx, oy + Math.sin(a) * ry, r, false);
        }
      for (let a = 0.15; a < Math.PI - 0.15; a += 0.02) {
        S.put(cx + Math.cos(a) * rx, oy + Math.sin(a) * ry + r, WST[0]);
        if (k) S.put(cx + Math.cos(a) * rx, oy + Math.sin(a) * ry - r + 1, WST[4]);
      }
    } // (a dark line under each coil, a lit ridge on its top)
    for (let t = 0; t <= 1; t += 0.02) tube(cx + 16 - t * 30 + Math.sin(t * 6) * 3, h - 22 + Math.sin(t * Math.PI) * 3, 3.4 - t * 2, false); // the tail curling round the front of the drum
    // the neck rising out of the top coil, arching back, the head looking left
    const neck = [];
    for (let t = 0; t <= 1; t += 0.02) neck.push([cx + 4 + Math.sin(t * 3.2) * 7 - t * 6, h - 56 - t * 14, 6 - t * 0.5]);
    for (const [x, y, r] of neck) tube(x, y, r, false);
    for (const [x, y] of neck.filter((_, i) => i % 5 === 0)) {
      S.put(x + 5, y, WST[4]);
      S.put(x + 6, y - 1, WST[3]);
      S.put(x + 7, y - 2, WST[2]);
    } // (a mane of spines down its back)
    const [hx, hy] = neck[neck.length - 1];
    for (let y = -9; y <= 9; y++)
      for (let x = -16; x <= 10; x++) {
        const q = x < -3 ? ((x + 3) / 13) ** 2 + ((y - (y > 1 ? 1 : 0)) / 5.5) ** 2 : (x / 10) ** 2 + (y / 9) ** 2;
        if (x < -6 && y > 0 && y < 2) continue;
        if (q > 1) continue;
        S.put(hx + x, hy + y, wmoss(S, hx + x, hy + y, lit(WST, x, y, 8)));
      } // the skull and the long snout
    for (let i = 0; i < 9; i++) {
      S.put(hx + 2 + i, hy - 6 - i, WST[3]);
      S.put(hx + 3 + i, hy - 6 - i, WST[1]);
      S.put(hx + 6 + i * 0.8, hy - 3 - i * 0.6, WST[2]);
    } // the horns
    S.rect(hx - 12, hy + 2, 9, 1, WST[0]);
    S.rect(hx - 4, hy - 3, 3, 2, [40, 34, 30]);
    S.put(hx - 3, hy - 3, [200, 210, 120]); // the jaw line, the eye
    for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) S.put(hx - 13 + i, hy + 4 + (i >> 1) * sx * 0 + 1, WST[3]);
    return { cv: inked(S, [36, 32, 28]).done(), fw: 44 };
  })();
  P.dragonpillar = (() => {
    const w = 32,
      h = 74,
      S = sprite(w, h),
      cx = 14;
    for (let y = h - 9; y < h; y++)
      for (let x = 2; x < w - 2; x++) S.put(x, y, y === h - 9 ? WST[4] : x < 5 ? WST[3] : x > w - 6 ? WST[1] : WST[2]); // the plinth
    for (let y = 26; y < h - 9; y++)
      for (let x = cx - 8; x <= cx + 7; x++) {
        const dx = x - cx,
          sp = (((y + dx * 1.2) % 12) + 12) % 12;
        let c = dx < -4 ? WST[3] : dx > 3 ? WST[1] : WST[2]; // the shaft, a carved body spiralling up it
        if (sp < 1.5) c = WST[0];
        else if (sp < 3) c = WST[4];
        else if (sp < 7 && Math.abs(dx) < 5) c = mix(c, WST[3], 0.4);
        S.put(x, y, wmoss(S, x, y, c));
      }
    for (let y = 2; y < 31; y++)
      for (let x = 0; x < w; x++) {
        const dx = x - cx,
          dy = y - 16;
        const skull = (dx / 10) ** 2 + (dy / 12) ** 2 <= 1,
          snout = x >= cx && x < cx + 17 && y >= 13 && y <= 24 && (x - cx) * 0.3 < 24 - y;
        if (!skull && !snout) continue; // the head, looking right, the snout out over the plaza
        S.put(x, y, wmoss(S, x, y, lit(WST, dx, dy, 10)));
      }
    for (let i = 0; i < 9; i++) {
      S.put(cx - 3 - i * 0.5, 6 - i, WST[3]);
      S.put(cx - 2 - i * 0.5, 6 - i, WST[1]);
      S.put(cx + 1 - i * 0.2, 5 - i, WST[2]);
    } // the horns, swept back
    S.rect(cx + 2, 12, 3, 2, [30, 60, 30]);
    S.put(cx + 3, 12, [140, 230, 110]);
    S.rect(cx + 4, 19, 7, 1, WST[0]);
    S.put(cx + 11, 15, WST[0]); // a green eye, the mouth line, the nostril
    for (let y = 20; y < 34; y += 3) {
      S.put(cx - 8, y, WST[3]);
      S.put(cx - 9, y + 1, WST[2]);
    } // (the mane down the back of its neck)
    return { cv: inked(S, [36, 32, 28]).done(), fw: 14 };
  })();
  P.wyrmbrazier = (() => {
    const w = 26,
      h = 32,
      S = sprite(w, h),
      cx = 12;
    for (let y = h - 6; y < h; y++)
      for (let x = 2; x < w - 2; x++) S.put(x, y, y === h - 6 ? WST[4] : x < 5 ? WST[3] : x > w - 6 ? WST[1] : WST[2]);
    for (let y = 16; y < h - 6; y++)
      for (let x = 3; x < w - 3; x++)
        S.put(x, y, (y - 16) % 5 === 0 ? WST[4] : (y - 16) % 5 === 4 ? WST[0] : x < 6 ? WST[3] : x > w - 7 ? WST[1] : WST[2]); // the octagonal block, banded
    for (let y = 10; y < 17; y++)
      for (let x = 1; x < w - 1; x++) {
        const dx = (x + 0.5 - cx) / 11,
          top = (y + 0.5 - 11) / 3;
        if (Math.abs(dx) > 1 - (y - 10) * 0.03) continue;
        S.put(x, y, y < 12 && dx * dx + top * top < 0.7 ? [60, 30, 16] : y === 10 ? WST[4] : x < 5 ? WST[3] : x > w - 6 ? WST[1] : WST[2]);
      } // the bowl
    for (let y = 0; y < 12; y++)
      for (let x = 4; x < w - 4; x++) {
        const dx = (x + 0.5 - cx) / (7 - y * 0.25 + 1.5),
          q = dx * dx + ((y - 11) / 11) ** 2;
        if (q > 1 || Math.abs(x + 0.5 - cx) > 8 - (11 - y) * 0.55) continue;
        S.put(x, y, q < 0.25 ? [255, 250, 200] : q < 0.55 ? [255, 210, 80] : [240, 120, 30]);
      } // the flame
    return {
      cv: inked(S, [36, 32, 28]).done(),
      fw: 12,
      extra: (c, x, y, f) => {
        for (let i = 0; i < 3; i++) {
          const t = ((f * 0.9 + i * 23 + x) % 60) / 60;
          c.fillStyle = `rgba(255,${(200 - t * 120) | 0},80,${0.9 * (1 - t)})`;
          c.fillRect(Math.round(x - 3 + i * 3 + Math.sin(f * 0.2 + i) * 2), Math.round(y - 40 - t * 14), 2, 2);
        }
      },
    };
  })();
  P.dragonhall = (() => {
    const w = 124,
      h = 140,
      S = sprite(w, h),
      RF = [
        [26, 40, 54],
        [46, 74, 88],
        [62, 100, 108],
        [84, 128, 126],
        [120, 160, 148],
      ],
      TR = [
        [24, 70, 64],
        [46, 116, 100],
        [80, 160, 130],
        [140, 206, 170],
      ],
      WD = [
        [40, 24, 16],
        [82, 52, 30],
        [120, 80, 46],
        [156, 112, 70],
      ],
      PLS = [
        [180, 176, 164],
        [214, 210, 196],
        [232, 228, 216],
      ];
    const base = h - 17,
      floor = base - 12,
      eave = floor - 42,
      x0 = 14,
      x1 = w - 14;
    for (let y = floor; y < base; y++)
      for (let x = x0 - 4; x < x1 + 4; x++) {
        const ry = y - floor,
          row = Math.floor(ry / 4),
          sx = x + (row & 1) * 6;
        S.put(
          x,
          y,
          ry === 0 ? WST[4] : ry % 4 === 3 || sx % 12 === 0 ? WST[0] : hash(Math.floor(sx / 12), row, 1620) < 0.4 ? WST[2] : WST[3],
        );
      } // the stone plinth
    for (let y = eave; y < floor; y++)
      for (let x = x0; x < x1; x++) {
        const lx = x - x0,
          post = lx % 30 < 4,
          beam = y - eave < 4 || y >= floor - 4; // white walls between dark posts
        S.put(
          x,
          y,
          post || beam
            ? post && lx % 30 === 0
              ? WD[0]
              : WD[1 + ((y >> 2) & 1)]
            : PLS[y - eave < 9 ? 0 : hash(x >> 2, y >> 2, 1621) < 0.2 ? 1 : 2],
        );
      }
    for (const wx of [x0 + 8, x1 - 26]) {
      S.rect(wx, eave + 14, 18, 20, WD[0]);
      S.rect(wx + 1, eave + 15, 16, 18, [64, 44, 30]);
      for (let k = 0; k < 4; k++) {
        S.rect(wx + 1 + k * 4, eave + 15, 1, 18, WD[2]);
        S.rect(wx + 1, eave + 16 + k * 5, 16, 1, WD[2]);
      }
    } // lattice windows
    const dx0 = 34;
    S.rect(dx0, eave + 8, 26, floor - eave - 8, WD[0]);
    S.rect(dx0 + 2, eave + 10, 22, floor - eave - 10, [30, 20, 16]);
    S.rect(dx0 + 12, eave + 10, 2, floor - eave - 10, WD[1]); // the doorway, open dark
    for (let k = 0; k < 6; k++) {
      const sx = 22 - k * 4,
        sy = base - 2 + k * 3;
      S.rect(sx, sy, 20, 3, k % 2 ? WST[2] : WST[4]);
      S.rect(sx, sy + 3, 20, 1, WST[0]);
      S.rect(sx + 20, sy, 3, h - sy, WST[1]);
    } // (blind rounds 2-3: a stair down from the porch at the front-left corner, onto the walk)
    // (blind round 5: a two-tier temple roof of glazed teal tiles: a wide lower roof whose eaves flare out and turn up at the corners,
    // a band of dark wood, then a smaller upper roof with a front gable and a ridge curling at its ends)
    const cx = w / 2,
      tiles = (x, y, y0, xa, xb) => {
        const row = Math.floor((y - y0) / 4),
          sx = x + (row & 1) * 3,
          sc = (y - y0) % 4;
        let c = sc === 3 ? RF[0] : sx % 6 === 0 && sc > 0 ? RF[1] : sc === 0 ? RF[3] : hash((sx / 6) | 0, row, 1622) < 0.3 ? RF[3] : RF[2];
        if (x - xa < 2) c = TR[2];
        else if (xb - x <= 2) c = TR[0];
        if (smooth(x, y, 8, 1623) > 0.74) c = mix(c, [90, 130, 80], 0.3);
        return c;
      };
    const L0 = eave - 26;
    for (let y = L0; y < eave + 6; y++) {
      const t = (y - L0) / (eave + 6 - L0),
        half = 34 + t * 22 + t ** 4 * 8;
      const xa = Math.round(cx - half),
        xb = Math.round(cx + half);
      for (let x = xa; x < xb; x++) S.put(x, y, y >= eave + 3 ? TR[y === eave + 5 ? 0 : 1] : tiles(x, y, L0, xa, xb));
    }
    for (const dir of [-1, 1])
      for (let i = 0; i < 9; i++) {
        const x = cx + dir * (62 - i * 0.2) - dir * 0 + dir * Math.min(i, 2),
          y = eave + 5 - i * (i < 4 ? 0.6 : 1.4);
        S.put(x, y, TR[3]);
        S.put(x - dir, y + 1, TR[1]);
        S.put(x - dir, y, TR[2]);
      } // the upturned corners
    for (let y = L0 - 8; y < L0 + 1; y++)
      for (let x = cx - 30; x < cx + 30; x++)
        S.put(x, y, y === L0 - 8 ? WD[0] : (x - cx + 30) % 10 < 2 ? WD[0] : (y - L0) % 3 === 0 ? WD[1] : WD[2]); // the wooden band between the roofs
    const U0 = 2;
    for (let y = U0; y < L0 - 6; y++) {
      const t = (y - U0) / (L0 - 6 - U0),
        half = 14 + t * 22 + t ** 3 * 6;
      const xa = Math.round(cx - half),
        xb = Math.round(cx + half);
      for (let x = xa; x < xb; x++) S.put(x, y, y >= L0 - 9 ? TR[1] : tiles(x, y, U0, xa, xb));
    }
    for (const dir of [-1, 1]) for (let i = 0; i < 6; i++) S.put(cx + dir * (42 - i * 0.3), L0 - 8 - i, TR[3]); // its corners turned up too
    for (let y = 0; y < 3; y++) S.rect(cx - 16, U0 - 2 + y, 32, 1, y ? TR[1] : TR[3]);
    for (const dir of [-1, 1]) {
      S.rect(cx + dir * 16 - 1, U0 - 5, 3, 3, TR[2]);
      S.put(cx + dir * 18, U0 - 6, TR[3]);
    } // the ridge, curling at its ends
    for (let y = U0 + 4; y < L0 - 8; y++) {
      const half = Math.round((y - U0 - 4) * 0.7);
      for (let x = cx - half; x <= cx + half; x++) {
        const d = half - Math.abs(x - cx);
        S.put(x, y, d < 2 ? TR[d < 1 ? 0 : 2] : (x - cx) % 6 === 0 ? WD[1] : WD[2]);
      }
    } // the front gable, wood inside
    return { cv: inked(S, [24, 26, 30]).done(), fw: 112 };
  })();
  const wyrmling = (B) => {
    const w = 30,
      h = 28,
      S = sprite(w, h),
      BL = [240, 220, 168];
    for (let y = 2; y < 18; y++)
      for (let x = 0; x < 15; x++) {
        const dx = (x - 10) / 10,
          dy = (y - 12) / 8;
        if (dx * dx + dy * dy > 1 || x > 13 - (y - 2) * 0) continue;
        const m = x / 14;
        S.put(x, y, mix(B[1], B[3], m * 0.6 + (hash(x >> 1, y >> 1, 1630) - 0.5) * 0.2));
      } // the wing, raised behind
    for (let k = 0; k < 4; k++) for (let t = 0; t < 10; t++) S.put(3 + k * 2.6 + t * 0.6, 4 + t, B[0]); // (its ribs)
    for (let t = 0; t < 1; t += 0.02) {
      const x = 7 - Math.sin(t * 3.4) * 6,
        y = 25 - t * 4,
        r = 3 - t * 2;
      for (let yy = -r; yy <= r; yy++) for (let xx = -r; xx <= r; xx++) if (xx * xx + yy * yy <= r * r) S.put(x + xx, y + yy, B[1]);
    } // the tail, curled round
    for (let y = 10; y < h - 1; y++)
      for (let x = 6; x < 24; x++) {
        const dx = x + 0.5 - 15,
          dy = y + 0.5 - 19,
          q = (dx / 8) ** 2 + (dy / 8.5) ** 2;
        if (q > 1) continue;
        S.put(x, y, dx > 1 && dy > -4 && q < 0.6 ? BL : lit(B, dx, dy, 8));
      } // the body, sitting up, a cream belly
    for (let y = 0; y < 12; y++)
      for (let x = 14; x < w; x++) {
        const dx = x + 0.5 - 21,
          dy = y + 0.5 - 7,
          q = (dx / 7) ** 2 + (dy / 5.5) ** 2,
          sn = x > 22 && x < 29 && y > 6 && y < 11;
        if (q > 1 && !sn) continue;
        S.put(x, y, sn && y > 9 ? mix(B[2], BL, 0.5) : lit(B, dx, dy, 7));
      } // the head, the snout to the right
    S.rect(21, 5, 2, 2, [20, 16, 20]);
    S.put(21, 5, [255, 255, 255]);
    for (let i = 0; i < 5; i++) {
      S.put(17 - i, 2 - (i >> 1), B[4]);
      S.put(16 - i, 3 - (i >> 1), B[3]);
    } // the eye, a horn swept back
    for (const fx of [12, 19]) S.rect(fx, h - 2, 4, 2, B[0]);
    S.rect(23, 17, 3, 3, B[1]); // feet, a claw raised
    return {
      cv: inked(S, [28, 20, 20]).done(),
      fw: 16,
      extra: (c, x, y, f) => {
        if ((f + x) % 300 < 8) {
          c.fillStyle = 'rgba(255,255,255,0.6)';
          c.fillRect(x + 6, y - 26, 2, 1);
        }
      },
    };
  };
  P.dragono = wyrmling([
    [110, 40, 10],
    [196, 92, 34],
    [232, 140, 56],
    [250, 186, 96],
    [255, 226, 160],
  ]);
  P.dragonb = wyrmling([
    [30, 50, 100],
    [60, 104, 166],
    [94, 146, 204],
    [146, 192, 232],
    [206, 232, 250],
  ]);
  P.dragong = wyrmling([
    [22, 70, 40],
    [44, 120, 70],
    [74, 160, 92],
    [124, 200, 120],
    [190, 236, 170],
  ]);
  P.cragdragon = (() => {
    const w = 52,
      h = 78,
      [cv, g] = mk(w, h),
      S = sprite(w, 52); // (blind round 2: the orange dragon on its own rock pillar by the river)
    for (let y = 0; y < 52; y++)
      for (let x = 0; x < w; x++) {
        const half = 19 + Math.sin(y * 0.3) * 1.5 + (y > 40 ? (y - 40) * 0.4 : 0) - (y < 10 ? (10 - y) ** 2 * 0.14 : 0),
          dx = x + 0.5 - w / 2;
        if (Math.abs(dx) > half) continue;
        const top = y < 11 - Math.abs(dx) * 0.2 + Math.sin(x * 0.7) * 1.2,
          cell = (gx, gy) => [gx * 18 + hash(gx, gy, 1633) * 12, gy * 15 + hash(gx, gy, 1634) * 10];
        let d1 = 1e9,
          d2 = 1e9,
          bc = [0, 0];
        for (let j = -1; j <= 1; j++)
          for (let i = -1; i <= 1; i++) {
            const gx = Math.floor(x / 18) + i,
              gy = Math.floor(y / 15) + j,
              [qx, qy] = cell(gx, gy),
              dd = Math.hypot(x - qx, (y - qy) * 1.1);
            if (dd < d1) {
              d2 = d1;
              d1 = dd;
              bc = [qx, qy];
            } else if (dd < d2) d2 = dd;
          }
        let c = top
          ? y < 2
            ? WYRMCLIFF[4]
            : GL.grass.px(x, y, x, y, 1, null, { id: 'wyrmscale' })
          : d2 - d1 < 1.3
            ? WYRMCLIFF[0]
            : lit(WYRMCLIFF, x - bc[0], y - bc[1], 11, (-dx / half) * 0.25); // (boulders, lit upper left, a grass cap)
        if (!top) c = mix(c, WYRMCLIFF[0], Math.max(0, (y - 30) / 40));
        S.put(x, y, c);
      }
    inked(S, [40, 30, 22]).done();
    g.drawImage(S.c, 0, h - 52);
    g.drawImage(P.dragono.cv, Math.round(w / 2 - P.dragono.cv.width / 2), h - 52 - P.dragono.cv.height + 8);
    return { cv, fw: 30 };
  })();
  P.isletdragon = (() => {
    const w = 76,
      h = 74,
      [cv, g] = mk(w, h),
      S = sprite(w, 46); // (blind round 6: the green dragon on a broad rounded rock island in the river)
    for (let y = 0; y < 46; y++)
      for (let x = 0; x < w; x++) {
        const dx = (x + 0.5 - w / 2) / 34,
          top = ((x + 0.5 - w / 2) / 32) ** 2 + ((y - 9) / 8) ** 2 <= 1,
          body = Math.abs(dx) <= 1 - Math.max(0, (12 - y) / 40) && y >= 6 && (y < 40 || Math.abs(dx) < 0.94);
        if (!top && !body) continue;
        const cell = (gx, gy) => [gx * 20 + hash(gx, gy, 1638) * 12, gy * 14 + hash(gx, gy, 1639) * 9];
        let d1 = 1e9,
          d2 = 1e9,
          bc = [0, 0];
        for (let j = -1; j <= 1; j++)
          for (let i = -1; i <= 1; i++) {
            const gx = Math.floor(x / 20) + i,
              gy = Math.floor(y / 14) + j,
              [qx, qy] = cell(gx, gy),
              dd = Math.hypot(x - qx, (y - qy) * 1.2);
            if (dd < d1) {
              d2 = d1;
              d1 = dd;
              bc = [qx, qy];
            } else if (dd < d2) d2 = dd;
          }
        let c = top
          ? smooth(x, y, 6, 1640) > 0.55
            ? GL.grass.px(x, y, x, y, 1, null, { id: 'wyrmscale' })
            : mix(WYRMCLIFF[4], [220, 200, 150], 0.4)
          : d2 - d1 < 1.3
            ? WYRMCLIFF[0]
            : lit(WYRMCLIFF, x - bc[0], y - bc[1], 12, -dx * 0.25);
        if (!top) c = mix(c, [30, 60, 70], Math.max(0, (y - 30) / 30));
        if (!top && y > 41) c = BAYER[(y & 3) * 4 + (x & 3)] < 0.6 ? [226, 246, 250] : [120, 200, 214];
        S.put(x, y, c);
      }
    inked(S, [40, 30, 22]).done();
    g.drawImage(S.c, 0, h - 46);
    g.drawImage(P.dragong.cv, Math.round(w / 2 - P.dragong.cv.width / 2 + 2), h - 46 - P.dragong.cv.height + 14);
    return { cv, fw: 64 };
  })();
  const WBARK = [
      [30, 20, 14],
      [68, 46, 30],
      [100, 70, 44],
      [132, 98, 62],
      [162, 126, 86],
    ],
    WPAD = [
      [18, 46, 24],
      [34, 82, 38],
      [58, 120, 50],
      [92, 156, 66],
    ];
  P.wyrmpine = (() => {
    const variants = [0, 1].map((v) => {
      const w = 150,
        h = 150,
        S = sprite(w, h),
        bx = w / 2,
        by = h - 3; // (an old pine: a twisted trunk, a few long limbs, big flat clouds of needles)
      const disc = (cx, cy, r, side) => {
        for (let y = Math.floor(cy - r); y <= cy + r; y++)
          for (let x = Math.floor(cx - r); x <= cx + r; x++) {
            const dx = x + 0.5 - cx,
              dy = y + 0.5 - cy;
            if (dx * dx + dy * dy > r * r) continue;
            const n = (hash(x >> 1, y >> 2, 1645 + v) - 0.5) * 0.6 + (Math.sin(y * 0.5 + x * 0.2) > 0.8 ? -0.6 : 0);
            S.put(x, y, WBARK[Math.max(0, Math.min(4, Math.round(2.4 - (dx / Math.max(1, r)) * 1.5 + n)))]);
          }
      };
      const path = (x0, y0, a0, len, r0, r1, curl) => {
        let x = x0,
          y = y0,
          a = a0;
        for (let i = 0; i <= len; i++) {
          const t = i / len;
          a += curl / len;
          x += Math.cos(a);
          y -= Math.sin(a);
          disc(x, y, r0 + (r1 - r0) * t);
        }
        return [x, y, a];
      };
      for (const [ra, rl, rr] of [
        [Math.PI + 0.2, 22, 6],
        [-0.2, 24, 6],
        [Math.PI + 0.7, 12, 4],
      ])
        path(bx, by - 3, ra, rl, rr, 1.5, 0); // roots over the ground
      const lean = v ? -1 : 1,
        [tx, ty, ta] = path(bx, by, Math.PI / 2 + lean * 0.2, 56, 10, 7, lean * 0.5),
        pads = [[tx, ty - 6, 26]];
      for (const [da, ln, cu] of [
        [0.9, 44, -0.4],
        [-0.8, 48, 0.5],
        [0.2, 30, -0.2],
      ]) {
        const [ex, ey] = path(tx, ty, ta + da * lean, ln, 6, 2.5, cu * lean);
        pads.push([ex, ey, 18 + hash(ln, v, 1646) * 6]);
      }
      {
        const [mx, my] = path(bx + lean * 2, by - 34, Math.PI / 2 - lean * 1.1, 34, 5, 2, lean * 0.6);
        pads.push([mx, my, 16]);
      }
      for (const [px, py, r] of pads)
        for (let k = 0; k < 9; k++) {
          const cx = px + (hash(k, Math.round(px), 1647 + v) - 0.5) * r * 1.5,
            cy = py + (hash(k, Math.round(py), 1648 + v) - 0.5) * r * 0.45,
            rr = r * (0.4 + hash(k, 3, 1649 + v) * 0.25);
          for (let y = -rr * 0.6; y <= rr * 0.6; y++)
            for (let x = -rr * 1.3; x <= rr * 1.3; x++) {
              const q =
                (x / (rr * 1.3)) ** 2 + (y / (rr * 0.6)) ** 2 + (hash(Math.round(cx + x) >> 1, Math.round(cy + y), 1651) - 0.5) * 0.4;
              if (q > 1) continue;
              const s0 = 0.5 - (y / (rr * 0.6)) * 0.55 - (x / (rr * 1.3)) * 0.2 - (q > 0.75 ? 0.3 : 0);
              S.put(cx + x, cy + y, WPAD[s0 > 0.75 ? 3 : s0 > 0.4 ? 2 : s0 > 0.05 ? 1 : 0]);
            }
        }
      return inked(S, [14, 24, 14]).done();
    });
    return { cv: variants[0], variants, fw: 16 };
  })();
  P.wyrmfir = (() => {
    const variants = [0, 1].map((v) => {
      const w = 44,
        h = 84 + v * 8,
        S = sprite(w, h),
        G = [
          [10, 38, 26],
          [20, 66, 38],
          [34, 96, 48],
          [56, 126, 58],
          [96, 160, 72],
        ],
        cx = 22;
      S.rect(cx - 2, h - 10, 5, 10, WBARK[1]);
      S.rect(cx - 2, h - 10, 2, 10, WBARK[3]);
      for (let k = 0; k < 6; k++) {
        const top = 2 + (k * (h - 18)) / 6.5,
          bot = top + 20 + k * 2,
          half = 6 + k * 3.2;
        for (let y = Math.floor(top); y < bot; y++) {
          const t = (y - top) / (bot - top),
            hw = half * t + 1 + Math.sin(y * 1.7 + k) * 1.2;
          for (let x = Math.round(cx - hw); x <= cx + hw; x++) {
            const s = (x - cx) / Math.max(1, hw);
            S.put(x, y, t > 0.88 ? G[0] : s < -0.4 ? G[3] : s > 0.45 ? G[1] : hash(x, y >> 1, 1660 + v) < 0.25 ? G[4] : G[2]);
          }
        }
      }
      return inked(S, [14, 26, 18]).done();
    });
    return { cv: variants[0], variants, fw: 14 };
  })();
  const roundTree = (L, seed) =>
    [0, 1].map((v) => {
      const w = 60,
        h = 82,
        S = sprite(w, h),
        cx = 30;
      for (let y = 46; y < h - 2; y++) {
        const half = 4 + Math.max(0, (y - (h - 12)) * 0.6);
        for (let x = Math.round(cx - half); x <= cx + half; x++)
          S.put(x, y, x < cx - half + 2 ? WBARK[3] : x > cx + half - 2 ? WBARK[0] : WBARK[2]);
      }
      const cl = [];
      for (let k = 0; k < 30; k++) {
        const a = hash(k, v, seed) * TAU,
          rr = Math.sqrt(hash(k, v, seed + 4)) * 17;
        cl.push([cx + Math.cos(a) * rr * 1.1, 28 + Math.sin(a) * rr * 0.85, 7 + hash(k, v, seed + 5) * 3.5]);
      }
      cl.sort((a, b) => a[1] - b[1]); // (leaf clumps, each lit on its own, the lower ones over the upper)
      for (const [bx, by, r] of cl)
        for (let y = -r; y <= r; y++)
          for (let x = -r; x <= r; x++) {
            const q = (x * x + y * y) / (r * r) + (hash(Math.round(bx + x), Math.round(by + y) >> 1, seed + 1) - 0.5) * 0.35;
            if (q > 1) continue;
            const s0 = 0.55 - ((x * 0.5 + y * 0.8) / r) * 0.6 - ((bx - cx) * 0.4 + (by - 30) * 0.6) / 40 - (q > 0.8 ? 0.35 : 0);
            S.put(bx + x, by + y, L[s0 > 0.8 ? 4 : s0 > 0.5 ? 3 : s0 > 0.2 ? 2 : s0 > -0.15 ? 1 : 0]);
          }
      for (let i = 0; i < 34; i++) {
        const x = 6 + hash(i, v, seed + 2) * 48,
          y = 10 + hash(i, v, seed + 3) * 36;
        if (S.has(x, y) && S.has(x, y + 2)) {
          S.put(x, y, L[4]);
          S.put(x + 1, y + 1, L[1]);
        }
      } // (leaf clusters)
      return inked(S, [22, 26, 12]).done();
    });
  P.wyrmround = (() => {
    const variants = roundTree(
      [
        [18, 50, 18],
        [34, 90, 28],
        [60, 130, 36],
        [96, 168, 50],
        [150, 204, 76],
      ],
      1670,
    );
    return { cv: variants[0], variants, fw: 16 };
  })();
  P.wyrmgold = (() => {
    const variants = roundTree(
      [
        [120, 70, 10],
        [180, 124, 20],
        [222, 172, 36],
        [246, 210, 64],
        [255, 240, 140],
      ],
      1680,
    );
    return { cv: variants[0], variants, fw: 16 };
  })();
  // ---- Breakstone Quarry (Gemini's blind Fighting design, 2026-11-28): the dojo, bag frames, stone lanterns, wooden posts, stone stacks, monks, maples
  const BST = [
      [66, 62, 58],
      [112, 108, 100],
      [148, 144, 134],
      [182, 178, 166],
      [214, 210, 198],
    ],
    BWD = [
      [46, 26, 14],
      [92, 56, 30],
      [132, 86, 48],
      [170, 120, 72],
      [204, 160, 104],
    ]; // (old grey stone, warm wood)
  P.dojo = (() => {
    const w = 204,
      h = 104,
      S = sprite(w, h),
      RF = [
        [54, 22, 18],
        [92, 38, 30],
        [124, 54, 42],
        [152, 74, 56],
        [184, 104, 80],
      ],
      PAP = [
        [196, 188, 168],
        [226, 220, 202],
        [240, 236, 222],
      ];
    const base = h - 18,
      deck = base - 8,
      eave = 46,
      x0 = 12,
      x1 = w - 12,
      cx = w / 2;
    for (let y = base; y < h - 2; y++)
      for (let x = x0 - 2; x < x1 + 2; x++) {
        const ry = y - base,
          row = Math.floor(ry / 5),
          sx = x + (row & 1) * 7,
          hb = hash(Math.floor(sx / 14), row, 1801);
        S.put(x, y, ry === 0 ? BST[4] : ry % 5 === 4 || sx % 14 === 0 ? BST[0] : hb < 0.3 ? BST[1] : hb < 0.75 ? BST[2] : BST[3]);
      } // the stone footing
    for (let y = deck; y < base; y++)
      for (let x = x0 - 4; x < x1 + 4; x++) S.put(x, y, y === deck ? BWD[4] : y === base - 1 ? BWD[0] : x % 12 === 0 ? BWD[1] : BWD[3]); // the porch deck's edge
    for (let y = eave; y < deck; y++)
      for (let x = x0 + 6; x < x1 - 6; x++) {
        const lx = x - x0 - 6,
          post = lx % 30 < 4,
          beam = y - eave < 4 || y > deck - 5; // white paper walls between dark posts
        S.put(
          x,
          y,
          post || beam ? (post && lx % 30 === 0 ? BWD[0] : BWD[1 + ((y >> 2) & 1)]) : PAP[y - eave < 8 ? 0 : (x + y) % 9 === 0 ? 1 : 2],
        );
      }
    S.rect(cx - 16, eave + 6, 32, deck - eave - 6, BWD[0]);
    S.rect(cx - 14, eave + 8, 28, deck - eave - 8, [34, 22, 16]);
    S.rect(cx - 1, eave + 8, 2, deck - eave - 8, BWD[1]); // the doorway, open dark
    for (const bx of [x0 + 20, x0 + 40, x1 - 54, x1 - 34]) {
      S.rect(bx, eave + 4, 14, 22, BWD[0]);
      S.rect(bx + 1, eave + 5, 12, 20, [244, 240, 228]);
      S.rect(bx + 1, eave + 5, 12, 2, [200, 192, 172]); // hanging banners, a grey ring on each
      for (let a = 0; a < TAU; a += 0.15) S.put(bx + 7 + Math.cos(a) * 4, eave + 15 + Math.sin(a) * 4, [150, 146, 136]);
    }
    for (const [ra, rb] of [
      [x0 - 2, cx - 26],
      [cx + 36, x1 + 2],
    ]) {
      for (let x = ra; x < rb; x++) {
        S.put(x, deck - 14, BWD[0]);
        S.put(x, deck - 13, BWD[3]);
        S.put(x, deck - 12, BWD[1]);
        S.put(x, deck - 7, BWD[2]);
        S.put(x, deck - 6, BWD[1]);
      } // the porch railings
      for (let x = ra; x < rb; x += 9) {
        S.rect(x, deck - 15, 3, 15, BWD[1]);
        S.rect(x, deck - 15, 1, 15, BWD[3]);
      }
    }
    for (let k = 0; k < 8; k++) {
      const sy = deck + k * 3,
        sx = cx + 2 - k,
        sw = 36 + k * 2;
      S.rect(sx, sy, sw, 3, k % 2 ? BST[2] : BST[4]);
      S.rect(sx, sy + 2, sw, 1, BST[0]);
    }
    S.rect(cx - 6, deck, 2, h - 2 - deck, BST[0]);
    S.rect(cx + 38 + 2, deck, 2, h - 2 - deck, BST[0]); // the stone steps from the door down over the footing onto the path
    // the roof: dark red-brown tiles, hipped, its eaves flaring out and curling up at the corners, a curved gable over the door
    const tiles = (x, y, y0, xa, xb) => {
      const sc = (y - y0) % 5,
        rib = (x + Math.floor((y - y0) / 5) * 0) % 6;
      let c = sc === 4 ? RF[0] : rib === 0 ? RF[1] : rib < 3 ? RF[3] : RF[2];
      if (x - xa < 3) c = RF[4];
      else if (xb - x <= 3) c = RF[0];
      if (smooth(x, y, 7, 1802) > 0.76) c = mix(c, [110, 96, 70], 0.25);
      return c;
    };
    for (let y = 2; y < eave + 6; y++) {
      const t = (y - 2) / (eave + 4),
        half = 58 + t * 36 + t ** 5 * 8,
        xa = Math.round(cx - half),
        xb = Math.round(cx + half);
      for (let x = xa; x < xb; x++) S.put(x, y, y >= eave + 3 ? RF[y === eave + 5 ? 0 : 1] : tiles(x, y, 2, xa, xb));
    }
    for (const dir of [-1, 1])
      for (let i = 0; i < 8; i++) {
        const x = cx + dir * (98 - i * 0.3),
          y = eave + 5 - i * (i < 3 ? 0.7 : 1.5);
        S.put(x, y, RF[4]);
        S.put(x - dir, y + 1, RF[1]);
      } // the curled corners
    for (let x = cx - 58; x < cx + 58; x++) for (let y = 0; y < 4; y++) S.put(x, y, y === 0 ? RF[4] : y === 3 ? RF[0] : RF[1]);
    for (const dir of [-1, 1]) S.rect(cx + dir * 58 - 2, -1, 5, 5, RF[3]); // the ridge
    for (let y = 22; y < eave + 8; y++) {
      const half = 24 + Math.sin((Math.min(1, (y - 22) / 26) * Math.PI) / 2) * 8;
      for (let x = Math.round(cx - half); x <= cx + half; x++) {
        const d = half - Math.abs(x - cx);
        S.put(
          x,
          y,
          y >= eave + 5 ? RF[0] : d < 2 ? RF[4] : y < 30 && d > 6 ? BWD[2 + ((x >> 2) & 1)] : tiles(x, y, 22, cx - half, cx + half),
        );
      }
    } // (the curved gable over the door, wood under its peak)
    return { cv: inked(S, [30, 16, 12]).done(), fw: 190 };
  })();
  const bagframe = (w) => {
    const h = 62,
      S = sprite(w, h),
      BAG = [
        [110, 80, 44],
        [170, 134, 86],
        [204, 170, 116],
        [230, 204, 152],
      ];
    for (const px of [2, w - 8]) {
      S.rect(px, 6, 6, h - 6, BWD[1]);
      S.rect(px, 6, 2, h - 6, BWD[3]);
      S.rect(px + 5, 6, 1, h - 6, BWD[0]);
    } // the posts
    S.rect(0, 4, w, 6, BWD[2]);
    S.rect(0, 4, w, 1, BWD[4]);
    S.rect(0, 9, w, 1, BWD[0]); // the beam
    for (const bx of [Math.round(w * 0.33), Math.round(w * 0.68)]) {
      for (let y = 10; y < 16; y++) S.put(bx, y, y & 1 ? [150, 150, 150] : [90, 90, 96]); // a chain, the bag
      for (let y = 16; y < 46; y++)
        for (let x = bx - 5; x <= bx + 5; x++) {
          const dx = x - bx,
            half = y < 18 ? [2, 3][y - 16] : y > 43 ? [3, 2][y - 44] : 4;
          if (Math.abs(dx) > half) continue;
          S.put(x, y, y === 20 || y === 40 ? BAG[0] : dx < -2 ? BAG[3] : dx > 2 ? BAG[1] : (x + y) % 7 === 0 ? BAG[1] : BAG[2]);
        }
    }
    return { cv: inked(S, [30, 18, 10]).done(), fw: w - 4 };
  };
  P.bagframe = bagframe(64);
  P.bagframe3 = bagframe(50);
  P.brklantern = (() => {
    const w = 22,
      h = 40,
      S = sprite(w, h),
      G = BST;
    S.rect(3, h - 5, 16, 5, G[2]);
    S.rect(3, h - 5, 16, 1, G[4]);
    S.rect(8, h - 15, 6, 10, G[2]);
    S.rect(8, h - 15, 2, 10, G[3]);
    S.rect(5, h - 17, 12, 2, G[3]);
    S.rect(5, h - 27, 12, 10, G[2]);
    S.rect(8, h - 25, 6, 6, [40, 34, 30]);
    S.rect(5, h - 27, 2, 10, G[3]);
    for (let y = 0; y < 5; y++) {
      const half = 6 + y * 1.3;
      for (let x = Math.round(11 - half); x <= Math.round(11 + half); x++)
        S.put(x, h - 32 + y, y === 0 ? G[4] : y === 4 ? G[0] : x < 11 ? G[3] : G[2]);
    }
    S.rect(9, h - 36, 4, 4, G[2]);
    S.rect(10, h - 38, 2, 2, G[4]);
    return { cv: inked(S, [36, 32, 28]).done(), fw: 12 };
  })();
  P.wingpost = (() => {
    const variants = [0, 1].map((v) => {
      const w = 14,
        h = 30 + v * 4,
        S = sprite(w, h);
      for (let y = 2; y < h; y++)
        for (let x = 3; x < 11; x++) S.put(x, y, x < 5 ? BWD[4] : x > 8 ? BWD[1] : (y + x * 3) % 11 === 0 ? BWD[1] : BWD[3]);
      for (let x = 4; x < 10; x++) {
        S.put(x, 1, BWD[3]);
        S.put(x, 2, x < 7 ? [214, 180, 130] : BWD[3]);
      }
      S.rect(3, h - 2, 8, 2, BWD[0]);
      for (const [ay, dir] of [
        [10, -1],
        [10, 1],
        [18, -1],
      ])
        for (let i = 0; i < 3; i++) {
          S.put(dir < 0 ? 2 - i : 11 + i, ay + (i >> 1), BWD[3]);
          S.put(dir < 0 ? 2 - i : 11 + i, ay + 1 + (i >> 1), BWD[0]);
        } // (Gemini's training dummies: stub arms)
      return inked(S, [30, 18, 10]).done();
    });
    return { cv: variants[0], variants, fw: 6 };
  })();
  P.cairn = (() => {
    const variants = [0, 1].map((v) => {
      const w = 24,
        h = 36,
        S = sprite(w, h);
      let y = h - 1;
      for (let k = 0; k < 3 + v; k++) {
        const rw = 8 - k * 1.2 + hash(k, v, 1803) * 2,
          rh = 3.5 + hash(k, v, 1804) * 1.5,
          cx = 12 + (hash(k, v, 1805) - 0.5) * 3;
        for (let yy = 0; yy < rh * 2; yy++)
          for (let x = Math.floor(cx - rw); x <= cx + rw; x++) {
            const dx = (x + 0.5 - cx) / rw,
              dy = (yy - rh) / rh;
            if (dx * dx + dy * dy > 1) continue;
            S.put(x, y - yy, lit(BST, dx * rw, dy * rh, rw));
          }
        y -= rh * 2 - 2;
      }
      return inked(S, [34, 32, 30]).done();
    });
    return { cv: variants[0], variants, fw: 14 };
  })();
  P.crackrock = (() => {
    const w = 34,
      h = 30,
      S = sprite(w, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const dx = (x + 0.5 - 17) / 16,
          dy = (y + 0.5 - 16) / 14;
        if (dx * dx + dy * dy > 1) continue;
        let c = lit(BST, dx * 16, dy * 14, 15);
        if (Math.abs(x - 17 - Math.sin(y * 0.6) * 2) < 0.8 && y > 3) c = BST[0];
        if (Math.abs(y - 15 - (x - 17) * 0.4) < 0.7 && x > 17) c = BST[0];
        if (y > 25) c = mix(c, BST[0], 0.4);
        S.put(x, y, c);
      }
    return { cv: inked(S, [34, 32, 30]).done(), fw: 26 };
  })();
  const seated = (S, cx, by, robe, sk = [206, 150, 108]) => {
    // a figure sitting cross-legged, hands in its lap
    for (let y = by - 4; y < by; y++)
      for (let x = cx - 8; x <= cx + 8; x++)
        if (((x - cx) / 8.5) ** 2 + ((y - by + 2) / 3) ** 2 <= 1) S.put(x, y, robe[y === by - 1 ? 0 : 1]); // the legs
    for (let y = by - 14; y < by - 3; y++)
      for (let x = cx - 5; x <= cx + 5; x++) {
        const half = 3 + (y - by + 14) * 0.25;
        if (Math.abs(x - cx) > half) continue;
        S.put(x, y, x < cx - 1 ? robe[3] : x > cx + 2 ? robe[1] : robe[2]);
      }
    S.rect(cx - 2, by - 6, 5, 2, sk);
    for (let y = by - 21; y < by - 14; y++)
      for (let x = cx - 3; x <= cx + 3; x++)
        if (((x - cx) / 3.4) ** 2 + ((y - by + 17.5) / 3.6) ** 2 <= 1)
          S.put(x, y, y < by - 18 ? [40, 28, 20] : x < cx ? mix(sk, [255, 230, 200], 0.3) : sk);
    S.put(cx - 1, by - 17, [30, 20, 16]);
    S.put(cx + 1, by - 17, [30, 20, 16]);
  };
  P.monkrock = (() => {
    const variants = [
      [
        [40, 70, 40],
        [70, 110, 64],
        [96, 140, 84],
        [130, 170, 110],
      ],
      [
        [44, 50, 70],
        [76, 84, 108],
        [104, 112, 136],
        [140, 148, 170],
      ],
    ].map((robe, v) => {
      const w = 40,
        h = 42,
        S = sprite(w, h);
      for (let y = h - 18; y < h; y++)
        for (let x = 0; x < w; x++) {
          const dx = (x + 0.5 - 20) / 19.5,
            top = dx * dx + ((y + 0.5 - (h - 13)) / 5) ** 2 <= 1,
            side = Math.abs(dx) <= 0.97 && y >= h - 13 && y < h - 1 - Math.abs(dx) * 3;
          if (!top && !side) continue;
          S.put(x, y, top ? (dx < 0 ? BST[4] : BST[3]) : y > h - 4 ? BST[0] : dx < -0.4 ? BST[3] : dx > 0.5 ? BST[1] : BST[2]);
        } // a low boulder, its top flat
      seated(S, 20, h - 13, robe);
      return inked(S, [30, 30, 30]).done();
    });
    return { cv: variants[0], variants, fw: 30 };
  })();
  P.monk = (() => {
    const S = sprite(22, 24);
    seated(S, 11, 23, [
      [44, 50, 70],
      [76, 84, 108],
      [104, 112, 136],
      [140, 148, 170],
    ]);
    return { cv: inked(S, [30, 30, 30]).done(), fw: 12 };
  })();
  const trainee = (GI) => {
    const S = sprite(26, 34),
      sk = [214, 160, 116],
      cx = 12; // a student in a gi, throwing a punch to the right
    for (const [lx, d] of [
      [cx - 4, -1],
      [cx + 2, 1],
    ])
      for (let y = 22; y < 33; y++) S.rect(lx + d * Math.floor((y - 22) / 4), y, 4, 1, y > 30 ? [60, 40, 30] : GI[d < 0 ? 3 : 1]);
    for (let y = 12; y < 23; y++)
      for (let x = cx - 5; x <= cx + 5; x++)
        S.put(x, y, y === 19 || y === 20 ? [30, 26, 24] : x < cx - 2 ? GI[3] : x > cx + 2 ? GI[1] : GI[2]); // the jacket, a black belt
    for (let x = cx + 5; x < cx + 13; x++) {
      S.put(x, 14, GI[2]);
      S.put(x, 15, GI[1]);
    }
    S.rect(cx + 12, 13, 3, 3, sk);
    S.rect(cx - 7, 15, 3, 4, GI[2]); // the punch, the guard
    for (let y = 2; y < 12; y++)
      for (let x = cx - 4; x <= cx + 4; x++)
        if (((x - cx) / 4.4) ** 2 + ((y - 7) / 5.2) ** 2 <= 1)
          S.put(x, y, y < 6 ? [96, 60, 32] : x > cx ? sk : mix(sk, [255, 230, 200], 0.3));
    S.put(cx + 2, 8, [30, 20, 16]);
    return { cv: inked(S, [30, 26, 24]).done(), fw: 12 };
  };
  P.trainee = trainee([
    [150, 150, 150],
    [206, 204, 196],
    [236, 234, 226],
    [252, 252, 248],
  ]);
  P.traineer = trainee([
    [90, 20, 18],
    [150, 36, 30],
    [190, 56, 42],
    [220, 92, 70],
  ]);
  P.brkmaple = (() => {
    const variants = roundTree(
      [
        [96, 30, 10],
        [160, 54, 16],
        [206, 86, 26],
        [236, 128, 44],
        [252, 180, 90],
      ],
      1810,
    );
    return { cv: variants[0], variants, fw: 16 };
  })();
  P.brkfir = (() => {
    const variants = [0, 1].map((v) => {
      const w = 38,
        h = 62 + v * 6,
        S = sprite(w, h),
        G = [
          [10, 38, 26],
          [20, 66, 38],
          [34, 96, 48],
          [56, 126, 58],
          [96, 160, 72],
        ],
        cx = 19; // (a smaller fir for the quarry's lower edge)
      S.rect(cx - 2, h - 8, 5, 8, WBARK[1]);
      S.rect(cx - 2, h - 8, 2, 8, WBARK[3]);
      for (let k = 0; k < 5; k++) {
        const top = 2 + (k * (h - 14)) / 5.5,
          bot = top + 16 + k * 2,
          half = 5 + k * 3;
        for (let y = Math.floor(top); y < bot; y++) {
          const t = (y - top) / (bot - top),
            hw = half * t + 1 + Math.sin(y * 1.7 + k) * 1.2;
          for (let x = Math.round(cx - hw); x <= cx + hw; x++) {
            const s0 = (x - cx) / Math.max(1, hw);
            S.put(x, y, t > 0.88 ? G[0] : s0 < -0.4 ? G[3] : s0 > 0.45 ? G[1] : hash(x, y >> 1, 1860 + v) < 0.25 ? G[4] : G[2]);
          }
        }
      }
      return inked(S, [14, 26, 18]).done();
    });
    return { cv: variants[0], variants, fw: 12 };
  })();
  P.brkboulder = (() => {
    const w = 30,
      h = 24,
      S = sprite(w, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const dx = (x + 0.5 - 15) / 14,
          dy = (y + 0.5 - 13) / 11;
        if (dx * dx + dy * dy + (hash(x >> 2, y >> 2, 1863) - 0.5) * 0.2 > 1) continue;
        let c = lit(BST, dx * 14, dy * 11, 12);
        if (y > h - 5) c = mix(c, [220, 244, 250], 0.5);
        if (hash(x >> 2, y >> 2, 1862) < 0.12 && dy < 0) c = mix(c, [96, 130, 44], 0.5);
        S.put(x, y, c);
      }
    return { cv: inked(S, [34, 32, 30]).done(), fw: 22 };
  })();
  P.brkred = (() => {
    const variants = roundTree(
      [
        [80, 14, 10],
        [140, 30, 18],
        [190, 50, 26],
        [226, 88, 40],
        [246, 140, 70],
      ],
      1812,
    );
    return { cv: variants[0], variants, fw: 16 };
  })();
  // ---- Mirrormere (Gemini's blind Psychic design, 2026-11-28): the domed observatory, birch trees in lilac, blue and rose, amethyst
  // crystals, crystal lamps, the sage on his plinth, planters, desks, a bench, standing crystals in rings, floating mossy rocks
  const MST = [
      [132, 122, 140],
      [184, 176, 188],
      [214, 208, 216],
      [236, 232, 236],
      [252, 250, 250],
    ],
    MPU = [
      [46, 26, 84],
      [76, 46, 128],
      [104, 70, 164],
      [134, 100, 196],
      [170, 140, 222],
    ],
    MGOLD = [
      [120, 84, 24],
      [184, 136, 44],
      [226, 186, 76],
      [250, 226, 140],
    ];
  P.mmtemple = (() => {
    const w = 138,
      h = 122,
      S = sprite(w, h),
      cx = 70,
      GL2 = [
        [70, 40, 120],
        [150, 90, 210],
        [210, 160, 250],
        [250, 220, 255],
      ],
      FLR = [
        [150, 142, 156],
        [196, 190, 200],
        [222, 218, 226],
      ];
    // (Gemini's observatory: an octagonal stone platform, open colonnades under two purple hipped wings, a round front drum with stained glass, a ribbed purple dome, gold armillary spires)
    for (let y = 92; y < 120; y++) {
      const t = y - 92,
        cut = Math.max(0, 10 - t) * 0.9 + Math.max(0, t - 22) * 1.2;
      for (let x = Math.round(2 + cut); x <= w - 3 - cut; x++)
        S.put(
          x,
          y,
          y >= 106
            ? y === 106
              ? MST[4]
              : y === 119
                ? MST[0]
                : (x + (y >> 2) * 7) % 16 === 0
                  ? MST[1]
                  : y < 110
                    ? MST[3]
                    : MST[2]
            : y === 92
              ? MST[3]
              : hash(x >> 3, y >> 2, 1925) < 0.3
                ? FLR[1]
                : FLR[2],
        );
    } // the octagonal platform, its stone front face (blind round 7: a plinth)
    for (let y = 70; y < 96; y++)
      for (let x = 4; x < w - 4; x++)
        if (x < 34 || x > 105) S.put(x, y, y < 76 ? [86, 66, 120] : mix([112, 92, 150], [176, 164, 204], (y - 76) / 20)); // the shade inside the colonnades
    for (const px of [6, 21, 113, 128]) {
      S.rect(px - 2, 69, 7, 3, MST[4]);
      S.rect(px - 1, 72, 5, 21, MST[3]);
      S.rect(px - 1, 72, 1, 21, MST[4]);
      S.rect(px + 3, 72, 1, 21, MST[1]);
      S.rect(px - 2, 92, 7, 3, MST[2]);
    } // the columns
    for (const dir of [-1, 1]) {
      for (let y = 44; y < 72; y++) {
        const t = (y - 44) / 28,
          xo = dir < 0 ? 2 : w - 3,
          xi = dir < 0 ? 46 : w - 47,
          top = 10 - t * 10,
          x0 = dir < 0 ? Math.round(xo + top) : xi,
          x1 = dir < 0 ? xi : Math.round(xo - top),
          row = Math.floor((y - 44) / 5);
        for (let x = x0; x <= x1; x++) {
          const lx = x - x0,
            sc = (y - 44) % 5;
          S.put(
            x,
            y,
            y >= 69
              ? MPU[0]
              : y >= 67
                ? MPU[2]
                : sc === 4
                  ? MPU[1]
                  : (lx + (row & 1) * 3) % 7 === 0
                    ? MPU[1]
                    : lx < 2 && dir < 0
                      ? MPU[4]
                      : y < 47
                        ? MPU[4]
                        : MPU[3],
          );
        }
      }
      for (let i = 0; i < 6; i++) {
        S.put(dir < 0 ? 1 - i * 0.5 : w - 2 + i * 0.5, 69 - i, MPU[4]);
        S.put(dir < 0 ? 2 - i * 0.5 : w - 3 + i * 0.5, 70 - i, MPU[1]);
      } // (the eaves curl up at the corners)
      const sx = dir < 0 ? 13 : w - 14;
      for (let y = 6; y < 40; y++) S.rect(sx, y, 2, 1, MGOLD[y < 12 ? 3 : 2]);
      for (let y = 30; y < 40; y++) {
        const hw = (y - 30) * 0.35 + 1;
        for (let x = Math.round(sx - hw); x <= sx + 1 + hw; x++) S.put(x, y, x <= sx ? MGOLD[3] : MGOLD[1]);
      }
      for (let a = 0; a < TAU; a += 0.08) S.put(sx + 1 + Math.cos(a) * 9, 20 + Math.sin(a) * 4, MGOLD[Math.sin(a) < 0 ? 3 : 1]);
    } // the gold spires and their rings
    // the dome: purple tiles, white ribs, a white rim ring round its foot, a lantern and the gold armillary on top
    for (let y = 16; y < 68; y++)
      for (let x = cx - 34; x <= cx + 34; x++) {
        const dx = (x + 0.5 - cx) / 33,
          dy = (y + 0.5 - 66) / 50;
        if (dx * dx + dy * dy > 1 || dy > 0) continue;
        const lat = Math.sqrt(Math.max(0.0001, 1 - dy * dy)),
          u = Math.asin(Math.max(-1, Math.min(1, dx / lat))),
          rib = Math.abs(Math.sin(u * 2.4)) < 0.1 && Math.abs(u) < 1.3 && Math.abs(u) > 0.3,
          row = Math.floor((y - 16) / 5);
        S.put(
          x,
          y,
          rib
            ? dx < 0
              ? MST[4]
              : MST[2]
            : (y - 16) % 5 === 4
              ? MPU[1]
              : (Math.round(u * 18) + row) % 2 === 0 && x % 3 === 0
                ? MPU[2]
                : dx < -0.45
                  ? MPU[4]
                  : dx > 0.5
                    ? MPU[1]
                    : dy < -0.85
                      ? MPU[4]
                      : MPU[3],
        );
      }
    for (let y = 16; y < 66; y++)
      for (let x = cx - 35; x <= cx + 35; x++) {
        const q = ((x + 0.5 - cx) / 33) ** 2 + ((y + 0.5 - 66) / 50) ** 2;
        if (q > 1 && q < 1.09 && y < 64) S.put(x, y, MPU[0]);
      } // (a dark line round the dome, apart from the wings)
    for (let y = 58; y < 76; y++)
      for (let x = cx - 38; x <= cx + 38; x++) {
        const q = ((x + 0.5 - cx) / 38) ** 2 + ((y + 0.5 - 66) / 9) ** 2,
          qi = ((x + 0.5 - cx) / 31) ** 2 + ((y + 0.5 - 64) / 6) ** 2;
        if (q > 1 || (qi < 1 && y < 66)) continue;
        S.put(x, y, y < 64 ? MST[4] : y > 72 ? MST[1] : MST[3]);
      } // the rim
    S.rect(cx - 6, 10, 13, 8, MST[3]);
    S.rect(cx - 6, 10, 3, 8, MST[4]);
    S.rect(cx + 4, 10, 3, 8, MST[1]);
    S.rect(cx - 7, 9, 15, 2, MST[4]);
    S.rect(cx - 1, 0, 3, 10, MGOLD[2]);
    for (let a = 0; a < TAU; a += 0.06) {
      S.put(cx + Math.cos(a) * 9, 5 + Math.sin(a) * 3, MGOLD[Math.sin(a) < 0 ? 3 : 1]);
      S.put(cx + 1 + Math.cos(a) * 3.5, 5 + Math.sin(a) * 6, MGOLD[2]);
    }
    // the round front drum: white stone, columns, three arched windows of violet glass with a gold-ringed rosette
    for (let y = 72; y < 120; y++)
      for (let x = cx - 38; x <= cx + 38; x++) {
        const dx = (x + 0.5 - cx) / 38,
          bot = 104 + Math.sqrt(Math.max(0, 1 - dx * dx)) * 6;
        if (y > bot) continue;
        const sh = dx < -0.55 ? 4 : dx < 0.1 ? 3 : dx < 0.6 ? 2 : 1;
        S.put(x, y, y > bot - 4 ? (y > bot - 1 ? MST[0] : MST[sh - 1 < 1 ? 1 : sh - 1]) : y < 78 ? (y < 74 ? MST[4] : MST[2]) : MST[sh]);
      }
    for (const cxx of [-33, -18, 18, 33]) {
      const xx = cx + cxx;
      S.rect(xx - 2, 78, 5, 26, MST[4]);
      S.rect(xx + 2, 78, 1, 26, MST[1]);
      S.rect(xx - 3, 101, 7, 3, MST[3]);
    }
    for (const [wx, ww] of [
      [-26, 4],
      [0, 8],
      [26, 4],
    ])
      for (let y = 80; y < 102; y++)
        for (let x = cx + wx - ww; x <= cx + wx + ww; x++) {
          const ay = y - 80,
            ax = Math.abs(x + 0.5 - cx - wx);
          if (ay < ww && ax * ax + (ww - ay) ** 2 > ww * ww) continue;
          const edge = ax > ww - 1 || (ay < ww && ax * ax + (ww - ay) ** 2 > (ww - 1.2) ** 2) || y === 101;
          S.put(x, y, edge ? MST[0] : ax < 0.6 || (y - 80) % 7 === 0 ? MPU[0] : y < 86 ? GL2[2] : (x + y) % 6 === 0 ? GL2[3] : GL2[1]);
        }
    for (let a = 0; a < TAU; a += 0.05) {
      const rr = 4.5 * Math.abs(Math.cos(a * 3));
      S.put(cx + Math.cos(a) * rr, 92 + Math.sin(a) * rr, MGOLD[2]);
    }
    S.put(cx, 92, MGOLD[3]); // (a gold six-petal rosette)
    for (let k = 0; k < 4; k++) S.rect(cx - 11 + k, 108 + k * 3, 23 - k * 2, 3, k % 2 ? MST[2] : MST[4]); // the steps from the door down the platform
    return { cv: inked(S, [44, 28, 70]).done(), fw: 126 };
  })();
  const mmTree = (L, seed) =>
    [0, 1].map((v) => {
      const w = 74,
        h = 96,
        S = sprite(w, h),
        cx = 37,
        BB = [
          [70, 64, 80],
          [170, 164, 176],
          [218, 214, 222],
          [244, 242, 246],
        ]; // (a white birch trunk, dark marks across it, a big round crown)
      for (let y = 50; y < h - 2; y++) {
        const half = 4 + Math.max(0, (y - (h - 12)) * 0.7);
        for (let x = Math.round(cx - half); x <= cx + half; x++)
          S.put(
            x,
            y,
            hash(x >> 1, y >> 1, seed + 9) < 0.12 || (y + (x >> 2)) % 9 === 0
              ? BB[0]
              : x < cx - half + 2
                ? BB[3]
                : x > cx + half - 2
                  ? BB[1]
                  : BB[2],
          );
      }
      for (const [ex, ey, a] of [
        [cx - 2, 60, 2.4],
        [cx + 2, 56, 0.7],
      ])
        for (let i = 0; i < 12; i++) S.rect(ex + Math.cos(a) * i, ey - Math.sin(a) * i, 3, 2, BB[i < 6 ? 2 : 1]); // two limbs into the crown
      const cl = [];
      for (let k = 0; k < 40; k++) {
        const a = hash(k, v, seed) * TAU,
          rr = Math.sqrt(hash(k, v, seed + 4)) * 23;
        cl.push([cx + Math.cos(a) * rr * 1.1, 32 + Math.sin(a) * rr * 0.8, 8 + hash(k, v, seed + 5) * 4]);
      }
      cl.sort((a, b) => a[1] - b[1]);
      for (const [bx, by, r] of cl)
        for (let y = -r; y <= r; y++)
          for (let x = -r; x <= r; x++) {
            const q = (x * x + y * y) / (r * r) + (hash(Math.round(bx + x), Math.round(by + y) >> 1, seed + 1) - 0.5) * 0.35;
            if (q > 1) continue;
            const s0 = 0.55 - ((x * 0.5 + y * 0.8) / r) * 0.6 - ((bx - cx) * 0.4 + (by - 34) * 0.6) / 50 - (q > 0.8 ? 0.35 : 0);
            S.put(bx + x, by + y, L[s0 > 0.8 ? 4 : s0 > 0.5 ? 3 : s0 > 0.2 ? 2 : s0 > -0.15 ? 1 : 0]);
          }
      for (let i = 0; i < 60; i++) {
        const x = 8 + hash(i, v, seed + 2) * 58,
          y = 8 + hash(i, v, seed + 3) * 44;
        if (S.has(x, y) && S.has(x, y + 2)) {
          S.put(x, y, L[4]);
          S.put(x + 1, y, L[3]);
          S.put(x, y + 1, L[1]);
        }
      } // (leaf clusters)
      return inked(S, [36, 20, 52]).done();
    });
  for (const [k, L, sd] of [
    [
      'mmtreer',
      [
        [96, 24, 64],
        [150, 48, 96],
        [196, 84, 126],
        [226, 128, 156],
        [248, 184, 200],
      ],
      1930,
    ],
    [
      'mmtreel',
      [
        [60, 40, 120],
        [100, 76, 176],
        [142, 116, 214],
        [178, 156, 236],
        [220, 206, 250],
      ],
      1940,
    ],
    [
      'mmtreeb',
      [
        [22, 26, 80],
        [40, 54, 132],
        [64, 88, 180],
        [98, 128, 210],
        [156, 184, 238],
      ],
      1950,
    ],
    [
      'mmtreep',
      [
        [90, 30, 110],
        [140, 60, 160],
        [186, 100, 200],
        [214, 144, 226],
        [240, 196, 244],
      ],
      1960,
    ],
  ]) {
    const variants = mmTree(L, sd);
    P[k] = { cv: variants[0], variants, fw: 18 };
  } // (rose, lilac, indigo, magenta crowns)
  P.mmcrystal = (() => {
    const variants = [
      [
        [80, 10, 96],
        [150, 30, 170],
        [204, 70, 214],
        [240, 140, 244],
        [255, 220, 255],
      ],
      [
        [44, 16, 100],
        [88, 40, 170],
        [134, 80, 220],
        [184, 140, 244],
        [236, 216, 255],
      ],
    ].map((K, v) => {
      const w = 30,
        h = 36,
        S = sprite(w, h);
      const shard = (bx, len, lean, half) => {
        for (let i = 0; i < len; i++) {
          const y = h - 3 - i,
            xc = bx + lean * i,
            hw = i > len - half * 2 ? (len - i) / 2 : half;
          for (let x = Math.round(xc - hw); x <= xc + hw; x++) {
            const s0 = (x - xc) / Math.max(1, hw);
            S.put(x, y, s0 < -0.35 ? K[4] : s0 < 0.1 ? K[3] : s0 < 0.6 ? K[2] : K[1]);
          }
        }
      };
      shard(9, 15 + v * 3, -0.3, 3);
      shard(21, 17, 0.28, 3);
      shard(15, 27 - v * 4, 0.02, 4);
      shard(12, 9, -0.6, 2);
      shard(19, 8, 0.6, 2);
      for (let k = 0; k < 6; k++) {
        const x = 8 + hash(k, v, 1931) * 14,
          y = h - 6 - hash(k, v, 1932) * 18;
        if (S.has(x, y)) S.put(x, y, K[4]);
      } // (facets catching the light)
      return inked(S, K[0]).done();
    });
    return { cv: variants[0], variants, fw: 16 };
  })();
  P.mmlamp = (() => {
    const w = 20,
      h = 56,
      S = sprite(w, h),
      IR = [
        [40, 36, 52],
        [76, 70, 92],
        [112, 106, 130],
      ];
    S.rect(6, h - 5, 9, 4, IR[1]);
    S.rect(6, h - 5, 9, 1, IR[2]);
    S.rect(9, 10, 3, h - 14, IR[1]);
    S.rect(9, 10, 1, h - 14, IR[2]);
    S.rect(11, 10, 1, h - 14, IR[0]); // (blind round 3: dark iron posts)
    S.rect(9, 8, 10, 2, IR[1]);
    for (let i = 0; i < 4; i++) S.put(18 - i, 6 + i * 0.5, IR[2]);
    S.rect(16, 10, 1, 3, IR[0]); // the arm, the hook
    for (let y = 13; y < 30; y++) {
      const hw = y < 20 ? (y - 13) * 0.55 : (30 - y) * 0.4;
      for (let x = Math.round(16.5 - hw); x <= 16.5 + hw; x++)
        S.put(x, y, x < 16 ? [255, 210, 250] : x === 16 ? [238, 140, 236] : [190, 80, 200]);
    }
    return { cv: inked(S, [60, 40, 80]).done(), fw: 8 };
  })();
  P.mmsage = (() => {
    const w = 40,
      h = 40,
      S = sprite(w, h);
    for (let y = h - 14; y < h - 2; y++)
      for (let x = 3; x < w - 3; x++)
        S.put(x, y, y === h - 14 ? MST[4] : y < h - 10 ? MST[3] : y === h - 3 ? MST[0] : x < 6 ? MST[3] : x > w - 7 ? MST[1] : MST[2]); // the white plinth
    seated(
      S,
      20,
      h - 13,
      [
        [30, 24, 70],
        [50, 44, 110],
        [70, 64, 140],
        [100, 96, 170],
      ],
      [226, 186, 156],
    );
    S.rect(17, h - 23, 7, 3, [236, 236, 240]); // (a white beard)
    return { cv: inked(S, [40, 30, 60]).done(), fw: 30 };
  })();
  const planter = (w) => {
    const h = 26,
      S = sprite(w, h),
      FL = [
        [150, 90, 220],
        [100, 150, 240],
        [230, 140, 220],
        [120, 200, 240],
      ];
    for (let y = 12; y < h - 2; y++)
      for (let x = 1; x < w - 1; x++)
        S.put(x, y, y === 12 ? MST[4] : y === h - 3 ? MST[0] : x < 3 ? MST[3] : x > w - 4 ? MST[1] : x % 9 === 0 ? MST[1] : MST[2]);
    for (let k = 0; k < w * 1.2; k++) {
      const x = 3 + hash(k, w, 1970) * (w - 6),
        y = 3 + hash(k, w, 1971) * 9;
      S.rect(
        x,
        y,
        2,
        2,
        hash(k, 2, 1972) < 0.4 ? [40, 100, 70] : hash(k, 2, 1972) < 0.55 ? [80, 150, 90] : FL[Math.floor(hash(k, 3, 1973) * 4)],
      );
      S.put(x, y, [250, 240, 250]);
    }
    return { cv: inked(S, [44, 36, 60]).done(), fw: w - 6 };
  };
  P.mmplanter = planter(34);
  P.mmpot = (() => {
    const w = 18,
      h = 26,
      S = sprite(w, h);
    for (let y = 12; y < h - 2; y++) {
      const hw = 7 - (y - 12) * 0.2;
      for (let x = Math.round(9 - hw); x <= 9 + hw; x++) S.put(x, y, y === 12 ? MST[4] : x < 6 ? MST[3] : x > 12 ? MST[1] : MST[2]);
    }
    for (let k = 0; k < 16; k++) {
      const x = 3 + hash(k, 1, 1974) * 12,
        y = 2 + hash(k, 2, 1974) * 10;
      S.rect(
        x,
        y,
        2,
        2,
        hash(k, 3, 1974) < 0.4
          ? [40, 110, 80]
          : [
              [110, 160, 240],
              [180, 130, 230],
              [130, 220, 240],
            ][k % 3],
      );
    }
    return { cv: inked(S, [44, 36, 60]).done(), fw: 12 };
  })();
  P.mmdesk = (() => {
    const w = 32,
      h = 28,
      S = sprite(w, h),
      WD = [
        [70, 46, 34],
        [130, 92, 66],
        [176, 134, 98],
        [208, 170, 128],
      ];
    S.rect(1, 9, 30, 5, WD[3]);
    S.rect(1, 13, 30, 2, WD[1]);
    for (const lx of [3, 26]) {
      S.rect(lx, 15, 3, 11, WD[1]);
      S.rect(lx, 15, 1, 11, WD[2]);
    }
    S.rect(3, 18, 26, 2, WD[1]);
    S.rect(5, 3, 8, 7, [80, 70, 120]);
    S.rect(5, 3, 8, 1, [140, 130, 190]);
    S.rect(6, 5, 7, 2, [236, 230, 210]); // a stack of books
    S.rect(16, 6, 11, 4, [246, 242, 226]);
    S.rect(21, 6, 1, 4, [180, 170, 150]);
    for (let k = 0; k < 4; k++) S.rect(17 + k * 2 + (k > 1 ? 1 : 0), 7, 1, 1, [120, 110, 100]); // an open book
    S.rect(28, 4, 3, 6, [206, 190, 90]);
    S.put(29, 3, [240, 230, 140]); // a little brass bell
    return { cv: inked(S, [44, 30, 26]).done(), fw: 26 };
  })();
  P.mmtopiary = (() => {
    const w = 20,
      h = 34,
      S = sprite(w, h),
      Gn = [
        [24, 70, 40],
        [44, 110, 56],
        [74, 146, 70],
        [120, 186, 96],
        [170, 220, 140],
      ];
    S.rect(5, h - 8, 10, 6, MST[2]);
    S.rect(5, h - 8, 10, 1, MST[4]);
    for (let y = 1; y < h - 8; y++)
      for (let x = 1; x < w - 1; x++) {
        const dx = (x - 10) / 8,
          dy = (y - 14) / 13;
        if (dx * dx + dy * dy > 1) continue;
        S.put(x, y, lit(Gn, dx * 8, dy * 13, 9, (hash(x >> 1, y >> 1, 1975) - 0.5) * 0.4));
      }
    return { cv: inked(S, [20, 40, 30]).done(), fw: 12 };
  })();
  P.mmbench = (() => {
    const w = 32,
      h = 24,
      S = sprite(w, h);
    S.rect(1, 6, 30, 5, MST[3]);
    S.rect(1, 6, 30, 1, MST[4]);
    S.rect(1, 13, 30, 4, MST[2]);
    S.rect(1, 13, 30, 1, MST[4]);
    S.rect(1, 16, 30, 1, MST[1]);
    for (const lx of [3, 26]) {
      S.rect(lx, 11, 3, 11, MST[1]);
      S.rect(lx, 11, 1, 11, MST[3]);
    }
    return { cv: inked(S, [70, 60, 90]).done(), fw: 26 };
  })();
  P.mmurn = (() => {
    const w = 16,
      h = 24,
      S = sprite(w, h);
    for (let y = 2; y < h - 2; y++) {
      const t = (y - 2) / (h - 4),
        hw = y < 5 ? 5 : 3 + Math.sin(t * Math.PI) * 4;
      for (let x = Math.round(8 - hw); x <= 8 + hw; x++) S.put(x, y, x < 6 ? MST[4] : x > 10 ? MST[1] : MST[3]);
    }
    return { cv: inked(S, [70, 60, 90]).done(), fw: 10 };
  })();
  P.mmplaque = (() => {
    const w = 32,
      h = 24,
      S = sprite(w, h);
    S.rect(1, 6, 30, 12, MST[3]);
    S.rect(1, 6, 30, 2, MST[4]);
    S.rect(1, 17, 30, 2, MST[1]);
    for (const lx of [3, 26]) S.rect(lx, 19, 3, 4, MST[1]);
    for (let k = 0; k < 9; k++) S.rect(5 + k * 2.6, 11, 2, 2, MST[0]);
    return { cv: inked(S, [70, 60, 90]).done(), fw: 26 };
  })();
  P.mmobelisk = (() => {
    const w = 28,
      h = 52,
      S = sprite(w, h),
      K = [
        [70, 50, 130],
        [150, 120, 210],
        [196, 176, 240],
        [236, 226, 255],
      ];
    for (let y = h - 12; y < h - 2; y++)
      for (let x = 0; x < w; x++) {
        const dx = (x + 0.5 - 14) / 13.5,
          dy = (y + 0.5 - (h - 7)) / 5;
        const q = dx * dx + dy * dy;
        if (q > 1) continue;
        S.put(x, y, q > 0.45 ? (dy < 0 ? MST[4] : MST[1]) : dy < 0 ? [130, 120, 150] : MST[2]);
      } // the stone ring
    for (let y = 2; y < h - 14; y++) {
      const hw = y < 14 ? (y - 2) * 0.5 : Math.max(0, 6 - (y - 14) * 0.25);
      for (let x = Math.round(14 - hw); x <= 14 + hw; x++) {
        const s0 = (x - 14) / Math.max(1, hw);
        S.put(x, y, s0 < -0.4 ? K[3] : s0 < 0.15 ? K[2] : K[1]);
      }
    } // (blind round 2: a crystal shard pointed at both ends, floating over the ring)
    return { cv: inked(S, K[0]).done(), fw: 16 };
  })();
  P.mmrock = (() => {
    const variants = [0, 1].map((v) => {
      const w = 30,
        h = 40,
        S = sprite(w, h),
        R = [
          [70, 70, 86],
          [116, 114, 128],
          [150, 148, 160],
          [184, 182, 192],
          [214, 212, 220],
        ]; // (blind round 6: smaller)   // (a mossy boulder floating over its own shadow)
      for (let y = 0; y < 26; y++)
        for (let x = 0; x < w; x++) {
          const dx = (x + 0.5 - 15) / 11,
            dy = (y + 0.5 - 13) / 12.5;
          if (dx * dx + dy * dy + (hash(x >> 2, y >> 2, 1980 + v) - 0.5) * 0.6 + Math.abs(Math.sin(Math.atan2(dy, dx) * 3 + v)) * 0.18 > 1)
            continue;
          let c = lit(R, dx * 11, dy * 12.5, 11, (hash(x >> 1, y >> 1, 1983) - 0.5) * 0.5);
          if ((x + y * 2 + v * 3) % 9 === 0 && dy > -0.4) c = R[0];
          if (dy < 0.45 && smooth(x, y, 4, 1981 + v) > 0.3) c = mix(c, smooth(x, y, 2, 1982) > 0.5 ? [140, 190, 90] : [90, 140, 70], 0.8);
          S.put(x, y, c);
        } // (blind round 2: rough mossy boulders, cracks, moss in clumps)
      return inked(S, [40, 40, 56]).done();
    });
    return { cv: variants[0], variants, fw: 18 };
  })();
  P.mmscope = (() => {
    const w = 26,
      h = 32,
      S = sprite(w, h);
    for (const lx of [7, 13, 19])
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        S.put(13 + (lx - 13) * t, 14 + 15 * t, [150, 110, 50]);
        S.put(14 + (lx - 13) * t, 14 + 15 * t, [100, 70, 30]);
      } // the tripod
    for (let i = 0; i < 18; i++) {
      const x = 4 + i,
        y = 13 - i * 0.45;
      S.rect(x, y, 2, 4, i < 3 ? [90, 70, 40] : [226, 186, 90]);
      S.put(x, y, [252, 230, 150]);
    } // the brass tube
    return { cv: inked(S, [50, 36, 20]).done(), fw: 10 };
  })();
  P.mmlily = (() => {
    const variants = [0, 1].map((v) => {
      const S = sprite(16, 12);
      for (let y = 0; y < 12; y++)
        for (let x = 0; x < 16; x++) {
          const q = ((x + 0.5 - 8) / 6.5) ** 2 + ((y + 0.5 - 7) / 4) ** 2,
            notch = x > 8 && Math.abs(y + 0.5 - 7 - (x - 8) * 0.25) < 0.8;
          if (q > 1 || notch) continue;
          S.put(x, y, q > 0.7 ? [40, 110, 70] : y < 6 ? [120, 200, 110] : [80, 160, 90]);
        }
      if (v) {
        for (const [px, py] of [
          [7, 3],
          [9, 3],
          [8, 2],
          [6, 4],
          [10, 4],
        ])
          S.put(px, py, [250, 160, 220]);
        S.put(8, 4, [255, 230, 150]);
      }
      return S.done();
    });
    return { cv: variants[0], variants, flat: true };
  })();
  P.glstones = (() => {
    const variants = [0, 1, 2].map((v) => {
      const S = sprite(18, 16);
      for (let k = 0; k < 2; k++) {
        const cx = 4 + hash(k, v, 2130) * 10,
          cy = 4 + hash(k, v, 2131) * 8,
          rx = 3.5 + hash(k, v, 2132) * 2.5,
          ry = rx * 0.6; // (Glimmer Glade, blind round 4: flat grey stepping stones)
        for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++)
          for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
            const q = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2;
            if (q > 1.25) continue;
            S.put(x, y, q > 1 ? [92, 110, 76] : y < cy - ry * 0.3 ? [206, 206, 196] : [172, 172, 164]);
          }
      }
      return S.done();
    });
    return { cv: variants[0], variants, flat: true };
  })();
  P.mmstones = (() => {
    const variants = [0, 1, 2].map((v) => {
      const S = sprite(18, 16);
      for (let k = 0; k < 3; k++) {
        const cx = 3 + hash(k, v, 1985) * 12,
          cy = 3 + hash(k, v, 1986) * 10,
          rx = 3 + hash(k, v, 1987) * 2.5,
          ry = rx * 0.6;
        for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++)
          for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
            const q = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2;
            if (q > 1.25) continue;
            S.put(x, y, q > 1 ? [170, 150, 190] : y < cy - ry * 0.3 ? [252, 248, 240] : [232, 224, 214]);
          }
      }
      return S.done();
    });
    return { cv: variants[0], variants, flat: true };
  })();
  // ---- Glimmer Glade (Gemini's blind Fairy design, 2026-11-28): half-timbered cottages under scalloped lilac and rose roofs, cherry,
  // lilac and green trees, a white fountain with a glowing orb, giant spotted toadstools, green crystals, wooden benches and planters, a
  // vine trellis and a pergola with lanterns, a string of fairy lights, flower clumps of lupins and daisies, round green bushes
  const GLBARK = [
      [54, 32, 20],
      [92, 58, 34],
      [124, 84, 50],
      [156, 112, 70],
    ],
    GLWD = [
      [60, 36, 20],
      [108, 68, 36],
      [148, 98, 54],
      [184, 132, 80],
      [214, 170, 112],
    ];
  const glTree = (L, seed, w = 100, h = 86, trunk = true) =>
    [0, 1].map((v) => {
      const S = sprite(w, h),
        cx = w / 2,
        cyc = trunk ? 34 : h * 0.5;
      if (trunk) {
        for (let y = 46; y < h - 2; y++) {
          const half = 4 + Math.max(0, (y - (h - 12)) * 0.8),
            cxx = cx + Math.round(Math.sin((y - 46) / 8 + v * 2) * 2);
          for (let x = Math.round(cxx - half); x <= cxx + half; x++)
            S.put(
              x,
              y,
              x < cxx - half + 2 ? GLBARK[3] : x > cxx + half - 2 ? GLBARK[0] : hash(x, y >> 2, seed + 7) < 0.18 ? GLBARK[1] : GLBARK[2],
            );
        }
        for (const [a, len] of [
          [2.3 + v * 0.2, 18],
          [0.8 - v * 0.2, 16],
          [1.6, 12],
        ])
          for (let i = 0; i < len; i++) S.rect(cx + Math.cos(a) * i - 1, 52 - Math.sin(a) * i, 3, 2, GLBARK[i < 8 ? 2 : 1]);
      } // (the limbs spreading into the crown)
      const cl = [];
      for (let k = 0; k < 46; k++) {
        const a = hash(k, v, seed) * TAU,
          rr = Math.sqrt(hash(k, v, seed + 4));
        cl.push([cx + Math.cos(a) * rr * w * 0.33, cyc + Math.sin(a) * rr * (trunk ? 19 : h * 0.24), 8 + hash(k, v, seed + 5) * 5]);
      }
      cl.sort((a, b) => a[1] - b[1]); // (fluffy clumps, each lit from the top left)
      for (const [bx, by, r] of cl)
        for (let y = -r; y <= r; y++)
          for (let x = -r; x <= r; x++) {
            const q = (x * x + y * y) / (r * r) + (hash(Math.round(bx + x), Math.round(by + y) >> 1, seed + 1) - 0.5) * 0.4;
            if (q > 1) continue;
            const s0 = 0.5 - ((x * 0.5 + y * 0.8) / r) * 0.6 - ((bx - cx) * 0.4 + (by - cyc) * 0.9) / (w * 0.5) - (q > 0.8 ? 0.4 : 0);
            /* (blind round 1: deeper shade low in the crown) */ S.put(
              bx + x,
              by + y,
              L[s0 > 0.8 ? 4 : s0 > 0.5 ? 3 : s0 > 0.2 ? 2 : s0 > -0.15 ? 1 : 0],
            );
          }
      for (let i = 0; i < 90; i++) {
        const x = 6 + hash(i, v, seed + 2) * (w - 12),
          y = 4 + hash(i, v, seed + 3) * (trunk ? 60 : h - 8);
        if (S.has(x, y) && S.has(x, y + 2)) {
          S.put(x, y, L[4]);
          S.put(x + 1, y, L[3]);
          S.put(x, y + 1, L[1]);
        }
      } // (blossom specks)
      return inked(
        S,
        L[0].map((c) => c * 0.55),
      ).done();
    });
  for (const [k, L, sd, w, h, tr] of [
    [
      'glpink',
      [
        [168, 74, 116],
        [222, 120, 162],
        [242, 156, 192],
        [252, 192, 216],
        [255, 226, 238],
      ],
      2010,
      100,
      86,
      true,
    ],
    [
      'gllilac',
      [
        [110, 80, 168],
        [156, 124, 214],
        [186, 160, 236],
        [212, 192, 248],
        [236, 224, 255],
      ],
      2020,
      96,
      84,
      true,
    ],
    [
      'glgreen',
      [
        [22, 70, 32],
        [44, 112, 44],
        [72, 150, 52],
        [110, 184, 66],
        [164, 214, 96],
      ],
      2030,
      96,
      86,
      true,
    ],
    [
      'glbush',
      [
        [20, 64, 30],
        [40, 104, 42],
        [68, 142, 52],
        [104, 178, 66],
        [156, 210, 92],
      ],
      2040,
      72,
      44,
      false,
    ],
  ]) {
    const variants = glTree(L, sd, w, h, tr);
    P[k] = { cv: variants[0], variants, fw: tr ? 18 : 60 };
  }
  const glCottage = (RF, chim, side) => {
    const w = 116,
      h = 104,
      S = sprite(w, h),
      WL = [
        [196, 176, 150],
        [232, 218, 196],
        [246, 236, 218],
        [252, 246, 234],
      ],
      TM = [
        [70, 42, 22],
        [118, 74, 40],
        [152, 102, 58],
      ];
    // (blind round 1: three-quarter view: the front wall, and a side wall going back on one side, its foot rising away; scalloped shingles)
    const wallTop = h - 46,
      base = h - 5,
      fx0 = side < 0 ? 32 : 14,
      fx1 = side > 0 ? w - 32 : w - 14,
      sx0 = side > 0 ? fx1 : 14,
      sx1 = side > 0 ? w - 14 : fx0,
      gx = Math.round((fx0 + fx1) / 2) + 4;
    const lift = (x) => (side > 0 ? (x - sx0) * 0.6 : side < 0 ? (sx1 - x) * 0.6 : 0),
      inSide = (x) => side && x >= sx0 && x < sx1;
    for (let x = 13; x < w - 13; x++) {
      const l = inSide(x) ? lift(x) : 0;
      for (let y = base; y < h - 2; y++) S.put(x, Math.round(y - l), y === base ? TM[2] : TM[0]);
    } // (blind round 6: a dark wooden sill, no stone plinth)
    for (let x = 14; x < w - 14; x++) {
      const sd = inSide(x),
        l = sd ? lift(x) : 0;
      for (let y = Math.round(wallTop - l); y < Math.round(base - l); y++)
        S.put(
          x,
          y,
          sd
            ? x === sx0 || x === sx1 - 1
              ? TM[1]
              : mix(WL[(y + x) % 13 === 0 ? 0 : 1], [150, 120, 110], 0.35)
            : x < fx0 + 4
              ? WL[3]
              : x > fx1 - 4
                ? WL[1]
                : WL[y < wallTop + 4 ? 1 : 2],
        );
    } // the plaster walls
    for (const px of [fx0, Math.round(fx0 + (fx1 - fx0) * 0.33), Math.round(fx0 + (fx1 - fx0) * 0.67), fx1 - 3])
      S.rect(px, wallTop, 3, base - wallTop, TM[1]);
    S.rect(fx0, wallTop, fx1 - fx0, 3, TM[0]);
    S.rect(fx0, base - 3, fx1 - fx0, 3, TM[1]); // the timber frame
    for (let i = 0; i < 16; i++) {
      S.rect(fx0 + 4 + i * 1.1, base - 4 - i * 1.5, 2, 2, TM[1]);
      S.rect(fx1 - 6 - i * 1.1, base - 4 - i * 1.5, 2, 2, TM[1]);
    } // (the braces)
    if (side) {
      const mx = Math.round((sx0 + sx1) / 2) - 3,
        l = lift(mx + 3);
      S.rect(mx - 1, Math.round(base - 30 - l), 9, 12, TM[0]);
      S.rect(mx, Math.round(base - 29 - l), 7, 10, [238, 186, 96]);
      S.rect(mx + 3, Math.round(base - 29 - l), 1, 10, TM[1]);
    } // a window in the side wall
    // the roof: rounded scallop shingles, the eaves overhanging, narrowing to the ridge; the side slope in shade
    const y0 = 8,
      y1 = wallTop + 6;
    for (let y = y0; y < y1; y++) {
      const t = (y - y0) / (y1 - y0),
        half = 24 + t * 34,
        r = Math.floor((y - y0) / 8),
        ly = (y - y0) % 8,
        off = (r & 1) * 6;
      for (let x = Math.round(w / 2 - half); x <= w / 2 + half; x++) {
        const lx = (x + off) % 12,
          edgeL = x < w / 2 - half + 3,
          edgeR = x > w / 2 + half - 3,
          sq = ((lx + 0.5 - 6) / 6.2) ** 2 + ((ly + 0.5) / 8.4) ** 2,
          sh = side && (side > 0 ? x > w / 2 + half - 18 * t - 6 : x < w / 2 - half + 18 * t + 6);
        let c =
          y >= y1 - 2
            ? RF[0]
            : edgeL
              ? RF[4]
              : edgeR
                ? RF[1]
                : sq > 1
                  ? mix(RF[1], RF[2], 0.45)
                  : sq > 0.72
                    ? RF[1]
                    : ly <= 2 && lx < 5
                      ? RF[4]
                      : ly <= 3
                        ? RF[3]
                        : RF[2];
        /* (blind round 2: big rounded scallops, each a half disc over the row below) */ if (sh && c !== RF[0]) c = mix(c, RF[0], 0.35);
        S.put(x, y, c);
      }
    }
    for (let x = Math.round(w / 2 - 24); x <= w / 2 + 24; x++) {
      S.put(x, y0 - 1, RF[0]);
      S.put(x, y0, RF[4]);
    } // the ridge
    const gy = wallTop - 20;
    for (let y = gy; y < wallTop + 6; y++) {
      const half = (y - gy) * 0.95;
      for (let x = Math.round(gx - half); x <= gx + half; x++) {
        const inner = Math.abs(x - gx) < half - 6 && y > gy + 7;
        S.put(
          x,
          y,
          inner
            ? Math.abs(x - gx) < 1 || (y - gy) % 9 === 0
              ? TM[1]
              : WL[2]
            : Math.abs(x - gx) > half - 2
              ? RF[0]
              : x < gx
                ? RF[4]
                : RF[2],
        );
      }
    } // the front gable over the door
    if (chim) {
      const cx0 = chim < 0 ? 26 : w - 36;
      S.rect(cx0, 0, 11, 24, [120, 114, 112]);
      S.rect(cx0 + 1, 1, 9, 22, [176, 170, 164]);
      S.rect(cx0 + 1, 1, 3, 22, [206, 200, 194]);
      for (let y = 4; y < 24; y += 5) S.rect(cx0 + 1, y, 9, 1, [140, 134, 130]);
      S.rect(cx0 - 1, 0, 13, 3, [100, 96, 96]);
    }
    const win = (x0, y0w, ww, hh) => {
      S.rect(x0 - 2, y0w - 2, ww + 4, hh + 4, TM[0]);
      S.rect(x0, y0w, ww, hh, [252, 206, 104]);
      S.rect(x0 + 1, y0w + 1, (ww >> 1) - 1, (hh >> 1) - 1, [255, 240, 176]);
      S.rect(x0 + (ww >> 1), y0w, 1, hh, TM[1]);
      S.rect(x0, y0w + (hh >> 1), ww, 1, TM[1]);
      S.rect(x0 - 3, y0w + hh + 2, ww + 6, 4, TM[2]);
      for (let k = 0; k < ww + 4; k += 2)
        S.rect(
          x0 - 2 + k,
          y0w + hh + (k % 4 ? 0 : 1),
          2,
          2,
          [
            [230, 120, 200],
            [190, 150, 240],
            [250, 200, 230],
            [80, 150, 70],
          ][(k >> 1) % 4],
        );
    }; // a lit window, its flower box
    win(fx0 + 7, base - 30, 11, 13);
    win(fx1 - 18, base - 30, 11, 13);
    win(gx - 5, gy + 10, 10, 9);
    S.rect(gx - 9, base - 30, 18, 30, TM[0]);
    for (let y = base - 28; y < base; y++)
      for (let x = gx - 7; x < gx + 7; x++) {
        const ay = y - (base - 28);
        if (ay < 6 && (x + 0.5 - gx) ** 2 + (6 - ay) ** 2 > 49) continue;
        S.put(x, y, x < gx - 4 ? [150, 140, 186] : x === gx ? [84, 76, 120] : [118, 108, 156]);
      } // the arched door
    S.rect(gx + 3, base - 14, 2, 2, [246, 210, 100]);
    S.rect(gx - 6, base, 12, 3, [180, 172, 164]);
    for (let k = 0; k < 40; k++) {
      const t = hash(k, 1, 2050),
        x = t < 0.5 ? w / 2 - 30 + hash(k, 3, 2050) * 18 : w / 2 + 8 + hash(k, 3, 2050) * 40,
        y = y0 + 4 + hash(k, 4, 2050) * (y1 - y0 - 8);
      if (S.has(x, y)) {
        S.put(x, y, [72, 140, 56]);
        S.put(x + 1, y + 1, [120, 180, 80]);
      }
    } // (ivy on the roof)
    return { cv: inked(S, [56, 34, 30]).done(), fw: 104 };
  };
  P.glcottage = glCottage(
    [
      [84, 64, 140],
      [132, 110, 194],
      [166, 146, 222],
      [196, 180, 240],
      [226, 216, 252],
    ],
    0,
    1,
  );
  P.glcottage2 = glCottage(
    [
      [84, 64, 140],
      [132, 110, 194],
      [166, 146, 222],
      [196, 180, 240],
      [226, 216, 252],
    ],
    -1,
    1,
  );
  P.glcottagep = glCottage(
    [
      [136, 56, 76],
      [198, 104, 120],
      [224, 140, 152],
      [242, 178, 184],
      [252, 212, 214],
    ],
    1,
    -1,
  );
  P.glfountain = (() => {
    const w = 66,
      h = 62,
      S = sprite(w, h),
      cx = 33,
      cy = 39,
      RX = 29,
      RY = 15,
      ST = [
        [150, 144, 140],
        [196, 190, 184],
        [226, 222, 216],
        [246, 244, 240],
      ];
    for (let y = cy - RY - 2; y < cy + RY + 10; y++)
      for (let x = 0; x < w; x++) {
        const dx = (x + 0.5 - cx) / RX,
          dy = (y + 0.5 - cy) / RY,
          q = dx * dx + dy * dy,
          qf = dx * dx + ((y + 0.5 - cy - 8) / RY) ** 2;
        if (q <= 1)
          S.put(
            x,
            y,
            q > 0.72
              ? dy < 0
                ? ST[3]
                : ST[2]
              : q > 0.62
                ? ST[0]
                : hash(x >> 1, y >> 1, 2060) < 0.3
                  ? [
                      [230, 130, 210],
                      [190, 150, 246],
                      [250, 226, 246],
                    ][(x + y) % 3]
                  : (x + y) % 4
                    ? [100, 176, 84]
                    : [70, 140, 64],
          );
        else if (qf <= 1 && dy > 0) S.put(x, y, (x + (y >> 1)) % 9 === 0 ? ST[0] : dx < -0.5 ? ST[2] : ST[1]);
      } // the raised rim, a bed of flowers in the basin, the rim's front face
    for (let y = 22; y < cy + 2; y++) {
      const hw = y < 30 ? 2.5 : 3 + (y - 30) * 0.35;
      for (let x = Math.round(cx - hw); x <= cx + hw; x++) S.put(x, y, x < cx - hw * 0.4 ? ST[3] : x > cx + hw * 0.5 ? ST[0] : ST[2]);
    } // the pedestal
    for (let y = 19; y < 31; y++)
      for (let x = cx - 14; x <= cx + 14; x++) {
        const q = ((x + 0.5 - cx) / 13) ** 2 + ((y + 0.5 - 24) / 4.5) ** 2,
          qf = ((x + 0.5 - cx) / 13) ** 2 + ((y + 0.5 - 26) / 4.5) ** 2;
        if (q <= 1) S.put(x, y, q > 0.6 ? (y < 24 ? ST[3] : ST[2]) : y < 23 ? [190, 228, 252] : [130, 196, 240]);
        else if (qf <= 1 && y > 24) S.put(x, y, x < cx - 6 ? ST[2] : ST[1]);
      } // (blind round 2: a bowl of water under the orb)
    for (let y = 6; y < 23; y++)
      for (let x = cx - 9; x <= cx + 9; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - 14);
        if (d > 8) continue;
        S.put(
          x,
          y,
          d > 7
            ? [150, 170, 206]
            : Math.hypot(x - cx + 3, y - 11) < 2.5
              ? [255, 255, 255]
              : Math.abs(Math.hypot(x - cx - 1, y - 15) - 3.5) < 0.8
                ? [176, 194, 230]
                : x > cx + 3
                  ? [206, 218, 242]
                  : [236, 242, 252],
        );
      } // the glowing orb, a crescent swirl in it
    return {
      cv: inked(S, [80, 76, 90]).done(),
      fw: 64,
      extra: (c, x, y, f) => {
        const a = 0.06 + 0.03 * Math.sin(f * 0.05),
          g = c.createRadialGradient(x, y - 44, 2, x, y - 44, 20);
        g.addColorStop(0, `rgba(240,250,255,${a * 2})`);
        g.addColorStop(1, 'rgba(240,250,255,0)');
        c.fillStyle = g;
        c.fillRect(x - 20, y - 64, 40, 40);
      },
    };
  })();
  P.glflowers = (() => {
    const variants = [0, 1, 2].map((v) => {
      const w = 28,
        h = 22,
        S = sprite(w, h),
        SP = [
          [
            [150, 80, 210],
            [190, 130, 240],
            [226, 190, 255],
          ],
          [
            [200, 80, 150],
            [240, 130, 190],
            [255, 196, 226],
          ],
          [
            [120, 96, 220],
            [160, 140, 246],
            [214, 200, 255],
          ],
        ][v];
      for (let k = 0; k < 16; k++) {
        const x = 2 + hash(k, v, 2070) * 23,
          y = h - 3 - hash(k, v, 2071) * 7;
        S.rect(x - 1, y - 1, 3, 3, k % 3 ? [64, 132, 52] : [104, 170, 66]);
      } // (blind round 3: loose leaves, not a pad)
      for (const [sx, sh] of [
        [12, 14],
        [7, 11],
      ].slice(0, v === 2 ? 2 : 1))
        for (let i = 0; i < sh; i++) {
          const y = h - 5 - i;
          if (i < 4) {
            S.put(sx, y, [60, 120, 50]);
            continue;
          }
          const hw = i > sh - 3 ? 0 : 1;
          for (let x = sx - hw; x <= sx + hw; x++) S.put(x, y, SP[(i + x) % 3 === 0 ? 0 : x < sx ? 2 : 1]);
        } // lupin spikes
      for (let k = 0; k < 18; k++) {
        const x = 3 + hash(k, v, 2072) * 22,
          y = h - 4 - hash(k, v, 2073) * 7,
          pc = [
            [250, 170, 200],
            [255, 200, 110],
            [250, 246, 250],
            [240, 140, 180],
          ][(k + v) % 4];
        S.put(x - 1, y, pc);
        S.put(x + 1, y, pc);
        S.put(x, y - 1, pc);
        S.put(x, y + 1, pc);
        S.put(x, y, [255, 220, 90]);
      } // daisies
      return inked(S, [40, 60, 40]).done();
    });
    return { cv: variants[0], variants, fw: 14 };
  })();
  const glShroom = (CAP, w, h, caps, spot = [255, 250, 250]) => {
    const S = sprite(w, h);
    for (const [cx, cy, r, sh] of caps) {
      for (let y = cy; y < h - 2; y++) {
        const hw = Math.max(2, r * 0.32) + (y > h - 6 ? 1 : 0);
        for (let x = Math.round(cx - hw); x <= cx + hw; x++)
          S.put(x, y, x < cx - hw * 0.3 ? [252, 248, 240] : x > cx + hw * 0.5 ? [200, 188, 176] : [236, 228, 216]);
      }
      for (let y = -r * 0.8; y <= 2; y++)
        for (let x = -r; x <= r; x++) {
          const q = (x / r) ** 2 + (y / (r * 0.8)) ** 2;
          if ((q > 1 && y < 0) || (y >= 0 && Math.abs(x) > r)) continue;
          const yy = Math.round(cy - 2 + y),
            s0 = 0.5 - (x / r) * 0.4 - (y / r) * 0.6;
          S.put(cx + x, yy, y >= 1 ? CAP[0] : s0 > 0.9 ? CAP[3] : s0 > 0.5 ? CAP[2] : CAP[1]);
        }
      for (let k = 0; k < Math.round(r * 0.6) + 2; k++) {
        const a = Math.PI * 1.05 + (k / (Math.round(r * 0.6) + 2)) * Math.PI * 0.9,
          rr = (0.35 + hash(k, r, 2081) * 0.4) * r,
          sx = Math.round(cx + Math.cos(a) * rr),
          sy = Math.round(cy - 2 + Math.sin(a) * rr * 0.62),
          rad = r > 9 ? 2.3 : 1.7;
        for (let y = -3; y <= 3; y++)
          for (let x = -3; x <= 3; x++) if (x * x + y * y <= rad * rad && S.has(sx + x, sy + y)) S.put(sx + x, sy + y, spot);
      }
    } // (blind round 7: bold white spots)
    return inked(
      S,
      CAP[0].map((c) => c * 0.6),
    ).done();
  };
  P.glshroomr = {
    cv: glShroom(
      [
        [150, 30, 40],
        [210, 64, 70],
        [236, 110, 110],
        [252, 170, 160],
      ],
      50,
      42,
      [
        [20, 16, 18, 0],
        [40, 30, 8, 0],
      ],
    ),
    fw: 24,
  };
  P.glshrooml = {
    cv: glShroom(
      [
        [84, 50, 140],
        [130, 90, 196],
        [160, 124, 222],
        [196, 170, 242],
      ],
      34,
      36,
      [
        [12, 16, 10, 0],
        [25, 26, 7, 0],
      ],
    ),
    fw: 20,
  };
  P.glshroomp = {
    cv: glShroom(
      [
        [110, 50, 140],
        [156, 96, 196],
        [186, 134, 222],
        [214, 180, 240],
      ],
      34,
      44,
      [
        [13, 14, 11, 0],
        [24, 30, 8, 0],
        [8, 36, 5, 0],
      ],
    ),
    fw: 20,
  };
  P.glshroomt = {
    cv: glShroom(
      [
        [150, 120, 80],
        [206, 178, 130],
        [230, 208, 166],
        [248, 234, 204],
      ],
      30,
      36,
      [[15, 16, 11, 0]],
      [250, 240, 220],
    ),
    fw: 16,
  };
  P.glcrystal = (() => {
    const variants = [
      [
        [20, 84, 60],
        [50, 150, 104],
        [100, 204, 150],
        [160, 238, 196],
        [226, 255, 238],
      ],
      [
        [24, 90, 90],
        [56, 160, 150],
        [110, 210, 190],
        [170, 240, 224],
        [230, 255, 250],
      ],
    ].map((K, v) => {
      const w = 32,
        h = 40,
        S = sprite(w, h);
      for (let y = h - 8; y < h - 1; y++)
        for (let x = 3; x < w - 3; x++) {
          const q = ((x + 0.5 - 16) / 13) ** 2 + ((y + 0.5 - (h - 4)) / 4) ** 2;
          if (q <= 1 - hash(x, y >> 1, 2099) * 0.3) S.put(x, y, y < h - 6 ? [96, 150, 60] : y < h - 4 ? [126, 100, 70] : [96, 74, 52]);
        } // (blind round 5: a mossy earth mound it grows from)
      const shard = (bx, len, lean, half) => {
        for (let i = 0; i < len; i++) {
          const y = h - 6 - i,
            xc = bx + lean * i,
            hw = i > len - half * 2 ? (len - i) / 2 : half;
          for (let x = Math.round(xc - hw); x <= xc + hw; x++) {
            const s0 = (x - xc) / Math.max(1, hw);
            S.put(x, y, s0 < -0.35 ? K[4] : s0 < 0.1 ? K[3] : s0 < 0.6 ? K[2] : K[1]);
          }
        }
      };
      shard(10, 15 + v * 3, -0.3, 3);
      shard(22, 16, 0.3, 3);
      shard(16, 30 - v * 5, 0.02, 4);
      shard(13, 9, -0.6, 2);
      shard(20, 9, 0.6, 2);
      return inked(S, K[0]).done();
    });
    return { cv: variants[0], variants, fw: 20 };
  })();
  P.glbench = (() => {
    const w = 34,
      h = 24,
      S = sprite(w, h);
    S.rect(1, 3, 32, 4, GLWD[3]);
    S.rect(1, 3, 32, 1, GLWD[4]);
    S.rect(1, 8, 32, 3, GLWD[2]);
    S.rect(1, 12, 32, 4, GLWD[3]);
    S.rect(1, 12, 32, 1, GLWD[4]);
    S.rect(1, 15, 32, 1, GLWD[1]);
    for (const lx of [3, 28]) {
      S.rect(lx, 3, 3, 19, GLWD[1]);
      S.rect(lx, 3, 1, 19, GLWD[3]);
    }
    return { cv: inked(S, GLWD[0]).done(), fw: 28 };
  })();
  P.glplanter = (() => {
    const w = 20,
      h = 24,
      S = sprite(w, h);
    for (let y = 12; y < h - 2; y++)
      for (let x = 2; x < w - 2; x++)
        S.put(x, y, y === 12 ? GLWD[4] : y === h - 3 ? GLWD[0] : x % 6 === 2 ? GLWD[1] : x < 5 ? GLWD[3] : GLWD[2]);
    for (let k = 0; k < 20; k++) {
      const x = 3 + hash(k, 1, 2090) * 14,
        y = 2 + hash(k, 2, 2090) * 10;
      S.rect(
        x,
        y,
        2,
        2,
        hash(k, 3, 2090) < 0.4
          ? [56, 120, 56]
          : [
              [160, 110, 236],
              [230, 130, 210],
              [250, 236, 250],
            ][k % 3],
      );
    }
    return { cv: inked(S, GLWD[0]).done(), fw: 16 };
  })();
  const glLantern = (S, x, y) => {
    S.rect(x - 1, y, 3, 2, [40, 30, 26]);
    S.rect(x - 3, y + 2, 7, 9, [40, 30, 26]);
    S.rect(x - 2, y + 3, 5, 7, [255, 214, 120]);
    S.rect(x - 2, y + 3, 2, 3, [255, 244, 200]);
    S.rect(x - 3, y + 11, 7, 1, [40, 30, 26]);
  };
  P.gllamp = (() => {
    const w = 16,
      h = 44,
      S = sprite(w, h);
    S.rect(6, 6, 3, h - 8, GLWD[1]);
    S.rect(6, 6, 1, h - 8, GLWD[3]);
    S.rect(6, 6, 8, 2, GLWD[1]);
    glLantern(S, 12, 8);
    return { cv: inked(S, [40, 28, 20]).done(), fw: 8 };
  })();
  P.gltrellis = (() => {
    const w = 26,
      h = 56,
      S = sprite(w, h);
    for (const px of [2, 21]) {
      S.rect(px, 4, 3, h - 6, GLWD[2]);
      S.rect(px, 4, 1, h - 6, GLWD[4]);
    }
    for (let y = 8; y < h - 6; y += 6) S.rect(4, y, 18, 1, GLWD[1]);
    for (let x = 7; x < 21; x += 5) S.rect(x, 6, 1, h - 12, GLWD[1]); // the lattice
    for (let k = 0; k < 90; k++) {
      const x = 1 + hash(k, 1, 2095) * 24,
        y = 2 + Math.pow(hash(k, 2, 2095), 0.7) * (h - 8);
      S.rect(x, y, 2, 2, hash(k, 3, 2095) < 0.5 ? [52, 120, 52] : hash(k, 3, 2095) < 0.85 ? [96, 164, 70] : [240, 160, 210]);
    } // the vines and their blooms
    glLantern(S, 22, 20);
    return { cv: inked(S, [30, 50, 28]).done(), fw: 22 };
  })();
  P.glarbor = (() => {
    const w = 42,
      h = 56,
      S = sprite(w, h);
    for (const px of [3, 35]) {
      S.rect(px, 10, 4, h - 12, GLWD[2]);
      S.rect(px, 10, 1, h - 12, GLWD[4]);
      S.rect(px + 3, 10, 1, h - 12, GLWD[0]);
    }
    for (const y of [6, 12]) {
      S.rect(0, y, w, 3, GLWD[3]);
      S.rect(0, y, w, 1, GLWD[4]);
    }
    for (let x = 4; x < w; x += 7) S.rect(x, 3, 3, 12, GLWD[2]); // the beams
    for (let k = 0; k < 120; k++) {
      const x = hash(k, 1, 2097) * w,
        y = 2 + Math.pow(hash(k, 2, 2097), 1.6) * (h - 10);
      if (y > 18 && x > 8 && x < 34) continue;
      S.rect(x, y, 2, 2, hash(k, 3, 2097) < 0.55 ? [52, 120, 52] : hash(k, 3, 2097) < 0.9 ? [96, 164, 70] : [250, 220, 140]);
    } // the vines hanging down
    glLantern(S, 20, 18);
    return { cv: inked(S, [30, 50, 28]).done(), fw: 38 };
  })();
  P.gllights = (() => {
    const S = sprite(8, 60);
    S.rect(3, 2, 3, 58, GLWD[1]);
    S.rect(3, 2, 1, 58, GLWD[3]); // a post, and a string of fairy lights from it to the tree on the west
    return {
      cv: inked(S, [40, 28, 20]).done(),
      fw: 6,
      extra: (c, x, y) => {
        const x0 = x - 58,
          x1 = x + 1,
          yy = y - 55;
        c.fillStyle = 'rgb(50,40,36)';
        for (let X = x0; X <= x1; X++) {
          const t = (X - x0) / (x1 - x0);
          c.fillRect(X, Math.round(yy + Math.sin(t * Math.PI) * 9), 1, 1);
        }
        for (let k = 1; k < 8; k++) {
          const t = k / 8,
            X = Math.round(x0 + t * (x1 - x0)),
            Y = Math.round(yy + Math.sin(t * Math.PI) * 9) + 1;
          c.fillStyle = 'rgba(255,236,170,0.35)';
          c.fillRect(X - 2, Y - 1, 5, 5);
          c.fillStyle = 'rgb(255,246,200)';
          c.fillRect(X - 1, Y, 3, 3);
        }
      },
    };
  })();
  return (PIECES = P);
}

// A building at the arenas' angle (a stone footing, a front wall, the eave's shadow, a roof tapering back, a soft cast shadow),
// in a STYLE: the Pokémon Center (a glass front under a red awning), the Mart (shop windows, a striped awning) and each town's gym
// (o.style: wind, forest, water, sand, fire, steel, psychic, ice) have their own materials, roofs and accents; houses vary by roof.
// Footprint w x h tiles; the picture rises `over` px above it. Returns { cv, W, H, over, OH, extra? (animated bits) }.
const STYLES = {
  house: { wall: 'plaster' },
  bighouse: { wall: 'plaster', chimneys: 1 },
  lab: { wall: 'plaster', windows: 'glass', sign: 'lab' },
  center: {
    roof: 'red',
    wall: 'white',
    windows: 'glass',
    door: 'glass',
    awning: [
      [232, 52, 28],
      [255, 255, 255],
    ],
    sign: 'center',
    emblem: 'ball',
    trim: [255, 255, 255],
  },
  mart: {
    roof: 'blue',
    wall: 'white',
    windows: 'shop',
    door: 'glass',
    awning: [
      [60, 100, 200],
      [255, 255, 255],
    ],
    sign: 'mart',
  },
  wind: {
    roof: 'blue',
    wall: 'white',
    dome: [
      [200, 230, 250],
      [150, 200, 240],
      [90, 150, 210],
    ],
    turbine: true,
    door: 'double',
    sign: 'gym',
    emblem: 'wing',
    pillars: true,
  },
  forest: { roof: 'green', wall: 'wood', door: 'arch', sign: 'gym', emblem: 'leaf', vines: true, pillars: true },
  water: { roof: 'teal', wall: 'white', windows: 'porthole', door: 'double', sign: 'gym', emblem: 'drop', waves: true, pillars: true },
  sand: { roof: 'sand', wall: 'sand', flat: true, door: 'arch', sign: 'gym', emblem: 'sun', pillars: true },
  fire: { roof: 'red', wall: 'stone', door: 'double', sign: 'gym', emblem: 'flame', lanterns: true, pillars: true },
  steel: { roof: 'slate', wall: 'metal', flat: true, chimneys: 2, door: 'double', sign: 'gym', emblem: 'gear' },
  psychic: {
    roof: 'purple',
    wall: 'white',
    dome: [
      [230, 210, 250],
      [190, 160, 230],
      [130, 100, 180],
    ],
    columns: true,
    door: 'double',
    sign: 'gym',
    emblem: 'eye',
  },
  ice: { roof: 'snow', wall: 'ice', door: 'double', sign: 'gym', emblem: 'flake', icicles: true, pillars: true },
  gym: { roof: 'slate', wall: 'stone', door: 'double', sign: 'gym', emblem: 'badge', pillars: true },
  duskcottage: { roof: 'slate', wall: 'wood', lit: true }, // (Duskhollow's cottage: dark boards, a slate roof, lit windows)
  foundry: { roof: 'slate', wall: 'stone', chimneys: 3, door: 'double' }, // (Ironvale's old foundry: soot-dark stone, three stacks, its windows dark)
  smithy: { wall: 'stone', chimneys: 1, lit: true }, // (Ironvale's smithy: a stone forge-house, the fire lit inside)
  whitehome: { wall: 'white' }, // (Mistral Heights: whitewashed homes under blue and slate roofs)
  bathhouse: {
    roof: 'red',
    wall: 'wood',
    lit: true,
    chimneys: 1,
    awning: [
      [176, 40, 36],
      [246, 236, 220],
    ],
  },
  lodge: { wall: 'wood', lit: true, chimneys: 1, smoke: '126,130,144' }, // (Frostmere's log homes: warm boards, lit windows, grey woodsmoke that shows against the snow)
  gatehouse: { roof: 'slate', wall: 'stone', door: 'double', chimneys: 1, smoke: '126,130,144', lit: true }, // (Frostmere's Victory Road gatehouse: dressed stone under slate)   // (Emberfall's bath house: dark boards, lit windows, a red and white curtain over the door)
};
// Original Center and Mart (Sondre 2026-11-29: "the overworld needs to be original"; the originality audit, items 1-2): a
// sage-green healing house with a leaf on the roof and a heart on its sign, and a market-stall shop under an orange-and-cream
// awning. Sondre APPROVED them for the game (2026-11-30, via the overview: "an original overworld ... two looks to pick"); before
// that only the Gemini layout exports drew them (?advorig=1).
{
  STYLES.center = {
    roof: 'green',
    wall: 'plaster',
    windows: 'glass',
    door: 'wood',
    awning: [
      [96, 150, 92],
      [244, 236, 210],
    ],
    sign: 'center',
    emblem: 'ball',
    trim: [232, 224, 196],
    plate: [244, 236, 210],
    lanterns: true,
  };
  STYLES.mart = {
    roof: 'orange',
    wall: 'wood',
    windows: 'shop',
    door: 'wood',
    awning: [
      [226, 128, 52],
      [248, 236, 212],
    ],
    sign: 'mart',
    plate: [120, 78, 44],
  };
}
const WALLS = {
  plaster: WALL,
  white: [
    [170, 172, 180],
    [214, 218, 226],
    [240, 242, 246],
    [252, 252, 255],
  ],
  wood: [
    [70, 44, 24],
    [118, 78, 44],
    [150, 104, 62],
    [178, 130, 82],
  ],
  stone: [
    [60, 56, 56],
    [100, 96, 94],
    [126, 120, 116],
    [150, 144, 138],
  ],
  metal: [
    [70, 76, 88],
    [120, 128, 142],
    [150, 158, 172],
    [180, 188, 200],
  ],
  ice: [
    [110, 160, 200],
    [170, 214, 240],
    [200, 232, 250],
    [236, 250, 255],
  ],
  sand: [
    [150, 112, 66],
    [200, 160, 104],
    [222, 186, 130],
    [240, 214, 166],
  ],
};
function houseSprite(o) {
  const { w, h, door, kind = 'house' } = o,
    ST = { ...(STYLES[kind === 'gym' ? o.style || 'gym' : kind] || STYLES.house), ...(o.style && kind !== 'gym' ? STYLES[o.style] : {}) };
  const roofName = o.roof || ST.roof || 'red',
    R =
      roofName === 'snow'
        ? [
            [98, 116, 160],
            [150, 170, 206],
            [182, 200, 228],
            [210, 224, 244],
            [238, 245, 255],
          ] /* (a snowed-in roof a step bluer and darker than the snow on the ground: it was the same white, a house with no roof. The blind judges, 2026-12-06) */
        : ROOF[roofName] || ROOF.red;
  const WL = WALLS[ST.wall] || WALL,
    gymish = kind === 'gym';
  const OH = 3,
    W = w * T + OH * 2,
    over = gymish ? 16 : 10,
    H = h * T + over,
    S = sprite(W, H),
    cx = W / 2;
  const foot = 3,
    wallH = gymish
      ? Math.round(H * 0.5)
      : kind === 'center' || kind === 'mart' || kind === 'lab'
        ? Math.max(30, Math.round(H * 0.46))
        : Math.max(27, Math.round(H * 0.4)),
    roofH = H - foot - wallH,
    wy0 = H - foot - wallH,
    x0 = OH,
    x1 = W - OH;
  // footing
  for (let y = H - foot; y < H; y++)
    for (let x = x0 - 1; x < x1 + 1; x++) S.put(x, y, y === H - foot ? STONE[2] : (x + (y & 1) * 3) % 7 === 0 ? STONE[0] : STONE[1]);
  // the front wall, in its material
  for (let y = wy0; y < H - foot; y++)
    for (let x = x0; x < x1; x++) {
      const n = smooth(x, y, 4, 61),
        lx = x - x0,
        ly = y - wy0;
      let c;
      if (ST.wall === 'stone') {
        const row = Math.floor(ly / 5),
          seam = ly % 5 === 4 || (lx + row * 6) % 12 === 0;
        c = seam ? WL[0] : hash(lx >> 2, row, 62) < 0.3 ? WL[1] : n > 0.6 ? WL[3] : WL[2];
      } else if (ST.wall === 'wood') {
        const seam = lx % 6 === 0;
        c = seam ? WL[0] : (ly + (lx >> 3)) % 7 === 0 ? WL[1] : n > 0.6 ? WL[3] : WL[2];
      } else if (ST.wall === 'metal') {
        const rib = lx % 4 === 0;
        c = rib ? WL[3] : lx % 4 === 1 ? WL[1] : WL[2];
        if (ly % 12 === 11) c = WL[0];
      } else if (ST.wall === 'ice') {
        const row = Math.floor(ly / 7),
          seam = ly % 7 === 6 || (lx + row * 8) % 16 === 0;
        c = seam ? WL[0] : (lx + ly) % 11 === 0 ? WL[3] : n > 0.55 ? WL[2] : WL[1];
      } else if (ST.wall === 'sand') {
        const row = Math.floor(ly / 6),
          seam = ly % 6 === 5 || (lx + row * 7) % 14 === 0;
        c = seam ? WL[1] : n > 0.6 ? WL[3] : WL[2];
      } else {
        const hh = hash(x, y, 63);
        c =
          ly < 2
            ? WL[0]
            : ly < 4
              ? WL[1]
              : ly > wallH - 4
                ? mix(WL[1], WL[2], 0.5)
                : hh < 0.035
                  ? WL[1]
                  : hh > 0.975
                    ? WL[3]
                    : n > 0.78
                      ? mix(WL[2], WL[3], 0.5)
                      : WL[2];
      } /* (polish: smooth plaster: the eave's shadow at the top, a little grime at the foot, not blotches) */
      if (ST.wall !== 'metal' && ST.wall !== 'ice' && (x < x0 + 2 || x >= x1 - 2)) c = x === x0 || x === x1 - 1 ? WOOD[0] : WOOD[2];
      if (y < wy0 + 3) c = y === wy0 ? WOOD[0] : ST.trim ? (y === wy0 + 1 ? ST.trim : R[1]) : WOOD[1];
      if (x > x1 - 12 && c === WL[2]) c = mix(c, WL[1], 0.35);
      S.put(x, y, c);
    }
  if (ST.pillars)
    for (const px of [x0 + 3, x1 - 7]) {
      S.rect(px - 1, wy0 + 3, 6, wallH - 3, C.ink);
      S.rect(px, wy0 + 3, 4, wallH - 3, [226, 220, 210]);
      S.rect(px, wy0 + 3, 1, wallH - 3, [255, 255, 255]);
      S.rect(px + 3, wy0 + 3, 1, wallH - 3, [150, 144, 136]);
      S.rect(px - 1, H - foot - 3, 6, 3, STONE[2]);
      S.rect(px - 1, wy0 + 3, 6, 2, STONE[2]);
    }
  if (ST.columns)
    for (let px = x0 + 6; px < x1 - 6; px += 12) {
      S.rect(px, wy0 + 4, 5, wallH - 4, [244, 240, 250]);
      S.rect(px + 1, wy0 + 4, 1, wallH - 4, [255, 255, 255]);
      S.rect(px + 4, wy0 + 4, 1, wallH - 4, [170, 160, 190]);
      S.rect(px - 1, H - foot - 2, 7, 2, [210, 204, 220]);
    }
  // the eave's shadow
  for (let y = wy0 + 3; y < wy0 + 6; y++)
    for (let x = x0 + 2; x < x1 - 2; x++) {
      const i = (y * W + x) * 4;
      S.d[i] *= 0.82;
      S.d[i + 1] *= 0.8;
      S.d[i + 2] *= 0.8;
    }
  // windows
  const dx = x0 + door * T;
  let wyU = null;
  const wyLow = wallH >= 46 ? H - foot - 22 : wy0 + 8;
  const VAR = kind === 'house' || kind === 'bighouse' ? Math.floor(hash(o.x, o.y, 900) * 4) : -1; // (polish: four looks for the town houses: plain, a porch, shutters, pots by the door)
  const cottage = (kind === 'house' || kind === 'bighouse') && !ST.windows && (ST.wall || 'plaster') === 'plaster' && !o.style && !o.glass; // (Gemini reference: the plaster town cottages)
  const win = (wx) => {
    const wy = wyU ?? wyLow;
    if (ST.lit) {
      const wy2 = wy + 1;
      S.rect(wx - 1, wy2 - 1, 14, 13, C.ink);
      S.rect(wx, wy2, 12, 11, [250, 196, 96]);
      S.rect(wx + 1, wy2 + 1, 4, 4, [255, 236, 170]);
      S.rect(wx + 5, wy2, 2, 11, [60, 36, 22]);
      S.rect(wx, wy2 + 5, 12, 1, [60, 36, 22]);
      S.rect(wx - 2, wy2 + 11, 16, 2, WOOD[0]);
      return;
    } // (Duskhollow's cottage: warm lamplight)
    if (ST.windows === 'porthole') {
      for (let yy = -5; yy <= 5; yy++)
        for (let xx = -5; xx <= 5; xx++) {
          const d = Math.hypot(xx, yy);
          if (d > 5.5) continue;
          S.put(wx + 6 + xx, wy + 5 + yy, d > 4.5 ? WOOD[0] : d > 3.6 ? [200, 170, 90] : yy < -1 ? GLASS[2] : GLASS[1]);
        }
      return;
    }
    if (ST.windows === 'shop') {
      S.rect(wx - 2, wy - 2, 16, 14, WOOD[0]);
      S.rect(wx - 1, wy - 1, 14, 12, GLASS[2]);
      for (let i = 0; i < 3; i++) {
        S.rect(wx, wy + 2 + i * 4, 12, 1, WOOD[2]);
        for (let k = 0; k < 4; k++)
          S.rect(
            wx + 1 + k * 3,
            wy + i * 4,
            2,
            2,
            [
              [232, 52, 28],
              [248, 216, 72],
              [90, 200, 120],
              [60, 100, 200],
            ][(k + i) % 4],
          );
      }
      return;
    }
    if (cottage) {
      /* (Gemini reference, Brackwater: slatted dark-wood windows between brown shutters, flower boxes spilling over) */
      for (const sx of [wx - 4, wx + 13]) {
        S.rect(sx, wy - 1, 4, 12, C.ink);
        S.rect(sx + 1, wy, 2, 10, [112, 66, 36]);
        for (let k = 1; k < 10; k += 2) S.rect(sx + 1, wy + k, 2, 1, [76, 44, 24]);
        S.put(sx + 1, wy, [150, 96, 56]);
      }
      S.rect(wx - 1, wy - 1, 14, 11, WOOD[0]);
      for (let k = 0; k < 9; k++) S.rect(wx, wy + k, 12, 1, k % 2 ? [70, 42, 26] : [104, 64, 38]);
      S.rect(wx + 5, wy, 2, 9, WOOD[0]);
      S.rect(wx, wy, 12, 1, [138, 92, 56]);
      S.rect(wx - 2, wy + 10, 16, 4, C.ink);
      S.rect(wx - 1, wy + 10, 14, 3, [116, 72, 40]);
      S.rect(wx - 1, wy + 10, 14, 1, [156, 104, 60]);
      const FL = [
        [236, 96, 150],
        [250, 214, 70],
        [96, 140, 232],
        [176, 104, 224],
        [248, 246, 236],
        [240, 120, 70],
      ];
      for (let i = 0; i < 16; i++) {
        const fx = wx - 1 + Math.floor(hash(wx + i, wy, 905) * 14),
          fy = wy + 5 + Math.floor(hash(wx, wy + i, 906) * 5);
        S.put(fx, fy + 1, i & 1 ? [60, 128, 50] : [40, 96, 36]);
      }
      for (let i = 0; i < 9; i++) {
        const fx = wx - 1 + Math.min(12, Math.round(i * 1.6)),
          fy = wy + 6 + Math.floor(hash(wx + i, wy, 907) * 3),
          col = FL[Math.floor(hash(wx * 3 + i, wy, 908) * FL.length)];
        S.rect(fx, fy, 2, 2, col);
        S.put(fx, fy, mix(col, [255, 255, 255], 0.35));
      }
      for (let i = 0; i < 4; i++)
        S.put(wx - 2 + Math.floor(hash(i, wx, 909) * 16), wy + 13, [50, 112, 44]); /* (a leaf hanging over the box) */
      return;
    }
    if (VAR >= 0 && !(o.boxes === 'green' && VAR === 0)) {
      const shc = o.boxes === 'green' ? R[1] : [70, 40, 30];
      S.rect(wx - 4, wy - 1, 3, 11, C.ink);
      S.rect(wx - 3, wy, 1, 9, shc);
      S.rect(wx + 13, wy - 1, 3, 11, C.ink);
      S.rect(wx + 14, wy, 1, 9, shc);
    } /* (Corriden, blind round 4: o.boxes 'green': shutters in the roof's colour, some houses none) */ /* (reference: dark shutters on the town houses) */
    S.rect(wx - 1, wy - 1, 14, 11, WOOD[0]);
    S.rect(wx, wy, 12, 9, GLASS[1]);
    S.rect(wx, wy, 12, 3, GLASS[2]);
    S.rect(wx + 1, wy + 1, 3, 1, GLASS[3]);
    S.rect(wx + 1, wy + 5, 2, 1, GLASS[2]);
    if (ST.windows !== 'glass') {
      S.rect(wx + 5, wy, 2, 9, WOOD[2]);
      S.rect(wx, wy + 4, 12, 1, WOOD[2]);
    }
    if (o.boxes === 'green') {
      S.rect(wx - 2, wy + 9, 16, 4, C.ink);
      S.rect(wx - 1, wy + 10, 14, 2, [112, 74, 42]);
      S.rect(wx - 1, wy + 10, 14, 1, [146, 100, 58]);
      for (let i = 0; i < 14; i++) {
        const hh = 1 + Math.floor(hash(wx + i, wy, 915) * 2.4);
        S.rect(wx - 1 + i, wy + 10 - hh, 1, hh, i & 1 ? [70, 140, 52] : [48, 108, 40]);
      }
      if (hash(wx, wy, 916) < 0.5) S.put(wx + 3 + Math.floor(hash(wx, wy, 917) * 6), wy + 8, [244, 236, 220]);
      return;
    } /* (Corriden, blind round 4: Gemini's plain green planter strips under the windows) */
    if (!gymish && kind !== 'center' && kind !== 'mart') {
      S.rect(wx - 2, wy + 9, 16, 2, WOOD[1]);
      S.rect(wx - 2, wy + 9, 16, 1, WOOD[3]);
      S.rect(wx - 2, wy + 11, 16, 4, [96, 62, 34]);
      S.rect(wx - 2, wy + 11, 16, 1, [140, 96, 54]);
      for (let i = 0; i < 7; i++) {
        const col = [
          [232, 72, 80],
          [248, 216, 72],
          [190, 120, 230],
          [248, 248, 240],
        ][(i + (wx >> 2)) % 4];
        S.put(wx - 1 + i * 2, wy + 8 + (i & 1), [50, 110, 40]);
        S.rect(wx - 1 + i * 2, wy + 9 - (i & 1), 2, 2, col);
      }
    } /* (reference: full, colourful flower boxes) */
  };
  const doorW = ST.door === 'double' || ST.door === 'glass' ? 2 : 1;
  if (wallH >= 46)
    for (let i = 0; i < w; i++) {
      if (ST.sign && Math.abs(i - door) <= 1) continue;
      if (ST.pillars && (i === 0 || i === w - 1)) continue;
      if (ST.columns) continue;
      wyU = wy0 + 8;
      win(x0 + i * T + 2);
      wyU = null;
    }
  for (let i = 0; i < w; i++) {
    if (Math.abs(i - door) <= (doorW > 1 ? 1 : 0)) continue;
    if (ST.pillars && (i === 0 || i === w - 1)) continue;
    if (ST.columns) continue;
    win(x0 + i * T + 2);
  }
  // the door
  const dy0 = H - foot - (gymish ? 26 : 21);
  if (ST.door === 'glass') {
    // sliding glass doors under the awning (the Center, the Mart)
    const gx = dx - 6;
    S.rect(gx, dy0 - 1, 28, H - foot - dy0 + 1, C.ink);
    S.rect(gx + 1, dy0, 26, H - foot - dy0, GLASS[1]);
    S.rect(gx + 1, dy0, 26, 4, GLASS[2]);
    S.rect(gx + 13, dy0, 2, H - foot - dy0, [200, 204, 212]);
    for (let k = 0; k < 4; k++) S.rect(gx + 3 + k * 6, dy0 + 6 + k * 3, 3, 1, GLASS[3]);
  } else if (ST.door === 'double' || ST.door === 'arch') {
    const gx = dx - 6,
      gw = 28,
      arch = ST.door === 'arch';
    for (let y = dy0 - 1; y < H - foot; y++)
      for (let x = gx; x < gx + gw; x++) {
        const ay = arch ? Math.sqrt(Math.max(0, 1 - ((x - gx - gw / 2) / (gw / 2)) ** 2)) * 6 : 0;
        if (y < dy0 - 1 + 6 - ay) continue;
        const inner = x > gx && x < gx + gw - 1 && y > dy0 - 1 + 6 - ay;
        S.put(x, y, !inner ? C.ink : x === gx + gw / 2 || x === gx + gw / 2 - 1 ? WOOD[0] : (x - gx) % 7 === 3 ? WOOD[1] : WOOD[2]);
      }
    S.put(gx + gw / 2 - 3, dy0 + 14, [240, 208, 96]);
    S.put(gx + gw / 2 + 2, dy0 + 14, [240, 208, 96]);
  } else if (cottage) {
    /* (Gemini reference: a dark panelled door, a small arched lattice window, a brass knob, a lamp) */
    S.rect(dx + 1, dy0 - 1, 14, 22, C.ink);
    S.rect(dx + 2, dy0, 12, 21, [92, 54, 30]);
    S.rect(dx + 3, dy0 + 1, 1, 19, [124, 78, 44]);
    for (let y = 0; y < 6; y++)
      for (let x = 0; x < 8; x++) {
        const ay = Math.sqrt(Math.max(0, 1 - ((x - 3.5) / 4) ** 2)) * 3;
        if (y < 3 - ay) continue;
        S.put(dx + 4 + x, dy0 + 2 + y, x === 3 || x === 4 || y === 3 ? [150, 104, 62] : [44, 34, 36]);
      }
    S.rect(dx + 4, dy0 + 10, 3, 8, [72, 40, 22]);
    S.rect(dx + 9, dy0 + 10, 3, 8, [72, 40, 22]);
    S.rect(dx + 4, dy0 + 10, 3, 1, [124, 78, 44]);
    S.rect(dx + 9, dy0 + 10, 3, 1, [124, 78, 44]);
    S.put(dx + 11, dy0 + 9, [240, 208, 96]);
    S.rect(dx + 16, dy0 + 2, 3, 4, [64, 56, 48]);
    S.rect(dx + 17, dy0 + 3, 1, 2, [255, 236, 160]);
    if (VAR === 3)
      for (const px of [dx - 5, dx + 17]) {
        S.rect(px, H - foot - 6, 5, 6, C.ink);
        S.rect(px + 1, H - foot - 5, 3, 5, [176, 96, 60]);
        S.rect(px, H - foot - 9, 5, 3, [70, 140, 60]);
        S.put(px + 2, H - foot - 10, [240, 120, 140]);
      }
  } else {
    S.rect(dx + 1, dy0 - 1, 14, 22, WOOD[0]);
    S.rect(dx + 2, dy0, 12, 21, WOOD[1]);
    S.rect(dx + 3, dy0 + 1, 10, 19, WOOD[2]);
    S.rect(dx + 4, dy0 + 2, 8, 6, GLASS[2]);
    S.rect(dx + 4, dy0 + 2, 8, 2, GLASS[3]);
    S.rect(dx + 4, dy0 + 10, 3, 8, WOOD[1]);
    S.rect(dx + 9, dy0 + 10, 3, 8, WOOD[1]);
    S.put(dx + 11, dy0 + 11, [240, 208, 96]);
    S.rect(dx + 16, dy0 + 2, 3, 4, [64, 56, 48]);
    S.rect(dx + 17, dy0 + 3, 1, 2, [255, 236, 160]);
    if (VAR === 1) {
      S.rect(dx - 4, dy0 - 7, 24, 4, C.ink);
      S.rect(dx - 3, dy0 - 6, 22, 2, R[2]);
      S.rect(dx - 3, dy0 - 4, 22, 1, R[0]);
      for (const px of [dx - 3, dx + 17]) {
        S.rect(px, dy0 - 3, 2, H - foot - dy0 + 3, WOOD[0]);
        S.rect(px, dy0 - 3, 1, H - foot - dy0 + 3, WOOD[2]);
      }
    }
    if (VAR === 3)
      for (const px of [dx - 5, dx + 17]) {
        S.rect(px, H - foot - 6, 5, 6, C.ink);
        S.rect(px + 1, H - foot - 5, 3, 5, [176, 96, 60]);
        S.rect(px, H - foot - 9, 5, 3, [70, 140, 60]);
        S.put(px + 2, H - foot - 10, [240, 120, 140]);
      }
  }
  S.rect(dx - 1 - (doorW > 1 ? 6 : 0), H - 3, 18 + (doorW > 1 ? 12 : 0), 3, STONE[2]);
  S.rect(dx - 1 - (doorW > 1 ? 6 : 0), H - 1, 18 + (doorW > 1 ? 12 : 0), 1, STONE[0]);
  // an awning over the door and the shop front (the Center, the Mart): stripes, a scalloped edge, its shadow
  if (ST.awning) {
    const ax0 = x0 + 4,
      ax1 = x1 - 4,
      ay = wy0 + 4;
    for (let y = 0; y < 6; y++)
      for (let x = ax0; x < ax1; x++)
        S.put(x, ay + y, y === 5 ? (x % 4 < 2 ? ST.awning[0] : C.ink) : Math.floor((x - ax0) / 5) % 2 ? ST.awning[1] : ST.awning[0]);
    for (let x = ax0; x < ax1; x++) {
      const i = ((ay + 6) * W + x) * 4;
      S.d[i] *= 0.75;
      S.d[i + 1] *= 0.72;
      S.d[i + 2] *= 0.72;
    }
  }
  // the town buildings' signs over the door
  if (ST.sign && ST.sign !== 'lab') {
    const sw = 24,
      sx = Math.round(dx + 8 - sw / 2) - (doorW > 1 ? 0 : 0) + (doorW > 1 ? 0 : 0),
      sy = wy0 + (ST.awning ? 12 : 4) - (gymish ? -2 : 0),
      plate = ST.plate || (ST.sign === 'center' ? [244, 244, 246] : ST.sign === 'mart' ? [60, 100, 200] : [40, 40, 52]);
    S.rect(sx, sy, sw, 12, C.ink);
    S.rect(sx + 1, sy + 1, sw - 2, 10, plate);
    if (ST.sign === 'center') {
      const H = [
        [9, 3, 2],
        [13, 3, 2],
        [8, 4, 8],
        [8, 5, 8],
        [9, 6, 6],
        [10, 7, 4],
        [11, 8, 2],
      ];
      for (const [x, y, w] of H) S.rect(sx + x, sy + y, w, 1, [222, 70, 96]);
    } // (a heart on the sign, not a red cross: the Red Cross emblem is protected, and the cross was the games' look)
    if (ST.sign === 'mart') {
      S.rect(sx + 8, sy + 4, 8, 6, [244, 244, 246]);
      S.rect(sx + 10, sy + 2, 4, 3, [244, 244, 246]);
      S.rect(sx + 11, sy + 3, 2, 2, [60, 100, 200]);
    }
    if (ST.sign === 'gym') {
      for (let i = 0; i < 4; i++) S.rect(sx + 12 - i, sy + 2 + i, 1 + i * 2, 1, [240, 200, 72]);
      for (let i = 0; i < 4; i++) S.rect(sx + 9 + i, sy + 6 + i, 7 - i * 2, 1, [200, 150, 40]);
    }
  }
  if (ST.sign === 'lab' || (o.sign && kind === 'house')) {
    const sx = x1 - 30,
      sy = wy0 + 6;
    S.rect(sx, sy, 26, 9, WOOD[0]);
    S.rect(sx + 1, sy + 1, 24, 7, [244, 240, 226]);
    /* (polish: the board says LAB, 3x5 letters, not a blank bar) */ const GL3 = {
      L: ['100', '100', '100', '100', '111'],
      A: ['010', '101', '111', '101', '101'],
      B: ['110', '101', '110', '101', '110'],
    };
    [...'LAB'].forEach((ch, i) =>
      GL3[ch].forEach((row, yy) =>
        [...row].forEach((v, xx) => {
          if (v === '1') S.put(sx + 7 + i * 4 + xx, sy + 2 + yy, R[1]);
        }),
      ),
    );
  }
  if (cottage && hash(o.x, o.y, 911) < 0.65) {
    const left = hash(o.x, o.y, 912) < 0.6,
      ix = left ? x0 + 1 : x1 - 9; /* (Gemini reference: ivy climbing a corner of the wall) */
    for (let k = 0; k < 26; k++) {
      const vx = ix + Math.floor(hash(k, o.x, 913) * 8),
        vy = H - foot - 1 - Math.floor(hash(k, o.y, 914) ** 1.6 * 14);
      S.put(vx, vy, k % 3 ? [56, 116, 48] : [96, 160, 70]);
      if (k % 4 === 0) S.put(vx + 1, vy, [40, 90, 36]);
    }
  }
  if (ST.vines)
    for (let k = 0; k < 9; k++) {
      const vx = x0 + 2 + Math.floor(hash(k, 1, 63) * (W - 10));
      for (let y = wy0 + 3; y < wy0 + 6 + hash(k, 2, 63) * 18; y++)
        S.put(vx + Math.round(Math.sin(y * 0.5 + k)), y, y & 3 ? [60, 130, 60] : [110, 180, 80]);
    }
  // the roof: tapering back, shingle rows; or flat (a parapet); a dome on top for some gyms
  for (let j = 0; j < roofH; j++) {
    const yy = wy0 - 1 - j,
      k = j / roofH,
      half = W / 2 - (ST.flat ? 1 : k * 6);
    for (let x = Math.round(cx - half); x < cx + half; x++) {
      const row = Math.floor(j / 5),
        tile = (x + 400 + (row & 1) * 4) % 8;
      let c = ST.flat
        ? j < 3 || j > roofH - 4
          ? R[1]
          : (x + j) % 9 === 0
            ? R[1]
            : R[2]
        : j % 5 === 0
          ? R[1]
          : tile === 0
            ? R[1]
            : j % 5 === 1
              ? R[3]
              : R[2];
      if (ST.waves && !ST.flat && j % 5 === 2 && (x + row * 3) % 6 < 3) c = R[4];
      if (hash(x >> 2, row, 62) < 0.12 && c === R[2]) c = R[3];
      if (!ST.flat && j % 5 >= 2 && hash(x >> 2, row, 65) < 0.18) c = mix(c, R[1], 0.5); /* (reference B: uneven shingles) */
      if ((kind === 'house' || kind === 'bighouse') && !ST.flat && roofName !== 'sand' && roofName !== 'snow' && o.mossy) {
        const mo = smooth(x + o.x * 7, j + o.y * 5, 7, 66),
          mT = typeof o.mossy === 'number' ? o.mossy : 0.68;
        if (mo > mT && j > 2 && j < roofH - 3)
          c = BAYER[(yy & 3) * 4 + (x & 3)] < (mo - mT) * 5 ? [70, 104, 44] : mix(c, [96, 120, 56], 0.45);
      } /* (reference B: moss on old roofs) */
      if (x < cx - half + 3) c = mix(c, R[4], 0.35);
      if (x > cx + half - 5) c = mix(c, R[0], 0.45);
      if (j < 3) c = j === 0 ? R[0] : j === 1 ? R[1] : mix(R[2], R[0], 0.3);
      if (j >= roofH - 3) c = j === roofH - 1 ? R[0] : R[4];
      S.put(x, yy, c);
    }
  }
  if (ST.icicles)
    for (let x = x0 + 1; x < x1 - 1; x += 3) {
      const l = 2 + Math.floor(hash(x, 3, 64) * 5);
      for (let y = 0; y < l; y++) S.put(x, wy0 + 1 + y, y === l - 1 ? [255, 255, 255] : [200, 232, 250]);
    }
  if (ST.dome) {
    const D = ST.dome,
      dr = Math.min(roofH - 2, Math.floor(W / 4)),
      dcy = wy0 - 2;
    for (let y = -dr; y <= 0; y++)
      for (let x = -dr * 1.4; x <= dr * 1.4; x++) {
        const d = Math.hypot(x / 1.4, y);
        if (d > dr) continue;
        const sh = 0.6 - ((x / 1.4) * 0.5 + y * 0.6) / dr;
        S.put(Math.round(cx + x), dcy + y, d > dr - 1 ? C.ink : sh > 0.9 ? [255, 255, 255] : sh > 0.5 ? D[0] : sh > 0.15 ? D[1] : D[2]);
      }
    for (let x = -dr * 1.4; x <= dr * 1.4; x += 4)
      S.put(Math.round(cx + x), dcy - Math.round(Math.sqrt(Math.max(0, dr * dr - (x / 1.4) ** 2)) * 0.6), D[2]);
  }
  // chimneys
  for (let k = 0; k < (ST.chimneys ?? (kind === 'house' || kind === 'bighouse' ? 1 : 0)); k++) {
    const chx = Math.round(W * (0.7 - k * 0.42)),
      chy = wy0 - roofH + 4;
    if (cottage) {
      /* (Gemini reference: brick chimneys, or grey stone with a dark cap) */
      const brick = o.brick ?? hash(o.x, o.y, 910) < 0.5,
        /* (o.brick: a chimney as the Gemini piece draws it, the Weather Tower's) */ BR = brick
          ? [
              [96, 52, 40],
              [150, 78, 54],
              [182, 104, 72],
            ]
          : [
              [84, 80, 78],
              [128, 124, 118],
              [164, 158, 150],
            ];
      S.rect(chx - 1, chy - 6, 11, 17, C.ink);
      for (let y = chy - 3; y < chy + 10; y++)
        for (let x = chx; x < chx + 9; x++) {
          const row = Math.floor((y - chy) / 3),
            seam = (y - chy + 30) % 3 === 2 || (x - chx + (row & 1) * 2) % 4 === 0;
          S.put(x, y, seam ? BR[0] : x < chx + 2 ? BR[2] : x > chx + 6 ? mix(BR[1], BR[0], 0.4) : BR[1]);
        }
      S.rect(chx - 1, chy - 6, 11, 3, [58, 52, 50]);
      S.rect(chx, chy - 6, 9, 1, [110, 104, 98]);
      S.rect(chx + 2, chy - 5, 5, 1, [30, 26, 26]);
      continue;
    }
    S.rect(chx, chy - 5, 9, 15, STONE[0]);
    S.rect(chx + 1, chy - 4, 7, 13, STONE[2]);
    S.rect(chx + 1, chy - 4, 7, 1, [200, 192, 180]);
    S.rect(chx, chy - 6, 9, 2, [72, 64, 60]);
    S.rect(chx + 1, chy - 6, 7, 1, [40, 34, 32]);
  }
  // the roof emblem: a green leaf on the healing center (was a Poké Ball: Sondre 2026-11-29, no designs from the games), the gym's type sign on a disc
  if (ST.emblem) {
    const ex = Math.round(cx),
      ey = Math.round(wy0 - roofH * (ST.dome ? 0.82 : 0.55)),
      r = Math.min(8, Math.floor(roofH / 3));
    for (let y = -r; y <= r; y++)
      for (let x = -r; x <= r; x++) {
        const d = Math.hypot(x, y * 1.15);
        if (d > r) continue;
        let c = d > r - 1.2 ? C.ink : [244, 236, 210];
        if (ST.emblem === 'ball')
          c =
            d > r - 1.2
              ? C.ink
              : Math.abs(x + y * 0.6) < r * 0.45 && Math.abs(x - y * 1.1) < r * 0.75
                ? Math.abs(x - y) < 0.8
                  ? [40, 110, 60]
                  : [90, 190, 110]
                : [244, 244, 246]; // (the healing center's mark: a green leaf on white, an original sign, not a Poké Ball)
        else if (d <= r - 1.2) {
          const E = {
            wing: [120, 170, 230],
            leaf: [90, 170, 80],
            drop: [60, 130, 220],
            sun: [240, 180, 60],
            flame: [240, 100, 40],
            gear: [150, 158, 172],
            eye: [170, 110, 220],
            flake: [150, 210, 245],
            badge: [240, 200, 72],
          }[ST.emblem] || [240, 200, 72];
          const inside =
            ST.emblem === 'gear'
              ? (d < r * 0.55 || (d < r - 1.4 && Math.floor((Math.atan2(y, x) + 4) * 2.5) % 2 === 0)) && d > 1.5
              : ST.emblem === 'flake'
                ? Math.abs(x) < 1 || Math.abs(y) < 1 || Math.abs(Math.abs(x) - Math.abs(y)) < 1
                : ST.emblem === 'eye'
                  ? Math.abs(y) < r * 0.45 * Math.sqrt(1 - (x / r) ** 2)
                  : ST.emblem === 'flame'
                    ? y > -r * 0.8 + Math.abs(x) * 0.9
                    : ST.emblem === 'drop'
                      ? y > -r + Math.abs(x) * 1.5
                      : true;
          c = inside ? E : [40, 40, 52];
          if (ST.emblem === 'eye' && d < 2) c = C.ink;
        }
        S.put(ex + x, ey + y, c);
      }
  }
  // animated bits, drawn each frame over the sprite (x, y: the sprite's top-left on the map)
  const bits = [];
  if (ST.turbine)
    bits.push((c, X, Y, f) => {
      const tx = X + Math.round(W * 0.78),
        ty = Y + 4;
      c.fillStyle = '#9aa4b4';
      c.fillRect(tx - 1, ty, 2, 18);
      for (let k = 0; k < 3; k++) {
        const a = f * 0.06 + k * 2.094;
        c.strokeStyle = '#f4f6fa';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(tx, ty);
        c.lineTo(tx + Math.cos(a) * 9, ty + Math.sin(a) * 9);
        c.stroke();
      }
      c.fillStyle = '#3a4050';
      c.fillRect(tx - 1, ty - 1, 3, 3);
    });
  if (ST.chimneys)
    bits.push((c, X, Y, f) => {
      for (let k = 0; k < ST.chimneys; k++) {
        const chx = X + Math.round(W * (0.7 - k * 0.42)) + 4,
          chy = Y + wy0 - roofH - 2;
        for (let i = 0; i < 4; i++) {
          const t = ((f + i * 25 + k * 13) % 100) / 100;
          c.fillStyle = `rgba(${ST.smoke || '200,200,205'},${(ST.smoke ? 0.8 : 0.5) * (1 - t)})`;
          c.beginPath();
          c.arc(
            chx + Math.sin((f + i * 30) * 0.03) * 3 + t * 6,
            chy - t * (ST.smoke ? 34 : 26),
            2 + t * (ST.smoke ? 7 : 5),
            0,
            Math.PI * 2,
          );
          c.fill();
        }
      }
    });
  if (ST.lanterns)
    bits.push((c, X, Y, f) => {
      for (const lx of [dx - 10, dx + 24]) {
        const k = 0.6 + Math.sin(f * 0.15 + lx) * 0.25,
          px = X + lx,
          py = Y + H - foot - 22;
        c.fillStyle = `rgba(255,170,60,${0.25 * k})`;
        c.beginPath();
        c.arc(px + 2, py + 3, 8, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#3a2a20';
        c.fillRect(px, py - 2, 5, 1);
        c.fillStyle = `rgb(255,${Math.round(150 + 60 * k)},70)`;
        c.fillRect(px, py, 5, 7);
        c.fillStyle = '#3a2a20';
        c.fillRect(px + 2, py + 7, 1, 13);
      }
    });
  return { cv: S.done(), W, H, over, OH, extra: bits.length ? (c, X, Y, f) => bits.forEach((b) => b(c, X, Y, f)) : null };
}

// ---------------------------------------------------------------- the whole map
// the story's state the painted pieces read (ow.js sets it each frame): the windmills' sails stop while Team Harness's clamp holds
export const WORLD_STATE = { sailsStill: false };
// the overworld's tree sprites, for the 2.5D battles' backdrop (web/view3d/index.js asterraBack)
export const owTrees = () => {
  const S = sprites();
  return { trees: S.treesR1.map((t) => t.cv), pines: S.pines };
}; // (canvases; Route 1's Gemini crowns)
export function paintMap(map) {
  const W = map.w * T,
    H = map.h * T,
    SP = sprites(),
    items = [];
  const at = (x, y) => map.at(Math.floor(x / T), Math.floor(y / T));
  // a smooth field over the tiles: 1 inside tiles of a kind, 0 outside, blended between tile centres (rounded corners), with a
  // wobble so no edge is a ruler line
  // (the blind judges, round 4: "a translucent coloured blob sits below most doors: blue in Emberfall, green in Ironvale, brown in
  //  Mistral". The one or two path tiles under a house's door were painted as an island of dirt on whatever ground the town has.
  //  They are walked on as before; they are no longer painted, the town's own ground runs up to the door)
  const stub = new Set();
  if (!map.indoor) {
    const DIRT = 'pD=',
      isD = (a, b) => a >= 0 && b >= 0 && a < map.w && b < map.h && DIRT.includes(map.at(a, b));
    for (const o of map.objects || []) {
      if (o.door == null) continue;
      const by = o.y + (o.h || 1);
      for (let bx = o.x; bx < o.x + (o.w || 1); bx++) {
        if (!isD(bx, by) || stub.has(by * map.w + bx)) continue;
        const comp = [],
          seen = new Set([by * map.w + bx]),
          st = [[bx, by]];
        while (st.length && comp.length <= 2) {
          const [a, b] = st.pop();
          comp.push([a, b]);
          for (const [i, j] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ])
            if (isD(a + i, b + j) && !seen.has((b + j) * map.w + a + i)) {
              seen.add((b + j) * map.w + a + i);
              st.push([a + i, b + j]);
            }
        }
        if (comp.length <= 2 && !st.length) for (const [a, b] of comp) stub.add(b * map.w + a);
      }
    }
  }
  const field =
    (set, wob = 0.14, k = 0, big = 0) =>
    (x, y) => {
      const fx = x / T - 0.5,
        fy = y / T - 0.5,
        ix = Math.floor(fx),
        iy = Math.floor(fy),
        tx = fx - ix,
        ty = fy - iy;
      const v = (i, j) => {
        const a = Math.max(0, Math.min(map.w - 1, i)),
          b = Math.max(0, Math.min(map.h - 1, j));
        return set.includes(map.at(a, b)) && !(stub.size && stub.has(b * map.w + a)) ? 1 : 0;
      }; // (the edge tile carries on past the map)
      const a = v(ix, iy),
        b = v(ix + 1, iy),
        c = v(ix, iy + 1),
        d = v(ix + 1, iy + 1);
      return (
        a +
        (b - a) * tx +
        (c - a) * ty +
        (a - b - c + d) * tx * ty +
        (smooth(x, y, 5, 70 + k) - 0.5) * wob * 2 +
        (big ? (smooth(x, y, 22, 170 + k) - 0.5) * big * 2 : 0)
      );
    };
  const [ground, g] = mk(W, H),
    im = g.createImageData(W, H),
    d = im.data;
  const set = (X, Y, c) => {
    if (X < 0 || Y < 0 || X >= W || Y >= H) return;
    const i = (Y * W + X) * 4;
    d[i] = c[0];
    d[i + 1] = c[1];
    d[i + 2] = c[2];
    d[i + 3] = 255;
  };
  const get = (X, Y) => {
    const i = (Y * W + X) * 4;
    return [d[i], d[i + 1], d[i + 2]];
  };
  const kind = new Uint8Array(W * H); // which kind of ground each pixel is (GL ids)
  let wallAtG = null; // (the raised ground's pixels, kept for the cave pass)
  // a soft contact shadow: an ellipse, darkest under the object, fading out (polish 2026-11-27: things sit on the ground)
  const contact = (cx, cy, rx, ry, a) => {
    for (let Y = Math.floor(cy - ry - 1); Y <= cy + ry + 1; Y++)
      for (let X = Math.floor(cx - rx - 1); X <= cx + rx + 1; X++) {
        const q = ((X + 0.5 - cx) / rx) ** 2 + ((Y + 0.5 - cy) / ry) ** 2;
        if (q <= 1) shadeAt(X, Y, a * (1 - q * 0.6));
      }
  };
  const wallCrystals = [];
  // a soft shadow toward the ground's own dark tone (the town's green shade on grass, a warm brown on sand, blue on snow...)
  const shadeAt = (X, Y, k) => {
    if (X < 0 || Y < 0 || X >= W || Y >= H) return;
    set(
      X,
      Y,
      mix(
        get(X, Y),
        map.indoor
          ? [40, 24, 12]
          : map.id === 'duskhollow'
            ? [6, 12, 22]
            : map.id === 'emberfall'
              ? [16, 10, 12]
              : map.id === 'mirrormere' && KIND_NAME[kind[Y * W + X]] !== 'water'
                ? [64, 40, 120]
                : SHADE[KIND_NAME[kind[Y * W + X]]] || C.shade,
        GEM_TEMPERATE.has(map.id) ? k * 0.8 : k,
      ),
    );
  }; // (Route 1, blind round 4: lighter cast shadows)   // (Duskhollow: night shadows, near black)

  if (map.indoor) paintIndoor(map, set);
  else {
    // the ground in layers: the biome's base everywhere, then each kind of ground over it with an organic edge (a smooth field
    // over its tiles, as the paths), the higher layer winning where two meet
    const base = BIOME_BASE[map.biome] || 'grass',
      present = new Set();
    for (let ty = 0; ty < map.h; ty++)
      for (let tx = 0; tx < map.w; tx++) {
        const g0 = TILE_GROUND[map.at(tx, ty)];
        if (g0 && g0 !== base) present.add(g0);
      }
    const kinds = [...present].sort((a, b) => GL[b].layer - GL[a].layer);
    const fields = Object.fromEntries(
      kinds.map((k, j) => [
        k,
        field(
          Object.keys(TILE_GROUND)
            .filter((c) => TILE_GROUND[c] === k || (GL[k].under || '').includes(c))
            .join(''),
          map.id === 'mossgrove' && k === 'dirt' ? 0.07 : (GL[k].wob ?? 0.14),
          /* (Mossgrove, blind round 1: Gemini's trail edges smooth and rounded, not jagged) */ j + 3,
          map.biome === 'cave' && ['water', 'deep', 'ice'].includes(k)
            ? 0.5
            : map.id === 'route6' && k === 'sand'
              ? 0.3 /* (round 4: "the island's grass is a perfect axis-aligned rectangle on the sand": Route 6's sand meets its grass and its sea in a slow wobble) */
              : GL[k].big || 0,
        ),
      ]),
    ); // (cave review: pools and ice in rounded shapes, not boxes)
    for (let Y = 0; Y < H; Y++)
      for (let X = 0; X < W; X++) {
        const x = X + 0.5,
          y = Y + 0.5,
          i = Y * W + X;
        let k = base,
          f = 1;
        for (const kk of kinds) {
          const v = fields[kk](x, y);
          if (v > (GL[kk].at ?? 0.5)) {
            k = kk;
            f = v;
            break;
          }
        }
        if (k === 'sky' && base === 'sky') {
          // (a peak in the sky: where two kinds of ground meet, the gap between their wobbly edges showed the sky as a bright blue fringe round every path. Inside the rock the gap takes the tile's own ground: the blind visual review, 2026-12-06, Highcrest Spire)
          const tx = X >> 4,
            ty = Y >> 4,
            SKYISH = new Set(['sky', 'cloud', 'stormsky']),
            land = (a, b) => {
              const ch = map.at(a, b),
                q = TILE_GROUND[ch];
              return ch != null && ch !== '.' && !SKYISH.has(q);
            };
          const gOf = (a, b) => {
              const q = TILE_GROUND[map.at(a, b)];
              return q && !SKYISH.has(q) && GL[q] && kinds.includes(q) ? q : null;
            },
            g = gOf(tx, ty) || gOf(tx, ty + 1) || gOf(tx - 1, ty) || gOf(tx + 1, ty) || gOf(tx, ty - 1);
          if (
            g &&
            land(tx, ty) &&
            land(tx - 1, ty) &&
            land(tx + 1, ty) &&
            land(tx, ty - 1) &&
            land(tx, ty + 1) &&
            land(tx - 1, ty - 1) &&
            land(tx + 1, ty - 1) &&
            land(tx - 1, ty + 1) &&
            land(tx + 1, ty + 1)
          ) {
            k = g;
            f = 1;
          }
        }
        kind[i] = GL[k].id;
        set(X, Y, GL[k].px(x, y, X, Y, f, fields, map));
      }
    // water's edge (polish 2026-11-27): the land above a pond or river gets a dark lip and throws a soft shadow onto the water; on the
    // other sides a broken line of foam, then lighter shallows: banks, not a cut line
    if (present.has('water')) {
      const isWat = (i) => kind[i] === GL.water.id || kind[i] === GL.deep.id;
      const src = new Uint8ClampedArray(d),
        getS = (X, Y) => {
          const i = (Y * W + X) * 4;
          return [src[i], src[i + 1], src[i + 2]];
        };
      const vu = new Uint8Array(W * H); // water pixels: how far up the sand of a beach is (0: no beach within 24 px)
      for (let Y = 2; Y < H - 2; Y++)
        for (let X = 0; X < W; X++) {
          const i = Y * W + X;
          if (!isWat(i)) continue;
          for (let k = 1; k <= 24 && Y - k >= 0; k++)
            if (!isWat(i - k * W)) {
              if (KIND_NAME[kind[i - k * W]] === 'sand') vu[i] = k;
              break;
            }
        }
      for (let Y = 2; Y < H - 2; Y++)
        for (let X = 2; X < W - 2; X++) {
          const i = Y * W + X;
          if (!isWat(i) && KIND_NAME[kind[i]] === 'sand' && map.biome !== 'cave' && !GEM_TEMPERATE.has(map.id)) {
            /* (Route 1, blind round 3: its pond's sand stays pale cream to the water) */ let dD = 0;
            for (let k = 1; k <= 16 && Y + k < H; k++)
              if (isWat(i + k * W)) {
                dD = k;
                break;
              } /* (Gemini reference: a golden wet band above the surf) */
            if (dD)
              set(
                X,
                Y,
                mix(
                  getS(X, Y),
                  hash(X, Y, 923) < 0.08 ? C.sandD : C.sandWet,
                  map.id === 'brackwater' && X > W * 0.44 + 30
                    ? dD <= 2
                      ? 0.9
                      : Math.max(0, 0.6 * (1 - (dD - 2) / 5))
                    : dD <= 3
                      ? 0.95
                      : 0.85 * (1 - (dD - 3) / 14) + 0.1,
                ),
              );
            continue;
          } /* (Brackwater, Gemini replica: a thin darker wet line at the water, not a wide golden band) */
          if (!isWat(i)) {
            if (map.biome === 'cave' && (isWat(i + W) || isWat(i - 1) || isWat(i + 1) || isWat(i - W) || isWat(i + 2 * W)))
              set(X, Y, mix(getS(X, Y), [30, 26, 24], 0.45));
            else if (
              (isWat(i + W) || isWat(i - 1) || isWat(i + 1) || isWat(i - W)) &&
              KIND_NAME[kind[i]] !== 'sand' &&
              KIND_NAME[kind[i]] !== 'dirt'
            )
              set(
                X,
                Y,
                mix(
                  getS(X, Y),
                  map.id === 'route2' ? [88, 120, 96] : map.id === 'route3' || map.id === 'route4' ? [62, 84, 36] : [86, 62, 34],
                  map.id === 'route2' ? 0.85 : map.id === 'route3' || map.id === 'route4' ? 0.7 : 0.6,
                ) /* (Route 4, blind round 1: Gemini's marsh banks a dark olive line, not brown earth) */ /* (Route 3: a dark olive outline round the pond) */,
              ); /* (Route 2, blind round 2: Gemini rings its pond with a grey-green outline, not brown earth) */
            else if (isWat(i + 2 * W) && KIND_NAME[kind[i]] === 'grass') set(X, Y, mix(getS(X, Y), [54, 86, 40], 0.45));
            continue;
          }
          // a beach (Gemini reference, Brackwater shore): a white surf line on the sand, then turquoise shallows with broken wave crests,
          // fading into the deep blue
          if (map.biome !== 'cave' && vu[i] && !GEM_TEMPERATE.has(map.id)) {
            /* (Route 1, Gemini replica: river and pond are flat; the shallows under each sandy bit of bank read as bright vertical streaks, like falls) */ let dU = 99;
            for (let dx = -8; dx <= 8; dx++) {
              const v = vu[i + dx];
              if (v) dU = Math.min(dU, v + Math.abs(dx) * 0.7);
            }
            dU = Math.round(dU); /* (the distance to the beach, blurred sideways: no streaks under a step in the shore) */
            {
              const crest = 8 + Math.round(Math.sin(X * 0.13 + Y * 0.02) * 2 + (hash(X >> 3, 0, 921) - 0.5) * 2);
              const bwT = map.id === 'brackwater' ? Math.max(0, Math.min(1, (X - W * 0.44 - Math.sin(Y * 0.05) * 24) / 60)) : 0,
                bwC =
                  bwT &&
                  (dU <= 1
                    ? BAYER[(Y & 3) * 4 + (X & 3)] < 0.5
                      ? mix(getS(X, Y), C.foam, 0.85)
                      : mix(getS(X, Y), [120, 170, 196], 0.6)
                    : mix(getS(X, Y), [72, 134, 171], 0.75 * Math.max(0, 1 - (dU - 2) / 12))); // (Brackwater, Gemini replica: east of the middle a thin broken surf line, a short lighter band, then the flat deep bay, no wave crests; west of it Gemini keeps its surf and teal shallows, the shared beach; blended over 60 px)
              if (bwT >= 1) {
                set(X, Y, bwC);
                continue;
              }
              if (dU <= 2) set(X, Y, BAYER[(Y & 3) * 4 + (X & 3)] < (dU === 1 ? 0.95 : 0.6) ? C.foam : mix(getS(X, Y), C.foam, 0.6));
              else {
                let c = mix(
                  getS(X, Y),
                  map.id === 'route6' && lagoonQ(map, X, Y) < 1
                    ? [120, 220, 230]
                    : map.id === 'pearlcove'
                      ? [70, 204, 226]
                      : [80, 176, 196],
                  0.9 * (1 - (dU - 2) / 26),
                );
                /* (Route 6, blind round 1: in a lagoon the band under the sand is lighter than the lagoon, as Gemini's) */ /* (Pearlcove: a brighter cyan band under its south beach, Gemini's bottom row) */ if (
                  dU <= 5
                )
                  c = mix(c, C.foam, 0.4 - dU * 0.05);
                if (dU === crest && hash(X >> 2, Y >> 3, 922) < 0.55) c = mix(c, C.foam, 0.8);
                set(X, Y, c);
              }
              if (bwT) {
                const q = (Y * W + X) * 4;
                set(X, Y, mix([d[q], d[q + 1], d[q + 2]], bwC, bwT));
              }
              continue;
            }
          }
          if (map.id === 'sourmire') {
            // (Sourmire: the pools lie below the bog: a peat bank face under the grass, a glowing toxic rim where the water meets it)
            const gl = mix([206, 156, 255], [176, 255, 176], bogGreen(X, Y));
            let u2 = 0;
            for (let k = 1; k <= 11 && Y - k >= 0; k++)
              if (!isWat(i - k * W)) {
                u2 = k;
                break;
              }
            if (u2 && 'x='.includes(map.at(X >> 4, (Y - u2) >> 4))) {
              set(X, Y, u2 <= 2 ? mix(getS(X, Y), [10, 6, 20], 0.55) : u2 === 3 ? gl : mix(getS(X, Y), gl, u2 === 4 ? 0.4 : 0.1));
              continue;
            } // (under the island's own bank face: its shadow and the glowing rim only)
            if (u2) {
              set(
                X,
                Y,
                u2 === 1
                  ? BOGCLIFF[4]
                  : u2 <= 7
                    ? u2 <= 3 && hash(X, 0, 1557) < 0.35
                      ? GL.grass.px(X + 0.5, Y + 0.5, X, Y, 1, null, map)
                      : BOGCLIFF[(X + (u2 >> 1)) % 6 === 0 ? 1 : u2 === 7 ? 1 : (Y + (X >> 2)) % 3 === 0 ? 3 : 2]
                    : u2 === 8
                      ? BOGCLIFF[0]
                      : u2 === 9
                        ? mix(getS(X, Y), [10, 6, 20], 0.5)
                        : u2 === 10
                          ? gl
                          : mix(getS(X, Y), gl, 0.45),
              );
              continue;
            } // (a lit lip, a brown earth face, a dark foot, the glowing rim)
            let sd = 0;
            for (let k = 1; k <= 3; k++)
              if (!isWat(i - k) || !isWat(i + k) || (Y + k < H && !isWat(i + k * W))) {
                sd = k;
                break;
              }
            if (sd) set(X, Y, sd === 1 ? BOGCLIFF[1] : sd === 2 ? gl : mix(getS(X, Y), gl, 0.45));
            continue;
          }
          if (map.id === 'glimmerglade') {
            // (Glimmer Glade, Gemini's Fairy design: the stream sits a hair below the lawn: a thin brown earth lip, a pale shallows line)
            let u2 = 0;
            for (let k = 1; k <= 12; k++)
              if (!isWat(i - k * W)) {
                u2 = k;
                break;
              }
            let sd = 0;
            for (let k = 1; k <= 3 && !sd; k++) if (!isWat(i - k) || !isWat(i + k) || (Y + k < H && !isWat(i + k * W))) sd = k; // (blind round 1: the banks drawn as a short earth face, the water sitting lower)
            {
              let wl = 0;
              for (let k = 1; k <= 10; k++)
                if (!isWat(i - k)) {
                  wl = k;
                  break;
                }
              if (wl && Y > 14 * T && u2 !== 1) {
                set(
                  X,
                  Y,
                  wl === 1
                    ? [92, 150, 60]
                    : wl <= 7
                      ? (Y >> 1) % 5 === 0
                        ? [100, 68, 38]
                        : wl === 2
                          ? [158, 116, 66]
                          : wl > 5
                            ? [112, 78, 44]
                            : [134, 94, 54]
                      : wl === 8
                        ? [62, 42, 24]
                        : mix(getS(X, Y), [16, 50, 96], wl === 9 ? 0.5 : 0.25),
                );
                continue;
              }
            } /* (blind round 2: the lower stream's west bank a short earth face, seen from the east) */
            if (u2) {
              set(
                X,
                Y,
                u2 === 1
                  ? [92, 150, 60]
                  : u2 <= 8
                    ? (X + (u2 >> 1)) % 7 === 0
                      ? [100, 68, 38]
                      : u2 === 2
                        ? [158, 116, 66]
                        : u2 > 6
                          ? [112, 78, 44]
                          : [134, 94, 54]
                    : u2 === 9
                      ? [62, 42, 24]
                      : mix(getS(X, Y), [16, 50, 96], u2 === 10 ? 0.5 : 0.25),
              );
              continue;
            } /* (blind round 4: about half a tile; round 8: taller, a shadow line at the water) */ /* (blind round 2: a thinner face) */
            if (sd) {
              set(X, Y, sd === 1 ? [96, 66, 36] : sd === 2 ? [134, 94, 54] : mix(getS(X, Y), [20, 60, 110], 0.3));
              continue;
            }
            continue;
          }
          if (
            map.id === 'sparkfield' ||
            map.id === 'duskhollow' ||
            map.id === 'wyrmscale' ||
            map.id === 'breakstone' ||
            map.id === 'mirrormere'
          ) {
            // (Mirrormere: the pond and stream sunk under earth banks)   // (Breakstone: the pool's rock banks as Wyrmscale's gorge)   // (Sparkfield, blind elevation round 1; Duskhollow, Wyrmscale: the river runs sunk in a channel: a rock bank face under the grass, dark rims at its sides)
            const brkW = map.id === 'breakstone' || map.id === 'mirrormere',
              RK =
                map.id === 'duskhollow'
                  ? DUSKCLIFF
                  : map.id === 'wyrmscale'
                    ? WYRMCLIFF
                    : map.id === 'mirrormere'
                      ? MMCLIFF
                      : brkW
                        ? BRKCLIFF
                        : DARKCLIFF,
              dk = map.id === 'wyrmscale' ? 18 : map.id === 'mirrormere' ? 12 : brkW ? 12 : map.id === 'duskhollow' ? 10 : 6,
              sk = map.id === 'duskhollow' ? 4 : map.id === 'mirrormere' ? 7 : map.id === 'wyrmscale' || brkW ? 7 : 2;
            let u2 = 0;
            for (let k = 1; k <= dk; k++)
              if (!isWat(i - k * W)) {
                u2 = k;
                break;
              }
            if (u2 && (map.id === 'wyrmscale' || brkW)) {
              const col = Math.floor((X + hash(X >> 3, 0, 1636) * 5) / 9),
                hb = hash(col, 0, 1637);
              set(
                X,
                Y,
                u2 <= 2
                  ? GL.grass.px(X + 0.5, Y + 0.5, X, Y, 1, null, map)
                  : u2 === 3
                    ? RK[4]
                    : u2 >= dk - 1
                      ? BAYER[(Y & 3) * 4 + (X & 3)] < 0.6
                        ? [226, 246, 250]
                        : RK[0]
                      : u2 >= dk - 3
                        ? RK[0]
                        : (X + Math.floor(hash(X >> 3, 0, 1636) * 5)) % 9 === 0
                          ? RK[0]
                          : mix(RK[hb < 0.35 ? 1 : hb < 0.8 ? 2 : 3], RK[0], (u2 - 3) / (dk * 1.6)),
              );
              continue;
            } // (Wyrmscale, blind round 2: the gorge's banks: a grass lip, a face of sandstone columns, a wet dark foot and a foam line)
            if (u2) {
              set(
                X,
                Y,
                u2 === 1
                  ? RK[0]
                  : u2 <= dk - 2
                    ? RK[u2 === 2 ? 3 : (X + (u2 >> 1)) % 5 === 0 ? 1 : 2]
                    : mix(getS(X, Y), [16, 28, 48], 0.55),
              );
              continue;
            }
            let sd = 0;
            for (let k = 1; k <= sk; k++)
              if (!isWat(i - k) || !isWat(i + k)) {
                sd = k;
                break;
              }
            if (sd) {
              set(X, Y, sd === 1 ? RK[0] : RK[sd === 2 ? 3 : 2]);
              continue;
            }
          }
          if (map.id === 'route4') {
            // (Route 4, blind round 1: Gemini's marsh pools: a thin dotted pale rim, a sliver of light teal, then the bluer bank water; no foam at the bridges)
            {
              let up = 0;
              for (let k = 1; k <= 7; k++)
                if (!isWat(i - k * W)) {
                  up = k;
                  break;
                }
              if (up) {
                set(X, Y, up === 1 ? [62, 70, 38] : mix(getS(X, Y), [12, 38, 66], 0.5 * (1 - (up - 2) / 6)));
                continue;
              }
            } // (Route 4, blind round 4: under a north bank a solid dark lip and a shadow band on the water: the bank sits a hair above the pool)
            let dl = 0;
            for (let k = 1; k <= 4 && !dl; k++)
              if (!isWat(i - k) || !isWat(i + k) || !isWat(i - k * W) || (Y + k < H && !isWat(i + k * W))) dl = k;
            if (dl === 1) set(X, Y, BAYER[(Y & 3) * 4 + (X & 3)] < 0.45 ? [156, 188, 176] : [56, 98, 100]);
            else if (dl === 2) set(X, Y, mix(getS(X, Y), [72, 142, 158], 0.45));
            else if (dl) set(X, Y, mix(getS(X, Y), [36, 92, 126], dl === 3 ? 0.3 : 0.15));
            continue;
          }
          if (GEM_TEMPERATE.has(map.id)) {
            // (Route 1, blind round 3: Gemini's flat water: a thin pale rim and a soft lighter-teal shallows band all round, no foam, no streaks)
            let dl = 0;
            for (let k = 1; k <= 6 && !dl; k++)
              if (!isWat(i - k) || !isWat(i + k) || !isWat(i - k * W) || (Y + k < H && !isWat(i + k * W))) dl = k;
            const lo =
              !isWat(i + W) ||
              !isWat(i + 1) ||
              !isWat(
                i + 2 * W,
              ); /* (blind round 4: a dark dotted lip on the south and east edges, so the water sits a hair below the bank) */
            if (map.id === 'route3') {
              const wv = !isWat(i - 1) ? 1 : !isWat(i - 2) ? 2 : 0;
              if (wv) {
                set(X, Y, wv === 1 ? [44, 60, 62] : hash(X, Y >> 1, 1720) < 0.4 ? [176, 214, 232] : mix(getS(X, Y), [20, 48, 84], 0.45));
                continue;
              }
              /* (blind round 5: the west bank a short dark face with light shimmer: the water sits a little below the grass) */ if (
                dl === 1
              )
                set(X, Y, BAYER[(Y & 3) * 4 + (X & 3)] < 0.6 ? [66, 96, 110] : [84, 122, 150]);
              else if (dl <= 3) set(X, Y, mix(getS(X, Y), [22, 58, 100], dl === 2 ? 0.3 : 0.15));
              continue;
            } /* (blind round 3: a darker blue band just inside the bank line, no light line) */ // (Route 3, Gemini replica: flat steel blue, a thin blue-grey rim, one lighter line, no shallows band)
            if (map.id === 'mossgrove') {
              if (dl === 1) set(X, Y, BAYER[(Y & 3) * 4 + (X & 3)] < 0.55 ? [150, 172, 170] : [70, 96, 100]);
              else if (dl === 2) set(X, Y, mix(getS(X, Y), [20, 52, 92], 0.3));
              else if (dl === 3) set(X, Y, mix(getS(X, Y), [20, 52, 92], 0.12));
              continue;
            } // (Mossgrove, blind round 1: Gemini's stream a clear darker blue, a thin dotted pale rim, no shallows band)
            if (map.id === 'route2') {
              if (dl)
                set(
                  X,
                  Y,
                  dl === 1
                    ? BAYER[(Y & 3) * 4 + (X & 3)] < 0.7
                      ? [92, 116, 98]
                      : [78, 100, 88]
                    : dl === 2
                      ? mix(getS(X, Y), [112, 162, 206], 0.4)
                      : mix(getS(X, Y), [80, 136, 200], 0.25 * (1 - (dl - 3) / 4)),
                );
              /* (blind round 3: the outline a grey stone rim, one pixel of light blue inside it) */ continue;
            } // (Route 2, blind round 2: a light blue inner line inside the grey-green outline, then the clear blue)
            if (dl)
              set(
                X,
                Y,
                dl === 1
                  ? lo
                    ? BAYER[(Y & 3) * 4 + (X & 3)] < 0.6
                      ? [46, 62, 54]
                      : [70, 92, 84]
                    : mix(getS(X, Y), [170, 200, 200], 0.5)
                  : lo && dl === 2
                    ? mix(getS(X, Y), [24, 56, 92], 0.35)
                    : mix(getS(X, Y), [84, 144, 160], 0.42 * (1 - (dl - 2) / 5)),
              );
            continue;
          }
          let up = 0;
          for (let k = 1; k <= 3; k++)
            if (!isWat(i - k * W)) {
              up = k;
              break;
            }
          if (up) {
            set(X, Y, mix(getS(X, Y), [28, 58, 120], [0, 0.42, 0.26, 0.12][up]));
            continue;
          }
          const side = !isWat(i - 1) || !isWat(i + 1) || !isWat(i + W),
            side2 = !isWat(i - 2) || !isWat(i + 2) || !isWat(i + 2 * W);
          const nearB =
            map.at(Math.floor(X / T) - 1, Math.floor(Y / T)) === 'B' ||
            map.at(Math.floor(X / T) + 1, Math.floor(Y / T)) === 'B' ||
            map.at(Math.floor(X / T), Math.floor(Y / T) - 1) === 'B' ||
            map.at(Math.floor(X / T), Math.floor(Y / T) + 1) === 'B';
          const sandSide = KIND_NAME[kind[i - 1]] === 'sand' || KIND_NAME[kind[i + 1]] === 'sand' || KIND_NAME[kind[i + W]] === 'sand';
          if (side && sandSide && map.biome !== 'cave')
            set(X, Y, BAYER[(Y & 3) * 4 + (X & 3)] < 0.8 ? C.foam : mix(getS(X, Y), C.foam, 0.5));
          else if (side && map.id === 'sparkfield') set(X, Y, BAYER[(Y & 3) * 4 + (X & 3)] < 0.75 ? C.foam : [170, 220, 245]);
          else if (side2 && map.id === 'sparkfield' && hash(X >> 1, Y >> 1, 1140) < 0.5) set(X, Y, mix(getS(X, Y), C.foam, 0.6));
          else if (side)
            set(
              X,
              Y,
              map.biome === 'cave'
                ? [12, 22, 32]
                : nearB
                  ? BAYER[(Y & 3) * 4 + (X & 3)] < 0.7
                    ? C.foam
                    : mix(getS(X, Y), C.foam, 0.5)
                  : BAYER[(Y & 3) * 4 + (X & 3)] < 0.4
                    ? mix(getS(X, Y), C.foam, 0.45)
                    : [96, 70, 40],
            ); /* (reference B: earthy banks, foam only where water meets a bridge) */
          else if (side2)
            set(X, Y, mix(getS(X, Y), [20, 50, 70], 0.3)); /* (blind A/B round 1: ponds flat deep teal with a thin dark rim) */
        }
    }
    // lava: rock bridges where a path crosses it (stone slabs, inked edges, a shadow on the lava below) and a glow on its banks
    if (present.has('lava')) {
      const lavaPx = (i) => KIND_NAME[kind[i]] === 'lava';
      const nearLavaTile = (tx, ty) =>
        [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].some(([a, b]) => map.at(tx + a, ty + b) === 'l');
      for (let ty = 0; ty < map.h; ty++)
        for (let tx = 0; tx < map.w; tx++) {
          const ch8 = map.id === 'cinderhorn',
            SL = ch8
              ? [
                  [150, 138, 118],
                  [204, 192, 168],
                  [230, 220, 198],
                ]
              : STONE; // (Mt. Cinderhorn, Gemini replica: every road a causeway of pale cobbles, not only where it crosses the lava)
          if (map.at(tx, ty) !== 'p' || !(nearLavaTile(tx, ty) || ch8)) continue;
          for (let y = 0; y < T; y++)
            for (let x = 0; x < T; x++) {
              const X = tx * T + x,
                Y = ty * T + y,
                i = Y * W + X,
                slab = Math.floor((X + (Math.floor(Y / 5) % 2) * 4) / 8),
                seam = Y % 5 === 4 || (X + (Math.floor(Y / 5) % 2) * 4) % 8 === 0;
              kind[i] = GL.dirt.id;
              if (ch8) {
                const cw = 9,
                  chh = 7,
                  gx0 = Math.floor(X / cw),
                  gy0 = Math.floor(Y / chh);
                let d1 = 1e9,
                  d2 = 1e9,
                  b = null; // (rounded cobbles, lit top-left, dark joints)
                for (let jj = -1; jj <= 1; jj++)
                  for (let kk = -1; kk <= 1; kk++) {
                    const gx = gx0 + kk,
                      gy = gy0 + jj,
                      cx = (gx + hash(gx, gy, 241)) * cw,
                      cy = (gy + hash(gx, gy, 242)) * chh,
                      dd = Math.hypot((X - cx) * 0.8, Y - cy);
                    if (dd < d1) {
                      d2 = d1;
                      d1 = dd;
                      b = [cx, cy];
                    } else if (dd < d2) d2 = dd;
                  }
                const e = d2 - d1,
                  sh = 0.5 - ((X - b[0]) * 0.5 + (Y - b[1]) * 0.7) / 5;
                set(X, Y, e < 1.2 ? [112, 100, 84] : e < 2 ? SL[0] : sh > 0.75 ? SL[2] : sh > 0.3 ? mix(SL[1], SL[2], 0.5) : SL[1]);
                const pl = map.at(tx - 1, ty) === 'l' && x < 4,
                  pr = map.at(tx + 1, ty) === 'l' && x >= T - 4; // (blind round 1: a low stone parapet along the bridge's sides over the lava)
                if (pl || pr) {
                  const e2 = pl ? x : T - 1 - x;
                  set(
                    X,
                    Y,
                    e2 === 0 ? [40, 32, 28] : e2 === 3 ? [96, 86, 72] : Y % 8 === 0 ? [120, 110, 94] : e2 === 1 ? [238, 230, 212] : SL[1],
                  );
                }
                continue;
              }
              set(X, Y, seam ? SL[0] : hash(slab, Math.floor(Y / 5), 240) < 0.3 ? SL[1] : y < 2 ? SL[2] : mix(SL[1], SL[2], 0.5));
            }
        }
      // inked edges where a bridge meets lava, its shadow on the lava under it, and the banks' glow
      for (let Y = 1; Y < H - 1; Y++)
        for (let X = 1; X < W - 1; X++) {
          const i = Y * W + X;
          if (lavaPx(i)) {
            if (!lavaPx(i - W) && KIND_NAME[kind[i - W]] === 'dirt' && map.at(Math.floor(X / T), Math.floor((Y - 1) / T)) === 'p') {
              set(X, Y, [60, 20, 10]);
              set(X, Y + 1, mix(get(X, Y + 1), [60, 20, 10], 0.5));
            }
            continue;
          }
          if (
            KIND_NAME[kind[i]] === 'dirt' &&
            map.at(Math.floor(X / T), Math.floor(Y / T)) === 'p' &&
            (lavaPx(i - 1) || lavaPx(i + 1) || lavaPx(i + W))
          ) {
            set(X, Y, C.ink);
            continue;
          }
          let d = 9;
          for (let k = 1; k <= 3 && d > 3; k++) if (lavaPx(i - k) || lavaPx(i + k) || lavaPx(i - k * W) || lavaPx(i + k * W)) d = k;
          if (d <= 3) set(X, Y, mix(get(X, Y), [232, 96, 30], 0.42 - d * 0.11));
        }
    }
    // raised ground (cliffs, cave walls) as a smooth shape over its tiles (the tiles still decide what blocks): every wall pixel
    // with open ground a few pixels below it is front face (strata, cracks, darker toward its foot), the rest is its top (lit,
    // boulders seen from above in caves, the biome's ground on cliffs), an ink line round it and a soft shadow at its foot
    const fWall =
        map.biome === 'cave'
          ? field('xC', 0.26, 99, 0.3)
          : map.id === 'sourmire'
            ? field('xC', 0.12, 99, 0.3)
            : field('xC', 0.16, 99, 0.06),
      /* (Sourmire: the island's banks rounded) */ wallAt = new Uint8Array(W * H),
      wallCh = new Uint8Array(W * H);
    wallAtG = wallAt;
    if (map.id === 'mirrormere') {
      const MS = map.scaledBy || 1;
      for (let Y = 0; Y < 8 * T * MS; Y++)
        for (let X = 0; X < 16 * T * MS; X++) {
          const yt = Math.max(0.9, 6.8 - (0.65 * X) / (T * MS)) * T * MS + (smooth(X, 0, 6, 1921) - 0.5) * 3,
            i = Y * W + X;
          wallAt[i] = Y >= yt && Y < yt + 3 * T * MS ? 1 : 0;
          wallCh[i] = wallAt[i];
        }
    } // (MS: the spacing scale, docs/adventure/SPACING.md)   // (Mirrormere, blind round 2: the high rim in the top-left one clean diagonal, not tile steps)
    for (let Y = 0; Y < H; Y++)
      for (let X = 0; X < W; X++) {
        const v = fWall(X + 0.5, Y + 0.5);
        if (v > 0.5) {
          wallAt[Y * W + X] = 1;
          wallCh[Y * W + X] = at(X, Y) === 'C' || map.biome === 'cave' ? 2 : 1;
        }
      }
    const isW = (X, Y) => X < 0 || X >= W || Y < 0 || (Y < H && wallAt[Y * W + X]);
    const spark = map.id === 'sparkfield',
      dusk = map.id === 'duskhollow',
      bog = map.id === 'sourmire',
      wyrm = map.id === 'wyrmscale',
      brk = map.id === 'breakstone',
      mm = map.id === 'mirrormere',
      ember = map.id === 'emberfall',
      iron = map.id === 'ironvale',
      mist = map.id === 'mistral',
      frost = map.id === 'frostmere',
      h3 = spark || dusk || bog || wyrm || brk || mm || ember || iron || mist || frost,
      tw = map.id === 'thornwick',
      r8 = map.id === 'route8' || map.id === 'cinderhorn',
      r8S = (Y) => map.id === 'cinderhorn' || Y >= 21 * T * (map.scaledBy || 1), // (Mt. Cinderhorn, Gemini replica: every rim a low stone curb)
      // (blind round 3: tall cliffs only in the north; from row 21 the rims are curbs)
      r8curb = (X, Y, s = 1) => {
        const cw = 8 * s,
          ch = 6 * s,
          gx0 = Math.floor(X / cw),
          gy0 = Math.floor(Y / ch);
        let d1 = 1e9,
          d2 = 1e9,
          b = null; // (Route 8, Gemini replica, blind round 2: the south half's plateau edges a curb of pale rounded stones, dark gaps between them)
        for (let j = -1; j <= 1; j++)
          for (let k = -1; k <= 1; k++) {
            const gx = gx0 + k,
              gy = gy0 + j,
              cx = (gx + hash(gx, gy, 1735)) * cw,
              cy = (gy + hash(gx, gy, 1736)) * ch,
              dd = Math.hypot((X - cx) * 0.8, Y - cy);
            if (dd < d1) {
              d2 = d1;
              d1 = dd;
              b = [cx, cy];
            } else if (dd < d2) d2 = dd;
          }
        const e = d2 - d1,
          sh = 0.55 - ((X - b[0]) * 0.5 + (Y - b[1]) * 0.7) / (4 * s);
        return e < 1.3 ? R8RIM[0] : e < 2.3 ? R8RIM[1] : R8RIM[sh > 0.85 ? 4 : sh > 0.45 ? 3 : 2];
      },
      FACE = h3 ? 44 : map.id === 'route7' ? 15 : tw ? 40 : 11,
      TOP = map.biome === 'snow' ? SNOW : map.biome === 'desert' ? DESERT : map.biome === 'volcano' ? VOLC : null;
    // (Thornwick, Gemini replica: the rim and the ruins' outcrop drawn as faces of stacked sandstone boulders, lit top-left, dark gaps between)
    const twRock = (X, Y) => {
      const cell = (gx, gy) => [gx * 10 + hash(gx, gy, 2045) * 10, gy * 15 + hash(gx, gy, 2046) * 15];
      let d1 = 1e9,
        d2 = 1e9,
        best = null;
      const gx0 = Math.floor(X / 10),
        gy0 = Math.floor(Y / 15);
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const [cx, cy] = cell(gx0 + i, gy0 + j),
            dd = Math.hypot(X - cx, (Y - cy) * 0.55);
          if (dd < d1) {
            d2 = d1;
            d1 = dd;
            best = [cx, cy, gx0 + i, gy0 + j];
          } else if (dd < d2) d2 = dd;
        }
      const edge = d2 - d1,
        hb = hash(best[2], best[3], 2041),
        sh = 0.5 - ((X - best[0]) * 0.6 + (Y - best[1]) * 0.6) / 6 + (smooth(X, Y, 3, 2047) - 0.5) * 0.3; // (round 7: the faces read as a wall seen from above, the same tone as the sand: darker overall, only the boulder tops lit)   // (blind-round prep: upright rock columns, not round cobbles (it read as a stone wall), lit on the left, thin cracks between (blind round 1: still cobble-like; the shared strata blended in; round 2: each boulder lit on its top-left, dark in its cracks, for more contrast), as Gemini's c0_r0 / c1_r0 faces)
      return edge < 0.6 + hb * 0.3
        ? TWCLIFF[1]
        : edge < 1.5
          ? mix(TWCLIFF[1], TWCLIFF[2], 0.5)
          : TWCLIFF[sh > 0.95 ? 4 : sh > 0.58 ? 3 : sh > 0.2 ? 2 : 1];
    };
    const twTop = (X, Y) => mix(band(TOP, X, Y, 10, 84), twPre([226, 184, 118]), 0.75); // (the rim's top: a paler, duller sand than the town, Gemini 206,158,82; blind round 9: lighter than the town's sand, not darker)
    const TWSTONE = [
        [36, 34, 34],
        [62, 58, 56],
        [90, 85, 80],
        [120, 114, 107],
        [152, 146, 138],
      ].map(twPre),
      /* (round 9: a darker charcoal) */ twTerr = (X, Y) => {
        const k = T * (map.scaledBy || 1),
          tx = X / k,
          ty = Y / k;
        return tx >= 35 && tx < 51.9 && ty >= 12.7 && ty < 14.5;
      }; // (Thornwick, blind round 8: the row of rock before the gym is a free-standing wall of dark grey boulders in Gemini's c1_r0, no terrace behind it)
    const twStone = (X, Y) => {
      let d1 = 1e9,
        d2 = 1e9,
        best = null;
      const gx0 = Math.floor(X / 9),
        gy0 = Math.floor(Y / 8);
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const cx = (gx0 + i) * 9 + hash(gx0 + i, gy0 + j, 2061) * 9,
            cy = (gy0 + j) * 8 + hash(gx0 + i, gy0 + j, 2062) * 8,
            dd = Math.hypot(X - cx, (Y - cy) * 1.1);
          if (dd < d1) {
            d2 = d1;
            d1 = dd;
            best = [cx, cy];
          } else if (dd < d2) d2 = dd;
        }
      const sh = 0.55 - ((X - best[0]) * 0.6 + (Y - best[1]) * 0.8) / 6;
      return d2 - d1 < 1.1 ? TWSTONE[0] : TWSTONE[sh > 0.9 ? 4 : sh > 0.55 ? 3 : sh > 0.2 ? 2 : 1];
    };
    const twHi = (X, Y) => {
      const k = T * (map.scaledBy || 1),
        tx = X / k,
        ty = Y / k;
      const wW = 1.9 + (smooth(0, Y, 30, 2052) - 0.5) * 1.2,
        wE = 54.3 + (smooth(0, Y, 30, 2053) - 0.5) * 1.2;
      return tx < wW && ty >= 12.5 && ty < 23 ? wW * k - X : tx >= wE && ty < 18 ? X - wE * k : -1;
    }; // (round 11: down to the houses' row in c0_r1; its edge wanders, not ruler-straight)   // (Thornwick, blind rounds 8-10: a third, higher level of rock at the map's edge, its face toward the plateau's strip, Gemini's c0_r1 top left and c1_r0 right; in pixels from its face, -1 elsewhere)
    const twSB = (X, Y) => {
      const k = T * (map.scaledBy || 1),
        tx = X / k,
        ty = Y / k;
      return tx < 10
        ? ty >= 30
          ? [11 + Math.round(smooth(0, Y, 40, 2051) * 14), 9]
          : [2, 0]
        : tx > 45
          ? ty >= 18 && ty < 32
            ? [24, 0]
            : [2, 0]
          : [2, 0];
    }; // (Thornwick, blind rounds 2-8: how a rim's side shows, [face width, how far it is set back from the town's edge] in pixels, as Gemini draws each stretch: the west rim a thin lip by the bazaar (c0_r0), a thin lip in c0_r1 too (the higher rock beyond its strip of plateau is twHi), then then a rugged spine set back a little (c0_r2, rounds 5 and 6; round 11: from the second row of houses down, not beside the first); the east rim a thin lip by the gym (c1_r0; the higher rock behind its shelf is twHi), a shaded boulder face along the ruins quarter (c1_r1), a thin lip below (c1_r2))
    const twSide = (X, i) => {
        for (let k = 1; k <= 68; k++) if ((X + k < W && !wallAt[i + k]) || (X - k >= 0 && !wallAt[i - k])) return k;
        return 99;
      },
      twUp = (X, Y) => {
        for (let k = 1; k <= 14; k++) if (Y - k >= 0 && !wallAt[(Y - k) * W + X]) return k;
        return 99;
      };
    for (let Y = 0; Y < H; Y++)
      for (let X = 0; X < W; X++) {
        const i = Y * W + X;
        if (!wallAt[i] && (map.id === 'route7' || tw)) {
          const RC = tw ? TWCLIFF : R7CLIFF; // (Thornwick, blind round 2: the same shadow east of a rim and boulders at the foot of its faces, as Gemini's c0_r0 / c1_r0)   // (Route 7, Gemini replica, blind round 1: a soft shadow east of the west rim's rock, and a few dark boulders fallen at the foot of the faces (round 5: fewer, Gemini's c1_r0 bases are clean))
          for (let k = 1; k <= 9; k++)
            if (X - k >= 0 && wallAt[i - k]) {
              shadeAt(X, Y, 0.34 * (1 - (k - 1) / 9));
              break;
            }
          if (Y > 0 && wallAt[i - W] && X % 6 === 0 && hash(X >> 3, Y >> 4, 7301) < 0.22) {
            const r = hash(X, Y, 7302) < 0.35 ? 3 : 2,
              cx = X + 2,
              cy = Y + r + 1;
            for (let yy = -r; yy <= r; yy++)
              for (let xx = -r - 1; xx <= r + 1; xx++) {
                const q = (xx / (r + 1)) ** 2 + (yy / r) ** 2;
                if (q > 1) continue;
                set(cx + xx, cy + yy, q > 0.7 ? RC[0] : yy < 0 && xx < 0 ? RC[3] : RC[2]);
              }
          }
        }
        if (!wallAt[i]) {
          if (Y > 0 && wallAt[i - W]) {
            const deep =
                map.biome === 'cave'
                  ? 5
                  : tw
                    ? 10
                    : dusk || wyrm || brk || mm || ember || iron || mist || frost
                      ? 24
                      : bog
                        ? 7
                        : h3
                          ? 16
                          : map.id === 'corriden'
                            ? 7
                            : 2,
              st = spark ? 0.8 : dusk ? 0.95 : bog ? 0.85 : wyrm || brk ? 0.8 : mm ? 0.6 : 0.5;
            for (let k = 0; k < deep && Y + k < H; k++) shadeAt(X, Y + k, st * (1 - k / deep) ** (dusk ? 0.6 : 1));
            if (bog && Y + deep < H && KIND_NAME[kind[(Y + deep) * W + X]] === 'water') {
              const gl = mix([206, 156, 255], [176, 255, 176], bogGreen(X, Y + deep));
              set(X, Y + deep, gl);
              if (Y + deep + 1 < H) set(X, Y + deep + 1, mix(get(X, Y + deep + 1), gl, 0.45));
            }
          }
          continue;
        } /* (Sparkfield: a long dark shadow on the lower level at a cliff's foot) */ /* (caves: a longer cast shadow below every wall and shelf face) */
        const cave = wallCh[i] === 2,
          P0 = cave
            ? CAVEW
            : spark
              ? DARKCLIFF
              : dusk
                ? DUSKCLIFF
                : bog
                  ? BOGCLIFF
                  : wyrm
                    ? WYRMCLIFF
                    : brk
                      ? BRKCLIFF
                      : mm
                        ? MMCLIFF
                        : ember
                          ? EMBERCLIFF
                          : iron
                            ? IRONCLIFF
                            : mist
                              ? MISTCLIFF
                              : frost
                                ? FROSTCLIFF
                                : map.id === 'mossgrove'
                                  ? MOSSCLIFF
                                  : map.id === 'route7'
                                    ? R7CLIFF
                                    : r8
                                      ? r8S(Y)
                                        ? R8RIM
                                        : R8CLIFF
                                      : tw
                                        ? TWCLIFF
                                        : CLIFF,
          FX = ember
            ? (X >= 17 * T && X < 37 * T && Y < 10 * T ? 150 : FACE) + Math.round(smooth(X, 0, 9, 1720) * 4)
            : /* (Emberfall: the rock either side of the gym is all face, the gym set into it) */ dusk
              ? 30 + Math.round(smooth(X, 0, 9, 1420) * 10)
              : wyrm
                ? (X > 13.5 * T && X < 21 * T && Y > 13 * T
                    ? 60
                    : Y > 15.5 * T && X > 23 * T && X < 28 * T
                      ? 32
                      : X > 22.5 * T && Y > 9 * T
                        ? 50
                        : X < 13.5 * T && Y > 10 * T
                          ? 24
                          : 36) + Math.round(smooth(X, 0, 9, 1620) * 8)
                : /* (Wyrmscale, blind round 4: the back wall all face, the drop under the tree spit tall) */ brk
                  ? (X >= 30 * T && Y < 11 * T
                      ? 92
                      : X >= 25 * T && X < 27 * T && Y < 9 * T
                        ? 110
                        : X >= 22 * T && X < 28 * T && Y < 5 * T
                          ? 47
                          : X >= 14 * T && X < 28 * T && Y > 5 * T && Y < 10 * T
                            ? 40
                            : X < 11 * T && Y > 14 * T
                              ? 47
                              : X < 11 * T && Y > 7 * T && Y < 11 * T
                                ? 47
                                : 42) + Math.round(smooth(X, 0, 9, 1820) * 3)
                  : /* (Breakstone, blind round 3: the east face all rock, the middle face lower) */ bog
                    ? 14 + Math.round(smooth(X, 0, 6, 1550) * 7)
                    : mm
                      ? (Y >= 15 * T && X < 9 * T
                          ? 0
                          : Y >= 16 * T
                            ? 30
                            : X < 16 * T && Y < 10.5 * T && !(X >= 9 * T && Y >= 7 * T)
                              ? 42
                              : X >= 18 * T && X < 21 * T && Y < 8 * T
                                ? 22
                                : X >= 9 * T && X < 16 * T && Y >= 7 * T && Y < 12 * T
                                  ? 30
                                  : 40) + Math.round(smooth(X, 0, 9, 1920) * 4)
                      : tw && X >= 50.5 * T * (map.scaledBy || 1) && Y >= 25 * T * (map.scaledBy || 1) && Y < 31.5 * T * (map.scaledBy || 1)
                        ? 46
                        : r8
                          ? (map.id === 'cinderhorn' ? 17 : r8S(Y) ? 9 : X > 23 * T * (map.scaledBy || 1) ? 40 : 58) +
                            Math.round(smooth(X, 0, 9, 1730) * 4)
                          : FACE; /* (Route 8, Gemini replica: the ridge's north half stands in cliffs about two tiles tall, the south half in low rims) */ /* (Thornwick, Gemini replica, blind round 3: the ruins' outcrop a taller massif, its face about 3 tiles over the cave) */ /* (Mirrormere, blind round 1: the top-left rim and the garden's south face lower, their tops showing) */ // (Duskhollow, blind round 2: faces about two tiles, a wavy lip)
        let dB = 0;
        while (dB <= FX && Y + dB + 1 < H && wallAt[(Y + dB + 1) * W + X]) dB++;
        let open =
          (Y + dB + 1 < H ||
            wyrm ||
            brk ||
            mm ||
            (tw &&
              (X < 28 * T * (map.scaledBy || 1) ? dB < 30 && smooth(X, 0, 50, 2050) > 0.4 : dB < 14 && smooth(X, 0, 30, 2049) > 0.4))) &&
          dB <
            FX; /* (Thornwick, Gemini replica, blind round 1: the south rim shows its face along the bottom edge, dropping off the map; round 3: east of the main road (c1_r2) low rock tops in pieces, the rim's sand wide above them; round 4: west of it (c0_r2) one continuous face; round 5: two big masses with a lower stretch between; round 6: flat sand in the gaps) */ /* (Wyrmscale: rock running off the bottom edge still drops to lower ground there) */
        if (wyrm && Y < 4 * T && X > 13.5 * T && dB >= FX) {
          open = true;
          dB = dB % FX;
        } // (Wyrmscale, blind round 5: the rock walls either side of the top fall and behind the hall are all face, rising off the top)
        const n = smooth(X, Y, 4, 81);
        if (
          bog &&
          open &&
          (map.upper || []).some(
            ([ux, uy, uw, uh]) => X >> 4 >= ux && X >> 4 < ux + uw && (Y + dB + 1) >> 4 >= uy && (Y + dB + 1) >> 4 < uy + uh - 3,
          )
        )
          open = false; // (Sourmire: the island's north rim drops toward its own top: no face there)
        if (h3 && !bog && !open)
          for (let k = 1; k <= 30 && !open; k++)
            for (const s2 of [-1, 1]) {
              const X2 = X + s2 * k;
              if (X2 >= 0 && X2 < W && !wallAt[Y * W + X2]) {
                if (KIND_NAME[kind[Y * W + X2]] === 'water') {
                  open = true;
                  dB = Math.min(dB, 20);
                }
                break;
              }
            } /* (Sparkfield: a canyon wall shows its rock to the river beside it) */
        let c;
        if (open) {
          // the front face: strata, vertical cracks, darker toward the foot
          const fy = FX - dB,
            per = 5 + Math.floor(smooth(X, 0, 20, 90) * 5),
            crack = (X + Math.floor(smooth(X, Y, 3, 82) * 4)) % per === 0 && hash(Math.floor(X / per), 0, 91) < 0.7;
          c = dB === 0 ? P0[0] : fy <= 1 ? P0[4] : crack ? P0[0] : fy < 4 ? P0[3] : fy < 8 ? P0[2] : P0[1];
          if (fy > 1 && (Y + Math.floor(smooth(X, Y, 8, 85) * 3)) % 4 === 0 && !crack) c = mix(c, P0[0], 0.35);
          if (map.id === 'corriden' && fy > 1) c = mix(c, [64, 52, 42], crack ? 0.25 : 0.5);
          if (map.id === 'brackwater' && fy > 1) c = mix(c, [78, 66, 54], crack ? 0.2 : 0.4); // (Brackwater, Gemini replica, blind round 1: the lighthouse rock's front a darker cracked brown-grey face)   // (Corriden, Gemini replica: the windmill hill's rim a darker brown face under its lit, mossy top)
          if (bog) {
            // (Sourmire: earth banks: layers of dark peat, roots and grass hanging over the lip, wet and darker toward the water)
            const lay = Math.floor((Y + Math.floor(smooth(X, Y, 14, 1551) * 6)) / 4),
              hl = hash(lay, X >> 3, 1552);
            c = fy <= 1 ? P0[4] : fy <= 3 ? P0[3] : hl < 0.25 ? P0[2] : hl < 0.8 ? P0[3] : P0[4];
            if ((Y + Math.floor(smooth(X, Y, 14, 1551) * 6)) % 4 === 0) c = mix(c, P0[0], 0.45);
            if (hash(X, 0, 1553) < 0.06 && fy < 6 + hash(X, 1, 1553) * 5) c = hash(X, 2, 1553) < 0.5 ? [120, 92, 60] : P0[1]; // roots
            if (fy >= 1 && fy <= 6 && hash(X, 0, 1554) < 0.62 - fy * 0.08) c = GL.grass.px(X + 0.5, Y + 0.5, X, Y, 1, null, map); // (the grass hanging over the lip)
            if (hash(X >> 1, Y >> 1, 1555) < 0.04 && fy > 6) c = [160, 120, 220]; // a glint of the toxic damp
            c = mix(c, P0[1], Math.max(0, (fy - 8) / 24));
            if (dB <= 1) c = P0[0];
          } else if (r8 && r8S(Y)) {
            c = dB === 0 ? P0[0] : r8curb(X, Y);
            if (map.id === 'cinderhorn' && fy > 6 && dB > 0) {
              const lx = (X + Math.floor(hash(Math.floor(X / 6), 0, 1737) * 3)) % 6;
              c = mix(
                lx === 0 ? R8CLIFF[0] : lx === 1 ? R8CLIFF[3] : hash(Math.floor(X / 6), 1, 1738) < 0.4 ? R8CLIFF[1] : R8CLIFF[2],
                R8CLIFF[0],
                Math.max(0, (fy - 10) / 14),
              );
            } // (Mt. Cinderhorn, blind round 1: under the curb a rock face about a tile tall)   // (Route 8, blind round 2: the south's low rims a stone curb)
          } else if (dusk || wyrm || mm || ember || r8 || iron || mist || frost || r8) {
            // (Route 8, Gemini replica: tall rock columns as Emberfall's, its warm seams too)   // (Emberfall: the same tall slabs in dark basalt, no grass over the lip)   // (Mirrormere, blind round 10: tan columns, a clean lip)   // (Duskhollow, blind round 1: faces of tall rock slabs (Wyrmscale too, in tan sandstone), lit on their left edges and tops, cracks across them, grass hanging over the lip, darker toward the foot)
            const cx0 = X + Math.round((smooth(X, Y, 10, 1400) - 0.5) * 8 + (Y % 23 < 11 ? 0 : 2)),
              cw = 9 + Math.floor(hash(Math.floor(cx0 / 12), 0, 1406) * 6),
              col = Math.floor(cx0 / cw),
              lx = cx0 - col * cw,
              hc = hash(col, 0, 1401),
              ry = Math.floor((Y + hc * 17) / 17);
            c = lx === 0 ? P0[0] : lx === 1 ? P0[3] : lx < 4 ? P0[2] : lx === cw - 1 ? P0[1] : hash(col, ry, 1403) < 0.35 ? P0[1] : P0[2];
            if ((ember || r8) && hash(col, ry, 1407) < 0.08 && lx > 2 && lx < cw - 2 && (Y + Math.floor(hc * 17)) % 17 > 4)
              c = mix(c, [200, 70, 30], 0.35);
            /* (Emberfall: a few warm glowing seams) */ if (!mm && (Y + Math.floor(hc * 17)) % 17 === 0 && hash(col, ry, 1402) < 0.35)
              c = P0[0];
            else if (!mm && (Y + Math.floor(hc * 17)) % 17 === 1 && hash(col, ry, 1402) < 0.35) c = P0[3];
            if (fy < FX * 0.35 && lx > 1 && lx < cw - 1) c = mix(c, P0[3], 0.35);
            if (iron && hash(col, 0, 1408) < 0.3 && lx > 2 && lx < 5 && fy > 4) c = mix(c, [150, 70, 30], 0.4 + 0.2 * Math.sin(Y * 0.3));
            /* (Ironvale: rust running down from the iron in the rock) */ if (
              hash(col, ry, 1405) < 0.12 &&
              lx > 1 &&
              lx < 6 &&
              !mm &&
              !(ember || r8) &&
              !iron &&
              !mist &&
              !frost
            )
              c = mix(c, wyrm ? [96, 136, 52] : [40, 84, 80], 0.6);
            if (dB === 0) c = P0[0];
            else if (fy <= 1) c = P0[4];
            else if (fy <= 3) c = P0[3];
            if (
              !mm &&
              !(ember || r8) &&
              !iron &&
              fy >= 1 &&
              fy <= (mist ? 4 : frost ? 7 : 6) &&
              hash(X, 0, 1404) < (mist ? 0.3 : frost ? 0.62 : 0.42) - fy * 0.07
            )
              c = GL.grass.px(X + 0.5, Y + 0.5, X, Y, 1, null, map);
            c = mix(c, P0[0], ember || r8 ? Math.min(0.3, Math.max(0, (fy - 22) / 90)) : Math.max(0, (fy - 22) / 50)); // (Emberfall: the gym's tall walls stay lit to their foot)
          } else if (brk) {
            // (Breakstone, blind round 4: Gemini's quarry faces: big angular blocks in rough courses, a lit top on each, dark gaps, grass hanging over the lip)
            const gx = Math.floor((X + 7) / 37),
              bh = 11 + Math.floor(hash(gx, 2, 1856) * 6),
              Yo = Y + Math.floor(hash(gx, 0, 1857) * 13) + Math.round((smooth(X, Y, 5, 1851) - 0.5) * 4),
              row = Math.floor(Yo / bh),
              bw = 14 + Math.floor(hash(row, gx, 1855) * 12),
              sx = X + Math.floor(hash(row, 0, 1853) * 20) + Math.round((smooth(X, Y, 4, 1850) - 0.5) * 5),
              col = Math.floor(sx / bw),
              lx = sx - col * bw,
              ly = Yo - row * bh,
              hb = hash(col, row * 31 + gx, 1852); // (blind round 5: courses of uneven height, blocks of uneven width, so no brick pattern)
            c =
              ly === 0 || lx === 0 || (lx <= 1 && ly <= 2) || (lx >= bw - 2 && ly <= 1)
                ? P0[0]
                : ly <= 2
                  ? hb < 0.5
                    ? P0[4]
                    : mix(P0[4], P0[3], 0.5)
                  : lx === 1
                    ? P0[3]
                    : lx >= bw - 2
                      ? P0[1]
                      : ly >= bh - 2
                        ? P0[1]
                        : hb < 0.35
                          ? P0[2]
                          : P0[3];
            if (ly > 2 && lx > 1 && lx < bw - 2 && (lx + ly * 2 + Math.floor(hb * 9)) % 11 === 0) c = P0[1];
            if (hb < 0.14 && ly < 6 && lx > 1) c = mix(c, mm ? [176, 156, 226] : [96, 130, 44], 0.6); // (pits, moss on some tops)
            if (dB === 0) c = P0[0];
            else if (fy <= 1) c = P0[4];
            if (!mm && fy >= 0 && fy <= 7 && hash(X, 0, 1854) < 0.5 - fy * 0.06) c = GL.grass.px(X + 0.5, Y + 0.5, X, Y, 1, null, map);
            c = mix(c, P0[0], Math.max(0, (fy - FX * 0.55) / (FX * 1.6)));
          } else if (tw) {
            // (Thornwick, Gemini replica: boulder faces about 2 tiles tall (rounds 8 and 10: after the spacing taller, as Gemini's c1_r0), a lit lip, darker toward the foot)
            const lip = 2 + Math.floor(smooth(X, 0, 6, 2048) * 3); // (blind round 2: it read as a rock ribbon seen from above: now the plateau's sand overhangs as a lit lip with a dark line under it, then the boulders, lit high, dark toward the foot)
            c =
              dB === 0
                ? P0[0]
                : fy <= lip
                  ? mix(twTop(X, Y), [255, 244, 214], fy <= 1 ? 0.3 : 0.12)
                  : fy === lip + 1
                    ? P0[0]
                    : fy === lip + 2
                      ? P0[1]
                      : mix(twRock(X, Y), c, 0.25);
            if (fy > lip + 2) c = fy < lip + 9 ? mix(c, P0[4], (lip + 9 - fy) / 20) : mix(c, P0[0], Math.max(0, (fy - 15) / 26));
          } else if (h3) {
            // (Sparkfield: tall faces of stacked dark boulders, lit on their tops, moss in the seams, darker toward the foot)
            // boulders: the nearest of a jittered grid of centres; lit top-left, dark crevices where two meet
            const cell = (gx, gy) => [gx * 13 + hash(gx, gy, 1045) * 13, gy * 10 + hash(gx, gy, 1046) * 10];
            let d1 = 1e9,
              d2 = 1e9,
              best = null;
            const gx0 = Math.floor(X / 13),
              gy0 = Math.floor(Y / 10);
            for (let j = -1; j <= 1; j++)
              for (let i = -1; i <= 1; i++) {
                const [cx, cy] = cell(gx0 + i, gy0 + j),
                  dd = Math.hypot((X - cx) * 0.8, Y - cy);
                if (dd < d1) {
                  d2 = d1;
                  d1 = dd;
                  best = [cx, cy, gx0 + i, gy0 + j];
                } else if (dd < d2) d2 = dd;
              }
            const edge = d2 - d1,
              hb = hash(best[2], best[3], 1041),
              sh = 0.55 - ((X - best[0]) * 0.5 + (Y - best[1]) * 0.7) / 9;
            const tex = (smooth(X, Y, 3, 1047) - 0.5) * 0.5;
            c =
              dB === 0
                ? P0[0]
                : fy <= 1
                  ? P0[3]
                  : edge < 1.6 + hb
                    ? hb < 0.25
                      ? dusk
                        ? [22, 48, 50]
                        : [40, 58, 22]
                      : P0[0]
                    : edge < 3
                      ? P0[1]
                      : P0[sh + tex > 0.9 ? 4 : sh + tex > 0.55 ? 3 : sh + tex > 0.15 ? 2 : 1];
            if (hb < 0.18 && edge > 2.4 && sh > 0.4) c = mix(c, dusk ? [40, 84, 80] : [76, 104, 38], 0.6); // (moss on some tops)
            c = mix(c, P0[0], Math.max(0, (fy - 18) / 70));
          }
        } else if (iron && Y < 14 * T && ((X >= 23 * T && X < 25 * T) || (X >= 32 * T && X < 34 * T))) {
          // (Ironvale: the raised foundry yard's and the gym deck's side walls, dressed stone toward the lower road beside them)
          const dir = X < 28 * T ? 1 : -1;
          let ds = 99;
          for (let k = 1; k <= 32; k++) {
            const X2 = X + dir * k;
            if (X2 >= 0 && X2 < W && !wallAt[i + dir * k]) {
              ds = k;
              break;
            }
          }
          if (ds > 14) c = ironTop(X, Y);
          else {
            const bl = Math.floor((Y + hash(X >> 3, 0, 1626) * 9) / 9),
              hb = hash(bl, X >> 3, 1627);
            c = ds <= 1 ? P0[0] : Y % 9 === 0 || (X + bl * 3) % 8 === 0 ? P0[0] : P0[hb < 0.3 ? 1 : hb < 0.75 ? 2 : 3];
            c = mix(c, P0[0], Math.max(0, (6 - ds) / 10));
            if (ds >= 13) c = ds === 13 ? C.ink : P0[4];
          }
        } else if (
          (dusk || bog || wyrm || brk || mm || mist || frost) &&
          (() => {
            const lo = (j) => !wallAt[j] && (!bog || KIND_NAME[kind[j]] === 'water');
            for (let k = 1; k <= (bog ? 10 : 18); k++)
              if ((X + k < W && lo(i + k)) || (X - k >= 0 && (!mm || (X < 9 * T && Y >= 15 * T)) && lo(i - k))) return true;
            return false;
          })()
        ) {
          // (blind round 10: the plaza's west edge by the lower-left shows toward the west)   // (Mirrormere, blind round 3: its side faces show only toward the lower ground, east)   // (Sourmire: only toward the water)   // (Duskhollow: a shelf's side edge shows its rock: a narrow face, dark toward the open side)
          let ds = 99;
          for (let k = 1; k <= 18; k++)
            if (
              (X + k < W && !wallAt[i + k] && (!bog || KIND_NAME[kind[i + k]] === 'water')) ||
              (X - k >= 0 && (!mm || (X < 9 * T && Y >= 15 * T)) && !wallAt[i - k] && (!bog || KIND_NAME[kind[i - k]] === 'water'))
            ) {
              ds = k;
              break;
            }
          const per = 4 + Math.floor(smooth(0, Y, 20, 90) * 4);
          if (wyrm || brk || mm || mist || frost) {
            // (Wyrmscale, blind round 1: a plateau's side drops to the woods: stacked sandstone blocks by the open side, its grass lip above)
            const dsW = mm && !(X < 9 * T && Y >= 15 * T) ? 9 : 13;
            if (ds > dsW) c = GL.grass.px(X + 0.5, Y + 0.5, X, Y, 1, null, map);
            else {
              const bl = Math.floor((Y + hash(X >> 3, 0, 1626) * 9) / 9),
                hb = hash(bl, X >> 3, 1627);
              c =
                ds <= 1
                  ? P0[0]
                  : ds >= 12
                    ? P0[4]
                    : (Y + Math.floor(hash(X >> 3, 0, 1626) * 9)) % 9 === 0 || (X + bl * 3) % 8 === 0
                      ? P0[0]
                      : P0[hb < 0.3 ? 1 : hb < 0.75 ? 2 : 3];
              c = mix(c, P0[0], Math.max(0, (6 - ds) / 10));
              if (ds === dsW || (ds === dsW - 1 && hash(X, Y >> 1, 1628) < 0.5)) c = GL.grass.px(X + 0.5, Y + 0.5, X, Y, 1, null, map);
            }
          } else if (bog) {
            c = ds <= 1 ? P0[0] : ds <= 2 ? P0[1] : (Y + (X >> 1)) % 4 === 0 ? P0[2] : ds > 7 ? P0[4] : P0[3];
            if (ds >= 9) c = GL.grass.px(X + 0.5, Y + 0.5, X, Y, 1, null, map);
          } else
            c = ds <= 1 ? P0[0] : (Y + Math.floor(smooth(X, Y, 3, 82) * 3)) % per === 0 ? P0[1] : ds < 6 ? P0[1] : ds < 12 ? P0[2] : P0[3];
          let dU = 0;
          while (dU < 4 && Y - dU - 1 >= 0 && wallAt[(Y - dU - 1) * W + X]) dU++;
          if (dU < 3 && Y > 0) c = dU === 0 ? GL.grass.px(X + 0.5, Y + 0.5, X, Y, 1, null, map) : mix(c, [60, 110, 96], 0.5);
        } else if (tw && X >= 53.2 * T * (map.scaledBy || 1) && Y >= 24.6 * T * (map.scaledBy || 1) && Y < 26 * T * (map.scaledBy || 1)) {
          // (Thornwick, Gemini replica, blind round 5: the ruins' plateau in two levels, Gemini's c1_r1: a face about a tile tall where the upper level steps down to the shelf over the ruins road (the rock is solid either way: paint only))
          const k = T * (map.scaledBy || 1),
            fy = Y - Math.floor(24.6 * k);
          c =
            fy <= 2
              ? mix(twTop(X, Y), [255, 244, 214], 0.2)
              : fy === 3
                ? P0[0]
                : fy === 4
                  ? P0[1]
                  : mix(twRock(X, Y), P0[0], Math.max(0, (fy - 12) / 24));
          if (Y === Math.floor(26 * k) - 1) c = P0[0];
        } else if (tw && twHi(X, Y) >= 0) {
          // (the higher rock: a lit lip, then its face, darker toward its foot by the strip)
          const dh = twHi(X, Y);
          c = dh < 2 ? P0[0] : dh < 4 ? P0[4] : mix(twRock(X, Y), P0[0], Math.max(0, 0.3 - dh / 80));
        } else if (tw && twSide(X, i) < twSB(X, Y)[0] + twSB(X, Y)[1] + 2) {
          // (Thornwick, Gemini replica: where the rim runs up and down it shows a boulder face or only a thin crumbling lip, as Gemini draws each stretch (twSB; blind rounds 2-8) toward the open ground on either side (c0_r1, c0_r2, c1_r1), the top's sand behind; blind round 1: not along the south rim's top edge, which is a thin line in Gemini's c0_r2 / c1_r2)
          const ds = twSide(X, i),
            [sw, back] = twSB(X, Y); // (round 6: a face set back from the town's edge has a thin lip and a strip of the plateau's sand in front of it)
          c =
            back && ds <= back
              ? ds <= 2
                ? P0[2]
                : twTop(X, Y)
              : sw <= 2
                ? ds <= 2
                  ? P0[2]
                  : P0[4]
                : ds <= sw + back
                  ? mix(
                      mix(twRock(X, Y), (Y + Math.floor(smooth(X, Y, 8, 85) * 3)) % 4 === 0 ? P0[1] : P0[2], 0.3),
                      P0[0],
                      (X < W / 2 ? 0.12 : 0.3) + Math.max(0, (3 - ds + back) / 6),
                    )
                  : P0[4]; /* (round 7: the east rim's west-facing face in shade, the light from the upper left) */
        } else if (h3) {
          // the upper level's own grass runs to the edge: lit tufts at the lip, an ink line where the face starts
          const sh = smooth(X, Y, 26, 1100) * 0.7 + smooth(X, Y, 7, 1101) * 0.3;
          c = ember
            ? mix(band(TOP, X, Y, 10, 84), [255, 255, 255], 0.12)
            : iron
              ? ironTop(X, Y)
              : dusk || bog || wyrm || brk || mm || mist || frost
                ? GL.grass.px(X + 0.5, Y + 0.5, X, Y, 1, null, map)
                : sh < 0.4
                  ? [44, 86, 30]
                  : sh < 0.62
                    ? [82, 134, 40]
                    : [100, 152, 46];
          if (ember && X > 40 * T && X < 49 * T && Y > 2 * T && Y < 13 * T) {
            let ds = 0;
            for (let k = 1; k <= 24; k++)
              if (X + k < W && !wallAt[i + k]) {
                ds = k;
                break;
              } // (Emberfall, Gemini replica, blind round 1: the west plateau over the lava basin shows a rock face down its east side, about 1.5 tiles)
            if (ds > 0) {
              const col = Math.floor((X + Math.floor(smooth(X, Y, 6, 1745) * 4)) / 5);
              c =
                ds <= 1
                  ? EMBERCLIFF[0]
                  : ds >= 23
                    ? EMBERCLIFF[4]
                    : (X + Math.floor(smooth(X, Y, 6, 1745) * 4)) % 5 === 0
                      ? EMBERCLIFF[0]
                      : hash(col, Y >> 4, 1746) < 0.1
                        ? mix(EMBERCLIFF[2], [220, 80, 20], 0.45)
                        : ds > 16
                          ? EMBERCLIFF[3]
                          : EMBERCLIFF[2];
            }
          }
          if (ember && ((X > 61 * T && Y < 19 * T) || (X > 57 * T && Y < 9 * T))) {
            const cw = 22,
              chh = 40,
              gx0 = Math.floor(X / cw),
              gy0 = Math.floor(Y / chh);
            let d1 = 1e9,
              d2 = 1e9,
              b = null; // (Emberfall, Gemini replica: the rock north-east of the mine is the volcano's flank rising, big dark crags lit on their tops, a few glowing cracks; paint only)
            for (let jj = -1; jj <= 1; jj++)
              for (let kk = -1; kk <= 1; kk++) {
                const gx = gx0 + kk,
                  gy = gy0 + jj,
                  cx = (gx + hash(gx, gy, 1741)) * cw,
                  cy = (gy + hash(gx, gy, 1742)) * chh,
                  dd = Math.hypot((X - cx) * 1.3, (Y - cy) * 0.6);
                if (dd < d1) {
                  d2 = d1;
                  d1 = dd;
                  b = [cx, cy, gx, gy];
                } else if (dd < d2) d2 = dd;
              }
            const e = d2 - d1,
              sh = 0.4 - ((X - b[0]) * 0.9 + (Y - b[1]) * 0.25) / 12 + (smooth(X, Y, 4, 1744) - 0.5) * 0.3,
              hb = hash(b[2], b[3], 1743);
            c =
              e < 2.5
                ? EMBERCLIFF[0]
                : e < 4
                  ? hb < 0.12
                    ? mix(EMBERCLIFF[1], [220, 80, 20], 0.5)
                    : X < b[0]
                      ? mix(EMBERCLIFF[3], [210, 120, 70], 0.3)
                      : EMBERCLIFF[1]
                  : EMBERCLIFF[sh > 0.85 ? 3 : sh > 0.45 ? 2 : 1];
          } // (warm light on the crags' left edges)
          let dL = 0;
          while (dL < FX + 4 && Y + dL + 1 < H && wallAt[(Y + dL + 1) * W + X]) dL++; // (pixels of wall below: FACE+1 means the lip)
          if (Y + dL + 1 >= H) {
          } else if (dL === FX) c = C.ink;
          else if (dL === FX + 1 || ((dusk || mm) && dL <= FX + 3))
            c = mix(
              c,
              dusk
                ? [140, 200, 170]
                : mm
                  ? [214, 202, 250]
                  : ember
                    ? [176, 150, 130]
                    : iron
                      ? [190, 160, 126]
                      : mist
                        ? [236, 240, 230]
                        : frost
                          ? [255, 255, 255]
                          : [150, 196, 70],
              dusk || mm ? 0.75 - (dL - FX - 1) * 0.15 : 0.55,
            ); /* (Mirrormere, blind round 3: a lit lilac lip on every top edge) */
          else if (dL === FX + 2 && hash(X >> 1, Y, 1120) < 0.5)
            c = mix(c, dusk ? [110, 170, 140] : ember || iron ? [176, 150, 130] : [150, 196, 70], 0.3);
          if (hash(X >> 1, Y >> 1, 83) < 0.08 && !mm && !ember && !iron && !mist && !frost)
            c = mix(c, dusk ? [16, 40, 44] : [30, 60, 22], 0.5);
        } else if (cave) {
          // boulders seen from above
          const n2 = smooth(X, Y, 22, 86),
            rim = !isW(X, Y - 1) || !isW(X, Y - 2),
            rimL = !isW(X - 1, Y) || !isW(X - 2, Y); /* (cave review: two close dark tones, a lit rim, no camouflage) */
          c = rim
            ? P0[3]
            : rimL
              ? mix(P0[2], P0[3], 0.5)
              : mix(n2 > 0.55 ? mix(P0[1], P0[2], 0.35) : P0[1], P0[0], 0.3); /* (shadowed rock tops, a lit rim) */
          if (!rim && hash(X >> 2, Y >> 2, 88) < 0.05 && smooth(X, Y, 3, 89) > 0.6) c = mix(c, P0[2], 0.6);
        } else {
          c = tw
            ? twTop(X, Y)
            : TOP
              ? mix(band(TOP, X, Y, 10, 84), [255, 255, 255], 0.24)
              : /* (Thornwick, Gemini replica, blind round 1: the rim's top a paler, duller sand than the town, a terrace of its own: Gemini 206,158,82) */ n <
                  0.35
                ? P0[2]
                : n < 0.7
                  ? P0[3]
                  : P0[4];
          if (!TOP && map.biome !== 'cave' && hash(X >> 1, Y >> 1, 83) < 0.18) c = C.grass[0]; // a little moss up top
          if (map.id === 'route7' && isW(X, Y - 10) && isW(X, Y + 10)) {
            let ds = 0;
            for (let k = 1; k <= 6; k++)
              if (X + k < W && !wallAt[i + k]) {
                ds = k;
                break;
              } // (Route 7, Gemini replica, blind round 4: the west rim shows a narrow rock face toward the road side, east; round 5: only where the rim runs up and down, not along the south rim's slants)
            if (ds > 1)
              c =
                ds === 6 ? R7CLIFF[4] : (Y + Math.floor(smooth(X, Y, 3, 82) * 3)) % 5 === 0 ? R7CLIFF[1] : ds < 4 ? R7CLIFF[2] : R7CLIFF[3];
          }
          if (r8) {
            const k8 = T * (map.scaledBy || 1),
              t = map.id === 'route8' ? (X / k8 - 33.5) / 6.5 : -1,
              ly = (49.6 + Math.min(1, Math.max(0, t)) * 3.4) * k8 + Math.round((smooth(X, 0, 7, 1731) - 0.5) * 6),
              fy = Y - ly; // (Route 8, Gemini replica, blind round 1: the south-east plateau steps down to a lower level: a stacked-stone face about 1.7 tiles tall between them; paint only, both levels block)
            if (r8S(Y) && !(t >= 0 && t <= 1.05 && fy >= 0 && fy < 34)) {
              let ds = 99;
              for (let q = 1; q <= 5; q++)
                if ((X + q < W && !wallAt[i + q]) || (X - q >= 0 && !wallAt[i - q])) {
                  ds = q;
                  break;
                }
              if (ds <= 5) c = r8curb(X, Y);
            } // (blind round 2: the curb runs down the plateaus' sides too)
            if (t >= 0 && t <= 1.05 && fy >= 0 && fy < 30)
              c = fy >= 28 ? R8RIM[0] : fy <= 1 ? R8RIM[4] : mix(r8curb(X, Y * 0.55, 1.3), R8RIM[0], Math.max(0, (fy - 16) / 40)); // (blind rounds 2-4: pale upright stones, as the curbs, not dark rock, about two tiles)
            else if (t >= 0 && t <= 1.05 && fy >= 30 && fy < 34) c = mix(c, [20, 16, 16], 0.45 * (1 - (fy - 30) / 4));
          }
        }
        if ((spark || bog || wyrm || brk || mm) && !open) {
        } /* (Sparkfield tops blend into the level they belong to; Sourmire's island too) */
        else if (!isW(X - 1, Y) || !isW(X + 1, Y)) c = P0[0];
        else if (!isW(X, Y - 1)) c = P0[4];
        else if (!isW(X + 2, Y)) c = mix(c, P0[0], 0.6);
        else if (!isW(X - 2, Y)) c = mix(c, P0[4], 0.5);
        if (tw && twTerr(X, Y)) c = !isW(X - 1, Y) || !isW(X + 1, Y) || !isW(X, Y - 1) || !isW(X, Y + 1) ? TWSTONE[0] : twStone(X, Y);
        set(X, Y, c);
      }
    if (map.id === 'thornwick')
      for (let ty = 0; ty < map.h; ty++)
        for (let tx = 0; tx < map.w; tx++) {
          // (Thornwick, Gemini replica: dry brush tufts here and there on the open sand and the rim tops, an odd grey-green bush; c1_r0, c1_r1, c0_r2)
          const ch = map.at(tx, ty),
            h1 = hash(tx, ty, 7401);
          if (h1 >= (ch === 'x' ? 0.1 : 0.03) || !(ch === 'd' || ch === 'x')) continue;
          const bx = tx * T + 4 + Math.floor(hash(tx, ty, 7402) * 8),
            by = ty * T + 9 + Math.floor(hash(tx, ty, 7403) * 6);
          if (
            ch === 'x' &&
            !(
              wallAt[by * W + bx] &&
              by + FACE + 4 < H &&
              wallAt[(by + FACE + 4) * W + bx] &&
              twSide(bx, by * W + bx) > 24 &&
              twUp(bx, by - 6) > 14
            )
          )
            continue; // (on a rim's top only, not on its faces)
          if (
            ch === 'd' &&
            [
              [0, 1],
              [0, -1],
              [1, 0],
              [-1, 0],
            ].some(([dx, dy]) => !'dx'.includes(map.at(tx + dx, ty + dy)))
          )
            continue; // (open sand only: not by a road, a door or the oasis)
          const bush = ch === 'x' && hash(tx, ty, 7404) < 0.3;
          /* (blind round 2: the green bushes on the plateaus only) */ set(bx - 2, by + 1, mix(get(bx - 2, by + 1), [60, 40, 20], 0.3));
          for (let k = -3; k <= 3; k++) set(bx + k, by + 1, mix(get(bx + k, by + 1), [60, 40, 20], 0.35));
          if (bush) {
            for (let yy = -6; yy <= 0; yy++)
              for (let xx = -6; xx <= 6; xx++) {
                const q = (xx / 6.5) ** 2 + ((yy + 3) / 3.8) ** 2;
                if (q <= 1) set(bx + xx, by + yy, q > 0.7 ? TWBRUSH[3] : (xx + yy * 3) % 4 === 0 ? TWBRUSH[3] : TWBRUSH[4]);
              }
            continue;
          }
          const n = 8 + Math.floor(hash(tx, ty, 7405) * 5);
          for (let s = 0; s < n; s++) {
            const a = -1.3 + (2.6 * s) / (n - 1) + (hash(tx * 7 + s, ty, 7406) - 0.5) * 0.3,
              len = 6 + hash(tx, ty * 5 + s, 7407) * 6;
            for (let t = 0; t <= len; t++)
              set(
                Math.round(bx + Math.sin(a) * t),
                Math.round(by - Math.cos(a) * t * 0.9),
                t > len - 1.5 ? TWBRUSH[2] : s % 2 ? TWBRUSH[1] : TWBRUSH[0],
              );
          }
        }
    if (map.id === 'duneruins') {
      const k = map.scaledBy || 1; // (Dune Ruins, Gemini replica, blind round 5: the wall crystals stay where Gemini drew them, picked on the unscaled 40x40 grid and moved with the spacing scale, on the wall's bottom row above the floor)
      for (let t0 = 0; t0 < 40; t0++)
        for (let s0 = 0; s0 < 40; s0++) {
          if (hash(s0, t0, 216) >= 0.07) continue;
          const tx = Math.round((s0 + 0.5) * k - 0.5),
            ty = Math.round((t0 + 1) * k) - 1,
            below = map.at(tx, ty + 1);
          if (ty + 1 < map.h && map.at(tx, ty) === 'C' && below !== 'C' && below !== 'x') wallCrystals.push([tx, ty]);
        }
    }
    if (map.biome === 'cave') {
      for (let ty = 0; ty < map.h; ty++)
        for (let tx = 0; tx < map.w; tx++) {
          const ch = map.at(tx, ty),
            below = map.at(tx, ty + 1);
          if (map.id !== 'duneruins' && ch === 'C' && below !== 'C' && below !== 'x' && ty + 1 < map.h && hash(tx, ty, 216) < 0.07)
            wallCrystals.push([tx, ty]);
          if (!'cu'.includes(ch)) continue;
          const h1 = hash(tx, ty, 217);
          if (h1 < 0.05) {
            const X = tx * T + 3 + Math.floor(hash(tx, ty, 218) * 8),
              Y = ty * T + 4 + Math.floor(hash(tx, ty, 219) * 8); // a puddle with a glint
            for (let yy = -2; yy <= 2; yy++)
              for (let xx = -4; xx <= 4; xx++)
                if ((xx / 4.5) ** 2 + (yy / 2.5) ** 2 <= 1) set(X + xx, Y + yy, yy < 0 ? [70, 96, 120] : [50, 70, 96]);
            set(X - 2, Y - 1, [180, 210, 230]);
          } else if (h1 < 0.13 && map.biome !== 'cave') {
            const X = tx * T + 2 + Math.floor(hash(tx, ty, 220) * 10),
              Y = ty * T + 3 + Math.floor(hash(tx, ty, 221) * 10); // rubble
            for (let i = 0; i < 4; i++) {
              const px = X + Math.floor(hash(tx, ty, 222 + i) * 6),
                py = Y + Math.floor(hash(tx, ty, 226 + i) * 4);
              set(px, py, CAVE[4]);
              set(px + 1, py, CAVE[3]);
              set(px, py + 1, CAVE[0]);
              set(px + 1, py + 1, CAVE[0]);
            }
          }
        }
    }
    // ledges: a grass lip, a stepped face, the ink at its foot and a soft shadow (as the arenas' ledges); hop down only
    for (let ty = 0; ty < map.h; ty++)
      for (let tx = 0; tx < map.w; tx++) {
        if (map.at(tx, ty) !== 'L') continue;
        const LG =
          map.id === 'route3'
            ? R3LEDGE
            : map.id === 'frostmere'
              ? [FROSTCLIFF[4], FROSTCLIFF[3], FROSTCLIFF[2], FROSTCLIFF[1], FROSTCLIFF[0]]
              : /* (Frostmere: the sledding hill's lip in frosted rock) */ (BIOME_BASE[map.biome] || 'grass') === 'grass'
                ? LEDGE
                : [CLIFF[4], CLIFF[3], CLIFF[2], CLIFF[1], CLIFF[0]]; // (a rock lip off the grass)   // (Route 3, blind round 3: Gemini's brighter ledge)
        let l0 = tx,
          l1 = tx;
        while (map.at(l0 - 1, ty) === 'L') l0--;
        while (map.at(l1 + 1, ty) === 'L') l1++; /* (polish: the run's ends get round caps, the lip waves a little) */
        for (let x = 0; x < T; x++) {
          const X = tx * T + x,
            bump = X % 4 === 0 ? 1 : 0,
            ex = Math.min(X - l0 * T, (l1 + 1) * T - 1 - X),
            off = Math.round(Math.sin(X * 0.09 + ty) * 1.2),
            cap = ex < 5 ? 5 - ex : 0;
          for (let k2 = cap; k2 <= 8 - Math.min(2, cap >> 1); k2++) {
            const Y = ty * T + 6 + k2 + off;
            let c;
            if (k2 === 0) c = LG[0];
            else if (k2 <= 5 && map.id === 'route3' && (X % 3 === 0 || (X % 3 === 1 && k2 >= 4)) && hash(X, ty, 1710) < 0.75)
              c = LG[4]; /* (Route 3: grass-blade ticks down the face) */
            else if (k2 <= 5) c = LG[Math.min(4, 1 + Math.floor(k2 * 0.8) + bump)];
            else if (k2 === 6) c = map.id === 'route3' ? mix(LG[4], C.ink, 0.45) : C.ink;
            else
              c = mix(
                get(X, Y),
                C.ink,
                map.id === 'route3' ? (k2 === 7 ? 0.42 : 0.26) : k2 === 7 ? 0.3 : 0.12,
              ); /* (Route 3, blind round 4: a soft dark base, no hard ink line; round 5: a deeper shadow band under it) */
            set(X, Y, c);
          }
        }
      }
    // short-grass tuft marks on grass; ripples, sparkles, embers on the others
    for (let cy = 0; cy < H; cy += 6)
      for (let cx = 0; cx < W; cx += 8) {
        const X = cx + Math.floor(hash(cx, cy, 26) * 6),
          Y = cy + Math.floor(hash(cx, cy, 27) * 4),
          kd = kind[Y * W + X];
        if (
          hash(cx, cy, 28) < 0.35 ||
          [
            [0, 0],
            [2, 0],
            [1, 1],
            [2, -1],
          ].some(([a, b]) => kind[(Y + b) * W + X + a] !== kd) ||
          'gTPyYaK'.includes(at(X, Y))
        )
          continue;
        const M =
          map.id === 'mirrormere' && KIND_NAME[kd] === 'grass'
            ? [
                [128, 104, 210],
                [204, 190, 252],
              ]
            : GL[KIND_NAME[kd]]?.mark;
        if (!M || wallAtG?.[Y * W + X]) continue; // (Mirrormere: lilac tuft marks, not green)
        set(X, Y, M[0]);
        set(X + 1, Y + 1, M[0]);
        set(X + 2, Y, M[0]);
        set(X + 2, Y - 1, M[1]);
        if (hash(cx, cy, 29) < 0.4) set(X, Y - 1, M[1]);
      }
    for (let k2 = 0; k2 < (W * H) / 220; k2++) {
      const X = Math.floor(hash(k2, 1, 31) * W),
        Y = Math.floor(hash(k2, 2, 31) * H),
        kd = KIND_NAME[kind[Y * W + X]];
      if (kd === 'dirt' && hash(k2, 3, 31) < 0.6) {
        const BP = PATHS[map.biome];
        set(X, Y + 1, BP ? BP[0] : C.dirtD);
        set(X + 1, Y + 1, BP ? BP[0] : C.dirtD);
        set(X, Y, BP ? BP[4] : C.dirtL);
        set(X + 1, Y, BP ? BP[3] : [232, 220, 196]);
      } else if (kd === 'sand' && hash(k2, 3, 31) < 0.06) {
        set(X, Y, [250, 236, 220]);
        set(X + 1, Y, [236, 196, 180]);
      } else if (
        (kd === 'cave' || kd === 'volcanic' || kd === 'desert') &&
        hash(k2, 3, 31) < 0.5 &&
        !(map.id === 'thornwick' && wallAtG?.[Y * W + X])
      ) {
        /* (Thornwick, blind round 2: no sand pebbles on the rock faces) */ const P0 =
          kd === 'cave' ? CAVEW : kd === 'volcanic' ? VOLC : DESERT;
        set(X, Y + 1, P0[0]);
        set(X + 1, Y + 1, P0[0]);
        set(X, Y, P0[3]);
      } else if (kd === 'snow' && hash(k2, 3, 31) < 0.4) set(X, Y, [255, 255, 255]);
    }
  }

  // ---- Sparkfield (Gemini's Electric design): lightning cracks glowing in the scorched earth, waterfalls over the cliffs, copper
  // cables lying on the grass
  const falls = [],
    crackPx = [],
    sparkAt = [];
  if (!map.indoor && map.id === 'sparkfield') {
    const src = new Uint8ClampedArray(d);
    // jagged lightning cracks: random walks of short straight runs that fork, kept inside the scorched ground
    const isS = (X, Y) => X > 0 && Y > 0 && X < W && Y < H && KIND_NAME[kind[(Y | 0) * W + (X | 0)]] === 'scorch',
      src0 = new Uint8ClampedArray(d);
    const scorchTiles = [];
    for (let ty = 0; ty < map.h; ty++) for (let tx = 0; tx < map.w; tx++) if (map.at(tx, ty) === 'e') scorchTiles.push([tx, ty]);
    const crack = (x, y, a, n, wd, arc, k) => {
      for (let i = 0; i < n; i++) {
        const len = 3 + hash(k, i, 1056) * 5,
          na = a + (i % 2 ? 0.7 : -0.7) + (hash(i, k, 1057) - 0.5) * 0.5; // (zigzag)
        for (let t = 0; t < len; t++) {
          x += Math.cos(na);
          y += Math.sin(na) * 0.8;
          if (!isS(x, y)) return;
          const X = Math.round(x),
            Y = Math.round(y);
          for (let q = 0; q < Math.min(wd, 2); q++) {
            const col =
              q === 0 && hash(X, Y, 1054) < 0.3 ? (arc ? [220, 248, 255] : [255, 252, 200]) : arc ? [120, 222, 255] : [255, 228, 64];
            set(X, Y + q, col);
            crackPx.push(X, Y + q, arc ? 1 : 0);
          }
          for (const [ox, oy] of [
            [0, -1],
            [0, wd],
            [-1, 0],
            [1, 0],
          ]) {
            if (!isS(X + ox, Y + oy)) continue;
            const j = ((Y + oy) * W + X + ox) * 4;
            set(X + ox, Y + oy, mix([src0[j], src0[j + 1], src0[j + 2]], arc ? [50, 130, 170] : [170, 130, 20], wd > 1 ? 0.45 : 0.25));
          }
          if (hash(X, Y, 1055) < 0.03) sparkAt.push([X, Y, arc]);
        }
        if (wd > 1 && hash(k, i, 1058) < 0.3)
          crack(
            x,
            y,
            na + (hash(i, k, 1059) < 0.5 ? 1 : -1) * (0.7 + hash(k, i, 1060) * 0.5),
            2 + Math.floor(hash(k, i, 1061) * 3),
            1,
            arc,
            k * 7 + i + 1,
          );
      }
    };
    scorchTiles.forEach(([tx, ty], k) => {
      if (hash(tx, ty, 1062) > 0.42) return;
      const x = tx * T + 8,
        y = ty * T + 8;
      if (!isS(x, y)) return;
      const arc = hash(tx, ty, 1063) < 0.4;
      crack(x, y, hash(tx, ty, 1064) * TAU, 6, 2, arc, k * 31 + 5);
      crack(x, y, hash(tx, ty, 1064) * TAU + Math.PI, 5, 2, arc, k * 31 + 17);
    });
  }
  if (
    !map.indoor &&
    (map.id === 'sparkfield' || map.id === 'wyrmscale' || map.id === 'breakstone' || map.id === 'emberfall' || map.id === 'route6')
  ) {
    // (Route 6, Gemini replica: the little fall down the big east cliff)   // (the falls: Sparkfield's, Wyrmscale's, Breakstone's; Emberfall's hot fall, milky)
    for (let ty = 0; ty < map.h; ty++)
      for (let tx = 0; tx < map.w; tx++) {
        if (map.at(tx, ty) !== 'F') continue;
        falls.push([tx, ty]);
        const top = map.at(tx, ty - 1) !== 'F',
          foot = map.at(tx, ty + 1) !== 'F',
          edgeL = map.at(tx - 1, ty) !== 'F',
          edgeR = map.at(tx + 1, ty) !== 'F';
        for (let y = 0; y < T; y++)
          for (let x = -2; x < T + 2; x++) {
            const X = tx * T + x,
              Y = ty * T + y,
              wob = Math.round((smooth(X, Y, 5, 1061) - 0.5) * 7);
            if ((x < 0 && (!edgeL || x < wob - 1)) || (x >= T && (!edgeR || x - T > wob))) continue;
            if ((edgeL && x < wob - 1) || (edgeR && x > T - 1 + wob)) continue;
            if (map.id === 'route6' && x < 9 + wob) continue; // (Route 6: a narrower fall, hugging the cliff face)
            const st = hash(X >> 1, 0, 1060),
              dv = smooth(X, Y * 0.25, 3, 1062);
            let c = st < 0.22 ? [216, 242, 252] : st < 0.5 ? [130, 196, 236] : st < 0.8 ? [80, 156, 216] : [50, 116, 186];
            if (dv < 0.3) c = mix(c, [40, 100, 170], 0.4);
            const fo = smooth(X * 0.6, Y * 0.18, 4, 1063);
            if (fo > 0.62) c = mix(c, [236, 248, 255], Math.min(1, (fo - 0.62) * 5));
            if ((edgeL && x < wob + 1) || (edgeR && x > T - 3 + wob)) c = [226, 246, 255];
            if (top && y < 3) c = y === 0 ? [36, 90, 150] : [200, 236, 250];
            if (foot && y > T - 7) c = BAYER[(Y & 3) * 4 + (X & 3)] < 0.85 - (T - 1 - y) * 0.08 ? [240, 250, 255] : [170, 220, 245];
            if (map.id === 'emberfall') c = mix(c, [168, 222, 206], 0.4);
            if (map.id === 'route6') c = mix(c, [226, 246, 255], 0.45); // (Route 6: Gemini's fall is thin white streams)
            kind[Y * W + X] = GL.water.id;
            set(X, Y, c);
          }
        if (foot && map.id !== 'route6')
          for (let y = T; y < T + 11; y++)
            for (let x = 0; x < T; x++) {
              const X = tx * T + x,
                Y = ty * T + y;
              if (Y < H && KIND_NAME[kind[Y * W + X]] === 'water' && BAYER[(Y & 3) * 4 + (X & 3)] < 0.8 - (y - T) * 0.07)
                set(X, Y, [232, 246, 252]);
            }
      }
  }
  if (!map.indoor && map.id === 'sparkfield') {
    for (const line of map.cables || [])
      for (let k = 0; k < line.length - 1; k++) {
        const [ax, ay] = line[k],
          [bx, by] = line[k + 1],
          n = Math.ceil(Math.hypot(bx - ax, by - ay) * T);
        for (let i = 0; i <= n; i++) {
          const t = i / n,
            X = Math.round((ax + (bx - ax) * t) * T + Math.sin(t * 9 + k) * 2),
            Y = Math.round((ay + (by - ay) * t) * T + Math.sin(t * Math.PI) * 6 + Math.sin(t * 13 + k) * 1.2);
          set(X, Y + 3, mix(get(X, Y + 3), [10, 10, 8], 0.4));
          set(X, Y - 1, [50, 26, 14]);
          set(X, Y, [196, 118, 62]);
          set(X, Y + 1, [150, 82, 40]);
          set(X, Y + 2, [70, 36, 18]);
        }
      }
  }

  // ---- Duskhollow (blind round 1): the shrine's paving is a low raised platform (a stone face along its south edge, a shadow below it);
  // fallen orange leaves over the grass
  if (!map.indoor && map.id === 'duskhollow') {
    for (const [ux, uy, uw, uh] of map.upper || [])
      for (let Y = uy * T; Y < (uy + uh) * T; Y++)
        for (let X = ux * T; X < (ux + uw) * T; X++) {
          if (X >= W || Y >= H) continue;
          const kn = KIND_NAME[kind[Y * W + X]];
          if (kn === 'grass' || kn === 'dirt') set(X, Y, mix(get(X, Y), [96, 150, 140], 0.24));
        } // (blind round 4: the raised levels catch more moonlight than the ground below)
    for (let k = 0; k < (W * H) / 260; k++) {
      const X = Math.floor(hash(k, 1, 1410) * W),
        Y = Math.floor(hash(k, 2, 1410) * H);
      if (KIND_NAME[kind[Y * W + X]] !== 'grass' || wallAtG?.[Y * W + X]) continue;
      const col = [
        [196, 98, 40],
        [168, 70, 34],
        [214, 140, 56],
      ][Math.floor(hash(k, 3, 1410) * 3)];
      set(X, Y, col);
      set(X + 1, Y, mix(col, [70, 30, 14], 0.4));
      if (hash(k, 4, 1410) < 0.5) set(X, Y + 1, mix(col, [70, 30, 14], 0.3));
    }
  }

  // (Mistral Heights: the Cloudway's launch pier out over the clouds: its stone underside dropping into them, white railings down both
  // sides, a blue-and-white wind sock at the tip)
  if (map.id === 'mistral') {
    let px0 = map.w,
      py0 = map.h,
      py1 = -1;
    for (let ty = 0; ty < map.h; ty++)
      for (let tx = 0; tx < map.w; tx++)
        if (map.at(tx, ty) === 'Q' && map.at(tx, ty - 1) === '~' && map.at(tx, ty + 3) === '~') {
          px0 = Math.min(px0, tx);
          py0 = Math.min(py0, ty);
          py1 = Math.max(py1, ty + 2);
        }
    if (py1 > 0) {
      const X0 = px0 * T,
        X1 = map.w * T,
        Y0 = py0 * T,
        Y1 = (py1 + 1) * T;
      for (let X = X0; X < X1; X++)
        for (let k = 0; k < 14; k++) {
          const Y = Y1 + k;
          if (Y >= H) break;
          set(X, Y, k === 0 ? C.ink : k < 3 ? MISTCLIFF[3] : mix(MISTCLIFF[2], MISTCLIFF[1], k / 14));
          if (k === 13) set(X, Y, C.ink);
        } // the underside
      for (let X = X0; X < X1; X++) for (let k = 14; k < 22 && Y1 + k < H; k++) shadeAt(X, Y1 + k, 0.25 * (1 - (k - 14) / 8));
      for (const Yr of [Y0 + 1, Y1 - 3])
        for (let X = X0 - 2; X < X1; X++) {
          set(X, Yr, C.ink);
          set(X, Yr + 1, [250, 250, 252]);
          set(X, Yr + 2, [190, 194, 204]);
          if ((X - X0) % 12 === 0) for (let k = -6; k < 3; k++) set(X, Yr + k, k === -6 ? C.ink : [236, 238, 244]);
        } // the railings
    }
  }
  // (Ironvale: the canal deep in the gorge's shade, the gorge's near (south) rim seen from above as a rock edge along the water, ore rails
  // on their sleepers, and the rail tunnel's mouth east: timber posts and a lintel, the dark going in)
  if (map.id === 'ironvale') {
    for (let ty = 0; ty < map.h; ty++)
      for (let tx = 0; tx < map.w; tx++) {
        if (map.at(tx, ty) !== 'w') continue;
        const rim = map.at(tx, ty + 1) !== 'w' && map.at(tx, ty + 1) !== 'B';
        for (let y = 0; y < T; y++)
          for (let x = 0; x < T; x++) {
            const X = tx * T + x,
              Y = ty * T + y,
              ry = y - (T - 7) + Math.round((smooth(X, 0, 5, 2440) - 0.5) * 3);
            set(X, Y, mix(get(X, Y), [10, 22, 40], 0.3));
            if (rim && ry >= 0)
              set(X, Y, ry === 0 ? C.ink : ry === 1 ? IRONCLIFF[1] : ry < 4 ? IRONCLIFF[2] : ry < 6 ? IRONCLIFF[3] : IRONCLIFF[4]);
          }
      }
    const rail = (x0, x1, ty) => {
      const Y0 = ty * T + 4,
        Y1 = ty * T + 11;
      for (let X = x0 * T; X < (x1 + 1) * T; X++) {
        if (X % 6 < 3) for (let Y = Y0 - 1; Y <= Y1 + 1; Y++) set(X, Y, X % 6 === 0 ? [110, 74, 46] : [84, 54, 34]);
        for (const Y of [Y0, Y1]) {
          set(X, Y, [170, 170, 176]);
          set(X, Y + 1, [70, 70, 78]);
        }
      }
    };
    rail(44, 53, 27);
    rail(45, 51, 38);
    for (let Y = 26 * T; Y < 29 * T; Y++)
      for (let X = 49 * T; X < 54 * T; X++) set(X, Y, mix(get(X, Y), [8, 6, 8], Math.min(0.85, ((X - 49 * T) / (5 * T)) * 1.1))); // the dark of the tunnel
    for (let X = 49 * T; X < 49 * T + 6; X++) {
      for (let Y = 26 * T - 6; Y < 29 * T + 2; Y++)
        set(X, Y, X === 49 * T || X === 49 * T + 5 ? C.ink : X < 49 * T + 3 ? WOOD[3] : WOOD[1]);
    } // the lintel across the mouth
    for (const Y0 of [26 * T - 10, 29 * T - 2])
      for (let Y = Y0; Y < Y0 + 12; Y++)
        for (let X = 48 * T + 4; X < 50 * T; X++)
          set(X, Y, Y === Y0 || X === 48 * T + 4 || X === 50 * T - 1 ? C.ink : Y < Y0 + 3 ? WOOD[3] : WOOD[2]); // the posts each side
  }
  // ---- small ground details scattered over open ground (they block nothing): rocks and cracks, drifts, pebbles, bones
  if (!map.indoor)
    for (let ty = 0; ty < map.h; ty++)
      for (let tx = 0; tx < map.w; tx++) {
        if (
          map.at(tx, ty) === 'x' &&
          map.at(tx, ty + 1) === 'x' &&
          map.id !== 'sourmire' &&
          map.id !== 'mirrormere' &&
          map.id !== 'emberfall' &&
          map.id !== 'ironvale' &&
          map.id !== 'mistral' &&
          map.id !== 'frostmere' &&
          hash(tx, ty, 230) < 0.16
        ) {
          const X = tx * T + 3 + Math.floor(hash(tx, ty, 231) * 9),
            Y = ty * T + 3 + Math.floor(hash(tx, ty, 232) * 8),
            r = 2 + (hash(tx, ty, 233) < 0.3 ? 1 : 0);
          for (let yy = -r; yy <= r; yy++)
            for (let xx = -r - 1; xx <= r + 1; xx++) {
              if ((xx / (r + 1)) ** 2 + (yy / r) ** 2 > 1) continue;
              set(X + xx, Y + yy, yy < 0 && xx < 1 ? CLIFF[4] : yy <= 0 ? CLIFF[3] : CLIFF[1]);
            }
          for (let xx = -r; xx <= r + 2; xx++) set(X + xx, Y + r + 1, CLIFF[0]);
          continue;
        }
        if (
          !'.cnvdou'.includes(map.at(tx, ty)) ||
          (map.objects || []).some((o) => tx >= o.x - 1 && tx < o.x + (o.w || 1) + 1 && ty >= o.y - 1 && ty < o.y + (o.h || 1) + 1)
        )
          continue;
        const h0 = hash(tx, ty, 211);
        if (h0 > 0.12) continue;
        const X = tx * T + 3 + Math.floor(hash(tx, ty, 212) * 9),
          Y = ty * T + 4 + Math.floor(hash(tx, ty, 213) * 9),
          kd = KIND_NAME[kind[Y * W + X]],
          big = h0 < 0.04;
        if (kd === 'grass' || kd === 'grassy' || kd === 'dirt' || kd === 'water' || kd === 'deep' || kd === 'lava') continue;
        const P0 =
          kd === 'snow'
            ? SNOW
            : kd === 'desert'
              ? DESERT
              : kd === 'volcanic'
                ? VOLC
                : kd === 'seabed'
                  ? SEABED
                  : kd === 'cave'
                    ? CAVE
                    : kd === 'cloud'
                      ? CLOUD
                      : null;
        if (!P0) continue;
        if (kd === 'volcanic' && !big) {
          for (let i = 0; i < 6; i++) set(X + i, Y + Math.round(Math.sin(i * 1.3 + tx) * 1.2), i === 2 ? LAVA[2] : VOLC[0]);
          continue;
        } // a glowing crack
        if (kd === 'snow') {
          for (let i = -3; i <= 3; i++) {
            set(X + i, Y, SNOW[4]);
            if (Math.abs(i) < 2) set(X + i, Y - 1, SNOW[4]);
            set(X + i, Y + 1, SNOW[1]);
          }
          continue;
        } // a drift
        const r = big ? 3 : 2; // a stone with a lit top and a shadow
        for (let yy = -r; yy <= r; yy++)
          for (let xx = -r - 1; xx <= r + 1; xx++) {
            if ((xx / (r + 1)) ** 2 + (yy / r) ** 2 > 1) continue;
            set(X + xx, Y + yy, yy < 0 && xx < 1 ? P0[4] : yy <= 0 ? P0[3] : P0[1]);
          }
        for (let xx = -r; xx <= r + 2; xx++) shadeAt(X + xx, Y + r + 1, 0.35);
      }

  // ---- the tall grass: tufts on a staggered grid inside the patch, a ragged edge from noise; their dark bed on the ground
  const tufts = [],
    fTall = field(Object.keys(TALL).join(''), 0.22, 77, 0.32);
  for (let y = 4, row = 0; y < H + 6; y += 5, row++)
    for (let x = 2 + (row & 1) * 3.5; x < W; x += 7) {
      const X = Math.round(x + (hash(Math.round(x), y, 40) - 0.5) * 2),
        Y = y;
      let ch = at(X, Y - 2);
      if (!TALL[ch]) ch = [at(X - 6, Y - 2), at(X + 6, Y - 2), at(X, Y - 8), at(X, Y + 4)].find((c) => TALL[c]);
      const K =
        ch === 'K' && map.id === 'sunkenreef'
          ? REEFKELP
          : ch === 'g' && map.id === 'duskhollow'
            ? DUSKTALL
            : ch === 'g' && map.id === 'wyrmscale'
              ? WYRMTALL
              : ch === 'g' && map.id === 'breakstone'
                ? BRKTALL
                : ch === 'g' && map.id === 'mirrormere'
                  ? MMTALL
                  : ch === 'g' && map.id === 'glimmerglade'
                    ? GLTALL
                    : ch === 'g' && map.id === 'pearlcove'
                      ? PCTALL
                      : ch === 'y' && map.id === 'route7'
                        ? R7TALL
                        : ch === 'g' && map.id === 'sourmire'
                          ? X > 25 * T && Y > 17 * T
                            ? BOGTALLP
                            : BOGTALL
                          : ch === 'g' && GEM_TEMPERATE.has(map.id)
                            ? map.id === 'route2'
                              ? R2TALL
                              : map.id === 'route3'
                                ? R3TALL
                                : map.id === 'mossgrove'
                                  ? TALL.g
                                  : R1TALL
                            : TALL[ch];
      if (!K || (ch === 'g' && (map.id === 'sparkfield' || map.id === 'sourmire'))) continue; // (Sparkfield's brush and Sourmire's reeds are drawn as clumps, below)
      if (fTall(X, Y - 2) < 0.5 + (smooth(X, Y, 6, 41) - 0.5) * 0.12)
        continue; /* (polish: round patch edges from a smooth field, not tile steps) */
      if (ch === 'u') continue; // (cave rubble is painted into the ground below, not drawn as tufts)
      {
        // (the blind judges, round 4: "tall grass is two rigid dark rectangles with square corners". A patch's outer corners are rounded: in a corner tile, no tuft beyond a quarter circle about the tile's inner corner. The tile is still tall grass to walk in)
        const tx = Math.floor(X / T),
          ty = Math.floor((Y - 2) / T),
          tl = (a, b) => !!TALL[map.at(a, b)];
        let cut = false;
        if (tl(tx, ty))
          for (const [sx, sy] of [
            [-1, -1],
            [1, -1],
            [-1, 1],
            [1, 1],
          ])
            if (
              !tl(tx + sx, ty) &&
              !tl(tx, ty + sy) &&
              Math.hypot(X - (tx + (sx < 0 ? 1 : 0)) * T, Y - 2 - (ty + (sy < 0 ? 1 : 0)) * T) > T - 2.5
            )
              cut = true;
        if (cut) continue;
      }
      tufts.push({ x: X, y: Y, v: Math.floor(hash(X, Y, 42) * 4), ph: hash(X, Y, 43) * TAU, K });
    }
  if (!map.indoor)
    for (const t of tufts)
      for (let dy = -5; dy <= 2; dy++)
        for (let dx = -6; dx <= 6; dx++) {
          if ((dx * dx) / 36 + (dy * dy) / 16 > 1) continue;
          const X = t.x + dx,
            Y = t.y + dy;
          if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
          set(X, Y, t.K.floor[hash(X, Y, 44) < 0.25 ? 1 : 0]);
        }
  if (!map.indoor && map.id === 'wyrmscale' && wallAtG) {
    // (Wyrmscale, blind round 2: a dark shadow at every cliff's foot, over the tall grass's bed too; the plateau's west face throws its shadow on the woods; the plaza's kerb shadows the grass below it)
    const src = new Uint8ClampedArray(d);
    for (let Y = 1; Y < H; Y++)
      for (let X = 0; X < W; X++) {
        const i = Y * W + X;
        if (wallAtG[i] || map.at(X >> 4, Y >> 4) === '=' || map.at(X >> 4, Y >> 4) === 'F' || map.at(X >> 4, Y >> 4) === 'B') continue;
        let k = 0;
        while (k < 26 && Y - k - 1 >= 0 && !wallAtG[i - (k + 1) * W]) k++;
        if (k >= 26 || Y - k - 1 < 0 || '=FB'.includes(map.at(X >> 4, (Y - k - 1) >> 4))) continue;
        if (k < 3) set(X, Y, mix(get(X, Y), [26, 32, 16], 0.85 - k * 0.15));
        else set(X, Y, mix(get(X, Y), [28, 46, 22], 0.62 * (1 - k / 26) ** 0.8));
      }
    for (let Y = 0; Y < H; Y++)
      for (let X = 0; X < W - 1; X++) {
        const i = Y * W + X;
        if (wallAtG[i]) continue;
        let k = 0;
        while (k < 12 && X + k + 1 < W && !wallAtG[i + k + 1]) k++;
        if (k >= 12 || X + k + 1 >= W || X > 6 * T) continue;
        shadeAt(X, Y, 0.55 * (1 - k / 12));
      }
    for (let X = 5 * T; X < 13 * T; X++)
      for (let k = 0; k < 6; k++) {
        const Y = 13 * T + k;
        if (map.at(X >> 4, Y >> 4) === '.') shadeAt(X, Y, 0.5 * (1 - k / 6));
      }
    for (let X = 0; X < 8 * T; X++) {
      const Y = 4 * T + Math.round((smooth(X, 0, 7, 1606) - 0.5) * 5),
        i = Y * W + X; // (blind round 4: the plateau's far rim against the sky: a dark edge, a sunlit lip, the valley hazed below it)
      void i;
      set(X, Y - 1, [40, 64, 28]);
      set(X, Y, [40, 64, 28]);
      for (let k = 1; k <= 3; k++) set(X, Y + k, mix(get(X, Y + k), [176, 222, 96], 0.85 - k * 0.2));
      for (let k = 2; k <= 12; k++) set(X, Y - k, mix(get(X, Y - k), [50, 84, 64], 0.5 * (1 - k / 13)));
    }
    void src;
  }
  if (!map.indoor && (map.id === 'breakstone' || map.id === 'mirrormere') && wallAtG)
    for (let Y = 1; Y < H; Y++)
      for (let X = 0; X < W; X++) {
        // (Breakstone: a dark shadow at every cliff's foot, over the tall grass's bed too; Mirrormere: a soft violet one)
        const i = Y * W + X;
        if (wallAtG[i] || '=FB'.includes(map.at(X >> 4, Y >> 4))) continue;
        let k = 0;
        while (k < 40 && Y - k - 1 >= 0 && !wallAtG[i - (k + 1) * W]) k++;
        if (k >= 40 || Y - k - 1 < 0 || '=FB'.includes(map.at(X >> 4, (Y - k - 1) >> 4))) continue;
        if (map.id === 'mirrormere') {
          if (k >= 30) continue;
          if (k < 5) set(X, Y, mix(get(X, Y), [48, 24, 80], 0.85 - k * 0.05));
          else set(X, Y, mix(get(X, Y), [78, 44, 140], 0.72 * (1 - k / 30) ** 0.7));
          continue;
        }
        if (k < 5) set(X, Y, mix(get(X, Y), [22, 16, 10], 0.92 - k * 0.06));
        else set(X, Y, mix(get(X, Y), [30, 26, 14], 0.82 * (1 - k / 40) ** 0.6));
      }
  if (!map.indoor && map.id === 'mirrormere') {
    const MS = map.scaledBy || 1,
      X20 = Math.round(20 * MS) * T; // (Mirrormere, blind round 1: the nook's east side a thin earth face; the terrace's stairs one slanting flight of white stone, cheek walls each side, its shadow to the east)
    for (let Y = 0; Y < (3 * T + 8) * MS; Y++)
      for (let X = X20 - 2; X < X20 + 12; X++) {
        const lx = X - X20;
        if (lx < 1) set(X, Y, mix(GL.grass.px(X + 0.5, Y + 0.5, X, Y, 1, null, map), [236, 226, 255], 0.5));
        else if (lx < 5) set(X, Y, lx === 1 ? MMCLIFF[4] : lx === 4 ? MMCLIFF[0] : MMCLIFF[(Y >> 2) % 3 ? 2 : 1]);
        else shadeAt(X, Y, 0.4 * (1 - (lx - 5) / 7));
      }
    for (let ty = Math.round(8 * MS); ty < Math.round(11 * MS); ty++)
      for (let tx = Math.round(15 * MS); tx < Math.round(18 * MS); tx++)
        if (map.at(tx, ty) === '=')
          for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) set(tx * T + x, ty * T + y, MMCLIFF[(x + y * 3) % 7 === 0 ? 0 : 2]);
    const SS = [
        [124, 112, 128],
        [180, 170, 182],
        [208, 200, 208],
        [228, 222, 228],
        [246, 242, 246],
      ],
      y0 = Math.round((7 * T + 10) * MS),
      y1 = Math.round((10 * T + 14) * MS); // (blind round 3: grey-white stone, cheek walls)
    for (let Y = y0; Y < y1; Y++) {
      const t = (Y - y0) / (y1 - y0),
        xl = Math.round(Math.round(15 * MS) * T + 1 + t * 24 * MS),
        w = Math.round(24 * MS),
        k = (Y - y0) % 6; // (blind round 4: narrower, more slanted)
      for (let X = xl - 5; X < xl + w + 10; X++) {
        const lx = X - xl;
        if (lx >= w + 5) {
          shadeAt(X, Y, 0.45 * (1 - (lx - w - 5) / 5));
          continue;
        }
        set(
          X,
          Y,
          lx < 0 || lx >= w
            ? lx === -5 || lx === w + 4
              ? [60, 46, 80]
              : lx === -4 || lx === w
                ? SS[4]
                : (Y + (lx < 0 ? 0 : 3)) % 7 === 0
                  ? SS[0]
                  : SS[2]
            : k === 0
              ? SS[4]
              : k < 3
                ? SS[3]
                : k === 5
                  ? SS[0]
                  : SS[2],
        );
      }
    }
  }
  if (!map.indoor && map.id === 'breakstone') {
    // (Breakstone, blind round 3: Gemini's stairs are single slanting flights of grey stone, cheek walls each side, a shadow down their east side)
    const flight = (y0, y1, xl0, xl1, w0, w1) => {
      for (let Y = y0; Y < y1; Y++) {
        const t = (Y - y0) / (y1 - y0),
          xl = Math.round(xl0 + (xl1 - xl0) * t),
          w = Math.round(w0 + (w1 - w0) * t),
          k = (Y - y0) % 6;
        for (let X = xl - 3; X < xl + w + 6; X++) {
          if (X < 0 || X >= W) continue;
          const lx = X - xl;
          if (lx >= w + 3) {
            shadeAt(X, Y, 0.45 * (1 - (lx - w - 3) / 3));
            continue;
          }
          let c =
            lx < 0 || lx >= w
              ? lx === -3 || lx === w + 2
                ? C.ink
                : lx === -2 || lx === w
                  ? BST0[3]
                  : BST0[1]
              : k === 0
                ? BST0[4]
                : k < 3
                  ? BST0[3]
                  : k === 5
                    ? BST0[0]
                    : BST0[1];
          if (lx >= 0 && lx < w && k > 0 && k < 3 && hash(X >> 2, ((Y - y0) / 6) | 0, 1840) < 0.18) c = mix(c, [120, 140, 70], 0.4);
          set(X, Y, c);
        }
      }
    };
    for (let ty = 0; ty < map.h; ty++)
      for (let tx = 0; tx < map.w; tx++)
        if (map.at(tx, ty) === '=')
          for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) set(tx * T + x, ty * T + y, BRKCLIFF[(x + y * 3) % 7 === 0 ? 0 : 1]); // (rock under the flights' slant)
    flight(7 * T, 10 * T, 11 * T, 12 * T, 62, 48); // the main flight down the middle face
    flight(15 * T, 18 * T, 8 * T, 6 * T, 46, 46);
  } // the long flight down the lower face to the quarry floor
  if (!map.indoor && map.id === 'duskhollow' && wallAtG)
    for (let Y = 1; Y < H; Y++)
      for (let X = 0; X < W; X++) {
        // (Duskhollow, blind round 5: the cliff-foot shadow again over the tall grass's bed, and a hard dark line at the foot)
        const i = Y * W + X;
        if (wallAtG[i] || map.at(X >> 4, Y >> 4) === '=') continue;
        let k = 0;
        while (k < 22 && Y - k - 1 >= 0 && !wallAtG[i - (k + 1) * W]) k++;
        if (k >= 22 || Y - k - 1 < 0 || map.at(X >> 4, (Y - k - 1) >> 4) === '=') continue;
        if (k < 2) set(X, Y, [4, 6, 14]);
        else shadeAt(X, Y, 0.75 * (1 - k / 22) ** 0.7);
      }
  // Sparkfield (Gemini's Electric design): the tall grass is golden brush, round spiky clumps with dark gaps between them
  if (map.id === 'sparkfield') {
    const CL = [0, 1, 2].map((v) => {
      const w = 24,
        h = 22,
        S = sprite(w, h),
        P0 = SPARKBRUSH.pal; // a leafy mound, lit from the top left, spiky tips along its crown
      for (let y = 3; y < h; y++)
        for (let x = 0; x < w; x++) {
          const dx = (x - 12) / (7 + v),
            dy = (y - 16) / 5.5,
            q = dx * dx + dy * dy + (hash(x >> 1, y >> 1, 1117 + v) - 0.5) * 0.25;
          if (q > 1 || y > h - 2) continue;
          const sh = 0.55 - (dx * 0.5 + dy * 0.6) + (hash(x, y, 1118 + v) - 0.5) * 0.5,
            leaf = (x + (y >> 1) * 3) % 4 === 0;
          S.put(x, y, leaf && sh > 0.4 ? P0[4] : sh > 0.75 ? P0[3] : sh > 0.35 ? P0[2] : sh > 0 ? P0[1] : P0[0]);
        }
      for (let k = 0; k < 18; k++) {
        const bx = 2 + k * 1.2 + hash(k, v, 1119) * 2,
          top = 15 - Math.sqrt(Math.max(0, 1 - ((bx - 12) / 10) ** 2)) * 6,
          len = 5 + Math.floor(hash(k, v, 1120) * 8),
          lean = (bx - 12) * 0.18 + (hash(v, k, 1121) - 0.5) * 0.5;
        for (let t = 0; t < len; t++) S.put(bx + lean * t, top - t, t === len - 1 ? P0[4] : P0[3]);
        if (k % 4 === 1) {
          const fx = Math.round(bx + lean * len),
            fy = Math.round(top - len);
          S.rect(fx - 1, fy - 1, 3, 3, [255, 236, 60]);
          S.put(fx, fy, [255, 255, 210]);
        }
      }
      return inked(S).done();
    });
    for (let y = 6, row = 0; y < H + 8; y += 14, row++)
      for (let x = 4 + (row & 1) * 13; x < W; x += 26) {
        const X = Math.round(x + (hash(x, y, 1113) - 0.5) * 5),
          Y = Math.round(y + (hash(x, y, 1114) - 0.5) * 3);
        if (at(X, Y - 4) !== 'g' || fTall(X, Y - 4) < 0.55) continue;
        for (let dy = -4; dy <= 2; dy++)
          for (let dx = -11; dx <= 11; dx++) if ((dx * dx) / 121 + (dy * dy) / 16 <= 1) shadeAt(X + dx, Y + dy, 0.45);
        const img = CL[Math.floor(hash(X, Y, 1115) * 3)],
          ph = hash(X, Y, 1116) * TAU;
        items.push({
          y: Y,
          x: X,
          h: 22,
          w: 24,
          draw: (c, f) => {
            const s0 = Math.round(Math.sin(f * 0.05 + ph) * 0.8);
            c.drawImage(img, 0, 0, 24, 13, X - 12 + s0, Y - 21, 24, 13);
            c.drawImage(img, 0, 13, 24, 9, X - 12, Y - 8, 24, 9);
          },
        });
      }
  }
  // Sourmire (Gemini's Poison design): tall reeds, clumps of long blades leaning out, lit along one edge, dark teal (purple in the south-east)
  if (map.id === 'sourmire') {
    const mkReed = (P0, v) => {
      const w = 26,
        h = 34,
        S = sprite(w, h);
      for (let k = 0; k < 16; k++) {
        const bx = 3 + k * 1.3 + hash(k, v, 1580) * 2,
          len = 16 + Math.floor(hash(k, v, 1581) * 16) - Math.abs(bx - 13) * 0.6,
          lean = (bx - 13) * 0.05 + (hash(v, k, 1582) - 0.5) * 0.3,
          back = k % 2 === 0;
        for (let t = 0; t < len; t++) {
          const x = Math.round(bx + lean * t + lean * t * t * 0.02),
            y = h - 1 - t,
            wd = t < len * 0.6 ? 2 : 1;
          for (let q = 0; q < wd; q++) S.put(x + q, y, q === 0 && !back ? P0[3] : t > len - 3 ? P0[4] : back ? P0[1] : P0[2]);
        }
      }
      return inked(S).done();
    };
    const RS = [0, 1, 2].map((v) => mkReed(BOGTALL.pal, v)),
      RP = [0, 1, 2].map((v) => mkReed(BOGTALLP.pal, v + 5));
    for (let y = 8, row = 0; y < H + 10; y += 9, row++)
      for (let x = 3 + (row & 1) * 7; x < W; x += 14) {
        const X = Math.round(x + (hash(x, y, 1583) - 0.5) * 5),
          Y = Math.round(y + (hash(x, y, 1584) - 0.5) * 3);
        if (at(X, Y - 3) !== 'g' || fTall(X, Y - 3) < 0.5) continue;
        for (let dy = -3; dy <= 2; dy++)
          for (let dx = -10; dx <= 10; dx++) if ((dx * dx) / 100 + (dy * dy) / 9 <= 1) shadeAt(X + dx, Y + dy, 0.4);
        const img = (X > 25 * T && Y > 17 * T ? RP : RS)[Math.floor(hash(X, Y, 1585) * 3)],
          ph = hash(X, Y, 1586) * TAU;
        items.push({
          y: Y,
          x: X,
          h: 34,
          w: 26,
          draw: (c, f) => {
            const s0 = Math.round(Math.sin(f * 0.04 + ph + X * 0.02) * 1.2);
            c.drawImage(img, 0, 0, 26, 20, X - 13 + s0, Y - 33, 26, 20);
            c.drawImage(img, 0, 20, 26, 14, X - 13, Y - 13, 26, 14);
          },
        });
      }
  }
  const rows = new Map();
  for (const t of tufts) {
    if (!rows.has(t.y)) rows.set(t.y, []);
    rows.get(t.y).push(t);
  }
  for (const [y, list] of rows) {
    const x0 = Math.min(...list.map((t) => t.x)),
      x1 = Math.max(...list.map((t) => t.x));
    items.push({
      y,
      h: 12,
      draw: (c, f, V) => {
        const wave = f * 0.05;
        for (const t of list) {
          if (t.x < V.x0 - 8 || t.x > V.x1 + 8) continue;
          const s = Math.round((Math.sin(wave - t.x * 0.045 - t.y * 0.02) * 0.9 + Math.sin(f * 0.11 + t.ph) * 0.3) * t.K.sway),
            img = SP.tuftSet(t.K.pal)[t.v];
          c.drawImage(img, 0, 6, 10, 5, t.x - 5, t.y - 4, 10, 5);
          c.drawImage(img, 0, 0, 10, 6, t.x - 5 + s, t.y - 10, 10, 6);
        }
      },
      x0,
      x1,
    });
  }

  // ---- trees: a jittered staggered grid inside the forest tiles; a lone tree tile gets one tree in its middle
  const trees = [];
  const isT = (x, y) => y < H && x >= -8 && x < W + 8 && at(x, y) === 'T'; // (outside the map counts as forest for collision, but no tree stands off its bottom: the shore shows)
  for (let gy = 6, row = 0; gy < H + 14; gy += 13, row++)
    for (let gx = 4 + (row & 1) * 9; gx < W; gx += 18) {
      const x = Math.round(gx + (hash(gx, gy, 1) - 0.5) * 8),
        y = Math.round(gy + (hash(gx, gy, 2) - 0.5) * 5);
      if (!(isT(x, y) && isT(x - 6, y) && isT(x + 6, y) && isT(x, y - 4))) continue;
      trees.push({ x, y, v: Math.floor(hash(gx, gy, 3) * SP.trees.length), ph: hash(gx, gy, 6) * TAU, flip: hash(gx, gy, 7) < 0.5 });
    }
  for (let ty = 0; ty < map.h; ty++)
    for (let tx = 0; tx < map.w; tx++) {
      if (map.at(tx, ty) !== 'T') continue;
      const cx = tx * T + 8,
        cy = ty * T + 13;
      if (!trees.some((t) => Math.abs(t.x - cx) < 12 && Math.abs(t.y - cy) < 10))
        trees.push({
          x: cx,
          y: cy,
          v: Math.floor(hash(tx, ty, 3) * SP.trees.length),
          ph: hash(tx, ty, 6) * TAU,
          flip: hash(tx, ty, 7) < 0.5,
        });
    }
  if (map.id === 'wyrmscale' || map.id === 'mirrormere' || map.id === 'glimmerglade') trees.length = 0; // (Wyrmscale: its trees are set pieces: old pines, firs, round green and golden trees)
  for (const t of trees) {
    const S = SP.trees[t.v],
      rx = S.w * 0.7,
      ry = S.w * 0.32; // the shade on the ground under the crown (reference B: long, deep, cast down-right)
    for (let Y = Math.floor(t.y - ry); Y < t.y + ry + 4; Y++)
      for (let X = Math.floor(t.x + 8 - rx); X < t.x + 8 + rx; X++) {
        const q = ((X - t.x - 8) / rx) ** 2 + ((Y - t.y - 2) / ry) ** 2;
        if (q <= 1) shadeAt(X, Y, q < 0.45 ? 0.55 : 0.3);
      }
  }
  for (let ty = 0; ty < map.h - 1; ty++)
    for (let tx = 0; tx < map.w; tx++) {
      // (blind A/B round 2: a dark band in the grass under the forest's edge)
      if (map.at(tx, ty) !== 'T' || map.at(tx, ty + 1) === 'T') continue;
      for (let dy = 0; dy < 10; dy++) for (let X = tx * T; X < tx * T + T; X++) shadeAt(X, (ty + 1) * T + dy - 2, 0.32 * (1 - dy / 10));
    }
  // (Sparkfield, Duskhollow, Sourmire: the crowns' tint baked into a copy once; a canvas filter on every tree every frame cost a phone
  // most of its frame: Discord 2026-12-01, "Frame rate to 3-4" in Sparkfield)
  const TREE_TINT = {
    sparkfield: 'brightness(0.5) saturate(1.35) contrast(1.15)',
    duskhollow: 'hue-rotate(75deg) brightness(0.62) saturate(0.75)',
    sourmire: 'hue-rotate(40deg) brightness(0.55) saturate(0.7)',
  };
  const tintTree = (S, filter) => {
    const key = S.cv;
    let byF = TINT_TREES.get(key);
    if (!byF) TINT_TREES.set(key, (byF = new Map()));
    let o = byF.get(filter);
    if (!o) {
      const [cv, g2] = mk(S.cv.width, S.cv.height);
      g2.filter = filter;
      g2.drawImage(S.cv, 0, 0);
      o = { ...S, cv };
      byF.set(filter, o);
    }
    return o;
  };
  const satTree = (S) => {
    let o = SAT_TREES.get(S);
    if (!o) {
      const [cv, g2] = mk(S.cv.width, S.cv.height);
      g2.filter = 'saturate(1.3)';
      g2.drawImage(S.cv, 0, 0);
      o = { ...S, cv };
      SAT_TREES.set(S, o);
    }
    return o;
  };
  for (const t of trees) {
    const S0 = (
      map.id === 'route2'
        ? SP.treesR2
        : map.id === 'route3'
          ? SP.treesR3
          : map.id === 'mossgrove' || map.id === 'fenmoor'
            ? SP.treesMoss
            : GEM_TEMPERATE.has(map.id)
              ? SP.treesR1
              : SP.trees
    )[t.v];
    const S = map.id === 'route5' || map.id === 'saltreach' ? satTree(S0) : TREE_TINT[map.id] ? tintTree(S0, TREE_TINT[map.id]) : S0; // (Route 5, blind round 2: Gemini's crowns more saturated, as the ground; a copy made once, not a filter per draw)   // (Route 1: its own crown palette, same shapes)
    if (map.biome !== 'snow' && map.biome !== 'desert')
      for (let k = 0; k < 4; k++) {
        // (reference B: fallen leaves round the trees)
        const lx = Math.round(t.x - 22 + hash(t.x, t.y, 760 + k) * 44),
          ly = Math.round(t.y + 2 + hash(t.x, t.y, 770 + k) * 18);
        if (lx < 1 || ly < 1 || lx >= W - 2 || ly >= H - 1 || KIND_NAME[kind[ly * W + lx]] !== 'grass' || at(lx, ly) === 'T') continue;
        const col = [
          [214, 120, 46],
          [188, 82, 40],
          [226, 170, 64],
        ][Math.floor(hash(t.x, t.y, 780 + k) * 3)];
        set(lx, ly, col);
        set(lx + 1, ly, mix(col, [90, 50, 20], 0.35));
      }
    items.push({
      y: t.y,
      x: t.x,
      h: S.hh,
      w: S.w + 4,
      draw: (c, f) => {
        const X = Math.round(t.x - S.cw / 2),
          Y = Math.round(t.y - S.hh + 2),
          dx = Math.round(Math.sin(f * 0.024 + t.ph) * 0.6);
        c.save();
        if (t.flip) {
          c.translate(X * 2 + S.cw, 0);
          c.scale(-1, 1);
        }
        c.drawImage(S.cv, 0, S.split, S.cw, S.hh - S.split, X, Y + S.split, S.cw, S.hh - S.split);
        c.drawImage(S.cv, 0, 0, S.cw, S.split, X + (t.flip ? -dx : dx), Y, S.cw, S.split);
        c.restore();
      },
    });
  }

  for (const [tx, ty] of wallCrystals) {
    const pc =
        pieces()[
          map.floor === 'ice' || map.weather === 'snow' || map.id.includes('frost')
            ? 'icecrystal'
            : map.id === 'echohollow'
              ? 'crystalEH'
              : 'crystal'
        ],
      img = pc.cv,
      fx = tx * T + 8,
      fy = (ty + 1) * T - 1;
    items.push({
      y: fy,
      x: fx,
      h: img.height,
      draw: (c, f) => {
        c.drawImage(img, Math.round(fx - img.width / 2), fy - img.height + 2);
        pc.extra?.(c, fx, fy, f);
      },
    });
  }
  // ---- pines on a jittered grid inside 'P' (as the round trees); one cactus, boulder, small tree or coral per tile
  for (let gy = 8, row = 0; gy < H + 14; gy += 12, row++)
    for (let gx = 5 + (row & 1) * 7; gx < W; gx += 14) {
      const x = Math.round(gx + (hash(gx, gy, 11) - 0.5) * 6),
        y = Math.round(gy + (hash(gx, gy, 12) - 0.5) * 4);
      if (!(y < H && at(x, y) === 'P' && at(x - 5, y) === 'P' && at(x + 5, y) === 'P')) continue;
      const img = SP.pines[Math.floor(hash(gx, gy, 13) * 3)];
      for (let X = x - 8; X < x + 10; X++) for (let Y = y - 3; Y < y + 2; Y++) shadeAt(X, Y, 0.3);
      items.push({ y, x, h: img.height, draw: (c) => c.drawImage(img, Math.round(x - img.width / 2), y - img.height + 2) });
    }
  for (let ty = 0; ty < map.h; ty++)
    for (let tx = 0; tx < map.w; tx++) {
      const ch = map.at(tx, ty),
        x = tx * T,
        y = ty * T;
      if (ch === 'P' && !items.some((o) => o.x != null && Math.abs(o.x - x - 8) < 9 && Math.abs(o.y - y - 13) < 8)) {
        const img = SP.pines[(tx + ty) % 3];
        items.push({
          y: y + 14,
          x: x + 8,
          h: img.height,
          draw: (c) => c.drawImage(img, Math.round(x + 8 - img.width / 2), y + 16 - img.height),
        });
      }
      if (ch === 'O') {
        // coral: about half the tiles, a random piece, nudged off the grid
        if (map.id === 'sunkenreef' && Math.min(tx, ty, map.w - 1 - tx, map.h - 1 - ty) <= 2) {
          // (Sunken Reef, Gemini replica: the edges a dense wall of big coral, every tile two pieces at 1.6x)
          for (const k of [0, 1]) {
            const one = SP.coral[Math.floor(hash(tx, ty, 504 + k * 7) * SP.coral.length)],
              w = Math.round(one.width * 1.6),
              h = Math.round(one.height * 1.6),
              ox = Math.round((hash(tx, ty, 505 + k * 7) - 0.5) * 12),
              oy = Math.round((hash(tx, ty, 506 + k * 7) - 0.5) * 10);
            items.push({
              y: y + 14 + oy,
              x: x + 8 + ox,
              h,
              draw: (c) => c.drawImage(one, Math.round(x + 8 + ox - w / 2), y + 15 + oy - h, w, h),
            });
          }
          continue;
        }
        if (hash(tx, ty, 503) > 0.58) continue;
        const one = SP.coral[Math.floor(hash(tx, ty, 504) * SP.coral.length)],
          ox = Math.round((hash(tx, ty, 505) - 0.5) * 8),
          oy = Math.round((hash(tx, ty, 506) - 0.5) * 6);
        for (let X = x + 3 + ox; X < x + 15 + ox; X++) shadeAt(X, y + 14 + oy, 0.3);
        items.push({
          y: y + 14 + oy,
          x: x + 8 + ox,
          h: one.height,
          draw: (c) => c.drawImage(one, Math.round(x + 8 + ox - one.width / 2), y + 15 + oy - one.height),
        });
        continue;
      }
      const one = ch === 'k' ? SP.cactus : ch === 'R' ? SP.boulder : ch === 't' ? SP.smallTree : null;
      if (!one) continue;
      for (let X = x + 2; X < x + 16; X++) {
        shadeAt(X, y + 14, 0.38);
        shadeAt(X, y + 15, 0.2);
      }
      items.push({
        y: y + 14,
        x: x + 8,
        h: one.height,
        tile: `${map.id}:${tx},${ty}`,
        draw: (c) => c.drawImage(one, Math.round(x + 8 - one.width / 2), y + 15 - one.height),
      });
    }

  // ---- houses (and the house's furniture inside), hedges, fences, signs, mailboxes
  // (Asterra Maker, tools/maker: each object's sprites carry its index oi; o.scale draws it bigger or smaller about its foot, o.flip mirrors it)
  for (const [oi, o] of (map.objects || []).entries()) {
    const n0 = items.length;
    (() => {
      const RK = map.room && !o.grow && !o.flat ? roomSprite(o.kind + '_' + map.room, map) || roomSprite(o.kind, map) : null; // (roomart.js: a room's furniture at the size of the people who use it goes before the kit's, Sondre 2026-12-06)
      const K = RK ? null : kitFor(map, o); // (the Asterra kit: the accepted sprite stands bottom-centre on the footprint; else the code drawing below)
      const kby = (o.y + (o.h || 1)) * T; // (indoors a kit piece taller than the room's back wall would stick out above the room: the old drawing stays)
      if (K && !(map.indoor && !K.flat && kby - K.h < 0)) {
        const fx0 = (o.x + (o.w || 1) / 2) * T,
          by = kby,
          inRoom = map.room && K.w <= map.w * T;
        // (in a room a piece wider than its footprint stays inside the walls: beds, shelves, plants and the Mart's counter used to
        //  poke out into the black, and a doormat hung below the floor; the blind visual review, 2026-12-06)
        const fx = inRoom
            ? Math.max(K.w / 2 + (K.w + 4 <= map.w * T ? 2 : 0), Math.min(fx0, map.w * T - K.w / 2 - (K.w + 4 <= map.w * T ? 2 : 0)))
            : fx0 /* (2 px clear of the side walls, so a piece does not look cut by them) */,
          x = Math.round(fx - K.w / 2),
          yF = Math.round(by - ((o.h || 1) * T) / 2 - K.h / 2),
          y = K.flat ? (inRoom ? Math.max(0, Math.min(yF, map.h * T - K.h)) : yF) : by - K.h;
        if (BUILDINGS.has(o.kind)) {
          const xr = x + K.w;
          for (let Y = y + 8; Y < by + 7; Y++)
            for (let X = x + 4; X < xr + 7; X++) {
              const inR = X >= xr,
                inB = Y >= by;
              if (inR || inB) shadeAt(X, Y, (inR && X === xr + 6) || (inB && Y === by + 6) ? 0.22 : 0.34);
            }
        } // (the drop shadow follows the sprite, not the footprint)
        else if (!K.flat) contact(fx + 1, by - 2, Math.max(5, K.w * 0.42), 3, 0.45);
        items.push({
          y: K.flat ? -1 : by,
          x: fx,
          h: K.h + (BUILDINGS.has(o.kind) ? 30 : 0),
          w: K.w,
          ...(BUILDINGS.has(o.kind) ? { oh: by - y } : {}),
          im: K.img,
          ix: x,
          iy: y,
          ifl: !!K.flip, // (im, ix, iy: the picture and where it is drawn, for the night lights, ow.js)
          draw: (c) => {
            if (!K.img.complete) return;
            if (K.flip) {
              c.save();
              c.translate(x + K.w, y);
              c.scale(-1, 1);
              c.drawImage(K.img, 0, 0);
              c.restore();
            } else c.drawImage(K.img, x, y);
          },
        });
        return;
      }
      if (BUILDINGS.has(o.kind)) {
        const Hs = houseSprite({ ...o, kind: o.kind }),
          x = o.x * T - Hs.OH,
          y = o.y * T - Hs.over,
          by = (o.y + o.h) * T;
        // the cast shadow: soft, down-right (as the arenas' light), fading out
        for (let Y = o.y * T - 2; Y < by + 7; Y++)
          for (let X = o.x * T + 4; X < (o.x + o.w) * T + 7; X++) {
            /* (blind A/B round 1: a hard-edged drop shadow, right and below) */
            const inR = X >= (o.x + o.w) * T,
              inB = Y >= by;
            if (!inR && !inB) continue;
            const edge = (inR && X === (o.x + o.w) * T + 6) || (inB && Y === by + 6);
            shadeAt(X, Y, edge ? 0.22 : 0.34);
          }
        items.push({
          y: by,
          x: x + Hs.W / 2,
          h: Hs.H + 30,
          oh: by - y,
          w: Hs.W,
          im: Hs.cv,
          ix: x,
          iy: y,
          draw: (c, f) => {
            c.drawImage(Hs.cv, x, y);
            Hs.extra?.(c, x, y, f);
          },
        });
      } else if (pieces()[o.kind]) {
        // a set piece: shade, then the sprite by its foot at the bottom middle of its footprint
        const pc =
            pieces()[
              map.id === 'echohollow' && (o.kind === 'crystal' || o.kind === 'stalagmite')
                ? o.kind + 'EH'
                : VOLC8.has(map.id) && (o.kind === 'vent' || (o.kind === 'spire' && map.id !== 'emberfall'))
                  ? o.kind + '8'
                  : o.kind
            ],
          fx = (o.x + (o.w || 1) / 2) * T,
          fy = (o.y + (o.h || 1)) * T - 2 + (o.dy || 0),
          img = pc.variants
            ? pc.variants[o.v != null && pc.variants[o.v] ? o.v : Math.floor(hash(o.x, o.y, 207) * pc.variants.length)]
            : pc.cv;
        if ((map.id === 'wyrmscale' || map.id === 'breakstone') && /^(wyrm(pine|fir|round|gold)|brk(maple|red|fir))$/.test(o.kind))
          contact(fx + 10, fy + 2, img.width * 0.42, 7, 0.55); // (Wyrmscale: trees cast long soft shadows down-right, the sun upper left)
        if (map.id === 'glimmerglade' && /^gl(cottage|cottage2|cottagep|fountain|bench|crystal|shroomr|planter)$/.test(o.kind))
          contact(
            fx + (o.kind.startsWith('glcottage') ? 10 : 4),
            fy + 2,
            img.width * (o.kind.startsWith('glcottage') ? 0.48 : 0.45),
            o.kind.startsWith('glcottage') ? 10 : 4,
            0.5,
          ); // (blind round 1: cast shadows at the houses' and pieces' feet)
        if (map.id === 'glimmerglade' && /^gl(pink|lilac|green|bush)$/.test(o.kind))
          contact(fx + 12, fy + 2, img.width * 0.5, o.kind === 'glbush' ? 8 : 13, 0.55); // (Glimmer Glade: a soft shadow under each crown, the sun high)
        if (map.id === 'thornwick' && (o.kind === 'palm' || o.kind === 'pillar' || o.kind === 'cactus')) {
          if (o.kind === 'palm') {
            contact(fx + 22, fy + 2, 19, 8, 0.62);
            contact(fx + 8, fy + 1, 8, 3, 0.4);
          } else contact(fx + 6, fy + 2, img.width * 0.4, 4, 0.5);
        } // (Thornwick, Gemini replica, blind round 1: the palms throw dark shadows down-right on the sand, the sun high and left)
        if (map.id === 'mirrormere' && /^mmtree[rlbp]$/.test(o.kind)) contact(fx + 3, fy + 1, img.width * 0.36, 5, 0.42); // (Mirrormere: a soft round shadow under each crown)   // (Wyrmscale: trees cast long soft shadows down-right, the sun upper left)
        if (!pc.flat)
          contact(
            fx + 1,
            fy,
            Math.max(5, img.width * 0.45),
            o.kind === 'mmrock' || o.kind === 'mmobelisk' ? 4.5 : 3,
            o.kind === 'mmrock' || o.kind === 'mmobelisk' ? 0.85 : 0.45,
          ); // (Mirrormere's floating rocks: a shadow on the ground a gap below them)
        items.push({
          y: pc.flat ? -1 : /^glcottage/.test(o.kind) ? Math.min(fy, (o.y + (o.h || 1)) * T) : fy,
          x: fx,
          h: img.height,
          w: pc.fw || img.width,
          im: img,
          ix: Math.round(fx - img.width / 2),
          iy: Math.round(fy - img.height + 2),
          draw: (c, f) => {
            c.drawImage(img, Math.round(fx - img.width / 2), Math.round(fy - img.height + 2));
            pc.extra?.(c, fx, fy, f);
          },
        }); // (Glimmer Glade's cottages, drawn dy lower than their walls: sorted by the walls, so a player walking up to the front stands in front of it, not hidden inside it; Discord 2026-12-01, twindrive at (38,10))
      } else {
        const img =
          RK ||
          (o.grow
            ? gymPiece(o)
            : o.kind === 'mat' && map.wall === 'marble'
              ? null
              : (map.room && furnSprite(o.kind + '_' + map.room)) || furnSprite(o.kind));
        if (!img) return;
        const x0 = RK ? Math.round((o.x + (o.w || 1) / 2) * T - img.width / 2) : o.x * T - (img.ox || 0),
          y0 = (o.y + (o.h || 1)) * T - img.height; // (RK: centred on its footprint)   // (a room's own furniture, the Gemini replicas; img.ox: a piece wider than its footprint, centred on it)
        // (a room's furniture stays inside the room: a bed, shelf or plant wider than its footprint used to poke through the wall
        //  into the black outside, and a doormat hung below the floor)
        // (the blind judges, round 4: "the door mat isn't centred on the exit opening", in the healing house, the windmill and the bike
        //  shop. A room's doormat lies centred on the tile that leads out, and the gap in the room's frame is cut over the same tile)
        const exitT =
            o.kind === 'mat' && map.room ? (map.warps || []).find((w) => w.y >= map.h - 2 && w.x >= o.x && w.x < o.x + (o.w || 1)) : null,
          x1 = exitT ? Math.round(exitT.x * T + T / 2 - img.width / 2) : x0;
        const x = map.room ? Math.max(img.inset || 0, Math.min(x1, map.w * T - img.width - (img.inset || 0))) : x0,
          y = map.room ? Math.max(0, Math.min(y0, map.h * T - img.height)) : y0;
        if (!o.flat)
          for (let X = x + 2; X < x + img.width + 3; X++) for (let Y = y + img.height - 2; Y < y + img.height + 2; Y++) shadeAt(X, Y, 0.3);
        items.push({
          y: o.flat ? -1 : (o.y + (o.h || 1)) * T - (o.sortUp || 0),
          x: x + img.width / 2,
          h: img.height + 4,
          w: img.width,
          draw: (c) => c.drawImage(img, x, y),
        });
      }
    })();
    for (let k = n0; k < items.length; k++) {
      const it = items[k];
      it.oi = oi;
      if ((o.scale && o.scale !== 1) || o.flip) {
        const d0 = it.draw,
          s = o.scale || 1,
          fx = (o.x + (o.w || 1) / 2) * T,
          fy = (o.y + (o.h || 1)) * T;
        it.draw = (c, ...a) => {
          c.save();
          c.translate(fx, fy);
          c.scale(o.flip ? -s : s, s);
          c.translate(-fx, -fy);
          d0(c, ...a);
          c.restore();
        };
        if (it.h) it.h *= s;
        if (it.w) it.w *= s;
      }
    }
  }
  for (let ty = 0; ty < map.h; ty++)
    for (let tx = 0; tx < map.w; tx++) {
      const ch = map.at(tx, ty),
        x = tx * T,
        y = ty * T;
      if (ch === 'b')
        for (const [bx0, by0, k] of [
          [x + 4, y + 13, 0],
          [x + 12, y + 14, 1],
        ]) {
          const bx = bx0 + Math.round((hash(tx, ty, 720 + k) - 0.5) * 3),
            by = by0 + Math.round((hash(tx, ty, 722 + k) - 0.5) * 2),
            flip = hash(tx, ty, 724 + k) < 0.5; /* (polish: jittered, mirrored: no stamped row) */
          contact(bx + 1, by, 7, 2.4, 0.4);
          items.push({
            y: by,
            x: bx,
            h: 14,
            draw: (c) => {
              if (!flip) return c.drawImage(SP.bush, bx - 7, by - 12);
              c.save();
              c.translate(bx * 2, 0);
              c.scale(-1, 1);
              c.drawImage(SP.bush, bx - 7, by - 12);
              c.restore();
            },
          });
        }
      else if (ch === 'S') {
        contact(x + 9, y + 14, 8, 2.6, 0.45);
        items.push({ y: y + 14, x: x + 8, h: 24, draw: (c) => c.drawImage(SP.sign, x - 2, y - 7) });
      } else if (ch === 'M') {
        contact(x + 9, y + 14, 4.5, 1.8, 0.42);
        items.push({ y: y + 14, x: x + 8, h: 22, draw: (c) => c.drawImage(SP.mailbox, x + 2, y - 5) });
      } else if (ch === 'f') {
        const L = map.at(tx - 1, ty) === 'f',
          R = map.at(tx + 1, ty) === 'f',
          U = map.at(tx, ty - 1) === 'f',
          D = map.at(tx, ty + 1) === 'f',
          px = x + 7,
          py = y + 13;
        for (let X = px - (L ? 9 : 1); X < px + (R ? 10 : 4); X++) shadeAt(X, py + 1, 0.35);
        items.push({
          y: py,
          x: px,
          h: 16,
          draw: (c) => {
            const WOOD =
              map.id === 'duskhollow'
                ? [
                    [16, 12, 14],
                    [36, 28, 30],
                    [54, 42, 42],
                    [76, 62, 58],
                  ]
                : WOOD0; // (Duskhollow: a dark old fence)
            const F = (col, a, b, w, h) => {
              c.fillStyle = rgb(col);
              c.fillRect(a, b, w, h);
            };
            if (L) {
              F(WOOD[0], x, py - 9, 8, 3);
              F(WOOD[3], x, py - 9, 8, 1);
              F(WOOD[0], x, py - 4, 8, 3);
              F(WOOD[3], x, py - 4, 8, 1);
            }
            if (R) {
              F(WOOD[0], px + 2, py - 9, 9, 3);
              F(WOOD[3], px + 2, py - 9, 9, 1);
              F(WOOD[0], px + 2, py - 4, 9, 3);
              F(WOOD[3], px + 2, py - 4, 9, 1);
            }
            if (U) {
              F(WOOD[0], px, y - 3, 3, 6);
              F(WOOD[2], px + 1, y - 3, 1, 6);
            }
            F(WOOD[0], px - 1, py - 12, 5, 13);
            F(WOOD[2], px, py - 11, 3, 11);
            F(WOOD[3], px, py - 11, 1, 11);
            F(WOOD[1], px - 1, py - 12, 5, 1);
            void D;
          },
        });
      }
    }

  // ---- stone stairs ('=') up a cliff rim: steps lit on their treads, dark risers, a cheek wall each side
  for (let ty = 0; ty < map.h; ty++)
    for (let tx = 0; tx < map.w; tx++) {
      if (
        map.at(tx, ty) !== '=' ||
        map.wall === 'marble' ||
        map.wall === 'roof' ||
        map.id === 'fenmoor_gym' ||
        map.id === 'fenmoor_gym_canopy' ||
        map.id === 'saltreach_gym' ||
        map.id === 'thornwick_gym' ||
        map.id === 'thornwick_gym_b1' ||
        map.id === 'emberfall_gym' ||
        map.id === 'ironvale_gym' ||
        map.id === 'breakstone' ||
        (map.id === 'mirrormere' &&
          tx / (map.scaledBy || 1) >= 14.5 &&
          tx / (map.scaledBy || 1) < 18 &&
          ty / (map.scaledBy || 1) >= 7.5 &&
          ty / (map.scaledBy || 1) < 11)
      )
        continue; // (Breakstone draws its own flights; Mirrormere its slanting one)
      const dk = map.id === 'duskhollow',
        SS =
          map.biome === 'cave'
            ? [CAVEW[0], CAVEW[2], CAVEW[3], CAVEW[4]]
            : dk
              ? [
                  [12, 14, 28],
                  [36, 40, 60],
                  [54, 60, 82],
                  [82, 90, 114],
                ]
              : map.id === 'mirrormere'
                ? [
                    [150, 136, 150],
                    [204, 194, 202],
                    [232, 226, 230],
                    [252, 250, 250],
                  ]
                : map.id === 'emberfall'
                  ? [
                      [30, 24, 26],
                      [60, 52, 52],
                      [88, 78, 76],
                      [124, 110, 104],
                    ]
                  : [
                      [90, 84, 80],
                      [140, 134, 126],
                      [176, 170, 160],
                      [206, 200, 190],
                    ],
        L = map.at(tx - 1, ty) !== '=',
        Rr = map.at(tx + 1, ty) !== '='; // (Duskhollow: dark steps sunk between rock cheeks)
      for (let y = 0; y < T; y++)
        for (let x = 0; x < T; x++) {
          const X = tx * T + x,
            Y = ty * T + y,
            k = y % 6;
          let c = k >= 4 ? (k === 5 ? SS[0] : SS[1]) : k === 0 ? SS[3] : SS[2];
          if (hash(X >> 2, (Y / 6) | 0, 741) < 0.15 && k > 0 && k < 4) c = mix(c, SS[1], 0.5);
          if (map.id === 'wyrmscale') {
            let t0 = ty;
            while (map.at(tx, t0 - 1) === '=') t0--;
            const ry = Y - t0 * T; // (Wyrmscale: the band's top row is a paved landing, the steps go down the face only, between stone cheeks)
            if (ry < 17) {
              set(X, Y, ry === 16 ? [96, 90, 78] : GL.paving.px(X + 0.5, Y + 0.5, X, Y, 1, null, map));
              continue;
            }
            const k3 = (ry - 17) % 7;
            /* (blind round 8: a paved landing on the lip, then the flight down the face) */ c =
              k3 === 0 ? SS[3] : k3 < 4 ? SS[2] : k3 === 6 ? SS[0] : SS[1];
            if (hash(X >> 2, ((ry - 17) / 7) | 0, 1625) < 0.25 && k3 > 0 && k3 < 4) c = mix(c, [110, 146, 70], 0.4);
            if ((L && x < 3) || (Rr && x > T - 4))
              c = x === 0 || x === T - 1 ? C.ink : (L && x === 2) || (Rr && x === T - 3) ? SS[0] : SS[3];
            set(X, Y, c);
            continue;
          }
          if (map.id === 'sourmire') {
            let t0 = ty,
              t1 = ty;
            while (map.at(tx, t0 - 1) === '=') t0--;
            while (map.at(tx, t1 + 1) === '=') t1++;
            const ry = Y - t0 * T,
              steps = ry >= (t1 + 1 - t0) * T - 26,
              k2 = (Y - (t1 + 1) * T + 260) % 5; // (Sourmire: a plank landing on the island's edge, then wooden steps down the bank between handrails)
            if (!steps) {
              set(X, Y, hash(X >> 1, Y >> 1, 1563) < 0.12 ? [112, 88, 56] : GL.grass.px(X + 0.5, Y + 0.5, X, Y, 1, null, map));
              continue;
            }
            c = k2 === 0 ? BW[4] : k2 < 3 ? BW[3] : k2 === 3 ? BW[1] : BW[0];
            if (k2 > 0 && k2 < 3 && X % 9 === 0) c = BW[2];
            if ((L && x < 3) || (Rr && x > T - 4)) c = x === 0 || x === T - 1 ? C.ink : Y % 10 < 2 ? BW[4] : BW[1];
            set(X, Y, c);
            continue;
          }
          if (dk && ((L && x < 5) || (Rr && x > T - 6)))
            c =
              x === 0 || x === T - 1
                ? C.ink
                : (L && x === 4) || (Rr && x === T - 5)
                  ? SS[0]
                  : (L && x === 1) || (Rr && x === T - 2)
                    ? DUSKCLIFF[4]
                    : DUSKCLIFF[(y + x * 3) % 7 === 0 ? 1 : 3];
          else if (map.id === 'mirrormere' && ((L && x < 4) || (Rr && x > T - 5)))
            c = x === 0 || x === T - 1 ? [60, 46, 80] : (L && x === 1) || (Rr && x === T - 4) ? SS[3] : Y % 7 === 0 ? SS[0] : SS[2];
          else if ((L && x < 2) || (Rr && x > T - 3)) c = x === 0 || x === T - 1 ? (map.id === 'echohollow' ? SS[0] : C.ink) : SS[1];
          set(X, Y, c);
        } // (Echo Hollow, blind rounds 1 and 3: no navy line down the stairs' sides)
    }

  // ---- wooden bridges ('B', walkable over water), one piece each (polish 2026-11-27): the planks run across the way the bridge
  // goes (the longer side of its tiles), rails along its two outer edges, a lit top rail, a shadow on the water below
  // (Sourmire: handrails up both sides of the wooden steps, standing above them: a rail, posts, its shadow)
  if (map.id === 'sourmire')
    for (let ty = 0; ty < map.h; ty++)
      for (let tx = 0; tx < map.w; tx++) {
        if (map.at(tx, ty) !== '=' || map.at(tx, ty - 1) === '=') continue;
        let y1 = ty;
        while (map.at(tx, y1 + 1) === '=') y1++;
        const ends = [];
        if (map.at(tx - 1, ty) !== '=') ends.push(tx * T + 1);
        if (map.at(tx + 1, ty) !== '=') ends.push(tx * T + T - 3);
        for (const rx of ends) {
          const top = (y1 + 1) * T - 34,
            bot = (y1 + 2) * T + 4;
          for (let Y = top + 10; Y < bot + 4; Y++) shadeAt(rx + 3, Y, 0.35);
          items.push({
            y: bot,
            x: rx,
            h: bot - top + 12,
            w: 4,
            draw: (c) => {
              c.fillStyle = rgb(BW[0]);
              c.fillRect(rx - 1, top - 1, 4, bot - top - 8);
              c.fillStyle = rgb(BW[3]);
              c.fillRect(rx, top, 2, bot - top - 10);
              c.fillStyle = rgb(BW[4]);
              c.fillRect(rx, top, 1, bot - top - 10);
              for (let Y = top; Y <= bot - 10; Y += 12) {
                c.fillStyle = rgb(BW[0]);
                c.fillRect(rx - 1, Y, 4, 12);
                c.fillStyle = rgb(BW[2]);
                c.fillRect(rx, Y + 1, 2, 10);
                c.fillStyle = rgb(BW[4]);
                c.fillRect(rx, Y + 1, 2, 1);
              }
            },
          });
        }
      }
  // (Sourmire, Gemini's Poison design: a boardwalk raised on posts over the bog: boards laid across the way it runs, a plank side and
  // posts down into the water along its south edges, post tops along its sides, its shadow on the water below)
  const bogWalk = (comp) => {
    const isB = (x, y) => map.at(x, y) === 'B',
      run = (tx, ty, dx, dy) => {
        let n = 0;
        while (isB(tx + dx * (n + 1), ty + dy * (n + 1)) && n < 6) n++;
        return n;
      };
    // a turn (a 2 x 2 block with the walk leaving by two sides) is rounded off on its outer corner: the arc's centre is the inner corner
    const turns = [];
    for (const [tx, ty] of comp)
      if (isB(tx + 1, ty) && isB(tx, ty + 1) && isB(tx + 1, ty + 1)) {
        const sides = [
          [0, -1],
          [0, 2],
          [-1, 0],
          [2, 0],
        ].map(([a, b]) => isB(tx + a, ty + b) || isB(tx + a + (a ? 0 : 1), ty + b + (b ? 0 : 1)));
        if (sides.filter(Boolean).length === 2 && !(sides[0] && sides[1]) && !(sides[2] && sides[3]))
          turns.push([(tx + (sides[2] ? 0 : 2)) * T, (ty + (sides[0] ? 0 : 2)) * T, tx * T, ty * T]);
      }
    const cut = (X, Y) =>
      turns.some(
        ([cx, cy, x0, y0]) => X >= x0 && X < x0 + 2 * T && Y >= y0 && Y < y0 + 2 * T && Math.hypot(X + 0.5 - cx, Y + 0.5 - cy) > 1.75 * T,
      );
    for (const [tx, ty] of comp) {
      const hl = run(tx, ty, 1, 0) + run(tx, ty, -1, 0),
        vl = run(tx, ty, 0, 1) + run(tx, ty, 0, -1),
        across = hl >= vl; // (across: an east-west run, its boards lie north-south)
      for (let y = 0; y < T; y++)
        for (let x = 0; x < T; x++) {
          const X = tx * T + x,
            Y = ty * T + y,
            k = across ? X : Y,
            o = across ? Y : X,
            bd = Math.floor(k / 5),
            hb = hash(bd, across ? Math.floor(o / 24) : Math.floor(o / 32), 1560);
          if (cut(X, Y)) {
            if (cut(X, Y - 1) === false || cut(X + 1, Y) === false || cut(X - 1, Y) === false || cut(X, Y + 1) === false) set(X, Y, BW[0]);
            else if (!cut(X, Y - 4)) set(X, Y, BW[1]);
            else if (!'wq'.includes(map.at(tx + (x < 8 ? -1 : 1), ty)) && !'wq'.includes(map.at(tx, ty + (y < 8 ? -1 : 1))))
              set(X, Y, GL.grass.px(X + 0.5, Y + 0.5, X, Y, 1, null, map));
            continue;
          } // (over land, the ground shows round the turn)
          let c =
            k % 5 === 4
              ? mix(BW[1], BW[2], across ? 0.1 : 0.4)
              : k % 5 === 0 && across
                ? mix(BW[2], BW[3], 0.5)
                : hb < 0.3
                  ? BW[1]
                  : hb < 0.75
                    ? BW[2]
                    : BW[3]; // (a north-south run: soft seams: a walk, not steps) if (hash(bd, o >> 1, 1561) < 0.04) c = BW[1]; if ((o + bd * 7) % 31 === 0 && k % 5 === 2) c = BW[0];   // (knots and old nails)
          if (!isB(tx, ty - 1) && y === 0) c = BW[0];
          if (!isB(tx - 1, ty) && x === 0) c = BW[0];
          if (!isB(tx + 1, ty) && x === T - 1) c = BW[0];
          if (!isB(tx, ty + 1) && y === T - 1) c = BW[4];
          set(X, Y, c);
        }
      if (!isB(tx, ty + 1)) {
        for (let x = 0; x < T; x++) {
          const X = tx * T + x;
          if (cut(X, (ty + 1) * T - 1)) continue;
          for (let yy = 0; yy < 3; yy++) set(X, (ty + 1) * T + yy, yy === 0 ? BW[2] : yy === 2 ? BW[0] : BW[1]);
          for (let yy = 3; yy < 9; yy++) shadeAt(X, (ty + 1) * T + yy, 0.55 * (1 - (yy - 3) / 6));
        } // (a thin plank side, its shadow on the water)
        const pl = 'wq'.includes(map.at(tx, ty + 1)) ? 10 : 5;
        if ((tx % 2 === 0 || pl === 5) && !cut(tx * T + 7, (ty + 1) * T - 1))
          for (let yy = 0; yy < pl; yy++)
            for (let xx = 0; xx < 4; xx++)
              set(
                tx * T + 6 + xx,
                (ty + 1) * T + 2 + yy,
                yy === pl - 1 && pl > 5 ? mix(BW[0], [160, 120, 220], 0.4) : xx === 0 ? BW[3] : xx === 3 ? BW[0] : BW[1],
              );
      } // (a post down into the water under every plank span)
      for (const [side, sx] of [
        [-1, -3],
        [1, T - 1],
      ])
        if (!isB(tx + side, ty) && ty % 2 === 0 && !cut(tx * T + (side < 0 ? 0 : T - 1), ty * T + 8)) {
          for (let yy = 0; yy < 12; yy++)
            for (let xx = 0; xx < 4; xx++)
              set(
                tx * T + sx + xx,
                ty * T + 4 + yy,
                yy === 0 ? BW[4] : yy < 3 ? BW[3] : xx === 0 ? BW[2] : xx === 3 || yy === 11 ? BW[0] : BW[1],
              );
          for (let xx = 0; xx < 5; xx++) shadeAt(tx * T + sx + xx + 1, ty * T + 16, 0.4);
        } // posts beside it
      if (!isB(tx + 1, ty))
        for (let y = 2; y < T; y++) {
          shadeAt(tx * T + T + 1, ty * T + y, 0.45);
          shadeAt(tx * T + T + 2, ty * T + y, 0.25);
        }
    }
  };
  // (Ironvale: an iron girder bridge across the gorge: a deck of riveted steel plates, red-painted box girders down both sides with a
  // lattice rail on them, cross-beams showing below the deck over the water, its shadow on the canal)
  const ironBridge = (comp) => {
    const xs = comp.map((c) => c[0]),
      ys = comp.map((c) => c[1]),
      X0 = Math.min(...xs) * T,
      X1 = (Math.max(...xs) + 1) * T,
      Y0 = Math.min(...ys) * T,
      Y1 = (Math.max(...ys) + 1) * T;
    const GD = [
        [48, 18, 16],
        [104, 36, 28],
        [146, 54, 38],
        [184, 84, 56],
        [214, 128, 92],
      ],
      DK = [
        [44, 46, 52],
        [70, 72, 80],
        [88, 90, 98],
        [106, 108, 116],
        [136, 138, 146],
      ];
    for (let Y = Y0; Y < Y1; Y++)
      for (let X = X1; X < X1 + 10 && X < W; X++) {
        const k = Y * W + X;
        if (KIND_NAME[kind[k]] === 'water') shadeAt(X, Y + 4, 0.5 * (1 - (X - X1) / 10));
      } // its shadow on the canal
    for (let Y = Y0; Y < Y1; Y++)
      for (let X = X0 - 2; X < X1 + 2; X++) {
        const lx = X - X0,
          rx = X1 - 1 - X,
          ly = Y - Y0;
        let c;
        if (lx < 0 || rx < 0) {
          const k = Y * W + X;
          if (KIND_NAME[kind[k]] !== 'water' && !wallAtG?.[k]) continue;
          c = ly % 16 < 2 ? GD[0] : GD[1];
          set(X, Y, c);
          continue;
        } // (the cross-beams' ends stick out past the girders)
        if (lx < 4 || rx < 4) {
          const e = Math.min(lx, rx);
          c = e === 0 ? C.ink : e === 1 ? GD[3] : e === 2 ? GD[2] : GD[1];
          if (e === 1 && ly % 8 === 0) c = GD[4];
          if (e === 2 && ly % 8 === 4) c = GD[0]; // the girders, rivet heads along them
          const lat = (ly + (lx < 4 ? 0 : 6)) % 12;
          if (e === 2 && (lat === 0 || lat === 6)) c = GD[4];
        } else {
          const py = ly % 16,
            px2 = (X - X0 - 4) % 24;
          c = py === 15 || px2 === 23 ? DK[0] : py === 0 ? DK[4] : (X + Y) % 4 === 0 ? DK[2] : DK[3]; // the deck plates: seams, a lit edge, a tread
          if ((py === 3 || py === 12) && (px2 === 3 || px2 === 20)) c = [168, 170, 176];
          if (smooth(X, Y, 9, 2420) < 0.28) c = mix(c, [150, 80, 40], 0.3);
        }
        set(X, Y, c);
        kind[Y * W + X] = GL.paving.id;
      }
    for (let Y = Y0; Y < Y1; Y++)
      for (const X of [X0 - 1, X1]) {
        if (X < 0 || X >= W) continue;
        shadeAt(X, Y, 0.3);
      }
    for (const X of [X0 + 1, X1 - 3])
      items.push({
        y: Y1 - 2,
        x: X + 1,
        h: Y1 - Y0,
        w: 3,
        draw: (c) => {
          for (let Y = Y0 - 6; Y < Y1 - 2; Y++) {
            c.fillStyle = rgb(Y % 16 < 2 ? GD[0] : GD[2]);
            c.fillRect(X, Y - 6, 2, 1);
            c.fillStyle = rgb(GD[3]);
            c.fillRect(X, Y - 6, 1, 1);
          }
          for (let Y = Y0 - 6; Y < Y1 - 2; Y += 16) {
            c.fillStyle = rgb(C.ink);
            c.fillRect(X - 1, Y - 6, 4, 7);
            c.fillStyle = rgb(GD[3]);
            c.fillRect(X, Y - 5, 2, 5);
          }
        },
      }); // the rails: a post every tile, standing up off the girders
  };
  // (Wyrmscale, blind round 2: Gemini's bridge: a flagstone deck raised on a stone arch over the gorge, wooden rails on posts along both sides)
  const wyrmBridge = (comp) => {
    const xs = comp.map((c) => c[0]),
      ys = comp.map((c) => c[1]),
      X0 = Math.min(...xs) * T,
      X1 = (Math.max(...xs) + 1) * T,
      Y0 = Math.min(...ys) * T,
      Y1 = (Math.max(...ys) + 1) * T,
      cx = (X0 + X1) / 2;
    if (map.id === 'glimmerglade') {
      // (Glimmer Glade, Gemini's Fairy design: an arched bridge of cream stone humped over the stream, low solid parapets, square end posts, ivy and lupins)
      const ST = [
          [124, 120, 116],
          [170, 166, 158],
          [198, 194, 184],
          [218, 214, 204],
          [238, 236, 228],
        ],
        span = X1 - X0,
        hump = (X) => Math.round(Math.sin(Math.max(0, Math.min(1, (X - X0 + 4) / (span + 8))) * Math.PI) * 16),
        ivy = (X, Y) => smooth(X, Y, 5, 2110) > 0.55 && X > X0 + span * 0.22; // (blind round 2: grey stone, more ivy)
      for (let Y = Y0; Y < Y1; Y++)
        for (let X = X0; X < X1; X++) {
          const u = hump(X),
            row = Math.floor((Y - Y0 + 3) / 8),
            sx = X + (row & 1) * 6,
            seam = (Y - Y0 + 3) % 8 === 0 || sx % 12 === 0,
            hb = hash(Math.floor(sx / 12), row, 2111); // the deck: big cream slabs, lighter on the crown
          set(X, Y - u, seam ? [214, 202, 190] : hb < 0.4 ? [234, 224, 212] : [242, 234, 222]);
          /* (blind round 6: a warm pale deck, set apart from the grey walls) */ if (Y >= Y1 - u) set(X, Y, mix(ST[2], ST[1], 0.5));
          kind[Y * W + X] = GL.paving.id;
        } // (blind round 4: the deck curves up over the crown)
      for (let Y = Y1 - 14; Y < Y1 + 18 && Y < H; Y++)
        for (let X = X0 - 1; X < X1 + 1; X++) {
          if (X < 0 || X >= W) continue;
          const u = hump(X),
            top = Y1 - u;
          if (Y < top) continue;
          const ly = Y - top,
            dx = (X + 0.5 - (X0 + X1) / 2) / (span / 2 - 15),
            dy = 0,
            archTop = top + 4 + (1 - Math.sqrt(Math.max(0, 1 - dx * dx))) * 15; // (blind round 6: the opening follows the hump, a thin face over it, the abutments down to the water)
          if (Math.abs(dx) >= 1 && Y > Y1 + 4 - (Math.abs(dx) - 1) * 10 && KIND_NAME[kind[Y * W + X]] !== 'water') continue; // (blind round 7: over the banks the ends taper into the ground: no box)
          if (Math.abs(dx) < 1 && Y >= archTop) {
            if (KIND_NAME[kind[Y * W + X]] === 'water') set(X, Y, mix(get(X, Y), [16, 50, 90], 0.5 - Math.max(0, Y - Y1 - 8) * 0.015));
            continue;
          } // (blind round 1: a deep round arch, two tiles tall, the stream dark in its shade)   // the arch: the stream under it in its shade
          const row = Math.floor(ly / 5),
            sx = X + (row & 1) * 4,
            seam = ly % 5 === 4 || sx % 9 === 0,
            rim = Math.abs(dx) < 1.08 && Y >= archTop - 2;
          let c = ly === 0 ? ST[0] : rim ? ST[0] : seam ? ST[0] : ST[hash(Math.floor(sx / 9), row, 2112) < 0.5 ? 1 : 2];
          /* (blind round 6: the face in shade, darker than the deck) */ if (ivy(X, Y) && hash(X >> 1, Y >> 1, 2113) < 0.75)
            c = hash(X, Y, 2114) < 0.5 ? [64, 132, 52] : [104, 170, 66];
          set(X, Y, c);
        }
      for (let Y = Y1 + 18; Y < Y1 + 30 && Y < H; Y++)
        for (let X = X0 + 4; X < X1 - 4; X++)
          if (KIND_NAME[kind[Y * W + X]] === 'water') set(X, Y, mix(get(X, Y), [10, 40, 80], 0.4 * (1 - (Y - Y1 - 18) / 12)));
      for (const [ry, front] of [
        [Y0 + 3, false],
        [Y1 - 1, true],
      ]) {
        for (let X = X0; X < X1 + 4; X++) shadeAt(X + 2, ry + 1, front ? 0 : 0.28);
        items.push({
          y: ry,
          x: (X0 + X1) / 2,
          h: 30,
          w: span,
          draw: (c) => {
            const F = (col, a, b, w2, h2) => {
              c.fillStyle = rgb(col);
              c.fillRect(a, b, w2, h2);
            };
            for (let X = X0; X < X1; X++) {
              const u = hump(X),
                t = ry - u + (front ? 0 : 6); // (blind round 6: the back wall a little forward: a narrow deck between the walls) F(ST[0], X, t - 10, 1, 1); F(ST[4], X, t - 9, 1, 2); F(ST[3], X, t - 7, 1, 1); F(ST[(X + (front ? 0 : 3)) % 11 === 0 ? 0 : front ? 1 : 2], X, t - 6, 1, 6); F(ST[0], X, t, 1, 1 + (front ? u : 0));   // the low wall, its lit coping
              if (ivy(X, t) && hash(X >> 1, 3, 2115) < 0.7) {
                F([64, 132, 52], X, t - 9 + (X % 3), 1, 3 + (X % 4));
                if (front && hash(X, 1, 2116) < 0.25) F([100, 168, 64], X, t - 2, 1, 8 + (X % 5));
              }
            }
            for (const px of [X0 - 2, X1 - 5]) {
              const u = hump(px + 3),
                t = ry - u + (front ? 0 : 6);
              F(ST[0], px - 1, t - 13, 9, 14);
              F(ST[3], px, t - 12, 7, 12);
              F(ST[4], px, t - 12, 2, 12);
              F(ST[1], px + 6, t - 12, 1, 12);
              F(ST[4], px - 2, t - 15, 11, 3);
              F(ST[0], px - 2, t - 16, 11, 1);
              F(ST[1], px - 2, t - 12, 11, 1);
            } // the end posts and their caps
          },
        });
      }
      return;
    }
    const mmB = map.id === 'mirrormere',
      AR = mmB
        ? [
            [150, 140, 156],
            [204, 198, 206],
            [226, 222, 228],
            [244, 242, 244],
          ]
        : [
            [40, 42, 46],
            [74, 76, 80],
            [98, 100, 102],
            [122, 122, 120],
          ]; // (Mirrormere: a white marble arch)
    const AH = mmB ? 16 : 38;
    for (let Y = Y1; Y < Y1 + AH && Y < H; Y++)
      for (let X = X0 - 6; X < X1 + 6; X++) {
        if (X < 0 || X >= W) continue;
        const ly = Y - Y1,
          open = mmB
            ? ((X + 0.5 - cx) / ((X1 - X0) / 2 - 8)) ** 2 + ((ly - 18) / 13) ** 2 < 1
            : ((X + 0.5 - cx - 14) / ((X1 - X0) / 2 - 18)) ** 2 + ((ly - 38) / 30) ** 2 < 1; // (Mirrormere: a light arch, the water under it)   // the arch face down to the water, the opening dark
        if (open) {
          if (mmB) continue;
          set(X, Y, mix(get(X, Y), [6, 16, 24], 0.82 - ly * 0.012));
          continue;
        }
        const row = Math.floor(ly / 5),
          sx = X + (row & 1) * 4,
          seam = ly % 5 === 4 || sx % 9 === 0,
          hb = hash(Math.floor(sx / 9), row, 1630);
        let c = ly === 0 ? AR[0] : seam ? AR[0] : AR[hb < 0.3 ? 1 : hb < 0.8 ? 2 : 3];
        if (smooth(X, Y, 5, 1631) > 0.72 && !mmB) c = mix(c, [90, 130, 60], 0.5);
        const ed = Math.min(X - X0 + 6, X1 + 5 - X);
        if (ed < 2) c = AR[0];
        set(X, Y, c);
      }
    if (!mmB)
      for (let Y = Y1 + AH; Y < Y1 + AH + 10 && Y < H; Y++)
        for (let X = X0; X < X1; X++)
          if (KIND_NAME[kind[Y * W + X]] === 'water') set(X, Y, mix(get(X, Y), [6, 24, 40], 0.5 * (1 - (Y - Y1 - 38) / 10)));
    for (let Y = Y0; Y < Y1; Y++)
      for (let X = X0; X < X1; X++) {
        const e = Math.min(Y - Y0, Y1 - 1 - Y);
        let c = GL.paving.px(X + 0.5, Y + 0.5, X, Y, 1, null, map);
        if (e < 3) c = e === 0 ? AR[0] : AR[3];
        else if (Y1 - 1 - Y < 5) c = mix(c, AR[1], 0.35);
        set(X, Y, c);
        kind[Y * W + X] = GL.paving.id;
      }
    const WR = mmB
      ? [
          [120, 108, 128],
          [196, 188, 200],
          [228, 224, 232],
          [252, 250, 252],
        ]
      : [
          [44, 26, 14],
          [96, 60, 32],
          [140, 96, 56],
          [182, 136, 84],
        ]; // (Mirrormere: white stone balustrades)
    for (const [ry, front] of [
      [Y0 + 3, false],
      [Y1 - 1, true],
    ]) {
      const posts = [];
      for (let X = X0 + 2; X <= X1 - 4; X += mmB ? 6 : 20) posts.push(X);
      posts.push(X1 - 4);
      for (const px of posts) for (let k = 0; k < 6; k++) shadeAt(px + 3 + k, ry + 1, 0.3);
      items.push({
        y: ry,
        x: cx,
        h: 20,
        w: X1 - X0,
        draw: (c) => {
          const F = (col, a, b, w2, h2) => {
            c.fillStyle = rgb(col);
            c.fillRect(a, b, w2, h2);
          };
          if (mmB) {
            const hump = (X) => Math.round(Math.sin(Math.max(0, Math.min(1, (X - X0) / (X1 - X0))) * Math.PI) * 6);
            for (let X = X0 - 1; X < X1 + 1; X++) {
              const u = hump(X);
              F(WR[0], X, ry - 12 - u, 1, 4);
              F(WR[3], X, ry - 11 - u, 1, 1);
              F(WR[2], X, ry - 10 - u, 1, 1);
              F(WR[0], X, ry - 1 - u, 1, 2 + u);
              F(WR[2], X, ry + 1 - u, 1, u);
            }
            for (const px of posts) {
              const u = hump(px);
              F(WR[0], px, ry - 8 - u, 3, 8);
              F(WR[2], px, ry - 8 - u, 2, 7);
            }
            for (const px of [X0 - 1, cx - 1, X1 - 3]) {
              const u = hump(px + 2);
              F(WR[0], px - 1, ry - 15 - u, 6, 16 + u);
              F(WR[3], px, ry - 14 - u, 4, 14);
              F(WR[1], px + 3, ry - 14 - u, 1, 14);
            }
            return;
          } // (blind round 7: the balustrades rise over a hump)   // (Mirrormere: a white balustrade: a top rail on small balusters, newel posts at the ends and middle)
          F(WR[0], X0 - 1, ry - 15, X1 - X0 + 2, 5);
          F(WR[3], X0, ry - 14, X1 - X0, 1);
          F(WR[2], X0, ry - 13, X1 - X0, 2); // the top rail
          F(WR[0], X0 - 1, ry - 8, X1 - X0 + 2, 3);
          F(WR[2], X0, ry - 8, X1 - X0, 1); // the mid rail
          for (const px of posts) {
            F(WR[0], px - 1, ry - 18, 6, 19);
            F(WR[2], px, ry - 17, 4, 17);
            F(WR[3], px, ry - 17, 1, 17);
            F(WR[3], px, ry - 18, 4, 1);
          }
          void front;
        },
      });
    }
  };
  {
    const seen = new Set(),
      stoneB = map.id === 'duskhollow' || map.id === 'wyrmscale',
      PL =
        map.id === 'wyrmscale'
          ? [
              [104, 96, 82],
              [156, 148, 130],
              [174, 166, 146],
              [194, 186, 166],
            ]
          : stoneB
            ? [
                [44, 48, 66],
                [92, 98, 120],
                [106, 112, 134],
                [122, 128, 150],
              ]
            : [
                [96, 62, 34],
                [150, 104, 60],
                [176, 128, 76],
                [200, 152, 96],
              ],
      RAIL =
        map.id === 'wyrmscale'
          ? [
              [56, 34, 18],
              [128, 84, 46],
              [186, 138, 84],
            ]
          : stoneB
            ? [
                [22, 24, 40],
                [70, 76, 98],
                [150, 156, 176],
              ]
            : [
                [70, 44, 24],
                [120, 82, 46],
                [214, 170, 112],
              ]; // (Duskhollow: an old stone bridge)
    for (let ty0 = 0; ty0 < map.h; ty0++)
      for (let tx0 = 0; tx0 < map.w; tx0++) {
        if (map.at(tx0, ty0) !== 'B' || seen.has(ty0 * map.w + tx0)) continue;
        const comp = [],
          q = [[tx0, ty0]];
        seen.add(ty0 * map.w + tx0);
        while (q.length) {
          const [a, b] = q.pop();
          comp.push([a, b]);
          for (const [dx, dy] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ]) {
            const A = a + dx,
              B2 = b + dy;
            if (map.at(A, B2) === 'B' && !seen.has(B2 * map.w + A)) {
              seen.add(B2 * map.w + A);
              q.push([A, B2]);
            }
          }
        }
        if (map.id === 'sourmire') {
          bogWalk(comp);
          continue;
        }
        if (map.id === 'ironvale') {
          ironBridge(comp);
          continue;
        }
        if (map.id === 'wyrmscale' || map.id === 'mirrormere' || map.id === 'glimmerglade') {
          wyrmBridge(comp);
          continue;
        }
        if (map.id === 'breakstone') {
          for (const [tx, ty] of comp) {
            // (Breakstone, Gemini's Fighting design: wooden posts standing in the pool, one per tile, staggered: a lit cut top, a wet side, rings on the water)
            if ((ty + tx) % 2 === 0) continue;
            const px = tx * T + 8 + Math.round((hash(tx, ty, 1830) - 0.5) * 4),
              py = ty * T + 2 + Math.round(hash(tx, ty, 1831) * 4);
            for (let yy = -6; yy <= 6; yy++)
              for (let xx = -9; xx <= 9; xx++) {
                const q = (xx / 9) ** 2 + (yy / 5) ** 2;
                if (q > 1 || q < 0.62) continue;
                set(px + xx, py + 14 + yy, mix(get(px + xx, py + 14 + yy), [226, 246, 252], 0.55));
              } // the ring round its foot
            for (let yy = 0; yy < 15; yy++)
              for (let xx = -4; xx <= 4; xx++)
                set(px + xx, py + yy, xx === -4 || xx === 4 ? BWD0[0] : xx < -1 ? BWD0[3] : xx > 2 ? BWD0[1] : BWD0[2]); // the side
            for (let xx = -4; xx <= 4; xx++) for (let yy = 12; yy < 15; yy++) set(px + xx, py + yy, mix(BWD0[1], [30, 90, 130], 0.5));
            for (let yy = -3; yy <= 2; yy++)
              for (let xx = -5; xx <= 5; xx++) {
                const q = (xx / 5) ** 2 + (yy / 2.6) ** 2;
                if (q > 1) continue;
                set(px + xx, py + yy, q > 0.7 ? BWD0[1] : Math.round(Math.hypot(xx, yy * 2)) % 3 === 0 ? BWD0[3] : BWD0[4]);
              } // the cut top, its rings
            for (let yy = 9; yy < 14; yy++) shadeAt(px + 5, py + yy - 4, 0.35);
          }
          continue;
        }
        const xs = comp.map((c) => c[0]),
          ys = comp.map((c) => c[1]),
          x0 = Math.min(...xs),
          x1 = Math.max(...xs),
          y0 = Math.min(...ys),
          y1 = Math.max(...ys);
        if (x1 - x0 >= 3 && y1 - y0 >= 3) {
          // a boardwalk network or a deck (Fenmoor): planks per tile along its run, rails only on edges over water, stilts and a shadow
          const isB = (x, y) => map.at(x, y) === 'B';
          for (const [tx, ty] of comp) {
            const runEW =
              (isB(tx - 1, ty) || isB(tx + 1, ty)) && !(isB(tx, ty - 1) && isB(tx, ty + 1) && !(isB(tx - 1, ty) && isB(tx + 1, ty)));
            const deck = isB(tx - 1, ty) && isB(tx + 1, ty) && isB(tx, ty - 1) && isB(tx, ty + 1);
            for (let y = 0; y < T; y++)
              for (let x = 0; x < T; x++) {
                const X = tx * T + x,
                  Y = ty * T + y,
                  k = deck || runEW ? X : Y,
                  plank = Math.floor(k / 4),
                  seam = k % 4 === 3;
                let c = seam
                  ? PL[0]
                  : PL[1 + (hash(plank, deck || runEW ? ty : tx, 701) < 0.33 ? 2 : hash(plank, ty * 7 + tx, 702) < 0.5 ? 0 : 1)];
                if (!isB(tx, ty - 1) && y < 2) c = y === 0 ? RAIL[0] : RAIL[2];
                if (!isB(tx, ty + 1) && y > T - 3) c = RAIL[0];
                if (!isB(tx - 1, ty) && x < 2) c = x === 0 ? RAIL[0] : RAIL[1];
                if (!isB(tx + 1, ty) && x > T - 3) c = RAIL[0];
                set(X, Y, c);
              }
            if (!isB(tx, ty + 1)) {
              for (let x = 0; x < T; x++) {
                shadeAt(tx * T + x, (ty + 1) * T, 0.5);
                shadeAt(tx * T + x, (ty + 1) * T + 1, 0.3);
              }
              for (const sx of [2, T - 4])
                for (let yy = 0; yy < 4; yy++) {
                  set(tx * T + sx, (ty + 1) * T + yy, RAIL[0]);
                  set(tx * T + sx + 1, (ty + 1) * T + yy, yy < 2 ? RAIL[1] : RAIL[0]);
                }
            }
          }
          continue;
        }
        const ew = x1 - x0 > y1 - y0 || (x1 - x0 === y1 - y0 && 'wq'.includes(map.at(x0, y0 - 1))); // (travels east-west)
        const X0 = x0 * T,
          X1 = (x1 + 1) * T,
          Y0 = y0 * T,
          Y1 = (y1 + 1) * T;
        for (const [tx, ty] of comp)
          for (let y = 0; y < T; y++)
            for (let x = 0; x < T; x++) {
              const X = tx * T + x,
                Y = ty * T + y,
                k = ew ? X - X0 : Y - Y0,
                plank = Math.floor(k / 4),
                seam = k % 4 === 3;
              let c = seam ? PL[0] : PL[1 + (hash(plank, ew ? ty : tx, 701) < 0.33 ? 2 : hash(plank, 3, 702) < 0.5 ? 0 : 1)];
              const edgeA = ew ? Y - Y0 : X - X0,
                edgeB = ew ? Y1 - 1 - Y : X1 - 1 - X; // distance to the two outer edges across the bridge
              if (stoneB) {
                const k2 = ew ? X - X0 : Y - Y0,
                  ed = Math.min(edgeA, edgeB),
                  rise = Math.round(Math.sin((Math.PI * (k2 + 0.5)) / (ew ? X1 - X0 : Y1 - Y0)) * 3); // (Duskhollow: a humped stone deck between block parapets)
                if (ed < 1) c = RAIL[0];
                else if (ed < 6)
                  c = ed === 1 ? RAIL[2] : (k2 + (ed > 3 ? 4 : 0)) % 8 === 0 || ed === 5 ? RAIL[0] : edgeB < edgeA ? PL[0] : RAIL[1];
                else if (ed < 6 + rise) c = PL[3];
              } else if (edgeA < 1 || edgeB < 1) c = RAIL[0];
              else if (edgeA < 2) c = RAIL[2];
              else if (edgeA < 3 || edgeB < 3) c = RAIL[1];
              if (map.id === 'corriden' && y0 > 20) {
                const lA = Math.max(0, smooth(X, 0, 4, 2141) - 0.42) * 18 + hash(X, 1, 2142) * 2.5 + (hash(X, 3, 2146) < 0.07 ? 7 : 0),
                  lB = Math.max(0, smooth(X, 9, 4, 2143) - 0.45) * 14 + hash(X, 2, 2144) * 2.5,
                  dA = lA - edgeA,
                  dB2 = lB - edgeB,
                  dm = Math.max(dA, dB2); // (Corriden, blind round 2: Gemini's south bridge overgrown: leafy moss hanging off the north rail, clumps growing up over the south one)
                if (dm > 0) {
                  const hl = hash(X, Y, 2145) * 0.6 + smooth(X, Y, 2, 2147) * 0.4;
                  c = dm < 1.2 ? [40, 80, 28] : hl < 0.3 ? [62, 112, 34] : hl < 0.75 ? [88, 140, 44] : [130, 176, 62];
                }
              }
              set(X, Y, c);
            }
        if (stoneB && ew)
          for (let X = X0 - 4; X < X1 + 4; X++) {
            if (X < 0 || X >= W) continue;
            const t = (X - X0 + 4) / (X1 - X0 + 8),
              rise = Math.round(Math.sin(Math.PI * t) * 14); // (blind round 3: an arched bridge: the parapets bow up over the middle)
            for (let Y = Y0 - rise; Y < Y1; Y++) {
              const fromTop = Y - (Y0 - rise),
                fromBot = Y1 - 1 - Y;
              let c;
              if (fromTop === 0) c = RAIL[0];
              else if (fromTop === 1) c = RAIL[2];
              else if (fromTop < 6) c = (X + (fromTop > 3 ? 4 : 0)) % 8 === 0 ? RAIL[0] : RAIL[1];
              else if (fromTop === 6) c = PL[0];
              else if (fromBot < 1) c = RAIL[0];
              else if (fromBot < 6) c = fromBot === 5 ? RAIL[2] : (X + (fromBot > 2 ? 4 : 0)) % 8 === 0 ? RAIL[0] : RAIL[1];
              else {
                const r3 = Math.floor((Y - Y0) / 5),
                  bx3 = X + (r3 % 2) * 3,
                  h3b = hash(Math.floor(bx3 / 6), r3, 1430);
                c = (Y - Y0) % 5 === 4 || bx3 % 6 === 5 ? PL[0] : PL[1 + (h3b < 0.3 ? 2 : h3b < 0.7 ? 1 : 0)];
              }
              set(X, Y, c);
            }
          }
        if (stoneB && ew) {
          const cx = (X0 + X1) / 2,
            half = (X1 - X0) / 2 + 3; // (Duskhollow: the bridge's south face over the water, an arch, the dark under it, the arch's reflection)
          for (let Y = Y1; Y < Y1 + 12 && Y < H; Y++)
            for (let X = Math.round(cx - half); X < cx + half; X++) {
              if (X < 0 || X >= W) continue;
              const ly = Y - Y1,
                inA = ((X + 0.5 - cx) / (half - 7)) ** 2 + ((ly - 12) / 10) ** 2 < 1;
              if (inA) {
                set(X, Y, mix(get(X, Y), [6, 10, 26], 0.75 - ly * 0.03));
                continue;
              }
              const row = Math.floor(ly / 4),
                seam = ly % 4 === 3 || (X + row * 3) % 7 === 0;
              set(X, Y, ly === 0 ? RAIL[0] : seam ? PL[0] : ly < 4 ? PL[2] : PL[1]);
            }
          for (let Y = Y1 + 12; Y < Y1 + 18 && Y < H; Y++)
            for (let X = Math.round(cx - half + 4); X < cx + half - 4; X++)
              if (kind[Y * W + X] === GL.water.id) set(X, Y, mix(get(X, Y), [8, 14, 34], 0.45 * (1 - (Y - Y1 - 12) / 6)));
        }
        {
          const isWatPx = (X, Y) =>
            kind[Y * W + X] === GL.water.id ||
            kind[Y * W + X] === GL.deep.id; /* (polish: abutments onto the banks, posts at the corners) */
          if (ew)
            for (const [a0, a1] of [
              [X0 - 5, X0],
              [X1, X1 + 5],
            ])
              for (let X = a0; X < a1; X++)
                for (let Y = Y0 + 1; Y < Y1 - 1; Y++) {
                  if (X < 0 || X >= W || isWatPx(X, Y)) continue;
                  const k = X - a0;
                  set(X, Y, Y < Y0 + 2 || Y > Y1 - 3 ? RAIL[0] : k % 4 === 3 ? PL[0] : PL[1]);
                }
          else
            for (const [a0, a1] of [
              [Y0 - 5, Y0],
              [Y1, Y1 + 5],
            ])
              for (let Y = a0; Y < a1; Y++)
                for (let X = X0 + 1; X < X1 - 1; X++) {
                  if (Y < 0 || Y >= H || isWatPx(X, Y)) continue;
                  const k = Y - a0;
                  set(X, Y, X < X0 + 2 || X > X1 - 3 ? RAIL[0] : k % 4 === 3 ? PL[0] : PL[1]);
                }
          for (const [px, py] of [
            [X0, Y0],
            [X1 - 3, Y0],
            [X0, Y1 - 3],
            [X1 - 3, Y1 - 3],
          ])
            for (let yy = 0; yy < 3; yy++)
              for (let xx = 0; xx < 3; xx++)
                set(px + xx, py + yy, xx === 0 && yy === 0 ? RAIL[2] : yy === 2 || xx === 2 ? RAIL[0] : RAIL[1]);
        }
        if (ew)
          for (let X = X0; X < X1; X++) {
            shadeAt(X, Y1, 0.55);
            shadeAt(X, Y1 + 1, 0.38);
            shadeAt(X, Y1 + 2, 0.2);
          }
        else
          for (let Y = Y0; Y < Y1; Y++) {
            shadeAt(X1, Y, 0.45);
            shadeAt(X1 + 1, Y, 0.25);
          }
        if (map.id === 'route5' && !ew && 'wq'.includes(map.at(x0, y1 + 1)))
          for (const px of [X0 + 3, X1 - 7]) {
            // (Route 5, blind round 1: Gemini's pier stands on two pilings off its end, rings on the water round their feet)
            for (let yy = -3; yy <= 3; yy++)
              for (let xx = -6; xx <= 6; xx++) {
                const q = (xx / 6) ** 2 + (yy / 2.4) ** 2;
                if (q > 1 || q < 0.5) continue;
                set(px + 2 + xx, Y1 + 21 + yy, mix(get(px + 2 + xx, Y1 + 21 + yy), [196, 230, 240], 0.45));
              }
            for (let yy = 0; yy < 21; yy++)
              for (let xx = 0; xx < 4; xx++)
                set(
                  px + xx,
                  Y1 + yy,
                  yy < 2
                    ? RAIL[0]
                    : xx === 0
                      ? RAIL[1]
                      : xx === 3
                        ? RAIL[0]
                        : yy > 17
                          ? mix(RAIL[0], [30, 90, 130], 0.4)
                          : mix(RAIL[0], RAIL[1], 0.6),
                );
            for (let yy = 2; yy < 20; yy++) shadeAt(px + 4, Y1 + yy, 0.35);
          }
      }
  }

  // ---- caves (benchmark 2026-11-27): the floor darkens toward the walls (light falls off into the rock), the worn path is lighter
  // and smoother, rubble fields are loose stones with lit tops and shadows sitting in a darker gravel bed, damp patches gleam
  if (map.biome === 'cave') {
    const fU = field('u', 0.22, 91, 0.3),
      wallAt = wallAtG || new Uint8Array(W * H),
      isWallPx = (X, Y) => X < 0 || Y < 0 || X >= W || Y >= H || wallAt[Y * W + X];
    const src = new Uint8ClampedArray(d),
      getS = (X, Y) => {
        const i = (Y * W + X) * 4;
        return [src[i], src[i + 1], src[i + 2]];
      };
    for (let Y = 0; Y < H; Y++)
      for (let X = 0; X < W; X++) {
        if (wallAt[Y * W + X] || at(X, Y) === '=' || KIND_NAME[kind[Y * W + X]] === 'water' || KIND_NAME[kind[Y * W + X]] === 'deep')
          continue;
        let dist = 12;
        for (let r = 1; r < 12 && dist === 12; r += 1)
          if (
            isWallPx(X - r, Y) ||
            isWallPx(X + r, Y) ||
            isWallPx(X, Y - r) ||
            isWallPx(X, Y + r) ||
            isWallPx(X - r, Y - r) ||
            isWallPx(X + r, Y - r)
          )
            dist = r;
        let c = getS(X, Y);
        const kd = KIND_NAME[kind[Y * W + X]],
          uv = fU(X + 0.5, Y + 0.5);
        if (kd === 'dirt') {
          const n = smooth(X, Y, 10, 731);
          c = mix([176, 154, 122], [196, 174, 140], n);
          /* (more contrast: the worn path catches the light) */ if (hash(X, Y, 732) < 0.04) c = [126, 106, 84];
        } else if (uv > 0.5) {
          c = mix(c, [58, 46, 38], Math.min(1, (uv - 0.5) * 6) * 0.35);
        } else {
          const n = smooth(X, Y, 18, 733);
          c = mix(c, n > 0.5 ? CAVE[2] : CAVE[1], 0.35);
          if (smooth(X, Y, 7, 734) > (map.id === 'duneruins' ? 0.83 : 0.78) && hash(X, Y, 735) < 0.5) c = mix(c, [150, 170, 190], 0.25);
        } /* (Dune Ruins, Gemini replica, blind round 3: less of the fine grey speckle on the floor) */
        if (kd !== 'dirt') c = mix(c, [40, 32, 28], 0.18);
        if (dist < 12) c = mix(c, [16, 11, 10], (1 - dist / 12) * 0.65);
        set(X, Y, c);
      }
    for (let ty = 0; ty < map.h; ty++)
      for (let tx = 0; tx < map.w; tx++) {
        // rubble: 3-5 stones a tile
        if (map.at(tx, ty) !== 'u') continue;
        for (let k = 0; k < 3 + Math.floor(hash(tx, ty, 736) * 3); k++) {
          const X = tx * T - 3 + Math.floor(hash(tx, ty, 737 + k) * 22),
            Y = ty * T - 2 + Math.floor(hash(tx, ty, 747 + k) * 20),
            r = 1 + Math.floor(hash(tx, ty, 757 + k) * 2.6);
          if (fU(X + 0.5, Y + 0.5) < 0.55) continue;
          const RR = r + 0.6;
          for (let yy = -r - 1; yy <= r + 1; yy++)
            for (let xx = -r - 2; xx <= r + 2; xx++) {
              const q = (xx / (RR + 1)) ** 2 + (yy / RR) ** 2;
              if (q > 1) continue;
              const inner = (xx / RR) ** 2 + (yy / (RR - 1)) ** 2 <= 1;
              set(X + xx, Y + yy, !inner ? CAVEW[0] : yy < 0 && xx <= 0 ? CAVEW[3] : yy <= 0 ? CAVEW[2] : CAVEW[1]);
            }
          for (let xx = -r; xx <= r + 2; xx++) shadeAt(X + xx, Y + r + 1, 0.45);
        }
      }
  }

  // ---- the sky route (art pass 2026-11-27): clouds lit from above (a bright rim, a soft blue belly), a drop shadow on the
  // open sky below each cloud, puffs of light inside, and the sky itself a little lighter towards the top
  if (map.biome === 'sky') {
    const isC = (X, Y) => X >= 0 && Y >= 0 && X < W && Y < H && KIND_NAME[kind[Y * W + X]] === 'cloud';
    const src = new Uint8ClampedArray(d),
      put3 = (i, c) => {
        d[i] = c[0];
        d[i + 1] = c[1];
        d[i + 2] = c[2];
      };
    for (let Y = 0; Y < H; Y++)
      for (let X = 0; X < W; X++) {
        const i = (Y * W + X) * 4,
          k = KIND_NAME[kind[Y * W + X]],
          c0 = [src[i], src[i + 1], src[i + 2]];
        if (k === 'cloud') {
          if (!isC(X, Y - 1) || !isC(X, Y - 2)) put3(i, [255, 255, 255]);
          else if (!isC(X, Y + 1)) put3(i, [150, 170, 214]);
          else if (!isC(X, Y + 2) || !isC(X, Y + 3)) put3(i, [184, 200, 234]);
          else if (!isC(X, Y + 4) || !isC(X, Y + 5)) put3(i, mix(c0, [206, 218, 242], 0.6));
          else if (smooth(X, Y, 9, 401) > 0.6) put3(i, mix(c0, [255, 255, 255], 0.55));
        } else if (k === 'sky') {
          let sh = 0;
          for (let q = 2; q <= 9; q++)
            if (isC(X, Y - q) || isC(X - 2, Y - q)) {
              sh = 1 - (q - 2) / 8;
              break;
            }
          let c = mix(c0, [168, 212, 250], Math.max(0, 0.35 - (Y / H) * 0.35));
          if (sh) c = mix(c, [64, 116, 190], 0.4 * sh);
          put3(i, c);
        }
      }
  }

  const GR = {
    route5: [1.32, 0.93, 1],
    saltreach: [1.25, 0.88, 0.95],
    route6: [1.4, 1, 1],
    pearlcove: [1.3, 1, 1, 'blue', 0.95],
    route7: [1.35, 1, 1.02],
    duneruins: [1.08, 1, 1],
    thornwick: TWGR,
    emberfall: [1.05, 0.86, 0.86, null, 0.86],
    ironvale: [1.04, 0.85, 0.88, null, 0.85],
  }[map.id]; // (Ironvale, Gemini replica 2026-11-30: a shade darker overall, measured on eight pieces: 90-105,85-94,74-87 -> 74-97,67-86,57-75)   // (Emberfall, Gemini replica: the whole town a shade darker and warmer, measured on four pieces: 82-90,68-91,59-83 -> Gemini 63-78,51-82,42-72)   // (Thornwick, Gemini replica: the sand a deep golden orange on the warm pixels only (r >= g >= b), measured on five pieces (c0_r0 is old paint): sand 221,188,129 -> Gemini 220-248,162-179,45-83; the greens only dimmed, grass 112,160,46 -> Gemini 95,132,46)   // (Dune Ruins, Gemini replica, blind round 1: the floor a touch warmer, orange-brown not grey; measured on four pieces: lit floor 99-102,82-85,68-71 -> Gemini 102-104,82-84,67-70)   // (Route 7, Gemini replica: the desert a warmer, more golden sand, measured on all six pieces: 209,175,115 -> Gemini 219,179,105)   // (Pearlcove, Gemini replica: the sea only (blue pixels), as Route 6's, a touch deeper (blind rounds 1 and 3: Gemini's water a darker navy; its pieces average 45,92,165): open sea 51,88,155 -> Gemini 14,85,177, shallows 77,119,147 -> 61,125,150; its grass, sand and rock match already)   // (Route 6, Gemini replica: the same grade, stronger: open sea 51,88,158 -> Gemini 26,93,188, reef 77,142,162 -> 44,163,177, sand 240,224,175 -> 254,228,155, all six pieces)   // (Saltreach, blind round 1: the same, a touch less, its lawns darker: grass 92,145,37 -> 75,134,15, Gemini 75,129,19; open sea 58,95,161 -> 50,96,178, Gemini 42,100,178; the sand and paths a shade darker)
  if (GR)
    for (let i = 0; i < W * H * 4; i += 4) {
      // (Route 5, blind round 2: Gemini's coast is more saturated: yellow-lime grass, orange sand path, no blue in the greens; measured on all four pieces)
      const r0 = d[i],
        g0 = d[i + 1],
        b0 = d[i + 2];
      if (GR[3] === 'blue' && !(b0 > r0 && b0 > g0)) continue;
      if (GR[3] === 'warm' && !(r0 >= g0 && g0 >= b0)) {
        if (g0 > r0 && g0 > b0) {
          d[i] = r0 * GR[1];
          d[i + 1] = g0 * GR[1];
          d[i + 2] = b0 * GR[1];
        }
        continue;
      }
      const l = 0.3 * r0 + 0.59 * g0 + 0.11 * b0,
        k = GR[0],
        dim = g0 > r0 && g0 > b0 ? GR[1] : r0 > g0 && g0 > b0 ? GR[2] : GR[4] || 1;
      d[i] = (l + (r0 - l) * k) * dim;
      d[i + 1] = (l + (g0 - l) * k) * dim;
      d[i + 2] = (l + (b0 - l) * k) * dim;
    }
  if (VOLC8.has(map.id)) {
    // (Route 8, Gemini replica: the lava lights the ground and rock round it in a wide orange glow, about three tiles; by distance, so it is round)
    const R = map.id === 'cinderhorn' ? 18 : map.id === 'emberfall' ? 26 : 64,
      dist = new Float32Array(W * H).fill(1e9);
    for (let i = 0; i < W * H; i++) if (KIND_NAME[kind[i]] === 'lava') dist[i] = 0;
    for (let Y = 0; Y < H; Y++)
      for (let X = 0; X < W; X++) {
        const i = Y * W + X;
        let v = dist[i];
        if (X > 0) v = Math.min(v, dist[i - 1] + 1);
        if (Y > 0) {
          v = Math.min(v, dist[i - W] + 1);
          if (X > 0) v = Math.min(v, dist[i - W - 1] + 1.41);
          if (X < W - 1) v = Math.min(v, dist[i - W + 1] + 1.41);
        }
        dist[i] = v;
      }
    for (let Y = H - 1; Y >= 0; Y--)
      for (let X = W - 1; X >= 0; X--) {
        const i = Y * W + X;
        let v = dist[i];
        if (X < W - 1) v = Math.min(v, dist[i + 1] + 1);
        if (Y < H - 1) {
          v = Math.min(v, dist[i + W] + 1);
          if (X < W - 1) v = Math.min(v, dist[i + W + 1] + 1.41);
          if (X > 0) v = Math.min(v, dist[i + W - 1] + 1.41);
        }
        dist[i] = v;
      }
    for (let i = 0; i < W * H; i++) {
      const dd = dist[i];
      if (dd <= 0 || dd >= R) continue;
      const a = (map.id === 'cinderhorn' ? 0.3 : map.id === 'emberfall' ? 0.36 : 0.56) * (1 - dd / R) ** 1.4,
        q = i * 4;
      d[q] += (236 - d[q]) * a;
      d[q + 1] += (84 - d[q + 1]) * a;
      d[q + 2] += (24 - d[q + 2]) * a;
    }
  } // (Mt. Cinderhorn: lava everywhere, so a tighter glow, as Gemini's)
  if (map.id === 'route9' && wallAtG) {
    // (Route 9, Gemini replica: the cliff walls' tops rough grey rock: mottled light, broken dark cracks, speckled moss; not pale gravel. Round 3: no cell outlines, they read as paving)
    for (let Y = 0; Y < H; Y++)
      for (let X = 0; X < W; X++) {
        const i = Y * W + X;
        if (!wallAtG[i]) continue;
        let top = true;
        for (let k = 1; k <= 12; k++)
          if (Y + k < H && !wallAtG[i + k * W]) {
            top = false;
            break;
          }
        if (!top) continue;
        let run = 1;
        for (let k = 1; k <= 40 && (Y - k < 0 || wallAtG[i - k * W]); k++) run++;
        for (let k = 1; k <= 40 && Y + k < H && wallAtG[i + k * W]; k++) run++;
        if (run < 40) continue; // (the ledges stay pale stone, as Gemini's: only walls 40 px deep or more)
        const n = smooth(X, Y, 18, 2601) * 0.5 + smooth(X, Y, 7, 2602) * 0.32 + smooth(X, Y, 3, 2603) * 0.18,
          lit = n - (smooth(X + 2, Y + 2, 7, 2602) - smooth(X, Y, 7, 2602)) * 1.4;
        let c =
          lit > 0.68
            ? [136, 136, 126]
            : lit > 0.57
              ? [108, 108, 100]
              : lit > 0.46
                ? [86, 88, 80]
                : lit > 0.36
                  ? [66, 70, 62]
                  : [46, 50, 44]; /* (round 4: a step darker) */
        const cr = Math.abs(smooth(X, Y, 11, 2604) - 0.5),
          cr2 = Math.abs(smooth(X * 1.3, Y * 0.8, 6, 2605) - 0.5);
        if (cr < 0.022 && smooth(X, Y, 20, 2606) > 0.35) c = [30, 32, 30];
        else if (cr2 < 0.018 && hash(X >> 2, Y >> 2, 2607) < 0.7) c = mix(c, [34, 36, 32], 0.7);
        const m = smooth(X, Y, 10, 2608) * 0.7 + smooth(X, Y, 3, 2609) * 0.3;
        if (m > 0.58 && hash(X, Y, 2610) < (m - 0.5) * 2.4) c = hash(X, Y, 2611) < 0.3 ? [86, 132, 46] : [44, 82, 30];
        const q = i * 4;
        d[q] = c[0];
        d[q + 1] = c[1];
        d[q + 2] = c[2];
      }
  }
  if (map.id === 'sunkenreef') {
    // (Sunken Reef, Gemini replica: a brighter, greener teal sea (less red), the kelp darker and greener; measured on all six pieces)
    for (let q = 0; q < d.length; q += 4) {
      const r = d[q],
        g2 = d[q + 1],
        b = d[q + 2];
      if (g2 > b && g2 > r + 30) {
        d[q] = r * 0.72;
        d[q + 1] = g2 * 0.69;
        d[q + 2] = b * 0.5;
      } else if (b > r + 30) {
        d[q] = r * 0.61;
        d[q + 1] = Math.min(255, g2 * 1.03);
        d[q + 2] = b * 0.96;
      }
    }
  }
  if (map.id === 'rustvein' && wallAtG) {
    // (Rustvein Mine, Gemini replica, Sondre 2026-11-30: a dim mine: the rock above near black, the earth floors a warmer brown, darker where they meet the walls; the old rails a pair of grey lines with ties)
    const dist = new Float32Array(W * H).fill(1e9);
    for (let i = 0; i < W * H; i++) if (!wallAtG[i]) dist[i] = 0;
    const sweep = (sgn) => {
      for (let k = 0; k < W * H; k++) {
        const i = sgn > 0 ? k : W * H - 1 - k,
          X = i % W,
          Y = (i / W) | 0;
        let v = dist[i];
        const nx = X - sgn,
          ny = Y - sgn;
        if (nx >= 0 && nx < W) v = Math.min(v, dist[i - sgn] + 1);
        if (ny >= 0 && ny < H) {
          v = Math.min(v, dist[i - sgn * W] + 1);
        }
        dist[i] = v;
      }
    };
    sweep(1);
    sweep(-1);
    for (const o of (map.objects || []).filter((o) => o.kind === 'lantern')) {
      const cx = o.x * T + 8,
        cy = o.y * T + 12;
      for (let Y = Math.max(0, cy - 48); Y < Math.min(H, cy + 48); Y++)
        for (let X = Math.max(0, cx - 56); X < Math.min(W, cx + 56); X++) {
          const r = Math.hypot((X - cx) / 1.15, Y - cy) / 48;
          if (r >= 1) continue;
          const a = 0.4 * (1 - r) ** 1.5,
            q = (Y * W + X) * 4;
          d[q] += (236 - d[q]) * a;
          d[q + 1] += (140 - d[q + 1]) * a;
          d[q + 2] += (60 - d[q + 2]) * a;
        }
    } // (the lanterns' warm pools, as Gemini's)
    const fd = new Float32Array(W * H).fill(1e9);
    for (let i = 0; i < W * H; i++) if (wallAtG[i]) fd[i] = 0;
    for (const sgn of [1, -1])
      for (let k = 0; k < W * H; k++) {
        const i = sgn > 0 ? k : W * H - 1 - k,
          X = i % W,
          Y = (i / W) | 0;
        let v = fd[i];
        if (X - sgn >= 0 && X - sgn < W) v = Math.min(v, fd[i - sgn] + 1);
        if (Y - sgn >= 0 && Y - sgn < H) v = Math.min(v, fd[i - sgn * W] + 1);
        fd[i] = v;
      }
    for (let i = 0; i < W * H; i++) {
      const q = i * 4,
        X = i % W,
        Y = (i / W) | 0;
      if (wallAtG[i] && dist[i] > 3) {
        const a = Math.min(0.82, 0.45 + (dist[i] - 3) * 0.06),
          n = smooth(X, Y, 18, 1810);
        d[q] += (16 + n * 14 - d[q]) * a;
        d[q + 1] += (13 + n * 11 - d[q + 1]) * a;
        d[q + 2] += (12 + n * 9 - d[q + 2]) * a;
      } else if (!wallAtG[i]) {
        d[q] *= 0.82;
        d[q + 1] *= 0.76;
        d[q + 2] *= 0.68;
        const sh = fd[i] < 14 ? 0.32 * (1 - fd[i] / 14) : 0;
        if (sh) {
          d[q] *= 1 - sh;
          d[q + 1] *= 1 - sh;
          d[q + 2] *= 1 - sh;
        }
      }
    }
    for (let ty = 0; ty < map.h; ty++)
      for (let tx = 0; tx < map.w; tx++) {
        if (map.at(tx, ty) !== 'p') continue;
        const hz = map.at(tx - 1, ty) === 'p' || map.at(tx + 1, ty) === 'p';
        for (let k = 0; k < T; k++)
          for (const o of [5, 10]) {
            const X = hz ? tx * T + k : tx * T + o,
              Y = hz ? ty * T + o : ty * T + k,
              q = (Y * W + X) * 4;
            if (X < W && Y < H) {
              d[q] = d[q] * 0.3 + 70;
              d[q + 1] = d[q + 1] * 0.3 + 72;
              d[q + 2] = d[q + 2] * 0.3 + 78;
            }
          }
      }
  }
  g.putImageData(im, 0, 0);

  // ---- per frame: flowers (two-frame sway) and the water's glints under everything; cloud shadows and the light over it
  const flowers = [];
  for (let ty = 0; ty < map.h; ty++)
    for (let tx = 0; tx < map.w; tx++)
      if (map.at(tx, ty) === ',')
        for (let k = 0; k < 3; k++) {
          const cx = tx * T + 3 + hash(tx, ty, 60 + k) * 10,
            cy = ty * T + 3 + hash(tx, ty, 70 + k) * 11,
            col = Math.floor(hash(tx, ty, 80 + k) * 3);
          for (let i = 0; i < 3; i++)
            flowers.push({
              x: Math.round(cx + (hash(tx * 9 + k, ty, 90 + i) - 0.5) * 9),
              y: Math.round(cy + (hash(tx * 9 + k, ty, 95 + i) - 0.5) * 6),
              col,
              ph: (k + i) & 1,
            });
        }
  const FC =
    map.id === 'duskhollow'
      ? [
          [
            [240, 246, 255],
            [250, 220, 110],
          ],
          [
            [226, 236, 255],
            [250, 210, 90],
          ],
          [
            [250, 250, 255],
            [240, 200, 80],
          ],
        ] /* (Duskhollow: white moonflowers) */
      : map.id === 'glimmerglade'
        ? [
            [
              [246, 130, 196],
              [255, 236, 160],
            ],
            [
              [250, 246, 255],
              [236, 150, 220],
            ],
            [
              [196, 150, 246],
              [255, 250, 230],
            ],
          ] /* (Glimmer Glade: pink, white and lilac blooms) */
        : [
            [
              [232, 72, 64],
              [248, 216, 72],
            ],
            [
              [248, 248, 240],
              [240, 200, 72],
            ],
            [
              [248, 216, 64],
              [216, 120, 40],
            ],
          ];
  const waterTiles = [],
    deepTiles = [];
  for (let ty = 0; ty < map.h; ty++)
    for (let tx = 0; tx < map.w; tx++) {
      if (map.at(tx, ty) === 'w') waterTiles.push([tx, ty]);
      if (map.at(tx, ty) === 'q') deepTiles.push([tx, ty]);
    }
  const under = (c, f, V) => {
    if (!crackCv && crackPx.length) {
      const [cc, cg] = mk(W, H),
        cd = cg.createImageData(W, H);
      for (let i = 0; i < crackPx.length; i += 3) {
        if ([8, 16, 24, 32].some((dy) => at(crackPx[i], crackPx[i + 1] + dy) === 'T')) continue;
        const j = (crackPx[i + 1] * W + crackPx[i]) * 4,
          arc = crackPx[i + 2];
        cd.data[j] = arc ? 120 : 255;
        cd.data[j + 1] = arc ? 226 : 226;
        cd.data[j + 2] = arc ? 255 : 70;
        cd.data[j + 3] = 255;
      }
      cg.putImageData(cd, 0, 0);
      const [bc, bg] = mk(W, H);
      bg.filter = 'blur(2px)';
      bg.drawImage(cc, 0, 0);
      crackCv = bc;
    } // (the glow's blur baked in once: a blur over the whole map every frame cost a phone most of its frame, Discord 2026-12-01 "Frame rate to 3-4" in Sparkfield)
    if (crackCv) {
      const sx = Math.max(0, Math.floor(V.x0)),
        sy = Math.max(0, Math.floor(V.y0)),
        sw = Math.min(W, Math.ceil(V.x1)) - sx,
        sh = Math.min(H, Math.ceil(V.y1)) - sy;
      if (sw > 0 && sh > 0) {
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = 0.45 + 0.15 * Math.sin(f * 0.09);
        c.drawImage(crackCv, sx, sy, sw, sh, sx, sy, sw, sh);
        c.restore();
      }
    } // (Sparkfield: the cracks' glow, under everything standing on them)
    for (const [tx, ty] of falls) {
      const X = tx * T,
        Y = ty * T;
      if (X > V.x1 || X + T < V.x0 || Y > V.y1 || Y + T < V.y0) continue; // (Sparkfield's falls: white water streaming down, spray at the foot)
      for (let i = 0; i < 5; i++) {
        const sx = X + 1 + Math.floor(hash(tx, ty, 1070 + i) * 14),
          sy = Y + ((f * 2.2 + hash(tx, ty, 1080 + i) * 16) % 16);
        c.fillStyle = i % 2 ? 'rgba(240,250,255,0.85)' : 'rgba(180,226,250,0.7)';
        c.fillRect(sx, Math.round(sy), 1, 5);
      }
      if (map.at(tx, ty + 1) !== 'F')
        for (let i = 0; i < 3; i++) {
          const t = ((f + i * 17 + tx * 5) % 40) / 40;
          c.fillStyle = `rgba(245,252,255,${0.7 * (1 - t)})`;
          c.beginPath();
          c.arc(X + 3 + i * 5, Y + T + 2 - t * 6, 2 + t * 3, 0, TAU);
          c.fill();
        }
    }
    for (const fl of flowers) {
      if (fl.x < V.x0 || fl.x > V.x1 || fl.y < V.y0 || fl.y > V.y1 + 4) continue;
      const s = (((f + fl.ph * 30) / 30) | 0) & 1,
        x = fl.x + s,
        y = fl.y,
        [p, cc] = FC[fl.col];
      if (map.id === 'duskhollow') {
        c.fillStyle = 'rgb(40,96,70)';
        c.fillRect(fl.x, y, 1, 4);
        c.fillStyle = rgb(p);
        c.fillRect(x - 2, y - 3, 5, 3);
        c.fillRect(x - 1, y - 4, 3, 5);
        c.fillStyle = rgb(cc);
        c.fillRect(x, y - 2, 1, 1);
        continue;
      }
      c.fillStyle = 'rgb(56,128,48)';
      c.fillRect(fl.x, y, 1, 2);
      c.fillStyle = rgb(p);
      c.fillRect(x - 1, y - 2, 3, 1);
      c.fillRect(x, y - 3, 1, 3);
      c.fillStyle = rgb(cc);
      c.fillRect(x, y - 2, 1, 1);
    }
    for (const [tx, ty] of waterTiles) {
      if (map.biome === 'cave' && hash(tx, ty, 99) < 0.75) continue;
      const X = tx * T,
        Y = ty * T;
      if (X > V.x1 || X + T < V.x0 || Y > V.y1 || Y + T < V.y0) continue;
      if (map.id === 'sourmire') {
        // (Sourmire: little bubbles rising and popping, specks of light on the toxic water)
        for (let i = 0; i < 2; i++) {
          const t = ((f * 0.5 + hash(tx, ty, 1595 + i) * 300) % 300) / 300,
            bx = X + 3 + Math.floor(hash(tx, ty, 1596 + i) * 10),
            by = Y + 3 + Math.floor(hash(tx, ty, 1597 + i) * 10),
            gk = bogGreen(bx, by) > 0.5;
          if (t < 0.4) {
            const a = 1 - t / 0.4,
              r = 1 + Math.round(t * 5);
            c.fillStyle = gk ? `rgba(210,255,210,${0.85 * a})` : `rgba(240,210,255,${0.85 * a})`;
            c.fillRect(bx - r, by, 1, 1);
            c.fillRect(bx + r, by, 1, 1);
            c.fillRect(bx, by - r, 1, 1);
            c.fillRect(bx, by + r, 1, 1);
            if (r > 2) {
              c.fillRect(bx - r + 1, by - r + 1, 1, 1);
              c.fillRect(bx + r - 1, by - r + 1, 1, 1);
              c.fillRect(bx - r + 1, by + r - 1, 1, 1);
              c.fillRect(bx + r - 1, by + r - 1, 1, 1);
            }
          } else if (hash(tx, ty, 1598 + i) < 0.5) {
            const k = (Math.sin(f * 0.03 + hash(tx, ty, 1599 + i) * 6.28) + 1) / 2;
            if (k > 0.6) {
              c.fillStyle = gk ? `rgba(220,255,220,${k * 0.8})` : `rgba(246,226,255,${k * 0.8})`;
              c.fillRect(bx, by, 1, 1);
            }
          }
        }
        continue;
      }
      for (let i = 0; i < 2; i++) {
        const k = (Math.sin(f * 0.02 + hash(tx, ty, 100 + i) * 6.28) + 1) / 2;
        if (k < 0.55) continue;
        if (map.id === 'echohollow') {
          if (k < 0.75) continue;
          c.fillStyle = 'rgba(110,150,186,0.8)';
          c.fillRect(X + Math.floor(hash(tx, ty, 110 + i) * 12), Y + 3 + Math.floor(hash(tx, ty, 120 + i) * 11), 2 + Math.round(k * 2), 1);
          continue;
        } // (Echo Hollow, Gemini replica: a few faint blue glints, no white)
        if (map.id === 'route4') {
          if (k < 0.7) continue;
          c.fillStyle = k > 0.85 ? 'rgba(112,196,172,0.9)' : 'rgba(64,150,138,0.85)';
          c.fillRect(X + Math.floor(hash(tx, ty, 110 + i) * 12), Y + 3 + Math.floor(hash(tx, ty, 120 + i) * 11), 3 + Math.round(k * 2), 1);
          continue;
        } // (Route 4, Gemini replica: fewer, pale teal ripple dashes, not white)
        c.fillStyle = k > 0.85 ? rgb(C.foam) : rgb(C.water[3]);
        c.fillRect(X + Math.floor(hash(tx, ty, 110 + i) * 12), Y + 3 + Math.floor(hash(tx, ty, 120 + i) * 11), 3 + Math.round(k * 2), 1);
      }
      /* (polish: no straight foam line along the tile rows; the painted banks carry the edge) */
    }
    for (const [tx, ty] of deepTiles) {
      const X = tx * T,
        Y = ty * T;
      if (X > V.x1 || X + T < V.x0 || Y > V.y1 || Y + T < V.y0 || hash(tx, ty, 304) > 0.18) continue; // whitecaps rolling across the open sea
      const t = ((f * 0.6 + hash(tx, ty, 305) * 200) % 200) / 200;
      if (t > 0.6) continue;
      const a = Math.sin((t / 0.6) * Math.PI);
      c.fillStyle = `rgba(240,248,255,${0.75 * a})`;
      const wx = X + Math.round(t * 10);
      c.fillRect(wx, Y + 6, 6, 1);
      c.fillRect(wx + 1, Y + 5, 3, 1);
    }
  };
  const lavaTiles = [];
  for (let ty = 0; ty < map.h; ty++) for (let tx = 0; tx < map.w; tx++) if (map.at(tx, ty) === 'l') lavaTiles.push([tx, ty]);
  let lavaMask = null; // the lava's own pixels, so its glow never spills past its rounded edge
  if (lavaTiles.length) {
    const [mc, mg] = mk(W, H),
      md = mg.createImageData(W, H);
    for (let i = 0; i < W * H; i++)
      if (KIND_NAME[kind[i]] === 'lava') {
        md.data[i * 4] = 255;
        md.data[i * 4 + 1] = 210;
        md.data[i * 4 + 2] = 90;
        md.data[i * 4 + 3] = 255;
      }
    mg.putImageData(md, 0, 0);
    lavaMask = mc;
  }
  const glows =
    map.biome === 'cave'
      ? [
          ...(map.objects || [])
            .filter((o) => o.kind === 'crystal' || o.kind === 'icecrystal')
            .map((o) => [
              (o.x + 0.5) * T,
              (o.y + 0.8) * T,
              o.kind === 'icecrystal' ? '170,220,255' : '190,140,255',
              o.y < 4 || o.x < 4 || o.x >= map.w - 4 || o.y >= map.h - 4,
            ]),
          ...wallCrystals.map(([tx, ty]) => [
            tx * T + 8,
            (ty + 1.2) * T,
            '190,140,255',
            ty < 4 || tx < 4 || tx >= map.w - 4 || ty >= map.h - 4,
          ]),
          ...(map.objects || []).filter((o) => o.kind === 'lightshaft').map((o) => [(o.x + 0.5) * T, (o.y + 0.5) * T, '255,240,200']),
        ]
      : [];
  let skyMask = null,
    farCv = null,
    crackCv = null,
    farSpr = null; // (the sky route's open sky, for the far clouds)
  if (map.biome === 'sky') {
    const [mc, mg] = mk(W, H),
      md = mg.createImageData(W, H);
    for (let i = 0; i < W * H; i++) if (KIND_NAME[kind[i]] === 'sky') md.data[i * 4 + 3] = 255;
    mg.putImageData(md, 0, 0);
    skyMask = mc;
  }
  const under0 = under;
  const underAll = (c, f, V) => {
    under0(c, f, V);
    if (lavaMask) {
      c.save();
      c.globalAlpha = 0.1 + (0.18 * (Math.sin(f * 0.05) + 1)) / 2;
      c.drawImage(lavaMask, 0, 0);
      c.restore();
    }
    for (const [tx, ty] of lavaTiles) {
      const X = tx * T,
        Y = ty * T;
      if (X > V.x1 || X + T < V.x0 || Y > V.y1 || Y + T < V.y0) continue;
      if (hash(tx, ty, Math.floor(f / 40)) < 0.15) {
        const sx = X + Math.floor(hash(tx, ty, f >> 3) * 14),
          sy = Y + Math.floor(hash(ty, tx, f >> 3) * 14);
        if (KIND_NAME[kind[sy * W + sx]] === 'lava') {
          c.fillStyle = 'rgba(255,240,160,0.9)';
          c.fillRect(sx, sy, 2, 2);
        }
      }
    }
    if (skyMask) {
      // far-off clouds drifting below the road, only over the open sky
      const vw = Math.ceil(V.x1 - V.x0),
        vh = Math.ceil(V.y1 - V.y0);
      if (!farCv || farCv.width !== vw || farCv.height !== vh) {
        farCv = document.createElement('canvas');
        farCv.width = vw;
        farCv.height = vh;
      }
      const fg = farCv.getContext('2d');
      fg.globalCompositeOperation = 'source-over';
      fg.clearRect(0, 0, vw, vh);
      farSpr ||= [0, 1, 2, 3].map((v) => {
        const B = farCloudPixels(v),
          S = sprite(B.w, B.h);
        S.d.set(B.data);
        return S.done();
      }); // (the blind judges, 2026-12-06: "the clouds are soft vector blobs": pixel clouds with hard stepped edges, on whole pixels)
      for (let k = 0; k < 14; k++) {
        const img = farSpr[k % 4],
          span = W + 400,
          x = Math.round(((hash(k, 3, 410) * span + f * (0.05 + hash(k, 4, 410) * 0.08)) % span) - 200 - V.x0),
          y = Math.round(hash(k, 5, 410) * H - V.y0);
        if (x < -120 || x > vw + 120 || y < -60 || y > vh + 60) continue;
        fg.drawImage(img, x - (img.width >> 1), y - (img.height >> 1));
      }
      fg.globalCompositeOperation = 'destination-in';
      fg.drawImage(skyMask, -V.x0, -V.y0);
      c.drawImage(farCv, V.x0, V.y0);
    }
    if (map.biome === 'cave')
      for (const [gx, gy, col, byWall] of glows) {
        if (gx < V.x0 - 60 || gx > V.x1 + 60 || gy < V.y0 - 60 || gy > V.y1 + 60) continue;
        const eh = map.id === 'echohollow' && col !== '255,240,200' && !byWall,
          R = eh ? 44 : 38,
          k = 0.75 + 0.25 * Math.sin(f * 0.04 + gx * 0.13),
          gr = c.createRadialGradient(gx, gy, 2, gx, gy, R);
        gr.addColorStop(0, `rgba(${col},${(eh ? 0.42 : 0.32) * k})`);
        gr.addColorStop(1, `rgba(${col},0)`); // (Echo Hollow, blind rounds 3-4: Gemini's crystals in the open cave, the pillar's included, pool a stronger, wider violet light on the floor and faces round them; the ones by the outer walls keep theirs)
        c.fillStyle = gr;
        c.fillRect(gx - R, gy - R, R * 2, R * 2);
      }
    if (map.biome === 'underwater') {
      c.save();
      c.globalAlpha = 0.08;
      c.fillStyle = '#bfefff';
      for (let i = 0; i < 6; i++) {
        const x = ((f * 0.3 + i * 97) % (W + 80)) - 40;
        if (map.indoor) {
          if (x > -6 && x < map.w * T) c.fillRect(x, 0, 6, map.h * T);
        } else c.fillRect(x, V.y0, 6, V.y1 - V.y0);
      }
      c.restore();
    } // (indoors the shafts stay in the room: they used to stripe the black outside it)
  };
  const sky = (c, f, V) => {
    if (map.indoor) return;
    weather(c, f, V);
    if (map.biome === 'cave' || map.biome === 'underwater') return;
    c.save();
    for (let k = 0; k < 5; k++) {
      const span = W + 700,
        cx = ((hash(k, 1, 111) * span + f * (0.16 + k * 0.03)) % span) - 350,
        cy = hash(k, 2, 111) * (H + 200) - 100;
      if (cx + 160 < V.x0 || cx - 160 > V.x1) continue;
      c.fillStyle = 'rgba(30,48,8,0.035)'; /* (blind A/B round 1: faint, warm; no cool blotches) */
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.ellipse(cx + (i - 1.5) * 34, cy + Math.sin(i * 2.1 + k) * 10, 46 + hash(k, i, 112) * 30, 22 + hash(k, i, 113) * 10, 0, 0, TAU);
        c.fill();
      }
    }
    const gr = c.createLinearGradient(V.x0, V.y0, V.x1, V.y1);
    gr.addColorStop(0, 'rgba(255,214,130,0.07)');
    gr.addColorStop(0.55, 'rgba(255,230,170,0)');
    gr.addColorStop(1, 'rgba(30,50,40,0.04)'); /* (reference B: warm golden light) */
    c.fillStyle = gr;
    c.fillRect(V.x0, V.y0, V.x1 - V.x0, V.y1 - V.y0);
    {
      const vg = c.createRadialGradient(
        (V.x0 + V.x1) / 2 - (V.x1 - V.x0) * 0.12,
        (V.y0 + V.y1) / 2 - (V.y1 - V.y0) * 0.15,
        (V.y1 - V.y0) * 0.25,
        (V.x0 + V.x1) / 2,
        (V.y0 + V.y1) / 2,
        (V.x1 - V.x0) * 0.68,
      );
      vg.addColorStop(0, 'rgba(255,236,170,0.03)');
      vg.addColorStop(1, 'rgba(16,20,8,0.16)');
      /* (blind A/B round 2: darker corners) */ c.fillStyle = vg;
      c.fillRect(V.x0, V.y0, V.x1 - V.x0, V.y1 - V.y0);
    } /* (reference B: a soft vignette) */
    if (map.id === 'sparkfield') {
      /* (Sparkfield: a storm overhead: a warm dim light, heavy clouds rolling over the north edge, lightning) */
      c.globalCompositeOperation = 'multiply';
      c.fillStyle = 'rgb(226,226,222)';
      c.fillRect(V.x0, V.y0, V.x1 - V.x0, V.y1 - V.y0);
      c.globalCompositeOperation = 'source-over';
      const flash = f % 420 < 6 || (f % 420 > 10 && f % 420 < 13);
      // the light: the sun breaking through over the upper left, dark corners, then everything that glows, added on top
      {
        const vw = V.x1 - V.x0,
          vh = V.y1 - V.y0,
          g0 = c.createRadialGradient(V.x0 + vw * 0.3, V.y0 + vh * 0.25, vh * 0.1, V.x0 + vw * 0.45, V.y0 + vh * 0.5, vw * 0.7);
        g0.addColorStop(0, 'rgba(255,226,150,0.12)');
        g0.addColorStop(0.55, 'rgba(0,0,0,0)');
        g0.addColorStop(1, 'rgba(8,12,4,0.38)');
        c.fillStyle = g0;
        c.fillRect(V.x0, V.y0, vw, vh);
      }
      c.globalCompositeOperation = 'lighter';
      for (const o of map.objects || []) {
        const glow = {
          streetlamp: [0, -49, 18, '255,214,120', 0.22],
          coiljar: [0, -46, 20, '255,220,90', 0.18],
          sparknest: [0, -22, 18, '255,220,90', 0.25],
          sparkfire: [0, -8, 18, '255,200,80', 0.35],
        }[o.kind];
        if (!glow) continue;
        const gx = (o.x + (o.w || 1) / 2) * T + glow[0],
          gy = (o.y + (o.h || 1)) * T - 2 + glow[1],
          k = 0.75 + 0.25 * Math.sin(f * 0.11 + o.x),
          g2 = c.createRadialGradient(gx, gy, 2, gx, gy, glow[2]);
        g2.addColorStop(0, `rgba(${glow[3]},${glow[4] * k})`);
        g2.addColorStop(1, `rgba(${glow[3]},0)`);
        c.fillStyle = g2;
        c.fillRect(gx - glow[2], gy - glow[2], glow[2] * 2, glow[2] * 2);
      }
      for (let i = 0; i < 26; i++) {
        const t = ((f * 0.4 + i * 37) % 200) / 200,
          sx = (hash(i, 1, 1120) * W + Math.sin(f * 0.02 + i) * 10) | 0,
          sy = (hash(i, 2, 1120) * H - t * 30) | 0,
          a = Math.sin(t * Math.PI);
        c.fillStyle = i % 3 ? `rgba(255,236,120,${0.8 * a})` : `rgba(150,230,255,${0.8 * a})`;
        c.fillRect(sx, sy, 1, 1);
        if (a > 0.7) c.fillRect(sx - 1, sy, 3, 1);
      } // sparks drifting in the air
      for (const [sx, sy, arc] of sparkAt) {
        const t = (f + sx * 7 + sy * 3) % 90;
        if (t > 8) continue;
        c.fillStyle = arc ? 'rgba(170,240,255,0.95)' : 'rgba(255,246,170,0.95)';
        c.fillRect(sx - 1, sy - 3 - t, 2, 2);
        c.fillRect(sx + 2, sy - 1 - t * 0.6, 1, 1);
      }
      c.globalCompositeOperation = 'source-over';
      // storm clouds rolling over the north edge: soft dark billows, lit gold from below where the sun breaks through
      // (the sky itself is painted into the ground: the '~' tiles)
      for (const [x1, y1, x2, y2] of map.wires || []) {
        c.strokeStyle = 'rgba(30,26,24,0.9)';
        c.lineWidth = 1.2;
        c.beginPath();
        c.moveTo(x1, y1);
        c.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + Math.abs(x2 - x1) * 0.12, x2, y2);
        c.stroke();
      } // overhead wires, sagging
      if (flash) {
        c.fillStyle = 'rgba(255,250,220,0.18)';
        c.fillRect(V.x0, V.y0, V.x1 - V.x0, V.y1 - V.y0);
        const bx = 80 + hash(Math.floor(f / 420), 1, 1091) * (W - 160);
        c.strokeStyle = 'rgba(255,250,210,0.95)';
        c.lineWidth = 2;
        c.beginPath();
        let px = bx,
          py = 0;
        c.moveTo(px, py);
        for (let i = 0; i < 6; i++) {
          px += (hash(i, Math.floor(f / 420), 1092) - 0.5) * 20;
          py += 9;
          c.lineTo(px, py);
        }
        c.stroke();
      }
    }
    if (map.id === 'duskhollow') {
      /* (Duskhollow, Gemini's blind Dark design: night under a full moon: a cool blue-teal dark, then the moonlight through the gap, warm lamps and windows, fireflies, mist on the river) */
      const vw = V.x1 - V.x0,
        vh = V.y1 - V.y0;
      c.globalCompositeOperation = 'multiply';
      c.fillStyle = 'rgb(172,204,214)';
      c.fillRect(V.x0, V.y0, vw, vh);
      {
        const g0 = c.createRadialGradient(17.2 * T, 9 * T, vh * 0.2, 17.2 * T, 9 * T, vw * 0.62);
        g0.addColorStop(0, 'rgba(240,250,250,1)');
        g0.addColorStop(1, 'rgba(110,130,160,1)');
        c.fillStyle = g0;
        c.fillRect(V.x0, V.y0, vw, vh);
      }
      c.globalCompositeOperation = 'lighter';
      {
        const g1 = c.createRadialGradient(17.2 * T, -10, 4, 17.2 * T, 3 * T, 7 * T);
        g1.addColorStop(0, 'rgba(190,220,255,0.2)');
        g1.addColorStop(1, 'rgba(120,160,220,0)');
        c.fillStyle = g1;
        c.fillRect(10 * T, -20, 15 * T, 11 * T);
        const mx = 17.2 * T,
          my = 6,
          g4 = c.createRadialGradient(mx, my, 6, mx, my, 46);
        g4.addColorStop(0, 'rgba(230,245,255,0.25)');
        g4.addColorStop(1, 'rgba(200,230,255,0)');
        c.fillStyle = g4;
        c.fillRect(mx - 46, my - 46, 92, 92);
      } // the moonlight pouring through the gap, the moon's glow over it
      const glowAt = (gx, gy, r, col, a) => {
        const g2 = c.createRadialGradient(gx, gy, 2, gx, gy, r);
        g2.addColorStop(0, `rgba(${col},${a})`);
        g2.addColorStop(1, `rgba(${col},0)`);
        c.fillStyle = g2;
        c.fillRect(gx - r, gy - r, r * 2, r * 2);
      };
      for (const o of map.objects || []) {
        const fx = (o.x + (o.w || 1) / 2) * T,
          fy = (o.y + (o.h || 1)) * T - 2,
          k = 0.85 + 0.15 * Math.sin(f * 0.07 + o.x);
        if (o.kind === 'twinlamp') {
          glowAt(fx - 16, fy - 42, 30, '255,196,110', 0.26 * k);
          glowAt(fx + 16, fy - 42, 30, '255,196,110', 0.26 * k);
          glowAt(fx, fy - 4, 64, '255,166,84', 0.3 * k);
        } else if (o.kind === 'stonelantern') glowAt(fx, fy - 18, 22, '255,180,90', 0.16 * k);
        else if (o.kind === 'duskcottage') {
          for (const wx of [-22, 22]) glowAt(fx + wx, fy - 24, 24, '255,196,100', 0.3 * k);
          glowAt(fx, fy - 66, 16, '255,196,100', 0.25 * k);
        } else if (o.kind === 'shroomb') glowAt(fx, fy - 8, 18, '120,200,255', 0.3 * k);
        else if (o.kind === 'moonstatue') glowAt(fx, fy - 46, 34, '190,225,255', 0.16 * k);
      }
      for (const o of map.objects || []) {
        if (o.kind !== 'fireflies') continue;
        const cx = (o.x + 0.5) * T,
          cy = (o.y + 0.5) * T; // fireflies drifting and blinking
        for (let i = 0; i < 7; i++) {
          const ph = f * 0.012 + i * 2.1 + o.x,
            px = cx + Math.sin(ph * 1.3 + i) * 34 + Math.sin(ph * 0.5) * 10,
            py = cy + Math.cos(ph + i * 0.7) * 20,
            a = Math.max(0, Math.sin(f * 0.06 + i * 1.7 + o.y));
          if (a < 0.1) continue;
          glowAt(px, py, 6, '200,255,120', 0.35 * a);
          c.fillStyle = `rgba(230,255,150,${a})`;
          c.fillRect(Math.round(px), Math.round(py), 1, 1);
        }
      }
      c.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 10; i++) {
        // mist drifting along the river
        const t = ((f * 0.15 + i * 53) % 260) / 260,
          ry = 7 + ((i * 1.3) % 13),
          rx = [32.5, 32, 31.5, 31, 30.5, 30, 29.5, 29, 28.5, 28, 27.5, 27, 26.5, 26][Math.floor(ry) - 7] ?? 28,
          x = rx * T + Math.sin(f * 0.01 + i) * 12,
          y = ry * T + t * 20;
        const g3 = c.createRadialGradient(x, y, 2, x, y, 34);
        g3.addColorStop(0, `rgba(210,225,245,${0.16 * Math.sin(t * Math.PI)})`);
        g3.addColorStop(1, 'rgba(210,225,245,0)');
        c.fillStyle = g3;
        c.fillRect(x - 34, y - 34, 68, 68);
      }
    }
    if (map.id === 'wyrmscale') {
      /* (Wyrmscale, Gemini's blind Dragon design: a bright clear day, the sun low over the top left, its rays across the plateau, the braziers' glow, spray at the falls) */
      const vw = V.x1 - V.x0,
        vh = V.y1 - V.y0;
      c.globalCompositeOperation = 'lighter';
      const glowAt = (gx, gy, r, col, a) => {
        const g2 = c.createRadialGradient(gx, gy, 2, gx, gy, r);
        g2.addColorStop(0, `rgba(${col},${a})`);
        g2.addColorStop(1, `rgba(${col},0)`);
        c.fillStyle = g2;
        c.fillRect(gx - r, gy - r, r * 2, r * 2);
      };
      glowAt(5 * T, -1 * T, 9 * T, '255,244,200', 0.22);
      for (let k = 0; k < 5; k++) {
        const x0 = (2 + k * 2.6) * T,
          a = 0.035 + 0.015 * Math.sin(f * 0.02 + k * 1.7);
        c.fillStyle = `rgba(255,246,210,${a})`;
        c.beginPath();
        c.moveTo(x0, 0);
        c.lineTo(x0 + 18, 0);
        c.lineTo(x0 + 18 + 7 * T, 9 * T);
        c.lineTo(x0 + 7 * T - 10, 9 * T);
        c.closePath();
        c.fill();
      }
      for (const o of map.objects || []) {
        const fx = (o.x + (o.w || 1) / 2) * T,
          fy = (o.y + (o.h || 1)) * T - 2,
          k = 0.85 + 0.15 * Math.sin(f * 0.13 + o.x * 3);
        if (o.kind === 'wyrmbrazier') glowAt(fx, fy - 30, 30, '255,170,70', 0.24 * k);
      }
      for (const [fx, fy] of [
        [19.5, 5.2],
        [22.5, 19.6],
      ])
        for (let i = 0; i < 4; i++) {
          const t = ((f * 0.4 + i * 30) % 120) / 120;
          glowAt(fx * T + Math.sin(i * 2 + f * 0.01) * 18, fy * T - t * 14, 26, '235,250,255', 0.1 * Math.sin(t * Math.PI));
        } // spray rising off the falls
      c.globalCompositeOperation = 'source-over';
      {
        const g0 = c.createRadialGradient(V.x0 + vw * 0.25, V.y0, vh * 0.2, V.x0 + vw * 0.5, V.y0 + vh * 0.5, vw * 0.75);
        g0.addColorStop(0, 'rgba(0,0,0,0)');
        g0.addColorStop(1, 'rgba(20,30,10,0.14)');
        c.fillStyle = g0;
        c.fillRect(V.x0, V.y0, vw, vh);
      }
    }
    if (map.id === 'breakstone') {
      /* (Breakstone, Gemini's blind Fighting design: a warm autumn afternoon, the sun over the top left, its rays across the terraces, spray at the falls) */
      const vw = V.x1 - V.x0,
        vh = V.y1 - V.y0;
      c.globalCompositeOperation = 'lighter';
      const glowAt = (gx, gy, r, col, a) => {
        const g2 = c.createRadialGradient(gx, gy, 2, gx, gy, r);
        g2.addColorStop(0, `rgba(${col},${a})`);
        g2.addColorStop(1, `rgba(${col},0)`);
        c.fillStyle = g2;
        c.fillRect(gx - r, gy - r, r * 2, r * 2);
      };
      c.globalCompositeOperation = 'multiply';
      c.fillStyle = 'rgb(252,236,204)';
      c.fillRect(V.x0, V.y0, vw, vh);
      c.globalCompositeOperation = 'lighter'; // (blind round 2: a warmer golden grade)
      glowAt(6 * T, -1 * T, 10 * T, '255,230,170', 0.2);
      for (let k = 0; k < 5; k++) {
        const x0 = (1 + k * 2.8) * T,
          a = 0.035 + 0.015 * Math.sin(f * 0.02 + k * 1.7);
        c.fillStyle = `rgba(255,236,180,${a})`;
        c.beginPath();
        c.moveTo(x0, 0);
        c.lineTo(x0 + 20, 0);
        c.lineTo(x0 + 20 + 8 * T, 11 * T);
        c.lineTo(x0 + 8 * T - 10, 11 * T);
        c.closePath();
        c.fill();
      }
      for (const [fx, fy] of [
        [28.5, 10.2],
        [28, 19.8],
      ])
        for (let i = 0; i < 4; i++) {
          const t = ((f * 0.4 + i * 30) % 120) / 120;
          glowAt(fx * T + Math.sin(i * 2 + f * 0.01) * 18, fy * T - t * 14, 26, '235,250,255', 0.12 * Math.sin(t * Math.PI));
        } // spray rising off the falls
      c.globalCompositeOperation = 'source-over';
      {
        const g0 = c.createRadialGradient(V.x0 + vw * 0.25, V.y0, vh * 0.2, V.x0 + vw * 0.5, V.y0 + vh * 0.5, vw * 0.75);
        g0.addColorStop(0, 'rgba(0,0,0,0)');
        g0.addColorStop(1, 'rgba(40,24,8,0.16)');
        c.fillStyle = g0;
        c.fillRect(V.x0, V.y0, vw, vh);
      }
    }
    if (map.id === 'glimmerglade') {
      /* (Glimmer Glade, Gemini's blind Fairy design: a bright spring day, warm light down through the canopy, lanterns, crystals and the fountain's orb glowing, fairy lights, petals and motes drifting, sparkles on the stream) */
      const vw = V.x1 - V.x0,
        vh = V.y1 - V.y0;
      const glowAt = (gx, gy, r, col, a) => {
        const g2 = c.createRadialGradient(gx, gy, 2, gx, gy, r);
        g2.addColorStop(0, `rgba(${col},${a})`);
        g2.addColorStop(1, `rgba(${col},0)`);
        c.fillStyle = g2;
        c.fillRect(gx - r, gy - r, r * 2, r * 2);
      };
      c.globalCompositeOperation = 'soft-light';
      c.fillStyle = 'rgba(255,200,130,0.24)';
      c.fillRect(V.x0, V.y0, vw, vh);
      c.globalCompositeOperation = 'lighter';
      glowAt(17 * T, 6 * T, 13 * T, '255,246,200', 0.06);
      glowAt(26 * T, 10 * T, 8 * T, '255,240,190', 0.04); // the sun on the middle of the glade
      glowAt(4 * T, 0, 14 * T, '255,226,150', 0.12); // (blind round 4: the sun's glow from the top left, no shafts striping the crowns)
      for (let i = 0; i < 16; i++) {
        const t = ((f * 0.3 + i * 41) % 200) / 200,
          gx = hash(i, 7, 2123) * W,
          gy = (2 + hash(i, 8, 2123) * 15) * T - t * 20;
        glowAt(gx, gy, 7, '255,236,140', 0.35 * Math.sin(t * Math.PI));
      } // glowing motes
      for (const o of map.objects || []) {
        const fx = (o.x + (o.w || 1) / 2) * T,
          fy = (o.y + (o.h || 1)) * T - 2 + (o.dy || 0),
          k = 0.85 + 0.15 * Math.sin(f * 0.06 + o.x * 2);
        if (o.kind === 'glcrystal') glowAt(fx, fy - 16, 26, '160,255,200', 0.14 * k);
        else if (o.kind === 'gllamp') glowAt(fx + 4, fy - 28, 20, '255,210,120', 0.3 * k);
        else if (o.kind === 'gltrellis') glowAt(fx + 3, fy - 30, 20, '255,210,120', 0.3 * k);
        else if (o.kind === 'glarbor') glowAt(fx, fy - 32, 20, '255,210,120', 0.28 * k);
        else if (o.kind === 'glfountain') glowAt(fx, fy - 44, 22, '230,245,255', 0.08 * k);
      }
      for (let i = 0; i < 46; i++) {
        const t = ((f * 0.5 + i * 29) % 160) / 160,
          a = Math.sin(t * Math.PI),
          onW = i < 18,
          sx = onW ? (22.5 + hash(i, 3, 2120) * 6) * T : hash(i, 1, 2121) * W,
          sy = onW ? (15 + hash(i, 4, 2120) * 4.5) * T : hash(i, 2, 2121) * H - t * 26;
        c.fillStyle = onW ? `rgba(255,255,255,${0.95 * a})` : `rgba(255,240,150,${0.8 * a})`;
        c.fillRect(sx | 0, sy | 0, 1, 1);
        if (a > 0.6) {
          c.fillRect((sx | 0) - 1, sy | 0, 3, 1);
          c.fillRect(sx | 0, (sy | 0) - 1, 1, 3);
        }
      } // sparkles on the pond, golden motes in the air
      c.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 26; i++) {
        const t = ((f * 0.35 + i * 53) % 300) / 300,
          px = (hash(i, 5, 2122) * 1.2 - 0.1) * W + t * 60 + Math.sin(f * 0.03 + i) * 6,
          py = hash(i, 6, 2122) * H * 0.4 + t * H * 0.7; // pink petals drifting down
        c.fillStyle = i % 3 ? 'rgba(255,186,214,0.9)' : 'rgba(255,224,236,0.9)';
        c.fillRect(px | 0, py | 0, 2, 1);
        c.fillRect((px | 0) + (i & 1), (py | 0) + 1, 1, 1);
      }
      {
        const g0 = c.createRadialGradient(V.x0 + vw * 0.5, V.y0 + vh * 0.45, vh * 0.35, V.x0 + vw * 0.5, V.y0 + vh * 0.5, vw * 0.72);
        g0.addColorStop(0, 'rgba(0,0,0,0)');
        g0.addColorStop(1, 'rgba(16,44,12,0.5)');
        c.fillStyle = g0;
        c.fillRect(V.x0, V.y0, vw, vh);
      } // the shade of the ring of trees (blind round 2: deeper)
    }
    if (map.id === 'mirrormere') {
      /* (Mirrormere, Gemini's blind Psychic design: a soft pastel day, rose-lilac light from the top left, a haze over the corners, the crystals and lamps glowing, sparkles over the pond and drifting in the air) */
      const vw = V.x1 - V.x0,
        vh = V.y1 - V.y0;
      const glowAt = (gx, gy, r, col, a) => {
        const g2 = c.createRadialGradient(gx, gy, 2, gx, gy, r);
        g2.addColorStop(0, `rgba(${col},${a})`);
        g2.addColorStop(1, `rgba(${col},0)`);
        c.fillStyle = g2;
        c.fillRect(gx - r, gy - r, r * 2, r * 2);
      };
      c.globalCompositeOperation = 'soft-light';
      c.fillStyle = 'rgba(255,110,200,0.32)';
      c.fillRect(V.x0, V.y0, vw, vh); // (blind round 10: a warmer rose-magenta dusk grade)
      c.globalCompositeOperation = 'lighter';
      glowAt(3 * T, 1 * T, 12 * T, '255,200,246', 0.2);
      glowAt(2 * T, 15 * T, 7 * T, '230,200,255', 0.1); // the soft light from the top left, a lilac haze in the west
      for (const o of map.objects || []) {
        const fx = (o.x + (o.w || 1) / 2) * T,
          fy = (o.y + (o.h || 1)) * T - 2,
          k = 0.85 + 0.15 * Math.sin(f * 0.06 + o.x * 2);
        if (o.kind === 'mmcrystal') glowAt(fx, fy - 14, 26, '240,140,255', 0.14 * k);
        else if (o.kind === 'mmlamp') glowAt(fx + 6, fy - 34, 22, '255,170,250', 0.22 * k);
        else if (o.kind === 'mmobelisk') glowAt(fx, fy - 26, 26, '210,190,255', 0.18 * k);
      }
      glowAt(22.2 * T, 11.6 * T, 4 * T, '255,236,190', 0.08); // the rune circle's faint glow

      for (let i = 0; i < 40; i++) {
        const t = ((f * 0.5 + i * 29) % 160) / 160,
          a = Math.sin(t * Math.PI),
          onPond = i < 24,
          sx = onPond ? (hash(i, 1, 1990) < 0.4 ? 26.5 + hash(i, 3, 1990) * 4.5 : 26.5 + hash(i, 3, 1990) * 5) * T : hash(i, 1, 1991) * W,
          sy = onPond
            ? (hash(i, 1, 1990) < 0.4 ? 4.5 + hash(i, 4, 1990) * 4.5 : 12 + hash(i, 4, 1990) * 8) * T
            : hash(i, 2, 1991) * H - t * 30;
        c.fillStyle = `rgba(255,250,255,${0.9 * a})`;
        c.fillRect(sx | 0, sy | 0, 1, 1);
        if (a > 0.6) {
          c.fillRect((sx | 0) - 1, sy | 0, 3, 1);
          c.fillRect(sx | 0, (sy | 0) - 1, 1, 3);
        }
      } // sparkles on the water and in the air
      c.globalCompositeOperation = 'source-over';
      {
        const g0 = c.createRadialGradient(V.x0 + vw * 0.45, V.y0 + vh * 0.5, vh * 0.35, V.x0 + vw * 0.5, V.y0 + vh * 0.5, vw * 0.72);
        g0.addColorStop(0, 'rgba(0,0,0,0)');
        g0.addColorStop(1, 'rgba(90,40,140,0.3)');
        c.fillStyle = g0;
        c.fillRect(V.x0, V.y0, vw, vh);
      } // (blind round 3: deeper violet corners)
    }
    if (map.id === 'sourmire') {
      /* (Sourmire, Gemini's blind Poison design: a dim green-violet gloom, a sickly sun through the canopy at the top, the pools and mushrooms glowing, lamps, spores drifting, mist over the water) */
      const vw = V.x1 - V.x0,
        vh = V.y1 - V.y0;
      c.globalCompositeOperation = 'multiply';
      c.fillStyle = 'rgb(242,244,242)';
      c.fillRect(V.x0, V.y0, vw, vh);
      {
        const g0 = c.createRadialGradient(17 * T, 9 * T, vh * 0.3, 17 * T, 9 * T, vw * 0.62);
        g0.addColorStop(0, 'rgba(255,255,255,1)');
        g0.addColorStop(1, 'rgba(186,190,192,1)');
        c.fillStyle = g0;
        c.fillRect(V.x0, V.y0, vw, vh);
      }
      c.globalCompositeOperation = 'lighter';
      const glowAt = (gx, gy, r, col, a) => {
        const g2 = c.createRadialGradient(gx, gy, 2, gx, gy, r);
        g2.addColorStop(0, `rgba(${col},${a})`);
        g2.addColorStop(1, `rgba(${col},0)`);
        c.fillStyle = g2;
        c.fillRect(gx - r, gy - r, r * 2, r * 2);
      };
      glowAt(17.5 * T, -2 * T, 8 * T, '230,240,120', 0.16); // the sun through the canopy over the north reeds, in shafts
      for (let k = 0; k < 4; k++) {
        const x0 = (14 + k * 2.2) * T,
          a = 0.05 + 0.025 * Math.sin(f * 0.02 + k * 1.7);
        c.fillStyle = `rgba(240,250,150,${a})`;
        c.beginPath();
        c.moveTo(x0, 0);
        c.lineTo(x0 + 14, 0);
        c.lineTo(x0 - 30 + 14, 7 * T);
        c.lineTo(x0 - 30 - 6, 7 * T);
        c.closePath();
        c.fill();
      }
      glowAt(30 * T, 7 * T, 4 * T, '60,255,120', 0.06);
      glowAt(25 * T, 14.5 * T, 4 * T, '60,255,120', 0.08);
      glowAt(6 * T, 16 * T, 5 * T, '200,60,255', 0.07);
      glowAt(14.5 * T, 9 * T, 3 * T, '150,80,255', 0.05);
      glowAt(17.5 * T, 13 * T, 3.5 * T, '120,140,255', 0.1); // the pools' own glow
      for (const o of map.objects || []) {
        const fx = (o.x + (o.w || 1) / 2) * T,
          fy = (o.y + (o.h || 1)) * T - 2,
          k = 0.85 + 0.15 * Math.sin(f * 0.07 + o.x);
        if (o.kind === 'boglamp') glowAt(fx + 6, fy - 26, 44, '255,200,100', 0.2 * k);
        else if (o.kind === 'bigshroomp') glowAt(fx, fy - 36, 46, '200,110,255', 0.14 * k);
        else if (o.kind === 'bigshroomt') glowAt(fx, fy - 36, 46, '100,255,230', 0.16 * k);
        else if (o.kind === 'cauldron') glowAt(fx, fy - 18, 40, '120,255,110', 0.18 * k);
      }
      for (let i = 0; i < 30; i++) {
        const t = ((f * 0.3 + i * 41) % 240) / 240,
          sx = (hash(i, 1, 1570) * W + Math.sin(f * 0.015 + i) * 14) | 0,
          sy = (hash(i, 2, 1570) * H - t * 40) | 0,
          a = Math.sin(t * Math.PI); // spores drifting up
        c.fillStyle = i % 3 ? `rgba(190,255,140,${0.7 * a})` : `rgba(220,160,255,${0.7 * a})`;
        c.fillRect(sx, sy, 1, 1);
        if (a > 0.75) c.fillRect(sx - 1, sy, 3, 1);
      }
      c.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 9; i++) {
        const t = ((f * 0.12 + i * 61) % 300) / 300,
          x = [5, 14, 18, 27, 30, 7, 22, 12, 29][i] * T + Math.sin(f * 0.008 + i) * 20,
          y = [15, 9, 16, 14, 7, 11, 18, 4, 11][i] * T - t * 12; // mist low over the water
        const g3 = c.createRadialGradient(x, y, 2, x, y, 48);
        g3.addColorStop(0, `rgba(200,220,210,${0.035 * Math.sin(t * Math.PI)})`);
        g3.addColorStop(1, 'rgba(200,220,210,0)');
        c.fillStyle = g3;
        c.fillRect(x - 48, y - 48, 96, 96);
      }
    }
    c.restore();
  };
  function weather(c, f, V) {
    const w = map.weather,
      vw = V.x1 - V.x0,
      vh = V.y1 - V.y0;
    if (map.biome === 'underwater') {
      c.fillStyle = 'rgba(20,70,130,0.28)';
      if (map.indoor) c.fillRect(0, 0, map.w * T, map.h * T);
      else c.fillRect(V.x0, V.y0, vw, vh);
      c.fillStyle = 'rgba(220,245,255,0.7)';
      for (let i = 0; i < 26; i++) {
        const x = V.x0 + hash(i, 1, 130) * vw,
          y = V.y1 - ((f * (0.4 + hash(i, 2, 130) * 0.5) + hash(i, 3, 130) * vh) % vh);
        c.fillRect(Math.round(x + Math.sin(f * 0.05 + i) * 2), Math.round(y), 2, 2);
      }
    }
    if (map.biome === 'cave') {
      const g0 = c.createRadialGradient((V.x0 + V.x1) / 2, (V.y0 + V.y1) / 2, vh * 0.25, (V.x0 + V.x1) / 2, (V.y0 + V.y1) / 2, vw * 0.65);
      g0.addColorStop(0, 'rgba(0,0,0,0)');
      g0.addColorStop(1, 'rgba(8,4,0,0.6)');
      c.fillStyle = g0;
      c.fillRect(V.x0, V.y0, vw, vh);
    }
    if (w === 'rain') {
      c.fillStyle = 'rgba(30,50,80,0.18)';
      c.fillRect(V.x0, V.y0, vw, vh);
      c.strokeStyle = 'rgba(200,220,255,0.55)';
      c.lineWidth = 1;
      c.beginPath();
      for (let i = 0; i < 90; i++) {
        const x = V.x0 + ((hash(i, 1, 140) * vw + f * 1.2) % vw),
          y = V.y0 + ((hash(i, 2, 140) * vh + f * 5) % vh);
        c.moveTo(x, y);
        c.lineTo(x - 2, y + 7);
      }
      c.stroke();
    }
    if (w === 'snow') {
      c.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 70; i++) {
        const x = V.x0 + ((hash(i, 1, 150) * vw + Math.sin(f * 0.02 + i) * 8 + f * 0.3) % vw),
          y = V.y0 + ((hash(i, 2, 150) * vh + f * (0.5 + hash(i, 3, 150) * 0.6)) % vh);
        c.fillRect(Math.round(x), Math.round(y), hash(i, 4, 150) < 0.3 ? 2 : 1, hash(i, 4, 150) < 0.3 ? 2 : 1);
      }
    }
    if (w === 'ash') {
      c.fillStyle = 'rgba(60,40,30,0.12)';
      c.fillRect(V.x0, V.y0, vw, vh);
      c.fillStyle = 'rgba(70,64,60,0.8)';
      for (let i = 0; i < 50; i++) {
        const x = V.x0 + ((hash(i, 1, 160) * vw + Math.sin(f * 0.03 + i) * 6) % vw),
          y = V.y0 + ((hash(i, 2, 160) * vh + f * 0.35) % vh);
        c.fillRect(Math.round(x), Math.round(y), 1, 1);
      }
    }
    if (w === 'fog') {
      for (let i = 0; i < 9; i++) {
        const x = V.x0 + ((hash(i, 1, 180) * (vw + 200) + f * (0.15 + hash(i, 2, 180) * 0.2)) % (vw + 200)) - 100,
          y = V.y0 + hash(i, 3, 180) * vh;
        const g1 = c.createRadialGradient(x, y, 4, x, y, 90);
        g1.addColorStop(0, 'rgba(240,244,250,0.32)');
        g1.addColorStop(1, 'rgba(240,244,250,0)');
        c.fillStyle = g1;
        c.fillRect(x - 90, y - 90, 180, 180);
      }
      c.fillStyle = 'rgba(230,236,244,0.12)';
      c.fillRect(V.x0, V.y0, vw, vh);
    }
    if (w === 'sand') {
      c.fillStyle = 'rgba(214,170,100,0.22)';
      c.fillRect(V.x0, V.y0, vw, vh);
      c.fillStyle = 'rgba(240,210,150,0.6)';
      for (let i = 0; i < 70; i++) {
        const x = V.x0 + ((hash(i, 1, 170) * vw + f * 3.2) % vw),
          y = V.y0 + ((hash(i, 2, 170) * vh + Math.sin(f * 0.04 + i) * 4 + f * 0.4) % vh);
        c.fillRect(Math.round(x), Math.round(y), 3, 1);
      }
    }
  }
  return { ground, items, under: underAll, sky, W, H };
}

// ---------------------------------------------------------------- inside a house
// gym and hall floors by name (map.floor): grout, tile, tile
// walls by name (map.wall): a pixel, the top line, the skirting board
const WALLSTYLE = {
  paper: { px: (X, Y, x) => (X % 6 === 0 ? [222, 208, 180] : [236, 224, 198]), top: [184, 166, 134], board: [WOOD[0], WOOD[1], WOOD[3]] },
  stripe: { px: (X) => (X % 8 < 4 ? [214, 226, 236] : [232, 240, 246]), top: [160, 176, 196], board: [WOOD[0], WOOD[1], WOOD[3]] },
  wood: { px: (X, Y) => (X % 8 === 0 ? WOOD[1] : Y % 16 === 0 ? WOOD[1] : WOOD[2]), top: WOOD[0], board: [WOOD[0], [60, 40, 24], WOOD[3]] },
  stone: {
    px: (X, Y) => (Y % 6 === 5 || (X + (Math.floor(Y / 6) % 2) * 6) % 12 === 0 ? STONE[0] : STONE[1]),
    top: [70, 66, 64],
    board: [STONE[0], STONE[1], STONE[2]],
  },
  marble: {
    px: (X, Y) => (smooth(X, Y, 6, 44) > 0.62 ? [214, 210, 222] : [240, 238, 246]),
    top: [180, 160, 110],
    board: [
      [150, 120, 60],
      [200, 168, 90],
      [240, 210, 120],
    ],
  },
  dark: {
    px: (X, Y) => (X % 10 === 0 ? [40, 30, 52] : [58, 46, 74]),
    top: [24, 18, 32],
    board: [
      [20, 14, 26],
      [50, 36, 60],
      [110, 80, 130],
    ],
  },
};
const FLOORS = {
  dark: [
    [30, 22, 40],
    [62, 48, 78],
    [72, 56, 90],
  ],
  marble: [
    [190, 184, 196],
    [236, 232, 242],
    [246, 244, 250],
  ],
  red: [
    [110, 30, 34],
    [170, 50, 54],
    [186, 60, 62],
  ],
  stone: [
    [110, 108, 104],
    [176, 172, 164],
    [190, 186, 178],
  ],
  sky: [
    [120, 150, 190],
    [196, 216, 240],
    [210, 228, 248],
  ],
  leaf: [
    [70, 110, 60],
    [140, 184, 110],
    [156, 198, 124],
  ],
  water: [
    [50, 90, 150],
    [110, 160, 210],
    [126, 176, 224],
  ],
  fire: [
    [110, 50, 34],
    [190, 96, 60],
    [206, 112, 72],
  ],
  steel: [
    [90, 96, 110],
    [160, 168, 184],
    [176, 184, 198],
  ],
  psychic: [
    [110, 60, 120],
    [196, 150, 210],
    [210, 168, 222],
  ],
  ice: [
    [120, 160, 190],
    [210, 232, 246],
    [226, 242, 252],
  ],
  ground: [
    [120, 90, 60],
    [196, 160, 116],
    [210, 176, 130],
  ],
  center: [
    [200, 196, 190],
    [244, 242, 238],
    [234, 230, 226],
  ],
};
function paintIndoor(map, set) {
  for (let ty = 0; ty < map.h; ty++)
    for (let tx = 0; tx < map.w; tx++) {
      const ch = map.at(tx, ty);
      if (map.id === 'fenmoor_gym' || map.id === 'fenmoor_gym_canopy') {
        paintFenGym(map, set, tx, ty, ch);
        continue;
      } // (Fenmoor Gym, the Gemini replica)
      if (map.pools) {
        paintSaltGym(map, set, tx, ty, ch);
        continue;
      } // (Saltreach Gym, the Gemini replica)
      if (map.id === 'thornwick_gym' || map.id === 'thornwick_gym_b1') {
        paintSandGym(map, set, tx, ty, ch);
        continue;
      } // (Thornwick Gym, the Gemini replica)
      if (map.id === 'emberfall_gym') {
        paintForgeGym(map, set, tx, ty, ch);
        continue;
      } // (Emberfall Gym, the Gemini replica)
      if (map.room && (ch === 'W' || ch === '_' || ch === 'D')) {
        paintRoom(map, set, tx, ty, ch);
        continue;
      } // (the healing house, the store and your home: the Gemini replicas)
      if (map.id === 'ironvale_gym' && !'<>'.includes(ch)) {
        paintFactoryGym(map, set, tx, ty, ch);
        continue;
      } // (Ironvale Gym, the Gemini replica; its belts as everyone's)
      if ('<>^v*'.includes(ch)) {
        paintPusher(map, set, tx, ty, ch);
        continue;
      }
      if (map.floor === 'sky' && (map.wall === 'marble' || map.wall === 'roof')) {
        paintGemGym(map, set, tx, ty, ch);
        continue;
      } // (Corriden Gym, the Gemini replica)
      if (map.floor === 'sky' && (ch === 'V' || ch === '_' || ch === 'D')) {
        paintSkyHall(map, set, tx, ty, ch);
        continue;
      } // (Corriden Gym, 2026-11-28: cloud islands over open sky)
      if (ch === '%') {
        for (let y = 0; y < T; y++)
          for (let x = 0; x < T; x++) {
            const X = tx * T + x,
              Y = ty * T + y; // a trap: a brown vine bridge (leaf floor) or swirling sand
            if (map.floor === 'leaf') set(X, Y, y % 4 === 3 ? [70, 44, 24] : (x + y * 3) % 7 === 0 ? [96, 64, 36] : [138, 98, 58]);
            else {
              const a = Math.atan2(y - 7.5, x - 7.5) + Math.hypot(x - 7.5, y - 7.5) * 0.55;
              set(X, Y, Math.sin(a * 2) > 0.3 ? [176, 134, 82] : Math.hypot(x - 7.5, y - 7.5) < 2 ? [110, 80, 46] : [206, 166, 110]);
            }
          }
        continue;
      }
      if (ch === '!') {
        for (let y = 0; y < T; y++)
          for (let x = 0; x < T; x++)
            set(
              tx * T + x,
              ty * T + y,
              x === 0 || y === 0 || x === T - 1 || y === T - 1 ? [40, 30, 28] : x % 3 === 0 || y % 4 === 0 ? [70, 56, 50] : [24, 16, 14],
            );
        continue;
      } // a fire-vent grate
      for (let y = 0; y < T; y++)
        for (let x = 0; x < T; x++) {
          const X = tx * T + x,
            Y = ty * T + y;
          if (
            ch === 'W' &&
            map.floor === 'ice' &&
            ty > 1 &&
            [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1],
            ].every(([a, b]) => map.at(tx + a, ty + b) !== 'W')
          ) {
            // (a lone wall tile on the rink is one of its brakes: a rough grey stone on the ice, as the Gym Guide calls them. It used to
            //  be drawn as a piece of the back wall, window or picture and all: the blind visual review, 2026-12-06)
            const FL = FLOORS.ice,
              r = Math.hypot((x - 7.5) / 7.7, (y - 8.5) / 6.7),
              n = hash(X >> 1, Y >> 1, 1802),
              lip = 5 + Math.floor(hash(x >> 2, tx + ty, 1803) * 3);
            let c = X % 16 === 0 || Y % 16 === 0 ? FL[0] : FL[1 + (hash(X >> 3, Y >> 3, 15) < 0.5 ? 0 : 1)];
            if (r <= 1)
              c =
                r > 0.86
                  ? [50, 58, 76]
                  : y < lip
                    ? n < 0.3
                      ? [182, 192, 206]
                      : [156, 166, 184]
                    : y === lip
                      ? [132, 142, 162]
                      : n < 0.22
                        ? [88, 98, 120]
                        : n > 0.9
                          ? [128, 138, 158]
                          : [108, 118, 140];
            else if (y > 11 && r < 1.22) c = mix(c, [40, 60, 90], 0.3); // (its shadow on the ice)
            set(X, Y, c);
            continue;
          }
          if (ch === 'W') {
            // the walls in the room's style, a skirting board, and decorations on the lowest row (windows, pictures, clocks)
            const below = map.at(tx, ty + 1) !== 'W',
              WS = WALLSTYLE[map.wall || (map.floor && FLOORS[map.floor] && map.floor !== 'center' ? 'stone' : 'paper')] || WALLSTYLE.paper;
            let c = WS.px(X, Y, x, y);
            if (ty === 0 && y < 3) c = WS.top;
            if (below && y >= T - 5) c = y === T - 5 ? WS.board[2] : y === T - 1 ? WS.board[0] : WS.board[1];
            const deco = below && ty > 0 ? Math.floor(hash(tx, ty, map.w * 7 + map.h) * 6) : -1;
            if (deco === 0 && y < T - 6 && x > 2 && x < 13) {
              c = y < 2 || x < 4 || x > 11 ? WOOD[0] : y < 6 ? [150, 200, 240] : [110, 160, 210];
              if ((x === 4 || x === 11) && y > 1) c = [200, 80, 90];
              if (y === 6 || x === 7 || x === 8) c = WOOD[1];
            } // a window with curtains
            if (deco === 1 && y > 1 && y < 9 && x > 3 && x < 12)
              c =
                x === 4 || x === 11 || y === 2 || y === 8
                  ? [150, 110, 40]
                  : [
                      [90, 150, 90],
                      [110, 160, 210],
                      [230, 180, 90],
                    ][(tx + ty) % 3]; // a picture
            if (deco === 2 && Math.hypot(x - 7.5, y - 5) < 4)
              c = Math.hypot(x - 7.5, y - 5) > 3 ? WOOD[0] : (x === 7 && y < 5) || (y === 5 && x > 7 && x < 10) ? C.ink : [244, 240, 226]; // a clock
            if (deco === 3 && map.banner && y < 10 && x > 4 && x < 11) c = y === 9 && x & 1 ? WS.top : map.banner; // a banner in the room's colour
            set(X, Y, c);
            continue;
          } else if (ch === 'w') {
            // water in a room (a hall's channel, a pool)
            const n = smooth(X, Y, 10, 33);
            set(X, Y, map.at(tx, ty - 1) !== 'w' && y < 2 ? [210, 236, 250] : n < 0.45 ? C.water[2] : C.water[1]);
          } else {
            const plank = Math.floor(Y / 4),
              seam = Y % 4 === 3 || (X + plank * 11) % 24 === 0,
              FL = FLOORS[map.floor];
            let c = FL
              ? X % 16 === 0 || Y % 16 === 0
                ? FL[0]
                : FL[1 + (hash(X >> 3, Y >> 3, 15) < 0.5 ? 0 : 1)]
              : seam
                ? WOOD[1]
                : WOOD[hash(X >> 2, plank, 14) < 0.5 ? 2 : 3];
            if (map.at(tx, ty - 1) === 'W' && y < 4) c = mix(c, [40, 24, 12], 0.35 - y * 0.08); // the wall's shadow on the floor
            set(X, Y, c);
          }
        }
    }
}
// Corriden Gym: open sky far below (a blue fall-off with drifting cloud banks), cloud islands with a lit puffy rim, and under
// each island's south edge its thick underside and a shadow, so the islands read as floating high above the sky
// ---- Corriden Gym, a replica of Gemini's Gym 1 (research/advstyle/pieces/gym_1_corriden): a marble tower round deep blue sky,
// puffy cloud rooms with scalloped edges and pale blue shading, white marble stairs between cloud tiers; the roof floor ('roof')
// is open sky with little clouds. Fans, vents, lanes and weathervanes are drawn live by web/adventure/ow.js (drawFans).
function paintGemGym(map, set, tx, ty, ch) {
  const roof = map.wall === 'roof',
    Wpx = map.w * T,
    Hpx = map.h * T;
  const cl = (x, y) => {
    const c = map.at(x, y);
    return c === '_' || c === 'D' || c === '=';
  };
  const sky = (X, Y) => {
    if (roof) {
      let c = mix([60, 142, 230], [104, 178, 242], Y / Hpx);
      const n = smooth(X, Y * 2.2, 46, 2101) * 0.7 + smooth(X, Y * 2.2, 14, 2111) * 0.3;
      if (n > 0.8) c = mix(c, [244, 248, 253], Math.min(1, (n - 0.8) * 14));
      else if (n > 0.77) c = mix(c, [196, 218, 242], 0.6);
      return c;
    } // (little clouds drifting far below)
    const f = X / Wpx;
    let c = mix([70, 132, 220], [40, 92, 186], Y / Hpx);
    for (const [a, b] of [
      [0.36, 0.39],
      [0.61, 0.64],
    ]) {
      if (f >= a && f < b) c = mix([24, 48, 104], [34, 64, 132], (f - a) / (b - a));
      else if (f >= a - 0.012 && f < a) c = mix(c, [20, 40, 90], 0.35);
    }
    if (f >= 0.39 && f < 0.61) c = mix(c, [26, 56, 128], 0.45); // (the tower's dark core between the two inner columns)
    return c;
  };
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const X = tx * T + x,
        Y = ty * T + y;
      if (ch === 'W') {
        // marble panels with blue frames, a cornice above the sky
        const n = smooth(X, Y, 10, 2102),
          vein = Math.abs(smooth(X * 0.7, Y * 1.3, 7, 2103) - 0.5) < 0.025;
        let c = vein ? [198, 202, 214] : mix([232, 234, 241], [247, 248, 252], n);
        const side = map.at(tx, ty + 1) === 'W' && (map.at(tx - 1, ty) !== 'W' || map.at(tx + 1, ty) !== 'W' || tx < 2 || tx > map.w - 3);
        const px = X % 48,
          py = Y % 40;
        if (!side && (px < 2 || py < 2)) c = [112, 160, 214];
        else if (!side && (px < 4 || py < 4)) c = [184, 210, 236];
        if (side) {
          const ay = Y % 72,
            ax = X % 32;
          const inArch = ax > 6 && ax < 26 && ay > 10 && ay < 64 && !(ay < 20 && Math.hypot(ax - 16, ay - 20) > 10);
          if (inArch) c = ay > 58 ? [150, 186, 226] : mix([170, 204, 240], [126, 172, 228], ay / 64);
          else if (ax === 6 || ax === 25) c = [96, 146, 206];
        }
        if (map.at(tx, ty + 1) !== 'W' && map.at(tx, ty + 1) != null) {
          if (y >= 12) c = y === 15 ? [80, 96, 130] : [206, 214, 228];
          else if (y >= 10) c = [236, 240, 248];
        }
        set(X, Y, c);
        continue;
      }
      if (ch === '=') {
        // white marble stairs: steps across the way you climb, rails at the sides
        const vert = cl(tx, ty - 1) || cl(tx, ty + 1) || map.at(tx, ty - 1) === '=' || map.at(tx, ty + 1) === '=',
          u = vert ? y : x,
          v = vert ? x : y;
        const lenSide = vert
          ? (map.at(tx - 1, ty) !== '=' && v < 3) || (map.at(tx + 1, ty) !== '=' && v > T - 4)
          : (map.at(tx, ty - 1) !== '=' && v < 3) || (map.at(tx, ty + 1) !== '=' && v > T - 4);
        set(
          X,
          Y,
          lenSide
            ? v === 0 || v === T - 1
              ? [120, 130, 150]
              : [214, 220, 232]
            : u % 5 === 4
              ? [176, 184, 202]
              : u % 5 === 3
                ? [216, 222, 234]
                : [248, 249, 252],
        );
        continue;
      }
      if (ch === 'V' || !cl(tx, ty)) {
        // open sky, with the cloud above's puffy underside
        let up = 0;
        for (let k = 1; k <= 20; k++) {
          const yy = Y - k;
          if (yy < 0) break;
          if (cl(Math.floor(X / T), Math.floor(yy / T)) && map.at(Math.floor(X / T), Math.floor(yy / T)) !== '=') {
            up = k;
            break;
          }
        }
        const bump = Math.round(Math.abs(Math.sin(X * 0.2)) * 4 + Math.sin(X * 0.07 + ty) * 1.5);
        let c = sky(X, Y);
        if (up && up <= 5 + bump) c = up <= 2 ? [206, 222, 242] : [176, 198, 232];
        else if (up && up <= 8 + bump) c = [148, 172, 218];
        else if (up && up <= 18) c = mix(c, [16, 34, 80], 0.3 * (1 - (up - 8) / 10));
        set(X, Y, c);
        continue;
      }
      // a cloud room's top: the distance to open sky (round at the corners), big puffy bumps on the edge, pale blue shading in
      // from the edge, the outlines of the puffs inside (Gemini's cartoon clouds)
      let d = 99,
        below = false;
      for (let j = -2; j <= 2; j++)
        for (let i = -2; i <= 2; i++) {
          const nx = tx + i,
            ny = ty + j;
          if (cl(nx, ny)) continue;
          const qx = Math.max(nx * T, Math.min(X + 0.5, nx * T + T)),
            qy = Math.max(ny * T, Math.min(Y + 0.5, ny * T + T)),
            dd = Math.hypot(X + 0.5 - qx, Y + 0.5 - qy);
          if (dd < d) {
            d = dd;
            below = ny > ty && Math.abs(qx - X) < dd * 0.8;
          }
        }
      const bump =
        3 +
        6 * Math.abs(Math.sin((X * Math.PI) / 38 + 0.7)) * Math.abs(Math.sin((Y * Math.PI) / 38 + 1.9)) +
        2 * Math.abs(Math.sin(((X + Y) * Math.PI) / 15)); // (big lobes and small puffs)
      const e = d - bump;
      if (e < 0) {
        set(X, Y, below && e > -9 ? (e > -3 ? [196, 214, 240] : [158, 182, 226]) : sky(X, Y));
        continue;
      }
      // puffs: a jittered grid of round bumps whose lower-right rims are drawn as pale blue arcs
      let rim = false;
      {
        const g = 22,
          gx = Math.floor(X / g),
          gy = Math.floor(Y / g);
        for (let j = -1; j <= 1 && !rim; j++)
          for (let i = -1; i <= 1 && !rim; i++) {
            const cx = (gx + i) * g + hash(gx + i, gy + j, 2107) * g,
              cy = (gy + j) * g + hash(gx + i, gy + j, 2108) * g,
              r = 9 + hash(gx + i, gy + j, 2109) * 6;
            const dd = Math.hypot(X - cx, Y - cy),
              a = Math.atan2(Y - cy, X - cx);
            if (dd > r - 1.4 && dd < r && a > -0.2 && a < 2.4 && hash(gx + i, gy + j, 2110) < 0.7) rim = true;
          }
      }
      let c =
        e < 1.3
          ? [132, 166, 218]
          : e < 3
            ? [196, 216, 244]
            : e < 5
              ? [226, 236, 250]
              : rim
                ? [204, 222, 246]
                : mix([246, 249, 255], [253, 254, 255], smooth(X, Y, 11, 2104));
      if (ch === 'D' && y > 2) {
        const m = Math.abs(x - 7.5);
        c =
          m > 6.5 ? [150, 156, 170] : m < 0.6 ? [70, 60, 40] : y < 5 ? [210, 214, 224] : mix([70, 120, 190], [130, 180, 230], (y - 5) / 10);
      }
      set(X, Y, c);
    }
}
// ---- Fenmoor Gym, a replica of Gemini's Gym 2 (research/advstyle/pieces/gym_2_fenmoor): inside a hollow tree. The root floor is
// cracked brown earth under thick moss, its raised terraces edged with bark faces and a mossy lip, the trunk's dark ridged bark all
// round; the canopy is round stumps showing their growth rings, a moss rim and bark sides, over a deep green dark with shafts of
// light. The vines and the bell flowers are drawn live by web/adventure/ow.js (drawVines, drawBell).
const FENRINGS = new WeakMap();
function fenStumps(map) {
  // each canopy stump's middle (its rings are drawn round it)
  if (FENRINGS.has(map)) return FENRINGS.get(map);
  const id = new Int32Array(map.w * map.h).fill(-1),
    mids = [];
  for (let y = 0; y < map.h; y++)
    for (let x = 0; x < map.w; x++) {
      if (map.at(x, y) !== '_' || id[y * map.w + x] >= 0) continue;
      const q = [[x, y]],
        n = mids.length;
      let sx = 0,
        sy = 0,
        k = 0;
      id[y * map.w + x] = n;
      while (q.length) {
        const [a, b] = q.pop();
        sx += a;
        sy += b;
        k++;
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const X = a + dx,
            Y = b + dy;
          if (X >= 0 && Y >= 0 && X < map.w && Y < map.h && map.at(X, Y) === '_' && id[Y * map.w + X] < 0) {
            id[Y * map.w + X] = n;
            q.push([X, Y]);
          }
        }
      }
      mids.push([(sx / k + 0.5) * T, (sy / k + 0.5) * T]);
    }
  const out = { id, mids };
  FENRINGS.set(map, out);
  return out;
}
function paintFenGym(map, set, tx, ty, ch) {
  const canopy = map.id === 'fenmoor_gym_canopy',
    Wpx = map.w * T,
    Hpx = map.h * T;
  const floor = (x, y) => {
    const c = map.at(x, y);
    return c === '_' || c === 'D' || c === '=' || c === 'B';
  };
  const light = (X, Y) => Math.max(0, 1 - Math.hypot((X - Wpx / 2) / (Wpx * 0.55), Y / (Hpx * 1.1))); // (the sun through the crown, top middle)
  const shaft = (X, Y) => {
    const u = X + Y * 0.45;
    let k = 0;
    for (const [c0, w] of [
      [0.3, 46],
      [0.55, 30],
      [0.72, 54],
    ]) {
      const d = Math.abs(u - c0 * Wpx - 0.1 * Hpx);
      if (d < w) k = Math.max(k, (1 - d / w) * 0.22);
    }
    return k;
  };
  const dark = (X, Y) => {
    // the canopy's depths: green dark, far leaves, shafts of light
    const n = smooth(X, Y, 22, 2201) * 0.6 + smooth(X, Y, 7, 2202) * 0.4;
    let c = mix([10, 20, 12], [18, 34, 18], n);
    if (n > 0.62) c = mix(c, [30, 58, 26], Math.min(1, (n - 0.62) * 4));
    return mix(c, [120, 150, 70], shaft(X, Y));
  };
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const X = tx * T + x,
        Y = ty * T + y,
        L = light(X, Y);
      let c;
      if (ch === 'V' || ch === '&') {
        c = dark(X, Y);
        // under a stump: its bark side fades down into the dark
        let up = 0;
        for (let k = 1; k <= 26; k++) {
          const yy = Y - k;
          if (yy < 0) break;
          const cc = map.at(tx, Math.floor(yy / T));
          if (cc === 'x') {
            up = k;
            break;
          }
          if (cc !== 'V' && cc !== '&') break;
        }
        if (up && up < 26) c = mix(c, [4, 8, 4], 0.5 * (1 - up / 26));
      } else if (ch === 'W') {
        // the trunk: dark ridged bark, moss in its folds, darker at its foot
        const ridge = smooth(X * 3, Y * 0.35, 16, 2203),
          fold = Math.abs(ridge - 0.5) < 0.06;
        c = fold ? [34, 22, 14] : mix([58, 38, 22], [96, 66, 40], ridge);
        const mo = smooth(X * 1.6, Y * 0.5, 10, 2204);
        if (mo > 0.74 && !fold) c = mix(c, [64, 92, 36], Math.min(0.55, (mo - 0.74) * 4)); // (moss in the bark's folds)
        c = mix(c, [22, 14, 8], 0.25);
        const below = map.at(tx, ty + 1);
        if (below !== 'W' && below != null && y >= 11) c = mix(c, [16, 10, 6], 0.45 + (y - 11) * 0.1);
        c = mix(c, [200, 170, 90], L * 0.25);
      } else if (ch === 'x') {
        // a bark or earth face: vertical grain, a mossy lip on top, a dark foot
        const g0 = smooth(X * 2.6, Y * 0.4, 9, 2205),
          grain = Math.abs(g0 - 0.5) < 0.05;
        c = grain ? [52, 32, 18] : mix([96, 62, 34], [132, 90, 52], g0);
        if (hash(X >> 2, Y >> 3, 2206) < 0.06) c = [70, 44, 24];
        const topF = floor(tx, ty - 1),
          botOpen = map.at(tx, ty + 1) !== 'x',
          dep = (() => {
            let k = 0;
            while (map.at(tx, ty - k - 1) === 'x' && k < 8) k++;
            return k;
          })();
        if (topF && y < 4 + Math.round(Math.sin(X * 0.5) * 1.5 + 1.5))
          c = y < 2 ? [126, 176, 64] : [86, 132, 44]; // the moss lip, dripping
        else if (topF && y < 6 && hash(X, ty, 2207) < 0.4) c = [70, 110, 36];
        c = mix(c, [16, 10, 6], Math.min(0.55, (dep * T + y) / (T * 7))); // (deeper down the face, darker)
        if (botOpen && y > 11) c = mix(c, canopy ? [6, 10, 6] : [24, 16, 8], (y - 11) * 0.14);
        c = mix(c, [210, 180, 100], L * 0.18);
      } else if (ch === '=' && map.warpAt(tx, ty) && map.at(tx, ty - 1) === 'W') {
        // the way up: a dark hollow in the trunk, light at its top
        c = mix([10, 6, 4], [60, 40, 20], y / 16);
        if (x < 2 || x > T - 3) c = [40, 26, 14];
        if (y < 3) c = mix([200, 190, 120], [10, 6, 4], y / 3);
      } else if (ch === '=') {
        // wooden steps: planks across the way you climb, darker cheeks at the sides
        const vert = floor(tx, ty - 1) || floor(tx, ty + 1) || map.at(tx, ty - 1) === '=' || map.at(tx, ty + 1) === '=',
          u = vert ? Y % 16 : X % 16,
          v = vert ? X : Y;
        const cheek = vert
          ? (map.at(tx - 1, ty) !== '=' && x < 2) || (map.at(tx + 1, ty) !== '=' && x > T - 3)
          : (map.at(tx, ty - 1) !== '=' && y < 2) || (map.at(tx, ty + 1) !== '=' && y > T - 3);
        c = cheek
          ? [58, 36, 20]
          : u % 6 === 5
            ? [62, 40, 22]
            : u % 6 === 4
              ? [104, 70, 40]
              : mix([150, 104, 60], [176, 126, 76], hash(v >> 3, Y >> 3, 2208));
        c = mix(c, [220, 190, 110], L * 0.2);
      } else if (ch === 'B') {
        // the plank bridge: boards across, rope rails at the edges
        const edge = (map.at(tx, ty - 1) !== 'B' && y < 3) || (map.at(tx, ty + 1) !== 'B' && y > T - 4);
        c = edge
          ? y === 0 || y === T - 1
            ? [40, 26, 14]
            : [120, 90, 50]
          : X % 8 === 7
            ? [60, 38, 20]
            : mix([140, 96, 54], [168, 120, 70], hash(X >> 3, ty, 2209));
        if (!edge && hash(X >> 3, ty, 2210) < 0.08) c = dark(X, Y); // (a missing board)
      } else {
        // ground: the stumps' rings (canopy) or the root floor's mossy earth
        let d = 99;
        for (let j = -2; j <= 2; j++)
          for (let i = -2; i <= 2; i++) {
            const nx = tx + i,
              ny = ty + j;
            if (floor(nx, ny) || (map.at(nx, ny) === undefined && false)) continue;
            const qx = Math.max(nx * T, Math.min(X + 0.5, nx * T + T)),
              qy = Math.max(ny * T, Math.min(Y + 0.5, ny * T + T));
            d = Math.min(d, Math.hypot(X + 0.5 - qx, Y + 0.5 - qy));
          }
        const wob = 2.5 * smooth(X, Y, 6, 2211);
        // round off outer corners: past a quarter circle the tile beyond shows (the dark, or a bark face)
        const R = 7,
          ox = !floor(tx - 1, ty) && x < R ? -1 : !floor(tx + 1, ty) && x > T - 1 - R ? 1 : 0,
          oy = !floor(tx, ty - 1) && y < R ? -1 : !floor(tx, ty + 1) && y > T - 1 - R ? 1 : 0;
        if (ox && oy && !floor(tx + ox, ty + oy) && Math.hypot(x - (ox < 0 ? R : T - 1 - R), y - (oy < 0 ? R : T - 1 - R)) > R) {
          const o = map.at(tx, ty + oy) || 'W';
          set(X, Y, o === 'x' ? [84, 54, 30] : o === 'W' ? [52, 34, 20] : canopy ? dark(X, Y) : [52, 34, 20]);
          continue;
        }
        if (canopy) {
          const S = fenStumps(map),
            sid = S.id[ty * map.w + tx],
            [mx, my] = S.mids[sid] || [X, Y],
            r = Math.hypot(X - mx, (Y - my) * 1.5) + smooth(X, Y, 9, 2212) * 6;
          c = Math.sin(r * 0.55) > 0.55 ? [140, 96, 56] : mix([182, 134, 82], [202, 154, 98], smooth(X, Y, 5, 2213)); // the growth rings
          if (Math.abs((Math.atan2(Y - my, X - mx) * 7) % (Math.PI * 2)) < 0.04 && r > 10) c = [126, 86, 48]; // (a crack across the rings)
          if (d < 5 + wob)
            c = d < 2 ? [44, 70, 24] : mix([82, 132, 42], [118, 168, 58], smooth(X, Y, 4, 2214)); // the moss rim
          else if (d < 7 + wob && hash(X >> 1, Y >> 1, 2215) < 0.35) c = [100, 150, 50];
          if (map.at(tx, ty + 1) === 'x' && d < 3 && y > 10) c = [60, 92, 32];
        } else {
          const n = smooth(X, Y, 14, 2216),
            m2 = smooth(X + 300, Y, 9, 2217);
          c = mix([124, 88, 50], [158, 116, 68], smooth(X, Y, 5, 2218));
          const crack = Math.abs(smooth(X, Y * 1.2, 11, 2219) - 0.5) < 0.018 || Math.abs(smooth(X * 1.3, Y, 8, 2220) - 0.5) < 0.014;
          if (crack) c = [88, 60, 32];
          if (n > 0.64 || m2 > 0.76)
            c = mix([74, 118, 40], [104, 150, 52], smooth(X, Y, 4, 2221)); // moss
          else if ((n > 0.62 && n <= 0.64) || (m2 > 0.74 && m2 <= 0.76)) c = [62, 92, 32];
          if (d < 3 + wob * 0.6 && map.at(tx, ty + 1) === 'x') c = d < 1.5 ? [40, 64, 22] : [104, 156, 52]; // the lip over a drop
          if (map.at(tx, ty - 1) === 'W' && y < 5) c = mix(c, [24, 14, 8], 0.45 - y * 0.08); // the trunk's shadow
          if (hash(X >> 1, Y >> 1, 2222) < 0.006) c = [196, 180, 150]; // a pebble
        }
        if (ch === 'D' && y > 2) {
          const m = Math.abs(x - 7.5);
          c = m > 6.5 ? [52, 34, 18] : mix([70, 120, 40], [40, 80, 26], y / 16);
        }
        c = mix(c, [255, 230, 150], L * (canopy ? 0.2 : 0.16) + shaft(X, Y) * (canopy ? 0.6 : 0.3));
      }
      set(X, Y, c);
    }
}
// ---- Saltreach Gym, a replica of Gemini's Gym 3 (research/advstyle/pieces/gym_3_saltreach): a sluice hall of pale cracked
// flagstones under grey-brown brick walls with lamps; three sunken basins edged with coping in their colours (blue, green, red),
// drawn here at low water: brick faces down the north side, dark wet brick floors with turquoise puddles, the walkways a lighter
// raised spine, a mooring ring where each crate floats at high water, the round well's blue rim. Wooden piers on the columns,
// stone steps (wooden in the green basin), coils of rope and bollards by the walls. The water, the crates, the wheels and the gauge
// tanks' liquid are drawn live by web/adventure/ow.js (drawPools, drawWheel, drawTanks).
// the round well (map.well [cx, cy, rx, ry] in tiles): its water inside, a rim of blue coping blocks, its brick side showing below the
// rim on the south half; null outside it. ow.js draws the same rim and side over the water when the blue basin is full.
function saltWellPx(map, X, Y) {
  if (!map.well) return null;
  const [cx, cy, rx, ry] = map.well.map((v) => v * T),
    px = X + 0.5,
    py = Y + 0.5;
  const eo = ((px - cx) / rx) ** 2 + ((py - cy) / ry) ** 2,
    ei = ((px - cx) / (rx - 9)) ** 2 + ((py - cy) / (ry - 8)) ** 2;
  if (ei <= 1) {
    let c = mix([40, 110, 176], [70, 150, 206], smooth(X, Y, 8, 3107));
    if (Math.abs(Math.sqrt(ei) - 0.55) < 0.025) c = [56, 128, 190];
    if (hash(X >> 1, Y >> 1, 3108) < 0.015) c = [220, 244, 255];
    if (ei > 0.86 && py < cy) c = mix(c, [20, 50, 90], 0.45);
    return c;
  }
  if (eo <= 1) {
    const a = Math.atan2(py - cy, px - cx),
      seam = Math.abs(Math.sin(a * 11)) < 0.08;
    let c = seam ? [36, 58, 104] : mix([112, 150, 214], [64, 104, 172], Math.min(1, (py - (cy - ry)) / (2 * ry)));
    if (eo > 0.9) c = [30, 46, 88];
    else if (ei < 1.12) c = [40, 64, 116];
    return c;
  }
  if (py > cy && ((px - cx) / rx) ** 2 + ((py - cy - 8) / ry) ** 2 <= 1) {
    const row = Math.floor(Y / 4),
      mort = Y % 4 === 3 || (X + (row & 1) * 5) % 10 === 0;
    return mort ? [70, 62, 52] : mix([132, 118, 98], [96, 86, 72], (py - cy) / ry);
  }
  return null;
}
function paintSaltGym(map, set, tx, ty, ch) {
  const pool = map.poolTiles?.get(`${tx},${ty}`),
    A = pool && map.pools[pool].area,
    face = !!pool && (ch === 'x' || ch === '=') && ty < A[1] + 2;
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const rimFloor = (x, y) => {
    const c = map.at(x, y);
    return (c === '_' || c === 'D') && !map.poolTiles.has(`${x},${y}`);
  };
  const pier = (x, y) => (map.piers || []).some(([px, py, pw, ph]) => x >= px && x < px + pw && y >= py && y < py + ph);
  const stairNS = () => {
    const run = (dx, dy) => {
        let n = 1;
        for (const s of [-1, 1]) for (let k = 1; map.at(tx + dx * s * k, ty + dy * s * k) === '=' && k < 9; k++) n++;
        return n;
      },
      v = run(0, 1),
      h = run(1, 0); // (a flight climbs the way it runs longest; a square one from the side it opens onto)
    return v !== h ? v > h : !(rimFloor(tx - 1, ty) || rimFloor(tx + 1, ty));
  };
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const X = tx * T + x,
        Y = ty * T + y;
      let c;
      const flag = () => {
        // pale flagstones: staggered stones, each its own tone, grout, cracks and wet stains
        const row = Math.floor(Y / 16),
          sx = Math.floor((X + (row & 1) * 8) / 16),
          u = (X + (row & 1) * 8) % 16,
          v = Y % 16,
          tone = hash(sx, row, 3101);
        let k = u === 0 || v === 0 ? [168, 150, 122] : mix([206, 190, 160], [222, 208, 180], tone);
        if (u === 1 || v === 1) k = mix(k, [236, 226, 204], 0.5);
        if (Math.abs(smooth(X, Y * 1.3, 9, 3102) - 0.5) < 0.012 && hash(sx, row, 3103) < 0.5) k = [160, 142, 116]; // a crack
        const wet = smooth(X, Y, 14, 3104);
        if (wet > 0.72) k = mix(k, [150, 160, 160], Math.min(0.45, (wet - 0.72) * 3)); // a damp patch
        return k;
      };
      if (ch === 'W') {
        // the walls: grey-brown stone bricks, moss in the joints, the cap lighter at the top, darker toward the floor
        const row = Math.floor(Y / 7),
          bx = (X + (row & 1) * 9) % 18,
          mort = Y % 7 === 6 || bx === 0,
          tone = hash(Math.floor((X + (row & 1) * 9) / 18), row, 3105);
        c = mort ? [92, 82, 68] : mix([132, 120, 100], [158, 146, 124], tone);
        if (!mort && Y % 7 === 0) c = mix(c, [186, 176, 154], 0.5);
        if (mort && smooth(X, Y, 8, 3106) > 0.68) c = [92, 112, 62]; // moss
        const below = map.at(tx, ty + 1);
        if (below !== 'W') {
          if (y >= 12) c = mix(c, [40, 34, 28], 0.25 + (y - 12) * 0.12);
          if (y === 11) c = [184, 172, 148];
        } // the skirting
        if (map.at(tx, ty - 1) !== 'W' && ty > 0 && y < 3) c = y === 0 ? [70, 62, 52] : [196, 186, 164]; // a wall's top edge (the pillars)
        if (below !== 'W' && below != null && (tx * 7 + ty * 3) % 11 === 0 && Math.hypot(x - 8, y - 4) < 3.2)
          c = Math.hypot(x - 8, y - 4) < 1.8 ? [255, 232, 150] : [60, 52, 44]; // a lamp
      } else if ((ch === 'V' || (ch === 'x' && !face)) && pool && saltWellPx(map, X, Y)) {
        c = saltWellPx(map, X, Y); // the round well
      } else if (face) {
        // a basin's north face: brick courses going down into the basin, wet and darker low down
        const d = Y - A[1] * T,
          row = Math.floor(d / 6),
          bx = (X + (row & 1) * 7) % 14,
          mort = d % 6 === 5 || bx === 0;
        c = mort ? [70, 62, 52] : mix([118, 106, 88], [138, 126, 106], hash(Math.floor((X + (row & 1) * 7) / 14), row, 3109));
        c = mix(c, [40, 44, 46], Math.min(0.55, (d / (2 * T)) * 0.6));
        if (d > 2 * T - 8 && smooth(X, Y, 5, 3110) > 0.5) c = mix(c, [62, 120, 96], 0.45); // algae at the foot
        if (ch === '=') {
          const v = Y % 6;
          c = v === 5 ? [96, 88, 74] : v === 0 ? [222, 210, 186] : mix([188, 176, 150], [170, 158, 134], d / (2 * T));
          if (x < 2 || x > T - 3) c = [110, 100, 84];
        } // stairs down the face
      } else if (ch === 'V' || ch === '&' || pool) {
        // a basin's floor (dark wet bricks, puddles) or a walkway (a raised spine of lighter stone)
        const walk = ch === '&',
          row = Math.floor(Y / 6),
          bx = (X + (row & 1) * 6) % 12,
          mort = Y % 6 === 5 || bx === 0;
        c = walk
          ? mort
            ? [112, 108, 98]
            : mix([150, 146, 132], [166, 160, 146], hash(Math.floor((X + (row & 1) * 6) / 12), row, 3111))
          : mort
            ? [44, 52, 56]
            : mix([66, 78, 82], [80, 92, 96], hash(Math.floor((X + (row & 1) * 6) / 12), row, 3112));
        const pd = smooth(X, Y, 13, walk ? 3113 : 3114) * 0.7 + smooth(X, Y, 5, 3121) * 0.3;
        if (pd > (walk ? 0.76 : 0.7))
          c = pd > (walk ? 0.785 : 0.725) ? mix([84, 190, 182], [128, 220, 210], Math.min(1, (pd - 0.725) * 5)) : [52, 128, 126]; // turquoise puddles
        if (!walk && hash(X >> 1, Y >> 1, 3115) < 0.01) c = [170, 220, 220];
        if (walk) {
          const side = (dx, dy) => {
            const o = map.at(tx + dx, ty + dy);
            return o === 'V' || o === 'x';
          };
          if ((side(-1, 0) && x < 2) || (side(1, 0) && x > T - 3) || (side(0, 1) && y > T - 3)) c = [96, 92, 82];
          if ((side(-1, 0) && x === 2) || (side(0, -1) && y < 1)) c = [196, 190, 174];
        } // the spine's lip
        else {
          const nearWalk = (map.at(tx - 1, ty) === '&' && x < 5) || (map.at(tx, ty - 1) === '&' && y < 4);
          if (nearWalk) c = mix(c, [20, 26, 30], 0.45);
        } // the walkway's shadow on the floor
        if (!walk && ty < A[1] + 4) c = mix(c, [18, 22, 26], 0.4 - (ty - A[1] - 2 + y / T) * 0.13); // shade under the north face
        if (ch === '=') {
          const wood = pool === 'green',
            vert = stairNS(),
            u = vert ? Y % 6 : X % 6;
          c = wood
            ? u === 5
              ? [58, 36, 20]
              : u === 0
                ? [176, 126, 76]
                : mix([140, 96, 54], [160, 112, 66], hash(X >> 3, Y >> 2, 3116))
            : u === 5
              ? [110, 100, 84]
              : u === 0
                ? [226, 216, 192]
                : [194, 182, 156];
          if (vert ? x < 2 || x > T - 3 : y < 2 || y > T - 3) c = wood ? [70, 44, 24] : [124, 112, 94];
        }
        if (walk && map.crateAt.has(`${tx},${ty}`)) {
          const r = Math.hypot(x - 7.5, y - 7.5);
          if (r > 2.6 && r < 4.4) c = r < 3.4 ? [70, 72, 78] : [40, 42, 48];
          else if (Math.abs(x - 7.5) < 0.8 && y > 10 && y < 15) c = [150, 110, 64];
        } // a mooring ring, its rope
      } else if (ch === 'x') {
        // a raised column's face: big stone blocks, lit at the lip, dark at the foot
        const row = Math.floor(Y / 8),
          bx = (X + (row & 1) * 10) % 20,
          mort = Y % 8 === 7 || bx === 0;
        c = mort ? [96, 86, 70] : mix([158, 144, 118], [176, 162, 136], hash(Math.floor((X + (row & 1) * 10) / 20), row, 3117));
        if (map.at(tx, ty - 1) !== 'x' && y < 2) c = [214, 202, 178];
        if (map.at(tx, ty + 1) !== 'x' && y > T - 4) c = mix(c, [40, 34, 28], 0.5);
      } else if (ch === '=') {
        // stone stairs up from the columns: treads lit, risers dark, cheek walls
        const vert = stairNS(),
          u = vert ? Y % 6 : X % 6;
        c = u === 5 ? [120, 108, 90] : u === 0 ? [232, 222, 200] : [204, 192, 166];
        if (vert ? x < 2 || x > T - 3 : y < 2 || y > T - 3) c = [136, 124, 104];
      } else {
        // the floor ('_', 'D'): flagstones or a wooden pier; coping in the basin's colour along a basin's edge
        c = pier(tx, ty) ? (X % 6 === 5 ? [70, 46, 26] : mix([150, 104, 60], [174, 126, 78], hash(X >> 3, Y >> 4, 3118))) : flag();
        if (pier(tx, ty) && Y % 16 === 0 && X % 6 !== 5) c = [110, 76, 44];
        for (const [dx, dy] of [
          [0, 1],
          [1, 0],
          [-1, 0],
          [0, -1],
        ]) {
          const p = map.poolTiles.get(`${tx + dx},${ty + dy}`);
          if (!p || map.at(tx + dx, ty + dy) === '=') continue;
          const dd = dy > 0 ? T - 1 - y : dy < 0 ? y : dx > 0 ? T - 1 - x : x;
          if (dd > 5) continue;
          const col = hex(map.pools[p].color);
          c =
            dd === 0
              ? mix(col, [0, 0, 0], 0.55)
              : dd === 5
                ? mix(col, [0, 0, 0], 0.35)
                : dd === 4
                  ? mix(col, [255, 255, 255], 0.35)
                  : (dx ? Y : X) % 12 === 0
                    ? mix(col, [0, 0, 0], 0.3)
                    : col;
        }
        if (map.at(tx, ty - 1) === 'W' && y < 5) c = mix(c, [40, 32, 24], 0.4 - y * 0.08); // the wall's shadow
        if (ch === 'D') {
          c = y < 3 ? [200, 186, 160] : y % 4 === 3 ? [110, 98, 80] : mix([196, 182, 156], [150, 138, 116], y / T);
          if (x < 1 || x > T - 2) c = [120, 108, 90];
        } // steps down out of the hall
        if (rimFloor(tx, ty) && !pier(tx, ty) && hash(tx, ty, 3119) < 0.025 && map.at(tx, ty - 1) === 'W') {
          const r = Math.hypot(x - 8, y - 8);
          if (r < 5.5) c = r < 1.5 ? [70, 46, 26] : Math.sin(r * 2.6) > 0 ? [168, 122, 70] : [118, 82, 46];
        } // a coil of rope by the wall
        if (rimFloor(tx, ty) && !pier(tx, ty) && hash(tx, ty, 3120) < 0.03 && (map.at(tx - 1, ty) === 'W' || map.at(tx + 1, ty) === 'W')) {
          const r = Math.hypot(x - 8, y - 9);
          if (r < 4.2) c = r < 2.6 ? [96, 62, 34] : [52, 34, 20];
          else if (r < 5.5 && y > 9) c = mix(c, [40, 30, 20], 0.4);
        } // a bollard
      }
      set(X, Y, c);
    }
}
// ---- Thornwick Gym, a replica of Gemini's Gym 4 (research/advstyle/pieces/gym_4_thornwick): "the Sinking Floor", two floors.
// Above: a ring of sandstone ledges (warm sand tops with pale flagstone patches, faces of coursed sandstone blocks, a curb where a
// ledge meets the pit) round a pit of rippled still sand; the breaks in the ring are chasms with sand pouring into them; the
// stone bridge's grey parapets and its deck, sunk under the sand (ow.js draws the deck rising); Thorne's platform of grey flags
// with the gym's sun inlaid in gold; the desert above the cliff at the top, the earth cut away below the ring. The swirls, the
// stones and the deck are drawn live by web/adventure/ow.js (drawSink). Below: lantern-lit tunnels of packed earth, rock faces
// with fossils (bones, shells) in them, a glowing pile of sand under every swirl, dig mounds, a rope ladder.
const SANDGYM = new Map();
function sandGymInfo(map) {
  if (SANDGYM.has(map)) return SANDGYM.get(map);
  const at = (x, y) => map.at(x, y),
    D4 = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ],
    I = { up: !!(map.stones || map.switches) };
  if (I.up) {
    I.bridge = new Set();
    const q = [];
    for (let y = 0; y < map.h; y++)
      for (let x = 0; x < map.w; x++)
        if (at(x, y) === '&') {
          I.bridge.add(`${x},${y}`);
          q.push([x, y]);
        }
    while (q.length) {
      const [x, y] = q.pop();
      for (const [dx, dy] of D4) {
        const k = `${x + dx},${y + dy}`;
        if (!I.bridge.has(k) && at(x + dx, y + dy) === '=') {
          I.bridge.add(k);
          q.push([x + dx, y + dy]);
        }
      }
    } // (the deck and the stairs up to it)
    I.parapet = new Set();
    for (const k of I.bridge) {
      const [x, y] = k.split(',').map(Number);
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) if (at(x + dx, y + dy) === 'x') I.parapet.add(`${x + dx},${y + dy}`);
    }
    const L = (map.npcs || []).find((n) => /^leader_/.test(n.id));
    I.plat = new Set();
    if (L) {
      const qq = [[L.x, L.y]];
      I.plat.add(`${L.x},${L.y}`);
      while (qq.length) {
        const [x, y] = qq.pop();
        for (const [dx, dy] of D4) {
          const k = `${x + dx},${y + dy}`;
          if (!I.plat.has(k) && at(x + dx, y + dy) === '_') {
            I.plat.add(k);
            qq.push([x + dx, y + dy]);
          }
        }
      }
    }
    // the bridge drawn as Gemini's: a straight span from its foot to the platform, whatever the stair-stepped tiles under it
    const deck = [...I.bridge].filter((k) => at(...k.split(',').map(Number)) === '&').map((k) => k.split(',').map(Number));
    if (deck.length) {
      const x0 = Math.min(...deck.map((p) => p[0])),
        x1 = Math.max(...deck.map((p) => p[0])),
        end = (xx, d) => {
          const t = deck.filter((p) => p[0] === xx);
          return [(xx + 0.5 + d) * T, (t.reduce((a, p) => a + p[1], 0) / t.length + 0.5) * T];
        };
      const [ax, ay] = end(x0, 0.5),
        [bx, by] = end(x1, 0.5),
        L = Math.hypot(bx - ax, by - ay);
      I.axis = { ax, ay, bx, by, ux: (bx - ax) / L, uy: (by - ay) / L, L };
    }
    const B = [...I.bridge, ...I.parapet].map((k) => k.split(',').map(Number));
    I.bb = [
      Math.min(...B.map((p) => p[0])) - 1,
      Math.min(...B.map((p) => p[1])) - 1,
      Math.max(...B.map((p) => p[0])) + 1,
      Math.max(...B.map((p) => p[1])) + 2,
    ];
    const P = [...I.plat].map((k) => k.split(',').map(Number));
    I.pb = P.length
      ? [Math.min(...P.map((p) => p[0])), Math.min(...P.map((p) => p[1])), Math.max(...P.map((p) => p[0])), Math.max(...P.map((p) => p[1]))]
      : null;
    // the swirls: small groups are vortices in the sand, long ones the breaks in the ring
    I.swirl = new Map();
    const seen = new Set();
    for (let y = 0; y < map.h; y++)
      for (let x = 0; x < map.w; x++) {
        if (at(x, y) !== '%' || seen.has(`${x},${y}`)) continue;
        const g = [],
          qq = [[x, y]];
        seen.add(`${x},${y}`);
        while (qq.length) {
          const [a, b] = qq.pop();
          g.push([a, b]);
          for (const [dx, dy] of D4) {
            const k = `${a + dx},${b + dy}`;
            if (!seen.has(k) && at(a + dx, b + dy) === '%') {
              seen.add(k);
              qq.push([a + dx, b + dy]);
            }
          }
        }
        const kind = g.length <= 4 ? 'vortex' : 'chute',
          cx = ((Math.min(...g.map((p) => p[0])) + Math.max(...g.map((p) => p[0])) + 1) / 2) * T,
          cy = ((Math.min(...g.map((p) => p[1])) + Math.max(...g.map((p) => p[1])) + 1) / 2) * T;
        for (const [a, b] of g) I.swirl.set(`${a},${b}`, kind === 'vortex' ? [cx, cy] : kind);
      }
  } else {
    I.piles = new Set((map.sandPiles || []).map((p) => `${p.x},${p.y}`));
    I.pileList = (map.sandPiles || []).map((p) => [p.x * T + 8, p.y * T + 9]);
    I.mounds = (map.warps || []).filter((w) => w.mound);
    I.ladders = (map.warps || []).filter((w) => w.ladder);
    const floor = (x, y) => '_='.includes(at(x, y));
    // lanterns on the rock faces (a face tile with floor right below it), spaced out; the lights: lanterns and the sand piles
    I.lanterns = [];
    for (let y = 1; y < map.h - 1; y++)
      for (let x = 1; x < map.w - 1; x++)
        if (
          at(x, y) === 'W' &&
          floor(x, y + 1) &&
          at(x, y - 1) === 'W' &&
          hash(x, y, 4401) < 0.3 &&
          !I.lanterns.some(([a, b]) => Math.abs(a - x) + Math.abs(b - y) < 7) &&
          !I.ladders.some((w) => w.x === x)
        )
          I.lanterns.push([x, y]);
    I.lights = [
      ...I.lanterns.map(([x, y]) => [x * T + 8, y * T + 6, 78, [255, 176, 90], 0.9]),
      ...(map.sandPiles || [])
        .filter((p, i, a) => a.findIndex((q) => Math.abs(q.x - p.x) + Math.abs(q.y - p.y) < 3) === i)
        .map((p) => [p.x * T + 8, p.y * T + 8, 46, [255, 214, 130], 0.45]),
    ];
  }
  SANDGYM.set(map, I);
  return I;
}
const E2 = ([cx, cy, rx, ry], px, py) => (px / T - cx) ** 2 / rx ** 2 + (py / T - cy) ** 2 / ry ** 2;
// Emberfall Gym, the Gemini replica (Gym 5): Ashby's forge hall. Warm brick floor, low brick walls (a lit top and a short face toward
// the south), lava with a dark red crust and a glow on the floor round it, plank bridges over the lava, stone stairs elsewhere, the
// hall's dark brick back wall; vents are iron grates in a stone frame (their flames drawn each frame by ow.js)
const FG = {
  brick: [
    [76, 52, 46],
    [126, 92, 80],
    [142, 106, 92],
    [158, 120, 104],
  ],
  /* (a darker, warmer brick, as Gemini's) */ wall: [
    [44, 30, 28],
    [92, 66, 58],
    [124, 92, 80],
    [160, 126, 110],
    [196, 164, 144],
  ],
  back: [
    [30, 22, 22],
    [62, 44, 40],
    [84, 60, 54],
  ],
};
// Ironvale Gym, the Gemini replica (Gym 6): Vale's steel works. A worn concrete floor with steel grating walkways, dark red brick
// walls (a face with a lamp now and then where floor lies below, dark tops), steel railings, the catwalk and stairs as steel grating,
// the drops dark with a glint of girders, the drawbridge's gap a drop until the bridge comes down (ow.js draws the deck)
const FY = {
  con: [
    [70, 64, 58],
    [104, 96, 86],
    [116, 108, 98],
    [128, 120, 108],
  ],
  brick: [
    [40, 20, 18],
    [84, 40, 32],
    [112, 56, 42],
    [140, 76, 56],
  ],
  steel: [
    [34, 36, 42],
    [70, 74, 84],
    [104, 108, 120],
    [146, 150, 160],
  ],
};
function paintFactoryGym(map, set, tx, ty, ch) {
  const at = (x, y) => map.at(x, y),
    solidT = (x, y) => x < 0 || y < 0 || x >= map.w || y >= map.h || at(x, y) === 'W';
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const X = tx * T + x,
        Y = ty * T + y;
      let c;
      if (ch === 'W') {
        // brick: a face (about 1.5 tiles) above open floor, else the wall's dark top
        let dB = 0;
        while (dB < 26 && solidT(Math.floor(X / T), Math.floor((Y + dB + 1) / T))) dB++;
        const face = dB < 25 && Y + dB + 1 < map.h * T && !solidT(Math.floor(X / T), Math.floor((Y + dB + 1) / T));
        if (face) {
          const row = Math.floor(Y / 5),
            sx = X + (row & 1) * 6;
          c =
            dB === 0
              ? [16, 10, 10]
              : Y % 5 === 4 || sx % 12 === 0
                ? FY.brick[0]
                : hash(Math.floor(sx / 12), row, 1760) < 0.3
                  ? FY.brick[1]
                  : hash(Math.floor(sx / 12), row, 1761) < 0.85
                    ? FY.brick[2]
                    : FY.brick[3];
          if (dB > 20) c = mix(c, [10, 6, 6], 0.4); // the lip
          const lamp = tx % 6 === 2 && (dB === 12 || dB === 13) && x >= 6 && x <= 9;
          if (lamp) c = [255, 210, 120];
          else if (tx % 6 === 2 && dB >= 8 && dB <= 17 && x >= 3 && x <= 12)
            c = mix(c, [255, 190, 100], 0.3 * (1 - Math.hypot(x - 7.5, dB - 12.5) / 7));
        } else c = (X + Y) % 11 === 0 ? [30, 20, 20] : [22, 14, 14];
      } else if (ch === 'V' || ch === '&') {
        // a drop: dark, girders glinting far below
        c = (Y % 24 === 12 || X % 32 === 5) && hash(X >> 4, Y >> 4, 1762) < 0.6 ? [34, 30, 30] : [8, 6, 8];
        const top = ty === 0 || at(tx, ty - 1) !== ch;
        if (top && y < 5) c = mix(FY.con[0], [8, 6, 8], y / 5);
      } else if (ch === 'x') {
        // a steel railing (posts and a lit top rail) over the floor, or the dock deck's edge
        c =
          y < 2
            ? FY.steel[3]
            : y < 4
              ? FY.steel[1]
              : x % 8 === 0
                ? FY.steel[2]
                : y > T - 3
                  ? FY.steel[0]
                  : mix(FY.con[1], [10, 8, 8], 0.55);
      } else if (ch === '=') {
        // steel grating: the catwalk and the stairs
        const stair = at(tx, ty - 1) === 'x' || at(tx, ty + 1) === 'x' || ty === 12;
        c = stair
          ? y % 4 === 3
            ? FY.steel[0]
            : y % 4 === 0
              ? FY.steel[3]
              : FY.steel[2]
          : x % 4 === 0 || y % 4 === 0
            ? FY.steel[0]
            : (x + y) % 8 === 2
              ? FY.steel[3]
              : FY.steel[2];
        if (!stair && at(tx, ty - 1) !== '=' && y === 0) c = FY.steel[0];
      } else {
        // concrete, worn and stained; a grating walkway along the rooms' middles
        const t = smooth(X, Y, 10, 1763) * 0.7 + smooth(X, Y, 3, 1764) * 0.3,
          h = hash(X, Y, 1765);
        c = h < 0.03 ? FY.con[0] : t < 0.35 ? FY.con[1] : t < 0.7 ? FY.con[2] : FY.con[3];
        if (smooth(X, Y, 14, 1766) > 0.72) c = mix(c, [60, 46, 34], 0.35); // oil stains
        {
          const dx = (X + 0.5) / T - 25.5,
            dy = ((Y + 0.5) / T - 3.9) * 1.5,
            r = Math.hypot(dx, dy);
          if (ty <= 5 && r < 3.4)
            c =
              r > 3.1
                ? FY.steel[0]
                : r > 2.8
                  ? FY.steel[3]
                  : r < 1.1
                    ? r > 0.9
                      ? FY.steel[1]
                      : FY.steel[3]
                    : Math.round(Math.atan2(dy, dx) * 6) % 2
                      ? FY.steel[2]
                      : mix(FY.steel[2], FY.steel[1], 0.4);
        } // (Vale's round steel platform, as Gemini's)
        if (x === 0 && hash(tx, ty, 1767) < 0.5) c = mix(c, FY.con[0], 0.5);
        if (y === 0 && hash(ty, tx, 1768) < 0.5) c = mix(c, FY.con[0], 0.5); // slab joints
        if (
          [
            [0, -1],
            [0, -2],
          ].some(([a, b]) => solidT(tx + a, ty + b)) &&
          y < 5 &&
          solidT(tx, ty - 1)
        )
          c = mix(c, [14, 10, 10], 0.45 * (1 - y / 5)); // the walls' shadow
      }
      set(X, Y, c);
    }
}
// the healing house, the store and your home (map.room), replicas of Gemini's approved rooms (Sondre 2026-11-30): their floors and
// back walls with what hangs on them; the furniture is furnSprite(kind + '_' + room)
const RM = {
  tan: [
    [160, 122, 80],
    [206, 172, 124],
    [222, 190, 142],
    [232, 204, 158],
  ],
  warm: [
    [110, 66, 36],
    [160, 100, 56],
    [176, 114, 64],
    [190, 128, 74],
  ],
  cream: [
    [200, 186, 156],
    [232, 222, 196],
    [242, 234, 212],
  ],
  beam: [
    [70, 44, 26],
    [110, 74, 44],
    [140, 98, 60],
  ],
  brick: [
    [96, 50, 36],
    [140, 76, 52],
    [160, 92, 62],
  ],
  stone: [
    [96, 72, 52],
    [150, 120, 90],
    [164, 132, 100],
    [178, 146, 112],
  ],
}; // (the store's flagstones a warm brown, as Gemini's)
function paintRoom(map, set, tx, ty, ch) {
  const R = map.room,
    Wp = map.w * T,
    Hp = map.h * T,
    HSE = ['house', 'wren', 'post', 'big', 'stilt', 'lantern', 'sailor', 'bike', 'mill', 'tower'].includes(R),
    FR =
      R === 'tower'
        ? [
            [24, 28, 34],
            [46, 52, 60],
            [70, 78, 88],
          ]
        : R === 'mill'
          ? [
              [50, 32, 18],
              [84, 56, 32],
              [110, 76, 44],
            ]
          : R === 'stilt'
            ? [
                [44, 44, 40],
                [74, 74, 66],
                [104, 102, 92],
              ]
            : R === 'lantern'
              ? [
                  [26, 16, 10],
                  [50, 32, 18],
                  [74, 50, 28],
                ]
              : RM.beam; // (HSE: the houses, Gemini's town house template and its kin)
  const mat = HSE && (map.objects || []).find((o) => o.kind === 'mat'),
    exitW = mat && (map.warps || []).find((w) => w.y >= map.h - 2 && w.x >= mat.x && w.x < mat.x + (mat.w || 1)),
    gap = exitW ? exitW.x * T + T / 2 : (map.gapX ?? (mat ? mat.x * T + (mat.w * T) / 2 + (R === 'big' ? 0 : 8) : -99)); // (the doorway's gap in the frame: over the tile that leads out, the mat centred on it; round 4)
  const LAMPS =
    R === 'lantern'
      ? [
          [14, 12, 1],
          [24, 18, 0],
          [34, 12, 1],
          [46, 18, 0],
          [56, 12, 1],
          [98, 12, 1],
          [108, 18, 0],
          [118, 12, 1],
          [128, 18, 0],
          [138, 12, 1],
        ]
      : [];
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const X = tx * T + x,
        Y = ty * T + y;
      let c;
      if (ch === 'W') {
        // the back wall (rows 0-1): a beam along the top, plaster (or brick), a wainscot or skirting, its decorations
        if (Y < 4) c = Y === 3 ? RM.beam[0] : Y === 0 ? RM.beam[2] : RM.beam[1];
        else if (R === 'home')
          c =
            Y < 18
              ? (X + (Y >> 2)) % 23 === 0
                ? RM.cream[1]
                : RM.cream[2]
              : Y === 18
                ? RM.beam[2]
                : Y === 31
                  ? RM.beam[0]
                  : X % 12 === 0
                    ? RM.warm[0]
                    : X % 12 === 1
                      ? RM.warm[3]
                      : RM.warm[2];
        else if (R === 'store' && X >= 76) {
          const row = Math.floor(Y / 4),
            sx = X + (row & 1) * 4;
          c = Y % 4 === 3 || sx % 8 === 0 ? RM.brick[0] : hash(sx >> 3, row, 1770) < 0.4 ? RM.brick[1] : RM.brick[2];
        } else c = Y >= 27 ? (Y === 27 ? RM.beam[2] : RM.beam[1]) : X % 8 === 0 ? RM.cream[1] : RM.cream[2];
        if (R === 'store' && X < 76 && Y > 18 && Y < 27 && hash(X >> 2, Y >> 2, 1771) < 0.35) {
          const row = Math.floor(Y / 4),
            sx = X + (row & 1) * 4;
          c = Y % 4 === 3 || sx % 8 === 0 ? RM.brick[0] : RM.brick[2];
        } // (bricks showing through the plaster)
        const box = (x0, y0, w, h, fill, frame = RM.beam[0]) => {
          if (X >= x0 && X < x0 + w && Y >= y0 && Y < y0 + h)
            c =
              X === x0 || X === x0 + w - 1 || Y === y0 || Y === y0 + h - 1
                ? frame
                : typeof fill === 'function'
                  ? fill(X - x0, Y - y0)
                  : fill;
        };
        const pic = (x0, y0, w, h, k) =>
          box(
            x0,
            y0,
            w,
            h,
            (u, v) =>
              v > h / 2
                ? [
                    [110, 150, 90],
                    [150, 120, 70],
                    [120, 140, 180],
                  ][k % 3]
                : [
                    [200, 220, 236],
                    [240, 214, 150],
                    [226, 236, 210],
                  ][k % 3],
            [150, 110, 50],
          );
        if (R === 'healing') {
          for (const hx of [6, 14, 22, 30, 170, 180, 190, 200])
            if (X >= hx - 3 && X <= hx + 3 && Y >= 4 && Y < 18) {
              const leaf = Y > 7 && Math.abs(X - hx) <= (Y < 14 ? 3 : 2) && hash(X, Y, 1772) < 0.75;
              if (Y <= 7 && X === hx) c = RM.beam[0];
              else if (leaf) c = hx === 22 || hx === 190 ? [150, 110, 170] : hash(X, Y, 1773) < 0.5 ? [86, 120, 60] : [120, 156, 80];
            } // herbs drying from the beam
          pic(66, 6, 10, 9, 0);
          pic(78, 6, 10, 9, 1);
          pic(66, 17, 10, 8, 2);
          pic(78, 17, 10, 8, 0);
          pic(92, 8, 10, 10, 1); // framed pressed leaves
          if (Math.hypot(X - 150, Y - 12) < 5.5)
            c =
              Math.hypot(X - 150, Y - 12) > 4.5
                ? RM.beam[0]
                : (X === 150 && Y < 12 && Y > 8) || (Y === 12 && X > 150 && X < 153)
                  ? RM.beam[0]
                  : [246, 240, 222]; // a round clock
          box(160, 5, 9, 20, (u, v) =>
            v < 8 ? (Math.hypot(u - 4, v - 4) < 3 ? [246, 240, 222] : RM.beam[2]) : u === 4 && v < 16 ? [200, 170, 80] : RM.beam[1],
          ); // a pendulum clock
          // two glass medicine cabinets against the wall: jars and bottles on three shelves behind the nurse (they were household bookcases:
          // the blind judges, 2026-12-06), and a band in the town's own colour along the wainscot, so no two Centers are the same room
          const TN = toneRGB(TOWN_TONE[map.id.split('_')[0]] || 'teal', 2);
          if (Y === 25 || Y === 26) c = Y === 25 ? TN : TN.map((v) => Math.round(v * 0.78));
          for (const bx of [50, 98])
            box(
              bx,
              8,
              24,
              24,
              (u, v) => {
                if (u === 1 || u === 22 || v === 1 || v === 22) return [236, 240, 244];
                if (u === 11 || u === 12) return [206, 214, 222];
                if (v % 7 === 1) return [150, 176, 186];
                const jv = (v - 2) % 7,
                  ju = (u - 2) % 5,
                  k = Math.floor((u - 2) / 5) + Math.floor((v - 2) / 7) * 2;
                if (jv >= 2 && ju >= 1 && ju <= 3 && !(jv === 2 && ju !== 2))
                  return jv === 2
                    ? [250, 250, 250]
                    : [
                        [240, 244, 246],
                        [120, 180, 140],
                        [110, 160, 210],
                        [226, 186, 110],
                        [200, 130, 150],
                      ][k % 5];
                return (u + v) % 9 === 0 ? [214, 238, 240] : [182, 216, 222];
              },
              [120, 132, 146],
            );
        } else if (R === 'store') {
          box(16, 6, 18, 20, (u, v) => (u === 8 || u === 9 || v === 9 ? RM.beam[1] : v < 9 ? [200, 226, 240] : [170, 206, 230])); // the window
          pic(38, 8, 10, 9, 1);
          pic(50, 12, 8, 8, 0);
          if (Y >= 4 && Y < 20 && X >= 60 && X < 76) {
            const k = Math.floor((X - 60) / 5),
              cx = 62 + k * 5;
            if (X === cx && Y < 8) c = RM.beam[0];
            else if (Y >= 8 && Math.abs(X - cx) <= 2 - (Y > 16 ? 1 : 0))
              c = [
                [200, 60, 40],
                [236, 228, 200],
                [120, 160, 70],
              ][k % 3];
          } // peppers, garlic and herbs hanging
        } else if (R === 'home') {
          if (Math.hypot(X - 128, Y - 10) < 6.5)
            c =
              Math.hypot(X - 128, Y - 10) > 5.4
                ? RM.beam[1]
                : (X === 128 && Y < 10 && Y > 5) || (Y === 10 && X > 128 && X < 132)
                  ? RM.beam[0]
                  : [246, 240, 222]; // the clock (right of the pictures, clear of the TV)
          pic(92, 5, 11, 10, 2);
          pic(106, 8, 9, 8, 1);
        }
        if (R === 'lab') {
          // Alden's lab: pale blue striped paper under a dark blue rail, a blue skirting; a window and a clock in the middle
          c =
            Y < 2
              ? [64, 86, 130]
              : Y >= 27
                ? Y === 27
                  ? [150, 176, 214]
                  : Y === 31
                    ? [50, 70, 110]
                    : [96, 126, 176]
                : X % 6 < 2
                  ? [158, 184, 216]
                  : X % 6 === 2
                    ? [204, 220, 238]
                    : [190, 208, 230];
          box(
            80,
            9,
            17,
            15,
            (u, v) => (u === 8 || v === 7 ? [190, 150, 90] : v < 7 && u < 8 ? [236, 248, 252] : [196, 228, 240]),
            [150, 110, 60],
          ); // the window
          if (Math.hypot(X - 104, Y - 16) < 5.5)
            c =
              Math.hypot(X - 104, Y - 16) > 4.5
                ? [120, 84, 50]
                : (X === 104 && Y < 16 && Y > 12) || (Y === 16 && X > 104 && X < 107)
                  ? [40, 30, 24]
                  : [246, 240, 222]; // the clock
        }
        if (HSE) {
          // a house: a dark top beam, cream plaster (the post girl's: pale blue stripes), a wooden skirting; clock and pictures
          c =
            Y < 3
              ? Y === 0
                ? RM.beam[0]
                : RM.beam[1]
              : Y >= 27
                ? Y === 27
                  ? RM.beam[2]
                  : Y === 31
                    ? RM.beam[0]
                    : RM.beam[1]
                : R === 'post'
                  ? X % 6 < 2
                    ? [168, 196, 206]
                    : X % 6 === 2
                      ? [214, 230, 234]
                      : [196, 218, 224]
                  : (X + Y) % 29 === 0
                    ? RM.cream[1]
                    : RM.cream[2];
          // (rooms with a name get a room of their own: the Bell Tower's wall is stone, the Bath House's is tiled to the waist, the Ice Studio's is frosted. The blind judges, 2026-12-06)
          if (map.roomFloor === 'stone' && Y >= 3 && Y < 27) {
            const row = Math.floor((Y - 3) / 6),
              sx = X + (row & 1) * 7;
            c =
              (Y - 3) % 6 === 5 || sx % 14 === 0
                ? [92, 88, 84]
                : hash(Math.floor(sx / 14), row, 1814) < 0.4
                  ? [150, 146, 138]
                  : [166, 162, 152];
          }
          if (map.roomFloor === 'tile' && Y >= 15 && Y < 27)
            c = Y === 15 ? [120, 160, 180] : (Y - 15) % 6 === 0 || X % 6 === 0 ? [168, 196, 208] : [222, 238, 244];
          if (map.roomFloor === 'frost' && Y >= 3 && Y < 27) c = mix(c, [206, 228, 244], 0.5);
          const clock = (cx, cy) => {
            const d = Math.hypot(X - cx, Y - cy);
            if (d < 5.5)
              c =
                d > 4.5
                  ? RM.beam[0]
                  : (X === cx && Y < cy && Y > cy - 4) || (Y === cy && X > cx && X < cx + 3)
                    ? [40, 30, 24]
                    : [246, 240, 222];
          };
          const art = (x0, y0, w, h, k) =>
            box(
              x0,
              y0,
              w,
              h,
              (u, v) =>
                [
                  [
                    [120, 170, 110],
                    [90, 140, 90],
                  ],
                  [
                    [150, 190, 220],
                    [110, 150, 100],
                  ],
                  [
                    [230, 200, 140],
                    [140, 110, 80],
                  ],
                ][k % 3][v > h / 2 ? 1 : 0],
              [130, 90, 44],
            );
          if (R === 'big') {
            c =
              Y < 3
                ? c
                : Y >= 27
                  ? c
                  : X % 10 === 0
                    ? [84, 50, 26]
                    : X % 10 === 1
                      ? [150, 100, 58]
                      : Y === 9
                        ? [96, 60, 32]
                        : [128, 82, 46];
            art(19, 13, 13, 9, 1);
            art(71, 14, 12, 8, 0);
            clock(102, 16);
          } // (the Big House: a panelled wall)
          else if (R === 'stilt') {
            c =
              Y < 3
                ? Y === 0
                  ? FR[0]
                  : FR[1]
                : Y >= 27
                  ? Y === 27
                    ? FR[2]
                    : Y === 31
                      ? FR[0]
                      : FR[1]
                  : X % 9 === 0
                    ? [70, 70, 64]
                    : hash(Math.floor(X / 9), Y >> 3, 1795) < 0.4
                      ? [86, 88, 80]
                      : [98, 98, 88]; // weathered grey boards
            clock(50, 12);
            art(56, 18, 8, 8, 0);
            art(67, 16, 8, 9, 1);
            box(
              78,
              9,
              22,
              18,
              (u, v) =>
                u === 11 || v === 8
                  ? [96, 90, 76]
                  : v < 10
                    ? v < 4
                      ? [196, 214, 210]
                      : [170, 196, 196]
                    : hash(u, v, 1796) < 0.25
                      ? [80, 120, 70]
                      : [96, 140, 140],
              [70, 64, 54],
            ); // the window onto still water
            if (Y === 8 && X >= 104 && X < 128) c = FR[0];
            for (const hx of [107, 113, 119, 125])
              if (Y > 8 && Y < 22 && Math.abs(X - hx) <= (Y < 12 ? 0 : Y < 19 ? 2 : 1) && (Y < 12 || hash(X, Y, 1797) < 0.8))
                c = Y < 12 ? FR[0] : hash(X, Y, 1798) < 0.5 ? [90, 110, 60] : [120, 136, 76];
          } // dried herbs on a rack
          else if (R === 'lantern') {
            c =
              Y < 3
                ? Y === 0
                  ? FR[0]
                  : FR[1]
                : Y >= 27
                  ? Y === 27
                    ? FR[2]
                    : Y === 31
                      ? FR[0]
                      : FR[1]
                  : (X >= 40 && X < 44) || (X >= 92 && X < 96)
                    ? X % 4 === 0
                      ? FR[0]
                      : FR[2]
                    : Y % 6 === 5
                      ? FR[0]
                      : hash(X >> 4, Math.floor(Y / 6), 1799) < 0.5
                        ? [52, 34, 20]
                        : [62, 42, 24]; // dark boards between posts
            clock(72, 15);
            art(52, 21, 10, 7, 1);
            art(82, 21, 10, 7, 0);
            for (const [lx, ly, paper] of LAMPS) {
              if (X === lx && Y < ly - 3) c = [40, 28, 18];
              const d = Math.hypot(X - lx, (Y - ly) * (paper ? 1 : 0.8));
              if (paper ? d < 4 : Math.abs(X - lx) <= 2 && Y >= ly - 3 && Y <= ly + 3)
                c = paper
                  ? d > 3.2
                    ? [200, 120, 50]
                    : [255, 220, 150]
                  : Math.abs(X - lx) === 2 || Y === ly - 3 || Y === ly + 3
                    ? [50, 36, 22]
                    : [255, 206, 110];
            }
            let g = 0;
            for (const [lx, ly] of LAMPS) g = Math.max(g, 1 - Math.hypot(X - lx, Y - ly) / 16);
            if (g > 0) c = mix(c, [255, 190, 90], g * 0.4);
          }
          // (the named rooms hang their own things, not the house's clock and two pictures: slit windows in the tower's stone, a towel rail
          //  over the bath's tiles, the carver's tools and a sketch in the studio. The blind judges, 2026-12-06 round 4)
          else if (map.roomFloor === 'stone') {
            for (const x0 of [42, 94]) {
              box(x0, 7, 8, 15, (u, v) => (v < 7 ? [184, 218, 242] : [150, 198, 234]), [64, 60, 58]);
              if (Y === 22 && X >= x0 - 1 && X < x0 + 9) c = [200, 196, 186];
              if (Y === 7 && (X === x0 || X === x0 + 7)) c = [150, 146, 138];
            }
          } else if (map.roomFloor === 'tile') {
            if ((Y === 8 || Y === 9) && X >= 50 && X < 96) c = Y === 8 ? [150, 104, 56] : [96, 60, 32];
            box(54, 10, 9, 12, (u, v) => (v % 4 === 2 ? [212, 220, 230] : [246, 248, 252]), [164, 174, 188]);
            box(68, 10, 9, 13, (u, v) => (v % 4 === 2 ? [246, 232, 224] : [222, 122, 106]), [148, 70, 72]);
            box(82, 10, 9, 10, (u, v) => (v % 4 === 2 ? [212, 220, 230] : [246, 248, 252]), [164, 174, 188]);
          } else if (map.roomFloor === 'frost') {
            if ((Y === 8 || Y === 9) && X >= 52 && X < 92) c = Y === 8 ? [150, 104, 56] : [96, 60, 32];
            box(56, 10, 6, 4, [150, 104, 56], [80, 50, 28]);
            if (X >= 58 && X < 61 && Y >= 14 && Y < 23) c = X === 60 && Y % 2 ? [110, 122, 140] : [206, 216, 228]; // a saw
            if ((X === 68 || X === 69) && Y >= 10 && Y < 22) c = Y < 15 ? [150, 104, 56] : Y === 21 ? [110, 122, 140] : [206, 216, 228]; // a chisel
            box(75, 10, 8, 5, [128, 82, 46], [80, 50, 28]);
            if ((X === 78 || X === 79) && Y >= 15 && Y < 23) c = [150, 104, 56]; // a mallet
            if ((X === 87 || X === 88) && Y >= 10 && Y < 20) c = Y < 14 ? [150, 104, 56] : [206, 216, 228];
            box(
              104,
              7,
              13,
              15,
              (u, v) =>
                (v === 4 && u > 6 && u < 10) ||
                (u === 9 && v > 4 && v < 9) ||
                (v === 9 && u > 2 && u < 10) ||
                (v === 10 && u > 3 && u < 9) ||
                (u === 3 && v === 8)
                  ? [96, 146, 204]
                  : [244, 240, 226],
              [196, 186, 164],
            );
          } else if (R === 'house') {
            clock(72, 10);
            art(80, 7, 8, 8, 0);
            art(90, 5, 9, 9, 1);
          } // (hung high: a bookcase under them, 30 tall on a 48 wall, used to cut the clock's foot off. Round 4)
          else if (R === 'sailor') {
            if (Y >= 3 && Y < 27)
              c = X % 8 === 0 ? [30, 70, 90] : X % 8 === 1 ? [90, 140, 160] : hash(X >> 3, 0, 1800) < 0.5 ? [56, 108, 128] : [62, 116, 136];
            if (Y >= 24 && Y < 27) c = [30, 60, 80]; // sea-blue panels
            {
              const d = Math.hypot(X - 45, Y - 15);
              if (d < 10)
                c =
                  d > 8.6
                    ? [120, 84, 30]
                    : d > 7
                      ? [214, 170, 80]
                      : d > 6
                        ? [140, 100, 40]
                        : X - Y > 28
                          ? [200, 228, 236]
                          : [150, 196, 214];
            } // the brass porthole
            {
              const d = Math.hypot(X - 67, Y - 15),
                a = Math.atan2(Y - 15, X - 67);
              if ((d > 6 && d < 8) || (d < 10 && Math.abs(Math.sin(a * 4)) < 0.16) || d < 2.2)
                c = d > 8.5 ? [70, 40, 20] : d < 2.2 ? [200, 160, 70] : [140, 90, 46];
            } // the ship's wheel
            art(78, 9, 11, 9, 1);
            art(81, 20, 10, 7, 0);
            clock(94, 16);
          } else if (R === 'bike') {
            if (Y >= 3 && Y < 27)
              c = Y >= 22 ? (Y === 22 ? [120, 160, 180] : [96, 140, 166]) : (X + Y) % 31 === 0 ? [180, 210, 222] : [196, 222, 232]; // pale blue plaster, a blue dado
            art(13, 9, 11, 10, 1);
            art(25, 9, 12, 9, 0);
            art(41, 10, 12, 9, 2);
            clock(75, 11);
            art(141, 10, 9, 11, 0);
            art(152, 10, 11, 11, 1);
            {
              const d = Math.hypot(X - 91, Y - 15);
              if (d < 7.5 && (d > 5.6 || d < 1.4 || Math.abs(Math.sin(Math.atan2(Y - 15, X - 91) * 6)) < 0.12))
                c = d > 6.5 ? [40, 40, 46] : [180, 184, 190];
            } // a wheel on a hook
            {
              const d = Math.hypot((X - 104) * 1.5, Y - 15);
              if (d < 8 && d > 4.5) c = d > 7 ? [30, 30, 34] : [56, 56, 62];
            } // a tyre
            box(
              110,
              6,
              30,
              16,
              (u, v) =>
                u % 5 === 2 && v > 2 && v < 13 && (u + v) % 3 !== 0
                  ? [150, 156, 166]
                  : u % 3 === 0 && v % 3 === 0
                    ? [150, 120, 80]
                    : [204, 176, 126],
              [120, 90, 50],
            );
          } // a pegboard of spanners
          else if (R === 'mill') {
            if (Y >= 3 && Y < 27) {
              const row = Math.floor((Y - 3) / 5),
                sx = X + (row & 1) * 6;
              c = (Y - 3) % 5 === 4 || sx % 12 === 0 ? [62, 64, 66] : hash(sx >> 3, row, 1801) < 0.4 ? [104, 106, 108] : [120, 122, 122];
            } // grey stone between timbers
            if ((X % 70 < 6 && X < 40) || X >= Wp - 6 || (X >= 140 && X < 146)) c = X % 6 === 0 ? FR[0] : FR[2];
            for (const wx of [11, 150]) box(wx, 7, 14, 15, (u, v) => (u % 4 === 1 ? [60, 60, 66] : [230, 226, 200]), FR[1]); // barred windows
            art(41, 14, 9, 7, 0);
            clock(57, 13);
            if (X === 57 && Y > 18 && Y < 26) c = [90, 60, 30];
            if (Math.hypot(X - 57, Y - 25) < 2) c = [200, 160, 70];
            if (Y >= 19 && Y < 22 && X >= 118 && X < 138) c = Y === 19 ? FR[2] : FR[1];
            for (const tx2 of [121, 127, 133]) if (X === tx2 && Y >= 22 && Y < 27) c = [150, 150, 156];
          } else if (R === 'tower') {
            if (Y >= 3 && Y < 27) {
              const row = Math.floor((Y - 3) / 5),
                sx = X + (row & 1) * 6;
              c = (Y - 3) % 5 === 4 || sx % 12 === 0 ? [36, 40, 48] : hash(sx >> 3, row, 1802) < 0.4 ? [70, 76, 88] : [80, 86, 98];
            } // dark blue-grey brick
            for (const wx of [37, 145]) box(wx, 9, 12, 11, (u, v) => (u === 5 || v === 5 ? [60, 70, 90] : [150, 180, 220]), [40, 44, 52]);
            art(65, 14, 10, 7, 1);
            clock(112, 15);
          } else if (R === 'wren') {
            art(22, 7, 15, 9, 0);
            clock(50, 14);
            art(82, 12, 11, 9, 2);
          } else {
            clock(56, 12);
            art(66, 7, 8, 7, 1);
            art(62, 16, 9, 7, 0);
            if (X >= 28 && X < 42 && Y >= 12 && Y < 27) {
              const u = X - 28,
                v = Y - 12;
              if (v < 5 ? (u === 3 || u === 10) && v > 0 : u > 0 && u < 13 && v < 14)
                c = v < 5 ? [70, 44, 26] : u === 1 || u === 12 || v === 13 ? [80, 48, 26] : v < 8 ? [150, 92, 50] : [128, 76, 40];
              if (v === 7 && u > 4 && u < 9) c = [210, 180, 90];
            } // the mail satchel on its hook
            if ((X === 30 || X === 39) && Y >= 9 && Y < 12) c = [70, 44, 26];
          }
        }
        if (Y === 31) c = mix(c, [0, 0, 0], 0.35);
      } else if (HSE) {
        // a house's floor: long vertical planks; the room's wooden frame down its sides and along the bottom, open at the door
        const hz = !['house', 'stilt', 'bike'].includes(R),
          A = hz ? Y : X,
          B = hz ? X : Y; // (Wren's and the post girl's planks run across the room, the template's down it)
        const col = Math.floor(A / 8),
          off = Math.floor(hash(col, 0, 1786) * 56),
          seg = Math.floor((B + off) / 56),
          seam = A % 8 === 7 || (B + off) % 56 === 0,
          h = hash(col, seg, 1787);
        const P =
          R === 'sailor'
            ? [
                [66, 40, 22],
                [120, 80, 46],
                [132, 90, 52],
                [144, 100, 58],
              ]
            : R === 'bike'
              ? [
                  [70, 40, 20],
                  [130, 78, 40],
                  [144, 88, 46],
                  [156, 98, 52],
                ]
              : R === 'post'
                ? [
                    [70, 40, 22],
                    [112, 68, 38],
                    [124, 76, 42],
                    [136, 86, 48],
                  ]
                : R === 'stilt'
                  ? [
                      [44, 46, 40],
                      [84, 86, 76],
                      [94, 94, 84],
                      [104, 104, 92],
                    ]
                  : R === 'lantern'
                    ? [
                        [22, 14, 8],
                        [48, 32, 18],
                        [56, 38, 21],
                        [64, 44, 25],
                      ]
                    : R === 'big'
                      ? [
                          [66, 38, 18],
                          [118, 72, 38],
                          [130, 80, 42],
                          [142, 90, 48],
                        ]
                      : [
                          [84, 50, 26],
                          [140, 88, 46],
                          [154, 98, 52],
                          [166, 108, 60],
                        ];
        c = seam ? P[0] : P[h < 0.3 ? 1 : h < 0.7 ? 2 : 3];
        if (!seam && A % 8 === 0) c = mix(c, [200, 150, 100], 0.18);
        if (!seam && (X * 5 + Y * 3 + col * 7) % 29 === 0) c = mix(c, P[0], 0.5);
        if (R === 'mill') {
          const gx = X % 16,
            gy = Y % 16,
            k = hash(X >> 4, Y >> 4, 1803);
          c =
            gx === 0 || gy === 0
              ? [120, 74, 48]
              : gx === 1 || gy === 1
                ? [214, 160, 120]
                : k < 0.3
                  ? [184, 124, 84]
                  : k < 0.7
                    ? [196, 136, 94]
                    : [206, 148, 104];
          if (gx > 1 && gy > 1 && hash(X, Y, 1804) < 0.04) c = mix(c, [150, 90, 60], 0.4); // clay tiles, flour spilled here and there
          for (const [fx, fy, fr] of [
            [50, 40, 12],
            [135, 48, 12],
            [14, 112, 10],
            [100, 126, 9],
            [160, 120, 8],
          ]) {
            const d = Math.hypot(X - fx, (Y - fy) * 1.3);
            if (d < fr && hash(X, Y, 1805) < 0.7 * (1 - d / fr)) c = mix(c, [246, 240, 228], 0.7);
          }
        }
        if (R === 'tower') {
          const gx = X % 32,
            gy = Y % 24,
            k = hash(X >> 5, Math.floor(Y / 24), 1806);
          c = gx === 0 || gy === 0 ? [40, 46, 54] : gx === 1 || gy === 1 ? [124, 132, 142] : k < 0.5 ? [84, 92, 100] : [94, 102, 110];
          if ((gx === 3 || gx === 28) && (gy === 3 || gy === 20)) c = [70, 76, 84];
          if (smooth(X, Y, 10, 1807) > 0.7) c = mix(c, [60, 66, 72], 0.3); // riveted plates
          for (const [cx0, cy0, cx1, cy1] of [
            [6, 36, 6, 136],
            [Wp - 7, 36, Wp - 7, 136],
            [6, 136, 40, 140],
            [Wp - 7, 136, Wp - 40, 140],
          ])
            if (
              Math.abs(X - cx0 - (cx1 - cx0) * Math.max(0, Math.min(1, (Y - cy0) / (cy1 - cy0 || 1)))) < 1.5 &&
              Y >= Math.min(cy0, cy1) - 2 &&
              Y <= Math.max(cy0, cy1) + 2
            )
              c = [30, 34, 40];
        } // cables along the walls
        if (map.roomFloor === 'tile') {
          const gx = X % 8,
            gy = Y % 8;
          c = gx === 0 || gy === 0 ? [150, 178, 192] : ((X >> 3) + (Y >> 3)) % 2 ? [228, 240, 244] : [204, 224, 234];
          if (gx === 1 || gy === 1) c = mix(c, [255, 255, 255], 0.5);
        } // the Bath House: pale tiles
        if (map.roomFloor === 'stone') {
          const row = Math.floor(Y / 12),
            sx = X + (row & 1) * 10,
            k = hash(Math.floor(sx / 20), row, 1812);
          c = Y % 12 === 0 || sx % 20 === 0 ? [88, 86, 84] : k < 0.3 ? [146, 142, 134] : k < 0.7 ? [158, 154, 146] : [170, 166, 156];
          if (Y % 12 === 1 || sx % 20 === 1) c = mix(c, [220, 216, 204], 0.4);
          if (hash(X, Y, 1813) < 0.03) c = mix(c, [88, 86, 84], 0.35);
        } // the Bell Tower: flagstones
        if (map.roomFloor === 'frost') c = mix(c, [210, 230, 244], seam ? 0.35 : 0.55); // the Ice Studio: boards gone pale with frost
        if (ty === 2 && y < 4) c = mix(c, [40, 24, 12], 0.35 - y * 0.08);
        if (R === 'lantern') {
          let g = 0;
          for (const [lx, ly] of [...LAMPS, [96, 84], [24, 40], [64, 60]]) g = Math.max(g, 1 - Math.hypot(X - lx, (Y - ly) * 1.2) / 56);
          c = mix(c, [255, 176, 80], g * g * 0.5);
        } // (lantern light pooling on the floor)
        if (Y >= Hp - 6 && Math.abs(X + 0.5 - gap) > 16) c = Y === Hp - 6 ? FR[2] : FR[1];
      } else if (R === 'lab') {
        // the lab's floor: long vertical planks, warm brown, their ends staggered; the wall's shadow at the top
        const col = Math.floor(X / 8),
          off = Math.floor(hash(col, 0, 1780) * 56),
          seg = Math.floor((Y + off) / 56),
          seam = X % 8 === 7 || (Y + off) % 56 === 0,
          h = hash(col, seg, 1781);
        c = seam ? [78, 46, 28] : h < 0.3 ? [124, 78, 46] : h < 0.7 ? [136, 86, 52] : [148, 96, 60];
        if (!seam && X % 8 === 0) c = mix(c, [190, 140, 96], 0.2);
        if (!seam && (X * 3 + Y * 7 + col * 11) % 23 === 0) c = mix(c, [100, 58, 30], 0.4);
        {
          const d = Math.hypot((X - 88) / 60, (Y - 40) / 50);
          if (d < 1) c = mix(c, [230, 180, 120], 0.16 * (1 - d));
        } // (the window's light on the floor)
        if (ty === 2 && y < 4) c = mix(c, [40, 24, 12], 0.35 - y * 0.08);
      } else {
        // floors: tan planks (healing house), flagstones between dark beams (store), warm planks (home); the wall's shadow at the top
        if (R === 'store') {
          const bx = false,
            by = false;
          /* (the blind judges, rounds 3 and 4, three of them: the dark beams every three tiles "read as a debug grid", "like stilts hanging under the wall shelves". The store's floor is its flagstones alone) */ if (
            bx ||
            by
          )
            c = bx && by ? RM.beam[0] : bx ? (X % 48 === 1 ? RM.beam[2] : RM.beam[1]) : Y % 40 === 1 ? RM.beam[2] : RM.beam[1];
          else {
            const gx = Math.floor(X / 12),
              gy = Math.floor(Y / 10),
              jx = (X + Math.floor(hash(gy, 0, 1774) * 12)) % 12,
              edge = jx === 0 || Y % 10 === 0;
            c = edge ? RM.stone[0] : RM.stone[1 + Math.floor(hash(gx, gy, 1775) * 3)];
          }
        } else {
          const P = R === 'home' ? RM.warm : RM.tan,
            plank = Math.floor(Y / 5),
            seam = Y % 5 === 4 || (X + plank * 23) % 40 === 0;
          c = seam ? P[0] : P[1 + Math.floor(hash(((X + plank * 23) / 40) | 0, plank, 1776) * 3)];
          if (!seam && hash(X, Y, 1777) < 0.02) c = P[0];
        }
        if (ty === 2 && y < 4) c = mix(c, [40, 24, 12], 0.35 - y * 0.08);
      }
      if (HSE && (X < 4 || X >= Wp - 4)) c = X === 0 || X === Wp - 1 ? FR[0] : X === 3 || X === Wp - 4 ? FR[2] : FR[1]; // (the frame down the sides)
      set(X, Y, c);
    }
}
function paintForgeGym(map, set, tx, ty, ch) {
  const at = (x, y) => map.at(x, y),
    isWall = (X, Y) => at(Math.floor(X / T), Math.floor(Y / T)) === 'x',
    isLava = (X, Y) => at(Math.floor(X / T), Math.floor(Y / T)) === 'l';
  const lavaD = (X, Y) => {
    let d = 99;
    for (let k = 1; k <= 22; k += 1)
      if (isLava(X + k, Y) || isLava(X - k, Y) || isLava(X, Y + k) || isLava(X, Y - k)) {
        d = k;
        break;
      }
    return d;
  };
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const X = tx * T + x,
        Y = ty * T + y;
      let c;
      const brick = () => {
        const row = Math.floor(Y / 6),
          sx = X + (row & 1) * 6,
          seam = Y % 6 === 5 || sx % 12 === 0,
          h = hash(Math.floor(sx / 12), row, 1750);
        return seam ? FG.brick[0] : h < 0.25 ? FG.brick[1] : h < 0.8 ? FG.brick[2] : FG.brick[3];
      };
      if (ch === 'W') {
        // the hall's walls: the back wall a face of dark brick under a lit cap, the rest dark
        const open = [0, 1, 2, 3].some((k) => '_!=D'.includes(at(tx, ty + 1 + k)) && ty + 1 + k < map.h) && ty <= 2;
        if (ty <= 1) {
          const fy = Y;
          const row = Math.floor(fy / 7),
            sx = X + (row & 1) * 7;
          c =
            fy < 3
              ? FG.back[2]
              : fy % 7 === 6 || sx % 14 === 0
                ? FG.back[0]
                : hash(Math.floor(sx / 14), row, 1751) < 0.4
                  ? FG.back[1]
                  : FG.back[2];
          if (fy > 26) c = mix(c, [0, 0, 0], 0.35);
        } else c = [22, 16, 16];
        if (!open && ty > 1) {
          const nb = [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ].some(([a, b]) => '_!=D'.includes(at(tx + a, ty + b)));
          if (nb) c = mix(FG.back[1], [0, 0, 0], 0.2);
        }
      } else if (ch === 'x') {
        // a low brick wall: its face where open floor lies just below, its lit top otherwise
        let dB = 0;
        while (dB < 21 && isWall(X, Y + dB + 1)) dB++;
        const face = dB < 20 && !isWall(X, Y + dB + 1),
          row = Math.floor(Y / 5),
          sx = X + (row & 1) * 5;
        if (face) {
          c =
            dB === 0
              ? [20, 12, 10]
              : Y % 5 === 4 || sx % 10 === 0
                ? FG.wall[0]
                : hash(Math.floor(sx / 10), row, 1752) < 0.35
                  ? FG.wall[1]
                  : FG.wall[2];
          if (dB === 19) c = [30, 20, 18];
        } // (a face about 1.2 tiles: dark brick, an ink line at its foot and under its lip)
        else {
          const lit = !isWall(X, Y - 1) || !isWall(X, Y - 2),
            r2 = Math.floor(Y / 4),
            sx2 = X + (r2 & 1) * 4;
          c = lit ? FG.wall[4] : Y % 4 === 3 || sx2 % 8 === 0 ? FG.wall[2] : FG.wall[3];
          if (!isWall(X - 1, Y) || !isWall(X + 1, Y) || !isWall(X, Y - 1)) c = [30, 20, 18];
        }
        if (face && dB > 0) {
          const d = lavaD(X, Y);
          if (d < 22) c = mix(c, [240, 100, 30], 0.35 * (1 - d / 22));
        }
      } else if (ch === 'l') {
        // lava: deep red-orange, a dark crust, a dark rim at its banks
        const m = smooth(X, Y, 8, 1753) * 0.75 + smooth(X, Y, 3, 1754) * 0.25,
          edge = !isLava(X - 2, Y) || !isLava(X + 2, Y) || !isLava(X, Y - 2) || !isLava(X, Y + 2);
        c = edge ? [90, 22, 10] : m > 0.66 ? [170, 34, 6] : m > 0.58 ? R8LAVA[1] : m < 0.25 ? R8LAVA[4] : m < 0.4 ? R8LAVA[3] : R8LAVA[2];
      } else if (ch === '=') {
        // the east lava channel's plank bridge with rails; elsewhere stone stairs (the west stairs, the stairs up to the forge)
        const lavaSide =
            tx >= 33 &&
            [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1],
            ].some(([a, b]) => at(tx + a, ty + b) === 'l'),
          horiz = at(tx, ty - 1) === 'l' || at(tx, ty + 1) === 'l';
        if (lavaSide) {
          const across = horiz ? x : y,
            along = horiz ? y : x,
            railL = !'='.includes(at(tx + (horiz ? -1 : 0), ty + (horiz ? 0 : -1))),
            railR = !'='.includes(at(tx + (horiz ? 1 : 0), ty + (horiz ? 0 : 1)));
          c =
            (railL && across < 2) || (railR && across > T - 3)
              ? across === 0 || across === T - 1
                ? [40, 24, 16]
                : [150, 104, 60]
              : along % 4 === 3
                ? [70, 44, 26]
                : hash(tx * 4 + Math.floor(along / 4), ty, 1755) < 0.3
                  ? [126, 84, 48]
                  : [150, 104, 62];
        } else c = y % 4 === 3 ? FG.wall[1] : y % 4 === 0 ? FG.wall[4] : FG.wall[3];
      } else if (ch === '!') {
        // an iron grate in a stone frame
        const fr = x < 2 || y < 2 || x > T - 3 || y > T - 3;
        c = fr
          ? x === 0 || y === 0 || x === T - 1 || y === T - 1
            ? FG.wall[0]
            : FG.wall[2]
          : x % 3 === 0 || y % 3 === 0
            ? [70, 56, 50]
            : [24, 14, 12];
      } else {
        // brick floor ('_', 'D'), warmed by nearby lava
        c = brick();
        const d = lavaD(X, Y);
        if (d < 22) c = mix(c, [236, 96, 30], 0.42 * (1 - d / 22) ** 1.3);
        if (ch === '_' && (isWall(X, Y - 1) || isWall(X, Y - 2) || isWall(X, Y - 3))) c = mix(c, [20, 12, 10], 0.4); // the walls' shadow on the floor
      }
      set(X, Y, c);
    }
}
function paintSandGym(map, set, tx, ty, ch) {
  const I = sandGymInfo(map),
    at = (x, y) => map.at(x, y),
    k0 = `${tx},${ty}`;
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const X = tx * T + x,
        Y = ty * T + y;
      let c;
      if (I.up) {
        // the effective ground under this pixel: the bridge as a straight span (deck, parapets, its south face); the ring's outer edge
        // and the pit as true ellipses (map.ring [cx, cy, rx, ry] in tiles), so no edge is a staircase of tiles
        let e = ch;
        const A = I.axis;
        if (A && '&xs'.includes(ch) && tx >= I.bb[0] && tx <= I.bb[2] && ty >= I.bb[1] && ty <= I.bb[3] && !I.plat.has(k0)) {
          const px = X + 0.5 - A.ax,
            py = Y + 0.5 - A.ay,
            t = px * A.ux + py * A.uy,
            sd = -px * A.uy + py * A.ux;
          if (t > -10 && t < A.L + 8)
            e =
              Math.abs(sd) < 12
                ? 'deck'
                : Math.abs(sd) < 17
                  ? 'parapet'
                  : sd >= 17 && sd < 24
                    ? 'bface'
                    : ch === 'x' && I.parapet.has(k0)
                      ? 's'
                      : ch === '&'
                        ? 's'
                        : ch;
          else if (I.parapet.has(k0) || ch === '&') e = 's';
        }
        if (map.ring && (ch === '_' || ch === 'W') && !I.plat.has(k0)) {
          const [cx, cy, rx, ry] = map.ring,
            inside = ((X + 0.5) / T - cx) ** 2 / rx ** 2 + ((Y + 0.5) / T - cy) ** 2 / ry ** 2 <= 1;
          if (
            ch === '_' &&
            !inside &&
            [
              [1, 0],
              [-1, 0],
              [0, -1],
              [0, 1],
            ].some(([dx, dy]) => at(tx + dx, ty + dy) === 'W')
          )
            e = 'W';
          else if (
            ch === 'W' &&
            inside &&
            [
              [1, 0],
              [-1, 0],
              [0, -1],
              [0, 1],
            ].some(([dx, dy]) => at(tx + dx, ty + dy) === '_')
          )
            e = '_';
        }
        if (
          map.ring &&
          ty >= map.ring[1] &&
          '_xW'.includes(ch) &&
          !I.plat.has(k0) &&
          !(Math.abs(tx - (map.warps[0]?.x ?? -9)) <= 2 && ty >= map.warps[0].y - 3)
        ) {
          // the ring's south edge and its outer face, on the ellipse too
          const [cx, cy, rx, ry] = map.ring,
            E = (px, py, dy) => (px / T - cx) ** 2 / rx ** 2 + (py / T - cy - dy) ** 2 / ry ** 2,
            et = E(tx * T + 8, ty * T + 8, 0);
          if (
            et > 0.72 &&
            et < 1.5 &&
            ![
              [1, 0],
              [-1, 0],
              [0, -1],
              [0, 1],
            ].some(([dx, dy]) => '%s='.includes(at(tx + dx, ty + dy)))
          ) {
            const ep = E(X + 0.5, Y + 0.5, 0);
            e = ep <= 1 ? '_' : E(X + 0.5, Y + 0.5, 1.3) <= 1 ? 'oface' : 'W';
          }
        }
        if (e === 'oface') {
          let k = 0;
          while (k < 40 && E2(map.ring, X + 0.5, Y + 0.5 - k) > 1) k++; // (how far below the ledge's edge)
          const row = Math.floor(Y / 7),
            bx = (X + (row & 1) * 8) % 16,
            mort = Y % 7 === 6 || bx === 0;
          c = mort ? [134, 92, 52] : mix([206, 160, 98], [188, 140, 82], hash(Math.floor((X + (row & 1) * 8) / 16), row, 4418));
          if (k < 2) c = [240, 210, 150];
          c = mix(c, [70, 44, 22], Math.min(0.6, (k / 24) * 0.6));
        } else if (e === 'W' && ch !== 'W' && ty >= map.ring[1]) {
          c = mix([92, 62, 38], [70, 46, 28], smooth(X, Y, 10, 4409));
          if ((Y + Math.floor(smooth(X, 0, 14, 4410) * 8)) % 13 === 0) c = [58, 38, 22];
        } else if (e === '_' && ch !== '_' && ty >= map.ring[1]) c = mix([220, 184, 120], [204, 166, 104], smooth(X, Y, 12, 4421) * 0.6);
        else if (e === 'deck' || e === 'parapet' || e === 'bface') {
          if (e === 'deck') {
            c = mix([226, 190, 124], [206, 168, 104], smooth(X, Y, 10, 4441));
            const u = Math.floor((X + 0.5 - A.ax) * A.ux + (Y + 0.5 - A.ay) * A.uy);
            if (u % 12 === 0 || (hash(Math.floor(u / 12), 0, 4442) < 0.35 && smooth(X, Y, 5, 4443) > 0.55))
              c = mix(c, [150, 140, 124], 0.55);
          } // the deck sunk under the sand, slabs poking through
          else {
            const row = Math.floor(Y / 6),
              bx = (X + (row & 1) * 6) % 12,
              mort = Y % 6 === 5 || bx === 0;
            c = mort ? [104, 96, 84] : mix([180, 172, 156], [200, 192, 176], hash(Math.floor((X + (row & 1) * 6) / 12), row, 4417));
            if (e === 'bface') {
              c = mix(c, [70, 62, 52], 0.35);
              const sd = -(X + 0.5 - A.ax) * A.uy + (Y + 0.5 - A.ay) * A.ux;
              if (sd > 22) c = mix(c, [60, 44, 30], 0.5);
            } else {
              const sd = Math.abs(-(X + 0.5 - A.ax) * A.uy + (Y + 0.5 - A.ay) * A.ux);
              if (sd < 13.5) c = [228, 222, 208];
            }
          }
        } else if (e === 'W' && ch === '_') {
          c = mix([206, 158, 94], [150, 104, 58], hash(X >> 2, Y >> 1, 4444));
          if (ty >= map.h / 2) c = mix([92, 62, 38], [70, 46, 28], smooth(X, Y, 10, 4409));
        } // (outside the ellipse: the cliff, or the earth cut away)
        else if (e === '_' && ch === 'W') {
          c = mix([220, 184, 120], [204, 166, 104], smooth(X, Y, 12, 4421) * 0.6);
        } else if (e === 's' && ch !== 's') {
          const w = Math.sin(X * 0.07 + Y * 0.42 + smooth(X, Y, 18, 4412) * 6);
          c = mix([238, 206, 140], [212, 172, 104], (w + 1) * 0.3 + smooth(X, Y, 26, 4413) * 0.25);
        } else {
          const flagstone = (base, grey) => {
            const row = Math.floor(Y / 12),
              sx = Math.floor((X + (row & 1) * 9) / 18),
              u = (X + (row & 1) * 9) % 18,
              v = Y % 12,
              tone = hash(sx, row, 4402);
            let k =
              u === 0 || v === 0 ? mix(base, [110, 86, 56], 0.45) : mix(base, grey ? [214, 206, 186] : [236, 214, 170], 0.25 + tone * 0.35);
            if (u === 1 || v === 1) k = mix(k, [250, 240, 214], 0.35);
            return k;
          };
          if (ch === 'W') {
            let below = 0;
            for (let d = 1; d <= 3; d++) {
              const b = at(tx, ty + d);
              if (b !== 'W') {
                below = '_x%=s'.includes(b) ? d : 0;
                break;
              }
            }
            const half = ty * T + y < map.h * T * 0.56 + (smooth(X, 0, 40, 4445) - 0.5) * 40;
            if (below && half) {
              // the cliff behind the ring: sandstone in strata, cracked, darker toward its foot
              const d = (below - 1) * T + (T - y),
                band = Math.floor((Y + Math.floor(smooth(X, 0, 9, 4403) * 6)) / 7);
              c = mix([206, 158, 94], [168, 120, 70], hash(band, Math.floor(X / 23), 4404));
              if ((Y + Math.floor(smooth(X, 0, 9, 4403) * 6)) % 7 === 0) c = [128, 88, 50];
              if (Math.abs(smooth(X * 1.6, Y * 0.3, 7, 4405) - 0.5) < 0.02) c = [110, 74, 42];
              c = mix(c, [70, 44, 24], Math.max(0, 0.35 - d / 120));
            } else if (half) {
              // the desert above the gym: dune sand, ripples, a few tufts
              const w = Math.sin(X * 0.09 + Y * 0.3 + smooth(X, Y, 20, 4406) * 7);
              c = mix([236, 202, 136], [214, 176, 110], (w + 1) * 0.25 + smooth(X, Y, 30, 4407) * 0.3);
              if (hash(X >> 3, Y >> 3, 4408) < 0.012 && (X & 7) > 2 && (Y & 7) < 5) c = (X + Y) % 3 ? [110, 140, 70] : [80, 110, 50];
            } else {
              // the earth cut away under the ring
              c = mix([92, 62, 38], [70, 46, 28], smooth(X, Y, 10, 4409));
              if ((Y + Math.floor(smooth(X, 0, 14, 4410) * 8)) % 13 === 0) c = [58, 38, 22];
              if (hash(X >> 2, Y >> 2, 4411) < 0.03) c = [120, 88, 58];
            }
          } else if (ch === 's' || ch === '&' || (ch === '%' && I.swirl.get(k0) !== 'chute')) {
            // the pit's still sand, rippled; the deck sunk in it
            const w = Math.sin(X * 0.07 + Y * 0.42 + smooth(X, Y, 18, 4412) * 6);
            c = mix([238, 206, 140], [212, 172, 104], (w + 1) * 0.3 + smooth(X, Y, 26, 4413) * 0.25);
            if (w > 0.86) c = mix(c, [250, 228, 170], 0.6);
            if (at(tx, ty - 1) === 'x' && !I.parapet.has(`${tx},${ty - 1}`) && y < 6) c = mix(c, [120, 80, 40], 0.4 - y * 0.06); // the wall's shadow on the sand
            if (ch === '&') {
              const u = X % 16,
                v = Y % 12,
                slab = hash(X >> 4, Math.floor(Y / 12), 4414);
              if ((u === 0 || v === 0) && slab < 0.55) c = mix(c, [120, 104, 84], 0.5);
              else if (slab < 0.3 && v < 4) c = mix(c, [176, 168, 150], 0.55);
            } // slabs poking out of the sand
            if (ch === '%') {
              const [cx, cy] = I.swirl.get(k0),
                r = Math.hypot(X + 0.5 - cx, (Y + 0.5 - cy) * 1.2);
              c = mix(c, [120, 80, 40], Math.max(0, 1 - r / 17) * 0.8);
            } // a vortex's funnel (ow.js turns it)
          } else if (ch === '%') {
            // a break in the ring: a chasm, sand pouring down into the dark
            const fall = smooth(X * 3, Y * 0.12, 6, 4415);
            c = mix([46, 28, 16], [88, 58, 32], smooth(X, Y, 6, 4416));
            if (fall > 0.62) c = mix(c, [214, 172, 104], Math.min(1, (fall - 0.62) * 4));
            for (const [dx, dy] of [
              [0, -1],
              [-1, 0],
              [1, 0],
            ]) {
              const o = at(tx + dx, ty + dy);
              if (o === '_' || o === 'x') {
                const dd = dy ? y : dx < 0 ? x : T - 1 - x;
                if (dd < 3) c = dd === 0 ? [120, 84, 48] : mix(c, [150, 108, 60], 0.6);
              }
            } // its broken lip
          } else if (ch === '=') {
            // stairs: sandstone steps (grey on the bridge's stairs)
            const grey = I.bridge.has(k0),
              v = Y % 5;
            c =
              v === 4
                ? grey
                  ? [104, 98, 88]
                  : [140, 98, 56]
                : v === 0
                  ? grey
                    ? [222, 216, 204]
                    : [240, 212, 156]
                  : grey
                    ? [188, 180, 164]
                    : [218, 182, 122];
            if (x < 2 || x > T - 3) {
              const side = at(tx + (x < 2 ? -1 : 1), ty);
              if (side !== '=') c = grey ? [130, 122, 110] : [168, 124, 72];
            }
          } else if (ch === 'x') {
            if (I.parapet.has(k0) || (I.pb && tx >= I.pb[0] - 1 && tx <= I.pb[2] + 1 && ty >= I.pb[1] - 1 && ty <= I.pb[3] + 2)) {
              // the bridge's parapets and sides, the platform's face: grey stone bricks
              const row = Math.floor(Y / 6),
                bx = (X + (row & 1) * 6) % 12,
                mort = Y % 6 === 5 || bx === 0;
              c = mort ? [104, 96, 84] : mix([176, 168, 152], [196, 188, 172], hash(Math.floor((X + (row & 1) * 6) / 12), row, 4417));
              if (at(tx, ty - 1) !== 'x' && y < 2) c = [226, 220, 206];
              if ('s%'.includes(at(tx, ty + 1)) && y > T - 4) c = mix(c, [60, 44, 30], 0.45);
            } else {
              const up1 = at(tx, ty - 1),
                up2 = at(tx, ty - 2),
                face = up1 === '_' || up1 === '=' || (up1 === 'x' && (up2 === '_' || up2 === '=')) || up1 === 'W';
              if (face) {
                // a ledge's face: coursed sandstone blocks, lit at the lip, darker toward the foot
                let top = ty;
                while (at(tx, top - 1) === 'x' && ty - top < 3) top--;
                const d = Y - top * T;
                const row = Math.floor(Y / 7),
                  bx = (X + (row & 1) * 8) % 16,
                  mort = Y % 7 === 6 || bx === 0;
                c = mort ? [134, 92, 52] : mix([206, 160, 98], [188, 140, 82], hash(Math.floor((X + (row & 1) * 8) / 16), row, 4418));
                if (d < 2) c = [240, 210, 150];
                c = mix(c, [80, 50, 26], Math.min(0.5, (d / (3 * T)) * 0.6));
                if (Math.abs(smooth(X * 1.4, Y * 0.5, 8, 4419) - 0.5) < 0.018) c = [120, 80, 44]; // cracks
                if ('s%'.includes(at(tx, ty + 1)) && y > T - 3) c = mix(c, [60, 40, 20], 0.5);
              } else {
                // a curb where a ledge meets the pit's sand: a low rim of stone, its top lit
                c = mix([214, 178, 118], [196, 156, 96], hash(X >> 3, Y >> 2, 4420));
                const sandN = at(tx, ty - 1) === 's',
                  sandW = at(tx - 1, ty) === 's',
                  sandE = at(tx + 1, ty) === 's';
                if ((sandN && y < 3) || (sandW && x < 3) || (sandE && x > T - 4)) c = [150, 108, 60];
                if ((sandN && y === 3) || (sandW && x === 3) || (sandE && x === T - 4)) c = [244, 218, 160];
              }
            }
          } else if (ch === 'D') {
            // the doorway out: steps down into the dark between stone jambs
            c = y < 2 ? [230, 214, 180] : mix([60, 42, 26], [16, 10, 6], y / T);
            if (y % 4 === 1 && y < 10) c = mix(c, [150, 120, 84], 0.5 - y * 0.04);
            if (x < 2 || x > T - 3) c = [176, 166, 146];
          } else if (I.plat.has(k0)) {
            // Thorne's platform: grey flags, the gym's sun inlaid in gold in its middle
            c = flagstone([196, 190, 172], true);
            const [x0, y0, x1, y1] = I.pb,
              cx = ((x0 + x1 + 1) / 2) * T,
              cy = ((y0 + y1 + 1) / 2) * T,
              r = Math.hypot(X + 0.5 - cx, (Y + 0.5 - cy) * 1.25);
            if (r < 21) {
              const a = Math.atan2(Y + 0.5 - cy, X + 0.5 - cx);
              c =
                r > 19
                  ? [120, 92, 40]
                  : r > 16
                    ? [222, 182, 74]
                    : r > 14.5
                      ? [120, 92, 40]
                      : r < 8
                        ? r > 6.8
                          ? [150, 110, 40]
                          : [244, 202, 96]
                        : Math.cos(a * 8) > 0.35
                          ? [236, 190, 80]
                          : [176, 168, 150];
            }
          } else {
            // a ledge's top: warm sand over sandstone, pale flagstone patches, pebbles; a lit rim where it drops away
            c = mix([220, 184, 120], [204, 166, 104], smooth(X, Y, 12, 4421) * 0.6 + hash(X >> 1, Y >> 1, 4422) * 0.15);
            if (smooth(X, Y, 28, 4423) > 0.58) c = flagstone([206, 186, 144], false);
            if (hash(X >> 1, Y >> 1, 4424) < 0.012) c = [150, 112, 70];
            const dn = at(tx, ty + 1);
            if (dn !== '_' && dn !== 'D' && y > T - 3) c = y === T - 1 ? [150, 108, 60] : [246, 222, 168];
            if (at(tx, ty - 1) === 'W' && y < 5) c = mix(c, [90, 56, 28], 0.4 - y * 0.08); // the cliff's shadow
          }
        }
      } else {
        const floorAt = (x2, y2) => '_='.includes(at(x2, y2));
        // the tunnels' walls rounded: a floor's outer corner is cut back into rock, a rock's inner corner filled with floor
        const qx = x < 8 ? -1 : 1,
          qy = y < 8 ? -1 : 1,
          ex = qx < 0 ? x : T - 1 - x,
          ey = qy < 0 ? y : T - 1 - y,
          sideF = floorAt(tx + qx, ty),
          vertF = floorAt(tx, ty + qy),
          rr = Math.hypot(6 - ex, 6 - ey);
        let ce = ch;
        if (ch === '_' && !sideF && !vertF && ex < 6 && ey < 6 && rr > 6) ce = 'W';
        else if (ch === 'W' && sideF && vertF && floorAt(tx + qx, ty + qy) && ex < 6 && ey < 6 && rr > 6) ce = '_';
        if (ce === 'W' && ch === '_') c = mix([62, 44, 28], [44, 30, 20], smooth(X, Y, 5, 4429));
        else if (ce === '_' && ch === 'W') c = mix([104, 76, 48], [140, 108, 70], smooth(X, Y, 14, 4431) * 0.9);
        else if (ch === 'W') {
          const f1 = floorAt(tx, ty + 1),
            f2 = !f1 && floorAt(tx, ty + 2) && at(tx, ty + 1) === 'W';
          if (f1 || f2) {
            // a rock face over the floor: rounded boulders of brown rock, cracks, fossils
            const d = (f1 ? T : 0) + y,
              bump = smooth(X * 1.3, Y * 0.8, 6, 4425);
            c = mix([150, 110, 72], [96, 68, 42], bump);
            if (bump > 0.6 && bump < 0.66) c = [56, 38, 24];
            if (bump < 0.3) c = mix(c, [186, 146, 100], 0.35);
            if (d < 3 && f2) c = mix(c, [40, 28, 18], 0.5);
            c = mix(c, [50, 34, 22], Math.max(0, (2 * T - d) / (2 * T)) * 0.35);
            if (f1 && y > T - 3) c = mix(c, [40, 28, 18], 0.5);
            const fk = hash(tx, ty, 4426);
            if (f1 && fk < 0.22) {
              const fx = 4 + Math.floor(hash(tx, ty, 4427) * 6),
                fy = 4 + Math.floor(hash(tx, ty, 4428) * 4);
              if (fk < 0.1) {
                const r = Math.hypot(x - fx - 2, y - fy - 2),
                  a = Math.atan2(y - fy - 2, x - fx - 2);
                if (r < 4)
                  c = Math.abs(((((a + Math.PI) / (2 * Math.PI)) * 3 + r * 0.55) % 1) - 0.5) < 0.2 ? [176, 160, 132] : [232, 220, 196];
              } // a shell, coiled
              else if ((Math.abs(y - fy - 1) < 1 && x >= fx && x <= fx + 6) || ((x === fx || x === fx + 6) && Math.abs(y - fy - 1) < 2))
                c = [230, 222, 202];
            } // a bone
            if (I.ladders.some((w) => w.x === tx && w.y > ty && w.y - ty <= 2)) {
              const rail = x === 3 || x === 12,
                rung = x > 3 && x < 12 && Y % 5 === 0;
              if (rail || rung) c = rail ? [150, 108, 60] : [190, 140, 80];
              if (x === 2 || x === 13) c = mix(c, [30, 20, 12], 0.4);
            } // Dale's rope ladder
          } else if (
            floorAt(tx - 1, ty) ||
            floorAt(tx + 1, ty) ||
            floorAt(tx, ty - 1) ||
            floorAt(tx - 1, ty + 1) ||
            floorAt(tx + 1, ty + 1)
          ) {
            // rock at a floor's side or foot: its rim
            c = mix([62, 44, 28], [44, 30, 20], smooth(X, Y, 5, 4429));
            const e = (floorAt(tx - 1, ty) && x < 2) || (floorAt(tx + 1, ty) && x > T - 3) || (floorAt(tx, ty - 1) && y < 2);
            if (e) c = [96, 70, 46];
          } else c = mix([26, 18, 12], [36, 26, 18], smooth(X, Y, 9, 4430)); // the dark of the rock
        } else if (ch === '=') {
          const v = Y % 5;
          c = v === 4 ? [56, 40, 26] : v === 0 ? [150, 116, 80] : [118, 88, 58];
          if (x < 2 || x > T - 3) c = [74, 54, 36];
        } else {
          // packed earth: worn paler where people walk, pebbles, cracks
          c = mix([104, 76, 48], [140, 108, 70], smooth(X, Y, 14, 4431) * 0.9);
          if (hash(X >> 1, Y >> 1, 4432) < 0.02) c = [66, 48, 32];
          if (hash(X, Y, 4433) < 0.01) c = [150, 120, 84];
          if (Math.abs(smooth(X * 1.2, Y, 13, 4434) - 0.5) < 0.005 && smooth(X, Y, 30, 4435) > 0.5) c = mix(c, [72, 52, 34], 0.6);
          if (at(tx, ty - 1) === 'W' && y < 5) c = mix(c, [30, 20, 12], 0.45 - y * 0.08); // the wall's shadow
        }
        if (ch !== 'W') {
          let v = 0,
            gx = 0;
          for (const [px, py] of I.pileList) {
            if (Math.abs(px - X) > 26 || Math.abs(py - Y) > 26) continue;
            const q = Math.exp(-(((X + 0.5 - px) / 11) ** 2 + ((Y + 0.5 - py) / 9) ** 2));
            v += q;
            gx += q * (X + 0.5 - px + (Y + 0.5 - py) * 1.3);
          } // a heap of sand that fell from above, lit from its top
          if (v > 0.42) {
            const h = 1 - Math.exp(-(v - 0.42) * 2.2),
              lit = Math.max(-1, Math.min(1, -gx / (v * 14)));
            c = mix([168, 118, 54], [255, 228, 146], Math.max(0, Math.min(1, h * 0.75 + lit * 0.35 + 0.1)));
            if (Math.sin(v * 12 + gx * 0.05) > 0.92) c = mix(c, [206, 156, 78], 0.4);
            if (v < 0.52) c = mix(c, [110, 76, 40], 0.55);
          }
        }
        for (const w of I.mounds)
          if (Math.abs(w.x - tx) <= 1 && Math.abs(w.y - ty) <= 1) {
            // a dig mound: a heap of loose earth in rings, a dark hole at its top
            const cx = w.x * T + 8,
              cy = w.y * T + 8,
              dx = X + 0.5 - cx,
              dy = (Y + 0.5 - cy) * 1.25,
              r = Math.hypot(dx, dy);
            if (r >= 15) continue;
            const h = 1 - r / 15;
            c = mix([120, 84, 50], [196, 150, 96], h * 0.85 + (dx < 0 && dy < 0 ? 0.12 : -0.05));
            if (Math.sin(r * 1.25 - Math.atan2(dy, dx) * 0.9) > 0.6) c = mix(c, [90, 62, 36], 0.55);
            if (r > 13.5) c = [58, 40, 24];
            if (r < 3.6) c = r < 2.2 ? [28, 18, 10] : [70, 48, 28];
            if (dy > 8 && r > 12) c = mix(c, [40, 26, 14], 0.5);
          }
        // the light: dark tunnels, warm pools round the lanterns and under the falling sand
        let L = 0.42;
        for (const [lx, ly, lr, , k] of I.lights) {
          const d = Math.hypot(X - lx, Y - ly);
          if (d < lr) L += k * (1 - d / lr) ** 1.6;
        }
        c = [Math.min(255, c[0] * L * 1.08), Math.min(255, c[1] * L), Math.min(255, c[2] * L * 0.9)];
        for (const [lx0, ly0] of I.lanterns) {
          const lx = lx0 * T + 8,
            ly = ly0 * T + 4,
            dx = X - lx,
            dy = Y - ly;
          if (Math.abs(dx) < 3 && dy > -1 && dy < 9)
            c =
              (dy > 5 && Math.abs(dx) < 2) || Math.abs(dx) === 2
                ? [40, 30, 24]
                : dy < 1
                  ? [60, 46, 36]
                  : Math.abs(dx) < 1 && dy < 4
                    ? [255, 244, 190]
                    : [255, 176, 70];
        } // the lantern: an iron cage, the flame
      }
      set(X, Y, c);
    }
}
// the gym's architecture objects (grow: they scale with the room), sized to their footprint
const GYMPIECES = new Map();
function gymPiece(o) {
  const key = `${o.kind}:${o.w}x${o.h}`;
  if (GYMPIECES.has(key)) return GYMPIECES.get(key);
  const W = (o.w || 1) * T,
    H = (o.h || 1) * T,
    s = sprite(W, H),
    gold = [214, 172, 66],
    goldD = [150, 110, 40],
    ink = [40, 44, 54];
  const frame = (x0, y0, w, h) => {
    s.rect(x0, y0, w, h, ink);
    s.rect(x0 + 2, y0 + 2, w - 4, h - 4, [158, 152, 134]);
    s.rect(x0 + 4, y0 + 4, w - 8, h - 8, [128, 124, 110]);
    for (const [cx, cy, sx, sy] of [
      [x0 + 3, y0 + 3, 1, 1],
      [x0 + w - 4, y0 + 3, -1, 1],
      [x0 + 3, y0 + h - 4, 1, -1],
      [x0 + w - 4, y0 + h - 4, -1, -1],
    ])
      for (let i = 0; i < 9; i++) for (let j = 0; j < 9 - i; j++) s.put(cx + sx * i, cy + sy * j, i + j > 6 ? goldD : gold);
    const r = Math.min(w, h) * 0.4,
      mx = x0 + w / 2,
      my = y0 + h / 2;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const dd = Math.hypot(x0 + x - mx, y0 + y - my);
        if (dd < r + 2 && dd >= r) s.put(x0 + x, y0 + y, [90, 88, 80]);
        else if (dd < r) s.put(x0 + x, y0 + y, [36, 40, 50]);
      }
  };
  if (o.kind === 'wallfan' || o.kind === 'turbine') frame(0, 0, W, H);
  else if (o.kind === 'bigstair') {
    const rail = 5;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const edge = x < rail || x >= W - rail;
        s.put(
          x,
          y,
          edge
            ? x === 0 || x === W - 1
              ? [110, 120, 140]
              : y % 8 < 2
                ? [180, 186, 200]
                : [232, 236, 244]
            : y % 6 === 5
              ? [170, 178, 196]
              : y % 6 === 4
                ? [214, 220, 232]
                : [250, 251, 253],
        );
      }
  } else if (o.kind === 'salttanks') {
    // Saltreach Gym: the gauge tanks on the wall over the dais: a riveted steel panel, three glass tubes
    // in brass caps, piped in their basins' colours (blue, green, red) along the top and down to the floor; ow.js fills the tubes live
    const PIPE = [
      [
        [30, 60, 120],
        [64, 112, 200],
        [120, 160, 232],
      ],
      [
        [30, 84, 44],
        [62, 150, 82],
        [120, 200, 130],
      ],
      [
        [110, 30, 28],
        [200, 64, 60],
        [236, 130, 120],
      ],
    ];
    for (let y = 8; y < H - 12; y++)
      for (let x = 6; x < W - 6; x++) {
        const edge = x < 8 || x >= W - 8 || y < 10 || y >= H - 14;
        s.put(x, y, edge ? [60, 64, 72] : (x + y) % 23 === 0 ? [112, 118, 126] : [128, 134, 142]);
        if (!edge && (x - 9) % 14 === 0 && (y - 13) % 12 === 0) s.put(x, y, [200, 204, 210]);
      } // the panel, its rivets
    for (let i = 0; i < 3; i++) {
      const cx = Math.round((W * (i + 1)) / 4),
        t0 = 18,
        t1 = H - 26,
        P = PIPE[i];
      for (let y = 0; y < 8; y++)
        for (let x = cx - 3; x <= cx + 3; x++) s.put(x, y, x === cx - 3 || x === cx + 3 ? P[0] : x === cx - 1 ? P[2] : P[1]); // its pipe from the top
      for (let x = Math.min(cx, W / 2); x <= Math.max(cx, W / 2); x++)
        for (let y = 2; y < 8; y++) s.put(x, y, y === 2 || y === 7 ? P[0] : y === 4 ? P[2] : P[1]);
      for (let y = H - 14; y < H; y++)
        for (let x = cx - 3; x <= cx + 3; x++) s.put(x, y, x === cx - 3 || x === cx + 3 ? P[0] : x === cx - 1 ? P[2] : P[1]); // and down to the floor
      for (let y = t0 - 6; y < t1 + 6; y++)
        for (let x = cx - 9; x <= cx + 8; x++) {
          const cap = y < t0 - 1 || y >= t1 + 1,
            glass = !cap && (x < cx - 6 || x > cx + 5);
          s.put(
            x,
            y,
            cap
              ? x === cx - 9 || x === cx + 8 || y === t0 - 6 || y === t1 + 5
                ? [90, 64, 24]
                : y % 3 === 0
                  ? [236, 200, 110]
                  : [196, 156, 70]
              : glass
                ? x === cx - 9 || x === cx + 8
                  ? [40, 50, 60]
                  : [190, 226, 236]
                : [34, 46, 56],
          );
        }
    }
  } // the tube: brass caps, glass, dark inside
  else if (o.kind === 'fenladder') {
    // Fenmoor Gym: a wooden ladder, two rails and rungs
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const rail = x < 3 || x >= W - 3;
        if (rail) s.put(x, y, x === 0 || x === W - 1 ? [40, 24, 12] : [132, 92, 52]);
        else if (y % 6 < 2) s.put(x, y, y % 6 === 0 ? [168, 120, 70] : [70, 44, 22]);
      }
  } else if (o.kind === 'fennest') {
    // Bram's nest: a ring of woven twigs round a bed of big leaves, a warm light in the middle
    const cx = W / 2,
      cy = H / 2,
      rx = W / 2 - 1,
      ry = H / 2 - 1;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const e = Math.hypot((x - cx) / rx, (y - cy) / ry);
        if (e > 1) continue;
        const a = Math.atan2((y - cy) / ry, (x - cx) / rx);
        let c;
        if (e > 0.86) {
          const tw = Math.sin(a * 40 + e * 30) > 0.2;
          c = tw ? [120, 80, 44] : [74, 48, 24];
          if (Math.sin(a * 13 - e * 20) > 0.85) c = [156, 110, 64];
        } // the twig rim
        else if (e > 0.42) {
          const leaf = ((a * 9) / Math.PI + e * 3) % 2,
            vein = Math.abs((((a * 9) / Math.PI) % 1) - 0.5) < 0.04;
          c = vein ? [96, 150, 40] : leaf < 1 ? mix([128, 190, 60], [170, 214, 86], e) : mix([96, 160, 44], [140, 196, 70], e);
        } // big leaves round the bed
        else c = mix([250, 226, 150], [214, 176, 100], e / 0.42); // the warm middle
        s.put(x, y, c);
      }
  } else if (o.kind === 'stairdown') {
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const k = Math.floor(y / 4),
          inset = k;
        s.put(
          x,
          y,
          x < inset || x >= W - inset ? [120, 128, 146] : y % 4 === 3 ? [80, 88, 110] : mix([240, 242, 248], [150, 160, 184], y / H),
        );
      }
  } else if (o.kind === 'crown') {
    const cx = W / 2,
      cy = H / 2,
      rx = W / 2 - 1,
      ry = H / 2 - 1;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const e = Math.hypot((x - cx) / rx, (y - cy) / ry);
        if (e > 1) continue;
        let c =
          e > 0.93
            ? gold
            : e > 0.88
              ? [244, 244, 248]
              : e > 0.6
                ? Math.abs(smooth(x, y * 1.3, 6, 2106) - 0.5) < 0.03
                  ? [206, 206, 214]
                  : [238, 238, 244]
                : e > 0.54
                  ? gold
                  : [242, 242, 246];
        if (e > 0.6 && e <= 0.88 && Math.abs(((Math.atan2(y - cy, x - cx) * 6) / Math.PI) % 1) < 0.04) c = [214, 214, 222];
        s.put(x, y, c);
      }
    const cw = W * 0.34,
      ch2 = H * 0.26,
      bx = cx - cw / 2,
      by = cy - ch2 / 2; // the gold crown in the middle
    for (let y = 0; y < ch2; y++)
      for (let x = 0; x < cw; x++) {
        const u = x / cw,
          v = y / ch2,
          peaks = 0.55 - 0.5 * Math.abs(Math.sin(u * Math.PI * 2.5));
        if (v > peaks || v > 0.62) s.put(bx + x, by + y, v > 0.82 ? goldD : y % 3 === 0 && v > 0.66 ? [250, 220, 120] : gold);
      }
  } else if (o.kind === 'fanpillar') {
    const head = Math.round(Math.min(W, H * 0.6));
    for (let y = head; y < H; y++)
      for (let x = 2; x < W - 2; x++)
        s.put(
          x,
          y,
          x === 2 || x === W - 3
            ? [140, 150, 170]
            : x > W * 0.3 && x < W * 0.7 && y > head + 4 && y < H - 6
              ? [150, 186, 226]
              : [236, 238, 244],
        );
    for (let x = 0; x < W; x++) for (let y = H - 5; y < H; y++) s.put(x, y, [248, 250, 254]);
    frame(0, 0, W, head);
  }
  const c = s.done();
  GYMPIECES.set(key, c);
  return c;
}
function paintSkyHall(map, set, tx, ty, ch) {
  const isl = (x, y) => {
    const c = map.at(x, y);
    return c === '_' || c === 'D';
  };
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const X = tx * T + x,
        Y = ty * T + y;
      // rounded island corners: outside a 6-pixel radius at an outer corner the sky shows
      const R = 6,
        cx0 = !isl(tx - 1, ty) && x < R ? R : !isl(tx + 1, ty) && x > T - 1 - R ? T - 1 - R : null,
        cy0 = !isl(tx, ty - 1) && y < R ? R : !isl(tx, ty + 1) && y > T - 1 - R ? T - 1 - R : null;
      const corner =
        ch !== 'V' && cx0 != null && cy0 != null && Math.hypot(x - cx0, y - cy0) > R && map.at(tx, ty + 1) !== 'W' && ch !== 'D';
      if (ch === 'V' || corner) {
        const v = Y / (map.h * T),
          n = smooth(X, Y * 2, 34, 1201),
          n2 = smooth(X + 400, Y * 2.4, 18, 1202);
        let c = mix([118, 176, 236], [64, 112, 190], v * 0.8);
        if (n > 0.62) c = mix(c, [226, 238, 250], Math.min(1, (n - 0.62) * 5) * 0.55);
        if (n2 > 0.7) c = mix(c, [236, 244, 252], (n2 - 0.7) * 2);
        // the island above: its underside (puffy, shaded) and its shadow on the sky below
        let up = 0;
        for (let k = 1; k <= 22; k++) {
          const yy = Y - k;
          if (yy < 0) break;
          if (isl(Math.floor(X / T), Math.floor(yy / T))) {
            up = k;
            break;
          }
        }
        const bump = Math.round(Math.sin(X * 0.4) * 1.5 + Math.sin(X * 0.13 + ty) * 1.5);
        if (up && up <= 9 + bump) c = up <= 2 ? [196, 212, 232] : up <= 5 + bump ? [168, 188, 220] : [140, 162, 204];
        else if (up && up <= 22) c = mix(c, [30, 60, 120], 0.35 * (1 - (up - 9) / 13));
        if (up && up === 10 + bump) c = [96, 120, 170];
        // the sides of an island: a soft rim on the open sky beside it
        for (const s of [-1, 1])
          for (let k = 1; k <= 3; k++)
            if (isl(Math.floor((X + s * k) / T), ty)) {
              c = mix(c, [210, 224, 242], 0.5 - k * 0.12);
              break;
            }
        set(X, Y, c);
        continue;
      }
      // a cloud island's top: soft whites, puff outlines, a bright rim where the sky begins
      const n = smooth(X, Y, 9, 1203),
        puff = (Math.floor(X / 8 + Math.sin(Y * 0.5)) + Math.floor(Y / 6)) % 3 === 0 && n > 0.55;
      let c = n < 0.35 ? [222, 232, 246] : n < 0.7 ? [236, 242, 252] : [246, 250, 255];
      if (puff) c = [210, 222, 240];
      const eN = !isl(tx, ty - 1) && y < 3,
        eS = !isl(tx, ty + 1) && y > T - 4,
        eW = !isl(tx - 1, ty) && x < 2,
        eE = !isl(tx + 1, ty) && x > T - 3;
      if (eS) c = y === T - 1 ? [150, 170, 206] : [190, 206, 230];
      else if (eN) c = y === 0 ? [176, 196, 226] : [255, 255, 255];
      else if (eW || eE) c = [200, 214, 236];
      if (map.at(tx, ty - 1) === 'W' && y < 4) c = mix(c, [60, 80, 120], 0.3 - y * 0.07);
      if (ch === 'D' && y > 3) c = mix(c, [180, 140, 90], 0.5);
      set(X, Y, c);
    }
}
// a wind lane / conveyor tile (chevrons pointing its way) or a teleport pad (a glowing ring)
function paintPusher(map, set, tx, ty, ch) {
  const belt = map.floor === 'steel',
    wind = map.floor === 'sky';
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const X = tx * T + x,
        Y = ty * T + y;
      if (ch === '*') {
        const d = Math.hypot(x - 7.5, y - 7.5);
        set(
          X,
          Y,
          d < 3
            ? [255, 255, 255]
            : d < 5
              ? [210, 160, 240]
              : d < 7
                ? [150, 90, 200]
                : d < 8
                  ? [60, 30, 90]
                  : (FLOORS[map.floor] || FLOORS.stone)[1],
        );
        continue;
      }
      const [dx, dy] = { '>': [1, 0], '<': [-1, 0], '^': [0, -1], v: [0, 1] }[ch];
      const along = dx ? (dx > 0 ? x : 15 - x) : dy > 0 ? y : 15 - y,
        across = dx ? y : x;
      const chev = (along + Math.abs(across - 7.5)) % 8 < 2;
      set(
        X,
        Y,
        belt
          ? across === 0 || across === 15
            ? [40, 44, 52]
            : chev
              ? [240, 200, 72]
              : [70, 76, 88]
          : wind
            ? chev
              ? [255, 255, 255]
              : [180, 210, 240]
            : chev
              ? [255, 240, 200]
              : [160, 150, 140],
      );
    }
}
// (a room's piece from roomart.js, in the town's own colour where the piece takes one; 2 px clear of a room's side walls)
function roomSprite(kind, map) {
  const RP = roomPixels(kind, TOWN_TONE[String(map.id).split('_')[0]]);
  if (!RP) return null;
  const s = sprite(RP.w, RP.h);
  s.d.set(RP.data);
  const cv = s.done();
  cv.inset = 2;
  return cv;
}
function furnSprite(kind) {
  const S = (w, h) => sprite(w, h);
  kind =
    {
      mat_sailor: 'mat_post',
      mat_big: 'mat_lab',
      tv_house: 'tv_post',
      bed_house: 'bed_post',
      rug_house: 'rug_post',
      mat_house: 'mat_post',
      mat_wren: 'mat_post',
    }[kind] || kind; // (Gemini's town house template shares the post girl's TV, bed and rug)
  if (kind === 'bed') {
    const s = S(16, 30);
    s.rect(0, 0, 16, 30, C.ink);
    s.rect(1, 1, 14, 28, WOOD[2]);
    s.rect(2, 2, 12, 7, [248, 244, 236]);
    s.rect(2, 10, 12, 18, [74, 122, 208]);
    s.rect(2, 10, 12, 3, [106, 154, 232]);
    return s.done();
  }
  if (kind === 'table') {
    const s = S(32, 22);
    s.rect(0, 2, 32, 14, C.ink);
    s.rect(1, 3, 30, 10, WOOD[3]);
    s.rect(1, 13, 30, 2, WOOD[1]);
    s.rect(2, 15, 3, 7, WOOD[1]);
    s.rect(27, 15, 3, 7, WOOD[1]);
    return s.done();
  }
  if (kind === 'tv') {
    const s = S(16, 22);
    s.rect(1, 2, 14, 12, C.ink);
    s.rect(2, 3, 12, 9, [58, 74, 90]);
    s.rect(3, 4, 5, 2, [106, 138, 170]);
    s.rect(0, 14, 16, 8, WOOD[1]);
    s.rect(1, 15, 14, 3, WOOD[2]);
    return s.done();
  }
  if (kind === 'plant') {
    const s = S(14, 22);
    s.rect(3, 14, 8, 8, [154, 90, 58]);
    s.rect(1, 4, 12, 11, TREE_PALS[0][2]);
    s.rect(3, 2, 6, 6, TREE_PALS[0][3]);
    s.rect(4, 3, 2, 2, TREE_PALS[0][4]);
    return s.done();
  }
  if (kind === 'shelf') {
    const s = S(32, 30);
    s.rect(0, 0, 32, 30, C.ink);
    s.rect(1, 1, 30, 28, WOOD[1]);
    for (const y of [3, 12, 21]) {
      s.rect(2, y + 7, 28, 1, WOOD[0]);
      for (let x = 3; x < 29; x += 3)
        s.rect(
          x,
          y + 1,
          2,
          6,
          [
            [192, 64, 64],
            [64, 96, 192],
            [64, 160, 96],
            [224, 176, 64],
          ][(x + y) % 4],
        );
    }
    return s.done();
  }
  if (kind === 'rug') {
    const s = S(32, 24);
    s.rect(0, 0, 32, 24, [184, 74, 74]);
    s.rect(2, 2, 28, 20, [216, 122, 90]);
    s.rect(5, 5, 22, 14, [184, 74, 74]);
    s.rect(14, 10, 4, 4, [240, 200, 112]);
    return s.done();
  }
  if (kind === 'balltable') {
    const s = S(32, 22);
    s.rect(0, 4, 32, 12, C.ink);
    s.rect(1, 5, 30, 8, [236, 232, 222]);
    s.rect(1, 13, 30, 2, [180, 176, 168]);
    s.rect(2, 15, 3, 7, [120, 120, 128]);
    s.rect(27, 15, 3, 7, [120, 120, 128]);
    for (const x of [6, 14, 22]) {
      s.rect(x, 1, 5, 7, C.ink);
      s.rect(x + 1, 2, 3, 3, [150, 220, 230]);
      s.rect(x + 1, 2, 1, 2, [236, 250, 252]);
      s.rect(x + 1, 5, 3, 2, [120, 126, 140]);
    }
    return s.done();
  } // (the starters' capsules: glass domes on metal bases, an original design, not Poké Balls)
  if (kind === 'machine') {
    const s = S(32, 26);
    s.rect(0, 2, 32, 24, C.ink);
    s.rect(1, 3, 30, 22, [150, 160, 176]);
    s.rect(1, 3, 30, 3, [196, 204, 216]);
    s.rect(4, 8, 14, 9, [30, 40, 56]);
    s.rect(5, 9, 6, 2, [90, 220, 140]);
    s.rect(5, 12, 9, 1, [90, 220, 140]);
    for (let i = 0; i < 3; i++)
      s.rect(
        22,
        8 + i * 5,
        6,
        3,
        [
          [232, 72, 64],
          [248, 216, 72],
          [80, 160, 232],
        ][i],
      );
    return s.done();
  }
  if (kind === 'counter') {
    const w = 112,
      s = S(w, 22);
    s.rect(0, 2, w, 20, C.ink);
    s.rect(1, 3, w - 2, 7, [236, 232, 222]);
    s.rect(1, 10, w - 2, 11, [200, 72, 64]);
    s.rect(1, 10, w - 2, 2, [232, 110, 96]);
    for (let x = 8; x < w - 4; x += 16) s.rect(x, 14, 8, 5, [176, 52, 46]);
    return s.done();
  }
  if (kind === 'pc') {
    const s = S(16, 26);
    s.rect(0, 0, 16, 26, C.ink);
    s.rect(1, 1, 14, 24, [180, 186, 200]);
    s.rect(3, 3, 10, 8, [40, 60, 90]);
    s.rect(4, 4, 4, 2, [120, 200, 240]);
    s.rect(3, 14, 10, 2, [120, 126, 140]);
    s.rect(5, 19, 6, 3, [90, 220, 140]);
    return s.done();
  }
  if (kind === 'bench') {
    const s = S(32, 14);
    s.rect(0, 2, 32, 8, C.ink);
    s.rect(1, 3, 30, 5, [96, 140, 210]);
    s.rect(1, 3, 30, 2, [140, 180, 236]);
    s.rect(2, 10, 3, 4, [80, 80, 90]);
    s.rect(27, 10, 3, 4, [80, 80, 90]);
    return s.done();
  }
  if (kind === 'rugc') {
    const s = S(80, 48);
    s.rect(0, 0, 80, 48, [216, 72, 70]);
    s.rect(3, 3, 74, 42, [240, 236, 228]);
    s.rect(36, 10, 8, 28, [216, 72, 70]);
    s.rect(26, 20, 28, 8, [216, 72, 70]);
    return s.done();
  }
  if (kind === 'shelfl') {
    const s = S(32, 18);
    s.rect(0, 2, 32, 16, C.ink);
    s.rect(1, 3, 30, 14, WOOD[2]);
    for (let x = 3; x < 29; x += 4)
      s.rect(
        x,
        5,
        3,
        4,
        [
          [232, 52, 28],
          [60, 100, 200],
          [248, 216, 72],
          [90, 200, 120],
        ][(x >> 2) % 4],
      );
    s.rect(1, 11, 30, 2, WOOD[1]);
    return s.done();
  }
  // Corriden Gym's stairs between floors (2026-11-28): cloud-stone steps, up (narrowing to the wall) or down (a dark stairwell)
  if (kind === 'stairup' || kind === 'stairdown') {
    const s = S(16, 16),
      up = kind === 'stairup';
    s.rect(0, 0, 16, 16, C.ink);
    s.rect(1, 1, 14, 14, up ? [150, 170, 206] : [40, 52, 84]);
    for (let k = 0; k < 4; k++) {
      const y = up ? 1 + k * 4 : 12 - k * 3,
        w = up ? 14 - (3 - k) * 2 : 14 - k * 3,
        x = 8 - w / 2;
      s.rect(x, y, w, 3, up ? [246, 250, 255] : [196, 210, 236]);
      s.rect(x, y + 3, w, 1, up ? [176, 196, 226] : [92, 110, 150]);
    }
    return s.done();
  }
  // the great turbine in the middle of the 2F ring: a hub and three broad blades over the open sky
  if (kind === 'turbine') {
    const s = S(80, 80),
      cx = 40,
      cy = 40;
    for (let y = 0; y < 80; y++)
      for (let x = 0; x < 80; x++) {
        const dx = x - cx,
          dy = y - cy,
          r = Math.hypot(dx, dy),
          a = Math.atan2(dy, dx);
        const blade =
          r > 8 &&
          r < 37 &&
          [0, 1, 2].some((i) => {
            let d = a - ((i * 2 * Math.PI) / 3 + 0.3);
            d = Math.atan2(Math.sin(d), Math.cos(d));
            return Math.abs(d) < 0.32 - r * 0.004;
          });
        if (r < 9) s.rect(x, y, 1, 1, r < 3 ? [240, 138, 58] : r < 8 ? [196, 204, 220] : C.ink);
        else if (blade) s.rect(x, y, 1, 1, r > 35 ? C.ink : (a + 7) % 2.1 < 0.25 ? [150, 160, 182] : [226, 232, 242]);
        else if (r > 37.5 && r < 39.5) s.rect(x, y, 1, 1, [96, 108, 140]);
      }
    return s.done();
  }
  if (kind === 'statue') {
    const s = S(16, 30);
    s.rect(2, 22, 12, 8, [120, 120, 130]);
    s.rect(3, 22, 10, 2, [170, 170, 180]);
    s.rect(4, 6, 8, 16, [150, 150, 162]);
    s.rect(5, 2, 6, 6, [170, 170, 182]);
    s.rect(5, 7, 2, 10, [190, 190, 200]);
    return s.done();
  }
  if (kind === 'sofa') {
    const s = S(32, 20);
    s.rect(0, 2, 32, 16, C.ink);
    s.rect(1, 3, 30, 7, [170, 70, 70]);
    s.rect(1, 10, 30, 7, [200, 90, 86]);
    s.rect(1, 3, 3, 14, [150, 60, 60]);
    s.rect(28, 3, 3, 14, [150, 60, 60]);
    s.rect(5, 11, 10, 1, [230, 130, 120]);
    s.rect(17, 11, 10, 1, [230, 130, 120]);
    s.rect(2, 17, 2, 3, WOOD[0]);
    s.rect(28, 17, 2, 3, WOOD[0]);
    return s.done();
  }
  if (kind === 'stove') {
    const s = S(32, 26);
    s.rect(0, 2, 32, 24, C.ink);
    s.rect(1, 3, 30, 22, [220, 222, 228]);
    s.rect(1, 3, 30, 6, [180, 184, 192]);
    for (const x of [4, 12, 20]) {
      s.rect(x, 4, 6, 4, [60, 60, 66]);
      s.rect(x + 2, 5, 2, 2, [230, 90, 40]);
    }
    s.rect(4, 12, 24, 10, [150, 154, 162]);
    s.rect(5, 13, 22, 3, [190, 194, 202]);
    return s.done();
  }
  if (kind === 'fridge') {
    const s = S(16, 30);
    s.rect(0, 0, 16, 30, C.ink);
    s.rect(1, 1, 14, 28, [236, 240, 246]);
    s.rect(1, 11, 14, 1, [170, 176, 186]);
    s.rect(12, 4, 1, 5, [150, 156, 166]);
    s.rect(12, 14, 1, 8, [150, 156, 166]);
    s.rect(3, 4, 4, 3, [240, 180, 80]);
    return s.done();
  }
  if (kind === 'fireplace') {
    const s = S(32, 30);
    s.rect(0, 0, 32, 30, C.ink);
    s.rect(1, 1, 30, 29, STONE[1]);
    for (let y = 2; y < 29; y += 5) for (let x = 2 + (y % 10 ? 0 : 4); x < 30; x += 8) s.rect(x, y, 7, 4, STONE[2]);
    s.rect(8, 12, 16, 17, [30, 20, 18]);
    s.rect(10, 22, 12, 5, [240, 120, 40]);
    s.rect(12, 19, 8, 4, [250, 200, 80]);
    s.rect(0, 9, 32, 3, WOOD[1]);
    return s.done();
  }
  if (kind === 'dining') {
    const s = S(48, 30);
    s.rect(4, 6, 40, 16, C.ink);
    s.rect(5, 7, 38, 12, WOOD[3]);
    s.rect(5, 19, 38, 2, WOOD[1]);
    s.rect(8, 21, 3, 9, WOOD[1]);
    s.rect(37, 21, 3, 9, WOOD[1]);
    for (const x of [10, 22, 34]) {
      s.rect(x, 0, 6, 6, WOOD[1]);
      s.rect(x + 1, 1, 4, 3, WOOD[2]);
      s.rect(x + 1, 9, 4, 3, [244, 244, 240]);
    }
    return s.done();
  }
  if (kind === 'vase') {
    const s = S(12, 22);
    s.rect(3, 12, 6, 10, [80, 110, 190]);
    s.rect(4, 13, 2, 7, [140, 170, 230]);
    s.rect(2, 4, 8, 8, TREE_PALS[0][2]);
    for (const [x, y, c] of [
      [3, 3, [240, 80, 90]],
      [7, 2, [248, 216, 72]],
      [5, 6, [250, 250, 240]],
    ])
      s.rect(x, y, 2, 2, c);
    return s.done();
  }
  if (kind === 'brazier') {
    const s = S(16, 26);
    s.rect(6, 12, 4, 14, [60, 50, 44]);
    s.rect(2, 8, 12, 5, [120, 90, 40]);
    s.rect(3, 9, 10, 2, [200, 160, 60]);
    s.rect(5, 2, 6, 7, [240, 120, 40]);
    s.rect(6, 0, 4, 5, [255, 210, 90]);
    return s.done();
  }
  if (kind === 'carpet') {
    const s = S(48, 230);
    s.rect(0, 0, 48, 230, [150, 30, 40]);
    s.rect(3, 0, 42, 230, [200, 50, 56]);
    s.rect(6, 0, 2, 230, [240, 200, 90]);
    s.rect(40, 0, 2, 230, [240, 200, 90]);
    return s.done();
  }
  if (kind === 'mat') {
    const s = S(32, 16);
    s.rect(2, 3, 28, 11, [90, 122, 74]);
    s.rect(4, 5, 24, 7, [122, 154, 90]);
    return s.done();
  }
  // the healing house, the store and your home (the Gemini replicas, Sondre 2026-11-30): their own pieces
  const SAGE = [
      [78, 104, 72],
      [118, 150, 112],
      [150, 180, 140],
      [196, 214, 180],
    ],
    OR = [
      [150, 70, 20],
      [222, 120, 36],
      [244, 150, 60],
      [250, 196, 120],
    ],
    CR = [236, 226, 196];
  const pot = (s, x, y) => {
    s.rect(x, y, 10, 9, C.ink);
    s.rect(x + 1, y + 1, 8, 7, [176, 92, 56]);
    s.rect(x, y, 10, 2, [204, 118, 72]);
    s.rect(x + 1, y + 6, 8, 2, [140, 70, 40]);
  };
  const fronds = (s, cx, top, bot) => {
    for (const [dx, len] of [
      [-5, 8],
      [-3, 11],
      [0, 13],
      [3, 11],
      [5, 8],
      [-1, 9],
      [2, 9],
    ])
      for (let k = 0; k < len; k++) {
        const px = cx + Math.round(((dx * k) / len) * 1.2),
          py = bot - k;
        s.rect(px, py, 2, 1, k > len - 3 ? TREE_PALS[0][4] : k % 2 ? TREE_PALS[0][2] : TREE_PALS[0][3]);
      }
  };
  if (kind === 'plant_healing' || kind === 'plant_store' || kind === 'plant_home') {
    const s = S(16, 28);
    fronds(s, 7, 2, 18);
    pot(s, 3, 18);
    return s.done();
  } // a leafy plant in a terracotta pot
  if (kind === 'counter_healing') {
    const w = 112,
      s = S(w, 38); // the sage counter, turning up at its right end; a glass dome with a seedling, jars, papers
    s.rect(0, 16, w, 22, C.ink);
    s.rect(1, 17, w - 2, 6, SAGE[3]);
    s.rect(1, 23, w - 2, 14, SAGE[2]);
    s.rect(1, 23, w - 2, 1, SAGE[1]);
    for (let x = 4; x < w - 18; x += 16) {
      s.rect(x, 26, 12, 9, SAGE[1]);
      s.rect(x + 1, 27, 10, 7, CR);
    }
    s.rect(46, 29, 3, 3, SAGE[0]);
    s.rect(w - 17, 0, 17, 38, C.ink);
    s.rect(w - 16, 1, 15, 8, SAGE[3]);
    s.rect(w - 16, 9, 15, 28, SAGE[2]);
    s.rect(w - 14, 3, 10, 5, CR);
    s.rect(w - 13, 4, 8, 1, [140, 120, 90]);
    s.rect(66, 7, 12, 12, C.ink);
    s.rect(67, 8, 10, 10, [200, 230, 236]);
    s.rect(68, 9, 3, 4, [240, 252, 255]);
    s.rect(71, 12, 2, 5, [80, 140, 60]);
    s.rect(69, 11, 3, 2, [110, 170, 80]);
    s.rect(72, 10, 3, 2, [110, 170, 80]);
    s.rect(64, 17, 16, 2, [150, 110, 60]); // (the glass dome right of the nurse, so she shows)
    for (const [x, col] of [
      [8, [200, 150, 60]],
      [16, [150, 200, 210]],
      [24, [170, 110, 160]],
    ]) {
      s.rect(x, 10, 6, 8, C.ink);
      s.rect(x + 1, 12, 4, 5, col);
      s.rect(x + 1, 11, 4, 1, [140, 100, 60]);
    }
    s.rect(84, 13, 8, 5, [244, 240, 228]);
    s.rect(85, 14, 6, 1, [150, 150, 140]);
    s.rect(92, 11, 4, 7, [120, 160, 110]);
    return s.done();
  }
  if (kind === 'pc_healing') {
    const s = S(16, 30); // a wooden cabinet with a glowing screen on it: where you keep your Pokémon
    s.rect(0, 12, 16, 18, C.ink);
    s.rect(1, 13, 14, 16, WOOD[2]);
    s.rect(1, 13, 14, 2, WOOD[3]);
    s.rect(3, 17, 10, 4, WOOD[1]);
    s.rect(3, 23, 10, 4, WOOD[1]);
    s.rect(7, 18, 2, 1, [220, 190, 90]);
    s.rect(7, 24, 2, 1, [220, 190, 90]);
    s.rect(2, 1, 12, 12, C.ink);
    s.rect(3, 2, 10, 8, [60, 90, 80]);
    s.rect(4, 3, 8, 5, [120, 220, 190]);
    s.rect(4, 3, 3, 1, [220, 255, 240]);
    s.rect(5, 10, 6, 2, [150, 150, 140]);
    return s.done();
  }
  if (kind === 'bench_healing') {
    const s = S(32, 16);
    s.rect(0, 2, 32, 10, C.ink);
    s.rect(1, 3, 30, 8, [110, 124, 150]);
    s.rect(1, 3, 30, 3, [150, 162, 186]);
    s.rect(15, 4, 1, 6, [90, 102, 128]);
    s.rect(2, 12, 3, 4, WOOD[0]);
    s.rect(27, 12, 3, 4, WOOD[0]);
    return s.done();
  }
  if (kind === 'rugc_healing') {
    const s = S(80, 48);
    s.rect(0, 0, 80, 48, [96, 130, 84]);
    s.rect(2, 2, 76, 44, CR);
    s.rect(4, 4, 72, 40, [140, 176, 120]);
    s.rect(6, 6, 68, 36, [126, 162, 108]); // the leaf rug
    for (let y = 0; y < 48; y++)
      for (let x = 0; x < 80; x++) {
        const a = -0.55,
          px = (x - 40) * Math.cos(a) - (y - 24) * Math.sin(a),
          py = (x - 40) * Math.sin(a) + (y - 24) * Math.cos(a),
          t = px / 17,
          half = 7.5 * Math.max(0, 1 - t * t) ** 0.8; // (a pointed leaf, tilted, with its midrib and veins)
        if (Math.abs(t) < 1 && Math.abs(py) < half)
          s.rect(
            x,
            y,
            1,
            1,
            Math.abs(py) > half - 1
              ? [100, 84, 46]
              : Math.abs(py) < 0.6 || (Math.abs((((px - Math.abs(py) * 1.1) % 6) + 6) % 6) < 0.8 && Math.abs(py) < half - 2)
                ? [126, 104, 58]
                : [176, 152, 92],
          );
        else if (t >= 1 && t < 1.25 && Math.abs(py) < 0.7) s.rect(x, y, 1, 1, [100, 84, 46]);
      }
    return s.done();
  }
  if (kind === 'counter_store') {
    const w = 48,
      s = S(w, 34); // the orange and cream counter, turning up at its right end, a till on it
    s.rect(0, 12, w, 22, C.ink);
    s.rect(1, 13, w - 2, 6, CR);
    s.rect(1, 19, w - 2, 14, OR[1]);
    s.rect(1, 19, w - 2, 2, OR[2]);
    for (let x = 3; x < w - 16; x += 11) s.rect(x, 22, 9, 9, OR[2]);
    s.rect(w - 15, 0, 15, 34, C.ink);
    s.rect(w - 14, 1, 13, 10, CR);
    s.rect(w - 14, 11, 13, 22, OR[1]);
    s.rect(w - 12, 14, 9, 16, OR[2]);
    s.rect(w - 13, 2, 9, 7, [110, 110, 120]);
    s.rect(w - 12, 3, 7, 3, [200, 220, 200]);
    s.rect(w - 11, 7, 2, 1, [240, 200, 80]);
    return s.done();
  }
  const jars = (s, x0, y0, w, k) => {
    for (let x = x0; x < x0 + w - 4; x += 5) {
      const col = [
        [200, 60, 50],
        [90, 150, 70],
        [230, 180, 60],
        [120, 100, 170],
        [210, 120, 50],
      ][(Math.floor(x / 5) * 3 + k) % 5];
      s.rect(x, y0, 4, 6, C.ink);
      s.rect(x + 1, y0 + 2, 2, 3, col);
      s.rect(x + 1, y0 + 1, 2, 1, [200, 180, 140]);
    }
  };
  if (kind === 'shelf_store') {
    const s = S(32, 36);
    s.rect(0, 2, 32, 34, C.ink);
    s.rect(1, 3, 30, 32, WOOD[1]); // tall shelves of jars, bottles and sacks, baskets on top
    for (const y of [5, 15, 25]) {
      s.rect(2, y + 8, 28, 2, WOOD[0]);
      jars(s, 3, y + 1, 28, y);
    }
    for (const x of [2, 12, 22]) {
      s.rect(x, 0, 9, 5, C.ink);
      s.rect(x + 1, 1, 7, 3, [196, 160, 100]);
      s.rect(x + 1, 1, 7, 1, [220, 190, 130]);
    }
    return s.done();
  }
  if (kind === 'shelfl_store') {
    const s = S(32, 22);
    s.rect(0, 2, 32, 20, C.ink);
    s.rect(1, 3, 30, 18, OR[1]);
    s.rect(1, 3, 30, 2, OR[3]);
    s.rect(3, 6, 26, 6, [90, 60, 40]);
    jars(s, 4, 6, 26, 1);
    s.rect(3, 13, 26, 6, [90, 60, 40]);
    jars(s, 4, 13, 26, 3);
    return s.done();
  }
  // Alden's lab (the Gemini replica): bookcases with instruments on top, the white table with three glass jars (the starters: teal
  // glass, silver lids, a glowing seed inside, an original design, no balls), the console, plants in blue-grey pots, the woven mat
  if (kind === 'shelf_lab') {
    const s = S(32, 36);
    s.rect(0, 4, 32, 32, C.ink);
    s.rect(1, 5, 30, 30, [150, 100, 56]);
    s.rect(2, 8, 28, 26, [70, 44, 26]);
    s.rect(0, 4, 32, 3, WOOD[2]);
    s.rect(1, 5, 30, 1, WOOD[3]);
    for (const y of [9, 18, 27]) {
      s.rect(2, y + 7, 28, 2, WOOD[0]);
      for (let x = 3; x < 29; x += 3) {
        if (hash(x, y, 1785) < 0.14) {
          s.rect(x, y + 3, 5, 4, [232, 226, 206]);
          s.rect(x, y + 4, 5, 1, [190, 184, 168]);
          x += 3;
          continue;
        }
        const h = 5 + Math.floor(hash(x, y, 1783) * 3),
          col = [
            [150, 60, 50],
            [60, 100, 150],
            [200, 170, 90],
            [70, 130, 80],
            [120, 70, 130],
            [60, 70, 90],
            [180, 90, 60],
            [40, 110, 110],
          ][Math.floor(hash(x, y, 1784) * 8)];
        s.rect(x, y + 7 - h, 2, h, col);
        s.rect(x, y + 8 - h, 2, 1, mix(col, [255, 255, 255], 0.3));
      }
    }
    s.rect(3, 0, 6, 4, [110, 70, 140]);
    s.rect(3, 2, 6, 1, [70, 110, 160]);
    s.rect(12, 1, 3, 3, [120, 120, 130]);
    s.rect(13, 0, 2, 1, [160, 160, 170]);
    s.rect(18, 1, 3, 3, [90, 200, 200]);
    s.rect(19, 0, 1, 1, [200, 240, 240]);
    s.rect(23, 2, 6, 2, [240, 236, 222]);
    s.rect(24, 1, 4, 1, [220, 214, 198]);
    return s.done();
  }
  if (kind === 'balltable_lab') {
    const s = S(32, 26);
    s.rect(0, 8, 32, 10, C.ink);
    s.rect(1, 9, 30, 6, [240, 242, 246]);
    s.rect(1, 9, 30, 1, [255, 255, 255]);
    s.rect(1, 15, 30, 2, [176, 182, 194]);
    s.rect(2, 17, 2, 9, [110, 116, 128]);
    s.rect(28, 17, 2, 9, [110, 116, 128]);
    if (BRAND.pokeBalls) {
      for (const x of [5, 13, 21]) {
        const B = (cx, cy) => {
          for (let y = -3; y <= 3; y++)
            for (let xx = -3; xx <= 3; xx++) {
              const d = xx * xx + y * y;
              if (d > 12) continue;
              s.put(
                cx + xx,
                cy + y,
                d > 8
                  ? C.ink
                  : y === 0 || (y === -1 && Math.abs(xx) <= 1 && false)
                    ? C.ink
                    : y < 0
                      ? xx < -1 && y < -1
                        ? [250, 120, 110]
                        : [220, 44, 40]
                      : xx < -1
                        ? [255, 255, 255]
                        : [232, 232, 238],
              );
            }
          s.put(cx, cy, [250, 250, 250]);
          s.put(cx - 1, cy, C.ink);
          s.put(cx + 1, cy, C.ink);
        };
        B(x + 3, 8);
      }
      return s.done();
    } // (BRAND: Poké Balls on the table in this build; brand.js)
    for (const x of [5, 13, 21]) {
      s.rect(x, 3, 7, 10, C.ink);
      s.rect(x + 1, 3, 5, 2, [196, 202, 212]);
      s.rect(x + 1, 3, 5, 1, [236, 240, 246]);
      s.rect(x + 1, 5, 5, 7, [70, 170, 160]);
      s.rect(x + 1, 5, 1, 7, [150, 226, 216]);
      s.rect(x + 3, 7, 2, 3, [200, 255, 170]);
      s.rect(x + 3, 10, 1, 1, [120, 200, 90]);
      s.rect(x + 1, 11, 5, 1, [40, 110, 110]);
    }
    return s.done();
  }
  if (kind === 'machine_lab') {
    const s = S(32, 32);
    s.rect(0, 0, 32, 28, C.ink);
    s.rect(1, 1, 30, 26, [204, 208, 200]);
    s.rect(1, 1, 30, 2, [232, 234, 228]);
    s.rect(3, 4, 15, 10, [40, 48, 56]);
    s.rect(4, 5, 13, 8, [50, 90, 100]);
    s.rect(5, 6, 5, 2, [120, 190, 200]);
    for (const [x, y, col] of [
      [21, 5, [220, 120, 60]],
      [26, 5, [120, 130, 140]],
      [21, 10, [120, 130, 140]],
      [26, 10, [80, 170, 120]],
    ]) {
      s.rect(x, y, 4, 4, C.ink);
      s.rect(x + 1, y + 1, 2, 2, col);
    }
    s.rect(3, 17, 12, 6, [150, 156, 160]);
    for (let x = 4; x < 14; x += 2) for (const y of [18, 20]) s.rect(x, y, 1, 1, [236, 236, 230]);
    for (const [i, col] of [
      [0, [220, 70, 70]],
      [1, [230, 110, 170]],
      [2, [80, 130, 220]],
      [3, [80, 180, 110]],
    ]) {
      s.rect(17 + (i % 2) * 5, 17 + (i >> 1) * 4, 4, 3, col);
    }
    s.rect(27, 17, 3, 3, [240, 200, 70]);
    s.rect(1, 25, 30, 2, [150, 154, 150]);
    s.rect(2, 28, 2, 4, [90, 94, 100]);
    s.rect(28, 28, 2, 4, [90, 94, 100]);
    return s.done();
  }
  const leafy = (PT) => {
    const s = S(24, 32),
      L = [
        [28, 70, 36],
        [44, 104, 48],
        [70, 140, 60],
        [120, 180, 80],
      ]; // a broad-leafed plant in a blue-grey pot
    for (const [a, len] of [
      [-2.95, 10],
      [-2.55, 12],
      [-2.15, 13],
      [-1.8, 14],
      [-1.35, 14],
      [-0.95, 13],
      [-0.6, 12],
      [-0.2, 10],
      [-1.57, 10],
      [-2.4, 8],
      [-0.75, 8],
    ]) {
      const ca = Math.cos(a),
        sa = Math.sin(a);
      for (let k = 2; k <= len; k++) {
        const w = Math.max(0, Math.round(2.6 * Math.sin((Math.PI * k) / (len + 1))));
        for (let j = -w; j <= w; j++) {
          const px = Math.round(12 + ca * k - sa * j * 0.8),
            py = Math.round(21 + sa * k + ca * j * 0.8);
          if (px >= 0 && px < 24 && py >= 0) s.rect(px, py, 1, 1, j === 0 ? L[3] : j > 0 ? L[1] : L[2]);
        }
      }
    }
    s.rect(7, 21, 10, 10, C.ink);
    s.rect(8, 22, 8, 8, PT[1]);
    s.rect(7, 21, 10, 2, PT[2]);
    s.rect(8, 28, 8, 2, PT[0]);
    const cv = s.done();
    cv.ox = 4;
    return cv;
  };
  if (kind === 'plant_lab')
    return leafy([
      [110, 120, 140],
      [150, 160, 180],
      [196, 204, 220],
    ]);
  if (kind === 'plant_house' || kind === 'plant_wren')
    return leafy([
      [130, 64, 36],
      [170, 90, 54],
      [204, 118, 72],
    ]);
  if (kind === 'mat_lab') {
    const s = S(32, 16);
    s.rect(1, 2, 30, 13, [120, 92, 54]);
    s.rect(2, 3, 28, 11, [196, 160, 104]);
    for (let y = 4; y < 13; y++) for (let x = 3; x < 29; x++) if ((x + y) % 3 === 0) s.rect(x, y, 1, 1, [170, 134, 84]);
    return s.done();
  }
  // the houses (Gemini's town house template, Wren's house, the post girl's house; Sondre 2026-11-30): their own pieces
  const books = (s, x0, x1, y, seed) => {
    for (let x = x0; x < x1; x += 2) {
      const h = 5 + Math.floor(hash(x, y, seed) * 3),
        col = [
          [150, 60, 50],
          [60, 100, 150],
          [200, 170, 90],
          [70, 130, 80],
          [120, 70, 130],
          [60, 70, 90],
          [180, 90, 60],
          [40, 110, 110],
        ][Math.floor(hash(x, y, seed + 1) * 8)];
      s.rect(x, y - h, 2, h, col);
      s.rect(x, y - h, 2, 1, mix(col, [255, 255, 255], 0.3));
      s.rect(x + 1, y - h, 1, h, mix(col, [0, 0, 0], 0.2));
    }
  };
  const bookcase = (w, h, trophy) => {
    const s = S(w, h);
    s.rect(0, 0, w, h, C.ink);
    s.rect(1, 1, w - 2, h - 2, [96, 62, 36]);
    s.rect(1, 1, w - 2, 2, [130, 90, 54]);
    s.rect(3, 4, w - 6, h - 7, [44, 28, 18]);
    for (let k = 0; k < 3; k++) {
      const y = 4 + Math.round(((k + 1) * (h - 7)) / 3);
      s.rect(3, y - 1, w - 6, 1, [110, 72, 42]);
      books(s, 3, trophy && k === 1 ? w - 11 : w - 3, y - 1, 1790 + k);
    }
    if (trophy) {
      const y = 4 + Math.round((2 * (h - 7)) / 3) - 1;
      s.rect(w - 9, y - 7, 5, 3, [236, 196, 70]);
      s.rect(w - 8, y - 4, 3, 1, [200, 160, 50]);
      s.rect(w - 7, y - 3, 1, 2, [200, 160, 50]);
      s.rect(w - 9, y - 1, 5, 1, [170, 130, 40]);
      s.rect(w - 10, y - 7, 1, 2, [236, 196, 70]);
      s.rect(w - 4, y - 7, 1, 2, [236, 196, 70]);
    }
    return s;
  };
  if (kind === 'shelf_house') {
    const cv = bookcase(32, 34).done();
    cv.ox = -4;
    return cv;
  }
  if (kind === 'shelf_wren') return bookcase(32, 32, true).done();
  if (kind === 'table_house') {
    const s = S(32, 30),
      D = [
        [56, 34, 20],
        [90, 58, 34],
        [112, 74, 44],
      ]; // a dark table with two chairs pulled up behind it
    for (const x of [7, 18]) {
      s.rect(x, 0, 8, 12, C.ink);
      s.rect(x + 1, 1, 6, 10, D[1]);
      s.rect(x + 2, 2, 4, 1, D[2]);
      s.rect(x + 2, 5, 4, 1, D[0]);
    }
    s.rect(1, 9, 30, 13, C.ink);
    s.rect(2, 10, 28, 9, D[2]);
    for (let x = 2; x < 30; x += 7) s.rect(x, 10, 1, 9, D[1]);
    s.rect(2, 19, 28, 2, D[0]);
    s.rect(3, 21, 3, 9, D[0]);
    s.rect(26, 21, 3, 9, D[0]);
    return s.done();
  }
  if (kind === 'table_wren') {
    const s = S(40, 24),
      L = [
        [90, 56, 30],
        [150, 100, 56],
        [176, 124, 72],
      ]; // a plain wooden table, a mug and a note on it
    s.rect(0, 2, 40, 14, C.ink);
    s.rect(1, 3, 38, 10, L[2]);
    for (let x = 1; x < 39; x += 9) s.rect(x, 3, 1, 10, L[1]);
    s.rect(1, 13, 38, 2, L[0]);
    s.rect(2, 15, 3, 9, L[0]);
    s.rect(35, 15, 3, 9, L[0]);
    s.rect(10, 5, 4, 4, [230, 230, 224]);
    s.rect(11, 6, 2, 2, [110, 70, 40]);
    s.rect(25, 6, 6, 4, [244, 240, 228]);
    s.rect(26, 7, 4, 1, [150, 150, 140]);
    const cv = s.done();
    cv.ox = 4;
    return cv;
  }
  const crt = (w) => {
    const s = S(w, 26);
    s.rect(2, 0, w - 4, 15, C.ink);
    s.rect(3, 1, w - 6, 13, [70, 72, 80]);
    s.rect(5, 3, w - 10, 9, [40, 56, 60]);
    s.rect(6, 4, 4, 2, [110, 150, 150]);
    s.rect(w - 6, 11, 2, 2, [200, 80, 60]);
    s.rect(0, 15, w, 11, C.ink);
    s.rect(1, 16, w - 2, 8, WOOD[1]);
    s.rect(1, 16, w - 2, 2, WOOD[2]);
    s.rect(3, 20, w - 6, 3, WOOD[0]);
    return s;
  };
  if (kind === 'tv_wren') {
    const cv = crt(22).done();
    cv.ox = -1;
    return cv;
  }
  if (kind === 'tv_post') {
    const cv = crt(20).done();
    cv.ox = -2;
    return cv;
  }
  const bed = (w, h, BL) => {
    const s = S(w, h);
    s.rect(0, 0, w, h, C.ink);
    s.rect(1, 1, w - 2, h - 2, WOOD[1]);
    s.rect(1, 1, w - 2, 5, WOOD[2]);
    s.rect(2, 7, w - 4, 8, [246, 244, 236]);
    s.rect(3, 8, w - 6, 5, [226, 224, 216]);
    s.rect(2, 15, w - 4, h - 19, BL[1]);
    s.rect(2, 15, w - 4, 3, [236, 232, 222]);
    s.rect(2, 18, w - 4, 2, BL[2]);
    for (let y = 22; y < h - 5; y += 5) s.rect(4 + (y % 3), y, w - 10, 1, BL[0]);
    s.rect(1, h - 4, w - 2, 3, WOOD[0]);
    return s;
  };
  if (kind === 'bed_wren') {
    const s = bed(26, 44, [
      [50, 80, 150],
      [74, 112, 190],
      [110, 150, 220],
    ]);
    s.rect(8, 24, 8, 4, [96, 128, 200]);
    const cv = s.done();
    cv.ox = -4;
    return cv;
  } // (the blanket rumpled)
  if (kind === 'bed_post') {
    const cv = bed(22, 38, [
      [50, 80, 150],
      [74, 112, 190],
      [110, 150, 220],
    ]).done();
    cv.ox = -1;
    return cv;
  }
  if (kind === 'rug_wren') {
    const s = S(42, 26),
      Rd = [
        [130, 30, 30],
        [180, 46, 40],
        [200, 60, 50],
      ];
    s.rect(0, 0, 42, 26, Rd[0]);
    s.rect(1, 1, 40, 24, Rd[1]);
    s.rect(3, 3, 36, 20, [210, 170, 80]);
    s.rect(4, 4, 34, 18, Rd[2]);
    for (let x = 6; x < 37; x += 4) {
      s.rect(x, 3, 2, 1, Rd[1]);
      s.rect(x, 22, 2, 1, Rd[1]);
    }
    for (let y = 0; y < 26; y++)
      for (let x = 0; x < 42; x++) {
        const d = Math.hypot(x - 20.5, (y - 12.5) * 1.2);
        if (d < 2.6 || (d < 5 && Math.abs(((Math.atan2(y - 12.5, x - 20.5) * 4) / Math.PI) % 1) < 0.25)) s.rect(x, y, 1, 1, [236, 196, 80]);
      }
    const cv = s.done();
    cv.ox = 6;
    return cv;
  }
  if (kind === 'rug_post') {
    const s = S(44, 28),
      Rd = [
        [120, 30, 26],
        [176, 50, 36],
        [200, 80, 50],
      ];
    s.rect(0, 0, 44, 28, Rd[0]);
    s.rect(1, 1, 42, 26, [214, 150, 80]);
    s.rect(3, 3, 38, 22, Rd[1]);
    for (let y = 3; y < 25; y++)
      for (let x = 3; x < 41; x++) {
        const d = Math.abs(x - 21.5) / 1.6 + Math.abs(y - 13.5);
        if (Math.abs(d - 9) < 0.8 || Math.abs(d - 5) < 0.7 || d < 1.6) s.rect(x, y, 1, 1, [236, 170, 90]);
        else if ((x + y) % 7 === 0 && d > 10) s.rect(x, y, 1, 1, Rd[2]);
      }
    const cv = s.done();
    cv.ox = 12;
    return cv;
  }
  if (kind === 'parcels_post') {
    const s = S(40, 26),
      BX = [
        [150, 110, 70],
        [196, 156, 106],
        [216, 180, 130],
      ]; // parcels tied with string and bundles of letters, stacked at the back
    const box2 = (x, y, w, h) => {
      s.rect(x, y, w, h, C.ink);
      s.rect(x + 1, y + 1, w - 2, h - 2, BX[1]);
      s.rect(x + 1, y + 1, w - 2, 2, BX[2]);
      s.rect(x + Math.floor(w / 2), y + 1, 1, h - 2, [110, 80, 50]);
      s.rect(x + 1, y + Math.floor(h / 2), w - 2, 1, [110, 80, 50]);
    };
    box2(0, 8, 12, 10);
    box2(1, 16, 12, 10);
    box2(2, 0, 10, 9);
    box2(13, 14, 11, 10);
    box2(14, 6, 10, 9);
    for (const [x, y] of [
      [26, 10],
      [27, 17],
      [33, 19],
    ]) {
      s.rect(x, y, 8, 6, C.ink);
      s.rect(x + 1, y + 1, 6, 4, [244, 240, 228]);
      s.rect(x + 1, y + 2, 6, 1, [200, 80, 60]);
      s.rect(x + 3, y + 1, 1, 4, [200, 80, 60]);
    }
    const cv = s.done();
    cv.ox = -4;
    return cv;
  }
  if (kind === 'mat_post') {
    const s = S(30, 14);
    s.rect(0, 1, 30, 12, [120, 92, 54]);
    s.rect(1, 2, 28, 10, [196, 160, 104]);
    for (let y = 3; y < 11; y++) for (let x = 2; x < 28; x++) if ((x + y) % 3 === 0) s.rect(x, y, 1, 1, [170, 134, 84]);
    const cv = s.done();
    cv.ox = -9;
    return cv;
  }
  // the Big House, the Stilt House and the Lantern House (Gemini's rooms, Sondre 2026-11-30)
  if (kind === 'plant_big') {
    const cv = leafy([
      [180, 180, 172],
      [222, 222, 214],
      [244, 244, 238],
    ]);
    cv.ox = -6;
    return cv;
  }
  if (kind === 'plant_stilt' || kind === 'plant_lantern') {
    const cv = leafy([
      [110, 60, 36],
      [150, 84, 50],
      [184, 108, 66],
    ]);
    cv.ox = kind === 'plant_lantern' ? 2 : 4;
    return cv;
  }
  if (kind === 'shelf_big') {
    const s = bookcase(30, 34);
    s.rect(18, 9, 5, 3, [200, 60, 50]);
    s.rect(19, 8, 3, 1, [200, 60, 50]);
    const cv = s.done();
    cv.ox = -3;
    return cv;
  }
  if (kind === 'shelf_stilt') {
    const s = bookcase(28, 36);
    s.rect(3, 0, 22, 3, [96, 92, 84]);
    for (const x of [5, 12, 19]) {
      s.rect(x, 26, 4, 6, C.ink);
      s.rect(x + 1, 27, 2, 4, [200, 190, 150]);
    }
    const cv = s.done();
    cv.ox = -7;
    return cv;
  }
  if (kind === 'table_big') {
    const s = S(40, 32),
      D = [
        [70, 40, 20],
        [112, 70, 38],
        [136, 88, 50],
      ]; // the family table, two chairs on its top side, a bowl and papers
    for (const x of [8, 24]) {
      s.rect(x, 0, 8, 12, C.ink);
      s.rect(x + 1, 1, 6, 10, D[1]);
      s.rect(x + 2, 2, 4, 1, D[2]);
      s.rect(x + 2, 5, 4, 1, D[0]);
    }
    s.rect(0, 9, 40, 15, C.ink);
    s.rect(1, 10, 38, 11, D[2]);
    for (let x = 1; x < 39; x += 8) s.rect(x, 10, 1, 11, D[1]);
    s.rect(1, 21, 38, 2, D[0]);
    s.rect(2, 23, 3, 9, D[0]);
    s.rect(35, 23, 3, 9, D[0]);
    s.rect(9, 13, 6, 4, [90, 110, 150]);
    s.rect(10, 13, 4, 1, [150, 170, 200]);
    s.rect(24, 13, 6, 5, [244, 240, 228]);
    s.rect(28, 15, 5, 4, [232, 228, 214]);
    const cv = s.done();
    cv.ox = -1;
    return cv;
  }
  if (kind === 'table_stilt') {
    const s = S(30, 24),
      G = [
        [60, 58, 52],
        [104, 100, 90],
        [124, 120, 108],
      ];
    s.rect(0, 2, 30, 14, C.ink);
    s.rect(1, 3, 28, 10, G[2]);
    for (let x = 1; x < 29; x += 7) s.rect(x, 3, 1, 10, G[1]);
    s.rect(1, 13, 28, 2, G[0]);
    s.rect(2, 15, 3, 9, G[0]);
    s.rect(25, 15, 3, 9, G[0]);
    s.rect(7, 5, 4, 4, [200, 190, 170]);
    s.rect(8, 6, 2, 2, [90, 60, 40]);
    s.rect(17, 5, 7, 5, [236, 230, 210]);
    s.rect(18, 6, 5, 1, [140, 136, 126]);
    const cv = s.done();
    cv.ox = -2;
    return cv;
  }
  if (kind === 'table_lantern') {
    const s = S(28, 26),
      D = [
        [30, 20, 12],
        [70, 46, 26],
        [92, 62, 36],
      ];
    s.rect(0, 8, 28, 12, C.ink);
    s.rect(1, 9, 26, 8, D[2]);
    s.rect(1, 17, 26, 2, D[0]);
    s.rect(2, 19, 3, 7, D[0]);
    s.rect(23, 19, 3, 7, D[0]);
    s.rect(15, 0, 7, 11, C.ink);
    s.rect(16, 2, 5, 7, [255, 210, 120]);
    s.rect(17, 3, 3, 5, [255, 240, 190]);
    s.rect(16, 0, 5, 2, [60, 44, 26]);
    s.rect(5, 11, 4, 3, [200, 190, 170]);
    const cv = s.done();
    cv.ox = -5;
    return cv;
  }
  if (kind === 'shelfl_lantern') {
    const s = S(34, 22),
      D = [
        [30, 20, 12],
        [70, 46, 26],
        [92, 62, 36],
      ];
    s.rect(0, 10, 34, 12, C.ink);
    s.rect(1, 11, 32, 10, D[1]);
    s.rect(1, 11, 32, 2, D[2]);
    s.rect(3, 15, 28, 4, D[0]);
    for (const x of [4, 14, 24]) {
      s.rect(x, 2, 7, 9, C.ink);
      s.rect(x + 1, 4, 5, 5, [255, 206, 110]);
      s.rect(x + 2, 5, 3, 3, [255, 240, 190]);
      s.rect(x + 1, 2, 5, 2, [60, 44, 26]);
    }
    const cv = s.done();
    cv.ox = 7;
    return cv;
  }
  if (kind === 'mat_stilt') {
    const s = S(44, 16);
    s.rect(0, 1, 44, 14, [110, 96, 60]);
    s.rect(1, 2, 42, 12, [176, 156, 104]);
    for (let y = 3; y < 13; y++) for (let x = 2; x < 42; x++) if (x % 3 === 0 || (x + y) % 5 === 0) s.rect(x, y, 1, 1, [150, 132, 86]);
    for (let x = 1; x < 43; x += 2) {
      s.rect(x, 0, 1, 1, [150, 132, 86]);
      s.rect(x, 15, 1, 1, [150, 132, 86]);
    }
    const cv = s.done();
    cv.ox = -2;
    return cv;
  }
  if (kind === 'mat_lantern') {
    const s = S(28, 14);
    s.rect(0, 0, 28, 14, [40, 30, 20]);
    s.rect(1, 1, 26, 12, [96, 110, 80]);
    s.rect(3, 3, 22, 8, [140, 120, 80]);
    for (let y = 3; y < 11; y++)
      for (let x = 3; x < 25; x++) {
        const d = Math.abs(x - 13.5) / 1.6 + Math.abs(y - 6.5);
        if (Math.abs(d - 3) < 0.6) s.rect(x, y, 1, 1, [70, 90, 60]);
      }
    const cv = s.done();
    cv.ox = -10;
    return cv;
  }
  if (kind === 'toytrain_big') {
    const s = S(22, 12);
    for (const [x, col] of [
      [0, [200, 60, 50]],
      [8, [60, 110, 180]],
      [15, [230, 180, 60]],
    ]) {
      s.rect(x, 2, 7, 7, C.ink);
      s.rect(x + 1, 3, 5, 5, col);
      s.rect(x + 1, 8, 2, 3, [40, 30, 24]);
      s.rect(x + 4, 8, 2, 3, [40, 30, 24]);
    }
    s.rect(2, 0, 2, 3, [60, 50, 40]);
    const cv = s.done();
    cv.ox = 6;
    return cv;
  }
  if (kind === 'toyblocks_big') {
    const s = S(18, 16);
    for (const [x, y, col] of [
      [0, 8, [200, 60, 50]],
      [6, 8, [60, 110, 180]],
      [12, 8, [230, 180, 60]],
      [3, 2, [80, 160, 90]],
      [9, 2, [200, 120, 60]],
    ]) {
      s.rect(x, y, 6, 6, C.ink);
      s.rect(x + 1, y + 1, 4, 4, col);
      s.rect(x + 1, y + 1, 4, 1, mix(col, [255, 255, 255], 0.35));
    }
    const cv = s.done();
    cv.ox = -6;
    return cv;
  }
  if (kind === 'toyhorse_big') {
    const s = S(12, 14);
    s.rect(1, 12, 10, 2, [110, 70, 40]);
    s.rect(2, 5, 8, 5, [190, 140, 80]);
    s.rect(7, 1, 4, 5, [190, 140, 80]);
    s.rect(9, 2, 1, 1, [40, 30, 24]);
    s.rect(3, 10, 2, 2, [150, 100, 56]);
    s.rect(7, 10, 2, 2, [150, 100, 56]);
    s.rect(6, 1, 1, 3, [90, 60, 30]);
    const cv = s.done();
    cv.ox = -2;
    return cv;
  }
  // the Old Sailor's House, Wave Wheels, the Big Windmill and the Weather Tower (Gemini's rooms, Sondre 2026-11-30)
  if (kind === 'plant_sailor') {
    const cv = leafy([
      [160, 164, 170],
      [206, 210, 214],
      [236, 238, 240],
    ]);
    cv.ox = -6;
    return cv;
  }
  if (kind === 'plant_bike') {
    const cv = leafy([
      [110, 60, 36],
      [150, 84, 50],
      [184, 108, 66],
    ]);
    cv.ox = -1;
    return cv;
  }
  if (kind === 'shelf_sailor') {
    const s = bookcase(38, 40);
    s.rect(4, 0, 30, 4, C.ink);
    s.rect(5, 1, 28, 2, [110, 72, 42]);
    s.rect(24, 7, 10, 3, [110, 60, 30]);
    s.rect(25, 10, 8, 1, [80, 44, 22]);
    s.rect(28, 2, 1, 6, [70, 44, 24]);
    s.rect(25, 3, 3, 4, [236, 232, 220]);
    s.rect(29, 3, 4, 4, [236, 232, 220]);
    const cv = s.done();
    cv.ox = -4;
    return cv;
  } // (a model ship on the top shelf)
  if (kind === 'bench_sailor') {
    const s = S(34, 18);
    s.rect(0, 2, 34, 12, C.ink);
    s.rect(1, 3, 32, 7, [70, 100, 150]);
    s.rect(1, 3, 32, 2, [110, 140, 190]);
    s.rect(1, 10, 32, 3, WOOD[1]);
    s.rect(2, 13, 3, 5, WOOD[0]);
    s.rect(29, 13, 3, 5, WOOD[0]);
    const cv = s.done();
    cv.ox = -5;
    return cv;
  }
  if (kind === 'rope_sailor') {
    const s = S(14, 12);
    for (let y = 0; y < 12; y++)
      for (let x = 0; x < 14; x++) {
        const d = Math.hypot((x - 6.5) / 1.15, y - 5.5);
        if (d < 6 && d > 1.5) s.rect(x, y, 1, 1, Math.floor(d * 1.4) % 2 ? [200, 170, 110] : [150, 120, 70]);
      }
    const cv = s.done();
    cv.ox = -3;
    return cv;
  }
  if (kind === 'nets_sailor') {
    const s = S(48, 34); // a fishing net hung in the corner, coiled rope, a barrel, a lantern
    for (let y = 0; y < 22; y++)
      for (let x = 24; x < 46; x++)
        if (((x + y) % 4 === 0 || (x - y + 40) % 4 === 0) && x - 24 > y * 0.5) s.rect(x, y, 1, 1, [150, 150, 130]);
    for (const [cx, cy] of [
      [8, 26],
      [20, 28],
    ])
      for (let y = 0; y < 34; y++)
        for (let x = 0; x < 48; x++) {
          const d = Math.hypot((x - cx) / 1.4, y - cy);
          if (d < 5 && d > 1.2) s.rect(x, y, 1, 1, Math.floor(d * 1.5) % 2 ? [196, 166, 106] : [146, 116, 70]);
        }
    s.rect(32, 14, 14, 20, C.ink);
    s.rect(33, 15, 12, 18, [126, 80, 42]);
    for (const y of [17, 24, 30]) s.rect(33, y, 12, 2, [90, 90, 96]);
    s.rect(36, 15, 1, 18, [100, 60, 30]);
    s.rect(41, 15, 1, 18, [100, 60, 30]);
    s.rect(26, 20, 5, 8, C.ink);
    s.rect(27, 22, 3, 4, [255, 210, 120]);
    s.rect(27, 20, 3, 2, [80, 70, 60]);
    return s.done();
  }
  if (kind === 'counter_bike') {
    const w = 112,
      s = S(w, 44),
      O2 = [
        [160, 70, 20],
        [214, 110, 40],
        [236, 140, 60],
      ],
      F = [
        [70, 90, 110],
        [110, 130, 150],
        [140, 160, 180],
      ]; // the orange-topped counter, its L end at the left; a pump, a till, boxes on a shelf behind
    s.rect(36, 0, 34, 20, C.ink);
    s.rect(37, 1, 32, 18, WOOD[1]);
    s.rect(37, 9, 32, 1, WOOD[0]);
    for (const [x, y, c2] of [
      [39, 3, [200, 160, 110]],
      [47, 2, [180, 120, 70]],
      [57, 4, [200, 160, 110]],
      [40, 11, [150, 120, 90]],
      [52, 11, [200, 160, 110]],
      [61, 11, [170, 110, 60]],
    ]) {
      s.rect(x, y, 7, 6, C.ink);
      s.rect(x + 1, y + 1, 5, 4, c2);
    }
    s.rect(29, 6, 2, 18, [60, 60, 66]);
    s.rect(27, 6, 6, 2, [200, 60, 50]);
    s.rect(6, 7, 14, 37, C.ink);
    s.rect(7, 8, 12, 4, O2[2]);
    s.rect(7, 12, 12, 31, O2[1]);
    s.rect(6, 22, 106, 22, C.ink);
    s.rect(7, 23, 104, 6, O2[2]);
    s.rect(7, 29, 104, 3, O2[0]);
    s.rect(7, 32, 104, 11, F[1]);
    s.rect(7, 32, 104, 1, F[2]);
    for (let x = 22; x < 108; x += 18) {
      s.rect(x, 34, 14, 7, F[0]);
      s.rect(x + 5, 37, 4, 1, F[2]);
    }
    s.rect(24, 17, 12, 8, C.ink);
    s.rect(25, 18, 10, 6, [110, 110, 120]);
    s.rect(26, 19, 8, 2, [200, 220, 200]);
    return s.done();
  }
  if (kind === 'shelfl_bike') {
    const s = S(34, 22);
    s.rect(0, 2, 34, 20, C.ink);
    s.rect(1, 3, 32, 18, [80, 56, 36]);
    s.rect(1, 11, 32, 2, [60, 40, 24]);
    for (const [x, y, r] of [
      [6, 7, 3],
      [14, 7, 3],
      [24, 7, 4],
      [7, 16, 3],
      [16, 16, 2],
      [26, 16, 3],
    ])
      for (let yy = -r; yy <= r; yy++)
        for (let xx = -r; xx <= r; xx++) {
          const d = Math.hypot(xx, yy);
          if (d <= r && d > r - 1.6) s.rect(x + xx, y + yy, 1, 1, [170, 176, 186]);
        }
    const cv = s.done();
    cv.ox = 2;
    return cv;
  }
  if (kind === 'machine_bike') {
    const s = S(38, 32); // the repair stand: a steel base, a post and a clamp holding a wheel, spanners about
    s.rect(4, 22, 32, 8, C.ink);
    s.rect(5, 23, 30, 6, [110, 116, 126]);
    s.rect(5, 23, 30, 1, [160, 166, 176]);
    s.rect(26, 2, 4, 21, C.ink);
    s.rect(27, 3, 2, 20, [150, 156, 166]);
    s.rect(20, 6, 14, 4, [60, 64, 72]);
    for (let y = 0; y < 32; y++)
      for (let x = 0; x < 38; x++) {
        const d = Math.hypot(x - 13, y - 12);
        if ((d > 7.6 && d < 9.6) || (d < 9 && Math.abs(Math.sin(Math.atan2(y - 12, x - 13) * 5)) < 0.1) || d < 1.5)
          s.rect(x, y, 1, 1, d > 8.8 ? [30, 30, 34] : [176, 180, 188]);
      }
    s.rect(2, 29, 7, 2, [150, 156, 166]);
    s.rect(30, 29, 6, 2, [150, 156, 166]);
    const cv = s.done();
    cv.ox = 4;
    return cv;
  }
  const bike = () => {
    const s = S(14, 34);
    for (const cy of [6, 26])
      for (let y = 0; y < 34; y++)
        for (let x = 0; x < 14; x++) {
          const d = Math.hypot((x - 7) * 1.6, y - cy);
          if (d < 7 && d > 5) s.rect(x, y, 1, 1, [30, 30, 34]);
        }
    s.rect(6, 6, 2, 20, [200, 60, 50]);
    s.rect(3, 12, 8, 2, [200, 60, 50]);
    s.rect(2, 10, 3, 2, [40, 40, 46]);
    s.rect(9, 16, 3, 2, [40, 40, 46]);
    return s.done();
  };
  if (kind === 'bikel_bike' || kind === 'biker_bike') return bike();
  if (kind === 'mat_bike') {
    const s = S(30, 14);
    s.rect(0, 0, 30, 14, [24, 24, 28]);
    s.rect(1, 1, 28, 12, [56, 58, 64]);
    for (let y = 2; y < 12; y += 2) s.rect(2, y, 26, 1, [44, 46, 52]);
    const cv = s.done();
    cv.ox = -2;
    return cv;
  }
  if (kind === 'machine_mill') {
    const s = S(66, 46); // the great gear and the thick axle along the back wall, a plain grey clamp bolted on it
    for (let y = 0; y < 46; y++)
      for (let x = 0; x < 66; x++) {
        const dx = x - 33,
          dy = y - 21,
          d = Math.hypot(dx, dy),
          a = Math.atan2(dy, dx),
          tooth = Math.cos(a * 16) > 0.2;
        if (d < 19 + (tooth ? 2 : 0))
          s.rect(
            x,
            y,
            1,
            1,
            d > 19 ? [86, 56, 30] : d > 16 ? [130, 88, 48] : Math.abs(Math.sin(a * 3)) < 0.18 || d < 4 ? [110, 74, 40] : [60, 40, 22],
          );
      }
    for (let y = 0; y < 46; y++)
      for (let x = 0; x < 12; x++) {
        const d = Math.hypot(x - 8, y - 24);
        if (d < 9 + (Math.cos(Math.atan2(y - 24, x - 8) * 10) > 0.2 ? 2 : 0)) s.rect(x, y, 1, 1, d > 9 ? [86, 56, 30] : [120, 80, 44]);
      }
    s.rect(0, 26, 66, 14, C.ink);
    s.rect(1, 27, 64, 12, [140, 96, 54]);
    s.rect(1, 27, 64, 3, [176, 128, 76]);
    for (let x = 6; x < 64; x += 9) s.rect(x, 30, 1, 8, [110, 72, 40]);
    s.rect(24, 20, 20, 26, C.ink);
    s.rect(25, 21, 18, 24, [130, 136, 144]);
    s.rect(25, 21, 18, 3, [176, 182, 190]);
    s.rect(25, 33, 18, 2, [100, 106, 114]);
    for (const [x, y] of [
      [27, 25],
      [39, 25],
      [27, 40],
      [39, 40],
    ]) {
      s.rect(x, y, 2, 2, [80, 84, 92]);
    }
    s.rect(54, 24, 8, 18, C.ink);
    s.rect(55, 25, 6, 16, [100, 104, 112]);
    return s.done();
  }
  if (kind === 'sacks_mill') {
    const s = S(34, 22);
    s.rect(0, 14, 34, 8, C.ink);
    s.rect(1, 15, 32, 6, WOOD[1]);
    for (const [x, y] of [
      [1, 4],
      [11, 3],
      [21, 4],
      [6, 0],
    ]) {
      s.rect(x, y, 11, 12, C.ink);
      s.rect(x + 1, y + 1, 9, 10, [226, 214, 186]);
      s.rect(x + 1, y + 1, 9, 2, [244, 236, 214]);
      s.rect(x + 4, y, 3, 2, [160, 130, 90]);
    }
    const cv = s.done();
    cv.ox = -1;
    return cv;
  }
  if (kind === 'toolrack_mill') {
    const s = S(32, 24);
    s.rect(0, 10, 32, 14, C.ink);
    s.rect(1, 11, 30, 10, WOOD[2]);
    s.rect(1, 11, 30, 2, WOOD[3]);
    s.rect(2, 21, 3, 3, WOOD[0]);
    s.rect(27, 21, 3, 3, WOOD[0]);
    s.rect(0, 0, 32, 3, WOOD[0]);
    for (const x of [4, 10, 16, 22, 28]) {
      s.rect(x, 2, 1, 7, [110, 72, 40]);
      s.rect(x - 1, 2, 3, 3, [150, 156, 166]);
    }
    s.rect(6, 13, 10, 2, [150, 156, 166]);
    s.rect(19, 13, 8, 3, [110, 72, 40]);
    return s.done();
  }
  if (kind === 'table_mill') {
    const s = S(32, 26),
      L = [
        [90, 56, 30],
        [140, 96, 56],
        [164, 116, 70],
      ];
    s.rect(0, 2, 32, 15, C.ink);
    s.rect(1, 3, 30, 11, L[2]);
    for (const y of [6, 10]) s.rect(1, y, 30, 1, L[1]);
    s.rect(1, 14, 30, 2, L[0]);
    s.rect(2, 16, 3, 10, L[0]);
    s.rect(27, 16, 3, 10, L[0]);
    const cv = s.done();
    cv.ox = -3;
    return cv;
  }
  if (kind === 'mat_mill') {
    const s = S(32, 16);
    s.rect(0, 0, 32, 16, [70, 96, 56]);
    s.rect(1, 1, 30, 14, [120, 150, 90]);
    s.rect(3, 3, 26, 10, [134, 164, 100]);
    for (let x = 3; x < 29; x += 3) s.rect(x, 3, 1, 10, [120, 150, 90]);
    return s.done();
  }
  if (kind === 'machine_tower') {
    const s = S(36, 34); // a weather machine: two dish gauges, dials, a box of switches, cables
    s.rect(2, 12, 32, 20, C.ink);
    s.rect(3, 13, 30, 18, [150, 156, 164]);
    s.rect(3, 13, 30, 2, [196, 200, 206]);
    for (const [x, y] of [
      [9, 20],
      [25, 20],
    ])
      for (let yy = -4; yy <= 4; yy++)
        for (let xx = -4; xx <= 4; xx++) {
          const d = Math.hypot(xx, yy);
          if (d < 4.4)
            s.rect(
              x + xx,
              y + yy,
              1,
              1,
              d > 3.4 ? [40, 44, 52] : (xx === 0 && yy < 0) || (yy === 0 && xx > 0 && xx < 3) ? [200, 60, 50] : [236, 236, 230],
            );
        }
    for (const x of [4, 24])
      for (let yy = 0; yy < 12; yy++)
        for (let xx = 0; xx < 10; xx++) {
          const d = Math.hypot(xx - 4.5, (yy - 6) * 1.2);
          if (d < 5) s.rect(x + xx, yy, 1, 1, d > 4 ? [60, 64, 72] : [200, 204, 210]);
        }
    s.rect(14, 26, 8, 4, [60, 64, 72]);
    s.rect(15, 27, 2, 2, [90, 220, 140]);
    s.rect(19, 27, 2, 2, [240, 200, 70]);
    s.rect(0, 30, 6, 2, [30, 34, 40]);
    s.rect(32, 31, 4, 2, [30, 34, 40]);
    const cv = s.done();
    cv.ox = 1;
    return cv;
  }
  if (kind === 'pc_tower') {
    const s = S(16, 34);
    s.rect(0, 0, 16, 34, C.ink);
    s.rect(1, 1, 14, 32, [150, 156, 164]);
    s.rect(3, 3, 10, 8, [30, 40, 50]);
    s.rect(4, 4, 8, 6, [90, 170, 150]);
    s.rect(4, 4, 3, 1, [200, 240, 220]);
    for (let y = 14; y < 30; y += 3) s.rect(3, y, 10, 2, [110, 116, 126]);
    s.rect(5, 15, 2, 1, [90, 220, 140]);
    s.rect(9, 18, 2, 1, [240, 200, 70]);
    return s.done();
  }
  if (kind === 'shelfl_tower') {
    const s = S(32, 20);
    s.rect(0, 6, 32, 14, C.ink);
    s.rect(1, 7, 30, 12, [126, 104, 80]);
    s.rect(1, 7, 30, 2, [160, 136, 106]);
    s.rect(1, 13, 30, 1, [90, 72, 54]);
    s.rect(5, 1, 6, 7, C.ink);
    s.rect(6, 2, 4, 5, [170, 176, 186]);
    s.rect(18, 3, 9, 5, [196, 160, 110]);
    s.rect(4, 15, 8, 3, [120, 126, 136]);
    const cv = s.done();
    cv.ox = -6;
    return cv;
  }
  const crate = (open) => {
    const s = S(28, 32),
      W2 = open
        ? [
            [70, 44, 24],
            [120, 80, 44],
            [150, 104, 60],
          ]
        : [
            [90, 60, 32],
            [170, 120, 70],
            [196, 146, 90],
          ]; // a slatted crate: open ones dark between the slats (the game draws the Pokémon in it)
    s.rect(0, 0, 28, 32, C.ink);
    s.rect(1, 1, 26, 30, open ? [26, 18, 14] : W2[0]);
    s.rect(1, 1, 26, 3, W2[2]);
    s.rect(1, 1, 2, 30, W2[1]);
    s.rect(25, 1, 2, 30, W2[1]);
    for (let y = open ? 18 : 5; y < 30; y += 4) {
      s.rect(3, y, 22, 3, W2[1]);
      s.rect(3, y, 22, 1, W2[2]);
    }
    s.rect(1, 28, 26, 3, W2[0]);
    return s.done();
  };
  if (kind === 'crate_tower') {
    const cv = crate(true);
    cv.ox = 6;
    return cv;
  }
  if (kind === 'crateb_tower') {
    const cv = crate(false);
    cv.ox = 6;
    return cv;
  }
  if (kind === 'mat_tower') {
    const s = S(30, 14);
    s.rect(0, 0, 30, 14, [20, 22, 26]);
    s.rect(1, 1, 28, 12, [44, 48, 54]);
    for (let x = 3; x < 28; x += 3) s.rect(x, 2, 1, 10, [36, 40, 46]);
    const cv = s.done();
    cv.ox = -11;
    return cv;
  }
  if (kind === 'shelf_home') {
    const s = S(32, 38);
    s.rect(0, 0, 32, 38, C.ink);
    s.rect(1, 1, 30, 36, WOOD[1]);
    s.rect(0, 0, 32, 4, WOOD[2]);
    s.rect(1, 1, 30, 1, WOOD[3]); // the carved bookcase
    for (const y of [6, 16, 26]) {
      s.rect(2, y + 8, 28, 2, WOOD[0]);
      for (let x = 3; x < 29; x += 3) {
        const h = 6 + ((x * 7 + y) % 3);
        s.rect(
          x,
          y + 8 - h,
          2,
          h,
          [
            [150, 60, 50],
            [70, 100, 140],
            [200, 170, 90],
            [90, 120, 70],
            [170, 120, 80],
          ][(x + y) % 5],
        );
      }
    }
    return s.done();
  }
  if (kind === 'tv_home') {
    const s = S(32, 26); // an old television on a low stand, a little table of books beside it
    s.rect(0, 14, 20, 12, C.ink);
    s.rect(1, 15, 18, 10, WOOD[1]);
    s.rect(1, 15, 18, 2, WOOD[2]);
    s.rect(3, 19, 6, 4, WOOD[0]);
    s.rect(11, 19, 6, 4, WOOD[0]);
    s.rect(2, 1, 16, 14, C.ink);
    s.rect(3, 2, 14, 12, [90, 90, 96]);
    s.rect(4, 3, 9, 9, [40, 54, 60]);
    s.rect(5, 4, 3, 2, [110, 140, 150]);
    s.rect(14, 4, 2, 2, [200, 200, 200]);
    s.rect(14, 8, 2, 2, [160, 160, 160]);
    s.rect(21, 14, 11, 12, C.ink);
    s.rect(22, 15, 9, 10, WOOD[2]);
    s.rect(23, 17, 7, 3, WOOD[0]);
    s.rect(23, 11, 2, 4, [70, 100, 140]);
    s.rect(25, 12, 2, 3, [150, 60, 50]);
    s.rect(27, 11, 2, 4, [200, 170, 90]);
    return s.done();
  }
  if (kind === 'table_home') {
    const s = S(64, 34); // the table with a teapot and cups, a chair either side and one behind
    const chair = (x, y) => {
      s.rect(x, y, 12, 14, C.ink);
      s.rect(x + 1, y + 1, 10, 4, WOOD[2]);
      s.rect(x + 2, y + 5, 2, 8, WOOD[1]);
      s.rect(x + 8, y + 5, 2, 8, WOOD[1]);
      s.rect(x + 1, y + 8, 10, 2, WOOD[3]);
    };
    chair(26, 0);
    chair(2, 14);
    chair(50, 14);
    s.rect(14, 10, 36, 16, C.ink);
    s.rect(15, 11, 34, 11, WOOD[3]);
    s.rect(15, 22, 34, 3, WOOD[1]);
    s.rect(17, 25, 3, 9, WOOD[1]);
    s.rect(44, 25, 3, 9, WOOD[1]);
    s.rect(26, 13, 12, 7, [240, 236, 226]);
    s.rect(29, 11, 6, 6, C.ink);
    s.rect(30, 12, 4, 4, [236, 232, 222]);
    s.rect(34, 13, 2, 1, [236, 232, 222]);
    for (const x of [19, 41]) {
      s.rect(x, 15, 4, 3, C.ink);
      s.rect(x + 1, 15, 2, 2, [240, 236, 226]);
    }
    s.rect(22, 18, 2, 1, [200, 60, 50]);
    const cv = s.done();
    cv.ox = 0;
    return cv;
  }
  if (kind === 'rug_home') {
    const s = S(56, 30); // the old patterned rug, its fringe at the ends
    for (let y = 0; y < 30; y++)
      for (let x = 0; x < 56; x++) {
        const fr = x < 3 || x > 52;
        if (fr) {
          if (y & 1 && y > 1 && y < 28) s.rect(x, y, 1, 1, [230, 210, 170]);
          continue;
        }
        const u = Math.abs(x - 28),
          v = Math.abs(y - 15),
          d = u / 25 + v / 14,
          edge = x === 3 || x === 52 || y === 0 || y === 29;
        s.rect(
          x,
          y,
          1,
          1,
          edge
            ? [120, 40, 30]
            : y < 3 || y > 26 || x < 6 || x > 49
              ? [200, 140, 70]
              : d < 0.25
                ? [240, 200, 120]
                : d < 0.45
                  ? [150, 50, 40]
                  : d < 0.6
                    ? [220, 120, 60]
                    : (u + v) % 6 === 0
                      ? [240, 200, 120]
                      : [180, 60, 46],
        );
      }
    const cv = s.done();
    cv.ox = 12;
    return cv;
  }
  if (kind === 'bed_home') {
    const s = S(18, 34);
    s.rect(0, 0, 18, 34, C.ink);
    s.rect(1, 1, 16, 32, WOOD[2]);
    s.rect(1, 1, 16, 3, WOOD[3]);
    s.rect(3, 5, 12, 7, [248, 244, 236]);
    s.rect(4, 6, 10, 2, [255, 255, 250]); // the wooden bed, the blue blanket turned down
    s.rect(2, 12, 14, 19, [60, 100, 180]);
    s.rect(2, 12, 14, 3, [236, 232, 222]);
    s.rect(2, 15, 14, 2, [90, 130, 210]);
    s.rect(1, 31, 16, 2, WOOD[1]);
    const cv = s.done();
    cv.ox = 1;
    return cv;
  }
  return null;
}
