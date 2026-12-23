// Cuts the effects of Mewtwo's own looks of moves out of XxAlexsmashxX's sheets "Mewtwo", "Mewtwo - Addons" and "Shadow Mewtwo" (kept in
// docs/smash; see mewtwo-smash.js, which cuts its poses) into an atlas for engine patches 24-basic-attacks and
// 54-mewtwo-moves:
//   shadowBall   its ball (Mewtwo's: ball, Shadow Mewtwo's: dark)
//   spark        the dark psychic spark at its hand: small, dying down, and with its sparks scattered (Zen Headbutt, basic attacks)
//   burst        the big one where its power strikes, four frames dying down
//   pulse        a psychic ring opening and breaking up (Psychic, Expanding Force)
//   star         flashes: four-pointed, eight-pointed
//   blade        Psycho Cut: the two daggers of light, pointing down to the left and to the right, and the crescents they cut
//   whirl        Psywave: the whirlwind round Mewtwo rising, blowing, dying down (light: Mewtwo's; dark: Shadow Mewtwo's), and the one
//                that breaks out where it strikes (gust)
//   pillar       Psystrike: a pillar of light with its swirl, opening and closing
//   aura         round Mewtwo's body: pink (Calm Mind) and electric (Shock Wave, basic attacks)
//   fire, ice    Fire Punch's stream of fire from the fist, Ice Punch's arc of cold
//   storm, bolt  Thunder: the cloud growing, the strikes, the cloud breaking up; Thunder Punch's bolt
//   shield       Light Screen (hexagons), and in other colours Reflect (gold) and Barrier (violet)
//   orb          electric: the ball over its hand (Psyshock); light: the balls of light (Future Sight)
//   swirl        Drain Punch: the life drawn out of the foe
//   fists        Dynamic Punch
//   blink        Teleport and its dodge: its outline closing to a point of light
// Left out: the rows' older versions ("old", "broken").
//
//   public/assets/fx/mewtwo-smash.png and public/assets/fx/mewtwo-smash.json
//
// Run from the repository root: node tools/sprites/mewtwo-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, onGround, writeAtlas } = require('./smash-fx');
const { SHEETS } = require('./mewtwo-smash-sheets');

/** A part cut out of `sheet`: its pieces, [region, pivot] each. `only`: the effect's colours, where a body is drawn with it, and `fill`,
 *  the one that takes the body's place in the `filled` frames, where the effect is all round it; `skip`: colours that are not the
 *  effect's; `recolour`: a colour of the sheet, to the one it is drawn in; `rim`: the colours of its outermost pixels, inwards. */
const cut = (sheet, pieces, more) => ({ sheet, pieces, ...more });
/** Pieces of one kind: `pivot` the same function for all, or a list of pivots. */
const each = (boxes, pivot) => boxes.map((box, i) => [box, Array.isArray(pivot) ? pivot[i] : pivot]);

const DARK = ['24,2,77', '44,6,46', '60,7,137', '106,78,93', '229,148,251', '230,227,244'];
const PINK = ['255,215,255', '255,166,255', '240,109,248'];
// Psycho Cut's blades are plain gold and cyan on the sheets: in the anime they are white, edged with magenta and violet
const CUT_PINK = ['240,109,248', '255,166,255', '255,215,255'];
const CUT_VIOLET = ['122,44,214', '186,110,255', '226,204,255'];
const ELECTRIC = ['0,255,255', '0,228,237', '0,138,182', '104,237,237', '47,209,228'];
const BLUE = ['41,97,199', '53,62,168', '65,170,226'];
const VIOLET = ['144,42,243', '24,2,77', '56,4,108'];
const GROUND_LINE = ['176,176,176'];
// its ball is blue on the sheet, though it bursts in violet: a Shadow Ball is violet and black, with white sparks in it, as in the anime
const BALL_VIOLET = { '0,0,74': '24,2,77', '0,0,117': '50,10,104', '0,0,255': '122,44,214', '0,117,255': '186,110,255', '255,0,117': '229,148,251' };
// the pillar's glow is orange on the sheet: Psystrike's is psychic, violet, as its swirl
const PSYCHIC_GLOW = { '252,136,13': '233,160,255', '198,97,15': '164,82,226', '130,64,15': '104,42,168' };
// the life it draws out is blue: Drain Punch's is green, as every drain's
const LIFE_GREEN = { '34,33,122': '18,104,62', '39,82,172': '44,186,98', '32,121,194': '142,242,158' };
// its outline as it blinks away, Mewtwo's grey there, glows
const BLINK_GLOW = { '180,172,197': '233,207,232' };
// its shield is blue: Reflect's is gold, as the engine draws the lasting one, and Barrier's violet, as in the films
const SHIELD_GOLD = { '102,169,255': '255,206,96', '187,216,255': '255,238,186', '0,110,255': '240,150,0', '0,68,158': '158,92,0' };
const SHIELD_VIOLET = { '102,169,255': '188,132,255', '187,216,255': '226,204,255', '0,110,255': '140,58,236', '0,68,158': '84,28,158' };
const SHIELD = [[2684, 2932, 35, 39], [2727, 2932, 36, 39], [2771, 2932, 38, 39], [2819, 2931, 39, 41], [2869, 2930, 41, 43], [2920, 2929, 42, 45]];

/** The storm's frames stand in a row on one ground line, y 1566: [x, width]. */
const storm = (spans) => spans.map(([x, w]) => [[x, 1382, w, 184], [x + w / 2, 1566]]);

const PIECES = {
  shadowBall: {
    ball: cut('normal', each([[652, 1521, 27, 27], [687, 1520, 28, 27], [723, 1519, 27, 28], [757, 1519, 28, 27]], middle), { recolour: BALL_VIOLET }),
    dark: cut('shadow', each([[629, 1532, 36, 36], [667, 1531, 36, 36], [705, 1532, 36, 36], [743, 1530, 36, 36]], middle)),
  },
  spark: {
    small: cut('shadow', each([[187, 377, 65, 51], [267, 377, 65, 51]], middle), { only: DARK }),
    // the sparks fly off the arm behind it: held at the middle of the ball at its end
    scattered: cut('shadow', [[[574, 378, 74, 50], [639.5, 396]]], { only: DARK }),
  },
  burst: {
    dark: cut('shadow', each([[2575, 2521, 72, 68], [2655, 2519, 69, 67], [2732, 2520, 61, 63], [2803, 2521, 58, 52]], middle), { only: DARK }),
  },
  pulse: {
    ring: cut('shadow', each([[1008, 494, 28, 28], [1052, 482, 52, 52], [1121, 484, 48, 48], [1188, 482, 51, 52], [1260, 480, 55, 56], [1338, 477, 60, 62]], middle)),
  },
  star: {
    four: cut('addons', each([[1047, 351, 27, 28], [1082, 352, 25, 27]], middle)),
    eight: cut('shadow', each([[2618, 1592, 11, 11], [2653, 1574, 76, 51], [2792, 1590, 15, 15]], middle), { only: ['244,243,251', '194,193,208', '136,134,164'] }),
  },
  blade: {
    // held at the middle of the hilt
    pink: cut('shadow', [[[395, 1174, 74, 51], [409.5, 1200]]], { only: ['234,200,81'], recolour: { '234,200,81': '255,255,255' }, rim: CUT_PINK.slice(0, 1) }),
    violet: cut('shadow', [[[395, 1174, 74, 51], [453.5, 1200]]], { only: ['40,215,215'], recolour: { '40,215,215': '255,255,255' }, rim: CUT_VIOLET.slice(0, 1) }),
    // a crescent, bulging right (pink) and left (violet)
    pinkArc: cut('addons', each([[882, 512, 40, 55]], middle), { only: ['253,244,223'], recolour: { '253,244,223': '255,255,255' }, rim: CUT_PINK }),
    violetArc: cut('addons', each([[934, 512, 41, 55]], middle), { only: ['177,241,240'], recolour: { '177,241,240': '255,255,255' }, rim: CUT_VIOLET }),
  },
  whirl: {
    light: cut('addons', each([[1126, 376, 48, 23], [1187, 353, 63, 46], [1264, 328, 62, 71], [1341, 321, 62, 78], [1418, 295, 62, 104], [1497, 294, 62, 62]], [1141, 1218, 1295, 1372, 1449, 1528].map((x) => [x, 399]))),
    dark: cut('shadow', each([[1128, 990, 48, 23], [1189, 967, 63, 46], [1266, 942, 62, 71], [1343, 935, 62, 78], [1420, 909, 62, 104], [1499, 908, 62, 62]], [1143, 1220, 1297, 1374, 1451, 1530].map((x) => [x, 1013]))),
    gust: cut('shadow', each([[1131, 1088, 37, 17], [1179, 1040, 51, 65], [1244, 1033, 53, 72], [1311, 1029, 57, 76], [1382, 1027, 57, 78], [1458, 1025, 58, 80]], ([x, , w]) => [x + w / 2, 1105])),
  },
  pillar: {
    light: cut('shadow', each([[624, 1587, 24, 107], [719, 1587, 49, 107], [817, 1587, 63, 107], [923, 1587, 62, 107], [1029, 1587, 62, 107], [1143, 1587, 49, 107], [1266, 1587, 13, 107]], onGround), { recolour: PSYCHIC_GLOW }),
  },
  aura: {
    pink: cut('shadow', each([[83, 1057, 55, 58], [150, 1043, 63, 72], [225, 1048, 65, 67], [300, 1046, 77, 69], [382, 1046, 91, 69]], ([x, , w]) => [x + w / 2, 1115]), { only: PINK, fill: '255,215,255', filled: [1, 2, 3] }),
    electric: cut('shadow', each([[1040, 1878, 53, 56], [1120, 1874, 57, 64], [1203, 1874, 58, 68], [1368, 1874, 58, 64], [1449, 1875, 65, 61], [1531, 1876, 64, 61]], middle), { only: ELECTRIC }),
  },
  // from the fist, at its left end
  fire: {
    stream: cut('shadow', each([[421, 2354, 52, 38], [484, 2364, 51, 30], [539, 2363, 61, 33], [605, 2366, 59, 30], [669, 2360, 53, 36], [729, 2361, 47, 35]], [[421, 2370], [484, 2374], [539, 2376], [605, 2377], [669, 2375], [729, 2372]])),
  },
  // it sweeps up from the feet in front of the body: held where the body stands
  ice: {
    arc: cut('shadow', each([[132, 2515, 49, 61], [190, 2482, 77, 93], [271, 2477, 64, 96], [368, 2472, 33, 34], [436, 2473, 31, 32]], [[157, 2576], [219, 2575], [295, 2575], [359, 2575], [427, 2575]]), { only: BLUE }),
  },
  storm: {
    cloud: cut('shadow', storm([[2045, 22], [2073, 24], [2103, 25], [2134, 25], [2164, 27], [2198, 30], [2233, 32], [2273, 34]]), { skip: GROUND_LINE }),
    strike: cut('shadow', storm([[2322, 36], [2378, 48], [2443, 57]]), { skip: GROUND_LINE }),
    breakUp: cut('shadow', storm([[2511, 61], [2588, 66], [2673, 69], [2773, 71], [2872, 72]]), { skip: GROUND_LINE }),
  },
  bolt: {
    ground: cut('shadow', [0, 40, 80, 120].map((dx) => [[1826 + dx, 1489, 40, 78], [1843 + dx, 1566]]), { skip: GROUND_LINE }),
  },
  shield: {
    hexagons: cut('shadow', each(SHIELD, middle)),
    gold: cut('shadow', each(SHIELD, middle), { recolour: SHIELD_GOLD }),
    violet: cut('shadow', each(SHIELD, middle), { recolour: SHIELD_VIOLET }),
  },
  orb: {
    electric: cut('shadow', each([[2062, 1855, 68, 72], [2137, 1853, 72, 74], [2213, 1853, 73, 74], [2290, 1853, 72, 74], [2366, 1854, 69, 73], [2442, 1851, 71, 76], [2517, 1852, 73, 75], [2627, 1860, 22, 11]], middle), { only: VIOLET }),
    light: cut('shadow', each([[2739, 1255, 24, 24], [2768, 1253, 28, 28], [2801, 1252, 30, 30], [2836, 1251, 32, 32], [2873, 1252, 30, 30], [2908, 1251, 32, 32]], middle)),
  },
  // held at the hand, its left end; and the fists' too
  swirl: { life: cut('shadow', each([[2690, 1315, 15, 48], [2710, 1315, 53, 48], [2790, 1315, 71, 48], [2879, 1315, 74, 48]], ([x]) => [x, 1339]), { recolour: LIFE_GREEN }) },
  fists: { barrage: cut('shadow', each([[1270, 369, 82, 56], [1362, 369, 84, 56], [1454, 369, 87, 56], [1551, 369, 85, 56]], ([x]) => [x, 394])) },
  // the ground under the middle of its body
  blink: { outline: cut('normal', each([[772, 1912, 42, 56], [828, 1911, 35, 56], [882, 1920, 21, 47], [927, 1937, 16, 9]], [[802, 1968], [855, 1968], [896, 1968], [935, 1968]]), { recolour: BLINK_GLOW }) },
};

const byComma = (colour) => colour.split(',').map(Number);

/** The effect's colour at a pixel of its sheet, or nothing, in frame `i` of a part. */
function pixelOf({ sheet, pieces, only, fill, filled = [], skip = [], recolour = {}, rim = [] }, i) {
  const { img, background } = SHEETS[sheet], [x0, , w] = pieces[i][0];
  const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
  const isIts = (x, y) => (only ? only.includes(at(x, y)) : !background.includes(at(x, y)) && !skip.includes(at(x, y)));
  const hasIn = (from, to, y) => {
    for (let x = from; x < to; x++) if (isIts(x, y)) return true;
    return false;
  };
  const isInside = (x, y) => hasIn(x0, x, y) && hasIn(x + 1, x0 + w, y);
  /** The first of the rim's colours whose distance to the effect's edge, up, down or sideways, is the pixel's. */
  const rimAt = (x, y) => rim.find((_, n) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => !isIts(x + dx * (n + 1), y + dy * (n + 1))));
  return (x, y) => {
    if (isIts(x, y)) return byComma(rimAt(x, y) || recolour[at(x, y)] || at(x, y));
    // a row whose edge the body covers is inside where the rows above and below it are
    const isBody = filled.includes(i) && !background.includes(at(x, y)) && (isInside(x, y) || (isInside(x, y - 1) && isInside(x, y + 1)));
    return isBody ? byComma(fill) : null;
  };
}

const cuts = Object.entries(PIECES).flatMap(([effect, parts]) =>
  Object.entries(parts).flatMap(([part, how]) => how.pieces.map((piece, i) => ({ effect, part, ...cutPiece(piece, pixelOf(how, i)) }))),
);
writeAtlas('mewtwo-smash', cuts);
