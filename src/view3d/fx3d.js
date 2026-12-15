// The particles and lights of the 2D battle (board.fx.list, board.lights) drawn in 3D, as instanced solids and sprites. A
// particle keeps its 2D motion: adopt() decides once how its 2D position maps into 3D (along a flight ray, around the body it is
// over, or on the ground) and place() maps it every frame.

import * as THREE from '/vendor/three/three.bundle.js';
import { CELL } from '/view3d/vfx.js';
// Solids: a unit shape moved, scaled and turned per instance (iPos, iScale, iQuat), coloured iCol, shaded by a fixed light.
// The additive fragment shader premultiplies by alpha.
const SOLID_VERTEX = `
attribute vec3 iPos; attribute vec3 iScale; attribute vec4 iQuat; attribute vec4 iCol;
varying vec4 vCol; varying float vShade;
vec3 turn(vec3 v, vec4 q) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main() {
  vec3 n = turn(normal, iQuat);
  vShade = 0.56 + 0.44 * clamp(n.y * 0.62 - n.x * 0.22 + n.z * 0.26 + 0.42, 0.0, 1.0);
  vCol = iCol; vec4 mv = viewMatrix * vec4(turn(position * iScale, iQuat) + iPos, 1.0); gl_Position = projectionMatrix * mv;
  // (drawn as if a little nearer the camera: a hit between two Pok\xE9mon standing against each other is not buried in them)
  vec4 near = projectionMatrix * vec4(mv.xy, mv.z + 18.0, 1.0); gl_Position.z = near.z / near.w * gl_Position.w;
}`,
  solidFragment = (additive) => `
varying vec4 vCol; varying float vShade;
void main() { ${additive ? 'gl_FragColor = vec4(vCol.rgb * vCol.a * (0.7 + 0.3 * vShade), 1.0);' : 'gl_FragColor = vec4(vCol.rgb * vShade, vCol.a);'} }`,
  // Sprites: quads that face the camera (kind 2 lies flat on the ground). iKind is [kind, ring thickness]; the fragment shader
  // cuts kind 0 a soft dot, 1 a disc, 2 a ring, 3 a crescent and 4 a four-pointed star.
  SPRITE_VERTEX = `
attribute vec3 iPos; attribute vec2 iSize; attribute float iRot; attribute vec4 iCol; attribute vec2 iKind;
varying vec4 vCol; varying vec2 vUv; varying vec2 vKind;
void main() {
  vUv = position.xy * 2.0; vCol = iCol; vKind = iKind;
  float s = sin(iRot), c = cos(iRot); vec2 o = position.xy * iSize; o = vec2(o.x * c - o.y * s, o.x * s + o.y * c);
  if (iKind.x > 1.5 && iKind.x < 2.5) { gl_Position = projectionMatrix * viewMatrix * vec4(iPos + vec3(o.x, 0.0, o.y), 1.0); }
  else {
    vec4 mv = viewMatrix * vec4(iPos, 1.0); mv.xy += o; gl_Position = projectionMatrix * mv;
    // (its depth is taken half its size nearer the camera: the floor under a glow does not cut it in two)
    vec4 near = projectionMatrix * vec4(mv.xy, mv.z + max(iSize.x, iSize.y) * 0.5 + 18.0, 1.0); gl_Position.z = near.z / near.w * gl_Position.w;
  }
}`,
  spriteFragment = (additive) => `
varying vec4 vCol; varying vec2 vUv; varying vec2 vKind;
void main() {
  float r = length(vUv), a = 0.0;
  if (vKind.x < 0.5) a = r < 0.35 ? mix(1.0, 0.55, r / 0.35) : mix(0.55, 0.0, clamp((r - 0.35) / 0.65, 0.0, 1.0));
  else if (vKind.x < 1.5) a = 1.0 - smoothstep(0.72, 1.0, r);
  else if (vKind.x < 2.5) a = smoothstep(1.0 - vKind.y - 0.04, 1.0 - vKind.y, r) * (1.0 - smoothstep(0.96, 1.0, r));
  else if (vKind.x < 3.5) a = (r < 1.0 && length(vUv - vec2(-0.38, 0.0)) > 0.82 && vUv.x > 0.1) ? 1.0 : 0.0;
  else a = (pow(abs(vUv.x), 0.62) + pow(abs(vUv.y), 0.62) < 1.0) ? 1.0 : 0.0;
  a *= vCol.a; if (a < 0.004) discard;
  ${additive ? 'gl_FragColor = vec4(vCol.rgb * a, 1.0);' : 'gl_FragColor = vec4(vCol.rgb, a);'}
}`;
/**
 * One instanced mesh with its own attributes ([name, size] pairs, room for max instances): begin(), write instances at index n
 * (n++), then end() uploads the used part and hides the mesh when empty.
 */
class InstanceBatch {
  constructor(scene, geometry, attributes, max, vertexShader, fragmentShader, additive, renderOrder, depthWrite = false) {
    const instanced = new THREE.InstancedBufferGeometry();
    ((instanced.index = geometry.index),
      instanced.setAttribute('position', geometry.attributes.position),
      geometry.attributes.normal && instanced.setAttribute('normal', geometry.attributes.normal),
      (this.a = {}),
      (this.max = max),
      (this.n = 0));
    for (const [name, size] of attributes) {
      const attribute = new THREE.InstancedBufferAttribute(new Float32Array(max * size), size);
      (attribute.setUsage(THREE.DynamicDrawUsage), instanced.setAttribute(name, attribute), (this.a[name] = attribute));
    }
    const material = new THREE.ShaderMaterial({
      vertexShader: vertexShader,
      fragmentShader: fragmentShader,
      transparent: true,
      depthWrite: depthWrite,
      side: THREE.DoubleSide,
      blending: THREE.CustomBlending,
      blendSrc: additive ? THREE.OneFactor : THREE.SrcAlphaFactor,
      blendDst: additive ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor,
      toneMapped: false,
    });
    ((this.mesh = new THREE.Mesh(instanced, material)),
      (this.mesh.frustumCulled = false),
      (this.mesh.renderOrder = renderOrder),
      scene.add(this.mesh),
      (this.g = instanced));
  }
  begin() {
    this.n = 0;
  }
  end() {
    ((this.g.instanceCount = this.n), (this.mesh.visible = this.n > 0));
    for (const name in this.a) {
      const attribute = this.a[name];
      (attribute.clearUpdateRanges?.(), attribute.addUpdateRange?.(0, this.n * attribute.itemSize), (attribute.needsUpdate = true));
    }
  }
}
// A number in [0, 1) from an integer (a mulberry32 step); vector() makes a scratch vector.
const hash = (seed) => {
    let h = (seed + 1831565813) | 0;
    return (
      (h = Math.imul(h ^ (h >>> 15), 1 | h)),
      (h = (h + Math.imul(h ^ (h >>> 7), 61 | h)) ^ h),
      ((h ^ (h >>> 14)) >>> 0) / 4294967296
    );
  },
  vector = () => new THREE.Vector3(),
  origin = vector(),
  centre = vector(),
  direction = vector(),
  across1 = vector(),
  across2 = vector(),
  point = vector(),
  // (X_AXIS, quatA, quatB and Y_AXIS are not used.)
  X_AXIS = new THREE.Vector3(1, 0, 0),
  quatA = new THREE.Quaternion(),
  quatB = new THREE.Quaternion(),
  Y_AXIS = new THREE.Vector3(0, 1, 0);
/**
 * new Fx3D(scene, board, bridge, env): board is the 2D battle (fx.list, beams, lights), bridge the 2D renderer (stops(stops, t)
 * gives a particle's colour and strength at t), env { lift(x, y) (the ground height), fighters(), lite, vfx }. Each frame:
 * begin(), update(), end(); count() is the number of instances drawn.
 */
class Fx3D {
  constructor(scene, board, bridge, env) {
    ((this.b = board), (this.bridge = bridge), (this.env = env), (this.state = new WeakMap()), (this.serial = 1));
    const boxGeo = new THREE.BoxGeometry(1, 1, 1),
      planeGeo = new THREE.PlaneGeometry(1, 1),
      maxCubes = env.lite ? 2200 : 6e3,
      maxSprites = env.lite ? 1600 : 4500,
      faceted = (geometry) => {
        const flat = geometry.index ? geometry.toNonIndexed() : geometry;
        return (flat.computeVertexNormals(), flat);
      },
      icoGeo = faceted(new THREE.IcosahedronGeometry(1, 1)),
      pyramidGeo = faceted(new THREE.ConeGeometry(0.707, 1, 4).translate(0, 0.5, 0)),
      maxSolids = env.lite ? 300 : 700,
      solidAttributes = [
        ['iPos', 3],
        ['iScale', 3],
        ['iQuat', 4],
        ['iCol', 4],
      ],
      spriteAttributes = [
        ['iPos', 3],
        ['iSize', 2],
        ['iRot', 1],
        ['iCol', 4],
        ['iKind', 2],
      ];
    ((this.cubes = new InstanceBatch(scene, boxGeo, solidAttributes, maxCubes, SOLID_VERTEX, solidFragment(false), false, 10)),
      (this.cubesAdd = new InstanceBatch(scene, boxGeo, solidAttributes, maxCubes, SOLID_VERTEX, solidFragment(true), true, 12)),
      (this.sprites = new InstanceBatch(scene, planeGeo, spriteAttributes, maxSprites, SPRITE_VERTEX, spriteFragment(false), false, 11)),
      (this.spritesAdd = new InstanceBatch(scene, planeGeo, spriteAttributes, maxSprites, SPRITE_VERTEX, spriteFragment(true), true, 13)));
    const opaqueBatch = (geometry, max) =>
      new InstanceBatch(scene, geometry, solidAttributes, max, SOLID_VERTEX, solidFragment(false), false, 9, true);
    if (
      ((this.solids = {
        box: [this.cubes, this.cubesAdd, opaqueBatch(boxGeo, maxCubes)],
        ico: [
          new InstanceBatch(scene, icoGeo, solidAttributes, maxSolids, SOLID_VERTEX, solidFragment(false), false, 10),
          new InstanceBatch(scene, icoGeo, solidAttributes, maxSolids, SOLID_VERTEX, solidFragment(true), true, 12),
          opaqueBatch(icoGeo, maxSolids),
        ],
        pyr: [
          new InstanceBatch(scene, pyramidGeo, solidAttributes, maxSolids, SOLID_VERTEX, solidFragment(false), false, 10),
          new InstanceBatch(scene, pyramidGeo, solidAttributes, maxSolids, SOLID_VERTEX, solidFragment(true), true, 12),
          opaqueBatch(pyramidGeo, maxSolids),
        ],
      }),
      (this.batches = [
        this.cubes,
        this.cubesAdd,
        this.sprites,
        this.spritesAdd,
        ...this.solids.ico,
        ...this.solids.pyr,
        this.solids.box[2],
      ]),
      env.vfx)
    )
      for (const batch of [this.cubesAdd, this.spritesAdd, this.solids.ico[1], this.solids.pyr[1]]) env.vfx.glowLayer(batch.mesh);
  }
  /** A board point in 3D, into target: x, the ground height, and z = y moved by that height (as the 2D view draws it). */
  lift3(x, y, target) {
    const height = this.env.lift(x, y);
    return target.set(x, height, y + height);
  }
  /** Queues a box; solid() any shape (box, ico, pyr). Nearly opaque solids go to the batch that writes depth. */
  cube(additive, pos, sizeX, sizeY, sizeZ, quat, red, green, blue, alpha) {
    this.solid('box', additive, pos, sizeX, sizeY, sizeZ, quat, red, green, blue, alpha);
  }
  solid(shape, additive, pos, sizeX, sizeY, sizeZ, quat, red, green, blue, alpha) {
    const batch = this.solids[shape][additive ? 1 : alpha >= 0.85 ? 2 : 0],
      index = batch.n;
    index >= batch.max ||
      (batch.n++,
      batch.a.iPos.array.set([pos.x, pos.y, pos.z], index * 3),
      batch.a.iScale.array.set([sizeX, sizeY, sizeZ], index * 3),
      batch.a.iQuat.array.set([quat.x, quat.y, quat.z, quat.w], index * 4),
      batch.a.iCol.array.set([red / 255, green / 255, blue / 255, alpha], index * 4));
  }
  /** Queues a sprite of a kind (see SPRITE_VERTEX), faded where it would cover a fighter (vfx.veil). */
  sprite(additive, pos, width, height, rotation, kind, thickness, red, green, blue, alpha) {
    this.env.vfx && (alpha *= this.env.vfx.veil(pos, Math.max(width, height), additive));
    const batch = additive ? this.spritesAdd : this.sprites,
      index = batch.n;
    index >= batch.max ||
      (batch.n++,
      batch.a.iPos.array.set([pos.x, pos.y, pos.z], index * 3),
      batch.a.iSize.array.set([width, height], index * 2),
      (batch.a.iRot.array[index] = rotation),
      batch.a.iCol.array.set([red / 255, green / 255, blue / 255, alpha], index * 4),
      batch.a.iKind.array.set([kind, thickness], index * 2));
  }
  /**
   * Places new particles. They are grouped by owner and start point; a fast straight group (or one along its owner's live beam)
   * flies on a ray, toward the fighter it heads for if any (mode 0), a group over a fighter's body spreads around that fighter
   * (mode 1), the rest stand on the ground (mode 2). Each particle also gets a random turn (phi) and spin (yaw).
   */
  adopt(particles) {
    const groups = [];
    for (const particle of particles) {
      const startX = particle.x - particle.vx * Math.min(particle.t, 3),
        startY = particle.y - particle.vy * Math.min(particle.t, 3);
      let group = groups.find(
        (other) => other.own === particle.own && Math.hypot(other.x / other.n - startX, other.y / other.n - startY) < 16,
      );
      (group ||
        groups.push(
          (group = {
            own: particle.own,
            x: 0,
            y: 0,
            vx: 0,
            vy: 0,
            sp: 0,
            n: 0,
            list: [],
          }),
        ),
        (group.x += startX),
        (group.y += startY),
        (group.vx += particle.vx),
        (group.vy += particle.vy),
        (group.sp += Math.hypot(particle.vx, particle.vy)),
        group.n++,
        group.list.push(particle));
    }
    const fighters = this.env.fighters();
    for (const group of groups) {
      let x = group.x / group.n,
        y = group.y / group.n,
        vx = group.vx / group.n,
        vy = group.vy / group.n,
        speed = Math.hypot(vx, vy),
        meanSpeed = group.sp / group.n,
        flying = meanSpeed >= 0.8 && speed >= 0.55 * meanSpeed;
      const beam = group.own && this.b.beams.find((candidate) => candidate.owner === group.own && candidate.alive);
      if (beam) {
        const cos = Math.cos(beam.ang),
          sin = Math.sin(beam.ang),
          along = (x - beam.x0) * cos + (y - beam.y0) * sin;
        Math.abs(-(x - beam.x0) * sin + (y - beam.y0) * cos) < 18 &&
          along > -12 &&
          (!flying || (vx * cos + vy * sin) / speed > 0.9) &&
          ((flying = true), (x = beam.x0), (y = beam.y0), (vx = cos), (vy = sin), (speed = 1));
      }
      let body = null;
      if (!flying)
        for (const fighter of fighters) {
          const top = fighter.y - (fighter.z || 0) - (fighter.bodyH || 30) * 2.4 - 20;
          Math.abs(x - fighter.x) < (fighter.radius || 12) * 1.2 + 6 &&
            y > top &&
            y < fighter.y + 14 &&
            (!body || Math.abs(x - fighter.x) < Math.abs(x - body.x)) &&
            (body = fighter);
        }
      let ray = null;
      if (flying) {
        const dirX = vx / speed,
          dirY = vy / speed;
        this.lift3(x, y, origin);
        let target = null,
          nearest = 1e9;
        for (const fighter of fighters) {
          const dx = fighter.x - x,
            dy = fighter.y - (fighter.z || 0) - (fighter.bodyH || 30) * 0.5 - y,
            distance = Math.hypot(dx, dy);
          distance > 10 && (dx * dirX + dy * dirY) / distance > 0.955 && distance < nearest && ((nearest = distance), (target = fighter));
        }
        if (target) {
          direction.set(target.x, Math.max(0, target.z || 0) + (target.bodyH || 30) * 0.6, target.y).sub(origin);
          const length = direction.length();
          (direction.multiplyScalar(1 / length),
            (ray = {
              o: origin.toArray(),
              u: direction.toArray(),
              k: length / nearest,
            }));
        } else
          (direction.set(dirX, 0, dirY),
            (ray = {
              o: origin.toArray(),
              u: direction.toArray(),
              k: 1,
            }));
        (across1.set(0, 1, 0).addScaledVector(direction, -direction.y),
          across1.lengthSq() < 1e-4 && across1.set(1, 0, 0),
          across1.normalize(),
          across2.crossVectors(direction, across1),
          (ray.n1 = across1.toArray()),
          (ray.n2 = across2.toArray()));
      }
      for (const member of group.list) {
        const id = this.serial++;
        this.state.set(member, {
          mode: flying ? 0 : body ? 1 : 2,
          cx: body ? body.x : x,
          cy: body ? body.y : y,
          ux: flying ? vx / speed : 0,
          uy: flying ? vy / speed : 0,
          ray: ray,
          phi: hash(id) * Math.PI * 2,
          yaw: hash(id * 7 + 3) * Math.PI,
          px: NaN,
          py: 0,
          pz: 0,
          dx: 1,
          dy: 0,
          dz: 0,
        });
      }
    }
  }
  /**
   * The 3D position of a particle now, into out: along its ray, around the body (2D height above it becomes height) or around a
   * ground point. Particles with gravity sink as they age; none goes below the ground.
   */
  place(particle, state, out) {
    const dx = particle.x - state.cx,
      dy = particle.y - state.cy,
      cos = Math.cos(state.phi),
      sin = Math.sin(state.phi);
    if (state.mode === 0) {
      const along = dx * state.ux + dy * state.uy,
        across = -dx * state.uy + dy * state.ux,
        ray = state.ray,
        distance = along * ray.k;
      out.set(
        ray.o[0] + ray.u[0] * distance + (ray.n1[0] * cos + ray.n2[0] * sin) * across,
        ray.o[1] + ray.u[1] * distance + (ray.n1[1] * cos + ray.n2[1] * sin) * across,
        ray.o[2] + ray.u[2] * distance + (ray.n1[2] * cos + ray.n2[2] * sin) * across,
      );
    } else
      state.mode === 1
        ? out.set(state.cx + dx * cos, Math.max(0, -dy), state.cy + dx * sin + Math.max(0, dy))
        : (this.lift3(state.cx, state.cy, centre),
          out.set(centre.x + dx * cos, centre.y - dy, centre.z + dx * sin),
          out.y < 0 && ((out.z -= out.y), (out.y = 0)));
    return (
      particle.grav && state.mode !== 0 && (out.y *= Math.max(0, 1 - (particle.t / particle.life) ** 2)),
      (out.y = Math.max(0, out.y) + Math.max(0, particle.z || 0)),
      out
    );
  }
  /**
   * Draws the particles (not the ground layer, nor those skipParticle(particle) picks: moves drawn in 3D) by shape: px, pxball,
   * pxpuff, soft, rose, glow, fog, ring, streak, shard, crescent and star; then a glow for each light, and a real light for
   * strong, wide ones (not those skipLight(light) picks).
   */
  update(skipParticle, skipLight) {
    const board = this.b,
      stops = this.bridge.stops,
      particles = board.fx.list,
      fresh = [];
    for (const particle of particles) particle.layer !== 'ground' && !this.state.has(particle) && fresh.push(particle);
    fresh.length && this.adopt(fresh);
    for (const particle of particles) {
      if (particle.layer === 'ground' || skipParticle?.(particle)) continue;
      const state = this.state.get(particle),
        progress = particle.t / particle.life,
        [, rgb, strength] = stops(particle.stops, progress);
      if (!(strength > 0.01)) continue;
      const alpha = Math.min(1, strength),
        size = particle.size + (particle.size1 - particle.size) * progress,
        [red, green, blue] = rgb,
        additive = particle.add !== false;
      if ((this.place(particle, state, point), !Number.isNaN(state.px))) {
        const dx = point.x - state.px,
          dy = point.y - state.py,
          dz = point.z - state.pz,
          step = Math.hypot(dx, dy, dz);
        step > 0.05 && ((state.dx = dx / step), (state.dy = dy / step), (state.dz = dz / step));
      }
      ((state.px = point.x), (state.py = point.y), (state.pz = point.z));
      const raise = (minY) => {
          point.y < minY && (point.y = minY);
        },
        vfx = this.env.vfx,
        brightest = Math.max(red, green, blue),
        darkest = Math.min(red, green, blue),
        vivid = additive || (brightest > 200 && brightest - darkest > 70),
        dark = [red * 0.5, green * 0.5, blue * 0.55],
        pale = [red + (255 - red) * 0.3, green + (255 - green) * 0.3, blue + (255 - blue) * 0.3],
        ember = [red * 0.8, green * 0.62, blue * 0.62];
      switch (particle.shape) {
        case 'px': {
          const dotSize = Math.max(1.4, size * 1.5);
          (raise(dotSize / 2),
            additive
              ? vfx.sprite(CELL.dot, true, point, dotSize * 1.8, dotSize * 1.8, pale, rgb, alpha, 0, 0, null)
              : particle.turb && darkest > 190
                ? vfx.sprite(CELL.dot, false, point, dotSize * 1.3, dotSize * 1.3, [255, 255, 255], rgb, alpha * 0.85, 0, 0, null)
                : darkest > 200
                  ? vfx.sprite(
                      CELL.flare,
                      true,
                      point,
                      dotSize * 2.2,
                      dotSize * 2.2,
                      [255, 255, 255],
                      rgb,
                      alpha * 0.8,
                      state.yaw + progress * 2,
                      0,
                      null,
                    )
                  : vfx.sprite(CELL.chunk, false, point, dotSize * 1.5, dotSize * 1.5, pale, dark, alpha, state.yaw, 0, null));
          break;
        }
        case 'pxball':
        case 'pxpuff':
        case 'soft': {
          const puffSize = Math.max(2, size * 2.5);
          (raise(puffSize * 0.3),
            vivid && particle.shape !== 'soft'
              ? vfx.sprite(
                  CELL.smoke,
                  true,
                  point,
                  puffSize,
                  puffSize,
                  pale,
                  ember,
                  alpha * 0.5,
                  state.yaw + particle.rot + progress,
                  0.15 + progress * 0.6,
                  null,
                )
              : darkest > 190
                ? vfx.sprite(
                    CELL.smoke,
                    false,
                    point,
                    puffSize * 0.8,
                    puffSize * 0.8,
                    rgb,
                    [red * 0.7, green * 0.7, blue * 0.75],
                    alpha * 0.45,
                    state.yaw + particle.rot + progress * 0.6,
                    0.2 + progress * 0.6,
                    null,
                  )
                : vfx.sprite(
                    CELL.smoke,
                    false,
                    point,
                    puffSize * 1.15,
                    puffSize * 1.15,
                    rgb,
                    dark,
                    Math.min(1, alpha * 1.1),
                    state.yaw + particle.rot + progress * 0.6,
                    progress * 0.6,
                    null,
                  ));
          break;
        }
        case 'rose': {
          const petal = particle.petal || [220, 40, 70],
            petalSize = Math.max(3, size * 2.6);
          vfx.sprite(
            CELL.petal,
            false,
            point,
            petalSize,
            petalSize,
            [Math.min(255, petal[0] + 60), Math.min(255, petal[1] + 60), Math.min(255, petal[2] + 60)],
            petal,
            alpha * Math.max(0, 1 - progress * progress),
            state.yaw + (particle.rot || 0),
            0,
            null,
          );
          break;
        }
        case 'glow':
          vfx.sprite(CELL.soft, true, point, size * 3.4, size * 3.4, rgb, rgb, alpha * 0.45, 0, 0, null);
          break;
        case 'fog':
          vfx.sprite(CELL.smoke, false, point, size * 4.4, size * 2.8, rgb, dark, alpha * 0.8, state.yaw, progress * 0.4, null);
          break;
        case 'ring': {
          const ringWidth = Math.max(0.5, (particle.width || 2) * (1 - progress * 0.7));
          ((point.y += 0.6),
            this.sprite(
              additive,
              point,
              size * 2 + ringWidth,
              size * 2 + ringWidth,
              0,
              2,
              Math.min(0.9, ringWidth / Math.max(1, size + ringWidth / 2)),
              red,
              green,
              blue,
              alpha,
            ));
          break;
        }
        case 'streak': {
          const speed = Math.hypot(particle.vx, particle.vy - particle.vz) || 1,
            length = Math.max(size * 1.5, speed * particle.stretch * 1.6),
            thickness = Math.max(1, size * 0.8);
          (direction.set(state.dx, state.dy, state.dz),
            vfx.sprite(CELL.streak, true, point, length, thickness, pale, rgb, alpha, 0, 0, direction));
          break;
        }
        case 'shard': {
          (direction.set(state.dx, state.dy, state.dz),
            additive
              ? vfx.sprite(CELL.streak, true, point, size * 3.6, size * 0.8, pale, rgb, alpha * 0.85, 0, 0, direction)
              : vfx.sprite(CELL.shard, additive, point, size * 3.4, size * 1.5, pale, rgb, alpha, 0, 0, direction));
          break;
        }
        case 'crescent':
          this.sprite(additive, point, size * 2, size * 2, -particle.rot, 3, 0, red, green, blue, alpha);
          break;
        case 'star':
          vfx.sprite(CELL.flare, true, point, size * 3, size * 3, pale, rgb, alpha, -particle.rot, 0, null);
          break;
      }
      particle.glow &&
        vfx.sprite(CELL.soft, true, point, size * particle.glow * 1.6, size * particle.glow * 1.6, rgb, rgb, alpha * 0.25, 0, 0, null);
    }
    for (const light of board.lights) {
      if (skipLight?.(light)) continue;
      const strength = light.a * (1 - light.t / (light.life + 1)) * 0.4,
        radius = Math.min(light.r, 34);
      strength > 0.02 &&
        (this.lift3(light.x, light.y, point),
        this.sprite(true, point, radius * 2, radius * 2, 0, 0, 0, light.rgb[0], light.rgb[1], light.rgb[2], Math.min(1, strength)),
        strength > 0.12 && light.r > 14 && this.env.vfx?.light(point, light.rgb, Math.min(0.9, strength * 1.6), Math.max(60, light.r * 3)));
    }
  }
  begin() {
    for (const batch of this.batches) batch.begin();
  }
  end() {
    for (const batch of this.batches) batch.end();
  }
  count() {
    return this.batches.reduce((total, batch) => total + batch.n, 0);
  }
}
export { Fx3D };
