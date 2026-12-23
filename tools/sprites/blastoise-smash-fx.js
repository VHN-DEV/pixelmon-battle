// Cuts the effects of Blastoise's own looks of moves out of XxAlexsmashxX's sheet "Blastoise" (kept in docs/smash; see blastoise-smash.js,
// which cuts its poses) into an atlas for engine patch 59-blastoise-moves:
//   bullet    a slug of water off a cannon (basic attacks)
//   ball      a ball of water: turning, flying, bursting (Water Pulse)
//   orb       water packed into an orb in the mouth of a cannon; beam: the spiral of water it shoots, its muzzle, a stretch of it winding
//             on, its head (Hydro Cannon)
//   jet       the jet a cannon thrusts it up with, from the muzzle down (Flip Turn, Skull Bash, Water Spout)
//   geyser    water breaking out of the ground, and falling back (Water Pledge)
//   twister   a funnel of water (Whirlpool); band: bands of water winding round (Aqua Tail, Rapid Spin)
//   burst     a ring of foam and frost breaking open (whatever its water strikes); splash: water thrown up round its feet; drops: off its head
//   spray     water thrown back off it as it rushes (Aqua Jet, Wave Crash)
//   ray       the crackling star of an ice ray at its mouth and the line it draws; ice: crystals growing, whitening and breaking (Ice Beam)
//   earth     the ground bursting up on both sides (Earthquake)
//   bubble    a small one and a large one (Bubble Beam)
//   claw      the sweep of a claw; hit: the air split by a kick
// The sheet's water is half purple; in the anime it is a clear blue with white in it.
//
//   public/assets/fx/blastoise-smash.png and public/assets/fx/blastoise-smash.json
//
// Run from the repository root: node tools/sprites/blastoise-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, onGround, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

const img = smashSheet('blastoise_sprite_sheet_credits_desc_by_xxalexsmashxx_dllcc8u.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0);

// the sheet's colours to the anime's; to null: left out
const DEEP = '24,92,190', BLUE = '44,140,232', SKY = '104,196,250', PALE = '190,236,255', WHITE = '255,255,255'; // prettier-ignore
const BALL = { '165,154,239': SKY, '33,105,165': DEEP, '189,195,255': PALE, '90,121,189': BLUE, '255,251,231': WHITE, '132,251,255': '150,240,255' };
const JET = { '112,136,240': BLUE, '120,152,240': '70,164,244', '128,112,224': '30,112,212', '104,176,248': SKY, '144,208,248': '140,214,252' };
const GEYSER = { '195,197,255': PALE, '119,122,229': SKY, '81,84,194': BLUE };
const SPIRAL = { '88,72,152': DEEP, '104,128,224': BLUE, '0,184,248': SKY, '128,232,248': '214,246,255' };
const FUNNEL = { '184,216,232': '206,242,255', '0,128,168': '64,170,240', '0,56,88': '22,96,190' };
const FOAM = { '187,187,206': null };
const EARTH = { '247,82,0': '112,72,42', '255,198,8': '170,118,68', '255,235,164': '224,194,146' };
const DROPS = { '0,0,128': '104,189,230' };

const each = (boxes, pivot) => boxes.map((box) => [box, pivot]);
/** Held at the middle of its left or of its right edge, or of its top. */
const leftEnd = ([x, y, , h]) => [x, y + h / 2];
const rightEnd = ([x, y, w, h]) => [x + w, y + h / 2];
const topEnd = ([x, y, w]) => [x + w / 2, y];
/** Pieces of one kind, held at `pivot` each; recolour: the sheet's colours to ours, or a function of them; only: the colours that are of it. */
const cut = (boxes, pivot, recolour = {}, only = null) => ({ pieces: each(boxes, pivot), recolour, only });

/** The bands of water are a photograph's thousands of colours, ringed in black: brought down to our five, the black left out. */
const BANDS = [[70, null], [120, DEEP], [150, BLUE], [185, SKY], [222, PALE], [256, WHITE]]; // prettier-ignore
const bandColour = (colour) => {
  const [r, g, b] = colour.split(',').map(Number);
  return b < 110 || b < r ? null : BANDS.find(([to]) => 0.3 * r + 0.59 * g + 0.11 * b < to)[1];
};
/** Its own colours of the sheet, and no stray pixel of a neighbour's. */
const FLAMES = Object.keys(EARTH);

const PIECES = {
  bullet: { water: cut([[905, 1755, 44, 20], [962, 1756, 44, 20]], rightEnd) },
  ball: {
    turning: cut([[1029, 1751, 32, 28]], middle, BALL),
    flying: cut([[1069, 1757, 47, 22], [1125, 1757, 49, 22]], rightEnd, BALL),
    burst: cut([[1189, 1749, 34, 30], [1249, 1743, 49, 36], [1310, 1741, 50, 38]], middle, BALL),
  },
  orb: { water: cut([[427, 2918, 7, 7], [437, 2913, 16, 16], [456, 2911, 20, 20]], middle, SPIRAL) },
  beam: {
    muzzle: cut([[480, 2900, 22, 40]], leftEnd, SPIRAL),
    // (its turns are 16 px apart: four steps of them winding on)
    turns: cut([[614, 2900, 17, 40], [610, 2900, 17, 40], [606, 2900, 17, 40], [602, 2900, 17, 40]], leftEnd, SPIRAL),
    head: cut([[537, 2900, 23, 40]], rightEnd, SPIRAL),
  },
  jet: { down: cut([[1334, 2043, 21, 32], [1372, 2019, 27, 64], [1412, 2020, 23, 62]], topEnd, JET) },
  geyser: {
    up: cut([[422, 1153, 34, 4], [470, 1154, 35, 3], [512, 1154, 40, 3], [570, 1109, 40, 48], [624, 1090, 92, 67]], onGround, GEYSER),
    crown: { pieces: [[[731, 1090, 108, 67], [787, 1157]], [[842, 1090, 118, 67], [895, 1157]]], recolour: GEYSER },
  },
  twister: { water: cut([[914, 1953, 47, 48], [966, 1953, 48, 48], [1019, 1951, 48, 50], [1072, 1951, 47, 50], [1124, 1954, 44, 47]], onGround, FUNNEL) },
  band: { water: cut([[2328, 2080, 84, 73], [2418, 2083, 82, 71], [2526, 2080, 79, 71], [2630, 2084, 78, 71]], middle, bandColour) },
  burst: { foam: { pieces: [[[531, 813, 25, 27], [543.5, 826.5]], [[573, 803, 50, 51], [598, 828.5]], [[633, 795, 63, 65], [664.5, 827.5]], [[704, 791, 74, 72], [741, 828]], [[797, 791, 74, 74], [834, 828]]], recolour: FOAM } },
  splash: { water: { pieces: [[[568, 1474, 70, 18], [603, 1491]], [[655, 1473, 63, 18], [686.5, 1490]]], recolour: {} } },
  drops: { water: cut([[359, 1201, 43, 62], [415, 1197, 35, 39], [462, 1195, 34, 28]], middle, DROPS) },
  spray: { water: cut([[282, 262, 97, 28], [390, 262, 97, 28]], rightEnd) },
  ray: {
    star: { pieces: [[[651, 1850, 22, 25], [663, 1863]], [[699, 1847, 24, 28], [712, 1860]], [[760, 1847, 26, 28], [773, 1860]], [[1113, 1850, 22, 25], [1125, 1863]]], recolour: {} },
    line: { pieces: [[[780, 1845, 69, 30], [780, 1860]], [[886, 1844, 93, 24], [886, 1859]], [[1010, 1846, 94, 26], [1010, 1861]], [[1135, 1850, 95, 25], [1135, 1863]]], recolour: {} },
  },
  ice: {
    growing: cut([[1258, 1880, 41, 9], [1307, 1869, 44, 20], [1362, 1852, 49, 37], [1424, 1841, 52, 48]], onGround),
    whole: cut([[1488, 1839, 53, 48], [1544, 1838, 53, 48], [1605, 1838, 53, 48]], onGround),
    breaking: { pieces: [[[1662, 1830, 60, 58], [1692, 1887]], [[1722, 1828, 66, 60], [1754, 1887]], [[1793, 1830, 68, 60], [1826, 1887]]], recolour: {} },
  },
  earth: { arcs: cut([[644, 2092, 57, 11], [724, 2084, 75, 19], [813, 2059, 87, 44], [914, 2057, 95, 36]], onGround, EARTH, FLAMES) },
  bubble: { small: cut([[2647, 2647, 12, 12]], middle), large: cut([[2664, 2636, 36, 35]], middle) },
  claw: { sweep: cut([[2484, 2283, 43, 49], [2543, 2283, 42, 49], [2601, 2283, 43, 49], [2676, 2283, 28, 50]], rightEnd) },
  hit: { kick: cut([[531, 1018, 11, 21], [553, 1000, 26, 50], [590, 993, 34, 61]], rightEnd) },
}; // prettier-ignore

const cuts = Object.entries(PIECES).flatMap(([effect, parts]) =>
  Object.entries(parts).flatMap(([part, { pieces, recolour, only }]) => {
    const changed = typeof recolour === 'function' ? recolour : (colour) => (colour in recolour ? recolour[colour] : colour);
    const pixel = (x, y) => {
      const colour = at(x, y), ours = colour === BACKGROUND || (only && !only.includes(colour)) ? null : changed(colour);
      return ours && ours.split(',').map(Number);
    };
    return pieces.map((piece) => ({ effect, part, ...cutPiece(piece, pixel) }));
  }),
);
writeAtlas('blastoise-smash', cuts);
