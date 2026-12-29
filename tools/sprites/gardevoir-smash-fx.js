// Cuts the effects of Gardevoir's own looks of moves out of XxAlexsmashxX's sheet "Gardevoir" (kept in docs/smash; see
// gardevoir-smash.js, which cuts its poses) into an atlas for engine patch 89-gardevoir-moves, in the colours the anime gives them where
// the sheet's are not theirs:
//   moon      the orb between its hands (orb), the full moon behind it (full), and the ring the orb leaves (ring: Moonblast)
//   shock     the orbs of its mind, gold lightning round them (orb), and the rings they leave (ring: Psyshock)
//   beam      a ball at either end (ball) and the light between them (body: Psybeam)
//   sleep     the rings out of its eyes, small to tall, going right (ring: Hypnosis)
//   leaf      leaves of light, their tips up right (green, violet, blue), and small ones (small: Magical Leaf)
//   bolt      lightning that comes down, held on the ground (ground), and what is left of it (rest: Thunderbolt)
//   star      light breaking out into stars joined by lines (burst: Dazzling Gleam), and its last stars (left)
//   hole      a hole in space, open to shut (open: Future Sight)
//   palm      the spark at its palm (spark), the light its arms leave: rising (up), before it (arc) and at its end (tip: basic attacks)
// Left out: see docs/battle/nang-cap-pokemon.md, chapter 8.
//
//   public/assets/fx/gardevoir-smash.png and public/assets/fx/gardevoir-smash.json
//
// Run from the repository root: node tools/sprites/gardevoir-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

const img = smashSheet('gardevoir_sprite_sheet_credits_desc_by_xxalexsmashxx_dgspbkv.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();

// The colours of each effect on the sheet, each to what it is drawn in: whatever has another colour there is not the effect's.
const same = (...colours) => Object.fromEntries(colours.map((colour) => [colour, colour]));
const PINK = { ...same('253,218,240', '255,254,247', '254,156,232'), '116,58,112': '226,92,178' }; // (its rim: dark violet)
const MOON = { '255,254,247': '250,253,255', '253,218,240': '204,232,255', '254,156,232': '150,204,250', '116,58,112': '110,170,236' }; // (pink)
const MIND = same('138,0,111', '106,0,85', '182,24,182', '239,239,255', '232,203,0', '249,155,249', '255,0,255', '255,233,79', '255,252,225', '253,130,255');
const BEAM = same('239,239,255', '255,196,255', '140,55,255', '252,92,255', '84,35,176');
const VIOLET = { '64,0,85': '122,32,176', '85,0,85': '164,56,208', '102,0,102': '214,104,236', '119,0,119': '248,188,255', '136,0,136': '250,130,240', '153,0,153': '255,196,250' }; // (dark)
const GREEN = { '64,0,85': '34,128,52', '85,0,85': '62,176,74', '102,0,102': '118,226,112', '119,0,119': '206,255,186' }; // (violet)
// (its leaves are as pale as mist)
const GREEN_LEAF = { '107,164,115': '28,120,52', '123,197,164': '56,186,84', '164,230,197': '112,232,110', '197,230,188': '160,246,140', '213,238,213': '206,255,170', '230,221,238': '250,255,232' };
const VIOLET_LEAF = { '155,147,197': '104,64,200', '172,180,221': '150,110,236', '205,197,221': '206,176,255', '230,221,238': '246,232,255' };
const BLUE_LEAF = { '123,164,197': '34,120,210', '131,197,213': '48,150,224', '147,230,238': '60,196,240', '180,238,238': '96,214,250', '221,238,238': '214,246,255', '230,221,238': '255,255,255' };
const BOLT = { '255,249,249': '255,255,255', ...same('255,249,151', '255,240,0', '209,177,5') };
const STAR = { ...same('247,247,242', '129,225,255', '189,239,255'), '131,137,255': '255,150,222', '189,192,255': '255,206,240' }; // (blue)
const HOLE = { ...same('88,48,208', '136,184,248', '144,88,216'), '48,40,32': '16,8,40' }; // (brown)

/** Pieces of one kind, [region, pivot] each, in `colours`. */
const each = (boxes, pivot, colours) => ({ pieces: boxes.map((box) => [box, pivot]), colours });
/** Pieces in regions that have the place they are held at with them: [x, y, w, h, pivot x, pivot y]. */
const held = (boxes, colours) => ({ pieces: boxes.map(([x, y, w, h, ...pivot]) => [[x, y, w, h], pivot]), colours });
/** The burst's frames stand 40 px apart, each round the middle of its light. */
const BURST = [[328, 36], [368, 37], [406, 41], [448, 38], [489, 32], [530, 30], [572, 27], [610, 30]]; // prettier-ignore

const PIECES = {
  moon: {
    orb: each([[280, 1464, 24, 24], [309, 1462, 28, 28], [342, 1461, 30, 30], [377, 1460, 32, 32], [414, 1461, 30, 30]], middle, PINK),
    full: each([[414, 1461, 30, 30]], middle, MOON),
    ring: each([[449, 1460, 32, 32]], middle, PINK),
  },
  shock: {
    orb: held([[281, 1424, 25, 25, 293.5, 1436], [321, 1419, 25, 29, 333.5, 1436], [359, 1417, 33, 34, 376, 1435], [405, 1424, 28, 25, 420.5, 1436], [443, 1423, 28, 26, 457, 1436], [485, 1424, 26, 24, 497.5, 1436]], MIND),
    ring: each([[522, 1421, 32, 32], [568, 1419, 36, 36], [614, 1418, 42, 38]], middle, MIND),
  },
  beam: { ball: each([[310, 1526, 15, 14]], middle, BEAM), body: each([[328, 1530, 32, 6]], middle, BEAM) },
  sleep: { ring: each([[239, 1705, 7, 12], [249, 1700, 9, 22], [260, 1695, 12, 34], [274, 1689, 11, 48], [288, 1686, 13, 56]], middle, VIOLET) },
  leaf: {
    green: each([[1367, 932, 36, 43]], middle, GREEN_LEAF),
    violet: each([[1406, 932, 41, 47]], middle, VIOLET_LEAF),
    blue: each([[1453, 930, 44, 49]], middle, BLUE_LEAF),
    small: each([[197, 922, 10, 10], [218, 922, 11, 11]], middle, GREEN),
  },
  bolt: {
    ground: held([[369, 1152, 26, 77, 382, 1229], [406, 1152, 24, 64, 418, 1229]], BOLT),
    rest: held([[446, 1154, 27, 62, 459.5, 1229], [487, 1154, 29, 59, 501.5, 1229]], BOLT),
  },
  star: {
    burst: held(BURST.map(([x, w], n) => [x, 577, w, 36, 345.5 + 40 * n, 594.5]), STAR),
    left: each([[668, 598, 11, 10], [748, 601, 11, 9], [788, 601, 12, 10], [828, 602, 13, 10], [867, 602, 15, 11], [907, 604, 15, 9]], middle, STAR),
  },
  hole: { open: each([[1301, 1359, 48, 48], [1352, 1360, 46, 46], [1403, 1361, 44, 44], [1454, 1362, 42, 42]], middle, HOLE) },
  palm: {
    spark: each([[633, 415, 12, 12], [649, 413, 12, 13], [665, 413, 13, 15], [682, 414, 15, 13], [700, 412, 13, 15], [715, 413, 15, 13]], middle, VIOLET),
    up: each([[61, 997, 31, 24]], middle, VIOLET),
    arc: each([[106, 997, 33, 14]], middle, VIOLET),
    tip: each([[178, 1015, 6, 14]], middle, VIOLET),
  },
}; // prettier-ignore

const colourOf = (colours) => (x, y) => colours[at(x, y)]?.split(',').map(Number);
const cuts = Object.entries(PIECES).flatMap(([effect, parts]) =>
  Object.entries(parts).flatMap(([part, { pieces, colours }]) => pieces.map((piece) => ({ effect, part, ...cutPiece(piece, colourOf(colours)) }))),
);
writeAtlas('gardevoir-smash', cuts);
