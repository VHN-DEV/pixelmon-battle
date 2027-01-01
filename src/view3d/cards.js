import * as THREE from '/vendor/three/three.bundle.js';
import { Patches } from '/view3d/patches.js';
import { createRecorder } from '/view3d/recorder.js';
// Battle effects (visuals) are drawn with the canvas 2D API. Here they are recorded once per frame through a proxy context
// that tracks the area they paint, drawn into a texture atlas, and shown in the 3D view as cards that face the camera, at the
// effect's place on the ground. Effects that can't be cards (large ones, thin streaks away from the fighters, those drawn
// with a Path2D or putImageData, or when the atlas is full) are returned to be drawn flat.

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
      (this.patches = new Patches(env.renderer, texture)));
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
    this.patches.begin();
    let count = 0,
      atlasX = 0,
      atlasY = 0,
      rowHeight = 0;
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
      (this.patches.mark(atlasX, atlasY, atlasX + cellWidth, atlasY + cellHeight),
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
    if (count) for (const name in this.a) this.a[name].needsUpdate = true;
    this.patches.send();
    return ((this.g.instanceCount = count), (this.mesh.visible = count > 0), (this.n = count), this.wide);
  }
}
export { VisualCards, replay };
