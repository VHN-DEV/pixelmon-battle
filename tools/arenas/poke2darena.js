// Makes the pictures of the six arenas from poke2darena.com (used with its owner's permission; the originals are not in git) for
// engine patch 41-picture-arenas. The site draws each arena once, wide. From it:
//   <key>-wide.webp     the picture itself, with more of what surrounds the arena on every side, fading into one tone: our camera sees
//                       further out than theirs;
//   <key>-upright.webp  the arena for a phone held upright: the floor turned (its left end at the bottom, as the engine turns a battle:
//                       patch 28), what stands round it (trees, posts, columns) still upright, put together from the picture's own pieces.
//
// Run from the repository root:  node tools/arenas/poke2darena.js <folder with grass.png, forest.png, seaside.png, volcanic.png, ice.png, ruins.png> [key ...]
// It writes public/assets/arena/poke2darena/*.webp and prints the FLOORS table that patch 41's prelude.js holds.
const fs = require('node:fs');
const path = require('node:path');
const { readPng, writePng } = require('../sprites/png');
const { launchChrome } = require('../../tests/browser/chrome');
const { startTestServer } = require('../../tests/browser/test-server');

const OUT = path.join(__dirname, '..', '..', 'public', 'assets', 'arena', 'poke2darena');
/** The scale the pictures are kept at: a battle's floor is at most this many px long on nearly every arena (480, half as much again in 2D). */
const FLOOR_LENGTH = 960;
/** How much is added round a picture, and over how much of that it fades to the arena's tone, px of the original. */
const ADDED = 300;
const FADE = 130;
/** An open sky's sides melt into what stands beside it over this many px. */
const SKY_EDGE = 90;
/** Two pieces of a border are joined over this many px, along the line where they differ least. */
const JOIN = 90;
const QUALITY = 0.88;

/**
 * Each arena in its original picture, px. top, bottom: the floor's far and near edge; left, right: its sides, [at the far edge, at the
 * near one] (the floor is drawn a little wider near you); reach: how far the floor goes on past its sides, there with things on it that
 * must not turn; bands: how much of each edge (left, top, right, bottom) is mirrored again and again to go on outside, or plain: a piece
 * of bare ground [x, y, w, h] laid there instead, and sky: above the picture between two x, a colour; tone: what all that fades to;
 * middle: half the width of the piece kept at the middle of the far and near borders (stairs, a bridge); ring: the centre circle
 * [x, y, rx, ry], drawn again on the turned floor so that it does not stand on end; upright: squares of the floor [x, y, half] that must
 * not turn with it (rocks, glyphs).
 */
const ARENAS = {
  grass: { top: 155, bottom: 838, left: [92, 80], right: [1445, 1463], bands: [34, 60, 34, 60], tone: [24, 74, 44], middle: 300 },
  forest: {
    top: 137,
    bottom: 822,
    left: [108, 108],
    right: [1486, 1486],
    bands: [60, 56, 60, 40],
    tone: [10, 46, 34],
    ring: [794, 470, 187, 114],
  },
  seaside: {
    top: 122,
    bottom: 800,
    left: [126, 72],
    right: [1466, 1520],
    bands: [36, 60, 36, 44],
    tone: [22, 118, 196],
    middle: 130,
    ring: [793, 469, 238, 168],
  },
  volcanic: {
    top: 141,
    bottom: 822,
    left: [112, 86],
    right: [1478, 1508],
    bands: [40, 60, 40, 60],
    tone: [70, 16, 12],
    middle: 130,
    ring: [794, 490, 207, 146],
    upright: [
      [190, 221, 80],
      [1402, 221, 80],
      [170, 742, 80],
      [1424, 742, 80],
      [425, 225, 45],
      [285, 680, 50],
      [382, 675, 36],
      [1087, 305, 45],
      [1150, 570, 48],
      [1415, 555, 48],
      [1272, 682, 52],
    ],
  },
  ice: {
    top: 124,
    bottom: 884,
    left: [114, 90],
    right: [1474, 1500],
    bands: [40, 60, 40, 36],
    tone: [214, 232, 248],
    ring: [794, 488, 160, 131],
    sky: [170, 1416, [112, 172, 250]],
  },
  ruins: {
    top: 124,
    bottom: 856,
    left: [172, 172],
    right: [1400, 1400],
    reach: 70,
    tone: [186, 152, 82],
    middle: 150,
    plain: [730, 912, 126, 74],
    upright: [
      [794, 468, 236],
      [445, 255, 76],
      [1143, 262, 72],
      [250, 470, 70],
      [1323, 472, 77],
      [450, 685, 74],
      [1140, 685, 80],
    ],
  },
};

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

/** A picture made by asking for each pixel's colour. */
function paint(width, height, colourAt) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0, i = 0; y < height; y++)
    for (let x = 0; x < width; x++, i += 4) {
      const [r, g, b] = colourAt(x, y);
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = 255;
    }
  return { width, height, data };
}
const pixel = ({ width, height, data }, x, y) => {
  const i = (clamp(Math.floor(y), 0, height - 1) * width + clamp(Math.floor(x), 0, width - 1)) * 4;
  return [data[i], data[i + 1], data[i + 2]];
};
const difference = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);

/** Outside [0, size) a strip `band` px wide at that edge is mirrored again and again. */
function mirrored(at, size, before, after) {
  if (at >= 0 && at < size) return at;
  const band = at < 0 ? before : after,
    out = at < 0 ? -at - 1 : at - size,
    step = out % (2 * band),
    into = step < band ? step : 2 * band - 1 - step;
  return at < 0 ? into : size - 1 - into;
}

/** Bare ground without end: a piece of it laid side by side, each time turned over another way so that no pattern shows. */
function tiled(picture, [left, top, width, height], x, y) {
  const column = Math.floor(x / width),
    row = Math.floor(y / height),
    turn = (Math.imul(column, 73856093) ^ Math.imul(row, 19349663)) >>> 3;
  const dx = x - column * width,
    dy = y - row * height;
  return pixel(picture, left + (turn & 1 ? width - 1 - dx : dx), top + (turn & 2 ? height - 1 - dy : dy));
}

/** A picture with ADDED px more on every side, fading to the arena's tone. source: the original, which the arena's pieces are given in. */
function widen(picture, source, { bands = [], tone, plain, sky }) {
  const [left, top, right, bottom] = bands,
    skyEnd = sky && picture.width - (source.width - sky[1]);
  return paint(picture.width + 2 * ADDED, picture.height + 2 * ADDED, (x, y) => {
    const px = x - ADDED,
      py = y - ADDED;
    const out = Math.hypot(Math.max(0, -px, px - picture.width + 1), Math.max(0, -py, py - picture.height + 1));
    if (!out) return pixel(picture, px, py);
    const colour = plain
      ? tiled(source, plain, px, py)
      : pixel(picture, mirrored(px, picture.width, left, right), mirrored(py, picture.height, top, bottom));
    const faded = colour.map((c, i) => lerp(c, tone[i], Math.min(1, out / FADE)));
    if (!sky || py >= 0) return faded;
    const open = clamp(Math.min(px - sky[0], skyEnd - px) / SKY_EDGE, 0, 1);
    return faded.map((c, i) => lerp(c, lerp(sky[2][i], tone[i], Math.min(1, out / ADDED)), open));
  });
}

/** The picture with its floor made a rectangle: x0..x1 at every height (the borders beside it moved, not stretched). */
function squareFloor(picture, { top, bottom, left, right }) {
  const x0 = Math.round((left[0] + left[1]) / 2),
    x1 = Math.round((right[0] + right[1]) / 2);
  const image = paint(picture.width, picture.height, (x, y) => {
    const t = clamp((y - top) / (bottom - top), 0, 1),
      l = lerp(left[0], left[1], t),
      r = lerp(right[0], right[1], t);
    if (x < x0) return pixel(picture, Math.abs(l - (x0 - x)), y);
    if (x < x1) return pixel(picture, lerp(l, r, (x - x0) / (x1 - x0)), y);
    const from = r + (x - x1);
    return pixel(picture, from < picture.width ? from : 2 * picture.width - 1 - from, y);
  });
  return { image, x0, x1 };
}

/**
 * Pieces of one length laid over each other along a line, each joined to the one before where the two differ least.
 * @param {{ at: number, length: number, colourAt: (along: number, across: number) => number[] }[]} pieces  at: where each begins; in order
 * @param {number} across  how wide the line is
 * @returns {(along: number, across: number) => number[]}
 */
function joinPieces(pieces, across) {
  const seams = pieces.slice(1).map((piece, i) => {
    const before = pieces[i],
      start = piece.at,
      width = before.at + before.length - start;
    // the cheapest path through the overlap, from one side of the line to the other
    const cost = [],
      cheapest = [];
    for (let row = 0; row < across; row++) {
      cost.push(new Float64Array(width));
      cheapest.push(new Int32Array(width));
      for (let k = 0; k < width; k++) {
        const here = difference(before.colourAt(start + k - before.at, row), piece.colourAt(k, row));
        let from = k;
        if (row) for (const j of [k - 1, k + 1]) if (j >= 0 && j < width && cost[row - 1][j] < cost[row - 1][from]) from = j;
        cheapest[row][k] = from;
        cost[row][k] = here + (row ? cost[row - 1][from] : 0);
      }
    }
    const cut = new Int32Array(across);
    cut[across - 1] = cost[across - 1].indexOf(Math.min(...cost[across - 1]));
    for (let row = across - 1; row > 0; row--) cut[row - 1] = cheapest[row][cut[row]];
    return cut.map((k) => k + start);
  });
  return (along, row) => {
    let i = 0;
    while (i < seams.length && along >= seams[i][row]) i++;
    return pieces[i].colourAt(along - pieces[i].at, row);
  };
}

/** The arena turned for a phone held upright. */
function turnUpright(picture, arena) {
  const { top, bottom, ring, upright = [], middle = 0 } = arena,
    { image, x0, x1 } = squareFloor(picture, arena);
  const floorWidth = bottom - top,
    floorHeight = x1 - x0,
    leftWidth = x0,
    rightWidth = image.width - x1,
    width = leftWidth + floorWidth + rightWidth;
  /** Where a point of the original's floor is on the squared one. */
  const squared = (x, y) => {
    const t = (y - top) / (bottom - top),
      l = lerp(arena.left[0], arena.left[1], t),
      r = lerp(arena.right[0], arena.right[1], t);
    return [x0 + ((x - l) / (r - l)) * floorHeight, y];
  };
  /** How far outside the ring a point is (inside: negative), along the line from its middle; and that line's direction. */
  const offRing = (x, y, [cx, cy, rx, ry]) => {
    const angle = Math.atan2((y - cy) / ry, (x - cx) / rx),
      ex = cx + Math.cos(angle) * rx,
      ey = cy + Math.sin(angle) * ry;
    return { angle, off: Math.hypot(x - cx, y - cy) - Math.hypot(ex - cx, ey - cy) };
  };
  const RING_HALF = 9,
    RUBBED_HALF = 14;
  const ringAt = ring && [...squared(ring[0], ring[1]), ring[2], ring[3]];
  /** The squared floor with its ring rubbed out: the floor a little further in is put over it. */
  const bare = (x, y) => {
    if (!ringAt) return pixel(image, x, y);
    const { angle, off } = offRing(x, y, ringAt);
    if (Math.abs(off) > RUBBED_HALF || Math.abs(x - ringAt[0]) < 12) return pixel(image, x, y);
    return pixel(image, x - Math.cos(angle) * RUBBED_HALF * 2.2, y - Math.sin(angle) * RUBBED_HALF * 2.2);
  };
  const squares = upright.map(([x, y, half]) => {
    const [sx, sy] = squared(x, y);
    return { sx, sy, half, u: sy - top, v: x1 - 1 - sx };
  });
  /** The turned floor: u across, v down. Its squares stand as in the picture, their edges scattered into the floor round them. */
  const floorAt = (u, v) => {
    for (const { sx, sy, half, u: cu, v: cv } of squares) {
      const inside = half - Math.max(Math.abs(u - cu), Math.abs(v - cv));
      if (inside > 0 && (inside > 10 || (u * 7 + v * 13) % 10 < inside))
        return pixel(image, clamp(sx + u - cu, x0, x1 - 1), clamp(sy + v - cv, top, bottom - 1));
    }
    const colour = bare(x1 - 1 - v, top + u);
    if (!ringAt) return colour;
    // the ring again, lying as wide as it did
    const middleOfRing = [ringAt[1] - top, x1 - 1 - ringAt[0], ringAt[2], ringAt[3]],
      { angle, off } = offRing(u, v, middleOfRing);
    if (Math.abs(off) > RING_HALF) return colour;
    const reach = Math.hypot(Math.cos(angle) * ringAt[2], Math.sin(angle) * ringAt[3]) + off,
      line = Math.atan2(Math.sin(angle) * ringAt[3], Math.cos(angle) * ringAt[2]);
    const drawn = pixel(image, ringAt[0] + Math.cos(line) * reach, ringAt[1] + Math.sin(line) * reach);
    return drawn[0] + drawn[1] + drawn[2] > colour[0] + colour[1] + colour[2] + 24 ? drawn : colour;
  };
  // the sides: the picture's, one length after another down the longer floor
  const count = Math.ceil((floorHeight - JOIN) / (floorWidth - JOIN));
  const side = (from) =>
    joinPieces(
      Array.from({ length: count }, (_, i) => ({
        at: Math.round((i * (floorHeight - floorWidth)) / (count - 1)),
        length: floorWidth,
        colourAt: (along, across) => pixel(image, from + across, top + along),
      })),
      Math.max(leftWidth, rightWidth),
    );
  const leftSide = side(0),
    rightSide = side(x1);
  // the far and near borders: the picture's two corners, and its middle (stairs, a bridge) between them
  const end = (from, height) => {
    const centre = leftWidth + floorWidth / 2,
      half = middle,
      corner = Math.round(centre - half + JOIN / 2),
      rightLength = Math.round(width - centre - half + JOIN / 2);
    const pieces = [{ at: 0, length: corner, colourAt: (along, across) => pixel(image, along, from + across) }];
    if (half)
      pieces.push({
        at: Math.round(centre - half - JOIN / 2),
        length: 2 * half + JOIN,
        colourAt: (along, across) => pixel(image, image.width / 2 - half - JOIN / 2 + along, from + across),
      });
    pieces.push({
      at: width - rightLength,
      length: rightLength,
      colourAt: (along, across) => pixel(image, image.width - rightLength + along, from + across),
    });
    return joinPieces(pieces, height);
  };
  const far = end(0, top),
    near = end(bottom, image.height - bottom);
  const turned = paint(width, top + floorHeight + image.height - bottom, (x, y) => {
    if (y < top) return far(x, y);
    if (y >= top + floorHeight) return near(x, y - top - floorHeight);
    if (x < leftWidth) return leftSide(y - top, x);
    if (x >= leftWidth + floorWidth) return rightSide(y - top, x - leftWidth - floorWidth);
    return floorAt(x - leftWidth, y - top);
  });
  return { picture: turned, floor: { x: leftWidth, y: top, width: floorWidth, height: floorHeight } };
}

/** A picture k times as large (k < 1), each pixel the mean of those it covers. */
function shrink(picture, k) {
  const width = Math.round(picture.width * k),
    height = Math.round(picture.height * k);
  return paint(width, height, (x, y) => {
    const sum = [0, 0, 0];
    let count = 0;
    for (let sy = Math.floor(y / k); sy < Math.max(Math.floor(y / k) + 1, Math.floor((y + 1) / k)); sy++)
      for (let sx = Math.floor(x / k); sx < Math.max(Math.floor(x / k) + 1, Math.floor((x + 1) / k)); sx++) {
        const colour = pixel(picture, sx, sy);
        for (let i = 0; i < 3; i++) sum[i] += colour[i];
        count++;
      }
    return sum.map((total) => total / count);
  });
}

async function toWebpInPage(url, quality) {
  const image = new Image();
  image.src = url;
  await image.decode();
  const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
  canvas.getContext('2d').drawImage(image, 0, 0);
  return canvas.toDataURL('image/webp', quality);
}

async function main(folder, onlyKeys) {
  if (!folder) throw new Error('which folder has the original pictures?');
  fs.mkdirSync(OUT, { recursive: true });
  const server = await startTestServer(),
    chrome = await launchChrome(),
    floors = {};
  try {
    const page = await chrome.newPage();
    await page.goto(`${server.url}/manifest.json`);
    const save = async (name, picture) => {
      const png = path.join(OUT, `${name}.png`);
      writePng(png, picture);
      const url = await page.evaluate(`(${toWebpInPage})('/assets/arena/poke2darena/${name}.png', ${QUALITY})`);
      fs.unlinkSync(png);
      const bytes = Buffer.from(url.split(',')[1], 'base64');
      fs.writeFileSync(path.join(OUT, `${name}.webp`), bytes);
      console.log(`${name}.webp  ${picture.width} x ${picture.height}  ${Math.round(bytes.length / 1024)} KB`);
    };
    for (const [key, arena] of Object.entries(ARENAS)) {
      if (onlyKeys.length && !onlyKeys.includes(key)) continue;
      const original = readPng(path.join(folder, `${key}.png`)),
        { top, bottom, left, right, reach = 0 } = arena;
      const x0 = (left[0] + left[1]) / 2,
        x1 = (right[0] + right[1]) / 2,
        k = FLOOR_LENGTH / (x1 - x0 + 2 * reach);
      const { picture: turned, floor } = turnUpright(original, arena);
      await save(`${key}-wide`, shrink(widen(original, original, arena), k));
      await save(`${key}-upright`, shrink(widen(turned, original, arena), k));
      const box = (x, y, w, h) => [x + ADDED, y + ADDED, w, h].map((value) => Math.round(value * k));
      floors[key] = {
        wide: box(x0 - reach, top, x1 - x0 + 2 * reach, bottom - top),
        upright: box(floor.x - reach, floor.y, floor.width + 2 * reach, floor.height),
      };
    }
  } finally {
    await chrome.close();
    server.stop();
  }
  console.log(JSON.stringify(floors));
}

main(process.argv[2], process.argv.slice(3)).catch((error) => {
  console.error(error);
  process.exit(1);
});
