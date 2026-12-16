// Custom 3D moves, set D: 33 moves drawn mostly from the kit's boxes, balls, spikes, arcs, bars and pixel (voxel) shapes. The
// moves: Focus Blast, Silver Wind, Sing, Hyper Voice, Boomburst, Synthesis, Ingrain, Calm Mind, Focus Energy, Iron Defense, Skull
// Bash, High Horsepower, Ice Spinner, Solar Beam, Cross Poison, Aqua Tail, Shadow Punch, High Jump Kick, Draining Kiss, Sacred
// Sword, Kowtow Cleave, Aerial Ace, Megahorn, Waterfall, Poison Jab, Spirit Break, Toxic Spikes, Mach Punch, Protect, Steel Wing,
// Fire Fang, Ice Punch and Fire Punch.
// Who uses it: moves/table.js merges CUSTOM into MOVES3D, but famA–famG, merged after it, define all 33 of these moves again and
// replace them (v2 and v2b share none of them); MOVES3D_V2 leaves this file out. So none of these defs is looked up by
// moves/index.js.
// Local helpers: directions and rotations (aim, perp, facing, show, roll, basisQuat, flatQuat), timing (after), sizes and points
// (sizeOf, near), the hideParticles filter isBigGlow, error reporting (warnOnce), readers of the user's motion (userStep) and of
// the move's own 2D projectile (focus), shared drawings (impact, spikeBurst, drawFist, rockSpikes, speedLines, chargeRing,
// sweepSlash, flameRing, stabSpike) and the drawings of single moves (drawWings, drawCaltrop, drawSword, drawHorn, drawPortal,
// drawFlake, drawDome). Seven def builders: punch (Mach Punch, Fire Punch, Ice Punch), slash (Steel Wing, Cross Poison), bite
// (Fire Fang), swordSwing (Sacred Sword, Kowtow Cleave), shout (Hyper Voice), buffWith (Synthesis, Ingrain, Calm Mind, Focus
// Energy) and rush (Skull Bash, High Horsepower, Ice Spinner). aim, perp, facing, show, roll, after and focus are copies of the
// arch.js helpers of those names (aim takes the two fighters instead of use); buff and segment are arch.js's own.
// Unlike the other files of sets a–h (famD and famG do warn too), errors thrown by the builders' option hooks (wind, extra, hit)
// and by buffWith's drawings are not just swallowed: each distinct one is reported once with console.warn (warnOnce).
// Each move is a set of hooks (see moves/index.js: use is the move in progress, with user f, target t, data, seed, age, live,
// hits). A palette is [main, light, hot (near white), dark], like the kit's TYPE palettes.

import * as THREE from '/vendor/three/three.bundle.js';
import { V as vec3, pal as paletteOf, clamp01, ease, easeOut } from '/view3d/moves/kit.js';
import { buff, segment } from '/view3d/moves/arch.js';
// The world up and +z axes.
const Y_AXIS = new THREE.Vector3(0, 1, 0),
  Z_AXIS = new THREE.Vector3(0, 0, 1),
  // The errors warnOnce has already reported, keyed by the first 240 characters of their stack (or text).
  WARNED_ERRORS = new Set(),
  // Reports error with console.warn, but only the first time the same stack (or text) is seen.
  warnOnce = (error) => {
    const key = String(error?.stack || error).slice(0, 240);
    WARNED_ERRORS.has(key) || (WARNED_ERRORS.add(key), console.warn('[3d move] custom/d.js', error));
  },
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
 * light and dark; thrown toward dir when given, with opts.up) and a shock ring on the ground below unless opts.ring is false.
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
/** How far the user moved since the last call, as a ground vector (board x, y as world x, z) into out; kept in use.data.px / py. */
function userStep(use, out = vec3()) {
  const data = use.data,
    user = use.f;
  return (out.set(user.x - (data.px ?? user.x), 0, user.y - (data.py ?? user.y)), (data.px = user.x), (data.py = user.y), out);
}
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
/**
 * One frame of speed lines behind a moving body at pos: count additive bars (seeded by seed, so pass the frame for a flicker),
 * 16–40 long, starting radius behind pos (dir is the way it moves) and up to 1.2 × radius to the side and 0.4 × height up or down,
 * running back against dir. colors is one colour or a list used by turns.
 */
function speedLines(kit, pos, dir, radius, height, colors, seed, count = 5, width = 1.4) {
  const side = perp(dir);
  for (let i = 0; i < count; i++) {
    const sideOffset = kit.srnd(seed, i) * radius * 1.2,
      upOffset = kit.srnd(seed, i + 9) * height * 0.4,
      length = 16 + 24 * kit.rnd(seed, i + 20),
      start = pos
        .clone()
        .addScaledVector(side, sideOffset)
        .add(vec3(0, upOffset, 0))
        .addScaledVector(dir, -radius);
    kit.bar(
      start,
      start.clone().addScaledVector(dir, -length),
      width,
      Array.isArray(colors[0]) ? colors[i % colors.length] : colors,
      0.8,
      true,
    );
  }
}
/** One frame of a ring at the user's feet that closes from 2.4 to 1 × its radius as it brightens, every ~14 frames. */
function chargeRing(kit, use, color) {
  const user = use.f,
    feet = kit.feet(user).setY(0.8),
    phase = (use.age * 0.07) % 1;
  kit.ring(feet, (user.radius || 12) * (2.4 - 1.4 * phase), 2.6, color, 0.8 * phase);
}
/**
 * Punches. While live, two pixel fists pump back and forth by the user's sides, in front of it (unless opts.pump is false; they
 * fade in over 6 frames and a fist glows near the front of its swing), then opts.wind(use, kit, palette) runs. Each hit throws
 * opts.n fists (default 1), 3 frames apart: each flies over opts.life frames (default 6) from 30–42 units back (× opts.reach;
 * seeded sideways and up unless opts.straight) to the side of the target that faces the user (the first exactly there, the others
 * up to 10 off), trailing a fading bar, then eases back about 5 units and fades over frames life + 8 to life + 14. Two frames
 * before it lands, a starburst; then for the first fist an impact (× opts.power), for the others a small burst. Fists after the
 * first are 0.8 the size, and odd ones are coloured [light, hot, hot, main]. Last, opts.extra(use, kit, hit, contact, dir,
 * palette, scale). Errors in wind and extra go to warnOnce.
 * opts: px (the fist's voxel size, default 3.2, scaled by the target's size and the user's height); size (scales the hit); n;
 * life; reach; straight; power; pump; wind; extra; colors / type.
 */
const punch = (opts = {}) => ({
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
      } catch (error) {
        warnOnce(error);
      }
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
          .addScaledVector(dir, -(30 + 12 * kit.rnd(seed, i * 7 + 2)) * scale * (opts.reach || 1))
          .addScaledVector(side, kit.srnd(seed, i * 7 + 3) * 16 * scale * (opts.straight ? 0 : 1))
          .add(vec3(0, (kit.srnd(seed, i * 7 + 4) * 10 * scale + 3) * (opts.straight ? 0 : 1), 0)),
        cell = (opts.px || 3.2) * scale * Math.max(1, Math.min(1.4, kit.H(user) / 44)) * (i ? 0.8 : 1),
        flyFrames = opts.life || 6,
        fistColors = i % 2 ? [palette[1], palette[2], palette[2], palette[0]] : palette;
      after(kit, i * 3, () => {
        (kit.spawn(flyFrames + 14, (progress, age) => {
          const share = Math.min(1, age / flyFrames),
            pos = startPos
              .clone()
              .lerp(endPos, easeOut(share))
              .addScaledVector(dir, age > flyFrames ? -5 * ease((age - flyFrames) / 9) : 0),
            alpha = age > flyFrames + 8 ? 1 - (age - flyFrames - 8) / 6 : 1;
          (drawFist(kit, pos, cell, quat, dir, fistColors, alpha), kit.bar(startPos, pos, cell * 1.3, palette[2], 0.3 * (1 - share), true));
        }),
          after(kit, flyFrames - 2, () => {
            (spikeBurst(kit, endPos, quat, 13 * scale * (i ? 0.7 : 1), palette, 9, 7, seed + i),
              i
                ? kit.burst(endPos, 5, 2.4, [palette[0], palette[1]], 20, {
                    size: 2.6,
                    dir: dir,
                    spread: 0.9,
                  })
                : impact(kit, endPos, palette, 0.9 * scale * (opts.power || 1), dir));
          }));
      });
    }
    if (opts.extra)
      try {
        opts.extra(use, kit, hit, contact, dir, palette, scale);
      } catch (error) {
        warnOnce(error);
      }
  },
});
/**
 * A slash sweeping over life frames: three arcs in the plane of quat around centre (a thick one in color, solid unless solid is
 * false, and two thin additive ones in glowColor) whose head races from -1.3 to 1.3 radians and whose tail follows, fading out.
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
 * Blade cuts. While live (and before any hit, unless opts.windAlways), opts.wind(use, kit, palette) draws the wind-up; without it
 * a small additive edge arc pulses in a glow in front of the user. Each hit plays opts.cuts (default [[0.7, 0, 0]]; as a function
 * of (hit, use) it picks them per hit): a cut [angle, delay, lift] sweeps a slash (sweepSlash) delay frames after the hit at the
 * side of the target that faces the user, turned by angle (radians; mirrored on odd hits unless opts.noflip, with a seeded
 * wobble of up to 0.2) and moved lift × radius along the cut's own up; radius is 0.62 of the target's height (× opts.size). 2
 * frames after each cut, a burst of chips thrown along it; after the first cut also a flash and a shock ring on the ground.
 * opts.extra(use, kit, hit, contact, dir, palette, scale, quat) runs at the hit itself. Errors in wind and extra go to warnOnce.
 * opts: side (turn the cuts with show instead of facing); size; blade (slash colour, default main); edge (its glow, default hot;
 * also the default wind-up's colour); chips (burst colours); life (slash frames, default 10); solid (false: an additive slash);
 * noflip; windAlways; cuts; wind; extra; colors / type.
 */
const slash = (opts = {}) => ({
    hideParticles: isBigGlow,
    frame(use, kit) {
      if (!use.live || (use.hits.length && !opts.windAlways)) return;
      const palette = paletteFor(opts, use);
      if (opts.wind) {
        try {
          opts.wind(use, kit, palette);
        } catch (error) {
          warnOnce(error);
        }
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
        quat = opts.side ? show(dir) : facing(dir),
        scale = (opts.size || 1) * sizeOf(kit, target),
        contact = near(kit, user, target, dir),
        radius = kit.H(target) * 0.62 * (opts.size || 1),
        seed = use.seed + hit.n * 131,
        bladeColor = opts.blade || palette[0],
        edgeColor = opts.edge || palette[2],
        cuts = (typeof opts.cuts == 'function' ? opts.cuts(hit, use) : opts.cuts) || [[0.7, 0, 0]],
        flip = opts.noflip ? 1 : hit.n % 2 ? -1 : 1;
      if (
        (cuts.forEach(([angle, delay, lift], index) =>
          after(kit, delay, () => {
            const cutQuat = roll(quat, angle * flip + kit.srnd(seed, index) * 0.2),
              centre = contact.clone().addScaledVector(vec3(0, 1, 0).applyQuaternion(cutQuat), (lift || 0) * radius);
            sweepSlash(kit, centre, cutQuat, radius, bladeColor, edgeColor, opts.life || 10, opts.solid !== false);
            const cutDir = vec3(1, 0, 0).applyQuaternion(cutQuat);
            after(kit, 2, () => {
              if (
                (kit.burst(centre, 7, 3, opts.chips || [bladeColor, edgeColor, palette[1]], 24, {
                  size: 2.8,
                  dir: cutDir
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
        } catch (error) {
          warnOnce(error);
        }
    },
  }),
  /**
   * A bite. While live and before any hit, three small teeth above and three below a point in front of the user open and shut,
   * in a glow, then opts.wind(use, kit, palette, front) runs. Each hit: big jaws at the side of the target that faces the user
   * (turned with show) snap shut over 5 frames, each a gum bar (opts.gum, default dark) with a row of five tooth spikes (opts.tooth,
   * default light; the middle ones longest; the lower row is shifted half a tooth and leaves out its last); they stay for
   * opts.life frames (default 20) and fade over the last 30%. 5 frames after the hit, an impact and a starburst, then
   * opts.extra(use, kit, hit, contact, dir, palette, scale). Errors in wind and extra go to warnOnce.
   * opts: size (scales the jaws and the hit); tooth; gum; life; wind; extra; colors / type.
   */
  bite = (opts = {}) => ({
    hideParticles: isBigGlow,
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const palette = paletteFor(opts, use),
        user = use.f,
        front = kit.front(user, 1.3),
        dir = aim(kit, user, use.t),
        quat = facing(dir),
        side = vec3(1, 0, 0).applyQuaternion(quat),
        open = 3 + 3 * Math.abs(Math.sin(use.age * 0.35)),
        toothColor = opts.tooth || palette[1];
      for (let i = -1; i <= 1; i++)
        (kit.spike(
          front
            .clone()
            .addScaledVector(side, i * 4)
            .add(vec3(0, open + 5, 0)),
          5,
          3.4,
          toothColor,
          1,
          {
            dir: vec3(0, -1, 0),
          },
        ),
          kit.spike(
            front
              .clone()
              .addScaledVector(side, i * 4 + 2)
              .add(vec3(0, -open - 5, 0)),
            5,
            3.4,
            toothColor,
            1,
            {
              dir: vec3(0, 1, 0),
            },
          ));
      if ((kit.glow(front, 9, palette[0], 0.35), opts.wind))
        try {
          opts.wind(use, kit, palette, front);
        } catch (error) {
          warnOnce(error);
        }
    },
    hit(use, kit, hit) {
      const palette = paletteFor(opts, use),
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        quat = show(dir),
        scale = (opts.size || 1) * sizeOf(kit, target),
        contact = near(kit, user, target, dir),
        jawHeight = kit.H(target) * 0.5 * (opts.size || 1),
        side = vec3(1, 0, 0).applyQuaternion(quat),
        teethCount = 5,
        toothWidth = jawHeight * 0.42,
        toothColor = opts.tooth || palette[1],
        gumColor = opts.gum || palette[3];
      (kit.spawn(opts.life || 20, (progress, age) => {
        const close = easeOut(Math.min(1, age / 5)),
          gap = jawHeight * 1.5 * (1 - close),
          alpha = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1;
        for (const jaw of [1, -1]) {
          kit.box(
            contact.clone().add(vec3(0, jaw * (gap + jawHeight * 0.95), 0)),
            [toothWidth * teethCount * 1.05, jawHeight * 0.34, toothWidth * 1.2],
            gumColor,
            alpha,
            {
              q: quat,
            },
          );
          for (let i = 0; i < teethCount; i++) {
            const offset = (i - (teethCount - 1) / 2) * toothWidth * 1.05 + (jaw < 0 ? toothWidth * 0.5 : 0),
              toothLength = jawHeight * (0.8 - 0.12 * Math.abs(i - (teethCount - 1) / 2));
            (jaw < 0 && i === teethCount - 1) ||
              kit.spike(
                contact
                  .clone()
                  .addScaledVector(side, offset)
                  .add(vec3(0, jaw * (gap + jawHeight * 0.8), 0)),
                toothLength,
                toothWidth,
                toothColor,
                alpha,
                {
                  dir: vec3(0, -jaw, 0),
                },
              );
          }
        }
      }),
        after(kit, 5, () => {
          if (
            (impact(kit, contact, palette, 0.9 * scale, dir),
            spikeBurst(kit, contact, facing(dir), 11 * scale, palette, 8, 6, use.seed + hit.n),
            opts.extra)
          )
            try {
              opts.extra(use, kit, hit, contact, dir, palette, scale);
            } catch (error) {
              warnOnce(error);
            }
        }));
    },
  });
/**
 * Flames around pos (on the ground) for life frames: count flames at seeded angles about radius out, each a solid main spike with
 * an additive light one inside, up to 1.3 × height tall. They grow over 4 frames, flicker in height and lean every frame, and
 * fade over the last 40%.
 */
function flameRing(kit, pos, radius, height, palette, life = 22, count = 7, seed = 1) {
  const ground = pos.clone();
  ((ground.y = 0),
    kit.spawn(life, (progress, age) => {
      const alpha = progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1,
        grow = easeOut(age / 4);
      for (let i = 0; i < count; i++) {
        const angle = (i * 6.283) / count + kit.rnd(seed, i),
          reach = radius * (0.7 + 0.4 * kit.rnd(seed, i + 9)),
          flicker = 0.7 + 0.5 * kit.rnd(seed + age, i),
          flameHeight = height * flicker * grow * (0.6 + 0.5 * kit.rnd(seed, i + 20)),
          base = vec3(ground.x + Math.cos(angle) * reach, 0, ground.z + Math.sin(angle) * reach),
          tilt = vec3(kit.srnd(seed + age, i + 3) * 0.2, 1, kit.srnd(seed + age, i + 6) * 0.2).normalize();
        (kit.spike(base, flameHeight, flameHeight * 0.42, palette[0], alpha, {
          dir: tilt,
          yaw: angle,
        }),
          kit.spike(base, flameHeight * 0.62, flameHeight * 0.26, palette[1], alpha, {
            dir: tilt,
            yaw: angle + 0.8,
            add: true,
          }));
      }
    }));
}
// Mach Punch (punch, fighting: bigger fists that fly straight in from twice as far, over 4 frames, and no pumping fists): while
// live and before any hit, a fist in front of the user, in a glow; while it moves (over 1.5 units a frame), seven speed lines
// and a fading box afterimage each frame, else a ring closing in at its feet. Each hit: three rings stand along the line behind
// the contact (12, 27 and 42 × scale back), 1 frame apart, each a solid ring square to the line and an additive one turned with
// show, widening and fading over 11 frames; and a hot streak from 70 × scale back shrinks into the contact over 8 frames.
const MACH_PUNCH = punch({
    type: 'fighting',
    px: 3.6,
    pump: false,
    straight: true,
    reach: 2,
    life: 4,
    wind(use, kit, palette) {
      const user = use.f,
        step = userStep(use),
        speed = step.length();
      if (use.hits.length) return;
      const dir = aim(kit, user, use.t),
        body = kit.body(user),
        radius = user.radius || 12,
        height = kit.H(user),
        front = kit.front(user, 1.3);
      if ((drawFist(kit, front, 2.3, facing(dir), dir, palette, 1), kit.glow(front, 8, palette[1], 0.4), speed > 1.5)) {
        const moveDir = step.clone().multiplyScalar(1 / speed);
        speedLines(kit, body, moveDir, radius, height, [palette[1], [255, 255, 255], palette[0]], kit.frame, 7, 1.7);
        const ghostPos = body.clone(),
          yaw = Math.atan2(-moveDir.z, moveDir.x);
        kit.spawn(8, (progress) =>
          kit.box(ghostPos, [radius * 1.2, height * 0.6 * (1 - progress * 0.3), radius], palette[0], 0.4 * (1 - progress), {
            yaw: yaw,
          }),
        );
      } else chargeRing(kit, use, palette[1]);
    },
    extra(use, kit, hit, contact, dir, palette, scale) {
      const quat = facing(dir),
        shownQuat = show(dir);
      for (let i = 0; i < 3; i++) {
        const centre = contact.clone().addScaledVector(dir, -(12 + i * 15) * scale);
        after(kit, i, () =>
          kit.spawn(11, (progress) => {
            const radius = (5 + (15 - i * 3) * easeOut(progress)) * scale;
            (kit.arc(centre, quat, radius, 0, 6.283, 2.6 * (1 - progress), i % 2 ? palette[1] : palette[2], 1 - progress, false, 12, false),
              kit.arc(centre, shownQuat, radius, 0, 6.283, 1.6 * (1 - progress), palette[2], 0.8 * (1 - progress), true, 12, false));
          }),
        );
      }
      kit.spawn(8, (progress) =>
        kit.bar(
          contact.clone().addScaledVector(dir, -70 * scale * (1 - progress)),
          contact,
          3 * (1 - progress),
          palette[2],
          0.8 * (1 - progress),
          true,
        ),
      );
    },
  }),
  // Fire Punch (punch, fire, bigger fists and impact): while live, two additive flames flicker at the resting spot of each pumping
  // fist. 8 frames after each hit: seven flames ring the target's feet for 26 frames, a fire pillar rises, embers burst from the
  // contact and fall slowly, and a shock ring spreads.
  FIRE_PUNCH = punch({
    type: 'fire',
    px: 3.6,
    power: 1.2,
    wind(use, kit, palette) {
      const user = use.f,
        dir = aim(kit, user, use.t),
        side = perp(dir),
        radius = user.radius || 12,
        frame = kit.frame;
      for (const sign of [-1, 1]) {
        const fistPos = kit.front(user, 1.1).addScaledVector(side, sign * radius * 0.9);
        for (let i = 0; i < 2; i++) {
          const flameDir = vec3(kit.srnd(frame, i + sign) * 0.3, 1, kit.srnd(frame, i + 7 + sign) * 0.3).normalize(),
            flameLength = 7 + 6 * kit.rnd(frame, i + 3 + sign);
          kit.spike(fistPos, flameLength, flameLength * 0.5, i ? palette[1] : palette[0], 0.85, {
            dir: flameDir,
            add: true,
          });
        }
      }
    },
    extra(use, kit, hit, contact, dir, palette, scale) {
      const target = hit.t,
        feet = kit.feet(target);
      after(kit, 8, () => {
        (flameRing(kit, feet, (target.radius || 12) * 1.1, kit.H(target) * 1.1, palette, 26, 7, use.seed + hit.n),
          kit.pillar(feet, 9 * scale, kit.H(target) * 1.4, palette[0], 16),
          kit.burst(contact, 10, 3, [palette[0], palette[1], palette[3]], 30, {
            size: 3,
            up: 1.2,
            grav: 0.06,
          }),
          kit.shock(feet.clone().setY(0.8), 6, 40 * scale, palette[1], 18, 3.5));
      });
    },
  }),
  ICE_COLORS = [
    [110, 196, 255],
    [176, 228, 255],
    [226, 246, 255],
    [56, 120, 220],
  ],
  // Ice Punch (punch in ice blues, bigger fists and impact): while live, three ice cubes circle the resting spot of each pumping
  // fist. 4 frames after each hit: a ring of seven ice spikes leans out around the target's feet for 44 frames, a burst of ice
  // cubes and a shock ring, and an ice block (a solid light box growing to 13 × scale round a hot additive core) at the contact
  // that fades over 16 frames.
  ICE_PUNCH = punch({
    colors: ICE_COLORS,
    px: 3.6,
    power: 1.1,
    wind(use, kit, palette) {
      const user = use.f,
        dir = aim(kit, user, use.t),
        side = perp(dir),
        radius = user.radius || 12,
        frame = kit.frame;
      for (const sign of [-1, 1]) {
        const fistPos = kit.front(user, 1.1).addScaledVector(side, sign * radius * 0.9);
        for (let i = 0; i < 3; i++) {
          const angle = frame * 0.3 + i * 2.1 + sign;
          kit.box(
            fistPos.clone().add(vec3(Math.cos(angle) * 6, Math.sin(angle * 1.3) * 5, Math.sin(angle) * 6)),
            2.2,
            i % 2 ? palette[1] : palette[2],
            0.95,
            {
              yaw: angle,
              pitch: angle,
            },
          );
        }
      }
    },
    extra(use, kit, hit, contact, dir, palette, scale) {
      const target = hit.t,
        feet = kit.feet(target),
        radius = target.radius || 12;
      after(kit, 4, () => {
        (kit.spikes(feet, 7, radius * 1.35, kit.H(target) * 0.95, [palette[0], palette[1], palette[3]], 44, {
          lean: 1.2,
          ring: true,
          wide: 0.34,
        }),
          kit.burst(contact, 10, 3.2, [palette[0], palette[1], palette[2]], 26, {
            size: 3,
            up: 0.9,
          }),
          kit.shock(feet.clone().setY(0.8), 6, 40 * scale, palette[1], 18, 3.5, false),
          kit.spawn(16, (progress) => {
            (kit.box(contact, 13 * scale * (0.6 + 0.4 * easeOut(progress * 3)), palette[1], 0.55 * (1 - progress * progress), {
              yaw: 0.6,
              pitch: 0.4,
            }),
              kit.box(contact, 8 * scale, palette[2], 0.5 * (1 - progress), {
                yaw: 1.2,
                pitch: 0.9,
                add: true,
              }));
          }));
      });
    },
  }),
  FIRE_FANG_COLORS = [
    [255, 96, 28],
    [255, 176, 46],
    [255, 244, 190],
    [150, 30, 20],
  ],
  // Fire Fang (bite in fire colours: pale yellow teeth, orange gums, bigger jaws that stay 22 frames): while live and before any
  // hit, three additive flames flicker above the small chomping teeth. 5 frames after each hit, eight flames ring the target's
  // feet for 28 frames, embers burst from the contact and fall slowly, and a shock ring spreads.
  FIRE_FANG = bite({
    colors: FIRE_FANG_COLORS,
    tooth: [255, 226, 150],
    gum: FIRE_FANG_COLORS[0],
    size: 1.15,
    life: 22,
    wind(use, kit, palette, front) {
      const frame = kit.frame;
      for (let i = 0; i < 3; i++) {
        const flameDir = vec3(kit.srnd(frame, i) * 0.4, 1, kit.srnd(frame, i + 5) * 0.4).normalize(),
          flameLength = 6 + 6 * kit.rnd(frame, i + 9);
        kit.spike(front.clone().add(vec3(0, 6, 0)), flameLength, flameLength * 0.5, i % 2 ? palette[1] : palette[0], 0.8, {
          dir: flameDir,
          add: true,
        });
      }
    },
    extra(use, kit, hit, contact, dir, palette, scale) {
      const target = hit.t,
        feet = kit.feet(target);
      (flameRing(kit, feet, (target.radius || 12) * 1.15, kit.H(target) * 1.15, palette, 28, 8, use.seed + hit.n),
        kit.burst(contact, 10, 3, [palette[0], palette[1], palette[3]], 30, {
          size: 3,
          up: 1.2,
          grav: 0.06,
        }),
        kit.shock(feet.clone().setY(0.8), 6, 40 * scale, palette[1], 18, 3.5));
    },
  }),
  STEEL_COLORS = [
    [150, 162, 186],
    [200, 212, 232],
    [226, 238, 255],
    [84, 94, 120],
  ],
  SPARK_GOLD = [255, 220, 110],
  // A pixel wing for voxels (the right one), and the same rows flipped left to right.
  WING_SHAPE = ['#......', '###....', '#####..', '.######', '..#####', '...###.', '....#..'],
  WING_SHAPE_MIRRORED = WING_SHAPE.map((row) => [...row].reverse().join(''));
/**
 * A pair of pixel wings at either side of centre, turned with show(dir): each a main WING_SHAPE of voxel size cell (mirrored on
 * the left) with a smaller hot copy above it, offset + 3.6 cells out to the side and 1.5 + flap cells up. flap (-1–1) also tilts
 * them by up to 0.3 radians.
 */
function drawWings(kit, centre, dir, offset, cell, palette, alpha = 1, flap = 0) {
  const side = perp(dir),
    quat = show(dir);
  for (const sign of [-1, 1]) {
    const pos = centre
        .clone()
        .addScaledVector(side, sign * (offset + cell * 3.6))
        .add(vec3(0, cell * (1.5 + flap), 0)),
      wingQuat = roll(quat, -sign * flap * 0.3);
    (kit.voxels(sign > 0 ? WING_SHAPE : WING_SHAPE_MIRRORED, pos, cell, wingQuat, palette[0], alpha, false, 1.2),
      kit.voxels(
        sign > 0 ? WING_SHAPE : WING_SHAPE_MIRRORED,
        pos.clone().add(vec3(0, cell * 0.6, 0)),
        cell * 0.72,
        wingQuat,
        palette[2],
        alpha,
        false,
        1.8,
      ));
  }
}
// Steel Wing (slash in steel greys with gold chips, bigger cuts; the move's own 2D lights are hidden): while live (also after
// hits), steel wings flap at the user's sides, fading in over 6 frames, and every 6 frames an additive cross-shaped glint near
// its body shrinks away over 6 frames. Even hits cut twice at mirrored angles, 5 frames apart; odd hits cut once. Each hit: two
// big pixel wings (with additive hot feather lines above them) sweep in from the sides over 7 frames and cross over the contact,
// fading over the last 7 of 28 frames; 3 frames after the hit, a burst of gold sparks and a starburst; and five spikes rise around
// the target's feet over 4 frames, fading over the last 30% of 34 frames.
const STEEL_WING = {
  hideLights: () => true,
  ...slash({
    colors: STEEL_COLORS,
    blade: STEEL_COLORS[0],
    edge: STEEL_COLORS[2],
    chips: [STEEL_COLORS[0], STEEL_COLORS[3], SPARK_GOLD],
    size: 1.35,
    windAlways: true,
    cuts: (hit) =>
      hit.n % 2
        ? [[Math.PI - 0.5, 0, 0]]
        : [
            [0.5, 0, 0],
            [Math.PI - 0.5, 5, 0],
          ],
    noflip: true,
    wind(use, kit, palette) {
      const user = use.f,
        dir = aim(kit, user, use.t),
        flap = Math.sin(use.age * 0.45);
      if (
        (drawWings(
          kit,
          kit.body(user),
          dir,
          (user.radius || 12) * 0.8,
          Math.max(2.2, kit.H(user) * 0.07),
          palette,
          Math.min(1, use.age / 6),
          flap,
        ),
        use.age % 6 === 0)
      ) {
        const pos = kit.body(user).add(vec3(kit.srnd(use.age, 1) * 16, 8 + kit.rnd(use.age, 2) * 10, kit.srnd(use.age, 3) * 16));
        kit.spawn(6, (progress) => {
          (kit.box(pos, [7 * (1 - progress), 1.2, 1.2], palette[2], 1, {
            add: true,
          }),
            kit.box(pos, [1.2, 7 * (1 - progress), 1.2], palette[2], 1, {
              add: true,
            }));
        });
      }
    },
    extra(use, kit, hit, contact, dir, palette, scale) {
      const target = hit.t,
        quat = show(dir),
        side = perp(dir),
        cell = Math.max(3.6, kit.H(target) * 0.115);
      (kit.spawn(28, (progress, age) => {
        const close = easeOut(Math.min(1, age / 7)),
          alpha = age > 21 ? (28 - age) / 7 : 1;
        for (const sign of [-1, 1]) {
          const pos = contact
            .clone()
            .addScaledVector(side, sign * 32 * scale * (1 - close * 1.22))
            .add(vec3(0, 8 * scale * (1 - close) + cell * 1.4, 0))
            .addScaledVector(dir, -5 + 5 * close);
          (kit.voxels(
            sign > 0 ? WING_SHAPE : WING_SHAPE_MIRRORED,
            pos,
            cell,
            roll(quat, sign * (0.5 - close * 0.85)),
            sign > 0 ? [84, 98, 130] : [118, 132, 162],
            alpha,
            false,
            1.4,
          ),
            kit.voxels(
              sign > 0 ? ['#......', '.##....', '...##..', '.....##'] : ['......#', '....##.', '..##...', '##.....'],
              pos.clone().add(vec3(0, cell * 2.2, 0)),
              cell,
              roll(quat, sign * (0.5 - close * 0.85)),
              palette[2],
              alpha,
              true,
              1.9,
            ));
        }
      }),
        after(kit, 3, () => {
          (kit.burst(contact, 10, 3.8, [SPARK_GOLD, [255, 244, 190], palette[1]], 18, {
            size: 2.2,
            add: true,
            up: 0.8,
          }),
            spikeBurst(kit, contact, facing(dir), 12 * scale, [palette[1], SPARK_GOLD, palette[2], palette[3]], 8, 6, use.seed + hit.n));
        }),
        kit.spawn(34, (progress, age, seed) => {
          const feet = kit.feet(target),
            alpha = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1,
            grow = easeOut(age / 4);
          for (let i = 0; i < 5; i++) {
            const angle = i * 1.257 + kit.rnd(seed, i),
              reach = (target.radius || 12) * (1.2 + 0.5 * kit.rnd(seed, i + 5)),
              tilt = vec3(Math.cos(angle) * 0.5, 1, Math.sin(angle) * 0.5).normalize();
            kit.spike(
              vec3(feet.x + Math.cos(angle) * reach, 0, feet.z + Math.sin(angle) * reach),
              13 * scale * grow,
              3.6,
              i % 2 ? palette[0] : palette[1],
              alpha,
              {
                dir: tilt,
                yaw: angle,
              },
            );
          }
        }));
    },
  }),
};
/**
 * A spike that stabs along dir into point over thrustFrames frames, then is drawn slowly back (0.5 units a frame) for holdFrames
 * frames, fading over the last 5: a main spike of length and width, a wider dark one turned 45°, an additive hot one inside it,
 * and while it thrusts a fading light streak behind it. At full thrust its tip is 0.1 × length past point.
 */
function stabSpike(kit, point, dir, length, width, palette, thrustFrames = 5, holdFrames = 10) {
  const tip = point.clone(),
    unitDir = dir.clone().normalize();
  kit.spawn(thrustFrames + holdFrames, (progress, age) => {
    const share = Math.min(1, age / thrustFrames),
      pullBack = length * 0.9 * (1 - easeOut(share)) + (age > thrustFrames ? (age - thrustFrames) * 0.5 : 0),
      alpha = age > thrustFrames + holdFrames - 5 ? (thrustFrames + holdFrames - age) / 5 : 1,
      base = tip.clone().addScaledVector(unitDir, -length * 0.9 - pullBack);
    (kit.spike(base, length, width, palette[0], alpha, {
      dir: unitDir,
    }),
      kit.spike(base, length * 0.8, width * 1.25, palette[3], alpha, {
        dir: unitDir,
        yaw: 0.785,
      }),
      kit.spike(base.clone().addScaledVector(unitDir, length * 0.3), length * 0.72, width * 0.5, palette[2], 0.7 * alpha, {
        dir: unitDir,
        add: true,
      }),
      age <= thrustFrames &&
        kit.bar(base.clone().addScaledVector(unitDir, -length * 0.6), base, width * 0.5, palette[1], 0.5 * (1 - share), true));
  });
}
const POISON_COLORS = [
    [168, 64, 190],
    [214, 130, 236],
    [246, 214, 255],
    [92, 28, 110],
  ],
  // Poison Jab: while live and before any hit, a big purple spike (a dark one turned 45° round it) points at the target from in
  // front of the user, in a glow, and every 3 frames it drips a light drop that falls and fades over 14 frames; while the user
  // moves (over 1.5 units a frame), speed lines. Each hit: a spike 60 × scale long stabs down into the target from above and from
  // one side (the other side on odd hits), then is drawn slowly back, gone after 29 frames; from frame 5 drops fall from its
  // shaft, one every 9 frames; 4 frames after the hit, a starburst, a pop, a burst of purple cubes out of the target's far side,
  // two rings spreading at its feet for 46 frames and seven bubbles rising around it for 40 frames. The move's own 2D lights
  // are hidden.
  POISON_JAB = {
    hideParticles: isBigGlow,
    hideLights: () => true,
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const palette = POISON_COLORS,
        user = use.f,
        dir = aim(kit, user, use.t),
        front = kit.front(user, 1.2),
        step = userStep(use),
        speed = step.length(),
        frame = kit.frame;
      if (
        (kit.spike(front.clone().addScaledVector(dir, -4), 15, 4.6, palette[0], 1, {
          dir: dir,
        }),
        kit.spike(front.clone().addScaledVector(dir, -4), 12, 5.8, palette[3], 1, {
          dir: dir,
          yaw: 0.785,
        }),
        kit.glow(front.clone().addScaledVector(dir, 9), 6, palette[1], 0.5),
        frame % 3 === 0)
      ) {
        const dripPos = front.clone().addScaledVector(dir, 8);
        kit.spawn(14, (progress, age) =>
          kit.ball(dripPos.clone().add(vec3(0, -age * 0.9, 0)), 1.8 * (1 - progress * 0.5), palette[1], 1 - progress),
        );
      }
      speed > 1.5 &&
        speedLines(
          kit,
          kit.body(user),
          step.clone().multiplyScalar(1 / speed),
          user.radius || 12,
          kit.H(user),
          [palette[1], palette[0]],
          frame,
          5,
          1.5,
        );
    },
    hit(use, kit, hit) {
      const palette = POISON_COLORS,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        contact = near(kit, user, target, dir),
        seed = use.seed + hit.n * 131,
        feet = kit.feet(target),
        radius = target.radius || 12,
        stabDir = dir
          .clone()
          .multiplyScalar(0.72)
          .add(vec3(0, -0.55, 0))
          .addScaledVector(perp(dir), (hit.n % 2 ? -1 : 1) * 0.3)
          .normalize();
      (stabSpike(kit, contact.clone().addScaledVector(dir, radius * 0.3), stabDir, 60 * scale, 12 * scale, palette, 5, 24),
        kit.spawn(26, (progress, age) => {
          if (age < 5) return;
          const fall = ((age - 5) % 9) / 9,
            pos = contact
              .clone()
              .addScaledVector(stabDir, -8 * scale)
              .add(vec3(0, -fall * 16, 0));
          kit.ball(pos, 3 * scale * (1 - fall * 0.5), palette[1], 1 - fall);
        }),
        after(kit, 4, () => {
          (spikeBurst(kit, contact, facing(dir), 12 * scale, palette, 9, 7, seed),
            kit.pop(contact, 6 * scale, palette[0], 10, false),
            kit.burst(kit.body(target).addScaledVector(dir, radius * 0.8), 12, 3.6, [palette[0], palette[1], palette[3]], 30, {
              size: 3.4,
              dir: dir.clone().setY(0.35).normalize(),
              spread: 0.6,
            }),
            kit.spawn(46, (progress) => {
              const alpha = progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1;
              (kit.ring(feet.clone().setY(0.8), radius * (0.9 + 0.9 * easeOut(progress * 2)), radius * 0.7, palette[3], 0.6 * alpha, false),
                kit.ring(feet.clone().setY(0.9), radius * (1 + 0.9 * easeOut(progress * 2)), 2.2, palette[1], 0.8 * alpha, false));
            }),
            kit.spawn(40, (progress, age, spawnSeed) => {
              for (let i = 0; i < 7; i++) {
                const rise = (progress * 1.4 + kit.rnd(spawnSeed, i)) % 1,
                  angle = kit.rnd(spawnSeed, i + 9) * 6.283,
                  reach = radius * (0.4 + 0.7 * kit.rnd(spawnSeed, i + 20));
                kit.ball(
                  vec3(feet.x + Math.cos(angle) * reach, 3 + rise * kit.H(target) * 1.3, feet.z + Math.sin(angle) * reach),
                  (2 + 2.2 * kit.rnd(spawnSeed, i + 30)) * (0.6 + 0.6 * rise),
                  i % 2 ? palette[0] : palette[1],
                  (1 - rise) * (1 - progress * progress),
                  {
                    yaw: age * 0.1 + i,
                  },
                );
              }
            }));
        }));
    },
  },
  SPIRIT_COLORS = [
    [255, 120, 190],
    [255, 176, 222],
    [255, 240, 250],
    [190, 60, 140],
  ],
  SHARD_COLORS = [
    [190, 226, 255],
    [236, 246, 255],
    [255, 200, 236],
  ],
  // Spirit Break: while live, two pink arcs (a solid one and an additive hot rim) sway at the user's sides. The first two hits
  // (unless the move hits only once) each sweep two slow crossing slashes (18 frames) at the contact, one square to the line and
  // one turned with show, swapped and mirrored on the second hit; 2 frames later a burst of pink cubes thrown up and to the side
  // and a shock ring at the target's feet. Any later hit, or the only hit of a one-hit move: a dark pink pixel fist flies in over
  // 6 frames from 44 × scale back, trailing a fading bar, and stays to frame 32, fading over the last 8; 4 frames after the hit,
  // a big impact and starburst, sixteen pale shards fly out of the target's body and fall, two rings widen around it 4 frames
  // apart, and a pale spirit (a ball with a hot core and three cubes trailing below) rises out of it, swaying, for 40 frames. The
  // move's own 2D lights are hidden.
  SPIRIT_BREAK = {
    hideParticles: isBigGlow,
    hideLights: () => true,
    frame(use, kit) {
      if (!use.live) return;
      const palette = SPIRIT_COLORS,
        user = use.f,
        dir = aim(kit, user, use.t),
        side = perp(dir),
        quat = facing(dir),
        body = kit.body(user),
        radius = user.radius || 12,
        sway = Math.sin(use.age * 0.5) * 0.5;
      for (const sign of [-1, 1]) {
        const centre = body.clone().addScaledVector(side, sign * radius * 1.3),
          arcQuat = roll(quat, sign > 0 ? 0.5 + sway : Math.PI - 0.5 - sway);
        (kit.arc(centre, arcQuat, radius * 1.1, -0.9, 0.9, 3.4, palette[0], 1, false, 7),
          kit.arc(centre, arcQuat, radius * 1.25, -0.85, 0.85, 1.4, palette[2], 0.9, true, 7));
      }
    },
    hit(use, kit, hit) {
      const palette = SPIRIT_COLORS,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        quat = facing(dir),
        shownQuat = show(dir),
        scale = sizeOf(kit, target),
        contact = near(kit, user, target, dir),
        height = kit.H(target) * 1,
        seed = use.seed + hit.n * 131;
      if (!(hit.n >= 2 || use.move?.hits === 1)) {
        const cutQuat = roll(hit.n % 2 ? shownQuat : quat, hit.n % 2 ? Math.PI - 0.7 : 0.7);
        (sweepSlash(kit, contact, cutQuat, height * 0.72, palette[0], palette[2], 18),
          sweepSlash(
            kit,
            contact,
            roll(hit.n % 2 ? quat : shownQuat, hit.n % 2 ? Math.PI - 0.7 : 0.7),
            height * 0.6,
            palette[3],
            palette[1],
            18,
          ),
          after(kit, 2, () => {
            (kit.burst(contact, 8, 3.2, [palette[0], palette[1], palette[2]], 24, {
              size: 3,
              dir: vec3(0, 0.5, 0)
                .addScaledVector(perp(dir), hit.n % 2 ? -1 : 1)
                .normalize(),
              spread: 0.7,
            }),
              kit.shock(kit.feet(target).setY(0.8), 4, 26 * scale, palette[1], 14, 2.6));
          }));
        return;
      }
      const cell = 5.6 * scale,
        startPos = contact
          .clone()
          .addScaledVector(dir, -44 * scale)
          .add(vec3(0, 5, 0)),
        fistQuat = show(dir);
      (kit.spawn(32, (progress, age) => {
        const share = Math.min(1, age / 6),
          pos = startPos.clone().lerp(contact, easeOut(share)),
          alpha = age > 24 ? 1 - (age - 24) / 8 : 1;
        (drawFist(kit, pos, cell, fistQuat, dir, [palette[3], palette[0], palette[2], palette[3]], alpha),
          kit.bar(startPos, pos, cell * 1.3, palette[2], 0.3 * (1 - share), true));
      }),
        after(kit, 4, () => {
          (impact(kit, contact, palette, 1.3 * scale, dir), spikeBurst(kit, contact, quat, 16 * scale, palette, 10, 8, seed));
          const body = kit.body(target);
          kit.spawn(34, (progress, age, spawnSeed) => {
            for (let i = 0; i < 16; i++) {
              const angle = kit.rnd(spawnSeed, i) * 6.283,
                elevation = kit.srnd(spawnSeed, i + 20) * 0.9,
                speed = (2.2 + 2.6 * kit.rnd(spawnSeed, i + 40)) * scale,
                travel = (1 - Math.pow(0.9, age)) / 0.1,
                pos = body
                  .clone()
                  .add(
                    vec3(
                      Math.cos(angle) * Math.cos(elevation),
                      Math.sin(elevation) + 0.5,
                      Math.sin(angle) * Math.cos(elevation),
                    ).multiplyScalar(speed * travel),
                  );
              pos.y = Math.max(1, pos.y - 0.07 * age * age);
              const size = (4 + 5 * kit.rnd(spawnSeed, i + 60)) * scale;
              kit.box(pos, [size, size * 1.5, 0.9], SHARD_COLORS[i % 3], 1 - progress * progress * progress, {
                yaw: angle + age * 0.25,
                pitch: i + age * 0.3,
                roll: i,
              });
            }
          });
          for (let i = 0; i < 2; i++)
            after(kit, i * 4, () =>
              kit.spawn(13, (progress) =>
                kit.arc(
                  body,
                  shownQuat,
                  (8 + 30 * easeOut(progress)) * scale,
                  0,
                  6.283,
                  3.2 * (1 - progress),
                  i ? SHARD_COLORS[0] : palette[1],
                  1 - progress,
                  false,
                  14,
                  false,
                ),
              ),
            );
          kit.spawn(40, (progress, age) => {
            const pos = body.clone().add(vec3(Math.sin(age * 0.2) * 4, kit.H(target) * 0.5 + age * 0.9, 0)),
              alpha = 1 - progress * progress;
            (kit.ball(pos, 5 * scale * (1 - progress * 0.4), SHARD_COLORS[0], 0.8 * alpha, {
              yaw: age * 0.1,
            }),
              kit.ball(pos, 3 * scale, SHARD_COLORS[1], 0.7 * alpha, {
                add: true,
              }));
            for (let i = 1; i < 4; i++)
              kit.box(
                pos.clone().add(vec3(-Math.sin((age - i * 3) * 0.2) * 4 + Math.sin(age * 0.2) * 4, -i * 4, 0)),
                3 * scale * (1 - i * 0.2),
                SHARD_COLORS[0],
                0.6 * alpha * (1 - i * 0.2),
              );
          });
        }));
    },
  };
/**
 * A caltrop at pos, turned by yaw: an upright main spike 2.1 × size tall, three legs (two dark, one main) splayed 120° apart and
 * a little down from 0.5 × size up, and an additive hot cube at the tip.
 */
function drawCaltrop(kit, pos, size, palette, alpha = 1, yaw = 0) {
  (kit.spike(pos, size * 2.1, size * 0.85, palette[0], alpha, {
    yaw: yaw,
  }),
    kit.spike(pos.clone().add(vec3(0, size * 0.5, 0)), size * 1.5, size * 0.7, palette[3], alpha, {
      dir: vec3(Math.cos(yaw), -0.35, Math.sin(yaw)).normalize(),
    }),
    kit.spike(pos.clone().add(vec3(0, size * 0.5, 0)), size * 1.5, size * 0.7, palette[3], alpha, {
      dir: vec3(Math.cos(yaw + 2.1), -0.35, Math.sin(yaw + 2.1)).normalize(),
    }),
    kit.spike(pos.clone().add(vec3(0, size * 0.5, 0)), size * 1.5, size * 0.7, palette[0], alpha, {
      dir: vec3(Math.cos(yaw + 4.2), -0.35, Math.sin(yaw + 4.2)).normalize(),
    }),
    kit.box(pos.clone().add(vec3(0, size * 2.1, 0)), size * 0.5, palette[2], alpha, {
      add: true,
    }));
}
// Toxic Spikes (in Poison Jab's purples): while live and until they are thrown, three caltrops circle a point in front of and
// above the user (fading in over 5 frames), in a purple glow. Then it throws seven (state in use.data.thrown): each arcs 40–64
// units high over 16–28 frames to a seeded spot around a point 34 short of the target (at least 60 out), spinning and leaving
// fading cubes every other frame. On landing: a small shock ring and burst, then the caltrop rises out of the ground over 4
// frames and stays 210 frames (fading over the last 15%) on a dark ring, with a bubble rising from it every 40 frames.
const TOXIC_SPIKES = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      const palette = POISON_COLORS,
        user = use.f,
        data = use.data,
        frame = kit.frame;
      if (!use.live) return;
      const holdPos = kit.front(user, 1.2).add(vec3(0, kit.H(user) * 0.3, 0));
      if (!data.thrown) {
        for (let i = 0; i < 3; i++) {
          const angle = frame * 0.25 + i * 2.1;
          drawCaltrop(
            kit,
            holdPos.clone().add(vec3(Math.cos(angle) * 11, Math.sin(angle * 1.3) * 3, Math.sin(angle) * 11)),
            3.8,
            palette,
            Math.min(1, use.age / 5),
            angle,
          );
        }
        kit.glow(holdPos, 12, palette[0], 0.35);
        // Throw once two of the move's 2D particles are 24 units past the user's radius, or after frame 26. This def has no
        // track, so use.parts stays empty and only the frame count ever triggers it.
        let farCount = 0;
        for (const part of use.parts) Math.hypot(part.x - user.x, part.y - user.y) > (user.radius || 12) + 24 && farCount++;
        if (farCount >= 2 || use.age > 26) {
          data.thrown = true;
          const dir = aim(kit, user, use.t),
            side = perp(dir),
            distance = Math.hypot(use.t.x - user.x, use.t.y - user.y),
            centre = kit.feet(user).addScaledVector(dir, Math.max(60, distance - 34)),
            seed = use.seed,
            count = 7;
          for (let i = 0; i < count; i++) {
            const landing = centre
                .clone()
                .addScaledVector(side, kit.srnd(seed, i) * 46)
                .addScaledVector(dir, kit.srnd(seed, i + 9) * 34)
                .setY(0),
              flightFrames = 16 + i * 2,
              start = holdPos.clone(),
              size = 6.5 + 2.5 * kit.rnd(seed, i + 20),
              yaw = kit.rnd(seed, i + 30) * 6.283;
            (kit.spawn(flightFrames, (progress, age) => {
              const pos = start.clone().lerp(landing, progress);
              if (
                ((pos.y += Math.sin(progress * Math.PI) * (40 + i * 4)),
                drawCaltrop(kit, pos, size * 0.8, palette, 1, yaw + age * 0.5),
                age % 2 === 0)
              ) {
                const trailPos = pos.clone();
                kit.spawn(10, (trailProgress) =>
                  kit.box(trailPos, 3 * (1 - trailProgress), palette[1], 0.8 * (1 - trailProgress), {
                    yaw: trailProgress * 3,
                  }),
                );
              }
            }),
              after(kit, flightFrames, () => {
                (kit.shock(landing.clone().setY(0.8), 2, 13, palette[1], 12, 2.4, false),
                  kit.burst(landing.clone().setY(2), 4, 2, [palette[0], palette[1], palette[3]], 18, {
                    size: 2.2,
                    up: 1,
                  }),
                  kit.spawn(210, (progress, age, spawnSeed) => {
                    const alpha = progress > 0.85 ? 1 - (progress - 0.85) / 0.15 : 1,
                      rise = easeOut(age / 4);
                    (drawCaltrop(kit, landing.clone().setY(-size * 0.5 * (1 - rise)), size, palette, alpha, yaw),
                      kit.ring(
                        landing.clone().setY(0.7),
                        size * (1.2 + 0.8 * Math.min(1, age / 40)),
                        size * 0.8,
                        palette[3],
                        0.5 * alpha,
                        false,
                      ));
                    const bubble = (age * 0.025 + kit.rnd(spawnSeed, 1)) % 1;
                    kit.ball(
                      landing.clone().add(vec3(kit.srnd(spawnSeed, 2) * size, size + bubble * 14, kit.srnd(spawnSeed, 3) * size)),
                      1.5 * (1 - bubble * 0.5),
                      palette[1],
                      (1 - bubble) * alpha,
                    );
                  }));
              }));
          }
        }
      }
    },
  },
  // The rotation that takes the local x, y and z axes to xAxis, yAxis and zAxis (which should be unit length and square).
  basisQuat = (xAxis, yAxis, zAxis) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis));
/**
 * A sword with its guard at hilt and its blade along dir: a blade box length long (colors.blade) with a thin core strip
 * (colors.edge) and a spike for the point, a cross guard (colors.guard), a grip (colors.grip, else the guard colour) and a pommel
 * cube. The blade is width wide along side and thin across it.
 */
function drawSword(kit, hilt, dir, side, length, width, colors, alpha = 1) {
  const normal = vec3().crossVectors(dir, side).normalize(),
    quat = basisQuat(side, dir, normal),
    mid = hilt.clone().addScaledVector(dir, length * 0.5);
  (kit.box(mid, [width, length, width * 0.36], colors.blade, alpha, {
    q: quat,
  }),
    kit.box(mid, [width * 0.3, length * 0.96, width * 0.5], colors.edge, alpha, {
      q: quat,
    }),
    kit.spike(hilt.clone().addScaledVector(dir, length), width * 1.5, width, colors.blade, alpha, {
      dir: dir,
    }),
    kit.box(hilt, [width * 3, width * 0.6, width * 0.7], colors.guard, alpha, {
      q: quat,
    }),
    kit.box(hilt.clone().addScaledVector(dir, -width * 1.1), [width * 0.5, width * 1.8, width * 0.5], colors.grip || colors.guard, alpha, {
      q: quat,
    }),
    kit.box(hilt.clone().addScaledVector(dir, -width * 2.1), width * 0.8, colors.guard, alpha, {
      q: quat,
    }));
}
/**
 * A sword chop. While live and before any hit, a sword stands over the user's head, blade up and tilted a little back and
 * rocking, growing over 10 frames to 0.9 × the user's height (26–56 units), in a glow, with four additive sparks rising along
 * the blade. Each hit: a sword max(44, 1.5 × the target's height) × opts.len long, its hilt in front of the target at 0.55 of
 * its height, swings over opts.life frames (default 6), speeding up, from tilted back toward the user (-0.7 radians from
 * upright) down past level into the target (1.78), with a trail arc and an additive edge arc behind it that fade over 5 frames
 * after; it stays opts.hold frames (default 14) and fades over the last 6. One frame before the swing ends, an impact and a
 * starburst, two shock rings 4 frames apart (additive unless opts.addRing is false), then opts.extra(use, kit, hit, contact,
 * dir, palette, scale); errors in it go to warnOnce.
 * opts: colors (the palette; there is no type fallback); S (the sword's colours: blade, edge, guard, grip, glow, trail); len;
 * life; hold; addRing; extra.
 */
const swordSwing = (opts = {}) => ({
    hideParticles: isBigGlow,
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const user = use.f,
        colors = opts.S,
        dir = aim(kit, user, use.t),
        side = perp(dir),
        height = kit.H(user),
        grow = easeOut(use.age / 10),
        hilt = kit
          .head(user)
          .add(vec3(0, height * 0.25 + 4, 0))
          .addScaledVector(dir, -2),
        bladeDir = vec3(0, 1, 0)
          .addScaledVector(dir, -0.25 + 0.06 * Math.sin(use.age * 0.4))
          .normalize(),
        length = Math.min(56, Math.max(26, height * 0.9)) * grow;
      (drawSword(kit, hilt, bladeDir, side, length, Math.max(3.4, length * 0.13), colors, Math.min(1, use.age / 4)),
        kit.glow(hilt.clone().addScaledVector(bladeDir, length * 0.6), length * 0.5, colors.glow, 0.3));
      for (let i = 0; i < 4; i++) {
        const rise = (kit.frame * 0.05 + i / 4) % 1;
        kit.box(
          hilt
            .clone()
            .addScaledVector(bladeDir, length * rise)
            .addScaledVector(side, Math.sin(i * 2.1 + kit.frame * 0.3) * 5),
          1.8,
          colors.edge,
          0.9 * (1 - rise),
          {
            add: true,
          },
        );
      }
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        colors = opts.S,
        palette = opts.colors,
        dir = aim(kit, user, target),
        side = perp(dir),
        scale = sizeOf(kit, target),
        radius = target.radius || 12,
        height = kit.H(target),
        contact = near(kit, user, target, dir),
        feet = kit.feet(target),
        seed = use.seed + hit.n * 131,
        length = Math.max(44, height * 1.5) * (opts.len || 1),
        width = length * 0.13,
        hilt = feet
          .clone()
          .addScaledVector(dir, -(radius * 0.4 + length * 0.72))
          .add(vec3(0, height * 0.55, 0)),
        swingFrames = opts.life || 6,
        holdFrames = opts.hold || 14,
        fromAngle = -0.7,
        toAngle = 1.78,
        swingQuat = basisQuat(dir, Y_AXIS, vec3().crossVectors(dir, Y_AXIS).normalize());
      (kit.spawn(swingFrames + holdFrames, (progress, age) => {
        const share = Math.min(1, age / swingFrames),
          angle = fromAngle + (toAngle - fromAngle) * share * share,
          alpha = age > swingFrames + holdFrames - 6 ? (swingFrames + holdFrames - age) / 6 : 1,
          bladeDir = dir
            .clone()
            .multiplyScalar(Math.sin(angle))
            .add(vec3(0, Math.cos(angle), 0))
            .normalize();
        if ((drawSword(kit, hilt, bladeDir, side, length, width, colors, alpha), age <= swingFrames + 5)) {
          const trailAlpha = age <= swingFrames ? 1 : 1 - (age - swingFrames) / 5;
          (kit.arc(
            hilt,
            swingQuat,
            length * 0.82,
            Math.PI / 2 - angle,
            Math.PI / 2 - fromAngle,
            width * 2.2,
            colors.trail,
            0.85 * trailAlpha,
            false,
            10,
          ),
            kit.arc(
              hilt,
              swingQuat,
              length * 1.04,
              Math.PI / 2 - angle,
              Math.PI / 2 - fromAngle,
              width * 0.7,
              colors.edge,
              0.9 * trailAlpha,
              true,
              10,
            ));
        }
      }),
        after(kit, swingFrames - 1, () => {
          (impact(kit, contact, palette, 1.3 * scale, dir), spikeBurst(kit, contact, facing(dir), 15 * scale, palette, 10, 8, seed));
          for (let i = 0; i < 2; i++)
            after(kit, i * 4, () =>
              kit.shock(feet.clone().setY(0.8), 6, (40 + i * 10) * scale, i ? colors.edge : palette[1], 18, 4, opts.addRing !== false),
            );
          if (opts.extra)
            try {
              opts.extra(use, kit, hit, contact, dir, palette, scale);
            } catch (error) {
              warnOnce(error);
            }
        }));
    },
  }),
  SACRED_COLORS = [
    [255, 206, 80],
    [255, 232, 150],
    [255, 252, 226],
    [180, 120, 24],
  ],
  // Sacred Sword (swordSwing in gold, a steel sword with a blue edge and a gold guard, 1.25 × as long, swinging over 8 frames and
  // held 28; the move's own 2D lights are hidden): at each impact, two pillars of golden light rise from the target's feet, and
  // seven spikes (gold and steel by turns, shorter each) pop out of the ground one after another in a line beyond the target,
  // leaning away from the user and fading over the last 40% of 30 frames.
  SACRED_SWORD = {
    hideLights: () => true,
    ...swordSwing({
      colors: SACRED_COLORS,
      len: 1.25,
      life: 8,
      hold: 28,
      S: {
        blade: [226, 236, 250],
        edge: [120, 200, 255],
        guard: [255, 200, 60],
        grip: [120, 80, 40],
        glow: [120, 200, 255],
        trail: [255, 226, 130],
      },
      extra(use, kit, hit, contact, dir, palette, scale) {
        const target = hit.t,
          feet = kit.feet(target),
          side = perp(dir);
        (kit.pillar(feet, 7 * scale, kit.H(target) * 2.2, palette[1], 18),
          kit.pillar(feet, 3.4 * scale, kit.H(target) * 2.6, palette[2], 14),
          kit.spawn(30, (progress, age, seed) => {
            const alpha = progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1,
              count = Math.min(7, Math.floor(age / 1.2) + 1);
            for (let i = 0; i < count; i++) {
              const pos = feet
                  .clone()
                  .addScaledVector(dir, (target.radius || 12) + 6 + i * 9)
                  .addScaledVector(side, kit.srnd(seed, i) * 3),
                spikeHeight = (16 - i * 1.6) * scale * easeOut((age - i * 1.2) / 4);
              kit.spike(pos.setY(0), spikeHeight, 4.2, i % 2 ? palette[0] : [226, 236, 250], alpha, {
                dir: vec3(dir.x * 0.35, 1, dir.z * 0.35).normalize(),
              });
            }
          }));
      },
    }),
  },
  KOWTOW_COLORS = [
    [70, 44, 96],
    [150, 100, 190],
    [255, 90, 80],
    [24, 14, 36],
  ],
  // Kowtow Cleave (swordSwing in dark purples, a near-black sword with a red edge and a gold guard, 1.1 × as long; solid shock
  // rings): at each impact, a dark crack runs along the ground from in front of the target through its feet over 7 frames, with
  // a pair of spikes pushed up at each of its eight joints, leaning out (purple on one side, near black on the other), all fading
  // over the last 40% of 34 frames; and a wide dark ring spreads and thins at its feet over 18 frames.
  KOWTOW_CLEAVE = swordSwing({
    colors: KOWTOW_COLORS,
    len: 1.1,
    addRing: false,
    S: {
      blade: [38, 26, 52],
      edge: [255, 70, 70],
      guard: [240, 190, 60],
      grip: [90, 20, 30],
      glow: [200, 60, 90],
      trail: [30, 18, 44],
    },
    extra(use, kit, hit, contact, dir, palette, scale) {
      const target = hit.t,
        feet = kit.feet(target),
        side = perp(dir),
        radius = target.radius || 12;
      (kit.spawn(34, (progress, age, seed) => {
        const alpha = progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1,
          spread = Math.min(1, age / 7);
        let prev = feet
          .clone()
          .addScaledVector(dir, -radius * 1.6)
          .setY(0.9);
        for (let i = 1; i <= 8 && !(i / 8 > spread); i++) {
          const point = feet
            .clone()
            .addScaledVector(dir, -radius * 1.6 + i * 11)
            .addScaledVector(side, kit.srnd(seed, i) * 6)
            .setY(0.9);
          kit.bar(prev, point, 5, palette[3], alpha, false, 1.4);
          const grow = easeOut((age - i * 0.9) / 4);
          for (const sign of [-1, 1])
            kit.spike(
              point
                .clone()
                .addScaledVector(side, sign * 5)
                .setY(0),
              (9 + 6 * kit.rnd(seed, i * 2 + sign)) * scale * grow,
              4.6,
              sign > 0 ? palette[0] : palette[3],
              alpha,
              {
                dir: vec3(side.x * sign * 0.5, 1, side.z * sign * 0.5).normalize(),
              },
            );
          prev = point;
        }
      }),
        kit.spawn(18, (progress) =>
          kit.ring(
            feet.clone().setY(0.8),
            radius * 2.2 * (0.6 + 0.6 * progress),
            radius * (1 - progress),
            palette[3],
            0.7 * (1 - progress),
            false,
          ),
        ));
    },
  }),
  AERIAL_COLORS = [
    [70, 150, 255],
    [150, 206, 255],
    [240, 250, 255],
    [36, 84, 200],
  ],
  // Aerial Ace: while live, standing (under 1.5 units a frame) and before any hit, a ring closes in at the user's feet and a small
  // blade arc shows in front of it; while it moves, a fading box afterimage each frame and six speed lines. Each hit: two big
  // crescent slashes (22 frames) sweep up through the target from a centre below its body, turned with show and tilted (mirrored
  // on odd hits); a sky-blue streak with an additive core and two light edges sweeps across its body from 80 × scale on one side
  // to 80 on the other (the other way on odd hits) and fades over 24 frames; 2 frames after the hit, a starburst, a burst of
  // cubes to the side and a shock ring; and six pale pixel leaves drift out of its body and fall over 40 frames. The move's own
  // 2D lights are hidden.
  AERIAL_ACE = {
    hideParticles: isBigGlow,
    hideLights: () => true,
    frame(use, kit) {
      const user = use.f,
        step = userStep(use),
        speed = step.length();
      if (!use.live) return;
      const palette = AERIAL_COLORS,
        body = kit.body(user),
        radius = user.radius || 12,
        height = kit.H(user),
        frame = kit.frame;
      if (speed < 1.5) {
        if (!use.hits.length) {
          chargeRing(kit, use, palette[0]);
          const dir = aim(kit, user, use.t),
            quat = roll(show(dir), 0.3);
          kit.arc(kit.front(user, 1.3), quat, 8, -1, 1, 2.8, palette[1], 0.9, false, 6);
        }
        return;
      }
      const moveDir = step.clone().multiplyScalar(1 / speed),
        ghostPos = body.clone(),
        yaw = Math.atan2(-moveDir.z, moveDir.x);
      (kit.spawn(9, (progress) =>
        kit.box(ghostPos, [radius * 1.3, height * 0.5 * (1 - progress * 0.3), radius * 1.1], palette[3], 0.4 * (1 - progress), {
          yaw: yaw,
        }),
      ),
        speedLines(kit, body, moveDir, radius, height, [palette[1], palette[2], palette[0]], frame, 6, 1.6));
    },
    hit(use, kit, hit) {
      const palette = AERIAL_COLORS,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        side = perp(dir),
        scale = sizeOf(kit, target),
        body = kit.body(target),
        seed = use.seed + hit.n * 97,
        height = kit.H(target) * 0.85,
        flip = hit.n % 2 ? -1 : 1,
        shownQuat = show(dir),
        cutQuat = roll(shownQuat, Math.PI / 2 + flip * 0.3),
        cutCentre = body.clone().add(vec3(0, -height * 0.75, 0));
      (sweepSlash(kit, cutCentre, cutQuat, height * 1.25, palette[0], palette[2], 22),
        sweepSlash(kit, cutCentre.clone().add(vec3(0, -height * 0.2, 0)), cutQuat, height * 0.95, palette[3], palette[1], 22));
      const from = body
          .clone()
          .addScaledVector(side, -flip * 80 * scale)
          .add(vec3(0, 8, 0)),
        to = body
          .clone()
          .addScaledVector(side, flip * 80 * scale)
          .add(vec3(0, -4, 0));
      (kit.spawn(24, (progress) => {
        const head = easeOut(progress * 3),
          tail = easeOut(Math.max(0, progress * 1.5 - 0.7)),
          headPos = from.clone().lerp(to, head),
          tailPos = from.clone().lerp(to, tail),
          alpha = 1 - progress * progress * progress;
        (kit.bar(tailPos, headPos, 5.5 * (1 - progress * 0.5), palette[0], alpha, false),
          kit.bar(tailPos, headPos, 2, palette[2], 0.9 * alpha, true));
        for (const sign of [-1, 1])
          kit.bar(
            tailPos.clone().add(vec3(0, sign * 6, 0)),
            headPos
              .clone()
              .add(vec3(0, sign * 6, 0))
              .addScaledVector(side, -flip * 12),
            1.8,
            palette[1],
            0.85 * alpha,
            false,
          );
      }),
        after(kit, 2, () => {
          (spikeBurst(kit, body, show(dir), 11 * scale, palette, 8, 6, seed),
            kit.burst(body, 6, 3, [palette[0], palette[1], palette[3]], 22, {
              size: 2.8,
              dir: side.clone().multiplyScalar(flip),
              spread: 0.6,
            }),
            kit.shock(kit.feet(target).setY(0.8), 4, 28 * scale, palette[1], 14, 2.8));
        }));
      const leafQuat = show(dir);
      kit.spawn(40, (progress, age, spawnSeed) => {
        for (let i = 0; i < 6; i++) {
          const angle = kit.rnd(spawnSeed, i) * 6.283,
            reach = 8 + 22 * easeOut(progress) * (0.5 + kit.rnd(spawnSeed, i + 5));
          kit.voxels(
            'leaf',
            body
              .clone()
              .add(
                vec3(
                  Math.cos(angle) * reach + Math.sin(age * 0.2 + i) * 3,
                  14 * (1 - progress) + 6 - 20 * progress * progress,
                  Math.sin(angle) * reach,
                ),
              ),
            1.9,
            roll(leafQuat, angle + Math.sin(age * 0.2 + i)),
            i % 2 ? palette[1] : [236, 240, 250],
            1 - progress * progress,
            false,
            0.6,
          );
        }
      });
    },
  },
  BUG_COLORS = [
    [150, 190, 40],
    [214, 236, 110],
    [246, 255, 200],
    [84, 116, 14],
  ];
/**
 * A horn from base along dir: a main spike length long and width wide, a wider dark one turned 45° round it, three light ridges
 * (thin boxes, narrower each) at 12%, 32% and 52% of its length, and an additive hot spike inside it.
 */
function drawHorn(kit, base, dir, length, width, palette, alpha = 1) {
  (kit.spike(base, length, width, palette[0], alpha, {
    dir: dir,
  }),
    kit.spike(base, length * 0.82, width * 1.22, palette[3], alpha, {
      dir: dir,
      yaw: 0.785,
    }));
  for (let i = 0; i < 3; i++) {
    const share = 0.12 + i * 0.2;
    kit.box(
      base.clone().addScaledVector(dir, length * share),
      [width * (1 - share) * 1.16, length * 0.05, width * (1 - share) * 1.16],
      palette[1],
      alpha,
      {
        dir: dir,
        yaw: i * 0.5,
      },
    );
  }
  kit.spike(base.clone().addScaledVector(dir, length * 0.45), length * 0.58, width * 0.34, palette[2], 0.6 * alpha, {
    dir: dir,
    add: true,
  });
}
// Megahorn (bug greens): while live, a big horn juts from the user's head, pointing a little up and the way it moves (else at the
// target), growing over 10 frames (1.25 × as long while it moves, at 0.6 opacity after the first hit), with a glow at its tip.
// Before any hit, moving (over 1.5 units a frame): speed lines and dust puffs at its feet every other frame; standing: a ring
// closing in at its feet. Even hits: a horn stabs into the target's body almost level and is drawn back over 17 frames; 4 frames
// after, a big impact, a starburst, a shock ring and a burst of cubes out of the target's far side. Odd hits: a horn stabs up
// from under the target to above its head and is drawn back over 19 frames; 3 frames after, an impact thrown upward, a dust
// shock ring, dust puffs and seven light streaks shooting up around it for 14 frames.
const MEGAHORN = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      const user = use.f,
        step = userStep(use),
        speed = step.length();
      if (!use.live) return;
      const palette = BUG_COLORS,
        radius = user.radius || 12,
        height = kit.H(user),
        frame = kit.frame,
        moving = speed > 1.5,
        dir = moving ? step.clone().multiplyScalar(1 / speed) : aim(kit, user, use.t),
        grow = easeOut(use.age / 10),
        alpha = use.hits.length ? 0.6 : 1,
        hornDir = dir
          .clone()
          .add(vec3(0, 0.22, 0))
          .normalize(),
        base = kit.head(user).addScaledVector(dir, radius * 0.3),
        length = Math.max(30, height * 1.1) * grow * (moving ? 1.25 : 1);
      (drawHorn(kit, base, hornDir, length, length * 0.24, palette, alpha),
        kit.glow(base.clone().addScaledVector(hornDir, length), 7, palette[1], 0.5),
        moving && !use.hits.length
          ? (speedLines(kit, kit.body(user), dir, radius, height, [palette[1], palette[0]], frame, 6, 1.6),
            frame % 2 === 0 && kit.puffs(kit.feet(user).setY(2), 2, 3.6, paletteOf('ground')[1], 20, 6))
          : use.hits.length || chargeRing(kit, use, palette[1]));
    },
    hit(use, kit, hit) {
      const palette = BUG_COLORS,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        radius = target.radius || 12,
        height = kit.H(target),
        contact = near(kit, user, target, dir),
        seed = use.seed + hit.n * 131,
        feet = kit.feet(target);
      if (hit.n % 2 === 0) {
        const hornDir = dir
          .clone()
          .add(vec3(0, 0.18, 0))
          .normalize();
        (stabSpike(kit, kit.body(target).addScaledVector(dir, radius * 0.6), hornDir, 62 * scale, 13 * scale, palette, 5, 12),
          after(kit, 4, () => {
            (impact(kit, contact, palette, 1.5 * scale, dir),
              spikeBurst(kit, contact, facing(dir), 17 * scale, palette, 10, 8, seed),
              kit.shock(feet.clone().setY(0.8), 6, 44 * scale, palette[1], 18, 4),
              kit.burst(kit.body(target).addScaledVector(dir, radius), 10, 4, [palette[0], palette[1], palette[3]], 28, {
                size: 3.4,
                dir: dir.clone().setY(0.3).normalize(),
                spread: 0.5,
              }));
          }));
      } else {
        const hornDir = vec3(0, 1, 0).addScaledVector(dir, 0.4).normalize(),
          base = feet
            .clone()
            .add(vec3(0, height * 1.25, 0))
            .addScaledVector(dir, radius * 0.3);
        (stabSpike(kit, base, hornDir, Math.max(56, height * 1.5) * scale, 14 * scale, palette, 5, 14),
          after(kit, 3, () => {
            impact(kit, kit.body(target), palette, 1.2 * scale, hornDir, {
              up: 1.2,
            });
            const groundColors = paletteOf('ground');
            (kit.shock(feet.clone().setY(0.8), 6, 48 * scale, groundColors[1], 18, 4, false),
              kit.puffs(feet.clone().setY(3), 6, 5, groundColors[1], 30, 14),
              kit.spawn(14, (progress, age, spawnSeed) => {
                for (let i = 0; i < 7; i++) {
                  const angle = kit.rnd(spawnSeed, i) * 6.283,
                    reach = radius * (0.6 + 0.8 * kit.rnd(spawnSeed, i + 9)),
                    rise = height * 0.3 + age * (5 + 3 * kit.rnd(spawnSeed, i + 20));
                  kit.box(
                    vec3(feet.x + Math.cos(angle) * reach, rise, feet.z + Math.sin(angle) * reach),
                    [1.5, 12, 1.5],
                    i % 2 ? palette[1] : palette[2],
                    0.9 * (1 - progress),
                    {
                      add: true,
                    },
                  );
                }
              }));
          }));
      }
    },
  },
  WATERFALL_COLORS = [
    [52, 140, 255],
    [120, 208, 255],
    [236, 250, 255],
    [22, 70, 190],
  ],
  // Waterfall: while live, twelve water cubes climb in a spiral round the user up to 1.5 × its height, fading as they rise, over a
  // pulsing ring at its feet (all at half strength after the first hit). Moving before any hit: speed lines and two droplets a
  // frame that fall and shrink over 16 frames. Each hit: an impact in blues; a waterfall of 18 slabs (6 across, 3 deep) pours onto
  // the target from 2.6 × its height + 30 up, the column filling down from the top over 4 frames, with eight splash cubes
  // bouncing round its feet, fading over the last 35% of 30 frames; three shock rings 5 frames apart from frame 2; and a burst
  // of spray at frame 3.
  WATERFALL = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      const user = use.f,
        step = userStep(use),
        speed = step.length();
      if (!use.live) return;
      const palette = WATERFALL_COLORS,
        body = kit.body(user),
        radius = user.radius || 12,
        height = kit.H(user),
        frame = kit.frame,
        feet = kit.feet(user),
        alpha = Math.min(1, use.age / 8) * (use.hits.length ? 0.5 : 1);
      for (let i = 0; i < 12; i++) {
        const random = kit.rnd(use.seed, i),
          angle = i * 0.52 + frame * 0.12,
          rise = (frame * (2.2 + 1.6 * random) + random * 60) % (height * 1.5);
        kit.box(
          vec3(feet.x + Math.cos(angle) * radius * 1.25, Math.max(0, user.z || 0) + rise, feet.z + Math.sin(angle) * radius * 1.25),
          [3.4, 7 + 5 * random, 3.4],
          i % 3 === 0 ? palette[2] : i % 3 === 1 ? palette[0] : palette[1],
          alpha * (1 - rise / (height * 1.5)) * 0.95,
          {
            yaw: angle,
          },
        );
      }
      if (
        (kit.ring(vec3(feet.x, 0.8, feet.z), radius * (1.4 + 0.3 * Math.sin(frame * 0.3)), 3, palette[1], 0.7 * alpha, false),
        speed > 1.5 && !use.hits.length)
      ) {
        const moveDir = step.clone().multiplyScalar(1 / speed);
        speedLines(kit, body, moveDir, radius, height, [palette[1], palette[2]], frame, 5, 1.6);
        for (let i = 0; i < 2; i++) {
          const pos = body
              .clone()
              .add(vec3(kit.srnd(frame, i) * radius, kit.srnd(frame, i + 5) * height * 0.3, kit.srnd(frame, i + 9) * radius)),
            color = [palette[0], palette[3], palette[1]][(frame + i) % 3],
            size = 4 + 3 * kit.rnd(frame, i + 12);
          kit.spawn(16, (progress, age) =>
            kit.box(pos.clone().add(vec3(0, -age * age * 0.06, 0)), size * (1 - progress), color, 0.9 * (1 - progress), {
              yaw: progress * 3 + i,
            }),
          );
        }
      }
    },
    hit(use, kit, hit) {
      const palette = WATERFALL_COLORS,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        radius = target.radius || 12,
        height = kit.H(target),
        feet = kit.feet(target),
        contact = near(kit, user, target, dir),
        fallHeight = height * 2.6 + 30,
        side = perp(dir),
        yaw = Math.atan2(-dir.z, dir.x);
      (impact(kit, contact, palette, 1.3 * scale, dir, {
        cols: [palette[0], palette[1], palette[2]],
      }),
        kit.spawn(30, (progress, age, seed) => {
          const alpha = progress > 0.65 ? 1 - (progress - 0.65) / 0.35 : 1,
            open = Math.min(1, age / 4);
          for (let i = 0; i < 18; i++) {
            const random = kit.rnd(seed, i),
              across = ((i % 6) - 2.5) / 2.5,
              depth = (Math.floor(i / 6) - 1) * radius * 0.5,
              dropY = fallHeight - ((age * (9 + 4 * random) + random * fallHeight) % fallHeight);
            dropY < fallHeight * (1 - open) ||
              kit.box(
                feet
                  .clone()
                  .addScaledVector(side, across * radius * 1.2)
                  .addScaledVector(dir, depth)
                  .setY(Math.max(2, dropY)),
                [radius * 0.5, 14 + 10 * random, radius * 0.42],
                i % 4 === 0 ? palette[2] : i % 2 ? palette[0] : palette[1],
                alpha * 0.92,
                {
                  yaw: yaw,
                },
              );
          }
          for (let i = 0; i < 8; i++) {
            const angle = i * 0.785 + age * 0.2,
              reach = radius * (1.2 + 0.6 * Math.sin(age * 0.5 + i));
            kit.box(
              vec3(feet.x + Math.cos(angle) * reach, 2 + 3 * Math.abs(Math.sin(age * 0.6 + i)), feet.z + Math.sin(angle) * reach),
              4,
              palette[2],
              alpha,
              {
                yaw: angle,
              },
            );
          }
        }));
      for (let i = 0; i < 3; i++)
        after(kit, 2 + i * 5, () =>
          kit.shock(feet.clone().setY(0.8), 6, (38 + i * 8) * scale, i % 2 ? palette[2] : palette[1], 18, 4, false),
        );
      after(kit, 3, () =>
        kit.burst(feet.clone().setY(4), 16, 3.8, [palette[0], palette[1], palette[2]], 30, {
          size: 3.2,
          up: 1.2,
        }),
      );
    },
  },
  // Cross Poison (slash in Poison Jab's purples, bigger cuts: two cuts at mirrored angles, 3 frames apart, making an X): while live
  // and before any hit, two purple arcs (a solid one and an additive hot rim) sway at the user's sides, and every 4 frames a drop
  // falls beside it over 12 frames. Each hit: a big X of two dark bars with light cores grows out from just in front of the
  // contact over 6 frames and thins away over 30, with four drops falling from each arm; and two rings spread at the target's
  // feet, fading over the last 40% of 40 frames.
  CROSS_POISON = slash({
    colors: POISON_COLORS,
    blade: POISON_COLORS[0],
    edge: POISON_COLORS[2],
    chips: [POISON_COLORS[0], POISON_COLORS[3], POISON_COLORS[1]],
    size: 1.25,
    cuts: [
      [0.8, 0, 0],
      [Math.PI - 0.8, 3, 0],
    ],
    noflip: true,
    wind(use, kit, palette) {
      const user = use.f,
        dir = aim(kit, user, use.t),
        side = perp(dir),
        quat = facing(dir),
        body = kit.body(user),
        radius = user.radius || 12,
        sway = Math.sin(use.age * 0.5) * 0.4;
      for (const sign of [-1, 1]) {
        const centre = body.clone().addScaledVector(side, sign * radius * 1.2),
          arcQuat = roll(quat, sign > 0 ? 0.7 + sway : Math.PI - 0.7 - sway);
        (kit.arc(centre, arcQuat, radius, -0.9, 0.9, 3.2, palette[0], 1, false, 7),
          kit.arc(centre, arcQuat, radius * 1.2, -0.85, 0.85, 1.3, palette[2], 0.9, true, 7));
      }
      if (kit.frame % 4 === 0) {
        const dripPos = body
          .clone()
          .addScaledVector(side, kit.srnd(kit.frame, 1) * radius * 1.6)
          .add(vec3(0, 4, 0));
        kit.spawn(12, (progress, age) => kit.ball(dripPos.clone().add(vec3(0, -age * 0.8, 0)), 1.7, palette[1], 1 - progress));
      }
    },
    extra(use, kit, hit, contact, dir, palette, scale) {
      const target = hit.t,
        length = kit.H(target) * 0.85,
        quat = show(dir),
        centre = contact.clone().addScaledVector(dir, -4),
        feet = kit.feet(target);
      (kit.spawn(30, (progress, age, seed) => {
        const width = 5 * (1 - progress * progress),
          grow = easeOut(progress * 5);
        for (const sign of [-1, 1]) {
          const armDir = vec3(0.72, 0.72 * sign, 0).applyQuaternion(quat),
            from = centre.clone().addScaledVector(armDir, -length * grow),
            to = centre.clone().addScaledVector(armDir, length * grow);
          (kit.bar(from, to, width, palette[3], 1, false), kit.bar(from, to, width * 0.4, palette[1], 1, false, width * 1.2));
          for (let i = 0; i < 4; i++) {
            const fall = (age * 0.06 + kit.rnd(seed, i + (sign > 0 ? 0 : 9))) % 1,
              pos = centre.clone().addScaledVector(armDir, length * (kit.rnd(seed, i + 20 + sign) * 2 - 1) * grow);
            kit.ball(
              pos.add(vec3(0, -fall * 22, 0)),
              2.2 * (1 - fall * 0.4),
              i % 2 ? palette[0] : palette[1],
              (1 - fall) * (1 - progress * progress),
            );
          }
        }
      }),
        kit.spawn(40, (progress) => {
          const alpha = progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1,
            radius = (target.radius || 12) * (0.8 + 0.9 * easeOut(progress * 2));
          (kit.ring(feet.clone().setY(0.8), radius, radius * 0.6, palette[3], 0.55 * alpha, false),
            kit.ring(feet.clone().setY(0.9), radius * 1.05, 2.2, palette[1], 0.8 * alpha, false));
        }));
    },
  }),
  AQUA_COLORS = [
    [52, 140, 255],
    [120, 208, 255],
    [236, 250, 255],
    [22, 70, 190],
  ],
  // Aqua Tail: while live and before any hit, twelve water cubes trail round the user in a rising spiral like a swishing tail,
  // reaching out over 10 frames, over a ring at its feet. Each hit: a water tail of three arcs (main, a hot rim and a dark inside;
  // max(40, 1.35 × the target's height) long) swings over 10 frames, speeding up, from a pivot 2.2 radii in front of the target,
  // from tilted back toward the user (-1 radians from upright) over and down into the target (1.75), trailing up to 2.2 radians
  // behind its tip (a light ball and a hot cube); it holds, then fades over frames 20–30. One frame before the swing ends: an
  // impact in blues, twelve water cubes splashing up and out round the target's feet over 26 frames, two shock rings 4 frames
  // apart and a burst of spray. The move's own 2D lights are hidden.
  AQUA_TAIL = {
    hideParticles: isBigGlow,
    hideLights: () => true,
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      // dir is worked out but not used.
      const palette = AQUA_COLORS,
        user = use.f,
        dir = aim(kit, user, use.t),
        body = kit.body(user),
        radius = user.radius || 12,
        height = kit.H(user),
        frame = kit.frame,
        grow = Math.min(1, use.age / 10);
      for (let i = 0; i < 12; i++) {
        const share = i / 11,
          angle = frame * 0.35 - share * 3.6,
          reach = radius * (1.1 + 0.9 * share) * grow;
        kit.box(
          vec3(body.x + Math.cos(angle) * reach, body.y + height * (0.1 + 0.5 * share), body.z + Math.sin(angle) * reach),
          (6 - 3.6 * share) * grow + 1,
          i % 3 === 0 ? palette[2] : i % 2 ? palette[0] : palette[1],
          0.95,
          {
            yaw: angle,
          },
        );
      }
      kit.ring(kit.feet(user).setY(0.8), radius * 1.5, 2.6, palette[1], 0.6 * grow, false);
    },
    hit(use, kit, hit) {
      // seed is worked out but not used. The swing turns in the plane of dir and up (swingQuat's local x and y).
      const palette = AQUA_COLORS,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        radius = target.radius || 12,
        height = kit.H(target),
        feet = kit.feet(target),
        contact = near(kit, user, target, dir),
        seed = use.seed + hit.n * 131,
        pivot = feet
          .clone()
          .addScaledVector(dir, -radius * 2.2)
          .add(vec3(0, height * 0.4, 0)),
        length = Math.max(40, height * 1.35),
        swingQuat = basisQuat(dir, Y_AXIS, vec3().crossVectors(dir, Y_AXIS).normalize()),
        fromAngle = -1,
        toAngle = 1.75,
        swingFrames = 10;
      (kit.spawn(swingFrames + 20, (progress, age) => {
        const share = Math.min(1, age / swingFrames),
          angle = fromAngle + (toAngle - fromAngle) * share * share,
          alpha = age <= swingFrames + 10 ? 1 : 1 - (age - swingFrames - 10) / 10,
          trailEnd = Math.PI / 2 - Math.max(fromAngle, angle - 2.2);
        (kit.arc(pivot, swingQuat, length, Math.PI / 2 - angle, trailEnd, length * 0.34, palette[0], alpha, false, 12),
          kit.arc(pivot, swingQuat, length * 1.14, Math.PI / 2 - angle, trailEnd, length * 0.1, palette[2], alpha, false, 10),
          kit.arc(pivot, swingQuat, length * 0.8, Math.PI / 2 - angle, trailEnd, length * 0.14, palette[3], alpha * 0.9, false, 8));
        const tip = pivot
          .clone()
          .addScaledVector(dir, Math.sin(angle) * length)
          .add(vec3(0, Math.cos(angle) * length, 0));
        (kit.ball(tip, length * 0.2, palette[1], alpha, {
          yaw: age * 0.4,
        }),
          kit.box(tip, length * 0.16, palette[2], alpha, {
            yaw: age * 0.3,
            pitch: 0.6,
          }));
      }),
        after(kit, swingFrames - 1, () => {
          (impact(kit, contact, palette, 1.2 * scale, dir, {
            cols: [palette[0], palette[1], palette[2]],
          }),
            kit.spawn(26, (progress, age, spawnSeed) => {
              for (let i = 0; i < 12; i++) {
                const angle = i * 0.524 + kit.rnd(spawnSeed, i) * 0.3,
                  reach = radius * (1 + 1.3 * easeOut(progress)),
                  rise = Math.max(1, (5.5 + 2.5 * kit.rnd(spawnSeed, i + 20)) * age - 0.32 * age * age) * scale;
                kit.box(
                  vec3(feet.x + Math.cos(angle) * reach, rise, feet.z + Math.sin(angle) * reach),
                  [4, 7 + 4 * kit.rnd(spawnSeed, i + 9), 4],
                  i % 3 === 0 ? palette[2] : i % 2 ? palette[0] : palette[1],
                  1 - progress * progress * progress,
                  {
                    yaw: angle,
                  },
                );
              }
            }));
          for (let i = 0; i < 2; i++)
            after(kit, i * 4, () => kit.shock(feet.clone().setY(0.8), 6, (40 + i * 12) * scale, i ? palette[2] : palette[1], 18, 4, false));
          kit.burst(feet.clone().setY(4), 12, 3.4, [palette[0], palette[1], palette[2]], 28, {
            size: 3,
            up: 1.2,
          });
        }));
    },
  },
  SHADOW_COLORS = [
    [104, 70, 190],
    [160, 120, 250],
    [226, 204, 255],
    [30, 16, 60],
  ];
/**
 * A dark portal at pos in the plane of quat: a flat dark disc of radius, a main ring round its rim (turned by spin) and six
 * additive light and hot cubes circling it at twice the spin.
 */
function drawPortal(kit, pos, quat, radius, palette, alpha = 1, spin = 0) {
  (kit.ball(pos, [radius, radius, 1.6], palette[3], alpha, {
    q: quat,
  }),
    kit.arc(pos, roll(quat, spin), radius * 1.08, 0, 6.283, radius * 0.22, palette[0], alpha, false, 12, false));
  for (let i = 0; i < 6; i++) {
    const angle = spin * 2 + i * 1.047;
    kit.box(
      pos.clone().add(vec3(Math.cos(angle) * radius * 1.25, Math.sin(angle) * radius * 1.25, 0).applyQuaternion(quat)),
      radius * 0.26,
      i % 2 ? palette[1] : palette[2],
      alpha,
      {
        add: true,
        q: quat,
      },
    );
  }
}
// Shadow Punch: while live, a dark portal opens in front of the user over 6 frames (turned with show), and a fist pokes in and
// out of it (held out, at half strength, after the first hit). Each hit: a portal opens beside the target (24 × scale back
// toward the user, 26 to a seeded side, 14 up), growing over about 6 frames and fading in over the first 15% and out over the
// last 30% of 26 frames; 2 frames after the hit a fist shoots out of it into the target over 6 frames on a dark arm (with a
// fading light core), staying until frame 20 and fading over the last 6; 4 frames after that, an impact, a starburst and a dark
// ring spreading and thinning at the target's feet over 18 frames.
const SHADOW_PUNCH = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      if (!use.live) return;
      const palette = SHADOW_COLORS,
        user = use.f,
        dir = aim(kit, user, use.t),
        quat = show(dir),
        scale = Math.max(0.9, Math.min(1.5, kit.H(user) / 40)),
        portalPos = kit.front(user, 1.6).add(vec3(0, 2, 0)),
        grow = Math.min(1, use.age / 6),
        frame = kit.frame;
      drawPortal(kit, portalPos, quat, 9 * scale * grow, palette, grow, frame * 0.12);
      const thrust = use.hits.length ? 1 : 0.5 + 0.5 * Math.sin(use.age * 0.6);
      drawFist(
        kit,
        portalPos.clone().addScaledVector(dir, -14 * scale + 12 * scale * thrust),
        2.4 * scale,
        facing(dir),
        dir,
        palette,
        grow * (use.hits.length ? 0.5 : 1),
      );
    },
    hit(use, kit, hit) {
      const palette = SHADOW_COLORS,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        side = perp(dir),
        scale = sizeOf(kit, target),
        contact = near(kit, user, target, dir),
        seed = use.seed + hit.n * 131,
        sideSign = kit.srnd(seed, 1) > 0 ? 1 : -1,
        portalPos = contact
          .clone()
          .addScaledVector(dir, -24 * scale)
          .addScaledVector(side, sideSign * 26 * scale)
          .add(vec3(0, 14 * scale, 0)),
        punchDir = contact.clone().sub(portalPos).normalize(),
        portalQuat = show(punchDir),
        fistQuat = facing(punchDir),
        cell = 4 * scale * Math.max(1, Math.min(1.4, kit.H(user) / 44));
      (kit.spawn(26, (progress, age) => {
        const alpha = progress < 0.15 ? progress / 0.15 : progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1;
        drawPortal(kit, portalPos, portalQuat, 13 * scale * (0.5 + 0.5 * easeOut(progress * 4)), palette, alpha, age * 0.14);
      }),
        after(kit, 2, () => {
          (kit.spawn(20, (progress, age) => {
            const share = Math.min(1, age / 6),
              pos = portalPos.clone().lerp(contact, easeOut(share)),
              alpha = age > 14 ? 1 - (age - 14) / 6 : 1;
            (drawFist(kit, pos, cell, fistQuat, punchDir, palette, alpha),
              kit.bar(portalPos, pos, cell * 1.6, palette[3], 0.8 * alpha, false),
              kit.bar(portalPos, pos, cell * 0.7, palette[1], 0.5 * (1 - share), true));
          }),
            after(kit, 4, () => {
              (impact(kit, contact, palette, 1.1 * scale, punchDir), spikeBurst(kit, contact, fistQuat, 14 * scale, palette, 9, 7, seed));
              const feet = kit.feet(target).setY(0.8),
                radius = (target.radius || 12) * 2;
              kit.spawn(18, (progress) =>
                kit.ring(feet, radius * (0.6 + 0.6 * progress), radius * 0.45 * (1 - progress), palette[3], 0.7 * (1 - progress), false),
              );
            }));
        }));
    },
  },
  KICK_COLORS = [
    [236, 100, 44],
    [255, 176, 110],
    [255, 240, 220],
    [150, 48, 20],
  ],
  // High Jump Kick (a flying knee): while live and before any hit, a light cube spins in a glow low in front of the user; when
  // it is over 5 units up, a ring on the ground below it and five additive streaks falling under its body, otherwise a ring
  // closing in at its feet; while it moves, speed lines and a box afterimage each frame. Each hit: a big bent leg (a cream thigh
  // with a light top edge from the hip to a dark knee ball, an orange shin to a dark shoe) drives its knee into the target's upper
  // body over 5 frames, steeply down from 60 × scale away, following the target as it moves, with three hot streaks along its
  // path that fade as it lands; it stays until frame 36 and fades over the last 8. 4 frames after the hit, a big impact, a
  // starburst, two shock rings 4 frames apart and six pixel stars flying out of the contact over 24 frames. The move's own 2D
  // lights are hidden.
  HIGH_JUMP_KICK = {
    hideParticles: isBigGlow,
    hideLights: () => true,
    frame(use, kit) {
      const user = use.f,
        step = userStep(use),
        speed = step.length();
      if (!use.live || use.hits.length) return;
      const palette = KICK_COLORS,
        body = kit.body(user),
        radius = user.radius || 12,
        height = kit.H(user),
        frame = kit.frame,
        airHeight = Math.max(0, user.z || 0),
        ground = vec3(user.x, 0.8, user.y);
      if (airHeight > 5) {
        kit.ring(ground, radius * 1.6, 2.6, palette[0], 0.7);
        for (let i = 0; i < 5; i++) {
          const angle = i * 1.257 + frame * 0.2;
          kit.box(
            vec3(body.x + Math.cos(angle) * radius, body.y - height * 0.4 - ((frame * 4 + i * 9) % 28), body.z + Math.sin(angle) * radius),
            [1.5, 9, 1.5],
            palette[i % 2 ? 1 : 2],
            0.85,
            {
              add: true,
            },
          );
        }
      } else chargeRing(kit, use, palette[1]);
      if (speed > 1.5) {
        const moveDir = step.clone().multiplyScalar(1 / speed);
        speedLines(kit, body, moveDir, radius, height, [palette[1], palette[0]], frame, 5, 1.6);
        const ghostPos = body.clone();
        kit.spawn(9, (progress) =>
          kit.box(ghostPos, [radius * 1.2, height * 0.5, radius], palette[0], 0.4 * (1 - progress), {
            yaw: Math.atan2(-moveDir.z, moveDir.x),
          }),
        );
      }
      // dir is worked out but not used.
      const dir = aim(kit, user, use.t),
        kneePos = kit.front(user, 1.2).add(vec3(0, -height * 0.15, 0));
      (kit.box(kneePos, 4.4, palette[1], 1, {
        yaw: frame * 0.3,
        pitch: 0.6,
      }),
        kit.glow(kneePos, 9, palette[0], 0.5));
    },
    hit(use, kit, hit) {
      const palette = KICK_COLORS,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        contact = near(kit, user, target, dir),
        seed = use.seed + hit.n * 131,
        feet = kit.feet(target),
        shownQuat = show(dir),
        // Never read.
        unusedSize = 4.2 * scale,
        // The knee ends at the target's upper body, half a radius toward the user, coming in along kickDir (forward and steeply down).
        kneeEnd = kit
          .body(target)
          .add(vec3(0, kit.H(target) * 0.45, 0))
          .addScaledVector(dir, -(target.radius || 12) * 0.5),
        kickDir = dir
          .clone()
          .multiplyScalar(0.5)
          .add(vec3(0, -0.87, 0))
          .normalize(),
        kneeStart = kneeEnd.clone().addScaledVector(kickDir, -60 * scale),
        legWidth = 15 * scale,
        legColor = [255, 226, 170],
        legLight = [255, 250, 230],
        bodyAtHit = kit.body(target);
      (kit.spawn(36, (progress, age) => {
        const share = Math.min(1, age / 5),
          body = kit.body(target),
          knee = kneeStart
            .clone()
            .lerp(kneeEnd, easeOut(share))
            .add(vec3(body.x - bodyAtHit.x, 0, body.z - bodyAtHit.z)),
          alpha = age > 28 ? 1 - (age - 28) / 8 : 1,
          hip = knee
            .clone()
            .addScaledVector(dir, -30 * scale)
            .add(vec3(0, 26 * scale, 0)),
          foot = knee
            .clone()
            .addScaledVector(dir, -30 * scale)
            .add(vec3(0, -6 * scale, 0));
        (kit.bar(hip, knee, legWidth, legColor, alpha, false),
          kit.bar(
            hip.clone().add(vec3(0, legWidth * 0.5, 0)),
            knee.clone().add(vec3(0, legWidth * 0.5, 0)),
            legWidth * 0.4,
            legLight,
            alpha,
            false,
            legWidth * 1.1,
          ),
          kit.bar(knee, foot, legWidth * 0.85, palette[0], alpha, false),
          kit.ball(knee, legWidth * 0.8, palette[3], alpha, {
            yaw: age * 0.2,
          }),
          kit.box(
            foot
              .clone()
              .addScaledVector(dir, 5 * scale)
              .add(vec3(0, -2, 0)),
            [legWidth * 1.8, legWidth * 0.7, legWidth * 0.95],
            palette[3],
            alpha,
            {
              yaw: Math.atan2(-dir.z, dir.x),
            },
          ));
        // Three streaks along the knee's path; adding vec3(0, 0, 0) does nothing.
        for (let i = 0; i < 3; i++)
          kit.bar(
            kneeStart
              .clone()
              .add(vec3(0, 0, 0))
              .addScaledVector(perp(dir), (i - 1) * 8),
            knee
              .clone()
              .addScaledVector(perp(dir), (i - 1) * 8)
              .addScaledVector(kickDir, -18 * scale),
            2,
            palette[2],
            0.7 * (1 - share),
            true,
          );
      }),
        after(kit, 4, () => {
          (impact(kit, contact, palette, 1.5 * scale, dir), spikeBurst(kit, contact, facing(dir), 17 * scale, palette, 10, 9, seed));
          for (let i = 0; i < 2; i++)
            after(kit, i * 4, () => kit.shock(feet.clone().setY(0.8), 6, (40 + i * 12) * scale, palette[1], 18, 4));
          kit.spawn(24, (progress, age, spawnSeed) => {
            for (let i = 0; i < 6; i++) {
              const angle = i * 1.047 + kit.rnd(spawnSeed, i),
                reach = (10 + 30 * easeOut(progress)) * scale;
              kit.voxels(
                'star',
                contact
                  .clone()
                  .add(vec3(Math.cos(angle) * reach, 6 + Math.sin(angle * 1.7) * reach * 0.4 + 10 * progress, Math.sin(angle) * reach)),
                1.5 * (1 - progress * 0.4),
                shownQuat,
                i % 2 ? [255, 226, 110] : palette[1],
                1 - progress * progress,
                false,
                1,
              );
            }
          });
        }));
    },
  },
  KISS_COLORS = [
    [255, 110, 170],
    [255, 176, 214],
    [255, 236, 246],
    [214, 40, 110],
  ],
  // Pixel lips for voxels, and the dark line between them (drawn over the gap in LIPS_SHAPE).
  LIPS_SHAPE = ['.##.##.', '#######', '.......', '#######', '.#####.', '..###..'],
  LIPS_SEAM_SHAPE = ['.......', '.......', '#######', '.......', '.......', '.......'],
  // Draining Kiss: while live and before any hit, pixel lips pulse above a point in front of the user's head, and four pixel
  // hearts float from there to the target in a hump, one every ~7 frames, growing on the way. Each hit: big lips at the contact
  // that grow fast and fade over the last 30% of 38 frames; a heart (with a hot one inside) that grows over the target and drifts
  // up over 38 frames; a burst of pink cubes; two rings widening round the target 4 frames apart. 6 frames after the hit, seven
  // small hearts arc back from the target to the user, one after another, each in a glow; 24 frames after that, two hearts and a
  // green plus rise from the user over 26 frames with a ring at its feet. The def asks for track but never reads the 2D
  // visuals, frame's data and hit's seed are not used, and the move's own 2D lights are hidden.
  DRAINING_KISS = {
    hideParticles: isBigGlow,
    hideLights: () => true,
    track: true,
    frame(use, kit) {
      const palette = KISS_COLORS,
        user = use.f,
        target = use.t,
        data = use.data,
        frame = kit.frame;
      if (!use.live || use.hits.length) return;
      const dir = aim(kit, user, target),
        quat = show(dir),
        mouth = kit.head(user).addScaledVector(dir, user.radius || 12),
        targetBody = kit.body(target),
        alpha = Math.min(1, use.age / 6),
        cell = Math.max(2.8, kit.H(user) * 0.08),
        lipsPos = mouth.clone().add(vec3(0, cell * 2, 0)),
        pulse = 1 + 0.12 * Math.sin(frame * 0.4);
      (kit.voxels(LIPS_SHAPE, lipsPos, cell * pulse, quat, palette[3], alpha, false, 1.4),
        kit.voxels(LIPS_SEAM_SHAPE, lipsPos, cell * pulse, quat, [120, 20, 60], alpha, false, 1.2));
      for (let i = 0; i < 4; i++) {
        const share = (use.age * 0.035 + i / 4) % 1;
        if (share * 28.6 > use.age) continue;
        const pos = mouth.clone().lerp(targetBody, share);
        ((pos.y += Math.sin(share * Math.PI) * 14 + Math.sin(frame * 0.2 + i) * 2),
          kit.voxels(
            'heart',
            pos,
            2 + 2 * share,
            roll(quat, Math.sin(frame * 0.15 + i * 2) * 0.3),
            i % 2 ? palette[0] : palette[3],
            alpha * Math.min(1, 4 * (1 - share)),
            false,
            1.4,
          ));
      }
    },
    hit(use, kit, hit) {
      const palette = KISS_COLORS,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        quat = show(dir),
        scale = sizeOf(kit, target),
        contact = near(kit, user, target, dir),
        body = kit.body(target),
        height = kit.H(target),
        seed = use.seed + hit.n * 131;
      (kit.spawn(38, (progress) => {
        const grow = easeOut(progress * 5),
          alpha = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1,
          lipsPos = contact.clone().addScaledVector(dir, -6);
        (kit.voxels(LIPS_SHAPE, lipsPos, 5 * scale * grow, quat, palette[3], alpha, false, 1.4),
          kit.voxels(LIPS_SEAM_SHAPE, lipsPos, 5 * scale * grow, quat, [120, 20, 60], alpha, false, 1.2));
      }),
        kit.spawn(38, (progress) => {
          const grow = easeOut(progress * 3),
            alpha = progress > 0.65 ? 1 - (progress - 0.65) / 0.35 : 1,
            heartPos = body.clone().add(vec3(0, height * 0.75 + 12 + 10 * progress, 0));
          (kit.voxels('heart', heartPos, 5.2 * scale * grow, quat, palette[0], alpha, false, 1.6),
            kit.voxels('heart', heartPos, 3.3 * scale * grow, quat, palette[2], alpha, false, 2.6));
        }),
        kit.burst(contact, 8, 2.6, [palette[0], palette[1], palette[2]], 24, {
          size: 2.6,
          up: 0.9,
        }));
      for (let i = 0; i < 2; i++)
        after(kit, i * 4, () =>
          kit.spawn(13, (progress) =>
            kit.arc(
              body,
              quat,
              (8 + 26 * easeOut(progress)) * scale,
              0,
              6.283,
              3 * (1 - progress),
              i ? palette[2] : palette[1],
              1 - progress,
              false,
              14,
              false,
            ),
          ),
        );
      after(kit, 6, () => {
        (kit.spawn(40, (progress, age, spawnSeed) => {
          const userBody = kit.body(user);
          for (let i = 0; i < 7; i++) {
            const share = clamp01(progress * 1.5 - i * 0.07);
            if (share <= 0 || share >= 1) continue;
            const pos = body.clone().lerp(userBody, ease(share));
            ((pos.y += Math.sin(share * Math.PI) * (14 + 5 * i)),
              (pos.x += kit.srnd(spawnSeed, i) * 9 * Math.sin(share * Math.PI)),
              (pos.z += kit.srnd(spawnSeed, i + 30) * 9 * Math.sin(share * Math.PI)),
              kit.voxels('heart', pos, 1.5, quat, i % 2 ? palette[0] : palette[1], 1, false, 1.4),
              kit.glow(pos, 6, palette[0], 0.35));
          }
        }),
          after(kit, 24, () =>
            kit.spawn(26, (progress) => {
              const userBody = kit.body(user),
                userHeight = kit.H(user);
              for (let i = -1; i <= 1; i++)
                kit.voxels(
                  i ? 'heart' : 'plus',
                  vec3(
                    userBody.x + i * 10,
                    userBody.y + userHeight * 0.3 + userHeight * 0.7 * easeOut(progress) - Math.abs(i) * 4,
                    userBody.z + Math.abs(i) * 4,
                  ),
                  1.6,
                  i ? quat : null,
                  i ? palette[0] : [110, 230, 130],
                  1 - progress * progress,
                  false,
                  1,
                );
              kit.ring(kit.feet(user).setY(0.8), (user.radius || 12) * (1 + progress), 2.5, palette[1], 0.8 * (1 - progress));
            }),
          ));
      });
    },
  },
  SILVER_COLORS = [
    [196, 208, 228],
    [232, 240, 252],
    [255, 255, 255],
    [128, 146, 186],
  ],
  SHIMMER_COLORS = [
    [176, 214, 255],
    [232, 190, 255],
    [255, 236, 170],
  ];
/** A thin tumbling flake at pos: a flat box 1.9 × 0.42 × 1.2 times size, turned by spin about all three axes. */
function drawFlake(kit, pos, size, color, spin, alpha = 1) {
  kit.box(pos, [size * 1.9, size * 0.42, size * 1.2], color, alpha, {
    yaw: spin,
    pitch: spin * 0.7,
    roll: spin * 1.3,
  });
}
// Silver Wind (silver and pastel flakes; all the move's own 2D particles are hidden): while live and until the gust shows, 14
// flakes circle the user 1.7 radii out, bobbing (fading in over 6 frames). The gust is the move's beam as arch.js segment sees it
// (track lets it read the 2D visuals); once there is one (use.data.fired), each frame a swirl runs along it: a flake every 1.9
// units spirals along the line, wider and bigger toward its end and fading near it, five dark streaks race along it, a faint
// dark core bar, and short additive light arcs every 22 units. A gust under 4 units long draws nothing. Each hit: ten flakes
// spiral up and out round the target over 18 frames; even hits add a small burst and a ring at its feet.
const SILVER_WIND = {
    track: true,
    hideParticles: () => true,
    frame(use, kit) {
      const palette = SILVER_COLORS,
        user = use.f,
        data = use.data,
        frame = kit.frame,
        line = segment(use, kit);
      if (!line) {
        if (use.live && !data.fired) {
          const body = kit.body(user),
            radius = (user.radius || 12) * 1.7,
            height = kit.H(user),
            alpha = Math.min(1, use.age / 6);
          for (let i = 0; i < 14; i++) {
            const angle = frame * 0.32 + i * 0.449,
              bob = Math.sin(angle * 0.7 + i) * height * 0.4;
            drawFlake(
              kit,
              vec3(body.x + Math.cos(angle) * radius, body.y + bob, body.z + Math.sin(angle) * radius),
              2.6,
              i % 4 === 0 ? SHIMMER_COLORS[i % 3] : palette[i % 2],
              angle * 2,
              alpha,
            );
          }
        }
        return;
      }
      data.fired = true;
      const dir = line.p1.clone().sub(line.p0),
        length = dir.length();
      if (length < 4) return;
      dir.multiplyScalar(1 / length);
      const side = vec3().crossVectors(dir, Y_AXIS);
      (side.lengthSq() < 0.01 && side.set(1, 0, 0), side.normalize());
      // side and up are square to the gust; pointAt gives the point distance along it, reach out from it at angle round it.
      const up = vec3().crossVectors(dir, side),
        swirlRadius = 7,
        pointAt = (distance, angle, reach) =>
          line.p0
            .clone()
            .addScaledVector(dir, distance)
            .addScaledVector(side, Math.cos(angle) * reach)
            .addScaledVector(up, Math.sin(angle) * reach);
      for (let i = 0, count = Math.ceil(length / 1.9); i < count; i++) {
        const distance = (i * 1.9 + frame * 5.2) % length,
          share = distance / length,
          angle = distance * 0.11 - frame * 0.3 + (i % 3) * 2.094,
          reach = swirlRadius * (0.5 + 1.3 * share) * (0.6 + 0.6 * kit.rnd(use.seed, i)),
          pos = pointAt(distance, angle, reach);
        (pos.y < 1 && (pos.y = 1),
          drawFlake(
            kit,
            pos,
            2.6 + 2.4 * share,
            i % 5 === 0 ? SHIMMER_COLORS[i % 3] : palette[i % 2],
            angle + frame * 0.4 + i,
            Math.min(1, 4 * (1 - share) + 0.3),
          ));
      }
      for (let i = 0; i < 5; i++) {
        const distance = (frame * 7 + (i * length) / 5) % length,
          streakLength = Math.min(26, length - distance),
          angle = i * 1.257 + frame * 0.05;
        kit.bar(
          pointAt(distance, angle, swirlRadius * 1.2),
          pointAt(distance + streakLength, angle + 0.3, swirlRadius * 1.2),
          1.6,
          palette[3],
          0.9,
          false,
        );
      }
      kit.bar(line.p0, line.p1, 3, palette[3], 0.35, false);
      for (let distance = 8; distance < length; distance += 22) {
        const centre = pointAt(distance, 0, 0);
        kit.arc(
          centre,
          facing(dir),
          swirlRadius * (0.8 + (1.2 * distance) / length),
          frame * 0.2 + distance,
          frame * 0.2 + distance + 2.4,
          1.6,
          palette[1],
          0.7,
          true,
          6,
        );
      }
    },
    hit(use, kit, hit) {
      const palette = SILVER_COLORS,
        target = hit.t,
        body = kit.body(target),
        radius = (target.radius || 12) * 1.5,
        height = kit.H(target),
        seed = use.seed + hit.n * 31;
      (kit.spawn(18, (progress, age) => {
        for (let i = 0; i < 10; i++) {
          const angle = age * 0.5 + i * 0.628 + seed,
            lift = (i / 10 - 0.5) * height * 0.9 + age * 0.8;
          drawFlake(
            kit,
            vec3(
              body.x + Math.cos(angle) * radius * (1 + 0.5 * progress),
              body.y + lift,
              body.z + Math.sin(angle) * radius * (1 + 0.5 * progress),
            ),
            3,
            i % 3 === 0 ? SHIMMER_COLORS[i % 3] : palette[i % 2],
            angle * 2,
            1 - progress * progress,
          );
        }
      }),
        hit.n % 2 === 0 &&
          (kit.burst(body, 6, 2.6, [palette[0], palette[1], SHIMMER_COLORS[0]], 20, {
            size: 2.4,
          }),
          kit.spawn(10, (progress) =>
            kit.ring(kit.feet(target).setY(0.8), radius * (0.8 + progress), 2.4 * (1 - progress), palette[1], 0.8 * (1 - progress), false),
          )));
    },
  },
  // Pixel music notes for voxels: a single note with a flag, and two beamed notes.
  NOTE_SHAPE = ['..###', '..#.#', '..#..', '..#..', '###..', '###..'],
  DOUBLE_NOTE_SHAPE = ['.####', '.#..#', '.#..#', '.#..#', '##.##', '##.##'],
  NOTE_COLORS = [
    [255, 120, 180],
    [110, 200, 255],
    [255, 216, 80],
    [150, 230, 130],
  ],
  // Sing: three rings in note colours pulse out from the user's head toward the target, and seven pixel music notes (single and
  // beamed) float from its head to 4 above the target's head along a wavy hump, each crossing in about 62 frames; a note only
  // starts once its turn comes. Once a note gets near the target (use.data.there), four notes also circle over the target's head
  // with a ring at its feet. The two heads are kept in use.data (from, to) while live, so after the move ends it all stays where
  // it was and fades over 16 frames. No hit effect.
  SING = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      const frame = kit.frame,
        data = use.data,
        user = use.f,
        target = use.t,
        fadeOut = use.live ? 0 : (frame - use.ended) / 16;
      if (fadeOut >= 1) return;
      const from = use.live ? (data.from = kit.head(user)) : data.from,
        to = use.live ? (data.to = kit.head(target).add(vec3(0, 4, 0))) : data.to;
      if (!from || !to) return;
      const dir = aim(kit, user, target),
        quat = show(dir),
        side = perp(dir),
        alpha = Math.min(1, use.age / 6) * (1 - fadeOut),
        noteCount = 7,
        speed = 0.016,
        orbitRadius = (target.radius || 12) * 1.3;
      for (let i = 0; i < 3; i++) {
        const phase = (frame * 0.04 + i / 3) % 1;
        kit.arc(
          from.clone().addScaledVector(dir, 4 + phase * 14),
          facing(dir),
          4 + 9 * phase,
          0,
          6.283,
          2 * (1 - phase),
          NOTE_COLORS[i],
          alpha * (1 - phase),
          false,
          10,
          false,
        );
      }
      let arrived = false;
      for (let i = 0; i < noteCount; i++) {
        const share = (i / noteCount + use.age * speed) % 1;
        if (share / speed > use.age) continue;
        share > 0.86 && (arrived = true);
        const pos = from.clone().lerp(to, share);
        ((pos.y += Math.sin(share * Math.PI) * 12 + Math.sin(share * 9 + frame * 0.15 + i) * 6),
          pos.addScaledVector(side, Math.sin(share * 7 + i * 2) * 6));
        const cell = 1.5 + 1.2 * Math.sin(share * Math.PI),
          noteQuat = roll(quat, Math.sin(frame * 0.2 + i * 1.7) * 0.35),
          color = NOTE_COLORS[i % 4],
          noteAlpha = alpha * Math.min(1, 6 * (1 - share), 8 * share + 0.2);
        kit.voxels(i % 3 === 0 ? DOUBLE_NOTE_SHAPE : NOTE_SHAPE, pos, cell, noteQuat, color, noteAlpha, false, 1.6);
      }
      if (arrived || data.there) {
        data.there = true;
        for (let i = 0; i < 4; i++) {
          const angle = frame * 0.09 + i * 1.571,
            pos = vec3(
              to.x + Math.cos(angle) * orbitRadius,
              to.y + 4 + Math.sin(frame * 0.13 + i * 2) * 4,
              to.z + Math.sin(angle) * orbitRadius,
            );
          kit.voxels(
            i % 2 ? DOUBLE_NOTE_SHAPE : NOTE_SHAPE,
            pos,
            1.6,
            roll(quat, Math.sin(frame * 0.2 + i) * 0.3),
            NOTE_COLORS[i],
            alpha,
            false,
            1.6,
          );
        }
        kit.ring(kit.feet(target).setY(0.8), orbitRadius * (1 + 0.2 * Math.sin(frame * 0.2)), 2.4, NOTE_COLORS[1], 0.5 * alpha, false);
      }
    },
  },
  SOUND_COLORS = [
    [236, 196, 110],
    [255, 228, 160],
    [255, 250, 226],
    [170, 120, 56],
  ],
  /**
   * A shout. While live, three pairs of rings (one square to the line to the target, one turned with show) pulse out from the
   * user's head toward the target, and five short additive rays dart out of its head in a cone. Each hit (bigger on later hits:
   * boost = 1 + 0.35 × min(3, hit.n) × opts.grow): three ring pairs travel one after another from the head to the target's
   * body within 12 frames, widening; a ring with cubes kicked up runs along the ground from the user's feet to the target's; 8
   * frames after the hit, an impact, a ring pair widening at the body and a shock ring at its feet.
   * opts: colors (default SOUND_COLORS); grow (default 1).
   */
  shout = (opts = {}) => ({
    hideParticles: isBigGlow,
    frame(use, kit) {
      if (!use.live) return;
      const palette = opts.colors || SOUND_COLORS,
        user = use.f,
        dir = aim(kit, user, use.t),
        head = kit.head(user),
        frame = kit.frame,
        quat = facing(dir),
        shownQuat = show(dir),
        alpha = Math.min(1, use.age / 5);
      for (let i = 0; i < 3; i++) {
        const phase = (frame * 0.06 + i / 3) % 1,
          centre = head.clone().addScaledVector(dir, 5 + phase * 22);
        (kit.arc(
          centre,
          quat,
          4 + 12 * phase,
          0,
          6.283,
          2.6 * (1 - phase * 0.6),
          i % 2 ? palette[0] : palette[1],
          alpha * (1 - phase),
          false,
          12,
          false,
        ),
          kit.arc(centre, shownQuat, 4 + 12 * phase, 0, 6.283, 1.4 * (1 - phase * 0.6), palette[3], alpha * (1 - phase), false, 12, false));
      }
      for (let i = 0; i < 5; i++) {
        const angle = i * 1.257 + 0.3,
          rayDir = vec3(0, Math.sin(angle), 0).addScaledVector(perp(dir), Math.cos(angle)).multiplyScalar(0.5).add(dir).normalize(),
          distance = 8 + ((frame * 2 + i * 5) % 12);
        kit.bar(
          head.clone().addScaledVector(rayDir, distance),
          head.clone().addScaledVector(rayDir, distance + 7),
          1.6,
          palette[1],
          0.8 * alpha,
          true,
        );
      }
    },
    hit(use, kit, hit) {
      const palette = opts.colors || SOUND_COLORS,
        user = use.f,
        target = hit.t,
        head = kit.head(user),
        body = kit.body(target),
        dir = body.clone().sub(head),
        distance = dir.length() || 1,
        boost = 1 + 0.35 * Math.min(3, hit.n) * (opts.grow ?? 1),
        scale = sizeOf(kit, target),
        // Not used.
        seed = use.seed + hit.n * 37;
      dir.multiplyScalar(1 / distance);
      const quat = facing(dir),
        shownQuat = show(dir),
        userFeet = kit.feet(user).setY(0.8),
        targetFeet = kit.feet(target).setY(0.8);
      (kit.spawn(12, (progress) => {
        for (let i = 0; i < 3; i++) {
          const share = clamp01(progress * 1.25 - i * 0.1);
          if (share <= 0) continue;
          const pos = head.clone().addScaledVector(dir, share * distance),
            radius = (5 + share * 20) * boost,
            alpha = 1 - progress * progress * progress;
          (kit.arc(pos, quat, radius, 0, 6.283, 5 * boost * (1 - share * 0.4), i % 2 ? palette[1] : palette[0], alpha, false, 14, false),
            kit.arc(pos, shownQuat, radius * 0.92, 0, 6.283, 2.4 * boost, palette[3], alpha, false, 14, false));
        }
      }),
        kit.spawn(12, (progress, age, spawnSeed) => {
          const share = clamp01(progress * 1.25),
            pos = userFeet.clone().lerp(targetFeet, share);
          kit.ring(pos, 8 * boost + 6 * share, 3, palette[1], 0.7 * (1 - progress), false);
          for (let i = 0; i < 3; i++)
            kit.box(
              pos
                .clone()
                .add(
                  vec3(kit.srnd(spawnSeed + age, i) * 12, 1.5 + kit.rnd(spawnSeed + age, i + 4) * 5, kit.srnd(spawnSeed + age, i + 8) * 12),
                ),
              2.6,
              palette[i % 2 ? 3 : 0],
              0.9,
              {
                yaw: age + i,
              },
            );
        }),
        after(kit, 8, () => {
          (impact(kit, body, palette, 0.9 * scale * boost, dir),
            kit.spawn(12, (progress) => {
              (kit.arc(
                body,
                quat,
                (8 + 30 * easeOut(progress)) * boost,
                0,
                6.283,
                4 * (1 - progress),
                palette[0],
                1 - progress,
                false,
                14,
                false,
              ),
                kit.arc(
                  body,
                  shownQuat,
                  (8 + 30 * easeOut(progress)) * boost,
                  0,
                  6.283,
                  3 * (1 - progress),
                  palette[1],
                  1 - progress,
                  false,
                  14,
                  false,
                ));
            }),
            kit.shock(targetFeet, 6, 36 * scale * boost, palette[1], 16, 3.5, false));
        }));
    },
  }),
  // Boomburst (in sound golds; the move's own big glows, its 2D particles with add false and its lights are hidden): while live
  // and until it fires, ten cubes are drawn in to the user from four radii out, a ring pulses at its feet and a ball grows in its
  // body over 20 frames. The first hit fires it (use.data.fired), all from the user: three waves 4 frames apart, each a ring on the ground
  // (with a hot additive ring inside) and two crossing half-circle arcs standing over the user, spreading over 18 frames to 24
  // units past the target (at least 90); a big burst of cubes from its body; a ring of rocks heaved up and dropped as the wave
  // passes (24 frames); and a burst of earth at its feet. Every hit: an impact on the target and a ring widening at its body.
  BOOMBURST = {
    hideParticles: (visual) => isBigGlow(visual) || visual.add === false,
    hideLights: () => true,
    frame(use, kit) {
      if (!use.live || use.data.fired) return;
      const palette = SOUND_COLORS,
        user = use.f,
        body = kit.body(user),
        frame = kit.frame,
        grow = Math.min(1, use.age / 20),
        radius = (user.radius || 12) * 1.6;
      for (let i = 0; i < 10; i++) {
        const inward = 1 - ((frame * 0.05 + i / 10) % 1),
          angle = i * 0.628 + frame * 0.05;
        kit.box(
          vec3(
            body.x + Math.cos(angle) * radius * (1 + 3 * inward),
            body.y + Math.sin(angle * 1.7 + i) * radius * inward,
            body.z + Math.sin(angle) * radius * (1 + 3 * inward),
          ),
          2 + 2 * (1 - inward),
          i % 2 ? palette[0] : palette[1],
          0.9 * (1 - inward * 0.6),
          {
            yaw: angle,
          },
        );
      }
      (kit.ring(kit.feet(user).setY(0.8), radius * (1.6 - 0.5 * ((frame * 0.08) % 1)), 3, palette[1], 0.7 * grow, false),
        kit.ball(body, 3 + 4 * grow, palette[0], 0.9, {
          yaw: frame * 0.3,
        }));
    },
    hit(use, kit, hit) {
      const palette = SOUND_COLORS,
        data = use.data,
        user = use.f,
        target = hit.t,
        scale = sizeOf(kit, target);
      if (!data.fired) {
        data.fired = true;
        const userBody = kit.body(user),
          feet = kit.feet(user).setY(0.8),
          reach = Math.max(90, Math.hypot(target.x - user.x, target.y - user.y) + 24),
          groundColors = paletteOf('ground'),
          arcAngle = Math.atan2(-(target.y - user.y), target.x - user.x) + 0.6;
        for (let i = 0; i < 3; i++)
          after(kit, i * 4, () =>
            kit.spawn(18, (progress) => {
              const radius = 10 + (reach - 10) * easeOut(progress),
                alpha = 1 - progress * progress,
                width = 6 * (1 - progress * 0.6),
                color = i % 2 ? palette[1] : palette[0];
              (kit.ring(feet, radius, width * 1.4, color, alpha, false),
                kit.ring(feet.clone().setY(1), radius * 0.94, 2, palette[2], alpha * 0.8, true));
              for (let j = 0; j < 2; j++) {
                const arcQuat = new THREE.Quaternion().setFromAxisAngle(Y_AXIS, arcAngle + j * 1.571 + i * 0.52);
                (kit.arc(
                  vec3(userBody.x, 0, userBody.z),
                  arcQuat,
                  radius,
                  0.08,
                  Math.PI - 0.08,
                  width * 1.5,
                  color,
                  alpha * 0.95,
                  false,
                  11,
                  false,
                ),
                  kit.arc(
                    vec3(userBody.x, 0, userBody.z),
                    arcQuat,
                    radius,
                    0.08,
                    Math.PI - 0.08,
                    width * 1.5,
                    i % 2 ? palette[0] : palette[3],
                    alpha * 0.95,
                    false,
                    11,
                    false,
                    true,
                  ));
              }
            }),
          );
        (kit.burst(userBody, 26, 5.4, [palette[0], palette[1], palette[3]], 36, {
          size: 3.8,
        }),
          kit.spawn(24, (progress, age, seed) => {
            const radius = 10 + (reach - 10) * easeOut(progress * 1.3);
            for (let i = 0; i < 16; i++) {
              const angle = i * 0.393 + kit.rnd(seed, i),
                rockHeight = (6 + 8 * kit.rnd(seed, i + 20)) * Math.sin(Math.min(1, progress * 1.4) * Math.PI);
              rockHeight < 0.5 ||
                kit.box(
                  vec3(feet.x + Math.cos(angle) * radius, rockHeight * 0.5, feet.z + Math.sin(angle) * radius),
                  [5, rockHeight, 4],
                  i % 2 ? groundColors[0] : groundColors[3],
                  1,
                  {
                    yaw: -angle,
                  },
                );
            }
          }),
          kit.burst(feet.clone().setY(3), 14, 4.6, [groundColors[0], groundColors[1], groundColors[3]], 34, {
            size: 4.4,
            up: 0.9,
          }));
      }
      const targetBody = kit.body(target),
        dir = aim(kit, user, target);
      (impact(kit, targetBody, palette, 1.2 * scale, dir),
        kit.spawn(12, (progress) =>
          kit.arc(
            targetBody,
            show(dir),
            (8 + 26 * easeOut(progress)) * scale,
            0,
            6.283,
            4 * (1 - progress),
            palette[1],
            1 - progress,
            false,
            14,
            false,
          ),
        ));
    },
  },
  /**
   * arch.js buff(opts) (shapes orbiting the user, rings rising up it, a glow and cubes while it runs; a flash, a shock ring and,
   * unless opts.arrows is false, arrows when it ends) plus drawings of its own: drawExtra(use, kit, alpha) every frame while the
   * move runs and for 16 frames after, with alpha fading in over 10 frames and out over those 16; onEnd(use, kit) after buff's
   * end. Errors in either go to warnOnce.
   */
  buffWith = (opts, drawExtra, onEnd) => {
    const base = buff(opts);
    return {
      ...base,
      frame(use, kit) {
        base.frame(use, kit);
        const frame = kit.frame,
          fadeOut = use.live ? 0 : (frame - use.ended) / 16;
        if (fadeOut < 1)
          try {
            drawExtra(use, kit, Math.min(1, use.age / 10) * (1 - fadeOut));
          } catch (error) {
            warnOnce(error);
          }
      },
      end(use, kit) {
        if ((base.end?.(use, kit), onEnd))
          try {
            onEnd(use, kit);
          } catch (error) {
            warnOnce(error);
          }
      },
    };
  },
  GRASS_COLORS = [
    [110, 230, 130],
    [190, 255, 190],
    [240, 255, 240],
    [40, 160, 80],
  ],
  SUN_GOLD = [255, 214, 70],
  // Synthesis (buffWith in greens: five leaves orbit, no arrows): a pixel sun hangs above the user, growing over 12 frames and
  // turning, with a pale centre and a glow; five pulsing additive sunbeams run from it to the ground round the user; three green
  // plus signs rise up its body. When it ends, two green shock rings 4 frames apart.
  SYNTHESIS = buffWith(
    {
      colors: GRASS_COLORS,
      shape: 'leaf',
      n: 5,
      px: 1.5,
      arrows: false,
    },
    (use, kit, alpha) => {
      const user = use.f,
        frame = kit.frame,
        body = kit.body(user),
        height = kit.H(user),
        radius = user.radius || 12,
        dir = aim(kit, user, use.t),
        quat = show(dir),
        sunPos = kit.feet(user).add(vec3(-10, height + 34, -8)),
        grow = easeOut(use.age / 12);
      (kit.voxels('sun', sunPos, 3.4 * grow, roll(quat, frame * 0.03), SUN_GOLD, alpha, false, 1.4),
        kit.voxels('seed', sunPos, 3.4 * grow, quat, [255, 244, 180], alpha, false, 2.2),
        kit.glow(sunPos, 20, SUN_GOLD, 0.3 * alpha));
      for (let i = 0; i < 5; i++) {
        const angle = i * 1.257 + 0.4,
          ground = vec3(body.x + Math.cos(angle) * radius * 1.1, 1, body.z + Math.sin(angle) * radius * 1.1),
          pulse = 0.5 + 0.5 * Math.sin(frame * 0.25 + i * 2);
        kit.bar(sunPos, ground, 2.2 + 1.6 * pulse, SUN_GOLD, 0.3 * alpha * (0.5 + 0.5 * pulse), true);
      }
      for (let i = 0; i < 3; i++) {
        const rise = (frame * 0.03 + i / 3) % 1;
        kit.voxels(
          'plus',
          vec3(body.x + (i - 1) * radius * 0.9, body.y + rise * height * 0.9, body.z + (i % 2) * 5),
          1.6,
          quat,
          GRASS_COLORS[i % 2],
          alpha * (1 - rise),
          false,
          1,
        );
      }
    },
    (use, kit) => {
      const user = use.f,
        feet = kit.feet(user);
      for (let i = 0; i < 2; i++) after(kit, i * 4, () => kit.shock(feet.clone().setY(0.8), 6, 36, GRASS_COLORS[i], 18, 3.5, false));
    },
  ),
  ROOT_COLORS = [
    [122, 84, 44],
    [156, 112, 62],
    [88, 58, 30],
  ],
  // Ingrain (buffWith in greens: three small leaves orbit, no rising rings or arrows): seven roots grow out along the ground from
  // the user's feet over 22 frames, each six brown bars that wander by seeded turns and thin out, with a grass blade at every
  // other joint; a light dot slides in toward the user along each root's first heading every ~33 frames; a ring at its feet.
  // When it ends, three green plus signs rise up its body over 24 frames.
  INGRAIN = buffWith(
    {
      colors: GRASS_COLORS,
      shape: 'leaf',
      n: 3,
      px: 1.2,
      arrows: false,
      rings: false,
    },
    (use, kit, alpha) => {
      const user = use.f,
        frame = kit.frame,
        feet = kit.feet(user),
        radius = user.radius || 12,
        grow = easeOut(use.age / 22),
        rootCount = 7;
      for (let i = 0; i < rootCount; i++) {
        const angle = (i * 6.283) / rootCount + kit.rnd(use.seed, i) * 0.5;
        let from = vec3(feet.x + Math.cos(angle) * radius * 0.5, 1.4, feet.z + Math.sin(angle) * radius * 0.5),
          heading = angle;
        const segments = 6,
          grown = grow * segments;
        for (let j = 0; j < segments && !(j >= grown); j++) {
          const share = Math.min(1, grown - j);
          heading += kit.srnd(use.seed, i * 10 + j) * 0.6;
          const step = (8 + 3 * kit.rnd(use.seed, i * 10 + j + 5)) * share,
            to = vec3(from.x + Math.cos(heading) * step, 1.2 + 1.4 * Math.abs(Math.sin(j * 1.3 + i)), from.z + Math.sin(heading) * step),
            width = 4.4 - j * 0.55;
          (kit.bar(from, to, width, ROOT_COLORS[(j + i) % 3], alpha, false),
            j % 2 === 1 &&
              share >= 1 &&
              kit.spike(
                to.clone().setY(0),
                6 + 3 * Math.sin(frame * 0.2 + j + i),
                2.6,
                j % 4 === 1 ? GRASS_COLORS[0] : GRASS_COLORS[3],
                alpha,
                {
                  dir: vec3(Math.cos(heading) * 0.3, 1, Math.sin(heading) * 0.3).normalize(),
                },
              ),
            (from = to));
        }
        const phase = 1 - ((frame * 0.03 + i / rootCount) % 1),
          reach = radius * 0.5 + grow * 52 * phase;
        kit.ball(
          vec3(feet.x + Math.cos(angle) * reach, 3.4, feet.z + Math.sin(angle) * reach),
          2.2,
          GRASS_COLORS[1],
          alpha * (0.4 + 0.6 * (1 - phase)),
          {
            add: true,
          },
        );
      }
      kit.ring(feet.clone().setY(0.8), radius * 1.3, 2.6, GRASS_COLORS[0], 0.6 * alpha, false);
    },
    (use, kit) => {
      const user = use.f,
        body = kit.body(user),
        height = kit.H(user),
        quat = show(aim(kit, user, use.t));
      kit.spawn(24, (progress) => {
        for (let i = -1; i <= 1; i++)
          kit.voxels(
            'plus',
            vec3(body.x + i * 10, body.y + height * 0.2 + height * 0.6 * easeOut(progress) - Math.abs(i) * 4, body.z),
            1.6,
            quat,
            GRASS_COLORS[i ? 0 : 1],
            1 - progress * progress,
            false,
            1,
          );
      });
    },
  ),
  CALM_COLORS = [
    [244, 96, 190],
    [255, 170, 228],
    [255, 236, 250],
    [150, 40, 130],
  ],
  CALM_BLUE = [130, 170, 255],
  // A pixel eye in layers for voxels (outline, white, iris, pupil), and the same eye shut.
  EYE_RING_SHAPE = ['..#####..', '.#.....#.', '#.......#', '.#.....#.', '..#####..'],
  EYE_WHITE_SHAPE = ['.........', '..#####..', '.#######.', '..#####..', '.........'],
  EYE_IRIS_SHAPE = ['.........', '...###...', '...###...', '...###...', '.........'],
  EYE_PUPIL_SHAPE = ['.........', '.........', '....#....', '.........', '.........'],
  EYE_SHUT_SHAPE = ['.........', '.........', '#########', '.#######.', '.........'],
  // Calm Mind (buffWith in pinks: no orbiting shapes or rising rings; arrows when it ends): a big pixel eye floats above the
  // user's head, turned with show and slowly swaying from side to side; it is shut for the first 12 frames, then open. A blue
  // ring turns round it with four cubes on it; three rings spread from the user's feet; six cubes bob round the user.
  CALM_MIND = buffWith(
    {
      colors: CALM_COLORS,
      shape: null,
      rings: false,
    },
    (use, kit, alpha) => {
      const user = use.f,
        frame = kit.frame,
        feet = kit.feet(user),
        radius = user.radius || 12,
        height = kit.H(user),
        dir = aim(kit, user, use.t),
        quat = show(dir).premultiply(new THREE.Quaternion().setFromAxisAngle(Y_AXIS, Math.sin(use.age * 0.07) * 0.6)),
        eyePos = kit.feet(user).add(vec3(0, height + 18 + Math.sin(frame * 0.08) * 1.5, 0)),
        isOpen = use.age > 12,
        cell = Math.max(4, height * 0.1);
      (isOpen
        ? (kit.voxels(EYE_RING_SHAPE, eyePos, cell, quat, CALM_COLORS[3], alpha, false, 1),
          kit.voxels(EYE_WHITE_SHAPE, eyePos, cell, quat, [255, 250, 255], alpha, false, 1.2),
          kit.voxels(EYE_IRIS_SHAPE, eyePos, cell, quat, CALM_COLORS[0], alpha, false, 1.8),
          kit.voxels(EYE_PUPIL_SHAPE, eyePos, cell, quat, [50, 10, 70], alpha, false, 2.6))
        : kit.voxels(EYE_SHUT_SHAPE, eyePos, cell, quat, CALM_COLORS[3], alpha, false, 1.2),
        kit.arc(eyePos, roll(quat, frame * 0.02), cell * 6.2, 0, 6.283, 2.4, CALM_BLUE, alpha * 0.9, false, 12, false));
      for (let i = 0; i < 4; i++) {
        const angle = frame * 0.02 + i * 1.571,
          spoke = vec3(Math.cos(angle), Math.sin(angle), 0).applyQuaternion(quat);
        kit.box(eyePos.clone().addScaledVector(spoke, cell * 6.2), 4, i % 2 ? CALM_COLORS[0] : CALM_COLORS[2], alpha, {
          q: quat,
        });
      }
      for (let i = 0; i < 3; i++) {
        const phase = (use.age * 0.014 + i / 3) % 1;
        kit.ring(
          feet.clone().setY(0.8),
          radius * (1 + 3 * phase),
          3.4 * (1 - phase * 0.5),
          i % 2 ? CALM_BLUE : CALM_COLORS[1],
          alpha * (1 - phase),
          false,
        );
      }
      for (let i = 0; i < 6; i++) {
        const angle = i * 1.047 + frame * 0.02,
          cubeY = height * 0.3 + Math.sin(frame * 0.06 + i * 1.4) * height * 0.25;
        kit.box(
          vec3(feet.x + Math.cos(angle) * radius * 1.6, cubeY, feet.z + Math.sin(angle) * radius * 1.6),
          3,
          i % 2 ? CALM_BLUE : CALM_COLORS[0],
          alpha,
          {
            yaw: frame * 0.03 + i,
            pitch: 0.6,
          },
        );
      }
    },
  ),
  FOCUS_ENERGY_COLORS = [
    [255, 150, 60],
    [255, 210, 130],
    [255, 246, 220],
    [200, 60, 30],
  ],
  TARGET_RED = [255, 60, 50],
  // Focus Energy (buffWith in oranges: no orbiting shapes or rising rings; arrows when it ends): twelve streaks rush in to the
  // user's body from all round (from 4.2 radii out), shrinking as they come; a red target sight hangs above its head, closing
  // from radius 27 to 13 over 26 frames: a turning red ring with a dark outer ring and four red spokes, a hot centre cube with a
  // red diamond, and an orange ring with four spokes turned a quarter turn and spinning the other way. A ring closes in at the
  // user's feet every ~33 frames.
  FOCUS_ENERGY = buffWith(
    {
      colors: FOCUS_ENERGY_COLORS,
      shape: null,
      rings: false,
    },
    (use, kit, alpha) => {
      const user = use.f,
        frame = kit.frame,
        body = kit.body(user),
        radius = user.radius || 12,
        height = kit.H(user),
        dir = aim(kit, user, use.t),
        quat = show(dir);
      for (let i = 0; i < 12; i++) {
        const inward = 1 - ((frame * 0.06 + kit.rnd(use.seed, i)) % 1),
          angle = i * 0.524,
          elevation = kit.srnd(use.seed, i + 20) * 0.9,
          streakDir = vec3(Math.cos(angle) * Math.cos(elevation), Math.sin(elevation) * 0.8 + 0.2, Math.sin(angle) * Math.cos(elevation)),
          reach = radius * (1 + 3.2 * inward);
        kit.bar(
          body.clone().addScaledVector(streakDir, reach),
          body.clone().addScaledVector(streakDir, reach + 9 * inward + 3),
          2 * (0.5 + inward),
          i % 3 ? FOCUS_ENERGY_COLORS[1] : FOCUS_ENERGY_COLORS[0],
          alpha * (1 - inward * 0.5),
          i % 3 === 0,
        );
      }
      const reticlePos = kit.feet(user).add(vec3(0, height + 28, 0)),
        phase = (use.age * 0.03) % 1,
        reticleRadius = 13 + 14 * (1 - easeOut(Math.min(1, use.age / 26)));
      (kit.arc(reticlePos, roll(quat, frame * 0.05), reticleRadius, 0, 6.283, 4.4, TARGET_RED, alpha, false, 14, false),
        kit.arc(reticlePos, roll(quat, frame * 0.05), reticleRadius * 1.2, 0, 6.283, 1.8, [110, 14, 20], alpha, false, 14, false));
      for (let i = 0; i < 4; i++) {
        const spoke = vec3(Math.cos(i * 1.571 + frame * 0.05), Math.sin(i * 1.571 + frame * 0.05), 0).applyQuaternion(quat);
        kit.bar(
          reticlePos.clone().addScaledVector(spoke, reticleRadius * 0.5),
          reticlePos.clone().addScaledVector(spoke, reticleRadius * 1.55),
          4.4,
          TARGET_RED,
          alpha,
          false,
        );
      }
      (kit.box(reticlePos, 5, FOCUS_ENERGY_COLORS[2], alpha, {
        q: quat,
      }),
        kit.box(reticlePos, 3, TARGET_RED, alpha, {
          q: roll(quat, 0.785),
        }));
      const sideQuat = new THREE.Quaternion().setFromAxisAngle(Y_AXIS, Math.PI / 2).premultiply(quat);
      kit.arc(
        reticlePos,
        roll(sideQuat, -frame * 0.05),
        reticleRadius * 0.86,
        0,
        6.283,
        4,
        FOCUS_ENERGY_COLORS[0],
        alpha,
        false,
        12,
        false,
      );
      for (let i = 0; i < 4; i++) {
        const spoke = vec3(Math.cos(i * 1.571 - frame * 0.05), Math.sin(i * 1.571 - frame * 0.05), 0).applyQuaternion(sideQuat);
        kit.bar(
          reticlePos.clone().addScaledVector(spoke, reticleRadius * 0.5),
          reticlePos.clone().addScaledVector(spoke, reticleRadius * 1.25),
          3.4,
          FOCUS_ENERGY_COLORS[0],
          alpha,
          false,
        );
      }
      kit.ring(kit.feet(user).setY(0.8), radius * (2.6 - 1.6 * phase), 2.6, FOCUS_ENERGY_COLORS[0], 0.8 * phase * alpha, false);
    },
  ),
  IRON_COLORS = [
    [150, 162, 186],
    [200, 212, 232],
    [236, 244, 255],
    [84, 94, 120],
  ],
  // Iron Defense: while live (and for 14 frames after, spreading out as they fade), sixteen steel plates in two rows swing in
  // from 3.2 times as far out, turning, and close round the user over 14 frames into a shell, each with a light inner plate and
  // two hot rivets; once it is shut, a hot ring climbs the shell every 20 frames, and the first time a shock ring and a burst of
  // sparks clang out (use.data.clang); a ring at its feet. When it ends: a pixel shield grows above its head and rises, fading
  // over 30 frames, and two blue arrows rise at its sides over 28 frames.
  IRON_DEFENSE = {
    frame(use, kit) {
      const frame = kit.frame,
        user = use.f,
        fadeOut = use.live ? 0 : (frame - use.ended) / 14;
      if (fadeOut >= 1) return;
      const palette = IRON_COLORS,
        body = kit.body(user),
        feet = kit.feet(user),
        radius = (user.radius || 12) * 1.25 + 4,
        height = kit.H(user),
        close = easeOut(use.age / 14),
        alpha = Math.min(1, use.age / 5) * (1 - fadeOut),
        plateCount = 8,
        closed = use.age > 14;
      for (let tier = 0; tier < 2; tier++)
        for (let i = 0; i < plateCount; i++) {
          const angle = (i * 6.283) / plateCount + tier * 0.39 + (1 - close) * 1.2,
            reach = radius * (1 + 2.2 * (1 - close)) + fadeOut * 16,
            plateWidth = radius * 0.86,
            plateHeight = height * 0.48,
            pos = vec3(
              feet.x + Math.cos(angle) * reach,
              Math.max(0, user.z || 0) + plateHeight * (0.55 + tier * 1) + (1 - close) * (tier ? 14 : -4),
              feet.z + Math.sin(angle) * reach,
            );
          (kit.box(pos, [plateWidth, plateHeight, 2.6], (i + tier) % 2 ? palette[0] : palette[3], alpha, {
            yaw: -angle + Math.PI / 2,
          }),
            kit.box(
              pos.clone().add(vec3(Math.cos(angle) * 1.2, 0, Math.sin(angle) * 1.2)),
              [plateWidth * 0.7, plateHeight * 0.7, 1.6],
              palette[1],
              alpha,
              {
                yaw: -angle + Math.PI / 2,
              },
            ));
          for (const sign of [-1, 1])
            kit.box(
              pos
                .clone()
                .add(
                  vec3(
                    Math.cos(angle) * 2 - Math.sin(angle) * sign * plateWidth * 0.38,
                    plateHeight * 0.36,
                    Math.sin(angle) * 2 + Math.cos(angle) * sign * plateWidth * 0.38,
                  ),
                ),
              1.6,
              palette[2],
              alpha,
            );
        }
      if (closed) {
        const phase = ((use.age - 14) * 0.05) % 1,
          ringY = Math.max(0, user.z || 0) + phase * height * 1.1;
        (kit.ring(vec3(feet.x, ringY, feet.z), radius * 1.06, 3, palette[2], alpha * (1 - phase)),
          use.data.clang ||
            ((use.data.clang = true),
            kit.shock(feet.clone().setY(0.8), radius, radius * 2.6, palette[1], 14, 4, false),
            kit.burst(body, 10, 3.4, [[255, 220, 110], palette[2], palette[1]], 16, {
              size: 2,
              add: true,
            })));
      }
      kit.ring(feet.clone().setY(0.8), radius * 1.2, 3, palette[0], 0.8 * alpha, false);
    },
    end(use, kit) {
      const user = use.f,
        palette = IRON_COLORS,
        body = kit.body(user),
        height = kit.H(user),
        quat = show(aim(kit, user, use.t)),
        shieldPos = kit.feet(user).add(vec3(0, height + 12, 0));
      (kit.spawn(30, (progress) => {
        const grow = easeOut(progress * 3),
          alpha = progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1;
        (kit.voxels('shield', shieldPos.clone().add(vec3(0, 6 * progress, 0)), 2.8 * grow, quat, palette[0], alpha, false, 1.4),
          kit.voxels('shield', shieldPos.clone().add(vec3(0, 6 * progress, 0)), 1.9 * grow, quat, palette[2], alpha, false, 2.4));
      }),
        kit.spawn(28, (progress) => {
          for (let sign = -1; sign <= 1; sign += 2)
            kit.voxels(
              'arrow',
              vec3(body.x + sign * 12, body.y + height * 0.1 + height * 0.8 * easeOut(progress), body.z),
              1.7,
              quat,
              [120, 190, 255],
              1 - progress * progress,
              false,
              1.2,
            );
        }));
    },
  },
  PROTECT_COLORS = [
    [70, 214, 150],
    [150, 255, 210],
    [232, 255, 246],
    [26, 138, 96],
  ],
  // The rows of Protect's dome: [elevation (radians up from the ground), tiles in the row].
  DOME_ROWS = [
    [0.17, 10],
    [0.6, 8],
    [1, 6],
    [1.36, 3],
  ];
/**
 * A dome of square tiles over fighter: the DOME_ROWS on a squashed sphere (1.7 radii + 6 wide, 1.05 × the height + 8 tall),
 * every other row turned the other way by spin. Each tile is a flat box laid on the surface (green and dark by turns; the ones
 * facing world -z are drawn more solid, 0.8 against 0.42 × alpha) with a small additive light tile on it, pushed out along its
 * normal by push + (1 - grow) × 30. Returns { g: feet, R: the dome's radius, Hh: its height }.
 */
function drawDome(kit, fighter, alpha, grow, spin, push) {
  const feet = kit.feet(fighter),
    radius = (fighter.radius || 12) * 1.7 + 6,
    height = kit.H(fighter) * 1.05 + 8;
  let row = 0;
  for (const [elevation, count] of DOME_ROWS) {
    for (let i = 0; i < count; i++) {
      const angle = (i * 6.283) / count + spin * (row % 2 ? -1 : 1) + row * 0.4,
        x = Math.cos(angle) * Math.cos(elevation),
        y = Math.sin(elevation),
        z = Math.sin(angle) * Math.cos(elevation),
        normal = vec3(x / radius, y / height, z / radius).normalize(),
        pos = vec3(feet.x + x * radius, feet.y + y * height, feet.z + z * radius).addScaledVector(normal, push + (1 - grow) * 30),
        tileSize = Math.min((radius * Math.cos(elevation) * 6.283) / count, height * 0.46) * 0.84,
        isBack = normal.z < -0.15;
      (kit.box(pos, [tileSize, 1.8, tileSize], (i + row) % 2 ? PROTECT_COLORS[0] : PROTECT_COLORS[3], alpha * (isBack ? 0.8 : 0.42), {
        dir: normal,
        yaw: angle,
      }),
        kit.box(pos.clone().addScaledVector(normal, 1.2), [tileSize * 0.4, 1.2, tileSize * 0.4], PROTECT_COLORS[1], alpha * 0.55, {
          dir: normal,
          yaw: angle,
          add: true,
        }));
    }
    row++;
  }
  return {
    g: feet,
    R: radius,
    Hh: height,
  };
}
// Protect: a dome of green tiles closes in round the user over 8 frames from 30 units out, its rows turning slowly, over two
// rings at its feet; a light ring climbs it every ~29 frames, narrowing toward the top; once it has closed, a shock ring, once
// (use.data.shut). After the move ends the tiles push out as they fade over 12 frames.
const PROTECT = {
    frame(use, kit) {
      const frame = kit.frame,
        user = use.f,
        fadeOut = use.live ? 0 : (frame - use.ended) / 12;
      if (fadeOut >= 1) return;
      const alpha = Math.min(1, use.age / 4) * (1 - fadeOut),
        grow = easeOut(use.age / 8),
        { g: feet, R: radius, Hh: height } = drawDome(kit, user, alpha, grow, frame * 0.012, fadeOut * fadeOut * 30);
      (kit.ring(feet.clone().setY(0.8), radius * 1.04, 4, PROTECT_COLORS[3], 0.9 * alpha, false),
        kit.ring(feet.clone().setY(1), radius * 1.16, 1.6, PROTECT_COLORS[2], 0.9 * alpha, true));
      const phase = (use.age * 0.035) % 1;
      (kit.ring(
        vec3(feet.x, feet.y + phase * height * 0.92, feet.z),
        radius * Math.cos(phase * 1.45) * 1.03,
        2.4,
        PROTECT_COLORS[2],
        alpha * (1 - phase * phase),
      ),
        grow >= 1 &&
          !use.data.shut &&
          ((use.data.shut = true), kit.shock(feet.clone().setY(0.9), radius, radius * 2.2, PROTECT_COLORS[1], 14, 4, false)));
    },
  },
  /**
   * A rush at the target. While live, moving (over 1.5 units a frame) before any hit: six speed lines, a fading box afterimage
   * each frame and, while on the ground, dust puffs every other frame; standing before any hit: a ring closing in at the user's
   * feet. Then opts.wind(use, kit, palette, moving, dir) runs (dir: the way it moves, else toward the target). Each hit: a big
   * impact and a starburst at the contact (scaled up to 1.4× more for users with a radius over 16), then opts.hit(use, kit, hit,
   * palette, contact, dir, scale). Errors in wind and hit go to warnOnce.
   * opts: colors (the palette; there is no type fallback); wind; hit.
   */
  rush = (opts = {}) => ({
    hideParticles: isBigGlow,
    frame(use, kit) {
      const user = use.f,
        step = userStep(use),
        speed = step.length();
      if (!use.live) return;
      const palette = opts.colors,
        body = kit.body(user),
        radius = user.radius || 12,
        height = kit.H(user),
        frame = kit.frame,
        moving = speed > 1.5,
        dir = moving ? step.clone().multiplyScalar(1 / speed) : aim(kit, user, use.t);
      if (moving && !use.hits.length) {
        speedLines(kit, body, dir, radius, height, [palette[1], palette[2], palette[0]], frame, 6, 1.7);
        const ghostPos = body.clone(),
          yaw = Math.atan2(-dir.z, dir.x);
        (kit.spawn(9, (progress) =>
          kit.box(ghostPos, [radius * 1.3, height * 0.6 * (1 - progress * 0.3), radius * 1.1], palette[0], 0.4 * (1 - progress), {
            yaw: yaw,
          }),
        ),
          frame % 2 === 0 && (user.z || 0) < 4 && kit.puffs(kit.feet(user).setY(2), 2, 4, paletteOf('ground')[1], 22, 7));
      } else use.hits.length || chargeRing(kit, use, palette[1]);
      if (opts.wind)
        try {
          opts.wind(use, kit, palette, moving, dir);
        } catch (error) {
          warnOnce(error);
        }
    },
    hit(use, kit, hit) {
      const palette = opts.colors,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target) * Math.max(1, Math.min(1.4, (user.radius || 12) / 16)),
        contact = near(kit, user, target, dir);
      if (
        (impact(kit, contact, palette, 1.5 * scale, dir),
        spikeBurst(kit, contact, facing(dir), 17 * scale, palette, 10, 8, use.seed + hit.n),
        opts.hit)
      )
        try {
          opts.hit(use, kit, hit, palette, contact, dir, scale);
        } catch (error) {
          warnOnce(error);
        }
    },
  }),
  SKULL_COLORS = [
    [236, 200, 124],
    [255, 232, 176],
    [255, 250, 232],
    [156, 118, 62],
  ],
  // Skull Bash (rush in bone colours; the move's own 2D lights are hidden): while live and before any hit, an armoured head grows
  // over the user's head over 24 frames, a little forward: a bone-coloured dome with two brown bands (one low across its front,
  // one along its top) and a pale horn leaning forward on top, in a glow; standing, eight bone cubes are drawn in to it. Each hit:
  // a big pixel skull on a dark brown plate grows over the target and rises, fading over the last 30% of 44 frames; two shock
  // rings 4 frames apart (bone, then earth); dust puffs; five pixel stars fly out of the contact over 24 frames.
  SKULL_BASH = {
    hideLights: () => true,
    ...rush({
      colors: SKULL_COLORS,
      wind(use, kit, palette, moving, dir) {
        // height is not used.
        const user = use.f,
          frame = kit.frame,
          radius = user.radius || 12,
          height = kit.H(user),
          headPos = kit.head(user).addScaledVector(dir, radius * 0.5);
        if (use.hits.length) return;
        const grow = Math.min(1, use.age / 24),
          size = radius * (0.5 + 0.28 * grow),
          yaw = Math.atan2(-dir.z, dir.x),
          brown = [120, 84, 44];
        if (
          (kit.ball(headPos, [size, size * 0.86, size], palette[0], 1, {
            yaw: yaw,
          }),
          kit.box(
            headPos
              .clone()
              .addScaledVector(dir, size * 0.55)
              .add(vec3(0, -size * 0.2, 0)),
            [size * 0.9, size * 0.5, size * 2.1],
            brown,
            1,
            {
              yaw: yaw,
            },
          ),
          kit.box(headPos.clone().add(vec3(0, size * 0.72, 0)), [size * 1.7, size * 0.4, size * 0.4], brown, 1, {
            yaw: yaw,
          }),
          kit.spike(
            headPos
              .clone()
              .add(vec3(0, size * 0.8, 0))
              .addScaledVector(dir, size * 0.5),
            size * 0.9,
            size * 0.5,
            palette[2],
            1,
            {
              dir: vec3(dir.x * 0.5, 1, dir.z * 0.5).normalize(),
            },
          ),
          kit.glow(headPos, size * 1.8, palette[1], 0.12 + 0.12 * grow),
          !moving)
        )
          for (let i = 0; i < 8; i++) {
            const inward = 1 - ((frame * 0.05 + i / 8) % 1),
              angle = i * 0.785 + frame * 0.04;
            kit.box(
              vec3(
                headPos.x + Math.cos(angle) * radius * 2.6 * inward,
                headPos.y + Math.sin(angle * 1.7 + i) * radius * 1.6 * inward,
                headPos.z + Math.sin(angle) * radius * 2.6 * inward,
              ),
              3.2 * (1 - inward * 0.5),
              i % 2 ? palette[1] : palette[0],
              0.95 * (1 - inward * 0.6),
              {
                yaw: angle,
              },
            );
          }
      },
      hit(use, kit, hit, palette, contact, dir, scale) {
        const target = hit.t,
          feet = kit.feet(target).setY(0.8),
          quat = show(dir),
          skullPos = kit.body(target).add(vec3(0, kit.H(target) * 0.7, 0)),
          groundColors = paletteOf('ground');
        kit.spawn(44, (progress) => {
          const grow = easeOut(progress * 5),
            alpha = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1,
            pos = skullPos.clone().add(vec3(0, 8 + 10 * progress, 0)),
            cell = 5.6 * scale * grow,
            normal = vec3(0, 0, 1).applyQuaternion(quat);
          (kit.box(pos.clone().addScaledVector(normal, -cell * 0.9), [cell * 5.8, cell * 5.8, cell * 0.6], [70, 46, 30], alpha, {
            q: quat,
          }),
            kit.voxels('skull', pos, cell, quat, [252, 248, 232], alpha, false, 1.6));
        });
        for (let i = 0; i < 2; i++)
          after(kit, i * 4, () => kit.shock(feet, 8, (44 + i * 10) * scale, i ? groundColors[1] : palette[1], 20, 4.5, false));
        (kit.puffs(feet.clone().setY(3), 7, 5.5, groundColors[1], 34, 18),
          kit.spawn(24, (progress, age, seed) => {
            for (let i = 0; i < 5; i++) {
              const angle = i * 1.257 + kit.rnd(seed, i),
                reach = (10 + 26 * easeOut(progress)) * scale;
              kit.voxels(
                'star',
                contact
                  .clone()
                  .add(vec3(Math.cos(angle) * reach, 6 + Math.sin(angle * 1.7) * reach * 0.4 + 8 * progress, Math.sin(angle) * reach)),
                1.5 * (1 - progress * 0.4),
                quat,
                i % 2 ? [255, 226, 110] : palette[1],
                1 - progress * progress,
                false,
                1,
              );
            }
          }));
      },
    }),
  },
  HORSEPOWER_COLORS = [
    [176, 136, 84],
    [214, 182, 128],
    [250, 236, 200],
    [110, 80, 46],
  ],
  // A pixel hoof print for voxels.
  HOOF_SHAPE = ['.###.', '#...#', '#...#', '#...#', '#...#', '##.##'],
  // A rotation that lays a pixel shape flat on the ground, face up, with its top row pointing back against dir.
  flatQuat = (dir) =>
    new THREE.Quaternion()
      .setFromAxisAngle(Y_AXIS, Math.atan2(dir.x, dir.z))
      .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2)),
  // High Horsepower (rush in earth browns; the move's own 2D lights are hidden): while live and before any hit, moving: every 4
  // frames a hoof stamps at the user's feet, left and right by turns, with a small shock ring, a burst of dirt kicked back and a
  // dark hoof print that fades over 40 frames; standing: a small burst of dirt every 5 frames. Each hit: rocks push up round the
  // target (rockSpikes), three shock rings 4 frames apart, dust and a burst of rock; a big hoof print stamps by its feet, on the
  // user's side, and fades over 60 frames; and a pixel horseshoe with five gold nails drops in over the target over 5 frames, on a dark
  // backing, fading over the last 25% of 46 frames.
  HIGH_HORSEPOWER = {
    hideLights: () => true,
    ...rush({
      colors: HORSEPOWER_COLORS,
      wind(use, kit, palette, moving, dir) {
        // data is not used.
        const user = use.f,
          frame = kit.frame,
          data = use.data,
          feet = kit.feet(user);
        if (!use.hits.length) {
          if (moving && frame % 4 === 0) {
            const side = perp(dir),
              sign = (frame / 4) % 2 ? 1 : -1,
              hoofPos = feet
                .clone()
                .addScaledVector(side, sign * (user.radius || 12) * 0.5)
                .setY(0.8),
              quat = flatQuat(dir);
            (kit.shock(hoofPos, 3, 16, palette[1], 12, 3, false),
              kit.burst(hoofPos.clone().setY(2), 4, 2.6, [palette[0], palette[3], palette[1]], 18, {
                size: 2.8,
                up: 1.1,
                dir: dir.clone().negate().setY(0.8).normalize(),
                spread: 0.6,
              }),
              kit.spawn(40, (progress) =>
                kit.voxels(HOOF_SHAPE, hoofPos.clone().setY(1), 2, quat, palette[3], 0.85 * (1 - progress * progress), false, 0.5),
              ));
          }
          !moving &&
            frame % 5 === 0 &&
            kit.burst(feet.clone().setY(2), 3, 2.6, [palette[0], palette[3], palette[1]], 18, {
              size: 2.6,
              up: 1,
              dir: dir.clone().negate().setY(0.7).normalize(),
              spread: 0.5,
            });
        }
      },
      hit(use, kit, hit, palette, contact, dir, scale) {
        const target = hit.t,
          feet = kit.feet(target),
          radius = target.radius || 12,
          rockColors = [palette[0], palette[3], palette[1]];
        rockSpikes(kit, feet, radius * 1.25, kit.H(target) * 0.6, rockColors, use.seed + hit.n * 7, 40);
        for (let i = 0; i < 3; i++)
          after(kit, i * 4, () => kit.shock(feet.clone().setY(0.8), 8, (46 + i * 12) * scale, palette[1], 20, 5, false));
        (kit.puffs(feet.clone().setY(3), 9, 6, palette[1], 36, 24),
          kit.burst(feet.clone().setY(3), 16, 4, rockColors, 34, {
            size: 3.6,
            up: 1.2,
          }));
        const quat = flatQuat(dir),
          hoofPos = feet
            .clone()
            .addScaledVector(dir, -radius * 0.4)
            .setY(1.2);
        kit.spawn(60, (progress) => {
          const grow = easeOut(progress * 6);
          (kit.voxels(HOOF_SHAPE, hoofPos, 5.5 * scale * grow, quat, palette[3], 0.9 * (1 - progress * progress * progress), false, 0.4),
            kit.voxels(
              HOOF_SHAPE,
              hoofPos.clone().setY(1.6),
              5.5 * scale * grow * 0.8,
              quat,
              [70, 50, 30],
              0.9 * (1 - progress * progress * progress),
              false,
              0.4,
            ));
        });
        const shownQuat = show(dir),
          horseshoePos = kit.body(target).add(vec3(0, kit.H(target) * 0.5 + 14 * scale, 0)),
          ironColor = [216, 222, 236],
          cell = 4.2 * scale,
          horseshoe = ['..###..', '.#####.', '##...##', '##...##', '##...##', '##...##'];
        kit.spawn(46, (progress, age) => {
          const drop = easeOut(Math.min(1, age / 5)),
            alpha = progress > 0.75 ? 1 - (progress - 0.75) / 0.25 : 1,
            pos = horseshoePos.clone().add(vec3(0, 12 * scale * (1 - drop), 0)),
            right = vec3(1, 0, 0).applyQuaternion(shownQuat),
            back = vec3(0, 0, 1).applyQuaternion(shownQuat);
          (kit.voxels(horseshoe, pos.clone().addScaledVector(back, -cell * 0.7), cell * 1.24, shownQuat, [58, 40, 28], alpha, false, 0.7),
            kit.voxels(horseshoe, pos, cell, shownQuat, ironColor, alpha, false, 1.5));
          for (const [nailX, nailY] of [
            [-2.5, 0.5],
            [-2.5, -1.5],
            [2.5, 0.5],
            [2.5, -1.5],
            [0, 2],
          ])
            kit.box(
              pos
                .clone()
                .addScaledVector(right, nailX * cell)
                .add(vec3(0, nailY * cell, 0))
                .addScaledVector(back, cell * 0.8),
              cell * 0.42,
              [255, 214, 110],
              alpha,
              {
                q: shownQuat,
              },
            );
        });
      },
    }),
  },
  ICE_SPINNER_COLORS = [
    [120, 204, 255],
    [190, 236, 255],
    [240, 252, 255],
    [60, 130, 226],
  ],
  // Ice Spinner (rush in ice blues): while live, the user spins: six ice blades whirl fast round its body over a wide ice disc and
  // a ring at its feet, with two rows of additive swirl lines turning the other way (all at 0.6 after the first hit); while it
  // moves, every other frame a fading ring and a small burst of ice are left at its feet. Each hit: a ring of seven ice spikes
  // leans out round the target's feet for 40 frames, a burst of ice and two rings widening round its body 3 frames apart.
  ICE_SPINNER = rush({
    colors: ICE_SPINNER_COLORS,
    wind(use, kit, palette, moving, dir) {
      const user = use.f,
        frame = kit.frame,
        feet = kit.feet(user),
        body = kit.body(user),
        radius = user.radius || 12,
        height = kit.H(user),
        alpha = Math.min(1, use.age / 6) * (use.hits.length ? 0.6 : 1),
        spin = frame * 0.75;
      (kit.ring(feet.clone().setY(0.9), radius * 1.5, radius * 1.3, palette[1], 0.55 * alpha, false),
        kit.ring(feet.clone().setY(1), radius * 1.9, 2.6, palette[2], 0.8 * alpha, false));
      for (let i = 0; i < 6; i++) {
        const angle = spin + i * 1.047,
          bladeDir = vec3(Math.cos(angle), 0.12, Math.sin(angle)).normalize();
        kit.spike(
          body
            .clone()
            .addScaledVector(bladeDir, radius * 0.9)
            .add(vec3(0, -height * 0.15, 0)),
          radius * 1.5,
          radius * 0.5,
          i % 2 ? palette[0] : palette[1],
          alpha,
          {
            dir: bladeDir,
          },
        );
      }
      for (let tier = 0; tier < 2; tier++) {
        const swirlY = body.y + (tier ? height * 0.22 : -height * 0.2),
          swirlRadius = radius * (1.9 + tier * 0.4);
        for (let i = 0; i < 3; i++) {
          const angle = -spin * (tier ? 1 : 1.3) + i * 2.094;
          let from = vec3(body.x + Math.cos(angle) * swirlRadius, swirlY, body.z + Math.sin(angle) * swirlRadius);
          for (let j = 1; j <= 4; j++) {
            const nextAngle = angle + j * 0.3,
              to = vec3(body.x + Math.cos(nextAngle) * swirlRadius, swirlY, body.z + Math.sin(nextAngle) * swirlRadius);
            (kit.bar(from, to, 2.4 * (j / 4), palette[2], alpha * 0.9, true), (from = to));
          }
        }
      }
      if (moving && frame % 2 === 0) {
        const ground = feet.clone().setY(1);
        (kit.spawn(36, (progress) => kit.ring(ground, radius * 1.1, radius * 0.9, palette[1], 0.5 * (1 - progress), false)),
          kit.burst(feet.clone().setY(2), 3, 2.6, [palette[0], palette[1], palette[2]], 18, {
            size: 2.4,
            up: 0.8,
          }));
      }
    },
    hit(use, kit, hit, palette, contact, dir, scale) {
      const target = hit.t,
        feet = kit.feet(target),
        radius = target.radius || 12,
        body = kit.body(target);
      (kit.spikes(feet, 7, radius * 1.4, kit.H(target) * 0.9, [palette[0], palette[1], palette[3]], 40, {
        lean: 1.3,
        ring: true,
        wide: 0.34,
      }),
        kit.burst(contact, 14, 4, [palette[0], palette[1], palette[2]], 26, {
          size: 3.2,
          up: 0.9,
        }));
      for (let i = 0; i < 2; i++)
        after(kit, i * 3, () =>
          kit.spawn(14, (progress) => {
            kit.ring(
              vec3(body.x, body.y + (i ? 6 : -4), body.z),
              (radius + 34 * easeOut(progress)) * scale,
              4 * (1 - progress),
              i ? palette[2] : palette[1],
              1 - progress,
              false,
            );
          }),
        );
    },
  }),
  SOLAR_COLORS = [
    [176, 226, 60],
    [236, 250, 130],
    [255, 255, 226],
    [70, 160, 44],
  ],
  // Solar Beam (greens and sun gold; the move's own big 2D glows are hidden): a turning pixel sun with a pale centre hangs above
  // the user's head in a glow, growing over 14 frames; it dims to 0.7 once the beam has fired and fades over 12 frames after the
  // move ends. While live and before the beam: seven gold motes stream from the sun into the user's head, a green ball charges
  // at the head (growing over 30 frames) and a ring lies at its feet. The beam is the move's beam as arch.js segment sees it
  // (track lets it read the 2D visuals); once there is one (use.data.fired), each frame: three green bars along it (the middle
  // one additive), rings every 18 units scrolling along it, small cubes spiralling round it, a ball at each end (the far one
  // pulsing, with an additive core) and, every 3 frames, a few sparks spraying back from the far end; a beam shorter than 3
  // draws nothing. Each hit: if no beam was seen yet, a fallback beam from the user's head to the target for 12 frames; on
  // every other hit (n even) a burst and a ring widening round the target's body; on the first hit a ring of five spikes at
  // its feet.
  SOLAR_BEAM = {
    track: true,
    hideParticles: isBigGlow,
    frame(use, kit) {
      const palette = SOLAR_COLORS,
        user = use.f,
        data = use.data,
        frame = kit.frame,
        line = segment(use, kit),
        dir = aim(kit, user, use.t),
        quat = show(dir),
        height = kit.H(user);
      !use.live && data.off == null && (data.off = frame);
      const fadeOut = data.off == null ? 0 : (frame - data.off) / 12,
        sunPos = kit.feet(user).add(vec3(0, height + 26, 0)),
        head = kit.head(user),
        grow = easeOut(use.age / 14);
      if (fadeOut < 1) {
        const alpha = (1 - fadeOut) * (data.fired ? 0.7 : 1);
        (kit.voxels('sun', sunPos, 3.6 * grow, roll(quat, frame * 0.04), SUN_GOLD, alpha, false, 1.4),
          kit.voxels('seed', sunPos, 3.6 * grow, quat, [255, 246, 190], alpha, false, 2.2),
          kit.glow(sunPos, 22, SUN_GOLD, 0.3 * alpha));
      }
      if (!line) {
        if (use.live && !data.fired) {
          for (let i = 0; i < 7; i++) {
            const share = (frame * 0.045 + i / 7) % 1,
              pos = sunPos
                .clone()
                .lerp(head, share)
                .add(vec3(Math.sin(i * 2.1 + frame * 0.2) * 5 * (1 - share), 0, Math.cos(i * 1.7 + frame * 0.2) * 5 * (1 - share)));
            kit.box(pos, 2.6 * (1 - share * 0.4), i % 2 ? palette[1] : SUN_GOLD, 0.95, {
              add: true,
              yaw: frame * 0.2 + i,
            });
          }
          const charge = Math.min(1, use.age / 30);
          (kit.ball(head, 3 + 5 * charge, palette[0], 1, {
            yaw: frame * 0.3,
          }),
            kit.ball(head, 2 + 3 * charge, palette[2], 0.8, {
              add: true,
            }),
            kit.ring(kit.feet(user).setY(0.8), (user.radius || 12) * 1.6, 2.6, palette[1], 0.6, false));
        }
        return;
      }
      data.fired = true;
      const beamDir = line.p1.clone().sub(line.p0),
        length = beamDir.length();
      if (length < 3) return;
      beamDir.multiplyScalar(1 / length);
      const side = vec3().crossVectors(beamDir, Y_AXIS);
      (side.lengthSq() < 0.01 && side.set(1, 0, 0), side.normalize());
      const up = vec3().crossVectors(beamDir, side),
        width = 8,
        pulse = 0.9 + 0.1 * Math.sin(frame * 1.3),
        beamQuat = facing(beamDir);
      (kit.bar(line.p0, line.p1, width * pulse, palette[0], 0.95, false),
        kit.bar(line.p0, line.p1, width * 0.5 * pulse, palette[2], 0.9, true),
        kit.bar(line.p0, line.p1, width * 1.5, palette[3], 0.35, false));
      for (let distance = (frame * 4) % 18; distance < length; distance += 18) {
        const centre = line.p0.clone().addScaledVector(beamDir, distance);
        kit.arc(centre, beamQuat, width * 1.35, 0, 6.283, 2.6, palette[1], 0.95, false, 10, false);
      }
      for (let i = 0, count = Math.ceil(length / 9); i < count; i++) {
        const distance = (i * 9 + frame * 5) % length,
          angle = i * 1.9 + frame * 0.3;
        kit.box(
          line.p0
            .clone()
            .addScaledVector(beamDir, distance)
            .addScaledVector(side, Math.cos(angle) * width * 1.1)
            .addScaledVector(up, Math.sin(angle) * width * 1.1),
          3,
          i % 2 ? SUN_GOLD : palette[1],
          0.95,
          {
            yaw: angle,
            pitch: angle,
          },
        );
      }
      (kit.ball(line.p0, width * 0.9, palette[1], 1, {
        yaw: frame * 0.3,
      }),
        kit.ball(line.p1, width * (1.1 + 0.2 * Math.sin(frame)), palette[1], 1, {
          yaw: -frame * 0.3,
        }),
        kit.ball(line.p1, width * 0.7, palette[2], 0.8, {
          add: true,
        }),
        frame % 3 === 0 &&
          kit.burst(line.p1, 3, 2.4, [palette[0], palette[1], SUN_GOLD], 16, {
            size: 2.6,
            dir: beamDir.clone().negate(),
            spread: 1.2,
          }));
    },
    hit(use, kit, hit) {
      const palette = SOLAR_COLORS,
        target = hit.t,
        body = kit.body(target),
        data = use.data,
        user = use.f;
      (data.fired ||
        ((data.fired = true),
        kit.spawn(12, (progress) => {
          const head = kit.head(user),
            targetBody = kit.body(target);
          (kit.bar(head, targetBody, 8 * (1 - progress * 0.5), palette[0], 1 - progress * progress, false),
            kit.bar(head, targetBody, 4, palette[2], 0.9 * (1 - progress), true));
        })),
        hit.n % 2 === 0 &&
          (kit.burst(body, 6, 2.6, [palette[0], palette[1], SUN_GOLD], 20, {
            size: 2.6,
          }),
          kit.spawn(10, (progress) =>
            kit.arc(
              body,
              show(aim(kit, user, target)),
              8 + 22 * easeOut(progress),
              0,
              6.283,
              3 * (1 - progress),
              palette[1],
              1 - progress,
              false,
              12,
              false,
            ),
          )),
        hit.n === 0 &&
          kit.spikes(kit.feet(target), 5, (target.radius || 12) * 1.2, kit.H(target) * 0.7, [palette[0], palette[3], palette[1]], 30, {
            lean: 1.2,
            ring: true,
            wide: 0.3,
          }));
    },
  };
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
const FOCUS_BLAST_COLORS = [
    [255, 150, 50],
    [255, 214, 110],
    [255, 250, 220],
    [190, 70, 20],
  ],
  BLAST_BLUE = [120, 200, 255],
  // Focus Blast (oranges with blue; the move's own big 2D glows are hidden): a 3D ball follows the move's 2D projectile (focus;
  // track lets it read the 2D visuals), going 70% of the way to it each frame; on frames where it cannot be found nothing is
  // drawn. use.data.st: 'charge' until the projectile is more than the user's radius + 18 px from the middle of its body, then
  // 'fly', then 'done' (nothing more is drawn). The ball: three layered balls (the inner one additive) of radius 11 (while
  // charging, growing from 0.35 of that over 18 frames) and two bands of five cubes orbiting it, one dark orange, one blue.
  // Charging: eight streaks are drawn in to it and a ring closes in at the user's feet. Flying: a shrinking, fading cube trail
  // each frame and a dark ring spreading on the ground below every 3 frames; if the projectile is lost for over 6 frames, an
  // impact and a shock ring where the ball was, then done. Each hit: a big impact and starburst at the target's body, three rings
  // widening round it 3 frames apart (orange, blue, gold), two shock rings 4 frames apart (gold, then earth), rocks pushing up
  // round its feet (rockSpikes) and dust, then done.
  FOCUS_BLAST = {
    track: true,
    hideParticles: isBigGlow,
    frame(use, kit) {
      // dir is not used.
      const data = use.data,
        user = use.f,
        palette = FOCUS_BLAST_COLORS,
        frame = kit.frame,
        dir = aim(kit, user, use.t);
      if (data.st === 'done') return;
      const point = focus(use);
      if (!point) {
        if (data.st === 'fly' && data.lost > 6 && data.pos) {
          impact(kit, data.pos, palette, 1.2);
          const ground = data.pos.clone().setY(0.8);
          (kit.shock(ground, 6, 40, palette[1], 18, 4, false), (data.st = 'done'));
        }
        return;
      }
      const lifted = kit.lift(point.x, point.y);
      data.pos = data.pos ? data.pos.lerp(lifted, 0.7) : lifted;
      const pos = data.pos;
      (data.st || (data.st = 'charge'),
        data.st === 'charge' &&
          Math.hypot(point.x - user.x, point.y - (user.y - (user.bodyH || 30) * 0.5)) > (user.radius || 12) + 18 &&
          (data.st = 'fly'));
      const radius = 11 * (data.st === 'charge' ? 0.35 + 0.65 * Math.min(1, use.age / 18) : 1);
      (kit.ball(pos, radius, palette[0], 1, {
        yaw: frame * 0.3,
        pitch: frame * 0.2,
      }),
        kit.ball(pos, radius * 0.7, palette[1], 1, {
          yaw: -frame * 0.3,
        }),
        kit.ball(pos, radius * 0.42, palette[2], 0.9, {
          add: true,
        }));
      for (let band = 0; band < 2; band++)
        for (let i = 0; i < 5; i++) {
          const angle = frame * (band ? -0.34 : 0.4) + i * 1.257,
            tilt = band ? 1.1 : -0.5;
          kit.box(
            pos
              .clone()
              .add(
                vec3(
                  Math.cos(angle) * radius * 1.5,
                  Math.sin(angle) * radius * 1.5 * Math.sin(tilt),
                  Math.sin(angle) * radius * 1.5 * Math.cos(tilt),
                ),
              ),
            radius * 0.34,
            band ? BLAST_BLUE : palette[3],
            1,
            {
              yaw: angle,
              pitch: angle,
            },
          );
        }
      if (data.st === 'charge') {
        for (let i = 0; i < 8; i++) {
          const inward = 1 - ((frame * 0.06 + i / 8) % 1),
            angle = i * 0.785 + frame * 0.1;
          kit.bar(
            pos
              .clone()
              .add(
                vec3(
                  Math.cos(angle) * radius * (1.6 + 2.6 * inward),
                  Math.sin(angle * 1.6 + i) * radius * 1.4 * inward,
                  Math.sin(angle) * radius * (1.6 + 2.6 * inward),
                ),
              ),
            pos
              .clone()
              .add(
                vec3(
                  Math.cos(angle) * radius * (1.2 + 2 * inward),
                  Math.sin(angle * 1.6 + i) * radius * inward,
                  Math.sin(angle) * radius * (1.2 + 2 * inward),
                ),
              ),
            1.8,
            i % 2 ? palette[1] : BLAST_BLUE,
            0.9 * (1 - inward * 0.5),
            true,
          );
        }
        const feet = kit.feet(user).setY(0.8),
          phase = (use.age * 0.06) % 1;
        kit.ring(feet, (user.radius || 12) * (2.4 - 1.3 * phase), 2.8, palette[1], 0.8 * phase, false);
      } else {
        const trailPos = pos.clone(),
          color = [palette[0], palette[3], palette[1]][frame % 3];
        kit.spawn(15, (progress) =>
          kit.box(trailPos, radius * 0.9 * (1 - progress), color, 0.9 * (1 - progress), {
            yaw: progress * 3,
            pitch: progress * 2,
          }),
        );
        const ground = pos.clone().setY(0.8);
        frame % 3 === 0 &&
          kit.spawn(12, (progress) =>
            kit.ring(ground, radius * (0.8 + progress), 2.4 * (1 - progress), palette[3], 0.6 * (1 - progress), false),
          );
      }
    },
    hit(use, kit, hit) {
      const data = use.data,
        palette = FOCUS_BLAST_COLORS,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        body = kit.body(target),
        scale = sizeOf(kit, target),
        feet = kit.feet(target),
        quat = facing(dir),
        shownQuat = show(dir),
        groundColors = paletteOf('ground');
      (impact(kit, body, palette, 2 * scale, dir), spikeBurst(kit, body, quat, 20 * scale, palette, 11, 9, use.seed + hit.n));
      for (let i = 0; i < 3; i++)
        after(kit, i * 3, () =>
          kit.spawn(14, (progress) => {
            kit.arc(
              body,
              i % 2 ? quat : shownQuat,
              (8 + (34 + i * 8) * easeOut(progress)) * scale,
              0,
              6.283,
              4.4 * (1 - progress),
              i === 1 ? BLAST_BLUE : palette[i ? 1 : 0],
              1 - progress,
              false,
              14,
              false,
            );
          }),
        );
      for (let i = 0; i < 2; i++)
        after(kit, i * 4, () =>
          kit.shock(feet.clone().setY(0.8), 8, (50 + i * 12) * scale, i ? groundColors[1] : palette[1], 20, 5, false),
        );
      (rockSpikes(
        kit,
        feet,
        (target.radius || 12) * 1.3,
        kit.H(target) * 0.5,
        [groundColors[0], groundColors[3], palette[3]],
        use.seed + hit.n * 7,
        36,
      ),
        kit.puffs(feet.clone().setY(3), 6, 5.5, groundColors[1], 32, 18),
        (data.st = 'done'));
    },
  },
  // The moves by name. None is looked up any more: famA–famG define them all again (see the top of the file).
  CUSTOM = {
    'Focus Blast': FOCUS_BLAST,
    'Silver Wind': SILVER_WIND,
    Sing: SING,
    'Hyper Voice': shout(),
    Boomburst: BOOMBURST,
    Synthesis: SYNTHESIS,
    Ingrain: INGRAIN,
    'Calm Mind': CALM_MIND,
    'Focus Energy': FOCUS_ENERGY,
    'Iron Defense': IRON_DEFENSE,
    'Skull Bash': SKULL_BASH,
    'High Horsepower': HIGH_HORSEPOWER,
    'Ice Spinner': ICE_SPINNER,
    'Solar Beam': SOLAR_BEAM,
    'Cross Poison': CROSS_POISON,
    'Aqua Tail': AQUA_TAIL,
    'Shadow Punch': SHADOW_PUNCH,
    'High Jump Kick': HIGH_JUMP_KICK,
    'Draining Kiss': DRAINING_KISS,
    'Sacred Sword': SACRED_SWORD,
    'Kowtow Cleave': KOWTOW_CLEAVE,
    'Aerial Ace': AERIAL_ACE,
    Megahorn: MEGAHORN,
    Waterfall: WATERFALL,
    'Poison Jab': POISON_JAB,
    'Spirit Break': SPIRIT_BREAK,
    'Toxic Spikes': TOXIC_SPIKES,
    'Mach Punch': MACH_PUNCH,
    Protect: PROTECT,
    'Steel Wing': STEEL_WING,
    'Fire Fang': FIRE_FANG,
    'Ice Punch': ICE_PUNCH,
    'Fire Punch': FIRE_PUNCH,
  };
export { CUSTOM };
