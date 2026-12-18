// Pixel-art painting of four more chamber rooms (roompaint.js paints rock and ice): electric, dragon, steel and gigas (the
// Regigigas throne room). THEMES2 holds each room's colours. ROOMS2 holds each room's hooks, which add its look on top of the
// shared painting: they recolour floor, path, wall and rim pixels, paint its props (spikes and mounds become Tesla coils,
// dragon pillars, mirror pillars, stone columns and Regi statues), decorate its walls, and bake and draw its animated lights.
// elekichamber.js, dragochamber.js and gigaschamber.js import THEMES2 and ROOMS2, and call floor, face, rim, spike and mound.
// The battle engine bundle has its own copy of this code for the chamber battle backdrop; only that copy has callers for
// path, decor, assign, grow, prepare, under, over and dotFlicker (the contract is written above ROOMS2).
import {
  hash,
  smooth as valueNoise,
  fbm,
  rng,
  clamp01,
  mix,
  mul as scaleColor,
  ramp,
  dith as dither,
  md as wrap,
  paintMound,
  paintSnowMound,
} from './roompaint.js';
const TAU = Math.PI * 2,
  // Colours of each room: the fields of THEMES in roompaint.js (ramps run from dark to light; 'r,g,b' strings are for CSS
  // rgba()), plus kind (the room's name), shaftA (the engine scales its light shafts' alpha by it) and each room's own colours.
  THEMES2 = {
    electric: {
      kind: 'electric',
      dark: [5, 6, 10],
      floor: [
        [62, 66, 78],
        [70, 74, 86],
        [78, 82, 94],
        [86, 90, 102],
      ],
      worn: [52, 55, 66],
      grain: [138, 142, 156],
      crevice: [16, 17, 23],
      path: [
        [38, 40, 48],
        [44, 46, 54],
        [50, 52, 60],
        [56, 58, 66],
      ],
      pathEdge: [196, 122, 60],
      spark: [255, 240, 150],
      ringCut: [200, 156, 70],
      wall: [
        [7, 8, 12],
        [14, 15, 21],
        [24, 26, 33],
        [36, 38, 47],
        [50, 53, 63],
        [66, 70, 81],
        [86, 90, 102],
      ],
      lip: [118, 122, 136],
      rock: [
        [14, 14, 18],
        [32, 33, 40],
        [52, 53, 62],
        [74, 75, 86],
        [98, 99, 112],
        [138, 140, 154],
      ],
      mound: [
        [16, 16, 20],
        [36, 37, 44],
        [56, 57, 66],
        [76, 78, 88],
        [100, 102, 114],
        [140, 142, 156],
      ],
      panel: [
        [42, 44, 52],
        [50, 52, 60],
        [58, 60, 68],
      ],
      block: [
        [38, 40, 48],
        [48, 50, 58],
        [60, 62, 72],
      ],
      dotHi: [255, 232, 130],
      dot: [206, 166, 64],
      dotLo: [20, 19, 16],
      day: [124, 134, 172],
      warm: [24, 24, 36],
      shaft: [255, 238, 170],
      dust: '#fff0a0',
      glow: '255,214,72',
      aura: '255,220,96',
      dotGlow: [255, 228, 80],
      shaftA: 0.4,
      // copper and brass ramps (coils, pipes, path rails); arc: lightning glow, arcCore: its core; lamp: lamp light
      copper: [
        [78, 38, 18],
        [138, 74, 34],
        [190, 112, 54],
        [236, 164, 96],
      ],
      brass: [
        [96, 72, 26],
        [166, 132, 52],
        [222, 194, 104],
      ],
      arc: '255,236,120',
      arcCore: [255, 255, 236],
      lamp: [255, 226, 96],
    },
    dragon: {
      kind: 'dragon',
      dark: [7, 5, 9],
      floor: [
        [64, 66, 70],
        [72, 74, 78],
        [80, 82, 86],
        [88, 90, 94],
      ],
      worn: [54, 55, 60],
      grain: [124, 130, 128],
      crevice: [18, 14, 18],
      path: [
        [30, 40, 39],
        [34, 46, 44],
        [38, 52, 49],
        [42, 58, 54],
      ],
      pathEdge: [112, 34, 38],
      spark: [96, 176, 148],
      ringCut: [112, 36, 40],
      wall: [
        [9, 7, 11],
        [18, 15, 21],
        [30, 26, 33],
        [44, 40, 47],
        [60, 56, 63],
        [78, 74, 81],
        [100, 96, 103],
      ],
      lip: [122, 118, 122],
      rock: [
        [16, 14, 18],
        [36, 32, 38],
        [58, 54, 60],
        [82, 78, 84],
        [108, 104, 110],
        [148, 144, 148],
      ],
      mound: [
        [18, 15, 19],
        [40, 36, 41],
        [62, 58, 63],
        [84, 80, 85],
        [108, 104, 108],
        [146, 142, 144],
      ],
      panel: [
        [44, 40, 46],
        [52, 48, 54],
        [60, 56, 62],
      ],
      block: [
        [38, 32, 38],
        [50, 42, 48],
        [64, 54, 60],
      ],
      dotHi: [186, 255, 228],
      dot: [84, 184, 154],
      dotLo: [14, 18, 18],
      day: [176, 96, 72],
      warm: [40, 16, 14],
      shaft: [170, 255, 224],
      dust: '#b4ffe4',
      glow: '40,150,124',
      aura: '168,112,255',
      dotGlow: [104, 255, 212],
      shaftA: 0.5,
      // jade, red and bone ramps; rune: glow of the wall runes; wispA, wispB: the two colours of the floating wisps
      jade: [
        [22, 66, 54],
        [38, 108, 86],
        [66, 158, 126],
        [132, 218, 182],
      ],
      red: [
        [64, 12, 16],
        [124, 24, 30],
        [184, 42, 44],
        [232, 92, 80],
      ],
      bone: [
        [84, 74, 60],
        [146, 134, 108],
        [196, 186, 156],
        [234, 226, 200],
      ],
      rune: [112, 255, 214],
      wispA: [84, 236, 204],
      wispB: [176, 120, 255],
    },
    steel: {
      kind: 'steel',
      dark: [8, 10, 14],
      floor: [
        [52, 58, 70],
        [60, 67, 80],
        [69, 77, 91],
        [80, 89, 104],
      ],
      worn: [44, 49, 59],
      grain: [104, 114, 130],
      crevice: [12, 14, 19],
      path: [
        [70, 80, 96],
        [80, 91, 108],
        [92, 104, 122],
        [104, 117, 136],
      ],
      pathEdge: [60, 70, 86],
      spark: [220, 232, 246],
      ringCut: [118, 138, 164],
      wall: [
        [9, 11, 15],
        [18, 21, 27],
        [29, 33, 41],
        [42, 48, 58],
        [58, 65, 78],
        [78, 87, 102],
        [102, 112, 128],
      ],
      lip: [146, 158, 176],
      rock: [
        [10, 12, 16],
        [30, 35, 44],
        [52, 59, 72],
        [80, 90, 106],
        [120, 132, 150],
        [176, 190, 210],
      ],
      mound: [
        [12, 14, 18],
        [32, 37, 46],
        [54, 61, 74],
        [78, 88, 104],
        [110, 122, 140],
        [160, 174, 194],
      ],
      panel: [
        [34, 40, 50],
        [42, 49, 60],
        [50, 58, 70],
      ],
      block: [
        [44, 50, 60],
        [58, 66, 78],
        [74, 84, 98],
      ],
      dotHi: [196, 226, 255],
      dot: [120, 150, 186],
      dotLo: [14, 16, 22],
      day: [150, 170, 200],
      warm: [30, 40, 60],
      shaft: [196, 216, 255],
      dust: '#d6e4ff',
      glow: '150,190,255',
      aura: '150,190,255',
      dotGlow: [170, 215, 255],
      shaftA: 0.85,
      // stain: stains on the floor plates; mirror: ramp of the pillar mirrors; alarm: alarm lights; beam: light beams between mirrors
      stain: [70, 52, 40],
      mirror: [
        [96, 114, 140],
        [150, 170, 196],
        [206, 222, 240],
        [246, 252, 255],
      ],
      alarm: [255, 64, 48],
      beam: '200,228,255',
    },
    gigas: {
      kind: 'gigas',
      dark: [10, 12, 18],
      floor: [
        [150, 156, 164],
        [160, 166, 174],
        [170, 176, 184],
        [180, 186, 194],
      ],
      worn: [128, 134, 144],
      grain: [206, 212, 220],
      crevice: [58, 62, 72],
      path: [
        [176, 178, 180],
        [186, 188, 190],
        [196, 198, 200],
        [206, 208, 210],
      ],
      pathEdge: [140, 140, 140],
      spark: [255, 244, 210],
      ringCut: [176, 150, 84],
      wall: [
        [16, 18, 26],
        [30, 33, 44],
        [48, 52, 64],
        [70, 75, 88],
        [96, 102, 116],
        [124, 130, 144],
        [154, 160, 174],
      ],
      lip: [214, 220, 228],
      rock: [
        [40, 44, 54],
        [86, 92, 104],
        [124, 130, 142],
        [158, 164, 176],
        [190, 196, 206],
        [226, 232, 238],
      ],
      mound: [
        [30, 34, 44],
        [70, 76, 88],
        [108, 114, 126],
        [170, 180, 194],
        [214, 224, 236],
        [242, 248, 254],
      ],
      panel: [
        [96, 102, 114],
        [108, 114, 126],
        [120, 126, 138],
      ],
      block: [
        [102, 108, 120],
        [122, 128, 140],
        [146, 152, 164],
      ],
      dotHi: [255, 246, 214],
      dot: [200, 186, 140],
      dotLo: [44, 46, 56],
      day: [214, 226, 244],
      warm: [26, 30, 40],
      shaft: [214, 230, 255],
      dust: '#f2f8ff',
      glow: '255,236,170',
      aura: '255,226,140',
      dotGlow: [255, 236, 160],
      shaftA: 0.75,
      // frost on floor, walls and columns; gold: path stripe; motifY, motifG: the yellow and green dots of the floor motif
      frost: [228, 238, 248],
      gold: [214, 180, 92],
      motifY: [244, 206, 72],
      motifG: [104, 200, 104],
    },
  },
  /**
   * A soft elliptical glow, width × height px, as a canvas: a radial gradient of rgb ('r,g,b'). stops are [offset, share of
   * alpha] from the centre (0) to the rim (1).
   */
  makeGlowSprite = (
    width,
    height,
    rgb,
    alpha,
    stops = [
      [0, 1],
      [0.5, 0.45],
      [1, 0],
    ],
  ) => {
    const canvas = document.createElement('canvas');
    ((canvas.width = width), (canvas.height = height));
    const context = canvas.getContext('2d');
    context.scale(width / 2, height / 2);
    const gradient = context.createRadialGradient(1, 1, 0, 1, 1, 1);
    for (const [offset, strength] of stops) gradient.addColorStop(offset, `rgba(${rgb},${alpha * strength})`);
    return ((context.fillStyle = gradient), context.fillRect(0, 0, 2, 2), canvas);
  };
/**
 * Bakes glowing pixels into one canvas: a 1 px dot of rgb ('r,g,b') at each [x, y] of points, in a 3 × 3 halo of haloAlpha.
 * @returns {{c: HTMLCanvasElement, x: number, y: number} | null} the canvas and where to draw it; null for no points
 */
function makeDotsSprite(points, rgb, haloAlpha = 0.32) {
  if (!points.length) return null;
  let minX = 1e9,
    minY = 1e9,
    maxX = -1e9,
    maxY = -1e9;
  for (const [x, y] of points)
    ((minX = Math.min(minX, x)), (minY = Math.min(minY, y)), (maxX = Math.max(maxX, x)), (maxY = Math.max(maxY, y)));
  const canvas = document.createElement('canvas');
  ((canvas.width = maxX - minX + 5), (canvas.height = maxY - minY + 5));
  const context = canvas.getContext('2d');
  context.fillStyle = `rgba(${rgb},${haloAlpha})`;
  for (const [x, y] of points) context.fillRect(x - minX + 1, y - minY + 1, 3, 3);
  context.fillStyle = `rgb(${rgb})`;
  for (const [x, y] of points) context.fillRect(x - minX + 2, y - minY + 2, 1, 1);
  return {
    c: canvas,
    x: minX - 2,
    y: minY - 2,
  };
}
/**
 * Fills the pixels of a shape, inside(x, y), within a box with five shades (dark to light): shades[0] on its right and bottom
 * edges, shades[4] on its left and top edges, and shades[3] to shades[1] across the rest from left to right. recolor(x, y,
 * color), if given, may change each pixel's colour.
 */
function fillShaded(painter, left, top, right, bottom, inside, shades, recolor) {
  const { set: set } = painter;
  for (let y = top; y <= bottom; y++)
    for (let x = left; x <= right; x++) {
      if (!inside(x, y)) continue;
      let color;
      if (!inside(x + 1, y) || !inside(x, y + 1)) color = shades[0];
      else if (!inside(x - 1, y) || !inside(x, y - 1)) color = shades[4];
      else {
        const across = (x - left + 0.5) / (right - left + 1);
        color = across < 0.4 ? shades[3] : across < 0.75 ? shades[2] : shades[1];
      }
      (recolor && (color = recolor(x, y, color)), set(x, y, color));
    }
}
// Darkens the two rows under a prop's foot, offset a little to the right, as its shadow.
const paintFootShadow = (painter, baseX, baseY, halfWidth) => {
  const { set: set, get: get } = painter;
  for (let x = Math.round(baseX - halfWidth - 2); x <= Math.round(baseX + halfWidth + 4); x++)
    (set(x, baseY + 1, scaleColor(get(x, baseY + 1), 0.6)), set(x + 1, baseY + 2, scaleColor(get(x + 1, baseY + 2), 0.8)));
};
/** Calls plot(x, y) for each pixel of the line from (x, y) to (endX, endY), both rounded (Bresenham's algorithm). */
function traceLine(x, y, endX, endY, plot) {
  ((x = Math.round(x)), (y = Math.round(y)), (endX = Math.round(endX)), (endY = Math.round(endY)));
  const dx = Math.abs(endX - x),
    dy = -Math.abs(endY - y),
    stepX = x < endX ? 1 : -1,
    stepY = y < endY ? 1 : -1;
  let error = dx + dy;
  for (; plot(x, y), !(x === endX && y === endY);) {
    const doubleError = 2 * error;
    (doubleError >= dy && ((error += dy), (x += stepX)), doubleError <= dx && ((error += dx), (y += stepY)));
  }
}
// The buffer row where the wall face in column x is height px above its foot, or -1.
const wallRowAt = (wall, x, height) => {
  for (let y = 0; y < wall.BH; y++) if (wall.face(x, y) === height) return y;
  return -1;
};
/**
 * A ghostly wisp as a canvas, (2 × radius + 1) × (3 × radius + 1) px: a flame shape, round at the bottom and pointed at the
 * top, with a dithered see-through body and a paler, nearly solid core.
 */
function makeWispSprite(color, radius) {
  const width = radius * 2 + 1,
    height = radius * 3 + 1,
    canvas = document.createElement('canvas');
  ((canvas.width = width), (canvas.height = height));
  const context = canvas.getContext('2d'),
    image = context.createImageData(width, height),
    data = image.data;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const nx = (x + 0.5 - width / 2) / (radius + 0.5),
        ny = (y + 0.5 - 2 * radius) / (radius + 0.5),
        distance = ny >= 0 ? Math.hypot(nx, ny) : Math.abs(nx) / Math.max(0.01, Math.pow(1 + ny / 2, 1.5));
      if (distance > 1) continue;
      const density = dither(clamp01(1.15 - distance) * 1.1, 3, x, y);
      if (!density) continue;
      const isCore = distance < 0.45 && ny > -0.6,
        offset = (y * width + x) * 4,
        pixelColor = isCore ? mix(color, [255, 255, 255], 0.55) : color;
      ((data[offset] = pixelColor[0]),
        (data[offset + 1] = pixelColor[1]),
        (data[offset + 2] = pixelColor[2]),
        (data[offset + 3] = Math.round(255 * (isCore ? 0.95 : 0.55 * density))));
    }
  return (context.putImageData(image, 0, 0), canvas);
}
// A phase that grows by rate per frame, where rate may change from frame to frame; clock = { v: phase, f: last frame } keeps it.
// On the first call, or when the frame did not move forward or jumped more than 240 ahead, it restarts at frame × rate.
const advancePhase = (clock, frame, rate) => {
  const elapsed = frame - clock.f;
  return ((clock.v = clock.f < 0 || elapsed <= 0 || elapsed > 240 ? frame * rate : clock.v + elapsed * rate), (clock.f = frame), clock.v);
};
/**
 * Which flagstone a point is on: the floor is cut into stones of about size px (cells with a jittered centre each, nearest
 * centre wins), with wobbly borders from noise.
 * @returns {{e: number, up: boolean, ax: number, ay: number, pair: number}} e: distance to the border with the next nearest
 *   stone (99 when the hash of the pair, pair, is under 0.22: those two stones are one); up: that border is the stone's top
 *   side; ax, ay: the stone's cell, to vary it by
 */
function stoneCellAt(x, y, size, seed) {
  const warpedX = x + (valueNoise(x, y, 11, seed + 7) - 0.5) * size * 0.55,
    warpedY = y + (valueNoise(x + 71, y, 11, seed + 8) - 0.5) * size * 0.55,
    cellX = Math.floor(warpedX / size),
    cellY = Math.floor(warpedY / size);
  let nearestDistSq = 1e9,
    secondDistSq = 1e9,
    nearestX = 0,
    nearestY = 0,
    secondX = 0,
    secondY = 0,
    nearestCenterX = 0,
    nearestCenterY = 0,
    secondCenterX = 0,
    secondCenterY = 0;
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      const neighborX = cellX + dx,
        neighborY = cellY + dy,
        centerX = (neighborX + 0.1 + 0.8 * hash(neighborX, neighborY, seed)) * size,
        centerY = (neighborY + 0.1 + 0.8 * hash(neighborX, neighborY, seed + 1)) * size,
        distSq = (warpedX - centerX) ** 2 + (warpedY - centerY) ** 2;
      distSq < nearestDistSq
        ? ((secondDistSq = nearestDistSq),
          (secondX = nearestX),
          (secondY = nearestY),
          (secondCenterX = nearestCenterX),
          (secondCenterY = nearestCenterY),
          (nearestDistSq = distSq),
          (nearestX = neighborX),
          (nearestY = neighborY),
          (nearestCenterX = centerX),
          (nearestCenterY = centerY))
        : distSq < secondDistSq &&
          ((secondDistSq = distSq), (secondX = neighborX), (secondY = neighborY), (secondCenterX = centerX), (secondCenterY = centerY));
    }
  const betweenX = secondCenterX - nearestCenterX,
    betweenY = secondCenterY - nearestCenterY,
    betweenLength = Math.hypot(betweenX, betweenY) || 1,
    edgeDistance =
      -((warpedX - (nearestCenterX + secondCenterX) / 2) * betweenX + (warpedY - (nearestCenterY + secondCenterY) / 2) * betweenY) /
      betweenLength,
    nearestId = nearestX * 7919 + nearestY,
    secondId = secondX * 7919 + secondY,
    pairHash = hash(Math.min(nearestId, secondId), Math.max(nearestId, secondId), seed + 2);
  return {
    e: pairHash < 0.22 ? 99 : edgeDistance,
    up: betweenY < -Math.abs(betweenX) * 0.4,
    ax: nearestX,
    ay: nearestY,
    pair: pairHash,
  };
}
/**
 * Turns a floor pixel's colour into flagstones (see stoneCellAt): each stone a little lighter or darker, dark joints, a lit top
 * bevel and a shaded one on the other sides, joints fainter where noise says so, some hairline cracks and specks.
 * override(stone) may return a colour to use instead of the joint and bevel shading.
 */
function paintFlagstones(color, pixel, size, seed, override) {
  const { T: theme, x: x, y: y, X: pixelX, Y: pixelY } = pixel,
    stone = stoneCellAt(x, y, size, seed),
    edgeStrength = clamp01(1.25 - valueNoise(x, y, 23, seed + 3) * 1.5);
  color = scaleColor(color, 1 + (hash(stone.ax, stone.ay, seed + 4) - 0.5) * 0.1);
  const replaced = override ? override(stone) : null;
  return (
    replaced
      ? (color = replaced)
      : stone.e < 0.8
        ? (color = mix(color, theme.crevice, 0.45 * edgeStrength))
        : stone.e < 1.9 && (color = scaleColor(color, stone.up ? 1 + 0.05 * edgeStrength : 1 - 0.08 * edgeStrength)),
    stone.e > 2 &&
      hash(stone.ax, stone.ay, seed + 5) < 0.3 &&
      Math.abs(valueNoise(x * 1.3 + stone.ax * 17, y, 6, seed + 6) - 0.5) < 0.014 &&
      (color = mix(color, theme.crevice, 0.32)),
    stone.e < 3.2 &&
      stone.e >= 0.8 &&
      !replaced &&
      hash(pixelX >> 1, pixelY >> 1, seed + 9) < 0.02 &&
      (color = pixelY & 1 ? scaleColor(color, 0.72) : mix(color, theme.grain, 0.5)),
    color
  );
}
/**
 * Runs draw(recorder), where recorder is the painter with a set() that also records each pixel, then darkens every pixel next to
 * the drawn shape (left, right, above or below it) towards a near-black outline colour by strength. Nothing below baseY is
 * outlined, so the shape stands on the ground without a line under it.
 */
function paintOutlined(painter, baseY, draw, strength = 0.72) {
  const drawn = new Set(),
    keyOf = (x, y) => (y + 4096) * 8192 + x + 4096,
    recorder = {
      ...painter,
      set: (x, y, color) => {
        (painter.set(x, y, color), drawn.add(keyOf(x, y)));
      },
    };
  draw(recorder);
  const outlineColor = mix(painter.T.dark, painter.T.rock[0], 0.4),
    outlined = new Set();
  for (const key of [...drawn]) {
    const x = (key % 8192) - 4096,
      y = Math.floor(key / 8192) - 4096;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, -1],
      [0, 1],
    ]) {
      const neighborX = x + dx,
        neighborY = y + dy,
        neighborKey = keyOf(neighborX, neighborY);
      neighborY > baseY ||
        drawn.has(neighborKey) ||
        outlined.has(neighborKey) ||
        (outlined.add(neighborKey), painter.set(neighborX, neighborY, mix(painter.get(neighborX, neighborY), outlineColor, strength)));
    }
  }
}
/**
 * The electric room's spike: a Tesla coil. A two-tier stone plinth, a copper coil wound in 3 px turns under a brass cap, and a
 * brass ball on top with a glint of arcCore. Stores the ball's centre in coil.top (view position), where arcs and sparks go.
 */
function paintTeslaCoil(painter, coil) {
  const { T: theme, ox: offsetX, oy: offsetY } = painter,
    baseX = coil.x - offsetX,
    baseY = coil.y - offsetY,
    height = coil.h,
    halfWidth = Math.max(3, coil.w * 0.8);
  paintFootShadow(painter, baseX, baseY, halfWidth);
  const plinthHeight = Math.max(3, Math.round(height * 0.22)),
    knobRadius = Math.max(1.5, Math.min(5, halfWidth * 0.42)),
    coilHalfWidth = Math.max(1.5, halfWidth * 0.46),
    coilTop = Math.max(plinthHeight, height - Math.round(knobRadius * 2));
  (paintOutlined(painter, baseY, ({ set: set }) => {
    for (let row = 0; row < plinthHeight; row++) {
      const isUpperTier = row >= Math.ceil(plinthHeight / 2),
        rowHalfWidth = isUpperTier ? halfWidth - 1.5 : halfWidth,
        left = Math.round(baseX - rowHalfWidth),
        right = Math.round(baseX + rowHalfWidth),
        isLedge = row === plinthHeight - 1 || row === Math.ceil(plinthHeight / 2) - 1;
      for (let x = left; x <= right; x++) {
        const across = (x - left + 0.5) / (right - left + 1);
        let color = theme.rock[across < 0.3 ? 4 : across < 0.7 ? 3 : 2];
        (isLedge
          ? (color = across < 0.8 ? theme.rock[5] : theme.rock[3])
          : x === right
            ? (color = theme.rock[1])
            : hash(x, row, coil.n & 255) < 0.08 && (color = scaleColor(color, 0.86)),
          row === 0 && (color = mix(color, theme.rock[1], 0.5)),
          set(x, baseY - row, color));
      }
    }
    for (let row = plinthHeight; row <= coilTop; row++) {
      const isCap = row >= coilTop - 1,
        rowHalfWidth = isCap ? coilHalfWidth + 1 : coilHalfWidth,
        left = Math.round(baseX - rowHalfWidth),
        right = Math.round(baseX + rowHalfWidth),
        winding = wrap(row - plinthHeight, 3);
      for (let x = left; x <= right; x++) {
        const across = (x - left + 0.5) / (right - left + 1);
        let color = isCap
          ? across < 0.4
            ? theme.brass[2]
            : across < 0.75
              ? theme.brass[1]
              : theme.brass[0]
          : winding === 0
            ? theme.copper[0]
            : across < 0.3
              ? theme.copper[3]
              : across < 0.62
                ? theme.copper[2]
                : theme.copper[1];
        (!isCap && x === right && (color = theme.copper[0]), set(x, baseY - row, color));
      }
    }
    const knobY = baseY - coilTop - knobRadius;
    for (let dy = -Math.ceil(knobRadius); dy <= Math.ceil(knobRadius); dy++)
      for (let dx = -Math.ceil(knobRadius); dx <= Math.ceil(knobRadius); dx++) {
        if (dx * dx + dy * dy > knobRadius * knobRadius + 0.35) continue;
        const light = (-dx * 0.7 - dy * 0.7) / knobRadius;
        set(baseX + dx, Math.round(knobY + dy), light > 0.45 ? theme.brass[2] : light > -0.25 ? theme.brass[1] : theme.brass[0]);
      }
    knobRadius >= 2 &&
      (set(baseX - Math.round(knobRadius * 0.4), Math.round(knobY - knobRadius * 0.4), theme.arcCore),
      knobRadius >= 3.5 && set(baseX - Math.round(knobRadius * 0.4) + 1, Math.round(knobY - knobRadius * 0.4), theme.arcCore));
  }),
    (coil.top = [coil.x, Math.round(coil.y - coilTop - knobRadius)]));
}
/** The electric room's mound: a rock mound with a copper band round its middle and a small lamp on top, stored in mound.lamp. */
function paintLampMound(painter, mound) {
  const { set: set, T: theme, ox: offsetX, oy: offsetY } = painter,
    baseX = mound.x - offsetX,
    baseY = mound.y - offsetY;
  paintMound(painter, mound);
  for (let dy = -mound.rh - 2; dy <= -mound.rh + 1; dy++)
    for (let dx = -mound.rw - 1; dx <= mound.rw + 1; dx++) {
      const nx = dx / mound.rw,
        ny = (dy + mound.rh) / mound.rh;
      if (nx * nx + ny * ny > 0.92) continue;
      const bandRow = dy + mound.rh + 2;
      set(
        baseX + dx,
        baseY + dy,
        bandRow === 0 ? theme.copper[3] : bandRow === 3 ? theme.copper[0] : nx < -0.3 ? theme.copper[2] : theme.copper[1],
      );
    }
  const lampX = baseX - Math.round(mound.rw * 0.2),
    lampY = baseY - 2 * mound.rh + 1;
  (set(lampX, lampY, theme.brass[1]),
    set(lampX + 1, lampY, theme.brass[0]),
    set(lampX, lampY - 1, theme.lamp),
    (mound.lamp = [lampX + offsetX, lampY - 1 + offsetY]));
}
/**
 * The electric room's walls, outside the middle (|view x| ≥ 82): a copper pipe along them at 34% of their height; and every
 * 52 px (from |view x| ≥ 86) an upright copper pipe 4 px wide with brass collars every 11 px, fading into the dark above 60% of
 * the wall, with a brass junction box and two lamps where it crosses the first pipe.
 * @returns {number[][]} the view positions [x, y] of the lamps
 */
function decorateElectricWalls(painter, wall) {
  const { set: set, T: theme, ox: offsetX } = painter,
    lamps = [],
    pipeSpacing = 52,
    pipeOffset = 17,
    clearHalfWidth = 86,
    isPipeColumn = (viewX) => Math.abs(viewX) >= clearHalfWidth && wrap(viewX + pipeOffset, pipeSpacing) <= 3,
    fadeTop = (color, heightFraction) => (heightFraction > 0.6 ? mix(color, theme.dark, clamp01((heightFraction - 0.6) / 0.24)) : color);
  for (let x = 0; x < wall.BW; x++) {
    const viewX = x + offsetX;
    if (Math.abs(viewX) < clearHalfWidth - 4) continue;
    const wallHeight = wall.wallH(viewX),
      pipeHeight = Math.round(wallHeight * 0.34),
      y = wallRowAt(wall, x, pipeHeight);
    if (y < 0) continue;
    const heightFraction = pipeHeight / wallHeight;
    (set(x, y - 1, fadeTop(theme.copper[0], heightFraction)),
      set(x, y, fadeTop(theme.copper[3], heightFraction)),
      set(x, y + 1, fadeTop(theme.copper[1], heightFraction)),
      set(x, y + 2, fadeTop(mix(theme.copper[0], theme.wall[0], 0.5), heightFraction)));
  }
  for (let x = 0; x < wall.BW; x++) {
    const viewX = x + offsetX;
    if (!isPipeColumn(viewX)) continue;
    const pipeColumn = wrap(viewX + pipeOffset, pipeSpacing),
      wallHeight = wall.wallH(viewX);
    for (let y = 0; y < wall.BH; y++) {
      const height = wall.face(x, y);
      if (height <= 1) continue;
      const heightFraction = height / wallHeight;
      if (heightFraction > 0.86) continue;
      let color = [theme.copper[1], theme.copper[3], theme.copper[2], theme.copper[0]][pipeColumn];
      (wrap(height, 11) === 5 && (color = pipeColumn === 1 ? theme.brass[2] : theme.brass[1]), set(x, y, fadeTop(color, heightFraction)));
    }
    if (pipeColumn === 0 || pipeColumn === 3)
      for (let y = 0; y < wall.BH; y++) {
        const height = wall.face(x, y);
        height > 1 &&
          wrap(height, 11) === 5 &&
          height / wallHeight < 0.86 &&
          set(x + (pipeColumn ? 1 : -1), y, fadeTop(theme.brass[0], height / wallHeight));
      }
    if (pipeColumn === 1) {
      const boxHeight = Math.round(wallHeight * 0.34),
        boxY = wallRowAt(wall, x, boxHeight);
      if (boxY >= 0) {
        for (let dy = -3; dy <= 3; dy++)
          for (let dx = -2; dx <= 4; dx++)
            set(x + dx, boxY + dy, dx === -2 || dy === -3 ? theme.brass[2] : dx === 4 || dy === 3 ? theme.brass[0] : theme.brass[1]);
        (set(x, boxY, theme.lamp),
          set(x + 1, boxY, theme.lamp),
          lamps.push([x + offsetX, boxY + painter.oy], [x + 1 + offsetX, boxY + painter.oy]));
      }
    }
  }
  return lamps;
}
/**
 * One lightning arc from one coil top to another ([x, y] in view) as a canvas: a jagged line (16 segments, midpoint displacement)
 * that sags in the middle, sometimes with a short fork, drawn with a 3 px glow of theme.arc and a 1 px core of theme.arcCore.
 * @returns {{c: HTMLCanvasElement, x: number, y: number}} the canvas and where to draw it
 */
function makeLightningArc(theme, from, to, seed) {
  const random = rng(seed),
    segments = 16,
    points = [],
    length = Math.hypot(to[0] - from[0], to[1] - from[1]),
    normalX = -(to[1] - from[1]) / (length || 1),
    normalY = (to[0] - from[0]) / (length || 1),
    offsets = new Array(segments + 1).fill(0);
  for (let span = segments; span > 1; span >>= 1)
    for (let i = span / 2; i < segments; i += span)
      offsets[i] = (offsets[i - span / 2] + offsets[i + span / 2]) / 2 + ((random.range(-1, 1) * length * 0.06 * span) / segments) * 2.2;
  for (let i = 0; i <= segments; i++) {
    const along = i / segments;
    points.push([
      from[0] + (to[0] - from[0]) * along + normalX * offsets[i],
      from[1] + (to[1] - from[1]) * along + normalY * offsets[i] + Math.sin(along * Math.PI) * length * 0.12,
    ]);
  }
  const branch = random.chance(0.6)
    ? (() => {
        const forkIndex = random.int(4, 11),
          [forkX, forkY] = points[forkIndex],
          angle = Math.atan2(normalY, normalX) + random.range(-0.6, 0.6),
          branchLength = random.range(4, 9),
          side = random.chance(0.5) ? 1 : -1;
        return [
          [forkX, forkY],
          [forkX + Math.cos(angle) * branchLength * side, forkY + Math.sin(angle) * branchLength * side + 2],
        ];
      })()
    : null;
  let minX = 1e9,
    minY = 1e9,
    maxX = -1e9,
    maxY = -1e9;
  for (const [x, y] of [...points, ...(branch || [])])
    ((minX = Math.min(minX, x)), (minY = Math.min(minY, y)), (maxX = Math.max(maxX, x)), (maxY = Math.max(maxY, y)));
  ((minX = Math.floor(minX) - 2), (minY = Math.floor(minY) - 2));
  const canvas = document.createElement('canvas');
  ((canvas.width = Math.ceil(maxX) - minX + 4), (canvas.height = Math.ceil(maxY) - minY + 4));
  const context = canvas.getContext('2d'),
    lines = [];
  for (let i = 0; i < segments; i++) lines.push([points[i], points[i + 1]]);
  (branch && lines.push(branch), (context.fillStyle = `rgba(${theme.arc},0.3)`));
  for (const [start, end] of lines)
    traceLine(start[0] - minX, start[1] - minY, end[0] - minX, end[1] - minY, (x, y) => context.fillRect(x - 1, y - 1, 3, 3));
  context.fillStyle = `rgb(${theme.arcCore.join(',')})`;
  for (const [start, end] of lines)
    traceLine(start[0] - minX, start[1] - minY, end[0] - minX, end[1] - minY, (x, y) => context.fillRect(x, y, 1, 1));
  return {
    c: canvas,
    x: minX,
    y: minY,
  };
}
// How dark a brownout is at this frame (0–1). Frames run in slots of 80; 60% of slots have one, 12–59 frames in, which dims in
// over 2 frames, stays dark for 5–10 frames in all, and comes back over 3.
const brownoutLevel = (frame) => {
    const slot = Math.floor(frame / 80),
      frameInSlot = frame - slot * 80;
    if (hash(slot, 1, 251) > 0.6) return 0;
    const start = 12 + Math.floor(hash(slot, 2, 251) * 48),
      length = 5 + Math.floor(hash(slot, 3, 251) * 6),
      elapsed = frameInSlot - start;
    return elapsed < 0 || elapsed >= length + 3
      ? 0
      : elapsed < 2
        ? (elapsed + 1) / 3
        : elapsed < length
          ? 1
          : 1 - (elapsed - length + 1) / 4;
  },
  // The electric room: copper and brass machinery, Tesla coils that arc, and pulses of power running to the battle ring.
  ELECTRIC_ROOM = {
    // Flagstones of 16 px; in patches more than 3 px from the path their joints are copper, and a copper line runs 3.6–4.6 px
    // from the path's edge.
    floor(color, pixel) {
      const { T: theme, X: pixelX, Y: pixelY } = pixel,
        isCopperSeamed = pixel.p > 3 && valueNoise(pixel.x, pixel.y * 1.4, 34, 306) > 0.67;
      return (
        (color = paintFlagstones(color, pixel, 16, 300, (stone) =>
          stone.e < 0.8 && isCopperSeamed && stone.pair > 0.22
            ? hash(pixelX, pixelY, 304) < 0.12
              ? theme.copper[3]
              : theme.copper[1]
            : stone.e < 1.6 && isCopperSeamed && stone.pair > 0.22
              ? mix(color, theme.copper[0], 0.3)
              : null,
        )),
        pixel.p > 3.6 && pixel.p < 4.6 && valueNoise(pixel.x, pixel.y, 14, 305) > 0.5 && (color = theme.copper[1]),
        color
      );
    },
    // A copper rail on each edge (the first 3.1 px, darker inwards), a brass stripe 5.4–6.4 px in, dark copper lines every 9 px
    // within 12 px of the edge, and rare sparks.
    path(color, pixel) {
      const { T: theme, x: x, y: y, X: pixelX, Y: pixelY } = pixel,
        depth = -pixel.p;
      let pathColor = ramp(theme.path, dither(0.35 + (fbm(x, y, 211) - 0.5) * 0.6, 3, pixelX, pixelY) * 0.999);
      return (
        depth < 1.3
          ? (pathColor = theme.copper[2])
          : depth < 2.3
            ? (pathColor = theme.copper[1])
            : depth < 3.1
              ? (pathColor = theme.copper[0])
              : depth >= 5.4 && depth < 6.4
                ? (pathColor = theme.brass[1])
                : wrap(x, 9) < 1 && depth < 12 && (pathColor = mix(pathColor, theme.copper[0], 0.7)),
        hash(pixelX, pixelY, 212) < 0.006 && (pathColor = theme.spark),
        pathColor
      );
    },
    // The walls keep the shared painting; decor adds the pipes.
    face(color) {
      return color;
    },
    // Copper seams in about a third of the rock bands, strongest near the floor.
    rim(color, pixel) {
      const { T: theme } = pixel;
      return (
        pixel.lc > 2.2 &&
          pixel.lc < 3.3 &&
          hash(pixel.bi, 0, 241) < 0.32 &&
          (color = mix(color, (pixel.Xv + pixel.Yv) & 3 ? theme.copper[1] : theme.copper[2], clamp01(pixel.near * 1.5))),
        color
      );
    },
    spike: paintTeslaCoil,
    grow: [1.65, 1.4],
    mound: paintLampMound,
    decor: decorateElectricWalls,
    dotFlicker: (frame) => hash(frame >> 4, 3, 61) > 0.6,
    // Pairs coil tops 16–150 px apart (and under 60 px apart in height), nearest first, at most 2 arcs per coil and 6 in all,
    // each arc with 3 drawings to flicker between; then the glow sprites, and spark bursts for the first 10 coils.
    prepare(lair, scene) {
      const theme = scene.T,
        random = rng(515151 + Math.round(scene.turn * 10)),
        baked = (lair.R = {
          T: theme,
        }),
        coils = scene.props.filter((prop) => prop.kind === 'spike' && prop.top),
        tallCoils = coils.filter((coil) => coil.h >= 9),
        pairs = [];
      for (let i = 0; i < tallCoils.length; i++)
        for (let j = i + 1; j < tallCoils.length; j++) {
          const from = tallCoils[i].top,
            to = tallCoils[j].top,
            distance = Math.hypot(from[0] - to[0], from[1] - to[1]);
          distance > 16 && distance < 150 && Math.abs(from[1] - to[1]) < 60 && pairs.push([distance, i, j]);
        }
      pairs.sort((first, second) => first[0] - second[0]);
      const links = new Map();
      baked.arcs = [];
      for (const [, i, j] of pairs) {
        if ((links.get(i) || 0) > 1 || (links.get(j) || 0) > 1 || baked.arcs.length >= 6) continue;
        (links.set(i, (links.get(i) || 0) + 1), links.set(j, (links.get(j) || 0) + 1));
        const from = tallCoils[i].top,
          to = tallCoils[j].top;
        baked.arcs.push({
          A: from,
          B: to,
          v: [0, 1, 2].map((variant) =>
            makeLightningArc(theme, from, to, 7e3 + i * 97 + j * 13 + variant * 1001 + Math.round(scene.turn * 10)),
          ),
          P: random.int(70, 160),
          ph: random.int(0, 300),
        });
      }
      ((baked.knobs = coils.map((coil) => coil.top)),
        (baked.lamps = makeDotsSprite(
          [...scene.lit, ...scene.props.filter((prop) => prop.lamp).map((prop) => prop.lamp)],
          theme.lamp.join(','),
        )),
        (baked.chan = scene.chan),
        (baked.ps = scene.ps),
        (baked.knob = makeGlowSprite(14, 14, theme.arc, 1)),
        (baked.pulse = makeGlowSprite(22, 22, theme.glow, 1, [
          [0, 1],
          [0.4, 0.5],
          [1, 0],
        ])),
        (baked.sparks = baked.knobs.slice(0, 10).map((knob, index) => ({
          tp: knob,
          P: random.int(40, 90),
          ph: random.int(0, 200),
          v: [0, 1, 2, 3, 4].map(() => [random.range(-0.7, 0.7), random.range(-1.1, -0.3)]),
          i: index,
        }))),
        (baked.st = {
          v: 0,
          f: -1,
        }));
    },
    // While the boss is low, brownouts darken the room and dim every light. The lamps and coil tops glow with the boss's energy;
    // three pulses with short trails run along chan to the ring, where two sparks circle; arcs strike now and then (each tries
    // once every P frames, for 8 frames, more often with more energy), but not in a brownout or once the boss is gone.
    under(ctx, lair, frameInfo) {
      const baked = lair.R,
        { frame: frame, E: energy } = frameInfo,
        brownout = frameInfo.low ? brownoutLevel(frame) : 0,
        power = 1 - brownout;
      if (
        (brownout > 0 &&
          ((ctx.globalCompositeOperation = 'source-over'),
          (ctx.globalAlpha = 0.4 * brownout),
          (ctx.fillStyle = '#000'),
          ctx.fillRect(-1600, -1600, 3200, 3200),
          (ctx.globalCompositeOperation = 'lighter')),
        power < 0.05)
      )
        return;
      baked.lamps &&
        ((ctx.globalAlpha = Math.min(1, (0.2 + 0.5 * energy) * power)), ctx.drawImage(baked.lamps.c, baked.lamps.x, baked.lamps.y));
      const phase = advancePhase(baked.st, frame, (0.25 + 0.9 * energy) / 60),
        channel = baked.chan,
        lastIndex = channel.length - 1,
        flow = clamp01(energy * 1.3) * power;
      if (flow > 0.02) {
        for (let pulse = 0; pulse < 3; pulse++) {
          const position = (phase * 0.55 + pulse / 3) % 1;
          for (let trail = 0; trail < 3; trail++) {
            const trailPosition = position - trail * 0.018;
            if (trailPosition < 0) continue;
            const [x, y] = channel[Math.round(trailPosition * lastIndex)],
              size = 22 - trail * 6;
            ((ctx.globalAlpha = Math.min(1, flow * (0.75 - trail * 0.22) * Math.min(1, position * 10, (1 - position) * 6))),
              ctx.drawImage(baked.pulse, Math.round(x - size / 2), Math.round(y - size / 2), size, size));
          }
          const [headX, headY] = channel[Math.round(position * lastIndex)];
          ((ctx.fillStyle = `rgb(${baked.T.arcCore.join(',')})`),
            (ctx.globalAlpha = Math.min(1, flow * 1.2 * Math.min(1, position * 10, (1 - position) * 6))),
            ctx.fillRect(Math.round(headX) - 1, Math.round(headY) - 1, 2, 2));
        }
        const [ringX, ringY, ringRadius] = baked.ps;
        for (let i = 0; i < 2; i++) {
          const angle = phase * TAU * 1.4 + i * Math.PI,
            x = Math.round(ringX + Math.cos(angle) * (ringRadius - 7)),
            y = Math.round(ringY + Math.sin(angle) * (ringRadius - 7));
          ((ctx.globalAlpha = flow * 0.6),
            ctx.drawImage(baked.pulse, x - 6, y - 6, 12, 12),
            (ctx.globalAlpha = Math.min(1, flow * 1.1)),
            ctx.fillRect(x, y, 1, 1));
        }
      }
      for (const [x, y] of baked.knobs) ((ctx.globalAlpha = (0.1 + 0.22 * energy) * power), ctx.drawImage(baked.knob, x - 7, y - 7));
      if (brownout > 0 || frameInfo.gone) return;
      const arcChance = clamp01(energy * 1.3 - 0.06);
      baked.arcs.forEach((arc, index) => {
        const strike = Math.floor((frame + arc.ph) / arc.P),
          age = frame + arc.ph - strike * arc.P,
          strikeFrames = 8;
        if (age >= strikeFrames || hash(strike, index, 252) > arcChance) return;
        const bolt = arc.v[(strike + (age >> 1)) % 3],
          alpha = age < 2 ? 0.7 : age > strikeFrames - 3 ? 0.5 : 0.9;
        ((ctx.globalAlpha = alpha),
          ctx.drawImage(bolt.c, bolt.x, bolt.y),
          (ctx.globalAlpha = alpha * 0.55),
          ctx.drawImage(baked.knob, arc.A[0] - 7, arc.A[1] - 7),
          ctx.drawImage(baked.knob, arc.B[0] - 7, arc.B[1] - 7));
      });
    },
    // While the boss is low, bursts of falling sparks fly off the coil tops.
    over(ctx, lair, frameInfo) {
      const baked = lair.R,
        { frame: frame } = frameInfo;
      if (frameInfo.low) {
        ctx.fillStyle = `rgb(${baked.T.lamp.join(',')})`;
        for (const spark of baked.sparks) {
          const burst = Math.floor((frame + spark.ph) / spark.P),
            age = frame + spark.ph - burst * spark.P;
          if (!(age >= 22 || hash(burst, spark.i, 253) > 0.55))
            for (const [vx, vy] of spark.v)
              ((ctx.globalAlpha = 0.9 * (1 - age / 22)),
                ctx.fillRect(Math.round(spark.tp[0] + vx * age), Math.round(spark.tp[1] + vy * age + 0.05 * age * age), 1, 1));
        }
      }
    },
  };
/**
 * The dragon room's spike: a stone pillar under a dragon's head that faces the middle of the room (spikes under 30 px are bone
 * tusks instead). The shaft has a wider foot, a red band at 30% of its height, a jade line at 52% and grooves; the head has an
 * open jaw with teeth, a horn swept back, red scales behind and a jade eye, stored in pillar.eye (view position).
 */
function paintDragonPillar(painter, pillar) {
  if (pillar.h < 30) return paintBoneTusk(painter, pillar);
  const { T: theme, ox: offsetX, oy: offsetY } = painter,
    baseX = pillar.x - offsetX,
    baseY = pillar.y - offsetY,
    height = pillar.h + 4,
    facing = pillar.x > 0 ? -1 : 1,
    halfWidth = Math.max(3, pillar.w * 0.42),
    headHeight = Math.max(10, Math.round(height * 0.3)),
    shaftHeight = height - headHeight + 2;
  (paintFootShadow(painter, baseX, baseY, halfWidth + 2),
    paintOutlined(painter, baseY, (recorder) => {
      const { set: set } = recorder,
        shades = theme.rock.slice(0, 5);
      fillShaded(
        recorder,
        Math.floor(baseX - halfWidth - 2),
        baseY - shaftHeight,
        Math.ceil(baseX + halfWidth + 2),
        baseY,
        (x, y) => {
          const up = baseY - y,
            rowHalfWidth = up < 3 ? halfWidth + 2 - (up === 2 ? 1 : 0) : halfWidth;
          return up >= 0 && up <= shaftHeight && Math.abs(x - baseX) <= rowHalfWidth;
        },
        shades,
        (x, y, color) => {
          const up = baseY - y,
            redBandY = Math.round(height * 0.3),
            jadeBandY = Math.round(height * 0.52);
          return up === redBandY || up === redBandY + 1
            ? up === redBandY + 1
              ? x - baseX < 0
                ? theme.red[3]
                : theme.red[2]
              : theme.red[1]
            : up === jadeBandY
              ? x - baseX < 0
                ? theme.jade[2]
                : theme.jade[1]
              : up > 3 && wrap(x - Math.round(baseX - halfWidth), 3) === 2 && color !== shades[0] && color !== shades[4]
                ? scaleColor(color, 0.84)
                : color;
        },
      );
      const headTop = baseY - height,
        isHead = (x, y) => {
          const forward = (x - baseX) * facing,
            down = y - headTop;
          return down < 0 || down > headHeight
            ? false
            : ((forward + 0.5) / (halfWidth + 1.6)) ** 2 + ((down - headHeight * 0.45) / (headHeight * 0.56)) ** 2 <= 1 ||
                (forward >= 0 &&
                  down >= headHeight * 0.3 &&
                  down <= headHeight * 0.7 &&
                  forward <= halfWidth + headHeight * 0.8 - (down < headHeight * 0.45 ? (headHeight * 0.45 - down) * 1.6 : 0))
              ? true
              : forward >= 0 &&
                down > headHeight * 0.7 &&
                down <= headHeight * 0.94 &&
                forward <= halfWidth + headHeight * 0.55 - (down - headHeight * 0.7) * 0.8;
        },
        headLeft = Math.floor(baseX - halfWidth - headHeight - 4),
        headRight = Math.ceil(baseX + halfWidth + headHeight + 4);
      fillShaded(recorder, headLeft, headTop, headRight, headTop + headHeight, isHead, shades, (x, y, color) => {
        const forward = (x - baseX) * facing,
          down = y - headTop;
        return forward > halfWidth * 0.6 && Math.abs(down - Math.round(headHeight * 0.7)) < 0.5
          ? theme.rock[0]
          : forward > halfWidth * 0.6 && Math.round(headHeight * 0.7) - down === 1 && wrap(x, 2) === 0
            ? theme.bone[3]
            : color;
      });
      const hornLength = Math.round(headHeight * 0.65);
      for (let step = 1; step <= hornLength; step++) {
        const x = Math.round(baseX - facing * (halfWidth * 0.5 + step * 0.95)),
          y = headTop + 2 - Math.round(step * 0.75 - (step > hornLength * 0.6 ? (step - hornLength * 0.6) * 0.6 : 0));
        (set(x, y, step < hornLength * 0.7 ? theme.bone[2] : theme.bone[3]),
          set(x, y + 1, step < hornLength * 0.5 ? theme.bone[1] : theme.bone[0]));
      }
      for (let i = 0; i < 3; i++)
        set(Math.round(baseX - facing * (halfWidth + 1)), headTop + Math.round(headHeight * 0.5) + i * 2, theme.red[2]);
      const eyeX = Math.round(baseX + facing * 1),
        eyeY = headTop + Math.round(headHeight * 0.36);
      (set(eyeX, eyeY, theme.jade[3]),
        set(eyeX + facing, eyeY, theme.jade[3]),
        set(eyeX, eyeY - 1, theme.rock[0]),
        set(eyeX + facing, eyeY - 1, theme.rock[0]),
        set(Math.round(baseX + facing * (halfWidth + headHeight * 0.75)), headTop + Math.round(headHeight * 0.36), theme.rock[0]),
        (pillar.eye = [eyeX + offsetX, eyeY + offsetY]));
    }));
}
/** A curved bone tusk that tapers to a point and bends to one side (tusk.lean, or a random side), with rings across it. */
function paintBoneTusk(painter, tusk) {
  const { set: set, T: theme, ox: offsetX, oy: offsetY } = painter,
    baseX = tusk.x - offsetX,
    baseY = tusk.y - offsetY,
    height = tusk.h + 2,
    halfWidth = Math.max(1.5, tusk.w * 0.55),
    bend = tusk.lean ? Math.sign(tusk.lean) : hash(tusk.n, 3, 270) < 0.5 ? -1 : 1;
  (paintFootShadow(painter, baseX, baseY, halfWidth),
    paintOutlined(
      painter,
      baseY,
      ({ set: setOutlined }) => {
        for (let row = 0; row <= height; row++) {
          const progress = row / height,
            rowHalfWidth = halfWidth * Math.pow(1 - progress, 0.8) + (row < 2 ? 0.6 : 0),
            centerX = baseX + bend * progress * progress * height * 0.45,
            left = Math.round(centerX - rowHalfWidth),
            right = Math.round(centerX + rowHalfWidth);
          for (let x = left; x <= right; x++) {
            const across = (x - left + 0.5) / (right - left + 1);
            let color = across < 0.35 ? theme.bone[3] : across < 0.7 ? theme.bone[2] : theme.bone[1];
            ((x === right || (x === left && right > left + 1)) && (color = x === right ? theme.bone[0] : theme.bone[1]),
              wrap(row, 5) === 0 && progress < 0.75 && row > 1 && (color = theme.bone[1]),
              row < 2 && (color = mix(color, theme.rock[1], 0.45)),
              setOutlined(x, baseY - row, color));
          }
        }
      },
      0.6,
    ));
}
/** The dragon room's mound: a rock mound with three bone ribs arching out of it, all to one side. */
function paintRibMound(painter, mound) {
  const { set: set, T: theme, ox: offsetX, oy: offsetY } = painter,
    baseX = mound.x - offsetX,
    baseY = mound.y - offsetY;
  paintMound(painter, mound);
  const side = hash(mound.n, 1, 271) < 0.5 ? -1 : 1,
    ribRadius = Math.max(3, mound.rw * 0.75);
  for (let rib = 0; rib < 3; rib++) {
    const startX = baseX - side * Math.round(mound.rw * 0.55) + side * rib * Math.max(2, Math.round(mound.rw * 0.42)),
      startY = baseY - Math.round(mound.rh * 0.9) + rib,
      radius = ribRadius * (1 - rib * 0.18);
    let lastX = null,
      lastY = null;
    for (let angle = 0; angle <= Math.PI * 0.9; angle += 0.12) {
      const x = Math.round(startX + side * (1 - Math.cos(angle)) * radius),
        y = Math.round(startY - Math.sin(angle) * radius * 1.25);
      (x === lastX && y === lastY) ||
        (set(x, y, angle < 1.3 ? theme.bone[3] : theme.bone[2]), set(x + 1, y + 1, theme.bone[0]), (lastX = x), (lastY = y));
    }
  }
}
/**
 * A random rune on a grid 5 cells wide and 7 tall: a stem down the middle (sometimes broken), a tick at the top, a bar or two
 * halfway down, a foot stroke or two and a dot at one side.
 * @returns {number[][]} its cells as [column, row]
 */
function runeGlyph(seed) {
  const cells = [];
  for (let i = 0; i < 7; i++) (i === 4 && hash(seed, 0, 280) < 0.4) || cells.push([2, i]);
  hash(seed, 1, 280) < 0.5 ? cells.push([0, 0], [1, 1]) : cells.push([4, 0], [3, 1]);
  const barRoll = hash(seed, 2, 280);
  barRoll < 0.4 ? cells.push([0, 3], [1, 3]) : barRoll < 0.8 ? cells.push([3, 3], [4, 3]) : cells.push([0, 3], [1, 3], [3, 3], [4, 3]);
  const footRoll = hash(seed, 3, 280);
  return (
    footRoll < 0.5 ? cells.push([1, 6], [0, 5]) : cells.push([3, 6], [4, 5]),
    footRoll > 0.8 && cells.push([1, 6], [0, 5]),
    hash(seed, 4, 280) < 0.5 ? cells.push([4, 2]) : cells.push([0, 2]),
    cells
  );
}
/**
 * The dragon room's walls: a red band 4–7 px above their foot all along; outside the middle (|view x| ≥ 92), a jade rune every
 * 17 px with its foot 10 px up the wall, and a row of bone vertebrae every 6 px at 56% of the wall's height, with ribs hanging
 * from the first 14 on each side, shorter further out.
 * @returns {number[][]} the view positions [x, y] of the rune pixels, which glow
 */
function decorateDragonWalls(painter, wall) {
  const { set: set, T: theme, ox: offsetX, oy: offsetY } = painter,
    runePixels = [],
    clearHalfWidth = 88;
  for (let x = 0; x < wall.BW; x++)
    for (let y = 0; y < wall.BH; y++) {
      const height = wall.face(x, y);
      height < 4 ||
        height > 7 ||
        set(
          x,
          y,
          height === 7
            ? theme.red[0]
            : height === 6
              ? theme.red[3 - ((x + offsetX) & 3 ? 1 : 0)]
              : height === 5
                ? theme.red[1]
                : mix(theme.red[0], theme.wall[0], 0.5),
        );
    }
  for (let viewX = -clearHalfWidth - 4; paintRuneAt(viewX); viewX -= 17);
  for (let viewX = clearHalfWidth + 4; paintRuneAt(viewX); viewX += 17);
  function paintRuneAt(viewX) {
    const left = viewX - offsetX;
    if (left < 2 || left > wall.BW - 8) return false;
    const bottomY = wallRowAt(wall, left + 2, 10);
    if (bottomY < 0) return true;
    for (const [dx, dy] of runeGlyph(viewX)) {
      const x = left + dx,
        y = bottomY - 6 + dy;
      wall.face(x, y) < 9 ||
        (set(x, y, theme.jade[1]), set(x + 1, y + 1, mix(theme.wall[0], theme.dark, 0.5)), runePixels.push([x + offsetX, y + offsetY]));
    }
    return true;
  }
  for (const side of [-1, 1]) {
    let count = 0;
    for (let viewX = side * (clearHalfWidth + 4); ; viewX += side * 6, count++) {
      const x = viewX - offsetX;
      if (x < 3 || x > wall.BW - 6) break;
      const wallHeight = wall.wallH(viewX),
        height = Math.round(wallHeight * 0.56),
        y = wallRowAt(wall, x, height);
      if (y < 0) continue;
      if (wall.face(x, y - 3) < 3) break;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = 0; dx < 4; dx++) set(x + dx, y + dy, dy < 0 ? theme.bone[3] : dx === 3 || dy > 0 ? theme.bone[1] : theme.bone[2]);
      (set(x + 4, y, theme.bone[0]),
        set(x + 4, y - 1, theme.wall[0]),
        set(x + 4, y + 1, theme.wall[0]),
        count % 3 === 0 && (set(x + 1, y - 2, theme.bone[2]), set(x + 2, y - 2, theme.bone[1])));
      const tailLength = count < 14 ? Math.round(15 - count * 0.7) : 0;
      for (let step = 2; step <= tailLength; step++) {
        const tailX = x + 1 + Math.round(side * Math.sin((step / tailLength) * 1.4) * 4),
          tailY = y + step;
        if (wall.face(tailX, tailY) < 9) break;
        (set(tailX, tailY, step < tailLength * 0.5 ? theme.bone[2] : theme.bone[1]), set(tailX + 1, tailY, theme.wall[0]));
      }
    }
  }
  return runePixels;
}
// The dragon room: jade and red stone, dragon pillars, bones and runes on the walls, and wisps that drift up.
const DRAGON_ROOM = {
  // Flagstones of 20 px, with thin veins of jade in places more than 2 px from the path.
  floor(color, pixel) {
    const { T: theme, x: x, y: y } = pixel;
    return (
      (color = paintFlagstones(color, pixel, 20, 320)),
      pixel.p > 2 &&
        Math.abs(valueNoise(x, y * 1.3, 19, 222) - 0.5) < 0.006 &&
        valueNoise(x, y, 31, 223) > 0.64 &&
        (color = mix(color, theme.jade[2], 0.3)),
      color
    );
  },
  // Small cobbles of 8 px, a red and dark kerb on each edge (the first 3.2 px), a jade stripe 5–6 px in, and rare jade specks.
  path(color, pixel) {
    const { T: theme, x: x, y: y, X: pixelX, Y: pixelY } = pixel,
      depth = -pixel.p,
      stone = stoneCellAt(x, y, 8, 330);
    let pathColor = ramp(
      theme.path,
      dither(0.4 + (hash(stone.ax, stone.ay, 331) - 0.5) * 0.5 + (fbm(x, y, 225) - 0.5) * 0.2, 3, pixelX, pixelY) * 0.999,
    );
    return (
      stone.e < 0.7
        ? (pathColor = mix(pathColor, theme.crevice, 0.45))
        : stone.e < 1.6 && stone.up && (pathColor = scaleColor(pathColor, 1.06)),
      depth >= 5 && depth < 6 && (pathColor = mix(pathColor, theme.jade[1], 0.75)),
      depth < 1.3
        ? (pathColor = mix(theme.red[1], theme.wall[2], 0.35))
        : depth < 2.4
          ? (pathColor = mix(theme.red[0], theme.wall[1], 0.3))
          : depth < 3.2 && (pathColor = theme.crevice),
      hash(pixelX, pixelY, 226) < 0.003 && (pathColor = theme.jade[2]),
      pathColor
    );
  },
  // Thin jade veins in the walls, above their lowest 10%.
  face(color, pixel) {
    const { T: theme } = pixel;
    return (
      Math.abs(valueNoise(pixel.vx * 0.5, pixel.vy, 11, 231) - 0.5) < 0.012 && pixel.f > 0.1 && (color = mix(color, theme.jade[1], 0.55)),
      color
    );
  },
  // Thin jade veins in the rock around the floor, stronger near it.
  rim(color, pixel) {
    const { T: theme } = pixel;
    return (
      Math.abs(valueNoise(pixel.vx, pixel.vy, 15, 242) - 0.5) < 0.012 &&
        (color = mix(color, theme.jade[1], 0.5 * clamp01(pixel.near * 1.6))),
      color
    );
  },
  spike: paintDragonPillar,
  grow: [1.75, 1.5],
  mound: paintRibMound,
  decor: decorateDragonWalls,
  dotFlicker: () => false,
  // Bakes the glow of the runes (decor's points) and of the pillars' eyes, four wisp sprites (two colours, two sizes), up to 14
  // wisps at least 34 px apart around the edges of the view box (not deep inside it), and 8 wisps to circle the boss.
  prepare(lair, scene) {
    const theme = scene.T,
      random = rng(626262 + Math.round(scene.turn * 10)),
      baked = (lair.R = {}),
      viewBox = scene.vb;
    ((baked.runes = makeDotsSprite(scene.lit, theme.rune.join(','), 0.28)),
      (baked.eyes = scene.props.filter((prop) => prop.eye).map((prop) => prop.eye)),
      (baked.eyeC = makeGlowSprite(10, 10, theme.jade[3].join(','), 1)),
      (baked.spr = [
        makeWispSprite(theme.wispA, 3),
        makeWispSprite(theme.wispA, 4),
        makeWispSprite(theme.wispB, 3),
        makeWispSprite(theme.wispB, 4),
      ]),
      (baked.wisps = []));
    for (let attempt = 0; attempt < 4e3 && baked.wisps.length < 14; attempt++) {
      const x = random.range(viewBox.x0 - 40, viewBox.x1 + 40),
        y = random.range(viewBox.y0 - 40, viewBox.y1 + 30);
      (x > viewBox.x0 + 14 && x < viewBox.x1 - 14 && y > viewBox.y0 + 6 && y < viewBox.y1 - 10) ||
        baked.wisps.some((wisp) => Math.hypot(wisp.x - x, wisp.y - y) < 34) ||
        baked.wisps.push({
          x: Math.round(x),
          y: Math.round(y),
          s: random.int(0, 3),
          p: random.int(200, 420),
          ph: random.range(0, 1),
          sp: random.range(0.4, 0.9),
          amp: random.range(3, 7),
          rise: random.range(18, 34),
        });
    }
    baked.orbit = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({
      s: i & 3,
      ph: (i / 8) * TAU,
      rr: random.range(0, 6.3),
    }));
  },
  // The runes glow with the boss's energy and pulse brighter while it is low; the pillars' eyes glow too.
  under(ctx, lair, frameInfo) {
    const baked = lair.R,
      { t: time, E: energy } = frameInfo,
      lowLevel = frameInfo.lowLv;
    baked.runes &&
      ((ctx.globalAlpha = clamp01(energy * 0.85 + lowLevel * (0.3 + 0.18 * Math.sin(time * 2.4)))),
      ctx.globalAlpha > 0.01 && ctx.drawImage(baked.runes.c, baked.runes.x, baked.runes.y),
      lowLevel > 0.05 &&
        ((ctx.globalAlpha = lowLevel * (0.35 + 0.15 * Math.sin(time * 2.4))), ctx.drawImage(baked.runes.c, baked.runes.x, baked.runes.y)));
    for (const [x, y] of baked.eyes)
      ((ctx.globalAlpha = clamp01(0.12 + 0.45 * energy + 0.3 * lowLevel)), ctx.drawImage(baked.eyeC, x - 5, y - 5));
  },
  // Each wisp fades in and out as it rises and sways, faster and wider while the boss is low, dimmer once it is gone; while it is
  // low, 8 more wisps circle it.
  over(ctx, lair, frameInfo) {
    const baked = lair.R,
      { frame: frame, t: time, E: energy } = frameInfo,
      lowLevel = frameInfo.lowLv,
      brightness = (0.5 + 0.45 * energy) * (frameInfo.gone ? 0.4 : 1);
    ctx.globalCompositeOperation = 'lighter';
    for (const wisp of baked.wisps) {
      const progress = (wisp.ph + frame / (wisp.p / (1 + lowLevel))) % 1,
        alpha = Math.sin(progress * Math.PI) * brightness,
        sprite = baked.spr[wisp.s];
      alpha < 0.03 ||
        ((ctx.globalAlpha = Math.min(1, alpha)),
        ctx.drawImage(
          sprite,
          Math.round(wisp.x - sprite.width / 2 + Math.sin(time * wisp.sp * (1 + lowLevel) + wisp.ph * 6) * wisp.amp * (1 + lowLevel)),
          Math.round(wisp.y - sprite.height + 4 - progress * wisp.rise),
        ));
    }
    if (lowLevel > 0.02 && frameInfo.boss) {
      const [bossX, bossY] = frameInfo.boss;
      for (const orbiter of baked.orbit) {
        const angle = time * 2.2 + orbiter.ph,
          radius = 34 + 5 * Math.sin(time * 1.3 + orbiter.rr),
          sprite = baked.spr[orbiter.s];
        ((ctx.globalAlpha = lowLevel * (0.6 + 0.25 * Math.sin(time * 3 + orbiter.rr))),
          ctx.drawImage(
            sprite,
            Math.round(bossX + Math.cos(angle) * radius - sprite.width / 2),
            Math.round(bossY - 12 + Math.sin(angle) * radius * 0.42 - sprite.height / 2),
          ));
      }
    }
  },
};
/**
 * Cuts a line into cells about size long, each boundary moved by up to half of jitter × size (hashed with row, so each row has
 * its own cuts).
 * @returns {{i: number, lo: number, hi: number}} the cell value falls in, and its distances to the cell's lower and upper ends
 */
function jitteredCell(value, size, seed, row, jitter = 0.6) {
  const index = Math.floor(value / size),
    boundary = (cell) => (cell + (1 - jitter) / 2 + jitter * hash(cell, row, seed)) * size,
    start = boundary(index),
    cell = value < start ? index - 1 : index,
    lower = value < start ? boundary(index - 1) : start,
    upper = value < start ? start : boundary(index + 1);
  return {
    i: cell,
    lo: value - lower,
    hi: upper - value,
  };
}
/**
 * Which steel floor plate a point is on: columns about 84 px wide, each cut into its own rows about 24 px high, each row cut
 * again about every 32 px.
 * @returns {{r: number, c: number, top: number, bot: number, l: number, rt: number}} r: the row's id, c: the plate's index in
 *   it; top, bot, l, rt: distances to the plate's top, bottom, left and right seams
 */
function floorPlateAt(x, y, seed) {
  const column = jitteredCell(x, 84, seed + 5, 0, 0.8),
    row = jitteredCell(y, 24, seed, column.i, 0.85),
    plate = jitteredCell(x, 32, seed + 1, row.i * 31 + column.i, 0.8),
    rowId = row.i * 977 + column.i,
    // These mean to drop some 32 px seams, but they are only true when the column's seam is nearer, which wins either way.
    skipLeft = plate.lo < column.lo ? false : hash(plate.i - 1, rowId, seed + 2) < 0.26,
    skipRight = plate.hi < column.hi ? false : hash(plate.i, rowId, seed + 2) < 0.26,
    left = Math.min(skipLeft ? 99 : plate.lo, column.lo),
    right = Math.min(skipRight ? 99 : plate.hi, column.hi);
  return {
    r: rowId,
    c: plate.i,
    top: row.lo,
    bot: row.hi,
    l: left,
    rt: right,
  };
}
/**
 * The steel room's spike: a riveted steel pillar on a round base plate with studs round its rim, one side of it (35–95% of its
 * width, left or right) a mirror with diagonal glints. Stores a point on the mirror, 55% up, in pillar.mir (view position): the
 * light beams run between those.
 */
function paintMirrorPillar(painter, pillar) {
  const { T: theme, ox: offsetX, oy: offsetY } = painter,
    baseX = pillar.x - offsetX,
    baseY = pillar.y - offsetY,
    height = pillar.h,
    halfWidth = Math.max(4, pillar.w);
  paintFootShadow(painter, baseX, baseY, halfWidth);
  const discRadiusX = Math.round(halfWidth + 1),
    discRadiusY = Math.max(3, Math.round(discRadiusX * 0.42)),
    discY = baseY - discRadiusY - 1,
    columnHalfWidth = Math.max(3, Math.round(halfWidth * 0.72)),
    columnHeight = Math.max(8, height - discRadiusY - 3),
    split = hash(pillar.n, 4, 290),
    mirrorShare = 0.35 + 0.6 * split,
    isMirrorRight = hash(pillar.n, 5, 290) < 0.5;
  (paintOutlined(painter, baseY, ({ set: set }) => {
    for (let y = discY - discRadiusY; y <= baseY; y++)
      for (let x = baseX - discRadiusX; x <= baseX + discRadiusX; x++) {
        const nx = (x - baseX) / discRadiusX,
          topDistance = nx * nx + ((y - discY) / discRadiusY) ** 2,
          sideDistance = nx * nx + ((y - discY - 2) / discRadiusY) ** 2;
        if (topDistance <= 1) {
          const angle = Math.atan2((y - discY) / discRadiusY, nx),
            isRim = topDistance > 0.62;
          let color = isRim ? (y < discY ? theme.rock[4] : theme.rock[3]) : topDistance < 0.18 ? theme.rock[1] : theme.rock[2];
          (isRim &&
            topDistance < 0.86 &&
            wrap(Math.round(((angle + Math.PI) / (2 * Math.PI)) * 10), 1) === 0 &&
            Math.abs(Math.sin(angle * 5)) > 0.96 &&
            (color = theme.lip),
            set(x, y, color));
        } else sideDistance <= 1 && y > discY && set(x, y, nx < -0.3 ? theme.rock[2] : theme.rock[1]);
      }
    const left = baseX - columnHalfWidth,
      right = baseX + columnHalfWidth,
      seamX = isMirrorRight ? right - Math.round((right - left) * mirrorShare) : left + Math.round((right - left) * mirrorShare);
    for (let row = 0; row <= columnHeight; row++)
      for (let x = left; x <= right; x++) {
        const y = discY - row,
          isMirror = isMirrorRight ? x > seamX : x < seamX,
          heightFraction = row / columnHeight;
        let color;
        if (row >= columnHeight - 1) color = row === columnHeight ? theme.lip : theme.rock[3];
        else if (isMirror) {
          const distance = isMirrorRight ? x - seamX : seamX - x,
            stripe = wrap(Math.floor(distance * 0.9 + row * 0.7 + 40), 9);
          ((color = mix(theme.mirror[0], theme.mirror[2], 0.3 + heightFraction * 0.55)),
            stripe < 2 ? (color = mix(color, theme.mirror[3], 0.75)) : stripe === 2 && (color = mix(color, theme.mirror[3], 0.3)),
            x === (isMirrorRight ? seamX + 1 : seamX - 1) && (color = scaleColor(color, 0.82)),
            row < 2 && (color = scaleColor(color, 0.7)));
        } else
          ((color = mix(theme.rock[1], theme.rock[3], heightFraction * 0.7)),
            wrap(row, 7) === 3 && wrap(x - left, 4) === 2 && (color = theme.rock[4]),
            x === seamX && (color = theme.rock[0]));
        set(x, y, color);
      }
  }),
    (pillar.mir = [
      pillar.x + (isMirrorRight ? Math.round(columnHalfWidth * 0.4) : -Math.round(columnHalfWidth * 0.4)),
      Math.round(pillar.y - discRadiusY - 1 - columnHeight * 0.55),
    ]));
}
/** The steel room's mound: an upright steel drum with a lid on top, a ring of rivets on the lid, and dark hoops round it. */
function paintCanister(painter, canister) {
  const { T: theme, ox: offsetX, oy: offsetY } = painter,
    baseX = canister.x - offsetX,
    baseY = canister.y - offsetY,
    radiusX = Math.max(4, canister.rw),
    radiusY = Math.max(2, Math.round(radiusX * 0.4)),
    bodyHeight = Math.max(4, Math.round(canister.rh * 1.2));
  (paintFootShadow(painter, baseX, baseY, radiusX),
    paintOutlined(painter, baseY, ({ set: set }) => {
      for (let y = baseY - bodyHeight - radiusY * 2; y <= baseY; y++)
        for (let x = baseX - radiusX; x <= baseX + radiusX; x++) {
          const nx = (x - baseX) / radiusX,
            lidY = baseY - bodyHeight - radiusY,
            lidDistance = nx * nx + ((y - lidY) / radiusY) ** 2,
            bottomDistance = nx * nx + ((y - (baseY - radiusY)) / radiusY) ** 2;
          if (lidDistance <= 1) {
            let color = lidDistance > 0.6 ? theme.mound[4] : theme.mound[3];
            (lidDistance > 0.45 && lidDistance < 0.62 && wrap(x, 3) === 0 && (color = theme.lip), set(x, y, color));
            continue;
          }
          if (y > lidY && (y <= baseY - radiusY || bottomDistance <= 1)) {
            let color = nx < -0.45 ? theme.mound[3] : nx < 0.2 ? theme.mound[2] : theme.mound[1];
            const rowsUp = baseY - radiusY - y;
            (wrap(rowsUp, Math.max(3, Math.round(bodyHeight / 2))) === 0
              ? (color = theme.mound[0])
              : wrap(rowsUp, Math.max(3, Math.round(bodyHeight / 2))) === 1 && (color = mix(color, theme.mound[4], 0.4)),
              set(x, y, color));
          }
        }
    }));
}
/**
 * The steel room's walls, outside the middle (|view x| ≥ 82): a riveted trim along them at 24% of their height; and every 64 px
 * (from |view x| ≥ 86) an upright rib 4 px wide up to 90% of the wall, fading into the dark above 70%, with an alarm box halfway
 * up that holds a light of 2 × 3 px.
 * @returns {number[][]} the view positions [x, y] of the alarm light pixels
 */
function decorateSteelWalls(painter, wall) {
  const { set: set, T: theme, ox: offsetX, oy: offsetY } = painter,
    alarmLights = [],
    clearHalfWidth = 86;
  for (let x = 0; x < wall.BW; x++) {
    const viewX = x + offsetX;
    if (Math.abs(viewX) < clearHalfWidth - 4) continue;
    const wallHeight = wall.wallH(viewX),
      trimHeight = Math.round(wallHeight * 0.24);
    for (const [height, color] of [
      [trimHeight + 1, theme.wall[1]],
      [trimHeight, theme.lip],
      [trimHeight - 1, theme.wall[5]],
      [trimHeight - 2, theme.wall[4]],
      [trimHeight - 3, theme.wall[1]],
    ]) {
      const y = wallRowAt(wall, x, height);
      y >= 0 && set(x, y, wrap(viewX, 9) === 4 && height === trimHeight - 1 ? theme.lip : color);
    }
  }
  for (let x = 0; x < wall.BW; x++) {
    const viewX = x + offsetX,
      ribColumn = wrap(viewX + 20, 64);
    if (Math.abs(viewX) < clearHalfWidth || ribColumn > 3) continue;
    const wallHeight = wall.wallH(viewX);
    for (let y = 0; y < wall.BH; y++) {
      const height = wall.face(x, y);
      if (height <= 1 || height / wallHeight > 0.9) continue;
      let color = [theme.wall[2], theme.wall[6], theme.wall[4], theme.wall[1]][ribColumn];
      (wrap(height, 10) === 5 && (ribColumn === 1 || ribColumn === 2) && (color = theme.lip),
        height / wallHeight > 0.7 && (color = mix(color, theme.dark, (height / wallHeight - 0.7) / 0.2)),
        set(x, y, color));
    }
    if (ribColumn === 1) {
      const boxY = wallRowAt(wall, x, Math.round(wallHeight * 0.5));
      if (boxY >= 0) {
        for (let dy = -2; dy <= 2; dy++)
          for (let dx = -1; dx <= 3; dx++)
            set(x + dx, boxY + dy, dx === -1 || dy === -2 ? theme.wall[5] : dx === 3 || dy === 2 ? theme.wall[0] : theme.wall[2]);
        for (const [dx, dy] of [
          [0, -1],
          [1, -1],
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 1],
        ])
          (set(x + dx, boxY + dy, mix(theme.alarm, theme.wall[1], 0.55)), alarmLights.push([x + dx + offsetX, boxY + dy + offsetY]));
      }
    }
  }
  return alarmLights;
}
// The steel room: plated floor and walls, mirror pillars linked by light beams, and alarms while the boss is low.
const STEEL_ROOM = {
    // Steel plates (see floorPlateAt), each its own shade with brushed streaks; 22% are tread plates with a diamond pattern.
    // Long diagonal scratches, stains, dark seams with a lit top and left bevel, and rivets 3 px in from the seams every 7 px;
    // in patches the seams are fainter and there are no rivets.
    floor(color, pixel) {
      const { T: theme, x: x, y: y, X: pixelX, Y: pixelY } = pixel,
        plate = floorPlateAt(x, y, 400),
        plateShade = hash(plate.c, plate.r, 401);
      if (
        ((color = scaleColor(color, 1 + (plateShade - 0.5) * 0.16 + (valueNoise(x * 0.15, y * 6, 4, 402) - 0.5) * 0.08)), plateShade < 0.22)
      ) {
        const localX = Math.floor(plate.l < 99 ? plate.l : x),
          localY = Math.floor(plate.top),
          diagonalA = wrap(localX + localY, 6),
          diagonalB = wrap(localX - localY + 60, 6),
          isFlipped = (Math.floor((localX + localY) / 6) + Math.floor((localX - localY + 60) / 6)) & 1;
        (isFlipped ? diagonalA === 0 && diagonalB >= 1 && diagonalB <= 3 : diagonalB === 0 && diagonalA >= 1 && diagonalA <= 3)
          ? (color = scaleColor(color, 1.18))
          : (isFlipped ? diagonalA === 1 && diagonalB >= 2 && diagonalB <= 4 : diagonalB === 1 && diagonalA >= 2 && diagonalA <= 4) &&
            (color = scaleColor(color, 0.88));
      }
      (wrap(pixelX - pixelY * 2, 37) === 0 && valueNoise(x, y, 5, 403) > 0.7 && (color = scaleColor(color, 1.15)),
        wrap(pixelX + pixelY * 3, 53) === 0 && valueNoise(x, y, 7, 404) > 0.74 && (color = scaleColor(color, 1.12)));
      const stain = fbm(x * 1.3, y * 1.3, 405);
      stain > 0.78 && (color = mix(color, theme.stain, 0.2 * dither(clamp01((stain - 0.74) / 0.08), 3, pixelX, pixelY)));
      const isFaded = valueNoise(x, y, 19, 406) > 0.66;
      if (Math.min(plate.top, plate.bot, plate.l, plate.rt) < 0.9) color = mix(color, theme.crevice, isFaded ? 0.32 : 0.55);
      else if (plate.top < 1.9 || plate.l < 1.9) color = mix(color, theme.floor[3], isFaded ? 0.3 : 0.55);
      else if (plate.bot < 1.9 || plate.rt < 1.9) color = scaleColor(color, 0.8);
      else if (!isFaded) {
        const isRivet = (inset, along) => inset >= 3 && inset < 4 && wrap(Math.floor(along), 7) === 3;
        isRivet(plate.top, x) || isRivet(plate.l, y) || isRivet(plate.bot, x) || isRivet(plate.rt, y)
          ? (color = theme.lip)
          : (isRivet(plate.top - 1, x - 1) ||
              isRivet(plate.l - 1, y - 1) ||
              isRivet(plate.bot + 1, x - 1) ||
              isRivet(plate.rt + 1, y - 1)) &&
            (color = scaleColor(color, 0.7));
      }
      return color;
    },
    // Tread plate with a diamond pattern, joints every 22 px of x, and a bright, then dark, kerb on each edge (the first 3.2 px).
    path(color, pixel) {
      const { T: theme, x: x, y: y, X: pixelX, Y: pixelY } = pixel,
        depth = -pixel.p,
        diagonalA = wrap(Math.floor(x) + Math.floor(y), 6),
        diagonalB = wrap(Math.floor(x) - Math.floor(y) + 60, 6),
        isFlipped = (Math.floor((x + y) / 6) + Math.floor((x - y + 60) / 6)) & 1;
      let pathColor = ramp(
        theme.path,
        dither(0.4 + (valueNoise(x * 0.15, y * 6, 4, 410) - 0.5) * 0.3 + (fbm(x, y, 411) - 0.5) * 0.2, 3, pixelX, pixelY) * 0.999,
      );
      return (
        (isFlipped ? diagonalA === 0 && diagonalB >= 1 && diagonalB <= 3 : diagonalB === 0 && diagonalA >= 1 && diagonalA <= 3)
          ? (pathColor = scaleColor(pathColor, 1.12))
          : (isFlipped ? diagonalA === 1 && diagonalB >= 2 && diagonalB <= 4 : diagonalB === 1 && diagonalA >= 2 && diagonalA <= 4) &&
            (pathColor = scaleColor(pathColor, 0.9)),
        wrap(x, 22) < 1 ? (pathColor = mix(pathColor, theme.crevice, 0.6)) : wrap(x, 22) < 2 && (pathColor = scaleColor(pathColor, 1.08)),
        depth < 1.3 ? (pathColor = theme.lip) : depth < 2.4 ? (pathColor = theme.wall[3]) : depth < 3.2 && (pathColor = theme.crevice),
        pathColor
      );
    },
    // Repaints the walls as steel panels 9 px high and 24 px wide, staggered by 11 px a row, each its own shade, with seams,
    // highlights and a rivet row; darker higher up, into the dark above 80%.
    face(color, pixel) {
      const { T: theme } = pixel,
        height = pixel.kk,
        panelHeight = 9,
        panelRow = Math.floor(height / panelHeight),
        rowInPanel = height - panelRow * panelHeight,
        xInPanel = wrap(Math.floor(pixel.vx) + panelRow * 11, 24),
        heightFraction = pixel.f;
      let shade =
        0.6 -
        heightFraction * 0.55 +
        (hash(panelRow, Math.floor((pixel.vx + panelRow * 11) / 24), 420) - 0.5) * 0.14 +
        (valueNoise(pixel.vx * 0.3, pixel.vy * 4, 5, 421) - 0.5) * 0.14;
      return (
        rowInPanel === panelHeight - 1
          ? (shade -= 0.22)
          : rowInPanel === panelHeight - 2
            ? (shade += 0.14)
            : rowInPanel === 0 && (shade -= 0.06),
        xInPanel === 0 ? (shade -= 0.18) : xInPanel === 1 && (shade += 0.08),
        rowInPanel === panelHeight - 4 && wrap(xInPanel, 6) === 3
          ? (shade += 0.28)
          : rowInPanel === panelHeight - 5 && wrap(xInPanel, 6) === 4 && (shade -= 0.12),
        (color = ramp(theme.wall, dither(clamp01(shade), 7, pixel.Xv & 3, pixel.Yv & 3) * 0.999)),
        heightFraction > 0.8 && (color = mix(color, theme.dark, clamp01((heightFraction - 0.8) / 0.2))),
        color
      );
    },
    // A grid of 12 px plates over the rock around the floor, with a bolt near each corner, stronger near the floor.
    rim(color, pixel) {
      const { T: theme } = pixel,
        gridX = wrap(pixel.Xv, 12),
        gridY = wrap(pixel.Yv, 12),
        strength = clamp01(pixel.near * 1.6);
      return (
        gridX === 0 || gridY === 0
          ? (color = mix(color, theme.wall[0], 0.5 * strength))
          : gridX === 1 || gridY === 1
            ? (color = mix(color, theme.wall[5], 0.25 * strength))
            : (gridX === 3 || gridX === 9) && (gridY === 3 || gridY === 9) && (color = mix(color, theme.lip, 0.6 * strength)),
        color
      );
    },
    spike: paintMirrorPillar,
    grow: [1.5, 1.3],
    mound: paintCanister,
    decor: decorateSteelWalls,
    dotFlicker: (frame) => hash(frame >> 4, 3, 61) > 0.6,
    // Draws the light beams: between mirrors 30–170 px apart, nearest first, at most 2 per mirror and 5 in all. Then the glints,
    // the alarm lights (decor's points; one big red glow per alarm, as each has 6 pixels) and 10 spark spots just outside the
    // view box, on its four sides in turn.
    prepare(lair, scene) {
      const theme = scene.T,
        random = rng(737373 + Math.round(scene.turn * 10)),
        baked = (lair.R = {
          T: theme,
        }),
        viewBox = scene.vb,
        mirrors = scene.props.filter((prop) => prop.mir).map((prop) => prop.mir),
        pairs = [];
      for (let i = 0; i < mirrors.length; i++)
        for (let j = i + 1; j < mirrors.length; j++) {
          const distance = Math.hypot(mirrors[i][0] - mirrors[j][0], mirrors[i][1] - mirrors[j][1]);
          distance > 30 && distance < 170 && pairs.push([distance, i, j]);
        }
      pairs.sort((first, second) => first[0] - second[0]);
      const links = new Map();
      baked.beams = [];
      for (const [, i, j] of pairs) {
        if ((links.get(i) || 0) > 1 || (links.get(j) || 0) > 1 || baked.beams.length >= 5) continue;
        (links.set(i, (links.get(i) || 0) + 1), links.set(j, (links.get(j) || 0) + 1));
        const from = mirrors[i],
          to = mirrors[j],
          left = Math.min(from[0], to[0]) - 2,
          top = Math.min(from[1], to[1]) - 2,
          canvas = document.createElement('canvas');
        ((canvas.width = Math.abs(from[0] - to[0]) + 5), (canvas.height = Math.abs(from[1] - to[1]) + 5));
        const context = canvas.getContext('2d');
        ((context.fillStyle = `rgba(${theme.beam},0.22)`),
          traceLine(from[0] - left, from[1] - top, to[0] - left, to[1] - top, (x, y) => context.fillRect(x - 1, y - 1, 3, 3)),
          (context.fillStyle = `rgb(${theme.beam})`),
          traceLine(from[0] - left, from[1] - top, to[0] - left, to[1] - top, (x, y) => context.fillRect(x, y, 1, 1)),
          baked.beams.push({
            c: canvas,
            x: left,
            y: top,
          }));
      }
      ((baked.mir = mirrors),
        (baked.glint = makeGlowSprite(12, 12, theme.beam, 1)),
        (baked.lamps = makeDotsSprite(scene.lit, theme.alarm.join(','), 0.4)),
        (baked.lampPts = scene.lit.filter((point, index) => index % 6 === 0)),
        (baked.red = makeGlowSprite(90, 60, theme.alarm.join(','), 1)),
        (baked.sparks = []));
      for (let i = 0; i < 10; i++) {
        const side = i % 4,
          along = random.range(0.1, 0.9),
          x =
            side < 2
              ? viewBox.x0 + (viewBox.x1 - viewBox.x0) * along
              : side === 2
                ? viewBox.x0 - random.range(4, 14)
                : viewBox.x1 + random.range(4, 14),
          y =
            side === 0
              ? viewBox.y0 - random.range(4, 14)
              : side === 1
                ? viewBox.y1 + random.range(4, 12)
                : viewBox.y0 + (viewBox.y1 - viewBox.y0) * along;
        baked.sparks.push({
          tp: [Math.round(x), Math.round(y)],
          P: random.int(50, 110),
          ph: random.int(0, 300),
          i: i,
          v: [0, 1, 2, 3, 4, 5].map(() => [random.range(-0.9, 0.9), random.range(-1.4, -0.5)]),
        });
      }
    },
    // The beams and mirror glints shine with the boss's energy (dim once it is gone; beams flicker while it is low). While it is
    // low the alarms pulse, with red glows and a red wash over the whole room.
    under(ctx, lair, frameInfo) {
      const baked = lair.R,
        { frame: frame, t: time, E: energy } = frameInfo,
        lowLevel = frameInfo.lowLv,
        beamAlpha = (0.16 + 0.22 * energy) * (frameInfo.gone ? 0.25 : 1);
      baked.beams.forEach((beam, index) => {
        let alpha = beamAlpha + 0.04 * Math.sin(time * 0.7 + index * 1.9);
        (frameInfo.low && hash(frame >> 4, index, 291) < 0.35 && (alpha *= 0.35),
          (ctx.globalAlpha = Math.max(0, alpha)),
          ctx.drawImage(beam.c, beam.x, beam.y));
      });
      for (const [x, y] of baked.mir)
        ((ctx.globalAlpha = (0.08 + 0.16 * energy) * (frameInfo.gone ? 0.3 : 1)), ctx.drawImage(baked.glint, x - 6, y - 6));
      if (lowLevel > 0.02) {
        const pulse = 0.5 - 0.5 * Math.cos(time * 1.6);
        ((ctx.globalAlpha = lowLevel * (0.25 + 0.75 * pulse)),
          baked.lamps && ctx.drawImage(baked.lamps.c, baked.lamps.x, baked.lamps.y),
          (ctx.globalAlpha = lowLevel * pulse * 0.6));
        for (const [x, y] of baked.lampPts) ctx.drawImage(baked.red, x - 45, y - 24);
        ((ctx.globalAlpha = lowLevel * pulse * 0.45), (ctx.fillStyle = 'rgb(60,8,6)'), ctx.fillRect(-1600, -1600, 3200, 3200));
      }
    },
    // While the boss is low, bursts of falling sparks at the spark spots.
    over(ctx, lair, frameInfo) {
      const baked = lair.R,
        { frame: frame } = frameInfo;
      if (frameInfo.low) {
        ctx.fillStyle = 'rgb(255,226,170)';
        for (const spark of baked.sparks) {
          const burst = Math.floor((frame + spark.ph) / spark.P),
            age = frame + spark.ph - burst * spark.P;
          if (!(age >= 24 || hash(burst, spark.i, 292) > 0.5))
            for (const [vx, vy] of spark.v)
              ((ctx.globalAlpha = 0.9 * (1 - age / 24)),
                ctx.fillRect(Math.round(spark.tp[0] + vx * age), Math.round(spark.tp[1] + vy * age + 0.07 * age * age), 1, 1));
        }
      }
    },
  },
  // The five Regi statues of the gigas room, by regi index: Regirock, Regice, Registeel, Regieleki, Regidrago. tint: the
  // statue's stone; glow: its glow and face dots; dots: the face's dot pattern, as [column, row] steps of 2 px from its centre.
  REGI_STYLES = [
    {
      tint: [150, 100, 62],
      glow: [255, 168, 88],
      dots: [
        [-2, -1],
        [-2, 0],
        [-2, 1],
        [0, 0],
        [2, -1],
        [2, 0],
        [2, 1],
      ],
    },
    {
      tint: [150, 198, 228],
      glow: [150, 230, 255],
      dots: [
        [-2, 0],
        [-1, 0],
        [0, 0],
        [1, 0],
        [2, 0],
        [0, -1],
        [0, 1],
      ],
    },
    {
      tint: [148, 158, 176],
      glow: [205, 218, 255],
      dots: [
        [0, -2],
        [-1, -1],
        [1, -1],
        [-2, 0],
        [2, 0],
        [-1, 1],
        [1, 1],
      ],
    },
    {
      tint: [222, 192, 70],
      glow: [255, 232, 90],
      dots: [
        [-1, -1],
        [0, -1],
        [1, -1],
        [0, 0],
        [-1, 1],
        [0, 1],
        [1, 1],
      ],
    },
    {
      tint: [150, 58, 66],
      glow: [255, 104, 128],
      dots: [
        [-2, -1],
        [-1, 0],
        [0, 1],
        [1, 0],
        [2, -1],
      ],
    },
  ];
/**
 * The gigas room's spike: a stone column with a wider base and capital (bright ledges), two bands at a third and two thirds of
 * its height, grooves, and frost on top.
 */
function paintGigasColumn(painter, column) {
  const { T: theme, ox: offsetX, oy: offsetY } = painter,
    baseX = column.x - offsetX,
    baseY = column.y - offsetY,
    height = column.h,
    halfWidth = Math.max(3, Math.round(column.w * 0.55));
  (paintFootShadow(painter, baseX, baseY, halfWidth + 3),
    paintOutlined(painter, baseY, ({ set: set }) => {
      const shades = theme.rock,
        lowerBand = Math.round(height * 0.33),
        upperBand = Math.round(height * 0.66);
      for (let row = 0; row <= height; row++) {
        const rowHalfWidth =
            row < 2
              ? halfWidth + 3
              : row < 4
                ? halfWidth + 2
                : row > height - 2
                  ? halfWidth + 3
                  : row > height - 4
                    ? halfWidth + 2
                    : halfWidth,
          left = baseX - rowHalfWidth,
          right = baseX + rowHalfWidth,
          y = baseY - row;
        for (let x = left; x <= right; x++) {
          const across = (x - left + 0.5) / (right - left + 1);
          let color = shades[across < 0.25 ? 4 : across < 0.6 ? 3 : across < 0.85 ? 2 : 1];
          (rowHalfWidth > halfWidth
            ? row === 1 || row === 3 || row === height - 3 || row === height - 1
              ? (color = shades[5])
              : row === height && (color = theme.frost)
            : Math.abs(row - lowerBand) <= 1 || Math.abs(row - upperBand) <= 1
              ? (color =
                  row === lowerBand + 1 || row === upperBand + 1
                    ? shades[4]
                    : row === lowerBand - 1 || row === upperBand - 1
                      ? shades[1]
                      : wrap(x - left, 3) === 1
                        ? shades[5]
                        : shades[2])
              : wrap(x - left, 3) === 0 && x !== left && (color = scaleColor(color, 0.86)),
            hash(x, row, column.n & 255) < 0.05 && (color = scaleColor(color, 0.9)),
            set(x, y, color));
        }
      }
      for (let x = baseX - halfWidth - 3; x <= baseX + halfWidth + 3; x++)
        hash(x, 5, column.n & 255) < 0.55 && set(x, baseY - height - 1, theme.frost);
    }));
}
// Whether (x, y) is in the ellipse; and the distance from (px, py) to the segment from (ax, ay) to (bx, by).
const inEllipse = (x, y, centerX, centerY, radiusX, radiusY) => ((x - centerX) / radiusX) ** 2 + ((y - centerY) / radiusY) ** 2 <= 1,
  segmentDistance = (px, py, ax, ay, bx, by) => {
    const dx = bx - ax,
      dy = by - ay,
      along = clamp01(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1));
    return Math.hypot(px - ax - dx * along, py - ay - dy * along);
  },
  // The Regi statues' figures, by regi index: (halfWidth, height, seed) → { reach: how far it reaches sideways, in half widths;
  // fz: the face's height as a share of height; inside(dx, up): whether a point (dx from the middle, up above the plinth) is in
  // the figure; extra(dx, up, color, shades): recolours a pixel }.
  REGI_SHAPES = [
    // Regirock: a lumpy body of rocks, with head, shoulders, arms and legs, and pebbles
    (halfWidth, height, seed) => ({
      reach: 1.25,
      fz: 0.6,
      inside: (dx, up) => {
        const side = Math.abs(dx),
          wobble = 1 + (hash(Math.round(Math.atan2(up - height * 0.5, dx) * 3), seed, 600) - 0.5) * 0.2;
        return (
          inEllipse(dx, up, 0, height * 0.5, halfWidth * 0.78 * wobble, height * 0.36 * wobble) ||
          inEllipse(dx, up, -halfWidth * 0.05, height * 0.84, halfWidth * 0.46, height * 0.16) ||
          inEllipse(dx, up, -halfWidth * 0.36, height * 0.68, halfWidth * 0.4, height * 0.2) ||
          inEllipse(dx, up, halfWidth * 0.38, height * 0.7, halfWidth * 0.36, height * 0.18) ||
          inEllipse(side, up, halfWidth * 0.98, height * 0.42, halfWidth * 0.3, height * 0.17) ||
          inEllipse(side, up, halfWidth * 0.4, height * 0.08, halfWidth * 0.26, height * 0.1)
        );
      },
      extra: (dx, up, color, shades) =>
        color !== shades[0] && hash(Math.round(dx), Math.round(up), 601 + seed) < 0.07 ? shades[1] : color,
    }),
    // Regice: a body that narrows to a pointed head, pointed shoulders, arms that taper down, legs, and lighter facets
    (halfWidth, height) => ({
      reach: 1.2,
      fz: 0.52,
      inside: (dx, up) => {
        const side = Math.abs(dx);
        return (up >= height * 0.12 &&
          up <= height &&
          side <= (up < height * 0.68 ? halfWidth * 0.62 : (halfWidth * 0.62 * (height - up)) / (height * 0.32))) ||
          (up >= height * 0.5 &&
            up <= height * 0.8 &&
            side <= halfWidth * 0.62 + halfWidth * 0.55 * (1 - Math.abs(up - height * 0.68) / (height * 0.18))) ||
          (side >= halfWidth * 0.74 &&
            side <= halfWidth * 1.1 &&
            up >= height * 0.14 &&
            up <= height * 0.6 &&
            side - halfWidth * 0.74 <= ((up - height * 0.14) / (height * 0.46)) * halfWidth * 0.36)
          ? true
          : up < height * 0.14 && side >= halfWidth * 0.14 && side <= halfWidth * 0.44;
      },
      extra: (dx, up, color, shades) =>
        color === shades[0]
          ? color
          : dx < -halfWidth * 0.12
            ? mix(color, shades[4], 0.35)
            : wrap(Math.round(dx + up), 7) === 0
              ? shades[4]
              : color,
    }),
    // Registeel: a block body with a rounded top, thick arms slanting out and down, feet, and a highlight on the upper left
    (halfWidth, height) => ({
      reach: 1.25,
      fz: 0.55,
      inside: (dx, up) => {
        const side = Math.abs(dx);
        return (up >= height * 0.12 &&
          ((up <= height * 0.6 && side <= halfWidth * 0.8) || inEllipse(dx, up, 0, height * 0.6, halfWidth * 0.8, height * 0.36))) ||
          segmentDistance(side, up, halfWidth * 1, height * 0.6, halfWidth * 1.08, height * 0.22) <= halfWidth * 0.24
          ? true
          : inEllipse(side, up, halfWidth * 0.34, height * 0.07, halfWidth * 0.22, height * 0.08);
      },
      extra: (dx, up, color, shades) =>
        color !== shades[0] && inEllipse(dx, up, -halfWidth * 0.3, height * 0.8, halfWidth * 0.2, height * 0.07) ? shades[4] : color,
    }),
    // Regieleki: a round core at 34% of its height with a bright centre, a bar through it, thin legs, and zigzag arms raised high
    (halfWidth, height) => {
      const armZigzag = [
          [0.3, 0.34],
          [0.76, 0.64],
          [0.66, 0.46],
          [1.16, 0.8],
          [1.04, 0.58],
          [1.55, 0.97],
        ],
        coreY = height * 0.34;
      return {
        reach: 1.65,
        fz: 0.34,
        inside: (dx, up) => {
          const side = Math.abs(dx);
          if (
            Math.hypot(dx, up - coreY) <= halfWidth * 0.42 ||
            (Math.abs(up - coreY) <= Math.max(2, height * 0.1) * (1 - side / (halfWidth * 1.1)) && side <= halfWidth * 1.05) ||
            segmentDistance(side, up, halfWidth * 0.22, coreY - halfWidth * 0.3, halfWidth * 0.4, 0) <= Math.max(1.1, halfWidth * 0.1)
          )
            return true;
          for (let i = 0; i < armZigzag.length - 1; i++)
            if (
              segmentDistance(
                side,
                up,
                armZigzag[i][0] * halfWidth,
                armZigzag[i][1] * height,
                armZigzag[i + 1][0] * halfWidth,
                armZigzag[i + 1][1] * height,
              ) <= Math.max(1.1, halfWidth * 0.11)
            )
              return true;
          return false;
        },
        extra: (dx, up, color, shades) =>
          color !== shades[0] && Math.hypot(dx, up - coreY) <= halfWidth * 0.22 ? mix(shades[4], [255, 255, 255], 0.3) : color,
      };
    },
    // Regidrago: an oval body with a crest of three spikes, arms ending in dragon heads with open jaws, teeth and an eye, and feet
    (halfWidth, height) => ({
      reach: 1.5,
      fz: 0.48,
      inside: (dx, up) => {
        const side = Math.abs(dx);
        if (inEllipse(dx, up, 0, height * 0.5, halfWidth * 0.55, height * 0.42)) return true;
        for (const crestX of [-0.32, 0, 0.32])
          if (
            up >= height * 0.84 &&
            up <= height * (crestX ? 1 : 1.08) &&
            Math.abs(dx - crestX * halfWidth) <= (height * (crestX ? 1 : 1.08) - up) * 0.45
          )
            return true;
        const jawX = side - halfWidth * 1.04,
          jawY = up - height * 0.52;
        return (Math.hypot(jawX, jawY * 1.1) <= halfWidth * 0.44 &&
          !(jawX > -halfWidth * 0.08 && Math.abs(jawY) < (jawX + halfWidth * 0.16) * 0.6)) ||
          (side >= halfWidth * 0.45 && side <= halfWidth * 0.7 && up >= height * 0.32 && up <= height * 0.56)
          ? true
          : inEllipse(side, up, halfWidth * 0.3, height * 0.07, halfWidth * 0.2, height * 0.08);
      },
      extra: (dx, up, color, shades) => {
        const side = Math.abs(dx),
          jawX = side - halfWidth * 1.04,
          jawY = up - height * 0.52;
        return Math.abs(jawX - halfWidth * 0.02) < 0.8 && Math.abs(jawY - height * 0.12) < 0.8
          ? shades[0]
          : color !== shades[0] &&
              jawX > -halfWidth * 0.1 &&
              Math.abs(Math.abs(jawY) - (jawX + halfWidth * 0.16) * 0.6) < 1.2 &&
              wrap(Math.round(side), 2) === 0
            ? [236, 230, 210]
            : color;
      },
    }),
  ],
  // Splits a statue's height into plinth height (ph), figure height (F) and the figure's half width (W).
  statueProportions = (height) => {
    const plinthHeight = Math.max(6, Math.round(height * 0.2)),
      figureHeight = height - plinthHeight;
    return {
      ph: plinthHeight,
      F: figureHeight,
      W: Math.max(6, Math.round(figureHeight * 0.32)),
    };
  };
/**
 * Paints a Regi statue (statue.regi picks the style and shape): a two-tier stone plinth with a row of glowing marks,
 * the figure shaded from the style's tint, and its glowing face dots. Records the face dots (statue.dots) and the
 * face centre (statue.glowAt) in view coordinates, for the glows drawn later.
 */
function paintRegiStatue(painter, statue) {
  const { T: theme, ox: offsetX, oy: offsetY } = painter,
    baseX = statue.x - offsetX,
    baseY = statue.y - offsetY,
    style = REGI_STYLES[statue.regi],
    { ph: plinthHeight, F: figureHeight, W: halfWidth } = statueProportions(statue.h),
    plinthHalfWidth = Math.max(5, Math.round(halfWidth * 0.85)),
    shape = REGI_SHAPES[statue.regi](halfWidth, figureHeight, statue.n | 0);
  paintFootShadow(painter, baseX, baseY, plinthHalfWidth + 2);
  const tint = style.tint,
    shades = [scaleColor(tint, 0.32), scaleColor(tint, 0.55), scaleColor(tint, 0.78), tint, mix(tint, [255, 255, 255], 0.35)];
  ((statue.dots = []),
    paintOutlined(painter, baseY, ({ set: set }) => {
      for (let row = 0; row < plinthHeight; row++) {
        const rowHalfWidth = row < plinthHeight / 2 ? plinthHalfWidth + 1 : plinthHalfWidth - 1,
          left = baseX - rowHalfWidth,
          right = baseX + rowHalfWidth;
        for (let x = left; x <= right; x++) {
          const across = (x - left + 0.5) / (right - left + 1);
          let color = theme.rock[across < 0.3 ? 4 : across < 0.7 ? 3 : 2];
          ((row === plinthHeight - 1 || row === Math.ceil(plinthHeight / 2) - 1) && (color = theme.rock[5]),
            row === Math.round(plinthHeight * 0.25) && wrap(x, 2) === 0 && (color = mix(color, style.glow, 0.5)),
            set(x, baseY - row, color));
        }
      }
      const standY = baseY - plinthHeight,
        reach = Math.ceil(halfWidth * shape.reach) + 2,
        isInside = (x, y) => shape.inside(x - baseX, standY - y);
      fillShaded(
        {
          set: set,
        },
        baseX - reach,
        standY - Math.ceil(figureHeight * 1.1) - 1,
        baseX + reach,
        standY,
        isInside,
        shades,
        shape.extra ? (x, y, color) => shape.extra(x - baseX, standY - y, color, shades) : null,
      );
      const faceY = standY - Math.round(figureHeight * shape.fz);
      for (const [dotColumn, dotRow] of style.dots) {
        const x = baseX + dotColumn * 2,
          y = faceY + dotRow * 2;
        (set(x, y, mix(style.glow, [255, 255, 255], 0.3)), statue.dots.push([x + offsetX, y + offsetY]));
      }
      statue.glowAt = [baseX + offsetX, faceY + offsetY];
    }));
}
// The gigas room, Regigigas's throne room: frosted flagstones, stone columns, the five Regi statues, a dotted motif round the
// battle ring, and falling snow.
const GIGAS_ROOM = {
    // Flagstones of 34 px, unevenly frosted where pixel.a is above -34 (fully from -4).
    floor(color, pixel) {
      const { T: theme, x: x, y: y, X: pixelX, Y: pixelY } = pixel;
      color = paintFlagstones(color, pixel, 34, 500);
      const frost = clamp01((pixel.a + 34) / 30) + (fbm(x * 1.5, y * 1.5, 501) - 0.5) * 0.6;
      return (frost > 0 && (color = mix(color, theme.frost, 0.6 * dither(clamp01(frost), 4, pixelX, pixelY))), color);
    },
    // Cobbles of 12 px with dark joints and lit tops, a gold stripe 5–6 px in, and the lip, a wall shade and a crevice line on
    // the first 3.2 px of the edge.
    path(color, pixel) {
      const { T: theme, x: x, y: y, X: pixelX, Y: pixelY } = pixel,
        depth = -pixel.p,
        stone = stoneCellAt(x, y, 12, 510);
      let pathColor = ramp(
        theme.path,
        dither(0.45 + (hash(stone.ax, stone.ay, 511) - 0.5) * 0.4 + (fbm(x, y, 512) - 0.5) * 0.2, 3, pixelX, pixelY) * 0.999,
      );
      return (
        stone.e < 0.7
          ? (pathColor = mix(pathColor, theme.crevice, 0.35))
          : stone.e < 1.6 && stone.up && (pathColor = scaleColor(pathColor, 1.04)),
        depth >= 5 && depth < 6 && (pathColor = mix(pathColor, theme.gold, 0.55)),
        depth < 1.3 ? (pathColor = theme.lip) : depth < 2.4 ? (pathColor = theme.wall[4]) : depth < 3.2 && (pathColor = theme.crevice),
        pathColor
      );
    },
    // Two dark lines (face rows 21 and 27), each with a frosted row next to it (22 and 28) that fades higher up the wall; on
    // row 24, a yellow motif dot every 7 px, every third one green.
    face(color, pixel) {
      const { T: theme } = pixel,
        height = pixel.kk;
      return (
        height === 21 || height === 27
          ? (color = mix(color, theme.wall[0], 0.6))
          : height === 22 || height === 28
            ? (color = mix(color, theme.frost, 0.4 * (1 - pixel.f)))
            : height === 24 &&
              wrap(pixel.Xv, 7) === 3 &&
              (color = mix(color, wrap(Math.floor(pixel.Xv / 7), 3) === 1 ? theme.motifG : theme.motifY, 0.45)),
        color
      );
    },
    // Frost on the first 1.1 px of each rock band, stronger near the floor.
    rim(color, pixel) {
      const { T: theme } = pixel;
      return (pixel.lc < 1.1 && (color = mix(color, theme.frost, 0.4 * clamp01(pixel.near * 1.6))), color);
    },
    spike: paintGigasColumn,
    grow: [1.7, 1.5],
    // Mounds that assign made statues become Regi statues; the rest are snow mounds.
    mound: (painter, mound) => (mound.regi != null ? paintRegiStatue(painter, mound) : paintSnowMound(painter, mound)),
    // Makes up to five mounds into statues: mounds at least 30 px behind the front prop, taken in angle order, one from each
    // fifth (searching out from its middle) and at least 40 px apart. Each is 48 or 40 px tall where fits(x, y, width, height)
    // allows, else 32. The tallest (then the nearest the middle) becomes Regidrago, then Regieleki, Regice, Registeel and Regirock.
    assign(props, fits) {
      const frontY = Math.max(...props.map((prop) => prop.y)),
        candidates = props
          .filter((prop) => prop.kind === 'mound' && prop.y < frontY - 30)
          .sort((first, second) => Math.atan2(first.y, first.x) - Math.atan2(second.y, second.x)),
        statues = [],
        isApart = (prop) => statues.every((statue) => Math.hypot(prop.x - statue.x, prop.y - statue.y) > 40);
      for (let regi = 0; regi < 5 && candidates.length; regi++) {
        const middle = Math.round((regi * (candidates.length - 1)) / 4);
        for (let offset = 0; offset < candidates.length; offset++) {
          const pick =
            candidates[middle + offset] && candidates[middle + offset].regi == null && isApart(candidates[middle + offset])
              ? candidates[middle + offset]
              : candidates[middle - offset] && candidates[middle - offset].regi == null && isApart(candidates[middle - offset])
                ? candidates[middle - offset]
                : null;
          if (pick) {
            ((pick.regi = regi), (pick.w = 9), statues.push(pick));
            break;
          }
        }
      }
      for (const statue of statues) {
        statue.h = 32;
        for (const height of [48, 40]) {
          const { W: halfWidth } = statueProportions(height);
          if (fits && fits(statue.x, statue.y, Math.ceil(halfWidth * 1.65), height)) {
            statue.h = height;
            break;
          }
        }
      }
      statues
        .sort((first, second) => second.h - first.h || Math.abs(first.x) - Math.abs(second.x))
        .forEach((statue, rank) => {
          statue.regi = [4, 3, 1, 2, 0][rank];
        });
    },
    // Two rings of motif dots round the battle ring (wall.ps: its x, y and radius), 2 × 2 px each and only on floor: 20 at 7 px
    // out, yellow and green in turn, and 28 at 13 px out, in pairs of each colour.
    // @returns {Array} the dots as [x, y, isGreen] in view position, which glow
    decor(painter, wall) {
      const { set: set, get: get, T: theme, ox: offsetX, oy: offsetY } = painter,
        litDots = [],
        [ringX, ringY, ringRadius] = wall.ps;
      for (const [radius, count, phase] of [
        [ringRadius + 7, 20, 0],
        [ringRadius + 13, 28, 0.5],
      ])
        for (let dot = 0; dot < count; dot++) {
          const angle = ((dot + phase) / count) * TAU,
            dotX = Math.round(ringX + Math.cos(angle) * radius),
            dotY = Math.round(ringY + Math.sin(angle) * radius),
            x = dotX - offsetX,
            y = dotY - offsetY;
          if (!wall.floor(x, y) || !wall.floor(x + 1, y + 1)) continue;
          const isGreen = radius > ringRadius + 10 ? (wrap(dot, 4) < 2 ? 1 : 0) : dot & 1,
            motifColor = isGreen ? theme.motifG : theme.motifY;
          (set(x, y, mix(get(x, y), motifColor, 0.55)),
            set(x + 1, y, mix(get(x + 1, y), motifColor, 0.4)),
            set(x, y + 1, mix(get(x, y + 1), motifColor, 0.4)),
            set(x + 1, y + 1, mix(get(x + 1, y + 1), theme.crevice, 0.5)),
            litDots.push([dotX, dotY, isGreen]));
        }
      return litDots;
    },
    dotFlicker: () => false,
    // Bakes a glow and the face dots of each statue, the glows of the yellow and green motif dots, 40 snowflakes across the
    // view box (and 40 px past each side), and 10 spots where streams of drops fall while the boss is low.
    prepare(lair, scene) {
      const theme = scene.T,
        random = rng(848484 + Math.round(scene.turn * 10)),
        baked = (lair.R = {
          T: theme,
        }),
        viewBox = scene.vb;
      ((baked.statues = scene.props
        .filter((prop) => prop.regi != null && prop.glowAt)
        .map((prop, index) => {
          const glowRgb = REGI_STYLES[prop.regi].glow.join(',');
          return {
            at: prop.glowAt,
            foot: [prop.x, prop.y],
            blob: makeGlowSprite(44, 34, glowRgb, 1),
            dots: makeDotsSprite(prop.dots, glowRgb, 0.4),
            ph: index * 1.3,
          };
        })),
        (baked.motifY = makeDotsSprite(
          scene.lit.filter((dot) => !dot[2]),
          theme.motifY.join(','),
          0.35,
        )),
        (baked.motifG = makeDotsSprite(
          scene.lit.filter((dot) => dot[2]),
          theme.motifG.join(','),
          0.35,
        )),
        (baked.snow = []));
      for (let i = 0; i < 40; i++)
        baked.snow.push({
          x: random.range(viewBox.x0 - 40, viewBox.x1 + 40),
          ph: random.range(0, 1),
          p: random.int(420, 900),
          sw: random.range(3, 9),
          sp: random.range(0.3, 0.9),
          h: random.range(160, 280),
          big: random.chance(0.2),
        });
      ((baked.top = viewBox.y0 - 60), (baked.falls = []));
      for (let i = 0; i < 10; i++)
        baked.falls.push({
          x: Math.round(random.range(viewBox.x0 + 8, viewBox.x1 - 8)),
          y: Math.round(random.range(viewBox.y0 + 6, viewBox.y1 - 6)),
          ph: random.int(0, 400),
          P: random.int(70, 130),
        });
    },
    // The statues glow and pulse, more while the boss is low and less once it is gone; the motif dots light up with the boss's
    // energy above 0.42 (not once it is gone), and a little while it is low.
    under(ctx, lair, frameInfo) {
      const baked = lair.R,
        { t: time, E: energy } = frameInfo,
        lowLevel = frameInfo.lowLv,
        bossFade = frameInfo.gone ? 0.35 : 1;
      for (const statue of baked.statues) {
        const glow = (0.16 + 0.1 * Math.sin(time * 0.9 + statue.ph) + lowLevel * (0.32 + 0.14 * Math.sin(time * 2 + statue.ph))) * bossFade;
        ((ctx.globalAlpha = Math.min(1, glow)),
          ctx.drawImage(statue.blob, statue.at[0] - 22, statue.at[1] - 9),
          statue.dots && ((ctx.globalAlpha = Math.min(1, glow * 2.2)), ctx.drawImage(statue.dots.c, statue.dots.x, statue.dots.y)));
      }
      const motifAlpha = clamp01((energy - 0.42) * 2.2) * (frameInfo.gone ? 0 : 1) + lowLevel * 0.2;
      if (motifAlpha > 0.01)
        for (const motif of [baked.motifY, baked.motifG])
          motif && ((ctx.globalAlpha = Math.min(1, motifAlpha)), ctx.drawImage(motif.c, motif.x, motif.y));
    },
    // Snowflakes fall and sway through the room, fading in at the top and out at the bottom; while the boss is low, each spot
    // drops a stream of 8 drops down 150 px, swaying together.
    over(ctx, lair, frameInfo) {
      const baked = lair.R,
        { frame: frame, t: time } = frameInfo,
        lowLevel = frameInfo.lowLv;
      ctx.fillStyle = baked.T.dust;
      for (let i = 0; i < baked.snow.length; i++) {
        const flake = baked.snow[i],
          progress = (flake.ph + frame / flake.p) % 1,
          x = Math.round(flake.x + Math.sin(time * flake.sp + i) * flake.sw),
          y = Math.round(baked.top + progress * flake.h);
        ((ctx.globalAlpha = 0.45 * Math.min(1, progress * 6, (1 - progress) * 5)),
          ctx.fillRect(x, y, flake.big ? 2 : 1, flake.big ? 2 : 1));
      }
      if (lowLevel > 0.05) {
        const drift = (hash(frame >> 2, 1, 520) - 0.5) * 2;
        for (const fall of baked.falls) {
          const progress = ((frame + fall.ph) % fall.P) / fall.P;
          ctx.globalAlpha = 0.55 * lowLevel * Math.sin(progress * Math.PI);
          for (let drop = 0; drop < 8; drop++) {
            const offset = (progress * 150 + drop * 19) % 150;
            ctx.fillRect(Math.round(fall.x + drift + ((drop * 3) % 2)), Math.round(fall.y - 150 + offset), 1, 2);
          }
        }
      }
    },
  },
  // The gigas room's two colours for the battle ring of a chamber battle, as in the engine's table of ring colours by room
  // (the web code has no caller).
  CHAMBER_RINGS2 = {
    gigas: [
      [255, 252, 238],
      [232, 188, 70],
    ],
  },
  // Each room's hooks. The chambers call floor, face, rim, spike and mound; the engine's copy calls the others.
  // - floor(color, pixel) and path(color, pixel) recolour a floor or path pixel. pixel: T (the theme), x, y (its position),
  //   X, Y (for dithering), p (its distance from the path's edge: above 0 on the floor, below 0 on the path), a (a value from
  //   the caller, which the gigas frost uses).
  // - face(color, pixel) recolours a wall face pixel: kk is its row on the face, f how far up the wall it is (0–1), vx, vy or
  //   Xv, Yv its view position. rim(color, pixel) recolours the rock around the floor: near is how near the floor it is (0–1),
  //   bi its rock band and lc how far into that band (bands are 6.5 px).
  // - spike(painter, prop) and mound(painter, prop) paint props; grow scales the spikes' [height, width]. assign(props, fits)
  //   may turn some props into others before they are painted; decor(painter, wall) decorates the walls and returns points
  //   that glow. painter: set(x, y, color), get(x, y), T, and ox, oy (buffer = view position − ox, oy).
  // - dotFlicker(frame): while the boss is low, whether the glowing dots flare brighter on that frame. prepare(lair, scene)
  //   bakes the room's animated lights into lair.R; under(ctx, lair, frameInfo) draws them below the fighters and over(ctx,
  //   lair, frameInfo) above. frameInfo: frame, t (time), E (the boss's energy), low and lowLv (the boss is low on HP, and
  //   how much), gone (it has fainted), boss (its view position, or null).
  ROOMS2 = {
    electric: ELECTRIC_ROOM,
    dragon: DRAGON_ROOM,
    steel: STEEL_ROOM,
    gigas: GIGAS_ROOM,
  };
export { CHAMBER_RINGS2, ROOMS2, THEMES2 };
