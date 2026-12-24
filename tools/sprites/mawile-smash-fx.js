// Cuts the effects of Mawile's own looks of moves out of XxAlexsmashxX's sheet "Mawile" (kept in docs/smash; see mawile-smash.js, which cuts
// its poses) into an atlas for engine patch 71-mawile-moves, in the colours the anime gives them where the sheet's are not theirs:
//   wind      the wind out of its jaws, blowing to the right (gust), and whirling up round someone, held on the ground (whirl) (Fairy Wind)
//   ray       the star the crackling ray leaves from (star), and that ray, held at its left end (line) (Ice Beam)
//   gleam     the light its jaws gather (star), the beam's first part, held where it leaves, its middle, which is tiled, and its head, held
//             near its tip (Flash Cannon)
//   scuffle   the cloud of dust it romps in, a star, hearts and swirls flying out of it (Play Rough)
//   spikes    stone breaking out of the ground under its jaws, held on the ground (basic attacks)
//   beckon    the hand that beckons, on a flash of white (Taunt)
// Left out: the stream of fire (it is drawn pointed and hard; Mawile's Flamethrower stays the engine's, soft); the red sweep of one kick, a
// single frame; its opponents, its icons and the one frame of Mega Mawile.
//
//   public/assets/fx/mawile-smash.png and public/assets/fx/mawile-smash.json
//
// Run from the repository root: node tools/sprites/mawile-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, onGround, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

const img = smashSheet('mawile_sprite_sheet_credits_desc_by_xxalexsmashxx_dllclqv.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();

const BACKGROUND = '198,145,185';
// The sheet's colours, each to what it is drawn in; those not named stay as they are.
const FAIRY = { '250,175,255': '255,222,242', '210,119,255': '255,146,210', '150,94,255': '214,104,214' }; // (lilac on the sheet)
const SILVER = { '8,214,255': '150,166,196', '148,255,255': '214,224,240', '236,254,254': '255,255,255' }; // (light blue)
const ICE = { '0,198,231': '96,196,240', '90,255,255': '190,240,255' }; // (a hard cyan)
const PLAIN = {};

const leftEnd = ([x, y, , h]) => [x, y + h / 2];
/** Pieces of one kind, [region, pivot] each, in `colours`. */
const each = (boxes, pivot, colours) => ({ pieces: boxes.map((box) => [box, pivot]), colours });
/** Pieces in regions that have the place they are held at with them: [x, y, w, h, pivot x, pivot y]. */
const held = (boxes, colours) => ({ pieces: boxes.map(([x, y, w, h, ...pivot]) => [[x, y, w, h], pivot]), colours });

const PIECES = {
  wind: {
    gust: each([[1221, 718, 15, 35], [1241, 713, 53, 48], [1321, 714, 71, 47], [1410, 713, 74, 48]], middle, FAIRY),
    whirl: each([[422, 1353, 48, 23], [483, 1330, 63, 46], [560, 1305, 62, 71], [637, 1298, 62, 78], [714, 1272, 62, 104], [793, 1271, 62, 62]], onGround, FAIRY),
  },
  ray: {
    star: held([[913, 789, 32, 25, 928.5, 800.5], [961, 786, 30, 28, 976, 800], [1250, 785, 30, 29, 1265.5, 800.5], [1375, 789, 30, 25, 1390, 801]], ICE),
    line: held([[1036, 784, 75, 30, 1037, 800], [1139, 783, 102, 31, 1140, 798.5], [1264, 785, 102, 29, 1265, 800.5], [1389, 789, 103, 25, 1390, 801]], ICE),
  },
  gleam: {
    star: held([[385, 1136, 40, 45, 406, 1159], [439, 1128, 60, 57, 469, 1159], [508, 1128, 60, 60, 537, 1159], [579, 1129, 53, 60, 605, 1159], [640, 1130, 57, 56, 668, 1159]], SILVER),
    muzzle: held([[814, 1143, 69, 33, 844, 1160], [1014, 1144, 67, 32, 1042, 1160]], SILVER),
    middle: each([[894, 1153, 31, 14], [1092, 1154, 36, 13]], leftEnd, SILVER),
    head: held([[936, 1148, 64, 24, 984, 1160], [1139, 1149, 59, 23, 1184, 1160.5]], SILVER),
  },
  scuffle: { cloud: held([[113, 1218, 32, 26, 129, 1244], [163, 1204, 41, 38, 184, 1244], [219, 1207, 50, 40, 246, 1246], [281, 1204, 52, 45, 307, 1246], [339, 1200, 60, 62, 371, 1246], [401, 1204, 60, 62, 425, 1246]], PLAIN) },
  spikes: { rising: each([[105, 1421, 26, 3], [153, 1421, 31, 3], [196, 1413, 45, 11], [253, 1418, 41, 6], [356, 1419, 35, 5], [458, 1421, 31, 3], [564, 1421, 19, 3]], onGround, PLAIN) },
  beckon: { hand: each([[91, 1816, 11, 9], [115, 1812, 18, 18], [142, 1809, 30, 22], [174, 1807, 22, 25], [202, 1811, 22, 20], [231, 1807, 21, 24], [260, 1807, 20, 24], [289, 1807, 20, 24], [493, 1804, 18, 28], [518, 1814, 22, 15]], middle, PLAIN) },
}; // prettier-ignore

/** The colour a pixel is drawn in, nothing for the sheet's background. */
const colourOf = (colours) => (x, y) => (at(x, y) === BACKGROUND ? null : (colours[at(x, y)] ?? at(x, y)).split(',').map(Number));

const cuts = Object.entries(PIECES).flatMap(([effect, parts]) =>
  Object.entries(parts).flatMap(([part, { pieces, colours }]) => pieces.map((piece) => ({ effect, part, ...cutPiece(piece, colourOf(colours)) }))),
);
writeAtlas('mawile-smash', cuts);
