// Cuts the effects of Luxray's own looks of moves out of XxAlexsmashxX's sheet "Luxray" (kept in docs/smash; see luxray-smash.js, which
// cuts its poses) into an atlas for engine patch 109-luxray-moves:
//   burst     lightning branching out of it on all sides (gold: Discharge)
//   geyser    lightning that breaks out of the ground, from the first to the last tick (gold: Rising Voltage)
//   ball      the ball it holds before its mouth, arcs of light over it (orb: Electro Ball); the great ball of lightning, white in its
//             middle, smaller and smaller (great: Wild Charge)
//   ring      a ring of light (wave: Thunder Wave); of sparks at its head, from the first to the last tick, yellow (snap: a basic
//             attack) and light blue (blue: Spark)
//   web       the net, seen from its edge as it flies (edge) and shut over the target (dome: Electroweb)
//   sphere    lightning all over a sphere (blue: Spark)
//   blaze     the light that streams off it as it runs, going right (stream: Spark; yellow on the sheet, where it is Wild Charge's)
//   star      the head of a bolt, its tail streaming behind it, going right (blue: Shock Wave)
//   thread    a tangle of thin bolts (blue: what is struck)
//   paw       sparks before its paw (low) and under its foot (under), a bolt it throws up with its head (up), from the first to the last
//             tick, and the marks of its bite (bite: basic attacks)
//   swirl     the cut that whirls up round the target (dark: Night Slash; white and grey on the sheet)
// Left out: see docs/battle/nang-cap-pokemon.md, chapter 8.
//
//   public/assets/fx/luxray-smash.png and public/assets/fx/luxray-smash.json
//
// Run from the repository root: node tools/sprites/luxray-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, onGround, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

const img = smashSheet('luxray_sprite_sheet_credits_desc_by_xxalexsmashxx_dllcnnf.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0);

// The colours of each effect on the sheet, each to what it is drawn in: whatever has another colour there is not the effect's.
const same = (...colours) => Object.fromEntries(colours.map((colour) => [colour, colour]));
const GOLD = same('255,240,0', '209,177,5', '255,255,255', '255,251,176', '246,255,185');
const BLUE = same('0,217,210', '0,179,173', '0,255,247', '38,255,255', '255,255,255', '254,254,254', '214,255,251', '99,255,240', '238,255,253');
/** The branches in its own yellow, a shade warmer. */
const BRANCH = { '253,236,0': '255,236,40' };
/** What is yellow in the light off it, in the light blue of Spark, as in the anime. */
const BLAZE = {
  '255,253,1': '120,214,255', '255,254,172': '196,240,255', '255,255,214': '232,250,255', '209,177,5': '56,160,240', '233,214,82': '120,214,255', '236,205,17': '56,160,240',
  ...same('99,255,240', '214,255,251', '238,255,253', '255,255,255', '255,245,245', '235,235,234'),
}; // prettier-ignore
const NIGHT = { '231,231,239': '214,196,255', '198,198,189': '132,92,200', '173,173,165': '74,44,128', '255,255,255': '255,255,255' };
const all = (x, y) => (at(x, y) === BACKGROUND ? null : at(x, y));

/** Pieces of one kind, [region, pivot] each, in `colours` (or what a pixel is, by a function). */
const each = (boxes, pivot, colours) => ({ pieces: boxes.map((box) => [box, pivot]), colourAt: typeof colours === 'function' ? colours : (x, y) => colours[at(x, y)] });
/** Pieces in regions that have the place they are held at with them: [x, y, w, h, pivot x, pivot y]. */
const held = (boxes, colours) => ({ ...each([], null, colours), pieces: boxes.map(([x, y, w, h, ...pivot]) => [[x, y, w, h], pivot]) });

const PIECES = {
  burst: { gold: held([[459, 519, 143, 136, 532, 590], [619, 520, 145, 135, 691, 590], [775, 519, 143, 136, 848, 590], [935, 520, 145, 135, 1007, 590]], BRANCH) },
  geyser: { gold: held([[565, 1076, 55, 66, 591, 1141], [620, 1076, 60, 66, 647, 1141], [681, 1076, 58, 66, 709, 1141], [739, 1076, 57, 66, 766, 1141], [796, 1076, 70, 66, 831, 1141]], GOLD) },
  ball: {
    orb: held([[770, 1760, 44, 58, 792, 1796], [822, 1760, 46, 58, 845, 1796], [874, 1760, 48, 58, 897, 1796], [927, 1760, 42, 58, 949, 1796], [979, 1760, 45, 58, 1001, 1796], [1034, 1760, 46, 58, 1056, 1796], [1088, 1760, 48, 58, 1115, 1796], [1146, 1760, 45, 58, 1171, 1796]], all),
    great: held([[411, 3664, 205, 207, 514, 3768], [626, 3680, 184, 176, 714, 3768], [814, 3676, 198, 194, 910, 3768], [1016, 3673, 202, 192, 1122, 3767], [1223, 3713, 141, 122, 1296, 3778]], all),
  },
  ring: {
    wave: each([[2562, 2045, 27, 40], [2591, 2045, 32, 40], [2625, 2045, 33, 40], [2660, 2045, 35, 40], [2697, 2045, 33, 40], [2731, 2045, 36, 40]], middle, GOLD),
    snap: held([[1340, 425, 44, 40, 1355, 444], [1515, 416, 60, 60, 1547, 443], [1618, 420, 60, 60, 1649, 447]], same('255,240,0', '209,177,5', '255,255,255')),
    blue: held([[2458, 1458, 40, 58, 2480, 1487], [2505, 1458, 57, 58, 2534, 1487], [2567, 1458, 62, 58, 2598, 1487], [2632, 1458, 60, 58, 2662, 1487], [2698, 1458, 62, 58, 2726, 1487]], BLUE),
  },
  web: {
    edge: each([[989, 2160, 16, 95]], middle, GOLD),
    dome: each([[1025, 2192, 87, 55], [1112, 2192, 87, 55], [1199, 2192, 87, 55], [1286, 2192, 87, 55]], onGround, GOLD),
  },
  sphere: { blue: held([[2196, 1460, 56, 56, 2224, 1487], [2261, 1460, 56, 56, 2289, 1487], [2323, 1456, 62, 60, 2354, 1487]], BLUE) },
  blaze: { stream: held([[2445, 1341, 139, 41, 2556, 1364], [2598, 1342, 167, 41, 2736, 1364]], BLAZE) },
  thread: { blue: each([[2110, 1573, 65, 66], [2193, 1573, 52, 66], [2264, 1573, 68, 66], [2342, 1570, 54, 66], [2412, 1560, 68, 78], [2486, 1570, 74, 68]], middle, BLUE) },
  paw: {
    low: held([[406, 1590, 32, 14, 408, 1603], [534, 1590, 35, 14, 536, 1603]], BLUE),
    under: held([[2000, 1256, 27, 38, 2012, 1290], [2044, 1270, 26, 27, 2057, 1290]], BLUE),
    up: held([[2420, 1070, 24, 17, 2432, 1086], [2465, 1028, 35, 59, 2473, 1086], [2523, 1026, 40, 61, 2531, 1086], [2596, 1022, 36, 65, 2604, 1086]], BLUE),
    bite: each([[2184, 1268, 34, 30], [2222, 1268, 34, 30]], middle, same('248,248,248')),
  },
  swirl: { dark: held([[2108, 1994, 46, 22, 2130, 2014], [2161, 1994, 62, 22, 2192, 2014], [2234, 1990, 110, 26, 2289, 2014], [2356, 1988, 114, 28, 2413, 2014], [2481, 1990, 52, 26, 2507, 2014], [2543, 1966, 66, 50, 2576, 2014], [2619, 1942, 66, 74, 2652, 2014], [2696, 1938, 66, 76, 2729, 2020]], NIGHT) },
}; // prettier-ignore

const cuts = Object.entries(PIECES).flatMap(([effect, parts]) =>
  Object.entries(parts).flatMap(([part, { pieces, colourAt }]) => pieces.map((piece) => ({ effect, part, ...cutPiece(piece, (x, y) => colourAt(x, y) && colourAt(x, y).split(',').map(Number)) }))),
); // prettier-ignore
/** A star going left on the sheet, turned round, held at the middle of its head. */
const star = ([box, x]) => {
  const { px, w, h, pivot } = cutPiece([box, [x, 1417]], (px, py) => all(px, py)?.split(',').map(Number)), turned = new Uint8Array(px.length);
  for (let i = 0; i < w * h; i++) turned.set(px.subarray(i * 4, i * 4 + 4), (i - (i % w) + w - 1 - (i % w)) * 4);
  return { effect: 'star', part: 'blue', px: turned, w, h, pivot: [w - pivot[0], pivot[1]] };
}; // prettier-ignore
cuts.push(...[[[2389, 1398, 118, 35], 2405], [[2514, 1398, 118, 35], 2529], [[2639, 1398, 119, 35], 2653]].map(star)); // prettier-ignore
writeAtlas('luxray-smash', cuts);
