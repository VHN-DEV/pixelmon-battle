// Pixel art drawn in code, in one hand (the badges, the item pictures, the things the player rides): a picture is layers of
// shapes, bottom to top, each in a four-step ramp [glint, light, mid, dark]. Every layer is lit from the top left (an edge over a
// lower layer or over nothing is light on its up and left side, dark on its down and right side), the whole is inked round the
// outside, and the lowest layer gets a glint. Plain arithmetic: it also runs in Node, to look at a picture without a browser.
/** A '#rrggbb' colour as [r, g, b] (0-255). */
export const hex = (color) => [parseInt(color.slice(1, 3), 16), parseInt(color.slice(3, 5), 16), parseInt(color.slice(5, 7), 16)];
// shapes: (x, y) -> inside?, on pixel centres, the picture's middle at (0, 0)
export const circle = (cx, cy, radius) => (x, y) => (x - cx) ** 2 + (y - cy) ** 2 <= radius * radius;
/** An ellipse at (cx, cy) with radii radiusX and radiusY, turned by angle (radians). */
export const ell = (cx, cy, radiusX, radiusY, angle = 0) => {
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  return (x, y) => {
    const along = (x - cx) * cos + (y - cy) * sin,
      across = -(x - cx) * sin + (y - cy) * cos;
    return (along / radiusX) ** 2 + (across / radiusY) ** 2 <= 1;
  };
};
/** A polygon through points ([[x, y], ...]), by the even-odd rule. */
export const poly = (points) => (x, y) => {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i],
      [xj, yj] = points[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
// Shapes combined: any (union), all (intersection), not (the outside of one), mirror (flipped left to right about x = 0).
export const any =
    (...shapes) =>
    (x, y) =>
      shapes.some((shape) => shape(x, y)),
  all =
    (...shapes) =>
    (x, y) =>
      shapes.every((shape) => shape(x, y)),
  not = (shape) => (x, y) => !shape(x, y),
  mirror = (shape) => (x, y) => shape(-x, y);
/** A thick line from (x0, y0) to (x1, y1) with round ends: every point within radius of the segment. */
export const bar = (x0, y0, x1, y1, radius) => (x, y) => {
  const dx = x1 - x0,
    dy = y1 - y0,
    fraction = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - x0 - fraction * dx, y - y0 - fraction * dy) <= radius;
};
/** A rectangle from corner (x0, y0) to corner (x1, y1), both edges included. */
export const box = (x0, y0, x1, y1) => (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
/** A regular polygon with the given number of sides, its corners on a circle of radius round (cx, cy), the first at startAngle. */
export const ngon = (sides, radius, startAngle = 0, cx = 0, cy = 0) =>
  poly(
    Array.from({ length: sides }, (_, i) => [
      cx + Math.cos(startAngle + (i * 2 * Math.PI) / sides) * radius,
      cy + Math.sin(startAngle + (i * 2 * Math.PI) / sides) * radius,
    ]),
  );
/** A circle's band of the given thickness, inside its edge. */
export const ring = (cx, cy, radius, thickness) => all(circle(cx, cy, radius), not(circle(cx, cy, radius - thickness)));
/** A four-pointed star: points at radius (the first straight up), the four corners between them at radius * innerRatio. */
export const star4 = (cx, cy, radius, innerRatio = 0.36) =>
  poly(
    Array.from({ length: 8 }, (_, i) => {
      const angle = (i * Math.PI) / 4 - Math.PI / 2,
        reach = i % 2 ? radius * innerRatio : radius;
      return [cx + Math.cos(angle) * reach, cy + Math.sin(angle) * reach];
    }),
  );
const INK = hex('#1c1f3a');
/** layers [[shape, rampName], ...] -> { w, h, data } (RGBA). ramps: { name: [glint, light, mid, dark] }; glint: how many pixels (0-2). */
export function render(layers, w, h, ramps, glint = 1) {
  layers = layers.filter((layer) => layer && layer[0]);
  const layerGrid = new Int8Array(w * h).fill(-1),
    originX = (w - 1) / 2,
    originY = (h - 1) / 2; // which layer shows at each pixel
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      layers.forEach(([shape], i) => {
        if (shape(x - originX, y - originY)) layerGrid[y * w + x] = i;
      });
  const layerAt = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : layerGrid[y * w + x]),
    data = new Uint8ClampedArray(w * h * 4);
  const putPixel = (x, y, color) => {
    const offset = (y * w + x) * 4;
    data[offset] = color[0];
    data[offset + 1] = color[1];
    data[offset + 2] = color[2];
    data[offset + 3] = 255;
  };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const layerIndex = layerAt(x, y);
      if (layerIndex < 0) {
        if (
          [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ].some(([dx, dy]) => layerAt(x + dx, y + dy) >= 0)
        )
          putPixel(x, y, INK);
        continue;
      } // the ink round the picture
      const ramp = ramps[layers[layerIndex][1]].map(hex),
        up = layerAt(x, y - 1),
        left = layerAt(x - 1, y),
        down = layerAt(x, y + 1),
        right = layerAt(x + 1, y);
      const lit = (up !== layerIndex && up < layerIndex) || (left !== layerIndex && left < layerIndex),
        shade = (down !== layerIndex && down < layerIndex) || (right !== layerIndex && right < layerIndex); // (an edge of this layer over a lower one, or over nothing)
      putPixel(x, y, lit && !shade ? ramp[1] : shade && !lit ? ramp[3] : ramp[2]);
    }
  // the glint: the top-left-most pixel of the lowest layer that has room for it (and its neighbour)
  if (glint && layers.length)
    search: for (let diagonal = 0; diagonal < w + h; diagonal++)
      for (let x = 0; x <= diagonal; x++) {
        const y = diagonal - x;
        if (x < w && y < h && layerAt(x, y) === 0 && layerAt(x - 1, y) === -1 && layerAt(x + 1, y + 1) === 0) {
          putPixel(x + 1, y + 1, hex(ramps[layers[0][1]][0]));
          if (glint > 1 && layerAt(x + 2, y + 1) === 0) putPixel(x + 2, y + 1, hex(ramps[layers[0][1]][0]));
          break search;
        }
      }
  return { w, h, data };
}
// The same picture as a hero: S times the size, its shapes followed at the finer grain (a curve gets S times the steps), the lit
// and shaded rims and the ink kept as thick as they look on the small one. For the moments a badge or a key item fills the screen:
// the small picture blown up eight times was "blocky and crude as a hero image" (the blind judges, 2026-12-06).
export function renderBig(layers, w, h, ramps, glint = 1, S = 3) {
  layers = layers.filter((layer) => layer && layer[0]);
  const W = w * S,
    H = h * S,
    originX = (W - 1) / 2,
    originY = (H - 1) / 2,
    rimWidth = Math.max(1, Math.round(S * 0.67)),
    layerGrid = new Int8Array(W * H).fill(-1);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const smallX = (x - originX) / S,
        smallY = (y - originY) / S;
      layers.forEach(([shape], i) => {
        if (shape(smallX, smallY)) layerGrid[y * W + x] = i;
      });
    }
  const layerAt = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? -1 : layerGrid[y * W + x]),
    data = new Uint8ClampedArray(W * H * 4);
  const putPixel = (x, y, color) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const offset = (y * W + x) * 4;
    data[offset] = color[0];
    data[offset + 1] = color[1];
    data[offset + 2] = color[2];
    data[offset + 3] = 255;
  };
  // whether, within rimWidth pixels from (x, y) in the direction (dx, dy), this layer ends over a lower one (or over nothing)
  const nearLowerEdge = (x, y, dx, dy, layerIndex) => {
    for (let k = 1; k <= rimWidth; k++) {
      const other = layerAt(x + dx * k, y + dy * k);
      if (other !== layerIndex) return other < layerIndex;
    }
    return false;
  };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const layerIndex = layerAt(x, y);
      if (layerIndex < 0) {
        let ink = false;
        for (let dy = -rimWidth; dy <= rimWidth && !ink; dy++)
          for (let dx = -rimWidth; dx <= rimWidth; dx++)
            if (dx * dx + dy * dy <= rimWidth * rimWidth + 1 && layerAt(x + dx, y + dy) >= 0) {
              ink = true;
              break;
            }
        if (ink) putPixel(x, y, INK);
        continue;
      }
      const ramp = ramps[layers[layerIndex][1]].map(hex),
        lit = nearLowerEdge(x, y, 0, -1, layerIndex) || nearLowerEdge(x, y, -1, 0, layerIndex),
        shade = nearLowerEdge(x, y, 0, 1, layerIndex) || nearLowerEdge(x, y, 1, 0, layerIndex);
      putPixel(x, y, lit && !shade ? ramp[1] : shade && !lit ? ramp[3] : ramp[2]);
    }
  if (glint && layers.length)
    search: for (let diagonal = 0; diagonal < W + H; diagonal++)
      for (let x = 0; x <= diagonal; x++) {
        const y = diagonal - x;
        if (x < W && y < H && layerAt(x, y) === 0 && layerAt(x - 1, y) === -1 && layerAt(x + rimWidth + S, y + rimWidth + S) === 0) {
          const glintColor = hex(ramps[layers[0][1]][0]);
          for (let offsetY = 0; offsetY < S; offsetY++)
            for (let offsetX = 0; offsetX < S * (glint > 1 ? 2 : 1); offsetX++)
              if (layerAt(x + rimWidth + 1 + offsetX, y + rimWidth + 1 + offsetY) === 0)
                putPixel(x + rimWidth + 1 + offsetX, y + rimWidth + 1 + offsetY, glintColor);
          break search;
        }
      }
  return { w: W, h: H, data };
}
