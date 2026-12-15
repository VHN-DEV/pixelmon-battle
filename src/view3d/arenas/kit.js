// Building kit of the 3D arenas (view3d/arenas/*.js): a seeded random generator and value noise, instanced batches of boxes
// and shapes, block terrain, smooth heightmap ground, floors, a sky dome and the crowd wave. The materials of solid geometry go
// through withCut(), so the chase camera can see the fighters through walls (CUT).

import * as THREE from '/vendor/three/three.bundle.js';
/** A seeded random generator (mulberry32): next() in [0, 1), range, int (both ends included), chance and pick. */
const rngOf = (seed) => {
  let state = seed >>> 0 || 1;
  const next = () => {
    ((state |= 0), (state = (state + 1831565813) | 0));
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    return ((mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed), ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296);
  };
  return {
    next: next,
    range: (min, max) => min + (max - min) * next(),
    int: (min, max) => Math.floor(min + (max - min + 1) * next()),
    chance: (probability) => next() < probability,
    pick: (list) => list[Math.floor(next() * list.length)],
  };
};
/** Smooth value noise in [0, 1]: a 64×64 tiling lattice of random values, one every scale units, blended with smoothstep. */
function noise2(seed, scale) {
  const rng = rngOf(seed),
    size = 64,
    lattice = Float32Array.from(
      {
        length: size * size,
      },
      () => rng.next(),
    ),
    latticeAt = (col, row) => lattice[(((row % size) + size) % size) * size + (((col % size) + size) % size)],
    smoothstep = (amount) => amount * amount * (3 - 2 * amount);
  return (x, z) => {
    const gridX = x / scale,
      gridZ = z / scale,
      cellX = Math.floor(gridX),
      cellZ = Math.floor(gridZ),
      blendX = smoothstep(gridX - cellX),
      blendZ = smoothstep(gridZ - cellZ);
    return (
      (latticeAt(cellX, cellZ) * (1 - blendX) + latticeAt(cellX + 1, cellZ) * blendX) * (1 - blendZ) +
      (latticeAt(cellX, cellZ + 1) * (1 - blendX) + latticeAt(cellX + 1, cellZ + 1) * blendX) * blendZ
    );
  };
}
// the bottom of a side face is this much darker than its top: a cheap shadow where things meet the ground
const FOOT_SHADE = 0.72,
  // a unit box with a shade baked into each face (top brightest), so unlit materials still look solid
  boxGeo = (() => {
    const geometry = new THREE.BoxGeometry(1, 1, 1),
      faceShade = [0.74, 0.6, 1, 0.45, 0.84, 0.66],
      colors = new Float32Array(24 * 3),
      position = geometry.attributes.position;
    for (let face = 0; face < 6; face++)
      for (let corner = 0; corner < 4; corner++) {
        const vertex = face * 4 + corner,
          foot = face !== 2 && face !== 3 && position.getY(vertex) < 0 ? FOOT_SHADE : 1;
        colors.fill(faceShade[face] * foot, vertex * 3, vertex * 3 + 3);
      }
    return (geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3)), geometry);
  })(),
  // a rounded mound (a squashed half sphere) in the unit box's height, -0.5 to 0.5, with baked shades like boxGeo
  moundGeo = (() => {
    const geometry = new THREE.SphereGeometry(0.5, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2),
      position = geometry.attributes.position,
      normal = geometry.attributes.normal,
      colors = new Float32Array(position.count * 3);
    for (let index = 0; index < position.count; index++) {
      const radius = Math.hypot(position.getX(index), position.getZ(index)) * 2,
        height = Math.pow(Math.max(0, 1 - radius * radius), 0.6);
      position.setY(index, height - 0.5);
      const shade =
        (0.7 + 0.3 * normal.getY(index) - 0.07 * normal.getX(index)) *
        (height < 0.25 ? FOOT_SHADE + ((1 - FOOT_SHADE) * height) / 0.25 : 1);
      colors.fill(shade, index * 3, index * 3 + 3);
    }
    return (geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3)), geometry.computeVertexNormals(), geometry);
  })(),
  // scratch objects reused by every add() and done(), to avoid allocations
  tmpColor = new THREE.Color(),
  tmpMatrix = new THREE.Matrix4(),
  tmpQuat = new THREE.Quaternion(),
  tmpPos = new THREE.Vector3(),
  tmpScale = new THREE.Vector3(),
  tmpEuler = new THREE.Euler(),
  // the see-through cut, shared by every withCut() material. view3d/index.js sets cam, a and b (the fighters) and r (30 in the
  // chase camera, else 0): fragments above floor within r of the line from the camera to a fighter are discarded
  CUT = {
    cam: {
      value: new THREE.Vector3(),
    },
    a: {
      value: new THREE.Vector3(),
    },
    b: {
      value: new THREE.Vector3(),
    },
    r: {
      value: 0,
    },
    floor: {
      value: 6,
    },
    on: false,
    mats: new Set(),
  };
/** Switches the cut on or off; the materials recompile, as the cut is in their shaders only while it is on. */
function setCut(on) {
  if (on !== CUT.on) {
    CUT.on = on;
    for (const material of CUT.mats) material.needsUpdate = true;
  }
}
/** Registers a material for the see-through cut (see CUT) and returns it. */
function withCut(material) {
  return (
    CUT.mats.add(material),
    (material.onBeforeCompile = (shader) => {
      CUT.on &&
        (Object.assign(shader.uniforms, {
          cutCam: CUT.cam,
          cutA: CUT.a,
          cutB: CUT.b,
          cutR: CUT.r,
          cutFloor: CUT.floor,
        }),
        (shader.vertexShader =
          `varying vec3 vCutW;
` +
          shader.vertexShader.replace(
            '#include <project_vertex>',
            `#include <project_vertex>
      vec4 cutW = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        cutW = instanceMatrix * cutW;
      #endif
      vCutW = (modelMatrix * cutW).xyz;`,
          )),
        (shader.fragmentShader =
          `varying vec3 vCutW; uniform vec3 cutCam, cutA, cutB; uniform float cutR, cutFloor;
      float cutIn(vec3 t) { vec3 d = t - cutCam; float L = length(d); if (L < 1.0) return 0.0; d /= L; float k = dot(vCutW - cutCam, d);
        if (k < 0.0 || k > L - cutR * 0.6) return 0.0; return step(length(vCutW - cutCam - d * k), cutR); }
      ` +
          shader.fragmentShader.replace(
            'void main() {',
            `void main() {
      if (cutR > 0.0 && vCutW.y > cutFloor && max(cutIn(cutA), cutIn(cutB)) > 0.5) discard;`,
          )));
    }),
    (material.customProgramCacheKey = () => (CUT.on ? 'cut1' : 'cut0')),
    material
  );
}
// the arena centre: done() sorts instances nearest first (less overdraw) and splits big batches into 8 sectors around it
let centre = [0, 0];
/** Sets the arena centre (see centre); view3d/index.js calls it before building an arena. */
const setCentre = (x, z) => {
    centre = [x, z];
  },
  // stands in for the geometry of a batch whose boxes moved into sector meshes
  emptyGeo = (() => {
    const geometry = new THREE.BufferGeometry();
    return (geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(0), 3)), geometry);
  })();
/**
 * A batch of coloured boxes drawn as one InstancedMesh: add() them, then done(). opts: geo (another geometry), fog (false: no
 * fog), material (more material options), sectors (true: from 1200 boxes, 8 meshes the camera can leave out of view).
 */
class Blocks {
  constructor(parent, max, opts = {}) {
    ((this.mesh = new THREE.InstancedMesh(
      opts.geo || boxGeo,
      withCut(
        new THREE.MeshBasicMaterial({
          vertexColors: true,
          fog: opts.fog !== false,
          toneMapped: false,
          ...(opts.material || {}),
        }),
      ),
      max,
    )),
      (this.mesh.count = 0),
      (this.mesh.frustumCulled = false),
      (this.max = max),
      (this.dropped = 0),
      (this.opts = opts),
      parent.add(this.mesh));
  }
  /** Adds a box standing on (x, y, z): its index, or -1 when the batch is full. */
  add(x, y, z, width, height, depth, color, rotY = 0, rotX = 0, rotZ = 0) {
    const index = this.mesh.count;
    return index >= this.max
      ? (this.dropped++, -1)
      : (tmpPos.set(x, y + height / 2, z),
        tmpScale.set(width, height, depth),
        tmpQuat.setFromEuler(tmpEuler.set(rotX, rotY, rotZ)),
        this.mesh.setMatrixAt(index, tmpMatrix.compose(tmpPos, tmpQuat, tmpScale)),
        this.mesh.setColorAt(index, tmpColor.set(color)),
        (this.mesh.count = index + 1),
        index);
  }
  /** Uploads the batch, nearest to the centre first; a later call only uploads the changes. */
  done() {
    const mesh = this.mesh,
      count = mesh.count;
    if (
      (this.dropped && console.warn(`[3d] a box batch is full: ${this.dropped} boxes past its ${this.max} not drawn`),
      this.isDone || !count)
    )
      return (
        (this.isDone = true),
        (mesh.instanceMatrix.needsUpdate = true),
        mesh.instanceColor && (mesh.instanceColor.needsUpdate = true),
        this
      );
    this.isDone = true;
    const matrices = mesh.instanceMatrix.array,
      colors = mesh.instanceColor?.array,
      [centreX, centreZ] = centre,
      order = Array.from(
        {
          length: count,
        },
        (unused, index) => index,
      ),
      distance = order.map((index) => Math.hypot(matrices[index * 16 + 12] - centreX, matrices[index * 16 + 14] - centreZ));
    order.sort((a, b) => distance[a] - distance[b]);
    const pack = (indices) => {
      const packedMatrices = new Float32Array(indices.length * 16),
        packedColors = colors ? new Float32Array(indices.length * 3) : null;
      return (
        indices.forEach((from, to) => {
          (packedMatrices.set(matrices.subarray(from * 16, from * 16 + 16), to * 16),
            packedColors && packedColors.set(colors.subarray(from * 3, from * 3 + 3), to * 3));
        }),
        [packedMatrices, packedColors]
      );
    };
    if (count >= 1200 && this.opts.sectors === true) {
      const sectors = Array.from(
        {
          length: 8,
        },
        () => [],
      );
      for (const index of order) {
        const angle = Math.atan2(matrices[index * 16 + 14] - centreZ, matrices[index * 16 + 12] - centreX);
        sectors[Math.min(7, Math.floor((angle + Math.PI) / (Math.PI / 4)))].push(index);
      }
      for (const sector of sectors) {
        if (!sector.length) continue;
        const [sectorMatrices, sectorColors] = pack(sector),
          sectorMesh = new THREE.InstancedMesh(mesh.geometry, mesh.material, sector.length);
        ((sectorMesh.instanceMatrix = new THREE.InstancedBufferAttribute(sectorMatrices, 16)),
          sectorColors && (sectorMesh.instanceColor = new THREE.InstancedBufferAttribute(sectorColors, 3)),
          sectorMesh.computeBoundingSphere(),
          (sectorMesh.frustumCulled = true),
          mesh.add(sectorMesh));
      }
      ((mesh.geometry = emptyGeo),
        (mesh.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(16), 16)),
        (mesh.instanceColor = null),
        (mesh.count = 0),
        (this.sectors = mesh.children));
    } else {
      const [sortedMatrices, sortedColors] = pack(order);
      ((mesh.instanceMatrix = new THREE.InstancedBufferAttribute(sortedMatrices, 16)),
        sortedColors && (mesh.instanceColor = new THREE.InstancedBufferAttribute(sortedColors, 3)));
    }
    return this;
  }
}
/**
 * Block terrain: columns on a square grid (the add() of Blocks), merged by done() into one mesh per sector (one mesh without
 * opts.sectors), with no side face where the neighbouring column covers it. Cheaper than Blocks when most columns touch.
 */
class Terrain {
  constructor(scene, opts = {}) {
    ((this.scene = scene), (this.opts = opts), (this.cells = new Map()), (this.cell = 0));
  }
  add(x, base, z, width, height, depth, color) {
    this.cell = width;
    const key = Math.round(x / width) + ',' + Math.round(z / width);
    return (
      this.cells.set(key, {
        x: x,
        z: z,
        base: base,
        top: base + height,
        h: height,
        col: new THREE.Color().set(color),
      }),
      0
    );
  }
  done() {
    const size = this.cell,
      half = size / 2,
      [centreX, centreZ] = centre,
      cellAt = (col, row) => this.cells.get(col + ',' + row),
      cells = [...this.cells.values()]
        .map((cell) => ({
          ...cell,
          i: Math.round(cell.x / size),
          j: Math.round(cell.z / size),
          dd: Math.hypot(cell.x - centreX, cell.z - centreZ),
        }))
        .sort((a, b) => a.dd - b.dd),
      sectors = Array.from(
        {
          length: 8,
        },
        () => ({
          p: [],
          col: [],
        }),
      ),
      edgeA = new THREE.Vector3(),
      edgeB = new THREE.Vector3(),
      normal = new THREE.Vector3(),
      pushQuad = (sector, corners, colors, facing) => {
        (edgeA.subVectors(corners[1], corners[0]), edgeB.subVectors(corners[2], corners[0]), normal.crossVectors(edgeA, edgeB));
        const order = normal.dot(facing) >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
        for (const corner of order)
          (sector.p.push(corners[corner].x, corners[corner].y, corners[corner].z),
            sector.col.push(colors[corner].r, colors[corner].g, colors[corner].b));
      },
      vec = (x, y, z) => new THREE.Vector3(x, y, z),
      sideShade = (cell, y, shade) => shade * (FOOT_SHADE + (1 - FOOT_SHADE) * Math.min(1, Math.max(0, (y - cell.base) / (cell.h || 1)))),
      tint = (cell, shade) => new THREE.Color(cell.col.r * shade, cell.col.g * shade, cell.col.b * shade),
      SIDES = [
        [1, 0, 0.74, vec(1, 0, 0)],
        [-1, 0, 0.6, vec(-1, 0, 0)],
        [0, 1, 0.84, vec(0, 0, 1)],
        [0, -1, 0.66, vec(0, 0, -1)],
      ];
    for (const cell of cells) {
      const sector =
          sectors[
            this.opts.sectors ? Math.min(7, Math.floor((Math.atan2(cell.z - centreZ, cell.x - centreX) + Math.PI) / (Math.PI / 4))) : 0
          ],
        x0 = cell.x - half,
        x1 = cell.x + half,
        z0 = cell.z - half,
        z1 = cell.z + half,
        top = cell.top,
        lidColor = tint(cell, 1);
      pushQuad(
        sector,
        [vec(x0, top, z0), vec(x1, top, z0), vec(x1, top, z1), vec(x0, top, z1)],
        [lidColor, lidColor, lidColor, lidColor],
        vec(0, 1, 0),
      );
      for (const [dx, dz, shade, facing] of SIDES) {
        const neighbour = cellAt(cell.i + dx, cell.j + dz),
          bottom = Math.max(cell.base, neighbour ? neighbour.top : -1 / 0);
        if (bottom >= top) continue;
        const lowerColor = tint(cell, sideShade(cell, bottom, shade)),
          upperColor = tint(cell, shade),
          quad = dx
            ? [
                vec(dx > 0 ? x1 : x0, bottom, z0),
                vec(dx > 0 ? x1 : x0, bottom, z1),
                vec(dx > 0 ? x1 : x0, top, z1),
                vec(dx > 0 ? x1 : x0, top, z0),
              ]
            : [
                vec(x0, bottom, dz > 0 ? z1 : z0),
                vec(x1, bottom, dz > 0 ? z1 : z0),
                vec(x1, top, dz > 0 ? z1 : z0),
                vec(x0, top, dz > 0 ? z1 : z0),
              ];
        pushQuad(sector, quad, [lowerColor, lowerColor, upperColor, upperColor], facing);
      }
    }
    this.meshes = [];
    for (const sector of sectors) {
      if (!sector.p.length) continue;
      const geometry = new THREE.BufferGeometry();
      (geometry.setAttribute('position', new THREE.Float32BufferAttribute(sector.p, 3)),
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(sector.col, 3)),
        geometry.computeBoundingSphere());
      const mesh = new THREE.Mesh(
        geometry,
        withCut(
          new THREE.MeshBasicMaterial({
            vertexColors: true,
            fog: this.opts.fog !== false,
            toneMapped: false,
          }),
        ),
      );
      (this.scene.add(mesh), this.meshes.push(mesh));
    }
    return ((this.cells = null), this);
  }
}
/** An integer hash of three numbers, in [0, 1). */
const hash3 = (a, b, c) => {
    let hash = Math.imul((a * 73856093) ^ (b * 19349663) ^ (c * 83492791), 2654435761);
    return ((hash ^= hash >>> 15), (hash = Math.imul(hash, 2246822507)), (hash ^= hash >>> 13), (hash >>> 0) / 4294967296);
  },
  // moves a geometry up or down so that its lowest point is at y = 0
  liftToGround = (geometry) => (geometry.computeBoundingBox(), geometry.translate(0, -geometry.boundingBox.min.y, 0), geometry),
  // scales each vertex position by a random factor within ±amount/2; vertices at the same place get the same factor, so the
  // surface stays closed
  jitter = (geometry, amount, seed) => {
    const position = geometry.attributes.position,
      offsets = new Map();
    for (let index = 0; index < position.count; index++) {
      const key = `${position.getX(index).toFixed(3)},${position.getY(index).toFixed(3)},${position.getZ(index).toFixed(3)}`;
      let offset = offsets.get(key);
      (offset ||
        ((offset = [hash3(index, seed, 1) - 0.5, hash3(index, seed, 2) - 0.5, hash3(index, seed, 3) - 0.5]), offsets.set(key, offset)),
        position.setXYZ(
          index,
          position.getX(index) * (1 + offset[0] * amount),
          position.getY(index) * (1 + offset[1] * amount),
          position.getZ(index) * (1 + offset[2] * amount),
        ));
    }
    return geometry;
  };
/** A unit box with rounded edges and corners (radius), standing on y = 0. */
function roundedBox(radius = 0.12, segments = 2) {
  const geometry = new THREE.BoxGeometry(1, 1, 1, segments * 2 + 1, segments * 2 + 1, segments * 2 + 1),
    position = geometry.attributes.position,
    inner = 0.5 - radius,
    point = new THREE.Vector3(),
    core = new THREE.Vector3();
  for (let index = 0; index < position.count; index++)
    (point.fromBufferAttribute(position, index),
      core.set(
        Math.max(-inner, Math.min(inner, point.x)),
        Math.max(-inner, Math.min(inner, point.y)),
        Math.max(-inner, Math.min(inner, point.z)),
      ),
      point.sub(core),
      point.lengthSq() > 1e-9 && point.setLength(radius),
      position.setXYZ(index, core.x + point.x, core.y + point.y, core.z + point.z));
  return (geometry.computeVertexNormals(), liftToGround(geometry));
}
/** A unit gable roof: a prism with its ridge along x, standing on y = 0. */
function gableGeo() {
  const geometry = new THREE.BufferGeometry(),
    corners = [
      [-0.5, 0, -0.5],
      [0.5, 0, -0.5],
      [0.5, 1, 0],
      [-0.5, 1, 0],
      [-0.5, 0, 0.5],
      [0.5, 0, 0.5],
    ],
    faces = [
      [0, 1, 2],
      [0, 2, 3],
      [5, 4, 3],
      [5, 3, 2],
      [1, 5, 2],
      [4, 0, 3],
      [0, 4, 5],
      [0, 5, 1],
    ],
    positions = [];
  for (const face of faces) for (const corner of face) positions.push(...corners[corner]);
  return (geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)), geometry.computeVertexNormals(), geometry);
}
/** A unit column with flutes grooves around it, standing on y = 0. */
function fluteGeo(flutes = 16) {
  const geometry = new THREE.CylinderGeometry(0.5, 0.5, 1, flutes * 2, 1, false),
    position = geometry.attributes.position;
  for (let index = 0; index < position.count; index++) {
    const x = position.getX(index),
      z = position.getZ(index);
    if (Math.hypot(x, z) < 0.45) continue;
    const angle = Math.atan2(z, x),
      scale = 1 - 0.07 * (0.5 + 0.5 * Math.cos(angle * flutes));
    (position.setX(index, x * scale), position.setZ(index, z * scale));
  }
  return (geometry.computeVertexNormals(), liftToGround(geometry));
}
// greyscale textures made in code (grain, stone, leaf, grass and the soft round shadow), made once; colours tint them
const textureCache = {};
/** The texture of a kind (another kind gives plain white). */
function texture(kind) {
  if (textureCache[kind]) return textureCache[kind];
  const size = kind === 'shadow' ? 64 : 128,
    canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d'),
    image = ctx.createImageData(size, size),
    pixels = image.data,
    noise = (x, y, period, seed) => {
      const gridX = x / period,
        gridY = y / period,
        cellX = Math.floor(gridX),
        cellY = Math.floor(gridY),
        fracX = gridX - cellX,
        fracY = gridY - cellY,
        cells = size / period,
        latticeAt = (col, row) => hash3(((col % cells) + cells) % cells, ((row % cells) + cells) % cells, seed),
        c00 = latticeAt(cellX, cellY),
        c10 = latticeAt(cellX + 1, cellY),
        c01 = latticeAt(cellX, cellY + 1),
        c11 = latticeAt(cellX + 1, cellY + 1),
        blendX = fracX * fracX * (3 - 2 * fracX),
        blendY = fracY * fracY * (3 - 2 * fracY);
      return (c00 * (1 - blendX) + c10 * blendX) * (1 - blendY) + (c01 * (1 - blendX) + c11 * blendX) * blendY;
    };
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const offset = (y * size + x) * 4;
      let grey = 1,
        alpha = 255;
      if (kind === 'grain') grey = 0.8 + 0.12 * noise(x, y, 32, 1) + 0.08 * noise(x, y, 8, 2) + 0.05 * (hash3(x, y, 3) - 0.5);
      else if (kind === 'stone')
        grey = 0.78 + 0.22 * (noise(x, y, 32, 4) * 0.6 + noise(x, y, 8, 5) * 0.4) - (Math.abs(noise(x, y, 16, 6) - 0.5) < 0.025 ? 0.18 : 0);
      else if (kind === 'leaf') {
        const blotch = noise(x, y, 16, 7),
          speck = hash3(x >> 2, y >> 2, 8);
        grey = 0.72 + 0.22 * blotch + (speck > 0.82 ? 0.14 : speck < 0.1 ? -0.12 : 0);
      } else if (kind === 'grass') {
        const blotch = noise(x, y, 64, 9) * 0.5 + noise(x, y, 16, 10) * 0.5,
          speck = hash3(x, y >> 1, 11);
        grey = 0.8 + 0.16 * blotch + (speck > 0.93 ? 0.12 : speck < 0.05 ? -0.1 : 0);
      } else if (kind === 'shadow') {
        const distance = Math.hypot(x - size / 2 + 0.5, y - size / 2 + 0.5) / (size / 2);
        ((grey = 0), (alpha = Math.round(255 * Math.max(0, 1 - distance) ** 1.6)));
      }
      const level = Math.round(Math.max(0, Math.min(1, grey)) * 255);
      ((pixels[offset] = pixels[offset + 1] = pixels[offset + 2] = level), (pixels[offset + 3] = alpha));
    }
  ctx.putImageData(image, 0, 0);
  const canvasTexture = new THREE.CanvasTexture(canvas);
  return (
    (canvasTexture.wrapS = canvasTexture.wrapT = kind === 'shadow' ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping),
    (canvasTexture.colorSpace = THREE.SRGBColorSpace),
    (canvasTexture.anisotropy = 4),
    (textureCache[kind] = canvasTexture)
  );
}
// the texture of each shape kind (none: untextured)
const SHAPE_TEXTURE = {
    box: 'stone',
    slab: 'grain',
    cyl: 'grain',
    taper: 'grain',
    cone: 'leaf',
    pyramid: 'grain',
    blob: 'leaf',
    rock: 'stone',
    crag: 'stone',
    flute: 'stone',
    gable: 'grain',
    dome: 'stone',
    bush: 'leaf',
  },
  // the geometry of each shape kind, standing on y = 0 (the torus aside); shapeGeometry() makes each once
  SHAPE_GEOMETRY = {
    box: () => roundedBox(0.1, 2),
    slab: () => roundedBox(0.05, 1),
    cyl: () => liftToGround(new THREE.CylinderGeometry(0.5, 0.5, 1, 12)),
    taper: () => liftToGround(new THREE.CylinderGeometry(0.36, 0.5, 1, 10)),
    cone: () => liftToGround(new THREE.ConeGeometry(0.5, 1, 12)),
    pyramid: () => liftToGround(new THREE.ConeGeometry(0.71, 1, 4).rotateY(Math.PI / 4)),
    blob: () => {
      const geometry = jitter(new THREE.IcosahedronGeometry(0.5, 1), 0.2, 7);
      return (geometry.computeVertexNormals(), liftToGround(geometry));
    },
    bush: () => {
      const geometry = jitter(new THREE.IcosahedronGeometry(0.5, 1), 0.28, 17);
      return (geometry.computeVertexNormals(), liftToGround(geometry));
    },
    shadow: () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    dome: () => liftToGround(new THREE.SphereGeometry(0.5, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 2, 1)),
    rock: () => {
      const geometry = jitter(new THREE.DodecahedronGeometry(0.5, 1), 0.3, 11).toNonIndexed();
      return (geometry.computeVertexNormals(), liftToGround(geometry));
    },
    crag: () => {
      const geometry = jitter(new THREE.ConeGeometry(0.5, 1, 9, 5), 0.22, 13).toNonIndexed();
      return (geometry.computeVertexNormals(), liftToGround(geometry));
    },
    gem: () => {
      const body = new THREE.CylinderGeometry(0.5, 0.5, 0.75, 6).translate(0, 0.375, 0),
        tip = new THREE.ConeGeometry(0.5, 0.25, 6).translate(0, 0.875, 0),
        merged = mergeGeometries(body, tip);
      return (merged.computeVertexNormals(), merged);
    },
    flute: () => fluteGeo(16),
    gable: () => gableGeo(),
    ball: () => liftToGround(new THREE.SphereGeometry(0.5, 12, 8)),
    bud: () => liftToGround(new THREE.IcosahedronGeometry(0.5, 0)),
    torus: () => new THREE.TorusGeometry(0.5, 0.07, 8, 40),
  };
/** Two geometries as one, positions only (normals are computed after). */
function mergeGeometries(first, second) {
  ((first = first.toNonIndexed()), (second = second.toNonIndexed()));
  const merged = new THREE.BufferGeometry(),
    firstPositions = first.attributes.position.array,
    secondPositions = second.attributes.position.array,
    positions = new Float32Array(firstPositions.length + secondPositions.length);
  return (
    positions.set(firstPositions),
    positions.set(secondPositions, firstPositions.length),
    merged.setAttribute('position', new THREE.BufferAttribute(positions, 3)),
    merged
  );
}
const geometryCache = new Map(),
  shapeGeometry = (kind) => (geometryCache.has(kind) || geometryCache.set(kind, SHAPE_GEOMETRY[kind]()), geometryCache.get(kind));
/**
 * Shapes (SHAPE_GEOMETRY: rocks, trees, roofs, gems and more) in one InstancedMesh per kind, textured unless opts.glow (then
 * unlit). shadow() adds a soft round shadow on the ground.
 */
class Shapes {
  constructor(scene, opts = {}) {
    ((this.scene = scene), (this.opts = opts), (this.list = new Map()));
  }
  shadow(x, y, z, radiusX, radiusZ = radiusX) {
    return this.add('shadow', x, y + 0.25, z, radiusX * 2, 1, radiusZ * 2, 0);
  }
  add(kind, x, y, z, width, height, depth, color, rotY = 0, rotX = 0, rotZ = 0) {
    let items = this.list.get(kind);
    return (items || this.list.set(kind, (items = [])), items.push([x, y, z, width, height, depth, color, rotY, rotX, rotZ]), this);
  }
  done() {
    const [centreX, centreZ] = centre;
    for (const [kind, items] of this.list) {
      items.sort((a, b) => Math.hypot(a[0] - centreX, a[2] - centreZ) - Math.hypot(b[0] - centreX, b[2] - centreZ));
      const glow = this.opts.glow,
        textureKind = SHAPE_TEXTURE[kind],
        map = !glow && textureKind ? texture(textureKind) : null,
        material =
          kind === 'shadow'
            ? new THREE.MeshBasicMaterial({
                map: texture('shadow'),
                color: 0,
                transparent: true,
                opacity: 0.42,
                depthWrite: false,
                fog: this.opts.fog !== false,
                polygonOffset: true,
                polygonOffsetFactor: -2,
              })
            : withCut(
                glow
                  ? new THREE.MeshBasicMaterial({
                      fog: this.opts.fog !== false,
                      toneMapped: false,
                    })
                  : new THREE.MeshLambertMaterial({
                      map: map,
                      fog: this.opts.fog !== false,
                      flatShading: kind === 'rock' || kind === 'crag' || kind === 'gem',
                    }),
              ),
        mesh = new THREE.InstancedMesh(shapeGeometry(kind), material, items.length);
      ((mesh.frustumCulled = false),
        items.forEach((item, index) => {
          (tmpPos.set(item[0], item[1], item[2]),
            tmpScale.set(item[3], item[4], item[5]),
            tmpQuat.setFromEuler(tmpEuler.set(item[8], item[7], item[9])),
            mesh.setMatrixAt(index, tmpMatrix.compose(tmpPos, tmpQuat, tmpScale)),
            kind !== 'shadow' && mesh.setColorAt(index, tmpColor.set(item[6])));
        }),
        kind === 'shadow' && (mesh.renderOrder = 1),
        (mesh.instanceMatrix.needsUpdate = true),
        mesh.instanceColor && (mesh.instanceColor.needsUpdate = true),
        this.scene.add(mesh));
    }
    return ((this.list = null), this);
  }
}
/**
 * Smooth ground from heightAt(x, z): a grid of cell-sized squares over x0..x1, z0..z1, each height averaged over a cell. Colours
 * blend from low to high (at height full), steep slopes turn to rock and bump roughens the ground above height 2. Heights of 0
 * or less sink to -0.6, and squares all under 0 are left out. The mesh gets surfaceAt(x, z): the height of the drawn surface.
 */
function smoothGround(
  scene,
  {
    heightAt: heightAt,
    x0: x0,
    x1: x1,
    z0: z0,
    z1: z1,
    cell: cell,
    low: low,
    high: high,
    full = 160,
    rock = null,
    fog = true,
    tex = 'grass',
    bump = 0,
    flat = false,
  },
) {
  const cols = Math.ceil((x1 - x0) / cell) + 1,
    rows = Math.ceil((z1 - z0) / cell) + 1,
    positions = new Float32Array(cols * rows * 3),
    colors = new Float32Array(cols * rows * 3),
    indices = [],
    averageHeight = (x, z) =>
      (heightAt(x - cell / 2, z - cell / 2) +
        heightAt(x + cell / 2, z - cell / 2) +
        heightAt(x - cell / 2, z + cell / 2) +
        heightAt(x + cell / 2, z + cell / 2)) /
      4,
    lowColor = new THREE.Color().set(low),
    highColor = new THREE.Color().set(high),
    rockColor = rock != null ? new THREE.Color().set(rock) : null,
    color = new THREE.Color();
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      const x = x0 + col * cell,
        z = z0 + row * cell,
        height = averageHeight(x, z),
        offset = (row * cols + col) * 3,
        lightJitter = hash3(col, row, 5) * 0.08 - 0.04,
        lift = height > 2 && bump ? (hash3(col, row, 9) - 0.5) * bump * Math.min(1, height / 40) : 0;
      ((positions[offset] = x),
        (positions[offset + 1] = height > 0 ? height + lift : -0.6),
        (positions[offset + 2] = z),
        color.copy(lowColor).lerp(highColor, Math.min(1, Math.max(0, height / full))),
        color.offsetHSL(0, 0, lightJitter + (hash3(col >> 2, row >> 2, 12) - 0.5) * 0.06),
        (colors[offset] = color.r),
        (colors[offset + 1] = color.g),
        (colors[offset + 2] = color.b));
    }
  for (let row = 0; row < rows - 1; row++)
    for (let col = 0; col < cols - 1; col++) {
      const topLeft = row * cols + col,
        topRight = topLeft + 1,
        bottomLeft = topLeft + cols,
        bottomRight = bottomLeft + 1;
      (positions[topLeft * 3 + 1] < 0 &&
        positions[topRight * 3 + 1] < 0 &&
        positions[bottomLeft * 3 + 1] < 0 &&
        positions[bottomRight * 3 + 1] < 0) ||
        indices.push(topLeft, bottomLeft, topRight, topRight, bottomLeft, bottomRight);
    }
  const geometry = new THREE.BufferGeometry();
  if (
    (geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3)),
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3)),
    geometry.setIndex(indices),
    geometry.computeVertexNormals(),
    rockColor)
  ) {
    const normals = geometry.attributes.normal,
      vertexColors = geometry.attributes.color;
    for (let index = 0; index < normals.count; index++) {
      const steepness = 1 - normals.getY(index);
      steepness > 0.25 &&
        (color
          .setRGB(vertexColors.getX(index), vertexColors.getY(index), vertexColors.getZ(index))
          .lerp(rockColor, Math.min(1, (steepness - 0.25) * 2.5)),
        vertexColors.setXYZ(index, color.r, color.g, color.b));
    }
  }
  const uvs = new Float32Array((positions.length / 3) * 2);
  for (let index = 0; index < positions.length / 3; index++)
    ((uvs[index * 2] = positions[index * 3] / 48), (uvs[index * 2 + 1] = positions[index * 3 + 2] / 48));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  const mesh = new THREE.Mesh(
    geometry,
    withCut(
      new THREE.MeshLambertMaterial({
        vertexColors: true,
        map: texture(tex),
        fog: fog,
        flatShading: flat,
      }),
    ),
  );
  return (
    scene.add(mesh),
    (mesh.surfaceAt = (x, z) => {
      const gridX = (x - x0) / cell,
        gridZ = (z - z0) / cell,
        col = Math.floor(gridX),
        row = Math.floor(gridZ);
      if (col < 0 || row < 0 || col >= cols - 1 || row >= rows - 1) return heightAt(x, z);
      const fracX = gridX - col,
        fracZ = gridZ - row,
        heightOf = (atCol, atRow) => positions[(atRow * cols + atCol) * 3 + 1],
        height =
          fracX + fracZ <= 1
            ? heightOf(col, row) +
              fracX * (heightOf(col + 1, row) - heightOf(col, row)) +
              fracZ * (heightOf(col, row + 1) - heightOf(col, row))
            : heightOf(col + 1, row + 1) +
              (1 - fracX) * (heightOf(col, row + 1) - heightOf(col + 1, row + 1)) +
              (1 - fracZ) * (heightOf(col + 1, row) - heightOf(col + 1, row + 1));
      return Math.max(0, height);
    }),
    mesh
  );
}
/** A flat textured floor over x0..x1, z0..z1 at height y, the texture repeated every tile units. */
function floorPlane(scene, x0, z0, x1, z1, y, color, tex = 'stone', tile = 40) {
  const geometry = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
  geometry.rotateX(-Math.PI / 2);
  const map = texture(tex).clone();
  ((map.needsUpdate = true), map.repeat.set((x1 - x0) / tile, (z1 - z0) / tile));
  const mesh = new THREE.Mesh(
    geometry,
    withCut(
      new THREE.MeshLambertMaterial({
        color: color,
        map: map,
      }),
    ),
  );
  return (mesh.position.set((x0 + x1) / 2, y, (z0 + z1) / 2), scene.add(mesh), mesh);
}
/** A large flat unlit ground under everything (size × size, the texture repeated every 56 units). */
function ground(scene, color, y = -0.5, size = 12e3, tex = 'grain') {
  const geometry = new THREE.PlaneGeometry(size, size);
  geometry.rotateX(-Math.PI / 2);
  let map = null;
  tex && ((map = texture(tex).clone()), (map.needsUpdate = true), map.repeat.set(size / 56, size / 56));
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({
      color: color,
      map: map,
      toneMapped: false,
    }),
  );
  return ((mesh.position.y = y), scene.add(mesh), mesh);
}
/** A sky sphere with a gradient from the horizon colour to the top colour; follow(camera) keeps it around the camera. */
function skyDome(scene, top, horizon) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(5200, 24, 12),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      toneMapped: false,
      uniforms: {
        top: {
          value: new THREE.Color(top),
        },
        horizon: {
          value: new THREE.Color(horizon),
        },
      },
      vertexShader:
        'varying vec3 d; void main() { d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader:
        'uniform vec3 top; uniform vec3 horizon; varying vec3 d; void main() { float k = pow(clamp(d.y * 1.6, 0.0, 1.0), 0.55); gl_FragColor = vec4(mix(horizon, top, k), 1.0); }',
    }),
  );
  return (
    (mesh.renderOrder = -10),
    (mesh.frustumCulled = false),
    scene.add(mesh),
    {
      mesh: mesh,
      follow(camera) {
        mesh.position.copy(camera.position);
      },
    }
  );
}
/** How far (x, z) is outside the rectangle from (0, 0) to (width, depth): 0 inside. */
const outside = (width, depth, x, z) => Math.hypot(Math.max(-x, x - width, 0), Math.max(-z, z - depth, 0)),
  // a colour between from and to (amount 0 to 1), as a number
  mix = (from, to, amount) => tmpColor.set(from).lerp(new THREE.Color(to), amount).getHex();
/**
 * A stadium wave through instanced crowd meshes: the people lift and brighten as the wave goes around the centre. tick(frame)
 * runs it: from frame 300, one lap of 260 frames every 900 frames.
 */
function crowdWave(meshes, centreX, centreZ) {
  const uniforms = {
    uWave: {
      value: -9,
    },
    uC: {
      value: new THREE.Vector2(centreX, centreZ),
    },
  };
  for (const mesh of meshes)
    ((mesh.material.onBeforeCompile = (shader) => {
      (Object.assign(shader.uniforms, uniforms),
        (shader.vertexShader =
          `uniform float uWave; uniform vec2 uC; varying float vLift;
` +
          shader.vertexShader.replace(
            '#include <project_vertex>',
            `
        vec4 mvPosition = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
          float ang = atan(instanceMatrix[3].z - uC.y, instanceMatrix[3].x - uC.x), dw = mod(ang - uWave + 9.42478, 6.28319) - 3.14159;
          vLift = exp(-dw * dw * 5.0) * step(-8.0, uWave);
          mvPosition.y += vLift * 8.0;
        #else
          vLift = 0.0;
        #endif
        mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;`,
          )),
        (shader.fragmentShader =
          `varying float vLift;
` +
          shader.fragmentShader.replace(
            '#include <color_fragment>',
            `#include <color_fragment>
diffuseColor.rgb *= 1.0 + vLift * 0.55;`,
          )));
    }),
      (mesh.material.customProgramCacheKey = () => 'crowdWave'));
  return {
    tick(time) {
      const elapsed = time - 300;
      if (elapsed < 0) {
        uniforms.uWave.value = -9;
        return;
      }
      const phase = elapsed % 900;
      uniforms.uWave.value = phase < 260 ? -3.14159 + (6.6 * phase) / 260 : -9;
    },
  };
}
export {
  Blocks,
  CUT,
  Shapes,
  Terrain,
  crowdWave,
  floorPlane,
  ground,
  mix,
  moundGeo,
  noise2,
  outside,
  rngOf,
  setCentre,
  setCut,
  skyDome,
  smoothGround,
};
