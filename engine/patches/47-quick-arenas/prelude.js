// Engine patch 47-quick-arenas: a battle's arena is painted sooner, the same to the last pixel. The engine paints it as the battle is
// made, pixel by pixel and 360 px past its edges: two million pixels, one to three seconds on a computer and several times that on a
// phone, and the page stands still meanwhile. Spared here:
// - the engine puts its own sin, hypot, pow, ... in Math's place, which give the same to the last bit on every device and are many times
//   slower than the browser's. A battle's sums need that, its paint does not: pbWithNativeMath;
// - a whole stadium floor under every arena of the newer kind (K35), which then painted its own over it: edits.js;
// - in two arenas, sums done again at every pixel: edits.js.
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
