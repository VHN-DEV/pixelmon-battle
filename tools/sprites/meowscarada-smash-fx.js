// Cuts the effects of Meowscarada's own looks of moves out of XxAlexsmashxX's sheet "Meowscarada" (kept in docs/smash; see
// meowscarada-smash.js, which cuts its poses) into an atlas for engine patch 106-meowscarada-moves. What flies is drawn going right.
//   bulb     the bomb of its Flower Trick, and the star it bursts in (bomb, star)
//   dart     leaves that shoot out of its palm (shot: PalmLeaf)
//   storm    leaves and arcs of light that whirl round it (whirl: Magical Leaf, Leaf Storm)
//   whirl    a whirlwind of petals: it rises, goes round and dies down (rise, spin, end: Petal Blizzard)
//   vine     a thorny vine that shoots up out of the ground (trip: Grass Knot)
//   seed     the vines out of its seed, round the foe (wrap: Leech Seed)
//   ring     a ring in the shape of a flower (open: Dark Pulse)
//   night    the flower of darkness in its paw, what bursts from it as it strikes, the bow wave before it and its slash
//            (paw, burst, bow, cut: Foul Play, Night Slash)
//   bolt     the same of lightning (paw, burst: Thunder Punch)
//   leaf     the slash of its two paws (cut: TwinPalms); swift: a bow wave of light (bow: Quick Attack)
//   kick     its foot, glowing (foot: Low Kick)
//   tera     the crystals that close round it and burst, the ball of light and the beam (crystal, shell, ball, start, body, head and,
//            as it runs dry, thin and thinBody: Tera Blast; the light is green, its Tera Type's colour, where the sheet has it turquoise)
// Left out: see docs/battle/nang-cap-pokemon.md, chapter 8.
//
//   public/assets/fx/meowscarada-smash.png and public/assets/fx/meowscarada-smash.json
//
// Run from the repository root: node tools/sprites/meowscarada-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, onGround, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

const img = smashSheet('meowscarada_sprite_sheet_credits_desc_by_xxalexsmashxx_dgsr5ag.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0);

const all = (x, y) => at(x, y) !== BACKGROUND && at(x, y);
/** Only the colours `which`: the piece lies over a pose. */
const only = (...which) => (x, y) => which.includes(at(x, y)) && at(x, y);

/** Pieces of one kind, in `colourAt`'s colours: regions [x, y, w, h], each held at `pivot` or at its own place, [x, y, w, h, pivot x, pivot y]. */
const each = (boxes, pivot = middle, colourAt = all) => ({ pieces: boxes.map(([x, y, w, h, ...own]) => [[x, y, w, h], own.length ? own : pivot]), colourAt });
const NIGHT = only('243,24,93', '214,112,165', '210,111,227', '237,28,36', '69,8,37', '116,14,63', '193,24,88', '106,16,57', '11,3,111');
const BOLT = only('255,255,8', '247,165,0', '255,255,179', '247,247,247', '255,183,32', '255,189,53', '196,132,0', '255,255,231');
const LEAF = only('64,191,80', '133,214,143', '52,158,66', '91,200,105', '172,227,180');

/** All of it, its turquoise made green: a light of the Grass type. */
const GREEN = (x, y) => {
  const [r, g, b] = at(x, y).split(',').map(Number);
  return all(x, y) && [r + (b - r) * 0.35, g, r + (b - r) * 0.3].map(Math.round).join();
};

const PIECES = {
  bulb: {
    bomb: each([[343, 1617, 18, 18]]),
    star: each([[371, 1621, 11, 12, 376, 1627], [398, 1616, 21, 22, 408, 1627], [431, 1617, 18, 20, 440, 1627], [462, 1616, 20, 23, 472, 1627], [493, 1616, 22, 23, 504, 1627]]),
  },
  dart: { shot: each([[1616, 1652, 30, 38, 1618, 1667], [1708, 1642, 52, 56, 1711, 1667]], middle, LEAF) },
  storm: { whirl: each([[1298, 2630, 94, 130, 1346, 2753], [1407, 2630, 115, 130, 1462, 2753], [1538, 2630, 162, 130, 1618, 2753]]) },
  whirl: {
    rise: each([[226, 1842, 50, 64, 250, 1905]]),
    spin: each([[297, 1842, 76, 64, 338, 1905], [382, 1842, 76, 64, 428, 1905], [470, 1842, 76, 64, 512, 1905], [556, 1842, 76, 64, 602, 1905]]),
    end: each([[640, 1842, 60, 64, 667, 1905], [716, 1842, 54, 64, 740, 1905]]),
  },
  vine: { trip: each([[304, 1994, 16, 5, 311, 1999], [333, 1989, 20, 10, 343, 1999], [361, 1966, 20, 33, 370, 1999], [388, 1973, 20, 26, 396, 1999], [416, 1980, 21, 19, 425, 1999], [444, 1987, 22, 12, 452, 1999], [473, 1991, 20, 8, 480, 1999]]) },
  seed: {
    wrap: each([[1426, 2482, 26, 51], [1458, 2485, 47, 48], [1511, 2485, 50, 48]], onGround),
  },
  ring: { open: each([[199, 526, 31, 30], [243, 514, 54, 56], [312, 516, 51, 52], [378, 514, 54, 56], [451, 512, 58, 60], [528, 509, 64, 65]]) },
  night: {
    paw: each([[84, 1692, 16, 20, 91, 1701], [133, 1684, 37, 32, 151, 1700], [199, 1683, 50, 31, 226, 1700]], middle, NIGHT),
    burst: each([[470, 1690, 80, 45, 546, 1713], [552, 1690, 90, 50, 623, 1711]], middle, NIGHT),
    bow: each([[1755, 2232, 44, 72, 1797, 2268]]),
    cut: each([[1430, 2572, 29, 27], [1470, 2569, 23, 25]]),
  },
  bolt: {
    paw: each([[1266, 2334, 16, 18, 1273, 2341], [1318, 2324, 36, 30, 1333, 2339], [1380, 2320, 50, 32, 1408, 2339]], middle, BOLT),
    burst: each([[1655, 2328, 74, 42, 1725, 2352], [1731, 2328, 90, 50, 1802, 2350]], middle, BOLT),
  },
  leaf: { cut: each([[1282, 2574, 29, 27], [1322, 2571, 23, 25]]) },
  swift: { bow: each([[1781, 2143, 44, 72, 1823, 2179]]) },
  kick: { foot: each([[606, 1429, 8, 19, 608, 1448], [619, 1429, 11, 19, 621, 1448], [634, 1429, 14, 19, 636, 1448], [652, 1429, 16, 19, 654, 1448], [670, 1429, 15, 19, 672, 1448]]) },
  tera: {
    crystal: each([[272, 2821, 91, 91, 317, 2911]]),
    shell: each([[15, 3006, 170, 78, 99, 3084], [190, 3006, 190, 78, 285, 3084], [388, 3006, 195, 78, 486, 3084], [598, 3006, 195, 78, 694, 3084], [808, 3006, 165, 78, 892, 3084], [990, 3006, 146, 78, 1063, 3084]]),
    ball: each([[1039, 2851, 26, 26], [1072, 2853, 20, 22]], middle, GREEN),
    start: each([[87, 2936, 69, 64, 115, 2968], [286, 2940, 68, 61, 314, 2971]], middle, GREEN),
    body: each([[167, 2952, 31, 32, 167, 2968], [365, 2956, 36, 30, 365, 2971]], middle, GREEN),
    head: each([[209, 2944, 65, 48, 262, 2968], [412, 2948, 60, 46, 460, 2971]], middle, GREEN),
    thin: each([[484, 2952, 60, 38, 512, 2971], [602, 2959, 59, 26, 628, 2972], [717, 2966, 55, 12, 742, 2972]], middle, GREEN),
    thinBody: each([[554, 2961, 32, 20, 554, 2971], [672, 2966, 32, 12, 672, 2972], [782, 2969, 32, 6, 782, 2972]], middle, GREEN),
  },
}; // prettier-ignore

const cuts = Object.entries(PIECES).flatMap(([effect, parts]) =>
  Object.entries(parts).flatMap(([part, { pieces, colourAt }]) => pieces.map((piece) => ({ effect, part, ...cutPiece(piece, (x, y) => { const colour = colourAt(x, y); return colour && colour.split(',').map(Number); }) }))),
); // prettier-ignore
writeAtlas('meowscarada-smash', cuts);
