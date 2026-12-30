// Cuts the effects of Eevee's own looks of moves out of XxAlexsmashxX's sheet "Eevee" (kept in docs/smash; see eevee-smash.js, which cuts
// its poses) into an atlas for engine patch 114-eevee-moves:
//   star      the star of Swift, in gold: seen from the front (spin), and turned more and more as it shoots off, going right (fly)
//   comet     the light it runs in, going right (rush: Take Down)
//   rocks     the earth it breaks out of, from the first to the last tick (burst: Dig)
//   dust      two curls of it going up on both sides, from the first to the last tick (curls), a heap (heap) and wisps (wisps)
//   ring      the rings of its cry, going up (cry: a basic attack)
//   beam      Hyper Beam, from its thickest to its thinnest, going right: its root, a piece of its length and its head (root, length,
//             head), and the light it breaks out of (flash)
//   evolved   what it can evolve into, each standing there: Vaporeon, Jolteon and Flareon as they cry, the five others still
// Left out: see docs/battle/nang-cap-pokemon.md, chapter 8.
//
//   public/assets/fx/eevee-smash.png and public/assets/fx/eevee-smash.json
//
// Run from the repository root: node tools/sprites/eevee-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, onGround, writeAtlas } = require('./smash-fx');
const { smashSheet, smearOf } = require('./smash-poses');

const img = smashSheet('eevee_sprite_sheet_credits_desc_by_xxalexsmashxx_dkvzzyu.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 100);

/** All that is there but the background; only what is in the colours given; all but those; the dust, that hangs together with the background. */
const all = (x, y) => (at(x, y) === BACKGROUND ? null : at(x, y));
const only = (...colours) => (x, y) => (colours.includes(at(x, y)) ? at(x, y) : null); // prettier-ignore
const but = (...colours) => (x, y) => (colours.includes(at(x, y)) ? null : all(x, y)); // prettier-ignore
const DUST = ['204,162,116', '199,151,104', '166,123,88', '200,153,106'];
const dustIn = (box, found = smearOf({ box, smear: DUST }, at, BACKGROUND)) => (x, y) => (found.has(`${x},${y}`) ? at(x, y) : null); // prettier-ignore

/** The star in the gold it has in the anime, without the white lines of its flight: the move draws light behind it instead. */
const GOLD = { '0,0,0': '184,116,20', '240,251,62': '255,228,92', '229,215,31': '255,200,56', '223,187,15': '242,168,32' };
const golden = (x, y) => GOLD[at(x, y)] ?? null;

/** Pieces of one kind, [region, pivot] each, in what `colourAt` says of a pixel (or a function of the region that does). */
const each = (boxes, pivot, colourAt) => boxes.map((box) => [box, pivot, colourAt]);
/** Pieces in regions that have the place they are held at with them: [x, y, w, h, pivot x, pivot y]. */
const held = (boxes, colourAt) => boxes.map(([x, y, w, h, ...pivot]) => [[x, y, w, h], pivot, colourAt]);
const dusty = (boxes) => boxes.map(([x, y, w, h, ...pivot]) => [[x, y, w, h], pivot, dustIn([x, y, w, h])]);

const PIECES = {
  star: { spin: held([[649, 1441, 33, 30, 670, 1457]], golden), fly: held([[695, 1441, 33, 30, 716, 1457], [738, 1448, 38, 18, 763, 1457]], golden) },
  comet: { rush: held([[548, 1492, 52, 60, 584, 1522], [612, 1492, 50, 60, 647, 1522], [682, 1490, 46, 62, 712, 1522], [750, 1488, 48, 62, 782, 1521]], but('0,0,0')) },
  rocks: { burst: held([[1234, 903, 50, 46, 1259, 942], [1287, 903, 66, 46, 1322, 942], [1357, 903, 77, 46, 1397, 942], [1437, 903, 84, 46, 1480, 942], [1524, 903, 93, 46, 1572, 942], [1620, 903, 98, 49, 1670, 942], [1721, 903, 104, 50, 1772, 942], [1828, 903, 79, 50, 1880, 942]], but('255,255,255')) },
  dust: {
    curls: dusty([[396, 1347, 68, 34, 431, 1381], [471, 1346, 62, 35, 505, 1381], [541, 1346, 64, 35, 575, 1381], [613, 1342, 62, 39, 648, 1381], [683, 1348, 66, 33, 721, 1381], [762, 1351, 52, 30, 791, 1381]]),
    heap: dusty([[115, 1276, 59, 26, 145, 1302]]),
    wisps: dusty([[178, 1277, 60, 26, 208, 1302], [239, 1273, 62, 29, 270, 1302]]),
  },
  ring: { cry: held([[142, 915, 34, 18, 158, 924], [180, 905, 34, 24, 197, 917]], only('248,249,0')) },
  beam: {
    flash: each([[466, 2350, 42, 78]], middle, all),
    root: held([[653, 2368, 36, 42, 657, 2389], [520, 2369, 36, 40, 524, 2389], [787, 2372, 35, 32, 791, 2388], [874, 2376, 35, 24, 878, 2388], [956, 2380, 39, 16, 960, 2388], [1045, 2384, 36, 8, 1049, 2388]], all),
    length: held([[700, 2373, 32, 32, 700, 2389], [566, 2374, 32, 30, 566, 2389], [831, 2378, 32, 20, 831, 2388], [917, 2380, 30, 15, 917, 2388], [1003, 2383, 32, 10, 1003, 2388], [1090, 2386, 32, 4, 1090, 2388]], all),
    head: held([[743, 2369, 33, 40, 757, 2389], [607, 2370, 32, 38, 620, 2389]], all),
  },
  evolved: {
    vaporeon: each([[28, 2459, 52, 35], [88, 2461, 52, 33], [149, 2463, 46, 31], [207, 2463, 37, 31], [259, 2462, 38, 32], [310, 2462, 43, 32], [365, 2462, 43, 32], [417, 2462, 49, 33], [474, 2462, 49, 33]], onGround, all),
    jolteon: each([[29, 2413, 36, 29], [79, 2414, 36, 28], [134, 2415, 36, 27], [182, 2413, 36, 29], [234, 2412, 36, 30], [288, 2413, 36, 29]], onGround, all),
    flareon: each([[27, 2513, 37, 36], [81, 2514, 39, 35], [136, 2515, 40, 34], [193, 2512, 41, 37], [246, 2512, 41, 37], [299, 2509, 38, 40]], onGround, all),
    espeon: each([[1715, 998, 36, 26]], onGround, all),
    umbreon: each([[1753, 990, 35, 34]], onGround, all),
    glaceon: each([[1790, 991, 38, 33]], onGround, all),
    leafeon: each([[1830, 986, 34, 38]], onGround, all),
    sylveon: each([[1866, 983, 34, 41]], onGround, all),
  },
}; // prettier-ignore

writeAtlas(
  'eevee-smash',
  Object.entries(PIECES).flatMap(([effect, parts]) =>
    Object.entries(parts).flatMap(
      ([part, pieces]) =>
      pieces.map(([box, pivot, colourAt]) => ({ effect, part, ...cutPiece([box, pivot], (x, y) => colourAt(x, y)?.split(',').map(Number)) })), // prettier-ignore
    ),
  ),
);
