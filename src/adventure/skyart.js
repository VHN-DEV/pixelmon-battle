// The sky route's floating islands and its far clouds, drawn pixel by pixel in code (the blind judges, 2026-12-06: "the floating
// islands are flat, smooth, gradient-shaded triangles with no pixel texture", "the clouds are soft vector blobs"). Plain arithmetic,
// so a picture can be looked at without a browser.
//   isletPixels(v)    -> { w, h, data }  v: 0-2 (three islands: broad, tall, small). A turf top with a lit far rim and a lip that
//                        hangs over, rock below in tilted strata lit from the left, roots and a vine, a stepped tip
//   farCloudPixels(v) -> { w, h, data }  v: 0-3. A cloud far below, seen from above: a lit far edge, a flat body, a shaded near
//                        edge, hard stepped outlines
const hash = (x, y, s = 0) => {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const INK = [28, 31, 58];
const GRASS = [
    [58, 116, 18],
    [74, 144, 20],
    [84, 158, 24],
    [104, 172, 30],
    [142, 198, 54],
  ],
  ROCK = [
    [52, 46, 40],
    [78, 68, 58],
    [112, 98, 80],
    [146, 130, 106],
    [182, 166, 140],
  ],
  ROOT = [
    [70, 46, 26],
    [112, 78, 44],
  ],
  VINE = [
    [40, 96, 30],
    [92, 164, 44],
  ];
const ISLETS = [
  { w: 64, h: 60, rx: 30, ry: 9, deep: 46 },
  { w: 48, h: 66, rx: 22, ry: 7, deep: 54 },
  { w: 40, h: 40, rx: 18, ry: 6, deep: 30 },
];
const islets = {};
export function isletPixels(v = 0) {
  if (islets[v]) return islets[v];
  const I = ISLETS[v] || ISLETS[0],
    { w, h, rx, ry, deep } = I,
    data = new Uint8ClampedArray(w * h * 4),
    cx = w / 2 - 0.5,
    gy = ry + 1,
    S = 700 + v * 31;
  const put = (x, y, c) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const o = (y * w + x) * 4;
    data[o] = c[0];
    data[o + 1] = c[1];
    data[o + 2] = c[2];
    data[o + 3] = 255;
  };
  const has = (x, y) => x >= 0 && y >= 0 && x < w && y < h && data[(y * w + x) * 4 + 3] > 0;
  // the rock: an upside-down hill, its outline stepped in bands, one side spur and a tip off centre
  const tip = Math.round((hash(1, 2, S) - 0.5) * rx * 0.5),
    half = (y) => {
      const t = (y - gy) / deep;
      if (t < 0 || t > 1) return -1;
      const band = Math.floor((y - gy) / 5);
      return Math.max(0, (rx - 2) * (1 - t) ** 0.62 + (hash(band, 3, S) - 0.5) * 3.2 - (t > 0.5 ? 1 : 0));
    };
  const mid = (y) => cx + tip * Math.max(0, (y - gy) / deep) ** 1.4;
  for (let y = gy; y <= gy + deep; y++) {
    const hw = half(y),
      m = mid(y);
    if (hw < 0) continue;
    for (let x = Math.round(m - hw); x <= Math.round(m + hw); x++) {
      const u = hw ? (x - m) / hw : 0,
        band = Math.floor((y - gy + (x - cx) * 0.18) / 5),
        seam = (y - gy + Math.floor((x - cx) * 0.18)) % 5 === 0 && hash(x >> 2, band, S + 1) < 0.8;
      let tone = u < -0.45 ? 4 : u < 0.05 ? 3 : u < 0.55 ? 2 : 1;
      if (hash(band, 7, S) < 0.4) tone = Math.max(1, tone - 1); // (lit from the left, every other band a shade darker)
      if (seam) tone = Math.max(0, tone - 2);
      else if (hash(x, y, S + 2) < 0.05) tone = Math.max(1, tone - 1);
      else if (hash(x >> 1, y >> 1, S + 3) < 0.04 && tone < 4) tone++;
      if (y - gy < 4) tone = Math.max(0, tone - (y - gy < 2 ? 2 : 1)); // (the turf's shadow on the rock under it)
      put(x, y, ROCK[tone]);
    }
  }
  // cracks: short dark lines down the face
  for (let k = 0; k < 5 + v; k++) {
    const x0 = Math.round(cx + (hash(k, 11, S) - 0.5) * rx * 1.5),
      y0 = gy + 4 + Math.floor(hash(k, 12, S) * deep * 0.5),
      len = 3 + Math.floor(hash(k, 13, S) * 6);
    for (let i = 0; i < len; i++) {
      const x = x0 + (hash(k, i, S + 4) < 0.3 ? 1 : 0);
      if (has(x, y0 + i) && has(x + 2, y0 + i) && has(x - 2, y0 + i)) put(x, y0 + i, ROCK[0]);
    }
  }
  // the turf: lit along its far rim, tufts, a few flowers; its near edge hangs over the rock in uneven teeth
  const inTop = (x, y) => ((x - cx) / rx) ** 2 + ((y - gy + 1) / ry) ** 2 <= 1;
  for (let y = 0; y <= gy + 4; y++)
    for (let x = 0; x < w; x++) {
      const lipDrop = 1 + Math.floor(hash(x >> 1, 21, S) * 3.2),
        on = inTop(x, y) || (y > gy - 1 && inTop(x, y - lipDrop) && y - lipDrop <= gy);
      if (!on) continue;
      const far = !inTop(x, y - 1) || !inTop(x, y - 2),
        lip = (y >= gy - 1 && !inTop(x, y + 1 - 0)) || y > gy - 1,
        n = hash(x >> 1, y, S + 5);
      let c = GRASS[(x - cx) / rx < -0.2 ? 3 : (x - cx) / rx > 0.5 ? 1 : 2];
      if (far) c = GRASS[4];
      else if (lip) c = GRASS[y > gy ? 0 : 1];
      else if (n < 0.1) c = GRASS[0];
      else if (n > 0.9) c = GRASS[4];
      put(x, y, c);
    }
  for (let k = 0; k < 3 + (v === 0 ? 2 : 0); k++) {
    const x = Math.round(cx + (hash(k, 31, S) - 0.5) * rx * 1.3),
      y = Math.round(gy - 1 + (hash(k, 32, S) - 0.6) * ry * 0.9);
    if (inTop(x, y) && inTop(x, y - 2) && inTop(x - 2, y) && inTop(x + 2, y)) {
      put(x, y, k % 2 ? [255, 236, 120] : [255, 255, 255]);
      put(x, y + 1, GRASS[0]);
    }
  }
  // a boulder on the turf (the broad island) and roots and a vine hanging under the lip
  if (v === 0) {
    const bx = Math.round(cx + rx * 0.42),
      by = gy - 3;
    for (let y = -3; y <= 0; y++)
      for (let x = -3; x <= 3; x++)
        if (Math.abs(x) + (y < -2 ? 1 : 0) <= 3 - (y === -3 ? 1 : 0)) put(bx + x, by + y, ROCK[x < -1 ? 4 : x > 1 ? 2 : 3]);
    for (let x = -2; x <= 3; x++) put(bx + x, by + 1, GRASS[0]);
  }
  for (let k = 0; k < 4; k++) {
    const x = Math.round(cx + (hash(k, 41, S) - 0.5) * rx * 1.4),
      y0 = gy + 3,
      len = 4 + Math.floor(hash(k, 42, S) * 7),
      vine = k === 1;
    if (!has(x, y0)) continue;
    for (let i = 0; i < len; i++) {
      const xx = x + (i > 2 && hash(k, i, S + 6) < 0.35 ? (k % 2 ? 1 : -1) : 0);
      put(xx, y0 + i, (vine ? VINE : ROOT)[i % 3 === 0 ? 1 : 0]);
      if (vine && i % 3 === 1) put(xx + 1, y0 + i, VINE[1]);
    }
  }
  // inked round the outside
  const src = new Uint8ClampedArray(data),
    was = (x, y) => x >= 0 && y >= 0 && x < w && y < h && src[(y * w + x) * 4 + 3] > 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) if (!was(x, y) && (was(x - 1, y) || was(x + 1, y) || was(x, y - 1) || was(x, y + 1))) put(x, y, INK);
  return (islets[v] = { w, h, data });
}
const FAR = [
    [214, 234, 252],
    [186, 216, 246],
    [150, 190, 232],
  ],
  fars = {};
export function farCloudPixels(v = 0) {
  if (fars[v]) return fars[v];
  const w = 72 + (v % 2) * 24,
    h = 22 + (v >> 1) * 6,
    data = new Uint8ClampedArray(w * h * 4),
    S = 900 + v * 17,
    n = 4 + (v % 3);
  const puffs = Array.from({ length: n }, (_, i) => ({
    x: 12 + ((i + 0.5) * (w - 24)) / n + (hash(i, 1, S) - 0.5) * 6,
    y: h * 0.5 + (hash(i, 2, S) - 0.5) * 5,
    r: h * 0.3 + hash(i, 3, S) * h * 0.14,
  }));
  const base = (x, y) =>
    x >= 0 &&
    y >= 0 &&
    x < w &&
    y < h &&
    (puffs.some((p) => (x - p.x) ** 2 + ((y - p.y) * 1.3) ** 2 <= p.r * p.r) ||
      ((x - w / 2) / (w / 2 - 8)) ** 2 + ((y - h * 0.56) / (h * 0.26)) ** 2 <= 1);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!base(x, y)) continue;
      const o = (y * w + x) * 4,
        top = !base(x, y - 1) || !base(x, y - 2) || !base(x - 1, y - 1),
        belly = !base(x, y + 1) || !base(x, y + 2);
      const c = top ? FAR[0] : belly ? FAR[2] : FAR[1];
      data[o] = c[0];
      data[o + 1] = c[1];
      data[o + 2] = c[2];
      data[o + 3] = 255;
    }
  return (fars[v] = { w, h, data });
}
