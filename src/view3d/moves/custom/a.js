// Custom 3D moves, set A: 33 moves drawn mostly from the kit's boxes, balls, spikes, arcs, bolts and pixel (voxel) shapes. The
// moves: Earthquake, Moonblast, Close Combat, Meteor Mash, Thunder Punch, Extreme Speed, Aura Sphere, Flamethrower, Swords Dance,
// Drain Punch, Night Slash, Fire Blast, Dragon Rush, Extrasensory, Water Shuriken, Sludge Bomb, Hypnosis, Dig, X-Scissor, Sucker
// Punch, Fiery Dance, Thunder, Giga Drain, Iron Tail, Hurricane, Draco Meteor, Psycho Cut, Wild Charge, Shadow Sneak, Ice Fang,
// Mystical Fire, Body Slam and Leaf Blade.
// Who uses it: moves/table.js merges CUSTOM into MOVES3D, but v2, v2b and famA–famG, merged after it, define all 33 of these moves
// again and replace them; MOVES3D_V2 leaves this file out. So none of these defs is looked up by moves/index.js.
// Local helpers: directions and rotations (aim, perp, facing, show, roll, basisQuat, crescentQuat, LAY_FLAT), timing (after),
// sizes and points (sizeOf, near, cloudPoint), filters for hideParticles (isBigGlow, isGlowParticle), readers of the move's own
// 2D visuals (focus, streamShare, segment) and of the user's motion (userStep), shared drawings (impact, spikeBurst, sweepSlash,
// drawFist, drainOrbs, rockSpikes, lightningStrike) and the drawings of single moves (drawBlastStar, drawShuriken, drawSword,
// drawDrainBeam, drawMeteorRock, drawCrescent, drawJaws). Six def builders: earthquake, orb (Moonblast, Aura Sphere, Fire Blast,
// Water Shuriken, Sludge Bomb), punch (Close Combat, Thunder Punch, Drain Punch, Meteor Mash, Sucker Punch), slash (Night
// Slash, X-Scissor, Iron Tail, Leaf Blade), extrasensory and bite (Ice Fang). Flamethrower is arch.js's beam. aim, perp, facing,
// show, roll, after, focus and segment are copies of the arch.js helpers of those names (aim takes the two fighters instead of
// use).
// Each move is a set of hooks (see moves/index.js: use is the move in progress, with user f, target t, data, seed, age, live,
// hits). A palette is [main, light, hot (near white), dark], like the kit's TYPE palettes.

import * as THREE from '/vendor/three/three.bundle.js';
import { V as vec3, pal as paletteOf, clamp01, ease, easeOut } from '/view3d/moves/kit.js';
import { beam } from '/view3d/moves/arch.js';
// The world up and +z axes.
const Y_AXIS = new THREE.Vector3(0, 1, 0),
  Z_AXIS = new THREE.Vector3(0, 0, 1),
  // The palette of a builder's def: opts.colors, else the palette of opts.type, else of the move's own type.
  paletteFor = (opts, use) => opts.colors || paletteOf(opts.type || use.move?.type),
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
  // For hideParticles: true for the move's own 2D glow particles, and for particles with a big glow (glow factor × their larger
  // size over 14).
  isBigGlow = (visual) => visual.shape === 'glow' || !!(visual.glow && Math.max(visual.size || 0, visual.size1 || 0) * visual.glow > 14);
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
 * A starburst lasting life frames at pos, in the plane of quat: count solid spikes (main and light by turns, at seeded angles and
 * lengths) shoot out from the centre, with a solid light ring that widens and thins; all of it fades out.
 */
function spikeBurst(kit, pos, quat, size, palette, life = 9, count = 7, seed = 1) {
  const centre = pos.clone();
  kit.spawn(life, (progress) => {
    const grow = easeOut(progress),
      alpha = 1 - progress * progress;
    for (let i = 0; i < count; i++) {
      const angle = (i * 6.283) / count + kit.rnd(seed, i) * 0.5,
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
    kit.arc(centre, quat, size * (0.3 + 0.8 * grow), 0, 6.283, size * 0.16 * (1 - progress), palette[1], alpha, false, 12, false);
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
/** How far the user moved since the last call, as a ground vector (board x, y as world x, z) into out; kept in use.data.px / py. */
function userStep(use, out = vec3()) {
  const data = use.data,
    user = use.f;
  return (out.set(user.x - (data.px ?? user.x), 0, user.y - (data.py ?? user.y)), (data.px = user.x), (data.py = user.y), out);
}
// The near-black brown of Earthquake's crack.
const CRACK_COLOR = [44, 30, 20],
  /**
   * Earthquake. While live, the user landing from a jump (it was over 6 units up, now under 1) sends a shock ring, dust and a
   * burst of rock cubes out from its feet. Before the first hit a ring pulses out at the user's feet and nine rock cubes hop
   * around it. The first hit starts the quake from the user's feet (state in use.data: t0, the centre c, the target's feet to,
   * the reach R): a burst of rock and dust, then for 76 frames five rings of tilted rock slabs and spikes rise one after
   * another out to R, three shock rings spread, and a jagged crack runs to the target with slabs pushed up on both sides; it
   * all fades over the last 20 frames. Every hit also pushes rock slabs and spikes up around the target, with a burst, dust and
   * a flash. opts: R (the quake's reach; default the distance to the target + 50, at least 120); colors / type. Rocks are in
   * main, dark and light.
   */
  earthquake = (opts = {}) => ({
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        palette = paletteFor(opts, use),
        rockColors = [palette[0], palette[3], palette[1]],
        frame = kit.frame,
        airHeight = user.z || 0;
      if (use.live) {
        if (airHeight > 6) data.air = true;
        else if (data.air && airHeight < 1) {
          data.air = false;
          const landing = kit.feet(user).setY(0.8);
          (kit.shock(landing, 6, 50, palette[1], 16, 4, false),
            kit.puffs(landing.clone().setY(3), 6, 5, palette[1], 30, 14),
            kit.burst(landing.clone().setY(2), 12, 3.2, rockColors, 28, {
              size: 3.2,
              up: 1,
            }));
        }
      }
      if (data.t0 == null) {
        if (!use.live) return;
        const feet = kit.feet(user),
          grow = Math.min(1, use.age / 20),
          radius = (user.radius || 12) * 1.6 + 6,
          cycle = (use.age * 0.06) % 1;
        ((feet.y = 0.8), kit.ring(feet, radius * (0.5 + cycle), 3, palette[1], 0.7 * (1 - cycle), false));
        for (let i = 0; i < 9; i++) {
          const angle = i * 0.7 + kit.rnd(use.seed, i),
            reach = radius * (0.6 + 0.6 * kit.rnd(use.seed, i + 20)),
            hop = Math.abs(Math.sin(use.age * 0.45 + i * 1.9)) * 6 * grow;
          kit.box(
            vec3(feet.x + Math.cos(angle) * reach, 1.5 + hop, feet.z + Math.sin(angle) * reach),
            2.6 + 2.4 * kit.rnd(use.seed, i + 40),
            rockColors[i % 3],
            1,
            {
              yaw: angle + use.age * 0.1,
            },
          );
        }
        return;
      }
      const elapsed = frame - data.t0;
      if (elapsed > 76 || elapsed < 0) return;
      const centre = data.c,
        maxRadius = data.R,
        fade = elapsed > 56 ? 1 - (elapsed - 56) / 20 : 1;
      // Five rings of rocks from 26 units out to maxRadius, each 3 frames after the last; each rock rises over 5 frames and
      // sinks from 32 to 50 frames of its ring's age. Every third rock is a spike, the others a slab with a light cap (the
      // slab's addScaledVector(tilt, 0) adds nothing).
      for (let ring = 0; ring < 5; ring++) {
        const ringRadius = 26 + (ring * (maxRadius - 26)) / 4,
          ringAge = elapsed - ring * 3,
          count = 6 + ring * 3;
        if (ringAge < 0) continue;
        const rise = easeOut(ringAge / 5) * (ringAge > 32 ? 1 - ease((ringAge - 32) / 18) : 1);
        if (!(rise <= 0.01))
          for (let i = 0; i < count; i++) {
            const angleJitter = kit.rnd(use.seed, ring * 100 + i * 3),
              sizeJitter = kit.rnd(use.seed, ring * 100 + i * 3 + 1),
              heightJitter = kit.rnd(use.seed, ring * 100 + i * 3 + 2),
              angle = ((i + angleJitter * 0.7) * 6.283) / count + ring * 0.9,
              reach = ringRadius * (0.9 + 0.2 * sizeJitter),
              height = (9 + 12 * heightJitter) * (1 - 0.1 * ring) * rise,
              width = 6 + 6 * sizeJitter,
              tilt = vec3(Math.cos(angle) * 0.42, 1, Math.sin(angle) * 0.42).normalize(),
              rockX = centre.x + Math.cos(angle) * reach,
              rockZ = centre.z + Math.sin(angle) * reach;
            i % 3 === 2
              ? kit.spike(vec3(rockX, 0, rockZ), height * 1.5, width * 0.8, rockColors[(i + ring) % 3], 1, {
                  dir: tilt,
                  yaw: angle,
                })
              : (kit.box(
                  vec3(rockX, height * 0.5 - 1, rockZ).addScaledVector(tilt, 0),
                  [width, height, width * 0.75],
                  rockColors[(i + ring) % 3],
                  1,
                  {
                    dir: tilt,
                    yaw: angle,
                  },
                ),
                kit.box(
                  vec3(rockX + tilt.x * height * 0.5, height - 0.4, rockZ + tilt.z * height * 0.5),
                  [width * 1.06, 1.6, width * 0.8],
                  palette[1],
                  1,
                  {
                    dir: tilt,
                    yaw: angle,
                  },
                ));
          }
      }
      for (let i = 0; i < 3; i++) {
        const progress = (elapsed - i * 5) / 26;
        progress > 0 &&
          progress < 1 &&
          kit.ring(
            vec3(centre.x, 0.8, centre.z),
            8 + (maxRadius - 8) * easeOut(progress),
            5 * (1 - progress * 0.6),
            palette[1],
            1 - progress * progress,
            false,
          );
      }
      // The crack: 9 steps from the centre to the target's feet, one more every 1.3 frames, each joint but the last pushed
      // sideways by up to 8 (seeded); a slab rises on each side of every step.
      const targetFeet = data.to,
        steps = 9,
        reached = Math.min(steps, elapsed / 1.3);
      let prev = vec3(centre.x, 0.9, centre.z);
      const side = perp(vec3(targetFeet.x - centre.x, 0, targetFeet.z - centre.z).normalize());
      for (let i = 1; i <= reached; i++) {
        const share = i / steps,
          point = vec3(centre.x + (targetFeet.x - centre.x) * share, 0.9, centre.z + (targetFeet.z - centre.z) * share).addScaledVector(
            side,
            i < steps ? kit.srnd(use.seed, i + 700) * 8 : 0,
          );
        kit.bar(prev, point, 4.2, CRACK_COLOR, fade, false, 1.4);
        const stepAge = elapsed - i * 1.3,
          rise = easeOut(stepAge / 4) * fade;
        for (const sign of [-1, 1]) {
          const jitter = kit.rnd(use.seed, i * 2 + (sign > 0 ? 800 : 900)),
            height = (5 + 6 * jitter) * rise,
            tilt = side
              .clone()
              .multiplyScalar(sign * 0.6)
              .setY(1)
              .normalize();
          kit.box(
            point
              .clone()
              .addScaledVector(side, sign * (4.5 + 2 * jitter))
              .setY(height * 0.5 - 0.5),
            [5 + 3 * jitter, height, 4],
            rockColors[(i + (sign > 0 ? 1 : 0)) % 3],
            1,
            {
              dir: tilt,
              yaw: jitter * 3,
            },
          );
        }
        prev = point;
      }
    },
    hit(use, kit, hit) {
      const data = use.data,
        user = use.f,
        target = hit.t,
        palette = paletteFor(opts, use),
        rockColors = [palette[0], palette[3], palette[1]];
      if (data.t0 == null) {
        data.t0 = kit.frame;
        const centre = (data.c = kit.feet(user));
        ((centre.y = 0),
          (data.to = kit.feet(target).setY(0)),
          (data.R = opts.R || Math.max(120, Math.hypot(use.t.x - user.x, use.t.y - user.y) + 50)),
          kit.burst(centre.clone().setY(2), 24, 4.4, rockColors, 40, {
            size: 3.8,
            up: 1.1,
            grav: 0.2,
          }));
        // Dust puffs at three seeded points on each rock ring, as it rises.
        for (let i = 0; i < 5; i++) {
          const ringRadius = 26 + (i * (data.R - 26)) / 4;
          after(kit, 1 + i * 3, () => {
            for (let j = 0; j < 3; j++) {
              const angle = kit.rnd(use.seed, i * 7 + j) * 6.283;
              kit.puffs(
                vec3(centre.x + Math.cos(angle) * ringRadius, 2, centre.z + Math.sin(angle) * ringRadius),
                3,
                4.5,
                palette[1],
                34,
                9,
              );
            }
          });
        }
      }
      const feet = kit.feet(target).setY(0),
        targetRadius = target.radius || 12,
        targetHeight = kit.H(target),
        seed = use.seed + hit.n * 53;
      // Six slabs rise around the target over 5 frames and sink over the last 30% of 46 frames (the same drawing as rockSpikes).
      (kit.spawn(46, (progress, age) => {
        const rise = easeOut(age / 5) * (progress > 0.7 ? 1 - ease((progress - 0.7) / 0.3) : 1);
        for (let i = 0; i < 6; i++) {
          const heightRand = kit.rnd(seed, i),
            sizeRand = kit.rnd(seed, i + 10),
            angle = i * 1.047 + heightRand,
            reach = targetRadius * (0.95 + 0.5 * sizeRand),
            height = targetHeight * (0.4 + 0.45 * heightRand) * rise,
            width = 6 + 5 * sizeRand,
            tilt = vec3(Math.cos(angle) * 0.4, 1, Math.sin(angle) * 0.4).normalize();
          kit.box(
            vec3(feet.x + Math.cos(angle) * reach, height * 0.5 - 0.5, feet.z + Math.sin(angle) * reach),
            [width, height, width * 0.7],
            rockColors[i % 3],
            1,
            {
              dir: tilt,
              yaw: angle,
            },
          );
        }
      }),
        kit.spikes(feet, 4, targetRadius * 0.9, targetHeight * 0.95, rockColors, 44, {
          lean: 0.5,
          wide: 0.3,
        }),
        kit.burst(feet.clone().setY(4), 12, 3.4, rockColors, 32, {
          size: 3.4,
          up: 1.1,
        }),
        kit.puffs(feet.clone().setY(3), 5, 5, palette[1], 32, 12),
        kit.flash(kit.body(target), 14, palette[1], 8, 0.45));
    },
  });
/**
 * How far toward the target a stream of big 2D blobs runs from the board point (fromX, fromY), as a share (0–1) of the line
 * from there to the target's body (the def needs track); null when the target is under 30 px away or no blob counts. A blob
 * counts if it is not the one focus follows, is at least 34 px across, its box comes within 28 px of the point, and its centre
 * lies within 22 px of the line and more than 15 px along it. Twice the furthest such centre is the reach.
 */
function streamShare(use, fromX, fromY) {
  const target = use.t,
    toX = target.x,
    toY = target.y - (target.z || 0) - (target.bodyH || 30) * 0.5,
    distance = Math.hypot(toX - fromX, toY - fromY);
  if (distance < 30) return null;
  const dirX = (toX - fromX) / distance,
    dirY = (toY - fromY) / distance;
  let reach = 0;
  for (const blob of use.blobs) {
    if (
      blob.v === use.data.v ||
      Math.max(blob.w, blob.h) < 34 ||
      Math.hypot(Math.max(blob.x0 - fromX, 0, fromX - blob.x1), Math.max(blob.y0 - fromY, 0, fromY - blob.y1)) > 28
    )
      continue;
    const along = (blob.cx - fromX) * dirX + (blob.cy - fromY) * dirY;
    Math.abs(-(blob.cx - fromX) * dirY + (blob.cy - fromY) * dirX) < 22 && along > 15 && along * 2 > reach && (reach = along * 2);
  }
  return reach > 0 ? Math.min(1, reach / distance) : null;
}
/**
 * A projectile that rides on the move's own 2D projectile (found by focus; track is on). State in use.data: st ('charge', 'fly'
 * or 'done'), pos (moved 70% of the way to the 2D point each frame) and focus's. It charges, growing from 0.35 to full size
 * over 16 frames, until the 2D projectile is more than the user's radius + 18 px from the user's body; then it flies. If the
 * projectile is lost for more than 6 frames in flight, a small impact bursts where it was and it is done. When the 2D
 * projectile has stood still for 3 frames or more, opts.stream (if given) draws a stream from the orb as far toward the target
 * as streamShare finds. Each hit: opts.hit, else an impact on the target's body thrown away from the user; then the orb is done
 * (with opts.multi it starts looking for the next projectile), unless a stream was drawn in the last 6 frames.
 * opts: r (radius, default 7); ball(kit, pos, size, frame, palette, state, use, dir) draws the orb every frame; sky(use, kit,
 * palette, dir) runs first every frame, even when done; charge(kit, pos, size, frame, palette, use) replaces the six cubes that
 * spiral in while charging; trail(kit, pos, size, frame, palette, use, dir) replaces the shrinking additive cubes left in
 * flight; stream(kit, from, to, frame, palette, use); hit(use, kit, hit, palette, body, dir, scale); multi; hideP (the
 * hideParticles filter; default isBigGlow, none with glare); noLights (hides the move's own 2D lights); colors / type.
 */
const orb = (opts = {}) => ({
    track: true,
    hideParticles: opts.hideP || (opts.glare ? null : isBigGlow),
    hideLights: opts.noLights ? () => true : null,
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
        data.st === 'fly' && data.lost > 6 && data.pos && (impact(kit, data.pos, palette, 0.8), (data.st = 'done'));
        return;
      }
      const lifted = kit.lift(spot.x, spot.y);
      data.pos = data.pos ? data.pos.lerp(lifted, 0.7) : lifted;
      const pos = data.pos;
      (data.st || (data.st = 'charge'),
        data.st === 'charge' &&
          Math.hypot(spot.x - user.x, spot.y - (user.y - (user.bodyH || 30) * 0.5)) > (user.radius || 12) + 18 &&
          (data.st = 'fly'));
      const size = radius * (data.st === 'charge' ? 0.35 + 0.65 * Math.min(1, use.age / 16) : 1);
      if (
        (opts.ball(kit, pos, size, frame, palette, data.st, use, dir),
        opts.stream &&
          ((data.still = data.at && Math.hypot(spot.x - data.at.x, spot.y - data.at.y) < 1.2 ? (data.still || 0) + 1 : 0),
          (data.at = {
            x: spot.x,
            y: spot.y,
          })),
        opts.stream && data.still >= 3)
      ) {
        const share = streamShare(use, spot.x, spot.y);
        share != null && ((data.streamAt = frame), opts.stream(kit, pos, pos.clone().lerp(kit.body(use.t), share), frame, palette, use));
      }
      if (data.st === 'charge') {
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
              {
                add: true,
              },
            );
          }
      } else if (opts.trail) opts.trail(kit, pos, size, frame, palette, use, dir);
      else {
        const trailPos = pos.clone(),
          color = frame % 2 ? palette[1] : palette[0];
        kit.spawn(13, (progress) =>
          kit.box(trailPos, size * 0.85 * (1 - progress), color, 0.85 * (1 - progress), {
            add: true,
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
      (opts.hit ? opts.hit(use, kit, hit, palette, body, dir, scale) : impact(kit, body, palette, 1.4 * scale, dir),
        !(kit.frame - (data.streamAt ?? -99) < 6) &&
          (opts.multi ? ((data.v = null), (data.last = null), (data.pos = null), (data.st = null)) : (data.st = 'done')));
    },
  }),
  // Moonblast's pixel crescent, its pearl orb, the pale yellow of moonlight and the lilac of the orb's cubes.
  MOON_SHAPE = ['..####.', '.###...', '###....', '###....', '###....', '.###...', '..####.'],
  MOON_PEARL = [250, 232, 246],
  MOONLIGHT = [255, 238, 176],
  MOON_LILAC = [226, 176, 226],
  // Moonblast (orb, fairy): a pixel crescent moon rises over the user's head over 14 frames, five small stars circling it; it
  // sinks and fades over 16 frames once the orb is done or the move ends. While the orb charges, cubes stream down from the moon
  // into it. The orb is a pearl ball in a pink haze with four lilac cubes on it and six cubes circling; in flight it leaves
  // shrinking cubes and, every third frame, a star that drifts up. When the 2D projectile stands still, a pearl beam with cubes
  // flowing along it runs toward the target. Each hit: an impact, a shock ring, a crescent that grows and rises over the target
  // for 30 frames, and seven stars spreading out.
  MOONBLAST = orb({
    type: 'fairy',
    r: 8,
    sky(use, kit, palette, dir) {
      const data = use.data,
        user = use.f,
        frame = kit.frame;
      (data.st === 'done' || !use.live) && data.off == null && (data.off = frame);
      const fade = data.off == null ? 0 : (frame - data.off) / 16;
      if (fade >= 1) return;
      const rise = easeOut(use.age / 14),
        alpha = Math.min(1, use.age / 8) * (1 - fade),
        moon = (data.moon = kit
          .feet(user)
          .add(vec3(0, kit.H(user) + 8 + 16 * rise - 10 * fade, 0))
          .addScaledVector(dir, 4)),
        quat = roll(show(dir), -0.35 + Math.sin(frame * 0.05) * 0.06);
      (kit.voxels(MOON_SHAPE, moon, 3.4, quat, MOONLIGHT, alpha, false, 1.4),
        kit.voxels(MOON_SHAPE, moon, 2.3, quat, [255, 214, 120], alpha, false, 2.6),
        kit.glow(moon, 22, palette[0], 0.22 * alpha));
      for (let i = 0; i < 5; i++) {
        const angle = i * 1.257 + frame * 0.04,
          orbit = 20 + 4 * Math.sin(frame * 0.1 + i);
        kit.voxels(
          'star',
          moon.clone().add(vec3(Math.cos(angle) * orbit, Math.sin(angle) * orbit * 0.6 + 4, Math.sin(angle * 1.3) * 6)),
          0.9,
          quat,
          i % 2 ? palette[1] : MOONLIGHT,
          alpha,
          true,
          1,
        );
      }
    },
    ball(kit, pos, size, frame, palette) {
      (kit.ball(pos, size, MOON_PEARL, 1, {
        yaw: frame * 0.12,
        pitch: 0.3,
      }),
        kit.ball(pos, size * 1.3, palette[0], 0.3, {
          yaw: -frame * 0.2,
        }));
      for (let i = 0; i < 4; i++) {
        const angle = frame * 0.12 + i * 1.7,
          elevation = i * 1.1 - 0.8;
        kit.box(
          pos
            .clone()
            .add(
              vec3(Math.cos(angle) * Math.cos(elevation), Math.sin(elevation), Math.sin(angle) * Math.cos(elevation)).multiplyScalar(
                size * 0.86,
              ),
            ),
          size * (0.36 + 0.1 * (i % 2)),
          MOON_LILAC,
          1,
          {
            yaw: angle,
          },
        );
      }
      for (let i = 0; i < 6; i++) {
        const angle = frame * 0.22 + i * 1.047;
        kit.box(
          pos.clone().add(vec3(Math.cos(angle) * size * 1.7, Math.sin(angle) * size * 0.5, Math.sin(angle) * size * 1.7)),
          size * 0.3,
          i % 2 ? palette[0] : MOONLIGHT,
          1,
          {
            yaw: angle,
          },
        );
      }
      kit.glow(pos, size * 1.8, palette[0], 0.22);
    },
    stream(kit, from, to, frame, palette) {
      const dir = to.clone().sub(from),
        length = dir.length();
      if (!(length < 4)) {
        (dir.multiplyScalar(1 / length), kit.bar(from, to, 4.4, MOON_PEARL, 1), kit.bar(from, to, 8, palette[0], 0.4, true));
        for (let i = 0, count = Math.ceil(length / 17); i < count; i++) {
          const along = (i * 17 + frame * 4.4) % length;
          kit.box(from.clone().addScaledVector(dir, along), 4.6, i % 2 ? MOONLIGHT : palette[1], 1, {
            yaw: frame * 0.2 + i,
            pitch: 0.62,
            roll: 0.62,
          });
        }
        (kit.ball(to, 5.5, MOON_PEARL, 1, {
          yaw: frame * 0.3,
        }),
          kit.ball(to, 7.5, palette[0], 0.35, {
            yaw: -frame * 0.3,
          }),
          kit.glow(to, 13, palette[0], 0.3));
      }
    },
    charge(kit, pos, size, frame, palette, use) {
      const moon = use.data.moon;
      if (moon)
        for (let i = 0; i < 6; i++) {
          const share = (frame * 0.05 + i / 6) % 1;
          kit.box(moon.clone().lerp(pos, share), 1.9 * (1 - share * 0.4), i % 2 ? MOONLIGHT : palette[1], 0.9, {
            add: true,
            yaw: frame * 0.2 + i,
          });
        }
    },
    trail(kit, pos, size, frame, palette, use, dir) {
      const spot = pos.clone(),
        color = frame % 2 ? palette[1] : palette[0];
      if (
        (kit.spawn(14, (progress) =>
          kit.box(spot, size * 0.8 * (1 - progress), color, 0.9 * (1 - progress), {
            yaw: progress * 3,
          }),
        ),
        frame % 3 === 0)
      ) {
        const quat = show(dir),
          starPos = pos.clone().add(vec3(0, kit.srnd(frame, 1) * size, 0));
        kit.spawn(16, (progress, age) =>
          kit.voxels(
            'star',
            starPos.clone().add(vec3(0, age * 0.5, 0)),
            1.1 * (1 - progress * 0.5),
            quat,
            MOONLIGHT,
            1 - progress,
            true,
            1,
          ),
        );
      }
    },
    hit(use, kit, hit, palette, body, dir, scale) {
      const target = hit.t,
        quat = roll(show(dir), -0.35);
      (impact(kit, body, palette, 1.3 * scale, dir), kit.shock(kit.feet(target).setY(0.8), 6, 44 * scale, palette[1], 22, 4));
      const moonPos = body.clone().add(vec3(0, kit.H(target) * 0.6, 0));
      (kit.spawn(30, (progress) => {
        const grow = easeOut(progress * 2.2),
          alpha = progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1,
          pos = moonPos.clone().add(vec3(0, 12 * grow, 0));
        (kit.voxels(MOON_SHAPE, pos, (1.8 + 3 * grow) * scale, quat, MOONLIGHT, alpha, false, 1.4),
          kit.voxels(MOON_SHAPE, pos, (1.2 + 2 * grow) * scale, quat, [255, 214, 120], alpha, false, 2.6));
      }),
        kit.spawn(24, (progress, age, seed) => {
          for (let i = 0; i < 7; i++) {
            const angle = i * 0.9 + kit.rnd(seed, i),
              radius = (10 + 30 * easeOut(progress)) * scale;
            kit.voxels(
              'star',
              body
                .clone()
                .add(vec3(Math.cos(angle) * radius, 6 + Math.sin(angle * 1.7) * radius * 0.5 + 10 * progress, Math.sin(angle) * radius)),
              1.2 * (1 - progress * 0.5),
              quat,
              i % 2 ? MOONLIGHT : palette[1],
              1 - progress * progress,
              true,
              1,
            );
          }
        }));
    },
  }),
  /**
   * Punches. While live, two pixel fists pump back and forth by the user's sides, in front of it (unless opts.pump is false; a
   * fist glows near the front of its swing), then opts.wind(use, kit, palette) runs (errors are ignored). Each hit throws
   * opts.n fists (default 1), 3 frames apart: each flies over 6 frames from 30–42 units back (seeded sideways and up) to the
   * side of the target that faces the user (the first exactly there, the others up to 10 off), trailing a fading bar, then
   * eases back 5 units and stays opts.stay frames (default 14), fading over the last 6. Two frames before it lands, a
   * starburst; then for the first fist an impact (with opts.quiet two pops and a burst of cubes instead, no flash or shock
   * ring), for the others a small burst. Fists after the first are 0.8 the size, and odd ones are coloured [light, hot, hot,
   * main]. Last, opts.extra(use, kit, hit, contact, dir, palette, scale) (errors are ignored).
   * opts: px (the fist's voxel size, default 3.2, scaled by the target's size and the user's height); size (scales the hit);
   * n; stay; quiet; power (scales the impact); pump; wind; extra; colors / type.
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
        userRadius = user.radius || 12,
        scale = Math.max(0.8, Math.min(1.4, kit.H(user) / 40));
      if (opts.pump !== false)
        for (const sign of [-1, 1]) {
          const swing = Math.sin(use.age * 0.7 + (sign > 0 ? 0 : Math.PI)),
            fistPos = kit
              .front(user, 1.1)
              .addScaledVector(side, sign * userRadius * 0.9)
              .addScaledVector(dir, swing * 7 * scale);
          (drawFist(kit, fistPos, 1.9 * scale * (opts.px ? opts.px / 3.2 : 1), quat, dir, palette, Math.min(1, use.age / 6)),
            swing > 0.6 && kit.glow(fistPos, 7 * scale, palette[1], 0.4));
        }
      if (opts.wind)
        try {
          opts.wind(use, kit, palette);
        } catch {}
    },
    hit(use, kit, hit) {
      const palette = paletteFor(opts, use),
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        quat = facing(dir),
        side = perp(dir),
        scale = (opts.size || 1) * sizeOf(kit, target),
        contact = near(kit, user, target, dir),
        seed = use.seed + hit.n * 131,
        count = opts.n || 1;
      for (let i = 0; i < count; i++) {
        const endPos = contact
            .clone()
            .addScaledVector(side, i ? kit.srnd(seed, i * 7) * 10 * scale : 0)
            .add(vec3(0, i ? kit.srnd(seed, i * 7 + 1) * 10 * scale : 0, 0)),
          startPos = endPos
            .clone()
            .addScaledVector(dir, -(30 + 12 * kit.rnd(seed, i * 7 + 2)) * scale)
            .addScaledVector(side, kit.srnd(seed, i * 7 + 3) * 16 * scale)
            .add(vec3(0, kit.srnd(seed, i * 7 + 4) * 10 * scale + 3, 0)),
          cell = (opts.px || 3.2) * scale * Math.max(1, Math.min(1.4, kit.H(user) / 44)) * (i ? 0.8 : 1),
          flyFrames = 6,
          fistColors = i % 2 ? [palette[1], palette[2], palette[2], palette[0]] : palette;
        after(kit, i * 3, () => {
          const stay = opts.stay || 14;
          (kit.spawn(flyFrames + stay, (progress, age) => {
            const share = Math.min(1, age / flyFrames),
              pos = startPos
                .clone()
                .lerp(endPos, easeOut(share))
                .addScaledVector(dir, age > flyFrames ? -5 * ease((age - flyFrames) / 9) : 0),
              alpha = age > flyFrames + stay - 6 ? 1 - (age - flyFrames - stay + 6) / 6 : 1;
            (drawFist(kit, pos, cell, quat, dir, fistColors, alpha),
              kit.bar(startPos, pos, cell * 1.3, palette[2], 0.3 * (1 - share), true));
          }),
            after(kit, flyFrames - 2, () => {
              (spikeBurst(kit, endPos, quat, 13 * scale * (i ? 0.7 : 1), palette, 9, 7, seed + i),
                i
                  ? kit.burst(endPos, 5, 2.4, [palette[0], palette[1]], 20, {
                      size: 2.6,
                      dir: dir,
                      spread: 0.9,
                    })
                  : opts.quiet
                    ? (kit.pop(endPos, 7.5 * scale * (opts.power || 1), palette[0], 10, false),
                      kit.pop(endPos, 4.5 * scale, palette[3], 6, false),
                      kit.burst(endPos, 14, 3.4, [palette[0], palette[1], palette[3]], 28, {
                        size: 3.8 * Math.sqrt(scale),
                        dir: dir,
                        spread: 0.85,
                      }))
                    : impact(kit, endPos, palette, 0.9 * scale * (opts.power || 1), dir));
            }));
        });
      }
      if (opts.extra)
        try {
          opts.extra(use, kit, hit, contact, dir, palette, scale);
        } catch {}
    },
  }),
  // Thunder Punch (punch, electric, bigger fists and impact): while live, every other frame three small bolts crackle out from a
  // point in front of the user, in a yellow glow. 4 frames after each hit, a lightning bolt from 150 units above strikes the
  // point of contact for 9 frames (its shape changes every 2 frames), bolts crackle out from that point every other frame for
  // 20 frames, and a shock ring spreads at the target's feet.
  THUNDER_PUNCH = punch({
    type: 'electric',
    px: 3.6,
    power: 1.2,
    wind(use, kit, palette) {
      const user = use.f,
        front = kit.front(user, 1.2),
        frame = kit.frame,
        reach = (user.radius || 12) * 1.3;
      if (frame % 2 === 0)
        for (let i = 0; i < 3; i++) {
          const angle = kit.rnd(frame, i) * 6.283;
          kit.bolt(
            front,
            front.clone().add(vec3(Math.cos(angle) * reach, kit.srnd(frame, i + 4) * reach, Math.sin(angle) * reach)),
            1.3,
            palette[i % 2 ? 1 : 2],
            0.9,
            frame * 5 + i,
            4,
            4,
          );
        }
      kit.glow(front, reach * 1.2, palette[0], 0.3);
    },
    extra(use, kit, hit, contact, dir, palette, scale) {
      const target = hit.t,
        seed = use.seed + hit.n * 71,
        boltTop = contact.clone().add(vec3(kit.srnd(seed, 1) * 26, 150, kit.srnd(seed, 2) * 20)),
        reach = (target.radius || 12) * 1.9;
      after(kit, 4, () => {
        (kit.spawn(9, (progress, age) => {
          const boltSeed = seed + Math.floor(age / 2) * 17,
            alpha = 1 - progress * progress;
          (kit.bolt(boltTop, contact, 3.4 * scale, palette[2], alpha, boltSeed, 12, 8),
            kit.bolt(boltTop, contact, 2.2 * scale, palette[0], alpha, boltSeed + 3, 20, 7),
            kit.glow(contact, 22 * scale, palette[0], 0.5 * alpha));
        }),
          kit.spawn(20, (progress, age) => {
            if (!(age % 2))
              for (let i = 0; i < 4; i++) {
                const angle = kit.rnd(seed + age, i) * 6.283;
                kit.bolt(
                  contact,
                  contact.clone().add(vec3(Math.cos(angle) * reach, kit.srnd(seed + age, i + 4) * reach * 0.8, Math.sin(angle) * reach)),
                  1.5,
                  palette[i % 2 ? 0 : 2],
                  1 - progress,
                  seed + age * 3 + i,
                  5,
                  4,
                );
              }
          }),
          kit.shock(kit.feet(target).setY(0.8), 6, 40 * scale, palette[0], 16, 3.5));
      });
    },
  }),
  // Meteor Mash's palette: blue, light blue, gold, deep blue.
  METEOR_COLORS = [
    [72, 124, 255],
    [150, 196, 255],
    [255, 214, 90],
    [34, 54, 170],
  ],
  // Meteor Mash (punch with big fists and a quiet impact; no pumping fists, its own frame): while live, a meteor (a blue ball in
  // a gold cube) rides in front of the user's body, on the side it moves toward (else toward the target). Before any hit, five
  // cubes spiral into it while the user is not rushing. While the user rushes (over 1.5 units a frame, no hit yet) the meteor
  // grows and three spikes trail it like a comet's tail, cubes fall off it and every other frame a gold star drifts up. Each
  // hit: the punch's fist; 4 frames later eight gold stars spread from the point of contact over 30 frames, two shock rings
  // spread 4 frames apart and a ring of spikes leans out around the target. The move's own 2D glows and lights are hidden.
  METEOR_MASH = {
    ...punch({
      colors: METEOR_COLORS,
      px: 5.4,
      power: 1.5,
      pump: false,
      quiet: true,
      stay: 24,
      extra(use, kit, hit, contact, dir, palette, scale) {
        const quat = show(dir),
          target = hit.t,
          ground = kit.feet(target).setY(0.9);
        after(kit, 4, () => {
          kit.spawn(30, (progress, age, seed) => {
            for (let i = 0; i < 8; i++) {
              const angle = i * 0.785 + kit.rnd(seed, i),
                radius = (10 + 40 * easeOut(progress)) * scale;
              kit.voxels(
                'star',
                contact
                  .clone()
                  .add(
                    vec3(
                      Math.cos(angle) * radius * 0.9,
                      6 + Math.sin(angle) * radius * 0.7 + 8 * progress,
                      Math.sin(angle * 1.3) * radius * 0.6,
                    ),
                  ),
                2.1 * (1 - progress * 0.4) * scale,
                quat,
                i % 3 ? palette[2] : palette[1],
                1 - progress * progress * progress,
                false,
                1,
              );
            }
          });
          for (let i = 0; i < 2; i++)
            after(kit, i * 4, () => kit.shock(ground, 6, (40 + 12 * i) * scale, i ? palette[2] : palette[0], 18, 4.6, false));
          kit.spikes(kit.feet(target), 7, (target.radius || 12) * 1.5, 15 * scale, [palette[0], palette[3], palette[1]], 36, {
            ring: true,
            lean: 1.6,
            wide: 0.46,
          });
        });
      },
    }),
    // (The same test as isGlowParticle, which is declared further down.)
    hideParticles: (visual) => visual.shape === 'glow' || (!!visual.glow && visual.add !== false),
    hideLights: () => true,
    frame(use, kit) {
      if (!use.live) return;
      const palette = METEOR_COLORS,
        user = use.f,
        frame = kit.frame,
        step = userStep(use),
        speed = step.length(),
        userRadius = user.radius || 12,
        height = kit.H(user),
        dir = speed > 0.4 ? step.clone().multiplyScalar(1 / speed) : aim(kit, user, use.t),
        meteor = kit.body(user).addScaledVector(dir, userRadius * 1.1),
        rushing = speed > 1.5 && !use.hits.length,
        size = rushing ? 7 : 4.4;
      if (
        (kit.ball(meteor, size, palette[0], 1, {
          yaw: frame * 0.3,
          pitch: frame * 0.2,
        }),
        kit.box(meteor, size * 1.22, palette[2], 1, {
          yaw: -frame * 0.3,
          pitch: 0.62,
          roll: 0.62,
        }),
        kit.glow(meteor, size * 2, palette[0], 0.3),
        !rushing)
      ) {
        if (use.hits.length) return;
        for (let i = 0; i < 5; i++) {
          const angle = frame * 0.3 + i * 1.257,
            orbit = 14 - 10 * ((frame * 0.06 + i * 0.2) % 1);
          kit.box(
            meteor.clone().add(vec3(Math.cos(angle) * orbit, Math.sin(angle * 1.3) * orbit * 0.6, Math.sin(angle) * orbit)),
            2.4,
            i % 2 ? palette[1] : palette[2],
            1,
            {
              yaw: angle,
            },
          );
        }
        return;
      }
      const side = perp(dir),
        back = dir.clone().negate();
      for (let i = 0; i < 3; i++) {
        const tailDir = back
          .clone()
          .add(vec3(kit.srnd(frame, i) * 0.18, 0.1 + kit.srnd(frame, i + 3) * 0.14, kit.srnd(frame, i + 6) * 0.18))
          .normalize();
        kit.spike(
          meteor.clone().addScaledVector(tailDir, size * 0.3),
          size * (5.4 - i * 1.3),
          size * (1.9 - i * 0.45),
          [palette[3], palette[0], palette[1]][i],
          1,
          {
            dir: tailDir,
          },
        );
      }
      for (let i = 0; i < 2; i++) {
        const bitPos = meteor
            .clone()
            .addScaledVector(side, kit.srnd(frame, i) * userRadius * 0.9)
            .add(vec3(0, kit.srnd(frame, i + 5) * height * 0.3, 0)),
          color = [palette[0], palette[3], palette[1]][(frame + i) % 3],
          bitSize = 4 + 3.4 * kit.rnd(frame, i + 9);
        kit.spawn(18, (progress) =>
          kit.box(bitPos, bitSize * (1 - progress), color, 1 - progress * progress, {
            yaw: progress * 4 + i,
            pitch: progress * 2,
          }),
        );
      }
      if (frame % 2 === 0) {
        const quat = show(dir),
          starPos = meteor
            .clone()
            .add(vec3(0, kit.srnd(frame, 2) * 9, 0))
            .addScaledVector(side, kit.srnd(frame, 4) * 8);
        kit.spawn(16, (progress, age) =>
          kit.voxels(
            'star',
            starPos.clone().add(vec3(0, age * 0.4, 0)),
            1.7 * (1 - progress * 0.4),
            quat,
            palette[2],
            1 - progress * progress,
            false,
            1,
          ),
        );
      }
    },
  },
  // The healing greens of drainOrbs and Giga Drain's plus signs.
  DRAIN_COLORS = [
    [110, 230, 130],
    [190, 255, 190],
    [240, 255, 240],
    [40, 160, 80],
  ];
/**
 * Drained life going home: count green orbs fly from from to the user's body, one about every 2 frames (each takes about 27 of
 * the 40), arcing up (the later ones higher) and swaying sideways by seeded amounts. 22 frames in, three green plus signs rise
 * up the user for 26 frames and a ring widens at its feet, fading out.
 */
function drainOrbs(kit, from, user, count = 7) {
  (kit.spawn(40, (progress, age, seed) => {
    const userBody = kit.body(user);
    for (let i = 0; i < count; i++) {
      const share = clamp01(progress * 1.5 - i * 0.07);
      if (share <= 0 || share >= 1) continue;
      const pos = from.clone().lerp(userBody, ease(share));
      ((pos.y += Math.sin(share * Math.PI) * (12 + 5 * i)),
        (pos.x += kit.srnd(seed, i) * 9 * Math.sin(share * Math.PI)),
        (pos.z += kit.srnd(seed, i + 30) * 9 * Math.sin(share * Math.PI)),
        kit.ball(pos, 3.2, DRAIN_COLORS[0], 1, {
          yaw: age * 0.3 + i,
        }),
        kit.ball(pos, 2, DRAIN_COLORS[2], 0.8, {
          add: true,
        }),
        kit.glow(pos, 7, DRAIN_COLORS[0], 0.45));
    }
  }),
    after(kit, 22, () =>
      kit.spawn(26, (progress) => {
        const body = kit.body(user),
          height = kit.H(user);
        for (let i = -1; i <= 1; i++)
          kit.voxels(
            'plus',
            vec3(body.x + i * 10, body.y + height * 0.3 + height * 0.7 * easeOut(progress) - Math.abs(i) * 4, body.z + Math.abs(i) * 4),
            1.7,
            null,
            DRAIN_COLORS[i ? 0 : 1],
            1 - progress * progress,
            false,
            1,
          );
        kit.ring(kit.feet(user).setY(0.8), (user.radius || 12) * (1 + progress), 2.5, DRAIN_COLORS[0], 0.8 * (1 - progress));
      }),
    ));
}
// Drain Punch (punch, fighting, bigger fists): fists pump by the user's sides; each hit's fist flies in and drainOrbs carries
// green orbs from the point of contact back to the user.
const DRAIN_PUNCH = punch({
    type: 'fighting',
    px: 3.6,
    extra(use, kit, hit, contact) {
      drainOrbs(kit, contact.clone(), use.f);
    },
  }),
  // Extreme Speed's palette (gold, light gold, hot, and blue as the dark colour) and the amber under its streaks.
  SPEED_COLORS = [
    [255, 196, 40],
    [255, 226, 130],
    [255, 246, 200],
    [70, 160, 255],
  ],
  SPEED_AMBER = [226, 136, 20],
  // For hideParticles: true for the move's own 2D glow particles and for glowing ones not marked add: false.
  isGlowParticle = (visual) => visual.shape === 'glow' || (!!visual.glow && visual.add !== false),
  // Extreme Speed: while live and the user stands (under 1.5 units a frame), before any hit, a gold ring closes in at its feet
  // and six gold and blue rods climb in a turning circle around it. While it rushes, cubes shed behind it and six streaks trail
  // its body. Each hit: a gold streak slashes through the target's body in 6 frames along a line turned 2.2 rad further on
  // each hit (so the hits cross), with amber under it, a hot core over it, two blue side lines and a spike head for its first
  // 70%; then a cut line flashes across the body and thins over 26 frames, a blue ring flies on past the target 3 frames
  // later, a starburst, a burst of cubes along the line and a shock ring at the feet. The move's own 2D glows and lights are
  // hidden.
  EXTREME_SPEED = {
    hideParticles: isGlowParticle,
    hideLights: () => true,
    frame(use, kit) {
      const user = use.f,
        step = userStep(use),
        speed = step.length();
      if (!use.live) return;
      const palette = SPEED_COLORS,
        body = kit.body(user),
        userRadius = user.radius || 12,
        height = kit.H(user),
        frame = kit.frame;
      if (speed < 1.5) {
        if (use.hits.length) return;
        const cycle = (use.age * 0.08) % 1,
          feet = kit.feet(user).setY(0.9);
        kit.ring(feet, userRadius * (2.6 - 1.6 * cycle), 3, palette[0], 0.9 * cycle, false);
        for (let i = 0; i < 6; i++) {
          const angle = i * 1.047 + use.age * 0.3;
          kit.box(
            vec3(
              feet.x + Math.cos(angle) * userRadius * 1.3,
              2 + ((use.age * 1.6 + i * 9) % (height * 0.9)),
              feet.z + Math.sin(angle) * userRadius * 1.3,
            ),
            [1.8, 7, 1.8],
            palette[i % 2 ? 3 : 0],
            1,
          );
        }
        return;
      }
      const dir = step.clone().multiplyScalar(1 / speed),
        side = perp(dir),
        bodyPos = body.clone(),
        yaw = Math.atan2(-dir.z, dir.x);
      for (let i = 0; i < 2; i++) {
        const spot = bodyPos
            .clone()
            .addScaledVector(dir, -userRadius)
            .add(
              vec3(
                kit.srnd(frame, i + 40) * userRadius * 0.7,
                kit.srnd(frame, i + 45) * height * 0.3,
                kit.srnd(frame, i + 49) * userRadius * 0.7,
              ),
            ),
          color = (frame + i) % 2 ? palette[3] : palette[0],
          size = 3.6 + 2.6 * kit.rnd(frame, i + 43);
        kit.spawn(12, (progress) =>
          kit.box(spot, size * (1 - progress), color, 1 - progress * progress, {
            yaw: yaw + progress * 3,
          }),
        );
      }
      for (let i = 0; i < 6; i++) {
        const sideOffset = kit.srnd(frame, i) * userRadius * 1.2,
          heightOffset = kit.srnd(frame, i + 9) * height * 0.4,
          length = 18 + 30 * kit.rnd(frame, i + 20),
          start = body
            .clone()
            .addScaledVector(side, sideOffset)
            .add(vec3(0, heightOffset, 0))
            .addScaledVector(dir, -userRadius);
        kit.bar(start, start.clone().addScaledVector(dir, -length), 2, palette[i % 3 === 0 ? 3 : 0], 0.9);
      }
    },
    hit(use, kit, hit) {
      const target = hit.t,
        palette = SPEED_COLORS,
        seed = use.seed + hit.n * 97,
        body = kit.body(target),
        scale = sizeOf(kit, target),
        dir = aim(kit, use.f, target),
        turn = hit.n * 2.2 + kit.srnd(seed, 1) * 0.3,
        slashDir = vec3(
          dir.x * Math.cos(turn) - dir.z * Math.sin(turn),
          kit.srnd(seed, 2) * 0.16,
          dir.x * Math.sin(turn) + dir.z * Math.cos(turn),
        ).normalize(),
        side = perp(slashDir).normalize(),
        reach = 78 * scale,
        from = body.clone().addScaledVector(slashDir, -reach),
        to = body.clone().addScaledVector(slashDir, reach),
        quat = facing(slashDir),
        // (yaw, userRadius and userHeight are not used.)
        yaw = Math.atan2(-slashDir.z, slashDir.x),
        userRadius = use.f.radius || 12,
        userHeight = kit.H(use.f),
        // The streak's layers sit 2.2 below (amber) and above (hot) its gold middle.
        drop = vec3(0, -2.2, 0);
      (kit.spawn(12, (progress) => {
        const headShare = easeOut(progress * 2),
          tailShare = easeOut(Math.max(0, progress * 2 - 0.8)),
          head = from.clone().lerp(to, headShare),
          tail = from.clone().lerp(to, tailShare),
          width = 7 * scale * (1 - progress * 0.4);
        (kit.bar(tail.clone().add(drop), head.clone().add(drop), width, SPEED_AMBER, 1),
          kit.bar(tail, head, width, palette[0], 1),
          kit.bar(tail.clone().sub(drop), head.clone().sub(drop), width * 0.4, palette[2], 1));
        for (const sign of [-1, 1])
          kit.bar(
            tail
              .clone()
              .addScaledVector(side, sign * 8)
              .add(vec3(0, sign * 3, 0)),
            head
              .clone()
              .addScaledVector(side, sign * 8)
              .add(vec3(0, sign * 3, 0))
              .addScaledVector(slashDir, -12),
            2.2,
            palette[3],
            1 - progress * progress,
          );
        progress < 0.7 &&
          (kit.spike(head.clone().addScaledVector(slashDir, -4 * scale), 18 * scale, 10 * scale, palette[3], 1, {
            dir: slashDir,
          }),
          kit.spike(head.clone().addScaledVector(slashDir, -4 * scale), 12 * scale, 12 * scale, palette[1], 1, {
            dir: slashDir,
            yaw: 0.78,
          }));
      }),
        kit.spawn(26, (progress) => {
          const width = 3.4 * scale * (1 - progress * progress),
            grow = easeOut(progress * 5);
          (kit.bar(
            body.clone().addScaledVector(slashDir, -reach * 0.62 * grow),
            body.clone().addScaledVector(slashDir, reach * 0.62 * grow),
            width,
            palette[0],
            1,
          ),
            kit.bar(
              body
                .clone()
                .addScaledVector(slashDir, -reach * 0.5 * grow)
                .sub(drop),
              body
                .clone()
                .addScaledVector(slashDir, reach * 0.5 * grow)
                .sub(drop),
              width * 0.4,
              palette[2],
              1,
            ));
        }),
        after(kit, 3, () => {
          const ringPos = body.clone().addScaledVector(slashDir, reach * 0.6);
          kit.spawn(12, (progress) =>
            kit.arc(
              ringPos.clone().addScaledVector(slashDir, 10 * progress),
              quat,
              (5 + 17 * easeOut(progress)) * scale,
              0,
              6.283,
              3.6 * (1 - progress) + 0.6,
              palette[3],
              1 - progress * progress,
              false,
              10,
              false,
            ),
          );
        }),
        spikeBurst(kit, body, quat, 10 * scale, [palette[0], palette[1], palette[3], SPEED_AMBER], 8, 6, seed),
        kit.burst(body, 6, 3.2, [palette[0], palette[3], SPEED_AMBER], 22, {
          size: 3.2,
          dir: slashDir,
          spread: 0.7,
        }),
        kit.shock(kit.feet(target).setY(0.9), 5, 30 * scale, hit.n % 2 ? palette[3] : palette[0], 14, 3.4, false));
    },
  },
  AURA_COLORS = [
    [40, 130, 255],
    [120, 196, 255],
    [214, 240, 255],
    [16, 60, 190],
  ],
  // Aura Sphere (orb, blue): a blue ball inside a dark cube and a hot cube turning against each other, two rings of six cubes
  // circling it on tilted planes and four flickering spikes of aura (pointing up, and back once it flies). In flight it leaves
  // cubes that drift up as they shrink. Each hit: two pops, a burst thrown on, two rings widening 4 frames apart, a starburst,
  // a shock ring, and eight spikes flickering up around the target for 30 frames. The move's own 2D glows and lights are hidden.
  AURA_SPHERE = orb({
    colors: AURA_COLORS,
    r: 10,
    noLights: true,
    hideP: isGlowParticle,
    ball(kit, pos, size, frame, palette, state, use, dir) {
      (kit.ball(pos, size, palette[0], 1, {
        yaw: frame * 0.25,
        pitch: frame * 0.1,
      }),
        kit.box(pos, size * 1.2, palette[3], 1, {
          yaw: -frame * 0.2,
          pitch: 0.62,
          roll: 0.62 + frame * 0.1,
        }),
        kit.box(pos, size * 1.08, palette[2], 1, {
          yaw: frame * 0.3 + 0.8,
          pitch: frame * 0.2,
          roll: 0.3,
        }));
      for (let ring = 0; ring < 2; ring++)
        for (let i = 0; i < 6; i++) {
          const angle = frame * (ring ? -0.3 : 0.36) + i * 1.047,
            tilt = ring ? 1 : -0.6;
          kit.box(
            pos
              .clone()
              .add(
                vec3(
                  Math.cos(angle) * size * 1.65,
                  Math.sin(angle) * size * 1.65 * Math.sin(tilt),
                  Math.sin(angle) * size * 1.65 * Math.cos(tilt),
                ),
              ),
            size * 0.34,
            palette[ring ? 1 : 2],
            1,
            {
              yaw: angle,
            },
          );
        }
      for (let i = 0; i < 4; i++) {
        const spikeDir = dir
          .clone()
          .multiplyScalar(state === 'fly' ? -1 : 0)
          .add(vec3(kit.srnd(frame, i) * 0.4, 0.4 + kit.rnd(frame, i + 3) * 0.5, kit.srnd(frame, i + 6) * 0.4))
          .normalize();
        kit.spike(
          pos.clone().addScaledVector(spikeDir, size * 0.5),
          size * (1.7 + 1.2 * kit.rnd(frame, i + 9)),
          size * 0.75,
          i % 2 ? palette[1] : palette[0],
          1,
          {
            dir: spikeDir,
          },
        );
      }
      kit.glow(pos, size * 1.8, palette[0], 0.25);
    },
    trail(kit, pos, size, frame, palette) {
      const spot = pos.clone(),
        color = [palette[0], palette[1], palette[3]][frame % 3];
      kit.spawn(14, (progress, age) =>
        kit.box(spot.clone().add(vec3(0, age * 0.4, 0)), size * 0.8 * (1 - progress), color, 1 - progress * progress, {
          yaw: progress * 3,
        }),
      );
    },
    hit(use, kit, hit, palette, body, dir, scale) {
      const target = hit.t,
        quat = show(dir),
        feet = kit.feet(target),
        targetRadius = target.radius || 12;
      (kit.pop(body, 11 * scale, palette[0], 11, false),
        kit.pop(body, 7 * scale, palette[1], 8, false),
        kit.burst(body, 16, 3.6, [palette[0], palette[1], palette[3]], 30, {
          size: 3.8 * scale,
          dir: dir,
          spread: 0.9,
        }));
      for (let i = 0; i < 2; i++)
        after(kit, i * 4, () =>
          kit.spawn(14, (progress) =>
            kit.arc(
              body,
              quat,
              (8 + 34 * easeOut(progress)) * scale,
              0,
              6.283,
              5 * (1 - progress) + 0.8,
              i ? palette[1] : palette[0],
              1 - progress * progress * progress,
              false,
              12,
              false,
            ),
          ),
        );
      (spikeBurst(kit, body, quat, 15 * scale, palette, 10, 8, use.seed + hit.n),
        kit.shock(feet.clone().setY(0.9), 6, 46 * scale, palette[0], 18, 4.4, false),
        kit.spawn(30, (progress, age, seed) => {
          const fade = progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1,
            rise = easeOut(age / 5);
          for (let i = 0; i < 8; i++) {
            const angle = i * 0.785 + age * 0.05,
              height = kit.H(target) * (0.5 + 0.6 * kit.rnd(seed + Math.floor(age / 3), i)) * rise * fade;
            kit.spike(
              vec3(feet.x + Math.cos(angle) * targetRadius * 1.4, 0, feet.z + Math.sin(angle) * targetRadius * 1.4),
              height,
              5.5,
              [palette[0], palette[1], palette[3]][i % 3],
              1,
              {
                yaw: angle,
              },
            );
          }
        }));
    },
  }),
  // The five arms of Fire Blast's 大-shaped star: [x, y] of the arm's direction in the star's plane and its length (times
  // size). One up, two out to the sides, two down at a slant.
  BLAST_ARMS = [
    [0, 1, 0.86],
    [-1, 0.14, 1],
    [1, 0.14, 1],
    [-0.62, -0.78, 1.12],
    [0.62, -0.78, 1.12],
  ];
/**
 * Fire Blast's 大-shaped star at centre, in the plane of quat: five arms (BLAST_ARMS) size × grow long, each a dark bar, a main bar
 * and a light core stacked toward the viewer (along the plane's normal), ending in two spikes; a light ball sits at the centre.
 * width is the bars' width; the arms flicker by 10% with frame.
 */
function drawBlastStar(kit, centre, quat, size, width, palette, grow, alpha, frame) {
  const normal = vec3(0, 0, 1).applyQuaternion(quat);
  for (let i = 0; i < 5; i++) {
    const [x, y, lengthScale] = BLAST_ARMS[i],
      armDir = vec3(x, y, 0).normalize().applyQuaternion(quat),
      armLength = size * lengthScale * grow,
      tip = centre.clone().addScaledVector(armDir, armLength),
      flicker = 0.9 + 0.1 * Math.sin(frame * 1.1 + i * 2);
    (kit.bar(centre, tip, width * 1.5 * flicker, palette[3], alpha),
      kit.bar(
        centre.clone().addScaledVector(normal, width * 0.5),
        tip.clone().addScaledVector(normal, width * 0.5),
        width * flicker,
        palette[0],
        alpha,
      ),
      kit.bar(
        centre.clone().addScaledVector(normal, width * 0.9),
        tip
          .clone()
          .addScaledVector(armDir, -width * 0.4)
          .addScaledVector(normal, width * 0.9),
        width * 0.42,
        palette[1],
        alpha,
      ),
      kit.spike(tip.clone().addScaledVector(armDir, -width * 0.3), width * 2 * flicker, width * 1.5, palette[3], alpha, {
        dir: armDir,
      }),
      kit.spike(
        tip
          .clone()
          .addScaledVector(armDir, -width * 0.3)
          .addScaledVector(normal, width * 0.5),
        width * 1.5 * flicker,
        width,
        palette[0],
        alpha,
        {
          dir: armDir,
        },
      ));
  }
  kit.ball(centre.clone().addScaledVector(normal, width * 0.6), width * 1.25, palette[1], alpha, {
    yaw: frame * 0.3,
  });
}
// Fire Blast (orb, fire): a fireball (a main ball, a light core and a dark cube) with five flickering flame spikes pointing up,
// and back once it flies; in flight it leaves cubes that drift up as they shrink. Each hit: two pops, a burst of cubes, two
// shock rings 5 frames apart, and the 大-shaped star of fire stands in front of the target for 50 frames (it opens over 6
// frames, rises a little and thins away over the last 28%), while ten short flame spikes flicker in a wide ring around the
// target for 44 frames. The move's own 2D glows (the same test as isGlowParticle) and lights are hidden.
const FIRE_BLAST = orb({
    type: 'fire',
    r: 9,
    noLights: true,
    hideP: (visual) => visual.shape === 'glow' || (!!visual.glow && visual.add !== false),
    ball(kit, pos, size, frame, palette, state, use, dir) {
      (kit.ball(pos, size, palette[0], 1, {
        yaw: frame * 0.3,
        pitch: frame * 0.17,
      }),
        kit.ball(pos, size * 0.66, palette[1], 1, {
          yaw: -frame * 0.3,
        }),
        kit.box(pos, size * 1.15, palette[3], 1, {
          yaw: frame * 0.3,
          pitch: 0.62,
          roll: 0.62,
        }));
      for (let i = 0; i < 5; i++) {
        const spikeDir = vec3(kit.srnd(frame, i) * 0.7, 1, kit.srnd(frame, i + 5) * 0.7)
          .addScaledVector(dir, state === 'fly' ? -1.2 : 0)
          .normalize();
        kit.spike(
          pos.clone().addScaledVector(spikeDir, size * 0.5),
          size * (1.3 + 1.2 * kit.rnd(frame, i + 9)),
          size * 0.8,
          i % 2 ? palette[1] : palette[0],
          0.95,
          {
            dir: spikeDir,
          },
        );
      }
      kit.glow(pos, size * 2, palette[0], 0.3);
    },
    trail(kit, pos, size, frame, palette) {
      const spot = pos.clone(),
        color = [palette[0], palette[1], palette[3]][frame % 3];
      kit.spawn(16, (progress, age) =>
        kit.box(spot.clone().add(vec3(0, age * 0.5, 0)), size * 0.95 * (1 - progress), color, 1 - progress * progress, {
          yaw: progress * 3,
        }),
      );
    },
    hit(use, kit, hit, palette, body, dir, scale) {
      const target = hit.t,
        quat = show(dir),
        feet = kit.feet(target),
        targetHeight = kit.H(target),
        targetRadius = target.radius || 12,
        size = Math.max(40, targetHeight * 1.2) * scale,
        width = Math.max(6, size * 0.17),
        normal = vec3(0, 0, 1).applyQuaternion(quat),
        starPos = kit
          .body(target)
          .add(vec3(0, targetHeight * 0.3, 0))
          .addScaledVector(normal, targetRadius * 0.9 + width);
      (kit.pop(body, 10 * scale, palette[0], 10, false),
        kit.pop(body, 6 * scale, palette[1], 7, false),
        kit.burst(body, 18, 3.6, [palette[0], palette[1], palette[3]], 34, {
          size: 4 * scale,
          up: 0.9,
          grav: 0.1,
        }));
      for (let i = 0; i < 2; i++)
        after(kit, i * 5, () => kit.shock(feet.clone().setY(0.9), 8, (48 + 14 * i) * scale, i ? palette[3] : palette[0], 22, 5.5, false));
      (kit.spawn(50, (progress, age) => {
        const grow = easeOut(age / 6),
          fade = progress > 0.72 ? 1 - (progress - 0.72) / 0.28 : 1;
        drawBlastStar(
          kit,
          starPos.clone().add(vec3(0, 5 * progress, 0)),
          quat,
          size,
          width * (progress > 0.72 ? fade : 1),
          palette,
          grow,
          fade > 0.3 ? 1 : fade / 0.3,
          age,
        );
      }),
        kit.spawn(44, (progress, age, seed) => {
          const fade = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1,
            grow = easeOut(age / 6);
          for (let i = 0; i < 10; i++) {
            const angle = i * 0.628 + age * 0.03,
              height = (5 + 5 * kit.rnd(seed + Math.floor(age / 3), i)) * scale * grow * fade;
            kit.spike(
              vec3(feet.x + Math.cos(angle) * targetRadius * 2.6, 0, feet.z + Math.sin(angle) * targetRadius * 2.6),
              height,
              5,
              i % 2 ? palette[0] : palette[3],
              1,
              {
                yaw: angle,
              },
            );
          }
        }));
    },
  }),
  // The white edges and hub of Water Shuriken.
  SHURIKEN_WHITE = [236, 250, 255];
/**
 * A four-bladed shuriken at pos in the plane of quat, turned by spin (radians): main-coloured blades with white edges laid over
 * them (toward the plane's normal), short dark spurs between the blades, a dark hub with a white cap and a light glow.
 */
function drawShuriken(kit, pos, size, spin, palette, quat, alpha = 1) {
  const spun = roll(quat, spin),
    normal = vec3(0, 0, 1).applyQuaternion(spun);
  for (let i = 0; i < 4; i++) {
    const bladeDir = vec3(Math.cos(i * 1.571), Math.sin(i * 1.571), 0).applyQuaternion(spun),
      backDir = vec3(Math.cos(i * 1.571 + 0.9), Math.sin(i * 1.571 + 0.9), 0).applyQuaternion(spun);
    (kit.spike(pos.clone().addScaledVector(bladeDir, size * 0.2), size * 1.75, size * 0.72, palette[0], alpha, {
      dir: bladeDir,
    }),
      kit.spike(
        pos
          .clone()
          .addScaledVector(bladeDir, size * 0.2)
          .addScaledVector(normal, size * 0.16),
        size * 1.3,
        size * 0.4,
        SHURIKEN_WHITE,
        alpha,
        {
          dir: bladeDir,
        },
      ),
      kit.spike(pos.clone().addScaledVector(backDir, size * 0.3), size * 0.8, size * 0.5, palette[3], alpha, {
        dir: backDir,
      }));
  }
  (kit.ball(pos, size * 0.55, palette[3], alpha, {
    yaw: spin,
  }),
    kit.ball(pos.clone().addScaledVector(normal, size * 0.3), size * 0.3, SHURIKEN_WHITE, alpha),
    kit.glow(pos, size * 1.5, palette[1], 0.25 * alpha));
}
// Water Shuriken (orb, water, multi: it follows each 2D projectile in turn): a spinning shuriken facing the viewer, at 0.8 size
// while it charges; in flight it leaves white and light cubes that sink as they shrink. Each hit: a second shuriken flies from
// 50 units before the target to the point of contact in 5 frames, with a white streak behind it, then spins slowly there and
// fades over frames 12–18; 4 frames in, a splash of cubes thrown back toward the user, a pop, a shock ring and a ring of water
// spikes around the target's feet. The move's own 2D glows and lights are hidden.
const WATER_SHURIKEN = orb({
    type: 'water',
    r: 11,
    multi: true,
    noLights: true,
    hideP: isGlowParticle,
    ball(kit, pos, size, frame, palette, state, use, dir) {
      drawShuriken(kit, pos, size * (state === 'fly' ? 1 : 0.8), frame * 0.6, palette, show(dir));
    },
    trail(kit, pos, size, frame, palette) {
      const spot = pos.clone(),
        color = frame % 2 ? palette[1] : SHURIKEN_WHITE;
      kit.spawn(12, (progress, age) =>
        kit.box(spot.clone().add(vec3(0, -age * 0.5, 0)), size * 0.5 * (1 - progress), color, 1 - progress * progress, {
          yaw: progress * 3,
        }),
      );
    },
    hit(use, kit, hit, palette, body, dir, scale) {
      const target = hit.t,
        seed = use.seed + hit.n * 37,
        from = body
          .clone()
          .addScaledVector(dir, -50 * scale)
          .add(vec3(0, kit.srnd(seed, 1) * 8, 0))
          .addScaledVector(perp(dir), kit.srnd(seed, 2) * 10),
        contact = near(kit, use.f, target, dir).add(vec3(0, kit.srnd(seed, 3) * 8, 0)),
        quat = show(dir);
      (kit.spawn(18, (progress, age) => {
        const share = Math.min(1, age / 5),
          pos = from.clone().lerp(contact, share);
        (drawShuriken(
          kit,
          pos,
          12 * scale,
          (age < 5 ? age : 5 + (age - 5) * 0.25) * 0.9 + seed,
          palette,
          quat,
          age > 12 ? 1 - (age - 12) / 6 : 1,
        ),
          age < 6 && kit.bar(from.clone().lerp(contact, Math.max(0, share - 0.5)), pos, 2.6, SHURIKEN_WHITE, 0.9 * (1 - share)));
      }),
        after(kit, 4, () => {
          (kit.burst(contact, 12, 3.2, [palette[0], palette[1], SHURIKEN_WHITE, palette[3]], 26, {
            size: 3.2,
            up: 0.9,
            dir: dir.clone().negate(),
            spread: 1.1,
          }),
            kit.pop(contact, 6 * scale, palette[0], 9, false),
            kit.shock(kit.feet(target).setY(0.9), 5, 32 * scale, palette[0], 16, 3.4, false),
            kit.spikes(
              kit.feet(target),
              5,
              (target.radius || 12) * 1.4,
              kit.H(target) * 0.7,
              [palette[0], palette[1], SHURIKEN_WHITE],
              18,
              {
                ring: true,
                lean: 1.4,
              },
            ));
        }));
    },
  }),
  // Sludge Bomb (orb, poison): a wobbling dark blob with a purple one on top and four light bubbles rising off it; in flight,
  // every other frame it drops a blob that falls away faster and faster. Each hit: a pop, a flash and a splash of cubes thrown
  // on that fall; for 60 frames a puddle of seven flat blobs spreads under the target (over the first quarter) with four
  // bubbles rising from it, all fading over the last 30%.
  SLUDGE_BOMB = orb({
    type: 'poison',
    r: 7.5,
    ball(kit, pos, size, frame, palette) {
      const wobble = Math.sin(frame * 0.5) * 0.14;
      (kit.ball(pos, [size * (1 + wobble), size * (1 - wobble), size * (1 + wobble)], palette[3], 1, {
        yaw: frame * 0.12,
      }),
        kit.ball(
          pos.clone().add(vec3(0, size * 0.2, 0)),
          [size * 0.86 * (1 + wobble), size * 0.8 * (1 - wobble), size * 0.86],
          palette[0],
          1,
          {
            yaw: -frame * 0.1,
          },
        ));
      for (let i = 0; i < 4; i++) {
        const angle = frame * 0.15 + i * 1.57,
          rise = (frame * 0.06 + i * 0.25) % 1;
        kit.ball(
          pos.clone().add(vec3(Math.cos(angle) * size * 0.9, size * (0.3 + 1.1 * rise), Math.sin(angle) * size * 0.9)),
          size * 0.3 * (1 - rise * 0.5),
          palette[1],
          1 - rise * 0.6,
        );
      }
      kit.glow(pos, size * 1.7, palette[0], 0.22);
    },
    trail(kit, pos, size, frame, palette) {
      if (frame % 2) return;
      const spot = pos.clone(),
        color = frame % 4 ? palette[0] : palette[3];
      kit.spawn(18, (progress, age) =>
        kit.ball(spot.clone().add(vec3(0, -age * age * 0.07, 0)), size * 0.5 * (1 - progress * 0.7), color, 1 - progress * progress),
      );
    },
    hit(use, kit, hit, palette, body, dir, scale) {
      const target = hit.t,
        feet = kit.feet(target).setY(0.9),
        targetRadius = target.radius || 12;
      (kit.pop(body, 8 * scale, palette[0], 10, false),
        kit.flash(body, 14 * scale, palette[0], 8, 0.4),
        kit.burst(body, 20, 3.6 * Math.sqrt(scale), [palette[0], palette[3], palette[1], palette[0]], 34, {
          size: 4.2,
          up: 0.8,
          dir: dir,
          spread: 1.2,
          grav: 0.2,
        }),
        kit.spawn(60, (progress, age, seed) => {
          const spread = easeOut(progress * 4),
            fade = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1;
          for (let i = 0; i < 7; i++) {
            const angle = i * 0.9 + kit.rnd(seed, i) * 0.6,
              reach = i ? targetRadius * (0.7 + 0.9 * kit.rnd(seed, i + 10)) * spread : 0,
              size = (i ? 5 + 5 * kit.rnd(seed, i + 20) : 11) * scale * spread;
            kit.ball(
              vec3(feet.x + Math.cos(angle) * reach, 0.6, feet.z + Math.sin(angle) * reach),
              [size, 1.3, size],
              i % 2 ? palette[0] : palette[3],
              fade,
              {
                yaw: angle,
              },
            );
          }
          for (let i = 0; i < 4; i++) {
            const rise = (age * 0.04 + i * 0.25) % 1,
              angle = i * 1.9 + kit.rnd(seed, i + 40) * 3;
            kit.ball(
              vec3(feet.x + Math.cos(angle) * targetRadius * 0.8, 1 + rise * 14, feet.z + Math.sin(angle) * targetRadius * 0.8),
              2.4 * (1 - rise * 0.6) * scale,
              palette[1],
              fade * (1 - rise),
            );
          }
        }));
    },
  });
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
/**
 * Blade cuts. While live and before any hit, opts.wind(use, kit, palette) draws the wind-up (errors are ignored); without it a
 * small additive edge arc pulses in a glow in front of the user. Each hit plays opts.cuts (default [[0.7, 0, 0]]): a cut
 * [angle, delay, lift] sweeps a slash (sweepSlash) delay frames after the hit at the side of the target that faces the user,
 * turned by angle (radians; mirrored on odd hits unless opts.noflip, with a seeded wobble of up to 0.2) and moved lift × radius
 * along the cut's own up; radius is 0.62 of the target's height. 2 frames after each cut, a burst of chips thrown sideways
 * along it; after the first cut also a flash and a shock ring on the ground. Then opts.extra(use, kit, hit, contact, dir,
 * palette, scale, quat) runs (errors are ignored).
 * opts: size (scales the cut and the scale); blade (slash colour, default main); edge (its glow, default hot); chips (burst
 * colours, default blade, edge, light); life (slash frames, default 10); solid (false: an additive slash); noflip; wind; extra;
 * hideP (the hideParticles filter, default isBigGlow); noLights (hides the move's own 2D lights); colors / type.
 */
const slash = (opts = {}) => ({
    hideParticles: opts.hideP || isBigGlow,
    hideLights: opts.noLights ? () => true : null,
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const palette = paletteFor(opts, use);
      if (opts.wind) {
        try {
          opts.wind(use, kit, palette);
        } catch {}
        return;
      }
      const front = kit.front(use.f, 1.2),
        pulse = 0.5 + 0.5 * Math.sin(use.age * 0.6),
        quat = roll(facing(aim(kit, use.f, use.t)), 0.8);
      (kit.glow(front, 5 + 3 * pulse, opts.edge || palette[1], 0.4),
        kit.arc(front, quat, 6 + 2 * pulse, -1, 1, 2.4, opts.edge || palette[2], 0.9, true, 6));
    },
    hit(use, kit, hit) {
      const palette = paletteFor(opts, use),
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        quat = facing(dir),
        scale = (opts.size || 1) * sizeOf(kit, target),
        contact = near(kit, user, target, dir),
        radius = kit.H(target) * 0.62 * (opts.size || 1),
        seed = use.seed + hit.n * 131,
        bladeColor = opts.blade || palette[0],
        edgeColor = opts.edge || palette[2],
        cuts = opts.cuts || [[0.7, 0, 0]],
        flip = opts.noflip ? 1 : hit.n % 2 ? -1 : 1;
      if (
        (cuts.forEach(([angle, delay, lift], index) =>
          after(kit, delay, () => {
            const cutQuat = roll(quat, angle * flip + kit.srnd(seed, index) * 0.2),
              centre = contact.clone().addScaledVector(vec3(0, 1, 0).applyQuaternion(cutQuat), (lift || 0) * radius);
            sweepSlash(kit, centre, cutQuat, radius, bladeColor, edgeColor, opts.life || 10, opts.solid !== false);
            // (upDir, the cut's own up, is not used.)
            const upDir = vec3(Math.cos(1.57), Math.sin(1.57), 0).applyQuaternion(cutQuat),
              sideDir = vec3(1, 0, 0).applyQuaternion(cutQuat);
            after(kit, 2, () => {
              if (
                (kit.burst(centre, 7, 3, opts.chips || [bladeColor, edgeColor, palette[1]], 24, {
                  size: 2.8,
                  dir: sideDir
                    .clone()
                    .multiplyScalar(flip)
                    .add(vec3(0, 0.4, 0))
                    .normalize(),
                  spread: 0.7,
                }),
                index === 0)
              ) {
                kit.flash(contact, 13 * scale, edgeColor, 8, 0.4);
                const ground = contact.clone();
                ((ground.y = 0.7), kit.shock(ground, 4, 24 * scale, edgeColor, 14, 2.6));
              }
            });
          }),
        ),
        opts.extra)
      )
        try {
          opts.extra(use, kit, hit, contact, dir, palette, scale, quat);
        } catch {}
    },
  }),
  NIGHT_COLORS = [
    [40, 24, 60],
    [120, 70, 170],
    [214, 120, 255],
    [16, 8, 28],
  ],
  // Night Slash (slash: near-black blades with violet edges): while live, before any hit, six dark cubes rise and fade around
  // the user and a violet edge arc glows in front of it. Each hit: two big cuts, the second mirrored 5 frames after the first,
  // so they cross; a dark ring spreads and thins at the target's feet for 18 frames and eight dark cubes fly out and up around
  // it.
  NIGHT_SLASH = slash({
    colors: NIGHT_COLORS,
    blade: NIGHT_COLORS[3],
    edge: NIGHT_COLORS[2],
    chips: [NIGHT_COLORS[3], NIGHT_COLORS[0], NIGHT_COLORS[2]],
    size: 1.25,
    cuts: [
      [0.75, 0, 0],
      [Math.PI - 0.75, 5, 0],
    ],
    wind(use, kit, palette) {
      const user = use.f,
        body = kit.body(user),
        frame = kit.frame,
        radius = (user.radius || 12) * 1.3;
      for (let i = 0; i < 6; i++) {
        const rise = (frame * 0.04 + i / 6) % 1,
          angle = i * 1.9;
        kit.box(
          vec3(body.x + Math.cos(angle) * radius, 2 + rise * kit.H(user), body.z + Math.sin(angle) * radius),
          4 * (1 - rise * 0.6),
          i % 2 ? palette[3] : palette[0],
          0.9 * (1 - rise),
          {
            yaw: angle + frame * 0.1,
          },
        );
      }
      kit.arc(kit.front(user, 1.2), roll(facing(aim(kit, user, use.t)), 0.8), 7, -1, 1, 2.6, palette[2], 0.9, true, 6);
    },
    extra(use, kit, hit, contact, dir, palette, scale, quat) {
      const target = hit.t,
        feet = kit.feet(target).setY(0.8),
        radius = (target.radius || 12) * 2.2;
      (kit.spawn(18, (progress) => {
        kit.ring(feet, radius * (0.6 + 0.6 * progress), radius * 0.5 * (1 - progress), palette[3], 0.7 * (1 - progress), false);
      }),
        kit.spawn(16, (progress, age, seed) => {
          for (let i = 0; i < 8; i++) {
            const angle = i * 0.785 + kit.rnd(seed, i),
              reach = radius * (0.5 + 0.6 * progress);
            kit.box(
              vec3(feet.x + Math.cos(angle) * reach, 2 + 22 * progress * kit.rnd(seed, i + 9), feet.z + Math.sin(angle) * reach),
              3.4 * (1 - progress),
              i % 3 ? palette[3] : palette[1],
              1 - progress,
              {
                yaw: angle,
              },
            );
          }
        }));
    },
  }),
  // Dragon Rush: while live, the user wears a dragon's head of light pointing the way it moves (else at the target): a
  // see-through blue spike over its body with an additive light one inside (longer while it rushes), two dark horns sweeping
  // back and up, two gold eyes in front and two light spikes trailing at its sides, in a glow. Standing (under 1.5 units a
  // frame), a ring closes in at its feet; rushing, cubes shed behind it and four light streaks trail it. Each hit: a big impact
  // and a starburst on the side of the target that faces the user, two shock rings 4 frames apart, dust, a burst of earth and
  // dragon cubes and a ring of spikes around the target.
  DRAGON_RUSH = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      const palette = paletteOf('dragon'),
        user = use.f,
        step = userStep(use),
        speed = step.length();
      if (!use.live) return;
      const body = kit.body(user),
        userRadius = user.radius || 12,
        height = kit.H(user),
        frame = kit.frame,
        rushing = speed > 1.5,
        dir = rushing ? step.clone().multiplyScalar(1 / speed) : aim(kit, user, use.t),
        side = perp(dir),
        grow = Math.min(1, use.age / 8),
        gold = [255, 226, 110],
        length = userRadius * (rushing ? 3.6 : 2.4),
        width = Math.max(userRadius * 2, height * 0.8),
        base = body.clone().addScaledVector(dir, -userRadius * 0.4);
      (kit.spike(base, length, width, palette[0], 0.5 * grow, {
        dir: dir,
      }),
        kit.spike(base.clone().addScaledVector(dir, userRadius * 0.3), length * 0.85, width * 0.6, palette[1], 0.4 * grow, {
          dir: dir,
          add: true,
        }));
      for (const sign of [-1, 1]) {
        const hornDir = dir
          .clone()
          .multiplyScalar(-0.9)
          .add(vec3(0, 0.7, 0))
          .addScaledVector(side, sign * 0.35)
          .normalize();
        (kit.spike(
          body
            .clone()
            .add(vec3(0, height * 0.3, 0))
            .addScaledVector(side, sign * userRadius * 0.7),
          userRadius * 2.2,
          userRadius * 0.6,
          palette[3],
          grow,
          {
            dir: hornDir,
          },
        ),
          kit.box(
            body
              .clone()
              .addScaledVector(dir, userRadius * 1.2)
              .addScaledVector(side, sign * width * 0.2)
              .add(vec3(0, height * 0.14, 0)),
            2.6,
            gold,
            grow,
            {
              add: true,
              yaw: frame * 0.2,
            },
          ),
          kit.spike(
            body
              .clone()
              .addScaledVector(side, sign * width * 0.42)
              .add(vec3(0, -height * 0.1, 0)),
            userRadius * 1.6,
            userRadius * 0.5,
            palette[1],
            0.8 * grow,
            {
              dir: dir
                .clone()
                .multiplyScalar(-1)
                .addScaledVector(side, sign * 0.5)
                .normalize(),
            },
          ));
      }
      if ((kit.glow(body, userRadius * 2.2, palette[0], 0.3 * grow), !rushing)) {
        const feet = kit.feet(user).setY(0.8),
          cycle = (use.age * 0.07) % 1;
        kit.ring(feet, userRadius * (2.4 - 1.4 * cycle), 2.6, palette[1], 0.8 * cycle);
        return;
      }
      for (let i = 0; i < 2; i++) {
        const bitPos = body
            .clone()
            .addScaledVector(side, kit.srnd(frame, i) * userRadius)
            .add(vec3(0, kit.srnd(frame, i + 5) * height * 0.3, 0)),
          color = [palette[0], palette[3], palette[1]][(frame + i) % 3],
          size = 4 + 3 * kit.rnd(frame, i + 9);
        kit.spawn(16, (progress) =>
          kit.box(bitPos, size * (1 - progress), color, 0.9 * (1 - progress), {
            yaw: progress * 4 + i,
          }),
        );
      }
      for (let i = 0; i < 4; i++) {
        const sideOffset = kit.srnd(frame, i + 20) * userRadius * 1.3,
          heightOffset = kit.srnd(frame, i + 29) * height * 0.4,
          streakLength = 16 + 24 * kit.rnd(frame, i + 40),
          start = body
            .clone()
            .addScaledVector(side, sideOffset)
            .add(vec3(0, heightOffset, 0))
            .addScaledVector(dir, -userRadius);
        kit.bar(start, start.clone().addScaledVector(dir, -streakLength), 1.4, palette[1], 0.8, true);
      }
    },
    hit(use, kit, hit) {
      const palette = paletteOf('dragon'),
        earth = paletteOf('ground'),
        target = hit.t,
        dir = aim(kit, use.f, target),
        contact = near(kit, use.f, target, dir),
        scale = sizeOf(kit, target),
        feet = kit.feet(target).setY(0.8),
        quat = facing(dir);
      (impact(kit, contact, palette, 1.8 * scale, dir), spikeBurst(kit, contact, quat, 16 * scale, palette, 10, 8, use.seed + hit.n));
      for (let i = 0; i < 2; i++) after(kit, i * 4, () => kit.shock(feet, 8, 50 * scale, i ? earth[1] : palette[1], 20, 4, i === 0));
      (kit.puffs(feet.clone().setY(3), 7, 5, earth[1], 34, 18),
        kit.burst(feet.clone().setY(3), 12, 3.4, [earth[0], earth[3], palette[0]], 32, {
          size: 3.4,
          up: 1.1,
        }),
        kit.spikes(kit.feet(target), 5, (target.radius || 12) * 1.4, kit.H(target) * 0.7, [palette[0], palette[3], palette[1]], 30, {
          lean: 1.3,
          ring: true,
        }));
    },
  },
  // Swords Dance's pixel sword in two layers on one 5 × 9 grid: the blade (top six rows) and the cross guard and grip (bottom
  // three); its steel, the hilt's gold and the red of the stat boost.
  BLADE_SHAPE = ['..#..', '.###.', '.###.', '.###.', '.###.', '.###.', '.....', '.....', '.....'],
  HILT_SHAPE = ['.....', '.....', '.....', '.....', '.....', '.....', '#####', '..#..', '..#..'],
  STEEL_COLORS = [
    [176, 190, 214],
    [222, 230, 244],
    [255, 255, 255],
    [96, 108, 140],
  ],
  HILT_GOLD = [255, 200, 60],
  BOOST_RED = [255, 96, 60];
/**
 * A pixel sword at pos in the plane of quat, point up: a light steel blade of voxel size cell, a gold guard and grip, and a thin
 * steel box down the blade's middle that gives it depth.
 */
function drawSword(kit, pos, cell, quat, alpha = 1) {
  (kit.voxels(BLADE_SHAPE, pos, cell, quat, STEEL_COLORS[1], alpha, false, 1),
    kit.voxels(HILT_SHAPE, pos, cell, quat, HILT_GOLD, alpha, false, 1.5),
    kit.box(pos.clone().add(vec3(0, cell * 1.5, 0).applyQuaternion(quat)), [cell * 0.5, cell * 5, cell * 1.3], STEEL_COLORS[0], alpha, {
      q: quat,
    }));
}
// Swords Dance: while live, four pixel swords circle the user at 0.6 of its height, faster and faster, bobbing and rocking as
// they go, with a steel ring at its feet and two red rings climbing it. When the move ends, two big swords over its head swing
// together into a cross and rise, fading over the last 30% of 34 frames; from 30% in, three red arrows rise up the user; 9
// frames in, a steel-and-gold starburst and a flash over its head and a red shock ring at its feet.
const SWORDS_DANCE = {
    frame(use, kit) {
      // (frame is not used.)
      const frame = kit.frame,
        user = use.f;
      if (!use.live) return;
      const body = kit.body(user),
        height = kit.H(user),
        floor = Math.max(0, user.z || 0),
        radius = (user.radius || 12) * 1.5 + 10,
        grow = Math.min(1, use.age / 8),
        count = 4,
        cell = Math.max(2.5, height * 0.072),
        spin = use.age * 0.14 + use.age * use.age * 0.0012;
      for (let i = 0; i < count; i++) {
        const angle = spin + (i * 6.283) / count,
          pos = vec3(
            body.x + Math.cos(angle) * radius,
            floor + height * 0.6 + Math.sin(use.age * 0.2 + i * 1.57) * height * 0.14,
            body.z + Math.sin(angle) * radius,
          ),
          quat = roll(new THREE.Quaternion().setFromAxisAngle(Y_AXIS, -angle + Math.PI / 2), Math.sin(use.age * 0.2 + i * 1.57) * 0.45);
        (drawSword(kit, pos, cell, quat, grow), kit.glow(pos, cell * 4, STEEL_COLORS[0], 0.22 * grow));
      }
      const base = vec3(body.x, floor + 0.8, body.z);
      kit.ring(base, radius, 2.6, STEEL_COLORS[1], 0.6 * grow, false);
      for (let i = 0; i < 2; i++) {
        const rise = (use.age * 1.5 + i * height * 0.5) % height;
        kit.ring(
          vec3(body.x, floor + rise, body.z),
          radius * (0.9 - (0.3 * rise) / height),
          2.2,
          BOOST_RED,
          grow * 0.7 * (1 - rise / height),
        );
      }
    },
    end(use, kit) {
      const user = use.f,
        height = kit.H(user),
        cell = Math.max(2.5, height * 0.072) * 1.5,
        dir = aim(kit, user, use.t),
        quat = show(dir);
      (kit.spawn(34, (progress) => {
        const body = kit.body(user),
          pos = body.clone().add(vec3(0, height * 0.9 + 8 * easeOut(progress), 0)),
          close = easeOut(progress * 3.4),
          alpha = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1;
        for (const sign of [-1, 1])
          drawSword(
            kit,
            pos.clone().add(vec3(sign * 14 * (1 - close), 0, 0).applyQuaternion(quat)),
            cell,
            roll(quat, sign * (1.4 - 0.75 * close)),
            alpha,
          );
        if (progress > 0.3)
          for (let i = -1; i <= 1; i++)
            kit.voxels(
              'arrow',
              vec3(body.x + i * 11, body.y + height * 0.1 + height * 0.9 * easeOut((progress - 0.3) / 0.7) - Math.abs(i) * 4, body.z + 6),
              1.7,
              quat,
              BOOST_RED,
              alpha,
              false,
              1.2,
            );
      }),
        after(kit, 9, () => {
          const top = kit.body(user).add(vec3(0, height * 0.9 + 6, 0));
          (spikeBurst(kit, top, quat, 9, [STEEL_COLORS[0], HILT_GOLD, HILT_GOLD, STEEL_COLORS[3]], 7, 6, use.seed),
            kit.flash(top, 10, HILT_GOLD, 8, 0.35),
            kit.shock(kit.feet(user).setY(0.8), 6, 36, BOOST_RED, 16, 3));
        }));
    },
  },
  EXTRASENSORY_COLORS = [
    [244, 96, 190],
    [255, 120, 206],
    [255, 176, 232],
    [150, 40, 130],
  ],
  HYPNOSIS_COLORS = [
    [214, 80, 220],
    [255, 130, 230],
    [255, 226, 130],
    [110, 40, 150],
  ],
  // Hypnosis (frame only): a pixel eye over the user's head opens over 10 frames; pairs of rings (magenta and gold by turns)
  // travel from the user's head to the target's head, growing as they go and fading near the end, reaching further over the
  // first 30 frames; after 30 frames, a spiral of ten cubes turns over the target's head. The two heads are kept in data.from /
  // data.to while live; it all fades over 14 frames after the move ends.
  HYPNOSIS = {
    frame(use, kit) {
      const frame = kit.frame,
        user = use.f,
        target = use.t,
        data = use.data,
        fadeOut = use.live ? 0 : (frame - use.ended) / 14;
      if (fadeOut >= 1) return;
      const palette = HYPNOSIS_COLORS,
        alpha = Math.min(1, use.age / 8) * (1 - fadeOut),
        from = use.live ? (data.from = kit.head(user)) : data.from,
        to = use.live ? (data.to = kit.head(target)) : data.to;
      if (!from || !to) return;
      const dir = to.clone().sub(from),
        length = dir.length();
      dir.normalize();
      const quat = show(dir),
        eyePos = kit.feet(user).add(vec3(0, kit.H(user) + 14, 0)),
        open = easeOut(use.age / 10);
      (kit.voxels('eye', eyePos, 3.4, quat, palette[0], alpha, false, 1.2),
        kit.box(eyePos, [3.6, 3.6 * open, 5], palette[2], alpha, {
          q: quat,
        }));
      const ringCount = 5,
        reached = Math.min(1, use.age / 30);
      for (let i = 0; i < ringCount; i++) {
        const share = (i / ringCount + frame * 0.022) % 1;
        if (share > reached) continue;
        const pos = from.clone().addScaledVector(dir, share * length),
          radius = 5 + 10 * share,
          ringAlpha = alpha * (share > 0.85 ? (1 - share) / 0.15 : 1);
        (kit.arc(pos, quat, radius, 0, 6.283, 3, i % 2 ? palette[0] : palette[2], ringAlpha, false, 12, false),
          kit.arc(pos, quat, radius * 0.5, 0, 6.283, 2.2, i % 2 ? palette[2] : palette[0], ringAlpha, false, 8, false));
      }
      if (use.age > 30) {
        const crown = kit.feet(target).add(vec3(0, kit.H(target) + 8, 0)),
          targetRadius = target.radius || 12,
          grow = Math.min(1, (use.age - 30) / 10);
        for (let i = 0; i < 10; i++) {
          const angle = frame * 0.16 + i * 0.63,
            radius = targetRadius * (0.25 + 0.09 * i) * grow;
          kit.box(
            vec3(crown.x + Math.cos(angle) * radius, crown.y + i * 0.5, crown.z + Math.sin(angle) * radius),
            3,
            i % 2 ? palette[0] : palette[2],
            alpha,
            {
              yaw: angle,
            },
          );
        }
      }
    },
  },
  // A pixel eye with a hole for its pupil.
  EYE_SHAPE = ['..###..', '.#####.', '###.###', '.#####.', '..###..'],
  /**
   * Extrasensory (used once, with pink colors). While live, and fading over 14 frames after the end: a big pixel eye over the
   * user's head whose gold pupil opens over 10 frames, in a dark ring that pulses; five rings flow from the user's head to the
   * target's body; three tilted rings spin around the target; six cubes climb around it and fade. Each hit: two pops and a
   * burst, two rings widening 3 frames apart, a zigzag ring spinning and widening over the target's head for 22 frames, and a
   * shock ring. A hit that deals over 1.4 times the first hit's damage is stronger: bigger pops, burst and shock ring, a second
   * dark shock ring 4 frames later and a ring of spikes. The move's own 2D glows and lights are hidden. opts: colors / type.
   */
  extrasensory = (opts = {}) => ({
    hideParticles: isGlowParticle,
    hideLights: () => true,
    frame(use, kit) {
      const frame = kit.frame,
        fadeOut = use.live ? 0 : (frame - use.ended) / 14;
      if (fadeOut >= 1) return;
      const palette = paletteFor(opts, use),
        alpha = Math.min(1, use.age / 10) * (1 - fadeOut),
        user = use.f,
        target = use.t,
        head = kit.head(user),
        targetBody = kit.body(target),
        dir = aim(kit, user, target),
        quat = show(dir),
        ringRadius = (target.radius || 12) * 1.4 + 5,
        targetHeight = kit.H(target),
        dark = palette[3],
        eyePos = kit.feet(user).add(vec3(0, kit.H(user) + 13, 0)),
        open = easeOut(use.age / 10),
        cell = Math.max(2.4, kit.H(user) * 0.07);
      (kit.voxels(EYE_SHAPE, eyePos, cell, quat, palette[0], alpha, false, 1.2),
        kit.box(eyePos, [cell * 1.3, cell * 1.3 * open, cell * 2.4], [255, 236, 150], alpha, {
          q: quat,
        }),
        kit.arc(eyePos, quat, cell * 5.2 + Math.sin(frame * 0.3), 0, 6.283, 2.4, dark, alpha, false, 10, false));
      for (let i = 0; i < 5; i++) {
        const share = (use.age * 0.035 + i / 5) % 1,
          pos = head.clone().lerp(targetBody, share),
          ringAlpha = alpha * Math.min(1, 5 * share) * (share > 0.85 ? (1 - share) / 0.15 : 1);
        (kit.arc(pos, quat, 5 + 15 * share, 0, 6.283, 4.6, i % 2 ? palette[0] : dark, ringAlpha, false, 10, false),
          kit.arc(pos, quat, (5 + 15 * share) * 0.55, 0, 6.283, 2.4, palette[2], ringAlpha, false, 8, false));
      }
      const pulse = 0.9 + 0.1 * Math.sin(frame * 0.45);
      for (let i = 0; i < 3; i++) {
        const ringQuat = new THREE.Quaternion()
          .setFromAxisAngle(Y_AXIS, frame * 0.09 * (i === 1 ? -1 : 1) + i * 2.1)
          .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.5 + i * 0.6));
        kit.arc(
          targetBody,
          ringQuat,
          ringRadius * pulse * (1 + i * 0.07),
          0,
          6.283,
          3.6,
          [palette[0], dark, palette[1]][i],
          alpha,
          false,
          10,
          false,
        );
      }
      for (let i = 0; i < 6; i++) {
        const rise = (use.age * 0.9 + (i * targetHeight * 1.3) / 6) % (targetHeight * 1.3),
          angle = i * 1.05 + frame * 0.12;
        kit.box(
          vec3(
            targetBody.x + Math.cos(angle) * ringRadius * 1.25,
            Math.max(0, target.z || 0) + rise,
            targetBody.z + Math.sin(angle) * ringRadius * 1.25,
          ),
          3.2,
          i % 2 ? palette[1] : dark,
          alpha * (1 - rise / (targetHeight * 1.3)),
          {
            yaw: angle * 2,
            pitch: frame * 0.1,
          },
        );
      }
    },
    hit(use, kit, hit) {
      const palette = paletteFor(opts, use),
        target = hit.t,
        body = kit.body(target),
        dir = aim(kit, use.f, target),
        quat = show(dir),
        scale = sizeOf(kit, target),
        dark = palette[3],
        stronger = hit.n > 0 && (hit.d || 0) > 1.4 * (use.hits[0]?.d || 1e9),
        ground = kit.feet(target).setY(0.9),
        crown = kit.feet(target).add(vec3(0, kit.H(target) + 10, 0));
      (kit.pop(body, (stronger ? 13 : 8) * scale, palette[0], 11, false),
        kit.pop(body, (stronger ? 8 : 5) * scale, dark, 7, false),
        kit.burst(body, stronger ? 18 : 10, 3.4, [palette[0], palette[1], dark], 28, {
          size: 3.4 * scale,
          dir: dir,
          spread: 0.9,
        }));
      for (let i = 0; i < 2; i++)
        after(kit, i * 3, () =>
          kit.spawn(14, (progress) =>
            kit.arc(
              body,
              quat,
              (7 + 30 * easeOut(progress)) * scale,
              0,
              6.283,
              5 * (1 - progress) + 0.8,
              i ? dark : palette[0],
              1 - progress * progress * progress,
              false,
              12,
              false,
            ),
          ),
        );
      (kit.spawn(22, (progress, age) => {
        const radius = (target.radius || 12) * (1 + 0.5 * easeOut(progress)),
          fade = progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1;
        let prev = null;
        for (let i = 0; i <= 8; i++) {
          const angle = (i * 6.283) / 8 + age * 0.08,
            point = vec3(
              crown.x + Math.cos(angle) * radius,
              crown.y + (i % 2 ? 5 : -1) * scale + 6 * progress,
              crown.z + Math.sin(angle) * radius,
            );
          (prev && kit.bar(prev, point, 2.6 * fade + 0.4, i % 2 ? palette[1] : palette[0], 1), (prev = point));
        }
      }),
        kit.shock(ground, 6, (stronger ? 54 : 36) * scale, palette[0], 18, 4, false),
        stronger &&
          (after(kit, 4, () => kit.shock(ground, 8, 66 * scale, dark, 20, 4.6, false)),
          kit.spikes(kit.feet(target), 6, (target.radius || 12) * 1.5, kit.H(target) * 0.9, [palette[0], dark, palette[1]], 26, {
            ring: true,
            lean: 1.2,
            wide: 0.34,
          })));
    },
  });
/**
 * Rocks pushed up out of the ground around pos (on the ground) for life frames: six tilted slabs at seeded angles about radius out
 * (up to 0.85 of height tall) rise over 5 frames and sink over the last 30%, with four of the kit's leaning rock spikes among
 * them. colors are picked by turns; seed fixes the layout.
 */
function rockSpikes(kit, pos, radius, height, colors, seed, life = 46) {
  const ground = pos.clone();
  ((ground.y = 0),
    kit.spawn(life, (progress, age) => {
      const rise = easeOut(age / 5) * (progress > 0.7 ? 1 - ease((progress - 0.7) / 0.3) : 1);
      for (let i = 0; i < 6; i++) {
        const heightRand = kit.rnd(seed, i),
          sizeRand = kit.rnd(seed, i + 10),
          angle = i * 1.047 + heightRand,
          reach = radius * (0.95 + 0.5 * sizeRand),
          rockHeight = height * (0.4 + 0.45 * heightRand) * rise,
          width = 6 + 5 * sizeRand,
          tilt = vec3(Math.cos(angle) * 0.4, 1, Math.sin(angle) * 0.4).normalize();
        kit.box(
          vec3(ground.x + Math.cos(angle) * reach, rockHeight * 0.5 - 0.5, ground.z + Math.sin(angle) * reach),
          [width, rockHeight, width * 0.7],
          colors[i % 3],
          1,
          {
            dir: tilt,
            yaw: angle,
          },
        );
      }
    }),
    kit.spikes(ground, 4, radius * 0.9, height * 0.95, colors, life - 2, {
      lean: 0.5,
      wide: 0.3,
    }));
}
// Dig: while live, before any hit, while the user is above ground, eight rocks ring its feet and every other frame a few rock
// cubes fly up and away from the target, as if it digs in. While it is underground (user.underground), a dark mound sits at its
// spot with seven rocks hopping on it; every other frame it leaves rubble that settles and fades over 50 frames (the tunnel's
// track), and every third frame a few rocks pop up. Each hit: rockSpikes around the target, a big burst of rocks, dust, two shock
// rings 4 frames apart and a flash.
const DIG = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      const user = use.f,
        palette = paletteOf('ground'),
        rockColors = [palette[0], palette[3], palette[1]],
        frame = kit.frame;
      if (!use.live || use.hits.length) return;
      const feet = kit.feet(user);
      feet.y = 0;
      const userRadius = user.radius || 12;
      // (!!! is the same as a single !.)
      if (!!!user.underground) {
        frame % 2 === 0 &&
          kit.burst(feet.clone().setY(2), 3, 2.8, rockColors, 22, {
            size: 3.2,
            up: 1.2,
            dir: aim(kit, user, use.t).negate().setY(0.9).normalize(),
            spread: 0.6,
          });
        for (let i = 0; i < 8; i++) {
          const angle = i * 0.785;
          kit.box(
            vec3(feet.x + Math.cos(angle) * userRadius * 1.2, 1.5, feet.z + Math.sin(angle) * userRadius * 1.2),
            3.6 + 2 * kit.rnd(use.seed, i),
            rockColors[i % 3],
            1,
            {
              yaw: angle,
            },
          );
        }
        return;
      }
      kit.ball(feet.clone().setY(1), [userRadius * 1.2, 4.5, userRadius * 1.2], palette[3], 1, {
        yaw: frame * 0.1,
      });
      for (let i = 0; i < 7; i++) {
        const angle = i * 0.9 + frame * 0.05,
          reach = userRadius * 0.8 * kit.rnd(use.seed, i),
          hop = Math.abs(Math.sin(frame * 0.5 + i * 1.3)) * 3;
        kit.box(
          vec3(feet.x + Math.cos(angle) * reach, 3 + hop, feet.z + Math.sin(angle) * reach),
          5 + 4 * kit.rnd(use.seed, i + 9),
          rockColors[i % 3],
          1,
          {
            yaw: angle + i,
          },
        );
      }
      if (frame % 2 === 0) {
        const spot = feet.clone();
        kit.spawn(50, (progress, age, seed) => {
          for (let i = 0; i < 3; i++)
            kit.box(
              vec3(
                spot.x + kit.srnd(seed, i) * userRadius * 0.6,
                1.6 * (1 - progress * 0.5),
                spot.z + kit.srnd(seed, i + 3) * userRadius * 0.6,
              ),
              (4.4 + 2 * kit.rnd(seed, i + 6)) * (1 - progress * 0.4),
              rockColors[i],
              1 - progress * progress * progress,
              {
                yaw: kit.rnd(seed, i + 9) * 3,
              },
            );
        });
      }
      frame % 3 === 0 &&
        kit.burst(feet.clone().setY(3), 2, 2.4, rockColors, 20, {
          size: 2.6,
          up: 1.3,
        });
    },
    hit(use, kit, hit) {
      const target = hit.t,
        palette = paletteOf('ground'),
        rockColors = [palette[0], palette[3], palette[1]],
        feet = kit.feet(target).setY(0),
        targetRadius = target.radius || 12,
        targetHeight = kit.H(target);
      (rockSpikes(kit, feet, targetRadius, targetHeight, rockColors, use.seed + hit.n * 53),
        kit.burst(feet.clone().setY(4), 18, 4, rockColors, 36, {
          size: 3.8,
          up: 1.3,
          grav: 0.2,
        }),
        kit.puffs(feet.clone().setY(3), 7, 5, palette[1], 34, 14));
      for (let i = 0; i < 2; i++) after(kit, i * 4, () => kit.shock(feet.clone().setY(0.8), 6, 44, palette[1], 18, 4, false));
      kit.flash(kit.body(target), 13, palette[1], 8, 0.4);
    },
  },
  // X-Scissor (slash, bug: green blades with lime edges): before any hit, the slash builder's edge arc pulses in front of the
  // user. Each hit: two cuts at once, mirrored into an X, and an X of two green bars with pale cores, facing the viewer, opens
  // across the point of contact over the first quarter of 22 frames and thins away.
  X_SCISSOR = slash({
    type: 'bug',
    blade: [110, 160, 30],
    edge: [226, 255, 120],
    chips: [
      [110, 160, 30],
      [170, 204, 50],
      [226, 255, 120],
    ],
    size: 1.2,
    cuts: [
      [0.8, 0, 0],
      [Math.PI - 0.8, 0, 0],
    ],
    extra(use, kit, hit, contact, dir, palette, scale, quat) {
      const armLength = kit.H(hit.t) * 0.9,
        crossQuat = show(dir),
        centre = contact.clone().addScaledVector(dir, -4);
      kit.spawn(22, (progress) => {
        const width = 4.6 * (1 - progress * progress),
          grow = easeOut(progress * 4);
        for (const sign of [-1, 1]) {
          const armDir = vec3(0.72, 0.72 * sign, 0).applyQuaternion(crossQuat),
            from = centre.clone().addScaledVector(armDir, -armLength * grow),
            to = centre.clone().addScaledVector(armDir, armLength * grow);
          (kit.bar(from, to, width, [110, 160, 30], 1, false), kit.bar(from, to, width * 0.4, [240, 255, 170], 1, false, width * 1.2));
        }
      });
    },
  }),
  IRON_COLORS = [
    [150, 162, 186],
    [200, 212, 232],
    [226, 238, 255],
    [84, 94, 120],
  ],
  SPARK_GOLD = [255, 220, 110],
  // Iron Tail (slash, steel: a dark blade with a pale edge): before any hit, the edge arc pulses in front of the user. Each hit:
  // one big near-vertical cut lasting 12 frames, never mirrored; five steel spikes burst up in a row across the ground in front
  // of the target (the middle one tallest) and sink over 26 frames; 3 frames in, a spray of gold sparks, a shock ring, dust and
  // a burst of earth and steel cubes. The move's own 2D glows (isGlowParticle) and lights are hidden.
  IRON_TAIL = slash({
    colors: IRON_COLORS,
    blade: IRON_COLORS[3],
    edge: IRON_COLORS[2],
    chips: [IRON_COLORS[0], IRON_COLORS[3], SPARK_GOLD],
    size: 1.7,
    cuts: [[Math.PI / 2 + 0.2, 0, 0]],
    noflip: true,
    life: 12,
    noLights: true,
    hideP: (visual) => isGlowParticle(visual),
    extra(use, kit, hit, contact, dir, palette, scale) {
      const target = hit.t,
        feet = kit.feet(target).setY(0.8),
        earth = paletteOf('ground'),
        side = perp(dir);
      (kit.spawn(26, (progress) => {
        const rise = easeOut(progress * 5) * (progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1);
        for (let i = -2; i <= 2; i++)
          kit.spike(
            vec3(
              feet.x + side.x * i * 9 * scale - dir.x * (target.radius || 12) * 0.9,
              0,
              feet.z + side.z * i * 9 * scale - dir.z * (target.radius || 12) * 0.9,
            ),
            (16 - 4 * Math.abs(i)) * scale * rise,
            6.5 * scale,
            i % 2 ? IRON_COLORS[0] : IRON_COLORS[3],
            1,
            {
              dir: vec3(side.x * i * 0.16, 1, side.z * i * 0.16).normalize(),
              yaw: 0.78,
            },
          );
      }),
        after(kit, 3, () => {
          (kit.burst(contact, 9, 3.6, [SPARK_GOLD, [255, 244, 190], IRON_COLORS[1]], 18, {
            size: 2,
            add: true,
            up: 0.8,
          }),
            kit.shock(feet, 6, 40 * scale, IRON_COLORS[1], 16, 3.5, false),
            kit.puffs(feet.clone().setY(3), 5, 4.5, earth[1], 30, 14),
            kit.burst(feet.clone().setY(3), 8, 3, [earth[0], earth[3], IRON_COLORS[3]], 28, {
              size: 3,
              up: 1,
            }));
        }));
    },
  }),
  LEAF_COLORS = [
    [70, 176, 50],
    [140, 226, 90],
    [220, 255, 150],
    [30, 110, 36],
  ],
  // Leaf Blade (slash, leaf green): while live, before any hit, a green blade with a pale additive core grows out of the user's
  // front over 10 frames, pointing up and toward the target. Each hit: one cut and five pixel leaves scattering from the point
  // of contact over 22 frames, turning as they fall.
  LEAF_BLADE = slash({
    colors: LEAF_COLORS,
    blade: LEAF_COLORS[0],
    edge: LEAF_COLORS[2],
    chips: [LEAF_COLORS[0], LEAF_COLORS[3], LEAF_COLORS[1]],
    size: 1.15,
    cuts: [[0.6, 0, 0]],
    wind(use, kit, palette) {
      const user = use.f,
        dir = aim(kit, user, use.t),
        front = kit.front(user, 1.2),
        bladeDir = vec3(dir.x * 0.5, 0.86, dir.z * 0.5).normalize(),
        length = kit.H(user) * 0.7 * Math.min(1, use.age / 10);
      (kit.spike(front, length, 5, palette[0], 1, {
        dir: bladeDir,
      }),
        kit.spike(front, length * 0.8, 2.6, palette[2], 0.8, {
          dir: bladeDir,
          add: true,
        }),
        kit.glow(front.clone().addScaledVector(bladeDir, length * 0.5), 9, palette[1], 0.35));
    },
    extra(use, kit, hit, contact, dir, palette, scale, quat) {
      const leafQuat = show(dir);
      kit.spawn(22, (progress, age, seed) => {
        for (let i = 0; i < 5; i++) {
          const angle = kit.rnd(seed, i) * 6.283,
            reach = 6 + 26 * easeOut(progress) * (0.5 + kit.rnd(seed, i + 5));
          kit.voxels(
            'leaf',
            contact
              .clone()
              .add(
                vec3(Math.cos(angle) * reach, 4 + Math.sin(angle * 1.7) * reach * 0.5 - 8 * progress * progress, Math.sin(angle) * reach),
              ),
            1.3,
            roll(leafQuat, angle + age * 0.2),
            i % 2 ? palette[0] : palette[1],
            1 - progress * progress,
            false,
            1,
          );
        }
      });
    },
  }),
  SUCKER_COLORS = [
    [58, 38, 82],
    [124, 84, 168],
    [214, 130, 255],
    [20, 10, 34],
  ],
  // A pixel "!" and its gold, and a pixel "X".
  EXCLAIM_SHAPE = ['###', '###', '###', '###', '...', '###'],
  EXCLAIM_GOLD = [255, 214, 60],
  CROSS_SHAPE = ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
  // Sucker Punch (punch with big dark fists and a quiet impact; no pumping fists): while live, six dark cubes rise and fade
  // around the user and one fist waits in front of it, twitching. Each hit: the punch's fist, a dark ring spreading at the
  // target's feet and a gold "!" outlined in dark popping up over its head for 26 frames. A miss (at most once per 20 frames)
  // sends a fist whiffing past the target's side over 13 frames. If the move ends with neither a hit nor a miss, the waiting
  // fist drops and fades with a puff of cubes and smoke, and a light "X" outlined in dark pops up over the user's head for 28
  // frames. The move's own 2D glows and lights are hidden.
  SUCKER_PUNCH = {
    ...punch({
      colors: SUCKER_COLORS,
      px: 4.6,
      pump: false,
      quiet: true,
      stay: 20,
      wind(use, kit, palette) {
        const user = use.f,
          body = kit.body(user),
          frame = kit.frame,
          radius = (user.radius || 12) * 1.3;
        for (let i = 0; i < 6; i++) {
          const rise = (frame * 0.05 + i / 6) % 1,
            angle = i * 1.9;
          kit.box(
            vec3(body.x + Math.cos(angle) * radius, 2 + rise * kit.H(user), body.z + Math.sin(angle) * radius),
            4.6 * (1 - rise * 0.6),
            i % 2 ? palette[3] : palette[0],
            1 - rise,
            {
              yaw: angle + frame * 0.1,
            },
          );
        }
        const dir = aim(kit, user, use.t),
          front = kit.front(user, 1.3);
        drawFist(
          kit,
          front.clone().addScaledVector(dir, 2 * Math.sin(frame * 0.6)),
          2.2 * Math.max(0.8, Math.min(1.4, kit.H(user) / 40)),
          facing(dir),
          dir,
          palette,
          Math.min(1, use.age / 4),
        );
      },
      extra(use, kit, hit, contact, dir, palette, scale) {
        const target = hit.t,
          feet = kit.feet(target).setY(0.9),
          radius = (target.radius || 12) * 2,
          crown = kit.feet(target).add(vec3(0, kit.H(target) + 12, 0)),
          quat = show(dir);
        (kit.spawn(18, (progress) =>
          kit.ring(feet, radius * (0.6 + 0.6 * progress), radius * 0.45 * (1 - progress) + 1, palette[3], 0.8 * (1 - progress), false),
        ),
          kit.spawn(26, (progress) => {
            const grow = easeOut(progress * 5),
              alpha = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1;
            (kit.voxels(EXCLAIM_SHAPE, crown.clone().add(vec3(0, 10 * grow, 0)), 3 * scale * grow, quat, EXCLAIM_GOLD, alpha, false, 1.4),
              kit.voxels(EXCLAIM_SHAPE, crown.clone().add(vec3(0, 10 * grow, 0)), 3.6 * scale * grow, quat, palette[3], alpha, false, 0.7));
          }));
      },
    }),
    hideParticles: isGlowParticle,
    hideLights: () => true,
    miss(use, kit, hit) {
      const target = hit?.t || use.t,
        user = use.f,
        palette = SUCKER_COLORS,
        data = use.data;
      if (kit.frame - (data.missAt ?? -99) < 20) return;
      data.missAt = kit.frame;
      const dir = aim(kit, user, target),
        side = perp(dir),
        beside = kit.body(target).addScaledVector(side, (target.radius || 12) * 1.6 + 6),
        from = beside.clone().addScaledVector(dir, -36),
        to = beside.clone().addScaledVector(dir, 30),
        quat = facing(dir),
        cell = 4.6 * sizeOf(kit, target);
      kit.spawn(13, (progress) => {
        const pos = from.clone().lerp(to, easeOut(progress));
        (drawFist(kit, pos, cell, quat, dir, palette, 1 - progress * progress), kit.bar(from, pos, cell, palette[1], 0.5 * (1 - progress)));
      });
    },
    end(use, kit) {
      if (use.hits.length || use.missed) return;
      const user = use.f,
        palette = SUCKER_COLORS,
        dir = aim(kit, user, use.t),
        front = kit.front(user, 1.3),
        quat = facing(dir),
        fistCell = 2.2 * Math.max(0.8, Math.min(1.4, kit.H(user) / 40));
      (kit.spawn(10, (progress) =>
        drawFist(
          kit,
          front.clone().add(vec3(0, -6 * progress * progress, 0)),
          fistCell * (1 - progress * 0.5),
          quat,
          dir,
          palette,
          1 - progress,
        ),
      ),
        kit.burst(front, 10, 2.4, [palette[0], palette[3], palette[1]], 26, {
          size: 3.4,
          up: 0.3,
          grav: 0.2,
        }),
        kit.puffs(front, 5, 5, palette[0], 32, 8, 0.4));
      const crown = kit.feet(user).add(vec3(0, kit.H(user) + 12, 0)),
        markQuat = show(dir),
        markCell = Math.max(2.2, kit.H(user) * 0.07);
      kit.spawn(28, (progress) => {
        const grow = easeOut(progress * 5),
          alpha = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1;
        (kit.voxels(CROSS_SHAPE, crown.clone().add(vec3(0, 5 * grow, 0)), markCell * grow, markQuat, palette[1], alpha, false, 1.4),
          kit.voxels(
            CROSS_SHAPE,
            crown.clone().add(vec3(0, 5 * grow, 0)),
            markCell * 1.25 * grow,
            markQuat,
            palette[3],
            alpha,
            false,
            0.7,
          ));
      });
    },
  },
  SHADOW_COLORS = [
    [70, 44, 120],
    [130, 90, 210],
    [200, 150, 255],
    [22, 12, 44],
  ],
  // Shadow Sneak: while live, before any hit, a dark pool lies at the user's feet with a ring pulsing out and five dark cubes
  // rising off it. Each hit: a dark pool spreads under the target for 40 frames and seven shadow spikes with additive violet
  // tips lean in over it from all round, rising over 5 frames and sinking over the last 40%; a dark slash sweeps up across the
  // side of the target that faces the user, and 2 frames later a burst, a flash and a shock ring.
  SHADOW_SNEAK = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const user = use.f,
        feet = kit.feet(user).setY(0.9),
        radius = (user.radius || 12) * 1.5,
        cycle = (use.age * 0.05) % 1,
        palette = SHADOW_COLORS,
        frame = kit.frame;
      (kit.ball(feet, [radius, 1.2, radius], palette[3], 0.85, {
        yaw: frame * 0.05,
      }),
        kit.ring(feet, radius * (1 + 0.5 * cycle), 2.4, palette[1], 0.7 * (1 - cycle)));
      for (let i = 0; i < 5; i++) {
        const rise = (frame * 0.04 + i / 5) % 1,
          angle = i * 1.9 + frame * 0.03;
        kit.box(
          vec3(feet.x + Math.cos(angle) * radius * 0.7, 1 + rise * 20, feet.z + Math.sin(angle) * radius * 0.7),
          3.4 * (1 - rise),
          i % 2 ? palette[3] : palette[0],
          0.9 * (1 - rise),
          {
            yaw: angle,
          },
        );
      }
    },
    hit(use, kit, hit) {
      const target = hit.t,
        palette = SHADOW_COLORS,
        feet = kit.feet(target),
        targetRadius = target.radius || 12,
        targetHeight = kit.H(target),
        dir = aim(kit, use.f, target),
        quat = facing(dir),
        contact = near(kit, use.f, target, dir),
        seed = use.seed + hit.n * 41;
      ((feet.y = 0.9),
        kit.spawn(40, (progress, age) => {
          const spread = easeOut(progress * 4),
            alpha = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1,
            rise = easeOut(age / 5) * (progress > 0.6 ? 1 - ease((progress - 0.6) / 0.4) : 1);
          kit.ball(feet, [targetRadius * 1.9 * spread, 1.2, targetRadius * 1.9 * spread], palette[3], 0.85 * alpha);
          for (let i = 0; i < 7; i++) {
            const angle = i * 0.9 + kit.rnd(seed, i) * 0.4,
              reach = targetRadius * 1.3,
              tilt = vec3(-Math.cos(angle) * 0.45, 1, -Math.sin(angle) * 0.45).normalize(),
              height = targetHeight * (0.7 + 0.5 * kit.rnd(seed, i + 9)) * rise,
              base = vec3(feet.x + Math.cos(angle) * reach, 0, feet.z + Math.sin(angle) * reach);
            (kit.spike(base, height, height * 0.3, i % 2 ? palette[3] : palette[0], 1, {
              dir: tilt,
              yaw: angle,
            }),
              kit.spike(base.clone().addScaledVector(tilt, height * 0.62), height * 0.4, height * 0.12, palette[2], 0.8, {
                dir: tilt,
                add: true,
              }));
          }
        }),
        sweepSlash(kit, contact, roll(quat, Math.PI / 2 - 0.3), targetHeight * 0.75, palette[3], palette[2], 10),
        after(kit, 2, () => {
          (kit.burst(contact, 9, 3, [palette[3], palette[0], palette[1]], 26, {
            size: 3,
            up: 1,
          }),
            kit.flash(contact, 13, palette[1], 8, 0.4),
            kit.shock(feet, 4, 30, palette[1], 16, 3));
        }));
    },
  },
  // Fiery Dance: while live, and fading over 20 frames after the end, three spiral strands of fire cubes (dark low, main in the
  // middle, light and additive at the top) swirl up and inward around the target's feet (kept in data.c), up to 1.5 times its
  // height (growing over 16 frames), over a light ring and eight flickering additive flame spikes; while live, every other
  // frame a flame cube rises off the user. Each hit: two fire pillars on the target, a ring of additive fire spikes, a burst and
  // a shock ring.
  FIERY_DANCE = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      const frame = kit.frame,
        data = use.data,
        fadeOut = use.live ? 0 : (frame - use.ended) / 20;
      if (fadeOut >= 1) return;
      const palette = paletteOf('fire'),
        target = use.t,
        centre = (data.c = (use.live ? kit.feet(target) : data.c) || kit.feet(target)),
        alpha = Math.min(1, use.age / 12) * (1 - fadeOut),
        radius = (target.radius || 12) * 1.5 + 8,
        height = kit.H(target) * 1.5 * easeOut(use.age / 16);
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 13; j++) {
          const share = j / 13,
            angle = frame * 0.17 + i * 2.094 + share * 4.2,
            reach = radius * (1 - 0.35 * share),
            size = (6 - 3.2 * share) * (0.8 + 0.2 * Math.sin(frame * 0.4 + j)),
            color = share < 0.3 ? palette[3] : share < 0.65 ? palette[0] : palette[1];
          kit.box(vec3(centre.x + Math.cos(angle) * reach, 1.5 + share * height, centre.z + Math.sin(angle) * reach), size, color, alpha, {
            yaw: angle,
            pitch: frame * 0.1 + j,
            add: share >= 0.65,
          });
        }
      kit.ring(vec3(centre.x, 0.8, centre.z), radius, 3, palette[1], 0.8 * alpha);
      for (let i = 0; i < 8; i++) {
        const angle = i * 0.785 - frame * 0.05,
          spikeHeight = 7 + 6 * kit.rnd(Math.floor(frame / 3), i);
        kit.spike(
          vec3(centre.x + Math.cos(angle) * radius, 0, centre.z + Math.sin(angle) * radius),
          spikeHeight,
          4,
          i % 2 ? palette[0] : palette[1],
          0.85 * alpha,
          {
            add: true,
          },
        );
      }
      if (use.live && frame % 2 === 0) {
        const body = kit.body(use.f),
          color = frame % 4 ? palette[0] : palette[1];
        kit.spawn(14, (progress) =>
          kit.box(body.clone().add(vec3(0, 8 * progress, 0)), 3.6 * (1 - progress), color, 0.9 * (1 - progress), {
            add: true,
            yaw: progress * 3,
          }),
        );
      }
    },
    hit(use, kit, hit) {
      const palette = paletteOf('fire'),
        target = hit.t,
        body = kit.body(target),
        feet = kit.feet(target),
        targetHeight = kit.H(target),
        targetRadius = target.radius || 12;
      (kit.pillar(feet, 12, targetHeight * 1.9, palette[0], 18),
        kit.pillar(feet, 6.5, targetHeight * 1.9, palette[1], 14),
        kit.spikes(feet, 6, targetRadius * 1.2, targetHeight * 1.1, [palette[0], palette[1], palette[2]], 22, {
          add: true,
          lean: 0.5,
          wide: 0.3,
        }),
        kit.burst(body, 10, 3, [palette[0], palette[1], palette[3]], 26, {
          size: 3.2,
          up: 1,
          grav: 0.05,
        }),
        kit.shock(feet.clone().setY(0.8), 6, 40, palette[1], 16, 3.5));
    },
  },
  MYSTICAL_COLORS = [
    [255, 120, 50],
    [255, 80, 200],
    [255, 230, 160],
    [140, 40, 170],
  ],
  // Mystical Fire: while live, before any hit, a pink ring with six flickering additive flame spikes surrounds the target's
  // feet, and an additive pink spark turns over the user's head in a purple glow. Each hit: for 32 frames, a column of 26
  // flame cubes (pink and additive, orange, purple) spirals up the target to twice its height (rising over the first 40%),
  // narrowing as they climb, with six tall flame spikes flickering around it and a pink glow, all fading over the last 40%; a
  // shock ring and a burst.
  MYSTICAL_FIRE = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const palette = MYSTICAL_COLORS,
        target = use.t,
        feet = kit.feet(target),
        radius = (target.radius || 12) * 1.5 + 4,
        frame = kit.frame,
        grow = Math.min(1, use.age / 10);
      kit.ring(vec3(feet.x, 0.8, feet.z), radius, 2.6, palette[1], 0.8 * grow);
      for (let i = 0; i < 6; i++) {
        const angle = i * 1.047 + frame * 0.08,
          height = 8 + 5 * kit.rnd(Math.floor(frame / 3), i);
        kit.spike(
          vec3(feet.x + Math.cos(angle) * radius, 0, feet.z + Math.sin(angle) * radius),
          height * grow,
          4.4,
          i % 2 ? palette[0] : palette[1],
          0.9,
          {
            add: true,
          },
        );
      }
      const spark = kit.head(use.f).add(vec3(0, 8, 0));
      (kit.box(spark, 3.4, palette[1], 0.9, {
        add: true,
        yaw: frame * 0.3,
        pitch: 0.6,
      }),
        kit.glow(spark, 9, palette[3], 0.5));
    },
    hit(use, kit, hit) {
      const palette = MYSTICAL_COLORS,
        target = hit.t,
        feet = kit.feet(target),
        targetHeight = kit.H(target),
        targetRadius = target.radius || 12,
        body = kit.body(target);
      ((feet.y = 0),
        kit.spawn(32, (progress, age, seed) => {
          const fade = progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1,
            columnHeight = targetHeight * 2 * easeOut(progress * 2.5);
          for (let i = 0; i < 26; i++) {
            const rand = kit.rnd(seed, i),
              rise = (rand * columnHeight + age * (2.2 + 2 * kit.rnd(seed, i + 30))) % Math.max(1, columnHeight),
              share = rise / Math.max(1, columnHeight),
              angle = i * 2.4 + age * 0.25 + share * 3,
              reach = targetRadius * (0.9 - 0.5 * share) * (0.4 + 0.6 * kit.rnd(seed, i + 60));
            kit.box(
              vec3(feet.x + Math.cos(angle) * reach, 1 + rise, feet.z + Math.sin(angle) * reach),
              (6.5 - 3.6 * share) * (0.7 + 0.5 * rand),
              i % 3 === 0 ? palette[1] : i % 3 === 1 ? palette[0] : palette[3],
              fade * (1 - share * 0.5),
              {
                yaw: angle,
                pitch: age * 0.2 + i,
                add: i % 3 === 0,
              },
            );
          }
          for (let i = 0; i < 6; i++) {
            const angle = i * 1.047 + age * 0.12;
            kit.spike(
              vec3(feet.x + Math.cos(angle) * targetRadius * 1.3, 0, feet.z + Math.sin(angle) * targetRadius * 1.3),
              targetHeight * (0.7 + 0.4 * kit.rnd(seed + Math.floor(age / 3), i)) * fade,
              5,
              i % 2 ? palette[1] : palette[0],
              0.85 * fade,
              {
                add: true,
              },
            );
          }
          kit.glow(vec3(feet.x, targetHeight * 0.7, feet.z), targetRadius * 2.2, palette[1], 0.25 * fade);
        }),
        kit.shock(feet.clone().setY(0.8), 6, 44, palette[1], 18, 4),
        kit.burst(body, 10, 3, [palette[0], palette[1], palette[3]], 28, {
          size: 3,
          up: 1.1,
          grav: 0.05,
        }));
    },
  },
  // The three greys of Thunder's storm cloud and the dark of the scorch ring it leaves on the ground.
  CLOUD_COLORS = [
    [66, 70, 92],
    [98, 104, 130],
    [44, 46, 64],
  ],
  SCORCH = [40, 34, 30],
  // The middle of Thunder's cloud: 62 units over the fighter's head.
  cloudPoint = (kit, fighter) => kit.feet(fighter).add(vec3(0, kit.H(fighter) + 62, 0));
/**
 * A lightning strike from from to to for life frames: three solid jagged bolts on one seed (a dark one moved a little sideways and
 * down, the main one, and a thin hot one moved the other way sideways at the same height), baseWidth × scale wide, flickering;
 * the shape changes every 5 frames and it thins away over the last 40%. jitter is how far the bolts zigzag.
 */
function lightningStrike(kit, from, to, scale, palette, seed, life = 20, baseWidth = 9, jitter = 18) {
  const offset = vec3(0.3 * baseWidth * scale, -1.4, 0.2 * baseWidth * scale);
  kit.spawn(life, (progress, age) => {
    const boltSeed = seed + Math.floor(age / 5) * 17,
      width = baseWidth * scale * (progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1) * (0.85 + 0.15 * Math.sin(age * 1.7));
    width < 0.4 ||
      (kit.bolt(from.clone().add(offset), to.clone().add(offset), width, palette[3], 1, boltSeed, jitter, 5, false),
      kit.bolt(from, to, width, palette[0], 1, boltSeed, jitter, 5, false),
      kit.bolt(
        from.clone().sub(offset).setY(from.y),
        to.clone().sub(offset).setY(to.y),
        width * 0.42,
        palette[2],
        1,
        boltSeed,
        jitter,
        5,
        false,
      ));
  });
}
// Thunder: while live, and fading over 18 frames after the end, a storm cloud of 14 grey boxes swells over 16 frames above the
// target's head (its middle kept in data.top). The lower lips of some puffs light up yellow, and a small bolt runs under the
// cloud, on random 3-frame spells and for 14 frames after each strike. While live, before any hit or miss, a yellow ball with a
// small bolt crackling up sits over the user's head and a ring closes in at the target's feet. Each hit: lightning strikes from
// the cloud (moved over the target) to its feet for 24 frames, pops and a burst on its body, three shock rings 4 frames apart,
// a scorch ring fading over 50 frames, three thinner strikes into the ground around it from frame 2, 4 frames apart, each with a
// small shock ring and burst, and small bolts crackling over the ground for 24 frames. A miss strikes the ground beside the
// target, with two shock rings, a burst and a scorch ring. The move's own 2D glows (the same test as isGlowParticle) and lights
// are hidden.
const THUNDER = {
  hideParticles: (visual) => visual.shape === 'glow' || (!!visual.glow && visual.add !== false),
  hideLights: () => true,
  frame(use, kit) {
    const frame = kit.frame,
      data = use.data,
      target = use.t,
      palette = paletteOf('electric'),
      fadeOut = use.live ? 0 : (frame - use.ended) / 18;
    if (fadeOut >= 1) return;
    const cloud = (data.top = (use.live ? cloudPoint(kit, target) : data.top) || cloudPoint(kit, target)),
      alpha = Math.min(1, use.age / 10) * (1 - fadeOut),
      spread = easeOut(use.age / 16),
      lit = kit.rnd(Math.floor(frame / 3), 1) > 0.55 || frame - (data.struck ?? -99) < 14;
    for (let i = 0; i < 14; i++) {
      const angleRand = kit.rnd(use.seed, i),
        reachRand = kit.rnd(use.seed, i + 20),
        angle = i * 0.449 + angleRand,
        reach = (8 + 36 * reachRand) * spread,
        size = (19 + 14 * angleRand) * spread,
        puffY = cloud.y + kit.srnd(use.seed, i + 40) * 6 + Math.sin(frame * 0.05 + i) * 1.5;
      (kit.box(
        vec3(cloud.x + Math.cos(angle) * reach * 1.35, puffY, cloud.z + Math.sin(angle) * reach),
        [size * 1.3, size * 0.7, size],
        CLOUD_COLORS[i % 3],
        alpha,
        {
          yaw: kit.srnd(use.seed, i + 60) * 0.3,
        },
      ),
        i % 3 === 0 &&
          kit.box(
            vec3(cloud.x + Math.cos(angle) * reach * 1.35, puffY - size * 0.36, cloud.z + Math.sin(angle) * reach),
            [size * 1.1, 2.2, size * 0.8],
            lit ? palette[0] : CLOUD_COLORS[2],
            alpha,
            {
              yaw: kit.srnd(use.seed, i + 60) * 0.3,
            },
          ));
    }
    if (
      (lit &&
        kit.bolt(
          cloud.clone().add(vec3(-26, -9, 0)),
          cloud.clone().add(vec3(26, -11, 6)),
          2.4,
          palette[1],
          alpha,
          Math.floor(frame / 3),
          7,
          5,
          false,
        ),
      use.live && !use.hits.length && !use.missed)
    ) {
      const spark = kit.head(use.f).add(vec3(0, 8, 0));
      (kit.ball(spark, 3 + Math.sin(frame * 0.5), palette[0], 1, {
        yaw: frame * 0.3,
      }),
        kit.bolt(
          spark,
          spark.clone().add(vec3(kit.srnd(frame, 1) * 6, 26, kit.srnd(frame, 2) * 6)),
          2,
          palette[1],
          1,
          Math.floor(frame / 2) * 3,
          5,
          4,
          false,
        ));
      const feet = kit.feet(target).setY(0.9),
        cycle = (use.age * 0.045) % 1;
      kit.ring(feet, (target.radius || 12) * (2.4 - 1.4 * cycle), 3, palette[0], 0.9 * cycle, false);
    }
  },
  hit(use, kit, hit) {
    const target = hit.t,
      palette = paletteOf('electric'),
      feet = kit.feet(target),
      body = kit.body(target),
      scale = sizeOf(kit, target),
      seed = use.seed + hit.n * 53,
      top = (use.data.top || cloudPoint(kit, target)).clone(),
      ground = feet.clone().setY(0.9);
    ((top.x = feet.x + kit.srnd(seed, 1) * 10),
      (top.z = feet.z + kit.srnd(seed, 2) * 8),
      (top.y -= 6),
      (use.data.struck = kit.frame),
      lightningStrike(kit, top, feet, scale, palette, seed, 24, 12, 20),
      kit.pop(body, 9 * scale, palette[0], 10, false),
      kit.pop(body, 5.5 * scale, palette[1], 7, false),
      kit.burst(body, 16, 3.6, [palette[0], palette[1], palette[3]], 28, {
        size: 3.6 * scale,
        up: 0.9,
      }));
    for (let i = 0; i < 3; i++)
      after(kit, i * 4, () => kit.shock(ground, 8, (44 + 12 * i) * scale, i % 2 ? palette[3] : palette[0], 18, 5, false));
    kit.spawn(50, (progress) =>
      kit.ring(ground, (target.radius || 12) * 1.5, (target.radius || 12) * 1.4, SCORCH, 0.6 * (1 - progress * progress), false),
    );
    for (let i = 0; i < 3; i++)
      after(kit, 2 + i * 4, () => {
        const angle = kit.rnd(seed, i + 30) * 2.1 + i * 2.094,
          reach = (34 + 16 * kit.rnd(seed, i + 40)) * scale,
          strikePoint = vec3(feet.x + Math.cos(angle) * reach, 0.5, feet.z + Math.sin(angle) * reach);
        (lightningStrike(kit, top, strikePoint, scale, palette, seed + i * 31, 14, 6, 14),
          kit.shock(strikePoint.clone().setY(0.9), 3, 18 * scale, palette[0], 12, 3.4, false),
          kit.burst(strikePoint.clone().setY(2), 6, 2.8, [palette[0], palette[1], palette[3]], 20, {
            size: 3,
            up: 1,
          }));
      });
    kit.spawn(24, (progress, age) => {
      if (!(age % 2))
        for (let i = 0; i < 5; i++) {
          const angle = kit.rnd(seed + age, i) * 6.283,
            reach = (30 + 26 * kit.rnd(seed + age, i + 9)) * scale;
          kit.bolt(
            ground,
            ground.clone().add(vec3(Math.cos(angle) * reach, 2 + kit.rnd(seed + age, i + 4) * 8, Math.sin(angle) * reach)),
            2.2 * (1 - progress),
            i % 2 ? palette[0] : palette[1],
            1,
            seed + age * 3 + i,
            6,
            5,
            false,
          );
        }
    });
  },
  miss(use, kit, hit) {
    const target = hit?.t || use.t,
      palette = paletteOf('electric'),
      feet = kit.feet(target),
      scale = sizeOf(kit, target),
      seed = use.seed + 977,
      angle = kit.rnd(seed, 1) * 6.283,
      reach = (target.radius || 12) * 1.6 + 22,
      strikePoint = vec3(feet.x + Math.cos(angle) * reach, 0.5, feet.z + Math.sin(angle) * reach),
      top = (use.data.top || cloudPoint(kit, target)).clone();
    ((top.y -= 6), (use.data.struck = kit.frame), lightningStrike(kit, top, strikePoint, scale, palette, seed, 20, 11, 20));
    for (let i = 0; i < 2; i++)
      after(kit, i * 4, () =>
        kit.shock(strikePoint.clone().setY(0.9), 6, (30 + 10 * i) * scale, i ? palette[3] : palette[0], 16, 4, false),
      );
    (kit.burst(strikePoint.clone().setY(2), 10, 3, [palette[0], palette[1], palette[3]], 24, {
      size: 3,
      up: 1,
    }),
      kit.spawn(40, (progress) =>
        kit.ring(strikePoint.clone().setY(0.9), 9 * scale, 8 * scale, SCORCH, 0.6 * (1 - progress * progress), false),
      ));
  },
};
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
/**
 * Giga Drain's beam from from (the user's end) to to (skipped under 2 units long): two strands of cubes (dark and main) twisting
 * round its axis, light orbs with hot additive cores flowing along it from to back to from, and glows at both ends.
 */
function drawDrainBeam(kit, from, to, frame, palette, alpha = 1) {
  const dir = to.clone().sub(from),
    length = dir.length();
  if (length < 2) return;
  dir.multiplyScalar(1 / length);
  const side = vec3().crossVectors(dir, Y_AXIS);
  (side.lengthSq() < 0.01 && side.set(1, 0, 0), side.normalize());
  const up = vec3().crossVectors(dir, side),
    // The point along units down the beam, radius out from its axis at angle (radians) around it.
    around = (along, angle, radius) =>
      from
        .clone()
        .addScaledVector(dir, along)
        .addScaledVector(side, Math.cos(angle) * radius)
        .addScaledVector(up, Math.sin(angle) * radius);
  for (let along = 2; along < length; along += 4.6) {
    const angle = along * 0.22 - frame * 0.2;
    (kit.box(around(along, angle, 3.4), 2.8, palette[3], alpha, {
      yaw: angle,
    }),
      kit.box(around(along, angle + Math.PI, 3.4), 2.8, palette[0], alpha, {
        yaw: -angle,
      }));
  }
  for (let i = 0, count = Math.max(2, Math.ceil(length / 17)); i < count; i++) {
    const along = length - (((i * length) / count + frame * 3.2) % length),
      pulse = 1 + 0.2 * Math.sin(frame * 0.5 + i),
      pos = around(along, 0, 0);
    (kit.ball(pos, 4 * pulse, palette[1], alpha, {
      yaw: frame * 0.2 + i,
    }),
      kit.ball(pos, 2.4 * pulse, palette[2], 0.8 * alpha, {
        add: true,
      }),
      kit.glow(pos, 8, palette[0], 0.35 * alpha));
  }
  (kit.glow(to, 11, palette[0], 0.45 * alpha), kit.glow(from, 9, palette[1], 0.4 * alpha));
}
// Giga Drain (track is on, so segment can read the move's own 2D beam or projectiles): until the beam is first seen, while
// live, a green glow grows at the user's head with five cubes spiralling in. Then each frame drawDrainBeam runs along segment's
// span, life flowing back to the user, and data.seen notes the frame. A hit with no beam drawn in the last 8 frames gets a
// stand-in beam from the user's head to the target's body that fades over 14 frames. Every hit: a burst and a flash on the
// target; on even hits two green plus signs rise up the user over 24 frames.
const GIGA_DRAIN = {
    track: true,
    frame(use, kit) {
      const palette = paletteOf('grass'),
        span = segment(use, kit),
        frame = kit.frame,
        data = use.data;
      if (!span) {
        if (use.live && !data.fired) {
          const head = kit.head(use.f),
            charge = Math.min(1, use.age / 20);
          kit.glow(head, 6 + 8 * charge, palette[1], 0.5);
          for (let i = 0; i < 5; i++) {
            const angle = i * 1.3 + frame * 0.25,
              radius = 14 - 10 * ((frame * 0.06 + i * 0.2) % 1);
            kit.box(
              head.clone().add(vec3(Math.cos(angle) * radius, Math.sin(angle * 1.3) * radius * 0.6, Math.sin(angle) * radius)),
              2,
              palette[i % 2 ? 0 : 1],
              0.95,
              {
                yaw: angle,
              },
            );
          }
        }
        return;
      }
      ((data.fired = true), (data.seen = frame), drawDrainBeam(kit, span.p0, span.p1, frame, palette, 1));
    },
    hit(use, kit, hit) {
      const palette = paletteOf('grass'),
        data = use.data,
        user = use.f,
        target = hit.t,
        body = kit.body(target);
      (kit.frame - (data.seen ?? -99) < 8 ||
        ((data.fired = true),
        kit.spawn(14, (progress) => drawDrainBeam(kit, kit.head(user), kit.body(target), kit.frame, palette, 1 - progress * progress))),
        kit.burst(body, 6, 2.6, [palette[0], palette[1], palette[3]], 20, {
          size: 2.6,
        }),
        kit.flash(body, 12, palette[0], 8, 0.4),
        hit.n % 2 === 0 &&
          kit.spawn(24, (progress) => {
            const userBody = kit.body(user),
              height = kit.H(user);
            for (let i = -1; i <= 1; i += 2)
              kit.voxels(
                'plus',
                vec3(userBody.x + i * 9, userBody.y + height * 0.3 + height * 0.6 * easeOut(progress), userBody.z + 4),
                1.6,
                null,
                DRAIN_COLORS[i > 0 ? 0 : 1],
                1 - progress * progress,
                false,
                1,
              );
          }));
    },
  },
  WIND_COLORS = [
    [150, 196, 240],
    [206, 230, 252],
    [244, 250, 255],
    [96, 140, 200],
  ],
  // The brown of the debris carried up Hurricane's funnel.
  DEBRIS_BROWN = [150, 128, 96],
  // Hurricane: while live, and fading over 22 frames after the end, a funnel of wind stands on the target's feet (kept in
  // data.c), growing over 20 frames to 1.3 times its height + 46: nine layers of flat pale-blue bars circle it, the lower ones
  // faster, each layer wider (by the square of its height) and swaying more than the last. Eight brown bits of debris ride up
  // it, and a ring lies at its foot. While live, six wind streaks weave from the user to the target. Each hit: a burst of wind
  // cubes, a flash and a small starburst.
  HURRICANE = {
    frame(use, kit) {
      const frame = kit.frame,
        data = use.data,
        target = use.t,
        fadeOut = use.live ? 0 : (frame - use.ended) / 22;
      if (fadeOut >= 1) return;
      const centre = (data.c = (use.live ? kit.feet(target) : data.c) || kit.feet(target)),
        alpha = Math.min(1, use.age / 14) * (1 - fadeOut),
        grow = easeOut(use.age / 20),
        height = (kit.H(target) * 1.3 + 46) * grow,
        baseRadius = (target.radius || 12) * 0.8 + 4,
        widen = baseRadius * 1.9 + 10,
        layers = 9,
        colors = [WIND_COLORS[0], WIND_COLORS[1], WIND_COLORS[3]];
      for (let i = 0; i < layers; i++) {
        const share = i / (layers - 1),
          layerY = 2 + share * height,
          radius = baseRadius + widen * share * share + 3,
          swayX = Math.sin(frame * 0.08 + share * 3) * 7 * share,
          swayZ = Math.cos(frame * 0.06 + share * 2.4) * 7 * share,
          count = 7 + i;
        for (let j = 0; j < count; j++) {
          const angle = frame * (0.32 - 0.13 * share) + (j * 6.283) / count + i * 0.6;
          kit.box(
            vec3(
              centre.x + swayX + Math.cos(angle) * radius,
              layerY + Math.sin(angle * 2) * 1.5,
              centre.z + swayZ + Math.sin(angle) * radius,
            ),
            [6 + 3.4 * share, 2.4 + 1.6 * share, 2.8],
            colors[(j + i) % 3],
            alpha * 0.92,
            {
              yaw: -angle + Math.PI / 2,
            },
          );
        }
      }
      for (let i = 0; i < 8; i++) {
        const rise = (frame * 0.012 + kit.rnd(use.seed, i)) % 1,
          angle = frame * 0.25 + i * 0.8,
          radius = baseRadius + widen * rise * rise + 7;
        kit.box(
          vec3(centre.x + Math.cos(angle) * radius, 2 + rise * height, centre.z + Math.sin(angle) * radius),
          2.8,
          DEBRIS_BROWN,
          alpha,
          {
            yaw: angle,
            pitch: frame * 0.2,
          },
        );
      }
      if ((kit.ring(vec3(centre.x, 0.8, centre.z), baseRadius * 2.2, 3, WIND_COLORS[1], 0.6 * alpha, false), use.live)) {
        const userBody = kit.body(use.f),
          targetBody = kit.body(target),
          side = perp(aim(kit, use.f, target));
        for (let i = 0; i < 6; i++) {
          const share = (frame * 0.04 + i / 6) % 1,
            pos = userBody
              .clone()
              .lerp(targetBody, share)
              .addScaledVector(side, Math.sin(share * 6 + i * 2) * 10)
              .add(vec3(0, Math.cos(share * 5 + i) * 8, 0));
          kit.bar(pos, pos.clone().lerp(targetBody, 0.12), 1.6, WIND_COLORS[i % 2 ? 1 : 0], 0.8 * alpha * (1 - share * 0.5), true);
        }
      }
    },
    hit(use, kit, hit) {
      const body = kit.body(hit.t);
      (kit.burst(body, 7, 3.2, [WIND_COLORS[1], WIND_COLORS[0], WIND_COLORS[3]], 22, {
        size: 2.8,
        up: 1,
      }),
        kit.flash(body, 12, WIND_COLORS[0], 7, 0.35));
      const quat = facing(aim(kit, use.f, hit.t));
      spikeBurst(kit, body, quat, 9, WIND_COLORS, 7, 5, use.seed + hit.n);
    },
  },
  // Draco Meteor's purple rock, its dark crust and smoke, and the orange of its fire.
  METEOR_ROCK = [72, 52, 98],
  METEOR_DARK = [44, 30, 66],
  METEOR_FIRE = [255, 150, 60];
/**
 * A meteor at pos: a purple rock ball in a dark cube with a main-coloured and an orange chip on it, all turning with spin.
 * dir is not used.
 */
function drawMeteorRock(kit, pos, size, dir, palette, spin) {
  (kit.ball(pos, size, METEOR_ROCK, 1, {
    yaw: spin * 0.4,
    pitch: spin * 0.3,
  }),
    kit.box(pos, size * 1.3, METEOR_DARK, 1, {
      yaw: spin * 0.3,
      pitch: 0.62,
      roll: 0.62 + spin * 0.2,
    }),
    kit.box(pos.clone().add(vec3(size * 0.5, size * 0.3, 0)), size * 0.7, palette[0], 1, {
      yaw: -spin * 0.3,
    }),
    kit.box(pos.clone().add(vec3(-size * 0.4, -size * 0.4, size * 0.4)), size * 0.5, METEOR_FIRE, 1, {
      yaw: spin * 0.5,
    }));
}
// Draco Meteor: while live, before any hit, a dragon orb (a blue ball in a light cube) sits over the user's head and seven
// streaks of light shoot up 150 units from it; while live, a ring closes in at the target's feet over a dark ring. Each hit
// brings meteors (3 on the first hit, 2 on later ones), 3 frames apart: the first lands on the target's body, the others on the
// ground 1.3–2.5 radii from it. Each falls from 124+ units up and 26–78 units toward world -x, speeding up over 13 frames (5
// more for each later meteor), with a three-layer flame tail (blue, orange, pale) and cubes shed every other frame. On landing:
// pops, a burst of rock, smoke, a ring of leaning spikes and a shock ring; the meteors beside the target leave their rock
// lying there, fading after 28 of 40 frames. The move's own 2D glows (the same test as isGlowParticle) and lights are hidden.
const DRACO_METEOR = {
    hideParticles: (visual) => visual.shape === 'glow' || (!!visual.glow && visual.add !== false),
    hideLights: () => true,
    frame(use, kit) {
      if (!use.live) return;
      const palette = paletteOf('dragon'),
        frame = kit.frame,
        orbPos = kit.head(use.f).add(vec3(0, 6, 0)),
        target = use.t;
      if (!use.hits.length) {
        (kit.ball(orbPos, 4 + Math.sin(frame * 0.4), palette[0], 1, {
          yaw: frame * 0.3,
        }),
          kit.box(orbPos, 5.4, palette[1], 1, {
            yaw: -frame * 0.3,
            pitch: 0.62,
            roll: 0.62,
          }),
          kit.glow(orbPos, 11, palette[0], 0.4));
        for (let i = 0; i < 7; i++) {
          const rise = (use.age * 5 + i * 22) % 150,
            share = rise / 150;
          kit.box(
            orbPos.clone().add(vec3(Math.sin(i * 2.1) * 4, rise, Math.cos(i * 2.1) * 4)),
            [3, 9 * (1 - share) + 3, 3],
            i % 2 ? palette[1] : palette[0],
            1 - share * share,
            {
              yaw: i,
            },
          );
        }
      }
      const feet = kit.feet(target).setY(0.9),
        cycle = (use.age * 0.045) % 1,
        targetRadius = target.radius || 12;
      (kit.ring(feet, targetRadius * (2.6 - 1.4 * cycle), 3, palette[0], 0.9 * cycle, false),
        kit.ring(feet, targetRadius * 1.1, 2.4, palette[3], 0.8, false));
    },
    hit(use, kit, hit) {
      const palette = paletteOf('dragon'),
        target = hit.t,
        feet = kit.feet(target),
        // (body is not used.)
        body = kit.body(target),
        scale = sizeOf(kit, target),
        seed = use.seed + hit.n * 53,
        count = hit.n === 0 ? 3 : 2,
        targetRadius = target.radius || 12;
      for (let i = 0; i < count; i++) {
        const angle = kit.rnd(seed, i * 5) * 6.283,
          reach = i ? targetRadius * (1.3 + 1.2 * kit.rnd(seed, i * 5 + 1)) : 0,
          landing = vec3(feet.x + Math.cos(angle) * reach, i ? 2 : kit.H(target) * 0.35, feet.z + Math.sin(angle) * reach),
          from = landing.clone().add(vec3(-52 + kit.srnd(seed, i * 5 + 2) * 26, 124 + i * 14, kit.srnd(seed, i * 5 + 3) * 34)),
          size = (i ? 9.5 : 13) * scale,
          fallFrames = 13 + i * 5,
          dir = from.clone().sub(landing).normalize();
        after(kit, i * 3, () => {
          (kit.spawn(fallFrames, (fall, age) => {
            const pos = from.clone().lerp(landing, fall * (0.6 + 0.4 * fall));
            drawMeteorRock(kit, pos, size, dir, palette, age);
            for (let j = 0; j < 3; j++)
              kit.spike(
                pos.clone().addScaledVector(dir, size * 0.5),
                size * (2.6 + j * 1.5),
                size * (1.9 - j * 0.6),
                [palette[0], METEOR_FIRE, [255, 226, 150]][j],
                1,
                {
                  dir: dir,
                },
              );
            if (age % 2 === 0) {
              const trailPos = pos.clone().addScaledVector(dir, size * 3),
                color = age % 4 ? palette[0] : METEOR_FIRE;
              kit.spawn(12, (progress) =>
                kit.box(trailPos, size * 0.6 * (1 - progress), color, 1 - progress, {
                  yaw: progress * 3,
                }),
              );
            }
          }),
            after(kit, fallFrames, () => {
              const ground = landing.clone().setY(0.9);
              (kit.pop(landing, size * 1.1, palette[0], 10, false),
                kit.pop(landing, size * 0.7, METEOR_FIRE, 7, false),
                kit.burst(landing, i ? 9 : 16, 3.6, [palette[0], palette[3], METEOR_ROCK, METEOR_FIRE], 30, {
                  size: 3.8 * scale,
                  up: 1.1,
                }),
                kit.puffs(landing, 4, 5, METEOR_DARK, 30, 10),
                kit.spikes(ground, i ? 5 : 7, (i ? 13 : 22) * scale, (i ? 11 : 16) * scale, [palette[3], METEOR_ROCK, palette[0]], 44, {
                  lean: 1.7,
                  ring: true,
                  wide: 0.45,
                }),
                kit.shock(ground, 6, (i ? 30 : 50) * scale, i ? palette[3] : palette[0], 18, 4.4, false),
                i &&
                  kit.spawn(40, (progress, age) => {
                    const fade = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1;
                    drawMeteorRock(kit, vec3(landing.x, size * 0.3, landing.z), size * 0.9 * fade, dir, palette, 3);
                  }));
            }));
        });
      }
    },
  },
  PSYCHO_COLORS = [
    [244, 96, 190],
    [255, 150, 220],
    [255, 214, 244],
    [150, 40, 130],
  ],
  // The rotation whose local x, y and z axes are the given vectors (callers pass unit vectors at right angles).
  basisQuat = (xAxis, yAxis, zAxis) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis));
/** Psycho Cut's crescent blade around centre in the plane of quat: a thick solid arc of main, a thin additive hot edge just outside. */
function drawCrescent(kit, centre, quat, radius, palette, alpha = 1) {
  (kit.arc(centre, quat, radius, -1.25, 1.25, radius * 0.5, palette[0], alpha, false, 9),
    kit.arc(centre, quat, radius * 1.14, -1.2, 1.2, radius * 0.16, palette[2], alpha, true, 9));
}
// The rotation for a crescent flying along dir (on the ground): its local x is dir, so the middle of the arc leads, and its plane
// is the ground plane tipped by tilt (radians) about dir, its local z being world up leaned toward perp(dir).
const crescentQuat = (dir, tilt = 0.6) => {
    const side = perp(dir),
      tiltedUp = vec3(0, 1, 0).multiplyScalar(Math.cos(tilt)).addScaledVector(side, Math.sin(tilt)).normalize(),
      across = vec3().crossVectors(tiltedUp, dir).normalize();
    return basisQuat(dir.clone(), across, tiltedUp);
  },
  // Psycho Cut: while live, three small pink crescents circle the user at chest height in a pink glow. Each hit: a crescent
  // (bigger on each hit up to the fifth) flies to the side of the target that faces the user in 6 frames, from up to 70 units
  // before it, lying tipped one way on even hits and the other on odd ones, with a light trail; it fades over 3 more frames.
  // 5 frames in, a hot cut line flashes across it, with a starburst, a burst and a flash.
  PSYCHO_CUT = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      if (!use.live) return;
      // (dir is not used.)
      const user = use.f,
        palette = PSYCHO_COLORS,
        dir = aim(kit, user, use.t),
        frame = kit.frame,
        body = kit.body(user),
        radius = (user.radius || 12) * 1.6 + 6,
        grow = Math.min(1, use.age / 8);
      for (let i = 0; i < 3; i++) {
        const angle = frame * 0.12 + i * 2.094,
          pos = vec3(
            body.x + Math.cos(angle) * radius,
            body.y + kit.H(user) * 0.15 + Math.sin(frame * 0.1 + i) * 4,
            body.z + Math.sin(angle) * radius,
          );
        drawCrescent(kit, pos, crescentQuat(vec3(Math.cos(angle + 1.57), 0, Math.sin(angle + 1.57)), 0.5), 6.5, palette, grow);
      }
      kit.glow(body, radius * 1.1, palette[0], 0.2 * grow);
    },
    hit(use, kit, hit) {
      const palette = PSYCHO_COLORS,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        seed = use.seed + hit.n * 61,
        size = (8 + Math.min(4, hit.n) * 2.4) * scale,
        quat = crescentQuat(dir, hit.n % 2 ? -0.6 : 0.6),
        flyFrames = 6,
        contact = near(kit, user, target, dir).add(vec3(0, kit.srnd(seed, 1) * 6, 0)),
        from = contact.clone().addScaledVector(dir, -Math.min(60, Math.hypot(target.x - user.x, target.y - user.y) * 0.6) - 10);
      (kit.spawn(flyFrames + 3, (progress, age) => {
        const share = Math.min(1, age / flyFrames),
          pos = from.clone().lerp(contact, share),
          alpha = age > flyFrames ? 1 - (age - flyFrames) / 3 : 1;
        (drawCrescent(kit, pos, quat, size, palette, alpha),
          kit.bar(from.clone().lerp(contact, Math.max(0, share - 0.35)), pos, size * 0.5, palette[1], 0.4 * alpha, true),
          kit.glow(pos, size * 1.3, palette[0], 0.3 * alpha));
      }),
        after(kit, flyFrames - 1, () => {
          // The crescent's local x and y in the world; the cut line runs along y (sideAxis is not used).
          const sideAxis = vec3(1, 0, 0).applyQuaternion(quat),
            upAxis = vec3(0, 1, 0).applyQuaternion(quat);
          (kit.spawn(9, (progress) =>
            kit.bar(
              contact.clone().addScaledVector(upAxis, -size * 1.6),
              contact.clone().addScaledVector(upAxis, size * 1.6),
              2.6 * (1 - progress),
              palette[2],
              1 - progress,
              true,
            ),
          ),
            spikeBurst(kit, contact, facing(dir), size * 1.1, palette, 8, 6, seed),
            kit.burst(contact, 7, 3, [palette[0], palette[3], palette[1]], 22, {
              size: 2.8,
              dir: dir,
              spread: 0.9,
            }),
            kit.flash(contact, 12 * scale, palette[0], 8, 0.4));
        }));
    },
  },
  // Wild Charge: while live, the user is wrapped in a faint yellow haze and a cage of five bolts jumping between points around it
  // (a new shape every 2 frames), with six additive sparks circling. Standing (under 1.5 units a frame), a ring closes in at its
  // feet; rushing, cubes shed behind it, a pixel bolt is left behind every third frame and four streaks trail it. Each hit: a
  // big impact and a starburst on the side of the target that faces the user, a shock ring, bolts crackling out from there for
  // 20 frames, and smaller bolts crackling around the user for 16 frames (the recoil).
  WILD_CHARGE = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      const palette = paletteOf('electric'),
        user = use.f,
        step = userStep(use),
        speed = step.length();
      if (!use.live) return;
      const body = kit.body(user),
        userRadius = user.radius || 12,
        height = kit.H(user),
        frame = kit.frame,
        rushing = speed > 1.5,
        grow = Math.min(1, use.age / 8),
        flickerSeed = Math.floor(frame / 2),
        // A point on the cage round the user's body: angle (radians) round it, rise (-1–1) up or down 0.6 of its height.
        cagePoint = (angle, rise) =>
          vec3(body.x + Math.cos(angle) * userRadius * 1.5, body.y + rise * height * 0.6, body.z + Math.sin(angle) * userRadius * 1.5);
      kit.ball(body, [userRadius * 1.5, height * 0.7, userRadius * 1.5], palette[0], 0.2 * grow, {
        yaw: frame * 0.2,
      });
      for (let i = 0; i < 5; i++)
        kit.bolt(
          cagePoint(kit.rnd(flickerSeed, i) * 6.283, kit.srnd(flickerSeed, i + 20)),
          cagePoint(kit.rnd(flickerSeed, i + 7) * 6.283, kit.srnd(flickerSeed, i + 30)),
          1.7,
          palette[i % 2 ? 2 : 1],
          0.95 * grow,
          flickerSeed * 7 + i,
          5,
          5,
        );
      for (let i = 0; i < 6; i++) {
        const angle = i * 1.05 + frame * 0.3;
        kit.box(cagePoint(angle, Math.sin(angle * 1.7 + i)), 2.4, palette[i % 2 ? 1 : 0], 0.9 * grow, {
          add: true,
          yaw: angle,
        });
      }
      if (!rushing) {
        const feet = kit.feet(user).setY(0.8),
          cycle = (use.age * 0.07) % 1;
        kit.ring(feet, userRadius * (2.4 - 1.4 * cycle), 2.6, palette[0], 0.8 * cycle);
        return;
      }
      const dir = step.clone().multiplyScalar(1 / speed),
        side = perp(dir);
      for (let i = 0; i < 2; i++) {
        const bitPos = body
            .clone()
            .addScaledVector(side, kit.srnd(frame, i) * userRadius)
            .add(vec3(0, kit.srnd(frame, i + 5) * height * 0.3, 0)),
          color = [palette[0], palette[3], palette[1]][(frame + i) % 3],
          size = 3.6 + 3 * kit.rnd(frame, i + 9);
        kit.spawn(14, (progress) =>
          kit.box(bitPos, size * (1 - progress), color, 0.9 * (1 - progress), {
            yaw: progress * 4 + i,
          }),
        );
      }
      if (frame % 3 === 0) {
        const quat = show(dir),
          boltPos = body
            .clone()
            .addScaledVector(dir, -userRadius)
            .add(vec3(0, kit.srnd(frame, 2) * 8, 0));
        kit.spawn(12, (progress) => kit.voxels('bolt', boltPos, 1.7, quat, palette[1], 1 - progress, true, 1));
      }
      for (let i = 0; i < 4; i++) {
        const sideOffset = kit.srnd(frame, i + 20) * userRadius * 1.3,
          heightOffset = kit.srnd(frame, i + 29) * height * 0.4,
          length = 16 + 24 * kit.rnd(frame, i + 40),
          start = body
            .clone()
            .addScaledVector(side, sideOffset)
            .add(vec3(0, heightOffset, 0))
            .addScaledVector(dir, -userRadius);
        kit.bar(start, start.clone().addScaledVector(dir, -length), 1.4, palette[1], 0.8, true);
      }
    },
    hit(use, kit, hit) {
      const palette = paletteOf('electric'),
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        contact = near(kit, user, target, dir),
        scale = sizeOf(kit, target),
        seed = use.seed + hit.n * 71,
        targetReach = (target.radius || 12) * 2.2;
      (impact(kit, contact, palette, 1.7 * scale, dir),
        spikeBurst(kit, contact, facing(dir), 16 * scale, palette, 10, 8, seed),
        kit.shock(kit.feet(target).setY(0.8), 6, 48 * scale, palette[0], 18, 4),
        kit.spawn(20, (progress, age) => {
          if (!(age % 2))
            for (let i = 0; i < 5; i++) {
              const angle = kit.rnd(seed + age, i) * 6.283;
              kit.bolt(
                contact,
                contact
                  .clone()
                  .add(vec3(Math.cos(angle) * targetReach, kit.srnd(seed + age, i + 4) * targetReach * 0.8, Math.sin(angle) * targetReach)),
                1.7,
                palette[i % 2 ? 0 : 2],
                1 - progress,
                seed + age * 3 + i,
                6,
                5,
              );
            }
        }),
        kit.spawn(16, (progress, age) => {
          if (age % 2) return;
          const userBody = kit.body(user),
            userReach = (user.radius || 12) * 1.6;
          for (let i = 0; i < 3; i++) {
            const angle = kit.rnd(seed + age, i + 50) * 6.283;
            kit.bolt(
              userBody,
              userBody
                .clone()
                .add(vec3(Math.cos(angle) * userReach, kit.srnd(seed + age, i + 54) * userReach, Math.sin(angle) * userReach)),
              1.3,
              palette[1],
              1 - progress,
              seed + age * 5 + i,
              4,
              4,
            );
          }
        }));
    },
  },
  BODY_SLAM_COLORS = [
    [240, 170, 60],
    [255, 210, 120],
    [255, 236, 190],
    [186, 112, 36],
  ],
  // Body Slam: while live and the user is over 5 units up, its shadow (a dark ring that shrinks as it climbs) and a gold ring lie
  // under it and six gold rods climb past its body; rushing on the ground before any hit, six streaks trail it with dust every
  // other frame; otherwise, before any hit, a ring closes in at its feet. Each hit (bigger for a user over 16 in radius, up to
  // 1.5 times): two pops, a burst and a starburst on the side of the target that faces the user, three shock rings 4 frames
  // apart, a dark crater ring fading over 46 frames, a ring of ten leaning rock spikes, dust, a burst of rocks, rockSpikes, and
  // five stars spreading from the point of contact over 28 frames. The move's own 2D glows and lights are hidden.
  BODY_SLAM = {
    hideParticles: isGlowParticle,
    hideLights: () => true,
    frame(use, kit) {
      const user = use.f,
        step = userStep(use),
        speed = step.length();
      if (!use.live) return;
      const palette = BODY_SLAM_COLORS,
        airHeight = Math.max(0, user.z || 0),
        userRadius = user.radius || 12,
        height = kit.H(user),
        frame = kit.frame,
        ground = vec3(user.x, 0.9, user.y),
        body = kit.body(user);
      if (airHeight > 5) {
        const climb = Math.min(1, airHeight / 60);
        (kit.ring(ground, userRadius * (1.9 - 0.7 * climb), userRadius * 0.5, [40, 34, 30], 0.5, false),
          kit.ring(ground, userRadius * (2.3 - 0.6 * climb), 3, palette[0], 0.9, false));
        for (let i = 0; i < 6; i++) {
          const angle = i * 1.047 + frame * 0.1,
            streakY = body.y + height * 0.5 + ((frame * 3 + i * 9) % 30);
          kit.box(
            vec3(body.x + Math.cos(angle) * userRadius * 1.2, streakY, body.z + Math.sin(angle) * userRadius * 1.2),
            [1.8, 8, 1.8],
            palette[1],
            0.9,
          );
        }
      } else if (speed > 1.5 && !use.hits.length) {
        const dir = step.clone().multiplyScalar(1 / speed),
          side = perp(dir);
        for (let i = 0; i < 6; i++) {
          const sideOffset = kit.srnd(frame, i) * userRadius * 1.1,
            heightOffset = kit.srnd(frame, i + 9) * height * 0.4,
            length = 18 + 26 * kit.rnd(frame, i + 20),
            start = body
              .clone()
              .addScaledVector(side, sideOffset)
              .add(vec3(0, heightOffset, 0))
              .addScaledVector(dir, -userRadius);
          kit.bar(start, start.clone().addScaledVector(dir, -length), 2.4, palette[i % 2 ? 0 : 3], 0.95);
        }
        frame % 2 === 0 && kit.puffs(ground.clone().setY(2), 2, 4, paletteOf('ground')[1], 22, 6);
      } else if (!use.hits.length) {
        const cycle = (use.age * 0.07) % 1;
        kit.ring(ground, userRadius * (2.4 - 1.4 * cycle), 3, palette[0], 0.9 * cycle, false);
      }
    },
    hit(use, kit, hit) {
      const palette = BODY_SLAM_COLORS,
        earth = paletteOf('ground'),
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        contact = near(kit, user, target, dir),
        scale = sizeOf(kit, target) * Math.max(1, Math.min(1.5, (user.radius || 12) / 16)),
        ground = kit.feet(target).setY(0.9),
        quat = show(dir),
        rockColors = [earth[0], earth[3], earth[1]],
        targetRadius = target.radius || 12;
      (kit.pop(contact, 10 * scale, palette[0], 10, false),
        kit.pop(contact, 6 * scale, palette[1], 7, false),
        kit.burst(contact, 14, 3.6, [palette[0], palette[3], earth[0]], 28, {
          size: 3.8 * Math.sqrt(scale),
          dir: dir,
          spread: 0.85,
        }),
        spikeBurst(kit, contact, facing(dir), 17 * scale, palette, 10, 8, use.seed + hit.n));
      for (let i = 0; i < 3; i++)
        after(kit, i * 4, () => kit.shock(ground, 8, (44 + i * 10) * scale, i % 2 ? palette[3] : earth[1], 20, 5, false));
      (kit.spawn(46, (progress) =>
        kit.ring(ground, targetRadius * 1.5, targetRadius * 1.4, [50, 40, 30], 0.55 * (1 - progress * progress), false),
      ),
        kit.spikes(ground, 10, (targetRadius * 1.6 + 14) * scale, 13 * scale, rockColors, 40, {
          ring: true,
          lean: 1.8,
          wide: 0.6,
        }),
        kit.puffs(ground.clone().setY(3), 9, 5.5, earth[1], 36, 22),
        kit.burst(ground.clone().setY(3), 14, 3.6, rockColors, 32, {
          size: 3.6,
          up: 1.1,
        }),
        rockSpikes(kit, ground, targetRadius * 1.2, kit.H(target) * 0.45, rockColors, use.seed + hit.n * 7, 36),
        kit.spawn(28, (progress, age, seed) => {
          for (let i = 0; i < 5; i++) {
            const angle = i * 1.257 + kit.rnd(seed, i),
              reach = (12 + 28 * easeOut(progress)) * scale;
            kit.voxels(
              'star',
              contact
                .clone()
                .add(vec3(Math.cos(angle) * reach, 10 + Math.sin(angle * 1.7) * reach * 0.4 + 10 * progress, Math.sin(angle) * reach)),
              2.2 * (1 - progress * 0.4),
              quat,
              i % 2 ? palette[0] : palette[1],
              1 - progress * progress * progress,
              false,
              1,
            );
          }
        }));
    },
  },
  // The ways the teeth point: up from the lower jaw, down from the upper one.
  UP = new THREE.Vector3(0, 1, 0),
  DOWN = new THREE.Vector3(0, -1, 0),
  // (Not used: seven [x, y, size] triples, apparently a layout of fangs.)
  FANG_LAYOUT = [
    [-0.8, -0.8, 1.3],
    [-0.8, 0, 0.9],
    [-0.8, 0.8, 1.3],
    [0.8, -0.8, 1],
    [0.8, 0.8, 1],
    [0, -0.9, 0.9],
    [0, 0.9, 0.9],
  ],
  // A quarter turn about x: lays a shape drawn in its x-y plane (an arc) flat on the ground, an angle a pointing to world
  // (cos a, 0, sin a).
  LAY_FLAT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
/**
 * A pair of jaws around centre, facing dir (on the ground). Each jaw lies flat, gap + toothLength above or below centre: two arcs
 * (colors.gum2 under colors.gum) round about 300° of a circle radius × 0.95 across, curving round the front (toward dir) and open
 * at the back, with eight teeth along it pointing at the other jaw (tooth and tooth2 by turns; the two at the ends and the two in
 * the middle are longer fangs).
 */
function drawJaws(kit, centre, dir, radius, toothLength, gap, alpha, colors) {
  const yaw = Math.atan2(dir.z, dir.x),
    arcFrom = yaw + Math.PI + 0.55,
    arcTo = yaw + 3 * Math.PI - 0.55;
  for (const sign of [1, -1]) {
    const jawY = centre.y + sign * (gap + toothLength);
    (kit.arc(
      vec3(centre.x, jawY + sign * radius * 0.16, centre.z),
      LAY_FLAT,
      radius * 0.95,
      arcFrom,
      arcTo,
      radius * 0.66,
      colors.gum2,
      alpha,
      false,
      10,
      false,
      true,
    ),
      kit.arc(
        vec3(centre.x, jawY + sign * radius * 0.02, centre.z),
        LAY_FLAT,
        radius * 0.95,
        arcFrom,
        arcTo,
        radius * 0.42,
        colors.gum,
        alpha,
        false,
        10,
        false,
        true,
      ));
    for (let i = 0; i < 8; i++) {
      const angle = arcFrom + ((arcTo - arcFrom) * (i + 0.5)) / 8,
        isFang = i === 0 || i === 7 || i === 3 || i === 4;
      kit.spike(
        vec3(centre.x + Math.cos(angle) * radius * 0.95, jawY, centre.z + Math.sin(angle) * radius * 0.95),
        toothLength * (isFang ? 1.35 : 0.9),
        radius * 0.5,
        i % 2 ? colors.tooth : colors.tooth2,
        alpha,
        {
          dir: sign > 0 ? DOWN : UP,
          yaw: angle,
        },
      );
    }
  }
}
/**
 * A bite. While live and before any hit, small jaws in front of the user chomp open and shut. Each hit notes its frame, target
 * and direction in use.data (biteAt, bt, bdir); for the next 30 frames big jaws round the target's body snap shut over 4 frames,
 * hold until frame 12, open again by frame 21 and fade over frames 22–30 (and over 10 frames after the move ends). 4 frames
 * after the hit, a pop, a burst and a shock ring, then opts.extra(use, kit, hit, body, dir, palette, scale) (errors are ignored).
 * opts: tooth / tooth2 (the teeth by turns; default light and hot); gum / gum2 (the inner and outer gum; default dark and main);
 * size (scales the jaws and the hit); extra; hideP (the hideParticles filter, default isBigGlow); noLights; colors / type.
 */
const bite = (opts = {}) => ({
    hideParticles: opts.hideP || isBigGlow,
    hideLights: opts.noLights ? () => true : null,
    frame(use, kit) {
      const palette = paletteFor(opts, use),
        user = use.f,
        data = use.data,
        frame = kit.frame,
        colors = {
          tooth: opts.tooth || palette[1],
          tooth2: opts.tooth2 || palette[2],
          gum: opts.gum || palette[3],
          gum2: opts.gum2 || palette[0],
        };
      if (use.live && !use.hits.length) {
        const front = kit.front(user, 1.3),
          size = Math.max(5, (user.radius || 12) * 0.6),
          chomp = 0.5 + 0.5 * Math.sin(use.age * 0.7);
        drawJaws(kit, front, kit.fwd(user), size, size * 0.8, size * 0.7 * chomp, Math.min(1, use.age / 5), colors);
        return;
      }
      if (data.biteAt == null || !data.bt) return;
      const elapsed = frame - data.biteAt,
        fadeOut = use.live ? 0 : (frame - use.ended) / 10;
      if (elapsed > 30 || fadeOut >= 1) return;
      const victim = data.bt,
        body = kit.body(victim),
        height = kit.H(victim),
        radius = ((victim.radius || 12) * 1.1 + 3) * (opts.size || 1),
        toothLength = height * 0.4,
        close = elapsed < 4 ? elapsed / 4 : elapsed < 12 ? 1 : Math.max(0.35, 1 - (elapsed - 12) / 14),
        alpha = (elapsed > 22 ? 1 - (elapsed - 22) / 8 : 1) * (1 - fadeOut);
      drawJaws(kit, body, data.bdir, radius, toothLength, height * 0.5 * (1 - close * close * close), alpha, colors);
    },
    hit(use, kit, hit) {
      const palette = paletteFor(opts, use),
        user = use.f,
        target = hit.t,
        data = use.data,
        dir = aim(kit, user, target),
        scale = (opts.size || 1) * sizeOf(kit, target),
        body = kit.body(target);
      ((data.biteAt = kit.frame),
        (data.bt = target),
        (data.bdir = dir),
        after(kit, 4, () => {
          if (
            (kit.pop(body, 7 * scale, palette[0], 9, false),
            kit.burst(body, 10, 3.2, [palette[0], palette[1], palette[3]], 24, {
              size: 3.2 * scale,
              dir: dir,
              spread: 0.9,
            }),
            kit.shock(kit.feet(target).setY(0.9), 5, 32 * scale, palette[0], 14, 3.4, false),
            opts.extra)
          )
            try {
              opts.extra(use, kit, hit, body, dir, palette, scale);
            } catch {}
        }));
    },
  }),
  ICE_COLORS = [
    [110, 196, 255],
    [176, 228, 255],
    [226, 246, 255],
    [56, 120, 220],
  ],
  // Ice Fang (bite in ice blues, white teeth): each hit, six ice shards burst out of the target's body in seeded upward
  // directions, growing fast and shrinking over the last 30% of 34 frames; on even hits a ring of ice spikes leans out around
  // its feet. The move's own 2D glows, shards and lights are hidden.
  ICE_FANG = bite({
    colors: ICE_COLORS,
    tooth: [240, 250, 255],
    tooth2: ICE_COLORS[1],
    gum: ICE_COLORS[0],
    gum2: ICE_COLORS[3],
    noLights: true,
    hideP: (visual) => isGlowParticle(visual) || visual.shape === 'shard',
    extra(use, kit, hit, contact, dir, palette) {
      const target = hit.t,
        seed = use.seed + hit.n * 29,
        shardDirs = [];
      for (let i = 0; i < 6; i++)
        shardDirs.push(vec3(kit.srnd(seed, i * 3), 0.3 + kit.rnd(seed, i * 3 + 1) * 0.7, kit.srnd(seed, i * 3 + 2)).normalize());
      (kit.spawn(34, (progress) => {
        const grow = easeOut(progress * 6) * (progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1);
        shardDirs.forEach((shardDir, index) =>
          kit.spike(
            contact.clone().addScaledVector(shardDir, (target.radius || 12) * 0.5),
            kit.H(target) * (0.45 + 0.2 * (index % 3)) * grow,
            5.5,
            [palette[0], palette[1], palette[3]][index % 3],
            1,
            {
              dir: shardDir,
            },
          ),
        );
      }),
        hit.n % 2 === 0 &&
          kit.spikes(kit.feet(target), 6, (target.radius || 12) * 1.4, kit.H(target) * 0.8, [palette[0], palette[1], palette[3]], 40, {
            lean: 1.2,
            ring: true,
            wide: 0.36,
          }));
    },
  }),
  // The moves of this file by name (see the header: none of them is looked up).
  CUSTOM = {
    Earthquake: earthquake({
      type: 'ground',
    }),
    Moonblast: MOONBLAST,
    // Close Combat: fists pump by the user's sides; each hit throws three fists, 3 frames apart.
    'Close Combat': punch({
      type: 'fighting',
      n: 3,
      px: 3.2,
    }),
    'Meteor Mash': METEOR_MASH,
    'Thunder Punch': THUNDER_PUNCH,
    'Extreme Speed': EXTREME_SPEED,
    'Aura Sphere': AURA_SPHERE,
    // Flamethrower: arch.js's beam in its fire style; every third hit also raises a ring of additive fire spikes at the target's
    // feet.
    Flamethrower: beam({
      type: 'fire',
      style: 'fire',
      onHit(use, kit, hit, palette) {
        hit.n % 3 === 0 &&
          kit.spikes(kit.feet(hit.t), 5, (hit.t.radius || 12) * 1.1, kit.H(hit.t) * 0.9, [palette[0], palette[1], palette[2]], 22, {
            add: true,
            lean: 0.6,
            wide: 0.3,
          });
      },
    }),
    'Swords Dance': SWORDS_DANCE,
    'Drain Punch': DRAIN_PUNCH,
    'Night Slash': NIGHT_SLASH,
    'Fire Blast': FIRE_BLAST,
    'Dragon Rush': DRAGON_RUSH,
    Extrasensory: extrasensory({
      colors: EXTRASENSORY_COLORS,
    }),
    'Water Shuriken': WATER_SHURIKEN,
    'Sludge Bomb': SLUDGE_BOMB,
    Hypnosis: HYPNOSIS,
    Dig: DIG,
    'X-Scissor': X_SCISSOR,
    'Sucker Punch': SUCKER_PUNCH,
    'Fiery Dance': FIERY_DANCE,
    Thunder: THUNDER,
    'Giga Drain': GIGA_DRAIN,
    'Iron Tail': IRON_TAIL,
    Hurricane: HURRICANE,
    'Draco Meteor': DRACO_METEOR,
    'Psycho Cut': PSYCHO_CUT,
    'Wild Charge': WILD_CHARGE,
    'Shadow Sneak': SHADOW_SNEAK,
    'Ice Fang': ICE_FANG,
    'Mystical Fire': MYSTICAL_FIRE,
    'Body Slam': BODY_SLAM,
    'Leaf Blade': LEAF_BLADE,
  };
export { CUSTOM };
