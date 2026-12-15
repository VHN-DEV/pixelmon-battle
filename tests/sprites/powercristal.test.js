// The sprite finder of tools/sprites/powercristal.js, on made-up sheets: sprites read row by row even when a tall one reaches into
// the next row, two sprites a pixel apart stay two, a star near a sprite is part of it, and a cut parts two drawn touching.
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

test('a cut parts two sprites drawn touching', () => {
  const width = 30, height = 12, ink = new Set();
  for (let y = 2; y <= 9; y++) for (let x = 2; x <= 25; x++) ink.add(y * width + x);   // (two 12-wide sprites as one shape)
  const sheet = { width, height, data: new Uint8Array(width * height * 4) }, isInk = (x, y) => ink.has(y * width + x);
  assert.strictEqual(findSprites(sheet, isInk, [0, 0, width - 1, height - 1]).length, 1);
  const parted = findSprites(sheet, isInk, [0, 0, width - 1, height - 1], 2, [['x', 14, 2, 9]]);
  assert.deepStrictEqual(parted.map((s) => [s.x0, s.y0, s.x1, s.y1]), [[2, 2, 13, 9], [14, 2, 25, 9]]);
});
