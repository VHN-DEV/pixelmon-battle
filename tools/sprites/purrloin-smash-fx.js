// Cuts the effects of Purrloin's own looks of moves out of XxAlexsmashxX's sheet "Purrloin" (kept in docs/smash; see purrloin-smash.js,
// which cuts its poses) into an atlas for engine patch 110-purrloin-moves.
//   hand      the pink hand, from large to small, and the shock as it claps (claps, shock: Fake Out)
//   claw      the arcs its claws leave: white (white, scoop: Slash, Cut, Fury Swipes), and in the anime's magenta (night: Night Slash)
//   spark     where its paw strikes (paw: Sucker Punch)
//   back      the crescent its tail leaves, in the violet of the dark (sweep: Payback)
//   turn      it turns to green light (flashes: U-turn)
//   pulse     a ring of the dark, from a dot to its fading, in the anime's violet (rings: Dark Pulse)
//   tears     the two fountains out of its eyes (falls: Fake Tears)
//   voice     a ring of sound, small to large (rings: Hyper Voice)
//   call      it calls out (burst: Assist); meowth, oshawott: who comes: it appears (comes), runs shouting (runs), is flung back (spins)
//   scuffle   the cloud it rolls about in, from when it starts to its settling (cloud: Play Rough)
//   heart     the heart it has won, held up (won: Attract)
//   sand      the sand it kicks (kick: Sand Attack)
// Left out: see docs/battle/nang-cap-pokemon.md, chapter 8.
//
//   public/assets/fx/purrloin-smash.png and public/assets/fx/purrloin-smash.json
//
// Run from the repository root: node tools/sprites/purrloin-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, onGround, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

const img = smashSheet('purrloin_sprite_sheet_credits_desc_by_xxalexsmashxx_dkvw0ou.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
/** The sheet's background; some rows have a shade beside it. */
const BACKGROUND = new Set([at(0, 0), '132,88,169', '131,87,167']);
const numbers = (colour) => colour.split(',').map(Number);
const all = (x, y) => !BACKGROUND.has(at(x, y)) && numbers(at(x, y));
/** The pixels of these colours only, each as itself or as what `to` makes of it. */
const only = (colours, to = {}) => {
  const set = new Set(colours);
  return (x, y) => set.has(at(x, y)) && numbers(to[at(x, y)] || at(x, y));
};
/** All, in other colours. */
const recoloured = (to) => (x, y) => !BACKGROUND.has(at(x, y)) && numbers(to[at(x, y)] || at(x, y));

/** The sheet's flat pink hand, given an outline and light from above. */
const hand = (x, y) => {
  const isOut = (dx, dy) => BACKGROUND.has(at(x + dx, y + dy));
  if (isOut(0, 0)) return null;
  if (isOut(1, 0) || isOut(-1, 0) || isOut(0, 1) || isOut(0, -1)) return [146, 34, 116];
  return at(x, y) !== '236,112,203' ? all(x, y) : isOut(-2, -1) || isOut(-1, -2) || isOut(0, -3) ? [255, 196, 236] : isOut(2, 1) || isOut(1, 2) || isOut(3, 0) ? [212, 78, 172] : all(x, y);
}; // prettier-ignore

const GLOW = ['216,141,255', '182,84,233', '149,80,233', '128,53,219'], LIGHT = ['255,255,255', '205,216,224'];
/** Its claws' violet as the magenta they glow in in the anime (episodes 742 and 802). */
const MAGENTA = { '216,141,255': '255,200,255', '182,84,233': '248,108,246', '149,80,233': '222,66,232', '128,53,219': '172,36,206' };
/** The sheet's dark red and gold as the violet of Dark Pulse in the anime. */
const VIOLET = { '0,0,0': '26,6,44', '70,4,4': '64,18,110', '123,2,2': '110,34,176', '180,0,0': '162,70,236', '255,217,35': '226,176,255' };
/** The same for the red and gold crescent of its tail. */
const DUSK = { '215,4,4': '178,84,240', '174,0,0': '138,48,206', '139,5,5': '102,28,164', '72,0,0': '44,10,82', '249,255,79': '248,222,255', '237,225,57': '232,190,255', '224,194,50': '206,150,246' };
const GOLD = ['237,225,57', '249,255,79', '255,249,171', '224,194,50'];
const WATER = ['123,214,255', '180,232,255'];
/** The tail that shows out of the cloud, in PMD Purrloin's colours (purrloin-smash.js). */
const TAIL = { '123,82,123': '148,103,205', '98,57,106': '115,82,177', '57,24,65': '46,28,72' };
const SAND = ['246,238,197', '222,205,139', '180,164,123'];

const pieces = (effect, part, regions, pixel) => regions.map((region) => ({ effect, part, ...cutPiece(region, pixel) }));
const centred = (boxes) => boxes.map((box) => [box, middle]);
const standing = (boxes) => boxes.map((box) => [box, onGround]);
/** The white in the tilt's arcs, but not that of its eyes, which are left of `from`. */
const beyond = (from, pixel) => (x, y) => x >= from(y) && pixel(x, y);

const cuts = [
  ...pieces('hand', 'claps', centred([[367, 552, 56, 64], [436, 557, 47, 57], [506, 564, 34, 42], [578, 570, 20, 25]]), hand),
  ...pieces('hand', 'shock', centred([[640, 570, 25, 28], [693, 564, 47, 45], [756, 557, 50, 57], [815, 552, 56, 64]]), all),
  ...pieces('claw', 'white', centred([[1566, 1010, 24, 34], [1614, 1008, 26, 28]]), only(LIGHT)),
  ...pieces('claw', 'scoop', centred([[1530, 1066, 56, 25]]), only(LIGHT)),
  ...pieces('claw', 'night', centred([[149, 667, 44, 30], [219, 664, 24, 32]]), beyond((y) => 166 + (y < 683 ? 3 : 0), only([...GLOW, '255,255,255'], MAGENTA))),
  ...pieces('spark', 'paw', centred([[285, 1685, 14, 28], [336, 1685, 17, 28]]), only(['255,230,110'])),
  ...pieces('back', 'sweep', centred([[92, 832, 30, 40]]), only(Object.keys(DUSK), DUSK)),
  ...pieces('turn', 'flashes', centred([[89, 1370, 18, 27], [118, 1379, 32, 9], [163, 1375, 18, 18], [191, 1370, 16, 28], [220, 1368, 16, 32], [251, 1373, 44, 22]]), recoloured(TAIL)),
  ...pieces('turn', 'bubbles', centred([[306, 1368, 50, 34]]), only(['221,255,220'])),
  ...pieces('pulse', 'rings', centred([[1405, 896, 13, 14], [1437, 887, 34, 34], [1487, 873, 63, 64], [1551, 871, 66, 66], [1618, 873, 60, 64], [1680, 874, 62, 62]]), recoloured(VIOLET)),
  ...pieces('tears', 'falls', [[468, 445, 40], [520, 494, 52], [584, 554, 60], [655, 622, 64], [728, 696, 66], [793, 768, 54], [852, 828, 50], [907, 884, 48]].map(([x, x0, w]) => [[x0, 2060, w, 31], [x, 2089]]), only(WATER)),
  ...pieces('voice', 'rings', centred([[132, 1118, 28, 7], [172, 1110, 40, 10], [220, 1096, 60, 18], [286, 1095, 62, 20]]), only(GOLD)),
  ...pieces('call', 'burst', centred([[112, 1436, 62, 40], [178, 1436, 62, 40], [242, 1436, 60, 40], [308, 1436, 66, 40]]), only(GOLD)),
  ...pieces('meowth', 'comes', standing([[460, 1441, 28, 33], [495, 1440, 29, 33]]), all),
  ...pieces('meowth', 'runs', standing([[460, 1480, 27, 33], [495, 1480, 27, 33], [531, 1480, 26, 33], [571, 1480, 27, 33], [612, 1480, 27, 33], [652, 1480, 27, 33], [691, 1480, 27, 33], [730, 1480, 27, 33]]), all),
  ...pieces('meowth', 'spins', centred([[461, 1521, 28, 34], [500, 1521, 33, 33], [544, 1521, 28, 34], [581, 1521, 33, 33]]), all),
  ...pieces('oshawott', 'comes', standing([[463, 1568, 19, 28], [494, 1565, 20, 30]]), all),
  ...pieces('oshawott', 'runs', standing([[462, 1604, 19, 27], [493, 1604, 19, 27], [524, 1604, 19, 27], [561, 1604, 19, 27], [592, 1604, 19, 27], [621, 1604, 18, 27]]), all),
  ...pieces('oshawott', 'spins', centred([[463, 1638, 23, 28], [500, 1638, 21, 28]]), all),
  ...pieces('scuffle', 'cloud', standing([[612, 1751, 32, 26], [662, 1737, 41, 38], [718, 1737, 50, 42], [780, 1737, 52, 46], [846, 1736, 50, 54], [900, 1737, 56, 54]]), recoloured(TAIL)),
  ...pieces('heart', 'won', centred([[731, 1826, 9, 9], [774, 1826, 9, 9]]), only(['255,255,255', '101,101,101', '0,0,0'])),
  ...pieces('sand', 'kick', [[[141, 1308, 22, 11], [141, 1318]], [[200, 1312, 21, 7], [200, 1318]]], only(SAND)),
]; // prettier-ignore
writeAtlas('purrloin-smash', cuts);
