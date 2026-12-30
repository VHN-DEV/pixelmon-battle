// Cuts the effects of Tinkaton's own looks of moves out of XxAlexsmashxX's sheet "Tinkaton" (kept in docs/smash; see tinkaton-smash.js,
// which cuts its poses) into an atlas for engine patch 100-tinkaton-moves. What flies is drawn going right.
//   rock      the boulder it knocks into the sky (stone: Smack Down)
//   wind      air that whirls round its feet as it gathers its strength (gather: Gigaton Hammer)
//   smoke     a puff its hammer throws up, the one to the left of it (puff: Gigaton Hammer)
//   tornado   a whirlwind, from its first gust to its last (turn: Fairy Wind)
//   sparks    what its hammer strikes out of the ground (burst: Slam)
//   splinters what flies off as it strikes, forward (burst: Rock Smash)
//   star      a flash round its hammer's head (flash: Heavy Slam)
//   heart     a heart that floats up as it winks (float: Encore)
// Left out: see docs/battle/nang-cap-pokemon.md, chapter 8.
//
//   public/assets/fx/tinkaton-smash.png and public/assets/fx/tinkaton-smash.json
//
// Run from the repository root: node tools/sprites/tinkaton-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, onGround, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

const img = smashSheet('tinkaton_sprite_sheet_credits_desc_by_xxalexsmashxx_dlld50n.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0);

const all = (x, y) => at(x, y) !== BACKGROUND && at(x, y);
/** Only the colours `which`: the piece lies over a pose. */
const only = (...which) => (x, y) => which.includes(at(x, y)) && at(x, y);

/** Pieces of one kind, in `colourAt`'s colours: regions [x, y, w, h], each held at `pivot` or at its own place, [x, y, w, h, pivot x, pivot y]. */
const each = (boxes, pivot = middle, colourAt = all) => ({ pieces: boxes.map(([x, y, w, h, ...own]) => [[x, y, w, h], own.length ? own : pivot]), colourAt });

const PIECES = {
  rock: { stone: each([[479, 1835, 27, 24]]) },
  wind: { gather: each([[838, 1736, 44, 8, 860, 1744], [892, 1731, 62, 12, 922, 1744], [965, 1722, 110, 25, 1020, 1744], [1088, 1721, 113, 28, 1145, 1744]]) },
  smoke: { puff: each([[838, 1779, 16, 13], [894, 1774, 24, 18], [966, 1773, 23, 19], [1044, 1771, 21, 21], [1126, 1770, 22, 22], [1214, 1769, 22, 23], [1301, 1771, 23, 22], [1392, 1772, 19, 20]], onGround) },
  tornado: { turn: each([[601, 1973, 48, 23, 625, 1996], [662, 1950, 62, 46, 693, 1996], [739, 1925, 62, 71, 770, 1996], [816, 1918, 62, 78, 847, 1996], [893, 1892, 62, 104, 924, 1996], [972, 1891, 62, 62, 1003, 1996]]) },
  sparks: { burst: each([[725, 662, 46, 46, 748, 708], [782, 658, 48, 50, 806, 708], [850, 647, 54, 57, 877, 708]]) },
  splinters: { burst: each([[1606, 2080, 31, 12, 1606, 2091], [1657, 2077, 42, 15, 1657, 2091], [1724, 2067, 45, 25, 1724, 2091], [1794, 2064, 48, 28, 1794, 2091], [1858, 2063, 34, 29, 1850, 2091], [1904, 2063, 32, 29, 1894, 2091], [1954, 2063, 29, 29, 1942, 2091], [2003, 2065, 19, 27, 1988, 2091]]) },
  star: { flash: each([[284, 1608, 53, 58, 310.5, 1636.5], [342, 1608, 54, 58, 369, 1636.5], [403, 1608, 56, 58, 431, 1636.5], [469, 1608, 60, 58, 499, 1637]], middle, only('254,233,50', '255,255,255')) },
  heart: { float: each([[382, 2552, 14, 16]], middle, only('255,106,224')) },
}; // prettier-ignore

const cuts = Object.entries(PIECES).flatMap(([effect, parts]) =>
  Object.entries(parts).flatMap(([part, { pieces, colourAt }]) => pieces.map((piece) => ({ effect, part, ...cutPiece(piece, (x, y) => { const colour = colourAt(x, y); return colour && colour.split(',').map(Number); }) }))),
); // prettier-ignore
writeAtlas('tinkaton-smash', cuts);
