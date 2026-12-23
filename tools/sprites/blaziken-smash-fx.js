// Cuts the effects of Blaziken's own looks of moves out of XxAlexsmashxX's sheet "Blaziken" (kept in docs/smash; see blaziken-smash.js,
// which cuts its poses) into an atlas for engine patch 62-blaziken-moves. Those round it are held where the middle of its trunk is, on
// the ground, so that they lie round the pose they were drawn with (named here):
//   swirl     fire flung out before its fist, held at the fist (Fire Punch; StraightPunch)
//   arc       the arc of fire its rising foot leaves (basic attacks; RisingKick)
//   blaze     a blaze shooting up before it, white first, held at its own foot (Blast Burn, basic attacks; SplitKick)
//   plume     ... and a thinner one (Blast Burn)
//   jet       fire driven out from its foot, drawn to the left, held at the foot (basic attacks; BackKick)
//   round     fire carried round it over the ground (basic attacks; LegSweep)
//   ring      a ring of fire winding up round it (basic attacks, Fire Punch; FistRaise)
//   guard     fire it draws round itself with its arms (Protect; GuardUp)
//   roll      the fire round it as it rolls, then a ball of fire with it inside (Flare Blitz, Heat Crash; FireRoll)
//   comet     a comet of fire flying to the right, held at the middle of whoever is in it, and it dying down (Flare Blitz)
//   shape     its shape in white fire, rushing to the right (Flame Charge, Temper Flare)
//   spiral    a burst of fire turning on itself, great and small (Blaze Kick, basic attacks)
//   orb       a ball of fire: growing over its hand, and flying to the right, held at the ball itself (basic attacks)
//   twins     two small ones turning round each other, and flying: ghost fire here (Will-O-Wisp)
//   storm     a whirlwind of fire rising out of the ground and dying down (Fire Spin)
//   cage      bars of fire turning round whoever stands in them (Fire Spin)
//   curl      tongues of fire curling in on themselves on the ground (Fire Spin)
// Left out: the same fire drawn smaller for blows not charged, the balls' copies for its throw in the air, and all drawn with Mega
// Blaziken, which are these again.
//
//   public/assets/fx/blaziken-smash.png and public/assets/fx/blaziken-smash.json
//
// Run from the repository root: node tools/sprites/blaziken-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

const img = smashSheet('blaziken_sprite_sheet_credits_desc_by_xxalexsmashxx_dllcku7.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0);

/** Pieces of one kind, [region, pivot] each; `only`: the effect's colours, where something else is drawn with it; `recolour`: a colour of
 *  the sheet, to the one it is drawn in. */
const cut = (pieces, more) => ({ pieces, ...more });
const each = (boxes, pivot) => boxes.map((box) => [box, pivot]);
/** Held on the line `y`, at the x given for each. */
const onLine = (y, boxes) => boxes.map(([x, ...box]) => [box, [x, y]]);

const ORANGE = '244,79,0', GOLD = '244,212,55', HOT = '252,250,232'; // prettier-ignore
const FIRE = { only: [ORANGE, GOLD, HOT] }, WHITE_FIRE = { only: [ORANGE, GOLD, HOT, '255,255,255'] }; // prettier-ignore
// Will-O-Wisp burns blue and violet in the anime, and white in the middle
const GHOST = { only: FIRE.only, recolour: { [ORANGE]: '92,60,208', [GOLD]: '110,170,255', [HOT]: '240,250,255' } };

const PIECES = {
  swirl: { fire: cut(each([[966, 455, 57, 40], [1054, 455, 54, 40], [1140, 455, 56, 40], [1226, 455, 54, 40], [1314, 455, 45, 40], [1399, 455, 45, 40]], ([x]) => [x, 474]), FIRE) },
  arc: { fire: cut(onLine(654, [[577, 594, 612, 28, 42], [650, 660, 604, 36, 46], [722, 730, 603, 40, 46], [803, 806, 603, 40, 46]]), FIRE) },
  blaze: { up: cut(onLine(818, [[672, 663, 758, 26, 60], [734, 726, 756, 32, 62], [800, 789, 752, 33, 66], [864, 853, 750, 36, 68], [934, 922, 753, 34, 65]]), WHITE_FIRE) },
  plume: { up: cut(onLine(818, [[148, 136, 764, 28, 54], [212, 201, 761, 27, 57], [276, 265, 759, 26, 58], [340, 329, 758, 25, 60]]), FIRE) },
  jet: { left: cut([[[566, 697, 12, 14], [574, 704]], [[604, 697, 44, 18], [640, 706]], [[676, 698, 42, 16], [712, 706]], [[746, 699, 27, 14], [768, 706]]], FIRE) },
  round: { fire: cut(onLine(1136, [[539, 519, 1124, 46, 13], [593, 600, 1113, 36, 23], [662, 640, 1112, 67, 24], [735, 712, 1112, 66, 24]]), FIRE) },
  ring: { fire: cut(onLine(1066, [[883, 860, 1040, 53, 27], [950, 919, 1012, 60, 54], [1013, 983, 1012, 61, 54], [1077, 1049, 1012, 63, 54], [1142, 1116, 1012, 56, 54], [1205, 1182, 1012, 52, 54]]), WHITE_FIRE) },
  guard: { fire: cut(onLine(1837, [[353, 330, 1800, 46, 37], [402, 378, 1800, 46, 37], [450, 426, 1800, 46, 37], [498, 474, 1800, 44, 37], [547, 520, 1798, 42, 38]]), FIRE) },
  roll: {
    round: cut(each([[774, 1500, 46, 40], [833, 1498, 46, 44]], middle), FIRE),
    ball: cut(each([[911, 1496, 73, 56]], middle), FIRE),
  },
  comet: {
    flying: cut(each([[998, 1514, 84, 45], [1086, 1514, 85, 45], [1174, 1514, 85, 45], [1262, 1514, 84, 45], [1350, 1514, 83, 45], [1437, 1514, 83, 45]], ([x, y, w]) => [x + w - 28, 1537]), FIRE),
    dying: cut([[[1526, 1514, 76, 45], [1576, 1537]], [[1608, 1514, 76, 45], [1660, 1537]]], FIRE),
  },
  shape: { fire: cut(onLine(1225, [[2233, 2187, 1168, 58, 58], [2292, 2248, 1168, 58, 58], [2359, 2312, 1168, 59, 58], [2423, 2382, 1168, 55, 58]]), { only: ['255,255,255', '255,228,0', '255,125,0'] }) },
  spiral: {
    great: cut([[[966, 1407, 55, 57], [993, 1435]], [[1046, 1401, 71, 70], [1081, 1436]], [[1126, 1400, 84, 78], [1170, 1436]], [[1216, 1399, 86, 80], [1262, 1436]], [[1304, 1397, 88, 81], [1351, 1436]]], FIRE),
    small: cut([[[986, 1361, 25, 27], [997.5, 1374.5]], [[1017, 1358, 33, 31], [1033.5, 1374.5]], [[1052, 1356, 42, 36], [1068, 1375]]], FIRE),
  },
  orb: {
    growing: cut(each([[456, 1645, 17, 26], [476, 1645, 17, 26], [496, 1645, 17, 26], [516, 1645, 17, 26], [536, 1645, 17, 26], [556, 1645, 17, 26]], ([x]) => [x + 8, 1662]), FIRE),
    flying: cut(each([[578, 1650, 29, 19], [610, 1650, 29, 19], [642, 1650, 29, 19], [674, 1650, 29, 19], [706, 1650, 29, 19], [738, 1650, 29, 19]], ([x, , w]) => [x + w - 8, 1660]), FIRE),
  },
  twins: {
    turning: cut([[1275, 1643, 26, 29], [1310, 1643, 27, 30], [1343, 1643, 29, 30], [1379, 1643, 28, 28], [1415, 1644, 29, 28], [1451, 1645, 25, 27]].map((box) => [box, middle(box)]), GHOST),
    flying: cut([[1487, 1645, 40, 25], [1535, 1645, 36, 25], [1580, 1645, 34, 25], [1621, 1645, 36, 25], [1663, 1645, 36, 25], [1704, 1645, 38, 25]].map(([x, y, w, h]) => [[x, y, w, h], [x + w - 12, 1657]]), GHOST),
  },
  storm: { fire: cut(onLine(1580, [[1981, 1960, 1555, 44, 26], [2037, 2008, 1510, 58, 71], [2103, 2070, 1503, 63, 78], [2172, 2139, 1499, 63, 82], [2243, 2210, 1497, 66, 84], [2319, 2286, 1495, 66, 86], [2401, 2368, 1494, 64, 87]]), { only: ['255,228,0', '255,125,0'] }) },
  cage: { bars: cut(onLine(1664, [[2296, 2271, 1595, 50, 70], [2351, 2326, 1595, 50, 70], [2405, 2379, 1595, 52, 70]])) },
  curl: { fire: cut(each([[2089, 1626, 39, 36], [2137, 1626, 32, 36], [2183, 1625, 30, 37], [2228, 1630, 28, 32]], ([x, , w]) => [x + w / 2, 1661])) },
}; // prettier-ignore

/** The effect's colour at a pixel of the sheet, or nothing. */
const pixelOf = ({ only, recolour = {} }) => (x, y) => {
  const colour = at(x, y);
  if (colour === BACKGROUND || only?.includes(colour) === false) return null;
  return (recolour[colour] || colour).split(',').map(Number);
};

const cuts = Object.entries(PIECES).flatMap(([effect, parts]) =>
  Object.entries(parts).flatMap(([part, how]) => how.pieces.map((piece) => ({ effect, part, ...cutPiece(piece, pixelOf(how)) }))),
);
writeAtlas('blaziken-smash', cuts);
