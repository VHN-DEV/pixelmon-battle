// Cuts the effects of Zoroark's own looks of moves out of XxAlexsmashxX's sheet "Zoroark" (kept in docs/smash; see zoroark-smash.js,
// which cuts its poses) into an atlas for engine patch 93-zoroark-moves:
//   pulse     the life of a ring of dark, from its first tick to its last shreds (ring), and the shards that fly off it (shard: Dark Pulse)
//   claw      the light its claws leave: violet (low, over, rise: Shadow Claw), and red as in the film (night: Night Slash)
//   cross     the mark of two cuts across each other (mark: Night Slash)
//   smoke     a puff of smoke, from its first tick to its last (puff: Counter, Substitute)
//   spark     electricity out of Raikou's mouth, going right (flow: Thunderbolt)
//   blaze     an explosion, from its first tick to its last (burst: Entei's Flamethrower)
//   splash    water thrown up on both sides, held on the ground (sides: Suicune's Rain Dance)
//   ball      a ball of shadow (orb: its toss)
// Left out: see docs/battle/nang-cap-pokemon.md, chapter 8.
//
//   public/assets/fx/zoroark-smash.png and public/assets/fx/zoroark-smash.json
//
// Run from the repository root: node tools/sprites/zoroark-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

const img = smashSheet('zoroark_sprite_sheet_credits_desc_by_xxalexsmashxx_dgsr3i4.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();

// The colours of each effect on the sheet, each to what it is drawn in: whatever has another colour there is not the effect's.
const same = (...colours) => Object.fromEntries(colours.map((colour) => [colour, colour]));
const RING = { '166,4,227': '150,40,226', '243,0,198': '236,90,220' };
const SHARD = { '69,31,84': '96,30,140' };
const VIOLET = same('133,0,242', '185,100,255', '72,0,132');
const NIGHT = { '72,0,132': '130,0,12', '133,0,242': '226,18,40', '185,100,255': '255,190,190' }; // (violet)
const CROSS = same('130,0,0', '174,0,0', '236,0,0', '255,121,121', '255,176,176');
const SMOKE = { '0,0,0': '74,72,96', ...same('121,123,147', '203,203,203') }; // (black)
const SPARK = { '8,128,248': '232,150,20', '96,176,248': '255,206,60', '128,248,248': '255,240,130', '216,248,248': '255,255,226' }; // (blue)
const BLAZE = { '244,79,0': '244,92,16', '244,212,55': '255,214,86' };
const SPLASH = { '0,114,182': '44,130,204', '62,158,214': '92,176,230', '107,189,237': '168,222,252' };
const BALL = { '26,5,57': '34,10,70', '79,36,143': '92,44,164', '122,69,200': '150,92,232' };

/** Pieces of one kind, [region, pivot] each, in `colours`. */
const each = (boxes, pivot, colours) => ({ pieces: boxes.map((box) => [box, pivot]), colours });
/** Pieces in regions that have the place they are held at with them: [x, y, w, h, pivot x, pivot y]. */
const held = (boxes, colours) => ({ pieces: boxes.map(([x, y, w, h, ...pivot]) => [[x, y, w, h], pivot]), colours });
/** Those round a middle: [middle x, middle y, half the region's width, half its height]. */
const round = (boxes, colours) => held(boxes.map(([x, y, w, h]) => [Math.floor(x) - w, Math.floor(y) - h, 2 * w + 1, 2 * h + 1, x, y]), colours);

const PIECES = {
  pulse: {
    ring: round([[253, 421, 15, 15], [309, 421, 27, 27], [376, 421, 25, 25], [444.5, 421, 27, 27], [518.5, 421, 29, 29], [599, 421, 31, 32], [689.5, 421, 34, 34], [783, 421, 35, 35]], RING),
    shard: each([[118, 397, 5, 6], [150, 387, 4, 7], [166, 391, 5, 6], [174, 418, 7, 4]], middle, SHARD),
  },
  claw: {
    low: each([[945, 319, 23, 24]], middle, VIOLET),
    over: each([[312, 657, 33, 42]], middle, VIOLET),
    rise: each([[415, 1541, 33, 42]], middle, VIOLET),
    night: each([[312, 657, 33, 42], [415, 1541, 33, 42]], middle, NIGHT),
  },
  cross: { mark: each([[809, 1445, 44, 72]], middle, CROSS) },
  smoke: { puff: round([[81, 1637, 5, 5], [104.5, 1638, 9, 9], [140.5, 1638, 17, 17], [184.5, 1637.5, 21, 19], [236.5, 1637.5, 21, 20], [289.5, 1637.5, 22, 20], [345, 1637.5, 23, 21]], SMOKE) },
  spark: { flow: held([[751, 502, 29, 15, 751, 510], [787, 504, 29, 15, 787, 512], [834, 496, 42, 32, 834, 512], [889, 498, 31, 28, 889, 513]], SPARK) },
  blaze: { burst: round([[482, 922, 34, 26], [577, 922, 38, 27], [674, 922, 37, 28], [771, 924, 39, 31], [866, 922, 41, 33], [961, 921, 40, 33], [1049, 921, 32, 33]], BLAZE) },
  splash: { sides: held([[1013, 1134, 71, 18, 1048.5, 1152], [1101, 1133, 64, 16, 1133, 1151]], SPLASH) },
  ball: { orb: each([[1733, 1530, 24, 24], [1759, 1530, 24, 24]], middle, BALL) },
}; // prettier-ignore

const colourOf = (colours) => (x, y) => colours[at(x, y)]?.split(',').map(Number);
const cuts = Object.entries(PIECES).flatMap(([effect, parts]) =>
  Object.entries(parts).flatMap(([part, { pieces, colours }]) => pieces.map((piece) => ({ effect, part, ...cutPiece(piece, colourOf(colours)) }))),
);
writeAtlas('zoroark-smash', cuts);
