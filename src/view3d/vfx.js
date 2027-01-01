// Battle effects in 3D: sprites from an atlas painted in code, instanced effect meshes (arcs, tubes, rings, rocks and more),
// trail ribbons, point lights and an optional glow pass. Callers queue everything each frame between begin(frame) and end().
// Effects over a fighter thin out (veil) so the fighter stays visible, except right after it is hit.

import * as THREE from '/vendor/three/three.bundle.js';
// the cells of the sprite atlas
const CELL = {
    soft: 0,
    smoke: 1,
    flame: 2,
    flare: 3,
    streak: 4,
    ring: 5,
    shard: 6,
    drop: 7,
    snow: 8,
    leaf: 9,
    star: 10,
    chunk: 11,
    petal: 12,
    wisp: 13,
    dot: 14,
    bubble: 15,
    heart: 16,
    feather: 17,
    note: 18,
    skull: 19,
    burst: 20,
    glint: 21,
    splat: 22,
    cracks: 23,
  },
  // an integer hash of three numbers, in [0, 1)
  hash3 = (a, b, c) => {
    let hash = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647);
    return ((hash = Math.imul(hash ^ (hash >>> 13), 1274126177)), ((hash ^ (hash >>> 16)) >>> 0) / 4294967296);
  },
  // smooth value noise that tiles every period units
  valueNoise = (x, y, period, seed) => {
    const cellX = Math.floor(x),
      cellY = Math.floor(y),
      fracX = x - cellX,
      fracY = y - cellY,
      blendX = fracX * fracX * (3 - 2 * fracX),
      blendY = fracY * fracY * (3 - 2 * fracY),
      wrap = (value) => ((value % period) + period) % period,
      c00 = hash3(wrap(cellX), wrap(cellY), seed),
      c10 = hash3(wrap(cellX + 1), wrap(cellY), seed),
      c01 = hash3(wrap(cellX), wrap(cellY + 1), seed),
      c11 = hash3(wrap(cellX + 1), wrap(cellY + 1), seed);
    return (c00 * (1 - blendX) + c10 * blendX) * (1 - blendY) + (c01 * (1 - blendX) + c11 * blendX) * blendY;
  },
  // four octaves of value noise, tiling over 0..1
  fbm = (x, y, seed) =>
    valueNoise(x * 4, y * 4, 4, seed) * 0.5 +
    valueNoise(x * 8, y * 8, 8, seed + 1) * 0.27 +
    valueNoise(x * 16, y * 16, 16, seed + 2) * 0.15 +
    valueNoise(x * 32, y * 32, 32, seed + 3) * 0.08;
/** A tiling 128×128 noise texture (two noises, in red and green) for the burning away and the flicker of effects. */
function noiseTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d'),
    image = ctx.createImageData(128, 128);
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 128; x++) {
      const red = fbm(x / 128, y / 128, 7),
        green = fbm(x / 128, y / 128, 91),
        offset = (y * 128 + x) * 4;
      ((image.data[offset] = Math.min(255, Math.max(0, (red - 0.2) * 1.7 * 255))),
        (image.data[offset + 1] = Math.min(255, Math.max(0, (green - 0.2) * 1.7 * 255))),
        (image.data[offset + 2] = 0),
        (image.data[offset + 3] = 255));
    }
  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  return (
    (texture.wrapS = texture.wrapT = THREE.RepeatWrapping),
    (texture.colorSpace = THREE.NoColorSpace),
    (texture.minFilter = THREE.LinearFilter),
    (texture.generateMipmaps = false),
    texture
  );
}
/**
 * The sprite atlas: 4 × 8 cells of 128 pixels, one shape per CELL, painted in code. Red is the brightness (from the edge
 * colour to the heart colour), alpha the shape.
 */
function atlasTexture() {
  const canvas = document.createElement('canvas');
  ((canvas.width = 128 * 4), (canvas.height = 128 * 8));
  const ctx = canvas.getContext('2d'),
    // clipCell and radial are not used
    clipCell = (cell, draw) => {
      (ctx.save(),
        ctx.translate((cell % 4) * 128 + 128 / 2, Math.floor(cell / 4) * 128 + 128 / 2),
        ctx.beginPath(),
        ctx.rect(-128 / 2, -128 / 2, 128, 128),
        ctx.clip(),
        draw(ctx, 128 / 2 - 3),
        ctx.restore());
    },
    radial = (context, radius, stops) => {
      const gradient = context.createRadialGradient(0, 0, 0, 0, 0, radius);
      for (const [stop, grey, alpha] of stops) gradient.addColorStop(stop, `rgba(${grey},${grey},${grey},${alpha})`);
      return gradient;
    },
    // paints a cell from shade(x, y, px, py) → [brightness, alpha], (x, y) running from -1 to 1 across the cell
    paintCell = (cell, shade) => {
      const left = (cell % 4) * 128,
        top = Math.floor(cell / 4) * 128,
        image = ctx.getImageData(left, top, 128, 128);
      for (let y = 0; y < 128; y++)
        for (let x = 0; x < 128; x++) {
          const offset = (y * 128 + x) * 4,
            [grey, alpha] = shade(((x + 0.5) / 128) * 2 - 1, ((y + 0.5) / 128) * 2 - 1, x, y);
          ((image.data[offset] = image.data[offset + 1] = image.data[offset + 2] = Math.max(0, Math.min(255, grey * 255))),
            (image.data[offset + 3] = Math.max(0, Math.min(255, alpha * 255))));
        }
      ctx.putImageData(image, left, top);
    };
  (paintCell(CELL.soft, (x, y) => {
    const distance = Math.hypot(x, y),
      falloff = Math.max(0, 1 - distance);
    return [falloff * falloff, falloff * falloff * (3 - 2 * falloff)];
  }),
    paintCell(CELL.smoke, (x, y, px, py) => {
      const distance = Math.hypot(x, y),
        noise = fbm(px / 128, py / 128, 31),
        radius = 0.62 + 0.5 * noise,
        alpha = Math.max(0, Math.min(1, (radius - distance) * 3.2));
      return [Math.max(0, 1 - distance * 1.25) * (0.55 + 0.6 * noise), alpha * (0.75 + 0.25 * noise)];
    }),
    paintCell(CELL.flame, (x, y, px, py) => {
      const noise = fbm(px / 128, py / 128, 53),
        height = (y + 1) / 2,
        width = (0.16 + 0.62 * height * height) * (0.75 + 0.5 * noise),
        alpha =
          Math.max(0, Math.min(1, (width - Math.abs(x + (noise - 0.5) * 0.5 * (1 - height))) * 5)) *
          Math.min(1, height * 3.5) *
          (height > 0.86 ? Math.max(0, (1 - height) / 0.14) : 1);
      return [Math.max(0, 1 - Math.abs(x) * 2.6) * height * (0.6 + 0.6 * noise), alpha];
    }),
    paintCell(CELL.flare, (x, y) => {
      const distance = Math.hypot(x, y),
        ax = Math.abs(x),
        ay = Math.abs(y),
        cross = Math.max(Math.max(0, 1 - ay * 14) * Math.max(0, 1 - ax), Math.max(0, 1 - ax * 14) * Math.max(0, 1 - ay)),
        diagonalGap = Math.abs(ax - ay),
        diagonals = Math.max(0, 1 - diagonalGap * 16) * Math.max(0, 1 - distance * 1.6) * 0.6,
        core = Math.max(0, 1 - distance * 3.2),
        alpha = Math.min(1, cross + diagonals + core * core * 1.5);
      return [Math.min(1, core * 1.6 + cross * 0.8), alpha];
    }),
    paintCell(CELL.streak, (x, y) => {
      const along = (x + 1) / 2,
        width = 0.34 * Math.pow(along, 0.6) * (along > 0.9 ? (1 - along) / 0.1 : 1),
        alpha = Math.max(0, 1 - Math.abs(y) / Math.max(0.02, width)) * Math.pow(along, 1.4);
      return [Math.max(0, 1 - Math.abs(y) / Math.max(0.02, width * 0.45)) * along, alpha];
    }),
    paintCell(CELL.ring, (x, y) => {
      const distance = Math.hypot(x, y),
        fromRing = Math.abs(distance - 0.8),
        alpha = Math.max(0, 1 - fromRing / 0.13);
      return [Math.max(0, 1 - fromRing / 0.05), alpha * alpha];
    }),
    paintCell(CELL.shard, (x, y) => {
      const diamond = Math.abs(x) * 2.6 + Math.abs(y),
        alpha = Math.max(0, Math.min(1, (0.95 - diamond) * 8));
      return [Math.max(0, 0.9 - diamond) * (x < 0 ? 1 : 0.55) + 0.2, alpha];
    }),
    paintCell(CELL.drop, (x, y) => {
      const height = (y + 1) / 2,
        width = 0.5 * Math.sin(Math.min(1, height * 1.15) * Math.PI) * (0.35 + 0.65 * height),
        alpha = Math.max(0, Math.min(1, (width - Math.abs(x)) * 8));
      return [Math.max(0, 1 - Math.hypot(x + 0.15, y - 0.25) * 2.4), alpha];
    }),
    paintCell(CELL.snow, (x, y) => {
      const distance = Math.hypot(x, y),
        angle = Math.atan2(y, x),
        spoke = Math.abs(((((angle / (Math.PI / 3)) % 1) + 1) % 1) - 0.5) * 2,
        arms = Math.max(0, 1 - (1 - spoke) * distance * 9) * Math.max(0, 1 - distance * 1.08),
        tips = Math.max(0, 1 - Math.abs(distance - 0.55) * 14) * Math.max(0, 1 - (1 - spoke) * 2.6),
        core = Math.max(0, 1 - distance * 4),
        alpha = Math.min(1, arms + tips * 0.8 + core);
      return [Math.min(1, core + arms * 0.6), alpha];
    }),
    paintCell(CELL.leaf, (x, y) => {
      const width = 0.42 * Math.sin(((x + 1) / 2) * Math.PI),
        alpha = Math.max(0, Math.min(1, (width - Math.abs(y)) * 9));
      return [Math.max(0, 1 - Math.abs(y) * 7) * 0.8 + 0.25, alpha];
    }),
    paintCell(CELL.star, (x, y) => {
      const distance = Math.hypot(x, y),
        angle = Math.atan2(y, x) + Math.PI / 2,
        point = Math.abs(((((angle / ((Math.PI * 2) / 5)) % 1) + 1) % 1) - 0.5) * 2,
        radius = 0.4 + 0.55 * Math.pow(point, 1.6),
        alpha = Math.max(0, Math.min(1, (radius - distance) * 9));
      return [Math.max(0, 1 - distance * 1.6), alpha];
    }),
    paintCell(CELL.chunk, (x, y, px, py) => {
      const noise = fbm((px / 128) * 0.7, (py / 128) * 0.7, 77),
        box = Math.max(Math.abs(x * 0.9 + y * 0.3), Math.abs(y * 0.85 - x * 0.35)) + (noise - 0.5) * 0.35,
        alpha = Math.max(0, Math.min(1, (0.72 - box) * 9));
      return [0.35 + 0.65 * Math.max(0, 0.6 - (x + y) * 0.5) * (0.6 + 0.8 * noise), alpha];
    }),
    paintCell(CELL.petal, (x, y) => {
      const height = (y + 1) / 2,
        width = 0.5 * Math.pow(Math.sin(height * Math.PI), 0.7) * (0.5 + 0.5 * height),
        alpha = Math.max(0, Math.min(1, (width - Math.abs(x)) * 8));
      return [0.45 + 0.55 * height, alpha];
    }),
    paintCell(CELL.wisp, (x, y, px, py) => {
      const noise = fbm(px / 128, py / 128, 13),
        along = (x + 1) / 2,
        centre = Math.sin(along * 5 + noise * 3) * 0.28 * (1 - along),
        width = 0.2 * Math.sin(along * Math.PI) * (0.6 + 0.8 * noise),
        alpha = Math.max(0, Math.min(1, (width - Math.abs(y - centre)) * 9));
      return [Math.max(0, 1 - Math.abs(y - centre) / Math.max(0.02, width * 0.5)), alpha];
    }),
    paintCell(CELL.dot, (x, y) => {
      const distance = Math.hypot(x, y),
        disc = Math.max(0, Math.min(1, (0.55 - distance) * 7)),
        halo = Math.max(0, 1 - distance) ** 2 * 0.5;
      return [Math.max(0, 1 - distance * 1.8), Math.min(1, disc + halo)];
    }),
    paintCell(CELL.bubble, (x, y) => {
      const distance = Math.hypot(x, y),
        rim = Math.max(0, 1 - Math.abs(distance - 0.78) / 0.1),
        highlight = Math.max(0, 1 - Math.hypot(x + 0.3, y + 0.32) * 5),
        fill = distance < 0.78 ? 0.18 : 0;
      return [Math.min(1, highlight + rim * 0.5), Math.min(1, rim + highlight + fill)];
    }),
    paintCell(CELL.heart, (x, y) => {
      const hx = x * 1.22,
        hy = -y * 1.22 + 0.18,
        curve = (hx * hx + hy * hy - 1) ** 3 - hx * hx * hy * hy * hy,
        alpha = Math.max(0, Math.min(1, -curve * 14));
      return [Math.max(0, 1 - Math.hypot(hx + 0.25, hy - 0.25) * 1.1), alpha];
    }),
    paintCell(CELL.feather, (x, y, px, py) => {
      const along = (y + 1) / 2,
        offset = x + 0.12 * Math.sin(along * 2.4),
        shaft = Math.max(0, 1 - Math.abs(offset) * 30) * (along > 0.04 ? 1 : 0),
        noise = fbm(px / 128, (py / 128) * 0.25, 61),
        barbs = 0.85 + 0.15 * Math.sin(along * 38 + Math.sign(offset) * 1.3 + noise * 4),
        width = 0.42 * Math.pow(Math.sin(Math.min(1, along * 1.08) * Math.PI), 0.7) * (0.6 + 0.4 * (1 - along)) * barbs,
        alpha = Math.max(shaft, Math.max(0, Math.min(1, (width - Math.abs(offset)) * 10)) * (along < 0.93 ? 1 : 0));
      return [Math.min(1, shaft + 0.35 + 0.4 * (1 - Math.abs(offset) / 0.42)), Math.min(1, alpha)];
    }),
    paintCell(CELL.note, (x, y) => {
      const headX = (x + 0.28) * Math.cos(0.45) + (y - 0.48) * Math.sin(0.45),
        headY = -(x + 0.28) * Math.sin(0.45) + (y - 0.48) * Math.cos(0.45),
        head = (headX / 0.3) ** 2 + (headY / 0.2) ** 2 < 1,
        stem = x > -0.03 && x < 0.07 && y > -0.78 && y < 0.46,
        flagAlong = (y + 0.78) / 0.62,
        flag =
          flagAlong >= 0 &&
          flagAlong <= 1 &&
          x > 0.05 &&
          x < 0.07 + 0.42 * Math.sin(flagAlong * Math.PI) * (1 - flagAlong * 0.35) &&
          x > 0.05 + 0.3 * flagAlong;
      return [head ? 0.9 : 0.6, head || stem || flag ? 1 : 0];
    }),
    paintCell(CELL.skull, (x, y) => {
      const cranium = Math.hypot(x, (y + 0.12) * 1.05) < 0.62,
        jaw = Math.abs(x) < 0.34 && y > 0.25 && y < 0.66,
        eyes = Math.hypot(Math.abs(x) - 0.25, y + 0.02) < 0.16,
        nose = y > 0.18 && y < 0.34 && Math.abs(x) < (y - 0.18) * 0.5,
        teeth = y > 0.48 && y < 0.66 && Math.abs((((x + 0.34) / 0.136) % 1) - 0.5) < 0.12,
        alpha = (cranium || jaw) && !eyes && !nose && !teeth ? 1 : 0;
      return [Math.max(0, 1 - Math.hypot(x, y + 0.2) * 1.3) * 0.8 + 0.2, alpha];
    }),
    paintCell(CELL.burst, (x, y) => {
      const distance = Math.hypot(x, y),
        angle = Math.atan2(y, x),
        rays = 11,
        position = (angle / (Math.PI * 2) + 0.5) * rays,
        nearest = Math.round(position),
        offset = Math.abs(position - nearest),
        length = 0.45 + 0.5 * hash3(nearest % rays, 5, 9),
        reach = 0.22 + length * Math.pow(Math.max(0, 1 - offset * 2), 1.7),
        alpha = Math.max(0, Math.min(1, (reach - distance) * 12));
      return [Math.max(0, 1 - distance / Math.max(0.05, reach)) * 0.6 + Math.max(0, 1 - distance * 3) * 0.6, alpha];
    }),
    paintCell(CELL.glint, (x, y) => {
      const distance = Math.hypot(x, y),
        ax = Math.abs(x),
        ay = Math.abs(y),
        cross = Math.max(
          Math.max(0, 1 - ay * 26) * Math.pow(Math.max(0, 1 - ax), 1.6),
          Math.max(0, 1 - ax * 26) * Math.pow(Math.max(0, 1 - ay), 1.6),
        ),
        core = Math.max(0, 1 - distance * 5);
      return [Math.min(1, core * 1.4 + cross * 0.9), Math.min(1, cross + core)];
    }),
    paintCell(CELL.splat, (x, y, px, py) => {
      const distance = Math.hypot(x, y),
        angle = Math.atan2(y, x),
        noise = fbm(px / 128, py / 128, 43),
        edge = 0.58 + 0.16 * Math.sin(angle * 5 + noise * 5) + 0.22 * (noise - 0.5),
        alpha = Math.max(0, Math.min(1, (edge - distance) * 6)) * (0.7 + 0.3 * noise);
      return [Math.max(0, 1 - distance / 0.62), alpha];
    }),
    paintCell(CELL.cracks, (x, y, px, py) => {
      const distance = Math.hypot(x, y),
        angle = Math.atan2(y, x);
      let lines = 0;
      for (let index = 0; index < 7; index++) {
        const direction = index * 0.9 + hash3(index, 2, 3) * 0.6,
          length = 0.6 + 0.38 * hash3(index, 4, 5),
          wobble = (valueNoise(distance * 6 + index * 3, index, 64, 23) - 0.5) * 0.5,
          gap = distance * Math.abs(Math.sin(angle - direction - wobble)),
          width = 0.045 * (1 - distance / length) + 0.008;
        distance < length && Math.cos(angle - direction - wobble) > 0 && (lines = Math.max(lines, Math.max(0, 1 - gap / width)));
      }
      const core = Math.max(0, 1 - distance * 4.5) * 0.8,
        noise = fbm(px / 128, py / 128, 71);
      return [Math.min(1, lines * 0.9 + core), Math.min(1, lines + core + Math.max(0, 0.5 - distance) * 0.5 * noise)];
    }));
  const texture = new THREE.CanvasTexture(canvas);
  return (
    (texture.colorSpace = THREE.NoColorSpace),
    (texture.flipY = false),
    (texture.premultiplyAlpha = false),
    (texture.minFilter = THREE.LinearFilter),
    (texture.generateMipmaps = false),
    texture
  );
}
// pulls an effect's depth toward the camera by BIAS_BY units, so a fighter or the ground does not cut it
const NEAR_BIAS = 'vec4 near = projectionMatrix * vec4(mv.xy, mv.z + BIAS_BY, 1.0); gl_Position.z = near.z / near.w * gl_Position.w;',
  // sprites: facing the camera, laid along their axis, or lying flat across it (axis longer than 1.5)
  SPRITE_VERTEX = `
attribute vec3 iPos; attribute vec4 iSizeRot; attribute vec4 iColA; attribute vec4 iColB; attribute vec3 iAxis;
varying vec2 vUv; varying vec2 vN; varying vec4 vA; varying vec4 vB;
void main() {
  float cellI = iSizeRot.w, cx = mod(cellI, 4.0), cy = floor(cellI / 4.0);
  vUv = (vec2(cx, cy) + vec2(position.x + 0.5, 0.5 - position.y)) * vec2(0.25, 0.125);
  vN = position.xy * 0.6 + fract(iPos.xz * 0.0137 + iPos.y * 0.031);
  vA = iColA; vB = iColB;
  float al = dot(iAxis, iAxis), bias = max(iSizeRot.x, iSizeRot.y) * 0.5 + 18.0; vec4 mv; vec2 o;
  if (al > 2.25) {   // flat: it lies across iAxis (its face looks along it: (0, 2, 0) lies on the ground), turned by its rotation
    vec3 n = iAxis * inversesqrt(al), t1 = normalize(abs(n.y) > 0.9 ? cross(n, vec3(0.0, 0.0, 1.0)) : cross(vec3(0.0, 1.0, 0.0), n)), t2 = cross(n, t1);
    float s = sin(iSizeRot.z), c = cos(iSizeRot.z); o = position.xy * iSizeRot.xy; o = vec2(o.x * c - o.y * s, o.x * s + o.y * c);
    mv = viewMatrix * vec4(iPos + t1 * o.x + t2 * o.y, 1.0); bias = 2.0;
  } else {
    mv = viewMatrix * vec4(iPos, 1.0);
    if (al > 0.000001) {   // laid along the way it flies (a spark, a streak): x of the picture runs along iAxis
      vec2 a2 = (viewMatrix * vec4(iAxis, 0.0)).xy; a2 = length(a2) > 0.0001 ? normalize(a2) : vec2(1.0, 0.0);
      o = a2 * position.x * iSizeRot.x + vec2(-a2.y, a2.x) * position.y * iSizeRot.y;
    } else { float s = sin(iSizeRot.z), c = cos(iSizeRot.z); o = position.xy * iSizeRot.xy; o = vec2(o.x * c - o.y * s, o.x * s + o.y * c); }
    mv.xy += o;
  }
  gl_Position = projectionMatrix * mv;
  vec4 near = projectionMatrix * vec4(mv.xy, mv.z + bias, 1.0); gl_Position.z = near.z / near.w * gl_Position.w;
}`,
  spriteFragment = (additive) => `
uniform sampler2D atlas; uniform sampler2D noise;
varying vec2 vUv; varying vec2 vN; varying vec4 vA; varying vec4 vB;
void main() {
  vec4 t = texture2D(atlas, vUv); float n = texture2D(noise, vN).r, e = vB.a;
  float a = t.a * vA.a * smoothstep(e - 0.14, e + 0.14, mix(n, t.r, 0.4) + 0.14);   // burning away: the thin parts go first
  if (a < 0.004) discard;
  vec3 col = mix(vB.rgb, vA.rgb, clamp(t.r * (0.7 + 0.6 * n), 0.0, 1.0));
  ${additive ? 'gl_FragColor = vec4(col * a, 1.0);' : 'gl_FragColor = vec4(col, a);'}
}`,
  // effect meshes; loop and arc reshape their geometry from the instance scale and iX
  meshVertex = (shape) => `
attribute vec3 iPos; attribute vec3 iScale; attribute vec4 iQuat; attribute vec4 iColA; attribute vec4 iColB; attribute vec4 iP; attribute vec4 iQ; attribute vec2 iX;
varying vec2 vUv; varying vec3 vNrm; varying vec3 vWN; varying vec3 vView; varying vec4 vA; varying vec4 vB; varying vec4 vP; varying vec4 vQ;
vec3 turn(vec3 v, vec4 q) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main() {
  vUv = uv; vA = iColA; vB = iColB; vP = iP; vQ = iQ;
  vec3 P = position, S = iScale;
  ${shape === 'loop' ? 'P.xz *= mix(clamp(iScale.y, 0.0, 0.995), 1.0, uv.y); P.y = 0.0; S = vec3(iScale.x, 1.0, iScale.z);' : ''}
  ${shape === 'arc' ? 'if (iX.x != 0.0) { float th = (uv.x - 0.5) * iX.x, w = iX.y * pow(sin(uv.x * 3.14159265), 0.75) + 0.012, r = 1.0 - w * (1.0 - uv.y); P = vec3(cos(th) * r, sin(th) * r, 0.0); }' : ''}
  vec3 wp = turn(P * S, iQuat) + iPos; vec4 mv = viewMatrix * vec4(wp, 1.0);
  vWN = normalize(turn(normal / max(S, vec3(0.0001)), iQuat)); vNrm = normalize((viewMatrix * vec4(vWN, 0.0)).xyz); vView = -mv.xyz;
  gl_Position = projectionMatrix * mv;
  ${NEAR_BIAS.replace('BIAS_BY', '18.0')}
}`,
  // mode (iP.w): 0 a band across the length, 1 brightest facing the camera, 2 a rim, 3 both, 4 a solid lit from above;
  // head and tail (iP.x, iP.y) cut the visible part of the length
  meshFragment = (additive) => `
uniform sampler2D noise; uniform float time;
varying vec2 vUv; varying vec3 vNrm; varying vec3 vWN; varying vec3 vView; varying vec4 vA; varying vec4 vB; varying vec4 vP; varying vec4 vQ;
void main() {
  float mode = vP.w, s = vQ.z;
  float n1 = texture2D(noise, vec2(vUv.x * vQ.x - time * vP.z + s, vUv.y * vQ.y + s * 0.37)).r;
  float n2 = texture2D(noise, vec2(vUv.x * vQ.x * 2.3 - time * vP.z * 1.8 - s, vUv.y * vQ.y * 1.7 + 0.5)).g;
  float n = n1 * 0.62 + n2 * 0.38;
  float ndv = abs(dot(normalize(vNrm), normalize(vView)));
  float across = 1.0 - abs(vUv.y * 2.0 - 1.0), I, edge = 1.0;
  if (mode < 0.5) { I = pow(across, 0.7); edge = smoothstep(0.0, 0.3, across); }
  else if (mode < 1.5) I = pow(ndv, 1.6);
  else if (mode < 2.5) I = pow(1.0 - ndv, 2.2);
  else if (mode < 3.5) I = 0.15 + 0.6 * pow(ndv, 2.4) + 0.35 * pow(1.0 - ndv, 2.5);
  else I = 0.25 + 0.75 * clamp(dot(normalize(vWN), normalize(vec3(-0.35, 0.85, 0.4))) * 0.75 + 0.3, 0.0, 1.0);   // 4: a solid thing lit from above (rock, ice): bright where it faces the light
  float along = smoothstep(vP.y - 0.001, vP.y + 0.16, vUv.x) * (1.0 - smoothstep(vP.x - 0.07, vP.x, vUv.x));
  float e = vB.a, body = mode > 3.5 ? smoothstep(e - 0.05, e + 0.05, n + 0.06) : smoothstep(e - 0.13, e + 0.13, n * 0.75 + I * 0.45);
  float a = vA.a * along * body * edge;
  if (a < 0.004) discard;
  // its colour runs from the edge colour through the heart colour; only the very middle, where the energy is thickest, goes white
  float heat = mode > 3.5 ? clamp(I * (0.8 + 0.4 * n), 0.0, 1.0) : clamp(I * (0.5 + 0.9 * n), 0.0, 1.0);
  vec3 col = mix(vB.rgb, vA.rgb, smoothstep(0.15, 0.85, heat));
  col = mix(col, vec3(1.0, 0.98, 0.95), smoothstep(0.8, 1.0, heat) * clamp(vQ.w, 0.0, 1.0) * 0.85);
  ${additive ? 'gl_FragColor = vec4(col * a * 0.8, 1.0);' : 'gl_FragColor = vec4(col, a);'}
}`,
  // trail ribbons
  RIBBON_VERTEX = `attribute vec4 color; attribute vec4 colorB; varying vec2 vUv; varying vec4 vA; varying vec4 vB;
void main() { vUv = uv; vA = color; vB = colorB; vec4 mv = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; ${NEAR_BIAS.replace('BIAS_BY', '18.0')} }`,
  ribbonFragment = (additive) => `uniform sampler2D noise; uniform float time; varying vec2 vUv; varying vec4 vA; varying vec4 vB;
void main() {
  float across = 1.0 - abs(vUv.y * 2.0 - 1.0), n = texture2D(noise, vec2(vUv.x * 1.6 - time * 1.3, vUv.y * 0.8 + vB.a)).r;
  float a = vA.a * pow(1.0 - vUv.x, 1.3) * smoothstep(0.0, 0.35, across) * smoothstep(vUv.x * 0.9 - 0.1, vUv.x * 0.9 + 0.25, n + across * 0.5);
  if (a < 0.004) discard;
  vec3 col = mix(vB.rgb, vA.rgb, clamp(pow(across, 1.5) * (1.3 - vUv.x), 0.0, 1.0)) + vec3(1.0) * pow(across, 8.0) * (1.0 - vUv.x) * 0.35;
  ${additive ? 'gl_FragColor = vec4(col * a * 0.75, 1.0);' : 'gl_FragColor = vec4(col, min(1.0, a * 1.1));'}
}`,
  // the glow pass: a blur with a brightness threshold, and adding the result over the picture
  FULLSCREEN_VERTEX = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  BLUR_FRAGMENT = `uniform sampler2D map; uniform vec2 dir; uniform float thresh; varying vec2 vUv;
vec4 at(vec2 p) { vec4 c = texture2D(map, p); if (thresh <= 0.0) return c; float m = max(c.r, max(c.g, c.b)), k = clamp((m - thresh * 0.5) / max(0.001, thresh), 0.0, 1.0); return c * k * k * (1.0 + thresh); }
void main() { vec4 c = at(vUv) * 0.227; c += (at(vUv + dir * 1.385) + at(vUv - dir * 1.385)) * 0.316; c += (at(vUv + dir * 3.231) + at(vUv - dir * 3.231)) * 0.070; gl_FragColor = c; }`,
  ADD_FRAGMENT =
    'uniform sampler2D map; uniform float strength; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(map, vUv).rgb * strength, 1.0); }',
  // the veil comes back punch frames after a hit, fully over ease more frames
  VEIL = {
    punch: 3,
    ease: 6,
  };
/**
 * An instanced mesh filled anew each frame: begin(), write instance n of the attributes, end(). attributes: [name, size] pairs.
 */
class Batch {
  constructor(parent, geometry, attributes, max, material, renderOrder) {
    const instanced = new THREE.InstancedBufferGeometry();
    instanced.index = geometry.index;
    for (const name of ['position', 'normal', 'uv']) geometry.attributes[name] && instanced.setAttribute(name, geometry.attributes[name]);
    ((this.a = {}), (this.max = max), (this.n = 0), (this.g = instanced));
    for (const [name, size] of attributes) {
      const attribute = new THREE.InstancedBufferAttribute(new Float32Array(max * size), size);
      (attribute.setUsage(THREE.DynamicDrawUsage), instanced.setAttribute(name, attribute), (this.a[name] = attribute));
    }
    ((this.mesh = new THREE.Mesh(instanced, material)),
      (this.mesh.frustumCulled = false),
      (this.mesh.renderOrder = renderOrder),
      (this.mesh.visible = false),
      parent.add(this.mesh));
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
/** Material options of an effect: additive (light that adds up) or normal alpha blending. */
const blendOptions = (additive) => ({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.CustomBlending,
  blendSrc: additive ? THREE.OneFactor : THREE.SrcAlphaFactor,
  blendDst: additive ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor,
  toneMapped: false,
});
/** The geometries of the effect meshes, by shape name. */
function meshGeometries() {
  const arc = (() => {
      const positions = [],
        uvs = [],
        normals = [],
        indices = [];
      for (let step = 0; step <= 28; step++) {
        const along = step / 28,
          angle = (along - 0.5) * 2.5,
          width = 0.34 * Math.pow(Math.sin(along * Math.PI), 0.75) + 0.012;
        for (const side of [0, 1]) {
          const radius = 1 - width * (1 - side);
          (positions.push(Math.cos(angle) * radius, Math.sin(angle) * radius, 0), uvs.push(along, side), normals.push(0, 0, 1));
        }
        if (step < 28) {
          const base = step * 2;
          indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
        }
      }
      const geometry = new THREE.BufferGeometry();
      return (
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)),
        geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)),
        geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3)),
        geometry.setIndex(indices),
        geometry
      );
    })(),
    tube = (() => {
      const geometry = new THREE.CylinderGeometry(1, 1, 1, 18, 10, true);
      (geometry.rotateZ(-Math.PI / 2), geometry.translate(0.5, 0, 0));
      const uv = geometry.attributes.uv,
        position = geometry.attributes.position;
      for (let index = 0; index < uv.count; index++) {
        const angle = Math.atan2(position.getZ(index), position.getY(index));
        uv.setXY(index, position.getX(index), angle / (Math.PI * 2) + 0.5);
      }
      return geometry;
    })(),
    ball = new THREE.SphereGeometry(1, 24, 16),
    ring = (() => {
      const positions = [],
        uvs = [],
        normals = [],
        indices = [];
      for (let step = 0; step <= 48; step++) {
        const angle = (step / 48) * Math.PI * 2;
        for (const side of [0, 1]) {
          const radius = 0.62 + 0.38 * side;
          (positions.push(Math.cos(angle) * radius, 0, Math.sin(angle) * radius), uvs.push((step / 48) * 3, side), normals.push(0, 1, 0));
        }
        if (step < 48) {
          const base = step * 2;
          indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
        }
      }
      const geometry = new THREE.BufferGeometry();
      return (
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)),
        geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)),
        geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3)),
        geometry.setIndex(indices),
        geometry
      );
    })(),
    cone = (() => {
      const geometry = new THREE.ConeGeometry(1, 1, 18, 8, true);
      geometry.translate(0, 0.5, 0);
      const uv = geometry.attributes.uv,
        position = geometry.attributes.position;
      for (let index = 0; index < uv.count; index++) {
        const angle = Math.atan2(position.getZ(index), position.getX(index));
        uv.setXY(index, position.getY(index), angle / (Math.PI * 2) + 0.5);
      }
      return geometry;
    })(),
    disc = (() => {
      const geometry = new THREE.CircleGeometry(1, 40);
      geometry.rotateX(-Math.PI / 2);
      const uv = geometry.attributes.uv,
        position = geometry.attributes.position;
      for (let index = 0; index < uv.count; index++) {
        const radius = Math.hypot(position.getX(index), position.getZ(index)),
          angle = Math.atan2(position.getZ(index), position.getX(index));
        uv.setXY(index, (angle / (Math.PI * 2)) * 3, 0.5 + radius * 0.5);
      }
      return geometry;
    })(),
    rock = (() => {
      const geometry = new THREE.IcosahedronGeometry(1, 1),
        position = geometry.attributes.position,
        scales = new Map();
      for (let index = 0; index < position.count; index++) {
        const key = [position.getX(index), position.getY(index), position.getZ(index)].map((value) => value.toFixed(3)).join();
        let scale = scales.get(key);
        (scale == null && scales.set(key, (scale = 0.62 + 0.5 * hash3(scales.size, 3, 17))),
          position.setXYZ(index, position.getX(index) * scale, position.getY(index) * scale * 0.85, position.getZ(index) * scale));
      }
      const faceted = geometry.index ? geometry.toNonIndexed() : geometry;
      faceted.computeVertexNormals();
      const positions = faceted.attributes.position,
        uvs = new Float32Array(positions.count * 2);
      for (let index = 0; index < positions.count; index++)
        ((uvs[index * 2] = Math.atan2(positions.getZ(index), positions.getX(index)) / (Math.PI * 2) + 0.5),
          (uvs[index * 2 + 1] = positions.getY(index) * 0.5 + 0.5));
      return (faceted.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)), faceted);
    })(),
    blade = (() => {
      const positions = [],
        uvs = [],
        normals = [],
        indices = [];
      for (let step = 0; step <= 14; step++) {
        const along = step / 14,
          width = 0.5 * (along < 0.2 ? 0.55 + (0.45 * along) / 0.2 : Math.pow(1 - (along - 0.2) / 0.8, 0.8)) + 0.004;
        for (const side of [0, 1]) (positions.push(along, (side - 0.5) * 2 * width, 0), uvs.push(along, side), normals.push(0, 0, 1));
        if (step < 14) {
          const base = step * 2;
          indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
        }
      }
      const geometry = new THREE.BufferGeometry();
      return (
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)),
        geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)),
        geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3)),
        geometry.setIndex(indices),
        geometry
      );
    })(),
    strip = (() => {
      const geometry = new THREE.PlaneGeometry(1, 1, 10, 1);
      (geometry.rotateX(-Math.PI / 2), geometry.translate(0.5, 0, 0));
      const uv = geometry.attributes.uv,
        position = geometry.attributes.position;
      for (let index = 0; index < uv.count; index++) uv.setXY(index, position.getX(index), position.getZ(index) + 0.5);
      return geometry;
    })(),
    loop = (() => {
      const positions = [],
        uvs = [],
        normals = [],
        indices = [];
      for (let step = 0; step <= 56; step++) {
        const angle = (step / 56) * Math.PI * 2;
        for (const side of [0, 1])
          (positions.push(Math.cos(angle), 0, Math.sin(angle)), uvs.push((step / 56) * 3, side), normals.push(0, 1, 0));
        if (step < 56) {
          const base = step * 2;
          indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
        }
      }
      const geometry = new THREE.BufferGeometry();
      return (
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)),
        geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)),
        geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3)),
        geometry.setIndex(indices),
        geometry
      );
    })();
  return {
    arc: arc,
    tube: tube,
    ball: ball,
    ring: ring,
    cone: cone,
    disc: disc,
    rock: rock,
    blade: blade,
    strip: strip,
    loop: loop,
  };
}
// scratch vectors and fixed values
const alongVec = new THREE.Vector3(),
  toCameraVec = new THREE.Vector3(),
  sideVec = new THREE.Vector3(),
  spotPos = new THREE.Vector3(),
  NO_ROTATION = new THREE.Quaternion(),
  X_AXIS = new THREE.Vector3(1, 0, 0),
  FLAT_UP = new THREE.Vector3(0, 2, 0),
  // at most 20 additive and 10 solid trails, each of up to RIBBON_POINTS points
  MAX_RIBBONS = 20,
  MAX_SOLID_RIBBONS = 10,
  RIBBON_POINTS = 28;
/**
 * Trail ribbons: add(key, point, ...) each frame extends the trail of key; end() rebuilds the strip facing the camera, points
 * older than life frames dropped.
 */
class Ribbons {
  constructor(parent, uniforms, max, additive) {
    ((this.max = max), (this.map = new Map()));
    const geometry = (this.tg = new THREE.BufferGeometry()),
      vertices = max * RIBBON_POINTS * 2,
      indices = [];
    for (const [name, size] of [
      ['position', 3],
      ['uv', 2],
      ['color', 4],
      ['colorB', 4],
    ]) {
      const attribute = new THREE.BufferAttribute(new Float32Array(vertices * size), size);
      (attribute.setUsage(THREE.DynamicDrawUsage), geometry.setAttribute(name, attribute));
    }
    for (let ribbon = 0; ribbon < max; ribbon++)
      for (let segment = 0; segment < RIBBON_POINTS - 1; segment++) {
        const base = (ribbon * RIBBON_POINTS + segment) * 2;
        indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
      }
    (geometry.setIndex(indices),
      (this.mesh = new THREE.Mesh(
        geometry,
        new THREE.ShaderMaterial({
          vertexShader: RIBBON_VERTEX,
          fragmentShader: ribbonFragment(additive),
          uniforms: uniforms(),
          ...blendOptions(additive),
        }),
      )),
      (this.mesh.frustumCulled = false),
      (this.mesh.renderOrder = additive ? 13 : 11),
      parent.add(this.mesh));
  }
  add(key, point, width, colorA, colorB, life, frame) {
    let trail = this.map.get(key);
    if (!trail) {
      if (this.map.size >= this.max) return;
      this.map.set(
        key,
        (trail = {
          pts: [],
          w: width,
          ca: colorA,
          cb: colorB,
          life: life,
          seed: (this.map.size * 0.37) % 1,
        }),
      );
    }
    ((trail.w = width), (trail.ca = colorA), (trail.cb = colorB), (trail.life = life));
    const last = trail.pts[trail.pts.length - 1];
    (!last || Math.hypot(point.x - last.x, point.y - last.y, point.z - last.z) > 0.6) &&
      (trail.pts.push({
        x: point.x,
        y: point.y,
        z: point.z,
        f: frame,
      }),
      trail.pts.length > RIBBON_POINTS && trail.pts.shift());
  }
  end(cameraPos, frame) {
    const positions = this.tg.attributes.position.array,
      uvs = this.tg.attributes.uv.array,
      colorsA = this.tg.attributes.color.array,
      colorsB = this.tg.attributes.colorB.array;
    let count = 0;
    for (const [key, trail] of this.map) {
      for (; trail.pts.length && (frame - trail.pts[0].f > trail.life || frame < trail.pts[0].f);) trail.pts.shift();
      if (trail.pts.length < 2) {
        (!trail.pts.length || frame - trail.pts[0].f > 2) && this.map.delete(key);
        continue;
      }
      if (count >= this.max) break;
      const length = trail.pts.length,
        base = count * RIBBON_POINTS * 2;
      for (let slot = 0; slot < RIBBON_POINTS; slot++) {
        const back = Math.min(length - 1, slot),
          point = trail.pts[length - 1 - back],
          previous = trail.pts[Math.max(0, length - 2 - back)],
          next = trail.pts[Math.min(length - 1, length - back)],
          age = Math.min(1, (frame - point.f) / trail.life),
          posIndex = (base + slot * 2) * 3;
        (alongVec.set(next.x - previous.x, next.y - previous.y, next.z - previous.z),
          toCameraVec.set(cameraPos.x - point.x, cameraPos.y - point.y, cameraPos.z - point.z),
          sideVec.crossVectors(alongVec, toCameraVec));
        const size = sideVec.length();
        (size > 1e-5 ? sideVec.multiplyScalar((trail.w * (1 - age * 0.6)) / size) : sideVec.set(0, trail.w, 0),
          (positions[posIndex] = point.x + sideVec.x),
          (positions[posIndex + 1] = point.y + sideVec.y),
          (positions[posIndex + 2] = point.z + sideVec.z),
          (positions[posIndex + 3] = point.x - sideVec.x),
          (positions[posIndex + 4] = point.y - sideVec.y),
          (positions[posIndex + 5] = point.z - sideVec.z));
        const fade = slot >= length ? 1 : Math.max(age, length > 1 ? (back / (length - 1)) * 0.9 : 0),
          colorIndex = (base + slot * 2) * 4,
          uvIndex = (base + slot * 2) * 2;
        ((uvs[uvIndex] = fade), (uvs[uvIndex + 1] = 0), (uvs[uvIndex + 2] = fade), (uvs[uvIndex + 3] = 1));
        for (const corner of [0, 4])
          ((colorsA[colorIndex + corner] = trail.ca[0] / 255),
            (colorsA[colorIndex + corner + 1] = trail.ca[1] / 255),
            (colorsA[colorIndex + corner + 2] = trail.ca[2] / 255),
            (colorsA[colorIndex + corner + 3] = slot >= length ? 0 : 1),
            (colorsB[colorIndex + corner] = trail.cb[0] / 255),
            (colorsB[colorIndex + corner + 1] = trail.cb[1] / 255),
            (colorsB[colorIndex + corner + 2] = trail.cb[2] / 255),
            (colorsB[colorIndex + corner + 3] = trail.seed));
      }
      count++;
    }
    (this.tg.setDrawRange(0, count * (RIBBON_POINTS - 1) * 6), (this.mesh.visible = count > 0));
    for (const name of ['position', 'uv', 'color', 'colorB']) this.tg.attributes[name].needsUpdate = true;
  }
}
/**
 * The effect system of a 3D view. env: camera, lite (fewer effects, no glow), glow (false: no glow pass), occlude,
 * glowThresh and glowStrength.
 */
class Vfx {
  constructor(scene, renderer, env) {
    ((this.scene = scene),
      (this.renderer = renderer),
      (this.env = env),
      (this.lite = !!env.lite),
      (this.time = {
        value: 0,
      }));
    const atlas = atlasTexture(),
      noise = noiseTexture(),
      uniforms = () => ({
        atlas: {
          value: atlas,
        },
        noise: {
          value: noise,
        },
        time: this.time,
      }),
      quad = new THREE.PlaneGeometry(1, 1),
      spriteAttributes = [
        ['iPos', 3],
        ['iSizeRot', 4],
        ['iColA', 4],
        ['iColB', 4],
        ['iAxis', 3],
      ],
      spriteMax = this.lite ? 900 : 2600;
    this.sprites = [
      new Batch(
        scene,
        quad,
        spriteAttributes,
        spriteMax,
        new THREE.ShaderMaterial({
          vertexShader: SPRITE_VERTEX,
          fragmentShader: spriteFragment(false),
          uniforms: uniforms(),
          ...blendOptions(false),
        }),
        11,
      ),
      new Batch(
        scene,
        quad,
        spriteAttributes,
        spriteMax,
        new THREE.ShaderMaterial({
          vertexShader: SPRITE_VERTEX,
          fragmentShader: spriteFragment(true),
          uniforms: uniforms(),
          ...blendOptions(true),
        }),
        13,
      ),
    ];
    const meshAttributes = [
        ['iPos', 3],
        ['iScale', 3],
        ['iQuat', 4],
        ['iColA', 4],
        ['iColB', 4],
        ['iP', 4],
        ['iQ', 4],
        ['iX', 2],
      ],
      geometries = meshGeometries(),
      meshMax = this.lite ? 60 : 160;
    this.meshes = {};
    for (const shape in geometries) {
      const vertexShader = meshVertex(shape === 'loop' || shape === 'arc' ? shape : '');
      this.meshes[shape] = [
        new Batch(
          scene,
          geometries[shape],
          meshAttributes,
          meshMax,
          new THREE.ShaderMaterial({
            vertexShader: vertexShader,
            fragmentShader: meshFragment(false),
            uniforms: uniforms(),
            ...blendOptions(false),
          }),
          11,
        ),
        new Batch(
          scene,
          geometries[shape],
          meshAttributes,
          meshMax,
          new THREE.ShaderMaterial({
            vertexShader: vertexShader,
            fragmentShader: meshFragment(true),
            uniforms: uniforms(),
            ...blendOptions(true),
          }),
          13,
        ),
      ];
    }
    ((this.batches = [...this.sprites, ...Object.values(this.meshes).flat()]),
      (this.ribbons = new Ribbons(scene, uniforms, MAX_RIBBONS, true)),
      (this.ribbonsSolid = new Ribbons(scene, uniforms, this.lite ? 4 : MAX_SOLID_RIBBONS, false)),
      (this.trails = this.ribbons.map),
      (this.trailMesh = this.ribbons.mesh),
      (this.frame = 0),
      (this.lights = Array.from(
        {
          length: this.lite ? 1 : 4,
        },
        () => {
          const light = new THREE.PointLight(16777215, 0, 120, 0);
          return (scene.add(light), light);
        },
      )),
      (this.nLights = 0),
      (this.lreq = []),
      (this.kicks = []),
      (this.glowOn = !this.lite && env.glow !== false));
    for (const mesh of [this.sprites[1].mesh, ...Object.values(this.meshes).map((pair) => pair[1].mesh), this.trailMesh])
      mesh.layers.enable(1);
    if (this.glowOn) {
      const makeTarget = (depth = false) =>
        new THREE.WebGLRenderTarget(4, 4, {
          depthBuffer: depth,
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter,
        });
      ((this.rt = [makeTarget(true), makeTarget(), makeTarget()]),
        (this.occMat = new THREE.MeshBasicMaterial({
          color: 0,
        })),
        (this.fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)),
        (this.fsScene = new THREE.Scene()),
        (this.fsQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null)),
        (this.fsQuad.frustumCulled = false),
        this.fsScene.add(this.fsQuad),
        (this.blurMat = new THREE.ShaderMaterial({
          vertexShader: FULLSCREEN_VERTEX,
          fragmentShader: BLUR_FRAGMENT,
          uniforms: {
            map: {
              value: null,
            },
            dir: {
              value: new THREE.Vector2(),
            },
            thresh: {
              value: 0,
            },
          },
          depthTest: false,
          depthWrite: false,
        })),
        (this.addMat = new THREE.ShaderMaterial({
          vertexShader: FULLSCREEN_VERTEX,
          fragmentShader: ADD_FRAGMENT,
          uniforms: {
            map: {
              value: null,
            },
            strength: {
              value: 1,
            },
          },
          depthTest: false,
          depthWrite: false,
          transparent: true,
          blending: THREE.CustomBlending,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneFactor,
        })));
    }
  }
  /** Puts an object on the glow layer. */
  glowLayer(object) {
    object.layers.enable(1);
  }
  /** Starts a frame: empties the batches and the light requests. */
  begin(frame) {
    ((this.frame = frame), (this.time.value = frame / 60));
    for (const batch of this.batches) batch.begin();
    ((this.nLights = 0), (this.lreq.length = 0));
  }
  /** The fighters to keep visible: {x, y, z, r, since}, since frames since each was last hit. */
  setBodies(bodies) {
    this.bodies = bodies;
  }
  /** How much of an effect at pos (of size) stays over the fighters: 1 when it hides none, down to least. */
  veil(pos, size, additive, least = additive ? 0.6 : 0.4) {
    const bodies = this.bodies;
    if (!bodies?.length || this.veilOff) return 1;
    let veil = 1;
    for (const body of bodies) {
      const distance = Math.hypot(pos.x - body.x, pos.y - body.y, pos.z - body.z),
        reach = body.r + size * 0.35;
      if (distance >= reach) continue;
      const strength = Math.min(1, Math.max(0, (body.since - VEIL.punch) / VEIL.ease));
      strength <= 0 || (veil = Math.min(veil, 1 - (1 - least) * Math.min(1, (1 - distance / reach) * 1.6) * strength));
    }
    return veil;
  }
  /**
   * Queues a sprite: cell (CELL), additive, pos, width × height, colorA (heart) and colorB (edge), alpha, rotation, erode (how
   * much has burnt away) and axis (null: facing the camera; see SPRITE_VERTEX).
   */
  sprite(cell, additive, pos, width, height, colorA, colorB, alpha = 1, rotation = 0, erode = 0, axis = null) {
    (axis && axis.lengthSq() > 2.25) || (alpha *= this.veil(pos, Math.max(width, height), additive));
    const batch = this.sprites[additive ? 1 : 0],
      index = batch.n;
    index >= batch.max ||
      alpha <= 0.004 ||
      (batch.n++,
      batch.a.iPos.array.set([pos.x, pos.y, pos.z], index * 3),
      batch.a.iSizeRot.array.set([width, height, rotation, cell], index * 4),
      batch.a.iColA.array.set([colorA[0] / 255, colorA[1] / 255, colorA[2] / 255, Math.min(1, alpha)], index * 4),
      batch.a.iColB.array.set([colorB[0] / 255, colorB[1] / 255, colorB[2] / 255, erode], index * 4),
      axis ? batch.a.iAxis.array.set([axis.x, axis.y, axis.z], index * 3) : batch.a.iAxis.array.fill(0, index * 3, index * 3 + 3));
  }
  /**
   * Queues an effect mesh: shape (meshGeometries), additive, pos, scale (a number or [x, y, z]), quat, colorA, colorB, alpha and
   * opts: head, tail, scroll, mode, tileU, tileV, seed, hot (how white the heart goes), span and width (arc) and erode.
   */
  mesh(shape, additive, pos, scale, quat, colorA, colorB, alpha = 1, opts = {}) {
    !additive &&
      shape !== 'disc' &&
      (alpha *= this.veil(pos, 2 * (typeof scale == 'number' ? scale : Math.max(scale[0], scale[1], scale[2])), false, 0.55));
    const batch = this.meshes[shape][additive ? 1 : 0],
      index = batch.n;
    if (index >= batch.max || alpha <= 0.004) return;
    batch.n++;
    const scale3 = typeof scale == 'number' ? [scale, scale, scale] : scale,
      rotation = quat || NO_ROTATION;
    (batch.a.iPos.array.set([pos.x, pos.y, pos.z], index * 3),
      batch.a.iScale.array.set(scale3, index * 3),
      batch.a.iQuat.array.set([rotation.x, rotation.y, rotation.z, rotation.w], index * 4),
      batch.a.iColA.array.set([colorA[0] / 255, colorA[1] / 255, colorA[2] / 255, Math.min(1, alpha)], index * 4),
      batch.a.iColB.array.set([colorB[0] / 255, colorB[1] / 255, colorB[2] / 255, opts.erode ?? 0], index * 4),
      batch.a.iP.array.set([opts.head ?? 1.2, opts.tail ?? -0.3, opts.scroll ?? 0.6, opts.mode ?? 0], index * 4),
      batch.a.iQ.array.set([opts.tileU ?? 1, opts.tileV ?? 1, opts.seed ?? 0, opts.hot ?? 1], index * 4),
      batch.a.iX.array.set([opts.span ?? 0, opts.width ?? 0.34], index * 2));
  }
  /** Extends the trail of key to point (solid: normal blending instead of additive). */
  trail(key, point, width, colorA, colorB, life = 16, solid = false) {
    (solid ? this.ribbonsSolid : this.ribbons).add(key, point, width, colorA, colorB, life, this.frame);
  }
  /** Asks for a point light this frame; the strongest ones get the few lights there are. */
  light(pos, color, intensity = 1.5, reach = 110) {
    !(intensity > 0.01) ||
      this.lreq.length > 64 ||
      this.lreq.push({
        x: pos.x,
        y: pos.y,
        z: pos.z,
        c: color,
        i: intensity,
        reach: reach,
      });
  }
  /** Asks for a camera shake of strength (view3d/index.js applies it). */
  kick(strength = 0.5) {
    strength > 0.02 &&
      this.kicks.push({
        s: Math.min(1.2, strength),
        at: this.frame,
      });
  }
  /** Ends the frame: places the lights (with a soft glow on the floor under strong low ones) and uploads the batches. */
  end() {
    const requests = this.lreq.sort((a, b) => b.i - a.i);
    for (let index = 0; index < this.lights.length; index++) {
      const light = this.lights[index],
        request = requests[index];
      if (!request) {
        light.intensity = 0;
        continue;
      }
      if (
        (light.position.set(request.x, request.y, request.z),
        light.color.setRGB(request.c[0] / 255, request.c[1] / 255, request.c[2] / 255),
        (light.intensity = request.i),
        (light.distance = request.reach),
        request.i > 0.3 && request.y < 90)
      ) {
        const size = Math.min(70, request.reach * 0.42) * Math.min(1, 0.55 + request.i * 0.45);
        (spotPos.set(request.x, 0.5, request.z),
          this.sprite(
            CELL.soft,
            true,
            spotPos,
            size * 2,
            size * 2,
            request.c,
            request.c,
            0.14 * Math.min(1, request.i) * (1 - request.y / 100),
            0,
            0,
            FLAT_UP,
          ));
      }
    }
    this.nLights = Math.min(requests.length, this.lights.length);
    for (const batch of this.batches) batch.end();
    const cameraPos = this.env.camera.position;
    (this.ribbons.end(cameraPos, this.frame), this.ribbonsSolid.end(cameraPos, this.frame));
  }
  /**
   * The glow pass, after the scene is drawn: the glow layer is drawn at half size (hidden where layer 2 is in front), blurred at a
   * quarter size and added over the picture.
   */
  glow(scene, camera, width, height) {
    if (!this.glowOn) return;
    const renderer = this.renderer,
      halfW = Math.max(8, width >> 1),
      halfH = Math.max(8, height >> 1),
      quarterW = Math.max(8, width >> 2),
      quarterH = Math.max(8, height >> 2);
    (this.rt[0].width !== halfW || this.rt[0].height !== halfH) &&
      (this.rt[0].setSize(halfW, halfH), this.rt[1].setSize(quarterW, quarterH), this.rt[2].setSize(quarterW, quarterH));
    const background = scene.background,
      mask = camera.layers.mask,
      autoClear = renderer.autoClear,
      clearColor = renderer.getClearColor((this.keepColor ||= new THREE.Color())),
      clearAlpha = renderer.getClearAlpha();
    ((scene.background = null),
      camera.layers.set(1),
      renderer.setClearColor(0, 1),
      (renderer.autoClear = true),
      renderer.setRenderTarget(this.rt[0]),
      this.env.occlude !== false &&
        (camera.layers.set(2),
        (scene.overrideMaterial = this.occMat),
        renderer.render(scene, camera),
        (scene.overrideMaterial = null),
        (renderer.autoClear = false),
        camera.layers.set(1)),
      renderer.render(scene, camera),
      (renderer.autoClear = true),
      (camera.layers.mask = mask),
      (scene.background = background),
      (this.fsQuad.material = this.blurMat),
      (this.blurMat.uniforms.thresh.value = this.env.glowThresh ?? 0.22),
      (this.blurMat.uniforms.map.value = this.rt[0].texture),
      this.blurMat.uniforms.dir.value.set(1.6 / halfW, 0),
      renderer.setRenderTarget(this.rt[1]),
      renderer.render(this.fsScene, this.fsCam),
      (this.blurMat.uniforms.thresh.value = 0),
      (this.blurMat.uniforms.map.value = this.rt[1].texture),
      this.blurMat.uniforms.dir.value.set(0, 1.6 / quarterH),
      renderer.setRenderTarget(this.rt[2]),
      renderer.render(this.fsScene, this.fsCam),
      (this.blurMat.uniforms.map.value = this.rt[2].texture),
      this.blurMat.uniforms.dir.value.set(2.4 / quarterW, 0),
      renderer.setRenderTarget(this.rt[1]),
      renderer.render(this.fsScene, this.fsCam),
      (this.blurMat.uniforms.map.value = this.rt[1].texture),
      this.blurMat.uniforms.dir.value.set(0, 2.4 / quarterH),
      renderer.setRenderTarget(this.rt[2]),
      renderer.render(this.fsScene, this.fsCam),
      renderer.setRenderTarget(null),
      (renderer.autoClear = false),
      (this.fsQuad.material = this.addMat),
      (this.addMat.uniforms.map.value = this.rt[2].texture),
      (this.addMat.uniforms.strength.value = this.env.glowStrength ?? 0.5),
      renderer.render(this.fsScene, this.fsCam),
      (renderer.autoClear = autoClear),
      renderer.setClearColor(clearColor, clearAlpha));
  }
  /** Compiles the glow layer's shaders as glow() needs them: for its own target, and without the lights, which are not on that layer. */
  compileGlow(scene, camera) {
    if (!this.glowOn) return;
    const { mask } = camera.layers;
    (camera.layers.set(1), this.renderer.setRenderTarget(this.rt[0]));
    for (const object of scene.children) object.layers.isEnabled(1) && this.renderer.compile(object, camera, scene);
    (this.renderer.setRenderTarget(null), (camera.layers.mask = mask));
  }
  /** The number of queued effects. */
  count() {
    return this.batches.reduce((sum, batch) => sum + batch.n, 0) + this.ribbons.map.size + this.ribbonsSolid.map.size;
  }
  dispose() {
    for (const target of this.rt || []) target.dispose();
  }
}
export { Batch, CELL, VEIL, Vfx };
