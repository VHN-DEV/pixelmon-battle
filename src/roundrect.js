// The canvas roundRect() for browsers that lack it, on 2D contexts (also offscreen ones) and Path2D. app.js imports this.

/**
 * Traces a rounded rectangle on `this` (a 2D context or a Path2D) as the native roundRect() does. Radii follow the standard:
 * one for all corners, or 2, 3 or 4 values going clockwise from the top left, each a number or a point; too large radii are
 * scaled down together so they fit.
 */
function roundRect(x, y, width, height, radii = 0) {
  const radiusList = (Array.isArray(radii) ? radii : [radii]).map((radius) =>
      // a point radius { x, y } uses its x only: no elliptical corners
      Math.max(0, +(typeof radius == 'object' && radius ? (radius.x ?? 0) : radius) || 0),
    ),
    [topLeft, topRight, bottomRight, bottomLeft] =
      radiusList.length >= 4
        ? radiusList
        : radiusList.length === 3
          ? [radiusList[0], radiusList[1], radiusList[2], radiusList[1]]
          : radiusList.length === 2
            ? [radiusList[0], radiusList[1], radiusList[0], radiusList[1]]
            : [radiusList[0] ?? 0, radiusList[0] ?? 0, radiusList[0] ?? 0, radiusList[0] ?? 0];
  // a negative width or height grows the rectangle to the left or upwards, as with the native method
  (width < 0 && ((x += width), (width = -width)), height < 0 && ((y += height), (height = -height)));
  const scale = Math.min(
      1,
      width / (topLeft + topRight || 1),
      width / (bottomLeft + bottomRight || 1),
      height / (topLeft + bottomLeft || 1),
      height / (topRight + bottomRight || 1),
    ),
    topLeftRadius = topLeft * scale,
    topRightRadius = topRight * scale,
    bottomRightRadius = bottomRight * scale,
    bottomLeftRadius = bottomLeft * scale;
  (this.moveTo(x + topLeftRadius, y),
    this.lineTo(x + width - topRightRadius, y),
    topRightRadius && this.arcTo(x + width, y, x + width, y + topRightRadius, topRightRadius),
    this.lineTo(x + width, y + height - bottomRightRadius),
    bottomRightRadius && this.arcTo(x + width, y + height, x + width - bottomRightRadius, y + height, bottomRightRadius),
    this.lineTo(x + bottomLeftRadius, y + height),
    bottomLeftRadius && this.arcTo(x, y + height, x, y + height - bottomLeftRadius, bottomLeftRadius),
    this.lineTo(x, y + topLeftRadius),
    topLeftRadius && this.arcTo(x, y, x + topLeftRadius, y, topLeftRadius),
    this.closePath(),
    // the native method also ends with a new subpath at (x, y)
    this.moveTo(x, y));
}
// installed only where missing, as a non-enumerable method like the native one
for (const canvasClass of [globalThis.CanvasRenderingContext2D, globalThis.OffscreenCanvasRenderingContext2D, globalThis.Path2D])
  canvasClass?.prototype &&
    typeof canvasClass.prototype.roundRect != 'function' &&
    Object.defineProperty(canvasClass.prototype, 'roundRect', {
      value: roundRect,
      configurable: true,
      writable: true,
    });
