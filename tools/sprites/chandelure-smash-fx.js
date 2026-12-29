// Cuts the effects of Chandelure's own looks of moves out of XxAlexsmashxX's sheet "Chandelure" (kept in docs/smash; see
// chandelure-smash.js, which cuts its poses) into an atlas for engine patch 63-chandelure-moves:
//   blast    the ball of Fire Blast, the star it flies as, 大, and that breaking up
//   plume    fire breaking out of the ground (Flare Blitz); spikes: tongues of it shooting up (Temper Flare)
//   wisp     a ghost fire with an eye (Will-O-Wisp)
//   ember    a ball of ghost fire in flight, and jet: what bursts out of the end of its arm (its basic attacks); arc: a swing's
//   whirl    a whirl of fire, rising (Fire Spin); wave: fire rolling over the ground (Heat Wave)
//   ring     a ring of its power opening (Night Shade, its body thrown open), and one of its heat (Heat Wave)
//   crown    the flame on its head bursting (Overheat, its basic attack upwards)
//   curls    air curling off it as it drills through it, and bow: the air bowing before it (Flame Charge, Flare Blitz)
//   mystic   a swirl of rosy fire, and it bursting (Mystical Fire)
//   shadow   the ball of Shadow Ball
//   bloom    ghostly light breaking out of the ground (Hex); soul: a small flame of it
//   beam     Hyper Beam: where it leaves, a tile that carries it on, and its end
//   halves   the swirl of two halves (Pain Split)
//   room     a desk, a chair, a table and two stacks of plates (Poltergeist)
//   glint    in its eyes (Taunt); thread: what it hangs on (Payback)
//   gone     the ring it vanishes in, and here: the flash it comes back out of (Double Team)
// The sheet draws them as large as its Chandelure: they are cut down as that is, but for those drawn larger than on it (plume, whirl, wave,
// bloom, room): the moves draw them smaller instead, so that their pixels do not show large.
//
//   public/assets/fx/chandelure-smash.png and public/assets/fx/chandelure-smash.json, and chandelure-smash-shiny.png and .json: the same
//   with the fire of the shiny, whose flames are orange
//
// Run from the repository root: node tools/sprites/chandelure-smash-fx.js   (it writes them again each time)
const { cutPiece, middle, onGround, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

const SCALE = 0.7; // (as in chandelure-smash.js)

const img = smashSheet('chandelure_sprite_sheet_credits_desc_by_xxalexsmashxx_dllcqah.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();
const BACKGROUND = at(0, 0);

// The sheet's colours to ours, where they are not the anime's; to null: left out. Its ghost fire is violet with a pale heart, as the living
// flames of its moves are (patch 34).
const FIRE = {
  '84,84,226': '106,40,196', '127,147,237': '150,74,246', '128,207,240': '190,126,255', '179,241,246': '236,214,255', '65,41,180': '84,28,164', '115,82,230': '140,66,236', '172,164,246': '214,166,255',
  '56,35,156': '84,28,164', '106,71,228': '140,66,236', '152,141,243': '190,126,255', '205,200,249': '236,214,255',
}; // prettier-ignore
/** The ball of Fire Blast is white with a rim of orange light. */
const BLAST = {
  ...FIRE, '219,216,252': '236,214,255',
  '255,170,111': '190,126,255', '255,213,183': '236,214,255', '255,142,63': '150,74,246', '255,241,231': '248,240,255', '215,123,186': '150,74,246', '255,156,86': '170,98,250', '255,198,159': '226,190,255', '255,227,207': '240,226,255', '255,95,42': '106,40,196',
}; // prettier-ignore
/** Shadow Ball in the anime: black and violet, lit from inside. */
const SHADOW = { '46,49,146': '34,16,62', '128,0,104': '66,28,122', '176,24,176': '112,52,190', '81,159,238': '150,84,226', '248,136,248': '190,130,246', '255,0,255': '170,90,240', '139,191,244': '206,160,250', '192,242,250': '232,208,255' }; // prettier-ignore
const CURLS = { '148,167,234': '170,110,246', '185,255,255': '236,214,255', '128,95,241': '120,60,220', '63,63,63': null, '0,0,0': null };
const NO_LINE = { '0,0,0': null, '1,1,1': null };
/** The violet of its fire to the orange of the shiny's: the bands of patch 33's fire, and between them. */
const SHINY = {
  '84,28,164': '206,48,12', '106,40,196': '226,62,14', '120,60,220': '236,80,18', '140,66,236': '248,102,20', '150,74,246': '255,118,24', '170,98,250': '255,150,36', '170,110,246': '255,156,38', '176,104,250': '255,156,38',
  '190,126,255': '255,184,48', '214,166,255': '255,214,98', '226,190,255': '255,234,138', '236,214,255': '255,242,180', '240,226,255': '255,248,206', '248,240,255': '255,253,232',
  '182,90,211': '255,150,36', '238,186,248': '255,226,120', '249,242,249': '255,253,232', // (the beam's)
}; // prettier-ignore
/** The pieces that are its fire; the rest is of the night, and the shiny's too. */
const BURNS = ['blast', 'plume', 'spikes', 'wisp', 'ember', 'jet', 'arc', 'side', 'round', 'whirl', 'wave', 'ring.heat', 'crown', 'curls', 'bow', 'beam'];

/** Held at the middle of its left or of its right edge. */
const leftEnd = ([x, y, , h]) => [x, y + h / 2];
const rightEnd = ([x, y, w, h]) => [x + w, y + h / 2];
const cut = (boxes, pivot, how = {}) => ({ boxes, pivot, ...how });
/** On the line the sheet's beam lies on, at x. */
const onBeam = (x) => () => [x, 3392];

const RING = cut([[249, 481, 58, 60], [313, 481, 58, 58], [381, 481, 58, 60], [449, 478, 60, 66], [522, 478, 62, 68], [602, 476, 65, 72], [681, 474, 71, 75]], middle, { only: ['99,41,147', '145,73,203'], recolour: { '99,41,147': '106,40,196', '145,73,203': '176,104,250' } }); // prettier-ignore

const PIECES = {
  blast: {
    ball: cut([[960, 632, 45, 50], [1030, 630, 47, 52]], middle, { recolour: BLAST }),
    star: cut([[1085, 628, 57, 58], [1155, 627, 57, 57], [1225, 630, 57, 55]], middle, { recolour: BLAST }),
    breaking: cut([[1298, 631, 44, 53], [1364, 631, 47, 60], [1436, 628, 50, 62], [1506, 628, 48, 62]], middle, { recolour: BLAST }),
  },
  plume: { fire: cut([[356, 608, 99, 77], [459, 590, 90, 96], [555, 578, 85, 109], [648, 580, 71, 107], [730, 587, 52, 92]], onGround, { recolour: FIRE, scale: 1 }) },
  spikes: { up: cut([[2285, 2035, 30, 56], [2347, 2031, 32, 60], [2415, 2027, 31, 63], [2480, 2025, 34, 65], [2549, 2028, 32, 61]], onGround, { only: Object.keys(FIRE).slice(0, 4), recolour: FIRE }) },
  ember: { ball: cut([[628, 1742, 31, 14], [668, 1742, 31, 14], [708, 1742, 32, 13], [745, 1741, 34, 15], [787, 1741, 32, 15]], middle, { recolour: FIRE }) },
  // (held at the eye)
  wisp: { eyed: cut([[628, 1772, 28, 16], [660, 1771, 28, 17], [692, 1771, 28, 17], [724, 1771, 28, 17], [757, 1771, 27, 17], [788, 1772, 28, 16]], ([x, , w]) => [x + w - 5, 1780], { recolour: { ...FIRE, '138,111,234': '170,98,250', '219,216,252': '236,214,255' } }) },
  jet: { tip: cut([[1936, 2140, 16, 40], [2029, 2140, 26, 40], [2137, 2140, 34, 40], [2252, 2140, 34, 40]], leftEnd, { only: Object.keys(FIRE).slice(0, 4), recolour: FIRE }) },
  arc: { swing: cut([[2378, 2384, 22, 36], [2446, 2392, 30, 40], [2515, 2394, 35, 39], [2591, 2402, 34, 31]], middle, { only: ['127,147,237', '128,207,240'], recolour: FIRE }) },
  side: { fire: cut([[2191, 2883, 36, 34], [2250, 2881, 32, 47], [2309, 2879, 36, 51], [2369, 2879, 35, 51], [2428, 2877, 36, 54]], middle, { recolour: FIRE }) },
  round: { fire: cut([[2185, 2963, 42, 35], [2236, 2960, 45, 40], [2288, 2960, 47, 42], [2344, 2959, 45, 44], [2398, 2959, 44, 44]], middle, { recolour: FIRE }) },
  whirl: { fire: cut([[304, 2644, 48, 23], [365, 2621, 63, 46], [442, 2596, 62, 71], [519, 2589, 62, 78], [596, 2563, 62, 104], [675, 2562, 62, 62]], onGround, { recolour: FIRE, scale: 1 }) },
  wave: { ground: cut([[2189, 2842, 58, 11], [2258, 2834, 76, 19], [2346, 2808, 88, 45], [2446, 2798, 96, 55]], onGround, { recolour: FIRE, scale: 1 }) },
  ring: { power: RING, heat: RING },
  crown: { fire: cut([180, 242, 304, 366, 428, 490, 552, 614, 676].map((x) => [x, 1339, 58, 39]), onGround, { recolour: FIRE }) },
  curls: { air: cut([[664, 3475, 73, 52], [764, 3467, 71, 58], [853, 3477, 74, 48]], rightEnd, { recolour: CURLS }) },
  bow: { air: cut([[686, 717, 44, 72]], rightEnd, { recolour: FIRE }) },
  mystic: { swirl: cut([[2368, 1505, 24, 24], [2398, 1505, 24, 24], [2428, 1505, 24, 24]], middle), bursting: cut([[2475, 1505, 23, 23], [2508, 1504, 29, 27], [2541, 1498, 36, 38], [2582, 1498, 38, 38]], middle) },
  shadow: { ball: cut([[2240, 2750, 25, 25], [2280, 2745, 25, 29], [2318, 2743, 33, 34], [2364, 2750, 28, 25], [2402, 2749, 28, 26], [2444, 2750, 26, 24]], middle, { recolour: SHADOW }) },
  bloom: { light: cut([[2255, 2475, 80, 47], [2341, 2475, 91, 47], [2439, 2474, 97, 48], [2544, 2474, 103, 48]], onGround, { only: ['255,0,255', '176,24,176', '128,0,104', '248,136,248', '192,242,250', '139,191,244', '81,159,238'], scale: 1 }) },
  soul: { flame: cut([[2423, 3029, 15, 19], [2487, 3026, 12, 17], [2559, 3024, 9, 17]], onGround) },
  beam: {
    start: cut([[134, 3360, 47, 64]], onBeam(158), { only: ['248,248,248', '249,242,249', '139,191,244', '182,90,211', '238,186,248', '192,242,250'], recolour: { '139,191,244': '176,104,250', '192,242,250': '226,190,255' } }),
    body: cut([[186, 3382, 21, 20]], onBeam(186)),
    end: cut([[212, 3371, 41, 42]], onBeam(236)),
  },
  halves: { swirl: cut([[354, 2703, 33, 33], [401, 2708, 26, 33], [449, 2712, 28, 32], [497, 2711, 28, 32], [545, 2712, 27, 32], [591, 2710, 29, 33], [641, 2712, 27, 32], [684, 2702, 40, 41], [732, 2702, 40, 42], [785, 2702, 35, 41]], middle) },
  room: {
    desk: cut([[760, 2010, 48, 61]], onGround, { scale: 1 }), chair: cut([[815, 2017, 35, 46]], onGround, { scale: 1 }), table: cut([[857, 2019, 48, 48]], onGround, { scale: 1 }),
    plates: cut([[910, 2008, 43, 19], [913, 2036, 40, 25]], onGround, { scale: 1 }),
  },
  glint: { eyes: cut([[174, 2966, 12, 50], [225, 2966, 20, 50], [288, 2966, 16, 50], [344, 2966, 17, 50], [408, 2979, 5, 4]], middle, { only: ['249,247,132', '202,144,65', '228,190,91'] }) },
  thread: { line: cut([[316, 1828, 5, 54]], onGround) },
  gone: { ring: cut([[252, 1936, 29, 17], [286, 1935, 39, 18], [329, 1935, 43, 18], [376, 1937, 50, 16]], middle) },
  here: { flash: cut([[462, 1935, 11, 18], [481, 1932, 17, 25], [505, 1927, 26, 37]], middle) },
}; // prettier-ignore

const cutAll = (isShiny) => Object.entries(PIECES).flatMap(([effect, parts]) =>
  Object.entries(parts).flatMap(([part, { boxes, pivot, only, recolour = {}, scale = SCALE }]) => {
    const isOrange = isShiny && (BURNS.includes(effect) || BURNS.includes(`${effect}.${part}`));
    const pixel = (x, y) => {
      const own = at(x, y), colour = own in recolour ? recolour[own] : own;
      return own !== BACKGROUND && (!only || only.includes(own)) && colour && ((isOrange && SHINY[colour]) || colour).split(',').map(Number);
    };
    return boxes.map((box) => ({ effect, part, ...cutPiece([box, pivot], pixel, scale) }));
  }),
);
writeAtlas('chandelure-smash', cutAll(false));
writeAtlas('chandelure-smash-shiny', cutAll(true));
