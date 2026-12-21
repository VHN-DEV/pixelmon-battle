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

// T: a map tile's size in world pixels. TAU: a full turn in radians.
export const T = 16;
const TAU = Math.PI * 2;

// ---------------------------------------------------------------- noise and colour
/** A repeatable pseudo-random number in [0, 1) for a point and a seed (integers): an integer hash, no state. */
const hash = (x, y, seed = 0) => {
  let hashed = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  hashed = Math.imul(hashed ^ (hashed >>> 13), 1274126177);
  return ((hashed ^ (hashed >>> 16)) >>> 0) / 4294967296;
};
/** Value noise in [0, 1) at a world point: hash() at the corners of a grid of scale-pixel cells, blended with a smoothstep. */
const smooth = (x, y, scale, seed) => {
  const gridX = x / scale,
    gridY = y / scale,
    cellX = Math.floor(gridX),
    cellY = Math.floor(gridY),
    fracX = gridX - cellX,
    fracY = gridY - cellY,
    easeX = fracX * fracX * (3 - 2 * fracX),
    easeY = fracY * fracY * (3 - 2 * fracY);
  const topLeft = hash(cellX, cellY, seed),
    topRight = hash(cellX + 1, cellY, seed),
    bottomLeft = hash(cellX, cellY + 1, seed),
    bottomRight = hash(cellX + 1, cellY + 1, seed);
  return (
    topLeft +
    (topRight - topLeft) * easeX +
    (bottomLeft - topLeft) * easeY +
    (topLeft - topRight - bottomLeft + bottomRight) * easeX * easeY
  );
};
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((rank) => rank / 16); // (4x4 ordered dither)
/** The colour between from (amount 0) and to (amount 1), channel by channel; the channels are not rounded. */
const mix = (from, to, amount) => [
  from[0] + (to[0] - from[0]) * amount,
  from[1] + (to[1] - from[1]) * amount,
  from[2] + (to[2] - from[2]) * amount,
];
/** A CSS rgb() string for a colour; its channels are cut to whole numbers. */
const rgb = (color) => `rgb(${color[0] | 0},${color[1] | 0},${color[2] | 0})`;
// (Discord 2026-12-09, Zale: route 3 at night went black, then patchy. Chrome can drop a big canvas's picture (GPU reset,
//  memory pressure) and says so with 'contextlost'; every map canvas made here counts that, and ow.js repaints the map)
export const ART_LOST = { n: 0 };
/** A new canvas and its 2D context, as [canvas, ctx], image smoothing off; a lost context is counted in ART_LOST.n. */
const makeCanvas = (width, height) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  canvas.addEventListener('contextlost', () => {
    ART_LOST.n++;
  });
  return [canvas, ctx];
};
// a pixel painter on an ImageData-backed sprite
// Returns { c: the canvas, g: its context, put(x, y, color, alpha = 255) (pixels off the sprite are ignored), has(x, y) (is
// that pixel painted), rect(x, y, width, height, color), done() (writes the pixels to the canvas, returns it), d: the pixel bytes, w, h }.
function sprite(w, h) {
  const [canvas, ctx] = makeCanvas(w, h),
    image = ctx.createImageData(w, h),
    pixels = image.data;
  const put = (x, y, color, alpha = 255) => {
    x |= 0;
    y |= 0;
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const offset = (y * w + x) * 4;
    pixels[offset] = color[0];
    pixels[offset + 1] = color[1];
    pixels[offset + 2] = color[2];
    pixels[offset + 3] = alpha;
  };
  const has = (x, y) => x >= 0 && y >= 0 && x < w && y < h && pixels[(y * w + x) * 4 + 3] > 0;
  const rect = (x, y, width, height, color) => {
    for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) put(x + i, y + j, color);
  };
  return {
    c: canvas,
    g: ctx,
    put,
    has,
    rect,
    done: () => {
      ctx.putImageData(image, 0, 0);
      return canvas;
    },
    d: pixels,
    w,
    h,
  };
}

// the palette: the arenas' HGSS route colours, plus the town's own
const PALETTE = {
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
const TALL_GRASS = [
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
  twPre = (color) => {
    const luma = (0.3 * color[0] + 0.59 * color[1] + 0.11 * color[2]) / TWGR[2];
    return color.map((channel) => Math.round(luma + (channel / TWGR[2] - luma) / TWGR[0]));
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
  const tone = smooth(X, Y, 9, 2430),
    speck = hash(X >> 1, Y >> 1, 2431);
  return speck < 0.06 ? IRONCLIFF[1] : speck > 0.97 ? IRONCLIFF[4] : mix(IRONCLIFF[2], IRONCLIFF[3], tone);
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
const BOARDWALK_WOOD = [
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
    wobble = (smooth(x, y, 30, 1500) - 0.5) * 2.4;
  if (ty >= 17.5) return 0;
  if (ty < 2.6) return Math.max(0, Math.min(1, (tx - 26.5 + wobble) / 2.5));
  return Math.max(0, Math.min(1, (tx - 19 + wobble) / 4.5));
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
/** One of palette[1..3] at a world point, picked by two octaves of smooth noise: the soft bands of a ground's middle tones. */
const band = (palette, x, y, scale = 12, seed = 90) => {
  const noise = smooth(x, y, scale, seed) * 0.65 + smooth(x, y, scale / 3, seed + 1) * 0.35;
  return palette[noise < 0.33 ? 1 : noise < 0.62 ? 2 : 3];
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
  const cellSize = (map.scaledBy || 1) * T;
  let nearest = 9,
    glowStrength = 0;
  for (const [cx, cy, rx, ry, glowAmount] of map.lagoons || []) {
    const distance = ((X / cellSize - cx) / rx) ** 2 + ((Y / cellSize - cy) / ry) ** 2;
    if (distance < nearest) {
      nearest = distance;
      glowStrength = glowAmount || 0;
    }
  }
  return glow ? glowStrength : nearest;
}; // (glow: a glow-only zone's strength, 0 for a lagoon)
// The colour of a Route 6 lagoon at a world pixel (lagoonDistance: lagoonQ() there): lighter towards its middle, where the noise
// is high and within a tile of sand; pale streaks where a stretched noise peaks.
const lagoonPx = (map, x, y, X, Y, lagoonDistance, noise) => {
  const tx = Math.floor(X / T),
    ty = Math.floor(Y / T);
  let sand = false;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (map.at(tx + i, ty + j) === 's') sand = true;
  const shallow = Math.max(0, Math.min(1, (noise - 0.35) * 1.6 + (0.6 - lagoonDistance) * 0.8 + (sand ? 0.35 : 0))),
    ripple = smooth(x * 0.5, y * 1.6, 9, 1611);
  return ripple > 0.72 ? [100, 208, 222] : mix([40, 174, 192], [80, 196, 214], shallow);
};
// The ground kinds, each { id, layer, px(x, y, X, Y, f, fields, map), ... }: fields holds the map's field function of each kind
// present (fields.dirt(x, y)); some calls pass null for it, or only x and y. wob and big: how much the kind's edges wobble, in
// small and in large curves; under: more tile letters counted as this kind; at: its field threshold (0.5 if missing); mark: the
// two colours of the little marks scattered over it.
const GL = {
  grass: {
    id: 0,
    layer: 0,
    mark: [PALETTE.grassMark, PALETTE.grassMarkL],
    px: (x, y, X, Y, f, fields, map) => {
      if (map?.id === 'frostmere') return GL.snow.px(x, y, X, Y, 1);
      /* (Frostmere: the cliff tops and lips are deep snow, not turf) */ const tone =
          smooth(x, y, 28, 11) * 0.8 + smooth(x, y, 9, 12) * 0.2,
        ditheredTone = tone + ((X != null ? BAYER[(Y & 3) * 4 + (X & 3)] : 0.5) - 0.5) * 0.18;
      let color =
        ditheredTone < 0.42
          ? PALETTE.grass[1]
          : ditheredTone < 0.62
            ? PALETTE.grass[2]
            : mix(PALETTE.grass[2], PALETTE.grass[3], 0.6); /* (polish: calm, close shades, no blotches) */
      // (shade and sun lie on the grass in two flat steps with a dithered edge, not a smooth fade: under crisp pixel trees and houses the fades
      //  read as 'large soft darker blotches that look like blurred noise, not pixel shading'. The blind judges, 2026-12-06 round 4.)
      const stepShade = (amount) =>
        X == null ? amount : Math.min(1, Math.max(0, Math.floor(amount * 2.5 + 0.5 + (BAYER[(Y & 3) * 4 + (X & 3)] - 0.5) * 0.45)) / 2.5);
      if (X != null) {
        const patch = smooth(x, y, 44, 13);
        if (patch < 0.38)
          color = mix(
            color,
            [50, 104, 16],
            stepShade((0.38 - patch) * (map?.id === 'route1' ? 1.3 : map?.id === 'fenmoor' || map?.id === 'corriden' ? 1.6 : 2.2)),
          ); /* (Corriden, blind round 2: Gemini's shade patches paler) */ /* (Route 1, blind rounds 3 and 5: softer shade patches) */
        else if (patch > 0.66) color = mix(color, [112, 178, 34], stepShade((patch - 0.66) * 1.6));
      } /* (reference B: sun and shade patches) */
      if (X != null) {
        const cellX = X >> 3,
          cellY = Y >> 3,
          cellHash = hash(cellX, cellY, 711);
        if (cellHash > 0.94) {
          const markX = (cellX << 3) + 3,
            markY = (cellY << 3) + 4,
            markDistance = Math.abs(X - markX) + Math.abs(Y - markY);
          if (cellHash > 0.975 && markDistance <= 1 && !GEM_TEMPERATE.has(map?.id) && map?.id !== 'corriden')
            color = markDistance ? [96, 170, 70] : [214, 236, 150];
          else if (cellHash <= 0.975 && map?.id === 'route3') {
            if (cellHash > 0.958) {
              if (markDistance === 0) color = [178, 198, 210];
              else if (markDistance === 1) color = mix(color, [164, 188, 204], 0.4);
            }
          } else if (map?.id === 'mossgrove') {
            if (cellHash > 0.955) {
              if (markDistance === 0) color = mix(color, [196, 216, 224], 0.75);
              else if (markDistance === 1) color = mix(color, [176, 200, 212], 0.3);
            }
          } /* (Corriden, blind round 1: no pale glints in Gemini's lawns) */
          /* (Mossgrove, blind round 2: Gemini's little pale sparkle crosses in the grass, no grey pebbles) */
          /* (blind round 4: fewer of them, greyer) */
          /* (Route 3, blind round 3: Gemini's pale blue specks, not grey pebbles) */ else if (
            cellHash <= 0.975 &&
            X >= markX &&
            X <= markX + 1 &&
            Y === markY
          )
            // (Y === markY always holds here, so this is always the grey pebble)
            color = Y === markY ? [170, 168, 150] : color;
        }
        if (cellHash < 0.22) {
          const bladeX = (cellX << 3) + 1 + Math.floor(hash(cellX, cellY, 712) * 5),
            bladeY = (cellY << 3) + 2 + Math.floor(hash(cellX, cellY, 713) * 5); /* (polish: little blade marks break up the flat green) */
          if (Y === bladeY && (X === bladeX || X === bladeX + 2)) color = mix(color, PALETTE.grassMark, 0.75);
          else if (Y === bladeY - 1 && X === bladeX + 1) color = mix(color, PALETTE.grassMark, 0.55);
          else if (Y === bladeY - 1 && (X === bladeX || X === bladeX + 2) && cellHash < 0.15) color = mix(color, PALETTE.grassMarkL, 0.6);
        }
      }
      const dirtField = fields?.dirt?.(x, y) || 0;
      if (dirtField > 0.43)
        color = mix(
          color,
          [86, 142, 60],
          (X == null ? Math.min(1, (dirtField - 0.43) / 0.07) : dirtField > 0.465 + (BAYER[(Y & 3) * 4 + (X & 3)] - 0.5) * 0.03 ? 1 : 0) *
            0.32,
        ); /* (a soft worn ring where grass meets a path) */
      if (map?.id === 'duskhollow') {
        const shade = smooth(x, y, 26, 1300) * 0.7 + smooth(x, y, 7, 1301) * 0.3;
        color = mix(color, shade < 0.4 ? [20, 56, 66] : shade < 0.62 ? [28, 74, 80] : [42, 96, 94], 0.88);
      } /* (Duskhollow: night teal grass) */
      if (map?.id === 'wyrmscale') {
        const shade = smooth(x, y, 26, 1600) * 0.7 + smooth(x, y, 7, 1601) * 0.3;
        color = mix(color, shade < 0.38 ? [86, 146, 36] : shade < 0.62 ? [112, 172, 44] : [136, 192, 58], 0.72);
      } /* (Wyrmscale: Gemini's sunny lime grass) */
      if (map?.id === 'glimmerglade') {
        const shade = smooth(x, y, 26, 2000) * 0.7 + smooth(x, y, 7, 2001) * 0.3;
        color = mix(
          [80, 154, 50],
          [136, 202, 70],
          Math.max(0, Math.min(1, shade * 1.5 - 0.25)) + ((X != null ? BAYER[(Y & 3) * 4 + (X & 3)] : 0.5) - 0.5) * 0.12,
        );
        {
          const dapple = smooth(x, y, 11, 2003);
          if (dapple > 0.62) color = mix(color, [56, 118, 56], Math.min(0.4, (dapple - 0.62) * 2.2));
        } /* (blind round 1: deeper greens, dappled shade) */ /* (Glimmer Glade, Gemini's Fairy design: a bright spring lawn, sunlit patches, pink petals fallen on it) */
        if (X != null) {
          const petalHash = hash(X >> 2, Y >> 2, 2002);
          if (petalHash < 0.05 && (X & 3) < 2 && (Y & 3) === 1) color = (X & 3) === 0 ? [255, 196, 222] : [244, 150, 190];
          const tuftHash = hash((X / 6) | 0, (Y / 6) | 0, 2007),
            tx = X % 6,
            ty = Y % 6;
          if (tuftHash < 0.3 && ((ty === 4 && (tx === 1 || tx === 3)) || (ty === 3 && tx === 2))) color = mix(color, [44, 104, 40], 0.5);
          else if (tuftHash < 0.3 && ty === 2 && tx === 2) color = mix(color, [176, 224, 110], 0.5);
        }
      } /* (blind round 4: little grass tufts) */
      if (map?.id === 'mirrormere') {
        const shade = smooth(x, y, 26, 1900) * 0.7 + smooth(x, y, 7, 1901) * 0.3;
        color = mix(
          [150, 130, 232],
          [184, 166, 252],
          Math.max(0, Math.min(1, shade * 1.5 - 0.25)) + ((X != null ? BAYER[(Y & 3) * 4 + (X & 3)] : 0.5) - 0.5) * 0.12,
        );
      } /* (blind round 7: a smooth gradient, no blotches) */ /* (Mirrormere: Gemini's soft lavender lawn) */
      if (map?.id === 'breakstone') {
        const shade = smooth(x, y, 26, 1800) * 0.7 + smooth(x, y, 7, 1801) * 0.3;
        color = mix(color, shade < 0.38 ? [110, 124, 30] : shade < 0.62 ? [142, 152, 42] : [176, 176, 62], 0.84);
      } /* (Breakstone: Gemini's warm olive-lime autumn grass) */
      if (map?.id === 'sourmire') {
        const shade = smooth(x, y, 26, 1500) * 0.7 + smooth(x, y, 7, 1501) * 0.3;
        color = mix(
          color,
          shade < 0.5
            ? mix([42, 70, 42], [64, 96, 50], Math.max(0, (shade - 0.25) * 4))
            : mix([64, 96, 50], [96, 124, 60], Math.min(1, (shade - 0.5) * 4)),
          0.86,
        ); /* (Sourmire: dark mossy bog grass, blades of light and dark through it) */
        if (X != null) {
          const bladeHash = hash((X / 5) | 0, (Y / 7) | 0, 1505),
            bladeX = ((X % 5) + Math.floor(bladeHash * 40)) % 5,
            bladeY = ((Y % 7) + Math.floor(bladeHash * 70)) % 7;
          if (bladeHash < 0.22 && bladeX === 2 && bladeY >= 3)
            color = bladeY === 3 ? (bladeHash < 0.2 ? [128, 168, 72] : [106, 148, 62]) : mix(color, [26, 52, 30], 0.5);
          else if (bladeHash > 0.9 && bladeX === 1 && bladeY >= 4) color = mix(color, [24, 48, 28], 0.4);
        }
      }
      if (map?.id === 'sparkfield') {
        const shade = smooth(x, y, 26, 1100) * 0.7 + smooth(x, y, 7, 1101) * 0.3;
        color = mix(color, shade < 0.4 ? [38, 78, 26] : shade < 0.62 ? [78, 130, 38] : [96, 148, 44], 0.66);
      } /* (Sparkfield: storm-dark olive grass) */
      if (map?.id === 'mossgrove')
        color = [
          color[0] + 2,
          color[1] - Math.max(0, color[1] - 148) * 0.4,
          Math.max(0, color[2] - 4),
        ]; /* (Mossgrove, Gemini replica: the woods' grass a touch more olive, its sunlit patches less green, measured) */
      if (map?.id === 'fenmoor')
        color = [
          color[0] - 5,
          color[1] + 1,
          Math.max(0, color[2] - 13),
        ]; /* (Fenmoor, Gemini replica: the marsh grass a purer lime, less blue, measured) */
      if (map?.id === 'ironvale') {
        const shade =
          smooth(x, y, 22, 2400) * 0.7 + smooth(x, y, 6, 2401) * 0.3 + ((X != null ? BAYER[(Y & 3) * 4 + (X & 3)] : 0.5) - 0.5) * 0.14;
        color = shade < 0.4 ? IRONGROUND[1] : shade < 0.6 ? IRONGROUND[2] : mix(IRONGROUND[2], IRONGROUND[3], 0.6);
        color = [
          color[0] * 0.8,
          color[1] * 0.75,
          color[2] * 0.7,
        ]; /* (Ironvale: grey cinder grit, soot patches, rust flecks, a little scrub) */ /* (Gemini's last four pieces: the yards a darker, warmer soot, x0.8/0.75/0.7) */
        if (X != null) {
          const soot = smooth(x, y, 40, 2402);
          if (soot < 0.34) color = mix(color, [44, 40, 40], (0.34 - soot) * 2);
          const fleck = hash(X >> 1, Y >> 1, 2403);
          if (fleck < 0.035) color = [150, 92, 52];
          else if (fleck < 0.07) color = IRONGROUND[0];
          else if (fleck > 0.985) color = [128, 122, 112];
          const scrub = smooth(x, y, 14, 2404);
          if (scrub > 0.84 && hash(X >> 1, Y, 2405) < 0.4) color = mix(color, [80, 92, 52], 0.5);
        }
      } /* (less scrub, darker: Gemini's yards are near bare) */
      if (map?.id === 'mistral') {
        color = mix(color, [196, 212, 196], 0.22);
        color = [color[0] - 20, color[1] - 6, Math.max(0, color[2] - 30)];
      } /* (Gemini replica: the lawns a purer green, measured on the twelve pieces: 135,175,102 -> Gemini about 122,170,83; the fog over them softens it, so the step is larger) */ /* (Mistral Heights: short alpine turf, paled by the height and the fog) */
      if (map?.id === 'brackwater') color = [color[0] - 8, color[1], color[2]]; // (Brackwater, Gemini replica: its lawns a touch more olive, measured on all six pieces: red -8)
      if (map?.id === 'corriden') color = [color[0], Math.min(255, color[1] + 7), color[2] + 10]; // (Corriden, blind round 3: Gemini's lawns a touch brighter and fresher, measured on all six pieces)
      if (map?.id === 'route1')
        color = [
          color[0],
          Math.min(255, color[1] + 8),
          color[2] + 16,
        ]; /* (Route 2's Gemini grass keeps the warmer shared green: measured, blind round 2) */ /* (Route 1, Gemini replica: the grass a touch cooler and fresher; no white sparkle pixels, above) */
      return color;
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
    px: (x, y, X, Y, f, fields, map) => {
      if (map.id === 'duskhollow') {
        // (Duskhollow: the dark wood behind the giant trees, the moon's light pouring through the gap)
        const moonDistance = Math.hypot((x - 17.2 * T) / 1.4, y + 6) / 52,
          noise = smooth(x, y, 9, 1310) * 0.6 + smooth(x, y, 4, 1311) * 0.4,
          moonlight = Math.max(0, 1 - moonDistance);
        const wood = noise < 0.4 ? [6, 12, 24] : noise < 0.6 ? [10, 20, 36] : [16, 30, 50];
        return mix(wood, moonDistance < 0.32 ? [236, 248, 252] : [150, 186, 220], Math.min(1, moonlight * moonlight * 1.6));
      }
      if (map.id === 'mistral') {
        // (Mistral Heights: the sea of clouds far below the town's rim: soft white billows lit from above, pale blue hollows between them, a pale rock lip where the land ends)
        if (f < 0.58) return f < 0.52 ? MISTCLIFF[3] : MISTCLIFF[1];
        const billow = smooth(x, y * 1.5, 52, 2600) * 0.6 + smooth(x, y * 1.5, 20, 2601) * 0.3 + smooth(x, y, 8, 2602) * 0.1,
          billowAbove =
            smooth(x, (y - 8) * 1.5, 52, 2600) * 0.6 + smooth(x, (y - 8) * 1.5, 20, 2601) * 0.3 + smooth(x, y - 8, 8, 2602) * 0.1;
        const top = Math.max(0, Math.min(1, (billow - billowAbove) * 7)); // (the billows' lit tops: brighter where the cloud rises)
        // (the blind judges, round 4: "a smeared, low-contrast blue mush", "soft gradients that clash with the crisp pixel art". The same
        //  billows in four flat tones, their edges an ordered dither, the lit tops plain white)
        const dither = BAYER[(Y & 3) * 4 + (X & 3)] - 0.5,
          level = billow + dither * 0.03,
          tone = level < 0.3 ? 0 : level < 0.38 ? 1 : level < 0.5 ? 2 : 3;
        return tone >= 2 && top + dither * 0.3 > 0.55
          ? [255, 255, 255]
          : [
              [168, 194, 232],
              [198, 214, 242],
              [224, 234, 249],
              [244, 248, 255],
            ][tone];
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
      const cloud = smooth(x, y * 1.4, 40, 1130) * 0.6 + smooth(x, y * 1.4, 16, 1131) * 0.3 + smooth(x, y, 6, 1133) * 0.1,
        cloudAbove = smooth(x, (y - 7) * 1.4, 40, 1130) * 0.6 + smooth(x, (y - 7) * 1.4, 16, 1131) * 0.3;
      const sunBreak = Math.max(0, 1 - Math.abs(x / (map.w * T) - 0.22) * 3.5),
        threshold = 0.3 + sunBreak * 0.28,
        clamp01 = (value) => Math.max(0, Math.min(1, value));
      const cover = clamp01((cloud - threshold) / 0.1),
        under = clamp01((threshold - cloudAbove) / 0.08) * cover,
        body = mix([92, 86, 74], [46, 42, 38], clamp01((cloud - threshold - 0.05) / 0.2));
      const lightColor = mix([150, 130, 86], [255, 240, 160], clamp01(Math.min(1, y / 56) * 0.3 + sunBreak * 0.9));
      return mix(mix(lightColor, body, cover), sunBreak > 0.3 ? [255, 228, 140] : [170, 150, 110], under * 0.8);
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
      const noise = smooth(x, y, 7, 1030) * 0.7 + hash(X, Y, 1031) * 0.3;
      return SCORCH[noise < 0.3 ? 0 : noise < 0.55 ? 1 : noise < 0.8 ? 2 : 3];
    },
  }, // (grass laid over another biome's base: a meadow in the snow, the grass round a desert well)
  dirt: {
    id: 1,
    layer: 2,
    big: 0.24,
    wob: 0.16,
    under: 'pD',
    px: (x, y, X, Y, f, fields, map) =>
      map.id === 'fenmoor'
        ? ((color) => [color[0] - 2, color[1] - 2, Math.max(0, color[2] - 14)])(GL.dirt.px0(x, y, X, Y, f, fields, map))
        : /* (Fenmoor, Gemini replica: the lanes a warmer, less grey tan, measured) */ map.id === 'duskhollow'
          ? mix(GL.dirt.px0(x, y, X, Y, f, fields, map), f >= 0.53 ? [84, 64, 80] : [30, 64, 66], 0.72)
          : map.id === 'breakstone'
            ? mix(GL.dirt.px0(x, y, X, Y, f, fields, map), f >= 0.53 ? [214, 164, 84] : [120, 120, 40], 0.35)
            : /* (Breakstone: Gemini's orange-tan sand) */ map.id === 'sparkfield' && f >= 0.53
              ? mix(GL.dirt.px0(x, y, X, Y, f, fields, map), [96, 74, 46], 0.55)
              : map.id === 'route3' && f >= 0.6
                ? ((color) => [color[0] - 6, color[1] - 3, Math.max(0, color[2] - 9)])(GL.dirt.px0(x, y, X, Y, f, fields, map))
                : map.id === 'mossgrove' && f >= 0.6
                  ? ((color) => [color[0] - 5, color[1] - 3, Math.max(0, color[2] - 7)])(GL.dirt.px0(x, y, X, Y, f, fields, map))
                  : /* (Mossgrove, Gemini replica: its trail a touch darker and more orange, measured; blind round 1: not too dark) */ GEM_TEMPERATE.has(
                        map.id,
                      ) &&
                      map.id !== 'route3' &&
                      f >= 0.6
                    ? /* (Route 3, blind round 1: its Gemini path a touch darker and browner than the shared tan) */ ((color) => [
                        Math.min(255, color[0] + 6),
                        Math.min(255, color[1] + 8),
                        color[2] + 14,
                      ])(GL.dirt.px0(x, y, X, Y, f, fields, map))
                    : GL.dirt.px0(x, y, X, Y, f, fields, map),
    /* (Route 1, blind round 3: the path a little paler and less orange) */ px0: (x, y, X, Y, f, fields, map) => {
      const pathPalette = PATHS[map.biome];
      if (pathPalette)
        return f < 0.56
          ? pathPalette[0]
          : hash(X, Y, 23) < (map.id === 'route7' ? 0.1 : 0.04)
            ? pathPalette[0]
            : /* (Route 7, blind round 2: Gemini's road more speckled) */ band(pathPalette, x, y, 9, 104);
      if (f < 0.53) return BAYER[(Y & 3) * 4 + (X & 3)] < 0.55 ? [64, 112, 30] : [92, 128, 40];
      if (f < 0.6) {
        /* (reference B: a mossy green fringe along the path) */ const fringe = (f - 0.515) / 0.085,
          dither = BAYER[(Y & 3) * 4 + (X & 3)];
        if (dither > fringe * 1.15) return mix(GL.grass.px(x, y, X, Y), [150, 150, 84], 0.3);
        return mix(PALETTE.dirt[0], [190, 158, 100], 0.6 * (1 - fringe));
      }
      /* (polish: worn grass dithers into the path) */ const tone = smooth(x, y, 9, 21) * 0.7 + smooth(x, y, 3, 22) * 0.3,
        speck = hash(X, Y, 23),
        moss = smooth(x, y, 11, 24) * 0.7 + smooth(x, y, 3, 25) * 0.3;
      const mossThreshold = map.id === 'mossgrove' ? 0.8 : 0.78;
      if (moss > mossThreshold) return BAYER[(Y & 3) * 4 + (X & 3)] < (moss - mossThreshold) * 6 ? [80, 124, 36] : [150, 140, 66];
      /* (Mossgrove, blind rounds 1-2: moss patches on the trail a little smaller) */ return speck < 0.035
        ? PALETTE.dirtD
        : speck < 0.05
          ? PALETTE.dirtL
          : PALETTE.dirt[Math.min(2, Math.floor(tone * 3.2))];
    },
  },
  sand: {
    id: 2,
    layer: 3,
    wob: 0.18,
    under: 'sw',
    px: (x, y, X, Y, f, fields, map) => {
      const noise = smooth(x, y, 10, 21) * 0.88 + hash(X, Y, 22) * 0.12;
      let color = PALETTE.sand[Math.min(2, Math.floor(noise * 3.2))];
      if (hash(X, Y, 23) < 0.012) color = PALETTE.sandD;
      if (fields.water && fields.water(x, y) > 0.3 && !GEM_TEMPERATE.has(map.id))
        color = fields.water(x, y) > 0.4 ? PALETTE.sandWet : mix(color, PALETTE.sandWet, 0.5);
      return f < 0.56 ? mix(color, (BIOME_BASE[map.biome] || 'grass') === 'grass' ? PALETTE.grass[0] : PALETTE.sandD, 0.35) : color;
    },
  },
  desert: {
    id: 4,
    layer: 1,
    wob: 0.2,
    mark: [DESERT[1], DESERT[4]],
    px: (x, y, X, Y, f) => {
      const ripple = Math.sin((y + smooth(x, y, 30, 91) * 34) * 0.22);
      let color = band(DESERT, x, y, 18, 92);
      {
        const dunePosition = (y * 0.6 + x * 0.25 + smooth(x, y, 48, 300) * 90) / 38,
          phase = dunePosition - Math.floor(dunePosition);
        if (phase < 0.06) color = DESERT[4];
        else if (phase < 0.2) color = mix(color, DESERT[1], 0.45 * (1 - (phase - 0.06) / 0.14));
      }
      /* (dunes: a lit crest, the lee in shade) */ if (ripple > 0.97) color = DESERT[1];
      else if (ripple > 0.9) color = DESERT[3];
      return f < 0.55 ? DESERT[1] : color;
    },
  },
  snow: { id: 5, layer: 1, wob: 0.2, mark: [SNOW[1], SNOW[4]], px: (x, y, X, Y, f) => (f < 0.55 ? SNOW[1] : band(SNOW, x, y, 16, 93)) },
  paving: {
    id: 14,
    layer: 2.5,
    big: 0.1,
    wob: 0.08,
    px: (x, y, X, Y, f, fields, map) => {
      if (map.id === 'frostmere') {
        if (f < 0.54)
          return [150, 164, 190]; /* (Frostmere: grey-blue granite setts swept clear round the hearth, snow packed in the joints) */
        const row = Math.floor(Y / 8),
          rowX = X + (row % 2) * 6,
          seam = Y % 8 === 7 || rowX % 12 === 11,
          settHash = hash(Math.floor(rowX / 12), row, 2710);
        if (seam) return smooth(x, y, 9, 2712) < 0.55 ? [236, 242, 250] : [96, 108, 128];
        let color = Y % 8 === 0 ? [176, 186, 202] : settHash < 0.3 ? [126, 136, 154] : settHash < 0.75 ? [142, 152, 170] : [158, 166, 182];
        if (smooth(x, y, 14, 2711) < 0.32) color = mix(color, [236, 242, 250], 0.55);
        return color;
      }
      if (map.id === 'mistral') {
        if (f < 0.54) return [150, 154, 160]; /* (Mistral Heights: whitewashed limestone flags in offset rows, pale grey joints) */
        const row = Math.floor(Y / 9),
          rowX = X + (row % 2) * 7,
          seam = Y % 9 === 8 || rowX % 14 === 13,
          flagHash = hash(Math.floor(rowX / 14), row, 2610);
        if (seam) return [176, 180, 188];
        let color = Y % 9 === 0 ? [252, 252, 250] : flagHash < 0.3 ? [222, 224, 226] : flagHash < 0.75 ? [234, 235, 236] : [244, 244, 242];
        if (smooth(x, y, 16, 2611) < 0.3) color = mix(color, [200, 204, 196], 0.35);
        return color;
      }
      if (map.id === 'ironvale') {
        if (f < 0.54) return [40, 40, 46];
        /* (Ironvale: blue-grey granite setts in offset rows, sooty seams) */ const row = Math.floor(Y / 8),
          rowX = X + (row % 2) * 6,
          seam = Y % 8 === 7 || rowX % 12 === 11,
          settHash = hash(Math.floor(rowX / 12), row, 2410);
        if (seam) return [44, 44, 50];
        const SETTS = [
          [92, 94, 104],
          [104, 106, 116],
          [116, 118, 126],
          [138, 140, 146],
        ];
        let color = Y % 8 === 0 ? SETTS[3] : SETTS[settHash < 0.25 ? 0 : settHash < 0.7 ? 1 : 2];
        if (smooth(x, y, 18, 2412) < 0.3) color = mix(color, [60, 58, 60], 0.3);
        return color;
      }
      if (map.id === 'emberfall') {
        if (f < 0.54) return [20, 18, 20];
        /* (Emberfall: black stone streets, setts of basalt in offset rows, dark seams, a little red ash in them) */ const row = Math.floor(
            Y / 7,
          ),
          rowX = X + (row % 2) * 5,
          seam = Y % 7 === 6 || rowX % 10 === 9,
          settHash = hash(Math.floor(rowX / 10), row, 741);
        if (seam) return hash(X, Y, 742) < 0.12 ? [96, 44, 32] : [18, 16, 18];
        const SETTS = [
          [34, 32, 36],
          [42, 40, 44],
          [50, 47, 50],
          [66, 62, 64],
        ];
        return Y % 7 === 0 ? SETTS[3] : SETTS[settHash < 0.25 ? 0 : settHash < 0.65 ? 1 : 2];
      }
      if (map.id === 'duskhollow' && f < 0.56) return GL.grass.px(x, y, X, Y, 1, null, map);
      /* (Duskhollow: a dark kerb round the shrine's paving) */ if (f < 0.54 && map.id !== 'mirrormere' && map.id !== 'glimmerglade')
        return [
          104, 120, 70,
        ]; /* (polish: a plaza of laid stone, offset rows, worn seams; reference B: rings round a fountain, moss in the seams) */
      const PAVING_STONES = [
          [168, 156, 136],
          [186, 174, 152],
          [200, 188, 166],
          [216, 206, 184],
        ],
        fountain = (map.objects || []).find(
          (object) =>
            object.kind === 'fountain' && Math.abs((object.x + object.w / 2) * T - X) < 110 && Math.abs((object.y + 1.5) * T - Y) < 80,
        );
      if (fountain) {
        const cx = (fountain.x + fountain.w / 2) * T,
          cy = (fountain.y + 1.6) * T,
          distance = Math.hypot(X - cx, (Y - cy) * 1.25),
          ring = Math.floor(distance / 9),
          angle = Math.atan2(Y - cy, X - cx),
          segment = Math.floor((angle * (3 + ring * 2)) / Math.PI);
        const seam = distance % 9 < 1.2 || Math.abs(Math.sin((angle * (3 + ring * 2)) / 2)) < 0.06 * (1 + 3 / (ring + 1)),
          ringBand = ring === 4 && distance % 9 > 1.2;
        if (seam) return hash(segment, ring, 733) < 0.3 ? [98, 128, 56] : [142, 132, 114];
        if (ringBand) return [154, 144, 124];
        const stoneHash = hash(segment, ring, 732);
        return PAVING_STONES[stoneHash < 0.2 ? 0 : stoneHash < 0.6 ? 1 : stoneHash < 0.9 ? 2 : 3];
      }
      const row = Math.floor(Y / 7),
        rowX = X + (row % 2) * 5,
        seam = Y % 7 === 6 || rowX % 10 === 9,
        pavingHash = hash(Math.floor(rowX / 10), row, 731);
      if (map.id === 'glimmerglade') {
        // (Glimmer Glade, Gemini's Fairy design: lanes of rounded cream cobbles, pale pink seams, a soft grass edge)
        // Cobbles: one jittered centre per grid cell; a pixel belongs to the nearest centre's cobble, and where the two nearest are
        // about as near (secondNearest - nearest small) it is the seam between two cobbles. The walks below are laid the same way.
        const cobbleCentre = (gx, gy) => [gx * 9 + hash(gx, gy, 2004) * 5, gy * 7 + hash(gx, gy, 2005) * 4];
        let nearest = 1e9,
          secondNearest = 1e9,
          nearestCobble = 0;
        const gx0 = Math.floor(X / 9),
          gy0 = Math.floor(Y / 7);
        for (let j = -1; j <= 1; j++)
          for (let i = -1; i <= 1; i++) {
            const [cx, cy] = cobbleCentre(gx0 + i, gy0 + j),
              cobbleDistance = Math.hypot(X - cx, (Y - cy) * 1.25);
            if (cobbleDistance < nearest) {
              secondNearest = nearest;
              nearest = cobbleDistance;
              nearestCobble = (gx0 + i) * 131 + gy0 + j;
            } else if (cobbleDistance < secondNearest) secondNearest = cobbleDistance;
          }
        if (f < 0.55) return mix(GL.grass.px(x, y, X, Y, 1, null, map), [220, 230, 170], 0.25);
        const cobbleHash = hash(nearestCobble, 0, 2006);
        if (secondNearest - nearest < 1.2) return [214, 186, 172];
        return mix(
          [
            [236, 220, 196],
            [242, 228, 206],
            [248, 238, 218],
            [252, 244, 228],
          ][cobbleHash < 0.3 ? 0 : cobbleHash < 0.6 ? 1 : cobbleHash < 0.9 ? 2 : 3],
          [255, 252, 244],
          nearest < 2.2 ? 0.35 : 0,
        );
      }
      if (map.id === 'mirrormere') {
        // (Mirrormere, Gemini's Psychic design: the rune circle: a white marble ring round a gold-inlaid disc of grey-blue stone; the walks of rounded cream stones)
        const ex = (X + 0.5 - 22.2 * T) / (3.5 * T),
          ey = (Y + 0.5 - 11.6 * T) / (2.45 * T),
          discDistance = Math.hypot(ex, ey);
        if (X > 17 * T && X < 27 * T && Y > 8 * T && Y < 15 * T) {
          if (discDistance > 1) return GL.grass.px(x, y, X, Y, 1, null, map);
          // (discRadius is not used)
          const discRadius = discDistance * 3.5 * T,
            angle = Math.atan2(ey, ex);
          if (discDistance > 0.965) return [176, 164, 190];
          if (discDistance > 0.71) {
            const slab = Math.floor(((angle + Math.PI) / TAU) * 24);
            return Math.abs(Math.sin((angle + Math.PI) * 12)) < 0.07
              ? [204, 196, 210]
              : hash(slab, 0, 1902) < 0.5
                ? [250, 246, 244]
                : [238, 232, 236];
          } // the marble ring in slabs
          if (discDistance > 0.685) return [150, 120, 70];
          if (discDistance > 0.64) return [236, 196, 96];
          if (discDistance > 0.61) return [176, 136, 60]; // the gold rim
          if (discDistance > 0.5 && discDistance < 0.61) {
            const rune = Math.abs(Math.sin(angle * 22));
            return rune > 0.6 && Math.abs(discDistance - 0.555) < 0.03 ? [226, 190, 96] : [84, 92, 122];
          } // the band of runes
          if (discDistance > 0.48) return [226, 190, 96];
          const swirl =
            Math.abs(discDistance - 0.22 - 0.1 * Math.sin(angle * 2 + discDistance * 9)) < 0.025 ||
            (Math.abs(Math.sin(angle * 3 - discDistance * 14)) < 0.05 && discDistance < 0.38);
          if (swirl) return [232, 194, 98]; // the gold swirl in the middle
          return mix([150, 170, 190], [206, 214, 226], smooth(x, y, 6, 1903));
        }
        const cobbleCentre = (gx, gy) => [gx * 10 + hash(gx, gy, 1904) * 6, gy * 8 + hash(gx, gy, 1905) * 5];
        let nearest = 1e9,
          secondNearest = 1e9,
          nearestCobble = 0;
        const gx0 = Math.floor(X / 10),
          gy0 = Math.floor(Y / 8);
        for (let j = -1; j <= 1; j++)
          for (let i = -1; i <= 1; i++) {
            const [cx, cy] = cobbleCentre(gx0 + i, gy0 + j),
              cobbleDistance = Math.hypot(X - cx, (Y - cy) * 1.25);
            if (cobbleDistance < nearest) {
              secondNearest = nearest;
              nearest = cobbleDistance;
              nearestCobble = (gx0 + i) * 131 + gy0 + j;
            } else if (cobbleDistance < secondNearest) secondNearest = cobbleDistance;
          }
        if (f < 0.55) return [200, 184, 230];
        const cobbleHash = hash(nearestCobble, 0, 1906);
        if (secondNearest - nearest < 1.3) return [190, 172, 168];
        return mix(
          [
            [226, 212, 196],
            [236, 224, 208],
            [244, 236, 222],
            [250, 244, 232],
          ][cobbleHash < 0.3 ? 0 : cobbleHash < 0.6 ? 1 : cobbleHash < 0.9 ? 2 : 3],
          [255, 255, 250],
          nearest < 2.5 ? 0.3 : 0,
        );
      }
      if (map.id === 'breakstone') {
        // (Breakstone, Gemini's Fighting design: the sparring ring: grey stone bricks in offset courses, a carved double circle, a low kerb, its south edge a short face)
        const edge = Math.min(X - 14 * T, 21 * T - 1 - X, Y - 10 * T, 15 * T - 1 - Y),
          RING_BRICKS = [
            [138, 134, 124],
            [158, 154, 144],
            [172, 168, 158],
            [188, 184, 172],
          ];
        if (f < 0.55 || edge < 0) return [120, 114, 102];
        if (15 * T - 1 - Y < 4) return 15 * T - 1 - Y === 0 ? [70, 66, 60] : [104, 100, 92];
        if (edge < 2) return edge === 0 ? [98, 94, 86] : [204, 200, 188];
        const distance = Math.hypot(X - 17.5 * T, (Y - 12.4 * T) * 1.25);
        if (Math.abs(distance - 30) < 1 || Math.abs(distance - 35) < 1) return [118, 114, 104];
        if (distance > 30 && distance < 35) return [150, 146, 136];
        const row = Math.floor(Y / 6),
          courseX = X + (row % 2) * 7,
          brickHash = hash(Math.floor(courseX / 14), row, 1806);
        if (Y % 6 === 5 || courseX % 14 === 13) return [124, 120, 110];
        let color = RING_BRICKS[brickHash < 0.2 ? 0 : brickHash < 0.55 ? 1 : brickHash < 0.85 ? 2 : 3];
        if (smooth(x, y, 5, 1807) > 0.74) color = mix(color, [126, 150, 76], 0.35);
        return color;
      }
      if (map.id === 'wyrmscale') {
        // (Wyrmscale, Gemini's Dragon design: pale old flagstones, moss in the seams, a carved ring round the statue; cobbles on the walks)
        const plaza = X >= 5 * T && X < 13 * T && Y >= 7 * T && Y < 13 * T,
          PLAZA_STONES = [
            [150, 142, 124],
            [172, 164, 144],
            [188, 180, 160],
            [204, 196, 176],
          ];
        if (f < 0.55) return [128, 120, 100];
        if (plaza) {
          const distance = Math.hypot(X - 9.5 * T, (Y - 9.6 * T) * 1.15);
          if (Math.abs(distance - 40) < 1.2 || Math.abs(distance - 46) < 1.2) return [120, 112, 96];
          if (distance > 40 && distance < 46) return smooth(x, y, 4, 1605) > 0.62 ? [112, 150, 70] : [160, 152, 132];
          {
            const edge = Math.min(X - 5 * T, 13 * T - 1 - X, Y - 7 * T, 13 * T - 1 - Y);
            if (X >= 8 * T + 2 && X < 11 * T - 2 && Y >= 13 * T - 12) {
              const stepRow = (13 * T - 1 - Y) % 4;
              return X < 8 * T + 4 || X >= 11 * T - 4
                ? [92, 86, 74]
                : stepRow === 3
                  ? [214, 206, 184]
                  : stepRow === 0
                    ? [96, 90, 78]
                    : [170, 162, 142];
            }
            /* (blind round 2: three steps cut into the kerb) */ if (edge < 6) {
              if (13 * T - 1 - Y < 4 && edge === 13 * T - 1 - Y) return Y >= 13 * T - 2 ? [78, 72, 62] : [126, 118, 102];
              return edge === 0 ? [92, 86, 74] : edge === 5 ? [120, 112, 96] : (X + Y * 3) % 14 === 0 ? [120, 112, 96] : [204, 196, 174];
            }
          } // (blind round 1: a raised kerb of long stones round the plaza, its south edge a low face)
          const row = Math.floor(Y / 8),
            flagX = X + (row % 2) * 6,
            stoneHash = hash(Math.floor(flagX / 12), row, 1606);
          if (Y % 8 === 7 || flagX % 12 === 11) return stoneHash < 0.3 || smooth(x, y, 6, 1607) > 0.6 ? [98, 136, 60] : [124, 116, 100];
          let color = PLAZA_STONES[stoneHash < 0.2 ? 0 : stoneHash < 0.55 ? 1 : stoneHash < 0.85 ? 2 : 3];
          if (smooth(x, y, 5, 1608) > 0.7) color = mix(color, [108, 150, 66], 0.55);
          return color;
        }
        const cobbleCentre = (gx, gy) => [gx * 9 + hash(gx, gy, 1609) * 6, gy * 7 + hash(gx, gy, 1610) * 5];
        let nearest = 1e9,
          secondNearest = 1e9,
          nearestCobble = 0;
        const gx0 = Math.floor(X / 9),
          gy0 = Math.floor(Y / 7);
        for (let j = -1; j <= 1; j++)
          for (let i = -1; i <= 1; i++) {
            const [cx, cy] = cobbleCentre(gx0 + i, gy0 + j),
              cobbleDistance = Math.hypot(X - cx, (Y - cy) * 1.2);
            if (cobbleDistance < nearest) {
              secondNearest = nearest;
              nearest = cobbleDistance;
              nearestCobble = (gx0 + i) * 131 + gy0 + j;
            } else if (cobbleDistance < secondNearest) secondNearest = cobbleDistance;
          }
        const cobbleHash = hash(nearestCobble, 0, 1611);
        if (secondNearest - nearest < 1.1) return cobbleHash < 0.25 ? [100, 138, 62] : [118, 110, 94];
        return mix(
          PLAZA_STONES[cobbleHash < 0.3 ? 0 : cobbleHash < 0.6 ? 1 : cobbleHash < 0.9 ? 2 : 3],
          [232, 226, 208],
          nearest < 2 ? 0.15 : 0,
        );
      }
      if (map.id === 'duskhollow') {
        // (Duskhollow's shrine: old blue-grey slabs, cracked, moss in the seams)
        // (blind rounds 2-4: worn slabs laid flat in the ground: medium, irregular, low contrast, moss and grass growing through the gaps; no kerb, no relief)
        const slabCentre = (gx, gy) => [gx * 11 + hash(gx, gy, 1322) * 8, gy * 9 + hash(gx, gy, 1323) * 6];
        let nearest = 1e9,
          secondNearest = 1e9,
          nearestSlab = 0;
        const gx0 = Math.floor(X / 11),
          gy0 = Math.floor(Y / 9);
        for (let j = -1; j <= 1; j++)
          for (let i = -1; i <= 1; i++) {
            const [cx, cy] = slabCentre(gx0 + i, gy0 + j),
              slabDistance = Math.hypot(X - cx, (Y - cy) * 1.2);
            if (slabDistance < nearest) {
              secondNearest = nearest;
              nearest = slabDistance;
              nearestSlab = (gx0 + i) * 131 + gy0 + j;
            } else if (slabDistance < secondNearest) secondNearest = slabDistance;
          }
        const slabHash = hash(nearestSlab, 0, 1324),
          gap = secondNearest - nearest,
          grassPatch = smooth(x, y, 10, 1327);
        if (slabHash < 0.13 || grassPatch > 0.7) return GL.grass.px(x, y, X, Y, 1, null, map); // (a slab gone, grass in its place)
        if (gap < 1.2) return slabHash < 0.5 ? [40, 74, 62] : [52, 58, 76];
        const SHRINE_SLABS = [
          [78, 84, 104],
          [86, 92, 112],
          [94, 100, 120],
          [102, 108, 126],
        ];
        let color = SHRINE_SLABS[slabHash < 0.35 ? 0 : slabHash < 0.65 ? 1 : slabHash < 0.9 ? 2 : 3];
        if (smooth(x, y, 5, 1328) > 0.66) color = mix(color, [56, 96, 74], 0.5);
        return color;
      }
      if (seam) return hash(Math.floor(rowX / 10), row, 734) < 0.18 ? [98, 128, 56] : [142, 132, 114];
      return PAVING_STONES[pavingHash < 0.2 ? 0 : pavingHash < 0.6 ? 1 : pavingHash < 0.9 ? 2 : 3];
    },
  },
  ice: {
    id: 6,
    layer: 5,
    big: 0.2,
    px: (x, y, X, Y, f) => {
      if (f < 0.56) return ICE[0];
      const stripe = (X + Y * 2) % 23;
      return stripe === 0 || stripe === 1 ? ICE[4] : band(ICE, x, y, 20, 94);
    },
  },
  volcanic: {
    id: 7,
    layer: 1,
    wob: 0.18,
    mark: [VOLC[1], VOLC[4]],
    px: (x, y, X, Y, f, fields, map) => {
      const crack = smooth(x, y, 7, 95),
        color = f < 0.55 ? VOLC[1] : crack > 0.48 && crack < 0.5 ? VOLC[0] : band(VOLC, x, y, 14, 96);
      if (!VOLC8.has(map?.id) || map.id === 'emberfall') return color;
      /* (Route 8, Gemini replica: dark pebbles strewn over the floor) */ if (f >= 0.55 && hash((X / 3) | 0, (Y / 3) | 0, 97) < 0.035)
        return hash(X, Y, 98) < 0.3 ? [92, 80, 70] : [34, 28, 24];
      return [color[0] * 0.75, color[1] * 0.68, color[2] * 0.56];
    },
  }, // (Route 8, Gemini replica: the valley floor a darker, warmer brown, measured: 90,77,68 -> Gemini 71,56,41)
  cave: { id: 8, layer: 1, mark: [CAVE[1], CAVE[4]], px: (x, y) => band(CAVE, x, y, 12, 97) },
  seabed: {
    id: 9,
    layer: 1,
    wob: 0.2,
    mark: [SEABED[1], SEABED[4]],
    px: (x, y) => {
      const ripple = Math.sin((x * 0.5 + y + smooth(x, y, 20, 98) * 18) * 0.5);
      return ripple > 0.9 ? SEABED[4] : band(SEABED, x, y, 16, 99);
    },
  },
  cloud: { id: 10, layer: 4, wob: 0.22, px: (x, y, X, Y, f) => (f < 0.56 ? CLOUD[1] : f < 0.62 ? CLOUD[2] : band(CLOUD, x, y, 10, 100)) },
  sky: { id: 11, layer: 0, px: (x, y) => SKY[smooth(x, y, 40, 101) < 0.5 ? 0 : 1] },
  lava: {
    id: 12,
    layer: 6,
    wob: 0.16,
    big: 0.3,
    px: (x, y, X, Y, f, fields, map) => {
      const lavaPalette = VOLC8.has(map?.id) ? R8LAVA : LAVA;
      if (f < 0.57) return VOLC[0];
      if (f < 0.62) return lavaPalette[1];
      if (lavaPalette === R8LAVA) {
        const crust = smooth(x, y, 9, 103) * 0.75 + smooth(x, y, 3, 104) * 0.25;
        const crustThreshold = map.id === 'cinderhorn' ? 0.53 : 0.6;
        if (crust > crustThreshold) return crust > crustThreshold + 0.08 ? [190, 36, 4] : lavaPalette[1];
        /* (Mt. Cinderhorn: more red crust, as Gemini's) */ if (crust < (map.id === 'cinderhorn' ? 0.16 : 0.24)) return lavaPalette[4];
      }
      /* (Route 8, Gemini replica: dark red crust mottling the lava) */ return band(lavaPalette, x, y, 9, 102);
    },
  },
  water: {
    id: 3,
    layer: 7,
    at: 0.55,
    wob: 0.12,
    big: 0.3,
    under: 'qh',
    px: (x, y, X, Y, f, fields, map) => {
      const deep = Math.min(1, (f - 0.55) * 3),
        noise = smooth(x, y, 14, 11),
        // (null on Sourmire, else 0; only compared with null below)
        sourmireFlag = map.id === 'sourmire' ? null : 0,
        waterPalette =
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
                                        : PALETTE.water;
      if (sourmireFlag === null) {
        const dither = BAYER[(Y & 3) * 4 + (X & 3)],
          quantize = (value) => Math.max(0, Math.min(1, Math.floor(value * 4 + dither) / 4)),
          greenStep = quantize(bogGreen(x, y)),
          pinkStep = quantize(Math.max(0, Math.min(1, (11 - x / T) / 6)) * (0.55 + smooth(x, y, 20, 1504) * 0.45)),
          /* (round 4: "a smeared gradient in two hues", "airbrushed, not pixel art": the hues go in four steps with a dithered edge, and so do the swirls) */ bogPalette =
            BOGPURPLE.map((purple, tone) =>
              mix(
                mix(mix(purple, BOGPINK[tone], pinkStep), BOGGREEN[tone], greenStep),
                [
                  [24, 90, 120],
                  [40, 140, 170],
                  [70, 190, 200],
                  [190, 250, 250],
                ][tone],
                Math.max(0, 0.6 - Math.abs(greenStep - 0.45) * 2.2),
              ),
            ),
          swirl = smooth(x + smooth(x, y, 22, 1503) * 40, y, 16, 1502),
          glow =
            swirl * 0.75 +
            (1 - deep) * 0.2 +
            (BAYER[(Y & 3) * 4 + (X & 3)] - 0.5) * 0.1; /* (Sourmire: glowing toxic water, swirls of light through it) */
        if (f < 0.6) return mix(bogPalette[1], bogPalette[2], 0.6);
        const glowLevel = Math.max(0, Math.min(2.6, (glow - 0.14) * 4.2)),
          tone = Math.min(2, Math.floor(glowLevel));
        return (glowLevel - tone) * (tone === 2 ? 0.5 : 1) > 0.5 ? bogPalette[tone + 1] : bogPalette[tone];
      }
      if (map.id === 'saltreach') {
        const SALT_WATER = [
            [78, 202, 208],
            [62, 152, 178],
            [53, 116, 160],
          ],
          shoreBand = Math.max(
            0,
            Math.min(
              2,
              (Y -
                (() => {
                  const tx = Math.floor(X / T);
                  let shoreRow = map.firstWater(tx);
                  while (shoreRow > 0 && map.at(tx, shoreRow - 1) === 'B') shoreRow--;
                  if (map._shore == null) {
                    const firstWaterRows = [];
                    for (let i = 0; i < map.w; i++) {
                      const row = map.firstWater(i);
                      if (row > 0 && row < map.h) firstWaterRows.push(row);
                    }
                    firstWaterRows.sort((a, b) => a - b);
                    map._shore = firstWaterRows.length ? firstWaterRows[firstWaterRows.length >> 1] : 0;
                  }
                  return shoreRow > map._shore + 2
                    ? map._shore
                    : shoreRow; /* (round 4: "a rectangular region of differently tinted water surrounds the lighthouse rock": under a rock the band began again; there the beach's own line holds) */
                })() *
                  T) /
                (0.85 * T) +
                (BAYER[(Y & 3) * 4 + (X & 3)] - 0.5) * 0.35,
            ),
          ),
          bandIndex = Math.min(1, Math.floor(shoreBand)); // (Saltreach, blind round 3: Gemini's harbour water a lighter blue with a bright cyan surf band along the beach, measured on c1_r2; set before the map's grade; round 4: the band starts at the shore, not again under a pier's end)
        return f < 0.6 ? [150, 222, 224] : mix(SALT_WATER[bandIndex], SALT_WATER[bandIndex + 1], shoreBand - bandIndex);
      }
      if (map.id === 'route5') {
        const scale = map.scaledBy || 1;
        if (X >= 30.5 * T * scale && X < 35.5 * T * scale && Y >= 16 * T * scale && Y < 21 * T * scale)
          return f < 0.62 ? [132, 200, 222] : mix([60, 146, 204], [100, 182, 222], noise);
      } // (Route 5, blind round 3: Gemini's tide pool a lighter, clear cyan, not the sea's deep blue)
      if (map.id === 'route4')
        return f < 0.62
          ? waterPalette[3]
          : mix(
              waterPalette[3],
              waterPalette[1],
              Math.max(0, Math.min(1, (deep - 0.45) / 0.45 + (noise - 0.5) * 0.25 + (BAYER[(Y & 3) * 4 + (X & 3)] - 0.5) * 0.3)),
            ); // (Route 4, Gemini replica: a bluer band along the banks, the open water greener; blind round 3: a smooth fade, no darker mottling)
      return f < 0.62 ? waterPalette[3] : waterPalette[deep > 0.85 ? 1 : noise < 0.42 - deep * 0.2 ? 2 : deep < 0.25 ? 3 : 1];
    },
  },
  deep: {
    id: 13,
    layer: 8,
    at: 0.55,
    wob: 0.12,
    px: (x, y, X, Y, f, fields, map) => {
      const reef = smooth(x, y, 26, 301);
      if (f > 0.7 && reef > 0.74 + (BAYER[(Y & 3) * 4 + (X & 3)] - 0.5) * 0.05) {
        // (reefHash is not used)
        const reefHash = hash(X, Y, 302),
          coral = smooth(x, y, 5, 308);
        /* (reef shallows: a soft dithered rim, sand-and-weed floor, a few coral heads) */ if (reef < 0.77)
          return BAYER[(Y & 3) * 4 + (X & 3)] < 0.5 ? [44, 110, 160] : [52, 128, 170];
        if (coral > 0.72) return coral > 0.8 ? [226, 140, 160] : coral > 0.745 ? [196, 96, 132] : [128, 62, 104];
        /* (round 4: "teal blobs speckled with pink noise, like mould". A coral head is a lump now: a dark rim, a body, a lit top; no single-pixel specks) */ if (
          coral < 0.2
        )
          return [40, 104, 120];
        return smooth(x, y, 7, 303) > 0.5 ? [72, 158, 178] : [60, 142, 168];
      }
      const noise = smooth(x, y, 16, 103),
        gridX = x / T - 0.5,
        gridY = y / T - 0.5,
        cellX = Math.floor(gridX),
        cellY = Math.floor(gridY),
        fracX = gridX - cellX,
        fracY = gridY - cellY,
        diveAt = (i, j) => (map.at(i, j) === 'h' ? 1 : 0);
      // how much of a dive spot ('h' tiles) is at this pixel: the four nearest tile centres blended as in smooth(), a little noise added
      const diveField =
          diveAt(cellX, cellY) * (1 - fracX) * (1 - fracY) +
          diveAt(cellX + 1, cellY) * fracX * (1 - fracY) +
          diveAt(cellX, cellY + 1) * (1 - fracX) * fracY +
          diveAt(cellX + 1, cellY + 1) * fracX * fracY +
          (smooth(x, y, 5, 306) - 0.5) * 0.25,
        dive = diveField > 0.45;
      /* (a dive spot: a round dark pool over its tiles) */ if (dive) return noise < 0.5 ? [22, 40, 92] : [30, 52, 110];
      if (f < 0.62) return map.id === 'saltreach' ? [53, 116, 160] : PALETTE.water[1];
      /* (art pass 2026-11-27: the open sea in soft dithered bands and long swells, not flat camouflage patches) */
      const swell = Math.sin((y * 0.55 + x * 0.12 + smooth(x, y, 40, 307) * 14) * 0.9) * 0.5 + 0.5,
        level = noise * 0.75 + swell * 0.25 + (BAYER[(Y & 3) * 4 + (X & 3)] - 0.5) * 0.14;
      if (map.id === 'saltreach') {
        const tx = Math.floor(X / T),
          ty = Math.floor(Y / T);
        let deepAbove = 0;
        while (deepAbove < 3 && 'qh'.includes(map.at(tx, ty - 1 - deepAbove))) deepAbove++; // (round 4: "a perfectly straight horizontal seam separates the light shallow water from the deep water across the whole screen": the harbour's blue thins out into the open sea over three tiles, dithered)
        if ((deepAbove + Y / T - ty) / 3 + (smooth(x, y, 9, 309) - 0.5) * 0.3 < BAYER[(Y & 3) * 4 + (X & 3)] * 0.9 + 0.05)
          return [53, 116, 160];
      }
      const SEA = [
        [30, 64, 140],
        [36, 76, 158],
        [42, 88, 172],
        [50, 100, 186],
      ];
      return level > 0.8 && swell > 0.9 ? [86, 140, 206] : SEA[Math.max(0, Math.min(3, Math.floor(level * 4)))];
    },
  },
};
// (Route 6, Gemini replica: bright cyan lagoons round two islets and under the east cliffs: full over their shallows, a smooth fade at
// the edge, and a softer glow over the open sea round them; the reef's coral keeps its own colours. Blind round 1: no dithered edge)
for (const kind of ['water', 'deep']) {
  const basePx = GL[kind].px;
  GL[kind].px = (x, y, X, Y, f, fields, map) => {
    const color = basePx(x, y, X, Y, f, fields, map);
    if (map?.id !== 'route6') return color;
    const tile = map.at(Math.floor(X / T), Math.floor(Y / T));
    if (tile === 'h' || tile === 'F') return color;
    if (kind === 'deep' && color[0] > 150)
      return color[1] > 180 && color[2] < 140 ? [60, 142, 168] : [Math.min(255, color[0] * 1.08), color[1] * 0.8, color[2] * 0.95]; // (blind round 4: Gemini's coral a brighter pink, no yellow specks)
    if (kind === 'deep' && color[1] > color[2] * 0.72) return [color[0] * 0.85, Math.min(255, color[1] * 1.05), color[2] * 0.97]; // (blind round 1: the reefs a touch greener and brighter)
    const lagoonDistance = lagoonQ(map, X, Y),
      glowAmount = lagoonQ(map, X, Y, true),
      blend =
        kind === 'water' && !glowAmount
          ? Math.max(0, Math.min(1, (1.2 - lagoonDistance) / 0.2))
          : Math.max(0, Math.min(glowAmount || 0.6, (1 - lagoonDistance) / 0.6)); // (blind round 2: the shallows all lagoon, no rim; round 3: only a faint glow over the sea round them, the lagoon keeps its shape)
    return blend > 0 ? mix(color, lagoonPx(map, x, y, X, Y, lagoonDistance, smooth(x, y, 14, 11)), blend) : color;
  };
}
// (Pearlcove, Gemini replica: the shallows round the wreck a clear light cyan, as Gemini's c0_r2; the lagoon by the stilt huts and
// the rest keep the teal of its other pieces; an ellipse round 8.5,32 (9 x 6 tiles before the scaling) with a soft fade)
{
  const basePx = GL.water.px;
  GL.water.px = (x, y, X, Y, f, fields, map) => {
    const color = basePx(x, y, X, Y, f, fields, map);
    if (map?.id !== 'pearlcove') return color;
    const cellSize = (map.scaledBy || 1) * T,
      ellipseDistance = ((X / cellSize - 8.5) / 9) ** 2 + ((Y / cellSize - 32) / 6) ** 2,
      blend = Math.max(0, Math.min(1, (1 - ellipseDistance) / 0.35));
    return blend > 0 ? mix(color, f < 0.62 ? [120, 200, 212] : mix([40, 136, 160], [56, 152, 172], smooth(x, y, 14, 11)), blend) : color;
  };
}
// tall grass of each biome: its blade palette, the dark bed under it and how much it sways
const TALL = {
  g: { pal: TALL_GRASS, floor: [PALETTE.tallFloor, PALETTE.tallFloorD], sway: 1 },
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
// a ground kind's name by its id
const KIND_NAME = Object.fromEntries(Object.entries(GL).map(([name, layer]) => [layer.id, name]));

// ---------------------------------------------------------------- sprites
let SPR = null;
// (the shared tree, tuft and prop pictures are canvases too: a lost picture repainted only the map, so its trees and props stayed
//  blank, "after a white flash trees, objects and Pokémon vanish", 4 + 4 reports 2026-12-15..18. ow.js artCheck drops them as well)
export const dropSprites = () => {
  SPR = null;
};
// (a phone's GPU can drop these small canvases after a battle and keep the ground: one tree's trunk pixel says so. ow.js artLost)
export const spritesLost = () => {
  try {
    const t = SPR?.trees?.[0];
    if (!t?.cv?.width) return false;
    return t.cv.getContext('2d').getImageData(Math.round(t.cw / 2) - 1, t.hh - 7, 1, 1).data[3] === 0;
  } catch {
    return false;
  }
};
/**
 * The shared sprites, made once and kept in SPR: tree crowns (the default set, Route 1, 2 and 3's and Mossgrove's), the tall-grass
 * tufts, a hedge bush, a sign, a mailbox, pines, a cactus, a boulder, a small tree and coral.
 */
function sprites() {
  if (SPR) return SPR;
  // round HGSS trees: overlapping round lobes, lit top-left, ink under each lobe and round the crown, a short trunk
  // Twelve crowns. TH[0..2]: the light above which a pixel takes tone 4, 3 or 2. Optional: TH[3] the strength of a coarse 2 px noise
  // (with a faint fine noise and curved highlight strokes) in place of the fine noise, TH[4] the width of the tone 1 crescent along
  // each lobe's lower edge (2.4), TH[5] the chance a pixel drops a tone (0.1), TH[6] the chance a tone 3 pixel turns tone 4 (0.06).
  const makeTrees = (PALS, TH) => {
    const trees = []; // (PALS, TH: a map's own crown palettes and band thresholds; Route 1's Gemini replica)
    for (let variant = 0; variant < 12; variant++) {
      const palette = PALS[variant % 3],
        crownWidth = 28 + Math.floor(hash(variant, 1, 300) * 12),
        crownHeight = Math.round(crownWidth * (1.05 + hash(variant, 2, 300) * 0.2)),
        padTop = 9,
        canvasWidth = crownWidth + 18,
        canvasHeight = crownHeight + 10 + padTop,
        painter = sprite(
          canvasWidth,
          canvasHeight,
        ); /* (polish 2026-11-27: room for every lobe: the crowns were cut flat at the canvas edge) */
      const trunkX = Math.round(canvasWidth / 2),
        base = canvasHeight - 2;
      for (let y = base - 11; y <= base; y++)
        for (let x = trunkX - 3; x <= trunkX + 2; x++)
          painter.put(x, y, x === trunkX + 2 || x === trunkX - 3 ? [56, 36, 20] : x < trunkX ? [136, 92, 48] : [100, 64, 32]);
      painter.put(trunkX - 4, base, [56, 36, 20]);
      painter.put(trunkX + 3, base, [56, 36, 20]);
      const lobes = [];
      for (let row = 0; row < 3; row++) {
        const rowFraction = (row + 0.5) / 3,
          rowY = padTop + 3 + (crownHeight - 14) * rowFraction,
          rowWidth = crownWidth * (0.6 + 0.4 * Math.sin(rowFraction * Math.PI * 0.85 + 0.3)),
          lobeCount = row + 1;
        for (let i = 0; i < lobeCount; i++)
          lobes.push({
            x: canvasWidth / 2 + (i - (lobeCount - 1) / 2) * (rowWidth / lobeCount) * 0.9 + (hash(variant, row * 7 + i, 301) - 0.5) * 3,
            y: rowY + 2 + (hash(variant, row * 7 + i, 302) - 0.5) * 2,
            r: (rowWidth / (lobeCount + 0.4)) * 0.72 + 4 + hash(variant, row * 7 + i, 303) * 2,
          });
      }
      const insideCrown = (x, y) => lobes.some((lobe) => Math.hypot(x - lobe.x, (y - lobe.y) * 1.08) < lobe.r);
      for (const lobe of lobes)
        for (let y = Math.floor(lobe.y - lobe.r - 1); y <= lobe.y + lobe.r + 1; y++)
          for (let x = Math.floor(lobe.x - lobe.r - 1); x <= lobe.x + lobe.r + 1; x++) {
            const dx = x + 0.5 - lobe.x,
              dy = y + 0.5 - lobe.y,
              distance = Math.hypot(dx, dy * 1.08);
            if (distance > lobe.r) continue;
            const light =
              0.55 -
              (dx * 0.45 + dy * 0.6) / lobe.r +
              (TH[3] == null
                ? (hash(x, y, variant) - 0.5) * 0.22
                : (hash(x >> 1, y >> 1, variant) - 0.5) * TH[3] +
                  (hash(x, y, variant) - 0.5) * 0.06 +
                  Math.sin(distance * 0.9 + hash(Math.round(lobe.x), Math.round(lobe.y), variant + 11) * 6) * 0.05) -
              Math.max(0, (y - padTop) / crownHeight - 0.3) * 1.1 -
              Math.max(0, (x - canvasWidth / 2) / canvasWidth) *
                0.6; /* (reference B: the crown lit as one mass from the top left; its lower and right lobes in shade) */
            let tone = light > TH[0] ? 4 : light > TH[1] ? 3 : light > TH[2] ? 2 : 1; // (reference B: most of the crown in deep green, only the sunlit top golden)
            if (distance > lobe.r - 1.3 && dy > -lobe.r * 0.2) tone = 0;
            else if (distance > lobe.r - (TH[4] || 2.4) && dy > lobe.r * 0.25) tone = Math.min(tone, 1);
            if (tone >= 2 && hash(x, y, variant + 7) < (TH[5] ?? 0.1)) tone--;
            if (tone === 3 && hash(x >> 1, y >> 1, variant + 9) < (TH[6] ?? 0.06))
              tone = 4; /* (blind A/B round 2: dithered ochre speckle highlights, as the reference) */
            painter.put(x, y, palette[tone]);
          }
      const snap = new Uint8ClampedArray(painter.d);
      for (let y = 0; y < canvasHeight; y++)
        for (let x = 0; x < canvasWidth; x++) {
          if (snap[(y * canvasWidth + x) * 4 + 3]) continue;
          if (
            [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1],
            ].some(([dx, dy]) => {
              const X = x + dx,
                Y = y + dy;
              return (
                X >= 0 &&
                Y >= 0 &&
                X < canvasWidth &&
                Y < canvasHeight &&
                snap[(Y * canvasWidth + X) * 4 + 3] &&
                insideCrown(X + 0.5, Y + 0.5)
              );
            })
          )
            painter.put(x, y, palette[0]);
        }
      trees.push({ cv: painter.done(), cw: canvasWidth, hh: canvasHeight, w: crownWidth, split: canvasHeight - 13 }); // (the whole crown sways over the trunk: a split through the crown tore it by a pixel)
    }
    return trees;
  };
  const trees = makeTrees(TREE_PALS, [1.1, 0.8, 0.34]),
    treesR1 = makeTrees(R1_TREE_PALS, [1.12, 0.98, 0.52, 0.2, 3.6, 0.04, 0.045]),
    treesR2 = makeTrees(R2_TREE_PALS, [1.06, 0.72, 0.4, 0.2, 3.6, 0.04, 0.045]),
    treesR3 = makeTrees(R3_TREE_PALS, [1.1, 0.8, 0.36, 0.2, 3.6, 0.04, 0.05]),
    treesMoss = makeTrees(
      MOSS_TREE_PALS,
      [1.12, 0.9, 0.46, 0.2, 3.6, 0.04, 0.045],
    ); /* (Route 2, blind round 1: more of each crown in the lit lime mid) */ /* (blind round 2: smooth highlight strokes along each crown's curve, less speckle, a deeper shade crescent under each rim) */
  // tall-grass tufts (10 x 11): a scalloped clump of leaf tips, light at the tips, dark at the foot, a crease in each valley
  const tuft = (profile, palette) => {
    const painter = sprite(10, 11);
    for (let x = 0; x < 10; x++) {
      const top = profile[x],
        isPeak = (x === 0 || profile[x - 1] >= top) && (x === 9 || profile[x + 1] >= top),
        isValley = x > 0 && profile[x - 1] < top && x < 9 && profile[x + 1] < top,
        isLit = x > 0 && profile[x - 1] > top;
      for (let y = top; y < 11; y++) {
        const depth = y - top;
        let color =
          depth === 0
            ? isValley
              ? palette[0]
              : isPeak || isLit
                ? palette[4]
                : palette[3]
            : depth <= 2
              ? isLit || isPeak
                ? palette[3]
                : palette[2]
              : depth <= 5
                ? palette[2]
                : palette[1];
        if (x === 0 || x === 9) color = depth === 0 ? palette[1] : palette[depth > 4 ? 0 : 1];
        if (depth >= 1 && depth <= 2 && isValley) color = palette[1];
        painter.put(x, y, color);
      }
    }
    return painter.done();
  };
  const PROFILES = [
    [4, 2, 0, 2, 4, 3, 1, 3, 5, 7],
    [6, 3, 1, 3, 2, 0, 2, 4, 3, 5],
    [3, 1, 3, 5, 3, 1, 0, 2, 4, 6],
    [5, 3, 2, 0, 2, 4, 2, 1, 3, 5],
  ];
  const tuftCache = new Map(),
    // the four tufts (one per profile) in a tall-grass palette, made once per palette
    tuftSet = (palette) => {
      if (!tuftCache.has(palette))
        tuftCache.set(
          palette,
          PROFILES.map((profile) => tuft(profile, palette)),
        );
      return tuftCache.get(palette);
    };
  const tufts = tuftSet(TALL_GRASS);
  // a hedge bush (14 x 13)
  const bush = (() => {
    const painter = sprite(14, 13),
      palette = TREE_PALS[1];
    for (let y = 0; y < 13; y++)
      for (let x = 0; x < 14; x++) {
        const dx = x + 0.5 - 7,
          dy = y + 0.5 - 7,
          distance = Math.hypot(dx, dy * 1.15);
        if (distance > 6.8) continue;
        const light = 0.5 - (dx * 0.45 + dy * 0.6) / 7 + (hash(x, y, 51) - 0.5) * 0.25;
        painter.put(
          x,
          y,
          distance > 5.9 ? palette[0] : light > 0.85 ? palette[4] : light > 0.5 ? palette[3] : light > 0.15 ? palette[2] : palette[1],
        );
      }
    return painter.done();
  })();
  // a wooden sign board on one post
  const sign = (() => {
    const painter = sprite(20, 22);
    painter.rect(8, 11, 4, 11, [56, 36, 20]);
    painter.rect(9, 11, 2, 11, [136, 92, 48]);
    painter.rect(0, 0, 20, 14, [56, 36, 20]);
    painter.rect(1, 1, 18, 12, [168, 112, 56]);
    painter.rect(1, 1, 18, 1, [200, 144, 80]);
    painter.rect(1, 12, 18, 1, [128, 80, 40]);
    painter.rect(3, 3, 14, 8, [232, 216, 176]);
    painter.rect(3, 10, 14, 1, [200, 184, 144]);
    for (const y of [5, 7]) painter.rect(5, y, 10, 1, [120, 84, 52]);
    return painter.done();
  })();
  const mailbox = (() => {
    const painter = sprite(12, 20);
    painter.rect(5, 9, 3, 11, [56, 36, 20]);
    painter.rect(6, 9, 1, 11, [136, 92, 48]);
    painter.rect(1, 1, 10, 9, PALETTE.ink);
    painter.rect(2, 2, 8, 7, [236, 232, 222]);
    painter.rect(2, 2, 8, 2, [252, 250, 244]);
    painter.rect(2, 7, 8, 2, [196, 190, 178]);
    painter.rect(9, 0, 2, 5, [216, 60, 56]);
    painter.rect(9, 0, 1, 5, [248, 112, 96]);
    return painter.done();
  })();
  // pines (the snowy mountain): a dark cone in tiers with snow on each tier's top
  const pines = [0, 1, 2].map((variant) => {
    const width = 22 + variant * 3,
      height = 40 + variant * 4,
      painter = sprite(width + 2, height);
    const cx = Math.floor((width + 2) / 2);
    painter.rect(cx - 2, height - 9, 4, 9, [72, 48, 30]);
    painter.rect(cx - 1, height - 9, 1, 9, [110, 76, 46]);
    for (let tier = 0; tier < 4; tier++) {
      const tierTop = 2 + (tier * (height - 12)) / 4,
        tierHalf = 3 + (tier * (width / 2 - 3)) / 3;
      for (let y = 0; y < (height - 8) / 4 + 4; y++) {
        const half = Math.round((tierHalf * (y + 3)) / ((height - 8) / 4 + 6));
        for (let x = -half; x <= half; x++) {
          const isLit = x < 0,
            isEdge = Math.abs(x) === half || y === Math.floor((height - 8) / 4 + 3);
          painter.put(
            cx + x,
            Math.round(tierTop + y),
            isEdge ? [20, 48, 40] : y < 2 ? [236, 244, 252] : isLit ? [52, 104, 76] : [34, 78, 58],
          );
        }
      }
    }
    return painter.done();
  });
  const cactus = (() => {
    const painter = sprite(16, 26),
      GREENS = [
        [28, 72, 40],
        [48, 120, 56],
        [80, 160, 72],
        [130, 200, 100],
      ];
    painter.rect(6, 4, 5, 22, GREENS[0]);
    painter.rect(7, 5, 3, 21, GREENS[2]);
    painter.rect(7, 5, 1, 20, GREENS[3]);
    painter.rect(1, 10, 4, 3, GREENS[0]);
    painter.rect(1, 6, 3, 6, GREENS[0]);
    painter.rect(2, 7, 1, 5, GREENS[2]);
    painter.rect(11, 13, 4, 3, GREENS[0]);
    painter.rect(12, 8, 3, 7, GREENS[0]);
    painter.rect(13, 9, 1, 6, GREENS[2]);
    for (let y = 6; y < 24; y += 4) painter.put(9, y, [240, 236, 200]);
    painter.put(8, 3, [248, 120, 160]);
    painter.put(7, 3, [248, 168, 200]);
    return painter.done();
  })();
  const boulder = (() => {
    const painter = sprite(16, 14);
    for (let y = 0; y < 14; y++)
      for (let x = 0; x < 16; x++) {
        const dx = x + 0.5 - 8,
          dy = y + 0.5 - 8,
          distance = Math.hypot(dx, dy * 1.25);
        if (distance > 7.6) continue;
        const light = 0.5 - (dx * 0.5 + dy * 0.6) / 8 + (hash(x, y, 120) - 0.5) * 0.2;
        painter.put(
          x,
          y,
          distance > 6.8
            ? [40, 36, 34]
            : light > 0.8
              ? [196, 188, 172]
              : light > 0.45
                ? [160, 152, 138]
                : light > 0.1
                  ? [124, 118, 106]
                  : [92, 86, 78],
        );
      }
    return painter.done();
  })();
  const smallTree = (() => {
    const painter = sprite(16, 22),
      palette = TREE_PALS[2];
    painter.rect(7, 14, 3, 8, [80, 52, 28]);
    painter.rect(7, 14, 1, 8, [130, 88, 48]);
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const dx = x + 0.5 - 8,
          dy = y + 0.5 - 8,
          distance = Math.hypot(dx, dy * 1.1);
        if (distance > 7) continue;
        const light = 0.5 - (dx * 0.5 + dy * 0.6) / 7;
        painter.put(
          x,
          y,
          distance > 6 ? palette[0] : light > 0.8 ? palette[4] : light > 0.45 ? palette[3] : light > 0.1 ? palette[2] : palette[1],
        );
      }
    for (const [x, y] of [
      [4, 5],
      [10, 4],
      [7, 9],
    ])
      painter.put(x, y, palette[0]);
    return painter.done();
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
  for (let variant = 0; variant < 15; variant++) {
    const kind = variant % 3,
      colors = CORAL_COLS[Math.floor(variant / 3)],
      painter = sprite(18, 20),
      random = (i) => hash(variant, i, 501);
    if (kind === 0) {
      // a branching fan: a trunk that forks twice, 2 px thick, tips lit
      const grow = (x, y, angle, length, depth) => {
        let X = x,
          Y = y;
        for (let i = 0; i < length; i++) {
          X += Math.sin(angle) * 0.9;
          Y -= Math.cos(angle) * 0.9;
          const px = Math.round(X),
            py = Math.round(Y);
          painter.put(px, py, colors[0]);
          painter.put(px + 1, py, colors[1]);
        }
        if (depth > 0) {
          grow(X, Y, angle - 0.45 - random(depth) * 0.3, length * 0.72, depth - 1);
          grow(X, Y, angle + 0.45 + random(depth + 9) * 0.3, length * 0.72, depth - 1);
        } else {
          painter.put(Math.round(X) + 1, Math.round(Y) - 1, colors[2]);
          painter.put(Math.round(X), Math.round(Y) - 1, colors[2]);
        }
      };
      grow(8, 19, (random(1) - 0.5) * 0.3, 6 + random(2) * 2, 2);
    } else if (kind === 1) {
      // brain coral: a dome with wavy grooves
      const radius = 6 + Math.round(random(3) * 2),
        cy = 19 - radius * 0.75;
      for (let y = 0; y < 20; y++)
        for (let x = 0; x < 18; x++) {
          const dx = x + 0.5 - 9,
            dy = (y + 0.5 - cy) * 1.25,
            distance = Math.hypot(dx, dy);
          if (distance > radius || y > 19) continue;
          const light = 0.5 - (dx * 0.4 + dy * 0.6) / radius,
            isGroove = Math.sin(x * 1.3 + Math.sin(y * 0.9 + variant) * 2) > 0.55;
          painter.put(x, y, distance > radius - 1 ? colors[0] : isGroove ? colors[0] : light > 0.6 ? colors[2] : colors[1]);
        }
    } else {
      // tube sponges: three to five upright tubes with dark mouths
      const tubeCount = 3 + Math.floor(random(4) * 3);
      for (let k = 0; k < tubeCount; k++) {
        const x = 2 + Math.round(k * (13 / tubeCount) + random(10 + k) * 2),
          tubeHeight = 6 + Math.round(random(20 + k) * 9);
        for (let i = 0; i < tubeHeight; i++) {
          painter.put(x, 19 - i, colors[0]);
          painter.put(x + 1, 19 - i, colors[1]);
          painter.put(x + 2, 19 - i, i > tubeHeight - 3 ? colors[2] : colors[1]);
          painter.put(x + 3, 19 - i, colors[0]);
        }
        painter.put(x + 1, 19 - tubeHeight, colors[0]);
        painter.put(x + 2, 19 - tubeHeight, colors[0]);
        painter.put(x + 1, 20 - tubeHeight, [30, 20, 30]);
        painter.put(x + 2, 20 - tubeHeight, [30, 20, 30]);
      }
    }
    coral.push(painter.done());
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
function inked(painter, ink = PALETTE.ink) {
  // an ink outline round everything painted so far
  const snap = new Uint8ClampedArray(painter.d);
  for (let y = 0; y < painter.h; y++)
    for (let x = 0; x < painter.w; x++) {
      if (snap[(y * painter.w + x) * 4 + 3]) continue;
      if (
        [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].some(([dx, dy]) => {
          const X = x + dx,
            Y = y + dy;
          return X >= 0 && Y >= 0 && X < painter.w && Y < painter.h && snap[(Y * painter.w + X) * 4 + 3];
        })
      )
        painter.put(x, y, ink);
    }
  return painter;
}
/** A tone of palette (1 to 4, never the ink 0) for a point dx, dy from a shape's centre, lit from the top left: lighter up and
 * left, the offset measured in radius units; bias adds light. */
const lit = (palette, dx, dy, radius, bias = 0) => {
  const light = 0.55 - (dx * 0.5 + dy * 0.55) / radius + bias;
  return palette[light > 0.95 ? 4 : light > 0.62 ? 3 : light > 0.3 ? 2 : 1];
};
let PIECES = null;
/**
 * The set pieces by kind, made once and kept in PIECES. Each: { cv: its sprite canvas, fw: the width of the item it is drawn as, in
 * px (0 or missing: the sprite's), flat: lies on the ground (sorted first, no contact shadow), extra(ctx, x, y, frame): its
 * per-frame part, at its foot point, variants: other canvases, one picked per object }; all but cv and fw are optional.
 */
function pieces() {
  if (PIECES) return PIECES;
  const pieceByKind = {};
  // a volcanic rock spire: a jagged tapering column, glowing cracks
  pieceByKind.spire = (() => {
    const w = 22,
      h = 46,
      painter = sprite(w, h);
    for (let y = 2; y < h; y++) {
      const half = 2 + (y / h) * 8 + Math.sin(y * 0.7) * 1.2;
      for (let x = Math.round(w / 2 - half); x <= Math.round(w / 2 + half); x++)
        painter.put(x, y, lit(VOLC, x - w / 2, y - h * 0.6, 10, (hash(x, y, 200) - 0.5) * 0.25));
    }
    for (let y = 10; y < h - 4; y += 7) {
      const crackX = Math.round(w / 2 - 2 + hash(y, 1, 201) * 4);
      for (let i = 0; i < 4; i++) painter.put(crackX + (i & 1), y + i, LAVA[2 + (i % 2)]);
    }
    return { cv: inked(painter).done(), fw: 16 };
  })();
  // Route 8 (Gemini replica): a basalt spire, near black, bright lava veins zigzagging down it
  pieceByKind.spire8 = (() => {
    const w = 24,
      h = 50,
      painter = sprite(w, h),
      SPIRE_BASALT = [
        [22, 18, 20],
        [36, 30, 32],
        [52, 44, 44],
        [70, 60, 58],
        [92, 80, 74],
      ];
    for (let y = 3; y < h; y++) {
      const half = 2 + (y / h) * 9 + Math.sin(y * 0.6) * 1.3;
      for (let x = Math.round(w / 2 - half); x <= Math.round(w / 2 + half); x++)
        painter.put(x, y, lit(SPIRE_BASALT, x - w / 2, y - h * 0.6, 11, (hash(x, y, 210) - 0.5) * 0.3));
    }
    for (const [startX, startY, length] of [
      [11, 8, 16],
      [8, 24, 18],
      [15, 30, 14],
    ]) {
      let x = startX;
      for (let i = 0; i < length; i++) {
        const y = startY + i;
        x += hash(startX, i, 211) < 0.35 ? 1 : hash(startX, i, 212) < 0.35 ? -1 : 0;
        painter.put(x, y, R8LAVA[3 + (i % 3 === 0 ? 1 : 0)]);
        painter.put(x + 1, y, R8LAVA[1]);
      }
    }
    return { cv: inked(painter).done(), fw: 17 };
  })();
  // steam as pixel puffs (it was soft see-through circles, smooth blobs on a pixel world: the blind judges, 2026-12-06): a lumpy
  // little cloud in two flat tones with a dithered edge, drawn on whole pixels, fading in a few steps
  const PUFFS = new Map(),
    puffSprite = (radius) => {
      radius = Math.max(2, Math.round(radius));
      if (PUFFS.has(radius)) return PUFFS.get(radius);
      const size = radius * 2 + 1,
        painter = sprite(size, size),
        BAYER_4X4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
          const dx = x - radius,
            dy = y - radius,
            dither = (BAYER_4X4[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * 0.22,
            distance =
              Math.min(
                Math.hypot(dx, dy * 1.15) / (radius * 0.74),
                Math.hypot(dx + radius * 0.46, dy - radius * 0.22) / (radius * 0.5),
                Math.hypot(dx - radius * 0.44, dy - radius * 0.16) / (radius * 0.54),
              ) + dither;
          if (distance < 1) painter.put(x, y, distance < 0.5 && dy < radius * 0.2 ? [252, 253, 252] : [226, 232, 230]);
        }
      const canvas = painter.done();
      PUFFS.set(radius, canvas);
      return canvas;
    };
  // a steam puff centred on x, y; its alpha snaps to none, thin (0.36) or 0.7, times the context's own alpha
  const puff = (ctx, x, y, radius, alpha) => {
    alpha = alpha < 0.1 ? 0 : alpha < 0.26 ? 0.36 : 0.7;
    if (alpha <= 0) return;
    /* (round 4: still "soft, blurred, anti-aliased puffs". A puff is there or it is thin, nothing between, and it stays small) */ const canvas =
        puffSprite(radius),
      savedAlpha = ctx.globalAlpha;
    ctx.globalAlpha = savedAlpha * Math.min(1, alpha);
    ctx.drawImage(canvas, Math.round(x - canvas.width / 2), Math.round(y - canvas.height / 2));
    ctx.globalAlpha = savedAlpha;
  };
  // a steam vent: a dark crack in the ground (steam drawn each frame)
  pieceByKind.vent = (() => {
    const painter = sprite(18, 10);
    for (let y = 0; y < 10; y++)
      for (let x = 0; x < 18; x++) {
        const distance = Math.hypot((x - 9) / 9, (y - 5) / 5);
        if (distance > 1) continue;
        painter.put(x, y, distance > 0.75 ? VOLC[3] : distance > 0.5 ? VOLC[1] : distance > 0.25 ? [60, 24, 16] : LAVA[1]);
      }
    return {
      cv: painter.done(),
      fw: 14,
      flat: true,
      extra: (ctx, x, y, frame) => {
        for (let i = 0; i < 5; i++) {
          const life = ((frame + i * 23) % 110) / 110,
            radius = 3 + life * 9;
          puff(ctx, x + Math.sin((frame + i * 30) * 0.03) * 4 * life, y - 4 - life * 38, radius, 0.6 * (1 - life));
        }
      },
    };
  })();
  // Route 8 (Gemini replica): a vent as a ring of dark stones round glowing embers, the same steam
  pieceByKind.vent8 = (() => {
    const painter = sprite(22, 14),
      VENT_STONES = [
        [26, 22, 22],
        [48, 40, 38],
        [74, 64, 58],
        [104, 92, 82],
      ];
    for (let y = 0; y < 14; y++)
      for (let x = 0; x < 22; x++) {
        const distance = Math.hypot((x - 11) / 7, (y - 7) / 4.5);
        if (distance < 0.75) painter.put(x, y, distance < 0.35 ? R8LAVA[4] : distance < 0.55 ? R8LAVA[2] : [90, 26, 10]);
      }
    for (let k = 0; k < 9; k++) {
      const angle = (k / 9) * Math.PI * 2 + 0.3,
        cx = 11 + Math.cos(angle) * 8,
        cy = 7 + Math.sin(angle) * 4.6,
        radius = 1.6 + hash(k, 0, 215) * 1.2;
      for (let y = -3; y <= 3; y++)
        for (let x = -3; x <= 3; x++) {
          const stoneDistance = (x / radius) ** 2 + (y / (radius * 0.8)) ** 2;
          if (stoneDistance > 1) continue;
          painter.put(
            Math.round(cx + x),
            Math.round(cy + y),
            stoneDistance > 0.65 ? VENT_STONES[0] : y < 0 && x < 1 ? VENT_STONES[3] : y < 0 ? VENT_STONES[2] : VENT_STONES[1],
          );
        }
    }
    return { cv: inked(painter).done(), fw: 16, flat: true, extra: pieceByKind.vent.extra };
  })();
  // Emberfall: steam lifting off a hot pool (no sprite, wide soft wisps that drift and fade), and a mine cart of ore on a stub of rails
  pieceByKind.steam = (() => {
    const painter = sprite(1, 1);
    return {
      cv: painter.done(),
      fw: 1,
      extra: (ctx, x, y, frame) => {
        for (let i = 0; i < 6; i++) {
          const life = ((frame + i * 29 + x * 7) % 170) / 170,
            radius = 4 + life * 6,
            dx = Math.sin((frame + i * 40 + x) * 0.02) * 10 + (i - 2.5) * 5;
          puff(ctx, x + dx, y - 6 - life * 34, radius, 0.42 * Math.sin(life * Math.PI));
        }
      },
    };
  })();
  // Ironvale: a brick smokestack (soot at its crown, an iron band, smoke rolling off it and now and then a spark), a forge (a brick
  // hearth under an iron hood, coals glowing, sparks jumping) and an anvil on a block
  pieceByKind.smokestack = (() => {
    const w = 20,
      h = 84,
      painter = sprite(w, h),
      STACK_BRICKS = [
        [64, 26, 20],
        [110, 46, 34],
        [140, 62, 44],
        [168, 86, 62],
      ];
    for (let y = 4; y < h; y++) {
      const halfWidth = 6 + Math.floor((y - 4) / 30);
      for (let x = 10 - halfWidth; x < 10 + halfWidth; x++) {
        const row = y >> 2,
          rowX = x + (row & 1) * 2,
          seam = (y & 3) === 3 || (rowX & 3) === 3,
          side = (x - (10 - halfWidth)) / (2 * halfWidth);
        let color = seam ? STACK_BRICKS[0] : side < 0.25 ? STACK_BRICKS[3] : side < 0.7 ? STACK_BRICKS[2] : STACK_BRICKS[1];
        if (y < 16) color = mix(color, [24, 20, 20], (16 - y) / 14);
        painter.put(x, y, color);
      }
    }
    for (const bandY of [5, 30, 58]) painter.rect(3, bandY, 14, 2, [60, 62, 70]);
    painter.rect(3, 5, 14, 1, [130, 132, 140]);
    painter.rect(5, 2, 10, 3, [26, 22, 22]);
    return {
      cv: inked(painter).done(),
      fw: 14,
      extra: (ctx, x, y, frame) => {
        for (let i = 0; i < 7; i++) {
          const life = ((frame * 0.7 + i * 26 + x * 3) % 180) / 180,
            radius = 4 + life * 16,
            dx = life * 26 + Math.sin((frame + i * 50) * 0.02) * 5;
          ctx.fillStyle = `rgba(${70 + life * 90},${68 + life * 90},${70 + life * 90},${0.5 * Math.sin(life * Math.PI)})`;
          ctx.beginPath();
          ctx.arc(x + dx, y - h - 2 - life * 40, radius, 0, Math.PI * 2);
          ctx.fill();
        }
        if ((frame + x * 5) % 140 < 14) {
          const sparkLife = ((frame + x * 5) % 140) / 14;
          ctx.fillStyle = '#ffd070';
          ctx.fillRect(Math.round(x - 2 + sparkLife * 6), Math.round(y - h - 2 - sparkLife * 18), 1, 2);
        }
      },
    };
  })();
  pieceByKind.forge = (() => {
    const w = 36,
      h = 40,
      painter = sprite(w, h),
      FORGE_BRICKS = [
        [64, 26, 20],
        [110, 46, 34],
        [140, 62, 44],
        [168, 86, 62],
      ],
      FORGE_IRON = [
        [40, 40, 44],
        [74, 74, 80],
        [110, 110, 116],
        [150, 150, 156],
      ];
    for (let y = 22; y < h; y++)
      for (let x = 2; x < w - 2; x++) {
        const row = y >> 2,
          rowX = x + (row & 1) * 3,
          seam = (y & 3) === 3 || rowX % 6 === 5;
        painter.put(x, y, seam ? FORGE_BRICKS[0] : y < 24 ? FORGE_BRICKS[3] : x < 8 ? FORGE_BRICKS[3] : FORGE_BRICKS[2]);
      } // the hearth
    for (let y = 26; y < 34; y++)
      for (let x = 9; x < w - 9; x++) painter.put(x, y, y < 28 ? [255, 236, 140] : (x + y) % 3 ? [250, 140, 40] : [200, 60, 20]); // the coals in its mouth
    for (let y = 4; y < 22; y++) {
      const halfWidth = 4 + Math.round((y - 4) * 0.55);
      for (let x = 18 - halfWidth; x < 18 + halfWidth; x++)
        painter.put(x, y, x < 18 - halfWidth + 2 ? FORGE_IRON[3] : x > 18 + halfWidth - 3 ? FORGE_IRON[1] : FORGE_IRON[2]);
    } // the hood
    painter.rect(14, 0, 8, 5, FORGE_IRON[1]);
    painter.rect(14, 0, 8, 1, FORGE_IRON[3]);
    return {
      cv: inked(painter).done(),
      fw: 30,
      extra: (ctx, x, y, frame) => {
        const flicker = 0.6 + 0.4 * Math.sin(frame * 0.13),
          glowGradient = ctx.createRadialGradient(x, y - 10, 2, x, y - 10, 26);
        glowGradient.addColorStop(0, `rgba(255,150,60,${0.45 * flicker})`);
        glowGradient.addColorStop(1, 'rgba(255,150,60,0)');
        ctx.fillStyle = glowGradient;
        ctx.fillRect(x - 26, y - 36, 52, 52);
        for (let i = 0; i < 4; i++) {
          const life = ((frame + i * 17) % 40) / 40;
          ctx.fillStyle = i % 2 ? '#ffe080' : '#ff9a40';
          ctx.fillRect(
            Math.round(x - 6 + i * 4 + Math.sin(i * 3 + frame * 0.1) * 6 * life),
            Math.round(y - 12 - life * 20 + life * life * 14),
            1,
            1,
          );
        }
      },
    };
  })();
  pieceByKind.anvil = (() => {
    const w = 20,
      h = 18,
      painter = sprite(w, h),
      ANVIL_IRON = [
        [40, 40, 44],
        [74, 74, 80],
        [110, 110, 116],
        [150, 150, 156],
        [196, 196, 200],
      ];
    painter.rect(5, 10, 10, 8, WOOD[1]);
    painter.rect(5, 10, 10, 1, WOOD[3]);
    painter.rect(6, 12, 1, 5, WOOD[0]); // the block
    painter.rect(2, 3, 16, 3, ANVIL_IRON[2]);
    painter.rect(2, 3, 16, 1, ANVIL_IRON[4]);
    painter.rect(0, 4, 3, 1, ANVIL_IRON[3]);
    painter.rect(7, 6, 6, 3, ANVIL_IRON[1]);
    painter.rect(5, 8, 10, 2, ANVIL_IRON[2]); // the horn, the face, the waist and the foot
    return {
      cv: inked(painter).done(),
      fw: 14,
      extra: (ctx, x, y, frame) => {
        const strikeFrame = (frame + x * 13) % 90;
        if (strikeFrame > 12) return;
        for (let i = 0; i < 6; i++) {
          const angle = -Math.PI * (0.15 + i * 0.14),
            distance = strikeFrame * 1.6;
          ctx.fillStyle = i % 2 ? '#ffe9a0' : '#ffa040';
          ctx.fillRect(
            Math.round(x + Math.cos(angle) * distance),
            Math.round(y - 14 + Math.sin(angle) * distance + strikeFrame * strikeFrame * 0.05),
            1,
            1,
          );
        }
      },
    };
  })();
  pieceByKind.minecart = (() => {
    const w = 30,
      h = 26,
      painter = sprite(w, h),
      CART_RUST = [
        [60, 34, 24],
        [112, 60, 36],
        [150, 86, 52],
        [184, 120, 76],
      ],
      CART_RAIL = [
        [70, 70, 78],
        [140, 140, 150],
      ];
    for (const railY of [21, 24]) {
      painter.rect(0, railY, w, 1, CART_RAIL[1]);
      painter.rect(0, railY + 1, w, 1, CART_RAIL[0]);
    }
    for (let x = 2; x < w; x += 6) painter.rect(x, 20, 3, 6, WOOD[1]); // the rails on their sleepers
    for (let y = 8; y < 20; y++) {
      const inset = Math.round((y - 8) * 0.25);
      painter.rect(3 + inset, y, w - 6 - inset * 2, 1, y === 8 ? CART_RUST[3] : y % 5 === 0 ? CART_RUST[0] : CART_RUST[2]);
      painter.put(3 + inset, y, CART_RUST[1]);
      painter.put(w - 4 - inset, y, CART_RUST[0]);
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
            painter.put(cx + x, cy + y, y < -1 ? [170, 160, 150] : (x + y) % 3 === 0 ? [200, 120, 60] : [110, 100, 96]); // ore
    for (const cx of [8, w - 9])
      for (let y = -3; y <= 3; y++)
        for (let x = -3; x <= 3; x++) if (x * x + y * y <= 9) painter.put(cx + x, 20 + y, x * x + y * y <= 2 ? CART_RAIL[1] : [40, 38, 44]); // wheels
    return { cv: inked(painter).done(), fw: 26 };
  })();
  // a broken sandstone pillar (desert ruins)
  const RUIN_SANDSTONE = [
    [120, 86, 50],
    [176, 132, 82],
    [206, 164, 108],
    [226, 190, 134],
    [244, 218, 170],
  ];
  pieceByKind.pillar = (() => {
    const w = 18,
      h = 42,
      painter = sprite(w, h),
      top = 6 + Math.floor(hash(1, 2, 202) * 6);
    for (let y = top; y < h; y++)
      for (let x = 2; x < w - 2; x++) {
        const block = Math.floor((y - top) / 8),
          seam = (y - top) % 8 === 7;
        let color = seam ? RUIN_SANDSTONE[1] : x < 6 ? RUIN_SANDSTONE[3] : x > w - 6 ? RUIN_SANDSTONE[1] : RUIN_SANDSTONE[2];
        if (y < top + 2 && hash(x, 0, 203) < 0.5) continue;
        if (hash(x >> 1, block, 204) < 0.08) color = RUIN_SANDSTONE[1];
        painter.put(x, y, color);
      }
    painter.rect(0, h - 4, w, 4, RUIN_SANDSTONE[2]);
    painter.rect(0, h - 4, w, 1, RUIN_SANDSTONE[4]);
    return { cv: inked(painter).done(), fw: 14 };
  })();
  pieceByKind.ruinwall = (() => {
    const w = 48,
      h = 26,
      painter = sprite(w, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const topY = 4 + Math.round(Math.abs(Math.sin(x * 0.18)) * 8 + hash(x >> 2, 0, 205) * 4);
        if (y < topY) continue;
        const row = Math.floor(y / 6),
          seam = y % 6 === 5 || (x + row * 7) % 12 === 0;
        painter.put(x, y, seam ? RUIN_SANDSTONE[1] : y < topY + 2 ? RUIN_SANDSTONE[4] : x > w - 8 ? RUIN_SANDSTONE[2] : RUIN_SANDSTONE[3]);
      }
    return { cv: inked(painter).done(), fw: 44 };
  })();
  // a palm (beach, desert oasis)
  pieceByKind.palm = (() => {
    const w = 40,
      h = 50,
      painter = sprite(w, h),
      palette = TREE_PALS[2];
    for (let y = 14; y < h; y++) {
      const x = Math.round(w / 2 + Math.sin((h - y) * 0.06) * 5);
      for (let k = -2; k <= 2; k++) painter.put(x + k, y, y % 4 === 0 ? [96, 66, 34] : k < 0 ? [176, 128, 72] : [134, 94, 52]);
    }
    const cx = Math.round(w / 2 + Math.sin((h - 14) * 0.06) * 5),
      cy = 14;
    for (let frond = 0; frond < 7; frond++) {
      const angle = -Math.PI + frond * (Math.PI / 6) + 0.2,
        length = 15;
      for (let step = 0; step < length; step++) {
        const x = cx + Math.cos(angle) * step,
          y = cy + Math.sin(angle) * step * 0.6 + step * step * 0.03;
        painter.put(x, y, palette[3]);
        painter.put(x, y + 1, palette[2]);
        if (step % 3 === 0) painter.put(x, y + 2, palette[1]);
      }
    }
    for (const [dx, dy] of [
      [-2, 2],
      [1, 3],
      [3, 1],
    ]) {
      painter.rect(cx + dx, cy + dy, 3, 3, [110, 70, 30]);
      painter.put(cx + dx, cy + dy, [160, 110, 60]);
    }
    return { cv: inked(painter).done(), fw: 10 };
  })();
  // crystals: faceted shards (cave: violet; ice: pale blue), sparkling
  const shardSprite = (palette) => {
    const w = 22,
      h = 26,
      painter = sprite(w, h);
    const shard = (x0, base, height, lean, baseHalf) => {
      for (let y = 0; y < height; y++) {
        const half = Math.max(0, baseHalf * (1 - y / height));
        const cx = x0 + (lean * y) / height;
        for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) painter.put(x, base - y, x < cx ? palette[3] : palette[1]);
        painter.put(Math.round(cx), base - y, palette[4]);
      }
    };
    shard(11, 25, 22, 1, 4);
    shard(6, 25, 14, -3, 3);
    shard(16, 25, 12, 3, 3);
    shard(9, 25, 8, -1, 2);
    return {
      cv: inked(painter).done(),
      fw: 16,
      extra: (ctx, x, y, frame) => {
        if ((frame >> 4) % 5) return;
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.fillRect(x - 1 + ((frame >> 6) % 3) * 3, y - 18, 2, 2);
      },
    };
  };
  pieceByKind.crystal = shardSprite([
    [60, 30, 90],
    [110, 70, 170],
    [150, 110, 210],
    [196, 160, 240],
    [240, 220, 255],
  ]);
  pieceByKind.crystalEH = shardSprite([
    [70, 36, 110],
    [150, 106, 200],
    [176, 128, 228],
    [198, 150, 250],
    [245, 205, 255],
  ]); // (Echo Hollow, Gemini replica: a clearer, more saturated violet)
  pieceByKind.icecrystal = shardSprite([
    [60, 100, 150],
    [120, 180, 230],
    [160, 210, 246],
    [200, 236, 252],
    [255, 255, 255],
  ]);
  // a stalagmite (caves)
  const stalagmites = (ink) => {
    const variants = [];
    for (let variant = 0; variant < 3; variant++) {
      const w = 12 + variant * 4,
        h = 18 + variant * 7,
        painter = sprite(w, h),
        STALAGMITE_ROCK = [
          CAVEW[0],
          CAVEW[1],
          CAVEW[2],
          CAVEW[3],
          mix(CAVEW[4], [180, 166, 146], 0.4),
        ]; /* (cave review: three sizes, cave stone, no brighter than the walls' lip) */
      for (let y = 0; y < h; y++) {
        const half = 1 + (y / h) * (w / 2 - 1.5) + Math.sin(y * 0.9 + variant) * 0.6;
        for (let x = Math.round(w / 2 - half); x <= Math.round(w / 2 + half); x++)
          painter.put(x, y, lit(STALAGMITE_ROCK, x - w / 2, y - h * 0.7, w / 2, (hash(x, y, 206 + variant) - 0.5) * 0.2));
      }
      if (variant === 2)
        for (let y = 8; y < h; y++) {
          const half = 0.5 + ((y - 8) / h) * 3;
          for (let x = Math.round(3 - half); x <= Math.round(3 + half); x++)
            painter.put(x, y, lit(STALAGMITE_ROCK, x - 3, y - h * 0.7, 3, 0));
        }
      variants.push(inked(painter, ink).done());
    }
    return { cv: variants[1], fw: 10, variants: variants };
  };
  pieceByKind.stalagmite = stalagmites(PALETTE.ink);
  pieceByKind.stalagmiteEH = stalagmites([30, 22, 18]); // (Echo Hollow, blind rounds 1 and 3: Gemini outlines its stalagmites in warm near-black, not navy)
  // a shipwreck half sunk in the seabed (the dive area)
  pieceByKind.wreck = (() => {
    const w = 70,
      h = 40,
      painter = sprite(w, h);
    for (let y = 12; y < h; y++) {
      const tilt = (y - 12) * 0.35;
      for (let x = Math.round(4 + tilt); x < w - 6 - (h - y) * 0.2; x++) {
        const plank = Math.floor(y / 4);
        let color = y % 4 === 3 ? WOOD[0] : x < 20 ? WOOD[3] : WOOD[2];
        if (hash(x >> 2, plank, 207) < 0.12) color = [40, 70, 80];
        painter.put(x, y, mix(color, [40, 90, 120], 0.35));
      }
    }
    for (let y = 0; y < 18; y++) painter.rect(40 + Math.round(y * 0.3), y, 3, 1, mix(WOOD[1], [40, 90, 120], 0.35));
    for (let x = 18; x < 28; x++) for (let y = 20; y < 26; y++) painter.put(x, y, [20, 34, 50]);
    return { cv: inked(painter).done(), fw: 60 };
  })();
  // a dead tree (volcano, desert)
  pieceByKind.deadtree = (() => {
    const w = 30,
      h = 40,
      painter = sprite(w, h),
      DEAD_BARK = [
        [46, 34, 28],
        [80, 62, 50],
        [110, 88, 70],
      ];
    const branch = (x, y, length, angle, thickness) => {
      for (let step = 0; step < length; step++) {
        const X = x + Math.cos(angle) * step,
          Y = y - Math.sin(angle) * step;
        for (let k = 0; k < thickness; k++) painter.put(X + k, Y, k === 0 ? DEAD_BARK[2] : DEAD_BARK[1]);
        if (step === Math.floor(length * 0.6) && thickness > 1) {
          branch(X, Y, length * 0.5, angle + 0.6, thickness - 1);
          branch(X, Y, length * 0.45, angle - 0.7, thickness - 1);
        }
      }
    };
    branch(15, h - 1, 26, Math.PI / 2, 3);
    return { cv: inked(painter).done(), fw: 8 };
  })();
  // Route 7's old gnarled dead tree (Gemini replica, blind round 1: drawn big, 2.5 tiles, with spread roots), a thick twisting trunk
  pieceByKind.bigdeadtree = (() => {
    const w = 72,
      h = 70,
      painter = sprite(w, h),
      GNARLED_BARK = [
        [46, 32, 26],
        [78, 56, 44],
        [112, 84, 64],
      ];
    const branch = (x, y, length, baseAngle, baseThickness, generation) => {
      for (let step = 0; step < length; step++) {
        const angle = baseAngle + Math.sin(step * 0.35 + generation) * 0.12,
          X = x + Math.cos(angle) * step,
          Y = y - Math.sin(angle) * step,
          thickness = Math.max(1, Math.round(baseThickness * (1 - (step / length) * 0.5)));
        for (let k = 0; k < thickness; k++)
          painter.put(X + k - (thickness >> 1), Y, k === 0 ? GNARLED_BARK[2] : k === thickness - 1 ? GNARLED_BARK[0] : GNARLED_BARK[1]);
        if (baseThickness > 2 && step === Math.floor(length * (generation ? 0.7 : 0.5))) {
          branch(X, Y, length * 0.62, angle + 0.8, baseThickness - 2, generation + 1);
          branch(X, Y, length * 0.55, angle - 0.85, baseThickness - 2, generation + 1.5);
        } else if (baseThickness === 2 && step === Math.floor(length * 0.6))
          branch(X, Y, length * 0.5, angle + (generation % 2 ? 0.7 : -0.7), 1, generation + 1);
      }
    };
    for (const [dx, rootLength] of [
      [-1, 12],
      [1, 11],
      [-0.5, 8],
      [0.6, 7],
      [-1.6, 6],
    ])
      for (let step = 0; step < rootLength; step++) {
        painter.put(36 + dx * step * 1.3, h - 2 + Math.min(1, step * 0.15), step < 2 ? GNARLED_BARK[1] : GNARLED_BARK[0]);
        painter.put(36 + dx * step * 1.3, h - 3 + Math.min(1, step * 0.15), step < 4 ? GNARLED_BARK[1] : GNARLED_BARK[0]);
      } // the roots spread over the sand
    branch(36, h - 2, 40, Math.PI / 2 + 0.06, 7, 0);
    return { cv: inked(painter).done(), fw: 12 };
  })();
  // an ice rock (the mountain)
  pieceByKind.icerock = (() => {
    const w = 30,
      h = 22,
      painter = sprite(w, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const dx = x - w / 2,
          dy = y - h * 0.6,
          distance = Math.hypot(dx / 14, dy / 10);
        if (distance > 1 || y < 3 + Math.abs(dx) * 0.3) continue;
        painter.put(x, y, lit(ICE, dx, dy, 12));
      }
    return { cv: inked(painter).done(), fw: 24 };
  })();
  // marsh reeds and cattails
  pieceByKind.reeds = (() => {
    const painter = sprite(20, 22),
      REED_GREENS = [
        [40, 80, 40],
        [70, 120, 56],
        [110, 160, 72],
      ];
    for (let i = 0; i < 7; i++) {
      const x = 2 + i * 2.6,
        height = 12 + Math.floor(hash(i, 3, 208) * 9);
      for (let y = 0; y < height; y++) painter.put(x + Math.round(Math.sin(y * 0.2 + i) * 0.6), 21 - y, REED_GREENS[1 + (i & 1)]);
      if (i % 2) {
        painter.rect(Math.round(x) - 1, 21 - height, 3, 4, [110, 70, 40]);
        painter.put(Math.round(x) - 1, 21 - height, [150, 100, 60]);
      }
    }
    return { cv: painter.done(), fw: 16 };
  })();
  // lily pads on water (flat)
  pieceByKind.lilypads = (() => {
    const painter = sprite(32, 16),
      PAD_GREENS = [
        [30, 90, 50],
        [60, 140, 70],
        [100, 180, 90],
      ];
    for (const [cx, cy, radius] of [
      [8, 6, 5],
      [20, 10, 4],
      [27, 4, 3],
    ]) {
      for (let y = -radius; y <= radius; y++)
        for (let x = -radius; x <= radius; x++) {
          if (Math.hypot(x, y * 1.3) > radius || (x > 0 && Math.abs(y) < 1)) continue;
          painter.put(cx + x, cy + y, Math.hypot(x, y * 1.3) > radius - 1 ? PAD_GREENS[0] : x + y < 0 ? PAD_GREENS[2] : PAD_GREENS[1]);
        }
    }
    painter.rect(19, 9, 2, 2, [248, 168, 200]);
    painter.put(19, 9, [255, 220, 236]);
    return { cv: painter.done(), fw: 0, flat: true };
  })();
  // Route 3's pond (Gemini replica, blind round 1): three small round pads, no flower
  pieceByKind.pondlily = (() => {
    const painter = sprite(32, 16),
      PAD_GREENS = [
        [28, 84, 46],
        [62, 140, 66],
        [110, 186, 92],
      ];
    for (const [cx, cy, radius] of [
      [6, 9, 4],
      [16, 6, 3.3],
      [24, 11, 3.7],
    ]) {
      for (let y = -4; y <= 4; y++)
        for (let x = -4; x <= 4; x++) {
          const distance = Math.hypot(x, y * 1.2);
          if (distance > radius || (x > 0 && y === 0 && distance > 1)) continue;
          painter.put(cx + x, cy + y, distance > radius - 1 ? PAD_GREENS[0] : x + y < 0 ? PAD_GREENS[2] : PAD_GREENS[1]);
        }
      painter.put(cx - 1, cy - 1, [214, 240, 196]);
    } /* (blind round 5: a little larger, a highlight pixel each) */
    return { cv: painter.done(), fw: 0, flat: true };
  })();
  // a floating islet seen from above the clouds (the sky route): a grassy top over a rock underside
  // (the blind judges, 2026-12-06: "flat, smooth, gradient-shaded triangles": three islands drawn pixel by pixel, skyart.js)
  pieceByKind.islet = (() => {
    const variants = [0, 1, 2].map((variant) => {
      const pixels = isletPixels(variant),
        painter = sprite(pixels.w, pixels.h);
      painter.d.set(pixels.data);
      return painter.done();
    });
    return { cv: variants[0], variants, fw: 40 };
  })();
  // a cave mouth in a rock face: a dark arch with lit stones round it (stand on its foot to go in)
  pieceByKind.cavemouth = (() => {
    const w = 24,
      h = 22,
      painter = sprite(w, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const dx = (x - w / 2) / (w / 2),
          dy = (y - h) / h,
          outer = dx * dx + dy * dy * 1.3;
        if (outer > 1) continue;
        const inner = (dx / 0.66) ** 2 + ((y - h) / (h * 0.78)) ** 2 * 1.3;
        painter.put(
          x,
          y,
          inner < 1
            ? inner < 0.55
              ? [8, 6, 10]
              : [24, 18, 20]
            : lit(CLIFF, x - w / 2, y - h * 0.4, 12, (hash(x >> 1, y >> 1, 209) - 0.5) * 0.3),
        );
      }
    return { cv: inked(painter).done(), fw: 0 };
  })();
  // (Thornwick, Gemini replica, blind rounds 5 and 6: the way into the Dune Ruins a big stone-framed arch, about 2.5 tiles tall, cut into the outcrop's face; grey dressed blocks round a dark tunnel)
  pieceByKind.cavearch = (() => {
    const w = 36,
      h = 38,
      painter = sprite(w, h),
      cx = 18,
      cy = 17,
      ARCH_STONES = [
        [64, 60, 58],
        [106, 100, 94],
        [148, 142, 134],
        [184, 178, 168],
      ];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const dx = x + 0.5 - cx,
          dy = y + 0.5 - cy,
          radius = dy < 0 ? Math.hypot(dx, dy) : Math.abs(dx);
        if (radius > 17) continue;
        if (radius < 11.5) {
          painter.put(x, y, radius > 10 || (dy < 0 && Math.hypot(dx, dy) > 9.5) ? [30, 22, 22] : [8, 6, 10]);
          continue;
        }
        const angle = dy < 0 ? Math.atan2(-dy, dx) : 0,
          segment = Math.PI / 7,
          block = dy < 0 ? Math.floor(angle / segment) : 100 + Math.floor((y - cy) / 6),
          isMortar = dy < 0 ? (angle % segment) * radius < 1.1 : (y - cy) % 6 === 0,
          blockHash = hash(block, x < cx ? 0 : 1, 2101);
        painter.put(
          x,
          y,
          isMortar || radius > 16.2 || radius < 12.3
            ? ARCH_STONES[0]
            : radius > 15.2
              ? ARCH_STONES[1]
              : dy < -6 && dx < 0
                ? ARCH_STONES[3]
                : blockHash < 0.45
                  ? ARCH_STONES[2]
                  : ARCH_STONES[3],
        );
      }
    return { cv: inked(painter).done(), fw: 0 };
  })();
  // town landmarks
  // a windmill: a stone tower, a cap, four sails turning (drawn each frame)
  pieceByKind.windmill = (() => {
    const w = 30,
      h = 56,
      painter = sprite(w, h); // (the sails stand still while WORLD_STATE.sailsStill: Team Harness's clamp, REGION step 4)
    for (let y = 14; y < h; y++) {
      const half = 7 + (y - 14) * 0.12;
      for (let x = Math.round(w / 2 - half); x <= Math.round(w / 2 + half); x++)
        painter.put(x, y, lit(WALL.concat([[255, 255, 255]]), x - w / 2, y - 30, 10, (hash(x >> 1, y >> 2, 214) - 0.5) * 0.15));
    }
    painter.rect(12, h - 12, 6, 12, WOOD[0]);
    painter.rect(13, h - 11, 4, 11, WOOD[2]);
    painter.rect(13, 29, 4, 3, GLASS[1]);
    painter.rect(14, 28, 2, 5, GLASS[1]);
    painter.put(14, 29, GLASS[3]); /* (Route 3, blind round 1: Gemini's small round window) */
    for (let y = 6; y < 16; y++) {
      const half = 3 + (y - 6) * 0.7;
      for (let x = Math.round(w / 2 - half); x <= Math.round(w / 2 + half); x++) painter.put(x, y, lit(ROOF.red, x - w / 2, y - 10, 6));
    }
    return {
      cv: inked(painter).done(),
      fw: 16,
      extra: (ctx, x, y, frame) => {
        const hubX = x,
          hubY = y - 46,
          turn = WORLD_STATE.sailsStill ? 0.35 : frame * 0.02;
        for (let sail = 0; sail < 4; sail++) {
          const angle = turn + (sail * Math.PI) / 2,
            tipX = hubX + Math.cos(angle) * 22,
            tipY = hubY + Math.sin(angle) * 22,
            spanX = -Math.sin(angle) * 4,
            spanY = Math.cos(angle) * 4;
          ctx.fillStyle = '#5a3a22';
          ctx.beginPath();
          ctx.moveTo(hubX, hubY);
          ctx.lineTo(tipX, tipY);
          ctx.lineTo(tipX + spanX * 0.3, tipY + spanY * 0.3);
          ctx.closePath();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#3d2614';
          ctx.stroke();
          ctx.fillStyle = 'rgba(244,236,214,0.95)';
          ctx.beginPath();
          ctx.moveTo(hubX + Math.cos(angle) * 6, hubY + Math.sin(angle) * 6);
          ctx.lineTo(tipX, tipY);
          ctx.lineTo(tipX + spanX, tipY + spanY);
          ctx.lineTo(hubX + Math.cos(angle) * 6 + spanX, hubY + Math.sin(angle) * 6 + spanY);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#8a6a40';
          ctx.lineWidth = 0.6;
          ctx.stroke();
        }
        ctx.fillStyle = '#3d2614';
        ctx.fillRect(hubX - 2, hubY - 2, 4, 4);
      },
    };
  })();
  // a fountain: a round stone basin, water rising and falling (drawn each frame)
  // a plaza fountain (polish 2026-11-27: a centrepiece): a wide stone basin with a lit rim, rippling water, a raised bowl on a
  // pedestal in the middle, spray falling back into the basin
  pieceByKind.fountain = (() => {
    const w = 66,
      h = 46,
      painter = sprite(w, h),
      cx = 33,
      cy = 30,
      radiusX = 31,
      radiusY = 14,
      FOUNTAIN_STONES = [
        [84, 82, 88],
        [124, 122, 128],
        [164, 160, 160],
        [200, 196, 190],
        [228, 224, 216],
      ];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const distance = Math.hypot((x + 0.5 - cx) / radiusX, (y + 0.5 - cy) / radiusY);
        if (distance > 1) continue;
        const light = (x - cx) * -0.6 + (y - cy) * -1;
        if (distance > 0.84)
          painter.put(x, y, y > cy + radiusY * 0.55 ? FOUNTAIN_STONES[1] : light > 4 ? FOUNTAIN_STONES[4] : FOUNTAIN_STONES[3]);
        else if (distance > 0.78) painter.put(x, y, FOUNTAIN_STONES[0]);
        else
          painter.put(
            x,
            y,
            distance > 0.7
              ? PALETTE.water[0]
              : Math.sin(distance * 22 - x * 0.1) > 0.82
                ? PALETTE.water[3]
                : distance < 0.35
                  ? PALETTE.water[1]
                  : PALETTE.water[2],
          );
      }
    for (let y = cy - 14; y < cy + 2; y++)
      for (let x = cx - 3; x <= cx + 2; x++)
        painter.put(x, y, x === cx - 3 ? FOUNTAIN_STONES[4] : x === cx + 2 ? FOUNTAIN_STONES[1] : FOUNTAIN_STONES[2]); // the pedestal
    for (let y = 0; y < 12; y++)
      for (let x = 0; x < w; x++) {
        const distance = Math.hypot((x + 0.5 - cx) / 11, (y + 0.5 - (cy - 15)) / 4.5);
        if (distance > 1) continue;
        painter.put(x, y + 0, distance > 0.72 ? (y < cy - 15 ? FOUNTAIN_STONES[4] : FOUNTAIN_STONES[1]) : PALETTE.water[3]);
      }
    return {
      cv: inked(painter).done(),
      fw: 58,
      extra: (ctx, x, y, frame) => {
        const spoutY = y - h + 2 + (cy - 15);
        for (let drop = 0; drop < 18; drop++) {
          const life = ((frame + drop * 7) % 54) / 54,
            angle = drop * 0.35,
            reach = life * 20,
            rise = Math.sin(life * Math.PI) * 12;
          ctx.fillStyle = `rgba(226,244,255,${0.95 - life * 0.6})`;
          ctx.fillRect(
            Math.round(x + Math.cos(angle) * reach),
            Math.round(spoutY - rise + life * 14 + Math.sin(angle) * reach * 0.35),
            2,
            2,
          );
        }
        ctx.fillStyle = 'rgba(240,250,255,0.9)';
        ctx.fillRect(x - 1, spoutY - 8 - Math.round(Math.sin(frame * 0.2) * 1.5), 2, 6);
      },
    };
  })();
  // a lantern post (warm light at dusk)
  pieceByKind.lantern = (() => {
    const painter = sprite(12, 32),
      LAMP_IRON = [
        [34, 32, 40],
        [62, 60, 72],
        [96, 94, 108],
        [130, 128, 142],
      ]; /* (polish: a lamp post that matches the town's ink and light) */
    painter.rect(3, 28, 6, 4, LAMP_IRON[1]);
    painter.rect(3, 28, 6, 1, LAMP_IRON[3]);
    painter.rect(4, 27, 4, 1, LAMP_IRON[2]);
    for (let y = 11; y < 27; y++) {
      painter.put(5, y, LAMP_IRON[2]);
      painter.put(6, y, LAMP_IRON[1]);
    }
    painter.rect(4, 11, 4, 1, LAMP_IRON[1]);
    painter.rect(4, 20, 4, 1, LAMP_IRON[1]);
    painter.rect(2, 2, 8, 9, LAMP_IRON[0]);
    painter.rect(3, 3, 6, 7, [255, 214, 120]);
    painter.rect(3, 3, 3, 3, [255, 246, 206]);
    painter.rect(5, 3, 1, 7, LAMP_IRON[1]);
    painter.rect(3, 6, 6, 1, LAMP_IRON[1]);
    painter.rect(1, 1, 10, 2, LAMP_IRON[1]);
    painter.rect(1, 1, 10, 1, LAMP_IRON[3]);
    painter.rect(4, 0, 4, 1, LAMP_IRON[2]);
    painter.rect(5, 11, 2, 1, LAMP_IRON[0]);
    return {
      cv: painter.done(),
      fw: 4,
      extra: (ctx, x, y, frame) => {
        const flicker = 0.6 + Math.sin(frame * 0.1 + x) * 0.15;
        ctx.fillStyle = `rgba(255,200,90,${0.18 * flicker})`;
        ctx.beginPath();
        ctx.arc(x, y - 24, 10, 0, Math.PI * 2);
        ctx.fill();
      },
    };
  })();
  // Emberfall's red paper lantern: a dark wooden post, a crossbeam, a round red lantern on a cord with black caps and ribs, its glow
  pieceByKind.emberlantern = (() => {
    const painter = sprite(14, 34),
      PAPER_RED = [
        [96, 16, 14],
        [168, 34, 26],
        [214, 60, 38],
        [246, 128, 80],
      ],
      POST_WOOD = [
        [40, 26, 18],
        [70, 46, 30],
        [100, 70, 44],
      ];
    painter.rect(2, 30, 6, 4, POST_WOOD[0]);
    painter.rect(3, 30, 4, 1, POST_WOOD[2]);
    for (let y = 2; y < 30; y++) {
      painter.put(4, y, POST_WOOD[2]);
      painter.put(5, y, POST_WOOD[1]);
    } // the post on its foot
    painter.rect(3, 2, 10, 2, POST_WOOD[1]);
    painter.rect(3, 2, 10, 1, POST_WOOD[2]);
    painter.put(11, 4, POST_WOOD[0]);
    painter.put(11, 5, POST_WOOD[0]); // the crossbeam, the cord
    painter.rect(9, 6, 5, 1, POST_WOOD[0]);
    painter.rect(9, 17, 5, 1, POST_WOOD[0]); // the black caps
    for (let y = 7; y < 17; y++) {
      const halfWidth = y < 9 || y > 14 ? 2 : 3;
      for (let x = 11 - halfWidth; x <= 11 + halfWidth; x++)
        if (x < 14)
          painter.put(
            x,
            y,
            x === 11 - halfWidth
              ? PAPER_RED[0]
              : x === 11 + halfWidth
                ? PAPER_RED[1]
                : y === 9 || y === 13
                  ? PAPER_RED[1]
                  : x <= 10
                    ? PAPER_RED[3]
                    : PAPER_RED[2],
          );
    } // the paper, lit from inside, its ribs
    painter.put(11, 18, [220, 180, 60]);
    painter.put(11, 19, [220, 180, 60]); // a tassel
    return {
      cv: inked(painter).done(),
      fw: 4,
      extra: (ctx, x, y, frame) => {
        const flicker = 0.65 + Math.sin(frame * 0.09 + x * 0.3) * 0.15;
        ctx.fillStyle = `rgba(255,96,48,${0.2 * flicker})`;
        ctx.beginPath();
        ctx.arc(x + 4, y - 22, 11, 0, Math.PI * 2);
        ctx.fill();
      },
    };
  })();
  // Mistral Heights: a wind chime on its post (a pale wooden post under a little blue cap, a crossbeam, long glass and brass tubes
  // swinging in the wind, a glint running down them now and then)
  // Frostmere: a snowman (three packed snowballs lit from the upper left, coal eyes and buttons, a carrot nose, stick arms, a
  // knitted scarf in red, a little bucket hat; the scarf's tail stirs in the wind)
  pieceByKind.snowman = (() => {
    const w = 26,
      h = 40,
      painter = sprite(w, h),
      SNOWBALL = [
        [150, 166, 196],
        [196, 210, 230],
        [226, 234, 246],
        [246, 250, 255],
        [255, 255, 255],
      ],
      cx = 13;
    for (const [cy, radius] of [
      [31, 8.5],
      [19, 6.5],
      [10, 5],
    ])
      for (let y = Math.floor(cy - radius); y <= cy + radius; y++)
        for (let x = Math.floor(cx - radius); x <= cx + radius; x++) {
          const dx = x - cx,
            dy = y - cy;
          if (dx * dx + dy * dy <= radius * radius) painter.put(x, y, lit(SNOWBALL, dx, dy, radius));
        }
    for (const [x, y] of [
      [11, 9],
      [15, 9],
      [13, 17],
      [13, 20],
      [13, 27],
      [13, 31],
    ]) {
      painter.put(x, y, [30, 30, 36]);
      painter.put(x + 1, y, [30, 30, 36]);
    } // coal
    painter.rect(13, 11, 4, 1, [236, 120, 40]);
    painter.put(17, 11, [200, 90, 30]); // the carrot
    painter.rect(6, 14, 15, 2, [200, 40, 44]);
    painter.rect(6, 14, 15, 1, [236, 84, 80]);
    painter.rect(16, 15, 3, 6, [180, 34, 40]);
    painter.put(17, 15, [236, 84, 80]); // the scarf
    for (let k = 0; k < 6; k++) {
      painter.put(6 - k, 18 - k, [96, 66, 40]);
      painter.put(20 + k, 18 - k, [96, 66, 40]);
    }
    painter.put(0, 12, [96, 66, 40]);
    painter.put(25, 12, [96, 66, 40]); // stick arms
    painter.rect(9, 1, 9, 5, [60, 90, 150]);
    painter.rect(9, 1, 9, 1, [100, 140, 200]);
    painter.rect(7, 5, 13, 1, [44, 66, 120]); // the bucket hat
    return { cv: inked(painter).done(), fw: 16 };
  })();
  // Frostmere: an ice fisher's spot (a three-legged stool, a bucket with a fish tail over its rim, a rod propped on a forked stick
  // leaning out over the hole, its line twitching now and then)
  pieceByKind.icefishing = (() => {
    const w = 28,
      h = 22,
      painter = sprite(w, h),
      BUCKET_TIN = [
        [60, 70, 90],
        [110, 124, 146],
        [150, 164, 186],
      ];
    painter.rect(2, 12, 9, 3, WOOD[2]);
    painter.rect(2, 12, 9, 1, WOOD[3]);
    for (const legX of [3, 6, 9]) painter.rect(legX, 15, 1, 6, WOOD[0]); // the stool
    for (let y = 13; y < 21; y++)
      painter.rect(13 + (y < 15 ? 0 : 1), y, y < 15 ? 8 : 6, 1, y === 13 ? BUCKET_TIN[2] : y < 17 ? BUCKET_TIN[1] : BUCKET_TIN[0]);
    painter.rect(15, 11, 2, 2, [230, 150, 60]);
    painter.put(17, 10, [230, 150, 60]);
    painter.put(14, 10, [230, 150, 60]); // the bucket, a tail
    painter.rect(22, 12, 1, 9, WOOD[1]);
    painter.put(21, 11, WOOD[1]);
    painter.put(23, 11, WOOD[1]); // the forked stick
    for (let k = 0; k < 14; k++) painter.put(8 + k, 9 - Math.round(k * 0.55), k < 3 ? [40, 40, 40] : [120, 84, 50]); // the rod
    return {
      cv: inked(painter).done(),
      fw: 20,
      extra: (ctx, x, y, frame) => {
        const twitch = (frame + x * 3) % 160 < 8 ? 2 : 0;
        ctx.strokeStyle = 'rgba(240,248,255,0.9)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x - 14 + 21.5, y - 22 + 2);
        ctx.lineTo(x - 14 + 27, y - 22 + 16 + twitch);
        ctx.stroke();
      },
    };
  })();
  pieceByKind.windchime = (() => {
    const painter = sprite(22, 52),
      CHIME_POST = [
        [96, 78, 60],
        [150, 128, 100],
        [196, 176, 146],
      ],
      CAP = ROOF.blue;
    painter.rect(2, 48, 8, 4, CHIME_POST[0]);
    painter.rect(3, 48, 6, 1, CHIME_POST[2]);
    for (let y = 6; y < 48; y++) {
      painter.rect(4, y, 2, 1, CHIME_POST[2]);
      painter.put(6, y, CHIME_POST[1]);
    } // the post on its foot
    painter.rect(2, 6, 20, 3, CHIME_POST[1]);
    painter.rect(2, 6, 20, 1, CHIME_POST[2]); // the crossbeam
    for (let y = 0; y < 6; y++) {
      const half = 2 + y * 1.6;
      for (let x = Math.round(12 - half); x <= Math.round(12 + half); x++)
        if (x >= 0 && x < 22) painter.put(x, y, y === 5 ? CAP[1] : x < 12 ? CAP[4] : CAP[3]);
    } // the cap
    return {
      cv: inked(painter).done(),
      fw: 8,
      extra: (ctx, x, y, frame) => {
        const TUBE_LENGTHS = [12, 17, 14, 19, 13],
          TUBE_COLORS = ['#e4eefa', '#e8c070', '#d4e4f6', '#e8c070', '#e4eefa'];
        for (let i = 0; i < 5; i++) {
          const hangX = x - 11 + 9 + i * 2.6,
            hangY = y - 52 + 9,
            swing = Math.sin(frame * 0.07 + i * 1.3 + x * 0.1) * 0.2,
            tipX = hangX + Math.sin(swing) * TUBE_LENGTHS[i],
            tipY = hangY + 2 + Math.cos(swing) * TUBE_LENGTHS[i];
          ctx.strokeStyle = 'rgba(60,50,40,0.85)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(hangX, hangY);
          ctx.lineTo(hangX + Math.sin(swing) * 2, hangY + 2);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(40,40,60,0.7)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(hangX + Math.sin(swing) * 2, hangY + 2);
          ctx.lineTo(tipX, tipY);
          ctx.stroke();
          ctx.strokeStyle = TUBE_COLORS[i];
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(hangX + Math.sin(swing) * 2, hangY + 2);
          ctx.lineTo(tipX, tipY);
          ctx.stroke();
          if ((frame + i * 23 + x) % 120 < 6) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(Math.round(tipX) - 1, Math.round(tipY) - 3, 1, 3);
          }
        }
      },
    };
  })();
  // Mistral Heights: the bell tower (the Wind Keeper's tower, the top of the town): a tall whitewashed shaft of dressed stone, an
  // open belfry with the bronze bell swinging in it, a slate spire and a gold finial, a door at its foot, narrow windows
  pieceByKind.mistraltower = (() => {
    const w = 46,
      h = 110,
      painter = sprite(w, h),
      SPIRE_SLATE = ROOF.slate,
      WHITEWASH = [
        [150, 152, 164],
        [204, 206, 214],
        [230, 232, 238],
        [246, 246, 250],
      ];
    for (let y = 50; y < h; y++)
      for (let x = 7; x < 39; x++) {
        const row = Math.floor(y / 7),
          seam = y % 7 === 6 || (x + (row % 2) * 6) % 12 === 0;
        painter.put(x, y, seam ? WHITEWASH[0] : x < 12 ? WHITEWASH[3] : x > 34 ? WHITEWASH[1] : WHITEWASH[2]);
      } // the shaft
    for (let y = 24; y < 50; y++)
      for (let x = 5; x < 41; x++) {
        const inArch = x > 10 && x < 35 && y > 29 + Math.max(0, 5 - Math.sqrt(Math.max(0, 144 - (x - 23) ** 2)) * 0.45) && y < 47;
        painter.put(x, y, inArch ? (y < 34 ? [30, 30, 46] : [52, 56, 76]) : x < 9 ? WHITEWASH[3] : x > 37 ? WHITEWASH[1] : WHITEWASH[2]);
      } // the belfry and its arch
    painter.rect(3, 46, 40, 5, WHITEWASH[1]);
    painter.rect(3, 46, 40, 2, WHITEWASH[3]);
    painter.rect(3, 21, 40, 4, WHITEWASH[1]);
    painter.rect(3, 21, 40, 2, WHITEWASH[3]); // the cornices
    for (let y = 2; y < 22; y++) {
      const half = 1 + y * 1.0;
      for (let x = Math.round(23 - half); x <= Math.round(23 + half); x++) painter.put(x, y, lit(SPIRE_SLATE, x - 23, y - 14, 12));
    } // the spire
    painter.rect(22, 0, 3, 3, [240, 200, 72]);
    painter.put(23, 0, [255, 240, 160]); // the finial
    painter.rect(20, 60, 6, 11, [40, 60, 96]);
    painter.rect(20, 60, 6, 2, WHITEWASH[1]);
    painter.rect(21, 62, 2, 4, [120, 160, 210]); // a narrow window
    painter.rect(17, h - 20, 12, 20, WOOD[0]);
    painter.rect(18, h - 19, 10, 19, WOOD[2]);
    painter.rect(22, h - 19, 1, 19, WOOD[0]);
    for (let x = 17; x < 29; x++) {
      const archHeight = Math.round(Math.sqrt(Math.max(0, 36 - (x - 23) ** 2)));
      for (let y = h - 20 - archHeight; y < h - 20; y++) painter.put(x, y, WOOD[1]);
    } // the door
    return {
      cv: inked(painter).done(),
      fw: 30,
      extra: (ctx, x, y, frame) => {
        const swing = Math.sin(frame * 0.04) * 0.3;
        ctx.save();
        ctx.translate(x, y - h + 30);
        ctx.rotate(swing);
        ctx.fillStyle = '#5a3c14';
        ctx.fillRect(-1, 0, 2, 3);
        ctx.fillStyle = '#b4802c';
        ctx.beginPath();
        ctx.moveTo(-4, 3);
        ctx.lineTo(4, 3);
        ctx.lineTo(8, 14);
        ctx.lineTo(-8, 14);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#e0b050';
        ctx.fillRect(-4, 5, 3, 7);
        ctx.fillStyle = '#7a5418';
        ctx.fillRect(-8, 13, 16, 2);
        ctx.fillStyle = '#3a2810';
        ctx.fillRect(-1, 14, 3, 3);
        ctx.restore();
      },
    };
  })();
  // a flagpole with a waving pennant (drawn each frame)
  pieceByKind.flag = (() => {
    const painter = sprite(8, 40);
    painter.rect(3, 2, 2, 38, [150, 150, 160]);
    painter.rect(3, 2, 1, 38, [210, 210, 220]);
    painter.rect(1, 37, 6, 3, STONE[1]);
    painter.rect(2, 0, 4, 2, [240, 200, 72]);
    return {
      cv: painter.done(),
      fw: 4,
      extra: (ctx, x, y, frame) => {
        ctx.fillStyle = '#e8341c';
        ctx.beginPath();
        ctx.moveTo(x + 1, y - 37);
        for (let i = 0; i <= 14; i++) ctx.lineTo(x + 1 + i, y - 37 + Math.sin(frame * 0.12 + i * 0.5) * 1.5 + i * 0.15);
        for (let i = 14; i >= 0; i--) ctx.lineTo(x + 1 + i, y - 31 + Math.sin(frame * 0.12 + i * 0.5) * 1.5);
        ctx.fill();
      },
    };
  })();
  // Team Harness's banner: a dark pole, a slate-violet banner with their pale "hush" mark (a closed eye), hanging still
  pieceByKind.calmbanner = (() => {
    const painter = sprite(16, 44);
    painter.rect(7, 2, 2, 42, [60, 62, 74]);
    painter.rect(7, 2, 1, 42, [110, 112, 126]);
    painter.rect(4, 41, 8, 3, [70, 72, 84]);
    painter.rect(2, 4, 12, 2, [60, 62, 74]);
    for (let y = 6; y < 26; y++)
      for (let x = 3; x < 13; x++) {
        if (y > 22 && Math.abs(x - 8) < (y - 22) * 1.4) continue;
        painter.put(x, y, x < 5 ? [70, 66, 104] : x > 11 ? [56, 52, 86] : [88, 82, 128]);
      }
    for (let x = 5; x < 11; x++) painter.put(x, 13 + Math.round(Math.abs(x - 7.5) * 0.5), [214, 210, 236]);
    painter.put(6, 15, [214, 210, 236]);
    painter.put(8, 16, [214, 210, 236]);
    painter.put(10, 15, [214, 210, 236]);
    return { cv: inked(painter).done(), fw: 6 };
  })();
  // the Harness Engine (Highcrest Spire): a grey steel drum on struts, three intake fans turning, warning lights, a humming glow
  pieceByKind.engine = (() => {
    const w = 72,
      h = 56,
      painter = sprite(w, h),
      ENGINE_STEEL = [
        [54, 58, 70],
        [86, 92, 108],
        [118, 124, 140],
        [150, 156, 172],
        [190, 196, 210],
      ];
    for (let y = 8; y < 44; y++)
      for (let x = 6; x < w - 6; x++) {
        const dx = (x - w / 2) / (w / 2 - 6),
          isSeam = (y - 8) % 9 === 8;
        painter.put(x, y, isSeam ? ENGINE_STEEL[0] : lit(ENGINE_STEEL, dx * 10, y - 26, 12, 0));
      }
    for (let x = 6; x < w - 6; x++) {
      painter.put(x, 8, ENGINE_STEEL[4]);
      painter.put(x, 43, ENGINE_STEEL[0]);
    }
    for (const strutX of [10, w - 14])
      for (let y = 44; y < h; y++) {
        painter.rect(strutX, y, 4, 1, ENGINE_STEEL[1]);
        painter.put(strutX, y, ENGINE_STEEL[3]);
      }
    painter.rect(4, h - 3, w - 8, 3, ENGINE_STEEL[1]);
    painter.rect(4, h - 3, w - 8, 1, ENGINE_STEEL[3]);
    for (const fanX of [18, 36, 54])
      for (let y = 14; y < 30; y++)
        for (let x = fanX - 8; x < fanX + 8; x++) {
          const distance = Math.hypot(x - fanX + 0.5, y - 22 + 0.5);
          if (distance < 8) painter.put(x, y, distance > 7 ? ENGINE_STEEL[0] : [36, 38, 48]);
        }
    return {
      cv: inked(painter).done(),
      fw: 64,
      extra: (ctx, x, y, frame) => {
        const top = y - h + 2,
          left = x - w / 2;
        for (const fanX of [18, 36, 54]) {
          ctx.save();
          ctx.translate(left + fanX, top + 22);
          ctx.rotate(frame * 0.25);
          ctx.fillStyle = '#9aa0b4';
          for (let i = 0; i < 3; i++) {
            ctx.rotate(TAU / 3);
            ctx.fillRect(-1, -7, 2, 7);
          }
          ctx.restore();
        }
        const blink = (frame >> 4) & 1;
        ctx.fillStyle = blink ? '#ff4040' : '#702020';
        ctx.fillRect(left + 8, top + 34, 3, 3);
        ctx.fillStyle = blink ? '#702020' : '#ff4040';
        ctx.fillRect(left + w - 11, top + 34, 3, 3);
        ctx.fillStyle = `rgba(170,150,255,${0.18 + 0.12 * Math.sin(frame * 0.08)})`;
        ctx.fillRect(left + 8, top + 36, w - 16, 5);
      },
    };
  })();
  // a lighthouse on a rocky point: a white tower with red bands, a gallery, a lamp room whose light sweeps round (drawn each frame)
  pieceByKind.lighthouse = (() => {
    const w = 30,
      h = 92,
      painter = sprite(w, h),
      RED = [
        [150, 30, 30],
        [200, 50, 44],
        [226, 80, 70],
      ];
    for (let y = 26; y < h - 6; y++) {
      const half = 6 + ((y - 26) / (h - 32)) * 4;
      for (let x = Math.round(w / 2 - half); x <= Math.round(w / 2 + half); x++) {
        const isRedBand = Math.floor((y - 26) / 12) % 2 === 1,
          dx = (x - w / 2) / half;
        const bandTones = isRedBand ? RED : [WALL[1], WALL[2], WALL[3]];
        painter.put(x, y, dx < -0.4 ? bandTones[2] : dx > 0.5 ? bandTones[0] : bandTones[1]);
      }
    }
    painter.rect(5, 22, 20, 4, [60, 64, 74]);
    painter.rect(5, 22, 20, 1, [120, 124, 136]);
    for (let y = 10; y < 22; y++)
      for (let x = 9; x < 21; x++) painter.put(x, y, x === 9 || x === 20 || y === 10 ? [50, 54, 64] : [250, 236, 160]);
    for (let y = 2; y < 10; y++) for (let x = 15 - (y - 1); x <= 15 + (y - 1); x++) if (x >= 8 && x < 22) painter.put(x, y, [170, 40, 36]);
    painter.rect(4, h - 6, 22, 6, STONE[1]);
    painter.rect(4, h - 6, 22, 1, STONE[2]);
    painter.rect(12, h - 18, 6, 12, [70, 50, 34]);
    return {
      cv: inked(painter).done(),
      fw: 24,
      extra: (ctx, x, y, frame) => {
        ctx.save();
        ctx.globalAlpha = 0.25 + 0.15 * Math.sin(frame * 0.06);
        ctx.fillStyle = '#fff6c0';
        ctx.beginPath();
        ctx.arc(x, y - h + 16, 7, 0, TAU);
        ctx.fill();
        ctx.restore();
      },
    };
  })();
  // a shaft of daylight through a crack in a cave roof: a soft slanted beam with dust motes (its floor pool is drawn with the glows)
  pieceByKind.lightshaft = (() => {
    const painter = sprite(4, 4);
    return {
      cv: painter.done(),
      fw: 2,
      flat: true,
      extra: (ctx, x, y, frame) => {
        ctx.save();
        const gradient = ctx.createLinearGradient(x, y - 90, x, y);
        gradient.addColorStop(0, 'rgba(255,244,210,0)');
        gradient.addColorStop(1, 'rgba(255,244,210,0.22)');
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.moveTo(x - 6 - 20, y - 90);
        ctx.lineTo(x + 6 - 20, y - 90);
        ctx.lineTo(x + 16, y - 6);
        ctx.lineTo(x - 16, y - 6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(255,248,220,0.7)';
        for (let i = 0; i < 6; i++) {
          const life = ((frame * 0.4 + i * 37) % 80) / 80;
          ctx.fillRect(Math.round(x - 18 + life * 26 + Math.sin(frame * 0.03 + i) * 4), Math.round(y - 88 + life * 80), 1, 1);
        }
        ctx.restore();
      },
    };
  })();
  // a park bench (wooden slats on stone feet) and a flower pot (a stone planter of blooms), for squares and plazas
  pieceByKind.parkbench = (() => {
    const w = 30,
      h = 16,
      painter = sprite(w, h);
    painter.rect(2, 10, 4, 6, STONE[1]);
    painter.rect(w - 6, 10, 4, 6, STONE[1]);
    painter.rect(2, 10, 4, 1, STONE[2]);
    painter.rect(w - 6, 10, 4, 1, STONE[2]);
    for (let slat = 0; slat < 3; slat++) {
      painter.rect(0, 2 + slat * 3, w, 2, WOOD[1]);
      painter.rect(0, 2 + slat * 3, w, 1, WOOD[3]);
    }
    return { cv: inked(painter).done(), fw: 26 };
  })();
  pieceByKind.planter = (() => {
    const w = 16,
      h = 16,
      painter = sprite(w, h);
    for (let y = 8; y < 16; y++)
      for (let x = 2; x < 14; x++) {
        if (y === 15 && (x < 3 || x > 12)) continue;
        painter.put(x, y, x < 5 ? STONE[2] : x > 11 ? STONE[0] : STONE[1]);
      }
    painter.rect(2, 8, 12, 1, [210, 204, 194]);
    for (let k = 0; k < 14; k++) {
      const x = 3 + Math.floor(hash(k, 1, 790) * 10),
        y = 2 + Math.floor(hash(k, 2, 790) * 6);
      painter.put(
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
      painter.put(x, y + 1, [44, 100, 40]);
    }
    return { cv: inked(painter).done(), fw: 12 };
  })();
  // a little bird on the ground: pecks, hops a step now and then (drawn each frame); a sleeping cat curled up
  pieceByKind.bird = (() => {
    const painter = sprite(2, 2);
    return {
      cv: painter.done(),
      fw: 2,
      flat: true,
      extra: (ctx, x, y, frame) => {
        const phase = (frame + x * 7) % 220,
          hop = phase > 200 ? Math.round(Math.sin(((phase - 200) / 20) * Math.PI) * 3) : 0,
          peck = phase % 40 < 6 ? 1 : 0,
          dx = Math.floor((frame + x * 7) / 220) % 2 ? -3 : 0;
        const X = Math.round(x + dx),
          Y = Math.round(y - 2 - hop);
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(X - 2, y, 5, 1);
        ctx.fillStyle = '#5a4a3a';
        ctx.fillRect(X - 2, Y - 3, 4, 3);
        ctx.fillStyle = '#8a7258';
        ctx.fillRect(X - 1, Y - 3, 2, 1);
        ctx.fillStyle = '#4a3a2a';
        ctx.fillRect(X + 2, Y - 4 + peck, 2, 2);
        ctx.fillStyle = '#e8b040';
        ctx.fillRect(X + 4, Y - 3 + peck, 1, 1);
      },
    };
  })();
  pieceByKind.cat = (() => {
    const w = 14,
      h = 9,
      painter = sprite(w, h),
      FUR = [
        [200, 120, 50],
        [232, 160, 80],
        [250, 200, 140],
      ];
    for (let y = 2; y < h; y++)
      for (let x = 1; x < w - 1; x++) {
        const distance = Math.hypot((x - 7) / 6, (y - 5.5) / 3.5);
        if (distance > 1) continue;
        painter.put(x, y, distance > 0.8 ? FUR[0] : y < 5 ? FUR[2] : FUR[1]);
      }
    painter.put(3, 1, FUR[0]);
    painter.put(5, 1, FUR[0]);
    painter.put(3, 2, FUR[1]);
    painter.put(5, 2, FUR[1]);
    for (let x = 9; x < 13; x++) painter.put(x, 7, FUR[0]);
    painter.put(4, 4, [60, 40, 30]);
    return { cv: inked(painter).done(), fw: 10 };
  })();
  // reference B details: a laundry line between two posts (cloths sway), a pumpkin patch, a stone well with a roof, a watering can
  pieceByKind.laundry = (() => {
    const w = 42,
      h = 30,
      painter = sprite(w, h);
    for (const postX of [1, w - 3]) {
      painter.rect(postX, 4, 2, h - 4, WOOD[0]);
      painter.rect(postX, 4, 1, h - 4, WOOD[2]);
    }
    return {
      cv: inked(painter).done(),
      fw: 36,
      extra: (ctx, x, y, frame) => {
        const lineLeft = x - w / 2 + 2,
          lineRight = x + w / 2 - 2,
          lineY = y - h + 7;
        ctx.strokeStyle = '#3a3030';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(lineLeft, lineY);
        ctx.quadraticCurveTo(x, lineY + 4, lineRight, lineY);
        ctx.stroke();
        [
          ['#f4f0e6', 6, 9],
          ['#7aa6d8', 14, 8],
          ['#e8b0b8', 22, 10],
          ['#f4f0e6', 30, 7],
        ].forEach(([color, dx, clothHeight], i) => {
          const sway = Math.round(Math.sin(frame * 0.06 + i) * 1.2),
            X = lineLeft + dx,
            Y = lineY + 2 + Math.round(Math.sin((dx / (lineRight - lineLeft)) * Math.PI) * 3);
          ctx.fillStyle = 'rgba(0,0,0,0.3)';
          ctx.fillRect(X + 1 + sway, Y + 1, 6, clothHeight);
          ctx.fillStyle = color;
          ctx.fillRect(X + sway, Y, 6, clothHeight);
          ctx.fillStyle = 'rgba(255,255,255,0.35)';
          ctx.fillRect(X + sway, Y, 2, clothHeight);
        });
      },
    };
  })();
  pieceByKind.pumpkins = (() => {
    const w = 30,
      h = 14,
      painter = sprite(w, h),
      PUMPKIN = [
        [150, 70, 20],
        [214, 110, 30],
        [240, 150, 50],
      ];
    for (const [px, py, radius] of [
      [6, 9, 5],
      [16, 10, 4],
      [24, 8, 5],
    ]) {
      for (let y = -radius; y <= radius; y++)
        for (let x = -radius - 1; x <= radius + 1; x++) {
          if ((x / (radius + 1)) ** 2 + (y / radius) ** 2 > 1) continue;
          painter.put(
            px + x,
            py + y,
            Math.abs(x) % 3 === 0 && Math.abs(y) < radius - 1 ? PUMPKIN[0] : y < 0 && x < 0 ? PUMPKIN[2] : PUMPKIN[1],
          );
        }
      painter.put(px, py - radius - 1, [70, 110, 40]);
      painter.put(px + 1, py - radius - 2, [70, 110, 40]);
    }
    for (let x = 2; x < w - 2; x += 3) painter.put(x, h - 1, [60, 104, 40]);
    return { cv: inked(painter).done(), fw: 26 };
  })();
  pieceByKind.well = (() => {
    const w = 28,
      h = 40,
      painter = sprite(w, h);
    for (let y = 22; y < h; y++)
      for (let x = 3; x < w - 3; x++) {
        const row = Math.floor((y - 22) / 4),
          seam = (y - 22) % 4 === 3 || (x + row * 3) % 7 === 0;
        painter.put(x, y, seam ? STONE[0] : x < 7 ? STONE[2] : x > w - 8 ? STONE[0] : STONE[1]);
      }
    painter.rect(4, 21, w - 8, 3, [40, 60, 90]);
    painter.rect(5, 22, w - 10, 1, [70, 110, 150]);
    for (const postX of [4, w - 6]) {
      painter.rect(postX, 6, 2, 16, WOOD[0]);
      painter.rect(postX, 6, 1, 16, WOOD[2]);
    }
    for (let y = 0; y < 8; y++)
      for (let x = 1 + (7 - y); x < w - 1 - (7 - y); x++)
        painter.put(x, y + 1, y === 7 ? ROOF.red[0] : y < 2 ? ROOF.red[3] : (x + y) % 4 === 0 ? ROOF.red[1] : ROOF.red[2]);
    painter.rect(9, 12, w - 18, 1, WOOD[1]);
    painter.rect(13, 13, 2, 5, [80, 70, 60]);
    return { cv: inked(painter).done(), fw: 22 };
  })();
  pieceByKind.wateringcan = (() => {
    const painter = sprite(12, 9);
    painter.rect(2, 3, 6, 5, [90, 130, 150]);
    painter.rect(2, 3, 6, 1, [150, 190, 210]);
    painter.rect(8, 4, 3, 1, [90, 130, 150]);
    painter.put(11, 3, [90, 130, 150]);
    painter.rect(3, 1, 4, 1, [60, 90, 110]);
    return { cv: inked(painter).done(), fw: 8 };
  })();
  // a market stall: a wooden table on posts under a striped awning, crates of fruit and fish on it (towns' markets)
  const makeStall = (goodsColors) => {
    const w = 34,
      h = 34,
      painter = sprite(w, h),
      AWNING = [
        [176, 40, 36],
        [226, 70, 60],
        [246, 236, 220],
        [214, 204, 186],
      ];
    for (const postX of [3, w - 5])
      for (let y = 10; y < h - 2; y++) {
        painter.put(postX, y, WOOD[0]);
        painter.put(postX + 1, y, WOOD[2]);
      }
    painter.rect(1, h - 14, w - 2, 4, WOOD[1]);
    painter.rect(1, h - 14, w - 2, 1, WOOD[3]);
    painter.rect(2, h - 10, w - 4, 8, WOOD[0]);
    painter.rect(3, h - 10, w - 6, 7, WOOD[1]);
    for (let i = 0; i < 4; i++) {
      const crateX = 4 + i * 7,
        color = goodsColors[i];
      painter.rect(crateX, h - 18, 6, 4, WOOD[2]);
      for (let k = 0; k < 5; k++) painter.put(crateX + (k % 3) * 2, h - 19 - ((k >> 1) & 1), color);
    }
    for (let y = 2; y < 11; y++)
      for (let x = 0; x < w; x++) {
        const stripe = Math.floor(x / 4) % 2;
        painter.put(x, y, y === 10 ? AWNING[0] : stripe ? AWNING[2] : AWNING[1]);
      }
    for (let x = 0; x < w; x += 4) {
      painter.put(x + 1, 11, AWNING[1]);
      painter.put(x + 2, 11, AWNING[1]);
    }
    return { cv: inked(painter).done(), fw: 30 };
  };
  pieceByKind.stall = makeStall([
    [240, 120, 40],
    [120, 200, 70],
    [230, 60, 70],
    [120, 170, 220],
  ]);
  pieceByKind.stallflowers = makeStall([
    [246, 214, 60],
    [170, 110, 220],
    [250, 236, 120],
    [140, 90, 200],
  ]); // (Saltreach, blind round 2: Gemini's plaza stall sells yellow and purple flowers)
  // a bell tower: a tall white stone tower, an open arch with a bronze bell (swinging), a slate spire
  pieceByKind.belltower = (() => {
    const w = 30,
      h = 84,
      painter = sprite(w, h),
      SPIRE_SLATE = ROOF.slate;
    for (let y = 26; y < h; y++)
      for (let x = 5; x < 25; x++) {
        const row = Math.floor(y / 6),
          seam = y % 6 === 5 || (x + row * 5) % 10 === 0;
        painter.put(x, y, seam ? WALL[1] : x < 9 ? WALL[3] : x > 21 ? WALL[1] : WALL[2]);
      }
    for (let y = 30; y < 44; y++)
      for (let x = 9; x < 21; x++) {
        const archHeight = Math.sqrt(Math.max(0, 1 - ((x - 15) / 6) ** 2)) * 4;
        if (y < 30 + 4 - archHeight) continue;
        painter.put(x, y, [40, 34, 44]);
      }
    for (let y = 0; y < 26; y++) {
      const half = 1 + y * 0.5;
      for (let x = Math.round(15 - half); x <= Math.round(15 + half); x++) painter.put(x, y, lit(SPIRE_SLATE, x - 15, y - 14, 10));
    }
    painter.rect(3, 24, 24, 3, WALL[1]);
    painter.rect(3, 24, 24, 1, WALL[3]);
    painter.rect(12, h - 14, 6, 14, WOOD[0]);
    painter.rect(13, h - 13, 4, 13, WOOD[2]);
    painter.rect(14, 2, 2, 1, [240, 200, 72]);
    return {
      cv: inked(painter).done(),
      fw: 18,
      extra: (ctx, x, y, frame) => {
        const swing = Math.sin(frame * 0.05) * 0.35,
          bellX = x,
          bellY = y - 84 + 32;
        ctx.save();
        ctx.translate(bellX, bellY);
        ctx.rotate(swing);
        ctx.fillStyle = '#b4802c';
        ctx.beginPath();
        ctx.moveTo(-4, 0);
        ctx.lineTo(4, 0);
        ctx.lineTo(6, 8);
        ctx.lineTo(-6, 8);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#e8b85a';
        ctx.fillRect(-3, 1, 2, 6);
        ctx.fillStyle = '#5a3a14';
        ctx.fillRect(-1, 8, 2, 2);
        ctx.restore();
      },
    };
  })();
  // type homes (Glimmer Glade): a toadstool cluster (pink and red caps with white spots), and drifting motes of fairy light
  pieceByKind.toadstool = (() => {
    const variants = [0, 1, 2].map((variant) => {
      const w = 20,
        h = 16,
        painter = sprite(w, h),
        CAP =
          variant === 1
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
      for (const [cx, cy, radius] of [
        [6, 9, 4],
        [13, 7, 5],
        [16, 12, 3],
      ].slice(0, variant === 2 ? 2 : 3)) {
        painter.rect(cx - 1, cy, 2, h - cy, [236, 226, 206]);
        painter.rect(cx - 1, cy, 1, h - cy, [255, 250, 240]);
        for (let y = -radius; y <= 0; y++)
          for (let x = -radius - 1; x <= radius + 1; x++) {
            if ((x / (radius + 1)) ** 2 + (y / radius) ** 2 > 1) continue;
            painter.put(cx + x, cy + y, y < -radius * 0.5 && x < 0 ? CAP[2] : x > radius * 0.4 ? CAP[0] : CAP[1]);
          }
        painter.put(cx - 2, cy - radius + 2, [255, 255, 255]);
        painter.put(cx + 1, cy - radius + 1, [255, 255, 255]);
        painter.put(cx + 2, cy - 2, [255, 255, 255]);
      }
      return inked(painter).done();
    });
    return { cv: variants[0], variants, fw: 16 };
  })();
  pieceByKind.glimmer = (() => {
    const painter = sprite(2, 2);
    return {
      cv: painter.done(),
      fw: 2,
      flat: true,
      extra: (ctx, x, y, frame) => {
        ctx.save();
        for (let i = 0; i < 8; i++) {
          const life = ((frame * 0.5 + i * 29 + x) % 160) / 160,
            alpha = 0.35 + 0.65 * Math.sin(life * Math.PI),
            px = x + Math.sin(frame * 0.02 + i * 1.7) * 14 + (i - 2.5) * 5,
            py = y - 6 - life * 26 + Math.cos(frame * 0.03 + i) * 3;
          ctx.fillStyle = `rgba(255,190,240,${0.22 * alpha})`;
          ctx.beginPath();
          ctx.arc(px, py, 4, 0, TAU);
          ctx.fill();
          ctx.fillStyle = `rgba(255,${210 + (i % 3) * 20},${240 - (i % 2) * 50},${0.95 * alpha})`;
          ctx.fillRect(Math.round(px) - 1, Math.round(py), 3, 1);
          ctx.fillRect(Math.round(px), Math.round(py) - 1, 1, 3);
        }
        const gradient = ctx.createRadialGradient(x, y - 10, 2, x, y - 10, 26);
        gradient.addColorStop(0, 'rgba(255,200,240,0.16)');
        gradient.addColorStop(1, 'rgba(255,200,240,0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(x - 26, y - 36, 52, 52);
        ctx.restore();
      },
    };
  })();
  // type homes 2-7 (2026-11-27): Sparkfield (pylon, coil), Duskhollow (eyes), Sourmire (bubbles), Wyrmscale (nest), Breakstone (training post), Mirrormere (standing stone)
  pieceByKind.pylon = (() => {
    const w = 26,
      h = 64,
      painter = sprite(w, h),
      PYLON_METAL = [
        [70, 76, 88],
        [130, 138, 150],
        [190, 196, 206],
      ];
    for (let y = 4; y < h; y++) {
      const half = 2 + (y / h) * 9;
      const left = Math.round(w / 2 - half),
        right = Math.round(w / 2 + half);
      painter.put(left, y, PYLON_METAL[0]);
      painter.put(left + 1, y, PYLON_METAL[2]);
      painter.put(right, y, PYLON_METAL[0]);
      painter.put(right - 1, y, PYLON_METAL[1]);
      if (y % 8 === 0) for (let x = left; x <= right; x++) painter.put(x, y, PYLON_METAL[1]);
      // (y % 8 < 8 always holds: every row gets its brace pixel)
      if (y % 8 < 8) {
        const bracePosition = (y % 8) / 8;
        painter.put(Math.round(left + (right - left) * bracePosition), y, PYLON_METAL[1]);
      }
    }
    for (const armY of [8, 18]) {
      painter.rect(1, armY, w - 2, 2, PYLON_METAL[1]);
      painter.rect(1, armY, w - 2, 1, PYLON_METAL[2]);
      for (const x of [1, w - 3]) {
        painter.rect(x, armY + 2, 2, 3, [220, 220, 200]);
      }
    }
    painter.rect(w / 2 - 1, 0, 2, 5, PYLON_METAL[1]);
    return {
      cv: inked(painter).done(),
      fw: 18,
      extra: (ctx, x, y, frame) => {
        if ((frame + x) % 150 < 4) {
          ctx.fillStyle = 'rgba(200,230,255,0.9)';
          ctx.fillRect(x - 12, y - 64 + 8, 2, 2);
          ctx.fillRect(x + 10, y - 64 + 18, 2, 2);
        }
      },
    };
  })();
  pieceByKind.coil = (() => {
    const w = 18,
      h = 34,
      painter = sprite(w, h);
    painter.rect(4, h - 6, 10, 6, [70, 76, 88]);
    painter.rect(4, h - 6, 10, 1, [150, 158, 170]);
    for (let y = 10; y < h - 6; y++) {
      painter.put(7, y, y & 1 ? [184, 110, 50] : [230, 160, 80]);
      painter.put(8, y, y & 1 ? [150, 84, 36] : [210, 140, 64]);
      painter.put(9, y, y & 1 ? [184, 110, 50] : [230, 160, 80]);
      painter.put(10, y, y & 1 ? [150, 84, 36] : [200, 130, 60]);
    }
    for (let y = 2; y < 11; y++)
      for (let x = 3; x < 15; x++) {
        const distance = Math.hypot((x - 8.5) / 5.5, (y - 6) / 4.5);
        if (distance <= 1) painter.put(x, y, distance > 0.8 ? [90, 96, 108] : y < 5 ? [230, 234, 240] : [170, 176, 188]);
      }
    return {
      cv: inked(painter).done(),
      fw: 12,
      extra: (ctx, x, y, frame) => {
        const arcFrame = (frame + x * 3) % 90;
        if (arcFrame > 30) return;
        ctx.save();
        ctx.strokeStyle = `rgba(190,230,255,${0.9 - arcFrame / 40})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        let px = x,
          py = y - 28;
        ctx.moveTo(px, py);
        for (let i = 0; i < 5; i++) {
          px += (hash(frame >> 2, i, x) - 0.5) * 14;
          py -= 3 + hash(i, frame >> 2, x) * 4;
          ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.fillStyle = 'rgba(160,210,255,0.25)';
        ctx.beginPath();
        ctx.arc(x, y - 30, 9, 0, TAU);
        ctx.fill();
        ctx.restore();
      },
    };
  })();
  pieceByKind.eyes = (() => {
    const painter = sprite(2, 2);
    return { cv: painter.done(), fw: 2, flat: true };
  })(); // (drawn over the dusk in sky(): Duskhollow)
  pieceByKind.bubbles = (() => {
    const painter = sprite(2, 2);
    return {
      cv: painter.done(),
      fw: 2,
      flat: true,
      extra: (ctx, x, y, frame) => {
        for (let i = 0; i < 4; i++) {
          const life = ((frame + i * 40 + x) % 160) / 160,
            radius = 1.5 + life * 3,
            px = x + (i - 1.5) * 6 + Math.sin(frame * 0.05 + i) * 2;
          ctx.strokeStyle = `rgba(220,160,255,${0.8 * (1 - life)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(px, y - life * 6, radius, 0, TAU);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(150,80,190,0.12)';
        ctx.beginPath();
        ctx.ellipse(x, y - 14, 22, 10, 0, 0, TAU);
        ctx.fill();
      },
    };
  })();
  pieceByKind.nest = (() => {
    const w = 30,
      h = 14,
      painter = sprite(w, h);
    for (let y = 2; y < h; y++)
      for (let x = 0; x < w; x++) {
        const distance = Math.hypot((x - 15) / 15, (y - 8) / 6);
        if (distance > 1) continue;
        painter.put(x, y, distance > 0.6 ? ((x + y) % 3 ? [120, 84, 46] : [168, 120, 66]) : [70, 48, 30]);
      }
    for (const [eggX, color] of [
      [11, [150, 200, 230]],
      [16, [236, 210, 160]],
      [20, [150, 200, 230]],
    ]) {
      painter.rect(eggX, 5, 4, 4, color);
      painter.put(eggX, 5, [255, 255, 255]);
    }
    return { cv: inked(painter).done(), fw: 24 };
  })();
  pieceByKind.dummy = (() => {
    const w = 16,
      h = 34,
      painter = sprite(w, h);
    painter.rect(6, 4, 4, h - 4, WOOD[1]);
    painter.rect(6, 4, 1, h - 4, WOOD[3]);
    painter.rect(2, 12, 12, 3, WOOD[0]);
    painter.rect(2, 12, 12, 1, WOOD[2]);
    for (let y = 16; y < 26; y++) painter.rect(4, y, 8, 1, y & 1 ? [200, 176, 120] : [170, 146, 96]);
    painter.rect(5, 0, 6, 5, [210, 186, 140]);
    return { cv: inked(painter).done(), fw: 10 };
  })();
  pieceByKind.menhir = (() => {
    const variants = [0, 1].map((variant) => {
      const w = 16,
        h = 40 - variant * 8,
        painter = sprite(w, h);
      for (let y = 0; y < h; y++) {
        const half = 5 + Math.sin(y * 0.3 + variant) * 0.8 - (y < 6 ? (6 - y) * 0.6 : 0);
        for (let x = Math.round(8 - half); x <= Math.round(8 + half); x++)
          painter.put(x, y, x < 7 ? STONE[2] : x > 10 ? STONE[0] : STONE[1]);
      }
      for (let i = 0; i < 5; i++) painter.put(7 + (i % 2), 10 + i * 4, [150, 120, 210]);
      for (let i = 0; i < 6; i++)
        painter.put(4 + Math.floor(hash(i, variant, 940) * 8), h - 3 - Math.floor(hash(variant, i, 941) * 10), [70, 110, 50]);
      return inked(painter).done();
    });
    return {
      cv: variants[0],
      variants,
      fw: 12,
      extra: (ctx, x, y, frame) => {
        const alpha = 0.15 + 0.12 * Math.sin(frame * 0.04 + x);
        ctx.fillStyle = `rgba(190,150,255,${alpha})`;
        ctx.beginPath();
        ctx.arc(x, y - 22, 9, 0, TAU);
        ctx.fill();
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
    // (ARC, two pale blue spark tones, is not used by any piece)
    ARC = [
      [120, 226, 255],
      [220, 248, 255],
    ];
  pieceByKind.stormtree = (() => {
    const variants = [0, 1].map((variant) => {
      const w = 84,
        h = 112,
        painter = sprite(w, h),
        SILVER_BARK = [
          [66, 68, 74],
          [134, 136, 142],
          [176, 178, 184],
          [216, 218, 222],
        ];
      const glow = [];
      /**
       * Paints a branch of the storm tree from (x, y): length px along angle (radians, PI / 2 is straight up), width px thick,
       * wobbling a little. Some pixels of the thick parts go into glow (the lit scars). A branch of depth below 4 forks now and
       * then into a thinner child branch (depth + 1).
       */
      const drawBranch = (x, y, length, angle, width, depth) => {
        for (let step = 0; step < length; step++) {
          const X = x + Math.cos(angle) * step + Math.sin(step * 0.4 + depth) * 0.6,
            Y = y - Math.sin(angle) * step;
          for (let k = 0; k < width; k++)
            painter.put(
              X + k - width / 2,
              Y,
              k === 0 ? SILVER_BARK[3] : k === width - 1 ? SILVER_BARK[0] : k < width / 2 ? SILVER_BARK[2] : SILVER_BARK[1],
            );
          if (width >= 3 && hash(Math.round(X), Math.round(Y), 960 + variant) < 0.22) glow.push([Math.round(X), Math.round(Y)]);
          if (depth < 4 && step > length * 0.35 && hash(step, depth, 961 + variant) < 0.09)
            drawBranch(
              X,
              Y,
              length * (0.42 + hash(step, depth, 962) * 0.2),
              angle + (hash(step, depth, 963) < 0.5 ? 0.7 : -0.7) + (hash(depth, step, 964) - 0.5) * 0.4,
              Math.max(1, width - 2),
              depth + 1,
            );
        }
      };
      drawBranch(42, h - 2, 68 + variant * 6, Math.PI / 2 + (variant ? 0.08 : -0.06), 10, 0);
      drawBranch(42, h - 30, 36, Math.PI / 2 + 0.9, 5, 1);
      drawBranch(42, h - 36, 38, Math.PI / 2 - 0.85, 5, 1);
      for (let x = 30; x < 55; x++)
        for (let y = h - 6; y < h; y++)
          if (Math.abs(x - 42) < 11 - (h - y) * 1.4) painter.put(x, y, x < 42 ? SILVER_BARK[2] : SILVER_BARK[1]); // the root flare
      inked(painter);
      let y0 = h - 6;
      for (let k = 0; k < 18; k++) {
        const X = 40 + Math.round(Math.sin(k * 0.9) * 2),
          Y = y0 - k * 3;
        painter.put(X, Y, BOLT[0]);
        painter.put(X, Y + 1, BOLT[0]);
        painter.put(X + 1, Y + 2, BOLT[1]);
      } // a glowing scar up the trunk
      for (const [X, Y] of glow) {
        painter.put(X, Y, BOLT[0]);
        painter.put(X, Y + 1, BOLT[0]);
      }
      return painter.done();
    });
    return {
      cv: variants[0],
      variants,
      fw: 14,
      extra: (ctx, x, y, frame) => {
        const alpha = 0.12 + 0.1 * Math.sin(frame * 0.07 + x);
        ctx.fillStyle = `rgba(255,220,80,${alpha})`;
        ctx.fillRect(x - 3, y - 60, 6, 56);
      },
    };
  })();
  pieceByKind.bigpylon = (() => {
    const w = 64,
      h = 120,
      painter = sprite(w, h),
      metal = RUST;
    // the x of the tower's two legs at row y: 5 px either side of the middle at the top, 27 px at the foot
    const leftX = (y) => Math.round(w / 2 - (5 + (y / h) * 22)),
      rightX = (y) => Math.round(w / 2 + (5 + (y / h) * 22));
    for (let y = 8; y < h - 4; y++) {
      for (let k = 0; k < 3; k++) {
        painter.put(leftX(y) + k, y, metal[k ? 2 : 3]);
        painter.put(rightX(y) - k, y, metal[k ? 1 : 0]);
      }
    }
    for (let y0 = 14; y0 < h - 10; y0 += 14) {
      const y1 = y0 + 14;
      for (let frac = 0; frac <= 1; frac += 0.02) {
        const braceY = y0 + (y1 - y0) * frac;
        painter.put(leftX(y0) + (rightX(y1) - leftX(y0)) * frac, braceY, metal[2]);
        painter.put(rightX(y0) - (rightX(y1) - leftX(y0)) * frac, braceY, metal[1]);
      }
      for (let x = leftX(y0); x <= rightX(y0); x++) {
        painter.put(x, y0, metal[3]);
        painter.put(x, y0 + 1, metal[1]);
      }
    }
    for (const [armY, armHalfWidth] of [
      [16, 30],
      [34, 26],
    ]) {
      painter.rect(w / 2 - armHalfWidth, armY, armHalfWidth * 2, 3, metal[2]);
      painter.rect(w / 2 - armHalfWidth, armY, armHalfWidth * 2, 1, metal[4]);
      painter.rect(w / 2 - armHalfWidth, armY + 3, armHalfWidth * 2, 1, metal[0]);
      for (const x of [w / 2 - armHalfWidth + 1, w / 2 + armHalfWidth - 3]) {
        painter.rect(x, armY + 4, 2, 5, [210, 206, 190]);
        painter.put(x, armY + 9, [120, 116, 104]);
      }
    }
    painter.rect(w / 2 - 2, 0, 4, 10, metal[2]);
    painter.rect(w / 2 - 1, 0, 1, 10, metal[4]);
    for (const [x, y] of [
      [leftX(h - 5) - 2, h - 6],
      [rightX(h - 5) - 4, h - 6],
    ])
      painter.rect(x, y, 8, 6, STONE[1]);
    return {
      cv: inked(painter).done(),
      fw: 40,
      extra: (ctx, x, y, frame) => {
        // two sparks blink near the ends of the cross-arms for 5 frames in every 170 (offset by x, so pylons blink apart)
        if ((frame + x) % 170 < 5) {
          ctx.fillStyle = 'rgba(200,240,255,0.95)';
          ctx.fillRect(x - 30, y - 100, 3, 3);
          ctx.fillRect(x + 27, y - 82, 3, 3);
        }
      },
    };
  })();
  pieceByKind.streetlamp = (() => {
    const w = 14,
      h = 56,
      painter = sprite(w, h),
      iron = IRON;
    painter.rect(3, h - 5, 8, 5, iron[1]);
    painter.rect(3, h - 5, 8, 1, iron[3]);
    for (let y = 14; y < h - 5; y++) {
      painter.put(6, y, iron[3]);
      painter.put(7, y, iron[1]);
    }
    painter.rect(4, 13, 6, 2, iron[1]);
    painter.rect(2, 2, 10, 11, iron[0]);
    painter.rect(3, 3, 8, 9, [255, 214, 110]);
    painter.rect(3, 3, 4, 4, [255, 246, 210]);
    painter.rect(1, 1, 12, 2, iron[2]);
    painter.rect(5, 0, 4, 1, iron[2]);
    return {
      cv: inked(painter).done(),
      fw: 6,
      extra: (ctx, x, y, frame) => {
        const flicker = 0.8 + 0.2 * Math.sin(frame * 0.09 + x),
          gradient = ctx.createRadialGradient(x, y - 49, 2, x, y - 49, 30);
        gradient.addColorStop(0, `rgba(255,220,120,${0.22 * flicker})`);
        gradient.addColorStop(1, 'rgba(255,220,120,0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(x - 30, y - 79, 60, 60);
      },
    };
  })();
  pieceByKind.coiljar = (() => {
    const w = 50,
      h = 74,
      painter = sprite(w, h),
      cx = w / 2;
    for (let y = 44; y < h - 2; y++)
      for (let x = 5; x < w - 5; x++) {
        const dx = (x - cx) / 20,
          isOutsideBottom = y > h - 8 && Math.hypot(dx, (y - (h - 8)) / 5) > 1;
        if (Math.abs(dx) > 1 || isOutsideBottom) continue;
        let color = dx < -0.6 ? IRON[3] : dx < -0.1 ? IRON[2] : dx < 0.55 ? IRON[1] : IRON[0];
        color = mix(color, RUST[2], 0.45);
        if (smooth(x, y, 6, 970) > 0.6) color = mix(color, RUST[3], 0.5);
        if (y === 52 || y === 53) color = RUST[1];
        if (y === 50 && (x & 3) === 0) color = IRON[4];
        painter.put(x, y, color);
      }
    for (let y = 38; y < 50; y++)
      for (let x = 3; x < w - 3; x++) {
        const distance = Math.hypot((x - cx) / 22, (y - 44) / 6);
        if (distance > 1) continue;
        painter.put(x, y, distance > 0.82 ? IRON[0] : y < 43 ? IRON[3] : IRON[2]);
      } // the steel rim (seen from above)
    painter.rect(cx - 5, h - 22, 10, 15, IRON[0]);
    painter.rect(cx - 4, h - 21, 8, 13, RUST[1]);
    for (let y = h - 19; y < h - 9; y += 2) painter.rect(cx - 3, y, 6, 1, RUST[3]); // a hatch
    for (const [sx, sy] of [
      [0, 56],
      [w - 6, 56],
      [3, h - 10],
      [w - 9, h - 10],
    ]) {
      painter.rect(sx, sy, 6, 5, IRON[2]);
      painter.rect(sx, sy, 6, 1, IRON[4]);
    } // pipe stubs and feet
    for (let y = 12; y < 42; y++)
      for (let x = 10; x < w - 10; x++) {
        const dx = (x - cx) / 14,
          domeDistance = y < 24 ? Math.hypot(dx, (y - 24) / 12) : Math.abs(dx);
        if (domeDistance > 1) continue;
        painter.put(
          x,
          y,
          domeDistance > 0.88 ? [196, 222, 232] : dx < -0.45 && y < 36 && y > 16 ? [240, 250, 255] : [190, 216, 230],
          domeDistance > 0.88 ? 255 : 60,
        );
      }
    for (const legX of [8, cx - 1, w - 10]) painter.rect(legX, h - 6, 3, 6, RUST[1]); // stubby legs
    for (let y = 46; y < h - 6; y++) {
      painter.put(w - 9, y, IRON[3]);
      painter.put(w - 6, y, IRON[1]);
      if (y % 3 === 0) {
        painter.put(w - 8, y, IRON[2]);
        painter.put(w - 7, y, IRON[2]);
      }
    } // a ladder up the side
    for (let y = 22; y < 40; y++)
      for (let x = cx - 6; x <= cx + 6; x++) {
        const phase = (((y + (x - cx) * 0.5) % 4) + 4) % 4;
        if (phase < 1.2) painter.put(x, y, Math.abs(x - cx) < 3 ? [255, 214, 120] : [196, 116, 48]);
        else if (Math.abs(x - cx) < 1.5) painter.put(x, y, [255, 236, 120]);
      } // a copper spring round a glowing core
    painter.rect(cx - 1, 15, 2, 6, [255, 240, 160]);
    return {
      cv: painter.done(),
      fw: 36,
      extra: (ctx, x, y, frame) => {
        const flicker = 0.55 + 0.45 * Math.sin(frame * 0.13 + x * 0.3),
          gradient = ctx.createRadialGradient(x, y - 48, 3, x, y - 48, 34);
        gradient.addColorStop(0, `rgba(255,226,90,${0.45 * flicker})`);
        gradient.addColorStop(1, 'rgba(255,226,90,0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(x - 34, y - 82, 68, 68);
        // for 12 frames in every 50, a little lightning zigzag runs down from the top of the glass
        if ((frame + x) % 50 < 12) {
          ctx.strokeStyle = 'rgba(255,240,140,0.95)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          let px = x,
            py = y - 60;
          ctx.moveTo(px, py);
          for (let i = 0; i < 5; i++) {
            px += (hash(frame >> 2, i, x) - 0.5) * 16;
            py += 4;
            ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
      },
    };
  })();
  pieceByKind.orerock = (() => {
    const COPPER = [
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
    ].map(([w, h, lumpCount], variant) => {
      const painter = sprite(w, h);
      const lumps = [...Array(lumpCount)].map((_, i) => [
        w / 2 + (i - (lumpCount - 1) / 2) * w * 0.28 + (hash(i, variant, 981) - 0.5) * 4,
        h * (i === 1 ? 0.45 : 0.62),
        w * (i === 1 ? 0.3 : 0.32),
        h * (i === 1 ? 0.42 : 0.36),
      ]);
      for (const [cx, cy, rx, ry] of lumps.sort((a, b) => a[1] - b[1]))
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            const dx = (x - cx) / rx,
              dy = (y - cy) / ry,
              angle = Math.atan2(dy, dx),
              radius = 0.9 + Math.sin(angle * 3 + cx) * 0.08;
            if (dx * dx + dy * dy > radius * radius) continue;
            const facet = Math.round((angle + Math.PI) / (TAU / 6)) % 6,
              normalX = Math.cos((facet * TAU) / 6 - Math.PI),
              normalY = Math.sin((facet * TAU) / 6 - Math.PI),
              isInner = dx * dx + dy * dy < 0.25;
            const light = isInner ? 0.62 - dx * 0.2 - dy * 0.3 : 0.5 - normalX * 0.35 - normalY * 0.45;
            let color = COPPER[light > 0.85 ? 4 : light > 0.6 ? 3 : light > 0.35 ? 2 : 1];
            if (hash(x, y, 980 + variant) < 0.03) color = [250, 200, 140];
            painter.put(x, y, color);
          }
      return inked(painter).done();
    });
    return { cv: variants[0], variants, fw: 20 };
  })();
  pieceByKind.stone = (() => {
    const variants = [0, 1].map((variant) => {
      const w = 16,
        h = 11,
        painter = sprite(w, h);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const distance = ((x - 8) / (7 - variant)) ** 2 + ((y - 6) / 5) ** 2;
          if (distance <= 1) painter.put(x, y, lit(IRON, x - 8, y - 6, 6));
        }
      return inked(painter).done();
    });
    return { cv: variants[0], variants, fw: 12 };
  })();
  pieceByKind.greyrocks = (() => {
    const variants = [0, 1].map((variant) => {
      const w = 48,
        h = 34,
        painter = sprite(w, h);
      for (const [cx, cy, rx, ry] of variant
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
            const distance = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
            if (distance > 1 || (painter.has(x, y) && y < cy)) continue;
            painter.put(x, y, lit(IRON, x - cx, y - cy, rx, (hash(x, y, 990) - 0.5) * 0.2));
          }
      return inked(painter).done();
    });
    return { cv: variants[0], variants, fw: 40 };
  })();
  pieceByKind.sparkplant = (() => {
    const variants = [0, 1, 2].map((variant) => {
      const w = 44,
        h = 40,
        painter = sprite(w, h),
        leafColors =
          variant === 1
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
        const angle = Math.PI * (0.1 + (0.8 * k) / 10) + (hash(k, variant, 995) - 0.5) * 0.2,
          length = 18 + hash(k, variant, 996) * 16 - Math.abs(k - 5) * 1.2;
        for (let step = 0; step < length; step++) {
          const X = 22 + Math.cos(angle) * step,
            Y = h - 3 - Math.sin(angle) * step * (1 - (step / length) * 0.15),
            width = Math.max(1, Math.round(3.2 * (1 - step / length)));
          for (let i = 0; i < width; i++)
            painter.put(X + i, Y, step > length - 4 && variant !== 1 ? leafColors[3] : i === 0 ? leafColors[2] : leafColors[1]);
        }
      }
      return inked(painter).done();
    });
    return {
      cv: variants[0],
      variants,
      fw: 24,
      extra: (ctx, x, y, frame) => {
        if ((frame + x * 7) % 120 > 6) return;
        ctx.fillStyle = 'rgba(200,250,255,0.95)';
        ctx.fillRect(x - 6 + (x % 11), y - 22, 2, 2);
      },
    };
  })();
  pieceByKind.sparknest = (() => {
    const w = 60,
      h = 40,
      painter = sprite(w, h);
    for (let angle = 0; angle < TAU; angle += 0.33) {
      const cx = 30 + Math.cos(angle) * 21,
        cy = 24 + Math.sin(angle) * 10,
        radius = 5 + hash(Math.round(angle * 10), 1, 1000) * 2;
      for (let y = -radius; y <= radius; y++)
        for (let x = -radius - 1; x <= radius + 1; x++)
          if ((x / (radius + 1)) ** 2 + (y / radius) ** 2 <= 1) painter.put(cx + x, cy + y, lit(DARKCLIFF, x, y, radius));
    }
    for (let y = 18; y < 32; y++)
      for (let x = 14; x < 46; x++)
        if (((x - 30) / 15) ** 2 + ((y - 25) / 6) ** 2 < 1 && !painter.has(x, y)) painter.put(x, y, [60, 44, 30]);
    for (let y = 10; y < 26; y++)
      for (let x = 22; x < 38; x++) {
        const distance = Math.hypot(x - 30, y - 18);
        if (distance < 8) painter.put(x, y, distance < 3 ? [255, 250, 200] : y < 17 ? [255, 226, 80] : [228, 186, 40]);
      }
    return {
      cv: inked(painter).done(),
      fw: 50,
      extra: (ctx, x, y, frame) => {
        const flicker = 0.6 + 0.4 * Math.sin(frame * 0.1),
          gradient = ctx.createRadialGradient(x, y - 22, 2, x, y - 22, 24);
        gradient.addColorStop(0, `rgba(255,230,90,${0.4 * flicker})`);
        gradient.addColorStop(1, 'rgba(255,230,90,0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(x - 24, y - 46, 48, 48);
        if ((frame + x) % 70 < 8) {
          ctx.fillStyle = '#fff6b0';
          ctx.fillRect(x - 10, y - 32, 2, 4);
          ctx.fillRect(x + 9, y - 30, 2, 4);
        }
      },
    };
  })();
  pieceByKind.gear = (() => {
    const variants = [18, 24].map((size) => {
      const painter = sprite(size, size),
        radius = size / 2;
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
          const dx = x - radius + 0.5,
            dy = y - radius + 0.5,
            distance = Math.hypot(dx, dy),
            angle = Math.atan2(dy, dx),
            isTooth = Math.cos(angle * 8) > 0.2;
          if (distance > radius - 0.5 || (distance > radius - 3 && !isTooth) || distance < radius * 0.32) continue;
          painter.put(x, y, distance > radius * 0.7 ? (dy < 0 ? RUST[3] : RUST[2]) : RUST[1]);
        }
      return inked(painter).done();
    });
    return { cv: variants[0], variants, fw: 2, flat: true };
  })();
  // the water wheel is drawn whole in extra(), each frame, as it turns; its sprite is an empty 4 x 4 placeholder
  pieceByKind.waterwheel = (() => {
    const painter = sprite(4, 4);
    return {
      cv: painter.done(),
      fw: 30,
      extra: (ctx, x, y, frame) => {
        const cx = x,
          cy = y - 18,
          radius = 19,
          // (squash: the wheel's width as a share of its height, seen almost edge-on; turn: its angle, 0.025 radians per frame)
          squash = 0.45,
          turn = frame * 0.025; // a wheel on the bank, seen at an angle, turning in the current
        ctx.fillStyle = rgb(WOOD[0]);
        ctx.fillRect(cx + 4, cy - 3, 18, 5);
        ctx.fillStyle = rgb(IRON[2]);
        ctx.fillRect(cx + 16, cy - 7, 9, 12);
        ctx.fillStyle = rgb(IRON[4]);
        ctx.fillRect(cx + 16, cy - 7, 9, 2);
        // 12 paddles as [x, y, depth]; depth (the cosine) below 0 puts a paddle behind the axle, drawn in the darker back pass
        const paddles = [...Array(12)].map((_, i) => {
          const angle = turn + (i * TAU) / 12;
          return [cx + Math.cos(angle) * radius * squash, cy + Math.sin(angle) * radius, Math.cos(angle)];
        });
        for (const isBack of [true, false]) {
          ctx.strokeStyle = rgb(isBack ? WOOD[0] : WOOD[1]);
          ctx.lineWidth = isBack ? 3 : 4;
          ctx.beginPath();
          ctx.ellipse(cx + (isBack ? -4 : 0), cy, radius * squash, radius, 0, 0, TAU);
          ctx.stroke();
          for (const [px, py, z] of paddles) {
            if (z < 0 !== isBack) continue;
            ctx.fillStyle = rgb(PALETTE.ink);
            ctx.fillRect(px - 6 + (isBack ? -4 : 0), py - 2, 10, 5);
            ctx.fillStyle = rgb(isBack ? WOOD[1] : WOOD[3]);
            ctx.fillRect(px - 5 + (isBack ? -4 : 0), py - 1, 8, 3);
          }
          if (isBack) {
            ctx.strokeStyle = rgb(WOOD[0]);
            ctx.lineWidth = 2;
            for (let i = 0; i < 6; i++) {
              const angle = turn + (i * TAU) / 6;
              ctx.beginPath();
              ctx.moveTo(cx - 2, cy);
              ctx.lineTo(cx - 2 + Math.cos(angle) * radius * squash, cy + Math.sin(angle) * (radius - 2));
              ctx.stroke();
            }
          }
        }
        ctx.strokeStyle = rgb(WOOD[3]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(cx, cy, radius * squash - 1, radius - 1, 0, Math.PI * 0.6, Math.PI * 1.4);
        ctx.stroke();
        ctx.fillStyle = rgb(RUST[1]);
        ctx.fillRect(cx - 3, cy - 3, 6, 6);
        for (let i = 0; i < 10; i++) {
          const life = ((frame * 1.5 + i * 11) % 30) / 30,
            foamX = cx - 14 + i * 3 + Math.sin(i * 2.1) * 2,
            foamY = cy + radius - 3 + life * 5;
          ctx.fillStyle = `rgba(240,250,255,${0.9 * (1 - life)})`;
          ctx.fillRect(Math.round(foamX), Math.round(foamY), 2 + (i % 2), 1);
        }
      },
    };
  })(); // (white water churned at its foot)
  pieceByKind.generator = (() => {
    const w = 56,
      h = 118,
      painter = sprite(w, h);
    for (const [pipeX, pipeTop] of [
      [14, 0],
      [24, 12],
      [34, 4],
    ])
      for (let y = pipeTop; y < h - 40; y++) {
        painter.put(pipeX, y, RUST[3]);
        painter.put(pipeX + 1, y, RUST[2]);
        painter.put(pipeX + 2, y, RUST[1]);
        if (y % 26 === 0) painter.rect(pipeX - 1, y, 5, 2, RUST[0]);
      }
    painter.rect(8, 2, 32, 4, RUST[2]);
    for (let y = h - 44; y < h - 4; y++)
      for (let x = 4; x < w - 6; x++) {
        let color = x < 12 ? RUST[3] : x < w - 16 ? RUST[2] : RUST[1];
        if (y < h - 40) color = RUST[4];
        if (hash(x >> 1, y >> 1, 1010) < 0.08) color = RUST[0];
        painter.put(x, y, color);
      }
    painter.rect(12, h - 34, 12, 8, IRON[0]);
    painter.rect(13, h - 33, 3, 2, [120, 230, 140]);
    painter.rect(18, h - 33, 3, 2, [250, 90, 60]);
    painter.rect(28, h - 32, 14, 18, IRON[1]);
    for (let y = h - 30; y < h - 15; y += 3) painter.rect(29, y, 12, 1, IRON[3]);
    for (let y = h - 30; y < h - 6; y++) {
      painter.put(w - 5, y, RUST[2]);
      painter.put(w - 4, y, RUST[1]);
    }
    painter.rect(w - 8, h - 30, 6, 3, RUST[3]);
    return {
      cv: inked(painter).done(),
      fw: 44,
      extra: (ctx, x, y, frame) => {
        if ((frame + x) % 90 < 10) {
          ctx.fillStyle = 'rgba(150,230,255,0.9)';
          ctx.fillRect(x + 22, y - 8 - ((frame >> 1) % 6), 2, 2);
        }
      },
    };
  })();
  pieceByKind.tank = (() => {
    const w = 46,
      h = 56,
      painter = sprite(w, h);
    for (let y = 6; y < h - 2; y++)
      for (let x = 2; x < w - 2; x++) {
        let color = x < 10 ? IRON[3] : x < 30 ? IRON[2] : IRON[1];
        if (hash(x >> 2, y >> 2, 1020) < 0.25) color = mix(color, RUST[2], 0.7);
        if (y < 10) color = IRON[4];
        painter.put(x, y, color);
      }
    painter.rect(8, 18, 14, 12, mix(RUST[3], [220, 220, 220], 0.3));
    painter.rect(10, 20, 10, 8, RUST[2]);
    for (let x = 2; x < w - 2; x += 11) painter.rect(x, 6, 2, h - 8, IRON[0]);
    return { cv: inked(painter).done(), fw: 40 };
  })();
  pieceByKind.sparkfire = (() => {
    const w = 20,
      h = 16,
      painter = sprite(w, h);
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * TAU;
      painter.rect(10 + Math.cos(angle) * 7 - 2, 11 + Math.sin(angle) * 3 - 1, 4, 3, STONE[(i % 2) + 1]);
    }
    painter.rect(7, 5, 6, 6, [255, 230, 90]);
    painter.rect(9, 2, 2, 5, [255, 250, 210]);
    return {
      cv: inked(painter).done(),
      fw: 16,
      extra: (ctx, x, y, frame) => {
        const flicker = 0.6 + 0.4 * Math.sin(frame * 0.25),
          gradient = ctx.createRadialGradient(x, y - 8, 1, x, y - 8, 20);
        gradient.addColorStop(0, `rgba(255,220,80,${0.5 * flicker})`);
        gradient.addColorStop(1, 'rgba(255,220,80,0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(x - 20, y - 28, 40, 40);
        ctx.fillStyle = '#fff3a0';
        for (let i = 0; i < 3; i++) {
          const life = ((frame + i * 20) % 60) / 60;
          ctx.fillRect(x - 3 + i * 3 + Math.sin(frame * 0.2 + i) * 2, y - 10 - life * 16, 1, 2);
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
    DUSK_LEAF = [
      [8, 20, 30],
      [16, 36, 50],
      [26, 54, 70],
      [40, 76, 92],
    ];
  /**
   * A gnarled tree, as Duskhollow's and Sourmire's: roots, a trunk forking depth times into curving limbs, and leaf clumps at
   * some limb tips. Returns the inked w x h canvas.
   * @param {number} trunkR the trunk's radius, px
   * @param {number} trunkLength the trunk's length, px
   * @param {number} depth how many times the limbs fork
   * @param {number} seed the hash seed that shapes the tree
   * @param {number} leafChance the share (0-1) of limb tips that get a leaf clump; 0 leaves the tree bare
   * BK and LF are the bark and leaf tones; post(painter, tips) paints more over the tree (the roots' ends are in tips too).
   */
  const gnarlTree = (w, h, trunkR, trunkLength, depth, seed, leafChance, BK = BARK, LF = DUSK_LEAF, post = null) => {
    const painter = sprite(w, h); // (BK, LF, post: Sourmire's mossy swamp trees)
    // a round slice of bark, lit by which side of the limb it is on (crossAngle: across the limb)
    const drawDisc = (cx, cy, radius, crossAngle) => {
      for (let y = Math.floor(cy - radius); y <= cy + radius; y++)
        for (let x = Math.floor(cx - radius); x <= cx + radius; x++) {
          const dx = x + 0.5 - cx,
            dy = y + 0.5 - cy;
          if (dx * dx + dy * dy > radius * radius) continue;
          const side = (dx * Math.cos(crossAngle) + dy * Math.sin(crossAngle)) / Math.max(1, radius),
            noise = (hash(x, y >> 1, seed) - 0.5) * 0.35 + (Math.sin(y * 0.9 + x * 0.2) > 0.85 ? -0.3 : 0);
          painter.put(x, y, BK[Math.max(1, Math.min(4, Math.round(2.4 - side * 1.6 + noise)))]);
        }
    };
    const tips = [];
    /**
     * Paints a limb as a row of discs from (x, y): length px, leaving at startAngle (radians, PI / 2 is up) and bending on the
     * way, its radius tapering to 65%. While level is above 0 it forks at its end into thinner limbs (three at the trunk and
     * the level after it, then two); at level 0, or once too thin, its end goes into tips. branchId seeds the hash of each limb.
     */
    const drawLimb = (x, y, startAngle, length, radius, level, branchId) => {
      const bend = (hash(branchId, level, seed + 1) - 0.5) * 0.9,
        steps = Math.max(4, Math.ceil(length / 1.5));
      let px = x,
        py = y,
        angle = startAngle;
      for (let i = 0; i <= steps; i++) {
        const frac = i / steps;
        angle = startAngle + bend * Math.sin(frac * Math.PI);
        px += (Math.cos(angle) * length) / steps;
        py -= (Math.sin(angle) * length) / steps;
        drawDisc(px, py, Math.max(0.8, radius * (1 - frac * 0.35)), angle + Math.PI / 2);
      }
      if (level <= 0 || radius < 1.2) {
        tips.push([px, py]);
        return;
      }
      const branchCount = level >= depth - 1 ? 3 : 2;
      for (let branch = 0; branch < branchCount; branch++) {
        const spread = 0.5 + hash(branchId, branch, seed + 2) * 0.5,
          branchAngle = angle + (branchCount === 3 ? (branch - 1) * spread : (branch ? 1 : -1) * spread * 0.9);
        drawLimb(
          px,
          py,
          branchAngle,
          length * (0.62 + hash(branchId, branch, seed + 3) * 0.2),
          radius * 0.64,
          level - 1,
          branchId * 3 + branch + 1,
        );
      }
    };
    const baseX = w / 2,
      baseY = h - 3;
    for (const [rootAngle, rootLength] of [
      [Math.PI + 0.25, trunkR * 1.6],
      [-0.25, trunkR * 1.7],
      [Math.PI + 0.7, trunkR],
      [-0.75, trunkR * 1.1],
    ])
      drawLimb(baseX, baseY - 2, rootAngle, rootLength, trunkR * 0.45, 0, 99); // roots
    drawLimb(baseX, baseY, Math.PI / 2 + (hash(seed, 1, 7) - 0.5) * 0.3, trunkLength, trunkR, depth, 1);
    if (leafChance)
      for (const [tipX, tipY] of tips)
        if (hash(Math.round(tipX), Math.round(tipY), seed + 4) < leafChance) {
          const radius = 5 + hash(Math.round(tipX), 3, seed) * 6;
          for (let y = -radius; y <= radius; y++)
            for (let x = -radius * 1.3; x <= radius * 1.3; x++) {
              const distance =
                (x / (radius * 1.3)) ** 2 +
                (y / radius) ** 2 +
                (hash(Math.round(tipX + x) >> 1, Math.round(tipY + y) >> 1, seed + 5) - 0.5) * 0.5;
              if (distance > 1) continue;
              painter.put(tipX + x, tipY + y, LF[distance < 0.3 && y < 0 ? 3 : y < 0 ? 2 : distance > 0.75 ? 0 : 1]);
            }
        }
    post?.(painter, tips);
    return inked(painter).done();
  };
  /** A giant Duskhollow tree, 130 x 180 px: roots, a massive trunk leaning by lean (1 or -1), three thick limbs with twigs, a
   * dark canopy of leaf clumps. Returns the inked canvas. */
  const giant = (lean, seed) => {
    const w = 130,
      h = 180,
      painter = sprite(w, h),
      baseX = w / 2,
      baseY = h - 3; // (blind round 2: a massive trunk leaning out from the gap, thick limbs, a dark canopy over the top)
    // drawDisc paints a slice of bark, darker on the side away from the lean. drawLimb paints a limb as discs, one per px of
    // length, turning by curl radians in all and tapering from startRadius to endRadius, and returns its end [x, y, angle].
    const drawDisc = (cx, cy, radius) => {
      for (let y = Math.floor(cy - radius); y <= cy + radius; y++)
        for (let x = Math.floor(cx - radius); x <= cx + radius; x++) {
          const dx = x + 0.5 - cx,
            dy = y + 0.5 - cy;
          if (dx * dx + dy * dy > radius * radius) continue;
          const side = (dx / Math.max(1, radius)) * -lean,
            noise = (hash(x >> 1, y >> 2, seed) - 0.5) * 0.5 + (Math.sin(y * 0.45 + x * 0.15 + seed) > 0.8 ? -0.5 : 0);
          painter.put(x, y, BARK[Math.max(1, Math.min(4, Math.round(2.3 + side * 1.4 + noise)))]);
        }
    };
    const drawLimb = (x0, y0, startAngle, length, startRadius, endRadius, curl) => {
      let x = x0,
        y = y0,
        angle = startAngle;
      const steps = Math.ceil(length);
      for (let i = 0; i <= steps; i++) {
        const frac = i / steps;
        angle += curl / steps;
        x += Math.cos(angle);
        y -= Math.sin(angle);
        drawDisc(x, y, startRadius + (endRadius - startRadius) * frac);
      }
      return [x, y, angle];
    };
    const crownSpots = [];
    for (const [rootAngle, rootLength, rootRadius] of [
      [Math.PI + 0.15, 30, 7],
      [-0.15, 32, 7],
      [Math.PI + 0.6, 18, 5],
      [-0.55, 20, 5],
    ])
      drawLimb(baseX, baseY - 4, rootAngle, rootLength, rootRadius, 2, 0); // roots
    const [topX, topY, topAngle] = drawLimb(baseX, baseY, Math.PI / 2 + lean * 0.25, 70, 17, 12, lean * 0.35);
    for (const [spread, length, radius, curl] of [
      [0.55, 60, 10, 0.6],
      [-0.15, 70, 9, -0.3],
      [-0.75, 52, 7, -0.7],
    ]) {
      const [endX, endY, endAngle] = drawLimb(
        topX,
        topY,
        topAngle + spread * (lean < 0 ? -1 : 1) + lean * 0.3,
        length,
        radius,
        3,
        curl * (lean < 0 ? -1 : 1),
      );
      crownSpots.push([endX, endY]);
      for (const twigTurn of [-0.6, 0.5]) {
        const [twigX, twigY] = drawLimb(endX, endY, endAngle + twigTurn, 26, 3, 1, 0.3);
        crownSpots.push([twigX, twigY]);
      }
    }
    for (const [spotX, spotY] of crownSpots)
      for (let k = 0; k < 3; k++) {
        const cx = spotX + (hash(k, Math.round(spotX), seed + 1) - 0.5) * 30,
          cy = spotY + (hash(k, Math.round(spotY), seed + 2) - 0.5) * 16,
          radius = 10 + hash(k, Math.round(spotX + spotY), seed + 3) * 8;
        for (let y = -radius; y <= radius; y++)
          for (let x = -radius * 1.4; x <= radius * 1.4; x++) {
            const distance =
              (x / (radius * 1.4)) ** 2 +
              (y / radius) ** 2 +
              (hash(Math.round(cx + x) >> 1, Math.round(cy + y) >> 1, seed + 5) - 0.5) * 0.45;
            if (distance > 1) continue;
            painter.put(cx + x, cy + y, DUSK_LEAF[distance < 0.3 && y < 0 ? 3 : y < -radius * 0.2 ? 2 : distance > 0.8 ? 0 : 1]);
          }
      }
    return inked(painter).done();
  };
  pieceByKind.gnarlbigl = { cv: giant(1, 1330), fw: 40 };
  pieceByKind.gnarlbigr = { cv: giant(-1, 1341), fw: 40 }; // (giant(1) leans left)
  pieceByKind.gnarl = (() => {
    const variants = [0, 1, 2].map((variant) => gnarlTree(80, 90, 5 + variant, 30 + variant * 4, 3, 1360 + variant * 7, 0));
    return { cv: variants[0], variants, fw: 12 };
  })();
  // the moon shrine: a crescent moon of old stone, moss on it, on a stepped pedestal
  pieceByKind.moonstatue = (() => {
    const w = 48,
      h = 76,
      painter = sprite(w, h),
      MOON_STONE = [
        [30, 36, 52],
        [78, 86, 104],
        [110, 118, 134],
        [146, 154, 166],
        [190, 198, 206],
      ],
      cx = w / 2;
    for (let y = h - 9; y < h; y++)
      for (let x = 3; x < w - 3; x++)
        painter.put(x, y, y === h - 9 ? MOON_STONE[4] : x < 8 ? MOON_STONE[3] : x > w - 9 ? MOON_STONE[1] : MOON_STONE[2]);
    for (let y = h - 30; y < h - 9; y++)
      for (let x = 9; x < w - 9; x++)
        painter.put(
          x,
          y,
          y < h - 28
            ? MOON_STONE[4]
            : x < 13
              ? MOON_STONE[3]
              : x > w - 14
                ? MOON_STONE[1]
                : (y + x) % 9 === 0
                  ? MOON_STONE[1]
                  : MOON_STONE[2],
        );
    painter.rect(12, h - 22, w - 24, 6, MOON_STONE[1]);
    painter.rect(13, h - 21, w - 26, 4, MOON_STONE[2]); // (a carved panel)
    const moonX = cx,
      moonY = 25,
      moonRadius = 21;
    for (let y = 2; y < h - 30; y++)
      for (let x = 0; x < w; x++) {
        const moonDistance = Math.hypot(x - moonX, (y - moonY) * 0.95),
          biteDistance = Math.hypot(x - moonX - 9, (y - moonY + 7) * 0.95);
        if (moonDistance > moonRadius || biteDistance < moonRadius - 3) continue;
        const light = 0.6 - ((x - moonX) * 0.5 + (y - moonY) * 0.6) / moonRadius + (hash(x >> 1, y >> 1, 1380) - 0.5) * 0.3;
        let color = MOON_STONE[light > 0.95 ? 4 : light > 0.6 ? 3 : light > 0.25 ? 2 : 1];
        if (biteDistance < moonRadius - 1.5) color = MOON_STONE[1];
        if (smooth(x, y, 4, 1381) > 0.66) color = mix(color, [70, 120, 90], 0.55);
        painter.put(x, y, color);
      }
    for (let y = h - 34; y < h - 30; y++) for (let x = 15; x < w - 15; x++) painter.put(x, y, MOON_STONE[2]);
    return {
      cv: inked(painter).done(),
      fw: 30,
      extra: (ctx, x, y, frame) => {
        const flicker = 0.7 + 0.3 * Math.sin(frame * 0.03),
          gradient = ctx.createRadialGradient(x, y - 50, 2, x, y - 50, 30);
        gradient.addColorStop(0, `rgba(200,230,255,${0.16 * flicker})`);
        gradient.addColorStop(1, 'rgba(200,230,255,0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(x - 30, y - 80, 60, 60);
      },
    };
  })();
  // an ornate double lamp post: a fluted iron pole, scrolled arms, two lanterns hanging
  pieceByKind.twinlamp = (() => {
    const w = 44,
      h = 66,
      painter = sprite(w, h),
      LAMP_IRON = [
        [16, 16, 22],
        [40, 40, 50],
        [66, 66, 80],
        [100, 100, 116],
      ],
      cx = 22;
    painter.rect(cx - 6, h - 5, 12, 5, LAMP_IRON[1]);
    painter.rect(cx - 6, h - 5, 12, 1, LAMP_IRON[3]);
    painter.rect(cx - 4, h - 8, 8, 3, LAMP_IRON[2]);
    for (let y = 14; y < h - 8; y++) {
      painter.put(cx - 1, y, LAMP_IRON[3]);
      painter.put(cx, y, LAMP_IRON[2]);
      painter.put(cx + 1, y, LAMP_IRON[1]);
    }
    painter.rect(cx - 3, 30, 6, 2, LAMP_IRON[2]);
    painter.rect(cx - 2, 8, 4, 8, LAMP_IRON[2]);
    painter.rect(cx - 1, 3, 2, 5, LAMP_IRON[3]);
    for (const side of [-1, 1]) {
      for (let step = 0; step <= 16; step++) {
        const x = cx + side * step,
          y = 14 - Math.round(Math.sin((step / 16) * Math.PI) * 3);
        painter.put(x, y, LAMP_IRON[2]);
        painter.put(x, y + 1, LAMP_IRON[1]);
      }
      for (let angle = 0; angle < TAU; angle += 0.3)
        painter.put(cx + side * 8 + Math.cos(angle) * 2.5, 19 + Math.sin(angle) * 2.5, LAMP_IRON[2]); // (a scroll under each arm)
      const lanternX = cx + side * 16;
      painter.put(lanternX, 15, LAMP_IRON[2]);
      for (let k = 0; k < 4; k++) painter.rect(lanternX - 1 - k, 16 + k, 3 + k * 2, 1, k === 3 ? LAMP_IRON[3] : LAMP_IRON[1]);
      painter.rect(lanternX - 4, 20, 9, 9, LAMP_IRON[0]);
      painter.rect(lanternX - 3, 20, 7, 8, [255, 206, 104]);
      painter.rect(lanternX - 3, 20, 3, 3, [255, 244, 200]);
      painter.rect(lanternX, 20, 1, 8, LAMP_IRON[1]);
      for (let k = 0; k < 3; k++) painter.rect(lanternX - 3 + k, 29 + k, 7 - k * 2, 1, LAMP_IRON[1]);
    }
    return {
      cv: inked(painter).done(),
      fw: 8,
      extra: (ctx, x, y, frame) => {
        for (const side of [-1, 1]) {
          const flicker = 0.85 + 0.15 * Math.sin(frame * 0.08 + x + side),
            glowX = x + side * 16,
            glowY = y - 42,
            gradient = ctx.createRadialGradient(glowX, glowY, 2, glowX, glowY, 22);
          gradient.addColorStop(0, `rgba(255,214,120,${0.3 * flicker})`);
          gradient.addColorStop(1, 'rgba(255,214,120,0)');
          ctx.fillStyle = gradient;
          ctx.fillRect(glowX - 22, glowY - 22, 44, 44);
        }
      },
    };
  })();
  // a stone lantern (a tōrō): a footing, a post, the light box with a lit window, a wide upturned roof, a knob
  pieceByKind.stonelantern = (() => {
    const w = 22,
      h = 38,
      painter = sprite(w, h),
      LANTERN_STONE = [
        [34, 38, 54],
        [70, 76, 96],
        [98, 104, 122],
        [130, 136, 150],
      ];
    painter.rect(3, h - 5, 16, 5, LANTERN_STONE[2]);
    painter.rect(3, h - 5, 16, 1, LANTERN_STONE[3]);
    painter.rect(8, h - 14, 6, 9, LANTERN_STONE[2]);
    painter.rect(8, h - 14, 2, 9, LANTERN_STONE[3]);
    painter.rect(5, h - 16, 12, 2, LANTERN_STONE[2]);
    painter.rect(5, h - 26, 12, 10, LANTERN_STONE[1]);
    painter.rect(8, h - 24, 6, 6, [255, 190, 90]);
    painter.rect(8, h - 24, 3, 2, [255, 236, 170]);
    for (let y = 0; y < 5; y++) {
      const half = 6 + y * 1.2;
      for (let x = Math.round(11 - half); x <= Math.round(11 + half); x++)
        painter.put(x, h - 31 + y, y === 0 ? LANTERN_STONE[3] : y === 4 ? LANTERN_STONE[0] : LANTERN_STONE[2]);
    }
    painter.put(1, h - 28, LANTERN_STONE[2]);
    painter.put(20, h - 28, LANTERN_STONE[2]);
    painter.rect(9, h - 35, 4, 4, LANTERN_STONE[2]);
    painter.rect(10, h - 37, 2, 2, LANTERN_STONE[3]);
    return {
      cv: inked(painter).done(),
      fw: 12,
      extra: (ctx, x, y, frame) => {
        const flicker = 0.8 + 0.2 * Math.sin(frame * 0.07 + x),
          gradient = ctx.createRadialGradient(x, y - 18, 1, x, y - 18, 18);
        gradient.addColorStop(0, `rgba(255,190,90,${0.32 * flicker})`);
        gradient.addColorStop(1, 'rgba(255,190,90,0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(x - 18, y - 36, 36, 36);
      },
    };
  })();
  // mushrooms by the shrine: glowing blue caps, tan, violet-pink
  /** Three small mushrooms on a 22 x 20 sprite; capColors: 4 tones; glowRgb ('r,g,b') adds a pulsing glow, null none. */
  const shroom = (capColors, glowRgb) => {
    const painter = sprite(22, 20);
    for (const [cx, cy, radius] of [
      [7, 12, 4],
      [14, 10, 5],
      [18, 15, 3],
    ]) {
      painter.rect(cx - 1, cy, 2, 19 - cy, [220, 214, 200]);
      painter.rect(cx - 1, cy, 1, 19 - cy, [250, 246, 236]);
      for (let y = -radius; y <= 1; y++)
        for (let x = -radius - 1; x <= radius + 1; x++) {
          if ((x / (radius + 1)) ** 2 + (y / radius) ** 2 > 1) continue;
          painter.put(
            cx + x,
            cy + y,
            y === 1 ? capColors[0] : y < -radius * 0.45 && x < 1 ? capColors[3] : x > radius * 0.4 ? capColors[1] : capColors[2],
          );
        }
      painter.put(cx - 2, cy - radius + 2, [255, 255, 255]);
      painter.put(cx + 1, cy - 2, [255, 255, 255]);
    }
    return {
      cv: inked(painter).done(),
      fw: 2,
      extra: glowRgb
        ? (ctx, x, y, frame) => {
            const flicker = 0.7 + 0.3 * Math.sin(frame * 0.05 + x),
              gradient = ctx.createRadialGradient(x, y - 8, 1, x, y - 8, 16);
            gradient.addColorStop(0, `rgba(${glowRgb},${0.3 * flicker})`);
            gradient.addColorStop(1, `rgba(${glowRgb},0)`);
            ctx.fillStyle = gradient;
            ctx.fillRect(x - 16, y - 24, 32, 32);
          }
        : null,
    };
  };
  pieceByKind.shroomb = shroom(
    [
      [30, 70, 130],
      [70, 140, 210],
      [120, 190, 240],
      [200, 240, 255],
    ],
    '120,200,255',
  );
  pieceByKind.shroomt = shroom(
    [
      [90, 54, 40],
      [150, 100, 76],
      [190, 140, 108],
      [226, 190, 160],
    ],
    null,
  );
  pieceByKind.shroomp = shroom(
    [
      [90, 36, 90],
      [170, 80, 160],
      [210, 120, 196],
      [240, 186, 230],
    ],
    '230,140,230',
  );
  // the old cave mouth in the shelf's back wall: an arch of fitted stones round the dark
  pieceByKind.duskcave = (() => {
    const w = 50,
      h = 50,
      painter = sprite(w, h),
      ARCH_STONE = [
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
          distance = dx * dx + dy * dy;
        if (distance > 1) continue;
        const innerDistance = ((x + 0.5 - cx) / 15) ** 2 + ((y + 0.5 - h) / 36) ** 2;
        if (innerDistance < 1) {
          painter.put(x, y, innerDistance < 0.7 ? [4, 4, 10] : mix([4, 4, 10], [26, 26, 40], (innerDistance - 0.7) / 0.3));
          continue;
        }
        const angle = Math.atan2(y + 0.5 - h, x + 0.5 - cx),
          segment = Math.floor((angle + Math.PI) / (Math.PI / 9)),
          ring = distance > 0.62 ? 1 : 0,
          isSeam = Math.abs(((angle + Math.PI) / (Math.PI / 9)) % 1) < 0.12 || Math.abs(distance - 0.62) < 0.04;
        painter.put(x, y, isSeam ? ARCH_STONE[0] : lit(ARCH_STONE, x - cx, y - h * 0.5, 24, (hash(segment, ring, 1390) - 0.5) * 0.5));
      }
    return { cv: inked(painter).done(), fw: 0 };
  })();
  pieceByKind.duskrocks = (() => {
    const NIGHT_ROCK = [
        [20, 22, 34],
        [70, 76, 96],
        [100, 106, 126],
        [132, 138, 156],
        [170, 176, 190],
      ],
      variants = [0, 1].map((variant) => {
        const w = 48,
          h = 40,
          painter = sprite(w, h); // (big night-grey boulders round the cottage)
        for (const [cx, cy, rx, ry] of variant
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
              const distance = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
              if (distance > 1 || (painter.has(x, y) && y < cy)) continue;
              painter.put(x, y, lit(NIGHT_ROCK, x - cx, y - cy, rx, (hash(x >> 1, y >> 1, 991) - 0.5) * 0.3));
            }
        return inked(painter).done();
      });
    return { cv: variants[0], variants, fw: 40 };
  })();
  // the cottage on the north-east shelf: a narrow A-frame of dark boards under a steep slate roof, a chimney, lit windows and attic window
  pieceByKind.duskcottage = (() => {
    const w = 84,
      h = 108,
      painter = sprite(w, h),
      cx = w / 2,
      SLATE = [
        [14, 16, 28],
        [30, 34, 52],
        [44, 50, 72],
        [62, 70, 96],
      ],
      BOARDS = [
        [30, 20, 18],
        [54, 38, 32],
        [72, 52, 42],
        [92, 68, 54],
      ];
    const wallTop = h - 40,
      apex = 6;
    for (let y = h - 5; y < h; y++)
      for (let x = 8; x < w - 8; x++) painter.put(x, y, y === h - 5 ? STONE[2] : (x + (y & 1) * 3) % 6 === 0 ? STONE[0] : STONE[1]);
    for (let y = apex + 14; y < h - 5; y++) {
      const half = y < wallTop ? (y - apex - 8) * 0.62 : 32;
      for (let x = Math.round(cx - half); x < cx + half; x++) {
        const wallX = x - Math.round(cx - half);
        painter.put(x, y, wallX % 6 === 0 ? BOARDS[0] : (y + wallX) % 13 === 0 ? BOARDS[1] : x < cx - 20 ? BOARDS[3] : BOARDS[2]);
      }
    }
    for (let j = 0; j < 9; j++)
      for (const side of [-1, 1])
        for (let step = 0; step <= 44; step++) {
          const x = cx + side * (step * 0.86 + 1),
            y = apex + step * 1.28 + j;
          if (y > wallTop + 6) continue;
          painter.put(
            x,
            y,
            j === 0 ? SLATE[3] : j === 8 ? SLATE[0] : (Math.floor(step / 3) + j) % 4 === 0 ? SLATE[1] : side < 0 ? SLATE[2] : SLATE[1],
          );
        } // (the two slopes of the roof, thick slate eaves)
    for (let y = wallTop + 4; y < wallTop + 8; y++)
      for (let x = 6; x < w - 6; x++) painter.put(x, y, y === wallTop + 7 ? SLATE[0] : SLATE[2]);
    painter.rect(58, 2, 9, 22, STONE[0]);
    painter.rect(59, 3, 7, 20, STONE[1]);
    painter.rect(59, 3, 2, 20, STONE[2]);
    painter.rect(57, 0, 11, 3, STONE[0]); // the chimney
    const drawWindow = (x0, y0, width, height) => {
      painter.rect(x0 - 2, y0 - 2, width + 4, height + 4, BOARDS[0]);
      painter.rect(x0, y0, width, height, [250, 190, 92]);
      painter.rect(x0 + 1, y0 + 1, (width >> 1) - 1, (height >> 1) - 1, [255, 232, 160]);
      painter.rect(x0 + (width >> 1), y0, 1, height, BOARDS[0]);
      painter.rect(x0, y0 + (height >> 1), width, 1, BOARDS[0]);
      painter.rect(x0 - 3, y0 + height + 2, width + 6, 2, BOARDS[3]);
    };
    drawWindow(10, h - 32, 12, 12);
    drawWindow(w - 22, h - 32, 12, 12);
    drawWindow(cx - 5, wallTop - 22, 10, 10);
    painter.rect(cx - 8, h - 30, 16, 25, PALETTE.ink);
    painter.rect(cx - 7, h - 29, 14, 24, [36, 52, 44]);
    painter.rect(cx - 6, h - 28, 1, 22, [56, 76, 64]);
    painter.rect(cx - 1, h - 29, 1, 24, [24, 34, 30]);
    painter.put(cx + 4, h - 17, [240, 208, 96]);
    return { cv: inked(painter).done(), fw: 64 };
  })();
  pieceByKind.fireflies = (() => {
    const painter = sprite(2, 2);
    return { cv: painter.done(), fw: 2, flat: true };
  })(); // (drawn over the night in sky(): Duskhollow)
  // ---- Sourmire Bog (Gemini's blind Poison design, 2026-11-28): the witch's moss-roofed cottage, a bubbling cauldron, a potion stump,
  // crates, a drying rack, giant glowing mushrooms, pitcher plants, crooked lantern posts, berry bushes, frogs, sludge blobs, mossy
  // swamp trees (the gnarled trees of Duskhollow in moss and bog green, with hanging moss)
  /**
   * An extra() for a piece: a soft round glow offsetY px from its foot (negative: above it), radius px across, in the colour
   * glowRgb ('r,g,b'), its alpha pulsing between 80% and 100% of alpha at speed radians per frame.
   */
  const glowFx =
    (offsetY, radius, glowRgb, alpha, speed = 0.05) =>
    (ctx, x, y, frame) => {
      const flicker = 0.8 + 0.2 * Math.sin(frame * speed + x * 0.3),
        gradient = ctx.createRadialGradient(x, y + offsetY, 1, x, y + offsetY, radius);
      gradient.addColorStop(0, `rgba(${glowRgb},${alpha * flicker})`);
      gradient.addColorStop(1, `rgba(${glowRgb},0)`);
      ctx.fillStyle = gradient;
      ctx.fillRect(x - radius, y + offsetY - radius, radius * 2, radius * 2);
    };
  pieceByKind.boglily = (() => {
    const variants = [0, 1].map((variant) => {
      const painter = sprite(36, 20),
        LILY_PAD = [
          [24, 76, 44],
          [50, 120, 60],
          [84, 160, 74],
          [130, 196, 96],
        ];
      for (const [cx, cy, radius] of variant
        ? [
            [9, 9, 7],
            [26, 12, 6],
          ]
        : [
            [11, 11, 8],
            [27, 6, 5],
          ]) {
        const notchAngle = hash(cx, cy, 1590) * TAU;
        for (let y = -radius; y <= radius; y++)
          for (let x = -radius - 2; x <= radius + 2; x++) {
            const distance = Math.hypot((x / (radius + 2)) * radius, y),
              angle = Math.atan2(y, x);
            if (distance > radius) continue;
            const fromNotch = Math.abs(((angle - notchAngle + Math.PI * 3) % TAU) - Math.PI);
            if (fromNotch < 0.35 && distance > 1) continue;
            painter.put(
              cx + x,
              cy + y,
              distance > radius - 1
                ? LILY_PAD[0]
                : Math.round(angle * 3) % 2 === 0 && distance > 2
                  ? LILY_PAD[1]
                  : x + y < 0
                    ? LILY_PAD[3]
                    : LILY_PAD[2],
            );
          }
      }
      if (!variant) {
        painter.rect(25, 4, 3, 3, [248, 168, 220]);
        painter.put(26, 4, [255, 230, 246]);
      }
      return painter.done();
    });
    return { cv: variants[0], variants, fw: 0, flat: true };
  })();
  pieceByKind.bogdome = (() => {
    const painter = sprite(2, 2);
    return {
      cv: painter.done(),
      fw: 2,
      flat: true,
      extra: (ctx, x, y, frame) => {
        // the bubble is green or purple, as the bog water under it (bogGreen)
        const isGreen = bogGreen(x, y - 8) > 0.5,
          bubbleColors = isGreen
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
          swell = 1 + Math.round(Math.sin(frame * 0.06 + x) * 0.6),
          cy = y - 8; // (a big toxic bubble dome swelling on the water)
        ctx.fillStyle = isGreen ? 'rgba(120,255,140,0.25)' : 'rgba(200,120,255,0.25)';
        ctx.beginPath();
        ctx.ellipse(x, cy + 2, 10, 4, 0, 0, TAU);
        ctx.fill();
        for (let yy = -5 - swell; yy <= 1; yy++) {
          const half = Math.round(Math.sqrt(Math.max(0, 1 - (yy / (5 + swell)) ** 2)) * (6 + swell));
          for (let xx = -half; xx <= half; xx++) {
            ctx.fillStyle = rgb(
              yy === 1 || Math.abs(xx) === half ? bubbleColors[0] : yy < -2 && xx < 0 ? bubbleColors[2] : bubbleColors[1],
            );
            ctx.fillRect(x + xx, cy + yy, 1, 1);
          }
        }
        ctx.fillStyle = rgb(bubbleColors[3]);
        ctx.fillRect(x - 3, cy - 3 - swell, 2, 1);
        ctx.fillRect(x - 4, cy - 2 - swell, 1, 1);
      },
    };
  })();
  pieceByKind.witchcottage = (() => {
    const w = 124,
      h = 132,
      painter = sprite(w, h),
      cx = 62,
      PURPLE_ROOF = [
        [44, 20, 50],
        [78, 40, 84],
        [108, 60, 112],
        [138, 86, 138],
        [170, 120, 166],
      ],
      MOSS = [
        [36, 62, 28],
        [70, 104, 38],
        [108, 142, 52],
      ],
      PLASTER = [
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
        const footY = y - base + 9,
          row = Math.floor(footY / 4),
          brickX = x + (row & 1) * 5;
        painter.put(
          x,
          y,
          footY === 0
            ? STONE[2]
            : footY % 4 === 3 || brickX % 10 === 0
              ? STONE[0]
              : hash(Math.floor(brickX / 10), row, 1510) < 0.4
                ? STONE[1]
                : mix(STONE[1], STONE[2], 0.5),
        );
      } // the stone footing
    for (let y = wallTop; y < base - 9; y++)
      for (let x = 11; x < w - 11; x++) {
        const wallX = x - 11,
          wallY = y - wallTop,
          isPost = wallX % 25 < 3,
          isBeam = wallY < 3 || (wallY >= 24 && wallY < 27); // plaster between dark timbers
        painter.put(
          x,
          y,
          isPost || isBeam
            ? isPost && wallX % 25 === 0
              ? BOARDWALK_WOOD[0]
              : BOARDWALK_WOOD[1]
            : PLASTER[hash(x >> 2, y >> 2, 1511) < 0.25 ? 1 : wallY < 8 ? 1 : 2],
        );
      }
    // the potion shelves on the left, the door, dried herbs on the right
    painter.rect(15, wallTop + 6, 30, 38, BOARDWALK_WOOD[0]);
    painter.rect(17, wallTop + 8, 26, 34, [40, 28, 30]);
    for (const shelfY of [wallTop + 18, wallTop + 30, wallTop + 42]) {
      painter.rect(16, shelfY, 28, 2, BOARDWALK_WOOD[3]);
      for (let k = 0; k < 4; k++) {
        const bottleX = 19 + k * 6 + (shelfY & 1),
          color = [
            [220, 60, 60],
            [80, 220, 100],
            [150, 90, 230],
            [90, 200, 220],
          ][(k + shelfY) % 4];
        painter.rect(bottleX, shelfY - 7, 4, 7, color);
        painter.rect(bottleX + 1, shelfY - 9, 2, 2, [190, 170, 140]);
        painter.put(bottleX, shelfY - 6, [255, 255, 255]);
        painter.put(bottleX + 3, shelfY - 2, mix(color, [0, 0, 0], 0.4));
      }
    }
    painter.rect(cx - 11, base - 45, 22, 36, BOARDWALK_WOOD[0]);
    painter.rect(cx - 9, base - 43, 18, 34, [96, 44, 110]);
    for (let x = cx - 9; x < cx + 9; x += 4) painter.rect(x, base - 43, 1, 34, [66, 28, 80]);
    painter.rect(cx - 9, base - 43, 18, 2, [130, 70, 146]);
    painter.rect(cx - 6, base - 38, 12, 5, [56, 52, 70]);
    painter.rect(cx + 4, base - 26, 2, 3, [236, 200, 90]);
    painter.rect(cx - 13, base - 47, 26, 3, BOARDWALK_WOOD[1]);
    for (let k = 0; k < 4; k++) {
      const herbX = 82 + k * 8,
        color = k % 2 ? [190, 160, 60] : [70, 130, 50];
      painter.rect(herbX, wallTop + 8, 1, 4, BOARDWALK_WOOD[0]);
      for (let j = 0; j < 12; j++)
        painter.rect(
          herbX - 2 + Math.round(Math.abs(j - 5) * 0.2),
          wallTop + 12 + j,
          5 - Math.round(Math.abs(j - 5) * 0.4),
          1,
          j < 2 ? BOARDWALK_WOOD[1] : mix(color, [0, 0, 0], (j % 3) * 0.15),
        );
    }
    painter.rect(98, wallTop + 30, 8, 10, [70, 200, 110]);
    painter.rect(100, wallTop + 26, 4, 4, [190, 170, 140]);
    painter.put(99, wallTop + 31, [220, 255, 220]); // a green flask on the sill
    // the roof: a wide hipped roof of purple shingles, moss over it, a front gable over the door with a round window
    for (let y = ridge; y < wallTop + 6; y++) {
      const frac = (y - ridge) / (wallTop + 6 - ridge),
        x0 = Math.round(22 - frac * 22),
        x1 = Math.round(w - 22 + frac * 22);
      for (let x = x0; x < x1; x++) {
        const row = Math.floor((y - ridge) / 5),
          shingleX = x + (row & 1) * 4,
          isEdge = (y - ridge) % 5 === 4 || (shingleX % 8 === 0 && (y - ridge) % 5 > 1);
        let color = isEdge ? PURPLE_ROOF[0] : hash(shingleX >> 3, row, 1512) < 0.3 ? PURPLE_ROOF[2] : PURPLE_ROOF[1];
        if ((y - ridge) % 5 === 0 && !isEdge) color = PURPLE_ROOF[3];
        if (x - x0 < 3) color = PURPLE_ROOF[3];
        if (x1 - x < 3) color = PURPLE_ROOF[0];
        const moss = smooth(x, y, 9, 1513) + (hash(x >> 1, y >> 1, 1514) - 0.5) * 0.2;
        if (moss > 0.62) color = MOSS[moss > 0.74 ? 2 : isEdge ? 0 : 1];
        if (y >= wallTop + 3) color = PURPLE_ROOF[0];
        painter.put(x, y, color);
      }
    }
    for (let y = ridge - 4; y < ridge; y++)
      for (let x = 24; x < w - 24; x++) painter.put(x, y, y === ridge - 4 ? PURPLE_ROOF[4] : PURPLE_ROOF[2]); // the ridge
    for (let y = 26; y < wallTop + 4; y++) {
      const half = Math.round((y - 26) * 0.78);
      for (let x = cx - half; x <= cx + half; x++) {
        const fromEdge = half - Math.abs(x - cx); // the front gable: its plaster face, timbers, barge boards
        painter.put(
          x,
          y,
          fromEdge < 5
            ? fromEdge < 2
              ? BOARDWALK_WOOD[0]
              : BOARDWALK_WOOD[2]
            : (x - cx) % 12 === 0 || y === wallTop + 3
              ? BOARDWALK_WOOD[1]
              : PLASTER[2],
        );
      }
    }
    for (let y = -8; y <= 8; y++)
      for (let x = -8; x <= 8; x++) {
        const distance = Math.hypot(x, y);
        if (distance > 8) continue;
        painter.put(
          cx + x,
          wallTop - 16 + y,
          distance > 6.5 ? BOARDWALK_WOOD[0] : distance > 5 ? BOARDWALK_WOOD[2] : x === 0 || y === 0 ? BOARDWALK_WOOD[1] : [52, 40, 60],
        );
      }
    painter.rect(86, 2, 12, 30, STONE[0]);
    painter.rect(87, 3, 10, 28, STONE[1]);
    painter.rect(87, 3, 3, 28, STONE[2]);
    for (let y = 6; y < 30; y += 5) painter.rect(87, y, 10, 1, STONE[0]);
    painter.rect(84, 0, 16, 3, STONE[0]); // the chimney
    return {
      cv: inked(painter).done(),
      fw: 108,
      extra: (ctx, x, y, frame) => {
        for (let i = 0; i < 6; i++) {
          const life = ((frame * 0.5 + i * 30) % 180) / 180,
            px = x - 62 + 92 + Math.sin(frame * 0.02 + i * 1.7) * 3 + life * 10,
            py = y - h + 2 - life * 40,
            radius = 4 + life * 9; // purple smoke from the chimney
          ctx.fillStyle = `rgba(190,140,230,${0.45 * (1 - life)})`;
          ctx.beginPath();
          ctx.arc(px, py, radius, 0, TAU);
          ctx.fill();
        }
      },
    };
  })();
  pieceByKind.cauldron = (() => {
    const w = 30,
      h = 28,
      painter = sprite(w, h),
      CAULDRON_IRON = [
        [16, 16, 22],
        [36, 36, 46],
        [58, 58, 72],
        [90, 90, 108],
      ];
    for (const legX of [8, 21]) painter.rect(legX, h - 5, 2, 5, CAULDRON_IRON[0]);
    for (let k = 0; k < 3; k++) painter.rect(7 + k * 5, h - 4, 6, 2, BOARDWALK_WOOD[1 + (k & 1)]);
    painter.rect(10, h - 7, 10, 3, [255, 150, 40]);
    painter.rect(12, h - 8, 6, 2, [255, 220, 110]);
    for (let y = 8; y < h - 5; y++)
      for (let x = 2; x < w - 2; x++) {
        const dx = (x + 0.5 - 15) / 13,
          dy = (y + 0.5 - 14) / 10;
        if (dx * dx + dy * dy > 1) continue;
        painter.put(x, y, lit(CAULDRON_IRON.concat([[130, 130, 150]]), x - 15, y - 12, 12));
      }
    for (let x = 1; x < w - 1; x++)
      for (let y = 6; y < 11; y++) {
        const dx = (x + 0.5 - 15) / 14,
          dy = (y + 0.5 - 8.5) / 2.6;
        if (dx * dx + dy * dy > 1) continue;
        const isInner = dx * dx * 1.25 + dy * dy * 1.6 < 1;
        painter.put(x, y, isInner ? (y < 8 ? [140, 255, 120] : [80, 220, 90]) : y < 8 ? CAULDRON_IRON[3] : CAULDRON_IRON[1]);
      }
    return {
      cv: inked(painter).done(),
      fw: 24,
      extra: (ctx, x, y, frame) => {
        glowFx(-20, 22, '120,255,110', 0.3)(ctx, x, y, frame);
        glowFx(-4, 14, '255,160,60', 0.28, 0.2)(ctx, x, y, frame);
        for (let i = 0; i < 4; i++) {
          const life = ((frame * 0.6 + i * 25) % 100) / 100,
            px = x - 6 + i * 4 + Math.sin(frame * 0.07 + i) * 1.5,
            py = y - 20 - life * 12;
          ctx.strokeStyle = `rgba(170,255,140,${0.9 * (1 - life)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(px, py, 1.5 + life * 1.5, 0, TAU);
          ctx.stroke();
        }
      },
    };
  })();
  pieceByKind.potionstump = (() => {
    const w = 22,
      h = 24,
      painter = sprite(w, h);
    for (let y = 12; y < h; y++)
      for (let x = 2; x < 20; x++)
        painter.put(
          x,
          y,
          y < 15
            ? Math.hypot((x - 11) / 9, (y - 13.5) / 1.6) < 0.6
              ? [190, 150, 100]
              : BOARDWALK_WOOD[3]
            : x < 6
              ? BOARDWALK_WOOD[3]
              : (x + y) % 5 === 0
                ? BOARDWALK_WOOD[0]
                : BOARDWALK_WOOD[2],
        );
    for (const [bottleX, color, height] of [
      [5, [90, 220, 110], 8],
      [10, [220, 70, 80], 10],
      [15, [160, 100, 230], 7],
    ]) {
      painter.rect(bottleX - 2, 13 - height + 3, 5, height - 3, color);
      painter.rect(bottleX - 1, 13 - height, 3, 3, [200, 190, 170]);
      painter.put(bottleX - 1, 13 - height + 4, [255, 255, 255]);
    }
    return { cv: inked(painter).done(), fw: 14, extra: glowFx(-10, 12, '140,255,140', 0.18) };
  })();
  pieceByKind.crates = (() => {
    const w = 36,
      h = 30,
      painter = sprite(w, h);
    const drawCrate = (x0, y0, width, height) => {
      for (let y = y0; y < y0 + height; y++)
        for (let x = x0; x < x0 + width; x++) {
          const localX = x - x0,
            localY = y - y0,
            isRim = localX < 2 || localY < 2 || localX > width - 3 || localY > height - 3,
            isBrace = Math.abs(localX * (height / width) - localY) < 1.4 || Math.abs((width - localX) * (height / width) - localY) < 1.4;
          painter.put(
            x,
            y,
            isRim
              ? localY < 2
                ? BOARDWALK_WOOD[4]
                : BOARDWALK_WOOD[1]
              : isBrace
                ? BOARDWALK_WOOD[1]
                : localY % 5 === 4
                  ? BOARDWALK_WOOD[1]
                  : BOARDWALK_WOOD[3],
          );
        }
    };
    drawCrate(2, 10, 17, 18);
    drawCrate(17, 2, 17, 17);
    drawCrate(19, 17, 15, 12);
    return { cv: inked(painter).done(), fw: 30 };
  })();
  pieceByKind.herbrack = (() => {
    const w = 36,
      h = 34,
      painter = sprite(w, h);
    for (const postX of [2, 32]) {
      painter.rect(postX, 4, 3, h - 4, BOARDWALK_WOOD[1]);
      painter.rect(postX, 4, 1, h - 4, BOARDWALK_WOOD[3]);
    }
    painter.rect(1, 4, 35, 2, BOARDWALK_WOOD[2]);
    for (let k = 0; k < 6; k++) {
      const herbX = 7 + k * 4.5,
        color = k % 2 ? [196, 168, 66] : [76, 136, 54],
        length = 10 + (k % 3) * 3;
      for (let j = 0; j < length; j++)
        painter.rect(Math.round(herbX) - 1 + (j > 3 ? 0 : 1), 6 + j, j > 3 ? 3 : 1, 1, mix(color, [20, 20, 0], (j % 4) * 0.12));
    }
    return { cv: inked(painter).done(), fw: 28 };
  })();
  /** A giant toadstool, 46 x 46 px, with small ones at its foot and a glow of glowRgb ('r,g,b'); capColors: 5 tones; seed bends
   * its stalk. */
  const bigshroom = (capColors, glowRgb, seed) => {
    const w = 46,
      h = 46,
      painter = sprite(w, h),
      cx = 23;
    for (let y = 20; y < h; y++) {
      const frac = (y - 20) / (h - 20),
        half = 4 + frac * 2 + (y > h - 5 ? 2 : 0),
        offset = Math.round(Math.sin(frac * 2.4 + seed) * 2);
      for (let x = Math.round(cx + offset - half); x <= cx + offset + half; x++) {
        const across = (x - cx - offset) / half;
        painter.put(x, y, across < -0.4 ? [244, 238, 226] : across < 0.4 ? [214, 206, 196] : [160, 150, 150]);
      }
    }
    for (let y = 0; y < 26; y++)
      for (let x = 0; x < w; x++) {
        const dx = (x + 0.5 - cx) / 22,
          dy = (y + 0.5 - 22) / 21;
        if (dy > 0.05 || dx * dx + dy * dy > 1) {
          if (y >= 21 && y < 25 && Math.abs(x + 0.5 - cx) < 20 - (y - 21) * 2) painter.put(x, y, mix(capColors[0], [40, 30, 50], 0.4));
          continue;
        }
        let color = lit(capColors, x - cx, y - 12, 20);
        const isSpot = [
          [-10, 8, 3],
          [2, 4, 3.5],
          [12, 10, 3],
          [-3, 15, 2.5],
          [8, 17, 2],
          [-15, 16, 2],
          [16, 18, 1.6],
        ].some(([sx, sy, radius]) => Math.hypot(x - cx - sx, y - sy) < radius);
        if (isSpot) color = capColors[4];
        painter.put(x, y, color);
      }
    for (const [mx, my, radius] of [
      [8, h - 3, 4],
      [37, h - 2, 3.5],
      [14, h - 1, 2.5],
    ]) {
      painter.rect(mx - 1, my - radius, 2, radius, [226, 220, 210]);
      for (let y = -radius; y <= 0; y++)
        for (let x = -radius - 1; x <= radius + 1; x++)
          if ((x / (radius + 1)) ** 2 + (y / radius) ** 2 <= 1) painter.put(mx + x, my - radius + y, lit(capColors, x, y, radius));
    } // (little ones at its foot)
    return { cv: inked(painter).done(), fw: 12, extra: glowFx(-30, 34, glowRgb, 0.3) };
  };
  pieceByKind.bigshroomp = bigshroom(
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
  pieceByKind.bigshroomt = bigshroom(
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
  pieceByKind.pitcher = (() => {
    const w = 40,
      h = 48,
      painter = sprite(w, h),
      PITCHER_GREEN = [
        [22, 56, 18],
        [56, 104, 28],
        [96, 150, 44],
        [140, 192, 66],
        [190, 224, 110],
      ],
      PITCHER_RED = [
        [70, 10, 18],
        [130, 30, 36],
        [190, 60, 56],
        [230, 110, 90],
      ]; // (pitcher plants: curved green tubes, red throats under a hooded lid, leaves at the foot)
    for (let k = 0; k < 6; k++) {
      const angle = -2.6 + k * 0.42 + hash(k, 1, 1600) * 0.2;
      for (let step = 0; step < 16; step++) {
        const halfWidth = Math.max(1, 3.4 - Math.abs(step - 7) * 0.4);
        for (let across = -halfWidth; across <= halfWidth; across++)
          painter.put(
            20 + Math.cos(angle) * step * 1.1 + Math.sin(angle) * across * 0.5,
            h - 2 + Math.sin(angle) * step * 0.55 + across * 0.5,
            across < 0 ? PITCHER_GREEN[3] : PITCHER_GREEN[1],
          );
      }
    }
    for (const [tubeX, top, radius, lean] of [
      [13, 16, 5, -0.18],
      [25, 6, 6.5, 0.1],
      [33, 22, 4, 0.25],
    ]) {
      for (let y = top; y < h - 3; y++) {
        const frac = (y - top) / (h - 3 - top),
          half = radius * (0.62 + Math.sin(Math.min(1, frac * 1.2) * Math.PI) * 0.4) * (frac > 0.85 ? 0.6 : 1),
          cx = tubeX + lean * (h - 3 - y) * 0.6;
        for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) {
          const across = (x - cx) / Math.max(1, half);
          painter.put(
            x,
            y,
            across < -0.55 ? PITCHER_GREEN[3] : across < 0.1 ? PITCHER_GREEN[2] : across < 0.7 ? PITCHER_GREEN[1] : PITCHER_GREEN[0],
          );
          if (Math.abs(across) < 0.15 && (y - top) % 7 === 3) painter.put(x, y, PITCHER_RED[1]);
        }
      }
      const cx = tubeX + lean * (h - 3 - top) * 0.6;
      for (let y = -3; y <= 2; y++)
        for (let x = -radius - 1; x <= radius + 1; x++) {
          const distance = (x / (radius + 1)) ** 2 + (y / 3) ** 2;
          if (distance > 1) continue;
          painter.put(cx + x, top + y, distance < 0.5 ? PITCHER_RED[0] : y < 0 ? PITCHER_RED[3] : PITCHER_RED[2]);
        } // the mouth, its red rim
      for (let y = 0; y < 8; y++)
        for (let x = -radius; x <= radius - y * 0.4; x++)
          painter.put(
            cx + x + 2 + y * 0.3,
            top - 4 - y,
            y > 5 ? PITCHER_RED[2] : x < -radius + 2 ? PITCHER_GREEN[3] : (x + y) % 5 === 0 ? PITCHER_RED[1] : PITCHER_GREEN[2],
          );
    } // the hooded lid
    return { cv: inked(painter).done(), fw: 22 };
  })();
  pieceByKind.boglamp = (() => {
    const w = 26,
      h = 52,
      painter = sprite(w, h);
    for (let y = 8; y < h; y++) {
      const x = 8 + Math.round(Math.sin(y * 0.18) * 1.5);
      painter.rect(x, y, 3, 1, BOARDWALK_WOOD[1]);
      painter.put(x, y, BOARDWALK_WOOD[3]);
    }
    for (let step = 0; step < 12; step++)
      painter.rect(9 + step, 8 + Math.round(Math.sin((step / 11) * Math.PI) * -3), 1, 2, BOARDWALK_WOOD[1]);
    painter.rect(19, 9, 1, 5, [30, 30, 36]);
    painter.rect(16, 14, 8, 2, [30, 30, 36]);
    painter.rect(16, 16, 8, 10, [30, 30, 36]);
    painter.rect(17, 17, 6, 8, [255, 210, 110]);
    painter.rect(18, 18, 2, 3, [255, 246, 200]);
    painter.rect(16, 26, 8, 2, [30, 30, 36]);
    return { cv: inked(painter).done(), fw: 6, extra: glowFx(-30, 30, '255,214,120', 0.32, 0.12) };
  })();
  pieceByKind.berrybush = (() => {
    const w = 40,
      h = 30,
      painter = sprite(w, h),
      BUSH_GREEN = [
        [10, 30, 26],
        [24, 56, 40],
        [38, 80, 52],
        [60, 108, 62],
        [96, 140, 78],
      ];
    for (const [cx, cy, radius] of [
      [12, 18, 10],
      [24, 14, 12],
      [32, 20, 8],
    ])
      for (let y = cy - radius; y <= cy + radius; y++)
        for (let x = cx - radius - 2; x <= cx + radius + 2; x++) {
          const distance = ((x - cx) / (radius + 2)) ** 2 + ((y - cy) / radius) ** 2 + (hash(x >> 1, y >> 1, 1520) - 0.5) * 0.3;
          if (distance > 1 || y > h - 2) continue;
          painter.put(x, y, lit(BUSH_GREEN, x - cx, y - cy, radius));
        }
    for (let k = 0; k < 11; k++) {
      const berryX = 5 + Math.floor(hash(k, 1, 1521) * 30),
        berryY = 6 + Math.floor(hash(k, 2, 1521) * 18);
      if (!painter.has(berryX, berryY)) continue;
      painter.rect(berryX - 1, berryY - 1, 3, 3, [110, 50, 160]);
      painter.put(berryX - 1, berryY - 1, [200, 150, 240]);
      painter.put(berryX + 1, berryY + 1, [60, 24, 90]);
    }
    return { cv: inked(painter).done(), fw: 30 };
  })();
  /** A frog sitting flat on the ground, 16 x 12 px; skin: 5 tones, dark to light. */
  const frog = (skin) => {
    const painter = sprite(16, 12);
    for (let y = 2; y < 11; y++)
      for (let x = 1; x < 15; x++) {
        const distance = ((x - 8) / 6.5) ** 2 + ((y - 7) / 4.2) ** 2;
        if (distance > 1) continue;
        painter.put(x, y, lit(skin, x - 8, y - 6, 6));
      }
    for (const eyeX of [4, 11]) {
      painter.rect(eyeX, 1, 3, 3, skin[3]);
      painter.put(eyeX + 1, 2, [20, 20, 20]);
    }
    painter.rect(1, 9, 3, 2, skin[1]);
    painter.rect(12, 9, 3, 2, skin[1]);
    painter.rect(6, 8, 4, 1, skin[0]);
    return { cv: inked(painter).done(), fw: 2, flat: true };
  };
  pieceByKind.frog = frog([
    [20, 70, 30],
    [40, 120, 50],
    [70, 170, 70],
    [130, 210, 100],
    [200, 240, 150],
  ]);
  pieceByKind.frogo = frog([
    [110, 40, 10],
    [210, 90, 30],
    [240, 130, 40],
    [255, 180, 80],
    [255, 230, 160],
  ]);
  pieceByKind.sludge = (() => {
    const w = 20,
      h = 16,
      painter = sprite(w, h),
      SLUDGE_PURPLE = [
        [60, 26, 80],
        [118, 60, 160],
        [150, 92, 200],
        [186, 136, 230],
        [230, 200, 250],
      ];
    for (let y = 2; y < h; y++)
      for (let x = 0; x < w; x++) {
        const distance = ((x + 0.5 - 10) / (9 - Math.max(0, 6 - y) * 0.6)) ** 2 + ((y + 0.5 - 11) / 9) ** 2;
        if (distance > 1 || y > h - 2) continue;
        painter.put(x, y, lit(SLUDGE_PURPLE, x - 10, y - 8, 8));
      }
    for (const eyeX of [6, 12]) {
      painter.rect(eyeX, 7, 3, 3, [250, 250, 255]);
      painter.put(eyeX + 1, 8, [20, 10, 30]);
    }
    painter.rect(8, 12, 4, 1, SLUDGE_PURPLE[0]);
    return { cv: inked(painter).done(), fw: 8 };
  })();
  const MOSS_BARK = [
      [10, 18, 16],
      [30, 44, 36],
      [50, 68, 52],
      [74, 94, 68],
      [104, 124, 90],
    ],
    MOSS_LEAF = [
      [14, 32, 18],
      [30, 58, 28],
      [52, 86, 40],
      [82, 118, 54],
    ];
  pieceByKind.mosstree = (() => {
    const variants = [0, 1].map((variant) =>
      gnarlTree(96, 104, 7 + variant, 34 + variant * 4, 3, 1530 + variant * 9, 0.85, MOSS_BARK, MOSS_LEAF, (painter, tips) => {
        // (hanging moss from the leaves and limbs)
        for (const [tipX, tipY] of tips)
          for (let k = 0; k < 3; k++) {
            const mossX = Math.round(tipX + (hash(Math.round(tipX), k, 1540 + variant) - 0.5) * 16),
              mossY = Math.round(tipY + 2),
              length = 6 + Math.floor(hash(Math.round(tipY), k, 1541 + variant) * 14);
            for (let j = 0; j < length; j++)
              painter.put(
                mossX + Math.round(Math.sin(j * 0.5 + k) * 0.7),
                mossY + j,
                j > length - 3 ? MOSS_LEAF[3] : MOSS_LEAF[1 + (j & 1)],
              );
          }
      }),
    );
    return { cv: variants[0], variants, fw: 14 };
  })();
  // ---- Wyrmscale Canyon (Gemini's blind Dragon design): the coiled dragon statue, dragon-headed pillars, braziers, the dragon hall,
  // young dragons, old pines, firs, round green and golden trees
  const WYRM_STONE = [
    [64, 60, 54],
    [112, 106, 96],
    [150, 144, 132],
    [186, 180, 166],
    [220, 216, 202],
  ]; // (old pale stone)
  // moss over the pale stone where the noise is high (the painter parameter is not used)
  const withMoss = (painter, x, y, color) => (smooth(x, y, 5, 1611) > 0.78 ? mix(color, [96, 140, 60], 0.55) : color);
  pieceByKind.dragonstatue = (() => {
    const w = 68,
      h = 92,
      painter = sprite(w, h),
      cx = 32;
    for (const [drumY, rx, ry, depth] of [
      [h - 7, 31, 8, 7],
      [h - 17, 26, 7, 6],
    ])
      for (let y = drumY - ry - depth; y <= drumY + ry; y++)
        for (let x = cx - rx; x <= cx + rx; x++) {
          // the round pedestal: two drums
          const dx = (x + 0.5 - cx) / rx,
            fromTop = (y + 0.5 - (drumY - depth)) / ry,
            fromBottom = (y + 0.5 - drumY) / ry;
          if (dx * dx > 1) continue;
          // (in isInBody the square-root term is multiplied by 0: its first test is just y >= drumY - depth)
          const isOnTop = dx * dx + fromTop * fromTop <= 1,
            isInBody =
              (y >= drumY - depth - Math.sqrt(1 - dx * dx) * 0 && dx * dx + fromBottom * fromBottom <= 1) ||
              (y >= drumY - depth && y <= drumY && Math.abs(dx) <= 1);
          if (!isOnTop && !isInBody) continue;
          let color = isOnTop
            ? dx * dx + fromTop * fromTop > 0.82
              ? WYRM_STONE[0]
              : fromTop < -0.4
                ? WYRM_STONE[4]
                : WYRM_STONE[3]
            : dx < -0.6
              ? WYRM_STONE[2]
              : dx > 0.55
                ? WYRM_STONE[0]
                : WYRM_STONE[1];
          if (!isOnTop && (y - drumY + depth) % 3 === 0) color = mix(color, WYRM_STONE[0], 0.5);
          painter.put(x, y, withMoss(painter, x, y, color));
        }
    // one round, lit slice of the coiled body, moss where withMoss puts it. hasOutline would add a dark rim under it, but every
    // call passes false.
    const drawTube = (px, py, radius, hasOutline = true) => {
      if (hasOutline)
        for (let y = Math.floor(py - radius - 1); y <= py + radius + 1; y++)
          for (let x = Math.floor(px - radius - 1); x <= px + radius + 1; x++) {
            const dx = x + 0.5 - px,
              dy = y + 0.5 - py,
              distanceSq = dx * dx + dy * dy;
            if (distanceSq > (radius + 1) ** 2 || distanceSq <= radius * radius || dy < 0) continue;
            painter.put(x, y, WYRM_STONE[0]);
          }
      for (let y = Math.floor(py - radius); y <= py + radius; y++)
        for (let x = Math.floor(px - radius); x <= px + radius; x++) {
          const dx = x + 0.5 - px,
            dy = y + 0.5 - py;
          if (dx * dx + dy * dy > radius * radius) continue;
          painter.put(x, y, withMoss(painter, x, y, lit(WYRM_STONE, dx, dy, radius, (hash(x, y, 1612) - 0.5) * 0.15)));
        }
    };
    // the coils: three loops stacked on the drum, back halves first, then the front halves over them
    for (let k = 0; k < 3; k++) {
      const ry = 7.5 - k,
        rx = 20 - k * 5,
        coilY = h - 33 - k * 8,
        radius = 5.2 - k * 0.5;
      for (const pass of [0, 1])
        for (let angle = 0; angle < TAU; angle += 0.04) {
          const isFront = Math.sin(angle) > 0;
          if (isFront !== !!pass) continue;
          drawTube(cx + Math.cos(angle) * rx, coilY + Math.sin(angle) * ry, radius, false);
        }
      for (let angle = 0.15; angle < Math.PI - 0.15; angle += 0.02) {
        painter.put(cx + Math.cos(angle) * rx, coilY + Math.sin(angle) * ry + radius, WYRM_STONE[0]);
        if (k) painter.put(cx + Math.cos(angle) * rx, coilY + Math.sin(angle) * ry - radius + 1, WYRM_STONE[4]);
      }
    } // (a dark line under each coil, a lit ridge on its top)
    for (let frac = 0; frac <= 1; frac += 0.02)
      drawTube(cx + 16 - frac * 30 + Math.sin(frac * 6) * 3, h - 22 + Math.sin(frac * Math.PI) * 3, 3.4 - frac * 2, false); // the tail curling round the front of the drum
    // the neck rising out of the top coil, arching back, the head looking left
    const neck = [];
    for (let frac = 0; frac <= 1; frac += 0.02)
      neck.push([cx + 4 + Math.sin(frac * 3.2) * 7 - frac * 6, h - 56 - frac * 14, 6 - frac * 0.5]);
    for (const [x, y, radius] of neck) drawTube(x, y, radius, false);
    for (const [x, y] of neck.filter((_, i) => i % 5 === 0)) {
      painter.put(x + 5, y, WYRM_STONE[4]);
      painter.put(x + 6, y - 1, WYRM_STONE[3]);
      painter.put(x + 7, y - 2, WYRM_STONE[2]);
    } // (a mane of spines down its back)
    const [headX, headY] = neck[neck.length - 1];
    for (let y = -9; y <= 9; y++)
      for (let x = -16; x <= 10; x++) {
        const distance = x < -3 ? ((x + 3) / 13) ** 2 + ((y - (y > 1 ? 1 : 0)) / 5.5) ** 2 : (x / 10) ** 2 + (y / 9) ** 2;
        if (x < -6 && y > 0 && y < 2) continue;
        if (distance > 1) continue;
        painter.put(headX + x, headY + y, withMoss(painter, headX + x, headY + y, lit(WYRM_STONE, x, y, 8)));
      } // the skull and the long snout
    for (let i = 0; i < 9; i++) {
      painter.put(headX + 2 + i, headY - 6 - i, WYRM_STONE[3]);
      painter.put(headX + 3 + i, headY - 6 - i, WYRM_STONE[1]);
      painter.put(headX + 6 + i * 0.8, headY - 3 - i * 0.6, WYRM_STONE[2]);
    } // the horns
    painter.rect(headX - 12, headY + 2, 9, 1, WYRM_STONE[0]);
    painter.rect(headX - 4, headY - 3, 3, 2, [40, 34, 30]);
    painter.put(headX - 3, headY - 3, [200, 210, 120]); // the jaw line, the eye
    // (the side * 0 term is always 0: both passes paint the same six pixels under the snout)
    for (const side of [-1, 1]) for (let i = 0; i < 6; i++) painter.put(headX - 13 + i, headY + 4 + (i >> 1) * side * 0 + 1, WYRM_STONE[3]);
    return { cv: inked(painter, [36, 32, 28]).done(), fw: 44 };
  })();
  pieceByKind.dragonpillar = (() => {
    const w = 32,
      h = 74,
      painter = sprite(w, h),
      cx = 14;
    for (let y = h - 9; y < h; y++)
      for (let x = 2; x < w - 2; x++)
        painter.put(x, y, y === h - 9 ? WYRM_STONE[4] : x < 5 ? WYRM_STONE[3] : x > w - 6 ? WYRM_STONE[1] : WYRM_STONE[2]); // the plinth
    for (let y = 26; y < h - 9; y++)
      for (let x = cx - 8; x <= cx + 7; x++) {
        const dx = x - cx,
          spiral = (((y + dx * 1.2) % 12) + 12) % 12;
        let color = dx < -4 ? WYRM_STONE[3] : dx > 3 ? WYRM_STONE[1] : WYRM_STONE[2]; // the shaft, a carved body spiralling up it
        if (spiral < 1.5) color = WYRM_STONE[0];
        else if (spiral < 3) color = WYRM_STONE[4];
        else if (spiral < 7 && Math.abs(dx) < 5) color = mix(color, WYRM_STONE[3], 0.4);
        painter.put(x, y, withMoss(painter, x, y, color));
      }
    for (let y = 2; y < 31; y++)
      for (let x = 0; x < w; x++) {
        const dx = x - cx,
          dy = y - 16;
        const isSkull = (dx / 10) ** 2 + (dy / 12) ** 2 <= 1,
          isSnout = x >= cx && x < cx + 17 && y >= 13 && y <= 24 && (x - cx) * 0.3 < 24 - y;
        if (!isSkull && !isSnout) continue; // the head, looking right, the snout out over the plaza
        painter.put(x, y, withMoss(painter, x, y, lit(WYRM_STONE, dx, dy, 10)));
      }
    for (let i = 0; i < 9; i++) {
      painter.put(cx - 3 - i * 0.5, 6 - i, WYRM_STONE[3]);
      painter.put(cx - 2 - i * 0.5, 6 - i, WYRM_STONE[1]);
      painter.put(cx + 1 - i * 0.2, 5 - i, WYRM_STONE[2]);
    } // the horns, swept back
    painter.rect(cx + 2, 12, 3, 2, [30, 60, 30]);
    painter.put(cx + 3, 12, [140, 230, 110]);
    painter.rect(cx + 4, 19, 7, 1, WYRM_STONE[0]);
    painter.put(cx + 11, 15, WYRM_STONE[0]); // a green eye, the mouth line, the nostril
    for (let y = 20; y < 34; y += 3) {
      painter.put(cx - 8, y, WYRM_STONE[3]);
      painter.put(cx - 9, y + 1, WYRM_STONE[2]);
    } // (the mane down the back of its neck)
    return { cv: inked(painter, [36, 32, 28]).done(), fw: 14 };
  })();
  pieceByKind.wyrmbrazier = (() => {
    const w = 26,
      h = 32,
      painter = sprite(w, h),
      cx = 12;
    for (let y = h - 6; y < h; y++)
      for (let x = 2; x < w - 2; x++)
        painter.put(x, y, y === h - 6 ? WYRM_STONE[4] : x < 5 ? WYRM_STONE[3] : x > w - 6 ? WYRM_STONE[1] : WYRM_STONE[2]);
    for (let y = 16; y < h - 6; y++)
      for (let x = 3; x < w - 3; x++)
        painter.put(
          x,
          y,
          (y - 16) % 5 === 0
            ? WYRM_STONE[4]
            : (y - 16) % 5 === 4
              ? WYRM_STONE[0]
              : x < 6
                ? WYRM_STONE[3]
                : x > w - 7
                  ? WYRM_STONE[1]
                  : WYRM_STONE[2],
        ); // the octagonal block, banded
    for (let y = 10; y < 17; y++)
      for (let x = 1; x < w - 1; x++) {
        const dx = (x + 0.5 - cx) / 11,
          fromTop = (y + 0.5 - 11) / 3;
        if (Math.abs(dx) > 1 - (y - 10) * 0.03) continue;
        painter.put(
          x,
          y,
          y < 12 && dx * dx + fromTop * fromTop < 0.7
            ? [60, 30, 16]
            : y === 10
              ? WYRM_STONE[4]
              : x < 5
                ? WYRM_STONE[3]
                : x > w - 6
                  ? WYRM_STONE[1]
                  : WYRM_STONE[2],
        );
      } // the bowl
    for (let y = 0; y < 12; y++)
      for (let x = 4; x < w - 4; x++) {
        const dx = (x + 0.5 - cx) / (7 - y * 0.25 + 1.5),
          distance = dx * dx + ((y - 11) / 11) ** 2;
        if (distance > 1 || Math.abs(x + 0.5 - cx) > 8 - (11 - y) * 0.55) continue;
        painter.put(x, y, distance < 0.25 ? [255, 250, 200] : distance < 0.55 ? [255, 210, 80] : [240, 120, 30]);
      } // the flame
    return {
      cv: inked(painter, [36, 32, 28]).done(),
      fw: 12,
      extra: (ctx, x, y, frame) => {
        for (let i = 0; i < 3; i++) {
          const life = ((frame * 0.9 + i * 23 + x) % 60) / 60;
          ctx.fillStyle = `rgba(255,${(200 - life * 120) | 0},80,${0.9 * (1 - life)})`;
          ctx.fillRect(Math.round(x - 3 + i * 3 + Math.sin(frame * 0.2 + i) * 2), Math.round(y - 40 - life * 14), 2, 2);
        }
      },
    };
  })();
  pieceByKind.dragonhall = (() => {
    const w = 124,
      h = 140,
      painter = sprite(w, h),
      TEAL_TILE = [
        [26, 40, 54],
        [46, 74, 88],
        [62, 100, 108],
        [84, 128, 126],
        [120, 160, 148],
      ],
      TEAL_TRIM = [
        [24, 70, 64],
        [46, 116, 100],
        [80, 160, 130],
        [140, 206, 170],
      ],
      HALL_WOOD = [
        [40, 24, 16],
        [82, 52, 30],
        [120, 80, 46],
        [156, 112, 70],
      ],
      HALL_PLASTER = [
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
        const plinthY = y - floor,
          row = Math.floor(plinthY / 4),
          brickX = x + (row & 1) * 6;
        painter.put(
          x,
          y,
          plinthY === 0
            ? WYRM_STONE[4]
            : plinthY % 4 === 3 || brickX % 12 === 0
              ? WYRM_STONE[0]
              : hash(Math.floor(brickX / 12), row, 1620) < 0.4
                ? WYRM_STONE[2]
                : WYRM_STONE[3],
        );
      } // the stone plinth
    for (let y = eave; y < floor; y++)
      for (let x = x0; x < x1; x++) {
        const wallX = x - x0,
          isPost = wallX % 30 < 4,
          isBeam = y - eave < 4 || y >= floor - 4; // white walls between dark posts
        painter.put(
          x,
          y,
          isPost || isBeam
            ? isPost && wallX % 30 === 0
              ? HALL_WOOD[0]
              : HALL_WOOD[1 + ((y >> 2) & 1)]
            : HALL_PLASTER[y - eave < 9 ? 0 : hash(x >> 2, y >> 2, 1621) < 0.2 ? 1 : 2],
        );
      }
    for (const windowX of [x0 + 8, x1 - 26]) {
      painter.rect(windowX, eave + 14, 18, 20, HALL_WOOD[0]);
      painter.rect(windowX + 1, eave + 15, 16, 18, [64, 44, 30]);
      for (let k = 0; k < 4; k++) {
        painter.rect(windowX + 1 + k * 4, eave + 15, 1, 18, HALL_WOOD[2]);
        painter.rect(windowX + 1, eave + 16 + k * 5, 16, 1, HALL_WOOD[2]);
      }
    } // lattice windows
    const doorX = 34;
    painter.rect(doorX, eave + 8, 26, floor - eave - 8, HALL_WOOD[0]);
    painter.rect(doorX + 2, eave + 10, 22, floor - eave - 10, [30, 20, 16]);
    painter.rect(doorX + 12, eave + 10, 2, floor - eave - 10, HALL_WOOD[1]); // the doorway, open dark
    for (let k = 0; k < 6; k++) {
      const stepX = 22 - k * 4,
        stepY = base - 2 + k * 3;
      painter.rect(stepX, stepY, 20, 3, k % 2 ? WYRM_STONE[2] : WYRM_STONE[4]);
      painter.rect(stepX, stepY + 3, 20, 1, WYRM_STONE[0]);
      painter.rect(stepX + 20, stepY, 3, h - stepY, WYRM_STONE[1]);
    } // (blind rounds 2-3: a stair down from the porch at the front-left corner, onto the walk)
    // (blind round 5: a two-tier temple roof of glazed teal tiles: a wide lower roof whose eaves flare out and turn up at the corners,
    // a band of dark wood, then a smaller upper roof with a front gable and a ridge curling at its ends)
    const cx = w / 2,
      // the colour of a roof pixel: rows of teal tiles 4 px high from y0, light and dark trim at the edges (leftX, rightX of this row)
      tileColor = (x, y, y0, leftX, rightX) => {
        const row = Math.floor((y - y0) / 4),
          tileX = x + (row & 1) * 3,
          courseY = (y - y0) % 4;
        let color =
          courseY === 3
            ? TEAL_TILE[0]
            : tileX % 6 === 0 && courseY > 0
              ? TEAL_TILE[1]
              : courseY === 0
                ? TEAL_TILE[3]
                : hash((tileX / 6) | 0, row, 1622) < 0.3
                  ? TEAL_TILE[3]
                  : TEAL_TILE[2];
        if (x - leftX < 2) color = TEAL_TRIM[2];
        else if (rightX - x <= 2) color = TEAL_TRIM[0];
        if (smooth(x, y, 8, 1623) > 0.74) color = mix(color, [90, 130, 80], 0.3);
        return color;
      };
    const lowerTop = eave - 26;
    for (let y = lowerTop; y < eave + 6; y++) {
      const frac = (y - lowerTop) / (eave + 6 - lowerTop),
        half = 34 + frac * 22 + frac ** 4 * 8;
      const leftX = Math.round(cx - half),
        rightX = Math.round(cx + half);
      for (let x = leftX; x < rightX; x++)
        painter.put(x, y, y >= eave + 3 ? TEAL_TRIM[y === eave + 5 ? 0 : 1] : tileColor(x, y, lowerTop, leftX, rightX));
    }
    for (const dir of [-1, 1])
      for (let i = 0; i < 9; i++) {
        // (the - dir * 0 term is always 0)
        const x = cx + dir * (62 - i * 0.2) - dir * 0 + dir * Math.min(i, 2),
          y = eave + 5 - i * (i < 4 ? 0.6 : 1.4);
        painter.put(x, y, TEAL_TRIM[3]);
        painter.put(x - dir, y + 1, TEAL_TRIM[1]);
        painter.put(x - dir, y, TEAL_TRIM[2]);
      } // the upturned corners
    for (let y = lowerTop - 8; y < lowerTop + 1; y++)
      for (let x = cx - 30; x < cx + 30; x++)
        painter.put(
          x,
          y,
          y === lowerTop - 8
            ? HALL_WOOD[0]
            : (x - cx + 30) % 10 < 2
              ? HALL_WOOD[0]
              : (y - lowerTop) % 3 === 0
                ? HALL_WOOD[1]
                : HALL_WOOD[2],
        ); // the wooden band between the roofs
    const upperTop = 2;
    for (let y = upperTop; y < lowerTop - 6; y++) {
      const frac = (y - upperTop) / (lowerTop - 6 - upperTop),
        half = 14 + frac * 22 + frac ** 3 * 6;
      const leftX = Math.round(cx - half),
        rightX = Math.round(cx + half);
      for (let x = leftX; x < rightX; x++) painter.put(x, y, y >= lowerTop - 9 ? TEAL_TRIM[1] : tileColor(x, y, upperTop, leftX, rightX));
    }
    for (const dir of [-1, 1]) for (let i = 0; i < 6; i++) painter.put(cx + dir * (42 - i * 0.3), lowerTop - 8 - i, TEAL_TRIM[3]); // its corners turned up too
    for (let y = 0; y < 3; y++) painter.rect(cx - 16, upperTop - 2 + y, 32, 1, y ? TEAL_TRIM[1] : TEAL_TRIM[3]);
    for (const dir of [-1, 1]) {
      painter.rect(cx + dir * 16 - 1, upperTop - 5, 3, 3, TEAL_TRIM[2]);
      painter.put(cx + dir * 18, upperTop - 6, TEAL_TRIM[3]);
    } // the ridge, curling at its ends
    for (let y = upperTop + 4; y < lowerTop - 8; y++) {
      const half = Math.round((y - upperTop - 4) * 0.7);
      for (let x = cx - half; x <= cx + half; x++) {
        const fromEdge = half - Math.abs(x - cx);
        painter.put(x, y, fromEdge < 2 ? TEAL_TRIM[fromEdge < 1 ? 0 : 2] : (x - cx) % 6 === 0 ? HALL_WOOD[1] : HALL_WOOD[2]);
      }
    } // the front gable, wood inside
    return { cv: inked(painter, [24, 26, 30]).done(), fw: 112 };
  })();
  /** A young dragon sitting up, 30 x 28 px: a raised wing, a curled tail, a cream belly; skin: 5 tones, dark to light. */
  const wyrmling = (skin) => {
    const w = 30,
      h = 28,
      painter = sprite(w, h),
      BELLY = [240, 220, 168];
    for (let y = 2; y < 18; y++)
      for (let x = 0; x < 15; x++) {
        const dx = (x - 10) / 10,
          dy = (y - 12) / 8;
        if (dx * dx + dy * dy > 1 || x > 13 - (y - 2) * 0) continue;
        // (the (y - 2) * 0 term above is always 0: the wing stops at x = 13)
        const blend = x / 14;
        painter.put(x, y, mix(skin[1], skin[3], blend * 0.6 + (hash(x >> 1, y >> 1, 1630) - 0.5) * 0.2));
      } // the wing, raised behind
    for (let k = 0; k < 4; k++) for (let step = 0; step < 10; step++) painter.put(3 + k * 2.6 + step * 0.6, 4 + step, skin[0]); // (its ribs)
    for (let frac = 0; frac < 1; frac += 0.02) {
      const x = 7 - Math.sin(frac * 3.4) * 6,
        y = 25 - frac * 4,
        radius = 3 - frac * 2;
      for (let yy = -radius; yy <= radius; yy++)
        for (let xx = -radius; xx <= radius; xx++) if (xx * xx + yy * yy <= radius * radius) painter.put(x + xx, y + yy, skin[1]);
    } // the tail, curled round
    for (let y = 10; y < h - 1; y++)
      for (let x = 6; x < 24; x++) {
        const dx = x + 0.5 - 15,
          dy = y + 0.5 - 19,
          distance = (dx / 8) ** 2 + (dy / 8.5) ** 2;
        if (distance > 1) continue;
        painter.put(x, y, dx > 1 && dy > -4 && distance < 0.6 ? BELLY : lit(skin, dx, dy, 8));
      } // the body, sitting up, a cream belly
    for (let y = 0; y < 12; y++)
      for (let x = 14; x < w; x++) {
        const dx = x + 0.5 - 21,
          dy = y + 0.5 - 7,
          distance = (dx / 7) ** 2 + (dy / 5.5) ** 2,
          isSnout = x > 22 && x < 29 && y > 6 && y < 11;
        if (distance > 1 && !isSnout) continue;
        painter.put(x, y, isSnout && y > 9 ? mix(skin[2], BELLY, 0.5) : lit(skin, dx, dy, 7));
      } // the head, the snout to the right
    painter.rect(21, 5, 2, 2, [20, 16, 20]);
    painter.put(21, 5, [255, 255, 255]);
    for (let i = 0; i < 5; i++) {
      painter.put(17 - i, 2 - (i >> 1), skin[4]);
      painter.put(16 - i, 3 - (i >> 1), skin[3]);
    } // the eye, a horn swept back
    for (const footX of [12, 19]) painter.rect(footX, h - 2, 4, 2, skin[0]);
    painter.rect(23, 17, 3, 3, skin[1]); // feet, a claw raised
    return {
      cv: inked(painter, [28, 20, 20]).done(),
      fw: 16,
      extra: (ctx, x, y, frame) => {
        // a white glint just over its head for 8 frames in every 300
        if ((frame + x) % 300 < 8) {
          ctx.fillStyle = 'rgba(255,255,255,0.6)';
          ctx.fillRect(x + 6, y - 26, 2, 1);
        }
      },
    };
  };
  pieceByKind.dragono = wyrmling([
    [110, 40, 10],
    [196, 92, 34],
    [232, 140, 56],
    [250, 186, 96],
    [255, 226, 160],
  ]);
  pieceByKind.dragonb = wyrmling([
    [30, 50, 100],
    [60, 104, 166],
    [94, 146, 204],
    [146, 192, 232],
    [206, 232, 250],
  ]);
  pieceByKind.dragong = wyrmling([
    [22, 70, 40],
    [44, 120, 70],
    [74, 160, 92],
    [124, 200, 120],
    [190, 236, 170],
  ]);
  pieceByKind.cragdragon = (() => {
    const w = 52,
      h = 78,
      [cv, ctx] = makeCanvas(w, h),
      painter = sprite(w, 52); // (blind round 2: the orange dragon on its own rock pillar by the river)
    for (let y = 0; y < 52; y++)
      for (let x = 0; x < w; x++) {
        const half = 19 + Math.sin(y * 0.3) * 1.5 + (y > 40 ? (y - 40) * 0.4 : 0) - (y < 10 ? (10 - y) ** 2 * 0.14 : 0),
          dx = x + 0.5 - w / 2;
        if (Math.abs(dx) > half) continue;
        const isTop = y < 11 - Math.abs(dx) * 0.2 + Math.sin(x * 0.7) * 1.2,
          // boulders: one jittered point per 18 x 15 px cell. A pixel is lit from its nearest point, and is a dark crack where the
          // two nearest points are almost as near.
          cellPoint = (gx, gy) => [gx * 18 + hash(gx, gy, 1633) * 12, gy * 15 + hash(gx, gy, 1634) * 10];
        let nearestDistance = 1e9,
          secondDistance = 1e9,
          nearestPoint = [0, 0];
        for (let j = -1; j <= 1; j++)
          for (let i = -1; i <= 1; i++) {
            const gx = Math.floor(x / 18) + i,
              gy = Math.floor(y / 15) + j,
              [pointX, pointY] = cellPoint(gx, gy),
              distance = Math.hypot(x - pointX, (y - pointY) * 1.1);
            if (distance < nearestDistance) {
              secondDistance = nearestDistance;
              nearestDistance = distance;
              nearestPoint = [pointX, pointY];
            } else if (distance < secondDistance) secondDistance = distance;
          }
        let color = isTop
          ? y < 2
            ? WYRMCLIFF[4]
            : GL.grass.px(x, y, x, y, 1, null, { id: 'wyrmscale' })
          : secondDistance - nearestDistance < 1.3
            ? WYRMCLIFF[0]
            : lit(WYRMCLIFF, x - nearestPoint[0], y - nearestPoint[1], 11, (-dx / half) * 0.25); // (boulders, lit upper left, a grass cap)
        if (!isTop) color = mix(color, WYRMCLIFF[0], Math.max(0, (y - 30) / 40));
        painter.put(x, y, color);
      }
    inked(painter, [40, 30, 22]).done();
    // the pillar is painted 52 px tall, set at the bottom of the taller canvas, and the orange young dragon sits on it
    ctx.drawImage(painter.c, 0, h - 52);
    ctx.drawImage(pieceByKind.dragono.cv, Math.round(w / 2 - pieceByKind.dragono.cv.width / 2), h - 52 - pieceByKind.dragono.cv.height + 8);
    return { cv, fw: 30 };
  })();
  pieceByKind.isletdragon = (() => {
    const w = 76,
      h = 74,
      [cv, ctx] = makeCanvas(w, h),
      painter = sprite(w, 46); // (blind round 6: the green dragon on a broad rounded rock island in the river)
    for (let y = 0; y < 46; y++)
      for (let x = 0; x < w; x++) {
        const dx = (x + 0.5 - w / 2) / 34,
          isTop = ((x + 0.5 - w / 2) / 32) ** 2 + ((y - 9) / 8) ** 2 <= 1,
          isBody = Math.abs(dx) <= 1 - Math.max(0, (12 - y) / 40) && y >= 6 && (y < 40 || Math.abs(dx) < 0.94);
        if (!isTop && !isBody) continue;
        // boulders as in cragdragon, in 20 x 14 px cells
        const cellPoint = (gx, gy) => [gx * 20 + hash(gx, gy, 1638) * 12, gy * 14 + hash(gx, gy, 1639) * 9];
        let nearestDistance = 1e9,
          secondDistance = 1e9,
          nearestPoint = [0, 0];
        for (let j = -1; j <= 1; j++)
          for (let i = -1; i <= 1; i++) {
            const gx = Math.floor(x / 20) + i,
              gy = Math.floor(y / 14) + j,
              [pointX, pointY] = cellPoint(gx, gy),
              distance = Math.hypot(x - pointX, (y - pointY) * 1.2);
            if (distance < nearestDistance) {
              secondDistance = nearestDistance;
              nearestDistance = distance;
              nearestPoint = [pointX, pointY];
            } else if (distance < secondDistance) secondDistance = distance;
          }
        let color = isTop
          ? smooth(x, y, 6, 1640) > 0.55
            ? GL.grass.px(x, y, x, y, 1, null, { id: 'wyrmscale' })
            : mix(WYRMCLIFF[4], [220, 200, 150], 0.4)
          : secondDistance - nearestDistance < 1.3
            ? WYRMCLIFF[0]
            : lit(WYRMCLIFF, x - nearestPoint[0], y - nearestPoint[1], 12, -dx * 0.25);
        if (!isTop) color = mix(color, [30, 60, 70], Math.max(0, (y - 30) / 30));
        if (!isTop && y > 41) color = BAYER[(y & 3) * 4 + (x & 3)] < 0.6 ? [226, 246, 250] : [120, 200, 214];
        painter.put(x, y, color);
      }
    inked(painter, [40, 30, 22]).done();
    ctx.drawImage(painter.c, 0, h - 46);
    ctx.drawImage(
      pieceByKind.dragong.cv,
      Math.round(w / 2 - pieceByKind.dragong.cv.width / 2 + 2),
      h - 46 - pieceByKind.dragong.cv.height + 14,
    );
    return { cv, fw: 64 };
  })();
  const WYRM_BARK = [
      [30, 20, 14],
      [68, 46, 30],
      [100, 70, 44],
      [132, 98, 62],
      [162, 126, 86],
    ],
    NEEDLE_PAD = [
      [18, 46, 24],
      [34, 82, 38],
      [58, 120, 50],
      [92, 156, 66],
    ];
  pieceByKind.wyrmpine = (() => {
    const variants = [0, 1].map((variant) => {
      const w = 150,
        h = 150,
        painter = sprite(w, h),
        baseX = w / 2,
        baseY = h - 3; // (an old pine: a twisted trunk, a few long limbs, big flat clouds of needles)
      // drawDisc and drawLimb as in giant(); drawDisc's side parameter is not used
      const drawDisc = (cx, cy, radius, side) => {
        for (let y = Math.floor(cy - radius); y <= cy + radius; y++)
          for (let x = Math.floor(cx - radius); x <= cx + radius; x++) {
            const dx = x + 0.5 - cx,
              dy = y + 0.5 - cy;
            if (dx * dx + dy * dy > radius * radius) continue;
            const noise = (hash(x >> 1, y >> 2, 1645 + variant) - 0.5) * 0.6 + (Math.sin(y * 0.5 + x * 0.2) > 0.8 ? -0.6 : 0);
            painter.put(x, y, WYRM_BARK[Math.max(0, Math.min(4, Math.round(2.4 - (dx / Math.max(1, radius)) * 1.5 + noise)))]);
          }
      };
      const drawLimb = (x0, y0, startAngle, length, startRadius, endRadius, curl) => {
        let x = x0,
          y = y0,
          angle = startAngle;
        for (let i = 0; i <= length; i++) {
          const frac = i / length;
          angle += curl / length;
          x += Math.cos(angle);
          y -= Math.sin(angle);
          drawDisc(x, y, startRadius + (endRadius - startRadius) * frac);
        }
        return [x, y, angle];
      };
      for (const [rootAngle, rootLength, rootRadius] of [
        [Math.PI + 0.2, 22, 6],
        [-0.2, 24, 6],
        [Math.PI + 0.7, 12, 4],
      ])
        drawLimb(baseX, baseY - 3, rootAngle, rootLength, rootRadius, 1.5, 0); // roots over the ground
      const lean = variant ? -1 : 1,
        [topX, topY, topAngle] = drawLimb(baseX, baseY, Math.PI / 2 + lean * 0.2, 56, 10, 7, lean * 0.5),
        pads = [[topX, topY - 6, 26]];
      for (const [spread, length, curl] of [
        [0.9, 44, -0.4],
        [-0.8, 48, 0.5],
        [0.2, 30, -0.2],
      ]) {
        const [endX, endY] = drawLimb(topX, topY, topAngle + spread * lean, length, 6, 2.5, curl * lean);
        pads.push([endX, endY, 18 + hash(length, variant, 1646) * 6]);
      }
      {
        const [lowX, lowY] = drawLimb(baseX + lean * 2, baseY - 34, Math.PI / 2 - lean * 1.1, 34, 5, 2, lean * 0.6);
        pads.push([lowX, lowY, 16]);
      }
      for (const [padX, padY, radius] of pads)
        for (let k = 0; k < 9; k++) {
          const cx = padX + (hash(k, Math.round(padX), 1647 + variant) - 0.5) * radius * 1.5,
            cy = padY + (hash(k, Math.round(padY), 1648 + variant) - 0.5) * radius * 0.45,
            clumpRadius = radius * (0.4 + hash(k, 3, 1649 + variant) * 0.25);
          for (let y = -clumpRadius * 0.6; y <= clumpRadius * 0.6; y++)
            for (let x = -clumpRadius * 1.3; x <= clumpRadius * 1.3; x++) {
              const distance =
                (x / (clumpRadius * 1.3)) ** 2 +
                (y / (clumpRadius * 0.6)) ** 2 +
                (hash(Math.round(cx + x) >> 1, Math.round(cy + y), 1651) - 0.5) * 0.4;
              if (distance > 1) continue;
              const light = 0.5 - (y / (clumpRadius * 0.6)) * 0.55 - (x / (clumpRadius * 1.3)) * 0.2 - (distance > 0.75 ? 0.3 : 0);
              painter.put(cx + x, cy + y, NEEDLE_PAD[light > 0.75 ? 3 : light > 0.4 ? 2 : light > 0.05 ? 1 : 0]);
            }
        }
      return inked(painter, [14, 24, 14]).done();
    });
    return { cv: variants[0], variants, fw: 16 };
  })();
  pieceByKind.wyrmfir = (() => {
    const variants = [0, 1].map((variant) => {
      const w = 44,
        h = 84 + variant * 8,
        painter = sprite(w, h),
        FIR_GREEN = [
          [10, 38, 26],
          [20, 66, 38],
          [34, 96, 48],
          [56, 126, 58],
          [96, 160, 72],
        ],
        cx = 22;
      painter.rect(cx - 2, h - 10, 5, 10, WYRM_BARK[1]);
      painter.rect(cx - 2, h - 10, 2, 10, WYRM_BARK[3]);
      for (let k = 0; k < 6; k++) {
        const tierTop = 2 + (k * (h - 18)) / 6.5,
          tierBottom = tierTop + 20 + k * 2,
          half = 6 + k * 3.2;
        for (let y = Math.floor(tierTop); y < tierBottom; y++) {
          const frac = (y - tierTop) / (tierBottom - tierTop),
            halfWidth = half * frac + 1 + Math.sin(y * 1.7 + k) * 1.2;
          for (let x = Math.round(cx - halfWidth); x <= cx + halfWidth; x++) {
            const across = (x - cx) / Math.max(1, halfWidth);
            painter.put(
              x,
              y,
              frac > 0.88
                ? FIR_GREEN[0]
                : across < -0.4
                  ? FIR_GREEN[3]
                  : across > 0.45
                    ? FIR_GREEN[1]
                    : hash(x, y >> 1, 1660 + variant) < 0.25
                      ? FIR_GREEN[4]
                      : FIR_GREEN[2],
            );
          }
        }
      }
      return inked(painter, [14, 26, 18]).done();
    });
    return { cv: variants[0], variants, fw: 14 };
  })();
  /** Two variants (canvases) of a round tree, 60 x 82 px: a trunk and a crown of leaf clumps, each lit on its own; leafColors: 5
   * tones, dark to light. */
  const roundTree = (leafColors, seed) =>
    [0, 1].map((variant) => {
      const w = 60,
        h = 82,
        painter = sprite(w, h),
        cx = 30;
      for (let y = 46; y < h - 2; y++) {
        const half = 4 + Math.max(0, (y - (h - 12)) * 0.6);
        for (let x = Math.round(cx - half); x <= cx + half; x++)
          painter.put(x, y, x < cx - half + 2 ? WYRM_BARK[3] : x > cx + half - 2 ? WYRM_BARK[0] : WYRM_BARK[2]);
      }
      const clumps = [];
      for (let k = 0; k < 30; k++) {
        const angle = hash(k, variant, seed) * TAU,
          reach = Math.sqrt(hash(k, variant, seed + 4)) * 17;
        clumps.push([cx + Math.cos(angle) * reach * 1.1, 28 + Math.sin(angle) * reach * 0.85, 7 + hash(k, variant, seed + 5) * 3.5]);
      }
      clumps.sort((a, b) => a[1] - b[1]); // (leaf clumps, each lit on its own, the lower ones over the upper)
      for (const [clumpX, clumpY, radius] of clumps)
        for (let y = -radius; y <= radius; y++)
          for (let x = -radius; x <= radius; x++) {
            const distance =
              (x * x + y * y) / (radius * radius) + (hash(Math.round(clumpX + x), Math.round(clumpY + y) >> 1, seed + 1) - 0.5) * 0.35;
            if (distance > 1) continue;
            const light =
              0.55 - ((x * 0.5 + y * 0.8) / radius) * 0.6 - ((clumpX - cx) * 0.4 + (clumpY - 30) * 0.6) / 40 - (distance > 0.8 ? 0.35 : 0);
            painter.put(clumpX + x, clumpY + y, leafColors[light > 0.8 ? 4 : light > 0.5 ? 3 : light > 0.2 ? 2 : light > -0.15 ? 1 : 0]);
          }
      for (let i = 0; i < 34; i++) {
        const x = 6 + hash(i, variant, seed + 2) * 48,
          y = 10 + hash(i, variant, seed + 3) * 36;
        if (painter.has(x, y) && painter.has(x, y + 2)) {
          painter.put(x, y, leafColors[4]);
          painter.put(x + 1, y + 1, leafColors[1]);
        }
      } // (leaf clusters)
      return inked(painter, [22, 26, 12]).done();
    });
  pieceByKind.wyrmround = (() => {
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
  pieceByKind.wyrmgold = (() => {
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
  const QUARRY_STONE = [
      [66, 62, 58],
      [112, 108, 100],
      [148, 144, 134],
      [182, 178, 166],
      [214, 210, 198],
    ],
    DOJO_WOOD = [
      [46, 26, 14],
      [92, 56, 30],
      [132, 86, 48],
      [170, 120, 72],
      [204, 160, 104],
    ]; // (old grey stone, warm wood)
  pieceByKind.dojo = (() => {
    const w = 204,
      h = 104,
      painter = sprite(w, h),
      DOJO_ROOF = [
        [54, 22, 18],
        [92, 38, 30],
        [124, 54, 42],
        [152, 74, 56],
        [184, 104, 80],
      ],
      PAPER = [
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
        const footY = y - base,
          row = Math.floor(footY / 5),
          brickX = x + (row & 1) * 7,
          brickTone = hash(Math.floor(brickX / 14), row, 1801);
        painter.put(
          x,
          y,
          footY === 0
            ? QUARRY_STONE[4]
            : footY % 5 === 4 || brickX % 14 === 0
              ? QUARRY_STONE[0]
              : brickTone < 0.3
                ? QUARRY_STONE[1]
                : brickTone < 0.75
                  ? QUARRY_STONE[2]
                  : QUARRY_STONE[3],
        );
      } // the stone footing
    for (let y = deck; y < base; y++)
      for (let x = x0 - 4; x < x1 + 4; x++)
        painter.put(x, y, y === deck ? DOJO_WOOD[4] : y === base - 1 ? DOJO_WOOD[0] : x % 12 === 0 ? DOJO_WOOD[1] : DOJO_WOOD[3]); // the porch deck's edge
    for (let y = eave; y < deck; y++)
      for (let x = x0 + 6; x < x1 - 6; x++) {
        const wallX = x - x0 - 6,
          isPost = wallX % 30 < 4,
          isBeam = y - eave < 4 || y > deck - 5; // white paper walls between dark posts
        painter.put(
          x,
          y,
          isPost || isBeam
            ? isPost && wallX % 30 === 0
              ? DOJO_WOOD[0]
              : DOJO_WOOD[1 + ((y >> 2) & 1)]
            : PAPER[y - eave < 8 ? 0 : (x + y) % 9 === 0 ? 1 : 2],
        );
      }
    painter.rect(cx - 16, eave + 6, 32, deck - eave - 6, DOJO_WOOD[0]);
    painter.rect(cx - 14, eave + 8, 28, deck - eave - 8, [34, 22, 16]);
    painter.rect(cx - 1, eave + 8, 2, deck - eave - 8, DOJO_WOOD[1]); // the doorway, open dark
    for (const bannerX of [x0 + 20, x0 + 40, x1 - 54, x1 - 34]) {
      painter.rect(bannerX, eave + 4, 14, 22, DOJO_WOOD[0]);
      painter.rect(bannerX + 1, eave + 5, 12, 20, [244, 240, 228]);
      painter.rect(bannerX + 1, eave + 5, 12, 2, [200, 192, 172]); // hanging banners, a grey ring on each
      for (let angle = 0; angle < TAU; angle += 0.15)
        painter.put(bannerX + 7 + Math.cos(angle) * 4, eave + 15 + Math.sin(angle) * 4, [150, 146, 136]);
    }
    for (const [railStart, railEnd] of [
      [x0 - 2, cx - 26],
      [cx + 36, x1 + 2],
    ]) {
      for (let x = railStart; x < railEnd; x++) {
        painter.put(x, deck - 14, DOJO_WOOD[0]);
        painter.put(x, deck - 13, DOJO_WOOD[3]);
        painter.put(x, deck - 12, DOJO_WOOD[1]);
        painter.put(x, deck - 7, DOJO_WOOD[2]);
        painter.put(x, deck - 6, DOJO_WOOD[1]);
      } // the porch railings
      for (let x = railStart; x < railEnd; x += 9) {
        painter.rect(x, deck - 15, 3, 15, DOJO_WOOD[1]);
        painter.rect(x, deck - 15, 1, 15, DOJO_WOOD[3]);
      }
    }
    for (let k = 0; k < 8; k++) {
      const stepY = deck + k * 3,
        stepX = cx + 2 - k,
        stepWidth = 36 + k * 2;
      painter.rect(stepX, stepY, stepWidth, 3, k % 2 ? QUARRY_STONE[2] : QUARRY_STONE[4]);
      painter.rect(stepX, stepY + 2, stepWidth, 1, QUARRY_STONE[0]);
    }
    painter.rect(cx - 6, deck, 2, h - 2 - deck, QUARRY_STONE[0]);
    painter.rect(cx + 38 + 2, deck, 2, h - 2 - deck, QUARRY_STONE[0]); // the stone steps from the door down over the footing onto the path
    // the roof: dark red-brown tiles, hipped, its eaves flaring out and curling up at the corners, a curved gable over the door
    // the colour of a roof pixel: rows of tiles 5 px high from y0, ribs every 6 px, trim at the edges (leftX, rightX of this row).
    // (Math.floor(...) * 0 is always 0, so the ribs are not staggered: they run straight down the roof.)
    const tileColor = (x, y, y0, leftX, rightX) => {
      const courseY = (y - y0) % 5,
        rib = (x + Math.floor((y - y0) / 5) * 0) % 6;
      let color = courseY === 4 ? DOJO_ROOF[0] : rib === 0 ? DOJO_ROOF[1] : rib < 3 ? DOJO_ROOF[3] : DOJO_ROOF[2];
      if (x - leftX < 3) color = DOJO_ROOF[4];
      else if (rightX - x <= 3) color = DOJO_ROOF[0];
      if (smooth(x, y, 7, 1802) > 0.76) color = mix(color, [110, 96, 70], 0.25);
      return color;
    };
    for (let y = 2; y < eave + 6; y++) {
      const frac = (y - 2) / (eave + 4),
        half = 58 + frac * 36 + frac ** 5 * 8,
        leftX = Math.round(cx - half),
        rightX = Math.round(cx + half);
      for (let x = leftX; x < rightX; x++)
        painter.put(x, y, y >= eave + 3 ? DOJO_ROOF[y === eave + 5 ? 0 : 1] : tileColor(x, y, 2, leftX, rightX));
    }
    for (const dir of [-1, 1])
      for (let i = 0; i < 8; i++) {
        const x = cx + dir * (98 - i * 0.3),
          y = eave + 5 - i * (i < 3 ? 0.7 : 1.5);
        painter.put(x, y, DOJO_ROOF[4]);
        painter.put(x - dir, y + 1, DOJO_ROOF[1]);
      } // the curled corners
    for (let x = cx - 58; x < cx + 58; x++)
      for (let y = 0; y < 4; y++) painter.put(x, y, y === 0 ? DOJO_ROOF[4] : y === 3 ? DOJO_ROOF[0] : DOJO_ROOF[1]);
    for (const dir of [-1, 1]) painter.rect(cx + dir * 58 - 2, -1, 5, 5, DOJO_ROOF[3]); // the ridge
    for (let y = 22; y < eave + 8; y++) {
      const half = 24 + Math.sin((Math.min(1, (y - 22) / 26) * Math.PI) / 2) * 8;
      for (let x = Math.round(cx - half); x <= cx + half; x++) {
        const fromEdge = half - Math.abs(x - cx);
        painter.put(
          x,
          y,
          y >= eave + 5
            ? DOJO_ROOF[0]
            : fromEdge < 2
              ? DOJO_ROOF[4]
              : y < 30 && fromEdge > 6
                ? DOJO_WOOD[2 + ((x >> 2) & 1)]
                : tileColor(x, y, 22, cx - half, cx + half),
        );
      }
    } // (the curved gable over the door, wood under its peak)
    return { cv: inked(painter, [30, 16, 12]).done(), fw: 190 };
  })();
  /** A training frame, w px wide: two posts, a beam, two hanging sandbags. */
  const bagframe = (w) => {
    const h = 62,
      painter = sprite(w, h),
      BAG = [
        [110, 80, 44],
        [170, 134, 86],
        [204, 170, 116],
        [230, 204, 152],
      ];
    for (const postX of [2, w - 8]) {
      painter.rect(postX, 6, 6, h - 6, DOJO_WOOD[1]);
      painter.rect(postX, 6, 2, h - 6, DOJO_WOOD[3]);
      painter.rect(postX + 5, 6, 1, h - 6, DOJO_WOOD[0]);
    } // the posts
    painter.rect(0, 4, w, 6, DOJO_WOOD[2]);
    painter.rect(0, 4, w, 1, DOJO_WOOD[4]);
    painter.rect(0, 9, w, 1, DOJO_WOOD[0]); // the beam
    for (const bagX of [Math.round(w * 0.33), Math.round(w * 0.68)]) {
      for (let y = 10; y < 16; y++) painter.put(bagX, y, y & 1 ? [150, 150, 150] : [90, 90, 96]); // a chain, the bag
      for (let y = 16; y < 46; y++)
        for (let x = bagX - 5; x <= bagX + 5; x++) {
          const dx = x - bagX,
            half = y < 18 ? [2, 3][y - 16] : y > 43 ? [3, 2][y - 44] : 4;
          if (Math.abs(dx) > half) continue;
          painter.put(x, y, y === 20 || y === 40 ? BAG[0] : dx < -2 ? BAG[3] : dx > 2 ? BAG[1] : (x + y) % 7 === 0 ? BAG[1] : BAG[2]);
        }
    }
    return { cv: inked(painter, [30, 18, 10]).done(), fw: w - 4 };
  };
  pieceByKind.bagframe = bagframe(64);
  pieceByKind.bagframe3 = bagframe(50);
  pieceByKind.brklantern = (() => {
    const w = 22,
      h = 40,
      painter = sprite(w, h),
      LANTERN_STONE = QUARRY_STONE;
    painter.rect(3, h - 5, 16, 5, LANTERN_STONE[2]);
    painter.rect(3, h - 5, 16, 1, LANTERN_STONE[4]);
    painter.rect(8, h - 15, 6, 10, LANTERN_STONE[2]);
    painter.rect(8, h - 15, 2, 10, LANTERN_STONE[3]);
    painter.rect(5, h - 17, 12, 2, LANTERN_STONE[3]);
    painter.rect(5, h - 27, 12, 10, LANTERN_STONE[2]);
    painter.rect(8, h - 25, 6, 6, [40, 34, 30]);
    painter.rect(5, h - 27, 2, 10, LANTERN_STONE[3]);
    for (let y = 0; y < 5; y++) {
      const half = 6 + y * 1.3;
      for (let x = Math.round(11 - half); x <= Math.round(11 + half); x++)
        painter.put(x, h - 32 + y, y === 0 ? LANTERN_STONE[4] : y === 4 ? LANTERN_STONE[0] : x < 11 ? LANTERN_STONE[3] : LANTERN_STONE[2]);
    }
    painter.rect(9, h - 36, 4, 4, LANTERN_STONE[2]);
    painter.rect(10, h - 38, 2, 2, LANTERN_STONE[4]);
    return { cv: inked(painter, [36, 32, 28]).done(), fw: 12 };
  })();
  pieceByKind.wingpost = (() => {
    const variants = [0, 1].map((variant) => {
      const w = 14,
        h = 30 + variant * 4,
        painter = sprite(w, h);
      for (let y = 2; y < h; y++)
        for (let x = 3; x < 11; x++)
          painter.put(x, y, x < 5 ? DOJO_WOOD[4] : x > 8 ? DOJO_WOOD[1] : (y + x * 3) % 11 === 0 ? DOJO_WOOD[1] : DOJO_WOOD[3]);
      for (let x = 4; x < 10; x++) {
        painter.put(x, 1, DOJO_WOOD[3]);
        painter.put(x, 2, x < 7 ? [214, 180, 130] : DOJO_WOOD[3]);
      }
      painter.rect(3, h - 2, 8, 2, DOJO_WOOD[0]);
      for (const [armY, dir] of [
        [10, -1],
        [10, 1],
        [18, -1],
      ])
        for (let i = 0; i < 3; i++) {
          painter.put(dir < 0 ? 2 - i : 11 + i, armY + (i >> 1), DOJO_WOOD[3]);
          painter.put(dir < 0 ? 2 - i : 11 + i, armY + 1 + (i >> 1), DOJO_WOOD[0]);
        } // (Gemini's training dummies: stub arms)
      return inked(painter, [30, 18, 10]).done();
    });
    return { cv: variants[0], variants, fw: 6 };
  })();
  pieceByKind.cairn = (() => {
    const variants = [0, 1].map((variant) => {
      const w = 24,
        h = 36,
        painter = sprite(w, h);
      let y = h - 1;
      for (let k = 0; k < 3 + variant; k++) {
        const halfWidth = 8 - k * 1.2 + hash(k, variant, 1803) * 2,
          halfHeight = 3.5 + hash(k, variant, 1804) * 1.5,
          cx = 12 + (hash(k, variant, 1805) - 0.5) * 3;
        for (let yy = 0; yy < halfHeight * 2; yy++)
          for (let x = Math.floor(cx - halfWidth); x <= cx + halfWidth; x++) {
            const dx = (x + 0.5 - cx) / halfWidth,
              dy = (yy - halfHeight) / halfHeight;
            if (dx * dx + dy * dy > 1) continue;
            painter.put(x, y - yy, lit(QUARRY_STONE, dx * halfWidth, dy * halfHeight, halfWidth));
          }
        y -= halfHeight * 2 - 2;
      }
      return inked(painter, [34, 32, 30]).done();
    });
    return { cv: variants[0], variants, fw: 14 };
  })();
  pieceByKind.crackrock = (() => {
    const w = 34,
      h = 30,
      painter = sprite(w, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const dx = (x + 0.5 - 17) / 16,
          dy = (y + 0.5 - 16) / 14;
        if (dx * dx + dy * dy > 1) continue;
        let color = lit(QUARRY_STONE, dx * 16, dy * 14, 15);
        if (Math.abs(x - 17 - Math.sin(y * 0.6) * 2) < 0.8 && y > 3) color = QUARRY_STONE[0];
        if (Math.abs(y - 15 - (x - 17) * 0.4) < 0.7 && x > 17) color = QUARRY_STONE[0];
        if (y > 25) color = mix(color, QUARRY_STONE[0], 0.4);
        painter.put(x, y, color);
      }
    return { cv: inked(painter, [34, 32, 30]).done(), fw: 26 };
  })();
  /**
   * Paints a seated figure (monks, the sage) with painter, centred on cx, the bottom of its legs at baseY; robe: 4 tones, dark to
   * light.
   */
  const drawSeatedFigure = (painter, cx, baseY, robe, skin = [206, 150, 108]) => {
    // a figure sitting cross-legged, hands in its lap
    for (let y = baseY - 4; y < baseY; y++)
      for (let x = cx - 8; x <= cx + 8; x++)
        if (((x - cx) / 8.5) ** 2 + ((y - baseY + 2) / 3) ** 2 <= 1) painter.put(x, y, robe[y === baseY - 1 ? 0 : 1]); // the legs
    for (let y = baseY - 14; y < baseY - 3; y++)
      for (let x = cx - 5; x <= cx + 5; x++) {
        const half = 3 + (y - baseY + 14) * 0.25;
        if (Math.abs(x - cx) > half) continue;
        painter.put(x, y, x < cx - 1 ? robe[3] : x > cx + 2 ? robe[1] : robe[2]);
      }
    painter.rect(cx - 2, baseY - 6, 5, 2, skin);
    for (let y = baseY - 21; y < baseY - 14; y++)
      for (let x = cx - 3; x <= cx + 3; x++)
        if (((x - cx) / 3.4) ** 2 + ((y - baseY + 17.5) / 3.6) ** 2 <= 1)
          painter.put(x, y, y < baseY - 18 ? [40, 28, 20] : x < cx ? mix(skin, [255, 230, 200], 0.3) : skin);
    painter.put(cx - 1, baseY - 17, [30, 20, 16]);
    painter.put(cx + 1, baseY - 17, [30, 20, 16]);
  };
  pieceByKind.monkrock = (() => {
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
    ].map((robe, variant) => {
      const w = 40,
        h = 42,
        painter = sprite(w, h);
      for (let y = h - 18; y < h; y++)
        for (let x = 0; x < w; x++) {
          const dx = (x + 0.5 - 20) / 19.5,
            isTop = dx * dx + ((y + 0.5 - (h - 13)) / 5) ** 2 <= 1,
            isSide = Math.abs(dx) <= 0.97 && y >= h - 13 && y < h - 1 - Math.abs(dx) * 3;
          if (!isTop && !isSide) continue;
          painter.put(
            x,
            y,
            isTop
              ? dx < 0
                ? QUARRY_STONE[4]
                : QUARRY_STONE[3]
              : y > h - 4
                ? QUARRY_STONE[0]
                : dx < -0.4
                  ? QUARRY_STONE[3]
                  : dx > 0.5
                    ? QUARRY_STONE[1]
                    : QUARRY_STONE[2],
          );
        } // a low boulder, its top flat
      drawSeatedFigure(painter, 20, h - 13, robe);
      return inked(painter, [30, 30, 30]).done();
    });
    return { cv: variants[0], variants, fw: 30 };
  })();
  pieceByKind.monk = (() => {
    const painter = sprite(22, 24);
    drawSeatedFigure(painter, 11, 23, [
      [44, 50, 70],
      [76, 84, 108],
      [104, 112, 136],
      [140, 148, 170],
    ]);
    return { cv: inked(painter, [30, 30, 30]).done(), fw: 12 };
  })();
  /** A student throwing a punch, 26 x 34 px; giColors: the gi's tones, dark to light. */
  const trainee = (giColors) => {
    const painter = sprite(26, 34),
      skin = [214, 160, 116],
      cx = 12; // a student in a gi, throwing a punch to the right
    for (const [legX, dir] of [
      [cx - 4, -1],
      [cx + 2, 1],
    ])
      for (let y = 22; y < 33; y++)
        painter.rect(legX + dir * Math.floor((y - 22) / 4), y, 4, 1, y > 30 ? [60, 40, 30] : giColors[dir < 0 ? 3 : 1]);
    for (let y = 12; y < 23; y++)
      for (let x = cx - 5; x <= cx + 5; x++)
        painter.put(x, y, y === 19 || y === 20 ? [30, 26, 24] : x < cx - 2 ? giColors[3] : x > cx + 2 ? giColors[1] : giColors[2]); // the jacket, a black belt
    for (let x = cx + 5; x < cx + 13; x++) {
      painter.put(x, 14, giColors[2]);
      painter.put(x, 15, giColors[1]);
    }
    painter.rect(cx + 12, 13, 3, 3, skin);
    painter.rect(cx - 7, 15, 3, 4, giColors[2]); // the punch, the guard
    for (let y = 2; y < 12; y++)
      for (let x = cx - 4; x <= cx + 4; x++)
        if (((x - cx) / 4.4) ** 2 + ((y - 7) / 5.2) ** 2 <= 1)
          painter.put(x, y, y < 6 ? [96, 60, 32] : x > cx ? skin : mix(skin, [255, 230, 200], 0.3));
    painter.put(cx + 2, 8, [30, 20, 16]);
    return { cv: inked(painter, [30, 26, 24]).done(), fw: 12 };
  };
  pieceByKind.trainee = trainee([
    [150, 150, 150],
    [206, 204, 196],
    [236, 234, 226],
    [252, 252, 248],
  ]);
  pieceByKind.traineer = trainee([
    [90, 20, 18],
    [150, 36, 30],
    [190, 56, 42],
    [220, 92, 70],
  ]);
  pieceByKind.brkmaple = (() => {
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
  pieceByKind.brkfir = (() => {
    const variants = [0, 1].map((variant) => {
      const w = 38,
        h = 62 + variant * 6,
        painter = sprite(w, h),
        FIR_GREEN = [
          [10, 38, 26],
          [20, 66, 38],
          [34, 96, 48],
          [56, 126, 58],
          [96, 160, 72],
        ],
        cx = 19; // (a smaller fir for the quarry's lower edge)
      painter.rect(cx - 2, h - 8, 5, 8, WYRM_BARK[1]);
      painter.rect(cx - 2, h - 8, 2, 8, WYRM_BARK[3]);
      for (let k = 0; k < 5; k++) {
        const tierTop = 2 + (k * (h - 14)) / 5.5,
          tierBottom = tierTop + 16 + k * 2,
          half = 5 + k * 3;
        for (let y = Math.floor(tierTop); y < tierBottom; y++) {
          const frac = (y - tierTop) / (tierBottom - tierTop),
            halfWidth = half * frac + 1 + Math.sin(y * 1.7 + k) * 1.2;
          for (let x = Math.round(cx - halfWidth); x <= cx + halfWidth; x++) {
            const across = (x - cx) / Math.max(1, halfWidth);
            painter.put(
              x,
              y,
              frac > 0.88
                ? FIR_GREEN[0]
                : across < -0.4
                  ? FIR_GREEN[3]
                  : across > 0.45
                    ? FIR_GREEN[1]
                    : hash(x, y >> 1, 1860 + variant) < 0.25
                      ? FIR_GREEN[4]
                      : FIR_GREEN[2],
            );
          }
        }
      }
      return inked(painter, [14, 26, 18]).done();
    });
    return { cv: variants[0], variants, fw: 12 };
  })();
  pieceByKind.brkboulder = (() => {
    const w = 30,
      h = 24,
      painter = sprite(w, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const dx = (x + 0.5 - 15) / 14,
          dy = (y + 0.5 - 13) / 11;
        if (dx * dx + dy * dy + (hash(x >> 2, y >> 2, 1863) - 0.5) * 0.2 > 1) continue;
        let color = lit(QUARRY_STONE, dx * 14, dy * 11, 12);
        if (y > h - 5) color = mix(color, [220, 244, 250], 0.5);
        if (hash(x >> 2, y >> 2, 1862) < 0.12 && dy < 0) color = mix(color, [96, 130, 44], 0.5);
        painter.put(x, y, color);
      }
    return { cv: inked(painter, [34, 32, 30]).done(), fw: 22 };
  })();
  pieceByKind.brkred = (() => {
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
  const MIRROR_STONE = [
      [132, 122, 140],
      [184, 176, 188],
      [214, 208, 216],
      [236, 232, 236],
      [252, 250, 250],
    ],
    MIRROR_PURPLE = [
      [46, 26, 84],
      [76, 46, 128],
      [104, 70, 164],
      [134, 100, 196],
      [170, 140, 222],
    ],
    MIRROR_GOLD = [
      [120, 84, 24],
      [184, 136, 44],
      [226, 186, 76],
      [250, 226, 140],
    ];
  pieceByKind.mmtemple = (() => {
    const w = 138,
      h = 122,
      painter = sprite(w, h),
      cx = 70,
      STAINED_GLASS = [
        [70, 40, 120],
        [150, 90, 210],
        [210, 160, 250],
        [250, 220, 255],
      ],
      FLOOR = [
        [150, 142, 156],
        [196, 190, 200],
        [222, 218, 226],
      ];
    // (Gemini's observatory: an octagonal stone platform, open colonnades under two purple hipped wings, a round front drum with stained glass, a ribbed purple dome, gold armillary spires)
    for (let y = 92; y < 120; y++) {
      const platformY = y - 92,
        cut = Math.max(0, 10 - platformY) * 0.9 + Math.max(0, platformY - 22) * 1.2;
      for (let x = Math.round(2 + cut); x <= w - 3 - cut; x++)
        painter.put(
          x,
          y,
          y >= 106
            ? y === 106
              ? MIRROR_STONE[4]
              : y === 119
                ? MIRROR_STONE[0]
                : (x + (y >> 2) * 7) % 16 === 0
                  ? MIRROR_STONE[1]
                  : y < 110
                    ? MIRROR_STONE[3]
                    : MIRROR_STONE[2]
            : y === 92
              ? MIRROR_STONE[3]
              : hash(x >> 3, y >> 2, 1925) < 0.3
                ? FLOOR[1]
                : FLOOR[2],
        );
    } // the octagonal platform, its stone front face (blind round 7: a plinth)
    for (let y = 70; y < 96; y++)
      for (let x = 4; x < w - 4; x++)
        if (x < 34 || x > 105) painter.put(x, y, y < 76 ? [86, 66, 120] : mix([112, 92, 150], [176, 164, 204], (y - 76) / 20)); // the shade inside the colonnades
    for (const columnX of [6, 21, 113, 128]) {
      painter.rect(columnX - 2, 69, 7, 3, MIRROR_STONE[4]);
      painter.rect(columnX - 1, 72, 5, 21, MIRROR_STONE[3]);
      painter.rect(columnX - 1, 72, 1, 21, MIRROR_STONE[4]);
      painter.rect(columnX + 3, 72, 1, 21, MIRROR_STONE[1]);
      painter.rect(columnX - 2, 92, 7, 3, MIRROR_STONE[2]);
    } // the columns
    for (const dir of [-1, 1]) {
      for (let y = 44; y < 72; y++) {
        const frac = (y - 44) / 28,
          outerX = dir < 0 ? 2 : w - 3,
          innerX = dir < 0 ? 46 : w - 47,
          inset = 10 - frac * 10,
          x0 = dir < 0 ? Math.round(outerX + inset) : innerX,
          x1 = dir < 0 ? innerX : Math.round(outerX - inset),
          row = Math.floor((y - 44) / 5);
        for (let x = x0; x <= x1; x++) {
          const wingX = x - x0,
            courseY = (y - 44) % 5;
          painter.put(
            x,
            y,
            y >= 69
              ? MIRROR_PURPLE[0]
              : y >= 67
                ? MIRROR_PURPLE[2]
                : courseY === 4
                  ? MIRROR_PURPLE[1]
                  : (wingX + (row & 1) * 3) % 7 === 0
                    ? MIRROR_PURPLE[1]
                    : wingX < 2 && dir < 0
                      ? MIRROR_PURPLE[4]
                      : y < 47
                        ? MIRROR_PURPLE[4]
                        : MIRROR_PURPLE[3],
          );
        }
      }
      for (let i = 0; i < 6; i++) {
        painter.put(dir < 0 ? 1 - i * 0.5 : w - 2 + i * 0.5, 69 - i, MIRROR_PURPLE[4]);
        painter.put(dir < 0 ? 2 - i * 0.5 : w - 3 + i * 0.5, 70 - i, MIRROR_PURPLE[1]);
      } // (the eaves curl up at the corners)
      const spireX = dir < 0 ? 13 : w - 14;
      for (let y = 6; y < 40; y++) painter.rect(spireX, y, 2, 1, MIRROR_GOLD[y < 12 ? 3 : 2]);
      for (let y = 30; y < 40; y++) {
        const halfWidth = (y - 30) * 0.35 + 1;
        for (let x = Math.round(spireX - halfWidth); x <= spireX + 1 + halfWidth; x++)
          painter.put(x, y, x <= spireX ? MIRROR_GOLD[3] : MIRROR_GOLD[1]);
      }
      for (let angle = 0; angle < TAU; angle += 0.08)
        painter.put(spireX + 1 + Math.cos(angle) * 9, 20 + Math.sin(angle) * 4, MIRROR_GOLD[Math.sin(angle) < 0 ? 3 : 1]);
    } // the gold spires and their rings
    // the dome: purple tiles, white ribs, a white rim ring round its foot, a lantern and the gold armillary on top
    for (let y = 16; y < 68; y++)
      for (let x = cx - 34; x <= cx + 34; x++) {
        const dx = (x + 0.5 - cx) / 33,
          dy = (y + 0.5 - 66) / 50;
        if (dx * dx + dy * dy > 1 || dy > 0) continue;
        const ringRadius = Math.sqrt(Math.max(0.0001, 1 - dy * dy)),
          longitude = Math.asin(Math.max(-1, Math.min(1, dx / ringRadius))),
          isRib = Math.abs(Math.sin(longitude * 2.4)) < 0.1 && Math.abs(longitude) < 1.3 && Math.abs(longitude) > 0.3,
          row = Math.floor((y - 16) / 5);
        painter.put(
          x,
          y,
          isRib
            ? dx < 0
              ? MIRROR_STONE[4]
              : MIRROR_STONE[2]
            : (y - 16) % 5 === 4
              ? MIRROR_PURPLE[1]
              : (Math.round(longitude * 18) + row) % 2 === 0 && x % 3 === 0
                ? MIRROR_PURPLE[2]
                : dx < -0.45
                  ? MIRROR_PURPLE[4]
                  : dx > 0.5
                    ? MIRROR_PURPLE[1]
                    : dy < -0.85
                      ? MIRROR_PURPLE[4]
                      : MIRROR_PURPLE[3],
        );
      }
    for (let y = 16; y < 66; y++)
      for (let x = cx - 35; x <= cx + 35; x++) {
        const distance = ((x + 0.5 - cx) / 33) ** 2 + ((y + 0.5 - 66) / 50) ** 2;
        if (distance > 1 && distance < 1.09 && y < 64) painter.put(x, y, MIRROR_PURPLE[0]);
      } // (a dark line round the dome, apart from the wings)
    for (let y = 58; y < 76; y++)
      for (let x = cx - 38; x <= cx + 38; x++) {
        const distance = ((x + 0.5 - cx) / 38) ** 2 + ((y + 0.5 - 66) / 9) ** 2,
          innerDistance = ((x + 0.5 - cx) / 31) ** 2 + ((y + 0.5 - 64) / 6) ** 2;
        if (distance > 1 || (innerDistance < 1 && y < 66)) continue;
        painter.put(x, y, y < 64 ? MIRROR_STONE[4] : y > 72 ? MIRROR_STONE[1] : MIRROR_STONE[3]);
      } // the rim
    painter.rect(cx - 6, 10, 13, 8, MIRROR_STONE[3]);
    painter.rect(cx - 6, 10, 3, 8, MIRROR_STONE[4]);
    painter.rect(cx + 4, 10, 3, 8, MIRROR_STONE[1]);
    painter.rect(cx - 7, 9, 15, 2, MIRROR_STONE[4]);
    painter.rect(cx - 1, 0, 3, 10, MIRROR_GOLD[2]);
    for (let angle = 0; angle < TAU; angle += 0.06) {
      painter.put(cx + Math.cos(angle) * 9, 5 + Math.sin(angle) * 3, MIRROR_GOLD[Math.sin(angle) < 0 ? 3 : 1]);
      painter.put(cx + 1 + Math.cos(angle) * 3.5, 5 + Math.sin(angle) * 6, MIRROR_GOLD[2]);
    }
    // the round front drum: white stone, columns, three arched windows of violet glass with a gold-ringed rosette
    for (let y = 72; y < 120; y++)
      for (let x = cx - 38; x <= cx + 38; x++) {
        const dx = (x + 0.5 - cx) / 38,
          bottomY = 104 + Math.sqrt(Math.max(0, 1 - dx * dx)) * 6;
        if (y > bottomY) continue;
        const shade = dx < -0.55 ? 4 : dx < 0.1 ? 3 : dx < 0.6 ? 2 : 1;
        painter.put(
          x,
          y,
          y > bottomY - 4
            ? y > bottomY - 1
              ? MIRROR_STONE[0]
              : MIRROR_STONE[shade - 1 < 1 ? 1 : shade - 1]
            : y < 78
              ? y < 74
                ? MIRROR_STONE[4]
                : MIRROR_STONE[2]
              : MIRROR_STONE[shade],
        );
      }
    for (const offset of [-33, -18, 18, 33]) {
      const columnX = cx + offset;
      painter.rect(columnX - 2, 78, 5, 26, MIRROR_STONE[4]);
      painter.rect(columnX + 2, 78, 1, 26, MIRROR_STONE[1]);
      painter.rect(columnX - 3, 101, 7, 3, MIRROR_STONE[3]);
    }
    for (const [windowOffset, halfWidth] of [
      [-26, 4],
      [0, 8],
      [26, 4],
    ])
      for (let y = 80; y < 102; y++)
        for (let x = cx + windowOffset - halfWidth; x <= cx + windowOffset + halfWidth; x++) {
          const fromTop = y - 80,
            fromMiddle = Math.abs(x + 0.5 - cx - windowOffset);
          if (fromTop < halfWidth && fromMiddle * fromMiddle + (halfWidth - fromTop) ** 2 > halfWidth * halfWidth) continue;
          const isEdge =
            fromMiddle > halfWidth - 1 ||
            (fromTop < halfWidth && fromMiddle * fromMiddle + (halfWidth - fromTop) ** 2 > (halfWidth - 1.2) ** 2) ||
            y === 101;
          painter.put(
            x,
            y,
            isEdge
              ? MIRROR_STONE[0]
              : fromMiddle < 0.6 || (y - 80) % 7 === 0
                ? MIRROR_PURPLE[0]
                : y < 86
                  ? STAINED_GLASS[2]
                  : (x + y) % 6 === 0
                    ? STAINED_GLASS[3]
                    : STAINED_GLASS[1],
          );
        }
    for (let angle = 0; angle < TAU; angle += 0.05) {
      const petalRadius = 4.5 * Math.abs(Math.cos(angle * 3));
      painter.put(cx + Math.cos(angle) * petalRadius, 92 + Math.sin(angle) * petalRadius, MIRROR_GOLD[2]);
    }
    painter.put(cx, 92, MIRROR_GOLD[3]); // (a gold six-petal rosette)
    for (let k = 0; k < 4; k++) painter.rect(cx - 11 + k, 108 + k * 3, 23 - k * 2, 3, k % 2 ? MIRROR_STONE[2] : MIRROR_STONE[4]); // the steps from the door down the platform
    return { cv: inked(painter, [44, 28, 70]).done(), fw: 126 };
  })();
  /** Two variants (canvases) of a Mirrormere birch, 74 x 96 px; leafColors: the crown's 5 tones, dark to light. */
  const mmTree = (leafColors, seed) =>
    [0, 1].map((variant) => {
      const w = 74,
        h = 96,
        painter = sprite(w, h),
        cx = 37,
        BIRCH_BARK = [
          [70, 64, 80],
          [170, 164, 176],
          [218, 214, 222],
          [244, 242, 246],
        ]; // (a white birch trunk, dark marks across it, a big round crown)
      for (let y = 50; y < h - 2; y++) {
        const half = 4 + Math.max(0, (y - (h - 12)) * 0.7);
        for (let x = Math.round(cx - half); x <= cx + half; x++)
          painter.put(
            x,
            y,
            hash(x >> 1, y >> 1, seed + 9) < 0.12 || (y + (x >> 2)) % 9 === 0
              ? BIRCH_BARK[0]
              : x < cx - half + 2
                ? BIRCH_BARK[3]
                : x > cx + half - 2
                  ? BIRCH_BARK[1]
                  : BIRCH_BARK[2],
          );
      }
      for (const [limbX, limbY, angle] of [
        [cx - 2, 60, 2.4],
        [cx + 2, 56, 0.7],
      ])
        for (let i = 0; i < 12; i++)
          painter.rect(limbX + Math.cos(angle) * i, limbY - Math.sin(angle) * i, 3, 2, BIRCH_BARK[i < 6 ? 2 : 1]); // two limbs into the crown
      const clumps = [];
      for (let k = 0; k < 40; k++) {
        const angle = hash(k, variant, seed) * TAU,
          reach = Math.sqrt(hash(k, variant, seed + 4)) * 23;
        clumps.push([cx + Math.cos(angle) * reach * 1.1, 32 + Math.sin(angle) * reach * 0.8, 8 + hash(k, variant, seed + 5) * 4]);
      }
      clumps.sort((a, b) => a[1] - b[1]);
      for (const [clumpX, clumpY, radius] of clumps)
        for (let y = -radius; y <= radius; y++)
          for (let x = -radius; x <= radius; x++) {
            const distance =
              (x * x + y * y) / (radius * radius) + (hash(Math.round(clumpX + x), Math.round(clumpY + y) >> 1, seed + 1) - 0.5) * 0.35;
            if (distance > 1) continue;
            const light =
              0.55 - ((x * 0.5 + y * 0.8) / radius) * 0.6 - ((clumpX - cx) * 0.4 + (clumpY - 34) * 0.6) / 50 - (distance > 0.8 ? 0.35 : 0);
            painter.put(clumpX + x, clumpY + y, leafColors[light > 0.8 ? 4 : light > 0.5 ? 3 : light > 0.2 ? 2 : light > -0.15 ? 1 : 0]);
          }
      for (let i = 0; i < 60; i++) {
        const x = 8 + hash(i, variant, seed + 2) * 58,
          y = 8 + hash(i, variant, seed + 3) * 44;
        if (painter.has(x, y) && painter.has(x, y + 2)) {
          painter.put(x, y, leafColors[4]);
          painter.put(x + 1, y, leafColors[3]);
          painter.put(x, y + 1, leafColors[1]);
        }
      } // (leaf clusters)
      return inked(painter, [36, 20, 52]).done();
    });
  for (const [kind, leafColors, seed] of [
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
    const variants = mmTree(leafColors, seed);
    pieceByKind[kind] = { cv: variants[0], variants, fw: 18 };
  } // (rose, lilac, indigo, magenta crowns)
  pieceByKind.mmcrystal = (() => {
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
    ].map((crystalColors, variant) => {
      const w = 30,
        h = 36,
        painter = sprite(w, h);
      // a crystal shard rising from baseX at the bottom: length px tall, leaning lean px per row, at most maxHalf px either side,
      // pointed at the top
      const drawShard = (baseX, length, lean, maxHalf) => {
        for (let i = 0; i < length; i++) {
          const y = h - 3 - i,
            centerX = baseX + lean * i,
            halfWidth = i > length - maxHalf * 2 ? (length - i) / 2 : maxHalf;
          for (let x = Math.round(centerX - halfWidth); x <= centerX + halfWidth; x++) {
            const across = (x - centerX) / Math.max(1, halfWidth);
            painter.put(
              x,
              y,
              across < -0.35 ? crystalColors[4] : across < 0.1 ? crystalColors[3] : across < 0.6 ? crystalColors[2] : crystalColors[1],
            );
          }
        }
      };
      drawShard(9, 15 + variant * 3, -0.3, 3);
      drawShard(21, 17, 0.28, 3);
      drawShard(15, 27 - variant * 4, 0.02, 4);
      drawShard(12, 9, -0.6, 2);
      drawShard(19, 8, 0.6, 2);
      for (let k = 0; k < 6; k++) {
        const x = 8 + hash(k, variant, 1931) * 14,
          y = h - 6 - hash(k, variant, 1932) * 18;
        if (painter.has(x, y)) painter.put(x, y, crystalColors[4]);
      } // (facets catching the light)
      return inked(painter, crystalColors[0]).done();
    });
    return { cv: variants[0], variants, fw: 16 };
  })();
  pieceByKind.mmlamp = (() => {
    const w = 20,
      h = 56,
      painter = sprite(w, h),
      LAMP_IRON = [
        [40, 36, 52],
        [76, 70, 92],
        [112, 106, 130],
      ];
    painter.rect(6, h - 5, 9, 4, LAMP_IRON[1]);
    painter.rect(6, h - 5, 9, 1, LAMP_IRON[2]);
    painter.rect(9, 10, 3, h - 14, LAMP_IRON[1]);
    painter.rect(9, 10, 1, h - 14, LAMP_IRON[2]);
    painter.rect(11, 10, 1, h - 14, LAMP_IRON[0]); // (blind round 3: dark iron posts)
    painter.rect(9, 8, 10, 2, LAMP_IRON[1]);
    for (let i = 0; i < 4; i++) painter.put(18 - i, 6 + i * 0.5, LAMP_IRON[2]);
    painter.rect(16, 10, 1, 3, LAMP_IRON[0]); // the arm, the hook
    for (let y = 13; y < 30; y++) {
      const halfWidth = y < 20 ? (y - 13) * 0.55 : (30 - y) * 0.4;
      for (let x = Math.round(16.5 - halfWidth); x <= 16.5 + halfWidth; x++)
        painter.put(x, y, x < 16 ? [255, 210, 250] : x === 16 ? [238, 140, 236] : [190, 80, 200]);
    }
    return { cv: inked(painter, [60, 40, 80]).done(), fw: 8 };
  })();
  pieceByKind.mmsage = (() => {
    const w = 40,
      h = 40,
      painter = sprite(w, h);
    for (let y = h - 14; y < h - 2; y++)
      for (let x = 3; x < w - 3; x++)
        painter.put(
          x,
          y,
          y === h - 14
            ? MIRROR_STONE[4]
            : y < h - 10
              ? MIRROR_STONE[3]
              : y === h - 3
                ? MIRROR_STONE[0]
                : x < 6
                  ? MIRROR_STONE[3]
                  : x > w - 7
                    ? MIRROR_STONE[1]
                    : MIRROR_STONE[2],
        ); // the white plinth
    drawSeatedFigure(
      painter,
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
    painter.rect(17, h - 23, 7, 3, [236, 236, 240]); // (a white beard)
    return { cv: inked(painter, [40, 30, 60]).done(), fw: 30 };
  })();
  /** A white stone planter of flowers, w px wide. */
  const planter = (w) => {
    const h = 26,
      painter = sprite(w, h),
      FLOWERS = [
        [150, 90, 220],
        [100, 150, 240],
        [230, 140, 220],
        [120, 200, 240],
      ];
    for (let y = 12; y < h - 2; y++)
      for (let x = 1; x < w - 1; x++)
        painter.put(
          x,
          y,
          y === 12
            ? MIRROR_STONE[4]
            : y === h - 3
              ? MIRROR_STONE[0]
              : x < 3
                ? MIRROR_STONE[3]
                : x > w - 4
                  ? MIRROR_STONE[1]
                  : x % 9 === 0
                    ? MIRROR_STONE[1]
                    : MIRROR_STONE[2],
        );
    for (let k = 0; k < w * 1.2; k++) {
      const x = 3 + hash(k, w, 1970) * (w - 6),
        y = 3 + hash(k, w, 1971) * 9;
      painter.rect(
        x,
        y,
        2,
        2,
        hash(k, 2, 1972) < 0.4 ? [40, 100, 70] : hash(k, 2, 1972) < 0.55 ? [80, 150, 90] : FLOWERS[Math.floor(hash(k, 3, 1973) * 4)],
      );
      painter.put(x, y, [250, 240, 250]);
    }
    return { cv: inked(painter, [44, 36, 60]).done(), fw: w - 6 };
  };
  pieceByKind.mmplanter = planter(34);
  pieceByKind.mmpot = (() => {
    const w = 18,
      h = 26,
      painter = sprite(w, h);
    for (let y = 12; y < h - 2; y++) {
      const halfWidth = 7 - (y - 12) * 0.2;
      for (let x = Math.round(9 - halfWidth); x <= 9 + halfWidth; x++)
        painter.put(x, y, y === 12 ? MIRROR_STONE[4] : x < 6 ? MIRROR_STONE[3] : x > 12 ? MIRROR_STONE[1] : MIRROR_STONE[2]);
    }
    for (let k = 0; k < 16; k++) {
      const x = 3 + hash(k, 1, 1974) * 12,
        y = 2 + hash(k, 2, 1974) * 10;
      painter.rect(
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
    return { cv: inked(painter, [44, 36, 60]).done(), fw: 12 };
  })();
  pieceByKind.mmdesk = (() => {
    const w = 32,
      h = 28,
      painter = sprite(w, h),
      DESK_WOOD = [
        [70, 46, 34],
        [130, 92, 66],
        [176, 134, 98],
        [208, 170, 128],
      ];
    painter.rect(1, 9, 30, 5, DESK_WOOD[3]);
    painter.rect(1, 13, 30, 2, DESK_WOOD[1]);
    for (const legX of [3, 26]) {
      painter.rect(legX, 15, 3, 11, DESK_WOOD[1]);
      painter.rect(legX, 15, 1, 11, DESK_WOOD[2]);
    }
    painter.rect(3, 18, 26, 2, DESK_WOOD[1]);
    painter.rect(5, 3, 8, 7, [80, 70, 120]);
    painter.rect(5, 3, 8, 1, [140, 130, 190]);
    painter.rect(6, 5, 7, 2, [236, 230, 210]); // a stack of books
    painter.rect(16, 6, 11, 4, [246, 242, 226]);
    painter.rect(21, 6, 1, 4, [180, 170, 150]);
    for (let k = 0; k < 4; k++) painter.rect(17 + k * 2 + (k > 1 ? 1 : 0), 7, 1, 1, [120, 110, 100]); // an open book
    painter.rect(28, 4, 3, 6, [206, 190, 90]);
    painter.put(29, 3, [240, 230, 140]); // a little brass bell
    return { cv: inked(painter, [44, 30, 26]).done(), fw: 26 };
  })();
  pieceByKind.mmtopiary = (() => {
    const w = 20,
      h = 34,
      painter = sprite(w, h),
      TOPIARY_GREEN = [
        [24, 70, 40],
        [44, 110, 56],
        [74, 146, 70],
        [120, 186, 96],
        [170, 220, 140],
      ];
    painter.rect(5, h - 8, 10, 6, MIRROR_STONE[2]);
    painter.rect(5, h - 8, 10, 1, MIRROR_STONE[4]);
    for (let y = 1; y < h - 8; y++)
      for (let x = 1; x < w - 1; x++) {
        const dx = (x - 10) / 8,
          dy = (y - 14) / 13;
        if (dx * dx + dy * dy > 1) continue;
        painter.put(x, y, lit(TOPIARY_GREEN, dx * 8, dy * 13, 9, (hash(x >> 1, y >> 1, 1975) - 0.5) * 0.4));
      }
    return { cv: inked(painter, [20, 40, 30]).done(), fw: 12 };
  })();
  pieceByKind.mmbench = (() => {
    const w = 32,
      h = 24,
      painter = sprite(w, h);
    painter.rect(1, 6, 30, 5, MIRROR_STONE[3]);
    painter.rect(1, 6, 30, 1, MIRROR_STONE[4]);
    painter.rect(1, 13, 30, 4, MIRROR_STONE[2]);
    painter.rect(1, 13, 30, 1, MIRROR_STONE[4]);
    painter.rect(1, 16, 30, 1, MIRROR_STONE[1]);
    for (const legX of [3, 26]) {
      painter.rect(legX, 11, 3, 11, MIRROR_STONE[1]);
      painter.rect(legX, 11, 1, 11, MIRROR_STONE[3]);
    }
    return { cv: inked(painter, [70, 60, 90]).done(), fw: 26 };
  })();
  pieceByKind.mmurn = (() => {
    const w = 16,
      h = 24,
      painter = sprite(w, h);
    for (let y = 2; y < h - 2; y++) {
      const frac = (y - 2) / (h - 4),
        halfWidth = y < 5 ? 5 : 3 + Math.sin(frac * Math.PI) * 4;
      for (let x = Math.round(8 - halfWidth); x <= 8 + halfWidth; x++)
        painter.put(x, y, x < 6 ? MIRROR_STONE[4] : x > 10 ? MIRROR_STONE[1] : MIRROR_STONE[3]);
    }
    return { cv: inked(painter, [70, 60, 90]).done(), fw: 10 };
  })();
  pieceByKind.mmplaque = (() => {
    const w = 32,
      h = 24,
      painter = sprite(w, h);
    painter.rect(1, 6, 30, 12, MIRROR_STONE[3]);
    painter.rect(1, 6, 30, 2, MIRROR_STONE[4]);
    painter.rect(1, 17, 30, 2, MIRROR_STONE[1]);
    for (const legX of [3, 26]) painter.rect(legX, 19, 3, 4, MIRROR_STONE[1]);
    for (let k = 0; k < 9; k++) painter.rect(5 + k * 2.6, 11, 2, 2, MIRROR_STONE[0]);
    return { cv: inked(painter, [70, 60, 90]).done(), fw: 26 };
  })();
  pieceByKind.mmobelisk = (() => {
    const w = 28,
      h = 52,
      painter = sprite(w, h),
      OBELISK_CRYSTAL = [
        [70, 50, 130],
        [150, 120, 210],
        [196, 176, 240],
        [236, 226, 255],
      ];
    for (let y = h - 12; y < h - 2; y++)
      for (let x = 0; x < w; x++) {
        const dx = (x + 0.5 - 14) / 13.5,
          dy = (y + 0.5 - (h - 7)) / 5;
        const distance = dx * dx + dy * dy;
        if (distance > 1) continue;
        painter.put(x, y, distance > 0.45 ? (dy < 0 ? MIRROR_STONE[4] : MIRROR_STONE[1]) : dy < 0 ? [130, 120, 150] : MIRROR_STONE[2]);
      } // the stone ring
    for (let y = 2; y < h - 14; y++) {
      const halfWidth = y < 14 ? (y - 2) * 0.5 : Math.max(0, 6 - (y - 14) * 0.25);
      for (let x = Math.round(14 - halfWidth); x <= 14 + halfWidth; x++) {
        const across = (x - 14) / Math.max(1, halfWidth);
        painter.put(x, y, across < -0.4 ? OBELISK_CRYSTAL[3] : across < 0.15 ? OBELISK_CRYSTAL[2] : OBELISK_CRYSTAL[1]);
      }
    } // (blind round 2: a crystal shard pointed at both ends, floating over the ring)
    return { cv: inked(painter, OBELISK_CRYSTAL[0]).done(), fw: 16 };
  })();
  pieceByKind.mmrock = (() => {
    const variants = [0, 1].map((variant) => {
      const w = 30,
        h = 40,
        painter = sprite(w, h),
        MOSSY_ROCK = [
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
          if (
            dx * dx +
              dy * dy +
              (hash(x >> 2, y >> 2, 1980 + variant) - 0.5) * 0.6 +
              Math.abs(Math.sin(Math.atan2(dy, dx) * 3 + variant)) * 0.18 >
            1
          )
            continue;
          let color = lit(MOSSY_ROCK, dx * 11, dy * 12.5, 11, (hash(x >> 1, y >> 1, 1983) - 0.5) * 0.5);
          if ((x + y * 2 + variant * 3) % 9 === 0 && dy > -0.4) color = MOSSY_ROCK[0];
          if (dy < 0.45 && smooth(x, y, 4, 1981 + variant) > 0.3)
            color = mix(color, smooth(x, y, 2, 1982) > 0.5 ? [140, 190, 90] : [90, 140, 70], 0.8);
          painter.put(x, y, color);
        } // (blind round 2: rough mossy boulders, cracks, moss in clumps)
      return inked(painter, [40, 40, 56]).done();
    });
    return { cv: variants[0], variants, fw: 18 };
  })();
  pieceByKind.mmscope = (() => {
    const w = 26,
      h = 32,
      painter = sprite(w, h);
    for (const legX of [7, 13, 19])
      for (let i = 0; i <= 16; i++) {
        const frac = i / 16;
        painter.put(13 + (legX - 13) * frac, 14 + 15 * frac, [150, 110, 50]);
        painter.put(14 + (legX - 13) * frac, 14 + 15 * frac, [100, 70, 30]);
      } // the tripod
    for (let i = 0; i < 18; i++) {
      const x = 4 + i,
        y = 13 - i * 0.45;
      painter.rect(x, y, 2, 4, i < 3 ? [90, 70, 40] : [226, 186, 90]);
      painter.put(x, y, [252, 230, 150]);
    } // the brass tube
    return { cv: inked(painter, [50, 36, 20]).done(), fw: 10 };
  })();
  pieceByKind.mmlily = (() => {
    const variants = [0, 1].map((variant) => {
      const painter = sprite(16, 12);
      for (let y = 0; y < 12; y++)
        for (let x = 0; x < 16; x++) {
          const distance = ((x + 0.5 - 8) / 6.5) ** 2 + ((y + 0.5 - 7) / 4) ** 2,
            isNotch = x > 8 && Math.abs(y + 0.5 - 7 - (x - 8) * 0.25) < 0.8;
          if (distance > 1 || isNotch) continue;
          painter.put(x, y, distance > 0.7 ? [40, 110, 70] : y < 6 ? [120, 200, 110] : [80, 160, 90]);
        }
      if (variant) {
        for (const [px, py] of [
          [7, 3],
          [9, 3],
          [8, 2],
          [6, 4],
          [10, 4],
        ])
          painter.put(px, py, [250, 160, 220]);
        painter.put(8, 4, [255, 230, 150]);
      }
      return painter.done();
    });
    return { cv: variants[0], variants, flat: true };
  })();
  pieceByKind.glstones = (() => {
    const variants = [0, 1, 2].map((variant) => {
      const painter = sprite(18, 16);
      for (let k = 0; k < 2; k++) {
        const cx = 4 + hash(k, variant, 2130) * 10,
          cy = 4 + hash(k, variant, 2131) * 8,
          rx = 3.5 + hash(k, variant, 2132) * 2.5,
          ry = rx * 0.6; // (Glimmer Glade, blind round 4: flat grey stepping stones)
        for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++)
          for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
            const distance = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2;
            if (distance > 1.25) continue;
            painter.put(x, y, distance > 1 ? [92, 110, 76] : y < cy - ry * 0.3 ? [206, 206, 196] : [172, 172, 164]);
          }
      }
      return painter.done();
    });
    return { cv: variants[0], variants, flat: true };
  })();
  pieceByKind.mmstones = (() => {
    const variants = [0, 1, 2].map((variant) => {
      const painter = sprite(18, 16);
      for (let k = 0; k < 3; k++) {
        const cx = 3 + hash(k, variant, 1985) * 12,
          cy = 3 + hash(k, variant, 1986) * 10,
          rx = 3 + hash(k, variant, 1987) * 2.5,
          ry = rx * 0.6;
        for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++)
          for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
            const distance = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2;
            if (distance > 1.25) continue;
            painter.put(x, y, distance > 1 ? [170, 150, 190] : y < cy - ry * 0.3 ? [252, 248, 240] : [232, 224, 214]);
          }
      }
      return painter.done();
    });
    return { cv: variants[0], variants, flat: true };
  })();
  // ---- Glimmer Glade (Gemini's blind Fairy design, 2026-11-28): half-timbered cottages under scalloped lilac and rose roofs, cherry,
  // lilac and green trees, a white fountain with a glowing orb, giant spotted toadstools, green crystals, wooden benches and planters, a
  // vine trellis and a pergola with lanterns, a string of fairy lights, flower clumps of lupins and daisies, round green bushes
  const GLADE_BARK = [
      [54, 32, 20],
      [92, 58, 34],
      [124, 84, 50],
      [156, 112, 70],
    ],
    GLADE_WOOD = [
      [60, 36, 20],
      [108, 68, 36],
      [148, 98, 54],
      [184, 132, 80],
      [214, 170, 112],
    ];
  /**
   * Two variants (canvases) of a Glimmer Glade tree, w x h px: a crown of fluffy clumps (leafColors: 5 tones, dark to light) with
   * blossom specks; with hasTrunk false it is a round bush.
   */
  const glTree = (leafColors, seed, w = 100, h = 86, hasTrunk = true) =>
    [0, 1].map((variant) => {
      const painter = sprite(w, h),
        cx = w / 2,
        crownY = hasTrunk ? 34 : h * 0.5;
      if (hasTrunk) {
        for (let y = 46; y < h - 2; y++) {
          const half = 4 + Math.max(0, (y - (h - 12)) * 0.8),
            trunkX = cx + Math.round(Math.sin((y - 46) / 8 + variant * 2) * 2);
          for (let x = Math.round(trunkX - half); x <= trunkX + half; x++)
            painter.put(
              x,
              y,
              x < trunkX - half + 2
                ? GLADE_BARK[3]
                : x > trunkX + half - 2
                  ? GLADE_BARK[0]
                  : hash(x, y >> 2, seed + 7) < 0.18
                    ? GLADE_BARK[1]
                    : GLADE_BARK[2],
            );
        }
        for (const [angle, length] of [
          [2.3 + variant * 0.2, 18],
          [0.8 - variant * 0.2, 16],
          [1.6, 12],
        ])
          for (let i = 0; i < length; i++)
            painter.rect(cx + Math.cos(angle) * i - 1, 52 - Math.sin(angle) * i, 3, 2, GLADE_BARK[i < 8 ? 2 : 1]);
      } // (the limbs spreading into the crown)
      const clumps = [];
      for (let k = 0; k < 46; k++) {
        const angle = hash(k, variant, seed) * TAU,
          reach = Math.sqrt(hash(k, variant, seed + 4));
        clumps.push([
          cx + Math.cos(angle) * reach * w * 0.33,
          crownY + Math.sin(angle) * reach * (hasTrunk ? 19 : h * 0.24),
          8 + hash(k, variant, seed + 5) * 5,
        ]);
      }
      clumps.sort((a, b) => a[1] - b[1]); // (fluffy clumps, each lit from the top left)
      for (const [clumpX, clumpY, radius] of clumps)
        for (let y = -radius; y <= radius; y++)
          for (let x = -radius; x <= radius; x++) {
            const distance =
              (x * x + y * y) / (radius * radius) + (hash(Math.round(clumpX + x), Math.round(clumpY + y) >> 1, seed + 1) - 0.5) * 0.4;
            if (distance > 1) continue;
            const light =
              0.5 -
              ((x * 0.5 + y * 0.8) / radius) * 0.6 -
              ((clumpX - cx) * 0.4 + (clumpY - crownY) * 0.9) / (w * 0.5) -
              (distance > 0.8 ? 0.4 : 0);
            /* (blind round 1: deeper shade low in the crown) */ painter.put(
              clumpX + x,
              clumpY + y,
              leafColors[light > 0.8 ? 4 : light > 0.5 ? 3 : light > 0.2 ? 2 : light > -0.15 ? 1 : 0],
            );
          }
      for (let i = 0; i < 90; i++) {
        const x = 6 + hash(i, variant, seed + 2) * (w - 12),
          y = 4 + hash(i, variant, seed + 3) * (hasTrunk ? 60 : h - 8);
        if (painter.has(x, y) && painter.has(x, y + 2)) {
          painter.put(x, y, leafColors[4]);
          painter.put(x + 1, y, leafColors[3]);
          painter.put(x, y + 1, leafColors[1]);
        }
      } // (blossom specks)
      return inked(
        painter,
        leafColors[0].map((channel) => channel * 0.55),
      ).done();
    });
  for (const [kind, leafColors, seed, w, h, hasTrunk] of [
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
    const variants = glTree(leafColors, seed, w, h, hasTrunk);
    pieceByKind[kind] = { cv: variants[0], variants, fw: hasTrunk ? 18 : 60 };
  }
  /**
   * A Glimmer Glade cottage, 116 x 104 px. roofColors: the roof's 5 tones; chimneySide: -1 left, 1 right, 0 none; side: the side
   * wall seen on the right (1), on the left (-1) or not at all (0).
   */
  const glCottage = (roofColors, chimneySide, side) => {
    const w = 116,
      h = 104,
      painter = sprite(w, h),
      WALL_PLASTER = [
        [196, 176, 150],
        [232, 218, 196],
        [246, 236, 218],
        [252, 246, 234],
      ],
      TIMBER = [
        [70, 42, 22],
        [118, 74, 40],
        [152, 102, 58],
      ];
    // (blind round 1: three-quarter view: the front wall, and a side wall going back on one side, its foot rising away; scalloped shingles)
    const wallTop = h - 46,
      base = h - 5,
      frontLeft = side < 0 ? 32 : 14,
      frontRight = side > 0 ? w - 32 : w - 14,
      sideLeft = side > 0 ? frontRight : 14,
      sideRight = side > 0 ? w - 14 : frontLeft,
      gableX = Math.round((frontLeft + frontRight) / 2) + 4;
    const lift = (x) => (side > 0 ? (x - sideLeft) * 0.6 : side < 0 ? (sideRight - x) * 0.6 : 0),
      isSideWall = (x) => side && x >= sideLeft && x < sideRight;
    for (let x = 13; x < w - 13; x++) {
      const rise = isSideWall(x) ? lift(x) : 0;
      for (let y = base; y < h - 2; y++) painter.put(x, Math.round(y - rise), y === base ? TIMBER[2] : TIMBER[0]);
    } // (blind round 6: a dark wooden sill, no stone plinth)
    for (let x = 14; x < w - 14; x++) {
      const isSide = isSideWall(x),
        rise = isSide ? lift(x) : 0;
      for (let y = Math.round(wallTop - rise); y < Math.round(base - rise); y++)
        painter.put(
          x,
          y,
          isSide
            ? x === sideLeft || x === sideRight - 1
              ? TIMBER[1]
              : mix(WALL_PLASTER[(y + x) % 13 === 0 ? 0 : 1], [150, 120, 110], 0.35)
            : x < frontLeft + 4
              ? WALL_PLASTER[3]
              : x > frontRight - 4
                ? WALL_PLASTER[1]
                : WALL_PLASTER[y < wallTop + 4 ? 1 : 2],
        );
    } // the plaster walls
    for (const postX of [
      frontLeft,
      Math.round(frontLeft + (frontRight - frontLeft) * 0.33),
      Math.round(frontLeft + (frontRight - frontLeft) * 0.67),
      frontRight - 3,
    ])
      painter.rect(postX, wallTop, 3, base - wallTop, TIMBER[1]);
    painter.rect(frontLeft, wallTop, frontRight - frontLeft, 3, TIMBER[0]);
    painter.rect(frontLeft, base - 3, frontRight - frontLeft, 3, TIMBER[1]); // the timber frame
    for (let i = 0; i < 16; i++) {
      painter.rect(frontLeft + 4 + i * 1.1, base - 4 - i * 1.5, 2, 2, TIMBER[1]);
      painter.rect(frontRight - 6 - i * 1.1, base - 4 - i * 1.5, 2, 2, TIMBER[1]);
    } // (the braces)
    if (side) {
      const windowX = Math.round((sideLeft + sideRight) / 2) - 3,
        rise = lift(windowX + 3);
      painter.rect(windowX - 1, Math.round(base - 30 - rise), 9, 12, TIMBER[0]);
      painter.rect(windowX, Math.round(base - 29 - rise), 7, 10, [238, 186, 96]);
      painter.rect(windowX + 3, Math.round(base - 29 - rise), 1, 10, TIMBER[1]);
    } // a window in the side wall
    // the roof: rounded scallop shingles, the eaves overhanging, narrowing to the ridge; the side slope in shade
    const roofTop = 8,
      roofBottom = wallTop + 6;
    for (let y = roofTop; y < roofBottom; y++) {
      const frac = (y - roofTop) / (roofBottom - roofTop),
        half = 24 + frac * 34,
        row = Math.floor((y - roofTop) / 8),
        rowY = (y - roofTop) % 8,
        offset = (row & 1) * 6;
      for (let x = Math.round(w / 2 - half); x <= w / 2 + half; x++) {
        const scallopX = (x + offset) % 12,
          isLeftEdge = x < w / 2 - half + 3,
          isRightEdge = x > w / 2 + half - 3,
          scallopDistance = ((scallopX + 0.5 - 6) / 6.2) ** 2 + ((rowY + 0.5) / 8.4) ** 2,
          isShaded = side && (side > 0 ? x > w / 2 + half - 18 * frac - 6 : x < w / 2 - half + 18 * frac + 6);
        let color =
          y >= roofBottom - 2
            ? roofColors[0]
            : isLeftEdge
              ? roofColors[4]
              : isRightEdge
                ? roofColors[1]
                : scallopDistance > 1
                  ? mix(roofColors[1], roofColors[2], 0.45)
                  : scallopDistance > 0.72
                    ? roofColors[1]
                    : rowY <= 2 && scallopX < 5
                      ? roofColors[4]
                      : rowY <= 3
                        ? roofColors[3]
                        : roofColors[2];
        /* (blind round 2: big rounded scallops, each a half disc over the row below) */ if (isShaded && color !== roofColors[0])
          color = mix(color, roofColors[0], 0.35);
        painter.put(x, y, color);
      }
    }
    for (let x = Math.round(w / 2 - 24); x <= w / 2 + 24; x++) {
      painter.put(x, roofTop - 1, roofColors[0]);
      painter.put(x, roofTop, roofColors[4]);
    } // the ridge
    const gableY = wallTop - 20;
    for (let y = gableY; y < wallTop + 6; y++) {
      const half = (y - gableY) * 0.95;
      for (let x = Math.round(gableX - half); x <= gableX + half; x++) {
        const isInner = Math.abs(x - gableX) < half - 6 && y > gableY + 7;
        painter.put(
          x,
          y,
          isInner
            ? Math.abs(x - gableX) < 1 || (y - gableY) % 9 === 0
              ? TIMBER[1]
              : WALL_PLASTER[2]
            : Math.abs(x - gableX) > half - 2
              ? roofColors[0]
              : x < gableX
                ? roofColors[4]
                : roofColors[2],
        );
      }
    } // the front gable over the door
    if (chimneySide) {
      const chimneyX = chimneySide < 0 ? 26 : w - 36;
      painter.rect(chimneyX, 0, 11, 24, [120, 114, 112]);
      painter.rect(chimneyX + 1, 1, 9, 22, [176, 170, 164]);
      painter.rect(chimneyX + 1, 1, 3, 22, [206, 200, 194]);
      for (let y = 4; y < 24; y += 5) painter.rect(chimneyX + 1, y, 9, 1, [140, 134, 130]);
      painter.rect(chimneyX - 1, 0, 13, 3, [100, 96, 96]);
    }
    const drawWindow = (x0, y0, width, height) => {
      painter.rect(x0 - 2, y0 - 2, width + 4, height + 4, TIMBER[0]);
      painter.rect(x0, y0, width, height, [252, 206, 104]);
      painter.rect(x0 + 1, y0 + 1, (width >> 1) - 1, (height >> 1) - 1, [255, 240, 176]);
      painter.rect(x0 + (width >> 1), y0, 1, height, TIMBER[1]);
      painter.rect(x0, y0 + (height >> 1), width, 1, TIMBER[1]);
      painter.rect(x0 - 3, y0 + height + 2, width + 6, 4, TIMBER[2]);
      for (let k = 0; k < width + 4; k += 2)
        painter.rect(
          x0 - 2 + k,
          y0 + height + (k % 4 ? 0 : 1),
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
    drawWindow(frontLeft + 7, base - 30, 11, 13);
    drawWindow(frontRight - 18, base - 30, 11, 13);
    drawWindow(gableX - 5, gableY + 10, 10, 9);
    painter.rect(gableX - 9, base - 30, 18, 30, TIMBER[0]);
    for (let y = base - 28; y < base; y++)
      for (let x = gableX - 7; x < gableX + 7; x++) {
        const fromTop = y - (base - 28);
        if (fromTop < 6 && (x + 0.5 - gableX) ** 2 + (6 - fromTop) ** 2 > 49) continue;
        painter.put(x, y, x < gableX - 4 ? [150, 140, 186] : x === gableX ? [84, 76, 120] : [118, 108, 156]);
      } // the arched door
    painter.rect(gableX + 3, base - 14, 2, 2, [246, 210, 100]);
    painter.rect(gableX - 6, base, 12, 3, [180, 172, 164]);
    for (let k = 0; k < 40; k++) {
      const pick = hash(k, 1, 2050),
        x = pick < 0.5 ? w / 2 - 30 + hash(k, 3, 2050) * 18 : w / 2 + 8 + hash(k, 3, 2050) * 40,
        y = roofTop + 4 + hash(k, 4, 2050) * (roofBottom - roofTop - 8);
      if (painter.has(x, y)) {
        painter.put(x, y, [72, 140, 56]);
        painter.put(x + 1, y + 1, [120, 180, 80]);
      }
    } // (ivy on the roof)
    return { cv: inked(painter, [56, 34, 30]).done(), fw: 104 };
  };
  pieceByKind.glcottage = glCottage(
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
  pieceByKind.glcottage2 = glCottage(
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
  pieceByKind.glcottagep = glCottage(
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
  pieceByKind.glfountain = (() => {
    const w = 66,
      h = 62,
      painter = sprite(w, h),
      cx = 33,
      cy = 39,
      rimRadiusX = 29,
      rimRadiusY = 15,
      FOUNTAIN_STONE = [
        [150, 144, 140],
        [196, 190, 184],
        [226, 222, 216],
        [246, 244, 240],
      ];
    for (let y = cy - rimRadiusY - 2; y < cy + rimRadiusY + 10; y++)
      for (let x = 0; x < w; x++) {
        const dx = (x + 0.5 - cx) / rimRadiusX,
          dy = (y + 0.5 - cy) / rimRadiusY,
          distance = dx * dx + dy * dy,
          faceDistance = dx * dx + ((y + 0.5 - cy - 8) / rimRadiusY) ** 2;
        if (distance <= 1)
          painter.put(
            x,
            y,
            distance > 0.72
              ? dy < 0
                ? FOUNTAIN_STONE[3]
                : FOUNTAIN_STONE[2]
              : distance > 0.62
                ? FOUNTAIN_STONE[0]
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
        else if (faceDistance <= 1 && dy > 0)
          painter.put(x, y, (x + (y >> 1)) % 9 === 0 ? FOUNTAIN_STONE[0] : dx < -0.5 ? FOUNTAIN_STONE[2] : FOUNTAIN_STONE[1]);
      } // the raised rim, a bed of flowers in the basin, the rim's front face
    for (let y = 22; y < cy + 2; y++) {
      const halfWidth = y < 30 ? 2.5 : 3 + (y - 30) * 0.35;
      for (let x = Math.round(cx - halfWidth); x <= cx + halfWidth; x++)
        painter.put(x, y, x < cx - halfWidth * 0.4 ? FOUNTAIN_STONE[3] : x > cx + halfWidth * 0.5 ? FOUNTAIN_STONE[0] : FOUNTAIN_STONE[2]);
    } // the pedestal
    for (let y = 19; y < 31; y++)
      for (let x = cx - 14; x <= cx + 14; x++) {
        const distance = ((x + 0.5 - cx) / 13) ** 2 + ((y + 0.5 - 24) / 4.5) ** 2,
          faceDistance = ((x + 0.5 - cx) / 13) ** 2 + ((y + 0.5 - 26) / 4.5) ** 2;
        if (distance <= 1)
          painter.put(x, y, distance > 0.6 ? (y < 24 ? FOUNTAIN_STONE[3] : FOUNTAIN_STONE[2]) : y < 23 ? [190, 228, 252] : [130, 196, 240]);
        else if (faceDistance <= 1 && y > 24) painter.put(x, y, x < cx - 6 ? FOUNTAIN_STONE[2] : FOUNTAIN_STONE[1]);
      } // (blind round 2: a bowl of water under the orb)
    for (let y = 6; y < 23; y++)
      for (let x = cx - 9; x <= cx + 9; x++) {
        const distance = Math.hypot(x + 0.5 - cx, y + 0.5 - 14);
        if (distance > 8) continue;
        painter.put(
          x,
          y,
          distance > 7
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
      cv: inked(painter, [80, 76, 90]).done(),
      fw: 64,
      extra: (ctx, x, y, frame) => {
        const alpha = 0.06 + 0.03 * Math.sin(frame * 0.05),
          gradient = ctx.createRadialGradient(x, y - 44, 2, x, y - 44, 20);
        gradient.addColorStop(0, `rgba(240,250,255,${alpha * 2})`);
        gradient.addColorStop(1, 'rgba(240,250,255,0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(x - 20, y - 64, 40, 40);
      },
    };
  })();
  pieceByKind.glflowers = (() => {
    const variants = [0, 1, 2].map((variant) => {
      const w = 28,
        h = 22,
        painter = sprite(w, h),
        spikeColors = [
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
        ][variant];
      for (let k = 0; k < 16; k++) {
        const x = 2 + hash(k, variant, 2070) * 23,
          y = h - 3 - hash(k, variant, 2071) * 7;
        painter.rect(x - 1, y - 1, 3, 3, k % 3 ? [64, 132, 52] : [104, 170, 66]);
      } // (blind round 3: loose leaves, not a pad)
      for (const [spikeX, spikeHeight] of [
        [12, 14],
        [7, 11],
      ].slice(0, variant === 2 ? 2 : 1))
        for (let i = 0; i < spikeHeight; i++) {
          const y = h - 5 - i;
          if (i < 4) {
            painter.put(spikeX, y, [60, 120, 50]);
            continue;
          }
          const halfWidth = i > spikeHeight - 3 ? 0 : 1;
          for (let x = spikeX - halfWidth; x <= spikeX + halfWidth; x++)
            painter.put(x, y, spikeColors[(i + x) % 3 === 0 ? 0 : x < spikeX ? 2 : 1]);
        } // lupin spikes
      for (let k = 0; k < 18; k++) {
        const x = 3 + hash(k, variant, 2072) * 22,
          y = h - 4 - hash(k, variant, 2073) * 7,
          petalColor = [
            [250, 170, 200],
            [255, 200, 110],
            [250, 246, 250],
            [240, 140, 180],
          ][(k + variant) % 4];
        painter.put(x - 1, y, petalColor);
        painter.put(x + 1, y, petalColor);
        painter.put(x, y - 1, petalColor);
        painter.put(x, y + 1, petalColor);
        painter.put(x, y, [255, 220, 90]);
      } // daisies
      return inked(painter, [40, 60, 40]).done();
    });
    return { cv: variants[0], variants, fw: 14 };
  })();
  /** Spotted toadstools on a w x h canvas; caps: [cx, cy, radius, unused] each (the fourth value, 0 in every call, is not read). */
  const glShroom = (capColors, w, h, caps, spotColor = [255, 250, 250]) => {
    const painter = sprite(w, h);
    for (const [cx, cy, radius, unused] of caps) {
      for (let y = cy; y < h - 2; y++) {
        const halfWidth = Math.max(2, radius * 0.32) + (y > h - 6 ? 1 : 0);
        for (let x = Math.round(cx - halfWidth); x <= cx + halfWidth; x++)
          painter.put(x, y, x < cx - halfWidth * 0.3 ? [252, 248, 240] : x > cx + halfWidth * 0.5 ? [200, 188, 176] : [236, 228, 216]);
      }
      for (let y = -radius * 0.8; y <= 2; y++)
        for (let x = -radius; x <= radius; x++) {
          const distance = (x / radius) ** 2 + (y / (radius * 0.8)) ** 2;
          if ((distance > 1 && y < 0) || (y >= 0 && Math.abs(x) > radius)) continue;
          const rowY = Math.round(cy - 2 + y),
            light = 0.5 - (x / radius) * 0.4 - (y / radius) * 0.6;
          painter.put(cx + x, rowY, y >= 1 ? capColors[0] : light > 0.9 ? capColors[3] : light > 0.5 ? capColors[2] : capColors[1]);
        }
      for (let k = 0; k < Math.round(radius * 0.6) + 2; k++) {
        const angle = Math.PI * 1.05 + (k / (Math.round(radius * 0.6) + 2)) * Math.PI * 0.9,
          reach = (0.35 + hash(k, radius, 2081) * 0.4) * radius,
          spotX = Math.round(cx + Math.cos(angle) * reach),
          spotY = Math.round(cy - 2 + Math.sin(angle) * reach * 0.62),
          spotRadius = radius > 9 ? 2.3 : 1.7;
        for (let y = -3; y <= 3; y++)
          for (let x = -3; x <= 3; x++)
            if (x * x + y * y <= spotRadius * spotRadius && painter.has(spotX + x, spotY + y)) painter.put(spotX + x, spotY + y, spotColor);
      }
    } // (blind round 7: bold white spots)
    return inked(
      painter,
      capColors[0].map((channel) => channel * 0.6),
    ).done();
  };
  pieceByKind.glshroomr = {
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
  pieceByKind.glshrooml = {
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
  pieceByKind.glshroomp = {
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
  pieceByKind.glshroomt = {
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
  pieceByKind.glcrystal = (() => {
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
    ].map((crystalColors, variant) => {
      const w = 32,
        h = 40,
        painter = sprite(w, h);
      for (let y = h - 8; y < h - 1; y++)
        for (let x = 3; x < w - 3; x++) {
          const distance = ((x + 0.5 - 16) / 13) ** 2 + ((y + 0.5 - (h - 4)) / 4) ** 2;
          if (distance <= 1 - hash(x, y >> 1, 2099) * 0.3)
            painter.put(x, y, y < h - 6 ? [96, 150, 60] : y < h - 4 ? [126, 100, 70] : [96, 74, 52]);
        } // (blind round 5: a mossy earth mound it grows from)
      // a crystal shard as in mmcrystal, standing on the mound
      const drawShard = (baseX, length, lean, maxHalf) => {
        for (let i = 0; i < length; i++) {
          const y = h - 6 - i,
            centerX = baseX + lean * i,
            halfWidth = i > length - maxHalf * 2 ? (length - i) / 2 : maxHalf;
          for (let x = Math.round(centerX - halfWidth); x <= centerX + halfWidth; x++) {
            const across = (x - centerX) / Math.max(1, halfWidth);
            painter.put(
              x,
              y,
              across < -0.35 ? crystalColors[4] : across < 0.1 ? crystalColors[3] : across < 0.6 ? crystalColors[2] : crystalColors[1],
            );
          }
        }
      };
      drawShard(10, 15 + variant * 3, -0.3, 3);
      drawShard(22, 16, 0.3, 3);
      drawShard(16, 30 - variant * 5, 0.02, 4);
      drawShard(13, 9, -0.6, 2);
      drawShard(20, 9, 0.6, 2);
      return inked(painter, crystalColors[0]).done();
    });
    return { cv: variants[0], variants, fw: 20 };
  })();
  pieceByKind.glbench = (() => {
    const w = 34,
      h = 24,
      painter = sprite(w, h);
    painter.rect(1, 3, 32, 4, GLADE_WOOD[3]);
    painter.rect(1, 3, 32, 1, GLADE_WOOD[4]);
    painter.rect(1, 8, 32, 3, GLADE_WOOD[2]);
    painter.rect(1, 12, 32, 4, GLADE_WOOD[3]);
    painter.rect(1, 12, 32, 1, GLADE_WOOD[4]);
    painter.rect(1, 15, 32, 1, GLADE_WOOD[1]);
    for (const legX of [3, 28]) {
      painter.rect(legX, 3, 3, 19, GLADE_WOOD[1]);
      painter.rect(legX, 3, 1, 19, GLADE_WOOD[3]);
    }
    return { cv: inked(painter, GLADE_WOOD[0]).done(), fw: 28 };
  })();
  pieceByKind.glplanter = (() => {
    const w = 20,
      h = 24,
      painter = sprite(w, h);
    for (let y = 12; y < h - 2; y++)
      for (let x = 2; x < w - 2; x++)
        painter.put(
          x,
          y,
          y === 12 ? GLADE_WOOD[4] : y === h - 3 ? GLADE_WOOD[0] : x % 6 === 2 ? GLADE_WOOD[1] : x < 5 ? GLADE_WOOD[3] : GLADE_WOOD[2],
        );
    for (let k = 0; k < 20; k++) {
      const x = 3 + hash(k, 1, 2090) * 14,
        y = 2 + hash(k, 2, 2090) * 10;
      painter.rect(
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
    return { cv: inked(painter, GLADE_WOOD[0]).done(), fw: 16 };
  })();
  /** Paints a small lit lantern with painter, hanging from (x, y). */
  const drawLantern = (painter, x, y) => {
    painter.rect(x - 1, y, 3, 2, [40, 30, 26]);
    painter.rect(x - 3, y + 2, 7, 9, [40, 30, 26]);
    painter.rect(x - 2, y + 3, 5, 7, [255, 214, 120]);
    painter.rect(x - 2, y + 3, 2, 3, [255, 244, 200]);
    painter.rect(x - 3, y + 11, 7, 1, [40, 30, 26]);
  };
  pieceByKind.gllamp = (() => {
    const w = 16,
      h = 44,
      painter = sprite(w, h);
    painter.rect(6, 6, 3, h - 8, GLADE_WOOD[1]);
    painter.rect(6, 6, 1, h - 8, GLADE_WOOD[3]);
    painter.rect(6, 6, 8, 2, GLADE_WOOD[1]);
    drawLantern(painter, 12, 8);
    return { cv: inked(painter, [40, 28, 20]).done(), fw: 8 };
  })();
  pieceByKind.gltrellis = (() => {
    const w = 26,
      h = 56,
      painter = sprite(w, h);
    for (const postX of [2, 21]) {
      painter.rect(postX, 4, 3, h - 6, GLADE_WOOD[2]);
      painter.rect(postX, 4, 1, h - 6, GLADE_WOOD[4]);
    }
    for (let y = 8; y < h - 6; y += 6) painter.rect(4, y, 18, 1, GLADE_WOOD[1]);
    for (let x = 7; x < 21; x += 5) painter.rect(x, 6, 1, h - 12, GLADE_WOOD[1]); // the lattice
    for (let k = 0; k < 90; k++) {
      const x = 1 + hash(k, 1, 2095) * 24,
        y = 2 + Math.pow(hash(k, 2, 2095), 0.7) * (h - 8);
      painter.rect(x, y, 2, 2, hash(k, 3, 2095) < 0.5 ? [52, 120, 52] : hash(k, 3, 2095) < 0.85 ? [96, 164, 70] : [240, 160, 210]);
    } // the vines and their blooms
    drawLantern(painter, 22, 20);
    return { cv: inked(painter, [30, 50, 28]).done(), fw: 22 };
  })();
  pieceByKind.glarbor = (() => {
    const w = 42,
      h = 56,
      painter = sprite(w, h);
    for (const postX of [3, 35]) {
      painter.rect(postX, 10, 4, h - 12, GLADE_WOOD[2]);
      painter.rect(postX, 10, 1, h - 12, GLADE_WOOD[4]);
      painter.rect(postX + 3, 10, 1, h - 12, GLADE_WOOD[0]);
    }
    for (const y of [6, 12]) {
      painter.rect(0, y, w, 3, GLADE_WOOD[3]);
      painter.rect(0, y, w, 1, GLADE_WOOD[4]);
    }
    for (let x = 4; x < w; x += 7) painter.rect(x, 3, 3, 12, GLADE_WOOD[2]); // the beams
    for (let k = 0; k < 120; k++) {
      const x = hash(k, 1, 2097) * w,
        y = 2 + Math.pow(hash(k, 2, 2097), 1.6) * (h - 10);
      if (y > 18 && x > 8 && x < 34) continue;
      painter.rect(x, y, 2, 2, hash(k, 3, 2097) < 0.55 ? [52, 120, 52] : hash(k, 3, 2097) < 0.9 ? [96, 164, 70] : [250, 220, 140]);
    } // the vines hanging down
    drawLantern(painter, 20, 18);
    return { cv: inked(painter, [30, 50, 28]).done(), fw: 38 };
  })();
  pieceByKind.gllights = (() => {
    const painter = sprite(8, 60);
    painter.rect(3, 2, 3, 58, GLADE_WOOD[1]);
    painter.rect(3, 2, 1, 58, GLADE_WOOD[3]); // a post, and a string of fairy lights from it to the tree on the west
    return {
      cv: inked(painter, [40, 28, 20]).done(),
      fw: 6,
      extra: (ctx, x, y) => {
        // the wire sags 9 px between 58 px west of the post and its top; 7 bulbs hang on it, each with a faint glow
        const x0 = x - 58,
          x1 = x + 1,
          wireY = y - 55;
        ctx.fillStyle = 'rgb(50,40,36)';
        for (let X = x0; X <= x1; X++) {
          const frac = (X - x0) / (x1 - x0);
          ctx.fillRect(X, Math.round(wireY + Math.sin(frac * Math.PI) * 9), 1, 1);
        }
        for (let k = 1; k < 8; k++) {
          const frac = k / 8,
            X = Math.round(x0 + frac * (x1 - x0)),
            Y = Math.round(wireY + Math.sin(frac * Math.PI) * 9) + 1;
          ctx.fillStyle = 'rgba(255,236,170,0.35)';
          ctx.fillRect(X - 2, Y - 1, 5, 5);
          ctx.fillStyle = 'rgb(255,246,200)';
          ctx.fillRect(X - 1, Y, 3, 3);
        }
      },
    };
  })();
  return (PIECES = pieceByKind);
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
    style = {
      ...(STYLES[kind === 'gym' ? o.style || 'gym' : kind] || STYLES.house),
      ...(o.style && kind !== 'gym' ? STYLES[o.style] : {}),
    };
  const roofName = o.roof || style.roof || 'red',
    roofPal =
      roofName === 'snow'
        ? [
            [98, 116, 160],
            [150, 170, 206],
            [182, 200, 228],
            [210, 224, 244],
            [238, 245, 255],
          ] /* (a snowed-in roof a step bluer and darker than the snow on the ground: it was the same white, a house with no roof. The blind judges, 2026-12-06) */
        : ROOF[roofName] || ROOF.red;
  const wallPal = WALLS[style.wall] || WALL,
    isGym = kind === 'gym';
  // OH: the eaves' overhang, how far the picture reaches past the footprint on each side; over: how far it rises above the
  // footprint; W, H: the picture's size (all in px)
  const OH = 3,
    W = w * T + OH * 2,
    over = isGym ? 16 : 10,
    H = h * T + over,
    painter = sprite(W, H),
    cx = W / 2;
  const footingH = 3,
    wallH = isGym
      ? Math.round(H * 0.5)
      : kind === 'center' || kind === 'mart' || kind === 'lab'
        ? Math.max(30, Math.round(H * 0.46))
        : Math.max(27, Math.round(H * 0.4)),
    roofH = H - footingH - wallH,
    wallTop = H - footingH - wallH,
    wallLeft = OH,
    wallRight = W - OH;
  // footing
  for (let y = H - footingH; y < H; y++)
    for (let x = wallLeft - 1; x < wallRight + 1; x++)
      painter.put(x, y, y === H - footingH ? STONE[2] : (x + (y & 1) * 3) % 7 === 0 ? STONE[0] : STONE[1]);
  // the front wall, in its material
  for (let y = wallTop; y < H - footingH; y++)
    for (let x = wallLeft; x < wallRight; x++) {
      const noise = smooth(x, y, 4, 61),
        wallX = x - wallLeft,
        wallY = y - wallTop;
      let color;
      if (style.wall === 'stone') {
        const row = Math.floor(wallY / 5),
          isSeam = wallY % 5 === 4 || (wallX + row * 6) % 12 === 0;
        color = isSeam ? wallPal[0] : hash(wallX >> 2, row, 62) < 0.3 ? wallPal[1] : noise > 0.6 ? wallPal[3] : wallPal[2];
      } else if (style.wall === 'wood') {
        const isSeam = wallX % 6 === 0;
        color = isSeam ? wallPal[0] : (wallY + (wallX >> 3)) % 7 === 0 ? wallPal[1] : noise > 0.6 ? wallPal[3] : wallPal[2];
      } else if (style.wall === 'metal') {
        const isRib = wallX % 4 === 0;
        color = isRib ? wallPal[3] : wallX % 4 === 1 ? wallPal[1] : wallPal[2];
        if (wallY % 12 === 11) color = wallPal[0];
      } else if (style.wall === 'ice') {
        const row = Math.floor(wallY / 7),
          isSeam = wallY % 7 === 6 || (wallX + row * 8) % 16 === 0;
        color = isSeam ? wallPal[0] : (wallX + wallY) % 11 === 0 ? wallPal[3] : noise > 0.55 ? wallPal[2] : wallPal[1];
      } else if (style.wall === 'sand') {
        const row = Math.floor(wallY / 6),
          isSeam = wallY % 6 === 5 || (wallX + row * 7) % 14 === 0;
        color = isSeam ? wallPal[1] : noise > 0.6 ? wallPal[3] : wallPal[2];
      } else {
        const speck = hash(x, y, 63);
        color =
          wallY < 2
            ? wallPal[0]
            : wallY < 4
              ? wallPal[1]
              : wallY > wallH - 4
                ? mix(wallPal[1], wallPal[2], 0.5)
                : speck < 0.035
                  ? wallPal[1]
                  : speck > 0.975
                    ? wallPal[3]
                    : noise > 0.78
                      ? mix(wallPal[2], wallPal[3], 0.5)
                      : wallPal[2];
      } /* (polish: smooth plaster: the eave's shadow at the top, a little grime at the foot, not blotches) */
      if (style.wall !== 'metal' && style.wall !== 'ice' && (x < wallLeft + 2 || x >= wallRight - 2))
        color = x === wallLeft || x === wallRight - 1 ? WOOD[0] : WOOD[2];
      if (y < wallTop + 3) color = y === wallTop ? WOOD[0] : style.trim ? (y === wallTop + 1 ? style.trim : roofPal[1]) : WOOD[1];
      if (x > wallRight - 12 && color === wallPal[2]) color = mix(color, wallPal[1], 0.35);
      painter.put(x, y, color);
    }
  if (style.pillars)
    for (const pillarX of [wallLeft + 3, wallRight - 7]) {
      painter.rect(pillarX - 1, wallTop + 3, 6, wallH - 3, PALETTE.ink);
      painter.rect(pillarX, wallTop + 3, 4, wallH - 3, [226, 220, 210]);
      painter.rect(pillarX, wallTop + 3, 1, wallH - 3, [255, 255, 255]);
      painter.rect(pillarX + 3, wallTop + 3, 1, wallH - 3, [150, 144, 136]);
      painter.rect(pillarX - 1, H - footingH - 3, 6, 3, STONE[2]);
      painter.rect(pillarX - 1, wallTop + 3, 6, 2, STONE[2]);
    }
  if (style.columns)
    for (let columnX = wallLeft + 6; columnX < wallRight - 6; columnX += 12) {
      painter.rect(columnX, wallTop + 4, 5, wallH - 4, [244, 240, 250]);
      painter.rect(columnX + 1, wallTop + 4, 1, wallH - 4, [255, 255, 255]);
      painter.rect(columnX + 4, wallTop + 4, 1, wallH - 4, [170, 160, 190]);
      painter.rect(columnX - 1, H - footingH - 2, 7, 2, [210, 204, 220]);
    }
  // the eave's shadow
  for (let y = wallTop + 3; y < wallTop + 6; y++)
    for (let x = wallLeft + 2; x < wallRight - 2; x++) {
      const i = (y * W + x) * 4;
      painter.d[i] *= 0.82;
      painter.d[i + 1] *= 0.8;
      painter.d[i + 2] *= 0.8;
    }
  // windows
  const doorX = wallLeft + door * T;
  let upperRowY = null;
  const windowRowY = wallH >= 46 ? H - footingH - 22 : wallTop + 8;
  const houseLook = kind === 'house' || kind === 'bighouse' ? Math.floor(hash(o.x, o.y, 900) * 4) : -1; // (polish: four looks for the town houses: plain, a porch, shutters, pots by the door)
  const isCottage =
    (kind === 'house' || kind === 'bighouse') && !style.windows && (style.wall || 'plaster') === 'plaster' && !o.style && !o.glass; // (Gemini reference: the plaster town cottages)
  // one window with its left edge at windowX, in the building's style (lamplit, porthole, shop, a cottage's slats and flower box,
  // or glass with shutters and a box), on upperRowY while an upper row is drawn, else on windowRowY
  const drawWindow = (windowX) => {
    const windowY = upperRowY ?? windowRowY;
    if (style.lit) {
      const litY = windowY + 1;
      painter.rect(windowX - 1, litY - 1, 14, 13, PALETTE.ink);
      painter.rect(windowX, litY, 12, 11, [250, 196, 96]);
      painter.rect(windowX + 1, litY + 1, 4, 4, [255, 236, 170]);
      painter.rect(windowX + 5, litY, 2, 11, [60, 36, 22]);
      painter.rect(windowX, litY + 5, 12, 1, [60, 36, 22]);
      painter.rect(windowX - 2, litY + 11, 16, 2, WOOD[0]);
      return;
    } // (Duskhollow's cottage: warm lamplight)
    if (style.windows === 'porthole') {
      for (let dy = -5; dy <= 5; dy++)
        for (let dx = -5; dx <= 5; dx++) {
          const dist = Math.hypot(dx, dy);
          if (dist > 5.5) continue;
          painter.put(
            windowX + 6 + dx,
            windowY + 5 + dy,
            dist > 4.5 ? WOOD[0] : dist > 3.6 ? [200, 170, 90] : dy < -1 ? GLASS[2] : GLASS[1],
          );
        }
      return;
    }
    if (style.windows === 'shop') {
      painter.rect(windowX - 2, windowY - 2, 16, 14, WOOD[0]);
      painter.rect(windowX - 1, windowY - 1, 14, 12, GLASS[2]);
      for (let i = 0; i < 3; i++) {
        painter.rect(windowX, windowY + 2 + i * 4, 12, 1, WOOD[2]);
        for (let k = 0; k < 4; k++)
          painter.rect(
            windowX + 1 + k * 3,
            windowY + i * 4,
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
    if (isCottage) {
      /* (Gemini reference, Brackwater: slatted dark-wood windows between brown shutters, flower boxes spilling over) */
      for (const shutterX of [windowX - 4, windowX + 13]) {
        painter.rect(shutterX, windowY - 1, 4, 12, PALETTE.ink);
        painter.rect(shutterX + 1, windowY, 2, 10, [112, 66, 36]);
        for (let k = 1; k < 10; k += 2) painter.rect(shutterX + 1, windowY + k, 2, 1, [76, 44, 24]);
        painter.put(shutterX + 1, windowY, [150, 96, 56]);
      }
      painter.rect(windowX - 1, windowY - 1, 14, 11, WOOD[0]);
      for (let k = 0; k < 9; k++) painter.rect(windowX, windowY + k, 12, 1, k % 2 ? [70, 42, 26] : [104, 64, 38]);
      painter.rect(windowX + 5, windowY, 2, 9, WOOD[0]);
      painter.rect(windowX, windowY, 12, 1, [138, 92, 56]);
      painter.rect(windowX - 2, windowY + 10, 16, 4, PALETTE.ink);
      painter.rect(windowX - 1, windowY + 10, 14, 3, [116, 72, 40]);
      painter.rect(windowX - 1, windowY + 10, 14, 1, [156, 104, 60]);
      const FLOWER_COLORS = [
        [236, 96, 150],
        [250, 214, 70],
        [96, 140, 232],
        [176, 104, 224],
        [248, 246, 236],
        [240, 120, 70],
      ];
      for (let i = 0; i < 16; i++) {
        const leafX = windowX - 1 + Math.floor(hash(windowX + i, windowY, 905) * 14),
          leafY = windowY + 5 + Math.floor(hash(windowX, windowY + i, 906) * 5);
        painter.put(leafX, leafY + 1, i & 1 ? [60, 128, 50] : [40, 96, 36]);
      }
      for (let i = 0; i < 9; i++) {
        const flowerX = windowX - 1 + Math.min(12, Math.round(i * 1.6)),
          flowerY = windowY + 6 + Math.floor(hash(windowX + i, windowY, 907) * 3),
          color = FLOWER_COLORS[Math.floor(hash(windowX * 3 + i, windowY, 908) * FLOWER_COLORS.length)];
        painter.rect(flowerX, flowerY, 2, 2, color);
        painter.put(flowerX, flowerY, mix(color, [255, 255, 255], 0.35));
      }
      for (let i = 0; i < 4; i++)
        painter.put(windowX - 2 + Math.floor(hash(i, windowX, 909) * 16), windowY + 13, [50, 112, 44]); /* (a leaf hanging over the box) */
      return;
    }
    if (houseLook >= 0 && !(o.boxes === 'green' && houseLook === 0)) {
      const shutterColor = o.boxes === 'green' ? roofPal[1] : [70, 40, 30];
      painter.rect(windowX - 4, windowY - 1, 3, 11, PALETTE.ink);
      painter.rect(windowX - 3, windowY, 1, 9, shutterColor);
      painter.rect(windowX + 13, windowY - 1, 3, 11, PALETTE.ink);
      painter.rect(windowX + 14, windowY, 1, 9, shutterColor);
    } /* (Corriden, blind round 4: o.boxes 'green': shutters in the roof's colour, some houses none) */ /* (reference: dark shutters on the town houses) */
    painter.rect(windowX - 1, windowY - 1, 14, 11, WOOD[0]);
    painter.rect(windowX, windowY, 12, 9, GLASS[1]);
    painter.rect(windowX, windowY, 12, 3, GLASS[2]);
    painter.rect(windowX + 1, windowY + 1, 3, 1, GLASS[3]);
    painter.rect(windowX + 1, windowY + 5, 2, 1, GLASS[2]);
    if (style.windows !== 'glass') {
      painter.rect(windowX + 5, windowY, 2, 9, WOOD[2]);
      painter.rect(windowX, windowY + 4, 12, 1, WOOD[2]);
    }
    if (o.boxes === 'green') {
      painter.rect(windowX - 2, windowY + 9, 16, 4, PALETTE.ink);
      painter.rect(windowX - 1, windowY + 10, 14, 2, [112, 74, 42]);
      painter.rect(windowX - 1, windowY + 10, 14, 1, [146, 100, 58]);
      for (let i = 0; i < 14; i++) {
        const stemH = 1 + Math.floor(hash(windowX + i, windowY, 915) * 2.4);
        painter.rect(windowX - 1 + i, windowY + 10 - stemH, 1, stemH, i & 1 ? [70, 140, 52] : [48, 108, 40]);
      }
      if (hash(windowX, windowY, 916) < 0.5)
        painter.put(windowX + 3 + Math.floor(hash(windowX, windowY, 917) * 6), windowY + 8, [244, 236, 220]);
      return;
    } /* (Corriden, blind round 4: Gemini's plain green planter strips under the windows) */
    if (!isGym && kind !== 'center' && kind !== 'mart') {
      painter.rect(windowX - 2, windowY + 9, 16, 2, WOOD[1]);
      painter.rect(windowX - 2, windowY + 9, 16, 1, WOOD[3]);
      painter.rect(windowX - 2, windowY + 11, 16, 4, [96, 62, 34]);
      painter.rect(windowX - 2, windowY + 11, 16, 1, [140, 96, 54]);
      for (let i = 0; i < 7; i++) {
        const color = [
          [232, 72, 80],
          [248, 216, 72],
          [190, 120, 230],
          [248, 248, 240],
        ][(i + (windowX >> 2)) % 4];
        painter.put(windowX - 1 + i * 2, windowY + 8 + (i & 1), [50, 110, 40]);
        painter.rect(windowX - 1 + i * 2, windowY + 9 - (i & 1), 2, 2, color);
      }
    } /* (reference: full, colourful flower boxes) */
  };
  const doorW = style.door === 'double' || style.door === 'glass' ? 2 : 1;
  // a tall wall gets an upper row of windows (none beside the sign), then every wall the ground row (none at the door); neither
  // row has a window at the end pillars, and a building with columns has none
  if (wallH >= 46)
    for (let i = 0; i < w; i++) {
      if (style.sign && Math.abs(i - door) <= 1) continue;
      if (style.pillars && (i === 0 || i === w - 1)) continue;
      if (style.columns) continue;
      upperRowY = wallTop + 8;
      drawWindow(wallLeft + i * T + 2);
      upperRowY = null;
    }
  for (let i = 0; i < w; i++) {
    if (Math.abs(i - door) <= (doorW > 1 ? 1 : 0)) continue;
    if (style.pillars && (i === 0 || i === w - 1)) continue;
    if (style.columns) continue;
    drawWindow(wallLeft + i * T + 2);
  }
  // the door
  const doorTop = H - footingH - (isGym ? 26 : 21);
  if (style.door === 'glass') {
    // sliding glass doors under the awning (the Center, the Mart)
    const frameX = doorX - 6;
    painter.rect(frameX, doorTop - 1, 28, H - footingH - doorTop + 1, PALETTE.ink);
    painter.rect(frameX + 1, doorTop, 26, H - footingH - doorTop, GLASS[1]);
    painter.rect(frameX + 1, doorTop, 26, 4, GLASS[2]);
    painter.rect(frameX + 13, doorTop, 2, H - footingH - doorTop, [200, 204, 212]);
    for (let k = 0; k < 4; k++) painter.rect(frameX + 3 + k * 6, doorTop + 6 + k * 3, 3, 1, GLASS[3]);
  } else if (style.door === 'double' || style.door === 'arch') {
    const frameX = doorX - 6,
      frameW = 28,
      isArch = style.door === 'arch';
    for (let y = doorTop - 1; y < H - footingH; y++)
      for (let x = frameX; x < frameX + frameW; x++) {
        const archH = isArch ? Math.sqrt(Math.max(0, 1 - ((x - frameX - frameW / 2) / (frameW / 2)) ** 2)) * 6 : 0;
        if (y < doorTop - 1 + 6 - archH) continue;
        const isInner = x > frameX && x < frameX + frameW - 1 && y > doorTop - 1 + 6 - archH;
        painter.put(
          x,
          y,
          !isInner
            ? PALETTE.ink
            : x === frameX + frameW / 2 || x === frameX + frameW / 2 - 1
              ? WOOD[0]
              : (x - frameX) % 7 === 3
                ? WOOD[1]
                : WOOD[2],
        );
      }
    painter.put(frameX + frameW / 2 - 3, doorTop + 14, [240, 208, 96]);
    painter.put(frameX + frameW / 2 + 2, doorTop + 14, [240, 208, 96]);
  } else if (isCottage) {
    /* (Gemini reference: a dark panelled door, a small arched lattice window, a brass knob, a lamp) */
    painter.rect(doorX + 1, doorTop - 1, 14, 22, PALETTE.ink);
    painter.rect(doorX + 2, doorTop, 12, 21, [92, 54, 30]);
    painter.rect(doorX + 3, doorTop + 1, 1, 19, [124, 78, 44]);
    for (let y = 0; y < 6; y++)
      for (let x = 0; x < 8; x++) {
        const archH = Math.sqrt(Math.max(0, 1 - ((x - 3.5) / 4) ** 2)) * 3;
        if (y < 3 - archH) continue;
        painter.put(doorX + 4 + x, doorTop + 2 + y, x === 3 || x === 4 || y === 3 ? [150, 104, 62] : [44, 34, 36]);
      }
    painter.rect(doorX + 4, doorTop + 10, 3, 8, [72, 40, 22]);
    painter.rect(doorX + 9, doorTop + 10, 3, 8, [72, 40, 22]);
    painter.rect(doorX + 4, doorTop + 10, 3, 1, [124, 78, 44]);
    painter.rect(doorX + 9, doorTop + 10, 3, 1, [124, 78, 44]);
    painter.put(doorX + 11, doorTop + 9, [240, 208, 96]);
    painter.rect(doorX + 16, doorTop + 2, 3, 4, [64, 56, 48]);
    painter.rect(doorX + 17, doorTop + 3, 1, 2, [255, 236, 160]);
    if (houseLook === 3)
      for (const potX of [doorX - 5, doorX + 17]) {
        painter.rect(potX, H - footingH - 6, 5, 6, PALETTE.ink);
        painter.rect(potX + 1, H - footingH - 5, 3, 5, [176, 96, 60]);
        painter.rect(potX, H - footingH - 9, 5, 3, [70, 140, 60]);
        painter.put(potX + 2, H - footingH - 10, [240, 120, 140]);
      }
  } else {
    painter.rect(doorX + 1, doorTop - 1, 14, 22, WOOD[0]);
    painter.rect(doorX + 2, doorTop, 12, 21, WOOD[1]);
    painter.rect(doorX + 3, doorTop + 1, 10, 19, WOOD[2]);
    painter.rect(doorX + 4, doorTop + 2, 8, 6, GLASS[2]);
    painter.rect(doorX + 4, doorTop + 2, 8, 2, GLASS[3]);
    painter.rect(doorX + 4, doorTop + 10, 3, 8, WOOD[1]);
    painter.rect(doorX + 9, doorTop + 10, 3, 8, WOOD[1]);
    painter.put(doorX + 11, doorTop + 11, [240, 208, 96]);
    painter.rect(doorX + 16, doorTop + 2, 3, 4, [64, 56, 48]);
    painter.rect(doorX + 17, doorTop + 3, 1, 2, [255, 236, 160]);
    if (houseLook === 1) {
      painter.rect(doorX - 4, doorTop - 7, 24, 4, PALETTE.ink);
      painter.rect(doorX - 3, doorTop - 6, 22, 2, roofPal[2]);
      painter.rect(doorX - 3, doorTop - 4, 22, 1, roofPal[0]);
      for (const postX of [doorX - 3, doorX + 17]) {
        painter.rect(postX, doorTop - 3, 2, H - footingH - doorTop + 3, WOOD[0]);
        painter.rect(postX, doorTop - 3, 1, H - footingH - doorTop + 3, WOOD[2]);
      }
    }
    if (houseLook === 3)
      for (const potX of [doorX - 5, doorX + 17]) {
        painter.rect(potX, H - footingH - 6, 5, 6, PALETTE.ink);
        painter.rect(potX + 1, H - footingH - 5, 3, 5, [176, 96, 60]);
        painter.rect(potX, H - footingH - 9, 5, 3, [70, 140, 60]);
        painter.put(potX + 2, H - footingH - 10, [240, 120, 140]);
      }
  }
  painter.rect(doorX - 1 - (doorW > 1 ? 6 : 0), H - 3, 18 + (doorW > 1 ? 12 : 0), 3, STONE[2]);
  painter.rect(doorX - 1 - (doorW > 1 ? 6 : 0), H - 1, 18 + (doorW > 1 ? 12 : 0), 1, STONE[0]);
  // an awning over the door and the shop front (the Center, the Mart): stripes, a scalloped edge, its shadow
  if (style.awning) {
    const awningLeft = wallLeft + 4,
      awningRight = wallRight - 4,
      awningTop = wallTop + 4;
    for (let y = 0; y < 6; y++)
      for (let x = awningLeft; x < awningRight; x++)
        painter.put(
          x,
          awningTop + y,
          y === 5 ? (x % 4 < 2 ? style.awning[0] : PALETTE.ink) : Math.floor((x - awningLeft) / 5) % 2 ? style.awning[1] : style.awning[0],
        );
    for (let x = awningLeft; x < awningRight; x++) {
      const i = ((awningTop + 6) * W + x) * 4;
      painter.d[i] *= 0.75;
      painter.d[i + 1] *= 0.72;
      painter.d[i + 2] *= 0.72;
    }
  }
  // the town buildings' signs over the door
  if (style.sign && style.sign !== 'lab') {
    const signW = 24,
      // (centred on the door's tile; the two doorW terms add 0 either way, leftovers)
      signX = Math.round(doorX + 8 - signW / 2) - (doorW > 1 ? 0 : 0) + (doorW > 1 ? 0 : 0),
      signY = wallTop + (style.awning ? 12 : 4) - (isGym ? -2 : 0),
      plate = style.plate || (style.sign === 'center' ? [244, 244, 246] : style.sign === 'mart' ? [60, 100, 200] : [40, 40, 52]);
    painter.rect(signX, signY, signW, 12, PALETTE.ink);
    painter.rect(signX + 1, signY + 1, signW - 2, 10, plate);
    if (style.sign === 'center') {
      const HEART_ROWS = [
        [9, 3, 2],
        [13, 3, 2],
        [8, 4, 8],
        [8, 5, 8],
        [9, 6, 6],
        [10, 7, 4],
        [11, 8, 2],
      ];
      for (const [x, y, runW] of HEART_ROWS) painter.rect(signX + x, signY + y, runW, 1, [222, 70, 96]);
    } // (a heart on the sign, not a red cross: the Red Cross emblem is protected, and the cross was the games' look)
    if (style.sign === 'mart') {
      painter.rect(signX + 8, signY + 4, 8, 6, [244, 244, 246]);
      painter.rect(signX + 10, signY + 2, 4, 3, [244, 244, 246]);
      painter.rect(signX + 11, signY + 3, 2, 2, [60, 100, 200]);
    }
    if (style.sign === 'gym') {
      for (let i = 0; i < 4; i++) painter.rect(signX + 12 - i, signY + 2 + i, 1 + i * 2, 1, [240, 200, 72]);
      for (let i = 0; i < 4; i++) painter.rect(signX + 9 + i, signY + 6 + i, 7 - i * 2, 1, [200, 150, 40]);
    }
  }
  if (style.sign === 'lab' || (o.sign && kind === 'house')) {
    const boardX = wallRight - 30,
      boardY = wallTop + 6;
    painter.rect(boardX, boardY, 26, 9, WOOD[0]);
    painter.rect(boardX + 1, boardY + 1, 24, 7, [244, 240, 226]);
    /* (polish: the board says LAB, 3x5 letters, not a blank bar) */ const LETTERS = {
      L: ['100', '100', '100', '100', '111'],
      A: ['010', '101', '111', '101', '101'],
      B: ['110', '101', '110', '101', '110'],
    };
    [...'LAB'].forEach((letter, i) =>
      LETTERS[letter].forEach((row, dy) =>
        [...row].forEach((bit, dx) => {
          if (bit === '1') painter.put(boardX + 7 + i * 4 + dx, boardY + 2 + dy, roofPal[1]);
        }),
      ),
    );
  }
  if (isCottage && hash(o.x, o.y, 911) < 0.65) {
    const isLeft = hash(o.x, o.y, 912) < 0.6,
      ivyX = isLeft ? wallLeft + 1 : wallRight - 9; /* (Gemini reference: ivy climbing a corner of the wall) */
    for (let k = 0; k < 26; k++) {
      const leafX = ivyX + Math.floor(hash(k, o.x, 913) * 8),
        leafY = H - footingH - 1 - Math.floor(hash(k, o.y, 914) ** 1.6 * 14);
      painter.put(leafX, leafY, k % 3 ? [56, 116, 48] : [96, 160, 70]);
      if (k % 4 === 0) painter.put(leafX + 1, leafY, [40, 90, 36]);
    }
  }
  if (style.vines)
    for (let k = 0; k < 9; k++) {
      const vineX = wallLeft + 2 + Math.floor(hash(k, 1, 63) * (W - 10));
      for (let y = wallTop + 3; y < wallTop + 6 + hash(k, 2, 63) * 18; y++)
        painter.put(vineX + Math.round(Math.sin(y * 0.5 + k)), y, y & 3 ? [60, 130, 60] : [110, 180, 80]);
    }
  // the roof: tapering back, shingle rows; or flat (a parapet); a dome on top for some gyms
  for (let j = 0; j < roofH; j++) {
    const y = wallTop - 1 - j,
      rise = j / roofH,
      halfW = W / 2 - (style.flat ? 1 : rise * 6);
    for (let x = Math.round(cx - halfW); x < cx + halfW; x++) {
      const row = Math.floor(j / 5),
        shingleX = (x + 400 + (row & 1) * 4) % 8;
      let color = style.flat
        ? j < 3 || j > roofH - 4
          ? roofPal[1]
          : (x + j) % 9 === 0
            ? roofPal[1]
            : roofPal[2]
        : j % 5 === 0
          ? roofPal[1]
          : shingleX === 0
            ? roofPal[1]
            : j % 5 === 1
              ? roofPal[3]
              : roofPal[2];
      if (style.waves && !style.flat && j % 5 === 2 && (x + row * 3) % 6 < 3) color = roofPal[4];
      if (hash(x >> 2, row, 62) < 0.12 && color === roofPal[2]) color = roofPal[3];
      if (!style.flat && j % 5 >= 2 && hash(x >> 2, row, 65) < 0.18)
        color = mix(color, roofPal[1], 0.5); /* (reference B: uneven shingles) */
      if ((kind === 'house' || kind === 'bighouse') && !style.flat && roofName !== 'sand' && roofName !== 'snow' && o.mossy) {
        const moss = smooth(x + o.x * 7, j + o.y * 5, 7, 66),
          mossFrom = typeof o.mossy === 'number' ? o.mossy : 0.68;
        if (moss > mossFrom && j > 2 && j < roofH - 3)
          color = BAYER[(y & 3) * 4 + (x & 3)] < (moss - mossFrom) * 5 ? [70, 104, 44] : mix(color, [96, 120, 56], 0.45);
      } /* (reference B: moss on old roofs) */
      if (x < cx - halfW + 3) color = mix(color, roofPal[4], 0.35);
      if (x > cx + halfW - 5) color = mix(color, roofPal[0], 0.45);
      if (j < 3) color = j === 0 ? roofPal[0] : j === 1 ? roofPal[1] : mix(roofPal[2], roofPal[0], 0.3);
      if (j >= roofH - 3) color = j === roofH - 1 ? roofPal[0] : roofPal[4];
      painter.put(x, y, color);
    }
  }
  if (style.icicles)
    for (let x = wallLeft + 1; x < wallRight - 1; x += 3) {
      const icicleLen = 2 + Math.floor(hash(x, 3, 64) * 5);
      for (let y = 0; y < icicleLen; y++) painter.put(x, wallTop + 1 + y, y === icicleLen - 1 ? [255, 255, 255] : [200, 232, 250]);
    }
  if (style.dome) {
    const domePal = style.dome,
      domeR = Math.min(roofH - 2, Math.floor(W / 4)),
      domeY = wallTop - 2;
    for (let y = -domeR; y <= 0; y++)
      for (let x = -domeR * 1.4; x <= domeR * 1.4; x++) {
        const dist = Math.hypot(x / 1.4, y);
        if (dist > domeR) continue;
        const light = 0.6 - ((x / 1.4) * 0.5 + y * 0.6) / domeR;
        painter.put(
          Math.round(cx + x),
          domeY + y,
          dist > domeR - 1
            ? PALETTE.ink
            : light > 0.9
              ? [255, 255, 255]
              : light > 0.5
                ? domePal[0]
                : light > 0.15
                  ? domePal[1]
                  : domePal[2],
        );
      }
    for (let x = -domeR * 1.4; x <= domeR * 1.4; x += 4)
      painter.put(Math.round(cx + x), domeY - Math.round(Math.sqrt(Math.max(0, domeR * domeR - (x / 1.4) ** 2)) * 0.6), domePal[2]);
  }
  // chimneys
  for (let k = 0; k < (style.chimneys ?? (kind === 'house' || kind === 'bighouse' ? 1 : 0)); k++) {
    const chimneyX = Math.round(W * (0.7 - k * 0.42)),
      chimneyY = wallTop - roofH + 4;
    if (isCottage) {
      /* (Gemini reference: brick chimneys, or grey stone with a dark cap) */
      const isBrick = o.brick ?? hash(o.x, o.y, 910) < 0.5,
        /* (o.brick: a chimney as the Gemini piece draws it, the Weather Tower's) */ chimneyPal = isBrick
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
      painter.rect(chimneyX - 1, chimneyY - 6, 11, 17, PALETTE.ink);
      for (let y = chimneyY - 3; y < chimneyY + 10; y++)
        for (let x = chimneyX; x < chimneyX + 9; x++) {
          const row = Math.floor((y - chimneyY) / 3),
            seam = (y - chimneyY + 30) % 3 === 2 || (x - chimneyX + (row & 1) * 2) % 4 === 0;
          painter.put(
            x,
            y,
            seam
              ? chimneyPal[0]
              : x < chimneyX + 2
                ? chimneyPal[2]
                : x > chimneyX + 6
                  ? mix(chimneyPal[1], chimneyPal[0], 0.4)
                  : chimneyPal[1],
          );
        }
      painter.rect(chimneyX - 1, chimneyY - 6, 11, 3, [58, 52, 50]);
      painter.rect(chimneyX, chimneyY - 6, 9, 1, [110, 104, 98]);
      painter.rect(chimneyX + 2, chimneyY - 5, 5, 1, [30, 26, 26]);
      continue;
    }
    painter.rect(chimneyX, chimneyY - 5, 9, 15, STONE[0]);
    painter.rect(chimneyX + 1, chimneyY - 4, 7, 13, STONE[2]);
    painter.rect(chimneyX + 1, chimneyY - 4, 7, 1, [200, 192, 180]);
    painter.rect(chimneyX, chimneyY - 6, 9, 2, [72, 64, 60]);
    painter.rect(chimneyX + 1, chimneyY - 6, 7, 1, [40, 34, 32]);
  }
  // the roof emblem: a green leaf on the healing center (was a Poké Ball: Sondre 2026-11-29, no designs from the games), the gym's type sign on a disc
  if (style.emblem) {
    const emblemX = Math.round(cx),
      emblemY = Math.round(wallTop - roofH * (style.dome ? 0.82 : 0.55)),
      emblemR = Math.min(8, Math.floor(roofH / 3));
    for (let y = -emblemR; y <= emblemR; y++)
      for (let x = -emblemR; x <= emblemR; x++) {
        const dist = Math.hypot(x, y * 1.15);
        if (dist > emblemR) continue;
        let color = dist > emblemR - 1.2 ? PALETTE.ink : [244, 236, 210];
        if (style.emblem === 'ball')
          color =
            dist > emblemR - 1.2
              ? PALETTE.ink
              : Math.abs(x + y * 0.6) < emblemR * 0.45 && Math.abs(x - y * 1.1) < emblemR * 0.75
                ? Math.abs(x - y) < 0.8
                  ? [40, 110, 60]
                  : [90, 190, 110]
                : [244, 244, 246]; // (the healing center's mark: a green leaf on white, an original sign, not a Poké Ball)
        else if (dist <= emblemR - 1.2) {
          const typeColor = {
            wing: [120, 170, 230],
            leaf: [90, 170, 80],
            drop: [60, 130, 220],
            sun: [240, 180, 60],
            flame: [240, 100, 40],
            gear: [150, 158, 172],
            eye: [170, 110, 220],
            flake: [150, 210, 245],
            badge: [240, 200, 72],
          }[style.emblem] || [240, 200, 72];
          const isInside =
            style.emblem === 'gear'
              ? (dist < emblemR * 0.55 || (dist < emblemR - 1.4 && Math.floor((Math.atan2(y, x) + 4) * 2.5) % 2 === 0)) && dist > 1.5
              : style.emblem === 'flake'
                ? Math.abs(x) < 1 || Math.abs(y) < 1 || Math.abs(Math.abs(x) - Math.abs(y)) < 1
                : style.emblem === 'eye'
                  ? Math.abs(y) < emblemR * 0.45 * Math.sqrt(1 - (x / emblemR) ** 2)
                  : style.emblem === 'flame'
                    ? y > -emblemR * 0.8 + Math.abs(x) * 0.9
                    : style.emblem === 'drop'
                      ? y > -emblemR + Math.abs(x) * 1.5
                      : true;
          color = isInside ? typeColor : [40, 40, 52];
          if (style.emblem === 'eye' && dist < 2) color = PALETTE.ink;
        }
        painter.put(emblemX + x, emblemY + y, color);
      }
  }
  // animated bits, drawn each frame over the sprite (x, y: the sprite's top-left on the map)
  const bits = [];
  if (style.turbine)
    bits.push((ctx, X, Y, frame) => {
      const hubX = X + Math.round(W * 0.78),
        hubY = Y + 4;
      ctx.fillStyle = '#9aa4b4';
      ctx.fillRect(hubX - 1, hubY, 2, 18);
      for (let k = 0; k < 3; k++) {
        const angle = frame * 0.06 + k * 2.094;
        ctx.strokeStyle = '#f4f6fa';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(hubX, hubY);
        ctx.lineTo(hubX + Math.cos(angle) * 9, hubY + Math.sin(angle) * 9);
        ctx.stroke();
      }
      ctx.fillStyle = '#3a4050';
      ctx.fillRect(hubX - 1, hubY - 1, 3, 3);
    });
  if (style.chimneys)
    bits.push((ctx, X, Y, frame) => {
      for (let k = 0; k < style.chimneys; k++) {
        const chimneyX = X + Math.round(W * (0.7 - k * 0.42)) + 4,
          chimneyY = Y + wallTop - roofH - 2;
        for (let i = 0; i < 4; i++) {
          const life = ((frame + i * 25 + k * 13) % 100) / 100;
          ctx.fillStyle = `rgba(${style.smoke || '200,200,205'},${(style.smoke ? 0.8 : 0.5) * (1 - life)})`;
          ctx.beginPath();
          ctx.arc(
            chimneyX + Math.sin((frame + i * 30) * 0.03) * 3 + life * 6,
            chimneyY - life * (style.smoke ? 34 : 26),
            2 + life * (style.smoke ? 7 : 5),
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
      }
    });
  if (style.lanterns)
    bits.push((ctx, X, Y, frame) => {
      for (const lanternX of [doorX - 10, doorX + 24]) {
        const glow = 0.6 + Math.sin(frame * 0.15 + lanternX) * 0.25,
          px = X + lanternX,
          py = Y + H - footingH - 22;
        ctx.fillStyle = `rgba(255,170,60,${0.25 * glow})`;
        ctx.beginPath();
        ctx.arc(px + 2, py + 3, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#3a2a20';
        ctx.fillRect(px, py - 2, 5, 1);
        ctx.fillStyle = `rgb(255,${Math.round(150 + 60 * glow)},70)`;
        ctx.fillRect(px, py, 5, 7);
        ctx.fillStyle = '#3a2a20';
        ctx.fillRect(px + 2, py + 7, 1, 13);
      }
    });
  return {
    cv: painter.done(),
    W,
    H,
    over,
    OH,
    extra: bits.length ? (ctx, X, Y, frame) => bits.forEach((bit) => bit(ctx, X, Y, frame)) : null,
  };
}

// ---------------------------------------------------------------- the whole map
// the story's state the painted pieces read (ow.js sets it each frame): the windmills' sails stop while Team Harness's clamp holds
export const WORLD_STATE = { sailsStill: false };
// the overworld's tree sprites, for the 2.5D battles' backdrop (web/view3d/index.js asterraBack)
export const owTrees = () => {
  const spriteSet = sprites();
  return { trees: spriteSet.treesR1.map((tree) => tree.cv), pines: spriteSet.pines };
}; // (canvases; Route 1's Gemini crowns)
/**
 * Paints a map's art once (ow.js keeps it on map.art): the ground as one canvas, and the things drawn each frame in depth order
 * with the player (trees, tall grass, houses, set pieces, rails...).
 * @param {object} map a map of maps.js: its tiles (map.at(tx, ty)), size in tiles (w, h), id, biome, objects...
 * @returns {{ ground: HTMLCanvasElement, items: Array<{ y: number, x?: number, h?: number, draw: Function }>, under: Function,
 *   sky: Function, W: number, H: number }} items: y is the foot's y in px, draw(ctx, frame, view) paints it; under(ctx, frame,
 *   view) is drawn over the ground before the items, sky(ctx, frame, view) over everything; W, H: the map's size in px
 */
export function paintMap(map) {
  const W = map.w * T,
    H = map.h * T,
    spriteSet = sprites(),
    items = [];
  const tileAt = (x, y) => map.at(Math.floor(x / T), Math.floor(y / T));
  // a smooth field over the tiles: 1 inside tiles of a kind, 0 outside, blended between tile centres (rounded corners), with a
  // wobble so no edge is a ruler line
  // (the blind judges, round 4: "a translucent coloured blob sits below most doors: blue in Emberfall, green in Ironvale, brown in
  //  Mistral". The one or two path tiles under a house's door were painted as an island of dirt on whatever ground the town has.
  //  They are walked on as before; they are no longer painted, the town's own ground runs up to the door)
  const doorStubs = new Set();
  if (!map.indoor) {
    const DIRT_TILES = 'pD=',
      isDirtTile = (tx, ty) => tx >= 0 && ty >= 0 && tx < map.w && ty < map.h && DIRT_TILES.includes(map.at(tx, ty));
    for (const obj of map.objects || []) {
      if (obj.door == null) continue;
      const belowY = obj.y + (obj.h || 1);
      for (let belowX = obj.x; belowX < obj.x + (obj.w || 1); belowX++) {
        if (!isDirtTile(belowX, belowY) || doorStubs.has(belowY * map.w + belowX)) continue;
        // a flood fill over the dirt from this tile below the door: a patch of at most two tiles is a stub
        const patch = [],
          seen = new Set([belowY * map.w + belowX]),
          stack = [[belowX, belowY]];
        while (stack.length && patch.length <= 2) {
          const [tx, ty] = stack.pop();
          patch.push([tx, ty]);
          for (const [dx, dy] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ])
            if (isDirtTile(tx + dx, ty + dy) && !seen.has((ty + dy) * map.w + tx + dx)) {
              seen.add((ty + dy) * map.w + tx + dx);
              stack.push([tx + dx, ty + dy]);
            }
        }
        if (patch.length <= 2 && !stack.length) for (const [tx, ty] of patch) doorStubs.add(ty * map.w + tx);
      }
    }
  }
  // field(tileChars, wobble, seed, bigWobble) -> (x, y) => value: the smooth field described above, about 1 inside the tiles whose
  // letter is in tileChars (door stubs left out) and 0 outside; wobble, bigWobble: how strong a fine and a broad noise bend its
  // edge; seed: the noise's seed
  const field =
    (tileChars, wobble = 0.14, seed = 0, bigWobble = 0) =>
    (x, y) => {
      const tileX = x / T - 0.5,
        tileY = y / T - 0.5,
        cellX = Math.floor(tileX),
        cellY = Math.floor(tileY),
        fracX = tileX - cellX,
        fracY = tileY - cellY;
      const cornerValue = (tx, ty) => {
        const col = Math.max(0, Math.min(map.w - 1, tx)),
          row = Math.max(0, Math.min(map.h - 1, ty));
        return tileChars.includes(map.at(col, row)) && !(doorStubs.size && doorStubs.has(row * map.w + col)) ? 1 : 0;
      }; // (the edge tile carries on past the map)
      const topLeft = cornerValue(cellX, cellY),
        topRight = cornerValue(cellX + 1, cellY),
        bottomLeft = cornerValue(cellX, cellY + 1),
        bottomRight = cornerValue(cellX + 1, cellY + 1);
      return (
        topLeft +
        (topRight - topLeft) * fracX +
        (bottomLeft - topLeft) * fracY +
        (topLeft - topRight - bottomLeft + bottomRight) * fracX * fracY +
        (smooth(x, y, 5, 70 + seed) - 0.5) * wobble * 2 +
        (bigWobble ? (smooth(x, y, 22, 170 + seed) - 0.5) * bigWobble * 2 : 0)
      );
    };
  const [ground, groundCtx] = makeCanvas(W, H),
    groundImage = groundCtx.createImageData(W, H),
    groundPixels = groundImage.data;
  // set(): write one opaque ground pixel (off the map: ignored); get(): read one as [r, g, b] (no bounds check)
  const set = (X, Y, color) => {
    if (X < 0 || Y < 0 || X >= W || Y >= H) return;
    const i = (Y * W + X) * 4;
    groundPixels[i] = color[0];
    groundPixels[i + 1] = color[1];
    groundPixels[i + 2] = color[2];
    groundPixels[i + 3] = 255;
  };
  const get = (X, Y) => {
    const i = (Y * W + X) * 4;
    return [groundPixels[i], groundPixels[i + 1], groundPixels[i + 2]];
  };
  const kind = new Uint8Array(W * H); // which kind of ground each pixel is (GL ids)
  let wallAtG = null; // (the raised ground's pixels, kept for the cave pass)
  // a soft contact shadow: an ellipse, darkest under the object, fading out (polish 2026-11-27: things sit on the ground)
  const contactShadow = (cx, cy, rx, ry, strength) => {
    for (let Y = Math.floor(cy - ry - 1); Y <= cy + ry + 1; Y++)
      for (let X = Math.floor(cx - rx - 1); X <= cx + rx + 1; X++) {
        const distSq = ((X + 0.5 - cx) / rx) ** 2 + ((Y + 0.5 - cy) / ry) ** 2;
        if (distSq <= 1) shadeAt(X, Y, strength * (1 - distSq * 0.6));
      }
  };
  const wallCrystals = [];
  // a soft shadow toward the ground's own dark tone (the town's green shade on grass, a warm brown on sand, blue on snow...)
  const shadeAt = (X, Y, strength) => {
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
                : SHADE[KIND_NAME[kind[Y * W + X]]] || PALETTE.shade,
        GEM_TEMPERATE.has(map.id) ? strength * 0.8 : strength,
      ),
    );
  }; // (Route 1, blind round 4: lighter cast shadows)   // (Duskhollow: night shadows, near black)

  if (map.indoor) paintIndoor(map, set);
  else {
    // the ground in layers: the biome's base everywhere, then each kind of ground over it with an organic edge (a smooth field
    // over its tiles, as the paths), the higher layer winning where two meet
    const baseKind = BIOME_BASE[map.biome] || 'grass',
      presentKinds = new Set();
    for (let ty = 0; ty < map.h; ty++)
      for (let tx = 0; tx < map.w; tx++) {
        const tileKind = TILE_GROUND[map.at(tx, ty)];
        if (tileKind && tileKind !== baseKind) presentKinds.add(tileKind);
      }
    const kinds = [...presentKinds].sort((a, b) => GL[b].layer - GL[a].layer);
    const fields = Object.fromEntries(
      kinds.map((kindName, layerIndex) => [
        kindName,
        field(
          Object.keys(TILE_GROUND)
            .filter((ch) => TILE_GROUND[ch] === kindName || (GL[kindName].under || '').includes(ch))
            .join(''),
          map.id === 'mossgrove' && kindName === 'dirt' ? 0.07 : (GL[kindName].wob ?? 0.14),
          /* (Mossgrove, blind round 1: Gemini's trail edges smooth and rounded, not jagged) */ layerIndex + 3,
          map.biome === 'cave' && ['water', 'deep', 'ice'].includes(kindName)
            ? 0.5
            : map.id === 'route6' && kindName === 'sand'
              ? 0.3 /* (round 4: "the island's grass is a perfect axis-aligned rectangle on the sand": Route 6's sand meets its grass and its sea in a slow wobble) */
              : GL[kindName].big || 0,
        ),
      ]),
    ); // (cave review: pools and ice in rounded shapes, not boxes)
    for (let Y = 0; Y < H; Y++)
      for (let X = 0; X < W; X++) {
        const x = X + 0.5,
          y = Y + 0.5,
          i = Y * W + X;
        let kindName = baseKind,
          fieldValue = 1;
        for (const candidate of kinds) {
          const value = fields[candidate](x, y);
          if (value > (GL[candidate].at ?? 0.5)) {
            kindName = candidate;
            fieldValue = value;
            break;
          }
        }
        if (kindName === 'sky' && baseKind === 'sky') {
          // (a peak in the sky: where two kinds of ground meet, the gap between their wobbly edges showed the sky as a bright blue fringe round every path. Inside the rock the gap takes the tile's own ground: the blind visual review, 2026-12-06, Highcrest Spire)
          const tx = X >> 4,
            ty = Y >> 4,
            SKY_KINDS = new Set(['sky', 'cloud', 'stormsky']),
            isLand = (col, row) => {
              const ch = map.at(col, row),
                tileKind = TILE_GROUND[ch];
              return ch != null && ch !== '.' && !SKY_KINDS.has(tileKind);
            };
          const landKindAt = (col, row) => {
              const tileKind = TILE_GROUND[map.at(col, row)];
              return tileKind && !SKY_KINDS.has(tileKind) && GL[tileKind] && kinds.includes(tileKind) ? tileKind : null;
            },
            landKind =
              landKindAt(tx, ty) || landKindAt(tx, ty + 1) || landKindAt(tx - 1, ty) || landKindAt(tx + 1, ty) || landKindAt(tx, ty - 1);
          if (
            landKind &&
            isLand(tx, ty) &&
            isLand(tx - 1, ty) &&
            isLand(tx + 1, ty) &&
            isLand(tx, ty - 1) &&
            isLand(tx, ty + 1) &&
            isLand(tx - 1, ty - 1) &&
            isLand(tx + 1, ty - 1) &&
            isLand(tx - 1, ty + 1) &&
            isLand(tx + 1, ty + 1)
          ) {
            kindName = landKind;
            fieldValue = 1;
          }
        }
        kind[i] = GL[kindName].id;
        set(X, Y, GL[kindName].px(x, y, X, Y, fieldValue, fields, map));
      }
    // water's edge (polish 2026-11-27): the land above a pond or river gets a dark lip and throws a soft shadow onto the water; on the
    // other sides a broken line of foam, then lighter shallows: banks, not a cut line
    if (presentKinds.has('water')) {
      const isWater = (i) => kind[i] === GL.water.id || kind[i] === GL.deep.id;
      const srcPixels = new Uint8ClampedArray(groundPixels),
        getSrc = (X, Y) => {
          const i = (Y * W + X) * 4;
          return [srcPixels[i], srcPixels[i + 1], srcPixels[i + 2]];
        };
      const sandUp = new Uint8Array(W * H); // water pixels: how far up the sand of a beach is (0: no beach within 24 px)
      for (let Y = 2; Y < H - 2; Y++)
        for (let X = 0; X < W; X++) {
          const i = Y * W + X;
          if (!isWater(i)) continue;
          for (let k = 1; k <= 24 && Y - k >= 0; k++)
            if (!isWater(i - k * W)) {
              if (KIND_NAME[kind[i - k * W]] === 'sand') sandUp[i] = k;
              break;
            }
        }
      for (let Y = 2; Y < H - 2; Y++)
        for (let X = 2; X < W - 2; X++) {
          const i = Y * W + X;
          if (!isWater(i) && KIND_NAME[kind[i]] === 'sand' && map.biome !== 'cave' && !GEM_TEMPERATE.has(map.id)) {
            /* (Route 1, blind round 3: its pond's sand stays pale cream to the water) */ let waterDown = 0;
            for (let k = 1; k <= 16 && Y + k < H; k++)
              if (isWater(i + k * W)) {
                waterDown = k;
                break;
              } /* (Gemini reference: a golden wet band above the surf) */
            if (waterDown)
              set(
                X,
                Y,
                mix(
                  getSrc(X, Y),
                  hash(X, Y, 923) < 0.08 ? PALETTE.sandD : PALETTE.sandWet,
                  map.id === 'brackwater' && X > W * 0.44 + 30
                    ? waterDown <= 2
                      ? 0.9
                      : Math.max(0, 0.6 * (1 - (waterDown - 2) / 5))
                    : waterDown <= 3
                      ? 0.95
                      : 0.85 * (1 - (waterDown - 3) / 14) + 0.1,
                ),
              );
            continue;
          } /* (Brackwater, Gemini replica: a thin darker wet line at the water, not a wide golden band) */
          if (!isWater(i)) {
            if (map.biome === 'cave' && (isWater(i + W) || isWater(i - 1) || isWater(i + 1) || isWater(i - W) || isWater(i + 2 * W)))
              set(X, Y, mix(getSrc(X, Y), [30, 26, 24], 0.45));
            else if (
              (isWater(i + W) || isWater(i - 1) || isWater(i + 1) || isWater(i - W)) &&
              KIND_NAME[kind[i]] !== 'sand' &&
              KIND_NAME[kind[i]] !== 'dirt'
            )
              set(
                X,
                Y,
                mix(
                  getSrc(X, Y),
                  map.id === 'route2' ? [88, 120, 96] : map.id === 'route3' || map.id === 'route4' ? [62, 84, 36] : [86, 62, 34],
                  map.id === 'route2' ? 0.85 : map.id === 'route3' || map.id === 'route4' ? 0.7 : 0.6,
                ) /* (Route 4, blind round 1: Gemini's marsh banks a dark olive line, not brown earth) */ /* (Route 3: a dark olive outline round the pond) */,
              ); /* (Route 2, blind round 2: Gemini rings its pond with a grey-green outline, not brown earth) */
            else if (isWater(i + 2 * W) && KIND_NAME[kind[i]] === 'grass') set(X, Y, mix(getSrc(X, Y), [54, 86, 40], 0.45));
            continue;
          }
          // a beach (Gemini reference, Brackwater shore): a white surf line on the sand, then turquoise shallows with broken wave crests,
          // fading into the deep blue
          if (map.biome !== 'cave' && sandUp[i] && !GEM_TEMPERATE.has(map.id)) {
            /* (Route 1, Gemini replica: river and pond are flat; the shallows under each sandy bit of bank read as bright vertical streaks, like falls) */ let beachDist = 99;
            for (let dx = -8; dx <= 8; dx++) {
              const sandDist = sandUp[i + dx];
              if (sandDist) beachDist = Math.min(beachDist, sandDist + Math.abs(dx) * 0.7);
            }
            beachDist = Math.round(beachDist); /* (the distance to the beach, blurred sideways: no streaks under a step in the shore) */
            {
              const crest = 8 + Math.round(Math.sin(X * 0.13 + Y * 0.02) * 2 + (hash(X >> 3, 0, 921) - 0.5) * 2);
              const bayBlend = map.id === 'brackwater' ? Math.max(0, Math.min(1, (X - W * 0.44 - Math.sin(Y * 0.05) * 24) / 60)) : 0,
                bayColor =
                  bayBlend &&
                  (beachDist <= 1
                    ? BAYER[(Y & 3) * 4 + (X & 3)] < 0.5
                      ? mix(getSrc(X, Y), PALETTE.foam, 0.85)
                      : mix(getSrc(X, Y), [120, 170, 196], 0.6)
                    : mix(getSrc(X, Y), [72, 134, 171], 0.75 * Math.max(0, 1 - (beachDist - 2) / 12))); // (Brackwater, Gemini replica: east of the middle a thin broken surf line, a short lighter band, then the flat deep bay, no wave crests; west of it Gemini keeps its surf and teal shallows, the shared beach; blended over 60 px)
              if (bayBlend >= 1) {
                set(X, Y, bayColor);
                continue;
              }
              if (beachDist <= 2)
                set(
                  X,
                  Y,
                  BAYER[(Y & 3) * 4 + (X & 3)] < (beachDist === 1 ? 0.95 : 0.6) ? PALETTE.foam : mix(getSrc(X, Y), PALETTE.foam, 0.6),
                );
              else {
                let color = mix(
                  getSrc(X, Y),
                  map.id === 'route6' && lagoonQ(map, X, Y) < 1
                    ? [120, 220, 230]
                    : map.id === 'pearlcove'
                      ? [70, 204, 226]
                      : [80, 176, 196],
                  0.9 * (1 - (beachDist - 2) / 26),
                );
                /* (Route 6, blind round 1: in a lagoon the band under the sand is lighter than the lagoon, as Gemini's) */ /* (Pearlcove: a brighter cyan band under its south beach, Gemini's bottom row) */ if (
                  beachDist <= 5
                )
                  color = mix(color, PALETTE.foam, 0.4 - beachDist * 0.05);
                if (beachDist === crest && hash(X >> 2, Y >> 3, 922) < 0.55) color = mix(color, PALETTE.foam, 0.8);
                set(X, Y, color);
              }
              if (bayBlend) {
                const pixelIndex = (Y * W + X) * 4;
                set(X, Y, mix([groundPixels[pixelIndex], groundPixels[pixelIndex + 1], groundPixels[pixelIndex + 2]], bayColor, bayBlend));
              }
              continue;
            }
          }
          if (map.id === 'sourmire') {
            // (Sourmire: the pools lie below the bog: a peat bank face under the grass, a glowing toxic rim where the water meets it)
            const rimGlow = mix([206, 156, 255], [176, 255, 176], bogGreen(X, Y));
            // bankUp: how many px up the land is (0: farther than 11); sideDist below: how far the nearest land is beside or below
            let bankUp = 0;
            for (let k = 1; k <= 11 && Y - k >= 0; k++)
              if (!isWater(i - k * W)) {
                bankUp = k;
                break;
              }
            if (bankUp && 'x='.includes(map.at(X >> 4, (Y - bankUp) >> 4))) {
              set(
                X,
                Y,
                bankUp <= 2
                  ? mix(getSrc(X, Y), [10, 6, 20], 0.55)
                  : bankUp === 3
                    ? rimGlow
                    : mix(getSrc(X, Y), rimGlow, bankUp === 4 ? 0.4 : 0.1),
              );
              continue;
            } // (under the island's own bank face: its shadow and the glowing rim only)
            if (bankUp) {
              set(
                X,
                Y,
                bankUp === 1
                  ? BOGCLIFF[4]
                  : bankUp <= 7
                    ? bankUp <= 3 && hash(X, 0, 1557) < 0.35
                      ? GL.grass.px(X + 0.5, Y + 0.5, X, Y, 1, null, map)
                      : BOGCLIFF[(X + (bankUp >> 1)) % 6 === 0 ? 1 : bankUp === 7 ? 1 : (Y + (X >> 2)) % 3 === 0 ? 3 : 2]
                    : bankUp === 8
                      ? BOGCLIFF[0]
                      : bankUp === 9
                        ? mix(getSrc(X, Y), [10, 6, 20], 0.5)
                        : bankUp === 10
                          ? rimGlow
                          : mix(getSrc(X, Y), rimGlow, 0.45),
              );
              continue;
            } // (a lit lip, a brown earth face, a dark foot, the glowing rim)
            let sideDist = 0;
            for (let k = 1; k <= 3; k++)
              if (!isWater(i - k) || !isWater(i + k) || (Y + k < H && !isWater(i + k * W))) {
                sideDist = k;
                break;
              }
            if (sideDist) set(X, Y, sideDist === 1 ? BOGCLIFF[1] : sideDist === 2 ? rimGlow : mix(getSrc(X, Y), rimGlow, 0.45));
            continue;
          }
          if (map.id === 'glimmerglade') {
            // (Glimmer Glade, Gemini's Fairy design: the stream sits a hair below the lawn: a thin brown earth lip, a pale shallows line)
            let bankUp = 0;
            for (let k = 1; k <= 12; k++)
              if (!isWater(i - k * W)) {
                bankUp = k;
                break;
              }
            let sideDist = 0;
            for (let k = 1; k <= 3 && !sideDist; k++)
              if (!isWater(i - k) || !isWater(i + k) || (Y + k < H && !isWater(i + k * W))) sideDist = k; // (blind round 1: the banks drawn as a short earth face, the water sitting lower)
            {
              let westDist = 0;
              for (let k = 1; k <= 10; k++)
                if (!isWater(i - k)) {
                  westDist = k;
                  break;
                }
              if (westDist && Y > 14 * T && bankUp !== 1) {
                set(
                  X,
                  Y,
                  westDist === 1
                    ? [92, 150, 60]
                    : westDist <= 7
                      ? (Y >> 1) % 5 === 0
                        ? [100, 68, 38]
                        : westDist === 2
                          ? [158, 116, 66]
                          : westDist > 5
                            ? [112, 78, 44]
                            : [134, 94, 54]
                      : westDist === 8
                        ? [62, 42, 24]
                        : mix(getSrc(X, Y), [16, 50, 96], westDist === 9 ? 0.5 : 0.25),
                );
                continue;
              }
            } /* (blind round 2: the lower stream's west bank a short earth face, seen from the east) */
            if (bankUp) {
              set(
                X,
                Y,
                bankUp === 1
                  ? [92, 150, 60]
                  : bankUp <= 8
                    ? (X + (bankUp >> 1)) % 7 === 0
                      ? [100, 68, 38]
                      : bankUp === 2
                        ? [158, 116, 66]
                        : bankUp > 6
                          ? [112, 78, 44]
                          : [134, 94, 54]
                    : bankUp === 9
                      ? [62, 42, 24]
                      : mix(getSrc(X, Y), [16, 50, 96], bankUp === 10 ? 0.5 : 0.25),
              );
              continue;
            } /* (blind round 4: about half a tile; round 8: taller, a shadow line at the water) */ /* (blind round 2: a thinner face) */
            if (sideDist) {
              set(X, Y, sideDist === 1 ? [96, 66, 36] : sideDist === 2 ? [134, 94, 54] : mix(getSrc(X, Y), [20, 60, 110], 0.3));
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
            const hasGorgeBanks = map.id === 'breakstone' || map.id === 'mirrormere',
              rockPal =
                map.id === 'duskhollow'
                  ? DUSKCLIFF
                  : map.id === 'wyrmscale'
                    ? WYRMCLIFF
                    : map.id === 'mirrormere'
                      ? MMCLIFF
                      : hasGorgeBanks
                        ? BRKCLIFF
                        : DARKCLIFF,
              bankDepth =
                map.id === 'wyrmscale' ? 18 : map.id === 'mirrormere' ? 12 : hasGorgeBanks ? 12 : map.id === 'duskhollow' ? 10 : 6,
              sideDepth = map.id === 'duskhollow' ? 4 : map.id === 'mirrormere' ? 7 : map.id === 'wyrmscale' || hasGorgeBanks ? 7 : 2;
            let bankUp = 0;
            for (let k = 1; k <= bankDepth; k++)
              if (!isWater(i - k * W)) {
                bankUp = k;
                break;
              }
            if (bankUp && (map.id === 'wyrmscale' || hasGorgeBanks)) {
              const column = Math.floor((X + hash(X >> 3, 0, 1636) * 5) / 9),
                columnRand = hash(column, 0, 1637);
              set(
                X,
                Y,
                bankUp <= 2
                  ? GL.grass.px(X + 0.5, Y + 0.5, X, Y, 1, null, map)
                  : bankUp === 3
                    ? rockPal[4]
                    : bankUp >= bankDepth - 1
                      ? BAYER[(Y & 3) * 4 + (X & 3)] < 0.6
                        ? [226, 246, 250]
                        : rockPal[0]
                      : bankUp >= bankDepth - 3
                        ? rockPal[0]
                        : (X + Math.floor(hash(X >> 3, 0, 1636) * 5)) % 9 === 0
                          ? rockPal[0]
                          : mix(rockPal[columnRand < 0.35 ? 1 : columnRand < 0.8 ? 2 : 3], rockPal[0], (bankUp - 3) / (bankDepth * 1.6)),
              );
              continue;
            } // (Wyrmscale, blind round 2: the gorge's banks: a grass lip, a face of sandstone columns, a wet dark foot and a foam line)
            if (bankUp) {
              set(
                X,
                Y,
                bankUp === 1
                  ? rockPal[0]
                  : bankUp <= bankDepth - 2
                    ? rockPal[bankUp === 2 ? 3 : (X + (bankUp >> 1)) % 5 === 0 ? 1 : 2]
                    : mix(getSrc(X, Y), [16, 28, 48], 0.55),
              );
              continue;
            }
            let sideDist = 0;
            for (let k = 1; k <= sideDepth; k++)
              if (!isWater(i - k) || !isWater(i + k)) {
                sideDist = k;
                break;
              }
            if (sideDist) {
              set(X, Y, sideDist === 1 ? rockPal[0] : rockPal[sideDist === 2 ? 3 : 2]);
              continue;
            }
          }
          if (map.id === 'route4') {
            // (Route 4, blind round 1: Gemini's marsh pools: a thin dotted pale rim, a sliver of light teal, then the bluer bank water; no foam at the bridges)
            {
              let up = 0;
              for (let k = 1; k <= 7; k++)
                if (!isWater(i - k * W)) {
                  up = k;
                  break;
                }
              if (up) {
                set(X, Y, up === 1 ? [62, 70, 38] : mix(getSrc(X, Y), [12, 38, 66], 0.5 * (1 - (up - 2) / 6)));
                continue;
              }
            } // (Route 4, blind round 4: under a north bank a solid dark lip and a shadow band on the water: the bank sits a hair above the pool)
            let edgeDist = 0;
            for (let k = 1; k <= 4 && !edgeDist; k++)
              if (!isWater(i - k) || !isWater(i + k) || !isWater(i - k * W) || (Y + k < H && !isWater(i + k * W))) edgeDist = k;
            if (edgeDist === 1) set(X, Y, BAYER[(Y & 3) * 4 + (X & 3)] < 0.45 ? [156, 188, 176] : [56, 98, 100]);
            else if (edgeDist === 2) set(X, Y, mix(getSrc(X, Y), [72, 142, 158], 0.45));
            else if (edgeDist) set(X, Y, mix(getSrc(X, Y), [36, 92, 126], edgeDist === 3 ? 0.3 : 0.15));
            continue;
          }
          if (GEM_TEMPERATE.has(map.id)) {
            // (Route 1, blind round 3: Gemini's flat water: a thin pale rim and a soft lighter-teal shallows band all round, no foam, no streaks)
            let edgeDist = 0;
            for (let k = 1; k <= 6 && !edgeDist; k++)
              if (!isWater(i - k) || !isWater(i + k) || !isWater(i - k * W) || (Y + k < H && !isWater(i + k * W))) edgeDist = k;
            const isLowEdge =
              !isWater(i + W) ||
              !isWater(i + 1) ||
              !isWater(
                i + 2 * W,
              ); /* (blind round 4: a dark dotted lip on the south and east edges, so the water sits a hair below the bank) */
            if (map.id === 'route3') {
              const westEdge = !isWater(i - 1) ? 1 : !isWater(i - 2) ? 2 : 0;
              if (westEdge) {
                set(
                  X,
                  Y,
                  westEdge === 1 ? [44, 60, 62] : hash(X, Y >> 1, 1720) < 0.4 ? [176, 214, 232] : mix(getSrc(X, Y), [20, 48, 84], 0.45),
                );
                continue;
              }
              /* (blind round 5: the west bank a short dark face with light shimmer: the water sits a little below the grass) */ if (
                edgeDist === 1
              )
                set(X, Y, BAYER[(Y & 3) * 4 + (X & 3)] < 0.6 ? [66, 96, 110] : [84, 122, 150]);
              else if (edgeDist <= 3) set(X, Y, mix(getSrc(X, Y), [22, 58, 100], edgeDist === 2 ? 0.3 : 0.15));
              continue;
            } /* (blind round 3: a darker blue band just inside the bank line, no light line) */ // (Route 3, Gemini replica: flat steel blue, a thin blue-grey rim, one lighter line, no shallows band)
            if (map.id === 'mossgrove') {
              if (edgeDist === 1) set(X, Y, BAYER[(Y & 3) * 4 + (X & 3)] < 0.55 ? [150, 172, 170] : [70, 96, 100]);
              else if (edgeDist === 2) set(X, Y, mix(getSrc(X, Y), [20, 52, 92], 0.3));
              else if (edgeDist === 3) set(X, Y, mix(getSrc(X, Y), [20, 52, 92], 0.12));
              continue;
            } // (Mossgrove, blind round 1: Gemini's stream a clear darker blue, a thin dotted pale rim, no shallows band)
            if (map.id === 'route2') {
              if (edgeDist)
                set(
                  X,
                  Y,
                  edgeDist === 1
                    ? BAYER[(Y & 3) * 4 + (X & 3)] < 0.7
                      ? [92, 116, 98]
                      : [78, 100, 88]
                    : edgeDist === 2
                      ? mix(getSrc(X, Y), [112, 162, 206], 0.4)
                      : mix(getSrc(X, Y), [80, 136, 200], 0.25 * (1 - (edgeDist - 3) / 4)),
                );
              /* (blind round 3: the outline a grey stone rim, one pixel of light blue inside it) */ continue;
            } // (Route 2, blind round 2: a light blue inner line inside the grey-green outline, then the clear blue)
            if (edgeDist)
              set(
                X,
                Y,
                edgeDist === 1
                  ? isLowEdge
                    ? BAYER[(Y & 3) * 4 + (X & 3)] < 0.6
                      ? [46, 62, 54]
                      : [70, 92, 84]
                    : mix(getSrc(X, Y), [170, 200, 200], 0.5)
                  : isLowEdge && edgeDist === 2
                    ? mix(getSrc(X, Y), [24, 56, 92], 0.35)
                    : mix(getSrc(X, Y), [84, 144, 160], 0.42 * (1 - (edgeDist - 2) / 5)),
              );
            continue;
          }
          let up = 0;
          for (let k = 1; k <= 3; k++)
            if (!isWater(i - k * W)) {
              up = k;
              break;
            }
          if (up) {
            set(X, Y, mix(getSrc(X, Y), [28, 58, 120], [0, 0.42, 0.26, 0.12][up]));
            continue;
          }
          const isAtBank = !isWater(i - 1) || !isWater(i + 1) || !isWater(i + W),
            isNearBank = !isWater(i - 2) || !isWater(i + 2) || !isWater(i + 2 * W);
          const isNearBridge =
            map.at(Math.floor(X / T) - 1, Math.floor(Y / T)) === 'B' ||
            map.at(Math.floor(X / T) + 1, Math.floor(Y / T)) === 'B' ||
            map.at(Math.floor(X / T), Math.floor(Y / T) - 1) === 'B' ||
            map.at(Math.floor(X / T), Math.floor(Y / T) + 1) === 'B';
          const isBySand = KIND_NAME[kind[i - 1]] === 'sand' || KIND_NAME[kind[i + 1]] === 'sand' || KIND_NAME[kind[i + W]] === 'sand';
          if (isAtBank && isBySand && map.biome !== 'cave')
            set(X, Y, BAYER[(Y & 3) * 4 + (X & 3)] < 0.8 ? PALETTE.foam : mix(getSrc(X, Y), PALETTE.foam, 0.5));
          else if (isAtBank && map.id === 'sparkfield') set(X, Y, BAYER[(Y & 3) * 4 + (X & 3)] < 0.75 ? PALETTE.foam : [170, 220, 245]);
          else if (isNearBank && map.id === 'sparkfield' && hash(X >> 1, Y >> 1, 1140) < 0.5)
            set(X, Y, mix(getSrc(X, Y), PALETTE.foam, 0.6));
          else if (isAtBank)
            set(
              X,
              Y,
              map.biome === 'cave'
                ? [12, 22, 32]
                : isNearBridge
                  ? BAYER[(Y & 3) * 4 + (X & 3)] < 0.7
                    ? PALETTE.foam
                    : mix(getSrc(X, Y), PALETTE.foam, 0.5)
                  : BAYER[(Y & 3) * 4 + (X & 3)] < 0.4
                    ? mix(getSrc(X, Y), PALETTE.foam, 0.45)
                    : [96, 70, 40],
            ); /* (reference B: earthy banks, foam only where water meets a bridge) */
          else if (isNearBank)
            set(X, Y, mix(getSrc(X, Y), [20, 50, 70], 0.3)); /* (blind A/B round 1: ponds flat deep teal with a thin dark rim) */
        }
    }
    // lava: rock bridges where a path crosses it (stone slabs, inked edges, a shadow on the lava below) and a glow on its banks
    if (presentKinds.has('lava')) {
      const isLavaPx = (i) => KIND_NAME[kind[i]] === 'lava';
      const nearLavaTile = (tx, ty) =>
        [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].some(([dx, dy]) => map.at(tx + dx, ty + dy) === 'l');
      for (let ty = 0; ty < map.h; ty++)
        for (let tx = 0; tx < map.w; tx++) {
          const isCinderhorn = map.id === 'cinderhorn',
            slabPal = isCinderhorn
              ? [
                  [150, 138, 118],
                  [204, 192, 168],
                  [230, 220, 198],
                ]
              : STONE; // (Mt. Cinderhorn, Gemini replica: every road a causeway of pale cobbles, not only where it crosses the lava)
          if (map.at(tx, ty) !== 'p' || !(nearLavaTile(tx, ty) || isCinderhorn)) continue;
          for (let y = 0; y < T; y++)
            for (let x = 0; x < T; x++) {
              const X = tx * T + x,
                Y = ty * T + y,
                i = Y * W + X,
                slab = Math.floor((X + (Math.floor(Y / 5) % 2) * 4) / 8),
                isSeam = Y % 5 === 4 || (X + (Math.floor(Y / 5) % 2) * 4) % 8 === 0;
              kind[i] = GL.dirt.id;
              if (isCinderhorn) {
                const cobbleW = 9,
                  cobbleH = 7,
                  cellX = Math.floor(X / cobbleW),
                  cellY = Math.floor(Y / cobbleH);
                // the distances to the nearest and the second-nearest jittered cell centre (as in every stone pattern below): where
                // the two are close (a small gap) the pixel lies on a joint between two stones
                let nearest = 1e9,
                  second = 1e9,
                  center = null; // (rounded cobbles, lit top-left, dark joints)
                for (let dy = -1; dy <= 1; dy++)
                  for (let dx = -1; dx <= 1; dx++) {
                    const gridX = cellX + dx,
                      gridY = cellY + dy,
                      cx = (gridX + hash(gridX, gridY, 241)) * cobbleW,
                      cy = (gridY + hash(gridX, gridY, 242)) * cobbleH,
                      dist = Math.hypot((X - cx) * 0.8, Y - cy);
                    if (dist < nearest) {
                      second = nearest;
                      nearest = dist;
                      center = [cx, cy];
                    } else if (dist < second) second = dist;
                  }
                const gap = second - nearest,
                  light = 0.5 - ((X - center[0]) * 0.5 + (Y - center[1]) * 0.7) / 5;
                set(
                  X,
                  Y,
                  gap < 1.2
                    ? [112, 100, 84]
                    : gap < 2
                      ? slabPal[0]
                      : light > 0.75
                        ? slabPal[2]
                        : light > 0.3
                          ? mix(slabPal[1], slabPal[2], 0.5)
                          : slabPal[1],
                );
                const isParapetLeft = map.at(tx - 1, ty) === 'l' && x < 4,
                  isParapetRight = map.at(tx + 1, ty) === 'l' && x >= T - 4; // (blind round 1: a low stone parapet along the bridge's sides over the lava)
                if (isParapetLeft || isParapetRight) {
                  const parapetX = isParapetLeft ? x : T - 1 - x;
                  set(
                    X,
                    Y,
                    parapetX === 0
                      ? [40, 32, 28]
                      : parapetX === 3
                        ? [96, 86, 72]
                        : Y % 8 === 0
                          ? [120, 110, 94]
                          : parapetX === 1
                            ? [238, 230, 212]
                            : slabPal[1],
                  );
                }
                continue;
              }
              set(
                X,
                Y,
                isSeam
                  ? slabPal[0]
                  : hash(slab, Math.floor(Y / 5), 240) < 0.3
                    ? slabPal[1]
                    : y < 2
                      ? slabPal[2]
                      : mix(slabPal[1], slabPal[2], 0.5),
              );
            }
        }
      // inked edges where a bridge meets lava, its shadow on the lava under it, and the banks' glow
      for (let Y = 1; Y < H - 1; Y++)
        for (let X = 1; X < W - 1; X++) {
          const i = Y * W + X;
          if (isLavaPx(i)) {
            if (!isLavaPx(i - W) && KIND_NAME[kind[i - W]] === 'dirt' && map.at(Math.floor(X / T), Math.floor((Y - 1) / T)) === 'p') {
              set(X, Y, [60, 20, 10]);
              set(X, Y + 1, mix(get(X, Y + 1), [60, 20, 10], 0.5));
            }
            continue;
          }
          if (
            KIND_NAME[kind[i]] === 'dirt' &&
            map.at(Math.floor(X / T), Math.floor(Y / T)) === 'p' &&
            (isLavaPx(i - 1) || isLavaPx(i + 1) || isLavaPx(i + W))
          ) {
            set(X, Y, PALETTE.ink);
            continue;
          }
          let lavaDist = 9;
          for (let k = 1; k <= 3 && lavaDist > 3; k++)
            if (isLavaPx(i - k) || isLavaPx(i + k) || isLavaPx(i - k * W) || isLavaPx(i + k * W)) lavaDist = k;
          if (lavaDist <= 3) set(X, Y, mix(get(X, Y), [232, 96, 30], 0.42 - lavaDist * 0.11));
        }
    }
    // raised ground (cliffs, cave walls) as a smooth shape over its tiles (the tiles still decide what blocks): every wall pixel
    // with open ground a few pixels below it is front face (strata, cracks, darker toward its foot), the rest is its top (lit,
    // boulders seen from above in caves, the biome's ground on cliffs), an ink line round it and a soft shadow at its foot
    const wallField =
        map.biome === 'cave'
          ? field('xC', 0.26, 99, 0.3)
          : map.id === 'sourmire'
            ? field('xC', 0.12, 99, 0.3)
            : field('xC', 0.16, 99, 0.06),
      /* (Sourmire: the island's banks rounded) */ wallMask = new Uint8Array(W * H),
      wallKind = new Uint8Array(W * H);
    // wallMask: 1 on raised-ground pixels; wallKind: 1 on a cliff, 2 on a cave wall (a 'C' tile, or any wall in a cave)
    wallAtG = wallMask;
    if (map.id === 'mirrormere') {
      const MS = map.scaledBy || 1;
      for (let Y = 0; Y < 8 * T * MS; Y++)
        for (let X = 0; X < 16 * T * MS; X++) {
          const rimTop = Math.max(0.9, 6.8 - (0.65 * X) / (T * MS)) * T * MS + (smooth(X, 0, 6, 1921) - 0.5) * 3,
            i = Y * W + X;
          wallMask[i] = Y >= rimTop && Y < rimTop + 3 * T * MS ? 1 : 0;
          wallKind[i] = wallMask[i];
        }
    } // (MS: the spacing scale, docs/adventure/SPACING.md)   // (Mirrormere, blind round 2: the high rim in the top-left one clean diagonal, not tile steps)
    for (let Y = 0; Y < H; Y++)
      for (let X = 0; X < W; X++) {
        const value = wallField(X + 0.5, Y + 0.5);
        if (value > 0.5) {
          wallMask[Y * W + X] = 1;
          wallKind[Y * W + X] = tileAt(X, Y) === 'C' || map.biome === 'cave' ? 2 : 1;
        }
      }
    // (off the map's sides and top it counts as wall, below its bottom as open ground)
    const isWallAt = (X, Y) => X < 0 || X >= W || Y < 0 || (Y < H && wallMask[Y * W + X]);
    // which map this is, for the per-map looks below; hasTallFaces: the maps whose cliffs stand tall (FACE 44 px); isRoute8Rock:
    // Route 8 and Mt. Cinderhorn, which share their rock
    const isSparkfield = map.id === 'sparkfield',
      isDuskhollow = map.id === 'duskhollow',
      isSourmire = map.id === 'sourmire',
      isWyrmscale = map.id === 'wyrmscale',
      isBreakstone = map.id === 'breakstone',
      isMirrormere = map.id === 'mirrormere',
      isEmberfall = map.id === 'emberfall',
      isIronvale = map.id === 'ironvale',
      isMistral = map.id === 'mistral',
      isFrostmere = map.id === 'frostmere',
      hasTallFaces =
        isSparkfield ||
        isDuskhollow ||
        isSourmire ||
        isWyrmscale ||
        isBreakstone ||
        isMirrormere ||
        isEmberfall ||
        isIronvale ||
        isMistral ||
        isFrostmere,
      isThornwick = map.id === 'thornwick',
      isRoute8Rock = map.id === 'route8' || map.id === 'cinderhorn',
      isCurbRow = (Y) => map.id === 'cinderhorn' || Y >= 21 * T * (map.scaledBy || 1), // (Mt. Cinderhorn, Gemini replica: every rim a low stone curb)
      // (blind round 3: tall cliffs only in the north; from row 21 the rims are curbs)
      // curbColor(X, Y, scale): the colour at (X, Y) of a curb of rounded stones on a jittered grid of 8 x 6 px cells (times scale)
      curbColor = (X, Y, scale = 1) => {
        const cellW = 8 * scale,
          cellH = 6 * scale,
          cellX = Math.floor(X / cellW),
          cellY = Math.floor(Y / cellH);
        let nearest = 1e9,
          second = 1e9,
          center = null; // (Route 8, Gemini replica, blind round 2: the south half's plateau edges a curb of pale rounded stones, dark gaps between them)
        for (let j = -1; j <= 1; j++)
          for (let k = -1; k <= 1; k++) {
            const gridX = cellX + k,
              gridY = cellY + j,
              cx = (gridX + hash(gridX, gridY, 1735)) * cellW,
              cy = (gridY + hash(gridX, gridY, 1736)) * cellH,
              dist = Math.hypot((X - cx) * 0.8, Y - cy);
            if (dist < nearest) {
              second = nearest;
              nearest = dist;
              center = [cx, cy];
            } else if (dist < second) second = dist;
          }
        const gap = second - nearest,
          light = 0.55 - ((X - center[0]) * 0.5 + (Y - center[1]) * 0.7) / (4 * scale);
        return gap < 1.3 ? R8RIM[0] : gap < 2.3 ? R8RIM[1] : R8RIM[light > 0.85 ? 4 : light > 0.45 ? 3 : 2];
      },
      FACE = hasTallFaces ? 44 : map.id === 'route7' ? 15 : isThornwick ? 40 : 11,
      topPal = map.biome === 'snow' ? SNOW : map.biome === 'desert' ? DESERT : map.biome === 'volcano' ? VOLC : null;
    // (Thornwick, Gemini replica: the rim and the ruins' outcrop drawn as faces of stacked sandstone boulders, lit top-left, dark gaps between)
    const twRock = (X, Y) => {
      const cellCenter = (gx, gy) => [gx * 10 + hash(gx, gy, 2045) * 10, gy * 15 + hash(gx, gy, 2046) * 15];
      let nearest = 1e9,
        second = 1e9,
        best = null;
      const cellX = Math.floor(X / 10),
        cellY = Math.floor(Y / 15);
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const [cx, cy] = cellCenter(cellX + i, cellY + j),
            dist = Math.hypot(X - cx, (Y - cy) * 0.55);
          if (dist < nearest) {
            second = nearest;
            nearest = dist;
            best = [cx, cy, cellX + i, cellY + j];
          } else if (dist < second) second = dist;
        }
      const edge = second - nearest,
        boulderRand = hash(best[2], best[3], 2041),
        light = 0.5 - ((X - best[0]) * 0.6 + (Y - best[1]) * 0.6) / 6 + (smooth(X, Y, 3, 2047) - 0.5) * 0.3; // (round 7: the faces read as a wall seen from above, the same tone as the sand: darker overall, only the boulder tops lit)   // (blind-round prep: upright rock columns, not round cobbles (it read as a stone wall), lit on the left, thin cracks between (blind round 1: still cobble-like; the shared strata blended in; round 2: each boulder lit on its top-left, dark in its cracks, for more contrast), as Gemini's c0_r0 / c1_r0 faces)
      return edge < 0.6 + boulderRand * 0.3
        ? TWCLIFF[1]
        : edge < 1.5
          ? mix(TWCLIFF[1], TWCLIFF[2], 0.5)
          : TWCLIFF[light > 0.95 ? 4 : light > 0.58 ? 3 : light > 0.2 ? 2 : 1];
    };
    const twTop = (X, Y) => mix(band(topPal, X, Y, 10, 84), twPre([226, 184, 118]), 0.75); // (the rim's top: a paler, duller sand than the town, Gemini 206,158,82; blind round 9: lighter than the town's sand, not darker)
    const TWSTONE = [
        [36, 34, 34],
        [62, 58, 56],
        [90, 85, 80],
        [120, 114, 107],
        [152, 146, 138],
      ].map(twPre),
      /* (round 9: a darker charcoal) */ isTwBoulderWall = (X, Y) => {
        const tileSize = T * (map.scaledBy || 1),
          tx = X / tileSize,
          ty = Y / tileSize;
        return tx >= 35 && tx < 51.9 && ty >= 12.7 && ty < 14.5;
      }; // (Thornwick, blind round 8: the row of rock before the gym is a free-standing wall of dark grey boulders in Gemini's c1_r0, no terrace behind it)
    const twStone = (X, Y) => {
      let nearest = 1e9,
        second = 1e9,
        best = null;
      const cellX = Math.floor(X / 9),
        cellY = Math.floor(Y / 8);
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const cx = (cellX + i) * 9 + hash(cellX + i, cellY + j, 2061) * 9,
            cy = (cellY + j) * 8 + hash(cellX + i, cellY + j, 2062) * 8,
            dist = Math.hypot(X - cx, (Y - cy) * 1.1);
          if (dist < nearest) {
            second = nearest;
            nearest = dist;
            best = [cx, cy];
          } else if (dist < second) second = dist;
        }
      const light = 0.55 - ((X - best[0]) * 0.6 + (Y - best[1]) * 0.8) / 6;
      return second - nearest < 1.1 ? TWSTONE[0] : TWSTONE[light > 0.9 ? 4 : light > 0.55 ? 3 : light > 0.2 ? 2 : 1];
    };
    const twHi = (X, Y) => {
      const tileSize = T * (map.scaledBy || 1),
        tx = X / tileSize,
        ty = Y / tileSize;
      const westEdge = 1.9 + (smooth(0, Y, 30, 2052) - 0.5) * 1.2,
        eastEdge = 54.3 + (smooth(0, Y, 30, 2053) - 0.5) * 1.2;
      return tx < westEdge && ty >= 12.5 && ty < 23 ? westEdge * tileSize - X : tx >= eastEdge && ty < 18 ? X - eastEdge * tileSize : -1;
    }; // (round 11: down to the houses' row in c0_r1; its edge wanders, not ruler-straight)   // (Thornwick, blind rounds 8-10: a third, higher level of rock at the map's edge, its face toward the plateau's strip, Gemini's c0_r1 top left and c1_r0 right; in pixels from its face, -1 elsewhere)
    const twSB = (X, Y) => {
      const tileSize = T * (map.scaledBy || 1),
        tx = X / tileSize,
        ty = Y / tileSize;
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
    const twSideDist = (X, i) => {
        for (let k = 1; k <= 68; k++) if ((X + k < W && !wallMask[i + k]) || (X - k >= 0 && !wallMask[i - k])) return k;
        return 99;
      },
      twUpDist = (X, Y) => {
        for (let k = 1; k <= 14; k++) if (Y - k >= 0 && !wallMask[(Y - k) * W + X]) return k;
        return 99;
      };
    for (let Y = 0; Y < H; Y++)
      for (let X = 0; X < W; X++) {
        const i = Y * W + X;
        if (!wallMask[i] && (map.id === 'route7' || isThornwick)) {
          const rockPal = isThornwick ? TWCLIFF : R7CLIFF; // (Thornwick, blind round 2: the same shadow east of a rim and boulders at the foot of its faces, as Gemini's c0_r0 / c1_r0)   // (Route 7, Gemini replica, blind round 1: a soft shadow east of the west rim's rock, and a few dark boulders fallen at the foot of the faces (round 5: fewer, Gemini's c1_r0 bases are clean))
          for (let k = 1; k <= 9; k++)
            if (X - k >= 0 && wallMask[i - k]) {
              shadeAt(X, Y, 0.34 * (1 - (k - 1) / 9));
              break;
            }
          if (Y > 0 && wallMask[i - W] && X % 6 === 0 && hash(X >> 3, Y >> 4, 7301) < 0.22) {
            const boulderR = hash(X, Y, 7302) < 0.35 ? 3 : 2,
              cx = X + 2,
              cy = Y + boulderR + 1;
            for (let dy = -boulderR; dy <= boulderR; dy++)
              for (let dx = -boulderR - 1; dx <= boulderR + 1; dx++) {
                const distSq = (dx / (boulderR + 1)) ** 2 + (dy / boulderR) ** 2;
                if (distSq > 1) continue;
                set(cx + dx, cy + dy, distSq > 0.7 ? rockPal[0] : dy < 0 && dx < 0 ? rockPal[3] : rockPal[2]);
              }
          }
        }
        if (!wallMask[i]) {
          if (Y > 0 && wallMask[i - W]) {
            const shadowLen =
                map.biome === 'cave'
                  ? 5
                  : isThornwick
                    ? 10
                    : isDuskhollow || isWyrmscale || isBreakstone || isMirrormere || isEmberfall || isIronvale || isMistral || isFrostmere
                      ? 24
                      : isSourmire
                        ? 7
                        : hasTallFaces
                          ? 16
                          : map.id === 'corriden'
                            ? 7
                            : 2,
              strength = isSparkfield
                ? 0.8
                : isDuskhollow
                  ? 0.95
                  : isSourmire
                    ? 0.85
                    : isWyrmscale || isBreakstone
                      ? 0.8
                      : isMirrormere
                        ? 0.6
                        : 0.5;
            for (let k = 0; k < shadowLen && Y + k < H; k++) shadeAt(X, Y + k, strength * (1 - k / shadowLen) ** (isDuskhollow ? 0.6 : 1));
            if (isSourmire && Y + shadowLen < H && KIND_NAME[kind[(Y + shadowLen) * W + X]] === 'water') {
              const rimGlow = mix([206, 156, 255], [176, 255, 176], bogGreen(X, Y + shadowLen));
              set(X, Y + shadowLen, rimGlow);
              if (Y + shadowLen + 1 < H) set(X, Y + shadowLen + 1, mix(get(X, Y + shadowLen + 1), rimGlow, 0.45));
            }
          }
          continue;
        } /* (Sparkfield: a long dark shadow on the lower level at a cliff's foot) */ /* (caves: a longer cast shadow below every wall and shelf face) */
        // a raised-ground pixel: cliffPal is its rock's palette (dark to light), faceH how tall its front face is in this column, in px
        const isCaveWall = wallKind[i] === 2,
          cliffPal = isCaveWall
            ? CAVEW
            : isSparkfield
              ? DARKCLIFF
              : isDuskhollow
                ? DUSKCLIFF
                : isSourmire
                  ? BOGCLIFF
                  : isWyrmscale
                    ? WYRMCLIFF
                    : isBreakstone
                      ? BRKCLIFF
                      : isMirrormere
                        ? MMCLIFF
                        : isEmberfall
                          ? EMBERCLIFF
                          : isIronvale
                            ? IRONCLIFF
                            : isMistral
                              ? MISTCLIFF
                              : isFrostmere
                                ? FROSTCLIFF
                                : map.id === 'mossgrove'
                                  ? MOSSCLIFF
                                  : map.id === 'route7'
                                    ? R7CLIFF
                                    : isRoute8Rock
                                      ? isCurbRow(Y)
                                        ? R8RIM
                                        : R8CLIFF
                                      : isThornwick
                                        ? TWCLIFF
                                        : CLIFF,
          faceH = isEmberfall
            ? (X >= 17 * T && X < 37 * T && Y < 10 * T ? 150 : FACE) + Math.round(smooth(X, 0, 9, 1720) * 4)
            : /* (Emberfall: the rock either side of the gym is all face, the gym set into it) */ isDuskhollow
              ? 30 + Math.round(smooth(X, 0, 9, 1420) * 10)
              : isWyrmscale
                ? (X > 13.5 * T && X < 21 * T && Y > 13 * T
                    ? 60
                    : Y > 15.5 * T && X > 23 * T && X < 28 * T
                      ? 32
                      : X > 22.5 * T && Y > 9 * T
                        ? 50
                        : X < 13.5 * T && Y > 10 * T
                          ? 24
                          : 36) + Math.round(smooth(X, 0, 9, 1620) * 8)
                : /* (Wyrmscale, blind round 4: the back wall all face, the drop under the tree spit tall) */ isBreakstone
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
                  : /* (Breakstone, blind round 3: the east face all rock, the middle face lower) */ isSourmire
                    ? 14 + Math.round(smooth(X, 0, 6, 1550) * 7)
                    : isMirrormere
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
                      : isThornwick &&
                          X >= 50.5 * T * (map.scaledBy || 1) &&
                          Y >= 25 * T * (map.scaledBy || 1) &&
                          Y < 31.5 * T * (map.scaledBy || 1)
                        ? 46
                        : isRoute8Rock
                          ? (map.id === 'cinderhorn' ? 17 : isCurbRow(Y) ? 9 : X > 23 * T * (map.scaledBy || 1) ? 40 : 58) +
                            Math.round(smooth(X, 0, 9, 1730) * 4)
                          : FACE; /* (Route 8, Gemini replica: the ridge's north half stands in cliffs about two tiles tall, the south half in low rims) */ /* (Thornwick, Gemini replica, blind round 3: the ruins' outcrop a taller massif, its face about 3 tiles over the cave) */ /* (Mirrormere, blind round 1: the top-left rim and the garden's south face lower, their tops showing) */ // (Duskhollow, blind round 2: faces about two tiles, a wavy lip)
        // wallBelow: how many wall pixels lie under this one (counted to faceH + 1); isFace: open ground lies less than faceH
        // below, so this pixel is on the front face, else on the top
        let wallBelow = 0;
        while (wallBelow <= faceH && Y + wallBelow + 1 < H && wallMask[(Y + wallBelow + 1) * W + X]) wallBelow++;
        let isFace =
          (Y + wallBelow + 1 < H ||
            isWyrmscale ||
            isBreakstone ||
            isMirrormere ||
            (isThornwick &&
              (X < 28 * T * (map.scaledBy || 1)
                ? wallBelow < 30 && smooth(X, 0, 50, 2050) > 0.4
                : wallBelow < 14 && smooth(X, 0, 30, 2049) > 0.4))) &&
          wallBelow <
            faceH; /* (Thornwick, Gemini replica, blind round 1: the south rim shows its face along the bottom edge, dropping off the map; round 3: east of the main road (c1_r2) low rock tops in pieces, the rim's sand wide above them; round 4: west of it (c0_r2) one continuous face; round 5: two big masses with a lower stretch between; round 6: flat sand in the gaps) */ /* (Wyrmscale: rock running off the bottom edge still drops to lower ground there) */
        if (isWyrmscale && Y < 4 * T && X > 13.5 * T && wallBelow >= faceH) {
          isFace = true;
          wallBelow = wallBelow % faceH;
        } // (Wyrmscale, blind round 5: the rock walls either side of the top fall and behind the hall are all face, rising off the top)
        const noise = smooth(X, Y, 4, 81);
        if (
          isSourmire &&
          isFace &&
          (map.upper || []).some(
            ([upperX, upperY, upperW, upperH]) =>
              X >> 4 >= upperX &&
              X >> 4 < upperX + upperW &&
              (Y + wallBelow + 1) >> 4 >= upperY &&
              (Y + wallBelow + 1) >> 4 < upperY + upperH - 3,
          )
        )
          isFace = false; // (Sourmire: the island's north rim drops toward its own top: no face there)
        if (hasTallFaces && !isSourmire && !isFace)
          for (let k = 1; k <= 30 && !isFace; k++)
            for (const side of [-1, 1]) {
              const sideX = X + side * k;
              if (sideX >= 0 && sideX < W && !wallMask[Y * W + sideX]) {
                if (KIND_NAME[kind[Y * W + sideX]] === 'water') {
                  isFace = true;
                  wallBelow = Math.min(wallBelow, 20);
                }
                break;
              }
            } /* (Sparkfield: a canyon wall shows its rock to the river beside it) */
        let color;
        if (isFace) {
          // the front face: strata, vertical cracks, darker toward the foot
          const faceY = faceH - wallBelow,
            crackEvery = 5 + Math.floor(smooth(X, 0, 20, 90) * 5),
            isCrack = (X + Math.floor(smooth(X, Y, 3, 82) * 4)) % crackEvery === 0 && hash(Math.floor(X / crackEvery), 0, 91) < 0.7;
          color =
            wallBelow === 0
              ? cliffPal[0]
              : faceY <= 1
                ? cliffPal[4]
                : isCrack
                  ? cliffPal[0]
                  : faceY < 4
                    ? cliffPal[3]
                    : faceY < 8
                      ? cliffPal[2]
                      : cliffPal[1];
          if (faceY > 1 && (Y + Math.floor(smooth(X, Y, 8, 85) * 3)) % 4 === 0 && !isCrack) color = mix(color, cliffPal[0], 0.35);
          if (map.id === 'corriden' && faceY > 1) color = mix(color, [64, 52, 42], isCrack ? 0.25 : 0.5);
          if (map.id === 'brackwater' && faceY > 1) color = mix(color, [78, 66, 54], isCrack ? 0.2 : 0.4); // (Brackwater, Gemini replica, blind round 1: the lighthouse rock's front a darker cracked brown-grey face)   // (Corriden, Gemini replica: the windmill hill's rim a darker brown face under its lit, mossy top)
          if (isSourmire) {
            // (Sourmire: earth banks: layers of dark peat, roots and grass hanging over the lip, wet and darker toward the water)
            const layer = Math.floor((Y + Math.floor(smooth(X, Y, 14, 1551) * 6)) / 4),
              layerRand = hash(layer, X >> 3, 1552);
            color =
              faceY <= 1
                ? cliffPal[4]
                : faceY <= 3
                  ? cliffPal[3]
                  : layerRand < 0.25
                    ? cliffPal[2]
                    : layerRand < 0.8
                      ? cliffPal[3]
                      : cliffPal[4];
            if ((Y + Math.floor(smooth(X, Y, 14, 1551) * 6)) % 4 === 0) color = mix(color, cliffPal[0], 0.45);
            if (hash(X, 0, 1553) < 0.06 && faceY < 6 + hash(X, 1, 1553) * 5) color = hash(X, 2, 1553) < 0.5 ? [120, 92, 60] : cliffPal[1]; // roots
            if (faceY >= 1 && faceY <= 6 && hash(X, 0, 1554) < 0.62 - faceY * 0.08)
              color = GL.grass.px(X + 0.5, Y + 0.5, X, Y, 1, null, map); // (the grass hanging over the lip)
            if (hash(X >> 1, Y >> 1, 1555) < 0.04 && faceY > 6) color = [160, 120, 220]; // a glint of the toxic damp
            color = mix(color, cliffPal[1], Math.max(0, (faceY - 8) / 24));
            if (wallBelow <= 1) color = cliffPal[0];
          } else if (isRoute8Rock && isCurbRow(Y)) {
            color = wallBelow === 0 ? cliffPal[0] : curbColor(X, Y);
            if (map.id === 'cinderhorn' && faceY > 6 && wallBelow > 0) {
              const columnX = (X + Math.floor(hash(Math.floor(X / 6), 0, 1737) * 3)) % 6;
              color = mix(
                columnX === 0 ? R8CLIFF[0] : columnX === 1 ? R8CLIFF[3] : hash(Math.floor(X / 6), 1, 1738) < 0.4 ? R8CLIFF[1] : R8CLIFF[2],
                R8CLIFF[0],
                Math.max(0, (faceY - 10) / 14),
              );
            } // (Mt. Cinderhorn, blind round 1: under the curb a rock face about a tile tall)   // (Route 8, blind round 2: the south's low rims a stone curb)
          } else if (
            isDuskhollow ||
            isWyrmscale ||
            isMirrormere ||
            isEmberfall ||
            isRoute8Rock ||
            isIronvale ||
            isMistral ||
            isFrostmere ||
            isRoute8Rock
          ) {
            // (isRoute8Rock is tested twice in the condition above: harmless)
            // (Route 8, Gemini replica: tall rock columns as Emberfall's, its warm seams too)   // (Emberfall: the same tall slabs in dark basalt, no grass over the lip)   // (Mirrormere, blind round 10: tan columns, a clean lip)   // (Duskhollow, blind round 1: faces of tall rock slabs (Wyrmscale too, in tan sandstone), lit on their left edges and tops, cracks across them, grass hanging over the lip, darker toward the foot)
            const wobbledX = X + Math.round((smooth(X, Y, 10, 1400) - 0.5) * 8 + (Y % 23 < 11 ? 0 : 2)),
              columnW = 9 + Math.floor(hash(Math.floor(wobbledX / 12), 0, 1406) * 6),
              column = Math.floor(wobbledX / columnW),
              columnX = wobbledX - column * columnW,
              columnRand = hash(column, 0, 1401),
              chunk = Math.floor((Y + columnRand * 17) / 17);
            color =
              columnX === 0
                ? cliffPal[0]
                : columnX === 1
                  ? cliffPal[3]
                  : columnX < 4
                    ? cliffPal[2]
                    : columnX === columnW - 1
                      ? cliffPal[1]
                      : hash(column, chunk, 1403) < 0.35
                        ? cliffPal[1]
                        : cliffPal[2];
            if (
              (isEmberfall || isRoute8Rock) &&
              hash(column, chunk, 1407) < 0.08 &&
              columnX > 2 &&
              columnX < columnW - 2 &&
              (Y + Math.floor(columnRand * 17)) % 17 > 4
            )
              color = mix(color, [200, 70, 30], 0.35);
            /* (Emberfall: a few warm glowing seams) */ if (
              !isMirrormere &&
              (Y + Math.floor(columnRand * 17)) % 17 === 0 &&
              hash(column, chunk, 1402) < 0.35
            )
              color = cliffPal[0];
            else if (!isMirrormere && (Y + Math.floor(columnRand * 17)) % 17 === 1 && hash(column, chunk, 1402) < 0.35) color = cliffPal[3];
            if (faceY < faceH * 0.35 && columnX > 1 && columnX < columnW - 1) color = mix(color, cliffPal[3], 0.35);
            if (isIronvale && hash(column, 0, 1408) < 0.3 && columnX > 2 && columnX < 5 && faceY > 4)
              color = mix(color, [150, 70, 30], 0.4 + 0.2 * Math.sin(Y * 0.3));
            /* (Ironvale: rust running down from the iron in the rock) */ if (
              hash(column, chunk, 1405) < 0.12 &&
              columnX > 1 &&
              columnX < 6 &&
              !isMirrormere &&
              !(isEmberfall || isRoute8Rock) &&
              !isIronvale &&
              !isMistral &&
              !isFrostmere
            )
              color = mix(color, isWyrmscale ? [96, 136, 52] : [40, 84, 80], 0.6);
            if (wallBelow === 0) color = cliffPal[0];
            else if (faceY <= 1) color = cliffPal[4];
            else if (faceY <= 3) color = cliffPal[3];
            if (
              !isMirrormere &&
              !(isEmberfall || isRoute8Rock) &&
              !isIronvale &&
              faceY >= 1 &&
              faceY <= (isMistral ? 4 : isFrostmere ? 7 : 6) &&
              hash(X, 0, 1404) < (isMistral ? 0.3 : isFrostmere ? 0.62 : 0.42) - faceY * 0.07
            )
              color = GL.grass.px(X + 0.5, Y + 0.5, X, Y, 1, null, map);
            color = mix(
              color,
              cliffPal[0],
              isEmberfall || isRoute8Rock ? Math.min(0.3, Math.max(0, (faceY - 22) / 90)) : Math.max(0, (faceY - 22) / 50),
            ); // (Emberfall: the gym's tall walls stay lit to their foot)
          } else if (isBreakstone) {
            // (Breakstone, blind round 4: Gemini's quarry faces: big angular blocks in rough courses, a lit top on each, dark gaps, grass hanging over the lip)
            const stripe = Math.floor((X + 7) / 37),
              blockH = 11 + Math.floor(hash(stripe, 2, 1856) * 6),
              shiftedY = Y + Math.floor(hash(stripe, 0, 1857) * 13) + Math.round((smooth(X, Y, 5, 1851) - 0.5) * 4),
              row = Math.floor(shiftedY / blockH),
              blockW = 14 + Math.floor(hash(row, stripe, 1855) * 12),
              shiftedX = X + Math.floor(hash(row, 0, 1853) * 20) + Math.round((smooth(X, Y, 4, 1850) - 0.5) * 5),
              column = Math.floor(shiftedX / blockW),
              blockX = shiftedX - column * blockW,
              blockY = shiftedY - row * blockH,
              blockRand = hash(column, row * 31 + stripe, 1852); // (blind round 5: courses of uneven height, blocks of uneven width, so no brick pattern)
            color =
              blockY === 0 || blockX === 0 || (blockX <= 1 && blockY <= 2) || (blockX >= blockW - 2 && blockY <= 1)
                ? cliffPal[0]
                : blockY <= 2
                  ? blockRand < 0.5
                    ? cliffPal[4]
                    : mix(cliffPal[4], cliffPal[3], 0.5)
                  : blockX === 1
                    ? cliffPal[3]
                    : blockX >= blockW - 2
                      ? cliffPal[1]
                      : blockY >= blockH - 2
                        ? cliffPal[1]
                        : blockRand < 0.35
                          ? cliffPal[2]
                          : cliffPal[3];
            if (blockY > 2 && blockX > 1 && blockX < blockW - 2 && (blockX + blockY * 2 + Math.floor(blockRand * 9)) % 11 === 0)
              color = cliffPal[1];
            if (blockRand < 0.14 && blockY < 6 && blockX > 1) color = mix(color, isMirrormere ? [176, 156, 226] : [96, 130, 44], 0.6); // (pits, moss on some tops)
            if (wallBelow === 0) color = cliffPal[0];
            else if (faceY <= 1) color = cliffPal[4];
            if (!isMirrormere && faceY >= 0 && faceY <= 7 && hash(X, 0, 1854) < 0.5 - faceY * 0.06)
              color = GL.grass.px(X + 0.5, Y + 0.5, X, Y, 1, null, map);
            color = mix(color, cliffPal[0], Math.max(0, (faceY - faceH * 0.55) / (faceH * 1.6)));
          } else if (isThornwick) {
            // (Thornwick, Gemini replica: boulder faces about 2 tiles tall (rounds 8 and 10: after the spacing taller, as Gemini's c1_r0), a lit lip, darker toward the foot)
            const lip = 2 + Math.floor(smooth(X, 0, 6, 2048) * 3); // (blind round 2: it read as a rock ribbon seen from above: now the plateau's sand overhangs as a lit lip with a dark line under it, then the boulders, lit high, dark toward the foot)
            color =
              wallBelow === 0
                ? cliffPal[0]
                : faceY <= lip
                  ? mix(twTop(X, Y), [255, 244, 214], faceY <= 1 ? 0.3 : 0.12)
                  : faceY === lip + 1
                    ? cliffPal[0]
                    : faceY === lip + 2
                      ? cliffPal[1]
                      : mix(twRock(X, Y), color, 0.25);
            if (faceY > lip + 2)
              color =
                faceY < lip + 9 ? mix(color, cliffPal[4], (lip + 9 - faceY) / 20) : mix(color, cliffPal[0], Math.max(0, (faceY - 15) / 26));
          } else if (hasTallFaces) {
            // (Sparkfield: tall faces of stacked dark boulders, lit on their tops, moss in the seams, darker toward the foot)
            // boulders: the nearest of a jittered grid of centres; lit top-left, dark crevices where two meet
            const cellCenter = (gx, gy) => [gx * 13 + hash(gx, gy, 1045) * 13, gy * 10 + hash(gx, gy, 1046) * 10];
            let nearest = 1e9,
              second = 1e9,
              best = null;
            const cellX = Math.floor(X / 13),
              cellY = Math.floor(Y / 10);
            for (let j = -1; j <= 1; j++)
              for (let i = -1; i <= 1; i++) {
                const [cx, cy] = cellCenter(cellX + i, cellY + j),
                  dist = Math.hypot((X - cx) * 0.8, Y - cy);
                if (dist < nearest) {
                  second = nearest;
                  nearest = dist;
                  best = [cx, cy, cellX + i, cellY + j];
                } else if (dist < second) second = dist;
              }
            const edge = second - nearest,
              boulderRand = hash(best[2], best[3], 1041),
              light = 0.55 - ((X - best[0]) * 0.5 + (Y - best[1]) * 0.7) / 9;
            const texture = (smooth(X, Y, 3, 1047) - 0.5) * 0.5;
            color =
              wallBelow === 0
                ? cliffPal[0]
                : faceY <= 1
                  ? cliffPal[3]
                  : edge < 1.6 + boulderRand
                    ? boulderRand < 0.25
                      ? isDuskhollow
                        ? [22, 48, 50]
                        : [40, 58, 22]
                      : cliffPal[0]
                    : edge < 3
                      ? cliffPal[1]
                      : cliffPal[light + texture > 0.9 ? 4 : light + texture > 0.55 ? 3 : light + texture > 0.15 ? 2 : 1];
            if (boulderRand < 0.18 && edge > 2.4 && light > 0.4) color = mix(color, isDuskhollow ? [40, 84, 80] : [76, 104, 38], 0.6); // (moss on some tops)
            color = mix(color, cliffPal[0], Math.max(0, (faceY - 18) / 70));
          }
        } else if (isIronvale && Y < 14 * T && ((X >= 23 * T && X < 25 * T) || (X >= 32 * T && X < 34 * T))) {
          // (Ironvale: the raised foundry yard's and the gym deck's side walls, dressed stone toward the lower road beside them)
          const dir = X < 28 * T ? 1 : -1;
          let sideDist = 99;
          for (let k = 1; k <= 32; k++) {
            const sideX = X + dir * k;
            if (sideX >= 0 && sideX < W && !wallMask[i + dir * k]) {
              sideDist = k;
              break;
            }
          }
          if (sideDist > 14) color = ironTop(X, Y);
          else {
            const course = Math.floor((Y + hash(X >> 3, 0, 1626) * 9) / 9),
              blockRand = hash(course, X >> 3, 1627);
            color =
              sideDist <= 1
                ? cliffPal[0]
                : Y % 9 === 0 || (X + course * 3) % 8 === 0
                  ? cliffPal[0]
                  : cliffPal[blockRand < 0.3 ? 1 : blockRand < 0.75 ? 2 : 3];
            color = mix(color, cliffPal[0], Math.max(0, (6 - sideDist) / 10));
            if (sideDist >= 13) color = sideDist === 13 ? PALETTE.ink : cliffPal[4];
          }
        } else if (
          (isDuskhollow || isSourmire || isWyrmscale || isBreakstone || isMirrormere || isMistral || isFrostmere) &&
          (() => {
            const isOpen = (index) => !wallMask[index] && (!isSourmire || KIND_NAME[kind[index]] === 'water');
            for (let k = 1; k <= (isSourmire ? 10 : 18); k++)
              if ((X + k < W && isOpen(i + k)) || (X - k >= 0 && (!isMirrormere || (X < 9 * T && Y >= 15 * T)) && isOpen(i - k)))
                return true;
            return false;
          })()
        ) {
          // (blind round 10: the plaza's west edge by the lower-left shows toward the west)   // (Mirrormere, blind round 3: its side faces show only toward the lower ground, east)   // (Sourmire: only toward the water)   // (Duskhollow: a shelf's side edge shows its rock: a narrow face, dark toward the open side)
          let sideDist = 99;
          for (let k = 1; k <= 18; k++)
            if (
              (X + k < W && !wallMask[i + k] && (!isSourmire || KIND_NAME[kind[i + k]] === 'water')) ||
              (X - k >= 0 &&
                (!isMirrormere || (X < 9 * T && Y >= 15 * T)) &&
                !wallMask[i - k] &&
                (!isSourmire || KIND_NAME[kind[i - k]] === 'water'))
            ) {
              sideDist = k;
              break;
            }
          const crackEvery = 4 + Math.floor(smooth(0, Y, 20, 90) * 4);
          if (isWyrmscale || isBreakstone || isMirrormere || isMistral || isFrostmere) {
            // (Wyrmscale, blind round 1: a plateau's side drops to the woods: stacked sandstone blocks by the open side, its grass lip above)
            const faceW = isMirrormere && !(X < 9 * T && Y >= 15 * T) ? 9 : 13;
            if (sideDist > faceW) color = GL.grass.px(X + 0.5, Y + 0.5, X, Y, 1, null, map);
            else {
              const course = Math.floor((Y + hash(X >> 3, 0, 1626) * 9) / 9),
                blockRand = hash(course, X >> 3, 1627);
              color =
                sideDist <= 1
                  ? cliffPal[0]
                  : sideDist >= 12
                    ? cliffPal[4]
                    : (Y + Math.floor(hash(X >> 3, 0, 1626) * 9)) % 9 === 0 || (X + course * 3) % 8 === 0
                      ? cliffPal[0]
                      : cliffPal[blockRand < 0.3 ? 1 : blockRand < 0.75 ? 2 : 3];
              color = mix(color, cliffPal[0], Math.max(0, (6 - sideDist) / 10));
              if (sideDist === faceW || (sideDist === faceW - 1 && hash(X, Y >> 1, 1628) < 0.5))
                color = GL.grass.px(X + 0.5, Y + 0.5, X, Y, 1, null, map);
            }
          } else if (isSourmire) {
            color =
              sideDist <= 1
                ? cliffPal[0]
                : sideDist <= 2
                  ? cliffPal[1]
                  : (Y + (X >> 1)) % 4 === 0
                    ? cliffPal[2]
                    : sideDist > 7
                      ? cliffPal[4]
                      : cliffPal[3];
            if (sideDist >= 9) color = GL.grass.px(X + 0.5, Y + 0.5, X, Y, 1, null, map);
          } else
            color =
              sideDist <= 1
                ? cliffPal[0]
                : (Y + Math.floor(smooth(X, Y, 3, 82) * 3)) % crackEvery === 0
                  ? cliffPal[1]
                  : sideDist < 6
                    ? cliffPal[1]
                    : sideDist < 12
                      ? cliffPal[2]
                      : cliffPal[3];
          let wallAbove = 0;
          while (wallAbove < 4 && Y - wallAbove - 1 >= 0 && wallMask[(Y - wallAbove - 1) * W + X]) wallAbove++;
          if (wallAbove < 3 && Y > 0)
            color = wallAbove === 0 ? GL.grass.px(X + 0.5, Y + 0.5, X, Y, 1, null, map) : mix(color, [60, 110, 96], 0.5);
        } else if (
          isThornwick &&
          X >= 53.2 * T * (map.scaledBy || 1) &&
          Y >= 24.6 * T * (map.scaledBy || 1) &&
          Y < 26 * T * (map.scaledBy || 1)
        ) {
          // (Thornwick, Gemini replica, blind round 5: the ruins' plateau in two levels, Gemini's c1_r1: a face about a tile tall where the upper level steps down to the shelf over the ruins road (the rock is solid either way: paint only))
          const tileSize = T * (map.scaledBy || 1),
            faceY = Y - Math.floor(24.6 * tileSize);
          color =
            faceY <= 2
              ? mix(twTop(X, Y), [255, 244, 214], 0.2)
              : faceY === 3
                ? cliffPal[0]
                : faceY === 4
                  ? cliffPal[1]
                  : mix(twRock(X, Y), cliffPal[0], Math.max(0, (faceY - 12) / 24));
          if (Y === Math.floor(26 * tileSize) - 1) color = cliffPal[0];
        } else if (isThornwick && twHi(X, Y) >= 0) {
          // (the higher rock: a lit lip, then its face, darker toward its foot by the strip)
          const hiDist = twHi(X, Y);
          color = hiDist < 2 ? cliffPal[0] : hiDist < 4 ? cliffPal[4] : mix(twRock(X, Y), cliffPal[0], Math.max(0, 0.3 - hiDist / 80));
        } else if (isThornwick && twSideDist(X, i) < twSB(X, Y)[0] + twSB(X, Y)[1] + 2) {
          // (Thornwick, Gemini replica: where the rim runs up and down it shows a boulder face or only a thin crumbling lip, as Gemini draws each stretch (twSB; blind rounds 2-8) toward the open ground on either side (c0_r1, c0_r2, c1_r1), the top's sand behind; blind round 1: not along the south rim's top edge, which is a thin line in Gemini's c0_r2 / c1_r2)
          const sideDist = twSideDist(X, i),
            [faceW, setBack] = twSB(X, Y); // (round 6: a face set back from the town's edge has a thin lip and a strip of the plateau's sand in front of it)
          color =
            setBack && sideDist <= setBack
              ? sideDist <= 2
                ? cliffPal[2]
                : twTop(X, Y)
              : faceW <= 2
                ? sideDist <= 2
                  ? cliffPal[2]
                  : cliffPal[4]
                : sideDist <= faceW + setBack
                  ? mix(
                      mix(twRock(X, Y), (Y + Math.floor(smooth(X, Y, 8, 85) * 3)) % 4 === 0 ? cliffPal[1] : cliffPal[2], 0.3),
                      cliffPal[0],
                      (X < W / 2 ? 0.12 : 0.3) + Math.max(0, (3 - sideDist + setBack) / 6),
                    )
                  : cliffPal[4]; /* (round 7: the east rim's west-facing face in shade, the light from the upper left) */
        } else if (hasTallFaces) {
          // the upper level's own grass runs to the edge: lit tufts at the lip, an ink line where the face starts
          const tone = smooth(X, Y, 26, 1100) * 0.7 + smooth(X, Y, 7, 1101) * 0.3;
          color = isEmberfall
            ? mix(band(topPal, X, Y, 10, 84), [255, 255, 255], 0.12)
            : isIronvale
              ? ironTop(X, Y)
              : isDuskhollow || isSourmire || isWyrmscale || isBreakstone || isMirrormere || isMistral || isFrostmere
                ? GL.grass.px(X + 0.5, Y + 0.5, X, Y, 1, null, map)
                : tone < 0.4
                  ? [44, 86, 30]
                  : tone < 0.62
                    ? [82, 134, 40]
                    : [100, 152, 46];
          if (isEmberfall && X > 40 * T && X < 49 * T && Y > 2 * T && Y < 13 * T) {
            let sideDist = 0;
            for (let k = 1; k <= 24; k++)
              if (X + k < W && !wallMask[i + k]) {
                sideDist = k;
                break;
              } // (Emberfall, Gemini replica, blind round 1: the west plateau over the lava basin shows a rock face down its east side, about 1.5 tiles)
            if (sideDist > 0) {
              const column = Math.floor((X + Math.floor(smooth(X, Y, 6, 1745) * 4)) / 5);
              color =
                sideDist <= 1
                  ? EMBERCLIFF[0]
                  : sideDist >= 23
                    ? EMBERCLIFF[4]
                    : (X + Math.floor(smooth(X, Y, 6, 1745) * 4)) % 5 === 0
                      ? EMBERCLIFF[0]
                      : hash(column, Y >> 4, 1746) < 0.1
                        ? mix(EMBERCLIFF[2], [220, 80, 20], 0.45)
                        : sideDist > 16
                          ? EMBERCLIFF[3]
                          : EMBERCLIFF[2];
            }
          }
          if (isEmberfall && ((X > 61 * T && Y < 19 * T) || (X > 57 * T && Y < 9 * T))) {
            const cragW = 22,
              cragH = 40,
              cellX = Math.floor(X / cragW),
              cellY = Math.floor(Y / cragH);
            let nearest = 1e9,
              second = 1e9,
              best = null; // (Emberfall, Gemini replica: the rock north-east of the mine is the volcano's flank rising, big dark crags lit on their tops, a few glowing cracks; paint only)
            for (let dy = -1; dy <= 1; dy++)
              for (let dx = -1; dx <= 1; dx++) {
                const gridX = cellX + dx,
                  gridY = cellY + dy,
                  cx = (gridX + hash(gridX, gridY, 1741)) * cragW,
                  cy = (gridY + hash(gridX, gridY, 1742)) * cragH,
                  dist = Math.hypot((X - cx) * 1.3, (Y - cy) * 0.6);
                if (dist < nearest) {
                  second = nearest;
                  nearest = dist;
                  best = [cx, cy, gridX, gridY];
                } else if (dist < second) second = dist;
              }
            const gap = second - nearest,
              light = 0.4 - ((X - best[0]) * 0.9 + (Y - best[1]) * 0.25) / 12 + (smooth(X, Y, 4, 1744) - 0.5) * 0.3,
              cragRand = hash(best[2], best[3], 1743);
            color =
              gap < 2.5
                ? EMBERCLIFF[0]
                : gap < 4
                  ? cragRand < 0.12
                    ? mix(EMBERCLIFF[1], [220, 80, 20], 0.5)
                    : X < best[0]
                      ? mix(EMBERCLIFF[3], [210, 120, 70], 0.3)
                      : EMBERCLIFF[1]
                  : EMBERCLIFF[light > 0.85 ? 3 : light > 0.45 ? 2 : 1];
          } // (warm light on the crags' left edges)
          let lipDist = 0;
          while (lipDist < faceH + 4 && Y + lipDist + 1 < H && wallMask[(Y + lipDist + 1) * W + X]) lipDist++; // (pixels of wall below: FACE+1 means the lip)
          if (Y + lipDist + 1 >= H) {
          } else if (lipDist === faceH) color = PALETTE.ink;
          else if (lipDist === faceH + 1 || ((isDuskhollow || isMirrormere) && lipDist <= faceH + 3))
            color = mix(
              color,
              isDuskhollow
                ? [140, 200, 170]
                : isMirrormere
                  ? [214, 202, 250]
                  : isEmberfall
                    ? [176, 150, 130]
                    : isIronvale
                      ? [190, 160, 126]
                      : isMistral
                        ? [236, 240, 230]
                        : isFrostmere
                          ? [255, 255, 255]
                          : [150, 196, 70],
              isDuskhollow || isMirrormere ? 0.75 - (lipDist - faceH - 1) * 0.15 : 0.55,
            ); /* (Mirrormere, blind round 3: a lit lilac lip on every top edge) */
          else if (lipDist === faceH + 2 && hash(X >> 1, Y, 1120) < 0.5)
            color = mix(color, isDuskhollow ? [110, 170, 140] : isEmberfall || isIronvale ? [176, 150, 130] : [150, 196, 70], 0.3);
          if (hash(X >> 1, Y >> 1, 83) < 0.08 && !isMirrormere && !isEmberfall && !isIronvale && !isMistral && !isFrostmere)
            color = mix(color, isDuskhollow ? [16, 40, 44] : [30, 60, 22], 0.5);
        } else if (isCaveWall) {
          // boulders seen from above
          const bigNoise = smooth(X, Y, 22, 86),
            isRim = !isWallAt(X, Y - 1) || !isWallAt(X, Y - 2),
            isRimLeft = !isWallAt(X - 1, Y) || !isWallAt(X - 2, Y); /* (cave review: two close dark tones, a lit rim, no camouflage) */
          color = isRim
            ? cliffPal[3]
            : isRimLeft
              ? mix(cliffPal[2], cliffPal[3], 0.5)
              : mix(
                  bigNoise > 0.55 ? mix(cliffPal[1], cliffPal[2], 0.35) : cliffPal[1],
                  cliffPal[0],
                  0.3,
                ); /* (shadowed rock tops, a lit rim) */
          if (!isRim && hash(X >> 2, Y >> 2, 88) < 0.05 && smooth(X, Y, 3, 89) > 0.6) color = mix(color, cliffPal[2], 0.6);
        } else {
          color = isThornwick
            ? twTop(X, Y)
            : topPal
              ? mix(band(topPal, X, Y, 10, 84), [255, 255, 255], 0.24)
              : /* (Thornwick, Gemini replica, blind round 1: the rim's top a paler, duller sand than the town, a terrace of its own: Gemini 206,158,82) */ noise <
                  0.35
                ? cliffPal[2]
                : noise < 0.7
                  ? cliffPal[3]
                  : cliffPal[4];
          if (!topPal && map.biome !== 'cave' && hash(X >> 1, Y >> 1, 83) < 0.18) color = PALETTE.grass[0]; // a little moss up top
          if (map.id === 'route7' && isWallAt(X, Y - 10) && isWallAt(X, Y + 10)) {
            let sideDist = 0;
            for (let k = 1; k <= 6; k++)
              if (X + k < W && !wallMask[i + k]) {
                sideDist = k;
                break;
              } // (Route 7, Gemini replica, blind round 4: the west rim shows a narrow rock face toward the road side, east; round 5: only where the rim runs up and down, not along the south rim's slants)
            if (sideDist > 1)
              color =
                sideDist === 6
                  ? R7CLIFF[4]
                  : (Y + Math.floor(smooth(X, Y, 3, 82) * 3)) % 5 === 0
                    ? R7CLIFF[1]
                    : sideDist < 4
                      ? R7CLIFF[2]
                      : R7CLIFF[3];
          }
          if (isRoute8Rock) {
            const tileSize = T * (map.scaledBy || 1),
              along = map.id === 'route8' ? (X / tileSize - 33.5) / 6.5 : -1,
              stepY = (49.6 + Math.min(1, Math.max(0, along)) * 3.4) * tileSize + Math.round((smooth(X, 0, 7, 1731) - 0.5) * 6),
              faceY = Y - stepY; // (Route 8, Gemini replica, blind round 1: the south-east plateau steps down to a lower level: a stacked-stone face about 1.7 tiles tall between them; paint only, both levels block)
            if (isCurbRow(Y) && !(along >= 0 && along <= 1.05 && faceY >= 0 && faceY < 34)) {
              let sideDist = 99;
              for (let k = 1; k <= 5; k++)
                if ((X + k < W && !wallMask[i + k]) || (X - k >= 0 && !wallMask[i - k])) {
                  sideDist = k;
                  break;
                }
              if (sideDist <= 5) color = curbColor(X, Y);
            } // (blind round 2: the curb runs down the plateaus' sides too)
            if (along >= 0 && along <= 1.05 && faceY >= 0 && faceY < 30)
              color =
                faceY >= 28 ? R8RIM[0] : faceY <= 1 ? R8RIM[4] : mix(curbColor(X, Y * 0.55, 1.3), R8RIM[0], Math.max(0, (faceY - 16) / 40)); // (blind rounds 2-4: pale upright stones, as the curbs, not dark rock, about two tiles)
            else if (along >= 0 && along <= 1.05 && faceY >= 30 && faceY < 34)
              color = mix(color, [20, 16, 16], 0.45 * (1 - (faceY - 30) / 4));
          }
        }
        if ((isSparkfield || isSourmire || isWyrmscale || isBreakstone || isMirrormere) && !isFace) {
        } /* (Sparkfield tops blend into the level they belong to; Sourmire's island too) */
        else if (!isWallAt(X - 1, Y) || !isWallAt(X + 1, Y)) color = cliffPal[0];
        else if (!isWallAt(X, Y - 1)) color = cliffPal[4];
        else if (!isWallAt(X + 2, Y)) color = mix(color, cliffPal[0], 0.6);
        else if (!isWallAt(X - 2, Y)) color = mix(color, cliffPal[4], 0.5);
        if (isThornwick && isTwBoulderWall(X, Y))
          color = !isWallAt(X - 1, Y) || !isWallAt(X + 1, Y) || !isWallAt(X, Y - 1) || !isWallAt(X, Y + 1) ? TWSTONE[0] : twStone(X, Y);
        set(X, Y, color);
      }
    if (map.id === 'thornwick')
      for (let ty = 0; ty < map.h; ty++)
        for (let tx = 0; tx < map.w; tx++) {
          // (Thornwick, Gemini replica: dry brush tufts here and there on the open sand and the rim tops, an odd grey-green bush; c1_r0, c1_r1, c0_r2)
          const ch = map.at(tx, ty),
            tileRand = hash(tx, ty, 7401);
          if (tileRand >= (ch === 'x' ? 0.1 : 0.03) || !(ch === 'd' || ch === 'x')) continue;
          const tuftX = tx * T + 4 + Math.floor(hash(tx, ty, 7402) * 8),
            tuftY = ty * T + 9 + Math.floor(hash(tx, ty, 7403) * 6);
          if (
            ch === 'x' &&
            !(
              wallMask[tuftY * W + tuftX] &&
              tuftY + FACE + 4 < H &&
              wallMask[(tuftY + FACE + 4) * W + tuftX] &&
              twSideDist(tuftX, tuftY * W + tuftX) > 24 &&
              twUpDist(tuftX, tuftY - 6) > 14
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
          const isBush = ch === 'x' && hash(tx, ty, 7404) < 0.3;
          /* (blind round 2: the green bushes on the plateaus only) */ set(
            tuftX - 2,
            tuftY + 1,
            mix(get(tuftX - 2, tuftY + 1), [60, 40, 20], 0.3),
          );
          for (let k = -3; k <= 3; k++) set(tuftX + k, tuftY + 1, mix(get(tuftX + k, tuftY + 1), [60, 40, 20], 0.35));
          if (isBush) {
            for (let dy = -6; dy <= 0; dy++)
              for (let dx = -6; dx <= 6; dx++) {
                const distSq = (dx / 6.5) ** 2 + ((dy + 3) / 3.8) ** 2;
                if (distSq <= 1) set(tuftX + dx, tuftY + dy, distSq > 0.7 ? TWBRUSH[3] : (dx + dy * 3) % 4 === 0 ? TWBRUSH[3] : TWBRUSH[4]);
              }
            continue;
          }
          const bladeCount = 8 + Math.floor(hash(tx, ty, 7405) * 5);
          for (let blade = 0; blade < bladeCount; blade++) {
            const angle = -1.3 + (2.6 * blade) / (bladeCount - 1) + (hash(tx * 7 + blade, ty, 7406) - 0.5) * 0.3,
              len = 6 + hash(tx, ty * 5 + blade, 7407) * 6;
            for (let t = 0; t <= len; t++)
              set(
                Math.round(tuftX + Math.sin(angle) * t),
                Math.round(tuftY - Math.cos(angle) * t * 0.9),
                t > len - 1.5 ? TWBRUSH[2] : blade % 2 ? TWBRUSH[1] : TWBRUSH[0],
              );
          }
        }
    if (map.id === 'duneruins') {
      const scale = map.scaledBy || 1; // (Dune Ruins, Gemini replica, blind round 5: the wall crystals stay where Gemini drew them, picked on the unscaled 40x40 grid and moved with the spacing scale, on the wall's bottom row above the floor)
      for (let gridY = 0; gridY < 40; gridY++)
        for (let gridX = 0; gridX < 40; gridX++) {
          if (hash(gridX, gridY, 216) >= 0.07) continue;
          const tx = Math.round((gridX + 0.5) * scale - 0.5),
            ty = Math.round((gridY + 1) * scale) - 1,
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
          const tileRand = hash(tx, ty, 217);
          if (tileRand < 0.05) {
            const X = tx * T + 3 + Math.floor(hash(tx, ty, 218) * 8),
              Y = ty * T + 4 + Math.floor(hash(tx, ty, 219) * 8); // a puddle with a glint
            for (let dy = -2; dy <= 2; dy++)
              for (let dx = -4; dx <= 4; dx++)
                if ((dx / 4.5) ** 2 + (dy / 2.5) ** 2 <= 1) set(X + dx, Y + dy, dy < 0 ? [70, 96, 120] : [50, 70, 96]);
            set(X - 2, Y - 1, [180, 210, 230]);
          } else if (tileRand < 0.13 && map.biome !== 'cave') {
            // (never runs: this pass is for caves only, so this rubble is never painted)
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
        const ledgePal =
          map.id === 'route3'
            ? R3LEDGE
            : map.id === 'frostmere'
              ? [FROSTCLIFF[4], FROSTCLIFF[3], FROSTCLIFF[2], FROSTCLIFF[1], FROSTCLIFF[0]]
              : /* (Frostmere: the sledding hill's lip in frosted rock) */ (BIOME_BASE[map.biome] || 'grass') === 'grass'
                ? LEDGE
                : [CLIFF[4], CLIFF[3], CLIFF[2], CLIFF[1], CLIFF[0]]; // (a rock lip off the grass)   // (Route 3, blind round 3: Gemini's brighter ledge)
        let runStart = tx,
          runEnd = tx;
        while (map.at(runStart - 1, ty) === 'L') runStart--;
        while (map.at(runEnd + 1, ty) === 'L') runEnd++; /* (polish: the run's ends get round caps, the lip waves a little) */
        for (let x = 0; x < T; x++) {
          const X = tx * T + x,
            bump = X % 4 === 0 ? 1 : 0,
            endDist = Math.min(X - runStart * T, (runEnd + 1) * T - 1 - X),
            wave = Math.round(Math.sin(X * 0.09 + ty) * 1.2),
            cap = endDist < 5 ? 5 - endDist : 0;
          for (let depth = cap; depth <= 8 - Math.min(2, cap >> 1); depth++) {
            const Y = ty * T + 6 + depth + wave;
            let color;
            if (depth === 0) color = ledgePal[0];
            else if (depth <= 5 && map.id === 'route3' && (X % 3 === 0 || (X % 3 === 1 && depth >= 4)) && hash(X, ty, 1710) < 0.75)
              color = ledgePal[4]; /* (Route 3: grass-blade ticks down the face) */
            else if (depth <= 5) color = ledgePal[Math.min(4, 1 + Math.floor(depth * 0.8) + bump)];
            else if (depth === 6) color = map.id === 'route3' ? mix(ledgePal[4], PALETTE.ink, 0.45) : PALETTE.ink;
            else
              color = mix(
                get(X, Y),
                PALETTE.ink,
                map.id === 'route3' ? (depth === 7 ? 0.42 : 0.26) : depth === 7 ? 0.3 : 0.12,
              ); /* (Route 3, blind round 4: a soft dark base, no hard ink line; round 5: a deeper shadow band under it) */
            set(X, Y, color);
          }
        }
      }
    // short-grass tuft marks on grass; ripples, sparkles, embers on the others
    for (let cellY = 0; cellY < H; cellY += 6)
      for (let cellX = 0; cellX < W; cellX += 8) {
        const X = cellX + Math.floor(hash(cellX, cellY, 26) * 6),
          Y = cellY + Math.floor(hash(cellX, cellY, 27) * 4),
          kindId = kind[Y * W + X];
        if (
          hash(cellX, cellY, 28) < 0.35 ||
          [
            [0, 0],
            [2, 0],
            [1, 1],
            [2, -1],
          ].some(([dx, dy]) => kind[(Y + dy) * W + X + dx] !== kindId) ||
          'gTPyYaK'.includes(tileAt(X, Y))
        )
          continue;
        const markPal =
          map.id === 'mirrormere' && KIND_NAME[kindId] === 'grass'
            ? [
                [128, 104, 210],
                [204, 190, 252],
              ]
            : GL[KIND_NAME[kindId]]?.mark;
        if (!markPal || wallAtG?.[Y * W + X]) continue; // (Mirrormere: lilac tuft marks, not green)
        set(X, Y, markPal[0]);
        set(X + 1, Y + 1, markPal[0]);
        set(X + 2, Y, markPal[0]);
        set(X + 2, Y - 1, markPal[1]);
        if (hash(cellX, cellY, 29) < 0.4) set(X, Y - 1, markPal[1]);
      }
    for (let k = 0; k < (W * H) / 220; k++) {
      const X = Math.floor(hash(k, 1, 31) * W),
        Y = Math.floor(hash(k, 2, 31) * H),
        kindName = KIND_NAME[kind[Y * W + X]];
      if (kindName === 'dirt' && hash(k, 3, 31) < 0.6) {
        const pathPal = PATHS[map.biome];
        set(X, Y + 1, pathPal ? pathPal[0] : PALETTE.dirtD);
        set(X + 1, Y + 1, pathPal ? pathPal[0] : PALETTE.dirtD);
        set(X, Y, pathPal ? pathPal[4] : PALETTE.dirtL);
        set(X + 1, Y, pathPal ? pathPal[3] : [232, 220, 196]);
      } else if (kindName === 'sand' && hash(k, 3, 31) < 0.06) {
        set(X, Y, [250, 236, 220]);
        set(X + 1, Y, [236, 196, 180]);
      } else if (
        (kindName === 'cave' || kindName === 'volcanic' || kindName === 'desert') &&
        hash(k, 3, 31) < 0.5 &&
        !(map.id === 'thornwick' && wallAtG?.[Y * W + X])
      ) {
        /* (Thornwick, blind round 2: no sand pebbles on the rock faces) */ const speckPal =
          kindName === 'cave' ? CAVEW : kindName === 'volcanic' ? VOLC : DESERT;
        set(X, Y + 1, speckPal[0]);
        set(X + 1, Y + 1, speckPal[0]);
        set(X, Y, speckPal[3]);
      } else if (kindName === 'snow' && hash(k, 3, 31) < 0.4) set(X, Y, [255, 255, 255]);
    }
  }

  // ---- Sparkfield (Gemini's Electric design): lightning cracks glowing in the scorched earth, waterfalls over the cliffs, copper
  // cables lying on the grass
  const falls = [],
    crackPx = [],
    sparkAt = [];
  if (!map.indoor && map.id === 'sparkfield') {
    // (unusedCopy is never read: the cracks blend with srcPixels, the copy below)
    const unusedCopy = new Uint8ClampedArray(groundPixels);
    // jagged lightning cracks: random walks of short straight runs that fork, kept inside the scorched ground
    const isScorch = (X, Y) => X > 0 && Y > 0 && X < W && Y < H && KIND_NAME[kind[(Y | 0) * W + (X | 0)]] === 'scorch',
      srcPixels = new Uint8ClampedArray(groundPixels);
    const scorchTiles = [];
    for (let ty = 0; ty < map.h; ty++) for (let tx = 0; tx < map.w; tx++) if (map.at(tx, ty) === 'e') scorchTiles.push([tx, ty]);
    // one crack from (x, y): `runs` straight runs zigzagging about `angle`, `width` px wide (2 for a main crack, 1 for its forks),
    // blue when isArc, else yellow; it stops where the scorched ground ends; its pixels go to crackPx, a few sparks to sparkAt
    const drawCrack = (x, y, angle, runs, width, isArc, seed) => {
      for (let i = 0; i < runs; i++) {
        const len = 3 + hash(seed, i, 1056) * 5,
          runAngle = angle + (i % 2 ? 0.7 : -0.7) + (hash(i, seed, 1057) - 0.5) * 0.5; // (zigzag)
        for (let t = 0; t < len; t++) {
          x += Math.cos(runAngle);
          y += Math.sin(runAngle) * 0.8;
          if (!isScorch(x, y)) return;
          const X = Math.round(x),
            Y = Math.round(y);
          for (let dy = 0; dy < Math.min(width, 2); dy++) {
            const color =
              dy === 0 && hash(X, Y, 1054) < 0.3 ? (isArc ? [220, 248, 255] : [255, 252, 200]) : isArc ? [120, 222, 255] : [255, 228, 64];
            set(X, Y + dy, color);
            crackPx.push(X, Y + dy, isArc ? 1 : 0);
          }
          for (const [dx, dy] of [
            [0, -1],
            [0, width],
            [-1, 0],
            [1, 0],
          ]) {
            if (!isScorch(X + dx, Y + dy)) continue;
            const pixelIndex = ((Y + dy) * W + X + dx) * 4;
            set(
              X + dx,
              Y + dy,
              mix(
                [srcPixels[pixelIndex], srcPixels[pixelIndex + 1], srcPixels[pixelIndex + 2]],
                isArc ? [50, 130, 170] : [170, 130, 20],
                width > 1 ? 0.45 : 0.25,
              ),
            );
          }
          if (hash(X, Y, 1055) < 0.03) sparkAt.push([X, Y, isArc]);
        }
        if (width > 1 && hash(seed, i, 1058) < 0.3)
          drawCrack(
            x,
            y,
            runAngle + (hash(i, seed, 1059) < 0.5 ? 1 : -1) * (0.7 + hash(seed, i, 1060) * 0.5),
            2 + Math.floor(hash(seed, i, 1061) * 3),
            1,
            isArc,
            seed * 7 + i + 1,
          );
      }
    };
    scorchTiles.forEach(([tx, ty], tileIndex) => {
      if (hash(tx, ty, 1062) > 0.42) return;
      const x = tx * T + 8,
        y = ty * T + 8;
      if (!isScorch(x, y)) return;
      const isArc = hash(tx, ty, 1063) < 0.4;
      drawCrack(x, y, hash(tx, ty, 1064) * TAU, 6, 2, isArc, tileIndex * 31 + 5);
      drawCrack(x, y, hash(tx, ty, 1064) * TAU + Math.PI, 5, 2, isArc, tileIndex * 31 + 17);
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
        const isTop = map.at(tx, ty - 1) !== 'F',
          isFoot = map.at(tx, ty + 1) !== 'F',
          isEdgeLeft = map.at(tx - 1, ty) !== 'F',
          isEdgeRight = map.at(tx + 1, ty) !== 'F';
        for (let y = 0; y < T; y++)
          for (let x = -2; x < T + 2; x++) {
            const X = tx * T + x,
              Y = ty * T + y,
              wobble = Math.round((smooth(X, Y, 5, 1061) - 0.5) * 7);
            if ((x < 0 && (!isEdgeLeft || x < wobble - 1)) || (x >= T && (!isEdgeRight || x - T > wobble))) continue;
            if ((isEdgeLeft && x < wobble - 1) || (isEdgeRight && x > T - 1 + wobble)) continue;
            if (map.id === 'route6' && x < 9 + wobble) continue; // (Route 6: a narrower fall, hugging the cliff face)
            const streak = hash(X >> 1, 0, 1060),
              darkNoise = smooth(X, Y * 0.25, 3, 1062);
            let color = streak < 0.22 ? [216, 242, 252] : streak < 0.5 ? [130, 196, 236] : streak < 0.8 ? [80, 156, 216] : [50, 116, 186];
            if (darkNoise < 0.3) color = mix(color, [40, 100, 170], 0.4);
            const foam = smooth(X * 0.6, Y * 0.18, 4, 1063);
            if (foam > 0.62) color = mix(color, [236, 248, 255], Math.min(1, (foam - 0.62) * 5));
            if ((isEdgeLeft && x < wobble + 1) || (isEdgeRight && x > T - 3 + wobble)) color = [226, 246, 255];
            if (isTop && y < 3) color = y === 0 ? [36, 90, 150] : [200, 236, 250];
            if (isFoot && y > T - 7) color = BAYER[(Y & 3) * 4 + (X & 3)] < 0.85 - (T - 1 - y) * 0.08 ? [240, 250, 255] : [170, 220, 245];
            if (map.id === 'emberfall') color = mix(color, [168, 222, 206], 0.4);
            if (map.id === 'route6') color = mix(color, [226, 246, 255], 0.45); // (Route 6: Gemini's fall is thin white streams)
            kind[Y * W + X] = GL.water.id;
            set(X, Y, color);
          }
        if (isFoot && map.id !== 'route6')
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
    for (const cable of map.cables || [])
      for (let k = 0; k < cable.length - 1; k++) {
        const [ax, ay] = cable[k],
          [bx, by] = cable[k + 1],
          steps = Math.ceil(Math.hypot(bx - ax, by - ay) * T);
        for (let i = 0; i <= steps; i++) {
          const t = i / steps,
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
    for (const [upperX, upperY, upperW, upperH] of map.upper || [])
      for (let Y = upperY * T; Y < (upperY + upperH) * T; Y++)
        for (let X = upperX * T; X < (upperX + upperW) * T; X++) {
          if (X >= W || Y >= H) continue;
          const kindName = KIND_NAME[kind[Y * W + X]];
          if (kindName === 'grass' || kindName === 'dirt') set(X, Y, mix(get(X, Y), [96, 150, 140], 0.24));
        } // (blind round 4: the raised levels catch more moonlight than the ground below)
    for (let k = 0; k < (W * H) / 260; k++) {
      const X = Math.floor(hash(k, 1, 1410) * W),
        Y = Math.floor(hash(k, 2, 1410) * H);
      if (KIND_NAME[kind[Y * W + X]] !== 'grass' || wallAtG?.[Y * W + X]) continue;
      const color = [
        [196, 98, 40],
        [168, 70, 34],
        [214, 140, 56],
      ][Math.floor(hash(k, 3, 1410) * 3)];
      set(X, Y, color);
      set(X + 1, Y, mix(color, [70, 30, 14], 0.4));
      if (hash(k, 4, 1410) < 0.5) set(X, Y + 1, mix(color, [70, 30, 14], 0.3));
    }
  }

  // (Mistral Heights: the Cloudway's launch pier out over the clouds: its stone underside dropping into them, white railings down both
  // sides, a blue-and-white wind sock at the tip)
  if (map.id === 'mistral') {
    let pierLeft = map.w,
      pierTop = map.h,
      pierBottom = -1;
    for (let ty = 0; ty < map.h; ty++)
      for (let tx = 0; tx < map.w; tx++)
        if (map.at(tx, ty) === 'Q' && map.at(tx, ty - 1) === '~' && map.at(tx, ty + 3) === '~') {
          pierLeft = Math.min(pierLeft, tx);
          pierTop = Math.min(pierTop, ty);
          pierBottom = Math.max(pierBottom, ty + 2);
        }
    if (pierBottom > 0) {
      const X0 = pierLeft * T,
        X1 = map.w * T,
        Y0 = pierTop * T,
        Y1 = (pierBottom + 1) * T;
      for (let X = X0; X < X1; X++)
        for (let k = 0; k < 14; k++) {
          const Y = Y1 + k;
          if (Y >= H) break;
          set(X, Y, k === 0 ? PALETTE.ink : k < 3 ? MISTCLIFF[3] : mix(MISTCLIFF[2], MISTCLIFF[1], k / 14));
          if (k === 13) set(X, Y, PALETTE.ink);
        } // the underside
      for (let X = X0; X < X1; X++) for (let k = 14; k < 22 && Y1 + k < H; k++) shadeAt(X, Y1 + k, 0.25 * (1 - (k - 14) / 8));
      for (const railY of [Y0 + 1, Y1 - 3])
        for (let X = X0 - 2; X < X1; X++) {
          set(X, railY, PALETTE.ink);
          set(X, railY + 1, [250, 250, 252]);
          set(X, railY + 2, [190, 194, 204]);
          if ((X - X0) % 12 === 0) for (let k = -6; k < 3; k++) set(X, railY + k, k === -6 ? PALETTE.ink : [236, 238, 244]);
        } // the railings
    }
  }
  // (Ironvale: the canal deep in the gorge's shade, the gorge's near (south) rim seen from above as a rock edge along the water, ore rails
  // on their sleepers, and the rail tunnel's mouth east: timber posts and a lintel, the dark going in)
  if (map.id === 'ironvale') {
    for (let ty = 0; ty < map.h; ty++)
      for (let tx = 0; tx < map.w; tx++) {
        if (map.at(tx, ty) !== 'w') continue;
        const isRim = map.at(tx, ty + 1) !== 'w' && map.at(tx, ty + 1) !== 'B';
        for (let y = 0; y < T; y++)
          for (let x = 0; x < T; x++) {
            const X = tx * T + x,
              Y = ty * T + y,
              rimY = y - (T - 7) + Math.round((smooth(X, 0, 5, 2440) - 0.5) * 3);
            set(X, Y, mix(get(X, Y), [10, 22, 40], 0.3));
            if (isRim && rimY >= 0)
              set(
                X,
                Y,
                rimY === 0 ? PALETTE.ink : rimY === 1 ? IRONCLIFF[1] : rimY < 4 ? IRONCLIFF[2] : rimY < 6 ? IRONCLIFF[3] : IRONCLIFF[4],
              );
          }
      }
    const drawRail = (fromTx, toTx, ty) => {
      const Y0 = ty * T + 4,
        Y1 = ty * T + 11;
      for (let X = fromTx * T; X < (toTx + 1) * T; X++) {
        if (X % 6 < 3) for (let Y = Y0 - 1; Y <= Y1 + 1; Y++) set(X, Y, X % 6 === 0 ? [110, 74, 46] : [84, 54, 34]);
        for (const Y of [Y0, Y1]) {
          set(X, Y, [170, 170, 176]);
          set(X, Y + 1, [70, 70, 78]);
        }
      }
    };
    drawRail(44, 53, 27);
    drawRail(45, 51, 38);
    for (let Y = 26 * T; Y < 29 * T; Y++)
      for (let X = 49 * T; X < 54 * T; X++) set(X, Y, mix(get(X, Y), [8, 6, 8], Math.min(0.85, ((X - 49 * T) / (5 * T)) * 1.1))); // the dark of the tunnel
    for (let X = 49 * T; X < 49 * T + 6; X++) {
      for (let Y = 26 * T - 6; Y < 29 * T + 2; Y++)
        set(X, Y, X === 49 * T || X === 49 * T + 5 ? PALETTE.ink : X < 49 * T + 3 ? WOOD[3] : WOOD[1]);
    } // the lintel across the mouth
    for (const Y0 of [26 * T - 10, 29 * T - 2])
      for (let Y = Y0; Y < Y0 + 12; Y++)
        for (let X = 48 * T + 4; X < 50 * T; X++)
          set(X, Y, Y === Y0 || X === 48 * T + 4 || X === 50 * T - 1 ? PALETTE.ink : Y < Y0 + 3 ? WOOD[3] : WOOD[2]); // the posts each side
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
            rockR = 2 + (hash(tx, ty, 233) < 0.3 ? 1 : 0);
          for (let dy = -rockR; dy <= rockR; dy++)
            for (let dx = -rockR - 1; dx <= rockR + 1; dx++) {
              if ((dx / (rockR + 1)) ** 2 + (dy / rockR) ** 2 > 1) continue;
              set(X + dx, Y + dy, dy < 0 && dx < 1 ? CLIFF[4] : dy <= 0 ? CLIFF[3] : CLIFF[1]);
            }
          for (let dx = -rockR; dx <= rockR + 2; dx++) set(X + dx, Y + rockR + 1, CLIFF[0]);
          continue;
        }
        if (
          !'.cnvdou'.includes(map.at(tx, ty)) ||
          (map.objects || []).some(
            (obj) => tx >= obj.x - 1 && tx < obj.x + (obj.w || 1) + 1 && ty >= obj.y - 1 && ty < obj.y + (obj.h || 1) + 1,
          )
        )
          continue;
        const tileRand = hash(tx, ty, 211);
        if (tileRand > 0.12) continue;
        const X = tx * T + 3 + Math.floor(hash(tx, ty, 212) * 9),
          Y = ty * T + 4 + Math.floor(hash(tx, ty, 213) * 9),
          kindName = KIND_NAME[kind[Y * W + X]],
          isBig = tileRand < 0.04;
        if (
          kindName === 'grass' ||
          kindName === 'grassy' ||
          kindName === 'dirt' ||
          kindName === 'water' ||
          kindName === 'deep' ||
          kindName === 'lava'
        )
          continue;
        const stonePal =
          kindName === 'snow'
            ? SNOW
            : kindName === 'desert'
              ? DESERT
              : kindName === 'volcanic'
                ? VOLC
                : kindName === 'seabed'
                  ? SEABED
                  : kindName === 'cave'
                    ? CAVE
                    : kindName === 'cloud'
                      ? CLOUD
                      : null;
        if (!stonePal) continue;
        if (kindName === 'volcanic' && !isBig) {
          for (let i = 0; i < 6; i++) set(X + i, Y + Math.round(Math.sin(i * 1.3 + tx) * 1.2), i === 2 ? LAVA[2] : VOLC[0]);
          continue;
        } // a glowing crack
        if (kindName === 'snow') {
          for (let i = -3; i <= 3; i++) {
            set(X + i, Y, SNOW[4]);
            if (Math.abs(i) < 2) set(X + i, Y - 1, SNOW[4]);
            set(X + i, Y + 1, SNOW[1]);
          }
          continue;
        } // a drift
        const stoneR = isBig ? 3 : 2; // a stone with a lit top and a shadow
        for (let dy = -stoneR; dy <= stoneR; dy++)
          for (let dx = -stoneR - 1; dx <= stoneR + 1; dx++) {
            if ((dx / (stoneR + 1)) ** 2 + (dy / stoneR) ** 2 > 1) continue;
            set(X + dx, Y + dy, dy < 0 && dx < 1 ? stonePal[4] : dy <= 0 ? stonePal[3] : stonePal[1]);
          }
        for (let dx = -stoneR; dx <= stoneR + 2; dx++) shadeAt(X + dx, Y + stoneR + 1, 0.35);
      }

  // ---- the tall grass: tufts on a staggered grid inside the patch, a ragged edge from noise; their dark bed on the ground
  const tufts = [],
    tallField = field(Object.keys(TALL).join(''), 0.22, 77, 0.32);
  for (let y = 4, row = 0; y < H + 6; y += 5, row++)
    for (let x = 2 + (row & 1) * 3.5; x < W; x += 7) {
      const X = Math.round(x + (hash(Math.round(x), y, 40) - 0.5) * 2),
        Y = y;
      let ch = tileAt(X, Y - 2);
      if (!TALL[ch]) ch = [tileAt(X - 6, Y - 2), tileAt(X + 6, Y - 2), tileAt(X, Y - 8), tileAt(X, Y + 4)].find((nearCh) => TALL[nearCh]);
      const tuftStyle =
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
      if (!tuftStyle || (ch === 'g' && (map.id === 'sparkfield' || map.id === 'sourmire'))) continue; // (Sparkfield's brush and Sourmire's reeds are drawn as clumps, below)
      if (tallField(X, Y - 2) < 0.5 + (smooth(X, Y, 6, 41) - 0.5) * 0.12)
        continue; /* (polish: round patch edges from a smooth field, not tile steps) */
      if (ch === 'u') continue; // (cave rubble is painted into the ground below, not drawn as tufts)
      {
        // (the blind judges, round 4: "tall grass is two rigid dark rectangles with square corners". A patch's outer corners are rounded: in a corner tile, no tuft beyond a quarter circle about the tile's inner corner. The tile is still tall grass to walk in)
        const tx = Math.floor(X / T),
          ty = Math.floor((Y - 2) / T),
          isTallTile = (tileX, tileY) => !!TALL[map.at(tileX, tileY)];
        let isCut = false;
        if (isTallTile(tx, ty))
          for (const [sideX, sideY] of [
            [-1, -1],
            [1, -1],
            [-1, 1],
            [1, 1],
          ])
            if (
              !isTallTile(tx + sideX, ty) &&
              !isTallTile(tx, ty + sideY) &&
              Math.hypot(X - (tx + (sideX < 0 ? 1 : 0)) * T, Y - 2 - (ty + (sideY < 0 ? 1 : 0)) * T) > T - 2.5
            )
              isCut = true;
        if (isCut) continue;
      }
      // (v: which of the four tuft pictures; ph: its sway's phase; K: its style: palette, floor colours, sway)
      tufts.push({ x: X, y: Y, v: Math.floor(hash(X, Y, 42) * 4), ph: hash(X, Y, 43) * TAU, K: tuftStyle });
    }
  if (!map.indoor)
    for (const tuft of tufts)
      for (let dy = -5; dy <= 2; dy++)
        for (let dx = -6; dx <= 6; dx++) {
          if ((dx * dx) / 36 + (dy * dy) / 16 > 1) continue;
          const X = tuft.x + dx,
            Y = tuft.y + dy;
          if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
          set(X, Y, tuft.K.floor[hash(X, Y, 44) < 0.25 ? 1 : 0]);
        }
  if (!map.indoor && map.id === 'wyrmscale' && wallAtG) {
    // (Wyrmscale, blind round 2: a dark shadow at every cliff's foot, over the tall grass's bed too; the plateau's west face throws its shadow on the woods; the plaza's kerb shadows the grass below it)
    // (unusedCopy is never read, nor is i further down: the two `void` lines only name them)
    const unusedCopy = new Uint8ClampedArray(groundPixels);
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
    void unusedCopy;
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
      nookX = Math.round(20 * MS) * T; // (Mirrormere, blind round 1: the nook's east side a thin earth face; the terrace's stairs one slanting flight of white stone, cheek walls each side, its shadow to the east)
    for (let Y = 0; Y < (3 * T + 8) * MS; Y++)
      for (let X = nookX - 2; X < nookX + 12; X++) {
        const localX = X - nookX;
        if (localX < 1) set(X, Y, mix(GL.grass.px(X + 0.5, Y + 0.5, X, Y, 1, null, map), [236, 226, 255], 0.5));
        else if (localX < 5) set(X, Y, localX === 1 ? MMCLIFF[4] : localX === 4 ? MMCLIFF[0] : MMCLIFF[(Y >> 2) % 3 ? 2 : 1]);
        else shadeAt(X, Y, 0.4 * (1 - (localX - 5) / 7));
      }
    for (let ty = Math.round(8 * MS); ty < Math.round(11 * MS); ty++)
      for (let tx = Math.round(15 * MS); tx < Math.round(18 * MS); tx++)
        if (map.at(tx, ty) === '=')
          for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) set(tx * T + x, ty * T + y, MMCLIFF[(x + y * 3) % 7 === 0 ? 0 : 2]);
    const stairPal = [
        [124, 112, 128],
        [180, 170, 182],
        [208, 200, 208],
        [228, 222, 228],
        [246, 242, 246],
      ],
      stairTop = Math.round((7 * T + 10) * MS),
      stairBottom = Math.round((10 * T + 14) * MS); // (blind round 3: grey-white stone, cheek walls)
    for (let Y = stairTop; Y < stairBottom; Y++) {
      const along = (Y - stairTop) / (stairBottom - stairTop),
        stairLeft = Math.round(Math.round(15 * MS) * T + 1 + along * 24 * MS),
        stairW = Math.round(24 * MS),
        stepRow = (Y - stairTop) % 6; // (blind round 4: narrower, more slanted)
      for (let X = stairLeft - 5; X < stairLeft + stairW + 10; X++) {
        const localX = X - stairLeft;
        if (localX >= stairW + 5) {
          shadeAt(X, Y, 0.45 * (1 - (localX - stairW - 5) / 5));
          continue;
        }
        set(
          X,
          Y,
          localX < 0 || localX >= stairW
            ? localX === -5 || localX === stairW + 4
              ? [60, 46, 80]
              : localX === -4 || localX === stairW
                ? stairPal[4]
                : (Y + (localX < 0 ? 0 : 3)) % 7 === 0
                  ? stairPal[0]
                  : stairPal[2]
            : stepRow === 0
              ? stairPal[4]
              : stepRow < 3
                ? stairPal[3]
                : stepRow === 5
                  ? stairPal[0]
                  : stairPal[2],
        );
      }
    }
  }
  if (!map.indoor && map.id === 'breakstone') {
    // (Breakstone, blind round 3: Gemini's stairs are single slanting flights of grey stone, cheek walls each side, a shadow down their east side)
    const drawFlight = (topY, bottomY, topLeft, bottomLeft, topW, bottomW) => {
      for (let Y = topY; Y < bottomY; Y++) {
        const along = (Y - topY) / (bottomY - topY),
          stairLeft = Math.round(topLeft + (bottomLeft - topLeft) * along),
          stairW = Math.round(topW + (bottomW - topW) * along),
          stepRow = (Y - topY) % 6;
        for (let X = stairLeft - 3; X < stairLeft + stairW + 6; X++) {
          if (X < 0 || X >= W) continue;
          const localX = X - stairLeft;
          if (localX >= stairW + 3) {
            shadeAt(X, Y, 0.45 * (1 - (localX - stairW - 3) / 3));
            continue;
          }
          let color =
            localX < 0 || localX >= stairW
              ? localX === -3 || localX === stairW + 2
                ? PALETTE.ink
                : localX === -2 || localX === stairW
                  ? BST0[3]
                  : BST0[1]
              : stepRow === 0
                ? BST0[4]
                : stepRow < 3
                  ? BST0[3]
                  : stepRow === 5
                    ? BST0[0]
                    : BST0[1];
          if (localX >= 0 && localX < stairW && stepRow > 0 && stepRow < 3 && hash(X >> 2, ((Y - topY) / 6) | 0, 1840) < 0.18)
            color = mix(color, [120, 140, 70], 0.4);
          set(X, Y, color);
        }
      }
    };
    for (let ty = 0; ty < map.h; ty++)
      for (let tx = 0; tx < map.w; tx++)
        if (map.at(tx, ty) === '=')
          for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) set(tx * T + x, ty * T + y, BRKCLIFF[(x + y * 3) % 7 === 0 ? 0 : 1]); // (rock under the flights' slant)
    drawFlight(7 * T, 10 * T, 11 * T, 12 * T, 62, 48); // the main flight down the middle face
    drawFlight(15 * T, 18 * T, 8 * T, 6 * T, 46, 46);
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
    const clumpSprites = [0, 1, 2].map((variant) => {
      const w = 24,
        h = 22,
        painter = sprite(w, h),
        brushPal = SPARKBRUSH.pal; // a leafy mound, lit from the top left, spiky tips along its crown
      for (let y = 3; y < h; y++)
        for (let x = 0; x < w; x++) {
          const dx = (x - 12) / (7 + variant),
            dy = (y - 16) / 5.5,
            distSq = dx * dx + dy * dy + (hash(x >> 1, y >> 1, 1117 + variant) - 0.5) * 0.25;
          if (distSq > 1 || y > h - 2) continue;
          const light = 0.55 - (dx * 0.5 + dy * 0.6) + (hash(x, y, 1118 + variant) - 0.5) * 0.5,
            isLeaf = (x + (y >> 1) * 3) % 4 === 0;
          painter.put(
            x,
            y,
            isLeaf && light > 0.4
              ? brushPal[4]
              : light > 0.75
                ? brushPal[3]
                : light > 0.35
                  ? brushPal[2]
                  : light > 0
                    ? brushPal[1]
                    : brushPal[0],
          );
        }
      for (let k = 0; k < 18; k++) {
        const bladeX = 2 + k * 1.2 + hash(k, variant, 1119) * 2,
          bladeTop = 15 - Math.sqrt(Math.max(0, 1 - ((bladeX - 12) / 10) ** 2)) * 6,
          len = 5 + Math.floor(hash(k, variant, 1120) * 8),
          lean = (bladeX - 12) * 0.18 + (hash(variant, k, 1121) - 0.5) * 0.5;
        for (let t = 0; t < len; t++) painter.put(bladeX + lean * t, bladeTop - t, t === len - 1 ? brushPal[4] : brushPal[3]);
        if (k % 4 === 1) {
          const tipX = Math.round(bladeX + lean * len),
            tipY = Math.round(bladeTop - len);
          painter.rect(tipX - 1, tipY - 1, 3, 3, [255, 236, 60]);
          painter.put(tipX, tipY, [255, 255, 210]);
        }
      }
      return inked(painter).done();
    });
    for (let y = 6, row = 0; y < H + 8; y += 14, row++)
      for (let x = 4 + (row & 1) * 13; x < W; x += 26) {
        const X = Math.round(x + (hash(x, y, 1113) - 0.5) * 5),
          Y = Math.round(y + (hash(x, y, 1114) - 0.5) * 3);
        if (tileAt(X, Y - 4) !== 'g' || tallField(X, Y - 4) < 0.55) continue;
        for (let dy = -4; dy <= 2; dy++)
          for (let dx = -11; dx <= 11; dx++) if ((dx * dx) / 121 + (dy * dy) / 16 <= 1) shadeAt(X + dx, Y + dy, 0.45);
        const img = clumpSprites[Math.floor(hash(X, Y, 1115) * 3)],
          phase = hash(X, Y, 1116) * TAU;
        items.push({
          y: Y,
          x: X,
          h: 22,
          w: 24,
          draw: (ctx, frame) => {
            const sway = Math.round(Math.sin(frame * 0.05 + phase) * 0.8);
            ctx.drawImage(img, 0, 0, 24, 13, X - 12 + sway, Y - 21, 24, 13);
            ctx.drawImage(img, 0, 13, 24, 9, X - 12, Y - 8, 24, 9);
          },
        });
      }
  }
  // Sourmire (Gemini's Poison design): tall reeds, clumps of long blades leaning out, lit along one edge, dark teal (purple in the south-east)
  if (map.id === 'sourmire') {
    const makeReed = (pal, variant) => {
      const w = 26,
        h = 34,
        painter = sprite(w, h);
      for (let k = 0; k < 16; k++) {
        const bladeX = 3 + k * 1.3 + hash(k, variant, 1580) * 2,
          len = 16 + Math.floor(hash(k, variant, 1581) * 16) - Math.abs(bladeX - 13) * 0.6,
          lean = (bladeX - 13) * 0.05 + (hash(variant, k, 1582) - 0.5) * 0.3,
          isBack = k % 2 === 0;
        for (let t = 0; t < len; t++) {
          const x = Math.round(bladeX + lean * t + lean * t * t * 0.02),
            y = h - 1 - t,
            width = t < len * 0.6 ? 2 : 1;
          for (let dx = 0; dx < width; dx++)
            painter.put(x + dx, y, dx === 0 && !isBack ? pal[3] : t > len - 3 ? pal[4] : isBack ? pal[1] : pal[2]);
        }
      }
      return inked(painter).done();
    };
    const reedSprites = [0, 1, 2].map((variant) => makeReed(BOGTALL.pal, variant)),
      purpleReedSprites = [0, 1, 2].map((variant) => makeReed(BOGTALLP.pal, variant + 5));
    for (let y = 8, row = 0; y < H + 10; y += 9, row++)
      for (let x = 3 + (row & 1) * 7; x < W; x += 14) {
        const X = Math.round(x + (hash(x, y, 1583) - 0.5) * 5),
          Y = Math.round(y + (hash(x, y, 1584) - 0.5) * 3);
        if (tileAt(X, Y - 3) !== 'g' || tallField(X, Y - 3) < 0.5) continue;
        for (let dy = -3; dy <= 2; dy++)
          for (let dx = -10; dx <= 10; dx++) if ((dx * dx) / 100 + (dy * dy) / 9 <= 1) shadeAt(X + dx, Y + dy, 0.4);
        const img = (X > 25 * T && Y > 17 * T ? purpleReedSprites : reedSprites)[Math.floor(hash(X, Y, 1585) * 3)],
          phase = hash(X, Y, 1586) * TAU;
        items.push({
          y: Y,
          x: X,
          h: 34,
          w: 26,
          draw: (ctx, frame) => {
            const sway = Math.round(Math.sin(frame * 0.04 + phase + X * 0.02) * 1.2);
            ctx.drawImage(img, 0, 0, 26, 20, X - 13 + sway, Y - 33, 26, 20);
            ctx.drawImage(img, 0, 20, 26, 14, X - 13, Y - 13, 26, 14);
          },
        });
      }
  }
  const tuftRows = new Map();
  for (const tuft of tufts) {
    if (!tuftRows.has(tuft.y)) tuftRows.set(tuft.y, []);
    tuftRows.get(tuft.y).push(tuft);
  }
  for (const [y, rowTufts] of tuftRows) {
    const x0 = Math.min(...rowTufts.map((tuft) => tuft.x)),
      x1 = Math.max(...rowTufts.map((tuft) => tuft.x));
    items.push({
      y,
      h: 12,
      draw: (ctx, frame, view) => {
        const wave = frame * 0.05;
        for (const tuft of rowTufts) {
          if (tuft.x < view.x0 - 8 || tuft.x > view.x1 + 8) continue;
          const sway = Math.round(
              (Math.sin(wave - tuft.x * 0.045 - tuft.y * 0.02) * 0.9 + Math.sin(frame * 0.11 + tuft.ph) * 0.3) * tuft.K.sway,
            ),
            img = spriteSet.tuftSet(tuft.K.pal)[tuft.v];
          ctx.drawImage(img, 0, 6, 10, 5, tuft.x - 5, tuft.y - 4, 10, 5);
          ctx.drawImage(img, 0, 0, 10, 6, tuft.x - 5 + sway, tuft.y - 10, 10, 6);
        }
      },
      x0,
      x1,
    });
  }

  // ---- trees: a jittered staggered grid inside the forest tiles; a lone tree tile gets one tree in its middle
  const trees = [];
  const isTreeTile = (x, y) => y < H && x >= -8 && x < W + 8 && tileAt(x, y) === 'T'; // (outside the map counts as forest for collision, but no tree stands off its bottom: the shore shows)
  for (let gridY = 6, row = 0; gridY < H + 14; gridY += 13, row++)
    for (let gridX = 4 + (row & 1) * 9; gridX < W; gridX += 18) {
      const x = Math.round(gridX + (hash(gridX, gridY, 1) - 0.5) * 8),
        y = Math.round(gridY + (hash(gridX, gridY, 2) - 0.5) * 5);
      if (!(isTreeTile(x, y) && isTreeTile(x - 6, y) && isTreeTile(x + 6, y) && isTreeTile(x, y - 4))) continue;
      trees.push({
        x,
        y,
        v: Math.floor(hash(gridX, gridY, 3) * spriteSet.trees.length),
        ph: hash(gridX, gridY, 6) * TAU,
        flip: hash(gridX, gridY, 7) < 0.5,
      });
    }
  for (let ty = 0; ty < map.h; ty++)
    for (let tx = 0; tx < map.w; tx++) {
      if (map.at(tx, ty) !== 'T') continue;
      const cx = tx * T + 8,
        cy = ty * T + 13;
      if (!trees.some((tree) => Math.abs(tree.x - cx) < 12 && Math.abs(tree.y - cy) < 10))
        trees.push({
          x: cx,
          y: cy,
          v: Math.floor(hash(tx, ty, 3) * spriteSet.trees.length),
          ph: hash(tx, ty, 6) * TAU,
          flip: hash(tx, ty, 7) < 0.5,
        });
    }
  if (map.id === 'wyrmscale' || map.id === 'mirrormere' || map.id === 'glimmerglade') trees.length = 0; // (Wyrmscale: its trees are set pieces: old pines, firs, round green and golden trees)
  for (const tree of trees) {
    const treeSprite = spriteSet.trees[tree.v],
      rx = treeSprite.w * 0.7,
      ry = treeSprite.w * 0.32; // the shade on the ground under the crown (reference B: long, deep, cast down-right)
    for (let Y = Math.floor(tree.y - ry); Y < tree.y + ry + 4; Y++)
      for (let X = Math.floor(tree.x + 8 - rx); X < tree.x + 8 + rx; X++) {
        const distSq = ((X - tree.x - 8) / rx) ** 2 + ((Y - tree.y - 2) / ry) ** 2;
        if (distSq <= 1) shadeAt(X, Y, distSq < 0.45 ? 0.55 : 0.3);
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
  const tintTree = (tree, filter) => {
    const key = tree.cv;
    let byFilter = TINT_TREES.get(key);
    if (!byFilter) TINT_TREES.set(key, (byFilter = new Map()));
    let tinted = byFilter.get(filter);
    if (!tinted) {
      const [canvas, copyCtx] = makeCanvas(tree.cv.width, tree.cv.height);
      copyCtx.filter = filter;
      copyCtx.drawImage(tree.cv, 0, 0);
      tinted = { ...tree, cv: canvas };
      byFilter.set(filter, tinted);
    }
    return tinted;
  };
  const satTree = (tree) => {
    let saturated = SAT_TREES.get(tree);
    if (!saturated) {
      const [canvas, copyCtx] = makeCanvas(tree.cv.width, tree.cv.height);
      copyCtx.filter = 'saturate(1.3)';
      copyCtx.drawImage(tree.cv, 0, 0);
      saturated = { ...tree, cv: canvas };
      SAT_TREES.set(tree, saturated);
    }
    return saturated;
  };
  for (const tree of trees) {
    const plainSprite = (
      map.id === 'route2'
        ? spriteSet.treesR2
        : map.id === 'route3'
          ? spriteSet.treesR3
          : map.id === 'mossgrove' || map.id === 'fenmoor'
            ? spriteSet.treesMoss
            : GEM_TEMPERATE.has(map.id)
              ? spriteSet.treesR1
              : spriteSet.trees
    )[tree.v];
    const treeSprite =
      map.id === 'route5' || map.id === 'saltreach'
        ? satTree(plainSprite)
        : TREE_TINT[map.id]
          ? tintTree(plainSprite, TREE_TINT[map.id])
          : plainSprite; // (Route 5, blind round 2: Gemini's crowns more saturated, as the ground; a copy made once, not a filter per draw)   // (Route 1: its own crown palette, same shapes)
    if (map.biome !== 'snow' && map.biome !== 'desert')
      for (let k = 0; k < 4; k++) {
        // (reference B: fallen leaves round the trees)
        const leafX = Math.round(tree.x - 22 + hash(tree.x, tree.y, 760 + k) * 44),
          leafY = Math.round(tree.y + 2 + hash(tree.x, tree.y, 770 + k) * 18);
        if (
          leafX < 1 ||
          leafY < 1 ||
          leafX >= W - 2 ||
          leafY >= H - 1 ||
          KIND_NAME[kind[leafY * W + leafX]] !== 'grass' ||
          tileAt(leafX, leafY) === 'T'
        )
          continue;
        const color = [
          [214, 120, 46],
          [188, 82, 40],
          [226, 170, 64],
        ][Math.floor(hash(tree.x, tree.y, 780 + k) * 3)];
        set(leafX, leafY, color);
        set(leafX + 1, leafY, mix(color, [90, 50, 20], 0.35));
      }
    items.push({
      y: tree.y,
      x: tree.x,
      h: treeSprite.hh,
      w: treeSprite.w + 4,
      draw: (ctx, frame) => {
        const X = Math.round(tree.x - treeSprite.cw / 2),
          Y = Math.round(tree.y - treeSprite.hh + 2),
          sway = Math.round(Math.sin(frame * 0.024 + tree.ph) * 0.6);
        ctx.save();
        if (tree.flip) {
          ctx.translate(X * 2 + treeSprite.cw, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(
          treeSprite.cv,
          0,
          treeSprite.split,
          treeSprite.cw,
          treeSprite.hh - treeSprite.split,
          X,
          Y + treeSprite.split,
          treeSprite.cw,
          treeSprite.hh - treeSprite.split,
        );
        ctx.drawImage(
          treeSprite.cv,
          0,
          0,
          treeSprite.cw,
          treeSprite.split,
          X + (tree.flip ? -sway : sway),
          Y,
          treeSprite.cw,
          treeSprite.split,
        );
        ctx.restore();
      },
    });
  }

  for (const [tx, ty] of wallCrystals) {
    const piece =
        pieces()[
          map.floor === 'ice' || map.weather === 'snow' || map.id.includes('frost')
            ? 'icecrystal'
            : map.id === 'echohollow'
              ? 'crystalEH'
              : 'crystal'
        ],
      img = piece.cv,
      footX = tx * T + 8,
      footY = (ty + 1) * T - 1;
    items.push({
      y: footY,
      x: footX,
      h: img.height,
      draw: (ctx, frame) => {
        ctx.drawImage(img, Math.round(footX - img.width / 2), footY - img.height + 2);
        piece.extra?.(ctx, footX, footY, frame);
      },
    });
  }
  // ---- pines on a jittered grid inside 'P' (as the round trees); one cactus, boulder, small tree or coral per tile
  for (let gridY = 8, row = 0; gridY < H + 14; gridY += 12, row++)
    for (let gridX = 5 + (row & 1) * 7; gridX < W; gridX += 14) {
      const x = Math.round(gridX + (hash(gridX, gridY, 11) - 0.5) * 6),
        y = Math.round(gridY + (hash(gridX, gridY, 12) - 0.5) * 4);
      if (!(y < H && tileAt(x, y) === 'P' && tileAt(x - 5, y) === 'P' && tileAt(x + 5, y) === 'P')) continue;
      const img = spriteSet.pines[Math.floor(hash(gridX, gridY, 13) * 3)];
      for (let X = x - 8; X < x + 10; X++) for (let Y = y - 3; Y < y + 2; Y++) shadeAt(X, Y, 0.3);
      items.push({ y, x, h: img.height, draw: (ctx) => ctx.drawImage(img, Math.round(x - img.width / 2), y - img.height + 2) });
    }
  for (let ty = 0; ty < map.h; ty++)
    for (let tx = 0; tx < map.w; tx++) {
      const ch = map.at(tx, ty),
        x = tx * T,
        y = ty * T;
      if (ch === 'P' && !items.some((item) => item.x != null && Math.abs(item.x - x - 8) < 9 && Math.abs(item.y - y - 13) < 8)) {
        const img = spriteSet.pines[(tx + ty) % 3];
        items.push({
          y: y + 14,
          x: x + 8,
          h: img.height,
          draw: (ctx) => ctx.drawImage(img, Math.round(x + 8 - img.width / 2), y + 16 - img.height),
        });
      }
      if (ch === 'O') {
        // coral: about half the tiles, a random piece, nudged off the grid
        if (map.id === 'sunkenreef' && Math.min(tx, ty, map.w - 1 - tx, map.h - 1 - ty) <= 2) {
          // (Sunken Reef, Gemini replica: the edges a dense wall of big coral, every tile two pieces at 1.6x)
          for (const k of [0, 1]) {
            const coral = spriteSet.coral[Math.floor(hash(tx, ty, 504 + k * 7) * spriteSet.coral.length)],
              w = Math.round(coral.width * 1.6),
              h = Math.round(coral.height * 1.6),
              offsetX = Math.round((hash(tx, ty, 505 + k * 7) - 0.5) * 12),
              offsetY = Math.round((hash(tx, ty, 506 + k * 7) - 0.5) * 10);
            items.push({
              y: y + 14 + offsetY,
              x: x + 8 + offsetX,
              h,
              draw: (ctx) => ctx.drawImage(coral, Math.round(x + 8 + offsetX - w / 2), y + 15 + offsetY - h, w, h),
            });
          }
          continue;
        }
        if (hash(tx, ty, 503) > 0.58) continue;
        const coral = spriteSet.coral[Math.floor(hash(tx, ty, 504) * spriteSet.coral.length)],
          offsetX = Math.round((hash(tx, ty, 505) - 0.5) * 8),
          offsetY = Math.round((hash(tx, ty, 506) - 0.5) * 6);
        for (let X = x + 3 + offsetX; X < x + 15 + offsetX; X++) shadeAt(X, y + 14 + offsetY, 0.3);
        items.push({
          y: y + 14 + offsetY,
          x: x + 8 + offsetX,
          h: coral.height,
          draw: (ctx) => ctx.drawImage(coral, Math.round(x + 8 + offsetX - coral.width / 2), y + 15 + offsetY - coral.height),
        });
        continue;
      }
      const propImg = ch === 'k' ? spriteSet.cactus : ch === 'R' ? spriteSet.boulder : ch === 't' ? spriteSet.smallTree : null;
      if (!propImg) continue;
      for (let X = x + 2; X < x + 16; X++) {
        shadeAt(X, y + 14, 0.38);
        shadeAt(X, y + 15, 0.2);
      }
      items.push({
        y: y + 14,
        x: x + 8,
        h: propImg.height,
        tile: `${map.id}:${tx},${ty}`,
        draw: (ctx) => ctx.drawImage(propImg, Math.round(x + 8 - propImg.width / 2), y + 15 - propImg.height),
      });
    }

  // ---- houses (and the house's furniture inside), hedges, fences, signs, mailboxes
  // (Asterra Maker, tools/maker: each object's sprites carry its index oi; o.scale draws it bigger or smaller about its foot, o.flip mirrors it)
  for (const [oi, o] of (map.objects || []).entries()) {
    const itemsBefore = items.length;
    (() => {
      const RK = map.room && !o.grow && !o.flat ? roomSprite(o.kind + '_' + map.room, map) || roomSprite(o.kind, map) : null; // (roomart.js: a room's furniture at the size of the people who use it goes before the kit's, Sondre 2026-12-06)
      const kitPiece = RK ? null : kitFor(map, o); // (the Asterra kit: the accepted sprite stands bottom-centre on the footprint; else the code drawing below)
      const kitFootY = (o.y + (o.h || 1)) * T; // (indoors a kit piece taller than the room's back wall would stick out above the room: the old drawing stays)
      if (kitPiece && !(map.indoor && !kitPiece.flat && kitFootY - kitPiece.h < 0)) {
        const footprintCX = (o.x + (o.w || 1) / 2) * T,
          bottomY = kitFootY,
          isInRoom = map.room && kitPiece.w <= map.w * T;
        // (in a room a piece wider than its footprint stays inside the walls: beds, shelves, plants and the Mart's counter used to
        //  poke out into the black, and a doormat hung below the floor; the blind visual review, 2026-12-06)
        const centerX = isInRoom
            ? Math.max(
                kitPiece.w / 2 + (kitPiece.w + 4 <= map.w * T ? 2 : 0),
                Math.min(footprintCX, map.w * T - kitPiece.w / 2 - (kitPiece.w + 4 <= map.w * T ? 2 : 0)),
              )
            : footprintCX /* (2 px clear of the side walls, so a piece does not look cut by them) */,
          x = Math.round(centerX - kitPiece.w / 2),
          flatY = Math.round(bottomY - ((o.h || 1) * T) / 2 - kitPiece.h / 2),
          y = kitPiece.flat ? (isInRoom ? Math.max(0, Math.min(flatY, map.h * T - kitPiece.h)) : flatY) : bottomY - kitPiece.h;
        if (BUILDINGS.has(o.kind)) {
          const rightX = x + kitPiece.w;
          for (let Y = y + 8; Y < bottomY + 7; Y++)
            for (let X = x + 4; X < rightX + 7; X++) {
              const isRight = X >= rightX,
                isBelow = Y >= bottomY;
              if (isRight || isBelow) shadeAt(X, Y, (isRight && X === rightX + 6) || (isBelow && Y === bottomY + 6) ? 0.22 : 0.34);
            }
        } // (the drop shadow follows the sprite, not the footprint)
        else if (!kitPiece.flat) contactShadow(centerX + 1, bottomY - 2, Math.max(5, kitPiece.w * 0.42), 3, 0.45);
        items.push({
          y: kitPiece.flat ? -1 : bottomY,
          x: centerX,
          h: kitPiece.h + (BUILDINGS.has(o.kind) ? 30 : 0),
          w: kitPiece.w,
          ...(BUILDINGS.has(o.kind) ? { oh: bottomY - y } : {}),
          im: kitPiece.img,
          ix: x,
          iy: y,
          ifl: !!kitPiece.flip, // (im, ix, iy: the picture and where it is drawn, for the night lights, ow.js)
          draw: (ctx) => {
            if (!kitPiece.img.complete) return;
            if (kitPiece.flip) {
              ctx.save();
              ctx.translate(x + kitPiece.w, y);
              ctx.scale(-1, 1);
              ctx.drawImage(kitPiece.img, 0, 0);
              ctx.restore();
            } else ctx.drawImage(kitPiece.img, x, y);
          },
        });
        return;
      }
      if (BUILDINGS.has(o.kind)) {
        const house = houseSprite({ ...o, kind: o.kind }),
          x = o.x * T - house.OH,
          y = o.y * T - house.over,
          bottomY = (o.y + o.h) * T;
        // the cast shadow: soft, down-right (as the arenas' light), fading out
        for (let Y = o.y * T - 2; Y < bottomY + 7; Y++)
          for (let X = o.x * T + 4; X < (o.x + o.w) * T + 7; X++) {
            /* (blind A/B round 1: a hard-edged drop shadow, right and below) */
            const isRight = X >= (o.x + o.w) * T,
              isBelow = Y >= bottomY;
            if (!isRight && !isBelow) continue;
            const isEdge = (isRight && X === (o.x + o.w) * T + 6) || (isBelow && Y === bottomY + 6);
            shadeAt(X, Y, isEdge ? 0.22 : 0.34);
          }
        items.push({
          y: bottomY,
          x: x + house.W / 2,
          h: house.H + 30,
          oh: bottomY - y,
          w: house.W,
          im: house.cv,
          ix: x,
          iy: y,
          draw: (ctx, frame) => {
            ctx.drawImage(house.cv, x, y);
            house.extra?.(ctx, x, y, frame);
          },
        });
      } else if (pieces()[o.kind]) {
        // a set piece: shade, then the sprite by its foot at the bottom middle of its footprint
        const piece =
            pieces()[
              map.id === 'echohollow' && (o.kind === 'crystal' || o.kind === 'stalagmite')
                ? o.kind + 'EH'
                : VOLC8.has(map.id) && (o.kind === 'vent' || (o.kind === 'spire' && map.id !== 'emberfall'))
                  ? o.kind + '8'
                  : o.kind
            ],
          footX = (o.x + (o.w || 1) / 2) * T,
          footY = (o.y + (o.h || 1)) * T - 2 + (o.dy || 0),
          img = piece.variants
            ? piece.variants[o.v != null && piece.variants[o.v] ? o.v : Math.floor(hash(o.x, o.y, 207) * piece.variants.length)]
            : piece.cv;
        if ((map.id === 'wyrmscale' || map.id === 'breakstone') && /^(wyrm(pine|fir|round|gold)|brk(maple|red|fir))$/.test(o.kind))
          contactShadow(footX + 10, footY + 2, img.width * 0.42, 7, 0.55); // (Wyrmscale: trees cast long soft shadows down-right, the sun upper left)
        if (map.id === 'glimmerglade' && /^gl(cottage|cottage2|cottagep|fountain|bench|crystal|shroomr|planter)$/.test(o.kind))
          contactShadow(
            footX + (o.kind.startsWith('glcottage') ? 10 : 4),
            footY + 2,
            img.width * (o.kind.startsWith('glcottage') ? 0.48 : 0.45),
            o.kind.startsWith('glcottage') ? 10 : 4,
            0.5,
          ); // (blind round 1: cast shadows at the houses' and pieces' feet)
        if (map.id === 'glimmerglade' && /^gl(pink|lilac|green|bush)$/.test(o.kind))
          contactShadow(footX + 12, footY + 2, img.width * 0.5, o.kind === 'glbush' ? 8 : 13, 0.55); // (Glimmer Glade: a soft shadow under each crown, the sun high)
        if (map.id === 'thornwick' && (o.kind === 'palm' || o.kind === 'pillar' || o.kind === 'cactus')) {
          if (o.kind === 'palm') {
            contactShadow(footX + 22, footY + 2, 19, 8, 0.62);
            contactShadow(footX + 8, footY + 1, 8, 3, 0.4);
          } else contactShadow(footX + 6, footY + 2, img.width * 0.4, 4, 0.5);
        } // (Thornwick, Gemini replica, blind round 1: the palms throw dark shadows down-right on the sand, the sun high and left)
        if (map.id === 'mirrormere' && /^mmtree[rlbp]$/.test(o.kind)) contactShadow(footX + 3, footY + 1, img.width * 0.36, 5, 0.42); // (Mirrormere: a soft round shadow under each crown)   // (Wyrmscale: trees cast long soft shadows down-right, the sun upper left)
        if (!piece.flat)
          contactShadow(
            footX + 1,
            footY,
            Math.max(5, img.width * 0.45),
            o.kind === 'mmrock' || o.kind === 'mmobelisk' ? 4.5 : 3,
            o.kind === 'mmrock' || o.kind === 'mmobelisk' ? 0.85 : 0.45,
          ); // (Mirrormere's floating rocks: a shadow on the ground a gap below them)
        items.push({
          y: piece.flat ? -1 : /^glcottage/.test(o.kind) ? Math.min(footY, (o.y + (o.h || 1)) * T) : footY,
          x: footX,
          h: img.height,
          w: piece.fw || img.width,
          im: img,
          ix: Math.round(footX - img.width / 2),
          iy: Math.round(footY - img.height + 2),
          draw: (ctx, frame) => {
            ctx.drawImage(img, Math.round(footX - img.width / 2), Math.round(footY - img.height + 2));
            piece.extra?.(ctx, footX, footY, frame);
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
        const baseX = RK ? Math.round((o.x + (o.w || 1) / 2) * T - img.width / 2) : o.x * T - (img.ox || 0),
          baseY = (o.y + (o.h || 1)) * T - img.height; // (RK: centred on its footprint)   // (a room's own furniture, the Gemini replicas; img.ox: a piece wider than its footprint, centred on it)
        // (a room's furniture stays inside the room: a bed, shelf or plant wider than its footprint used to poke through the wall
        //  into the black outside, and a doormat hung below the floor)
        // (the blind judges, round 4: "the door mat isn't centred on the exit opening", in the healing house, the windmill and the bike
        //  shop. A room's doormat lies centred on the tile that leads out, and the gap in the room's frame is cut over the same tile)
        const exitWarp =
            o.kind === 'mat' && map.room
              ? (map.warps || []).find((warp) => warp.y >= map.h - 2 && warp.x >= o.x && warp.x < o.x + (o.w || 1))
              : null,
          unclampedX = exitWarp ? Math.round(exitWarp.x * T + T / 2 - img.width / 2) : baseX;
        const x = map.room ? Math.max(img.inset || 0, Math.min(unclampedX, map.w * T - img.width - (img.inset || 0))) : baseX,
          y = map.room ? Math.max(0, Math.min(baseY, map.h * T - img.height)) : baseY;
        if (!o.flat)
          for (let X = x + 2; X < x + img.width + 3; X++) for (let Y = y + img.height - 2; Y < y + img.height + 2; Y++) shadeAt(X, Y, 0.3);
        items.push({
          y: o.flat ? -1 : (o.y + (o.h || 1)) * T - (o.sortUp || 0),
          x: x + img.width / 2,
          h: img.height + 4,
          w: img.width,
          draw: (ctx) => ctx.drawImage(img, x, y),
        });
      }
    })();
    for (let k = itemsBefore; k < items.length; k++) {
      const item = items[k];
      item.oi = oi;
      if ((o.scale && o.scale !== 1) || o.flip) {
        const plainDraw = item.draw,
          scale = o.scale || 1,
          footX = (o.x + (o.w || 1) / 2) * T,
          footY = (o.y + (o.h || 1)) * T;
        item.draw = (ctx, ...args) => {
          ctx.save();
          ctx.translate(footX, footY);
          ctx.scale(o.flip ? -scale : scale, scale);
          ctx.translate(-footX, -footY);
          plainDraw(ctx, ...args);
          ctx.restore();
        };
        if (item.h) item.h *= scale;
        if (item.w) item.w *= scale;
      }
    }
  }
  for (let ty = 0; ty < map.h; ty++)
    for (let tx = 0; tx < map.w; tx++) {
      const ch = map.at(tx, ty),
        x = tx * T,
        y = ty * T;
      if (ch === 'b')
        for (const [baseX, baseY, k] of [
          [x + 4, y + 13, 0],
          [x + 12, y + 14, 1],
        ]) {
          const bushX = baseX + Math.round((hash(tx, ty, 720 + k) - 0.5) * 3),
            bushY = baseY + Math.round((hash(tx, ty, 722 + k) - 0.5) * 2),
            isFlipped = hash(tx, ty, 724 + k) < 0.5; /* (polish: jittered, mirrored: no stamped row) */
          contactShadow(bushX + 1, bushY, 7, 2.4, 0.4);
          items.push({
            y: bushY,
            x: bushX,
            h: 14,
            draw: (ctx) => {
              if (!isFlipped) return ctx.drawImage(spriteSet.bush, bushX - 7, bushY - 12);
              ctx.save();
              ctx.translate(bushX * 2, 0);
              ctx.scale(-1, 1);
              ctx.drawImage(spriteSet.bush, bushX - 7, bushY - 12);
              ctx.restore();
            },
          });
        }
      else if (ch === 'S') {
        contactShadow(x + 9, y + 14, 8, 2.6, 0.45);
        items.push({ y: y + 14, x: x + 8, h: 24, draw: (ctx) => ctx.drawImage(spriteSet.sign, x - 2, y - 7) });
      } else if (ch === 'M') {
        contactShadow(x + 9, y + 14, 4.5, 1.8, 0.42);
        items.push({ y: y + 14, x: x + 8, h: 22, draw: (ctx) => ctx.drawImage(spriteSet.mailbox, x + 2, y - 5) });
      } else if (ch === 'f') {
        const hasLeft = map.at(tx - 1, ty) === 'f',
          hasRight = map.at(tx + 1, ty) === 'f',
          hasUp = map.at(tx, ty - 1) === 'f',
          hasDown = map.at(tx, ty + 1) === 'f',
          postX = x + 7,
          postY = y + 13;
        for (let X = postX - (hasLeft ? 9 : 1); X < postX + (hasRight ? 10 : 4); X++) shadeAt(X, postY + 1, 0.35);
        items.push({
          y: postY,
          x: postX,
          h: 16,
          draw: (ctx) => {
            const fencePal =
              map.id === 'duskhollow'
                ? [
                    [16, 12, 14],
                    [36, 28, 30],
                    [54, 42, 42],
                    [76, 62, 58],
                  ]
                : WOOD0; // (Duskhollow: a dark old fence)
            const F = (color, left, top, w, h) => {
              ctx.fillStyle = rgb(color);
              ctx.fillRect(left, top, w, h);
            };
            if (hasLeft) {
              F(fencePal[0], x, postY - 9, 8, 3);
              F(fencePal[3], x, postY - 9, 8, 1);
              F(fencePal[0], x, postY - 4, 8, 3);
              F(fencePal[3], x, postY - 4, 8, 1);
            }
            if (hasRight) {
              F(fencePal[0], postX + 2, postY - 9, 9, 3);
              F(fencePal[3], postX + 2, postY - 9, 9, 1);
              F(fencePal[0], postX + 2, postY - 4, 9, 3);
              F(fencePal[3], postX + 2, postY - 4, 9, 1);
            }
            if (hasUp) {
              F(fencePal[0], postX, y - 3, 3, 6);
              F(fencePal[2], postX + 1, y - 3, 1, 6);
            }
            F(fencePal[0], postX - 1, postY - 12, 5, 13);
            F(fencePal[2], postX, postY - 11, 3, 11);
            F(fencePal[3], postX, postY - 11, 1, 11);
            F(fencePal[1], postX - 1, postY - 12, 5, 1);
            // (hasDown is never used: this line only names it)
            void hasDown;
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
      const isDusk = map.id === 'duskhollow',
        stepPal =
          map.biome === 'cave'
            ? [CAVEW[0], CAVEW[2], CAVEW[3], CAVEW[4]]
            : isDusk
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
        isLeftEnd = map.at(tx - 1, ty) !== '=',
        isRightEnd = map.at(tx + 1, ty) !== '='; // (Duskhollow: dark steps sunk between rock cheeks)
      for (let y = 0; y < T; y++)
        for (let x = 0; x < T; x++) {
          const X = tx * T + x,
            Y = ty * T + y,
            stepRow = y % 6;
          let color = stepRow >= 4 ? (stepRow === 5 ? stepPal[0] : stepPal[1]) : stepRow === 0 ? stepPal[3] : stepPal[2];
          if (hash(X >> 2, (Y / 6) | 0, 741) < 0.15 && stepRow > 0 && stepRow < 4) color = mix(color, stepPal[1], 0.5);
          if (map.id === 'wyrmscale') {
            let topRow = ty;
            while (map.at(tx, topRow - 1) === '=') topRow--;
            const stairY = Y - topRow * T; // (Wyrmscale: the band's top row is a paved landing, the steps go down the face only, between stone cheeks)
            if (stairY < 17) {
              set(X, Y, stairY === 16 ? [96, 90, 78] : GL.paving.px(X + 0.5, Y + 0.5, X, Y, 1, null, map));
              continue;
            }
            const faceStep = (stairY - 17) % 7;
            /* (blind round 8: a paved landing on the lip, then the flight down the face) */ color =
              faceStep === 0 ? stepPal[3] : faceStep < 4 ? stepPal[2] : faceStep === 6 ? stepPal[0] : stepPal[1];
            if (hash(X >> 2, ((stairY - 17) / 7) | 0, 1625) < 0.25 && faceStep > 0 && faceStep < 4) color = mix(color, [110, 146, 70], 0.4);
            if ((isLeftEnd && x < 3) || (isRightEnd && x > T - 4))
              color =
                x === 0 || x === T - 1 ? PALETTE.ink : (isLeftEnd && x === 2) || (isRightEnd && x === T - 3) ? stepPal[0] : stepPal[3];
            set(X, Y, color);
            continue;
          }
          if (map.id === 'sourmire') {
            let topRow = ty,
              bottomRow = ty;
            while (map.at(tx, topRow - 1) === '=') topRow--;
            while (map.at(tx, bottomRow + 1) === '=') bottomRow++;
            const stairY = Y - topRow * T,
              isSteps = stairY >= (bottomRow + 1 - topRow) * T - 26,
              plankRow = (Y - (bottomRow + 1) * T + 260) % 5; // (Sourmire: a plank landing on the island's edge, then wooden steps down the bank between handrails)
            if (!isSteps) {
              set(X, Y, hash(X >> 1, Y >> 1, 1563) < 0.12 ? [112, 88, 56] : GL.grass.px(X + 0.5, Y + 0.5, X, Y, 1, null, map));
              continue;
            }
            color =
              plankRow === 0
                ? BOARDWALK_WOOD[4]
                : plankRow < 3
                  ? BOARDWALK_WOOD[3]
                  : plankRow === 3
                    ? BOARDWALK_WOOD[1]
                    : BOARDWALK_WOOD[0];
            if (plankRow > 0 && plankRow < 3 && X % 9 === 0) color = BOARDWALK_WOOD[2];
            if ((isLeftEnd && x < 3) || (isRightEnd && x > T - 4))
              color = x === 0 || x === T - 1 ? PALETTE.ink : Y % 10 < 2 ? BOARDWALK_WOOD[4] : BOARDWALK_WOOD[1];
            set(X, Y, color);
            continue;
          }
          if (isDusk && ((isLeftEnd && x < 5) || (isRightEnd && x > T - 6)))
            color =
              x === 0 || x === T - 1
                ? PALETTE.ink
                : (isLeftEnd && x === 4) || (isRightEnd && x === T - 5)
                  ? stepPal[0]
                  : (isLeftEnd && x === 1) || (isRightEnd && x === T - 2)
                    ? DUSKCLIFF[4]
                    : DUSKCLIFF[(y + x * 3) % 7 === 0 ? 1 : 3];
          else if (map.id === 'mirrormere' && ((isLeftEnd && x < 4) || (isRightEnd && x > T - 5)))
            color =
              x === 0 || x === T - 1
                ? [60, 46, 80]
                : (isLeftEnd && x === 1) || (isRightEnd && x === T - 4)
                  ? stepPal[3]
                  : Y % 7 === 0
                    ? stepPal[0]
                    : stepPal[2];
          else if ((isLeftEnd && x < 2) || (isRightEnd && x > T - 3))
            color = x === 0 || x === T - 1 ? (map.id === 'echohollow' ? stepPal[0] : PALETTE.ink) : stepPal[1];
          set(X, Y, color);
        } // (Echo Hollow, blind rounds 1 and 3: no navy line down the stairs' sides)
    }

  // ---- wooden bridges ('B', walkable over water), one piece each (polish 2026-11-27): the planks run across the way the bridge
  // goes (the longer side of its tiles), rails along its two outer edges, a lit top rail, a shadow on the water below
  // (Sourmire: handrails up both sides of the wooden steps, standing above them: a rail, posts, its shadow)
  if (map.id === 'sourmire')
    for (let ty = 0; ty < map.h; ty++)
      for (let tx = 0; tx < map.w; tx++) {
        if (map.at(tx, ty) !== '=' || map.at(tx, ty - 1) === '=') continue;
        let bottomRow = ty;
        while (map.at(tx, bottomRow + 1) === '=') bottomRow++;
        const railXs = [];
        if (map.at(tx - 1, ty) !== '=') railXs.push(tx * T + 1);
        if (map.at(tx + 1, ty) !== '=') railXs.push(tx * T + T - 3);
        for (const railX of railXs) {
          const railTop = (bottomRow + 1) * T - 34,
            railBottom = (bottomRow + 2) * T + 4;
          for (let Y = railTop + 10; Y < railBottom + 4; Y++) shadeAt(railX + 3, Y, 0.35);
          items.push({
            y: railBottom,
            x: railX,
            h: railBottom - railTop + 12,
            w: 4,
            draw: (ctx) => {
              ctx.fillStyle = rgb(BOARDWALK_WOOD[0]);
              ctx.fillRect(railX - 1, railTop - 1, 4, railBottom - railTop - 8);
              ctx.fillStyle = rgb(BOARDWALK_WOOD[3]);
              ctx.fillRect(railX, railTop, 2, railBottom - railTop - 10);
              ctx.fillStyle = rgb(BOARDWALK_WOOD[4]);
              ctx.fillRect(railX, railTop, 1, railBottom - railTop - 10);
              for (let Y = railTop; Y <= railBottom - 10; Y += 12) {
                ctx.fillStyle = rgb(BOARDWALK_WOOD[0]);
                ctx.fillRect(railX - 1, Y, 4, 12);
                ctx.fillStyle = rgb(BOARDWALK_WOOD[2]);
                ctx.fillRect(railX, Y + 1, 2, 10);
                ctx.fillStyle = rgb(BOARDWALK_WOOD[4]);
                ctx.fillRect(railX, Y + 1, 2, 1);
              }
            },
          });
        }
      }
  // (Sourmire, Gemini's Poison design: a boardwalk raised on posts over the bog: boards laid across the way it runs, a plank side and
  // posts down into the water along its south edges, post tops along its sides, its shadow on the water below)
  const bogWalk = (tiles) => {
    const isBoardTile = (x, y) => map.at(x, y) === 'B',
      runLength = (tx, ty, dx, dy) => {
        let len = 0;
        while (isBoardTile(tx + dx * (len + 1), ty + dy * (len + 1)) && len < 6) len++;
        return len;
      };
    // a turn (a 2 x 2 block with the walk leaving by two sides) is rounded off on its outer corner: the arc's centre is the inner corner
    const turns = [];
    for (const [tx, ty] of tiles)
      if (isBoardTile(tx + 1, ty) && isBoardTile(tx, ty + 1) && isBoardTile(tx + 1, ty + 1)) {
        const sides = [
          [0, -1],
          [0, 2],
          [-1, 0],
          [2, 0],
        ].map(([dx, dy]) => isBoardTile(tx + dx, ty + dy) || isBoardTile(tx + dx + (dx ? 0 : 1), ty + dy + (dy ? 0 : 1)));
        if (sides.filter(Boolean).length === 2 && !(sides[0] && sides[1]) && !(sides[2] && sides[3]))
          turns.push([(tx + (sides[2] ? 0 : 2)) * T, (ty + (sides[0] ? 0 : 2)) * T, tx * T, ty * T]);
      }
    const isCutCorner = (X, Y) =>
      turns.some(
        ([cx, cy, blockX, blockY]) =>
          X >= blockX && X < blockX + 2 * T && Y >= blockY && Y < blockY + 2 * T && Math.hypot(X + 0.5 - cx, Y + 0.5 - cy) > 1.75 * T,
      );
    for (const [tx, ty] of tiles) {
      const runH = runLength(tx, ty, 1, 0) + runLength(tx, ty, -1, 0),
        runV = runLength(tx, ty, 0, 1) + runLength(tx, ty, 0, -1),
        across = runH >= runV; // (across: an east-west run, its boards lie north-south)
      for (let y = 0; y < T; y++)
        for (let x = 0; x < T; x++) {
          const X = tx * T + x,
            Y = ty * T + y,
            k = across ? X : Y,
            o = across ? Y : X,
            bd = Math.floor(k / 5),
            boardRand = hash(bd, across ? Math.floor(o / 24) : Math.floor(o / 32), 1560);
          // k: the position along the walk's run, bd: which 5 px board it falls on, o: the position along that board;
          // boardRand: a random number per stretch of board
          if (isCutCorner(X, Y)) {
            if (
              isCutCorner(X, Y - 1) === false ||
              isCutCorner(X + 1, Y) === false ||
              isCutCorner(X - 1, Y) === false ||
              isCutCorner(X, Y + 1) === false
            )
              set(X, Y, BOARDWALK_WOOD[0]);
            else if (!isCutCorner(X, Y - 4)) set(X, Y, BOARDWALK_WOOD[1]);
            else if (!'wq'.includes(map.at(tx + (x < 8 ? -1 : 1), ty)) && !'wq'.includes(map.at(tx, ty + (y < 8 ? -1 : 1))))
              set(X, Y, GL.grass.px(X + 0.5, Y + 0.5, X, Y, 1, null, map));
            continue;
          } // (over land, the ground shows round the turn)
          let c =
            k % 5 === 4
              ? mix(BOARDWALK_WOOD[1], BOARDWALK_WOOD[2], across ? 0.1 : 0.4)
              : k % 5 === 0 && across
                ? mix(BOARDWALK_WOOD[2], BOARDWALK_WOOD[3], 0.5)
                : boardRand < 0.3
                  ? BOARDWALK_WOOD[1]
                  : boardRand < 0.75
                    ? BOARDWALK_WOOD[2]
                    : BOARDWALK_WOOD[3]; // (a north-south run: soft seams: a walk, not steps) if (hash(bd, o >> 1, 1561) < 0.04) c = BW[1]; if ((o + bd * 7) % 31 === 0 && k % 5 === 2) c = BW[0];   // (knots and old nails)
          // (the knots and old nails in the comment above never run: that code is part of the comment)
          if (!isBoardTile(tx, ty - 1) && y === 0) c = BOARDWALK_WOOD[0];
          if (!isBoardTile(tx - 1, ty) && x === 0) c = BOARDWALK_WOOD[0];
          if (!isBoardTile(tx + 1, ty) && x === T - 1) c = BOARDWALK_WOOD[0];
          if (!isBoardTile(tx, ty + 1) && y === T - 1) c = BOARDWALK_WOOD[4];
          set(X, Y, c);
        }
      if (!isBoardTile(tx, ty + 1)) {
        for (let x = 0; x < T; x++) {
          const X = tx * T + x;
          if (isCutCorner(X, (ty + 1) * T - 1)) continue;
          for (let dy = 0; dy < 3; dy++)
            set(X, (ty + 1) * T + dy, dy === 0 ? BOARDWALK_WOOD[2] : dy === 2 ? BOARDWALK_WOOD[0] : BOARDWALK_WOOD[1]);
          for (let dy = 3; dy < 9; dy++) shadeAt(X, (ty + 1) * T + dy, 0.55 * (1 - (dy - 3) / 6));
        } // (a thin plank side, its shadow on the water)
        const postLen = 'wq'.includes(map.at(tx, ty + 1)) ? 10 : 5;
        if ((tx % 2 === 0 || postLen === 5) && !isCutCorner(tx * T + 7, (ty + 1) * T - 1))
          for (let dy = 0; dy < postLen; dy++)
            for (let dx = 0; dx < 4; dx++)
              set(
                tx * T + 6 + dx,
                (ty + 1) * T + 2 + dy,
                dy === postLen - 1 && postLen > 5
                  ? mix(BOARDWALK_WOOD[0], [160, 120, 220], 0.4)
                  : dx === 0
                    ? BOARDWALK_WOOD[3]
                    : dx === 3
                      ? BOARDWALK_WOOD[0]
                      : BOARDWALK_WOOD[1],
              );
      } // (a post down into the water under every plank span)
      for (const [side, postX] of [
        [-1, -3],
        [1, T - 1],
      ])
        if (!isBoardTile(tx + side, ty) && ty % 2 === 0 && !isCutCorner(tx * T + (side < 0 ? 0 : T - 1), ty * T + 8)) {
          for (let dy = 0; dy < 12; dy++)
            for (let dx = 0; dx < 4; dx++)
              set(
                tx * T + postX + dx,
                ty * T + 4 + dy,
                dy === 0
                  ? BOARDWALK_WOOD[4]
                  : dy < 3
                    ? BOARDWALK_WOOD[3]
                    : dx === 0
                      ? BOARDWALK_WOOD[2]
                      : dx === 3 || dy === 11
                        ? BOARDWALK_WOOD[0]
                        : BOARDWALK_WOOD[1],
              );
          for (let dx = 0; dx < 5; dx++) shadeAt(tx * T + postX + dx + 1, ty * T + 16, 0.4);
        } // posts beside it
      if (!isBoardTile(tx + 1, ty))
        for (let y = 2; y < T; y++) {
          shadeAt(tx * T + T + 1, ty * T + y, 0.45);
          shadeAt(tx * T + T + 2, ty * T + y, 0.25);
        }
    }
  };
  // (Ironvale: an iron girder bridge across the gorge: a deck of riveted steel plates, red-painted box girders down both sides with a
  // lattice rail on them, cross-beams showing below the deck over the water, its shadow on the canal)
  const ironBridge = (tiles) => {
    const xs = tiles.map((tile) => tile[0]),
      ys = tiles.map((tile) => tile[1]),
      X0 = Math.min(...xs) * T,
      X1 = (Math.max(...xs) + 1) * T,
      Y0 = Math.min(...ys) * T,
      Y1 = (Math.max(...ys) + 1) * T;
    const girderPal = [
        [48, 18, 16],
        [104, 36, 28],
        [146, 54, 38],
        [184, 84, 56],
        [214, 128, 92],
      ],
      deckPal = [
        [44, 46, 52],
        [70, 72, 80],
        [88, 90, 98],
        [106, 108, 116],
        [136, 138, 146],
      ];
    for (let Y = Y0; Y < Y1; Y++)
      for (let X = X1; X < X1 + 10 && X < W; X++) {
        const i = Y * W + X;
        if (KIND_NAME[kind[i]] === 'water') shadeAt(X, Y + 4, 0.5 * (1 - (X - X1) / 10));
      } // its shadow on the canal
    for (let Y = Y0; Y < Y1; Y++)
      for (let X = X0 - 2; X < X1 + 2; X++) {
        const fromLeft = X - X0,
          fromRight = X1 - 1 - X,
          fromTop = Y - Y0;
        let color;
        if (fromLeft < 0 || fromRight < 0) {
          const i = Y * W + X;
          if (KIND_NAME[kind[i]] !== 'water' && !wallAtG?.[i]) continue;
          color = fromTop % 16 < 2 ? girderPal[0] : girderPal[1];
          set(X, Y, color);
          continue;
        } // (the cross-beams' ends stick out past the girders)
        if (fromLeft < 4 || fromRight < 4) {
          const edgeDist = Math.min(fromLeft, fromRight);
          color = edgeDist === 0 ? PALETTE.ink : edgeDist === 1 ? girderPal[3] : edgeDist === 2 ? girderPal[2] : girderPal[1];
          if (edgeDist === 1 && fromTop % 8 === 0) color = girderPal[4];
          if (edgeDist === 2 && fromTop % 8 === 4) color = girderPal[0]; // the girders, rivet heads along them
          const lattice = (fromTop + (fromLeft < 4 ? 0 : 6)) % 12;
          if (edgeDist === 2 && (lattice === 0 || lattice === 6)) color = girderPal[4];
        } else {
          const plateY = fromTop % 16,
            plateX = (X - X0 - 4) % 24;
          color = plateY === 15 || plateX === 23 ? deckPal[0] : plateY === 0 ? deckPal[4] : (X + Y) % 4 === 0 ? deckPal[2] : deckPal[3]; // the deck plates: seams, a lit edge, a tread
          if ((plateY === 3 || plateY === 12) && (plateX === 3 || plateX === 20)) color = [168, 170, 176];
          if (smooth(X, Y, 9, 2420) < 0.28) color = mix(color, [150, 80, 40], 0.3);
        }
        set(X, Y, color);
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
        draw: (ctx) => {
          for (let Y = Y0 - 6; Y < Y1 - 2; Y++) {
            ctx.fillStyle = rgb(Y % 16 < 2 ? girderPal[0] : girderPal[2]);
            ctx.fillRect(X, Y - 6, 2, 1);
            ctx.fillStyle = rgb(girderPal[3]);
            ctx.fillRect(X, Y - 6, 1, 1);
          }
          for (let Y = Y0 - 6; Y < Y1 - 2; Y += 16) {
            ctx.fillStyle = rgb(PALETTE.ink);
            ctx.fillRect(X - 1, Y - 6, 4, 7);
            ctx.fillStyle = rgb(girderPal[3]);
            ctx.fillRect(X, Y - 5, 2, 5);
          }
        },
      }); // the rails: a post every tile, standing up off the girders
  };
  // (Wyrmscale, blind round 2: Gemini's bridge: a flagstone deck raised on a stone arch over the gorge, wooden rails on posts along both sides)
  const wyrmBridge = (tiles) => {
    const xs = tiles.map((tile) => tile[0]),
      ys = tiles.map((tile) => tile[1]),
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
        // hump(X): how far the deck rises at X, in px (16 at the crown); u, below, is always hump() of a column
        hump = (X) => Math.round(Math.sin(Math.max(0, Math.min(1, (X - X0 + 4) / (span + 8))) * Math.PI) * 16),
        isIvy = (X, Y) => smooth(X, Y, 5, 2110) > 0.55 && X > X0 + span * 0.22; // (blind round 2: grey stone, more ivy)
      for (let Y = Y0; Y < Y1; Y++)
        for (let X = X0; X < X1; X++) {
          const u = hump(X),
            row = Math.floor((Y - Y0 + 3) / 8),
            shiftedX = X + (row & 1) * 6,
            isSeam = (Y - Y0 + 3) % 8 === 0 || shiftedX % 12 === 0,
            slabRand = hash(Math.floor(shiftedX / 12), row, 2111); // the deck: big cream slabs, lighter on the crown
          set(X, Y - u, isSeam ? [214, 202, 190] : slabRand < 0.4 ? [234, 224, 212] : [242, 234, 222]);
          /* (blind round 6: a warm pale deck, set apart from the grey walls) */ if (Y >= Y1 - u) set(X, Y, mix(ST[2], ST[1], 0.5));
          kind[Y * W + X] = GL.paving.id;
        } // (blind round 4: the deck curves up over the crown)
      for (let Y = Y1 - 14; Y < Y1 + 18 && Y < H; Y++)
        for (let X = X0 - 1; X < X1 + 1; X++) {
          if (X < 0 || X >= W) continue;
          const u = hump(X),
            faceTop = Y1 - u;
          if (Y < faceTop) continue;
          const faceY = Y - faceTop,
            dx = (X + 0.5 - (X0 + X1) / 2) / (span / 2 - 15),
            // (dy is never used)
            dy = 0,
            archTop = faceTop + 4 + (1 - Math.sqrt(Math.max(0, 1 - dx * dx))) * 15; // (blind round 6: the opening follows the hump, a thin face over it, the abutments down to the water)
          if (Math.abs(dx) >= 1 && Y > Y1 + 4 - (Math.abs(dx) - 1) * 10 && KIND_NAME[kind[Y * W + X]] !== 'water') continue; // (blind round 7: over the banks the ends taper into the ground: no box)
          if (Math.abs(dx) < 1 && Y >= archTop) {
            if (KIND_NAME[kind[Y * W + X]] === 'water') set(X, Y, mix(get(X, Y), [16, 50, 90], 0.5 - Math.max(0, Y - Y1 - 8) * 0.015));
            continue;
          } // (blind round 1: a deep round arch, two tiles tall, the stream dark in its shade)   // the arch: the stream under it in its shade
          const row = Math.floor(faceY / 5),
            shiftedX = X + (row & 1) * 4,
            isSeam = faceY % 5 === 4 || shiftedX % 9 === 0,
            isRim = Math.abs(dx) < 1.08 && Y >= archTop - 2;
          let color = faceY === 0 ? ST[0] : isRim ? ST[0] : isSeam ? ST[0] : ST[hash(Math.floor(shiftedX / 9), row, 2112) < 0.5 ? 1 : 2];
          /* (blind round 6: the face in shade, darker than the deck) */ if (isIvy(X, Y) && hash(X >> 1, Y >> 1, 2113) < 0.75)
            color = hash(X, Y, 2114) < 0.5 ? [64, 132, 52] : [104, 170, 66];
          set(X, Y, color);
        }
      for (let Y = Y1 + 18; Y < Y1 + 30 && Y < H; Y++)
        for (let X = X0 + 4; X < X1 - 4; X++)
          if (KIND_NAME[kind[Y * W + X]] === 'water') set(X, Y, mix(get(X, Y), [10, 40, 80], 0.4 * (1 - (Y - Y1 - 18) / 12)));
      for (const [wallY, front] of [
        [Y0 + 3, false],
        [Y1 - 1, true],
      ]) {
        for (let X = X0; X < X1 + 4; X++) shadeAt(X + 2, wallY + 1, front ? 0 : 0.28);
        items.push({
          y: wallY,
          x: (X0 + X1) / 2,
          h: 30,
          w: span,
          draw: (ctx) => {
            const F = (color, left, top, w, h) => {
              ctx.fillStyle = rgb(color);
              ctx.fillRect(left, top, w, h);
            };
            for (let X = X0; X < X1; X++) {
              // (the five F() calls in the comment after t never run: they are part of the comment, so this low wall and its lit
              // coping are not drawn, only the ivy on it)
              const u = hump(X),
                t = wallY - u + (front ? 0 : 6); // (blind round 6: the back wall a little forward: a narrow deck between the walls) F(ST[0], X, t - 10, 1, 1); F(ST[4], X, t - 9, 1, 2); F(ST[3], X, t - 7, 1, 1); F(ST[(X + (front ? 0 : 3)) % 11 === 0 ? 0 : front ? 1 : 2], X, t - 6, 1, 6); F(ST[0], X, t, 1, 1 + (front ? u : 0));   // the low wall, its lit coping
              if (isIvy(X, t) && hash(X >> 1, 3, 2115) < 0.7) {
                F([64, 132, 52], X, t - 9 + (X % 3), 1, 3 + (X % 4));
                if (front && hash(X, 1, 2116) < 0.25) F([100, 168, 64], X, t - 2, 1, 8 + (X % 5));
              }
            }
            for (const postX of [X0 - 2, X1 - 5]) {
              const u = hump(postX + 3),
                t = wallY - u + (front ? 0 : 6);
              F(ST[0], postX - 1, t - 13, 9, 14);
              F(ST[3], postX, t - 12, 7, 12);
              F(ST[4], postX, t - 12, 2, 12);
              F(ST[1], postX + 6, t - 12, 1, 12);
              F(ST[4], postX - 2, t - 15, 11, 3);
              F(ST[0], postX - 2, t - 16, 11, 1);
              F(ST[1], postX - 2, t - 12, 11, 1);
            } // the end posts and their caps
          },
        });
      }
      return;
    }
    const isMarble = map.id === 'mirrormere',
      archPal = isMarble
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
    const archH = isMarble ? 16 : 38;
    for (let Y = Y1; Y < Y1 + archH && Y < H; Y++)
      for (let X = X0 - 6; X < X1 + 6; X++) {
        if (X < 0 || X >= W) continue;
        const archY = Y - Y1,
          isOpening = isMarble
            ? ((X + 0.5 - cx) / ((X1 - X0) / 2 - 8)) ** 2 + ((archY - 18) / 13) ** 2 < 1
            : ((X + 0.5 - cx - 14) / ((X1 - X0) / 2 - 18)) ** 2 + ((archY - 38) / 30) ** 2 < 1; // (Mirrormere: a light arch, the water under it)   // the arch face down to the water, the opening dark
        if (isOpening) {
          if (isMarble) continue;
          set(X, Y, mix(get(X, Y), [6, 16, 24], 0.82 - archY * 0.012));
          continue;
        }
        const row = Math.floor(archY / 5),
          shiftedX = X + (row & 1) * 4,
          isSeam = archY % 5 === 4 || shiftedX % 9 === 0,
          stoneRand = hash(Math.floor(shiftedX / 9), row, 1630);
        let color = archY === 0 ? archPal[0] : isSeam ? archPal[0] : archPal[stoneRand < 0.3 ? 1 : stoneRand < 0.8 ? 2 : 3];
        if (smooth(X, Y, 5, 1631) > 0.72 && !isMarble) color = mix(color, [90, 130, 60], 0.5);
        const endDist = Math.min(X - X0 + 6, X1 + 5 - X);
        if (endDist < 2) color = archPal[0];
        set(X, Y, color);
      }
    if (!isMarble)
      for (let Y = Y1 + archH; Y < Y1 + archH + 10 && Y < H; Y++)
        for (let X = X0; X < X1; X++)
          if (KIND_NAME[kind[Y * W + X]] === 'water') set(X, Y, mix(get(X, Y), [6, 24, 40], 0.5 * (1 - (Y - Y1 - 38) / 10)));
    for (let Y = Y0; Y < Y1; Y++)
      for (let X = X0; X < X1; X++) {
        const edgeDist = Math.min(Y - Y0, Y1 - 1 - Y);
        let color = GL.paving.px(X + 0.5, Y + 0.5, X, Y, 1, null, map);
        if (edgeDist < 3) color = edgeDist === 0 ? archPal[0] : archPal[3];
        else if (Y1 - 1 - Y < 5) color = mix(color, archPal[1], 0.35);
        set(X, Y, color);
        kind[Y * W + X] = GL.paving.id;
      }
    const railPal = isMarble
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
    for (const [railY, front] of [
      [Y0 + 3, false],
      [Y1 - 1, true],
    ]) {
      const posts = [];
      for (let X = X0 + 2; X <= X1 - 4; X += isMarble ? 6 : 20) posts.push(X);
      posts.push(X1 - 4);
      for (const postX of posts) for (let k = 0; k < 6; k++) shadeAt(postX + 3 + k, railY + 1, 0.3);
      items.push({
        y: railY,
        x: cx,
        h: 20,
        w: X1 - X0,
        draw: (ctx) => {
          const F = (color, left, top, w, h) => {
            ctx.fillStyle = rgb(color);
            ctx.fillRect(left, top, w, h);
          };
          if (isMarble) {
            const hump = (X) => Math.round(Math.sin(Math.max(0, Math.min(1, (X - X0) / (X1 - X0))) * Math.PI) * 6);
            for (let X = X0 - 1; X < X1 + 1; X++) {
              const u = hump(X);
              F(railPal[0], X, railY - 12 - u, 1, 4);
              F(railPal[3], X, railY - 11 - u, 1, 1);
              F(railPal[2], X, railY - 10 - u, 1, 1);
              F(railPal[0], X, railY - 1 - u, 1, 2 + u);
              F(railPal[2], X, railY + 1 - u, 1, u);
            }
            for (const postX of posts) {
              const u = hump(postX);
              F(railPal[0], postX, railY - 8 - u, 3, 8);
              F(railPal[2], postX, railY - 8 - u, 2, 7);
            }
            for (const postX of [X0 - 1, cx - 1, X1 - 3]) {
              const u = hump(postX + 2);
              F(railPal[0], postX - 1, railY - 15 - u, 6, 16 + u);
              F(railPal[3], postX, railY - 14 - u, 4, 14);
              F(railPal[1], postX + 3, railY - 14 - u, 1, 14);
            }
            return;
          } // (blind round 7: the balustrades rise over a hump)   // (Mirrormere: a white balustrade: a top rail on small balusters, newel posts at the ends and middle)
          F(railPal[0], X0 - 1, railY - 15, X1 - X0 + 2, 5);
          F(railPal[3], X0, railY - 14, X1 - X0, 1);
          F(railPal[2], X0, railY - 13, X1 - X0, 2); // the top rail
          F(railPal[0], X0 - 1, railY - 8, X1 - X0 + 2, 3);
          F(railPal[2], X0, railY - 8, X1 - X0, 1); // the mid rail
          for (const postX of posts) {
            F(railPal[0], postX - 1, railY - 18, 6, 19);
            F(railPal[2], postX, railY - 17, 4, 17);
            F(railPal[3], postX, railY - 17, 1, 17);
            F(railPal[3], postX, railY - 18, 4, 1);
          }
          void front;
        },
      });
    }
  };
  {
    const seen = new Set(),
      isStoneBridge = map.id === 'duskhollow' || map.id === 'wyrmscale',
      plankPal =
        map.id === 'wyrmscale'
          ? [
              [104, 96, 82],
              [156, 148, 130],
              [174, 166, 146],
              [194, 186, 166],
            ]
          : isStoneBridge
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
      railPal =
        map.id === 'wyrmscale'
          ? [
              [56, 34, 18],
              [128, 84, 46],
              [186, 138, 84],
            ]
          : isStoneBridge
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
    for (let startTy = 0; startTy < map.h; startTy++)
      for (let startTx = 0; startTx < map.w; startTx++) {
        if (map.at(startTx, startTy) !== 'B' || seen.has(startTy * map.w + startTx)) continue;
        const tiles = [],
          stack = [[startTx, startTy]];
        seen.add(startTy * map.w + startTx);
        while (stack.length) {
          const [tx, ty] = stack.pop();
          tiles.push([tx, ty]);
          for (const [dx, dy] of [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ]) {
            const nextTx = tx + dx,
              nextTy = ty + dy;
            if (map.at(nextTx, nextTy) === 'B' && !seen.has(nextTy * map.w + nextTx)) {
              seen.add(nextTy * map.w + nextTx);
              stack.push([nextTx, nextTy]);
            }
          }
        }
        if (map.id === 'sourmire') {
          bogWalk(tiles);
          continue;
        }
        if (map.id === 'ironvale') {
          ironBridge(tiles);
          continue;
        }
        if (map.id === 'wyrmscale' || map.id === 'mirrormere' || map.id === 'glimmerglade') {
          wyrmBridge(tiles);
          continue;
        }
        if (map.id === 'breakstone') {
          for (const [tx, ty] of tiles) {
            // (Breakstone, Gemini's Fighting design: wooden posts standing in the pool, one per tile, staggered: a lit cut top, a wet side, rings on the water)
            if ((ty + tx) % 2 === 0) continue;
            const postX = tx * T + 8 + Math.round((hash(tx, ty, 1830) - 0.5) * 4),
              postY = ty * T + 2 + Math.round(hash(tx, ty, 1831) * 4);
            for (let dy = -6; dy <= 6; dy++)
              for (let dx = -9; dx <= 9; dx++) {
                const distSq = (dx / 9) ** 2 + (dy / 5) ** 2;
                if (distSq > 1 || distSq < 0.62) continue;
                set(postX + dx, postY + 14 + dy, mix(get(postX + dx, postY + 14 + dy), [226, 246, 252], 0.55));
              } // the ring round its foot
            for (let dy = 0; dy < 15; dy++)
              for (let dx = -4; dx <= 4; dx++)
                set(postX + dx, postY + dy, dx === -4 || dx === 4 ? BWD0[0] : dx < -1 ? BWD0[3] : dx > 2 ? BWD0[1] : BWD0[2]); // the side
            for (let dx = -4; dx <= 4; dx++) for (let dy = 12; dy < 15; dy++) set(postX + dx, postY + dy, mix(BWD0[1], [30, 90, 130], 0.5));
            for (let dy = -3; dy <= 2; dy++)
              for (let dx = -5; dx <= 5; dx++) {
                const distSq = (dx / 5) ** 2 + (dy / 2.6) ** 2;
                if (distSq > 1) continue;
                set(postX + dx, postY + dy, distSq > 0.7 ? BWD0[1] : Math.round(Math.hypot(dx, dy * 2)) % 3 === 0 ? BWD0[3] : BWD0[4]);
              } // the cut top, its rings
            for (let dy = 9; dy < 14; dy++) shadeAt(postX + 5, postY + dy - 4, 0.35);
          }
          continue;
        }
        const xs = tiles.map((tile) => tile[0]),
          ys = tiles.map((tile) => tile[1]),
          minTx = Math.min(...xs),
          maxTx = Math.max(...xs),
          minTy = Math.min(...ys),
          maxTy = Math.max(...ys);
        if (maxTx - minTx >= 3 && maxTy - minTy >= 3) {
          // a boardwalk network or a deck (Fenmoor): planks per tile along its run, rails only on edges over water, stilts and a shadow
          const isBoardTile = (x, y) => map.at(x, y) === 'B';
          for (const [tx, ty] of tiles) {
            const isRunEW =
              (isBoardTile(tx - 1, ty) || isBoardTile(tx + 1, ty)) &&
              !(isBoardTile(tx, ty - 1) && isBoardTile(tx, ty + 1) && !(isBoardTile(tx - 1, ty) && isBoardTile(tx + 1, ty)));
            const isDeck = isBoardTile(tx - 1, ty) && isBoardTile(tx + 1, ty) && isBoardTile(tx, ty - 1) && isBoardTile(tx, ty + 1);
            for (let y = 0; y < T; y++)
              for (let x = 0; x < T; x++) {
                const X = tx * T + x,
                  Y = ty * T + y,
                  along = isDeck || isRunEW ? X : Y,
                  plank = Math.floor(along / 4),
                  isSeam = along % 4 === 3;
                let color = isSeam
                  ? plankPal[0]
                  : plankPal[1 + (hash(plank, isDeck || isRunEW ? ty : tx, 701) < 0.33 ? 2 : hash(plank, ty * 7 + tx, 702) < 0.5 ? 0 : 1)];
                if (!isBoardTile(tx, ty - 1) && y < 2) color = y === 0 ? railPal[0] : railPal[2];
                if (!isBoardTile(tx, ty + 1) && y > T - 3) color = railPal[0];
                if (!isBoardTile(tx - 1, ty) && x < 2) color = x === 0 ? railPal[0] : railPal[1];
                if (!isBoardTile(tx + 1, ty) && x > T - 3) color = railPal[0];
                set(X, Y, color);
              }
            if (!isBoardTile(tx, ty + 1)) {
              for (let x = 0; x < T; x++) {
                shadeAt(tx * T + x, (ty + 1) * T, 0.5);
                shadeAt(tx * T + x, (ty + 1) * T + 1, 0.3);
              }
              for (const stiltX of [2, T - 4])
                for (let dy = 0; dy < 4; dy++) {
                  set(tx * T + stiltX, (ty + 1) * T + dy, railPal[0]);
                  set(tx * T + stiltX + 1, (ty + 1) * T + dy, dy < 2 ? railPal[1] : railPal[0]);
                }
            }
          }
          continue;
        }
        const isEastWest = maxTx - minTx > maxTy - minTy || (maxTx - minTx === maxTy - minTy && 'wq'.includes(map.at(minTx, minTy - 1))); // (travels east-west)
        const X0 = minTx * T,
          X1 = (maxTx + 1) * T,
          Y0 = minTy * T,
          Y1 = (maxTy + 1) * T;
        for (const [tx, ty] of tiles)
          for (let y = 0; y < T; y++)
            for (let x = 0; x < T; x++) {
              const X = tx * T + x,
                Y = ty * T + y,
                along = isEastWest ? X - X0 : Y - Y0,
                plank = Math.floor(along / 4),
                isSeam = along % 4 === 3;
              let color = isSeam
                ? plankPal[0]
                : plankPal[1 + (hash(plank, isEastWest ? ty : tx, 701) < 0.33 ? 2 : hash(plank, 3, 702) < 0.5 ? 0 : 1)];
              const edgeA = isEastWest ? Y - Y0 : X - X0,
                edgeB = isEastWest ? Y1 - 1 - Y : X1 - 1 - X; // distance to the two outer edges across the bridge
              if (isStoneBridge) {
                const alongDeck = isEastWest ? X - X0 : Y - Y0,
                  edgeDist = Math.min(edgeA, edgeB),
                  rise = Math.round(Math.sin((Math.PI * (alongDeck + 0.5)) / (isEastWest ? X1 - X0 : Y1 - Y0)) * 3); // (Duskhollow: a humped stone deck between block parapets)
                if (edgeDist < 1) color = railPal[0];
                else if (edgeDist < 6)
                  color =
                    edgeDist === 1
                      ? railPal[2]
                      : (alongDeck + (edgeDist > 3 ? 4 : 0)) % 8 === 0 || edgeDist === 5
                        ? railPal[0]
                        : edgeB < edgeA
                          ? plankPal[0]
                          : railPal[1];
                else if (edgeDist < 6 + rise) color = plankPal[3];
              } else if (edgeA < 1 || edgeB < 1) color = railPal[0];
              else if (edgeA < 2) color = railPal[2];
              else if (edgeA < 3 || edgeB < 3) color = railPal[1];
              if (map.id === 'corriden' && minTy > 20) {
                const mossNorth =
                    Math.max(0, smooth(X, 0, 4, 2141) - 0.42) * 18 + hash(X, 1, 2142) * 2.5 + (hash(X, 3, 2146) < 0.07 ? 7 : 0),
                  mossSouth = Math.max(0, smooth(X, 9, 4, 2143) - 0.45) * 14 + hash(X, 2, 2144) * 2.5,
                  overNorth = mossNorth - edgeA,
                  overSouth = mossSouth - edgeB,
                  overgrowth = Math.max(overNorth, overSouth); // (Corriden, blind round 2: Gemini's south bridge overgrown: leafy moss hanging off the north rail, clumps growing up over the south one)
                if (overgrowth > 0) {
                  const leafRand = hash(X, Y, 2145) * 0.6 + smooth(X, Y, 2, 2147) * 0.4;
                  color =
                    overgrowth < 1.2 ? [40, 80, 28] : leafRand < 0.3 ? [62, 112, 34] : leafRand < 0.75 ? [88, 140, 44] : [130, 176, 62];
                }
              }
              set(X, Y, color);
            }
        if (isStoneBridge && isEastWest)
          for (let X = X0 - 4; X < X1 + 4; X++) {
            if (X < 0 || X >= W) continue;
            const along = (X - X0 + 4) / (X1 - X0 + 8),
              rise = Math.round(Math.sin(Math.PI * along) * 14); // (blind round 3: an arched bridge: the parapets bow up over the middle)
            for (let Y = Y0 - rise; Y < Y1; Y++) {
              const fromTop = Y - (Y0 - rise),
                fromBot = Y1 - 1 - Y;
              let color;
              if (fromTop === 0) color = railPal[0];
              else if (fromTop === 1) color = railPal[2];
              else if (fromTop < 6) color = (X + (fromTop > 3 ? 4 : 0)) % 8 === 0 ? railPal[0] : railPal[1];
              else if (fromTop === 6) color = plankPal[0];
              else if (fromBot < 1) color = railPal[0];
              else if (fromBot < 6) color = fromBot === 5 ? railPal[2] : (X + (fromBot > 2 ? 4 : 0)) % 8 === 0 ? railPal[0] : railPal[1];
              else {
                const course = Math.floor((Y - Y0) / 5),
                  shiftedX = X + (course % 2) * 3,
                  stoneRand = hash(Math.floor(shiftedX / 6), course, 1430);
                color =
                  (Y - Y0) % 5 === 4 || shiftedX % 6 === 5 ? plankPal[0] : plankPal[1 + (stoneRand < 0.3 ? 2 : stoneRand < 0.7 ? 1 : 0)];
              }
              set(X, Y, color);
            }
          }
        if (isStoneBridge && isEastWest) {
          const cx = (X0 + X1) / 2,
            halfW = (X1 - X0) / 2 + 3; // (Duskhollow: the bridge's south face over the water, an arch, the dark under it, the arch's reflection)
          for (let Y = Y1; Y < Y1 + 12 && Y < H; Y++)
            for (let X = Math.round(cx - halfW); X < cx + halfW; X++) {
              if (X < 0 || X >= W) continue;
              const archY = Y - Y1,
                isInArch = ((X + 0.5 - cx) / (halfW - 7)) ** 2 + ((archY - 12) / 10) ** 2 < 1;
              if (isInArch) {
                set(X, Y, mix(get(X, Y), [6, 10, 26], 0.75 - archY * 0.03));
                continue;
              }
              const row = Math.floor(archY / 4),
                isSeam = archY % 4 === 3 || (X + row * 3) % 7 === 0;
              set(X, Y, archY === 0 ? railPal[0] : isSeam ? plankPal[0] : archY < 4 ? plankPal[2] : plankPal[1]);
            }
          for (let Y = Y1 + 12; Y < Y1 + 18 && Y < H; Y++)
            for (let X = Math.round(cx - halfW + 4); X < cx + halfW - 4; X++)
              if (kind[Y * W + X] === GL.water.id) set(X, Y, mix(get(X, Y), [8, 14, 34], 0.45 * (1 - (Y - Y1 - 12) / 6)));
        }
        {
          const isWaterPx = (X, Y) =>
            kind[Y * W + X] === GL.water.id ||
            kind[Y * W + X] === GL.deep.id; /* (polish: abutments onto the banks, posts at the corners) */
          if (isEastWest)
            for (const [abutFrom, abutTo] of [
              [X0 - 5, X0],
              [X1, X1 + 5],
            ])
              for (let X = abutFrom; X < abutTo; X++)
                for (let Y = Y0 + 1; Y < Y1 - 1; Y++) {
                  if (X < 0 || X >= W || isWaterPx(X, Y)) continue;
                  const along = X - abutFrom;
                  set(X, Y, Y < Y0 + 2 || Y > Y1 - 3 ? railPal[0] : along % 4 === 3 ? plankPal[0] : plankPal[1]);
                }
          else
            for (const [abutFrom, abutTo] of [
              [Y0 - 5, Y0],
              [Y1, Y1 + 5],
            ])
              for (let Y = abutFrom; Y < abutTo; Y++)
                for (let X = X0 + 1; X < X1 - 1; X++) {
                  if (Y < 0 || Y >= H || isWaterPx(X, Y)) continue;
                  const along = Y - abutFrom;
                  set(X, Y, X < X0 + 2 || X > X1 - 3 ? railPal[0] : along % 4 === 3 ? plankPal[0] : plankPal[1]);
                }
          for (const [postX, postY] of [
            [X0, Y0],
            [X1 - 3, Y0],
            [X0, Y1 - 3],
            [X1 - 3, Y1 - 3],
          ])
            for (let dy = 0; dy < 3; dy++)
              for (let dx = 0; dx < 3; dx++)
                set(postX + dx, postY + dy, dx === 0 && dy === 0 ? railPal[2] : dy === 2 || dx === 2 ? railPal[0] : railPal[1]);
        }
        if (isEastWest)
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
        if (map.id === 'route5' && !isEastWest && 'wq'.includes(map.at(minTx, maxTy + 1)))
          for (const pilingX of [X0 + 3, X1 - 7]) {
            // (Route 5, blind round 1: Gemini's pier stands on two pilings off its end, rings on the water round their feet)
            for (let dy = -3; dy <= 3; dy++)
              for (let dx = -6; dx <= 6; dx++) {
                const distSq = (dx / 6) ** 2 + (dy / 2.4) ** 2;
                if (distSq > 1 || distSq < 0.5) continue;
                set(pilingX + 2 + dx, Y1 + 21 + dy, mix(get(pilingX + 2 + dx, Y1 + 21 + dy), [196, 230, 240], 0.45));
              }
            for (let dy = 0; dy < 21; dy++)
              for (let dx = 0; dx < 4; dx++)
                set(
                  pilingX + dx,
                  Y1 + dy,
                  dy < 2
                    ? railPal[0]
                    : dx === 0
                      ? railPal[1]
                      : dx === 3
                        ? railPal[0]
                        : dy > 17
                          ? mix(railPal[0], [30, 90, 130], 0.4)
                          : mix(railPal[0], railPal[1], 0.6),
                );
            for (let dy = 2; dy < 20; dy++) shadeAt(pilingX + 4, Y1 + dy, 0.35);
          }
      }
  }

  // ---- caves (benchmark 2026-11-27): the floor darkens toward the walls (light falls off into the rock), the worn path is lighter
  // and smoother, rubble fields are loose stones with lit tops and shadows sitting in a darker gravel bed, damp patches gleam
  if (map.biome === 'cave') {
    const rubbleField = field('u', 0.22, 91, 0.3),
      wallAt = wallAtG || new Uint8Array(W * H),
      isWallPx = (X, Y) => X < 0 || Y < 0 || X >= W || Y >= H || wallAt[Y * W + X];
    const sourcePixels = new Uint8ClampedArray(groundPixels),
      sourceColor = (X, Y) => {
        const i = (Y * W + X) * 4;
        return [sourcePixels[i], sourcePixels[i + 1], sourcePixels[i + 2]];
      };
    for (let Y = 0; Y < H; Y++)
      for (let X = 0; X < W; X++) {
        if (wallAt[Y * W + X] || tileAt(X, Y) === '=' || KIND_NAME[kind[Y * W + X]] === 'water' || KIND_NAME[kind[Y * W + X]] === 'deep')
          continue;
        // the distance to the nearest wall pixel, probed out to 11 px left, right, up, down and up both diagonals (12: none so near)
        let wallDistance = 12;
        for (let radius = 1; radius < 12 && wallDistance === 12; radius += 1)
          if (
            isWallPx(X - radius, Y) ||
            isWallPx(X + radius, Y) ||
            isWallPx(X, Y - radius) ||
            isWallPx(X, Y + radius) ||
            isWallPx(X - radius, Y - radius) ||
            isWallPx(X + radius, Y - radius)
          )
            wallDistance = radius;
        let color = sourceColor(X, Y);
        const groundKind = KIND_NAME[kind[Y * W + X]],
          rubbleWeight = rubbleField(X + 0.5, Y + 0.5);
        if (groundKind === 'dirt') {
          const noise = smooth(X, Y, 10, 731);
          color = mix([176, 154, 122], [196, 174, 140], noise);
          /* (more contrast: the worn path catches the light) */ if (hash(X, Y, 732) < 0.04) color = [126, 106, 84];
        } else if (rubbleWeight > 0.5) {
          color = mix(color, [58, 46, 38], Math.min(1, (rubbleWeight - 0.5) * 6) * 0.35);
        } else {
          const noise = smooth(X, Y, 18, 733);
          color = mix(color, noise > 0.5 ? CAVE[2] : CAVE[1], 0.35);
          if (smooth(X, Y, 7, 734) > (map.id === 'duneruins' ? 0.83 : 0.78) && hash(X, Y, 735) < 0.5)
            color = mix(color, [150, 170, 190], 0.25);
        } /* (Dune Ruins, Gemini replica, blind round 3: less of the fine grey speckle on the floor) */
        if (groundKind !== 'dirt') color = mix(color, [40, 32, 28], 0.18);
        if (wallDistance < 12) color = mix(color, [16, 11, 10], (1 - wallDistance / 12) * 0.65);
        set(X, Y, color);
      }
    for (let ty = 0; ty < map.h; ty++)
      for (let tx = 0; tx < map.w; tx++) {
        // rubble: 3-5 stones a tile
        if (map.at(tx, ty) !== 'u') continue;
        for (let k = 0; k < 3 + Math.floor(hash(tx, ty, 736) * 3); k++) {
          const X = tx * T - 3 + Math.floor(hash(tx, ty, 737 + k) * 22),
            Y = ty * T - 2 + Math.floor(hash(tx, ty, 747 + k) * 20),
            radius = 1 + Math.floor(hash(tx, ty, 757 + k) * 2.6);
          if (rubbleField(X + 0.5, Y + 0.5) < 0.55) continue;
          const softRadius = radius + 0.6;
          for (let dy = -radius - 1; dy <= radius + 1; dy++)
            for (let dx = -radius - 2; dx <= radius + 2; dx++) {
              const distanceSq = (dx / (softRadius + 1)) ** 2 + (dy / softRadius) ** 2;
              if (distanceSq > 1) continue;
              const isInner = (dx / softRadius) ** 2 + (dy / (softRadius - 1)) ** 2 <= 1;
              set(X + dx, Y + dy, !isInner ? CAVEW[0] : dy < 0 && dx <= 0 ? CAVEW[3] : dy <= 0 ? CAVEW[2] : CAVEW[1]);
            }
          for (let dx = -radius; dx <= radius + 2; dx++) shadeAt(X + dx, Y + radius + 1, 0.45);
        }
      }
  }

  // ---- the sky route (art pass 2026-11-27): clouds lit from above (a bright rim, a soft blue belly), a drop shadow on the
  // open sky below each cloud, puffs of light inside, and the sky itself a little lighter towards the top
  if (map.biome === 'sky') {
    const isCloud = (X, Y) => X >= 0 && Y >= 0 && X < W && Y < H && KIND_NAME[kind[Y * W + X]] === 'cloud';
    const sourcePixels = new Uint8ClampedArray(groundPixels),
      putRgb = (i, color) => {
        groundPixels[i] = color[0];
        groundPixels[i + 1] = color[1];
        groundPixels[i + 2] = color[2];
      };
    for (let Y = 0; Y < H; Y++)
      for (let X = 0; X < W; X++) {
        const i = (Y * W + X) * 4,
          groundKind = KIND_NAME[kind[Y * W + X]],
          original = [sourcePixels[i], sourcePixels[i + 1], sourcePixels[i + 2]];
        if (groundKind === 'cloud') {
          if (!isCloud(X, Y - 1) || !isCloud(X, Y - 2)) putRgb(i, [255, 255, 255]);
          else if (!isCloud(X, Y + 1)) putRgb(i, [150, 170, 214]);
          else if (!isCloud(X, Y + 2) || !isCloud(X, Y + 3)) putRgb(i, [184, 200, 234]);
          else if (!isCloud(X, Y + 4) || !isCloud(X, Y + 5)) putRgb(i, mix(original, [206, 218, 242], 0.6));
          else if (smooth(X, Y, 9, 401) > 0.6) putRgb(i, mix(original, [255, 255, 255], 0.55));
        } else if (groundKind === 'sky') {
          let shadow = 0;
          // a cloud's shadow on the sky below it: full 2 px under the cloud, an eighth 9 px under it (looked for straight up and 2 px left)
          for (let above = 2; above <= 9; above++)
            if (isCloud(X, Y - above) || isCloud(X - 2, Y - above)) {
              shadow = 1 - (above - 2) / 8;
              break;
            }
          let color = mix(original, [168, 212, 250], Math.max(0, 0.35 - (Y / H) * 0.35));
          if (shadow) color = mix(color, [64, 116, 190], 0.4 * shadow);
          putRgb(i, color);
        }
      }
  }

  // each map's colour grade: [saturation, dim for green pixels, dim for warm ones (r > g > b), which pixels, dim for the rest (1 if
  // none)]. Saturation scales each pixel's distance from its grey (luma). Which: 'blue' grades the blue pixels alone; 'warm'
  // grades the warm ones (r >= g >= b) and only dims the green ones; none grades them all.
  const colorGrade = {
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
  if (colorGrade)
    for (let i = 0; i < W * H * 4; i += 4) {
      // (Route 5, blind round 2: Gemini's coast is more saturated: yellow-lime grass, orange sand path, no blue in the greens; measured on all four pieces)
      const red = groundPixels[i],
        green = groundPixels[i + 1],
        blue = groundPixels[i + 2];
      if (colorGrade[3] === 'blue' && !(blue > red && blue > green)) continue;
      if (colorGrade[3] === 'warm' && !(red >= green && green >= blue)) {
        if (green > red && green > blue) {
          groundPixels[i] = red * colorGrade[1];
          groundPixels[i + 1] = green * colorGrade[1];
          groundPixels[i + 2] = blue * colorGrade[1];
        }
        continue;
      }
      const luma = 0.3 * red + 0.59 * green + 0.11 * blue,
        saturation = colorGrade[0],
        dim = green > red && green > blue ? colorGrade[1] : red > green && green > blue ? colorGrade[2] : colorGrade[4] || 1;
      groundPixels[i] = (luma + (red - luma) * saturation) * dim;
      groundPixels[i + 1] = (luma + (green - luma) * saturation) * dim;
      groundPixels[i + 2] = (luma + (blue - luma) * saturation) * dim;
    }
  if (VOLC8.has(map.id)) {
    // (Route 8, Gemini replica: the lava lights the ground and rock round it in a wide orange glow, about three tiles; by distance, so it is round)
    const glowRadius = map.id === 'cinderhorn' ? 18 : map.id === 'emberfall' ? 26 : 64,
      lavaDistance = new Float32Array(W * H).fill(1e9);
    // each pixel's distance to the nearest lava in px: two chamfer passes (from the top left, then back), 1 a side, 1.41 a diagonal
    for (let i = 0; i < W * H; i++) if (KIND_NAME[kind[i]] === 'lava') lavaDistance[i] = 0;
    for (let Y = 0; Y < H; Y++)
      for (let X = 0; X < W; X++) {
        const i = Y * W + X;
        let nearest = lavaDistance[i];
        if (X > 0) nearest = Math.min(nearest, lavaDistance[i - 1] + 1);
        if (Y > 0) {
          nearest = Math.min(nearest, lavaDistance[i - W] + 1);
          if (X > 0) nearest = Math.min(nearest, lavaDistance[i - W - 1] + 1.41);
          if (X < W - 1) nearest = Math.min(nearest, lavaDistance[i - W + 1] + 1.41);
        }
        lavaDistance[i] = nearest;
      }
    for (let Y = H - 1; Y >= 0; Y--)
      for (let X = W - 1; X >= 0; X--) {
        const i = Y * W + X;
        let nearest = lavaDistance[i];
        if (X < W - 1) nearest = Math.min(nearest, lavaDistance[i + 1] + 1);
        if (Y < H - 1) {
          nearest = Math.min(nearest, lavaDistance[i + W] + 1);
          if (X < W - 1) nearest = Math.min(nearest, lavaDistance[i + W + 1] + 1.41);
          if (X > 0) nearest = Math.min(nearest, lavaDistance[i + W - 1] + 1.41);
        }
        lavaDistance[i] = nearest;
      }
    for (let i = 0; i < W * H; i++) {
      const distance = lavaDistance[i];
      if (distance <= 0 || distance >= glowRadius) continue;
      const alpha = (map.id === 'cinderhorn' ? 0.3 : map.id === 'emberfall' ? 0.36 : 0.56) * (1 - distance / glowRadius) ** 1.4,
        offset = i * 4;
      groundPixels[offset] += (236 - groundPixels[offset]) * alpha;
      groundPixels[offset + 1] += (84 - groundPixels[offset + 1]) * alpha;
      groundPixels[offset + 2] += (24 - groundPixels[offset + 2]) * alpha;
    }
  } // (Mt. Cinderhorn: lava everywhere, so a tighter glow, as Gemini's)
  if (map.id === 'route9' && wallAtG) {
    // (Route 9, Gemini replica: the cliff walls' tops rough grey rock: mottled light, broken dark cracks, speckled moss; not pale gravel. Round 3: no cell outlines, they read as paving)
    for (let Y = 0; Y < H; Y++)
      for (let X = 0; X < W; X++) {
        const i = Y * W + X;
        if (!wallAtG[i]) continue;
        // only the rock's top: the lowest 12 px of a wall (its face) keep their paint
        let isTop = true;
        for (let k = 1; k <= 12; k++)
          if (Y + k < H && !wallAtG[i + k * W]) {
            isTop = false;
            break;
          }
        if (!isTop) continue;
        let wallRun = 1;
        for (let k = 1; k <= 40 && (Y - k < 0 || wallAtG[i - k * W]); k++) wallRun++;
        for (let k = 1; k <= 40 && Y + k < H && wallAtG[i + k * W]; k++) wallRun++;
        if (wallRun < 40) continue; // (the ledges stay pale stone, as Gemini's: only walls 40 px deep or more)
        const noise = smooth(X, Y, 18, 2601) * 0.5 + smooth(X, Y, 7, 2602) * 0.32 + smooth(X, Y, 3, 2603) * 0.18,
          light = noise - (smooth(X + 2, Y + 2, 7, 2602) - smooth(X, Y, 7, 2602)) * 1.4;
        let color =
          light > 0.68
            ? [136, 136, 126]
            : light > 0.57
              ? [108, 108, 100]
              : light > 0.46
                ? [86, 88, 80]
                : light > 0.36
                  ? [66, 70, 62]
                  : [46, 50, 44]; /* (round 4: a step darker) */
        const crack = Math.abs(smooth(X, Y, 11, 2604) - 0.5),
          fineCrack = Math.abs(smooth(X * 1.3, Y * 0.8, 6, 2605) - 0.5);
        if (crack < 0.022 && smooth(X, Y, 20, 2606) > 0.35) color = [30, 32, 30];
        else if (fineCrack < 0.018 && hash(X >> 2, Y >> 2, 2607) < 0.7) color = mix(color, [34, 36, 32], 0.7);
        const moss = smooth(X, Y, 10, 2608) * 0.7 + smooth(X, Y, 3, 2609) * 0.3;
        if (moss > 0.58 && hash(X, Y, 2610) < (moss - 0.5) * 2.4) color = hash(X, Y, 2611) < 0.3 ? [86, 132, 46] : [44, 82, 30];
        const offset = i * 4;
        groundPixels[offset] = color[0];
        groundPixels[offset + 1] = color[1];
        groundPixels[offset + 2] = color[2];
      }
  }
  if (map.id === 'sunkenreef') {
    // (Sunken Reef, Gemini replica: a brighter, greener teal sea (less red), the kelp darker and greener; measured on all six pieces)
    for (let offset = 0; offset < groundPixels.length; offset += 4) {
      const red = groundPixels[offset],
        green = groundPixels[offset + 1],
        blue = groundPixels[offset + 2];
      if (green > blue && green > red + 30) {
        groundPixels[offset] = red * 0.72;
        groundPixels[offset + 1] = green * 0.69;
        groundPixels[offset + 2] = blue * 0.5;
      } else if (blue > red + 30) {
        groundPixels[offset] = red * 0.61;
        groundPixels[offset + 1] = Math.min(255, green * 1.03);
        groundPixels[offset + 2] = blue * 0.96;
      }
    }
  }
  if (map.id === 'rustvein' && wallAtG) {
    // (Rustvein Mine, Gemini replica, Sondre 2026-11-30: a dim mine: the rock above near black, the earth floors a warmer brown, darker where they meet the walls; the old rails a pair of grey lines with ties)
    const rockDepth = new Float32Array(W * H).fill(1e9);
    for (let i = 0; i < W * H; i++) if (!wallAtG[i]) rockDepth[i] = 0;
    // two passes (direction 1 from the top left, -1 back from the bottom right) give rockDepth: each rock pixel's distance in px
    // (side steps only) to the nearest open ground
    const sweep = (direction) => {
      for (let k = 0; k < W * H; k++) {
        const i = direction > 0 ? k : W * H - 1 - k,
          X = i % W,
          Y = (i / W) | 0;
        let nearest = rockDepth[i];
        const previousX = X - direction,
          previousY = Y - direction;
        if (previousX >= 0 && previousX < W) nearest = Math.min(nearest, rockDepth[i - direction] + 1);
        if (previousY >= 0 && previousY < H) {
          nearest = Math.min(nearest, rockDepth[i - direction * W] + 1);
        }
        rockDepth[i] = nearest;
      }
    };
    sweep(1);
    sweep(-1);
    for (const lantern of (map.objects || []).filter((object) => object.kind === 'lantern')) {
      const cx = lantern.x * T + 8,
        cy = lantern.y * T + 12;
      for (let Y = Math.max(0, cy - 48); Y < Math.min(H, cy + 48); Y++)
        for (let X = Math.max(0, cx - 56); X < Math.min(W, cx + 56); X++) {
          const distance = Math.hypot((X - cx) / 1.15, Y - cy) / 48;
          if (distance >= 1) continue;
          const alpha = 0.4 * (1 - distance) ** 1.5,
            offset = (Y * W + X) * 4;
          groundPixels[offset] += (236 - groundPixels[offset]) * alpha;
          groundPixels[offset + 1] += (140 - groundPixels[offset + 1]) * alpha;
          groundPixels[offset + 2] += (60 - groundPixels[offset + 2]) * alpha;
        }
    } // (the lanterns' warm pools, as Gemini's)
    // the same two passes for the floor: each floor pixel's distance to the nearest rock. Then the rock deeper than 3 px goes near
    // black, the floor a warmer brown, shaded within 14 px of the rock
    const wallDistance = new Float32Array(W * H).fill(1e9);
    for (let i = 0; i < W * H; i++) if (wallAtG[i]) wallDistance[i] = 0;
    for (const direction of [1, -1])
      for (let k = 0; k < W * H; k++) {
        const i = direction > 0 ? k : W * H - 1 - k,
          X = i % W,
          Y = (i / W) | 0;
        let nearest = wallDistance[i];
        if (X - direction >= 0 && X - direction < W) nearest = Math.min(nearest, wallDistance[i - direction] + 1);
        if (Y - direction >= 0 && Y - direction < H) nearest = Math.min(nearest, wallDistance[i - direction * W] + 1);
        wallDistance[i] = nearest;
      }
    for (let i = 0; i < W * H; i++) {
      const offset = i * 4,
        X = i % W,
        Y = (i / W) | 0;
      if (wallAtG[i] && rockDepth[i] > 3) {
        const alpha = Math.min(0.82, 0.45 + (rockDepth[i] - 3) * 0.06),
          noise = smooth(X, Y, 18, 1810);
        groundPixels[offset] += (16 + noise * 14 - groundPixels[offset]) * alpha;
        groundPixels[offset + 1] += (13 + noise * 11 - groundPixels[offset + 1]) * alpha;
        groundPixels[offset + 2] += (12 + noise * 9 - groundPixels[offset + 2]) * alpha;
      } else if (!wallAtG[i]) {
        groundPixels[offset] *= 0.82;
        groundPixels[offset + 1] *= 0.76;
        groundPixels[offset + 2] *= 0.68;
        const shadow = wallDistance[i] < 14 ? 0.32 * (1 - wallDistance[i] / 14) : 0;
        if (shadow) {
          groundPixels[offset] *= 1 - shadow;
          groundPixels[offset + 1] *= 1 - shadow;
          groundPixels[offset + 2] *= 1 - shadow;
        }
      }
    }
    for (let ty = 0; ty < map.h; ty++)
      for (let tx = 0; tx < map.w; tx++) {
        if (map.at(tx, ty) !== 'p') continue;
        // the mine's old rails on its path tiles: two grey lines, 5 and 10 px across the tile, along the way the path runs
        const isHorizontal = map.at(tx - 1, ty) === 'p' || map.at(tx + 1, ty) === 'p';
        for (let k = 0; k < T; k++)
          for (const railOffset of [5, 10]) {
            const X = isHorizontal ? tx * T + k : tx * T + railOffset,
              Y = isHorizontal ? ty * T + railOffset : ty * T + k,
              offset = (Y * W + X) * 4;
            if (X < W && Y < H) {
              groundPixels[offset] = groundPixels[offset] * 0.3 + 70;
              groundPixels[offset + 1] = groundPixels[offset + 1] * 0.3 + 72;
              groundPixels[offset + 2] = groundPixels[offset + 2] * 0.3 + 78;
            }
          }
      }
  }
  groundCtx.putImageData(groundImage, 0, 0);

  // ---- per frame: flowers (two-frame sway) and the water's glints under everything; cloud shadows and the light over it
  const flowers = [];
  for (let ty = 0; ty < map.h; ty++)
    for (let tx = 0; tx < map.w; tx++)
      if (map.at(tx, ty) === ',')
        for (let k = 0; k < 3; k++) {
          const cx = tx * T + 3 + hash(tx, ty, 60 + k) * 10,
            cy = ty * T + 3 + hash(tx, ty, 70 + k) * 11,
            colorIndex = Math.floor(hash(tx, ty, 80 + k) * 3);
          for (let i = 0; i < 3; i++)
            flowers.push({
              x: Math.round(cx + (hash(tx * 9 + k, ty, 90 + i) - 0.5) * 9),
              y: Math.round(cy + (hash(tx * 9 + k, ty, 95 + i) - 0.5) * 6),
              col: colorIndex,
              ph: (k + i) & 1,
            });
        }
  // [petal, centre] colours of the map's three kinds of flower (a flower's colorIndex)
  const flowerColors =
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
  /** Drawn each frame under everything standing on the ground (ctx: the map's 2D context, frame: the frame count, view: the
   * visible rect { x0, y0, x1, y1 } in map px): the glow of Sparkfield's cracks, its falls, the swaying flowers, glints on the
   * water (bubbles on Sourmire's), whitecaps on the deep sea. */
  const drawUnder = (ctx, frame, view) => {
    if (!crackGlowCanvas && crackPx.length) {
      const [sharpCanvas, sharpCtx] = makeCanvas(W, H),
        sharpImage = sharpCtx.createImageData(W, H);
      for (let i = 0; i < crackPx.length; i += 3) {
        if ([8, 16, 24, 32].some((dy) => tileAt(crackPx[i], crackPx[i + 1] + dy) === 'T')) continue;
        const offset = (crackPx[i + 1] * W + crackPx[i]) * 4,
          isArc = crackPx[i + 2];
        sharpImage.data[offset] = isArc ? 120 : 255;
        sharpImage.data[offset + 1] = isArc ? 226 : 226;
        sharpImage.data[offset + 2] = isArc ? 255 : 70;
        sharpImage.data[offset + 3] = 255;
      }
      sharpCtx.putImageData(sharpImage, 0, 0);
      const [blurCanvas, blurCtx] = makeCanvas(W, H);
      blurCtx.filter = 'blur(2px)';
      blurCtx.drawImage(sharpCanvas, 0, 0);
      crackGlowCanvas = blurCanvas;
    } // (the glow's blur baked in once: a blur over the whole map every frame cost a phone most of its frame, Discord 2026-12-01 "Frame rate to 3-4" in Sparkfield)
    if (crackGlowCanvas) {
      const sx = Math.max(0, Math.floor(view.x0)),
        sy = Math.max(0, Math.floor(view.y0)),
        sw = Math.min(W, Math.ceil(view.x1)) - sx,
        sh = Math.min(H, Math.ceil(view.y1)) - sy;
      if (sw > 0 && sh > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.45 + 0.15 * Math.sin(frame * 0.09);
        ctx.drawImage(crackGlowCanvas, sx, sy, sw, sh, sx, sy, sw, sh);
        ctx.restore();
      }
    } // (Sparkfield: the cracks' glow, under everything standing on them)
    for (const [tx, ty] of falls) {
      const X = tx * T,
        Y = ty * T;
      if (X > view.x1 || X + T < view.x0 || Y > view.y1 || Y + T < view.y0) continue; // (Sparkfield's falls: white water streaming down, spray at the foot)
      for (let i = 0; i < 5; i++) {
        const sx = X + 1 + Math.floor(hash(tx, ty, 1070 + i) * 14),
          sy = Y + ((frame * 2.2 + hash(tx, ty, 1080 + i) * 16) % 16);
        ctx.fillStyle = i % 2 ? 'rgba(240,250,255,0.85)' : 'rgba(180,226,250,0.7)';
        ctx.fillRect(sx, Math.round(sy), 1, 5);
      }
      if (map.at(tx, ty + 1) !== 'F')
        for (let i = 0; i < 3; i++) {
          const phase = ((frame + i * 17 + tx * 5) % 40) / 40;
          ctx.fillStyle = `rgba(245,252,255,${0.7 * (1 - phase)})`;
          ctx.beginPath();
          ctx.arc(X + 3 + i * 5, Y + T + 2 - phase * 6, 2 + phase * 3, 0, TAU);
          ctx.fill();
        }
    }
    for (const flower of flowers) {
      if (flower.x < view.x0 || flower.x > view.x1 || flower.y < view.y0 || flower.y > view.y1 + 4) continue;
      // a flower leans 1 px right for 30 frames, then back for 30; half of them out of step with the others
      const sway = (((frame + flower.ph * 30) / 30) | 0) & 1,
        x = flower.x + sway,
        y = flower.y,
        [petal, center] = flowerColors[flower.col];
      if (map.id === 'duskhollow') {
        ctx.fillStyle = 'rgb(40,96,70)';
        ctx.fillRect(flower.x, y, 1, 4);
        ctx.fillStyle = rgb(petal);
        ctx.fillRect(x - 2, y - 3, 5, 3);
        ctx.fillRect(x - 1, y - 4, 3, 5);
        ctx.fillStyle = rgb(center);
        ctx.fillRect(x, y - 2, 1, 1);
        continue;
      }
      ctx.fillStyle = 'rgb(56,128,48)';
      ctx.fillRect(flower.x, y, 1, 2);
      ctx.fillStyle = rgb(petal);
      ctx.fillRect(x - 1, y - 2, 3, 1);
      ctx.fillRect(x, y - 3, 1, 3);
      ctx.fillStyle = rgb(center);
      ctx.fillRect(x, y - 2, 1, 1);
    }
    for (const [tx, ty] of waterTiles) {
      if (map.biome === 'cave' && hash(tx, ty, 99) < 0.75) continue;
      const X = tx * T,
        Y = ty * T;
      if (X > view.x1 || X + T < view.x0 || Y > view.y1 || Y + T < view.y0) continue;
      if (map.id === 'sourmire') {
        // (Sourmire: little bubbles rising and popping, specks of light on the toxic water)
        for (let i = 0; i < 2; i++) {
          const phase = ((frame * 0.5 + hash(tx, ty, 1595 + i) * 300) % 300) / 300,
            bx = X + 3 + Math.floor(hash(tx, ty, 1596 + i) * 10),
            by = Y + 3 + Math.floor(hash(tx, ty, 1597 + i) * 10),
            isGreen = bogGreen(bx, by) > 0.5;
          if (phase < 0.4) {
            const alpha = 1 - phase / 0.4,
              radius = 1 + Math.round(phase * 5);
            ctx.fillStyle = isGreen ? `rgba(210,255,210,${0.85 * alpha})` : `rgba(240,210,255,${0.85 * alpha})`;
            ctx.fillRect(bx - radius, by, 1, 1);
            ctx.fillRect(bx + radius, by, 1, 1);
            ctx.fillRect(bx, by - radius, 1, 1);
            ctx.fillRect(bx, by + radius, 1, 1);
            if (radius > 2) {
              ctx.fillRect(bx - radius + 1, by - radius + 1, 1, 1);
              ctx.fillRect(bx + radius - 1, by - radius + 1, 1, 1);
              ctx.fillRect(bx - radius + 1, by + radius - 1, 1, 1);
              ctx.fillRect(bx + radius - 1, by + radius - 1, 1, 1);
            }
          } else if (hash(tx, ty, 1598 + i) < 0.5) {
            const glint = (Math.sin(frame * 0.03 + hash(tx, ty, 1599 + i) * 6.28) + 1) / 2;
            if (glint > 0.6) {
              ctx.fillStyle = isGreen ? `rgba(220,255,220,${glint * 0.8})` : `rgba(246,226,255,${glint * 0.8})`;
              ctx.fillRect(bx, by, 1, 1);
            }
          }
        }
        continue;
      }
      for (let i = 0; i < 2; i++) {
        const glint = (Math.sin(frame * 0.02 + hash(tx, ty, 100 + i) * 6.28) + 1) / 2;
        if (glint < 0.55) continue;
        if (map.id === 'echohollow') {
          if (glint < 0.75) continue;
          ctx.fillStyle = 'rgba(110,150,186,0.8)';
          ctx.fillRect(
            X + Math.floor(hash(tx, ty, 110 + i) * 12),
            Y + 3 + Math.floor(hash(tx, ty, 120 + i) * 11),
            2 + Math.round(glint * 2),
            1,
          );
          continue;
        } // (Echo Hollow, Gemini replica: a few faint blue glints, no white)
        if (map.id === 'route4') {
          if (glint < 0.7) continue;
          ctx.fillStyle = glint > 0.85 ? 'rgba(112,196,172,0.9)' : 'rgba(64,150,138,0.85)';
          ctx.fillRect(
            X + Math.floor(hash(tx, ty, 110 + i) * 12),
            Y + 3 + Math.floor(hash(tx, ty, 120 + i) * 11),
            3 + Math.round(glint * 2),
            1,
          );
          continue;
        } // (Route 4, Gemini replica: fewer, pale teal ripple dashes, not white)
        ctx.fillStyle = glint > 0.85 ? rgb(PALETTE.foam) : rgb(PALETTE.water[3]);
        ctx.fillRect(
          X + Math.floor(hash(tx, ty, 110 + i) * 12),
          Y + 3 + Math.floor(hash(tx, ty, 120 + i) * 11),
          3 + Math.round(glint * 2),
          1,
        );
      }
      /* (polish: no straight foam line along the tile rows; the painted banks carry the edge) */
    }
    for (const [tx, ty] of deepTiles) {
      const X = tx * T,
        Y = ty * T;
      if (X > view.x1 || X + T < view.x0 || Y > view.y1 || Y + T < view.y0 || hash(tx, ty, 304) > 0.18) continue; // whitecaps rolling across the open sea
      const phase = ((frame * 0.6 + hash(tx, ty, 305) * 200) % 200) / 200;
      if (phase > 0.6) continue;
      const alpha = Math.sin((phase / 0.6) * Math.PI);
      ctx.fillStyle = `rgba(240,248,255,${0.75 * alpha})`;
      const capX = X + Math.round(phase * 10);
      ctx.fillRect(capX, Y + 6, 6, 1);
      ctx.fillRect(capX + 1, Y + 5, 3, 1);
    }
  };
  const lavaTiles = [];
  for (let ty = 0; ty < map.h; ty++) for (let tx = 0; tx < map.w; tx++) if (map.at(tx, ty) === 'l') lavaTiles.push([tx, ty]);
  let lavaMask = null; // the lava's own pixels, so its glow never spills past its rounded edge
  if (lavaTiles.length) {
    const [maskCanvas, maskCtx] = makeCanvas(W, H),
      maskImage = maskCtx.createImageData(W, H);
    for (let i = 0; i < W * H; i++)
      if (KIND_NAME[kind[i]] === 'lava') {
        maskImage.data[i * 4] = 255;
        maskImage.data[i * 4 + 1] = 210;
        maskImage.data[i * 4 + 2] = 90;
        maskImage.data[i * 4 + 3] = 255;
      }
    maskCtx.putImageData(maskImage, 0, 0);
    lavaMask = maskCanvas;
  }
  // a cave's lights: [x, y, 'r,g,b', isByWall] in px: crystals, the crystals in the walls, light shafts (with no isByWall)
  const glows =
    map.biome === 'cave'
      ? [
          ...(map.objects || [])
            .filter((object) => object.kind === 'crystal' || object.kind === 'icecrystal')
            .map((object) => [
              (object.x + 0.5) * T,
              (object.y + 0.8) * T,
              object.kind === 'icecrystal' ? '170,220,255' : '190,140,255',
              object.y < 4 || object.x < 4 || object.x >= map.w - 4 || object.y >= map.h - 4,
            ]),
          ...wallCrystals.map(([tx, ty]) => [
            tx * T + 8,
            (ty + 1.2) * T,
            '190,140,255',
            ty < 4 || tx < 4 || tx >= map.w - 4 || ty >= map.h - 4,
          ]),
          ...(map.objects || [])
            .filter((object) => object.kind === 'lightshaft')
            .map((object) => [(object.x + 0.5) * T, (object.y + 0.5) * T, '255,240,200']),
        ]
      : [];
  let skyMask = null,
    farCloudCanvas = null,
    crackGlowCanvas = null,
    farCloudSprites = null; // (the sky route's open sky, for the far clouds)
  if (map.biome === 'sky') {
    const [maskCanvas, maskCtx] = makeCanvas(W, H),
      maskImage = maskCtx.createImageData(W, H);
    for (let i = 0; i < W * H; i++) if (KIND_NAME[kind[i]] === 'sky') maskImage.data[i * 4 + 3] = 255;
    maskCtx.putImageData(maskImage, 0, 0);
    skyMask = maskCanvas;
  }
  // drawUnderAll, the layer under everything that paintMap returns (as under): drawUnder (through drawUnderBase), then the lava's
  // pulsing glow and sparks, far clouds drifting under the sky route, the cave's glows, light shafts under water
  const drawUnderBase = drawUnder;
  const drawUnderAll = (ctx, frame, view) => {
    drawUnderBase(ctx, frame, view);
    if (lavaMask) {
      ctx.save();
      ctx.globalAlpha = 0.1 + (0.18 * (Math.sin(frame * 0.05) + 1)) / 2;
      ctx.drawImage(lavaMask, 0, 0);
      ctx.restore();
    }
    for (const [tx, ty] of lavaTiles) {
      const X = tx * T,
        Y = ty * T;
      if (X > view.x1 || X + T < view.x0 || Y > view.y1 || Y + T < view.y0) continue;
      if (hash(tx, ty, Math.floor(frame / 40)) < 0.15) {
        const sx = X + Math.floor(hash(tx, ty, frame >> 3) * 14),
          sy = Y + Math.floor(hash(ty, tx, frame >> 3) * 14);
        if (KIND_NAME[kind[sy * W + sx]] === 'lava') {
          ctx.fillStyle = 'rgba(255,240,160,0.9)';
          ctx.fillRect(sx, sy, 2, 2);
        }
      }
    }
    if (skyMask) {
      // far-off clouds drifting below the road, only over the open sky
      const viewWidth = Math.ceil(view.x1 - view.x0),
        viewHeight = Math.ceil(view.y1 - view.y0);
      if (!farCloudCanvas || farCloudCanvas.width !== viewWidth || farCloudCanvas.height !== viewHeight) {
        farCloudCanvas = document.createElement('canvas');
        farCloudCanvas.width = viewWidth;
        farCloudCanvas.height = viewHeight;
      }
      const farCtx = farCloudCanvas.getContext('2d');
      farCtx.globalCompositeOperation = 'source-over';
      farCtx.clearRect(0, 0, viewWidth, viewHeight);
      farCloudSprites ||= [0, 1, 2, 3].map((variant) => {
        const cloudPixels = farCloudPixels(variant),
          cloudSprite = sprite(cloudPixels.w, cloudPixels.h);
        cloudSprite.d.set(cloudPixels.data);
        return cloudSprite.done();
      }); // (the blind judges, 2026-12-06: "the clouds are soft vector blobs": pixel clouds with hard stepped edges, on whole pixels)
      for (let k = 0; k < 14; k++) {
        const cloud = farCloudSprites[k % 4],
          span = W + 400,
          x = Math.round(((hash(k, 3, 410) * span + frame * (0.05 + hash(k, 4, 410) * 0.08)) % span) - 200 - view.x0),
          y = Math.round(hash(k, 5, 410) * H - view.y0);
        if (x < -120 || x > viewWidth + 120 || y < -60 || y > viewHeight + 60) continue;
        farCtx.drawImage(cloud, x - (cloud.width >> 1), y - (cloud.height >> 1));
      }
      farCtx.globalCompositeOperation = 'destination-in';
      farCtx.drawImage(skyMask, -view.x0, -view.y0);
      ctx.drawImage(farCloudCanvas, view.x0, view.y0);
    }
    if (map.biome === 'cave')
      for (const [gx, gy, color, isByWall] of glows) {
        if (gx < view.x0 - 60 || gx > view.x1 + 60 || gy < view.y0 - 60 || gy > view.y1 + 60) continue;
        const isEchoGlow = map.id === 'echohollow' && color !== '255,240,200' && !isByWall,
          radius = isEchoGlow ? 44 : 38,
          pulse = 0.75 + 0.25 * Math.sin(frame * 0.04 + gx * 0.13),
          gradient = ctx.createRadialGradient(gx, gy, 2, gx, gy, radius);
        gradient.addColorStop(0, `rgba(${color},${(isEchoGlow ? 0.42 : 0.32) * pulse})`);
        gradient.addColorStop(1, `rgba(${color},0)`); // (Echo Hollow, blind rounds 3-4: Gemini's crystals in the open cave, the pillar's included, pool a stronger, wider violet light on the floor and faces round them; the ones by the outer walls keep theirs)
        ctx.fillStyle = gradient;
        ctx.fillRect(gx - radius, gy - radius, radius * 2, radius * 2);
      }
    if (map.biome === 'underwater') {
      ctx.save();
      ctx.globalAlpha = 0.08;
      ctx.fillStyle = '#bfefff';
      for (let i = 0; i < 6; i++) {
        const x = ((frame * 0.3 + i * 97) % (W + 80)) - 40;
        if (map.indoor) {
          if (x > -6 && x < map.w * T) ctx.fillRect(x, 0, 6, map.h * T);
        } else ctx.fillRect(x, view.y0, 6, view.y1 - view.y0);
      }
      ctx.restore();
    } // (indoors the shafts stay in the room: they used to stripe the black outside it)
  };
  /** Drawn each frame over everything (paintMap returns it as sky), outdoors only: the weather; then, except in caves and under
   * water, cloud shadows drifting over the ground, a warm light, a vignette and the map's own light (Sparkfield's storm,
   * Duskhollow's night, Wyrmscale's and Breakstone's sun, Glimmer Glade's, Mirrormere's and Sourmire's). */
  const drawSky = (ctx, frame, view) => {
    if (map.indoor) return;
    weather(ctx, frame, view);
    if (map.biome === 'cave' || map.biome === 'underwater') return;
    ctx.save();
    for (let k = 0; k < 5; k++) {
      const span = W + 700,
        cx = ((hash(k, 1, 111) * span + frame * (0.16 + k * 0.03)) % span) - 350,
        cy = hash(k, 2, 111) * (H + 200) - 100;
      if (cx + 160 < view.x0 || cx - 160 > view.x1) continue;
      ctx.fillStyle = 'rgba(30,48,8,0.035)'; /* (blind A/B round 1: faint, warm; no cool blotches) */
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.ellipse(cx + (i - 1.5) * 34, cy + Math.sin(i * 2.1 + k) * 10, 46 + hash(k, i, 112) * 30, 22 + hash(k, i, 113) * 10, 0, 0, TAU);
        ctx.fill();
      }
    }
    const warmLight = ctx.createLinearGradient(view.x0, view.y0, view.x1, view.y1);
    warmLight.addColorStop(0, 'rgba(255,214,130,0.07)');
    warmLight.addColorStop(0.55, 'rgba(255,230,170,0)');
    warmLight.addColorStop(1, 'rgba(30,50,40,0.04)'); /* (reference B: warm golden light) */
    ctx.fillStyle = warmLight;
    ctx.fillRect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0);
    {
      const vignette = ctx.createRadialGradient(
        (view.x0 + view.x1) / 2 - (view.x1 - view.x0) * 0.12,
        (view.y0 + view.y1) / 2 - (view.y1 - view.y0) * 0.15,
        (view.y1 - view.y0) * 0.25,
        (view.x0 + view.x1) / 2,
        (view.y0 + view.y1) / 2,
        (view.x1 - view.x0) * 0.68,
      );
      vignette.addColorStop(0, 'rgba(255,236,170,0.03)');
      vignette.addColorStop(1, 'rgba(16,20,8,0.16)');
      /* (blind A/B round 2: darker corners) */ ctx.fillStyle = vignette;
      ctx.fillRect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0);
    } /* (reference B: a soft vignette) */
    if (map.id === 'sparkfield') {
      /* (Sparkfield: a storm overhead: a warm dim light, heavy clouds rolling over the north edge, lightning) */
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = 'rgb(226,226,222)';
      ctx.fillRect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0);
      ctx.globalCompositeOperation = 'source-over';
      const isFlash = frame % 420 < 6 || (frame % 420 > 10 && frame % 420 < 13);
      // the light: the sun breaking through over the upper left, dark corners, then everything that glows, added on top
      {
        const viewWidth = view.x1 - view.x0,
          viewHeight = view.y1 - view.y0,
          sunlight = ctx.createRadialGradient(
            view.x0 + viewWidth * 0.3,
            view.y0 + viewHeight * 0.25,
            viewHeight * 0.1,
            view.x0 + viewWidth * 0.45,
            view.y0 + viewHeight * 0.5,
            viewWidth * 0.7,
          );
        sunlight.addColorStop(0, 'rgba(255,226,150,0.12)');
        sunlight.addColorStop(0.55, 'rgba(0,0,0,0)');
        sunlight.addColorStop(1, 'rgba(8,12,4,0.38)');
        ctx.fillStyle = sunlight;
        ctx.fillRect(view.x0, view.y0, viewWidth, viewHeight);
      }
      ctx.globalCompositeOperation = 'lighter';
      for (const object of map.objects || []) {
        const glow = {
          streetlamp: [0, -49, 18, '255,214,120', 0.22],
          coiljar: [0, -46, 20, '255,220,90', 0.18],
          sparknest: [0, -22, 18, '255,220,90', 0.25],
          sparkfire: [0, -8, 18, '255,200,80', 0.35],
        }[object.kind];
        if (!glow) continue;
        const gx = (object.x + (object.w || 1) / 2) * T + glow[0],
          gy = (object.y + (object.h || 1)) * T - 2 + glow[1],
          pulse = 0.75 + 0.25 * Math.sin(frame * 0.11 + object.x),
          gradient = ctx.createRadialGradient(gx, gy, 2, gx, gy, glow[2]);
        gradient.addColorStop(0, `rgba(${glow[3]},${glow[4] * pulse})`);
        gradient.addColorStop(1, `rgba(${glow[3]},0)`);
        ctx.fillStyle = gradient;
        ctx.fillRect(gx - glow[2], gy - glow[2], glow[2] * 2, glow[2] * 2);
      }
      for (let i = 0; i < 26; i++) {
        const phase = ((frame * 0.4 + i * 37) % 200) / 200,
          sx = (hash(i, 1, 1120) * W + Math.sin(frame * 0.02 + i) * 10) | 0,
          sy = (hash(i, 2, 1120) * H - phase * 30) | 0,
          alpha = Math.sin(phase * Math.PI);
        ctx.fillStyle = i % 3 ? `rgba(255,236,120,${0.8 * alpha})` : `rgba(150,230,255,${0.8 * alpha})`;
        ctx.fillRect(sx, sy, 1, 1);
        if (alpha > 0.7) ctx.fillRect(sx - 1, sy, 3, 1);
      } // sparks drifting in the air
      for (const [sx, sy, isArc] of sparkAt) {
        const age = (frame + sx * 7 + sy * 3) % 90;
        if (age > 8) continue;
        ctx.fillStyle = isArc ? 'rgba(170,240,255,0.95)' : 'rgba(255,246,170,0.95)';
        ctx.fillRect(sx - 1, sy - 3 - age, 2, 2);
        ctx.fillRect(sx + 2, sy - 1 - age * 0.6, 1, 1);
      }
      ctx.globalCompositeOperation = 'source-over';
      // storm clouds rolling over the north edge: soft dark billows, lit gold from below where the sun breaks through
      // (the sky itself is painted into the ground: the '~' tiles)
      for (const [x1, y1, x2, y2] of map.wires || []) {
        ctx.strokeStyle = 'rgba(30,26,24,0.9)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + Math.abs(x2 - x1) * 0.12, x2, y2);
        ctx.stroke();
      } // overhead wires, sagging
      if (isFlash) {
        ctx.fillStyle = 'rgba(255,250,220,0.18)';
        ctx.fillRect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0);
        const boltX = 80 + hash(Math.floor(frame / 420), 1, 1091) * (W - 160);
        ctx.strokeStyle = 'rgba(255,250,210,0.95)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        let px = boltX,
          py = 0;
        ctx.moveTo(px, py);
        for (let i = 0; i < 6; i++) {
          px += (hash(i, Math.floor(frame / 420), 1092) - 0.5) * 20;
          py += 9;
          ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
    }
    if (map.id === 'duskhollow') {
      /* (Duskhollow, Gemini's blind Dark design: night under a full moon: a cool blue-teal dark, then the moonlight through the gap, warm lamps and windows, fireflies, mist on the river) */
      const viewWidth = view.x1 - view.x0,
        viewHeight = view.y1 - view.y0;
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = 'rgb(172,204,214)';
      ctx.fillRect(view.x0, view.y0, viewWidth, viewHeight);
      {
        const moonShade = ctx.createRadialGradient(17.2 * T, 9 * T, viewHeight * 0.2, 17.2 * T, 9 * T, viewWidth * 0.62);
        moonShade.addColorStop(0, 'rgba(240,250,250,1)');
        moonShade.addColorStop(1, 'rgba(110,130,160,1)');
        ctx.fillStyle = moonShade;
        ctx.fillRect(view.x0, view.y0, viewWidth, viewHeight);
      }
      ctx.globalCompositeOperation = 'lighter';
      {
        const moonBeam = ctx.createRadialGradient(17.2 * T, -10, 4, 17.2 * T, 3 * T, 7 * T);
        moonBeam.addColorStop(0, 'rgba(190,220,255,0.2)');
        moonBeam.addColorStop(1, 'rgba(120,160,220,0)');
        ctx.fillStyle = moonBeam;
        ctx.fillRect(10 * T, -20, 15 * T, 11 * T);
        const moonX = 17.2 * T,
          moonY = 6,
          moonGlow = ctx.createRadialGradient(moonX, moonY, 6, moonX, moonY, 46);
        moonGlow.addColorStop(0, 'rgba(230,245,255,0.25)');
        moonGlow.addColorStop(1, 'rgba(200,230,255,0)');
        ctx.fillStyle = moonGlow;
        ctx.fillRect(moonX - 46, moonY - 46, 92, 92);
      } // the moonlight pouring through the gap, the moon's glow over it
      const glowAt = (gx, gy, radius, color, alpha) => {
        const gradient = ctx.createRadialGradient(gx, gy, 2, gx, gy, radius);
        gradient.addColorStop(0, `rgba(${color},${alpha})`);
        gradient.addColorStop(1, `rgba(${color},0)`);
        ctx.fillStyle = gradient;
        ctx.fillRect(gx - radius, gy - radius, radius * 2, radius * 2);
      };
      for (const object of map.objects || []) {
        const baseX = (object.x + (object.w || 1) / 2) * T,
          baseY = (object.y + (object.h || 1)) * T - 2,
          pulse = 0.85 + 0.15 * Math.sin(frame * 0.07 + object.x);
        if (object.kind === 'twinlamp') {
          glowAt(baseX - 16, baseY - 42, 30, '255,196,110', 0.26 * pulse);
          glowAt(baseX + 16, baseY - 42, 30, '255,196,110', 0.26 * pulse);
          glowAt(baseX, baseY - 4, 64, '255,166,84', 0.3 * pulse);
        } else if (object.kind === 'stonelantern') glowAt(baseX, baseY - 18, 22, '255,180,90', 0.16 * pulse);
        else if (object.kind === 'duskcottage') {
          for (const windowX of [-22, 22]) glowAt(baseX + windowX, baseY - 24, 24, '255,196,100', 0.3 * pulse);
          glowAt(baseX, baseY - 66, 16, '255,196,100', 0.25 * pulse);
        } else if (object.kind === 'shroomb') glowAt(baseX, baseY - 8, 18, '120,200,255', 0.3 * pulse);
        else if (object.kind === 'moonstatue') glowAt(baseX, baseY - 46, 34, '190,225,255', 0.16 * pulse);
      }
      for (const object of map.objects || []) {
        if (object.kind !== 'fireflies') continue;
        const cx = (object.x + 0.5) * T,
          cy = (object.y + 0.5) * T; // fireflies drifting and blinking
        for (let i = 0; i < 7; i++) {
          const phase = frame * 0.012 + i * 2.1 + object.x,
            px = cx + Math.sin(phase * 1.3 + i) * 34 + Math.sin(phase * 0.5) * 10,
            py = cy + Math.cos(phase + i * 0.7) * 20,
            alpha = Math.max(0, Math.sin(frame * 0.06 + i * 1.7 + object.y));
          if (alpha < 0.1) continue;
          glowAt(px, py, 6, '200,255,120', 0.35 * alpha);
          ctx.fillStyle = `rgba(230,255,150,${alpha})`;
          ctx.fillRect(Math.round(px), Math.round(py), 1, 1);
        }
      }
      ctx.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 10; i++) {
        // mist drifting along the river
        const phase = ((frame * 0.15 + i * 53) % 260) / 260,
          riverY = 7 + ((i * 1.3) % 13),
          riverX = [32.5, 32, 31.5, 31, 30.5, 30, 29.5, 29, 28.5, 28, 27.5, 27, 26.5, 26][Math.floor(riverY) - 7] ?? 28,
          x = riverX * T + Math.sin(frame * 0.01 + i) * 12,
          y = riverY * T + phase * 20;
        const mist = ctx.createRadialGradient(x, y, 2, x, y, 34);
        mist.addColorStop(0, `rgba(210,225,245,${0.16 * Math.sin(phase * Math.PI)})`);
        mist.addColorStop(1, 'rgba(210,225,245,0)');
        ctx.fillStyle = mist;
        ctx.fillRect(x - 34, y - 34, 68, 68);
      }
    }
    if (map.id === 'wyrmscale') {
      /* (Wyrmscale, Gemini's blind Dragon design: a bright clear day, the sun low over the top left, its rays across the plateau, the braziers' glow, spray at the falls) */
      const viewWidth = view.x1 - view.x0,
        viewHeight = view.y1 - view.y0;
      ctx.globalCompositeOperation = 'lighter';
      const glowAt = (gx, gy, radius, color, alpha) => {
        const gradient = ctx.createRadialGradient(gx, gy, 2, gx, gy, radius);
        gradient.addColorStop(0, `rgba(${color},${alpha})`);
        gradient.addColorStop(1, `rgba(${color},0)`);
        ctx.fillStyle = gradient;
        ctx.fillRect(gx - radius, gy - radius, radius * 2, radius * 2);
      };
      glowAt(5 * T, -1 * T, 9 * T, '255,244,200', 0.22);
      for (let k = 0; k < 5; k++) {
        const rayX = (2 + k * 2.6) * T,
          alpha = 0.035 + 0.015 * Math.sin(frame * 0.02 + k * 1.7);
        ctx.fillStyle = `rgba(255,246,210,${alpha})`;
        ctx.beginPath();
        ctx.moveTo(rayX, 0);
        ctx.lineTo(rayX + 18, 0);
        ctx.lineTo(rayX + 18 + 7 * T, 9 * T);
        ctx.lineTo(rayX + 7 * T - 10, 9 * T);
        ctx.closePath();
        ctx.fill();
      }
      for (const object of map.objects || []) {
        const baseX = (object.x + (object.w || 1) / 2) * T,
          baseY = (object.y + (object.h || 1)) * T - 2,
          pulse = 0.85 + 0.15 * Math.sin(frame * 0.13 + object.x * 3);
        if (object.kind === 'wyrmbrazier') glowAt(baseX, baseY - 30, 30, '255,170,70', 0.24 * pulse);
      }
      for (const [fallX, fallY] of [
        [19.5, 5.2],
        [22.5, 19.6],
      ])
        for (let i = 0; i < 4; i++) {
          const phase = ((frame * 0.4 + i * 30) % 120) / 120;
          glowAt(
            fallX * T + Math.sin(i * 2 + frame * 0.01) * 18,
            fallY * T - phase * 14,
            26,
            '235,250,255',
            0.1 * Math.sin(phase * Math.PI),
          );
        } // spray rising off the falls
      ctx.globalCompositeOperation = 'source-over';
      {
        const vignette = ctx.createRadialGradient(
          view.x0 + viewWidth * 0.25,
          view.y0,
          viewHeight * 0.2,
          view.x0 + viewWidth * 0.5,
          view.y0 + viewHeight * 0.5,
          viewWidth * 0.75,
        );
        vignette.addColorStop(0, 'rgba(0,0,0,0)');
        vignette.addColorStop(1, 'rgba(20,30,10,0.14)');
        ctx.fillStyle = vignette;
        ctx.fillRect(view.x0, view.y0, viewWidth, viewHeight);
      }
    }
    if (map.id === 'breakstone') {
      /* (Breakstone, Gemini's blind Fighting design: a warm autumn afternoon, the sun over the top left, its rays across the terraces, spray at the falls) */
      const viewWidth = view.x1 - view.x0,
        viewHeight = view.y1 - view.y0;
      ctx.globalCompositeOperation = 'lighter';
      const glowAt = (gx, gy, radius, color, alpha) => {
        const gradient = ctx.createRadialGradient(gx, gy, 2, gx, gy, radius);
        gradient.addColorStop(0, `rgba(${color},${alpha})`);
        gradient.addColorStop(1, `rgba(${color},0)`);
        ctx.fillStyle = gradient;
        ctx.fillRect(gx - radius, gy - radius, radius * 2, radius * 2);
      };
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = 'rgb(252,236,204)';
      ctx.fillRect(view.x0, view.y0, viewWidth, viewHeight);
      ctx.globalCompositeOperation = 'lighter'; // (blind round 2: a warmer golden grade)
      glowAt(6 * T, -1 * T, 10 * T, '255,230,170', 0.2);
      for (let k = 0; k < 5; k++) {
        const rayX = (1 + k * 2.8) * T,
          alpha = 0.035 + 0.015 * Math.sin(frame * 0.02 + k * 1.7);
        ctx.fillStyle = `rgba(255,236,180,${alpha})`;
        ctx.beginPath();
        ctx.moveTo(rayX, 0);
        ctx.lineTo(rayX + 20, 0);
        ctx.lineTo(rayX + 20 + 8 * T, 11 * T);
        ctx.lineTo(rayX + 8 * T - 10, 11 * T);
        ctx.closePath();
        ctx.fill();
      }
      for (const [fallX, fallY] of [
        [28.5, 10.2],
        [28, 19.8],
      ])
        for (let i = 0; i < 4; i++) {
          const phase = ((frame * 0.4 + i * 30) % 120) / 120;
          glowAt(
            fallX * T + Math.sin(i * 2 + frame * 0.01) * 18,
            fallY * T - phase * 14,
            26,
            '235,250,255',
            0.12 * Math.sin(phase * Math.PI),
          );
        } // spray rising off the falls
      ctx.globalCompositeOperation = 'source-over';
      {
        const vignette = ctx.createRadialGradient(
          view.x0 + viewWidth * 0.25,
          view.y0,
          viewHeight * 0.2,
          view.x0 + viewWidth * 0.5,
          view.y0 + viewHeight * 0.5,
          viewWidth * 0.75,
        );
        vignette.addColorStop(0, 'rgba(0,0,0,0)');
        vignette.addColorStop(1, 'rgba(40,24,8,0.16)');
        ctx.fillStyle = vignette;
        ctx.fillRect(view.x0, view.y0, viewWidth, viewHeight);
      }
    }
    if (map.id === 'glimmerglade') {
      /* (Glimmer Glade, Gemini's blind Fairy design: a bright spring day, warm light down through the canopy, lanterns, crystals and the fountain's orb glowing, fairy lights, petals and motes drifting, sparkles on the stream) */
      const viewWidth = view.x1 - view.x0,
        viewHeight = view.y1 - view.y0;
      const glowAt = (gx, gy, radius, color, alpha) => {
        const gradient = ctx.createRadialGradient(gx, gy, 2, gx, gy, radius);
        gradient.addColorStop(0, `rgba(${color},${alpha})`);
        gradient.addColorStop(1, `rgba(${color},0)`);
        ctx.fillStyle = gradient;
        ctx.fillRect(gx - radius, gy - radius, radius * 2, radius * 2);
      };
      ctx.globalCompositeOperation = 'soft-light';
      ctx.fillStyle = 'rgba(255,200,130,0.24)';
      ctx.fillRect(view.x0, view.y0, viewWidth, viewHeight);
      ctx.globalCompositeOperation = 'lighter';
      glowAt(17 * T, 6 * T, 13 * T, '255,246,200', 0.06);
      glowAt(26 * T, 10 * T, 8 * T, '255,240,190', 0.04); // the sun on the middle of the glade
      glowAt(4 * T, 0, 14 * T, '255,226,150', 0.12); // (blind round 4: the sun's glow from the top left, no shafts striping the crowns)
      for (let i = 0; i < 16; i++) {
        const phase = ((frame * 0.3 + i * 41) % 200) / 200,
          gx = hash(i, 7, 2123) * W,
          gy = (2 + hash(i, 8, 2123) * 15) * T - phase * 20;
        glowAt(gx, gy, 7, '255,236,140', 0.35 * Math.sin(phase * Math.PI));
      } // glowing motes
      for (const object of map.objects || []) {
        const baseX = (object.x + (object.w || 1) / 2) * T,
          baseY = (object.y + (object.h || 1)) * T - 2 + (object.dy || 0),
          pulse = 0.85 + 0.15 * Math.sin(frame * 0.06 + object.x * 2);
        if (object.kind === 'glcrystal') glowAt(baseX, baseY - 16, 26, '160,255,200', 0.14 * pulse);
        else if (object.kind === 'gllamp') glowAt(baseX + 4, baseY - 28, 20, '255,210,120', 0.3 * pulse);
        else if (object.kind === 'gltrellis') glowAt(baseX + 3, baseY - 30, 20, '255,210,120', 0.3 * pulse);
        else if (object.kind === 'glarbor') glowAt(baseX, baseY - 32, 20, '255,210,120', 0.28 * pulse);
        else if (object.kind === 'glfountain') glowAt(baseX, baseY - 44, 22, '230,245,255', 0.08 * pulse);
      }
      for (let i = 0; i < 46; i++) {
        const phase = ((frame * 0.5 + i * 29) % 160) / 160,
          alpha = Math.sin(phase * Math.PI),
          isOnWater = i < 18,
          sx = isOnWater ? (22.5 + hash(i, 3, 2120) * 6) * T : hash(i, 1, 2121) * W,
          sy = isOnWater ? (15 + hash(i, 4, 2120) * 4.5) * T : hash(i, 2, 2121) * H - phase * 26;
        ctx.fillStyle = isOnWater ? `rgba(255,255,255,${0.95 * alpha})` : `rgba(255,240,150,${0.8 * alpha})`;
        ctx.fillRect(sx | 0, sy | 0, 1, 1);
        if (alpha > 0.6) {
          ctx.fillRect((sx | 0) - 1, sy | 0, 3, 1);
          ctx.fillRect(sx | 0, (sy | 0) - 1, 1, 3);
        }
      } // sparkles on the pond, golden motes in the air
      ctx.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 26; i++) {
        const phase = ((frame * 0.35 + i * 53) % 300) / 300,
          px = (hash(i, 5, 2122) * 1.2 - 0.1) * W + phase * 60 + Math.sin(frame * 0.03 + i) * 6,
          py = hash(i, 6, 2122) * H * 0.4 + phase * H * 0.7; // pink petals drifting down
        ctx.fillStyle = i % 3 ? 'rgba(255,186,214,0.9)' : 'rgba(255,224,236,0.9)';
        ctx.fillRect(px | 0, py | 0, 2, 1);
        ctx.fillRect((px | 0) + (i & 1), (py | 0) + 1, 1, 1);
      }
      {
        const vignette = ctx.createRadialGradient(
          view.x0 + viewWidth * 0.5,
          view.y0 + viewHeight * 0.45,
          viewHeight * 0.35,
          view.x0 + viewWidth * 0.5,
          view.y0 + viewHeight * 0.5,
          viewWidth * 0.72,
        );
        vignette.addColorStop(0, 'rgba(0,0,0,0)');
        vignette.addColorStop(1, 'rgba(16,44,12,0.5)');
        ctx.fillStyle = vignette;
        ctx.fillRect(view.x0, view.y0, viewWidth, viewHeight);
      } // the shade of the ring of trees (blind round 2: deeper)
    }
    if (map.id === 'mirrormere') {
      /* (Mirrormere, Gemini's blind Psychic design: a soft pastel day, rose-lilac light from the top left, a haze over the corners, the crystals and lamps glowing, sparkles over the pond and drifting in the air) */
      const viewWidth = view.x1 - view.x0,
        viewHeight = view.y1 - view.y0;
      const glowAt = (gx, gy, radius, color, alpha) => {
        const gradient = ctx.createRadialGradient(gx, gy, 2, gx, gy, radius);
        gradient.addColorStop(0, `rgba(${color},${alpha})`);
        gradient.addColorStop(1, `rgba(${color},0)`);
        ctx.fillStyle = gradient;
        ctx.fillRect(gx - radius, gy - radius, radius * 2, radius * 2);
      };
      ctx.globalCompositeOperation = 'soft-light';
      ctx.fillStyle = 'rgba(255,110,200,0.32)';
      ctx.fillRect(view.x0, view.y0, viewWidth, viewHeight); // (blind round 10: a warmer rose-magenta dusk grade)
      ctx.globalCompositeOperation = 'lighter';
      glowAt(3 * T, 1 * T, 12 * T, '255,200,246', 0.2);
      glowAt(2 * T, 15 * T, 7 * T, '230,200,255', 0.1); // the soft light from the top left, a lilac haze in the west
      for (const object of map.objects || []) {
        const baseX = (object.x + (object.w || 1) / 2) * T,
          baseY = (object.y + (object.h || 1)) * T - 2,
          pulse = 0.85 + 0.15 * Math.sin(frame * 0.06 + object.x * 2);
        if (object.kind === 'mmcrystal') glowAt(baseX, baseY - 14, 26, '240,140,255', 0.14 * pulse);
        else if (object.kind === 'mmlamp') glowAt(baseX + 6, baseY - 34, 22, '255,170,250', 0.22 * pulse);
        else if (object.kind === 'mmobelisk') glowAt(baseX, baseY - 26, 26, '210,190,255', 0.18 * pulse);
      }
      glowAt(22.2 * T, 11.6 * T, 4 * T, '255,236,190', 0.08); // the rune circle's faint glow

      for (let i = 0; i < 40; i++) {
        const phase = ((frame * 0.5 + i * 29) % 160) / 160,
          alpha = Math.sin(phase * Math.PI),
          isOnPond = i < 24,
          sx = isOnPond ? (hash(i, 1, 1990) < 0.4 ? 26.5 + hash(i, 3, 1990) * 4.5 : 26.5 + hash(i, 3, 1990) * 5) * T : hash(i, 1, 1991) * W,
          sy = isOnPond
            ? (hash(i, 1, 1990) < 0.4 ? 4.5 + hash(i, 4, 1990) * 4.5 : 12 + hash(i, 4, 1990) * 8) * T
            : hash(i, 2, 1991) * H - phase * 30;
        ctx.fillStyle = `rgba(255,250,255,${0.9 * alpha})`;
        ctx.fillRect(sx | 0, sy | 0, 1, 1);
        if (alpha > 0.6) {
          ctx.fillRect((sx | 0) - 1, sy | 0, 3, 1);
          ctx.fillRect(sx | 0, (sy | 0) - 1, 1, 3);
        }
      } // sparkles on the water and in the air
      ctx.globalCompositeOperation = 'source-over';
      {
        const vignette = ctx.createRadialGradient(
          view.x0 + viewWidth * 0.45,
          view.y0 + viewHeight * 0.5,
          viewHeight * 0.35,
          view.x0 + viewWidth * 0.5,
          view.y0 + viewHeight * 0.5,
          viewWidth * 0.72,
        );
        vignette.addColorStop(0, 'rgba(0,0,0,0)');
        vignette.addColorStop(1, 'rgba(90,40,140,0.3)');
        ctx.fillStyle = vignette;
        ctx.fillRect(view.x0, view.y0, viewWidth, viewHeight);
      } // (blind round 3: deeper violet corners)
    }
    if (map.id === 'sourmire') {
      /* (Sourmire, Gemini's blind Poison design: a dim green-violet gloom, a sickly sun through the canopy at the top, the pools and mushrooms glowing, lamps, spores drifting, mist over the water) */
      const viewWidth = view.x1 - view.x0,
        viewHeight = view.y1 - view.y0;
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = 'rgb(242,244,242)';
      ctx.fillRect(view.x0, view.y0, viewWidth, viewHeight);
      {
        const gloom = ctx.createRadialGradient(17 * T, 9 * T, viewHeight * 0.3, 17 * T, 9 * T, viewWidth * 0.62);
        gloom.addColorStop(0, 'rgba(255,255,255,1)');
        gloom.addColorStop(1, 'rgba(186,190,192,1)');
        ctx.fillStyle = gloom;
        ctx.fillRect(view.x0, view.y0, viewWidth, viewHeight);
      }
      ctx.globalCompositeOperation = 'lighter';
      const glowAt = (gx, gy, radius, color, alpha) => {
        const gradient = ctx.createRadialGradient(gx, gy, 2, gx, gy, radius);
        gradient.addColorStop(0, `rgba(${color},${alpha})`);
        gradient.addColorStop(1, `rgba(${color},0)`);
        ctx.fillStyle = gradient;
        ctx.fillRect(gx - radius, gy - radius, radius * 2, radius * 2);
      };
      glowAt(17.5 * T, -2 * T, 8 * T, '230,240,120', 0.16); // the sun through the canopy over the north reeds, in shafts
      for (let k = 0; k < 4; k++) {
        const rayX = (14 + k * 2.2) * T,
          alpha = 0.05 + 0.025 * Math.sin(frame * 0.02 + k * 1.7);
        ctx.fillStyle = `rgba(240,250,150,${alpha})`;
        ctx.beginPath();
        ctx.moveTo(rayX, 0);
        ctx.lineTo(rayX + 14, 0);
        ctx.lineTo(rayX - 30 + 14, 7 * T);
        ctx.lineTo(rayX - 30 - 6, 7 * T);
        ctx.closePath();
        ctx.fill();
      }
      glowAt(30 * T, 7 * T, 4 * T, '60,255,120', 0.06);
      glowAt(25 * T, 14.5 * T, 4 * T, '60,255,120', 0.08);
      glowAt(6 * T, 16 * T, 5 * T, '200,60,255', 0.07);
      glowAt(14.5 * T, 9 * T, 3 * T, '150,80,255', 0.05);
      glowAt(17.5 * T, 13 * T, 3.5 * T, '120,140,255', 0.1); // the pools' own glow
      for (const object of map.objects || []) {
        const baseX = (object.x + (object.w || 1) / 2) * T,
          baseY = (object.y + (object.h || 1)) * T - 2,
          pulse = 0.85 + 0.15 * Math.sin(frame * 0.07 + object.x);
        if (object.kind === 'boglamp') glowAt(baseX + 6, baseY - 26, 44, '255,200,100', 0.2 * pulse);
        else if (object.kind === 'bigshroomp') glowAt(baseX, baseY - 36, 46, '200,110,255', 0.14 * pulse);
        else if (object.kind === 'bigshroomt') glowAt(baseX, baseY - 36, 46, '100,255,230', 0.16 * pulse);
        else if (object.kind === 'cauldron') glowAt(baseX, baseY - 18, 40, '120,255,110', 0.18 * pulse);
      }
      for (let i = 0; i < 30; i++) {
        const phase = ((frame * 0.3 + i * 41) % 240) / 240,
          sx = (hash(i, 1, 1570) * W + Math.sin(frame * 0.015 + i) * 14) | 0,
          sy = (hash(i, 2, 1570) * H - phase * 40) | 0,
          alpha = Math.sin(phase * Math.PI); // spores drifting up
        ctx.fillStyle = i % 3 ? `rgba(190,255,140,${0.7 * alpha})` : `rgba(220,160,255,${0.7 * alpha})`;
        ctx.fillRect(sx, sy, 1, 1);
        if (alpha > 0.75) ctx.fillRect(sx - 1, sy, 3, 1);
      }
      ctx.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 9; i++) {
        const phase = ((frame * 0.12 + i * 61) % 300) / 300,
          x = [5, 14, 18, 27, 30, 7, 22, 12, 29][i] * T + Math.sin(frame * 0.008 + i) * 20,
          y = [15, 9, 16, 14, 7, 11, 18, 4, 11][i] * T - phase * 12; // mist low over the water
        const mist = ctx.createRadialGradient(x, y, 2, x, y, 48);
        mist.addColorStop(0, `rgba(200,220,210,${0.035 * Math.sin(phase * Math.PI)})`);
        mist.addColorStop(1, 'rgba(200,220,210,0)');
        ctx.fillStyle = mist;
        ctx.fillRect(x - 48, y - 48, 96, 96);
      }
    }
    ctx.restore();
  };
  /** The tint and bubbles under water, a cave's dark edges, then the map's weather (map.weather: rain, snow, ash, fog or sand). */
  function weather(ctx, frame, view) {
    const weatherKind = map.weather,
      viewWidth = view.x1 - view.x0,
      viewHeight = view.y1 - view.y0;
    if (map.biome === 'underwater') {
      ctx.fillStyle = 'rgba(20,70,130,0.28)';
      if (map.indoor) ctx.fillRect(0, 0, map.w * T, map.h * T);
      else ctx.fillRect(view.x0, view.y0, viewWidth, viewHeight);
      ctx.fillStyle = 'rgba(220,245,255,0.7)';
      for (let i = 0; i < 26; i++) {
        const x = view.x0 + hash(i, 1, 130) * viewWidth,
          y = view.y1 - ((frame * (0.4 + hash(i, 2, 130) * 0.5) + hash(i, 3, 130) * viewHeight) % viewHeight);
        ctx.fillRect(Math.round(x + Math.sin(frame * 0.05 + i) * 2), Math.round(y), 2, 2);
      }
    }
    if (map.biome === 'cave') {
      const vignette = ctx.createRadialGradient(
        (view.x0 + view.x1) / 2,
        (view.y0 + view.y1) / 2,
        viewHeight * 0.25,
        (view.x0 + view.x1) / 2,
        (view.y0 + view.y1) / 2,
        viewWidth * 0.65,
      );
      vignette.addColorStop(0, 'rgba(0,0,0,0)');
      vignette.addColorStop(1, 'rgba(8,4,0,0.6)');
      ctx.fillStyle = vignette;
      ctx.fillRect(view.x0, view.y0, viewWidth, viewHeight);
    }
    if (weatherKind === 'rain') {
      ctx.fillStyle = 'rgba(30,50,80,0.18)';
      ctx.fillRect(view.x0, view.y0, viewWidth, viewHeight);
      ctx.strokeStyle = 'rgba(200,220,255,0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < 90; i++) {
        const x = view.x0 + ((hash(i, 1, 140) * viewWidth + frame * 1.2) % viewWidth),
          y = view.y0 + ((hash(i, 2, 140) * viewHeight + frame * 5) % viewHeight);
        ctx.moveTo(x, y);
        ctx.lineTo(x - 2, y + 7);
      }
      ctx.stroke();
    }
    if (weatherKind === 'snow') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 70; i++) {
        const x = view.x0 + ((hash(i, 1, 150) * viewWidth + Math.sin(frame * 0.02 + i) * 8 + frame * 0.3) % viewWidth),
          y = view.y0 + ((hash(i, 2, 150) * viewHeight + frame * (0.5 + hash(i, 3, 150) * 0.6)) % viewHeight);
        ctx.fillRect(Math.round(x), Math.round(y), hash(i, 4, 150) < 0.3 ? 2 : 1, hash(i, 4, 150) < 0.3 ? 2 : 1);
      }
    }
    if (weatherKind === 'ash') {
      ctx.fillStyle = 'rgba(60,40,30,0.12)';
      ctx.fillRect(view.x0, view.y0, viewWidth, viewHeight);
      ctx.fillStyle = 'rgba(70,64,60,0.8)';
      for (let i = 0; i < 50; i++) {
        const x = view.x0 + ((hash(i, 1, 160) * viewWidth + Math.sin(frame * 0.03 + i) * 6) % viewWidth),
          y = view.y0 + ((hash(i, 2, 160) * viewHeight + frame * 0.35) % viewHeight);
        ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
      }
    }
    if (weatherKind === 'fog') {
      for (let i = 0; i < 9; i++) {
        const x = view.x0 + ((hash(i, 1, 180) * (viewWidth + 200) + frame * (0.15 + hash(i, 2, 180) * 0.2)) % (viewWidth + 200)) - 100,
          y = view.y0 + hash(i, 3, 180) * viewHeight;
        const fogPuff = ctx.createRadialGradient(x, y, 4, x, y, 90);
        fogPuff.addColorStop(0, 'rgba(240,244,250,0.32)');
        fogPuff.addColorStop(1, 'rgba(240,244,250,0)');
        ctx.fillStyle = fogPuff;
        ctx.fillRect(x - 90, y - 90, 180, 180);
      }
      ctx.fillStyle = 'rgba(230,236,244,0.12)';
      ctx.fillRect(view.x0, view.y0, viewWidth, viewHeight);
    }
    if (weatherKind === 'sand') {
      ctx.fillStyle = 'rgba(214,170,100,0.22)';
      ctx.fillRect(view.x0, view.y0, viewWidth, viewHeight);
      ctx.fillStyle = 'rgba(240,210,150,0.6)';
      for (let i = 0; i < 70; i++) {
        const x = view.x0 + ((hash(i, 1, 170) * viewWidth + frame * 3.2) % viewWidth),
          y = view.y0 + ((hash(i, 2, 170) * viewHeight + Math.sin(frame * 0.04 + i) * 4 + frame * 0.4) % viewHeight);
        ctx.fillRect(Math.round(x), Math.round(y), 3, 1);
      }
    }
  }
  return { ground, items, under: drawUnderAll, sky: drawSky, W, H };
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
/** Paints an indoor map's floors and walls, tile by tile, through set(X, Y, rgb): the gyms and rooms that have a painter of
 * their own get it; elsewhere traps, fire-vent grates, walls in a WALLSTYLE with a window, picture, clock or banner on their
 * lowest row, water, and floors from FLOORS (wooden planks when the map names none). */
function paintIndoor(map, set) {
  for (let ty = 0; ty < map.h; ty++)
    for (let tx = 0; tx < map.w; tx++) {
      const tile = map.at(tx, ty);
      if (map.id === 'fenmoor_gym' || map.id === 'fenmoor_gym_canopy') {
        paintFenGym(map, set, tx, ty, tile);
        continue;
      } // (Fenmoor Gym, the Gemini replica)
      if (map.pools) {
        paintSaltGym(map, set, tx, ty, tile);
        continue;
      } // (Saltreach Gym, the Gemini replica)
      if (map.id === 'thornwick_gym' || map.id === 'thornwick_gym_b1') {
        paintSandGym(map, set, tx, ty, tile);
        continue;
      } // (Thornwick Gym, the Gemini replica)
      if (map.id === 'emberfall_gym') {
        paintForgeGym(map, set, tx, ty, tile);
        continue;
      } // (Emberfall Gym, the Gemini replica)
      if (map.room && (tile === 'W' || tile === '_' || tile === 'D')) {
        paintRoom(map, set, tx, ty, tile);
        continue;
      } // (the healing house, the store and your home: the Gemini replicas)
      if (map.id === 'ironvale_gym' && !'<>'.includes(tile)) {
        paintFactoryGym(map, set, tx, ty, tile);
        continue;
      } // (Ironvale Gym, the Gemini replica; its belts as everyone's)
      if ('<>^v*'.includes(tile)) {
        paintPusher(map, set, tx, ty, tile);
        continue;
      }
      if (map.floor === 'sky' && (map.wall === 'marble' || map.wall === 'roof')) {
        paintGemGym(map, set, tx, ty, tile);
        continue;
      } // (Corriden Gym, the Gemini replica)
      if (map.floor === 'sky' && (tile === 'V' || tile === '_' || tile === 'D')) {
        paintSkyHall(map, set, tx, ty, tile);
        continue;
      } // (Corriden Gym, 2026-11-28: cloud islands over open sky)
      if (tile === '%') {
        for (let y = 0; y < T; y++)
          for (let x = 0; x < T; x++) {
            const X = tx * T + x,
              Y = ty * T + y; // a trap: a brown vine bridge (leaf floor) or swirling sand
            if (map.floor === 'leaf') set(X, Y, y % 4 === 3 ? [70, 44, 24] : (x + y * 3) % 7 === 0 ? [96, 64, 36] : [138, 98, 58]);
            else {
              const angle = Math.atan2(y - 7.5, x - 7.5) + Math.hypot(x - 7.5, y - 7.5) * 0.55;
              set(X, Y, Math.sin(angle * 2) > 0.3 ? [176, 134, 82] : Math.hypot(x - 7.5, y - 7.5) < 2 ? [110, 80, 46] : [206, 166, 110]);
            }
          }
        continue;
      }
      if (tile === '!') {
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
            tile === 'W' &&
            map.floor === 'ice' &&
            ty > 1 &&
            [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1],
            ].every(([dx, dy]) => map.at(tx + dx, ty + dy) !== 'W')
          ) {
            // (a lone wall tile on the rink is one of its brakes: a rough grey stone on the ice, as the Gym Guide calls them. It used to
            //  be drawn as a piece of the back wall, window or picture and all: the blind visual review, 2026-12-06)
            const floorColors = FLOORS.ice,
              distance = Math.hypot((x - 7.5) / 7.7, (y - 8.5) / 6.7),
              noise = hash(X >> 1, Y >> 1, 1802),
              lipRow = 5 + Math.floor(hash(x >> 2, tx + ty, 1803) * 3);
            let color = X % 16 === 0 || Y % 16 === 0 ? floorColors[0] : floorColors[1 + (hash(X >> 3, Y >> 3, 15) < 0.5 ? 0 : 1)];
            if (distance <= 1)
              color =
                distance > 0.86
                  ? [50, 58, 76]
                  : y < lipRow
                    ? noise < 0.3
                      ? [182, 192, 206]
                      : [156, 166, 184]
                    : y === lipRow
                      ? [132, 142, 162]
                      : noise < 0.22
                        ? [88, 98, 120]
                        : noise > 0.9
                          ? [128, 138, 158]
                          : [108, 118, 140];
            else if (y > 11 && distance < 1.22) color = mix(color, [40, 60, 90], 0.3); // (its shadow on the ice)
            set(X, Y, color);
            continue;
          }
          if (tile === 'W') {
            // the walls in the room's style, a skirting board, and decorations on the lowest row (windows, pictures, clocks)
            const isBottomRow = map.at(tx, ty + 1) !== 'W',
              wallStyle =
                WALLSTYLE[map.wall || (map.floor && FLOORS[map.floor] && map.floor !== 'center' ? 'stone' : 'paper')] || WALLSTYLE.paper;
            let color = wallStyle.px(X, Y, x, y);
            if (ty === 0 && y < 3) color = wallStyle.top;
            if (isBottomRow && y >= T - 5) color = y === T - 5 ? wallStyle.board[2] : y === T - 1 ? wallStyle.board[0] : wallStyle.board[1];
            // a lowest wall tile's decoration, one of six: 0 a window, 1 a picture, 2 a clock, 3 a banner (when the room has one), 4-5 none
            const decoration = isBottomRow && ty > 0 ? Math.floor(hash(tx, ty, map.w * 7 + map.h) * 6) : -1;
            if (decoration === 0 && y < T - 6 && x > 2 && x < 13) {
              color = y < 2 || x < 4 || x > 11 ? WOOD[0] : y < 6 ? [150, 200, 240] : [110, 160, 210];
              if ((x === 4 || x === 11) && y > 1) color = [200, 80, 90];
              if (y === 6 || x === 7 || x === 8) color = WOOD[1];
            } // a window with curtains
            if (decoration === 1 && y > 1 && y < 9 && x > 3 && x < 12)
              color =
                x === 4 || x === 11 || y === 2 || y === 8
                  ? [150, 110, 40]
                  : [
                      [90, 150, 90],
                      [110, 160, 210],
                      [230, 180, 90],
                    ][(tx + ty) % 3]; // a picture
            if (decoration === 2 && Math.hypot(x - 7.5, y - 5) < 4)
              color =
                Math.hypot(x - 7.5, y - 5) > 3
                  ? WOOD[0]
                  : (x === 7 && y < 5) || (y === 5 && x > 7 && x < 10)
                    ? PALETTE.ink
                    : [244, 240, 226]; // a clock
            if (decoration === 3 && map.banner && y < 10 && x > 4 && x < 11) color = y === 9 && x & 1 ? wallStyle.top : map.banner; // a banner in the room's colour
            set(X, Y, color);
            continue;
          } else if (tile === 'w') {
            // water in a room (a hall's channel, a pool)
            const noise = smooth(X, Y, 10, 33);
            set(X, Y, map.at(tx, ty - 1) !== 'w' && y < 2 ? [210, 236, 250] : noise < 0.45 ? PALETTE.water[2] : PALETTE.water[1]);
          } else {
            const plank = Math.floor(Y / 4),
              isSeam = Y % 4 === 3 || (X + plank * 11) % 24 === 0,
              floorColors = FLOORS[map.floor];
            let color = floorColors
              ? X % 16 === 0 || Y % 16 === 0
                ? floorColors[0]
                : floorColors[1 + (hash(X >> 3, Y >> 3, 15) < 0.5 ? 0 : 1)]
              : isSeam
                ? WOOD[1]
                : WOOD[hash(X >> 2, plank, 14) < 0.5 ? 2 : 3];
            if (map.at(tx, ty - 1) === 'W' && y < 4) color = mix(color, [40, 24, 12], 0.35 - y * 0.08); // the wall's shadow on the floor
            set(X, Y, color);
          }
        }
    }
}
// Corriden Gym: open sky far below (a blue fall-off with drifting cloud banks), cloud islands with a lit puffy rim, and under
// each island's south edge its thick underside and a shadow, so the islands read as floating high above the sky
// ---- Corriden Gym, a replica of Gemini's Gym 1 (research/advstyle/pieces/gym_1_corriden): a marble tower round deep blue sky,
// puffy cloud rooms with scalloped edges and pale blue shading, white marble stairs between cloud tiers; the roof floor ('roof')
// is open sky with little clouds. Fans, vents, lanes and weathervanes are drawn live by web/adventure/ow.js (drawFans).
function paintGemGym(map, set, tx, ty, tile) {
  const isRoof = map.wall === 'roof',
    widthPx = map.w * T,
    heightPx = map.h * T;
  // a cloud room's tile: its floor, a door or stairs
  const isCloud = (x, y) => {
    const here = map.at(x, y);
    return here === '_' || here === 'D' || here === '=';
  };
  // the open sky far below: on the roof little clouds over a blue fall-off; on the other floors the tower's dark columns and core
  const skyColor = (X, Y) => {
    if (isRoof) {
      let color = mix([60, 142, 230], [104, 178, 242], Y / heightPx);
      const noise = smooth(X, Y * 2.2, 46, 2101) * 0.7 + smooth(X, Y * 2.2, 14, 2111) * 0.3;
      if (noise > 0.8) color = mix(color, [244, 248, 253], Math.min(1, (noise - 0.8) * 14));
      else if (noise > 0.77) color = mix(color, [196, 218, 242], 0.6);
      return color;
    } // (little clouds drifting far below)
    const across = X / widthPx;
    let color = mix([70, 132, 220], [40, 92, 186], Y / heightPx);
    for (const [bandStart, bandEnd] of [
      [0.36, 0.39],
      [0.61, 0.64],
    ]) {
      if (across >= bandStart && across < bandEnd) color = mix([24, 48, 104], [34, 64, 132], (across - bandStart) / (bandEnd - bandStart));
      else if (across >= bandStart - 0.012 && across < bandStart) color = mix(color, [20, 40, 90], 0.35);
    }
    if (across >= 0.39 && across < 0.61) color = mix(color, [26, 56, 128], 0.45); // (the tower's dark core between the two inner columns)
    return color;
  };
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const X = tx * T + x,
        Y = ty * T + y;
      if (tile === 'W') {
        // marble panels with blue frames, a cornice above the sky
        const noise = smooth(X, Y, 10, 2102),
          isVein = Math.abs(smooth(X * 0.7, Y * 1.3, 7, 2103) - 0.5) < 0.025;
        let color = isVein ? [198, 202, 214] : mix([232, 234, 241], [247, 248, 252], noise);
        const isTowerSide =
          map.at(tx, ty + 1) === 'W' && (map.at(tx - 1, ty) !== 'W' || map.at(tx + 1, ty) !== 'W' || tx < 2 || tx > map.w - 3);
        const panelX = X % 48,
          panelY = Y % 40;
        if (!isTowerSide && (panelX < 2 || panelY < 2)) color = [112, 160, 214];
        else if (!isTowerSide && (panelX < 4 || panelY < 4)) color = [184, 210, 236];
        if (isTowerSide) {
          const archY = Y % 72,
            archX = X % 32;
          const isInArch = archX > 6 && archX < 26 && archY > 10 && archY < 64 && !(archY < 20 && Math.hypot(archX - 16, archY - 20) > 10);
          if (isInArch) color = archY > 58 ? [150, 186, 226] : mix([170, 204, 240], [126, 172, 228], archY / 64);
          else if (archX === 6 || archX === 25) color = [96, 146, 206];
        }
        if (map.at(tx, ty + 1) !== 'W' && map.at(tx, ty + 1) != null) {
          if (y >= 12) color = y === 15 ? [80, 96, 130] : [206, 214, 228];
          else if (y >= 10) color = [236, 240, 248];
        }
        set(X, Y, color);
        continue;
      }
      if (tile === '=') {
        // white marble stairs: steps across the way you climb, rails at the sides
        const isVertical = isCloud(tx, ty - 1) || isCloud(tx, ty + 1) || map.at(tx, ty - 1) === '=' || map.at(tx, ty + 1) === '=',
          along = isVertical ? y : x,
          across = isVertical ? x : y;
        const isRail = isVertical
          ? (map.at(tx - 1, ty) !== '=' && across < 3) || (map.at(tx + 1, ty) !== '=' && across > T - 4)
          : (map.at(tx, ty - 1) !== '=' && across < 3) || (map.at(tx, ty + 1) !== '=' && across > T - 4);
        set(
          X,
          Y,
          isRail
            ? across === 0 || across === T - 1
              ? [120, 130, 150]
              : [214, 220, 232]
            : along % 5 === 4
              ? [176, 184, 202]
              : along % 5 === 3
                ? [216, 222, 234]
                : [248, 249, 252],
        );
        continue;
      }
      if (tile === 'V' || !isCloud(tx, ty)) {
        // open sky, with the cloud above's puffy underside
        let cloudAbove = 0;
        for (let k = 1; k <= 20; k++) {
          const probeY = Y - k;
          if (probeY < 0) break;
          if (isCloud(Math.floor(X / T), Math.floor(probeY / T)) && map.at(Math.floor(X / T), Math.floor(probeY / T)) !== '=') {
            cloudAbove = k;
            break;
          }
        }
        const bump = Math.round(Math.abs(Math.sin(X * 0.2)) * 4 + Math.sin(X * 0.07 + ty) * 1.5);
        let color = skyColor(X, Y);
        if (cloudAbove && cloudAbove <= 5 + bump) color = cloudAbove <= 2 ? [206, 222, 242] : [176, 198, 232];
        else if (cloudAbove && cloudAbove <= 8 + bump) color = [148, 172, 218];
        else if (cloudAbove && cloudAbove <= 18) color = mix(color, [16, 34, 80], 0.3 * (1 - (cloudAbove - 8) / 10));
        set(X, Y, color);
        continue;
      }
      // a cloud room's top: the distance to open sky (round at the corners), big puffy bumps on the edge, pale blue shading in
      // from the edge, the outlines of the puffs inside (Gemini's cartoon clouds)
      let edgeDistance = 99,
        isSouthEdge = false;
      for (let j = -2; j <= 2; j++)
        for (let i = -2; i <= 2; i++) {
          const nx = tx + i,
            ny = ty + j;
          if (isCloud(nx, ny)) continue;
          const nearX = Math.max(nx * T, Math.min(X + 0.5, nx * T + T)),
            nearY = Math.max(ny * T, Math.min(Y + 0.5, ny * T + T)),
            distance = Math.hypot(X + 0.5 - nearX, Y + 0.5 - nearY);
          if (distance < edgeDistance) {
            edgeDistance = distance;
            isSouthEdge = ny > ty && Math.abs(nearX - X) < distance * 0.8;
          }
        }
      const bump =
        3 +
        6 * Math.abs(Math.sin((X * Math.PI) / 38 + 0.7)) * Math.abs(Math.sin((Y * Math.PI) / 38 + 1.9)) +
        2 * Math.abs(Math.sin(((X + Y) * Math.PI) / 15)); // (big lobes and small puffs)
      const inset = edgeDistance - bump;
      if (inset < 0) {
        set(X, Y, isSouthEdge && inset > -9 ? (inset > -3 ? [196, 214, 240] : [158, 182, 226]) : skyColor(X, Y));
        continue;
      }
      // puffs: a jittered grid of round bumps whose lower-right rims are drawn as pale blue arcs
      let isRim = false;
      {
        const cellSize = 22,
          cellX = Math.floor(X / cellSize),
          cellY = Math.floor(Y / cellSize);
        for (let j = -1; j <= 1 && !isRim; j++)
          for (let i = -1; i <= 1 && !isRim; i++) {
            const cx = (cellX + i) * cellSize + hash(cellX + i, cellY + j, 2107) * cellSize,
              cy = (cellY + j) * cellSize + hash(cellX + i, cellY + j, 2108) * cellSize,
              radius = 9 + hash(cellX + i, cellY + j, 2109) * 6;
            const distance = Math.hypot(X - cx, Y - cy),
              angle = Math.atan2(Y - cy, X - cx);
            if (distance > radius - 1.4 && distance < radius && angle > -0.2 && angle < 2.4 && hash(cellX + i, cellY + j, 2110) < 0.7)
              isRim = true;
          }
      }
      let color =
        inset < 1.3
          ? [132, 166, 218]
          : inset < 3
            ? [196, 216, 244]
            : inset < 5
              ? [226, 236, 250]
              : isRim
                ? [204, 222, 246]
                : mix([246, 249, 255], [253, 254, 255], smooth(X, Y, 11, 2104));
      if (tile === 'D' && y > 2) {
        const offCenter = Math.abs(x - 7.5);
        color =
          offCenter > 6.5
            ? [150, 156, 170]
            : offCenter < 0.6
              ? [70, 60, 40]
              : y < 5
                ? [210, 214, 224]
                : mix([70, 120, 190], [130, 180, 230], (y - 5) / 10);
      }
      set(X, Y, color);
    }
}
// ---- Fenmoor Gym, a replica of Gemini's Gym 2 (research/advstyle/pieces/gym_2_fenmoor): inside a hollow tree. The root floor is
// cracked brown earth under thick moss, its raised terraces edged with bark faces and a mossy lip, the trunk's dark ridged bark all
// round; the canopy is round stumps showing their growth rings, a moss rim and bark sides, over a deep green dark with shafts of
// light. The vines and the bell flowers are drawn live by web/adventure/ow.js (drawVines, drawBell).
const FENRINGS = new WeakMap();
/** Fenmoor Gym's canopy stumps, worked out once per map: stumpIndex holds each tile's stump (-1 for a tile on none; a stump is
 * a group of '_' tiles joined side to side), middles each stump's middle in px. Returned as { id, mids }. */
function fenStumps(map) {
  // each canopy stump's middle (its rings are drawn round it)
  if (FENRINGS.has(map)) return FENRINGS.get(map);
  const stumpIndex = new Int32Array(map.w * map.h).fill(-1),
    middles = [];
  for (let y = 0; y < map.h; y++)
    for (let x = 0; x < map.w; x++) {
      if (map.at(x, y) !== '_' || stumpIndex[y * map.w + x] >= 0) continue;
      const stack = [[x, y]],
        stump = middles.length;
      let sumX = 0,
        sumY = 0,
        count = 0;
      stumpIndex[y * map.w + x] = stump;
      while (stack.length) {
        const [cellX, cellY] = stack.pop();
        sumX += cellX;
        sumY += cellY;
        count++;
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const X = cellX + dx,
            Y = cellY + dy;
          if (X >= 0 && Y >= 0 && X < map.w && Y < map.h && map.at(X, Y) === '_' && stumpIndex[Y * map.w + X] < 0) {
            stumpIndex[Y * map.w + X] = stump;
            stack.push([X, Y]);
          }
        }
      }
      middles.push([(sumX / count + 0.5) * T, (sumY / count + 0.5) * T]);
    }
  const stumps = { id: stumpIndex, mids: middles };
  FENRINGS.set(map, stumps);
  return stumps;
}
/** Paints one tile of Fenmoor Gym (the root floor or the canopy, see above), pixel by pixel through set(X, Y, rgb). */
function paintFenGym(map, set, tx, ty, tile) {
  const isCanopy = map.id === 'fenmoor_gym_canopy',
    widthPx = map.w * T,
    heightPx = map.h * T;
  const isFloor = (x, y) => {
    const here = map.at(x, y);
    return here === '_' || here === 'D' || here === '=' || here === 'B';
  };
  const light = (X, Y) => Math.max(0, 1 - Math.hypot((X - widthPx / 2) / (widthPx * 0.55), Y / (heightPx * 1.1))); // (the sun through the crown, top middle)
  const shaft = (X, Y) => {
    const along = X + Y * 0.45;
    let strength = 0;
    for (const [center, width] of [
      [0.3, 46],
      [0.55, 30],
      [0.72, 54],
    ]) {
      const distance = Math.abs(along - center * widthPx - 0.1 * heightPx);
      if (distance < width) strength = Math.max(strength, (1 - distance / width) * 0.22);
    }
    return strength;
  };
  const darkColor = (X, Y) => {
    // the canopy's depths: green dark, far leaves, shafts of light
    const noise = smooth(X, Y, 22, 2201) * 0.6 + smooth(X, Y, 7, 2202) * 0.4;
    let color = mix([10, 20, 12], [18, 34, 18], noise);
    if (noise > 0.62) color = mix(color, [30, 58, 26], Math.min(1, (noise - 0.62) * 4));
    return mix(color, [120, 150, 70], shaft(X, Y));
  };
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const X = tx * T + x,
        Y = ty * T + y,
        sunlight = light(X, Y);
      let color;
      if (tile === 'V' || tile === '&') {
        color = darkColor(X, Y);
        // under a stump: its bark side fades down into the dark
        let stumpAbove = 0;
        for (let k = 1; k <= 26; k++) {
          const probeY = Y - k;
          if (probeY < 0) break;
          const tileAbove = map.at(tx, Math.floor(probeY / T));
          if (tileAbove === 'x') {
            stumpAbove = k;
            break;
          }
          if (tileAbove !== 'V' && tileAbove !== '&') break;
        }
        if (stumpAbove && stumpAbove < 26) color = mix(color, [4, 8, 4], 0.5 * (1 - stumpAbove / 26));
      } else if (tile === 'W') {
        // the trunk: dark ridged bark, moss in its folds, darker at its foot
        const ridge = smooth(X * 3, Y * 0.35, 16, 2203),
          isFold = Math.abs(ridge - 0.5) < 0.06;
        color = isFold ? [34, 22, 14] : mix([58, 38, 22], [96, 66, 40], ridge);
        const moss = smooth(X * 1.6, Y * 0.5, 10, 2204);
        if (moss > 0.74 && !isFold) color = mix(color, [64, 92, 36], Math.min(0.55, (moss - 0.74) * 4)); // (moss in the bark's folds)
        color = mix(color, [22, 14, 8], 0.25);
        const tileBelow = map.at(tx, ty + 1);
        if (tileBelow !== 'W' && tileBelow != null && y >= 11) color = mix(color, [16, 10, 6], 0.45 + (y - 11) * 0.1);
        color = mix(color, [200, 170, 90], sunlight * 0.25);
      } else if (tile === 'x') {
        // a bark or earth face: vertical grain, a mossy lip on top, a dark foot
        const grainNoise = smooth(X * 2.6, Y * 0.4, 9, 2205),
          isGrain = Math.abs(grainNoise - 0.5) < 0.05;
        color = isGrain ? [52, 32, 18] : mix([96, 62, 34], [132, 90, 52], grainNoise);
        if (hash(X >> 2, Y >> 3, 2206) < 0.06) color = [70, 44, 24];
        const isFloorAbove = isFloor(tx, ty - 1),
          isOpenBelow = map.at(tx, ty + 1) !== 'x',
          faceDepth = (() => {
            let k = 0;
            while (map.at(tx, ty - k - 1) === 'x' && k < 8) k++;
            return k;
          })();
        if (isFloorAbove && y < 4 + Math.round(Math.sin(X * 0.5) * 1.5 + 1.5))
          color = y < 2 ? [126, 176, 64] : [86, 132, 44]; // the moss lip, dripping
        else if (isFloorAbove && y < 6 && hash(X, ty, 2207) < 0.4) color = [70, 110, 36];
        color = mix(color, [16, 10, 6], Math.min(0.55, (faceDepth * T + y) / (T * 7))); // (deeper down the face, darker)
        if (isOpenBelow && y > 11) color = mix(color, isCanopy ? [6, 10, 6] : [24, 16, 8], (y - 11) * 0.14);
        color = mix(color, [210, 180, 100], sunlight * 0.18);
      } else if (tile === '=' && map.warpAt(tx, ty) && map.at(tx, ty - 1) === 'W') {
        // the way up: a dark hollow in the trunk, light at its top
        color = mix([10, 6, 4], [60, 40, 20], y / 16);
        if (x < 2 || x > T - 3) color = [40, 26, 14];
        if (y < 3) color = mix([200, 190, 120], [10, 6, 4], y / 3);
      } else if (tile === '=') {
        // wooden steps: planks across the way you climb, darker cheeks at the sides
        const isVertical = isFloor(tx, ty - 1) || isFloor(tx, ty + 1) || map.at(tx, ty - 1) === '=' || map.at(tx, ty + 1) === '=',
          along = isVertical ? Y % 16 : X % 16,
          across = isVertical ? X : Y;
        const isCheek = isVertical
          ? (map.at(tx - 1, ty) !== '=' && x < 2) || (map.at(tx + 1, ty) !== '=' && x > T - 3)
          : (map.at(tx, ty - 1) !== '=' && y < 2) || (map.at(tx, ty + 1) !== '=' && y > T - 3);
        color = isCheek
          ? [58, 36, 20]
          : along % 6 === 5
            ? [62, 40, 22]
            : along % 6 === 4
              ? [104, 70, 40]
              : mix([150, 104, 60], [176, 126, 76], hash(across >> 3, Y >> 3, 2208));
        color = mix(color, [220, 190, 110], sunlight * 0.2);
      } else if (tile === 'B') {
        // the plank bridge: boards across, rope rails at the edges
        const isEdge = (map.at(tx, ty - 1) !== 'B' && y < 3) || (map.at(tx, ty + 1) !== 'B' && y > T - 4);
        color = isEdge
          ? y === 0 || y === T - 1
            ? [40, 26, 14]
            : [120, 90, 50]
          : X % 8 === 7
            ? [60, 38, 20]
            : mix([140, 96, 54], [168, 120, 70], hash(X >> 3, ty, 2209));
        if (!isEdge && hash(X >> 3, ty, 2210) < 0.08) color = darkColor(X, Y); // (a missing board)
      } else {
        // ground: the stumps' rings (canopy) or the root floor's mossy earth
        let edgeDistance = 99;
        for (let j = -2; j <= 2; j++)
          for (let i = -2; i <= 2; i++) {
            const nx = tx + i,
              ny = ty + j;
            // (the second test ends in '&& false' and never holds, so a tile off the map counts as open too)
            if (isFloor(nx, ny) || (map.at(nx, ny) === undefined && false)) continue;
            const nearX = Math.max(nx * T, Math.min(X + 0.5, nx * T + T)),
              nearY = Math.max(ny * T, Math.min(Y + 0.5, ny * T + T));
            edgeDistance = Math.min(edgeDistance, Math.hypot(X + 0.5 - nearX, Y + 0.5 - nearY));
          }
        const wobble = 2.5 * smooth(X, Y, 6, 2211);
        // round off outer corners: past a quarter circle the tile beyond shows (the dark, or a bark face)
        const cornerRadius = 7,
          cornerX = !isFloor(tx - 1, ty) && x < cornerRadius ? -1 : !isFloor(tx + 1, ty) && x > T - 1 - cornerRadius ? 1 : 0,
          cornerY = !isFloor(tx, ty - 1) && y < cornerRadius ? -1 : !isFloor(tx, ty + 1) && y > T - 1 - cornerRadius ? 1 : 0;
        if (
          cornerX &&
          cornerY &&
          !isFloor(tx + cornerX, ty + cornerY) &&
          Math.hypot(x - (cornerX < 0 ? cornerRadius : T - 1 - cornerRadius), y - (cornerY < 0 ? cornerRadius : T - 1 - cornerRadius)) >
            cornerRadius
        ) {
          const beside = map.at(tx, ty + cornerY) || 'W';
          set(X, Y, beside === 'x' ? [84, 54, 30] : beside === 'W' ? [52, 34, 20] : isCanopy ? darkColor(X, Y) : [52, 34, 20]);
          continue;
        }
        if (isCanopy) {
          const stumps = fenStumps(map),
            stump = stumps.id[ty * map.w + tx],
            [middleX, middleY] = stumps.mids[stump] || [X, Y],
            ringRadius = Math.hypot(X - middleX, (Y - middleY) * 1.5) + smooth(X, Y, 9, 2212) * 6;
          color = Math.sin(ringRadius * 0.55) > 0.55 ? [140, 96, 56] : mix([182, 134, 82], [202, 154, 98], smooth(X, Y, 5, 2213)); // the growth rings
          if (Math.abs((Math.atan2(Y - middleY, X - middleX) * 7) % (Math.PI * 2)) < 0.04 && ringRadius > 10) color = [126, 86, 48]; // (a crack across the rings)
          if (edgeDistance < 5 + wobble)
            color = edgeDistance < 2 ? [44, 70, 24] : mix([82, 132, 42], [118, 168, 58], smooth(X, Y, 4, 2214)); // the moss rim
          else if (edgeDistance < 7 + wobble && hash(X >> 1, Y >> 1, 2215) < 0.35) color = [100, 150, 50];
          if (map.at(tx, ty + 1) === 'x' && edgeDistance < 3 && y > 10) color = [60, 92, 32];
        } else {
          const moss = smooth(X, Y, 14, 2216),
            moss2 = smooth(X + 300, Y, 9, 2217);
          color = mix([124, 88, 50], [158, 116, 68], smooth(X, Y, 5, 2218));
          const isCrack = Math.abs(smooth(X, Y * 1.2, 11, 2219) - 0.5) < 0.018 || Math.abs(smooth(X * 1.3, Y, 8, 2220) - 0.5) < 0.014;
          if (isCrack) color = [88, 60, 32];
          if (moss > 0.64 || moss2 > 0.76)
            color = mix([74, 118, 40], [104, 150, 52], smooth(X, Y, 4, 2221)); // moss
          else if ((moss > 0.62 && moss <= 0.64) || (moss2 > 0.74 && moss2 <= 0.76)) color = [62, 92, 32];
          if (edgeDistance < 3 + wobble * 0.6 && map.at(tx, ty + 1) === 'x') color = edgeDistance < 1.5 ? [40, 64, 22] : [104, 156, 52]; // the lip over a drop
          if (map.at(tx, ty - 1) === 'W' && y < 5) color = mix(color, [24, 14, 8], 0.45 - y * 0.08); // the trunk's shadow
          if (hash(X >> 1, Y >> 1, 2222) < 0.006) color = [196, 180, 150]; // a pebble
        }
        if (tile === 'D' && y > 2) {
          const offCenter = Math.abs(x - 7.5);
          color = offCenter > 6.5 ? [52, 34, 18] : mix([70, 120, 40], [40, 80, 26], y / 16);
        }
        color = mix(color, [255, 230, 150], sunlight * (isCanopy ? 0.2 : 0.16) + shaft(X, Y) * (isCanopy ? 0.6 : 0.3));
      }
      set(X, Y, color);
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
  const [cx, cy, rx, ry] = map.well.map((tiles) => tiles * T),
    px = X + 0.5,
    py = Y + 0.5;
  const outer = ((px - cx) / rx) ** 2 + ((py - cy) / ry) ** 2,
    inner = ((px - cx) / (rx - 9)) ** 2 + ((py - cy) / (ry - 8)) ** 2;
  if (inner <= 1) {
    let color = mix([40, 110, 176], [70, 150, 206], smooth(X, Y, 8, 3107));
    if (Math.abs(Math.sqrt(inner) - 0.55) < 0.025) color = [56, 128, 190];
    if (hash(X >> 1, Y >> 1, 3108) < 0.015) color = [220, 244, 255];
    if (inner > 0.86 && py < cy) color = mix(color, [20, 50, 90], 0.45);
    return color;
  }
  if (outer <= 1) {
    const angle = Math.atan2(py - cy, px - cx),
      isSeam = Math.abs(Math.sin(angle * 11)) < 0.08;
    let color = isSeam ? [36, 58, 104] : mix([112, 150, 214], [64, 104, 172], Math.min(1, (py - (cy - ry)) / (2 * ry)));
    if (outer > 0.9) color = [30, 46, 88];
    else if (inner < 1.12) color = [40, 64, 116];
    return color;
  }
  if (py > cy && ((px - cx) / rx) ** 2 + ((py - cy - 8) / ry) ** 2 <= 1) {
    const row = Math.floor(Y / 4),
      isMortar = Y % 4 === 3 || (X + (row & 1) * 5) % 10 === 0;
    return isMortar ? [70, 62, 52] : mix([132, 118, 98], [96, 86, 72], (py - cy) / ry);
  }
  return null;
}
/** Paints one tile of Saltreach Gym (see above), pixel by pixel through set(X, Y, rgb). */
function paintSaltGym(map, set, tx, ty, tile) {
  const pool = map.poolTiles?.get(`${tx},${ty}`),
    area = pool && map.pools[pool].area,
    isFace = !!pool && (tile === 'x' || tile === '=') && ty < area[1] + 2;
  const hexToRgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
  const isRimFloor = (x, y) => {
    const here = map.at(x, y);
    return (here === '_' || here === 'D') && !map.poolTiles.has(`${x},${y}`);
  };
  const isPier = (x, y) =>
    (map.piers || []).some(([left, top, width, height]) => x >= left && x < left + width && y >= top && y < top + height);
  const climbsNorthSouth = () => {
    const flightLength = (dx, dy) => {
        let length = 1;
        for (const sign of [-1, 1]) for (let k = 1; map.at(tx + dx * sign * k, ty + dy * sign * k) === '=' && k < 9; k++) length++;
        return length;
      },
      northSouth = flightLength(0, 1),
      eastWest = flightLength(1, 0); // (a flight climbs the way it runs longest; a square one from the side it opens onto)
    return northSouth !== eastWest ? northSouth > eastWest : !(isRimFloor(tx - 1, ty) || isRimFloor(tx + 1, ty));
  };
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const X = tx * T + x,
        Y = ty * T + y;
      let color;
      const flagstone = () => {
        // pale flagstones: staggered stones, each its own tone, grout, cracks and wet stains
        const row = Math.floor(Y / 16),
          stoneX = Math.floor((X + (row & 1) * 8) / 16),
          inStoneX = (X + (row & 1) * 8) % 16,
          inStoneY = Y % 16,
          tone = hash(stoneX, row, 3101);
        let stoneColor = inStoneX === 0 || inStoneY === 0 ? [168, 150, 122] : mix([206, 190, 160], [222, 208, 180], tone);
        if (inStoneX === 1 || inStoneY === 1) stoneColor = mix(stoneColor, [236, 226, 204], 0.5);
        if (Math.abs(smooth(X, Y * 1.3, 9, 3102) - 0.5) < 0.012 && hash(stoneX, row, 3103) < 0.5) stoneColor = [160, 142, 116]; // a crack
        const wetness = smooth(X, Y, 14, 3104);
        if (wetness > 0.72) stoneColor = mix(stoneColor, [150, 160, 160], Math.min(0.45, (wetness - 0.72) * 3)); // a damp patch
        return stoneColor;
      };
      if (tile === 'W') {
        // the walls: grey-brown stone bricks, moss in the joints, the cap lighter at the top, darker toward the floor
        const row = Math.floor(Y / 7),
          brickX = (X + (row & 1) * 9) % 18,
          isMortar = Y % 7 === 6 || brickX === 0,
          tone = hash(Math.floor((X + (row & 1) * 9) / 18), row, 3105);
        color = isMortar ? [92, 82, 68] : mix([132, 120, 100], [158, 146, 124], tone);
        if (!isMortar && Y % 7 === 0) color = mix(color, [186, 176, 154], 0.5);
        if (isMortar && smooth(X, Y, 8, 3106) > 0.68) color = [92, 112, 62]; // moss
        const tileBelow = map.at(tx, ty + 1);
        if (tileBelow !== 'W') {
          if (y >= 12) color = mix(color, [40, 34, 28], 0.25 + (y - 12) * 0.12);
          if (y === 11) color = [184, 172, 148];
        } // the skirting
        if (map.at(tx, ty - 1) !== 'W' && ty > 0 && y < 3) color = y === 0 ? [70, 62, 52] : [196, 186, 164]; // a wall's top edge (the pillars)
        if (tileBelow !== 'W' && tileBelow != null && (tx * 7 + ty * 3) % 11 === 0 && Math.hypot(x - 8, y - 4) < 3.2)
          color = Math.hypot(x - 8, y - 4) < 1.8 ? [255, 232, 150] : [60, 52, 44]; // a lamp
      } else if ((tile === 'V' || (tile === 'x' && !isFace)) && pool && saltWellPx(map, X, Y)) {
        color = saltWellPx(map, X, Y); // the round well
      } else if (isFace) {
        // a basin's north face: brick courses going down into the basin, wet and darker low down
        const depth = Y - area[1] * T,
          row = Math.floor(depth / 6),
          brickX = (X + (row & 1) * 7) % 14,
          isMortar = depth % 6 === 5 || brickX === 0;
        color = isMortar ? [70, 62, 52] : mix([118, 106, 88], [138, 126, 106], hash(Math.floor((X + (row & 1) * 7) / 14), row, 3109));
        color = mix(color, [40, 44, 46], Math.min(0.55, (depth / (2 * T)) * 0.6));
        if (depth > 2 * T - 8 && smooth(X, Y, 5, 3110) > 0.5) color = mix(color, [62, 120, 96], 0.45); // algae at the foot
        if (tile === '=') {
          const stepY = Y % 6;
          color = stepY === 5 ? [96, 88, 74] : stepY === 0 ? [222, 210, 186] : mix([188, 176, 150], [170, 158, 134], depth / (2 * T));
          if (x < 2 || x > T - 3) color = [110, 100, 84];
        } // stairs down the face
      } else if (tile === 'V' || tile === '&' || pool) {
        // a basin's floor (dark wet bricks, puddles) or a walkway (a raised spine of lighter stone)
        const isWalk = tile === '&',
          row = Math.floor(Y / 6),
          brickX = (X + (row & 1) * 6) % 12,
          isMortar = Y % 6 === 5 || brickX === 0;
        color = isWalk
          ? isMortar
            ? [112, 108, 98]
            : mix([150, 146, 132], [166, 160, 146], hash(Math.floor((X + (row & 1) * 6) / 12), row, 3111))
          : isMortar
            ? [44, 52, 56]
            : mix([66, 78, 82], [80, 92, 96], hash(Math.floor((X + (row & 1) * 6) / 12), row, 3112));
        const puddle = smooth(X, Y, 13, isWalk ? 3113 : 3114) * 0.7 + smooth(X, Y, 5, 3121) * 0.3;
        if (puddle > (isWalk ? 0.76 : 0.7))
          color =
            puddle > (isWalk ? 0.785 : 0.725) ? mix([84, 190, 182], [128, 220, 210], Math.min(1, (puddle - 0.725) * 5)) : [52, 128, 126]; // turquoise puddles
        if (!isWalk && hash(X >> 1, Y >> 1, 3115) < 0.01) color = [170, 220, 220];
        if (isWalk) {
          const isBasinAt = (dx, dy) => {
            const beside = map.at(tx + dx, ty + dy);
            return beside === 'V' || beside === 'x';
          };
          if ((isBasinAt(-1, 0) && x < 2) || (isBasinAt(1, 0) && x > T - 3) || (isBasinAt(0, 1) && y > T - 3)) color = [96, 92, 82];
          if ((isBasinAt(-1, 0) && x === 2) || (isBasinAt(0, -1) && y < 1)) color = [196, 190, 174];
        } // the spine's lip
        else {
          const isNearWalk = (map.at(tx - 1, ty) === '&' && x < 5) || (map.at(tx, ty - 1) === '&' && y < 4);
          if (isNearWalk) color = mix(color, [20, 26, 30], 0.45);
        } // the walkway's shadow on the floor
        if (!isWalk && ty < area[1] + 4) color = mix(color, [18, 22, 26], 0.4 - (ty - area[1] - 2 + y / T) * 0.13); // shade under the north face
        if (tile === '=') {
          const isWood = pool === 'green',
            isVertical = climbsNorthSouth(),
            along = isVertical ? Y % 6 : X % 6;
          color = isWood
            ? along === 5
              ? [58, 36, 20]
              : along === 0
                ? [176, 126, 76]
                : mix([140, 96, 54], [160, 112, 66], hash(X >> 3, Y >> 2, 3116))
            : along === 5
              ? [110, 100, 84]
              : along === 0
                ? [226, 216, 192]
                : [194, 182, 156];
          if (isVertical ? x < 2 || x > T - 3 : y < 2 || y > T - 3) color = isWood ? [70, 44, 24] : [124, 112, 94];
        }
        if (isWalk && map.crateAt.has(`${tx},${ty}`)) {
          const distance = Math.hypot(x - 7.5, y - 7.5);
          if (distance > 2.6 && distance < 4.4) color = distance < 3.4 ? [70, 72, 78] : [40, 42, 48];
          else if (Math.abs(x - 7.5) < 0.8 && y > 10 && y < 15) color = [150, 110, 64];
        } // a mooring ring, its rope
      } else if (tile === 'x') {
        // a raised column's face: big stone blocks, lit at the lip, dark at the foot
        const row = Math.floor(Y / 8),
          blockX = (X + (row & 1) * 10) % 20,
          isMortar = Y % 8 === 7 || blockX === 0;
        color = isMortar ? [96, 86, 70] : mix([158, 144, 118], [176, 162, 136], hash(Math.floor((X + (row & 1) * 10) / 20), row, 3117));
        if (map.at(tx, ty - 1) !== 'x' && y < 2) color = [214, 202, 178];
        if (map.at(tx, ty + 1) !== 'x' && y > T - 4) color = mix(color, [40, 34, 28], 0.5);
      } else if (tile === '=') {
        // stone stairs up from the columns: treads lit, risers dark, cheek walls
        const isVertical = climbsNorthSouth(),
          along = isVertical ? Y % 6 : X % 6;
        color = along === 5 ? [120, 108, 90] : along === 0 ? [232, 222, 200] : [204, 192, 166];
        if (isVertical ? x < 2 || x > T - 3 : y < 2 || y > T - 3) color = [136, 124, 104];
      } else {
        // the floor ('_', 'D'): flagstones or a wooden pier; coping in the basin's colour along a basin's edge
        color = isPier(tx, ty)
          ? X % 6 === 5
            ? [70, 46, 26]
            : mix([150, 104, 60], [174, 126, 78], hash(X >> 3, Y >> 4, 3118))
          : flagstone();
        if (isPier(tx, ty) && Y % 16 === 0 && X % 6 !== 5) color = [110, 76, 44];
        for (const [dx, dy] of [
          [0, 1],
          [1, 0],
          [-1, 0],
          [0, -1],
        ]) {
          const basin = map.poolTiles.get(`${tx + dx},${ty + dy}`);
          if (!basin || map.at(tx + dx, ty + dy) === '=') continue;
          const edgeDistance = dy > 0 ? T - 1 - y : dy < 0 ? y : dx > 0 ? T - 1 - x : x;
          if (edgeDistance > 5) continue;
          const coping = hexToRgb(map.pools[basin].color);
          color =
            edgeDistance === 0
              ? mix(coping, [0, 0, 0], 0.55)
              : edgeDistance === 5
                ? mix(coping, [0, 0, 0], 0.35)
                : edgeDistance === 4
                  ? mix(coping, [255, 255, 255], 0.35)
                  : (dx ? Y : X) % 12 === 0
                    ? mix(coping, [0, 0, 0], 0.3)
                    : coping;
        }
        if (map.at(tx, ty - 1) === 'W' && y < 5) color = mix(color, [40, 32, 24], 0.4 - y * 0.08); // the wall's shadow
        if (tile === 'D') {
          color = y < 3 ? [200, 186, 160] : y % 4 === 3 ? [110, 98, 80] : mix([196, 182, 156], [150, 138, 116], y / T);
          if (x < 1 || x > T - 2) color = [120, 108, 90];
        } // steps down out of the hall
        if (isRimFloor(tx, ty) && !isPier(tx, ty) && hash(tx, ty, 3119) < 0.025 && map.at(tx, ty - 1) === 'W') {
          const distance = Math.hypot(x - 8, y - 8);
          if (distance < 5.5) color = distance < 1.5 ? [70, 46, 26] : Math.sin(distance * 2.6) > 0 ? [168, 122, 70] : [118, 82, 46];
        } // a coil of rope by the wall
        if (
          isRimFloor(tx, ty) &&
          !isPier(tx, ty) &&
          hash(tx, ty, 3120) < 0.03 &&
          (map.at(tx - 1, ty) === 'W' || map.at(tx + 1, ty) === 'W')
        ) {
          const distance = Math.hypot(x - 8, y - 9);
          if (distance < 4.2) color = distance < 2.6 ? [96, 62, 34] : [52, 34, 20];
          else if (distance < 5.5 && y > 9) color = mix(color, [40, 30, 20], 0.4);
        } // a bollard
      }
      set(X, Y, color);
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
/** Thornwick Gym's layout, worked out once per map (its sets hold "x,y" tile keys). Above (info.up: the map has stones or
 * switches): bridge (the deck's '&' tiles and the '=' stairs joined to it), parapet (the 'x' tiles round them), plat (the
 * leader's platform: the '_' tiles joined to the leader), axis (the deck as one straight span between its end columns: ax, ay,
 * bx, by, the unit vector ux, uy and its length L, in px), bb and pb (the bridge's and the platform's bounds in tiles), swirl
 * (each '%' tile: its vortex's middle in px, or 'chute' for a long group). Below: piles, pileList, mounds, ladders, lanterns
 * and lights ([x, y, radius, rgb, strength]). */
function sandGymInfo(map) {
  if (SANDGYM.has(map)) return SANDGYM.get(map);
  const tileAt = (x, y) => map.at(x, y),
    DIRECTIONS = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ],
    info = { up: !!(map.stones || map.switches) };
  if (info.up) {
    info.bridge = new Set();
    const bridgeStack = [];
    for (let y = 0; y < map.h; y++)
      for (let x = 0; x < map.w; x++)
        if (tileAt(x, y) === '&') {
          info.bridge.add(`${x},${y}`);
          bridgeStack.push([x, y]);
        }
    while (bridgeStack.length) {
      const [x, y] = bridgeStack.pop();
      for (const [dx, dy] of DIRECTIONS) {
        const key = `${x + dx},${y + dy}`;
        if (!info.bridge.has(key) && tileAt(x + dx, y + dy) === '=') {
          info.bridge.add(key);
          bridgeStack.push([x + dx, y + dy]);
        }
      }
    } // (the deck and the stairs up to it)
    info.parapet = new Set();
    for (const key of info.bridge) {
      const [x, y] = key.split(',').map(Number);
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) if (tileAt(x + dx, y + dy) === 'x') info.parapet.add(`${x + dx},${y + dy}`);
    }
    const leader = (map.npcs || []).find((npc) => /^leader_/.test(npc.id));
    info.plat = new Set();
    if (leader) {
      const platformStack = [[leader.x, leader.y]];
      info.plat.add(`${leader.x},${leader.y}`);
      while (platformStack.length) {
        const [x, y] = platformStack.pop();
        for (const [dx, dy] of DIRECTIONS) {
          const key = `${x + dx},${y + dy}`;
          if (!info.plat.has(key) && tileAt(x + dx, y + dy) === '_') {
            info.plat.add(key);
            platformStack.push([x + dx, y + dy]);
          }
        }
      }
    }
    // the bridge drawn as Gemini's: a straight span from its foot to the platform, whatever the stair-stepped tiles under it
    const deck = [...info.bridge].filter((key) => tileAt(...key.split(',').map(Number)) === '&').map((key) => key.split(',').map(Number));
    if (deck.length) {
      const x0 = Math.min(...deck.map((cell) => cell[0])),
        x1 = Math.max(...deck.map((cell) => cell[0])),
        deckEnd = (column, offset) => {
          const inColumn = deck.filter((cell) => cell[0] === column);
          return [(column + 0.5 + offset) * T, (inColumn.reduce((sum, cell) => sum + cell[1], 0) / inColumn.length + 0.5) * T];
        };
      const [ax, ay] = deckEnd(x0, 0.5),
        [bx, by] = deckEnd(x1, 0.5),
        length = Math.hypot(bx - ax, by - ay);
      info.axis = { ax, ay, bx, by, ux: (bx - ax) / length, uy: (by - ay) / length, L: length };
    }
    const bridgeCells = [...info.bridge, ...info.parapet].map((key) => key.split(',').map(Number));
    info.bb = [
      Math.min(...bridgeCells.map((cell) => cell[0])) - 1,
      Math.min(...bridgeCells.map((cell) => cell[1])) - 1,
      Math.max(...bridgeCells.map((cell) => cell[0])) + 1,
      Math.max(...bridgeCells.map((cell) => cell[1])) + 2,
    ];
    const platformCells = [...info.plat].map((key) => key.split(',').map(Number));
    info.pb = platformCells.length
      ? [
          Math.min(...platformCells.map((cell) => cell[0])),
          Math.min(...platformCells.map((cell) => cell[1])),
          Math.max(...platformCells.map((cell) => cell[0])),
          Math.max(...platformCells.map((cell) => cell[1])),
        ]
      : null;
    // the swirls: small groups are vortices in the sand, long ones the breaks in the ring
    info.swirl = new Map();
    const seen = new Set();
    for (let y = 0; y < map.h; y++)
      for (let x = 0; x < map.w; x++) {
        if (tileAt(x, y) !== '%' || seen.has(`${x},${y}`)) continue;
        const group = [],
          swirlStack = [[x, y]];
        seen.add(`${x},${y}`);
        while (swirlStack.length) {
          const [cellX, cellY] = swirlStack.pop();
          group.push([cellX, cellY]);
          for (const [dx, dy] of DIRECTIONS) {
            const key = `${cellX + dx},${cellY + dy}`;
            if (!seen.has(key) && tileAt(cellX + dx, cellY + dy) === '%') {
              seen.add(key);
              swirlStack.push([cellX + dx, cellY + dy]);
            }
          }
        }
        const kind = group.length <= 4 ? 'vortex' : 'chute',
          cx = ((Math.min(...group.map((cell) => cell[0])) + Math.max(...group.map((cell) => cell[0])) + 1) / 2) * T,
          cy = ((Math.min(...group.map((cell) => cell[1])) + Math.max(...group.map((cell) => cell[1])) + 1) / 2) * T;
        for (const [cellX, cellY] of group) info.swirl.set(`${cellX},${cellY}`, kind === 'vortex' ? [cx, cy] : kind);
      }
  } else {
    info.piles = new Set((map.sandPiles || []).map((pile) => `${pile.x},${pile.y}`));
    info.pileList = (map.sandPiles || []).map((pile) => [pile.x * T + 8, pile.y * T + 9]);
    info.mounds = (map.warps || []).filter((warp) => warp.mound);
    info.ladders = (map.warps || []).filter((warp) => warp.ladder);
    const isFloor = (x, y) => '_='.includes(tileAt(x, y));
    // lanterns on the rock faces (a face tile with floor right below it), spaced out; the lights: lanterns and the sand piles
    info.lanterns = [];
    for (let y = 1; y < map.h - 1; y++)
      for (let x = 1; x < map.w - 1; x++)
        if (
          tileAt(x, y) === 'W' &&
          isFloor(x, y + 1) &&
          tileAt(x, y - 1) === 'W' &&
          hash(x, y, 4401) < 0.3 &&
          !info.lanterns.some(([lanternX, lanternY]) => Math.abs(lanternX - x) + Math.abs(lanternY - y) < 7) &&
          !info.ladders.some((warp) => warp.x === x)
        )
          info.lanterns.push([x, y]);
    info.lights = [
      ...info.lanterns.map(([x, y]) => [x * T + 8, y * T + 6, 78, [255, 176, 90], 0.9]),
      ...(map.sandPiles || [])
        .filter((pile, i, piles) => piles.findIndex((other) => Math.abs(other.x - pile.x) + Math.abs(other.y - pile.y) < 3) === i)
        .map((pile) => [pile.x * T + 8, pile.y * T + 8, 46, [255, 214, 130], 0.45]),
    ];
  }
  SANDGYM.set(map, info);
  return info;
}
const ellipseDistanceSq = ([cx, cy, rx, ry], px, py) => (px / T - cx) ** 2 / rx ** 2 + (py / T - cy) ** 2 / ry ** 2;
// Emberfall Gym, the Gemini replica (Gym 5): Ashby's forge hall. Warm brick floor, low brick walls (a lit top and a short face toward
// the south), lava with a dark red crust and a glow on the floor round it, plank bridges over the lava, stone stairs elsewhere, the
// hall's dark brick back wall; vents are iron grates in a stone frame (their flames drawn each frame by ow.js)
const EMBERFALL_GYM = {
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
const IRONVALE_GYM = {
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
/** Paints one tile of Ironvale Gym (see IRONVALE_GYM), pixel by pixel through set(X, Y, rgb). */
function paintFactoryGym(map, set, tx, ty, tile) {
  const tileAt = (x, y) => map.at(x, y),
    isSolid = (x, y) => x < 0 || y < 0 || x >= map.w || y >= map.h || tileAt(x, y) === 'W';
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const X = tx * T + x,
        Y = ty * T + y;
      let color;
      if (tile === 'W') {
        // brick: a face (about 1.5 tiles) above open floor, else the wall's dark top
        let wallBelow = 0;
        while (wallBelow < 26 && isSolid(Math.floor(X / T), Math.floor((Y + wallBelow + 1) / T))) wallBelow++;
        const isFace = wallBelow < 25 && Y + wallBelow + 1 < map.h * T && !isSolid(Math.floor(X / T), Math.floor((Y + wallBelow + 1) / T));
        if (isFace) {
          const row = Math.floor(Y / 5),
            brickX = X + (row & 1) * 6;
          color =
            wallBelow === 0
              ? [16, 10, 10]
              : Y % 5 === 4 || brickX % 12 === 0
                ? IRONVALE_GYM.brick[0]
                : hash(Math.floor(brickX / 12), row, 1760) < 0.3
                  ? IRONVALE_GYM.brick[1]
                  : hash(Math.floor(brickX / 12), row, 1761) < 0.85
                    ? IRONVALE_GYM.brick[2]
                    : IRONVALE_GYM.brick[3];
          if (wallBelow > 20) color = mix(color, [10, 6, 6], 0.4); // the lip
          const isLamp = tx % 6 === 2 && (wallBelow === 12 || wallBelow === 13) && x >= 6 && x <= 9;
          if (isLamp) color = [255, 210, 120];
          else if (tx % 6 === 2 && wallBelow >= 8 && wallBelow <= 17 && x >= 3 && x <= 12)
            color = mix(color, [255, 190, 100], 0.3 * (1 - Math.hypot(x - 7.5, wallBelow - 12.5) / 7));
        } else color = (X + Y) % 11 === 0 ? [30, 20, 20] : [22, 14, 14];
      } else if (tile === 'V' || tile === '&') {
        // a drop: dark, girders glinting far below
        color = (Y % 24 === 12 || X % 32 === 5) && hash(X >> 4, Y >> 4, 1762) < 0.6 ? [34, 30, 30] : [8, 6, 8];
        const isTop = ty === 0 || tileAt(tx, ty - 1) !== tile;
        if (isTop && y < 5) color = mix(IRONVALE_GYM.con[0], [8, 6, 8], y / 5);
      } else if (tile === 'x') {
        // a steel railing (posts and a lit top rail) over the floor, or the dock deck's edge
        color =
          y < 2
            ? IRONVALE_GYM.steel[3]
            : y < 4
              ? IRONVALE_GYM.steel[1]
              : x % 8 === 0
                ? IRONVALE_GYM.steel[2]
                : y > T - 3
                  ? IRONVALE_GYM.steel[0]
                  : mix(IRONVALE_GYM.con[1], [10, 8, 8], 0.55);
      } else if (tile === '=') {
        // steel grating: the catwalk and the stairs
        const isStair = tileAt(tx, ty - 1) === 'x' || tileAt(tx, ty + 1) === 'x' || ty === 12;
        color = isStair
          ? y % 4 === 3
            ? IRONVALE_GYM.steel[0]
            : y % 4 === 0
              ? IRONVALE_GYM.steel[3]
              : IRONVALE_GYM.steel[2]
          : x % 4 === 0 || y % 4 === 0
            ? IRONVALE_GYM.steel[0]
            : (x + y) % 8 === 2
              ? IRONVALE_GYM.steel[3]
              : IRONVALE_GYM.steel[2];
        if (!isStair && tileAt(tx, ty - 1) !== '=' && y === 0) color = IRONVALE_GYM.steel[0];
      } else {
        // concrete, worn and stained; a grating walkway along the rooms' middles
        const noise = smooth(X, Y, 10, 1763) * 0.7 + smooth(X, Y, 3, 1764) * 0.3,
          speck = hash(X, Y, 1765);
        color =
          speck < 0.03 ? IRONVALE_GYM.con[0] : noise < 0.35 ? IRONVALE_GYM.con[1] : noise < 0.7 ? IRONVALE_GYM.con[2] : IRONVALE_GYM.con[3];
        if (smooth(X, Y, 14, 1766) > 0.72) color = mix(color, [60, 46, 34], 0.35); // oil stains
        {
          const dx = (X + 0.5) / T - 25.5,
            dy = ((Y + 0.5) / T - 3.9) * 1.5,
            distance = Math.hypot(dx, dy);
          if (ty <= 5 && distance < 3.4)
            color =
              distance > 3.1
                ? IRONVALE_GYM.steel[0]
                : distance > 2.8
                  ? IRONVALE_GYM.steel[3]
                  : distance < 1.1
                    ? distance > 0.9
                      ? IRONVALE_GYM.steel[1]
                      : IRONVALE_GYM.steel[3]
                    : Math.round(Math.atan2(dy, dx) * 6) % 2
                      ? IRONVALE_GYM.steel[2]
                      : mix(IRONVALE_GYM.steel[2], IRONVALE_GYM.steel[1], 0.4);
        } // (Vale's round steel platform, as Gemini's)
        if (x === 0 && hash(tx, ty, 1767) < 0.5) color = mix(color, IRONVALE_GYM.con[0], 0.5);
        if (y === 0 && hash(ty, tx, 1768) < 0.5) color = mix(color, IRONVALE_GYM.con[0], 0.5); // slab joints
        if (
          [
            [0, -1],
            [0, -2],
          ].some(([dx, dy]) => isSolid(tx + dx, ty + dy)) &&
          y < 5 &&
          isSolid(tx, ty - 1)
        )
          color = mix(color, [14, 10, 10], 0.45 * (1 - y / 5)); // the walls' shadow
      }
      set(X, Y, color);
    }
}
// the healing house, the store and your home (map.room), replicas of Gemini's approved rooms (Sondre 2026-11-30): their floors and
// back walls with what hangs on them; the furniture is furnSprite(kind + '_' + room)
const ROOM_PALETTE = {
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
/** Paints one wall ('W') or floor ('_', 'D') tile of a room (map.room, see ROOM_PALETTE): the back wall's beam, plaster or
 * boards and what hangs on it; the floor's planks, tiles or flagstones; a house's wooden frame round the room. */
function paintRoom(map, set, tx, ty, tile) {
  const room = map.room,
    widthPx = map.w * T,
    heightPx = map.h * T,
    HSE = ['house', 'wren', 'post', 'big', 'stilt', 'lantern', 'sailor', 'bike', 'mill', 'tower'].includes(room),
    frameColors =
      room === 'tower'
        ? [
            [24, 28, 34],
            [46, 52, 60],
            [70, 78, 88],
          ]
        : room === 'mill'
          ? [
              [50, 32, 18],
              [84, 56, 32],
              [110, 76, 44],
            ]
          : room === 'stilt'
            ? [
                [44, 44, 40],
                [74, 74, 66],
                [104, 102, 92],
              ]
            : room === 'lantern'
              ? [
                  [26, 16, 10],
                  [50, 32, 18],
                  [74, 50, 28],
                ]
              : ROOM_PALETTE.beam; // (HSE: the houses, Gemini's town house template and its kin)
  const mat = HSE && (map.objects || []).find((object) => object.kind === 'mat'),
    exitWarp = mat && (map.warps || []).find((warp) => warp.y >= map.h - 2 && warp.x >= mat.x && warp.x < mat.x + (mat.w || 1)),
    gapX = exitWarp ? exitWarp.x * T + T / 2 : (map.gapX ?? (mat ? mat.x * T + (mat.w * T) / 2 + (room === 'big' ? 0 : 8) : -99)); // (the doorway's gap in the frame: over the tile that leads out, the mat centred on it; round 4)
  // the Lantern House's lanterns along its back wall: [x, y, isPaper] in px (paper ones round, the others boxes)
  const LAMPS =
    room === 'lantern'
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
      let color;
      if (tile === 'W') {
        // the back wall (rows 0-1): a beam along the top, plaster (or brick), a wainscot or skirting, its decorations
        if (Y < 4) color = Y === 3 ? ROOM_PALETTE.beam[0] : Y === 0 ? ROOM_PALETTE.beam[2] : ROOM_PALETTE.beam[1];
        else if (room === 'home')
          color =
            Y < 18
              ? (X + (Y >> 2)) % 23 === 0
                ? ROOM_PALETTE.cream[1]
                : ROOM_PALETTE.cream[2]
              : Y === 18
                ? ROOM_PALETTE.beam[2]
                : Y === 31
                  ? ROOM_PALETTE.beam[0]
                  : X % 12 === 0
                    ? ROOM_PALETTE.warm[0]
                    : X % 12 === 1
                      ? ROOM_PALETTE.warm[3]
                      : ROOM_PALETTE.warm[2];
        else if (room === 'store' && X >= 76) {
          const row = Math.floor(Y / 4),
            brickX = X + (row & 1) * 4;
          color =
            Y % 4 === 3 || brickX % 8 === 0
              ? ROOM_PALETTE.brick[0]
              : hash(brickX >> 3, row, 1770) < 0.4
                ? ROOM_PALETTE.brick[1]
                : ROOM_PALETTE.brick[2];
        } else
          color =
            Y >= 27
              ? Y === 27
                ? ROOM_PALETTE.beam[2]
                : ROOM_PALETTE.beam[1]
              : X % 8 === 0
                ? ROOM_PALETTE.cream[1]
                : ROOM_PALETTE.cream[2];
        if (room === 'store' && X < 76 && Y > 18 && Y < 27 && hash(X >> 2, Y >> 2, 1771) < 0.35) {
          const row = Math.floor(Y / 4),
            brickX = X + (row & 1) * 4;
          color = Y % 4 === 3 || brickX % 8 === 0 ? ROOM_PALETTE.brick[0] : ROOM_PALETTE.brick[2];
        } // (bricks showing through the plaster)
        // a framed rectangle on the wall at (x0, y0) in px; fill is a colour or (u, v) => colour, u and v inside the box
        const box = (x0, y0, w, h, fill, frame = ROOM_PALETTE.beam[0]) => {
          if (X >= x0 && X < x0 + w && Y >= y0 && Y < y0 + h)
            color =
              X === x0 || X === x0 + w - 1 || Y === y0 || Y === y0 + h - 1
                ? frame
                : typeof fill === 'function'
                  ? fill(X - x0, Y - y0)
                  : fill;
        };
        // a framed picture: sky over land, in one of three sets of colours
        const pic = (x0, y0, w, h, variant) =>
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
                  ][variant % 3]
                : [
                    [200, 220, 236],
                    [240, 214, 150],
                    [226, 236, 210],
                  ][variant % 3],
            [150, 110, 50],
          );
        if (room === 'healing') {
          for (const herbX of [6, 14, 22, 30, 170, 180, 190, 200])
            if (X >= herbX - 3 && X <= herbX + 3 && Y >= 4 && Y < 18) {
              const isLeaf = Y > 7 && Math.abs(X - herbX) <= (Y < 14 ? 3 : 2) && hash(X, Y, 1772) < 0.75;
              if (Y <= 7 && X === herbX) color = ROOM_PALETTE.beam[0];
              else if (isLeaf)
                color = herbX === 22 || herbX === 190 ? [150, 110, 170] : hash(X, Y, 1773) < 0.5 ? [86, 120, 60] : [120, 156, 80];
            } // herbs drying from the beam
          pic(66, 6, 10, 9, 0);
          pic(78, 6, 10, 9, 1);
          pic(66, 17, 10, 8, 2);
          pic(78, 17, 10, 8, 0);
          pic(92, 8, 10, 10, 1); // framed pressed leaves
          if (Math.hypot(X - 150, Y - 12) < 5.5)
            color =
              Math.hypot(X - 150, Y - 12) > 4.5
                ? ROOM_PALETTE.beam[0]
                : (X === 150 && Y < 12 && Y > 8) || (Y === 12 && X > 150 && X < 153)
                  ? ROOM_PALETTE.beam[0]
                  : [246, 240, 222]; // a round clock
          box(160, 5, 9, 20, (u, v) =>
            v < 8
              ? Math.hypot(u - 4, v - 4) < 3
                ? [246, 240, 222]
                : ROOM_PALETTE.beam[2]
              : u === 4 && v < 16
                ? [200, 170, 80]
                : ROOM_PALETTE.beam[1],
          ); // a pendulum clock
          // two glass medicine cabinets against the wall: jars and bottles on three shelves behind the nurse (they were household bookcases:
          // the blind judges, 2026-12-06), and a band in the town's own colour along the wainscot, so no two Centers are the same room
          const townColor = toneRGB(TOWN_TONE[map.id.split('_')[0]] || 'teal', 2);
          if (Y === 25 || Y === 26) color = Y === 25 ? townColor : townColor.map((channel) => Math.round(channel * 0.78));
          for (const cabinetX of [50, 98])
            box(
              cabinetX,
              8,
              24,
              24,
              (u, v) => {
                if (u === 1 || u === 22 || v === 1 || v === 22) return [236, 240, 244];
                if (u === 11 || u === 12) return [206, 214, 222];
                if (v % 7 === 1) return [150, 176, 186];
                const cellY = (v - 2) % 7,
                  cellX = (u - 2) % 5,
                  jar = Math.floor((u - 2) / 5) + Math.floor((v - 2) / 7) * 2;
                if (cellY >= 2 && cellX >= 1 && cellX <= 3 && !(cellY === 2 && cellX !== 2))
                  return cellY === 2
                    ? [250, 250, 250]
                    : [
                        [240, 244, 246],
                        [120, 180, 140],
                        [110, 160, 210],
                        [226, 186, 110],
                        [200, 130, 150],
                      ][jar % 5];
                return (u + v) % 9 === 0 ? [214, 238, 240] : [182, 216, 222];
              },
              [120, 132, 146],
            );
        } else if (room === 'store') {
          box(16, 6, 18, 20, (u, v) => (u === 8 || u === 9 || v === 9 ? ROOM_PALETTE.beam[1] : v < 9 ? [200, 226, 240] : [170, 206, 230])); // the window
          pic(38, 8, 10, 9, 1);
          pic(50, 12, 8, 8, 0);
          if (Y >= 4 && Y < 20 && X >= 60 && X < 76) {
            const bunch = Math.floor((X - 60) / 5),
              bunchX = 62 + bunch * 5;
            if (X === bunchX && Y < 8) color = ROOM_PALETTE.beam[0];
            else if (Y >= 8 && Math.abs(X - bunchX) <= 2 - (Y > 16 ? 1 : 0))
              color = [
                [200, 60, 40],
                [236, 228, 200],
                [120, 160, 70],
              ][bunch % 3];
          } // peppers, garlic and herbs hanging
        } else if (room === 'home') {
          if (Math.hypot(X - 128, Y - 10) < 6.5)
            color =
              Math.hypot(X - 128, Y - 10) > 5.4
                ? ROOM_PALETTE.beam[1]
                : (X === 128 && Y < 10 && Y > 5) || (Y === 10 && X > 128 && X < 132)
                  ? ROOM_PALETTE.beam[0]
                  : [246, 240, 222]; // the clock (right of the pictures, clear of the TV)
          pic(92, 5, 11, 10, 2);
          pic(106, 8, 9, 8, 1);
        }
        if (room === 'lab') {
          // Alden's lab: pale blue striped paper under a dark blue rail, a blue skirting; a window and a clock in the middle
          color =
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
            color =
              Math.hypot(X - 104, Y - 16) > 4.5
                ? [120, 84, 50]
                : (X === 104 && Y < 16 && Y > 12) || (Y === 16 && X > 104 && X < 107)
                  ? [40, 30, 24]
                  : [246, 240, 222]; // the clock
        }
        if (HSE) {
          // a house: a dark top beam, cream plaster (the post girl's: pale blue stripes), a wooden skirting; clock and pictures
          color =
            Y < 3
              ? Y === 0
                ? ROOM_PALETTE.beam[0]
                : ROOM_PALETTE.beam[1]
              : Y >= 27
                ? Y === 27
                  ? ROOM_PALETTE.beam[2]
                  : Y === 31
                    ? ROOM_PALETTE.beam[0]
                    : ROOM_PALETTE.beam[1]
                : room === 'post'
                  ? X % 6 < 2
                    ? [168, 196, 206]
                    : X % 6 === 2
                      ? [214, 230, 234]
                      : [196, 218, 224]
                  : (X + Y) % 29 === 0
                    ? ROOM_PALETTE.cream[1]
                    : ROOM_PALETTE.cream[2];
          // (rooms with a name get a room of their own: the Bell Tower's wall is stone, the Bath House's is tiled to the waist, the Ice Studio's is frosted. The blind judges, 2026-12-06)
          if (map.roomFloor === 'stone' && Y >= 3 && Y < 27) {
            const row = Math.floor((Y - 3) / 6),
              stoneX = X + (row & 1) * 7;
            color =
              (Y - 3) % 6 === 5 || stoneX % 14 === 0
                ? [92, 88, 84]
                : hash(Math.floor(stoneX / 14), row, 1814) < 0.4
                  ? [150, 146, 138]
                  : [166, 162, 152];
          }
          if (map.roomFloor === 'tile' && Y >= 15 && Y < 27)
            color = Y === 15 ? [120, 160, 180] : (Y - 15) % 6 === 0 || X % 6 === 0 ? [168, 196, 208] : [222, 238, 244];
          if (map.roomFloor === 'frost' && Y >= 3 && Y < 27) color = mix(color, [206, 228, 244], 0.5);
          const clock = (cx, cy) => {
            const distance = Math.hypot(X - cx, Y - cy);
            if (distance < 5.5)
              color =
                distance > 4.5
                  ? ROOM_PALETTE.beam[0]
                  : (X === cx && Y < cy && Y > cy - 4) || (Y === cy && X > cx && X < cx + 3)
                    ? [40, 30, 24]
                    : [246, 240, 222];
          };
          const art = (x0, y0, w, h, variant) =>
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
                ][variant % 3][v > h / 2 ? 1 : 0],
              [130, 90, 44],
            );
          if (room === 'big') {
            color =
              Y < 3
                ? color
                : Y >= 27
                  ? color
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
          else if (room === 'stilt') {
            color =
              Y < 3
                ? Y === 0
                  ? frameColors[0]
                  : frameColors[1]
                : Y >= 27
                  ? Y === 27
                    ? frameColors[2]
                    : Y === 31
                      ? frameColors[0]
                      : frameColors[1]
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
            if (Y === 8 && X >= 104 && X < 128) color = frameColors[0];
            for (const herbX of [107, 113, 119, 125])
              if (Y > 8 && Y < 22 && Math.abs(X - herbX) <= (Y < 12 ? 0 : Y < 19 ? 2 : 1) && (Y < 12 || hash(X, Y, 1797) < 0.8))
                color = Y < 12 ? frameColors[0] : hash(X, Y, 1798) < 0.5 ? [90, 110, 60] : [120, 136, 76];
          } // dried herbs on a rack
          else if (room === 'lantern') {
            color =
              Y < 3
                ? Y === 0
                  ? frameColors[0]
                  : frameColors[1]
                : Y >= 27
                  ? Y === 27
                    ? frameColors[2]
                    : Y === 31
                      ? frameColors[0]
                      : frameColors[1]
                  : (X >= 40 && X < 44) || (X >= 92 && X < 96)
                    ? X % 4 === 0
                      ? frameColors[0]
                      : frameColors[2]
                    : Y % 6 === 5
                      ? frameColors[0]
                      : hash(X >> 4, Math.floor(Y / 6), 1799) < 0.5
                        ? [52, 34, 20]
                        : [62, 42, 24]; // dark boards between posts
            clock(72, 15);
            art(52, 21, 10, 7, 1);
            art(82, 21, 10, 7, 0);
            for (const [lx, ly, isPaper] of LAMPS) {
              if (X === lx && Y < ly - 3) color = [40, 28, 18];
              const distance = Math.hypot(X - lx, (Y - ly) * (isPaper ? 1 : 0.8));
              if (isPaper ? distance < 4 : Math.abs(X - lx) <= 2 && Y >= ly - 3 && Y <= ly + 3)
                color = isPaper
                  ? distance > 3.2
                    ? [200, 120, 50]
                    : [255, 220, 150]
                  : Math.abs(X - lx) === 2 || Y === ly - 3 || Y === ly + 3
                    ? [50, 36, 22]
                    : [255, 206, 110];
            }
            let glow = 0;
            for (const [lx, ly] of LAMPS) glow = Math.max(glow, 1 - Math.hypot(X - lx, Y - ly) / 16);
            if (glow > 0) color = mix(color, [255, 190, 90], glow * 0.4);
          }
          // (the named rooms hang their own things, not the house's clock and two pictures: slit windows in the tower's stone, a towel rail
          //  over the bath's tiles, the carver's tools and a sketch in the studio. The blind judges, 2026-12-06 round 4)
          else if (map.roomFloor === 'stone') {
            for (const slitX of [42, 94]) {
              box(slitX, 7, 8, 15, (u, v) => (v < 7 ? [184, 218, 242] : [150, 198, 234]), [64, 60, 58]);
              if (Y === 22 && X >= slitX - 1 && X < slitX + 9) color = [200, 196, 186];
              if (Y === 7 && (X === slitX || X === slitX + 7)) color = [150, 146, 138];
            }
          } else if (map.roomFloor === 'tile') {
            if ((Y === 8 || Y === 9) && X >= 50 && X < 96) color = Y === 8 ? [150, 104, 56] : [96, 60, 32];
            box(54, 10, 9, 12, (u, v) => (v % 4 === 2 ? [212, 220, 230] : [246, 248, 252]), [164, 174, 188]);
            box(68, 10, 9, 13, (u, v) => (v % 4 === 2 ? [246, 232, 224] : [222, 122, 106]), [148, 70, 72]);
            box(82, 10, 9, 10, (u, v) => (v % 4 === 2 ? [212, 220, 230] : [246, 248, 252]), [164, 174, 188]);
          } else if (map.roomFloor === 'frost') {
            if ((Y === 8 || Y === 9) && X >= 52 && X < 92) color = Y === 8 ? [150, 104, 56] : [96, 60, 32];
            box(56, 10, 6, 4, [150, 104, 56], [80, 50, 28]);
            if (X >= 58 && X < 61 && Y >= 14 && Y < 23) color = X === 60 && Y % 2 ? [110, 122, 140] : [206, 216, 228]; // a saw
            if ((X === 68 || X === 69) && Y >= 10 && Y < 22) color = Y < 15 ? [150, 104, 56] : Y === 21 ? [110, 122, 140] : [206, 216, 228]; // a chisel
            box(75, 10, 8, 5, [128, 82, 46], [80, 50, 28]);
            if ((X === 78 || X === 79) && Y >= 15 && Y < 23) color = [150, 104, 56]; // a mallet
            if ((X === 87 || X === 88) && Y >= 10 && Y < 20) color = Y < 14 ? [150, 104, 56] : [206, 216, 228];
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
          } else if (room === 'house') {
            clock(72, 10);
            art(80, 7, 8, 8, 0);
            art(90, 5, 9, 9, 1);
          } // (hung high: a bookcase under them, 30 tall on a 48 wall, used to cut the clock's foot off. Round 4)
          else if (room === 'sailor') {
            if (Y >= 3 && Y < 27)
              color =
                X % 8 === 0 ? [30, 70, 90] : X % 8 === 1 ? [90, 140, 160] : hash(X >> 3, 0, 1800) < 0.5 ? [56, 108, 128] : [62, 116, 136];
            if (Y >= 24 && Y < 27) color = [30, 60, 80]; // sea-blue panels
            {
              const distance = Math.hypot(X - 45, Y - 15);
              if (distance < 10)
                color =
                  distance > 8.6
                    ? [120, 84, 30]
                    : distance > 7
                      ? [214, 170, 80]
                      : distance > 6
                        ? [140, 100, 40]
                        : X - Y > 28
                          ? [200, 228, 236]
                          : [150, 196, 214];
            } // the brass porthole
            {
              const distance = Math.hypot(X - 67, Y - 15),
                angle = Math.atan2(Y - 15, X - 67);
              if ((distance > 6 && distance < 8) || (distance < 10 && Math.abs(Math.sin(angle * 4)) < 0.16) || distance < 2.2)
                color = distance > 8.5 ? [70, 40, 20] : distance < 2.2 ? [200, 160, 70] : [140, 90, 46];
            } // the ship's wheel
            art(78, 9, 11, 9, 1);
            art(81, 20, 10, 7, 0);
            clock(94, 16);
          } else if (room === 'bike') {
            if (Y >= 3 && Y < 27)
              color = Y >= 22 ? (Y === 22 ? [120, 160, 180] : [96, 140, 166]) : (X + Y) % 31 === 0 ? [180, 210, 222] : [196, 222, 232]; // pale blue plaster, a blue dado
            art(13, 9, 11, 10, 1);
            art(25, 9, 12, 9, 0);
            art(41, 10, 12, 9, 2);
            clock(75, 11);
            art(141, 10, 9, 11, 0);
            art(152, 10, 11, 11, 1);
            {
              const distance = Math.hypot(X - 91, Y - 15);
              if (distance < 7.5 && (distance > 5.6 || distance < 1.4 || Math.abs(Math.sin(Math.atan2(Y - 15, X - 91) * 6)) < 0.12))
                color = distance > 6.5 ? [40, 40, 46] : [180, 184, 190];
            } // a wheel on a hook
            {
              const distance = Math.hypot((X - 104) * 1.5, Y - 15);
              if (distance < 8 && distance > 4.5) color = distance > 7 ? [30, 30, 34] : [56, 56, 62];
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
          else if (room === 'mill') {
            if (Y >= 3 && Y < 27) {
              const row = Math.floor((Y - 3) / 5),
                stoneX = X + (row & 1) * 6;
              color =
                (Y - 3) % 5 === 4 || stoneX % 12 === 0
                  ? [62, 64, 66]
                  : hash(stoneX >> 3, row, 1801) < 0.4
                    ? [104, 106, 108]
                    : [120, 122, 122];
            } // grey stone between timbers
            if ((X % 70 < 6 && X < 40) || X >= widthPx - 6 || (X >= 140 && X < 146)) color = X % 6 === 0 ? frameColors[0] : frameColors[2];
            for (const windowX of [11, 150])
              box(windowX, 7, 14, 15, (u, v) => (u % 4 === 1 ? [60, 60, 66] : [230, 226, 200]), frameColors[1]); // barred windows
            art(41, 14, 9, 7, 0);
            clock(57, 13);
            if (X === 57 && Y > 18 && Y < 26) color = [90, 60, 30];
            if (Math.hypot(X - 57, Y - 25) < 2) color = [200, 160, 70];
            if (Y >= 19 && Y < 22 && X >= 118 && X < 138) color = Y === 19 ? frameColors[2] : frameColors[1];
            for (const hookX of [121, 127, 133]) if (X === hookX && Y >= 22 && Y < 27) color = [150, 150, 156];
          } else if (room === 'tower') {
            if (Y >= 3 && Y < 27) {
              const row = Math.floor((Y - 3) / 5),
                brickX = X + (row & 1) * 6;
              color =
                (Y - 3) % 5 === 4 || brickX % 12 === 0 ? [36, 40, 48] : hash(brickX >> 3, row, 1802) < 0.4 ? [70, 76, 88] : [80, 86, 98];
            } // dark blue-grey brick
            for (const windowX of [37, 145])
              box(windowX, 9, 12, 11, (u, v) => (u === 5 || v === 5 ? [60, 70, 90] : [150, 180, 220]), [40, 44, 52]);
            art(65, 14, 10, 7, 1);
            clock(112, 15);
          } else if (room === 'wren') {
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
                color = v < 5 ? [70, 44, 26] : u === 1 || u === 12 || v === 13 ? [80, 48, 26] : v < 8 ? [150, 92, 50] : [128, 76, 40];
              if (v === 7 && u > 4 && u < 9) color = [210, 180, 90];
            } // the mail satchel on its hook
            if ((X === 30 || X === 39) && Y >= 9 && Y < 12) color = [70, 44, 26];
          }
        }
        if (Y === 31) color = mix(color, [0, 0, 0], 0.35);
      } else if (HSE) {
        // a house's floor: long vertical planks; the room's wooden frame down its sides and along the bottom, open at the door
        const isAcross = !['house', 'stilt', 'bike'].includes(room),
          acrossPlanks = isAcross ? Y : X,
          alongPlank = isAcross ? X : Y; // (Wren's and the post girl's planks run across the room, the template's down it)
        const plank = Math.floor(acrossPlanks / 8),
          offset = Math.floor(hash(plank, 0, 1786) * 56),
          segment = Math.floor((alongPlank + offset) / 56),
          isSeam = acrossPlanks % 8 === 7 || (alongPlank + offset) % 56 === 0,
          plankTone = hash(plank, segment, 1787);
        const plankColors =
          room === 'sailor'
            ? [
                [66, 40, 22],
                [120, 80, 46],
                [132, 90, 52],
                [144, 100, 58],
              ]
            : room === 'bike'
              ? [
                  [70, 40, 20],
                  [130, 78, 40],
                  [144, 88, 46],
                  [156, 98, 52],
                ]
              : room === 'post'
                ? [
                    [70, 40, 22],
                    [112, 68, 38],
                    [124, 76, 42],
                    [136, 86, 48],
                  ]
                : room === 'stilt'
                  ? [
                      [44, 46, 40],
                      [84, 86, 76],
                      [94, 94, 84],
                      [104, 104, 92],
                    ]
                  : room === 'lantern'
                    ? [
                        [22, 14, 8],
                        [48, 32, 18],
                        [56, 38, 21],
                        [64, 44, 25],
                      ]
                    : room === 'big'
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
        color = isSeam ? plankColors[0] : plankColors[plankTone < 0.3 ? 1 : plankTone < 0.7 ? 2 : 3];
        if (!isSeam && acrossPlanks % 8 === 0) color = mix(color, [200, 150, 100], 0.18);
        if (!isSeam && (X * 5 + Y * 3 + plank * 7) % 29 === 0) color = mix(color, plankColors[0], 0.5);
        if (room === 'mill') {
          const tileX = X % 16,
            tileY = Y % 16,
            tone = hash(X >> 4, Y >> 4, 1803);
          color =
            tileX === 0 || tileY === 0
              ? [120, 74, 48]
              : tileX === 1 || tileY === 1
                ? [214, 160, 120]
                : tone < 0.3
                  ? [184, 124, 84]
                  : tone < 0.7
                    ? [196, 136, 94]
                    : [206, 148, 104];
          if (tileX > 1 && tileY > 1 && hash(X, Y, 1804) < 0.04) color = mix(color, [150, 90, 60], 0.4); // clay tiles, flour spilled here and there
          for (const [flourX, flourY, flourRadius] of [
            [50, 40, 12],
            [135, 48, 12],
            [14, 112, 10],
            [100, 126, 9],
            [160, 120, 8],
          ]) {
            const distance = Math.hypot(X - flourX, (Y - flourY) * 1.3);
            if (distance < flourRadius && hash(X, Y, 1805) < 0.7 * (1 - distance / flourRadius)) color = mix(color, [246, 240, 228], 0.7);
          }
        }
        if (room === 'tower') {
          const plateX = X % 32,
            plateY = Y % 24,
            tone = hash(X >> 5, Math.floor(Y / 24), 1806);
          color =
            plateX === 0 || plateY === 0
              ? [40, 46, 54]
              : plateX === 1 || plateY === 1
                ? [124, 132, 142]
                : tone < 0.5
                  ? [84, 92, 100]
                  : [94, 102, 110];
          if ((plateX === 3 || plateX === 28) && (plateY === 3 || plateY === 20)) color = [70, 76, 84];
          if (smooth(X, Y, 10, 1807) > 0.7) color = mix(color, [60, 66, 72], 0.3); // riveted plates
          for (const [cx0, cy0, cx1, cy1] of [
            [6, 36, 6, 136],
            [widthPx - 7, 36, widthPx - 7, 136],
            [6, 136, 40, 140],
            [widthPx - 7, 136, widthPx - 40, 140],
          ])
            if (
              Math.abs(X - cx0 - (cx1 - cx0) * Math.max(0, Math.min(1, (Y - cy0) / (cy1 - cy0 || 1)))) < 1.5 &&
              Y >= Math.min(cy0, cy1) - 2 &&
              Y <= Math.max(cy0, cy1) + 2
            )
              color = [30, 34, 40];
        } // cables along the walls
        if (map.roomFloor === 'tile') {
          const tileX = X % 8,
            tileY = Y % 8;
          color = tileX === 0 || tileY === 0 ? [150, 178, 192] : ((X >> 3) + (Y >> 3)) % 2 ? [228, 240, 244] : [204, 224, 234];
          if (tileX === 1 || tileY === 1) color = mix(color, [255, 255, 255], 0.5);
        } // the Bath House: pale tiles
        if (map.roomFloor === 'stone') {
          const row = Math.floor(Y / 12),
            stoneX = X + (row & 1) * 10,
            tone = hash(Math.floor(stoneX / 20), row, 1812);
          color =
            Y % 12 === 0 || stoneX % 20 === 0
              ? [88, 86, 84]
              : tone < 0.3
                ? [146, 142, 134]
                : tone < 0.7
                  ? [158, 154, 146]
                  : [170, 166, 156];
          if (Y % 12 === 1 || stoneX % 20 === 1) color = mix(color, [220, 216, 204], 0.4);
          if (hash(X, Y, 1813) < 0.03) color = mix(color, [88, 86, 84], 0.35);
        } // the Bell Tower: flagstones
        if (map.roomFloor === 'frost') color = mix(color, [210, 230, 244], isSeam ? 0.35 : 0.55); // the Ice Studio: boards gone pale with frost
        if (ty === 2 && y < 4) color = mix(color, [40, 24, 12], 0.35 - y * 0.08);
        if (room === 'lantern') {
          let glow = 0;
          for (const [lx, ly] of [...LAMPS, [96, 84], [24, 40], [64, 60]])
            glow = Math.max(glow, 1 - Math.hypot(X - lx, (Y - ly) * 1.2) / 56);
          color = mix(color, [255, 176, 80], glow * glow * 0.5);
        } // (lantern light pooling on the floor)
        if (Y >= heightPx - 6 && Math.abs(X + 0.5 - gapX) > 16) color = Y === heightPx - 6 ? frameColors[2] : frameColors[1];
      } else if (room === 'lab') {
        // the lab's floor: long vertical planks, warm brown, their ends staggered; the wall's shadow at the top
        const plank = Math.floor(X / 8),
          offset = Math.floor(hash(plank, 0, 1780) * 56),
          segment = Math.floor((Y + offset) / 56),
          isSeam = X % 8 === 7 || (Y + offset) % 56 === 0,
          plankTone = hash(plank, segment, 1781);
        color = isSeam ? [78, 46, 28] : plankTone < 0.3 ? [124, 78, 46] : plankTone < 0.7 ? [136, 86, 52] : [148, 96, 60];
        if (!isSeam && X % 8 === 0) color = mix(color, [190, 140, 96], 0.2);
        if (!isSeam && (X * 3 + Y * 7 + plank * 11) % 23 === 0) color = mix(color, [100, 58, 30], 0.4);
        {
          const distance = Math.hypot((X - 88) / 60, (Y - 40) / 50);
          if (distance < 1) color = mix(color, [230, 180, 120], 0.16 * (1 - distance));
        } // (the window's light on the floor)
        if (ty === 2 && y < 4) color = mix(color, [40, 24, 12], 0.35 - y * 0.08);
      } else {
        // floors: tan planks (healing house), flagstones between dark beams (store), warm planks (home); the wall's shadow at the top
        if (room === 'store') {
          // (both always false: the branch that drew the beams never runs; the comment below says why)
          const isBeamColumn = false,
            isBeamRow = false;
          /* (the blind judges, rounds 3 and 4, three of them: the dark beams every three tiles "read as a debug grid", "like stilts hanging under the wall shelves". The store's floor is its flagstones alone) */ if (
            isBeamColumn ||
            isBeamRow
          )
            color =
              isBeamColumn && isBeamRow
                ? ROOM_PALETTE.beam[0]
                : isBeamColumn
                  ? X % 48 === 1
                    ? ROOM_PALETTE.beam[2]
                    : ROOM_PALETTE.beam[1]
                  : Y % 40 === 1
                    ? ROOM_PALETTE.beam[2]
                    : ROOM_PALETTE.beam[1];
          else {
            const stoneColumn = Math.floor(X / 12),
              stoneRow = Math.floor(Y / 10),
              stoneX = (X + Math.floor(hash(stoneRow, 0, 1774) * 12)) % 12,
              isEdge = stoneX === 0 || Y % 10 === 0;
            color = isEdge ? ROOM_PALETTE.stone[0] : ROOM_PALETTE.stone[1 + Math.floor(hash(stoneColumn, stoneRow, 1775) * 3)];
          }
        } else {
          const plankColors = room === 'home' ? ROOM_PALETTE.warm : ROOM_PALETTE.tan,
            plank = Math.floor(Y / 5),
            isSeam = Y % 5 === 4 || (X + plank * 23) % 40 === 0;
          color = isSeam ? plankColors[0] : plankColors[1 + Math.floor(hash(((X + plank * 23) / 40) | 0, plank, 1776) * 3)];
          if (!isSeam && hash(X, Y, 1777) < 0.02) color = plankColors[0];
        }
        if (ty === 2 && y < 4) color = mix(color, [40, 24, 12], 0.35 - y * 0.08);
      }
      if (HSE && (X < 4 || X >= widthPx - 4))
        color = X === 0 || X === widthPx - 1 ? frameColors[0] : X === 3 || X === widthPx - 4 ? frameColors[2] : frameColors[1]; // (the frame down the sides)
      set(X, Y, color);
    }
}
/** Paints one tile of Emberfall Gym (see EMBERFALL_GYM), pixel by pixel through set(X, Y, rgb). */
function paintForgeGym(map, set, tx, ty, tile) {
  const tileAt = (x, y) => map.at(x, y),
    isWall = (X, Y) => tileAt(Math.floor(X / T), Math.floor(Y / T)) === 'x',
    isLava = (X, Y) => tileAt(Math.floor(X / T), Math.floor(Y / T)) === 'l';
  // the distance in px to lava straight left, right, up or down, looked for up to 22 px away (99: none)
  const lavaDistance = (X, Y) => {
    let distance = 99;
    for (let k = 1; k <= 22; k += 1)
      if (isLava(X + k, Y) || isLava(X - k, Y) || isLava(X, Y + k) || isLava(X, Y - k)) {
        distance = k;
        break;
      }
    return distance;
  };
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const X = tx * T + x,
        Y = ty * T + y;
      let color;
      const brickColor = () => {
        const row = Math.floor(Y / 6),
          brickX = X + (row & 1) * 6,
          isSeam = Y % 6 === 5 || brickX % 12 === 0,
          tone = hash(Math.floor(brickX / 12), row, 1750);
        return isSeam
          ? EMBERFALL_GYM.brick[0]
          : tone < 0.25
            ? EMBERFALL_GYM.brick[1]
            : tone < 0.8
              ? EMBERFALL_GYM.brick[2]
              : EMBERFALL_GYM.brick[3];
      };
      if (tile === 'W') {
        // the hall's walls: the back wall a face of dark brick under a lit cap, the rest dark
        const isOpenBelow = [0, 1, 2, 3].some((k) => '_!=D'.includes(tileAt(tx, ty + 1 + k)) && ty + 1 + k < map.h) && ty <= 2;
        if (ty <= 1) {
          const faceY = Y;
          const row = Math.floor(faceY / 7),
            brickX = X + (row & 1) * 7;
          color =
            faceY < 3
              ? EMBERFALL_GYM.back[2]
              : faceY % 7 === 6 || brickX % 14 === 0
                ? EMBERFALL_GYM.back[0]
                : hash(Math.floor(brickX / 14), row, 1751) < 0.4
                  ? EMBERFALL_GYM.back[1]
                  : EMBERFALL_GYM.back[2];
          if (faceY > 26) color = mix(color, [0, 0, 0], 0.35);
        } else color = [22, 16, 16];
        if (!isOpenBelow && ty > 1) {
          const isNextToFloor = [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ].some(([dx, dy]) => '_!=D'.includes(tileAt(tx + dx, ty + dy)));
          if (isNextToFloor) color = mix(EMBERFALL_GYM.back[1], [0, 0, 0], 0.2);
        }
      } else if (tile === 'x') {
        // a low brick wall: its face where open floor lies just below, its lit top otherwise
        let wallBelow = 0;
        while (wallBelow < 21 && isWall(X, Y + wallBelow + 1)) wallBelow++;
        const isFace = wallBelow < 20 && !isWall(X, Y + wallBelow + 1),
          row = Math.floor(Y / 5),
          brickX = X + (row & 1) * 5;
        if (isFace) {
          color =
            wallBelow === 0
              ? [20, 12, 10]
              : Y % 5 === 4 || brickX % 10 === 0
                ? EMBERFALL_GYM.wall[0]
                : hash(Math.floor(brickX / 10), row, 1752) < 0.35
                  ? EMBERFALL_GYM.wall[1]
                  : EMBERFALL_GYM.wall[2];
          if (wallBelow === 19) color = [30, 20, 18];
        } // (a face about 1.2 tiles: dark brick, an ink line at its foot and under its lip)
        else {
          const isLit = !isWall(X, Y - 1) || !isWall(X, Y - 2),
            topRow = Math.floor(Y / 4),
            topBrickX = X + (topRow & 1) * 4;
          color = isLit ? EMBERFALL_GYM.wall[4] : Y % 4 === 3 || topBrickX % 8 === 0 ? EMBERFALL_GYM.wall[2] : EMBERFALL_GYM.wall[3];
          if (!isWall(X - 1, Y) || !isWall(X + 1, Y) || !isWall(X, Y - 1)) color = [30, 20, 18];
        }
        if (isFace && wallBelow > 0) {
          const distance = lavaDistance(X, Y);
          if (distance < 22) color = mix(color, [240, 100, 30], 0.35 * (1 - distance / 22));
        }
      } else if (tile === 'l') {
        // lava: deep red-orange, a dark crust, a dark rim at its banks
        const crust = smooth(X, Y, 8, 1753) * 0.75 + smooth(X, Y, 3, 1754) * 0.25,
          isEdge = !isLava(X - 2, Y) || !isLava(X + 2, Y) || !isLava(X, Y - 2) || !isLava(X, Y + 2);
        color = isEdge
          ? [90, 22, 10]
          : crust > 0.66
            ? [170, 34, 6]
            : crust > 0.58
              ? R8LAVA[1]
              : crust < 0.25
                ? R8LAVA[4]
                : crust < 0.4
                  ? R8LAVA[3]
                  : R8LAVA[2];
      } else if (tile === '=') {
        // the east lava channel's plank bridge with rails; elsewhere stone stairs (the west stairs, the stairs up to the forge)
        const isOverLava =
            tx >= 33 &&
            [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1],
            ].some(([dx, dy]) => tileAt(tx + dx, ty + dy) === 'l'),
          isHorizontal = tileAt(tx, ty - 1) === 'l' || tileAt(tx, ty + 1) === 'l';
        if (isOverLava) {
          const across = isHorizontal ? x : y,
            along = isHorizontal ? y : x,
            hasLeftRail = !'='.includes(tileAt(tx + (isHorizontal ? -1 : 0), ty + (isHorizontal ? 0 : -1))),
            hasRightRail = !'='.includes(tileAt(tx + (isHorizontal ? 1 : 0), ty + (isHorizontal ? 0 : 1)));
          color =
            (hasLeftRail && across < 2) || (hasRightRail && across > T - 3)
              ? across === 0 || across === T - 1
                ? [40, 24, 16]
                : [150, 104, 60]
              : along % 4 === 3
                ? [70, 44, 26]
                : hash(tx * 4 + Math.floor(along / 4), ty, 1755) < 0.3
                  ? [126, 84, 48]
                  : [150, 104, 62];
        } else color = y % 4 === 3 ? EMBERFALL_GYM.wall[1] : y % 4 === 0 ? EMBERFALL_GYM.wall[4] : EMBERFALL_GYM.wall[3];
      } else if (tile === '!') {
        // an iron grate in a stone frame
        const isFrame = x < 2 || y < 2 || x > T - 3 || y > T - 3;
        color = isFrame
          ? x === 0 || y === 0 || x === T - 1 || y === T - 1
            ? EMBERFALL_GYM.wall[0]
            : EMBERFALL_GYM.wall[2]
          : x % 3 === 0 || y % 3 === 0
            ? [70, 56, 50]
            : [24, 14, 12];
      } else {
        // brick floor ('_', 'D'), warmed by nearby lava
        color = brickColor();
        const distance = lavaDistance(X, Y);
        if (distance < 22) color = mix(color, [236, 96, 30], 0.42 * (1 - distance / 22) ** 1.3);
        if (tile === '_' && (isWall(X, Y - 1) || isWall(X, Y - 2) || isWall(X, Y - 3))) color = mix(color, [20, 12, 10], 0.4); // the walls' shadow on the floor
      }
      set(X, Y, color);
    }
}
/** Paints one tile of Thornwick Gym, the Sinking Floor above (info.up) or the tunnels below (see above SANDGYM), pixel by pixel
 * through set(X, Y, rgb). */
function paintSandGym(map, set, tx, ty, tile) {
  const info = sandGymInfo(map),
    tileAt = (x, y) => map.at(x, y),
    tileKey = `${tx},${ty}`;
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const X = tx * T + x,
        Y = ty * T + y;
      let color;
      if (info.up) {
        // the effective ground under this pixel: the bridge as a straight span (deck, parapets, its south face); the ring's outer edge
        // and the pit as true ellipses (map.ring [cx, cy, rx, ry] in tiles), so no edge is a staircase of tiles
        let surface = tile;
        const axis = info.axis;
        if (
          axis &&
          '&xs'.includes(tile) &&
          tx >= info.bb[0] &&
          tx <= info.bb[2] &&
          ty >= info.bb[1] &&
          ty <= info.bb[3] &&
          !info.plat.has(tileKey)
        ) {
          const px = X + 0.5 - axis.ax,
            py = Y + 0.5 - axis.ay,
            along = px * axis.ux + py * axis.uy,
            across = -px * axis.uy + py * axis.ux;
          if (along > -10 && along < axis.L + 8)
            surface =
              Math.abs(across) < 12
                ? 'deck'
                : Math.abs(across) < 17
                  ? 'parapet'
                  : across >= 17 && across < 24
                    ? 'bface'
                    : tile === 'x' && info.parapet.has(tileKey)
                      ? 's'
                      : tile === '&'
                        ? 's'
                        : tile;
          else if (info.parapet.has(tileKey) || tile === '&') surface = 's';
        }
        if (map.ring && (tile === '_' || tile === 'W') && !info.plat.has(tileKey)) {
          const [cx, cy, rx, ry] = map.ring,
            isInside = ((X + 0.5) / T - cx) ** 2 / rx ** 2 + ((Y + 0.5) / T - cy) ** 2 / ry ** 2 <= 1;
          if (
            tile === '_' &&
            !isInside &&
            [
              [1, 0],
              [-1, 0],
              [0, -1],
              [0, 1],
            ].some(([dx, dy]) => tileAt(tx + dx, ty + dy) === 'W')
          )
            surface = 'W';
          else if (
            tile === 'W' &&
            isInside &&
            [
              [1, 0],
              [-1, 0],
              [0, -1],
              [0, 1],
            ].some(([dx, dy]) => tileAt(tx + dx, ty + dy) === '_')
          )
            surface = '_';
        }
        if (
          map.ring &&
          ty >= map.ring[1] &&
          '_xW'.includes(tile) &&
          !info.plat.has(tileKey) &&
          !(Math.abs(tx - (map.warps[0]?.x ?? -9)) <= 2 && ty >= map.warps[0].y - 3)
        ) {
          // the ring's south edge and its outer face, on the ellipse too
          const [cx, cy, rx, ry] = map.ring,
            ringValue = (px, py, dy) => (px / T - cx) ** 2 / rx ** 2 + (py / T - cy - dy) ** 2 / ry ** 2,
            tileRing = ringValue(tx * T + 8, ty * T + 8, 0);
          if (
            tileRing > 0.72 &&
            tileRing < 1.5 &&
            ![
              [1, 0],
              [-1, 0],
              [0, -1],
              [0, 1],
            ].some(([dx, dy]) => '%s='.includes(tileAt(tx + dx, ty + dy)))
          ) {
            const pixelRing = ringValue(X + 0.5, Y + 0.5, 0);
            surface = pixelRing <= 1 ? '_' : ringValue(X + 0.5, Y + 0.5, 1.3) <= 1 ? 'oface' : 'W';
          }
        }
        if (surface === 'oface') {
          let belowEdge = 0;
          while (belowEdge < 40 && ellipseDistanceSq(map.ring, X + 0.5, Y + 0.5 - belowEdge) > 1) belowEdge++; // (how far below the ledge's edge)
          const row = Math.floor(Y / 7),
            blockX = (X + (row & 1) * 8) % 16,
            isMortar = Y % 7 === 6 || blockX === 0;
          color = isMortar ? [134, 92, 52] : mix([206, 160, 98], [188, 140, 82], hash(Math.floor((X + (row & 1) * 8) / 16), row, 4418));
          if (belowEdge < 2) color = [240, 210, 150];
          color = mix(color, [70, 44, 22], Math.min(0.6, (belowEdge / 24) * 0.6));
        } else if (surface === 'W' && tile !== 'W' && ty >= map.ring[1]) {
          color = mix([92, 62, 38], [70, 46, 28], smooth(X, Y, 10, 4409));
          if ((Y + Math.floor(smooth(X, 0, 14, 4410) * 8)) % 13 === 0) color = [58, 38, 22];
        } else if (surface === '_' && tile !== '_' && ty >= map.ring[1])
          color = mix([220, 184, 120], [204, 166, 104], smooth(X, Y, 12, 4421) * 0.6);
        else if (surface === 'deck' || surface === 'parapet' || surface === 'bface') {
          if (surface === 'deck') {
            color = mix([226, 190, 124], [206, 168, 104], smooth(X, Y, 10, 4441));
            const along = Math.floor((X + 0.5 - axis.ax) * axis.ux + (Y + 0.5 - axis.ay) * axis.uy);
            if (along % 12 === 0 || (hash(Math.floor(along / 12), 0, 4442) < 0.35 && smooth(X, Y, 5, 4443) > 0.55))
              color = mix(color, [150, 140, 124], 0.55);
          } // the deck sunk under the sand, slabs poking through
          else {
            const row = Math.floor(Y / 6),
              brickX = (X + (row & 1) * 6) % 12,
              isMortar = Y % 6 === 5 || brickX === 0;
            color = isMortar ? [104, 96, 84] : mix([180, 172, 156], [200, 192, 176], hash(Math.floor((X + (row & 1) * 6) / 12), row, 4417));
            if (surface === 'bface') {
              color = mix(color, [70, 62, 52], 0.35);
              const across = -(X + 0.5 - axis.ax) * axis.uy + (Y + 0.5 - axis.ay) * axis.ux;
              if (across > 22) color = mix(color, [60, 44, 30], 0.5);
            } else {
              const across = Math.abs(-(X + 0.5 - axis.ax) * axis.uy + (Y + 0.5 - axis.ay) * axis.ux);
              if (across < 13.5) color = [228, 222, 208];
            }
          }
        } else if (surface === 'W' && tile === '_') {
          color = mix([206, 158, 94], [150, 104, 58], hash(X >> 2, Y >> 1, 4444));
          if (ty >= map.h / 2) color = mix([92, 62, 38], [70, 46, 28], smooth(X, Y, 10, 4409));
        } // (outside the ellipse: the cliff, or the earth cut away)
        else if (surface === '_' && tile === 'W') {
          color = mix([220, 184, 120], [204, 166, 104], smooth(X, Y, 12, 4421) * 0.6);
        } else if (surface === 's' && tile !== 's') {
          const ripple = Math.sin(X * 0.07 + Y * 0.42 + smooth(X, Y, 18, 4412) * 6);
          color = mix([238, 206, 140], [212, 172, 104], (ripple + 1) * 0.3 + smooth(X, Y, 26, 4413) * 0.25);
        } else {
          const flagstone = (base, isGrey) => {
            const row = Math.floor(Y / 12),
              stoneX = Math.floor((X + (row & 1) * 9) / 18),
              inStoneX = (X + (row & 1) * 9) % 18,
              inStoneY = Y % 12,
              tone = hash(stoneX, row, 4402);
            let flagColor =
              inStoneX === 0 || inStoneY === 0
                ? mix(base, [110, 86, 56], 0.45)
                : mix(base, isGrey ? [214, 206, 186] : [236, 214, 170], 0.25 + tone * 0.35);
            if (inStoneX === 1 || inStoneY === 1) flagColor = mix(flagColor, [250, 240, 214], 0.35);
            return flagColor;
          };
          if (tile === 'W') {
            let floorBelow = 0;
            for (let down = 1; down <= 3; down++) {
              const tileBelow = tileAt(tx, ty + down);
              if (tileBelow !== 'W') {
                floorBelow = '_x%=s'.includes(tileBelow) ? down : 0;
                break;
              }
            }
            const isUpperHalf = ty * T + y < map.h * T * 0.56 + (smooth(X, 0, 40, 4445) - 0.5) * 40;
            if (floorBelow && isUpperHalf) {
              // the cliff behind the ring: sandstone in strata, cracked, darker toward its foot
              const depth = (floorBelow - 1) * T + (T - y),
                band = Math.floor((Y + Math.floor(smooth(X, 0, 9, 4403) * 6)) / 7);
              color = mix([206, 158, 94], [168, 120, 70], hash(band, Math.floor(X / 23), 4404));
              if ((Y + Math.floor(smooth(X, 0, 9, 4403) * 6)) % 7 === 0) color = [128, 88, 50];
              if (Math.abs(smooth(X * 1.6, Y * 0.3, 7, 4405) - 0.5) < 0.02) color = [110, 74, 42];
              color = mix(color, [70, 44, 24], Math.max(0, 0.35 - depth / 120));
            } else if (isUpperHalf) {
              // the desert above the gym: dune sand, ripples, a few tufts
              const ripple = Math.sin(X * 0.09 + Y * 0.3 + smooth(X, Y, 20, 4406) * 7);
              color = mix([236, 202, 136], [214, 176, 110], (ripple + 1) * 0.25 + smooth(X, Y, 30, 4407) * 0.3);
              if (hash(X >> 3, Y >> 3, 4408) < 0.012 && (X & 7) > 2 && (Y & 7) < 5) color = (X + Y) % 3 ? [110, 140, 70] : [80, 110, 50];
            } else {
              // the earth cut away under the ring
              color = mix([92, 62, 38], [70, 46, 28], smooth(X, Y, 10, 4409));
              if ((Y + Math.floor(smooth(X, 0, 14, 4410) * 8)) % 13 === 0) color = [58, 38, 22];
              if (hash(X >> 2, Y >> 2, 4411) < 0.03) color = [120, 88, 58];
            }
          } else if (tile === 's' || tile === '&' || (tile === '%' && info.swirl.get(tileKey) !== 'chute')) {
            // the pit's still sand, rippled; the deck sunk in it
            const ripple = Math.sin(X * 0.07 + Y * 0.42 + smooth(X, Y, 18, 4412) * 6);
            color = mix([238, 206, 140], [212, 172, 104], (ripple + 1) * 0.3 + smooth(X, Y, 26, 4413) * 0.25);
            if (ripple > 0.86) color = mix(color, [250, 228, 170], 0.6);
            if (tileAt(tx, ty - 1) === 'x' && !info.parapet.has(`${tx},${ty - 1}`) && y < 6)
              color = mix(color, [120, 80, 40], 0.4 - y * 0.06); // the wall's shadow on the sand
            if (tile === '&') {
              const slabX = X % 16,
                slabY = Y % 12,
                slabTone = hash(X >> 4, Math.floor(Y / 12), 4414);
              if ((slabX === 0 || slabY === 0) && slabTone < 0.55) color = mix(color, [120, 104, 84], 0.5);
              else if (slabTone < 0.3 && slabY < 4) color = mix(color, [176, 168, 150], 0.55);
            } // slabs poking out of the sand
            if (tile === '%') {
              const [cx, cy] = info.swirl.get(tileKey),
                distance = Math.hypot(X + 0.5 - cx, (Y + 0.5 - cy) * 1.2);
              color = mix(color, [120, 80, 40], Math.max(0, 1 - distance / 17) * 0.8);
            } // a vortex's funnel (ow.js turns it)
          } else if (tile === '%') {
            // a break in the ring: a chasm, sand pouring down into the dark
            const fall = smooth(X * 3, Y * 0.12, 6, 4415);
            color = mix([46, 28, 16], [88, 58, 32], smooth(X, Y, 6, 4416));
            if (fall > 0.62) color = mix(color, [214, 172, 104], Math.min(1, (fall - 0.62) * 4));
            for (const [dx, dy] of [
              [0, -1],
              [-1, 0],
              [1, 0],
            ]) {
              const beside = tileAt(tx + dx, ty + dy);
              if (beside === '_' || beside === 'x') {
                const edgeDistance = dy ? y : dx < 0 ? x : T - 1 - x;
                if (edgeDistance < 3) color = edgeDistance === 0 ? [120, 84, 48] : mix(color, [150, 108, 60], 0.6);
              }
            } // its broken lip
          } else if (tile === '=') {
            // stairs: sandstone steps (grey on the bridge's stairs)
            const isGrey = info.bridge.has(tileKey),
              stepY = Y % 5;
            color =
              stepY === 4
                ? isGrey
                  ? [104, 98, 88]
                  : [140, 98, 56]
                : stepY === 0
                  ? isGrey
                    ? [222, 216, 204]
                    : [240, 212, 156]
                  : isGrey
                    ? [188, 180, 164]
                    : [218, 182, 122];
            if (x < 2 || x > T - 3) {
              const beside = tileAt(tx + (x < 2 ? -1 : 1), ty);
              if (beside !== '=') color = isGrey ? [130, 122, 110] : [168, 124, 72];
            }
          } else if (tile === 'x') {
            if (
              info.parapet.has(tileKey) ||
              (info.pb && tx >= info.pb[0] - 1 && tx <= info.pb[2] + 1 && ty >= info.pb[1] - 1 && ty <= info.pb[3] + 2)
            ) {
              // the bridge's parapets and sides, the platform's face: grey stone bricks
              const row = Math.floor(Y / 6),
                brickX = (X + (row & 1) * 6) % 12,
                isMortar = Y % 6 === 5 || brickX === 0;
              color = isMortar
                ? [104, 96, 84]
                : mix([176, 168, 152], [196, 188, 172], hash(Math.floor((X + (row & 1) * 6) / 12), row, 4417));
              if (tileAt(tx, ty - 1) !== 'x' && y < 2) color = [226, 220, 206];
              if ('s%'.includes(tileAt(tx, ty + 1)) && y > T - 4) color = mix(color, [60, 44, 30], 0.45);
            } else {
              const tileAbove = tileAt(tx, ty - 1),
                tileAbove2 = tileAt(tx, ty - 2),
                isFace =
                  tileAbove === '_' ||
                  tileAbove === '=' ||
                  (tileAbove === 'x' && (tileAbove2 === '_' || tileAbove2 === '=')) ||
                  tileAbove === 'W';
              if (isFace) {
                // a ledge's face: coursed sandstone blocks, lit at the lip, darker toward the foot
                let topRow = ty;
                while (tileAt(tx, topRow - 1) === 'x' && ty - topRow < 3) topRow--;
                const depth = Y - topRow * T;
                const row = Math.floor(Y / 7),
                  blockX = (X + (row & 1) * 8) % 16,
                  isMortar = Y % 7 === 6 || blockX === 0;
                color = isMortar
                  ? [134, 92, 52]
                  : mix([206, 160, 98], [188, 140, 82], hash(Math.floor((X + (row & 1) * 8) / 16), row, 4418));
                if (depth < 2) color = [240, 210, 150];
                color = mix(color, [80, 50, 26], Math.min(0.5, (depth / (3 * T)) * 0.6));
                if (Math.abs(smooth(X * 1.4, Y * 0.5, 8, 4419) - 0.5) < 0.018) color = [120, 80, 44]; // cracks
                if ('s%'.includes(tileAt(tx, ty + 1)) && y > T - 3) color = mix(color, [60, 40, 20], 0.5);
              } else {
                // a curb where a ledge meets the pit's sand: a low rim of stone, its top lit
                color = mix([214, 178, 118], [196, 156, 96], hash(X >> 3, Y >> 2, 4420));
                const hasSandNorth = tileAt(tx, ty - 1) === 's',
                  hasSandWest = tileAt(tx - 1, ty) === 's',
                  hasSandEast = tileAt(tx + 1, ty) === 's';
                if ((hasSandNorth && y < 3) || (hasSandWest && x < 3) || (hasSandEast && x > T - 4)) color = [150, 108, 60];
                if ((hasSandNorth && y === 3) || (hasSandWest && x === 3) || (hasSandEast && x === T - 4)) color = [244, 218, 160];
              }
            }
          } else if (tile === 'D') {
            // the doorway out: steps down into the dark between stone jambs
            color = y < 2 ? [230, 214, 180] : mix([60, 42, 26], [16, 10, 6], y / T);
            if (y % 4 === 1 && y < 10) color = mix(color, [150, 120, 84], 0.5 - y * 0.04);
            if (x < 2 || x > T - 3) color = [176, 166, 146];
          } else if (info.plat.has(tileKey)) {
            // Thorne's platform: grey flags, the gym's sun inlaid in gold in its middle
            color = flagstone([196, 190, 172], true);
            const [x0, y0, x1, y1] = info.pb,
              cx = ((x0 + x1 + 1) / 2) * T,
              cy = ((y0 + y1 + 1) / 2) * T,
              distance = Math.hypot(X + 0.5 - cx, (Y + 0.5 - cy) * 1.25);
            if (distance < 21) {
              const angle = Math.atan2(Y + 0.5 - cy, X + 0.5 - cx);
              color =
                distance > 19
                  ? [120, 92, 40]
                  : distance > 16
                    ? [222, 182, 74]
                    : distance > 14.5
                      ? [120, 92, 40]
                      : distance < 8
                        ? distance > 6.8
                          ? [150, 110, 40]
                          : [244, 202, 96]
                        : Math.cos(angle * 8) > 0.35
                          ? [236, 190, 80]
                          : [176, 168, 150];
            }
          } else {
            // a ledge's top: warm sand over sandstone, pale flagstone patches, pebbles; a lit rim where it drops away
            color = mix([220, 184, 120], [204, 166, 104], smooth(X, Y, 12, 4421) * 0.6 + hash(X >> 1, Y >> 1, 4422) * 0.15);
            if (smooth(X, Y, 28, 4423) > 0.58) color = flagstone([206, 186, 144], false);
            if (hash(X >> 1, Y >> 1, 4424) < 0.012) color = [150, 112, 70];
            const tileBelow = tileAt(tx, ty + 1);
            if (tileBelow !== '_' && tileBelow !== 'D' && y > T - 3) color = y === T - 1 ? [150, 108, 60] : [246, 222, 168];
            if (tileAt(tx, ty - 1) === 'W' && y < 5) color = mix(color, [90, 56, 28], 0.4 - y * 0.08); // the cliff's shadow
          }
        }
      } else {
        const isFloorAt = (tileX, tileY) => '_='.includes(tileAt(tileX, tileY));
        // the tunnels' walls rounded: a floor's outer corner is cut back into rock, a rock's inner corner filled with floor
        const quadrantX = x < 8 ? -1 : 1,
          quadrantY = y < 8 ? -1 : 1,
          edgeX = quadrantX < 0 ? x : T - 1 - x,
          edgeY = quadrantY < 0 ? y : T - 1 - y,
          isFloorBeside = isFloorAt(tx + quadrantX, ty),
          isFloorAboveOrBelow = isFloorAt(tx, ty + quadrantY),
          cornerDistance = Math.hypot(6 - edgeX, 6 - edgeY);
        let surface = tile;
        if (tile === '_' && !isFloorBeside && !isFloorAboveOrBelow && edgeX < 6 && edgeY < 6 && cornerDistance > 6) surface = 'W';
        else if (
          tile === 'W' &&
          isFloorBeside &&
          isFloorAboveOrBelow &&
          isFloorAt(tx + quadrantX, ty + quadrantY) &&
          edgeX < 6 &&
          edgeY < 6 &&
          cornerDistance > 6
        )
          surface = '_';
        if (surface === 'W' && tile === '_') color = mix([62, 44, 28], [44, 30, 20], smooth(X, Y, 5, 4429));
        else if (surface === '_' && tile === 'W') color = mix([104, 76, 48], [140, 108, 70], smooth(X, Y, 14, 4431) * 0.9);
        else if (tile === 'W') {
          const isFloorBelow = isFloorAt(tx, ty + 1),
            isFloorTwoBelow = !isFloorBelow && isFloorAt(tx, ty + 2) && tileAt(tx, ty + 1) === 'W';
          if (isFloorBelow || isFloorTwoBelow) {
            // a rock face over the floor: rounded boulders of brown rock, cracks, fossils
            const faceDepth = (isFloorBelow ? T : 0) + y,
              bump = smooth(X * 1.3, Y * 0.8, 6, 4425);
            color = mix([150, 110, 72], [96, 68, 42], bump);
            if (bump > 0.6 && bump < 0.66) color = [56, 38, 24];
            if (bump < 0.3) color = mix(color, [186, 146, 100], 0.35);
            if (faceDepth < 3 && isFloorTwoBelow) color = mix(color, [40, 28, 18], 0.5);
            color = mix(color, [50, 34, 22], Math.max(0, (2 * T - faceDepth) / (2 * T)) * 0.35);
            if (isFloorBelow && y > T - 3) color = mix(color, [40, 28, 18], 0.5);
            const fossilRoll = hash(tx, ty, 4426);
            if (isFloorBelow && fossilRoll < 0.22) {
              const fossilX = 4 + Math.floor(hash(tx, ty, 4427) * 6),
                fossilY = 4 + Math.floor(hash(tx, ty, 4428) * 4);
              if (fossilRoll < 0.1) {
                const distance = Math.hypot(x - fossilX - 2, y - fossilY - 2),
                  angle = Math.atan2(y - fossilY - 2, x - fossilX - 2);
                if (distance < 4)
                  color =
                    Math.abs(((((angle + Math.PI) / (2 * Math.PI)) * 3 + distance * 0.55) % 1) - 0.5) < 0.2
                      ? [176, 160, 132]
                      : [232, 220, 196];
              } // a shell, coiled
              else if (
                (Math.abs(y - fossilY - 1) < 1 && x >= fossilX && x <= fossilX + 6) ||
                ((x === fossilX || x === fossilX + 6) && Math.abs(y - fossilY - 1) < 2)
              )
                color = [230, 222, 202];
            } // a bone
            if (info.ladders.some((warp) => warp.x === tx && warp.y > ty && warp.y - ty <= 2)) {
              const isRail = x === 3 || x === 12,
                isRung = x > 3 && x < 12 && Y % 5 === 0;
              if (isRail || isRung) color = isRail ? [150, 108, 60] : [190, 140, 80];
              if (x === 2 || x === 13) color = mix(color, [30, 20, 12], 0.4);
            } // Dale's rope ladder
          } else if (
            isFloorAt(tx - 1, ty) ||
            isFloorAt(tx + 1, ty) ||
            isFloorAt(tx, ty - 1) ||
            isFloorAt(tx - 1, ty + 1) ||
            isFloorAt(tx + 1, ty + 1)
          ) {
            // rock at a floor's side or foot: its rim
            color = mix([62, 44, 28], [44, 30, 20], smooth(X, Y, 5, 4429));
            const isRim = (isFloorAt(tx - 1, ty) && x < 2) || (isFloorAt(tx + 1, ty) && x > T - 3) || (isFloorAt(tx, ty - 1) && y < 2);
            if (isRim) color = [96, 70, 46];
          } else color = mix([26, 18, 12], [36, 26, 18], smooth(X, Y, 9, 4430)); // the dark of the rock
        } else if (tile === '=') {
          const stepY = Y % 5;
          color = stepY === 4 ? [56, 40, 26] : stepY === 0 ? [150, 116, 80] : [118, 88, 58];
          if (x < 2 || x > T - 3) color = [74, 54, 36];
        } else {
          // packed earth: worn paler where people walk, pebbles, cracks
          color = mix([104, 76, 48], [140, 108, 70], smooth(X, Y, 14, 4431) * 0.9);
          if (hash(X >> 1, Y >> 1, 4432) < 0.02) color = [66, 48, 32];
          if (hash(X, Y, 4433) < 0.01) color = [150, 120, 84];
          if (Math.abs(smooth(X * 1.2, Y, 13, 4434) - 0.5) < 0.005 && smooth(X, Y, 30, 4435) > 0.5) color = mix(color, [72, 52, 34], 0.6);
          if (tileAt(tx, ty - 1) === 'W' && y < 5) color = mix(color, [30, 20, 12], 0.45 - y * 0.08); // the wall's shadow
        }
        if (tile !== 'W') {
          let heap = 0,
            slope = 0;
          for (const [px, py] of info.pileList) {
            if (Math.abs(px - X) > 26 || Math.abs(py - Y) > 26) continue;
            const weight = Math.exp(-(((X + 0.5 - px) / 11) ** 2 + ((Y + 0.5 - py) / 9) ** 2));
            heap += weight;
            slope += weight * (X + 0.5 - px + (Y + 0.5 - py) * 1.3);
          } // a heap of sand that fell from above, lit from its top
          if (heap > 0.42) {
            const height = 1 - Math.exp(-(heap - 0.42) * 2.2),
              light = Math.max(-1, Math.min(1, -slope / (heap * 14)));
            color = mix([168, 118, 54], [255, 228, 146], Math.max(0, Math.min(1, height * 0.75 + light * 0.35 + 0.1)));
            if (Math.sin(heap * 12 + slope * 0.05) > 0.92) color = mix(color, [206, 156, 78], 0.4);
            if (heap < 0.52) color = mix(color, [110, 76, 40], 0.55);
          }
        }
        for (const mound of info.mounds)
          if (Math.abs(mound.x - tx) <= 1 && Math.abs(mound.y - ty) <= 1) {
            // a dig mound: a heap of loose earth in rings, a dark hole at its top
            const cx = mound.x * T + 8,
              cy = mound.y * T + 8,
              dx = X + 0.5 - cx,
              dy = (Y + 0.5 - cy) * 1.25,
              distance = Math.hypot(dx, dy);
            if (distance >= 15) continue;
            const height = 1 - distance / 15;
            color = mix([120, 84, 50], [196, 150, 96], height * 0.85 + (dx < 0 && dy < 0 ? 0.12 : -0.05));
            if (Math.sin(distance * 1.25 - Math.atan2(dy, dx) * 0.9) > 0.6) color = mix(color, [90, 62, 36], 0.55);
            if (distance > 13.5) color = [58, 40, 24];
            if (distance < 3.6) color = distance < 2.2 ? [28, 18, 10] : [70, 48, 28];
            if (dy > 8 && distance > 12) color = mix(color, [40, 26, 14], 0.5);
          }
        // the light: dark tunnels, warm pools round the lanterns and under the falling sand
        let light = 0.42;
        for (const [lx, ly, lightRadius, , strength] of info.lights) {
          const distance = Math.hypot(X - lx, Y - ly);
          if (distance < lightRadius) light += strength * (1 - distance / lightRadius) ** 1.6;
        }
        color = [Math.min(255, color[0] * light * 1.08), Math.min(255, color[1] * light), Math.min(255, color[2] * light * 0.9)];
        for (const [lanternX, lanternY] of info.lanterns) {
          const lx = lanternX * T + 8,
            ly = lanternY * T + 4,
            dx = X - lx,
            dy = Y - ly;
          if (Math.abs(dx) < 3 && dy > -1 && dy < 9)
            color =
              (dy > 5 && Math.abs(dx) < 2) || Math.abs(dx) === 2
                ? [40, 30, 24]
                : dy < 1
                  ? [60, 46, 36]
                  : Math.abs(dx) < 1 && dy < 4
                    ? [255, 244, 190]
                    : [255, 176, 70];
        } // the lantern: an iron cage, the flame
      }
      set(X, Y, color);
    }
}
// the gym's architecture objects (grow: they scale with the room), sized to their footprint
const GYMPIECES = new Map();
/** The canvas of a gym's architecture object (a wall fan, turbine, big stair, gauge tanks, ladder, nest, stairs down, crown or
 * fan pillar) at its footprint, cached by kind and size. */
function gymPiece(object) {
  const key = `${object.kind}:${object.w}x${object.h}`;
  if (GYMPIECES.has(key)) return GYMPIECES.get(key);
  const W = (object.w || 1) * T,
    H = (object.h || 1) * T,
    painter = sprite(W, H),
    gold = [214, 172, 66],
    darkGold = [150, 110, 40],
    ink = [40, 44, 54];
  // a fan's square frame: an ink edge, two stone bands, gold corners, a dark round hole with a grey rim
  const frame = (x0, y0, w, h) => {
    painter.rect(x0, y0, w, h, ink);
    painter.rect(x0 + 2, y0 + 2, w - 4, h - 4, [158, 152, 134]);
    painter.rect(x0 + 4, y0 + 4, w - 8, h - 8, [128, 124, 110]);
    for (const [cx, cy, stepX, stepY] of [
      [x0 + 3, y0 + 3, 1, 1],
      [x0 + w - 4, y0 + 3, -1, 1],
      [x0 + 3, y0 + h - 4, 1, -1],
      [x0 + w - 4, y0 + h - 4, -1, -1],
    ])
      for (let i = 0; i < 9; i++) for (let j = 0; j < 9 - i; j++) painter.put(cx + stepX * i, cy + stepY * j, i + j > 6 ? darkGold : gold);
    const radius = Math.min(w, h) * 0.4,
      midX = x0 + w / 2,
      midY = y0 + h / 2;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const distance = Math.hypot(x0 + x - midX, y0 + y - midY);
        if (distance < radius + 2 && distance >= radius) painter.put(x0 + x, y0 + y, [90, 88, 80]);
        else if (distance < radius) painter.put(x0 + x, y0 + y, [36, 40, 50]);
      }
  };
  if (object.kind === 'wallfan' || object.kind === 'turbine') frame(0, 0, W, H);
  else if (object.kind === 'bigstair') {
    const railWidth = 5;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const isEdge = x < railWidth || x >= W - railWidth;
        painter.put(
          x,
          y,
          isEdge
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
  } else if (object.kind === 'salttanks') {
    // Saltreach Gym: the gauge tanks on the wall over the dais: a riveted steel panel, three glass tubes
    // in brass caps, piped in their basins' colours (blue, green, red) along the top and down to the floor; ow.js fills the tubes live
    const PIPE_COLORS = [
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
        const isEdge = x < 8 || x >= W - 8 || y < 10 || y >= H - 14;
        painter.put(x, y, isEdge ? [60, 64, 72] : (x + y) % 23 === 0 ? [112, 118, 126] : [128, 134, 142]);
        if (!isEdge && (x - 9) % 14 === 0 && (y - 13) % 12 === 0) painter.put(x, y, [200, 204, 210]);
      } // the panel, its rivets
    for (let i = 0; i < 3; i++) {
      const cx = Math.round((W * (i + 1)) / 4),
        tubeTop = 18,
        tubeBottom = H - 26,
        pipe = PIPE_COLORS[i];
      for (let y = 0; y < 8; y++)
        for (let x = cx - 3; x <= cx + 3; x++) painter.put(x, y, x === cx - 3 || x === cx + 3 ? pipe[0] : x === cx - 1 ? pipe[2] : pipe[1]); // its pipe from the top
      for (let x = Math.min(cx, W / 2); x <= Math.max(cx, W / 2); x++)
        for (let y = 2; y < 8; y++) painter.put(x, y, y === 2 || y === 7 ? pipe[0] : y === 4 ? pipe[2] : pipe[1]);
      for (let y = H - 14; y < H; y++)
        for (let x = cx - 3; x <= cx + 3; x++) painter.put(x, y, x === cx - 3 || x === cx + 3 ? pipe[0] : x === cx - 1 ? pipe[2] : pipe[1]); // and down to the floor
      for (let y = tubeTop - 6; y < tubeBottom + 6; y++)
        for (let x = cx - 9; x <= cx + 8; x++) {
          const isCap = y < tubeTop - 1 || y >= tubeBottom + 1,
            isGlass = !isCap && (x < cx - 6 || x > cx + 5);
          painter.put(
            x,
            y,
            isCap
              ? x === cx - 9 || x === cx + 8 || y === tubeTop - 6 || y === tubeBottom + 5
                ? [90, 64, 24]
                : y % 3 === 0
                  ? [236, 200, 110]
                  : [196, 156, 70]
              : isGlass
                ? x === cx - 9 || x === cx + 8
                  ? [40, 50, 60]
                  : [190, 226, 236]
                : [34, 46, 56],
          );
        }
    }
  } // the tube: brass caps, glass, dark inside
  else if (object.kind === 'fenladder') {
    // Fenmoor Gym: a wooden ladder, two rails and rungs
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const isRail = x < 3 || x >= W - 3;
        if (isRail) painter.put(x, y, x === 0 || x === W - 1 ? [40, 24, 12] : [132, 92, 52]);
        else if (y % 6 < 2) painter.put(x, y, y % 6 === 0 ? [168, 120, 70] : [70, 44, 22]);
      }
  } else if (object.kind === 'fennest') {
    // Bram's nest: a ring of woven twigs round a bed of big leaves, a warm light in the middle
    const cx = W / 2,
      cy = H / 2,
      rx = W / 2 - 1,
      ry = H / 2 - 1;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const radial = Math.hypot((x - cx) / rx, (y - cy) / ry);
        if (radial > 1) continue;
        const angle = Math.atan2((y - cy) / ry, (x - cx) / rx);
        let color;
        if (radial > 0.86) {
          const isTwig = Math.sin(angle * 40 + radial * 30) > 0.2;
          color = isTwig ? [120, 80, 44] : [74, 48, 24];
          if (Math.sin(angle * 13 - radial * 20) > 0.85) color = [156, 110, 64];
        } // the twig rim
        else if (radial > 0.42) {
          const leafBand = ((angle * 9) / Math.PI + radial * 3) % 2,
            isVein = Math.abs((((angle * 9) / Math.PI) % 1) - 0.5) < 0.04;
          color = isVein
            ? [96, 150, 40]
            : leafBand < 1
              ? mix([128, 190, 60], [170, 214, 86], radial)
              : mix([96, 160, 44], [140, 196, 70], radial);
        } // big leaves round the bed
        else color = mix([250, 226, 150], [214, 176, 100], radial / 0.42); // the warm middle
        painter.put(x, y, color);
      }
  } else if (object.kind === 'stairdown') {
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const step = Math.floor(y / 4),
          inset = step;
        painter.put(
          x,
          y,
          x < inset || x >= W - inset ? [120, 128, 146] : y % 4 === 3 ? [80, 88, 110] : mix([240, 242, 248], [150, 160, 184], y / H),
        );
      }
  } else if (object.kind === 'crown') {
    const cx = W / 2,
      cy = H / 2,
      rx = W / 2 - 1,
      ry = H / 2 - 1;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const radial = Math.hypot((x - cx) / rx, (y - cy) / ry);
        if (radial > 1) continue;
        let color =
          radial > 0.93
            ? gold
            : radial > 0.88
              ? [244, 244, 248]
              : radial > 0.6
                ? Math.abs(smooth(x, y * 1.3, 6, 2106) - 0.5) < 0.03
                  ? [206, 206, 214]
                  : [238, 238, 244]
                : radial > 0.54
                  ? gold
                  : [242, 242, 246];
        if (radial > 0.6 && radial <= 0.88 && Math.abs(((Math.atan2(y - cy, x - cx) * 6) / Math.PI) % 1) < 0.04) color = [214, 214, 222];
        painter.put(x, y, color);
      }
    const crownWidth = W * 0.34,
      crownHeight = H * 0.26,
      crownX = cx - crownWidth / 2,
      crownY = cy - crownHeight / 2; // the gold crown in the middle
    for (let y = 0; y < crownHeight; y++)
      for (let x = 0; x < crownWidth; x++) {
        const u = x / crownWidth,
          v = y / crownHeight,
          peakLine = 0.55 - 0.5 * Math.abs(Math.sin(u * Math.PI * 2.5));
        if (v > peakLine || v > 0.62)
          painter.put(crownX + x, crownY + y, v > 0.82 ? darkGold : y % 3 === 0 && v > 0.66 ? [250, 220, 120] : gold);
      }
  } else if (object.kind === 'fanpillar') {
    const headHeight = Math.round(Math.min(W, H * 0.6));
    for (let y = headHeight; y < H; y++)
      for (let x = 2; x < W - 2; x++)
        painter.put(
          x,
          y,
          x === 2 || x === W - 3
            ? [140, 150, 170]
            : x > W * 0.3 && x < W * 0.7 && y > headHeight + 4 && y < H - 6
              ? [150, 186, 226]
              : [236, 238, 244],
        );
    for (let x = 0; x < W; x++) for (let y = H - 5; y < H; y++) painter.put(x, y, [248, 250, 254]);
    frame(0, 0, W, headHeight);
  }
  const canvas = painter.done();
  GYMPIECES.set(key, canvas);
  return canvas;
}
/** Paints one tile of a sky hall (Corriden Gym before its Gemini replica): cloud islands over open sky. */
function paintSkyHall(map, set, tx, ty, tile) {
  const isIsland = (x, y) => {
    const here = map.at(x, y);
    return here === '_' || here === 'D';
  };
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const X = tx * T + x,
        Y = ty * T + y;
      // rounded island corners: outside a 6-pixel radius at an outer corner the sky shows
      const cornerRadius = 6,
        cornerX =
          !isIsland(tx - 1, ty) && x < cornerRadius
            ? cornerRadius
            : !isIsland(tx + 1, ty) && x > T - 1 - cornerRadius
              ? T - 1 - cornerRadius
              : null,
        cornerY =
          !isIsland(tx, ty - 1) && y < cornerRadius
            ? cornerRadius
            : !isIsland(tx, ty + 1) && y > T - 1 - cornerRadius
              ? T - 1 - cornerRadius
              : null;
      const isCorner =
        tile !== 'V' &&
        cornerX != null &&
        cornerY != null &&
        Math.hypot(x - cornerX, y - cornerY) > cornerRadius &&
        map.at(tx, ty + 1) !== 'W' &&
        tile !== 'D';
      if (tile === 'V' || isCorner) {
        const depth = Y / (map.h * T),
          noise = smooth(X, Y * 2, 34, 1201),
          noise2 = smooth(X + 400, Y * 2.4, 18, 1202);
        let color = mix([118, 176, 236], [64, 112, 190], depth * 0.8);
        if (noise > 0.62) color = mix(color, [226, 238, 250], Math.min(1, (noise - 0.62) * 5) * 0.55);
        if (noise2 > 0.7) color = mix(color, [236, 244, 252], (noise2 - 0.7) * 2);
        // the island above: its underside (puffy, shaded) and its shadow on the sky below
        let islandAbove = 0;
        for (let k = 1; k <= 22; k++) {
          const probeY = Y - k;
          if (probeY < 0) break;
          if (isIsland(Math.floor(X / T), Math.floor(probeY / T))) {
            islandAbove = k;
            break;
          }
        }
        const bump = Math.round(Math.sin(X * 0.4) * 1.5 + Math.sin(X * 0.13 + ty) * 1.5);
        if (islandAbove && islandAbove <= 9 + bump)
          color = islandAbove <= 2 ? [196, 212, 232] : islandAbove <= 5 + bump ? [168, 188, 220] : [140, 162, 204];
        else if (islandAbove && islandAbove <= 22) color = mix(color, [30, 60, 120], 0.35 * (1 - (islandAbove - 9) / 13));
        if (islandAbove && islandAbove === 10 + bump) color = [96, 120, 170];
        // the sides of an island: a soft rim on the open sky beside it
        for (const side of [-1, 1])
          for (let k = 1; k <= 3; k++)
            if (isIsland(Math.floor((X + side * k) / T), ty)) {
              color = mix(color, [210, 224, 242], 0.5 - k * 0.12);
              break;
            }
        set(X, Y, color);
        continue;
      }
      // a cloud island's top: soft whites, puff outlines, a bright rim where the sky begins
      const noise = smooth(X, Y, 9, 1203),
        isPuff = (Math.floor(X / 8 + Math.sin(Y * 0.5)) + Math.floor(Y / 6)) % 3 === 0 && noise > 0.55;
      let color = noise < 0.35 ? [222, 232, 246] : noise < 0.7 ? [236, 242, 252] : [246, 250, 255];
      if (isPuff) color = [210, 222, 240];
      const isNorthEdge = !isIsland(tx, ty - 1) && y < 3,
        isSouthEdge = !isIsland(tx, ty + 1) && y > T - 4,
        isWestEdge = !isIsland(tx - 1, ty) && x < 2,
        isEastEdge = !isIsland(tx + 1, ty) && x > T - 3;
      if (isSouthEdge) color = y === T - 1 ? [150, 170, 206] : [190, 206, 230];
      else if (isNorthEdge) color = y === 0 ? [176, 196, 226] : [255, 255, 255];
      else if (isWestEdge || isEastEdge) color = [200, 214, 236];
      if (map.at(tx, ty - 1) === 'W' && y < 4) color = mix(color, [60, 80, 120], 0.3 - y * 0.07);
      if (tile === 'D' && y > 3) color = mix(color, [180, 140, 90], 0.5);
      set(X, Y, color);
    }
}
// a wind lane / conveyor tile (chevrons pointing its way) or a teleport pad (a glowing ring)
function paintPusher(map, set, tx, ty, tile) {
  const isBelt = map.floor === 'steel',
    isWind = map.floor === 'sky';
  for (let y = 0; y < T; y++)
    for (let x = 0; x < T; x++) {
      const X = tx * T + x,
        Y = ty * T + y;
      if (tile === '*') {
        const distance = Math.hypot(x - 7.5, y - 7.5);
        set(
          X,
          Y,
          distance < 3
            ? [255, 255, 255]
            : distance < 5
              ? [210, 160, 240]
              : distance < 7
                ? [150, 90, 200]
                : distance < 8
                  ? [60, 30, 90]
                  : (FLOORS[map.floor] || FLOORS.stone)[1],
        );
        continue;
      }
      const [dx, dy] = { '>': [1, 0], '<': [-1, 0], '^': [0, -1], v: [0, 1] }[tile];
      const along = dx ? (dx > 0 ? x : 15 - x) : dy > 0 ? y : 15 - y,
        across = dx ? y : x;
      const isChevron = (along + Math.abs(across - 7.5)) % 8 < 2;
      set(
        X,
        Y,
        isBelt
          ? across === 0 || across === 15
            ? [40, 44, 52]
            : isChevron
              ? [240, 200, 72]
              : [70, 76, 88]
          : isWind
            ? isChevron
              ? [255, 255, 255]
              : [180, 210, 240]
            : isChevron
              ? [255, 240, 200]
              : [160, 150, 140],
      );
    }
}
// (a room's piece from roomart.js, in the town's own colour where the piece takes one; 2 px clear of a room's side walls)
function roomSprite(kind, map) {
  const roomArt = roomPixels(kind, TOWN_TONE[String(map.id).split('_')[0]]);
  if (!roomArt) return null;
  const painter = sprite(roomArt.w, roomArt.h);
  painter.d.set(roomArt.data);
  const canvas = painter.done();
  canvas.inset = 2;
  return canvas;
}
/** The canvas of a piece of furniture by kind ('bed', 'table'... or a room's own piece, 'counter_healing'); null for a kind it
 * does not know. Some canvases carry ox: how far left of the object's left edge they are drawn, in px (negative: right). */
function furnSprite(kind) {
  const makeSprite = (width, height) => sprite(width, height);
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
    const painter = makeSprite(16, 30);
    painter.rect(0, 0, 16, 30, PALETTE.ink);
    painter.rect(1, 1, 14, 28, WOOD[2]);
    painter.rect(2, 2, 12, 7, [248, 244, 236]);
    painter.rect(2, 10, 12, 18, [74, 122, 208]);
    painter.rect(2, 10, 12, 3, [106, 154, 232]);
    return painter.done();
  }
  if (kind === 'table') {
    const painter = makeSprite(32, 22);
    painter.rect(0, 2, 32, 14, PALETTE.ink);
    painter.rect(1, 3, 30, 10, WOOD[3]);
    painter.rect(1, 13, 30, 2, WOOD[1]);
    painter.rect(2, 15, 3, 7, WOOD[1]);
    painter.rect(27, 15, 3, 7, WOOD[1]);
    return painter.done();
  }
  if (kind === 'tv') {
    const painter = makeSprite(16, 22);
    painter.rect(1, 2, 14, 12, PALETTE.ink);
    painter.rect(2, 3, 12, 9, [58, 74, 90]);
    painter.rect(3, 4, 5, 2, [106, 138, 170]);
    painter.rect(0, 14, 16, 8, WOOD[1]);
    painter.rect(1, 15, 14, 3, WOOD[2]);
    return painter.done();
  }
  if (kind === 'plant') {
    const painter = makeSprite(14, 22);
    painter.rect(3, 14, 8, 8, [154, 90, 58]);
    painter.rect(1, 4, 12, 11, TREE_PALS[0][2]);
    painter.rect(3, 2, 6, 6, TREE_PALS[0][3]);
    painter.rect(4, 3, 2, 2, TREE_PALS[0][4]);
    return painter.done();
  }
  if (kind === 'shelf') {
    const painter = makeSprite(32, 30);
    painter.rect(0, 0, 32, 30, PALETTE.ink);
    painter.rect(1, 1, 30, 28, WOOD[1]);
    for (const y of [3, 12, 21]) {
      painter.rect(2, y + 7, 28, 1, WOOD[0]);
      for (let x = 3; x < 29; x += 3)
        painter.rect(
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
    return painter.done();
  }
  if (kind === 'rug') {
    const painter = makeSprite(32, 24);
    painter.rect(0, 0, 32, 24, [184, 74, 74]);
    painter.rect(2, 2, 28, 20, [216, 122, 90]);
    painter.rect(5, 5, 22, 14, [184, 74, 74]);
    painter.rect(14, 10, 4, 4, [240, 200, 112]);
    return painter.done();
  }
  if (kind === 'balltable') {
    const painter = makeSprite(32, 22);
    painter.rect(0, 4, 32, 12, PALETTE.ink);
    painter.rect(1, 5, 30, 8, [236, 232, 222]);
    painter.rect(1, 13, 30, 2, [180, 176, 168]);
    painter.rect(2, 15, 3, 7, [120, 120, 128]);
    painter.rect(27, 15, 3, 7, [120, 120, 128]);
    for (const x of [6, 14, 22]) {
      painter.rect(x, 1, 5, 7, PALETTE.ink);
      painter.rect(x + 1, 2, 3, 3, [150, 220, 230]);
      painter.rect(x + 1, 2, 1, 2, [236, 250, 252]);
      painter.rect(x + 1, 5, 3, 2, [120, 126, 140]);
    }
    return painter.done();
  } // (the starters' capsules: glass domes on metal bases, an original design, not Poké Balls)
  if (kind === 'machine') {
    const painter = makeSprite(32, 26);
    painter.rect(0, 2, 32, 24, PALETTE.ink);
    painter.rect(1, 3, 30, 22, [150, 160, 176]);
    painter.rect(1, 3, 30, 3, [196, 204, 216]);
    painter.rect(4, 8, 14, 9, [30, 40, 56]);
    painter.rect(5, 9, 6, 2, [90, 220, 140]);
    painter.rect(5, 12, 9, 1, [90, 220, 140]);
    for (let i = 0; i < 3; i++)
      painter.rect(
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
    return painter.done();
  }
  if (kind === 'counter') {
    const width = 112,
      painter = makeSprite(width, 22);
    painter.rect(0, 2, width, 20, PALETTE.ink);
    painter.rect(1, 3, width - 2, 7, [236, 232, 222]);
    painter.rect(1, 10, width - 2, 11, [200, 72, 64]);
    painter.rect(1, 10, width - 2, 2, [232, 110, 96]);
    for (let x = 8; x < width - 4; x += 16) painter.rect(x, 14, 8, 5, [176, 52, 46]);
    return painter.done();
  }
  if (kind === 'pc') {
    const painter = makeSprite(16, 26);
    painter.rect(0, 0, 16, 26, PALETTE.ink);
    painter.rect(1, 1, 14, 24, [180, 186, 200]);
    painter.rect(3, 3, 10, 8, [40, 60, 90]);
    painter.rect(4, 4, 4, 2, [120, 200, 240]);
    painter.rect(3, 14, 10, 2, [120, 126, 140]);
    painter.rect(5, 19, 6, 3, [90, 220, 140]);
    return painter.done();
  }
  if (kind === 'bench') {
    const painter = makeSprite(32, 14);
    painter.rect(0, 2, 32, 8, PALETTE.ink);
    painter.rect(1, 3, 30, 5, [96, 140, 210]);
    painter.rect(1, 3, 30, 2, [140, 180, 236]);
    painter.rect(2, 10, 3, 4, [80, 80, 90]);
    painter.rect(27, 10, 3, 4, [80, 80, 90]);
    return painter.done();
  }
  if (kind === 'rugc') {
    const painter = makeSprite(80, 48);
    painter.rect(0, 0, 80, 48, [216, 72, 70]);
    painter.rect(3, 3, 74, 42, [240, 236, 228]);
    painter.rect(36, 10, 8, 28, [216, 72, 70]);
    painter.rect(26, 20, 28, 8, [216, 72, 70]);
    return painter.done();
  }
  if (kind === 'shelfl') {
    const painter = makeSprite(32, 18);
    painter.rect(0, 2, 32, 16, PALETTE.ink);
    painter.rect(1, 3, 30, 14, WOOD[2]);
    for (let x = 3; x < 29; x += 4)
      painter.rect(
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
    painter.rect(1, 11, 30, 2, WOOD[1]);
    return painter.done();
  }
  // Corriden Gym's stairs between floors (2026-11-28): cloud-stone steps, up (narrowing to the wall) or down (a dark stairwell)
  if (kind === 'stairup' || kind === 'stairdown') {
    const painter = makeSprite(16, 16),
      isUp = kind === 'stairup';
    painter.rect(0, 0, 16, 16, PALETTE.ink);
    painter.rect(1, 1, 14, 14, isUp ? [150, 170, 206] : [40, 52, 84]);
    for (let step = 0; step < 4; step++) {
      const y = isUp ? 1 + step * 4 : 12 - step * 3,
        stepWidth = isUp ? 14 - (3 - step) * 2 : 14 - step * 3,
        x = 8 - stepWidth / 2;
      painter.rect(x, y, stepWidth, 3, isUp ? [246, 250, 255] : [196, 210, 236]);
      painter.rect(x, y + 3, stepWidth, 1, isUp ? [176, 196, 226] : [92, 110, 150]);
    }
    return painter.done();
  }
  // the great turbine in the middle of the 2F ring: a hub and three broad blades over the open sky
  if (kind === 'turbine') {
    const painter = makeSprite(80, 80),
      cx = 40,
      cy = 40;
    for (let y = 0; y < 80; y++)
      for (let x = 0; x < 80; x++) {
        const dx = x - cx,
          dy = y - cy,
          distance = Math.hypot(dx, dy),
          angle = Math.atan2(dy, dx);
        const isBlade =
          distance > 8 &&
          distance < 37 &&
          [0, 1, 2].some((i) => {
            let angleOff = angle - ((i * 2 * Math.PI) / 3 + 0.3);
            angleOff = Math.atan2(Math.sin(angleOff), Math.cos(angleOff));
            return Math.abs(angleOff) < 0.32 - distance * 0.004;
          });
        if (distance < 9) painter.rect(x, y, 1, 1, distance < 3 ? [240, 138, 58] : distance < 8 ? [196, 204, 220] : PALETTE.ink);
        else if (isBlade)
          painter.rect(x, y, 1, 1, distance > 35 ? PALETTE.ink : (angle + 7) % 2.1 < 0.25 ? [150, 160, 182] : [226, 232, 242]);
        else if (distance > 37.5 && distance < 39.5) painter.rect(x, y, 1, 1, [96, 108, 140]);
      }
    return painter.done();
  }
  if (kind === 'statue') {
    const painter = makeSprite(16, 30);
    painter.rect(2, 22, 12, 8, [120, 120, 130]);
    painter.rect(3, 22, 10, 2, [170, 170, 180]);
    painter.rect(4, 6, 8, 16, [150, 150, 162]);
    painter.rect(5, 2, 6, 6, [170, 170, 182]);
    painter.rect(5, 7, 2, 10, [190, 190, 200]);
    return painter.done();
  }
  if (kind === 'sofa') {
    const painter = makeSprite(32, 20);
    painter.rect(0, 2, 32, 16, PALETTE.ink);
    painter.rect(1, 3, 30, 7, [170, 70, 70]);
    painter.rect(1, 10, 30, 7, [200, 90, 86]);
    painter.rect(1, 3, 3, 14, [150, 60, 60]);
    painter.rect(28, 3, 3, 14, [150, 60, 60]);
    painter.rect(5, 11, 10, 1, [230, 130, 120]);
    painter.rect(17, 11, 10, 1, [230, 130, 120]);
    painter.rect(2, 17, 2, 3, WOOD[0]);
    painter.rect(28, 17, 2, 3, WOOD[0]);
    return painter.done();
  }
  if (kind === 'stove') {
    const painter = makeSprite(32, 26);
    painter.rect(0, 2, 32, 24, PALETTE.ink);
    painter.rect(1, 3, 30, 22, [220, 222, 228]);
    painter.rect(1, 3, 30, 6, [180, 184, 192]);
    for (const x of [4, 12, 20]) {
      painter.rect(x, 4, 6, 4, [60, 60, 66]);
      painter.rect(x + 2, 5, 2, 2, [230, 90, 40]);
    }
    painter.rect(4, 12, 24, 10, [150, 154, 162]);
    painter.rect(5, 13, 22, 3, [190, 194, 202]);
    return painter.done();
  }
  if (kind === 'fridge') {
    const painter = makeSprite(16, 30);
    painter.rect(0, 0, 16, 30, PALETTE.ink);
    painter.rect(1, 1, 14, 28, [236, 240, 246]);
    painter.rect(1, 11, 14, 1, [170, 176, 186]);
    painter.rect(12, 4, 1, 5, [150, 156, 166]);
    painter.rect(12, 14, 1, 8, [150, 156, 166]);
    painter.rect(3, 4, 4, 3, [240, 180, 80]);
    return painter.done();
  }
  if (kind === 'fireplace') {
    const painter = makeSprite(32, 30);
    painter.rect(0, 0, 32, 30, PALETTE.ink);
    painter.rect(1, 1, 30, 29, STONE[1]);
    for (let y = 2; y < 29; y += 5) for (let x = 2 + (y % 10 ? 0 : 4); x < 30; x += 8) painter.rect(x, y, 7, 4, STONE[2]);
    painter.rect(8, 12, 16, 17, [30, 20, 18]);
    painter.rect(10, 22, 12, 5, [240, 120, 40]);
    painter.rect(12, 19, 8, 4, [250, 200, 80]);
    painter.rect(0, 9, 32, 3, WOOD[1]);
    return painter.done();
  }
  if (kind === 'dining') {
    const painter = makeSprite(48, 30);
    painter.rect(4, 6, 40, 16, PALETTE.ink);
    painter.rect(5, 7, 38, 12, WOOD[3]);
    painter.rect(5, 19, 38, 2, WOOD[1]);
    painter.rect(8, 21, 3, 9, WOOD[1]);
    painter.rect(37, 21, 3, 9, WOOD[1]);
    for (const x of [10, 22, 34]) {
      painter.rect(x, 0, 6, 6, WOOD[1]);
      painter.rect(x + 1, 1, 4, 3, WOOD[2]);
      painter.rect(x + 1, 9, 4, 3, [244, 244, 240]);
    }
    return painter.done();
  }
  if (kind === 'vase') {
    const painter = makeSprite(12, 22);
    painter.rect(3, 12, 6, 10, [80, 110, 190]);
    painter.rect(4, 13, 2, 7, [140, 170, 230]);
    painter.rect(2, 4, 8, 8, TREE_PALS[0][2]);
    for (const [x, y, color] of [
      [3, 3, [240, 80, 90]],
      [7, 2, [248, 216, 72]],
      [5, 6, [250, 250, 240]],
    ])
      painter.rect(x, y, 2, 2, color);
    return painter.done();
  }
  if (kind === 'brazier') {
    const painter = makeSprite(16, 26);
    painter.rect(6, 12, 4, 14, [60, 50, 44]);
    painter.rect(2, 8, 12, 5, [120, 90, 40]);
    painter.rect(3, 9, 10, 2, [200, 160, 60]);
    painter.rect(5, 2, 6, 7, [240, 120, 40]);
    painter.rect(6, 0, 4, 5, [255, 210, 90]);
    return painter.done();
  }
  if (kind === 'carpet') {
    const painter = makeSprite(48, 230);
    painter.rect(0, 0, 48, 230, [150, 30, 40]);
    painter.rect(3, 0, 42, 230, [200, 50, 56]);
    painter.rect(6, 0, 2, 230, [240, 200, 90]);
    painter.rect(40, 0, 2, 230, [240, 200, 90]);
    return painter.done();
  }
  if (kind === 'mat') {
    const painter = makeSprite(32, 16);
    painter.rect(2, 3, 28, 11, [90, 122, 74]);
    painter.rect(4, 5, 24, 7, [122, 154, 90]);
    return painter.done();
  }
  // the healing house, the store and your home (the Gemini replicas, Sondre 2026-11-30): their own pieces
  const SAGE = [
      [78, 104, 72],
      [118, 150, 112],
      [150, 180, 140],
      [196, 214, 180],
    ],
    ORANGE = [
      [150, 70, 20],
      [222, 120, 36],
      [244, 150, 60],
      [250, 196, 120],
    ],
    CREAM = [236, 226, 196];
  const pot = (painter, x, y) => {
    painter.rect(x, y, 10, 9, PALETTE.ink);
    painter.rect(x + 1, y + 1, 8, 7, [176, 92, 56]);
    painter.rect(x, y, 10, 2, [204, 118, 72]);
    painter.rect(x + 1, y + 6, 8, 2, [140, 70, 40]);
  };
  // seven fronds fanning up from (cx, bottom); top is not used
  const fronds = (painter, cx, top, bottom) => {
    for (const [dx, length] of [
      [-5, 8],
      [-3, 11],
      [0, 13],
      [3, 11],
      [5, 8],
      [-1, 9],
      [2, 9],
    ])
      for (let k = 0; k < length; k++) {
        const px = cx + Math.round(((dx * k) / length) * 1.2),
          py = bottom - k;
        painter.rect(px, py, 2, 1, k > length - 3 ? TREE_PALS[0][4] : k % 2 ? TREE_PALS[0][2] : TREE_PALS[0][3]);
      }
  };
  if (kind === 'plant_healing' || kind === 'plant_store' || kind === 'plant_home') {
    const painter = makeSprite(16, 28);
    fronds(painter, 7, 2, 18);
    pot(painter, 3, 18);
    return painter.done();
  } // a leafy plant in a terracotta pot
  if (kind === 'counter_healing') {
    const width = 112,
      painter = makeSprite(width, 38); // the sage counter, turning up at its right end; a glass dome with a seedling, jars, papers
    painter.rect(0, 16, width, 22, PALETTE.ink);
    painter.rect(1, 17, width - 2, 6, SAGE[3]);
    painter.rect(1, 23, width - 2, 14, SAGE[2]);
    painter.rect(1, 23, width - 2, 1, SAGE[1]);
    for (let x = 4; x < width - 18; x += 16) {
      painter.rect(x, 26, 12, 9, SAGE[1]);
      painter.rect(x + 1, 27, 10, 7, CREAM);
    }
    painter.rect(46, 29, 3, 3, SAGE[0]);
    painter.rect(width - 17, 0, 17, 38, PALETTE.ink);
    painter.rect(width - 16, 1, 15, 8, SAGE[3]);
    painter.rect(width - 16, 9, 15, 28, SAGE[2]);
    painter.rect(width - 14, 3, 10, 5, CREAM);
    painter.rect(width - 13, 4, 8, 1, [140, 120, 90]);
    painter.rect(66, 7, 12, 12, PALETTE.ink);
    painter.rect(67, 8, 10, 10, [200, 230, 236]);
    painter.rect(68, 9, 3, 4, [240, 252, 255]);
    painter.rect(71, 12, 2, 5, [80, 140, 60]);
    painter.rect(69, 11, 3, 2, [110, 170, 80]);
    painter.rect(72, 10, 3, 2, [110, 170, 80]);
    painter.rect(64, 17, 16, 2, [150, 110, 60]); // (the glass dome right of the nurse, so she shows)
    for (const [x, color] of [
      [8, [200, 150, 60]],
      [16, [150, 200, 210]],
      [24, [170, 110, 160]],
    ]) {
      painter.rect(x, 10, 6, 8, PALETTE.ink);
      painter.rect(x + 1, 12, 4, 5, color);
      painter.rect(x + 1, 11, 4, 1, [140, 100, 60]);
    }
    painter.rect(84, 13, 8, 5, [244, 240, 228]);
    painter.rect(85, 14, 6, 1, [150, 150, 140]);
    painter.rect(92, 11, 4, 7, [120, 160, 110]);
    return painter.done();
  }
  if (kind === 'pc_healing') {
    const painter = makeSprite(16, 30); // a wooden cabinet with a glowing screen on it: where you keep your Pokémon
    painter.rect(0, 12, 16, 18, PALETTE.ink);
    painter.rect(1, 13, 14, 16, WOOD[2]);
    painter.rect(1, 13, 14, 2, WOOD[3]);
    painter.rect(3, 17, 10, 4, WOOD[1]);
    painter.rect(3, 23, 10, 4, WOOD[1]);
    painter.rect(7, 18, 2, 1, [220, 190, 90]);
    painter.rect(7, 24, 2, 1, [220, 190, 90]);
    painter.rect(2, 1, 12, 12, PALETTE.ink);
    painter.rect(3, 2, 10, 8, [60, 90, 80]);
    painter.rect(4, 3, 8, 5, [120, 220, 190]);
    painter.rect(4, 3, 3, 1, [220, 255, 240]);
    painter.rect(5, 10, 6, 2, [150, 150, 140]);
    return painter.done();
  }
  if (kind === 'bench_healing') {
    const painter = makeSprite(32, 16);
    painter.rect(0, 2, 32, 10, PALETTE.ink);
    painter.rect(1, 3, 30, 8, [110, 124, 150]);
    painter.rect(1, 3, 30, 3, [150, 162, 186]);
    painter.rect(15, 4, 1, 6, [90, 102, 128]);
    painter.rect(2, 12, 3, 4, WOOD[0]);
    painter.rect(27, 12, 3, 4, WOOD[0]);
    return painter.done();
  }
  if (kind === 'rugc_healing') {
    const painter = makeSprite(80, 48);
    painter.rect(0, 0, 80, 48, [96, 130, 84]);
    painter.rect(2, 2, 76, 44, CREAM);
    painter.rect(4, 4, 72, 40, [140, 176, 120]);
    painter.rect(6, 6, 68, 36, [126, 162, 108]); // the leaf rug
    for (let y = 0; y < 48; y++)
      for (let x = 0; x < 80; x++) {
        const tilt = -0.55,
          along = (x - 40) * Math.cos(tilt) - (y - 24) * Math.sin(tilt),
          across = (x - 40) * Math.sin(tilt) + (y - 24) * Math.cos(tilt),
          lengthwise = along / 17,
          halfWidth = 7.5 * Math.max(0, 1 - lengthwise * lengthwise) ** 0.8; // (a pointed leaf, tilted, with its midrib and veins)
        if (Math.abs(lengthwise) < 1 && Math.abs(across) < halfWidth)
          painter.rect(
            x,
            y,
            1,
            1,
            Math.abs(across) > halfWidth - 1
              ? [100, 84, 46]
              : Math.abs(across) < 0.6 ||
                  (Math.abs((((along - Math.abs(across) * 1.1) % 6) + 6) % 6) < 0.8 && Math.abs(across) < halfWidth - 2)
                ? [126, 104, 58]
                : [176, 152, 92],
          );
        else if (lengthwise >= 1 && lengthwise < 1.25 && Math.abs(across) < 0.7) painter.rect(x, y, 1, 1, [100, 84, 46]);
      }
    return painter.done();
  }
  if (kind === 'counter_store') {
    const width = 48,
      painter = makeSprite(width, 34); // the orange and cream counter, turning up at its right end, a till on it
    painter.rect(0, 12, width, 22, PALETTE.ink);
    painter.rect(1, 13, width - 2, 6, CREAM);
    painter.rect(1, 19, width - 2, 14, ORANGE[1]);
    painter.rect(1, 19, width - 2, 2, ORANGE[2]);
    for (let x = 3; x < width - 16; x += 11) painter.rect(x, 22, 9, 9, ORANGE[2]);
    painter.rect(width - 15, 0, 15, 34, PALETTE.ink);
    painter.rect(width - 14, 1, 13, 10, CREAM);
    painter.rect(width - 14, 11, 13, 22, ORANGE[1]);
    painter.rect(width - 12, 14, 9, 16, ORANGE[2]);
    painter.rect(width - 13, 2, 9, 7, [110, 110, 120]);
    painter.rect(width - 12, 3, 7, 3, [200, 220, 200]);
    painter.rect(width - 11, 7, 2, 1, [240, 200, 80]);
    return painter.done();
  }
  // a row of jars 5 px apart, their colours picked by x and variant
  const jars = (painter, x0, y0, width, variant) => {
    for (let x = x0; x < x0 + width - 4; x += 5) {
      const color = [
        [200, 60, 50],
        [90, 150, 70],
        [230, 180, 60],
        [120, 100, 170],
        [210, 120, 50],
      ][(Math.floor(x / 5) * 3 + variant) % 5];
      painter.rect(x, y0, 4, 6, PALETTE.ink);
      painter.rect(x + 1, y0 + 2, 2, 3, color);
      painter.rect(x + 1, y0 + 1, 2, 1, [200, 180, 140]);
    }
  };
  if (kind === 'shelf_store') {
    const painter = makeSprite(32, 36);
    painter.rect(0, 2, 32, 34, PALETTE.ink);
    painter.rect(1, 3, 30, 32, WOOD[1]); // tall shelves of jars, bottles and sacks, baskets on top
    for (const y of [5, 15, 25]) {
      painter.rect(2, y + 8, 28, 2, WOOD[0]);
      jars(painter, 3, y + 1, 28, y);
    }
    for (const x of [2, 12, 22]) {
      painter.rect(x, 0, 9, 5, PALETTE.ink);
      painter.rect(x + 1, 1, 7, 3, [196, 160, 100]);
      painter.rect(x + 1, 1, 7, 1, [220, 190, 130]);
    }
    return painter.done();
  }
  if (kind === 'shelfl_store') {
    const painter = makeSprite(32, 22);
    painter.rect(0, 2, 32, 20, PALETTE.ink);
    painter.rect(1, 3, 30, 18, ORANGE[1]);
    painter.rect(1, 3, 30, 2, ORANGE[3]);
    painter.rect(3, 6, 26, 6, [90, 60, 40]);
    jars(painter, 4, 6, 26, 1);
    painter.rect(3, 13, 26, 6, [90, 60, 40]);
    jars(painter, 4, 13, 26, 3);
    return painter.done();
  }
  // Alden's lab (the Gemini replica): bookcases with instruments on top, the white table with three glass jars (the starters: teal
  // glass, silver lids, a glowing seed inside, an original design, no balls), the console, plants in blue-grey pots, the woven mat
  if (kind === 'shelf_lab') {
    const painter = makeSprite(32, 36);
    painter.rect(0, 4, 32, 32, PALETTE.ink);
    painter.rect(1, 5, 30, 30, [150, 100, 56]);
    painter.rect(2, 8, 28, 26, [70, 44, 26]);
    painter.rect(0, 4, 32, 3, WOOD[2]);
    painter.rect(1, 5, 30, 1, WOOD[3]);
    for (const y of [9, 18, 27]) {
      painter.rect(2, y + 7, 28, 2, WOOD[0]);
      for (let x = 3; x < 29; x += 3) {
        if (hash(x, y, 1785) < 0.14) {
          painter.rect(x, y + 3, 5, 4, [232, 226, 206]);
          painter.rect(x, y + 4, 5, 1, [190, 184, 168]);
          x += 3;
          continue;
        }
        const bookHeight = 5 + Math.floor(hash(x, y, 1783) * 3),
          color = [
            [150, 60, 50],
            [60, 100, 150],
            [200, 170, 90],
            [70, 130, 80],
            [120, 70, 130],
            [60, 70, 90],
            [180, 90, 60],
            [40, 110, 110],
          ][Math.floor(hash(x, y, 1784) * 8)];
        painter.rect(x, y + 7 - bookHeight, 2, bookHeight, color);
        painter.rect(x, y + 8 - bookHeight, 2, 1, mix(color, [255, 255, 255], 0.3));
      }
    }
    painter.rect(3, 0, 6, 4, [110, 70, 140]);
    painter.rect(3, 2, 6, 1, [70, 110, 160]);
    painter.rect(12, 1, 3, 3, [120, 120, 130]);
    painter.rect(13, 0, 2, 1, [160, 160, 170]);
    painter.rect(18, 1, 3, 3, [90, 200, 200]);
    painter.rect(19, 0, 1, 1, [200, 240, 240]);
    painter.rect(23, 2, 6, 2, [240, 236, 222]);
    painter.rect(24, 1, 4, 1, [220, 214, 198]);
    return painter.done();
  }
  if (kind === 'balltable_lab') {
    const painter = makeSprite(32, 26);
    painter.rect(0, 8, 32, 10, PALETTE.ink);
    painter.rect(1, 9, 30, 6, [240, 242, 246]);
    painter.rect(1, 9, 30, 1, [255, 255, 255]);
    painter.rect(1, 15, 30, 2, [176, 182, 194]);
    painter.rect(2, 17, 2, 9, [110, 116, 128]);
    painter.rect(28, 17, 2, 9, [110, 116, 128]);
    if (BRAND.pokeBalls) {
      for (const x of [5, 13, 21]) {
        // (in the test below, '(y === -1 && ... && false)' never holds: only the middle row is the ball's black band)
        const drawBall = (cx, cy) => {
          for (let y = -3; y <= 3; y++)
            for (let dx = -3; dx <= 3; dx++) {
              const distanceSq = dx * dx + y * y;
              if (distanceSq > 12) continue;
              painter.put(
                cx + dx,
                cy + y,
                distanceSq > 8
                  ? PALETTE.ink
                  : y === 0 || (y === -1 && Math.abs(dx) <= 1 && false)
                    ? PALETTE.ink
                    : y < 0
                      ? dx < -1 && y < -1
                        ? [250, 120, 110]
                        : [220, 44, 40]
                      : dx < -1
                        ? [255, 255, 255]
                        : [232, 232, 238],
              );
            }
          painter.put(cx, cy, [250, 250, 250]);
          painter.put(cx - 1, cy, PALETTE.ink);
          painter.put(cx + 1, cy, PALETTE.ink);
        };
        drawBall(x + 3, 8);
      }
      return painter.done();
    } // (BRAND: Poké Balls on the table in this build; brand.js)
    for (const x of [5, 13, 21]) {
      painter.rect(x, 3, 7, 10, PALETTE.ink);
      painter.rect(x + 1, 3, 5, 2, [196, 202, 212]);
      painter.rect(x + 1, 3, 5, 1, [236, 240, 246]);
      painter.rect(x + 1, 5, 5, 7, [70, 170, 160]);
      painter.rect(x + 1, 5, 1, 7, [150, 226, 216]);
      painter.rect(x + 3, 7, 2, 3, [200, 255, 170]);
      painter.rect(x + 3, 10, 1, 1, [120, 200, 90]);
      painter.rect(x + 1, 11, 5, 1, [40, 110, 110]);
    }
    return painter.done();
  }
  if (kind === 'machine_lab') {
    const painter = makeSprite(32, 32);
    painter.rect(0, 0, 32, 28, PALETTE.ink);
    painter.rect(1, 1, 30, 26, [204, 208, 200]);
    painter.rect(1, 1, 30, 2, [232, 234, 228]);
    painter.rect(3, 4, 15, 10, [40, 48, 56]);
    painter.rect(4, 5, 13, 8, [50, 90, 100]);
    painter.rect(5, 6, 5, 2, [120, 190, 200]);
    for (const [x, y, color] of [
      [21, 5, [220, 120, 60]],
      [26, 5, [120, 130, 140]],
      [21, 10, [120, 130, 140]],
      [26, 10, [80, 170, 120]],
    ]) {
      painter.rect(x, y, 4, 4, PALETTE.ink);
      painter.rect(x + 1, y + 1, 2, 2, color);
    }
    painter.rect(3, 17, 12, 6, [150, 156, 160]);
    for (let x = 4; x < 14; x += 2) for (const y of [18, 20]) painter.rect(x, y, 1, 1, [236, 236, 230]);
    for (const [i, color] of [
      [0, [220, 70, 70]],
      [1, [230, 110, 170]],
      [2, [80, 130, 220]],
      [3, [80, 180, 110]],
    ]) {
      painter.rect(17 + (i % 2) * 5, 17 + (i >> 1) * 4, 4, 3, color);
    }
    painter.rect(27, 17, 3, 3, [240, 200, 70]);
    painter.rect(1, 25, 30, 2, [150, 154, 150]);
    painter.rect(2, 28, 2, 4, [90, 94, 100]);
    painter.rect(28, 28, 2, 4, [90, 94, 100]);
    return painter.done();
  }
  // a broad-leafed plant in a pot of potColors (dark, mid, light); its canvas has ox 4, which some callers change
  const leafy = (potColors) => {
    const painter = makeSprite(24, 32),
      leafColors = [
        [28, 70, 36],
        [44, 104, 48],
        [70, 140, 60],
        [120, 180, 80],
      ]; // a broad-leafed plant in a blue-grey pot
    for (const [angle, length] of [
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
      const cosAngle = Math.cos(angle),
        sinAngle = Math.sin(angle);
      for (let k = 2; k <= length; k++) {
        const halfWidth = Math.max(0, Math.round(2.6 * Math.sin((Math.PI * k) / (length + 1))));
        for (let j = -halfWidth; j <= halfWidth; j++) {
          const px = Math.round(12 + cosAngle * k - sinAngle * j * 0.8),
            py = Math.round(21 + sinAngle * k + cosAngle * j * 0.8);
          if (px >= 0 && px < 24 && py >= 0) painter.rect(px, py, 1, 1, j === 0 ? leafColors[3] : j > 0 ? leafColors[1] : leafColors[2]);
        }
      }
    }
    painter.rect(7, 21, 10, 10, PALETTE.ink);
    painter.rect(8, 22, 8, 8, potColors[1]);
    painter.rect(7, 21, 10, 2, potColors[2]);
    painter.rect(8, 28, 8, 2, potColors[0]);
    const canvas = painter.done();
    canvas.ox = 4;
    return canvas;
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
    const painter = makeSprite(32, 16);
    painter.rect(1, 2, 30, 13, [120, 92, 54]);
    painter.rect(2, 3, 28, 11, [196, 160, 104]);
    for (let y = 4; y < 13; y++) for (let x = 3; x < 29; x++) if ((x + y) % 3 === 0) painter.rect(x, y, 1, 1, [170, 134, 84]);
    return painter.done();
  }
  // the houses (Gemini's town house template, Wren's house, the post girl's house; Sondre 2026-11-30): their own pieces
  // a row of book spines standing on y, their heights and colours from hash(x, y, seed)
  const books = (painter, x0, x1, y, seed) => {
    for (let x = x0; x < x1; x += 2) {
      const height = 5 + Math.floor(hash(x, y, seed) * 3),
        color = [
          [150, 60, 50],
          [60, 100, 150],
          [200, 170, 90],
          [70, 130, 80],
          [120, 70, 130],
          [60, 70, 90],
          [180, 90, 60],
          [40, 110, 110],
        ][Math.floor(hash(x, y, seed + 1) * 8)];
      painter.rect(x, y - height, 2, height, color);
      painter.rect(x, y - height, 2, 1, mix(color, [255, 255, 255], 0.3));
      painter.rect(x + 1, y - height, 1, height, mix(color, [0, 0, 0], 0.2));
    }
  };
  // a dark bookcase with three shelves of books (a gold cup at the end of the middle one); returns the painter, not yet done
  const bookcase = (width, height, hasTrophy) => {
    const painter = makeSprite(width, height);
    painter.rect(0, 0, width, height, PALETTE.ink);
    painter.rect(1, 1, width - 2, height - 2, [96, 62, 36]);
    painter.rect(1, 1, width - 2, 2, [130, 90, 54]);
    painter.rect(3, 4, width - 6, height - 7, [44, 28, 18]);
    for (let k = 0; k < 3; k++) {
      const y = 4 + Math.round(((k + 1) * (height - 7)) / 3);
      painter.rect(3, y - 1, width - 6, 1, [110, 72, 42]);
      books(painter, 3, hasTrophy && k === 1 ? width - 11 : width - 3, y - 1, 1790 + k);
    }
    if (hasTrophy) {
      const y = 4 + Math.round((2 * (height - 7)) / 3) - 1;
      painter.rect(width - 9, y - 7, 5, 3, [236, 196, 70]);
      painter.rect(width - 8, y - 4, 3, 1, [200, 160, 50]);
      painter.rect(width - 7, y - 3, 1, 2, [200, 160, 50]);
      painter.rect(width - 9, y - 1, 5, 1, [170, 130, 40]);
      painter.rect(width - 10, y - 7, 1, 2, [236, 196, 70]);
      painter.rect(width - 4, y - 7, 1, 2, [236, 196, 70]);
    }
    return painter;
  };
  if (kind === 'shelf_house') {
    const canvas = bookcase(32, 34).done();
    canvas.ox = -4;
    return canvas;
  }
  if (kind === 'shelf_wren') return bookcase(32, 32, true).done();
  if (kind === 'table_house') {
    const painter = makeSprite(32, 30),
      woodColors = [
        [56, 34, 20],
        [90, 58, 34],
        [112, 74, 44],
      ]; // a dark table with two chairs pulled up behind it
    for (const x of [7, 18]) {
      painter.rect(x, 0, 8, 12, PALETTE.ink);
      painter.rect(x + 1, 1, 6, 10, woodColors[1]);
      painter.rect(x + 2, 2, 4, 1, woodColors[2]);
      painter.rect(x + 2, 5, 4, 1, woodColors[0]);
    }
    painter.rect(1, 9, 30, 13, PALETTE.ink);
    painter.rect(2, 10, 28, 9, woodColors[2]);
    for (let x = 2; x < 30; x += 7) painter.rect(x, 10, 1, 9, woodColors[1]);
    painter.rect(2, 19, 28, 2, woodColors[0]);
    painter.rect(3, 21, 3, 9, woodColors[0]);
    painter.rect(26, 21, 3, 9, woodColors[0]);
    return painter.done();
  }
  if (kind === 'table_wren') {
    const painter = makeSprite(40, 24),
      woodColors = [
        [90, 56, 30],
        [150, 100, 56],
        [176, 124, 72],
      ]; // a plain wooden table, a mug and a note on it
    painter.rect(0, 2, 40, 14, PALETTE.ink);
    painter.rect(1, 3, 38, 10, woodColors[2]);
    for (let x = 1; x < 39; x += 9) painter.rect(x, 3, 1, 10, woodColors[1]);
    painter.rect(1, 13, 38, 2, woodColors[0]);
    painter.rect(2, 15, 3, 9, woodColors[0]);
    painter.rect(35, 15, 3, 9, woodColors[0]);
    painter.rect(10, 5, 4, 4, [230, 230, 224]);
    painter.rect(11, 6, 2, 2, [110, 70, 40]);
    painter.rect(25, 6, 6, 4, [244, 240, 228]);
    painter.rect(26, 7, 4, 1, [150, 150, 140]);
    const canvas = painter.done();
    canvas.ox = 4;
    return canvas;
  }
  // an old television on a wooden stand; returns the painter, not yet done
  const crt = (width) => {
    const painter = makeSprite(width, 26);
    painter.rect(2, 0, width - 4, 15, PALETTE.ink);
    painter.rect(3, 1, width - 6, 13, [70, 72, 80]);
    painter.rect(5, 3, width - 10, 9, [40, 56, 60]);
    painter.rect(6, 4, 4, 2, [110, 150, 150]);
    painter.rect(width - 6, 11, 2, 2, [200, 80, 60]);
    painter.rect(0, 15, width, 11, PALETTE.ink);
    painter.rect(1, 16, width - 2, 8, WOOD[1]);
    painter.rect(1, 16, width - 2, 2, WOOD[2]);
    painter.rect(3, 20, width - 6, 3, WOOD[0]);
    return painter;
  };
  if (kind === 'tv_wren') {
    const canvas = crt(22).done();
    canvas.ox = -1;
    return canvas;
  }
  if (kind === 'tv_post') {
    const canvas = crt(20).done();
    canvas.ox = -2;
    return canvas;
  }
  // a wooden bed, a white pillow, a blanket in three shades; returns the painter, not yet done
  const bed = (width, height, blanket) => {
    const painter = makeSprite(width, height);
    painter.rect(0, 0, width, height, PALETTE.ink);
    painter.rect(1, 1, width - 2, height - 2, WOOD[1]);
    painter.rect(1, 1, width - 2, 5, WOOD[2]);
    painter.rect(2, 7, width - 4, 8, [246, 244, 236]);
    painter.rect(3, 8, width - 6, 5, [226, 224, 216]);
    painter.rect(2, 15, width - 4, height - 19, blanket[1]);
    painter.rect(2, 15, width - 4, 3, [236, 232, 222]);
    painter.rect(2, 18, width - 4, 2, blanket[2]);
    for (let y = 22; y < height - 5; y += 5) painter.rect(4 + (y % 3), y, width - 10, 1, blanket[0]);
    painter.rect(1, height - 4, width - 2, 3, WOOD[0]);
    return painter;
  };
  if (kind === 'bed_wren') {
    const painter = bed(26, 44, [
      [50, 80, 150],
      [74, 112, 190],
      [110, 150, 220],
    ]);
    painter.rect(8, 24, 8, 4, [96, 128, 200]);
    const canvas = painter.done();
    canvas.ox = -4;
    return canvas;
  } // (the blanket rumpled)
  if (kind === 'bed_post') {
    const canvas = bed(22, 38, [
      [50, 80, 150],
      [74, 112, 190],
      [110, 150, 220],
    ]).done();
    canvas.ox = -1;
    return canvas;
  }
  if (kind === 'rug_wren') {
    const painter = makeSprite(42, 26),
      redColors = [
        [130, 30, 30],
        [180, 46, 40],
        [200, 60, 50],
      ];
    painter.rect(0, 0, 42, 26, redColors[0]);
    painter.rect(1, 1, 40, 24, redColors[1]);
    painter.rect(3, 3, 36, 20, [210, 170, 80]);
    painter.rect(4, 4, 34, 18, redColors[2]);
    for (let x = 6; x < 37; x += 4) {
      painter.rect(x, 3, 2, 1, redColors[1]);
      painter.rect(x, 22, 2, 1, redColors[1]);
    }
    for (let y = 0; y < 26; y++)
      for (let x = 0; x < 42; x++) {
        const distance = Math.hypot(x - 20.5, (y - 12.5) * 1.2);
        if (distance < 2.6 || (distance < 5 && Math.abs(((Math.atan2(y - 12.5, x - 20.5) * 4) / Math.PI) % 1) < 0.25))
          painter.rect(x, y, 1, 1, [236, 196, 80]);
      }
    const canvas = painter.done();
    canvas.ox = 6;
    return canvas;
  }
  if (kind === 'rug_post') {
    const painter = makeSprite(44, 28),
      redColors = [
        [120, 30, 26],
        [176, 50, 36],
        [200, 80, 50],
      ];
    painter.rect(0, 0, 44, 28, redColors[0]);
    painter.rect(1, 1, 42, 26, [214, 150, 80]);
    painter.rect(3, 3, 38, 22, redColors[1]);
    for (let y = 3; y < 25; y++)
      for (let x = 3; x < 41; x++) {
        const diamond = Math.abs(x - 21.5) / 1.6 + Math.abs(y - 13.5);
        if (Math.abs(diamond - 9) < 0.8 || Math.abs(diamond - 5) < 0.7 || diamond < 1.6) painter.rect(x, y, 1, 1, [236, 170, 90]);
        else if ((x + y) % 7 === 0 && diamond > 10) painter.rect(x, y, 1, 1, redColors[2]);
      }
    const canvas = painter.done();
    canvas.ox = 12;
    return canvas;
  }
  if (kind === 'parcels_post') {
    const painter = makeSprite(40, 26),
      cardboard = [
        [150, 110, 70],
        [196, 156, 106],
        [216, 180, 130],
      ]; // parcels tied with string and bundles of letters, stacked at the back
    const parcel = (x, y, w, h) => {
      painter.rect(x, y, w, h, PALETTE.ink);
      painter.rect(x + 1, y + 1, w - 2, h - 2, cardboard[1]);
      painter.rect(x + 1, y + 1, w - 2, 2, cardboard[2]);
      painter.rect(x + Math.floor(w / 2), y + 1, 1, h - 2, [110, 80, 50]);
      painter.rect(x + 1, y + Math.floor(h / 2), w - 2, 1, [110, 80, 50]);
    };
    parcel(0, 8, 12, 10);
    parcel(1, 16, 12, 10);
    parcel(2, 0, 10, 9);
    parcel(13, 14, 11, 10);
    parcel(14, 6, 10, 9);
    for (const [x, y] of [
      [26, 10],
      [27, 17],
      [33, 19],
    ]) {
      painter.rect(x, y, 8, 6, PALETTE.ink);
      painter.rect(x + 1, y + 1, 6, 4, [244, 240, 228]);
      painter.rect(x + 1, y + 2, 6, 1, [200, 80, 60]);
      painter.rect(x + 3, y + 1, 1, 4, [200, 80, 60]);
    }
    const canvas = painter.done();
    canvas.ox = -4;
    return canvas;
  }
  if (kind === 'mat_post') {
    const painter = makeSprite(30, 14);
    painter.rect(0, 1, 30, 12, [120, 92, 54]);
    painter.rect(1, 2, 28, 10, [196, 160, 104]);
    for (let y = 3; y < 11; y++) for (let x = 2; x < 28; x++) if ((x + y) % 3 === 0) painter.rect(x, y, 1, 1, [170, 134, 84]);
    const canvas = painter.done();
    canvas.ox = -9;
    return canvas;
  }
  // the Big House, the Stilt House and the Lantern House (Gemini's rooms, Sondre 2026-11-30)
  if (kind === 'plant_big') {
    const canvas = leafy([
      [180, 180, 172],
      [222, 222, 214],
      [244, 244, 238],
    ]);
    canvas.ox = -6;
    return canvas;
  }
  if (kind === 'plant_stilt' || kind === 'plant_lantern') {
    const canvas = leafy([
      [110, 60, 36],
      [150, 84, 50],
      [184, 108, 66],
    ]);
    canvas.ox = kind === 'plant_lantern' ? 2 : 4;
    return canvas;
  }
  if (kind === 'shelf_big') {
    const painter = bookcase(30, 34);
    painter.rect(18, 9, 5, 3, [200, 60, 50]);
    painter.rect(19, 8, 3, 1, [200, 60, 50]);
    const canvas = painter.done();
    canvas.ox = -3;
    return canvas;
  }
  if (kind === 'shelf_stilt') {
    const painter = bookcase(28, 36);
    painter.rect(3, 0, 22, 3, [96, 92, 84]);
    for (const x of [5, 12, 19]) {
      painter.rect(x, 26, 4, 6, PALETTE.ink);
      painter.rect(x + 1, 27, 2, 4, [200, 190, 150]);
    }
    const canvas = painter.done();
    canvas.ox = -7;
    return canvas;
  }
  if (kind === 'table_big') {
    const painter = makeSprite(40, 32),
      woodColors = [
        [70, 40, 20],
        [112, 70, 38],
        [136, 88, 50],
      ]; // the family table, two chairs on its top side, a bowl and papers
    for (const x of [8, 24]) {
      painter.rect(x, 0, 8, 12, PALETTE.ink);
      painter.rect(x + 1, 1, 6, 10, woodColors[1]);
      painter.rect(x + 2, 2, 4, 1, woodColors[2]);
      painter.rect(x + 2, 5, 4, 1, woodColors[0]);
    }
    painter.rect(0, 9, 40, 15, PALETTE.ink);
    painter.rect(1, 10, 38, 11, woodColors[2]);
    for (let x = 1; x < 39; x += 8) painter.rect(x, 10, 1, 11, woodColors[1]);
    painter.rect(1, 21, 38, 2, woodColors[0]);
    painter.rect(2, 23, 3, 9, woodColors[0]);
    painter.rect(35, 23, 3, 9, woodColors[0]);
    painter.rect(9, 13, 6, 4, [90, 110, 150]);
    painter.rect(10, 13, 4, 1, [150, 170, 200]);
    painter.rect(24, 13, 6, 5, [244, 240, 228]);
    painter.rect(28, 15, 5, 4, [232, 228, 214]);
    const canvas = painter.done();
    canvas.ox = -1;
    return canvas;
  }
  if (kind === 'table_stilt') {
    const painter = makeSprite(30, 24),
      greyWood = [
        [60, 58, 52],
        [104, 100, 90],
        [124, 120, 108],
      ];
    painter.rect(0, 2, 30, 14, PALETTE.ink);
    painter.rect(1, 3, 28, 10, greyWood[2]);
    for (let x = 1; x < 29; x += 7) painter.rect(x, 3, 1, 10, greyWood[1]);
    painter.rect(1, 13, 28, 2, greyWood[0]);
    painter.rect(2, 15, 3, 9, greyWood[0]);
    painter.rect(25, 15, 3, 9, greyWood[0]);
    painter.rect(7, 5, 4, 4, [200, 190, 170]);
    painter.rect(8, 6, 2, 2, [90, 60, 40]);
    painter.rect(17, 5, 7, 5, [236, 230, 210]);
    painter.rect(18, 6, 5, 1, [140, 136, 126]);
    const canvas = painter.done();
    canvas.ox = -2;
    return canvas;
  }
  if (kind === 'table_lantern') {
    const painter = makeSprite(28, 26),
      woodColors = [
        [30, 20, 12],
        [70, 46, 26],
        [92, 62, 36],
      ];
    painter.rect(0, 8, 28, 12, PALETTE.ink);
    painter.rect(1, 9, 26, 8, woodColors[2]);
    painter.rect(1, 17, 26, 2, woodColors[0]);
    painter.rect(2, 19, 3, 7, woodColors[0]);
    painter.rect(23, 19, 3, 7, woodColors[0]);
    painter.rect(15, 0, 7, 11, PALETTE.ink);
    painter.rect(16, 2, 5, 7, [255, 210, 120]);
    painter.rect(17, 3, 3, 5, [255, 240, 190]);
    painter.rect(16, 0, 5, 2, [60, 44, 26]);
    painter.rect(5, 11, 4, 3, [200, 190, 170]);
    const canvas = painter.done();
    canvas.ox = -5;
    return canvas;
  }
  if (kind === 'shelfl_lantern') {
    const painter = makeSprite(34, 22),
      woodColors = [
        [30, 20, 12],
        [70, 46, 26],
        [92, 62, 36],
      ];
    painter.rect(0, 10, 34, 12, PALETTE.ink);
    painter.rect(1, 11, 32, 10, woodColors[1]);
    painter.rect(1, 11, 32, 2, woodColors[2]);
    painter.rect(3, 15, 28, 4, woodColors[0]);
    for (const x of [4, 14, 24]) {
      painter.rect(x, 2, 7, 9, PALETTE.ink);
      painter.rect(x + 1, 4, 5, 5, [255, 206, 110]);
      painter.rect(x + 2, 5, 3, 3, [255, 240, 190]);
      painter.rect(x + 1, 2, 5, 2, [60, 44, 26]);
    }
    const canvas = painter.done();
    canvas.ox = 7;
    return canvas;
  }
  if (kind === 'mat_stilt') {
    const painter = makeSprite(44, 16);
    painter.rect(0, 1, 44, 14, [110, 96, 60]);
    painter.rect(1, 2, 42, 12, [176, 156, 104]);
    for (let y = 3; y < 13; y++)
      for (let x = 2; x < 42; x++) if (x % 3 === 0 || (x + y) % 5 === 0) painter.rect(x, y, 1, 1, [150, 132, 86]);
    for (let x = 1; x < 43; x += 2) {
      painter.rect(x, 0, 1, 1, [150, 132, 86]);
      painter.rect(x, 15, 1, 1, [150, 132, 86]);
    }
    const canvas = painter.done();
    canvas.ox = -2;
    return canvas;
  }
  if (kind === 'mat_lantern') {
    const painter = makeSprite(28, 14);
    painter.rect(0, 0, 28, 14, [40, 30, 20]);
    painter.rect(1, 1, 26, 12, [96, 110, 80]);
    painter.rect(3, 3, 22, 8, [140, 120, 80]);
    for (let y = 3; y < 11; y++)
      for (let x = 3; x < 25; x++) {
        const diamond = Math.abs(x - 13.5) / 1.6 + Math.abs(y - 6.5);
        if (Math.abs(diamond - 3) < 0.6) painter.rect(x, y, 1, 1, [70, 90, 60]);
      }
    const canvas = painter.done();
    canvas.ox = -10;
    return canvas;
  }
  if (kind === 'toytrain_big') {
    const painter = makeSprite(22, 12);
    for (const [x, color] of [
      [0, [200, 60, 50]],
      [8, [60, 110, 180]],
      [15, [230, 180, 60]],
    ]) {
      painter.rect(x, 2, 7, 7, PALETTE.ink);
      painter.rect(x + 1, 3, 5, 5, color);
      painter.rect(x + 1, 8, 2, 3, [40, 30, 24]);
      painter.rect(x + 4, 8, 2, 3, [40, 30, 24]);
    }
    painter.rect(2, 0, 2, 3, [60, 50, 40]);
    const canvas = painter.done();
    canvas.ox = 6;
    return canvas;
  }
  if (kind === 'toyblocks_big') {
    const painter = makeSprite(18, 16);
    for (const [x, y, color] of [
      [0, 8, [200, 60, 50]],
      [6, 8, [60, 110, 180]],
      [12, 8, [230, 180, 60]],
      [3, 2, [80, 160, 90]],
      [9, 2, [200, 120, 60]],
    ]) {
      painter.rect(x, y, 6, 6, PALETTE.ink);
      painter.rect(x + 1, y + 1, 4, 4, color);
      painter.rect(x + 1, y + 1, 4, 1, mix(color, [255, 255, 255], 0.35));
    }
    const canvas = painter.done();
    canvas.ox = -6;
    return canvas;
  }
  if (kind === 'toyhorse_big') {
    const painter = makeSprite(12, 14);
    painter.rect(1, 12, 10, 2, [110, 70, 40]);
    painter.rect(2, 5, 8, 5, [190, 140, 80]);
    painter.rect(7, 1, 4, 5, [190, 140, 80]);
    painter.rect(9, 2, 1, 1, [40, 30, 24]);
    painter.rect(3, 10, 2, 2, [150, 100, 56]);
    painter.rect(7, 10, 2, 2, [150, 100, 56]);
    painter.rect(6, 1, 1, 3, [90, 60, 30]);
    const canvas = painter.done();
    canvas.ox = -2;
    return canvas;
  }
  // the Old Sailor's House, Wave Wheels, the Big Windmill and the Weather Tower (Gemini's rooms, Sondre 2026-11-30)
  if (kind === 'plant_sailor') {
    const canvas = leafy([
      [160, 164, 170],
      [206, 210, 214],
      [236, 238, 240],
    ]);
    canvas.ox = -6;
    return canvas;
  }
  if (kind === 'plant_bike') {
    const canvas = leafy([
      [110, 60, 36],
      [150, 84, 50],
      [184, 108, 66],
    ]);
    canvas.ox = -1;
    return canvas;
  }
  if (kind === 'shelf_sailor') {
    const painter = bookcase(38, 40);
    painter.rect(4, 0, 30, 4, PALETTE.ink);
    painter.rect(5, 1, 28, 2, [110, 72, 42]);
    painter.rect(24, 7, 10, 3, [110, 60, 30]);
    painter.rect(25, 10, 8, 1, [80, 44, 22]);
    painter.rect(28, 2, 1, 6, [70, 44, 24]);
    painter.rect(25, 3, 3, 4, [236, 232, 220]);
    painter.rect(29, 3, 4, 4, [236, 232, 220]);
    const canvas = painter.done();
    canvas.ox = -4;
    return canvas;
  } // (a model ship on the top shelf)
  if (kind === 'bench_sailor') {
    const painter = makeSprite(34, 18);
    painter.rect(0, 2, 34, 12, PALETTE.ink);
    painter.rect(1, 3, 32, 7, [70, 100, 150]);
    painter.rect(1, 3, 32, 2, [110, 140, 190]);
    painter.rect(1, 10, 32, 3, WOOD[1]);
    painter.rect(2, 13, 3, 5, WOOD[0]);
    painter.rect(29, 13, 3, 5, WOOD[0]);
    const canvas = painter.done();
    canvas.ox = -5;
    return canvas;
  }
  if (kind === 'rope_sailor') {
    const painter = makeSprite(14, 12);
    for (let y = 0; y < 12; y++)
      for (let x = 0; x < 14; x++) {
        const distance = Math.hypot((x - 6.5) / 1.15, y - 5.5);
        if (distance < 6 && distance > 1.5) painter.rect(x, y, 1, 1, Math.floor(distance * 1.4) % 2 ? [200, 170, 110] : [150, 120, 70]);
      }
    const canvas = painter.done();
    canvas.ox = -3;
    return canvas;
  }
  if (kind === 'nets_sailor') {
    const painter = makeSprite(48, 34); // a fishing net hung in the corner, coiled rope, a barrel, a lantern
    for (let y = 0; y < 22; y++)
      for (let x = 24; x < 46; x++)
        if (((x + y) % 4 === 0 || (x - y + 40) % 4 === 0) && x - 24 > y * 0.5) painter.rect(x, y, 1, 1, [150, 150, 130]);
    for (const [cx, cy] of [
      [8, 26],
      [20, 28],
    ])
      for (let y = 0; y < 34; y++)
        for (let x = 0; x < 48; x++) {
          const distance = Math.hypot((x - cx) / 1.4, y - cy);
          if (distance < 5 && distance > 1.2) painter.rect(x, y, 1, 1, Math.floor(distance * 1.5) % 2 ? [196, 166, 106] : [146, 116, 70]);
        }
    painter.rect(32, 14, 14, 20, PALETTE.ink);
    painter.rect(33, 15, 12, 18, [126, 80, 42]);
    for (const y of [17, 24, 30]) painter.rect(33, y, 12, 2, [90, 90, 96]);
    painter.rect(36, 15, 1, 18, [100, 60, 30]);
    painter.rect(41, 15, 1, 18, [100, 60, 30]);
    painter.rect(26, 20, 5, 8, PALETTE.ink);
    painter.rect(27, 22, 3, 4, [255, 210, 120]);
    painter.rect(27, 20, 3, 2, [80, 70, 60]);
    return painter.done();
  }
  if (kind === 'counter_bike') {
    const width = 112,
      painter = makeSprite(width, 44),
      orangeColors = [
        [160, 70, 20],
        [214, 110, 40],
        [236, 140, 60],
      ],
      panelColors = [
        [70, 90, 110],
        [110, 130, 150],
        [140, 160, 180],
      ]; // the orange-topped counter, its L end at the left; a pump, a till, boxes on a shelf behind
    painter.rect(36, 0, 34, 20, PALETTE.ink);
    painter.rect(37, 1, 32, 18, WOOD[1]);
    painter.rect(37, 9, 32, 1, WOOD[0]);
    for (const [x, y, color] of [
      [39, 3, [200, 160, 110]],
      [47, 2, [180, 120, 70]],
      [57, 4, [200, 160, 110]],
      [40, 11, [150, 120, 90]],
      [52, 11, [200, 160, 110]],
      [61, 11, [170, 110, 60]],
    ]) {
      painter.rect(x, y, 7, 6, PALETTE.ink);
      painter.rect(x + 1, y + 1, 5, 4, color);
    }
    painter.rect(29, 6, 2, 18, [60, 60, 66]);
    painter.rect(27, 6, 6, 2, [200, 60, 50]);
    painter.rect(6, 7, 14, 37, PALETTE.ink);
    painter.rect(7, 8, 12, 4, orangeColors[2]);
    painter.rect(7, 12, 12, 31, orangeColors[1]);
    painter.rect(6, 22, 106, 22, PALETTE.ink);
    painter.rect(7, 23, 104, 6, orangeColors[2]);
    painter.rect(7, 29, 104, 3, orangeColors[0]);
    painter.rect(7, 32, 104, 11, panelColors[1]);
    painter.rect(7, 32, 104, 1, panelColors[2]);
    for (let x = 22; x < 108; x += 18) {
      painter.rect(x, 34, 14, 7, panelColors[0]);
      painter.rect(x + 5, 37, 4, 1, panelColors[2]);
    }
    painter.rect(24, 17, 12, 8, PALETTE.ink);
    painter.rect(25, 18, 10, 6, [110, 110, 120]);
    painter.rect(26, 19, 8, 2, [200, 220, 200]);
    return painter.done();
  }
  if (kind === 'shelfl_bike') {
    const painter = makeSprite(34, 22);
    painter.rect(0, 2, 34, 20, PALETTE.ink);
    painter.rect(1, 3, 32, 18, [80, 56, 36]);
    painter.rect(1, 11, 32, 2, [60, 40, 24]);
    for (const [x, y, radius] of [
      [6, 7, 3],
      [14, 7, 3],
      [24, 7, 4],
      [7, 16, 3],
      [16, 16, 2],
      [26, 16, 3],
    ])
      for (let dy = -radius; dy <= radius; dy++)
        for (let dx = -radius; dx <= radius; dx++) {
          const distance = Math.hypot(dx, dy);
          if (distance <= radius && distance > radius - 1.6) painter.rect(x + dx, y + dy, 1, 1, [170, 176, 186]);
        }
    const canvas = painter.done();
    canvas.ox = 2;
    return canvas;
  }
  if (kind === 'machine_bike') {
    const painter = makeSprite(38, 32); // the repair stand: a steel base, a post and a clamp holding a wheel, spanners about
    painter.rect(4, 22, 32, 8, PALETTE.ink);
    painter.rect(5, 23, 30, 6, [110, 116, 126]);
    painter.rect(5, 23, 30, 1, [160, 166, 176]);
    painter.rect(26, 2, 4, 21, PALETTE.ink);
    painter.rect(27, 3, 2, 20, [150, 156, 166]);
    painter.rect(20, 6, 14, 4, [60, 64, 72]);
    for (let y = 0; y < 32; y++)
      for (let x = 0; x < 38; x++) {
        const distance = Math.hypot(x - 13, y - 12);
        if (
          (distance > 7.6 && distance < 9.6) ||
          (distance < 9 && Math.abs(Math.sin(Math.atan2(y - 12, x - 13) * 5)) < 0.1) ||
          distance < 1.5
        )
          painter.rect(x, y, 1, 1, distance > 8.8 ? [30, 30, 34] : [176, 180, 188]);
      }
    painter.rect(2, 29, 7, 2, [150, 156, 166]);
    painter.rect(30, 29, 6, 2, [150, 156, 166]);
    const canvas = painter.done();
    canvas.ox = 4;
    return canvas;
  }
  const bike = () => {
    const painter = makeSprite(14, 34);
    for (const cy of [6, 26])
      for (let y = 0; y < 34; y++)
        for (let x = 0; x < 14; x++) {
          const distance = Math.hypot((x - 7) * 1.6, y - cy);
          if (distance < 7 && distance > 5) painter.rect(x, y, 1, 1, [30, 30, 34]);
        }
    painter.rect(6, 6, 2, 20, [200, 60, 50]);
    painter.rect(3, 12, 8, 2, [200, 60, 50]);
    painter.rect(2, 10, 3, 2, [40, 40, 46]);
    painter.rect(9, 16, 3, 2, [40, 40, 46]);
    return painter.done();
  };
  if (kind === 'bikel_bike' || kind === 'biker_bike') return bike();
  if (kind === 'mat_bike') {
    const painter = makeSprite(30, 14);
    painter.rect(0, 0, 30, 14, [24, 24, 28]);
    painter.rect(1, 1, 28, 12, [56, 58, 64]);
    for (let y = 2; y < 12; y += 2) painter.rect(2, y, 26, 1, [44, 46, 52]);
    const canvas = painter.done();
    canvas.ox = -2;
    return canvas;
  }
  if (kind === 'machine_mill') {
    const painter = makeSprite(66, 46); // the great gear and the thick axle along the back wall, a plain grey clamp bolted on it
    for (let y = 0; y < 46; y++)
      for (let x = 0; x < 66; x++) {
        const dx = x - 33,
          dy = y - 21,
          distance = Math.hypot(dx, dy),
          angle = Math.atan2(dy, dx),
          isTooth = Math.cos(angle * 16) > 0.2;
        if (distance < 19 + (isTooth ? 2 : 0))
          painter.rect(
            x,
            y,
            1,
            1,
            distance > 19
              ? [86, 56, 30]
              : distance > 16
                ? [130, 88, 48]
                : Math.abs(Math.sin(angle * 3)) < 0.18 || distance < 4
                  ? [110, 74, 40]
                  : [60, 40, 22],
          );
      }
    for (let y = 0; y < 46; y++)
      for (let x = 0; x < 12; x++) {
        const distance = Math.hypot(x - 8, y - 24);
        if (distance < 9 + (Math.cos(Math.atan2(y - 24, x - 8) * 10) > 0.2 ? 2 : 0))
          painter.rect(x, y, 1, 1, distance > 9 ? [86, 56, 30] : [120, 80, 44]);
      }
    painter.rect(0, 26, 66, 14, PALETTE.ink);
    painter.rect(1, 27, 64, 12, [140, 96, 54]);
    painter.rect(1, 27, 64, 3, [176, 128, 76]);
    for (let x = 6; x < 64; x += 9) painter.rect(x, 30, 1, 8, [110, 72, 40]);
    painter.rect(24, 20, 20, 26, PALETTE.ink);
    painter.rect(25, 21, 18, 24, [130, 136, 144]);
    painter.rect(25, 21, 18, 3, [176, 182, 190]);
    painter.rect(25, 33, 18, 2, [100, 106, 114]);
    for (const [x, y] of [
      [27, 25],
      [39, 25],
      [27, 40],
      [39, 40],
    ]) {
      painter.rect(x, y, 2, 2, [80, 84, 92]);
    }
    painter.rect(54, 24, 8, 18, PALETTE.ink);
    painter.rect(55, 25, 6, 16, [100, 104, 112]);
    return painter.done();
  }
  if (kind === 'sacks_mill') {
    const painter = makeSprite(34, 22);
    painter.rect(0, 14, 34, 8, PALETTE.ink);
    painter.rect(1, 15, 32, 6, WOOD[1]);
    for (const [x, y] of [
      [1, 4],
      [11, 3],
      [21, 4],
      [6, 0],
    ]) {
      painter.rect(x, y, 11, 12, PALETTE.ink);
      painter.rect(x + 1, y + 1, 9, 10, [226, 214, 186]);
      painter.rect(x + 1, y + 1, 9, 2, [244, 236, 214]);
      painter.rect(x + 4, y, 3, 2, [160, 130, 90]);
    }
    const canvas = painter.done();
    canvas.ox = -1;
    return canvas;
  }
  if (kind === 'toolrack_mill') {
    const painter = makeSprite(32, 24);
    painter.rect(0, 10, 32, 14, PALETTE.ink);
    painter.rect(1, 11, 30, 10, WOOD[2]);
    painter.rect(1, 11, 30, 2, WOOD[3]);
    painter.rect(2, 21, 3, 3, WOOD[0]);
    painter.rect(27, 21, 3, 3, WOOD[0]);
    painter.rect(0, 0, 32, 3, WOOD[0]);
    for (const x of [4, 10, 16, 22, 28]) {
      painter.rect(x, 2, 1, 7, [110, 72, 40]);
      painter.rect(x - 1, 2, 3, 3, [150, 156, 166]);
    }
    painter.rect(6, 13, 10, 2, [150, 156, 166]);
    painter.rect(19, 13, 8, 3, [110, 72, 40]);
    return painter.done();
  }
  if (kind === 'table_mill') {
    const painter = makeSprite(32, 26),
      woodColors = [
        [90, 56, 30],
        [140, 96, 56],
        [164, 116, 70],
      ];
    painter.rect(0, 2, 32, 15, PALETTE.ink);
    painter.rect(1, 3, 30, 11, woodColors[2]);
    for (const y of [6, 10]) painter.rect(1, y, 30, 1, woodColors[1]);
    painter.rect(1, 14, 30, 2, woodColors[0]);
    painter.rect(2, 16, 3, 10, woodColors[0]);
    painter.rect(27, 16, 3, 10, woodColors[0]);
    const canvas = painter.done();
    canvas.ox = -3;
    return canvas;
  }
  if (kind === 'mat_mill') {
    const painter = makeSprite(32, 16);
    painter.rect(0, 0, 32, 16, [70, 96, 56]);
    painter.rect(1, 1, 30, 14, [120, 150, 90]);
    painter.rect(3, 3, 26, 10, [134, 164, 100]);
    for (let x = 3; x < 29; x += 3) painter.rect(x, 3, 1, 10, [120, 150, 90]);
    return painter.done();
  }
  if (kind === 'machine_tower') {
    const painter = makeSprite(36, 34); // a weather machine: two dish gauges, dials, a box of switches, cables
    painter.rect(2, 12, 32, 20, PALETTE.ink);
    painter.rect(3, 13, 30, 18, [150, 156, 164]);
    painter.rect(3, 13, 30, 2, [196, 200, 206]);
    for (const [x, y] of [
      [9, 20],
      [25, 20],
    ])
      for (let dy = -4; dy <= 4; dy++)
        for (let dx = -4; dx <= 4; dx++) {
          const distance = Math.hypot(dx, dy);
          if (distance < 4.4)
            painter.rect(
              x + dx,
              y + dy,
              1,
              1,
              distance > 3.4 ? [40, 44, 52] : (dx === 0 && dy < 0) || (dy === 0 && dx > 0 && dx < 3) ? [200, 60, 50] : [236, 236, 230],
            );
        }
    for (const x of [4, 24])
      for (let dy = 0; dy < 12; dy++)
        for (let dx = 0; dx < 10; dx++) {
          const distance = Math.hypot(dx - 4.5, (dy - 6) * 1.2);
          if (distance < 5) painter.rect(x + dx, dy, 1, 1, distance > 4 ? [60, 64, 72] : [200, 204, 210]);
        }
    painter.rect(14, 26, 8, 4, [60, 64, 72]);
    painter.rect(15, 27, 2, 2, [90, 220, 140]);
    painter.rect(19, 27, 2, 2, [240, 200, 70]);
    painter.rect(0, 30, 6, 2, [30, 34, 40]);
    painter.rect(32, 31, 4, 2, [30, 34, 40]);
    const canvas = painter.done();
    canvas.ox = 1;
    return canvas;
  }
  if (kind === 'pc_tower') {
    const painter = makeSprite(16, 34);
    painter.rect(0, 0, 16, 34, PALETTE.ink);
    painter.rect(1, 1, 14, 32, [150, 156, 164]);
    painter.rect(3, 3, 10, 8, [30, 40, 50]);
    painter.rect(4, 4, 8, 6, [90, 170, 150]);
    painter.rect(4, 4, 3, 1, [200, 240, 220]);
    for (let y = 14; y < 30; y += 3) painter.rect(3, y, 10, 2, [110, 116, 126]);
    painter.rect(5, 15, 2, 1, [90, 220, 140]);
    painter.rect(9, 18, 2, 1, [240, 200, 70]);
    return painter.done();
  }
  if (kind === 'shelfl_tower') {
    const painter = makeSprite(32, 20);
    painter.rect(0, 6, 32, 14, PALETTE.ink);
    painter.rect(1, 7, 30, 12, [126, 104, 80]);
    painter.rect(1, 7, 30, 2, [160, 136, 106]);
    painter.rect(1, 13, 30, 1, [90, 72, 54]);
    painter.rect(5, 1, 6, 7, PALETTE.ink);
    painter.rect(6, 2, 4, 5, [170, 176, 186]);
    painter.rect(18, 3, 9, 5, [196, 160, 110]);
    painter.rect(4, 15, 8, 3, [120, 126, 136]);
    const canvas = painter.done();
    canvas.ox = -6;
    return canvas;
  }
  const crate = (isOpen) => {
    const painter = makeSprite(28, 32),
      woodColors = isOpen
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
    painter.rect(0, 0, 28, 32, PALETTE.ink);
    painter.rect(1, 1, 26, 30, isOpen ? [26, 18, 14] : woodColors[0]);
    painter.rect(1, 1, 26, 3, woodColors[2]);
    painter.rect(1, 1, 2, 30, woodColors[1]);
    painter.rect(25, 1, 2, 30, woodColors[1]);
    for (let y = isOpen ? 18 : 5; y < 30; y += 4) {
      painter.rect(3, y, 22, 3, woodColors[1]);
      painter.rect(3, y, 22, 1, woodColors[2]);
    }
    painter.rect(1, 28, 26, 3, woodColors[0]);
    return painter.done();
  };
  if (kind === 'crate_tower') {
    const canvas = crate(true);
    canvas.ox = 6;
    return canvas;
  }
  if (kind === 'crateb_tower') {
    const canvas = crate(false);
    canvas.ox = 6;
    return canvas;
  }
  if (kind === 'mat_tower') {
    const painter = makeSprite(30, 14);
    painter.rect(0, 0, 30, 14, [20, 22, 26]);
    painter.rect(1, 1, 28, 12, [44, 48, 54]);
    for (let x = 3; x < 28; x += 3) painter.rect(x, 2, 1, 10, [36, 40, 46]);
    const canvas = painter.done();
    canvas.ox = -11;
    return canvas;
  }
  if (kind === 'shelf_home') {
    const painter = makeSprite(32, 38);
    painter.rect(0, 0, 32, 38, PALETTE.ink);
    painter.rect(1, 1, 30, 36, WOOD[1]);
    painter.rect(0, 0, 32, 4, WOOD[2]);
    painter.rect(1, 1, 30, 1, WOOD[3]); // the carved bookcase
    for (const y of [6, 16, 26]) {
      painter.rect(2, y + 8, 28, 2, WOOD[0]);
      for (let x = 3; x < 29; x += 3) {
        const bookHeight = 6 + ((x * 7 + y) % 3);
        painter.rect(
          x,
          y + 8 - bookHeight,
          2,
          bookHeight,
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
    return painter.done();
  }
  if (kind === 'tv_home') {
    const painter = makeSprite(32, 26); // an old television on a low stand, a little table of books beside it
    painter.rect(0, 14, 20, 12, PALETTE.ink);
    painter.rect(1, 15, 18, 10, WOOD[1]);
    painter.rect(1, 15, 18, 2, WOOD[2]);
    painter.rect(3, 19, 6, 4, WOOD[0]);
    painter.rect(11, 19, 6, 4, WOOD[0]);
    painter.rect(2, 1, 16, 14, PALETTE.ink);
    painter.rect(3, 2, 14, 12, [90, 90, 96]);
    painter.rect(4, 3, 9, 9, [40, 54, 60]);
    painter.rect(5, 4, 3, 2, [110, 140, 150]);
    painter.rect(14, 4, 2, 2, [200, 200, 200]);
    painter.rect(14, 8, 2, 2, [160, 160, 160]);
    painter.rect(21, 14, 11, 12, PALETTE.ink);
    painter.rect(22, 15, 9, 10, WOOD[2]);
    painter.rect(23, 17, 7, 3, WOOD[0]);
    painter.rect(23, 11, 2, 4, [70, 100, 140]);
    painter.rect(25, 12, 2, 3, [150, 60, 50]);
    painter.rect(27, 11, 2, 4, [200, 170, 90]);
    return painter.done();
  }
  if (kind === 'table_home') {
    const painter = makeSprite(64, 34); // the table with a teapot and cups, a chair either side and one behind
    const chair = (x, y) => {
      painter.rect(x, y, 12, 14, PALETTE.ink);
      painter.rect(x + 1, y + 1, 10, 4, WOOD[2]);
      painter.rect(x + 2, y + 5, 2, 8, WOOD[1]);
      painter.rect(x + 8, y + 5, 2, 8, WOOD[1]);
      painter.rect(x + 1, y + 8, 10, 2, WOOD[3]);
    };
    chair(26, 0);
    chair(2, 14);
    chair(50, 14);
    painter.rect(14, 10, 36, 16, PALETTE.ink);
    painter.rect(15, 11, 34, 11, WOOD[3]);
    painter.rect(15, 22, 34, 3, WOOD[1]);
    painter.rect(17, 25, 3, 9, WOOD[1]);
    painter.rect(44, 25, 3, 9, WOOD[1]);
    painter.rect(26, 13, 12, 7, [240, 236, 226]);
    painter.rect(29, 11, 6, 6, PALETTE.ink);
    painter.rect(30, 12, 4, 4, [236, 232, 222]);
    painter.rect(34, 13, 2, 1, [236, 232, 222]);
    for (const x of [19, 41]) {
      painter.rect(x, 15, 4, 3, PALETTE.ink);
      painter.rect(x + 1, 15, 2, 2, [240, 236, 226]);
    }
    painter.rect(22, 18, 2, 1, [200, 60, 50]);
    const canvas = painter.done();
    canvas.ox = 0;
    return canvas;
  }
  if (kind === 'rug_home') {
    const painter = makeSprite(56, 30); // the old patterned rug, its fringe at the ends
    for (let y = 0; y < 30; y++)
      for (let x = 0; x < 56; x++) {
        const isFringe = x < 3 || x > 52;
        if (isFringe) {
          if (y & 1 && y > 1 && y < 28) painter.rect(x, y, 1, 1, [230, 210, 170]);
          continue;
        }
        const offsetX = Math.abs(x - 28),
          offsetY = Math.abs(y - 15),
          diamond = offsetX / 25 + offsetY / 14,
          isEdge = x === 3 || x === 52 || y === 0 || y === 29;
        painter.rect(
          x,
          y,
          1,
          1,
          isEdge
            ? [120, 40, 30]
            : y < 3 || y > 26 || x < 6 || x > 49
              ? [200, 140, 70]
              : diamond < 0.25
                ? [240, 200, 120]
                : diamond < 0.45
                  ? [150, 50, 40]
                  : diamond < 0.6
                    ? [220, 120, 60]
                    : (offsetX + offsetY) % 6 === 0
                      ? [240, 200, 120]
                      : [180, 60, 46],
        );
      }
    const canvas = painter.done();
    canvas.ox = 12;
    return canvas;
  }
  if (kind === 'bed_home') {
    const painter = makeSprite(18, 34);
    painter.rect(0, 0, 18, 34, PALETTE.ink);
    painter.rect(1, 1, 16, 32, WOOD[2]);
    painter.rect(1, 1, 16, 3, WOOD[3]);
    painter.rect(3, 5, 12, 7, [248, 244, 236]);
    painter.rect(4, 6, 10, 2, [255, 255, 250]); // the wooden bed, the blue blanket turned down
    painter.rect(2, 12, 14, 19, [60, 100, 180]);
    painter.rect(2, 12, 14, 3, [236, 232, 222]);
    painter.rect(2, 15, 14, 2, [90, 130, 210]);
    painter.rect(1, 31, 16, 2, WOOD[1]);
    const canvas = painter.done();
    canvas.ox = 1;
    return canvas;
  }
  return null;
}
