// Custom 3D moves, set F: Mirror Coat, Drill Run, Freeze-Dry, U-turn, Rain Dance, Electro Ball, Knock Off, Double-Edge, Petal Dance,
// Shell Smash, Eruption, Metal Claw, Water Pulse, Wing Attack, Clanging Scales, Heat Wave, Supersonic, Double Team, Avalanche,
// Bounce, Retaliate, Gyro Ball, Triple Axel, Icicle Crash, Gunk Shot, Lunge, Head Smash, Pain Split, Aqua Jet, Lava Plume, Night
// Daze, Thunder Fang, Spit Up, Pollen Puff and Cosmic Power, mostly built from boxes, spikes, balls and pixel shapes (kit.voxels).
// Who uses it: moves/table.js merges CUSTOM into MOVES3D, but famA–famG, merged after it, define all 35 of these moves again and
// replace them; MOVES3D_V2 leaves this file out. So none of these defs is looked up by moves/index.js.
// Each move is a set of hooks (see moves/index.js: use is the move in progress, with user f, target t, data, seed, age, live, hits).
// Local helpers: rotations (facing, show, roll, yawQuat, pitchQuat, quatToward), after (run once later), sizeOf / near (hit size
// and contact point), impact (the standard hit burst), spikeBurst, slashArc, clawSwipe, groundSlam, circle / boxArc / groundDisc
// (rings), statArrows (stat change arrows), dizzyStars, onUserHurt (recoil), stage snapshots (snapshotStart, stagesChanged),
// readers of the move's 2D visuals (focus, leadingEdge, burstIn2D), userMotion, and two builders: projectile (a thrown body that
// rides on the move's 2D projectile) and dash (a body slam with the user's own rush).
// A palette is [main, light, hot (near white), dark], like the kit's TYPE palettes.

import * as THREE from '/vendor/three/three.bundle.js';
import { V as vec3, pal as paletteOf, clamp01, ease, easeOut, mixc as mixColor } from '/view3d/moves/kit.js';
// A bare import: no binding of arch.js is used here.
import '/view3d/moves/arch.js';
const X_AXIS = new THREE.Vector3(1, 0, 0),
  Y_AXIS = new THREE.Vector3(0, 1, 0),
  Z_AXIS = new THREE.Vector3(0, 0, 1),
  TAU = Math.PI * 2,
  // UP is the same vector as Y_AXIS; UP and DOWN are spike directions.
  UP = new THREE.Vector3(0, 1, 0),
  DOWN = new THREE.Vector3(0, -1, 0),
  WHITE = [255, 255, 255],
  // The palette of a builder's def: opts.colors, else the palette of opts.type, else of the move's own type.
  paletteFor = (opts, use) => opts.colors || paletteOf(opts.type || use.move?.type),
  /**
   * The ground direction (unit, y = 0) from fighter from to fighter to, into out. When the two stand closer than 2 units, from's
   * facing instead. (arch.js's aim does the same from a use.)
   */
  aimAt = (kit, from, to, out = vec3()) => (
    out.set(to.x - from.x, 0, to.y - from.y),
    out.lengthSq() < 4 && kit.fwd(from, out),
    out.normalize()
  ),
  // dir turned a quarter turn on the ground (x, z) -> (-z, x), into out: the sideways direction.
  perp = (dir, out = vec3()) => out.set(-dir.z, 0, dir.x),
  /**
   * A rotation that turns +z to point back against dir laid flat on the ground. A shape drawn in its local x-y plane (an arc,
   * voxels) then stands upright and square to dir.
   */
  facing = (dir) => new THREE.Quaternion().setFromUnitVectors(Z_AXIS, dir.clone().setY(0).normalize().negate()),
  /**
   * Like facing, but the shape's +z is bent toward +z of the world (down the 2D board), so a shape square to a left-right line
   * still turns its face toward world +z. Falls back to world +z when the two nearly cancel.
   */
  show = (dir) => {
    const faceDir = dir
      .clone()
      .setY(0)
      .normalize()
      .negate()
      .add(vec3(0, 0, 0.9));
    return (faceDir.lengthSq() < 0.05 && faceDir.set(0, 0, 1), new THREE.Quaternion().setFromUnitVectors(Z_AXIS, faceDir.normalize()));
  },
  // quat turned by angle (radians) about its own z axis: spins a flat shape in its own plane.
  roll = (quat, angle) => quat.clone().multiply(new THREE.Quaternion().setFromAxisAngle(Z_AXIS, angle)),
  // Rotations by angle (radians) about the world y axis and x axis.
  yawQuat = (angle) => new THREE.Quaternion().setFromAxisAngle(Y_AXIS, angle),
  pitchQuat = (angle) => new THREE.Quaternion().setFromAxisAngle(X_AXIS, angle),
  // The rotation that turns +z to the unit vector dir (a flat shape then faces along dir).
  quatToward = (dir) => new THREE.Quaternion().setFromUnitVectors(Z_AXIS, dir),
  // A quarter turn about x (lays a shape of the x-y plane flat). Not used.
  LIE_FLAT = pitchQuat(Math.PI / 2),
  // Runs fn once, delay frames from now (a kit.spawn timer that lives delay + 3 frames and fires on the first frame past delay).
  after = (kit, delay, fn) => {
    let hasRun = false;
    kit.spawn(delay + 3, (progress, age) => {
      !hasRun && age >= delay && ((hasRun = true), fn());
    });
  },
  // How big the hit effects on a fighter should be: its height (kit.H) over 40, kept within 0.8–1.5.
  sizeOf = (kit, fighter) => Math.max(0.8, Math.min(1.5, kit.H(fighter) / 40)),
  // The point on the target's body that faces the user: its centre moved back along dir (user to target) by 0.85 of its
  // radius. user is not used.
  near = (kit, user, target, dir) => kit.body(target).addScaledVector(dir, -(target.radius || 12) * 0.85),
  // 0 while the move is live, then the frames since it ended over frames (not clamped: 1 or more means the fade is over).
  endProgress = (use, kit, frames = 14) => (use.live ? 0 : (kit.frame - use.ended) / frames),
  // A whole ring of boxes (kit.arc from 0 to TAU, not tapered) in the x-y plane of quat.
  circle = (kit, centre, quat, radius, thickness, color, alpha = 1, additive = false, segments = 8) =>
    kit.arc(centre, quat, radius, 0, TAU, thickness, color, alpha, additive, segments, false),
  // Two axes square to the unit vector dir: [side (dir × up, or +x when dir is vertical), up (dir × side)].
  sideAndUp = (dir) => {
    const side = vec3().crossVectors(dir, Y_AXIS);
    return (side.lengthSq() < 0.01 && side.set(1, 0, 0), side.normalize(), [side, vec3().crossVectors(dir, side)]);
  },
  // hideParticles tests. isBigGlow: glow sprites and big glowing particles (glow × size over 14). isGlow: glow sprites and every
  // glowing particle that is not marked add: false.
  isBigGlow = (particle) =>
    particle.shape === 'glow' || !!(particle.glow && Math.max(particle.size || 0, particle.size1 || 0) * particle.glow > 14),
  isGlow = (particle) => particle.shape === 'glow' || (!!particle.glow && particle.add !== false);
/**
 * The standard hit burst at pos, sized by scale: a solid and an additive pop, a flash, a burst of cubes (opts.cols, else main,
 * light and dark; thrown toward dir when given, opts.up lifts them) and, unless opts.ring is false, a shock ring on the ground.
 */
function impact(kit, pos, palette, scale = 1, dir = null, opts = {}) {
  if (
    (kit.pop(pos, 6.5 * scale, palette[0], 10, false),
    kit.pop(pos, 4 * scale, palette[2], 7),
    kit.flash(pos, 15 * scale, palette[0], 9, 0.4),
    kit.burst(pos, Math.round(10 * scale + 6), 3 * Math.sqrt(scale), opts.cols || [palette[0], palette[1], palette[3]], 28, {
      size: 3.6 * Math.sqrt(scale),
      dir: dir,
      spread: 0.85,
      up: opts.up,
    }),
    opts.ring !== false)
  ) {
    const ground = pos.clone();
    ((ground.y = 0.7), kit.shock(ground, 4, 18 * scale + 8, palette[1], 16, 3, false));
  }
}
/**
 * A star of count spikes bursting out from pos in the x-y plane of quat (angles jittered by seed), alternating colors[0] and
 * colors[1], with a ring of colors[1] widening behind them; it grows and fades over life frames.
 */
function spikeBurst(kit, pos, quat, size, colors, life = 9, count = 7, seed = 1) {
  const origin = pos.clone();
  kit.spawn(life, (progress) => {
    const grow = easeOut(progress),
      alpha = 1 - progress * progress;
    for (let i = 0; i < count; i++) {
      const angle = (i * TAU) / count + kit.rnd(seed, i) * 0.5,
        spikeDir = vec3(Math.cos(angle), Math.sin(angle), 0).applyQuaternion(quat),
        spikeHeight = size * (0.55 + 0.6 * kit.rnd(seed, i + 9)) * (0.4 + 0.6 * grow);
      kit.spike(
        origin.clone().addScaledVector(spikeDir, size * 0.3 * grow),
        spikeHeight,
        size * 0.24 * (1 - progress * 0.6),
        i % 2 ? colors[1] : colors[0],
        alpha,
        {
          dir: spikeDir,
        },
      );
    }
    kit.arc(origin, quat, size * (0.3 + 0.8 * grow), 0, TAU, size * 0.16 * (1 - progress), colors[1], alpha, false, 12, false);
  });
}
/**
 * One slash: a thick arc of colorA with a thin one of colorB just outside it, swept from -1.3 to 1.3 rad round centre in the
 * x-y plane of quat. The tail trails the head and both fade over life frames.
 */
function slashArc(kit, centre, quat, radius, colorA, colorB, life = 10) {
  kit.spawn(life, (progress) => {
    const head = -1.3 + 2.6 * easeOut(progress * 1.7),
      tail = -1.3 + 2.6 * easeOut(Math.max(0, progress * 1.7 - 0.6)),
      alpha = 1 - progress * progress * progress;
    head - tail < 0.05 ||
      (kit.arc(centre, quat, radius, tail, head, radius * 0.46, colorA, alpha, false, 10),
      kit.arc(centre, quat, radius * 1.16, tail, head, radius * 0.16, colorB, alpha, false, 10));
  });
}
/**
 * Claw marks raked through pos: count parallel arcs (radii 0.36 × radius apart, each a palette[0] band with a thin palette[1]
 * core) swept from -1.15 to 1.15 rad over life frames. They stand square to dir, turned tilt about the vertical and rolled by
 * angle; their centre sits radius back from pos so the middle arc passes through it.
 */
function clawSwipe(kit, pos, dir, radius, palette, angle, count = 3, life = 16, tilt = 0.5) {
  const rotation = roll(facing(dir).multiply(yawQuat(tilt)), angle),
    across = vec3(1, 0, 0).applyQuaternion(rotation),
    centre = pos.clone().addScaledVector(across, -radius);
  kit.spawn(life, (progress) => {
    const head = -1.15 + 2.3 * easeOut(progress * 2.6),
      tail = -1.15 + 2.3 * ease((progress - 0.5) / 0.5);
    if (!(head - tail < 0.05))
      for (let i = 0; i < count; i++) {
        const arcRadius = radius * (1 + (i - (count - 1) / 2) * 0.36);
        (kit.arc(centre, rotation, arcRadius, tail, head, radius * 0.34, palette[0], 1, false, 9),
          kit.arc(centre, rotation, arcRadius, tail, head, radius * 0.1, palette[1], 0.8, false, 9));
      }
  });
}
// Three browns for rock bits, and dust.
const ROCK_COLORS = [
    [132, 106, 78],
    [96, 76, 56],
    [170, 146, 112],
  ],
  DUST = [176, 156, 128];
/**
 * The ground breaking under pos: a ring of leaning rock spikes, two shock rings 4 frames apart, dust puffs and a burst of rock
 * cubes, all sized by scale.
 */
function groundSlam(kit, pos, scale = 1) {
  const ground = vec3(pos.x, 0, pos.z);
  kit.spikes(ground, Math.round(8 * scale) + 3, 24 * scale, 11 * scale, ROCK_COLORS, 44, {
    ring: true,
    lean: 1.7,
    wide: 0.5,
  });
  for (let i = 0; i < 2; i++)
    after(kit, i * 4, () => kit.shock(vec3(ground.x, 0.8, ground.z), 8, 44 * scale, ROCK_COLORS[2], 20, 4, false));
  (kit.puffs(vec3(ground.x, 3, ground.z), 7, 5 * scale, DUST, 34, 18 * scale),
    kit.burst(vec3(ground.x, 3, ground.z), 12, 3.4, ROCK_COLORS, 32, {
      size: 3.2,
      up: 1.1,
      grav: 0.2,
    }));
}
/**
 * Finds the move's 2D projectile among use.blobs / use.parts (the def needs track) and returns its board point { x, y } (y as
 * drawn, moved up by height), or null. The same as arch.js's focus. State in use.data: v (the visual followed), last (the last
 * point returned), lost (calls in a row without one). It keeps to the same visual while it is drawn; else it takes the blob
 * nearest the last point (at first the user's body) among those 5–96 px across and roughly round (short side at least 0.42
 * of the long one), but not one more than 80 px from a last point. With no blob, the mean of the young particles (2 frames
 * old or less, not rings), if it is within 70 px of the last point.
 */
function focus(use) {
  const data = use.data,
    user = use.f;
  let blob = data.v ? use.blobs.find((entry) => entry.v === data.v) : null;
  if (!blob) {
    const fromX = data.last?.x ?? user.x,
      fromY = data.last?.y ?? user.y - (user.bodyH || 30) * 0.5;
    let nearest = 1e9;
    for (const candidate of use.blobs) {
      const longSide = Math.max(candidate.w, candidate.h),
        shortSide = Math.min(candidate.w, candidate.h);
      if (longSide < 5 || longSide > 96 || shortSide / longSide < 0.42) continue;
      const distance = Math.hypot(candidate.cx - fromX, candidate.cy - fromY);
      distance < nearest && ((nearest = distance), (blob = candidate));
    }
    blob && data.last && nearest > 80 && (blob = null);
  }
  if (blob)
    return (
      (data.v = blob.v),
      (data.lost = 0),
      (data.last = {
        x: blob.cx,
        y: blob.cy,
      })
    );
  data.v = null;
  let count = 0,
    x = 0,
    y = 0;
  for (const part of use.parts) part.t <= 2 && part.shape !== 'ring' && (count++, (x += part.x), (y += part.y - (part.z || 0)));
  return count && ((x /= count), (y /= count), !data.last || Math.hypot(x - data.last.x, y - data.last.y) < 70)
    ? ((data.lost = 0),
      (data.last = {
        x: x,
        y: y,
      }))
    : ((data.lost = (data.lost || 0) + 1), null);
}
/**
 * The front of the move's 2D visuals on their way to the target (the def needs track), or null: { k, p, w }. Board points are
 * taken as drawn (y moved up by height) and measured along the line from the user's body centre to the target's. It is the
 * blob (150 px across at most) that has got furthest along that line; with no blob, the mean of the 5 particles furthest along
 * (rings left out), if there are at least 3. k is how far along it is (0–1 of the user-target distance), p its 3D point
 * (kit.lift) and w its size (the blob's long side, 16 for particles).
 */
function leadingEdge(use, kit) {
  const user = use.f,
    target = use.t,
    fromX = user.x,
    fromY = user.y - (user.z || 0) - (user.bodyH || 30) * 0.5,
    toX = target.x,
    toY = target.y - (target.z || 0) - (target.bodyH || 30) * 0.5,
    distance = Math.hypot(toX - fromX, toY - fromY) || 1,
    dirX = (toX - fromX) / distance,
    dirY = (toY - fromY) / distance;
  let best = null,
    bestAlong = -1e9;
  for (const blob of use.blobs) {
    if (Math.max(blob.w, blob.h) > 150) continue;
    const along = (blob.cx - fromX) * dirX + (blob.cy - fromY) * dirY;
    along > bestAlong && ((bestAlong = along), (best = blob));
  }
  if (best)
    return {
      k: clamp01(bestAlong / distance),
      p: kit.lift(best.cx, best.cy),
      w: Math.max(best.w, best.h),
    };
  const ranked = [];
  for (const part of use.parts)
    part.shape !== 'ring' && ranked.push([(part.x - fromX) * dirX + (part.y - (part.z || 0) - fromY) * dirY, part]);
  if (ranked.length < 3) return null;
  ranked.sort((a, b) => b[0] - a[0]);
  const count = Math.min(5, ranked.length);
  let sumX = 0,
    sumY = 0,
    sumAlong = 0;
  for (let i = 0; i < count; i++) ((sumX += ranked[i][1].x), (sumY += ranked[i][1].y - (ranked[i][1].z || 0)), (sumAlong += ranked[i][0]));
  return {
    k: clamp01(sumAlong / count / distance),
    p: kit.lift(sumX / count, sumY / count),
    w: 16,
  };
}
/**
 * How the user moved since the last call (keep calling it every frame; it keeps px, py, pz and dir in use.data): { sp (board
 * distance moved), vy (change of height, z), hot (it moved more than 1.5 and less than 60 px: a rush, not a teleport), dir (the
 * ground direction of the last hot move, else toward the target) }.
 */
function userMotion(use, kit) {
  const data = use.data,
    user = use.f,
    dx = user.x - (data.px ?? user.x),
    dy = user.y - (data.py ?? user.y),
    dz = (user.z || 0) - (data.pz ?? (user.z || 0)),
    speed = Math.hypot(dx, dy);
  return (
    (data.px = user.x),
    (data.py = user.y),
    (data.pz = user.z || 0),
    speed > 1.5 && speed < 60 && (data.dir = vec3(dx / speed, 0, dy / speed)),
    {
      sp: speed,
      vy: dz,
      hot: speed > 1.5 && speed < 60,
      dir: data.dir || aimAt(kit, user, use.t),
    }
  );
}
/**
 * A level arc of count boxes round centre (at centre's height) from angle from to angle to (radians, in the ground plane): each
 * box is width across the arc (thinner toward the ends when taper), height tall and long enough to close the gaps.
 */
function boxArc(kit, centre, radius, from, to, width, height, color, alpha = 1, additive = false, count = 9, taper = true) {
  for (let i = 0; i < count; i++) {
    const angle = from + ((to - from) * (i + 0.5)) / count,
      share = (i + 0.5) / count,
      boxWidth = taper ? width * Math.sin(share * Math.PI) ** 0.6 : width,
      boxLength = (Math.abs(to - from) / count) * radius * 1.2;
    kit.box(
      vec3(centre.x + Math.cos(angle) * radius, centre.y, centre.z + Math.sin(angle) * radius),
      [Math.max(0.5, boxWidth), height, boxLength],
      color,
      alpha,
      {
        add: additive,
        yaw: -angle,
      },
    );
  }
}
// A flat disc on the ground under pos (a ground ring sprite 0.94 of its radius thick), at height (stacked discs use different
// heights to sit on top of each other).
const groundDisc = (kit, pos, radius, color, alpha = 1, height = 0.8) =>
    kit.ring(vec3(pos.x, height, pos.z), radius, radius * 0.94, color, alpha, false),
  // Arrow colours for a stat going up (red-orange) and down (blue).
  STAT_UP_COLOR = [255, 110, 70],
  STAT_DOWN_COLOR = [110, 160, 255];
/**
 * Stat change arrows, delay frames from now: count pixel arrows side by side (along quat's x) at the fighter, rising from its
 * middle to above its head over life frames, or pointing down and sinking when down. They follow the fighter and fade over
 * the last 40%. color overrides the up and down colours.
 */
function statArrows(kit, fighter, quat, down, count = 3, delay = 0, color = null, size = 1.8, life = 28) {
  after(kit, delay, () =>
    kit.spawn(life, (progress) => {
      const body = kit.body(fighter),
        height = kit.H(fighter),
        alpha = progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1;
      for (let i = 0; i < count; i++) {
        const offset = (i - (count - 1) / 2) * 5.6 * size,
          pos = body
            .clone()
            .addScaledVector(vec3(1, 0, 0).applyQuaternion(quat), offset)
            .add(
              vec3(
                0,
                height * 0.35 + (down ? -1 : 1) * (height * 0.7 * easeOut(progress) - Math.abs(offset) * 0.3) + (down ? height * 0.7 : 0),
                0,
              ),
            );
        kit.voxels(
          'arrow',
          pos,
          size,
          down ? roll(quat, Math.PI) : quat,
          color || (down ? STAT_DOWN_COLOR : STAT_UP_COLOR),
          alpha,
          false,
          1.2,
        );
      }
    }),
  );
}
// A number that changes when a fighter's stat stages change: each stage times a weight from its name (length + first char code).
// Two changes can cancel out.
const stageSignature = (fighter) => {
    let sum = 0;
    const stages = fighter.stages || {};
    for (const stat in stages) sum += (stages[stat] || 0) * (stat.length + stat.charCodeAt(0));
    return sum;
  },
  // Notes, once per use, the stage signatures (s0 user, ts0 target) and hp (hp0, thp0) of both fighters in use.data.
  snapshotStart = (use) => {
    const data = use.data;
    data.s0 === void 0 &&
      ((data.s0 = stageSignature(use.f)), (data.ts0 = stageSignature(use.t)), (data.hp0 = use.f.hp), (data.thp0 = use.t.hp));
  },
  // Whether fighter's (the user's or the target's) stat stages changed since snapshotStart.
  stagesChanged = (use, fighter) => use.data.s0 !== void 0 && stageSignature(fighter) !== (fighter === use.f ? use.data.s0 : use.data.ts0);
/**
 * Runs fn once if, within life frames from now, the user's hp drops more than 0.5 below use.data.hpPrev (the hp the dash
 * builder notes every frame; the current hp without it): the recoil of Double-Edge and Head Smash.
 */
function onUserHurt(kit, use, fn, life = 40) {
  const user = use.f,
    hpBefore = use.data.hpPrev ?? user.hp;
  let fired = false;
  kit.spawn(life, () => {
    !fired && user.hp < hpBefore - 0.5 && ((fired = true), fn());
  });
}
// Yellow, light yellow and dark orange.
const STAR_COLORS = [
  [255, 204, 40],
  [255, 236, 150],
  [226, 140, 20],
];
/**
 * Confusion over a fighter's head for life frames: three pixel stars (turned by quat) circling 9 above its head, and an arc of
 * boxes turning the other way on the same circle; all fade over the last 30%.
 */
function dizzyStars(kit, fighter, quat, life = 46) {
  kit.spawn(life, (progress, age) => {
    const centre = kit.head(fighter).add(vec3(0, 9, 0)),
      alpha = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1,
      radius = (fighter.radius || 12) * 0.9 + 4;
    for (let i = 0; i < 3; i++) {
      const angle = age * 0.26 + (i * TAU) / 3;
      kit.voxels(
        'star',
        vec3(centre.x + Math.cos(angle) * radius, centre.y + Math.sin(angle * 2) * 1.5, centre.z + Math.sin(angle) * radius),
        1.5,
        quat,
        STAR_COLORS[i % 2],
        alpha,
        false,
        1.4,
      );
    }
    boxArc(kit, centre, radius, -age * 0.26, -age * 0.26 + 4.4, 2.6, 1.4, STAR_COLORS[2], alpha, false, 9);
  });
}
/**
 * Builds a projectile that rides on the move's own 2D projectile (found by focus; track is on). While the 2D projectile is
 * within the user's radius + 18 px of the user's body it charges, growing from 0.35 to full size over 16 frames; then it
 * flies. Its body is drawn by opts.ball every frame; while charging opts.charge (default: six cubes spiralling in), while
 * flying opts.trail (default: a shrinking cube left behind each frame). If the projectile is lost for more than 6 frames in
 * flight, opts.miss (default: a small impact) plays where it was last. Each hit: opts.hit (default: an impact thrown away
 * from the user), then the projectile is done, or with opts.multi it starts looking for the next one.
 * opts: colors / type, r (radius, 7), glare (keep the 2D glow particles; else big glows are hidden), ball(kit, pos, size,
 * frame, palette, state, use, dir), charge(kit, pos, size, frame, palette, use), trail(kit, pos, size, frame, palette, use,
 * dir), miss(kit, pos, palette), hit(use, kit, hit, palette, body, dir, scale), multi. dir is the ground direction from the
 * user to the target, scale is sizeOf the target. State in use.data: st ('charge', 'fly' or 'done'), pos, and focus's.
 * No move here passes glare, charge or multi.
 */
const projectile = (opts = {}) => ({
    track: true,
    hideParticles: opts.glare ? null : isBigGlow,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        palette = paletteFor(opts, use),
        frame = kit.frame,
        radius = opts.r || 7,
        dir = aimAt(kit, user, use.t);
      if (data.st === 'done') return;
      const tracked = focus(use);
      if (!tracked) {
        data.st === 'fly' &&
          data.lost > 6 &&
          data.pos &&
          (opts.miss ? opts.miss(kit, data.pos, palette) : impact(kit, data.pos, palette, 0.8), (data.st = 'done'));
        return;
      }
      const goal = kit.lift(tracked.x, tracked.y);
      data.pos = data.pos ? data.pos.lerp(goal, 0.7) : goal;
      const pos = data.pos;
      (data.st || (data.st = 'charge'),
        data.st === 'charge' &&
          Math.hypot(tracked.x - user.x, tracked.y - (user.y - (user.bodyH || 30) * 0.5)) > (user.radius || 12) + 18 &&
          (data.st = 'fly'));
      const size = radius * (data.st === 'charge' ? 0.35 + 0.65 * Math.min(1, use.age / 16) : 1);
      if ((opts.ball(kit, pos, size, frame, palette, data.st, use, dir), data.st === 'charge')) {
        if (opts.charge) opts.charge(kit, pos, size, frame, palette, use);
        else
          for (let i = 0; i < 6; i++) {
            const angle = i * 1.05 + frame * 0.2,
              distance = size * (3.2 - 2.4 * ((frame * 0.07 + i * 0.17) % 1));
            kit.box(
              pos.clone().add(vec3(Math.cos(angle) * distance, Math.sin(angle * 1.4) * distance * 0.5, Math.sin(angle) * distance)),
              1.7,
              palette[i % 2 ? 1 : 2],
              0.9,
            );
          }
      } else if (opts.trail) opts.trail(kit, pos, size, frame, palette, use, dir);
      else {
        const from = pos.clone(),
          color = frame % 2 ? palette[1] : palette[0];
        kit.spawn(13, (progress) =>
          kit.box(from, size * 0.85 * (1 - progress), color, 0.85 * (1 - progress), {
            yaw: progress * 3,
          }),
        );
      }
    },
    hit(use, kit, hit) {
      const data = use.data,
        palette = paletteFor(opts, use),
        target = hit.t,
        dir = aimAt(kit, use.f, target),
        body = kit.body(target),
        scale = sizeOf(kit, target);
      (opts.hit ? opts.hit(use, kit, hit, palette, body, dir, scale) : impact(kit, body, palette, 1.4 * scale, dir),
        opts.multi ? ((data.v = null), (data.last = null), (data.pos = null), (data.st = null)) : (data.st = 'done'));
    },
  }),
  /**
   * Builds a body slam that rides on the user's own 2D rush (its movement, see userMotion). While the move is live and the
   * user stands still before the first hit, a ring closes in at its feet (unless opts.gather is false); while it rushes, six
   * speed streaks trail behind its body (unless opts.streaks is false). opts.aura(use, kit, body, motion, palette, grow) adds
   * the move's own look every live frame (grow: 0–1 over the first 6 frames). Each hit: an impact at the side of the target
   * that faces the user, scaled by opts.size (1.5) × sizeOf, groundSlam under the target with opts.slam, then
   * opts.onHit(use, kit, hit, palette, contact, dir, scale). The 2D glow particles are hidden (only the big ones with
   * opts.keepHalo). Every frame it notes the user's hp in use.data.hpPrev for onUserHurt. No move here passes gather or
   * keepHalo.
   */
  dash = (opts = {}) => ({
    hideParticles: opts.keepHalo ? isBigGlow : isGlow,
    frame(use, kit) {
      const motion = userMotion(use, kit);
      if (((use.data.hpPrev = use.f.hp), !use.live)) return;
      const user = use.f,
        palette = paletteFor(opts, use),
        frame = kit.frame,
        body = kit.body(user),
        height = kit.H(user),
        radius = user.radius || 12,
        grow = Math.min(1, use.age / 6),
        dir = motion.dir,
        side = perp(dir);
      if (!motion.hot && !use.hits.length && opts.gather !== false) {
        const phase = (use.age * 0.06) % 1;
        kit.ring(kit.feet(user).setY(0.8), radius * (2.2 - 1.2 * phase), 2.6, palette[1], 0.8 * grow * phase, false);
      }
      if ((opts.aura && opts.aura(use, kit, body, motion, palette, grow), motion.hot && opts.streaks !== false))
        for (let i = 0; i < 6; i++) {
          const sideOffset = kit.srnd(frame, i) * radius * 1.2,
            rise = kit.srnd(frame, i + 9) * height * 0.4,
            length = 16 + 26 * kit.rnd(frame, i + 20),
            start = body
              .clone()
              .addScaledVector(side, sideOffset)
              .add(vec3(0, rise, 0))
              .addScaledVector(dir, -radius);
          kit.bar(start, start.clone().addScaledVector(dir, -length), 1.7, palette[i % 2 ? 1 : 0], 0.85);
        }
    },
    hit(use, kit, hit) {
      const palette = paletteFor(opts, use),
        target = hit.t,
        dir = aimAt(kit, use.f, target),
        contact = kit.body(target).addScaledVector(dir, -(target.radius || 12) * 0.7),
        scale = (opts.size || 1.5) * sizeOf(kit, target);
      (impact(kit, contact, palette, scale, dir),
        opts.slam && groundSlam(kit, kit.feet(target), scale * 0.6),
        opts.onHit && opts.onHit(use, kit, hit, palette, contact, dir, scale));
    },
  }),
  // Mirror Coat: seven rainbow colours (red to violet), the mirror's palette (pale blue glass, light, white, dark blue frame)
  // and the psychic palette for its hit.
  RAINBOW = [
    [255, 90, 90],
    [255, 170, 60],
    [255, 236, 90],
    [110, 230, 120],
    [90, 190, 255],
    [130, 110, 255],
    [226, 120, 255],
  ],
  MIRROR_COLORS = [
    [176, 210, 250],
    [226, 240, 255],
    [255, 255, 255],
    [110, 130, 200],
  ],
  PSYCHIC = paletteOf('psychic'),
  // Where the mirror stands: the fighter's body moved along dir by its radius + 12.
  inFront = (kit, fighter, dir) => kit.body(fighter).addScaledVector(dir, (fighter.radius || 12) + 12);
/**
 * The mirror for one frame, upright in the x-y plane of quat: a glass pane (pale blue, whiter with shine 0–1), a column of
 * seven rainbow blocks down each side (the colours step every 4 frames), dark bars along the top and bottom, and two white
 * glints sweeping across the glass every ~29 frames (drawn only over its middle).
 */
function drawMirror(kit, centre, quat, width, height, frame, alpha, shine = 0) {
  const across = vec3(1, 0, 0).applyQuaternion(quat),
    upAxis = vec3(0, 1, 0).applyQuaternion(quat),
    normal = vec3(0, 0, 1).applyQuaternion(quat);
  kit.box(centre, [width, height, 1.6], mixColor(MIRROR_COLORS[0], MIRROR_COLORS[2], shine), alpha, {
    q: quat,
  });
  for (let i = 0; i < 7; i++) {
    const offset = ((i - 3) * height) / 7,
      color = RAINBOW[(i + (frame >> 2)) % 7];
    for (const side of [-1, 1])
      kit.box(
        centre
          .clone()
          .addScaledVector(across, side * (width / 2 + 1.4))
          .addScaledVector(upAxis, offset),
        [3.2, height / 7 + 0.2, 3.4],
        color,
        alpha,
        {
          q: quat,
        },
      );
  }
  for (const side of [-1, 1])
    kit.box(centre.clone().addScaledVector(upAxis, side * (height / 2 + 1.4)), [width + 6, 3.2, 3.4], MIRROR_COLORS[3], alpha, {
      q: quat,
    });
  const sweep = (((frame * 0.035) % 1) - 0.5) * width * 1.5,
    glintQuat = roll(quat, 0.5);
  for (const gap of [0, width * 0.2]) {
    const glintX = sweep + gap;
    Math.abs(glintX) < width * 0.34 &&
      kit.box(
        centre.clone().addScaledVector(across, glintX).addScaledVector(normal, 1.3),
        [gap ? 1.4 : 2.6, height * 0.62, 0.6],
        MIRROR_COLORS[2],
        alpha,
        {
          q: glintQuat,
        },
      );
  }
}
// Mirror Coat follows the stance the battle keeps on the user while it waits (user.mirrorCoat: { taken (damage taken of its
// kind), broken (hit by the other kind) }; data.mc keeps the last one seen after it is cleared). Before the stance a small
// light cube spins in front of the user. While it is up, a mirror grows there over 6 frames, with a rainbow ring at the
// user's feet. If the stance broke, the mirror shatters once: glass and rainbow bursts and six shards flying out in its
// plane. If it took damage, the mirror swells by a quarter and whitens over 60 frames while rainbow cubes spiral into it;
// from the hit it flashes back to size and fades over 18 frames. If the stance ended with nothing taken, the mirror sinks
// and shrinks away over 9 frames. Each hit: for 18 frames seven rainbow bars in a narrowing ring, with a white core, run from
// the mirror to the target; an impact in rainbow colours and three rainbow shock rings 3 frames apart.
const MIRROR_COAT = {
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame;
      user.mirrorCoat && (data.mc = user.mirrorCoat);
      const coat = data.mc;
      if (!use.live) return;
      const dir = aimAt(kit, user, use.t),
        quat = show(dir),
        centre = inFront(kit, user, dir),
        width = Math.max(18, (user.radius || 12) * 1.8),
        height = Math.max(28, kit.H(user) * 1.05),
        across = vec3(1, 0, 0).applyQuaternion(quat),
        upAxis = vec3(0, 1, 0).applyQuaternion(quat);
      if (user.mirrorCoat) {
        const grow = easeOut(use.age / 6);
        (drawMirror(kit, centre, quat, width * (0.3 + 0.7 * grow), height * grow, frame, 1),
          kit.ring(kit.feet(user).setY(0.8), (user.radius || 12) * 1.7, 2.6, RAINBOW[(frame >> 2) % 7], 0.9, false),
          // data.up: the last frame the stance was up (the sink below starts from it).
          (data.up = frame));
        return;
      }
      if (!coat) {
        kit.box(centre, 2 + Math.sin(frame * 0.5), MIRROR_COLORS[1], 1, {
          yaw: frame * 0.3,
        });
        return;
      }
      if (coat.broken) {
        data.shat ||
          ((data.shat = true),
          kit.burst(centre, 18, 3.6, [MIRROR_COLORS[0], MIRROR_COLORS[1], MIRROR_COLORS[3]], 30, {
            size: 3.4,
            shrink: false,
          }),
          kit.burst(centre, 8, 2.6, RAINBOW, 26, {
            size: 2.4,
          }),
          kit.spawn(12, (progress) => {
            for (let i = 0; i < 6; i++) {
              const angle = i * 1.047 + 0.4,
                shardDir = vec3(Math.cos(angle), Math.sin(angle), 0).applyQuaternion(quat);
              kit.spike(
                centre.clone().addScaledVector(shardDir, 4 + 14 * progress),
                12 * (1 - progress * 0.5),
                5,
                MIRROR_COLORS[1],
                1 - progress,
                {
                  dir: shardDir,
                },
              );
            }
          }));
        return;
      }
      if (coat.taken) {
        if (use.hits.length) {
          const progress = (frame - (data.fired ?? frame)) / 18;
          progress < 1 &&
            drawMirror(
              kit,
              centre,
              quat,
              width * (1.25 - 0.25 * progress),
              height * (1.25 - 0.25 * progress),
              frame,
              1 - progress * progress,
              1 - progress,
            );
          return;
        }
        // data.t1: the first frame of this charge; data.fired (set by hit): the frame of the counter.
        data.t1 ??= frame;
        const charge = Math.min(1, (frame - data.t1) / 60),
          swell = 1 + 0.25 * charge;
        drawMirror(kit, centre, quat, width * swell, height * swell, frame, 1, charge * 0.8);
        for (let i = 0; i < 8; i++) {
          const angle = frame * 0.3 + i * 0.785,
            distance = 40 * (1 - ((frame * 0.05 + i * 0.125) % 1));
          kit.box(
            centre
              .clone()
              .addScaledVector(across, Math.cos(angle) * distance)
              .addScaledVector(upAxis, Math.sin(angle) * distance),
            3,
            RAINBOW[i % 7],
            1,
            {
              yaw: angle,
            },
          );
        }
        kit.glow(centre, 14 + 22 * charge, [230, 220, 255], 0.15 + 0.25 * charge);
        return;
      }
      const progress = (frame - (data.up ?? frame)) / 9;
      progress < 1 &&
        drawMirror(kit, centre.add(vec3(0, -height * 0.4 * progress, 0)), quat, width, height * (1 - progress), frame, 1 - progress);
    },
    hit(use, kit, hit) {
      const data = use.data,
        user = use.f,
        target = hit.t,
        dir = aimAt(kit, user, target),
        mirror = inFront(kit, user, dir),
        body = kit.body(target),
        beamDir = body.clone().sub(mirror).normalize(),
        [side, up] = sideAndUp(beamDir);
      ((data.fired = kit.frame),
        kit.spawn(18, (progress, age) => {
          const alpha = 1 - progress * progress;
          for (let i = 0; i < 7; i++) {
            const angle = (i * TAU) / 7 + age * 0.5,
              radius = 5 * (1 - progress) + 1.5,
              offset = side
                .clone()
                .multiplyScalar(Math.cos(angle) * radius)
                .addScaledVector(up, Math.sin(angle) * radius);
            kit.bar(mirror.clone().add(offset), body.clone().add(offset), 3.6 * (1 - progress) + 0.8, RAINBOW[i], alpha);
          }
          kit.bar(mirror, body, 2.6, WHITE, alpha);
        }),
        impact(kit, body, PSYCHIC, 1.6 * sizeOf(kit, target), dir, {
          cols: RAINBOW,
        }));
      for (let i = 0; i < 3; i++)
        after(kit, i * 3, () => kit.shock(vec3(body.x, 0.8, body.z), 6, 40 + i * 12, RAINBOW[i * 2], 18, 3.5, false));
    },
  },
  // Drill Run: sand, light sand, brown and dark brown.
  DRILL_COLORS = [
    [206, 178, 124],
    [244, 226, 180],
    [136, 104, 66],
    [84, 62, 40],
  ];
/**
 * A drill for one frame, pointing along dir with its point at tip: five stacked blocks narrowing toward the point over the
 * first 0.72 of length, a spike for the point, seven light cubes winding round it like a thread and a dark ring at its base.
 * Everything turns with frame.
 */
function drawDrill(kit, tip, dir, length, radius, frame, alpha = 1) {
  const base = tip.clone().addScaledVector(dir, -length),
    [side, up] = sideAndUp(dir),
    tiers = 5,
    tierLength = (length * 0.72) / tiers;
  for (let i = 0; i < tiers; i++) {
    const tierWidth = radius * 2.1 * (1 - i / (tiers + 0.6));
    kit.box(
      base.clone().addScaledVector(dir, tierLength * (i + 0.5)),
      [tierWidth, tierLength * 1.04, tierWidth],
      i % 2 ? DRILL_COLORS[2] : DRILL_COLORS[0],
      alpha,
      {
        dir: dir,
        yaw: frame * 0.7 + i * 0.55,
      },
    );
  }
  kit.spike(base.clone().addScaledVector(dir, tierLength * tiers), length * 0.3, radius * 0.7, DRILL_COLORS[1], alpha, {
    dir: dir,
    yaw: frame * 0.7,
  });
  for (let i = 0; i < 7; i++) {
    const share = i / 7,
      angle = frame * 0.7 + share * 8,
      spiralRadius = radius * 1.12 * (1 - share * 0.8) + 0.8;
    kit.box(
      base
        .clone()
        .addScaledVector(dir, length * 0.72 * share)
        .addScaledVector(side, Math.cos(angle) * spiralRadius)
        .addScaledVector(up, Math.sin(angle) * spiralRadius),
      radius * 0.5 * (1.1 - share * 0.6),
      DRILL_COLORS[1],
      alpha,
      {
        yaw: angle,
        pitch: angle,
      },
    );
  }
  circle(kit, base, roll(quatToward(dir), -frame * 0.5), radius * 1.2, 3.4, DRILL_COLORS[3], alpha, false, 8);
}
// Drill Run (away: the move stays live while the user is hidden). While the user is away or underground, rocks tumble over its
// spot and a drill point pokes out of the ground, leaning its way, with dust every 3 frames. Above ground a spinning drill
// points from its body along its rush (at the target when it stands still), until 6 frames after the first hit; while it
// rushes, rock bits kick back from its feet every other frame and each frame leaves a flat block that flattens over 30 frames;
// standing still, a ring spreads from its feet. Each hit: a sandy impact, ten cubes spiralling out from the contact point over
// 16 frames, and groundSlam under the target. The 2D glow particles are hidden.
const DRILL_RUN = {
    away: true,
    hideParticles: isGlow,
    frame(use, kit) {
      const motion = userMotion(use, kit);
      if (!use.live) return;
      const user = use.f,
        frame = kit.frame,
        radius = user.radius || 12,
        dir = motion.hot ? motion.dir : aimAt(kit, user, use.t),
        drillLength = Math.max(22, radius * 1.8),
        grow = Math.min(1, use.age / 5);
      if (use.away || user.underground) {
        const ground = vec3(user.x, 0, user.y);
        for (let i = 0; i < 7; i++) {
          const angle = i * 0.9 + (frame >> 1) * 0.7,
            distance = radius * 0.9 * kit.rnd(frame >> 2, i);
          kit.box(
            vec3(ground.x + Math.cos(angle) * distance, 1.5 + 3.5 * kit.rnd(frame >> 1, i + 9), ground.z + Math.sin(angle) * distance),
            5 + 3 * kit.rnd(use.seed, i),
            ROCK_COLORS[i % 3],
            1,
            {
              yaw: angle,
            },
          );
        }
        (kit.spike(ground.clone().addScaledVector(dir, radius * 0.5), 12 + 3 * Math.sin(frame), 11, DRILL_COLORS[0], 1, {
          dir: vec3(dir.x * 0.7, 0.7, dir.z * 0.7).normalize(),
          yaw: frame * 0.7,
        }),
          frame % 3 === 0 && kit.puffs(ground.clone().setY(2), 2, 4, DUST, 22, 8));
        return;
      }
      const body = kit.body(user),
        tip = body.clone().addScaledVector(dir, radius * 0.9 + drillLength);
      (use.hits.length && frame - use.hits[0].at > 6) || drawDrill(kit, tip, dir, drillLength, Math.max(7, radius * 0.62), frame, grow);
      const feet = kit.feet(user).setY(0.8);
      if (motion.hot) {
        frame % 2 === 0 &&
          kit.burst(feet.clone().setY(2), 3, 2.6, ROCK_COLORS, 20, {
            size: 3.4,
            dir: dir.clone().negate().setY(0.7).normalize(),
            spread: 0.6,
          });
        const markPos = vec3(feet.x, 1.2, feet.z),
          markYaw = frame;
        kit.spawn(30, (progress) =>
          kit.box(markPos, [6, 2.4 * (1 - progress), 6], ROCK_COLORS[1], 1, {
            yaw: markYaw,
          }),
        );
      } else {
        const phase = (use.age * 0.07) % 1;
        kit.ring(feet, radius * (1 + 1.2 * phase), 2.6, DRILL_COLORS[0], 0.8 * (1 - phase), false);
      }
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aimAt(kit, user, target),
        contact = near(kit, user, target, dir),
        scale = sizeOf(kit, target),
        [side, up] = sideAndUp(dir);
      (impact(kit, contact, [DRILL_COLORS[0], DRILL_COLORS[1], DRILL_COLORS[1], DRILL_COLORS[2]], 1.3 * scale, dir),
        kit.spawn(16, (progress, age) => {
          for (let i = 0; i < 10; i++) {
            const angle = i * 0.628 + age * 0.6,
              spread = (6 + 26 * easeOut(progress)) * scale;
            kit.box(
              contact
                .clone()
                .addScaledVector(side, Math.cos(angle) * spread)
                .addScaledVector(up, Math.sin(angle) * spread)
                .addScaledVector(dir, -8 * progress),
              3.6 * (1 - progress * 0.6),
              i % 2 ? DRILL_COLORS[0] : DRILL_COLORS[2],
              1 - progress * progress,
              {
                yaw: angle,
              },
            );
          }
        }),
        groundSlam(kit, kit.feet(target), 0.6 * scale));
    },
  },
  // Freeze-Dry (and Triple Axel, Icicle Crash): the ice palette and three frost whites.
  ICE = paletteOf('ice'),
  FROST_COLORS = [
    [236, 246, 255],
    [200, 232, 255],
    [255, 255, 255],
  ];
// A snowflake: three bars crossed 60° apart, turned turn × 0.06 rad about the vertical.
function drawSnowflake(kit, pos, size, turn, alpha = 1, color = WHITE) {
  for (let i = 0; i < 3; i++)
    kit.box(pos, [size * 2.4, size * 0.4, size * 0.4], color, alpha, {
      yaw: turn * 0.06,
      roll: i * 1.047,
    });
}
// Freeze-Dry: a cone of frost from the user's head to the target's body that reaches as far as the move's 2D visuals have got
// (leadingEdge; data.k only grows and is 1 after a hit). Until it starts, five frost cubes circle the user's head. The cone is
// 46 bits (every fifth a snowflake) streaming along it at their own speeds, wider and bigger toward the target and fading at
// its front. After the end it stays where it was and fades over 12 frames. Each hit: on even hits ten ice blocks encase the
// target for 40 frames; ice spikes at its feet, frost puffs and an icy burst; on the first hit a snowflake also rises over its
// head for 26 frames.
const FREEZE_DRY = {
    track: true,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        target = use.t,
        frame = kit.frame,
        fade = endProgress(use, kit, 12);
      if (fade >= 1) return;
      const lead = use.live ? leadingEdge(use, kit) : null;
      data.k = Math.max(data.k || 0, lead ? lead.k : 0, use.hits.length ? 1 : 0);
      const from = use.live ? (data.from = kit.head(user)) : data.from,
        to = use.live ? (data.to = kit.body(target)) : data.to;
      if (!from || !to) return;
      if (data.k < 0.06) {
        if (use.live)
          for (let i = 0; i < 5; i++) {
            const angle = frame * 0.3 + i * 1.257;
            kit.box(
              from.clone().add(vec3(Math.cos(angle) * 7, Math.sin(angle * 1.3) * 4, Math.sin(angle) * 7)),
              2.6,
              FROST_COLORS[i % 3],
              1,
              {
                yaw: angle,
              },
            );
          }
        return;
      }
      const dir = to.clone().sub(from),
        distance = dir.length() || 1;
      dir.multiplyScalar(1 / distance);
      const reach = (distance + 14) * Math.min(1, data.k + 0.14),
        [side, up] = sideAndUp(dir),
        count = 46,
        alpha = 1 - fade;
      for (let i = 0; i < count; i++) {
        const along = ((i * reach) / count + frame * 3.2 * (0.7 + 0.6 * kit.rnd(use.seed, i))) % reach,
          share = along / distance,
          spread = along * 0.3 * Math.sqrt(kit.rnd(use.seed, i + 300)),
          angle = kit.rnd(use.seed, i + 600) * TAU + frame * 0.05,
          pos = from
            .clone()
            .addScaledVector(dir, along)
            .addScaledVector(side, Math.cos(angle) * spread)
            .addScaledVector(up, Math.sin(angle) * spread);
        pos.y < 1.5 && (pos.y = 1.5);
        const size = (2.4 + 5 * share) * (0.7 + 0.6 * kit.rnd(use.seed, i + 900)),
          bitAlpha = alpha * Math.min(1, 3 * (1 - along / reach));
        i % 5 === 0
          ? drawSnowflake(kit, pos, size * 0.8, frame * 3 + i * 40, bitAlpha, ICE[0])
          : kit.box(pos, size, FROST_COLORS[i % 3], bitAlpha * (i % 3 === 1 ? 0.75 : 0.9), {
              yaw: angle + frame * 0.08,
              pitch: i,
            });
      }
    },
    hit(use, kit, hit) {
      const target = hit.t,
        body = kit.body(target),
        radius = target.radius || 12,
        height = kit.H(target),
        scale = sizeOf(kit, target);
      (hit.n % 2 === 0 &&
        kit.spawn(40, (progress, age, seed) => {
          const alpha = progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1,
            grow = easeOut(age / 5);
          for (let i = 0; i < 10; i++) {
            const angle = i * 0.628 + kit.rnd(seed, i),
              rise = (kit.rnd(seed, i + 20) - 0.5) * height * 0.8;
            kit.box(
              vec3(body.x + Math.cos(angle) * radius * 1.15, body.y + rise, body.z + Math.sin(angle) * radius * 1.15),
              (5 + 4 * kit.rnd(seed, i + 40)) * grow,
              i % 2 ? ICE[1] : ICE[0],
              alpha * 0.85,
              {
                yaw: angle,
                pitch: i,
              },
            );
          }
        }),
        kit.spikes(kit.feet(target), 6, radius * 1.3, height * 0.8, [ICE[1], ICE[2], ICE[0]], 46, {
          lean: 1.2,
          ring: true,
          wide: 0.3,
        }),
        kit.puffs(body, 4, 5 * scale, FROST_COLORS[0], 30, 10),
        kit.burst(body, 8, 2.6, [ICE[1], ICE[0], WHITE], 22, {
          size: 2.6,
        }),
        hit.n === 0 &&
          kit.spawn(26, (progress) =>
            drawSnowflake(
              kit,
              body.clone().add(vec3(0, height * 0.6 + 8 * easeOut(progress), 0)),
              5 * scale * easeOut(progress * 3),
              progress * 30,
              1 - progress * progress,
              ICE[1],
            ),
          ));
    },
  },
  // U-turn (and Lunge): the bug palette and a pixel U-turn arrow (rows padded to the 8 columns of the longest).
  BUG = paletteOf('bug'),
  U_TURN_ARROW = ['.####..', '#....#.', '#....#.', '#..#####', '#...###.', '#....#..'].map((row) => row.padEnd(8, '.')),
  // U-turn: the user's last 44 positions (at mid height) are drawn as a ribbon of bars in two greens that thins and fades over
  // 26 frames, with dark marks on the ground at every third point; it keeps fading after the end. While the user rushes, a
  // spike points ahead of its body; standing still before the first hit, a ring closes in at its feet. Each hit: a slash, an
  // impact and a pixel U-turn arrow rising over the target for 26 frames. The 2D glow particles are hidden.
  U_TURN = {
    hideParticles: isGlow,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame,
        path = (data.path ||= []),
        motion = userMotion(use, kit),
        height = kit.H(user),
        radius = user.radius || 12;
      use.live && (path.push([user.x, Math.max(0, user.z || 0) + height * 0.5, user.y, frame]), path.length > 44 && path.shift());
      for (let i = 1; i < path.length; i++) {
        const prev = path[i - 1],
          point = path[i],
          age = frame - point[3];
        if (age > 26) continue;
        const fade = age / 26;
        Math.hypot(point[0] - prev[0], point[2] - prev[2]) < 0.6 ||
          (kit.bar(
            vec3(prev[0], prev[1], prev[2]),
            vec3(point[0], point[1], point[2]),
            8 * (1 - fade) + 1,
            i % 2 ? BUG[0] : BUG[1],
            1 - fade * fade,
            false,
            4 * (1 - fade) + 0.8,
          ),
          i % 3 === 0 &&
            kit.box(vec3(point[0], 0.9, point[2]), [5 * (1 - fade), 0.8, 5 * (1 - fade)], BUG[3], 0.8 * (1 - fade), {
              yaw: i,
            }));
      }
      if (!use.live) return;
      const body = kit.body(user);
      if (motion.hot)
        kit.spike(body.clone().addScaledVector(motion.dir, radius * 0.9), 13, 10, BUG[1], 1, {
          dir: motion.dir,
          yaw: 0.785,
        });
      else if (!use.hits.length) {
        const phase = (use.age * 0.07) % 1;
        kit.ring(kit.feet(user).setY(0.8), radius * (2 - phase), 2.6, BUG[0], 0.8 * phase, false);
      }
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aimAt(kit, user, target),
        contact = near(kit, user, target, dir),
        scale = sizeOf(kit, target),
        quat = show(dir);
      (slashArc(kit, contact, roll(facing(dir), 0.8), kit.H(target) * 0.6, BUG[0], BUG[2], 10),
        impact(kit, contact, BUG, 1.1 * scale, dir),
        kit.spawn(26, (progress) => {
          const pos = kit.body(target).add(vec3(0, kit.H(target) * 0.75 + 8 * easeOut(progress * 2), 0)),
            alpha = progress > 0.65 ? 1 - (progress - 0.65) / 0.35 : 1,
            grow = 0.5 + 0.5 * easeOut(progress * 3);
          (kit.voxels(U_TURN_ARROW, pos, 2.4 * scale * grow, quat, BUG[1], alpha, false, 1.4),
            kit.voxels(U_TURN_ARROW, pos, 1.5 * scale * grow, quat, BUG[3], alpha, false, 2.4));
        }));
    },
  },
  // Rain Dance (and Water Pulse, Aqua Jet): the water palette, and storm cloud greys (three lump shades and a dark base).
  WATER = paletteOf('water'),
  CLOUD_COLORS = [
    [50, 62, 100],
    [72, 88, 132],
    [104, 124, 170],
    [30, 38, 66],
  ];
/**
 * A storm cloud of size centred at centre: nine lumpy blocks (the first in the middle, the rest round it at seeded distances,
 * bobbing with frame), a dark slab under them and a thin blue underside.
 */
function drawCloud(kit, centre, size, frame, seed, alpha = 1) {
  for (let i = 0; i < 9; i++) {
    // Two seeded random numbers per lump.
    const randomA = kit.rnd(seed, i),
      randomB = kit.rnd(seed, i + 20),
      angle = i * 0.7,
      distance = i ? size * (0.35 + 0.5 * randomA) : 0;
    kit.box(
      vec3(
        centre.x + Math.cos(angle) * distance,
        centre.y + (randomB - 0.5) * size * 0.22 + Math.sin(frame * 0.08 + i) * 0.8,
        centre.z + Math.sin(angle) * distance * 0.7,
      ),
      [size * (0.5 + 0.3 * randomB), size * (0.3 + 0.16 * randomA), size * (0.45 + 0.25 * randomA)],
      CLOUD_COLORS[i % 3],
      alpha,
      {
        yaw: 0,
      },
    );
  }
  (kit.box(vec3(centre.x, centre.y - size * 0.2, centre.z), [size * 1.5, size * 0.14, size * 1.05], CLOUD_COLORS[3], alpha),
    kit.box(vec3(centre.x, centre.y - size * 0.29, centre.z), [size * 1.3, size * 0.05, size * 0.9], WATER[1], alpha));
}
// Rain Dance: a storm cloud grows over the user's head over 14 frames and rains: 26 drops fall from it, each splashing a small
// ring on the ground near the end of its fall. Two rings lie at the user's feet, and while the move is live three pixel water
// drops circle the user. After the end the cloud stays over the last spot (data.g), swells, rises and fades over 22 frames;
// the end itself sends two shock rings out from the user's feet, 5 frames apart.
const RAIN_DANCE = {
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame,
        fade = endProgress(use, kit, 22);
      if (fade >= 1) return;
      const feet = use.live ? (data.g = kit.feet(user)) : data.g;
      if (!feet) return;
      const height = kit.H(user),
        radius = user.radius || 12,
        grow = easeOut(use.age / 14),
        alpha = Math.min(1, use.age / 8) * (1 - fade),
        size = (32 + radius * 0.8) * (0.4 + 0.6 * grow) * (1 + fade * 1.6),
        cloudY = feet.y + height + 13 + 4 * grow + fade * 24,
        cloud = vec3(feet.x, cloudY, feet.z);
      drawCloud(kit, cloud, size, frame, use.seed, alpha);
      for (let i = 0; i < 26; i++) {
        const randomX = kit.rnd(use.seed, i + 50),
          randomZ = kit.rnd(use.seed, i + 80),
          x = cloud.x + (randomX - 0.5) * size * 1.4,
          z = cloud.z + (randomZ - 0.5) * size,
          top = cloudY - 4,
          dropY = top - ((frame * 4.2 * (0.8 + 0.4 * randomX) + randomZ * top) % top);
        (kit.box(vec3(x, dropY, z), [1.9, 10, 1.9], i % 3 ? WATER[0] : WATER[1], alpha * 0.95),
          dropY < 9 && kit.ring(vec3(x, 0.8, z), 3 + (9 - dropY) * 0.7, 1.8, WATER[1], alpha * 0.9, false));
      }
      for (let i = 0; i < 2; i++) kit.ring(vec3(feet.x, 0.8, feet.z), size * (0.45 + 0.4 * i), 3.4, WATER[i ? 0 : 3], alpha * 0.8, false);
      if (use.live)
        for (let i = 0; i < 3; i++) {
          const angle = frame * 0.16 + (i * TAU) / 3,
            dropPos = vec3(
              feet.x + Math.cos(angle) * (radius * 1.6 + 10),
              feet.y + height * 0.5 + Math.sin(frame * 0.2 + i * 2) * 5,
              feet.z + Math.sin(angle) * (radius * 1.6 + 10),
            );
          (kit.voxels('drop', dropPos, 2.5, show(aimAt(kit, user, use.t)), WATER[0], alpha, false, 1.4),
            kit.voxels('drop', dropPos, 1.5, show(aimAt(kit, user, use.t)), WATER[2], alpha, false, 2.4));
        }
    },
    end(use, kit) {
      const feet = kit.feet(use.f).setY(0.8);
      for (let i = 0; i < 2; i++) after(kit, i * 5, () => kit.shock(feet, 8, 70, WATER[1], 24, 4, false));
    },
  },
  // Electro Ball (and Thunder Fang): yellow, light yellow, near white and dark orange.
  ELECTRIC_COLORS = [
    [255, 214, 30],
    [255, 240, 120],
    [255, 255, 230],
    [220, 130, 0],
  ],
  // count small crackling bolts (near white and yellow) from pos out to reach, in directions picked by seed.
  sparkBolts = (kit, pos, reach, seed, count = 3, width = 1.5, alpha = 1) => {
    for (let i = 0; i < count; i++) {
      const angle = kit.rnd(seed, i) * TAU;
      kit.bolt(
        pos,
        pos.clone().add(vec3(Math.cos(angle) * reach, kit.srnd(seed, i + 4) * reach, Math.sin(angle) * reach)),
        width,
        ELECTRIC_COLORS[i % 2 ? 0 : 2],
        alpha,
        seed * 3 + i,
        reach * 0.22,
        4,
        false,
      );
    }
  },
  // Electro Ball: a projectile. The ball is a yellow core and a near white inner core spinning against it, two tilted rings
  // turning round it and small bolts jumping off it every other frame. In flight each frame leaves a bolt along the 16 units
  // behind it that fades over 9 frames. Each hit: an impact, a big pop, seven bolts lashing out of the target for 16 frames
  // (re-jagged every 2 frames), bolts crackling on its body every other frame for 20 frames, and a shock ring.
  ELECTRO_BALL = projectile({
    colors: ELECTRIC_COLORS,
    r: 7.5,
    ball(kit, pos, size, frame, palette) {
      (kit.ball(pos, size, palette[0], 1, {
        yaw: frame * 0.3,
        pitch: frame * 0.2,
      }),
        kit.ball(pos, size * 0.62, palette[2], 1, {
          yaw: -frame * 0.3,
        }),
        circle(kit, pos, yawQuat(frame * 0.25).multiply(pitchQuat(1.1)), size * 1.5, 2, palette[3], 1, false, 8),
        circle(kit, pos, yawQuat(-frame * 0.2).multiply(pitchQuat(-0.8)), size * 1.8, 1.6, palette[1], 1, false, 8),
        frame % 2 === 0 && sparkBolts(kit, pos, size * 2.6, frame, 3, 1.4));
    },
    trail(kit, pos, size, frame, palette, use, dir) {
      const from = pos.clone(),
        to = pos.clone().addScaledVector(dir, -16),
        seed = frame * 7;
      kit.spawn(9, (progress) =>
        kit.bolt(from, to, 2.2 * (1 - progress), frame % 2 ? palette[0] : palette[1], 1 - progress, seed, 5, 3, false),
      );
    },
    hit(use, kit, hit, palette, body, dir, scale) {
      const target = hit.t,
        seed = use.seed + hit.n * 71,
        reach = (target.radius || 12) * 2.2;
      (impact(kit, body, palette, 1.7 * scale, dir),
        kit.pop(body, 11 * scale, palette[0], 14, false),
        kit.spawn(16, (progress, age) => {
          const boltSeed = seed + (age >> 1) * 13;
          for (let i = 0; i < 7; i++) {
            const angle = i * 0.898 + 0.3;
            kit.bolt(
              body,
              body
                .clone()
                .add(
                  vec3(
                    Math.cos(angle) * reach * (0.6 + progress),
                    (0.3 + Math.sin(angle * 2.3)) * reach * 0.6,
                    Math.sin(angle) * reach * (0.6 + progress),
                  ),
                ),
              3.4 * (1 - progress * 0.5),
              i % 2 ? palette[0] : palette[3],
              1 - progress * progress,
              boltSeed + i,
              6,
              4,
              false,
            );
          }
        }),
        kit.spawn(20, (progress, age) => {
          age % 2 === 0 && sparkBolts(kit, kit.body(target), reach * 0.8, seed + age, 3, 1.5, 1 - progress);
        }),
        kit.shock(vec3(body.x, 0.8, body.z), 6, 44 * scale, palette[0], 16, 3.5, false));
    },
  }),
  // Knock Off: a dark purple palette, a pixel open hand (fingers up, thumb out), and the item it knocks away (gold, a red band,
  // a cream top).
  DARK_COLORS = [
    [58, 38, 82],
    [124, 84, 168],
    [214, 130, 255],
    [20, 10, 34],
  ],
  HAND = ['.#.#.#.', '.#.#.#.', '.#####.', '######.', '######.', '.####..'],
  ITEM_COLORS = [
    [255, 204, 60],
    [200, 60, 60],
    [255, 240, 170],
  ];
// The hand: a dark purple pixel hand with a smaller, lighter one inside it.
function drawHand(kit, pos, cell, quat, alpha = 1) {
  (kit.voxels(HAND, pos, cell, quat, DARK_COLORS[0], alpha, false, 1.6),
    kit.voxels(HAND, pos, cell * 0.62, quat, DARK_COLORS[1], alpha, false, 3));
}
// Knock Off: before the first hit the hand hovers beside the user, swaying, fading in over 5 frames. Each hit: for 12 frames
// the hand swats across the target from one side to the other (the other way on odd hits), dragging a dark smear and a light
// streak; 3 frames in, an impact thrown the way it swept, and the target's item flies off that way, drops and bounces along
// the ground for 40 frames. The big 2D glows are hidden.
const KNOCK_OFF = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const user = use.f,
        dir = aimAt(kit, user, use.t),
        side = perp(dir),
        height = kit.H(user),
        scale = Math.max(0.8, Math.min(1.4, height / 40)),
        sway = Math.sin(use.age * 0.3);
      drawHand(
        kit,
        kit
          .front(user, 1.2)
          .addScaledVector(side, -(user.radius || 12) * (1 + 0.3 * sway))
          .add(vec3(0, height * 0.25, 0)),
        3.2 * scale,
        roll(show(dir), 0.5 + 0.2 * sway),
        Math.min(1, use.age / 5),
      );
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aimAt(kit, user, target),
        side = perp(dir),
        contact = near(kit, user, target, dir),
        scale = sizeOf(kit, target),
        reach = (target.radius || 12) * 1.9 + 6,
        height = kit.H(target),
        quat = show(dir),
        sweepSign = hit.n % 2 ? -1 : 1,
        swingCentre = contact.clone().add(vec3(0, height * 0.2, 0));
      (kit.spawn(12, (progress) => {
        const swing = easeOut(progress * 1.3),
          offset = (-1 + 2 * swing) * reach * sweepSign,
          handPos = swingCentre
            .clone()
            .addScaledVector(side, offset)
            .add(vec3(0, -6 * swing, 0));
        (drawHand(kit, handPos, 4.6 * scale, roll(quat, (0.9 - 1.8 * swing) * sweepSign), 1 - progress * progress * progress),
          kit.bar(
            swingCentre.clone().addScaledVector(side, -reach * sweepSign),
            handPos,
            7 * scale,
            DARK_COLORS[3],
            0.85 * (1 - progress),
            false,
            9 * scale,
          ),
          kit.bar(
            swingCentre
              .clone()
              .addScaledVector(side, -reach * sweepSign)
              .add(vec3(0, 5 * scale, 0)),
            handPos.clone().add(vec3(0, 5 * scale, 0)),
            2,
            DARK_COLORS[2],
            1 - progress,
          ));
      }),
        after(kit, 3, () => {
          impact(kit, contact, DARK_COLORS, 1.1 * scale, side.clone().multiplyScalar(sweepSign));
          const velocity = side
              .clone()
              .multiplyScalar(sweepSign * 2.6)
              .add(vec3(0, 3.4, 0))
              .addScaledVector(dir, 1.2),
            start = kit.body(target).add(vec3(0, height * 0.3, 0));
          kit.spawn(40, (progress, age) => {
            // A thrown arc (gravity 0.28 per frame²); once it would sink below 3 it hops along there, lower and lower.
            let y = start.y + velocity.y * age - 0.14 * age * age;
            const pos = vec3(start.x + velocity.x * age, 0, start.z + velocity.z * age);
            (y < 3 && (y = 3 + Math.abs(Math.sin(age * 0.5)) * 3 * (1 - progress)), (pos.y = y));
            const alpha = progress > 0.75 ? 1 - (progress - 0.75) / 0.25 : 1,
              spin = {
                yaw: age * 0.5,
                pitch: age * 0.4,
              };
            (kit.box(pos, 7 * scale, ITEM_COLORS[0], alpha, spin),
              kit.box(pos, [7.5 * scale, 1.5 * scale, 7.5 * scale], ITEM_COLORS[1], alpha, spin),
              kit.box(pos.clone().add(vec3(0, 4.4 * scale, 0)), 2.4 * scale, ITEM_COLORS[2], alpha, spin));
          });
        }));
    },
  },
  // Double-Edge: the normal palette (as the kit's TYPE.normal) and a red palette for the recoil (also Head Smash's).
  NORMAL_COLORS = [
    [236, 200, 124],
    [255, 232, 176],
    [255, 250, 232],
    [156, 118, 62],
  ],
  RECOIL_COLORS = [
    [226, 60, 50],
    [255, 130, 100],
    [255, 220, 200],
    [120, 20, 20],
  ],
  // Double-Edge: a dash. A double-headed arrow floats 9 above the user's head along its rush: a cream head forward and a red one
  // back (the recoil), until 14 frames after the first hit. Each hit adds a spike burst at the contact point; if the user then
  // loses hp within 40 frames (the recoil), a red spike burst, a pop and red bits thrown back come off its body.
  DOUBLE_EDGE = dash({
    colors: NORMAL_COLORS,
    size: 1.7,
    aura(use, kit, body, motion, palette, grow) {
      const user = use.f,
        radius = user.radius || 12,
        height = kit.H(user),
        dir = motion.hot || use.hits.length ? motion.dir : aimAt(kit, user, use.t),
        length = Math.max(30, radius * 2.6),
        mid = vec3(body.x, Math.max(0, user.z || 0) + height + 9, body.z),
        front = mid.clone().addScaledVector(dir, length * 0.5),
        back = mid.clone().addScaledVector(dir, -length * 0.5),
        backDir = dir.clone().negate();
      (use.hits.length && kit.frame - use.hits[0].at > 14) ||
        (kit.bar(back, front, 3.4, palette[3], grow),
        kit.spike(front, 16, 11, palette[0], grow, {
          dir: dir,
          yaw: 0.785,
        }),
        kit.spike(front, 11, 12, palette[2], grow, {
          dir: dir,
        }),
        kit.spike(back, 13, 10, RECOIL_COLORS[0], grow, {
          dir: backDir,
          yaw: 0.785,
        }),
        kit.spike(back, 9, 11, RECOIL_COLORS[1], grow, {
          dir: backDir,
        }));
    },
    onHit(use, kit, hit, palette, contact, dir, scale) {
      const user = use.f,
        quat = facing(dir);
      (spikeBurst(kit, contact, quat, 15 * scale, palette, 9, 8, use.seed),
        onUserHurt(kit, use, () => {
          const body = kit.body(user);
          (spikeBurst(kit, body, quat, 13, RECOIL_COLORS, 10, 7, use.seed + 3),
            kit.pop(body, 6, RECOIL_COLORS[0], 9, false),
            kit.burst(body, 8, 2.6, [RECOIL_COLORS[0], RECOIL_COLORS[1], RECOIL_COLORS[3]], 22, {
              size: 2.8,
              dir: dir.clone().negate(),
              spread: 0.9,
            }));
        }));
    },
  }),
  // Petal Dance: pinks.
  PETAL_COLORS = [
    [255, 110, 176],
    [255, 170, 210],
    [255, 226, 238],
    [226, 60, 130],
  ],
  // A petal: a thin flat block tumbling with frame, each index at its own angle.
  drawPetal = (kit, pos, size, color, alpha, index, frame) =>
    kit.box(pos, [6.6 * size, 1.3 * size, 4 * size], color, alpha, {
      yaw: index * 1.3 + frame * 0.3,
      pitch: index * 0.7 + frame * 0.21,
      roll: index * 2.1,
    }),
  // Petal Dance: 40 petals whirl round the user, rising to 1.5 times its height and starting again from its feet, and eight
  // petals circle flat on the ground. While live they follow the user; after the end they stay, spread out and fade over 18
  // frames. If the user was not confused at the start (data.c0) and becomes confused during the move or within 60 frames after
  // it, dizzy stars play over its head once. Each hit: a pink pop and ten petals bursting out of the target and falling, for 24
  // frames. The big 2D glows are hidden.
  PETAL_DANCE = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame,
        fade = endProgress(use, kit, 18);
      if (
        (data.c0 === void 0 && (data.c0 = (user.confusedT || 0) > 0),
        !data.dizzy &&
          !data.c0 &&
          (user.confusedT || 0) > 0 &&
          (use.live || frame - use.ended < 60) &&
          ((data.dizzy = true), dizzyStars(kit, user, show(aimAt(kit, user, use.t)))),
        fade >= 1)
      )
        return;
      const feet = use.live ? (data.c = kit.feet(user)) : data.c;
      if (!feet) return;
      const radius = (user.radius || 12) * 1.6 + 8,
        height = kit.H(user),
        alpha = Math.min(1, use.age / 8) * (1 - fade),
        spread = 1 + fade * 1.4;
      for (let i = 0; i < 40; i++) {
        const randomA = kit.rnd(use.seed, i),
          randomB = kit.rnd(use.seed, i + 100),
          angle = i * 2.4 + frame * 0.2 * (0.7 + 0.6 * randomA),
          distance = radius * (0.6 + 0.7 * randomB) * spread,
          rise = (randomA * height * 1.5 + frame * 0.9 * (0.5 + randomB)) % (height * 1.5);
        drawPetal(
          kit,
          vec3(feet.x + Math.cos(angle) * distance, feet.y + 2 + rise, feet.z + Math.sin(angle) * distance),
          0.8 + 0.5 * randomB,
          PETAL_COLORS[i % 4],
          alpha,
          i,
          frame,
        );
      }
      for (let i = 0; i < 8; i++) {
        const angle = frame * 0.14 + (i * TAU) / 8;
        kit.box(
          vec3(feet.x + Math.cos(angle) * radius * 1.15 * spread, feet.y + 1.4, feet.z + Math.sin(angle) * radius * 1.15 * spread),
          [10, 1.4, 5.5],
          PETAL_COLORS[i % 2 ? 3 : 0],
          alpha,
          {
            yaw: -angle,
          },
        );
      }
    },
    hit(use, kit, hit) {
      const target = hit.t,
        body = kit.body(target),
        scale = sizeOf(kit, target),
        seed = use.seed + hit.n * 17;
      (kit.pop(body, 6 * scale, PETAL_COLORS[0], 8, false),
        kit.spawn(24, (progress, age) => {
          for (let i = 0; i < 10; i++) {
            const angle = kit.rnd(seed, i) * TAU,
              elevation = kit.rnd(seed, i + 30) * 1.2,
              distance = (6 + 26 * easeOut(progress)) * scale;
            drawPetal(
              kit,
              body
                .clone()
                .add(
                  vec3(
                    Math.cos(angle) * Math.cos(elevation) * distance,
                    Math.sin(elevation) * distance + 4 * progress - 8 * progress * progress,
                    Math.sin(angle) * Math.cos(elevation) * distance,
                  ),
                ),
              1.1 * (1 - progress * 0.4),
              PETAL_COLORS[i % 4],
              1 - progress * progress,
              i,
              age * 2,
            );
          }
        }));
    },
  },
  // Shell Smash: shell browns and a pale cream.
  SHELL_COLORS = [
    [200, 120, 50],
    [240, 176, 90],
    [110, 62, 30],
    [255, 226, 170],
  ],
  // Shell Smash: while live the user sits in a shell of 13 plates (seven round its middle, five higher, one on top) that grows in
  // over 7 frames, then pulses and shakes more and more over 30 frames while five orange cracks of light grow between them. When
  // the user's stat stages change (up to 3 frames after the end) the shell bursts once: chunks, nine big plates flying out and
  // falling for 34 frames, an orange pop and flash, two shock rings 4 frames apart, then three up arrows (2 frames in) and two
  // down arrows (26 frames in). The big 2D glows are hidden.
  SHELL_SMASH = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame;
      // data.s0: the user's stage signature at the start; data.broke: the frame the shell burst.
      if ((data.s0 === void 0 && (data.s0 = stageSignature(user)), !use.live && !(frame - use.ended < 4))) return;
      const body = kit.body(user),
        height = kit.H(user),
        radius = (user.radius || 12) * 1.35 + 7,
        dir = aimAt(kit, user, use.t);
      if (!data.broke && stageSignature(user) !== data.s0) {
        ((data.broke = frame),
          kit.burst(body, 14, 4.4, [SHELL_COLORS[0], SHELL_COLORS[1], SHELL_COLORS[2]], 36, {
            size: 5.4,
            shrink: false,
            up: 0.5,
          }));
        {
          const origin = body.clone(),
            seed = use.seed;
          kit.spawn(34, (progress, age) => {
            const alpha = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1;
            for (let i = 0; i < 9; i++) {
              const angle = (i * TAU) / 9 + kit.rnd(seed, i),
                distance = radius * (1 + 3.4 * easeOut(progress)) * (0.8 + 0.4 * kit.rnd(seed, i + 9)),
                y = Math.max(1.6, origin.y + (10 + 18 * kit.rnd(seed, i + 20)) * Math.sin(progress * Math.PI) - 26 * progress * progress);
              kit.box(
                vec3(origin.x + Math.cos(angle) * distance, y, origin.z + Math.sin(angle) * distance),
                [radius * 0.95, 4, radius * 0.8],
                SHELL_COLORS[i % 2],
                alpha,
                {
                  yaw: angle + age * 0.3,
                  pitch: age * 0.35 + i,
                },
              );
            }
          });
        }
        (kit.pop(body, radius * 0.9, [255, 150, 70], 10, false), kit.flash(body, radius * 2, [255, 150, 70], 10, 0.5));
        for (let i = 0; i < 2; i++) after(kit, i * 4, () => kit.shock(kit.feet(user).setY(0.8), 6, 46, SHELL_COLORS[3], 18, 4, false));
        (statArrows(kit, user, show(dir), false, 3, 2, null, 3, 30), statArrows(kit, user, show(dir), true, 2, 26, null, 3, 30));
      }
      if (data.broke || !use.live) return;
      const grow = Math.min(1, use.age / 7),
        charge = Math.min(1, use.age / 30),
        pulse = 1 + 0.12 * charge * Math.abs(Math.sin(frame * 0.9));
      for (let band = 0; band < 3; band++) {
        const count = [7, 5, 1][band],
          elevation = [0.05, 0.75, 1.5][band];
        for (let i = 0; i < count; i++) {
          const angle = (i * TAU) / count + band * 0.5,
            normal = vec3(Math.cos(angle) * Math.cos(elevation), Math.sin(elevation), Math.sin(angle) * Math.cos(elevation)),
            plateSize = (band === 2 ? radius * 1.1 : radius * 1.02) * grow;
          kit.box(
            vec3(
              body.x + normal.x * radius * pulse + kit.srnd(frame, i + band * 9) * charge * 1.2,
              body.y + normal.y * height * 0.6 * pulse,
              body.z + normal.z * radius * pulse + kit.srnd(frame, i + band * 9 + 50) * charge * 1.2,
            ),
            [plateSize * 1.12, 4.4, plateSize * (band ? 1 : 1.25)],
            SHELL_COLORS[(i + band) % 2],
            1,
            {
              dir: normal,
              yaw: band ? angle : 0,
            },
          );
        }
      }
      for (let i = 0; i < 5; i++) {
        const angle = i * 1.257 + 0.3;
        kit.box(
          vec3(body.x + Math.cos(angle) * radius * 1.02, body.y + height * 0.14, body.z + Math.sin(angle) * radius * 1.02),
          [1.4, height * 0.5 * charge, 1.4],
          [255, 140, 60],
          charge,
          {
            yaw: -angle,
            roll: kit.srnd(use.seed, i) * 0.5,
          },
        );
      }
    },
  },
  // Eruption (and Lava Plume): lava (orange, yellow, pale yellow, dark red), two rock browns and smoke.
  LAVA_COLORS = [
    [255, 90, 20],
    [255, 170, 40],
    [255, 240, 170],
    [90, 30, 20],
  ],
  ROCK_DARK = [62, 42, 36],
  ROCK_BROWN = [104, 70, 52],
  SMOKE = [70, 60, 60];
// A molten rock: an orange block round a dark rock ball, with a yellow chunk on one side, all turning with spin.
function drawLavaRock(kit, pos, size, spin, alpha = 1) {
  (kit.box(pos, size * 1.3, LAVA_COLORS[0], alpha, {
    yaw: spin * 0.3,
    pitch: spin * 0.2,
  }),
    kit.ball(pos, size, ROCK_DARK, alpha, {
      yaw: spin * 0.4,
      pitch: spin * 0.3,
    }),
    kit.box(pos.clone().add(vec3(size * 0.5, size * 0.45, 0)), size * 0.5, LAVA_COLORS[1], alpha, {
      yaw: spin,
    }));
}
/**
 * A pool of lava on the ground at pos for life frames: three stacked discs (dark red, orange, yellow) that spread over 6 frames,
 * and four embers rising from it over and over; it fades over the last 40%.
 */
function lavaPool(kit, pos, radius, seed, life = 54) {
  kit.spawn(life, (progress, age) => {
    const alpha = progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1,
      grow = easeOut(age / 6);
    (groundDisc(kit, pos, radius * grow, LAVA_COLORS[3], alpha, 0.7),
      groundDisc(kit, pos, radius * 0.8 * grow, LAVA_COLORS[0], alpha, 0.9),
      groundDisc(kit, pos, radius * 0.42 * grow, LAVA_COLORS[1], alpha, 1.1));
    for (let i = 0; i < 4; i++) {
      const angle = kit.rnd(seed, i) * TAU,
        distance = radius * 0.6 * kit.rnd(seed, i + 9),
        rise = (age * 0.06 + kit.rnd(seed, i + 20)) % 1;
      kit.box(
        vec3(pos.x + Math.cos(angle) * distance, 1.5 + 5 * rise, pos.z + Math.sin(angle) * distance),
        2.6 * (1 - rise),
        LAVA_COLORS[(i % 2) + 1],
        alpha,
        {
          yaw: i,
        },
      );
    }
  });
}
// Eruption: while live, a crater rim of eight rock blocks grows round the user's feet over 8 frames, with lava cubes between
// them that blink every 4 frames; every other frame a lava cube is thrown up from over the user's head and falls back, and a
// glow sits there. Each hit: a molten rock falls from 120 above onto the target over 5 frames, with an orange streak behind
// it, then an impact, a lava pool and smoke where it lands. The big 2D glows are hidden.
const ERUPTION = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      const user = use.f,
        frame = kit.frame;
      if (!use.live) return;
      const feet = kit.feet(user),
        radius = (user.radius || 12) * 1.3 + 5,
        grow = Math.min(1, use.age / 8),
        crown = kit.head(user).add(vec3(0, 6, 0));
      for (let i = 0; i < 8; i++) {
        const angle = i * 0.785 + 0.3,
          blockHeight = (5 + 5 * kit.rnd(use.seed, i)) * grow;
        (kit.box(
          vec3(feet.x + Math.cos(angle) * radius, blockHeight * 0.5, feet.z + Math.sin(angle) * radius),
          [8, blockHeight, 6],
          i % 2 ? ROCK_DARK : ROCK_BROWN,
          1,
          {
            yaw: -angle,
          },
        ),
          kit.box(
            vec3(feet.x + Math.cos(angle + 0.39) * radius * 0.92, 1, feet.z + Math.sin(angle + 0.39) * radius * 0.92),
            [4.4, 1.6, 4.4],
            LAVA_COLORS[(i + (frame >> 2)) % 2],
            1,
            {
              yaw: angle,
            },
          ));
      }
      if (frame % 2 === 0) {
        const origin = crown.clone(),
          seed = frame * 13;
        kit.spawn(16, (progress, age) =>
          kit.box(
            vec3(
              origin.x + kit.srnd(seed, 1) * 12 * progress,
              origin.y + age * 5.4 - age * age * 0.13,
              origin.z + kit.srnd(seed, 2) * 12 * progress,
            ),
            5 * (1 - progress * 0.5),
            LAVA_COLORS[age % 2],
            1,
            {
              yaw: age * 0.4,
              pitch: age * 0.3,
            },
          ),
        );
      }
      kit.glow(crown, 12, LAVA_COLORS[0], 0.25 * grow);
    },
    hit(use, kit, hit) {
      const target = hit.t,
        feet = kit.feet(target),
        seed = use.seed + hit.n * 53,
        scale = sizeOf(kit, target),
        landing = vec3(feet.x + kit.srnd(seed, 1) * 8, kit.H(target) * 0.5, feet.z + kit.srnd(seed, 2) * 8),
        start = landing.clone().add(vec3(kit.srnd(seed, 3) * 20 - 14, 120, kit.srnd(seed, 4) * 20));
      (kit.spawn(5, (progress, age) => {
        const pos = start.clone().lerp(landing, progress);
        (drawLavaRock(kit, pos, 7.5 * scale, age),
          kit.bar(start.clone().lerp(landing, Math.max(0, progress - 0.3)), pos, 5, LAVA_COLORS[1], 0.8));
      }),
        after(kit, 5, () => {
          (impact(kit, landing, LAVA_COLORS, 1.2 * scale, null, {
            cols: [LAVA_COLORS[0], LAVA_COLORS[1], ROCK_DARK],
            up: 0.8,
          }),
            lavaPool(kit, vec3(landing.x, 0, landing.z), 15 * scale, seed),
            kit.puffs(landing, 3, 5, SMOKE, 30, 10, 0.6));
        }));
    },
  },
  // Metal Claw (and Gyro Ball): steel greys, a spark yellow, and the claws' navy, white and gold.
  STEEL_COLORS = [
    [176, 190, 214],
    [222, 230, 244],
    [255, 255, 255],
    [96, 108, 140],
  ],
  SPARK_YELLOW = [255, 214, 90],
  // Three claws side by side in front of the fighter (the middle one highest), each a spike of colors[0] with a shorter, wider
  // one of colors[1] across it, pointing along dir and a little down.
  drawClaws = (kit, fighter, dir, colors, length = 10, alpha = 1) => {
    const front = kit.front(fighter, 1.25),
      side = perp(dir),
      radius = fighter.radius || 12,
      clawDir = vec3(dir.x, -0.35, dir.z).normalize();
    for (let i = -1; i <= 1; i++) {
      const pos = front
        .clone()
        .addScaledVector(side, i * radius * 0.55)
        .add(vec3(0, 3 - Math.abs(i) * 2, 0));
      (kit.spike(pos, length, length * 0.44, colors[0], alpha, {
        dir: clawDir,
      }),
        kit.spike(pos, length * 0.62, length * 0.5, colors[1], alpha, {
          dir: clawDir,
          yaw: 0.785,
        }));
    }
  },
  CLAW_COLORS = [
    [44, 54, 92],
    [255, 255, 255],
    [255, 196, 70],
  ],
  // Metal Claw: before the first hit the user's claws stick out in front of it (fading in over 4 frames) and a white pixel star
  // glints above them for 5 of every 14 frames. Each hit: two claw swipes through the target (navy and white for 26 frames, gold
  // for 9), at another angle on odd hits; 2 frames in, sparks thrown back at the user, a steel pop, a shock ring and a white
  // star glinting over the contact point for 12 frames. The big 2D glows are hidden.
  METAL_CLAW = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const user = use.f,
        dir = aimAt(kit, user, use.t),
        frame = kit.frame;
      (drawClaws(kit, user, dir, [STEEL_COLORS[3], CLAW_COLORS[0]], Math.max(17, kit.H(user) * 0.5), Math.min(1, use.age / 4)),
        frame % 14 < 5 &&
          kit.voxels('star', kit.front(user, 1.6).add(vec3(0, 5, 0)), 1.3, roll(show(dir), frame * 0.2), STEEL_COLORS[2], 1, false, 1));
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aimAt(kit, user, target),
        contact = near(kit, user, target, dir).addScaledVector(dir, -3),
        clawSize = kit.H(target) * 0.72,
        scale = sizeOf(kit, target);
      (clawSwipe(kit, contact, dir, clawSize, [CLAW_COLORS[0], CLAW_COLORS[1]], hit.n % 2 ? 2.2 : 0.9, 3, 26, 0.5),
        clawSwipe(
          kit,
          contact.clone().addScaledVector(dir, -1.5),
          dir,
          clawSize * 1.04,
          [CLAW_COLORS[2], CLAW_COLORS[1]],
          hit.n % 2 ? 2.2 : 0.9,
          3,
          9,
          0.5,
        ),
        after(kit, 2, () => {
          (kit.burst(contact, 16, 4, [SPARK_YELLOW, [255, 244, 170], CLAW_COLORS[2]], 24, {
            size: 3.2,
            dir: dir.clone().negate().setY(0.5).normalize(),
            spread: 0.9,
          }),
            kit.pop(contact, 5.5 * scale, STEEL_COLORS[0], 8, false),
            kit.shock(vec3(contact.x, 0.8, contact.z), 4, 28 * scale, STEEL_COLORS[1], 14, 3, false),
            kit.spawn(12, (progress) =>
              kit.voxels(
                'star',
                contact.clone().add(vec3(0, clawSize * 0.7, 0)),
                2.2 * scale * (1 - progress * 0.5),
                roll(show(dir), progress * 2),
                STEEL_COLORS[2],
                1 - progress * progress,
                false,
                1.2,
              ),
            ));
        }));
    },
  },
  // Water Pulse: a projectile in the water palette. The ball is a blue ball with a light core inside three tilted rings that
  // ripple out from it over and over. In flight, every other frame it drips a cube that falls and fades over 14 frames. Each
  // hit: an impact without its ground ring, then three pulses 5 frames apart, each a shock ring on the ground and a tilted ring
  // widening round the target's body for 14 frames.
  WATER_PULSE = projectile({
    type: 'water',
    r: 7,
    ball(kit, pos, size, frame, palette) {
      (kit.ball(pos, size, palette[0], 1, {
        yaw: frame * 0.2,
      }),
        kit.ball(pos, size * 0.6, palette[1], 1, {
          yaw: -frame * 0.3,
        }));
      for (let i = 0; i < 3; i++) {
        const phase = (frame * 0.06 + i / 3) % 1;
        circle(
          kit,
          pos,
          yawQuat(frame * 0.05 + i * 1.05).multiply(pitchQuat(1.2)),
          size * (1.1 + 1.6 * phase),
          2.6 * (1 - phase) + 0.6,
          i % 2 ? palette[1] : palette[3],
          1 - phase * phase,
          false,
          10,
        );
      }
    },
    trail(kit, pos, size, frame, palette) {
      if (frame % 2) return;
      const from = pos.clone(),
        color = frame % 4 ? palette[1] : palette[0];
      kit.spawn(14, (progress, age) =>
        kit.box(vec3(from.x, Math.max(1, from.y - age * age * 0.12), from.z), size * 0.6 * (1 - progress * 0.5), color, 1 - progress, {
          yaw: age * 0.3,
        }),
      );
    },
    hit(use, kit, hit, palette, body, dir, scale) {
      impact(kit, body, palette, 1.2 * scale, dir, {
        ring: false,
      });
      const ground = vec3(body.x, 0.8, body.z);
      for (let i = 0; i < 3; i++)
        after(kit, i * 5, () => {
          kit.shock(ground, 6, (30 + i * 16) * scale, i % 2 ? palette[1] : palette[0], 20, 5, false);
          const quat = yawQuat(i * 1.05).multiply(pitchQuat(1.2));
          kit.spawn(14, (progress) =>
            circle(
              kit,
              body,
              quat,
              (8 + 22 * easeOut(progress)) * scale,
              3.4 * (1 - progress) + 0.5,
              i % 2 ? palette[1] : palette[3],
              1 - progress * progress,
              false,
              10,
            ),
          );
        });
    },
  }),
  // Wing Attack: the flying palette and three feather whites and blues.
  FLYING = paletteOf('flying'),
  FEATHER_COLORS = [
    [244, 248, 255],
    [196, 222, 255],
    [150, 196, 250],
  ];
/**
 * A pair of wings at centre, spread sideways from dir and swept back: per side four feather bars of colors[0] / colors[1] from
 * a root 0.2 × span out, each shorter and more swept than the last, tipped with a colors[2] block. lift raises the tips (a
 * flap when it swings).
 */
function drawWings(kit, centre, dir, span, lift, alpha, colors) {
  const side = perp(dir);
  for (const sign of [1, -1]) {
    const root = centre.clone().addScaledVector(side, sign * span * 0.2);
    for (let i = 0; i < 4; i++) {
      const angle = 0.1 + i * 0.3,
        length = span * (1.25 - i * 0.16),
        tip = root
          .clone()
          .addScaledVector(side, sign * Math.cos(angle) * length)
          .addScaledVector(dir, -Math.sin(angle) * length)
          .add(vec3(0, lift * length * (1 - i * 0.18), 0));
      (kit.bar(root, tip, 7.5 - i, i % 2 ? colors[1] : colors[0], alpha, false, 2),
        kit.box(tip, [3.4, 2.4, 3.4], colors[2], alpha, {
          yaw: i,
        }));
    }
  }
}
// A loose feather: a long flat block tumbling with age, each index at its own angle.
const drawFeather = (kit, pos, size, color, alpha, index, age) =>
    kit.box(pos, [7 * size, 1 * size, 2.6 * size], color, alpha, {
      yaw: index * 1.7 + age * 0.2,
      pitch: index * 0.9 + age * 0.15,
      roll: index,
    }),
  // Wing Attack: while live, a pair of flapping wings spreads from the user's body across its rush (they go 10 frames after the
  // last hit once there are two hits). While it rushes or drops, each frame leaves a light streak as wide as the wings that
  // shrinks over 10 frames. Each hit: a slash (the other way on odd hits), on the first hit a second, crossing slash 3 frames
  // later; 2 frames in, a pop and a shock ring; eight feathers burst out and drift down for 26 frames. The 2D glow particles
  // are hidden.
  WING_ATTACK = {
    hideParticles: isGlow,
    frame(use, kit) {
      const motion = userMotion(use, kit),
        user = use.f;
      if (!use.live) return;
      const centre = kit.body(user).add(vec3(0, kit.H(user) * 0.15, 0)),
        span = (user.radius || 12) * 2.3 + 4,
        grow = Math.min(1, use.age / 5);
      if (
        !(use.hits.length >= 2 && kit.frame - use.hits[use.hits.length - 1].at > 10) &&
        (drawWings(kit, centre, motion.dir, span, 0.45 * Math.sin(kit.frame * 0.7), grow, [FEATHER_COLORS[0], FLYING[0], FLYING[3]]),
        motion.hot || motion.vy < -1.5)
      ) {
        const from = centre.clone();
        kit.spawn(10, (progress) =>
          kit.box(from, [span * 1.4 * (1 - progress), 1.4, 3], FLYING[1], 0.7 * (1 - progress), {
            yaw: Math.atan2(-motion.dir.x, motion.dir.z),
          }),
        );
      }
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aimAt(kit, user, target),
        contact = near(kit, user, target, dir),
        radius = kit.H(target) * 0.62,
        scale = sizeOf(kit, target),
        quat = facing(dir).multiply(yawQuat(0.5)),
        seed = use.seed + hit.n * 31,
        sign = hit.n % 2 ? -1 : 1;
      (slashArc(kit, contact, roll(quat, 0.8 * sign), radius, FEATHER_COLORS[0], FLYING[0], 10),
        hit.n || after(kit, 3, () => slashArc(kit, contact, roll(quat, Math.PI - 0.8), radius, FEATHER_COLORS[1], FLYING[3], 10)),
        after(kit, 2, () => {
          (kit.pop(contact, 5.5 * scale, FLYING[0], 8, false),
            kit.shock(vec3(contact.x, 0.8, contact.z), 4, 26 * scale, FLYING[1], 14, 3, false));
        }),
        kit.spawn(26, (progress, age) => {
          for (let i = 0; i < 8; i++) {
            const angle = kit.rnd(seed, i) * TAU,
              distance = (5 + 24 * easeOut(progress)) * scale;
            drawFeather(
              kit,
              contact
                .clone()
                .add(
                  vec3(
                    Math.cos(angle) * distance,
                    6 + Math.sin(angle * 2.3) * distance * 0.5 - 14 * progress * progress,
                    Math.sin(angle) * distance,
                  ),
                ),
              scale,
              FEATHER_COLORS[i % 3],
              1 - progress * progress,
              i,
              age,
            );
          }
        }));
    },
  },
  // Clanging Scales: the dragon palette and three golds for the scales.
  DRAGON = paletteOf('dragon'),
  SCALE_COLORS = [
    [232, 196, 84],
    [255, 232, 150],
    [150, 110, 40],
  ],
  // A scale: a thin diamond plate (gold or light gold by index) with a dark gold core, turned by yaw and tilted by tilt.
  drawScale = (kit, pos, size, yaw, tilt, alpha, index) => {
    (kit.box(pos, [size, size, size * 0.34], SCALE_COLORS[index % 2], alpha, {
      yaw: yaw,
      roll: 0.785 + tilt,
    }),
      kit.box(pos, [size * 0.5, size * 0.5, size * 0.5], SCALE_COLORS[2], alpha, {
        yaw: yaw,
        roll: 0.785 + tilt,
      }));
  },
  // Clanging Scales: nine scales circle the user's body, rattling. From frame 8, sound waves (arcs on the ground and at body
  // height, four at a time) travel out from the user toward the target and 10 past it, over a narrowing angle. After the end it
  // all stays where it was and fades over 12 frames. When the user's stat stages change (the move lowers its Defense), during
  // the move or up to 40 frames after, scales drop off it once and a down arrow shows. Each hit: an impact, a gold spike burst
  // and seven scales flung out, falling, for 24 frames.
  CLANGING_SCALES = {
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        target = use.t,
        frame = kit.frame,
        fade = endProgress(use, kit, 12);
      if (
        (snapshotStart(use),
        !data.fell &&
          stagesChanged(use, user) &&
          (use.live || frame - use.ended < 40) &&
          ((data.fell = true),
          kit.burst(kit.body(user), 9, 2, SCALE_COLORS, 30, {
            size: 3.4,
            up: 0.1,
            grav: 0.2,
            shrink: false,
          }),
          statArrows(kit, user, show(aimAt(kit, user, target)), true, 1, 4)),
        fade >= 1)
      )
        return;
      const centre = use.live ? (data.c = kit.body(user)) : data.c,
        dir = use.live ? (data.dir = aimAt(kit, user, target)) : data.dir;
      if (!centre) return;
      const radius = (user.radius || 12) * 1.6 + 5,
        height = kit.H(user),
        alpha = Math.min(1, use.age / 6) * (1 - fade),
        distance = use.live ? (data.dist = Math.hypot(target.x - user.x, target.y - user.y)) : data.dist,
        heading = Math.atan2(dir.z, dir.x);
      for (let i = 0; i < 9; i++) {
        const angle = (i * TAU) / 9 + frame * 0.04,
          wobble = Math.sin(frame * 1.4 + i * 2) * 0.35;
        drawScale(
          kit,
          vec3(
            centre.x + Math.cos(angle) * radius,
            centre.y + Math.sin(i * 2.2) * height * 0.3 + wobble * 2,
            centre.z + Math.sin(angle) * radius,
          ),
          6,
          -angle + 1.57,
          wobble,
          alpha,
          i,
        );
      }
      if (!(use.age < 8))
        for (let i = 0; i < 4; i++) {
          const phase = (frame * 0.035 + i / 4) % 1,
            arcRadius = radius + phase * (distance + 10),
            halfSpan = 0.75 - 0.3 * phase;
          (boxArc(
            kit,
            vec3(centre.x, 1.2, centre.z),
            arcRadius,
            heading - halfSpan,
            heading + halfSpan,
            7 * (1 - phase * 0.4),
            1.8,
            i % 2 ? DRAGON[0] : DRAGON[1],
            alpha * (1 - phase * phase),
            false,
            9,
          ),
            boxArc(
              kit,
              vec3(centre.x, centre.y, centre.z),
              arcRadius,
              heading - halfSpan * 0.7,
              heading + halfSpan * 0.7,
              4,
              5 * (1 - phase * 0.4),
              i % 2 ? SCALE_COLORS[0] : DRAGON[2],
              alpha * (1 - phase * phase),
              false,
              7,
            ));
        }
    },
    hit(use, kit, hit) {
      const target = hit.t,
        body = kit.body(target),
        scale = sizeOf(kit, target),
        dir = aimAt(kit, use.f, target),
        seed = use.seed + hit.n * 13;
      (impact(kit, body, DRAGON, 1.2 * scale, dir),
        spikeBurst(kit, body, show(dir), 15 * scale, [SCALE_COLORS[0], SCALE_COLORS[1]], 10, 8, seed),
        kit.spawn(24, (progress, age) => {
          for (let i = 0; i < 7; i++) {
            const angle = kit.rnd(seed, i) * TAU,
              distance = (6 + 24 * easeOut(progress)) * scale;
            drawScale(
              kit,
              body
                .clone()
                .add(
                  vec3(
                    Math.cos(angle) * distance,
                    5 + Math.sin(angle * 3) * distance * 0.4 - 10 * progress * progress,
                    Math.sin(angle) * distance,
                  ),
                ),
              5 * (1 - progress * 0.4),
              age * 0.4 + i,
              age * 0.3,
              1 - progress * progress,
              i,
            );
          }
        }));
    },
  },
  // Heat Wave: the fire palette and a flame yellow.
  FIRE = paletteOf('fire'),
  FLAME_YELLOW = [255, 220, 90],
  // Heat Wave: three walls of flame roll out over the ground from the user toward the target and 36 past it, over a narrowing
  // angle, fading in at the start and out at the end of their run: each an arc of nine flickering flame blocks with light tips
  // and sparks above, over a dark red ring. After the end they stay where they were and fade over 14 frames. Each hit: nine
  // flame cubes climb round the target for 20 frames, a pop and a shock ring. The big 2D glows are hidden.
  HEAT_WAVE = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        target = use.t,
        frame = kit.frame,
        fade = endProgress(use, kit, 14);
      if (fade >= 1) return;
      const feet = use.live ? (data.g = kit.feet(user)) : data.g,
        dir = use.live ? (data.dir = aimAt(kit, user, target)) : data.dir;
      if (!feet) return;
      const reach = use.live ? (data.dist = Math.hypot(target.x - user.x, target.y - user.y) + 36) : data.dist,
        heading = Math.atan2(dir.z, dir.x),
        alpha = Math.min(1, use.age / 8) * (1 - fade),
        startRadius = (user.radius || 12) + 6;
      for (let wave = 0; wave < 3; wave++) {
        const phase = (frame * 0.028 + wave / 3) % 1,
          waveRadius = startRadius + phase * reach,
          halfSpan = 0.8 - 0.25 * phase,
          waveAlpha = alpha * Math.min(1, 4 * (1 - phase)) * Math.min(1, phase * 6),
          segments = 9;
        for (let j = 0; j < segments; j++) {
          const angle = heading - halfSpan + (2 * halfSpan * (j + 0.5)) / segments,
            flameHeight =
              (9 + 7 * Math.sin(frame * 0.5 + j * 1.9 + wave)) * (0.6 + 0.6 * phase) * Math.sin(((j + 0.5) / segments) * Math.PI) ** 0.5,
            x = feet.x + Math.cos(angle) * waveRadius,
            z = feet.z + Math.sin(angle) * waveRadius,
            segmentLength = ((2 * halfSpan * waveRadius) / segments) * 1.15;
          (kit.box(vec3(x, flameHeight * 0.5, z), [5, flameHeight, segmentLength], FIRE[0], waveAlpha, {
            yaw: -angle,
          }),
            kit.box(vec3(x, flameHeight + 2, z), [3.6, 5, segmentLength * 0.6], j % 2 ? FIRE[1] : FLAME_YELLOW, waveAlpha, {
              yaw: -angle,
            }),
            (j + frame) % 3 === 0 &&
              kit.box(vec3(x, flameHeight + 7 + ((frame + j * 5) % 9), z), 2.4, FLAME_YELLOW, waveAlpha * 0.9, {
                yaw: frame * 0.2,
              }));
        }
        kit.ring(vec3(feet.x, 0.8, feet.z), waveRadius, 3, FIRE[3], waveAlpha * 0.5, false);
      }
    },
    hit(use, kit, hit) {
      const target = hit.t,
        feet = kit.feet(target),
        height = kit.H(target),
        radius = target.radius || 12,
        scale = sizeOf(kit, target),
        seed = use.seed + hit.n * 7;
      (kit.spawn(20, (progress, age) => {
        for (let i = 0; i < 9; i++) {
          const random = kit.rnd(seed, i),
            angle = i * 0.7,
            y = (age * 3.4 * (0.6 + random) + random * height) % (height * 1.5);
          kit.box(
            vec3(feet.x + Math.cos(angle) * radius * 0.8, y, feet.z + Math.sin(angle) * radius * 0.8),
            (6 - (3.4 * y) / (height * 1.5)) * scale,
            [FIRE[0], FIRE[1], FLAME_YELLOW][i % 3],
            1 - progress * progress,
            {
              yaw: angle + age * 0.2,
            },
          );
        }
      }),
        kit.pop(kit.body(target), 6 * scale, FIRE[0], 8, false),
        kit.shock(vec3(feet.x, 0.8, feet.z), 5, 30 * scale, FIRE[1], 14, 3, false));
    },
  },
  // Supersonic: yellows.
  SOUND_COLORS = [
    [255, 204, 40],
    [255, 236, 150],
    [255, 252, 220],
    [226, 140, 20],
  ],
  // Supersonic: from frame 6, two zigzag lines (a thick yellow one and a thin light one, mirrored) quiver from the user's head to
  // the target's body, with gaps every sixth segment that move along, and three rings travel down the line, widening. After the
  // end they stay where they were and fade over 10 frames. If the target was not confused at the start (data.c0) and becomes
  // confused during the move or within 30 frames after it, dizzy stars play over its head once. There is no hit effect.
  SUPERSONIC = {
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        target = use.t,
        frame = kit.frame;
      (data.c0 === void 0 && (data.c0 = (target.confusedT || 0) > 0),
        !data.took &&
          !data.c0 &&
          (target.confusedT || 0) > 0 &&
          (use.live || frame - use.ended < 30) &&
          ((data.took = true), dizzyStars(kit, target, show(aimAt(kit, user, target)))));
      const fade = endProgress(use, kit, 10);
      if (fade >= 1 || use.age < 6) return;
      const from = use.live ? (data.from = kit.head(user)) : data.from,
        to = use.live ? (data.to = kit.body(target)) : data.to;
      if (!from || !to) return;
      const alpha = Math.min(1, (use.age - 6) / 6) * (1 - fade),
        steps = 16;
      for (let line = 0; line < 2; line++) {
        let prev = null;
        for (let j = 0; j <= steps; j++) {
          const share = j / steps,
            amplitude = (5 + 5 * share) * Math.sin(share * Math.PI) ** 0.5 * (line ? -1 : 1),
            point = from.clone().lerp(to, share);
          ((point.y += (j % 2 ? 1 : -1) * amplitude * (0.6 + 0.4 * Math.sin(frame * 0.6 + j))),
            prev && (j + (frame >> 1)) % 6 !== 0 && kit.bar(prev, point, line ? 1.8 : 2.8, line ? SOUND_COLORS[1] : SOUND_COLORS[0], alpha),
            (prev = point));
        }
      }
      for (let i = 0; i < 3; i++) {
        const phase = (frame * 0.045 + i / 3) % 1,
          pos = from.clone().lerp(to, phase);
        circle(kit, pos, show(aimAt(kit, user, target)), 4 + 9 * phase, 2, SOUND_COLORS[3], alpha * (1 - phase * phase), false, 8);
      }
    },
  },
  // Double Team: light blues and white for the copies' glow, and their two body blues and yellow eyes.
  DOUBLE_GLOW = [
    [214, 232, 255],
    [170, 204, 250],
    [120, 160, 230],
    [255, 255, 255],
  ],
  DOUBLE_BODY = [
    [36, 58, 138],
    [52, 84, 176],
    [255, 240, 120],
  ];
/**
 * A blocky copy of the fighter (not its model) at offset (x, z on the ground) from it, facing its way: a body block, a head
 * block pushed forward, a glowing band round the body, a white cap on the head, two feet, two yellow eyes and a ring at its
 * feet. index (0 or 1) picks the band colour and the body shade.
 */
function drawDouble(kit, fighter, offset, alpha, index) {
  const width = (fighter.radius || 12) * 1.25,
    height = kit.H(fighter) * 1.15,
    lift = Math.max(0, fighter.z || 0),
    yaw = -fighter.ang,
    x = fighter.x + offset.x,
    z = fighter.y + offset.z,
    stripeColor = DOUBLE_GLOW[index],
    forwardX = Math.cos(fighter.ang),
    forwardZ = Math.sin(fighter.ang),
    bodyColor = index ? DOUBLE_BODY[0] : DOUBLE_BODY[1];
  (kit.box(vec3(x, lift + height * 0.42, z), [width * 1.1, height * 0.5, width * 0.9], bodyColor, alpha, {
    yaw: yaw,
  }),
    kit.box(
      vec3(x + forwardX * width * 0.3, lift + height * 0.82, z + forwardZ * width * 0.3),
      [width * 0.8, height * 0.3, width * 0.75],
      bodyColor,
      alpha,
      {
        yaw: yaw,
      },
    ),
    kit.box(vec3(x, lift + height * 0.68, z), [width * 1.16, height * 0.05, width * 0.96], stripeColor, alpha, {
      yaw: yaw,
    }),
    kit.box(
      vec3(x + forwardX * width * 0.3, lift + height * 0.98, z + forwardZ * width * 0.3),
      [width * 0.86, height * 0.04, width * 0.8],
      DOUBLE_GLOW[3],
      alpha,
      {
        yaw: yaw,
      },
    ));
  for (const side of [-1, 1])
    (kit.box(
      vec3(x - forwardZ * side * width * 0.35, lift + height * 0.09, z + forwardX * side * width * 0.35),
      [width * 0.36, height * 0.18, width * 0.36],
      bodyColor,
      alpha,
      {
        yaw: yaw,
      },
    ),
      kit.box(
        vec3(
          x + forwardX * width * 0.72 - forwardZ * side * width * 0.2,
          lift + height * 0.86,
          z + forwardZ * width * 0.72 + forwardX * side * width * 0.2,
        ),
        width * 0.2,
        DOUBLE_BODY[2],
        alpha,
        {
          yaw: yaw,
        },
      ));
  kit.ring(vec3(x, 0.8, z), width * 0.9, 2.6, DOUBLE_GLOW[1], alpha, false);
}
// Double Team: five copies of the user spread out round it over 12 frames and circle it slowly, each flickering out for 2 of
// every 7 frames, with thin light bars from the user's middle out to them, each lit every other frame. After the end they
// draw back in and fade over 10 frames. When the user's stat stages change (its evasion rises), during the move or up to 40
// frames after, a shock ring and one light blue up arrow show once.
const DOUBLE_TEAM = {
    frame(use, kit) {
      const user = use.f,
        frame = kit.frame,
        fade = endProgress(use, kit, 10),
        data = use.data;
      if (
        (snapshotStart(use),
        !data.rose &&
          stagesChanged(use, user) &&
          (use.live || frame - use.ended < 40) &&
          ((data.rose = true),
          kit.shock(kit.feet(user).setY(0.8), 6, 40, DOUBLE_GLOW[0], 16, 3, false),
          statArrows(kit, user, show(aimAt(kit, user, use.t)), false, 1, 0, [150, 220, 255], 2.8, 30)),
        fade >= 1)
      )
        return;
      // (dir and side are not used.)
      const dir = aimAt(kit, user, use.t),
        side = perp(dir),
        radius = user.radius || 12,
        spread = easeOut(use.age / 12) * (1 - fade);
      for (let i = 0; i < 5; i++) {
        if ((frame + i * 3) % 7 < 2) continue;
        const angle = (i * TAU) / 5 + 0.5 + frame * 0.03,
          distance = (radius * 2.9 + 12) * spread + Math.sin(frame * 0.7 + i) * 2;
        drawDouble(
          kit,
          user,
          vec3(Math.cos(angle) * distance, 0, Math.sin(angle) * distance),
          Math.min(1, use.age / 4) * (1 - fade),
          i % 2,
        );
      }
      for (let i = 0; i < 5; i++) {
        const angle = (i * TAU) / 5 + 0.5 + frame * 0.03,
          distance = (radius * 2.9 + 12) * spread,
          y = Math.max(0, user.z || 0) + kit.H(user) * 0.5;
        kit.bar(
          vec3(user.x, y, user.y),
          vec3(user.x + Math.cos(angle) * distance, y, user.y + Math.sin(angle) * distance),
          2,
          DOUBLE_GLOW[1],
          0.9 * (1 - fade) * ((frame + i) % 2),
        );
      }
    },
  },
  // Avalanche: snow whites and blues, and two ice blues.
  SNOW_COLORS = [
    [244, 250, 255],
    [214, 234, 252],
    [176, 212, 246],
    [130, 190, 240],
  ],
  ICE_SHADES = [
    [92, 150, 232],
    [60, 112, 206],
  ],
  // Avalanche: before the first hit a snow shelf builds over the target in 24 frames (16 snow blocks with blue undersides,
  // trembling, 30 above its head, over a blue slab), flakes fall from it and a ring marks the ground below. Each hit: snow
  // blocks (22 on the first hit, 10 after; every fourth a tall ice block) crash down onto the target over 11 frames; 9 frames
  // in, a heap of 14 snow blocks rises round its feet and stays for 72 frames (sinking at the end), with snow puffs, a burst
  // and two shock rings 4 frames apart. The big 2D glows are hidden.
  AVALANCHE = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const target = use.t,
        frame = kit.frame,
        feet = kit.feet(target),
        height = kit.H(target),
        grow = Math.min(1, use.age / 24),
        top = height + 30,
        radius = (target.radius || 12) * 1.6 + 22;
      for (let i = 0; i < 16; i++) {
        const spread = 0.25 + 0.75 * kit.rnd(use.seed, i),
          random = kit.rnd(use.seed, i + 30),
          angle = i * 0.63,
          size = (13 + 9 * random) * (0.3 + 0.7 * grow),
          pos = vec3(
            feet.x + Math.cos(angle) * radius * spread + kit.srnd(frame, i) * grow * 1.5,
            top + random * 12,
            feet.z + Math.sin(angle) * radius * 0.8 * spread,
          );
        (kit.box(pos, size, SNOW_COLORS[i % 3], 1, {
          yaw: i,
        }),
          kit.box(vec3(pos.x, pos.y - size * 0.5, pos.z), [size * 1.04, size * 0.3, size * 1.04], ICE_SHADES[i % 2], 1, {
            yaw: i,
          }));
      }
      kit.box(vec3(feet.x, top - 9, feet.z), [radius * 1.7, 3, radius * 1.3], ICE_SHADES[1], grow);
      for (let i = 0; i < 4; i++) {
        const y = top - ((frame * 2.4 + i * 17) % top);
        kit.box(vec3(feet.x + kit.srnd(use.seed, i + 60) * 16, y, feet.z + kit.srnd(use.seed, i + 70) * 12), 2.2, SNOW_COLORS[0], 0.9);
      }
      kit.ring(vec3(feet.x, 0.8, feet.z), radius, 3.4, ICE_SHADES[0], 0.85 * grow, false);
    },
    hit(use, kit, hit) {
      const target = hit.t,
        feet = kit.feet(target),
        height = kit.H(target),
        radius = (target.radius || 12) * 1.5,
        scale = sizeOf(kit, target),
        seed = use.seed + hit.n * 19,
        count = hit.n ? 10 : 22;
      (kit.spawn(11, (progress, age) => {
        for (let i = 0; i < count; i++) {
          const randomA = kit.rnd(seed, i),
            randomB = kit.rnd(seed, i + 40),
            angle = i * 0.9,
            fall = Math.min(1, progress * (1 + 0.5 * randomB)),
            startY = height + 30 + 34 * randomB,
            size = (10 + 9 * randomA) * scale;
          kit.box(
            vec3(
              feet.x + Math.cos(angle) * radius * (1.9 - 0.8 * fall) * (0.3 + randomA),
              startY + (height * 0.5 * randomB - startY) * fall * fall,
              feet.z + Math.sin(angle) * radius * (1.9 - 0.8 * fall) * (0.3 + randomA),
            ),
            i % 4 === 3 ? [size * 0.7, size * 1.5, size * 0.7] : size,
            i % 4 === 3 ? ICE_SHADES[0] : i % 4 === 1 ? ICE_SHADES[1] : SNOW_COLORS[i % 3],
            1,
            {
              yaw: i + age * 0.3,
              pitch: age * 0.2 * randomB,
            },
          );
        }
      }),
        after(kit, 9, () => {
          (kit.spawn(72, (progress, age) => {
            const grow = easeOut(age / 4) * (progress > 0.7 ? 1 - ease((progress - 0.7) / 0.3) : 1);
            for (let i = 0; i < 14; i++) {
              const random = kit.rnd(seed, i + 80),
                angle = i * 0.449,
                distance = radius * (0.75 + 0.7 * random),
                blockHeight = height * (0.4 + 0.5 * kit.rnd(seed, i + 90)) * grow,
                size = (11 + 5 * random) * scale;
              (kit.box(
                vec3(feet.x + Math.cos(angle) * distance, blockHeight * 0.5, feet.z + Math.sin(angle) * distance),
                [size, blockHeight, size],
                i % 3 === 2 ? ICE_SHADES[0] : SNOW_COLORS[i % 3],
                1,
                {
                  yaw: angle,
                },
              ),
                kit.box(
                  vec3(feet.x + Math.cos(angle) * distance, blockHeight + 1, feet.z + Math.sin(angle) * distance),
                  [size * 1.1, 2.4, size * 1.1],
                  SNOW_COLORS[0],
                  grow,
                  {
                    yaw: angle,
                  },
                ));
            }
          }),
            kit.puffs(vec3(feet.x, 4, feet.z), 7, 6 * scale, SNOW_COLORS[0], 34, 18),
            kit.burst(vec3(feet.x, height * 0.4, feet.z), 14, 3.8, [SNOW_COLORS[0], ICE_SHADES[0], ICE_SHADES[1]], 32, {
              size: 4.6,
              up: 0.9,
            }));
          for (let i = 0; i < 2; i++)
            after(kit, i * 4, () => kit.shock(vec3(feet.x, 0.8, feet.z), 8, 56 * scale, ICE_SHADES[0], 20, 4.5, false));
        }));
    },
  },
  // Bounce: sky blue, pale blue, yellow (the landing marks) and blue.
  BOUNCE_COLORS = [
    [150, 200, 255],
    [210, 234, 255],
    [255, 226, 110],
    [90, 140, 220],
  ],
  // Bounce (away: the move stays live while the user is hidden). On the ground, a spring of four ring arcs coils at the user's
  // feet, squashing and stretching. When the user leaves the ground (away, or more than 10 up) before any hit, once: a shock
  // ring where it left (data.left), a spring of five rings shooting up and five speed lines, over 16 frames. While it is up,
  // yellow rings mark the landing spot under the target (one closing in, one pulsing in the middle) and four yellow spikes
  // circle over it pointing down; while it drops fast in sight, speed lines run up from its body. Each hit: an impact over the
  // target, groundSlam, a yellow and orange spike burst, and a spring of four rings stretching up from its feet for 26 frames.
  // The 2D glow particles are hidden.
  BOUNCE = {
    away: true,
    hideParticles: isGlow,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        target = use.t,
        frame = kit.frame,
        motion = userMotion(use, kit);
      if (!use.live) return;
      const radius = user.radius || 12,
        lift = Math.max(0, user.z || 0),
        airborne = use.away || lift > 10;
      if (!airborne && !use.hits.length && !data.left) {
        const feet = kit.feet(user),
          squash = 0.6 + 0.4 * Math.abs(Math.sin(use.age * 0.3));
        for (let i = 0; i < 4; i++)
          boxArc(
            kit,
            vec3(feet.x, 1.6 + i * 4.6 * squash, feet.z),
            radius * (1.5 - i * 0.08),
            i * 1.3 + frame * 0.2,
            i * 1.3 + frame * 0.2 + 5.4,
            5.6,
            3.2,
            i % 2 ? BOUNCE_COLORS[0] : BOUNCE_COLORS[3],
            1,
            false,
            9,
            false,
          );
        // data.g0: where the user last stood, for the launch effect.
        data.g0 = feet;
        return;
      }
      if (airborne && !use.hits.length) {
        if (!data.left) {
          data.left = frame;
          const launch = data.g0 || kit.feet(user);
          (kit.shock(vec3(launch.x, 0.8, launch.z), 5, 34, BOUNCE_COLORS[1], 16, 3.5, false),
            kit.spawn(16, (progress, age) => {
              for (let i = 0; i < 5; i++)
                boxArc(
                  kit,
                  vec3(launch.x, 2 + i * 9 * easeOut(progress) + age * 3, launch.z),
                  radius * 1.4 * (1 - progress * 0.5),
                  i * 1.3,
                  i * 1.3 + 5.4,
                  5,
                  3,
                  i % 2 ? BOUNCE_COLORS[0] : BOUNCE_COLORS[3],
                  1 - progress,
                  false,
                  9,
                  false,
                );
              for (let i = 0; i < 5; i++)
                kit.bar(
                  vec3(launch.x + kit.srnd(data.left, i) * radius, 4 + age * 6, launch.z + kit.srnd(data.left, i + 5) * radius),
                  vec3(launch.x + kit.srnd(data.left, i) * radius, 30 + age * 9, launch.z + kit.srnd(data.left, i + 5) * radius),
                  1.8,
                  BOUNCE_COLORS[1],
                  1 - progress,
                );
            }));
        }
        const landing = kit.feet(target),
          phase = (frame * 0.06) % 1,
          markRadius = (target.radius || 12) * 1.9;
        (kit.ring(vec3(landing.x, 0.8, landing.z), markRadius * (1.5 - 0.5 * phase), 3, BOUNCE_COLORS[2], 0.9, false),
          kit.ring(vec3(landing.x, 0.9, landing.z), markRadius * 0.5, 2.4, BOUNCE_COLORS[2], 0.9 * phase, false));
        for (let i = 0; i < 4; i++) {
          const angle = i * 1.5708 + frame * 0.05;
          kit.spike(
            vec3(
              landing.x + Math.cos(angle) * markRadius * 1.6,
              19 + 4 * Math.sin(frame * 0.3),
              landing.z + Math.sin(angle) * markRadius * 1.6,
            ),
            15,
            9,
            BOUNCE_COLORS[2],
            1,
            {
              dir: DOWN,
            },
          );
        }
        if (!use.away && motion.vy < -2) {
          const body = kit.body(user);
          for (let i = 0; i < 4; i++)
            kit.bar(
              vec3(body.x + kit.srnd(frame, i) * radius, body.y + 10, body.z + kit.srnd(frame, i + 5) * radius),
              vec3(body.x + kit.srnd(frame, i) * radius, body.y + 34, body.z + kit.srnd(frame, i + 5) * radius),
              1.8,
              BOUNCE_COLORS[1],
              0.9,
            );
        }
      }
    },
    hit(use, kit, hit) {
      const target = hit.t,
        feet = kit.feet(target),
        scale = sizeOf(kit, target),
        point = kit.body(target).add(vec3(0, kit.H(target) * 0.3, 0)),
        radius = (target.radius || 12) * 1.3;
      (impact(kit, point, BOUNCE_COLORS, 1.5 * scale, null, {
        up: 0.6,
      }),
        groundSlam(kit, feet, 0.8 * scale),
        spikeBurst(kit, point, show(aimAt(kit, use.f, target)), 20 * scale, [BOUNCE_COLORS[2], [255, 170, 60]], 12, 8, use.seed + hit.n),
        kit.spawn(26, (progress) => {
          for (let i = 0; i < 4; i++)
            boxArc(
              kit,
              vec3(feet.x, 2 + i * 11 * easeOut(progress), feet.z),
              radius * (1.3 + 0.6 * progress),
              i * 1.3,
              i * 1.3 + 5.4,
              5.4 * (1 - progress) + 0.8,
              3,
              i % 2 ? BOUNCE_COLORS[0] : BOUNCE_COLORS[2],
              1 - progress * progress,
              false,
              9,
              false,
            );
        }));
    },
  },
  // Retaliate: reds, and the pixel anger mark (four corner brackets round a gap).
  RETALIATE_COLORS = [
    [226, 70, 50],
    [255, 150, 90],
    [255, 230, 200],
    [120, 20, 20],
  ],
  ANGER_MARK = ['.#.#.', '##.##', '.....', '##.##', '.#.#.'],
  // Retaliate: while live a red anger mark throbs beside the user's head, and before the first hit six red streaks rise round its
  // body. Each hit: a claw swipe through the target, bigger with each hit up to the fifth, at a new angle and tilted the other
  // way on odd hits; 2 frames in, an impact (with its ground ring from the third hit on) and, from the third hit on, a spike
  // burst. The big 2D glows are hidden.
  RETALIATE = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      if (!use.live) return;
      const user = use.f,
        frame = kit.frame,
        dir = aimAt(kit, user, use.t),
        height = kit.H(user),
        radius = user.radius || 12,
        body = kit.body(user),
        pulse = 1 + 0.25 * Math.abs(Math.sin(frame * 0.4)),
        grow = Math.min(1, use.age / 4);
      if (
        (kit.voxels(
          ANGER_MARK,
          kit
            .head(user)
            .add(vec3(0, height * 0.3 + 5, 0))
            .addScaledVector(perp(dir), radius * 0.6),
          1.9 * pulse * Math.max(1, height / 44),
          show(dir),
          RETALIATE_COLORS[0],
          grow,
          false,
          1.4,
        ),
        !use.hits.length)
      )
        for (let i = 0; i < 6; i++) {
          const random = kit.rnd(use.seed, i),
            rise = (use.age * (1.2 + random) + random * height) % (height * 1.2),
            angle = i * 1.05 + frame * 0.06;
          kit.box(
            vec3(body.x + Math.cos(angle) * radius * 1.3, Math.max(0, user.z || 0) + rise, body.z + Math.sin(angle) * radius * 1.3),
            [1.8, 6, 1.8],
            RETALIATE_COLORS[i % 2],
            grow * (1 - rise / (height * 1.2)),
          );
        }
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aimAt(kit, user, target),
        contact = near(kit, user, target, dir),
        combo = Math.min(4, hit.n),
        clawSize = kit.H(target) * (0.5 + 0.1 * combo),
        scale = sizeOf(kit, target) * (0.8 + 0.15 * combo);
      (clawSwipe(kit, contact, dir, clawSize, [RETALIATE_COLORS[0], RETALIATE_COLORS[2]], hit.n * 2.1 + 0.6, 3, 14, hit.n % 2 ? -0.5 : 0.5),
        after(kit, 2, () => {
          (impact(kit, contact, RETALIATE_COLORS, 0.8 * scale, dir, {
            ring: combo >= 2,
          }),
            combo >= 2 && spikeBurst(kit, contact, show(dir), 15 * scale, RETALIATE_COLORS, 9, 8, use.seed + hit.n));
        }));
    },
  },
  // Gyro Ball: steel greys with a yellow.
  GYRO_COLORS = [
    [150, 162, 186],
    [200, 212, 232],
    [255, 214, 90],
    [84, 94, 120],
  ],
  // Gyro Ball: a dash. The user spins inside a gyro: a flat ring round its body, a tilted dark ring turning the other way, two
  // arcs of boxes whirling round it, three dark balls circling, and a ring at its feet. Each hit adds a spark-yellow spike
  // burst, small spark bursts thrown back toward the user every other frame for 14 frames, and a flat ring spinning out from
  // the contact point over 12 frames.
  GYRO_BALL = dash({
    colors: GYRO_COLORS,
    size: 1.4,
    aura(use, kit, body, motion, palette, grow) {
      const user = use.f,
        frame = kit.frame,
        radius = Math.max(user.radius || 12, kit.H(user) * 0.5) * 1.3;
      (circle(kit, body, yawQuat(frame * 0.5).multiply(pitchQuat(1.5708)), radius, 3.6, palette[0], grow, false, 10),
        circle(kit, body, yawQuat(-frame * 0.38).multiply(pitchQuat(0.9)), radius * 1.14, 3, palette[3], grow, false, 10),
        boxArc(kit, body, radius * 1.3, frame * 0.6, frame * 0.6 + 2.4, 5, 2.6, palette[1], grow, false, 8),
        boxArc(kit, body, radius * 1.3, frame * 0.6 + Math.PI, frame * 0.6 + Math.PI + 2.4, 5, 2.6, palette[1], grow, false, 8));
      for (let i = 0; i < 3; i++) {
        const angle = -frame * 0.7 + (i * TAU) / 3;
        kit.ball(vec3(body.x + Math.cos(angle) * radius * 1.3, body.y, body.z + Math.sin(angle) * radius * 1.3), 2.6, palette[3], grow);
      }
      kit.ring(kit.feet(user).setY(0.8), radius * 1.2, 2.6, palette[0], 0.7 * grow, false);
    },
    onHit(use, kit, hit, palette, contact, dir, scale) {
      (spikeBurst(kit, contact, show(dir), 14 * scale, [SPARK_YELLOW, palette[3]], 10, 8, use.seed + hit.n),
        kit.spawn(14, (progress, age) => {
          age % 2 ||
            kit.burst(contact, 4, 3.4, [SPARK_YELLOW, [255, 244, 170]], 14, {
              size: 2,
              dir: vec3(-dir.x, 0.6, -dir.z).normalize(),
              spread: 0.8,
            });
        }),
        kit.spawn(12, (progress) =>
          circle(
            kit,
            contact,
            yawQuat(progress * 6).multiply(pitchQuat(1.5708)),
            (8 + 16 * easeOut(progress)) * scale,
            3 * (1 - progress) + 0.5,
            palette[0],
            1 - progress * progress,
            false,
            10,
          ),
        ));
    },
  }),
  // Triple Axel: while live the user spins on ice: two pairs of ice arcs whirl round it (the low ones one way, the high ones
  // the other) over an ice ring at its feet. Each hit (n = 0, 1, 2; later hits count as the third) is bigger and higher than the
  // last: a level kick arc of dark, light and white layers sweeps round the target over 17 frames; 3 frames in, an impact
  // (with its ground ring on the third hit, which also raises ice spikes at its feet); and for 30 frames a row of snowflakes
  // over its head, one per hit so far, the newest growing in. The big 2D glows are hidden.
  TRIPLE_AXEL = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      if (!use.live) return;
      const user = use.f,
        frame = kit.frame,
        feet = kit.feet(user),
        radius = (user.radius || 12) * 1.7,
        grow = Math.min(1, use.age / 5);
      for (let i = 0; i < 2; i++) {
        const angle = frame * 0.7 + i * Math.PI;
        (boxArc(kit, vec3(feet.x, feet.y + 2.5, feet.z), radius, angle, angle + 2.2, 5, 2, ICE[0], grow, false, 8),
          boxArc(
            kit,
            vec3(feet.x, feet.y + kit.H(user) * 0.55, feet.z),
            radius * 0.8,
            -angle,
            -angle + 1.8,
            3.4,
            1.8,
            ICE[1],
            grow,
            false,
            7,
          ));
      }
      kit.ring(vec3(feet.x, 0.8, feet.z), radius * 1.1, 2.4, ICE[3], 0.7 * grow, false);
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aimAt(kit, user, target),
        combo = Math.min(2, hit.n),
        scale = sizeOf(kit, target),
        body = kit.body(target),
        radius = (target.radius || 12) * (1.5 + 0.35 * combo) + 4,
        y = body.y + (combo - 1) * kit.H(target) * 0.2,
        startAngle = Math.atan2(-dir.z, -dir.x) - 2.4,
        quat = show(dir);
      (kit.spawn(17, (progress) => {
        const head = startAngle + 4.8 * easeOut(progress * 2.2),
          tail = startAngle + 4.8 * easeOut(Math.max(0, progress * 2.2 - 1));
        head - tail < 0.05 ||
          (boxArc(
            kit,
            vec3(body.x, y, body.z),
            radius,
            tail,
            head,
            10 + 3.5 * combo,
            4.4,
            ICE[3],
            1 - progress * progress * progress,
            false,
            10,
          ),
          boxArc(
            kit,
            vec3(body.x, y + 2.6, body.z),
            radius * 1.02,
            tail,
            head,
            6 + 2 * combo,
            1.6,
            ICE[1],
            1 - progress * progress * progress,
            false,
            10,
          ),
          boxArc(
            kit,
            vec3(body.x, y + 1.6, body.z),
            radius * 1.14,
            tail,
            head,
            2.6,
            2.4,
            WHITE,
            1 - progress * progress * progress,
            false,
            10,
          ));
      }),
        after(kit, 3, () => {
          (impact(kit, near(kit, user, target, dir), ICE, (0.8 + 0.3 * combo) * scale, dir, {
            ring: combo === 2,
          }),
            combo === 2 &&
              kit.spikes(kit.feet(target), 6, (target.radius || 12) * 1.3, kit.H(target) * 0.7, [ICE[1], ICE[2], ICE[0]], 40, {
                lean: 1.2,
                ring: true,
                wide: 0.3,
              }));
        }),
        kit.spawn(30, (progress) => {
          const centre = kit.body(target).add(vec3(0, kit.H(target) * 0.8 + 8 + 6 * easeOut(progress * 2), 0)),
            across = vec3(1, 0, 0).applyQuaternion(quat),
            alpha = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1;
          for (let i = 0; i <= combo; i++) {
            const pos = centre.clone().addScaledVector(across, (i - combo / 2) * 21 * scale);
            (drawSnowflake(
              kit,
              pos,
              7.4 * scale * (i === combo ? easeOut(progress * 4) : 1),
              progress * 30 + i * 20,
              alpha,
              i === combo ? ICE[3] : ICE[0],
            ),
              kit.box(pos, 3.4 * scale, WHITE, alpha, {
                yaw: 0.785,
              }));
          }
        }));
    },
  },
  // Icicle Crash: a deeper ice blue.
  ICICLE_BLUE = [70, 150, 230],
  // An icicle hanging from pos, pointing along dir (default straight down): a pale spike, a shorter, wider blue one across it,
  // and a flat white cap at pos.
  drawIcicle = (kit, pos, length, width, alpha = 1, dir = null) => {
    const pointDir = dir || DOWN;
    (kit.spike(pos, length, width, ICE[0], alpha, {
      dir: pointDir,
    }),
      kit.spike(pos, length * 0.72, width * 1.2, ICICLE_BLUE, alpha, {
        dir: pointDir,
        yaw: 0.785,
      }),
      kit.box(pos, [width * 1.15, 2.4, width * 1.15], ICE[2], alpha, {
        yaw: 0.4,
      }));
  },
  // Icicle Crash: icicles hang 34 above the target's head, growing over 20 frames and trembling: five before the first hit, two
  // after it; before the first hit a ring also closes in at the target's feet. Each hit: three icicles drop from there onto
  // the ground round the target in 5 frames, then stand stuck in it, leaning out, for 48 frames; a pop, a shock ring, an icy
  // burst and frost puffs. The 2D glow particles are hidden.
  ICICLE_CRASH = {
    hideParticles: isGlow,
    frame(use, kit) {
      if (!use.live) return;
      const target = use.t,
        frame = kit.frame,
        feet = kit.feet(target),
        height = kit.H(target),
        grow = Math.min(1, use.age / 20),
        y = height + 34,
        count = use.hits.length ? 2 : 5;
      for (let i = 0; i < count; i++) {
        const angle = i * 1.257 + 0.4,
          distance = i ? 17 : 0;
        drawIcicle(
          kit,
          vec3(
            feet.x + Math.cos(angle) * distance + kit.srnd(frame, i) * 0.7 * grow,
            y + (i % 2) * 4,
            feet.z + Math.sin(angle) * distance * 0.8,
          ),
          (20 + 8 * kit.rnd(use.seed, i)) * (0.25 + 0.75 * grow),
          9 + 2 * kit.rnd(use.seed, i + 9),
        );
      }
      use.hits.length ||
        kit.ring(vec3(feet.x, 0.8, feet.z), (target.radius || 12) * (1.9 - 0.5 * ((frame * 0.05) % 1)), 2.6, ICE[0], 0.8 * grow, false);
    },
    hit(use, kit, hit) {
      const target = hit.t,
        feet = kit.feet(target),
        height = kit.H(target),
        radius = target.radius || 12,
        scale = sizeOf(kit, target),
        seed = use.seed + hit.n * 23,
        count = 3,
        // [x, z, length, tilt]: where each icicle lands (the first near the middle), its length and the way it points once
        // stuck (down, leaning out).
        icicles = [];
      for (let i = 0; i < count; i++) {
        const angle = kit.rnd(seed, i) * TAU,
          distance = i ? radius * (0.9 + 0.5 * kit.rnd(seed, i + 5)) : radius * 0.3;
        icicles.push([
          feet.x + Math.cos(angle) * distance,
          feet.z + Math.sin(angle) * distance,
          24 + 10 * kit.rnd(seed, i + 9),
          vec3(Math.cos(angle) * 0.22, -1, Math.sin(angle) * 0.22).normalize(),
        ]);
      }
      (kit.spawn(5, (progress) => {
        for (const [x, z, length] of icicles)
          drawIcicle(kit, vec3(x, length + (height + 36) * (1 - progress * progress), z), length * scale, 11 * scale);
      }),
        after(kit, 5, () => {
          kit.spawn(48, (progress, age) => {
            const alpha = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1;
            for (const [x, z, length, tilt] of icicles)
              drawIcicle(
                kit,
                vec3(x - tilt.x * length * scale, (length - 3) * scale * (1 - 0.15 * Math.min(1, age / 3)), z - tilt.z * length * scale),
                length * scale,
                11 * scale,
                alpha,
                tilt,
              );
          });
          const mid = vec3(feet.x, height * 0.4, feet.z);
          (kit.pop(mid, 6 * scale, ICE[0], 8, false),
            kit.shock(vec3(feet.x, 0.8, feet.z), 5, 34 * scale, ICE[0], 16, 3.5, false),
            kit.burst(mid, 12, 3.2, [ICE[1], ICICLE_BLUE, ICE[0]], 26, {
              size: 3,
              up: 0.9,
            }),
            kit.puffs(vec3(feet.x, 3, feet.z), 4, 5, FROST_COLORS[0], 28, 12));
        }));
    },
  },
  // Gunk Shot: the poison palette, a dark sludge purple and four garbage colours (brown, green, grey, yellow).
  POISON = paletteOf('poison'),
  SLUDGE_DARK = [70, 20, 90],
  GARBAGE_COLORS = [
    [128, 96, 56],
    [112, 150, 60],
    [156, 160, 170],
    [200, 180, 90],
  ];
/**
 * A pool of sludge on the ground at pos for life frames: a dark and a purple disc that spread over 6 frames, five splats round
 * them and three green bubbles rising over and over; it fades over the last 40%.
 */
function sludgePool(kit, pos, radius, seed, life = 56) {
  kit.spawn(life, (progress, age) => {
    const alpha = progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1,
      grow = easeOut(age / 6);
    (groundDisc(kit, pos, radius * grow, SLUDGE_DARK, alpha, 0.7), groundDisc(kit, pos, radius * 0.72 * grow, POISON[0], alpha, 0.9));
    for (let i = 0; i < 5; i++) {
      const angle = kit.rnd(seed, i) * TAU,
        distance = radius * (0.5 + 0.6 * kit.rnd(seed, i + 9)) * grow;
      groundDisc(
        kit,
        vec3(pos.x + Math.cos(angle) * distance, 0, pos.z + Math.sin(angle) * distance),
        radius * 0.28,
        i % 2 ? POISON[0] : SLUDGE_DARK,
        alpha,
        1,
      );
    }
    for (let i = 0; i < 3; i++) {
      const rise = (age * 0.05 + i / 3) % 1,
        angle = i * 2.1 + seed;
      kit.ball(
        vec3(pos.x + Math.cos(angle) * radius * 0.4, 1.5 + 9 * rise, pos.z + Math.sin(angle) * radius * 0.4),
        2.4 * (1 - rise),
        [150, 200, 70],
        alpha * (1 - rise),
      );
    }
  });
}
// Gunk Shot: a projectile in the poison palette. The ball is a wobbling dark sludge ball with a purple one on top, and four
// purple blobs and four bits of garbage stuck round it, turning. In flight, every other frame it drips a blob that falls and
// fades over 16 frames. If it is lost in flight it splashes: a small sludge pool and a burst. Each hit: two pops, a sludge
// burst thrown on, a burst of garbage and a sludge pool at the target's feet.
const GUNK_SHOT = projectile({
    type: 'poison',
    r: 9,
    ball(kit, pos, size, frame, palette) {
      const wobble = Math.sin(frame * 0.5) * 0.14;
      (kit.ball(pos, [size * (1 + wobble), size * (1 - wobble), size * (1 + wobble)], SLUDGE_DARK, 1, {
        yaw: frame * 0.12,
      }),
        kit.ball(pos.clone().add(vec3(0, size * 0.2, 0)), size * 0.8, palette[0], 1, {
          yaw: -frame * 0.2,
        }));
      for (let i = 0; i < 4; i++) {
        const angle = frame * 0.16 + i * 1.5708,
          dir = vec3(Math.cos(angle) * Math.cos(i), Math.sin(i * 1.3), Math.sin(angle) * Math.cos(i));
        (kit.ball(pos.clone().addScaledVector(dir, size * 0.75), size * 0.5, i % 2 ? palette[0] : palette[1], 1, {
          yaw: angle,
        }),
          kit.box(pos.clone().addScaledVector(dir, -size * 0.85), size * 0.52, GARBAGE_COLORS[i], 1, {
            yaw: angle,
            pitch: i,
          }));
      }
    },
    trail(kit, pos, size, frame, palette) {
      if (frame % 2) return;
      const from = pos.clone().add(vec3(kit.srnd(frame, 1) * size * 0.5, -size * 0.6, kit.srnd(frame, 2) * size * 0.5)),
        color = frame % 4 ? palette[0] : SLUDGE_DARK;
      kit.spawn(16, (progress, age) =>
        kit.ball(
          vec3(from.x, Math.max(1, from.y - age * age * 0.14), from.z),
          size * 0.42 * (1 - progress * 0.4),
          color,
          1 - progress * progress,
        ),
      );
    },
    miss(kit, pos, palette) {
      (sludgePool(kit, vec3(pos.x, 0, pos.z), 14, 7),
        kit.burst(pos, 8, 2.6, [SLUDGE_DARK, palette[0], GARBAGE_COLORS[0]], 24, {
          size: 3,
        }));
    },
    hit(use, kit, hit, palette, body, dir, scale) {
      (kit.pop(body, 9 * scale, palette[0], 10, false),
        kit.pop(body, 6 * scale, SLUDGE_DARK, 12, false),
        kit.burst(body, 12, 3.2, [SLUDGE_DARK, palette[0], palette[1]], 30, {
          size: 3.6 * scale,
          dir: dir,
          spread: 0.9,
        }),
        kit.burst(body, 7, 3.6, GARBAGE_COLORS, 36, {
          size: 3.8,
          up: 0.9,
          shrink: false,
        }),
        sludgePool(kit, kit.feet(hit.t).setY(0), 17 * scale, use.seed));
    },
  }),
  // Lunge: a lance of length pointing along dir with its point at tip: a light green spike head (0.45 of the length) with a
  // wider green one across it, a dark shaft behind it and a block where they meet.
  drawLance = (kit, tip, dir, length, width, alpha = 1) => {
    const head = tip.clone().addScaledVector(dir, -length * 0.45);
    (kit.spike(head, length * 0.45, width, BUG[1], alpha, {
      dir: dir,
    }),
      kit.spike(head, length * 0.3, width * 1.25, BUG[0], alpha, {
        dir: dir,
        yaw: 0.785,
      }),
      kit.bar(tip.clone().addScaledVector(dir, -length), head, width * 0.4, BUG[3], alpha),
      kit.box(head, [width * 1.3, width * 1.3, width * 1.3], BUG[0], alpha, {
        yaw: Math.atan2(-dir.z, dir.x),
      }));
  },
  // Lunge: before the first hit the lance juts from the user toward the target, jabbing, and a ring closes in at the user's
  // feet. Each hit: for 30 frames the lance drives in from 30 back and through the target until its point comes out the far
  // side, and pulls back from frame 22; bits burst out of the far side every 4 frames; 3 frames in, an impact and a spike burst
  // at the contact point, and a smaller one where it comes out. When the target's stat stages change after a hit (its Attack
  // falls), up to 40 frames after the end, one down arrow shows on it once. The big 2D glows are hidden.
  LUNGE = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      const data = use.data;
      if (
        (snapshotStart(use),
        !data.fell &&
          use.hits.length &&
          stagesChanged(use, use.t) &&
          (use.live || kit.frame - use.ended < 40) &&
          ((data.fell = true), statArrows(kit, use.t, show(aimAt(kit, use.f, use.t)), true, 1, 0, null, 3, 32)),
        !use.live || use.hits.length)
      )
        return;
      const user = use.f,
        dir = aimAt(kit, user, use.t),
        radius = user.radius || 12,
        pulse = 0.5 + 0.5 * Math.sin(use.age * 0.5),
        length = Math.max(34, radius * 2.6);
      drawLance(kit, kit.front(user, 1).addScaledVector(dir, length * 0.7 - 5 * pulse), dir, length, 9, Math.min(1, use.age / 4));
      const phase = (use.age * 0.07) % 1;
      kit.ring(kit.feet(user).setY(0.8), radius * (2 - phase), 2.6, BUG[0], 0.8 * phase, false);
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aimAt(kit, user, target),
        contact = near(kit, user, target, dir),
        scale = sizeOf(kit, target),
        radius = target.radius || 12,
        length = Math.max(60 * scale, radius * 4.4),
        // (data is not used.)
        data = use.data;
      (kit.spawn(30, (progress, age) => {
        const thrust = easeOut(Math.min(1, age / 4)),
          point = near(kit, user, target, dir),
          tip = point
            .clone()
            .addScaledVector(dir, -30 * scale * (1 - thrust) + (radius * 2.3 + 8) * thrust - (age > 22 ? (age - 22) * 3 : 0)),
          alpha = progress > 0.8 ? 1 - (progress - 0.8) / 0.2 : 1;
        (drawLance(kit, tip, dir, length, 12 * scale, alpha),
          age > 3 &&
            age % 4 === 0 &&
            kit.burst(kit.body(target).addScaledVector(dir, radius), 2, 2.4, [BUG[0], BUG[2]], 14, {
              size: 2.4,
              dir: dir,
              spread: 0.5,
            }));
      }),
        after(kit, 3, () => {
          (impact(kit, contact, BUG, 1.2 * scale, dir),
            spikeBurst(kit, contact, show(dir), 16 * scale, BUG, 10, 7, use.seed + hit.n),
            spikeBurst(
              kit,
              kit.body(target).addScaledVector(dir, radius * 1.1),
              show(dir),
              12 * scale,
              [BUG[1], BUG[3]],
              10,
              6,
              use.seed + hit.n + 5,
            ));
        }));
    },
  },
  // Head Smash: the rock palette (as the kit's TYPE.rock).
  ROCK = [
    [150, 128, 96],
    [196, 176, 140],
    [240, 230, 208],
    [92, 76, 54],
  ],
  // Head Smash: a dash that also breaks the ground under the target (slam). A rock helmet covers the user's head (six rock
  // blocks and a spike pointing ahead), until 8 frames after the first hit. Each hit adds a burst of rock chunks and a spike
  // burst; if the user then loses hp within 40 frames (the recoil), a red spike burst and a pop at its head, and three yellow
  // stars circling its head for 30 frames.
  HEAD_SMASH = dash({
    colors: ROCK,
    size: 1.9,
    slam: true,
    aura(use, kit, body, motion, palette, grow) {
      const user = use.f,
        radius = user.radius || 12,
        dir = motion.hot || use.hits.length ? motion.dir : aimAt(kit, user, use.t),
        crest = kit.head(user).addScaledVector(dir, radius * 0.3),
        scale = Math.max(1, kit.H(user) / 44);
      if (!(use.hits.length && kit.frame - use.hits[0].at > 8)) {
        for (let i = 0; i < 6; i++) {
          const angle = i * 1.047,
            offsetDir = vec3(Math.cos(angle) * 0.9, 0.5 + 0.5 * (i % 2), Math.sin(angle) * 0.9);
          kit.box(crest.clone().addScaledVector(offsetDir, 6 * scale), (6 + 2 * (i % 3)) * scale, palette[i % 2 ? 0 : 3], grow, {
            yaw: angle,
            pitch: i,
          });
        }
        kit.spike(crest.clone().addScaledVector(dir, 4 * scale), 14 * scale, 11 * scale, palette[1], grow, {
          dir: vec3(dir.x, 0.25, dir.z).normalize(),
        });
      }
    },
    onHit(use, kit, hit, palette, contact, dir, scale) {
      const user = use.f,
        quat = facing(dir);
      (kit.burst(contact, 12, 4.2, [palette[0], palette[3], palette[1]], 34, {
        size: 5,
        shrink: false,
        up: 0.7,
      }),
        spikeBurst(kit, contact, quat, 16 * scale, palette, 10, 8, use.seed),
        onUserHurt(kit, use, () => {
          const head = kit.head(user);
          (spikeBurst(kit, head, quat, 12, RECOIL_COLORS, 10, 7, use.seed + 3),
            kit.pop(head, 5.5, RECOIL_COLORS[0], 9, false),
            kit.spawn(30, (progress, age) => {
              const centre = kit.head(user).add(vec3(0, 8, 0));
              for (let i = 0; i < 3; i++) {
                const angle = age * 0.3 + (i * TAU) / 3;
                kit.voxels(
                  'star',
                  vec3(centre.x + Math.cos(angle) * 9, centre.y, centre.z + Math.sin(angle) * 9),
                  1.4,
                  show(dir),
                  [255, 226, 110],
                  progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1,
                  false,
                  1.4,
                );
              }
            }));
        }));
    },
  }),
  // Pain Split: pinks, and the left and right halves of the kit's pixel heart.
  PAIN_SPLIT_COLORS = [
    [236, 70, 110],
    [255, 150, 180],
    [255, 226, 236],
    [140, 30, 70],
  ],
  HEART_LEFT = ['.#.', '###', '###', '.##', '..#'],
  HEART_RIGHT = ['.#.', '###', '###', '##.', '#..'],
  // Pain Split: while live, a pixel heart hangs 26 above the midpoint of the two fighters, growing over 30 frames and
  // throbbing, with a light line flickering down its middle; pink balls stream into it in arcs from both fighters, and rings
  // lie at both fighters' feet. As soon as either fighter's hp changes (the split), it all gives way, once, to splitHeart.
  PAIN_SPLIT = {
    frame(use, kit) {
      const data = use.data;
      if (
        (snapshotStart(use),
        !use.live ||
          (!data.split && (use.f.hp !== data.hp0 || use.t.hp !== data.thp0) && ((data.split = true), splitHeart(use, kit)), data.split))
      )
        return;
      const user = use.f,
        target = use.t,
        frame = kit.frame,
        userBody = kit.body(user),
        targetBody = kit.body(target),
        heartPos = userBody
          .clone()
          .lerp(targetBody, 0.5)
          .add(vec3(0, 26, 0)),
        quat = show(aimAt(kit, user, target)),
        grow = Math.min(1, use.age / 6),
        charge = Math.min(1, use.age / 30),
        pulse = 1 + 0.15 * Math.abs(Math.sin(frame * 0.35));
      for (const from of [userBody, targetBody])
        for (let i = 0; i < 5; i++) {
          const phase = (frame * 0.04 + i / 5) % 1,
            pos = from.clone().lerp(heartPos, phase);
          ((pos.y += Math.sin(phase * Math.PI) * 9),
            kit.ball(pos, 4.4 * (1 - phase * 0.4), PAIN_SPLIT_COLORS[i % 2], grow, {
              yaw: frame * 0.2 + i,
            }));
        }
      (kit.voxels('heart', heartPos, (3.4 + 4 * charge) * pulse, quat, PAIN_SPLIT_COLORS[3], grow, false, 1.2),
        kit.voxels('heart', heartPos, (3 + 3.6 * charge) * pulse, quat, PAIN_SPLIT_COLORS[0], grow, false, 2),
        kit.voxels('heart', heartPos, (1.7 + 2 * charge) * pulse, quat, PAIN_SPLIT_COLORS[1], grow, false, 3.6),
        kit.bar(
          heartPos.clone().add(vec3(0, 20 * charge, 0)),
          heartPos.clone().add(vec3(0, -20 * charge, 0)),
          1.6,
          PAIN_SPLIT_COLORS[2],
          grow * (0.5 + 0.5 * Math.sin(frame * 0.35)),
          false,
          1.6,
        ));
      for (const fighter of [user, target])
        kit.ring(kit.feet(fighter).setY(0.8), (fighter.radius || 12) * 1.5, 2.4, PAIN_SPLIT_COLORS[0], 0.7 * grow, false);
    },
  };
/**
 * Pain Split's split: the heart breaks in two at the midpoint; over 40 frames the left half flies to the user and the right
 * half to the target, arcing up and fading at the end, with a spike burst where it broke. 26 frames in, each fighter gets a
 * shock ring and a pink burst. (The body sits in a bare block, which changes nothing.)
 */
function splitHeart(use, kit) {
  {
    const user = use.f,
      target = use.t,
      quat = show(aimAt(kit, user, target)),
      centre = kit
        .body(user)
        .lerp(kit.body(target), 0.5)
        .add(vec3(0, 26, 0));
    (kit.spawn(40, (progress) => {
      const travel = ease(clamp01(progress * 1.7 - 0.25)),
        alpha = progress > 0.8 ? 1 - (progress - 0.8) / 0.2 : 1;
      [
        [user, HEART_LEFT],
        [target, HEART_RIGHT],
      ].forEach(([fighter, shape], index) => {
        const pos = centre.clone().lerp(kit.body(fighter).add(vec3(0, kit.H(fighter) * 0.5, 0)), travel);
        ((pos.y += Math.sin(travel * Math.PI) * 8),
          pos.addScaledVector(vec3(1, 0, 0).applyQuaternion(quat), (index ? 1 : -1) * 5 * (1 - travel)),
          kit.voxels(shape, pos, 7.4, quat, PAIN_SPLIT_COLORS[0], alpha, false, 1.6),
          kit.voxels(shape, pos, 4.6, quat, PAIN_SPLIT_COLORS[1], alpha, false, 2.6));
      });
    }),
      spikeBurst(kit, centre, quat, 16, [PAIN_SPLIT_COLORS[2], PAIN_SPLIT_COLORS[1]], 9, 8, use.seed));
    for (const fighter of [user, target])
      after(kit, 26, () => {
        (kit.shock(kit.feet(fighter).setY(0.8), 5, 32, PAIN_SPLIT_COLORS[1], 16, 3.5, false),
          kit.burst(kit.body(fighter), 6, 2, [PAIN_SPLIT_COLORS[0], PAIN_SPLIT_COLORS[1]], 20, {
            size: 2.4,
          }));
      });
  }
}
// Aqua Jet: a dash in the water palette, without speed streaks. Standing still before the first hit, two water arcs whirl round
// the user's body and five drops rise round it. While it rushes it is wrapped in water: three rings along its rush, smaller
// toward the front and turning in turn, a spike for the nose, and three drops shed behind it every frame that fall over 12
// frames. Each hit adds a water burst and two shock rings 4 frames apart.
const AQUA_JET = dash({
  type: 'water',
  size: 1.1,
  streaks: false,
  aura(use, kit, body, motion, palette, grow) {
    const user = use.f,
      frame = kit.frame,
      radius = user.radius || 12,
      height = kit.H(user),
      dir = motion.dir,
      ringSize = Math.max(radius, height * 0.5);
    if (!motion.hot) {
      if (use.hits.length) return;
      for (let i = 0; i < 2; i++) {
        const angle = frame * 0.5 + i * Math.PI;
        boxArc(kit, vec3(body.x, body.y - height * 0.2, body.z), radius * 1.6, angle, angle + 2.2, 5, 2.4, palette[i], grow, false, 8);
      }
      for (let i = 0; i < 5; i++) {
        const rise = (frame * 1.6 + i * 9) % (height * 1.1),
          angle = i * 1.3 + frame * 0.2;
        kit.box(
          vec3(body.x + Math.cos(angle) * radius * 1.3, Math.max(0, user.z || 0) + rise, body.z + Math.sin(angle) * radius * 1.3),
          2.8,
          palette[i % 2],
          grow * (1 - rise / (height * 1.1)),
        );
      }
      return;
    }
    const quat = quatToward(dir);
    for (let i = 0; i < 3; i++)
      circle(
        kit,
        body.clone().addScaledVector(dir, radius * (0.9 + i * 0.8)),
        roll(quat, frame * 0.3 * (i % 2 ? 1 : -1)),
        ringSize * (1.15 - i * 0.33),
        3.8 - i * 0.6,
        [palette[0], palette[1], palette[2]][i],
        grow,
        false,
        8,
      );
    kit.spike(body.clone().addScaledVector(dir, radius * 2.6), 10, ringSize * 0.5, palette[2], grow, {
      dir: dir,
    });
    for (let i = 0; i < 3; i++) {
      const from = body
          .clone()
          .addScaledVector(perp(dir), kit.srnd(frame, i) * radius)
          .add(vec3(0, kit.srnd(frame, i + 5) * height * 0.3, 0))
          .addScaledVector(dir, -radius),
        color = palette[(frame + i) % 2 ? 0 : 1];
      kit.spawn(12, (progress, age) =>
        kit.box(vec3(from.x, Math.max(1, from.y - age * age * 0.06), from.z), 5 * (1 - progress * 0.7), color, 1 - progress * progress, {
          yaw: age * 0.3,
        }),
      );
    }
  },
  onHit(use, kit, hit, palette, contact, dir, scale) {
    kit.burst(contact, 14, 3.4, [palette[0], palette[1], [236, 250, 255]], 30, {
      size: 3,
      up: 1,
    });
    for (let i = 0; i < 2; i++)
      after(kit, i * 4, () => kit.shock(vec3(contact.x, 0.8, contact.z), 6, 36 * scale, palette[1], 18, 4, false));
  },
});
/**
 * Whether the move's 2D effect just burst (call it every frame; it keeps np and tr in use.data): true while the move is live,
 * from age 6, when the move's own 2D particles grew by threshold or more since the last call, or the camera's shake (trauma)
 * rose by 0.3 or more. The def needs track for use.parts.
 */
function burstIn2D(use, kit, threshold = 16) {
  const data = use.data,
    partCount = use.parts.length,
    trauma = kit.b?.cam?.trauma || 0,
    prevCount = data.np ?? partCount,
    prevTrauma = data.tr ?? trauma;
  return (
    (data.np = partCount),
    (data.tr = trauma),
    use.live && use.age >= 6 && (partCount - prevCount >= threshold || trauma - prevTrauma >= 0.3)
  );
}
// Lava Plume: while live, a lava pool spreads at the user's feet over 20 frames with embers rising from it. The plume starts
// (data.t0) on the first frame the move's 2D effect bursts (burstIn2D) or on the first hit: for 40 frames a ring of lava races
// out from the user's feet to 70 beyond the pool, over a dark disc, with twelve lava columns rising and falling along it,
// topped with pale blocks. Each hit: on the first, an impact on the target and a lava pool; on later ones a molten rock falls
// from 120 above onto the target over 5 frames, then an impact, a lava pool and smoke. The big 2D glows are hidden.
const LAVA_PLUME = {
    track: true,
    hideParticles: isBigGlow,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame;
      // data.g, data.R: the user's feet and the pool radius, kept from the last live frame.
      (use.live && ((data.g = kit.feet(user)), (data.R = (user.radius || 12) * 1.4 + 6)),
        burstIn2D(use, kit, 18) && data.t0 == null && (data.t0 = frame));
      const feet = data.g;
      if (!feet) return;
      if (data.t0 == null) {
        if (!use.live) return;
        const grow = Math.min(1, use.age / 20);
        (groundDisc(kit, feet, data.R * (0.5 + 0.5 * grow), LAVA_COLORS[3], 1, 0.7),
          groundDisc(kit, feet, data.R * 0.7 * grow, LAVA_COLORS[0], 1, 0.9));
        for (let i = 0; i < 5; i++) {
          const rise = (frame * 0.06 + i / 5) % 1,
            angle = i * 1.9;
          kit.box(
            vec3(feet.x + Math.cos(angle) * data.R * 0.5, 1.5 + 8 * rise, feet.z + Math.sin(angle) * data.R * 0.5),
            3.4 * (1 - rise),
            LAVA_COLORS[(i % 2) + 1],
            1,
            {
              yaw: i,
            },
          );
        }
        return;
      }
      const age = frame - data.t0;
      if (age > 40) return;
      const progress = age / 40,
        radius = data.R + 70 * easeOut(progress),
        alpha = 1 - progress * progress,
        count = 12;
      (groundDisc(kit, feet, radius, LAVA_COLORS[3], alpha * 0.8, 0.7),
        kit.ring(vec3(feet.x, 0.9, feet.z), radius, 6, LAVA_COLORS[0], alpha, false));
      for (let i = 0; i < count; i++) {
        const angle = (i * TAU) / count + 0.2,
          height = (16 + 12 * kit.rnd(use.seed, i)) * Math.sin(Math.min(1, progress * 1.4) * Math.PI) + 2,
          x = feet.x + Math.cos(angle) * radius,
          z = feet.z + Math.sin(angle) * radius;
        (kit.box(vec3(x, height * 0.5, z), [6, height, 6], LAVA_COLORS[i % 2], alpha, {
          yaw: angle,
        }),
          kit.box(vec3(x, height + 3, z), 4.4, LAVA_COLORS[2], alpha, {
            yaw: angle + frame * 0.2,
          }));
      }
    },
    hit(use, kit, hit) {
      const data = use.data,
        target = hit.t,
        feet = kit.feet(target),
        seed = use.seed + hit.n * 53,
        scale = sizeOf(kit, target);
      data.t0 == null && (data.t0 = kit.frame);
      const landing = vec3(feet.x + kit.srnd(seed, 1) * 6, kit.H(target) * 0.5, feet.z + kit.srnd(seed, 2) * 6);
      if (hit.n === 0) {
        (impact(kit, landing, LAVA_COLORS, 1.2 * scale, null, {
          cols: [LAVA_COLORS[0], LAVA_COLORS[1], ROCK_DARK],
          up: 0.8,
        }),
          lavaPool(kit, vec3(landing.x, 0, landing.z), 14 * scale, seed));
        return;
      }
      const start = landing.clone().add(vec3(kit.srnd(seed, 3) * 24, 120, kit.srnd(seed, 4) * 24));
      (kit.spawn(5, (progress, age) => {
        const pos = start.clone().lerp(landing, progress);
        (drawLavaRock(kit, pos, 7 * scale, age),
          kit.bar(start.clone().lerp(landing, Math.max(0, progress - 0.3)), pos, 5, LAVA_COLORS[1], 0.8));
      }),
        after(kit, 5, () => {
          (impact(kit, landing, LAVA_COLORS, 1.1 * scale, null, {
            cols: [LAVA_COLORS[0], LAVA_COLORS[1], ROCK_DARK],
            up: 0.8,
          }),
            lavaPool(kit, vec3(landing.x, 0, landing.z), 13 * scale, seed),
            kit.puffs(landing, 3, 5, SMOKE, 30, 10, 0.6));
        }));
    },
  },
  // Night Daze: dark purple, purple, pink and near black.
  NIGHT_COLORS = [
    [40, 24, 60],
    [86, 52, 120],
    [226, 80, 200],
    [14, 8, 24],
  ],
  // Night Daze: while live, before the burst, a dark orb grows over the user's head over 22 frames, with six purple and pink
  // cubes spiralling in. The burst starts (data.t0) on the first frame the move's 2D effect bursts (burstIn2D) or on the first
  // hit: for 36 frames a ring of darkness races out from the user's feet to a radius of 144, over a dark disc, with sixteen
  // dark pillars rising and falling along it. Each hit: four dark pillars shoot up round the target for 22 frames under a pink
  // slab, an impact and a shock ring. The 2D glow particles are hidden.
  NIGHT_DAZE = {
    track: true,
    hideParticles: isGlow,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame;
      (use.live && (data.g = kit.feet(user)), burstIn2D(use, kit, 10) && data.t0 == null && (data.t0 = frame));
      const feet = data.g;
      if (!feet) return;
      if (data.t0 == null) {
        if (!use.live) return;
        const grow = Math.min(1, use.age / 22),
          orbPos = kit.head(user).add(vec3(0, 12 + 6 * grow, 0)),
          orbSize = 4 + 7 * grow;
        (kit.ball(orbPos, orbSize, NIGHT_COLORS[3], 1, {
          yaw: frame * 0.2,
        }),
          kit.ball(orbPos, orbSize * 1.25, NIGHT_COLORS[0], 0.6, {
            yaw: -frame * 0.15,
          }));
        for (let i = 0; i < 6; i++) {
          const angle = frame * 0.25 + i * 1.047,
            distance = orbSize * (3 - 2 * ((frame * 0.06 + i * 0.17) % 1));
          kit.box(
            orbPos.clone().add(vec3(Math.cos(angle) * distance, Math.sin(angle * 1.3) * distance * 0.5, Math.sin(angle) * distance)),
            2.4,
            i % 2 ? NIGHT_COLORS[2] : NIGHT_COLORS[1],
            1,
            {
              yaw: angle,
            },
          );
        }
        return;
      }
      const age = frame - data.t0;
      if (age > 36) return;
      const progress = age / 36,
        radius = 14 + 130 * easeOut(progress),
        alpha = 1 - progress * progress * progress,
        count = 16;
      (groundDisc(kit, feet, radius, NIGHT_COLORS[3], 0.6 * alpha, 0.7),
        kit.ring(vec3(feet.x, 1, feet.z), radius, 5, NIGHT_COLORS[2], alpha, false));
      for (let i = 0; i < count; i++) {
        const angle = (i * TAU) / count + kit.rnd(use.seed, i) * 0.2,
          height = (16 + 14 * kit.rnd(use.seed, i + 20)) * Math.sin(Math.min(1, progress * 1.3) * Math.PI) + 2,
          x = feet.x + Math.cos(angle) * radius,
          z = feet.z + Math.sin(angle) * radius;
        (kit.box(vec3(x, height * 0.5, z), [8, height, 12], i % 2 ? NIGHT_COLORS[0] : NIGHT_COLORS[3], alpha, {
          yaw: -angle,
        }),
          kit.box(vec3(x, height + 1.5, z), [8.4, 2.4, 12.4], i % 3 ? NIGHT_COLORS[1] : NIGHT_COLORS[2], alpha, {
            yaw: -angle,
          }));
      }
    },
    hit(use, kit, hit) {
      const data = use.data,
        target = hit.t,
        feet = kit.feet(target),
        height = kit.H(target),
        radius = target.radius || 12,
        scale = sizeOf(kit, target);
      (data.t0 == null && (data.t0 = kit.frame),
        kit.spawn(22, (progress) => {
          const rise = easeOut(progress * 3) * (progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1),
            pillarHeight = height * 1.7 * rise;
          for (let i = 0; i < 4; i++) {
            const angle = i * 1.5708 + 0.5;
            kit.box(
              vec3(feet.x + Math.cos(angle) * radius * 0.7, pillarHeight * 0.5, feet.z + Math.sin(angle) * radius * 0.7),
              [radius * 0.9, pillarHeight, radius * 0.9],
              i % 2 ? NIGHT_COLORS[0] : NIGHT_COLORS[3],
              1,
              {
                yaw: angle,
              },
            );
          }
          kit.box(vec3(feet.x, pillarHeight + 2, feet.z), [radius * 1.6, 3, radius * 1.6], NIGHT_COLORS[2], 1 - progress, {
            yaw: 0.5,
          });
        }),
        impact(kit, kit.body(target), [NIGHT_COLORS[0], NIGHT_COLORS[1], NIGHT_COLORS[2], NIGHT_COLORS[3]], 1.1 * scale),
        kit.shock(vec3(feet.x, 0.8, feet.z), 6, 40 * scale, NIGHT_COLORS[2], 18, 4, false));
    },
  },
  // Thunder Fang: before the first hit, two rows of three light yellow fangs (the top ones pointing down, the bottom ones up)
  // snap open and shut in front of the user, with small bolts crackling there every other frame. Each hit: for 16 frames a big
  // jaw bites the target: dark orange gums with five fangs above and four below slam shut within ~6 frames and fade over the
  // last 30%; 5 frames in, an impact, a forked bolt striking down on it from 140 above for 9 frames (re-jagged every 2 frames)
  // and small bolts crackling on its body every other frame for 20 frames. The big 2D glows are hidden.
  THUNDER_FANG = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const user = use.f,
        front = kit.front(user, 1.3),
        dir = aimAt(kit, user, use.t),
        quat = facing(dir),
        across = vec3(1, 0, 0).applyQuaternion(quat),
        gap = 3 + 3 * Math.abs(Math.sin(use.age * 0.35)),
        frame = kit.frame;
      for (let i = -1; i <= 1; i++)
        (kit.spike(
          front
            .clone()
            .addScaledVector(across, i * 4.4)
            .add(vec3(0, gap + 6, 0)),
          6,
          3.8,
          ELECTRIC_COLORS[1],
          1,
          {
            dir: DOWN,
          },
        ),
          kit.spike(
            front
              .clone()
              .addScaledVector(across, i * 4.4 + 2.2)
              .add(vec3(0, -gap - 6, 0)),
            6,
            3.8,
            ELECTRIC_COLORS[1],
            1,
            {
              dir: UP,
            },
          ));
      frame % 2 === 0 && sparkBolts(kit, front, 10, frame, 2, 1.2);
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aimAt(kit, user, target),
        quat = show(dir),
        scale = sizeOf(kit, target),
        contact = near(kit, user, target, dir),
        jawSize = kit.H(target) * 0.5,
        across = vec3(1, 0, 0).applyQuaternion(quat),
        teeth = 5,
        toothWidth = jawSize * 0.42,
        seed = use.seed + hit.n * 71;
      (kit.spawn(16, (progress) => {
        const bite = easeOut(Math.min(1, progress * 2.6)),
          gap = jawSize * 1.5 * (1 - bite),
          alpha = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1;
        for (const jaw of [1, -1]) {
          kit.box(
            contact.clone().add(vec3(0, jaw * (gap + jawSize * 0.95), 0)),
            [toothWidth * teeth * 1.05, jawSize * 0.34, toothWidth * 1.2],
            ELECTRIC_COLORS[3],
            alpha,
            {
              q: quat,
            },
          );
          for (let i = 0; i < teeth; i++) {
            const offset = (i - (teeth - 1) / 2) * toothWidth * 1.05 + (jaw < 0 ? toothWidth * 0.5 : 0),
              toothLength = jawSize * (0.8 - 0.12 * Math.abs(i - (teeth - 1) / 2));
            (jaw < 0 && i === teeth - 1) ||
              kit.spike(
                contact
                  .clone()
                  .addScaledVector(across, offset)
                  .add(vec3(0, jaw * (gap + jawSize * 0.8), 0)),
                toothLength,
                toothWidth,
                ELECTRIC_COLORS[1],
                alpha,
                {
                  dir: vec3(0, -jaw, 0),
                },
              );
          }
        }
      }),
        after(kit, 5, () => {
          impact(kit, contact, ELECTRIC_COLORS, 0.9 * scale, dir);
          const sky = contact.clone().add(vec3(kit.srnd(seed, 1) * 24, 140, kit.srnd(seed, 2) * 18));
          (kit.spawn(9, (progress, age) => {
            const boltSeed = seed + (age >> 1) * 17,
              alpha = 1 - progress * progress;
            (kit.bolt(sky, contact, 4 * scale, ELECTRIC_COLORS[0], alpha, boltSeed, 12, 8, false),
              kit.bolt(sky, contact, 1.8 * scale, ELECTRIC_COLORS[2], alpha, boltSeed, 12, 8, false));
          }),
            kit.spawn(20, (progress, age) => {
              age % 2 === 0 && sparkBolts(kit, kit.body(target), (target.radius || 12) * 1.8, seed + age, 3, 1.5, 1 - progress);
            }));
        }));
    },
  },
  // Spit Up: blues.
  SPIT_COLORS = [
    [70, 150, 240],
    [150, 210, 255],
    [236, 250, 255],
    [30, 80, 190],
  ],
  // A stockpiled blob: a wobbling dark blue ball with a blue one on top and a pale glint block.
  drawBlob = (kit, pos, size, frame, alpha = 1) => {
    const wobble = Math.sin(frame * 0.5) * 0.15;
    (kit.ball(pos, [size * (1 + wobble), size * (1 - wobble), size * (1 + wobble)], SPIT_COLORS[3], alpha, {
      yaw: frame * 0.2,
    }),
      kit.ball(pos.clone().add(vec3(0, size * 0.22, 0)), size * 0.8, SPIT_COLORS[0], alpha, {
        yaw: -frame * 0.2,
      }),
      kit.box(pos.clone().add(vec3(size * 0.4, size * 0.5, 0)), size * 0.36, SPIT_COLORS[2], alpha, {
        yaw: frame * 0.3,
      }));
  },
  // Spit Up: before the throw, the stockpiled blobs float side by side in front of the user, bobbing and growing over 14
  // frames: one per stockpile (data.n, read from the battle's "STOCKPILE n" texts within 90 px of the user, at most 3; at least
  // one), the second a little higher, the newest swelling for 8 frames when the count goes up. Once the move's 2D visuals are
  // past 16% of the way to the target and under 90 px across, a big blob rides on them (data.flew), dripping every other frame,
  // until the first hit. Each hit: if no blob flew, one arcs from in front of the user to the target in 5 frames with a streak;
  // then two pops, a burst thrown on, a splash of ten water columns round the target's feet for 24 frames and a puddle for 40.
  // The big 2D glows are hidden.
  SPIT_UP = {
    track: true,
    hideParticles: isBigGlow,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame;
      if (!use.live || use.hits.length) return;
      const lead = leadingEdge(use, kit);
      if (lead && lead.k > 0.16 && lead.w < 90) {
        if (
          ((data.flew = true),
          (data.pos = data.pos ? data.pos.lerp(lead.p, 0.7) : lead.p.clone()),
          drawBlob(kit, data.pos, 13.5, frame * 2),
          frame % 2 === 0)
        ) {
          const from = data.pos.clone().add(vec3(kit.srnd(frame, 1) * 5, -4, kit.srnd(frame, 2) * 5)),
            color = frame % 4 ? SPIT_COLORS[0] : SPIT_COLORS[3];
          kit.spawn(14, (progress, age) =>
            kit.ball(
              vec3(from.x, Math.max(1, from.y - age * age * 0.12), from.z),
              5 * (1 - progress * 0.5),
              color,
              1 - progress * progress,
            ),
          );
        }
        return;
      }
      if (data.flew) return;
      for (const text of kit.b?.texts || []) {
        const match = /^STOCKPILE (\d)/.exec(text.str || '');
        match &&
          Math.hypot(text.x - user.x, text.y - user.y) < 90 &&
          +match[1] > (data.n || 0) &&
          ((data.n = Math.min(3, +match[1])), (data.nAt = frame));
      }
      const dir = aimAt(kit, user, use.t),
        side = perp(dir),
        front = kit.front(user, 1.3),
        grow = Math.min(1, use.age / 14),
        count = Math.max(1, data.n || 0),
        pop = 1 + 0.5 * Math.max(0, 1 - (frame - (data.nAt ?? -99)) / 8);
      for (let i = 0; i < count; i++)
        drawBlob(
          kit,
          front
            .clone()
            .addScaledVector(side, (i - (count - 1) / 2) * 15)
            .add(vec3(0, Math.sin(frame * 0.3 + i * 2) * 2 + (i === 1 ? 7 : 0), 0)),
          (4.2 + 4.4 * grow) * (i === count - 1 ? pop : 1) * (1 + 0.1 * Math.sin(frame * 0.6 + i)),
          frame + i * 9,
        );
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        seed = use.seed + hit.n * 37,
        dir = aimAt(kit, user, target),
        from = kit.front(user, 1.3),
        point = kit.body(target).add(vec3(kit.srnd(seed, 4) * 5, kit.srnd(seed, 5) * 6, kit.srnd(seed, 6) * 5)),
        scale = sizeOf(kit, target),
        delay = use.data.flew ? 0 : 5;
      (delay &&
        kit.spawn(5, (progress, age) => {
          const pos = from.clone().lerp(point, progress);
          ((pos.y += Math.sin(progress * Math.PI) * 5),
            drawBlob(kit, pos, 11, age * 3),
            kit.bar(from.clone().lerp(point, Math.max(0, progress - 0.35)), pos, 6, SPIT_COLORS[1], 0.7));
        }),
        after(kit, delay, () => {
          (kit.pop(point, 12 * scale, SPIT_COLORS[0], 11, false),
            kit.pop(point, 7 * scale, SPIT_COLORS[2], 7, false),
            kit.burst(point, 14, 3.6, [SPIT_COLORS[0], SPIT_COLORS[1], SPIT_COLORS[3]], 30, {
              size: 4.4,
              dir: dir,
              spread: 0.95,
            }));
          const feet = kit.feet(target),
            radius = (target.radius || 12) * 1.3 + 6;
          (kit.spawn(24, (progress, age) => {
            const rise = Math.sin(Math.min(1, progress * 1.15) * Math.PI);
            for (let i = 0; i < 10; i++) {
              const angle = i * 0.628 + kit.rnd(seed, i + 20),
                height = kit.H(target) * (0.55 + 0.6 * kit.rnd(seed, i + 30)) * rise,
                distance = radius * (0.8 + 0.5 * easeOut(progress));
              (kit.box(
                vec3(feet.x + Math.cos(angle) * distance, height * 0.5, feet.z + Math.sin(angle) * distance),
                [5.5 * scale, height, 5.5 * scale],
                i % 3 ? SPIT_COLORS[0] : SPIT_COLORS[3],
                1,
                {
                  yaw: -angle,
                },
              ),
                kit.box(
                  vec3(feet.x + Math.cos(angle) * distance, height + 2, feet.z + Math.sin(angle) * distance),
                  4.6 * scale * rise,
                  SPIT_COLORS[2],
                  1,
                  {
                    yaw: angle,
                  },
                ));
            }
          }),
            kit.spawn(40, (progress, age) => {
              const alpha = progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1;
              (groundDisc(
                kit,
                vec3(feet.x + kit.srnd(seed, 8) * 8, 0, feet.z + kit.srnd(seed, 9) * 8),
                20 * scale * easeOut(age / 5),
                SPIT_COLORS[3],
                alpha,
                0.7 + hit.n * 0.05,
              ),
                groundDisc(
                  kit,
                  vec3(feet.x + kit.srnd(seed, 8) * 8, 0, feet.z + kit.srnd(seed, 9) * 8),
                  13 * scale * easeOut(age / 5),
                  SPIT_COLORS[0],
                  alpha,
                  0.9 + hit.n * 0.05,
                ));
            }));
        }));
    },
  },
  // Pollen Puff: yellows, plus a 5x5 pixel flower in pink.
  POLLEN_COLORS = [
    [255, 214, 60],
    [255, 236, 140],
    [255, 250, 210],
    [226, 150, 30],
  ],
  FLOWER = ['.#.#.', '#####', '.###.', '#####', '.#.#.'],
  FLOWER_PINK = [255, 130, 190],
  // Pollen Puff: a projectile. The ball is a yellow core with ten pollen blocks round it; in flight it sheds a block each frame
  // that sinks and fades over 20 frames. Each hit: a pop, puffs and a burst, sixteen pollen blocks billowing out round the target
  // for 46 frames, a pink pixel flower with a yellow block rising over its head for 40 frames, and a shock ring on the ground.
  POLLEN_PUFF = projectile({
    colors: POLLEN_COLORS,
    r: 12,
    ball(kit, pos, size, frame, palette) {
      kit.ball(pos, size * 0.85, palette[0], 1, {
        yaw: frame * 0.15,
      });
      for (let i = 0; i < 10; i++) {
        const angle = i * 2.4 + frame * 0.08,
          elevation = Math.sin(i * 1.7) * 1.2,
          dir = vec3(Math.cos(angle) * Math.cos(elevation), Math.sin(elevation), Math.sin(angle) * Math.cos(elevation));
        kit.box(
          pos.clone().addScaledVector(dir, size * (0.8 + 0.12 * Math.sin(frame * 0.4 + i))),
          size * 0.52,
          i % 3 ? palette[1] : palette[3],
          1,
          {
            yaw: angle,
            pitch: i,
          },
        );
      }
    },
    trail(kit, pos, size, frame, palette) {
      const from = pos.clone().add(vec3(kit.srnd(frame, 1) * size, kit.srnd(frame, 2) * size * 0.6, kit.srnd(frame, 3) * size)),
        color = frame % 2 ? palette[1] : palette[0];
      kit.spawn(20, (progress, age) =>
        kit.box(vec3(from.x, Math.max(1, from.y - age * 0.5), from.z), 2.8 * (1 - progress * 0.6), color, 1 - progress * progress, {
          yaw: age * 0.2,
        }),
      );
    },
    hit(use, kit, hit, palette, body, dir, scale) {
      (kit.pop(body, 14 * scale, palette[0], 12, false),
        kit.puffs(body, 6, 7 * scale, palette[0], 44, 13 * scale, 0.4),
        kit.burst(body, 14, 2.8, [palette[0], palette[1], palette[3]], 36, {
          size: 3.4,
          grav: 0.05,
        }));
      {
        const centre = body.clone(),
          radius = Math.max(16 * scale, kit.H(hit.t) * 0.5);
        kit.spawn(46, (progress, age, seed) => {
          const spread = easeOut(progress * 2.5),
            alpha = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1;
          for (let i = 0; i < 16; i++) {
            const angle = i * 2.4 + age * 0.03,
              elevation = Math.sin(i * 1.7) * 0.9,
              distance = radius * (0.35 + 0.75 * spread) * (0.7 + 0.5 * kit.rnd(seed, i));
            kit.box(
              vec3(
                centre.x + Math.cos(angle) * Math.cos(elevation) * distance,
                Math.max(2, centre.y + Math.sin(elevation) * distance * 0.8 + age * 0.12),
                centre.z + Math.sin(angle) * Math.cos(elevation) * distance,
              ),
              (5 + 4.5 * kit.rnd(seed, i + 30)) * scale * (1 - progress * 0.3),
              i % 4 === 3 ? palette[3] : i % 2 ? palette[1] : palette[0],
              alpha,
              {
                yaw: angle + age * 0.05,
                pitch: i,
              },
            );
          }
        });
      }
      const quat = show(dir);
      (kit.spawn(40, (progress) => {
        const pos = body.clone().add(vec3(0, kit.H(hit.t) * 0.62 + 10 + 8 * easeOut(progress), 0)),
          alpha = progress > 0.75 ? 1 - (progress - 0.75) / 0.25 : 1,
          grow = 0.4 + 0.6 * easeOut(progress * 3);
        (kit.voxels(FLOWER, pos, 6 * scale * grow, roll(quat, progress * 1.2), FLOWER_PINK, alpha, false, 1.2),
          kit.box(pos, 8 * scale * grow, palette[0], alpha, {
            q: quat,
          }));
      }),
        kit.shock(vec3(body.x, 0.8, body.z), 5, 34 * scale, palette[1], 18, 3.5, false));
    },
  }),
  // Cosmic Power: night purples and star yellow; the planet is orange with a pale ring.
  COSMIC_COLORS = [
    [90, 70, 200],
    [160, 140, 255],
    [255, 240, 170],
    [30, 20, 80],
  ],
  PLANET_COLORS = [
    [236, 150, 90],
    [255, 214, 150],
  ];
/**
 * Cosmic Power's stat boost, played once when the user's stat stages go up: a shock ring at its feet, two light blue up
 * arrows, and eight stars bursting out from its body over 22 frames.
 */
function cosmicBoost(use, kit) {
  const user = use.f,
    body = kit.body(user),
    quat = show(aimAt(kit, user, use.t));
  (kit.shock(kit.feet(user).setY(0.8), 6, 40, COSMIC_COLORS[1], 18, 3.5, false),
    statArrows(kit, user, quat, false, 2, 0, [140, 200, 255]),
    kit.spawn(22, (progress, age, seed) => {
      for (let i = 0; i < 8; i++) {
        const angle = i * 0.785 + kit.rnd(seed, i),
          distance = 10 + 30 * easeOut(progress);
        kit.voxels(
          'star',
          body
            .clone()
            .add(vec3(Math.cos(angle) * distance, Math.sin(angle * 1.7) * distance * 0.5 + 8 * progress, Math.sin(angle) * distance)),
          1.3 * (1 - progress * 0.5),
          quat,
          i % 2 ? COSMIC_COLORS[2] : COSMIC_COLORS[1],
          1 - progress * progress,
          false,
          1.2,
        );
      }
    }));
}
// Cosmic Power: a small night sky round the user. A dark disc and a ring lie at its feet, ten stars twinkle in a dome round it,
// an orange ringed planet circles it, a moon circles the other way higher up, and three rings rise up its body and fade. When
// its stat stages change (while live or up to 40 frames after the end), cosmicBoost plays once. After the end the sky stays
// where it was and fades over 14 frames.
const COSMIC_POWER = {
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame,
        fade = endProgress(use, kit, 14);
      if (
        (snapshotStart(use),
        !data.rose && stagesChanged(use, user) && (use.live || frame - use.ended < 40) && ((data.rose = true), cosmicBoost(use, kit)),
        fade >= 1)
      )
        return;
      const centre = use.live ? (data.c = kit.body(user)) : data.c;
      if (!centre) return;
      const height = kit.H(user),
        radius = (user.radius || 12) * 1.9 + 10,
        alpha = Math.min(1, use.age / 8) * (1 - fade),
        quat = show(use.live ? (data.dir = aimAt(kit, user, use.t)) : data.dir),
        floorY = centre.y - height * 0.5;
      (groundDisc(kit, vec3(centre.x, 0, centre.z), radius * 1.05, COSMIC_COLORS[3], 0.75 * alpha, floorY + 0.7),
        kit.ring(vec3(centre.x, floorY + 0.9, centre.z), radius * 1.05, 2.6, COSMIC_COLORS[1], alpha, false));
      for (let i = 0; i < 10; i++) {
        const angle = i * 2.4 + frame * 0.012,
          elevation = 0.15 + kit.rnd(use.seed, i) * 1.2,
          dir = vec3(Math.cos(angle) * Math.cos(elevation), Math.sin(elevation), Math.sin(angle) * Math.cos(elevation)),
          twinkle = 0.6 + 0.4 * Math.sin(frame * 0.3 + i * 2.1);
        kit.voxels(
          'star',
          vec3(centre.x + dir.x * radius, floorY + dir.y * (height + 16), centre.z + dir.z * radius),
          (0.8 + 0.7 * kit.rnd(use.seed, i + 20)) * twinkle,
          quat,
          i % 3 ? COSMIC_COLORS[2] : COSMIC_COLORS[1],
          alpha,
          false,
          1.2,
        );
      }
      const planetAngle = frame * 0.09,
        planet = vec3(
          centre.x + Math.cos(planetAngle) * radius * 0.95,
          centre.y + height * 0.25 + Math.sin(planetAngle) * 4,
          centre.z + Math.sin(planetAngle) * radius * 0.95,
        );
      (kit.ball(planet, 4.4, PLANET_COLORS[0], alpha, {
        yaw: frame * 0.1,
      }),
        boxArc(kit, planet, 7.4, 0, TAU, 2.2, 0.9, PLANET_COLORS[1], alpha, false, 10, false));
      const moonAngle = -frame * 0.06 + 2,
        moon = vec3(centre.x + Math.cos(moonAngle) * radius * 0.8, centre.y + height * 0.7, centre.z + Math.sin(moonAngle) * radius * 0.8);
      kit.voxels('moon', moon, 1.5, quat, COSMIC_COLORS[2], alpha, false, 1.4);
      for (let i = 0; i < 3; i++) {
        const rise = (use.age * 1.2 + (i * height) / 3) % height;
        kit.ring(vec3(centre.x, floorY + rise, centre.z), radius * 0.62, 2, COSMIC_COLORS[0], alpha * 0.8 * (1 - rise / height), false);
      }
    },
  },
  // The custom 3D moves of this file, by move name.
  CUSTOM = {
    'Mirror Coat': MIRROR_COAT,
    'Drill Run': DRILL_RUN,
    'Freeze-Dry': FREEZE_DRY,
    'U-turn': U_TURN,
    'Rain Dance': RAIN_DANCE,
    'Electro Ball': ELECTRO_BALL,
    'Knock Off': KNOCK_OFF,
    'Double-Edge': DOUBLE_EDGE,
    'Petal Dance': PETAL_DANCE,
    'Shell Smash': SHELL_SMASH,
    Eruption: ERUPTION,
    'Metal Claw': METAL_CLAW,
    'Water Pulse': WATER_PULSE,
    'Wing Attack': WING_ATTACK,
    'Clanging Scales': CLANGING_SCALES,
    'Heat Wave': HEAT_WAVE,
    Supersonic: SUPERSONIC,
    'Double Team': DOUBLE_TEAM,
    Avalanche: AVALANCHE,
    Bounce: BOUNCE,
    Retaliate: RETALIATE,
    'Gyro Ball': GYRO_BALL,
    'Triple Axel': TRIPLE_AXEL,
    'Icicle Crash': ICICLE_CRASH,
    'Gunk Shot': GUNK_SHOT,
    Lunge: LUNGE,
    'Head Smash': HEAD_SMASH,
    'Pain Split': PAIN_SPLIT,
    'Aqua Jet': AQUA_JET,
    'Lava Plume': LAVA_PLUME,
    'Night Daze': NIGHT_DAZE,
    'Thunder Fang': THUNDER_FANG,
    'Spit Up': SPIT_UP,
    'Pollen Puff': POLLEN_PUFF,
    'Cosmic Power': COSMIC_POWER,
  };
export { CUSTOM };
