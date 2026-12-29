// Cuts the effects of Typhlosion's and Hisuian Typhlosion's own looks of moves out of XxAlexsmashxX's sheets "Typhlosion" and "Typhlosion
// (Hisuian)" (kept in docs/smash; see typhlosion-smash.js, which cuts their poses) into an atlas for engine patch 91-typhlosion-moves. The
// fire is on both sheets, and cut from the first. Those that stand on the ground are held where they touch it, the others at their middle:
//   wheel     fire whirling round it as it rolls, growing, whole, and flying apart; the violet one is Hisui's (Flame Wheel, Flare Blitz)
//   spark     a burst of sparks before its mouth (Fire Fang, basic attacks)
//   jet       a jet of fire, down to the right, held at the mouth (Flamethrower)
//   blast     a round blast: a flash of white, then fire closing up (Flare Blitz)
//   crown     fire breaking out of the ground all round it, higher and higher (Overheat, Lava Plume)
//   blaze     a blaze let out with all its fire, over to the left, held where it starts, and it dying down (Overheat)
//   comet     a comet of fire flying to the right, held at the middle of whoever is in it (Flame Charge)
//   eruption  a column of fire out of the ground: white-hot, whole, and what is left of it; the same in Hisui's violet (Eruption)
//   rock      the rocks it throws up (Eruption)
//   whirl     fire winding up round whoever stands in it, higher and higher (Fire Spin, Blast Burn)
//   plume     a cloud of burning ash, and it tearing apart (Lava Plume)
//   fist      a crescent of light its fist leaves, held at the shoulder (Focus Punch, Dynamic Punch)
//   breath    a breath of thick fire, to the right, held at the mouth, and it burning out on the ground (Inferno, basic attacks)
//   pillar    fire shooting up out of the ground, small and high (Fire Punch, Temper Flare)
//   ball      a ball of fire turning on itself, and it bursting (Incinerate, basic attacks)
// and, of Hisui's sheet only:
//   ghost     a ghost fire: hovering, and flying to the right, its eye open, held at the eye (Infernal Parade, Will-O-Wisp)
//   shadow    a ball of shadow, and the rings of night it bursts into (Shadow Ball, Infernal Parade)
// Left out: what its orbs look like in other colours.
//
//   public/assets/fx/typhlosion-smash.png and public/assets/fx/typhlosion-smash.json
//
// Run from the repository root: node tools/sprites/typhlosion-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, onGround, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

const FIRE_SHEET = smashSheet('typhlosion_sprite_sheet_credits_desc_by_xxalexsmashxx_dkvzutp.png');
const GHOST_SHEET = smashSheet('typhlosion_hisuian_sprite_sheet_credits_desc_by_xxalexsmashxx_dkvzv8w.png');
const colourAt = (img, x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();

/** Pieces of one kind, [region, pivot] each. `only`: the effect's colours, where something else is drawn with it; `recolour`: a colour of the
 *  sheet, to the one it is drawn in; `sheet`: Hisui's, if it is on that. `turned`: a quarter turn, what points up on the sheet to the right. */
const cut = (pieces, more) => ({ pieces, ...more });
const each = (boxes, pivot) => boxes.map((box) => [box, pivot]);
/** Held at the point (x, y) of the sheet given after each box. */
const heldAt = (rows) => rows.map(([x, y, w, h, ...pivot]) => [[x, y, w, h], pivot]);

const BODY = ['0,0,0', '8,8,8', '51,51,51', '72,88,144', '48,56,136', '96,128,168', '136,170,193', '172,204,221', '240,240,239', '255,248,240', '255,240,194', '255,234,176', '255,226,155', '159,94,124', '250,31,0', '152,0,0'];
const WHITE = ['255,255,255'];
const GHOST = { sheet: GHOST_SHEET };

const ERUPTION = heldAt([[225, 1586, 34, 42, 242, 1625], [273, 1551, 51, 79, 298.5, 1625], [335, 1534, 47, 96, 358.5, 1625], [409, 1544, 36, 26, 427, 1625]]); // prettier-ignore

const WHEEL = heldAt([[27, 409, 31, 30, 38, 424], [64, 400, 48, 50, 84, 426], [110, 400, 52, 52, 138, 426], [166, 396, 62, 56, 193, 426], [234, 394, 70, 70, 272, 427], [332, 392, 64, 74, 360, 428], [404, 400, 60, 66, 433, 428]]); // prettier-ignore
const VIOLET_FIRE = ['130,0,204', '191,14,255', '234,7,243', '255,0,175'];

const PIECES = {
  wheel: { round: cut(WHEEL, { not: BODY }), violet: cut(WHEEL, { ...GHOST, only: VIOLET_FIRE }) },
  spark: { burst: cut(heldAt([[483, 506, 24, 29, 493, 520], [513, 503, 30, 36, 525, 520], [550, 501, 32, 38, 565, 520], [593, 498, 34, 44, 607, 520]])) },
  jet: { out: cut(heldAt([[194, 1347, 53, 40, 195, 1362], [250, 1347, 59, 42, 251, 1363], [312, 1351, 62, 39, 313, 1367], [378, 1350, 60, 40, 379, 1368], [442, 1353, 54, 37, 443, 1368], [502, 1346, 48, 44, 503, 1364]])) },
  blast: { round: cut(each([[181, 1281, 20, 20], [207, 1267, 48, 48], [261, 1269, 44, 44], [311, 1269, 44, 44], [361, 1272, 38, 38], [405, 1276, 30, 30]], middle)) },
  crown: { up: cut(each([[365, 1440, 58, 11], [434, 1432, 76, 19], [522, 1406, 88, 43], [621, 1394, 98, 38]], onGround)) },
  blaze: { out: cut(heldAt([[749, 1420, 27, 32, 774, 1448], [783, 1390, 42, 62, 823, 1446], [831, 1395, 49, 57, 877, 1444], [887, 1400, 55, 51, 940, 1445], [948, 1403, 60, 49, 1005, 1445], [1030, 1395, 64, 56, 1089, 1445], [1110, 1393, 63, 57, 1169, 1445], [1196, 1401, 64, 42, 1255, 1440], [1264, 1422, 64, 24, 1324, 1434]])) },
  comet: {
    flying: [[[645, 1465, 15], [644, 1483, 41], [645, 1527, 46]], [[696, 1465, 15], [693, 1483, 41], [693, 1527, 46]]],
  },
  eruption: { up: cut(ERUPTION), violet: cut(ERUPTION, { recolour: { '239,239,24': '240,214,255', '239,165,8': '184,118,250', '239,90,0': '108,44,200' } }) },
  rock: { thrown: cut(each([[460, 1592, 12, 10], [477, 1586, 22, 16], [505, 1581, 22, 24]], middle)) },
  whirl: { up: cut(heldAt([[176, 1930, 48, 23, 199, 1950], [237, 1907, 63, 46, 268, 1950], [314, 1882, 62, 71, 345, 1950], [391, 1875, 62, 78, 422, 1950], [468, 1848, 62, 105, 499, 1950], [547, 1847, 62, 63, 578, 1950]])) },
  plume: { cloud: cut(heldAt([[21, 2285, 68, 53, 60, 2320], [115, 2285, 71, 54, 154, 2320], [209, 2284, 73, 56, 247, 2320], [304, 2284, 78, 62, 342, 2320], [398, 2280, 80, 64, 436, 2320], [494, 2279, 79, 64, 532, 2320], [590, 2281, 70, 62, 628, 2320]])) },
  fist: { arc: cut(heldAt([[1431, 793, 45, 43, 1434, 820], [1490, 789, 40, 47, 1488, 820]]), { only: WHITE }) },
  breath: { out: cut(heldAt([[997, 863, 66, 48, 997, 884], [1097, 848, 80, 63, 1097, 884], [1224, 854, 82, 58, 1219, 884], [1362, 868, 80, 44, 1345, 884], [1500, 876, 66, 36, 1485, 884]]), { not: BODY }) },
  pillar: { up: cut(each([[988, 971, 24, 20], [1022, 945, 32, 48], [1070, 949, 32, 45], [1112, 972, 24, 20]], onGround)) },
  ball: {
    turning: cut(each([[1169, 971, 24, 24], [1221, 972, 24, 24], [1272, 972, 24, 24]], middle)),
    burst: cut(heldAt([[1340, 973, 23, 23, 1351.5, 984.5], [1372, 968, 31, 31, 1387, 984], [1406, 967, 34, 36, 1423, 984], [1446, 966, 38, 38, 1465, 984]])),
  },
  ghost: {
    hovering: cut(each([[942, 1350, 17, 26], [961, 1350, 18, 26], [981, 1350, 18, 26], [1001, 1350, 18, 26], [1021, 1350, 18, 26], [1041, 1350, 18, 26]], ([x, y, w, h]) => [x + w / 2, y + h - 8]), GHOST),
    flying: cut(each([[1070, 1356, 29, 21], [1101, 1356, 30, 21], [1133, 1356, 30, 21], [1165, 1356, 30, 21], [1197, 1356, 30, 21], [1229, 1356, 30, 21]], ([x, y, w, h]) => [x + w - 8, y + h / 2]), GHOST),
  },
  shadow: {
    ball: cut(each([[1264, 1254, 24, 24], [1290, 1254, 24, 24]], middle), GHOST),
    rings: cut(heldAt([[1038, 1150, 34, 44, 1055, 1172], [1076, 1140, 58, 64, 1105, 1172], [1138, 1140, 54, 64, 1165, 1172], [1198, 1140, 58, 64, 1227, 1172], [1264, 1140, 62, 64, 1295, 1172], [1338, 1136, 66, 72, 1371, 1172], [1416, 1134, 72, 76, 1452, 1172]]), GHOST),
  },
}; // prettier-ignore

/** The effect's colour at a pixel of the sheet, or nothing. */
const pixelOf = ({ sheet = FIRE_SHEET, only, not, recolour = {} }) => {
  const backgrounds = [colourAt(sheet, 0, 0), sheet === GHOST_SHEET && colourAt(sheet, 1030, 1130)];
  return (x, y) => {
    const colour = colourAt(sheet, x, y);
    return backgrounds.includes(colour) || only?.includes(colour) === false || not?.includes(colour) ? null : (recolour[colour] || colour).split(',').map(Number);
  };
};

/** The comet, drawn upright and in three parts, 3 px apart: put together, and laid down to fly to the right. */
function comet(parts) {
  const pixel = pixelOf({ recolour: { '237,237,18': '255,226,84', '255,228,11': '255,226,84', '237,156,5': '255,160,30' } }); // (warmer: its yellow is a lemon's)
  const LEFT = 640 + (parts[0][0] > 680 ? 50 : 0), WIDE = 50, MIDDLE = 26;
  const rows = parts.flatMap(([, y, h]) => Array.from({ length: h }, (_, i) => y + i));
  const [w, h] = [rows.length, WIDE];
  // (up on the sheet is to the right here: row 0 is its nose)
  return cutPiece([[0, 0, w, h], [w - MIDDLE, h / 2]], (x, y) => pixel(LEFT + y, rows[w - 1 - x]));
}

const cuts = Object.entries(PIECES).flatMap(([effect, parts]) =>
  Object.entries(parts).flatMap(([part, how]) => (effect === 'comet' ? how.map(comet) : how.pieces.map((piece) => cutPiece(piece, pixelOf(how)))).map((piece) => ({ effect, part, ...piece }))),
);
writeAtlas('typhlosion-smash', cuts);
