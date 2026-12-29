// Cuts the effects of Decidueye's own looks of moves out of XxAlexsmashxX's sheet "Decidueye" (kept in docs/smash; see decidueye-smash.js,
// which cuts its poses) into an atlas for engine patch 58-decidueye-moves:
//   quill    an arrow quill, and two bent by the speed they are flung at (what it shoots; the heart of Spirit Shackle's arrow)
//   arrow    what burns round Spirit Shackle's arrow: its fletching, a stretch of its trail, its head of ghostly fire
//   pinned   the target's shadow, an arrow through it between two rails (Spirit Shackle)
//   bow      the air bowing before it as it rushes, breaking up; of leaf green light and of ghostly fire (Grassy Glide, Phantom Force)
//   dark     a ring of the night bursting off it (Night Shade, its cloak thrown open)
//   rift     the hole into the dark it slips through (Phantom Force); veil: the dust it leaves (the same, and other ghostly moves)
//   leaf     leaves of light; whirl: a whirl of them bursting apart (Leaf Storm); sweep: four crescents round it (Leaf Blade)
//   meadow   a ring of grass and light opening over the ground (Grassy Terrain, Grass Pledge); column: light with leaves rising round it (Synthesis)
//   pillar   a pillar of leaf green light, its foot and the tile that carries on upwards (Grass Pledge, Grassy Terrain)
//   roots    roots breaking out of the ground and sinking back (Frenzy Plant); vine: a small one (Grass Knot)
//   gale     a white whirlwind: rising, and lying (Hurricane; Tailwind, Defog); ring: a ring of wind opening (Tailwind, Acrobatics)
//   dust     dust kicked up as it dashes off
// The sheet draws them as large as its Decidueye: they are cut down as that is, but for those that are drawn larger than on it (pinned,
// dark, whirl, meadow, roots, gale): the moves draw them smaller instead, so that their pixels do not show large. What it draws as a chequerboard is filled.
//
//   public/assets/fx/decidueye-smash.png and public/assets/fx/decidueye-smash.json
//
// Run from the repository root: node tools/sprites/decidueye-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, onGround, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

const SCALE = 0.52; // (as in decidueye-smash.js)

const img = smashSheet('decidueye_sprite_sheet_credits_desc_by_xxalexsmashxx_dlld35a.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0);

// the sheet's colours to ours, where they are not the anime's; to null: left out
const NIGHT = { '166,4,227': '92,36,170', '243,0,198': '196,92,236' };
const GHOST = { '17,17,164': '58,20,132', '133,23,174': '120,44,196', '228,50,180': '196,84,232', '234,159,244': '228,168,252' };
const LEAF = { '0,140,49': '30,140,40', '0,226,80': '88,206,60' };
const GLOW = { '0,168,121': '214,255,120', '11,100,73': '122,226,56', '0,0,0': null }; // the wing's light in Leaf Blade
const SUN = { '47,238,160': '150,240,110', '56,247,160': '176,248,128', '63,254,159': '206,255,160', '0,168,121': '70,190,60', '0,0,0': '28,110,40' };

const each = (boxes, pivot) => boxes.map((box) => [box, pivot]);
/** Held at the middle of its left or of its right edge. */
const leftEnd = ([x, y, , h]) => [x, y + h / 2];
const rightEnd = ([x, y, w, h]) => [x + w, y + h / 2];
/** Roots are held where they come out of the ground: they lean over to the right. */
const atRoot = ([x, y, w, h]) => [x + Math.min(w / 2, 34), y + h];
const cut = (boxes, pivot, how = {}) => ({ pieces: each(boxes, pivot), ...how });
/** Crescents of the sheet's, held at the middle of the ring they make. */
const SWEEP = [[2088, 1601, 22, 25], [2113, 1582, 26, 21], [2144, 1600, 21, 25], [2113, 1623, 26, 22]].map((box) => [box, [2126.5, 1613.5]]); // prettier-ignore

const PIECES = {
  quill: { level: cut([[1376, 417, 38, 5]], rightEnd), bent: cut([[1421, 400, 33, 36], [1462, 403, 15, 35]], middle) },
  arrow: { tail: cut([[491, 1766, 15, 16]], rightEnd), trail: cut([[514, 1769, 50, 10]], leftEnd), head: cut([[569, 1755, 52, 40]], rightEnd) },
  pinned: { shadow: cut([[2114, 1688, 51, 39]], middle, { filled: true, scale: 1 }) },
  bow: {
    leaf: cut([[645, 736, 39, 60], [697, 710, 52, 112], [765, 702, 60, 128], [846, 702, 60, 128]], rightEnd, { recolour: LEAF }),
    ghost: cut([[259, 1847, 39, 60], [311, 1821, 52, 112], [379, 1813, 60, 128], [460, 1813, 60, 128]], rightEnd, { recolour: GHOST }),
  },
  dark: { ring: cut([[190, 524, 28, 28], [234, 512, 52, 52], [303, 514, 48, 48], [370, 512, 51, 52], [442, 510, 55, 56], [520, 507, 50, 62], [573, 506, 42, 62], [618, 506, 44, 64]], middle, { recolour: NIGHT, scale: 1 }) },
  rift: { ball: cut([[2104, 1467, 70, 68]], middle) },
  veil: { dust: cut([[2401, 1585, 57, 66]], onGround, { hazy: true }) },
  leaf: { light: cut([[296, 875, 6, 7], [298, 890, 6, 7], [310, 873, 6, 7], [313, 860, 6, 7]], middle, { scale: 1 }) },
  whirl: { leaves: cut([[484, 1026, 89, 117], [591, 1043, 112, 102], [723, 1048, 157, 94]], middle, { scale: 1 }) },
  sweep: { light: { pieces: SWEEP, recolour: GLOW } },
  meadow: { ring: cut([[1350, 1391, 76, 31], [1439, 1387, 109, 36], [1564, 1375, 130, 57], [1708, 1366, 146, 67]], onGround, { recolour: LEAF, scale: 1 }) },
  column: { light: cut([[2483, 1552, 61, 103]], onGround, { recolour: SUN, filled: true }) },
  pillar: {
    foot: cut([[389, 2754, 35, 48], [429, 2754, 33, 48], [467, 2754, 60, 48], [532, 2754, 71, 48], [608, 2754, 65, 48], [678, 2754, 65, 48], [748, 2754, 67, 48], [820, 2754, 66, 48], [891, 2754, 47, 48], [943, 2754, 33, 48], [981, 2754, 35, 48]], onGround),
    up: cut([[389, 2714, 35, 35], [429, 2714, 33, 35], [467, 2714, 60, 35], [532, 2714, 71, 35], [608, 2714, 65, 35], [678, 2714, 65, 35], [748, 2714, 67, 35], [820, 2714, 66, 35], [891, 2714, 47, 35], [943, 2714, 33, 35], [981, 2714, 35, 35]], onGround),
  },
  roots: { brown: cut([[1580, 2535, 45, 29], [1635, 2509, 53, 55], [1696, 2490, 77, 76], [1780, 2473, 88, 92], [1875, 2459, 111, 104], [1993, 2454, 114, 110], [2113, 2469, 99, 94], [2216, 2473, 88, 92], [2321, 2492, 77, 76], [2417, 2510, 53, 55], [2492, 2538, 45, 29]], atRoot, { scale: 1 }) },
  vine: { green: cut([[2358, 2644, 14, 3], [2388, 2639, 18, 8], [2416, 2615, 18, 32], [2443, 2622, 18, 25], [2472, 2629, 18, 18], [2499, 2636, 20, 11], [2528, 2640, 18, 7]], onGround, { scale: 0.7 }) },
  gale: { rising: cut([[2101, 2061, 48, 23], [2162, 2038, 63, 46], [2239, 2013, 62, 71], [2316, 2006, 62, 78], [2393, 1980, 62, 104], [2472, 1979, 62, 62]], onGround, { scale: 1 }), lying: cut([[2273, 2106, 73, 48], [2373, 2107, 71, 47], [2462, 2106, 74, 48]], onGround, { scale: 1 }) },
  ring: { wind: cut([[2189, 2793, 36, 6], [2243, 2788, 59, 11], [2316, 2782, 107, 20], [2439, 2779, 110, 25]], middle) },
  dust: { dash: cut([[1398, 1329, 29, 12], [1449, 1326, 42, 15], [1516, 1316, 44, 25], [1589, 1313, 44, 28], [1650, 1313, 33, 28], [1697, 1314, 29, 27]], onGround) },
}; // prettier-ignore

const isDrawn = (x, y) => at(x, y) !== BACKGROUND;
/** The colour of a haze of loose dots at (x, y): that of its dots, where there are three or more round it. */
function haze(x, y) {
  const near = [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => [x + dx, y + dy])).filter((spot) => isDrawn(...spot));
  return near.length > 2 ? at(...near[0]) : null;
}
/** The colour a gap of a chequerboard is filled with: that of the pixel on its left, if there is one on its right too; or above and below. */
function filling(x, y) {
  for (const [dx, dy] of [[1, 0], [0, 1]]) if (isDrawn(x - dx, y - dy) && isDrawn(x + dx, y + dy)) return at(x - dx, y - dy); // prettier-ignore
  return null;
}

const cuts = Object.entries(PIECES).flatMap(([effect, parts]) =>
  Object.entries(parts).flatMap(([part, { pieces, recolour = {}, filled, hazy, scale = SCALE }]) => {
    const pixel = (x, y) => {
      const own = hazy ? haze(x, y) : isDrawn(x, y) ? at(x, y) : filled && filling(x, y), colour = own in recolour ? recolour[own] : own;
      return colour && colour.split(',').map(Number);
    };
    return pieces.map((piece) => ({ effect, part, ...cutPiece(piece, pixel, scale) }));
  }),
);
writeAtlas('decidueye-smash', cuts);
