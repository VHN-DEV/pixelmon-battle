// The toolkit of the 3D move animations (moves/arch.js, moves/custom/*). Kit finds points on a fighter, draws with Fx3D (solids,
// plain sprites) and Vfx (textured sprites, meshes, trails, lights) and runs timed effects (spawn). Also the type palettes
// (TYPE), the pixel shapes (SHAPES), hit weights and easing helpers.

import * as THREE from '/vendor/three/three.bundle.js';
import { CELL } from '/view3d/vfx.js';
const hash = (seed) => {
    let h = (seed + 1831565813) | 0;
    return (
      (h = Math.imul(h ^ (h >>> 15), 1 | h)),
      (h = (h + Math.imul(h ^ (h >>> 7), 61 | h)) ^ h),
      ((h ^ (h >>> 14)) >>> 0) / 4294967296
    );
  },
  quatA = new THREE.Quaternion(),
  quatB = new THREE.Quaternion(),
  IDENTITY = new THREE.Quaternion(),
  X_AXIS = new THREE.Vector3(1, 0, 0),
  Y_AXIS = new THREE.Vector3(0, 1, 0),
  // (Z_AXIS is not used.)
  Z_AXIS = new THREE.Vector3(0, 0, 1),
  tmpEuler = new THREE.Euler(),
  tmpMatrix = new THREE.Matrix4(),
  tmpDir = new THREE.Vector3(),
  tmpMid = new THREE.Vector3(),
  tmpFrom = new THREE.Vector3(),
  tmpTo = new THREE.Vector3(),
  tmpAux = new THREE.Vector3(),
  vec3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  clamp01 = (value) => Math.max(0, Math.min(1, value)),
  ease = (value) => ((value = clamp01(value)), value * value * (3 - 2 * value)),
  easeOut = (value) => 1 - (1 - clamp01(value)) ** 3,
  mixColor = (from, to, share) => [
    from[0] + (to[0] - from[0]) * share,
    from[1] + (to[1] - from[1]) * share,
    from[2] + (to[2] - from[2]) * share,
  ],
  TAU = Math.PI * 2,
  // The axis of a decal lying on the ground.
  DECAL_NORMAL = new THREE.Vector3(0, 2, 0),
  weightCache = new WeakMap();
/**
 * How heavy a hit looks, 0–1: from its damage share and the move's power, more for a critical hit (a CRITICAL! text by the target)
 * or one on the impact frame, 1 for a knockout. Kept per hit, with crit, ko and share (see hitInfo).
 */
function hitWeight(board, hit) {
  if (!hit) return 0.4;
  const cached = weightCache.get(hit);
  if (cached) return cached.w;
  const target = hit.t,
    maxHp = Math.max(1, target?.maxHp || 100),
    share = Math.max(0, hit.d || 0) / maxHp,
    user = hit.user,
    move = user?.lastMove?.name === hit.name ? user.lastMove : user?.moves?.find?.((known) => known?.name === hit.name),
    power = move?.power || 60;
  let weight = 0.6 * clamp01(share / 0.2) ** 0.75 + 0.4 * clamp01((power - 40) / 90),
    crit = false;
  for (const text of board?.texts || [])
    if (text.str === 'CRITICAL!' && text.t <= 8 && target && Math.abs(text.x - target.x) < 30) {
      crit = true;
      break;
    }
  (crit && (weight = Math.min(1, weight + 0.3)), board?.impact && board.impact.f === hit.at && (weight = Math.min(1, weight + 0.1)));
  const ko = !!target && (target.hp <= 0 || target.fainted);
  return (
    ko && (weight = 1),
    weightCache.set(hit, {
      w: weight,
      crit: crit,
      ko: ko,
      share: share,
    }),
    weight
  );
}
/**
 * A thrown body bouncing on the floor (up to four bounces): its height at time, how far it has run (slower after each bounce)
 * and how long it has spun.
 */
function ballistic(y0, vy0, gravity, time, floor = 0.5, restitution = 0.35) {
  let y = y0,
    vy = vy0,
    run = 0,
    pace = 1,
    left = time;
  for (let bounce = 0; bounce < 4; bounce++) {
    const disc = vy * vy + 2 * gravity * Math.max(0, y - floor),
      landAt = gravity > 0 ? (vy + Math.sqrt(disc)) / gravity : 1e9;
    if (left <= landAt)
      return {
        y: Math.max(floor, y + vy * left - (gravity * left * left) / 2),
        run: run + left * pace,
        spin: time - Math.max(0, left - landAt),
      };
    if (((run += landAt * pace), (left -= landAt), (y = floor), (vy = Math.sqrt(disc) * restitution), (pace *= 0.45), vy < 0.25)) break;
  }
  return {
    y: floor,
    run: run,
    spin: time - left,
  };
}
const hitInfo = (board, hit) => (
    hitWeight(board, hit),
    weightCache.get(hit) || {
      w: 0.4,
      crit: false,
      ko: false,
      share: 0,
    }
  ),
  // The colours of each type: [main, light, hot (near white), dark].
  TYPE = {
    fire: [
      [255, 96, 28],
      [255, 176, 46],
      [255, 244, 190],
      [150, 30, 20],
    ],
    water: [
      [52, 140, 255],
      [120, 208, 255],
      [230, 248, 255],
      [22, 70, 190],
    ],
    ice: [
      [120, 214, 255],
      [200, 242, 255],
      [255, 255, 255],
      [70, 150, 230],
    ],
    electric: [
      [255, 214, 30],
      [255, 244, 140],
      [255, 255, 236],
      [232, 150, 0],
    ],
    grass: [
      [92, 200, 60],
      [176, 240, 110],
      [240, 255, 200],
      [36, 120, 40],
    ],
    poison: [
      [168, 64, 190],
      [214, 130, 236],
      [246, 214, 255],
      [92, 28, 110],
    ],
    ground: [
      [176, 136, 84],
      [214, 182, 128],
      [250, 236, 200],
      [110, 80, 46],
    ],
    rock: [
      [150, 128, 96],
      [196, 176, 140],
      [240, 230, 208],
      [92, 76, 54],
    ],
    fighting: [
      [236, 100, 44],
      [255, 176, 110],
      [255, 240, 220],
      [150, 48, 20],
    ],
    psychic: [
      [244, 96, 190],
      [255, 170, 228],
      [255, 236, 250],
      [150, 40, 130],
    ],
    ghost: [
      [120, 84, 214],
      [176, 140, 255],
      [236, 222, 255],
      [56, 30, 120],
    ],
    dark: [
      [86, 62, 104],
      [150, 110, 176],
      [226, 204, 240],
      [30, 18, 44],
    ],
    dragon: [
      [112, 80, 255],
      [176, 150, 255],
      [236, 228, 255],
      [56, 30, 170],
    ],
    steel: [
      [168, 180, 198],
      [214, 224, 236],
      [255, 255, 255],
      [96, 108, 128],
    ],
    fairy: [
      [255, 150, 204],
      [255, 200, 230],
      [255, 244, 250],
      [200, 80, 150],
    ],
    flying: [
      [150, 200, 255],
      [210, 234, 255],
      [255, 255, 255],
      [90, 140, 220],
    ],
    bug: [
      [170, 204, 50],
      [214, 236, 110],
      [246, 255, 200],
      [96, 130, 16],
    ],
    normal: [
      [236, 200, 124],
      [255, 232, 176],
      [255, 250, 232],
      [156, 118, 62],
    ],
  },
  paletteOf = (type) => TYPE[type] || TYPE.normal,
  // Pixel pictures for voxels(): '#' is a cube.
  SHAPES = {
    sword: ['..#..', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.', '..#..', '..#..'],
    fist: ['.###', '####', '####', '###.'],
    star: ['..#..', '..#..', '#####', '.###.', '.#.#.', '#...#'],
    claw: ['#..#..#', '#..#..#', '.#.#.#.', '.#.#.#.', '..###..'],
    note: ['..##', '..#.', '..#.', '###.', '###.'],
    heart: ['.#.#.', '#####', '#####', '.###.', '..#..'],
    bolt: ['..##', '.##.', '####', '.##.', '##..', '#...'],
    leaf: ['..##.', '.####', '#####', '####.', '##...'],
    shuriken: ['..#..', '.##..', '#####', '..##.', '..#..'],
    skull: ['.###.', '#####', '#.#.#', '#####', '.#.#.'],
    shield: ['#####', '#####', '#####', '.###.', '..#..'],
    arrow: ['..#..', '.###.', '#####', '..#..', '..#..'],
    moon: ['.###.', '###..', '##...', '###..', '.###.'],
    drop: ['..#..', '.###.', '#####', '#####', '.###.'],
    fang: ['#####', '#####', '.###.', '.###.', '..#..'],
    plus: ['.##.', '####', '####', '.##.'],
    sun: ['#.#.#', '.###.', '#####', '.###.', '#.#.#'],
    gear: ['.#.#.', '#####', '.#.#.', '#####', '.#.#.'],
    coin: ['.##.', '####', '####', '.##.'],
    seed: ['.#.', '###', '###', '.#.'],
    gem: ['.###.', '#####', '.###.', '..#..'],
    tri: ['..#..', '.###.', '.###.', '#####'],
    zzz: ['####', '..#.', '.#..', '####'],
    eye: ['.###.', '#.#.#', '.###.'],
    bone: ['#.....#', '#######', '#.....#'],
    needle: ['#', '#', '#', '#'],
    wing: ['#....', '###..', '#####', '.####', '..##.'],
    cloud: ['.##..', '#####', '#####'],
    tomb: ['.###.', '#####', '#.#.#', '#####', '#####'],
  };
/**
 * new Kit(env): env gives fx (Fx3D), b (the 2D battle), frame(), lift3(x, y, out), anchor(fighter, name, out) (points of the 3D
 * model: face, mouth, crown, chest, tail, handR/L, footR/L, wingR/L) and vfx.
 */
class Kit {
  constructor(env) {
    ((this.fx = env.fx), (this.env = env), (this.b = env.b), (this.live = []), (this.serial = 1));
  }
  get frame() {
    return this.env.frame();
  }
  /** Seeded random numbers: rnd in [0, 1), srnd in [-1, 1). */
  rnd(seed, salt = 0) {
    return hash((Math.imul(seed | 0, 2654435761) + salt * 97) | 0);
  }
  srnd(seed, salt = 0) {
    return this.rnd(seed, salt) * 2 - 1;
  }
  lift(x, y, out = vec3()) {
    return this.env.lift3(x, y, out);
  }
  /** A straight shot of length from a board point: toward the fighter it points at, else straight ahead. */
  ray(x, y, angle, length, targets = []) {
    const origin = this.lift(x, y),
      cos = Math.cos(angle),
      sin = Math.sin(angle);
    let target = null,
      nearest = 1e9;
    for (const fighter of targets) {
      if (!fighter) continue;
      const dx = fighter.x - x,
        dy = fighter.y - (fighter.z || 0) - (fighter.bodyH || 30) * 0.5 - y,
        distance = Math.hypot(dx, dy);
      distance > 8 && (dx * cos + dy * sin) / distance > 0.955 && distance < nearest && ((nearest = distance), (target = fighter));
    }
    return target
      ? {
          p0: origin,
          p1: origin.clone().lerp(this.body(target), length / nearest),
        }
      : {
          p0: origin,
          p1: vec3(origin.x + cos * length, origin.y, origin.z + sin * length),
        };
  }
  // Points on a fighter: the model's anchors when it has them; the head and the mouth of one shown as a flat card are those of its
  // picture (onCard); the others are estimated from its position, facing and height (H).
  H(fighter) {
    return Math.max(14, (fighter.bodyH || 30) * 1.25);
  }
  feet(fighter, out = vec3()) {
    return out.set(fighter.x, Math.max(0, fighter.z || 0), fighter.y);
  }
  body(fighter, out = vec3()) {
    return out.set(fighter.x, Math.max(0, fighter.z || 0) + this.H(fighter) * 0.5, fighter.y);
  }
  head(fighter, out = vec3()) {
    if (this.at(fighter, 'face', out)) return out;
    const { x, y } = fighter.pt('head');
    return this.onCard(fighter, x + Math.cos(fighter.ang) * 3, y + Math.sin(fighter.ang) * 3, out);
  }
  /** A board point on the picture of a fighter shown as a flat card, in 3D: as far beside and above its feet, on the card, which faces the camera. */
  onCard(fighter, x, y, out = vec3()) {
    const camera = this.env.vfx.env.camera.position,
      turn = Math.atan2(camera.x - fighter.x, camera.z - fighter.y),
      beside = x - fighter.x;
    return out.set(fighter.x + beside * Math.cos(turn), Math.max(0, fighter.y - y), fighter.y - beside * Math.sin(turn));
  }
  at(fighter, name, out = vec3()) {
    return fighter && this.env.anchor ? this.env.anchor(fighter, name, out) : null;
  }
  /** Where a fighter fires from: a card where its 2D beam starts, else where its move says (pbShotFrom: Pheromosa's foot, engine patch 19). */
  mouth(fighter, out = vec3()) {
    if (this.at(fighter, 'mouth', out)) return out;
    const beam = this.b.beams.find((other) => other.owner === fighter && other.alive),
      from = beam ? { x: beam.x0, y: beam.y0 } : fighter.lastMove?.pbShotFrom?.(fighter);
    return from ? this.onCard(fighter, from.x, from.y, out) : this.head(fighter, out);
  }
  face(fighter, out = vec3()) {
    return this.head(fighter, out);
  }
  crown(fighter, out = vec3()) {
    return this.at(fighter, 'crown', out) || out.set(fighter.x, Math.max(0, fighter.z || 0) + this.H(fighter), fighter.y);
  }
  chest(fighter, out = vec3()) {
    return this.at(fighter, 'chest', out) || this.front(fighter, 0.8, out);
  }
  tailTip(fighter, out = vec3()) {
    return this.at(fighter, 'tail', out) || this.body(fighter, out);
  }
  hand(fighter, side, out = vec3()) {
    if (side)
      return this.at(fighter, 'hand' + side, out) || this.at(fighter, side === 'R' ? 'handL' : 'handR', out) || this.front(fighter, 1, out);
    const right = this.at(fighter, 'handR', vec3()),
      left = this.at(fighter, 'handL', vec3());
    if (!right && !left) return this.front(fighter, 1, out);
    if (!right || !left) return out.copy(right || left);
    const opponent = fighter.opp,
      targetX = opponent ? opponent.x : fighter.x + Math.cos(fighter.ang) * 50,
      targetZ = opponent ? opponent.y : fighter.y + Math.sin(fighter.ang) * 50;
    return out.copy(Math.hypot(right.x - targetX, right.z - targetZ) <= Math.hypot(left.x - targetX, left.z - targetZ) ? right : left);
  }
  /** True in the 2.5D view, where every fighter is a flat card: its picture shows the fist or foot that strikes. */
  get cards() {
    return this.b.pbIs3DView === 'cards';
  }
  /** Where a blow along dir is struck with the fist: the hand in the picture of a card (the one nearer the foe), a model's hand, else before the chest. */
  fist(fighter, dir) {
    if (this.cards) {
      const foe = fighter.opp || { x: fighter.x + dir.x * 50, y: fighter.y + dir.z * 50 },
        [near] = ['rh', 'lh']
          .map((name) => fighter.pt(name))
          .sort((a, b) => Math.hypot(a.x - foe.x, a.y - foe.y) - Math.hypot(b.x - foe.x, b.y - foe.y));
      return this.onCard(fighter, near.x, near.y);
    }
    return this.hasHands(fighter) ? this.hand(fighter) : this.chest(fighter).addScaledVector(dir, (fighter.radius || 12) * 0.45);
  }
  hasHands(fighter) {
    return !!(this.at(fighter, 'handR') || this.at(fighter, 'handL'));
  }
  foot(fighter, side, out = vec3()) {
    const anchor = side
      ? this.at(fighter, 'foot' + side, out) || this.at(fighter, side === 'R' ? 'footL' : 'footR', out)
      : this.at(fighter, 'footR', vec3()) || this.at(fighter, 'footL', vec3());
    if (anchor) return out.copy(anchor);
    const point = this.front(fighter, 1, out);
    return ((point.y = Math.max(0, fighter.z || 0) + this.H(fighter) * 0.15), point);
  }
  wing(fighter, side = 'R', out = vec3()) {
    return (
      this.at(fighter, 'wing' + side, out) ||
      this.at(fighter, side === 'R' ? 'wingL' : 'wingR', out) ||
      this.body(fighter, out).add(vec3(0, this.H(fighter) * 0.25, 0))
    );
  }
  /** pos, starting at the fighter's mouth (or hand, or another anchor) and easing to where it should be over frames. */
  launch(move, key, pos, fighter, from = 'mouth', frames = 12) {
    const launches = (move.data.__launch ||= new Map());
    let entry = launches.get(key);
    entry ||
      ((entry = {
        off: (from === 'hand'
          ? this.hand(fighter)
          : from === 'mouth'
            ? this.mouth(fighter)
            : this.at(fighter, from) || this.mouth(fighter)
        ).sub(pos),
        t0: this.frame,
      }),
      launches.set(key, entry));
    const remaining = 1 - Math.min(1, (this.frame - entry.t0) / frames),
      blend = remaining * remaining * (3 - 2 * remaining);
    return blend > 0.001 ? pos.addScaledVector(entry.off, blend) : pos;
  }
  front(fighter, reach = 1, out = vec3()) {
    const distance = (fighter.radius || 12) * reach;
    return out.set(
      fighter.x + Math.cos(fighter.ang) * distance,
      Math.max(0, fighter.z || 0) + this.H(fighter) * 0.55,
      fighter.y + Math.sin(fighter.ang) * distance,
    );
  }
  fwd(fighter, out = vec3()) {
    return out.set(Math.cos(fighter.ang), 0, Math.sin(fighter.ang));
  }
  /** A rotation from opts: q, dir (with yaw), or yaw, pitch and roll. */
  quat(opts) {
    return opts
      ? opts.q
        ? opts.q
        : opts.dir
          ? (quatA.setFromUnitVectors(Y_AXIS, opts.dir), opts.yaw && quatA.multiply(quatB.setFromAxisAngle(Y_AXIS, opts.yaw)), quatA)
          : opts.yaw || opts.pitch || opts.roll
            ? quatA.setFromEuler(tmpEuler.set(opts.pitch || 0, opts.yaw || 0, opts.roll || 0, 'YXZ'))
            : IDENTITY
      : IDENTITY;
  }
  // Fx3D solids and sprites, and shapes made of boxes (bar, bolt, arc, voxels).
  box(pos, size, color, alpha = 1, opts) {
    const [sizeX, sizeY, sizeZ] = typeof size == 'number' ? [size, size, size] : size;
    alpha > 0.01 &&
      this.fx.solid('box', !!opts?.add, pos, sizeX, sizeY, sizeZ, this.quat(opts), color[0], color[1], color[2], Math.min(1, alpha));
  }
  ball(pos, size, color, alpha = 1, opts) {
    const [sizeX, sizeY, sizeZ] = typeof size == 'number' ? [size, size, size] : size;
    alpha > 0.01 &&
      this.fx.solid('ico', !!opts?.add, pos, sizeX, sizeY, sizeZ, this.quat(opts), color[0], color[1], color[2], Math.min(1, alpha));
  }
  spike(pos, height, width, color, alpha = 1, opts) {
    alpha > 0.01 &&
      this.fx.solid('pyr', !!opts?.add, pos, width, height, width, this.quat(opts), color[0], color[1], color[2], Math.min(1, alpha));
  }
  glow(pos, radius, color, alpha = 1) {
    alpha > 0.01 && this.fx.sprite(true, pos, radius * 2, radius * 2, 0, 0, 0, color[0], color[1], color[2], Math.min(1, alpha));
  }
  smoke(pos, radius, color, alpha = 1) {
    alpha > 0.01 && this.fx.sprite(false, pos, radius * 2, radius * 2, 0, 1, 0, color[0], color[1], color[2], Math.min(1, alpha));
  }
  ring(pos, radius, thickness, color, alpha = 1, additive = true) {
    alpha > 0.01 &&
      radius > 0.2 &&
      this.fx.sprite(
        additive,
        pos,
        radius * 2,
        radius * 2,
        0,
        2,
        Math.min(0.95, thickness / radius),
        color[0],
        color[1],
        color[2],
        Math.min(1, alpha),
      );
  }
  bar(from, to, width, color, alpha = 1, additive = false, height = width) {
    tmpDir.subVectors(to, from);
    const length = tmpDir.length();
    length < 0.01 ||
      alpha <= 0.01 ||
      (tmpDir.multiplyScalar(1 / length),
      tmpMid.addVectors(from, to).multiplyScalar(0.5),
      this.fx.solid(
        'box',
        additive,
        tmpMid,
        length,
        height,
        width,
        quatA.setFromUnitVectors(X_AXIS, tmpDir),
        color[0],
        color[1],
        color[2],
        Math.min(1, alpha),
      ));
  }
  bolt(from, to, width, color, alpha, seed, jitter = 7, segments = 7, additive = true) {
    tmpFrom.copy(from);
    for (let i = 1; i <= segments; i++) {
      const share = i / segments;
      (tmpTo.lerpVectors(from, to, share),
        i < segments &&
          ((tmpTo.x += this.srnd(seed, i * 3) * jitter),
          (tmpTo.y += this.srnd(seed, i * 3 + 1) * jitter),
          (tmpTo.z += this.srnd(seed, i * 3 + 2) * jitter)),
        this.bar(tmpFrom, tmpTo, width, color, alpha, additive),
        tmpFrom.copy(tmpTo));
    }
  }
  arc(centre, quat, radius, from, to, thickness, color, alpha = 1, additive = true, segments = 9, taper = true, oriented = false) {
    for (let i = 0; i < segments; i++) {
      const angle0 = from + ((to - from) * i) / segments,
        angle1 = from + ((to - from) * (i + 1)) / segments,
        mid = (i + 0.5) / segments,
        width = taper ? thickness * Math.sin(mid * Math.PI) ** 0.6 : thickness;
      (tmpFrom
        .set(Math.cos(angle0) * radius, Math.sin(angle0) * radius, 0)
        .applyQuaternion(quat)
        .add(centre),
        tmpAux
          .set(Math.cos(angle1) * radius, Math.sin(angle1) * radius, 0)
          .applyQuaternion(quat)
          .add(centre),
        tmpDir.subVectors(tmpAux, tmpFrom));
      const length = tmpDir.length();
      if (!(length < 0.01)) {
        if ((tmpDir.multiplyScalar(1 / length), tmpMid.addVectors(tmpFrom, tmpAux).multiplyScalar(0.5), oriented)) {
          (tmpTo.set(Math.cos((angle0 + angle1) / 2), Math.sin((angle0 + angle1) / 2), 0).applyQuaternion(quat),
            quatA.setFromRotationMatrix(tmpMatrix.makeBasis(tmpDir, tmpTo, tmpMid.clone().crossVectors(tmpDir, tmpTo))),
            tmpMid.addVectors(tmpFrom, tmpAux).multiplyScalar(0.5),
            this.fx.solid(
              'box',
              additive,
              tmpMid,
              length * 1.15,
              Math.max(0.4, width),
              Math.max(0.4, width * 0.45),
              quatA,
              color[0],
              color[1],
              color[2],
              Math.min(1, alpha),
            ));
          continue;
        }
        this.fx.solid(
          'box',
          additive,
          tmpMid,
          length * 1.15,
          Math.max(0.4, width),
          Math.max(0.4, width * 0.45),
          quatA.setFromUnitVectors(X_AXIS, tmpDir),
          color[0],
          color[1],
          color[2],
          Math.min(1, alpha),
        );
      }
    }
  }
  voxels(shape, pos, cell, quat, color, alpha = 1, additive = false, depth = 1) {
    const rows = SHAPES[shape] || shape,
      height = rows.length,
      width = rows[0].length;
    for (let row = 0; row < height; row++)
      for (let col = 0; col < width; col++)
        rows[row][col] === '#' &&
          (tmpFrom.set((col - (width - 1) / 2) * cell, ((height - 1) / 2 - row) * cell, 0),
          quat && tmpFrom.applyQuaternion(quat),
          tmpFrom.add(pos),
          this.fx.solid(
            'box',
            additive,
            tmpFrom,
            cell,
            cell,
            cell * depth,
            quat || IDENTITY,
            color[0],
            color[1],
            color[2],
            Math.min(1, alpha),
          ));
  }
  get vfx() {
    return this.env.vfx;
  }
  // Vfx sprites (part takes any CELL) and meshes (slash to hoop below; most are additive unless opts.add is false).
  part(cell, pos, radius, colorA, colorB, alpha = 1, opts) {
    this.vfx.sprite(
      CELL[cell] ?? 0,
      !!opts?.add,
      pos,
      opts?.w ?? radius * 2,
      opts?.h ?? radius * 2,
      colorA,
      colorB || colorA,
      alpha,
      opts?.rot || 0,
      opts?.erode || 0,
      opts?.axis || null,
    );
  }
  puff(pos, radius, colorA, colorB, alpha = 1, erode = 0, rotation = 0) {
    this.vfx.sprite(CELL.smoke, false, pos, radius * 2, radius * 2, colorA, colorB || colorA, alpha, rotation, erode, null);
  }
  flame(pos, radius, colorA, colorB, alpha = 1, erode = 0, rotation = 0) {
    this.vfx.sprite(CELL.smoke, true, pos, radius * 2, radius * 2, colorA, colorB || colorA, alpha, rotation, erode, null);
  }
  lick(pos, width, height, colorA, colorB, alpha = 1, erode = 0, rotation = 0) {
    this.vfx.sprite(CELL.flame, true, pos, width, height, colorA, colorB || colorA, alpha, rotation, erode, null);
  }
  bloom(pos, radius, color, alpha = 1) {
    this.vfx.sprite(CELL.soft, true, pos, radius * 2, radius * 2, color, color, alpha, 0, 0, null);
  }
  flare(pos, radius, colorA, colorB, alpha = 1, rotation = 0) {
    this.vfx.sprite(CELL.flare, true, pos, radius * 2, radius * 2, colorA, colorB || colorA, alpha, rotation, 0, null);
  }
  streak(pos, axis, length, width, colorA, colorB, alpha = 1) {
    this.vfx.sprite(CELL.streak, true, pos, length, width, colorA, colorB || colorA, alpha, 0, 0, axis);
  }
  slash(pos, quat, size, colorA, colorB, alpha = 1, opts = {}) {
    const swept = opts.span != null || opts.width != null || opts.reverse;
    this.vfx.mesh('arc', opts.add !== false, pos, [size, size * (opts.flat ?? 1), size], quat, colorA, colorB, alpha, {
      mode: 0,
      head: opts.head ?? 1.2,
      tail: opts.tail ?? -0.3,
      scroll: opts.scroll ?? 1.2,
      tileU: opts.tileU ?? 1.5,
      tileV: 1,
      seed: opts.seed ?? 0,
      hot: opts.hot ?? 0.7,
      erode: opts.erode ?? 0,
      span: swept ? (opts.reverse ? -1 : 1) * (opts.span ?? 2.5) : 0,
      width: opts.width ?? 0.34,
    });
  }
  tube(from, to, radius, colorA, colorB, alpha = 1, opts = {}) {
    tmpDir.subVectors(to, from);
    const length = tmpDir.length();
    length < 0.05 ||
      (tmpDir.multiplyScalar(1 / length),
      this.vfx.mesh(
        'tube',
        opts.add !== false,
        from,
        [length, radius, radius],
        quatA.setFromUnitVectors(X_AXIS, tmpDir),
        colorA,
        colorB,
        alpha,
        {
          mode: 1,
          head: opts.head ?? 1.2,
          tail: opts.tail ?? -0.3,
          scroll: opts.scroll ?? 2.2,
          tileU: opts.tileU ?? Math.max(1, length / 40),
          tileV: opts.tileV ?? 1,
          seed: opts.seed ?? 0,
          hot: opts.hot ?? 0.8,
          erode: opts.erode ?? 0,
        },
      ));
  }
  orb(pos, size, colorA, colorB, alpha = 1, opts = {}) {
    this.vfx.mesh('ball', opts.add !== false, pos, size, opts.q || null, colorA, colorB, alpha, {
      mode: 3,
      scroll: opts.scroll ?? 0.5,
      tileU: opts.tileU ?? 2,
      tileV: opts.tileV ?? 1.5,
      seed: opts.seed ?? 0,
      hot: opts.hot ?? 0.6,
      erode: opts.erode ?? 0,
    });
  }
  shell(pos, size, colorA, colorB, alpha = 1, opts = {}) {
    this.vfx.mesh('ball', opts.add !== false, pos, size, opts.q || null, colorA, colorB, alpha, {
      mode: 2,
      scroll: opts.scroll ?? 0.4,
      tileU: opts.tileU ?? 2,
      tileV: opts.tileV ?? 2,
      seed: opts.seed ?? 0,
      hot: opts.hot ?? 0.2,
      erode: opts.erode ?? 0,
    });
  }
  wave(pos, radius, colorA, colorB, alpha = 1, opts = {}) {
    this.vfx.mesh('ring', opts.add !== false, pos, [radius, 1, radius], null, colorA, colorB, alpha, {
      head: opts.head ?? 9,
      tail: opts.tail ?? -9,
      mode: 0,
      scroll: opts.scroll ?? 0.3,
      tileU: opts.tileU ?? 1,
      tileV: 1,
      seed: opts.seed ?? 0,
      hot: opts.hot ?? 0.9,
      erode: opts.erode ?? 0,
    });
  }
  pool(pos, radius, colorA, colorB, alpha = 1, opts = {}) {
    this.vfx.mesh('disc', !!opts.add, pos, [radius, 1, radius], null, colorA, colorB, alpha, {
      head: opts.head ?? 9,
      tail: opts.tail ?? -9,
      mode: 0,
      scroll: opts.scroll ?? 0.2,
      tileU: 1,
      tileV: 1,
      seed: opts.seed ?? 0,
      hot: opts.hot ?? 0.5,
      erode: opts.erode ?? 0,
    });
  }
  cone(pos, dir, radius, height, colorA, colorB, alpha = 1, opts = {}) {
    this.vfx.mesh(
      'cone',
      opts.add !== false,
      pos,
      [radius, height, radius],
      dir ? quatA.setFromUnitVectors(Y_AXIS, dir) : null,
      colorA,
      colorB,
      alpha,
      {
        mode: 1,
        head: opts.head ?? 1.2,
        tail: opts.tail ?? -0.3,
        scroll: opts.scroll ?? 1.6,
        tileU: opts.tileU ?? 1.5,
        tileV: 1,
        seed: opts.seed ?? 0,
        hot: opts.hot ?? 1,
        erode: opts.erode ?? 0,
      },
    );
  }
  rock(pos, size, colorA, colorB, alpha = 1, opts = {}) {
    this.vfx.mesh(
      'rock',
      false,
      pos,
      size,
      opts.q || (opts.yaw || opts.pitch ? quatA.setFromEuler(tmpEuler.set(opts.pitch || 0, opts.yaw || 0, opts.roll || 0, 'YXZ')) : null),
      colorA,
      colorB,
      alpha,
      {
        mode: 4,
        scroll: 0,
        tileU: 1.5,
        tileV: 1.5,
        seed: opts.seed ?? 0,
        hot: 0,
        erode: opts.erode ?? 0,
      },
    );
  }
  spire(pos, dir, radius, height, colorA, colorB, alpha = 1, opts = {}) {
    this.vfx.mesh('cone', false, pos, [radius, height, radius], dir ? quatA.setFromUnitVectors(Y_AXIS, dir) : null, colorA, colorB, alpha, {
      mode: 4,
      scroll: 0,
      tileU: 1,
      tileV: 2,
      seed: opts.seed ?? 0,
      hot: 0,
      erode: opts.erode ?? 0,
    });
  }
  blade(from, to, width, colorA, colorB, alpha = 1, opts = {}) {
    tmpDir.subVectors(to, from);
    const length = tmpDir.length();
    length < 0.05 ||
      (tmpDir.multiplyScalar(1 / length),
      tmpFrom.copy(opts.face || Y_AXIS).addScaledVector(tmpDir, -(opts.face || Y_AXIS).dot(tmpDir)),
      tmpFrom.lengthSq() < 1e-4 && tmpFrom.set(1, 0, 0).addScaledVector(tmpDir, -tmpDir.x),
      tmpFrom.normalize(),
      tmpTo.crossVectors(tmpFrom, tmpDir),
      this.vfx.mesh(
        'blade',
        opts.add !== false,
        from,
        [length, width, 1],
        quatA.setFromRotationMatrix(tmpMatrix.makeBasis(tmpDir, tmpTo, tmpFrom)),
        colorA,
        colorB,
        alpha,
        {
          mode: 0,
          head: opts.head ?? 1.2,
          tail: opts.tail ?? -0.3,
          scroll: opts.scroll ?? 1.5,
          tileU: opts.tileU ?? 1,
          tileV: 1,
          seed: opts.seed ?? 0,
          hot: opts.hot ?? 0.8,
          erode: opts.erode ?? 0,
        },
      ));
  }
  crack(from, to, width, colorA, colorB, alpha = 1, opts = {}) {
    tmpDir.set(to.x - from.x, 0, to.z - from.z);
    const length = tmpDir.length();
    length < 0.05 ||
      this.vfx.mesh(
        'strip',
        !!opts.add,
        tmpFrom.set(from.x, from.y, from.z),
        [length, 1, width],
        quatA.setFromAxisAngle(Y_AXIS, Math.atan2(-tmpDir.z, tmpDir.x)),
        colorA,
        colorB,
        alpha,
        {
          mode: 0,
          head: opts.head ?? 1.2,
          tail: opts.tail ?? -0.3,
          scroll: opts.scroll ?? 0.3,
          tileU: opts.tileU ?? Math.max(1, length / 30),
          tileV: 1,
          seed: opts.seed ?? 0,
          hot: opts.hot ?? (opts.add ? 0.6 : 0.1),
          erode: opts.erode ?? 0.15,
        },
      );
  }
  shape(kind, pos, size, quat, colorA, colorB, alpha = 1, opts = {}) {
    this.vfx.mesh(kind, !!opts.add, pos, size, quat, colorA, colorB, alpha, opts);
  }
  // Timed effects: each runs for life frames through spawn().
  debris(pos, count, speed, colorA, colorB, life = 34, opts = {}) {
    const origin = pos.clone(),
      dir = opts.dir?.clone(),
      gravity = opts.grav ?? 0.2,
      size = opts.size ?? 2.6,
      restitution = opts.bounce ?? 0.35;
    this.spawn(life, (progress, age, seed) => {
      for (let i = 0; i < count; i++) {
        const angle = this.rnd(seed, i * 5) * Math.PI * 2,
          power = speed * (0.45 + 0.75 * this.rnd(seed, i * 5 + 2)),
          up = (opts.up ?? 1) * (0.6 + 0.8 * this.rnd(seed, i * 5 + 1)),
          rockSize = size * (0.55 + 0.9 * this.rnd(seed, i * 5 + 4));
        (tmpDir.set(Math.cos(angle) * 0.8, 0, Math.sin(angle) * 0.8),
          dir && tmpDir.multiplyScalar(opts.spread ?? 0.8).add(dir.clone().setY(0)));
        const flight = ballistic(origin.y, up * power * 0.55, gravity, age, rockSize * 0.4, restitution),
          run = power * 0.55 * flight.run;
        tmpMid.set(origin.x + tmpDir.x * run, flight.y, origin.z + tmpDir.z * run);
        const spin = (0.12 + 0.2 * this.rnd(seed, i * 5 + 3)) * flight.spin;
        this.rock(tmpMid, rockSize, colorA, colorB, progress > 0.75 ? (1 - progress) / 0.25 : 1, {
          yaw: angle + spin * 1.3,
          pitch: spin,
          seed: i * 0.13,
        });
      }
    });
  }
  shards(pos, count, speed, palette, life = 30, opts = {}) {
    const origin = pos.clone(),
      dir = opts.dir?.clone(),
      gravity = opts.grav ?? 0.16,
      size = opts.size ?? 3;
    this.spawn(life, (progress, age, seed) => {
      for (let i = 0; i < count; i++) {
        const angle = this.rnd(seed, i * 6) * TAU,
          polar = Math.acos(this.srnd(seed, i * 6 + 1)),
          power = speed * (0.45 + 0.8 * this.rnd(seed, i * 6 + 2)),
          shardSize = size * (0.5 + 0.9 * this.rnd(seed, i * 6 + 3)),
          additive = opts.add ?? i % 2 === 0;
        (tmpDir.set(
          Math.sin(polar) * Math.cos(angle),
          Math.abs(Math.cos(polar)) * 0.7 + (opts.up ?? 0.35),
          Math.sin(polar) * Math.sin(angle),
        ),
          dir && tmpDir.multiplyScalar(opts.spread ?? 0.9).add(dir),
          tmpDir.normalize());
        const travel = (1 - Math.pow(0.9, age)) / 0.1,
          flight = ballistic(origin.y, tmpDir.y * power, gravity, age, shardSize * 0.3, 0.3);
        tmpMid.set(origin.x + tmpDir.x * power * travel, flight.y, origin.z + tmpDir.z * power * travel);
        const rotation = angle + this.srnd(seed, i * 6 + 4) * 0.5 * flight.spin,
          fade = progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1;
        additive
          ? this.vfx.sprite(
              CELL.shard,
              true,
              tmpMid,
              shardSize * 1.9,
              shardSize * 0.9,
              palette[1],
              palette[0],
              0.9 * fade,
              rotation,
              progress * 0.4,
              null,
            )
          : this.vfx.sprite(
              CELL.chunk,
              false,
              tmpMid,
              shardSize * 1.2,
              shardSize * 1.2,
              mixColor(palette[0], [70, 64, 60], 0.35),
              mixColor(palette[3], [20, 18, 20], 0.4),
              fade,
              rotation,
              progress * 0.3,
              null,
            );
      }
    });
  }
  stick(from, to, radius, colors, alpha = 1) {
    tmpDir.subVectors(to, from);
    const length = tmpDir.length();
    length < 0.3 ||
      alpha < 0.02 ||
      this.vfx.mesh(
        'tube',
        false,
        from,
        [length, radius, radius],
        quatA.setFromUnitVectors(X_AXIS, tmpDir.multiplyScalar(1 / length)),
        colors[0],
        colors[1],
        alpha,
        {
          mode: 4,
          head: 9,
          tail: -9,
          scroll: 0,
          tileU: 1,
          tileV: 1,
          seed: 0,
          hot: 0,
          erode: 0,
        },
      );
  }
  knob(pos, size, colors, alpha = 1) {
    alpha > 0.02 &&
      this.vfx.mesh('ball', false, pos, size, null, colors[0], colors[1], alpha, {
        mode: 4,
        scroll: 0,
        tileU: 1,
        tileV: 1,
        seed: 0,
        hot: 0,
        erode: 0,
      });
  }
  trail(key, point, width, colorA, colorB, life = 16, opts) {
    this.vfx.trail(key, point, width, colorA, colorB || colorA, life, opts?.add === false);
  }
  light(pos, color, intensity = 1.5, reach = 110) {
    this.vfx.light(pos, color, intensity, reach);
  }
  sparks(pos, count, speed, colorA, colorB, life = 18, opts = {}) {
    const origin = pos.clone(),
      dir = opts.dir?.clone(),
      gravity = opts.grav ?? 0.12,
      spread = opts.spread ?? 1;
    this.spawn(life, (progress, age, seed) => {
      for (let i = 0; i < count; i++) {
        const angle = this.rnd(seed, i * 4) * Math.PI * 2,
          polar = Math.acos(this.srnd(seed, i * 4 + 1)),
          power = speed * (0.4 + 0.8 * this.rnd(seed, i * 4 + 2));
        (tmpDir.set(Math.sin(polar) * Math.cos(angle), Math.cos(polar) * 0.8 + (opts.up ?? 0.2), Math.sin(polar) * Math.sin(angle)),
          dir && tmpDir.multiplyScalar(spread).add(dir),
          tmpDir.normalize());
        const travel = (1 - Math.pow(0.88, age)) / 0.12,
          travelBefore = (1 - Math.pow(0.88, Math.max(0, age - 1))) / 0.12;
        (tmpMid.copy(origin).addScaledVector(tmpDir, power * travel),
          (tmpMid.y -= gravity * age * age * 0.5),
          tmpFrom.copy(origin).addScaledVector(tmpDir, power * travelBefore),
          (tmpFrom.y -= gravity * (age - 1) * (age - 1) * 0.5),
          tmpFrom.subVectors(tmpMid, tmpFrom),
          opts.bounce && tmpMid.y < 0.6 && ((tmpMid.y = 0.6 + (0.6 - tmpMid.y) * 0.3), (tmpFrom.y = -tmpFrom.y * 0.5)));
        const length = tmpFrom.length() || 1;
        this.vfx.sprite(
          CELL.streak,
          true,
          tmpMid,
          Math.max(opts.len ?? 5, length * 2.4),
          (opts.w ?? 1.6) * (1 - progress * 0.5),
          colorA,
          colorB || colorA,
          1 - progress * progress,
          0,
          0,
          tmpFrom.multiplyScalar(1 / length),
        );
      }
    });
  }
  billow(pos, count, radius, colorA, colorB, life = 34, spread = 8, rise = 0.4, alpha = 0.85, opts = {}) {
    opts.keep || (life = Math.min(life, 48));
    const origin = pos.clone(),
      curl = (opts.curl ?? 0.6) * spread,
      drift = opts.drift;
    this.spawn(life, (progress, age, seed) => {
      for (let i = 0; i < count; i++) {
        const phase = this.rnd(seed, i + 90) * TAU,
          swayX = Math.sin(age * 0.07 + phase),
          swayZ = Math.cos(age * 0.055 + phase * 1.3),
          lift = rise * age * (0.6 + 0.8 * this.rnd(seed, i + 70)) * (1 + progress * 0.4);
        (tmpDir.set(
          origin.x + this.srnd(seed, i * 3) * spread * (0.35 + progress) + swayX * curl * progress,
          origin.y + this.rnd(seed, i * 3 + 1) * spread * 0.5 + lift,
          origin.z + this.srnd(seed, i * 3 + 2) * spread * (0.35 + progress) + swayZ * curl * progress,
        ),
          drift && tmpDir.addScaledVector(drift, age),
          this.puff(
            tmpDir,
            radius * (0.6 + 1.1 * easeOut(progress)) * (0.7 + 0.6 * this.rnd(seed, i + 40)),
            colorA,
            colorB,
            alpha * (1 - progress * progress),
            progress * 0.85,
            i + age * 0.02 * (this.rnd(seed, i + 30) > 0.5 ? 1 : -1) + swayX * 0.25,
          ));
      }
    });
  }
  blaze(pos, count, radius, colorA, colorB, life = 20, spread = 6, rise = 0.5) {
    const origin = pos.clone();
    this.spawn(life, (progress, age, seed) => {
      for (let i = 0; i < count; i++) {
        const angle = this.rnd(seed, i * 3) * 6.283 + Math.sin(age * 0.11 + i) * 0.25 * progress,
          reach = spread * easeOut(progress) * (0.3 + 0.9 * this.rnd(seed, i * 3 + 1));
        (tmpDir.set(
          origin.x + Math.cos(angle) * reach,
          origin.y +
            this.srnd(seed, i * 3 + 2) * reach * 0.6 +
            rise * age * (1 + 0.5 * progress) +
            Math.sin(age * 0.23 + i * 1.9) * spread * 0.12 * progress,
          origin.z + Math.sin(angle) * reach,
        ),
          this.flame(
            tmpDir,
            radius * (0.7 + 0.8 * easeOut(progress)) * (0.7 + 0.6 * this.rnd(seed, i + 50)),
            colorA,
            colorB,
            1 - progress,
            0.15 + progress * 0.8,
            angle + age * 0.05,
          ));
      }
    });
  }
  get lite() {
    return !!this.vfx?.lite;
  }
  weight(hit) {
    return hitWeight(this.b, hit);
  }
  hitInfo(hit) {
    return hitInfo(this.b, hit);
  }
  hitAt(pos, within = 14) {
    const hits = this.b?.rkHits;
    if (!hits || !pos) return null;
    let best = null,
      nearest = 90;
    for (let i = hits.length - 1; i >= 0; i--) {
      const hit = hits[i];
      if (this.frame - hit.at > within) break;
      if (hit.miss || !hit.t || hit.at > this.frame) continue;
      const distance = Math.hypot(hit.t.x - pos.x, hit.t.y - pos.z);
      distance < nearest && ((nearest = distance), (best = hit));
    }
    return best;
  }
  cam(power = 0.5) {
    this.vfx?.kick(power);
  }
  toCam(pos, out = vec3()) {
    const camera = this.vfx?.env?.camera?.position;
    if (!camera) return out.set(0, 0.35, 1).normalize();
    out.subVectors(camera, pos);
    const length = out.length();
    return length > 0.001 ? out.multiplyScalar(1 / length) : out.set(0, 0, 1);
  }
  hoop(pos, axis, radius, thickness, colorA, colorB, alpha = 1, opts = {}) {
    radius < 0.3 ||
      alpha <= 0.01 ||
      this.vfx.mesh(
        'loop',
        opts.add !== false,
        pos,
        [radius, clamp01(1 - thickness / radius), radius],
        axis ? quatA.setFromUnitVectors(Y_AXIS, axis) : null,
        colorA,
        colorB,
        alpha,
        {
          mode: 0,
          head: opts.head ?? 9,
          tail: opts.tail ?? -9,
          scroll: opts.scroll ?? 0.8,
          tileU: opts.tileU ?? 1,
          tileV: 1,
          seed: opts.seed ?? 0,
          hot: opts.hot ?? 0.6,
          erode: opts.erode ?? 0,
        },
      );
  }
  decal(pos, radius, cell, colorA, colorB, alpha = 1, opts = {}) {
    (cell === 'splat' && !opts.add && (alpha *= 0.55),
      this.vfx.sprite(
        CELL[cell] ?? 0,
        !!opts.add,
        pos,
        radius * 2,
        (opts.h ?? radius) * 2,
        colorA,
        colorB || colorA,
        alpha,
        opts.rot || 0,
        opts.erode || 0,
        opts.n ? tmpAux.copy(opts.n).setLength(2) : DECAL_NORMAL,
      ));
  }
  glowPool(pos, radius, color, alpha = 0.3) {
    (tmpAux.set(pos.x, 0.5, pos.z),
      this.vfx.sprite(CELL.soft, true, tmpAux, radius * 2, radius * 2, color, color, alpha, 0, 0, DECAL_NORMAL));
  }
  rim(fighter, palette, strength = 0.6, opts = {}) {
    const glowColor = palette[1],
      pale = Math.min(glowColor[0], glowColor[1], glowColor[2]) > 150;
    if ((pale && (strength *= 0.45), strength <= 0.02)) return;
    const centre = this.body(fighter),
      radius = (fighter.radius || 12) * 1.2 * (opts.size || 1),
      height = this.H(fighter) * 0.62 * (opts.size || 1);
    if (
      (this.cards // (round a flat card the shell would show as an egg)
        ? this.bloom(centre, height * 1.3, palette[0], 0.6 * strength)
        : this.shell(centre, [radius, height, radius], palette[1], palette[0], 0.55 * strength, {
            scroll: opts.scroll ?? 1.4,
            erode: 0.25,
            hot: 0.15,
            seed: (fighter.x * 0.01) % 1,
          }),
      opts.light !== false)
    ) {
      const offset = this.toCam(centre, tmpTo).multiplyScalar(-radius * 1.6);
      (tmpMid.copy(centre).add(offset), (tmpMid.y += height * 0.5), this.light(tmpMid, palette[1], 0.8 * strength * (pale ? 0.5 : 1), 70));
    }
  }
  embers(pos, count, palette, life = 70, opts = {}) {
    const origin = pos.clone(),
      spread = opts.spread ?? 10,
      rise = opts.rise ?? 0.32,
      size = opts.size ?? 1.3;
    this.spawn(life, (progress, age, seed) => {
      for (let i = 0; i < count; i++) {
        const delay = this.rnd(seed, i * 4) * 0.35;
        if (progress < delay) continue;
        const local = (progress - delay) / (1 - delay),
          time = local * life * (1 - delay),
          phase = this.rnd(seed, i * 4 + 1) * TAU;
        (tmpDir.set(
          origin.x + this.srnd(seed, i * 4 + 2) * spread + Math.sin(time * 0.08 + phase) * spread * 0.4 * local,
          origin.y + this.rnd(seed, i * 4 + 3) * spread * 0.4 + time * rise * (0.6 + 0.6 * this.rnd(seed, i + 50)),
          origin.z + this.srnd(seed, i * 4 + 5) * spread + Math.cos(time * 0.07 + phase) * spread * 0.4 * local,
        ),
          opts.drift && tmpDir.addScaledVector(opts.drift, time));
        const flicker = 0.65 + 0.35 * Math.sin(time * 0.9 + phase * 3),
          alpha = (local < 0.1 ? local / 0.1 : 1 - (local - 0.1) / 0.9) * flicker,
          emberSize = size * (0.6 + 0.8 * this.rnd(seed, i + 60)) * (1 - local * 0.4);
        this.vfx.sprite(
          CELL.dot,
          true,
          tmpDir,
          emberSize * 2,
          emberSize * 2,
          local < 0.5 ? palette[1] : palette[0],
          local < 0.5 ? palette[0] : palette[3],
          alpha * 0.95,
          0,
          0,
          null,
        );
      }
    });
  }
  /**
   * The hit effect at pos, scaled by the hit's weight: bursts, flares, a shell, rings, a ground wave, speed lines, sparks, shards,
   * light, smoke, embers and a mark on the ground. opts: h (the hit) or w (weight), s (size), dir, user, dark and false to leave
   * out ring, lines, shards, smoke, embers or mark. A second hit on the same target within 10 frames is lighter.
   */
  impact(pos, palette, opts = {}) {
    const hit = opts.h || (opts.w == null ? this.hitAt(pos) : null),
      weight = opts.w ?? this.weight(hit),
      lite = this.lite,
      heavy = weight >= 0.5,
      scale = 0.8 + 0.75 * weight,
      size = (opts.s ?? 1) * scale,
      dir = opts.dir || null,
      target = hit?.t,
      repeat = !!target && (this.lastHit ||= new WeakMap()).get(target) > this.frame - 10;
    target && this.lastHit.set(target, this.frame);
    const density = (repeat ? 0.55 : 1) * (lite ? 0.5 : 1),
      centre = pos.clone(),
      spin = this.rnd(this.serial * 31, 7) * 3,
      ground = vec3(pos.x, 0.6, pos.z),
      seed = this.serial * 131 + 7,
      toCamera = this.toCam(centre),
      hot = opts.dark ? palette[1] : mixColor(palette[2], palette[0], 0.3);
    if (
      (this.spawn(heavy ? 4 : 3, (progress) => {
        (opts.dark
          ? (this.part('burst', centre, 14 * size * (0.75 + 0.45 * progress), palette[3], [8, 4, 16], 0.95 * (1 - progress * 0.4), {
              rot: spin,
            }),
            this.part('burst', centre, 9 * size * (0.75 + 0.45 * progress), palette[1], palette[0], 0.6 * (1 - progress * 0.5), {
              add: true,
              rot: spin + 0.3,
            }))
          : this.part('burst', centre, 13 * size * (0.75 + 0.45 * progress), hot, palette[0], 0.75 * (1 - progress * 0.5), {
              add: true,
              rot: spin,
            }),
          this.bloom(centre, 20 * size, palette[0], 0.26 * (1 - progress)));
      }),
      this.spawn(9, (progress) => {
        (this.flare(
          centre,
          20 * size * (0.5 + 0.9 * easeOut(progress)),
          palette[0],
          palette[3],
          0.7 * (1 - progress * progress),
          spin + 0.4,
        ),
          this.flare(centre, 8 * size * (0.6 + 0.6 * easeOut(progress)), hot, palette[1], 0.5 * (1 - progress), spin + 1.2));
      }),
      this.spawn(13, (progress) =>
        this.shell(centre, 5 * size + 16 * size * easeOut(progress), palette[1], palette[0], 0.42 * (1 - progress) ** 1.5, {
          erode: 0.25 + progress * 0.6,
          scroll: 1.5,
          hot: 0.1,
        }),
      ),
      this.spawn(12, (progress) => {
        const grow = easeOut(progress);
        this.hoop(
          centre,
          toCamera,
          (7 + 24 * grow) * size,
          (2.6 * (1 - progress) + 0.7) * size,
          palette[1],
          palette[0],
          0.9 * (1 - progress) ** 1.3,
          {
            erode: progress * 0.5,
            hot: 0.5,
            scroll: 2,
          },
        );
      }),
      heavy &&
        !repeat &&
        this.spawn(16, (progress, age) => {
          if (age < 2) return;
          const grow = easeOut(progress);
          this.hoop(
            centre,
            toCamera,
            (10 + 38 * grow) * size,
            (1.6 * (1 - progress) + 0.5) * size,
            palette[0],
            palette[3],
            0.75 * (1 - progress) ** 1.2,
            {
              erode: 0.1 + progress * 0.5,
              hot: 0.2,
              scroll: 1.4,
            },
          );
        }),
      opts.ring !== false &&
        this.spawn(20, (progress) => {
          const grow = easeOut(progress),
            radius = 6 + (26 * size + 8) * grow;
          (this.wave(ground, radius, palette[1], palette[0], 0.6 * (1 - progress) ** 1.3, {
            erode: progress * 0.5,
            hot: 0.3,
          }),
            heavy &&
              this.hoop(
                ground,
                null,
                radius * 1.25,
                2 * size * (1 - progress * 0.6),
                palette[0],
                palette[3],
                0.45 * (1 - progress) ** 1.5,
                {
                  erode: progress * 0.4,
                  hot: 0.1,
                },
              ));
        }),
      opts.lines !== false)
    ) {
      const count = Math.max(3, Math.round((5 + 9 * weight) * density)),
        side = vec3().crossVectors(toCamera, Y_AXIS).normalize(),
        up = vec3().crossVectors(side, toCamera).normalize();
      this.spawn(heavy ? 9 : 7, (progress, age, lineSeed) => {
        for (let i = 0; i < count; i++) {
          const angle = ((i + this.rnd(lineSeed, i) * 0.7) / count) * TAU,
            dir2 = tmpTo.copy(side).multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle)),
            distance = (8 + (30 + 22 * weight) * easeOut(progress)) * size * (0.75 + 0.5 * this.rnd(lineSeed, i + 9));
          this.streak(
            tmpMid.copy(centre).addScaledVector(dir2, distance),
            dir2,
            (12 + 14 * weight) * size * (1 - progress * 0.6),
            1.5 * size * (1 - progress * 0.7),
            hot,
            palette[0],
            0.9 * (1 - progress),
          );
        }
      });
    }
    (this.sparks(
      centre,
      Math.max(4, Math.round((8 + 14 * weight) * Math.sqrt(opts.s ?? 1) * density)),
      (3 + 1.6 * weight) * Math.sqrt(size),
      hot,
      palette[1],
      18 + Math.round(8 * weight),
      {
        dir: dir,
        spread: 0.9,
        len: 6 * size,
        w: 1.7,
        grav: 0.14,
        bounce: true,
      },
    ),
      opts.shards !== false &&
        (weight > 0.25 || opts.shards) &&
        this.shards(
          centre,
          Math.max(2, Math.round((4 + 8 * weight) * density)),
          (2.4 + 1.5 * weight) * Math.sqrt(size),
          palette,
          30 + Math.round(16 * weight),
          {
            dir: dir,
            size: 2.4 * Math.sqrt(size),
          },
        ),
      this.spawn(heavy ? 8 : 6, (progress) =>
        this.light(centre, palette[1], (0.75 + 0.3 * weight) * (1 - progress), 85 * Math.sqrt(size) + 20),
      ));
    const user = opts.user || hit?.user;
    if (user && user !== target) {
      const point = this.front(user, 1.1);
      this.spawn(6, (progress) => this.light(point, palette[0], (0.35 + 0.35 * weight) * (1 - progress), 70));
    }
    (opts.smoke !== false &&
      this.billow(
        centre,
        Math.max(2, Math.round((3 + 4 * weight) * (repeat ? 0.6 : 1))),
        5 * size,
        mixColor(palette[3], [90, 90, 96], 0.5),
        [40, 40, 48],
        34 + Math.round(30 * weight),
        7 * size,
        0.32,
        0.5,
        {
          curl: 0.7,
        },
      ),
      opts.embers !== false &&
        weight > 0.2 &&
        this.embers(centre, Math.max(2, Math.round((3 + 6 * weight) * density)), palette, 50 + Math.round(40 * weight), {
          spread: 6 * size,
          size: 0.9 + 0.4 * weight,
        }));
    const low = centre.y - (target ? Math.max(0, target.z || 0) : 0) < 90;
    if (opts.mark !== false && low && (weight > 0.3 || opts.mark) && !repeat) {
      const radius = (8 + 10 * weight) * Math.sqrt(size),
        rotation = this.rnd(seed, 3) * TAU,
        life = 60 + Math.round(60 * weight),
        darkColor = mixColor(palette[3], [18, 14, 14], 0.55);
      this.spawn(life, (progress) => {
        (this.decal(
          ground,
          radius * (0.85 + 0.15 * easeOut(progress * 4)),
          heavy ? 'cracks' : 'splat',
          mixColor(palette[3], [40, 30, 30], 0.4),
          darkColor,
          0.75 * (progress < 0.6 ? 1 : 1 - (progress - 0.6) / 0.4),
          {
            rot: rotation,
            erode: progress * 0.5,
          },
        ),
          progress < 0.45 &&
            this.decal(ground, radius * 0.9, 'soft', palette[0], palette[0], 0.35 * (1 - progress / 0.45), {
              add: true,
            }));
      });
    }
  }
  strikeHit(pos, palette, scale = 1, dir = null, opts = {}) {
    this.impact(pos, palette, {
      ...opts,
      s: scale,
      dir: dir,
    });
  }
  /** Runs fn(progress, age, seed) every frame for life frames, from now (see run()). Returns the seed. */
  spawn(life, fn, seed = this.serial++ * 7919) {
    return (
      this.live.push({
        t0: this.frame,
        life: life,
        fn: fn,
        seed: seed,
        space: this.env.space.k,
        tint: this.env.space.tint,
      }),
      seed
    );
  }
  run() {
    const frame = this.frame;
    this.live = this.live.filter((entry) => frame - entry.t0 < entry.life && frame >= entry.t0);
    for (const entry of this.live) {
      const age = frame - entry.t0;
      try {
        this.env.space.run(entry.space, () => entry.fn(age / entry.life, age, entry.seed), entry.tint);
      } catch (error) {
        this.warned || ((this.warned = true), console.warn('[3d move] spawned', error));
      }
    }
  }
  burst(pos, count, speed, colors, life = 26, opts = {}) {
    const origin = pos.clone(),
      dir = opts.dir?.clone(),
      gravity = opts.grav ?? 0.16,
      size = opts.size ?? 2.4,
      spread = opts.spread ?? 1;
    this.spawn(life, (progress, age, seed) => {
      for (let i = 0; i < count; i++) {
        const angle = this.rnd(seed, i * 5) * Math.PI * 2,
          polar = Math.acos(this.srnd(seed, i * 5 + 1)),
          power = speed * (0.45 + 0.75 * this.rnd(seed, i * 5 + 2));
        (tmpDir.set(
          Math.sin(polar) * Math.cos(angle),
          Math.abs(Math.cos(polar)) * 0.9 + (opts.up ?? 0.25),
          Math.sin(polar) * Math.sin(angle),
        ),
          dir && tmpDir.multiplyScalar(spread).add(dir).normalize());
        const travel = (1 - Math.pow(0.9, age)) / 0.1;
        (tmpMid.copy(origin).addScaledVector(tmpDir, power * travel),
          (tmpMid.y += -gravity * age * age * 0.5),
          tmpMid.y < 0.8 && (tmpMid.y = 0.8));
        const color = colors[Math.floor(this.rnd(seed, i * 5 + 3) * colors.length) % colors.length],
          boxSize = size * (0.6 + 0.8 * this.rnd(seed, i * 5 + 4)) * (opts.shrink === false ? 1 : 1 - progress * progress);
        this.box(tmpMid, boxSize, color, 1 - progress * progress * progress, {
          add: opts.add,
          yaw: angle + age * 0.12,
        });
      }
    });
  }
  shock(pos, from, to, color, life = 20, thickness = 3, additive = true) {
    const origin = pos.clone();
    this.spawn(life, (progress) =>
      this.ring(origin, from + (to - from) * easeOut(progress), thickness * (1 - progress * 0.6), color, 1 - progress * progress, additive),
    );
  }
  flash(pos, radius, color, life = 10, alpha = 1) {
    const origin = pos.clone();
    this.spawn(life, (progress) => this.glow(origin, radius * (0.6 + 0.6 * easeOut(progress)), color, alpha * (1 - progress)));
  }
  pop(pos, radius, color, life = 12, additive = true) {
    const origin = pos.clone();
    this.spawn(life, (progress, age) =>
      this.ball(origin, radius * (0.35 + 0.75 * easeOut(progress)), color, (1 - progress) * (additive ? 0.9 : 1), {
        add: additive,
        yaw: age * 0.2,
      }),
    );
  }
  puffs(pos, count, size, color, life = 34, spread = 8, rise = 0.35) {
    const origin = pos.clone();
    this.spawn(life, (progress, age, seed) => {
      for (let i = 0; i < count; i++)
        (tmpDir.set(
          origin.x + this.srnd(seed, i * 3) * spread * (0.4 + progress),
          origin.y + this.rnd(seed, i * 3 + 1) * spread * 0.5 + rise * age,
          origin.z + this.srnd(seed, i * 3 + 2) * spread * (0.4 + progress),
        ),
          this.box(tmpDir, size * (0.7 + 0.9 * progress) * (0.7 + 0.6 * this.rnd(seed, i + 40)), color, 0.75 * (1 - progress), {
            yaw: i + age * 0.03,
          }));
    });
  }
  spikes(pos, count, radius, height, colors, life = 50, opts = {}) {
    const origin = pos.clone();
    ((origin.y = 0),
      this.spawn(life, (progress, age, seed) => {
        const grow = easeOut(age / 7) * (progress > 0.72 ? 1 - ease((progress - 0.72) / 0.28) : 1);
        for (let i = 0; i < count; i++) {
          const angle = this.rnd(seed, i * 4) * Math.PI * 2,
            distance = radius * Math.sqrt(this.rnd(seed, i * 4 + 1)) * (opts.ring ? 0.6 + 0.4 * this.rnd(seed, i * 4 + 1) : 1),
            spikeHeight = height * (0.5 + 0.7 * this.rnd(seed, i * 4 + 2)) * (1 - (0.35 * distance) / Math.max(1, radius));
          (tmpDir.set(origin.x + Math.cos(angle) * distance, 0, origin.z + Math.sin(angle) * distance),
            tmpTo.set(Math.cos(angle) * 0.3 * (opts.lean ?? 1), 1, Math.sin(angle) * 0.3 * (opts.lean ?? 1)).normalize(),
            this.spike(tmpDir, spikeHeight * grow, spikeHeight * (opts.wide ?? 0.36), colors[i % colors.length], 1, {
              dir: tmpTo,
              yaw: angle,
              add: opts.add,
            }));
        }
      }));
  }
  pillar(pos, width, height, color, life = 24, additive = true) {
    const origin = pos.clone();
    this.spawn(life, (progress) => {
      const swell = Math.sin(Math.min(1, progress * 1.2) * Math.PI);
      (tmpDir.set(origin.x, origin.y + height * 0.5 * easeOut(progress * 3), origin.z),
        this.box(tmpDir, [width * swell, height * easeOut(progress * 3), width * swell], color, 0.8 * (1 - progress), {
          add: additive,
          yaw: progress * 2,
        }));
    });
  }
}
export { Kit, SHAPES, TYPE, vec3 as V, ballistic, clamp01, ease, easeOut, hitInfo, hitWeight, mixColor as mixc, paletteOf as pal };
