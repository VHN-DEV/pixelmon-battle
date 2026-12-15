import * as THREE from '/vendor/three/three.bundle.js';
// Battle effects (visuals) are drawn with the canvas 2D API. Here they are recorded once per frame through a proxy context
// that tracks the area they paint, drawn into a texture atlas, and shown in the 3D view as cards that face the camera, at the
// effect's place on the ground. Effects that can't be cards (large ones, thin streaks away from the fighters, those drawn
// with a Path2D or putImageData, or when the atlas is full) are returned to be drawn flat.

const DRAWING_CALLS = new Set(['fill', 'stroke', 'fillRect', 'strokeRect', 'clearRect', 'drawImage', 'fillText', 'strokeText']),
  PATH_CALLS = new Set(['moveTo', 'lineTo', 'arc', 'ellipse', 'rect', 'roundRect', 'quadraticCurveTo', 'bezierCurveTo', 'arcTo']);
/**
 * A 2 × 2 canvas context behind a proxy: record(draw) runs draw with it and returns the calls made (ops), the box the drawing
 * covers, and unknown when that box can't be known.
 */
function createRecorder() {
  const context = document.createElement('canvas').getContext('2d');
  context.canvas.width = context.canvas.height = 2;
  let ops = null,
    drawnBox = null,
    pathBox = null,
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
    track = (method, args) => {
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
              (wrapper = (...callArgs) => (
                (DRAWING_CALLS.has(name) || PATH_CALLS.has(name) || name === 'beginPath' || name === 'putImageData') &&
                  track(name, callArgs),
                ops.push(name, callArgs),
                value.apply(context, callArgs)
              )),
            ),
          wrapper
        );
      },
      set(target, name, value) {
        return ((context[name] = value), ops.push(null, [name, value]), true);
      },
    });
  return {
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
/** Plays recorded calls on a real context, under matrix (setTransform arguments); balances save() and restore(). */
function replay(context, ops, matrix) {
  (context.save(), context.setTransform(...matrix));
  let depth = 0;
  try {
    for (let index = 0; index < ops.length; index += 2) {
      const op = ops[index],
        args = ops[index + 1];
      if (op === null) context[args[0]] = args[1];
      else if (op === 'setTransform') {
        if ((context.setTransform(...matrix), typeof args[0] == 'object')) {
          const transform = args[0];
          context.transform(transform.a, transform.b, transform.c, transform.d, transform.e, transform.f);
        } else args.length && context.transform(...args);
      } else if (op === 'resetTransform') context.setTransform(...matrix);
      else if (op !== 'reset') {
        if (op === 'save') depth++;
        else if (op === 'restore') {
          if (depth === 0) continue;
          depth--;
        }
        context[op](...args);
      }
    }
  } catch {}
  for (; depth-- > 0;) context.restore();
  context.restore();
}
// each instance: its place, size and atlas cell; iBias moves its depth towards the camera
const VERTEX_SHADER = `
attribute vec3 iPos; attribute vec2 iSize; attribute vec4 iUv; attribute float iBias;
varying vec2 vUv;
void main() {
  vUv = iUv.xy + (position.xy + 0.5) * iUv.zw;
  vec4 mv = viewMatrix * vec4(iPos, 1.0); mv.xy += position.xy * iSize; gl_Position = projectionMatrix * mv;
  vec4 near = projectionMatrix * vec4(mv.xy, mv.z + iBias, 1.0); gl_Position.z = near.z / near.w * gl_Position.w;   // (in front of the Pok\xE9mon it is drawn on)
}`,
  FRAGMENT_SHADER =
    'uniform sampler2D map; varying vec2 vUv; void main() { vec4 c = texture2D(map, vUv); if (c.a < 0.004) discard; gl_FragColor = c; }',
  liftedPoint = new THREE.Vector3();
/** The effect cards of one battle view: up to 48 at a time, one instanced mesh. */
class VisualCards {
  constructor(scene, battle, env) {
    ((this.b = battle),
      (this.env = env),
      (this.rec = createRecorder()),
      (this.kind = new WeakMap()),
      (this.k = env.lite ? 1 : 2),
      (this.max = 48),
      (this.n = 0),
      (this.wide = []));
    const canvas = (this.canvas = document.createElement('canvas'));
    ((canvas.width = env.lite ? 1024 : 2048), (canvas.height = 1024), (this.ctx = canvas.getContext('2d')));
    const texture = (this.tex = new THREE.CanvasTexture(canvas));
    ((texture.premultiplyAlpha = true),
      (texture.generateMipmaps = false),
      (texture.minFilter = THREE.LinearFilter),
      (texture.magFilter = THREE.LinearFilter),
      (texture.colorSpace = THREE.NoColorSpace),
      (texture.flipY = false));
    const plane = new THREE.PlaneGeometry(1, 1),
      geometry = (this.g = new THREE.InstancedBufferGeometry());
    ((geometry.index = plane.index), geometry.setAttribute('position', plane.attributes.position), (this.a = {}));
    for (const [name, size] of [
      ['iPos', 3],
      ['iSize', 2],
      ['iUv', 4],
      ['iBias', 1],
    ]) {
      const attribute = new THREE.InstancedBufferAttribute(new Float32Array(this.max * size), size);
      (attribute.setUsage(THREE.DynamicDrawUsage), geometry.setAttribute(name, attribute), (this.a[name] = attribute));
    }
    ((this.mesh = new THREE.Mesh(
      geometry,
      new THREE.ShaderMaterial({
        vertexShader: VERTEX_SHADER,
        fragmentShader: FRAGMENT_SHADER,
        uniforms: {
          map: {
            value: texture,
          },
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        toneMapped: false,
      }),
    )),
      (this.mesh.frustumCulled = false),
      (this.mesh.renderOrder = 14),
      (this.mesh.visible = false),
      scene.add(this.mesh),
      (this.dirty = false));
  }
  /**
   * Redraws the atlas with this frame's effects (depth layer sorted by y, then the top layer), except those skip() returns
   * true for. Returns the effects that stay flat.
   */
  collect(skip) {
    const battle = this.b,
      scale = this.k,
      context = this.ctx,
      atlasWidth = this.canvas.width,
      atlasHeight = this.canvas.height,
      fighters = this.env.fighters(),
      visuals = battle.visuals
        .filter((visual) => visual.layer === 'depth' && visual.draw && !skip?.(visual))
        .map((visual) => ({
          v: visual,
          y: typeof visual.y == 'function' ? visual.y() : (visual.y ?? 0),
        }))
        .sort((first, second) => first.y - second.y)
        .map((entry) => entry.v);
    for (const visual of battle.visuals) visual.layer === 'top' && visual.draw && !skip?.(visual) && visuals.push(visual);
    this.wide.length = 0;
    let count = 0,
      atlasX = 0,
      atlasY = 0,
      rowHeight = 0,
      cleared = false;
    for (const visual of visuals) {
      const recording = this.rec.record((recorderContext) => visual.draw(recorderContext, battle.frame, visual.age));
      if (!recording.box && !recording.unknown) continue;
      let asCard = false,
        width = 0,
        height = 0,
        centerX = 0,
        centerY = 0;
      if (recording.box && !recording.unknown && this.kind.get(visual) !== 'wide') {
        const [left, top, right, bottom] = recording.box;
        ((width = right - left + 4), (height = bottom - top + 4), (centerX = (left + right) / 2), (centerY = (top + bottom) / 2));
        const longest = Math.max(width, height),
          thin = Math.min(width, height) / longest < 0.4,
          nearFighter = fighters.some(
            (fighter) =>
              Math.hypot(centerX - fighter.x, centerY - (fighter.y - (fighter.z || 0) - (fighter.bodyH || 30) * 0.5)) <
              (fighter.radius || 12) * 2 + 30,
          );
        asCard = longest <= 200 && (!thin || longest <= 56 || nearFighter) && centerY <= this.env.groundLine(centerX) + 14;
      }
      const cellWidth = Math.ceil(width * scale),
        cellHeight = Math.ceil(height * scale);
      if (
        (asCard &&
          (atlasX + cellWidth > atlasWidth && ((atlasX = 0), (atlasY += rowHeight), (rowHeight = 0)),
          (atlasY + cellHeight > atlasHeight || count >= this.max) && (asCard = false)),
        !asCard)
      ) {
        (recording.box && Math.max(width, height) > 200 && this.kind.set(visual, 'wide'), this.wide.push(recording));
        continue;
      }
      (cleared || (context.setTransform(1, 0, 0, 1, 0, 0), context.clearRect(0, 0, atlasWidth, atlasHeight), (cleared = true)),
        context.save(),
        context.beginPath(),
        context.rect(atlasX, atlasY, cellWidth, cellHeight),
        context.clip(),
        replay(context, recording.ops, [
          scale,
          0,
          0,
          scale,
          atlasX - (centerX - width / 2) * scale,
          atlasY - (centerY - height / 2) * scale,
        ]),
        context.restore(),
        this.env.lift3(centerX, centerY, liftedPoint),
        this.a.iPos.array.set([liftedPoint.x, liftedPoint.y, liftedPoint.z], count * 3),
        this.a.iSize.array.set([width, -height], count * 2),
        this.a.iUv.array.set([atlasX / atlasWidth, atlasY / atlasHeight, cellWidth / atlasWidth, cellHeight / atlasHeight], count * 4),
        (this.a.iBias.array[count] = Math.max(width, height) * 0.5 + 16),
        count++,
        (atlasX += cellWidth),
        (rowHeight = Math.max(rowHeight, cellHeight)));
    }
    if (count) {
      for (const name in this.a) this.a[name].needsUpdate = true;
      this.tex.needsUpdate = true;
    }
    return ((this.g.instanceCount = count), (this.mesh.visible = count > 0), (this.n = count), this.wide);
  }
}
export { VisualCards, replay };
