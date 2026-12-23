// Cuts the effects of Braixen's own looks of moves out of XxAlexsmashxX's sheet "Braixen (RoA)" (kept in docs/smash; see
// braixen-smash.js, which cuts its poses) into an atlas for engine patch 61-braixen-moves:
//   blaze     the 大 of white fire, streaming as it flies (Fire Blast)
//   whirl     ribbons of fire whirling up at the foot of its stick (Fire Spin)
//   bulb      a ball of fire flying to the right, its point behind it (Ember)
//   burst     a ball of fire opening into a ring, another ring aslant round it (basic attacks)
//   ground    fire breaking out over the ground to both sides (basic attacks)
//   stick     its burning stick, spinning as it flies (basic attacks)
//   ring      a ring of the mind's power, beads of light on it, seen from the side: white as it opens, then violet (Psyshock)
//   dart      the dart of light it lets through that ring (Psyshock)
//   ray       a length of a ray with a coil round it (Psybeam)
//   disc      a disc of the mind's power, a wave of them, and one breaking up (Light Screen, Psychic)
//   orb       a bubble of light with a star in it, and the fireworks it goes off in (Hidden Power)
// Left out: the small sun and the star with a pink rim, the leaping flames, all as on Fennekin's sheet (fennekin-smash-fx.js, whose
// pieces the patch draws); the bands of fire round its broom ride and the pillar of woven ribbons, which the patch winds round what is in
// them; the column of light, which the engine draws; the violet flames at its feet (living flames, patch 34); and its opponents, icons and
// large pictures.
//
//   public/assets/fx/braixen-smash.png and public/assets/fx/braixen-smash.json
//
// Run from the repository root: node tools/sprites/braixen-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, onGround, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

const img = smashSheet('braixen_roa_sprite_sheet_credits_desc_by_xxalexsmashxx_dgjsj89.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0);

const WHITE = '255,255,255', VIOLET = '211,81,219', LILAC = '231,158,235'; // prettier-ignore
/** Its balls of fire are rimmed with pink on the sheet; Ember is all fire in the anime. */
const NO_PINK = { '255,163,226': '255,150,60', '215,123,186': '224,84,28' };
const each = (boxes, pivot, how) => ({ pieces: boxes.map((box) => [box, pivot]), ...how });

/** Pieces of one kind, [region, pivot] each; `only`: the effect's colours, where something else is drawn with it; `recolour`: a colour of
 *  the sheet, to the one it is drawn in; `mirror`: the y whose upper side is drawn below it too, where the sheet has another thing there; `isElse`: where
 *  its pixels are another thing's. */
const PIECES = {
  // held at the middle of the 大, not of the streaks behind it
  blaze: { flying: { pieces: [[[1919, 1571, 47, 53], [1956, 1602]], [[1975, 1571, 51, 54], [2016, 1602]], [[2039, 1571, 52, 54], [2082, 1602]], [[2108, 1571, 48, 53], [2147, 1602]]] } },
  whirl: { small: each([[456, 1666, 39, 36], [504, 1666, 32, 36], [550, 1665, 30, 37], [595, 1670, 28, 32]], onGround) },
  bulb: { fire: each([[776, 1412, 39, 29], [821, 1414, 44, 26], [871, 1415, 44, 26], [921, 1412, 43, 29], [971, 1414, 43, 27], [1021, 1412, 43, 29]], ([x, y, w, h]) => [x + w - 14, y + h / 2], { recolour: NO_PINK }) },
  burst: { ring: { pieces: [[[507, 1017, 14, 13], [514, 1023.5]], [[540, 1014, 22, 20], [551, 1024]], [[583, 1009, 35, 29], [602, 1023.5]], [[636, 1005, 61, 46], [667, 1023.5]], [[711, 1001, 68, 52], [746.5, 1025]], [[788, 1000, 72, 45], [826, 1025]]] } },
  ground: { fire: each([[1805, 1357, 58, 11], [1874, 1349, 76, 19], [1962, 1323, 88, 43], [2062, 1313, 96, 34]], ([x, , w]) => [x + w / 2, 1368]) },
  stick: { flying: each([[1685, 1404, 19, 12], [1707, 1404, 19, 9], [1729, 1403, 19, 12], [1752, 1406, 19, 9]], middle) },
  ring: {
    white: { pieces: [[[300, 1091, 28, 34], [314, 1108]]], only: [WHITE] },
    violet: { pieces: [[[378, 1089, 31, 40], [394, 1108]]], only: [WHITE, VIOLET] },
  },
  dart: { light: { pieces: [[[564, 1095, 33, 26], [586, 1107.5]]], only: [WHITE, VIOLET], mirror: 1107, isElse: (x, y) => x < 577 && Math.abs(y - 1107.5) > 6 } },
  ray: { body: { pieces: [[[1174, 2713, 35, 7], [1174, 2716.5]]] } },
  disc: {
    whole: each([[175, 2075, 22, 38]], middle),
    wave: each([[253, 2074, 30, 40], [337, 2072, 39, 44]], middle),
    breaking: each([[352, 1897, 24, 30]], middle, { only: [LILAC, VIOLET] }),
  },
  orb: {
    star: each([[262, 2959, 22, 22]], middle),
    fireworks: each([[1277, 2686, 33, 33], [1315, 2678, 49, 49], [1368, 2674, 57, 57], [1428, 2669, 66, 67], [1496, 2669, 66, 67], [1566, 2669, 66, 67]], middle),
  },
}; // prettier-ignore

/** The effect's colour at a pixel of the sheet, or nothing. */
const pixelOf = ({ only, recolour = {}, mirror = Infinity, isElse }) => (x, y) => {
  const colour = at(x, y > mirror ? 2 * mirror + 1 - y : y);
  return colour === BACKGROUND || only?.includes(colour) === false || isElse?.(x, y) ? null : (recolour[colour] || colour).split(',').map(Number);
};

const cuts = Object.entries(PIECES).flatMap(([effect, parts]) => Object.entries(parts).flatMap(([part, how]) => how.pieces.map((piece) => ({ effect, part, ...cutPiece(piece, pixelOf(how)) }))));
writeAtlas('braixen-smash', cuts);
