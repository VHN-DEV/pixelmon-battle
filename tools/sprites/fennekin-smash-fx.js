// Cuts the effects of Fennekin's own looks of moves out of XxAlexsmashxX's sheet "Fennekin" (kept in docs/smash; see fennekin-smash.js,
// which cuts its poses) into an atlas for engine patch 60-fennekin-moves:
//   sun     the ball of white fire, bands of gold round it, that grows before its mouth (Fire Blast)
//   star    the great five-pointed star of fire it becomes, and that star breaking up (Fire Blast)
//   plume   fire and smoke breaking out of the ground (Fire Blast)
//   comet   the fire round it as it runs, going right, held at its middle (Flame Charge)
//   ember   small balls of fire flying to the right, held at the ball itself (Ember, basic attacks)
//   wisp    a swirling ball of ghost fire, and it bursting (Will-O-Wisp)
//   blast   a blast going off (basic attacks)
//   spikes  fire flaring up in spikes, from its foot (basic attacks)
//   arc     the arc its tail leaves as it turns over (basic attacks)
//   burst   fire bursting out to the right (Ember, basic attacks) and up (Sunny Day, basic attacks)
//   ring    a ring of fire round it as it turns (basic attacks)
//   pane    a pane of light, a gleam running over it (Light Screen)
// Left out: the whirl of fire, the breath, the flames on the ground and the geyser, the same as on Talonflame's sheet
// (talonflame-smash-fx.js, whose pieces the patch draws), and its opponents, icons and large pictures.
//
//   public/assets/fx/fennekin-smash.png and public/assets/fx/fennekin-smash.json
//
// Run from the repository root: node tools/sprites/fennekin-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

const img = smashSheet('commission_fennekin_sprite_sheet_by_xxalexsmashxx_dllcqwy.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0);

/** Pieces of one kind, [region, pivot] each; `only`: the effect's colours, where something else is drawn with it; `recolour`: a colour of
 *  the sheet, to the one it is drawn in; `fill`: what any other colour becomes that is not in `skip`. */
const cut = (pieces, more) => ({ pieces, ...more });
const each = (boxes, pivot) => boxes.map((box) => [box, pivot]);
/** Held at a point (dx, dy) of its box, dx from its right end if negative. */
const held = (dx, dy) => ([x, y, w]) => [x + (dx < 0 ? w : 0) + dx, y + dy]; // prettier-ignore

// Will-O-Wisp burns blue and violet in the anime, and white in the middle; the sheet's balls are red and yellow
const GHOST = { '248,23,23': '92,60,208', '248,152,0': '84,140,250', '248,232,0': '206,240,255', '244,212,55': '110,170,255', '252,250,232': '240,250,255', '244,79,0': '92,60,208' };
const FIRE = ['255,128,0', '255,224,128', '218,11,11'];
const RING = ['255,255,0', '255,66,0'];
const EDGE = '103,38,117', SHINE = '255,234,254', PANE = '206,121,220'; // prettier-ignore
const FUR = ['0,0,0', '11,21,50', '255,227,125', '232,167,93', '186,107,58', '255,118,77', '217,59,35', '148,24,24', '255,255,255', '196,196,196'];

const PIECES = {
  sun: { fire: cut(each([[206, 1848, 45, 50], [276, 1846, 47, 52]], middle), { only: ['244,212,55', '255,255,255', '255,170,111', '255,213,183', '255,142,63', '255,241,231', '255,156,86', '255,198,159', '255,227,207', '255,184,135'] }) },
  // held at the middle of the star, not of the streaks behind it
  star: {
    whole: cut([[[331, 1844, 57, 58], [368, 1874]], [[401, 1843, 57, 57], [438, 1874]], [[471, 1846, 57, 55], [508, 1874]]]),
    breaking: cut([[[544, 1847, 44, 53], [573, 1874]], [[606, 1845, 56, 56], [642, 1874]], [[684, 1845, 44, 56], [712, 1874]]], { only: ['244,212,55'] }),
  },
  plume: { fire: cut([[[189, 456, 99, 77], [238, 531]], [[292, 438, 90, 96], [344, 531]], [[388, 426, 85, 109], [440, 531]], [[481, 428, 71, 107], [526, 531]], [[563, 435, 56, 94], [606, 531]]]) },
  comet: { fire: cut([[[300, 1244, 102, 39], [376, 1263]], [[423, 1242, 102, 43], [499, 1263]]]) },
  ember: { ball: cut(each([[195, 1207, 21, 15], [218, 1207, 21, 15], [242, 1207, 21, 15], [266, 1207, 21, 15], [289, 1207, 22, 15], [315, 1207, 20, 15], [338, 1207, 21, 15], [361, 1207, 22, 16], [384, 1207, 23, 15]], held(-4.5, 8)), { only: FIRE }) },
  wisp: {
    ball: cut(each([[994, 1403, 24, 24], [1046, 1404, 24, 24], [1097, 1404, 24, 24]], middle), { recolour: GHOST }),
    bursting: cut(each([[1165, 1405, 23, 23], [1198, 1402, 29, 27], [1231, 1399, 36, 32]], middle), { recolour: GHOST }),
  },
  blast: { fire: cut(each([[1145, 1464, 20, 20], [1171, 1450, 48, 48], [1225, 1452, 44, 44], [1275, 1452, 44, 44], [1325, 1455, 38, 38], [1369, 1459, 30, 30]], middle)) },
  // from its lower left end
  spikes: { up: cut(each([[982, 1521, 30, 56], [1044, 1517, 32, 60], [1112, 1513, 31, 63], [1177, 1511, 34, 65], [1246, 1514, 32, 61]], ([x, y, , h]) => [x + 11, y + h])) },
  arc: { fire: cut([[[1078, 1593, 22, 36], [1078, 1611]], [[1146, 1601, 30, 40], [1150, 1614]], [[1215, 1603, 35, 39], [1219, 1615]], [[1291, 1611, 34, 31], [1292, 1615]]]) },
  burst: {
    side: cut(each([[892, 1674, 36, 34], [951, 1672, 32, 47], [1010, 1670, 36, 51], [1070, 1670, 35, 51], [1129, 1668, 36, 54], [1188, 1666, 36, 56]], ([x]) => [x, 1695])),
    up: cut(each([[871, 1743, 34, 36], [930, 1748, 47, 32], [989, 1745, 51, 36], [1050, 1746, 51, 35], [1109, 1746, 54, 36], [1168, 1744, 56, 38]], ([x, , w]) => [x + w / 2, 1780])),
  },
  // held at the middle of whoever turns in it
  ring: { fire: cut([[[171, 996, 76, 31], [221, 1010]], [[260, 992, 109, 36], [319, 1008]], [[385, 982, 130, 57], [454, 1008]], [[529, 976, 146, 67], [603, 1008]]], { only: RING }) },
  // it shows whoever stands behind it, which the patch does by drawing it thin; before the gleam has passed, the bare pane
  pane: { light: cut(each([[52, 1349, 41, 27], [103, 1349, 41, 27], [155, 1349, 41, 27], [206, 1349, 41, 27], [265, 1349, 39, 27]], ([x, y], i) => [x + 20.5, y + 13.5]), { recolour: { [EDGE]: EDGE, [SHINE]: SHINE }, fill: PANE, skip: FUR }) },
}; // prettier-ignore

/** The effect's colour at a pixel of the sheet, or nothing. */
const pixelOf = ({ only, recolour = {}, fill, skip }) => (x, y) => {
  const colour = at(x, y);
  if (colour === BACKGROUND || only?.includes(colour) === false || skip?.includes(colour)) return null;
  return (recolour[colour] || fill || colour).split(',').map(Number);
};

const cuts = Object.entries(PIECES).flatMap(([effect, parts]) =>
  Object.entries(parts).flatMap(([part, how]) => how.pieces.map((piece) => ({ effect, part, ...cutPiece(piece, pixelOf(how)) }))),
);
writeAtlas('fennekin-smash', cuts);
