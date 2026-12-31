// Cuts the effects of Gecqua's moves (engine patch 121-gecqua-moves) out of XxAlexsmashxX's Smash-style sheet of it (sprites by
// FelixBl0bDev), into an atlas. Its water is the anime's already, white to deep blue: it keeps its colours.
//   ball       a big bubble and small ones, popping (Bubble Beam), a streak of water with a round head (comet: Water Pulse's flight)
//   burst      foam that bursts, rings of a pulse, a crackling ring of cold (Chilling Water), a star for a blow with the head
//   jet        a jet whose stripes run (start, body, head), and thinning out (rest)
//   geyser     a column out of the ground, its crest, the drops that fall
//   spikes     water splashing up in spikes round what lands
//   wave       the wave it rides, from the first swell to the last of its foam
//   whirl      a whirlpool stood on end, winding up and coming apart
//   sonar      rings of water that go up from its mouth
//   great      the beam of its Final Smash: the ball it leaves, the beam, its head, and the last of it
//   air        white streaks off its head as it rams
//
//   public/assets/fx/gecqua-smash.png and public/assets/fx/gecqua-smash.json
//
// Run from the repository root: node tools/sprites/gecqua-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, onGround, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

const img = smashSheet('gecqua_sprite_sheet_credits_desc_by_xxalexsmashxx_dlns2bo.png');
const colourAt = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3);
/** The sheet's own colours of what is no effect: its ground, Gecqua, the marks of where a blow lands. */
const NO_EFFECT = new Set([
  ...['28,97,157', '0,0,0', '237,28,36', '249,249,249', '255,255,255'],
  ...['13,112,185', '0,70,139', '134,201,217', '51,112,140', '196,130,171', '42,48,48', '251,255,255', '130,199,215', '45,108,137'],
  ...['40,103,131', '125,194,210', '222,128,128', '149,71,71'],
]); // prettier-ignore
const water = (x, y) => (NO_EFFECT.has(colourAt(x, y).join()) ? null : colourAt(x, y));

/** Boxes side by side: [from x, to x] each, from y to y. */
const row = (y0, y1, spans, pivot = middle) => spans.map(([x0, x1]) => [[x0, y0, x1 - x0, y1 - y0], pivot]);
/** The geyser, and what is left of it: held where it came out of the ground. */
const GROUND = 1029;
const jetRow = [[1432, 1492], [1513, 1575], [1596, 1662], [1685, 1758], [1779, 1858]]; // prettier-ignore

const CUTS = {
  'ball.big': row(1087, 1107, [[651, 669], [669, 686]]),
  'ball.small': row(1082, 1107, [[695, 715], [720, 743]]),
  'ball.pop': row(1082, 1107, [[747, 772], [777, 803]]),
  'ball.comet': [[[516, 1086, 51, 20], [558, 1095]], [[575, 1086, 48, 20], [614, 1096]]],
  'burst.foam': row(1041, 1111, [[1150, 1184], [1216, 1283], [1309, 1381], [1406, 1478], [1507, 1578], [1602, 1673], [1701, 1765], [1789, 1853]]),
  'burst.ring': row(1130, 1186, [[1449, 1508], [1519, 1578], [1589, 1648], [1659, 1718], [1729, 1788], [1799, 1858]]),
  'burst.cold': row(1208, 1284, [[1420, 1450], [1460, 1516], [1523, 1590], [1594, 1669], [1685, 1763], [1781, 1858]]),
  'burst.star': row(1142, 1178, [[1382, 1407], [1411, 1438]]),
  'jet.whole': jetRow.map(([x0, x1]) => [[x0, 1302, x1 - x0, 27], [x0, 1315]]),
  'jet.body': [0, 1].map((n) => [[jetRow[n][0] + 3, 1302, 34, 27], [jetRow[n][0] + 3, 1315]]),
  'jet.head': [0, 1].map((n) => [[jetRow[n][0] + 36, 1302, 27, 27], [jetRow[n][1] - 5, 1315]]),
  'geyser.up': [
    ...row(1022, GROUND, [[1228, 1263], [1275, 1312], [1318, 1360]], onGround),
    [[1376, 965, 42, GROUND - 965], [1395, GROUND]],
    [[1430, 965, 90, GROUND - 965], [1486, GROUND]],
  ],
  'geyser.crown': [[1537, 100, 1592], [1649, 102, 1700], [1757, 106, 1814]].map(([x, w, at]) => [[x, 965, w, GROUND - 965], [at, GROUND]]),
  'spikes.up': [[510, 50], [568, 50], [626, 54], [687, 54], [748, 55], [805, 60]].map(([x, w]) => [[x, 830, w, 65], onGround]),
  'wave.runs': [[222, 45, 244], [272, 50, 296], [333, 54, 356], [393, 61, 420], [457, 57, 484], [520, 54, 546], [578, 73, 608], [655, 76, 690], [734, 76, 770], [815, 76, 850]]
    .map(([x, w, at]) => [[x, 1141, w, 32], [at, 1172]]),
  'whirl.winds': [[507, 41, 528], [555, 54, 580], [619, 57, 645], [687, 61, 716], [757, 62, 786], [834, 62, 864], [912, 64, 943]].map(([x, w, at]) => [[x, 1355, w, 85], [at, 1438]]),
  'sonar.rise': row(780, 831, [[1322, 1384], [1384, 1445], [1448, 1501], [1508, 1561], [1566, 1613], [1621, 1660], [1668, 1699], [1714, 1739]]),
  'great.ball': [[[498, 1870, 45, 95], [519, 1925]], [[632, 1870, 48, 95], [661, 1926]], [[757, 1870, 49, 95], [786, 1926]]],
  'great.body': [[[544, 1905, 24, 40], [544, 1925]], [[681, 1905, 24, 40], [681, 1926]], [[807, 1905, 24, 40], [807, 1926]]],
  'great.head': [[[569, 1890, 52, 75], [607, 1925]], [[706, 1890, 51, 75], [743, 1926]], [[832, 1890, 51, 75], [869, 1926]]],
  'great.rest': [[[897, 1912, 95, 40], [912, 1932]], [[899, 1882, 60, 22], [912, 1893]]],
  'air.ram': row(1344, 1373, [[1682, 1738], [1740, 1798], [1801, 1860]]),
}; // prettier-ignore

writeAtlas(
  'gecqua-smash',
  Object.entries(CUTS).flatMap(([name, pieces]) => {
    const [effect, part] = name.split('.');
    return pieces.map((piece) => ({ effect, part, ...cutPiece(piece, water) }));
  }),
);
