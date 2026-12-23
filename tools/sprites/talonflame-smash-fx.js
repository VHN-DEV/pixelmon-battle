// Cuts the effects of Talonflame's own looks of moves out of XxAlexsmashxX's sheet "Talonflame" (kept in docs/smash; see
// talonflame-smash.js, which cuts its poses) into an atlas for engine patch 55-talonflame-moves:
//   cloak      the fire round its body as it rushes on, two frames in three pieces each (the last of them goes ahead): orange (Flame
//              Charge) and blue (Brave Bird)
//   bird       ... in the shape of a bird of fire (Flare Blitz)
//   bow        the wave before it in a dive, still, then breaking over the target (Brave Bird)
//   gather     golden sparks that run together into a ball of light round it (Flame Charge)
//   jet        fire shooting up from where its talons scrape (Temper Flare)
//   geyser     fire breaking out of the ground (Temper Flare, basic attacks)
//   burst      the blaze where a rush of fire strikes, thrown on the way it went (Flame Charge)
//   flame      a flame left standing on the ground (Flame Charge)
//   wave       fire running over the ground to both sides: red (Heat Wave) and white (Overheat)
//   whirl      a whirl round whoever stands in it, rising and dying down: fire (Fire Spin) and wind (Razor Wind)
//   roll       a whirl of wind lying on its side (Acrobatics)
//   crescents  blades of air turning round each other (Razor Wind, Air Cutter)
//   ring       a ring of wind (Tailwind, Defog)
//   glow       its shape as light, from the front, wings down (Tailwind)
//   ball       a small ball of fire, flying to the right (basic attacks)
//   breath     fire just out of its beak (Flamethrower)
//   sun, dome  Overheat's: the fire gathering in a ball, and swelling over the target, bands of wind round it
//   blast      ... and blowing up (Flare Blitz too)
// Left out: Defog's plain disc, which the patch draws, and the Fletchlings' and the other birds' drawings.
//
//   public/assets/fx/talonflame-smash.png and public/assets/fx/talonflame-smash.json
//
// Run from the repository root: node tools/sprites/talonflame-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

const img = smashSheet('talonflame_sprite_sheet_credits_desc_by_xxalexsmashxx_dkvzw1b.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0);

/** Pieces of one kind, [region, pivot] each. `only`: the effect's colours, where something else is drawn beside it; `recolour`: a colour
 *  of the sheet, to the one it is drawn in; `scale`: how large it is kept, of its size on the sheet. */
const cut = (pieces, more) => ({ pieces, ...more });
const each = (boxes, pivot) => boxes.map((box) => [box, pivot]);
/** Held on the ground at `y`, in its middle or as far right of its left edge as `dx` says. */
const onLine = (y, dx) => ([x, , w]) => [x + (dx ?? w / 2), y]; // prettier-ignore

// Brave Bird is wrapped in light blue fire in the anime; the sheet's wave is a deep blue
const WAVE = { '24,104,232': '34,132,236', '32,160,248': '74,190,250', '40,200,248': '110,212,250', '112,216,248': '146,230,252', '184,232,248': '206,246,255', '48,200,248': '110,212,250' };
const BLUE_FIRE = { '237,79,0': '34,132,236', '237,156,5': '104,210,250', '237,237,18': '222,250,255', '255,228,11': '222,250,255' };
// the wind's whirls are grey on the sheet: white with a breath of cyan in the anime
const WIND = { '231,231,239': '244,252,255', '198,198,189': '190,226,240', '173,173,165': '140,196,222' };
// every other frame of the dome is a dull ochre on the sheet: glowing, so that it flickers as fire does and not as a lamp
const GLOWING = { '208,160,0': '255,212,84', '200,128,0': '250,176,44', '208,144,0': '252,192,60', '192,104,0': '240,140,24', '184,88,0': '228,116,16', '184,72,0': '214,92,12' };
/** The whirls' six frames: [x, y, w, h], and how far right of its left edge the middle is. */
const whirl = (dx, dy, ground) =>
  [[1383, 802, 48, 23], [1444, 779, 63, 46], [1521, 754, 62, 71], [1598, 747, 62, 78], [1675, 721, 62, 104], [1754, 720, 62, 62]].map(([x, y, w, h], i) => [[x + dx, y + dy, w, h], [x + dx + (i ? 31 : 15), ground]]); // prettier-ignore

/** The cloak's frames: its three pieces are apart on the sheet; held at the middle of the bird in them, 76 px from the tail's end. */
const cloak = (part) => [[[440, 565, 46, 36], [493, 564, 41, 39], [537, 565, 15, 36]], [[563, 562, 46, 43], [615, 562, 41, 42], [662, 565, 15, 38]]].map((frame) => [frame[part], [frame[part][0] + [76, 30, -11][part], 583]]); // prettier-ignore

const PIECES = {
  cloak: {
    tail: cut(cloak(0)), middle: cut(cloak(1)), nose: cut(cloak(2)),
    blueTail: cut(cloak(0), { recolour: BLUE_FIRE }), blueMiddle: cut(cloak(1), { recolour: BLUE_FIRE }), blueNose: cut(cloak(2), { recolour: BLUE_FIRE }),
  }, // prettier-ignore
  // held at the middle of its breast
  bird: { fire: cut([[1310, 1302, 111, 69], [1433, 1302, 111, 69], [1556, 1302, 113, 69], [1698, 1307, 113, 69]].map(([x, y, w, h]) => [[x, y, w, h], [x + 74, y + 38]])) },
  // held at its foremost point
  bow: {
    still: cut([[[568, 651, 39, 60], [604, 681]]], { recolour: WAVE }),
    breaking: cut([[[620, 625, 52, 112], [664, 681]], [[688, 617, 60, 128], [738, 681]], [[769, 617, 39, 128], [800, 681]], [[819, 639, 12, 77], [824, 681]]], { recolour: WAVE }),
  },
  gather: { light: cut(each([[683, 1489, 22, 32], [723, 1495, 18, 20], [758, 1494, 20, 22], [793, 1494, 35, 22]], middle)) },
  // from its lower left end
  jet: { up: cut([[299, 899, 42, 44], [351, 882, 54, 62], [416, 885, 57, 62], [484, 891, 58, 59], [553, 894, 56, 58], [616, 905, 57, 49]].map(([x, y, w, h]) => [[x, y, w, h], [x, y + h]])) },
  geyser: { fire: cut([[[1592, 1448, 34, 42], [1609, 1490]], [[1640, 1413, 51, 79], [1665, 1490]], [[1702, 1396, 48, 96], [1727, 1490]], [[1776, 1406, 27, 26], [1776, 1490]]]) },
  burst: { fire: cut([[1234, 1552, 27, 29], [1268, 1523, 42, 58], [1316, 1527, 49, 54], [1372, 1532, 55, 48], [1433, 1535, 60, 46], [1518, 1527, 60, 52], [1597, 1540, 60, 38], [1683, 1533, 61, 38], [1751, 1554, 61, 21]].map(([x, y, w, h]) => [[x, y, w, h], [x + w - 20, 1566]])) },
  flame: { ground: cut(each([[1407, 1469, 24, 20], [1441, 1443, 32, 48], [1489, 1447, 32, 45], [1531, 1470, 24, 20]], onLine(1490))) },
  wave: {
    red: cut(each([[460, 1205, 58, 11], [529, 1197, 76, 19], [617, 1171, 88, 43], [717, 1161, 97, 34]], onLine(1216))),
    white: cut(each([[894, 2281, 58, 11], [963, 2273, 76, 19], [1051, 2247, 88, 43], [1151, 2237, 97, 34]], onLine(2292))),
  },
  whirl: {
    fire: cut(whirl(0, 0, 825), { only: ['255,247,74', '255,90,0', '255,173,0'] }),
    wind: cut(whirl(-2, 231, 1056), { recolour: WIND }),
  },
  roll: { wind: cut(each([[1552, 1084, 73, 48], [1652, 1085, 71, 47], [1741, 1084, 74, 48]], middle), { recolour: WIND }) },
  crescents: { air: cut(each([[1410, 848, 78, 83], [1520, 848, 83, 85], [1637, 848, 80, 84], [1742, 848, 80, 80]], middle)) },
  ring: { wind: cut(each([[573, 1542, 51, 54], [639, 1544, 52, 52], [707, 1543, 51, 54], [772, 1542, 52, 52]], middle)) },
  // its feet, as in the pose it is the shape of (SkyBeat's second frame)
  glow: { body: cut([[[508, 1556, 46, 34], [531, 1590]]]) },
  // at the ball itself, its right end
  ball: { fire: cut([[373, 1438, 15, 9], [401, 1438, 18, 9], [430, 1438, 20, 9]].map(([x, y, w, h]) => [[x, y, w, h], [x + w - 4.5, y + 4.5]]), { only: ['255,128,0', '255,224,128', '218,11,11', '255,158,0', '255,53,0', '255,106,0'] }) },
  // from its left end
  breath: { fire: cut([[[1466, 1160, 52, 38], 1186], [[1529, 1170, 51, 30], 1190], [[1584, 1169, 61, 33], 1192], [[1650, 1172, 59, 30], 1193], [[1714, 1166, 53, 37], 1191], [[1774, 1167, 47, 35], 1188]].map(([box, y]) => [box, [box[0], y]])) },
  sun: { fire: cut(each([[85, 2394, 48, 46]], middle)) },
  dome: {
    swelling: cut(each([[155, 2375, 80, 63], [243, 2342, 120, 96], [367, 2337, 128, 101]], onLine(2438)), { recolour: GLOWING }),
    // the wind's bands reach out of it to one side or the other: held at the dome's middle
    windy: cut([[[546, 2336, 150, 97], [614, 2434]], [[714, 2331, 130, 101], [780, 2433]], [[889, 2336, 138, 96], [949, 2433]], [[1045, 2331, 140, 101], [1109, 2433]]], { recolour: GLOWING }),
  },
  blast: {
    fire: cut([
      [[50, 2537, 88, 46], [93, 2583]], [[180, 2533, 194, 54], [276, 2587]], [[423, 2507, 248, 84], [546, 2590]], [[727, 2505, 281, 85], [867, 2589]], [[1064, 2499, 284, 90], [1206, 2589]],
      [[37, 2623, 328, 112], [201, 2734]], [[398, 2619, 322, 118], [559, 2736]], [[754, 2618, 342, 118], [925, 2735]], [[1107, 2609, 332, 124], [1273, 2732]],
      [[32, 2785, 336, 118], [200, 2902]], [[402, 2787, 340, 114], [572, 2900]], [[779, 2850, 162, 52], [860, 2901]], [[1000, 2876, 174, 28], [1087, 2902]],
    ], { scale: 0.6 }),
  }, // prettier-ignore
}; // prettier-ignore

const byComma = (colour) => colour.split(',').map(Number);
/** The effect's colour at a pixel of the sheet, or nothing. */
const pixelOf = ({ only, recolour = {} }) => (x, y) => {
  const colour = at(x, y);
  return (only ? only.includes(colour) : colour !== BACKGROUND) && byComma(recolour[colour] || colour);
};

const cuts = Object.entries(PIECES).flatMap(([effect, parts]) =>
  Object.entries(parts).flatMap(([part, how]) => how.pieces.map((piece) => ({ effect, part, ...cutPiece(piece, pixelOf(how), how.scale) }))),
);
writeAtlas('talonflame-smash', cuts);
