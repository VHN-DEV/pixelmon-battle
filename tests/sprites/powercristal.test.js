// The sprite finder of tools/sprites/powercristal.js, on a made-up sheet: sprites read row by row even when a tall one reaches into
// the next row, two sprites a pixel apart stay two, and a star near a sprite is part of it.
const test = require('node:test');
const assert = require('node:assert');
const { findSprites } = require('../../tools/sprites/powercristal.js');

test('findSprites reads a tight sheet in order', () => {
  const width = 40, height = 40, ink = new Set();
  const box = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) ink.add(y * width + x); };
  box(2, 2, 9, 9);      // row 1, first
  box(11, 2, 18, 14);   // row 1, second: tall, its foot reaching into row 2, one pixel from the first's right edge
  box(2, 13, 9, 20);    // row 2, first: starts above the tall one's foot
  box(20, 13, 27, 20);  // row 2, second
  box(22, 10, 23, 11);  // a star over row 2's second sprite, 1 pixel above it
  const sprites = findSprites({ width, height, data: new Uint8Array(width * height * 4) }, (x, y) => ink.has(y * width + x), [0, 0, width - 1, height - 1], 2);
  assert.deepStrictEqual(sprites.map((s) => [s.x0, s.y0, s.x1, s.y1]), [[2, 2, 9, 9], [11, 2, 18, 14], [2, 13, 9, 20], [20, 10, 27, 20]]);
});
