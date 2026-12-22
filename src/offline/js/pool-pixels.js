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
