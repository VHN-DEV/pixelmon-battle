// Engine patch 129-sharp-views: a battle's picture at any number of pixels.
//
// The engine draws a picture of 1920 px across (1080 upright), its layout, and the page stretches that over the screen: soft on a phone,
// whose screen has more pixels, and uneven in a small window. Now the canvas may have any size and the whole layout is drawn on it, so a
// page that gives it the screen's own pixels shows each of them as it was drawn. makeView (edits.js) reads the size before every picture.
//
// Most of the engine counts in the layout's px. What takes a piece of the screen and puts it back counted in the canvas's, the same thing
// until now; patch 76 mended those a small view showed wrong, and the helpers here are for the others.

/** How many px of the canvas one px of the layout is, in the view that ctx draws (makeView sets it; 1 on any other canvas). */
const pbFineness = (ctx) => ctx.pbFineness || 1;

/** Makes the numbers of ctx.setTransform the layout's, times its fineness; a matrix is left as it is, in the canvas's own px (patch 76). */
function pbCountInLayout(ctx) {
  const set = CanvasRenderingContext2D.prototype.setTransform;
  ctx.setTransform = (a, b, c, d, e, f) => {
    if (typeof a === 'object') return set.call(ctx, a);
    const fine = pbFineness(ctx);
    set.call(ctx, a * fine, b * fine, c * fine, d * fine, e * fine, f * fine);
  };
  ctx.resetTransform = () => ctx.setTransform(1, 0, 0, 1, 0, 0);
}

/** What ctx.getTransform() gives, counted in the layout's px. */
function pbLayoutTransform(ctx) {
  const fine = pbFineness(ctx),
    { a, b, c, d, e, f } = ctx.getTransform();
  return new DOMMatrix([a / fine, b / fine, c / fine, d / fine, e / fine, f / fine]);
}

/**
 * Draws a part of the screen, (x, y, w, h) in the layout's px, somewhere else.
 * @param {CanvasRenderingContext2D} to what it is drawn on, the screen itself too
 * @param {CanvasRenderingContext2D} screen the view's
 * @param {...number} place where it goes: x, y, w, h in the px of `to`
 */
function pbDrawScreen(to, screen, x, y, w, h, ...place) {
  const fine = pbFineness(screen);
  to.drawImage(screen.canvas, x * fine, y * fine, w * fine, h * fine, ...place);
}

/**
 * What part of the arena the picture shows that ctx draws, in px of the arena: { left, top, right, bottom }. Not in the 2.5D and 3D views, which
 * draw the arena into recordings: their canvas does not tell what is seen.
 */
function pbInPicture(ctx) {
  const { width, height } = ctx.canvas,
    toArena = ctx.getTransform().inverse(),
    corners = [0, width].flatMap((x) => [0, height].map((y) => toArena.transformPoint({ x, y }))),
    xs = corners.map(({ x }) => x),
    ys = corners.map(({ y }) => y);
  return { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
}

let pbScreenCopied = null;
/**
 * A copy of the screen as it is now, good until the next one is made: for what draws many parts of the screen back on it. Taken from the
 * screen itself, each part would make the browser copy all of it again.
 * @param {CanvasRenderingContext2D} screen the view's
 * @returns {CanvasRenderingContext2D} to give pbDrawScreen as its screen
 */
function pbCopyScreen(screen) {
  const { width, height } = screen.canvas,
    copy = (pbScreenCopied ||= document.createElement('canvas').getContext('2d'));
  if (copy.canvas.width !== width || copy.canvas.height !== height) Object.assign(copy.canvas, { width, height });
  copy.globalCompositeOperation = 'copy';
  copy.drawImage(screen.canvas, 0, 0);
  copy.pbFineness = pbFineness(screen);
  return copy;
}
