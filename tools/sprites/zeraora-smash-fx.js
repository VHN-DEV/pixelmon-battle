// Cuts the effects of Zeraora's own looks of moves out of XxAlexsmashxX's sheet "Zeraora (new moveset)" (kept in docs/smash; see
// zeraora-smash.js, which cuts its poses) into an atlas for engine patch 95-zeraora-moves:
//   claw      the light its claws leave (cuts: Slash, Fury Swipes)
//   ground    sparks thrown up behind it as it runs, held on the ground, going right (sparks: Spark), and crystals of lightning that
//             break out of the ground, leaning right, from the first to the last tick (crystal: Plasma Fists)
//   arch      a bow of lightning under its feet (under) and over its head (over: Supercell Slam)
//   ring      a ring of lightning (electric: Thunder Wave)
//   dome      a ball of lightning round it, as large as itself (small: Plasma Fists, Wild Charge) and much larger (large: Discharge): bolts
//             in all of it, light in its middle, and that light all over; and what is left of it (scatter)
//   ball      a ball of lightning (orb: Electro Ball)
//   crescent  lightning off its fist, from its first tick to its last (fist: Thunder Punch)
// Left out: see docs/battle/nang-cap-pokemon.md, chapter 8.
//
//   public/assets/fx/zeraora-smash.png and public/assets/fx/zeraora-smash.json
//
// Run from the repository root: node tools/sprites/zeraora-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

const img = smashSheet('zeraora_new_moveset_sprite_sheet_credits_desc_by_xxalexsmashxx_dkvzrzd.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();

// The colours of each effect on the sheet, each to what it is drawn in: whatever has another colour there is not the effect's. Its
// lightning is white with an edge of light blue, on the sheet as in the anime.
const same = (...colours) => Object.fromEntries(colours.map((colour) => [colour, colour]));
const CLAW = same('83,207,209', '107,221,223', '110,198,223', '159,227,246', '255,255,255');
const BOLT = same('0,147,254', '0,191,255', '255,255,255');
const RING = same('38,255,255', '255,255,255');
const SCATTER = same('0,147,254', '0,191,255', '127,193,255', '220,248,255');
const DOME = {
  ...same(
    '0,123,254',
    '0,123,255',
    '0,147,254',
    '0,165,255',
    '0,191,255',
    '0,208,255',
    '61,154,255',
    '127,193,255',
    '167,239,255',
    '220,248,255',
  ),
  ...Object.fromEntries(['18,18,18', '19,19,19', '21,21,21'].map((ring) => [ring, '0,84,214'])),
}; // (its black ring blue)
/** Itself within the ball, white or black: what the ball has as far from its middle on its side, or light where that is itself too. */
const ITSELF = new Set(['0,0,0', '255,255,255']),
  LIGHT = '220,248,255';
/** The ball it holds before it, from its rim, nearly black on the sheet, to its middle, by how much green they have there. */
const ORB = [[0, [0, 84, 214]], [70, [0, 147, 254]], [150, [90, 210, 255]], [196, [232, 252, 255]]]; // prettier-ignore

/** Pieces of one kind, [region, pivot] each, in `colours`. */
const each = (boxes, pivot, colours) => ({ pieces: boxes.map((box) => [box, pivot]), colourAt: (x, y) => colours[at(x, y)] });
/** Pieces in regions that have the place they are held at with them: [x, y, w, h, pivot x, pivot y]. */
const held = (boxes, colours) => ({
  pieces: boxes.map(([x, y, w, h, ...pivot]) => [[x, y, w, h], pivot]),
  colourAt: (x, y) => colours[at(x, y)],
});
/** Those round a middle: [middle x, middle y, half the region's width and height]. */
const round = (boxes, colours) =>
  held(
    boxes.map(([x, y, r]) => [Math.floor(x) - r, Math.floor(y) - r, 2 * r + 1, 2 * r + 1, x, y]),
    colours,
  );
/** Balls of lightning `r` large round it: [middle x, middle y, half the region]. */
const domes = (boxes, r) => ({
  ...round(boxes, DOME),
  colourAt: (x, y) => {
    if (!ITSELF.has(at(x, y))) return DOME[at(x, y)];
    const [x0, y0] = boxes.find(([middleX]) => Math.abs(x - middleX) < r + 6);
    return Math.hypot(x - x0, y - y0) < r + 1 && (DOME[at(Math.round(x0 + y - y0), Math.round(y0 + x - x0))] || LIGHT);
  },
});

function orbAt(x, y) {
  if (at(x, y) === at(0, 0)) return null;
  const green = Number(at(x, y).split(',')[1]), n = Math.max(1, ORB.findIndex(([to]) => green <= to)), [[from, a], [to, b]] = [ORB[n - 1], ORB[n]]; // prettier-ignore
  return a.map((v, i) => Math.round(v + ((b[i] - v) * (green - from)) / (to - from))).join();
}

const PIECES = {
  claw: { cuts: each([[1039, 385, 29, 27], [1076, 382, 23, 25]], middle, CLAW) },
  ground: {
    sparks: held([[507, 1190, 31, 10, 522, 1200], [554, 1187, 37, 13, 572, 1200], [605, 1186, 35, 14, 623, 1200], [663, 1186, 22, 14, 674, 1200]], BOLT),
    crystal: held([[598, 1440, 21, 16, 608, 1456], [643, 1400, 33, 56, 656, 1456], [701, 1398, 37, 58, 716, 1456], [772, 1394, 41, 60, 786, 1456], [842, 1395, 41, 47, 856, 1456]], BOLT),
  },
  arch: {
    under: held([[424, 1321, 26, 36, 437, 1356], [471, 1329, 24, 29, 483, 1356], [520, 1332, 22, 26, 531, 1356]], BOLT),
    over: held([[184, 1547, 26, 36, 197, 1548], [231, 1546, 24, 29, 243, 1548], [280, 1546, 22, 26, 291, 1548]], BOLT),
  },
  ring: { electric: round([[294, 2041, 26], [365, 2041, 26], [437, 2041, 29]], RING) },
  dome: {
    small: domes([[426, 1649, 35], [506.5, 1649, 31], [586.5, 1649, 31]], 30),
    large: domes([[439.5, 2609, 64], [589.5, 2609, 60], [739.5, 2609, 60]], 60),
    scatter: round([[746.5, 1649, 35]], SCATTER),
  },
  ball: { orb: { pieces: [[[1789, 1085, 28, 29], middle]], colourAt: orbAt } },
  crescent: { fist: held([[2032, 1928, 24, 33, 2044, 1945], [2076, 1927, 21, 30, 2085, 1945], [2117, 1928, 18, 29, 2126, 1945]], BOLT) },
}; // prettier-ignore

const cuts = Object.entries(PIECES).flatMap(([effect, parts]) =>
  Object.entries(parts).flatMap(([part, { pieces, colourAt }]) => pieces.map((piece) => ({ effect, part, ...cutPiece(piece, (x, y) => colourAt(x, y) && colourAt(x, y).split(',').map(Number)) }))),
); // prettier-ignore
writeAtlas('zeraora-smash', cuts);
