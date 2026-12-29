// Cuts the effects of Corviknight's own looks of moves out of XxAlexsmashxX's sheet "Corviknight" (kept in docs/smash; see
// corviknight-smash.js, which cuts its poses) into an atlas for engine patch 87-corviknight-moves, in the colours the anime gives them:
//   gleam      the light that flashes before its beak (star), the beam's first part, held where it leaves, its middle, which is tiled, and
//              its head, held near its tip: white and pale cyan, as Skarmory's in the anime (Flash Cannon)
//   steel      the same, bristling, white and violet as Duraludon's and Lucario's in the anime, sparks as it breaks out (spark), and the
//              beam thinner and thinner as it dies (last, lastMiddle) (Steel Beam)
//   ram        the glow round it as it rushes on, held at the middle of its body (dash), and as it gathers (stand) (Take Down)
//   blade      a crescent of air flying to the right (Air Slash)
//   sweep      wind sweeping out over the ground to both sides (Tailwind, Defog, basic attacks)
//   dust       a puff of dust, held on the ground (where it lands)
// Left out: the whirlwinds, the rings of wind, the bow of air and Air Cutter's whirl of blades: they are the same drawings as on Talonflame's
// sheet (talonflame-smash-fx.js), and are drawn with its atlas; the green crystal of its shield; the Poké Balls and its opponents.
//
//   public/assets/fx/corviknight-smash.png and public/assets/fx/corviknight-smash.json
//
// Run from the repository root: node tools/sprites/corviknight-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, onGround, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

const img = smashSheet('corviknight_sprite_sheet_credits_desc_by_xxalexsmashxx_dlld4in.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0);

// The sheet's colours, each to what it is drawn in; what is not named is not the effect's (its body in the glow).
const GLEAM = { '8,214,255': '140,190,214', '148,255,255': '206,238,246', '236,254,254': '255,255,255' };
const STEEL = { '5,203,255': '128,92,226', '7,239,255': '158,126,246', '44,255,252': '188,164,255', '119,255,255': '214,198,255', '138,255,255': '226,214,255', '195,255,255': '238,230,255', '243,255,255': '255,255,255', '255,255,255': '255,255,255' }; // prettier-ignore
const GLOW = { '223,139,75': '255,186,92', '251,249,201': '255,246,206', '254,255,236': '255,254,240' };
const AIR = { '213,240,247': '252,254,255', '153,217,234': '196,230,250', '103,200,224': '124,186,232' };
const WIND = { '216,239,255': '248,252,255', '116,196,253': '168,212,244' };
const DUST = { '248,249,249': '248,249,249', '178,191,193': '196,206,208', '134,155,157': '150,164,168', '105,126,130': '120,136,142' };

const leftEnd = ([x, y, , h]) => [x, y + h / 2];
/** The middle of its body in one of the glow's frames: where the pose of the same frame has its centroid. */
function ofItsBody([x0, y0, w, h]) {
  const body = Array.from({ length: w * h }, (_, i) => [x0 + (i % w), y0 + Math.floor(i / w)]).filter(([x, y]) => at(x, y) !== BACKGROUND && !GLOW[at(x, y)]);
  return [0, 1].map((i) => body.reduce((sum, p) => sum + p[i], 0) / body.length);
}
/** Pieces of one kind, [region, pivot] each, in `colours`, `scale` times the sheet's size. */
const each = (boxes, pivot, colours, scale) => ({ pieces: boxes.map((box) => [box, pivot]), colours, scale });
/** Pieces in regions that have the place they are held at with them: [x, y, w, h, pivot x, pivot y]. */
const held = (boxes, colours, scale) => ({ pieces: boxes.map(([x, y, w, h, ...pivot]) => [[x, y, w, h], pivot]), colours, scale });
const HALF = 0.5; // (the beams are drawn several times as high as the bird)

const PIECES = {
  gleam: {
    star: held([[373, 1415, 45, 50, 396.5, 1441.5], [429, 1411, 60, 60, 459.5, 1441.5], [498, 1411, 60, 60, 527.5, 1441.5], [569, 1411, 54, 60, 595.5, 1441.5], [630, 1411, 58, 60, 658.5, 1441.5], [697, 1411, 58, 60, 725.5, 1441.5]], GLEAM, 0.7),
    muzzle: held([[814, 1415, 69, 55, 842, 1442.5], [1014, 1416, 67, 54, 1042, 1443]], GLEAM, HALF),
    middle: each([[894, 1431, 31, 23], [1092, 1432, 36, 22]], leftEnd, GLEAM, HALF),
    head: held([[936, 1423, 64, 39, 978, 1442.5], [1139, 1424, 59, 38, 1176, 1443]], GLEAM, HALF),
  },
  steel: {
    spark: held([[90, 2512, 28, 66, 90, 2545]], STEEL),
    muzzle: held([[132, 2480, 126, 128, 152, 2544], [454, 2480, 126, 128, 474, 2544]], STEEL, HALF),
    middle: each([[260, 2520, 64, 48], [582, 2517, 64, 54]], leftEnd, STEEL, HALF),
    head: held([[326, 2484, 126, 120, 416, 2544], [648, 2480, 126, 128, 738, 2544]], STEEL, HALF),
    last: held([[776, 2498, 126, 95, 796, 2545], [973, 2511, 126, 63, 993, 2542.5], [1176, 2528, 126, 30, 1196, 2543], [1378, 2536, 126, 13, 1398, 2542.5]], STEEL, HALF),
    lastMiddle: each([[904, 2527, 64, 36], [1101, 2529, 64, 27], [1304, 2537, 64, 12], [1506, 2540, 64, 5]], leftEnd, STEEL, HALF),
  },
  ram: {
    dash: each([[300, 573, 75, 33], [379, 573, 74, 34], [457, 573, 76, 33]], ofItsBody, GLOW),
    stand: each([[204, 570, 40, 39], [252, 569, 42, 41]], ofItsBody, GLOW),
  },
  blade: { air: each([[308, 1732, 57, 40]], middle, AIR) },
  sweep: { wind: each([[444, 1194, 45, 24], [498, 1194, 63, 24], [571, 1194, 113, 26], [694, 1194, 116, 27]], onGround, WIND) },
  dust: { puff: each([[393, 1366, 16, 15], [449, 1361, 24, 20], [521, 1360, 23, 21], [599, 1359, 22, 22], [681, 1358, 23, 23], [769, 1357, 22, 24], [856, 1359, 23, 22], [946, 1364, 20, 17]], onGround, DUST) },
}; // prettier-ignore

const colourOf = (colours) => (x, y) => colours[at(x, y)]?.split(',').map(Number);

const cuts = Object.entries(PIECES).flatMap(([effect, parts]) =>
  Object.entries(parts).flatMap(([part, { pieces, colours, scale }]) => pieces.map(([box, pivot]) => ({ effect, part, ...cutPiece([box, pivot === ofItsBody ? ofItsBody(box) : pivot], colourOf(colours), scale) }))),
);
writeAtlas('corviknight-smash', cuts);
