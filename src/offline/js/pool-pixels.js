// Pictures made pixel by pixel, for what moves on the water arena: its surface (pool-water.js) and its effects (pool-splash.js…).

/** The water and what happens in it are drawn in pixels this big, floor px: on the screen as big as those of the Pokémon beside it. */
export const PIXEL = 2;

/** A colour as a picture's pixels hold it: little-endian RGBA, an ImageData's bytes read as 32-bit numbers. r, g, b: 0..255; a: 0..1. */
export const packed = (r, g, b, a = 1) => ((Math.round(a * 255) << 24) | (b << 16) | (g << 8) | r) >>> 0;

/**
 * A picture to paint pixel by pixel: set its pixels (row by row, `packed` colours), call show(), then draw its canvas.
 * @param {number} width px
 * @param {number} height px
 */
export function pixelPicture(width, height) {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width, height });
  const context = canvas.getContext('2d'), image = context.createImageData(width, height);
  return { canvas, context, image, width, height, pixels: new Uint32Array(image.data.buffer), show: () => context.putImageData(image, 0, 0) };
}

/**
 * The value at a time between keys, straight from one to the next.
 * @param {[number, number][]} keys [time, value], in order
 * @param {number} time before the first key: its value; after the last: the last one's
 */
export function keyed(keys, time) {
  for (let i = 1; i < keys.length; i++)
    if (time < keys[i][0]) {
      const [from, a] = keys[i - 1], [to, b] = keys[i];
      return a + ((b - a) * Math.max(0, time - from)) / (to - from);
    }
  return keys[keys.length - 1][1];
}

/** Loose soft patches, 0..255, on a tile of 128 px a side that repeats without a seam: drawn out, the streaks in water that turns. Made once. */
let patches = null;
export const loosePatches = () => (patches ??= makePatches());

function makePatches() {
  const size = 128, tile = new Uint8Array(size * size), layers = [[16, 0.6], [8, 0.4]].map(([cell, weight]) => ({ cell, weight, side: size / cell, points: Array.from({ length: (size / cell) ** 2 }, () => Math.random()) }));
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let value = 0;
      for (const { cell, weight, side, points } of layers) {
        const column = Math.floor(x / cell), row = Math.floor(y / cell), across = x / cell - column, down = y / cell - row, at = (c, r) => points[(r % side) * side + (c % side)];
        value += weight * ((at(column, row) * (1 - across) + at(column + 1, row) * across) * (1 - down) + (at(column, row + 1) * (1 - across) + at(column + 1, row + 1) * across) * down);
      }
      tile[y * size + x] = value * 255;
    }
  return tile;
}
