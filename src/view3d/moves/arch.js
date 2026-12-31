// The archetypes of the 3D move effects: builders that take a few options and return a move definition (the hooks that
// moves/index.js drives, see below), plus the helpers they draw with. Everything draws through the Kit (moves/kit.js).
//
// Who uses it: moves/table.js maps hundreds of move names to the builders, but in practice those defs never run. MOVES3D
// merges that map before the custom tables a–h, v2, v2b, famA–famG and rend (moves/custom/*), which define every one of its
// moves again and so replace it, and MOVES3D_V2 leaves it out. What is live is what the custom files import: after, aim,
// beam, buff, facing, focus, perp, roll, segment and show.
//
// Builders (each returns a def; opts.colors, else the palette of opts.type, else of the move's type, colours it):
//   strike  a melee hit on the target: slash arcs, claws, a cross, a chop, a fist, a bite or a thrust, then an impact.
//   beam    a 3D beam laid over the move's own 2D beam or projectiles (ray, bolt, stream, pulse, wind or fire style).
//   orb     a projectile that follows the move's own 2D projectile (ball, rock, blade, ring or a pixel shape).
//   quake   shock rings and rings of rock spikes spreading from the user, spikes under each target.
//   erupt   spikes bursting up under the target.
//   storm   a swirl of falling or rising bits around the target, with a stream of them from the user.
//   sky     something from above: lightning, a pillar of light, or falling rocks, stars or meteors.
//   buff    shapes orbiting the user and rings rising up it; arrows up (or down) when the move ends.
//   dash    the user rushing: glow, afterimages and speed lines while it moves; an impact on the target.
//   wave    a wall of water rolling forward along the move's own 2D effects.
//   cast    small projectiles arcing from the user to the target, then rings closing on it.
//   shield  a translucent shell around the user.
//   drain   another archetype's hit (strike by default), then orbs flying from the target back to the user.
//   nova    a burst out from the user on the first hit, an impact on each target.
//   psy     rings travelling from the user's head to the target, cubes orbiting the target.
//   zap     lightning from the user's head to the target, crackles on it.
//   cone    a widening spray of bits from the user's head to the target.
//   sound   rings travelling from the user's head to the target (optionally with pixel shapes such as notes).
//   shots   small projectiles circling in front of the user, one flying to the target on each hit.
// Helpers: after (run once after a delay), aim (ground direction user to target), facing / show / roll (rotations for flat
// shapes), perp (the ground perpendicular), impact (the standard hit burst), segment (where the user's beam runs in 3D),
// drawBeam (draws a beam between two points), focus (finds the 2D projectile to follow).
//
// A def may have start(use, kit), frame(use, kit) every frame, hit(use, kit, hit), miss(use, kit, hit), end(use, kit),
// hideLights / hideParticles / keep(visual, use), hideGround(visual), hide, linger (frames kept after the end, default 150),
// track (fill use.blobs and use.parts from the 2D visuals) and away. use is the move in progress: { id, f (user), t (target),
// name, move, def, action, start, ended, hits, data (the def's own state), seed, blobs, parts, beam (the user's longest live
// 2D beam), isCharging (a beam move that has not fired yet), age, live, away, missed }. A palette is [main, light, hot (near white),
// dark], like the kit's TYPE palettes.

import * as THREE from '/vendor/three/three.bundle.js';
import { V as vec3, pal as paletteOf, clamp01, ease, easeOut, mixc as mixColor } from '/view3d/moves/kit.js';
const Z_AXIS = new THREE.Vector3(0, 0, 1),
  Y_AXIS = new THREE.Vector3(0, 1, 0),
  WHITE = [255, 255, 255],
  // The palette of a builder's def: opts.colors, else the palette of opts.type, else of the move's own type.
  paletteFor = (opts, use) => opts.colors || paletteOf(opts.type || use.move?.type),
  /**
   * The ground direction (unit, y = 0) from use.f to use.t, into out. When the two stand closer than 2 units, the user's
   * facing instead. use only needs f and t, so callers pass { f, t } to aim at a hit's target.
   */
  aim = (kit, use, out = vec3()) => (
    out.set(use.t.x - use.f.x, 0, use.t.y - use.f.y),
    out.lengthSq() < 4 && kit.fwd(use.f, out),
    out.normalize()
  ),
  /**
   * A rotation that turns +z to point back against dir laid flat on the ground. A shape drawn in its local x-y plane (an arc,
   * a ring, voxels) then stands upright and square to dir.
   */
  facing = (dir) => new THREE.Quaternion().setFromUnitVectors(Z_AXIS, dir.clone().setY(0).normalize().negate()),
  // quat turned by angle (radians) about its own z axis: spins a flat shape in its own plane.
  roll = (quat, angle) => quat.clone().multiply(new THREE.Quaternion().setFromAxisAngle(Z_AXIS, angle)),
  /**
   * Like facing, but the shape's +z is bent toward +z of the world (down the 2D board), so a shape square to a left-right
   * line still turns its face toward world +z instead of lying edge-on to it. Falls back to world +z when the two nearly cancel.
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
  // dir turned a quarter turn on the ground (x, z) -> (-z, x), into out: the sideways direction.
  perp = (dir, out = vec3()) => out.set(-dir.z, 0, dir.x);
/**
 * The standard hit burst at pos, sized by scale: a solid and an additive pop, a flash, a burst of cubes in all four colours
 * (thrown toward dir when given) and a shock ring on the ground below.
 */
function impact(kit, pos, palette, scale = 1, dir = null) {
  (kit.pop(pos, 6.5 * scale, palette[0], 10, false),
    kit.pop(pos, 4 * scale, palette[2], 7),
    kit.flash(pos, 16 * scale, palette[0], 9, 0.45),
    kit.burst(pos, Math.round(12 * scale + 6), 3 * Math.sqrt(scale), [palette[0], palette[1], palette[3], palette[2]], 28, {
      size: 3.4 * Math.sqrt(scale),
      dir: dir,
      spread: 0.85,
    }));
  const ground = pos.clone();
  ((ground.y = 0.7), kit.shock(ground, 4, 20 * scale + 6, palette[1], 16, 2.6));
}
// Runs fn once, delay frames from now (a kit.spawn timer that lives delay + 3 frames and fires on the first frame past delay).
const after = (kit, delay, fn) => {
    let hasRun = false;
    kit.spawn(delay + 3, (progress, age) => {
      !hasRun && age >= delay && ((hasRun = true), fn());
    });
  },
  /**
   * A melee hit. Before the first hit a small cube spins in a glow in front of the user. Each hit plays one kind of blow on
   * the side of the target that faces the user, then the standard impact there (after 1 frame; 5 for fist and thrust, 6 for
   * bite).
   * opts: kind ('slash' (default), 'claw', 'cross', 'chop', 'fist', 'bite' or 'thrust'); size (scales the blow; it is also
   * scaled by the target's height, clamped to 0.8–2.2 times); n (a slash with n > 1 adds a second slash 4 frames later);
   * power (scales the impact); extra(use, kit, hit, contact, dir, palette), called on each hit after the blow is queued
   * (errors are ignored); colors / type.
   */
  strike = (opts = {}) => ({
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const palette = paletteFor(opts, use),
        front = kit.front(use.f, 1.1),
        pulse = 0.5 + 0.5 * Math.sin(use.age * 0.6);
      (kit.glow(front, 5 + 3 * pulse, palette[1], 0.45),
        kit.box(front, 1.6 + pulse, palette[2], 0.9, {
          add: true,
          yaw: use.age * 0.3,
        }));
    },
    hit(use, kit, hit) {
      const palette = paletteFor(opts, use),
        target = hit.t,
        scale = (opts.size || 1) * Math.max(0.8, Math.min(2.2, kit.H(target) / 40)),
        dir = aim(kit, {
          f: use.f,
          t: target,
        }),
        baseRotation = show(dir),
        // The point where the blow lands: the target's body, pulled back toward the user by most of its radius.
        contact = kit.body(target).addScaledVector(dir, -(target.radius || 12) * 0.85),
        radius = kit.H(target) * 0.55 * (opts.size || 1),
        kind = opts.kind || 'slash',
        seed = use.seed + hit.n * 131,
        // One slash: three layered arcs (main, hot rim, light core) swept from -1.25 to 1.25 rad in the plane of baseRotation
        // turned by angle, shifted by offset along that plane's up. The tail trails the head and the arcs fade over life frames.
        slashArc = (angle, offset = 0, life = 9, colors = palette) => {
          const rotation = roll(baseRotation, angle),
            centre = contact.clone().addScaledVector(vec3(0, 1, 0).applyQuaternion(rotation), offset);
          kit.spawn(life, (progress) => {
            const head = -1.25 + 2.5 * easeOut(progress * 1.7),
              tail = -1.25 + 2.5 * easeOut(Math.max(0, progress * 1.7 - 0.55)),
              alpha = 1 - progress * progress;
            head - tail < 0.05 ||
              (kit.arc(centre, rotation, radius, tail, head, radius * 0.3, colors[0], alpha, false, 10),
              kit.arc(centre, rotation, radius * 1.1, tail, head, radius * 0.1, colors[2], alpha * 0.9, true, 10),
              kit.arc(centre, rotation, radius * 0.8, tail, head, radius * 0.16, colors[1], alpha * 0.8, false, 8));
          });
        };
      // slash: one slash at a random tilt, the other way round on odd hits. claw: three parallel slashes. cross: two crossing
      // slashes. chop: one near-vertical slash.
      if (kind === 'slash')
        (slashArc(kit.srnd(seed, 1) * 0.8 + (hit.n % 2 ? 2.2 : 0.6)),
          (opts.n || 1) > 1 && after(kit, 4, () => slashArc(kit.srnd(seed, 2) * 0.8 - 0.9)));
      else if (kind === 'claw') {
        const angle = 0.75 + kit.srnd(seed, 1) * 0.3 + (hit.n % 2 ? 1.6 : 0);
        for (let i = -1; i <= 1; i++) slashArc(angle, i * radius * 0.42);
      } else if (kind === 'cross') (slashArc(0.8), slashArc(Math.PI - 0.8));
      else if (kind === 'chop') slashArc(Math.PI / 2 + 0.15, 0, 8);
      else if (kind === 'fist') {
        // A light pixel fist, with a main-coloured one just behind it, flies in over 7 frames from 34 × scale units back (plus
        // a little jitter), leaving a fading streak.
        const start = contact
            .clone()
            .addScaledVector(dir, -34 * scale)
            .add(vec3(kit.srnd(seed, 3) * 8, kit.srnd(seed, 4) * 8, 0)),
          fistSize = 2.6 * scale;
        kit.spawn(7, (progress) => {
          const pos = start.clone().lerp(contact, easeOut(progress));
          (kit.voxels('fist', pos, fistSize, baseRotation, palette[1], 1, false, 3),
            kit.voxels('fist', pos.clone().addScaledVector(dir, -fistSize), fistSize, baseRotation, palette[0], 0.9, false, 2),
            kit.bar(start, pos, fistSize * 1.4, palette[2], 0.35 * (1 - progress), true));
        });
      } else if (kind === 'bite') {
        // Two rows of five white fangs (the middle ones longest; the lower row shifted half a tooth) snap shut on the contact
        // point within the first ~40% of 15 frames, then fade over the last 30%.
        const across = vec3(1, 0, 0).applyQuaternion(baseRotation),
          toothCount = 5,
          gape = radius * 1.5,
          toothWidth = radius * 0.34,
          toothColor = [250, 250, 244];
        kit.spawn(15, (progress) => {
          const gap = gape * (1 - easeOut(Math.min(1, progress * 2.4))),
            alpha = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1;
          for (let i = 0; i < toothCount; i++) {
            const offset = (i - (toothCount - 1) / 2) * toothWidth * 1.05,
              toothHeight = radius * (0.62 - 0.1 * Math.abs(i - (toothCount - 1) / 2));
            (kit.spike(
              contact
                .clone()
                .addScaledVector(across, offset)
                .add(vec3(0, gap + toothHeight, 0)),
              toothHeight,
              toothWidth,
              toothColor,
              alpha,
              {
                dir: vec3(0, -1, 0),
              },
            ),
              kit.spike(
                contact
                  .clone()
                  .addScaledVector(across, offset + toothWidth * 0.5)
                  .add(vec3(0, -gap - toothHeight, 0)),
                toothHeight,
                toothWidth,
                toothColor,
                alpha,
                {
                  dir: vec3(0, 1, 0),
                },
              ));
          }
          kit.glow(contact, radius * 1.6, palette[0], 0.5 * alpha);
        });
      } else if (kind === 'thrust') {
        // A spike pointing at the target stabs in from 40 × scale units back, with a fading streak behind it.
        const start = contact.clone().addScaledVector(dir, -40 * scale);
        kit.spawn(8, (progress) => {
          const tip = start.clone().lerp(contact, easeOut(progress * 1.3));
          (kit.spike(tip.clone().addScaledVector(dir, -16 * scale), 22 * scale, 6 * scale, palette[2], 1 - progress * progress, {
            dir: dir,
            add: true,
          }),
            kit.bar(start, tip, 2.4 * scale, palette[1], 0.5 * (1 - progress), true));
        });
      }
      if (
        (after(kit, kind === 'fist' || kind === 'thrust' ? 5 : kind === 'bite' ? 6 : 1, () =>
          impact(kit, contact, palette, scale * (opts.power || 1), dir),
        ),
        opts.extra)
      )
        try {
          opts.extra(use, kit, hit, contact, dir, palette);
        } catch {}
    },
  });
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
  // Board points as the 2D view draws them (y moved up by height): the user's upper body and the target's body centre.
  const fromX = user.x,
    fromY = user.y - (user.z || 0) - (user.bodyH || 30) * 0.6,
    toX = target.x,
    toY = target.y - (target.z || 0) - (target.bodyH || 30) * 0.5,
    distance = Math.hypot(toX - fromX, toY - fromY) || 1,
    dirX = (toX - fromX) / distance,
    dirY = (toY - fromY) / distance;
  // reach: the furthest distance along the line covered by the 2D visuals. Every big blob counts as evidence, even one away
  // from the line (only its corners near the line extend reach).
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
  // Particles within 30 px of the line and past the user's radius + 8 count as near, and as fast when they move 2.4+ px a frame.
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
  // The 3D end runs from the start toward the target's body, the same share of the way as on the board.
  return {
    p0: start,
    p1: start.clone().lerp(kit.body(target), Math.min(1, (end - startOffset) / Math.max(1, distance - startOffset))),
  };
}
/**
 * Draws one frame of a beam from from to to (skipped under 2 units long): glows at both ends (the far one flickers), a body
 * by opts.style, and every 4th frame a few cubes bursting back from the far end. alpha fades the ends and the ray's bars.
 * opts.w is the width (default 5). Styles: 'ray' (default: three bars, a hot core in a main sheath, with cubes spiralling
 * along it), 'bolt' (three jagged bolts that change shape every 2 frames), 'stream' (a flow of cubes, mixing main and light,
 * that widens toward the far end, over a thin hot core), 'pulse' (balls travelling along a thin bar, each with four cubes
 * around it), 'wind' (thin slivers spiralling along it) and 'fire' (only a row of glows). Any other style draws just the ends
 * and the bursts. seed fixes the stream's random sizes and the bolt shapes.
 */
function drawBeam(kit, opts, palette, from, to, frame, seed, alpha = 1) {
  const dir = to.clone().sub(from),
    length = dir.length();
  if (length < 2) return;
  dir.multiplyScalar(1 / length);
  const side = vec3().crossVectors(dir, Y_AXIS);
  (side.lengthSq() < 0.01 && side.set(1, 0, 0), side.normalize());
  const up = vec3().crossVectors(dir, side),
    // The point along units down the beam, radius out from its axis at angle (radians) around it.
    around = (along, angle, radius, out = vec3()) =>
      out
        .copy(from)
        .addScaledVector(dir, along)
        .addScaledVector(side, Math.cos(angle) * radius)
        .addScaledVector(up, Math.sin(angle) * radius),
    style = opts.style || 'ray',
    width = opts.w || 5,
    flicker = 0.85 + 0.15 * Math.sin(frame * 1.3);
  if (
    (kit.glow(from, width * 2.4, palette[1], 0.8 * alpha), kit.glow(to, width * 3.2 * flicker, palette[1], 0.85 * alpha), style === 'ray')
  ) {
    (kit.bar(from, to, width * 0.5 * flicker, palette[2], alpha, true),
      kit.bar(from, to, width * flicker, palette[0], 0.55 * alpha, true),
      kit.bar(from, to, width * 1.7, palette[0], 0.16 * alpha, true));
    for (let i = 0, count = Math.ceil(length / 11); i < count; i++) {
      const along = (i * 11 + frame * 3.4) % length;
      kit.box(around(along, i * 1.9 + frame * 0.33, width * 1.05), width * 0.34, palette[1], 0.95, {
        add: true,
        yaw: frame * 0.2 + i,
      });
    }
    for (let along = 10; along < length; along += 16) kit.glow(around(along, 0, 0), width * 1.7, palette[0], 0.3);
  } else if (style === 'bolt') {
    const boltSeed = seed + Math.floor(frame / 2) * 37;
    (kit.bolt(from, to, width * 0.42, palette[2], 1, boltSeed, width * 1.5, Math.max(4, Math.round(length / 13))),
      kit.bolt(from, to, width * 0.26, palette[0], 0.9, boltSeed + 5, width * 2.6, Math.max(4, Math.round(length / 17))),
      kit.bolt(from, to, width * 0.2, palette[1], 0.7, boltSeed + 9, width * 3.4, Math.max(3, Math.round(length / 22))));
    for (let along = 8; along < length; along += 20) kit.glow(around(along, 0, 0), width * 1.9, palette[0], 0.3);
  } else if (style === 'stream') {
    for (let i = 0, count = Math.ceil(length / 4.2); i < count; i++) {
      const along = (i * 4.2 + frame * 4.6) % length,
        share = along / length,
        radius = width * 0.55 * (0.3 + share) * kit.rnd(seed, i);
      kit.box(
        around(along, i * 2.4 + frame * 0.2, radius),
        width * (0.42 + 0.5 * share) * (0.7 + 0.5 * kit.rnd(seed, i + 500)),
        mixColor(palette[0], palette[1], kit.rnd(seed, i + 900)),
        0.95,
        {
          yaw: i,
        },
      );
    }
    kit.bar(from, to, width * 0.36, palette[2], 0.5, true);
  } else if (style === 'pulse') {
    kit.bar(from, to, width * 0.3, palette[1], 0.6, true);
    for (let i = 0, count = Math.ceil(length / 20); i < count; i++) {
      const along = (i * 20 + frame * 3.6) % length,
        share = along / length,
        centre = around(along, 0, 0);
      (kit.ball(centre, width * (0.7 + 0.5 * share), palette[0], 0.9, {
        yaw: frame * 0.2 + i,
      }),
        kit.ball(centre, width * (0.4 + 0.3 * share), palette[2], 0.8, {
          add: true,
        }));
      for (let j = 0; j < 4; j++)
        kit.box(around(along, j * 1.57 + frame * 0.4 + i, width * (1.3 + 0.5 * share)), width * 0.3, palette[1], 0.9, {
          add: true,
        });
    }
  } else if (style === 'wind')
    for (let i = 0, count = Math.ceil(length / 3.2); i < count; i++) {
      const along = (i * 3.2 + frame * 5) % length,
        share = along / length;
      kit.box(
        around(along, i * 0.55 + frame * 0.35, width * (0.5 + 1.1 * share)),
        [width * 0.5, width * 0.16, width * 0.16],
        i % 3 ? palette[1] : palette[2],
        0.6 + 0.3 * (1 - share),
        {
          add: true,
          yaw: i * 0.55,
        },
      );
    }
  else if (style === 'fire')
    for (let along = 6; along < length; along += 13) kit.glow(around(along, 0, 0), width * (1.6 + (1.4 * along) / length), palette[0], 0.3);
  frame % 4 === 0 &&
    kit.burst(to, 3, 1.5, [palette[1], palette[2], palette[0]], 14, {
      size: width * 0.34,
      add: true,
      dir: dir.clone().negate(),
      spread: 1.2,
    });
}
/**
 * A beam laid over the move's own 2D beam or stream of projectiles (track is on, so segment can read them). Until the beam is
 * first seen, a charge at the user's head: a growing glow and five cubes circling in. Then each frame it draws drawBeam along
 * segment's span and notes the frame in data.seen. A hit with no beam drawn in the last 8 frames gets a stand-in beam from the
 * user's head to the target's body that fades over 12 frames. Every hit: a flash on the target, a burst on even hits.
 * opts: style and w (see drawBeam); keepParticles (false hides the move's own 2D particles); onHit(use, kit, hit, palette)
 * after each hit (errors are ignored); colors / type.
 */
const beam = (opts = {}) => ({
  track: true,
  hideParticles: opts.keepParticles === false ? () => true : null,
  frame(use, kit) {
    const palette = paletteFor(opts, use),
      span = segment(use, kit),
      // (width is not used here; drawBeam reads opts.w itself.)
      width = opts.w || 5,
      frame = kit.frame,
      data = use.data;
    if (!span) {
      if (use.live && !data.fired) {
        const head = kit.head(use.f),
          charge = Math.min(1, use.age / 20);
        kit.glow(head, 6 + 10 * charge, palette[1], 0.5 + 0.3 * charge);
        for (let i = 0; i < 5; i++) {
          const angle = i * 1.3 + frame * 0.25,
            radius = 14 - 10 * ((frame * 0.06 + i * 0.2) % 1);
          kit.box(
            head.clone().add(vec3(Math.cos(angle) * radius, Math.sin(angle * 1.3) * radius * 0.6, Math.sin(angle) * radius)),
            1.6,
            palette[2],
            0.9,
            {
              add: true,
            },
          );
        }
      }
      return;
    }
    ((data.fired = true), (data.seen = frame), drawBeam(kit, opts, palette, span.p0, span.p1, frame, use.seed, 1));
  },
  hit(use, kit, hit) {
    const palette = paletteFor(opts, use),
      body = kit.body(hit.t),
      data = use.data;
    if (!(kit.frame - (data.seen ?? -99) < 8)) {
      data.fired = true;
      const user = use.f,
        target = hit.t;
      kit.spawn(12, (progress, age, seed) =>
        drawBeam(kit, opts, palette, kit.head(user), kit.body(target), kit.frame, seed, 1 - progress * progress),
      );
    }
    if (
      (kit.flash(body, 20, palette[1], 8, 0.8),
      hit.n % 2 === 0 &&
        kit.burst(body, 6, 2, [palette[0], palette[1]], 18, {
          size: 2,
          add: opts.style !== 'stream',
        }),
      opts.onHit)
    )
      try {
        opts.onHit(use, kit, hit, palette);
      } catch {}
  },
});
/**
 * Finds the move's 2D projectile among use.blobs / use.parts (the def needs track) and returns its board point { x, y } (y as
 * drawn, moved up by height), or null. State in use.data: v (the visual followed), last (the last point returned), lost
 * (calls in a row without one). It keeps to the same visual while it is drawn; else it takes the blob nearest the last point
 * (at first the user's body) among those 5–96 px across and roughly round (short side at least 0.42 of the long one), but not
 * one more than 80 px from a last point. With no blob, the mean of the young particles (2 frames old or less, not rings),
 * if it is within 70 px of the last point.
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
 * A projectile that rides on the move's own 2D projectile (found by focus; track is on). It charges (growing from 0.35 to full
 * size over 16 frames, with cubes spiralling in) until the 2D projectile is more than the user's radius + 18 px from the
 * user's body, then flies, leaving a trail of shrinking cubes. If the projectile is lost for more than 6 frames in flight,
 * it bursts where it was last seen. Each hit: an impact on the target (thrown away from the user) and the orb is done, or
 * with opts.multi it starts looking for the next projectile.
 * opts: r (radius, default 6); shape ('ball' (default), 'rock', 'blade' (an arc spinning upright along the path), 'ring' (a
 * ring facing the way it flies) or a pixel shape name for voxels, spinning along the path); spin (turn per frame of blade
 * and voxel shapes); trail (false: none); burst (impact scale, default 1.3); multi; onHit(use, kit, hit, palette, body)
 * after each hit (errors are ignored); colors / type. State in use.data: st ('charge', 'fly' or 'done'), pos, and focus's.
 */
const orb = (opts = {}) => ({
    track: true,
    frame(use, kit) {
      const data = use.data,
        palette = paletteFor(opts, use),
        user = use.f,
        frame = kit.frame,
        radius = opts.r || 6;
      if (data.st === 'done') return;
      const spot = focus(use);
      if (!spot) {
        data.st === 'fly' && data.lost > 6 && data.pos && (impact(kit, data.pos, palette, 0.7), (data.st = 'done'));
        return;
      }
      // Follows the 2D point closely (70% of the way each frame) to smooth out jumps.
      const point = kit.lift(spot.x, spot.y);
      data.pos = data.pos ? data.pos.lerp(point, 0.7) : point;
      const pos = data.pos;
      (data.st || (data.st = 'charge'),
        data.st === 'charge' &&
          Math.hypot(spot.x - user.x, spot.y - (user.y - (user.bodyH || 30) * 0.5)) > (user.radius || 12) + 18 &&
          (data.st = 'fly'));
      const grow = data.st === 'charge' ? 0.35 + 0.65 * Math.min(1, use.age / 16) : 1,
        size = radius * grow,
        shape = opts.shape || 'ball',
        dir = aim(kit, use);
      if (shape === 'ball') {
        (kit.ball(pos, size, palette[0], 1, {
          yaw: frame * 0.25,
        }),
          kit.ball(pos, size * 0.62, palette[2], 0.9, {
            add: true,
            yaw: -frame * 0.3,
          }));
        for (let i = 0; i < 3; i++) {
          const angle = frame * 0.3 + i * 2.1;
          kit.box(
            pos.clone().add(vec3(Math.cos(angle) * size * 1.5, Math.sin(angle * 0.7 + i) * size * 0.8, Math.sin(angle) * size * 1.5)),
            size * 0.3,
            palette[1],
            0.95,
            {
              add: true,
            },
          );
        }
      } else if (shape === 'rock')
        (kit.ball(pos, size, palette[0], 1, {
          yaw: frame * 0.2,
          pitch: frame * 0.13,
        }),
          kit.box(pos.clone().add(vec3(size * 0.5, size * 0.4, 0)), size * 0.7, palette[3], 1, {
            yaw: frame * 0.2,
          }),
          kit.box(pos.clone().add(vec3(-size * 0.4, -size * 0.3, size * 0.4)), size * 0.6, palette[1], 1, {
            yaw: -frame * 0.2,
          }));
      else if (shape === 'blade') {
        const rotation = roll(facing(perp(dir)), frame * (opts.spin ?? 0.5));
        (kit.arc(pos, rotation, size, -1.3, 1.3, size * 0.55, palette[2], 1, true, 9),
          kit.arc(pos, rotation, size * 0.8, -1.2, 1.2, size * 0.4, palette[0], 0.9, true, 7));
      } else if (shape === 'ring') {
        const rotation = facing(dir);
        (kit.arc(pos, rotation, size, 0, Math.PI * 2, size * 0.3, palette[1], 1, true, 12, false),
          kit.arc(pos, rotation, size * 0.6, 0, Math.PI * 2, size * 0.2, palette[2], 0.8, true, 8, false));
      } else {
        const rotation = roll(facing(perp(dir)), frame * (opts.spin ?? 0.45));
        (kit.voxels(shape, pos, size * 0.5, rotation, palette[0], 1, false, 1),
          kit.voxels(shape, pos, size * 0.34, rotation, palette[2], 0.9, true, 1.6));
      }
      if ((kit.glow(pos, size * 2.8, palette[1], shape === 'rock' ? 0.2 : 0.6), data.st === 'charge'))
        for (let i = 0; i < 6; i++) {
          const angle = i * 1.05 + frame * 0.2,
            distance = size * (3.2 - 2.4 * ((frame * 0.07 + i * 0.17) % 1));
          kit.box(
            pos.clone().add(vec3(Math.cos(angle) * distance, Math.sin(angle * 1.4) * distance * 0.5, Math.sin(angle) * distance)),
            1.5,
            palette[2],
            0.9,
            {
              add: shape !== 'rock',
            },
          );
        }
      else if (opts.trail !== false) {
        // In flight: each frame leaves a cube that shrinks and fades over 13 frames.
        const trailPos = pos.clone(),
          trailColor = palette[frame % 2 ? 1 : 0],
          isAdditive = shape !== 'rock';
        kit.spawn(13, (progress) =>
          kit.box(trailPos, size * 0.8 * (1 - progress), trailColor, 0.8 * (1 - progress), {
            add: isAdditive,
            yaw: progress * 3,
          }),
        );
      }
    },
    hit(use, kit, hit) {
      const data = use.data,
        palette = paletteFor(opts, use),
        body = kit.body(hit.t),
        burstScale = opts.burst || 1.3;
      if (
        (impact(
          kit,
          body,
          palette,
          burstScale,
          aim(kit, {
            f: use.f,
            t: hit.t,
          }),
        ),
        opts.shape === 'rock' && kit.puffs(body, 5, 4, [150, 130, 100], 30, 8),
        opts.onHit)
      )
        try {
          opts.onHit(use, kit, hit, palette, body);
        } catch {}
      // multi: forget the projectile so the next one is picked up and charges again.
      opts.multi ? ((data.v = null), (data.last = null), (data.pos = null), (data.st = null)) : (data.st = 'done');
    },
  }),
  /**
   * A quake spreading from the user. While the move charges, a ring at the user's feet widens over 24 frames. On the first
   * hit: three shock rings 5 frames apart out to opts.R (default: 50 past the target, at least 120), five waves of rock
   * spikes 3 frames apart over ever wider discs with dust puffs on their edge, and a burst of rock cubes at the user's feet.
   * Every hit: spikes and a burst of cubes under the target, and a flash on it.
   * opts: R (reach); colors / type. Rocks use the main, dark and light colours.
   */
  quake = (opts = {}) => ({
    hit(use, kit, hit) {
      const data = use.data,
        palette = paletteFor(opts, use),
        rockColors = [palette[0], palette[3], palette[1]];
      if (!data.fired) {
        data.fired = true;
        const feet = kit.feet(use.f);
        feet.y = 0;
        const reach = opts.R || Math.max(120, Math.hypot(use.t.x - use.f.x, use.t.y - use.f.y) + 50);
        for (let i = 0; i < 3; i++) after(kit, i * 5, () => kit.shock(feet.clone().setY(0.8), 8, reach, palette[1], 26, 5, false));
        // Wave i: 5 + 3i spikes of base height 12–22, within a radius from 22 (first wave) out to reach - 8 (last).
        for (let i = 0; i < 5; i++) {
          const ringRadius = 22 + ((reach - 30) * i) / 4;
          after(kit, 1 + i * 3, () => {
            kit.spikes(feet, 5 + i * 3, ringRadius, 12 + 5 * (i % 3), rockColors, 44, {
              ring: true,
              lean: 1.4,
            });
            for (let j = 0; j < 3; j++) {
              const angle = kit.rnd(use.seed, i * 7 + j) * 6.283;
              kit.puffs(vec3(feet.x + Math.cos(angle) * ringRadius, 2, feet.z + Math.sin(angle) * ringRadius), 3, 4.5, palette[1], 34, 9);
            }
          });
        }
        kit.burst(feet.clone().setY(2), 22, 4.2, rockColors, 40, {
          size: 3.4,
          up: 1.1,
          grav: 0.2,
        });
      }
      const targetFeet = kit.feet(hit.t);
      (kit.spikes(targetFeet, 6, (hit.t.radius || 12) * 1.3, kit.H(hit.t) * 0.7, rockColors, 40, {
        lean: 0.8,
      }),
        kit.burst(targetFeet.clone().setY(4), 10, 3, rockColors, 30, {
          size: 3,
          up: 0.9,
        }),
        kit.flash(kit.body(hit.t), 26, palette[1], 9, 0.7));
    },
    frame(use, kit) {
      if (use.live && !use.data.fired) {
        const feet = kit.feet(use.f),
          charge = Math.min(1, use.age / 24),
          palette = paletteFor(opts, use);
        kit.ring(feet.setY(0.8), 10 + 14 * charge, 2.5, palette[1], 0.6, false);
      }
    },
  }),
  /**
   * Spikes bursting up under the target. Before the first hit (unless opts.pre is false) a ring at the target's feet widens
   * and fades every 20 frames. Each hit: a cluster of spikes under the target, a burst of cubes, a flash, a shock ring and
   * dust puffs.
   * opts: n (spikes, default 7); h (spike height in target heights, default 1.25); wide (spike width per height); add (true:
   * additive spikes and burst; false: solid rings); dust (false: no puffs); cols (colours of spikes and burst, default main,
   * light and dark); pre; colors / type.
   */
  erupt = (opts = {}) => ({
    frame(use, kit) {
      if (use.live && !use.hits.length && opts.pre !== false) {
        const palette = paletteFor(opts, use),
          feet = kit.feet(use.t).setY(0.8),
          phase = (use.age * 0.05) % 1;
        kit.ring(feet, (use.t.radius || 12) * (0.6 + 1.2 * phase), 2.5, palette[1], 0.7 * (1 - phase), opts.add !== false);
      }
    },
    hit(use, kit, hit) {
      const palette = paletteFor(opts, use),
        colors = opts.cols || [palette[0], palette[1], palette[3]],
        feet = kit.feet(hit.t),
        height = kit.H(hit.t);
      (kit.spikes(feet, opts.n || 7, (hit.t.radius || 12) * 1.25, height * (opts.h || 1.25), colors, 46, {
        lean: 0.7,
        wide: opts.wide,
        add: opts.add,
      }),
        kit.burst(feet.clone().setY(height * 0.4), 12, 3, colors, 30, {
          size: 2.8,
          up: 1,
          add: opts.add,
        }),
        kit.flash(kit.body(hit.t), 26, palette[1], 9, 0.75),
        kit.shock(feet.clone().setY(0.8), 6, 40, palette[1], 18, 3, opts.add !== false),
        opts.dust !== false && kit.puffs(feet.clone().setY(3), 5, 5, mixColor(palette[0], [200, 190, 170], 0.5), 32, 12));
    },
  }),
  /**
   * A swirl of bits in a cylinder around the target (it stays where the target last stood once the move ends, and fades
   * over 24 frames). The bits circle and fall (or rise, with a positive opts.fall), wrapping round in height; every 4th one
   * instead streams low from the user's feet to the target's. A soft glow fills the middle. Each hit: a flash, ice
   * spikes or a fire pillar by opts.onHit, and a small burst.
   * opts: R (radius, default 46); H (height, default 64); n (bits, default 70); spin (turn per frame, default 0.07); fall
   * (height per frame, default -0.9); size (default 2.2); shape ('bar': long thin bits along their circle, else cubes); add
   * (false: solid bits); cols (bit colours, default light, hot and main); onHit ('ice' or 'fire'); colors / type.
   */
  storm = (opts = {}) => ({
    frame(use, kit) {
      const palette = paletteFor(opts, use),
        colors = opts.cols || [palette[1], palette[2], palette[0]],
        frame = kit.frame,
        data = use.data,
        fadeOut = use.live ? 0 : (frame - use.ended) / 24;
      if (fadeOut >= 1) return;
      const alpha = Math.min(1, use.age / 14) * (1 - fadeOut),
        centre = (data.c = (use.live ? kit.feet(use.t) : data.c) || kit.feet(use.t)),
        radius = opts.R || 46,
        height = opts.H || 64,
        count = opts.n || 70,
        dir = aim(kit, use),
        userFeet = kit.feet(use.f);
      // Three fixed random numbers per bit: rndRadius (its distance out, fall speed and stream phase), rndHeight (its start
      // height and stream side offset) and rndSize (its spin speed, stream height and size).
      for (let i = 0; i < count; i++) {
        const rndRadius = kit.rnd(use.seed, i * 3),
          rndHeight = kit.rnd(use.seed, i * 3 + 1),
          rndSize = kit.rnd(use.seed, i * 3 + 2),
          angle = i * 2.4 + frame * (opts.spin ?? 0.07) * (0.6 + rndSize),
          distance = radius * (0.2 + 0.8 * rndRadius);
        let y = (rndHeight * height + frame * (opts.fall ?? -0.9) * (0.6 + rndRadius)) % height;
        y < 0 && (y += height);
        const pos = vec3(centre.x + Math.cos(angle) * distance, y, centre.z + Math.sin(angle) * distance);
        if (i % 4 === 0) {
          const progress = (frame * 0.03 + rndRadius) % 1;
          pos.set(
            userFeet.x + (centre.x - userFeet.x) * progress + dir.z * (rndHeight - 0.5) * radius,
            6 + rndSize * height * 0.6,
            userFeet.z + (centre.z - userFeet.z) * progress - dir.x * (rndHeight - 0.5) * radius,
          );
        }
        const size = (opts.size || 2.2) * (0.5 + rndSize);
        opts.shape === 'bar'
          ? kit.box(pos, [size * 2.4, size * 0.4, size * 0.4], colors[i % colors.length], alpha * 0.9, {
              add: opts.add !== false,
              yaw: angle + 1.57,
            })
          : kit.box(pos, size, colors[i % colors.length], alpha * 0.9, {
              add: opts.add !== false,
              yaw: angle + frame * 0.1,
            });
      }
      kit.glow(centre.clone().setY(height * 0.4), radius * 1.3, palette[0], 0.22 * alpha);
    },
    hit(use, kit, hit) {
      const palette = paletteFor(opts, use),
        body = kit.body(hit.t);
      (kit.flash(body, 24, palette[1], 8, 0.7),
        opts.onHit === 'ice'
          ? kit.spikes(kit.feet(hit.t), 5, (hit.t.radius || 12) * 1.2, kit.H(hit.t) * 0.8, [palette[1], palette[2], palette[0]], 50, {
              add: false,
              lean: 1.1,
            })
          : opts.onHit === 'fire' && kit.pillar(kit.feet(hit.t), 12, kit.H(hit.t) * 1.6, palette[0], 20),
        kit.burst(body, 7, 2.2, [palette[1], palette[2]], 20, {
          size: 2,
          add: true,
        }));
    },
  }),
  /**
   * Something from the sky onto the target. Before the first hit, a spinning cube glows above the user's head and a ring
   * closes in on the target's feet. Each hit, by opts.kind:
   *   'bolt' (default): lightning from 300 up for 10 frames (re-jagged every 2 frames), an impact, a shock ring and a pillar.
   *   'light': two pillars of light 220 high, an impact and a shock ring.
   *   anything else: opts.n objects (default 3 for 'rocks', else 1) fall from high up toward -x onto the target, speeding up,
   *   with a streak behind. They start together, each 30 higher and 3 frames slower than the one before, and each lands
   *   with an impact and dust (none for 'star'). 'rocks' are tumbling rocks, 'star' a pixel star, any other kind a dark ball
   *   in a glowing shell; 'meteor' also raises spikes at the target's feet as each one lands.
   * opts: kind; size (scales it all, default 1); n; colors / type.
   */
  sky = (opts = {}) => ({
    frame(use, kit) {
      if (use.live && !use.hits.length) {
        const palette = paletteFor(opts, use),
          above = kit.head(use.f).add(vec3(0, 8, 0)),
          charge = Math.min(1, use.age / 22);
        (kit.glow(above, 5 + 8 * charge, palette[1], 0.6),
          kit.box(above, 2 + 2 * charge, palette[2], 0.9, {
            add: true,
            yaw: use.age * 0.3,
          }));
        const targetFeet = kit.feet(use.t).setY(0.8),
          phase = (use.age * 0.045) % 1;
        kit.ring(targetFeet, (use.t.radius || 12) * (2 - 1.2 * phase), 2, palette[1], 0.6 * phase);
      }
    },
    hit(use, kit, hit) {
      const palette = paletteFor(opts, use),
        target = hit.t,
        feet = kit.feet(target),
        body = kit.body(target),
        kind = opts.kind || 'bolt',
        size = opts.size || 1,
        seed = use.seed + hit.n * 53;
      if (kind === 'bolt') {
        const top = feet.clone().add(vec3(kit.srnd(seed, 1) * 40, 300, kit.srnd(seed, 2) * 30));
        (kit.spawn(10, (progress, age) => {
          const boltSeed = seed + Math.floor(age / 2) * 17,
            alpha = 1 - progress * progress;
          (kit.bolt(top, feet, 3.4 * size, palette[2], alpha, boltSeed, 16, 11),
            kit.bolt(top, feet, 2 * size, palette[0], alpha, boltSeed + 3, 26, 9),
            kit.bolt(top, body, 1.4 * size, palette[1], alpha * 0.8, boltSeed + 6, 34, 8),
            kit.glow(body, 40 * size, palette[1], 0.7 * alpha));
        }),
          impact(kit, body, palette, 1.3 * size),
          kit.shock(feet.clone().setY(0.8), 8, 60 * size, palette[2], 18, 4),
          kit.pillar(feet, 9 * size, 120, palette[1], 12));
      } else if (kind === 'light')
        (kit.pillar(feet, 16 * size, 220, palette[1], 26),
          kit.pillar(feet, 8 * size, 220, palette[2], 22),
          impact(kit, body, palette, 1.3 * size),
          kit.shock(feet.clone().setY(0.8), 8, 56 * size, palette[1], 22, 4));
      else {
        const count = opts.n || (kind === 'rocks' ? 3 : 1);
        for (let i = 0; i < count; i++) {
          const start = body.clone().add(vec3(-70 + kit.srnd(seed, i * 3) * 50, 190 + i * 30, kit.srnd(seed, i * 3 + 1) * 60)),
            landing = feet
              .clone()
              .add(vec3(kit.srnd(seed, i * 3 + 2) * 10 * (count - 1), kit.H(target) * 0.4, kit.srnd(seed, i * 3 + 4) * 10 * (count - 1))),
            objectSize = (kind === 'rocks' ? 7 : 9) * size,
            fallFrames = 7 + i * 3;
          (kit.spawn(fallFrames, (progress, age) => {
            const pos = start.clone().lerp(landing, progress * progress);
            (kind === 'rocks'
              ? (kit.ball(pos, objectSize, palette[0], 1, {
                  yaw: age * 0.4,
                  pitch: age * 0.3,
                }),
                kit.box(pos, objectSize * 1.1, palette[3], 1, {
                  yaw: age * 0.3,
                }))
              : kind === 'star'
                ? (kit.voxels('star', pos, objectSize * 0.4, null, palette[1], 1, true, 2), kit.glow(pos, objectSize * 3, palette[1], 0.7))
                : (kit.ball(pos, objectSize, palette[3], 1, {
                    yaw: age * 0.4,
                  }),
                  kit.ball(pos, objectSize * 1.25, palette[0], 0.5, {
                    add: true,
                  }),
                  kit.glow(pos, objectSize * 3, palette[1], 0.7)),
              kit.bar(start.clone().lerp(landing, Math.max(0, progress * progress - 0.25)), pos, objectSize * 0.9, palette[1], 0.5, true));
          }),
            after(kit, fallFrames, () => {
              (impact(kit, landing, palette, (kind === 'rocks' ? 0.9 : 1.6) * size),
                kind !== 'star' && kit.puffs(landing, 5, 5, kind === 'rocks' ? [150, 130, 100] : palette[3], 34, 12),
                kind === 'meteor' &&
                  kit.spikes(feet, 6, 22 * size, 16, [palette[3], palette[0]], 44, {
                    lean: 1.6,
                  }));
            }));
        }
      }
    },
  }),
  /**
   * A stat change on the user. While the move runs (and 16 frames after, fading): opts.n pixel shapes (default 4; only with
   * opts.shape) orbit the user, bobbing and turned along their orbit; three rings climb the body, narrowing and fading;
   * a soft glow; six small cubes rise around it. When the move ends: a flash, a shock ring at the feet and, unless
   * opts.arrows is false, three arrows in a V that rise for 28 frames (or, with arrows 'down', blue ones that sink, upside
   * down).
   * opts: shape; n; px (scales the shapes' cubes); rings (false: none); arrows (false or 'down'); colors / type.
   */
  buff = (opts = {}) => ({
    frame(use, kit) {
      const frame = kit.frame,
        user = use.f,
        fadeOut = use.live ? 0 : (frame - use.ended) / 16;
      if (fadeOut >= 1) return;
      const palette = paletteFor(opts, use),
        body = kit.body(user),
        height = kit.H(user),
        radius = (user.radius || 12) * 1.5 + 6,
        alpha = Math.min(1, use.age / 10) * (1 - fadeOut),
        count = opts.n || 4;
      if (opts.shape)
        for (let i = 0; i < count; i++) {
          const angle = use.age * 0.17 + (i * Math.PI * 2) / count,
            pos = vec3(
              body.x + Math.cos(angle) * radius,
              body.y + Math.sin(use.age * 0.11 + i * 1.7) * height * 0.16,
              body.z + Math.sin(angle) * radius,
            ),
            rotation = new THREE.Quaternion().setFromAxisAngle(Y_AXIS, -angle + Math.PI / 2);
          (kit.voxels(opts.shape, pos, Math.max(1.3, height * 0.045) * (opts.px || 1), rotation, palette[1], alpha, false, 1),
            kit.voxels(opts.shape, pos, Math.max(1, height * 0.03) * (opts.px || 1), rotation, palette[2], alpha * 0.8, true, 1.8));
        }
      if (opts.rings !== false)
        for (let i = 0; i < 3; i++) {
          const rise = (use.age * 1.3 + (i * height) / 3) % height;
          kit.ring(
            vec3(body.x, Math.max(0, user.z || 0) + rise, body.z),
            radius * (0.95 - (0.25 * rise) / height),
            2.2,
            palette[1],
            alpha * 0.85 * (1 - rise / height),
          );
        }
      kit.glow(body, radius * 1.7, palette[0], 0.3 * alpha);
      for (let i = 0; i < 6; i++) {
        const random = kit.rnd(use.seed, i),
          rise = (use.age * (0.8 + random) + random * height) % (height * 1.2),
          angle = i * 1.9 + use.age * 0.05;
        kit.box(
          vec3(body.x + Math.cos(angle) * radius * 0.8, Math.max(0, user.z || 0) + rise, body.z + Math.sin(angle) * radius * 0.8),
          1.4,
          palette[2],
          alpha * (1 - rise / (height * 1.2)),
          {
            add: true,
          },
        );
      }
    },
    end(use, kit) {
      const user = use.f,
        palette = paletteFor(opts, use),
        body = kit.body(user),
        height = kit.H(user);
      if (
        (kit.flash(body, 30, palette[1], 12, 0.8), kit.shock(kit.feet(user).setY(0.8), 6, 34, palette[1], 16, 3), opts.arrows !== false)
      ) {
        const isDown = opts.arrows === 'down',
          arrowColor = isDown ? [120, 160, 255] : palette[2];
        kit.spawn(28, (progress) => {
          for (let i = -1; i <= 1; i++) {
            const pos = vec3(
              body.x + i * 9,
              body.y + height * 0.2 + (isDown ? -1 : 1) * (height * 0.9 * easeOut(progress) - Math.abs(i) * 4),
              body.z + Math.abs(i) * 3,
            );
            kit.voxels(
              'arrow',
              pos,
              1.5,
              isDown ? new THREE.Quaternion().setFromAxisAngle(Z_AXIS, Math.PI) : null,
              arrowColor,
              1 - progress * progress,
              true,
              1,
            );
          }
        });
      }
    },
  }),
  /**
   * The user rushing in. While the move runs: a glow on the user (brighter while it moves more than 1.5 px a frame). Every
   * style but 'speed' adds a faint shell and six cubes circling the body; 'bolt' adds small sparks out of the body every
   * other frame and 'fire' small rising bursts. While moving: a fading box afterimage each frame and five speed lines
   * trailing behind (white for 'speed', else hot); 'drill' adds a spiral of cubes at the front. Each hit: an impact and a
   * shock ring on the side of the target facing the user; opts.slam adds ground shock rings, dust and a burst of earth.
   * opts: style ('speed' (default), 'bolt', 'fire', 'drill'); size (impact scale, default 1.5); slam;
   * onHit(use, kit, hit, palette, contact) after each hit (errors are ignored); colors / type. data.px / data.py keep the
   * user's last board position to measure its speed.
   */
  dash = (opts = {}) => ({
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        palette = paletteFor(opts, use),
        frame = kit.frame,
        body = kit.body(user),
        height = kit.H(user),
        radius = user.radius || 12,
        dx = user.x - (data.px ?? user.x),
        dy = user.y - (data.py ?? user.y),
        speed = Math.hypot(dx, dy);
      if (((data.px = user.x), (data.py = user.y), !use.live)) return;
      const style = opts.style || 'speed',
        isMoving = speed > 1.5,
        alpha = Math.min(1, use.age / 8);
      if ((kit.glow(body, radius * 2.6, palette[0], (isMoving ? 0.5 : 0.3) * alpha), style !== 'speed')) {
        kit.ball(body, [radius * 1.45, height * 0.72, radius * 1.45], palette[0], 0.2 * alpha, {
          add: true,
          yaw: frame * 0.2,
        });
        for (let i = 0; i < 6; i++) {
          const angle = i * 1.05 + frame * 0.3;
          kit.box(
            vec3(
              body.x + Math.cos(angle) * radius * 1.4,
              body.y + Math.sin(angle * 1.7 + i) * height * 0.4,
              body.z + Math.sin(angle) * radius * 1.4,
            ),
            2.2,
            palette[i % 2 ? 1 : 2],
            0.9 * alpha,
            {
              add: true,
              yaw: angle,
            },
          );
        }
      }
      if (style === 'bolt' && frame % 2 === 0)
        for (let i = 0; i < 2; i++) {
          const angle = kit.rnd(frame, i) * 6.283;
          kit.bolt(
            body,
            body.clone().add(vec3(Math.cos(angle) * radius * 2.2, kit.srnd(frame, i + 5) * height * 0.6, Math.sin(angle) * radius * 2.2)),
            1.2,
            palette[2],
            0.9,
            frame * 7 + i,
            4,
            4,
          );
        }
      if (
        (style === 'fire' &&
          frame % 2 === 0 &&
          kit.burst(body, 3, 1.4, [palette[0], palette[1], palette[2]], 16, {
            size: 2.6,
            add: true,
            up: 0.9,
            grav: -0.05,
          }),
        isMoving)
      ) {
        const dir = vec3(dx / speed, 0, dy / speed),
          side = perp(dir),
          ghostPos = body.clone(),
          ghostColor = palette[frame % 2 ? 0 : 1];
        kit.spawn(12, (progress) =>
          kit.box(
            ghostPos,
            [radius * 1.1 * (1 - progress), height * 0.6 * (1 - progress), radius * 1.1 * (1 - progress)],
            ghostColor,
            0.45 * (1 - progress),
            {
              add: true,
            },
          ),
        );
        for (let i = 0; i < 5; i++) {
          const sideOffset = kit.srnd(frame, i) * radius * 1.2,
            heightOffset = kit.srnd(frame, i + 9) * height * 0.4,
            lineLength = 14 + 22 * kit.rnd(frame, i + 20),
            lineStart = body
              .clone()
              .addScaledVector(side, sideOffset)
              .add(vec3(0, heightOffset, 0))
              .addScaledVector(dir, -radius);
          kit.bar(lineStart, lineStart.clone().addScaledVector(dir, -lineLength), 1.1, style === 'speed' ? WHITE : palette[2], 0.7, true);
        }
        if (style === 'drill')
          for (let i = 0; i < 8; i++) {
            const angle = i * 0.785 + frame * 0.6,
              spiralRadius = radius * (0.4 + i * 0.16);
            kit.box(
              body
                .clone()
                .addScaledVector(dir, radius * 1.2 - i * 2.4)
                .addScaledVector(side, Math.cos(angle) * spiralRadius)
                .add(vec3(0, Math.sin(angle) * spiralRadius, 0)),
              2.4,
              palette[1],
              0.9,
              {
                add: true,
              },
            );
          }
      }
    },
    hit(use, kit, hit) {
      const palette = paletteFor(opts, use),
        dir = aim(kit, {
          f: use.f,
          t: hit.t,
        }),
        contact = kit.body(hit.t).addScaledVector(dir, -(hit.t.radius || 12) * 0.7),
        scale = opts.size || 1.5;
      if ((impact(kit, contact, palette, scale), kit.shock(contact, 4, 30 * scale, palette[2], 14, 3), opts.slam)) {
        const targetFeet = kit.feet(hit.t).setY(0.8),
          groundColors = paletteOf('ground');
        for (let i = 0; i < 2; i++) after(kit, i * 4, () => kit.shock(targetFeet, 8, 46 * scale, groundColors[1], 20, 4, false));
        (kit.puffs(targetFeet.clone().setY(3), 8, 5, groundColors[1], 34, 20),
          kit.burst(targetFeet.clone().setY(3), 12, 3.4, [groundColors[0], groundColors[3], groundColors[1]], 32, {
            size: 3.2,
            up: 1.1,
          }));
      }
      if (opts.onHit)
        try {
          opts.onHit(use, kit, hit, palette, contact);
        } catch {}
    },
  }),
  /**
   * A wall of water rolling from the user toward the target, as far as the move's own 2D effects have reached (track is on).
   * Until those show up (and the front has gone 12), a ring pulses at the user's feet. The front then moves up to 7 units a
   * frame and never back, up to 60 past the target. The wall is 13 columns wide across opts.width, lower and further back at
   * the edges, bobbing, each a main front, a dark and a main layer behind it, and a foam cap; a third of the caps throw spray
   * each frame. It grows to full height over its first 40 units, is never lower than the user's height off the ground, and
   * sinks over 14 frames once the move ends. Each hit: a burst of water and foam and a flash on the target.
   * opts: width (default 130); height (default 34); foam (colour, default near white); colors / type. State in use.data:
   * from, dir, len (the path), d (the front's distance), out (frames since the end), done.
   */
  wave = (opts = {}) => ({
    track: true,
    frame(use, kit) {
      const data = use.data,
        palette = paletteFor(opts, use),
        frame = kit.frame,
        user = use.f;
      if (data.done) return;
      data.from ||
        ((data.from = kit.feet(user)),
        (data.dir = aim(kit, use)),
        (data.len = Math.hypot(use.t.x - user.x, use.t.y - user.y) + 60),
        (data.d = 0));
      const dir = data.dir,
        side = perp(dir);
      // How far along the path the user itself and its 2D effects are (board x, y against from.x, from.z), and how much of
      // them there is: particles past 10 count 1 each, big blobs (over 30 px) 4.
      let reach = (user.x - data.from.x) * dir.x + (user.y - data.from.z) * dir.z + (user.radius || 12),
        evidence = 0;
      for (const part of use.parts) {
        const along = (part.x - data.from.x) * dir.x + (part.y - data.from.z) * dir.z;
        (along > 10 && evidence++, along > reach && along < data.len + 40 && (reach = along));
      }
      for (const blob of use.blobs)
        if (Math.max(blob.w, blob.h) > 30) {
          evidence += 4;
          for (const edgeX of [blob.x0, blob.x1]) {
            const along = (edgeX - data.from.x) * dir.x + (blob.cy - data.from.z) * dir.z;
            along > reach && along < data.len + 40 && (reach = along);
          }
        }
      if (!use.live && ((data.out = (data.out || 0) + 1), data.out > 14)) {
        data.done = true;
        return;
      }
      if (evidence < 4 && data.d < 12) {
        if (use.live) {
          const feet = kit.feet(user),
            phase = (use.age * 0.05) % 1;
          kit.ring(feet.setY(0.8), 8 + 18 * phase, 3, palette[1], 0.7 * (1 - phase), false);
        }
        return;
      }
      data.d = Math.max(data.d, Math.min(data.len, data.d + 7, reach));
      const front = data.d,
        fade = 1 - (data.out || 0) / 14,
        width = opts.width || 130,
        userAltitude = Math.max(0, user.z || 0),
        waveHeight = Math.max((opts.height || 34) * Math.min(1, front / 40), userAltitude * 0.95) * fade,
        crest = data.from.clone().addScaledVector(dir, front),
        columns = 13,
        foam = opts.foam || [240, 250, 255],
        yaw = Math.atan2(-dir.z, dir.x);
      for (let i = 0; i < columns; i++) {
        const across = (i - (columns - 1) / 2) / ((columns - 1) / 2),
          columnWidth = width / columns,
          columnHeight = waveHeight * (1 - 0.45 * across * across) * (0.85 + 0.15 * Math.sin(frame * 0.4 + i * 1.3));
        if (columnHeight < 1) continue;
        const base = crest
          .clone()
          .addScaledVector(side, (across * width) / 2)
          .addScaledVector(dir, -Math.abs(across) * 16);
        if (
          (kit.box(base.clone().setY(columnHeight / 2), [10, columnHeight, columnWidth * 1.02], palette[0], 0.92 * fade, {
            yaw: yaw,
          }),
          kit.box(
            base
              .clone()
              .addScaledVector(dir, -10)
              .setY(columnHeight * 0.36),
            [12, columnHeight * 0.72, columnWidth * 1.02],
            palette[3],
            0.9 * fade,
            {
              yaw: yaw,
            },
          ),
          kit.box(
            base
              .clone()
              .addScaledVector(dir, -22)
              .setY(columnHeight * 0.2),
            [14, columnHeight * 0.4, columnWidth * 1.02],
            palette[0],
            0.85 * fade,
            {
              yaw: yaw,
            },
          ),
          kit.box(
            base
              .clone()
              .addScaledVector(dir, 4)
              .setY(columnHeight + 1.5),
            [7, 3.4, columnWidth * 0.9],
            foam,
            0.95 * fade,
            {
              yaw: yaw,
            },
          ),
          (frame + i) % 3 === 0)
        ) {
          const sprayFrom = base.clone().setY(columnHeight + 3);
          kit.spawn(12, (progress, age) =>
            kit.box(
              sprayFrom
                .clone()
                .add(vec3(0, age * 0.8, 0))
                .addScaledVector(dir, -age * 0.6),
              2.2 * (1 - progress),
              foam,
              0.9 * (1 - progress),
            ),
          );
        }
      }
    },
    hit(use, kit, hit) {
      const palette = paletteFor(opts, use),
        body = kit.body(hit.t);
      (kit.burst(body, 14, 3, [palette[0], palette[1], opts.foam || [240, 250, 255]], 30, {
        size: 2.8,
        up: 1,
      }),
        kit.flash(body, 24, palette[1], 9, 0.7));
    },
  }),
  /**
   * Small projectiles cast at the target, on a timer (it has no hit hook). For opts.delay frames a cube grows in a glow just
   * in front of the user (that point is kept from the first frame). Then opts.n projectiles leave from there 3 frames apart
   * and take opts.T frames to reach the target's body, arching up and weaving side to side. As they arrive, two rings close on
   * the target's body over 36 frames (with three shapes rising over its head, for a pixel shape). Nothing is drawn past
   * delay + T + 40 frames.
   * opts: delay (default 10); T (default 22); n (default 3); shape (a pixel shape name, 'ring' for a ring facing the way it
   * flies, else a ball); colors / type.
   */
  cast = (opts = {}) => ({
    frame(use, kit) {
      const palette = paletteFor(opts, use),
        frame = kit.frame,
        data = use.data,
        delay = opts.delay ?? 10,
        travel = opts.T || 22,
        from = (data.from ||= kit.front(use.f, 1.2)),
        count = opts.n || 3;
      if (use.age > delay + travel + 40) return;
      if (use.age < delay) {
        const charge = use.age / delay;
        (kit.glow(from, 5 + 6 * charge, palette[1], 0.6),
          kit.box(from, 1.5 + 2 * charge, palette[2], 0.9, {
            add: true,
            yaw: frame * 0.3,
          }));
        return;
      }
      const targetBody = kit.body(use.t);
      for (let i = 0; i < count; i++) {
        const progress = clamp01((use.age - delay - i * 3) / travel);
        if (progress <= 0 || progress >= 1) continue;
        const pos = from.clone().lerp(targetBody, progress);
        pos.y += Math.sin(progress * Math.PI) * 16;
        const side = perp(aim(kit, use));
        (pos.addScaledVector(side, Math.sin(progress * Math.PI * 2 + i * 2.1) * 8),
          opts.shape && opts.shape !== 'ring'
            ? (kit.voxels(opts.shape, pos, 1.5, new THREE.Quaternion().setFromAxisAngle(Y_AXIS, frame * 0.2 + i), palette[1], 1, false, 1),
              kit.glow(pos, 8, palette[0], 0.5))
            : opts.shape === 'ring'
              ? kit.arc(pos, facing(aim(kit, use)), 5 + 5 * progress, 0, 6.283, 1.6, palette[1], 0.9, true, 10, false)
              : (kit.ball(pos, 3, palette[0], 1, {
                  yaw: frame * 0.3,
                }),
                kit.ball(pos, 1.8, palette[2], 0.9, {
                  add: true,
                }),
                kit.glow(pos, 9, palette[1], 0.5)));
      }
      const sinceArrival = use.age - delay - travel;
      if (sinceArrival >= 0 && sinceArrival < 36) {
        const progress = sinceArrival / 36,
          radius = (use.t.radius || 12) * 1.4;
        for (let i = 0; i < 2; i++)
          kit.ring(
            vec3(targetBody.x, targetBody.y + (i ? 6 : -6) * (1 - progress), targetBody.z),
            radius * (0.7 + 0.5 * progress),
            2,
            palette[1],
            0.9 * (1 - progress),
          );
        if (opts.shape && opts.shape !== 'ring')
          for (let i = 0; i < 3; i++)
            kit.voxels(
              opts.shape,
              vec3(targetBody.x + (i - 1) * 9, targetBody.y + kit.H(use.t) * 0.5 + progress * 14 + (i % 2) * 4, targetBody.z),
              1.3,
              null,
              palette[1],
              1 - progress,
              true,
              1,
            );
      }
    },
  }),
  /**
   * A shield around the user while the move runs (gone at once when it ends): two faint shells turning opposite ways, a ring
   * at the feet and six flat plates circling at the shell's edge, turned outward. With opts.shape, that pixel shape also
   * stands just in front of the user, square to its facing.
   * opts: shape; colors / type.
   */
  shield = (opts = {}) => ({
    frame(use, kit) {
      if (!use.live) return;
      const palette = paletteFor(opts, use),
        user = use.f,
        body = kit.body(user),
        height = kit.H(user),
        radius = (user.radius || 12) * 1.7 + 4,
        frame = kit.frame,
        alpha = Math.min(1, use.age / 6);
      (kit.ball(body, [radius, height * 0.8, radius], palette[1], (0.2 + 0.05 * Math.sin(frame * 0.3)) * alpha, {
        add: true,
        yaw: frame * 0.04,
      }),
        kit.ball(body, [radius * 1.04, height * 0.83, radius * 1.04], palette[0], 0.1 * alpha, {
          add: true,
          yaw: -frame * 0.05,
        }),
        kit.ring(kit.feet(user).setY(0.8), radius, 2.5, palette[1], 0.8 * alpha));
      for (let i = 0; i < 6; i++) {
        const angle = i * 1.047 + frame * 0.03;
        kit.box(
          vec3(body.x + Math.cos(angle) * radius, body.y + Math.sin(frame * 0.08 + i) * height * 0.3, body.z + Math.sin(angle) * radius),
          [3.2, 3.2, 0.8],
          palette[2],
          0.85 * alpha,
          {
            add: true,
            yaw: -angle + 1.57,
          },
        );
      }
      opts.shape &&
        kit.voxels(
          opts.shape,
          body.clone().addScaledVector(kit.fwd(user), radius),
          height * 0.07,
          facing(kit.fwd(user).negate()),
          palette[2],
          0.7 * alpha,
          true,
          1,
        );
    },
  }),
  /**
   * A draining move: the def of opts.base (another builder, strike by default) built with the same opts, whose hit is
   * followed by a string of six orbs flying from the target's body (where it was hit) back to the user's body, each about 23
   * frames on the way, arching up and wobbling sideways.
   * opts: base; orb (the type whose palette colours the orbs, default 'grass'); the base builder's options.
   */
  drain = (opts = {}) => {
    const base = (opts.base || strike)(opts);
    return {
      ...base,
      hit(use, kit, hit) {
        base.hit?.(use, kit, hit);
        const orbColors = paletteOf(opts.orb || 'grass'),
          from = kit.body(hit.t),
          user = use.f;
        kit.spawn(34, (progress, age, seed) => {
          const to = kit.body(user);
          for (let i = 0; i < 6; i++) {
            const travel = clamp01(progress * 1.5 - i * 0.07);
            if (travel <= 0 || travel >= 1) continue;
            const pos = from.clone().lerp(to, ease(travel));
            ((pos.y += Math.sin(travel * Math.PI) * (10 + 5 * i)),
              (pos.x += kit.srnd(seed, i) * 8 * Math.sin(travel * Math.PI)),
              kit.ball(pos, 2.2, orbColors[1], 1, {
                add: true,
              }),
              kit.glow(pos, 6, orbColors[0], 0.6));
          }
        });
      },
    };
  },
  /**
   * A burst out from the user. Until the first hit, a glow and a ball grow on the user's body over 24 frames. On the first
   * hit: two pops and a big flash on the user, three shock rings 4 frames apart out to 1.5 × opts.R, and a burst of cubes in
   * all four colours ('boom': solid cubes and dark smoke). Every hit: an impact on the target.
   * opts: R (default 70); kind ('boom'); colors / type.
   */
  /**
   * A blast out from the user. Until the first hit, a glow and a ball grow on the user's body over 24 frames. On the first
   * hit: two pops and a flash on the user, three shock rings 4 frames apart out to 1.5 × opts.R, and a burst of cubes in all
   * four colours (solid, with dark smoke, for kind 'boom'). Every hit: an impact on the target.
   * opts: R (blast radius, default 70); kind ('boom'); colors / type.
   */
  nova = (opts = {}) => ({
    frame(use, kit) {
      if (use.live && !use.data.fired) {
        const palette = paletteFor(opts, use),
          body = kit.body(use.f),
          charge = Math.min(1, use.age / 24);
        (kit.glow(body, 12 + 20 * charge, palette[1], 0.4 + 0.4 * charge),
          kit.ball(body, 4 + 6 * charge, palette[2], 0.5, {
            add: true,
            yaw: use.age * 0.3,
          }));
      }
    },
    hit(use, kit, hit) {
      const palette = paletteFor(opts, use),
        data = use.data;
      if (!data.fired) {
        data.fired = true;
        const body = kit.body(use.f),
          radius = opts.R || 70,
          feet = kit.feet(use.f).setY(0.8);
        (kit.pop(body, radius * 0.55, palette[2], 16),
          kit.pop(body, radius * 0.8, palette[0], 20),
          kit.flash(body, radius * 1.6, palette[1], 16, 1));
        for (let i = 0; i < 3; i++) after(kit, i * 4, () => kit.shock(feet, 8, radius * 1.5, palette[1], 22, 5));
        (kit.burst(body, 30, 5, [palette[0], palette[1], palette[2], palette[3]], 40, {
          size: 3.6,
          add: opts.kind !== 'boom',
        }),
          opts.kind === 'boom' && kit.puffs(body, 12, 9, [70, 60, 60], 50, 26, 0.6));
      }
      impact(kit, kit.body(hit.t), palette, 1);
    },
  }),
  /**
   * A psychic link. While the move runs (and 14 frames after, fading): five rings travel in a loop from the user's head to the
   * target's body, growing and fading on the way; a glow on the user's head; a faint shell around the target and two tilted
   * orbits of eight cubes circling it opposite ways. Each hit: an impact, a pop and a ring that widens on the target, facing
   * the user.
   * opts: colors / type.
   */
  psy = (opts = {}) => ({
    frame(use, kit) {
      const frame = kit.frame,
        fadeOut = use.live ? 0 : (frame - use.ended) / 14;
      if (fadeOut >= 1) return;
      const palette = paletteFor(opts, use),
        alpha = Math.min(1, use.age / 10) * (1 - fadeOut),
        head = kit.head(use.f),
        targetBody = kit.body(use.t),
        dir = aim(kit, use),
        rotation = facing(dir),
        radius = (use.t.radius || 12) * 1.5 + 4,
        height = kit.H(use.t);
      for (let i = 0; i < 5; i++) {
        const travel = (use.age * 0.035 + i / 5) % 1,
          centre = head.clone().lerp(targetBody, travel);
        kit.arc(
          centre,
          rotation,
          3 + 11 * travel,
          0,
          6.283,
          1.5,
          i % 2 ? palette[1] : palette[2],
          alpha * (1 - travel * 0.7),
          true,
          10,
          false,
        );
      }
      (kit.glow(head, 9, palette[1], 0.6 * alpha),
        kit.ball(targetBody, [radius, height * 0.72, radius], palette[0], 0.14 * alpha, {
          add: true,
          yaw: frame * 0.1,
        }));
      for (let orbit = 0; orbit < 2; orbit++)
        for (let i = 0; i < 8; i++) {
          const angle = i * 0.785 + frame * (orbit ? -0.13 : 0.16),
            tilt = orbit ? 0.9 : -0.5;
          kit.box(
            vec3(
              targetBody.x + Math.cos(angle) * radius,
              targetBody.y + Math.sin(angle) * radius * tilt * 0.8,
              targetBody.z + Math.sin(angle) * radius * Math.cos(tilt),
            ),
            2,
            palette[orbit ? 1 : 2],
            0.9 * alpha,
            {
              add: true,
              yaw: angle,
            },
          );
        }
    },
    hit(use, kit, hit) {
      const palette = paletteFor(opts, use),
        body = kit.body(hit.t);
      (impact(kit, body, palette, 1.1), kit.pop(body, 16, palette[0], 12));
      const rotation = facing(
        aim(kit, {
          f: use.f,
          t: hit.t,
        }),
      );
      kit.spawn(12, (progress) =>
        kit.arc(body, rotation, 6 + 26 * easeOut(progress), 0, 6.283, 2.2 * (1 - progress), palette[2], 1 - progress, true, 14, false),
      );
    },
  }),
  /**
   * Lightning at the target. Until the first hit, a glow on the user with small sparks out of its body every other frame.
   * Each hit: three layered bolts from the user's head to the target's body for 10 frames (re-jagged every 2 frames), sparks
   * crackling around the target every other frame for 18 frames, and an impact.
   * opts: w (bolt width, default 2.6); colors / type.
   */
  zap = (opts = {}) => ({
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const palette = paletteFor(opts, use),
        body = kit.body(use.f),
        frame = kit.frame,
        radius = (use.f.radius || 12) * 1.6;
      if ((kit.glow(body, radius * 1.8, palette[0], 0.35), frame % 2 === 0))
        for (let i = 0; i < 3; i++) {
          const angle = kit.rnd(frame, i) * 6.283;
          kit.bolt(
            body,
            body.clone().add(vec3(Math.cos(angle) * radius, kit.srnd(frame, i + 4) * radius, Math.sin(angle) * radius)),
            1.1,
            palette[i % 2 ? 1 : 2],
            0.9,
            frame * 5 + i,
            4,
            4,
          );
        }
    },
    hit(use, kit, hit) {
      const palette = paletteFor(opts, use),
        user = use.f,
        target = hit.t,
        width = opts.w || 2.6,
        seed = use.seed + hit.n * 71,
        targetBody = kit.body(target);
      (kit.spawn(10, (progress, age) => {
        const from = kit.head(user),
          boltSeed = seed + Math.floor(age / 2) * 13,
          alpha = 1 - progress * progress;
        (kit.bolt(from, targetBody, width, palette[2], alpha, boltSeed, 9, 9),
          kit.bolt(from, targetBody, width * 0.6, palette[0], alpha, boltSeed + 4, 15, 8),
          kit.bolt(from, targetBody, width * 0.45, palette[1], alpha * 0.8, boltSeed + 8, 21, 7),
          kit.glow(from, 14, palette[1], 0.7 * alpha),
          kit.glow(targetBody, 26, palette[1], 0.8 * alpha));
      }),
        kit.spawn(18, (progress, age) => {
          if (age % 2) return;
          const radius = (target.radius || 12) * 1.8;
          for (let i = 0; i < 3; i++) {
            const angle = kit.rnd(seed + age, i) * 6.283;
            kit.bolt(
              targetBody,
              targetBody.clone().add(vec3(Math.cos(angle) * radius, kit.srnd(seed + age, i + 4) * radius, Math.sin(angle) * radius)),
              1.2,
              palette[i % 2 ? 0 : 2],
              1 - progress,
              seed + age * 3 + i,
              5,
              4,
            );
          }
        }),
        impact(kit, targetBody, palette, 1.1));
    },
  }),
  /**
   * A spray in a widening cone from the user's head to the target's body (both are kept when the move ends, and the spray
   * fades over 12 frames). It starts opts.delay frames in and fades in over 8. Bits stream along the cone in a loop, each at
   * its own speed, growing toward the far end and fading over the last third; glows mark both ends. Each hit: a flash and a
   * small burst on the target, and ice spikes under it for onHit 'ice'.
   * opts: delay (default 10); n (bits, default 60); spread (half-angle in radians, default 0.3); speed (units per frame,
   * default 4.4); size (default 2.4); shape ('bar': long tumbling bits, else cubes); add (additive); cols (bit colours,
   * default main, light and hot); onHit ('ice'); colors / type.
   */
  cone = (opts = {}) => ({
    frame(use, kit) {
      const frame = kit.frame,
        data = use.data,
        fadeOut = use.live ? 0 : (frame - use.ended) / 12;
      if (fadeOut >= 1 || use.age < (opts.delay ?? 10)) return;
      const palette = paletteFor(opts, use),
        colors = opts.cols || [palette[0], palette[1], palette[2]],
        from = use.live ? (data.from = kit.head(use.f)) : data.from,
        to = use.live ? (data.to = kit.body(use.t)) : data.to;
      if (!from || !to) return;
      const dir = to.clone().sub(from),
        distance = dir.length();
      dir.multiplyScalar(1 / (distance || 1));
      const length = distance + 26,
        side = vec3().crossVectors(dir, Y_AXIS).normalize(),
        up = vec3().crossVectors(dir, side),
        count = opts.n || 60,
        slope = Math.tan(opts.spread ?? 0.3),
        alpha = Math.min(1, (use.age - (opts.delay ?? 10)) / 8) * (1 - fadeOut);
      for (let i = 0; i < count; i++) {
        const along = ((i * length) / count + frame * (opts.speed || 4.4) * (0.7 + 0.6 * kit.rnd(use.seed, i))) % length,
          share = along / length,
          offset = along * slope * Math.sqrt(kit.rnd(use.seed, i + 300)),
          angle = kit.rnd(use.seed, i + 600) * 6.283 + frame * 0.06,
          pos = from
            .clone()
            .addScaledVector(dir, along)
            .addScaledVector(side, Math.cos(angle) * offset)
            .addScaledVector(up, Math.sin(angle) * offset);
        pos.y < 1 && (pos.y = 1);
        const size = (opts.size || 2.4) * (0.5 + 0.9 * share) * (0.7 + 0.6 * kit.rnd(use.seed, i + 900)),
          particleAlpha = alpha * Math.min(1, 3.2 * (1 - share)) * 0.92,
          color = colors[i % colors.length];
        opts.shape === 'bar'
          ? kit.box(pos, [size * 2.2, size * 0.5, size * 1.1], color, particleAlpha, {
              add: opts.add,
              yaw: angle + frame * 0.2,
              pitch: angle,
            })
          : kit.box(pos, size, color, particleAlpha, {
              add: opts.add,
              yaw: angle + frame * 0.1,
            });
      }
      (kit.glow(from, 9, palette[1], 0.5 * alpha), kit.glow(to, 26, palette[0], 0.25 * alpha));
    },
    hit(use, kit, hit) {
      const palette = paletteFor(opts, use),
        body = kit.body(hit.t);
      (kit.flash(body, 22, palette[1], 8, 0.7),
        kit.burst(body, 7, 2.2, [palette[0], palette[1]], 20, {
          size: 2.2,
          add: opts.add,
        }),
        opts.onHit === 'ice' &&
          kit.spikes(kit.feet(hit.t), 5, (hit.t.radius || 12) * 1.2, kit.H(hit.t) * 0.8, [palette[1], palette[2], palette[0]], 50, {
            lean: 1.1,
          }));
    },
  }),
  /**
   * Sound waves: opts.n rings (default 5) travel in a loop from the user's head to the target's body, widening and fading on
   * the way; with opts.shape, every other ring carries that pixel shape (a note, say) bobbing above it. It starts opts.delay
   * frames in, keeps both ends when the move ends and fades over 12 frames. Each hit: a small impact and a ring that widens
   * on the target, facing the user.
   * opts: delay (default 8); n; speed (share of the trip per frame, default 0.035); wide (ring growth per unit travelled,
   * default 0.3); shape; colors / type.
   */
  sound = (opts = {}) => ({
    frame(use, kit) {
      const frame = kit.frame,
        fadeOut = use.live ? 0 : (frame - use.ended) / 12,
        data = use.data;
      if (fadeOut >= 1 || use.age < (opts.delay ?? 8)) return;
      const palette = paletteFor(opts, use),
        from = use.live ? (data.from = kit.head(use.f)) : data.from,
        to = use.live ? (data.to = kit.body(use.t)) : data.to;
      if (!from || !to) return;
      const dir = to.clone().sub(from),
        length = dir.length() + 20;
      dir.normalize();
      const rotation = facing(dir),
        count = opts.n || 5,
        alpha = Math.min(1, (use.age - (opts.delay ?? 8)) / 6) * (1 - fadeOut);
      for (let i = 0; i < count; i++) {
        const travel = (i / count + frame * (opts.speed || 0.035)) % 1,
          centre = from.clone().addScaledVector(dir, travel * length),
          radius = 4 + travel * length * (opts.wide || 0.3);
        (kit.arc(
          centre,
          rotation,
          radius,
          0,
          6.283,
          2.4 * (1 - travel * 0.5),
          i % 2 ? palette[1] : palette[2],
          alpha * (1 - travel * travel),
          true,
          14,
          false,
        ),
          opts.shape &&
            i % 2 === 0 &&
            kit.voxels(
              opts.shape,
              centre.clone().add(vec3(0, radius * 0.7 + Math.sin(frame * 0.2 + i) * 3, 0)),
              1.6,
              facing(dir),
              palette[1],
              alpha * (1 - travel),
              true,
              1,
            ));
      }
      kit.glow(from, 10, palette[1], 0.5 * alpha);
    },
    hit(use, kit, hit) {
      const palette = paletteFor(opts, use),
        body = kit.body(hit.t);
      impact(kit, body, palette, 0.8);
      const rotation = facing(
        aim(kit, {
          f: use.f,
          t: hit.t,
        }),
      );
      kit.spawn(12, (progress) =>
        kit.arc(body, rotation, 6 + 24 * easeOut(progress), 0, 6.283, 2.2 * (1 - progress), palette[2], 1 - progress, true, 14, false),
      );
    },
  }),
  /**
   * A volley of small shots. While the move runs, four shots (drawn smaller) circle in front of the user, square to the aim.
   * Each hit: one shot flies from there to the target's body in 5 frames (both ends jittered a little), with a streak and a
   * glow, then a pop and a burst thrown back toward the user, and opts.onHit(use, kit, hit, palette, end point) (errors are
   * ignored).
   * opts: r (shot size, default 3); shape (see drawShot); add (additive spike shots and burst); onHit; colors / type.
   */
  shots = (opts = {}) => ({
    frame(use, kit) {
      if (!use.live) return;
      const palette = paletteFor(opts, use),
        user = use.f,
        front = kit.front(user, 1.3),
        frame = kit.frame,
        size = opts.r || 3,
        count = 4,
        dir = aim(kit, use),
        rotation = facing(dir.clone().negate());
      for (let i = 0; i < count; i++) {
        const angle = frame * 0.25 + (i * 6.283) / count,
          pos = front
            .clone()
            .add(vec3(0, Math.sin(angle) * 8, 0))
            .addScaledVector(perp(dir), Math.cos(angle) * 8);
        drawShot(kit, opts, pos, size * 0.8, palette, rotation, dir, frame);
      }
      kit.glow(front, 10, palette[1], 0.35);
    },
    hit(use, kit, hit) {
      const palette = paletteFor(opts, use),
        seed = use.seed + hit.n * 37,
        dir = aim(kit, {
          f: use.f,
          t: hit.t,
        }),
        from = kit.front(use.f, 1.3).add(vec3(kit.srnd(seed, 1) * 6, kit.srnd(seed, 2) * 8, kit.srnd(seed, 3) * 6)),
        to = kit.body(hit.t).add(vec3(kit.srnd(seed, 4) * 5, kit.srnd(seed, 5) * 6, kit.srnd(seed, 6) * 5)),
        size = opts.r || 3,
        rotation = facing(dir.clone().negate());
      (kit.spawn(5, (progress, age) => {
        const pos = from.clone().lerp(to, progress);
        (drawShot(kit, opts, pos, size, palette, rotation, dir, age * 3),
          kit.bar(from.clone().lerp(to, Math.max(0, progress - 0.3)), pos, size * 0.5, palette[2], 0.6, true),
          kit.glow(pos, size * 2.4, palette[1], 0.5));
      }),
        after(kit, 5, () => {
          if (
            (kit.pop(to, 5 + size, palette[2], 8),
            kit.burst(to, 6, 2.2, [palette[0], palette[1], palette[2]], 18, {
              size: 1.4 + size * 0.3,
              dir: dir.clone().negate(),
              spread: 1,
              add: opts.add,
            }),
            opts.onHit)
          )
            try {
              opts.onHit(use, kit, hit, palette, to);
            } catch {}
        }));
    },
  });
/**
 * Draws one shot of shots at pos, by opts.shape: 'spike' (pointing along dir), 'ball' (default: a ball with a hot core),
 * 'box' (a tumbling cube) or a pixel shape name (voxels standing upright along dir, spinning). spin is a growing count (the
 * frame, or 3 × the shot's age) that turns it. The rotation parameter is never read: the callers pass facing(-dir), but
 * voxel shapes build their own rotation from dir.
 */
function drawShot(kit, opts, pos, size, palette, rotation, dir, spin) {
  const shape = opts.shape || 'ball';
  if (shape === 'spike')
    kit.spike(pos.clone().addScaledVector(dir, -size * 1.5), size * 3, size * 0.8, palette[1], 1, {
      dir: dir,
      add: opts.add,
    });
  else if (shape === 'ball')
    (kit.ball(pos, size, palette[0], 1, {
      yaw: spin * 0.3,
    }),
      kit.ball(pos, size * 0.6, palette[2], 0.8, {
        add: true,
      }));
  else if (shape === 'box')
    kit.box(pos, size * 1.5, palette[0], 1, {
      yaw: spin * 0.3,
      pitch: spin * 0.2,
    });
  else {
    const voxelRotation = roll(facing(perp(dir)), spin * 0.25);
    (kit.voxels(shape, pos, size * 0.45, voxelRotation, palette[1], 1, false, 1),
      kit.voxels(shape, pos, size * 0.3, voxelRotation, palette[2], 0.8, true, 1.6));
  }
}
/** A move's def, but in the 2.5D view a user with a look of its own of the move (engine patch 54) keeps what the 2D view draws of it. */
function flatIfOwn(def) {
  const unlessFlat = (hook) => (use, kit, hit) => {
    use.isFlat ??= kit.cards && !!use.move.pbOwnSize;
    use.isFlat || def[hook]?.(use, kit, hit);
  };
  return {
    ...def,
    ...Object.fromEntries(['start', 'frame', 'hit', 'miss', 'end'].map((hook) => [hook, unlessFlat(hook)])),
    keep: (visual, use) => !!use?.isFlat || !!def.keep?.(visual, use),
    hideParticles: (particle, use) => !use?.isFlat && !!def.hideParticles?.(particle, use),
    hideLights: (light, use) => !use?.isFlat && !!def.hideLights?.(light, use),
  };
}
export {
  after,
  aim,
  beam,
  buff,
  cast,
  cone,
  dash,
  drain,
  drawBeam,
  erupt,
  facing,
  flatIfOwn,
  focus,
  impact,
  nova,
  orb,
  perp,
  psy,
  quake,
  roll,
  segment,
  shield,
  shots,
  show,
  sky,
  sound,
  storm,
  strike,
  wave,
  zap,
};
