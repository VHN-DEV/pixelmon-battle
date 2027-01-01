// Engine patch 47-quick-arenas: a battle's arena is painted sooner, the same to the last pixel. The engine paints it as the battle is
// made, pixel by pixel and 360 px past its edges: two million pixels, one to three seconds on a computer and several times that on a
// phone, and the page stands still meanwhile. Spared here:
// - the engine puts its own sin, hypot, pow, ... in Math's place, which give the same to the last bit on every device and are many times
//   slower than the browser's. A battle's sums need that, its paint does not: pbWithNativeMath;
// - the noise most of them are painted with, whose four corners were worked out anew for every pixel: pbNoise;
// - a whole stadium floor under every arena of the newer kind (K35), which then painted its own over it: edits.js;
// - in four arenas, sums done again at every pixel: edits.js.
// And in every frame: the trees of three woods, up to two thousand, each drawn in two halves on a canvas turned round for it (pbDrawWoodTree).

/** The browser's own functions, kept here before the engine, further down this file, puts its own in their place. */
const PB_NATIVE_MATH = Object.fromEntries(
  ['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'atan2', 'exp', 'log', 'log2', 'log10', 'cbrt', 'pow', 'hypot'].map((name) => [
    name,
    Math[name],
  ]),
);

/** Paints with the browser's own Math functions, then puts the engine's back. */
function pbWithNativeMath(paint) {
  const engineMath = Object.fromEntries(Object.keys(PB_NATIVE_MATH).map((name) => [name, Math[name]]));
  Object.assign(Math, PB_NATIVE_MATH);
  try {
    return paint();
  } finally {
    Object.assign(Math, engineMath);
  }
}

/** The cells pbNoise last worked out, one for each seed: its place, its seed and its four corners, in eight numbers. */
const pbNoiseCells = new Float64Array(8 * 1024).fill(NaN);

/** The corner of a cell of noise, 0 to 1. */
function pbNoiseCorner(column, row, seed) {
  const sum = (column * 374761393 + row * 668265263 + seed * 2147483647) | 0,
    mixed = Math.imul(sum ^ (sum >>> 13), 1274126177);
  return ((mixed ^ (mixed >>> 16)) >>> 0) / 4294967296;
}

/**
 * Noise, 0 to 1, soft between the corners of cells of `size` px: the engine's, which works out all four corners for every pixel. Here a
 * cell's are kept until its seed is asked for another one: an arena is painted in rows, and the next pixel is in the same cell as a rule.
 */
function pbNoise(x, y, size, seed = 0) {
  const across = x / size,
    down = y / size,
    column = Math.floor(across),
    row = Math.floor(down),
    i = across - column,
    h = down - row,
    f = i * i * (3 - 2 * i),
    u = h * h * (3 - 2 * h),
    at = (seed & 1023) * 8,
    cells = pbNoiseCells;
  if (cells[at] !== column || cells[at + 1] !== row || cells[at + 2] !== seed) {
    cells[at] = column;
    cells[at + 1] = row;
    cells[at + 2] = seed;
    cells[at + 3] = pbNoiseCorner(column, row, seed);
    cells[at + 4] = pbNoiseCorner(column + 1, row, seed);
    cells[at + 5] = pbNoiseCorner(column, row + 1, seed);
    cells[at + 6] = pbNoiseCorner(column + 1, row + 1, seed);
  }
  const c = cells[at + 3],
    d = cells[at + 4],
    e = cells[at + 5],
    p = cells[at + 6];
  return c + (d - c) * f + (e - c) * u + (c - d - e + p) * f * u;
}

/** The points in the 25 cells round one, of a map that has them by column * 4096 + row; gathered when they are first asked for. */
const pbPointsRound = (() => {
  const gathered = new WeakMap();
  return (points, column, row) => {
    if (!gathered.has(points)) gathered.set(points, new Map());
    const known = gathered.get(points),
      key = column * 4096 + row;
    let near = known.get(key);
    if (!near) {
      near = [];
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) near.push(...(points.get((column + i) * 4096 + row + j) || []));
      known.set(key, near);
    }
    return near;
  };
})();

/** Bell Tower's evening light on a pixel of `data`: `east`, 0 to 1, from its warm side to its cool one, and in a long shadow, 0 to 1. */
function pbDuskOn(data, at, east, shadow) {
  const lit = (color, part, more, warm, cool, dark, lift) => {
    color = color * part + more;
    color += (warm - color) * (0.12 * (1 - east));
    color *= 1 - 0.12 * east;
    color += (cool - color) * (0.14 * east);
    return shadow > 0 ? color + (color * dark + lift - color) * shadow : color;
  };
  data[at] = lit(data[at], 0.98, 4, 255, 100, 0.42, 18);
  data[at + 1] = lit(data[at + 1], 0.8, 2, 140, 72, 0.36, 14);
  data[at + 2] = lit(data[at + 2], 0.6, 10, 50, 128, 0.5, 40);
}

/** One picture of a battle. In the first after its arena was laid out, what the arena has yet to paint is painted as the rest of it was. */
function pbDrawBattle(battle, draw) {
  if (!battle.pbIsUnpainted) return draw();
  battle.pbIsUnpainted = false;
  return pbWithNativeMath(draw);
}

/**
 * A tree of a wood, its foot still, its top `sways` px to the side: in one piece while it hangs straight, and from a mirrored picture
 * of it instead of on a mirrored canvas.
 * @param {{ cv: HTMLCanvasElement, cw: number, chH: number, split: number }} tree its picture, how wide and high, and where its top ends
 */
function pbDrawWoodTree(ctx, tree, isMirrored, x, y, sways) {
  const { cw, chH, split } = tree;
  if (isMirrored && !tree.pbMirrored) {
    const mirrored = Object.assign(document.createElement('canvas'), { width: cw, height: chH }).getContext('2d');
    mirrored.scale(-1, 1);
    mirrored.drawImage(tree.cv, -cw, 0);
    tree.pbMirrored = mirrored.canvas;
  }
  const picture = isMirrored ? tree.pbMirrored : tree.cv;
  if (!sways) return void ctx.drawImage(picture, x, y);
  ctx.drawImage(picture, 0, split, cw, chH - split, x, y + split, cw, chH - split);
  ctx.drawImage(picture, 0, 0, cw, split, x + sways, y, cw, split);
}
