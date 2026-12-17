// Pixel art drawn in code, in one hand (the badges, the item pictures, the things the player rides): a picture is layers of
// shapes, bottom to top, each in a four-step ramp [glint, light, mid, dark]. Every layer is lit from the top left (an edge over a
// lower layer or over nothing is light on its up and left side, dark on its down and right side), the whole is inked round the
// outside, and the lowest layer gets a glint. Plain arithmetic: it also runs in Node, to look at a picture without a browser.
export const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
// shapes: (x, y) -> inside?, on pixel centres, the picture's middle at (0, 0)
export const circle = (cx, cy, r) => (x, y) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
export const ell = (cx, cy, rx, ry, a = 0) => {
  const c = Math.cos(a),
    s = Math.sin(a);
  return (x, y) => {
    const u = (x - cx) * c + (y - cy) * s,
      v = -(x - cx) * s + (y - cy) * c;
    return (u / rx) ** 2 + (v / ry) ** 2 <= 1;
  };
};
export const poly = (pts) => (x, y) => {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i],
      [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
export const any =
    (...f) =>
    (x, y) =>
      f.some((g) => g(x, y)),
  all =
    (...f) =>
    (x, y) =>
      f.every((g) => g(x, y)),
  not = (f) => (x, y) => !f(x, y),
  mirror = (f) => (x, y) => f(-x, y);
export const bar = (x0, y0, x1, y1, w) => (x, y) => {
  const dx = x1 - x0,
    dy = y1 - y0,
    t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - x0 - t * dx, y - y0 - t * dy) <= w;
};
export const box = (x0, y0, x1, y1) => (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
export const ngon = (n, r, a0 = 0, cx = 0, cy = 0) =>
  poly(Array.from({ length: n }, (_, i) => [cx + Math.cos(a0 + (i * 2 * Math.PI) / n) * r, cy + Math.sin(a0 + (i * 2 * Math.PI) / n) * r]));
export const ring = (cx, cy, r, w) => all(circle(cx, cy, r), not(circle(cx, cy, r - w)));
export const star4 = (cx, cy, r, q = 0.36) =>
  poly(
    Array.from({ length: 8 }, (_, i) => {
      const a = (i * Math.PI) / 4 - Math.PI / 2,
        d = i % 2 ? r * q : r;
      return [cx + Math.cos(a) * d, cy + Math.sin(a) * d];
    }),
  );
const INK = hex('#1c1f3a');
/** layers [[shape, rampName], ...] -> { w, h, data } (RGBA). ramps: { name: [glint, light, mid, dark] }; glint: how many pixels (0-2). */
export function render(L, w, h, ramps, glint = 1) {
  L = L.filter((l) => l && l[0]);
  const at = new Int8Array(w * h).fill(-1),
    OX = (w - 1) / 2,
    OY = (h - 1) / 2; // which layer shows at each pixel
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      L.forEach(([f], i) => {
        if (f(x - OX, y - OY)) at[y * w + x] = i;
      });
  const get = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : at[y * w + x]),
    data = new Uint8ClampedArray(w * h * 4);
  const put = (x, y, c) => {
    const o = (y * w + x) * 4;
    data[o] = c[0];
    data[o + 1] = c[1];
    data[o + 2] = c[2];
    data[o + 3] = 255;
  };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = get(x, y);
      if (i < 0) {
        if (
          [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ].some(([dx, dy]) => get(x + dx, y + dy) >= 0)
        )
          put(x, y, INK);
        continue;
      } // the ink round the picture
      const ramp = ramps[L[i][1]].map(hex),
        up = get(x, y - 1),
        left = get(x - 1, y),
        down = get(x, y + 1),
        right = get(x + 1, y);
      const lit = (up !== i && up < i) || (left !== i && left < i),
        shade = (down !== i && down < i) || (right !== i && right < i); // (an edge of this layer over a lower one, or over nothing)
      put(x, y, lit && !shade ? ramp[1] : shade && !lit ? ramp[3] : ramp[2]);
    }
  // the glint: the top-left-most pixel of the lowest layer that has room for it (and its neighbour)
  if (glint && L.length)
    search: for (let s = 0; s < w + h; s++)
      for (let x = 0; x <= s; x++) {
        const y = s - x;
        if (x < w && y < h && get(x, y) === 0 && get(x - 1, y) === -1 && get(x + 1, y + 1) === 0) {
          put(x + 1, y + 1, hex(ramps[L[0][1]][0]));
          if (glint > 1 && get(x + 2, y + 1) === 0) put(x + 2, y + 1, hex(ramps[L[0][1]][0]));
          break search;
        }
      }
  return { w, h, data };
}
// The same picture as a hero: S times the size, its shapes followed at the finer grain (a curve gets S times the steps), the lit
// and shaded rims and the ink kept as thick as they look on the small one. For the moments a badge or a key item fills the screen:
// the small picture blown up eight times was "blocky and crude as a hero image" (the blind judges, 2026-12-06).
export function renderBig(L, w, h, ramps, glint = 1, S = 3) {
  L = L.filter((l) => l && l[0]);
  const W = w * S,
    H = h * S,
    OX = (W - 1) / 2,
    OY = (H - 1) / 2,
    T = Math.max(1, Math.round(S * 0.67)),
    at = new Int8Array(W * H).fill(-1);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const u = (x - OX) / S,
        v = (y - OY) / S;
      L.forEach(([f], i) => {
        if (f(u, v)) at[y * W + x] = i;
      });
    }
  const get = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? -1 : at[y * W + x]),
    data = new Uint8ClampedArray(W * H * 4);
  const put = (x, y, c) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const o = (y * W + x) * 4;
    data[o] = c[0];
    data[o + 1] = c[1];
    data[o + 2] = c[2];
    data[o + 3] = 255;
  };
  const near = (x, y, dx, dy, i) => {
    for (let k = 1; k <= T; k++) {
      const j = get(x + dx * k, y + dy * k);
      if (j !== i) return j < i;
    }
    return false;
  };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = get(x, y);
      if (i < 0) {
        let ink = false;
        for (let dy = -T; dy <= T && !ink; dy++)
          for (let dx = -T; dx <= T; dx++)
            if (dx * dx + dy * dy <= T * T + 1 && get(x + dx, y + dy) >= 0) {
              ink = true;
              break;
            }
        if (ink) put(x, y, INK);
        continue;
      }
      const ramp = ramps[L[i][1]].map(hex),
        lit = near(x, y, 0, -1, i) || near(x, y, -1, 0, i),
        shade = near(x, y, 0, 1, i) || near(x, y, 1, 0, i);
      put(x, y, lit && !shade ? ramp[1] : shade && !lit ? ramp[3] : ramp[2]);
    }
  if (glint && L.length)
    search: for (let s = 0; s < W + H; s++)
      for (let x = 0; x <= s; x++) {
        const y = s - x;
        if (x < W && y < H && get(x, y) === 0 && get(x - 1, y) === -1 && get(x + T + S, y + T + S) === 0) {
          const g0 = hex(ramps[L[0][1]][0]);
          for (let b = 0; b < S; b++)
            for (let a = 0; a < S * (glint > 1 ? 2 : 1); a++)
              if (get(x + T + 1 + a, y + T + 1 + b) === 0) put(x + T + 1 + a, y + T + 1 + b, g0);
          break search;
        }
      }
  return { w: W, h: H, data };
}
