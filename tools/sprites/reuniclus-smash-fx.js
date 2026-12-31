// Cuts the effects of Reuniclus's own looks of moves out of XxAlexsmashxX's sheet "Reuniclus" (kept in docs/smash; see reuniclus-smash.js,
// which cuts its poses) into an atlas for engine patch 117-reuniclus-moves.
//   star     the great golden star its fist strikes out of the foe, and how it breaks (gold: Dizzy Punch)
//   ball     the ball of its force it holds over its fist and punches away, turning (gold: Focus Blast)
//   storm    the cloud that gathers over it and is torn apart (cloud), and the bolt that comes down on it (bolt: Thunder), in the anime's
//            yellow, not the sheet's blue
//   sight    the ring that closes on the foe, five points of light and what they come together in (Future Sight)
//   fist     the lightning, or the cold, that gathers on its fist and leaps off it (yellow: Thunder Punch, blue: Ice Punch)
// Left out: see docs/battle/nang-cap-pokemon.md, chapter 8.
//
//   public/assets/fx/reuniclus-smash.png and public/assets/fx/reuniclus-smash.json
//
// Run from the repository root: node tools/sprites/reuniclus-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

const img = smashSheet('reuniclus_sprite_sheet_roa_credits_desc_by_xxalexsmashxx_dgspcya.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const numbers = (colour) => colour.split(',').map(Number);
/** The pixels of the colours in the map `colours`, each in the one it stands for there. */
const only = (colours) => (x, y) => colours[at(x, y)] && numbers(colours[at(x, y)]);
const same = (...colours) => Object.fromEntries(colours.map((colour) => [colour, colour]));

const GOLD = same('220,187,27', '251,242,54', '243,209,21', '255,243,175', '255,255,255', '211,118,15');
const CLOUD = same('42,8,77', '31,6,56', '17,3,31');
const LIGHTNING = { '225,226,228': '255,253,226', '255,255,255': '255,255,255', '171,241,255': '255,250,150', '132,210,255': '255,232,50', '0,78,177': '222,182,0' }; // prettier-ignore
const MIND = same('255,186,253', '213,104,220', '231,163,239', '249,178,250');
const COLD = same('225,226,228', '255,255,255', '171,241,255', '132,210,255', '0,78,177');

/** Where each piece is: [x, y, w, h], and its middle where it is not that of its pixels. */
const CUTS = {
  'star.gold': [GOLD, [[630, 483, 86, 80], [724, 478, 94, 92], [834, 472, 100, 104], [946, 470, 102, 110]]],
  'ball.gold': [GOLD, [[1124, 1672, 40, 36], [1172, 1672, 34, 36], [1216, 1672, 30, 36], [1258, 1672, 32, 36], [1300, 1672, 32, 36], [1342, 1672, 32, 36]]],
  'storm.cloud': [CLOUD, [[40, 1384, 20, 12], [98, 1384, 26, 16], [142, 1380, 48, 26], [190, 1378, 48, 28], [240, 1376, 54, 28], [300, 1370, 72, 36], [378, 1366, 76, 48], [462, 1366, 84, 48], [556, 1364, 96, 54]]],
  'storm.bolt': [LIGHTNING, [[244, 1400, 48, 96], [302, 1400, 62, 98]]],
  'sight.ring': [MIND, [[986, 1520, 72, 72]]],
  'sight.points': [MIND, [[1152, 1522, 68, 66]]],
  'sight.meet': [MIND, [[1408, 1528, 54, 54], [1488, 1535, 42, 44]]],
  'sight.burst': [MIND, [[1550, 1524, 66, 64, [1579, 1556]], [1632, 1519, 80, 70, [1668, 1556]], [1738, 1519, 80, 74, [1773, 1556]]]],
  'fist.yellow': [LIGHTNING, [[224, 718, 22, 24], [298, 698, 62, 32], [398, 700, 48, 20]]],
  'fist.blue': [COLD, [[224, 718, 22, 24], [298, 698, 62, 32], [398, 700, 48, 20]]],
}; // prettier-ignore

writeAtlas(
  'reuniclus-smash',
  Object.entries(CUTS).flatMap(([name, [colours, boxes]]) => {
    const [effect, part] = name.split('.');
    return boxes.map(([x, y, w, h, pivot = middle]) => ({ effect, part, ...cutPiece([[x, y, w, h], pivot], only(colours)) }));
  }),
);
