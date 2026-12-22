// Engine patch 47-quick-arenas: a battle's arena is painted sooner, the same to the last pixel. The engine paints it as the battle is
// made, pixel by pixel and 360 px past its edges: two million pixels, one to three seconds on a computer and several times that on a
// phone, and the page stands still meanwhile. Spared here:
// - the engine puts its own sin, hypot, pow, ... in Math's place, which give the same to the last bit on every device and are many times
//   slower than the browser's. A battle's sums need that, its paint does not: pbWithNativeMath;
// - a whole stadium floor under every arena of the newer kind (K35), which then painted its own over it: edits.js;
// - in two arenas, sums done again at every pixel: edits.js.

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
