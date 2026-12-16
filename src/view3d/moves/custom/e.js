// Custom 3D moves, set E: 35 moves drawn mostly from the kit's boxes, balls, spikes, arcs, bars and pixel (voxel) shapes. The
// moves: Moonlight, Metal Burst, Dual Wingbeat, Ancient Power, Drum Beating, Superpower, Bullet Punch, Flying Press, Double Kick,
// Scald, Rock Wrecker, Pin Missile, Throat Chop, Curse, Energy Ball, Magnet Rise, Clangorous Soul, Mud Bomb, Icy Wind, Poison
// Fang, Foul Play, Shadow Claw, Tri Attack, Flame Wheel, Mirror Move, Sleep Powder, Swift, Thunder Wave, Egg Bomb, Spore,
// Crabhammer, Dizzy Punch, Payback, Bullet Seed and Bug Buzz.
// Who uses it: moves/table.js merges CUSTOM into MOVES3D, but famA–famG, merged after it, define all 35 of these moves again and
// replace them (v2 and v2b share none of them); MOVES3D_V2 leaves this file out. So none of these defs is looked up by
// moves/index.js.
// Local helpers: directions and rotations (aim, perp, facing, show, roll, yawQuat, pitchQuat, LAY_FLAT, zAxisTo, basisQuat,
// alongQuat), timing (after, endProgress), sizes and points (sizeOf, near), the palette of a builder's def (paletteFor),
// hideParticles filters (isBigGlow, isGlowing; isGlow is not used), readers of the move's own 2D visuals (focus; segment comes
// from arch.js) and of the user's motion (userMotion), shared drawings (impact, spikeBurst, groundBurst, fullCircle, drawPool,
// drawFist, drawWing, drawRock, sweepAround) and three def builders: orb (Rock Wrecker, Energy Ball, Mud Bomb, Egg Bomb, Tri
// Attack), punch (Superpower, Dizzy Punch, Payback) and powder (Sleep Powder, Spore). The rest each serve one move: sweepSlash,
// clawMarks, wasJustHit, drawLeg, drawPincer, mudSplash, drawTriangle, drawStar, drawPin, drawSeed, drawScaldJet, jaggedRing and
// drawMagnet.
// aim, perp, facing, show, roll, after and focus are copies of the arch.js helpers of those names (aim takes the two fighters
// instead of use); clawMarks and userMotion are the same as in custom/b.js.
// Each move is a set of hooks (see moves/index.js: use is the move in progress, with user f, target t, data, seed, age, live,
// hits). A palette is [main, light, hot (near white), dark], like the kit's TYPE palettes.

import * as THREE from '/vendor/three/three.bundle.js';
import { V as vec3, pal as paletteOf, clamp01, ease, easeOut } from '/view3d/moves/kit.js';
import { segment } from '/view3d/moves/arch.js';
// The world axes and a full turn (radians).
const X_AXIS = new THREE.Vector3(1, 0, 0),
  Y_AXIS = new THREE.Vector3(0, 1, 0),
  Z_AXIS = new THREE.Vector3(0, 0, 1),
  TAU = Math.PI * 2,
  // Up and down, as spike directions (UP is the same as Y_AXIS).
  UP = new THREE.Vector3(0, 1, 0),
  DOWN = new THREE.Vector3(0, -1, 0),
  // The palette of a builder's def: opts.colors, else the palette of opts.type, else of the move's own type.
  paletteFor = (opts, use) => opts.colors || paletteOf(opts.type || use.move?.type),
  // The ground direction (unit, y = 0) from user to target, into out; the user's facing (kit.fwd) when they stand closer than
  // 2 units.
  aim = (kit, user, target, out = vec3()) => (
    out.set(target.x - user.x, 0, target.y - user.y),
    out.lengthSq() < 4 && kit.fwd(user, out),
    out.normalize()
  ),
  // dir turned a quarter turn on the ground, (x, z) -> (-z, x), into out: the sideways direction (to the right of dir, seen
  // from above with board y as world z).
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
  // A turn of angle (radians) about the world x axis.
  pitchQuat = (angle) => new THREE.Quaternion().setFromAxisAngle(X_AXIS, angle),
  // A quarter turn about x: lays a shape drawn in its x-y plane (an arc, a ring) flat on the ground; angle a then points to
  // (cos a, 0, sin a).
  LAY_FLAT = pitchQuat(Math.PI / 2),
  // The rotation that turns +z to dir (a unit vector).
  zAxisTo = (dir) => new THREE.Quaternion().setFromUnitVectors(Z_AXIS, dir),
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
  // A whole ring drawn with kit.arc: radius around centre in the plane of quat, thickness wide, not tapered. Solid unless additive.
  fullCircle = (kit, centre, quat, radius, thickness, color, alpha = 1, additive = false, segments = 8) =>
    kit.arc(centre, quat, radius, 0, TAU, thickness, color, alpha, additive, segments, false),
  // How far the move is into a fade of frames after it ended: 0 while it is live, 1 once frames have passed (and more after).
  endProgress = (use, kit, frames = 12) => (use.live ? 0 : (kit.frame - use.ended) / frames),
  // hideParticles filters: the 2D glow particles and those with a big glow (glow factor × their larger size over 14); the glow
  // particles alone (not used); the glow particles and the other additive glowing ones (glow set, add not false).
  isBigGlow = (particle) =>
    particle.shape === 'glow' || !!(particle.glow && Math.max(particle.size || 0, particle.size1 || 0) * particle.glow > 14),
  isGlow = (particle) => particle.shape === 'glow',
  isGlowing = (particle) => particle.shape === 'glow' || (!!particle.glow && particle.add !== false);
/**
 * The hit burst most moves here use, sized by scale: two solid pops (main, light), a burst of cubes (opts.cols, else main, light
 * and dark; thrown toward dir when given, with opts.up), a solid shock ring on the ground below unless opts.ring is false, and a
 * flash. custom/b.js impact is this without opts. Close to arch.js impact, whose sizes and colours differ and whose second pop
 * (hot) and shock ring are additive.
 */
function impact(kit, pos, palette, scale = 1, dir = null, opts = {}) {
  (kit.pop(pos, 8 * scale, palette[0], 10, false),
    kit.pop(pos, 4.5 * scale, palette[1], 6, false),
    kit.burst(pos, Math.round(9 * scale + 6), 3 * Math.sqrt(scale), opts.cols || [palette[0], palette[1], palette[3]], 28, {
      size: 3.2 * Math.sqrt(scale),
      dir: dir,
      spread: 0.85,
      up: opts.up,
    }),
    opts.ring !== false && kit.shock(vec3(pos.x, 0.8, pos.z), 4, 22 * scale + 8, palette[1], 16, 3, false),
    kit.flash(pos, 14 * scale, palette[0], 7, 0.35));
}
/**
 * A starburst lasting life frames at pos, in the plane of quat: count solid spikes (main and light by turns, at seeded angles and
 * lengths) shoot out from the centre, with a solid light ring that widens and thins; all of it fades out. The same as custom/a.js
 * spikeBurst.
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
        size * 0.24 * (1 - progress * 0.6),
        i % 2 ? palette[1] : palette[0],
        alpha,
        {
          dir: dir,
        },
      );
    }
    kit.arc(centre, quat, size * (0.3 + 0.8 * grow), 0, TAU, size * 0.16 * (1 - progress), palette[1], alpha, false, 12, false);
  });
}
// Brown earth: main, dark, light.
const DIRT = [
  [132, 106, 78],
  [96, 76, 56],
  [170, 146, 112],
];
/**
 * The ground bursting under pos, sized by scale: a ring of spikes in colors (kit.spikes) that stands for 44 frames, two shock rings
 * in colors[2] 4 frames apart, dust and a burst of colors. custom/b.js groundBurst is this with DIRT always.
 */
function groundBurst(kit, pos, scale = 1, colors = DIRT) {
  const ground = vec3(pos.x, 0, pos.z);
  kit.spikes(ground, Math.round(8 * scale) + 3, 24 * scale, 11 * scale, colors, 44, {
    ring: true,
    lean: 1.7,
    wide: 0.5,
  });
  for (let i = 0; i < 2; i++) after(kit, i * 4, () => kit.shock(vec3(ground.x, 0.8, ground.z), 8, 44 * scale, colors[2], 20, 4, false));
  (kit.puffs(vec3(ground.x, 3, ground.z), 7, 5 * scale, [156, 138, 112], 34, 18 * scale),
    kit.burst(vec3(ground.x, 3, ground.z), 12, 3.4, colors, 32, {
      size: 3.2,
      up: 1.1,
      grav: 0.2,
    }));
}
/**
 * A slash swept over life frames: three arcs around centre in the plane of quat (a thick solid one of color, thicknessShare of
 * radius wide, and two thin additive ones of glowColor just outside and inside it). The head runs from -1.3 to 1.3 rad and the
 * tail follows; it fades as it goes.
 */
function sweepSlash(kit, centre, quat, radius, color, glowColor, life = 10, thicknessShare = 0.46) {
  kit.spawn(life, (progress) => {
    const head = -1.3 + 2.6 * easeOut(progress * 1.7),
      tail = -1.3 + 2.6 * easeOut(Math.max(0, progress * 1.7 - 0.6)),
      alpha = 1 - progress * progress * progress;
    head - tail < 0.05 ||
      (kit.arc(centre, quat, radius, tail, head, radius * thicknessShare, color, alpha, false, 10),
      kit.arc(centre, quat, radius * 1.16, tail, head, radius * 0.16, glowColor, alpha, true, 10),
      kit.arc(centre, quat, radius * 0.8, tail, head, radius * 0.1, glowColor, alpha * 0.7, true, 8));
  });
}
/**
 * count parallel claw slashes through pos over life frames: arcs of radius × (1 ± 0.36 per claw) in the plane square to dir,
 * turned by tilt (radians) about up and rolled by angle. Each is a thick solid arc of main with a thin additive light one on it.
 * The head sweeps from -1.15 to 1.15 rad in the first 38% of life; the tail follows over the second half.
 */
function clawMarks(kit, pos, dir, radius, palette, angle, count = 3, life = 16, tilt = 0.5) {
  const quat = roll(facing(dir).multiply(yawQuat(tilt)), angle),
    arcX = vec3(1, 0, 0).applyQuaternion(quat),
    centre = pos.clone().addScaledVector(arcX, -radius);
  kit.spawn(life, (progress) => {
    const head = -1.15 + 2.3 * easeOut(progress * 2.6),
      tail = -1.15 + 2.3 * ease((progress - 0.5) / 0.5);
    if (!(head - tail < 0.05))
      for (let i = 0; i < count; i++) {
        const clawRadius = radius * (1 + (i - (count - 1) / 2) * 0.36);
        (kit.arc(centre, quat, clawRadius, tail, head, radius * 0.34, palette[0], 1, false, 9),
          kit.arc(centre, quat, clawRadius, tail, head, radius * 0.1, palette[1], 0.7, true, 9));
      }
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
 * How the user moved since the last call (kept in data.px, py, pz): { sp: ground speed (board units a frame), vy: change in height,
 * hot: moving more than 1.5 a frame, dir: the last ground direction it moved in at that speed (data.dir), else aim to the target }.
 */
function userMotion(use, kit) {
  const data = use.data,
    user = use.f,
    dx = user.x - (data.px ?? user.x),
    dy = user.y - (data.py ?? user.y),
    rise = (user.z || 0) - (data.pz ?? (user.z || 0)),
    speed = Math.hypot(dx, dy);
  return (
    (data.px = user.x),
    (data.py = user.y),
    (data.pz = user.z || 0),
    speed > 1.5 && (data.dir = vec3(dx / speed, 0, dy / speed)),
    {
      sp: speed,
      vy: rise,
      hot: speed > 1.5,
      dir: data.dir || aim(kit, user, use.t),
    }
  );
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
 * Builds a projectile that rides on the move's own 2D projectile (found by focus; track is on). State in use.data: st (unset,
 * 'charge', 'fly' or 'done'), pos (moved 70% of the way to the 2D point each frame), sawFly (the last frame it flew) and focus's.
 * Before any 2D projectile shows (while live with no hits) the ball is drawn growing at the front of the user. Once found it
 * charges, growing from 0.35 to full size over 16 frames, until the 2D projectile is more than the user's radius + 18 px from
 * the user's body; then it flies. If the projectile is lost for more than 6 frames in flight, opts.miss (else a small impact)
 * goes off where it was and it is done. Each hit: if the ball was not seen flying in the last 14 frames, a stand-in ball flies
 * into the target's body over 5 frames from 60 units back and 14 up; then opts.hit, else an impact on the target's body thrown
 * away from the user; then the orb is done (with opts.multi it starts looking for the next projectile).
 * opts: r (radius, default 7); ball(kit, pos, size, frame, palette, state, use, dir) draws the orb every frame; sky(use, kit,
 * palette, dir) runs first every frame, even when done; charge(kit, pos, size, frame, palette, use) replaces the six cubes that
 * spiral in while charging; trail(kit, pos, size, frame, palette, use, dir) replaces the shrinking cube left each frame in
 * flight; miss(kit, pos, palette); hit(use, kit, hit, palette, body, dir, scale); multi; glare (keeps the 2D glow particles;
 * otherwise isBigGlow hides them); colors / type. No move here uses sky, multi, glare or type.
 */
const orb = (opts = {}) => ({
    track: true,
    hideParticles: opts.glare ? null : isBigGlow,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        palette = paletteFor(opts, use),
        frame = kit.frame,
        radius = opts.r || 7,
        dir = aim(kit, user, use.t);
      if ((opts.sky && opts.sky(use, kit, palette, dir), data.st === 'done')) return;
      const spot = focus(use);
      if (!spot) {
        if (data.st === 'fly' && data.lost > 6 && data.pos)
          (opts.miss ? opts.miss(kit, data.pos, palette) : impact(kit, data.pos, palette, 0.8), (data.st = 'done'));
        else if (!data.st && use.live && !use.hits.length) {
          const chargePos = kit.front(user, 1.3),
            chargeSize = radius * (0.3 + 0.5 * Math.min(1, use.age / 18));
          opts.ball(kit, chargePos, chargeSize, frame, palette, 'charge', use, dir);
        }
        return;
      }
      const lifted = kit.lift(spot.x, spot.y);
      data.pos = data.pos ? data.pos.lerp(lifted, 0.7) : lifted;
      const pos = data.pos;
      (data.st || (data.st = 'charge'),
        data.st === 'charge' &&
          Math.hypot(spot.x - user.x, spot.y - (user.y - (user.bodyH || 30) * 0.5)) > (user.radius || 12) + 18 &&
          (data.st = 'fly'),
        data.st === 'fly' && (data.sawFly = frame));
      const size = radius * (data.st === 'charge' ? 0.35 + 0.65 * Math.min(1, use.age / 16) : 1);
      if ((opts.ball(kit, pos, size, frame, palette, data.st, use, dir), data.st === 'charge')) {
        if (opts.charge) opts.charge(kit, pos, size, frame, palette, use);
        else
          for (let i = 0; i < 6; i++) {
            const angle = i * 1.05 + frame * 0.2,
              orbit = size * (3.2 - 2.4 * ((frame * 0.07 + i * 0.17) % 1));
            kit.box(
              pos.clone().add(vec3(Math.cos(angle) * orbit, Math.sin(angle * 1.4) * orbit * 0.5, Math.sin(angle) * orbit)),
              1.7,
              palette[i % 2 ? 1 : 2],
              0.9,
            );
          }
      } else if (opts.trail) opts.trail(kit, pos, size, frame, palette, use, dir);
      else {
        const trailPos = pos.clone(),
          color = frame % 2 ? palette[1] : palette[0];
        kit.spawn(13, (progress) =>
          kit.box(trailPos, size * 0.85 * (1 - progress), color, 0.85 * (1 - progress), {
            yaw: progress * 3,
          }),
        );
      }
    },
    hit(use, kit, hit) {
      const data = use.data,
        palette = paletteFor(opts, use),
        target = hit.t,
        dir = aim(kit, use.f, target),
        body = kit.body(target),
        scale = sizeOf(kit, target);
      if (!(kit.frame - (data.sawFly ?? -99) < 14)) {
        const from = body
          .clone()
          .addScaledVector(dir, -60)
          .add(vec3(0, 14, 0));
        kit.spawn(5, (progress) => opts.ball(kit, from.clone().lerp(body, progress), opts.r || 7, kit.frame, palette, 'fly', use, dir));
      }
      (opts.hit ? opts.hit(use, kit, hit, palette, body, dir, scale) : impact(kit, body, palette, 1.4 * scale, dir),
        opts.multi ? ((data.v = null), (data.last = null), (data.pos = null), (data.st = null)) : (data.st = 'done'));
    },
  }),
  // The rotation whose local x, y and z axes are the given vectors (callers pass unit vectors at right angles).
  basisQuat = (xAxis, yAxis, zAxis) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis)),
  // The rotation whose local x points along dir, local z along dir × up (world +z when dir is nearly parallel to up) and local
  // y square to both, as near up as it can be: a box sized [length, height, width] then lies along dir.
  alongQuat = (dir, up = Y_AXIS) => {
    const forward = dir.clone().normalize(),
      side = vec3().crossVectors(forward, up);
    return (side.lengthSq() < 1e-4 && side.set(0, 0, 1), side.normalize(), basisQuat(forward, vec3().crossVectors(side, forward), side));
  };
/**
 * A slash swept around centre in the ground plane (LAY_FLAT) over life frames: a solid arc of color, thickness wide, at radius and
 * a thinner solid one of edgeColor just outside it. Its head runs from angle - spread to angle + spread (radians; the other way
 * when direction is -1) and the tail follows; it fades as it goes.
 */
function sweepAround(kit, centre, radius, angle, spread, thickness, color, edgeColor, life = 10, direction = 1) {
  const origin = centre.clone();
  kit.spawn(life, (progress) => {
    const head = -spread + 2 * spread * easeOut(progress * 1.7),
      tail = -spread + 2 * spread * easeOut(Math.max(0, progress * 1.7 - 0.6)),
      alpha = 1 - progress * progress * progress;
    head - tail < 0.05 ||
      (kit.arc(origin, LAY_FLAT, radius, angle + direction * tail, angle + direction * head, thickness, color, alpha, false, 10),
      kit.arc(
        origin,
        LAY_FLAT,
        radius * 1.14,
        angle + direction * tail,
        angle + direction * head,
        thickness * 0.4,
        edgeColor,
        alpha,
        false,
        10,
      ));
  });
}
// A flat pool on the ground at pos: a squashed solid ball of color, radius across, with a solid ring of rimColor around it.
const drawPool = (kit, pos, radius, color, rimColor, alpha = 1) => {
    (kit.ball(vec3(pos.x, 0.6, pos.z), [radius, 0.7, radius], color, alpha),
      kit.ring(vec3(pos.x, 0.9, pos.z), radius * 1.05, 2.4, rimColor, alpha * 0.9, false));
  },
  /**
   * Builds a punch. While live, unless opts.pump is false, two fists at the user's front pump back and forth along the aim, out
   * of step; then opts.wind(use, kit, palette) adds more. Each hit throws opts.n fists (default 1), 3 frames apart: each flies
   * over 6 frames from a seeded point 30–42 units back (and off to the side and up) to its hit point, leaving an additive hot
   * streak, recoils 5 units over 9 frames and fades out 8 + opts.life frames after it lands. The first lands on the near point
   * of the target, the others up to 10 units off it at 0.8 size in a lighter palette (light, hot, hot, main). On landing (4
   * frames in) each makes a spikeBurst and, for the first, an impact (× opts.power), for the others a small burst. Then
   * opts.extra(use, kit, hit, point, dir, palette, scale) adds more. opts: px (fist voxel size, 3.2), turn (fists turned toward
   * the viewer with show instead of facing), size (hit scale), colors / type.
   */
  punch = (opts = {}) => ({
    hideParticles: isBigGlow,
    frame(use, kit) {
      if (!use.live) return;
      const palette = paletteFor(opts, use),
        user = use.f,
        dir = aim(kit, user, use.t),
        side = perp(dir),
        quat = facing(dir),
        radius = user.radius || 12,
        scale = Math.max(0.8, Math.min(1.4, kit.H(user) / 40));
      if (opts.pump !== false)
        for (const sign of [-1, 1]) {
          const swing = Math.sin(use.age * 0.7 + (sign > 0 ? 0 : Math.PI)),
            fistPos = kit
              .front(user, 1.1)
              .addScaledVector(side, sign * radius * 0.9)
              .addScaledVector(dir, swing * 7 * scale);
          drawFist(kit, fistPos, 1.9 * scale * (opts.px ? opts.px / 3.2 : 1), quat, dir, palette, Math.min(1, use.age / 6));
        }
      opts.wind && opts.wind(use, kit, palette);
    },
    hit(use, kit, hit) {
      const palette = paletteFor(opts, use),
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        quat = opts.turn ? show(dir) : facing(dir),
        side = perp(dir),
        scale = (opts.size || 1) * sizeOf(kit, target),
        point = near(kit, user, target, dir),
        seed = use.seed + hit.n * 131,
        fistCount = opts.n || 1;
      for (let i = 0; i < fistCount; i++) {
        const hitPos = point
            .clone()
            .addScaledVector(side, i ? kit.srnd(seed, i * 7) * 10 * scale : 0)
            .add(vec3(0, i ? kit.srnd(seed, i * 7 + 1) * 10 * scale : 0, 0)),
          startPos = hitPos
            .clone()
            .addScaledVector(dir, -(30 + 12 * kit.rnd(seed, i * 7 + 2)) * scale)
            .addScaledVector(side, kit.srnd(seed, i * 7 + 3) * 16 * scale)
            .add(vec3(0, kit.srnd(seed, i * 7 + 4) * 10 * scale + 3, 0)),
          cell = (opts.px || 3.2) * scale * Math.max(1, Math.min(1.4, kit.H(user) / 44)) * (i ? 0.8 : 1),
          // Frames the fist takes to fly in.
          flyFrames = 6,
          fistPalette = i % 2 ? [palette[1], palette[2], palette[2], palette[0]] : palette;
        after(kit, i * 3, () => {
          const hold = opts.life || 0;
          (kit.spawn(flyFrames + 14 + hold, (progress, age) => {
            const travel = Math.min(1, age / flyFrames),
              pos = startPos
                .clone()
                .lerp(hitPos, easeOut(travel))
                .addScaledVector(dir, age > flyFrames ? -5 * ease((age - flyFrames) / 9) : 0),
              alpha = age > flyFrames + 8 + hold ? 1 - (age - flyFrames - 8 - hold) / 6 : 1;
            (drawFist(kit, pos, cell, quat, dir, fistPalette, alpha),
              kit.bar(startPos, pos, cell * 1.3, palette[2], 0.3 * (1 - travel), true));
          }),
            after(kit, flyFrames - 2, () => {
              (spikeBurst(kit, hitPos, quat, 13 * scale * (i ? 0.7 : 1), palette, 9, 7, seed + i),
                i
                  ? kit.burst(hitPos, 5, 2.4, [palette[0], palette[1]], 20, {
                      size: 2.6,
                      dir: dir,
                      spread: 0.9,
                    })
                  : impact(kit, hitPos, palette, 0.9 * scale * (opts.power || 1), dir));
            }));
        });
      }
      opts.extra && opts.extra(use, kit, hit, point, dir, palette, scale);
    },
  }),
  // Superpower (punch, fighting, two fists a hit): while live, nine bars rise around the user's feet up to 1.5 times its height and
  // fade as they climb, and a solid ring pulses out from its feet about every 14 frames. 5 frames after each hit the ground bursts
  // under the target (a smaller ring of five earth spikes after the first hit) with a shock ring.
  SUPERPOWER = punch({
    type: 'fighting',
    n: 2,
    px: 4.6,
    power: 1.4,
    wind(use, kit, palette) {
      const user = use.f,
        feet = kit.feet(user),
        riseHeight = kit.H(user) * 1.5,
        orbit = (user.radius || 12) * 1.5,
        frame = kit.frame,
        alpha = Math.min(1, use.age / 6);
      for (let i = 0; i < 9; i++) {
        const rand = kit.rnd(use.seed, i),
          rise = (use.age * (1.3 + rand) + rand * riseHeight) % riseHeight,
          angle = i * 0.7 + frame * 0.05;
        kit.box(
          vec3(feet.x + Math.cos(angle) * orbit, feet.y + rise, feet.z + Math.sin(angle) * orbit),
          [2.6, 6, 2.6],
          palette[i % 2],
          alpha * (1 - rise / riseHeight),
        );
      }
      const pulse = (use.age * 0.07) % 1;
      kit.ring(vec3(feet.x, 0.8, feet.z), orbit * (0.6 + pulse), 3.4, palette[0], 0.85 * (1 - pulse), false);
    },
    extra(use, kit, hit, point, dir, palette, scale) {
      const target = hit.t;
      after(kit, 5, () => {
        hit.n === 0
          ? groundBurst(kit, kit.feet(target), 0.8 * scale)
          : kit.spikes(kit.feet(target), 5, (target.radius || 12) * 1.4, 10 * scale, DIRT, 34, {
              ring: true,
              lean: 1.6,
              wide: 0.5,
            });
        const feet = kit.feet(target).setY(0.8);
        kit.shock(feet, 6, 40 * scale, palette[0], 16, 4, false);
      });
    },
  }),
  // Steel grey (Bullet Punch, Metal Burst) and two golds (Bullet Punch's cubes, Metal Burst's base bars, Mirror Move's frame).
  STEEL = [
    [150, 164, 186],
    [206, 216, 230],
    [255, 255, 255],
    [84, 96, 118],
  ],
  GOLD = [
    [230, 186, 84],
    [255, 226, 140],
  ],
  // Bullet Punch: while live and before the first hit, a steel fist turned toward the viewer jabs quickly at the user's front with
  // a steel ring around its knuckles. Each hit: the fist dashes in from near the user over 3 frames with a thick steel trail,
  // then holds on the target's near side with a white glint on top until frame 28; a light streak shoots 70 units
  // on through the target over 5 frames, with four steel rings along it that widen and fade; 3 frames in, a spikeBurst and an
  // impact; three gold cubes fly out sideways from the user's front. The move's own 2D lights are hidden.
  BULLET_PUNCH = {
    hideParticles: isBigGlow,
    hideLights: () => true,
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const user = use.f,
        dir = aim(kit, user, use.t),
        // (quat is not used; the fist is turned with show.)
        quat = facing(dir),
        scale = Math.max(0.8, Math.min(1.4, kit.H(user) / 40)),
        fistPos = kit.front(user, 1.2).addScaledVector(dir, -3 + 2 * Math.sin(use.age * 0.9));
      (drawFist(
        kit,
        fistPos,
        3.2 * scale,
        show(dir),
        dir,
        [
          [84, 96, 118],
          [150, 164, 186],
          [255, 255, 255],
          [44, 52, 70],
        ],
        Math.min(1, use.age / 4),
      ),
        fullCircle(
          kit,
          fistPos.clone().addScaledVector(dir, 5 * scale),
          zAxisTo(dir),
          9 * scale + Math.sin(use.age * 0.9),
          2.4,
          STEEL[1],
          0.9,
          false,
          8,
        ));
    },
    hit(use, kit, hit) {
      const palette = STEEL,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        quat = facing(dir),
        ringQuat = zAxisTo(dir),
        scale = sizeOf(kit, target),
        point = near(kit, user, target, dir),
        // The gap between the fighters' edges (at least 26 × scale): where the fist starts.
        reach = Math.max(26 * scale, Math.hypot(target.x - user.x, target.y - user.y) - (target.radius || 12) - (user.radius || 12) * 0.5),
        from = point.clone().addScaledVector(dir, -reach),
        through = point.clone().addScaledVector(dir, 70 * scale),
        seed = use.seed + hit.n * 131,
        fistQuat = show(dir),
        fistPalette = [
          [96, 108, 132],
          [168, 180, 200],
          [255, 255, 255],
          [120, 132, 156],
        ],
        cell = 5.6 * scale;
      // The fist holding at the target from frame 3 on; the dash below draws it before that.
      (kit.spawn(28, (progress, age) => {
        if (age < 3) return;
        const alpha = age > 20 ? 1 - (age - 20) / 8 : 1;
        (drawFist(kit, point, cell, fistQuat, dir, fistPalette, alpha),
          kit.voxels(['.###'], point.clone().add(vec3(0, cell * 1.5, 0)), cell, fistQuat, palette[2], alpha, false, 2.3));
      }),
        kit.spawn(15, (progress, age) => {
          const travel = Math.min(1, age / 3),
            fistPos = from.clone().lerp(point, travel),
            alpha = age > 8 ? 1 - (age - 8) / 7 : 1;
          (age < 3 && drawFist(kit, fistPos, cell, fistQuat, dir, fistPalette, alpha),
            kit.bar(
              from.clone().lerp(point, Math.min(travel, progress * 1.2)),
              fistPos,
              7 * scale * (1 - progress),
              palette[0],
              0.95 * (1 - progress * progress),
            ));
          const shot = Math.min(1, age / 5);
          kit.bar(
            point.clone().lerp(through, Math.max(0, shot - 0.5 + progress * 0.5)),
            point.clone().lerp(through, shot),
            4.4 * scale * (1 - progress),
            palette[1],
            0.9 * (1 - progress * progress),
          );
          for (let i = 0; i < 4; i++) {
            const start = 0.15 + i * 0.28;
            if (shot < start) continue;
            const grow = clamp01((age - start * 5) / 10);
            fullCircle(
              kit,
              point.clone().lerp(through, start - 0.3),
              ringQuat,
              (6 + 13 * easeOut(grow)) * scale,
              3 * (1 - grow) + 0.5,
              i % 2 ? palette[1] : palette[0],
              1 - grow * grow,
              false,
              8,
            );
          }
        }),
        after(kit, 3, () => {
          (spikeBurst(kit, point, quat, 15 * scale, palette, 9, 8, seed), impact(kit, point, palette, 0.9 * scale, dir));
        }),
        kit.burst(kit.front(user, 0.6), 3, 2.2, GOLD, 24, {
          size: 2.2,
          up: 1.3,
          dir: perp(dir),
          spread: 0.5,
          shrink: false,
        }));
    },
  },
  DIZZY_PALETTE = [
    [255, 150, 60],
    [255, 206, 96],
    [255, 246, 200],
    [196, 96, 40],
  ],
  // Dizzy Punch (punch, orange): on the first hit only, for 64 frames a tilted ring spins over the target's head with four stars
  // (yellow and light by turns) circling on it; it fades in over 5 frames and out over the last quarter.
  DIZZY_PUNCH = punch({
    colors: DIZZY_PALETTE,
    px: 3.8,
    extra(use, kit, hit, point, dir, palette, scale) {
      const target = hit.t;
      use.data.stars ||
        ((use.data.stars = true),
        kit.spawn(64, (progress, age) => {
          const centre = kit.feet(target).add(vec3(0, kit.H(target) * 1.02 + 7, 0)),
            orbit = (target.radius || 12) * 1.1 + 5,
            alpha = Math.min(1, age / 5) * (progress > 0.75 ? 1 - (progress - 0.75) / 0.25 : 1);
          fullCircle(
            kit,
            centre,
            yawQuat(age * 0.1).multiply(pitchQuat(Math.PI / 2 + 0.25)),
            orbit,
            2.4,
            palette[0],
            alpha * 0.9,
            false,
            10,
          );
          for (let i = 0; i < 4; i++) {
            const angle = age * 0.2 + (i * TAU) / 4;
            kit.voxels(
              'star',
              vec3(centre.x + Math.cos(angle) * orbit, centre.y + Math.sin(angle + age * 0.1) * 2.5, centre.z + Math.sin(angle) * orbit),
              2 * scale,
              yawQuat(-angle + Math.PI / 2),
              i % 2 ? palette[1] : [255, 240, 120],
              alpha,
              false,
              1.4,
            );
          }
        }));
    },
  }),
  // Payback's purple, its pixel X (an anger mark, drawn red), and the pixel text "x2".
  PAYBACK_PALETTE = [
    [74, 46, 100],
    [150, 84, 196],
    [228, 160, 255],
    [24, 12, 38],
  ],
  ANGER_MARK = ['#..#', '.##.', '.##.', '#..#'],
  TIMES_TWO = ['#...#..####.', '.#.#.......#', '..#....###..', '.#.#..#.....', '#...#.#####.'],
  // True when another fighter hit the user (user.lastHitBy, lastHitAt) within the last 120 ticks of the 2D battle (kit.b.tick).
  wasJustHit = (use, kit) => {
    const user = use.f;
    return !!user.lastHitBy && user.lastHitBy !== user && (kit.b?.tick ?? 0) - (user.lastHitAt ?? -1e9) < 120;
  },
  // Payback's punch (no pumping fists; fists turned toward the viewer and held 12 frames longer). Before the first hit: nine
  // cubes (dark and main) spiral in around the user's body, a red anger mark pulses over its head and a fist waits at its front;
  // when data.owed (see PAYBACK) a red ring also closes in on its feet about every 11 frames and a smaller anger mark bobs higher
  // up, off to the side. 4 frames after each hit two rings (dark, then light 4 frames later) burst out from the near point along
  // the aim, and a shock ring spreads at the target's feet.
  PAYBACK_PUNCH = punch({
    colors: PAYBACK_PALETTE,
    px: 5,
    power: 1.3,
    pump: false,
    turn: true,
    life: 12,
    wind(use, kit, palette) {
      if (use.hits.length) return;
      const user = use.f,
        body = kit.body(user),
        height = kit.H(user),
        radius = user.radius || 12,
        frame = kit.frame,
        alpha = Math.min(1, use.age / 6),
        dir = aim(kit, user, use.t);
      if (use.data.owed) {
        const feet = kit.feet(user),
          pulse = (use.age * 0.09) % 1;
        kit.ring(vec3(feet.x, 0.8, feet.z), radius * (2.6 - 1.6 * pulse), 4, [226, 40, 60], 0.9 * pulse, false);
        const markPos = feet.clone().add(vec3(0, height + 22 + Math.sin(frame * 0.5), 0));
        kit.voxels(
          ANGER_MARK,
          markPos.clone().addScaledVector(perp(dir), 10),
          2.6 * (1 + 0.2 * Math.sin(frame * 0.6 + 2)),
          show(dir),
          [255, 70, 80],
          alpha,
          false,
          1.4,
        );
      }
      for (let i = 0; i < 9; i++) {
        const angle = i * 0.7 + frame * 0.2,
          orbit = radius * (3.4 - 2.6 * ((frame * 0.05 + i * 0.11) % 1));
        kit.box(
          vec3(body.x + Math.cos(angle) * orbit, body.y + Math.sin(angle * 1.3 + i) * height * 0.3, body.z + Math.sin(angle) * orbit),
          3,
          palette[i % 2 ? 3 : 0],
          alpha,
          {
            yaw: angle,
            pitch: frame * 0.1,
          },
        );
      }
      const overHead = kit.feet(user).add(vec3(0, height + 9 + Math.sin(frame * 0.5), 0));
      (kit.voxels(
        ANGER_MARK,
        overHead.clone().add(vec3(0, 6, 0)),
        3.6 * (1 + 0.15 * Math.sin(frame * 0.6)),
        show(dir),
        [236, 40, 60],
        alpha,
        false,
        1.4,
      ),
        drawFist(kit, kit.front(user, 1.3), 3.4, show(dir), dir, [palette[1], palette[0], palette[2], palette[3]], alpha));
    },
    extra(use, kit, hit, point, dir, palette, scale) {
      const ringQuat = zAxisTo(dir);
      after(kit, 4, () => {
        for (let i = 0; i < 2; i++)
          after(kit, i * 4, () =>
            kit.spawn(12, (progress) =>
              fullCircle(
                kit,
                point.clone().addScaledVector(dir, 12 * progress),
                ringQuat,
                (8 + 22 * easeOut(progress)) * scale,
                3.6 * (1 - progress) + 0.6,
                palette[i ? 1 : 3],
                1 - progress * progress,
                false,
                8,
              ),
            ),
          );
        kit.shock(kit.feet(hit.t).setY(0.8), 6, 40 * scale, palette[1], 18, 4, false);
      });
    },
  }),
  // Payback: PAYBACK_PUNCH, with the move's own 2D lights hidden. At the start, data.owed is set if the user was just hit
  // (wasJustHit). Then each hit also brings, 5 frames later: a big dark-and-red fist that flies in over 5 frames from 50 units
  // back and 16 up to the target's near side and stays until frame 26; for 40 frames a red "x2" on a dark plate that rises over
  // the target's head and fades over the last quarter; and, 4 frames after the fist sets off, a big impact where it lands (dark,
  // main and red cubes) with a ring of dark spikes at the target's feet.
  PAYBACK = {
    ...PAYBACK_PUNCH,
    hideLights: () => true,
    start(use, kit) {
      use.data.owed = wasJustHit(use, kit);
    },
    hit(use, kit, hit) {
      if ((PAYBACK_PUNCH.hit(use, kit, hit), !use.data.owed)) return;
      const palette = PAYBACK_PALETTE,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        point = near(kit, user, target, dir),
        quat = show(dir),
        from = point
          .clone()
          .addScaledVector(dir, -50 * scale)
          .add(vec3(0, 16 * scale, 0)),
        to = point.clone().add(vec3(0, 5 * scale, 0)),
        fistCell = 6.6 * scale,
        signPos = kit.body(target).add(vec3(0, kit.H(target) * 0.5 + 12, 0));
      after(kit, 5, () => {
        (kit.spawn(26, (progress, age) => {
          const travel = Math.min(1, age / 5),
            fistPos = from.clone().lerp(to, easeOut(travel)),
            alpha = age > 18 ? 1 - (age - 18) / 8 : 1;
          drawFist(kit, fistPos, fistCell, quat, dir, [palette[3], [226, 40, 60], palette[2], palette[3]], alpha);
        }),
          kit.spawn(40, (progress) => {
            const rise = easeOut(progress * 5),
              alpha = progress > 0.75 ? 1 - (progress - 0.75) / 0.25 : 1,
              pos = signPos.clone().add(vec3(0, 8 * rise, 0)),
              textCell = 3.4 * scale * (0.4 + 0.6 * rise),
              normal = vec3(0, 0, 1).applyQuaternion(quat);
            (kit.box(
              pos.clone().addScaledVector(normal, -textCell * 0.8),
              [textCell * 13.6, textCell * 6.6, textCell * 0.6],
              palette[3],
              alpha,
              {
                q: quat,
              },
            ),
              kit.voxels(TIMES_TWO, pos, textCell, quat, [255, 70, 80], alpha, false, 1.6));
          }),
          after(kit, 4, () => {
            (impact(kit, to, palette, 1.5 * scale, dir, {
              cols: [palette[3], palette[0], [226, 40, 60]],
            }),
              kit.spikes(kit.feet(target), 8, (target.radius || 12) * 1.5, kit.H(target) * 0.9, [palette[3], palette[0], palette[1]], 36, {
                ring: true,
                lean: 1.2,
                wide: 0.34,
              }));
          }));
      });
    },
  },
  KICK_PALETTE = paletteOf('fighting');
/**
 * A pixel leg kicking along dir with its foot at pos, sized by scale: a main-coloured shin behind pos, then a light foot block and
 * a thin dark sole facing dir in front, both raised 2 × scale along the leg's up (see alongQuat).
 */
function drawLeg(kit, pos, dir, scale, palette, alpha = 1) {
  const quat = alongQuat(dir),
    up = vec3(0, 1, 0).applyQuaternion(quat);
  (kit.box(pos.clone().addScaledVector(dir, -9 * scale), [13 * scale, 4.6 * scale, 4.6 * scale], palette[0], alpha, {
    q: quat,
  }),
    kit.box(
      pos
        .clone()
        .addScaledVector(dir, -2 * scale)
        .addScaledVector(up, 2 * scale),
      [4.4 * scale, 9.5 * scale, 5.4 * scale],
      palette[1],
      alpha,
      {
        q: quat,
      },
    ),
    kit.box(
      pos
        .clone()
        .addScaledVector(dir, 0.6 * scale)
        .addScaledVector(up, 2 * scale),
      [1.6 * scale, 10.5 * scale, 6.2 * scale],
      palette[3],
      alpha,
      {
        q: quat,
      },
    ));
}
// Double Kick: while live, two legs at the user's feet kick forward by turns, each rising up to 13 units and reaching out to 1.6
// times the user's radius. Each hit: a big leg (larger on odd hits) kicks into the target's near side over 5 frames with a hot
// streak behind it, rising from below on even hits and coming down from above and the other side on odd ones; it recoils
// 6 units and fades out by frame 32. 4 frames in, a spikeBurst and an impact thrown along the kick. The move's own 2D lights and
// glowing particles are hidden.
const DOUBLE_KICK = {
    hideParticles: isGlowing,
    hideLights: () => true,
    frame(use, kit) {
      if (!use.live) return;
      const user = use.f,
        dir = aim(kit, user, use.t),
        side = perp(dir),
        scale = Math.max(0.7, Math.min(1, kit.H(user) / 44)),
        radius = user.radius || 12;
      for (const sign of [-1, 1]) {
        const lift = Math.max(0, Math.sin(use.age * 0.6 + (sign > 0 ? 0 : Math.PI))),
          legPos = kit
            .feet(user)
            .add(vec3(0, 4 + 9 * lift, 0))
            .addScaledVector(side, sign * radius * 0.9)
            .addScaledVector(dir, radius * (0.9 + 0.7 * lift));
        drawLeg(kit, legPos, vec3(dir.x, 0.25 * lift, dir.z).normalize(), scale, KICK_PALETTE, Math.min(1, use.age / 5));
      }
    },
    hit(use, kit, hit) {
      const palette = KICK_PALETTE,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        side = perp(dir),
        scale = sizeOf(kit, target),
        isOdd = hit.n % 2,
        point = near(kit, user, target, dir).add(vec3(0, (isOdd ? 0.16 : -0.12) * kit.H(target), 0)),
        seed = use.seed + hit.n * 131,
        kickDir = dir
          .clone()
          .addScaledVector(side, isOdd ? -0.55 : 0.55)
          .add(vec3(0, isOdd ? -0.4 : 0.45, 0))
          .normalize(),
        from = point.clone().addScaledVector(kickDir, -52 * scale),
        legScale = (isOdd ? 2.3 : 2) * scale;
      (kit.spawn(32, (progress, age) => {
        const travel = Math.min(1, age / 5),
          legPos = from
            .clone()
            .lerp(point, easeOut(travel))
            .addScaledVector(kickDir, age > 5 ? -6 * ease((age - 5) / 16) : 0),
          alpha = age > 24 ? 1 - (age - 24) / 8 : 1;
        (drawLeg(kit, legPos, kickDir, legScale, palette, alpha),
          kit.bar(from, legPos, 4 * legScale * (1 - travel), palette[2], 0.5 * (1 - travel), true));
      }),
        after(kit, 4, () => {
          (spikeBurst(kit, point, facing(dir), 14 * legScale, palette, 9, 7, seed), impact(kit, point, palette, 0.8 * legScale, kickDir));
        }));
    },
  },
  // Dark purple (Throat Chop, Foul Play).
  DARK_PALETTE = [
    [60, 40, 84],
    [128, 86, 168],
    [222, 150, 255],
    [20, 10, 34],
  ],
  // Throat Chop: while live and before the first hit, a flat dark hand with a pale edge is held level at the user's front, bobbing,
  // in a faint glow. Each hit: a dark slash with a purple edge sweeps around the target at throat height (0.7 of its height),
  // centred on the side that faces the user and turning the other way on odd hits, while a light hand swings along it over 8
  // frames; 2 frames in, an impact and a spikeBurst there. On the first hit a white music note also rises over the target's head
  // for 40 frames, and from frame 5 a red bar grows across it.
  THROAT_CHOP = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const user = use.f,
        dir = aim(kit, user, use.t),
        quat = alongQuat(dir),
        handPos = kit.front(user, 1.2).add(vec3(0, kit.H(user) * 0.2 + 2 * Math.sin(use.age * 0.5), 0));
      (kit.box(handPos, [10, 2.8, 6], DARK_PALETTE[0], 1, {
        q: quat,
      }),
        kit.box(handPos.clone().addScaledVector(dir, 5), [1.4, 3.2, 6.4], DARK_PALETTE[2], 1, {
          q: quat,
        }),
        kit.glow(handPos, 8, DARK_PALETTE[1], 0.3));
    },
    hit(use, kit, hit) {
      const palette = DARK_PALETTE,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        height = kit.H(target),
        radius = (target.radius || 12) * 1.15 + 4,
        throat = kit.feet(target).add(vec3(0, height * 0.7, 0)),
        direction = hit.n % 2 ? -1 : 1,
        // The angle (in the ground plane) from the target toward the user.
        backAngle = Math.atan2(-dir.z, -dir.x),
        front = throat.clone().addScaledVector(dir, -radius);
      if (
        (sweepAround(kit, throat, radius * 1.1, backAngle, 1.8, radius * 0.7, palette[3], [176, 96, 236], 13, direction),
        kit.spawn(8, (progress) => {
          const angle = backAngle + direction * (-1.7 + 3.4 * easeOut(progress * 1.5)),
            handPos = vec3(throat.x + Math.cos(angle) * radius * 1.1, throat.y, throat.z + Math.sin(angle) * radius * 1.1),
            tangent = vec3(-Math.sin(angle) * direction, 0, Math.cos(angle) * direction);
          kit.box(handPos, [15 * scale, 4 * scale, 9 * scale], palette[1], 1 - progress * progress, {
            q: alongQuat(tangent),
          });
        }),
        after(kit, 2, () => {
          (impact(kit, front, palette, 0.9 * scale, dir),
            spikeBurst(kit, front, facing(dir), 12 * scale, [palette[1], palette[2]], 8, 6, use.seed + hit.n));
        }),
        hit.n === 0)
      ) {
        const noteQuat = show(dir);
        kit.spawn(40, (progress, age) => {
          const notePos = kit.feet(target).add(vec3(0, height + 10 + 8 * easeOut(progress), 0)),
            alpha = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1,
            cell = 2.8 * scale;
          if ((kit.voxels('note', notePos, cell, noteQuat, [240, 236, 250], alpha, false, 1.4), age > 5)) {
            const across = vec3(1, 0, 0).applyQuaternion(noteQuat),
              reach = Math.min(1, (age - 5) / 4) * cell * 4;
            kit.bar(
              notePos
                .clone()
                .addScaledVector(across, -reach)
                .add(vec3(0, reach, 0)),
              notePos
                .clone()
                .addScaledVector(across, reach)
                .add(vec3(0, -reach, 0)),
              cell * 0.9,
              [230, 40, 60],
              alpha,
            );
          }
        });
      }
    },
  },
  SHADOW_PALETTE = [
    [58, 32, 120],
    [124, 88, 220],
    [196, 160, 255],
    [22, 10, 48],
  ],
  // Shadow Claw: while live and before the first hit, three dark claws with pale tips reach forward and down from a dark paw at
  // the user's front, flexing, and a ring pulses out at its feet every 20 frames. Each hit: three dark claw marks with pale edges
  // slash across the target's near side for 18 frames (rolled and tilted the other way on odd hits); 2 frames in, an impact, dark
  // puffs and a dark pool that spreads at the target's feet and fades over 26 frames.
  SHADOW_CLAW = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const user = use.f,
        dir = aim(kit, user, use.t),
        side = perp(dir),
        pawPos = kit.front(user, 1.3),
        scale = Math.max(0.8, Math.min(1.4, kit.H(user) / 40)),
        flex = 0.5 + 0.5 * Math.sin(use.age * 0.5);
      for (let i = -1; i <= 1; i++) {
        const clawDir = vec3(dir.x + side.x * i * 0.3, -0.5 + 0.3 * flex, dir.z + side.z * i * 0.3).normalize(),
          clawPos = pawPos
            .clone()
            .addScaledVector(side, i * 4.5 * scale)
            .add(vec3(0, 5 * scale, 0));
        (kit.spike(clawPos, 11 * scale, 4 * scale, SHADOW_PALETTE[3], 1, {
          dir: clawDir,
        }),
          kit.spike(clawPos.clone().addScaledVector(clawDir, 5 * scale), 6.5 * scale, 2.6 * scale, SHADOW_PALETTE[2], 1, {
            dir: clawDir,
          }));
      }
      kit.ball(
        pawPos
          .clone()
          .add(vec3(0, 6 * scale, 0))
          .addScaledVector(dir, -3 * scale),
        5 * scale,
        SHADOW_PALETTE[0],
        0.95,
        {
          yaw: use.age * 0.2,
        },
      );
      const feet = kit.feet(user),
        pulse = (use.age * 0.05) % 1;
      kit.ring(vec3(feet.x, 0.8, feet.z), (user.radius || 12) * (0.8 + pulse), 2.6, SHADOW_PALETTE[1], 0.7 * (1 - pulse), false);
    },
    hit(use, kit, hit) {
      const palette = SHADOW_PALETTE,
        target = hit.t,
        dir = aim(kit, use.f, target),
        point = kit.body(target).addScaledVector(dir, -(target.radius || 12) * 0.7),
        scale = sizeOf(kit, target),
        isOdd = hit.n % 2;
      (clawMarks(kit, point, dir, kit.H(target) * 0.7, [palette[3], palette[2]], isOdd ? 2.3 : 0.7, 3, 18, isOdd ? -0.5 : 0.5),
        after(kit, 2, () => {
          (impact(kit, point, palette, 1 * scale, dir, {
            cols: [palette[3], palette[0], palette[1]],
          }),
            kit.puffs(point, 5, 4.5 * scale, palette[3], 30, 9, 0.5));
          const feet = kit.feet(target);
          kit.spawn(26, (progress) =>
            drawPool(
              kit,
              feet,
              (target.radius || 12) * (1 + 0.8 * easeOut(progress)),
              palette[3],
              palette[1],
              0.9 * (1 - progress * progress),
            ),
          );
        }));
    },
  },
  // The white of teeth, and Poison Fang's purple.
  FANG_WHITE = [250, 246, 232],
  POISON_PALETTE = [
    [168, 64, 190],
    [214, 130, 236],
    [246, 214, 255],
    [92, 28, 110],
  ],
  // Poison Fang: while live and before the first hit, a small mouth at the user's front opens and closes: two long upper fangs
  // with drops of venom running down from them and two short lower ones, in a purple glow. Each hit: a big pair of jaws (a dark
  // upper and a purple lower gum with white teeth, two long fangs dripping venom on the upper one) snaps shut on the target's near
  // side within about 6 frames and fades over the last quarter of 28; 5 frames in, an impact, and for 44 frames a purple pool
  // spreads at the target's feet with seven bubbles rising from it.
  POISON_FANG = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const user = use.f,
        mouthPos = kit.front(user, 1.3),
        dir = aim(kit, user, use.t),
        side = perp(dir),
        gape = 3 + 3 * Math.abs(Math.sin(use.age * 0.35));
      for (const sign of [-1, 1])
        (kit.spike(
          mouthPos
            .clone()
            .addScaledVector(side, sign * 4)
            .add(vec3(0, gape + 9, 0)),
          9,
          3.6,
          FANG_WHITE,
          1,
          {
            dir: DOWN,
          },
        ),
          kit.spike(
            mouthPos
              .clone()
              .addScaledVector(side, sign * 3)
              .add(vec3(0, -gape - 4, 0)),
            4,
            3,
            FANG_WHITE,
            1,
            {
              dir: UP,
            },
          ),
          kit.box(
            mouthPos
              .clone()
              .addScaledVector(side, sign * 4)
              .add(vec3(0, gape - 2 - ((use.age * 0.9 + sign * 3) % 9), 0)),
            1.8,
            POISON_PALETTE[1],
            1,
          ));
      kit.glow(mouthPos, 9, POISON_PALETTE[0], 0.3);
    },
    hit(use, kit, hit) {
      const palette = POISON_PALETTE,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        quat = facing(dir),
        scale = sizeOf(kit, target),
        point = near(kit, user, target, dir).addScaledVector(dir, -4),
        jawSize = kit.H(target) * 0.62,
        across = vec3(1, 0, 0).applyQuaternion(quat),
        toothCount = 5,
        toothWidth = jawSize * 0.42,
        seed = use.seed + hit.n * 17;
      (kit.spawn(28, (progress, age) => {
        const bite = easeOut(Math.min(1, progress * 4.5)),
          gap = jawSize * 1.5 * (1 - bite),
          alpha = progress > 0.75 ? 1 - (progress - 0.75) / 0.25 : 1;
        // jaw 1 is the upper jaw (teeth point down), -1 the lower; the lower one has no middle tooth.
        for (const jaw of [1, -1]) {
          kit.box(
            point.clone().add(vec3(0, jaw * (gap + jawSize * 0.95), 0)),
            [toothWidth * toothCount * 1.05, jawSize * 0.36, toothWidth * 1.3],
            jaw > 0 ? palette[3] : palette[0],
            alpha,
            {
              q: quat,
            },
          );
          for (let i = 0; i < toothCount; i++) {
            const fromMiddle = Math.abs(i - (toothCount - 1) / 2),
              isFang = jaw > 0 && fromMiddle === 1,
              toothLength = jawSize * (isFang ? 1.5 : 0.5),
              offset = (i - (toothCount - 1) / 2) * toothWidth * 1.05;
            (jaw < 0 && fromMiddle === 0) ||
              (kit.spike(
                point
                  .clone()
                  .addScaledVector(across, offset)
                  .add(vec3(0, jaw * (gap + jawSize * 0.8), 0)),
                toothLength,
                toothWidth * (isFang ? 1.25 : 1),
                FANG_WHITE,
                alpha,
                {
                  dir: jaw > 0 ? DOWN : UP,
                },
              ),
              isFang &&
                kit.box(
                  point
                    .clone()
                    .addScaledVector(across, offset)
                    .add(vec3(0, gap + jawSize * 0.8 - toothLength - ((age * 1.6 + i * 4) % (jawSize * 0.9)), 0)),
                  2.6 * scale,
                  palette[1],
                  alpha,
                ));
          }
        }
      }),
        after(kit, 5, () => {
          impact(kit, point, palette, 0.9 * scale, dir);
          const feet = kit.feet(target),
            radius = target.radius || 12;
          kit.spawn(44, (progress, age) => {
            drawPool(
              kit,
              feet,
              radius * (0.8 + 0.7 * easeOut(progress * 2)),
              palette[3],
              palette[1],
              progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1,
            );
            for (let i = 0; i < 7; i++) {
              const rand = kit.rnd(seed, i),
                rise = (progress * 1.6 + rand) % 1,
                angle = i * 0.9 + rand * 3,
                distance = radius * (0.5 + 0.9 * kit.rnd(seed, i + 20));
              kit.ball(
                vec3(feet.x + Math.cos(angle) * distance, 1 + rise * kit.H(target) * 0.9, feet.z + Math.sin(angle) * distance),
                (1.6 + 2.4 * rise) * scale,
                i % 2 ? palette[0] : palette[1],
                (1 - rise * rise) * (1 - progress * progress),
                {
                  yaw: i,
                },
              );
            }
          });
        }));
    },
  },
  // Foul Play: while live, a dark pool spreads under the target over 12 frames with six dark cubes rising from it, and a smaller
  // one lies under the user while it is near the ground. Each hit: a dark slash with a purple edge sweeps around the target's far
  // side (the other way on odd hits) and a ring of dark spikes leaning in rises at its feet; for 34 frames a shadow figure rises
  // behind the target over 6 frames (dark legs, a purple chest, a dark head with two spikes on top and red eyes facing the
  // target), leans over it and, from frame 3, reaches its arms over the target to grab its sides with three claws on each hand;
  // over the last 28% it sinks to half height and fades. 2 frames in, an impact on the target's far side thrown back toward the
  // user, and a spikeBurst there. The move's own 2D lights are hidden.
  FOUL_PLAY = {
    hideParticles: isBigGlow,
    hideLights: () => true,
    frame(use, kit) {
      if (!use.live) return;
      const target = use.t,
        user = use.f,
        feet = kit.feet(target),
        radius = (target.radius || 12) * 1.5,
        alpha = Math.min(1, use.age / 12),
        frame = kit.frame;
      drawPool(kit, feet, radius * (0.6 + 0.4 * alpha) + Math.sin(frame * 0.3), DARK_PALETTE[3], DARK_PALETTE[1], 0.92 * alpha);
      for (let i = 0; i < 6; i++) {
        const rand = kit.rnd(use.seed, i),
          rise = (use.age * (0.7 + rand) + rand * 20) % 20,
          angle = i * 1.05 + frame * 0.04;
        kit.box(
          vec3(feet.x + Math.cos(angle) * radius * 0.7, 1 + rise, feet.z + Math.sin(angle) * radius * 0.7),
          2.6 * (1 - rise / 20) + 0.6,
          i % 2 ? DARK_PALETTE[0] : DARK_PALETTE[3],
          alpha,
        );
      }
      const userFeet = kit.feet(user);
      (user.z || 0) < 4 && drawPool(kit, userFeet, (user.radius || 12) * 1.1, DARK_PALETTE[3], DARK_PALETTE[0], 0.7 * alpha);
    },
    hit(use, kit, hit) {
      const palette = DARK_PALETTE,
        target = hit.t,
        dir = aim(kit, use.f, target),
        scale = sizeOf(kit, target),
        radius = (target.radius || 12) * 1.25 + 4,
        body = kit.body(target),
        // The target's far side, seen from the user.
        backPoint = body.clone().addScaledVector(dir, radius * 0.8),
        feet = kit.feet(target),
        height = kit.H(target);
      (sweepAround(
        kit,
        body,
        radius * 1.1,
        Math.atan2(dir.z, dir.x),
        1.9,
        height * 0.6,
        palette[3],
        [176, 96, 236],
        13,
        hit.n % 2 ? -1 : 1,
      ),
        kit.spikes(feet, 7, radius * 1.1, height * 0.9, [palette[3], palette[0], palette[1]], 30, {
          ring: true,
          lean: -0.5,
          wide: 0.3,
        }));
      const side = perp(dir),
        // Where the shadow figure stands, behind the target.
        base = vec3(feet.x, 0, feet.z).addScaledVector(dir, radius * 1.25),
        yaw = Math.atan2(-dir.z, dir.x),
        eyeRed = [255, 60, 70];
      (kit.spawn(34, (progress, age) => {
        const rise = easeOut(age / 6),
          alpha = progress > 0.72 ? 1 - (progress - 0.72) / 0.28 : 1,
          figureHeight = Math.min(height * 1.3 + 12, 74) * rise * (progress > 0.72 ? 1 - (0.5 * (progress - 0.72)) / 0.28 : 1),
          width = radius * 1.5,
          // Negative: the figure's chest and head lean back along dir, toward the target.
          lean = -Math.min(1, age / 9) * radius * 0.5;
        (kit.box(vec3(base.x, figureHeight * 0.3, base.z), [radius * 0.9, figureHeight * 0.6, width * 1.15], palette[3], alpha, {
          yaw: yaw,
        }),
          kit.box(
            vec3(base.x, figureHeight * 0.72, base.z).addScaledVector(dir, lean * 0.5),
            [radius * 0.9, figureHeight * 0.3, width],
            palette[0],
            alpha,
            {
              yaw: yaw,
            },
          ));
        const headPos = vec3(base.x, figureHeight * 0.95, base.z).addScaledVector(dir, lean);
        kit.box(headPos, [radius, figureHeight * 0.24, width * 0.8], palette[3], alpha, {
          yaw: yaw,
        });
        for (const sign of [-1, 1])
          (kit.spike(
            headPos
              .clone()
              .addScaledVector(side, sign * width * 0.3)
              .add(vec3(0, figureHeight * 0.1, 0)),
            figureHeight * 0.2,
            width * 0.26,
            palette[3],
            alpha,
          ),
            kit.box(
              headPos
                .clone()
                .addScaledVector(side, sign * width * 0.2)
                .addScaledVector(dir, -radius * 0.52),
              [1.6, 3.4 * scale, 4.4 * scale],
              eyeRed,
              alpha,
              {
                yaw: yaw,
              },
            ));
        const reach = easeOut((age - 3) / 6);
        for (const sign of [-1, 1]) {
          const shoulder = vec3(base.x, figureHeight * 0.74, base.z).addScaledVector(side, sign * width * 0.62),
            hand = shoulder
              .clone()
              .lerp(
                body
                  .clone()
                  .addScaledVector(side, sign * radius * 0.55)
                  .add(vec3(0, height * 0.3, 0)),
                reach,
              )
              .add(vec3(0, (1 - reach) * height * 0.5, 0));
          kit.bar(shoulder, hand, 5 * scale, palette[3], alpha);
          for (let j = -1; j <= 1; j++)
            kit.spike(hand.clone().addScaledVector(side, j * 3 * scale), 9 * scale, 3.4 * scale, j ? palette[1] : [176, 96, 236], alpha, {
              dir: vec3(-dir.x * 0.7, -0.7, -dir.z * 0.7).normalize(),
            });
        }
      }),
        after(kit, 2, () => {
          (impact(kit, backPoint, palette, 1 * scale, dir.clone().negate(), {
            cols: [palette[3], palette[0], palette[1]],
          }),
            spikeBurst(kit, backPoint, facing(dir), 12 * scale, [palette[1], palette[2]], 8, 6, use.seed + hit.n));
        }));
    },
  },
  // Crabhammer's crab red, and the water palette.
  CRAB_PALETTE = [
    [226, 84, 50],
    [255, 150, 96],
    [255, 232, 200],
    [150, 40, 30],
  ],
  WATER = paletteOf('water');
/**
 * A crab pincer pointing along dir with its tips near pos, sized by scale (see alongQuat): a dark arm, a main palm with a light top,
 * a main upper jaw with a light tip spike and a light lower jaw with a hot tip spike, the tips bent toward each other. open (0–1)
 * lifts the upper jaw by 5 and drops the lower one by 3 (× scale).
 */
function drawPincer(kit, pos, dir, scale, palette, open = 0, alpha = 1) {
  const quat = alongQuat(dir),
    upDir = vec3(0, 1, 0).applyQuaternion(quat),
    point = (along, rise) =>
      pos
        .clone()
        .addScaledVector(dir, along * scale)
        .addScaledVector(upDir, rise * scale);
  (kit.box(point(-30, 0), [14 * scale, 7 * scale, 7 * scale], palette[3], alpha, {
    q: quat,
  }),
    kit.box(point(-17, 0), [15 * scale, 15 * scale, 10 * scale], palette[0], alpha, {
      q: quat,
    }),
    kit.box(point(-17, 5), [11 * scale, 4 * scale, 10.6 * scale], palette[1], alpha, {
      q: quat,
    }),
    kit.box(point(-6, 4 + open * 5), [12 * scale, 6.5 * scale, 9 * scale], palette[0], alpha, {
      q: quat,
    }),
    kit.spike(point(-1, 5.5 + open * 5), 9 * scale, 6 * scale, palette[1], alpha, {
      dir: dir.clone().addScaledVector(upDir, -0.45).normalize(),
    }),
    kit.box(point(-7, -4 - open * 3), [9 * scale, 4 * scale, 7.5 * scale], palette[1], alpha, {
      q: quat,
    }),
    kit.spike(point(-3, -4.5 - open * 3), 7 * scale, 4.4 * scale, palette[2], alpha, {
      dir: dir.clone().addScaledVector(upDir, 0.35).normalize(),
    }));
}
// Crabhammer: while live and before the first hit, a crab pincer is held up over the user's head, pointing up and a little
// forward and snapping open and shut, while five water cubes rise under it and fade. Each hit: a pincer swings down on the top of
// the target from up, back and to one side over 6 frames (speeding up and closing as it comes) with a water streak, snaps a few
// times between frames 8 and 20 and fades out by frame 40; 4 frames in, a water impact on the target's far side, a water pillar
// beyond it, a splash of water and white cubes, two shock rings 4 frames apart and a ring of water spikes at its feet. The move's
// own 2D lights are hidden.
const CRABHAMMER = {
    hideParticles: isBigGlow,
    hideLights: () => true,
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const user = use.f,
        dir = aim(kit, user, use.t),
        height = kit.H(user),
        scale = Math.max(0.5, Math.min(0.9, height / 50)),
        pincerPos = kit
          .feet(user)
          .add(vec3(0, height * 1.25 + 8 * scale, 0))
          .addScaledVector(dir, (user.radius || 12) * 0.8);
      drawPincer(
        kit,
        pincerPos,
        vec3(dir.x * 0.5, 0.86, dir.z * 0.5).normalize(),
        scale,
        CRAB_PALETTE,
        0.5 + 0.5 * Math.sin(use.age * 0.6),
        Math.min(1, use.age / 5),
      );
      for (let i = 0; i < 5; i++) {
        const angle = i * 1.257 + use.age * 0.2,
          rise = (use.age * 1.2 + i * 7) % 30;
        kit.box(
          vec3(pincerPos.x + Math.cos(angle) * 9, pincerPos.y - 26 + rise, pincerPos.z + Math.sin(angle) * 9),
          2.4,
          WATER[i % 2],
          1 - rise / 30,
        );
      }
    },
    hit(use, kit, hit) {
      const target = hit.t,
        user = use.f,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target) * 1.15,
        height = kit.H(target),
        strikePos = kit
          .feet(target)
          .add(vec3(0, height * 0.9, 0))
          .addScaledVector(dir, -(target.radius || 12) * 0.3),
        side = perp(dir),
        swingDir = vec3(dir.x * 0.7, -0.5, dir.z * 0.7)
          .addScaledVector(side, 0.5)
          .normalize(),
        from = strikePos.clone().addScaledVector(swingDir, -40 * scale),
        feet = kit.feet(target),
        water = WATER;
      (kit.spawn(40, (progress, age) => {
        const travel = Math.min(1, age / 6),
          pos = from.clone().lerp(strikePos, travel * travel),
          alpha = age > 32 ? 1 - (age - 32) / 8 : 1;
        (drawPincer(
          kit,
          pos,
          swingDir,
          scale,
          CRAB_PALETTE,
          0.9 * (1 - travel) + (age > 8 && age < 20 ? 0.25 * Math.abs(Math.sin((age - 8) * 0.52)) : 0),
          alpha,
        ),
          kit.bar(from, pos, 5 * scale * (1 - travel), water[1], 0.5 * (1 - travel), true));
      }),
        after(kit, 4, () => {
          (impact(kit, kit.body(target).addScaledVector(dir, (target.radius || 12) * 0.9), water, 1.2 * scale, swingDir),
            kit.pillar(feet.clone().addScaledVector(dir, (target.radius || 12) * 1.2), 7 * scale, height * 1.5, water[0], 16, false),
            kit.burst(feet.clone().setY(height * 0.4), 18, 4, [water[0], water[1], [240, 250, 255]], 34, {
              size: 3.4 * scale,
              up: 1.3,
              grav: 0.2,
            }));
          for (let i = 0; i < 2; i++)
            after(kit, i * 4, () => kit.shock(feet.clone().setY(0.8), 6, 48 * scale, i ? [240, 250, 255] : water[1], 20, 4.5, false));
          kit.spikes(feet, 8, (target.radius || 12) * 1.5, height * 0.8, [water[0], water[1], water[3]], 18, {
            ring: true,
            lean: 1.3,
            wide: 0.34,
          });
        }));
    },
  },
  // Ancient Power's rock, and the amber of its glints.
  ROCK_PALETTE = [
    [150, 128, 96],
    [196, 176, 140],
    [240, 230, 208],
    [92, 76, 54],
  ],
  AMBER = [255, 206, 110];
/** A rock at pos: a main ball of size with three boxes on it (dark, light, dark), all turned by spin. */
function drawRock(kit, pos, size, spin, palette, alpha = 1) {
  (kit.ball(pos, size, palette[0], alpha, {
    yaw: spin * 0.2,
    pitch: spin * 0.13,
  }),
    kit.box(pos.clone().add(vec3(size * 0.45, size * 0.35, 0)), size * 0.85, palette[3], alpha, {
      yaw: spin * 0.2,
      pitch: 0.5,
    }),
    kit.box(pos.clone().add(vec3(-size * 0.4, -size * 0.3, size * 0.4)), size * 0.75, palette[1], alpha, {
      yaw: -spin * 0.2,
    }),
    kit.box(pos.clone().add(vec3(0, size * 0.15, -size * 0.5)), size * 0.7, palette[3], alpha, {
      yaw: spin * 0.1,
      roll: 0.6,
    }));
}
// Ancient Power: while live, five rocks circle the user, rising from 0.15 to 0.75 of its height over 18 frames and bobbing, each
// with a spinning amber cube above it, over a solid amber ring on the ground, while six cubes climb at the edge and shrink. One
// rock leaves the circle for each hit so far. Each hit: a rock from the circle (the hit's slot) arcs over 6 frames, 16 units up
// at the middle, to a seeded point on the target's body, dropping shrinking cubes (amber, then pale rock) behind it; 6 frames in,
// an impact of rock cubes, dust and an additive amber burst.
const ANCIENT_POWER = {
    hideParticles: isGlowing,
    frame(use, kit) {
      if (!use.live) return;
      const user = use.f,
        feet = kit.feet(user),
        height = kit.H(user),
        orbit = (user.radius || 12) * 1.6 + 12,
        alpha = Math.min(1, use.age / 8),
        frame = kit.frame,
        rise = easeOut(use.age / 18);
      for (let i = 0; i < 5; i++) {
        // Rock i has been thrown once there are more than i hits.
        if (i < use.hits.length) continue;
        const angle = use.age * 0.11 + (i * TAU) / 5,
          rockPos = vec3(
            feet.x + Math.cos(angle) * orbit,
            feet.y + height * (0.15 + 0.6 * rise) + Math.sin(use.age * 0.15 + i * 2) * 3,
            feet.z + Math.sin(angle) * orbit,
          );
        (drawRock(kit, rockPos, 7 + (i % 2) * 1.6, frame + i * 9, ROCK_PALETTE, alpha),
          kit.box(rockPos.clone().add(vec3(0, 9.5 + (i % 2) * 1.6, 0)), 2.6, AMBER, alpha, {
            yaw: frame * 0.3,
            pitch: 0.78,
          }));
      }
      fullCircle(kit, vec3(feet.x, 1.2, feet.z), LAY_FLAT, orbit * 1.15, 2.4, AMBER, 0.85 * alpha, false, 10);
      for (let i = 0; i < 6; i++) {
        const rand = kit.rnd(use.seed, i),
          climb = (use.age * (0.6 + rand) + rand * 26) % 26,
          angle = i * 1.05 + rand;
        kit.box(
          vec3(feet.x + Math.cos(angle) * orbit * 1.1, 1 + climb, feet.z + Math.sin(angle) * orbit * 1.1),
          2 * (1 - climb / 26) + 0.5,
          i % 2 ? ROCK_PALETTE[1] : AMBER,
          alpha,
        );
      }
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        seed = use.seed + hit.n * 37,
        point = kit.body(target).add(vec3(kit.srnd(seed, 4) * 5, kit.srnd(seed, 5) * 6, kit.srnd(seed, 6) * 5)),
        angle = use.age * 0.11 + ((hit.n % 5) * TAU) / 5,
        orbit = (user.radius || 12) * 1.6 + 12,
        from = kit.feet(user).add(vec3(Math.cos(angle) * orbit, kit.H(user) * 0.75, Math.sin(angle) * orbit)),
        peak = from
          .clone()
          .lerp(point, 0.5)
          .add(vec3(0, 16, 0));
      // A quadratic curve from the circle over peak to the target.
      (kit.spawn(6, (progress, age) => {
        const pos = from.clone().lerp(peak, progress).lerp(peak.clone().lerp(point, progress), progress);
        drawRock(kit, pos, 9 * scale, kit.frame * 2, ROCK_PALETTE);
        const trailPos = pos.clone();
        kit.spawn(10, (fade) =>
          kit.box(trailPos, 6 * scale * (1 - fade), fade < 0.4 ? AMBER : ROCK_PALETTE[1], 0.9 * (1 - fade), {
            yaw: fade * 3,
          }),
        );
      }),
        after(kit, 6, () => {
          (impact(kit, point, ROCK_PALETTE, 1 * scale, dir, {
            cols: [ROCK_PALETTE[0], ROCK_PALETTE[3], ROCK_PALETTE[1]],
          }),
            kit.puffs(point, 4, 4.5 * scale, [170, 150, 120], 28, 8),
            kit.burst(point, 5, 2.6, [AMBER], 20, {
              size: 2,
              add: true,
            }));
        }));
    },
  },
  BOULDER_PALETTE = [
    [128, 106, 84],
    [176, 152, 120],
    [226, 208, 180],
    [74, 58, 46],
  ],
  // Rock Wrecker (orb, radius 15): a big rock with two more boxes on it. While charging, nine rock cubes spiral up from the ground
  // into it; in flight, a cube (dark and light by turns) drops from under it each frame, falling and shrinking over 16 frames.
  // Each hit: a solid pop, a big burst of rock cubes thrown away from the user and a light one, the ground bursting under the
  // target (groundBurst in the rock colours), dust and a pale flash.
  ROCK_WRECKER = orb({
    colors: BOULDER_PALETTE,
    r: 15,
    ball(kit, pos, size, frame, palette) {
      (drawRock(kit, pos, size, frame * 0.6, palette),
        kit.box(pos.clone().add(vec3(-size * 0.5, size * 0.45, -size * 0.3)), size * 0.7, palette[1], 1, {
          yaw: frame * 0.12,
          pitch: 0.4,
        }),
        kit.box(pos.clone().add(vec3(size * 0.2, -size * 0.55, -size * 0.2)), size * 0.8, palette[0], 1, {
          yaw: -frame * 0.12,
          roll: 0.5,
        }));
    },
    charge(kit, pos, size, frame, palette, use) {
      for (let i = 0; i < 9; i++) {
        const phase = (frame * 0.045 + i / 9) % 1,
          angle = i * 2.4 + frame * 0.05,
          orbit = size * (3.6 - 2.7 * phase);
        kit.box(
          vec3(
            pos.x + Math.cos(angle) * orbit,
            Math.max(1.5, pos.y * (0.1 + 0.9 * phase) + Math.sin(i) * 3),
            pos.z + Math.sin(angle) * orbit,
          ),
          2.4 + 2.4 * kit.rnd(use.seed, i),
          palette[i % 3 === 0 ? 3 : i % 3 === 1 ? 0 : 1],
          1,
          {
            yaw: angle,
            pitch: frame * 0.1,
          },
        );
      }
    },
    trail(kit, pos, size, frame, palette) {
      const dropPos = pos.clone().add(vec3(0, -size * 0.3, 0));
      kit.spawn(16, (progress, age) =>
        kit.box(
          vec3(dropPos.x, dropPos.y - age * 0.5, dropPos.z),
          size * 0.5 * (1 - progress),
          frame % 2 ? palette[3] : palette[1],
          0.9 * (1 - progress),
          {
            yaw: progress * 3 + frame,
          },
        ),
      );
    },
    hit(use, kit, hit, palette, body, dir, scale) {
      const target = hit.t,
        feet = kit.feet(target);
      (kit.pop(body, 15 * scale, palette[0], 9, false),
        kit.burst(body, 20, 4.6, [palette[0], palette[3], palette[1]], 40, {
          size: 6 * scale,
          dir: dir,
          spread: 1,
          up: 0.5,
          grav: 0.22,
        }),
        kit.burst(body, 12, 3, [palette[1], palette[2]], 30, {
          size: 3 * scale,
          up: 0.9,
        }),
        groundBurst(kit, feet, 1.1 * scale, [palette[0], palette[3], palette[1]]),
        kit.puffs(body, 8, 7 * scale, [160, 140, 116], 40, 16, 0.4),
        kit.flash(body, 18 * scale, [255, 226, 170], 6, 0.4));
    },
  }),
  ENERGY_PALETTE = [
    [70, 190, 60],
    [160, 236, 96],
    [236, 255, 190],
    [28, 110, 40],
  ],
  // Energy Ball (orb, radius 8.5, green): a green ball with four light and hot cubes turning on it, two solid tilted rings
  // spinning around it and a glow. In flight, a leaf is left near it each frame that drifts down and fades over 16 frames. Each
  // hit: an impact, seven leaves that fly out from the target's body and spin for 24 frames, and a ring of green spikes at its
  // feet.
  ENERGY_BALL = orb({
    colors: ENERGY_PALETTE,
    r: 8.5,
    ball(kit, pos, size, frame, palette) {
      kit.ball(pos, size, palette[0], 1, {
        yaw: frame * 0.2,
      });
      for (let i = 0; i < 4; i++) {
        const angle = frame * 0.2 + i * 1.57,
          elevation = i * 1.1 - 1;
        kit.box(
          pos
            .clone()
            .add(
              vec3(Math.cos(angle) * Math.cos(elevation), Math.sin(elevation), Math.sin(angle) * Math.cos(elevation)).multiplyScalar(
                size * 0.8,
              ),
            ),
          size * 0.5,
          palette[i % 2 ? 1 : 2],
          1,
          {
            yaw: angle,
          },
        );
      }
      (fullCircle(kit, pos, yawQuat(frame * 0.15).multiply(pitchQuat(0.6)), size * 1.35, 2.6, palette[3], 1, false, 8),
        fullCircle(kit, pos, yawQuat(-frame * 0.12 + 1).multiply(pitchQuat(-0.9)), size * 1.5, 2.2, palette[1], 1, false, 8),
        kit.glow(pos, size * 2, palette[0], 0.25));
    },
    trail(kit, pos, size, frame, palette, use, dir) {
      const leafPos = pos.clone().add(vec3(0, kit.srnd(frame, 1) * size * 0.6, 0)),
        quat = roll(show(dir), frame);
      kit.spawn(16, (progress, age) =>
        kit.voxels(
          'leaf',
          vec3(leafPos.x, leafPos.y - age * 0.3, leafPos.z),
          1.3 * (1 - progress * 0.5),
          quat,
          frame % 2 ? palette[1] : palette[0],
          1 - progress * progress,
          false,
          1,
        ),
      );
    },
    hit(use, kit, hit, palette, body, dir, scale) {
      const target = hit.t,
        quat = show(dir);
      (impact(kit, body, palette, 1.3 * scale, dir),
        kit.spawn(24, (progress, age, seed) => {
          for (let i = 0; i < 7; i++) {
            const angle = i * 0.9 + kit.rnd(seed, i),
              distance = (8 + 26 * easeOut(progress)) * scale;
            kit.voxels(
              'leaf',
              body
                .clone()
                .add(vec3(Math.cos(angle) * distance, Math.sin(angle * 1.7) * distance * 0.5 + 8 * progress, Math.sin(angle) * distance)),
              1.5 * scale,
              roll(quat, angle + age * 0.2),
              i % 2 ? palette[1] : palette[0],
              1 - progress * progress,
              false,
              1,
            );
          }
        }),
        kit.spikes(kit.feet(target), 6, (target.radius || 12) * 1.3, kit.H(target) * 0.6, [palette[0], palette[3], palette[1]], 30, {
          ring: true,
          lean: 1,
          wide: 0.26,
        }));
    },
  }),
  MUD_PALETTE = [
    [124, 86, 50],
    [170, 128, 80],
    [214, 184, 136],
    [78, 50, 28],
  ];
/**
 * Mud splashing on the ground under pos: a dark pool with a main rim that spreads over the first third of 50 frames and fades over
 * the last 30%, a burst of mud cubes (sized by scale) and a ring of low, wide mud spikes radius across (kit.spikes, 22 frames).
 */
function mudSplash(kit, pos, palette, scale, radius) {
  const ground = vec3(pos.x, 0, pos.z);
  (kit.spawn(50, (progress) =>
    drawPool(
      kit,
      ground,
      radius * (0.5 + 0.7 * easeOut(progress * 3)),
      palette[3],
      palette[0],
      progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1,
    ),
  ),
    kit.burst(vec3(pos.x, 4, pos.z), 14, 3.4, [palette[0], palette[1], palette[3]], 34, {
      size: 3.6 * scale,
      up: 1.2,
      grav: 0.22,
    }),
    kit.spikes(ground, 7, radius, 9 * scale, [palette[0], palette[3], palette[1]], 22, {
      ring: true,
      lean: 2,
      wide: 0.6,
    }));
}
// Mud Bomb (orb, radius 8.5): a wobbling mud ball with a light and a dark lump on it. In flight, every other frame a mud drop
// falls from under it to the ground over 14 frames. Each hit: a solid pop, a burst of mud thrown away from the user and a
// mudSplash at the target's feet. A ball lost in flight pops and splashes where it was.
const MUD_BOMB = orb({
    colors: MUD_PALETTE,
    r: 8.5,
    ball(kit, pos, size, frame, palette) {
      const wobble = Math.sin(frame * 0.5) * 0.14;
      (kit.ball(pos, [size * (1 + wobble), size * (1 - wobble), size * (1 + wobble)], palette[0], 1, {
        yaw: frame * 0.15,
      }),
        kit.ball(pos.clone().add(vec3(size * 0.4, size * 0.3, size * 0.2)), size * 0.55, palette[1], 1, {
          yaw: frame * 0.3,
        }),
        kit.ball(pos.clone().add(vec3(-size * 0.45, -size * 0.2, -size * 0.3)), size * 0.6, palette[3], 1, {
          yaw: -frame * 0.2,
        }));
    },
    trail(kit, pos, size, frame, palette) {
      if (frame % 2) return;
      const dropPos = pos.clone().add(vec3(kit.srnd(frame, 1) * size * 0.5, -size * 0.6, kit.srnd(frame, 2) * size * 0.5));
      kit.spawn(14, (progress, age) =>
        kit.box(
          vec3(dropPos.x, Math.max(1, dropPos.y - age * age * 0.12), dropPos.z),
          2.8 * (1 - progress * 0.5),
          frame % 4 ? palette[0] : palette[3],
          1,
          {
            yaw: frame,
          },
        ),
      );
    },
    hit(use, kit, hit, palette, body, dir, scale) {
      const target = hit.t;
      (kit.pop(body, 10 * scale, palette[0], 9, false),
        kit.burst(body, 12, 3.2, [palette[0], palette[1], palette[3]], 30, {
          size: 4 * scale,
          dir: dir,
          spread: 1,
        }),
        mudSplash(kit, kit.feet(target), palette, scale, (target.radius || 12) * 1.5));
    },
    miss(kit, pos, palette) {
      (kit.pop(pos, 8, palette[0], 9, false), mudSplash(kit, pos, palette, 1, 16));
    },
  }),
  // Egg Bomb's eggshell, the fire of its blast and the colours of the spots on the egg.
  EGG_PALETTE = [
    [248, 240, 220],
    [255, 252, 240],
    [255, 255, 255],
    [206, 186, 150],
  ],
  EGG_BLAST = [
    [255, 120, 30],
    [255, 200, 60],
    [255, 244, 190],
    [150, 40, 20],
  ],
  EGG_SPOTS = [
    [236, 110, 140],
    [110, 190, 120],
    [110, 160, 236],
  ],
  // Egg Bomb (orb, radius 8): a tall pale egg tumbling, with five coloured spots on its shell. While charging, a dark ring pulses
  // on the ground under it; in flight, every other frame a small cube is left behind that shrinks over 12 frames. Each hit
  // explodes: two solid pops (orange, yellow) and an additive hot one, bursts of shell, fire and big yellow cubes, grey smoke 5
  // frames later and two shock rings (orange, yellow) 4 frames apart at the target's feet.
  EGG_BOMB = orb({
    colors: EGG_PALETTE,
    r: 8,
    ball(kit, pos, size, frame, palette) {
      const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(frame * 0.3, frame * 0.1, 0.4));
      kit.ball(pos, [size * 0.82, size * 1.15, size * 0.82], palette[0], 1, {
        q: quat,
      });
      for (let i = 0; i < 5; i++) {
        const angle = i * 1.257,
          elevation = (i % 2 ? 0.5 : -0.4) + i * 0.2,
          spotDir = vec3(
            Math.cos(angle) * Math.cos(elevation) * 0.8,
            Math.sin(elevation) * 1.1,
            Math.sin(angle) * Math.cos(elevation) * 0.8,
          ).applyQuaternion(quat);
        kit.box(pos.clone().addScaledVector(spotDir, size * 0.92), size * 0.34, EGG_SPOTS[i % 3], 1, {
          q: quat,
        });
      }
    },
    charge(kit, pos, size, frame, palette) {
      kit.ring(vec3(pos.x, 0.8, pos.z), 6 + 3 * Math.sin(frame * 0.3), 2, palette[3], 0.6, false);
    },
    trail(kit, pos, size, frame, palette) {
      if (frame % 2) return;
      const trailPos = pos.clone();
      kit.spawn(12, (progress) =>
        kit.box(trailPos, 3 * (1 - progress), frame % 4 ? palette[0] : palette[3], 0.9 * (1 - progress), {
          yaw: progress * 4,
        }),
      );
    },
    hit(use, kit, hit, palette, body, dir, scale) {
      const target = hit.t,
        blast = EGG_BLAST;
      (kit.pop(body, 20 * scale, blast[0], 12, false),
        kit.pop(body, 13 * scale, blast[1], 9, false),
        kit.pop(body, 7 * scale, blast[2], 7),
        kit.burst(body, 14, 4.2, [palette[0], palette[1], palette[3]], 38, {
          size: 3.6 * scale,
          up: 0.9,
          grav: 0.2,
        }),
        kit.burst(body, 12, 3.2, [blast[0], blast[1]], 26, {
          size: 3.4 * scale,
        }),
        kit.burst(body, 4, 2.4, [[255, 206, 60]], 30, {
          size: 4.4 * scale,
          up: 0.6,
        }),
        after(kit, 5, () => kit.puffs(body, 9, 7 * scale, [84, 76, 76], 44, 16, 0.5)));
      for (let i = 0; i < 2; i++)
        after(kit, i * 4, () => kit.shock(kit.feet(target).setY(0.8), 8, 52 * scale, i ? blast[1] : blast[0], 20, 4.5, false));
    },
  }),
  // Tri Attack's three elements, [main, light] each: fire, ice and electric; and its pale palette.
  TRI_COLORS = [
    [
      [255, 96, 28],
      [255, 190, 60],
    ],
    [
      [110, 200, 255],
      [220, 246, 255],
    ],
    [
      [255, 214, 30],
      [255, 250, 170],
    ],
  ],
  TRI_PALETTE = [
    [236, 226, 200],
    [255, 250, 232],
    [255, 255, 255],
    [170, 150, 110],
  ];
/**
 * A triangle around centre in the plane of quat, its corners radius out and turned by angle (the first one starts straight up):
 * pale bars width wide between the corners, and at each corner a ball and a cube in that corner's element (TRI_COLORS: fire, ice,
 * electric). Returns the three corner points.
 */
function drawTriangle(kit, centre, quat, radius, angle, alpha = 1, width = 4.2) {
  const corners = [0, 1, 2].map((i) => {
    const cornerAngle = angle + (i * TAU) / 3 + Math.PI / 2;
    return centre.clone().add(vec3(Math.cos(cornerAngle) * radius, Math.sin(cornerAngle) * radius, 0).applyQuaternion(quat));
  });
  for (let i = 0; i < 3; i++)
    (kit.bar(corners[i], corners[(i + 1) % 3], width, TRI_PALETTE[0], alpha),
      kit.ball(corners[i], radius * 0.5, TRI_COLORS[i][0], alpha, {
        yaw: angle * 2,
      }),
      kit.box(corners[i], radius * 0.34, TRI_COLORS[i][1], alpha, {
        yaw: -angle * 3,
        pitch: 0.78,
      }));
  return corners;
}
// Tri Attack (orb, radius 10, pale): a spinning triangle turned toward the viewer with fire, ice and electric balls at its
// corners and a pale cube at its middle. While charging, three cubes in the three element colours circle it; in flight, each
// frame a cube in one corner's colour (by turns) is left at that corner and shrinks over 12 frames. Each hit: a triangle grows,
// spins and fades over 14 frames at the target's body, a pale pop, rising fire cubes, four fire spikes on one side of its feet
// and four ice spikes on the other, ice cubes, a lightning bolt that strikes the body from 120 units up for 9 frames (its shape
// changing every 2 frames) and a pale shock ring.
const TRI_ATTACK = orb({
  colors: TRI_PALETTE,
  r: 10,
  ball(kit, pos, size, frame, palette, state, use, dir) {
    (drawTriangle(kit, pos, show(dir), size * 1.2, frame * 0.22),
      kit.box(pos, size * 0.4, palette[0], 1, {
        yaw: frame * 0.3,
        pitch: frame * 0.2,
      }));
  },
  charge(kit, pos, size, frame) {
    for (let i = 0; i < 3; i++) {
      const angle = frame * 0.3 + (i * TAU) / 3,
        orbit = size * 2.2;
      kit.box(
        pos.clone().add(vec3(Math.cos(angle) * orbit, Math.sin(frame * 0.2 + i) * 4, Math.sin(angle) * orbit)),
        2.4,
        TRI_COLORS[i][0],
        1,
        {
          yaw: angle,
        },
      );
    }
  },
  trail(kit, pos, size, frame, palette, use, dir) {
    const quat = show(dir),
      corner = frame % 3,
      angle = frame * 0.22 + (corner * TAU) / 3 + Math.PI / 2,
      trailPos = pos.clone().add(vec3(Math.cos(angle) * size * 1.1, Math.sin(angle) * size * 1.1, 0).applyQuaternion(quat));
    kit.spawn(12, (progress) =>
      kit.box(trailPos, 3.4 * (1 - progress), TRI_COLORS[corner][0], 0.9 * (1 - progress), {
        yaw: progress * 3,
      }),
    );
  },
  hit(use, kit, hit, palette, body, dir, scale) {
    const target = hit.t,
      quat = show(dir),
      feet = kit.feet(target),
      radius = target.radius || 12,
      seed = use.seed + hit.n * 7;
    (kit.spawn(14, (progress) =>
      drawTriangle(
        kit,
        body,
        quat,
        (8 + 22 * easeOut(progress)) * scale,
        0.5 + progress * 1.5,
        1 - progress * progress,
        3.4 * (1 - progress) + 0.6,
      ),
    ),
      kit.pop(body, 9 * scale, TRI_PALETTE[0], 9, false),
      kit.burst(body, 7, 3.2, TRI_COLORS[0], 28, {
        size: 3.2 * scale,
        up: 1.2,
        grav: -0.02,
      }),
      kit.spikes(vec3(feet.x - radius * 0.9, 0, feet.z), 4, radius * 0.7, kit.H(target) * 0.7, TRI_COLORS[0], 24, {
        lean: 0.8,
        wide: 0.3,
      }),
      kit.spikes(vec3(feet.x + radius * 0.9, 0, feet.z), 4, radius * 0.7, kit.H(target) * 0.7, TRI_COLORS[1], 36, {
        lean: 1.2,
        wide: 0.3,
      }),
      kit.burst(body, 6, 2.8, TRI_COLORS[1], 26, {
        size: 2.8 * scale,
      }));
    const sky = body.clone().add(vec3(kit.srnd(seed, 1) * 20, 120, kit.srnd(seed, 2) * 16));
    (kit.spawn(9, (progress, age) => {
      const boltSeed = seed + Math.floor(age / 2) * 17;
      (kit.bolt(sky, body, 3.2 * scale, TRI_COLORS[2][0], 1 - progress * progress, boltSeed, 11, 8, false),
        kit.bolt(sky, body, 1.4 * scale, TRI_COLORS[2][1], 1 - progress * progress, boltSeed, 11, 8, true));
    }),
      kit.shock(feet.setY(0.8), 6, 44 * scale, TRI_PALETTE[1], 18, 3.6, false));
  },
});
/**
 * A star at pos in the plane of quat: five spikes of color pointing out (size × 0.8 long, the first straight up, all turned by
 * angle) around a ball of coreColor.
 */
function drawStar(kit, pos, quat, size, color, coreColor, alpha = 1, angle = 0) {
  for (let i = 0; i < 5; i++) {
    const pointAngle = angle + (i * TAU) / 5 + Math.PI / 2,
      dir = vec3(Math.cos(pointAngle), Math.sin(pointAngle), 0).applyQuaternion(quat);
    kit.spike(pos.clone().addScaledVector(dir, size * 0.22), size * 0.8, size * 0.56, color, alpha, {
      dir: dir,
    });
  }
  kit.ball(pos, size * 0.42, coreColor, alpha, {
    yaw: angle,
  });
}
// Swift's gold.
const STAR_PALETTE = [
    [255, 196, 40],
    [255, 232, 120],
    [255, 252, 220],
    [206, 130, 0],
  ],
  // Swift: while live, five gold stars circle the user's body, bobbing and spinning, turned toward the viewer, with a ring on the
  // ground. Each hit: a big star (gold with a dark gold outline behind it) flies over 8 frames from 64 units back and 10–26 up to
  // a seeded point on the target's body, curving off to one side (the other side on odd hits), spinning and leaving shrinking
  // stars behind; 8 frames in, a pop, a star that grows over the first 40% of 26 frames and fades over the last 40%, a burst of
  // gold cubes thrown back toward the user and, on even hits, a shock ring. All of the move's own 2D particles and lights are
  // hidden.
  SWIFT = {
    hideParticles: () => true,
    hideLights: () => true,
    frame(use, kit) {
      if (!use.live) return;
      const user = use.f,
        body = kit.body(user),
        orbit = (user.radius || 12) * 1.5 + 6,
        alpha = Math.min(1, use.age / 6),
        dir = aim(kit, user, use.t),
        quat = show(dir);
      for (let i = 0; i < 5; i++) {
        const angle = use.age * 0.16 + (i * TAU) / 5;
        drawStar(
          kit,
          vec3(body.x + Math.cos(angle) * orbit, body.y + Math.sin(angle * 2 + i) * 4 + 4, body.z + Math.sin(angle) * orbit),
          quat,
          7.5,
          STAR_PALETTE[0],
          STAR_PALETTE[1],
          alpha,
          use.age * 0.2 + i,
        );
      }
      kit.ring(kit.feet(user).setY(0.8), orbit, 2.2, STAR_PALETTE[1], 0.6 * alpha, false);
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        side = perp(dir),
        scale = sizeOf(kit, target),
        seed = use.seed + hit.n * 37,
        quat = show(dir),
        point = kit.body(target).add(vec3(kit.srnd(seed, 4) * 5, kit.srnd(seed, 5) * 6, kit.srnd(seed, 6) * 5)),
        from = point
          .clone()
          .addScaledVector(dir, -64)
          .add(vec3(0, 10 + kit.rnd(seed, 1) * 16, 0)),
        curve = side.clone().multiplyScalar((hit.n % 2 ? 1 : -1) * (10 + 12 * kit.rnd(seed, 2)));
      (kit.spawn(8, (progress, age) => {
        const pos = from
          .clone()
          .lerp(point, progress)
          .addScaledVector(curve, Math.sin(progress * Math.PI));
        // The dark star is the outline; the gold one is drawn 0.6 units toward world +z so it shows in front of it.
        (drawStar(kit, pos, quat, 17 * scale, STAR_PALETTE[3], STAR_PALETTE[3], 1, age * 0.9 + 0.63),
          drawStar(kit, pos.clone().add(vec3(0, 0, 0.6)), quat, 14 * scale, STAR_PALETTE[0], STAR_PALETTE[1], 1, age * 0.9));
        const trailPos = pos.clone();
        kit.spawn(10, (fade) =>
          drawStar(kit, trailPos, quat, 8 * scale * (1 - fade), STAR_PALETTE[fade < 0.4 ? 1 : 3], STAR_PALETTE[1], 0.9 * (1 - fade), age),
        );
      }),
        after(kit, 8, () => {
          (kit.pop(point, 7 * scale, STAR_PALETTE[0], 8, false),
            kit.spawn(26, (progress) => {
              const alpha = progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1,
                size = (9 + 13 * easeOut(progress * 2.5)) * scale;
              (drawStar(kit, point, quat, size * 1.2, STAR_PALETTE[3], STAR_PALETTE[3], alpha, progress * 2 + 0.63),
                drawStar(kit, point.clone().add(vec3(0, 0, 0.6)), quat, size, STAR_PALETTE[0], STAR_PALETTE[1], alpha, progress * 2));
            }),
            kit.burst(point, 7, 2.8, [STAR_PALETTE[0], STAR_PALETTE[1], STAR_PALETTE[3]], 22, {
              size: 2.6 * scale,
              dir: dir.clone().negate(),
              spread: 1,
            }),
            hit.n % 2 === 0 && kit.shock(kit.feet(target).setY(0.8), 5, 30 * scale, STAR_PALETTE[1], 14, 3, false));
        }));
    },
  },
  // Pin Missile's green.
  PIN_PALETTE = [
    [150, 196, 40],
    [214, 240, 96],
    [255, 255, 220],
    [84, 118, 10],
  ];
/** A pin with its tip at tip, pointing along dir: a main spike length long, a hot spike over its front 45% and a dark box at its base. */
function drawPin(kit, tip, dir, length, width, alpha = 1) {
  (kit.spike(tip.clone().addScaledVector(dir, -length), length, width, PIN_PALETTE[0], alpha, {
    dir: dir,
  }),
    kit.spike(tip.clone().addScaledVector(dir, -length * 0.45), length * 0.45, width * 0.7, PIN_PALETTE[2], alpha, {
      dir: dir,
    }),
    kit.box(tip.clone().addScaledVector(dir, -length), width * 1.3, PIN_PALETTE[3], alpha, {
      q: alongQuat(dir),
    }));
}
// Pin Missile: while live, nine pins bristle out from the user's body (those pointing within about 41° of the aim are left out),
// pulsing in length, and one more at its front pokes forward along the aim every 10 frames. Each hit: a big pin shoots in over 4
// frames with a light streak behind it and sticks in a seeded point on the target's body, quivering for 10 frames, then fades
// over frames 36–48. Hits come in pairs from one of three angles off the aim (0.4, 0.9 and -0.8 rad, slightly downward). 4 frames
// in, a pop, a burst thrown back along the pin and, on even hits, a shock ring. The move's own 2D lights and glowing particles are
// hidden.
const PIN_MISSILE = {
    hideParticles: isGlowing,
    hideLights: () => true,
    frame(use, kit) {
      if (!use.live) return;
      const user = use.f,
        body = kit.body(user),
        radius = user.radius || 12,
        // (height is not used.)
        height = kit.H(user),
        alpha = Math.min(1, use.age / 6),
        dir = aim(kit, user, use.t),
        pulse = 1 + 0.25 * Math.sin(use.age * 0.6);
      for (let i = 0; i < 9; i++) {
        const angle = i * 0.7 + 0.3,
          elevation = 0.25 + 0.5 * kit.rnd(use.seed, i),
          pinDir = vec3(Math.cos(angle) * Math.cos(elevation), Math.sin(elevation), Math.sin(angle) * Math.cos(elevation));
        pinDir.dot(dir) > 0.75 ||
          drawPin(kit, body.clone().addScaledVector(pinDir, radius * 0.9 + 17 * pulse), pinDir, 17 * pulse, 4, alpha);
      }
      const front = kit.front(user, 1.4),
        phase = (use.age % 10) / 10;
      drawPin(kit, front.clone().addScaledVector(dir, 8 * phase), dir, 13, 2.8, alpha);
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        side = perp(dir),
        scale = sizeOf(kit, target),
        seed = use.seed + hit.n * 37,
        volley = Math.floor(hit.n / 2) % 3,
        angle = [0.4, 0.9, -0.8][volley] + kit.srnd(seed, 1) * 0.25,
        pinDir = dir
          .clone()
          .multiplyScalar(Math.cos(angle))
          .addScaledVector(side, Math.sin(angle))
          .add(vec3(0, -0.3 + kit.srnd(seed, 2) * 0.25, 0))
          .normalize(),
        tip = kit
          .body(target)
          .add(vec3(kit.srnd(seed, 4) * 4, kit.srnd(seed, 5) * 7, kit.srnd(seed, 6) * 4))
          .addScaledVector(pinDir, -(target.radius || 12) * 0.5),
        from = tip.clone().addScaledVector(pinDir, -74),
        length = 42 * scale;
      (kit.spawn(48, (progress, age) => {
        const travel = Math.min(1, age / 4),
          pos = from.clone().lerp(tip, travel),
          alpha = age > 36 ? 1 - (age - 36) / 12 : 1,
          wobble = age > 4 ? Math.sin((age - 4) * 1.5) * 0.12 * Math.max(0, 1 - (age - 4) / 10) : 0;
        (drawPin(
          kit,
          pos,
          pinDir
            .clone()
            .add(vec3(0, wobble, 0))
            .normalize(),
          length,
          7.4 * scale,
          alpha,
        ),
          travel < 1 && kit.bar(from.clone().lerp(tip, Math.max(0, travel - 0.4)), pos, 2.6 * scale, PIN_PALETTE[1], 0.8));
      }),
        after(kit, 4, () => {
          (kit.pop(tip, 5 * scale, PIN_PALETTE[1], 7, false),
            kit.burst(tip, 6, 2.6, [PIN_PALETTE[0], PIN_PALETTE[1], PIN_PALETTE[3]], 20, {
              size: 2.4 * scale,
              dir: pinDir.clone().negate(),
              spread: 1,
            }),
            hit.n % 2 === 0 && kit.shock(kit.feet(target).setY(0.8), 5, 26 * scale, PIN_PALETTE[1], 14, 2.6, false));
        }));
    },
  },
  // Bullet Seed's seed brown, and two leaf greens.
  SEED_PALETTE = [
    [196, 160, 84],
    [236, 210, 140],
    [255, 246, 210],
    [120, 86, 40],
  ],
  LEAF_GREENS = [
    [70, 190, 60],
    [160, 236, 96],
  ];
/** A seed at pos pointing along dir: a main oval (size × 1.5 long), a dark band along it and a light tip ahead. */
function drawSeed(kit, pos, dir, size, alpha = 1) {
  const quat = alongQuat(dir);
  (kit.ball(pos, [size * 1.5, size, size], SEED_PALETTE[0], alpha, {
    q: quat,
  }),
    kit.box(pos, [size * 2.2, size * 0.5, size * 0.5], SEED_PALETTE[3], alpha, {
      q: quat,
    }),
    kit.ball(pos.clone().addScaledVector(dir, size * 0.7), size * 0.6, SEED_PALETTE[1], alpha));
}
// Bullet Seed: while live, four seeds stream out from in front of the user's head, growing and fading as they go 26 units, with
// two green rings at the mouth. Each hit: three seeds (each smaller than the last) fly 2 frames apart from in front of the head
// to a seeded point on the target's body over 6 frames each, with streaks behind them, and a small pop at the mouth; 6 frames in,
// a green pop, a burst thrown back toward the user, on even hits a shock ring, and for 46 frames the seed stays there and
// sprouts: a green stem grows 17 units up over the first quarter with two leaves at its top, fading over the last 22%. The
// move's own 2D lights and glowing particles are hidden.
const BULLET_SEED = {
    hideParticles: isGlowing,
    hideLights: () => true,
    frame(use, kit) {
      if (!use.live) return;
      const user = use.f,
        dir = aim(kit, user, use.t),
        mouthPos = kit.head(user).addScaledVector(dir, (user.radius || 12) * 0.9),
        alpha = Math.min(1, use.age / 5),
        side = perp(dir);
      for (let i = 0; i < 4; i++) {
        const phase = (use.age * 0.12 + i / 4) % 1;
        drawSeed(
          kit,
          mouthPos
            .clone()
            .addScaledVector(dir, 4 + phase * 26)
            .addScaledVector(side, Math.sin(i * 2.1) * 5)
            .add(vec3(0, Math.cos(i * 1.7) * 5, 0)),
          dir,
          5 + 2 * phase,
          alpha * (1 - phase * 0.5),
        );
      }
      (fullCircle(
        kit,
        mouthPos.clone().addScaledVector(dir, 3),
        zAxisTo(dir),
        7.5 + Math.sin(use.age * 0.8),
        2.6,
        LEAF_GREENS[0],
        alpha,
        false,
        8,
      ),
        fullCircle(kit, mouthPos.clone().addScaledVector(dir, 7), zAxisTo(dir), 5, 2, LEAF_GREENS[1], alpha, false, 8));
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        seed = use.seed + hit.n * 37,
        from = kit.head(user).addScaledVector(dir, user.radius || 12),
        point = kit.body(target).add(vec3(kit.srnd(seed, 4) * 6, kit.srnd(seed, 5) * 8, kit.srnd(seed, 6) * 6)),
        seedDir = point.clone().sub(from).normalize(),
        quat = show(dir);
      for (let i = 0; i < 3; i++)
        kit.spawn(6 + i * 2, (progress, age) => {
          const travel = (age - i * 2) / 6;
          if (travel < 0) return;
          const pos = from.clone().lerp(point, Math.min(1, travel));
          (drawSeed(kit, pos, seedDir, (11 - i * 1.5) * scale),
            kit.bar(from.clone().lerp(point, Math.max(0, travel - 0.3)), pos, 4 * scale, i ? SEED_PALETTE[1] : LEAF_GREENS[1], 0.85));
        });
      (kit.pop(from, 4, SEED_PALETTE[1], 5, false),
        after(kit, 6, () => {
          (kit.pop(point, 8 * scale, LEAF_GREENS[0], 8, false),
            kit.burst(point, 8, 2.8, [SEED_PALETTE[0], SEED_PALETTE[3], LEAF_GREENS[1]], 22, {
              size: 3 * scale,
              dir: dir.clone().negate(),
              spread: 1,
            }),
            hit.n % 2 === 0 && kit.shock(kit.feet(target).setY(0.8), 5, 30 * scale, LEAF_GREENS[1], 14, 3, false),
            kit.spawn(46, (progress, age) => {
              const grow = easeOut(progress * 4),
                alpha = progress > 0.78 ? 1 - (progress - 0.78) / 0.22 : 1,
                stemTop = point.clone().add(vec3(0, 17 * grow * scale, 0));
              (drawSeed(kit, point, seedDir, 8 * scale, alpha), kit.bar(point, stemTop, 3.6 * scale, LEAF_GREENS[0], alpha));
              for (const sign of [-1, 1])
                kit.voxels(
                  'leaf',
                  stemTop.clone().add(vec3(sign * 6.4 * scale * grow, 3 * scale, 0).applyQuaternion(quat)),
                  3.1 * scale * grow,
                  roll(quat, sign > 0 ? 0 : 1.57),
                  LEAF_GREENS[sign > 0 ? 0 : 1],
                  alpha,
                  false,
                  1.4,
                );
            }));
        }));
    },
  },
  // Scald's blue, the white of its steam and the salmon red of its burn ring.
  SCALD_PALETTE = [
    [40, 120, 236],
    [110, 196, 255],
    [226, 246, 255],
    [20, 66, 176],
  ],
  STEAM = [244, 248, 252],
  BURN_RED = [255, 150, 110];
/**
 * One frame of a hot water jet from from to to, width thick (nothing when it is under 2 long): a solid blue bar; cubes (dark,
 * light, main, hot by turns) every 4.5 units that stream along it 5.2 units a frame, swirling around it and wider toward to; two
 * steam cubes that rise from seeded points along it for 18 frames each (spawned on every call); and a light ball at from.
 */
function drawScaldJet(kit, from, to, width, frame, seed, alpha = 1) {
  const dir = to.clone().sub(from),
    length = dir.length();
  if (length < 2) return;
  dir.multiplyScalar(1 / length);
  const side = vec3().crossVectors(dir, Y_AXIS);
  (side.lengthSq() < 0.01 && side.set(1, 0, 0), side.normalize());
  const up = vec3().crossVectors(dir, side);
  kit.bar(from, to, width * 0.9, SCALD_PALETTE[0], alpha);
  for (let i = 0, count = Math.ceil(length / 4.5); i < count; i++) {
    const along = (i * 4.5 + frame * 5.2) % length,
      share = along / length,
      angle = i * 2.4 + frame * 0.25,
      swirl = width * (0.35 + 0.5 * share);
    kit.box(
      from
        .clone()
        .addScaledVector(dir, along)
        .addScaledVector(side, Math.cos(angle) * swirl)
        .addScaledVector(up, Math.sin(angle) * swirl),
      width * (0.6 + 0.5 * kit.rnd(seed, i)),
      [SCALD_PALETTE[3], SCALD_PALETTE[1], SCALD_PALETTE[0], SCALD_PALETTE[2]][i % 4],
      alpha,
      {
        yaw: i + frame * 0.2,
      },
    );
  }
  for (let i = 0; i < 2; i++) {
    const along = kit.rnd(frame * 3 + i, 1) * length,
      steamPos = from
        .clone()
        .addScaledVector(dir, along)
        .add(vec3(0, width * 0.6, 0)),
      size = 3 + 3 * kit.rnd(frame, i + 5);
    kit.spawn(18, (progress, age) =>
      kit.box(
        vec3(steamPos.x + Math.sin(age * 0.3 + i) * 2, steamPos.y + age * 0.9, steamPos.z),
        size * (0.6 + 0.8 * progress),
        STEAM,
        0.7 * (1 - progress),
        {
          yaw: age * 0.05 + i,
        },
      ),
    );
  }
  kit.ball(from, width * 1.1, SCALD_PALETTE[1], alpha, {
    yaw: frame * 0.3,
  });
}
// Scald (track is on, so segment can read the move's own 2D beam): until the beam is first seen, while live, a blue ball grows
// at the user's head over 16 frames with three steam cubes rising around it. While the beam shows, a scalding jet runs along it,
// and every third frame water and steam burst from its end back toward the user (data.fired, data.seen: the last frame it
// showed). A hit with no jet in the last 8 frames gets a stand-in jet from the user's head to the target's body for 12 frames.
// Each hit: a light pop and steam puffs; on even hits a burst and a salmon-red shock ring at the target's feet.
const SCALD = {
    track: true,
    hideParticles: isGlowing,
    frame(use, kit) {
      const beam = segment(use, kit),
        frame = kit.frame,
        data = use.data;
      if (!beam) {
        if (use.live && !data.fired) {
          const head = kit.head(use.f),
            charge = Math.min(1, use.age / 16);
          kit.ball(head, 3 + 3 * charge, SCALD_PALETTE[0], 1, {
            yaw: frame * 0.3,
          });
          for (let i = 0; i < 3; i++)
            kit.box(
              head
                .clone()
                .add(vec3(Math.cos(i * 2.1 + frame * 0.2) * 5, 3 + ((frame * 0.7 + i * 5) % 12), Math.sin(i * 2.1 + frame * 0.2) * 5)),
              2.4,
              STEAM,
              0.7,
            );
        }
        return;
      }
      ((data.fired = true),
        (data.seen = frame),
        drawScaldJet(kit, beam.p0, beam.p1, 6.5, frame, use.seed),
        frame % 3 === 0 &&
          kit.burst(beam.p1, 4, 2.4, [SCALD_PALETTE[0], SCALD_PALETTE[1], STEAM], 18, {
            size: 3,
            dir: beam.p0.clone().sub(beam.p1).normalize(),
            spread: 1.2,
            up: 0.6,
          }));
    },
    hit(use, kit, hit) {
      const target = hit.t,
        body = kit.body(target),
        data = use.data,
        scale = sizeOf(kit, target);
      if (!(kit.frame - (data.seen ?? -99) < 8)) {
        data.fired = true;
        const user = use.f;
        kit.spawn(12, (progress, age, seed) =>
          drawScaldJet(kit, kit.head(user), kit.body(target), 6.5, kit.frame, seed, 1 - progress * progress),
        );
      }
      if ((kit.pop(body, 8 * scale, SCALD_PALETTE[1], 8, false), kit.puffs(body, 5, 6 * scale, STEAM, 30, 10, 0.7), hit.n % 2 === 0)) {
        kit.burst(body, 8, 3, [SCALD_PALETTE[0], SCALD_PALETTE[1], SCALD_PALETTE[3]], 24, {
          size: 3 * scale,
          up: 0.9,
        });
        const feet = kit.feet(target).setY(0.8);
        kit.shock(feet, 5, 32 * scale, BURN_RED, 16, 3.4, false);
      }
    },
  },
  // Icy Wind's ice blue.
  ICY_PALETTE = [
    [130, 210, 255],
    [206, 240, 255],
    [255, 255, 255],
    [70, 150, 236],
  ],
  // Icy Wind: from frame 4 until 14 frames after the move ends (its ends kept in data.from / data.to), a gust runs from the user's
  // head to the target's body and 34 units on: 26 thin streaks sliding along it at seeded speeds, longer and spread wider toward
  // the target; 22 tumbling ice cubes spiralling along it; and three rings that travel down it, widening and fading. It fades in
  // over 8 frames. Each hit: a pop and a burst of ice cubes; on the first hit, a ring of ice spikes at the target's feet that
  // stands for 60 frames and a ring that spreads there.
  ICY_WIND = {
    hideParticles: isGlowing,
    frame(use, kit) {
      const frame = kit.frame,
        data = use.data,
        fade = endProgress(use, kit, 14);
      if (fade >= 1 || use.age < 4) return;
      const from = use.live ? (data.from = kit.head(use.f)) : data.from,
        to = use.live ? (data.to = kit.body(use.t)) : data.to;
      if (!from || !to) return;
      const dir = to.clone().sub(from),
        length = dir.length() || 1;
      dir.multiplyScalar(1 / length);
      const span = length + 34,
        side = vec3().crossVectors(dir, Y_AXIS).normalize(),
        up = vec3().crossVectors(dir, side),
        alpha = Math.min(1, (use.age - 4) / 8) * (1 - fade),
        quat = alongQuat(dir);
      for (let i = 0; i < 26; i++) {
        const rand = kit.rnd(use.seed, i),
          along = (rand * span + frame * (5 + 3 * kit.rnd(use.seed, i + 50))) % span,
          share = along / span,
          spread = (5 + 22 * share) * Math.sqrt(kit.rnd(use.seed, i + 100)),
          angle = kit.rnd(use.seed, i + 200) * TAU + frame * 0.05,
          pos = from
            .clone()
            .addScaledVector(dir, along)
            .addScaledVector(side, Math.cos(angle) * spread)
            .addScaledVector(up, Math.sin(angle) * spread * 0.7);
        (pos.y < 1.5 && (pos.y = 1.5),
          kit.box(
            pos,
            [12 + 14 * share, 1.8 + share, 1.8 + share],
            ICY_PALETTE[i % 3 === 0 ? 2 : i % 3 === 1 ? 1 : 0],
            alpha * Math.min(1, 4 * (1 - share)) * 0.95,
            {
              q: quat,
            },
          ));
      }
      for (let i = 0; i < 22; i++) {
        const rand = kit.rnd(use.seed, i + 300),
          along = (rand * span + frame * 3.6) % span,
          share = along / span,
          angle = i * 2.4 + frame * 0.2 + share * 5,
          spread = 4 + 20 * share * kit.rnd(use.seed, i + 400),
          pos = from
            .clone()
            .addScaledVector(dir, along)
            .addScaledVector(side, Math.cos(angle) * spread)
            .addScaledVector(up, Math.sin(angle) * spread * 0.7);
        (pos.y < 1.5 && (pos.y = 1.5),
          kit.box(pos, 2.4 + 2.2 * share, i % 2 ? ICY_PALETTE[2] : ICY_PALETTE[1], alpha * Math.min(1, 4 * (1 - share)), {
            yaw: frame * 0.2 + i,
            pitch: frame * 0.13,
          }));
      }
      for (let i = 0; i < 3; i++) {
        const share = (frame * 0.03 + i / 3) % 1;
        fullCircle(
          kit,
          from.clone().addScaledVector(dir, share * span),
          roll(zAxisTo(dir), frame * 0.2 + i),
          5 + 20 * share,
          2.4 * (1 - share) + 0.6,
          ICY_PALETTE[0],
          alpha * (1 - share) * 0.9,
          false,
          8,
        );
      }
    },
    hit(use, kit, hit) {
      const target = hit.t,
        body = kit.body(target),
        feet = kit.feet(target),
        scale = sizeOf(kit, target),
        radius = target.radius || 12;
      (kit.pop(body, 7 * scale, ICY_PALETTE[1], 8, false),
        kit.burst(body, 9, 2.8, [ICY_PALETTE[0], ICY_PALETTE[1], ICY_PALETTE[2]], 24, {
          size: 2.8 * scale,
        }),
        hit.n === 0 &&
          (kit.spikes(feet, 9, radius * 1.4, kit.H(target) * 0.55, [ICY_PALETTE[0], ICY_PALETTE[1], ICY_PALETTE[3]], 60, {
            ring: true,
            lean: 0.9,
            wide: 0.34,
          }),
          kit.spawn(60, (progress) =>
            kit.ring(
              vec3(feet.x, 0.9, feet.z),
              radius * (1.2 + 0.8 * easeOut(progress * 3)),
              4,
              ICY_PALETTE[1],
              0.8 * (1 - progress * progress),
              false,
            ),
          )));
    },
  },
  /**
   * Builds a powder move. Until 20 frames after the move ends (its ends kept in data.from / data.to), a cloud of 46 cubes in
   * opts.cols drifts from 4 units over the user's head toward the target's body, arching up to 12 units in the middle and
   * spreading out as it goes; its front reaches out 4.5 units a frame and is fainter. Once it has reached the target, 16 bigger
   * cubes swirl around the target, growing over 14 frames. With opts.cap, while live, a mushroom cap of that colour (with a stalk
   * and four pale spots) pulses over the user's head. Unless opts.zzz is false, once the target's status is 'slp' (after the
   * cloud reached it; the frame is kept in data.slept), three 'zzz' rise over its head in turn. There is no hit hook.
   */
  powder = (opts = {}) => ({
    hideParticles: isGlowing,
    frame(use, kit) {
      const frame = kit.frame,
        data = use.data,
        user = use.f,
        target = use.t,
        fade = endProgress(use, kit, 20);
      if (fade >= 1) return;
      const colors = opts.cols,
        from = use.live ? (data.from = kit.head(user).add(vec3(0, 4, 0))) : data.from,
        to = use.live ? (data.to = kit.body(target)) : data.to;
      if (!from || !to) return;
      const alpha = Math.min(1, use.age / 8) * (1 - fade),
        span = to.clone().sub(from),
        length = span.length() || 1,
        reach = Math.min(1, (use.age * 4.5) / length),
        side = perp(aim(kit, user, target)),
        radius = (target.radius || 12) * 1.3 + 6,
        height = kit.H(target);
      if (opts.cap && use.live) {
        const capPos = kit.feet(user).add(vec3(0, kit.H(user) + 7, 0)),
          pulse = 1 + 0.12 * Math.sin(frame * 0.5);
        (kit.ball(capPos.clone().add(vec3(0, 3, 0)), [9 * pulse, 5, 9 * pulse], opts.cap, alpha, {
          yaw: frame * 0.02,
        }),
          kit.box(capPos.clone().add(vec3(0, -2, 0)), [3.4, 6, 3.4], [240, 232, 210], alpha));
        for (let i = 0; i < 4; i++)
          kit.box(
            capPos.clone().add(vec3(Math.cos(i * 1.57 + 0.5) * 5.5, 5.4, Math.sin(i * 1.57 + 0.5) * 5.5)),
            2.4,
            [255, 250, 236],
            alpha,
            {
              yaw: i,
            },
          );
      }
      for (let i = 0; i < 46; i++) {
        const rand = kit.rnd(use.seed, i),
          share = ((rand + frame * 0.012 * (0.6 + kit.rnd(use.seed, i + 60))) % 1) * reach,
          sway = Math.sin(frame * 0.08 + i * 1.7),
          pos = from
            .clone()
            .lerp(to, share)
            .addScaledVector(side, kit.srnd(use.seed, i + 120) * (4 + 16 * share) + sway * 3)
            .add(
              vec3(0, kit.srnd(use.seed, i + 180) * (3 + 10 * share) + Math.sin(share * Math.PI) * 12 + Math.cos(frame * 0.06 + i) * 2, 0),
            );
        (pos.y < 1.5 && (pos.y = 1.5),
          kit.box(
            pos,
            2 + 2.6 * kit.rnd(use.seed, i + 240),
            colors[i % colors.length],
            alpha * 0.95 * Math.min(1, 5 * (1 - share / Math.max(0.05, reach)) + 0.3),
            {
              yaw: frame * 0.05 + i,
              pitch: i,
            },
          ));
      }
      if (reach >= 1) {
        const grow = Math.min(1, (use.age - length / 4.5) / 14);
        for (let i = 0; i < 16; i++) {
          const angle = i * 0.7 + frame * 0.03,
            distance = radius * (0.5 + 0.6 * kit.rnd(use.seed, i + 300)),
            rise = height * (0.2 + 0.8 * kit.rnd(use.seed, i + 330)) + Math.sin(frame * 0.07 + i) * 3;
          kit.box(
            vec3(to.x + Math.cos(angle) * distance, Math.max(1.5, to.y - height * 0.5 + rise), to.z + Math.sin(angle) * distance),
            (3.4 + 3 * kit.rnd(use.seed, i + 360)) * grow,
            colors[i % colors.length],
            alpha * 0.9,
            {
              yaw: angle,
            },
          );
        }
      }
      if (opts.zzz !== false && (target.status === 'slp' && data.slept == null && reach >= 1 && (data.slept = frame), data.slept != null)) {
        const sleptFor = frame - data.slept,
          quat = show(aim(kit, user, target));
        for (let i = 0; i < 3; i++) {
          const phase = (sleptFor * 0.02 + i / 3) % 1;
          kit.voxels(
            'zzz',
            kit.feet(target).add(vec3(4 + i * 5 + 6 * phase, kit.H(target) + 6 + 18 * phase + i * 3, 0)),
            1.2 + 1.4 * phase,
            quat,
            [236, 240, 255],
            (1 - fade) * Math.min(1, 4 * phase) * (1 - phase * phase),
            false,
            1.4,
          );
        }
      }
    },
  }),
  // Sleep Powder (powder): a green cloud.
  SLEEP_POWDER = powder({
    cols: [
      [110, 200, 110],
      [176, 236, 150],
      [70, 150, 96],
      [226, 255, 210],
    ],
  }),
  // Spore (powder): a tan cloud, with a red mushroom cap over the user's head.
  SPORE = powder({
    cols: [
      [236, 206, 110],
      [255, 236, 170],
      [190, 150, 70],
      [255, 250, 220],
    ],
    cap: [214, 84, 60],
  }),
  // Electric yellow (Thunder Wave, Magnet Rise).
  ELECTRIC_PALETTE = [
    [255, 206, 20],
    [255, 240, 130],
    [255, 255, 236],
    [220, 140, 0],
  ];
/**
 * A jagged ring around centre in the plane of quat: bars width wide joining segments points around it, the odd ones 22% out and
 * the even ones 12% in, each moved up to 8% more by seed. Solid unless additive. (first is never set or read.)
 */
function jaggedRing(kit, centre, quat, radius, width, color, alpha, seed, segments = 10, additive = false) {
  let previous = null,
    first = null;
  for (let i = 0; i <= segments; i++) {
    const index = i % segments,
      angle = (index * TAU) / segments,
      jag = radius * (1 + (index % 2 ? 0.22 : -0.12) + kit.srnd(seed, index) * 0.08),
      point = vec3(Math.cos(angle) * jag, Math.sin(angle) * jag, 0)
        .applyQuaternion(quat)
        .add(centre);
    (previous && kit.bar(previous, point, width, color, alpha, additive), (previous = point));
  }
}
// Thunder Wave: until 30 frames after the move ends. While live, small bolts crackle out of the user's body every other frame,
// and jagged rings (yellow, with a thin hot one above) run along the ground from its feet to the target, four at a time,
// growing as they go; their reach grows 5 units a frame, and data.there notes the frame it got to the target. From then, while
// live, three jagged rings spin around the target's body (stacked, turning opposite ways) with bolts crackling out of it. When
// the target is first seen paralysed ('par') after that, or after the move ended, data.par notes the frame: the rings snap in,
// pinch further over 6 frames, ease back by frame 14 and fade over 50 frames; on that first frame a shock ring and a burst go
// off and a pixel bolt rises over its head for 34 frames. There is no hit hook.
const THUNDER_WAVE = {
    hideParticles: isGlowing,
    frame(use, kit) {
      const frame = kit.frame,
        data = use.data,
        user = use.f,
        target = use.t,
        fade = endProgress(use, kit, 30);
      if (fade >= 1) return;
      const palette = ELECTRIC_PALETTE,
        alpha = Math.min(1, use.age / 6);
      if (use.live) {
        const userFeet = kit.feet(user),
          // (targetFeet is not used.)
          targetFeet = kit.feet(target),
          dir = aim(kit, user, target),
          distance = Math.max(1, Math.hypot(target.x - user.x, target.y - user.y)),
          userBody = kit.body(user),
          userRadius = user.radius || 12;
        if (frame % 2 === 0)
          for (let i = 0; i < 3; i++) {
            const angle = kit.rnd(frame, i) * TAU;
            kit.bolt(
              userBody,
              userBody
                .clone()
                .add(vec3(Math.cos(angle) * userRadius * 1.7, kit.srnd(frame, i + 4) * userRadius, Math.sin(angle) * userRadius * 1.7)),
              1.8,
              palette[i % 2],
              1,
              frame * 5 + i,
              4,
              4,
              false,
            );
          }
        const reach = Math.min(distance, use.age * 5);
        for (let i = 0; i < 4; i++) {
          const along = (use.age * 3.4 + (i * distance) / 4) % distance;
          if (along > reach) continue;
          const share = along / distance,
            ringPos = vec3(userFeet.x + dir.x * along, 2.2, userFeet.z + dir.z * along),
            seed = use.seed + i * 31 + Math.floor(frame / 3) * 7;
          (jaggedRing(kit, ringPos, LAY_FLAT, 7 + 9 * share, 2.6, palette[0], alpha, seed, 10),
            jaggedRing(kit, ringPos.clone().setY(3.4), LAY_FLAT, 5 + 7 * share, 1.4, palette[2], alpha, seed + 3, 10, true));
        }
        reach >= distance && (data.there = data.there ?? frame);
      }
      target.status === 'par' && data.par == null && (data.there != null || !use.live) && (data.par = frame);
      // Frames since the paralysis; -1 while the rings wait at the target before it; null before they reach it.
      const sinceParalysis = data.par != null ? frame - data.par : data.there != null && use.live ? -1 : null;
      if (sinceParalysis == null) return;
      const body = kit.body(target),
        radius = (target.radius || 12) * 1.35 + 4,
        height = kit.H(target),
        ringAlpha = data.par != null ? Math.max(0, 1 - sinceParalysis / 50) : 0.7 * (1 - fade);
      if (!(ringAlpha <= 0)) {
        for (let i = 0; i < 3; i++)
          jaggedRing(
            kit,
            vec3(body.x, body.y + (i - 1) * height * 0.3, body.z),
            yawQuat(frame * 0.1 * (i % 2 ? 1 : -1)).multiply(LAY_FLAT),
            radius *
              (1 - 0.12 * Math.abs(i - 1)) *
              (data.par != null ? 1 - 0.25 * Math.min(1, sinceParalysis / 6) + 0.25 * Math.min(1, sinceParalysis / 14) : 1.2),
            2.6,
            palette[i % 2],
            ringAlpha,
            use.seed + i * 11 + Math.floor(frame / 2) * 5,
            10,
          );
        if (frame % 2 === 0)
          for (let i = 0; i < 3; i++) {
            const angle = kit.rnd(frame, i + 9) * TAU;
            kit.bolt(
              body,
              body
                .clone()
                .add(vec3(Math.cos(angle) * radius * 1.3, kit.srnd(frame, i + 14) * height * 0.5, Math.sin(angle) * radius * 1.3)),
              1.6,
              palette[i % 2 ? 2 : 0],
              ringAlpha,
              frame * 3 + i,
              5,
              4,
              false,
            );
          }
        if (data.par != null && sinceParalysis === 0) {
          (kit.shock(kit.feet(target).setY(0.8), 6, 40, palette[0], 18, 4, false),
            kit.burst(body, 10, 3, [palette[0], palette[1], palette[3]], 24, {
              size: 2.8,
            }));
          const quat = show(aim(kit, user, target)),
            iconPos = kit.feet(target).add(vec3(0, height + 8, 0));
          kit.spawn(34, (progress) =>
            kit.voxels(
              'bolt',
              iconPos.clone().add(vec3(0, 8 * easeOut(progress), 0)),
              2.4,
              quat,
              palette[0],
              progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1,
              false,
              1.4,
            ),
          );
        }
      }
    },
  },
  // Bug Buzz's green, and the red of its inner rings.
  BUG_PALETTE = [
    [156, 200, 40],
    [214, 240, 100],
    [246, 255, 200],
    [90, 124, 12],
  ],
  BUG_RED = [226, 70, 60],
  // Bug Buzz: until 12 frames after the move ends (its ends kept in data.from / data.to). While live, three wings (one light and
  // two faint hot ones) buzz at each side of the user, raised and swept back. Five sound rings (thick green or dark with a thin
  // light or red ring inside) travel along the line from the user's body to the target's, from the user's radius out to 16 units
  // past the target, widening and fading as they go, and four arcs spread along the ground from its feet toward the target.
  // Each hit: two rings spread from the target's body (one square to the aim, one flat) over 14 frames; on even hits an impact
  // without its ground ring.
  BUG_BUZZ = {
    hideParticles: isGlowing,
    frame(use, kit) {
      const frame = kit.frame,
        data = use.data,
        user = use.f,
        target = use.t,
        fade = endProgress(use, kit, 12);
      if (fade >= 1) return;
      const palette = BUG_PALETTE,
        alpha = Math.min(1, use.age / 6) * (1 - fade),
        from = use.live ? (data.from = kit.body(user)) : data.from,
        to = use.live ? (data.to = kit.body(target)) : data.to;
      if (!from || !to) return;
      const lineDir = to.clone().sub(from),
        length = lineDir.length() + 16;
      lineDir.normalize();
      const quat = zAxisTo(lineDir),
        dir = aim(kit, user, target),
        side = perp(dir),
        radius = user.radius || 12;
      if (use.live)
        for (const sign of [-1, 1])
          for (let i = 0; i < 3; i++) {
            const flap = Math.sin(frame * 2.3 + i * 2.1) * 0.5,
              wingDir = side
                .clone()
                .multiplyScalar(sign * Math.cos(flap))
                .add(vec3(0, 0.55 + Math.sin(flap), 0))
                .addScaledVector(dir, -0.4)
                .normalize(),
              wingRoot = from
                .clone()
                .addScaledVector(side, sign * radius * 0.5)
                .add(vec3(0, kit.H(user) * 0.25, 0));
            kit.box(
              wingRoot.clone().addScaledVector(wingDir, radius * 0.8 + 4),
              [radius * 1.2 + 8, 1.2, 5],
              i ? palette[2] : palette[1],
              alpha * (i ? 0.35 : 0.8),
              {
                q: alongQuat(wingDir, dir),
              },
            );
          }
      for (let i = 0; i < 5; i++) {
        const phase = (i / 5 + use.age * 0.04) % 1,
          ringPos = from.clone().addScaledVector(lineDir, radius + phase * length),
          ringRadius = 6 + phase * length * 0.26,
          wobble = 1 + 0.08 * Math.sin(frame * 1.7 + i);
        (fullCircle(
          kit,
          ringPos,
          roll(quat, i * 0.4),
          ringRadius * wobble,
          5.4 * (1 - phase * 0.4),
          i % 2 ? palette[0] : palette[3],
          alpha * Math.min(1, 6 * phase) * (1 - phase * phase),
          false,
          10,
        ),
          fullCircle(
            kit,
            ringPos,
            roll(quat, i * 0.4),
            ringRadius * wobble * 0.78,
            2.4,
            i % 2 ? palette[1] : BUG_RED,
            alpha * Math.min(1, 6 * phase) * (1 - phase * phase) * 0.9,
            false,
            10,
          ));
      }
      const aimAngle = Math.atan2(dir.z, dir.x);
      for (let i = 0; i < 4; i++) {
        const phase = (i / 4 + use.age * 0.04) % 1,
          ground = kit.feet(user).setY(2.5);
        kit.arc(
          ground,
          LAY_FLAT,
          radius + 8 + phase * (length - 8),
          aimAngle - 0.55,
          aimAngle + 0.55,
          3.2 * (1 - phase * 0.5),
          i % 2 ? palette[1] : palette[0],
          alpha * Math.min(1, 6 * phase) * (1 - phase * phase),
          false,
          8,
        );
      }
    },
    hit(use, kit, hit) {
      const target = hit.t,
        body = kit.body(target),
        dir = aim(kit, use.f, target),
        scale = sizeOf(kit, target),
        ringQuat = zAxisTo(dir),
        radius = (target.radius || 12) * 1.3;
      (kit.spawn(14, (progress) => {
        (fullCircle(
          kit,
          body,
          ringQuat,
          (6 + 24 * easeOut(progress)) * scale,
          3.4 * (1 - progress) + 0.6,
          BUG_PALETTE[0],
          1 - progress * progress,
          false,
          10,
        ),
          fullCircle(
            kit,
            body,
            LAY_FLAT,
            radius * (1 + 1.2 * easeOut(progress)),
            3 * (1 - progress) + 0.6,
            BUG_PALETTE[1],
            1 - progress * progress,
            false,
            10,
          ));
      }),
        hit.n % 2 === 0 &&
          impact(kit, body, BUG_PALETTE, 0.8 * scale, dir, {
            ring: false,
          }));
    },
  },
  // Moonlight's pixel crescent, its moon yellow, the fairy palette and the green of its healing plus signs.
  MOON_SHAPE = ['..####.', '.###...', '###....', '###....', '###....', '.###...', '..####.'],
  MOON_PALETTE = [
    [255, 238, 176],
    [255, 214, 120],
    [255, 250, 226],
    [226, 170, 226],
  ],
  FAIRY = paletteOf('fairy'),
  HEAL_GREEN = [130, 236, 150],
  // Moonlight: until 18 frames after the move ends. A pixel crescent moon rises over the user's head over 16 frames (and sinks 8
  // units as it fades), turning slowly, in a faint pink glow with five small stars circling it. Two faint additive columns of
  // light (yellow, pink) stand from the ground to 20 units under the moon, nine sparkles drift down them, three green plus signs
  // rise around the user and a yellow ring lies on the ground. At the end: a shock ring at its feet and a burst of yellow, pink
  // and green cubes. There is no hit hook.
  MOONLIGHT = {
    hideParticles: isGlowing,
    frame(use, kit) {
      const frame = kit.frame,
        user = use.f,
        fade = endProgress(use, kit, 18);
      if (fade >= 1) return;
      const alpha = Math.min(1, use.age / 8) * (1 - fade),
        rise = easeOut(use.age / 16),
        height = kit.H(user),
        feet = kit.feet(user),
        dir = aim(kit, user, use.t),
        radius = (user.radius || 12) * 1.3 + 5,
        quat = show(dir),
        moonPos = feet.clone().add(vec3(0, height + 26 + 14 * rise - 8 * fade, 0)),
        moonQuat = roll(yawQuat(frame * 0.07), -0.35),
        beamHeight = moonPos.y - feet.y - 20;
      (kit.voxels(MOON_SHAPE, moonPos, 4.6, moonQuat, MOON_PALETTE[0], alpha, false, 2), kit.glow(moonPos, 24, FAIRY[0], 0.15 * alpha));
      for (let i = 0; i < 5; i++) {
        const angle = i * 1.257 + frame * 0.04,
          orbit = 22 + 4 * Math.sin(frame * 0.1 + i);
        kit.voxels(
          'star',
          moonPos.clone().add(vec3(Math.cos(angle) * orbit, Math.sin(angle) * orbit * 0.6 + 2, Math.sin(angle * 1.3) * 6)),
          1,
          moonQuat,
          i % 2 ? FAIRY[1] : MOON_PALETTE[0],
          alpha,
          false,
          1,
        );
      }
      (kit.box(vec3(feet.x, feet.y + beamHeight * 0.5, feet.z), [radius * 1.7, beamHeight, radius * 1.7], MOON_PALETTE[0], 0.1 * alpha, {
        add: true,
        yaw: 0.4,
      }),
        kit.box(vec3(feet.x, feet.y + beamHeight * 0.5, feet.z), [radius, beamHeight, radius], FAIRY[0], 0.1 * alpha, {
          add: true,
          yaw: 1.2,
        }));
      for (let i = 0; i < 9; i++) {
        const rand = kit.rnd(use.seed, i),
          drop = beamHeight - ((use.age * (1 + rand) + rand * beamHeight) % beamHeight),
          angle = i * 0.7 + frame * 0.03;
        kit.box(
          vec3(feet.x + Math.cos(angle) * radius * 0.75, feet.y + drop, feet.z + Math.sin(angle) * radius * 0.75),
          2.4,
          i % 2 ? MOON_PALETTE[0] : FAIRY[1],
          alpha * Math.min(1, drop / 10),
          {
            yaw: frame * 0.1 + i,
            pitch: 0.78,
          },
        );
      }
      for (let i = 0; i < 3; i++) {
        const phase = (use.age * 0.03 + i / 3) % 1,
          angle = i * 2.1 + 0.6;
        kit.voxels(
          'plus',
          vec3(feet.x + Math.cos(angle) * radius, feet.y + height * (0.2 + 0.9 * phase), feet.z + Math.sin(angle) * radius),
          1.6,
          quat,
          HEAL_GREEN,
          alpha * Math.min(1, 5 * phase) * (1 - phase),
          false,
          1.3,
        );
      }
      fullCircle(
        kit,
        vec3(feet.x, feet.y + 1, feet.z),
        LAY_FLAT,
        radius * (1.1 + 0.08 * Math.sin(frame * 0.3)),
        2.4,
        MOON_PALETTE[0],
        0.9 * alpha,
        false,
        10,
      );
    },
    end(use, kit) {
      const user = use.f,
        feet = kit.feet(user);
      (kit.shock(vec3(feet.x, 0.8, feet.z), 6, 40, MOON_PALETTE[0], 18, 3.6, false),
        kit.burst(kit.body(user), 8, 2.6, [MOON_PALETTE[0], FAIRY[1], HEAL_GREEN], 26, {
          size: 2.6,
          up: 1.2,
          grav: 0.04,
        }));
    },
  },
  // Metal Burst: while live, two tall steel plates cross in an X in front of the user (each with a light strip, a spike on top
  // and a gold bar at its base), six steel panels circle it and a ring lies at its feet, with a shock ring spreading from it every
  // 12 frames. Each hit: a shock ring at the user's feet and a pop at its body; seven steel shards fly 0–2 frames apart from the
  // user's body to points around the target's near side over 7 frames, with thin hot streaks, and stay until frame 22; 7 frames
  // in, two slashes (dark and main, hot edges) cross there over 18 frames, with an impact and a spikeBurst. The move's own 2D
  // lights and glowing particles are hidden.
  METAL_BURST = {
    hideParticles: isGlowing,
    hideLights: () => true,
    frame(use, kit) {
      if (!use.live) return;
      const frame = kit.frame,
        user = use.f,
        body = kit.body(user),
        height = kit.H(user),
        radius = (user.radius || 12) * 1.5 + 5,
        dir = aim(kit, user, use.t),
        alpha = Math.min(1, use.age / 5),
        quat = facing(dir),
        palette = STEEL,
        shieldPos = body.clone().addScaledVector(dir, radius * 0.9);
      for (const sign of [-1, 1]) {
        const plateQuat = roll(quat, sign * 0.62);
        (kit.box(shieldPos, [5.4, height * 1.6, 2.6], palette[0], alpha, {
          q: plateQuat,
        }),
          kit.box(shieldPos.clone().addScaledVector(dir, 1.5), [1.8, height * 1.6, 1.4], palette[1], alpha, {
            q: plateQuat,
          }),
          kit.spike(shieldPos.clone().add(vec3(0, height * 0.8, 0).applyQuaternion(plateQuat)), 8, 5.4, palette[0], alpha, {
            dir: vec3(0, 1, 0).applyQuaternion(plateQuat),
          }),
          kit.box(shieldPos.clone().add(vec3(0, -height * 0.5, 0).applyQuaternion(plateQuat)), [12, 3, 3.6], GOLD[0], alpha, {
            q: plateQuat,
          }));
      }
      for (let i = 0; i < 6; i++) {
        const angle = frame * 0.07 + (i * TAU) / 6;
        kit.box(
          vec3(
            body.x + Math.cos(angle) * radius,
            body.y + Math.sin(frame * 0.1 + i * 2) * height * 0.22,
            body.z + Math.sin(angle) * radius,
          ),
          [10, 13, 2.6],
          palette[i % 2 ? 1 : 3],
          alpha,
          {
            yaw: -angle + Math.PI / 2,
          },
        );
      }
      const feet = kit.feet(user);
      (fullCircle(kit, vec3(feet.x, feet.y + 1, feet.z), LAY_FLAT, radius * 1.15, 3.4, palette[1], alpha, false, 8),
        use.age % 12 === 0 && kit.shock(vec3(feet.x, 0.8, feet.z), radius, radius * 1.8, palette[1], 12, 2.6, false));
    },
    hit(use, kit, hit) {
      const palette = STEEL,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        side = perp(dir),
        scale = sizeOf(kit, target),
        point = near(kit, user, target, dir),
        userBody = kit.body(user),
        quat = facing(dir),
        slashRadius = kit.H(target) * 0.62,
        seed = use.seed + hit.n * 31;
      (kit.shock(kit.feet(user).setY(0.8), 6, 44, palette[1], 14, 4, false), kit.pop(userBody, 12, palette[1], 8, false));
      for (let i = 0; i < 7; i++) {
        const tip = point
            .clone()
            .addScaledVector(side, kit.srnd(seed, i) * 12 * scale)
            .add(vec3(0, kit.srnd(seed, i + 9) * 12 * scale, 0)),
          from = userBody
            .clone()
            .addScaledVector(side, (i - 3) * 5)
            .add(vec3(0, kit.srnd(seed, i + 20) * 8, 0)),
          shardDir = tip.clone().sub(from).normalize();
        after(kit, i % 3, () =>
          kit.spawn(22, (progress, age) => {
            const travel = Math.min(1, age / 7),
              alpha = age > 15 ? 1 - (age - 15) / 7 : 1,
              pos = from.clone().lerp(tip, travel);
            (kit.spike(pos.clone().addScaledVector(shardDir, -20 * scale), 24 * scale, 7 * scale, i % 2 ? palette[0] : palette[3], alpha, {
              dir: shardDir,
            }),
              !(travel >= 1) && kit.bar(from.clone().lerp(tip, Math.max(0, travel - 0.4)), pos, 1.6, palette[2], 0.6, true));
          }),
        );
      }
      after(kit, 7, () => {
        (sweepSlash(kit, point, roll(quat, 0.8), slashRadius, palette[3], palette[2], 18),
          sweepSlash(kit, point, roll(quat, Math.PI - 0.8), slashRadius, palette[0], palette[2], 18),
          impact(kit, point, palette, 1.3 * scale, dir),
          spikeBurst(kit, point, quat, 15 * scale, palette, 9, 8, seed));
      });
    },
  },
  // The pixel wing (and its mirror image) of Dual Wingbeat and Flying Press, and their sky blue.
  WING_SHAPE = ['.....##', '...####', '.######', '######.', '.####..', '..##...'],
  WING_SHAPE_MIRRORED = WING_SHAPE.map((row) => [...row].reverse().join('')),
  WING_PALETTE = [
    [130, 186, 255],
    [200, 228, 255],
    [255, 255, 255],
    [80, 130, 220],
  ];
/**
 * A pixel wing at pos in the plane of quat, cell sized: WING_SHAPE when isRight (the frames draw it on the user's right, see
 * perp), else its mirror image, in blue, with a smaller white copy half a cell along the plane's +z and 0.6 of a cell up.
 */
function drawWing(kit, pos, quat, cell, isRight, alpha = 1) {
  const shape = isRight ? WING_SHAPE : WING_SHAPE_MIRRORED,
    normal = vec3(0, 0, 1).applyQuaternion(quat);
  (kit.voxels(shape, pos, cell, quat, WING_PALETTE[0], alpha, false, 1.5),
    kit.voxels(
      shape,
      pos
        .clone()
        .addScaledVector(normal, cell * 0.5)
        .add(vec3(0, cell * 0.6, 0)),
      cell * 0.6,
      quat,
      WING_PALETTE[2],
      alpha,
      false,
      1.4,
    ));
}
// Dual Wingbeat: while live, two pixel wings at the user's sides, a little behind its body, angled out and flapping. Each hit: a
// big wing (bigger on odd hits) sweeps across in front of the target over 7 frames, from one side to the other (the other way on
// odd hits), dropping and turning as it goes, and fades by frame 14; a blue slash with a white edge sweeps around the target on
// the side facing the user for 11 frames; 4 frames in, an impact and a burst thrown sideways, and on odd hits a shock ring.
const DUAL_WINGBEAT = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      if (!use.live) return;
      const user = use.f,
        dir = aim(kit, user, use.t),
        side = perp(dir),
        quat = facing(dir),
        body = kit.body(user),
        radius = user.radius || 12,
        height = kit.H(user),
        cell = Math.max(1.6, Math.min(2.3, height * 0.05)),
        flap = Math.sin(use.age * 0.55) * 0.5,
        alpha = Math.min(1, use.age / 5);
      for (const sign of [-1, 1])
        drawWing(
          kit,
          body
            .clone()
            .addScaledVector(side, sign * (radius * 0.7 + cell * 3))
            .add(vec3(0, height * 0.1 + Math.abs(flap) * 3, 0))
            .addScaledVector(dir, -radius * 0.5),
          roll(quat.clone().multiply(yawQuat(sign * 0.75)), sign * (0.15 + flap)),
          cell,
          sign > 0,
          alpha,
        );
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        side = perp(dir),
        // (quat is not used; the wing is turned with show.)
        quat = facing(dir),
        scale = sizeOf(kit, target),
        isOdd = hit.n % 2,
        direction = isOdd ? -1 : 1,
        power = isOdd ? 1.35 : 1,
        point = near(kit, user, target, dir),
        height = kit.H(target),
        cell = 2.5 * scale * power,
        radius = (target.radius || 12) * 1.3 + 5,
        wingQuat = show(dir),
        across = vec3(1, 0, 0).applyQuaternion(wingQuat);
      (kit.spawn(14, (progress, age) => {
        const travel = Math.min(1, age / 7),
          swing = easeOut(travel),
          pos = point
            .clone()
            .addScaledVector(across, direction * (40 - 52 * swing) * scale)
            .add(vec3(0, height * (0.3 - 0.2 * swing), 0)),
          alpha = age > 9 ? 1 - (age - 9) / 5 : 1;
        drawWing(kit, pos, roll(wingQuat, direction * (0.9 - 1.5 * swing)), cell, direction < 0, alpha);
      }),
        sweepAround(
          kit,
          kit.body(target),
          radius,
          Math.atan2(-dir.z, -dir.x),
          1.6,
          height * 0.5 * power,
          WING_PALETTE[0],
          WING_PALETTE[2],
          11,
          -direction,
        ),
        after(kit, 4, () => {
          (impact(kit, point, WING_PALETTE, (isOdd ? 1.2 : 0.8) * scale, side.clone().multiplyScalar(-direction)),
            kit.burst(point, isOdd ? 12 : 7, 2.6, [WING_PALETTE[1], WING_PALETTE[2], WING_PALETTE[0]], 34, {
              size: 2.8 * scale,
              up: 0.8,
              grav: 0.05,
              dir: side.clone().multiplyScalar(-direction),
              spread: 0.9,
            }),
            isOdd && kit.shock(kit.feet(target).setY(0.8), 6, 44 * scale, WING_PALETTE[1], 18, 4, false));
        }));
    },
  },
  // Drum Beating's wood brown and leaf green, and the cream of the drum skin.
  DRUM_PALETTE = [
    [150, 104, 56],
    [104, 180, 70],
    [220, 240, 170],
    [92, 62, 32],
  ],
  DRUM_SKIN = [240, 226, 190],
  // Drum Beating: while live, a drum stands on the ground just in front of the user (a brown body, a cream skin that dips on each
  // beat, green rims top and bottom) and two drumsticks beat it by turns. Every 10 frames, on the beat, a green shock ring spreads
  // from it and a green note rises. A row of up to twelve roots pokes up and down out of the ground from the drum toward the
  // target, in a wave. Each hit: for 40 frames five roots curl up out of the ground around the target over 7 frames and arch over
  // it, each with a leaf at its tip once curled far enough, fading over the last quarter; a ring of wooden spikes at its feet; 3
  // frames in, a green impact and a burst of leaves and wood.
  DRUM_BEATING = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      if (!use.live) return;
      const frame = kit.frame,
        user = use.f,
        target = use.t,
        dir = aim(kit, user, target),
        side = perp(dir),
        alpha = Math.min(1, use.age / 5),
        feet = kit.feet(user),
        radius = user.radius || 12,
        drumPos = vec3(feet.x + dir.x * (radius + 11), 0, feet.z + dir.z * (radius + 11)),
        drumRadius = 10.5,
        drumHeight = 12,
        // Frames since the last beat (one every 10 frames); the skin dips for 3 frames after it.
        beat = use.age % 10,
        dip = beat < 3 ? 1 - beat / 3 : 0;
      (kit.arc(
        vec3(drumPos.x, drumHeight / 2 + 1, drumPos.z),
        LAY_FLAT,
        drumRadius,
        0,
        TAU,
        drumHeight,
        DRUM_PALETTE[0],
        alpha,
        false,
        8,
        false,
      ),
        kit.ball(vec3(drumPos.x, drumHeight + 1.2 - dip, drumPos.z), [drumRadius * 0.98, 1.2, drumRadius * 0.98], DRUM_SKIN, alpha),
        fullCircle(kit, vec3(drumPos.x, drumHeight + 1, drumPos.z), LAY_FLAT, drumRadius * 1.08, 2, DRUM_PALETTE[1], alpha, false, 8),
        fullCircle(kit, vec3(drumPos.x, 1.6, drumPos.z), LAY_FLAT, drumRadius * 1.08, 2, DRUM_PALETTE[1], alpha, false, 8));
      for (const sign of [-1, 1]) {
        const lift = Math.max(0, Math.sin(use.age * 0.628 + (sign > 0 ? 0 : Math.PI))) * 11,
          stickTip = vec3(drumPos.x + side.x * sign * 3.5, drumHeight + 2 + lift, drumPos.z + side.z * sign * 3.5);
        (kit.bar(
          stickTip
            .clone()
            .addScaledVector(dir, -9)
            .add(vec3(0, 7, 0)),
          stickTip,
          2,
          [226, 190, 120],
          alpha,
        ),
          kit.box(stickTip, 3, [250, 240, 214], alpha));
      }
      beat === 0 &&
        (kit.shock(vec3(drumPos.x, 0.8, drumPos.z), 6, 44, DRUM_PALETTE[1], 14, 3.4, false),
        kit.spawn(14, (progress) =>
          kit.voxels(
            'note',
            vec3(drumPos.x, drumHeight + 8 + 16 * progress, drumPos.z).addScaledVector(side, Math.sin(use.age) * 6),
            1.6,
            show(dir),
            DRUM_PALETTE[1],
            1 - progress * progress,
            false,
            1.3,
          ),
        ));
      // The ground between the drum and the target; a root every 12 units of it.
      const gap = Math.hypot(target.x - user.x, target.y - user.y) - radius - 11 - (target.radius || 12) * 0.5;
      for (let i = 0, count = Math.max(0, Math.min(12, Math.floor(gap / 12))); i < count; i++) {
        const distance = drumRadius + 6 + i * 12,
          rootHeight = 7 * Math.max(0, Math.sin(use.age * 0.63 - i * 0.9)) + 1;
        kit.spike(
          vec3(
            drumPos.x + dir.x * distance + side.x * kit.srnd(use.seed, i) * 4,
            0,
            drumPos.z + dir.z * distance + side.z * kit.srnd(use.seed, i) * 4,
          ),
          rootHeight,
          4.4,
          DRUM_PALETTE[i % 2 ? 0 : 3],
          alpha,
          {
            dir: vec3(dir.x * 0.4, 1, dir.z * 0.4).normalize(),
            yaw: i,
          },
        );
      }
    },
    hit(use, kit, hit) {
      const target = hit.t,
        feet = kit.feet(target),
        height = kit.H(target),
        radius = (target.radius || 12) * 1.3 + 3,
        scale = sizeOf(kit, target),
        seed = use.seed + hit.n * 13,
        ground = vec3(feet.x, 0, feet.z);
      (kit.spawn(40, (progress, age) => {
        const curl = easeOut(age / 7),
          alpha = progress > 0.75 ? 1 - (progress - 0.75) / 0.25 : 1;
        for (let i = 0; i < 5; i++) {
          const angle = (i * TAU) / 5 + kit.rnd(seed, i),
            out = vec3(Math.cos(angle), 0, Math.sin(angle)),
            rootLength = height * (0.55 + 0.2 * kit.rnd(seed, i + 5)),
            rootBase = ground.clone().addScaledVector(out, radius - rootLength * 0.25);
          if (
            // An arc in the upright plane through out: from the ground outside, up over rootBase and in toward the target.
            (kit.arc(rootBase, alongQuat(out), rootLength, -0.2, 2.5 * curl, 9 * scale, DRUM_PALETTE[i % 2 ? 3 : 0], alpha, false, 9, true),
            curl > 0.6)
          ) {
            const tipAngle = 2.5 * curl,
              tip = rootBase
                .clone()
                .addScaledVector(out, Math.cos(tipAngle) * rootLength)
                .add(vec3(0, Math.sin(tipAngle) * rootLength, 0));
            kit.voxels('leaf', tip, 1.5 * scale, yawQuat(angle), DRUM_PALETTE[1], alpha, false, 1.3);
          }
        }
      }),
        kit.spikes(ground, 6, radius * 1.2, height * 0.7, [DRUM_PALETTE[0], DRUM_PALETTE[3], DRUM_PALETTE[1]], 36, {
          ring: true,
          lean: 0.7,
          wide: 0.26,
        }),
        after(kit, 3, () => {
          (impact(kit, kit.body(target), [DRUM_PALETTE[1], DRUM_PALETTE[2], DRUM_PALETTE[2], DRUM_PALETTE[0]], 1 * scale, null),
            kit.burst(kit.body(target), 9, 3, [DRUM_PALETTE[1], DRUM_PALETTE[0], [70, 150, 50]], 28, {
              size: 2.8 * scale,
              up: 1.1,
            }));
        }));
    },
  },
  // Curse's purple.
  CURSE_PALETTE = [
    [96, 60, 170],
    [150, 110, 236],
    [226, 214, 246],
    [28, 14, 56],
  ],
  // Curse: until 16 frames after the move ends. A dark pool spreads under the user over 12 frames, ringed by nine purple spikes
  // that bob up and down; a pale pixel skull rises over its head in a purple glow, three small skulls circle it and six cubes rise
  // around it. At the end: a shock ring, and for 30 frames two red arrows rise at its sides while a blue arrow, upside down,
  // sinks between them. There is no hit hook.
  CURSE = {
    hideParticles: isGlowing,
    frame(use, kit) {
      const frame = kit.frame,
        user = use.f,
        fade = endProgress(use, kit, 16);
      if (fade >= 1) return;
      const alpha = Math.min(1, use.age / 8) * (1 - fade),
        feet = kit.feet(user),
        height = kit.H(user),
        radius = (user.radius || 12) * 1.3 + 5,
        dir = aim(kit, user, use.t),
        quat = show(dir),
        ground = vec3(feet.x, 0, feet.z);
      drawPool(kit, ground, radius * 1.35 * easeOut(use.age / 12), CURSE_PALETTE[3], CURSE_PALETTE[0], 0.92 * alpha);
      for (let i = 0; i < 9; i++) {
        const angle = (i * TAU) / 9 + frame * 0.02,
          spikeHeight = (9 + 9 * Math.abs(Math.sin(frame * 0.27 + i * 1.9))) * alpha;
        kit.spike(
          vec3(ground.x + Math.cos(angle) * radius * 1.15, 0, ground.z + Math.sin(angle) * radius * 1.15),
          spikeHeight,
          5,
          i % 2 ? CURSE_PALETTE[3] : CURSE_PALETTE[0],
          1,
          {
            dir: vec3(-Math.cos(angle) * 0.2, 1, -Math.sin(angle) * 0.2).normalize(),
            yaw: angle,
          },
        );
      }
      const skullPos = feet.clone().add(vec3(0, height + 13 + 3 * Math.sin(frame * 0.1) + 8 * easeOut(use.age / 14), 0));
      (kit.voxels('skull', skullPos, 3.4, quat, CURSE_PALETTE[2], alpha, false, 1.6),
        kit.glow(skullPos, 20, CURSE_PALETTE[0], 0.3 * alpha));
      for (let i = 0; i < 3; i++) {
        const angle = use.age * 0.12 + (i * TAU) / 3;
        kit.voxels(
          'skull',
          vec3(
            feet.x + Math.cos(angle) * radius * 1.3,
            feet.y + height * 0.5 + Math.sin(angle * 2 + i) * 4,
            feet.z + Math.sin(angle) * radius * 1.3,
          ),
          1.5,
          yawQuat(-angle + Math.PI / 2),
          CURSE_PALETTE[1],
          alpha,
          false,
          1.4,
        );
      }
      for (let i = 0; i < 6; i++) {
        const rand = kit.rnd(use.seed, i),
          rise = (use.age * (0.7 + rand) + rand * height) % (height * 1.2),
          angle = i * 1.05;
        kit.box(
          vec3(feet.x + Math.cos(angle) * radius * 0.8, feet.y + rise, feet.z + Math.sin(angle) * radius * 0.8),
          2.6,
          i % 2 ? CURSE_PALETTE[3] : CURSE_PALETTE[0],
          alpha * (1 - rise / (height * 1.2)),
        );
      }
    },
    end(use, kit) {
      const user = use.f,
        dir = aim(kit, user, use.t),
        quat = show(dir),
        downQuat = roll(quat, Math.PI),
        across = vec3(1, 0, 0).applyQuaternion(quat);
      (kit.shock(kit.feet(user).setY(0.8), 6, 38, CURSE_PALETTE[1], 16, 3.4, false),
        kit.spawn(30, (progress) => {
          const body = kit.body(user),
            height = kit.H(user),
            alpha = 1 - progress * progress;
          for (const sign of [-1, 1])
            kit.voxels(
              'arrow',
              body
                .clone()
                .addScaledVector(across, sign * 9)
                .add(vec3(0, height * 0.3 + height * 0.8 * easeOut(progress), 0)),
              1.7,
              quat,
              [255, 110, 90],
              alpha,
              false,
              1.3,
            );
          kit.voxels(
            'arrow',
            body.clone().add(vec3(0, height * 0.9 - height * 0.8 * easeOut(progress), 0)),
            1.7,
            downQuat,
            [110, 160, 255],
            alpha,
            false,
            1.3,
          );
        }));
    },
  },
  // A magnet's red and its silver tips.
  MAGNET_RED = [226, 60, 50],
  MAGNET_TIP = [226, 232, 240];
/** A pixel horseshoe magnet at pos in the plane of quat, sized by scale: a red top bar, two red legs and silver tips at their feet. */
function drawMagnet(kit, pos, quat, scale, alpha = 1) {
  const point = (x, y) => pos.clone().add(vec3(x * scale, y * scale, 0).applyQuaternion(quat));
  kit.box(point(0, 3), [8.2 * scale, 2.8 * scale, 2.8 * scale], MAGNET_RED, alpha, {
    q: quat,
  });
  for (const x of [-2.7, 2.7])
    (kit.box(point(x, 0.2), [2.8 * scale, 4.4 * scale, 2.8 * scale], MAGNET_RED, alpha, {
      q: quat,
    }),
      kit.box(point(x, -3), [3 * scale, 2.4 * scale, 3 * scale], MAGNET_TIP, alpha, {
        q: quat,
      }));
}
// Magnet Rise: until 20 frames after the move ends. Three horseshoe magnets circle the user's body, bobbing, each sending a small
// bolt down to the ground near its feet every third frame (by turns). Four rings (yellow and orange) sink from 0.2 of its height
// (+ 6) above its feet to the ground, widening as they go, over a light ring on the ground, and four yellow arrows rise around it.
// There is no hit hook.
const MAGNET_RISE = {
    hideParticles: isGlowing,
    frame(use, kit) {
      const frame = kit.frame,
        user = use.f,
        fade = endProgress(use, kit, 20);
      if (fade >= 1) return;
      const alpha = Math.min(1, use.age / 6) * (1 - fade),
        feet = kit.feet(user),
        body = kit.body(user),
        height = kit.H(user),
        orbit = (user.radius || 12) * 1.5 + 6,
        palette = ELECTRIC_PALETTE,
        ringTop = feet.y + height * 0.2 + 6;
      for (let i = 0; i < 3; i++) {
        const angle = use.age * 0.1 + (i * TAU) / 3,
          magnetPos = vec3(
            body.x + Math.cos(angle) * orbit,
            body.y + height * 0.25 + Math.sin(use.age * 0.13 + i * 2) * 3,
            body.z + Math.sin(angle) * orbit,
          );
        (drawMagnet(kit, magnetPos, yawQuat(-angle + Math.PI / 2), 1.25, alpha),
          (frame + i) % 3 === 0 &&
            kit.bolt(
              magnetPos.clone().add(vec3(0, -5, 0)),
              vec3(body.x + Math.cos(angle) * orbit * 0.4, feet.y + 1, body.z + Math.sin(angle) * orbit * 0.4),
              1.6,
              palette[i % 2],
              alpha,
              frame * 3 + i,
              4,
              4,
              false,
            ));
      }
      for (let i = 0; i < 4; i++) {
        const phase = (use.age * 0.045 + i / 4) % 1;
        fullCircle(
          kit,
          vec3(feet.x, Math.max(1, ringTop * (1 - phase)), feet.z),
          LAY_FLAT,
          orbit * (0.45 + 0.75 * phase),
          2.6,
          i % 2 ? palette[0] : palette[3],
          alpha * Math.min(1, 5 * phase) * (1 - phase * 0.7),
          false,
          10,
        );
      }
      kit.ring(vec3(feet.x, 0.9, feet.z), orbit * 1.25, 3, palette[1], 0.7 * alpha, false);
      for (let i = 0; i < 4; i++) {
        const phase = (use.age * 0.04 + i / 4) % 1,
          angle = i * 1.57 + 0.8;
        kit.voxels(
          'arrow',
          vec3(feet.x + Math.cos(angle) * orbit * 0.9, feet.y + 2 + phase * height * 1.2, feet.z + Math.sin(angle) * orbit * 0.9),
          1.2,
          yawQuat(-angle + Math.PI / 2),
          palette[0],
          alpha * Math.min(1, 5 * phase) * (1 - phase),
          false,
          1.3,
        );
      }
    },
  },
  // Clangorous Soul's gold scales, the dragon palette, and the colours of the five arrows at its end.
  SCALE_PALETTE = [
    [226, 186, 70],
    [255, 226, 130],
    [255, 250, 220],
    [150, 110, 30],
  ],
  DRAGON = paletteOf('dragon'),
  ARROW_COLORS = [
    [255, 110, 90],
    [255, 176, 70],
    [255, 226, 90],
    [130, 226, 120],
    [110, 170, 255],
  ],
  // Clangorous Soul: until 14 frames after the move ends. Six gold scales circle the user's body; on a 14-frame beat they snap in
  // close and drift out again, and the circle turns a step each beat. On frame 4 of each beat, while live, two rings spread flat
  // from its body (gold turning dragon light, and a dragon purple one that rises), gold cubes burst and a gold note rises.
  // Dragon-coloured bars rise around its feet over a ring on the ground. At the end: a shock ring, a pop, and five arrows in five
  // colours that rise in a row across the user one after another. There is no hit hook.
  CLANGOROUS_SOUL = {
    hideParticles: isGlowing,
    frame(use, kit) {
      const frame = kit.frame,
        user = use.f,
        fade = endProgress(use, kit, 14);
      if (fade >= 1) return;
      const alpha = Math.min(1, use.age / 6) * (1 - fade),
        body = kit.body(user),
        feet = kit.feet(user),
        height = kit.H(user),
        radius = (user.radius || 12) * 1.2 + 6,
        // How far into the 14-frame beat; the scales pull in over its first 31% and drift out after 35%.
        cycle = (use.age % 14) / 14,
        orbit = radius * (2.3 - 1.3 * easeOut(Math.min(1, cycle * 3.2)) + 0.5 * Math.max(0, cycle - 0.35)),
        turn = Math.floor(use.age / 14) * 0.52;
      for (let i = 0; i < 6; i++) {
        const angle = (i * TAU) / 6 + turn,
          scalePos = vec3(body.x + Math.cos(angle) * orbit, body.y + Math.sin(i * 2.1) * height * 0.22, body.z + Math.sin(angle) * orbit),
          yaw = -angle + Math.PI / 2;
        (kit.box(scalePos, [9, 11, 2.4], SCALE_PALETTE[i % 2 ? 0 : 3], alpha, {
          yaw: yaw,
        }),
          kit.box(scalePos, [5.4, 6.6, 3.6], SCALE_PALETTE[1], alpha, {
            yaw: yaw,
          }),
          kit.spike(scalePos.clone().add(vec3(0, -5.5, 0)), 5, 6, SCALE_PALETTE[i % 2 ? 0 : 3], alpha, {
            dir: DOWN,
            yaw: yaw,
          }));
      }
      if (use.live && use.age % 14 === 4) {
        const centre = body.clone(),
          dir = aim(kit, user, use.t);
        (kit.spawn(16, (progress) => {
          (fullCircle(
            kit,
            centre,
            LAY_FLAT,
            radius * (1 + 2.6 * easeOut(progress)),
            3.6 * (1 - progress) + 0.6,
            progress < 0.5 ? SCALE_PALETTE[1] : DRAGON[1],
            1 - progress * progress,
            false,
            10,
          ),
            fullCircle(
              kit,
              centre.clone().add(vec3(0, 8 * progress, 0)),
              LAY_FLAT,
              radius * (0.8 + 1.8 * easeOut(progress)),
              2 * (1 - progress) + 0.4,
              DRAGON[0],
              1 - progress * progress,
              false,
              10,
            ));
        }),
          kit.burst(centre, 8, 3, [SCALE_PALETTE[0], SCALE_PALETTE[1], SCALE_PALETTE[2]], 18, {
            size: 2.2,
          }),
          kit.spawn(18, (progress) =>
            kit.voxels(
              'note',
              centre.clone().add(vec3(kit.srnd(frame, 1) * radius, height * 0.6 + 16 * progress, kit.srnd(frame, 2) * radius)),
              1.7,
              show(dir),
              SCALE_PALETTE[1],
              1 - progress * progress,
              false,
              1.3,
            ),
          ));
      }
      for (let i = 0; i < 8; i++) {
        const rand = kit.rnd(use.seed, i),
          rise = (use.age * (1 + rand) + rand * height * 1.4) % (height * 1.4),
          angle = i * 0.8 + frame * 0.04;
        kit.box(
          vec3(feet.x + Math.cos(angle) * radius * 0.9, feet.y + rise, feet.z + Math.sin(angle) * radius * 0.9),
          [2.2, 5, 2.2],
          DRAGON[i % 2],
          alpha * (1 - rise / (height * 1.4)),
        );
      }
      kit.ring(vec3(feet.x, 0.9, feet.z), radius * 1.4, 3, DRAGON[1], 0.7 * alpha, false);
    },
    end(use, kit) {
      const user = use.f,
        dir = aim(kit, user, use.t),
        quat = show(dir),
        across = vec3(1, 0, 0).applyQuaternion(quat);
      (kit.shock(kit.feet(user).setY(0.8), 6, 46, SCALE_PALETTE[1], 18, 4, false),
        kit.pop(kit.body(user), 12, DRAGON[0], 9, false),
        kit.spawn(34, (progress) => {
          const body = kit.body(user),
            height = kit.H(user);
          for (let i = 0; i < 5; i++) {
            const lift = clamp01(progress * 1.3 - i * 0.06);
            lift <= 0 ||
              kit.voxels(
                'arrow',
                body
                  .clone()
                  .addScaledVector(across, (i - 2) * 8)
                  .add(vec3(0, height * 0.2 + height * 0.9 * easeOut(lift) + Math.abs(i - 2) * -2, 0)),
                1.5,
                quat,
                ARROW_COLORS[i],
                1 - lift * lift,
                false,
                1.3,
              );
          }
        }));
    },
  },
  // Mirror Move's glass blue.
  MIRROR_PALETTE = [
    [140, 200, 250],
    [210, 238, 255],
    [255, 255, 255],
    [84, 130, 214],
  ],
  // Mirror Move: until 10 frames after the move ends, a mirror stands on the ground in front of the user, turned toward the viewer;
  // it opens over 8 frames and shrinks away at the end: a dark back, a blue pane with a lighter inner pane, a gold frame with a
  // light gold knob on top, two white shine strips that slide across it every 20 frames and four stars twinkling around it
  // (data.pane keeps its centre). Each hit: a flash on the mirror, a beam from it to the target's body for 18 frames (a blue bar
  // and an additive white core, both narrowing), an impact and a burst of blue cubes. The move's own 2D lights are hidden.
  MIRROR_MOVE = {
    hideParticles: isBigGlow,
    hideLights: () => true,
    frame(use, kit) {
      const frame = kit.frame,
        user = use.f,
        fade = endProgress(use, kit, 10);
      if (fade >= 1) return;
      const grow = easeOut(use.age / 8) * (1 - fade),
        dir = aim(kit, user, use.t),
        quat = show(dir),
        across = vec3(1, 0, 0).applyQuaternion(quat),
        height = kit.H(user),
        radius = user.radius || 12,
        width = Math.max(32, radius * 3.2) * grow,
        paneHeight = Math.max(44, height * 1.7) * grow,
        feet = kit.feet(user),
        pane = vec3(feet.x, feet.y + paneHeight * 0.5 + 3, feet.z).addScaledVector(dir, radius + 20);
      if (width < 1) return;
      (kit.box(pane.clone().addScaledVector(dir, 1.4), [width, paneHeight, 1.6], MIRROR_PALETTE[3], 1, {
        q: quat,
      }),
        kit.box(pane, [width, paneHeight, 1.6], MIRROR_PALETTE[0], 0.9, {
          q: quat,
        }),
        kit.box(pane.clone().addScaledVector(dir, -0.6), [width * 0.86, paneHeight * 0.86, 1.2], MIRROR_PALETTE[1], 0.9, {
          q: quat,
        }));
      for (const sign of [-1, 1])
        kit.box(pane.clone().add(vec3(0, sign * paneHeight * 0.5, 0)), [width + 6, 4.6, 4.6], GOLD[0], 1, {
          q: quat,
        });
      for (const sign of [-1, 1])
        kit.box(pane.clone().addScaledVector(across, sign * width * 0.5), [4.6, paneHeight + 6, 4.6], GOLD[0], 1, {
          q: quat,
        });
      kit.box(pane.clone().add(vec3(0, paneHeight * 0.5 + 3.4, 0)), [7, 4, 3.6], GOLD[1], 1, {
        q: quat,
      });
      const shineOffset = (((use.age * 0.05) % 1) - 0.5) * width * 0.8,
        shineQuat = roll(quat, 0.5);
      for (const offset of [0, 5])
        kit.box(
          pane
            .clone()
            .addScaledVector(across, shineOffset + offset)
            .addScaledVector(dir, 1.6),
          [offset ? 1.4 : 3, paneHeight * 0.8, 0.8],
          MIRROR_PALETTE[2],
          0.95,
          {
            q: shineQuat,
          },
        );
      for (let i = 0; i < 4; i++) {
        const phase = (use.age * 0.04 + i / 4) % 1,
          angle = i * 1.57 + frame * 0.05;
        kit.voxels(
          'star',
          pane
            .clone()
            .addScaledVector(across, Math.cos(angle) * width * 0.7)
            .add(vec3(0, Math.sin(angle) * paneHeight * 0.6, 0))
            .addScaledVector(dir, 3),
          1 + phase,
          quat,
          MIRROR_PALETTE[i % 2 ? 1 : 2],
          Math.sin(phase * Math.PI),
          false,
          1,
        );
      }
      use.data.pane = pane;
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        pane = (use.data.pane || kit.front(user, 1.5)).clone(),
        body = kit.body(target);
      (kit.flash(pane, 20, MIRROR_PALETTE[1], 8, 0.6),
        kit.spawn(18, (progress) => {
          (kit.bar(pane, body, 8 * (1 - progress * progress), MIRROR_PALETTE[0], 1 - progress * progress * progress),
            kit.bar(pane, body, 3 * (1 - progress), MIRROR_PALETTE[2], 1 - progress, true));
        }),
        impact(kit, body, MIRROR_PALETTE, 1.1 * scale, dir),
        kit.burst(body, 8, 3, [MIRROR_PALETTE[1], MIRROR_PALETTE[2], MIRROR_PALETTE[0]], 26, {
          size: 3 * scale,
          shrink: false,
        }));
    },
  },
  // Flying Press's fighting palette (with WING_PALETTE).
  PRESS_PALETTE = paletteOf('fighting'),
  // Flying Press: the user's motion is read every frame (userMotion). While live, two pixel wings flap at the user's sides, facing
  // the way it last moved. While it is in the air (over 5 units up) and before the first hit, a fighting-coloured ring spins and
  // closes in on the target's feet about every 14 frames with a blue one inside it, a dark shadow lies on the ground under the
  // user (smaller the higher it is) and, while it falls fast, five speed lines trail up behind it. While it moves fast or rises or
  // falls fast, each frame leaves a fading box at its body. Each hit: an impact thrown downward, the ground bursting under the
  // target, two shock rings 4 frames apart, a burst of blue and white cubes, and two bars that cross in an X at its body and grow
  // and fade over 12 frames.
  FLYING_PRESS = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      const motion = userMotion(use, kit);
      if (!use.live) return;
      const frame = kit.frame,
        user = use.f,
        target = use.t,
        airHeight = user.z || 0,
        body = kit.body(user),
        height = kit.H(user),
        radius = user.radius || 12,
        dir = motion.dir,
        side = perp(dir),
        quat = facing(dir),
        alpha = Math.min(1, use.age / 5),
        cell = Math.max(1.8, height * 0.07),
        flap = Math.sin(use.age * 0.7) * 0.5;
      for (const sign of [-1, 1])
        drawWing(
          kit,
          body
            .clone()
            .addScaledVector(side, sign * (radius * 0.8 + cell * 3.4))
            .add(vec3(0, height * 0.3 + Math.abs(flap) * 4, 0)),
          roll(quat, sign * (0.2 + flap)),
          cell,
          sign > 0,
          alpha,
        );
      if (airHeight > 5 && !use.hits.length) {
        const targetFeet = kit.feet(target),
          pulse = (use.age * 0.07) % 1,
          ringRadius = (target.radius || 12) * 1.6 + 6;
        if (
          (fullCircle(
            kit,
            vec3(targetFeet.x, 1.2, targetFeet.z),
            yawQuat(frame * 0.1).multiply(LAY_FLAT),
            ringRadius * (1.6 - 0.6 * pulse),
            3,
            PRESS_PALETTE[0],
            0.9 * alpha,
            false,
            8,
          ),
          fullCircle(
            kit,
            vec3(targetFeet.x, 1.6, targetFeet.z),
            yawQuat(-frame * 0.1).multiply(LAY_FLAT),
            ringRadius * 0.6,
            2.4,
            WING_PALETTE[0],
            0.9 * alpha,
            false,
            4,
          ),
          drawPool(kit, vec3(user.x, 0, user.y), radius * Math.max(0.5, 1.2 - airHeight / 160), [30, 26, 30], [60, 50, 56], 0.5 * alpha),
          motion.vy < -1.5)
        )
          for (let i = 0; i < 5; i++) {
            const start = body.clone().add(vec3(kit.srnd(frame, i) * radius, height * 0.5, kit.srnd(frame, i + 9) * radius));
            kit.bar(
              start,
              start.clone().add(vec3(-dir.x * 8, 18 + 20 * kit.rnd(frame, i + 20), -dir.z * 8)),
              1.8,
              i % 2 ? PRESS_PALETTE[1] : WING_PALETTE[1],
              0.85,
            );
          }
      }
      if (motion.hot || Math.abs(motion.vy) > 1.5) {
        const ghostPos = body.clone(),
          color = frame % 2 ? PRESS_PALETTE[0] : WING_PALETTE[0];
        kit.spawn(10, (progress) =>
          kit.box(
            ghostPos,
            [radius * (1 - progress), height * 0.5 * (1 - progress), radius * (1 - progress)],
            color,
            0.5 * (1 - progress),
            {
              yaw: frame,
            },
          ),
        );
      }
    },
    hit(use, kit, hit) {
      const target = hit.t,
        body = kit.body(target),
        feet = kit.feet(target),
        scale = sizeOf(kit, target) * 1.2,
        palette = PRESS_PALETTE;
      (impact(kit, body, palette, 1.5 * scale, vec3(0, -1, 0)), groundBurst(kit, feet, 1 * scale));
      for (let i = 0; i < 2; i++)
        after(kit, i * 4, () => kit.shock(vec3(feet.x, 0.8, feet.z), 8, 60 * scale, i ? WING_PALETTE[1] : palette[0], 20, 5, false));
      kit.burst(body, 12, 3, [WING_PALETTE[1], WING_PALETTE[2], WING_PALETTE[0]], 40, {
        size: 2.8 * scale,
        up: 1.3,
        grav: 0.05,
      });
      const quat = show(aim(kit, use.f, target));
      kit.spawn(12, (progress) => {
        for (const tilt of [0.78, -0.78])
          kit.box(
            body,
            [(10 + 34 * easeOut(progress)) * scale, 4.4 * (1 - progress) * scale + 0.6, 3],
            palette[0],
            1 - progress * progress,
            {
              q: roll(quat, tilt),
            },
          );
      });
    },
  },
  // Flame Wheel's fire.
  FLAME_PALETTE = [
    [255, 96, 28],
    [255, 176, 46],
    [255, 240, 180],
    [170, 36, 20],
  ],
  // Flame Wheel: the user's motion is read every frame (userMotion). While live, a wheel of fire rolls around the user's body in
  // the upright plane along the way it last moved, spinning faster while it moves fast: two rings (main and light, turning
  // opposite ways), eight flame spikes on the rim leaning along the spin and four light cubes inside. While it moves fast, every
  // other frame a flame is left on the ground behind it that shrinks over 20 frames; every third frame two embers rise from its
  // top. Each hit: an impact on the target's near side, a fire ring that spins out there over 13 frames, a ring of fire spikes at
  // its feet and a burst of rising fire cubes.
  FLAME_WHEEL = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      const motion = userMotion(use, kit);
      if (!use.live) return;
      const frame = kit.frame,
        user = use.f,
        body = kit.body(user),
        height = kit.H(user),
        radius = Math.max(user.radius || 12, height * 0.5) * 1.2 + 4,
        dir = motion.dir,
        quat = alongQuat(dir),
        alpha = Math.min(1, use.age / 6),
        spin = -frame * (motion.hot ? 0.55 : 0.3),
        palette = FLAME_PALETTE;
      (fullCircle(kit, body, roll(quat, spin), radius, 5, palette[0], alpha, false, 10),
        fullCircle(kit, body, roll(quat, -spin * 0.7), radius * 0.7, 3.2, palette[1], alpha, false, 8));
      for (let i = 0; i < 8; i++) {
        const angle = spin + (i * TAU) / 8,
          out = vec3(Math.cos(angle), Math.sin(angle), 0).applyQuaternion(quat),
          tangent = vec3(Math.sin(angle), -Math.cos(angle), 0).applyQuaternion(quat);
        kit.spike(
          body.clone().addScaledVector(out, radius * 0.95),
          9 + 4 * Math.sin(frame * 0.8 + i * 2),
          6,
          i % 2 ? palette[1] : palette[3],
          alpha,
          {
            dir: out.clone().addScaledVector(tangent, 0.8).normalize(),
          },
        );
      }
      for (let i = 0; i < 4; i++) {
        const angle = -spin * 1.3 + (i * TAU) / 4,
          out = vec3(Math.cos(angle), Math.sin(angle), 0).applyQuaternion(quat);
        kit.box(body.clone().addScaledVector(out, radius * 0.36), 3.4, palette[1], alpha, {
          yaw: frame * 0.3,
          pitch: 0.78,
        });
      }
      if (motion.hot && frame % 2 === 0) {
        const ground = vec3(user.x - dir.x * radius * 0.6, 0, user.y - dir.z * radius * 0.6),
          flameHeight = 10 + 6 * kit.rnd(frame, 1),
          color = frame % 4 ? palette[0] : palette[1];
        kit.spawn(20, (progress) =>
          kit.spike(ground, flameHeight * (1 - progress * progress), 5 * (1 - progress * 0.5), progress > 0.5 ? palette[3] : color, 1, {
            yaw: frame,
          }),
        );
      }
      frame % 3 === 0 &&
        kit.burst(body.clone().add(vec3(0, radius * 0.8, 0)), 2, 1.6, [palette[0], palette[1]], 16, {
          size: 2.6,
          up: 1,
          grav: -0.04,
        });
    },
    hit(use, kit, hit) {
      const target = hit.t,
        dir = aim(kit, use.f, target),
        point = kit.body(target).addScaledVector(dir, -(target.radius || 12) * 0.7),
        scale = sizeOf(kit, target),
        palette = FLAME_PALETTE,
        quat = alongQuat(dir);
      (impact(kit, point, palette, 1.3 * scale, dir),
        kit.spawn(13, (progress) => {
          fullCircle(
            kit,
            point,
            roll(quat, progress * 3),
            (8 + 24 * easeOut(progress)) * scale,
            4 * (1 - progress) + 0.6,
            palette[1],
            1 - progress * progress,
            false,
            10,
          );
        }),
        kit.spikes(kit.feet(target), 6, (target.radius || 12) * 1.3, kit.H(target) * 0.8, [palette[0], palette[1], palette[3]], 22, {
          ring: true,
          lean: 0.8,
          wide: 0.3,
        }),
        kit.burst(point, 8, 3, [palette[0], palette[1], palette[2]], 26, {
          size: 3 * scale,
          up: 1.3,
          grav: -0.03,
        }));
    },
  },
  // The moves of this file by name (see the header: all of them are replaced later in MOVES3D).
  CUSTOM = {
    Moonlight: MOONLIGHT,
    'Metal Burst': METAL_BURST,
    'Dual Wingbeat': DUAL_WINGBEAT,
    'Ancient Power': ANCIENT_POWER,
    'Drum Beating': DRUM_BEATING,
    Superpower: SUPERPOWER,
    'Bullet Punch': BULLET_PUNCH,
    'Flying Press': FLYING_PRESS,
    'Double Kick': DOUBLE_KICK,
    Scald: SCALD,
    'Rock Wrecker': ROCK_WRECKER,
    'Pin Missile': PIN_MISSILE,
    'Throat Chop': THROAT_CHOP,
    Curse: CURSE,
    'Energy Ball': ENERGY_BALL,
    'Magnet Rise': MAGNET_RISE,
    'Clangorous Soul': CLANGOROUS_SOUL,
    'Mud Bomb': MUD_BOMB,
    'Icy Wind': ICY_WIND,
    'Poison Fang': POISON_FANG,
    'Foul Play': FOUL_PLAY,
    'Shadow Claw': SHADOW_CLAW,
    'Tri Attack': TRI_ATTACK,
    'Flame Wheel': FLAME_WHEEL,
    'Mirror Move': MIRROR_MOVE,
    'Sleep Powder': SLEEP_POWDER,
    Swift: SWIFT,
    'Thunder Wave': THUNDER_WAVE,
    'Egg Bomb': EGG_BOMB,
    Spore: SPORE,
    Crabhammer: CRABHAMMER,
    'Dizzy Punch': DIZZY_PUNCH,
    Payback: PAYBACK,
    'Bullet Seed': BULLET_SEED,
    'Bug Buzz': BUG_BUZZ,
  };
export { CUSTOM };
