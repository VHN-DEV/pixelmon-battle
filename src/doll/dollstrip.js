// Draws a trainer doll (its look: skin, hair, hat, top, their colours and extras) as a strip of 12 pixel-art frames of 32×32,
// used by doll.js. Body parts are written as short text specs on a 44×44 grid: parseArt turns them into layers of palette
// letters and drawLayer paints a layer with its outline. Each chosen colour becomes a ramp of shades (makeRamp): highlights
// lean toward yellow, shadows toward blue (toward red for skin).

// the grid (GRID × GRID = CELLS), a #rrggbb test and a parser mirrored over the whole grid: none of them is used
const GRID = 44,
  HEX_COLOR = /^#[0-9a-f]{6}$/,
  CELLS = 1936,
  fullArt = (...specs) => parseArt(43, ...specs);
/**
 * Parses pixel-art specs into a 44×44 layer of letter codes (0: empty). Each line reads `C| rows:cols ...`: C is the letter
 * painted ('.' erases), `|` paints every listed pixel and `~` only pixels already painted (shading); `Cm|` also paints
 * column mirrorAt - col. Rows and columns are numbers or ranges (a-b); a row part can list several columns, comma-separated.
 */
function parseArt(mirrorAt, ...specs) {
  const cells = new Uint8Array(1936);
  for (const line of specs.join(`
`).split(`
`)) {
    const match = /^\s*(\S)(m?)([|~])\s*(.*)$/.exec(line);
    if (!match) continue;
    const code = match[1] === '.' ? 0 : match[1].charCodeAt(0),
      mirrored = !!match[2],
      overlay = match[3] === '~';
    for (const range of match[4].trim().split(/\s+/)) {
      if (!range) continue;
      const [rows, cols] = range.split(':'),
        [rowFrom, rowTo = rowFrom] = rows.split('-').map(Number);
      for (const span of cols.split(',')) {
        const [colFrom, colTo = colFrom] = span.split('-').map(Number);
        for (let row = rowFrom; row <= rowTo; row++)
          for (let col = colFrom; col <= colTo; col++)
            if (!(col < 0 || row < 0 || col >= 44 || row >= 44))
              for (const column of mirrored ? [col, mirrorAt - col] : [col])
                (!overlay || cells[row * 44 + column]) && (cells[row * 44 + column] = code);
      }
    }
  }
  return cells;
}
// an empty layer
const EMPTY = new Uint8Array(1936);
/** A spec shading (`~`) every every-th pixel along the diagonals of a rectangle (not used). */
function diagonalSpec(char, rowFrom, rowTo, colFrom, colTo, every, offset = 0) {
  let spec = `${char}~`;
  for (let row = rowFrom; row <= rowTo; row++) {
    const cols = [];
    for (let col = colFrom; col <= colTo; col++) (col + row * 2 + offset) % every === 0 && cols.push(col);
    cols.length && (spec += ` ${row}:${cols.join(',')}`);
  }
  return spec;
}
/** A seeded linear congruential generator: each call gives the next number in [0, 1]. */
const lcg = (seed) => () => (seed = (Math.imul(seed, 1103515245) + 12345) & 2147483647) / 2147483647;
/** A spec shading (`~`) random pixels of a rectangle, each with chance density: the stubble of the buzz cut. */
function speckleSpec(char, rowFrom, rowTo, colFrom, colTo, density, seed) {
  const rng = lcg(seed);
  let spec = `${char}~`;
  for (let row = rowFrom; row <= rowTo; row++) for (let col = colFrom; col <= colTo; col++) rng() < density && (spec += ` ${row}:${col}`);
  return spec;
}
/** A spec of small light and dark marks in staggered rows, like knitting (not used). */
function staggeredSpec(rowFrom, rowTo, colFrom, colTo, seed, colLimit = 99) {
  const rng = lcg(seed);
  let light = '1~',
    dark = '4~';
  for (let row = rowFrom; row <= rowTo; row += 3)
    for (let col = colFrom + (((row - rowFrom) / 3) % 2 ? 2 : 0); col <= colTo; col += 4) {
      const atCol = col + Math.floor(rng() * 2),
        atRow = row + Math.floor(rng() * 2);
      (atCol < colLimit && (light += ` ${atRow}:${atCol}-${atCol + 1}`), (dark += ` ${atRow + 1}:${atCol + 2} ${atRow + 2}:${atCol + 1}`));
    }
  return (
    light +
    `
` +
    dark
  );
}
/** A copy of a layer moved by (dx, dy); pixels moved off the grid are dropped. */
const shiftLayer = (layer, dx, dy) => {
    const shifted = new Uint8Array(1936);
    for (let row = 0; row < 44; row++)
      for (let col = 0; col < 44; col++) {
        const code = layer[row * 44 + col],
          toCol = col + dx,
          toRow = row + dy;
        code && toCol >= 0 && toRow >= 0 && toCol < 44 && toRow < 44 && (shifted[toRow * 44 + toCol] = code);
      }
    return shifted;
  },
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
/** [hue, saturation, value] as [r, g, b] (0-255); saturation and value are clamped to 0-1. */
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
  return [Math.round((red + base) * 255), Math.round((green + base) * 255), Math.round((blue + base) * 255)];
}
/** A hue turned toward target by at most maxStep degrees, the short way round. */
const hueToward = (hue, target, maxStep) => {
    const delta = ((target - hue + 540) % 360) - 180;
    return hue + Math.sign(delta) * Math.min(Math.abs(delta), maxStep);
  },
  rampCache = new Map();
/**
 * The ramp of a #rrggbb colour (cached): 7 shades, 0 and 1 highlights, 2 the colour itself, 3 to 6 shadows (5 the darkest).
 * skin: shadows lean toward red instead of blue.
 */
function colorRamp(hex, skin = false) {
  const key = hex + (skin ? 's' : '');
  let ramp = rampCache.get(key);
  return (ramp || (rampCache.size > 400 && rampCache.clear(), rampCache.set(key, (ramp = makeRamp(hex, skin)))), ramp);
}
/** Builds a ramp; a grey gets a slight blue so that its shades still have a hue. */
function makeRamp(hex, skin) {
  let [hue, sat, value] = rgbToHsv(hexToRgb(hex));
  (sat < 0.12 && ((hue = 232), (sat = value < 0.4 ? 0.22 : 0.05 + sat * 0.5)), (value = Math.min(0.97, Math.max(0.24, value))));
  const shadowHue = skin ? 352 : 262,
    lightHue = 46,
    lighter = (amount, step) =>
      hsvToRgb(hueToward(hue, lightHue, step), sat * (1 - amount * 0.7), value + (1 - value) * amount + (value < 0.5 ? amount * 0.22 : 0)),
    darker = (valueScale, step, satGain) => hsvToRgb(hueToward(hue, shadowHue, step), sat + (1 - sat) * satGain, value * valueScale);
  return skin
    ? [
        lighter(0.7, 6),
        lighter(0.4, 4),
        hsvToRgb(hue, sat, value),
        darker(0.87, 8, 0.12),
        darker(0.73, 12, 0.2),
        darker(0.4, 16, 0.22),
        darker(0.56, 14, 0.24),
      ]
    : [
        lighter(0.7, 14),
        lighter(0.36, 8),
        hsvToRgb(hue, sat, value),
        darker(0.78, 10, 0.1),
        darker(0.6, 18, 0.18),
        darker(0.3, 26, 0.24),
        darker(0.44, 22, 0.24),
      ];
}
// the fixed colours of the art letters: k outline, w white, g grey, r red, q dark red, y yellow, o orange, n green, u light blue
const OUTLINE = [32, 26, 44],
  FIXED_COLORS = {
    k: OUTLINE,
    w: [244, 246, 252],
    g: [200, 206, 224],
    r: [200, 62, 76],
    q: [140, 36, 62],
    y: [250, 214, 90],
    o: [214, 150, 50],
    n: [84, 164, 80],
    u: [150, 208, 240],
  },
  // the letters of the ramps: '0'-'7' the main colour (MAIN_CHARS), '_abcdef' the second colour, '_LSDEVX' the skin
  // (RAMP_CHARS is not used)
  RAMP_CHARS = '0123456',
  SECOND_CHARS = '_abcdef',
  SKIN_CHARS = '_LSDEVX';
/** Gives the letters chars the colours colors, in order, in a palette. */
function setColors(palette, chars, colors) {
  for (let index = 0; index < chars.length; index++) palette[chars.charCodeAt(index)] = colors[index];
}
// the outline letter of each letter at code × 2: the outer edge (next to nothing) and, at + 1, the inner edge (next to
// another part already drawn)
const EDGE_OF = new Uint8Array(256 * 2),
  edgeTable = EDGE_OF;
for (const [chars, outer, inner] of [
  ['01234', '5', '6'],
  ['abcd', 'e', 'f'],
  ['LSD', 'V', 'X'],
  ['E', 'V', 'X'],
])
  for (const char of chars)
    ((edgeTable[char.charCodeAt(0) * 2] = outer.charCodeAt(0)), (edgeTable[char.charCodeAt(0) * 2 + 1] = inner.charCodeAt(0)));
// the lighter outline letter of the top and upper-left edges (drawLayer with sel)
const LIT_EDGE_OF = new Uint8Array(256);
for (const [chars, lit] of [
  ['01234', '7'],
  ['abcd', 'H'],
  ['LSDE', 'Y'],
])
  for (const char of chars) LIT_EDGE_OF[char.charCodeAt(0)] = lit.charCodeAt(0);
// what each pixel of a frame holds (0: nothing); KIND_UNUSED is not used
const KIND_SKIN = 1,
  KIND_SOLID = 2,
  KIND_UNUSED = 2;
/**
 * Paints a layer into a frame: pixels (RGBA) and kinds (what each pixel holds). The layer's letters index palette. With line,
 * the pixels on its edge take their outline letter from edge: the outer one where nothing is drawn yet, the inner one over
 * other parts; with sel, the top and upper-left edges take a lighter one. under: another layer that counts as this one for the
 * edges; halo: draws a one-pixel outline around the layer too; x0..x1: the columns drawn; alt: pixels that use altPal instead.
 */
function drawLayer(
  pixels,
  kinds,
  layer,
  palette,
  {
    line = true,
    kind = KIND_SOLID,
    under = null,
    halo = false,
    x0 = 0,
    x1 = 43,
    alt = null,
    altPal = null,
    edge = EDGE_OF,
    sel = false,
  } = {},
) {
  let colors = palette;
  if (halo)
    for (let row = 0, index = 0; row < 44; row++)
      for (let col = 0; col < 44; col++, index++) {
        if (layer[index] || col < x0 - 1 || col > x1 + 1) continue;
        const neighbour =
          (col > 0 && layer[index - 1]) ||
          (col < 43 && layer[index + 1]) ||
          (row > 0 && layer[index - 44]) ||
          (row < 43 && layer[index + 44]);
        if (!neighbour) continue;
        const color = colors[edge[neighbour * 2 + (kinds[index] ? 1 : 0)] || 53];
        if (!color) continue;
        const offset = index * 4;
        ((pixels[offset] = color[0]),
          (pixels[offset + 1] = color[1]),
          (pixels[offset + 2] = color[2]),
          (pixels[offset + 3] = 255),
          (kinds[index] = KIND_SOLID));
      }
  for (let row = 0, index = 0; row < 44; row++)
    for (let col = 0; col < 44; col++, index++) {
      let code = layer[index];
      if (!code || col < x0 || col > x1) continue;
      if ((alt && (colors = alt[index] ? altPal : palette), line && !halo && edge[code * 2])) {
        const openLeft = col > 0 && !layer[index - 1] && !(under && under[index - 1]),
          openRight = col < 43 && !layer[index + 1] && !(under && under[index + 1]),
          openUp = row > 0 && !layer[index - 44] && !(under && under[index - 44]),
          openDown = row < 43 && !layer[index + 44] && !(under && under[index + 44]);
        if (openLeft || openRight || openUp || openDown) {
          const outer =
            (openLeft && !kinds[index - 1]) ||
            (openRight && !kinds[index + 1]) ||
            (openUp && !kinds[index - 44]) ||
            (openDown && !kinds[index + 44]);
          code =
            outer &&
            sel &&
            LIT_EDGE_OF[code] &&
            ((openUp && !kinds[index - 44]) || (openLeft && !kinds[index - 1] && row < 17)) &&
            !(openDown && !kinds[index + 44])
              ? LIT_EDGE_OF[code]
              : edge[code * 2 + (outer ? 0 : 1)];
        }
      }
      const color = colors[code];
      if (!color) continue;
      const offset = index * 4;
      ((pixels[offset] = color[0]),
        (pixels[offset + 1] = color[1]),
        (pixels[offset + 2] = color[2]),
        (pixels[offset + 3] = 255),
        (kinds[index] = kind === KIND_SKIN ? (code === 83 || code === 76 ? KIND_SKIN : KIND_SOLID) : kind));
    }
}
/** Paints color on the skin pixels right under a layer, a cast shadow (not used). */
function shadeBelow(pixels, kinds, layer, color) {
  for (let index = 0; index < 1892; index++)
    if (layer[index] && !layer[index + 44] && kinds[index + 44] === KIND_SKIN) {
      const offset = (index + 44) * 4;
      ((pixels[offset] = color[0]), (pixels[offset + 1] = color[1]), (pixels[offset + 2] = color[2]), (kinds[index + 44] = KIND_SOLID));
    }
}
/**
 * The tips of a layer: the lowest third (3 pixels at least) of each column's run that reaches fromRow. A second hair colour
 * paints them.
 */
function tipsMask(layer, fromRow) {
  const mask = new Uint8Array(1936);
  for (let col = 0; col < 44; col++)
    for (let bottom = 43; bottom >= 0; bottom--) {
      if (!layer[bottom * 44 + col]) continue;
      let top = bottom;
      for (; top > 0 && layer[(top - 1) * 44 + col];) top--;
      if (bottom >= fromRow) {
        const length = Math.max(3, Math.round((bottom - top + 1) * 0.32));
        for (let row = Math.max(top, bottom - length + 1); row <= bottom; row++) mask[row * 44 + col] = 1;
      }
      bottom = top;
    }
  return mask;
}
/** A palette (letter code → [r, g, b]): the fixed colours, then the [letters, colours] pairs. */
const makePalette = (...pairs) => {
    const palette = new Array(128);
    for (const letter in FIXED_COLORS) palette[letter.charCodeAt(0)] = FIXED_COLORS[letter];
    for (const [chars, colors] of pairs) setColors(palette, chars, colors);
    return palette;
  },
  charCode = (char) => char.charCodeAt(0),
  // the strip: 12 frames of 32×32 side by side
  STRIP_W = 384,
  STRIP_H = 32,
  // parses specs on the 32-pixel frame, mirrored around its column 15
  art = (...specs) => parseArt(30, ...specs),
  // a layer flipped left to right within a frame
  mirrorFrame = (layer) => {
    const mirrored = new Uint8Array(1936);
    for (let row = 0; row < 32; row++) for (let col = 0; col < 31; col++) mirrored[row * 44 + 30 - col] = layer[row * 44 + col];
    return mirrored;
  },
  // limb letters, each with its own colour and outline letters (LIMB_EDGES, 128 + slot × 2): s sleeve, v forearm, p hips,
  // z their shade, j legs, m shoes, x the middle of the torso
  LIMB_CHARS = 'svpzjmx',
  LIMB_EDGES = EDGE_OF.slice();
for (let index = 0; index < LIMB_CHARS.length; index++) {
  const code = LIMB_CHARS.charCodeAt(index),
    slot = index === 3 ? 2 : index;
  ((LIMB_EDGES[code * 2] = 128 + slot * 2), (LIMB_EDGES[code * 2 + 1] = 129 + slot * 2));
}
// the body parts: ARM (the front view's arm) and its mirror; FRONT_BODY (front and back views) and SIDE_BODY with a pose per walk
// phase; the heads and eyes of the front and side views
const ARM = art('K| 22:9 23:8 24-25:7 26:8-10', 's| 22:10 23:9-10', 'v| 24:9-10', 'S| 24:8 25:8-9', 'W| 25:10'),
  ARM_MIRRORED = mirrorFrame(ARM),
  WALK_LEGS = art('K| 26:10,20 27:11-15,19 28:15,19 29:15,19 30:16-18', 'p| 26:11-19', 'z~ 26:17-19', 'j| 27-28:16-18', 'm| 29:16-18'),
  FRONT_BODY = {
    torso: art('2| 22-26:11-19', 'x| 22-25:14-16', '1~ 23:12-13 24:12', '3~ 23-25:18 26:15-18 25:17'),
    legs: [
      art('K| 27:10,20 28:10,13-17,20 29:11-12,18-19', 'p| 27:11-19', 'z~ 27:17-19', 'Z| 27:15', 'm| 28:11-12,18-19'),
      WALK_LEGS,
      mirrorFrame(WALK_LEGS),
    ],
  },
  SIDE_BODY = {
    torso: art('2| 22-25:11-18', 'x| 22-25:17', '1~ 23:15-16', '3~ 25:12-14 23-24:12'),
    arms: [
      art('W| 22-24:12 26:13-14', 's| 22-24:13-14', 'S| 25:13-14', 'V| 25:12,15'),
      art('W| 22-23:12 24:11 26:11-12', 's| 22-23:13-14 24:12-13', 'S| 25:11-12', 'V| 25:10,13'),
      art('W| 22-23:12 24:13', 's| 22-23:13-14 24:14-15', 'S| 25:15-16', 'V| 25:14 26:15-16'),
    ],
    legs: [
      art('K| 26:11,18 27:12,18 28:12,19 29:13-18', 'p| 26:12-17 27:13-17', 'z~ 26:12-13 27:13', 'm| 28:13-18'),
      art(
        'p| 25:12-17 26:12-17',
        'z~ 25-26:12-13',
        'K| 25:11,18 26:10-11,18-19 27:9,14-15,20 28:8,13,16,21 29:9-12,17-20',
        'j| 27:10-13,16-19',
        'm| 28:9-12,17-20',
      ),
      art(
        'p| 25:12-17 26:13-17',
        'z~ 25:12-13 26:13',
        'K| 25:11,18 26:9-12,18 27:9,12,18 28:10-13,19 29:14-18',
        'j| 27:13-17',
        'm| 28:14-18 27:10-11',
      ),
    ],
  },
  HEAD_FRONT = art(
    'S| 8:12-18 9:10-20 10:9-21 11-16:8-22 17-19:9-21 20:10-20 21:11-19 22:13-17',
    'D~ 19:10,20 20:19 21:15 22:13-17 17:10-11 18:20',
  ),
  HEAD_SIDE = art('S| 8:12-17 9:10-19 10-11:10-21 12-19:10-22 20:11-22 21:13-20 22:13-16', 'D~ 20:12-14 21:13-16 22:13-16'),
  EYES_FRONT = art('i| 18:13,17', 'k| 19:13,17', 'w| 19:12,18', 'g| 18:12,18'),
  EYE_SIDE = art('i| 18:18', 'k| 19:18', 'w| 19:19', 'g| 18:19'),
  // the pieces hairstyles are built from, each per view (f front, s side, b back): cap, fringe, len, top, tail and tone
  HAIR_PARTS = {
    cap: {
      full: {
        f: '2| 7:12-18 8:10-20 9:9-21 10:8-22 11-14:7-23 15-16:8-22',
        s: '2| 7:12-17 8:10-19 9:9-21 10:9-22 11-14:8-23 15-16:8-22 17:8-14 18:8-13 19:8-12 20:9-11',
        b: '2| 7:12-18 8:10-20 9:9-21 10:8-22 11-14:7-23 15-17:8-22 18-19:9-21 20:10-20',
      },
      curly: {
        f: '2| 6:11-14,16-19 7:9-21 8:7-23 9:6-24 10:7-24 11-13:6-24 14:6-25 15:7-24 16:6-23 17:6-9,21-24 18:7-9,21-23 19:8,22',
        s: '2| 6:11-14,16-18 7:9-20 8:8-22 9-10:7-23 11-14:7-24 15-16:7-23 17:7-15 18:6-14 19:7-13 20:8-12 21:9-11',
        b: '2| 6:11-14,16-19 7:9-21 8:7-23 9:6-24 10:7-24 11-13:6-24 14:6-25 15-17:7-24 18:6-23 19:7-22 20:9-21',
      },
      big: {
        f: '2| 4:11-14,16-19 5:8-22 6:6-24 7:5-25 8-9:4-26 10:5-26 11-14:4-26 15:4-25 16:5-26 17:4-9,21-26 18:5-8,22-25 19:6-8,22-24',
        s: '2| 4:11-14,16-18 5:8-21 6:6-23 7-9:5-25 10:5-24 11-16:5-25 17:5-15 18:5-14 19:6-13 20:7-12 21:9-11',
        b: '2| 4:11-14,16-19 5:8-22 6:6-24 7:5-25 8-9:4-26 10:5-26 11-17:4-26 18:5-25 19:7-23 20:9-21',
      },
      buzz: {
        f: '2| 8:12-18 9:10-20 10:9-21 11-14:8-22 15:8-9,21-22 16:8,22',
        s: '2| 8:12-17 9:10-19 10:10-21 11-14:10-22 15:10-17 16:10-15 17:10-13 18:10-12',
        b: '2| 8:12-18 9:10-20 10:9-21 11-16:8-22 17:9-21 18:10-20',
      },
    },
    fringe: {
      spiky: {
        f: `2| 17:8-11,14-15,19-22 18:8-9,15,21-22 19:8
2| 6:14-16 5:15`,
        s: `2| 17:15-17,20-22 18:15,22
2| 6:14-16 5:15`,
      },
      straight: {
        f: '2| 17:8-22 18:8,22',
        s: '2| 17:15-22 18:15',
      },
      part: {
        f: `.| 15:15 16:14-16
2| 17:8-11,19-22 18:8-9,21-22 19:8,22`,
        s: `.| 16:21-22
2| 17:15-16,22 18:15`,
      },
      swept: {
        f: `.| 16:19-21 15:20
2| 17:8-17,22 18:8-13 19:8-9`,
        s: '2| 17:15-22 18:15,19-22 19:21-22',
      },
      emo: {
        f: '2| 17:8-9,13-22 18:8,15-22 19:17-22 20:19-21',
        s: '2| 17:15-22 18:15,17-22 19:19-22',
      },
      none: {
        f: '.| 15:11-19 16:9-21',
        s: '.| 15:21-23 16:19-22',
      },
    },
    len: [
      {},
      {
        f: '2| 17-20:7-9,21-23 21:8-9,21-22',
        s: '2| 17-21:7-13 22:8-11',
        b: '2| 18-20:7-23 21:8-22 22:9-21',
      },
      {
        f: '2| 17-22:7-9,21-23 23:7-8,22-23 24:7,23',
        s: '2| 17-22:7-12 23:7-11 24:8-9,11',
        b: '2| 18-20:7-23 21-22:8-22 23:9-21 24:9-11,14-16,19-21',
      },
      {
        f: '2| 17-19:7-9,21-23 20-25:6-8,22-24 26:6-7,23-24 27:7,23',
        s: '2| 17-25:7-12 26:7-8,10-12 27:8,11',
        b: '2| 18-20:7-23 21-24:8-22 25:9-21 26:9-12,14-17,19-21 27:10-11,15-16,20',
      },
      {
        f: '2| 17-19:7-9,21-23 20-27:5-8,22-25 28:5-7,23-25 29:6,24',
        s: '2| 17-27:6-12 28:6-8,10-12 29:7,11',
        b: '2| 18-20:7-23 21-26:7-23 27:8-22 28:8-11,13-17,19-22 29:9-10,14-16,20-21',
      },
    ],
    top: {
      spikes: {
        f: '2| 4:17-18 5:16-19 6:11-13,16-20 7:10-21 11:5-6 12:4-6 13:6 9:23 10:23-24 14:24-25 15:24',
        s: '2| 4:15-16 5:14-17 6:10-12,14-18 7:9-20 12:6-7 13:5-7 14:7 17:6-7 18:5-7 19:7',
        b: '2| 4:12-13 5:11-14 6:10-14,17-19 7:9-20 11:24-25 12:24-26 13:24 9:7 10:6-7 14:5-6 15:6',
      },
      mohawk: {
        f: `2| 2:15 3:14-16 4-8:13-17
1~ 4-7:14
3~ 5-8:16`,
        s: `2| 2:13-17 3:11-19 4-7:10-21 8:11-20
1~ 3:13-16 4:11-14
4~ 5-7:13 5-7:16 5-7:19`,
        b: `2| 2:15 3:14-16 4-14:13-17 15-17:14-16
1~ 4-9:14
3~ 5-14:16`,
      },
      buns: {
        f: `2| 5:8-10,20-22 6-7:7-11,19-23 8:8-10,20-22
1~ 6:8-9,20-21
3~ 7:10,22`,
        s: `2| 5:10-13 6-7:9-14 8:10-13
1~ 6:10-11
3~ 7:13`,
      },
      topbun: {
        f: `2| 3:14-16 4-5:13-17 6:14-16
1~ 4:14-15
3~ 5:16`,
        s: `2| 3:11-13 4-5:10-14 6:11-13
1~ 4:11-12
3~ 5:13`,
      },
      ahoge: {
        f: '5| 6:15 5:15-16 4:17-18 5:19',
        s: '5| 6:14 5:14-15 4:16-17 5:18',
        b: '5| 6:15 5:14-15 4:12-13 5:11',
      },
    },
    tail: {
      pony: {
        f: '2| 10:23-24 11-15:24-25 16:25',
        s: `2| 9:6-8 10:4-7 11-16:3-6 17-18:4-6 19:5
b| 9-10:8
3~ 13-18:5`,
        b: `2| 11:13-17 12-19:12-18 20-21:13-17 22:14-16 23:15
b| 10:13-17
4~ 12-19:12,18
1~ 12-16:14
3~ 14-21:16-17`,
      },
      twin: {
        f: `2| 11:5-6,24-25 12-18:4-6,24-26 19-20:5-6,24-25 21:5,25
b| 10:6,24
3~ 14-20:6 14-20:26`,
        s: `2| 12:10-13 13-19:10-14 20:11-13 21:12
b| 11:11-12
4~ 13-19:10,14`,
      },
      side: {
        f: `2| 11:5-6 12-19:4-6 20:5-6 21:5
b| 10:6`,
        s: `2| 12:10-13 13-19:10-14 20:11-13 21:12
b| 11:11-12
4~ 13-19:10,14`,
        b: `2| 11:24-25 12-19:24-26 20:24-25 21:25
b| 10:24`,
        rightOnly: 1,
      },
      low: {
        f: `2| 20-24:21-23 25:22-23 26:22
b| 19:21-23`,
        s: `2| 19:8-10 20-25:7-9 26:7-8 27:8
b| 18:9-10`,
        b: `2| 20-25:13-17 26:14-16 27:15
b| 19:13-17
4~ 20-25:13,17`,
      },
      braids: {
        f: `2| 18-25:6-7,23-24
4~ 20:6-7,23-24 23:6-7,23-24
b| 26:6-7,23-24`,
        s: `2| 18-25:11-13
4~ 20:11-13 23:11-13
b| 26:11-13`,
        b: `2| 20-25:10-11,19-20
4~ 22:10-11,19-20
b| 26:10-11,19-20`,
      },
      drills: {
        f: `2| 11:5-6,24-25 12-13:3-6,24-27 14:4-6,24-26 15-16:3-6,24-27 17:4-6,24-26 18-19:3-6,24-27 20:4-6,24-26 21-22:3-6,24-27 23:4-5,25-26
4~ 14:4-6,24-26 17:4-6,24-26 20:4-6,24-26
1~ 12:4,25 15:4,25 18:4,25 21:4,25
b| 10:6,24`,
        s: `2| 12-13:9-13 14:10-12 15-16:9-13 17:10-12 18-19:9-13 20:10-12 21-22:9-13 23:10-11
4~ 14:10-12 17:10-12 20:10-12
1~ 12:10 15:10 18:10 21:10
b| 11:11-12`,
      },
    },
    tone: {
      f: `1~ 5:9-10 6:8-10 8:11-14 9:10-14 10:9-12 11:9-11 12:9
3~ 9:20 10:20-21 11-14:21-22 15:19-21 16:17-21 17:19-22 18-29:23-25 20-29:8
4~ 13:13 14:12-13 12:18`,
      s: `1~ 8:12-15 9:11-15 10:10-13 11:9-11
3~ 14-16:9-11 17-21:8-9 12-15:22-23 16:18-21 22-29:8-9
4~ 12:14 13:13-14`,
      b: `1~ 5:9-10 6:8-10 8:11-14 9:10-14 10:9-12 11:9-11 12:9
3~ 9:20 10:20-21 11-14:21-22 15-17:19-21 18-20:19-21 21-29:19-22
4~ 14-16:11 15-17:17`,
    },
  };
// tops and tails without a back view use the front one
for (const group of [HAIR_PARTS.top, HAIR_PARTS.tail]) for (const part of Object.values(group)) part.b || (part.b = part.f);
// each hairstyle as [cap, fringe, length, top, tail, detail] (bald: no hair)
const HAIRSTYLES = {
    short: ['full', 'spiky', 0, '', '', 'short'],
    spiky: ['full', 'spiky', 0, 'spikes'],
    swept: ['full', 'swept', 0, '', '', 'wave'],
    bob: ['full', 'straight', 1, '', '', 'bob'],
    long: ['full', 'part', 3],
    ponytail: ['full', 'spiky', 0, '', 'pony'],
    twintails: ['full', 'spiky', 0, '', 'twin'],
    buns: ['full', 'part', 0, 'buns'],
    curly: ['curly', 'spiky', 0],
    buzz: ['buzz', 'none', 0],
    mohawk: ['buzz', 'none', 0, 'mohawk'],
    bald: null,
    slick: ['full', 'none', 0, '', '', 'slick'],
    emo: ['full', 'emo', 0],
    hime: ['full', 'straight', 3, '', '', 'hime'],
    wavy: ['full', 'swept', 3, '', '', 'wavy'],
    braids: ['full', 'part', 0, '', 'braids'],
    sidetail: ['full', 'spiky', 0, '', 'side'],
    afro: ['big', 'none', 0],
    undercut: ['full', 'swept', 0, '', '', 'shaved'],
    bedhead: ['full', 'spiky', 0, 'spikes', '', 'ahoge'],
    lowpony: ['full', 'spiky', 0, '', 'low'],
    topbun: ['full', 'spiky', 0, 'topbun'],
    pixie: ['full', 'swept', 0, '', '', 'pixie'],
    curtain: ['full', 'part', 2],
    dreads: ['full', 'straight', 2, '', '', 'locks'],
    cornrows: ['buzz', 'none', 0, '', '', 'rows'],
    wolf: ['full', 'spiky', 2, 'spikes', '', 'wolf'],
    drills: ['full', 'straight', 0, '', 'drills'],
    verylong: ['full', 'part', 4, '', '', 'ahoge'],
  },
  HAIR_DETAILS = {
    short: {
      f: '2| 12:6 13:5-6 14:6 10:23 11:24 12:24',
      s: '2| 13:7 14:6-7 18:7 19:6-7 20:8',
      b: `2| 12:6 13:5-6 14:6 10:23 11:24 12:24
.| 20:12-13,17-18 19:9,21`,
    },
    wave: {
      f: `2| 6:13-19 5:15-18 4:17
1~ 6:14-16 5:15-16
2| 15:23 16:23-24 17:23`,
      s: `2| 6:13-19 5:14-18 4:16-17 15:23 16:23-24 17:23-24
1~ 6:14-16`,
      b: `2| 6:13-19 5:15-18 4:17
.| 20:10-12,19-20 19:9`,
    },
    slick: {
      f: `.| 14:13-17
2| 6:13-17
4~ 9-12:12 8-11:15 9-12:18`,
      s: `.| 14:21-23 13:23
2| 12-18:7 19:7-8 20:8
4~ 9:12-16 11:10-15 13:9-13`,
      b: `2| 21:11-19 22:13-17
4~ 12-19:11 10-20:15 12-19:19`,
    },
    bob: {
      f: `2| 17-21:6-9,21-24
3~ 21:7-8,22-23`,
      s: `2| 17-21:6-13
3~ 21:7-12`,
      b: `.| 22:7-23
2| 18-21:6-24
3~ 21:7-23`,
    },
    hime: {
      f: '2| 18-20:9-10,20-21',
      s: '2| 18-20:14-15',
    },
    wavy: {
      f: '2| 20-21:5,25 24-25:5,25',
      s: '2| 20-21:6 24-25:6',
      b: '2| 22-23:7,23 26:7,23',
    },
    shaved: {
      f: `.| 11-14:7,23
3~ 12-16:8-9,21-22
2| 6:12-18
1~ 6:13-16`,
      s: `3~ 16-21:8-14 15:8-11
2| 6:12-17`,
      b: `.| 11-14:7,23
3~ 14-20:8-22
2| 6:12-18`,
    },
    ahoge: HAIR_PARTS.top.ahoge,
    pixie: {
      f: `2| 6:12-14 5:13
.| 18:8-9,21-22 19:8,22`,
      s: '.| 19:8-13 20:9-12 21:10-11 18:8-9',
      b: '.| 19:9-21 20:10-20 18:8,22 17:7,23',
    },
    wolf: {
      f: '2| 23:5,25 24:5-6,24-25',
      s: '2| 23:6 24:6-7',
      b: '2| 23:7,23 24:6-8,22-24',
    },
    locks: {
      f: '4~ 9-16:10,13,17,20 18-23:8,22',
      s: '4~ 9-16:11,14,17,20 17-23:9,11',
      b: '4~ 9-23:10,13,17,20',
    },
    rows: {
      f: '4~ 9-14:11,13,17,19 8-14:15',
      s: '4~ 9-14:12,15,18',
      b: '4~ 9-18:11,13,15,17,19',
    },
  },
  // layers made once: hairstyles (h), clothing overlays (o) and hair under a hat (u)
  layerCache = new Map();
/**
 * The layers of a hairstyle per view: f, s, b, and sl, the side view drawn mirrored (it leaves out tails that only hang on one
 * side, rightOnly).
 */
function hairLayers(style) {
  let layers = layerCache.get('h' + style);
  if (!layers) {
    const recipe = HAIRSTYLES[style];
    layers = {};
    for (const view of ['f', 's', 'sl', 'b']) {
      const source = view === 'sl' ? 's' : view;
      if (!recipe) {
        layers[view] = EMPTY;
        continue;
      }
      const [cap, fringe, length, top, tail, detail] = recipe,
        specs = [HAIR_PARTS.cap[cap][source]];
      (source !== 'b' && specs.push(HAIR_PARTS.fringe[fringe][source] || ''),
        HAIR_PARTS.len[length][source] && specs.push(HAIR_PARTS.len[length][source]),
        top && specs.push(HAIR_PARTS.top[top][source]),
        tail && !(view === 'sl' && HAIR_PARTS.tail[tail].rightOnly) && specs.push(HAIR_PARTS.tail[tail][source]),
        specs.push(HAIR_PARTS.tone[source]),
        detail && HAIR_DETAILS[detail][source] && specs.push(HAIR_DETAILS[detail][source]),
        cap === 'buzz' && specs.push(speckleSpec('3', 8, 19, 8, 22, 0.3, 7)),
        (cap === 'big' || cap === 'curly') &&
          specs.push(
            source === 's'
              ? `1~ 7:10-13 6:11-12 10:8-10 9:9-10 9:15-18 8:16-17
4~ 9:11-13 12:8-10 11:16-18 14:12-14 13:19-21`
              : `1~ 7:9-12 6:10-11 10:7-9 9:8-9 9:14-17 8:15-16
4~ 9:10-12 12:7-9 11:15-17 14:11-13 12:20-22 15:18-20`,
          ),
        (layers[view] = art(...specs)));
    }
    layerCache.set('h' + style, layers);
  }
  return layers;
}
// hats per view; clip: the hair above this row is hidden under the hat; only: [first column, last column, last row] of the
// only hair kept; flat: no rounded shading and no outline
const HAT_FRONT = '2| 6:12-18 7:10-20 8:9-21 9:8-22 10-16:7-23',
  HAT_SIDE = '2| 6:12-17 7:10-19 8:9-21 9-16:8-23',
  HAT_SHADE = `1~ 7:12-14 8:10-13 9:9-11 10:8-9
3~ 8:20 9:21 10-12:21-22 13-14:19-22`,
  BAND_FRONT = `2| 11-12:7-23
3| 12:8-22
5| 10:8-22 13:7,23`,
  BAND_SIDE = `2| 11-12:8-23
3| 12:9-22
5| 10:9-22`,
  HATS = {
    cap: {
      clip: 17,
      f: art(HAT_FRONT, 'b| 8:13-17 9-12:12-18', 'c~ 11-12:17-18 12:13-16', HAT_SHADE, '3~ 15:8-22 16:17-22'),
      s: art(HAT_SIDE, '2| 15:24-25 16:22-26', 'b| 9-12:17-22', HAT_SHADE, '3~ 15:9-25 16:18-25'),
      b: art(HAT_FRONT, HAT_SHADE, '3~ 15:8-22 16:16-22', 'B~ 14:13-17'),
    },
    backcap: {
      clip: 17,
      f: art(HAT_FRONT, HAT_SHADE, '.| 14:13-17', 'B~ 15:12-18', '3~ 16:16-22'),
      s: art(HAT_SIDE, '2| 15:6-7 16:4-9', HAT_SHADE, '3~ 16:4-9'),
      b: art(HAT_FRONT, '2| 17:8-22', HAT_SHADE, '3~ 16:9-21 17:8-22'),
    },
    newsboy: {
      clip: 17,
      f: art(
        '2| 6:12-18 7:9-21 8:7-23 9-13:6-24 14-16:7-23',
        'B~ 6:15',
        '1~ 7:11-14 8:9-12 9:8-9 10:7',
        '3~ 9-13:22-23 13:17-21 16:9-21',
        '4~ 8-12:19 9-11:11',
      ),
      s: art('2| 6:11-17 7:8-20 8-13:6-23 14:7-24 15:8-25 16:20-26', '1~ 7:10-13 8:8-10', '3~ 10-13:7-8 16:20-26 13:9-14', '4~ 8-12:18'),
      b: art(
        '2| 6:12-18 7:9-21 8:7-23 9-13:6-24 14-16:7-23',
        '1~ 7:11-14 8:9-12 9:8-9',
        '3~ 9-13:22-23 13:17-21 15-16:15-21',
        '4~ 8-12:19 9-11:11',
      ),
    },
    visor: {
      f: art('2| 14-15:7-23 16:6-24', 'B~ 14:8-22', '3~ 16:7-23'),
      s: art('2| 14-15:8-23 15:24-25 16:21-26', 'B~ 14:9-22', '3~ 16:22-25'),
      b: art('2| 14-15:7-23', 'B~ 14:8-22'),
    },
    beanie: {
      clip: 16,
      f: art(
        '2| 6:13-17 7:11-19 8:9-21 9-12:8-22',
        'b| 13-15:7-23 3:14-16 4-5:13-17',
        '1~ 7:12-14 8:10-12 9:9',
        '3~ 9-12:21 9-12:13,17',
        'c~ 15:7-23 14:10,14,18',
      ),
      s: art(
        '2| 6:12-17 7:10-19 8:9-21 9-12:8-22',
        'b| 13-15:8-23 3:13-15 4-5:12-16',
        '1~ 7:11-13 8:10-11',
        '3~ 9-12:9 9-12:13,17',
        'c~ 15:8-23 14:11,15,19',
      ),
    },
    sunhat: {
      clip: 15,
      f: art(
        '2| 6:12-18 7-10:11-19',
        'b| 11:11-19',
        '2| 12:6-24 13:4-26 14:3-27 15:5-25',
        '1~ 7:12-14 13:5-12',
        '3~ 7-10:18 15:5-25 14:20-26',
      ),
    },
    cowboy: {
      clip: 15,
      f: art(
        '2| 5:11-13,17-19 6-10:11-19',
        'b| 11:11-19',
        '2| 12:3-5,25-27 13:3-27 14:4-26 15:7-23',
        '1~ 6:12-13 13:4-11',
        '3~ 6-10:18 5-7:15 15:7-23 14:20-25',
      ),
    },
    bucket: {
      clip: 15,
      f: art(
        '2| 6:12-18 7:10-20 8-11:9-21 12:8-22 13:7-23 14:6-24 15:5-25',
        'B~ 11:10-20',
        '1~ 7:11-13 8:10-11 13:8-12',
        '3~ 8-10:20 15:5-25 14:19-23',
      ),
    },
    tophat: {
      clip: 13,
      f: art('2| 1-9:10-20', 'b| 10-11:10-20', '2| 12:6-24 13:7-23', '1~ 2-9:11-12', '3~ 2-9:19 13:8-22', 'c~ 10-11:19'),
    },
    witch: {
      clip: 13,
      f: art(
        '2| 0:19-21 1:17-21 2:16-19 3:15-18 4:14-18 5:13-18 6:12-18 7:11-19 8-9:10-20',
        'b| 10:9-21',
        'y| 10:14-16',
        '2| 11:6-24 12:3-27 13:5-25',
        '1~ 3:16 4:15 5:14 6:13 7:12 12:4-12',
        '3~ 5-9:17-18 13:5-25',
      ),
    },
    beret: {
      clip: 13,
      f: art('2| 5:14-15 6:10-19 7:7-21 8:6-22 9-11:5-22 12:6-23 13:8-22', 'B~ 13:8-22', '1~ 7:9-13 8:7-10', '3~ 9-12:20-21 12:12-19'),
    },
    bandana: {
      clip: 16,
      f: art(
        '2| 7:12-18 8:10-20 9:9-21 10:8-22 11-15:7-23 12-13:24-25 14:25-26 15:26',
        'B~ 9:12,16,20 11:10,14,18,22 13:12,16,20',
        '1~ 8:11-14 9:10',
        '3~ 15:8-22 11-14:22',
      ),
      s: art(
        '2| 7:12-17 8:10-19 9:9-21 10:9-22 11-15:8-23 12-13:5-7 14:4-6 15:4',
        'B~ 9:11,15,19 11:9,13,17,21 13:11,15,19',
        '1~ 8:11-13',
        '3~ 15:8-23',
      ),
      b: art(
        '2| 7:12-18 8:10-20 9:9-21 10:8-22 11-15:7-23 16:13-17 17:12-14,16-18 18:12,18',
        'B~ 9:12,16,20 11:10,14,18,22 13:12,16,20',
        '1~ 8:11-14',
        '3~ 15:8-22 11-14:22',
      ),
    },
    chef: {
      clip: 14,
      f: art(
        '2| 1:10-13,17-20 2:8-22 3-6:7-23 7:8-22 8:9-21 9-13:9-21',
        'B~ 12:10-20',
        '1~ 2:9-11 3-4:8-9',
        '3~ 2-6:13,18 3-6:22 8:9-21 9-13:20',
      ),
    },
    hood: {
      clip: 13,
      only: [9, 21, 21],
      f: art(
        '2| 6:11-19 7:9-21 8:7-23 9-10:6-24 11-20:5-25 21:6-24 22:8-22',
        '.| 13:12-18 14:10-20 15-20:9-21 21-22:11-19',
        '1~ 7:11-14 8:9-12 9-11:7-8',
        '3~ 9-10:22-23 11-20:23-24 21:20-23',
      ),
      s: art('2| 6:11-18 7:9-20 8:8-22 9-11:6-23 12-14:6-16 15-20:6-13 21:7-13 22:9-13', '1~ 7:11-14 8:9-12', '3~ 15-21:7-8 12:17-23'),
      b: art(
        '2| 6:11-19 7:9-21 8:7-23 9-10:6-24 11-20:5-25 21:6-24 22:8-22',
        '1~ 7:11-14 8:9-12 9-12:7-8',
        '3~ 9-20:22-24 21:9-23 14-20:15',
      ),
    },
    crown: {
      f: art('2| 5:9,15,21 6:9-10,12,14-16,18,20-21 7-9:9-21', 'B~ 8:15', 'A~ 8:11,19', '1~ 7-8:10', '3~ 9:10-20'),
    },
    headband: {
      flat: 1,
      f: art(BAND_FRONT, '1| 11:9-12'),
      s: art(BAND_SIDE, '1| 11:10-13'),
    },
    ribbon: {
      flat: 1,
      f: art(
        BAND_FRONT,
        'e| 4:19-20,23-24 5:18,21-22,25 6:17,25 7:18,21-22,25 8:19-20,23-24',
        'b| 5:19-20,23-24 6:18-24 7:19-20,23-24',
        'c| 6:21-22',
      ),
      s: art(
        BAND_SIDE,
        'e| 4:10-11,14-15 5:9,12-13,16 6:8,16 7:9,12-13,16 8:10-11,14-15',
        'b| 5:10-11,14-15 6:9-15 7:10-11,14-15',
        'c| 6:12-13',
      ),
      b: art(BAND_FRONT, 'e| 4:6-7,10-11 5:5,8-9,12 6:5,13 7:5,8-9,12 8:6-7,10-11', 'b| 5:6-7,10-11 6:6-12 7:6-7,10-11', 'c| 6:8-9'),
    },
    flowers: {
      flat: 1,
      f: art('n| 11:7-23', '5| 13:7,23', '2| 10:8,12,16,20 11:7-9,11-13,15-17,19-21 12:8,12,16,20', 'b| 11:8,12,16,20'),
      s: art('n| 11:8-23', '2| 10:10,14,18,22 11:9-11,13-15,17-19,21-23 12:10,14,18,22', 'b| 11:10,14,18,22'),
    },
    bunny: {
      f: art('2| 0:10,20 1-8:9-11,19-21', 'B~ 2-6:10,20'),
      s: art('2| 0:12,17 1-8:11-13,16-18', 'B~ 2-6:12'),
    },
    goggles: {
      f: art('2| 11-13:7-23 10:9-13,17-21 14:9-13,17-21', 'b| 11-13:9-13,17-21', 'A~ 11:10-11,18-19', '3~ 12:14-16'),
      s: art('2| 11-13:8-23 10:18-22 14:18-22', 'b| 11-13:18-22', 'A~ 11:19-20', '3~ 12:9-17'),
      b: art('2| 11-13:7-23', '3~ 12:8-22', '4~ 11-13:15'),
    },
  };
/** Reshades the 1-2-3 letters of a hat to look round: light on the upper-left inner edge, dark on the lower-right. */
function roundShade(layer) {
  const shaded = layer.slice(),
    filled = (x, y) => x >= 0 && y >= 0 && x < 32 && y < 32 && layer[y * 44 + x];
  let minX = 32,
    maxX = 0,
    minY = 32,
    maxY = 0;
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++)
      filled(x, y) && ((minX = Math.min(minX, x)), (maxX = Math.max(maxX, x)), (minY = Math.min(minY, y)), (maxY = Math.max(maxY, y)));
  const midX = (minX + maxX) / 2,
    midY = (minY + maxY) / 2;
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) {
      const code = layer[y * 44 + x];
      if (code !== 49 && code !== 50 && code !== 51) continue;
      const inside = filled(x - 1, y) && filled(x + 1, y) && filled(x, y - 1) && filled(x, y + 1);
      let shade = 50;
      (inside && x <= midX && y <= midY && (!filled(x - 2, y) || !filled(x, y - 2) || !filled(x - 2, y - 1) || !filled(x - 1, y - 2))
        ? (shade = 49)
        : inside &&
          (x > midX + 1 || y > midY) &&
          (!filled(x + 2, y) || !filled(x, y + 2) || (x > midX + 1 && !filled(x + 3, y))) &&
          (shade = 51),
        (shaded[y * 44 + x] = shade));
    }
  return shaded;
}
// hats get rounded shading (caps and flat ones aside); a missing view uses the front one
for (const [name, hat] of Object.entries(HATS)) {
  if (!/cap|newsboy/.test(name) && !hat.flat) for (const view of ['f', 's', 'b']) hat[view] && (hat[view] = roundShade(hat[view]));
  (hat.s || (hat.s = hat.f), hat.b || (hat.b = hat.f));
}
// OVERLAYS: clothing drawn over the body, listed in a top's over. TOPS: torso (second: in the second colour), sleeve, fore,
// legs, open, over and noArms. EXTRAS: accessories; flat ones are drawn under the hair without outline, neck ones over the
// hair, halo ones last with an outline ring; left ones hide in the side view facing right, cups replace the shape under a hat
// with clip
const OVERLAYS = {
    skirt: {
      f: `K| 26:9,21 27:8,22 28:9-10,20-21
2| 26:10-20 27:9-21
3| 27:10-20 26:18-19
1| 26:11-12`,
      s: `K| 26:10,19 27:9,20
2| 26:11-18 27:10-19
3| 27:11-18`,
    },
    tails: {
      f: `2| 26-27:11-19
3| 27:11-19 26:17-18
4| 27:15`,
      s: `2| 26-27:12-17
3| 27:12-17 26:12`,
      b: `2| 26-27:11-19
3| 27:11-19 26:17-18`,
    },
    hood: {
      f: 'B| 23:14,16',
      s: `K| 20:9-10 21-22:8 23:9-10
2| 21-22:9-10`,
      b: `2| 21:12-18 22:12-18
3| 22:13-17
1| 21:13-14
4| 23:12-18`,
    },
    cloak: {
      f: `K| 22:9,21 23-27:8,22
2| 22:10-20 23-27:9-21
1| 23-24:10-11
3| 27:10-20 23-26:19-20
4| 24-27:15
B| 22:12-18
y| 23:15`,
      s: `K| 22:10,19 23-27:9,20
2| 22:11-18 23-27:10-19
3| 27:11-18 23-26:11
B| 22:12-17`,
      b: `K| 22:9,21 23-27:8,22
2| 22:10-20 23-27:9-21
1| 23-24:10-11
3| 27:10-20 23-26:19-20 24-26:15
B| 22:12-18`,
    },
    bib: {
      f: `p| 24-26:12-18 22-23:13,17
y| 24:13,17`,
      s: 'p| 24-25:12-17 22-23:15',
      b: 'p| 25-26:12-18 22-24:13,17',
    },
    pack: {
      f: 'B| 22-25:13,17',
      s: `K| 21:8-10 22-25:7 26:8-10
b| 22-25:8-10
c| 25:8-10 22-25:10
a| 22:8`,
      b: `d| 21:13-17 22-26:12,18 26:13-17
b| 22-25:13-17
c| 25:13-17
a| 22:13-14
d| 23:13-17`,
    },
    sailor: {
      f: `B| 22:12-18 23:12,18
r| 23-24:15`,
      s: 'B| 22:12-17',
      b: `B| 22-23:12-18
A| 24:13-17
C| 23:12,18`,
    },
    obi: {
      f: `B| 24:12-18
C| 25:12-18`,
      s: `B| 24:12-17
C| 25:12-17`,
      b: `B| 24:12-18 23:14-16
C| 25:12-18`,
    },
    stripe: {
      f: 'B| 24:12-18',
      s: 'B| 24:12-17',
      b: 'B| 24:12-18',
    },
    tie: {
      f: 'r| 22-24:15',
    },
    crop: {
      f: `S| 25-26:12-18
D| 26:12-18`,
      s: 'S| 25:12-17',
      b: `S| 25-26:12-18
D| 26:12-18`,
    },
    number: {
      f: 'B| 23:13-17',
      b: 'B| 23:14-16 24:16 25:15',
      s: 'B| 23:14-16',
    },
    studs: {
      f: 'g| 22:12,18 24:13,17',
      s: 'g| 22:13 24:13',
      b: 'g| 22:12,18 24:14,16',
    },
    frill: {
      f: `B| 22:12-18
A| 23:14,16
r| 23:15`,
      s: 'B| 22:13-17',
      b: 'B| 22:12-18',
    },
    collar: {
      f: '3| 22:12-13,17-18',
      s: '3| 22:12-16',
      b: '3| 22:12-18',
    },
    seam: {
      b: '3| 23-25:15',
    },
    neck: {
      f: `2| 22:13-17
3| 22:13,17`,
      s: '2| 22:13-16',
      b: `2| 22:13-17
3| 22:13,17`,
    },
    belt: {
      f: `g| 25:12-18
y| 25:15`,
      s: 'g| 25:12-17',
      b: 'g| 25:12-18',
    },
    zip: {
      f: `g| 22-25:15
B| 23:12-13,17-18`,
      s: 'B| 23:12-16',
      b: 'B| 23:12-18',
    },
    vee: {
      f: `B| 22:13-17 23:14-16
y| 25:15`,
      b: '3| 22:12-18',
    },
    hem: {
      f: `2| 26:11-19
3| 26:16-19`,
      s: '2| 26:12-17',
      b: `2| 26:11-19
3| 26:16-19`,
    },
    skirt2: {
      f: `K| 26:9,21 27:8,22 28:9-10,20-21
b| 26:10-20 27:9-21
c| 27:10-20 26:18-19`,
      s: `K| 26:10,19 27:9,20
b| 26:11-18 27:10-19
c| 27:11-18`,
      b: `K| 26:9,21 27:8,22 28:9-10,20-21
b| 26:10-20 27:9-21
c| 27:10-20 26:18-19`,
    },
  },
  TOPS = {
    tee: {
      sleeve: 'short',
      over: ['seam'],
    },
    jacket: {
      open: 1,
      over: ['collar'],
    },
    hoodie: {
      over: ['hood'],
    },
    suit: {
      open: 1,
      over: ['tie', 'seam'],
      legs: 'top',
    },
    turtleneck: {
      over: ['stripe', 'neck'],
    },
    dress: {
      sleeve: 'none',
      legs: 'bare',
      over: ['skirt'],
    },
    tank: {
      sleeve: 'none',
      over: ['stripe'],
      legs: 'shorts',
    },
    coat: {
      over: ['tails', 'collar', 'belt'],
    },
    sailor: {
      over: ['sailor'],
      legs: 'second',
    },
    kimono: {
      over: ['tails', 'obi'],
    },
    overalls: {
      torso: 'second',
      sleeve: 'second',
      legs: 'top',
      over: ['bib'],
    },
    labcoat: {
      open: 1,
      over: ['tails', 'seam'],
    },
    jersey: {
      sleeve: 'shortSecond',
      legs: 'shorts2',
      over: ['number'],
    },
    track: {
      legs: 'top',
      fore: 'second',
      over: ['zip', 'neck'],
    },
    vest: {
      sleeve: 'second',
      open: 1,
      over: ['tie', 'seam'],
    },
    cardigan: {
      open: 1,
      over: ['vee', 'hem'],
    },
    hiker: {
      sleeve: 'short',
      legs: 'shorts',
      over: ['pack'],
    },
    punk: {
      open: 1,
      sleeve: 'short',
      over: ['studs', 'collar', 'belt'],
    },
    crop: {
      sleeve: 'none',
      legs: 'shorts',
      over: ['crop'],
    },
    blouse: {
      over: ['frill', 'skirt2'],
      legs: 'bare',
    },
    cloak: {
      over: ['cloak'],
      noArms: 1,
    },
  },
  EXTRAS = {
    glasses: {
      flat: 1,
      f: art('2| 18-19:11,19 18:15'),
      s: art('2| 18-19:17,20 18:14-16'),
    },
    shades: {
      flat: 1,
      f: art('2| 18-19:12-14,16-18 18:11,15,19', '1| 18:12,16'),
      s: art('2| 18-19:17-20 18:13-16', '1| 18:18'),
    },
    monocle: {
      flat: 1,
      f: art('2| 17:17-18 20:17-18 18-19:16,19 21:20'),
    },
    eyepatch: {
      flat: 1,
      left: 1,
      f: art('5| 17:9-21 18-19:16-18', '2| 18:17'),
      s: art('5| 17:13-21 18-19:17-19'),
    },
    mask: {
      flat: 1,
      f: art('2| 20:11-19 21:12-18', '3| 21:13-17'),
      s: art('2| 20:16-21 21:16-20', '3| 20:13-15'),
    },
    beard: {
      flat: 1,
      f: art('2| 20:10,20 21:11-19', '3| 21:13-17'),
      s: art('2| 20:15-17 21:14-20'),
    },
    scarf: {
      neck: 1,
      f: art('2| 22:10-20 23:11-19 24-25:16-17', '3~ 23:12-18'),
      s: art('2| 22:10-18 23:10-17 24-25:10-11', '3~ 23:11-16'),
      b: art('2| 22:10-20 23:11-19 24-25:13-14', '3~ 23:12-18'),
    },
    kerchief: {
      neck: 1,
      f: art('2| 22:12-18 23:13-17 24:15'),
      s: art('2| 22:13-18 23:15-17'),
      b: art('2| 22:12-18 23:14-16'),
    },
    neckgoggles: {
      neck: 1,
      flat: 1,
      f: art('5| 22:11,14-16,19', '2| 23:11-19', 'u| 22:12-13,17-18'),
      s: art('2| 23:12-18', 'u| 22:15-16', '5| 22:14,17'),
      b: art('2| 22:12-18'),
    },
    bow: {
      halo: 1,
      f: art('2| 6:19-20,23-24 7:19-24 8:19-20,23-24', '3| 7:21-22'),
      s: art('2| 5:9-10,13-14 6:9-14 7:9-10,13-14', '3| 6:11-12'),
      b: art('2| 6:6-7,10-11 7:6-11 8:6-7,10-11', '3| 7:8-9'),
    },
    flower: {
      halo: 1,
      f: art('2| 7:21 8:20-22 9:21', 'y| 8:21'),
      s: art('2| 7:11 8:10-12 9:11', 'y| 8:11'),
      b: art('2| 7:9 8:8-10 9:9', 'y| 8:9'),
    },
    earflower: {
      halo: 1,
      f: art('2| 14:23 15:22-24 16:23', 'y| 15:23'),
      b: art('2| 14:7 15:6-8 16:7', 'y| 15:7'),
    },
    catears: {
      halo: 1,
      f: art('2| 4:8,22 5:7-9,21-23 6:7-10,20-23 7:8-10,20-22', 't| 6:8,22'),
      s: art('2| 4:11,18 5:10-12,17-19 6:10-13,16-19'),
    },
    horns: {
      halo: 1,
      f: art('2| 4:7,23 5:7-8,22-23 6:8-9,21-22'),
      s: art('2| 4:19 5:18-19 6:17-18'),
    },
    headphones: {
      halo: 1,
      cups: {
        f: art('2| 12-17:5-7,23-25', '3~ 16-17:5-7,23-25', '1~ 12-13:6,24'),
        s: art('2| 12-15:13-15', '1~ 12:13', '3~ 15:13-15'),
      },
      f: art('2| 5:11-19 6:9-10,20-21 7:8,22 8-11:6,24 12-17:5-7,23-25', '3~ 16-17:5-7,23-25', '1~ 12-13:6,24'),
      s: art('2| 5:12-17 6:11,18 7-11:14 12-15:13-15', '1~ 12:13', '3~ 15:13-15'),
    },
    feather: {
      halo: 1,
      f: art('2| 8:22 7:23 6:23-24 5:24-25 4:25'),
      s: art('2| 7:10 6:9 5:8-9 4:7-8 3:7'),
    },
    hairclip: {
      flat: 1,
      f: art('2| 14:8-9 16:8-9'),
    },
    bandaid: {
      flat: 1,
      f: art('2| 20:14-16'),
    },
    nosestripe: {
      flat: 1,
      f: art('2| 20:11-19'),
    },
    paint: {
      flat: 1,
      f: art('2| 20:10-11,19-20'),
    },
    lollipop: {
      halo: 1,
      f: art('g| 21:17', '2| 20-21:18-19'),
    },
  };
// halo extras (the lollipop aside) show their front from the back too
for (const extra of Object.values(EXTRAS)) !extra.b && extra.halo && extra !== EXTRAS.lollipop && (extra.b = extra.f);
/** A layer moved by (dx, dy), cached per layer. */
const shifted = (layer, dx, dy) => {
  if (!dx && !dy) return layer;
  const key = dx * 8 + dy;
  let byOffset = shifted.c.get(layer);
  byOffset || shifted.c.set(layer, (byOffset = new Map()));
  let moved = byOffset.get(key);
  return (moved || byOffset.set(key, (moved = shiftLayer(layer, dx, dy))), moved);
};
shifted.c = new WeakMap();
const BLACK = [0, 0, 0],
  // a ramp ready to draw: 5 becomes the outline black, 6 and 7 two dark shades between 4 and 5
  withOutline = (ramp) => {
    const outlined = ramp.slice();
    return (
      (outlined[6] = mixRgb(ramp[4], ramp[5], 0.55)),
      (outlined[7] = mixRgb(ramp[4], ramp[5], 0.65)),
      (outlined[5] = BLACK),
      outlined
    );
  },
  MAIN_CHARS = '01234567';
/**
 * Draws a doll (doll.js cleans it first) as a strip of STRIP_W × STRIP_H RGBA pixels: 12 frames of 32×32. Frames 0-5 are the side
 * view (3-5 mirrored, facing the other way), 6-8 the front and 9-11 the back; each view has a standing frame and two walking
 * ones, where the body is one pixel higher.
 */
function stripOf(doll) {
  const strip = new Uint8ClampedArray(STRIP_W * STRIP_H * 4),
    hat = HATS[doll.hat],
    top = TOPS[doll.top] || {},
    hair = hairLayers(hat && hat.clip && doll.hair === 'ponytail' ? 'lowpony' : doll.hair),
    outlinedRamp = (hex) => withOutline(colorRamp(hex)),
    skin = withOutline(colorRamp(doll.skin, true)),
    hairRamp = outlinedRamp(doll.hairColor),
    topRamp = outlinedRamp(doll.topColor),
    top2Ramp = outlinedRamp(doll.top2Color),
    [hue, sat, value] = rgbToHsv(hexToRgb(doll.topColor)),
    // trousers of the "dark" legs: a dark colour near the top colour
    trousersRamp = withOutline(
      makeRamp(
        `#${hsvToRgb(hue + 20, 0.25 + sat * 0.25, value < 0.35 ? 0.55 : 0.34)
          .map((channel) => channel.toString(16).padStart(2, '0'))
          .join('')}`,
        false,
      ),
    ),
    skinPair = [SKIN_CHARS, skin],
    torsoRamp = top.torso === 'second' ? top2Ramp : topRamp,
    sleeve = top.sleeve || 'long',
    sleeveRamp = sleeve === 'none' ? skin : sleeve === 'second' || sleeve === 'shortSecond' ? top2Ramp : torsoRamp,
    forearmRamp = top.fore === 'second' ? top2Ramp : sleeve === 'long' || sleeve === 'second' ? sleeveRamp : skin,
    legs = top.legs || 'dark',
    legsRamp = legs === 'bare' ? skin : legs === 'top' ? topRamp : legs === 'second' || legs === 'shorts2' ? top2Ramp : trousersRamp,
    shinRamp = legs === 'bare' || legs === 'shorts' || legs === 'shorts2' ? skin : legsRamp,
    body = makePalette([MAIN_CHARS, torsoRamp], [SECOND_CHARS, top2Ramp], ['_ABC', top2Ramp], skinPair),
    setLimb = (slot, limbRamp, shade = 2) => {
      ((body[LIMB_CHARS.charCodeAt(slot)] = limbRamp[shade]), (body[128 + slot * 2] = BLACK), (body[129 + slot * 2] = limbRamp[6]));
    };
  (setLimb(0, sleeveRamp),
    setLimb(1, forearmRamp, forearmRamp === skin ? 2 : 3),
    setLimb(2, legsRamp),
    (body[charCode('z')] = legsRamp[3]),
    setLimb(4, shinRamp),
    setLimb(5, legs === 'bare' || doll.top === 'kimono' ? topRamp : top2Ramp, legs === 'bare' || doll.top === 'kimono' ? 3 : 2));
  const innerColor = (top.open ? top2Ramp : torsoRamp)[2];
  ((body[140] = BLACK),
    (body[141] = torsoRamp[6]),
    (body[charCode('K')] = BLACK),
    (body[charCode('W')] = sleeveRamp[6]),
    (body[charCode('Z')] = legsRamp[6]));
  {
    // r and q (the red letters of the art) turn blue on a red top, so details stand out from it
    const [topHue, topSat] = rgbToHsv(hexToRgb(doll.topColor)),
      accentRamp = colorRamp(topSat > 0.35 && (topHue < 30 || topHue > 330) ? '#2f4fbf' : '#d0303c');
    ((body[charCode('r')] = accentRamp[2]), (body[charCode('q')] = accentRamp[4]));
  }
  ((body[charCode('H')] = top2Ramp[7]), (body[charCode('Y')] = skin[7]));
  const overPalette = body.slice();
  for (let index = 0; index < 8; index++) overPalette[MAIN_CHARS.charCodeAt(index)] = topRamp[index];
  const hairPalette = makePalette([MAIN_CHARS, hairRamp], [SECOND_CHARS, topRamp]),
    hair2Palette = doll.hair2Color ? makePalette([MAIN_CHARS, outlinedRamp(doll.hair2Color)], [SECOND_CHARS, topRamp]) : null,
    hat2Ramp = outlinedRamp(doll.hat2Color),
    hatPalette = makePalette([MAIN_CHARS, outlinedRamp(doll.hatColor)], [SECOND_CHARS, hat2Ramp], ['_ABC', hat2Ramp]);
  ((hairPalette[charCode('H')] = topRamp[7]),
    (hatPalette[charCode('H')] = hat2Ramp[7]),
    hair2Palette && (hair2Palette[charCode('H')] = topRamp[7]));
  const headPalette = makePalette(skinPair);
  headPalette[charCode('Y')] = skin[7];
  const eyeRamp = colorRamp(doll.eyeColor),
    eye2Ramp = colorRamp(doll.eye2Color || doll.eyeColor),
    eyePalette = (second) => {
      const palette = makePalette(skinPair),
        irisRamp = second ? eye2Ramp : eyeRamp;
      return (
        (palette[charCode('k')] = BLACK),
        (palette[charCode('i')] = mixRgb(irisRamp[4], [20, 24, 40], 0.5)),
        (palette[charCode('w')] = [240, 240, 255]),
        (palette[charCode('g')] = mixRgb(skin[3], [200, 200, 230], 0.6)),
        palette
      );
    },
    overLayers = (top.over || []).map((name) => {
      let layers = layerCache.get('o' + name);
      if (!layers) {
        layers = {};
        for (const view of ['f', 's', 'b'])
          layers[view] = OVERLAYS[name][view]
            ? art(OVERLAYS[name][view])
            : view === 'b' && name === 'skirt'
              ? art(OVERLAYS[name].f)
              : EMPTY;
        layerCache.set('o' + name, layers);
      }
      return layers;
    }),
    extras = doll.extras
      .map((extra) => ({
        X: EXTRAS[extra.id],
        pal: makePalette([MAIN_CHARS, outlinedRamp(extra.color)]),
      }))
      .filter((extra) => extra.X);
  for (const extra of extras) extra.pal[charCode('t')] = [240, 150, 170];
  const hairFor = (view) => {
      const key = `u${doll.hair}/${doll.hat}/${view}`;
      let cached = layerCache.get(key);
      if (!cached) {
        let layer = hair[view];
        if (hat && (hat.clip || hat.only)) {
          const clipped = new Uint8Array(1936),
            only = hat.only;
          for (let row = 0, index = 0; row < 44; row++)
            for (let col = 0; col < 44; col++, index++)
              layer[index] &&
                row >= (hat.clip || 0) &&
                (!only || (col >= only[0] && col <= only[1] && row <= only[2] && view !== 'b')) &&
                (clipped[index] = layer[index]);
          layer = clipped;
        }
        layerCache.set(key, (cached = [layer, tipsMask(layer, 22)]));
      }
      return cached;
    },
    pixels = new Uint8ClampedArray(1936 * 4),
    kinds = new Uint8Array(1936);
  for (let frame = 0; frame < 12; frame++) {
    const view = frame < 6 ? 's' : frame < 9 ? 'f' : 'b',
      phase = frame % 3,
      flipped = frame >= 3 && frame < 6,
      side = view === 's',
      bob = phase ? -1 : 0;
    (pixels.fill(0), kinds.fill(0));
    // the drawing order: legs, torso, arms (in the side view after the clothing, so in front of it), clothing, head, eyes,
    // flat extras, hair (from the back, a hood or pack after it), neck extras, hat and halo extras
    const draw = (layer, palette, options) =>
      drawLayer(pixels, kinds, shifted(layer, 0, bob), palette, {
        edge: LIMB_EDGES,
        sel: true,
        ...options,
      });
    (drawLayer(pixels, kinds, (side ? SIDE_BODY : FRONT_BODY).legs[phase], body, {
      edge: LIMB_EDGES,
      line: false,
    }),
      (body[charCode('x')] = view === 'b' ? body[50] : innerColor),
      draw((side ? SIDE_BODY : FRONT_BODY).torso, body));
    const drawArms = () => {
        top.noArms ||
          (side
            ? draw(SIDE_BODY.arms[phase], body, {
                line: false,
              })
            : (drawLayer(pixels, kinds, shifted(ARM, 0, phase === 2 ? -1 : 0), body, {
                edge: LIMB_EDGES,
                line: false,
              }),
              drawLayer(pixels, kinds, shifted(ARM_MIRRORED, 0, phase === 1 ? -1 : 0), body, {
                edge: LIMB_EDGES,
                line: false,
              })));
      },
      drawOver = (hoodOrPack) => {
        (top.over || []).forEach((name, index) => {
          name !== 'neck' &&
            (name === 'hood' || name === 'pack') === hoodOrPack &&
            draw(overLayers[index][view], overPalette, {
              line: false,
            });
        });
      };
    (side || drawArms(), drawOver(false), view !== 'b' && drawOver(true), side && drawArms());
    const drawExtras = (filter, optionsOf) => {
      for (const { X: extra, pal: palette } of extras)
        filter(extra) &&
          extra[view] &&
          !(extra.left && side && !flipped) &&
          draw(extra.cups && hat && hat.clip ? extra.cups[view === 'b' ? 'f' : view] : extra[view], palette, optionsOf(extra));
    };
    (draw(side ? HEAD_SIDE : HEAD_FRONT, headPalette),
      (top.over || []).forEach((name, index) => {
        name === 'neck' &&
          draw(overLayers[index][view], overPalette, {
            line: false,
          });
      }),
      view === 'f' &&
        (draw(EYES_FRONT, eyePalette(0), {
          line: false,
          x1: 15,
        }),
        draw(EYES_FRONT, eyePalette(1), {
          line: false,
          x0: 16,
        })),
      side &&
        draw(EYE_SIDE, eyePalette(flipped ? 1 : 0), {
          line: false,
        }),
      view !== 'b' &&
        drawExtras(
          (extra) => extra.flat && !extra.neck,
          () => ({
            line: false,
          }),
        ));
    const [hairLayer, tips] = hairFor(side && flipped ? 'sl' : view);
    (draw(hairLayer, hairPalette, {
      alt: hair2Palette && shifted(tips, 0, bob),
      altPal: hair2Palette,
    }),
      view === 'b' && drawOver(true),
      drawExtras(
        (extra) => extra.neck,
        (extra) => ({
          line: !extra.flat,
        }),
      ),
      hat &&
        draw(hat[view], hatPalette, {
          line: !hat.flat,
        }),
      drawExtras(
        (extra) => extra.halo,
        () => ({
          halo: true,
        }),
      ));
    for (let y = 0; y < 32; y++)
      for (let x = 0; x < 32; x++) {
        const from = (y * 44 + x) * 4,
          to = (y * STRIP_W + frame * 32 + (flipped ? 31 - x : x)) * 4;
        ((strip[to] = pixels[from]),
          (strip[to + 1] = pixels[from + 1]),
          (strip[to + 2] = pixels[from + 2]),
          (strip[to + 3] = pixels[from + 3]));
      }
  }
  return strip;
}
/** The colours of a doll's arms as #rrggbb: sleeve, its shade and the hand. */
function armsOf(doll) {
  const top = TOPS[doll.top] || {},
    sleeve = top.sleeve || 'long',
    skin = colorRamp(doll.skin, true),
    sleeveRamp =
      sleeve === 'none'
        ? skin
        : colorRamp(sleeve === 'second' || sleeve === 'shortSecond' || top.torso === 'second' ? doll.top2Color : doll.topColor),
    toHex = (rgb) => '#' + rgb.map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('');
  return {
    sleeve: toHex(sleeveRamp[2]),
    shade: toHex(sleeveRamp[3]),
    hand: toHex(skin[2]),
  };
}
export { STRIP_H, STRIP_W, armsOf, stripOf };
