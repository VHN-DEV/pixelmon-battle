import * as THREE from '/vendor/three/three.bundle.js';
// Trainers in the 3D view. A trainer's sheet has 12 frames of 32 px: right, left, front and back, 3 poses each. In the default
// look (TRAINER_LOOK.mode 'sprite') the sheet is drawn on a flat card that shows the side the camera sees; otherwise each pose
// is built as a voxel model from the front, back and side frames.

const FRAME_WIDTH = 32,
  FACING_FRAME = {
    right: 0,
    left: 3,
    front: 6,
    back: 9,
  },
  // light on each face of the voxel model, by its normal (+x, -x, +y, -y, +z, -z)
  FACE_SHADE = {
    px: 0.8,
    nx: 0.7,
    py: 1,
    ny: 0.5,
    pz: 0.9,
    nz: 0.62,
  },
  poseCache = new WeakMap(),
  scratchCanvas = document.createElement('canvas'),
  scratchContext = scratchCanvas.getContext('2d', {
    willReadFrequently: true,
  });
/** The pixels of one frame, with its dark outline removed (the voxel model gets its edges from the faces). */
function framePixels(sheet, frame, height) {
  ((scratchCanvas.width = FRAME_WIDTH),
    (scratchCanvas.height = height),
    scratchContext.clearRect(0, 0, FRAME_WIDTH, height),
    scratchContext.drawImage(sheet, frame * FRAME_WIDTH, 0, FRAME_WIDTH, height, 0, 0, FRAME_WIDTH, height));
  const pixels = scratchContext.getImageData(0, 0, FRAME_WIDTH, height).data,
    outline = [];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < FRAME_WIDTH; x++) {
      const offset = (y * FRAME_WIDTH + x) * 4;
      pixels[offset + 3] > 100 &&
        pixels[offset] + pixels[offset + 1] + pixels[offset + 2] < 150 &&
        [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].some(([dx, dy]) => {
          const nextX = x + dx,
            nextY = y + dy;
          return nextX < 0 || nextX >= FRAME_WIDTH || nextY < 0 || nextY >= height || pixels[(nextY * FRAME_WIDTH + nextX) * 4 + 3] <= 100;
        }) &&
        outline.push(offset);
    }
  for (const offset of outline) pixels[offset + 3] = 0;
  return pixels;
}
const isSolid = (pixels, x, y) => x >= 0 && x < FRAME_WIDTH && pixels[(y * FRAME_WIDTH + x) * 4 + 3] > 100;
/** The colour of the nearest solid pixel on the same row of a frame, into rgb; false if the row is empty. */
function nearestColour(pixels, x, y, height, rgb) {
  for (let distance = 0; distance < FRAME_WIDTH; distance++)
    for (const column of distance ? [x - distance, x + distance] : [x])
      if (isSolid(pixels, column, y)) {
        const offset = (y * FRAME_WIDTH + column) * 4;
        return ((rgb[0] = pixels[offset]), (rgb[1] = pixels[offset + 1]), (rgb[2] = pixels[offset + 2]), true);
      }
  return false;
}
/** The runs of solid pixels on one row of a frame, as [start, end]. */
function solidRuns(pixels, y) {
  const runs = [];
  let start = -1;
  for (let x = 0; x <= FRAME_WIDTH; x++) {
    const solid = x < FRAME_WIDTH && isSolid(pixels, x, y);
    solid && start < 0 ? (start = x) : !solid && start >= 0 && (runs.push([start, x - 1]), (start = -1));
  }
  return runs;
}
/**
 * A voxel model of one pose: each row of the front frame is extruded to the depth the side frame shows, rounded into an
 * ellipse, and the visible faces get the colour of the front or back frame. Returns the geometry, or null.
 */
function buildPose(sheet, pose) {
  const height = sheet.height,
    front = framePixels(sheet, FACING_FRAME.front + pose, height),
    back = framePixels(sheet, FACING_FRAME.back + pose, height),
    side = framePixels(sheet, FACING_FRAME.right + pose, height),
    depth = FRAME_WIDTH,
    voxels = new Uint8Array(FRAME_WIDTH * height * depth),
    filled = (x, y, z) =>
      x < 0 || x >= FRAME_WIDTH || y < 0 || y >= height || z < 0 || z >= depth ? 0 : voxels[(y * depth + z) * FRAME_WIDTH + x];
  let minZ = depth,
    maxZ = 0;
  for (let y = 0; y < height; y++) {
    const frontRuns = solidRuns(front, y),
      sideRuns = solidRuns(side, y);
    if (!frontRuns.length) continue;
    let zFrom = 14,
      zTo = 17;
    sideRuns.length && ((zFrom = sideRuns[0][0]), (zTo = sideRuns[sideRuns.length - 1][1]));
    const widest = Math.max(...frontRuns.map(([start, end]) => end - start + 1));
    for (const [start, end] of frontRuns) {
      const width = end - start + 1,
        centerX = (start + end) / 2,
        halfWidth = width / 2,
        thickness = Math.max(2, Math.round((zTo - zFrom + 1) * Math.min(1, 0.55 + (0.45 * width) / widest))),
        centerZ = (zFrom + zTo) / 2,
        halfThickness = thickness / 2;
      for (let x = start; x <= end; x++)
        for (let z = Math.floor(centerZ - halfThickness); z <= Math.ceil(centerZ + halfThickness); z++) {
          const dx = (x - centerX) / (halfWidth + 0.35),
            dz = (z + 0.5 - centerZ - 0.5) / (halfThickness + 0.35);
          dx * dx + dz * dz > 1.08 ||
            z < 0 ||
            z >= depth ||
            ((voxels[(y * depth + z) * FRAME_WIDTH + x] = 1), z < minZ && (minZ = z), z > maxZ && (maxZ = z));
        }
    }
  }
  const positions = [],
    colors = [],
    indices = [],
    rgb = [0, 0, 0],
    tint = new THREE.Color(),
    middleZ = (minZ + maxZ + 1) / 2,
    addFace = (corners, light) => {
      const first = positions.length / 3;
      for (const corner of corners) positions.push(corner[0] - FRAME_WIDTH / 2, height - corner[1], corner[2] - middleZ);
      tint.setRGB((rgb[0] / 255) * light, (rgb[1] / 255) * light, (rgb[2] / 255) * light, THREE.SRGBColorSpace);
      for (let vertex = 0; vertex < 4; vertex++) colors.push(tint.r, tint.g, tint.b);
      indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    };
  for (let y = 0; y < height; y++)
    for (let z = minZ; z <= maxZ; z++)
      for (let x = 0; x < FRAME_WIDTH; x++) {
        if (!filled(x, y, z)) continue;
        const frontColour = () => nearestColour(front, x, y, height, rgb),
          backColour = () => nearestColour(back, FRAME_WIDTH - 1 - x, y, height, rgb) || frontColour(),
          nearerColour = () => (z + 0.5 >= middleZ ? frontColour() : backColour()),
          leftColour = nearerColour,
          rightColour = nearerColour;
        (!filled(x, y, z + 1) &&
          frontColour() &&
          addFace(
            [
              [x, y + 1, z + 1],
              [x + 1, y + 1, z + 1],
              [x + 1, y, z + 1],
              [x, y, z + 1],
            ],
            FACE_SHADE.pz,
          ),
          !filled(x, y, z - 1) &&
            backColour() &&
            addFace(
              [
                [x + 1, y + 1, z],
                [x, y + 1, z],
                [x, y, z],
                [x + 1, y, z],
              ],
              FACE_SHADE.nz,
            ),
          !filled(x - 1, y, z) &&
            leftColour() &&
            addFace(
              [
                [x, y + 1, z],
                [x, y + 1, z + 1],
                [x, y, z + 1],
                [x, y, z],
              ],
              FACE_SHADE.nx,
            ),
          !filled(x + 1, y, z) &&
            rightColour() &&
            addFace(
              [
                [x + 1, y + 1, z + 1],
                [x + 1, y + 1, z],
                [x + 1, y, z],
                [x + 1, y, z + 1],
              ],
              FACE_SHADE.px,
            ),
          !filled(x, y - 1, z) &&
            (z >= middleZ ? frontColour() : backColour()) &&
            addFace(
              [
                [x, y, z + 1],
                [x + 1, y, z + 1],
                [x + 1, y, z],
                [x, y, z],
              ],
              FACE_SHADE.py,
            ),
          !filled(x, y + 1, z) &&
            frontColour() &&
            addFace(
              [
                [x, y + 1, z],
                [x + 1, y + 1, z],
                [x + 1, y + 1, z + 1],
                [x, y + 1, z + 1],
              ],
              FACE_SHADE.ny,
            ));
      }
  if (!indices.length) return null;
  const geometry = new THREE.BufferGeometry();
  return (
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)),
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)),
    geometry.setIndex(indices),
    geometry.computeBoundingSphere(),
    geometry
  );
}
// the voxel models of the 3 poses of a sheet, built once
const posesOf = (sheet) => {
    let poses = poseCache.get(sheet);
    return (
      poses ||
        ((poses = [0, 1, 2].map((pose) => {
          try {
            return buildPose(sheet, pose);
          } catch {
            return null;
          }
        })),
        poseCache.set(sheet, poses)),
      poses
    );
  },
  VOXEL_MATERIAL = new THREE.MeshBasicMaterial({
    vertexColors: true,
    toneMapped: false,
    side: THREE.DoubleSide,
  }),
  // world units per sheet pixel
  TRAINER_SCALE = 0.8 * 1.36,
  TRAINER_LOOK = {
    mode: 'sprite',
  },
  FACINGS = ['right', 'left', 'front', 'back'],
  FACE_DIR = {
    front: [0, 1],
    back: [0, -1],
    right: [1, 0],
    left: [-1, 0],
  };
/** One trainer in the 3D view, with its shadow. */
class Trainer3D {
  constructor(scene) {
    ((this.mat = VOXEL_MATERIAL.clone()),
      (this.fade = 1),
      (this.root = new THREE.Group()),
      (this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat)),
      (this.mesh.frustumCulled = false),
      this.root.add(this.mesh),
      scene.add(this.root),
      (this.shadow = new THREE.Mesh(
        new THREE.CircleGeometry(1, 20),
        new THREE.MeshBasicMaterial({
          color: 329228,
          transparent: true,
          opacity: 0.3,
          depthWrite: false,
        }),
      )),
      (this.shadow.rotation.x = -Math.PI / 2),
      (this.shadow.renderOrder = 2),
      scene.add(this.shadow),
      (this.img = null),
      (this.poses = null),
      (this.ok = false),
      (this.yaw = null));
  }
  /**
   * Places and animates the trainer of slot (slot.tr: position, facing, animation) at this tick. lookAt is the point it is seen
   * from, to choose the frame in sprite mode.
   */
  update(state, slot, tick, lookAt = null) {
    const sheet = state.assets?.trainers?.[slot.key],
      trainer = slot.tr,
      asSprite = TRAINER_LOOK.mode === 'sprite';
    if (
      sheet !== this.img &&
      ((this.img = sheet),
      (this.poses = sheet && sheet.width >= FRAME_WIDTH * 12 && !asSprite ? posesOf(sheet) : null),
      (this.ok = asSprite ? !!sheet && sheet.width >= FRAME_WIDTH * 12 : !!this.poses?.[0]),
      asSprite && this.ok)
    ) {
      const texture = new THREE.CanvasTexture(
        sheet instanceof HTMLCanvasElement
          ? sheet
          : (() => {
              const canvas = document.createElement('canvas');
              return ((canvas.width = sheet.width), (canvas.height = sheet.height), canvas.getContext('2d').drawImage(sheet, 0, 0), canvas);
            })(),
      );
      ((texture.magFilter = THREE.NearestFilter),
        (texture.minFilter = THREE.NearestFilter),
        (texture.colorSpace = THREE.SRGBColorSpace),
        texture.repeat.set(1 / 12, 1),
        (texture.generateMipmaps = false));
      const plane = new THREE.PlaneGeometry(FRAME_WIDTH, sheet.height);
      (plane.translate(0, sheet.height / 2, 0),
        (this.cardMat = new THREE.MeshBasicMaterial({
          map: texture,
          alphaTest: 0.5,
          side: THREE.DoubleSide,
          toneMapped: false,
          transparent: false,
        })),
        this.card?.removeFromParent(),
        (this.card = new THREE.Mesh(plane, this.cardMat)),
        (this.card.frustumCulled = false),
        this.root.add(this.card),
        (this.mesh.visible = false));
    }
    const visible = this.ok && !state.trHidden14 && !trainer.gone18 && this.fade > 0.02;
    if (((this.root.visible = this.shadow.visible = visible), !visible)) return;
    ((this.mat.transparent = this.fade < 0.99),
      (this.mat.opacity = this.fade),
      (this.mat.depthWrite = this.fade >= 0.99),
      (this.shadow.material.opacity = 0.3 * this.fade),
      (this.height = (this.img?.height || 40) * TRAINER_SCALE));
    let pose = 0,
      lean = 0;
    if (
      (trainer.anim === 'throw'
        ? ((pose = trainer.t < 10 ? 1 : 2), (lean = trainer.t < 10 ? -0.14 : 0.2))
        : trainer.anim === 'recall'
          ? ((pose = 1), (lean = 0.07))
          : (pose = Math.floor(trainer.t / 40) % 6 === 0 ? 1 : 0),
      this.root.position.set(trainer.x, 0, trainer.y),
      this.shadow.position.set(trainer.x, 0.3, trainer.y),
      this.shadow.scale.set(8 * TRAINER_SCALE, 6 * TRAINER_SCALE, 1),
      asSprite)
    ) {
      const facing = FACE_DIR[trainer.face] || FACE_DIR.front,
        dx = (lookAt?.x ?? trainer.x) - trainer.x,
        dz = (lookAt?.z ?? trainer.y + 100) - trainer.y,
        distance = Math.hypot(dx, dz) || 1,
        dirX = dx / distance,
        dirZ = dz / distance,
        ahead = facing[0] * dirX + facing[1] * dirZ,
        across = facing[0] * dirZ - facing[1] * dirX,
        view = ahead > 0.7 ? 'front' : ahead < -0.7 ? 'back' : across > 0 ? 'right' : 'left',
        frame =
          {
            right: 0,
            left: 3,
            front: 6,
            back: 9,
          }[view] + pose;
      ((this.cardMat.map.offset.x = frame / 12),
        this.root.rotation.set(0, Math.atan2(dirX, dirZ), 0),
        (this.cardMat.transparent = this.fade < 0.99),
        (this.cardMat.opacity = this.fade),
        (this.cardMat.depthWrite = this.fade >= 0.99));
      const breath = 1 + Math.sin(tick * 0.06 + slot.side * 2) * 0.012;
      (this.card.scale.set(TRAINER_SCALE, TRAINER_SCALE * breath, 1), (this.card.rotation.x = lean * 0.5));
      return;
    }
    const geometry = this.poses[pose] || this.poses[0];
    this.mesh.geometry !== geometry && (this.mesh.geometry = geometry);
    const targetYaw =
      {
        front: 0,
        right: Math.PI / 2,
        left: -Math.PI / 2,
        back: Math.PI,
      }[trainer.face] ?? 0;
    this.yaw == null && (this.yaw = targetYaw);
    let turn = targetYaw - this.yaw;
    ((turn = Math.atan2(Math.sin(turn), Math.cos(turn))),
      (this.yaw += turn * 0.25),
      this.root.rotation.set(0, this.yaw, 0),
      (this.mesh.rotation.x = lean));
    const breath = 1 + Math.sin(tick * 0.06 + slot.side * 2) * 0.012;
    this.mesh.scale.set(TRAINER_SCALE, TRAINER_SCALE * breath, TRAINER_SCALE);
  }
  dispose(scene) {
    (scene.remove(this.root), scene.remove(this.shadow));
  }
}
export { TRAINER_LOOK, TRAINER_SCALE, Trainer3D };
