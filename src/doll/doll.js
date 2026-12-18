// The trainer doll: the player's own avatar, built from parts. This module holds the parts (faces, hair styles, eyes, mouths,
// tops, poses, hats, extras) as pixel-art grids on a W × W (44 × 44) canvas, the colour swatches, cleanDoll() that checks a doll,
// and paintDoll() that paints it as a 44 × 44 front picture. paintDollStrip() and dollArms() hand the doll to dollstrip.js for
// the walking strip and the arm colours. dolledit.js (the doll editor) uses most exports; app.js imports the module as a
// namespace for the walking strip. engine.bundle.js holds its own copy of this module (dollKey, paintDoll with PORTRAIT_BLUE,
// supOf, supUrl, MEGA_KEY, dollArms).
//
// A doll, as cleanDoll() returns it (DEFAULT_DOLL gives the defaults):
//   on          true when the player wears the doll (wornDoll)
//   face, eyes, mouth, hair, top, pose, hat   a part id: a key of PART.face, PART.eyes, ... (FACES, EYES, MOUTHS, HAIR, TOPS,
//               POSES, HATS); an unknown id becomes the default one
//   skin, eyeColor, hairColor, topColor, top2Color, hatColor, hat2Color   '#rrggbb' (lower case); else the default colour
//   hair2Color  '#rrggbb' for two-tone hair (the tips), or '' for none
//   eye2Color   '#rrggbb' for the eye on the right of the picture, or '' for both eyes in eyeColor
//   extras      up to MAX_EXTRAS of { id, color }: an EXTRAS id (each at most once) and a '#rrggbb' (else the extra's own colour)
// A doll may also carry sup, a SUPPORTERS id (supOf): such a trainer is shown with the supporter's own pictures (supUrl).
// cleanDoll() does not keep sup.
//
// The art grids are text, one letter per pixel (parseGrids): '.' leaves the pixel as it is and '_' clears it. The fixed letters
// (FIXED_COLORS) are k black, w white, g and G greys, n and N navy, l green, r and R reds, p pink, y yellow, o gold. The part
// palettes (makePalette) give '1234' the part's main colour ramp (highlight, colour, shadow, deep shadow), 'abcd' a second
// colour ramp and 'LSDV' the skin ramp (L the skin colour, then darker). 's' is a shadow cast on skin: it is painted as 'S',
// and only over skin. The arms of the poses use their own letters (armsPalette) and the eyes 'e', 'E' and 'B' (paintDoll).

import { stripOf, armsOf, STRIP_W, STRIP_H } from './dollstrip.js';
// the picture size (W × W pixels, CELLS of them) and the test of a '#rrggbb' colour
const W = 44,
  HEX_COLOR = /^#[0-9a-f]{6}$/,
  CELLS = W * W;
/**
 * Turns art grids into a W × W layer of letter codes (0: empty). pieces is a flat list of (left, top, rows) triples: rows is a
 * text of equal-length lines, placed with its first letter at (left, top). '.' leaves a pixel as it is, '_' clears it; pixels
 * off the canvas are dropped. Throws on a grid whose lines differ in length.
 */
function parseGrids(...pieces) {
  const layer = new Uint8Array(CELLS);
  for (let i = 0; i < pieces.length; i += 3) {
    const left = pieces[i],
      top = pieces[i + 1],
      rows = pieces[i + 2].trim().split(/\s+/);
    if (rows.some((row) => row.length !== rows[0].length))
      throw new Error(`doll: a ragged grid at ${left},${top}: ${rows.find((row) => row.length !== rows[0].length)}`);
    for (let dy = 0; dy < rows.length; dy++)
      for (let dx = 0; dx < rows[dy].length; dx++) {
        const code = rows[dy].charCodeAt(dx),
          x = left + dx,
          y = top + dy;
        // 46 is '.', 95 is '_'
        code === 46 || x < 0 || y < 0 || x >= W || y >= W || (layer[y * W + x] = code === 95 ? 0 : code);
      }
  }
  return layer;
}
// an empty layer
const EMPTY = new Uint8Array(CELLS),
  charCode = (letter) => letter.charCodeAt(0),
  hexToRgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)],
  // a colour between from and to (amount 0 to 1)
  mixRgb = (from, to, amount) => from.map((channel, index) => Math.round(channel + (to[index] - channel) * amount));
/** [r, g, b] (0-255) as [hue 0-360, saturation, value] (0-1). */
function rgbToHsv([red, green, blue]) {
  ((red /= 255), (green /= 255), (blue /= 255));
  const max = Math.max(red, green, blue),
    min = Math.min(red, green, blue),
    chroma = max - min;
  return chroma
    ? [
        60 * (max === red ? ((green - blue) / chroma + 6) % 6 : max === green ? (blue - red) / chroma + 2 : (red - green) / chroma + 4),
        chroma / max,
        max,
      ]
    : [0, 0, max];
}
/** A colour channel (clamped to 0-255) cut to 5 bits (32 levels) and spread back over 0-255, as on 15-bit colour hardware. */
const quantizeChannel = (channel) => {
  const level = Math.max(0, Math.min(255, Math.round(channel))) >> 3;
  return (level << 3) | (level >> 2);
};
/** [hue, saturation, value] as [r, g, b]; saturation and value are clamped to 0-1, each channel is cut by quantizeChannel. */
function hsvToRgb(hue, sat, value) {
  ((sat = Math.min(1, Math.max(0, sat))), (value = Math.min(1, Math.max(0, value))));
  const chroma = value * sat,
    sector = (((hue % 360) + 360) % 360) / 60,
    second = chroma * (1 - Math.abs((sector % 2) - 1)),
    base = value - chroma,
    [red, green, blue] =
      sector < 1
        ? [chroma, second, 0]
        : sector < 2
          ? [second, chroma, 0]
          : sector < 3
            ? [0, chroma, second]
            : sector < 4
              ? [0, second, chroma]
              : sector < 5
                ? [second, 0, chroma]
                : [chroma, 0, second];
  return [quantizeChannel((red + base) * 255), quantizeChannel((green + base) * 255), quantizeChannel((blue + base) * 255)];
}
/** A hue turned toward target by at most maxStep degrees, the short way round. */
const hueToward = (hue, target, maxStep) => {
    const delta = ((target - hue + 540) % 360) - 180;
    return hue + Math.sign(delta) * Math.min(Math.abs(delta), maxStep);
  },
  rampCache = new Map();
/** The 4-shade ramp of a '#rrggbb' colour (makeRamp, or makeSkinRamp when skin), cached; the cache is emptied past 400 ramps. */
function colorRamp(hex, skin = false) {
  const key = hex + (skin ? 's' : '');
  let ramp = rampCache.get(key);
  return (ramp || (rampCache.size > 400 && rampCache.clear(), rampCache.set(key, (ramp = skin ? makeSkinRamp(hex) : makeRamp(hex)))), ramp);
}
/**
 * The ramp of a hair, clothes or hat colour: [highlight, colour, shadow, deep shadow] (letters '1234'). A grey (saturation
 * under 0.1) gets a slightly blue ramp: a fixed one above value 0.8, a fixed one ending in black under 0.3, else one built on
 * its value. Otherwise
 * saturation above 0.55 is softened and value kept in 0.24-0.95; the highlight leans toward yellow, the shadows toward blue,
 * and the deep shadow of a warm hue (under 75 or over 295) toward crimson.
 */
function makeRamp(hex) {
  let [hue, sat, value] = rgbToHsv(hexToRgb(hex));
  if (sat < 0.1)
    return (
      (hue = 236),
      value > 0.8
        ? [hsvToRgb(hue, 0, 1), hsvToRgb(hue, 0.07, 0.96), hsvToRgb(hue, 0.09, 0.82), hsvToRgb(hue, 0.2, 0.62)]
        : value < 0.3
          ? [hsvToRgb(hue, 0.2, 0.42), hsvToRgb(hue, 0.24, 0.26), hsvToRgb(hue, 0.3, 0.14), [0, 0, 0]]
          : [
              hsvToRgb(hue, 0.05, Math.min(1, value + 0.2)),
              hsvToRgb(hue, 0.08, value),
              hsvToRgb(hue, 0.16, value * 0.74),
              hsvToRgb(hue, 0.26, value * 0.46),
            ]
    );
  const warm = hue < 75 || hue > 295;
  (sat > 0.55 && (sat = 0.55 + (sat - 0.55) * 0.6), (value = Math.min(0.95, Math.max(0.24, value))));
  const lightValue = value + Math.max(0.13, (1 - value) * 0.5),
    highlight = hsvToRgb(hueToward(hue, 55, 6), sat * (lightValue > 1 ? 0.55 : 0.72), Math.min(1, lightValue)),
    base = hsvToRgb(hue, sat, value),
    shadow = hsvToRgb(hueToward(hue, 262, warm ? 9 : 6), sat + (1 - sat) * 0.16, value * 0.74),
    deepShadow = hsvToRgb(hueToward(hue, warm ? 348 : 232, 26), Math.min(0.72, sat * 0.8 + 0.06), Math.max(0.16, value * 0.47));
  return [highlight, base, shadow, deepShadow];
}
/** The ramp of a skin colour (letters 'LSDV'): the colour itself, two shades, and a deep shade turned toward red. */
function makeSkinRamp(hex) {
  const [hue, sat, value] = rgbToHsv(hexToRgb(hex));
  return [
    hsvToRgb(hue, sat, value),
    hsvToRgb(hue + 2, sat + 0.18, value * (0.87 - Math.max(0, 0.7 - value) * 0.3)),
    hsvToRgb(hue - 6, sat + 0.22, value * 0.72),
    hsvToRgb(hueToward(hue, 0, 22), Math.max(0.46, sat + 0.14), Math.max(0.2, value * 0.5)),
  ];
}
// the colours of the fixed letters, the same in every palette: k black (the outline), w white, g light grey, G grey, n navy,
// N dark navy, l green, r red, R dark red, p pink, y yellow, o gold
const BLACK = [0, 0, 0],
  FIXED_COLORS = {
    k: BLACK,
    w: [238, 238, 255],
    g: [205, 205, 222],
    G: [156, 156, 189],
    n: [66, 74, 99],
    N: [41, 49, 66],
    l: [99, 154, 90],
    r: [222, 65, 65],
    R: [148, 41, 49],
    p: [255, 148, 156],
    y: [246, 205, 82],
    o: [197, 148, 41],
  },
  /**
   * A palette (an array indexed by letter code) with the fixed letters, then each [letters, colors] pair: the n-th letter gets
   * the n-th colour (for example ['1234', ramp]). Letters left out have no colour and are not painted.
   */
  makePalette = (...pairs) => {
    const palette = new Array(128);
    for (const letter in FIXED_COLORS) palette[charCode(letter)] = FIXED_COLORS[letter];
    for (const [letters, colors] of pairs) for (let i = 0; i < letters.length; i++) palette[letters.charCodeAt(i)] = colors[i];
    return palette;
  },
  // the top of the head (rows 9-20), shared by all faces: a (left, top, rows) piece for parseGrids
  HEAD_TOP = [
    12,
    9,
    `
  ......VVVVkk.....
  ....VVLLLLLLkk...
  ...VLLLLLLLLLSk..
  ..VLLLLLLLLLLSSk.
  .VLLLLLLLLLLLSSk.
  .VLLLLLLLLLLLSSk.
  .VLLLLLLLLLLLSSk.
  .VLLLLLLLLLLLSSk.
  .VLLLLLLLLLLLSSk.
  .VSSLLLLLLLLLSk..
  .VSDSLLLLLLLLSk..
  .VSSDLLLLLLLSSk..`,
  ],
  // a face layer: HEAD_TOP with the given jaw from row 21
  faceWithJaw = (jawRows) => parseGrids(...HEAD_TOP, 12, 21, jawRows),
  // the face shapes { id, name, g }: g is the head layer, painted in skin
  FACES = [
    {
      id: 'oval',
      name: 'Oval',
      g: faceWithJaw(`
  .kkVDLLLLLLLSSV..
  ...kkSLLLLLLSSk..
  .....kSLLLLSSk...
  ......kVSSSVk....`),
    },
    {
      id: 'round',
      name: 'Round',
      g: faceWithJaw(`
  .kkVDLLLLLLLSSV..
  ...kkSLLLLLLSSk..
  ....kSLLLLLLSSk..
  .....kkVSSSVkk...`),
    },
    {
      id: 'heart',
      name: 'Heart',
      g: faceWithJaw(`
  .kkVDLLLLLLLSSV..
  ...kkSLLLLLLSSk..
  .....kkSLLLSk....
  .......kkVSk.....`),
    },
    {
      id: 'square',
      name: 'Square',
      g: faceWithJaw(`
  .kkVDLLLLLLLSSV..
  ...kkSLLLLLLSSk..
  ....kSLLLLLLSSk..
  ....kkVSSSSSVkk..`),
    },
    {
      id: 'long',
      name: 'Long',
      g: faceWithJaw(`
  .kkVDLLLLLLLSSV..
  ...kkSLLLLLLSSk..
  ....kSLLLLLLSSk..
  .....kSLLLLSSk...
  ......kVSSSVk....`),
    },
    {
      id: 'full',
      name: 'Full cheeks',
      g: faceWithJaw(`
  .kkVLLLLLLLLSSSk.
  ..kkLLLLLLLLLSSk.
  ....kSLLLLLLSSkk.
  .....kkVSSSVkk...`),
    },
    {
      id: 'sharp',
      name: 'Angular',
      g: faceWithJaw(`
  .kkVDLLLLLLLSSV..
  ...kkSLLLLLSSk...
  .....kkLLLLSk....
  .......kVSSk.....`),
    },
    {
      id: 'small',
      name: 'Small',
      g: faceWithJaw(`
  .kkVDLLLLLLSSk...
  ...kkSLLLLLSSk...
  .....kSLLLSSk....
  ......kVSSVk.....`),
    },
  ],
  // the neck and the chest (rows 25-43), painted in skin before the top
  BODY = parseGrids(
    13,
    25,
    `
  ......VSSSk.......
  .....VLSSSSk......
  ...VVLLLLLSSSkk...
  ..VLLLLLLLLLSSSk..
  .VLLLLLLLLLLSSSSk.
  ....VLLLLLLLSSk...
  ....VLLLLLLLSSk...
  ....VLLLLLLLSSk...
  ....VLLLLLLSSSk...
  .....VLLLLLSSk....
  .....VLLLLLSSk....
  .....VLLLLLSSk....
  ....VLLLLLLSSSk...
  ....VLLLLLLLSSk...
  ....VLLLLLLLSSk...
  ....VLLLLLLLSSk...
  ....VLLLLLLLSSk...
  ....VLLLLLLLSSk...
  ....VLLLLLLLSSk...`,
  ),
  // pieces shared by the hair styles, with the spot (left, top) where the styles place them:
  // the crown of the head (at 9, 7)
  HAIR_CROWN = `
  ........33333k..........
  ......3322222233k.......
  .....321112222223k......
  ....32111122222223k.....
  ...3211112222222233k....
  ...3211222222222233k....
  ...32122222222222333k...`,
  // a fringe, under the crown (at 9, 14)
  FRINGE = `
  ...32222222422222333k...
  ...32222224222422333k...
  ...32224224224224333k...
  ...32224s3ss3ss3s433k...`,
  // the short sides of short styles (at 9, 18)
  SHORT_SIDES = `
  ...32..4.........3k.....
  ...33..4.........k......
  ...k3...................`,
  // side locks of tied-up styles (ponytail, twin tails, buns, braids, ...) (at 9, 18)
  SIDE_LOCKS = `
  ...3224..........43k....
  ...324............3k....
  ...k3.............k.....`,
  // the crown and swept fringe of short styles (at 9, 6)
  SHORT_TOP = `
  ............3k..........
  ........332223k.........
  .......322222223k.......
  ......32111222223k......
  .....3211112242223k.....
  ....321111222422233k....
  ....3211222224222433k...
  ...32122222242224333k...
  ...32222222422243333k...
  ...3222224ss42243333k...
  ...322224ssss424333k....
  ...32224ssssss43433k....`,
  // the mass of long hair behind the head (at 15, 18)
  LONG_BACK = `
  3333333333333
  3333333333333
  3333333333333
  3333333333333
  3333333333333
  3333333333333
  3333333333333
  3333333333333
  3333333333333
  .33333333333.
  .33333333333.`,
  // long hair falling on both sides of the face (at 9, 18)
  LONG_SIDES = `
  ..322234.........433k...
  ..322234.........433k...
  ..312234.........4233k..
  ..312234.........4233k..
  ..312234.........4233k..
  ..312234........42233k..
  ..312234.......422233k..
  ..3122234......422233k..
  ..3122234.......42233k..
  ..3222234.......42233k..
  ..3222234.......42233k..
  ..322223k........4233k..
  ...32223k........423k...
  ...3223k..........43k...
  ....323k..........3k....
  ....k3k.................`,
  // a tail on the left of the head (twin tails, side tail) (at 6, 12)
  LEFT_TAIL = `
  .....33
  ....312
  ...3122
  ..31222
  .312223
  .31222k
  .31223k
  312223k
  312423k
  312423k
  312423k
  312423k
  322423k
  32243k.
  32243k.
  3223k..
  3223k..
  .323k..
  .33k...
  ..3k...
  ..k....`,
  // a tail on the right of the head (twin tails) (at 29, 12)
  RIGHT_TAIL = `
  33.....
  223k...
  2223k..
  22223k.
  322233k
  k22233k
  k22423k
  k22423k
  k22423k
  k22423k
  k22423k
  k22423k
  k22423k
  .k2423k
  .k2433k
  ..k433k
  ..k433k
  ..k33k.
  ...k3k.
  ...k3k.
  ....k..`,
  // one ringlet of the ringlets style (at 26, 16 behind the head, at 8, 16 in front)
  RINGLET = `
  ..3333.
  .312223
  3112224
  3122243
  .32243k
  .312223
  3112224
  3122243
  .32243k
  .312223
  .311224
  .312243
  ..3243k
  ..31223
  ..31224
  ..3243k
  ...3123
  ...3243
  ...323k
  ....3k.`,
  // close-cropped hair (buzz cut, mohawk, undercut) (at 12, 8)
  BUZZ_CUT = `
  ......3333kk.....
  ....3322232233k..
  ...321232223233k.
  ..32123222322333k
  .322322232223233k
  .3223ssssssss333k
  .322s.........3k.
  .323..........3k.
  .323..........k..
  .k3..............`,
  // the hair styles { id, name, back?, front? }: back is painted behind the head, front over the face ('bald' has neither).
  // 'abcd' in hair takes the top's colour (hair ties). cutHairForHat() trims both under a hat; hairLayers() would take a hatBack or
  // hatFront instead under a hat with top, but no style has them.
  HAIR = [
    {
      id: 'short',
      name: 'Short',
      front: parseGrids(9, 6, SHORT_TOP, 9, 18, SHORT_SIDES),
    },
    {
      id: 'spiky',
      name: 'Spiky',
      front: parseGrids(
        8,
        2,
        `
  ................3k......
  ..........3k...32k......
  .....3k..323..3223k.....
  .....32k.3223.32223k....
  .....322332223322223k...
  ......322112222222223k..
  ..3k.3221111222422223k..
  ..3233211112224222233kkk
  ...32222111222422223333k
  ....3222212224222433kk..
  .3k.3222222242224333k...
  .3233222222422243333k...
  ..k32222224ss4224333k...
  ....3222224sss424333k...
  ...322224ssssss4433k....
  ...32224ssssssss43k.....
  ..3222..4.........k.....
  .32223..4...............
  .kk332..................
  ...kk3k.................`,
      ),
    },
    {
      id: 'swept',
      name: 'Swept',
      front: parseGrids(
        9,
        7,
        HAIR_CROWN,
        9,
        14,
        `
  ...32222242222222333k...
  ...3224ss32222422333k...
  ...324ssss3222422333k...
  ...324ssssss33242333k...`,
        9,
        18,
        SHORT_SIDES,
      ),
    },
    {
      id: 'bob',
      name: 'Bob',
      back: parseGrids(15, 18, LONG_BACK),
      front: parseGrids(
        9,
        7,
        HAIR_CROWN,
        9,
        14,
        FRINGE,
        9,
        18,
        `
  ..322234.........433k...
  ..312234.........4233k..
  ..312234.........4233k..
  ..312234.........4233k..
  ..3222334.......42333k..
  ..k3323k3k......k333kk..
  ...kkk.k.........kkk....`,
      ),
    },
    {
      id: 'long',
      name: 'Long',
      back: parseGrids(15, 18, LONG_BACK),
      front: parseGrids(9, 7, HAIR_CROWN, 9, 14, FRINGE, 9, 18, LONG_SIDES),
    },
    {
      id: 'ponytail',
      name: 'Ponytail',
      back: parseGrids(
        4,
        8,
        `
  .....3333.
  ...3311222
  ..31122222
  .311222242
  .31222243.
  312222433k
  31222243k.
  31222243k.
  3122243k..
  3122243k..
  3222243k..
  322243k...
  322243k...
  .32243k...
  .3243k....
  .323k.....
  ..3k3k....
  ..k.k.....`,
      ),
      front: parseGrids(
        9,
        7,
        HAIR_CROWN,
        9,
        14,
        FRINGE,
        9,
        18,
        SIDE_LOCKS,
        11,
        10,
        `
  ab
  bc`,
      ),
    },
    {
      id: 'twintails',
      name: 'Twin tails',
      back: parseGrids(6, 12, LEFT_TAIL, 29, 12, RIGHT_TAIL),
      front: parseGrids(
        9,
        7,
        HAIR_CROWN,
        9,
        14,
        FRINGE,
        9,
        18,
        SIDE_LOCKS,
        11,
        13,
        `
  ab
  bc`,
        29,
        13,
        `
  bc
  cc`,
      ),
    },
    {
      id: 'buns',
      name: 'Buns',
      front: parseGrids(
        9,
        7,
        HAIR_CROWN,
        9,
        14,
        FRINGE,
        9,
        18,
        SIDE_LOCKS,
        8,
        4,
        `
  ..3333..
  .312223k
  3112243k
  3122243k
  .322433k
  ..3333k.`,
        24,
        3,
        `
  ..3333..
  .322333k
  3222433k
  3224333k
  .324333k
  ..3333k.`,
      ),
    },
    {
      id: 'curly',
      name: 'Curly',
      front: parseGrids(
        8,
        2,
        `
  ..........................
  ..........................
  .............33k..........
  .......333333123k.........
  .......3222222322433k.....
  ......312332222222222k....
  .....322322322222223k.....
  ..3332222222223322322k....
  ..k2332222222322322223k...
  ...4223233222222222233k...
  ...31123223222222223443k..
  ...322122222222222343343k.
  ...32222222222222333333k..
  ...4322244444444444333k...
  ..422324.sssssssss.433k...
  ..kkk224...........44k....
  .....k24...........4k.....
  ......k4...........43k....
  .......3...........kk.....
  .......k..................
  ..........................
  ..........................`,
      ),
    },
    {
      id: 'buzz',
      name: 'Buzz cut',
      front: parseGrids(12, 8, BUZZ_CUT),
    },
    {
      id: 'mohawk',
      name: 'Mohawk',
      front: parseGrids(
        12,
        8,
        BUZZ_CUT,
        14,
        1,
        `
  ....3k...3k..
  ..3k32k.323k.
  .32322232223k
  .31222222223k
  .31222422223k
  .31222422233k
  .32222422333k
  ..k32242333k.`,
      ),
    },
    {
      id: 'bald',
      name: 'None',
    },
    {
      id: 'slick',
      name: 'Slicked back',
      front: parseGrids(
        12,
        7,
        `
  ......33333k......
  ....3311222233k...
  ...321124224223k..
  ..32112422422423k.
  .322124224224233k.
  .3222433s33s3333k.
  .3223sssssssss33k.
  .323..........3k..
  .323..........3k..
  .323..........k...
  .323..............
  33................
  33................
  k3................
  .k................`,
      ),
    },
    {
      id: 'emo',
      name: 'Side fringe',
      front: parseGrids(
        9,
        7,
        HAIR_CROWN,
        9,
        14,
        `
  ...32222222422222333k...
  ...3222222242ss42333k...
  ...3222222242ssss433k...
  ...3222222423....433k...
  ...3222224223....43k....
  ...322224223k....3k.....
  ...32234233k............
  ...k33k.3k..............
  ....kk..k...............`,
      ),
    },
    {
      id: 'hime',
      name: 'Hime cut',
      back: parseGrids(
        7,
        18,
        `
  ...333333333333333333333....
  ...333333333333333333333....
  ..3233333333333333333333k...
  ..3233333333333333333333k...
  ..3233333333333333333333k...
  .312433333333333333333343k..
  .312433333333333333333343k..
  .312433333333333333333343k..
  312243333333333333333333433k
  312243333333333333333333433k
  312243333333333333333333433k
  312243333333333333333333433k
  322243333333333333333333433k
  322243333333333333333333433k
  322243333333333333333333433k
  322243333333333333333333433k
  322243333333333333333333433k
  322243333333333333333333433k
  322243333333333333333333433k
  kkkkkkkkkkkkkkkkkkkkkkkkkkkk`,
      ),
      front: parseGrids(
        9,
        7,
        HAIR_CROWN,
        9,
        14,
        `
  ...32222222422222333k...
  ...32222224222422333k...
  ...32243334333433433k...
  ...3224ssssssssss433k...
  ..322234.........433k...
  ..312234.........4233k..
  ..312234.........4233k..
  ..312234.........4233k..
  ..312234.........4333k..
  ..333334.........kkkk...
  ..kkkkkk................`,
      ),
    },
    {
      id: 'wavy',
      name: 'Long wavy',
      back: parseGrids(15, 18, LONG_BACK),
      front: parseGrids(
        9,
        7,
        HAIR_CROWN,
        9,
        14,
        FRINGE,
        9,
        18,
        `
  ..322234.........433k...
  .322234...........433k..
  .312234...........4233k.
  ..312234.........4233k..
  ...312234.......4233k...
  ...312234......42233k...
  ..312234.......422233k..
  .3122234........422233k.
  .3122234.........42233k.
  ..3222234.......42233k..
  ...3222234.....42233k...
  ...322223k......4233k...
  ...32223k........423k...
  ...3223k..........43k...
  ....323k..........3k....
  ....k3k.................`,
      ),
    },
    {
      id: 'braids',
      name: 'Braids',
      back: parseGrids(
        26,
        18,
        `
  3233k
  3323k
  3332k
  3233k
  3323k
  3332k
  3233k
  3323k
  3332k
  3233k
  3323k
  3332k
  3233k`,
      ),
      front: parseGrids(
        9,
        7,
        HAIR_CROWN,
        9,
        14,
        FRINGE,
        9,
        18,
        SIDE_LOCKS,
        11,
        18,
        `
  3224k
  3242k
  3422k
  3224k
  3242k
  3422k
  3224k
  3242k
  3422k
  3224k
  3242k
  3422k
  3224k
  3242k
  3422k
  dbbck
  dbcck
  .323k
  ..kk.`,
      ),
    },
    {
      id: 'sidetail',
      name: 'Side tail',
      back: parseGrids(6, 12, LEFT_TAIL),
      front: parseGrids(
        9,
        7,
        HAIR_CROWN,
        9,
        14,
        FRINGE,
        9,
        18,
        SIDE_LOCKS,
        11,
        13,
        `
  ab
  bc`,
      ),
    },
    {
      id: 'afro',
      name: 'Afro',
      front: parseGrids(
        6,
        0,
        `
  .............k................
  ............32k....3k.........
  ..........3311234432k.........
  ......333321221322322k........
  ......32223322222222223k......
  .....321132232222222223333k...
  ....3212212222222222232232k...
  ...32222222222233222222222k...
  ..322332221122322322222223k...
  ..3232232122122222222222333k..
  ..3211222332222222222333333k..
  ..31221232232222222232343333k.
  ..32222222223322222223333333k.
  ..32222222232232222233333333k.
  ..3332222222222222233333334k..
  ..4223222244444444444333343k..
  ..k2222224.sssssssss.43333k...
  ...k222224...........43333k...
  ....k22224...........43333k...
  .....k3224...........433kkk...
  ......3324...........4kk......
  ......kkkk....................
  ..............................
  ..............................`,
      ),
    },
    {
      id: 'undercut',
      name: 'Undercut',
      front: parseGrids(
        12,
        8,
        BUZZ_CUT,
        12,
        5,
        `
  .....3333333k.....
  ...332112222233k..
  ..322111222422233k
  .3222112224222433k
  .3222222242224333k
  .k332222422243333k
  ...kk33224224333k.
  .....kk33224333k..
  .......kk33433k...
  .........kk333k...
  ...........kkk....`,
      ),
    },
    {
      id: 'bedhead',
      name: 'Bed head',
      front: parseGrids(
        9,
        6,
        SHORT_TOP,
        9,
        18,
        SHORT_SIDES,
        18,
        3,
        `
  ..3k
  .32k
  32k.
  3k..`,
        10,
        11,
        `
  .33
  322
  .k3`,
        28,
        10,
        `
  3k.
  33k
  3k.`,
        10,
        16,
        `
  33.
  322
  k3.`,
      ),
    },
    {
      id: 'lowpony',
      name: 'Low ponytail',
      back: parseGrids(
        8,
        20,
        `
  ....ab.
  ...3bc.
  ..3122k
  .31224k
  .31224k
  .31224k
  312243k
  312243k
  312243k
  32243k.
  32243k.
  3243k..
  323k...
  .3k....
  .k.....`,
      ),
      front: parseGrids(9, 7, HAIR_CROWN, 9, 14, FRINGE, 9, 18, SIDE_LOCKS),
    },
    {
      id: 'topbun',
      name: 'High bun',
      front: parseGrids(
        9,
        7,
        HAIR_CROWN,
        9,
        14,
        `
  ...32243333333333433k...
  ...3224ssssssssss433k...
  ...324............43k...
  ...324............3k....`,
        9,
        18,
        SIDE_LOCKS,
        16,
        2,
        `
  ...333...
  .3311223k
  31122243k
  31222443k
  .3244433k`,
      ),
    },
    {
      id: 'pixie',
      name: 'Pixie cut',
      front: parseGrids(
        9,
        7,
        `
  ........33333k..........
  ......3322222233k.......
  .....321112222223k......
  ....32111122242223k.....
  ....321122224222233k....
  ....3212224222422333k...
  ....3222422242243333k...
  ....32243s24s243s433k...
  ....3243ss3sss3ss43k....
  ....324..........3k.....
  ....33k..........k......
  ....3k..................
  ....k...................`,
      ),
    },
    {
      id: 'curtain',
      name: 'Curtain bangs',
      back: parseGrids(15, 18, LONG_BACK),
      front: parseGrids(
        9,
        7,
        HAIR_CROWN,
        9,
        14,
        `
  ...32222224ss4222333k...
  ...3222224ssss422333k...
  ...322224......42333k...
  ...32224........4333k...
  ..322234.........433k...
  ..312234.........4233k..
  ..312234.........4233k..
  ..312234.........4233k..
  ..312234.........4233k..
  ..312234.........4233k..
  ..312234.........4233k..
  .3122234.........42333k.
  .k332234.........4233k..
  ...kk33k.........k33k...
  .....kk...........kk....`,
      ),
    },
    {
      id: 'dreads',
      name: 'Dreadlocks',
      front: parseGrids(
        9,
        7,
        HAIR_CROWN,
        8,
        14,
        `
  .32232422422422422433k33k.
  .312k.322k22.33.3433k.43k.
  .312k.322k22.ss.4433k.43k.
  .312k.322k33....s433k.43k.
  .333k.333kss.....444k.44k.
  .312k.322k.......433k.43k.
  .312k.322k.......433k.43k.
  .312k.322k.......433k.44k.
  .333k.333k.......444k..k..
  .312k.322k.......433k.....
  .322k.322k.......433k.....
  .322k.322k.......444k.....
  .333k.333k........kk......
  ..kk..322k................
  ......322k................
  ......333k................
  .......kk.................
  ..........................`,
      ),
    },
    {
      id: 'cornrows',
      name: 'Cornrows',
      front: parseGrids(
        12,
        8,
        `
  ......3333kk.....
  ....3324224223k..
  ...324224224233k.
  ..32242242242333k
  .322242242242333k
  .3223ssssssss333k
  .322s.........3k.
  .323..........3k.
  .323..........k..
  .k3..............`,
      ),
    },
    {
      id: 'wolf',
      name: 'Wolf cut',
      back: parseGrids(15, 18, LONG_BACK),
      front: parseGrids(
        9,
        6,
        SHORT_TOP,
        9,
        18,
        `
  ..32224..........433k...
  .322224..........4233k..
  3322234..........42333k.
  .kk3234..........4233kk.
  ..3322334........42333k.
  .33222334........4233k..
  .kk3k33k..........k33k..
  ....k.kk...........kk...`,
      ),
    },
    {
      id: 'drills',
      name: 'Ringlets',
      back: parseGrids(26, 16, RINGLET),
      front: parseGrids(9, 7, HAIR_CROWN, 9, 14, FRINGE, 9, 18, SIDE_LOCKS, 8, 16, RINGLET),
    },
    {
      id: 'verylong',
      name: 'Very long',
      back: parseGrids(
        7,
        18,
        `
  ...333333333333333333333....
  ...333333333333333333333....
  ..3233333333333333333333k...
  ..3233333333333333333333k...
  ..3233333333333333333333k...
  .312433333333333333333343k..
  .312433333333333333333343k..
  .312433333333333333333343k..
  312243333333333333333333433k
  312243333333333333333333433k
  312243333333333333333333433k
  312243333333333333333333433k
  322243333333333333333333433k
  322243333333333333333333433k
  322243333333333333333333433k
  322243333333333333333333433k
  322243333333333333333333433k
  322243333333333333333333433k
  322243333333333333333333433k
  322243333333333333333333433k
  322243333333333333333333433k
  322243333333333333333333433k
  322243333333333333333333433k
  322243333333333333333333433k
  322243333333333333333333433k
  322243333333333333333333433k`,
      ),
      front: parseGrids(9, 7, HAIR_CROWN, 9, 14, FRINGE, 9, 18, LONG_SIDES),
    },
  ],
  // the eyes { id, name, g }: 'e' is the dark and 'E' the light iris colour, 'B' the brows (paintDoll)
  EYES = [
    {
      id: 'round',
      name: 'Round',
      g: parseGrids(
        17,
        18,
        `
  .ge....eg.
  .wk....kw.
  .wk....kw.`,
      ),
    },
    {
      id: 'sharp',
      name: 'Sharp',
      g: parseGrids(
        17,
        18,
        `
  .kk....kk.
  .wek..kew.
  ..k....k..`,
      ),
    },
    {
      id: 'big',
      name: 'Big',
      g: parseGrids(
        17,
        17,
        `
  .kk....kk.
  .we....ew.
  .wk....kw.
  .wk....kw.`,
      ),
    },
    {
      id: 'calm',
      name: 'Calm',
      g: parseGrids(
        17,
        18,
        `
  .kk....kk.
  .we....ew.`,
      ),
    },
    {
      id: 'happy',
      name: 'Happy',
      g: parseGrids(
        17,
        18,
        `
  ..k....k..
  .k.k..k.k.`,
      ),
    },
    {
      id: 'cool',
      name: 'Narrow',
      g: parseGrids(
        17,
        19,
        `
  .kkk..kkk.
  ..e....e..`,
      ),
    },
    {
      id: 'lashes',
      name: 'Lashes',
      g: parseGrids(
        17,
        17,
        `
  k.........
  .ke....ek.
  kwk....kw.
  .wk....kw.`,
      ),
    },
    {
      id: 'wink',
      name: 'Wink',
      g: parseGrids(
        17,
        18,
        `
  .ge.......
  .wk....k..
  .wk...k.k.`,
      ),
    },
    {
      id: 'closed',
      name: 'Closed',
      g: parseGrids(
        17,
        19,
        `
  .k.k..k.k.
  ..k....k..`,
      ),
    },
    {
      id: 'tired',
      name: 'Tired',
      g: parseGrids(
        17,
        18,
        `
  .kk....kk.
  .wk....kw.
  .DD....DD.`,
      ),
    },
    {
      id: 'angry',
      name: 'Determined',
      g: parseGrids(
        17,
        16,
        `
  .B......B.
  ..BB..BB..
  .we....ew.
  .wk....kw.`,
      ),
    },
    {
      id: 'sparkly',
      name: 'Sparkly',
      g: parseGrids(
        17,
        17,
        `
  .kk....kk.
  .wE....Ew.
  .we....ew.
  .wk....kw.`,
      ),
    },
    {
      id: 'droopy',
      name: 'Droopy',
      g: parseGrids(
        17,
        18,
        `
  ..k....k..
  .ke....ek.
  .wk....kw.`,
      ),
    },
    {
      id: 'cat',
      name: 'Cat',
      g: parseGrids(
        17,
        17,
        `
  k........k
  .ke....ek.
  .ek....ke.
  .ek....ke.`,
      ),
    },
    {
      id: 'beady',
      name: 'Beady',
      g: parseGrids(
        17,
        19,
        `
  ..k....k..
  ..k....k..`,
      ),
    },
  ],
  // the mouths { id, name, g }
  MOUTHS = [
    {
      id: 'smile',
      name: 'Smile',
      g: parseGrids(
        20,
        22,
        `
  D..
  .VV`,
      ),
    },
    {
      id: 'grin',
      name: 'Grin',
      g: parseGrids(20, 23, 'DwV'),
    },
    {
      id: 'flat',
      name: 'Neutral',
      g: parseGrids(21, 23, 'DV'),
    },
    {
      id: 'open',
      name: 'Open',
      g: parseGrids(
        21,
        22,
        `
  VV
  Rp`,
      ),
    },
    {
      id: 'smirk',
      name: 'Smirk',
      g: parseGrids(
        20,
        22,
        `
  ..V
  VV.`,
      ),
    },
    {
      id: 'fang',
      name: 'Fang',
      g: parseGrids(
        20,
        23,
        `
  VVV
  .w.`,
      ),
    },
    {
      id: 'frown',
      name: 'Frown',
      g: parseGrids(
        20,
        23,
        `
  .VV
  V..`,
      ),
    },
    {
      id: 'tongue',
      name: 'Tongue out',
      g: parseGrids(
        20,
        23,
        `
  VVV
  .p.`,
      ),
    },
    {
      id: 'laugh',
      name: 'Laugh',
      g: parseGrids(
        20,
        22,
        `
  VwwV
  .RR.`,
      ),
    },
    {
      id: 'gasp',
      name: 'Surprised',
      g: parseGrids(
        20,
        22,
        `
  .V.
  VRV
  .V.`,
      ),
    },
    {
      id: 'pout',
      name: 'Pout',
      g: parseGrids(21, 23, 'Vp'),
    },
    {
      id: 'catmouth',
      name: 'Cat mouth',
      g: parseGrids(
        20,
        22,
        `
  V.V.
  .V.V`,
      ),
    },
    {
      id: 'gritted',
      name: 'Gritted teeth',
      g: parseGrids(
        20,
        22,
        `
  VVVV
  wgwV`,
      ),
    },
    {
      id: 'bigsmile',
      name: 'Big smile',
      g: parseGrids(
        19,
        22,
        `
  V...V
  .VVV.`,
      ),
    },
  ],
  // the tops { id, name, sleeve, g, hem?, cuff?, sleeve2?, tie?, over? }: g is painted on the body in topColor ('1234') and
  // top2Color ('abcd'); sleeve ('long', 'short' or 'none'), hem, cuff and sleeve2 set the colours of the pose's arms (armsPalette).
  // tie turns the red letters 'r' and 'R' into a tie colour (paintDoll); over is painted over the front arm (the cloak).
  TOPS = [
    {
      id: 'tee',
      name: 'T-shirt',
      sleeve: 'short',
      hem: 1,
      g: parseGrids(
        13,
        23,
        `
  ..................
  ..................
  ..................
  .....c.....k......
  ...442bbbbc23kk...
  ..4112222222333k..
  .411222222223333k.
  ....4222222333k...
  ....4122222333k...
  ....4122223333k...
  ....4222223333k...
  ....4222233333k...
  ....4222223333k...
  ....4222223333k...
  ....4223222333k...
  ....4232222333k...
  ....4222222333k...
  ....4222223333k...
  ....k444444444k...
  ....knnnnnnnnnk...
  ....knnnnnnnnnk...`,
      ),
    },
    {
      id: 'jacket',
      name: 'Jacket',
      sleeve: 'long',
      cuff: 1,
      g: parseGrids(
        13,
        23,
        `
  ..................
  ..................
  .....4.....k......
  ....414...33k.....
  ..441124bb433kk...
  ..4112224bc4333k..
  .41122224bc42333k.
  ....41224bc423k...
  ....41224bc423k...
  ....41224bc433k...
  ....42224bc433k...
  ....42224bc433k...
  ....42234bc433k...
  ....42234bc433k...
  ....42224bc433k...
  ....44424bc443k...
  ....42224bc433k...
  ....43334bc433k...
  ....k444kbckkkk...
  ....knnnnnnnnnk...
  ....knnnnnnnnnk...`,
      ),
    },
    {
      id: 'hoodie',
      name: 'Hoodie',
      sleeve: 'long',
      g: parseGrids(
        13,
        23,
        `
  ..33.........3k...
  .3112.......223k..
  .31123....22233k..
  .311223...33333k..
  ..4112224433333k..
  ..412222a2a2333k..
  .4112222a2a23333k.
  ....4222a2a333k...
  ....4122c2c333k...
  ....4122222333k...
  ....4222223333k...
  ....4222223333k...
  ....4244444433k...
  ....4242222433k...
  ....4422222343k...
  ....4422222343k...
  ....4222222333k...
  ....4333333333k...
  ....k444444444k...
  ....knnnnnnnnnk...
  ....knnnnnnnnnk...`,
      ),
    },
    {
      id: 'suit',
      name: 'Suit',
      sleeve: 'long',
      tie: 1,
      g: parseGrids(
        13,
        23,
        `
  ..................
  ..................
  ..................
  .....a.....c......
  ...441abrRc33kk...
  ..41114brRc4333k..
  .4112124rR423333k.
  ....4124rR4333k...
  ....4124rR4443k...
  ....4122443333k...
  ....4122243333k...
  ....4222243333k...
  ....4222c43333k...
  ....4444243333k...
  ....4222243333k...
  ....4222c43333k...
  ....4222243333k...
  ....4222243333k...
  ....k444444444k...
  ....knnnnnnnnnk...
  ....knnnnnnnnnk...`,
      ),
    },
    {
      id: 'turtleneck',
      name: 'Turtleneck',
      sleeve: 'long',
      g: parseGrids(
        13,
        23,
        `
  ..................
  ..................
  ......41223k......
  .....412223k......
  ...4423333323kk...
  ..4112222222333k..
  .411222222223333k.
  ....4122222333k...
  ....4123232333k...
  ....4122222333k...
  ....4abbbbbccck...
  ....4bbbbbbccck...
  ....4223232333k...
  ....4222222333k...
  ....4223232333k...
  ....4222222333k...
  ....4223232333k...
  ....4323232333k...
  ....k444444444k...
  ....knnnnnnnnnk...
  ....knnnnnnnnnk...`,
      ),
    },
    {
      id: 'dress',
      name: 'Dress',
      sleeve: 'none',
      g: parseGrids(
        13,
        23,
        `
  ..................
  ..................
  ..................
  ..................
  ....12.....23.....
  ....12.....23.....
  ....4bbbbbbbbck...
  ....4122222233k...
  ....4122222233k...
  ....4222222333k...
  ....4222222333k...
  .....42222333k....
  .....42222333k....
  .....dbbbbbbck....
  ....4122222333k...
  ...412224222333k..
  ...412224222333k..
  ..41222422243333k.
  ..41222422243333k.
  ..41222422243333k.
  ..41222422243333k.`,
      ),
    },
    {
      id: 'tank',
      name: 'Tank top',
      sleeve: 'none',
      g: parseGrids(
        13,
        23,
        `
  ..................
  ..................
  ..................
  ..................
  .....42...2k......
  .....412..23k.....
  ....41b...c233k...
  ....422bbc2333k...
  ....4122222333k...
  ....4122223333k...
  ....4222223333k...
  ....4222233333k...
  ....4222223333k...
  ....4222223333k...
  ....4223222333k...
  ....4232222333k...
  ....4222222333k...
  ....4222223333k...
  ....k444444444k...
  ....knnnnnnnnnk...
  ....knnnnnnnnnk...`,
      ),
    },
    {
      id: 'coat',
      name: 'Long coat',
      sleeve: 'long',
      g: parseGrids(
        13,
        23,
        `
  ..................
  ..................
  ....4......3k.....
  ...412....233k....
  ...4424bbc223kk...
  ..411224b422333k..
  .411222244223333k.
  ....4122224333k...
  ....4122224333k...
  ....412b2243c3k...
  ....4122224333k...
  ....4222224333k...
  ....4222224333k...
  ....444b2243c3k...
  ....4222224333k...
  ....4333bb3333k...
  ....4222224333k...
  ....422b2243c3k...
  ....4222224333k...
  ....4222224333k...
  ....4222224333k...`,
      ),
    },
    {
      id: 'sailor',
      name: 'Sailor uniform',
      sleeve: 'short',
      tie: 1,
      g: parseGrids(
        13,
        23,
        `
  ..................
  ..................
  ..................
  ....da.....ck.....
  ...daab...bcckk...
  ..daabbb.bbccckk..
  .daabbbbrRbbcccck.
  ....ddddrRddddk...
  ....412r22R333k...
  ....412r22R333k...
  ....4222223333k...
  ....4222233333k...
  ....4222223333k...
  ....4222223333k...
  ....4223222333k...
  ....4232222333k...
  ....4222222333k...
  ....4222223333k...
  ....k444444444k...
  ....knnnnnnnnnk...
  ....knnnnnnnnnk...`,
      ),
    },
    {
      id: 'kimono',
      name: 'Kimono',
      sleeve: 'long',
      g: parseGrids(
        13,
        23,
        `
  ..................
  ..................
  ..................
  .....ab....c......
  ...44ab2..c23kk...
  ..4112ab22c2333k..
  .411222abc223333k.
  ....422abc2333k...
  ....4122ab2333k...
  ....41222ab333k...
  ....422222ab33k...
  ....4222233333k...
  ....4222223333k...
  ....dabbbbbbbck...
  ....dbbbbbbbbck...
  ....dbbbbbbbbck...
  ....dbbbbbbbbck...
  ....4222223333k...
  ....4222223333k...
  ....4222223333k...
  ....4222223333k...`,
      ),
    },
    {
      id: 'overalls',
      name: 'Overalls',
      sleeve: 'short',
      sleeve2: 1,
      g: parseGrids(
        13,
        23,
        `
  ..................
  ..................
  ..................
  ..................
  ...dd41cccc3kkk...
  ..daa41bbbb3kcck..
  .daab41bbbb3kccck.
  ....d41bbbb3kck...
  ....d4y22222y3k...
  ....d412222223k...
  ....d414442223k...
  ....d414242223k...
  ....4224442233k...
  ....4222222233k...
  ....4222222233k...
  ....4222222233k...
  ....4222222233k...
  ....4222222233k...
  ....4222222233k...
  ....4222222233k...
  ....4222222233k...`,
      ),
    },
    {
      id: 'labcoat',
      name: 'Lab coat',
      sleeve: 'long',
      g: parseGrids(
        13,
        23,
        `
  ..................
  ..................
  ..................
  .....4.....k......
  ...4424bbc423kk...
  ..411424bc44333k..
  .4112244bc423333k.
  ....4124bc4333k...
  ....4124bc4333k...
  ....4124bc4333k...
  ....4124bc4ry3k...
  ....4224bc4443k...
  ....4224bc4433k...
  ....4444bc4333k...
  ....4224bc4333k...
  ....4224bc4333k...
  ....4224bc4333k...
  ....4224bc4333k...
  ....4224bc4333k...
  ....4224bc4333k...
  ....4224bc4333k...`,
      ),
    },
    {
      id: 'jersey',
      name: 'Sports jersey',
      sleeve: 'short',
      sleeve2: 1,
      g: parseGrids(
        13,
        23,
        `
  ..................
  ..................
  ..................
  .....b.....c......
  ...dd2b...c23kk...
  ..daa22b.c223cck..
  .daab222b2223ccck.
  ....4222222333k...
  ....4122222333k...
  ....412aaaa333k...
  ....422222a333k...
  ....42222a3333k...
  ....42222a3333k...
  ....4222a23333k...
  ....4223222333k...
  ....4232222333k...
  ....4bbbbbbccck...
  ....4222223333k...
  ....k444444444k...
  ....knnnnnnnnnk...
  ....knnnnnnnnnk...`,
      ),
    },
    {
      id: 'track',
      name: 'Track jacket',
      sleeve: 'long',
      cuff: 1,
      g: parseGrids(
        13,
        23,
        `
  ..................
  ..................
  ......41223k......
  .....4abbbck......
  ...4a2222g423kk...
  ..4a12222g423c3k..
  .4a122222g4233c3k.
  ....42222g4333k...
  ....41222g4b33k...
  ....41222g4333k...
  ....42222g4333k...
  ....42222g4333k...
  ....42222g4333k...
  ....42222g4333k...
  ....42232g4333k...
  ....42322g4333k...
  ....42222g4333k...
  ....42222g4333k...
  ....k444444444k...
  ....knnnnnnnnnk...
  ....knnnnnnnnnk...`,
      ),
    },
    {
      id: 'vest',
      name: 'Vest and tie',
      sleeve: 'long',
      sleeve2: 1,
      tie: 1,
      g: parseGrids(
        13,
        23,
        `
  ..................
  ..................
  ..................
  ..................
  ...ddbabrRbcckk...
  ..da412brRc233kk..
  .daa412brRc233kck.
  ....4124rR4233k...
  ....4124rR4233k...
  ....4122442233k...
  ....4122422233k...
  ....41224y2233k...
  ....4122422233k...
  ....4122422233k...
  ....41224y2233k...
  ....4122422233k...
  ....4122422233k...
  ....4122422233k...
  ....kdddddddddk...
  ....knnnnnnnnnk...
  ....knnnnnnnnnk...`,
      ),
    },
    {
      id: 'cardigan',
      name: 'Cardigan',
      sleeve: 'long',
      g: parseGrids(
        13,
        23,
        `
  ..................
  ..................
  ..................
  ..................
  ...442bbbbc23kk...
  ..41124bbc42333k..
  .4112224b4223333k.
  ....4122442333k...
  ....4123234333k...
  ....41222a4333k...
  ....4223234333k...
  ....4222234333k...
  ....42232a4333k...
  ....4222234333k...
  ....4444234443k...
  ....42222a4333k...
  ....4223234333k...
  ....4323234333k...
  ....k444444444k...
  ....knnnnnnnnnk...
  ....knnnnnnnnnk...`,
      ),
    },
    {
      id: 'hiker',
      name: 'Hiker gear',
      sleeve: 'short',
      g: parseGrids(
        13,
        23,
        `
  ..................
  ..................
  ..................
  ..................
  ...44bc3333bckk...
  ..411bc2222bc33k..
  .4112bc2222bc333k.
  ....4bc2222bc3k...
  ....4bc2222bc3k...
  ....4bbbgGbbb3k...
  ....4bc2223bc3k...
  ....4bc2233bc3k...
  ....4bc2223bc3k...
  ....4bc2223bc3k...
  ....4bc3222bc3k...
  ....4bc2222bc3k...
  ....4bc2222bc3k...
  ....4bc2223bc3k...
  ....k444444444k...
  ....knnnnnnnnnk...
  ....knnnnnnnnnk...`,
      ),
    },
    {
      id: 'punk',
      name: 'Studded jacket',
      sleeve: 'long',
      g: parseGrids(
        13,
        23,
        `
  ..................
  ..................
  ..................
  ....414...33k.....
  ...4422bbc223kk...
  ..4g122222g433gk..
  .4g1222222g43333k.
  ....422222g433k...
  ....4g222g4333k...
  ....41222g4333k...
  ....42222g4333k...
  ....4g22g43333k...
  ....4222g43333k...
  ....4222g433g3k...
  ....422g422333k...
  ....423g422333k...
  ....422g422333k...
  ....4g4g4g4g43k...
  ....k444444444k...
  ....knnnnnnnnnk...
  ....knnnnnnnnnk...`,
      ),
    },
    {
      id: 'crop',
      name: 'Crop top',
      sleeve: 'none',
      g: parseGrids(
        13,
        23,
        `
  ..................
  ..................
  ..................
  ..................
  .....42...2k......
  .....42...2k......
  ....4bbbbbbbbck...
  ....4122222233k...
  ....4122222233k...
  ....4122222233k...
  ....4122222233k...
  ....dbbbbbbbbck...
  ......ssssss......
  ..................
  ..................
  ..................
  ..................
  ..................
  ....kNNNNNNNNNk...
  ....knnnnnnnnnk...
  ....knnnnnnnnnk...`,
      ),
    },
    {
      id: 'blouse',
      name: 'Frilly blouse',
      sleeve: 'short',
      hem: 1,
      tie: 1,
      g: parseGrids(
        13,
        23,
        `
  ..................
  ..................
  ..................
  ....ab....bck.....
  ...4ababrRabckk...
  ..411222rR22333k..
  .411222r22R23333k.
  ....4222232333k...
  ....41222a2333k...
  ....4122233333k...
  ....4222233333k...
  ....42222a3333k...
  ....4222233333k...
  ....4222233333k...
  ....42232a2333k...
  ....4232232333k...
  ....4222232333k...
  ....4222233333k...
  ....k444444444k...
  ....knnnnnnnnnk...
  ....knnnnnnnnnk...`,
      ),
    },
    {
      id: 'cloak',
      name: 'Travel cloak',
      sleeve: 'long',
      g: parseGrids(
        13,
        23,
        `
  ..33.........3k...
  .3112.......223k..
  .31123....22233k..
  .311223...33333k..
  ...ddbbbyobbckk...
  ..414bbbbbbbccck..
  .4124bbbbbbbcccck.
  41224bbbbbbccck...
  41224abbbbbccck...
  41224abbbbcccck...
  41224bbbbbcccck...
  41224bbbbccccck...
  41224bbbbbcccck...
  42234bbbbbcccck...
  42234bbcbbbccck...
  42234bcbbbbccck...
  42234bbbbbbccck...
  42234bbbbbcccck...
  42234bbbbbcccck...
  42234bbbbbcccck...
  42234bbbbbcccck...`,
      ),
      over: parseGrids(
        23,
        27,
        `
  4123k....
  41233k...
  412333k..
  41233333k
  41234333k
  41234333k
  42234333k
  42234343k
  42234343k
  42234343k
  42234343k
  42234343k
  42234343k
  42234343k
  42234343k
  42234343k
  42234343k`,
      ),
    },
  ],
  // arm pieces of the poses. Their letters (armsPalette): '1234' the upper arm, 'H' the end of a sleeve, '5678' the forearm,
  // '90' the cuff or wrist, the skin letters the hand. A front arm is on the left of the picture, in front of the body; a back
  // arm on the right, behind it. Arms hanging down:
  FRONT_ARM_DOWN = parseGrids(
    10,
    30,
    `
  ...41122
  ...41224
  ..412224
  ..41223k
  ..4HHHk.
  .85667k.
  .85667k.
  .85667k.
  .8667k..
  .8667k..
  .8990k..
  .VLLSk..
  .VLLSk..
  .VLSSk..`,
  ),
  BACK_ARM_DOWN = parseGrids(
    27,
    30,
    `
  .23k...
  .23k...
  .223k..
  .223k..
  .HHHk..
  .667k..
  .k667k.
  .k667k.
  .k667k.
  .k667k.
  .k990k.
  .VLLSk.
  .VLLSk.
  .VLSSk.`,
  ),
  // hands on the hip
  FRONT_ARM_ON_HIP = parseGrids(
    9,
    30,
    `
  ....31122.
  ...311224.
  ...31222k.
  ..31222k..
  ..3HHHk...
  .85666k...
  .85667k...
  .866678k..
  .k866667k.
  ..k866690.
  ...kk89LLk
  .....kVLSk
  ......kkk.`,
  ),
  BACK_ARM_ON_HIP = parseGrids(
    26,
    30,
    `
  .223k....
  .2223k...
  ..2223k..
  ..k223k..
  ...kHHHk.
  ...k6667k
  ...k6667k
  ..k66677k
  .k66677k.
  .99677k..
  .LS7kk...
  .kkk.....`,
  ),
  // hands in the pockets
  FRONT_ARM_IN_POCKET = parseGrids(
    10,
    30,
    `
  ...41122.
  ...41224.
  ..412224.
  ..41223k.
  ..4HHHk..
  .85667k..
  .85667k..
  .856667k.
  .k866677k
  ..k86990k
  ...kkkkk.`,
  ),
  BACK_ARM_IN_POCKET = parseGrids(
    26,
    30,
    `
  ..23k...
  ..23k...
  ..223k..
  ..223k..
  ..HHHk..
  ..667k..
  ..667k..
  .6667k..
  .6677k..
  .997k...
  .kkk....`,
  ),
  // a raised fist (fist raised, thumbs up), placed at 7, 24
  RAISED_FIST = `
  ...VVVV....
  ..VLLLLV...
  ..VLVLVSk..
  ..VLLLLSk..
  ..k99990k..
  ..85667k.41
  ..85667k412
  ..856674122
  .8566674122
  .856667412k
  .85666741Hk
  .856667767k
  .866667777k
  .k6667777k.
  ..kkkkkkk..`,
  // a raised arm below the hand, placed at 27, 19 under a hand: the waving hand, or the hand with a Poké Ball
  RAISED_ARM = `
  ....k990k.
  ....8567k.
  ....8567k.
  ....85667k
  ....85667k
  ....85667k
  ...856667k
  ...856677k
  ..4H66677k
  .411H6777k
  .4122H777k
  .k2223kkk.
  ..kkkk....`,
  WAVING_ARM = parseGrids(
    27,
    12,
    `
  ....VVVVV.
  ...VLLLLLk
  ...VLVLVLk
  ..VVLLLLSk
  .VLLLLLLSk
  ..VVLLLSSk
  ....VLLSk.`,
    27,
    19,
    RAISED_ARM,
  ),
  BALL_RAISED_ARM = parseGrids(
    27,
    5,
    `
  ....kkk...
  ...krrrk..
  ..krwrrRk.
  ..krrrrRk.
  ..kkkwkkk.
  ..kwwwwgk.
  ..VkwwgkV.
  .VLLkkkLLk
  .VLLLLLLSk
  ..VLLLLSSk
  ...VLLSSk.
  ....VLLSk.
  ....VLLSk.
  ....VLLSk.`,
    27,
    19,
    RAISED_ARM,
  ),
  // a hand raised to the brim of a cap
  ARM_AT_BRIM = parseGrids(
    26,
    13,
    `
  ..VVVV....
  .VLLLLV...
  .VLLLLSk..
  ..VLLSS9k.
  ....8567k.
  ....8567k.
  .....8567k
  .....8567k
  .....8567k
  .....8567k
  .....8567k
  .....8567k
  .....8567k
  .....8667k
  ....4H667k
  ..4112237k
  ..412223k.
  ..k2223k..
  ...kkkk...`,
  ),
  // a hand behind the head
  ARM_BEHIND_HEAD = parseGrids(
    26,
    14,
    `
  85667k...
  .85667k..
  ..85667k.
  ...85667k
  ...85667k
  ...85667k
  ...85667k
  ...8567k.
  ..85667k.
  ..85667k.
  ..4HHH3k.
  .411223k.
  .412223k.
  .412223k.
  .42223k..
  .k223k...
  ..kkk....`,
  ),
  // the poses { id, name, back?, front?, over?, tilt?, shrug?, sway?, head? }: arm layers painted behind the body (back), over
  // the top (front) and over everything (over: raised arms). tilt, shrug and sway move parts of the body (paintLayer); head is a
  // [dx, dy] move of the head and all that is on it.
  POSES = [
    {
      id: 'rest',
      name: 'Arms down',
      back: BACK_ARM_DOWN,
      front: FRONT_ARM_DOWN,
    },
    {
      id: 'hip',
      name: 'Hand on hip',
      back: BACK_ARM_DOWN,
      front: FRONT_ARM_ON_HIP,
      tilt: 1,
      sway: -1,
    },
    {
      id: 'ball',
      name: 'Holding a Poké Ball',
      tilt: 1,
      front: FRONT_ARM_DOWN,
      back: parseGrids(
        27,
        26,
        `
  .......kkk...
  ......krrrk..
  .....krwrrRk.
  .....krrrrRk.
  .23k.kkkwkkk.
  .23k.kwwwwgk.
  .223k.kwwgk..
  .2H3VLLkkkLLk
  .6559LLLLLSSk
  .6660LLLLSSk.
  .7778kkkkkk..
  .kkkk........`,
      ),
    },
    {
      id: 'crossed',
      name: 'Arms crossed',
      shrug: 1,
      front: parseGrids(
        13,
        30,
        `
  31122.........23k.
  31224.........23k.
  31224.........223k
  3222488888888.223k
  3222555555559LLS3k
  8666666666660LSV3k
  866777777777kkk67k
  k866k66666666667k.
  .kkkk7777777777k..
  .....kkkkkkkkkk...`,
      ),
    },
    {
      id: 'fist',
      name: 'Fist raised',
      back: BACK_ARM_DOWN,
      over: parseGrids(7, 24, RAISED_FIST),
      tilt: -1,
    },
    {
      id: 'hips',
      name: 'Hands on hips',
      back: BACK_ARM_ON_HIP,
      front: FRONT_ARM_ON_HIP,
      tilt: -1,
    },
    {
      id: 'pockets',
      name: 'Hands in pockets',
      back: BACK_ARM_IN_POCKET,
      front: FRONT_ARM_IN_POCKET,
      shrug: 1,
      head: [0, 1],
    },
    {
      id: 'wave',
      name: 'Waving',
      front: FRONT_ARM_DOWN,
      over: WAVING_ARM,
      tilt: 1,
      head: [-1, 0],
    },
    {
      id: 'high',
      name: 'Poké Ball held high',
      front: FRONT_ARM_ON_HIP,
      over: BALL_RAISED_ARM,
      tilt: 1,
    },
    {
      id: 'brim',
      name: 'Hand at the brim',
      front: FRONT_ARM_IN_POCKET,
      over: ARM_AT_BRIM,
      tilt: 1,
    },
    {
      id: 'thumbs',
      name: 'Thumbs up',
      tilt: -1,
      back: BACK_ARM_DOWN,
      over: parseGrids(
        7,
        24,
        RAISED_FIST,
        10,
        21,
        `
  VV.
  VLV
  VLV
  VLL`,
      ),
    },
    {
      id: 'behind',
      name: 'Hand behind the head',
      back: ARM_BEHIND_HEAD,
      front: FRONT_ARM_ON_HIP,
      tilt: 1,
      head: [1, 0],
    },
  ],
  // the band of the headband and ribbon band hats (at 11, 9)
  HEADBAND = `
  ......3311122233k..
  ....3312244444223k.
  ..33124.......423k.
  .3124..........43k.
  .324...........3k..
  .324...............
  .k3k...............`,
  // the hats { id, name, g?, back?, top?, side?, inside? } in hatColor ('1234') and hat2Color ('abcd'): back is painted over
  // the back hair, behind the body and the head; g over the hair. top, side ([left, right]) and inside say which hair is cut
  // away under the hat (cutHairForHat); a hat without top cuts none. 'none' has no layer.
  HATS = [
    {
      id: 'none',
      name: 'None',
    },
    {
      id: 'cap',
      name: 'Cap',
      top: 16,
      side: [12, 28],
      g: parseGrids(
        11,
        7,
        `
  .......3333333k........
  .....33111222223k......
  ....321112224aaabk.....
  ...3211122224aaaabk....
  ..32211222224aaaabk....
  .322222222224aaaabk....
  .32222222234aaabbk.....
  .322222222334bbbb423k..
  .k333333333422222223k..
  ..kkkkkkkkk43333333k...
  ...sssssssskkkkkkkk....
  ...........ssss........`,
      ),
    },
    {
      id: 'beanie',
      name: 'Beanie',
      top: 17,
      side: [12, 28],
      g: parseGrids(
        11,
        3,
        `
  .........aab...........
  ........aabbck.........
  .........bbck..........
  .......333333k.........
  .....3311122223k.......
  ....321111222223k......
  ...32111122422233k.....
  ...3211422242223k......
  ..322124222422243k.....
  .3222224222422243k.....
  .3222224222422343k.....
  .daabbbbbbbbbbbcck.....
  .dabdbbdbbdbbdbcck.....
  .kcccccccccccccckk.....
  ...ssssssssssss........`,
      ),
    },
    {
      id: 'sunhat',
      name: 'Sun hat',
      top: 16,
      side: [6, 35],
      g: parseGrids(
        6,
        6,
        `
  ...........3333333k...........
  .........33111222233k.........
  ........3111122222233k........
  ........3111222222233k........
  ........3222222222233k........
  ........daabbbbbbbccck........
  ........dbbbbbbbbbccck........
  ...33333444444444444443333k...
  .331111112222222222222233333k.
  32211122222222222222222333333k
  k3333333333333333333333333333k
  .kkkkkkkkkkkkkkkkkkkkkkkkkkkk.
  ..........ssssssssss..........`,
      ),
    },
    {
      id: 'beret',
      name: 'Beret',
      top: 14,
      side: [12, 28],
      g: parseGrids(
        9,
        5,
        `
  ...........3k...........
  ........33333333k.......
  .....33311112222223k....
  ...332111112222222233k..
  ..3221111222222222233k..
  .32222222222222222333k..
  .32222222222222223333k..
  ..k33222222222233333k...
  ...kdbbbbbbbbbbbbcck....
  ....kkkkkkkkkkkkkkk.....`,
      ),
    },
    {
      id: 'bandana',
      name: 'Bandana',
      top: 16,
      side: [12, 28],
      back: parseGrids(
        9,
        14,
        `
  ..33k
  .3223
  .32k3
  32k32
  3k.3k
  k..k.`,
      ),
      g: parseGrids(
        7,
        7,
        `
  ...........3333333k....
  .........3311122223k...
  ........321112b22223k..
  .......321122222222b33k
  ......3222b22222b22233k
  .....32222222222222233k
  .....322b22222b2222233k
  .....32222222222222233k
  .....k333333333333333k.
  ......kkkkkkkkkkkkkkk..
  .........ssssssssss....`,
      ),
    },
    {
      id: 'crown',
      name: 'Crown',
      g: parseGrids(
        14,
        2,
        `
  ..3....3....3..
  .313..313..313k
  31223122231223k
  3122b222a222b3k
  3222c222b222c3k
  k3333333333333k
  .kkkkkkkkkkkkk.`,
      ),
    },
    {
      id: 'headband',
      name: 'Headband',
      g: parseGrids(11, 9, HEADBAND),
    },
    {
      id: 'tophat',
      name: 'Top hat',
      top: 16,
      side: [11, 31],
      g: parseGrids(
        10,
        0,
        `
  ......33333333333k.....
  .....311122222233k.....
  .....311222222233k.....
  .....311222222233k.....
  .....311222222233k.....
  .....311222222233k.....
  .....311222222233k.....
  .....311222222233k.....
  .....311222222233k.....
  .....311222222233k.....
  .....322222222233k.....
  .....daabbbbbbccck.....
  .....dbbbbbbbbccck.....
  .33334444444444443333k.
  3111112222222222223333k
  k333333333333333333333k
  .kkkkkkkkkkkkkkkkkkkkk.
  ......ssssssssss.......`,
      ),
    },
    {
      id: 'bucket',
      name: 'Bucket hat',
      top: 16,
      side: [10, 32],
      g: parseGrids(
        9,
        6,
        `
  .........3333333k.......
  .......33111222233k.....
  ......3111122222233k....
  .....311122222222333k...
  .....322222222222333k...
  .....322222222222333k...
  .....dbbbbbbbbbbbccck...
  ...3311122222222223333k.
  ..311122222222222233333k
  .3222222222222222333333k
  .k333333333333333333333k
  ..kkkkkkkkkkkkkkkkkkkkk.
  .......ssssssssss.......`,
      ),
    },
    {
      id: 'witch',
      name: 'Witch hat',
      top: 16,
      side: [6, 35],
      g: parseGrids(
        6,
        0,
        `
  ......333k....................
  ......322233k.................
  ........33122233k.............
  .........311222233k...........
  .........3112222233k..........
  ........311222222333k.........
  ........311222222333k.........
  .......3112222222333k.........
  .......31122222222333k........
  ......311222222222333k........
  ......3222222222223333k.......
  ......daabbbbbyobbbccck.......
  ......dbbbbbbbyobbbccck.......
  ..333344444444444444444333k...
  .311111122222222222222223333k.
  32211122222222222222222233333k
  k3333333333333333333333333333k
  .kkkkkkkkkkkkkkkkkkkkkkkkkkkk.
  ..........ssssssssss..........`,
      ),
    },
    {
      id: 'cowboy',
      name: 'Cowboy hat',
      top: 15,
      side: [6, 35],
      g: parseGrids(
        6,
        5,
        `
  .........3333..3333k..........
  ........3111233222233k........
  ........31122222222333k.......
  ........31122222222333k.......
  ........31122222222333k.......
  ........daabbbbbbbbccck.......
  33......32222222222333k....33k
  31133333444444444444443332333k
  k3111122222222222222222233333k
  .k33222222222222222222223333k.
  ..kk3333333333333333333333kk..
  ....kkkkkkkkkkkkkkkkkkkkkk....
  ..........ssssssssss..........`,
      ),
    },
    {
      id: 'visor',
      name: 'Visor',
      g: parseGrids(
        11,
        13,
        `
  .3111222222333333k.....
  .322222222334bbbb423k..
  .k333333333422222223k..
  ..kkkkkkkkk43333333k...
  ...sssssssskkkkkkkk....
  ...........ssss........`,
      ),
    },
    {
      id: 'hood',
      name: 'Hood',
      top: 11,
      side: [16, 27],
      inside: 1,
      back: parseGrids(
        10,
        5,
        `
  ......................
  ......................
  ......................
  ...333333333333333....
  ..33333333333333333...
  .3333333333333333333..
  .3333333333333333333..
  .3333333333333333333..
  333333333333333333333.
  333333333333333333333.
  333333333333333333333.
  333333333333333333333.
  333333333333333333333.
  .3333333333333333333..
  .3333333333333333333..
  .3333333333333333333..
  ..33333333333333333...
  ...333333333333333....
  ..33333333333333333...
  ...333333333333333....
  ....3333333333333.....
  ...333333333333333....
  ..33333333333333333...`,
      ),
      g: parseGrids(
        10,
        5,
        `
  .......333333k........
  .....3311122223k......
  ....311111222222k.....
  ...32222222222222k....
  ..3222222222222222k...
  .321222222444422223k..
  .321222244ssss44223k..
  .3212224ssssssss423k..
  3211224..........433k.
  3211224..........433k.
  321124............43k.
  321124............43k.
  321124............43k.
  .32224............4k..
  .32224............4k..
  .32224............4k..
  ..32224..........4k...
  ...3224..........k....
  ..322224........43k...
  ...3222244....443k....
  ....34444......4k.....
  ...322224......43k....
  ..kkkkkkk......kkkk...`,
      ),
    },
    {
      id: 'newsboy',
      name: 'Newsboy cap',
      top: 13,
      side: [12, 29],
      g: parseGrids(
        9,
        5,
        `
  .........3333333k........
  .....33331112222333k.....
  ...331111222242222333k...
  ..32111222422224222333k..
  .322222242222242222333k..
  .322222222222222233333k..
  ..k33222222222333333k....
  ...kk333333333334222223k.
  .....kkkkkkkkkkk4333333k.
  ................kkkkkkk..
  .......sssssssss.........`,
      ),
    },
    {
      id: 'flowers',
      name: 'Flower crown',
      g: parseGrids(
        11,
        9,
        `
  ..........1........
  ......1..1y2..1....
  .....1y2l.3.l1y2...
  ..1.l.3.......3.l1.
  .1y2............1y2
  ..3..............3.`,
      ),
    },
    {
      id: 'bunny',
      name: 'Bunny ears',
      g: parseGrids(
        12,
        0,
        `
  ..33.....33k...
  .3123...3123k..
  .31b23..31b23k.
  .31b23..31b23k.
  .31b23..31b23k.
  .32c23..32c23k.
  ..32c3..32c3k..
  ..3223..3223k..
  ..3223..3223k..`,
      ),
    },
    {
      id: 'backcap',
      name: 'Backwards cap',
      top: 16,
      side: [12, 28],
      g: parseGrids(
        7,
        7,
        `
  ...........3333333k....
  .........33111222223k..
  ........32111222222233k
  .......321112222222233k
  ......3221122222222233k
  .....32222222222222233k
  .....32222222224444233k
  ..3333222222224ssss433k
  .31123333333333k...k3k.
  32223kkkkkkkkkk........
  k333k...sssssssss......
  .kkk...................`,
      ),
    },
    {
      id: 'chef',
      name: 'Chef hat',
      top: 16,
      side: [13, 28],
      g: parseGrids(
        11,
        0,
        `
  ......3333333.......
  ...333111222333k....
  .3311122242223333k..
  311122242224223333k.
  311222422242233333k.
  k3222422242233333k..
  .kk33333333333333k..
  ...3112222222233k...
  ...3122222222233k...
  ...3122222222233k...
  ...3122222222233k...
  ...3122222222233k...
  ...3122222222233k...
  ...3122222222233k...
  ...3122222222233k...
  ...k333333333333k...
  ....kkkkkkkkkkkk....
  .....ssssssssss.....`,
      ),
    },
    {
      id: 'goggles',
      name: 'Goggles',
      g: parseGrids(
        11,
        12,
        `
  ....333333.33333k..
  .3113aabb343abc3k..
  .3223abbb343bbc3k..
  .kkk3bbcc3k3bcc3k..
  ....kkkkkk.kkkkk...`,
      ),
    },
    {
      id: 'ribbon',
      name: 'Ribbon band',
      g: parseGrids(
        11,
        9,
        HEADBAND,
        10,
        6,
        `
  dd...dd.
  dab.dbck
  dabddbck
  dbb.dcck
  kd...dk.`,
      ),
    },
  ],
  // the extras { id, name, color, g, at?, body?, skin?, tint?, fit? }: color is the default colour ('1234'; 'abcd' is the
  // top2Color). at says after which step paintDoll paints it: 'body', 'neck', 'skin', 'face', 'hair' or 'top' (the default:
  // after the hat). body: it moves with the body (the pose) instead of the head. skin: painted only over skin. tint: '1', '2' and
  // '3' are the skin mixed toward the colour by this amount (blush, freckles, ...). fit: painted only inside the face (the mask).
  EXTRAS = [
    {
      id: 'glasses',
      name: 'Glasses',
      color: '#2a2a3a',
      at: 'face',
      g: parseGrids(
        14,
        17,
        `
  ....22....22.
  2222..2222..2
  ...2..2..2..2
  ...2..2..2..2
  ....22....22.`,
      ),
    },
    {
      id: 'shades',
      name: 'Shades',
      color: '#15151b',
      at: 'face',
      g: parseGrids(
        14,
        17,
        `
  ...2222..2222
  2222122222122
  ...2222..2222
  ...3333..3333`,
      ),
    },
    {
      id: 'bow',
      name: 'Bow',
      color: '#e3262f',
      g: parseGrids(
        11,
        7,
        `
  33...33.
  312.322k
  3124423k
  322.323k
  k3...3k.`,
      ),
    },
    {
      id: 'flower',
      name: 'Flower',
      color: '#ff8ac8',
      g: parseGrids(
        12,
        9,
        `
  .121.
  12y23
  12o23
  .233.`,
      ),
    },
    {
      id: 'earrings',
      name: 'Earrings',
      color: '#f4c94a',
      at: 'face',
      g: parseGrids(
        14,
        21,
        `
  2
  1
  3`,
      ),
    },
    {
      id: 'skull',
      name: 'Skull emblem',
      color: '#f4f4f6',
      at: 'body',
      body: 1,
      g: parseGrids(
        18,
        31,
        `
  222
  k2k
  323`,
      ),
    },
    {
      id: 'pendant',
      name: 'Pendant',
      color: '#5ab4ff',
      at: 'neck',
      body: 1,
      g: parseGrids(
        19,
        27,
        `
  g...g
  .g.g.
  ..2..
  ..3..`,
      ),
    },
    {
      id: 'scarf',
      name: 'Scarf',
      color: '#e3262f',
      at: 'neck',
      body: 1,
      g: parseGrids(
        16,
        25,
        `
  .31112223k.
  3122222233k
  k33442223k.
  .3123kkkkk.
  .3123......
  .3123......
  .3223......
  .3223......
  .k3k3......
  ..k.k......`,
      ),
    },
    {
      id: 'headphones',
      name: 'Headphones',
      color: '#3a3f55',
      g: parseGrids(
        11,
        6,
        `
  ......3333333k.....
  ....33.......33k...
  ...3...........3k..
  ..3.............3k.
  ..3.............3k.
  .3..............3k.
  .3..............3k.
  .3..............3k.
  .3..............3k.
  .33.............3k.
  3112............33k
  31223...........33k
  31223...........33k
  32223...........3k.
  32233..............
  k333k..............
  .kkk...............`,
      ),
    },
    {
      id: 'blush',
      name: 'Blush',
      color: '#ff8a9a',
      at: 'skin',
      skin: 1,
      tint: 0.55,
      g: parseGrids(17, 21, '22.....22'),
    },
    {
      id: 'freckles',
      name: 'Freckles',
      color: '#b0684a',
      at: 'skin',
      skin: 1,
      tint: 0.8,
      g: parseGrids(
        17,
        21,
        `
  2.2....2.
  .2......2`,
      ),
    },
    {
      id: 'scar',
      name: 'Scar',
      color: '#c8686a',
      at: 'skin',
      skin: 1,
      tint: 1,
      g: parseGrids(
        17,
        20,
        `
  2..
  .2.
  ..2`,
      ),
    },
    {
      id: 'bandaid',
      name: 'Plaster',
      color: '#f4f4f6',
      at: 'face',
      g: parseGrids(20, 21, '2112'),
    },
    {
      id: 'eyepatch',
      name: 'Eye patch',
      color: '#15151b',
      at: 'face',
      g: parseGrids(
        16,
        15,
        `
  44.........
  ..44.......
  ....44.2222
  ......42222
  .......2222
  .......2223
  ........33.`,
      ),
    },
    {
      id: 'mask',
      name: 'Face mask',
      color: '#f4f4f6',
      at: 'face',
      fit: 1,
      g: parseGrids(
        15,
        21,
        `
  33111122223
  .1222222233
  .2222222333
  ..22222333.`,
      ),
    },
    {
      id: 'beard',
      name: 'Full beard',
      color: '#4a3428',
      at: 'skin',
      skin: 1,
      g: parseGrids(
        16,
        21,
        `
  22......33
  .222..2333
  ..2222333.
  ...22233..`,
      ),
    },
    {
      id: 'stubble',
      name: 'Stubble',
      color: '#4a3428',
      at: 'skin',
      skin: 1,
      tint: 0.35,
      g: parseGrids(
        16,
        21,
        `
  22......22
  .222..2222
  ..2222222.
  ...22222..`,
      ),
    },
    {
      id: 'moustache',
      name: 'Moustache',
      color: '#4a3428',
      at: 'face',
      g: parseGrids(19, 22, '22223'),
    },
    {
      id: 'choker',
      name: 'Choker',
      color: '#15151b',
      at: 'neck',
      body: 1,
      g: parseGrids(
        19,
        25,
        `
  22223
  ..1..`,
      ),
    },
    {
      id: 'catears',
      name: 'Cat ears',
      color: '#4a3428',
      g: parseGrids(
        13,
        3,
        `
  ..........3k..
  .3k......323k.
  .32k....3p23k.
  3p23k..3pp223k
  3pp23k.3222233
  322223........`,
      ),
    },
    {
      id: 'horns',
      name: 'Horns',
      color: '#f4f4f6',
      g: parseGrids(
        13,
        4,
        `
  ..........1k..
  .1k......12k..
  .12k.....123k.
  1223k...1223k.
  12233k..12233k
  k3333k........`,
      ),
    },
    {
      id: 'paint',
      name: 'Face paint',
      color: '#e3262f',
      at: 'skin',
      skin: 1,
      tint: 1,
      g: parseGrids(
        17,
        21,
        `
  2.2....2.
  2.2....2.`,
      ),
    },
    {
      id: 'mole',
      name: 'Beauty mark',
      color: '#4a3428',
      at: 'skin',
      skin: 1,
      tint: 1,
      g: parseGrids(24, 22, '2'),
    },
    {
      id: 'neckgoggles',
      name: 'Neck goggles',
      color: '#3a3f55',
      at: 'neck',
      body: 1,
      g: parseGrids(
        17,
        26,
        `
  33333333k.
  3ab33ab3k.
  k333k333k.`,
      ),
    },
    {
      id: 'kerchief',
      name: 'Neckerchief',
      color: '#e3262f',
      at: 'neck',
      body: 1,
      g: parseGrids(
        17,
        25,
        `
  ..31223k.
  .3122223k
  .k322233k
  ..k3223k.
  ...k33k..
  ....kk...`,
      ),
    },
    {
      id: 'star',
      name: 'Star sticker',
      color: '#ffd24a',
      at: 'skin',
      skin: 1,
      tint: 1,
      g: parseGrids(
        16,
        20,
        `
  .2.
  222
  .2.`,
      ),
    },
    {
      id: 'hairclip',
      name: 'Hair clips',
      color: '#ffd24a',
      at: 'hair',
      g: parseGrids(
        12,
        17,
        `
  12
  ..
  12`,
      ),
    },
    {
      id: 'monocle',
      name: 'Monocle',
      color: '#d8b25a',
      at: 'face',
      g: parseGrids(
        22,
        17,
        `
  .222.
  2...2
  2...2
  2...2
  .222.
  ....3
  ....3`,
      ),
    },
    {
      id: 'gauze',
      name: 'Cheek patch',
      color: '#f4f4f6',
      at: 'face',
      g: parseGrids(
        16,
        21,
        `
  122
  223`,
      ),
    },
    {
      id: 'piercings',
      name: 'Piercings',
      color: '#9aa0b4',
      at: 'face',
      g: parseGrids(14, 20, '1', 25, 17, '1', 22, 24, '1'),
    },
    {
      id: 'tattoo',
      name: 'Cheek tattoo',
      color: '#2a8a7a',
      at: 'skin',
      skin: 1,
      tint: 0.85,
      g: parseGrids(
        23,
        21,
        `
  .22
  22.`,
      ),
    },
    {
      id: 'nosestripe',
      name: 'Nose stripe',
      color: '#f4f4f6',
      at: 'skin',
      skin: 1,
      tint: 0.85,
      g: parseGrids(19, 21, '222222'),
    },
    {
      id: 'lollipop',
      name: 'Lollipop',
      color: '#ff8ac8',
      g: parseGrids(
        23,
        22,
        `
  ...22.
  gg2112
  ..2223
  ...33.`,
      ),
    },
    {
      id: 'earflower',
      name: 'Flower by the ear',
      color: '#f4f4f6',
      at: 'hair',
      g: parseGrids(
        12,
        15,
        `
  .121.
  12y23
  12o23
  .233.`,
      ),
    },
    {
      id: 'badge',
      name: 'Badge',
      color: '#ffd24a',
      at: 'body',
      body: 1,
      g: parseGrids(
        23,
        30,
        `
  121
  232
  .3.`,
      ),
    },
    {
      id: 'feather',
      name: 'Feather',
      color: '#f4f4f6',
      g: parseGrids(
        11,
        5,
        `
  1k....
  12k...
  122k..
  .122k.
  ..123k
  ...13k
  ....3k`,
      ),
    },
  ],
  // the skin tones the editor offers, and the colours it offers for everything else
  SKINS = ['#ffe0c4', '#f7c9a3', '#e6ad84', '#c98a5e', '#9a6440', '#6e4428'],
  PALETTE = [
    '#15151b',
    '#4a3428',
    '#8a5a34',
    '#d8b25a',
    '#f4e08a',
    '#f4f4f6',
    '#9aa0b4',
    '#e3262f',
    '#ff8a3d',
    '#ffd24a',
    '#3fbf5f',
    '#2a8a7a',
    '#5ab4ff',
    '#2f4fbf',
    '#8a5ad8',
    '#ff8ac8',
  ],
  // a list of parts as { id: part }
  indexById = (parts) => Object.fromEntries(parts.map((part) => [part.id, part])),
  // all the parts by kind, each as { id: part }
  PART = {
    face: indexById(FACES),
    hair: indexById(HAIR),
    eyes: indexById(EYES),
    mouth: indexById(MOUTHS),
    top: indexById(TOPS),
    pose: indexById(POSES),
    hat: indexById(HATS),
    extra: indexById(EXTRAS),
  },
  // the part of a kind with this id, following as (another id of the same kind it stands for: no part has one); the id must
  // exist
  partOf = (kind, id) => {
    let part = PART[kind][id];
    for (; part.as;) part = PART[kind][part.as];
    return part;
  },
  // how many extras a doll may wear; the square of the head in the paintDoll picture as [x, y, size] (the editor shows it
  // alone); the default doll (cleanDoll falls back to its fields, paintDoll paints it when there is no doll)
  MAX_EXTRAS = 4,
  HEAD_BOX = [6, 0, 30],
  DEFAULT_DOLL = {
    on: true,
    face: 'oval',
    skin: '#f7c9a3',
    eyes: 'round',
    eyeColor: '#2f4fbf',
    mouth: 'smile',
    hair: 'short',
    hairColor: '#4a3428',
    top: 'jacket',
    topColor: '#e3262f',
    top2Color: '#f4f4f6',
    pose: 'rest',
    hat: 'cap',
    hatColor: '#e3262f',
    hat2Color: '#f4f4f6',
    hair2Color: '',
    eye2Color: '',
    extras: [],
  };
/**
 * A clean copy of a doll (see the shape at the top of this file), or null when input is not an object. Unknown part ids and
 * colours that are not '#rrggbb' (lower case) become the DEFAULT_DOLL ones, or '' for hair2Color and eye2Color. Extras keep
 * the first MAX_EXTRAS known ones, each id once, with their own default colour when theirs is not valid.
 */
function cleanDoll(input) {
  if (!input || typeof input != 'object') return null;
  const doll = {
      on: !!input.on,
    },
    pickPart = (field, table) => (doll[field] = Object.hasOwn(table, input[field]) ? input[field] : DEFAULT_DOLL[field]),
    pickColor = (field) =>
      (doll[field] = typeof input[field] == 'string' && HEX_COLOR.test(input[field]) ? input[field] : DEFAULT_DOLL[field]);
  (pickPart('face', PART.face),
    pickPart('eyes', PART.eyes),
    pickPart('mouth', PART.mouth),
    pickPart('hair', PART.hair),
    pickPart('top', PART.top),
    pickPart('pose', PART.pose),
    pickPart('hat', PART.hat));
  for (const field of ['skin', 'eyeColor', 'hairColor', 'topColor', 'top2Color', 'hatColor', 'hat2Color']) pickColor(field);
  for (const field of ['hair2Color', 'eye2Color'])
    doll[field] = typeof input[field] == 'string' && HEX_COLOR.test(input[field]) ? input[field] : '';
  return (
    (doll.extras = (Array.isArray(input.extras) ? input.extras : [])
      .filter(
        (extra, index, list) => extra && Object.hasOwn(PART.extra, extra.id) && list.findIndex((other) => other?.id === extra.id) === index,
      )
      .slice(0, MAX_EXTRAS)
      .map((extra) => ({
        id: extra.id,
        color: typeof extra.color == 'string' && HEX_COLOR.test(extra.color) ? extra.color : PART.extra[extra.id].color,
      }))),
    doll
  );
}
// the supporters a doll can stand for (doll.sup) { id: { name, arms, megaArms? } }: their pictures are files (supUrl), arms
// are the colours of their arms in the shape dollArms gives ({ sleeve, shade, hand }), megaArms those of their mega form
const SUPPORTERS = {
    wonton: {
      name: 'Wonton',
      arms: {
        sleeve: '#f2c232',
        shade: '#c48a1c',
        hand: '#d23030',
      },
      megaArms: {
        sleeve: '#f2c232',
        shade: '#c48a1c',
        hand: '#d23030',
      },
    },
    schulze: {
      name: 'Schulze',
      arms: {
        sleeve: '#2f6290',
        shade: '#1d3d62',
        hand: '#2a2a34',
      },
      megaArms: {
        sleeve: '#2a6ad0',
        shade: '#183e80',
        hand: '#1a2a50',
      },
    },
    twindrive: {
      name: 'TwinDrive',
      arms: {
        sleeve: '#f03888',
        shade: '#c02c70',
        hand: '#38a0f0',
      },
    },
  },
  /** The supporter id of a doll (doll.sup, when it is a SUPPORTERS key), else null. */
  supOf = (doll) =>
    doll && typeof doll == 'object' && typeof doll.sup == 'string' && Object.hasOwn(SUPPORTERS, doll.sup) ? doll.sup : null,
  /** The URL of a supporter's picture, for example supUrl('wonton', 'menu'). */
  supUrl = (sup, image) => `/supporters/${sup}/${image}.png`,
  // added to a sprite key for the sprites of the mega form
  MEGA_KEY = '~mega',
  /**
   * The sprite key of a trainer (default 'red') wearing a doll: `<trainer>~sp<supporter id>` for a supporter, else
   * `<trainer>~dl<hash>` with a 32-bit FNV-1a hash (base 36) of the cleaned doll as JSON, so equal dolls share their sprites.
   */
  dollKey = (doll, trainer) => {
    const sup = supOf(doll);
    if (sup) return `${trainer || 'red'}~sp${sup}`;
    const json = JSON.stringify(cleanDoll(doll));
    let hash = 2166136261;
    for (let i = 0; i < json.length; i++) hash = Math.imul(hash ^ json.charCodeAt(i), 16777619);
    return `${trainer || 'red'}~dl${(hash >>> 0).toString(36)}`;
  },
  /** The doll if the player wears it (on), else null; the doll is not cleaned. */
  wornDoll = (doll) => (doll?.on ? doll : null),
  // the marks of the cover array of paintDoll: the pixel on top is skin (L or S of a skin layer), or something else
  SKIN_MARK = 1,
  OTHER_MARK = 2;
/**
 * Paints a layer into pixels (W × W RGBA) with a palette, and marks each painted pixel in cover (SKIN_MARK or OTHER_MARK).
 * Letters with no colour in the palette are skipped; 's' is painted as 'S', and only over skin. Options:
 * - skin: mark the layer's L and S pixels as skin;
 * - x0, x1: paint only the layer's columns x0 to x1;
 * - alt, altPal: where alt (a mask) is set, take the colours from altPal (two-tone hair);
 * - onSkin: paint only over skin; fit: paint only where the layer fit (the face) has L, S or D;
 * - dx, dy: move the layer;
 * - tilt: move the left part (x up to 17) down and the right part (x from 25) up by tilt; shrug: move both up by shrug;
 *   sway: move the rows from 36 down (in the layer) right by sway.
 */
function paintLayer(
  pixels,
  cover,
  layer,
  palette,
  {
    skin: markSkin = false,
    x0 = 0,
    x1 = W - 1,
    alt: altMask = null,
    altPal: altPalette = null,
    onSkin = false,
    fit: fitLayer = null,
    dx = 0,
    dy = 0,
    tilt = 0,
    shrug = 0,
    sway = 0,
  } = {},
) {
  for (let y = 0, index = 0; y < W; y++)
    for (let x = 0; x < W; x++, index++) {
      const fromY = y - dy - (x <= 17 ? tilt - shrug : x >= 25 ? -tilt - shrug : 0),
        fromX = x - dx - (fromY >= 36 ? sway : 0);
      if (fromX < 0 || fromY < 0 || fromX >= W || fromY >= W) continue;
      const from = fromY * W + fromX;
      let code = layer[from];
      if (!code || fromX < x0 || fromX > x1) continue;
      // 115 is 's', 83 'S', 76 'L', 68 'D'
      if (code === 115) {
        if (cover[index] !== SKIN_MARK) continue;
        code = 83;
      } else if (
        (onSkin && cover[index] !== SKIN_MARK) ||
        (fitLayer && fitLayer[from] !== 76 && fitLayer[from] !== 83 && fitLayer[from] !== 68)
      )
        continue;
      const color = (altMask && altMask[from] ? altPalette : palette)[code];
      if (!color) continue;
      const offset = index * 4;
      ((pixels[offset] = color[0]),
        (pixels[offset + 1] = color[1]),
        (pixels[offset + 2] = color[2]),
        (pixels[offset + 3] = 255),
        (cover[index] = markSkin && (code === 76 || code === 83) ? SKIN_MARK : OTHER_MARK));
    }
}
/**
 * A hair layer with what a hat hides cut away: all rows above hat.top; below it, for a hat with inside (the hood) every pixel
 * outside the columns hat.side, else in the first 4 rows the pixels outside hat.side widened by one column per row. A kept
 * pixel whose upper neighbour was cut, where the hat's g does not paint that neighbour, becomes '4' (a deep shadow line at the
 * cut) unless it is outline. A hat without top leaves the layer as it is.
 */
function cutHairForHat(layer, hat) {
  if (!hat.top) return layer;
  const kept = new Uint8Array(CELLS),
    [left, right] = hat.side;
  for (let y = hat.top, index = y * W; y < W; y++)
    for (let x = 0; x < W; x++, index++) {
      if (!layer[index]) continue;
      const depth = y - hat.top;
      (hat.inside ? x < left || x > right : depth < 4 && (x < left - depth || x > right + depth)) || (kept[index] = layer[index]);
    }
  // 107 is 'k', 52 is '4'
  for (let i = W; i < CELLS; i++) kept[i] && !kept[i - W] && layer[i - W] && !hat.g[i - W] && kept[i] !== 107 && (kept[i] = 52);
  return kept;
}
/**
 * The tips of a hair layer, for two-tone hair: in each column, every unbroken run of hair that ends at or below fromRow gets
 * its lowest third (0.32 of its length, at least 3 pixels) set to 1 in the mask.
 */
function tipsMask(layer, fromRow) {
  const mask = new Uint8Array(CELLS);
  for (let x = 0; x < W; x++)
    for (let bottom = W - 1; bottom >= 0; bottom--) {
      if (!layer[bottom * W + x]) continue;
      let top = bottom;
      for (; top > 0 && layer[(top - 1) * W + x];) top--;
      if (bottom >= fromRow) {
        const tipLength = Math.max(3, Math.round((bottom - top + 1) * 0.32));
        for (let y = Math.max(top, bottom - tipLength + 1); y <= bottom; y++) mask[y * W + x] = 1;
      }
      bottom = top;
    }
  return mask;
}
const hairCache = new Map();
/**
 * The hair layers under a hat, cached by hair and hat id (never emptied: there are only so many pairs): [back, front, back
 * tips, front tips]. The tips masks start at row 26 behind the head and at row 22 in front.
 */
function hairLayers(hair, hat) {
  const key = hair.id + '/' + hat.id;
  let layers = hairCache.get(key);
  return (
    layers ||
      ((layers = [
        cutHairForHat((hat.top && hair.hatBack) || hair.back || EMPTY, hat),
        cutHairForHat((hat.top && hair.hatFront) || hair.front || EMPTY, hat),
      ]),
      layers.push(tipsMask(layers[0], 26), tipsMask(layers[1], 22)),
      hairCache.set(key, layers)),
    layers
  );
}
/**
 * The palette of a pose's arms for a top. Sleeves are in the top colour (the second one with sleeve2); a bare arm is in skin.
 * - '1234', the upper arm: bare with sleeve 'none';
 * - '5678', the forearm: in the sleeve with sleeve 'long' only;
 * - '90', the cuff: two shades of the sleeve, or of the other top colour with cuff; the bare wrist when the sleeve is not long;
 * - 'H', the end of the sleeve: the sleeve colour when long; when short, the second colour with hem, else the sleeve's deep
 *   shadow; skin with no sleeve.
 */
function armsPalette(top, topRamp, top2Ramp, skinRamp) {
  const palette = makePalette(['LSDV', skinRamp]),
    sleeveRamp = top.sleeve2 ? top2Ramp : topRamp,
    bareRamp = [skinRamp[0], skinRamp[0], skinRamp[1], skinRamp[3]],
    sleeve = top.sleeve || 'long',
    setColors = (letters, colors) => {
      for (let i = 0; i < letters.length; i++) palette[letters.charCodeAt(i)] = colors[i];
    };
  (setColors('1234', sleeve === 'none' ? bareRamp : sleeveRamp), setColors('5678', sleeve === 'long' ? sleeveRamp : bareRamp));
  const cuffRamp = top.cuff ? (top.sleeve2 ? topRamp : top2Ramp) : sleeveRamp;
  return (
    setColors('90', sleeve === 'long' ? [cuffRamp[top.cuff ? 1 : 2], cuffRamp[top.cuff ? 2 : 3]] : [skinRamp[0], skinRamp[1]]),
    (palette[charCode('H')] =
      sleeve === 'long' ? sleeveRamp[1] : sleeve === 'short' ? (top.hem ? top2Ramp[1] : sleeveRamp[3]) : skinRamp[0]),
    palette
  );
}
/**
 * Paints a doll (cleaned first; DEFAULT_DOLL when input is not an object) as a W × W front picture: RGBA pixels in a
 * Uint8ClampedArray, on a background '#rrggbb' or transparent. Back to front: back hair, hat back, back arm, body, top, 'body'
 * extras, front arm, top over, 'neck' extras, face, 'skin' extras, eyes, mouth, 'face' extras, front hair, 'hair' extras, hat,
 * 'top' extras, then the pose's over arm. The head layers move by the pose's head, the body layers by its tilt, shrug, sway.
 */
function paintDoll(input, background = null) {
  const doll = cleanDoll(input) || cleanDoll(DEFAULT_DOLL),
    pixels = new Uint8ClampedArray(CELLS * 4),
    cover = new Uint8Array(CELLS);
  if (background) {
    const rgb = hexToRgb(background);
    for (let i = 0; i < CELLS; i++)
      ((pixels[i * 4] = rgb[0]), (pixels[i * 4 + 1] = rgb[1]), (pixels[i * 4 + 2] = rgb[2]), (pixels[i * 4 + 3] = 255));
  }
  const face = partOf('face', doll.face),
    hair = partOf('hair', doll.hair),
    top = partOf('top', doll.top),
    hat = partOf('hat', doll.hat),
    pose = partOf('pose', doll.pose),
    skinRamp = colorRamp(doll.skin, true),
    hairRamp = colorRamp(doll.hairColor),
    topRamp = colorRamp(doll.topColor),
    top2Ramp = colorRamp(doll.top2Color),
    skinPair = ['LSDV', skinRamp],
    skinPalette = makePalette(skinPair),
    hairPalette = makePalette(['1234', hairRamp], ['abcd', topRamp], skinPair),
    topPalette = makePalette(['1234', topRamp], ['abcd', top2Ramp], skinPair),
    armPalette = armsPalette(top, topRamp, top2Ramp, skinRamp),
    hatPalette = makePalette(['1234', colorRamp(doll.hatColor)], ['abcd', colorRamp(doll.hat2Color)], skinPair),
    [hairBack, hairFront, hairBackTips, hairFrontTips] = hairLayers(hair, hat),
    hair2Palette = doll.hair2Color ? makePalette(['1234', colorRamp(doll.hair2Color)], ['abcd', topRamp], skinPair) : null,
    extras = doll.extras.map((extra) => ({
      X: partOf('extra', extra.id),
      R: colorRamp(extra.color),
    })),
    headShift = pose.head
      ? {
          dx: pose.head[0],
          dy: pose.head[1],
        }
      : {},
    bodyShift = {
      tilt: pose.tilt | 0,
      shrug: pose.shrug | 0,
      sway: pose.sway | 0,
    },
    // paints the doll's extras whose at is layerName ('top' when they have none)
    paintExtras = (layerName) => {
      for (const { X: part, R: ramp } of extras) {
        if ((part.at || 'top') !== layerName) continue;
        const palette = makePalette(['1234', ramp], ['abcd', top2Ramp], skinPair);
        // a tint extra: '1', '2' and '3' (codes 49-51) are skin mixed toward the extra's colour
        (part.tint &&
          ((palette[49] = mixRgb(skinRamp[0], ramp[1], part.tint * 0.55)),
          (palette[50] = mixRgb(skinRamp[0], ramp[1], part.tint)),
          (palette[51] = mixRgb(skinRamp[1], ramp[1], part.tint))),
          paintLayer(pixels, cover, part.g, palette, {
            ...(part.body ? bodyShift : headShift),
            onSkin: !!part.skin,
            fit: part.fit ? face.g : null,
          }));
      }
    };
  // a tie ('r', 'R' in the top) is blue on a top of strong red (hue under 30 or over 330, saturation over 0.35), else red
  if (top.tie) {
    const [hue, sat] = rgbToHsv(hexToRgb(doll.topColor)),
      tieRamp = colorRamp(sat > 0.35 && (hue < 30 || hue > 330) ? '#2f4fbf' : '#d0303c');
    ((topPalette[charCode('r')] = tieRamp[1]), (topPalette[charCode('R')] = tieRamp[2]));
  }
  (paintLayer(pixels, cover, hairBack, hairPalette, {
    ...headShift,
    alt: hair2Palette && hairBackTips,
    altPal: hair2Palette,
  }),
    hat.back && paintLayer(pixels, cover, hat.back, hatPalette, headShift),
    pose.back && paintLayer(pixels, cover, pose.back, armPalette, bodyShift),
    paintLayer(pixels, cover, BODY, skinPalette, {
      ...bodyShift,
      skin: true,
    }),
    paintLayer(pixels, cover, top.g, topPalette, bodyShift),
    paintExtras('body'),
    pose.front && paintLayer(pixels, cover, pose.front, armPalette, bodyShift),
    top.over && paintLayer(pixels, cover, top.over, topPalette, bodyShift),
    paintExtras('neck'),
    paintLayer(pixels, cover, face.g, skinPalette, {
      ...headShift,
      skin: true,
    }),
    paintExtras('skin'));
  const eyes = partOf('eyes', doll.eyes),
    mouth = partOf('mouth', doll.mouth),
    facePalette = makePalette(skinPair),
    // the iris colours of an eye colour: [dark ('e'), light ('E')]
    eyeColors = (hex) => {
      const [hue, sat, value] = rgbToHsv(hexToRgb(hex));
      return [hsvToRgb(hue, Math.min(0.7, sat), Math.min(0.6, Math.max(0.3, value))), hsvToRgb(hue, sat * 0.7, Math.min(1, value + 0.3))];
    },
    setEyeColors = (palette, colors) => ((palette[charCode('e')] = colors[0]), (palette[charCode('E')] = colors[1]), palette);
  return (
    setEyeColors(facePalette, eyeColors(doll.eyeColor)),
    // the brows: the hair's deep shadow, a little toward the skin's
    (facePalette[charCode('B')] = mixRgb(hairRamp[3], skinRamp[3], 0.4)),
    // with eye2Color, eyeColor only left of column 22 and eye2Color from it
    paintLayer(pixels, cover, eyes.g, facePalette, {
      ...headShift,
      x1: doll.eye2Color ? 21 : W - 1,
    }),
    doll.eye2Color &&
      paintLayer(pixels, cover, eyes.g, setEyeColors(facePalette.slice(), eyeColors(doll.eye2Color)), {
        ...headShift,
        x0: 22,
      }),
    paintLayer(pixels, cover, mouth.g, facePalette, headShift),
    paintExtras('face'),
    paintLayer(pixels, cover, hairFront, hairPalette, {
      ...headShift,
      alt: hair2Palette && hairFrontTips,
      altPal: hair2Palette,
    }),
    paintExtras('hair'),
    hat.g && paintLayer(pixels, cover, hat.g, hatPalette, headShift),
    paintExtras('top'),
    pose.over && paintLayer(pixels, cover, pose.over, armPalette, bodyShift),
    pixels
  );
}
// the background of the doll's face portrait (paintDoll(doll, PORTRAIT_BLUE))
const PORTRAIT_BLUE = '#93bbec',
  /** The doll's walking strip (dollstrip.js stripOf: STRIP_W × STRIP_H RGBA pixels), for the cleaned doll or DEFAULT_DOLL. */
  paintDollStrip = (doll) => stripOf(cleanDoll(doll) || cleanDoll(DEFAULT_DOLL)),
  /** The colours of the doll's arms, { sleeve, shade, hand } as '#rrggbb' (dollstrip.js armsOf), as for paintDollStrip. */
  dollArms = (doll) => armsOf(cleanDoll(doll) || cleanDoll(DEFAULT_DOLL));
export {
  DEFAULT_DOLL,
  EXTRAS,
  EYES,
  FACES,
  HAIR,
  HATS,
  HEAD_BOX,
  MAX_EXTRAS,
  MEGA_KEY,
  MOUTHS,
  PALETTE,
  PART,
  PORTRAIT_BLUE,
  POSES,
  SKINS,
  STRIP_H,
  STRIP_W,
  SUPPORTERS,
  TOPS,
  W,
  cleanDoll,
  dollArms,
  dollKey,
  paintDoll,
  paintDollStrip,
  supOf,
  supUrl,
  wornDoll,
};
