// Cuts the effects of Gardevoir's own looks of moves out of XxAlexsmashxX's two sheets "Gardevoir" and PurpleShadow738's "My versions" and "v5.0" (kept
// in docs/smash; see gardevoir-smash.js, which cuts its poses) into an atlas for engine patch 89-gardevoir-moves, in the colours the anime
// gives them where the sheets' are not theirs. From the first sheet:
//   moon      the orb between its hands (orb), the full moon behind it (full), and the ring the orb leaves (ring: Moonblast)
//   shock     the orbs of its mind, gold lightning round them (orb), and the rings they leave (ring: Psyshock)
//   beam      a ball at either end (ball) and the light between them (body: Psybeam)
//   sleep     the rings out of its eyes, small to tall, going right (ring: Hypnosis)
//   leaf      leaves of light, their tips up right (green, violet, blue), and small ones (small: Magical Leaf)
//   bolt      lightning that comes down, held on the ground (ground), and what is left of it (rest: Thunderbolt)
//   star      light breaking out into stars joined by lines (burst: Dazzling Gleam), and its last stars (left)
//   hole      a hole in space, open to shut (open: Future Sight)
//   palm      the spark at its palm (spark), the light its arms leave: rising (up), before it (arc) and at its end (tip: basic attacks)
// from the second:
//   pane      a pane of glass, a sheen running over it (rose: Reflect; gold: Light Screen)
//   fist      what flashes where a fist lands, and its sparks (fire, thunder: Fire Punch, Thunder Punch)
//   frost     sparkles of ice (sparkle: a basic attack)
//   shadow    a ball of night (ball: Shadow Ball), its body as a shadow that sinks into the ground (sinks) and rises (rises: Shadow Sneak)
//   gold      a star of five points (five), and one that breaks into its points (breaks: Swift, a basic attack)
//   gap       a great black hole (open: Future Sight)
//   spark     a ball of lightning (ball) and the bolt that writhes out of it, right (run: Charge Beam)
//   note      notes in three colours (blue, red, green: Disarming Voice)
//   gleam     a ring of light with spikes that comes apart (ring: Dazzling Gleam)
//   wave      flowers of its mind, one in the other, that open and fade (flower: Confusion)
//   line      a line of light out of its eyes (still: Disable)
// and from "My versions":
//   disc      discs of light that flicker, then shrink into a ring (mind, gold: Expanding Force, Dazzling Gleam, basic attacks)
//   palm      a green sparkle over its palm (green: a basic attack)
//   cross     light that breaks out crosswise (burst: a basic attack)
// and from "v5.0":
//   palm      the arc of fire its arm leaves (fire: a basic attack)
// Left out: see docs/battle/nang-cap-pokemon.md, chapter 8.
//
//   public/assets/fx/gardevoir-smash.png and public/assets/fx/gardevoir-smash.json
//
// Run from the repository root: node tools/sprites/gardevoir-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, onGround, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

const FIRST = smashSheet('gardevoir_sprite_sheet_credits_desc_by_xxalexsmashxx_dgspbkv.png');
const SECOND = smashSheet('gardevoir_sprite_sheet_credits_desc_by_xxalexsmashxx_dkvul3e.png');
const MINE = smashSheet('gardevoir_sprite_sheet_my_versions_by_purpleshadow738_dhk6i0l.png');
const FIFTH = smashSheet('gardevoir_sprite_sheet_v5_0_by_purpleshadow738_dh3pxmb.png');
const at = (img, x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();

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
const ROSE_PANE = { '103,38,117': '226,84,160', '206,121,220': '255,150,206', '255,234,254': '255,240,250' }; // (violet, as Eevee's is rose)
const GOLD_PANE = { '103,38,117': '222,150,30', '206,121,220': '255,222,96', '255,234,254': '255,252,224' };
const FIRE_FLASH = same('255,255,255', '254,154,63', '203,107,12'), THUNDER_FLASH = same('255,255,255', '253,255,43', '224,135,29');
const FROST = same('129,225,255', '189,192,255', '131,137,255', '248,248,248');
const SHADOW_BALL = same('26,5,57', '122,69,200', '79,36,143');
const SHADE = { ...same('232,221,255', '255,255,255'), '42,41,39': '24,14,48', '79,36,143': '110,56,196' };
const GOLD_STAR = { '220,187,27': '240,176,30', '251,242,54': '255,244,120' }; // (dull)
const SPARK = { '0,198,231': '255,206,40', '90,255,255': '255,244,140', '255,255,255': '255,255,255' }; // (blue)
const NOTES = { blue: same('13,52,235', '57,91,239', '100,127,243'), red: same('249,4,1', '254,69,64', '255,131,128'), green: same('153,237,11', '183,243,78', '214,248,153') };
const GLEAM = { '234,247,255': '255,255,255', '164,204,249': '255,176,226' }; // (blue: the Fairy type's light is pink)
const WAVE = { '99,41,147': '222,92,232', '145,73,203': '255,190,255' }; // (too dark for the arenas)
const LINE = same('0,198,231', '90,255,255', '223,255,255');
const MIND_DISC = { '160,43,96': '170,50,190', '192,64,136': '214,84,222', '232,96,200': '246,140,246', '248,184,248': '255,206,255', '255,255,255': '255,255,255', '248,248,248': '255,255,255', '136,192,248': '246,140,246', '128,144,216': '214,84,222', '192,224,248': '255,206,255' }; // (crimson)
const GOLD_DISC = { '160,43,96': '250,176,60', '192,64,136': '255,204,90', '232,96,200': '255,230,130', '248,184,248': '255,246,190', '255,255,255': '255,255,255', '248,248,248': '255,255,255', '136,192,248': '255,230,130', '128,144,216': '255,204,90', '192,224,248': '255,246,190' };
const GREEN_SPARK = same('226,250,233', '57,213,102', '53,173,139');
const FIRE_ARC = { ...same('248,136,8', '248,216,0'), '208,32,0': '250,92,20' }; // (its end: too dark for the arenas)
const CROSS = same('142,24,61', '185,53,126', '229,85,194', '247,177,247', '177,134,220', '117,134,212', '101,85,177', '248,248,248', '254,254,254');
/** The great star alone, without the small ones round it: what hangs together with its middle. */
const inStar = (() => {
  const found = new Set(), next = [[437, 285]];
  for (const [x, y] of next) {
    if (found.has(`${x},${y}`) || !GOLD_STAR[at(SECOND, x, y)]) continue;
    found.add(`${x},${y}`);
    for (let n = 0; n < 9; n++) next.push([x + (n % 3) - 1, y + Math.floor(n / 3) - 1]);
  }
  return (x, y) => found.has(`${x},${y}`);
})();
/** All colours of an effect with more than a list would hold, `but` those round it. */
const everyColour = (...but) => new Proxy({}, { get: (_, colour) => (but.includes(colour) ? undefined : colour) });

/** Pieces of one kind, [region, pivot] each, in `colours`. */
const each = (boxes, pivot, colours, sheet = FIRST, scale = 1, isIn = () => true) => ({ pieces: boxes.map((box) => [box, pivot]), colours, sheet, scale, isIn });
/** Pieces in regions that have the place they are held at with them: [x, y, w, h, pivot x, pivot y]. */
const held = (boxes, colours, sheet = FIRST) => ({ pieces: boxes.map(([x, y, w, h, ...pivot]) => [[x, y, w, h], pivot]), colours, sheet, scale: 1, isIn: () => true });
const PANES = [[75, 38, 41, 27], [127, 38, 41, 27], [178, 38, 41, 27], [24, 38, 41, 27]]; // (the last: all white, as it flashes)
const DISCS = [[1448, 1868, 25, 25], [1447, 1899, 27, 28], [1446, 1932, 30, 31], [1449, 1966, 25, 25], [1447, 1994, 29, 29], [1446, 2027, 31, 31], [1449, 2062, 25, 25], [1448, 2092, 27, 27], [1447, 2122, 29, 29]]; // prettier-ignore
const CROSSES = [[732, 2419, 27, 28], [772, 2418, 42, 34], [829, 2416, 46, 36], [889, 2413, 51, 42], [956, 2413, 49, 47], [1025, 2413, 49, 48], [1092, 2413, 48, 47], [1156, 2412, 49, 48], [1221, 2412, 48, 47], [1281, 2414, 38, 47], [1330, 2416, 38, 46]]; // prettier-ignore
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
    green: held([[560, 2351, 14, 14, 566.5, 2358.5], [600, 2349, 19, 19, 609.5, 2358.5], [641, 2349, 21, 20, 651.5, 2358.5], [685, 2349, 20, 20, 694.5, 2358.5]], GREEN_SPARK, MINE),
    fire: held([[129, 375, 10, 15, 134, 382.5], [184, 373, 11, 16, 192, 381], [241, 373, 10, 15, 249, 381]], FIRE_ARC, FIFTH),
  },
  pane: { rose: each(PANES, middle, ROSE_PANE, SECOND), gold: each(PANES, middle, GOLD_PANE, SECOND) },
  fist: {
    fire: held([[362, 18, 17, 17, 370.5, 26.5], [394, 12, 28, 30, 407, 26.5]], FIRE_FLASH, SECOND),
    thunder: held([[362, 51, 17, 17, 370.5, 59.5], [394, 45, 28, 30, 407, 59.5]], THUNDER_FLASH, SECOND),
  },
  frost: { sparkle: each([[647, 58, 12, 12], [663, 56, 13, 13], [679, 56, 13, 15], [696, 57, 15, 13], [714, 55, 13, 15], [729, 56, 15, 13]], middle, FROST, SECOND) },
  shadow: {
    ball: each([[218, 606, 24, 24], [244, 606, 24, 24]], middle, SHADOW_BALL, SECOND),
    sinks: each([[331, 150, 36, 51], [411, 161, 19, 46], [445, 163, 19, 38], [477, 163, 19, 20]], onGround, SHADE, SECOND),
    rises: each([[381, 156, 17, 16], [477, 163, 19, 20], [507, 150, 40, 54]], onGround, SHADE, SECOND),
  },
  gold: {
    five: each([[395, 247, 81, 76]], middle, GOLD_STAR, SECOND, 0.4, inStar),
    breaks: held([[386, 226, 94, 126, 437, 285], [483, 226, 100, 126, 537, 285], [588, 226, 112, 126, 648, 285], [704, 226, 110, 126, 758, 285]], GOLD_STAR, SECOND),
  },
  gap: { open: each([[18, 437, 144, 144], [171, 438, 142, 142], [324, 439, 140, 140], [477, 440, 138, 138]], middle, everyColour('155,103,194', '101,49,130'), SECOND, 0.5) },
  spark: { ball: held([[357, 603, 24, 25, 369, 614.5]], SPARK, SECOND), run: held([[357, 603, 37, 25, 369, 614.5], [405, 600, 53, 28, 418.5, 612.5], [466, 598, 89, 30, 478.5, 612], [569, 597, 116, 31, 582.5, 613], [694, 599, 116, 29, 706.5, 613], [819, 603, 117, 25, 831.5, 615.5]], SPARK, SECOND) },
  note: Object.fromEntries(Object.entries(NOTES).map(([colour, colours], n) => [colour, each([[[576, 679], [589, 680], [604, 680]][n].concat(11, 14)], middle, colours, SECOND)])),
  gleam: { ring: held([[480, 800, 64, 60, 513, 831], [624, 776, 97, 98, 671, 829], [779, 772, 105, 109, 830, 829], [937, 770, 110, 111, 991, 829]], GLEAM, SECOND) },
  wave: { flower: held([[395, 960, 30, 44], [434, 950, 54, 64], [496, 950, 50, 64], [554, 950, 54, 64], [622, 950, 58, 64], [695, 948, 63, 68], [775, 946, 66, 72]].map((box, n) => [...box, [410, 460, 520.5, 581, 650, 726, 807][n], 982]), WAVE, SECOND) },
  line: { still: held([[217, 751, 52, 5, 217, 753.5]], LINE, SECOND) },
  disc: { mind: each(DISCS, middle, MIND_DISC, MINE), gold: each(DISCS, middle, GOLD_DISC, MINE) },
  cross: { burst: each(CROSSES, middle, CROSS, MINE) },
}; // prettier-ignore

const colourOf = ({ sheet, colours, isIn }) => (x, y) => isIn(x, y) && colours[at(sheet, x, y)]?.split(',').map(Number);
const cuts = Object.entries(PIECES).flatMap(([effect, parts]) =>
  Object.entries(parts).flatMap(([part, cut]) => cut.pieces.map((piece) => ({ effect, part, ...cutPiece(piece, colourOf(cut), cut.scale) }))),
);
writeAtlas('gardevoir-smash', cuts);
