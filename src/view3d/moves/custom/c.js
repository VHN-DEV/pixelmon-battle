// Custom 3D moves, set C: 35 moves drawn mostly from the kit's boxes, spikes, arcs and pixel (voxel) shapes. The moves: Sky Attack,
// Shock Wave, Snipe Shot, Razor Wind, Psychic Fangs, Toxic, King's Shield, Dynamic Punch, Rock Slide, Body Press, Wood Hammer,
// Hammer Arm, Low Kick, Leech Seed, Spikes, Aurora Veil, Petal Blizzard, First Impression, Blaze Kick, Phantom Force, Morning Sun,
// Recover, Roost, Rest, Zen Headbutt, Brick Break, Aqua Cutter, Rapid Spin, Play Rough, Earth Power, Dragon Pulse, Volt Tackle,
// Will-O-Wisp, Dazzling Gleam and Dragon Darts.
// Who uses it: moves/table.js merges CUSTOM into MOVES3D, but famA–famG, merged after it, define all 35 of these moves again and
// replace them; MOVES3D_V2 leaves this file out. So none of these defs is looked up by moves/index.js.
// Local helpers: directions and rotations (aim, perp, facing, show, roll, yawQuat, LAY_FLAT, basisQuat, sideAndUp), timing (after,
// endProgress), sizes and points (sizeOf, near), shared drawings (fullCircle, impact, spikeBurst, sweepSlash, drawFist, boxArc,
// groundCrack), readers of the move's own 2D visuals (focus, leadingVisual, segment) and of the user's motion (userStep), and two
// def builders: followVisuals (Will-O-Wisp, Toxic, Leech Seed, Spikes) and healAura (Morning Sun, Recover, Roost, Rest). aim,
// perp, facing, show, roll, after, focus and segment are copies of the arch.js helpers of those names (aim takes the two fighters
// instead of use); the bare import of arch.js takes no bindings from it.
// Each move is a set of hooks (see moves/index.js: use is the move in progress, with user f, target t, data, seed, age, live, hits).
// A palette is [main, light, hot (near white), dark], like the kit's TYPE palettes.

import * as THREE from '/vendor/three/three.bundle.js';
import { V as vec3, pal as paletteOf, clamp01, ease, easeOut, mixc as mixColor } from '/view3d/moves/kit.js';
import '/view3d/moves/arch.js';
// The world axes and a full turn (radians).
const X_AXIS = new THREE.Vector3(1, 0, 0),
  Y_AXIS = new THREE.Vector3(0, 1, 0),
  Z_AXIS = new THREE.Vector3(0, 0, 1),
  TAU = Math.PI * 2,
  // The ground direction (unit, y = 0) from user to target, into out; the user's facing (kit.fwd) when they stand closer than
  // 2 units.
  aim = (kit, user, target, out = vec3()) => (
    out.set(target.x - user.x, 0, target.y - user.y),
    out.lengthSq() < 4 && kit.fwd(user, out),
    out.normalize()
  ),
  // dir turned a quarter turn on the ground, (x, z) -> (-z, x), into out: the sideways direction.
  perp = (dir, out = vec3()) => out.set(-dir.z, 0, dir.x),
  // A rotation that turns +z to point back against dir laid flat on the ground. A shape drawn in its local x-y plane (an arc, a
  // ring, voxels) then stands upright and square to dir.
  facing = (dir) => new THREE.Quaternion().setFromUnitVectors(Z_AXIS, dir.clone().setY(0).normalize().negate()),
  // Like facing, but +z is bent toward world +z (down the 2D board), so a shape square to a left-right line still turns its face
  // toward world +z instead of lying edge-on to it. Falls back to world +z when the two nearly cancel.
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
  // A turn of angle (radians) about the world up axis.
  yawQuat = (angle) => new THREE.Quaternion().setFromAxisAngle(Y_AXIS, angle),
  // A quarter turn about x: lays a shape drawn in its x-y plane (an arc) flat on the ground.
  LAY_FLAT = new THREE.Quaternion().setFromAxisAngle(X_AXIS, Math.PI / 2),
  // The rotation whose local x, y and z axes are the given vectors (callers pass unit vectors at right angles).
  basisQuat = (xAxis, yAxis, zAxis) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis)),
  // Runs fn once, delay frames from now (a kit.spawn timer that lives delay + 3 frames and fires on the first frame past delay).
  after = (kit, delay, fn) => {
    let hasRun = false;
    kit.spawn(delay + 3, (progress, age) => {
      !hasRun && age >= delay && ((hasRun = true), fn());
    });
  },
  // How big the hit effects on a fighter should be: its height (kit.H) over 40, kept within 0.8–1.5.
  sizeOf = (kit, fighter) => Math.max(0.8, Math.min(1.5, kit.H(fighter) / 40)),
  // The point on the target's body that faces the user: its centre moved back along dir (user to target) by 0.85 of its radius.
  // user is not used.
  near = (kit, user, target, dir) => kit.body(target).addScaledVector(dir, -(target.radius || 12) * 0.85),
  // How far the move is into a fade of frames after it ended: 0 while it is live, 1 once frames have passed (and more after).
  endProgress = (use, kit, frames = 14) => (use.live ? 0 : (kit.frame - use.ended) / frames),
  // A whole ring drawn with kit.arc: radius around centre in the plane of quat, thickness wide, not tapered.
  fullCircle = (kit, centre, quat, radius, thickness, color, alpha = 1, additive = true, segments = 12) =>
    kit.arc(centre, quat, radius, 0, TAU, thickness, color, alpha, additive, segments, false);
/**
 * The hit burst most moves here use, sized by scale: a solid and an additive pop, a flash, a burst of cubes (opts.cols, else main,
 * light and dark; thrown toward dir when given, with opts.up) and a shock ring on the ground below unless opts.ring is false. Close
 * to arch.js impact; some sizes and the default colours differ.
 */
function impact(kit, pos, palette, scale = 1, dir = null, opts = {}) {
  if (
    (kit.pop(pos, 6.5 * scale, palette[0], 10, false),
    kit.pop(pos, 4 * scale, palette[2], 7),
    kit.flash(pos, 15 * scale, palette[0], 9, 0.45),
    kit.burst(pos, Math.round(10 * scale + 6), 3 * Math.sqrt(scale), opts.cols || [palette[0], palette[1], palette[3]], 28, {
      size: 3.6 * Math.sqrt(scale),
      dir: dir,
      spread: 0.85,
      up: opts.up,
    }),
    opts.ring !== false)
  ) {
    const ground = pos.clone();
    ((ground.y = 0.7), kit.shock(ground, 4, 18 * scale + 8, palette[1], 16, 3));
  }
}
/**
 * A starburst lasting life frames at pos, in the plane of quat: count additive spikes (light and hot by turns, at seeded angles and
 * lengths) shoot out from the centre, with a ring that widens and thins; all of it fades out.
 */
function spikeBurst(kit, pos, quat, size, palette, life = 9, count = 7, seed = 1) {
  const centre = pos.clone();
  kit.spawn(life, (progress) => {
    const grow = easeOut(progress),
      alpha = 1 - progress * progress;
    for (let i = 0; i < count; i++) {
      const angle = (i * TAU) / count + kit.rnd(seed, i) * 0.5,
        dir = vec3(Math.cos(angle), Math.sin(angle), 0).applyQuaternion(quat),
        length = size * (0.55 + 0.6 * kit.rnd(seed, i + 9)) * (0.4 + 0.6 * grow);
      kit.spike(
        centre.clone().addScaledVector(dir, size * 0.3 * grow),
        length,
        size * 0.2 * (1 - progress * 0.6),
        i % 2 ? palette[1] : palette[2],
        alpha,
        {
          dir: dir,
          add: true,
        },
      );
    }
    kit.arc(centre, quat, size * (0.3 + 0.8 * grow), 0, TAU, size * 0.16 * (1 - progress), palette[1], alpha, true, 12, false);
  });
}
/**
 * A slash swept over life frames: three arcs around centre in the plane of quat (a thick one of color, solid unless solid is false,
 * and two thin additive ones of glowColor just outside and inside it). The head runs from -1.3 to 1.3 rad and the tail follows;
 * it fades as it goes.
 */
function sweepSlash(kit, centre, quat, radius, color, glowColor, life = 10, solid = true) {
  kit.spawn(life, (progress) => {
    const head = -1.3 + 2.6 * easeOut(progress * 1.7),
      tail = -1.3 + 2.6 * easeOut(Math.max(0, progress * 1.7 - 0.6)),
      alpha = 1 - progress * progress * progress;
    head - tail < 0.05 ||
      (kit.arc(centre, quat, radius, tail, head, radius * 0.46, color, alpha, !solid, 10),
      kit.arc(centre, quat, radius * 1.16, tail, head, radius * 0.16, glowColor, alpha, true, 10),
      kit.arc(centre, quat, radius * 0.8, tail, head, radius * 0.1, glowColor, alpha * 0.7, true, 8));
  });
}
/** A pixel fist at pos facing along dir: a light 'fist' of voxel size cell, a main-coloured one behind it and a dark box for the wrist. */
function drawFist(kit, pos, cell, quat, dir, palette, alpha = 1) {
  (kit.voxels('fist', pos, cell, quat, palette[1], alpha, false, 2),
    kit.voxels('fist', pos.clone().addScaledVector(dir, -cell * 1.7), cell, quat, palette[0], alpha, false, 1.5),
    kit.box(pos.clone().addScaledVector(dir, -cell * 3.3), [cell * 2.5, cell * 2.5, cell * 1.8], palette[3], alpha, {
      q: quat,
    }));
}
/**
 * Finds the move's 2D projectile among use.blobs / use.parts (the def needs track) and returns its board point { x, y } (y as
 * drawn, moved up by height), or null. State in use.data: v (the visual followed), last (the last point returned), lost (calls
 * in a row without one). It keeps to the same visual while it is drawn; else it takes the blob nearest the last point (at
 * first the middle of the user's body) among those 5–96 px across and roughly round (short side at least 0.42 of the long
 * one), but not one more than 80 px from a last point. With no blob, the mean of the young particles (2 frames old or less,
 * not rings), if it is within 70 px of the last point.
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
 * How far the move's own 2D visuals have got toward the target (the def needs track). Of the blobs up to 150 px across, the one
 * furthest along the board line from the user's body to the target's body gives { k: how far along, as a share of the line (0–1),
 * p: its centre in 3D, w: its long side }. Without such a blob, the five particles (not rings) furthest along, if there are at
 * least three: k from their mean distance, p their mean point, w 16. null when there is neither.
 */
function leadingVisual(use, kit) {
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
 * Where the user's beam runs in 3D right now: { p0, p1 }, or null when there is none to see. With a live 2D beam (use.beam),
 * its start, angle and visible length (the shortest of len, cut and block) through kit.ray, aimed at the target when it points
 * at it; null when that length is under 3. Otherwise it is guessed from the move's own 2D visuals (use.blobs, use.parts, so
 * the def needs track): a line from the user's upper body to the target's body on the 2D board, reaching as far as the
 * corners of big blobs (34+ px) within 34 px of the line and the particles within 30 px of it. It counts as a beam only if
 * that reach passes the user's radius + 12 and there is some big blob, or 5 fast particles (speed 2.4+), or 8 particles near
 * the line. It starts at 0.7 of the user's radius and never runs into the target past 0.4 of its radius.
 */
function segment(use, kit) {
  const user = use.f,
    target = use.t,
    beam2d = use.beam;
  if (beam2d) {
    const length = Math.min(beam2d.len, beam2d.cut, beam2d.block ?? 1 / 0);
    return length < 3 ? null : kit.ray(beam2d.x0, beam2d.y0, beam2d.ang, length, [target]);
  }
  if (use.isCharging) return null; // (its glow, however large, is no beam)
  const fromX = user.x,
    fromY = user.y - (user.z || 0) - (user.bodyH || 30) * 0.6,
    toX = target.x,
    toY = target.y - (target.z || 0) - (target.bodyH || 30) * 0.5,
    distance = Math.hypot(toX - fromX, toY - fromY) || 1,
    dirX = (toX - fromX) / distance,
    dirY = (toY - fromY) / distance;
  let reach = 0,
    bigBlobs = 0;
  for (const blob of use.blobs)
    if (!(Math.max(blob.w, blob.h) < 34)) {
      for (const [x, y] of [
        [blob.x0, blob.y0],
        [blob.x1, blob.y0],
        [blob.x0, blob.y1],
        [blob.x1, blob.y1],
      ]) {
        const along = (x - fromX) * dirX + (y - fromY) * dirY;
        Math.abs(-(x - fromX) * dirY + (y - fromY) * dirX) < 34 && along > reach && (reach = along);
      }
      bigBlobs++;
    }
  let fastParts = 0,
    nearParts = 0;
  for (const part of use.parts) {
    const along = (part.x - fromX) * dirX + (part.y - (part.z || 0) - fromY) * dirY;
    Math.abs(-(part.x - fromX) * dirY + (part.y - (part.z || 0) - fromY) * dirX) > 30 ||
      along < (user.radius || 12) + 8 ||
      (nearParts++, Math.hypot(part.vx, part.vy) >= 2.4 && fastParts++, along > reach && (reach = along));
  }
  if (reach < (user.radius || 12) + 12 || !(bigBlobs || fastParts >= 5 || nearParts >= 8)) return null;
  const startOffset = (user.radius || 12) * 0.7,
    end = Math.min(reach, distance - (target.radius || 12) * 0.4);
  if (end <= startOffset + 2) return null;
  const start = kit.lift(fromX + dirX * startOffset, fromY + dirY * startOffset);
  return {
    p0: start,
    p1: start.clone().lerp(kit.body(target), Math.min(1, (end - startOffset) / Math.max(1, distance - startOffset))),
  };
}
// Two directions square to dir: side (dir × world up, or +x when dir is nearly vertical) and dir × side, which points down
// when dir is level. Returns [side, that second axis].
const sideAndUp = (dir) => {
  const side = vec3().crossVectors(dir, Y_AXIS);
  return (side.lengthSq() < 0.01 && side.set(1, 0, 0), side.normalize(), [side, vec3().crossVectors(dir, side)]);
};
/**
 * A flat arc of boxes around centre at the height of centre, from fromAngle to toAngle (radians, on the ground plane): segments
 * boxes, each width across the arc (thinner toward the ends when taper), height tall and as long as its piece of the arc plus 20%.
 */
function boxArc(kit, centre, radius, fromAngle, toAngle, width, height, color, alpha = 1, additive = false, segments = 9, taper = true) {
  for (let i = 0; i < segments; i++) {
    const angle = fromAngle + ((toAngle - fromAngle) * (i + 0.5)) / segments,
      share = (i + 0.5) / segments,
      boxWidth = taper ? width * Math.sin(share * Math.PI) ** 0.6 : width,
      boxLength = (Math.abs(toAngle - fromAngle) / segments) * radius * 1.2;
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
/** How far the user moved since the last call, as a ground vector (board x, y as world x, z) into out; kept in use.data.px / py. */
function userStep(use, out = vec3()) {
  const data = use.data,
    user = use.f;
  return (out.set(user.x - (data.px ?? user.x), 0, user.y - (data.py ?? user.y)), (data.px = user.x), (data.py = user.y), out);
}
/**
 * A jagged crack along the ground (0.9 up) from from toward to, cut into segments steps of which the first segments × progress
 * are drawn: a bar of color with a thinner bar of coreColor on it (when given). Every joint but the last is pushed sideways by up
 * to jitter (seeded). Returns the point it reached.
 */
function groundCrack(kit, from, to, seed, progress, width, color, coreColor, alpha = 1, segments = 8, jitter = 7) {
  const side = perp(vec3(to.x - from.x, 0, to.z - from.z).normalize());
  let prev = vec3(from.x, 0.9, from.z);
  for (let i = 1; i <= Math.floor(segments * progress + 0.001); i++) {
    const point = vec3(from.x + ((to.x - from.x) * i) / segments, 0.9, from.z + ((to.z - from.z) * i) / segments).addScaledVector(
      side,
      i < segments ? kit.srnd(seed, i) * jitter : 0,
    );
    (kit.bar(prev, point, width, color, alpha, false, 1.2),
      coreColor && kit.bar(prev, point, width * 0.42, coreColor, alpha, false, 1.7),
      (prev = point));
  }
  return prev;
}
// Earth Power's magma, and dark and brown rock.
const MAGMA = [
    [255, 90, 20],
    [255, 170, 40],
    [255, 240, 170],
    [90, 30, 20],
  ],
  ROCK_DARK = [62, 42, 36],
  ROCK_BROWN = [104, 70, 52],
  // Earth Power. Until the first hit, a crack with a glowing core (it flickers every 3 frames) runs along the ground from the
  // user's feet to the target's over 22 frames, with a glow at its tip that sheds a rising ember every 3 frames; a ring pulses out
  // at the target's feet and six rocks hop around it. Each hit erupts under the target: seven rock slabs with glowing tops lean
  // out of the ground and sink back, six cracks run out, and a tapering magma column shoots up with bits riding it, with a burst,
  // dust and a shock ring. The move's 2D particles other than rings are hidden.
  EARTH_POWER = {
    hideParticles: (particle) => particle.shape !== 'ring',
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const user = use.f,
        target = use.t,
        frame = kit.frame,
        userFeet = kit.feet(user),
        targetFeet = kit.feet(target),
        grow = Math.min(1, use.age / 22),
        ringRadius = (target.radius || 12) * 1.5,
        ringPhase = (use.age * 0.07) % 1,
        crackTip = groundCrack(kit, userFeet, targetFeet, use.seed, grow, 4.6, ROCK_DARK, MAGMA[frame % 6 < 3 ? 1 : 0]);
      if ((kit.glow(crackTip.clone().setY(2), 7, MAGMA[0], 0.5), frame % 3 === 0)) {
        const tip = crackTip.clone().setY(1.5);
        kit.spawn(12, (progress, age) =>
          kit.box(tip.clone().add(vec3(0, age * 0.9, 0)), 2.6 * (1 - progress), MAGMA[age % 2], 1 - progress, {
            yaw: age * 0.3,
          }),
        );
      }
      const ringCentre = targetFeet.clone().setY(0.8);
      kit.ring(ringCentre, ringRadius * (0.5 + 0.8 * ringPhase), 3, MAGMA[1], 0.8 * (1 - ringPhase));
      for (let i = 0; i < 6; i++) {
        const angle = i * 1.047 + kit.rnd(use.seed, i + 30),
          distance = ringRadius * (0.5 + 0.5 * kit.rnd(use.seed, i + 40)),
          hop = Math.abs(Math.sin(use.age * 0.5 + i * 1.9)) * 5 * grow;
        kit.box(
          vec3(targetFeet.x + Math.cos(angle) * distance, 1.4 + hop, targetFeet.z + Math.sin(angle) * distance),
          2.4 + 2 * kit.rnd(use.seed, i + 50),
          i % 2 ? ROCK_BROWN : MAGMA[0],
          1,
          {
            yaw: angle + use.age * 0.1,
          },
        );
      }
    },
    hit(use, kit, hit) {
      const target = hit.t,
        feet = kit.feet(target).setY(0),
        radius = target.radius || 12,
        height = kit.H(target),
        seed = use.seed + hit.n * 53,
        scale = sizeOf(kit, target);
      (kit.spawn(48, (progress, age) => {
        const rise = easeOut(age / 5) * (progress > 0.7 ? 1 - ease((progress - 0.7) / 0.3) : 1),
          crackFade = progress > 0.75 ? 1 - (progress - 0.75) / 0.25 : 1;
        for (let i = 0; i < 7; i++) {
          const heightRand = kit.rnd(seed, i),
            sizeRand = kit.rnd(seed, i + 10),
            angle = i * 0.9 + heightRand,
            distance = radius * (1.05 + 0.5 * sizeRand),
            pillarHeight = height * (0.35 + 0.45 * heightRand) * rise,
            pillarWidth = 6 + 5 * sizeRand,
            tilt = vec3(Math.cos(angle) * 0.5, 1, Math.sin(angle) * 0.5).normalize(),
            pillarX = feet.x + Math.cos(angle) * distance,
            pillarZ = feet.z + Math.sin(angle) * distance;
          (kit.box(
            vec3(pillarX, pillarHeight * 0.5 - 0.5, pillarZ),
            [pillarWidth, pillarHeight, pillarWidth * 0.7],
            i % 2 ? ROCK_DARK : ROCK_BROWN,
            1,
            {
              dir: tilt,
              yaw: angle,
            },
          ),
            kit.box(
              vec3(pillarX + tilt.x * pillarHeight * 0.5, pillarHeight - 0.2, pillarZ + tilt.z * pillarHeight * 0.5),
              [pillarWidth * 1.08, 1.8, pillarWidth * 0.78],
              MAGMA[i % 2],
              1,
              {
                dir: tilt,
                yaw: angle,
              },
            ));
        }
        for (let i = 0; i < 6; i++) {
          const angle = i * 1.047 + kit.rnd(seed, i + 20),
            length = radius * (1.4 + 1.6 * kit.rnd(seed, i + 25)) * easeOut(progress * 4);
          groundCrack(
            kit,
            vec3(feet.x + Math.cos(angle) * radius * 0.4, 0, feet.z + Math.sin(angle) * radius * 0.4),
            vec3(feet.x + Math.cos(angle) * (radius * 0.4 + length), 0, feet.z + Math.sin(angle) * (radius * 0.4 + length)),
            seed + i * 7,
            1,
            3.6,
            ROCK_DARK,
            MAGMA[0],
            crackFade,
            4,
            3,
          );
        }
      }),
        kit.spawn(30, (progress, age, spawnSeed) => {
          const rise = easeOut(progress * 2.4),
            alpha = progress > 0.55 ? 1 - (progress - 0.55) / 0.45 : 1,
            columnHeight = height * 1.9 * rise,
            taper = 1 - progress * 0.5;
          (kit.box(vec3(feet.x, columnHeight * 0.5, feet.z), [radius * 1.6 * taper, columnHeight, radius * 1.6 * taper], MAGMA[0], alpha, {
            yaw: age * 0.12,
          }),
            kit.box(
              vec3(feet.x, columnHeight * 0.56, feet.z),
              [radius * 1 * taper, columnHeight * 1.12, radius * 1 * taper],
              MAGMA[1],
              alpha,
              {
                yaw: -age * 0.16,
              },
            ),
            kit.box(
              vec3(feet.x, columnHeight * 1.14, feet.z),
              [radius * 2.1 * taper, radius * 0.8, radius * 2.1 * taper],
              MAGMA[1],
              alpha,
              {
                yaw: age * 0.2,
              },
            ),
            kit.box(vec3(feet.x, columnHeight * 1.2, feet.z), [radius * 1.2 * taper, radius * 0.9, radius * 1.2 * taper], MAGMA[2], alpha, {
              yaw: -age * 0.2,
            }));
          for (let i = 0; i < 9; i++) {
            const bitY = (age * 3.2 + (i * columnHeight) / 9) % Math.max(1, columnHeight * 1.15),
              bitAngle = i * 2.1 + age * 0.25;
            kit.box(
              vec3(feet.x + Math.cos(bitAngle) * radius * 1 * taper, bitY, feet.z + Math.sin(bitAngle) * radius * 1 * taper),
              5 * taper,
              i % 3 ? MAGMA[1] : ROCK_DARK,
              alpha,
              {
                yaw: bitAngle,
              },
            );
          }
          kit.glow(vec3(feet.x, columnHeight * 0.5, feet.z), radius * 2, MAGMA[0], 0.25 * alpha);
        }),
        kit.burst(feet.clone().setY(height * 0.5), 16, 4, [MAGMA[0], MAGMA[1], ROCK_DARK, MAGMA[0]], 38, {
          size: 3.8,
          up: 1.5,
          grav: 0.2,
        }),
        kit.puffs(feet.clone().setY(3), 7, 5.5, [120, 96, 80], 34, 16),
        kit.shock(feet.clone().setY(0.8), 6, 44 * scale, MAGMA[1], 18, 4));
    },
  },
  // Dragon Pulse and Dragon Darts: the dragon palette, gold (eyes), deep blue-violet and orchid.
  DRAGON = paletteOf('dragon'),
  GOLD = [255, 226, 110],
  DRAGON_DEEP = [70, 44, 200],
  ORCHID = [226, 120, 255];
/**
 * A dragon's head at the end of Dragon Pulse, pointing along dir: an upper jaw tilted up and a deep-coloured lower jaw tilted down
 * (the mouth opens and closes with frame), two horns sweeping back and two glowing gold eyes. size scales it.
 */
function drawDragonHead(kit, pos, dir, size, frame, alpha = 1) {
  const [side, upAxis] = sideAndUp(dir),
    up = upAxis.y < 0 ? upAxis.clone().negate() : upAxis,
    gape = 0.25 + 0.2 * Math.sin(frame * 0.5);
  (kit.spike(pos.clone().addScaledVector(dir, -size * 1.2), size * 3.4, size * 2.1, DRAGON[0], alpha, {
    dir: dir
      .clone()
      .addScaledVector(up, gape * 0.5)
      .normalize(),
  }),
    kit.spike(
      pos
        .clone()
        .addScaledVector(dir, -size * 1.2)
        .addScaledVector(up, -size * 0.5),
      size * 2.8,
      size * 1.5,
      DRAGON_DEEP,
      alpha,
      {
        dir: dir.clone().addScaledVector(up, -gape).normalize(),
      },
    ));
  for (const sign of [-1, 1])
    (kit.spike(
      pos
        .clone()
        .addScaledVector(dir, -size * 1)
        .addScaledVector(side, sign * size * 0.7)
        .addScaledVector(up, size * 0.6),
      size * 2.6,
      size * 0.7,
      DRAGON[1],
      alpha,
      {
        dir: dir
          .clone()
          .multiplyScalar(-0.9)
          .addScaledVector(up, 0.6)
          .addScaledVector(side, sign * 0.35)
          .normalize(),
      },
    ),
      kit.box(
        pos
          .clone()
          .addScaledVector(dir, size * 0.1)
          .addScaledVector(side, sign * size * 0.62)
          .addScaledVector(up, size * 0.55),
        size * 0.42,
        GOLD,
        alpha,
        {
          add: true,
        },
      ));
}
/**
 * One frame of Dragon Pulse's beam from from to to (skipped under 2 long): a core bar and a wide glow bar, balls travelling along
 * it every 24 units, each inside a ring around the beam, a glow at the start and the dragon's head at the far end.
 */
function drawDragonPulse(kit, from, to, width, frame, alpha = 1) {
  const dir = to.clone().sub(from),
    length = dir.length();
  if (length < 2) return;
  dir.multiplyScalar(1 / length);
  const ringQuat = new THREE.Quaternion().setFromUnitVectors(Z_AXIS, dir);
  (kit.bar(from, to, width * 0.8, DRAGON[0], alpha, false), kit.bar(from, to, width * 1.5, DRAGON[1], 0.22 * alpha, true));
  for (let i = 0, count = Math.ceil(length / 24); i < count; i++) {
    const along = (i * 24 + frame * 4.2) % length,
      pos = from.clone().addScaledVector(dir, along),
      pulse = 0.8 + 0.4 * Math.sin(frame * 0.4 + i);
    (kit.ball(pos, width * 0.95 * pulse, i % 2 ? DRAGON[1] : DRAGON_DEEP, alpha, {
      yaw: frame * 0.2 + i,
    }),
      fullCircle(kit, pos, ringQuat, width * (1.5 + 0.4 * pulse), width * 0.4, i % 2 ? ORCHID : DRAGON[1], alpha, false, 10));
  }
  (kit.glow(from, width * 2, DRAGON[1], 0.5 * alpha), drawDragonHead(kit, to, dir, width, frame, alpha));
}
// Dragon Pulse, laid over the user's beam (segment; track is on). Before the beam shows, a ball grows at the user's head over 18
// frames with cubes spiralling in. While the beam shows, drawDragonPulse draws it. A hit when the beam was not seen in the last
// 8 frames draws its own 12-frame beam from the head to the target. Each hit gives an impact, a spike burst and two widening
// rings 4 frames apart. data.fired stops the charge; data.seen is the last frame the beam showed.
const DRAGON_PULSE = {
    track: true,
    frame(use, kit) {
      const beam = segment(use, kit),
        frame = kit.frame,
        data = use.data,
        width = 6;
      if (!beam) {
        if (use.live && !data.fired) {
          const head = kit.head(use.f),
            grow = Math.min(1, use.age / 18);
          (kit.ball(head, 3 + 4 * grow, DRAGON[0], 1, {
            yaw: frame * 0.3,
          }),
            kit.ball(head, 2 + 2 * grow, DRAGON[2], 0.8, {
              add: true,
            }),
            kit.glow(head, 8 + 8 * grow, DRAGON[1], 0.45));
          for (let i = 0; i < 6; i++) {
            const angle = i * 1.05 + frame * 0.25,
              distance = 15 - 11 * ((frame * 0.06 + i * 0.17) % 1);
            kit.box(
              head.clone().add(vec3(Math.cos(angle) * distance, Math.sin(angle * 1.3) * distance * 0.6, Math.sin(angle) * distance)),
              1.9,
              i % 2 ? DRAGON[1] : DRAGON[2],
              0.9,
              {
                add: true,
              },
            );
          }
        }
        return;
      }
      ((data.fired = true), (data.seen = frame), drawDragonPulse(kit, beam.p0, beam.p1, width, frame, 1));
    },
    hit(use, kit, hit) {
      const point = kit.body(hit.t),
        data = use.data,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        quat = facing(dir);
      (kit.frame - (data.seen ?? -99) < 8 ||
        ((data.fired = true),
        kit.spawn(12, (progress) => drawDragonPulse(kit, kit.head(user), kit.body(target), 6, kit.frame, 1 - progress * progress))),
        impact(kit, point, DRAGON, 1.5 * scale, dir, {
          cols: [DRAGON[0], DRAGON[1], DRAGON_DEEP],
        }),
        spikeBurst(kit, point, quat, 15 * scale, DRAGON, 10, 8, use.seed + hit.n));
      for (let i = 0; i < 2; i++)
        after(kit, i * 4, () =>
          kit.spawn(13, (progress) =>
            fullCircle(
              kit,
              point,
              quat,
              (6 + 30 * easeOut(progress)) * scale,
              3.4 * (1 - progress),
              i ? DRAGON[1] : ORCHID,
              1 - progress,
              i === 1,
              14,
            ),
          ),
        );
    },
  },
  // Volt Tackle and Shock Wave's yellow.
  ELECTRIC = [
    [255, 214, 30],
    [255, 240, 120],
    [255, 255, 230],
    [220, 140, 0],
  ];
/** A lightning bolt from from to to: a yellow bolt and a thinner additive hot one on the same path, a joint every 14 units (4 at least). */
function drawBolt(kit, from, to, width, seed, alpha = 1, jitter = 9) {
  const segments = Math.max(4, Math.round(from.distanceTo(to) / 14));
  (kit.bolt(from, to, width, ELECTRIC[0], alpha, seed, jitter, segments, false),
    kit.bolt(from, to, width * 0.42, ELECTRIC[2], alpha, seed, jitter, segments, true));
}
// Volt Tackle. While the move is live, three jagged rings of electricity spin around the user's body (they change shape every 2
// frames). Standing still before the first hit, a ring closes in at its feet and two bolts hit the ground every other frame. While
// it runs (more than 1.5 a frame) and has not hit, it leaves an electric trail on the ground with a spark jumping up from it every
// other frame, and speed lines stream behind it. Each hit: eight bolts shoot out from the target's near side for 11 frames, an
// impact, a spike burst, two shock rings 4 frames apart, and bolts crackle around the user every other frame for 18 frames.
const VOLT_TACKLE = {
    frame(use, kit) {
      const user = use.f,
        step = userStep(use),
        speed = step.length(),
        data = use.data;
      if (!use.live) return;
      const body = kit.body(user),
        radius = user.radius || 12,
        height = kit.H(user),
        frame = kit.frame,
        grow = Math.min(1, use.age / 6),
        boltSeed = Math.floor(frame / 2) * 31,
        feet = kit.feet(user).setY(1);
      for (let i = 0; i < 3; i++) {
        const ringQuat = yawQuat(frame * 0.2 + i * 2.1).multiply(new THREE.Quaternion().setFromAxisAngle(X_AXIS, 0.5 + i * 0.9)),
          ringRadius = Math.max(radius * 1.5, height * 0.55);
        let prev = null;
        for (let pointIndex = 0; pointIndex <= 8; pointIndex++) {
          const angle = (pointIndex * TAU) / 8,
            pointRadius = ringRadius * (1 + (pointIndex % 8 ? kit.srnd(boltSeed + i, pointIndex) * 0.22 : 0)),
            point = vec3(Math.cos(angle) * pointRadius, Math.sin(angle) * pointRadius, 0)
              .applyQuaternion(ringQuat)
              .add(body);
          (prev && kit.bar(prev, point, 1.6, i === 1 ? ELECTRIC[2] : ELECTRIC[0], grow, i === 1), (prev = point));
        }
      }
      if ((kit.glow(body, radius * 2.2, ELECTRIC[0], 0.3 * grow), speed < 1.5 || use.hits.length)) {
        if (!use.hits.length) {
          const phase = (use.age * 0.08) % 1;
          if ((kit.ring(feet, radius * (2.6 - 1.6 * phase), 2.6, ELECTRIC[0], 0.8 * phase), frame % 2 === 0))
            for (let i = 0; i < 2; i++) {
              const angle = kit.rnd(frame, i) * TAU;
              kit.bolt(
                body,
                vec3(body.x + Math.cos(angle) * radius * 2.4, 0.5, body.z + Math.sin(angle) * radius * 2.4),
                1.3,
                ELECTRIC[1],
                0.9,
                frame * 7 + i,
                5,
                4,
              );
            }
        }
        // data.g: the last point of the trail on the ground; cleared here, so the next run starts a new trail.
        data.g = null;
        return;
      }
      const dir = step.clone().multiplyScalar(1 / speed),
        side = perp(dir),
        trailPoint = feet.clone().addScaledVector(side, kit.srnd(frame, 3) * 8),
        lastPoint = data.g || trailPoint.clone();
      if (
        ((data.g = trailPoint.clone()),
        kit.spawn(22, (progress) => {
          (kit.bar(lastPoint, trailPoint, 4.4 * (1 - progress * 0.6), ELECTRIC[0], 1 - progress * progress, false, 1.2),
            kit.bar(lastPoint, trailPoint, 1.8 * (1 - progress), ELECTRIC[2], 1 - progress, true, 1.6));
        }),
        frame % 2 === 0)
      ) {
        const sparkFrom = trailPoint.clone(),
          angle = kit.rnd(frame, 7) * TAU,
          sparkTo = sparkFrom.clone().add(vec3(Math.cos(angle) * 14, 10 + 10 * kit.rnd(frame, 8), Math.sin(angle) * 14));
        kit.spawn(6, (progress) => kit.bolt(sparkFrom, sparkTo, 1.4, ELECTRIC[1], 1 - progress, frame * 3, 4, 4));
      }
      for (let i = 0; i < 5; i++) {
        const sideOffset = kit.srnd(frame, i + 20) * radius * 1.2,
          heightOffset = kit.srnd(frame, i + 29) * height * 0.4,
          length = 16 + 26 * kit.rnd(frame, i + 40),
          start = body
            .clone()
            .addScaledVector(side, sideOffset)
            .add(vec3(0, heightOffset, 0))
            .addScaledVector(dir, -radius);
        kit.bar(start, start.clone().addScaledVector(dir, -length), 1.5, ELECTRIC[i % 2], 0.8, true);
      }
    },
    hit(use, kit, hit) {
      const target = hit.t,
        user = use.f,
        dir = aim(kit, user, target),
        point = near(kit, user, target, dir),
        scale = sizeOf(kit, target),
        seed = use.seed + hit.n * 71,
        feet = kit.feet(target).setY(0.8),
        quat = facing(dir);
      (kit.spawn(11, (progress, age) => {
        const boltSeed = seed + Math.floor(age / 2) * 13,
          alpha = 1 - progress * progress,
          reach = easeOut(progress * 2);
        for (let i = 0; i < 8; i++) {
          const yaw = i * 0.785 + kit.rnd(seed, i),
            pitch = kit.srnd(seed, i + 9) * 0.5,
            boltDir = vec3(Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch) * 0.7 + 0.2, Math.sin(yaw) * Math.cos(pitch)).normalize(),
            length = (26 + 26 * kit.rnd(seed, i + 20)) * scale * reach;
          drawBolt(
            kit,
            point,
            point.clone().addScaledVector(boltDir, length),
            3 * scale * (1 - progress * 0.5),
            boltSeed + i * 5,
            alpha,
            7,
          );
        }
      }),
        impact(kit, point, ELECTRIC, 1.5 * scale, dir, {
          cols: [ELECTRIC[0], ELECTRIC[1], ELECTRIC[3]],
        }),
        spikeBurst(kit, point, quat, 14 * scale, ELECTRIC, 9, 8, seed));
      for (let i = 0; i < 2; i++) after(kit, i * 4, () => kit.shock(feet, 8, 50 * scale, ELECTRIC[i], 18, 4));
      kit.spawn(18, (progress, age) => {
        if (age % 2) return;
        const userBody = kit.body(user),
          reach = (user.radius || 12) * 1.8;
        for (let i = 0; i < 3; i++) {
          const angle = kit.rnd(seed + age, i) * TAU;
          kit.bolt(
            userBody,
            userBody.clone().add(vec3(Math.cos(angle) * reach, kit.srnd(seed + age, i + 4) * reach, Math.sin(angle) * reach)),
            1.3,
            ELECTRIC[i % 2],
            1 - progress,
            seed + age * 3 + i,
            5,
            4,
          );
        }
      });
    },
  },
  // Will-O-Wisp: the blue wisp flames, the fire of the burn, the wisps' dark eyes, and world +z (a copy of Z_AXIS).
  WISP = [
    [74, 70, 230],
    [130, 170, 255],
    [214, 232, 255],
    [44, 26, 130],
  ],
  FIRE = paletteOf('fire'),
  WISP_EYE = [20, 10, 60],
  PLUS_Z = new THREE.Vector3(0, 0, 1);
/**
 * One wisp at pos: a blue ball with a darker ball under it and a light one inside, a flickering flame (two spikes) bending above
 * it, and a glow. Two dark eyes sit on the side toward faceDir (when given) and two more on its +z side. phase sets it apart from
 * the other wisps.
 */
function drawWisp(kit, pos, size, frame, phase, alpha = 1, faceDir = null) {
  const flicker = 0.85 + 0.25 * Math.sin(frame * 0.7 + phase * 2.1),
    flameDir = vec3(Math.sin(frame * 0.3 + phase) * 0.3, 1, Math.cos(frame * 0.23 + phase * 1.7) * 0.3).normalize();
  (kit.ball(pos, size, WISP[0], alpha, {
    yaw: frame * 0.2 + phase,
  }),
    kit.spike(pos.clone().add(vec3(0, size * 0.3, 0)), size * 2.7 * flicker, size * 1.75, WISP[0], alpha, {
      dir: flameDir,
      yaw: phase,
    }),
    kit.ball(pos.clone().add(vec3(0, -size * 0.25, 0)), size * 1.12, WISP[3], alpha * 0.9, {
      yaw: -frame * 0.2,
    }),
    kit.ball(pos.clone().add(vec3(0, size * 0.1, 0)), size * 0.62, WISP[1], alpha, {
      yaw: frame * 0.3,
    }),
    kit.spike(pos.clone().add(vec3(0, size * 0.4, 0)), size * 1.5 * flicker, size * 0.8, WISP[2], alpha, {
      dir: flameDir,
    }),
    kit.glow(pos, size * 2.2, WISP[0], 0.3 * alpha));
  for (const dir of [faceDir, PLUS_Z]) {
    if (!dir) continue;
    const side = perp(dir);
    for (const sign of [-1, 1])
      kit.box(
        pos
          .clone()
          .addScaledVector(dir, size * 0.92)
          .addScaledVector(side, sign * size * 0.4)
          .add(vec3(0, size * 0.05, 0)),
        [size * 0.3, size * 0.6, size * 0.3],
        WISP_EYE,
        alpha,
      );
  }
}
/**
 * The burn as the wisps land, for 44 frames: five wisps circle the fighter, closing in, rising and shrinking; after the first
 * quarter, flames rise around its feet with a widening ring of fire. All of it fades over the second half.
 */
function wispBurn(kit, fighter, seed, faceDir = null) {
  kit.spawn(44, (progress, age) => {
    const body = kit.body(fighter),
      feet = kit.feet(fighter),
      radius = fighter.radius || 12,
      height = kit.H(fighter),
      close = easeOut(progress * 2.2),
      alpha = progress > 0.5 ? 1 - (progress - 0.5) / 0.5 : 1;
    for (let i = 0; i < 5; i++) {
      const angle = age * 0.22 + (i * TAU) / 5,
        orbit = radius * (2.1 - 0.9 * close);
      drawWisp(
        kit,
        vec3(
          body.x + Math.cos(angle) * orbit,
          body.y - height * 0.25 + height * 0.4 * progress + Math.sin(angle * 2) * 3,
          body.z + Math.sin(angle) * orbit,
        ),
        6 * (1 - progress * 0.45),
        age,
        i,
        alpha,
        faceDir,
      );
    }
    if (progress > 0.25) {
      const flameProgress = (progress - 0.25) / 0.75,
        flameAlpha = flameProgress > 0.6 ? 1 - (flameProgress - 0.6) / 0.4 : 1;
      for (let i = 0; i < 7; i++) {
        const angle = i * 0.9 + kit.rnd(seed, i),
          distance = radius * (0.5 + 0.6 * kit.rnd(seed, i + 9)),
          flicker = 0.6 + 0.4 * Math.sin(age * 0.9 + i * 1.7),
          flameHeight = height * (0.7 + 0.6 * kit.rnd(seed, i + 20)) * flicker * easeOut(flameProgress * 3);
        kit.spike(
          vec3(feet.x + Math.cos(angle) * distance, feet.y, feet.z + Math.sin(angle) * distance),
          flameHeight,
          flameHeight * 0.5,
          i % 2 ? FIRE[0] : FIRE[1],
          flameAlpha * 0.95,
          {
            yaw: angle,
          },
        );
      }
      kit.ring(feet.clone().setY(0.8), radius * (1 + 0.6 * flameProgress), 2.6, FIRE[1], 0.8 * flameAlpha);
    }
  });
}
/**
 * Builds a def for something thrown at the target that rides on the move's own 2D visuals (track; see leadingVisual). Until they
 * show, opts.wind(use, kit) draws the wind-up each frame. While they travel, opts.fly(use, kit, pos, width, share) draws at their
 * lead point (smoothed; while they are lost and the move is live, at the last one). opts.land(use, kit, pos) runs once: when they
 * pass share opts.at of the way (0.84), or when the target's status changes to a new one, or when the move ends with them lost
 * after half way (then at the target's body). Errors in land are ignored. State in use.data: s0 (the target's status at the
 * start), seen, p, w, k and done. user and frame are not used.
 */
const followVisuals = (opts = {}) => ({
    track: true,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        target = use.t,
        frame = kit.frame;
      if (data.done) return;
      data.s0 === void 0 && (data.s0 = target.status ?? null);
      const lead = use.live || data.seen ? leadingVisual(use, kit) : null;
      if ((lead && lead.k > (opts.at ?? 0.84)) || (data.seen && (target.status ?? null) !== data.s0 && target.status)) {
        data.done = true;
        try {
          opts.land(use, kit, lead ? lead.p : kit.body(target));
        } catch {}
        return;
      }
      if (!lead) {
        if (!use.live) {
          if (data.seen && !data.done && data.k > 0.5) {
            data.done = true;
            try {
              opts.land(use, kit, kit.body(target));
            } catch {}
          }
          return;
        }
        data.seen ? data.p && opts.fly(use, kit, data.p, data.w || 16, data.k || 0) : opts.wind?.(use, kit);
        return;
      }
      ((data.seen = true),
        (data.p = data.p ? data.p.lerp(lead.p, 0.6) : lead.p.clone()),
        (data.w = lead.w),
        (data.k = lead.k),
        opts.fly(use, kit, data.p, lead.w, lead.k));
    },
  }),
  // Will-O-Wisp: a wisp grows in front of the user, five wisps circle the travelling 2D visuals, and on landing wispBurn burns
  // the target. The wisps' eyes face back toward the user.
  WILL_O_WISP = followVisuals({
    wind(use, kit) {
      const pos = kit.front(use.f, 1.3),
        grow = Math.min(1, use.age / 12);
      drawWisp(kit, pos, 2.5 + 3 * grow, kit.frame, 0, 1, aim(kit, use.f, use.t).negate());
    },
    fly(use, kit, pos, width) {
      const frame = kit.frame,
        count = 5,
        orbit = Math.max(13, Math.min(24, width * 0.5)),
        faceDir = aim(kit, use.f, use.t).negate();
      for (let i = 0; i < count; i++) {
        const angle = frame * 0.14 + (i * TAU) / count;
        drawWisp(
          kit,
          pos.clone().add(vec3(Math.cos(angle) * orbit, Math.sin(angle * 1.3 + i) * orbit * 0.3, Math.sin(angle) * orbit * 0.8)),
          6.2,
          frame,
          i,
          1,
          faceDir,
        );
      }
    },
    land(use, kit) {
      wispBurn(kit, use.t, use.seed, aim(kit, use.f, use.t).negate());
    },
  }),
  // Dazzling Gleam: pink and gold, and the colours of its rays by turns.
  GLEAM = [
    [255, 150, 204],
    [255, 206, 232],
    [255, 250, 224],
    [255, 220, 110],
  ],
  GLEAM_RAYS = [
    [255, 130, 196],
    [255, 214, 96],
    [255, 186, 222],
    [255, 236, 150],
  ],
  // Dazzling Gleam. Until it fires, a gold cube spins at the user's body in a pink glow, with eight pulsing rays around it (facing
  // the view) that grow over 18 frames and stars spiralling in. The first hit fires it from the user: for 24 frames fourteen rays
  // shoot out all around (level or a little up) to 60% of the distance to the target (kept within 70–110), two shock rings follow
  // 5 frames apart, ten stars fly out for 30 frames, and there is a flash. Every hit: a spike burst, a pop and a burst on the
  // target's near side, and four stars rising from it.
  DAZZLING_GLEAM = {
    frame(use, kit) {
      if (!use.live || use.data.fired) return;
      const user = use.f,
        frame = kit.frame,
        body = kit.body(user),
        grow = Math.min(1, use.age / 18),
        quat = show(aim(kit, user, use.t));
      (kit.box(body, 3 + 3 * grow, GLEAM[3], 1, {
        yaw: frame * 0.3,
        pitch: 0.8,
      }),
        kit.glow(body, 8 + 8 * grow, GLEAM[0], 0.35));
      for (let i = 0; i < 8; i++) {
        const angle = i * 0.785 + frame * 0.08,
          dir = vec3(Math.cos(angle), Math.sin(angle), 0).applyQuaternion(quat);
        kit.spike(
          body.clone().addScaledVector(dir, 4),
          (5 + 13 * grow) * (0.7 + 0.3 * Math.sin(frame * 0.6 + i * 2)),
          2.6,
          GLEAM_RAYS[i % 2],
          0.95,
          {
            dir: dir,
          },
        );
      }
      for (let i = 0; i < 5; i++) {
        const phase = (frame * 0.05 + i / 5) % 1,
          angle = i * 1.257 + frame * 0.1,
          distance = 26 * (1 - phase);
        kit.voxels(
          'star',
          body.clone().add(vec3(Math.cos(angle) * distance, Math.sin(angle * 1.4) * distance * 0.5, Math.sin(angle) * distance)),
          1.1,
          quat,
          i % 2 ? GLEAM[3] : GLEAM[0],
          0.4 + 0.6 * phase,
          true,
          1,
        );
      }
    },
    hit(use, kit, hit) {
      const data = use.data,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        quat = show(dir);
      if (!data.fired) {
        data.fired = true;
        const userBody = kit.body(user),
          userFeet = kit.feet(user).setY(0.8),
          reach = Math.max(70, Math.min(110, Math.hypot(target.x - user.x, target.y - user.y) * 0.6));
        kit.spawn(24, (progress, age, seed) => {
          const grow = easeOut(progress * 1.8),
            alpha = 1 - progress * progress;
          for (let i = 0; i < 14; i++) {
            const angle = (i * TAU) / 14 + kit.rnd(seed, i) * 0.3 + age * 0.015,
              pitch = kit.srnd(seed, i + 20) * 0.4,
              rayDir = vec3(Math.cos(angle) * Math.cos(pitch), Math.sin(pitch) * 0.7 + 0.12, Math.sin(angle) * Math.cos(pitch)).normalize(),
              length = reach * (0.45 + 0.55 * kit.rnd(seed, i + 40)) * grow;
            kit.spike(
              userBody.clone().addScaledVector(rayDir, 6),
              length,
              5 * (1 - progress * 0.6),
              GLEAM_RAYS[i % 4],
              alpha * (i % 3 ? 0.92 : 0.6),
              {
                dir: rayDir,
                add: i % 3 === 0,
              },
            );
          }
          kit.box(userBody, 8 * (1 - progress * 0.5), GLEAM[3], alpha, {
            yaw: age * 0.4,
            pitch: 0.8,
          });
        });
        for (let i = 0; i < 2; i++) after(kit, i * 5, () => kit.shock(userFeet, 8, reach, GLEAM[i ? 3 : 0], 22, 4.5));
        (kit.spawn(30, (progress, age, seed) => {
          for (let i = 0; i < 10; i++) {
            const angle = i * 0.628 + kit.rnd(seed, i),
              distance = 12 + (reach - 12) * easeOut(progress) * (0.5 + 0.5 * kit.rnd(seed, i + 9));
            kit.voxels(
              'star',
              userBody
                .clone()
                .add(vec3(Math.cos(angle) * distance, Math.sin(angle * 1.7 + i) * 12 + 8 * progress, Math.sin(angle) * distance)),
              1.7 * (1 - progress * 0.4),
              quat,
              i % 2 ? GLEAM[3] : GLEAM[0],
              1 - progress * progress,
              i % 2 === 0,
              1,
            );
          }
        }),
          kit.flash(userBody, 26, GLEAM[0], 10, 0.5));
      }
      const point = near(kit, user, target, dir);
      (spikeBurst(kit, point, facing(dir), 15 * scale, [GLEAM[0], GLEAM[3], GLEAM[2]], 10, 8, use.seed + hit.n),
        kit.pop(point, 6 * scale, GLEAM[0], 9, false),
        kit.burst(point, 9, 3, [GLEAM[0], GLEAM[1], GLEAM[3]], 24, {
          size: 3,
          dir: dir,
          spread: 0.9,
        }),
        kit.spawn(18, (progress, age, seed) => {
          for (let i = 0; i < 4; i++) {
            const angle = i * 1.57 + kit.rnd(seed, i) * 2;
            kit.voxels(
              'star',
              point
                .clone()
                .add(vec3(Math.cos(angle) * 16 * easeOut(progress), 6 + 14 * progress + i * 2, Math.sin(angle) * 16 * easeOut(progress))),
              1.5 * scale * (1 - progress * 0.4),
              quat,
              i % 2 ? GLEAM[3] : GLEAM[2],
              1 - progress * progress,
              false,
              1,
            );
          }
        }));
    },
  },
  // Dragon Darts: teal, light teal, near white and red (the fins).
  DART = [
    [66, 196, 176],
    [150, 240, 222],
    [236, 255, 250],
    [228, 72, 110],
  ];
/**
 * One dart with its tip at tip, pointing along dir: a teal body 10 × size long behind the tip, a light teal head, two red fins at
 * the tail angled back and out, a gold eye on top and a dragon glow. frame is not used.
 */
function drawDart(kit, tip, dir, size, frame, alpha = 1) {
  const side = perp(dir.clone().setY(0).lengthSq() > 0.01 ? dir.clone().setY(0).normalize() : X_AXIS),
    tail = tip.clone().addScaledVector(dir, -10 * size);
  (kit.bar(tail, tip, 4.2 * size, DART[0], alpha, false),
    kit.spike(tip.clone().addScaledVector(dir, -1), 8 * size, 5.6 * size, DART[1], alpha, {
      dir: dir,
    }));
  for (const sign of [-1, 1])
    kit.spike(tail.clone().addScaledVector(dir, 3 * size), 7 * size, 3 * size, DART[3], alpha, {
      dir: dir
        .clone()
        .multiplyScalar(-0.8)
        .addScaledVector(side, sign * 0.7)
        .add(vec3(0, 0.25, 0))
        .normalize(),
    });
  (kit.box(
    tip
      .clone()
      .addScaledVector(dir, -4 * size)
      .add(vec3(0, 2.6 * size, 0)),
    1.8 * size,
    GOLD,
    alpha,
    {
      add: true,
    },
  ),
    kit.glow(tip, 10 * size, DRAGON[0], 0.4 * alpha));
}
// Dragon Darts, following the move's 2D projectiles (focus; track is on). While a projectile is close to the user ('charge') a
// small dart rides it, pointing mostly up; once it is 18 px beyond the user's radius ('fly') a bigger dart points along its
// smoothed travel and drops a fading cube behind it every frame. A dart lost for more than 6 frames in flight gives an impact where
// it was and the state resets for the next one. Each hit: a dart flies in from 44 × scale back (above and to one side) to the
// target's near side over 4 frames, then fades; at frame 4 an impact and a spike burst. The hit also resets the state.
const DRAGON_DARTS = {
    track: true,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame;
      // data.st: unset, 'charge' or 'fly'. Nothing here sets 'done', so this check never returns.
      if (data.st === 'done') return;
      const spot = focus(use);
      if (!spot) {
        data.st === 'fly' &&
          data.lost > 6 &&
          data.pos &&
          (impact(kit, data.pos, DRAGON, 0.7), (data.pos = null), (data.st = null), (data.v = null), (data.last = null));
        return;
      }
      const goal = kit.lift(spot.x, spot.y),
        prevPos = data.pos ? data.pos.clone() : null;
      data.pos = data.pos ? data.pos.lerp(goal, 0.7) : goal;
      const pos = data.pos;
      (data.st || (data.st = 'charge'),
        data.st === 'charge' &&
          Math.hypot(spot.x - user.x, spot.y - (user.y - (user.bodyH || 30) * 0.5)) > (user.radius || 12) + 18 &&
          (data.st = 'fly'));
      const step = prevPos ? pos.clone().sub(prevPos) : vec3();
      let dir = data.dir || aim(kit, user, use.t);
      if (
        (step.length() > 1.2 && (dir = data.dir = dir.clone().lerp(step.normalize(), 0.5).normalize()),
        drawDart(
          kit,
          pos,
          data.st === 'charge' ? vec3(dir.x * 0.5, 0.85, dir.z * 0.5).normalize() : dir,
          data.st === 'charge' ? 1.1 : 1.8,
          frame,
        ),
        data.st === 'fly')
      ) {
        const tail = pos.clone().addScaledVector(dir, -16),
          color = frame % 2 ? DRAGON[0] : DART[0];
        kit.spawn(12, (progress) =>
          kit.box(tail, 5.4 * (1 - progress), color, 0.9 * (1 - progress), {
            yaw: progress * 3,
          }),
        );
      }
    },
    hit(use, kit, hit) {
      const data = use.data,
        target = hit.t,
        user = use.f,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        seed = use.seed + hit.n * 37,
        point = near(kit, user, target, dir).add(vec3(0, kit.srnd(seed, 1) * 6, 0)),
        start = point
          .clone()
          .addScaledVector(dir, -44 * scale)
          .add(vec3(0, 10 + kit.srnd(seed, 2) * 8, 0))
          .addScaledVector(perp(dir), kit.srnd(seed, 3) * 12),
        dartDir = point.clone().sub(start).normalize();
      (kit.spawn(10, (progress, age) => {
        const travel = Math.min(1, age / 4),
          pos = start.clone().lerp(point, travel);
        (drawDart(kit, pos, dartDir, 1.8 * scale, age, age > 6 ? 1 - (age - 6) / 4 : 1),
          kit.bar(start.clone().lerp(point, Math.max(0, travel - 0.5)), pos, 3, DRAGON[1], 0.5 * (1 - travel), true));
      }),
        after(kit, 4, () => {
          (impact(kit, point, DRAGON, 1.1 * scale, dir, {
            cols: [DRAGON[0], DART[0], DRAGON[1]],
          }),
            spikeBurst(kit, point, facing(dir), 12 * scale, [DRAGON[0], DRAGON[1], DART[2]], 9, 7, seed));
        }),
        (data.v = null),
        (data.last = null),
        (data.pos = null),
        (data.st = null));
    },
  },
  // Petal Blizzard: pinks and leaf green, and a deep pink.
  PETAL = [
    [255, 110, 176],
    [255, 170, 210],
    [255, 226, 238],
    [120, 200, 90],
  ],
  PETAL_DEEP = [226, 60, 130],
  // One petal: a thin flat box, 6.6 × 1.3 × 4 times size, tumbling with frame; index gives each its own angle.
  drawPetal = (kit, pos, size, color, alpha, index, frame) =>
    kit.box(pos, [6.6 * size, 1.3 * size, 4 * size], color, alpha, {
      yaw: index * 1.3 + frame * 0.3,
      pitch: index * 0.7 + frame * 0.21,
      roll: index * 2.1,
    }),
  // Petal Blizzard (track is on). While the move is live, a centre follows the 2D visuals from the user's feet toward the
  // target's (eased; all the way after the first hit). Around it 60 petals rise in a spiral, each looping from the ground to the
  // top (a height from the target's), four pairs of arcs circle at four heights, and a ring lies on the ground. It fades in over 8
  // frames; after the end it widens and fades over 16. Each hit: a pink slash across the target, a burst of petals and a flash.
  // At the end, after any hit, a big burst of petals, a shock ring and a pop at the centre.
  PETAL_BLIZZARD = {
    track: true,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        target = use.t,
        frame = kit.frame,
        fade = endProgress(use, kit, 16);
      if (fade >= 1) return;
      if (use.live) {
        const lead = leadingVisual(use, kit),
          share = use.hits.length ? 1 : lead ? lead.k : (data.k ?? 0);
        // data.k eases 30% a frame toward the share; data.c is the swirl's centre on the ground, data.R its radius, data.H its
        // height.
        ((data.k = data.k == null ? share : data.k + (share - data.k) * 0.3),
          (data.c = kit.feet(user).lerp(kit.feet(target), data.k).setY(0)),
          (data.R = (target.radius || 12) * 1.1 + 8),
          (data.H = kit.H(target) * 1.4 + 18));
      }
      const centre = data.c;
      if (!centre) return;
      const alpha = Math.min(1, use.age / 8) * (1 - fade),
        radius = data.R,
        height = data.H,
        count = 60,
        colors = [PETAL[0], PETAL[1], PETAL_DEEP, PETAL[0], PETAL[2], PETAL_DEEP, PETAL[1], PETAL[3]],
        spread = 1 + fade * 1.6;
      for (let i = 0; i < count; i++) {
        const speedRand = kit.rnd(use.seed, i * 3),
          heightRand = kit.rnd(use.seed, i * 3 + 1),
          sizeRand = kit.rnd(use.seed, i * 3 + 2),
          petalY = (heightRand * height + frame * 1.3 * (0.6 + speedRand)) % height,
          orbit = (radius * 0.45 + petalY * 0.42) * (0.75 + 0.5 * sizeRand) * spread,
          angle = i * 2.4 + frame * 0.26 * (0.7 + 0.6 * speedRand);
        drawPetal(
          kit,
          vec3(centre.x + Math.cos(angle) * orbit, petalY + 1.5, centre.z + Math.sin(angle) * orbit),
          0.8 + 0.7 * sizeRand,
          colors[i % 8],
          alpha,
          i,
          frame,
        );
      }
      for (let i = 0; i < 4; i++) {
        const ringY = (height * (i + 0.5)) / 4,
          ringRadius = (radius * 0.45 + ringY * 0.42) * spread,
          angle = frame * 0.3 + i * 1.7;
        (kit.arc(vec3(centre.x, ringY, centre.z), LAY_FLAT, ringRadius, angle, angle + 2.2, 2.2, PETAL[1], alpha * 0.85, false, 8),
          kit.arc(
            vec3(centre.x, ringY, centre.z),
            LAY_FLAT,
            ringRadius,
            angle + Math.PI,
            angle + Math.PI + 2.2,
            2.2,
            PETAL_DEEP,
            alpha * 0.85,
            false,
            8,
          ));
      }
      kit.ring(vec3(centre.x, 0.8, centre.z), radius * 0.8, 2.6, PETAL[0], 0.6 * alpha, false);
    },
    hit(use, kit, hit) {
      const target = hit.t,
        user = use.f,
        dir = aim(kit, user, target),
        body = kit.body(target),
        quat = roll(show(dir), hit.n * 1.9 + 0.5),
        radius = kit.H(target) * 0.6;
      (sweepSlash(kit, body, quat, radius, PETAL[0], PETAL[2], 9),
        kit.burst(body, 8, 3.2, [PETAL[0], PETAL[1], PETAL[2], PETAL[3]], 24, {
          size: 3.2,
          up: 0.6,
          grav: 0.06,
        }),
        kit.flash(body, 12, PETAL[0], 7, 0.35));
    },
    end(use, kit) {
      const data = use.data;
      if (!data.c || !use.hits.length) return;
      const centre = data.c.clone().setY(data.H * 0.45);
      (kit.burst(centre, 30, 5, [PETAL[0], PETAL[1], PETAL[2], PETAL[3]], 34, {
        size: 4,
        up: 0.5,
        grav: 0.05,
      }),
        kit.shock(data.c.clone().setY(0.8), 8, 60, PETAL[1], 20, 4),
        kit.pop(centre, 9, PETAL[0], 10, false));
    },
  },
  // First Impression: the bug palette, a pixel '!' and its yellow.
  BUG = paletteOf('bug'),
  EXCLAMATION = ['##', '##', '##', '##', '..', '##'],
  ALERT_YELLOW = [255, 226, 60],
  // First Impression. Until the first hit, two bug wings (voxel 'wing' shapes, dark with a light layer) rise and flap at the
  // user's sides, growing over 7 frames. Each hit: a big horn lunges at the target along a slanting line (forward, down and to one
  // side) from 56 × scale back to 16 × scale past its near side within 5 frames, fading from frame 22 to 30; a yellow '!' on a
  // dark backing pops up above the target for 38 frames; at frame 3 an impact and a spike burst. The 2D lights are hidden.
  FIRST_IMPRESSION = {
    hideLights: () => true,
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const user = use.f,
        dir = aim(kit, user, use.t),
        side = perp(dir),
        body = kit.body(user),
        height = kit.H(user),
        radius = user.radius || 12,
        grow = easeOut(use.age / 7),
        cell = Math.max(2.4, height * 0.075) * (0.5 + 0.6 * grow),
        flap = Math.sin(use.age * 1.1) * 0.3;
      for (const sign of [-1, 1]) {
        const wingDir = side
            .clone()
            .multiplyScalar(sign)
            .add(vec3(0, 1.1 + flap, 0))
            .normalize(),
          back = dir.clone().negate(),
          wingUp = vec3().crossVectors(back, wingDir).normalize(),
          quat = basisQuat(wingDir, wingUp, vec3().crossVectors(wingDir, wingUp)),
          wingPos = body
            .clone()
            .addScaledVector(side, sign * (radius * 0.4 + cell * 1.6))
            .add(vec3(0, height * 0.45 + cell * 2.4, 0));
        (kit.voxels('wing', wingPos, cell, quat, BUG[3], 0.95, false, 0.8),
          kit.voxels('wing', wingPos.clone().addScaledVector(wingDir, cell * 0.5), cell * 0.62, quat, BUG[1], 0.95, false, 1.5));
      }
      kit.glow(body, radius * 2.2, BUG[0], 0.25);
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        point = near(kit, user, target, dir),
        quat = facing(dir),
        seed = use.seed + hit.n * 131,
        stabDir = dir
          .clone()
          .multiplyScalar(0.8)
          .add(vec3(0, -0.42, 0))
          .addScaledVector(perp(dir), 0.36)
          .normalize(),
        start = point.clone().addScaledVector(stabDir, -56 * scale),
        end = point.clone().addScaledVector(stabDir, 16 * scale);
      kit.spawn(30, (progress, age) => {
        const tip = start.clone().lerp(end, easeOut(age / 5)),
          alpha = age > 22 ? (30 - age) / 8 : 1,
          length = 52 * scale;
        (kit.spike(tip.clone().addScaledVector(stabDir, -length), length, 14 * scale, BUG[0], alpha, {
          dir: stabDir,
        }),
          kit.spike(tip.clone().addScaledVector(stabDir, -length), length * 0.86, 17 * scale, BUG[3], alpha, {
            dir: stabDir,
            yaw: 0.785,
          }),
          kit.spike(tip.clone().addScaledVector(stabDir, -length * 0.7), length * 0.72, 6 * scale, BUG[2], alpha, {
            dir: stabDir,
            yaw: 0.4,
          }),
          kit.bar(
            tip.clone().addScaledVector(stabDir, -length * 1.5),
            tip.clone().addScaledVector(stabDir, -length),
            6 * scale,
            BUG[3],
            alpha,
            false,
          ),
          kit.bar(start, tip.clone().addScaledVector(stabDir, -length), 4 * scale, BUG[1], 0.7 * (1 - Math.min(1, age / 8)), true));
      });
      const signPos = kit.body(target).add(vec3(0, kit.H(target) * 0.5 + 14, 0)),
        signQuat = show(dir);
      (kit.spawn(38, (progress) => {
        const pop = easeOut(progress * 5),
          alpha = progress > 0.75 ? 1 - (progress - 0.75) / 0.25 : 1,
          pos = signPos.clone().add(vec3(0, 6 * pop + 4, 0)),
          cell = 5.2 * scale * (0.4 + 0.6 * pop),
          normal = vec3(0, 0, 1).applyQuaternion(signQuat);
        (kit.box(pos.clone().addScaledVector(normal, -cell * 0.8), [cell * 3.4, cell * 7.4, cell * 0.6], [70, 40, 8], alpha, {
          q: signQuat,
        }),
          kit.voxels(EXCLAMATION, pos, cell, signQuat, ALERT_YELLOW, alpha, false, 1.6));
      }),
        after(kit, 3, () => {
          (impact(kit, point, BUG, 1.3 * scale, dir), spikeBurst(kit, point, quat, 16 * scale, BUG, 10, 8, seed));
        }));
    },
  },
  // Blaze Kick. Until the first hit, a flame burns at the user's foot (in front of its feet): five flame spikes, a ball and a
  // glow. While it runs (more than 1.5 a frame) the flames are longer and bent back and it drops a fading cube every frame. Each
  // hit: a fire slash across the target's near side (the tilt flips every hit) and a smaller one 2 frames later, flames rising
  // around the target's feet for 24 frames, and an impact and a spike burst a frame later.
  BLAZE_KICK = {
    frame(use, kit) {
      const user = use.f,
        step = userStep(use),
        speed = step.length();
      if (!use.live || use.hits.length) return;
      const frame = kit.frame,
        dir = aim(kit, user, use.t),
        radius = user.radius || 12,
        height = kit.H(user),
        footPos = kit
          .feet(user)
          .addScaledVector(dir, radius * 0.9)
          .add(vec3(0, height * 0.22, 0)),
        running = speed > 1.5;
      for (let i = 0; i < 5; i++) {
        const flameDir = vec3(kit.srnd(frame, i) * 0.5, 1, kit.srnd(frame, i + 5) * 0.5)
          .addScaledVector(dir, running ? -1.4 : 0)
          .normalize();
        kit.spike(footPos, (7 + 7 * kit.rnd(frame, i + 9)) * (running ? 1.4 : 1), 4.4, i % 2 ? FIRE[1] : FIRE[0], 0.92, {
          dir: flameDir,
        });
      }
      if (
        (kit.ball(footPos, 3.4, FIRE[1], 1, {
          yaw: frame * 0.4,
        }),
        kit.glow(footPos, 11, FIRE[0], 0.4),
        running)
      ) {
        const trailPos = footPos.clone(),
          color = [FIRE[0], FIRE[1], FIRE[3]][frame % 3];
        kit.spawn(16, (progress, age) =>
          kit.box(trailPos.clone().add(vec3(0, age * 0.7, 0)), 4.6 * (1 - progress), color, 0.9 * (1 - progress), {
            yaw: progress * 3,
          }),
        );
      }
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        point = near(kit, user, target, dir),
        quat = facing(dir),
        sign = hit.n % 2 ? -1 : 1,
        slashRadius = kit.H(target) * 0.7,
        seed = use.seed + hit.n * 131,
        feet = kit.feet(target);
      (sweepSlash(kit, point, roll(quat, 0.95 * sign), slashRadius, FIRE[0], FIRE[2], 10),
        after(kit, 2, () => sweepSlash(kit, point, roll(quat, 0.95 * sign), slashRadius * 0.7, FIRE[1], FIRE[2], 9)),
        kit.spawn(24, (progress, age) => {
          const alpha = progress > 0.5 ? 1 - (progress - 0.5) / 0.5 : 1;
          for (let i = 0; i < 7; i++) {
            const angle = i * 0.9 + kit.rnd(seed, i),
              distance = (target.radius || 12) * (0.4 + 0.7 * kit.rnd(seed, i + 9)),
              flicker = 0.6 + 0.4 * Math.sin(age * 0.9 + i * 1.7),
              flameHeight = kit.H(target) * (0.6 + 0.6 * kit.rnd(seed, i + 20)) * flicker * easeOut(progress * 4);
            kit.spike(
              vec3(feet.x + Math.cos(angle) * distance, feet.y, feet.z + Math.sin(angle) * distance),
              flameHeight,
              flameHeight * 0.42,
              [FIRE[0], FIRE[1], FIRE[3]][i % 3],
              alpha * 0.95,
              {
                yaw: angle,
              },
            );
          }
        }),
        after(kit, 1, () => {
          (impact(kit, point, FIRE, 1.2 * scale, dir, {
            cols: [FIRE[0], FIRE[1], FIRE[3]],
          }),
            spikeBurst(kit, point, quat, 13 * scale, FIRE, 9, 7, seed));
        }));
    },
  },
  // Phantom Force: ghostly purple, the near black of the shadow, red eyes, and the frame each fighter vanished at (see end).
  PHANTOM = [
    [96, 60, 190],
    [160, 120, 255],
    [224, 204, 255],
    [30, 14, 62],
  ],
  SHADOW = [22, 10, 44],
  EYE_RED = [255, 80, 90],
  vanishedAt = new WeakMap();
/**
 * A rift in the air at pos: a light spike and a wider, shorter dark one pointing up from it and the same pointing down, open (0–1)
 * setting their width, turned about the vertical by yaw, and a glow.
 */
function drawRift(kit, pos, size, open, alpha, yaw) {
  for (const sign of [-1, 1])
    (kit.spike(pos, size * 1.5, size * 0.42 * open, PHANTOM[1], alpha, {
      dir: vec3(0, sign, 0),
      yaw: yaw,
    }),
      kit.spike(pos, size * 1.15, size * 0.7 * open, SHADOW, alpha, {
        dir: vec3(0, sign, 0),
        yaw: yaw,
      }));
  kit.glow(pos, size * 1.4, PHANTOM[0], 0.3 * alpha);
}
// Phantom Force over its two turns. First turn, until a hit: a dark pool grows at the user's feet over 14 frames, dark cubes rise
// around it and a rift opens behind it. If that move ends with the user hidden and no hit, the frame is kept in vanishedAt; the rift
// closes over 16 frames with cubes spiralling into it, and a shadow with blinking red eyes glides from that spot to circle the
// target's feet (fading in over 8 frames, for up to 420) until the user shows again, then fades over 8 frames. Second turn (start
// within 600 frames of that): a rift opens and closes at the user's body over 18 frames with a burst, and while live the user
// leaves a dark afterimage each frame it moves more than 1. Each hit: three dark slashes stacked across the target, 2 frames
// apart; at frame 2 an impact and a dark ring widening at its feet. data.c is the user's body point, kept every live frame.
const PHANTOM_FORCE = {
    start(use, kit) {
      const user = use.f,
        vanishFrame = vanishedAt.get(user);
      // Only a user that vanished with Phantom Force less than 600 frames ago comes out of the shadow (data.out).
      if (vanishFrame == null || kit.frame - vanishFrame > 600) return;
      (vanishedAt.delete(user), (use.data.out = true));
      const body = kit.body(user),
        size = kit.H(user) * 0.6,
        yaw = Math.atan2(-(use.t.y - user.y), use.t.x - user.x);
      (kit.spawn(18, (progress) => drawRift(kit, body, size, Math.sin(Math.min(1, progress * 1.1) * Math.PI), 1, yaw)),
        kit.burst(body, 14, 3.4, [SHADOW, PHANTOM[0], PHANTOM[3]], 26, {
          size: 4,
        }));
    },
    frame(use, kit) {
      const user = use.f,
        data = use.data,
        step = userStep(use),
        speed = step.length();
      if (!use.live) return;
      const body = (data.c = kit.body(user)),
        radius = user.radius || 12,
        height = kit.H(user),
        frame = kit.frame;
      if (data.out) {
        if (speed > 1) {
          const pos = body.clone();
          kit.spawn(10, (progress) =>
            kit.box(pos, [radius * 1.2, height * 0.7 * (1 - progress * 0.4), radius * 1.2], SHADOW, 0.5 * (1 - progress), {
              yaw: progress,
            }),
          );
        }
        return;
      }
      if (use.hits.length) return;
      const grow = Math.min(1, use.age / 14),
        feet = kit.feet(user).setY(0.8);
      kit.ring(feet, radius * (1 + 0.8 * grow), radius * 0.8 * grow + 1, SHADOW, 0.85, false);
      for (let i = 0; i < 8; i++) {
        const phase = (frame * 0.05 + i / 8) % 1,
          angle = i * 1.9;
        kit.box(
          vec3(body.x + Math.cos(angle) * radius * 1.2, 2 + phase * height * 1.1, body.z + Math.sin(angle) * radius * 1.2),
          4.4 * (1 - phase * 0.6),
          i % 3 ? SHADOW : PHANTOM[0],
          0.95 * (1 - phase),
          {
            yaw: angle + frame * 0.1,
          },
        );
      }
      drawRift(
        kit,
        body.clone().addScaledVector(aim(kit, user, use.t), -radius * 1.2),
        height * 0.55,
        grow * 0.8,
        0.9,
        Math.atan2(-(use.t.y - user.y), use.t.x - user.x),
      );
    },
    end(use, kit) {
      const user = use.f,
        target = use.t,
        data = use.data;
      if (!user.hidden || use.hits.length || !data.c) return;
      vanishedAt.set(user, kit.frame);
      const body = data.c.clone(),
        size = kit.H(user) * 0.6,
        ground = body.clone().setY(0.8),
        yaw = Math.atan2(-(target.y - user.y), target.x - user.x);
      let shownAt = -1;
      (kit.spawn(16, (progress) => {
        drawRift(kit, body, size, 1 - progress, 1, yaw);
        for (let i = 0; i < 6; i++) {
          const angle = i * 1.047 + progress * 3,
            distance = size * 1.6 * (1 - progress);
          kit.box(
            vec3(
              body.x + Math.cos(angle) * distance,
              body.y + Math.sin(i * 2) * size * (1 - progress),
              body.z + Math.sin(angle) * distance,
            ),
            4 * (1 - progress * 0.5),
            i % 2 ? SHADOW : PHANTOM[0],
            1,
            {
              yaw: angle,
            },
          );
        }
      }),
        kit.spawn(420, (progress, age) => {
          if (!user.hidden && (shownAt < 0 && (shownAt = age), age - shownAt > 8)) return;
          const alpha = shownAt < 0 ? Math.min(1, age / 8) : 1 - (age - shownAt) / 8,
            targetFeet = kit.feet(target).setY(0.8),
            approach = easeOut(age / 26),
            angle = age * 0.14,
            orbit = (target.radius || 12) * 1.5,
            shadowPos = ground
              .clone()
              .lerp(
                vec3(targetFeet.x + Math.cos(angle) * orbit * approach, 0.8, targetFeet.z + Math.sin(angle) * orbit * approach),
                approach,
              );
          (kit.ball(shadowPos.clone().setY(0.9), [size * 0.9, 1.2, size * 0.9], SHADOW, 0.9 * alpha, {
            yaw: age * 0.1,
          }),
            kit.ring(shadowPos, size * (0.9 + 0.15 * Math.sin(age * 0.4)), 3, PHANTOM[0], 0.7 * alpha, false));
          const blink = age % 34 < 3 ? 0.2 : 1;
          for (const sign of [-1, 1])
            kit.box(
              shadowPos.clone().add(vec3(Math.cos(angle + 1.57) * sign * size * 0.3, 2.2, Math.sin(angle + 1.57) * sign * size * 0.3)),
              [2.6, 2.2 * blink, 2.6],
              EYE_RED,
              alpha,
              {
                add: true,
              },
            );
          for (let i = 0; i < 4; i++) {
            const phase = (age * 0.06 + i / 4) % 1;
            kit.box(
              shadowPos.clone().add(vec3(Math.cos(i * 1.9) * size * 0.5, phase * 14, Math.sin(i * 1.9) * size * 0.5)),
              3 * (1 - phase),
              PHANTOM[3],
              alpha * (1 - phase),
              {
                yaw: i,
              },
            );
          }
        }));
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        point = near(kit, user, target, dir),
        quat = facing(dir),
        slashRadius = kit.H(target) * 0.62,
        seed = use.seed + hit.n * 131,
        tilt = 0.75 + kit.srnd(seed, 1) * 0.3 + (hit.n % 2 ? 1.6 : 0),
        feet = kit.feet(target).setY(0.8);
      for (let row = -1; row <= 1; row++) {
        const slashQuat = roll(quat, tilt),
          centre = point.clone().addScaledVector(vec3(0, 1, 0).applyQuaternion(slashQuat), row * slashRadius * 0.42);
        after(kit, (row + 1) * 2, () => sweepSlash(kit, centre, slashQuat, slashRadius, SHADOW, PHANTOM[1], 11));
      }
      after(kit, 2, () => {
        (impact(kit, point, PHANTOM, 1.3 * scale, dir, {
          cols: [SHADOW, PHANTOM[0], PHANTOM[1]],
        }),
          kit.spawn(18, (progress) =>
            kit.ring(feet, (target.radius || 12) * (1 + 1.4 * progress), 6 * (1 - progress), SHADOW, 0.8 * (1 - progress), false),
          ));
      });
    },
  },
  // The healing moves: green (the default), and Morning Sun's yellow.
  HEAL_GREEN = [
    [110, 230, 130],
    [190, 255, 190],
    [240, 255, 240],
    [40, 160, 80],
  ],
  SUN = [
    [255, 204, 40],
    [255, 232, 130],
    [255, 252, 220],
    [240, 150, 20],
  ],
  /**
   * Builds a def for a healing move on the user. Every frame while the move is live and for 16 frames after it ends: three rings of
   * palette[1] rise up the user, narrowing; six plus signs rise around it; a glow; then opts.frame(use, kit, palette, alpha, quat,
   * fade). alpha fades in over 8 frames and out with fade; quat faces the view (show). At the end: a shock ring at its feet and a
   * plus sign rising over its head for 24 frames, then opts.end(use, kit, palette, quat) if given (no move here gives one).
   * opts.colors is the palette (HEAL_GREEN by default); the plus signs are green whatever it is. frame is not used.
   */
  healAura = (opts = {}) => ({
    frame(use, kit) {
      const frame = kit.frame,
        user = use.f,
        fade = endProgress(use, kit, 16);
      if (fade >= 1) return;
      const palette = opts.colors || HEAL_GREEN,
        body = kit.body(user),
        baseY = Math.max(0, user.z || 0),
        height = kit.H(user),
        radius = (user.radius || 12) * 1.5 + 6,
        alpha = Math.min(1, use.age / 8) * (1 - fade),
        quat = show(aim(kit, user, use.t)),
        cell = Math.max(1.5, height * 0.05);
      for (let i = 0; i < 3; i++) {
        const ringY = (use.age * 1.4 + (i * height) / 3) % height;
        kit.ring(
          vec3(body.x, baseY + ringY, body.z),
          radius * (1 - (0.3 * ringY) / height),
          2.6,
          palette[1],
          alpha * 0.8 * (1 - ringY / height),
        );
      }
      for (let i = 0; i < 6; i++) {
        const rand = kit.rnd(use.seed, i),
          span = height * 1.35,
          plusY = (use.age * (0.9 + 0.6 * rand) + rand * span) % span,
          angle = i * 1.047 + use.age * 0.05;
        kit.voxels(
          'plus',
          vec3(body.x + Math.cos(angle) * radius * 0.85, baseY + plusY, body.z + Math.sin(angle) * radius * 0.85),
          cell * (0.8 + 0.5 * rand),
          quat,
          i % 2 ? HEAL_GREEN[0] : HEAL_GREEN[1],
          alpha * Math.min(1, 3 * (1 - plusY / span)),
          false,
          1,
        );
      }
      (kit.glow(body, radius * 1.5, palette[0], 0.2 * alpha), opts.frame && opts.frame(use, kit, palette, alpha, quat, fade));
    },
    end(use, kit) {
      const user = use.f,
        palette = opts.colors || HEAL_GREEN,
        height = kit.H(user),
        quat = show(aim(kit, user, use.t)),
        cell = Math.max(2.2, height * 0.075);
      (kit.shock(kit.feet(user).setY(0.8), 6, 34, palette[1], 16, 3),
        kit.spawn(24, (progress) => {
          const body = kit.body(user),
            alpha = progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1,
            pos = body.clone().add(vec3(0, height * 0.6 + 10 * easeOut(progress), 0)),
            grow = 0.5 + 0.5 * easeOut(progress * 3);
          (kit.voxels('plus', pos, cell * grow, quat, HEAL_GREEN[0], alpha, false, 1.2),
            kit.voxels('plus', pos, cell * grow * 0.6, quat, HEAL_GREEN[2], alpha * 0.7, true, 2));
        }),
        opts.end && opts.end(use, kit, palette, quat));
    },
  }),
  // Morning Sun's pixel sun disc.
  SUN_DISC = ['.###.', '#####', '#####', '#####', '.###.'];
/** A pixel sun at pos in the plane of quat: a yellow disc with a hot core, eight pulsing rays turning slowly round it, and a glow. */
function drawSun(kit, pos, cell, quat, frame, alpha) {
  (kit.voxels(SUN_DISC, pos, cell, quat, SUN[0], alpha, false, 1.4),
    kit.voxels(SUN_DISC, pos, cell * 0.6, quat, SUN[2], alpha * 0.7, true, 2.4));
  for (let i = 0; i < 8; i++) {
    const angle = i * 0.785 + frame * 0.04,
      dir = vec3(Math.cos(angle), Math.sin(angle), 0).applyQuaternion(quat);
    kit.spike(
      pos.clone().addScaledVector(dir, cell * 3.1),
      cell * (2.3 + 0.9 * Math.sin(frame * 0.25 + i * 2.4)),
      cell * 1.25,
      i % 2 ? SUN[3] : SUN[1],
      alpha,
      {
        dir: dir,
      },
    );
  }
  kit.glow(pos, cell * 8, SUN[0], 0.3 * alpha);
}
// Morning Sun (healAura in yellow): a sun rises over the user's head over 16 frames (and sinks a little as it fades), with five
// faint rays down to the ground around it and six sparks travelling down from it.
const MORNING_SUN = healAura({
    colors: SUN,
    frame(use, kit, palette, alpha, quat, fade) {
      const user = use.f,
        frame = kit.frame,
        height = kit.H(user),
        radius = (user.radius || 12) * 1.4 + 4,
        feet = kit.feet(user),
        rise = easeOut(use.age / 16),
        sunPos = feet.clone().add(vec3(0, height + 12 + 22 * rise - 12 * fade, 0)),
        cell = Math.max(2.8, height * 0.085);
      drawSun(kit, sunPos, cell, quat, frame, alpha);
      for (let i = 0; i < 5; i++) {
        const angle = i * 1.257 + frame * 0.02;
        kit.bar(sunPos, vec3(feet.x + Math.cos(angle) * radius, feet.y, feet.z + Math.sin(angle) * radius), 3, SUN[1], 0.2 * alpha, true);
      }
      for (let i = 0; i < 6; i++) {
        const phase = (frame * 0.04 + i / 6) % 1,
          angle = i * 2.3;
        kit.box(
          sunPos.clone().lerp(vec3(feet.x + Math.cos(angle) * radius * 0.7, feet.y + 2, feet.z + Math.sin(angle) * radius * 0.7), phase),
          2.2,
          SUN[i % 2 ? 2 : 1],
          alpha * (1 - phase * 0.5),
          {
            add: true,
            yaw: frame * 0.2 + i,
          },
        );
      }
    },
  }),
  // Recover (healAura in green): nine green cubes spiral in to the user's body from 2.6 radii out.
  RECOVER = healAura({
    frame(use, kit, palette, alpha) {
      const user = use.f,
        frame = kit.frame,
        body = kit.body(user),
        height = kit.H(user),
        radius = (user.radius || 12) * 2.6 + 8;
      for (let i = 0; i < 9; i++) {
        const phase = (frame * 0.045 + i / 9) % 1,
          angle = i * 2.4 + frame * 0.03,
          distance = radius * (1 - phase);
        kit.box(
          vec3(
            body.x + Math.cos(angle) * distance,
            body.y + Math.sin(i * 1.7) * height * 0.45 * (1 - phase),
            body.z + Math.sin(angle) * distance,
          ),
          3.6 * (1 - phase * 0.6),
          i % 2 ? HEAL_GREEN[1] : HEAL_GREEN[2],
          alpha * Math.min(1, phase * 4),
          {
            yaw: frame * 0.2 + i,
            pitch: i,
          },
        );
      }
    },
  }),
  // Roost's feather colours.
  FEATHER = [
    [244, 248, 255],
    [196, 222, 255],
    [150, 196, 250],
  ],
  // Roost (healAura in green): ten feathers (a vane and a quill) drift down around the user, swaying, over a ring at its feet.
  ROOST = healAura({
    frame(use, kit, palette, alpha) {
      // (frame is not used.)
      const user = use.f,
        frame = kit.frame,
        feet = kit.feet(user),
        height = kit.H(user),
        radius = (user.radius || 12) * 1.6 + 8,
        span = height * 1.5 + 10;
      for (let i = 0; i < 10; i++) {
        const speedRand = kit.rnd(use.seed, i + 60),
          offsetRand = kit.rnd(use.seed, i + 80),
          featherY = span - ((use.age * (0.7 + 0.5 * speedRand) + offsetRand * span) % span),
          sway = Math.sin(use.age * 0.14 + i * 1.9),
          angle = i * 0.63 + speedRand,
          pos = vec3(
            feet.x + Math.cos(angle) * radius * (0.5 + 0.6 * offsetRand) + sway * 5,
            feet.y + featherY,
            feet.z + Math.sin(angle) * radius * (0.5 + 0.6 * offsetRand),
          );
        (kit.box(pos, [2.6, 7.5, 0.9], FEATHER[i % 3], alpha * Math.min(1, featherY / 8), {
          yaw: angle,
          roll: sway * 0.7,
          pitch: 0.3,
        }),
          kit.box(pos.clone().add(vec3(0, -4.4, 0)), [0.8, 2.6, 0.8], FEATHER[2], alpha * Math.min(1, featherY / 8), {
            yaw: angle,
            roll: sway * 0.7,
          }));
      }
      kit.ring(feet.clone().setY(0.8), radius * 0.9, 2.4, FEATHER[1], 0.5 * alpha, false);
    },
  }),
  // Rest: a pixel Z and its pale blues (SLEEP_BLUE[3] is not used).
  Z_LETTER = ['#####', '...#.', '..#..', '.#...', '#####'],
  SLEEP_BLUE = [
    [170, 190, 255],
    [214, 226, 255],
    [246, 248, 255],
    [90, 110, 220],
  ],
  // Rest (healAura in green): three Zs drift up and to the side from the user's head, growing, fading in and out.
  REST = healAura({
    frame(use, kit, palette, alpha, quat) {
      const user = use.f,
        head = kit.head(user),
        height = kit.H(user);
      for (let i = 0; i < 3; i++) {
        const phase = (use.age * 0.014 + i / 3) % 1,
          pos = head.clone().add(
            vec3(4 + phase * 14, height * 0.2 + phase * (26 + height * 0.3), 0)
              .applyQuaternion(quat)
              .setY(height * 0.2 + phase * (26 + height * 0.3)),
          ),
          letterAlpha = alpha * Math.sin(Math.min(1, phase * 1.2) * Math.PI) ** 0.5,
          cell = 1.8 + 3.2 * phase;
        (kit.voxels(Z_LETTER, pos, cell, roll(quat, -0.2), SLEEP_BLUE[i % 2], letterAlpha, false, 1.2),
          kit.voxels(Z_LETTER, pos, cell * 0.62, roll(quat, -0.2), SLEEP_BLUE[2], letterAlpha * 0.6, true, 2));
      }
    },
  }),
  // Zen Headbutt: the psychic palette and a deep magenta.
  PSYCHIC = paletteOf('psychic'),
  PSYCHIC_DEEP = [176, 44, 150],
  // Zen Headbutt. While live, a psychic ball glows in front of the user's head (ahead along its run, else toward the target),
  // growing over 16 frames, with three rings around that line: standing, they close in on it; running (more than 1.5 a frame),
  // they sit in a row ahead. Before the first hit, standing, five cubes spiral in to the ball; running, the user leaves a fading
  // afterimage every frame and four speed lines. Each hit: an impact, a spike burst, and three rings 3 frames apart that widen
  // and travel on past the target.
  ZEN_HEADBUTT = {
    frame(use, kit) {
      const user = use.f,
        step = userStep(use),
        speed = step.length();
      if (!use.live) return;
      const frame = kit.frame,
        radius = user.radius || 12,
        height = kit.H(user),
        running = speed > 1.5,
        dir = running ? step.clone().multiplyScalar(1 / speed) : aim(kit, user, use.t),
        grow = Math.min(1, use.age / 8),
        headPos = kit
          .body(user)
          .add(vec3(0, height * 0.28, 0))
          .addScaledVector(dir, radius * 0.9),
        ringQuat = new THREE.Quaternion().setFromUnitVectors(Z_AXIS, dir),
        charge = Math.min(1, use.age / 16);
      (kit.ball(headPos, radius * (0.35 + 0.3 * charge), PSYCHIC[0], grow, {
        yaw: frame * 0.3,
        pitch: frame * 0.2,
      }),
        kit.ball(headPos, radius * (0.2 + 0.18 * charge), PSYCHIC[2], 0.9 * grow, {
          add: true,
        }),
        kit.glow(headPos, radius * 1.5, PSYCHIC[0], 0.4 * grow));
      for (let i = 0; i < 3; i++) {
        const phase = running ? i / 3 : (frame * 0.05 + i / 3) % 1,
          offset = running ? 3 + i * 6 : 16 * (1 - phase),
          ringRadius = radius * (running ? 1.25 - 0.3 * i : 0.5 + 0.9 * (1 - phase));
        fullCircle(
          kit,
          headPos.clone().addScaledVector(dir, offset),
          ringQuat,
          ringRadius,
          1.9,
          i % 2 ? PSYCHIC[1] : PSYCHIC[2],
          grow * (running ? 1 - i * 0.2 : phase),
          true,
          10,
        );
      }
      if (use.hits.length) return;
      if (!running) {
        for (let i = 0; i < 5; i++) {
          const phase = (frame * 0.06 + i / 5) % 1,
            angle = i * 1.257 + frame * 0.15,
            distance = radius * 2 * (1 - phase);
          kit.box(
            headPos.clone().add(vec3(Math.cos(angle) * distance, Math.sin(angle * 1.4) * distance * 0.5, Math.sin(angle) * distance)),
            2.4 * (0.5 + phase * 0.5),
            i % 2 ? PSYCHIC[1] : PSYCHIC_DEEP,
            0.95,
            {
              yaw: angle,
            },
          );
        }
        return;
      }
      const body = kit.body(user),
        side = perp(dir),
        ghostPos = body.clone(),
        color = frame % 2 ? PSYCHIC[0] : PSYCHIC_DEEP;
      kit.spawn(12, (progress) =>
        kit.box(
          ghostPos,
          [radius * 1.2 * (1 - progress), height * 0.6 * (1 - progress), radius * 1.2 * (1 - progress)],
          color,
          0.5 * (1 - progress),
          {
            yaw: progress * 2,
          },
        ),
      );
      for (let i = 0; i < 4; i++) {
        const sideOffset = kit.srnd(frame, i) * radius * 1.2,
          heightOffset = kit.srnd(frame, i + 9) * height * 0.4,
          length = 14 + 22 * kit.rnd(frame, i + 20),
          start = body
            .clone()
            .addScaledVector(side, sideOffset)
            .add(vec3(0, heightOffset, 0))
            .addScaledVector(dir, -radius);
        kit.bar(start, start.clone().addScaledVector(dir, -length), 1.4, PSYCHIC[1], 0.8, true);
      }
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        point = near(kit, user, target, dir),
        quat = facing(dir);
      (impact(kit, point, PSYCHIC, 1.4 * scale, dir, {
        cols: [PSYCHIC[0], PSYCHIC_DEEP, PSYCHIC[1]],
      }),
        spikeBurst(kit, point, quat, 14 * scale, PSYCHIC, 9, 8, use.seed + hit.n));
      for (let i = 0; i < 3; i++)
        after(kit, i * 3, () =>
          kit.spawn(13, (progress) =>
            fullCircle(
              kit,
              point.clone().addScaledVector(dir, i * 5 + 14 * progress),
              quat,
              (5 + 26 * easeOut(progress)) * scale,
              2.8 * (1 - progress),
              i % 2 ? PSYCHIC[1] : PSYCHIC[2],
              1 - progress,
              true,
              14,
            ),
          ),
        );
    },
  },
  // Brick Break: brick reds and mortar, and the fighting palette (also used by the other fighting moves below).
  BRICK = [
    [196, 88, 62],
    [224, 120, 88],
    [236, 216, 196],
    [128, 52, 40],
  ],
  FIGHTING = paletteOf('fighting'),
  // Brick Break. Until the first hit, a raised hand (a box with a darker wrist below it) bobs in front of the user, facing the
  // target. Each hit: a wall of 6 × 4 bricks stands at the target's near side; a hand chops down through it from above the
  // target's head over 7 frames; from frame 4 the wall splits in two halves that push apart and away and tumble, falling from
  // frame 14 (never below the ground), fading at the end; at frame 5 a burst of brick bits, dust, a spike burst and a shock ring.
  // The 2D glow particles and lights are hidden.
  BRICK_BREAK = {
    hideParticles: (particle) => particle.shape === 'glow',
    hideLights: () => true,
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const user = use.f,
        dir = aim(kit, user, use.t),
        bob = 0.5 + 0.5 * Math.sin(use.age * 0.5),
        handPos = kit.front(user, 1.2).add(vec3(0, kit.H(user) * 0.35 + 4 * bob, 0)),
        quat = facing(dir),
        scale = Math.max(1.3, kit.H(user) / 32);
      (kit.box(handPos, [3 * scale, 10 * scale, 6.4 * scale], FIGHTING[1], 1, {
        q: quat,
      }),
        kit.box(handPos.clone().add(vec3(0, -6.4 * scale, 0)), [3.6 * scale, 4 * scale, 5 * scale], FIGHTING[3], 1, {
          q: quat,
        }),
        kit.glow(handPos, 8, FIGHTING[1], 0.35));
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        // (side is not used.)
        side = perp(dir),
        scale = sizeOf(kit, target),
        point = near(kit, user, target, dir).addScaledVector(dir, -4),
        quat = facing(dir),
        seed = use.seed + hit.n * 131,
        brickWidth = 10 * scale,
        brickHeight = 5.4 * scale,
        rows = 6,
        cols = 4,
        chopFrom = point.clone().add(vec3(0, kit.H(target) * 0.6 + 16, 0)),
        wallQuat = show(dir),
        across = vec3(1, 0, 0).applyQuaternion(wallQuat);
      (kit.spawn(14, (progress, age) => {
        const drop = easeOut(age / 7),
          handPos = chopFrom.clone().lerp(point.clone().add(vec3(0, -rows * brickHeight * 0.5, 0)), drop),
          alpha = age > 9 ? (14 - age) / 5 : 1;
        (kit.bar(chopFrom, handPos, 2.6 * scale, FIGHTING[1], 0.8 * alpha, true, 9 * scale),
          kit.bar(chopFrom, handPos, 2.2 * scale, FIGHTING[0], alpha, false, 12 * scale),
          kit.box(handPos, [4 * scale, 13 * scale, 8 * scale], FIGHTING[1], alpha, {
            q: wallQuat,
          }),
          kit.box(handPos.clone().add(vec3(0, 8 * scale, 0)), [4.6 * scale, 5 * scale, 6 * scale], FIGHTING[3], alpha, {
            q: wallQuat,
          }));
      }),
        kit.spawn(36, (progress, age) => {
          const split = easeOut((age - 4) / 16),
            alpha = progress > 0.72 ? 1 - (progress - 0.72) / 0.28 : 1,
            fallTime = Math.max(0, age - 14);
          // Each brick: its place in the wall, pushed out sideways by its half, up or down at random, away from the user, and
          // falling after frame 14; rand (seeded) varies every brick.
          for (let row = 0; row < rows; row++)
            for (let col = 0; col < cols; col++) {
              const half = col < cols / 2 ? -1 : 1,
                rand = kit.rnd(seed, row * 9 + col),
                acrossOffset = (col - (cols - 1) / 2 + (row % 2 ? 0.2 : -0.2)) * brickWidth,
                rowY = (row - (rows - 1) / 2) * brickHeight,
                brickPos = point
                  .clone()
                  .addScaledVector(across, acrossOffset + half * split * (10 + 16 * rand) * scale)
                  .add(
                    vec3(
                      0,
                      Math.max(-point.y + brickHeight * 0.5, rowY + split * (8 * rand - 2) * scale - fallTime * fallTime * 0.05 * scale),
                      0,
                    ),
                  )
                  .addScaledVector(dir, split * (3 + 9 * rand) * scale - 3);
              (kit.box(
                brickPos,
                [brickWidth * 0.92, brickHeight * 0.86, brickHeight * 1.3],
                (col + row) % 3 ? BRICK[0] : (col + row) % 2 ? BRICK[1] : BRICK[3],
                alpha,
                {
                  q: roll(wallQuat, half * split * 1.2 * rand),
                },
              ),
                (col + row) % 2 &&
                  kit.box(
                    brickPos.clone().add(vec3(0, brickHeight * 0.46, 0)),
                    [brickWidth * 0.92, brickHeight * 0.14, brickHeight * 1.34],
                    BRICK[2],
                    alpha,
                    {
                      q: roll(wallQuat, half * split * 1.2 * rand),
                    },
                  ));
            }
        }),
        after(kit, 5, () => {
          (kit.burst(point, 14, 3.4, [BRICK[0], BRICK[2], BRICK[3], BRICK[1]], 28, {
            size: 3.6,
            up: 0.7,
          }),
            kit.puffs(point, 4, 4.5, [214, 186, 170], 26, 10),
            spikeBurst(kit, point, quat, 13 * scale, [FIGHTING[0], FIGHTING[0], BRICK[1]], 8, 7, seed));
          const ground = point.clone();
          ((ground.y = 0.8), kit.shock(ground, 4, 30 * scale, BRICK[2], 16, 3, false));
        }));
    },
  },
  // Aqua Cutter and Snipe Shot: the water palette and white foam.
  WATER = paletteOf('water'),
  FOAM = [236, 250, 255],
  // Aqua Cutter. Until the first hit, a water blade (a blue and a foam arc) spins in front of the user in the upright plane
  // through the line to the target, with four drops spiralling in. Each hit: a blue slash across the target, a darker smaller one a
  // frame later, and at frame 2 a splash thrown up along the slash, a pop, a flash and a shock ring. Each of the first four hits
  // makes the slashes 12% bigger, and the tilt turns 2.2 rad per hit.
  AQUA_CUTTER = {
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const user = use.f,
        frame = kit.frame,
        dir = aim(kit, user, use.t),
        front = kit.front(user, 1.3),
        grow = Math.min(1, use.age / 10),
        quat = roll(facing(perp(dir)), frame * 0.5);
      (kit.arc(front, quat, 5 + 5 * grow, -1.3, 1.3, 3.4, WATER[0], 1, false, 8),
        kit.arc(front, quat, 6 + 6 * grow, -1.2, 1.2, 1.3, FOAM, 1, true, 8),
        kit.glow(front, 9, WATER[1], 0.35));
      for (let i = 0; i < 4; i++) {
        const phase = (frame * 0.07 + i / 4) % 1,
          angle = i * 1.57 + frame * 0.2;
        kit.box(
          front
            .clone()
            .add(vec3(Math.cos(angle) * 12 * (1 - phase), Math.sin(angle * 1.3) * 7 * (1 - phase), Math.sin(angle) * 12 * (1 - phase))),
          2.2,
          i % 2 ? WATER[1] : FOAM,
          0.95,
          {
            yaw: angle,
          },
        );
      }
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        point = near(kit, user, target, dir),
        quat = facing(dir),
        seed = use.seed + hit.n * 131,
        grow = 1 + 0.12 * Math.min(4, hit.n),
        radius = kit.H(target) * 0.66 * grow,
        slashQuat = roll(quat, 0.5 + hit.n * 2.2 + kit.srnd(seed, 1) * 0.3),
        slashUp = vec3(0, 1, 0).applyQuaternion(slashQuat);
      (sweepSlash(kit, point, slashQuat, radius, WATER[0], FOAM, 10),
        after(kit, 1, () => sweepSlash(kit, point.clone().addScaledVector(dir, -2), slashQuat, radius * 0.72, WATER[3], WATER[1], 9)),
        after(kit, 2, () => {
          (kit.burst(point, 10, 3.2, [WATER[0], WATER[1], FOAM, WATER[3]], 26, {
            size: 3,
            dir: slashUp
              .clone()
              .add(vec3(0, 0.5, 0))
              .normalize(),
            spread: 0.8,
            up: 0.6,
          }),
            kit.pop(point, 5 * scale, WATER[0], 8, false),
            kit.flash(point, 11 * scale, WATER[1], 7, 0.35));
          const ground = point.clone();
          ((ground.y = 0.8), kit.shock(ground, 4, 26 * scale * grow, WATER[1], 15, 3, false));
        }));
    },
  },
  // Rapid Spin: whites and grey-blue, and dust.
  SPIN_WHITE = [
    [226, 232, 244],
    [246, 250, 255],
    [255, 255, 255],
    [150, 170, 210],
  ],
  DUST = [196, 176, 150],
  // Rapid Spin. While live: three tiers of three arcs spin around the user's body (the middle tier wider, brighter and additive,
  // the tiers spinning both ways), six cubes orbit it, a ring lies at its feet, dust kicks out every 3 frames, and speed lines
  // stream behind while it moves (more than 1.5 a frame). Each hit: a spike burst, a pop, a burst thrown back toward the user, a
  // gold star rising and spinning for 18 frames, and a shock ring.
  RAPID_SPIN = {
    frame(use, kit) {
      const user = use.f,
        step = userStep(use),
        speed = step.length();
      if (!use.live) return;
      const frame = kit.frame,
        body = kit.body(user),
        radius = user.radius || 12,
        height = kit.H(user),
        grow = Math.min(1, use.age / 6),
        feet = kit.feet(user).setY(0.8);
      for (let i = 0; i < 3; i++) {
        const tierY = body.y + (i - 1) * height * 0.3,
          tierRadius = radius * (i === 1 ? 1.75 : 1.4),
          spin = frame * 0.85 * (i % 2 ? -1 : 1) + i;
        for (let arcIndex = 0; arcIndex < 3; arcIndex++) {
          const angle = spin + (arcIndex * TAU) / 3;
          kit.arc(
            vec3(body.x, tierY, body.z),
            LAY_FLAT,
            tierRadius,
            angle,
            angle + 1.4,
            3,
            i === 1 ? SPIN_WHITE[1] : SPIN_WHITE[3],
            grow,
            i === 1,
            7,
          );
        }
      }
      for (let i = 0; i < 6; i++) {
        const angle = frame * 0.6 + i * 1.047;
        kit.box(
          vec3(
            body.x + Math.cos(angle) * radius * 2,
            body.y + Math.sin(i * 2 + frame * 0.2) * height * 0.32,
            body.z + Math.sin(angle) * radius * 2,
          ),
          2.6,
          i % 2 ? SPIN_WHITE[0] : SPIN_WHITE[3],
          0.95 * grow,
          {
            yaw: angle,
          },
        );
      }
      if ((kit.ring(feet, radius * 1.7, 2.6, SPIN_WHITE[0], 0.6 * grow, false), frame % 3 === 0)) {
        const angle = kit.rnd(frame, 1) * TAU,
          dustPos = vec3(feet.x + Math.cos(angle) * radius, 2, feet.z + Math.sin(angle) * radius);
        kit.spawn(16, (progress, age) =>
          kit.box(
            dustPos.clone().add(vec3(Math.cos(angle) * age * 0.9, age * 0.4, Math.sin(angle) * age * 0.9)),
            3.4 * (0.6 + progress),
            DUST,
            0.7 * (1 - progress),
            {
              yaw: angle,
            },
          ),
        );
      }
      if (speed > 1.5) {
        const dir = step.clone().multiplyScalar(1 / speed),
          side = perp(dir);
        for (let i = 0; i < 4; i++) {
          const sideOffset = kit.srnd(frame, i) * radius * 1.2,
            heightOffset = kit.srnd(frame, i + 9) * height * 0.4,
            length = 14 + 22 * kit.rnd(frame, i + 20),
            start = body
              .clone()
              .addScaledVector(side, sideOffset)
              .add(vec3(0, heightOffset, 0))
              .addScaledVector(dir, -radius);
          kit.bar(start, start.clone().addScaledVector(dir, -length), 1.4, SPIN_WHITE[1], 0.7, true);
        }
      }
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        point = near(kit, user, target, dir),
        quat = facing(dir),
        starQuat = show(dir),
        seed = use.seed + hit.n * 31;
      (spikeBurst(kit, point, quat, 15 * scale, [SPIN_WHITE[0], [255, 226, 110], SPIN_WHITE[2]], 9, 8, seed),
        kit.pop(point, 5 * scale, SPIN_WHITE[0], 8, false),
        kit.burst(point, 9, 3.2, [SPIN_WHITE[0], SPIN_WHITE[3], DUST], 24, {
          size: 3,
          dir: dir.clone().negate(),
          spread: 1,
        }),
        kit.spawn(18, (progress) => {
          const pos = point.clone().add(vec3(0, 8 + 12 * easeOut(progress), 0));
          kit.voxels(
            'star',
            pos,
            2.2 * scale * (1 - progress * 0.3),
            roll(starQuat, progress * 3),
            [255, 226, 110],
            1 - progress * progress,
            false,
            1.2,
          );
        }));
      const ground = point.clone();
      ((ground.y = 0.8), kit.shock(ground, 4, 28 * scale, SPIN_WHITE[1], 14, 3, false));
    },
  },
  // Play Rough: the pinks of the brawl cloud, and star yellow.
  ROUGH = [
    [255, 130, 196],
    [255, 196, 226],
    [255, 238, 246],
    [244, 206, 222],
  ],
  STAR_YELLOW = [255, 226, 90];
/**
 * A cartoon brawl cloud on the ground at centre: nine pink puffs bobbing at seeded places and heights, swelling by up to 25% with
 * jolt (0–1); five bits fly out from its core by turns (a star, or a spike with a ball on its tip), each in a new direction every 7
 * frames; and a ring on the ground.
 */
function drawBrawlCloud(kit, centre, size, frame, seed, alpha = 1, jolt = 0) {
  const swell = 1 + 0.25 * jolt;
  for (let i = 0; i < 9; i++) {
    const sizeRand = kit.rnd(seed, i),
      distRand = kit.rnd(seed, i + 20),
      angle = i * 0.7 + sizeRand * 2 + Math.sin(frame * 0.3 + i) * 0.4,
      distance = size * (0.2 + 0.7 * distRand) * (0.85 + 0.15 * Math.sin(frame * 0.9 + i * 2.3)) * swell,
      puffY = size * (0.4 + 0.75 * kit.rnd(seed, i + 40)) + Math.sin(frame * 0.7 + i * 1.9) * 3;
    kit.ball(
      vec3(centre.x + Math.cos(angle) * distance, puffY, centre.z + Math.sin(angle) * distance),
      size * (0.44 + 0.26 * sizeRand) * (0.9 + 0.1 * Math.sin(frame * 1.1 + i)) * swell,
      [ROUGH[2], ROUGH[1], ROUGH[3]][i % 3],
      alpha,
      {
        yaw: frame * 0.1 + i,
      },
    );
  }
  const core = vec3(centre.x, size * 0.75, centre.z);
  for (let i = 0; i < 5; i++) {
    const cycle = Math.floor((frame + i * 3) / 7),
      phase = ((frame + i * 3) % 7) / 7,
      yaw = kit.rnd(seed + cycle, i) * TAU,
      pitch = 0.15 + 0.8 * kit.rnd(seed + cycle, i + 5),
      dir = vec3(Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch)),
      pop = Math.sin(phase * Math.PI);
    i % 2
      ? kit.voxels(
          'star',
          core.clone().addScaledVector(dir, size * (1 + 0.9 * phase)),
          size * 0.09,
          show(dir),
          STAR_YELLOW,
          alpha * (1 - phase * 0.5),
          false,
          1.2,
        )
      : (kit.spike(core.clone().addScaledVector(dir, size * 0.6), size * (0.5 + 0.7 * pop), size * 0.34, ROUGH[0], alpha, {
          dir: dir,
        }),
        kit.ball(core.clone().addScaledVector(dir, size * (1.1 + 0.7 * pop)), size * 0.2, ROUGH[2], alpha));
  }
  kit.ring(vec3(centre.x, 0.8, centre.z), size * 1.3, 2.8, ROUGH[1], 0.6 * alpha, false);
}
// Play Rough. Until the first hit, hearts and stars circle the user in a pink glow. If the move ends with the user hidden (it
// dived into the brawl), a brawl cloud sits between the two (30% of the way from the target's feet to the user's) for up to 360
// frames, fading in over 4; once the user shows again it fades over 8 frames. Each hit jolts the cloud (it swells for 6 frames),
// or with no cloud up flashes one at the target for 18 frames; and a spike burst, five stars flying out and a burst on the target.
// data.cloud: the cloud is up; data.jolt: the frame of the last hit.
const PLAY_ROUGH = {
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const user = use.f,
        frame = kit.frame,
        body = kit.body(user),
        radius = user.radius || 12,
        quat = show(aim(kit, user, use.t));
      kit.glow(body, radius * 2, ROUGH[0], 0.3);
      for (let i = 0; i < 4; i++) {
        const angle = frame * 0.2 + i * 1.57;
        kit.voxels(
          i % 2 ? 'star' : 'heart',
          body.clone().add(vec3(Math.cos(angle) * radius * 1.6, Math.sin(angle * 1.3) * 6, Math.sin(angle) * radius * 1.6)),
          1.3,
          quat,
          i % 2 ? STAR_YELLOW : ROUGH[0],
          0.95,
          false,
          1,
        );
      }
    },
    end(use, kit) {
      const user = use.f,
        target = use.t,
        data = use.data;
      if (!user.hidden) return;
      data.cloud = true;
      let shownAt = -1;
      const seed = use.seed;
      kit.spawn(360, (progress, age) => {
        if (!user.hidden && (shownAt < 0 && (shownAt = age), age - shownAt > 8)) {
          data.cloud = false;
          return;
        }
        const alpha = shownAt < 0 ? Math.min(1, age / 4) : 1 - (age - shownAt) / 8,
          centre = kit.feet(target).lerp(kit.feet(user), 0.3),
          size = Math.max(16, kit.H(target) * 0.5 + 6),
          jolt = data.jolt != null ? Math.max(0, 1 - (kit.frame - data.jolt) / 6) : 0;
        drawBrawlCloud(kit, centre, size, kit.frame, seed, alpha, jolt);
      });
    },
    hit(use, kit, hit) {
      const data = use.data,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        body = kit.body(target),
        quat = show(dir),
        seed = use.seed + hit.n * 53;
      if (((data.jolt = kit.frame), !data.cloud)) {
        const feet = kit.feet(target),
          size = Math.max(16, kit.H(target) * 0.5 + 6);
        kit.spawn(18, (progress, age) =>
          drawBrawlCloud(kit, feet, size, kit.frame, seed, progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1, 1 - progress),
        );
      }
      (spikeBurst(
        kit,
        body.clone().add(vec3(0, kit.H(target) * 0.2, 0)),
        facing(dir),
        16 * scale,
        [ROUGH[0], STAR_YELLOW, ROUGH[2]],
        9,
        8,
        seed,
      ),
        kit.spawn(20, (progress, age, spawnSeed) => {
          for (let i = 0; i < 5; i++) {
            const angle = i * 1.257 + kit.rnd(spawnSeed, i) * 2,
              distance = (14 + 26 * easeOut(progress)) * scale;
            kit.voxels(
              'star',
              body.clone().add(vec3(Math.cos(angle) * distance, 8 + Math.sin(angle * 1.7) * 8 + 12 * progress, Math.sin(angle) * distance)),
              1.6 * scale * (1 - progress * 0.4),
              quat,
              i % 2 ? STAR_YELLOW : ROUGH[0],
              1 - progress * progress,
              false,
              1.2,
            );
          }
        }),
        kit.burst(body, 8, 3.2, [ROUGH[0], ROUGH[1], ROUGH[2]], 22, {
          size: 3.2,
        }));
    },
  },
  // Psychic Fangs' pinks.
  FANG_PINK = [
    [255, 120, 206],
    [255, 190, 234],
    [255, 240, 250],
    [150, 40, 130],
  ];
/**
 * Two rings of fangs around centre, turned by spin: the upper ring points down and the lower one up, count teeth each on a circle of
 * radius (the lower ring shifted half a tooth; every fifth tooth half again as long). The tooth tips stop gap from centre (a
 * negative gap makes them overlap), and two flat rings above each ring of teeth make the gums.
 */
function drawJaws(kit, centre, radius, toothSize, gap, alpha, spin = 0, count = 10) {
  for (const jaw of [1, -1]) {
    for (let i = 0; i < count; i++) {
      const angle = spin + ((i + (jaw > 0 ? 0 : 0.5)) * TAU) / count,
        toothScale = i % 5 === 0 ? 1.5 : 1,
        toothX = centre.x + Math.cos(angle) * radius,
        toothZ = centre.z + Math.sin(angle) * radius;
      kit.spike(
        vec3(toothX, centre.y + jaw * (gap + toothSize * toothScale), toothZ),
        toothSize * toothScale,
        toothSize * 0.62,
        i % 2 ? FANG_PINK[0] : FANG_PINK[2],
        alpha,
        {
          dir: vec3(0, -jaw, 0),
          yaw: angle,
        },
      );
    }
    (kit.arc(
      vec3(centre.x, centre.y + jaw * (gap + toothSize * 1.25), centre.z),
      LAY_FLAT,
      radius,
      0,
      TAU,
      toothSize * 0.7,
      FANG_PINK[3],
      alpha,
      false,
      12,
      false,
    ),
      kit.arc(
        vec3(centre.x, centre.y + jaw * (gap + toothSize * 1.7), centre.z),
        LAY_FLAT,
        radius * 0.86,
        0,
        TAU,
        toothSize * 0.5,
        FANG_PINK[0],
        alpha,
        false,
        10,
        false,
      ));
  }
}
// Psychic Fangs. Until the first hit, small jaws chomp in front of the user, growing over 10 frames, with a glow. Each hit: big
// jaws around the target's body snap shut over 6 frames, open a little and bite again by frame 16, then hold until they fade
// (34 frames in all); at frame 5 an impact with two flat rings widening 4 frames apart, and at frame 16 two more rings and a burst.
// The 2D glow particles and lights are hidden.
const PSYCHIC_FANGS = {
    hideLights: () => true,
    hideParticles: (particle) => particle.shape === 'glow',
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const user = use.f,
        dir = aim(kit, user, use.t),
        radius = user.radius || 12,
        height = kit.H(user),
        jawPos = kit.body(user).addScaledVector(dir, radius * 1.3),
        grow = Math.min(1, use.age / 10),
        chomp = 0.55 + 0.45 * Math.abs(Math.sin(use.age * 0.3));
      (drawJaws(
        kit,
        jawPos,
        radius * 0.9 * grow + 2,
        Math.max(4, height * 0.16) * grow,
        height * 0.26 * chomp * grow,
        0.95,
        kit.frame * 0.03,
        8,
      ),
        kit.glow(jawPos, radius * 1.6, FANG_PINK[0], 0.3));
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        body = kit.body(target),
        jawRadius = (target.radius || 12) * 1.35 + 5,
        height = kit.H(target),
        toothSize = Math.max(9, height * 0.34),
        seed = use.seed + hit.n * 131,
        spin = kit.rnd(seed, 1) * 3;
      (kit.spawn(34, (progress, age) => {
        // bite 0–1: shut over 6 frames, opened up to 45% between frames 6 and 16, then shut. Shut, the teeth overlap by 0.3 of a tooth.
        const bite = age < 6 ? easeOut(age / 6) : age < 16 ? 1 - 0.45 * Math.sin(((age - 6) / 10) * Math.PI) : 1,
          alpha = progress > 0.78 ? 1 - (progress - 0.78) / 0.22 : 1;
        drawJaws(kit, body, jawRadius, toothSize, height * 0.66 * (1 - bite) - toothSize * 0.3 * bite, alpha, spin, 10);
      }),
        after(kit, 16, () => {
          for (let i = 0; i < 2; i++)
            after(kit, i * 4, () =>
              kit.spawn(12, (progress) =>
                kit.arc(
                  body,
                  LAY_FLAT,
                  jawRadius * (1 + 1.6 * easeOut(progress)),
                  0,
                  TAU,
                  3.4 * (1 - progress),
                  FANG_PINK[i ? 3 : 0],
                  1 - progress,
                  false,
                  14,
                  false,
                ),
              ),
            );
          kit.burst(body, 10, 3.4, [FANG_PINK[0], FANG_PINK[2], FANG_PINK[3]], 26, {
            size: 3.4,
          });
        }),
        after(kit, 5, () => {
          impact(kit, body, FANG_PINK, 1.3 * scale, dir, {
            cols: [FANG_PINK[0], FANG_PINK[1], FANG_PINK[3]],
          });
          for (let i = 0; i < 2; i++)
            after(kit, i * 4, () =>
              kit.spawn(12, (progress) =>
                kit.arc(
                  body,
                  LAY_FLAT,
                  jawRadius * (1 + 1.6 * easeOut(progress)),
                  0,
                  TAU,
                  3 * (1 - progress),
                  FANG_PINK[i ? 2 : 1],
                  1 - progress,
                  true,
                  14,
                  false,
                ),
              ),
            );
        }));
    },
  },
  // Toxic: the poison palette, and a deep purple that is not used.
  POISON = paletteOf('poison'),
  POISON_DEEP = [70, 20, 90];
/** A blob of sludge: a dark ball that squashes and stretches, a main-coloured ball on top and a light highlight. */
function drawSludge(kit, pos, size, frame, phase, alpha = 1) {
  const wobble = Math.sin(frame * 0.5 + phase * 2) * 0.16;
  (kit.ball(pos, [size * (1 + wobble), size * (1 - wobble), size * (1 + wobble)], POISON[3], alpha, {
    yaw: frame * 0.12 + phase,
  }),
    kit.ball(
      pos.clone().add(vec3(0, size * 0.25, 0)),
      [size * 0.8 * (1 + wobble), size * 0.72 * (1 - wobble), size * 0.8],
      POISON[0],
      alpha,
      {
        yaw: -frame * 0.1,
      },
    ),
    kit.ball(pos.clone().add(vec3(size * 0.3, size * 0.55, 0)), size * 0.26, POISON[1], alpha));
}
/**
 * A poison puddle on the ground at centre for life frames: seven flat blobs (a big one in the middle) spread out over the first
 * quarter and fade over the last 30%, and five bubbles rise from it.
 */
function toxicPuddle(kit, centre, radius, seed, life = 64) {
  kit.spawn(life, (progress, age) => {
    const spread = easeOut(progress * 4),
      alpha = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1;
    for (let i = 0; i < 7; i++) {
      const angle = i * 0.9 + kit.rnd(seed, i) * 0.6,
        distance = i ? radius * (0.6 + 0.8 * kit.rnd(seed, i + 10)) * spread : 0,
        puddleSize = (i ? 5 + 5 * kit.rnd(seed, i + 20) : 11) * spread;
      kit.ball(
        vec3(centre.x + Math.cos(angle) * distance, 0.7, centre.z + Math.sin(angle) * distance),
        [puddleSize, 1.4, puddleSize],
        i % 2 ? POISON[0] : POISON[3],
        alpha,
        {
          yaw: angle,
        },
      );
    }
    for (let i = 0; i < 5; i++) {
      const phase = (age * 0.04 + i * 0.2) % 1,
        angle = i * 1.9 + kit.rnd(seed, i + 40) * 3;
      kit.ball(
        vec3(centre.x + Math.cos(angle) * radius * 0.7, 1 + phase * 16, centre.z + Math.sin(angle) * radius * 0.7),
        2.6 * (1 - phase * 0.6),
        POISON[1],
        alpha * (1 - phase),
      );
    }
  });
}
// Toxic: a sludge blob grows at the user's head; three blobs circle the travelling 2D visuals, dropping a falling drop every other
// frame; on landing, a pop, a burst and a puddle on the target (or on the ground where it landed, when that is more than 2.5 radii
// + 20 from the target), and 6 frames later, if the target now has a new status, a poison skull rises over its head for 34 frames.
const TOXIC = followVisuals({
    wind(use, kit) {
      const pos = kit.head(use.f).addScaledVector(kit.fwd(use.f), 4),
        grow = Math.min(1, use.age / 12);
      (drawSludge(kit, pos, 3 + 4 * grow, kit.frame, 0), kit.glow(pos, 9, POISON[0], 0.3));
    },
    fly(use, kit, pos, width) {
      const frame = kit.frame;
      for (let i = 0; i < 3; i++) {
        const angle = frame * 0.2 + i * 2.09,
          orbit = Math.max(6, Math.min(11, width * 0.3));
        drawSludge(
          kit,
          pos.clone().add(vec3(Math.cos(angle) * orbit, Math.sin(angle * 1.3) * orbit * 0.5, Math.sin(angle) * orbit)),
          i ? 5 : 6.6,
          frame,
          i,
        );
      }
      if (frame % 2 === 0) {
        const dropPos = pos.clone();
        kit.spawn(16, (progress, age) =>
          kit.ball(
            dropPos.clone().add(vec3(0, -age * age * 0.07, 0)),
            3.6 * (1 - progress * 0.7),
            frame % 4 ? POISON[0] : POISON[3],
            1 - progress * progress,
          ),
        );
      }
    },
    land(use, kit, pos) {
      const target = use.t,
        statusBefore = use.data.s0,
        onTarget = Math.hypot(pos.x - target.x, pos.z - target.y) < (target.radius || 12) * 2.5 + 20,
        puddlePos = onTarget ? kit.feet(target) : vec3(pos.x, 0, pos.z),
        burstPos = onTarget ? kit.body(target) : pos.clone(),
        quat = show(aim(kit, use.f, target));
      (kit.pop(burstPos, 7, POISON[0], 10, false),
        kit.burst(burstPos, 16, 3.4, [POISON[0], POISON[3], POISON[1], POISON[0]], 32, {
          size: 4,
          up: 0.8,
          grav: 0.2,
        }),
        toxicPuddle(kit, puddlePos, (target.radius || 12) * 1.2, use.seed),
        after(kit, 6, () => {
          !target.status ||
            target.status === statusBefore ||
            kit.spawn(34, (progress) => {
              const skullPos = kit.body(target).add(vec3(0, kit.H(target) * 0.6 + 6 + 12 * easeOut(progress), 0)),
                alpha = progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1,
                cell = 2.4 * (0.5 + 0.5 * easeOut(progress * 3));
              (kit.voxels('skull', skullPos, cell, quat, POISON[1], alpha, false, 1.4),
                kit.voxels('skull', skullPos, cell * 0.6, quat, POISON[2], alpha * 0.6, true, 2.2));
            });
        }));
    },
  }),
  // King's Shield: steel, gold, the crown's red jewel, and pixel shapes of the shield, the sword on it and the crown.
  SHIELD_STEEL = [
    [176, 190, 214],
    [222, 230, 244],
    [255, 255, 255],
    [96, 108, 140],
  ],
  ROYAL_GOLD = [255, 200, 60],
  JEWEL_RED = [230, 60, 80],
  SHIELD_SHAPE = [
    '#########',
    '#########',
    '#########',
    '#########',
    '#########',
    '#########',
    '.#######.',
    '.#######.',
    '..#####..',
    '...###...',
    '....#....',
  ],
  SWORD_SHAPE = [
    '.........',
    '....#....',
    '....#....',
    '..#####..',
    '....#....',
    '....#....',
    '....#....',
    '....#....',
    '.........',
    '.........',
    '.........',
  ],
  CROWN_SHAPE = ['#.#.#', '#####', '#####'],
  // King's Shield. While the move is live and over 8 frames after it ends: a big steel pixel shield with a gold sword on it stands
  // in front of the user toward the target (growing over 5 frames), a gold crown with a red jewel floats over its head, six steel
  // plates circle it, and a gold ring lies at its feet. It has no hit effect.
  KINGS_SHIELD = {
    frame(use, kit) {
      const user = use.f,
        frame = kit.frame,
        fade = endProgress(use, kit, 8);
      if (fade >= 1) return;
      const dir = aim(kit, user, use.t),
        body = kit.body(user),
        height = kit.H(user),
        radius = (user.radius || 12) * 1.5 + 6,
        alpha = 1 - fade,
        grow = easeOut(use.age / 5),
        shieldQuat = show(dir.clone().negate()).multiply(new THREE.Quaternion().setFromAxisAngle(Y_AXIS, Math.PI)),
        cell = Math.max(2.4, height * 0.095) * grow,
        shieldPos = body
          .clone()
          .addScaledVector(dir, radius)
          .add(vec3(0, height * 0.06, 0));
      (kit.voxels(
        SHIELD_SHAPE,
        shieldPos.clone().addScaledVector(dir, -cell * 0.6),
        cell * 1.14,
        shieldQuat,
        SHIELD_STEEL[3],
        alpha,
        false,
        0.8,
      ),
        kit.voxels(SHIELD_SHAPE, shieldPos, cell, shieldQuat, SHIELD_STEEL[1], alpha, false, 1),
        kit.voxels(SWORD_SHAPE, shieldPos.clone().addScaledVector(dir, cell * 0.5), cell, shieldQuat, ROYAL_GOLD, alpha, false, 1.6),
        kit.glow(shieldPos, cell * 7, SHIELD_STEEL[0], 0.25 * alpha));
      const crownPos = kit.feet(user).add(vec3(0, height + 7 + Math.sin(frame * 0.15) * 1.5, 0)),
        crownQuat = show(dir);
      (kit.voxels(CROWN_SHAPE, crownPos, Math.max(1.8, height * 0.06) * grow, crownQuat, ROYAL_GOLD, alpha, false, 1.6),
        kit.box(crownPos, Math.max(1.8, height * 0.06) * 0.9, JEWEL_RED, alpha, {
          q: crownQuat,
        }));
      for (let i = 0; i < 6; i++) {
        const angle = i * 1.047 + frame * 0.05;
        kit.box(
          vec3(
            body.x + Math.cos(angle) * radius * 1.15,
            body.y + Math.sin(frame * 0.08 + i) * height * 0.3,
            body.z + Math.sin(angle) * radius * 1.15,
          ),
          [4.4, 5.6, 1.2],
          i % 2 ? SHIELD_STEEL[0] : SHIELD_STEEL[1],
          0.95 * alpha,
          {
            yaw: -angle + 1.57,
          },
        );
      }
      kit.ring(kit.feet(user).setY(0.8), radius * 1.15, 2.8, ROYAL_GOLD, 0.8 * alpha, false);
    },
  },
  // Dynamic Punch: explosion orange and smoke grey.
  BLAST = [
    [255, 120, 30],
    [255, 196, 60],
    [255, 244, 190],
    [120, 40, 20],
  ],
  SMOKE_GREY = [70, 60, 60],
  // Dynamic Punch. Until the first hit, a pixel fist beside the user is drawn back as it charges (16 frames) and shakes, with an
  // orange glow and embers spiralling in. Each hit: the fist flies in from 40 × scale back over 5 frames with a streak, fading
  // after frame 6; at frame 4 an explosion (two pops, a flash, a spike burst, a burst with smoke, smoke puffs, two shock rings 4
  // frames apart), and stars circle over the target's head inside a gold ring for 48 frames.
  DYNAMIC_PUNCH = {
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const user = use.f,
        dir = aim(kit, user, use.t),
        side = perp(dir),
        radius = user.radius || 12,
        height = kit.H(user),
        grow = Math.min(1, use.age / 16),
        scale = Math.max(0.8, Math.min(1.5, height / 40)),
        frame = kit.frame,
        fistPos = kit
          .front(user, 0.6)
          .addScaledVector(side, radius * 1.1)
          .addScaledVector(dir, -6 * grow + Math.sin(use.age * 0.9) * 1.5 * grow);
      (drawFist(kit, fistPos, (1.8 + 1.4 * grow) * scale, facing(dir), dir, FIGHTING, 1),
        kit.glow(fistPos, (8 + 8 * grow) * scale, BLAST[0], 0.4));
      for (let i = 0; i < 5; i++) {
        const phase = (frame * 0.07 + i / 5) % 1,
          angle = i * 1.257 + frame * 0.2,
          distance = 18 * (1 - phase);
        kit.box(
          fistPos.clone().add(vec3(Math.cos(angle) * distance, Math.sin(angle * 1.3) * distance * 0.6, Math.sin(angle) * distance)),
          2.2,
          i % 2 ? BLAST[0] : BLAST[1],
          0.95,
          {
            yaw: angle,
          },
        );
      }
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        point = near(kit, user, target, dir),
        quat = facing(dir),
        seed = use.seed + hit.n * 131,
        start = point
          .clone()
          .addScaledVector(dir, -40 * scale)
          .add(vec3(0, 4, 0)),
        feet = kit.feet(target).setY(0.8),
        cell = 4.6 * scale;
      (kit.spawn(11, (progress, age) => {
        const travel = Math.min(1, age / 5),
          pos = start.clone().lerp(point, easeOut(travel)),
          alpha = age > 6 ? 1 - (age - 6) / 5 : 1;
        (drawFist(kit, pos, cell, quat, dir, FIGHTING, alpha), kit.bar(start, pos, cell * 1.3, BLAST[1], 0.3 * (1 - travel), true));
      }),
        after(kit, 4, () => {
          (kit.pop(point, 13 * scale, BLAST[0], 13, false),
            kit.pop(point, 10 * scale, BLAST[1], 8, false),
            kit.flash(point, 22 * scale, BLAST[0], 10, 0.5),
            spikeBurst(kit, point, quat, 22 * scale, BLAST, 10, 9, seed),
            kit.burst(point, 20, 4.4, [BLAST[0], BLAST[1], BLAST[3], SMOKE_GREY], 34, {
              size: 4.2,
              up: 0.6,
            }),
            kit.puffs(point, 8, 7, SMOKE_GREY, 40, 16, 0.5));
          for (let i = 0; i < 2; i++) after(kit, i * 4, () => kit.shock(feet, 8, 52 * scale, BLAST[i], 20, 4.5));
          const starQuat = show(dir);
          kit.spawn(48, (progress, age) => {
            const haloPos = kit.body(target).add(vec3(0, kit.H(target) * 0.55 + 6, 0)),
              alpha = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : Math.min(1, age / 4),
              haloRadius = (target.radius || 12) * 0.9 + 4;
            for (let i = 0; i < 4; i++) {
              const angle = age * 0.25 + i * 1.57;
              kit.voxels(
                'star',
                haloPos.clone().add(vec3(Math.cos(angle) * haloRadius, Math.sin(angle * 2) * 2, Math.sin(angle) * haloRadius * 0.6)),
                1.5 * scale,
                starQuat,
                i % 2 ? [255, 226, 90] : [255, 250, 200],
                alpha,
                false,
                1.2,
              );
            }
            kit.arc(haloPos, LAY_FLAT, haloRadius, 0, TAU, 1.2, [255, 226, 90], 0.5 * alpha, true, 12, false);
          });
        }));
    },
  },
  // Rock Slide: the rock palette.
  ROCK = [
    [150, 128, 96],
    [196, 176, 140],
    [240, 230, 208],
    [92, 76, 54],
  ];
/** A rock: a ball (its colour picked by variant) with three boxes stuck on it, all turned by spin. */
function drawRock(kit, pos, size, spin, alpha = 1, variant = 0) {
  const color = [ROCK[0], [118, 108, 98], ROCK[3], [168, 140, 100]][variant % 4];
  (kit.ball(pos, size, color, alpha, {
    yaw: spin,
    pitch: spin * 0.7,
  }),
    kit.box(pos.clone().add(vec3(size * 0.45, size * 0.35, 0)), size * 0.85, ROCK[3], alpha, {
      yaw: spin,
      pitch: spin * 0.5,
    }),
    kit.box(pos.clone().add(vec3(-size * 0.4, -size * 0.3, size * 0.4)), size * 0.75, ROCK[1], alpha, {
      yaw: -spin,
      pitch: 0.4,
    }),
    kit.box(pos.clone().add(vec3(0, size * 0.2, -size * 0.5)), size * 0.65, ROCK[2], alpha, {
      yaw: spin * 0.6,
      roll: 0.5,
    }));
}
// Rock Slide (track is on). Each frame the move's 2D blobs become rocks: a blob up to 36 px is one rock, a bigger one (up to 240)
// holds 3–8 rocks turning inside it, 12 rocks at most; a rock sheds a fading cube every 4th frame. While there are none, before the
// first hit, a ring pulses at the user's feet and seven stones hop around them. Each hit: if no rock was ever drawn, one arcs from
// above the user's head to the target over 5 frames first; then a pop, a burst, dust, a shock ring and a flash on the target, and
// five boulders drop around its feet over 6 frames and stay until they fade (46 frames). data.rocks counts the frames with rocks.
const ROCK_SLIDE = {
    track: true,
    frame(use, kit) {
      const data = use.data,
        frame = kit.frame,
        user = use.f;
      let count = 0;
      for (const blob of use.blobs) {
        const longSide = Math.max(blob.w, blob.h),
          shortSide = Math.min(blob.w, blob.h);
        if (longSide < 7 || longSide > 240 || count >= 12) continue;
        if (longSide <= 36) {
          count++;
          const pos = kit.lift(blob.cx, blob.cy);
          ((pos.z += kit.srnd(use.seed, count) * 8),
            drawRock(kit, pos, Math.max(5, Math.min(12, longSide * 0.45)), frame * 0.3 + count * 1.7, 1, count));
          continue;
        }
        const pieces = Math.max(3, Math.min(8, Math.round((blob.w * blob.h) / 700)));
        for (let i = 0; i < pieces && count < 12; i++, count++) {
          const angleRand = kit.rnd(use.seed, i * 3),
            distRand = kit.rnd(use.seed, i * 3 + 1),
            angle = angleRand * TAU + frame * 0.12 * (i % 2 ? 1 : -1),
            distance = Math.sqrt(distRand) * 0.36,
            pos = kit.lift(blob.cx + Math.cos(angle) * blob.w * distance, blob.cy + Math.sin(angle) * blob.h * distance);
          if (
            ((pos.z += kit.srnd(use.seed, i + 50) * 12),
            drawRock(
              kit,
              pos,
              Math.max(6, Math.min(13, shortSide * 0.2)) * (0.8 + 0.5 * kit.rnd(use.seed, i * 3 + 2)),
              frame * 0.35 + i * 1.7,
              1,
              i,
            ),
            (frame + i) % 4 === 0)
          ) {
            const dustPos = pos.clone();
            kit.spawn(12, (progress) =>
              kit.box(dustPos, 3.4 * (1 - progress), ROCK[i % 2 ? 0 : 3], 0.8 * (1 - progress), {
                yaw: progress * 3 + i,
              }),
            );
          }
        }
      }
      if ((count && (data.rocks = (data.rocks || 0) + 1), !count && use.live && !use.hits.length)) {
        const feet = kit.feet(user),
          grow = Math.min(1, use.age / 16),
          radius = (user.radius || 12) * 1.5 + 4,
          phase = (use.age * 0.07) % 1;
        kit.ring(feet.clone().setY(0.8), radius * (0.5 + phase), 3, ROCK[1], 0.7 * (1 - phase), false);
        for (let i = 0; i < 7; i++) {
          const angle = i * 0.9 + kit.rnd(use.seed, i),
            distance = radius * (0.6 + 0.6 * kit.rnd(use.seed, i + 20)),
            hop = Math.abs(Math.sin(use.age * 0.5 + i * 1.9)) * 7 * grow;
          kit.box(
            vec3(feet.x + Math.cos(angle) * distance, 1.6 + hop, feet.z + Math.sin(angle) * distance),
            3 + 2.6 * kit.rnd(use.seed, i + 40),
            ROCK[i % 2 ? 0 : 3],
            1,
            {
              yaw: angle + use.age * 0.1,
            },
          );
        }
      }
    },
    hit(use, kit, hit) {
      const data = use.data,
        user = use.f,
        target = hit.t,
        // (dir is not used.)
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        body = kit.body(target),
        feet = kit.feet(target),
        seed = use.seed + hit.n * 53,
        radius = target.radius || 12;
      if (!data.rocks) {
        const dropFrom = kit.body(user).add(vec3(0, kit.H(user) * 0.6 + 20, 0));
        kit.spawn(5, (progress, age) => {
          const pos = dropFrom.clone().lerp(body, progress);
          ((pos.y += Math.sin(progress * Math.PI) * 14), drawRock(kit, pos, 9 * scale, age * 0.5));
        });
      }
      after(kit, data.rocks ? 0 : 5, () => {
        (kit.pop(body, 8 * scale, ROCK[0], 9, false),
          kit.burst(body, 16, 3.8, [ROCK[0], ROCK[3], ROCK[1], ROCK[0]], 32, {
            size: 4.6,
            up: 0.8,
            grav: 0.22,
          }),
          kit.puffs(body, 6, 5.5, [170, 150, 120], 34, 12),
          kit.shock(feet.clone().setY(0.8), 6, 40 * scale, ROCK[1], 18, 4, false),
          kit.flash(body, 12 * scale, ROCK[2], 7, 0.35),
          kit.spawn(46, (progress, age) => {
            const settle = Math.min(1, age / 6),
              alpha = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1;
            for (let i = 0; i < 5; i++) {
              const angle = i * 1.257 + kit.rnd(seed, i) * 1.2,
                distance = radius * (1.1 + 0.6 * kit.rnd(seed, i + 9)),
                size = (5 + 5 * kit.rnd(seed, i + 20)) * scale;
              kit.box(
                vec3(feet.x + Math.cos(angle) * distance, size * 0.4 + (1 - settle) * 20, feet.z + Math.sin(angle) * distance),
                size,
                i % 2 ? ROCK[0] : ROCK[3],
                alpha,
                {
                  yaw: angle,
                  pitch: i,
                  roll: i * 2,
                },
              );
            }
          }));
      });
    },
  },
  // Body Press and Hammer Arm: earth browns (slabs and dust).
  EARTH = [
    [150, 118, 82],
    [190, 160, 116],
    [226, 206, 170],
    [92, 68, 44],
  ];
/**
 * Breaks the ground around centre for life frames: eight slabs of palette (main and dark by turns) lean out of it, rising over 5
 * frames and sinking (eased) over the last 30%, and seven dark cracks run out over the first quarter, fading over the last 25%.
 */
function shatterGround(kit, centre, radius, scale, seed, palette, life = 50) {
  kit.spawn(life, (progress, age) => {
    const rise = easeOut(age / 5) * (progress > 0.7 ? 1 - ease((progress - 0.7) / 0.3) : 1),
      crackFade = progress > 0.75 ? 1 - (progress - 0.75) / 0.25 : 1;
    for (let i = 0; i < 8; i++) {
      const heightRand = kit.rnd(seed, i),
        sizeRand = kit.rnd(seed, i + 10),
        angle = i * 0.785 + heightRand * 0.5,
        distance = radius * (1.2 + 0.5 * sizeRand),
        slabHeight = (8 + 12 * heightRand) * scale * rise,
        slabWidth = 6 + 6 * sizeRand,
        tilt = vec3(Math.cos(angle) * 0.7, 1, Math.sin(angle) * 0.7).normalize();
      kit.box(
        vec3(centre.x + Math.cos(angle) * distance, slabHeight * 0.5 - 0.5, centre.z + Math.sin(angle) * distance),
        [slabWidth, slabHeight, slabWidth * 0.7],
        palette[i % 2 ? 0 : 3],
        1,
        {
          dir: tilt,
          yaw: angle,
        },
      );
    }
    for (let i = 0; i < 7; i++) {
      const angle = i * 0.9 + kit.rnd(seed, i + 20),
        length = radius * (1.6 + 1.8 * kit.rnd(seed, i + 25)) * easeOut(progress * 4);
      groundCrack(
        kit,
        vec3(centre.x + Math.cos(angle) * radius * 0.5, 0, centre.z + Math.sin(angle) * radius * 0.5),
        vec3(centre.x + Math.cos(angle) * (radius * 0.5 + length), 0, centre.z + Math.sin(angle) * (radius * 0.5 + length)),
        seed + i * 7,
        1,
        3.4,
        [50, 36, 26],
        null,
        crackFade,
        4,
        3,
      );
    }
  });
}
// Body Press. Before the first hit: once the user is more than 6 above the ground (data.air), a shadow grows and two rings close in
// under it as it comes down, and speed lines rise from its body; before it has jumped, a ring closes in at its feet and four cubes circle
// it. Each hit: shatterGround under the target, three shock rings 4 frames apart, dust, a burst, a flat flash sweeping down the
// target over 8 frames, and an impact without its ring.
const BODY_PRESS = {
    frame(use, kit) {
      const user = use.f,
        data = use.data,
        airHeight = Math.max(0, user.z || 0);
      if (!use.live || use.hits.length) return;
      const frame = kit.frame,
        radius = user.radius || 12,
        height = kit.H(user),
        body = kit.body(user),
        ground = vec3(user.x, 0.8, user.y);
      if (airHeight > 6) {
        data.air = true;
        const nearGround = clamp01(1 - airHeight / 120);
        (kit.ball(vec3(user.x, 0.9, user.y), [radius * (0.8 + 0.8 * nearGround), 1, radius * (0.8 + 0.8 * nearGround)], [34, 26, 24], 0.55),
          kit.ring(ground, radius * (2.6 - 1.2 * nearGround), 3, FIGHTING[0], 0.85, false),
          kit.ring(ground, radius * (1.3 - 0.5 * nearGround), 2, FIGHTING[1], 0.7));
        for (let i = 0; i < 7; i++) {
          const angle = i * 0.9 + frame * 0.1,
            distance = radius * (0.5 + 0.7 * kit.rnd(frame, i)),
            length = 12 + 18 * kit.rnd(frame, i + 9),
            start = vec3(body.x + Math.cos(angle) * distance, body.y + height * 0.3, body.z + Math.sin(angle) * distance);
          kit.bar(start, start.clone().add(vec3(0, length, 0)), 1.8, i % 2 ? FIGHTING[1] : FIGHTING[2], 0.75, true);
        }
      } else if (!data.air) {
        const phase = (use.age * 0.08) % 1;
        kit.ring(ground, radius * (2.4 - 1.4 * phase), 2.8, FIGHTING[0], 0.8 * phase, false);
        for (let i = 0; i < 4; i++) {
          const angle = i * 1.57 + frame * 0.2;
          kit.box(
            vec3(
              body.x + Math.cos(angle) * radius * 1.4,
              body.y + Math.sin(frame * 0.3 + i) * height * 0.3,
              body.z + Math.sin(angle) * radius * 1.4,
            ),
            2.6,
            FIGHTING[i % 2],
            0.95,
            {
              yaw: angle,
            },
          );
        }
      }
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        feet = kit.feet(target).setY(0),
        body = kit.body(target),
        seed = use.seed + hit.n * 53,
        radius = target.radius || 12;
      shatterGround(kit, feet, radius, scale, seed, EARTH);
      for (let i = 0; i < 3; i++)
        after(kit, i * 4, () => kit.shock(feet.clone().setY(0.8), 8, (44 + i * 14) * scale, i % 2 ? FIGHTING[1] : EARTH[1], 20, 5, false));
      (kit.puffs(feet.clone().setY(3), 9, 6, EARTH[1], 36, 22),
        kit.burst(feet.clone().setY(3), 16, 4, [EARTH[0], EARTH[3], EARTH[1]], 34, {
          size: 4,
          up: 1.2,
        }),
        kit.spawn(8, (progress) =>
          kit.box(
            vec3(body.x, body.y + kit.H(target) * 0.5 * (1 - progress), body.z),
            [radius * 2.6, 3, radius * 2.6],
            FIGHTING[1],
            0.8 * (1 - progress),
            {
              add: true,
            },
          ),
        ),
        impact(kit, body, FIGHTING, 1.2 * scale, dir, {
          ring: false,
        }));
    },
  },
  // Wood Hammer: wood browns and leaf greens.
  WOOD = [
    [150, 104, 56],
    [188, 140, 84],
    [226, 196, 140],
    [96, 62, 30],
  ],
  LEAF = [110, 190, 70],
  LEAF_LIGHT = [170, 230, 100];
/**
 * A wooden hammer from grip to head: a dark handle, a head block whose long side lies square to both the handle and side, a dark
 * band round its middle, light rims at both ends and a leaf on top.
 */
function drawHammer(kit, grip, head, side, scale, alpha = 1) {
  const shaft = head.clone().sub(grip).normalize(),
    sideDir = side.clone().normalize(),
    headAxis = vec3().crossVectors(shaft, sideDir).normalize(),
    quat = basisQuat(headAxis, shaft, vec3().crossVectors(headAxis, shaft));
  (kit.bar(grip, head, 3.4 * scale, WOOD[3], alpha, false),
    kit.box(head, [23 * scale, 13 * scale, 13 * scale], WOOD[0], alpha, {
      q: quat,
    }),
    kit.box(head, [7 * scale, 13.8 * scale, 13.8 * scale], WOOD[3], alpha, {
      q: quat,
    }));
  for (const sign of [-1, 1])
    kit.box(head.clone().addScaledVector(headAxis, sign * 12 * scale), [2.6 * scale, 14.6 * scale, 14.6 * scale], WOOD[2], alpha, {
      q: quat,
    });
  kit.box(
    head
      .clone()
      .addScaledVector(shaft, 8 * scale)
      .addScaledVector(headAxis, 3 * scale),
    [8 * scale, 1.6 * scale, 4.4 * scale],
    LEAF,
    alpha,
    {
      q: quat,
    },
  );
}
// Wood Hammer. Until the first hit, the user holds the hammer up in front of it, swaying, growing over 8 frames. Each hit: the
// hammer swings down over 5 frames from up and back onto the top of the target's head, with a swoosh arc, fading after frame 9;
// at frame 5 bursts of wood and leaves, a pop, a spike burst, a flash, two shock rings 4 frames apart, dust, and splinters thrown
// out for 18 frames.
const WOOD_HAMMER = {
  frame(use, kit) {
    if (!use.live || use.hits.length) return;
    const user = use.f,
      dir = aim(kit, user, use.t),
      side = perp(dir),
      height = kit.H(user),
      scale = Math.max(0.7, Math.min(1.3, height / 44)) * easeOut(use.age / 8),
      sway = Math.sin(use.age * 0.3) * 0.15,
      grip = kit
        .body(user)
        .add(vec3(0, height * 0.35, 0))
        .addScaledVector(dir, (user.radius || 12) * 0.6),
      head = grip.clone().add(
        vec3(0, 1, 0)
          .addScaledVector(dir, -0.45 + sway)
          .normalize()
          .multiplyScalar(30 * scale),
      );
    (drawHammer(kit, grip, head, side, scale * 0.85), kit.glow(head, 14 * scale, LEAF, 0.25));
  },
  hit(use, kit, hit) {
    const user = use.f,
      target = hit.t,
      dir = aim(kit, user, target),
      side = perp(dir),
      scale = sizeOf(kit, target),
      feet = kit.feet(target),
      height = kit.H(target),
      strikePoint = feet.clone().add(vec3(0, height * 0.92 + 5 * scale, 0)),
      length = 38 * scale,
      grip = strikePoint.clone().addScaledVector(dir, -length),
      seed = use.seed + hit.n * 131,
      body = kit.body(target);
    (kit.spawn(15, (progress, age) => {
      const swing = Math.min(1, age / 5),
        angle = -0.7 + (Math.PI / 2 + 0.7) * swing * swing,
        alpha = age > 9 ? 1 - (age - 9) / 6 : 1,
        head = grip
          .clone()
          .addScaledVector(dir, Math.sin(angle) * length)
          .add(vec3(0, Math.cos(angle) * length, 0));
      (drawHammer(kit, grip, head, side, scale, alpha),
        swing < 1 &&
          kit.arc(
            grip,
            basisQuat(dir, Y_AXIS, vec3().crossVectors(dir, Y_AXIS)),
            length,
            Math.PI / 2 - angle,
            Math.PI / 2 - angle + 0.9,
            5 * scale,
            WOOD[2],
            0.5,
            true,
            6,
          ));
    }),
      after(kit, 5, () => {
        (kit.burst(strikePoint, 16, 4, [WOOD[0], WOOD[1], WOOD[3], WOOD[2]], 32, {
          size: 3.8,
          up: 0.9,
        }),
          kit.burst(strikePoint, 10, 3, [LEAF, LEAF_LIGHT], 36, {
            size: 3,
            up: 0.8,
            grav: 0.05,
          }),
          kit.pop(strikePoint, 8 * scale, WOOD[1], 9, false),
          spikeBurst(kit, strikePoint, facing(dir), 16 * scale, [WOOD[1], WOOD[2], LEAF_LIGHT], 9, 8, seed),
          kit.flash(body, 14 * scale, LEAF_LIGHT, 8, 0.35));
        for (let i = 0; i < 2; i++)
          after(kit, i * 4, () => kit.shock(feet.clone().setY(0.8), 8, (40 + i * 14) * scale, i ? LEAF_LIGHT : WOOD[2], 20, 4.5, false));
        (kit.puffs(feet.clone().setY(3), 6, 5, [190, 170, 130], 32, 16),
          kit.spawn(18, (progress, age) => {
            for (let i = 0; i < 6; i++) {
              const angle = i * 1.047 + kit.rnd(seed, i),
                distance = (target.radius || 12) * (1 + 1.2 * easeOut(progress));
              kit.bar(
                vec3(
                  feet.x + Math.cos(angle) * distance,
                  2 + 16 * progress * (1 - progress) * 4 * kit.rnd(seed, i + 9),
                  feet.z + Math.sin(angle) * distance,
                ),
                vec3(
                  feet.x + Math.cos(angle) * (distance + 9),
                  4 + 16 * progress * (1 - progress) * 4 * kit.rnd(seed, i + 9),
                  feet.z + Math.sin(angle) * (distance + 9),
                ),
                2.2,
                WOOD[i % 2],
                1 - progress * progress,
                false,
              );
            }
          }));
      }));
  },
};
/**
 * A giant fist pointing down, turned by yaw: the fist with light knuckles at its bottom and a thumb at its side, a dark cuff above
 * and the forearm rising from it. palette colours it; scale sizes it.
 */
function drawGiantFist(kit, pos, yaw, scale, palette, alpha = 1) {
  (kit.box(pos.clone().add(vec3(0, 6 * scale, 0)), [13 * scale, 11 * scale, 12 * scale], palette[1], alpha, {
    yaw: yaw,
  }),
    kit.box(pos.clone().add(vec3(0, 0.6 * scale, 0)), [13.6 * scale, 3 * scale, 12.6 * scale], palette[2], alpha, {
      yaw: yaw,
    }),
    kit.box(
      pos.clone().add(vec3(Math.cos(-yaw) * 7.6 * scale, 5 * scale, Math.sin(-yaw) * 7.6 * scale)),
      [3.4 * scale, 7 * scale, 6 * scale],
      palette[0],
      alpha,
      {
        yaw: yaw,
      },
    ),
    kit.box(pos.clone().add(vec3(0, 13 * scale, 0)), [11.4 * scale, 3 * scale, 10.6 * scale], palette[3], alpha, {
      yaw: yaw,
    }),
    kit.box(pos.clone().add(vec3(0, 22 * scale, 0)), [9.6 * scale, 16 * scale, 9 * scale], palette[0], alpha, {
      yaw: yaw,
    }));
}
// Hammer Arm. Until the first hit, a giant fist floats over the user's head, bobbing, growing over 8 frames. Each hit: the fist
// drops onto the target's head from 54 × scale above over 5 frames, with speed lines above it as it falls, fading after frame 9;
// at frame 5 shatterGround, a spike burst, a pop, a flash, two shock rings 4 frames apart, dust and a burst.
const HAMMER_ARM = {
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const user = use.f,
        height = kit.H(user),
        dir = aim(kit, user, use.t),
        scale = Math.max(0.7, Math.min(1.1, height / 50)) * easeOut(use.age / 8),
        bob = Math.abs(Math.sin(use.age * 0.35)) * 6,
        pos = kit
          .feet(user)
          .add(vec3(0, height + 8 + bob, 0))
          .addScaledVector(dir, (user.radius || 12) * 0.8);
      (drawGiantFist(kit, pos, Math.atan2(-dir.z, dir.x), scale, FIGHTING, 1), kit.glow(pos, 12, FIGHTING[0], 0.3));
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        feet = kit.feet(target),
        height = kit.H(target),
        top = feet.clone().add(vec3(0, height * 0.9, 0)),
        start = top
          .clone()
          .add(vec3(0, 54 * scale, 0))
          .addScaledVector(dir, -8),
        seed = use.seed + hit.n * 131,
        yaw = Math.atan2(-dir.z, dir.x),
        body = kit.body(target);
      (kit.spawn(15, (progress, age) => {
        const drop = Math.min(1, age / 5),
          pos = start.clone().lerp(top, drop * drop),
          alpha = age > 9 ? 1 - (age - 9) / 6 : 1;
        if ((drawGiantFist(kit, pos, yaw, 1.15 * scale, FIGHTING, alpha), drop < 1))
          for (const sign of [-1, 1])
            kit.bar(
              pos.clone().add(vec3(sign * 6 * scale, 26 * scale, 0)),
              pos.clone().add(vec3(sign * 6 * scale, 26 * scale + 24 * (1 - drop), 0)),
              1.8,
              FIGHTING[2],
              0.6,
              true,
            );
      }),
        after(kit, 5, () => {
          (shatterGround(kit, feet.clone().setY(0), target.radius || 12, scale, seed, EARTH, 44),
            spikeBurst(kit, top, facing(dir), 17 * scale, FIGHTING, 9, 8, seed),
            kit.pop(top, 8 * scale, FIGHTING[0], 9, false),
            kit.flash(body, 14 * scale, FIGHTING[1], 8, 0.4));
          for (let i = 0; i < 2; i++)
            after(kit, i * 4, () => kit.shock(feet.clone().setY(0.8), 8, (42 + i * 14) * scale, i ? FIGHTING[1] : EARTH[1], 20, 5, false));
          (kit.puffs(feet.clone().setY(3), 7, 5.5, EARTH[1], 34, 18),
            kit.burst(top, 14, 3.8, [FIGHTING[0], FIGHTING[1], EARTH[0], EARTH[3]], 30, {
              size: 3.8,
              up: 0.5,
            }));
        }));
    },
  },
  // A half turn about z: turns pixel arrows to point down.
  UPSIDE_DOWN = new THREE.Quaternion().setFromAxisAngle(Z_AXIS, Math.PI),
  // Low Kick. Until the first hit, a foot sits low in front of the user with a glow and a flat arc swaying in front of it. Each
  // hit: three stacked arcs of boxes sweep around the target's feet on the side facing the user over 18 frames (the way flips each
  // hit), with a foot at the head of the sweep and dust kicked up along it; at frame 2 a spike burst and a pop on the target, dust
  // thrown sideways, puffs, a shock ring, and three blue arrows pointing down sink over the target for 16 frames.
  LOW_KICK = {
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const user = use.f,
        dir = aim(kit, user, use.t),
        radius = user.radius || 12,
        frame = kit.frame,
        footPos = kit
          .feet(user)
          .addScaledVector(dir, radius)
          .add(vec3(0, 3.5, 0)),
        arcYaw = Math.atan2(dir.z, -dir.x);
      (kit.box(footPos, [8, 3.6, 4.6], FIGHTING[1], 1, {
        yaw: Math.atan2(-dir.z, dir.x),
      }),
        kit.glow(footPos, 9, FIGHTING[0], 0.4),
        kit.arc(
          footPos,
          yawQuat(arcYaw + Math.PI).multiply(LAY_FLAT),
          radius * 0.9 + 4,
          -0.9 + Math.sin(frame * 0.5) * 0.3,
          0.9 + Math.sin(frame * 0.5) * 0.3,
          2.4,
          FIGHTING[2],
          0.8,
          true,
          6,
        ));
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        side = perp(dir),
        scale = sizeOf(kit, target),
        feet = kit.feet(target),
        sweepRadius = (target.radius || 12) * 1.7 + 14,
        seed = use.seed + hit.n * 131,
        sign = hit.n % 2 ? -1 : 1,
        sweepCentre = feet.clone().add(vec3(0, 4 * scale, 0)),
        baseAngle = Math.atan2(-dir.z, -dir.x);
      (kit.spawn(18, (progress) => {
        const head = sign * (-1.6 + 3.2 * easeOut(progress * 2.2)),
          tail = sign * (-1.6 + 3.2 * ease(Math.max(0, progress * 1.5 - 0.5))),
          fromAngle = baseAngle + Math.min(head, tail),
          toAngle = baseAngle + Math.max(head, tail),
          alpha = 1 - progress * progress * progress;
        if (toAngle - fromAngle < 0.05) return;
        (boxArc(kit, sweepCentre, sweepRadius, fromAngle, toAngle, 15 * scale, 6 * scale, FIGHTING[0], alpha),
          boxArc(
            kit,
            sweepCentre.clone().add(vec3(0, 3.6 * scale, 0)),
            sweepRadius * 1.02,
            fromAngle,
            toAngle,
            9 * scale,
            3 * scale,
            FIGHTING[1],
            alpha,
          ),
          boxArc(
            kit,
            sweepCentre.clone().add(vec3(0, 5 * scale, 0)),
            sweepRadius * 1.2,
            fromAngle,
            toAngle,
            3 * scale,
            1.6 * scale,
            FIGHTING[2],
            alpha,
            true,
          ));
        const footPos = vec3(
          sweepCentre.x + Math.cos(baseAngle + head) * sweepRadius,
          sweepCentre.y + 1,
          sweepCentre.z + Math.sin(baseAngle + head) * sweepRadius,
        );
        kit.box(footPos, [11 * scale, 6 * scale, 7 * scale], FIGHTING[2], alpha, {
          yaw: -(baseAngle + head) + 1.57,
        });
        for (let i = 0; i < 6; i++) {
          const angle = fromAngle + ((toAngle - fromAngle) * i) / 5;
          kit.box(
            vec3(
              sweepCentre.x + Math.cos(angle) * sweepRadius * 1.15,
              4 + 26 * progress * (0.5 + 0.5 * kit.rnd(seed, i + 30)),
              sweepCentre.z + Math.sin(angle) * sweepRadius * 1.15,
            ),
            5.6 * (1 - progress * 0.4),
            i % 2 ? EARTH[1] : EARTH[0],
            alpha * 0.95,
            {
              yaw: i + progress * 3,
            },
          );
        }
      }),
        after(kit, 2, () => {
          const point = sweepCentre.clone().addScaledVector(dir, -(target.radius || 12) * 0.7);
          (spikeBurst(kit, point, facing(dir), 11 * scale, FIGHTING, 8, 7, seed),
            kit.pop(point, 5 * scale, FIGHTING[0], 8, false),
            kit.burst(feet.clone().setY(3), 20, 4.2, [EARTH[0], EARTH[1], EARTH[3], FIGHTING[1]], 30, {
              size: 4.2,
              up: 0.5,
              dir: side
                .clone()
                .multiplyScalar(sign)
                .add(vec3(0, 0.5, 0))
                .normalize(),
              spread: 0.8,
            }),
            kit.puffs(feet.clone().setY(2), 6, 4.5, EARTH[1], 28, 16, 0.2),
            kit.shock(feet.clone().setY(0.8), 6, 34 * scale, FIGHTING[1], 16, 3.4, false),
            kit.spawn(16, (progress) => {
              for (let i = 0; i < 3; i++)
                kit.voxels(
                  'arrow',
                  vec3(feet.x + (i - 1) * 10 * scale, kit.H(target) * (1.25 - 0.5 * easeOut(progress)) + Math.abs(i - 1) * 4, feet.z + 4),
                  1.6 * scale,
                  UPSIDE_DOWN,
                  [120, 170, 255],
                  1 - progress * progress,
                  false,
                  1.2,
                );
            }));
        }));
    },
  },
  // Leech Seed: seed browns and sprout green, and vine greens.
  SEED = [
    [136, 104, 54],
    [176, 146, 84],
    [110, 190, 70],
    [84, 60, 30],
  ],
  VINE = [
    [60, 150, 60],
    [110, 200, 80],
    [190, 240, 130],
  ];
/** A seed: a brown ball tumbling with frame, a lighter box on it and a green sprout on top, swaying. */
function drawSeed(kit, pos, size, frame, phase, alpha = 1) {
  (kit.ball(pos, [size, size * 1.3, size], SEED[0], alpha, {
    yaw: frame * 0.3 + phase,
    roll: frame * 0.4 + phase * 2,
  }),
    kit.box(pos.clone().add(vec3(size * 0.3, size * 0.4, 0)), size * 0.7, SEED[1], alpha, {
      yaw: frame * 0.3 + phase,
      pitch: frame * 0.4,
    }),
    kit.spike(pos.clone().add(vec3(0, size * 0.9, 0)), size * 1.4, size * 0.7, SEED[2], alpha, {
      dir: vec3(Math.sin(frame * 0.3 + phase) * 0.5, 1, 0).normalize(),
    }));
}
/**
 * The seed taking hold, for 64 frames: five vines coil up around the target (chains of bars spiralling up and in, with leaves on
 * every other joint and a bud at the tip), growing over the first 40% and fading over the last 25%, with a ring at its feet; after
 * frame 12, five green orbs arc one after another from the target's body to the user's.
 */
function vineWrap(kit, use, target) {
  const user = use.f,
    seed = use.seed;
  kit.spawn(64, (progress, age) => {
    const feet = kit.feet(target),
      radius = (target.radius || 12) * 1.25 + 2,
      height = kit.H(target),
      grow = easeOut(progress * 2.6),
      alpha = progress > 0.75 ? 1 - (progress - 0.75) / 0.25 : 1,
      segments = 6;
    for (let i = 0; i < 5; i++) {
      let prev = null;
      for (let j = 0; j <= segments; j++) {
        const share = j / segments,
          angle = i * 1.257 + share * 2.2 + kit.rnd(seed, i),
          coil = radius * (1 - 0.35 * share),
          point = vec3(feet.x + Math.cos(angle) * coil, feet.y + height * 0.95 * share * grow, feet.z + Math.sin(angle) * coil);
        (prev &&
          (kit.bar(prev, point, 3 * (1 - share * 0.5), VINE[j % 2], alpha, false),
          j % 2 === 0 &&
            kit.box(point.clone().add(vec3(Math.cos(angle) * 3, 1, Math.sin(angle) * 3)), [5, 1.2, 3], VINE[2], alpha * grow, {
              yaw: -angle,
              roll: 0.5,
            })),
          (prev = point));
      }
      prev && kit.ball(prev, 2.6 * grow, VINE[2], alpha);
    }
    if ((kit.ring(feet.clone().setY(0.8), radius * 1.1, 2.6, VINE[1], 0.7 * alpha, false), age > 12)) {
      const targetBody = kit.body(target),
        userBody = kit.body(user);
      for (let i = 0; i < 5; i++) {
        const travel = clamp01(((age - 12) / 40) * 1.6 - i * 0.12);
        if (travel <= 0 || travel >= 1) continue;
        const orbPos = targetBody.clone().lerp(userBody, ease(travel));
        ((orbPos.y += Math.sin(travel * Math.PI) * (12 + 4 * i)),
          kit.ball(orbPos, 3, HEAL_GREEN[0], 1, {
            yaw: age * 0.3 + i,
          }),
          kit.ball(orbPos, 1.8, HEAL_GREEN[2], 0.8, {
            add: true,
          }),
          kit.glow(orbPos, 7, HEAL_GREEN[0], 0.4));
      }
    }
  });
}
// Leech Seed: three seeds circle in front of the user, then circle the travelling 2D visuals, dropping a green cube every other
// frame; on landing (at 0.86 of the way) vineWrap and a burst at the target's feet. Each hit: vineWrap if it has not run yet,
// and a burst and a flash on the target. The hit sets data.done, which also stops followVisuals from drawing.
const LEECH_SEED = {
    ...followVisuals({
      at: 0.86,
      wind(use, kit) {
        const pos = kit.front(use.f, 1.2),
          frame = kit.frame;
        for (let i = 0; i < 3; i++) {
          const angle = frame * 0.25 + i * 2.09;
          drawSeed(kit, pos.clone().add(vec3(Math.cos(angle) * 8, Math.sin(angle) * 5, Math.sin(angle) * 8)), 3.4, frame, i);
        }
      },
      fly(use, kit, pos, width) {
        const frame = kit.frame,
          orbit = Math.max(7, Math.min(13, width * 0.35));
        for (let i = 0; i < 3; i++) {
          const angle = frame * 0.3 + i * 2.09;
          drawSeed(
            kit,
            pos.clone().add(vec3(Math.cos(angle) * orbit, Math.sin(angle * 1.3) * orbit * 0.6, Math.sin(angle) * orbit)),
            4.8,
            frame,
            i,
          );
        }
        if (frame % 2 === 0) {
          const dropPos = pos.clone();
          kit.spawn(12, (progress) =>
            kit.box(dropPos, 2.8 * (1 - progress), VINE[frame % 4 ? 1 : 2], 0.9 * (1 - progress), {
              yaw: progress * 3,
            }),
          );
        }
      },
      land(use, kit) {
        (vineWrap(kit, use, use.t),
          kit.burst(kit.feet(use.t).setY(3), 8, 2.6, [VINE[0], VINE[1], SEED[0]], 24, {
            size: 2.8,
            up: 0.9,
          }));
      },
    }),
    hit(use, kit, hit) {
      const data = use.data;
      (data.done || ((data.done = true), vineWrap(kit, use, hit.t)),
        kit.burst(kit.body(hit.t), 7, 2.6, [VINE[1], VINE[2], SEED[0]], 22, {
          size: 2.6,
        }),
        kit.flash(kit.body(hit.t), 12, VINE[1], 7, 0.35));
    },
  },
  // Spikes: steel, light steel and dark; and the four corner directions of a tetrahedron (one straight up).
  CALTROP = [
    [170, 178, 194],
    [214, 222, 236],
    [100, 108, 128],
  ],
  TETRA_DIRS = [
    [0, 1, 0],
    [0.94, -0.33, 0],
    [-0.47, -0.33, 0.82],
    [-0.47, -0.33, -0.82],
  ];
/** A caltrop: four steel spikes toward the corners of a tetrahedron (one light), turned by spin, round a dark box. */
function drawCaltrop(kit, pos, scale, spin, alpha = 1) {
  const quat = yawQuat(spin).multiply(new THREE.Quaternion().setFromAxisAngle(X_AXIS, spin * 0.7));
  for (let i = 0; i < 4; i++) {
    const dir = vec3(TETRA_DIRS[i][0], TETRA_DIRS[i][1], TETRA_DIRS[i][2]).applyQuaternion(quat);
    kit.spike(pos, 7.5 * scale, 3.2 * scale, i ? CALTROP[0] : CALTROP[1], alpha, {
      dir: dir,
    });
  }
  kit.box(pos, 3 * scale, CALTROP[2], alpha, {
    q: quat,
  });
}
// Spikes: three caltrops circle in front of the user, then five circle the travelling 2D visuals; on landing (at 0.7 of the way)
// nine caltrops arc from there to spots around the target, each landing 6 + its index frames later with a dark mark under it and
// a small ring flashing out for 10 frames. They tumble in flight and lie still once down, and fade over the last 20% of 104 frames.
const SPIKES = followVisuals({
    at: 0.7,
    wind(use, kit) {
      const pos = kit.front(use.f, 1.2),
        frame = kit.frame;
      for (let i = 0; i < 3; i++) {
        const angle = frame * 0.25 + i * 2.09;
        drawCaltrop(kit, pos.clone().add(vec3(Math.cos(angle) * 11, Math.sin(angle) * 7 + 6, Math.sin(angle) * 11)), 1.5, frame * 0.3 + i);
      }
    },
    fly(use, kit, pos, width) {
      const frame = kit.frame,
        orbit = Math.max(10, Math.min(18, width * 0.4));
      for (let i = 0; i < 5; i++) {
        const angle = i * 1.257 + frame * 0.1;
        drawCaltrop(
          kit,
          pos.clone().add(vec3(Math.cos(angle) * orbit * 1.4, Math.sin(angle * 1.7 + i) * orbit * 0.6, Math.sin(angle) * orbit * 1.4)),
          2.7,
          frame * 0.4 + i * 2,
        );
      }
    },
    land(use, kit, pos) {
      const target = use.t,
        feet = kit.feet(target),
        seed = use.seed,
        spread = (target.radius || 12) + 30,
        from = pos.clone();
      kit.spawn(104, (progress, age) => {
        const alpha = progress > 0.8 ? 1 - (progress - 0.8) / 0.2 : 1;
        for (let i = 0; i < 9; i++) {
          const angle = i * 0.7 + kit.rnd(seed, i) * 0.4,
            distance = spread * (0.62 + 0.5 * kit.rnd(seed, i + 9)),
            travel = Math.min(1, age / (6 + i)),
            landPos = vec3(feet.x + Math.cos(angle) * distance, 8.4, feet.z + Math.sin(angle) * distance),
            caltropPos = from.clone().lerp(landPos, travel);
          ((caltropPos.y += Math.sin(travel * Math.PI) * 16),
            drawCaltrop(kit, caltropPos, 2.7, travel < 1 ? age * 0.5 + i : i * 1.3, alpha),
            travel >= 1 &&
              (kit.ring(vec3(landPos.x, 0.7, landPos.z), 7, 6.4, [84, 70, 58], 0.6 * alpha, false),
              age - (6 + i) < 10 &&
                kit.ring(vec3(landPos.x, 0.9, landPos.z), 4 + (age - 6 - i) * 1.4, 2, CALTROP[1], 0.9 * (1 - (age - 6 - i) / 10), false)));
        }
      });
    },
  }),
  // Aurora Veil: green, blue, violet and pink; the curtains shift through them.
  AURORA = [
    [60, 236, 140],
    [50, 190, 255],
    [150, 110, 255],
    [255, 110, 200],
  ],
  // Aurora Veil. While the move is live and over 20 frames after it ends: three curtains of light (13 upright strips each, wavy
  // in height, colours shifting through the four) stand around the user and turn slowly, rising over 14 frames; two rings lie at
  // its feet and eight sparkles rise. It fades in over 8 frames.
  AURORA_VEIL = {
    frame(use, kit) {
      const frame = kit.frame,
        user = use.f,
        fade = endProgress(use, kit, 20);
      if (fade >= 1) return;
      const alpha = Math.min(1, use.age / 8) * (1 - fade),
        feet = kit.feet(user),
        radius = (user.radius || 12) * 1.8 + 12,
        height = kit.H(user) * 1.5 + 26,
        grow = easeOut(use.age / 14);
      for (let band = 0; band < 3; band++) {
        const bandRadius = radius + band * 8,
          strips = 13;
        for (let i = 0; i < strips; i++) {
          const angle = (i / (strips - 1) - 0.5) * 1.9 + band * 2.094 + frame * 0.012,
            wave = Math.sin(frame * 0.13 + i * 0.7 + band * 2),
            stripHeight = height * grow * (0.62 + 0.26 * wave + 0.08 * band),
            stripX = feet.x + Math.cos(angle) * (bandRadius + wave * 3),
            stripZ = feet.z + Math.sin(angle) * (bandRadius + wave * 3),
            hue = ((i / strips) * 2.5 + frame * 0.02 + band * 1.3) % 4,
            hueIndex = Math.floor(hue),
            color = mixColor(AURORA[hueIndex], AURORA[(hueIndex + 1) % 4], hue - hueIndex);
          (kit.box(vec3(stripX, feet.y + stripHeight * 0.5 + 2, stripZ), [4.4, stripHeight, 1.4], color, alpha * 0.4, {
            yaw: -angle + 1.57,
          }),
            kit.box(vec3(stripX, feet.y + stripHeight * 0.8 + 2, stripZ), [4.4, stripHeight * 0.4, 1.4], color, alpha * 0.25, {
              add: true,
              yaw: -angle + 1.57,
            }),
            kit.box(vec3(stripX, feet.y + stripHeight + 2, stripZ), [4.8, 3.4, 1.8], mixColor(color, [255, 255, 255], 0.35), alpha * 0.95, {
              yaw: -angle + 1.57,
            }),
            kit.box(vec3(stripX, feet.y + 2.5, stripZ), [4.6, 3, 1.6], color, alpha * 0.9, {
              yaw: -angle + 1.57,
            }));
        }
      }
      (kit.ring(feet.clone().setY(0.8), radius, 2.8, AURORA[1], 0.7 * alpha),
        kit.ring(feet.clone().setY(0.8), radius + 16, 2, AURORA[2], 0.5 * alpha));
      for (let i = 0; i < 8; i++) {
        const rand = kit.rnd(use.seed, i),
          sparkY = (use.age * (0.7 + rand) + rand * height) % height,
          angle = i * 0.8 + use.age * 0.03;
        kit.box(
          vec3(feet.x + Math.cos(angle) * radius * 0.7, feet.y + sparkY, feet.z + Math.sin(angle) * radius * 0.7),
          1.8,
          [236, 250, 255],
          alpha * (1 - sparkY / height),
          {
            add: true,
            yaw: angle,
          },
        );
      }
    },
  },
  // Sky Attack: sky blue and gold, feather colours, and a hot gold.
  SKY = [
    [150, 200, 255],
    [255, 226, 120],
    [255, 250, 220],
    [90, 140, 220],
  ],
  SKY_FEATHERS = [
    [244, 248, 255],
    [196, 222, 255],
    [255, 236, 170],
  ],
  BLAZE_GOLD = [255, 196, 60],
  // Sky Attack. Until the first hit: rings mark the target's feet (one closing in). While the user flies fast (more than 2.2 a
  // frame, height included), a big gold cone points along its flight with a smaller bright one ahead and two blue wing spikes
  // swept back; it leaves a fading afterimage every frame, a feather every other frame and five speed lines. Otherwise a glow and
  // eight sparks spiral into its body. Each hit: an impact, a spike burst, three shock rings 4 frames apart, fourteen feathers
  // thrown up around the target that fall for 40 frames, and dust.
  SKY_ATTACK = {
    frame(use, kit) {
      const user = use.f,
        data = use.data,
        velocity = userStep(use),
        airHeight = Math.max(0, user.z || 0),
        climb = airHeight - (data.pz ?? airHeight);
      if (((data.pz = airHeight), !use.live || use.hits.length)) return;
      // velocity: the ground step plus the change of height since the last frame (data.pz).
      velocity.y = climb;
      const speed = velocity.length(),
        frame = kit.frame,
        body = kit.body(user),
        radius = user.radius || 12,
        height = kit.H(user),
        grow = Math.min(1, use.age / 8),
        target = use.t,
        targetFeet = kit.feet(target).setY(0.8),
        ringPhase = (use.age * 0.06) % 1;
      if (
        (kit.ring(targetFeet, (target.radius || 12) * (2.4 - 1.4 * ringPhase), 2.6, SKY[1], 0.7 * ringPhase),
        kit.ring(targetFeet, (target.radius || 12) * 0.9, 2, SKY[0], 0.6, false),
        speed > 2.2)
      ) {
        const dir = velocity.clone().multiplyScalar(1 / speed),
          flatDir = dir.clone().setY(0),
          side = perp(flatDir.lengthSq() > 0.01 ? flatDir.normalize() : X_AXIS);
        (kit.spike(
          body.clone().addScaledVector(dir, -radius * 0.4),
          radius * 3.6,
          Math.max(radius * 2, height * 0.8),
          BLAZE_GOLD,
          0.6 * grow,
          {
            dir: dir,
          },
        ),
          kit.spike(body.clone().addScaledVector(dir, radius * 0.6), radius * 2.6, radius * 1.1, SKY[1], 0.8 * grow, {
            dir: dir,
            yaw: 0.785,
          }));
        for (const sign of [-1, 1])
          kit.spike(body.clone().addScaledVector(side, sign * radius * 0.6), radius * 4, radius * 0.9, SKY[0], 0.9 * grow, {
            dir: dir
              .clone()
              .multiplyScalar(-0.8)
              .addScaledVector(side, sign * 0.75)
              .add(vec3(0, 0.2, 0))
              .normalize(),
          });
        const ghostPos = body.clone(),
          ghostColor = [SKY[1], SKY[0], BLAZE_GOLD][frame % 3];
        if (
          (kit.spawn(14, (progress) =>
            kit.box(
              ghostPos,
              [radius * 1.2 * (1 - progress), height * 0.45 * (1 - progress), radius * 1.2 * (1 - progress)],
              ghostColor,
              0.5 * (1 - progress),
              {
                yaw: progress * 2,
              },
            ),
          ),
          frame % 2 === 0)
        ) {
          const featherPos = body.clone().addScaledVector(side, kit.srnd(frame, 1) * radius),
            drift = kit.srnd(frame, 2);
          kit.spawn(22, (progress, age) =>
            kit.box(
              featherPos.clone().add(vec3(Math.sin(age * 0.3) * 4 * drift, -age * 0.5, 0)),
              [2.4, 6.4, 0.9],
              SKY_FEATHERS[frame % 3],
              1 - progress,
              {
                yaw: age * 0.2,
                roll: Math.sin(age * 0.3) * 0.7,
              },
            ),
          );
        }
        for (let i = 0; i < 5; i++) {
          const sideOffset = kit.srnd(frame, i + 20) * radius * 1.3,
            length = 18 + 26 * kit.rnd(frame, i + 40),
            start = body
              .clone()
              .addScaledVector(side, sideOffset)
              .add(vec3(0, kit.srnd(frame, i + 29) * height * 0.4, 0))
              .addScaledVector(dir, -radius);
          kit.bar(start, start.clone().addScaledVector(dir, -length), 1.5, i % 2 ? SKY[1] : BLAZE_GOLD, 0.8, false);
        }
      } else {
        kit.glow(body, radius * 2.4, SKY[1], 0.35 * grow);
        for (let i = 0; i < 8; i++) {
          const phase = (frame * 0.05 + i / 8) % 1,
            angle = i * 0.785 + frame * 0.12,
            distance = radius * 3 * (1 - phase);
          kit.box(
            vec3(
              body.x + Math.cos(angle) * distance,
              body.y + Math.sin(angle * 1.3) * height * 0.5 * (1 - phase),
              body.z + Math.sin(angle) * distance,
            ),
            2.6 * (0.5 + 0.5 * phase),
            i % 2 ? SKY[1] : SKY[2],
            0.95 * grow,
            {
              add: i % 2 === 0,
              yaw: angle,
            },
          );
        }
      }
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        body = kit.body(target),
        feet = kit.feet(target).setY(0.8),
        seed = use.seed + hit.n * 53;
      (impact(kit, body, SKY, 1.7 * scale, dir, {
        cols: [SKY[0], SKY[1], SKY[3]],
      }),
        spikeBurst(kit, body, facing(dir), 18 * scale, [SKY[1], SKY[1], SKY[2]], 10, 9, seed));
      for (let i = 0; i < 3; i++) after(kit, i * 4, () => kit.shock(feet, 8, (46 + i * 16) * scale, i % 2 ? SKY[0] : SKY[1], 20, 4.5));
      (kit.spawn(40, (progress, age, spawnSeed) => {
        for (let i = 0; i < 14; i++) {
          const angle = i * 0.45 + kit.rnd(spawnSeed, i) * 2,
            distance = (10 + 34 * easeOut(progress * 1.5)) * scale * (0.5 + 0.5 * kit.rnd(spawnSeed, i + 9)),
            featherY = kit.H(target) * (0.6 + 0.8 * kit.rnd(spawnSeed, i + 20)) + 18 * easeOut(progress * 3) - 30 * progress * progress,
            sway = Math.sin(age * 0.25 + i);
          kit.box(
            vec3(body.x + Math.cos(angle) * distance + sway * 3, Math.max(1.5, featherY), body.z + Math.sin(angle) * distance),
            [2.6, 7, 0.9],
            SKY_FEATHERS[i % 3],
            1 - progress * progress,
            {
              yaw: angle,
              roll: sway * 0.8,
              pitch: 0.4,
            },
          );
        }
      }),
        kit.puffs(feet.clone().setY(3), 6, 5, [200, 190, 170], 30, 18));
    },
  },
  // Shock Wave. Until the first hit: a glow on the user, a ring pulsing out at its feet and, every other frame, three short bolts
  // from its body. Each hit: for 11 frames two bolts from the user's head to the target's body (new shapes every 2 frames) with
  // four rings running along them and a glow at the head; bolts crackle around the target every other frame for 18 frames; an
  // impact; two shock rings 4 frames apart.
  SHOCK_WAVE = {
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const user = use.f,
        body = kit.body(user),
        frame = kit.frame,
        reach = (user.radius || 12) * 1.6,
        feet = kit.feet(user).setY(0.8),
        phase = (use.age * 0.09) % 1;
      if (
        (kit.glow(body, reach * 1.6, ELECTRIC[0], 0.3),
        kit.ring(feet, reach * (0.6 + 1.6 * phase), 2.6, ELECTRIC[0], 0.8 * (1 - phase)),
        frame % 2 === 0)
      )
        for (let i = 0; i < 3; i++) {
          const angle = kit.rnd(frame, i) * TAU;
          drawBolt(
            kit,
            body,
            body.clone().add(vec3(Math.cos(angle) * reach, kit.srnd(frame, i + 4) * reach, Math.sin(angle) * reach)),
            1.6,
            frame * 5 + i,
            0.95,
            4,
          );
        }
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        seed = use.seed + hit.n * 71,
        body = kit.body(target),
        feet = kit.feet(target).setY(0.8);
      (kit.spawn(11, (progress, age) => {
        const head = kit.head(user),
          boltSeed = seed + Math.floor(age / 2) * 13,
          alpha = 1 - progress * progress,
          span = body.clone().sub(head),
          ringQuat = new THREE.Quaternion().setFromUnitVectors(Z_AXIS, span.clone().normalize());
        (drawBolt(kit, head, body, 3.6, boltSeed, alpha, 10), drawBolt(kit, head, body, 2.2, boltSeed + 4, alpha * 0.9, 18));
        for (let i = 0; i < 4; i++) {
          const along = (progress * 1.4 + i * 0.25) % 1;
          fullCircle(
            kit,
            head.clone().addScaledVector(span, along),
            ringQuat,
            5 + 9 * along,
            2,
            i % 2 ? ELECTRIC[1] : ELECTRIC[2],
            alpha,
            true,
            10,
          );
        }
        kit.glow(head, 12, ELECTRIC[0], 0.5 * alpha);
      }),
        kit.spawn(18, (progress, age) => {
          if (age % 2) return;
          const reach = (target.radius || 12) * 1.8;
          for (let i = 0; i < 4; i++) {
            const angle = kit.rnd(seed + age, i) * TAU;
            drawBolt(
              kit,
              body,
              body.clone().add(vec3(Math.cos(angle) * reach, kit.srnd(seed + age, i + 4) * reach, Math.sin(angle) * reach)),
              1.8,
              seed + age * 3 + i,
              1 - progress,
              5,
            );
          }
        }),
        impact(kit, body, ELECTRIC, 1.1 * scale, dir, {
          cols: [ELECTRIC[0], ELECTRIC[1], ELECTRIC[3]],
        }));
      for (let i = 0; i < 2; i++) after(kit, i * 4, () => kit.shock(feet, 6, 44 * scale, ELECTRIC[i], 16, 3.6));
    },
  },
  // Snipe Shot: a pixel crosshair and its red.
  CROSSHAIR = ['..###..', '.#...#.', '#.....#', '#..#..#', '#.....#', '.#...#.', '..###..'],
  SCOPE_RED = [255, 84, 76],
  // Snipe Shot (track is on). While live, the muzzle is the start of the user's beam (segment) or else its head, kept in
  // data.from. Until the first hit: a red crosshair with four ticks turns on the target's body, shrinking to its size over 14
  // frames; a dotted aiming line runs from the muzzle to the target (red in the far half), and a water ball glows at the muzzle.
  // Each hit: a water shot (bars with a spike head) streaks from the muzzle to 30 × scale past the target within 4 frames, four
  // rings along it widen for 14 frames, and at frame 2 a pop, a spike burst, a splash along the shot and a shock ring.
  SNIPE_SHOT = {
    track: true,
    frame(use, kit) {
      const user = use.f,
        target = use.t,
        data = use.data,
        frame = kit.frame;
      if (!use.live) return;
      const beam = segment(use, kit),
        muzzle = beam ? beam.p0 : kit.head(user),
        targetBody = kit.body(target);
      if (((data.from = muzzle.clone()), use.hits.length)) return;
      const grow = Math.min(1, use.age / 14),
        reticleQuat = roll(show(aim(kit, user, target)), frame * 0.06),
        cell = Math.max(1.5, kit.H(target) * 0.06) * (2 - grow);
      kit.voxels(CROSSHAIR, targetBody, cell, reticleQuat, SCOPE_RED, 0.95, false, 0.8);
      for (let i = 0; i < 4; i++) {
        const dir = vec3(Math.cos(i * 1.57), Math.sin(i * 1.57), 0).applyQuaternion(reticleQuat);
        kit.bar(
          targetBody.clone().addScaledVector(dir, cell * 4),
          targetBody.clone().addScaledVector(dir, cell * 6.4),
          cell * 0.8,
          SCOPE_RED,
          0.95,
          false,
        );
      }
      const aimDir = targetBody.clone().sub(muzzle),
        distance = aimDir.length();
      aimDir.normalize();
      for (let along = (frame * 1.5) % 12; along < distance; along += 12)
        kit.box(muzzle.clone().addScaledVector(aimDir, along), [1.4, 1.4, 1.4], along / distance > 0.5 ? SCOPE_RED : WATER[1], 0.9, {
          add: true,
        });
      (kit.ball(muzzle, 2.4 + 1.6 * grow, WATER[0], 1, {
        yaw: frame * 0.3,
      }),
        kit.glow(muzzle, 7 + 4 * grow, WATER[1], 0.45));
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        data = use.data,
        from = data.from ? data.from.clone() : kit.head(user),
        targetBody = kit.body(target),
        dir = targetBody.clone().sub(from),
        distance = dir.length() || 1,
        scale = sizeOf(kit, target),
        ringQuat = new THREE.Quaternion().setFromUnitVectors(Z_AXIS, dir.clone().normalize()),
        seed = use.seed + hit.n * 37;
      dir.multiplyScalar(1 / distance);
      const end = targetBody.clone().addScaledVector(dir, 30 * scale);
      (kit.spawn(9, (progress) => {
        const head = from.clone().lerp(end, Math.min(1, progress * 2.6)),
          tail = from.clone().lerp(end, clamp01(progress * 2.6 - 0.7)),
          alpha = 1 - progress * progress;
        (kit.bar(tail, head, 5.6, WATER[0], alpha, false),
          kit.bar(tail, head, 2.4, FOAM, alpha, true),
          kit.spike(head, 12, 7, WATER[1], alpha, {
            dir: dir,
          }));
      }),
        kit.spawn(14, (progress) => {
          for (let i = 1; i <= 4; i++)
            fullCircle(
              kit,
              from.clone().addScaledVector(dir, (distance * i) / 4.4),
              ringQuat,
              3 + (8 + i * 2) * easeOut(progress),
              2.8 * (1 - progress),
              i % 2 ? WATER[1] : WATER[0],
              1 - progress,
              false,
              10,
            );
        }),
        after(kit, 2, () => {
          (kit.pop(targetBody, 6 * scale, WATER[0], 9, false),
            spikeBurst(kit, targetBody, facing(dir), 14 * scale, [WATER[0], WATER[1], FOAM], 9, 8, seed),
            kit.burst(targetBody, 16, 4.6, [WATER[0], WATER[1], FOAM, WATER[3]], 28, {
              size: 3.2,
              dir: dir,
              spread: 0.5,
              up: 0.3,
            }),
            kit.shock(kit.feet(target).setY(0.8), 5, 34 * scale, WATER[1], 16, 3.2, false));
        }));
    },
  },
  // Razor Wind's pale blues.
  WIND = [
    [150, 220, 236],
    [204, 240, 250],
    [240, 252, 255],
    [90, 170, 200],
  ];
/**
 * A wind blade at pos: a crescent of three arcs (main, a hot edge outside and a dark one inside) bulging along dir, in a plane
 * through dir tilted from upright toward the side by tilt (radians).
 */
function drawWindBlade(kit, pos, dir, size, alpha = 1, tilt = 0.8) {
  const flatDir = dir.clone().setY(0);
  (flatDir.lengthSq() < 0.01 && flatDir.set(1, 0, 0), flatDir.normalize());
  const side = perp(flatDir),
    bladeUp = vec3(side.x * Math.sin(tilt), Math.cos(tilt), side.z * Math.sin(tilt)).normalize(),
    quat = basisQuat(flatDir, bladeUp, vec3().crossVectors(flatDir, bladeUp));
  (kit.arc(pos, quat, size, -1.25, 1.25, size * 0.5, WIND[0], alpha, false, 9),
    kit.arc(pos, quat, size * 1.17, -1.15, 1.15, size * 0.16, WIND[2], alpha, true, 9),
    kit.arc(pos, quat, size * 0.78, -1, 1, size * 0.14, WIND[3], alpha, false, 7));
}
// Razor Wind (track is on). Before the blade flies (and before any hit): wind whirls at the user's feet (five tiers of paired
// arcs stacking up as it grows over 12 frames, six streaks rising and spreading). While the 2D visuals are between 14% and 96% of
// the way and at least 16 px across, a wind blade sized from them rides their lead point with three streaks behind (data.flown,
// data.p). Each hit: a blade flies through the target from 34 × scale before it to 30 × scale past it (9 frames), and at frame 2
// a slash across the target, a burst, a pop and a shock ring. The blade's tilt flips every hit.
const RAZOR_WIND = {
    track: true,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame;
      if (use.live && !use.hits.length && !data.flown) {
        const feet = kit.feet(user),
          radius = user.radius || 12,
          height = kit.H(user),
          grow = Math.min(1, use.age / 12);
        for (let i = 0; i < 5; i++) {
          const ringY = 2 + i * height * 0.3 * grow,
            ringRadius = radius * (0.9 + 0.3 * i) * (0.6 + 0.4 * grow),
            angle = frame * 0.55 + i * 1.3;
          for (let half = 0; half < 2; half++)
            kit.arc(
              vec3(feet.x, feet.y + ringY, feet.z),
              LAY_FLAT,
              ringRadius,
              angle + half * Math.PI,
              angle + half * Math.PI + 2,
              3.2,
              WIND[(i + half) % 2],
              0.95,
              false,
              7,
            );
        }
        for (let i = 0; i < 6; i++) {
          const phase = (frame * 0.05 + i / 6) % 1,
            angle = i * 1.047 + frame * 0.4;
          kit.box(
            vec3(
              feet.x + Math.cos(angle) * radius * (1 + phase),
              feet.y + phase * height * 1.4,
              feet.z + Math.sin(angle) * radius * (1 + phase),
            ),
            [4, 1, 1.4],
            WIND[2],
            0.9 * (1 - phase),
            {
              yaw: -angle + 1.57,
            },
          );
        }
      }
      const lead = use.live ? leadingVisual(use, kit) : null;
      if (!lead || lead.k < 0.14 || lead.k > 0.96 || lead.w < 16) {
        data.p = null;
        return;
      }
      data.flown = true;
      const pos = (data.p = data.p ? data.p.lerp(lead.p, 0.7) : lead.p.clone()),
        dir = aim(kit, user, use.t);
      drawWindBlade(kit, pos, dir, Math.max(11, Math.min(20, lead.w * 0.28)), 1, 0.8 * (use.hits.length % 2 ? -1 : 1));
      for (let i = 0; i < 3; i++) {
        const start = pos
          .clone()
          .add(vec3(0, kit.srnd(frame, i) * 9, kit.srnd(frame, i + 5) * 9))
          .addScaledVector(dir, -6);
        kit.bar(start, start.clone().addScaledVector(dir, -(14 + 16 * kit.rnd(frame, i + 9))), 1.3, WIND[1], 0.8, true);
      }
    },
    hit(use, kit, hit) {
      // (data is not used.)
      const data = use.data,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        body = kit.body(target),
        radius = kit.H(target) * 0.7,
        seed = use.seed + hit.n * 131,
        sign = hit.n % 2 ? -1 : 1,
        start = body.clone().addScaledVector(dir, -34 * scale),
        end = body.clone().addScaledVector(dir, 30 * scale);
      (kit.spawn(9, (progress) => {
        const pos = start.clone().lerp(end, easeOut(progress * 1.4));
        drawWindBlade(kit, pos, dir, radius * (0.9 + 0.3 * progress), 1 - progress * progress, 0.8 * sign);
      }),
        after(kit, 2, () => {
          (sweepSlash(kit, body, roll(show(dir), 0.9 * sign + kit.srnd(seed, 1) * 0.3), radius, WIND[0], WIND[2], 9),
            kit.burst(body, 9, 3.4, [WIND[0], WIND[1], WIND[2]], 22, {
              size: 2.8,
              dir: dir,
              spread: 0.8,
            }),
            kit.pop(body, 5 * scale, WIND[0], 8, false));
          const feet = kit.feet(target).setY(0.8);
          kit.shock(feet, 5, 32 * scale, WIND[1], 15, 3, false);
        }));
    },
  },
  // The custom 3D moves of this file, by move name.
  CUSTOM = {
    'Sky Attack': SKY_ATTACK,
    'Shock Wave': SHOCK_WAVE,
    'Snipe Shot': SNIPE_SHOT,
    'Razor Wind': RAZOR_WIND,
    'Psychic Fangs': PSYCHIC_FANGS,
    Toxic: TOXIC,
    "King's Shield": KINGS_SHIELD,
    'Dynamic Punch': DYNAMIC_PUNCH,
    'Rock Slide': ROCK_SLIDE,
    'Body Press': BODY_PRESS,
    'Wood Hammer': WOOD_HAMMER,
    'Hammer Arm': HAMMER_ARM,
    'Low Kick': LOW_KICK,
    'Leech Seed': LEECH_SEED,
    Spikes: SPIKES,
    'Aurora Veil': AURORA_VEIL,
    'Petal Blizzard': PETAL_BLIZZARD,
    'First Impression': FIRST_IMPRESSION,
    'Blaze Kick': BLAZE_KICK,
    'Phantom Force': PHANTOM_FORCE,
    'Morning Sun': MORNING_SUN,
    Recover: RECOVER,
    Roost: ROOST,
    Rest: REST,
    'Zen Headbutt': ZEN_HEADBUTT,
    'Brick Break': BRICK_BREAK,
    'Aqua Cutter': AQUA_CUTTER,
    'Rapid Spin': RAPID_SPIN,
    'Play Rough': PLAY_ROUGH,
    'Earth Power': EARTH_POWER,
    'Dragon Pulse': DRAGON_PULSE,
    'Volt Tackle': VOLT_TACKLE,
    'Will-O-Wisp': WILL_O_WISP,
    'Dazzling Gleam': DAZZLING_GLEAM,
    'Dragon Darts': DRAGON_DARTS,
  };
export { CUSTOM };
