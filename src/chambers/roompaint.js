// Pixel-art painting of the chamber rooms (rock and ice themes): hashing and noise, colour helpers, dithering, and painters for
// the room's parts. A painter is { set(x, y, colour), get(x, y), T: theme, ox, oy }; colours are [r, g, b].

const hash = (x, y, seed = 0) => {
    let value = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
    return ((value = Math.imul(value ^ (value >>> 13), 1274126177)), ((value ^ (value >>> 16)) >>> 0) / 4294967296);
  },
  // smooth value noise with cells of the given size, and three octaves of it
  valueNoise = (x, y, cell, seed) => {
    const gridX = x / cell,
      gridY = y / cell,
      x0 = Math.floor(gridX),
      y0 = Math.floor(gridY),
      fracX = gridX - x0,
      fracY = gridY - y0,
      easeX = fracX * fracX * (3 - 2 * fracX),
      easeY = fracY * fracY * (3 - 2 * fracY),
      v00 = hash(x0, y0, seed),
      v10 = hash(x0 + 1, y0, seed),
      v01 = hash(x0, y0 + 1, seed),
      v11 = hash(x0 + 1, y0 + 1, seed);
    return v00 + (v10 - v00) * easeX + (v01 - v00) * easeY + (v00 - v10 - v01 + v11) * easeX * easeY;
  },
  fbm = (x, y, seed) => valueNoise(x, y, 26, seed) * 0.5 + valueNoise(x, y, 11, seed + 1) * 0.3 + valueNoise(x, y, 5, seed + 2) * 0.2,
  // a seeded random generator (mulberry32)
  rng = (seed) => {
    let state = seed >>> 0;
    const next = () => {
      state = (state + 1831565813) | 0;
      let value = Math.imul(state ^ (state >>> 15), 1 | state);
      return ((value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value), ((value ^ (value >>> 14)) >>> 0) / 4294967296);
    };
    return {
      next: next,
      range: (min, max) => min + (max - min) * next(),
      int: (min, max) => Math.floor(min + (max - min + 1) * next()),
      chance: (probability) => next() < probability,
    };
  },
  clamp01 = (value) => (value < 0 ? 0 : value > 1 ? 1 : value),
  smoothstep = (edge0, edge1, value) => {
    const amount = clamp01((value - edge0) / (edge1 - edge0));
    return amount * amount * (3 - 2 * amount);
  },
  mix = (from, to, amount) => [
    from[0] + (to[0] - from[0]) * amount,
    from[1] + (to[1] - from[1]) * amount,
    from[2] + (to[2] - from[2]) * amount,
  ],
  scaleColor = (color, factor) => [color[0] * factor, color[1] * factor, color[2] * factor],
  addColor = (color, add, factor = 1) => [color[0] + add[0] * factor, color[1] + add[1] * factor, color[2] + add[2] * factor],
  ramp = (colors, position) => colors[Math.max(0, Math.min(colors.length - 1, Math.floor(position * colors.length)))],
  // 4 × 4 ordered dithering: dither() rounds a value to levels steps with the pattern
  BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5],
  dither = (value, levels, x, y) => clamp01(Math.floor(value * levels + (BAYER[(x & 3) + (y & 3) * 4] + 0.5) / 16) / levels),
  // modulo that stays positive
  wrap = (value, size) => ((value % size) + size) % size;
/** Signed distance from a point to a box with rounded corners (negative inside). */
function roundedBoxDistance(px, py, left, top, right, bottom, radius) {
  const centerX = (left + right) / 2,
    centerY = (top + bottom) / 2,
    halfWidth = (right - left) / 2 - radius,
    halfHeight = (bottom - top) / 2 - radius,
    dx = Math.abs(px - centerX) - halfWidth,
    dy = Math.abs(py - centerY) - halfHeight;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - radius;
}
// a minimum with a soft blend over softness
const smoothMin = (first, second, softness) => {
    const blend = clamp01(0.5 + (0.5 * (second - first)) / softness);
    return second + (first - second) * blend - softness * blend * (1 - blend);
  },
  // colours of each theme; ramps run from dark to light
  THEMES = {
    rock: {
      dark: [16, 9, 7],
      floor: [
        [156, 106, 63],
        [167, 116, 70],
        [178, 126, 77],
        [189, 137, 85],
      ],
      worn: [128, 85, 52],
      grain: [204, 158, 104],
      crevice: [74, 44, 28],
      path: [
        [194, 140, 72],
        [204, 152, 80],
        [214, 165, 90],
        [224, 179, 102],
      ],
      pathEdge: [170, 116, 62],
      spark: [250, 226, 160],
      ringCut: [168, 112, 58],
      wall: [
        [30, 17, 12],
        [50, 30, 20],
        [74, 46, 30],
        [100, 64, 40],
        [128, 86, 54],
        [154, 108, 68],
        [178, 132, 86],
      ],
      lip: [196, 148, 96],
      rock: [
        [20, 11, 8],
        [38, 22, 15],
        [58, 36, 24],
        [84, 55, 36],
        [116, 79, 52],
        [162, 116, 76],
      ],
      mound: [
        [34, 20, 13],
        [70, 44, 28],
        [102, 68, 44],
        [132, 92, 60],
        [160, 116, 76],
        [196, 150, 100],
      ],
      panel: [
        [96, 64, 42],
        [112, 76, 50],
        [124, 86, 56],
      ],
      block: [
        [84, 54, 34],
        [104, 70, 44],
        [126, 88, 56],
      ],
      dotHi: [214, 170, 112],
      dot: [168, 122, 78],
      dotLo: [62, 38, 24],
      day: [255, 236, 186],
      warm: [70, 48, 18],
      shaft: [255, 228, 168],
      dust: '#ffe8b4',
      glow: '255,196,96',
      aura: '255,170,80',
      dotGlow: [255, 214, 120],
    },
    ice: {
      dark: [6, 10, 20],
      floor: [
        [150, 174, 198],
        [162, 186, 208],
        [174, 197, 218],
        [186, 208, 228],
      ],
      worn: [112, 136, 164],
      grain: [236, 246, 255],
      crevice: [36, 54, 80],
      path: [
        [148, 206, 228],
        [164, 218, 236],
        [180, 228, 242],
        [196, 236, 248],
      ],
      pathEdge: [106, 166, 198],
      spark: [244, 252, 255],
      ringCut: [86, 150, 190],
      wall: [
        [10, 16, 30],
        [20, 30, 50],
        [34, 48, 72],
        [52, 70, 98],
        [74, 96, 126],
        [100, 124, 154],
        [130, 154, 182],
      ],
      lip: [200, 222, 238],
      rock: [
        [24, 42, 74],
        [52, 92, 136],
        [90, 148, 192],
        [140, 198, 230],
        [196, 234, 250],
        [246, 253, 255],
      ],
      mound: [
        [26, 38, 58],
        [56, 74, 100],
        [88, 110, 136],
        [150, 172, 196],
        [204, 222, 238],
        [240, 248, 254],
      ],
      panel: [
        [66, 86, 112],
        [78, 100, 126],
        [90, 112, 138],
      ],
      block: [
        [58, 76, 102],
        [76, 96, 124],
        [96, 118, 146],
      ],
      dotHi: [214, 242, 255],
      dot: [150, 198, 226],
      dotLo: [30, 44, 66],
      day: [222, 240, 255],
      warm: [18, 38, 62],
      shaft: [196, 230, 255],
      dust: '#eef9ff',
      glow: '118,208,248',
      aura: '120,206,255',
      dotGlow: [150, 240, 255],
      ice: true,
      frost: [226, 240, 252],
      glaze: [150, 196, 226],
      mist: [214, 232, 248],
    },
  },
  // the default dot panel: rows of 6-dot cells (2 columns of 3); ornamentLine() mirrors a row
  ORNAMENT = [
    [63, 9, 27, 18, 45, 12, 33],
    [36, 63, 7, 56, 21, 42, 30],
  ],
  mirrorDots = (bits) => ((bits & 7) << 3) | ((bits >> 3) & 7),
  ornamentLine = (row) => [...row, ...row.slice(0, -1).reverse().map(mirrorDots)];
/**
 * A panel of dots set in a brick wall, centred at centerX above bottomY; inside(x, y) limits it to the room. Returns where the
 * dots are, to light them later.
 */
function paintDotPanel(painter, centerX, bottomY, inside, rows = ORNAMENT.map(ornamentLine)) {
  const { set: set, get: get, T: theme } = painter,
    dotSpots = [],
    columns = rows[0].length,
    width = columns * 10 + 10,
    height = rows.length * 15 + 4,
    border = 4,
    left = centerX - Math.round(width / 2),
    top = bottomY - 12 - height;
  for (let y = top - border; y < top + height + border; y++)
    for (let x = left - border; x < left + width + border; x++) {
      if (!inside(x, y)) continue;
      if (!(x >= left && x < left + width && y >= top && y < top + height)) {
        const brick = Math.floor((x - left + border + (Math.floor((y - top + border) / 6) & 1 ? 5 : 0)) / 10),
          mortar = wrap(y - top + border, 6) === 0 || wrap(x - left + border + (Math.floor((y - top + border) / 6) & 1 ? 5 : 0), 10) === 0;
        let color = theme.block[1 + (hash(brick, Math.floor((y - top) / 6), 51) < 0.4 ? 1 : 0) - (y >= top + height ? 1 : 0)];
        if ((mortar && (color = theme.wall[1]), hash(x, y, 52) < 0.06 && (color = scaleColor(color, 0.9)), theme.ice)) {
          const row = wrap(y - top + border, 6);
          row === 1 && hash(x, y, 55) < 0.8
            ? (color = mix(color, theme.frost, y < top ? 0.75 : 0.5))
            : row === 2 && hash(x, y, 56) < 0.3 && (color = mix(color, theme.frost, 0.3));
        }
        set(x, y, color);
        continue;
      }
      const panelX = x - left,
        panelY = y - top;
      let color = ramp(theme.panel, dither(0.45 + (fbm(x, y * 2, 53) - 0.5) * 0.5, 3, x, y) * 0.999);
      (hash(x, y, 54) < 0.05 && (color = scaleColor(color, 0.92)),
        panelY < 2 || panelX < 2
          ? (color = theme.wall[1])
          : panelY < 3 || panelX < 3
            ? (color = mix(color, theme.wall[2], 0.6))
            : (panelY >= height - 1 || panelX >= width - 1) && (color = theme.lip),
        set(x, y, color));
    }
  if (
    (rows.forEach((row, rowIndex) =>
      row.forEach((dots, column) => {
        for (let dot = 0; dot < 6; dot++) {
          const dotColumn = dot < 3 ? 0 : 1,
            dotRow = dot % 3,
            dotX = left + 6 + column * 10 + dotColumn * 4,
            dotY = top + 5 + rowIndex * 15 + dotRow * 4;
          if (!((dots >> dot) & 1)) {
            set(dotX, dotY + 1, mix(get(dotX, dotY + 1), theme.panel[0], 0.7));
            continue;
          }
          (set(dotX + 2, dotY + 1, theme.dotLo),
            set(dotX + 1, dotY + 2, theme.dotLo),
            set(dotX + 2, dotY + 2, theme.dotLo),
            set(dotX, dotY, theme.dotHi),
            set(dotX + 1, dotY, theme.dot),
            set(dotX, dotY + 1, theme.dot),
            set(dotX + 1, dotY + 1, mix(theme.dot, theme.dotLo, 0.45)),
            dotSpots.push([dotX + painter.ox, dotY + painter.oy]));
        }
      }),
    ),
    theme.ice)
  ) {
    const y = top + height + border;
    for (let x = left - border + 1; x < left + width + border - 1; x++) {
      const roll = hash(x, 7, 57);
      roll > 0.24 ||
        !inside(x, y) ||
        (paintIcicle(painter, x, y, 2 + Math.round(7 * hash(x, 8, 57) * hash(x, 9, 57) * 1.6), roll < 0.12 ? 2 : 1, inside), (x += 1));
    }
  }
  return dotSpots;
}
/** A rock spike with its shadow, bands and grain. */
function paintSpike(painter, spike) {
  const { set: set, get: get, T: theme, ox: offsetX, oy: offsetY } = painter,
    baseX = spike.x - offsetX,
    baseY = spike.y - offsetY,
    lean = spike.lean ?? (hash(spike.n, 3, 70) - 0.5) * 0.3;
  for (let x = Math.round(baseX - spike.w - 2); x <= Math.round(baseX + spike.w + 4); x++)
    (set(x, baseY + 1, scaleColor(get(x, baseY + 1), 0.6)), set(x + 1, baseY + 2, scaleColor(get(x + 1, baseY + 2), 0.8)));
  const bands = [0.3 + 0.2 * hash(spike.n, 4, 70), 0.6 + 0.2 * hash(spike.n, 5, 70)];
  for (let row = 0; row <= spike.h; row++) {
    const progress = row / spike.h;
    let halfWidth = spike.w * Math.pow(1 - progress, 0.85) + (row < 2 ? 1 : 0);
    for (const band of bands) Math.abs(progress - band) < 0.06 && (halfWidth += 0.9);
    halfWidth += (hash(row >> 1, spike.n, 71) - 0.5) * 1.1 * (1 - progress);
    const centerX = baseX + lean * row + (hash(row >> 2, spike.n, 72) - 0.5) * 0.8,
      left = Math.round(centerX - halfWidth),
      right = Math.round(centerX + halfWidth);
    for (let x = left; x <= right; x++) {
      const across = (x - left + 0.5) / (right - left + 1),
        shade = across < 0.3 ? 4 : across < 0.55 ? 3 : across < 0.8 ? 2 : 1;
      let color = theme.rock[shade];
      ((x === left || x === right) && (color = theme.rock[0]),
        wrap(row + Math.round(across * 5), 7) === 0 && x !== left && (color = scaleColor(color, 0.86)),
        hash(x, row, spike.n & 255) < 0.08 && (color = scaleColor(color, 0.88)),
        row < 3 && (color = mix(color, theme.rock[1], 0.4)),
        set(x, baseY - row, color));
    }
    (right - left > 2 && hash(row, spike.n, 73) < 0.25 && set(left + 1, baseY - row, theme.rock[5]),
      right - left < 1 && row > spike.h - 2 && set(left, baseY - row, theme.rock[4]));
  }
}
// where the light comes from, for the mounds
const LIGHT_DIR = [-0.75, -0.6];
/** A round rock mound, lit from LIGHT_DIR. */
function paintMound(painter, mound) {
  const { set: set, get: get, T: theme, ox: offsetX, oy: offsetY } = painter,
    baseX = mound.x - offsetX,
    baseY = mound.y - offsetY;
  for (let x = baseX - mound.rw - 1; x <= baseX + mound.rw + 3; x++)
    (set(x, baseY + 1, scaleColor(get(x, baseY + 1), 0.62)), set(x + 1, baseY + 2, scaleColor(get(x + 1, baseY + 2), 0.82)));
  for (let dy = -mound.rh * 2; dy <= 0; dy++)
    for (let dx = -mound.rw - 1; dx <= mound.rw + 1; dx++) {
      const nx = dx / mound.rw,
        ny = (dy + mound.rh) / mound.rh,
        wobble = (hash(Math.round(dx / 3), Math.round(dy / 3), mound.n) - 0.5) * 0.18,
        distance = nx * nx + ny * ny;
      if (distance > 1 + wobble) continue;
      const nz = Math.sqrt(Math.max(0, 1 - distance)),
        light = clamp01(0.5 + nx * LIGHT_DIR[0] * 0.45 + ny * LIGHT_DIR[1] * 0.5 + nz * 0.3 - 0.12);
      let color = ramp(theme.mound, 0.2 + light * 0.78);
      (distance > 0.8 + wobble ? (color = theme.mound[0]) : wrap(dy + Math.round(nx * 3), 4) === 0 && (color = scaleColor(color, 0.9)),
        set(baseX + dx, baseY + dy, color));
    }
  const shineX = baseX - Math.round(mound.rw * 0.35),
    shineY = baseY - Math.round(mound.rh * 1.55);
  (set(shineX, shineY, theme.mound[5]), set(shineX + 1, shineY, theme.mound[4]));
}
/** A shaft of light as its own canvas, with where to draw it; time animates its flicker (0: still). */
function makeBeam(theme, beam, time) {
  const width = Math.ceil(beam.rx * 2 + Math.abs(beam.lean) * beam.top + 8),
    height = beam.top + beam.ry + 2,
    canvas = document.createElement('canvas');
  ((canvas.width = width), (canvas.height = height));
  const originX = beam.lean > 0 ? beam.rx + 4 : width - beam.rx - 4,
    context = canvas.getContext('2d'),
    image = context.createImageData(width, height),
    data = image.data,
    [red, green, blue] = theme.shaft;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const above = beam.top - y - 0.5,
        up = Math.max(0, above),
        halfWidth =
          above >= 0 ? beam.rx * (1 - (0.38 * up) / beam.top) : beam.rx * Math.sqrt(Math.max(0, 1 - (above / beam.ry) * (above / beam.ry)));
      if (halfWidth < 0.5) continue;
      const across = (x + 0.5 - originX - beam.lean * up) / halfWidth;
      if (Math.abs(across) >= 1) continue;
      const edgeFade = smoothstep(1, 0.7, Math.abs(across)),
        noise = valueNoise(across * 40 + 100, time, 7, 95) * 0.6 + valueNoise(across * 40 + 100, time, 2.6, 96) * 0.4,
        flicker = time ? Math.pow(Math.max(0, noise - 0.4) / 0.6, 1.4) * 1.9 : 0.6 + 0.4 * noise,
        heightFade = (0.5 + (0.5 * up) / beam.top) * smoothstep(-beam.ry, beam.ry * 2.2, above),
        alpha = (time ? 0.42 : 0.3) * beam.a * edgeFade * flicker * heightFade;
      if (alpha < 0.004) continue;
      const offset = (y * width + x) * 4;
      ((data[offset] = red),
        (data[offset + 1] = green),
        (data[offset + 2] = blue),
        (data[offset + 3] = Math.round(255 * Math.min(1, alpha))));
    }
  return (
    context.putImageData(image, 0, 0),
    {
      c: canvas,
      x: beam.x - originX,
      y: beam.y - beam.top,
    }
  );
}
/** An icicle hanging from (x, top), one or two pixels wide. */
function paintIcicle(painter, x, top, length, width = 1, inside = null) {
  const { set: set, T: theme } = painter;
  for (let step = 0; step < length; step++) {
    const wide = width > 1 && step < length * 0.55,
      y = top + step;
    if (inside && !inside(x, y)) return;
    (set(x, y, step === length - 1 ? theme.rock[5] : step < 1 ? theme.rock[3] : theme.rock[4]),
      wide ? set(x + 1, y, (step < 1, theme.rock[2])) : step < length - 1 && set(x + 1, y, mix(theme.rock[1], theme.wall[1], 0.5)));
  }
}
/** An ice crystal with facets, a crack and snow at its foot. */
function paintCrystal(painter, crystal) {
  const { set: set, get: get, T: theme, ox: offsetX, oy: offsetY } = painter,
    baseX = crystal.x - offsetX,
    baseY = crystal.y - offsetY,
    lean = (crystal.lean ?? (hash(crystal.n, 3, 70) - 0.5) * 0.3) * 1.7,
    height = Math.round(crystal.h * 1.06),
    width = crystal.w * 0.8;
  for (let x = Math.round(baseX - width - 2); x <= Math.round(baseX + width + 4); x++)
    (set(x, baseY + 1, scaleColor(get(x, baseY + 1), 0.62)), set(x + 1, baseY + 2, scaleColor(get(x + 1, baseY + 2), 0.8)));
  const facetSplit = 0.36 + 0.14 * hash(crystal.n, 6, 74),
    waist = 0.58 + 0.22 * hash(crystal.n, 7, 74),
    crackAt = hash(crystal.n, 8, 74) < 0.5 ? Math.round(height * (0.3 + 0.3 * hash(crystal.n, 9, 74))) : -9;
  let tipX = baseX;
  for (let row = 0; row <= height; row++) {
    const progress = row / height,
      halfWidth =
        (progress < waist ? width * (1 - (0.3 * progress) / waist) : width * 0.7 * (1 - (progress - waist) / (1 - waist))) +
        (row < 2 ? 1 : 0),
      centerX = baseX + lean * row,
      left = Math.round(centerX - halfWidth),
      right = Math.round(centerX + halfWidth),
      span = right - left + 1,
      facet = left + Math.floor(facetSplit * span);
    tipX = Math.round(centerX);
    for (let x = left; x <= right; x++) {
      const across = (x - left + 0.5) / span;
      let color = x < facet ? theme.rock[4] : x === facet ? theme.rock[5] : across < 0.8 ? theme.rock[3] : theme.rock[2];
      (x < facet && wrap(x - row, 6) === 0 && progress < waist && (color = theme.rock[3]),
        (x === left || x === right) && (color = x === left ? theme.rock[1] : theme.rock[0]),
        Math.abs(row - crackAt - (x - left) * 0.6) < 0.5 && x > left && x < right && (color = mix(color, theme.rock[1], 0.5)),
        hash(x, row, crystal.n & 255) < 0.05 && x !== left && x !== right && (color = theme.rock[5]),
        set(x, baseY - row, color));
    }
  }
  set(tipX, baseY - height - 1, theme.rock[5]);
  const baseRadius = Math.round(width + 1.5);
  for (let dx = -baseRadius - 1; dx <= baseRadius + 1; dx++) {
    const snowHeight = Math.round(2.2 * (1 - (dx / (baseRadius + 1)) ** 2) + hash(dx, crystal.n, 75) * 0.8);
    for (let dy = 0; dy <= snowHeight; dy++)
      set(baseX + dx, baseY - dy + 1, dy === snowHeight ? theme.frost : mix(theme.frost, theme.mound[3], 0.35 + 0.3 * (dx > 0 ? 1 : 0)));
  }
}
/** A rock mound with snow on top. */
function paintSnowMound(painter, mound) {
  const { set: set, get: get, T: theme, ox: offsetX, oy: offsetY } = painter,
    baseX = mound.x - offsetX,
    baseY = mound.y - offsetY;
  for (let x = baseX - mound.rw - 1; x <= baseX + mound.rw + 3; x++)
    (set(x, baseY + 1, scaleColor(get(x, baseY + 1), 0.62)), set(x + 1, baseY + 2, scaleColor(get(x + 1, baseY + 2), 0.82)));
  for (let dy = -mound.rh * 2; dy <= 0; dy++)
    for (let dx = -mound.rw - 1; dx <= mound.rw + 1; dx++) {
      const nx = dx / mound.rw,
        ny = (dy + mound.rh) / mound.rh,
        wobble = (hash(Math.round(dx / 3), Math.round(dy / 3), mound.n) - 0.5) * 0.18,
        distance = nx * nx + ny * ny;
      if (distance > 1 + wobble) continue;
      const nz = Math.sqrt(Math.max(0, 1 - distance)),
        light = clamp01(0.5 + nx * LIGHT_DIR[0] * 0.45 + ny * LIGHT_DIR[1] * 0.5 + nz * 0.3 - 0.12),
        snowLine = -0.22 + (hash(dx >> 1, mound.n, 76) - 0.5) * 0.45 + nx * 0.15,
        snowy = ny < snowLine;
      let color = snowy ? ramp(theme.mound.slice(3), 0.15 + light * 0.85) : ramp(theme.mound.slice(0, 4), 0.25 + light * 0.7);
      (distance > 0.8 + wobble
        ? (color = snowy && ny < -0.2 && nx < 0.3 ? theme.mound[3] : theme.mound[0])
        : snowy && ny > snowLine - 0.18
          ? (color = mix(color, theme.mound[2], 0.45))
          : !snowy && wrap(dy + Math.round(nx * 3), 4) === 0 && (color = scaleColor(color, 0.9)),
        set(baseX + dx, baseY + dy, color));
    }
  const shineX = baseX - Math.round(mound.rw * 0.35),
    shineY = baseY - Math.round(mound.rh * 1.55);
  (set(shineX, shineY, theme.mound[5]), set(shineX + 1, shineY, theme.mound[5]));
}
export {
  BAYER,
  ORNAMENT,
  THEMES,
  addColor as addc,
  clamp01,
  dither as dith,
  fbm,
  hash,
  makeBeam,
  wrap as md,
  mix,
  scaleColor as mul,
  ornamentLine,
  paintCrystal,
  paintDotPanel,
  paintIcicle,
  paintMound,
  paintSnowMound,
  paintSpike,
  ramp,
  rng,
  roundedBoxDistance as sdRR,
  smoothMin as smin,
  valueNoise as smooth,
  smoothstep as sstep,
};
