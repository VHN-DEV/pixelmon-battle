// Cuts the effects of Hypno's own looks of moves out of XxAlexsmashxX's sheet "Hypno" (kept in docs/smash; see hypno-smash.js, which cuts
// its poses) into an atlas for engine patch 125-hypno-moves.
//   sway     the rings that go out from its pendulum, seen from the side, and open on the way (rings: Hypnosis), and the arcs of light the
//            pendulum leaves as it swings (arc)
//   cut      the crescent of its mind it throws off the edge of its hand (blade: Psycho Cut)
//   zen      the whirl that closes on its head (whirl), and the earth it leaps out of (dust: Zen Headbutt)
//   brow     the crescent its head leaves (arc: Headbutt)
//   wave     the flower that opens round its target, and fades (flower: Confusion)
//   star     the black star, and what it shrinks to (night: Dream Eater)
//   ball     the ball of night it pushes off its palm (night: Shadow Ball)
//   beam     its end, and its body (end, body: Psybeam)
//   gleam    the disc of light it goes up in, and the rays round it (disc, rays: Dazzling Gleam)
//   lotus    what its arms are as they strike down (wings), and the lotus of light that opens where they do (opens: Expanding Force)
//   foot     the streak its foot leaves over the ground, as pale as those of its other kicks (arc: Low Kick)
//   fist     what gathers at its fist and jets off it (blue: Ice Punch; yellow: Thunder Punch, in the anime's colour)
//   pane     the pane of light it stands behind, white as it comes (violet: Reflect)
// Left out: see docs/battle/nang-cap-pokemon.md, chapter 8.
//
//   public/assets/fx/hypno-smash.png and public/assets/fx/hypno-smash.json
//
// Run from the repository root: node tools/sprites/hypno-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, onGround, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

const img = smashSheet('hypno_sprite_sheet_credits_desc_by_xxalexsmashxx_dllcdyj.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const numbers = (colour) => colour.split(',').map(Number);
/** The pixels of the colours in the map `colours`, each in the one it stands for there, but for those `isOut`. */
const only = (colours, isOut = () => false) => (x, y) => colours[at(x, y)] && !isOut(x, y) && numbers(colours[at(x, y)]);
const same = (...colours) => Object.fromEntries(colours.map((colour) => [colour, colour]));

const BACKGROUND = '107,176,203';
const all = (x, y) => at(x, y) !== BACKGROUND && numbers(at(x, y));
const SWIPE = same('236,236,255', '167,180,193', '192,209,230');
const RAYS = same('255,255,255', '234,247,255', '164,204,249', '192,224,248');
const PETALS = same('255,0,255', '176,24,176', '128,0,104', '248,136,248', '254,211,232');
const STREAK = { '255,134,0': '250,226,120', '255,190,0': '255,251,176' };
const COLD = same('171,241,255', '132,210,255', '0,78,177');
const LIGHTNING = { '171,241,255': '255,250,150', '132,210,255': '255,232,50', '0,78,177': '222,182,0' };

/** The rays round a disc of light whose middle is [x, y], `r` px wide: what of it is outside it. */
const round = ([cx, cy], r) => only(RAYS, (x, y) => Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < r);
/** A pane whose left edge is at x = `left`, as it is with nobody behind it. */
const pane = (left) => (x, y) => numbers(x === left || x === left + 40 || y === 1781 || y === 1807 ? '103,38,117' : at(x, y) === '255,234,254' ? '255,234,254' : '206,121,220'); // prettier-ignore

/** What cuts each kind of piece out, and where they are: [x, y, w, h], and its middle where it is not that of its pixels. */
const CUTS = {
  'sway.rings': [all, [[189, 1406, 7, 18], [204, 1401, 11, 27], [223, 1397, 11, 35], [242, 1391, 8, 47], [258, 1387, 5, 55], [270, 1381, 8, 67]]],
  'sway.arc': [only(SWIPE), [[212, 605, 9, 14], [261, 591, 16, 22]]],
  'cut.blade': [all, [[362, 1454, 47, 63], [417, 1454, 47, 63]]],
  'zen.whirl': [all, [[427, 1535, 52, 53, [454, 1561]], [486, 1537, 46, 49, [509, 1561]], [538, 1538, 45, 47, [560, 1562]], [588, 1543, 36, 38, [607, 1561]]]],
  'zen.dust': [all, [[242, 1575, 32, 14, [257, 1586]], [279, 1561, 33, 28, [295, 1586]], [314, 1556, 40, 33, [332, 1586]], [355, 1560, 38, 29, [370, 1586]]]],
  'brow.arc': [only(SWIPE, (x, y) => x < 198 && y > 518), [[190, 506, 25, 22]]],
  'wave.flower': [all, [[287, 1628, 30, 30], [325, 1616, 54, 54], [387, 1618, 50, 50], [447, 1616, 53, 54], [514, 1614, 57, 58], [587, 1611, 62, 64], [666, 1609, 66, 68]]],
  'star.night': [all, [[1272, 874, 40, 51], [1317, 882, 36, 39], [1359, 893, 18, 18]]],
  'ball.night': [all, [[253, 2160, 24, 24], [279, 2160, 24, 24]]],
  'beam.end': [all, [[252, 2193, 15, 14], [305, 2193, 15, 14]]],
  'beam.body': [all, [[270, 2197, 32, 6]]],
  'gleam.disc': [all, [[1294, 1076, 27, 27], [1331, 1063, 53, 53], [1387, 1062, 55, 55], [1445, 1061, 57, 57], [1507, 1065, 49, 49], [1571, 1073, 27, 27]]],
  'gleam.rays': [[round([247.5, 868.5], 27.5), [[199, 815, 102, 102, [247.5, 868.5]]]], [round([364.5, 869.5], 28), [[312, 812, 144, 118, [364.5, 869.5]]]], [round([496.5, 869.5], 29), [[461, 812, 98, 118, [496.5, 869.5]]]]],
  'lotus.wings': [only(PETALS, (x, y) => at(x, y) !== '254,211,232'), [[1110, 1766, 34, 63, [1127, 1829]]]],
  'lotus.opens': [only(PETALS), [[1154, 1790, 81, 39, [1194.5, 1829]], [1244, 1790, 91, 39, [1289.5, 1829]], [1347, 1789, 97, 40, [1395.5, 1829]], [1457, 1789, 103, 40, [1508.5, 1829]]]],
  'foot.arc': [only(STREAK), [[248, 1240, 8, 25, onGround], [261, 1240, 11, 25, onGround], [275, 1240, 16, 25, onGround], [292, 1240, 18, 25, onGround], [311, 1240, 18, 25, onGround]]],
  'fist.blue': [only(COLD), [[164, 690, 17, 18], [217, 680, 61, 30, [262, 692]], [291, 684, 50, 18, [325, 692]]]],
  'fist.yellow': [only(LIGHTNING), [[164, 690, 17, 18], [217, 680, 61, 30, [262, 692]], [291, 684, 50, 18, [325, 692]]]],
  'pane.violet': [[pane(324), [[324, 1781, 41, 27]]], [pane(378), [[378, 1781, 41, 27]]], [pane(430), [[430, 1781, 41, 27]]], [(x, y) => [255, 234, 254], [[271, 1781, 41, 27]]]],
}; // prettier-ignore

writeAtlas(
  'hypno-smash',
  Object.entries(CUTS).flatMap(([name, cuts]) => {
    const [effect, part] = name.split('.');
    return (typeof cuts[0] === 'function' ? [cuts] : cuts).flatMap(([pixel, boxes]) =>
      boxes.map(([x, y, w, h, pivot = middle]) => ({ effect, part, ...cutPiece([[x, y, w, h], pivot], pixel) })),
    );
  }),
);
