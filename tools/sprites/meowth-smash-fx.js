// Cuts the effects of Meowth's own looks of moves out of XxAlexsmashxX's sheet "Meowth" (kept in docs/smash; see meowth-smash.js, which
// cuts its poses) into an atlas for engine patch 115-meowth-moves. The Alolan one's sheet has the same.
//   claw      the three lines its claws leave: white (rake: Aerial Ace, Fury Swipes, Slash), in the anime's magenta (night: Night Slash)
//             and in the violet of a ghost (shade: Shadow Claw); one claw's, thick (moon: Cut)
//   coin      a coin as it spins (spins: Pay Day)
//   screech   the rays round its head, from the first to the last (rays: Screech)
//   balloon   Team Rocket's (whole), the bombs (bombs: how far the fuse has burnt) and a bomb's blast (flash, blast) (Fling)
// Left out: see docs/battle/nang-cap-pokemon.md, chapter 8.
//
//   public/assets/fx/meowth-smash.png and public/assets/fx/meowth-smash.json
//
// Run from the repository root: node tools/sprites/meowth-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

const img = smashSheet('meowth_sprite_sheet_by_xxalexsmashxx_dfhuuo5.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0);
const numbers = (colour) => colour.split(',').map(Number);
/** What is drawn there, in other colours where `to` has them. */
const all = (to = {}) => (x, y) => at(x, y) !== BACKGROUND && numbers(to[at(x, y)] || at(x, y)); // prettier-ignore

/** The sheet's blue claws as PMD's white light, as the magenta of the anime's Night Slash, and as a ghost's violet: from the edge to the middle. */
const BLUES = [['83,207,209', '107,221,223', '47,67,78'], ['110,198,223'], ['159,227,246'], ['255,255,255']]; // prettier-ignore
const inShades = (...shades) => Object.fromEntries(BLUES.flatMap((blues, i) => blues.map((blue) => [blue, shades[i]])));
const WHITE = inShades('172,196,232', '206,222,246', '238,244,255', '255,255,255');
const MAGENTA = inShades('172,36,206', '222,66,232', '248,108,246', '255,214,255');
const VIOLET = inShades('70,30,140', '112,52,206', '168,104,250', '226,200,255');

const pieces = (effect, part, regions, pixel, scale) => regions.map((region) => ({ effect, part, ...cutPiece(region, pixel, scale) }));
const centred = (boxes) => boxes.map((box) => [box, middle]);
const RAKE = centred([[868, 784, 36, 34], [905, 782, 28, 32], [940, 782, 28, 12], [972, 782, 24, 10]]); // prettier-ignore

/** The rays are lighter and darker yellow; its coin, which is in the same place, is neither. */
const RAYS = new Set();
for (let y = 1200; y < 1240; y++) for (let x = 100; x < 113; x++) if (at(x, y) !== BACKGROUND) RAYS.add(at(x, y));
const rays = (x, y) => RAYS.has(at(x, y)) && numbers(at(x, y));
/** Where its mouth is, that they come from: at [x, 1231] of the sheet. */
const screech = [[81, 50, 60], [131, 102, 54], [187, 157, 57], [245, 214, 60]].map(([x, x0, w]) => [[x0, 1196, w, 42], [x, 1231]]); // prettier-ignore

/** The two rows of the blast stand on the same ground: the y of it, and each frame's left edge and width. */
const blast = [
  ...[[190, 29], [220, 30], [254, 31], [288, 30], [321, 30], [354, 30], [387, 30], [420, 30], [453, 30], [486, 31], [519, 30], [551, 30], [584, 29], [616, 28], [646, 27], [675, 27]].map(([x, w]) => [[x, x < 230 ? 1828 : 1822, w, x < 230 ? 40 : 46], [x + w / 2, 1865]]),
  ...[[156, 27], [185, 26], [213, 25], [240, 25], [265, 23], [291, 22], [315, 22], [339, 20], [360, 17]].map(([x, w]) => [[x, 1867, w, 38], [x + w / 2, 1905]]),
]; // prettier-ignore

const cuts = [
  ...pieces('claw', 'rake', RAKE, all(WHITE)),
  ...pieces('claw', 'night', RAKE, all(MAGENTA)),
  ...pieces('claw', 'shade', RAKE, all(VIOLET)),
  ...pieces('claw', 'moon', centred([[930, 836, 20, 13], [957, 832, 14, 21], [973, 827, 15, 29], [989, 829, 15, 24]]), all()),
  ...pieces('coin', 'spins', centred([[134, 1268, 8, 10], [143, 1268, 9, 10]]), all()),
  ...pieces('screech', 'rays', screech, rays),
  ...pieces('balloon', 'whole', [[[10, 1693, 168, 186], [94, 1877]]], (x, y) => (x < 150 || y < 1800) && all()(x, y)), // (the bombs are beside it)
  ...pieces('balloon', 'bombs', centred([[155, 1808, 18, 19], [175, 1808, 19, 19], [194, 1805, 20, 22]]), all()),
  ...pieces('balloon', 'flash', centred([[154, 1833, 34, 34]]), all()),
  ...pieces('balloon', 'blast', blast, all()),
]; // prettier-ignore
writeAtlas('meowth-smash', cuts);
