// Cuts the effects of Garchomp's own looks of moves out of XxAlexsmashxX's sheet "Garchomp" (kept in docs/smash; see garchomp-smash.js,
// which cuts its poses) into an atlas for engine patch 65-garchomp-moves:
//   bolt     the light its claws throw, flying to the right, held at its head (Dragon Claw)
//   spikes   rock breaking out of the ground on both sides of it, and crumbling (Earthquake, Stomping Tantrum, Bulldoze)
//   slab     a great spike of rock breaking out in front of it, leaning to the right, and crumbling (basic attacks); crystal: the same in
//            the glowing blue the anime gives Stone Edge
//   whirl    a whirl of sand, turning, held at its foot (Sand Tomb, Sandstorm)
//   mound    the earth pushed up over it as it swims through the ground (Dig)
//   dragon   not on the sheet: the dragon of light its Dragon Rush takes the shape of in the anime, drawn here round its body
//   ring     the rings of air round it as it breaks through it, going right (Dragon Rush), and as it leaps (Earthquake)
// Left out: the red and violet light of its wing, which its poses keep; the clods it bursts out of the ground with (particles, as every
// move's); its opponents, icons and large pictures.
//
//   public/assets/fx/garchomp-smash.png and public/assets/fx/garchomp-smash.json
//
// Run from the repository root: node tools/sprites/garchomp-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

const img = smashSheet('garchomp_sprite_sheet_credits_desc_roa_by_xxalexsmashxx_df4lwqu.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();

const LIGHT = { '59,161,138': '30,176,160', '46,121,104': '18,120,128', '47,237,195': '120,255,226' };
const GROUND = Object.fromEntries(['78,65,49', '132,113,64', '60,50,44', '103,84,58', '190,171,115', '146,128,83', '29,26,24', '24,18,11'].map((colour) => [colour, colour]));
const CRYSTAL = { '24,18,11': '16,34,96', '29,26,24': '16,34,96', '60,50,44': '22,58,146', '78,65,49': '34,96,196', '103,84,58': '58,146,232', '132,113,64': '104,196,250', '146,128,83': '164,230,255', '190,171,115': '236,253,255' };
const AIR = { '174,174,174': '226,250,255', '139,139,139': '132,208,244' };

/** Pieces of one kind, [region, pivot] each, in the `colours` of the sheet that are the effect's, each to what it is drawn in. */
const each = (boxes, pivot, colours) => ({ pieces: boxes.map((box) => [box, typeof pivot === 'function' ? pivot(box) : pivot]), colours });
/** Held at its head, which is as thick as it is round. */
const atHead = ([x, y, w, h]) => [x + w - 7, y + h / 2];
/** Held on the ground (y), `dx` from its region's left edge. */
const slabs = [[190, 939, 72, 45, 38], [268, 927, 88, 57, 47], [366, 927, 88, 57, 47], [457, 929, 81, 55, 47], [544, 933, 74, 51, 47], [622, 934, 74, 50, 47], [699, 935, 64, 49, 47]].map(([x, y, w, h, dx]) => [[x, y, w, h], [x + dx, 984]]); // prettier-ignore

const PIECES = {
  bolt: { flying: each([[594, 1264, 32, 15], [630, 1264, 35, 15], [673, 1264, 31, 15], [714, 1264, 29, 15]], atHead, LIGHT) },
  spikes: { rock: each([[411, 726, 51, 37], [469, 726, 58, 37], [538, 725, 80, 38], [625, 725, 106, 38], [737, 726, 126, 37], [869, 726, 118, 37]], ([x, , w]) => [x + w / 2, 763], GROUND) },
  slab: { rock: { pieces: slabs, colours: GROUND }, crystal: { pieces: slabs, colours: CRYSTAL } },
  whirl: { sand: each([[706, 1547, 61, 56], [793, 1547, 37, 57], [866, 1547, 44, 57], [934, 1547, 65, 57], [1017, 1547, 48, 57], [1093, 1548, 47, 56], [1164, 1547, 56, 56]], ([x, , w]) => [x + w / 2, 1603], GROUND) },
  mound: { earth: each([[226, 1358, 42, 6], [272, 1358, 42, 6], [466, 1360, 42, 4]], ([x, y, w]) => [x + w / 2, y + 4], GROUND) },
  // (held at the middle of its body)
  ring: {
    rush: { pieces: [[[278, 1400, 65, 51], [310, 1424]], [[351, 1394, 64, 57], [383, 1424]], [[423, 1387, 74, 64], [466, 1424]], [[505, 1379, 89, 66], [562, 1424]]], colours: AIR },
    leap: each([[122, 1471, 47, 59], [193, 1470, 59, 60]], middle, AIR),
  },
}; // prettier-ignore

/* ---------------------------------------------------------------------------------------------- the dragon of light */

const DRAGON_BOX = [-88, -52, 172, 98]; // [x, y, w, h] round the middle of Garchomp's body as it dives to the right
/** Its shapes in frame `n` of 4, [x, y] points: what of it streams back waves. */
function dragonShapes(n) {
  const wave = (at) => 4 * Math.sin((n / 4) * Math.PI * 2 + at);
  return [
    // the trunk, from the end of the tail along the back to the hooked upper jaw, and back along the lower one, the throat and the belly
    [[-84, 2 + wave(0)], [-58, -5 + wave(1)], [-34, -14], [-10, -22], [14, -26], [34, -25], [50, -19], [64, -12], [75, -2], [79, 9], [76, 19], [70, 9], [60, 4], [47, 3], [37, 6], [44, 11], [55, 13], [61, 18], [48, 20], [34, 19], [22, 18], [8, 22], [-14, 18], [-36, 10], [-58, 6 + wave(1)]],
    // horns, one behind the other, and the mane down its neck
    [[34, -24], [14, -40], [-12, -49 + wave(2) / 2], [4, -36], [14, -24]],
    [[16, -25], [-6, -37], [-32, -41 + wave(3) / 2], [-14, -30], [-4, -20]],
    [[-4, -22], [-26, -27], [-50, -26 + wave(4) / 2], [-34, -18], [-22, -14]],
    // an arm, its claws stretched forward
    [[-8, 14], [6, 27], [20, 33], [34, 33], [27, 37], [38, 41], [22, 42], [24, 46], [10, 41], [-6, 32], [-18, 16]],
    // light torn off it
    [[-30, 8], [-52, 22 + wave(5)], [-74, 26 + wave(6)], [-54, 16 + wave(5)], [-46, 6]],
    [[-50, -6], [-66, -18 + wave(6)], [-86, -20 + wave(7)], [-68, -12 + wave(6)], [-62, 0]],
  ];
} // prettier-ignore

const isInside = (points, x, y) => points.reduce((inside, [ax, ay], i) => { const [bx, by] = points.at(i - 1); return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !inside : inside; }, false); // prettier-ignore

const DRAGON_EYE = [[42, -14], [59, -7], [51, -5], [44, -8]];

/** Frame `n` of it as a piece: a violet glow, a white edge, and blue light inside, the thinner the deeper: Garchomp shows through it. */
function dragon(n) {
  const [left, top, w, h] = DRAGON_BOX, shapes = dragonShapes(n), px = new Uint8Array(w * h * 4);
  const among = (list, i) => list.some((points) => isInside(points, left + (i % w) + 0.5, top + Math.floor(i / w) + 0.5));
  const inside = Array.from({ length: w * h }, (_, i) => among(shapes, i));
  const EDGE = 5, BANDS = [[1.5, [250, 255, 255, 255]], [3, [186, 244, 255, 235]], [4.5, [110, 224, 255, 200]], [Infinity, [64, 190, 250, 120]]]; // prettier-ignore
  for (let i = 0; i < w * h; i++) {
    let near = EDGE; // how far off its edge
    for (let dy = -EDGE; dy <= EDGE; dy++)
      for (let dx = -EDGE; dx <= EDGE; dx++) {
        const x = (i % w) + dx, y = Math.floor(i / w) + dy;
        if ((x >= 0 && x < w && y >= 0 && y < h && inside[y * w + x]) !== inside[i]) near = Math.min(near, Math.hypot(dx, dy));
      }
    if (among([DRAGON_EYE], i)) px.set([236, 253, 255, 230], i * 4);
    else if (inside[i]) px.set(BANDS.find(([upTo]) => near <= upTo)[1], i * 4);
    else if (near < EDGE) px.set([132, 92, 255, 200 - near * 40], i * 4);
  }
  return { effect: 'dragon', part: 'rush', px, w, h, pivot: [-left, -top] };
}

const cuts = Object.entries(PIECES).flatMap(([effect, parts]) =>
  Object.entries(parts).flatMap(([part, { pieces, colours }]) => pieces.map((piece) => ({ effect, part, ...cutPiece(piece, (x, y) => colours[at(x, y)]?.split(',').map(Number)) }))),
);
writeAtlas('garchomp-smash', [...cuts, ...[0, 1, 2, 3].map(dragon)]);
