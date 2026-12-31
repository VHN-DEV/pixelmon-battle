// Cuts the effects of Machamp's own looks of moves out of XxAlexsmashxX's sheets "Machamp" and "Machamp - New movements" (kept in
// docs/smash; see machamp-smash.js, which cuts its poses) into an atlas for engine patch 116-machamp-moves.
//   punch    the light its fist flies in (comet: Dynamic Punch), the arcs its fists leave as they rise (orange: Dynamic Punch, blue: Focus
//            Punch), and the light at its hand as it chops (chop: Karate Chop)
//   storm    its fists, everywhere at once (red: Superpower; fists, in its own grey, and golden: Close Combat)
//   hook     the streak its fist draws, which goes to pieces (fire, thunder, ice: the three punches)
//   rock     the boulder it lifts (whole), and what is left of it (bits: Smack Down)
//   charge   the air it pushes before it (Take Down and the like), and the dust it leaves behind
// The light at its fists is white-hot gold (or blue), and lightning yellow, as in the anime; on the sheet they are orange and green. Left out: see docs/battle/nang-cap-pokemon.md, chapter 8.
//
//   public/assets/fx/machamp-smash.png and public/assets/fx/machamp-smash.json
//
// Run from the repository root: node tools/sprites/machamp-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, onGround, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

/** The colours of a sheet, nothing for its two backgrounds; `as`: what some become. */
const sheetOf = (name) => {
  const img = smashSheet(name);
  return (as = {}) => (x, y) => {
    const colour = img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
    return !['0,162,232', '14,72,209'].includes(colour) && (as[colour] || colour).split(',').map(Number);
  };
};
const old = sheetOf('machamp_sprite_sheet_by_xxalexsmashxx_df4lrtj.png'), added = sheetOf('machamp_new_movements_sprite_sheet_by_xxalexsmashxx_dfhv55o.png'); // prettier-ignore

/** The light at its fists, as in the anime. */
const GOLDEN = { '161,93,6': '236,140,28', '215,124,11': '255,204,84', '253,168,64': '255,250,220' }, AZURE = { '10,78,203': '70,140,250', '59,123,239': '206,234,255' }; // prettier-ignore
/** Only these colours of `pixel`. */
const only = (pixel, ...colours) => (x, y) => colours.includes(String(pixel(x, y))) && pixel(x, y);
const CHOP = ['0,121,255', '0,212,255', '241,241,241'], CLOUD = ['193,210,234', '226,242,251', '152,177,226', '201,210,242', '234,242,251', '152,177,234', '144,177,226']; // prettier-ignore
const YELLOW = { '0,217,210': '255,226,72', '0,179,173': '246,186,24', '0,119,116': '196,128,8' }, GREY = { '239,68,40': '183,207,207', '174,39,19': '143,175,183', '97,26,20': '71,135,111', '243,138,120': '215,231,223' }; // prettier-ignore

/** Held at its fore end, half way up. */
const atFront = ([x, y, w, h]) => [x + w, y + h / 2];
const cuts = [];
const cut = (effect, part, pixel, pieces, pivot = middle) => pieces.forEach((piece) => cuts.push({ effect, part, ...cutPiece([piece, typeof pivot === 'function' ? pivot : pivot.shift()], pixel) })); // prettier-ignore

cut('punch', 'comet', old(GOLDEN), [[470, 1450, 70, 36], [550, 1451, 91, 36], [645, 1451, 91, 36], [742, 1450, 88, 36]], atFront); // prettier-ignore
cut('punch', 'orange', only(old(GOLDEN), ...Object.values(GOLDEN)), [[113, 897, 18, 74], [163, 899, 20, 72]], [[97 + 11, 971], [147 + 11, 971]]); // prettier-ignore
cut('punch', 'blue', only(old(AZURE), ...Object.values(AZURE)), [[90 + 27, 1598, 18, 72], [140 + 27, 1598, 20, 72]], [[101 + 11, 1670], [151 + 11, 1670]]); // prettier-ignore
cut('punch', 'chop', only(old(), ...CHOP), [[93, 1507, 71, 75], [160, 1507, 68, 76]], [[93 + 24, 1560], [160 + 24, 1560]]); // prettier-ignore
for (const [part, pixel] of [['fists', old(GREY)], ['red', old()]])
  cut('storm', part, pixel, [[140, 2470, 69, 60], [230, 2470, 70, 60], [322, 2470, 72, 60], [414, 2470, 73, 60], [511, 2470, 73, 60]], [[164, 2529], [255, 2531], [347, 2532], [441, 2534], [537, 2532]]); // prettier-ignore
cut('storm', 'golden', old(), [[549, 2537, 98, 66], [674, 2537, 101, 68], [797, 2543, 95, 61], [924, 2547, 71, 64]]); // prettier-ignore
const rows = { fire: [added(), 1180, 22], thunder: [added(YELLOW), 1204, 31], ice: [added(), 1236, 36] };
for (const [part, [pixel, y, h]] of Object.entries(rows)) cut('hook', part, pixel, [[646, y, 62, h], [710, y, 34, h], [749, y, 34, h]], [[704, y + h - 14], [740, y + h - 14], [775, y + h - 14]]); // prettier-ignore
cut('rock', 'whole', old(), [[437, 1690, 47, 55]]);
cut('rock', 'bits', old(), [[653, 1698, 25, 31], [689, 1717, 23, 30], [1002, 1705, 22, 16], [675, 1679, 28, 16], [749, 1702, 12, 13], [737, 1717, 12, 10], [871, 1684, 10, 8]]); // prettier-ignore
cut('charge', 'air', added(), [[344, 201, 43, 49], [403, 201, 42, 49], [461, 201, 43, 49], [539, 201, 24, 49]], atFront); // prettier-ignore
cut('charge', 'dust', only(old(), ...CLOUD), [[405, 159, 24, 15], [459, 158, 39, 16], [527, 152, 52, 22], [608, 151, 37, 23], [673, 148, 31, 26], [731, 150, 31, 24]], onGround); // prettier-ignore

writeAtlas('machamp-smash', cuts);
