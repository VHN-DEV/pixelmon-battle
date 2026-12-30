// Cuts the effects of Iron Valiant's own looks of moves out of XxAlexsmashxX's sheet "Iron Valiant" (kept in docs/smash; see
// iron-valiant-smash.js, which cuts its poses) into an atlas for engine patch 98-iron-valiant-moves. What flies is drawn going right.
//   night     the dark crescent its blade throws (crescent), the wind it races over the ground in (low), and that whirls the target up
//             (whirl: Night Slash)
//   curtain   the light that hangs under its blade as it rises (up), and stands over it as it comes down (down: Aerial Ace)
//   flower    a thought that opens like a flower (open: Psychic)
//   sleep     rings, each larger than the one before (ring: Hypnosis)
//   beam      a ball of light (ball) and the beam out of it (body: Psybeam)
//   shock     orbs with lightning in them (orb), and the ring they burst in (ring: Psyshock)
//   moon      the moon it lights (orb), and the ring it leaves (ring: Moonblast)
//   bolt      lightning out of its blade, longer and longer (stretch: Thunderbolt), out of the sky (pillar: Thunderbolt; thin: Thunder
//             Wave), and off its fist (crackle: Thunder Punch)
//   shield    the dome of hexagons, from bright to gone (dome: Protect)
//   swirl     violet light drawn in (gather: Giga Impact)
//   blast     what that light bursts in (dome: Giga Impact), and dark splinters (dark: Throat Chop)
//   star      a glint (glint: Dazzling Gleam)
//   water     water cut by its blade (cut: Liquidation)
//   foot      what a kick leaves: a shock before it (ring), a crescent (crescent), a burst (burst: Low Kick)
//   glaive    its own blade, spinning (spin: Swords Dance)
// Left out: see docs/battle/nang-cap-pokemon.md, chapter 8.
//
//   public/assets/fx/iron-valiant-smash.png and public/assets/fx/iron-valiant-smash.json
//
// Run from the repository root: node tools/sprites/iron-valiant-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, onGround, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

const img = smashSheet('iron_valiant_sprite_sheet_credits_desc_by_xxalexsmashxx_dlld6fa.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0);

// The colours that are not kept as the sheet has them, each to what it is drawn in; what has no entry in `only` is not the effect's.
const only = (colours) => (x, y) => colours[at(x, y)];
const all = (colours = {}) => (x, y) => at(x, y) !== BACKGROUND && (colours[at(x, y)] || at(x, y));
/** Night Slash is dark; the sheet's wind is grey, its crescent the pink of Psycho Cut. */
const NIGHT = { '231,231,239': '186,120,236', '198,198,189': '108,50,170', '173,173,165': '58,20,98', '152,0,125': '58,14,98', '224,0,219': '140,50,220', '229,226,253': '232,208,255' };
/** Its lightning is yellow, as in the anime. */
const YELLOW = { '0,198,231': '255,190,0', '90,255,255': '255,238,96' };
const SLEEP = Object.fromEntries(['153,0,153', '136,0,136', '119,0,119', '102,0,102', '85,0,85'].map((ring) => [ring, '218,76,222']));
const WATER = { '0,217,210': '64,190,240', '0,179,173': '30,120,206', '255,255,255': '240,252,255' };
const THIN = { '255,249,151': '255,249,151', '255,249,249': '255,255,255', '255,240,0': '255,232,40', '209,177,5': '240,180,0' };
const GLAIVE = { '0,0,0': '0,0,0', '248,160,248': '251,90,150', '240,240,240': '255,255,255', '176,176,200': '199,199,207' };

/** The light of its blade, crimson at its ends on the sheet, in the pink of its poses; where itself hides it, as beside that. */
const CRIMSON = { '194,0,90': '236,64,134', '223,0,133': '236,64,134', '255,0,186': '255,128,184', '255,78,208': '255,160,200' };
const isPale = (colour) => { const [r, g, b] = colour.split(',').map(Number); return r > 200 && g > 176 && b > 215 && b > g + 6; }; // prettier-ignore
const curtainAt = (x, y) => CRIMSON[at(x, y)] || (isPale(at(x, y)) && at(x, y).split(',').map((v, i) => Math.min(255, Number(v) + [60, 40, 20][i])).join()); // prettier-ignore
/** [the curtain's region, the x it begins at] */
const curtain = ([x, y, w, h], pivot) => ({
  pieces: [[[x, y, w, h], pivot]],
  colourAt(px, py) {
    for (let i = px; i < x + w; i++) if (curtainAt(i, py)) return i === px || at(px, py) !== BACKGROUND ? curtainAt(i, py) : null;
    return null;
  },
});

/** Pieces of one kind, in `colourAt`'s colours: regions [x, y, w, h], each held at `pivot` or at its own place, [x, y, w, h, pivot x, pivot y]. */
const each = (boxes, colourAt = all(), pivot = middle) => ({ pieces: boxes.map(([x, y, w, h, ...own]) => [[x, y, w, h], own.length ? own : pivot]), colourAt });

const PIECES = {
  night: {
    crescent: each([[412, 1480, 47, 63], [467, 1480, 47, 63]], all(NIGHT)),
    low: each([[304, 1616, 48, 14, 328, 1629], [358, 1614, 64, 16, 390, 1629], [430, 1612, 114, 20, 488, 1631], [553, 1610, 118, 26, 612, 1633]], all(NIGHT)),
    whirl: each([[680, 1605, 54, 30, 706, 1632], [741, 1584, 68, 50, 775, 1632], [818, 1560, 66, 74, 851, 1632], [895, 1556, 66, 66, 928, 1632]], all(NIGHT)),
  },
  curtain: { up: curtain([294, 1662, 45, 80], [293, 1671]), down: curtain([422, 1361, 48, 83], [430, 1437]) },
  flower: { open: each([[104, 1766, 32, 32, 120, 1782], [142, 1754, 57, 57, 170, 1782], [204, 1756, 53, 53, 230, 1782], [264, 1754, 56, 56, 291.5, 1782], [331, 1752, 58, 59, 360.5, 1782], [404, 1750, 64, 64, 436, 1782], [482, 1749, 68, 66, 516, 1782]]) },
  sleep: { ring: each([[1834, 1380, 10, 32], [1845, 1378, 11, 32], [1857, 1373, 13, 42], [1871, 1368, 13, 56], [1884, 1367, 17, 60]], only(SLEEP)) },
  beam: { ball: each([[1484, 1893, 15, 14]]), body: { pieces: [[[1502, 1897, 32, 6], [1502, 1900]]], colourAt: all() } },
  shock: {
    orb: each([[1483, 1921, 25, 25], [1523, 1916, 25, 29, 1535.5, 1933], [1561, 1914, 33, 34, 1577.5, 1933], [1607, 1921, 28, 25], [1645, 1920, 28, 26], [1687, 1921, 26, 24]]),
    ring: each([[1724, 1918, 32, 32], [1770, 1916, 36, 36], [1814, 1912, 46, 44]]),
  },
  moon: { orb: each([[1482, 1961, 24, 24], [1511, 1959, 28, 28], [1544, 1958, 30, 30], [1579, 1957, 32, 32], [1616, 1958, 30, 30]]), ring: each([[1651, 1957, 32, 32]]) },
  bolt: {
    stretch: each([[1326, 2222, 45, 32, 1342, 2239.5], [1376, 2222, 57, 32, 1391.5, 2236.5], [1436, 2220, 96, 34, 1451.5, 2236], [1540, 2219, 121, 34, 1556, 2236.5], [1665, 2220, 121, 34, 1680, 2237], [1790, 2224, 122, 30, 1803.5, 2240]], all(YELLOW)),
    pillar: each([[1469, 1996, 48, 157], [1525, 1996, 28, 157], [1560, 2003, 30, 151], [1594, 2010, 32, 126]], all(), onGround),
    thin: each([[1683, 2030, 30, 81], [1727, 2030, 30, 81], [1766, 2030, 32, 70], [1808, 2030, 34, 70]], only(THIN), ([x, , w]) => [x + w / 2, 2110]),
    crackle: each([[1333, 2170, 31, 38], [1372, 2168, 46, 44], [1421, 2166, 47, 46], [1473, 2168, 32, 44], [1514, 2168, 45, 44], [1567, 2168, 41, 44], [1615, 2168, 50, 44], [1668, 2168, 32, 44], [1715, 2170, 22, 40]]),
  },
  shield: { dome: each([[1632, 1446, 36, 35], [1675, 1446, 37, 35], [1719, 1446, 39, 35], [1767, 1445, 40, 36], [1817, 1444, 42, 37], [1866, 1441, 46, 40]], all({ '50,109,115': '0,110,255' }), onGround) },
  swirl: { gather: each([[474, 2958, 52, 58, 500, 2987], [530, 2958, 52, 58, 554, 2987], [583, 2960, 48, 54, 607, 2987], [633, 2968, 38, 40, 652, 2988]]) },
  blast: {
    dome: each([[678, 2928, 118, 88, 736.5, 3015], [800, 2918, 148, 98, 873.5, 3015], [983, 2892, 241, 125, 1103.5, 3015]], only({ '255,254,237': '255,250,250', '199,32,208': '214,70,226', '88,0,64': '104,24,120' })),
    dark: each([[1337, 2288, 50, 52, 1362, 2314], [1390, 2283, 64, 62, 1419.5, 2313], [1458, 2283, 62, 60, 1488, 2313]]),
  },
  star: { glint: each([[24, 2962, 44, 50, 47, 2987], [78, 2952, 64, 64, 110, 2987], [147, 2954, 62, 62, 178, 2987], [218, 2955, 58, 62, 246, 2987], [279, 2954, 62, 64, 309, 2987], [346, 2955, 62, 62, 376, 2987]]) },
  water: { cut: each([[303, 574, 22, 64, 306, 636], [377, 574, 38, 64, 384, 636], [472, 570, 42, 66, 482, 636], [566, 570, 36, 66, 578, 636]], only(WATER)) },
  foot: {
    ring: each([[224, 686, 14, 24, 225, 699], [247, 667, 38, 56, 249, 695], [284, 661, 40, 66, 286, 695]]),
    crescent: each([[143, 1330, 12, 23], [157, 1330, 12, 23], [171, 1330, 15, 23], [188, 1330, 18, 23], [206, 1330, 18, 23]], all(), onGround),
    burst: each([[1725, 1016, 50, 49, 1750, 1064], [1782, 1006, 56, 58, 1810, 1064], [1848, 1000, 60, 62, 1878, 1064]]),
  },
  glaive: { spin: each([[1644, 1249, 72, 16], [1722, 1252, 72, 16]], only(GLAIVE)) },
}; // prettier-ignore

const cuts = Object.entries(PIECES).flatMap(([effect, parts]) =>
  Object.entries(parts).flatMap(([part, { pieces, colourAt }]) => pieces.map((piece) => ({ effect, part, ...cutPiece(piece, (x, y) => { const colour = colourAt(x, y); return colour && colour.split(',').map(Number); }) }))),
); // prettier-ignore
writeAtlas('iron-valiant-smash', cuts);
