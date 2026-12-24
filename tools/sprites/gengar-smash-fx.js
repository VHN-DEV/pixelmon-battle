// Cuts the effects of Gengar's own looks of moves out of XxAlexsmashxX's sheet "Gengar" (kept in docs/smash; see gengar-smash.js, which cuts
// its poses) into an atlas for engine patch 66-gengar-moves, in the colours the anime gives them where the sheet's glaring magenta and
// lime are not theirs:
//   orb      the small ones with a tail, going right, held at their head (basic attacks)
//   portal   the hole its fist goes into and comes out of, turning; punch: the fist of shadow coming out of it, to the right, held at the
//            hole (Shadow Punch)
//   wave     the rings out of its eyes, seen from the side, the smallest first (Hypnosis)
//   wisp     ghost fire (Will-O-Wisp)
//   curse    its face, breaking out of a hole, growing and fading to a line (Hex)
//   likeness its face rising out of the ground, and falling to pieces (Scary Face), held on the ground
//   ray      the orbs flung round it, from small to large and back (Confuse Ray)
//   slime    the slime it whirls round itself, held at the middle of its body, a piece a frame of the pose SlimeSpin (Sludge Wave and others)
//   star     the light that breaks out under it as it drops, held on the ground (StarDrop)
//   spikes   the shadow bursting out of it, held at the middle of its body (Phantom Force)
//   petals   the shadow blowing up under it, held on the ground (Phantom Force)
//   vanish   the rings it leaves where it shrinks to nothing (Sucker Punch, Phantom Force)
//   glint    the light in its eyes
// Left out: the ball of shadow (Gengar's Shadow Ball stays the engine's); the puddle of shadow, a line seen from the side (it is drawn on
// our ground as an oval); the plain disc of the Final Smash; its opponents, icons and large pictures.
//
//   public/assets/fx/gengar-smash.png and public/assets/fx/gengar-smash.json
//
// Run from the repository root: node tools/sprites/gengar-smash-fx.js   (it writes both again each time)
const { cutPiece, middle, writeAtlas } = require('./smash-fx');
const { smashSheet } = require('./smash-poses');

const img = smashSheet('gengar_sprite_sheet_credits_desc_roa_by_xxalexsmashxx_dfsvhz1.png');
const at = (x, y) => img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 3).join();

// The sheet's colours of effects, light to dark, each to what it is drawn in; the lime ones are sparks and arcs
const tinted = (white, light, bright, mid, dark, deep, spark = light) => ({ '255,255,255': white, '248,136,248': light, '255,0,255': bright, '176,24,176': mid, '128,0,104': dark, '46,49,146': deep, '224,248,0': spark, '160,216,0': spark, '64,184,0': bright }); // prettier-ignore
const SHADOW = tinted('244,232,255', '206,170,255', '148,88,244', '92,42,184', '52,18,108', '26,10,56', '224,206,255');
const BURST = { ...SHADOW, '255,255,255': undefined }; // (round its own body, whose teeth are white)
const FIST = { ...SHADOW, '224,248,0': '46,16,98', '160,216,0': '96,46,190', '64,184,0': '170,118,255' }; // dark, its light at its edge
const EYES = { ...SHADOW, '238,45,50': '92,42,184', '255,127,39': '148,88,244', '108,21,71': '52,18,108', '0,0,0': '26,10,56' }; // (the small orbs: orange on the sheet)
const GHOST_FIRE = { '248,136,248': '255,226,255', '255,0,255': '255,128,246', '176,24,176': '222,58,226', '128,0,104': '150,30,176' };
const FACE = tinted('255,240,255', '255,178,255', '214,74,244', '142,40,206', '82,20,140', '44,18,104', '255,226,255');
const FRIGHT = tinted('255,240,230', '255,150,132', '244,46,54', '176,20,40', '104,8,26', '60,6,20', '255,96,70');
const RAY = tinted('255,255,255', '255,206,255', '255,110,232', '204,54,200', '134,24,150', '70,20,110');
const POISON = { ...tinted('', '232,156,255', '184,72,224', '132,34,172', '78,14,112', '46,8,70', '246,218,255'), '255,255,255': undefined };
const HYPNO = Object.fromEntries(['211,79,139', '224,90,211', '147,149,236'].map((colour) => [colour, colour]));
const EYE_LIGHT = { '238,45,50': '255,60,60', '255,127,39': '255,214,180' };

/** Pieces of one kind, [region, pivot] each, in `colours`. */
const each = (boxes, pivot, colours) => ({ pieces: boxes.map((box) => [box, typeof pivot === 'function' ? pivot(box) : pivot]), colours });
/** Pieces in regions that have the place they are held at with them: [x, y, w, h, pivot x, pivot y]. */
const held = (boxes, colours) => ({ pieces: boxes.map(([x, y, w, h, ...pivot]) => [[x, y, w, h], pivot]), colours });
const BODY = new Set(['90,68,157', '61,45,134', '0,0,0', '238,45,50', '255,127,39', '184,198,226']);
/** The middle of its body in a region, which the slime whirls round. */
function body([x, y, w, h]) {
  let sum = 0, sumX = 0, sumY = 0;
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) if (BODY.has(at(xx, yy))) [sum, sumX, sumY] = [sum + 1, sumX + xx + 0.5, sumY + yy + 0.5];
  return [sumX / sum, sumY / sum];
}

const PIECES = {
  orb: { flying: held([[1081, 1168, 30, 20, 1105, 1180], [1129, 1168, 32, 20, 1155, 1180], [1184, 1168, 28, 20, 1205, 1180], [1231, 1168, 32, 20, 1255, 1180]], EYES) },
  portal: { open: held([[570, 890, 32, 44, 585, 912], [605, 890, 27, 44, 617.5, 912], [636, 888, 26, 46, 649, 912], [672, 886, 22, 46, 682, 912], [704, 890, 37, 44, 723, 912]], SHADOW) },
  punch: { out: held([[753, 886, 74, 52, 774, 911], [831, 886, 76, 52, 851, 911], [914, 886, 82, 52, 933, 911], [1000, 886, 88, 52, 1019, 911]], FIST) },
  wave: { ring: each([[173, 1612, 6, 20], [182, 1608, 8, 28], [193, 1603, 9, 38]], middle, HYPNO) },
  wisp: { fire: each([[954, 1277, 13, 19], [1017, 1276, 13, 16], [1018, 1310, 12, 18], [1007, 1292, 12, 18], [1043, 1310, 13, 18]], ([x, y, w, h]) => [x + w / 2, y + h - 4], GHOST_FIRE) },
  curse: { face: held([[1664, 1206, 36, 37, 1682, 1224], [1708, 1190, 58, 66, 1735.5, 1224], [1768, 1190, 58, 66, 1798, 1224], [1838, 1190, 62, 66, 1869, 1224], [1906, 1190, 68, 66, 1940, 1222], [1976, 1188, 72, 68, 2012, 1220], [2054, 1186, 60, 68, 2083.5, 1219], [2116, 1183, 64, 72, 2149, 1219], [2189, 1181, 66, 74, 2222, 1218]], FACE) },
  likeness: { rising: held([[1946, 1038, 52, 67, 1972, 1104], [2002, 1038, 58, 67, 2031, 1104], [2062, 1038, 61, 67, 2092, 1104], [2125, 1038, 58, 67, 2153, 1104], [2195, 1038, 50, 67, 2219, 1104]], FRIGHT) },
  ray: { orb: each([[2068, 1003, 7, 7], [2081, 999, 15, 15], [2101, 997, 20, 19], [2128, 999, 15, 15], [2146, 1003, 7, 7]], middle, RAY) },
  // (one for each frame of SlimeSpin from the fifth on: gengar-smash.js, TWIST)
  slime: { whirl: each([[189, 1364, 48, 33], [243, 1361, 58, 47], [306, 1345, 63, 62], [373, 1343, 73, 64], [447, 1343, 78, 64], [528, 1343, 74, 66], [619, 1343, 64, 64], [683, 1343, 74, 64], [759, 1343, 78, 65]], body, POISON) },
  star: { burst: held([[203, 688, 84, 40, 245, 728], [290, 688, 95, 40, 336.5, 728], [388, 688, 100, 40, 437.5, 728], [493, 688, 105, 40, 545.5, 728]], SHADOW) },
  spikes: { burst: held([[1857, 1345, 87, 73, 1899.5, 1381], [1944, 1345, 98, 73, 1993, 1381], [2043, 1345, 112, 77, 2097.5, 1381]], BURST) },
  petals: { burst: held([[885, 2130, 58, 67, 914.5, 2197], [945, 2130, 73, 67, 981, 2197], [1019, 2118, 95, 79, 1066, 2197], [1118, 2110, 134, 87, 1185, 2197]], BURST) },
  vanish: { ring: held([[214, 1294, 30, 24, 229, 1306], [247, 1294, 43, 24, 269, 1306], [291, 1294, 48, 24, 315, 1306], [340, 1294, 55, 24, 363, 1306]], SHADOW) },
  glint: { eye: each([[466, 2099, 6, 10], [476, 2095, 10, 18], [490, 2091, 18, 26], [516, 2093, 14, 22]], middle, EYE_LIGHT) },
}; // prettier-ignore

const cuts = Object.entries(PIECES).flatMap(([effect, parts]) =>
  Object.entries(parts).flatMap(([part, { pieces, colours }]) => pieces.map((piece) => ({ effect, part, ...cutPiece(piece, (x, y) => colours[at(x, y)]?.split(',').map(Number)) }))),
);
writeAtlas('gengar-smash', cuts);
