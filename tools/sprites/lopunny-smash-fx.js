// Cuts the effects of Lopunny's own looks of moves out of XxAlexsmashxX's sheets "Lopunny (my version)" and "Lopunny" (kept in docs/smash;
// see lopunny-smash.js, which cuts its poses) into an atlas for engine patch 103-lopunny-moves. What flies is drawn going right.
//   kiss     the heart it blows off its paw: it sprouts there (sprout), is full (heart), opens (opens) and scatters (sparks) (Charm)
//   ring     a large heart that opens from the middle and breaks (Attract)
//   heart    a small one (Attract)
//   leap     what it kicks out of the ground as it leaps off (burst), and the air it leaves below it (air) (Bounce, High Jump Kick)
//   glint    a flash off its foot as it kicks (kick)
//   twinkle  stars round it as it has won (large, small: Encore)
// Left out: see docs/battle/nang-cap-pokemon.md, chapter 8.
//
//   public/assets/fx/lopunny-smash.png and public/assets/fx/lopunny-smash.json
//
// Run from the repository root: node tools/sprites/lopunny-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, onGround, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

/** A sheet's colour at a pixel, "r,g,b", nothing where there is only its background. */
const coloursOf = (file) => {
  const img = smashSheet(file);
  const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
  const background = at(0, 0);
  return (x, y) => at(x, y) !== background && at(x, y);
};
const mine = coloursOf('lopunny_my_version_sprite_sheet_credits_desc_by_xxalexsmashxx_dg0v1g8.png'),
  other = coloursOf('lopunny_sprite_sheet_credits_desc_by_xxalexsmashxx_dg0v0b1.png');

/** The sheets' hearts are a dull pink with a black line: these are the anime's, without. */
const PINK = {
  '223,191,193': '255,214,232', '208,159,162': '255,146,190', '189,145,145': '244,96,154', '182,133,133': '244,96,154', '140,85,85': '206,52,112', '86,52,52': '160,30,84', '0,0,0': '206,52,112',
}; // prettier-ignore
const pink = (colourAt) => (x, y) => {
  const colour = colourAt(x, y);
  return colour && (PINK[colour] ?? colour);
};
/** Only the colours `which`: the piece lies over a pose. */
const only = (colourAt, ...which) => (x, y) => which.includes(colourAt(x, y)) && colourAt(x, y);

/** Pieces of one kind, in `colourAt`'s colours: regions [x, y, w, h], each held at `pivot` or at its own place, [x, y, w, h, pivot x, pivot y]. */
const each = (colourAt, boxes, pivot = middle) => ({ pieces: boxes.map(([x, y, w, h, ...own]) => [[x, y, w, h], own.length ? own : pivot]), colourAt });

const PIECES = {
  kiss: {
    sprout: each(pink(mine), [[242, 1362, 12, 22], [260, 1360, 32, 24]], onGround),
    heart: each(pink(mine), [[296, 1355, 32, 28], [332, 1355, 32, 28], [367, 1355, 31, 28]]),
    opens: each(pink(mine), [[402, 1354, 33, 32], [440, 1353, 35, 34]]),
    sparks: each(pink(mine), [[481, 1353, 28, 26], [520, 1346, 32, 38], [563, 1346, 38, 43]]),
  },
  ring: { opens: each(pink(other), [[234, 1151, 70, 70], [344, 1151, 69, 70], [452, 1145, 74, 78], [562, 1142, 73, 83], [670, 1138, 82, 92], [780, 1136, 62, 96, 829, 1188]]) },
  heart: { small: each(pink(other), [[241, 1368, 21, 18]]) },
  leap: {
    burst: each(mine, [[467, 1312, 34, 11], [505, 1296, 33, 27, 521.5, 1322], [540, 1291, 38, 32, 558.5, 1322], [576, 1297, 42, 26, 596.5, 1322], [630, 1310, 10, 13, 634.5, 1322]], onGround),
    air: each(only(other, '255,255,255', '184,224,248', '145,197,217', '181,216,230'), [[905, 1028, 32, 32]], ([x, y, w]) => [x + w / 2, y]),
  },
  glint: { kick: each(mine, [[1074, 904, 18, 12, 1086.5, 909.5], [1126, 903, 19, 14, 1139.5, 909.5]]) },
  twinkle: { large: each(mine, [[92, 1856, 10, 12]]), small: each(mine, [[71, 1858, 6, 6]]) },
}; // prettier-ignore

const cuts = Object.entries(PIECES).flatMap(([effect, parts]) =>
  Object.entries(parts).flatMap(([part, { pieces, colourAt }]) => pieces.map((piece) => ({ effect, part, ...cutPiece(piece, (x, y) => { const colour = colourAt(x, y); return colour && colour.split(',').map(Number); }) }))),
); // prettier-ignore
writeAtlas('lopunny-smash', cuts);
