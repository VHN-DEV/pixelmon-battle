// Cuts the effects of Absol's own looks of moves out of XxAlexsmashxX's sheet "Absol" (kept in docs/smash; see absol-smash.js, which cuts
// its poses) into an atlas for engine patch 86-absol-moves, in the colours the anime gives them where the sheet's are not theirs:
//   claws     the marks of its claws: a stroke down (down), a hook (hook), a stroke up from below (up), each fading (Slash, basic attacks)
//   blade     the crescent its horn throws (air: Air Slash); the great dark one it cuts with (dark: Throat Chop)
//   dash      the light behind it as it leaps far, held at its paws (trail: Aerial Ace)
//   mind      the shell of light round its head as it rushes, held at its tip (shell), and that shell breaking (breaking: Zen Headbutt)
//   dark      black streaks where it vanishes (streak), and the disc its blow leaves (disc: Feint Attack)
//   sight     the eye that opens (eye: Future Sight)
//   frost     gusts of icy wind, blowing to the right (gust), and the ice they leave, held on the ground (crystal: Icy Wind)
//   stone     slabs breaking out of the ground, leaning to the right, as brown stone (slab) and full of blue light (lit: Stone Edge), and
//             one that stands upright (column)
//   blow      the white shock round its horn (shock), the violet ring round its body (ring), the spark at its horn's tip (spark)
// Left out: see docs/battle/nang-cap-pokemon.md, chapter 8.
//
//   public/assets/fx/absol-smash.png and public/assets/fx/absol-smash.json
//
// Run from the repository root: node tools/sprites/absol-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, onGround, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

const img = smashSheet('absol_sprite_sheet_credits_desc_by_xxalexsmashxx_dllcn6u.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();

// The colours of each effect on the sheet, each to what it is drawn in: whatever has another colour there is not the effect's.
const same = (...colours) => Object.fromEntries(colours.map((colour) => [colour, colour]));
const CLAWS = { '83,207,209': '196,216,250', '110,198,223': '214,230,255', '107,221,223': '214,230,255', '159,227,246': '255,255,255', '255,255,255': '255,255,255' }; // (cyan)
const AIR = { '229,226,253': '244,252,255', '224,0,219': '160,218,250', '152,0,125': '84,160,224' }; // (Psycho Cut's, magenta)
const NIGHT = { '42,22,106': '26,10,48', '46,34,142': '52,22,92', '48,41,169': '84,40,142', '56,48,212': '150,92,220' }; // (blue)
const LIGHT = same('69,200,243', '2,154,244', '1,106,141', '186,248,248', '248,248,248', '232,255,255', '136,193,198');
const TEAL = { '54,118,139': '2,154,244', '60,170,179': '69,200,243', '39,90,105': '1,106,141', '33,68,86': '1,106,141' };
const DISC = { '0,17,240': '58,26,104', '0,1,70': '16,6,34', '0,0,126': '34,14,66', '160,226,253': '168,120,232', '223,255,254': '240,222,255', '110,155,243': '110,66,176' }; // (blue)
const EYE = same('44,31,52', '69,43,81', '30,22,33', '28,26,38', '104,72,64', '171,115,46', '226,162,53', '136,96,72', '168,128,88', '184,8,128', '152,24,112', '224,56,184', '232,112,216');
const ICE = same('107,206,239', '181,239,255', '223,255,255', '247,255,255');
const STONE = same('0,0,0', '63,45,34', '102,81,67', '140,119,106');
const LIT = { '0,0,0': '16,52,132', '63,45,34': '40,112,212', '102,81,67': '110,192,250', '140,119,106': '206,240,255' };
const SHOCK = same('206,202,227', '248,247,251');
const VIOLET = same('166,4,227'), MAGENTA = same('224,0,219'), BLACK = same('19,21,40', '39,43,71'); // prettier-ignore

/** Pieces of one kind, [region, pivot] each, in `colours`. */
const each = (boxes, pivot, colours) => ({ pieces: boxes.map((box) => [box, pivot]), colours });
/** Pieces in regions that have the place they are held at with them: [x, y, w, h, pivot x, pivot y]. */
const held = (boxes, colours) => ({ pieces: boxes.map(([x, y, w, h, ...pivot]) => [[x, y, w, h], pivot]), colours });
const SLABS = [[2056, 2082, 31, 15], [2095, 2075, 38, 22], [2141, 2046, 62, 51], [2210, 2046, 69, 51], [2286, 2045, 69, 52], [2366, 2048, 59, 49], [2432, 2059, 51, 38], [2490, 2075, 38, 22], [2538, 2082, 31, 15], [2581, 2090, 26, 7]]; // prettier-ignore
/** Held in the middle of their foot: they lean, and stones fly off them. */
const FEET = [2071.5, 2112, 2160, 2229, 2305, 2385, 2451, 2507, 2553.5, 2594];

const PIECES = {
  claws: {
    down: each([[2121, 985, 40, 46], [2181, 985, 40, 46], [2250, 985, 30, 46]], middle, CLAWS),
    hook: each([[2126, 1051, 29, 33], [2166, 1050, 23, 30], [2199, 1050, 22, 12]], middle, CLAWS),
    up: each([[2126, 1098, 45, 31], [2189, 1098, 44, 32], [2254, 1102, 40, 30]], middle, CLAWS),
  },
  blade: {
    air: each([[2497, 1154, 47, 63], [2552, 1154, 47, 63]], middle, AIR),
    dark: each([[1464, 2407, 64, 144]], middle, NIGHT),
  },
  dash: { trail: held([[1952, 1493, 81, 39, 2033, 1512]], LIGHT) },
  mind: {
    shell: held([[162, 1590, 60, 47, 222, 1613], [231, 1592, 56, 43, 287, 1613], [301, 1589, 53, 49, 354, 1613], [365, 1592, 54, 43, 419, 1613]], { ...LIGHT, ...TEAL }),
    breaking: held([[436, 1583, 27, 58, 460, 1612], [474, 1588, 31, 48, 504, 1612], [512, 1585, 35, 54, 544, 1612], [554, 1584, 35, 56, 586, 1612]], LIGHT),
  },
  dark: {
    streak: each([[386, 2487, 125, 22], [525, 2455, 103, 65]], middle, BLACK),
    disc: each([[641, 2473, 27, 27], [678, 2460, 53, 53], [734, 2459, 55, 55], [792, 2458, 57, 57], [854, 2462, 49, 49], [918, 2470, 27, 27]], middle, DISC),
  },
  sight: { eye: held([[89, 2088, 28, 11, 103, 2085], [121, 2087, 28, 13, 135, 2085], [154, 2078, 30, 22, 169, 2085], [190, 2070, 30, 30, 205, 2085], [226, 2069, 36, 32, 244, 2085]], EYE) },
  frost: {
    gust: each([[2338, 1674, 15, 35], [2358, 1669, 53, 48], [2438, 1670, 71, 47], [2527, 1669, 74, 48]], middle, ICE),
    crystal: each([[2621, 1668, 53, 48]], onGround, ICE),
  },
  stone: {
    slab: held(SLABS.map((box, n) => [...box, FEET[n], 2097]), STONE),
    lit: held(SLABS.map((box, n) => [...box, FEET[n], 2097]), LIT),
    column: held([[386, 962, 31, 14, 401.5, 976], [428, 955, 35, 21, 445.5, 976], [472, 928, 48, 48, 496, 976], [533, 928, 50, 48, 558, 976], [597, 926, 47, 50, 621, 976], [659, 930, 41, 46, 680, 976], [712, 940, 41, 36, 733, 976], [766, 955, 35, 21, 784, 976], [816, 962, 31, 14, 831.5, 976], [864, 969, 26, 7, 877, 976]], STONE),
  },
  blow: {
    shock: each([[1025, 688, 11, 21], [1049, 670, 26, 50], [1085, 665, 33, 59]], middle, SHOCK),
    ring: each([[2114, 1878, 60, 62], [2176, 1878, 56, 62], [2236, 1878, 60, 62], [2300, 1876, 64, 66], [2370, 1874, 68, 70], [2442, 1872, 72, 74], [2522, 1870, 78, 78]], middle, VIOLET),
    spark: each([[169, 1010, 28, 20], [227, 1009, 28, 17]], middle, MAGENTA),
  },
}; // prettier-ignore

const colourOf = (colours) => (x, y) => colours[at(x, y)]?.split(',').map(Number);

/** The leap's trail is drawn round Absol: where its body was, the light runs on behind it, from the trail over a gap to the trail under it. */
function filled({ px, w, h, pivot }) {
  const has = (x, y) => px[(y * w + x) * 4 + 3];
  for (let x = 0; x < w; x++) {
    const ys = Array.from({ length: h }, (_, y) => y).filter((y) => has(x, y));
    for (let y = ys[0]; y < ys.at(-1); y++) if (!has(x, y)) px.set([2, 154, 244, 255], (y * w + x) * 4);
  }
  return { px, w, h, pivot };
}

/** White claw marks are lost on a pale floor: a rim of blue one pixel wide runs round them. */
function rimmed({ px, w, h, pivot }) {
  const wide = w + 2, high = h + 2, out = new Uint8ClampedArray(wide * high * 4);
  const has = (x, y) => x >= 0 && y >= 0 && x < w && y < h && px[(y * w + x) * 4 + 3];
  for (let y = 0; y < high; y++)
    for (let x = 0; x < wide; x++) {
      const [sx, sy] = [x - 1, y - 1], i = (sy * w + sx) * 4;
      if (has(sx, sy)) out.set(px.subarray(i, i + 4), (y * wide + x) * 4);
      else if (has(sx - 1, sy) || has(sx + 1, sy) || has(sx, sy - 1) || has(sx, sy + 1)) out.set([64, 92, 160, 255], (y * wide + x) * 4);
    }
  return { px: out, w: wide, h: high, pivot: [pivot[0] + 1, pivot[1] + 1] };
}

const DRAWN_ON = { trail: filled, down: rimmed, hook: rimmed, up: rimmed };
const cuts = Object.entries(PIECES).flatMap(([effect, parts]) =>
  Object.entries(parts).flatMap(([part, { pieces, colours }]) =>
    pieces.map((piece) => {
      const cut = cutPiece(piece, colourOf(colours));
      return { effect, part, ...(DRAWN_ON[part]?.(cut) ?? cut) };
    }),
  ),
);
writeAtlas('absol-smash', cuts);
