// Cuts the effects of Delphox's own looks of moves out of XxAlexsmashxX's sheet "Delphox" (kept in docs/smash; see delphox-smash.js, which
// cuts its poses) into an atlas for engine patch 64-delphox-moves:
//   coat     the fire round it as it flies, going right (Flame Charge)
//   gate     a ring of light, opening, seen from the side, and going out (Mystical Fire)
//   flame    a flame flying to the right, held at its head, smaller and smaller, in the engine's rosy colours of Mystical Fire
//   pillar   fire whirling up out of a ring on the ground, and dying away upwards (Fire Spin)
//   geyser   flames breaking out of the ground (basic attacks)
//   rays     rays of heat bursting out all round (Heat Wave, basic attacks)
//   stream   a stream of fire twisting as it goes right: its start, a length of it, its head (Overheat)
//   ray      a length of a ray of its mind's, and the ball of light at both its ends (Psybeam)
//   mandala  rings of beads of light, one in another, opening and going out (Expanding Force, basic attacks)
//   orb      a ball of light, growing and dwindling, and the spikes of light that shoot out of it (Dazzling Gleam)
//   ember    small balls of fire flying to the right, held at the ball itself (Ember)
//   jet      a jet of fire off its raised stick, up and to the right, held where it leaves it (basic attacks)
//   stick    its stick, alight at one end, spinning as it flies (basic attacks)
// Left out: the ring and the dart of light, the small sun and the star, the pane of light, all as on Braixen's and Fennekin's sheets
// (braixen-smash-fx.js, fennekin-smash-fx.js, whose pieces the patch draws); the small flame off its levelled stick (living flames,
// patch 34); the thin ray that holds its foes before the great stream; and its opponents, icons and large pictures.
//
//   public/assets/fx/delphox-smash.png and public/assets/fx/delphox-smash.json
//
// Run from the repository root: node tools/sprites/delphox-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

const img = smashSheet('delphox_sprite_sheet_credits_desc_by_xxalexsmashxx_dllcru7.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0);

/** Pieces of one kind, [region, pivot] each; `only`: the effect's colours, where something else is drawn with it; `recolour`: a colour of
 *  the sheet, to the one it is drawn in, or what makes that of it; `outside`: circles [x, y, r], a piece each, in which nothing is the effect's. */
const cut = (pieces, more) => ({ pieces, ...more });
const each = (boxes, pivot, more) => cut(boxes.map((box) => [box, pivot]), more);
/** Held at its head, `r` before its right end. */
const atHead = (r) => ([x, y, w, h]) => [x + w - r, y + h / 2];

const RAYS = ['255,128,0', '255,224,128', '218,11,11'], SPIKES = ['234,247,255', '164,204,249'];
// the sheet's jet is yellow with a red heart: fire is hottest in the middle
const HOT = { '251,242,54': '255,150,40', '191,78,0': '255,244,190' };
/** Mystical Fire's rose of the sheet's fire, the paler the hotter. */
function rosy(colour) {
  const [, green, blue] = colour.split(',').map(Number), heat = (green + blue / 2) / 382, [from, to, u] = heat < 0.5 ? [[190, 24, 140], [255, 112, 204], heat * 2] : [[255, 112, 204], [255, 240, 250], heat * 2 - 1];
  return from.map((c, i) => Math.round(c + (to[i] - c) * u)).join();
}

const PIECES = {
  coat: { fire: each([[651, 874, 111, 84], [784, 870, 111, 92]], middle) },
  gate: { gold: each([[509, 2048, 11, 27], [523, 2040, 15, 42], [541, 2034, 19, 54], [574, 2034, 19, 52]], middle) },
  flame: { flying: cut([[[602, 2044, 68, 29], 15], [[680, 2045, 67, 30], 15], [[761, 2048, 52, 23], 11], [[822, 2050, 53, 23], 11], [[886, 2054, 36, 16], 8], [[935, 2055, 37, 17], 8]].map(([box, r]) => [box, atHead(r)]), { recolour: rosy }) },
  // (the ground is at the middle of the ring on it)
  pillar: { fire: cut([[176, 2416, 52, 19], [238, 2406, 48, 23], [299, 2383, 63, 46], [376, 2358, 62, 71], [453, 2351, 62, 78], [530, 2325, 62, 104], [609, 2324, 62, 62]].map((box) => [box, ([x, , w]) => [x + w / 2, 2425]])) },
  geyser: { fire: cut([[2071, 2150, 24, 20], [2105, 2124, 32, 48], [2153, 2128, 32, 45], [2195, 2151, 24, 20]].map((box) => [box, ([x, , w]) => [x + w / 2, 2171]])) },
  rays: { burst: each([[1753, 3000, 79, 64], [1839, 2984, 111, 88], [1956, 2978, 127, 96], [2087, 2969, 143, 111]], middle, { only: RAYS }) },
  stream: { start: cut([[[347, 3336, 32, 27], [347, 3348]]]), body: cut([[[381, 3333, 40, 30], [381, 3348]]]), end: cut([[[423, 3333, 55, 30], [462, 3348]]]) },
  ray: { body: cut([[[1869, 2934, 32, 6], [1869, 2937]]]), end: each([[1904, 2930, 15, 14]], middle) },
  mandala: { opening: each([[239, 1701, 33, 33], [277, 1693, 49, 49], [331, 1690, 55, 55], [390, 1685, 65, 65], [459, 1685, 65, 65], [529, 1686, 63, 63]], middle) },
  orb: {
    light: each([[1067, 1589, 27, 27], [1104, 1576, 53, 53], [1218, 1574, 57, 57], [1280, 1578, 49, 49], [1344, 1586, 27, 27]], middle),
    spikes: cut([[[1596, 2803, 62, 77], [1627, 2841]], [[1671, 2787, 97, 98], [1717, 2841]], [[1788, 2801, 105, 89], [1838, 2841]]], { only: SPIKES, outside: [[1627, 2841, 14], [1717, 2841, 27], [1838, 2841, 28]] }),
  },
  ember: { ball: each([[280, 2054, 19, 12], [305, 2056, 18, 11], [329, 2055, 18, 12], [352, 2055, 19, 12], [375, 2055, 20, 9], [402, 2055, 17, 12], [424, 2054, 19, 13], [447, 2053, 20, 15], [470, 2054, 21, 12]], atHead(4)) },
  // held at the forked end of the stick
  jet: { up: cut([[[367, 1244, 100, 111], [436, 1271]], [[473, 1237, 106, 118], [543, 1271]], [[583, 1226, 111, 129], [654, 1271]], [[699, 1227, 112, 128], [770, 1271]], [[818, 1227, 111, 128], [889, 1271]], [[1006, 1227, 40, 34], [1005, 1270]], [[1131, 1226, 33, 36], [1121, 1272]]], { only: Object.keys(HOT), recolour: HOT }) },
  stick: { flying: each([[286, 2142, 36, 24], [328, 2142, 38, 20], [372, 2140, 36, 24], [418, 2144, 38, 20]], middle) },
}; // prettier-ignore

/** The effect's colour at a pixel of the sheet, or nothing. */
const pixelOf = ({ only, recolour = {}, outside }, i) => (x, y) => {
  const colour = at(x, y), [cx, cy, r] = outside?.[i] || [0, 0, 0];
  if (colour === BACKGROUND || only?.includes(colour) === false || Math.hypot(x - cx, y - cy) < r) return null;
  return (typeof recolour === 'function' ? recolour(colour) : recolour[colour] || colour).split(',').map(Number);
};

const cuts = Object.entries(PIECES).flatMap(([effect, parts]) => Object.entries(parts).flatMap(([part, how]) => how.pieces.map((piece, i) => ({ effect, part, ...cutPiece(piece, pixelOf(how, i)) }))));
writeAtlas('delphox-smash', cuts);
