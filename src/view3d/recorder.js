// What a battle effect draws: its calls on the canvas and the box they cover. The 2.5D view records them and makes cards of them (cards.js),
// Hoopa's rings tell by them what of an attack lies past a ring (src/offline/js/hyperspace-hole.js).

const DRAWING_CALLS = new Set(['fill', 'stroke', 'fillRect', 'strokeRect', 'clearRect', 'drawImage', 'fillText', 'strokeText']),
  PATH_CALLS = new Set(['moveTo', 'lineTo', 'arc', 'ellipse', 'rect', 'roundRect', 'quadraticCurveTo', 'bezierCurveTo', 'arcTo']);
/**
 * A 2 × 2 canvas context behind a proxy: record(draw) runs draw with it and returns the calls made (ops), the box the drawing
 * covers, and unknown when that box can't be known.
 */
function createRecorder() {
  const context = document.createElement('canvas').getContext('2d');
  context.canvas.width = context.canvas.height = 2;
  return track(context);
}
/**
 * A canvas context that draws for real, but asks before each of its drawing calls: onDrawing(box, make) gets the box of this one call
 * (on the canvas, null when it can't be known) and make(), which makes it.
 */
const watchDrawing = (context, onDrawing) => track(context, onDrawing).proxy;

function track(context, onDrawing = null) {
  let ops = [],
    drawnBox = null,
    pathBox = [1e9, 1e9, -1e9, -1e9],
    unknown = false;
  const grow = (box, x, y, pad = 0) => {
      (x - pad < box[0] && (box[0] = x - pad),
        y - pad < box[1] && (box[1] = y - pad),
        x + pad > box[2] && (box[2] = x + pad),
        y + pad > box[3] && (box[3] = y + pad));
    },
    growByPoints = (box, matrix, points, pad = 0) => {
      for (let index = 0; index < points.length; index += 2)
        grow(
          box,
          matrix.a * points[index] + matrix.c * points[index + 1] + matrix.e,
          matrix.b * points[index] + matrix.d * points[index + 1] + matrix.f,
          pad,
        );
    },
    rectPoints = (x, y, width, height) => [x, y, x + width, y, x, y + height, x + width, y + height],
    measure = (method, args) => {
      const matrix = context.getTransform(),
        scale = Math.max(Math.hypot(matrix.a, matrix.b), Math.hypot(matrix.c, matrix.d));
      if (PATH_CALLS.has(method)) {
        if (method === 'arc') growByPoints(pathBox, matrix, rectPoints(args[0] - args[2], args[1] - args[2], args[2] * 2, args[2] * 2));
        else if (method === 'ellipse') {
          const radius = Math.max(args[2], args[3]);
          growByPoints(pathBox, matrix, rectPoints(args[0] - radius, args[1] - radius, radius * 2, radius * 2));
        } else
          method === 'rect' || method === 'roundRect'
            ? growByPoints(pathBox, matrix, rectPoints(args[0], args[1], args[2], args[3]))
            : method === 'arcTo'
              ? growByPoints(pathBox, matrix, [args[0], args[1], args[2], args[3]])
              : growByPoints(pathBox, matrix, args);
      } else if (method === 'beginPath') pathBox = [1e9, 1e9, -1e9, -1e9];
      else if (method === 'fill' || method === 'stroke') {
        if (args.length && typeof args[0] == 'object') {
          unknown = true;
          return;
        }
        const pad = (method === 'stroke' ? (context.lineWidth * scale) / 2 : 0) + (context.shadowBlur || 0);
        pathBox[0] <= pathBox[2] && (grow(drawnBox, pathBox[0], pathBox[1], pad), grow(drawnBox, pathBox[2], pathBox[3], pad));
      } else if (method === 'fillRect' || method === 'strokeRect')
        growByPoints(
          drawnBox,
          matrix,
          rectPoints(args[0], args[1], args[2], args[3]),
          method === 'strokeRect' ? (context.lineWidth * scale) / 2 : 0,
        );
      else if (method === 'drawImage') {
        const image = args[0];
        args.length >= 9
          ? growByPoints(drawnBox, matrix, rectPoints(args[5], args[6], args[7], args[8]))
          : growByPoints(drawnBox, matrix, rectPoints(args[1], args[2], args[3] ?? image.width, args[4] ?? image.height));
      } else if (method === 'fillText' || method === 'strokeText') {
        const width = context.measureText(args[0]).width,
          size = parseFloat(context.font) || 10;
        growByPoints(drawnBox, matrix, rectPoints(args[1] - width, args[2] - size, width * 2, size * 2));
      } else method === 'putImageData' && (unknown = true);
    },
    wrappers = new Map(),
    proxy = new Proxy(context, {
      get(target, name) {
        const value = context[name];
        if (typeof value != 'function') return value;
        let wrapper = wrappers.get(name);
        return (
          wrapper ||
            wrappers.set(
              name,
              (wrapper = (...callArgs) => {
                const isDrawing = DRAWING_CALLS.has(name),
                  make = () => value.apply(context, callArgs);
                if (onDrawing && isDrawing) ((drawnBox = [1e9, 1e9, -1e9, -1e9]), (unknown = false));
                (isDrawing || PATH_CALLS.has(name) || name === 'beginPath' || name === 'putImageData') && measure(name, callArgs);
                if (onDrawing) return isDrawing ? onDrawing(unknown ? null : drawnBox, make) : make();
                ops.push(name, callArgs);
                return make();
              }),
            ),
          wrapper
        );
      },
      set(target, name, value) {
        return ((context[name] = value), onDrawing || ops.push(null, [name, value]), true);
      },
    });
  return {
    proxy,
    record(draw) {
      ((ops = []),
        (drawnBox = [1e9, 1e9, -1e9, -1e9]),
        (pathBox = [1e9, 1e9, -1e9, -1e9]),
        (unknown = false),
        context.reset?.(),
        context.reset ||
          (context.setTransform(1, 0, 0, 1, 0, 0), (context.globalAlpha = 1), (context.globalCompositeOperation = 'source-over')));
      try {
        draw(proxy);
      } catch {}
      return {
        ops: ops,
        box: drawnBox[0] <= drawnBox[2] && drawnBox[1] <= drawnBox[3] ? drawnBox : null,
        unknown: unknown,
      };
    },
  };
}
export { createRecorder, watchDrawing };
