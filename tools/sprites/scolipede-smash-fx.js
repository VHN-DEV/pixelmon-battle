// Cuts the effects of Scolipede's own looks of moves out of XxAlexsmashxX's sheet "Scolipede" (kept in docs/smash; see
// scolipede-smash.js, which cuts its poses) into an atlas for engine patch 102-scolipede-moves. What flies is drawn going right.
//   jet      the poison it spits, in three parts, its length tiled (start, body, head), and as it runs dry (spit: Toxic)
//   geyser   poison that wells up out of the ground (puddle, then up: Toxic)
//   bloom    a burst of poison (burst: Venoshock, Poison Tail)
//   dart     a dripping bolt of venom (fly: Venoshock)
//   sludge   a ball of it (ball), and what it leaves where it bursts (splash: Sludge Bomb), brown, as Roxie's Scolipede spits it in the anime
//   pin      a pin (fly: Pin Missile)
//   sword    one of the swords that dance round it, a light one and a dark one (light, dark: Swords Dance)
//   earth    what its horns throw up out of the ground, forward (burst: Stomping Tantrum, HornStomp)
//   push     the air before its head as it charges (wave: Take Down, Double-Edge)
//   crash    the burst round its head as it rams (burst: Giga Impact, BodyLunge)
//   rubble   a rock that bursts (burst: Rock Smash)
// Left out: see docs/battle/nang-cap-pokemon.md, chapter 8.
//
//   public/assets/fx/scolipede-smash.png and public/assets/fx/scolipede-smash.json
//
// Run from the repository root: node tools/sprites/scolipede-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, onGround, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

const img = smashSheet('scolipede_sprite_sheet_credits_desc_by_xxalexsmashxx_dllcokd.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0);

const all = (x, y) => at(x, y) !== BACKGROUND && at(x, y);
/** Only the colours `which`: the piece lies over a pose. */
const only = (...which) => (x, y) => which.includes(at(x, y)) && at(x, y);
/** The sludge's violets as mud. */
const MUD = { '55,24,110': '58,34,20', '133,10,204': '112,72,42', '219,0,254': '156,108,66', '255,120,246': '206,162,112', '0,0,0': '34,20,12' };
const asMud = (x, y) => MUD[at(x, y)];

/** Pieces of one kind, in `colourAt`'s colours: regions [x, y, w, h], each held at `pivot` or at its own place, [x, y, w, h, pivot x, pivot y]. */
const each = (boxes, pivot = middle, colourAt = all) => ({ pieces: boxes.map(([x, y, w, h, ...own]) => [[x, y, w, h], own.length ? own : pivot]), colourAt });
const POISON = only('196,117,208', '107,18,126', '165,70,185', '161,52,181'), CRASH = only('248,248,248', '2,154,244', '69,200,243', '1,106,141');

const PIECES = {
  jet: {
    start: each([[122, 580, 15, 34, 122, 597], [232, 580, 15, 34, 232, 597], [344, 580, 16, 34, 344, 597]], middle, POISON),
    body: each([[137, 580, 20, 34, 137, 597], [247, 580, 20, 34, 247, 597], [360, 580, 22, 34, 360, 597]], middle, POISON),
    head: each([[157, 580, 20, 34, 170, 597], [267, 580, 21, 34, 281, 597], [382, 580, 23, 34, 398, 597]], middle, POISON),
    spit: each([[413, 580, 120, 34, 462, 597], [536, 580, 125, 34, 585, 597]], middle, POISON),
  },
  geyser: {
    puddle: each([[1337, 1499, 34, 4], [1385, 1500, 35, 3], [1427, 1500, 40, 3]], onGround),
    up: each([[1485, 1455, 40, 48, 1505, 1503], [1545, 1438, 76, 65, 1581, 1503], [1646, 1432, 104, 71, 1702, 1503], [1757, 1438, 104, 65, 1808, 1503], [1865, 1445, 110, 58, 1919, 1503]]),
  },
  bloom: { burst: each([[1636, 1373, 25, 27, 1648.5, 1387], [1676, 1361, 54, 55, 1703, 1387.5], [1736, 1353, 70, 70, 1770, 1387.5], [1810, 1350, 75, 75, 1847.5, 1387.5], [1899, 1348, 80, 78, 1938, 1387.5]]) },
  dart: { fly: each([[1503, 960, 44, 16, 1528, 968], [1551, 960, 45, 16, 1578, 968], [1600, 960, 46, 16, 1628, 968], [1650, 960, 46, 16, 1678, 968]]) },
  sludge: {
    ball: each([[402, 1391, 16, 16], [421, 1392, 18, 14], [442, 1391, 16, 16], [463, 1390, 14, 18]], middle, asMud),
    splash: each([[482, 1397, 45, 22], [527, 1397, 45, 22], [570, 1400, 44, 19], [613, 1410, 46, 9], [659, 1413, 42, 6]], onGround, asMud),
  },
  pin: { fly: each([[1883, 801, 19, 5]]) },
  sword: { light: each([[1796, 1869, 13, 33]], onGround), dark: each([[1962, 1870, 13, 33]], onGround) },
  earth: { burst: each([[1560, 1515, 46, 50, 1570, 1565], [1618, 1515, 54, 50, 1628, 1565], [1683, 1515, 66, 50, 1693, 1565], [1764, 1520, 74, 45, 1774, 1565], [1853, 1535, 66, 30, 1863, 1565], [1936, 1545, 40, 20, 1946, 1565]]) },
  push: { wave: each([[488, 662, 38, 38, 526, 681], [548, 662, 36, 38, 586, 681], [606, 662, 37, 38, 645, 681], [670, 662, 34, 38, 705, 681]]) },
  crash: { burst: each([[1611, 1188, 63, 66, 1663, 1221], [1675, 1188, 65, 66, 1727, 1221], [1742, 1188, 66, 66, 1794, 1221], [1809, 1188, 68, 66, 1863, 1221]], middle, CRASH) },
  rubble: { burst: each([[1728, 1832, 18, 18, 1737, 1841], [1782, 1831, 20, 20, 1792, 1841], [1835, 1830, 24, 23, 1847, 1841], [1887, 1828, 28, 26, 1901, 1841]]) },
}; // prettier-ignore

const cuts = Object.entries(PIECES).flatMap(([effect, parts]) =>
  Object.entries(parts).flatMap(([part, { pieces, colourAt }]) => pieces.map((piece) => ({ effect, part, ...cutPiece(piece, (x, y) => { const colour = colourAt(x, y); return colour && colour.split(',').map(Number); }) }))),
); // prettier-ignore
writeAtlas('scolipede-smash', cuts);
