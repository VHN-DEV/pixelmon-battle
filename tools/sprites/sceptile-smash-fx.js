// Cuts the effects of Sceptile's own looks of moves out of Jhony Rex's sheet "Sprite Sceptile Super Smash Flash 2" (kept in docs/smash; see
// sceptile-smash.js, which cuts its poses) into an atlas for engine patch 122-sceptile-moves.
//   blade     the leaf of light on its wrist, from a bud to its full length (grows), and what it leaves in the air as it cuts (arc: Leaf Blade)
//   whirl     wind and leaves turning over the ground as it comes down in them (turns: Trailblaze)
//   sun       a ball of sunlight, from a spark to its full size (grows, full), the leaf on its wrist alight with it (blade), what it
//             leaves behind as it dashes (streak), and the light blazing before its hand as it strikes (blow: Solar Blade)
//   seed      a seed the shape of a leaf (falls), and what grows out of it (sprouts, withers: Leech Seed)
//   twin      the two leaves of light on Mega Sceptile's arms: whirling over its head (whirls), spread (spread), cutting (cuts: Leaf Blade)
//   dragon    out of the small sheet that came with it: light in its hand (star), what is left there (sparks), the dragon it becomes, held at
//             its nose, as it rises, climbs, goes over, falls and dives (flies), and the light it bursts into (bursts: Dragon Pulse)
// Left out: see docs/battle/nang-cap-pokemon.md, chapter 8.
//
//   public/assets/fx/sceptile-smash.png and public/assets/fx/sceptile-smash.json
//
// Run from the repository root: node tools/sprites/sceptile-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

// The picture has every pixel of the sheet 2x2; the boxes below are those of the half.
const img = smashSheet('sprite_sceptile_super_smash_flash_2_by_jhony_rex_df20r98.png');
const at = (x, y, sheet = img) => sheet.data.subarray((y * 2 * sheet.width + x * 2) * 4, (y * 2 * sheet.width + x * 2) * 4 + 3).join();
const smallImg = smashSheet('df20r98-7febccc3-3b73-45c2-93d0-f9a4d26f8d6e.png');
const numbers = (colour) => colour.split(',').map(Number);
/** The pixels of the colours `to` names only, in what it makes of them. */
const recoloured = (to, sheet) => (x, y) => to[at(x, y, sheet)] && numbers(to[at(x, y, sheet)]);

/** The sheet's light, see-through greens as the anime's, in which its leaves glow nearly white. */
const LEAF = {
  '172,227,180': '246,255,226',
  '133,214,143': '214,255,170',
  '91,200,105': '150,240,112',
  '64,191,80': '96,214,84',
  '52,158,66': '56,170,66',
  '43,128,53': '34,116,52',
};
const SUN = {
  '255,255,231': '255,255,240',
  '255,255,179': '255,255,190',
  '255,255,62': '255,248,96',
  '255,255,8': '255,240,64',
  '255,189,53': '255,206,72',
  '255,183,32': '255,190,44',
  '247,165,0': '250,164,24',
  '196,132,0': '214,120,16',
};
/** Its leaf as a blade of sunlight. */
const GOLD = { '133,214,143': '255,255,196', '91,200,105': '255,240,110', '64,191,80': '255,206,60', '52,158,66': '246,160,28' };
/** Sprouts that drain the target: greener than the leaves, to be seen on grass. */
const SPROUT = {
  '133,214,143': '190,255,140',
  '91,200,105': '120,226,92',
  '64,191,80': '64,184,72',
  '52,158,66': '38,136,58',
  '43,128,53': '24,92,46',
};

/** The dragon's pink a little deeper, to be seen on pale ground: the violet Dragon Pulse is in the anime. */
const DRAGON = { '223,72,255': '184,58,240', '240,139,252': '224,128,255', '240,183,253': '240,190,255', '255,255,255': '255,255,255' };

const pieces = (effect, part, regions, colours, sheet) =>
  regions.map((region) => ({ effect, part, ...cutPiece(region, recoloured(colours, sheet)) }));
const centred = (boxes) => boxes.map((box) => [box, middle]);
/** Boxes with the point they are held at, [x, y] on the sheet. */
const held = (boxes) =>
  boxes.map(([x, y, w, h, px, py]) => [
    [x, y, w, h],
    [px, py],
  ]);

const cuts = [
  ...pieces('blade', 'grows', held([[1640, 20, 20, 30, 1646, 41], [1698, 18, 42, 32, 1738, 45], [1824, 52, 40, 24, 1860, 57]]), LEAF),
  ...pieces('blade', 'arc', held([[1868, 16, 140, 60, 1890, 45], [2015, 16, 110, 60, 2030, 45]]), LEAF),
  ...pieces('whirl', 'turns', held([[1658, 605, 97, 124, 1706, 726], [1765, 620, 118, 112, 1820, 726], [1895, 625, 166, 106, 1978, 726]]), LEAF),
  ...pieces('sun', 'blade', held([[1640, 20, 20, 30, 1646, 41], [1698, 18, 42, 32, 1738, 45]]), GOLD),
  ...pieces('sun', 'grows', centred([[1724, 322, 22, 18]]), SUN),
  ...pieces('sun', 'full', centred([[1793, 312, 34, 30], [1857, 311, 48, 32]]), SUN),
  ...pieces('sun', 'streak', centred([[1930, 328, 98, 24], [2045, 336, 82, 22]]), SUN),
  ...pieces('sun', 'blow', centred([[2174, 326, 38, 40]]), SUN),
  ...pieces('seed', 'falls', centred([[1874, 957, 16, 16]]), SPROUT),
  ...pieces('seed', 'sprouts', held([[1918, 940, 44, 46, 1942, 982], [1965, 940, 44, 46, 1989, 982], [2012, 940, 44, 46, 2036, 982]]), SPROUT),
  ...pieces('seed', 'withers', held([[2058, 950, 38, 34, 2078, 982]]), SPROUT),
  ...pieces('twin', 'whirls', held([[1665, 1198, 84, 40, 1708, 1210], [1784, 1188, 116, 46, 1841, 1208], [1916, 1180, 130, 44, 1976, 1203]]), LEAF),
  ...pieces('twin', 'spread', held([[2055, 1174, 170, 42, 2140, 1203]]), LEAF),
  ...pieces('twin', 'run', held([[1625, 1270, 90, 72, 1632, 1335]]), LEAF),
  ...pieces('twin', 'cuts', held([[1895, 1262, 70, 118, 1954, 1337], [2050, 1276, 62, 95, 2055, 1335], [2116, 1300, 76, 50, 2157, 1327]]), LEAF),
  ...pieces('dragon', 'star', held([[4, 170, 36, 30, 12, 186]]), DRAGON, smallImg),
  ...pieces('dragon', 'sparks', centred([[46, 155, 33, 45], [121, 163, 27, 42]]), DRAGON, smallImg),
  ...pieces('dragon', 'flies', held([[82, 124, 26, 52, 103, 128], [149, 111, 52, 70, 196, 122], [202, 109, 73, 82, 270, 140], [295, 109, 60, 61, 350, 162], [362, 107, 61, 84, 414, 182]]), DRAGON, smallImg),
  ...pieces('dragon', 'bursts', held([[430, 147, 66, 43, 468, 187], [499, 135, 37, 55, 518, 187], [546, 120, 42, 70, 566, 187], [592, 126, 52, 64, 618, 187]]), DRAGON, smallImg),
]; // prettier-ignore
writeAtlas('sceptile-smash', cuts);
