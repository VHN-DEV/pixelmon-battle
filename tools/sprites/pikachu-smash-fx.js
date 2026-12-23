// Cuts the effects of Pikachu's own looks of moves out of XxAlexsmashxX's sheet "Pikachu" (kept in docs/smash; see pikachu-smash.js,
// which cuts its poses) into an atlas for engine patch 56-pikachu-moves:
//   ring    a ring of electricity round it: lit, swelling, and breaking up (Discharge, Spark, whatever its lightning strikes)
//   puff    the electricity its cheeks throw, two frames flickering and two breaking up (the wake of Wild Charge)
//   spark   sparks off its cheeks (as it gathers its power)
//   jolt    a jolt that hops over the ground: down on it, leaping up, over, coming down (basic attacks)
//   smear   its shape drawn out as it darts, in its colours and in its shiny ones (Quick Attack; the sheet's upright one is this one turned)
// The sheet's electricity is cyan; Pikachu's is yellow with a white core in the anime.
//
//   public/assets/fx/pikachu-smash.png and public/assets/fx/pikachu-smash.json
//
// Run from the repository root: node tools/sprites/pikachu-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, onGround, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

const img = smashSheet('pikachu_sprite_sheet_by_xxalexsmashxx_dfhvbii.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0);

const ELECTRIC = {
  '0,255,247': '255,232,60', '0,179,173': '240,176,0', // the rings
  '240,255,255': '255,255,255', '216,248,248': '255,252,206', '128,248,248': '255,236,84', '96,176,248': '255,208,36', '8,128,248': '240,170,0', // the rest
}; // prettier-ignore
// its own colours to PMD Pikachu's, as in pikachu-smash.js
const BODY = { '251,243,0': '255,247,0', '233,173,95': '223,183,0', '228,131,0': '167,111,0', '161,80,0': '167,111,0', '240,57,0': '215,63,0' };
const SHINY = { '251,243,0': '239,191,55', '233,173,95': '239,127,0', '228,131,0': '183,47,0', '161,80,0': '183,47,0', '240,57,0': '183,47,15' };

/** Pieces of one kind, [region, pivot] each, in the colours `recolour` gives. */
const cut = (pieces, recolour = {}) => ({ pieces, recolour });
const each = (boxes, pivot) => boxes.map((box) => [box, pivot]);
/** Held at the middle of its left or of its right edge. */
const leftEnd = ([x, y, , h]) => [x, y + h / 2];
const rightEnd = ([x, y, w, h]) => [x + w, y + h / 2];
const LEVEL = each([[235, 1361, 43, 8], [280, 1361, 117, 8], [398, 1355, 42, 12]], rightEnd); // prettier-ignore

const PIECES = {
  ring: { electric: cut([[[1437, 910, 35, 38], [1454.5, 929]], [[1492, 903, 52, 52], [1518, 929]], [[1555, 902, 56, 56], [1583.5, 929]], [[1619, 902, 58, 58], [1647.5, 929]], [[1687, 906, 52, 52], [1712, 929]]], ELECTRIC) },
  puff: { electric: cut(each([[846, 907, 31, 17], [882, 909, 31, 17], [932, 905, 39, 27], [984, 903, 32, 29]], leftEnd), ELECTRIC) },
  spark: { small: cut(each([[913, 935, 9, 7], [924, 937, 6, 5], [932, 935, 7, 6]], middle), ELECTRIC) },
  jolt: { hop: cut(each([[593, 1165, 18, 20], [611, 1167, 22, 18], [635, 1164, 27, 20], [664, 1167, 22, 17]], onGround), ELECTRIC) },
  smear: { normal: cut(LEVEL, BODY), shiny: cut(LEVEL, SHINY) },
}; // prettier-ignore

const cuts = Object.entries(PIECES).flatMap(([effect, parts]) =>
  Object.entries(parts).flatMap(([part, { pieces, recolour }]) => {
    const pixel = (x, y) => at(x, y) !== BACKGROUND && (recolour[at(x, y)] || at(x, y)).split(',').map(Number);
    return pieces.map((piece) => ({ effect, part, ...cutPiece(piece, pixel) }));
  }),
);
writeAtlas('pikachu-smash', cuts);
