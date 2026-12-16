// Custom 3D moves, set H: 35 moves drawn mostly from the kit's boxes, balls, spikes, bars, arcs and pixel (voxel) shapes. The
// moves: Raging Bull, Fury Cutter, Self-Destruct, Reflect, Water Spout, Slack Off, Amnesia, Gear Grind, Shift Gear, Confuse Ray,
// Spiky Shield, Hail, Rollout, Heat Crash, Rock Smash, Focus Punch, Autotomize, Whirlpool, Razor Leaf, Frenzy Plant, Take Down,
// Dragon Rage, Seismic Toss, Water Gun, Fury Attack, Follow Me, Splash, Lick, Perish Song, Sleep Talk, Metal Sound, Flip Turn,
// Force Palm, Crush Claw and Cut.
// Who uses it: moves/table.js merges CUSTOM into MOVES3D, but famA–famG, merged after it, define all 35 of these moves again and
// replace them (v2 and v2b share none of them); MOVES3D_V2 leaves this file out. So none of these defs is looked up by
// moves/index.js.
// Local helpers: directions and rotations (aim, perp, facing, show, roll, pitchQuat, yawQuat, rollQuat, LAY_FLAT, zAxisTo,
// xAxisTo, yawAlong; UP is not used), timing (after, endProgress), sizes and points (sizeOf, near), hideParticles filters
// (isGlowing, isBigGlow; isGlow is not used), a snapshot of the stat stages (stagesKey), the user's motion (userMotion), shared
// drawings (fullCircle, impact, spikeBurst, groundBurst, speedLines, drawFist, statArrows, drawGear, waterSplash, slashThrough)
// and the drawings of single moves (drawHorns, explode, drawPanelWall, drawWaterDrop, drawDizzyOrb, drawCloud, drawRock,
// drawLeaf, drawRoot, drawDragonHead, drawDragonBody, drawGlobe, drawWaterJet, drawJabHorn, splashRing, drawTongue and
// jaggedRing). There are no def builders: each move is its own object. segment and focus are arch.js's own.
// aim, perp, facing, show, roll and after are copies of the arch.js helpers of those names (aim takes the two fighters instead
// of use); impact, groundBurst and userMotion are the same as in custom/b.js, spikeBurst as in custom/e.js and drawFist as in
// custom/a.js, c.js, d.js and e.js.
// Each move is a set of hooks (see moves/index.js: use is the move in progress, with user f, target t, data, seed, age, live,
// hits). A palette is [main, light, hot (near white), dark], like the kit's TYPE palettes.

import * as THREE from '/vendor/three/three.bundle.js';
import { V as vec3, pal as paletteOf, clamp01, ease, easeOut } from '/view3d/moves/kit.js';
import { segment, focus } from '/view3d/moves/arch.js';
// The world axes and a full turn (radians).
const X_AXIS = new THREE.Vector3(1, 0, 0),
  Y_AXIS = new THREE.Vector3(0, 1, 0),
  Z_AXIS = new THREE.Vector3(0, 0, 1),
  TAU = Math.PI * 2,
  // Up and down, as spike directions (UP is not used).
  UP = new THREE.Vector3(0, 1, 0),
  DOWN = new THREE.Vector3(0, -1, 0),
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
  // Turns of angle (radians) about the world x, y (up) and z axes.
  pitchQuat = (angle) => new THREE.Quaternion().setFromAxisAngle(X_AXIS, angle),
  yawQuat = (angle) => new THREE.Quaternion().setFromAxisAngle(Y_AXIS, angle),
  rollQuat = (angle) => new THREE.Quaternion().setFromAxisAngle(Z_AXIS, angle),
  // A quarter turn about x: lays a shape drawn in its x-y plane (an arc, a ring) flat on the ground; angle a then points to
  // (cos a, 0, sin a).
  LAY_FLAT = pitchQuat(Math.PI / 2),
  // The rotations that turn +z, or +x, to dir (a unit vector).
  zAxisTo = (dir) => new THREE.Quaternion().setFromUnitVectors(Z_AXIS, dir),
  xAxisTo = (dir) => new THREE.Quaternion().setFromUnitVectors(X_AXIS, dir),
  // The yaw (radians) that turns a box's local +x along dir on the ground.
  yawAlong = (dir) => Math.atan2(-dir.z, dir.x),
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
  // hideParticles filters: the glow particles alone (not used); the glow particles and the other additive glowing ones (glow
  // set, add not false); the glow particles and those with a big glow (glow factor × their larger size over 14).
  isGlow = (particle) => particle.shape === 'glow',
  isGlowing = (particle) => particle.shape === 'glow' || (!!particle.glow && particle.add !== false),
  isBigGlow = (particle) =>
    particle.shape === 'glow' || !!(particle.glow && Math.max(particle.size || 0, particle.size1 || 0) * particle.glow > 14),
  // A fighter's stat stages as a JSON string ('0' without stages, '' if they cannot be written): compared with the one noted at
  // start to see whether a move changed them.
  stagesKey = (fighter) => {
    try {
      return JSON.stringify(fighter.stages || 0);
    } catch {
      return '';
    }
  };
/**
 * The hit burst most moves here use, sized by scale: two solid pops (main, light), a burst of cubes (main, light, dark; thrown
 * toward dir when given), a solid shock ring on the ground below and a flash. The same as custom/b.js impact; close to arch.js
 * impact, whose sizes and colours differ and whose second pop (hot) and shock ring are additive.
 */
function impact(kit, pos, palette, scale = 1, dir = null) {
  (kit.pop(pos, 8 * scale, palette[0], 10, false),
    kit.pop(pos, 4.5 * scale, palette[1], 6, false),
    kit.burst(pos, Math.round(9 * scale + 6), 3 * Math.sqrt(scale), [palette[0], palette[1], palette[3]], 28, {
      size: 3.2 * Math.sqrt(scale),
      dir: dir,
      spread: 0.85,
    }),
    kit.shock(vec3(pos.x, 0.8, pos.z), 4, 22 * scale + 8, palette[1], 16, 3, false),
    kit.flash(pos, 14 * scale, palette[0], 7, 0.35));
}
/**
 * A starburst lasting life frames at pos, in the plane of quat: count solid spikes (main and light by turns, at seeded angles and
 * lengths) shoot out from the centre, with a solid light ring that widens and thins; all of it fades out. The same as custom/e.js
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
// Brown earth (main, dark, light) and the colour of the dust puffs.
const DIRT = [
    [132, 106, 78],
    [96, 76, 56],
    [170, 146, 112],
  ],
  DUST = [176, 158, 130];
/**
 * The ground bursting under pos, sized by scale: a ring of earth spikes (kit.spikes) that stands for 44 frames, two shock rings
 * 4 frames apart, dust and a burst of earth. The same as custom/b.js groundBurst.
 */
function groundBurst(kit, pos, scale = 1) {
  const ground = vec3(pos.x, 0, pos.z);
  kit.spikes(ground, Math.round(8 * scale) + 3, 24 * scale, 11 * scale, DIRT, 44, {
    ring: true,
    lean: 1.7,
    wide: 0.5,
  });
  for (let i = 0; i < 2; i++) after(kit, i * 4, () => kit.shock(vec3(ground.x, 0.8, ground.z), 8, 44 * scale, DIRT[2], 20, 4, false));
  (kit.puffs(vec3(ground.x, 3, ground.z), 7, 5 * scale, [156, 138, 112], 34, 18 * scale),
    kit.burst(vec3(ground.x, 3, ground.z), 12, 3.4, DIRT, 32, {
      size: 3.2,
      up: 1.1,
      grav: 0.2,
    }));
}
/**
 * How the user moved since the last call (kept in data.px, py, pz): { sp: ground speed (board units a frame), vy: change in height,
 * hot: moving more than 1.5 a frame, dir: the last ground direction it moved in at that speed (data.dir), else aim to the target }.
 * The same as custom/b.js and e.js userMotion. The moves here call it first thing in frame, before any early return.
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
 * One frame of count speed lines trailing behind pos (a fighter's body moving along dir): solid bars 16–42 units long, starting
 * radius behind pos, spread sideways (up to 1.2 × radius) and up or down (up to 0.4 × height) by seed. colors are used by turns.
 * Like custom/d.js speedLines, but solid, a little longer and wider, and always given a list of colours.
 */
function speedLines(kit, pos, dir, radius, height, colors, seed, count = 6, width = 1.7) {
  const side = perp(dir);
  for (let i = 0; i < count; i++) {
    const sideOffset = kit.srnd(seed, i) * radius * 1.2,
      upOffset = kit.srnd(seed, i + 9) * height * 0.4,
      length = 16 + 26 * kit.rnd(seed, i + 20),
      start = pos
        .clone()
        .addScaledVector(side, sideOffset)
        .add(vec3(0, upOffset, 0))
        .addScaledVector(dir, -radius);
    kit.bar(start, start.clone().addScaledVector(dir, -length), width, colors[i % colors.length], 0.85);
  }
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
 * Stat change arrows for 32 frames: two stacks of count pixel arrows of color (9 units apart), one on each side of the fighter
 * (radius + 7 along world x), rising from 0.3 of its height below its middle to 0.5 above, or, when down, pointing down (quat
 * turned half a turn) and sinking the other way. They follow the fighter and fade out.
 */
function statArrows(kit, fighter, color, count = 2, down = false, quat = null) {
  const arrowQuat = down ? roll(quat || new THREE.Quaternion(), Math.PI) : quat;
  kit.spawn(32, (progress) => {
    const body = kit.body(fighter),
      height = kit.H(fighter),
      radius = fighter.radius || 12,
      rise = easeOut(progress);
    for (let i = 0; i < count; i++)
      for (const sideSign of [-1, 1])
        kit.voxels(
          'arrow',
          vec3(
            body.x + sideSign * (radius + 7),
            body.y + (down ? height * 0.5 - height * 0.8 * rise - i * 9 : -height * 0.3 + height * 0.8 * rise + i * 9),
            body.z,
          ),
          1.9,
          arrowQuat,
          color,
          1 - progress * progress,
          false,
          1.3,
        );
  });
}
/**
 * A closed ring of segments straight bars around centre in the plane of quat, its corners pushed out and in by turns: radius ×
 * (1 + 0.24 or − 0.14, ± 0.08 by seed). Solid unless additive. Like custom/e.js jaggedRing, whose jags are +0.22 / −0.12.
 */
function jaggedRing(kit, centre, quat, radius, width, color, alpha, seed, segments = 10, additive = false) {
  let previous = null;
  for (let i = 0; i <= segments; i++) {
    const index = i % segments,
      angle = (index * TAU) / segments,
      jag = radius * (1 + (index % 2 ? 0.24 : -0.14) + kit.srnd(seed, index) * 0.08),
      point = vec3(Math.cos(angle) * jag, Math.sin(angle) * jag, 0)
        .applyQuaternion(quat)
        .add(centre);
    (previous && kit.bar(previous, point, width, color, alpha, additive), (previous = point));
  }
}
/**
 * A gear of boxes in the plane of quat, turned by angle (radians): for each of its teeth a rim block of color (0.78 of the inner
 * radius, 0.74 × radius, out) with a tooth of toothColor at 0.92 × radius, then two crossed spokes of color and a hub of
 * toothColor. depth is its thickness.
 */
function drawGear(kit, centre, quat, radius, depth, color, toothColor, alpha = 1, angle = 0, teeth = 8) {
  const innerRadius = radius * 0.74,
    toothWidth = ((TAU * innerRadius) / teeth) * 0.9;
  for (let i = 0; i < teeth; i++) {
    const toothAngle = angle + (i * TAU) / teeth,
      toothQuat = quat.clone().multiply(rollQuat(toothAngle + Math.PI / 2)),
      outward = vec3(Math.cos(toothAngle), Math.sin(toothAngle), 0).applyQuaternion(quat);
    (kit.box(centre.clone().addScaledVector(outward, innerRadius * 0.78), [toothWidth * 1.25, innerRadius * 0.46, depth], color, alpha, {
      q: toothQuat,
    }),
      kit.box(centre.clone().addScaledVector(outward, radius * 0.92), [toothWidth * 0.6, radius * 0.34, depth * 0.9], toothColor, alpha, {
        q: toothQuat,
      }));
  }
  for (let i = 0; i < 2; i++)
    kit.box(centre, [innerRadius * 1.4, radius * 0.18, depth * 0.7], color, alpha, {
      q: quat.clone().multiply(rollQuat(angle + (i * Math.PI) / 2)),
    });
  kit.box(centre, [radius * 0.44, radius * 0.44, depth * 1.3], toothColor, alpha, {
    q: quat.clone().multiply(rollQuat(angle)),
  });
}
// Colours the moves below share or take from the kit: type palettes, white foam, flame yellow, and palettes of blue-grey metal,
// yellow sparks (main, light, orange), rock, bark (main, light, dark), grass, healing green and tan; and a red.
const WATER = paletteOf('water'),
  FOAM = [236, 248, 255],
  FIRE = paletteOf('fire'),
  FLAME_YELLOW = [255, 220, 90],
  GHOST = paletteOf('ghost'),
  PSYCHIC = paletteOf('psychic'),
  ICE = paletteOf('ice'),
  DRAGON = paletteOf('dragon'),
  METAL = [
    [150, 162, 186],
    [200, 212, 232],
    [240, 246, 255],
    [84, 94, 120],
  ],
  SPARKS = [
    [255, 220, 110],
    [255, 244, 190],
    [255, 170, 60],
  ],
  ROCK = [
    [150, 128, 96],
    [196, 176, 140],
    [110, 92, 68],
    [74, 60, 44],
  ],
  BARK = [
    [122, 84, 44],
    [156, 112, 62],
    [88, 58, 30],
  ],
  GRASS = [
    [70, 180, 60],
    [150, 230, 90],
    [230, 255, 190],
    [30, 110, 40],
  ],
  HEAL_GREEN = [
    [110, 230, 130],
    [190, 255, 190],
    [240, 255, 240],
    [40, 160, 80],
  ],
  TAN = [
    [236, 200, 124],
    [255, 232, 176],
    [255, 250, 232],
    [156, 118, 62],
  ],
  RED = [226, 56, 44];
/**
 * Water bursting up out of the ground at feet (only its x and z count) over 18 frames, sized by scale: nine spikes (light and
 * main by turns, at seeded angles and heights) in a ring that widens from 10 to 26 × scale and a column of main in the middle,
 * all rising and sinking back; two solid shock rings 4 frames apart (light, then foam) and a burst of water cubes at pos.
 */
function waterSplash(kit, feet, pos, scale, seed, palette = WATER) {
  kit.spawn(18, (progress) => {
    const swell = Math.sin(Math.min(1, progress * 1.3) * Math.PI),
      count = 9;
    for (let i = 0; i < count; i++) {
      const angle = (i * TAU) / count + kit.rnd(seed, i) * 0.4,
        distance = (10 + 16 * easeOut(progress)) * scale,
        dir = vec3(Math.cos(angle) * 0.5, 1, Math.sin(angle) * 0.5).normalize();
      kit.spike(
        vec3(feet.x + Math.cos(angle) * distance, 0, feet.z + Math.sin(angle) * distance),
        (16 + 8 * kit.rnd(seed, i + 20)) * swell * scale,
        6 * scale,
        i % 2 ? palette[0] : palette[1],
        1,
        {
          dir: dir,
        },
      );
    }
    kit.box(vec3(feet.x, 12 * swell * scale, feet.z), [9 * scale, 24 * swell * scale, 9 * scale], palette[0], 0.9);
  });
  for (let i = 0; i < 2; i++)
    after(kit, i * 4, () => kit.shock(vec3(feet.x, 0.8, feet.z), 6, (34 + i * 12) * scale, i ? FOAM : palette[1], 18, 3.5, false));
  kit.burst(pos, 10, 3.2, [palette[0], palette[1], FOAM], 26, {
    size: 3 * scale,
    up: 1,
  });
}
/**
 * A slash through pos over life frames, in the plane of quat. Its centre sits radius back along quat's x, so the arcs pass through
 * pos. The head sweeps from −sweep to +sweep rad by 38% of life; the tail follows from 45%. Three arcs: a solid main band
 * (thickness × radius wide), a thinner dark one just inside it and a thin additive hot edge just outside.
 */
function slashThrough(kit, pos, quat, radius, palette, life = 13, thickness = 0.34, sweep = 1.2) {
  const centre = pos.clone().addScaledVector(vec3(1, 0, 0).applyQuaternion(quat), -radius);
  kit.spawn(life, (progress) => {
    const head = -sweep + 2 * sweep * easeOut(progress * 2.6),
      tail = -sweep + 2 * sweep * ease((progress - 0.45) / 0.55);
    head - tail < 0.05 ||
      (kit.arc(centre, quat, radius, tail, head, radius * thickness, palette[0], 1, false, 10),
      kit.arc(centre, quat, radius * 0.86, tail, head, radius * thickness * 0.5, palette[3], 1, false, 8),
      kit.arc(centre, quat, radius * 1.1, tail, head, radius * thickness * 0.3, palette[2], 0.9, true, 10));
  });
}
// Raging Bull's tan-and-brown palette, its horn colours (tip, base) and an anger mark (the four-cornered vein of manga) in pixels.
const BULL = [
    [214, 150, 76],
    [250, 214, 150],
    [255, 248, 226],
    [140, 80, 36],
  ],
  HORN = [250, 244, 224],
  HORN_BASE = [206, 190, 160],
  ANGER_MARK = ['.#.#.', '##.##', '.....', '##.##', '.#.#.'];
/**
 * A pair of bull horns at pos (on the head), facing dir: on each side a base bar out, up and a little forward, a knob at its end
 * and a horn spike from there pointing forward and up.
 */
function drawHorns(kit, pos, dir, size, alpha = 1) {
  const side = perp(dir);
  for (const sideSign of [-1, 1]) {
    const root = pos.clone().addScaledVector(side, sideSign * size * 0.4),
      outward = side
        .clone()
        .multiplyScalar(sideSign)
        .add(vec3(0, 0.35, 0))
        .addScaledVector(dir, 0.25)
        .normalize(),
      tip = root.clone().addScaledVector(outward, size * 0.9);
    (kit.bar(root, tip, size * 0.46, HORN_BASE, alpha),
      kit.box(tip, size * 0.5, HORN_BASE, alpha, {
        yaw: yawAlong(dir),
      }),
      kit.spike(tip, size * 1.6, size * 0.46, HORN, alpha, {
        dir: dir
          .clone()
          .multiplyScalar(0.8)
          .add(vec3(0, 0.6, 0))
          .addScaledVector(side, sideSign * 0.15)
          .normalize(),
      }));
  }
}
// Raging Bull: while live, a pair of pixel horns sits on the user's head. While it charges (userMotion hot): speed lines (tan,
// red), dust and earth kicked back every other frame while it is on the ground, and a faint red afterimage box left each frame
// that fades over 9 frames. Standing, before the first hit: every 6 frames earth kicked back and a small red ring at its feet
// (pawing the ground), every 5 frames two white puffs of breath in front of its head, and a red anger mark pulsing over its head.
// Each hit: an impact, a tan-and-red starburst, two horns that thrust up through the target over 13 frames and a red shock ring at
// its feet. For 90 frames after the last hit, while the target is lifted more than 5 units, short streaks (tan, red) hang under
// it; when it comes down, a shock ring, dust and earth at its feet. The 2D glowing particles are hidden.
const RAGING_BULL = {
    hideParticles: isGlowing,
    frame(use, kit) {
      const motion = userMotion(use, kit),
        data = use.data,
        frame = kit.frame,
        target = use.t;
      if (use.hits.length && frame - (data.hitAt || 0) < 90) {
        const targetLift = target.z || 0,
          targetBody = kit.body(target),
          targetRadius = target.radius || 12;
        if (targetLift > 5) {
          data.up = true;
          for (let i = 0; i < 5; i++) {
            const angle = i * 1.257 + frame * 0.3,
              base = vec3(
                targetBody.x + Math.cos(angle) * targetRadius * 0.8,
                targetBody.y - kit.H(target) * 0.4,
                targetBody.z + Math.sin(angle) * targetRadius * 0.8,
              );
            kit.bar(base, base.clone().add(vec3(0, -(12 + 14 * kit.rnd(frame, i)), 0)), 2, i % 2 ? BULL[1] : RED, 0.9);
          }
        } else if (data.up) {
          data.up = false;
          const targetFeet = kit.feet(target);
          (kit.shock(vec3(targetFeet.x, 0.8, targetFeet.z), 6, 44, BULL[1], 18, 4, false),
            kit.puffs(vec3(targetFeet.x, 3, targetFeet.z), 6, 5, DUST, 30, 14),
            kit.burst(vec3(targetFeet.x, 2, targetFeet.z), 10, 3.2, DIRT, 26, {
              size: 3,
              up: 1,
            }));
        }
      }
      if (!use.live) return;
      const user = use.f,
        feet = kit.feet(user),
        body = kit.body(user),
        height = kit.H(user),
        radius = user.radius || 12,
        fadeIn = Math.min(1, use.age / 5),
        dir = motion.dir,
        side = perp(dir),
        head = kit.head(user);
      if (
        (drawHorns(
          kit,
          head
            .clone()
            .addScaledVector(dir, radius * 0.2)
            .add(vec3(0, height * 0.04, 0)),
          dir,
          Math.max(7, radius * 0.8),
          fadeIn,
        ),
        motion.hot)
      ) {
        (speedLines(kit, body, dir, radius, height, [BULL[1], RED, BULL[0]], frame, 6, 2),
          frame % 2 === 0 &&
            (user.z || 0) < 4 &&
            (kit.puffs(feet.clone().setY(2), 2, 4.5, DUST, 22, 7),
            kit.burst(feet.clone().setY(2), 2, 2.6, DIRT, 16, {
              size: 2.6,
              up: 1,
              dir: dir.clone().negate().setY(0.8).normalize(),
              spread: 0.5,
            })));
        const afterimagePos = body.clone(),
          yaw = yawAlong(dir);
        kit.spawn(9, (progress) =>
          kit.box(afterimagePos, [radius * 1.3, height * 0.55 * (1 - progress * 0.3), radius * 1.1], RED, 0.35 * (1 - progress), {
            yaw: yaw,
          }),
        );
      } else if (!use.hits.length) {
        if (
          (frame % 6 === 0 &&
            (kit.burst(
              feet
                .clone()
                .setY(2)
                .addScaledVector(dir, -radius * 0.6),
              4,
              3,
              DIRT,
              18,
              {
                size: 2.8,
                up: 1,
                dir: dir.clone().negate().setY(0.7).normalize(),
                spread: 0.5,
              },
            ),
            kit.shock(feet.clone().setY(0.8), 4, radius * 2.4, RED, 12, 3, false)),
          frame % 5 === 0)
        )
          for (const sideSign of [-1, 1])
            kit.puffs(
              head
                .clone()
                .addScaledVector(dir, radius * 0.9)
                .addScaledVector(side, sideSign * radius * 0.3)
                .add(vec3(0, -height * 0.12, 0)),
              2,
              3.2,
              [250, 250, 250],
              16,
              4,
              0.15,
            );
        const markPos = feet
            .clone()
            .add(vec3(0, height + 16, 0))
            .addScaledVector(side, radius * 0.8),
          markCell = 2.2 * (1 + 0.25 * Math.sin(frame * 0.5));
        kit.voxels(ANGER_MARK, markPos, markCell, show(dir), RED, fadeIn, false, 1.5);
      }
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        side = perp(dir),
        scale = sizeOf(kit, target),
        point = near(kit, user, target, dir),
        height = kit.H(target),
        radius = target.radius || 12;
      ((use.data.hitAt = kit.frame),
        impact(kit, point, BULL, 1.5 * scale, dir),
        spikeBurst(kit, point, show(dir), 16 * scale, [BULL[1], RED], 10, 8, use.seed + hit.n),
        kit.spawn(13, (progress) => {
          const rise = -height * 0.35 + height * 0.75 * easeOut(progress),
            alpha = 1 - progress * progress,
            hornLength = Math.max(24 * scale, height * 0.5);
          for (const sideSign of [-1, 1]) {
            const tip = point
                .clone()
                .addScaledVector(side, sideSign * radius * 0.55)
                .add(vec3(0, rise, 0)),
              base = point
                .clone()
                .addScaledVector(side, sideSign * radius * 0.55)
                .add(vec3(0, -height * 0.35, 0)),
              hornDir = vec3(dir.x * 0.3 + side.x * sideSign * 0.25, 1, dir.z * 0.3 + side.z * sideSign * 0.25).normalize();
            (kit.spike(tip, hornLength, hornLength * 0.4, HORN, alpha, {
              dir: hornDir,
            }),
              kit.spike(tip, hornLength * 0.5, hornLength * 0.48, HORN_BASE, alpha, {
                dir: hornDir,
              }),
              kit.bar(base, tip, hornLength * 0.2, BULL[1], alpha * 0.7));
          }
        }),
        kit.shock(kit.feet(target).setY(0.8), 8, 50 * scale, RED, 18, 4, false));
    },
  },
  // Fury Cutter's lime green, and its chain, kept across uses: user → { n: the chain, 1–3, fr: the frame of its last hit }.
  CUTTER_GREEN = [
    [150, 204, 40],
    [214, 244, 100],
    [250, 255, 210],
    [84, 124, 14],
  ],
  furyCutterChain = new WeakMap(),
  // Fury Cutter: a hit within 500 frames of the user's last Fury Cutter hit adds 1 to the chain (up to 3), else the chain starts at
  // 1; a miss clears it. While live: two curved green blades in front of the user, one each side, rocking; they grow 3 units for
  // each step of the chain so far, and their thin outer edge turns additive once there is one. Each hit: as many slashes as the
  // chain (2 frames apart, stacked up the target, bigger with the chain), an impact after 1 frame and a tally of chain green marks
  // over the target's head (the newest one light) that rise and fade over 26 frames. The 2D glowing particles are hidden.
  FURY_CUTTER = {
    hideParticles: isGlowing,
    frame(use, kit) {
      if (!use.live) return;
      const user = use.f,
        frame = kit.frame,
        dir = aim(kit, user, use.t),
        side = perp(dir),
        radius = user.radius || 12,
        height = kit.H(user),
        fadeIn = Math.min(1, use.age / 4),
        chain = furyCutterChain.get(user),
        streak = chain && frame - chain.fr < 500 && frame >= chain.fr ? chain.n : 0;
      for (const sideSign of [-1, 1]) {
        const bladePos = kit
            .front(user, 1.2)
            .addScaledVector(side, sideSign * radius * 0.7)
            .add(vec3(0, height * 0.05, 0)),
          bladeQuat = roll(show(dir), sideSign * (0.9 + 0.15 * Math.sin(frame * 0.5))),
          bladeRadius = 10 + 3 * streak;
        (kit.arc(bladePos, bladeQuat, bladeRadius, -0.9, 0.9, bladeRadius * 0.34, CUTTER_GREEN[0], fadeIn, false, 7),
          kit.arc(bladePos, bladeQuat, bladeRadius * 1.1, -0.9, 0.9, bladeRadius * 0.12, CUTTER_GREEN[2], fadeIn, streak > 0, 7));
      }
    },
    miss(use) {
      furyCutterChain.delete(use.f);
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        frame = kit.frame,
        chain = furyCutterChain.get(user),
        streak = chain && frame - chain.fr < 500 && frame >= chain.fr ? Math.min(3, chain.n + 1) : 1;
      furyCutterChain.set(user, {
        n: streak,
        fr: frame,
      });
      const dir = aim(kit, user, target),
        scale = sizeOf(kit, target) * (0.75 + 0.25 * streak),
        point = near(kit, user, target, dir),
        slashRadius = kit.H(target) * 0.55 * (0.8 + 0.2 * streak),
        quat = show(dir),
        seed = use.seed + hit.n * 131;
      for (let i = 0; i < streak; i++)
        after(kit, i * 2, () =>
          slashThrough(
            kit,
            point.clone().add(vec3(0, (i - (streak - 1) / 2) * slashRadius * 0.45, 0)),
            roll(quat, (hit.n % 2 ? 2.4 : 0.7) + (i - (streak - 1) / 2) * 0.5 + kit.srnd(seed, i) * 0.2),
            slashRadius,
            CUTTER_GREEN,
            13,
          ),
        );
      after(kit, 1, () => {
        impact(kit, point, CUTTER_GREEN, 0.7 * scale + 0.2 * streak, dir);
      });
      const tallyPos = kit.feet(target).add(vec3(0, kit.H(target) + 14, 0)),
        across = vec3(1, 0, 0).applyQuaternion(quat);
      kit.spawn(26, (progress) => {
        const alpha = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1,
          grow = easeOut(progress * 4);
        for (let i = 0; i < streak; i++) {
          const pos = tallyPos
            .clone()
            .addScaledVector(across, (i - (streak - 1) / 2) * 7)
            .add(vec3(0, 5 * progress, 0));
          kit.box(pos, [3.4 * grow, 11 * grow, 2.4], CUTTER_GREEN[i === streak - 1 ? 1 : 0], alpha, {
            q: roll(quat, -0.25),
          });
        }
      });
    },
  },
  // Self-Destruct's fire colours, dark smoke and an exclamation mark in pixels.
  EXPLOSION = [
    [255, 120, 30],
    [255, 196, 60],
    [255, 240, 170],
    [120, 36, 20],
  ],
  SMOKE = [52, 44, 44],
  EXCLAMATION = ['##', '##', '##', '##', '..', '##'];
/**
 * A big explosion at pos (feet is the ground below it), sized by size: two solid pops and a flash; for 28 frames 40 cubes fly out
 * in a dome over the ground (seeded directions) that grows and rises 20 units, in fire colours at first and then mixed with dark
 * smoke, shrinking and fading; three shock rings 4 frames apart, smoke 8 frames later, a burst of cubes and a dark scorch mark at
 * the feet that lasts 80 frames.
 */
function explode(kit, pos, feet, size, seed) {
  (kit.pop(pos, size * 0.4, EXPLOSION[0], 14, false),
    kit.pop(pos, size * 0.25, EXPLOSION[1], 10, false),
    kit.flash(pos, size * 0.8, EXPLOSION[0], 10, 0.45),
    kit.spawn(28, (progress, age) => {
      const radius = size * (0.25 + 0.75 * easeOut(progress));
      for (let i = 0; i < 40; i++) {
        const angle = kit.rnd(seed, i) * TAU,
          polar = Math.acos(kit.rnd(seed, i + 100)),
          distance = radius * (0.5 + 0.5 * kit.rnd(seed, i + 200));
        kit.box(
          vec3(
            pos.x + Math.cos(angle) * Math.sin(polar) * distance,
            Math.max(2, Math.cos(polar) * distance * 0.9 + 4 + 20 * progress),
            pos.z + Math.sin(angle) * Math.sin(polar) * distance,
          ),
          (9 + 7 * kit.rnd(seed, i + 300)) * (1 - progress * 0.6),
          progress < 0.3 ? EXPLOSION[i % 3] : i % 3 ? EXPLOSION[i % 2 ? 0 : 3] : SMOKE,
          1 - progress * progress * progress,
          {
            yaw: i + age * 0.1,
            pitch: i * 0.7,
          },
        );
      }
    }));
  for (let i = 0; i < 3; i++)
    after(kit, i * 4, () => kit.shock(vec3(feet.x, 0.8, feet.z), 10, size * (1.2 + 0.25 * i), EXPLOSION[i % 2], 22, 6, false));
  (after(kit, 8, () => {
    (kit.puffs(vec3(pos.x, pos.y + 10, pos.z), 12, 10, SMOKE, 60, size * 0.35, 0.9),
      kit.puffs(vec3(pos.x, 4, pos.z), 8, 8, [96, 84, 80], 50, size * 0.6, 0.3));
  }),
    kit.burst(pos, 24, 5.5, [EXPLOSION[0], EXPLOSION[1], EXPLOSION[3], SMOKE], 44, {
      size: 4.4,
      up: 0.8,
    }),
    kit.spawn(80, (progress) =>
      kit.ring(vec3(feet.x, 0.7, feet.z), size * 0.5, size * 0.48, [30, 24, 22], 0.55 * (1 - progress * progress), false),
    ));
}
// Self-Destruct: while live and until it blows, three flat rings (red, blinking pale ever faster) spin round the user at three
// heights and close in over 36 frames, a faint red shell covers it, a pixel '!' blinks over its head and a red ring closes in at
// its feet. It blows once (fire, called by its own hit and end; moves/index.js does not call it), at the first hit or at the end:
// explode at the user, size 100; a hit also gets an impact on the target 3 frames later. The 2D lights and big glows are hidden.
const SELF_DESTRUCT = {
    hideParticles: isBigGlow,
    hideLights: () => true,
    frame(use, kit) {
      if (!use.live || use.data.fired) return;
      const user = use.f,
        frame = kit.frame,
        body = kit.body(user),
        feet = kit.feet(user),
        height = kit.H(user),
        radius = user.radius || 12,
        charge = Math.min(1, use.age / 36),
        blink = Math.sin(use.age * use.age * 0.012 + use.age * 0.3) > 0,
        fadeIn = Math.min(1, use.age / 4),
        color = blink ? [255, 236, 200] : RED;
      for (let i = 0; i < 3; i++)
        fullCircle(
          kit,
          vec3(body.x, feet.y + height * (0.2 + 0.32 * i), body.z),
          yawQuat(frame * 0.12 * (i % 2 ? 1 : -1)).multiply(LAY_FLAT),
          radius * (2.3 - 0.9 * charge) * (i === 1 ? 1.1 : 0.9),
          3.4,
          color,
          fadeIn,
          false,
          10,
        );
      (kit.ball(body, [radius * 1.15, height * 0.6, radius * 1.15], blink ? [255, 120, 80] : [200, 30, 24], 0.32 * fadeIn, {
        yaw: frame * 0.1,
      }),
        kit.voxels(
          EXCLAMATION,
          feet.clone().add(vec3(0, height + 20, 0)),
          3 * (blink ? 1.15 : 1),
          show(aim(kit, user, use.t)),
          color,
          fadeIn,
          false,
          1.4,
        ),
        kit.ring(feet.clone().setY(0.8), radius * (4 - 2.6 * charge), 3, RED, 0.8 * fadeIn, false));
    },
    fire(use, kit) {
      const data = use.data;
      if (data.fired) return;
      data.fired = true;
      const user = use.f;
      explode(kit, kit.body(user), kit.feet(user), 100, use.seed);
    },
    hit(use, kit, hit) {
      SELF_DESTRUCT.fire(use, kit);
      const target = hit.t;
      after(kit, 3, () => impact(kit, kit.body(target), EXPLOSION, 1.2 * sizeOf(kit, target), aim(kit, use.f, target)));
    },
    end(use, kit) {
      SELF_DESTRUCT.fire(use, kit);
    },
  },
  // Reflect's gold.
  BARRIER_GOLD = [
    [255, 200, 60],
    [255, 228, 130],
    [255, 252, 224],
    [206, 140, 20],
  ];
/**
 * A curved wall of glass panels in front of fighter (along dir), wallRadius out from its feet: opts.cols (5) columns, opts.step
 * (0.36) rad apart, by opts.rows (3) rows. build (0 up) raises it: the bottom row first and the middle columns a little before
 * the outer ones, each panel sliding up into place. A panel is a faint box of main or light (by turns) over a smaller dark one;
 * a glint of the hot colour runs across them. Dark posts stand at both ends and a light arc lies on the ground under it.
 */
function drawPanelWall(kit, fighter, dir, build, alpha, palette, opts = {}) {
  const feet = kit.feet(fighter),
    wallRadius = Math.max(26, (fighter.radius || 12) * 1.7 + 8),
    height = kit.H(fighter),
    columns = opts.cols || 5,
    rows = opts.rows || 3,
    panelHeight = Math.max(11, (height * 1.2) / rows),
    step = opts.step || 0.36,
    panelWidth = wallRadius * step,
    facingAngle = Math.atan2(dir.z, dir.x),
    frame = kit.frame,
    lift = Math.max(0, fighter.z || 0);
  for (let row = 0; row < rows; row++)
    for (let column = 0; column < columns; column++) {
      const rise = clamp01(build * (rows + 1.5) - row - Math.abs(column - (columns - 1) / 2) * 0.3);
      if (rise <= 0) continue;
      const angle = facingAngle + (column - (columns - 1) / 2) * step,
        panelPos = vec3(
          feet.x + Math.cos(angle) * wallRadius,
          lift + 1 + panelHeight * (row + 0.5) * easeOut(rise),
          feet.z + Math.sin(angle) * wallRadius,
        ),
        yaw = -angle + Math.PI / 2,
        glint = (frame * 0.035 + column * 0.13 + row * 0.21) % 1 < 0.13;
      (kit.box(
        panelPos,
        [panelWidth * 0.93, panelHeight * 0.9, 2],
        glint ? palette[2] : palette[(column + row) % 2 ? 0 : 1],
        alpha * (glint ? 0.95 : 0.66) * rise,
        {
          yaw: yaw,
        },
      ),
        kit.box(panelPos, [panelWidth * 0.5, panelHeight * 0.5, 2.8], palette[3], alpha * 0.5 * rise, {
          yaw: yaw,
        }));
    }
  for (const sideSign of [-1, 1]) {
    const angle = facingAngle + sideSign * (columns / 2) * step;
    kit.box(
      vec3(
        feet.x + Math.cos(angle) * wallRadius,
        lift + panelHeight * rows * 0.5 * Math.min(1, build * 1.5),
        feet.z + Math.sin(angle) * wallRadius,
      ),
      [2.6, panelHeight * rows * Math.min(1, build * 1.5), 2.6],
      palette[3],
      alpha,
    );
  }
  kit.arc(
    vec3(feet.x, 1, feet.z),
    LAY_FLAT,
    wallRadius,
    facingAngle - (columns / 2) * step,
    facingAngle + (columns / 2) * step,
    4,
    palette[1],
    alpha,
    false,
    8,
    false,
    true,
  );
}
// Reflect: until 46 frames after the move ends. A curved wall of gold glass panels builds up in front of the user (toward the
// target as it stood on the first frame) as age / 16 grows, a glint running across it; it fades in over 4 frames and out after
// the end. At the end: a shock ring at the user's feet and an additive burst in front of it. There is no hit hook.
const REFLECT = {
  frame(use, kit) {
    const fade = endProgress(use, kit, 46);
    if (fade >= 1) return;
    const user = use.f,
      dir = (use.data.dir ||= aim(kit, user, use.t)),
      alpha = Math.min(1, use.age / 4) * (1 - fade * fade);
    drawPanelWall(kit, user, dir, use.age / 16, alpha, BARRIER_GOLD);
  },
  end(use, kit) {
    const user = use.f,
      feet = kit.feet(user);
    (kit.shock(feet.clone().setY(0.8), 8, (user.radius || 12) * 3, BARRIER_GOLD[1], 18, 3.5, false),
      kit.burst(kit.front(user, 2), 8, 2.6, [BARRIER_GOLD[1], BARRIER_GOLD[2]], 20, {
        size: 2.2,
        add: true,
      }));
  },
};
/** A blob of water at pos, moving along dir: a main ball, a lighter one toward its front, a dark spike trailing behind and a white cube. */
function drawWaterDrop(kit, pos, size, dir) {
  (kit.ball(pos, size, WATER[0], 1),
    kit.ball(pos.clone().addScaledVector(dir, size * 0.35), size * 0.7, WATER[1], 1),
    kit.spike(pos.clone().addScaledVector(dir, -size * 0.5), size * 2.2, size * 0.9, WATER[3], 1, {
      dir: dir.clone().negate(),
    }),
    kit.box(pos.clone().add(vec3(-size * 0.4, size * 0.4, size * 0.3)), size * 0.4, FOAM, 1));
}
// Water Spout: until 16 frames after the move ends. A column of water rises over 14 frames from 0.9 of the user's height, taller
// with its share of HP left (34 units at none, 78 at full): a dark core, ten wobbling layers that widen as they climb, and twelve
// drops that arc out of the top and fall away; a ripple spreads at its feet every 20 frames. Each hit: a blob of water falls from
// about 150 units above onto the target over 13 frames, with a trail and a shrinking ring under it, and splashes (waterSplash and
// a pop) 12 frames in. The 2D glowing particles are hidden.
const WATER_SPOUT = {
    hideParticles: isGlowing,
    frame(use, kit) {
      const frame = kit.frame,
        user = use.f,
        fade = endProgress(use, kit, 16);
      if (fade >= 1) return;
      const radius = user.radius || 12,
        base = kit.feet(user).add(vec3(0, kit.H(user) * 0.9, 0)),
        rise = easeOut(use.age / 14) * (1 - fade),
        hpShare = clamp01((user.hp || 0) / (user.maxHp || 1)),
        columnHeight = (34 + 44 * hpShare) * rise,
        layers = 10,
        alpha = 1 - fade,
        columnWidth = Math.min(17, Math.max(9, radius * 0.7));
      kit.box(vec3(base.x, base.y + columnHeight * 0.5, base.z), [columnWidth * 0.7, columnHeight, columnWidth * 0.7], WATER[3], alpha, {
        yaw: frame * 0.03,
      });
      for (let i = 0; i < layers; i++) {
        const phase = (i / layers + frame * 0.05) % 1,
          layerWidth = columnWidth * (0.7 + 1.1 * phase * phase);
        kit.box(
          vec3(base.x + Math.sin(i * 2.3 + frame * 0.1) * 2, base.y + phase * columnHeight, base.z + Math.cos(i * 1.7 + frame * 0.1) * 2),
          [layerWidth, (columnHeight / layers) * 1.3, layerWidth],
          i % 3 ? WATER[0] : WATER[1],
          0.95 * alpha,
          {
            yaw: i * 0.8 + frame * 0.05,
          },
        );
      }
      for (let i = 0; i < 12; i++) {
        const phase = (i / 12 + frame * 0.04) % 1,
          angle = i * 0.524 + kit.rnd(use.seed, i) * 0.4,
          distance = columnWidth * (0.8 + 4.2 * phase);
        kit.box(
          vec3(
            base.x + Math.cos(angle) * distance,
            base.y + columnHeight + 14 * Math.sin(phase * Math.PI) - 44 * phase * phase,
            base.z + Math.sin(angle) * distance,
          ),
          6 * (1 - phase * 0.5),
          i % 2 ? FOAM : WATER[1],
          (1 - phase) * alpha,
          {
            yaw: angle,
          },
        );
      }
      const ripple = (use.age * 0.05) % 1;
      kit.ring(kit.feet(user).setY(0.8), radius * (1 + ripple), 3, WATER[1], 0.7 * alpha * (1 - ripple), false);
    },
    hit(use, kit, hit) {
      const target = hit.t,
        seed = use.seed + hit.n * 53,
        feet = kit.feet(target),
        scale = sizeOf(kit, target),
        landing = feet.clone().add(vec3(kit.srnd(seed, 1) * 8, kit.H(target) * 0.6, kit.srnd(seed, 2) * 8)),
        skyPoint = landing.clone().add(vec3(kit.srnd(seed, 3) * 30 - (landing.x - use.f.x) * 0.2, 150, kit.srnd(seed, 4) * 20)),
        fallDir = landing.clone().sub(skyPoint).normalize(),
        dropSize = Math.max(15 * scale, kit.H(target) * 0.3);
      (kit.spawn(13, (progress) => {
        const pos = skyPoint.clone().lerp(landing, progress * progress);
        (drawWaterDrop(kit, pos, dropSize, fallDir),
          kit.bar(skyPoint.clone().lerp(landing, Math.max(0, progress * progress - 0.3)), pos, dropSize * 0.6, WATER[1], 0.9),
          kit.ring(vec3(landing.x, 0.8, landing.z), dropSize * (2.6 - 1.4 * progress), 3, WATER[3], 0.9, false));
      }),
        after(kit, 12, () => {
          (waterSplash(kit, feet, landing, Math.max(scale, dropSize / 9), seed), kit.pop(landing, dropSize * 1.1, WATER[0], 9, false));
        }));
    },
  },
  // A pixel Z (the kit's 'zzz' shape) and the cream of its core.
  LETTER_Z = ['####', '..#.', '.#..', '####'],
  CREAM = [255, 250, 236],
  // Slack Off: until 16 frames after the move ends. A pillow (white with a blue band, on a grey base) lies on the ground beside the
  // user; three pixel Z's (blue, with a cream core) drift up and sideways from its head, growing; four green plus signs rise around
  // it; a green ring lies at its feet, with a lighter one spreading every 50 frames. At the end: a big green plus sign pops up over
  // its head and rises for 32 frames, and a shock ring. There is no hit hook.
  SLACK_OFF = {
    frame(use, kit) {
      const frame = kit.frame,
        user = use.f,
        fade = endProgress(use, kit, 16);
      if (fade >= 1) return;
      const alpha = Math.min(1, use.age / 8) * (1 - fade),
        body = kit.body(user),
        feet = kit.feet(user),
        height = kit.H(user),
        radius = user.radius || 12,
        dir = aim(kit, user, use.t),
        quat = show(dir),
        side = perp(dir),
        yaw = yawAlong(dir) + 0.3,
        pillowPos = feet
          .clone()
          .addScaledVector(side, -(radius + 14))
          .setY(4.6),
        pillowLength = radius * 1.5 + 12,
        pillowWidth = radius + 10;
      (kit.box(pillowPos, [pillowLength, 8.4, pillowWidth], [250, 246, 236], alpha, {
        yaw: yaw,
      }),
        kit.box(pillowPos.clone().setY(5.1), [pillowLength * 0.4, 9, pillowWidth + 0.8], [110, 160, 236], alpha, {
          yaw: yaw,
        }),
        kit.box(pillowPos.clone().setY(1.2), [pillowLength * 1.08, 2, pillowWidth * 1.08], [176, 190, 220], alpha, {
          yaw: yaw,
        }));
      for (let i = 0; i < 3; i++) {
        const phase = (frame * 0.012 + i / 3) % 1,
          pos = kit
            .head(user)
            .add(vec3(0, 12 + phase * (height * 1.2 + 16), 0))
            .addScaledVector(side, 8 + phase * 36 + Math.sin(frame * 0.07 + i * 2) * 3),
          letterAlpha = alpha * Math.min(1, phase * 8) * (phase > 0.8 ? (1 - phase) / 0.2 : 1);
        (kit.voxels(LETTER_Z, pos, 3.6 + 5.4 * phase, roll(quat, -0.2), [70, 96, 220], letterAlpha, false, 1.3),
          kit.voxels(LETTER_Z, pos, 2.3 + 3.5 * phase, roll(quat, -0.2), CREAM, letterAlpha, false, 2.4));
      }
      for (let i = 0; i < 4; i++) {
        const phase = (frame * 0.025 + i / 4) % 1;
        kit.voxels(
          'plus',
          vec3(
            body.x + Math.cos(i * 1.9) * radius * 1.2,
            feet.y + 4 + phase * (height * 1.1 + 8),
            body.z + Math.sin(i * 1.9) * radius * 1.2,
          ),
          3.3,
          quat,
          HEAL_GREEN[i % 2 ? 0 : 3],
          alpha * Math.min(1, (1 - phase) * 3),
          false,
          1.2,
        );
      }
      kit.ring(feet.clone().setY(0.8), radius * 1.7, 3, HEAL_GREEN[0], 0.7 * alpha, false);
      const pulse = (use.age * 0.02) % 1;
      kit.ring(feet.clone().setY(0.9), radius * (0.6 + 1.6 * pulse), 2.4, HEAL_GREEN[1], 0.7 * alpha * (1 - pulse), false);
    },
    end(use, kit) {
      const user = use.f,
        quat = show(aim(kit, user, use.t)),
        pos = kit.feet(user).add(vec3(0, kit.H(user) + 20, 0));
      (kit.spawn(32, (progress) => {
        const grow = easeOut(progress * 3),
          alpha = progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1;
        (kit.voxels('plus', pos.clone().add(vec3(0, 8 * progress, 0)), 5.8 * grow, quat, HEAL_GREEN[3], alpha, false, 1),
          kit.voxels('plus', pos.clone().add(vec3(0, 8 * progress, 0)), 5 * grow, quat, HEAL_GREEN[0], alpha, false, 1.6),
          kit.voxels('plus', pos.clone().add(vec3(0, 8 * progress, 0)), 3 * grow, quat, HEAL_GREEN[2], alpha, false, 3));
      }),
        kit.shock(kit.feet(user).setY(0.8), 6, 48, HEAL_GREEN[0], 18, 4, false));
    },
  },
  // A pixel question mark, and the blue of Amnesia's motes and stat arrows.
  QUESTION_MARK = ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
  MIND_BLUE = [130, 170, 255],
  // Amnesia: until 16 frames after the move ends. A big pixel question mark (psychic colours, with a pale core) bobs and rocks over
  // the user's head, joined to it by three small pale balls like a thought bubble; eight cubes (pink, blue, pale) drift up and out
  // around its head, and a ring spreads at its feet every 40 frames. At the end: two rising blue stat arrows on each side of it and
  // a shock ring. There is no hit hook. The 2D glowing particles are hidden.
  AMNESIA = {
    hideParticles: isGlowing,
    frame(use, kit) {
      const frame = kit.frame,
        user = use.f,
        fade = endProgress(use, kit, 16);
      if (fade >= 1) return;
      const alpha = Math.min(1, use.age / 6) * (1 - fade),
        feet = kit.feet(user),
        height = kit.H(user),
        radius = user.radius || 12,
        dir = aim(kit, user, use.t),
        quat = show(dir),
        crown = feet.clone().add(vec3(0, height + 4, 0)),
        cell = Math.max(3, height * 0.085),
        markPos = crown.clone().add(vec3(0, cell * 5 + 6 + Math.sin(frame * 0.1) * 2, 0)),
        markQuat = roll(quat, Math.sin(frame * 0.15) * 0.22);
      (kit.voxels(QUESTION_MARK, markPos, cell, markQuat, PSYCHIC[0], alpha, false, 1.4),
        kit.voxels(QUESTION_MARK, markPos, cell * 0.62, markQuat, PSYCHIC[2], alpha, false, 2.6));
      for (let i = 0; i < 3; i++)
        kit.ball(
          crown
            .clone()
            .lerp(markPos, 0.1 + 0.16 * i)
            .addScaledVector(perp(dir), 5 - 2 * i),
          1.6 + 0.9 * i,
          [255, 236, 250],
          alpha,
        );
      for (let i = 0; i < 8; i++) {
        const phase = (frame * 0.02 + kit.rnd(use.seed, i)) % 1,
          angle = i * 0.9 + phase * 1.5,
          distance = radius * (0.4 + 2 * phase);
        kit.box(
          vec3(crown.x + Math.cos(angle) * distance, crown.y - height * 0.2 + phase * height * 0.9, crown.z + Math.sin(angle) * distance),
          4.6 * (1 - phase * 0.6),
          [PSYCHIC[1], MIND_BLUE, PSYCHIC[2]][i % 3],
          alpha * (1 - phase * phase),
          {
            yaw: frame * 0.05 + i,
            pitch: i,
          },
        );
      }
      const pulse = (use.age * 0.025) % 1;
      kit.ring(feet.clone().setY(0.8), radius * (1 + 1.6 * pulse), 2.8, PSYCHIC[1], 0.8 * alpha * (1 - pulse), false);
    },
    end(use, kit) {
      const user = use.f;
      (statArrows(kit, user, MIND_BLUE, 2, false, show(aim(kit, user, use.t))),
        kit.shock(kit.feet(user).setY(0.8), 6, 36, PSYCHIC[1], 16, 3, false));
    },
  },
  // Gear Grind: while live, a steel gear turns on each side of the user, the two turning opposite ways; the first is gone after the
  // first hit and the second after the second. Each hit throws one of them at the target (the first for even hits, the second for
  // odd ones): it flies there in 4 frames with a trail, then shakes and grinds there, spinning fast and throwing sparks every
  // other frame, and fades out by frame 22. 4 frames in, a burst of metal and a shock ring. The 2D glowing particles are hidden.
  GEAR_GRIND = {
    hideParticles: isGlowing,
    frame(use, kit) {
      if (!use.live) return;
      const user = use.f,
        frame = kit.frame,
        dir = aim(kit, user, use.t),
        side = perp(dir),
        quat = show(dir),
        radius = user.radius || 12,
        height = kit.H(user),
        fadeIn = Math.min(1, use.age / 5),
        spin = frame * 0.3;
      for (const sideSign of [-1, 1])
        use.hits.length > (sideSign < 0 ? 0 : 1) ||
          drawGear(
            kit,
            kit
              .body(user)
              .addScaledVector(side, sideSign * (radius + 11))
              .add(vec3(0, height * 0.25, 0)),
            quat,
            10,
            3.6,
            METAL[sideSign < 0 ? 0 : 1],
            METAL[3],
            fadeIn,
            sideSign * spin,
          );
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        side = perp(dir),
        scale = sizeOf(kit, target),
        seed = use.seed + hit.n * 71,
        quat = show(dir),
        sideSign = hit.n % 2 ? 1 : -1,
        strikePoint = near(kit, user, target, dir)
          .addScaledVector(dir, -8 * scale)
          .addScaledVector(side, sideSign * 5 * scale)
          .add(vec3(0, -sideSign * 4 * scale, 0)),
        startPos = kit
          .body(user)
          .addScaledVector(side, sideSign * ((user.radius || 12) + 11))
          .add(vec3(0, kit.H(user) * 0.25, 0)),
        gearRadius = 17 * scale,
        gearColor = hit.n % 2 ? [120, 132, 160] : [96, 106, 134];
      (kit.spawn(22, (progress, age) => {
        const travel = Math.min(1, age / 4),
          pos = startPos.clone().lerp(strikePoint, travel),
          alpha = age > 16 ? 1 - (age - 16) / 6 : 1;
        (age >= 4 && pos.add(vec3(kit.srnd(seed + age, 1) * 1.6, kit.srnd(seed + age, 2) * 1.6, 0)),
          drawGear(kit, pos, quat, gearRadius, 5 * scale, gearColor, [58, 66, 90], alpha, sideSign * age * 0.9),
          kit.box(pos, [gearRadius * 0.3, gearRadius * 0.3, 7.4 * scale], SPARKS[0], alpha, {
            q: quat,
          }),
          travel < 1
            ? kit.bar(startPos.clone().lerp(strikePoint, Math.max(0, travel - 0.4)), pos, 3, METAL[2], 0.7)
            : age % 2 === 0 &&
              age < 16 &&
              kit.burst(strikePoint, 5, 4.2, SPARKS, 14, {
                size: 3,
                dir: vec3(-dir.x * 0.5, sideSign * 0.8, -dir.z * 0.5).normalize(),
                spread: 0.6,
              }));
      }),
        after(kit, 4, () => {
          (kit.burst(strikePoint, 8, 3, [METAL[0], METAL[3], SPARKS[0]], 24, {
            size: 3 * scale,
            dir: dir,
            spread: 0.85,
          }),
            kit.shock(kit.feet(target).setY(0.8), 5, 32 * scale, METAL[1], 14, 3, false));
        }));
    },
  },
  // Shift Gear: until 16 frames after the move ends. Two meshing gears turn over the user's head, a big 8-tooth one and a small
  // 5-tooth one turning the other way 8/5 as fast, both speeding up as it goes; while live, sparks fly where they meet every other
  // frame. Three rings climb its body, faster and faster. At the end: one red rising stat arrow on each side of it, two light blue
  // ones 6 frames later, and a shock ring. There is no hit hook.
  SHIFT_GEAR = {
    frame(use, kit) {
      const frame = kit.frame,
        user = use.f,
        fade = endProgress(use, kit, 16),
        data = use.data;
      if (fade >= 1) return;
      const alpha = Math.min(1, use.age / 6) * (1 - fade),
        feet = kit.feet(user),
        height = kit.H(user),
        radius = user.radius || 12,
        dir = aim(kit, user, use.t),
        quat = show(dir),
        across = vec3(1, 0, 0).applyQuaternion(quat),
        bigRadius = Math.max(15, height * 0.36),
        smallRadius = bigRadius * 0.62;
      data.spin = (data.spin || 0) + 0.06 + Math.min(0.5, use.age * 0.012);
      const bigCentre = feet
          .clone()
          .add(vec3(0, height + bigRadius + 6, 0))
          .addScaledVector(across, -smallRadius * 0.8),
        smallCentre = bigCentre
          .clone()
          .addScaledVector(across, (bigRadius + smallRadius) * 0.9)
          .add(vec3(0, -bigRadius * 0.2, 0));
      (drawGear(kit, bigCentre, quat, bigRadius, 4, METAL[0], METAL[3], alpha, data.spin, 8),
        drawGear(kit, smallCentre, quat, smallRadius, 4, METAL[1], METAL[3], alpha, (-data.spin * 8) / 5 + 0.3, 5),
        use.live &&
          frame % 2 === 0 &&
          kit.burst(bigCentre.clone().lerp(smallCentre, 0.62), 2, 2.6, SPARKS, 12, {
            size: 1.8,
            add: true,
          }));
      for (let i = 0; i < 3; i++) {
        const ringHeight = (use.age * (1.2 + use.age * 0.02) + (i * height) / 3) % height;
        kit.ring(vec3(feet.x, feet.y + ringHeight, feet.z), radius * 1.4, 2.4, METAL[1], alpha * 0.9 * (1 - ringHeight / height), false);
      }
    },
    end(use, kit) {
      const user = use.f,
        quat = show(aim(kit, user, use.t));
      (statArrows(kit, user, [255, 110, 80], 1, false, quat),
        after(kit, 6, () => statArrows(kit, user, [120, 200, 255], 2, false, quat)),
        kit.shock(kit.feet(user).setY(0.8), 6, 38, METAL[1], 16, 3.5, false));
    },
  },
  // Confuse Ray's colours: yellow, pale yellow, purple, dark purple.
  DAZE = [
    [255, 226, 90],
    [255, 246, 170],
    [150, 100, 240],
    [70, 40, 150],
  ];
/**
 * A dizzy orb at pos: a ball of yellow (purple when phase is even) around a smaller one of the other colour, turning opposite
 * ways, with three small cubes (yellow, dark purple) circling it.
 */
function drawDizzyOrb(kit, pos, size, frame, alpha = 1, phase = 0) {
  (kit.ball(pos, size, DAZE[phase % 2 ? 0 : 2], alpha, {
    yaw: frame * 0.3,
  }),
    kit.ball(pos, size * 0.62, phase % 2 ? DAZE[2] : DAZE[0], alpha, {
      yaw: -frame * 0.3,
    }));
  for (let i = 0; i < 3; i++) {
    const angle = frame * 0.35 + i * 2.1 + phase;
    kit.box(
      pos.clone().add(vec3(Math.cos(angle) * size * 1.6, Math.sin(angle * 1.3) * size * 0.9, Math.sin(angle) * size * 1.6)),
      size * 0.42,
      DAZE[i % 2 ? 3 : 0],
      alpha,
      {
        yaw: angle,
      },
    );
  }
}
// Confuse Ray: until 80 frames after the move ends. start notes whether the target was confused already (data.c0). While live,
// three dizzy orbs circle in a dark purple ring with a purple glow, riding on the move's 2D projectile (track, focus) and easing
// toward it by 0.6 a frame; before the projectile shows they wait in front of the user. Once the target is seen newly confused
// (data.on notes the frame; never if it was confused at start), that is all replaced: three dizzy orbs and three pixel stars
// circle over the target's head for 60 frames and fade over 20, with a shock ring and a burst on the first frame. There is no
// hit hook. The 2D glowing particles are hidden.
const CONFUSE_RAY = {
    track: true,
    hideParticles: isGlowing,
    start(use) {
      use.data.c0 = use.t.confusedT || 0;
    },
    frame(use, kit) {
      const data = use.data,
        frame = kit.frame,
        user = use.f,
        target = use.t;
      if (endProgress(use, kit, 80) >= 1) return;
      if ((data.on == null && !(data.c0 > 0) && (target.confusedT || 0) > 0 && (data.on = frame), data.on != null)) {
        const since = frame - data.on,
          alpha = since > 60 ? Math.max(0, 1 - (since - 60) / 20) : 1,
          crown = kit.feet(target).add(vec3(0, kit.H(target) + 10, 0)),
          orbitRadius = (target.radius || 12) * 1.2 + 12,
          quat = show(aim(kit, user, target));
        if (alpha <= 0) return;
        for (let i = 0; i < 6; i++) {
          const angle = frame * 0.16 + (i * TAU) / 6,
            itemPos = vec3(
              crown.x + Math.cos(angle) * orbitRadius,
              crown.y + Math.sin(angle + 0.6) * orbitRadius * 0.3,
              crown.z + Math.sin(angle) * orbitRadius,
            );
          i % 2 ? kit.voxels('star', itemPos, 3.6, quat, DAZE[0], alpha, false, 1.3) : drawDizzyOrb(kit, itemPos, 7.4, frame, alpha, i);
        }
        since === 0 &&
          (kit.shock(kit.feet(target).setY(0.8), 6, 36, DAZE[2], 16, 3, false),
          kit.burst(crown, 8, 2.6, [DAZE[0], DAZE[2]], 22, {
            size: 2.4,
          }));
        return;
      }
      if (!use.live) return;
      const projectile = focus(use),
        dir = aim(kit, user, target),
        side = perp(dir),
        mouthPos = kit.front(user, 1.4).add(vec3(0, 4, 0)),
        goal = projectile ? kit.lift(projectile.x, projectile.y) : mouthPos;
      data.pos = data.pos ? data.pos.lerp(goal, 0.6) : goal.clone();
      const centre = data.pos,
        fadeIn = Math.min(1, use.age / 10),
        orbit = projectile ? 18 : 13;
      for (let i = 0; i < 3; i++) {
        const angle = frame * 0.3 + i * 2.094;
        drawDizzyOrb(
          kit,
          centre
            .clone()
            .addScaledVector(side, Math.cos(angle) * orbit)
            .add(vec3(0, Math.sin(angle) * orbit, 0)),
          10 * fadeIn,
          frame,
          1,
          i,
        );
      }
      (fullCircle(kit, centre, facing(dir), orbit, 1.8, DAZE[3], 0.9 * fadeIn, false, 12), kit.glow(centre, 20, DAZE[2], 0.3));
    },
  },
  // Spiky Shield's green and the pale colour of its thorns.
  SHIELD_GREEN = [
    [92, 190, 70],
    [170, 236, 110],
    [240, 255, 200],
    [40, 120, 44],
  ],
  THORN = [240, 230, 170],
  // Spiky Shield: until 10 frames after the move ends. A faint green shell (two balls turning opposite ways) covers the user, with
  // three rows of thorns (pale and green by turns) that grow out of it over 7 frames, throb and slowly turn, and one thorn on top;
  // a green ring lies at its feet. There is no hit hook.
  SPIKY_SHIELD = {
    frame(use, kit) {
      const frame = kit.frame,
        user = use.f,
        fade = endProgress(use, kit, 10);
      if (fade >= 1) return;
      const body = kit.body(user),
        feet = kit.feet(user),
        height = kit.H(user),
        shellRadius = (user.radius || 12) * 1.55 + 5,
        alpha = Math.min(1, use.age / 4) * (1 - fade),
        grow = easeOut(use.age / 7),
        throb = 1 + 0.14 * Math.sin(frame * 0.45);
      (kit.ball(body, [shellRadius, height * 0.75, shellRadius], SHIELD_GREEN[0], 0.42 * alpha, {
        yaw: frame * 0.03,
      }),
        kit.ball(body, [shellRadius * 0.92, height * 0.69, shellRadius * 0.92], SHIELD_GREEN[3], 0.3 * alpha, {
          yaw: -frame * 0.03,
        }));
      for (let row = 0; row < 3; row++) {
        const elevation = [-0.3, 0.2, 0.72][row],
          count = [9, 9, 6][row];
        for (let i = 0; i < count; i++) {
          const angle = (i * TAU) / count + row * 0.35 + frame * 0.012,
            normal = vec3(Math.cos(angle) * Math.cos(elevation), Math.sin(elevation), Math.sin(angle) * Math.cos(elevation));
          kit.spike(
            vec3(body.x + normal.x * shellRadius * 0.94, body.y + normal.y * height * 0.7, body.z + normal.z * shellRadius * 0.94),
            (11 + 5 * ((i + row) % 2)) * grow * throb,
            5.4,
            (i + row) % 2 ? THORN : SHIELD_GREEN[1],
            alpha,
            {
              dir: normal,
            },
          );
        }
      }
      (kit.spike(vec3(body.x, body.y + height * 0.7, body.z), 16 * grow * throb, 6, THORN, alpha),
        kit.ring(feet.setY(0.8), shellRadius * 1.1, 3, SHIELD_GREEN[1], 0.8 * alpha, false));
    },
  },
  // Hail's cloud: main, light, dark.
  CLOUD_GRAY = [
    [116, 132, 162],
    [156, 172, 198],
    [84, 98, 130],
  ];
/**
 * A cloud at pos, about width wide: twelve boxes of colors (by turns) at seeded spots in three layers 7 units apart, drifting a
 * little with frame, over a pale flat base 6 units below.
 */
function drawCloud(kit, pos, width, colors, alpha, seed, frame) {
  for (let i = 0; i < 12; i++) {
    const randomX = kit.rnd(seed, i),
      randomZ = kit.rnd(seed, i + 20);
    kit.box(
      vec3(
        pos.x + (randomX - 0.5) * width * 1.7 + Math.sin(frame * 0.02 + i) * 2,
        pos.y + (i % 3) * 7,
        pos.z + (randomZ - 0.5) * width * 0.9,
      ),
      [18 + 12 * randomZ, 11, 16 + 10 * randomX],
      colors[i % 3],
      alpha,
      {
        yaw: i * 0.3,
      },
    );
  }
  kit.box(vec3(pos.x, pos.y - 6, pos.z), [width * 1.9, 3, width * 1.1], [214, 232, 250], alpha);
}
// Hail: until 50 frames after the move ends. A grey cloud hangs at 40 units over the user's height, widening over 16 frames (and a
// little more as it fades). 26 hailstones (white and pale ice balls, ice cubes) fall from it to the ground faster and faster,
// bounce once and start again from the cloud; a dark ice ring as wide as the cloud lies at the user's feet. At the end: two wide
// shock rings 6 frames apart. There is no hit hook.
const HAIL = {
    frame(use, kit) {
      const frame = kit.frame,
        user = use.f,
        fade = endProgress(use, kit, 50);
      if (fade >= 1) return;
      const feet = kit.feet(user),
        height = kit.H(user),
        grow = easeOut(use.age / 16),
        alpha = Math.min(1, use.age / 8) * (1 - fade),
        cloudWidth = 34 + 24 * grow + 14 * fade,
        cloudPos = vec3(feet.x, height + 40, feet.z),
        stones = 26;
      drawCloud(kit, cloudPos, cloudWidth, CLOUD_GRAY, Math.min(1, use.age / 8) * (1 - fade * fade), use.seed, frame);
      for (let i = 0; i < stones; i++) {
        const randomX = kit.rnd(use.seed, i + 50),
          randomZ = kit.rnd(use.seed, i + 80),
          randomSize = kit.rnd(use.seed, i + 110),
          phase = (frame * (0.04 + 0.02 * randomSize) + randomX) % 1,
          stoneX = cloudPos.x + (randomX - 0.5) * cloudWidth * 1.8 + phase * 8,
          stoneZ = cloudPos.z + (randomZ - 0.5) * cloudWidth * 1.3,
          stoneSize = 5.6 + 4.2 * randomSize,
          stoneY = phase < 0.8 ? cloudPos.y * (1 - (phase / 0.8) ** 2) : Math.sin(((phase - 0.8) / 0.2) * Math.PI) * 7;
        i % 2
          ? kit.ball(vec3(stoneX, stoneY + stoneSize * 0.5, stoneZ), stoneSize * 0.62, i % 4 === 1 ? [255, 255, 255] : ICE[1], alpha, {
              yaw: frame * 0.2 + i,
            })
          : kit.box(vec3(stoneX, stoneY + stoneSize * 0.5, stoneZ), stoneSize, ICE[i % 3 === 0 ? 0 : 2], alpha, {
              yaw: frame * 0.2 + i,
              pitch: frame * 0.15,
            });
      }
      kit.ring(feet.clone().setY(0.8), cloudWidth * 0.9, 4, ICE[3], 0.8 * alpha, false);
    },
    end(use, kit) {
      const ground = kit.feet(use.f).setY(0.8);
      for (let i = 0; i < 2; i++) after(kit, i * 6, () => kit.shock(ground, 12, 150, ICE[i ? 3 : 0], 30, 5, false));
    },
  },
  // Rollout: while live, a wheel of ten rock boxes (in three lanes across) rolls round the user, in the upright plane of its motion
  // and standing on the ground, with a dark rim on each side; it turns with the user's speed while it moves, slowly otherwise.
  // Moving on the ground: dust and earth kicked back every other frame and a dark track mark left for 44 frames each frame. Not
  // moving, before the first hit: a ring closes in at its feet about every 17 frames. Each hit: an impact, a starburst, a burst of
  // big rock cubes, dust and the ground bursting under the target. The 2D glowing particles are hidden.
  ROLLOUT = {
    hideParticles: isGlowing,
    frame(use, kit) {
      const motion = userMotion(use, kit),
        data = use.data;
      if (!use.live) return;
      const user = use.f,
        frame = kit.frame,
        body = kit.body(user),
        feet = kit.feet(user),
        height = kit.H(user),
        radius = user.radius || 12,
        fadeIn = Math.min(1, use.age / 5),
        dir = motion.dir,
        side = perp(dir),
        wheelRadius = Math.max(radius, height * 0.5) * 1.2,
        rocks = 10,
        hub = vec3(body.x, feet.y + wheelRadius, body.z);
      data.spin = (data.spin || 0) - (motion.hot ? Math.min(0.8, motion.sp * 0.1) : 0.14);
      for (let i = 0; i < rocks; i++) {
        const angle = data.spin + (i * TAU) / rocks,
          pos = hub
            .clone()
            .addScaledVector(dir, Math.cos(angle) * wheelRadius)
            .add(vec3(0, Math.sin(angle) * wheelRadius, 0))
            .addScaledVector(side, ((i % 3) - 1) * radius * 0.45);
        (pos.y < 3 && (pos.y = 3),
          kit.box(pos, [8 + 3 * (i % 2), 8 + 3 * ((i + 1) % 2), 9], ROCK[i % 3], fadeIn, {
            yaw: i * 0.9,
            pitch: angle,
          }));
      }
      for (const sideSign of [-1, 1])
        fullCircle(
          kit,
          hub.clone().addScaledVector(side, sideSign * radius * 0.85),
          roll(zAxisTo(side), data.spin),
          wheelRadius * 0.96,
          3.4,
          ROCK[3],
          fadeIn,
          false,
          10,
        );
      if (motion.hot && (user.z || 0) < 4) {
        frame % 2 === 0 &&
          (kit.puffs(feet.clone().setY(2).addScaledVector(dir, -radius), 2, 5, DUST, 24, 8),
          kit.burst(feet.clone().setY(2), 2, 2.8, DIRT, 16, {
            size: 2.8,
            up: 1,
            dir: dir.clone().negate().setY(0.8).normalize(),
            spread: 0.5,
          }));
        const trackPos = feet.clone().setY(0.8),
          yaw = yawAlong(dir);
        kit.spawn(44, (progress) =>
          kit.box(trackPos, [9, 0.8, radius * 1.3], DIRT[1], 0.7 * (1 - progress * progress), {
            yaw: yaw,
          }),
        );
      } else if (!use.hits.length) {
        const pulse = (use.age * 0.06) % 1;
        kit.ring(feet.clone().setY(0.8), radius * (2.4 - 1.2 * pulse), 2.6, ROCK[1], 0.8 * pulse, false);
      }
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        point = near(kit, user, target, dir);
      (impact(kit, point, ROCK, 1.4 * scale, dir),
        spikeBurst(kit, point, show(dir), 15 * scale, [ROCK[1], ROCK[0]], 9, 7, use.seed + hit.n),
        kit.burst(point, 10, 4, [ROCK[0], ROCK[2], ROCK[3]], 34, {
          size: 5.5 * scale,
          dir: dir,
          spread: 0.9,
          up: 0.5,
        }),
        kit.puffs(point, 5, 5, DUST, 30, 10),
        groundBurst(kit, kit.feet(target), 0.6 * scale));
    },
  },
  // Heat Crash: while live, embers (red, orange, yellow) rise round the user, 16 while it is more than 4 units up and 9 otherwise.
  // Up in the air: a glowing ball of fire under its body, six flame streaks trailing up from it while it falls, and on the ground
  // under it a dark shadow and a fire ring that widens with height. On the ground, before the first hit: a ring closes in at its
  // feet. Each hit: an impact, the ground bursting under the target, a ring of flame boxes three high (red, orange, yellow) that
  // swells and widens over 34 frames, two pillars of fire and a dark scorch mark for 80 frames. Big 2D glows are hidden.
  HEAT_CRASH = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      const motion = userMotion(use, kit);
      if (!use.live) return;
      const user = use.f,
        frame = kit.frame,
        body = kit.body(user),
        feet = kit.feet(user),
        height = kit.H(user),
        radius = user.radius || 12,
        lift = Math.max(0, user.z || 0),
        fadeIn = Math.min(1, use.age / 5),
        emberCount = lift > 4 ? 16 : 9;
      for (let i = 0; i < emberCount; i++) {
        const random = kit.rnd(use.seed, i),
          phase = (frame * (0.06 + 0.04 * random) + random) % 1,
          angle = i * 0.8 + frame * 0.1,
          distance = radius * (1.2 - 0.5 * phase);
        kit.box(
          vec3(body.x + Math.cos(angle) * distance, body.y - height * 0.35 + phase * height * 1.5, body.z + Math.sin(angle) * distance),
          5.6 * (1 - phase * 0.7),
          [FIRE[0], FIRE[1], FLAME_YELLOW][i % 3],
          fadeIn * (1 - phase * phase),
          {
            yaw: angle,
            pitch: frame * 0.2,
          },
        );
      }
      if (lift > 4) {
        if (
          (kit.ball(vec3(body.x, body.y - height * 0.3, body.z), [radius * 1.5, height * 0.5, radius * 1.5], FIRE[0], 0.6 * fadeIn, {
            yaw: frame * 0.3,
          }),
          kit.ball(vec3(body.x, body.y - height * 0.42, body.z), [radius * 1.1, height * 0.36, radius * 1.1], FIRE[1], 0.75 * fadeIn, {
            yaw: -frame * 0.3,
          }),
          motion.vy < -0.3)
        )
          for (let i = 0; i < 6; i++) {
            const angle = i * 1.047 + frame,
              base = vec3(body.x + Math.cos(angle) * radius, body.y + height * 0.4, body.z + Math.sin(angle) * radius);
            kit.bar(base, base.clone().add(vec3(0, 18 + 20 * kit.rnd(frame, i), 0)), 3, i % 2 ? FIRE[1] : FIRE[0], 0.9);
          }
        (kit.ring(vec3(user.x, 0.8, user.y), radius * 1.3, radius * 1.2, [24, 14, 10], 0.4, false),
          kit.ring(vec3(user.x, 0.9, user.y), radius * (1.5 + lift * 0.03), 3.2, FIRE[0], 0.95, false));
      } else if (!use.hits.length) {
        const pulse = (use.age * 0.06) % 1;
        kit.ring(feet.clone().setY(0.8), radius * (2.4 - 1.2 * pulse), 2.8, FIRE[1], 0.8 * pulse, false);
      }
    },
    hit(use, kit, hit) {
      const target = hit.t,
        feet = kit.feet(target),
        body = kit.body(target),
        scale = sizeOf(kit, target),
        radius = target.radius || 12;
      (impact(kit, body, FIRE, 1.6 * scale),
        groundBurst(kit, feet, 1.1 * scale),
        kit.spawn(34, (progress, age) => {
          const swell = Math.sin(Math.min(1, progress * 1.4) * Math.PI),
            count = 10;
          for (let i = 0; i < count; i++) {
            const angle = (i * TAU) / count,
              distance = radius * 1.3 + 22 * easeOut(progress) * scale;
            for (let layer = 0; layer < 3; layer++)
              kit.box(
                vec3(feet.x + Math.cos(angle) * distance, (3 + layer * 8) * swell * scale, feet.z + Math.sin(angle) * distance),
                (8.5 - layer * 2.2) * scale * swell,
                [FIRE[0], FIRE[1], FLAME_YELLOW][layer],
                1 - progress * progress,
                {
                  yaw: angle + age * 0.2,
                },
              );
          }
        }),
        kit.pillar(feet, 14 * scale, kit.H(target) * 1.8, FIRE[0], 20, false),
        kit.pillar(feet, 8 * scale, kit.H(target) * 2.1, FIRE[1], 16, false),
        kit.spawn(80, (progress) =>
          kit.ring(vec3(feet.x, 0.7, feet.z), 26 * scale, 25 * scale, [34, 20, 14], 0.5 * (1 - progress * progress), false),
        ));
    },
  },
  FIGHTING = paletteOf('fighting');
/** A rock at pos: a rough ball of main with three boxes stuck on it (dark, light, darkest), all turned by yaw. */
function drawRock(kit, pos, size, alpha = 1, yaw = 0) {
  (kit.ball(pos, size, ROCK[0], alpha, {
    yaw: yaw,
    pitch: 0.4,
  }),
    kit.box(pos.clone().add(vec3(size * 0.45, size * 0.35, 0)), size * 0.85, ROCK[2], alpha, {
      yaw: yaw + 0.5,
    }),
    kit.box(pos.clone().add(vec3(-size * 0.4, -size * 0.3, size * 0.35)), size * 0.8, ROCK[1], alpha, {
      yaw: yaw - 0.4,
    }),
    kit.box(pos.clone().add(vec3(0, size * 0.5, -size * 0.4)), size * 0.65, ROCK[3], alpha, {
      yaw: yaw + 1,
    }));
}
// Rock Smash: while live, before the first hit: a fighting-coloured pixel fist swings back and forth at one side of the user, a
// rock grows in front of it over 8 frames and a ring closes in at its feet. Each hit: when the target stands more than 60 units
// past both radii, the fist starts at the user (with a pop and a burst there, and five pebbles flying over in 4 frames), else 38
// units before the target. A rock stands in front of the target for 6 frames; the fist flies into it in 5 frames (eased when
// near), follows through 8 units and fades out by frame 28, with a faint trail (and a solid one for 12 frames when far). 5
// frames in, the rock breaks: two halves, each with a dark broken face, fly apart sideways, hop and spin for 34 frames; a
// starburst, an impact, a burst of rock, dust and a shock ring at the target's feet. Big 2D glows are hidden.
const ROCK_SMASH = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const user = use.f,
        dir = aim(kit, user, use.t),
        side = perp(dir),
        quat = facing(dir),
        radius = user.radius || 12,
        scale = Math.max(0.8, Math.min(1.4, kit.H(user) / 40)),
        swing = Math.sin(use.age * 0.5);
      (drawFist(
        kit,
        kit
          .front(user, 1.1)
          .addScaledVector(side, radius * 0.9)
          .addScaledVector(dir, swing * 5 * scale),
        3.4 * scale,
        quat,
        dir,
        FIGHTING,
        Math.min(1, use.age / 5),
      ),
        drawRock(kit, kit.front(user, 2.1).add(vec3(0, -kit.H(user) * 0.12, 0)), 11 * scale * easeOut(use.age / 8), 1, 0.4));
      const feet = kit.feet(user),
        pulse = (use.age * 0.06) % 1;
      kit.ring(feet.setY(0.8), radius * (2.2 - 1.2 * pulse), 2.6, ROCK[1], 0.8 * pulse, false);
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        side = perp(dir),
        quat = facing(dir),
        scale = sizeOf(kit, target),
        point = near(kit, user, target, dir),
        seed = use.seed + hit.n * 131,
        fistStart = point
          .clone()
          .addScaledVector(dir, -38 * scale)
          .add(vec3(0, 5, 0)),
        rockSize = Math.max(20 * scale, kit.H(target) * 0.42),
        farAway = Math.hypot(target.x - user.x, target.y - user.y) > (user.radius || 12) + (target.radius || 12) + 60;
      if ((farAway && fistStart.copy(kit.front(user, 1.3)), farAway)) {
        const launchPos = kit.front(user, 1.6);
        (kit.pop(launchPos, 9, ROCK[1], 6, false),
          kit.burst(launchPos, 6, 3, [ROCK[0], ROCK[2]], 18, {
            size: 3.4,
            dir: dir,
            spread: 0.5,
          }),
          kit.spawn(4, (progress) => {
            for (let i = 0; i < 5; i++) {
              const pos = launchPos.clone().lerp(point, clamp01(progress * 1.1 - i * 0.05));
              ((pos.y += Math.sin(progress * Math.PI) * 10 + kit.srnd(seed, i) * 6), drawRock(kit, pos, 5 - i * 0.5, 1, i + progress * 5));
            }
          }));
      }
      const rockPos = point.clone().addScaledVector(dir, -rockSize * 0.5);
      (kit.spawn(6, () => drawRock(kit, rockPos, rockSize, 1, seed % 6)),
        kit.spawn(28, (progress, age) => {
          const travel = Math.min(1, age / 5),
            fistPos = fistStart
              .clone()
              .lerp(point, farAway ? travel : easeOut(travel))
              .addScaledVector(dir, age > 5 ? 8 * ease((age - 5) / 8) : 0),
            alpha = age > 20 ? 1 - (age - 20) / 8 : 1;
          (drawFist(kit, fistPos, Math.max(5.2 * scale, kit.H(target) * 0.105), quat, dir, FIGHTING, alpha),
            kit.bar(fistStart, fistPos, 4 * scale, FIGHTING[2], 0.3 * (1 - travel), true),
            farAway && age < 12 && kit.bar(fistStart, fistPos, 5 * scale * (1 - age / 12), FIGHTING[0], 0.9 * (1 - age / 12)));
        }),
        after(kit, 5, () => {
          (kit.spawn(34, (progress, age) => {
            const spread = (6 + 34 * easeOut(progress * 1.6)) * scale,
              alpha = progress > 0.75 ? 1 - (progress - 0.75) / 0.25 : 1;
            for (const sideSign of [-1, 1]) {
              const halfPos = rockPos
                .clone()
                .addScaledVector(side, sideSign * spread)
                .add(
                  vec3(0, 12 * Math.sin(Math.min(1, progress * 1.6) * Math.PI) * scale - 16 * Math.min(1, progress * 1.6) ** 2 * scale, 0),
                )
                .addScaledVector(dir, -6 * progress);
              ((halfPos.y = Math.max(rockSize * 0.5, halfPos.y)),
                drawRock(kit, halfPos, rockSize * 0.7, alpha, sideSign * Math.min(age, 20) * 0.3),
                kit.box(
                  halfPos.clone().addScaledVector(side, -sideSign * rockSize * 0.4),
                  [rockSize * 0.9, rockSize * 1.1, rockSize * 0.3],
                  ROCK[3],
                  alpha,
                  {
                    yaw: yawAlong(dir) + sideSign * Math.min(age, 20) * 0.1,
                  },
                ));
            }
          }),
            spikeBurst(kit, point, show(dir), 17 * scale, [FIGHTING[1], FIGHTING[0]], 10, 8, seed),
            impact(kit, point, FIGHTING, 0.9 * scale, dir),
            kit.burst(point, 14, 4.4, [ROCK[0], ROCK[2], ROCK[3], ROCK[1]], 36, {
              size: 5.5 * scale,
              dir: dir,
              spread: 1,
              up: 0.6,
            }),
            kit.puffs(point, 6, 5.5, DUST, 32, 12));
          const feet = kit.feet(target);
          kit.shock(vec3(feet.x, 0.8, feet.z), 6, 44 * scale, ROCK[1], 18, 4, false);
        }));
    },
  },
  // Focus Punch's orange.
  FOCUS_ORANGE = [
    [255, 140, 50],
    [255, 206, 120],
    [255, 246, 220],
    [196, 60, 26],
  ],
  // Focus Punch: while live, before the first hit: an orange pixel fist at one side of the user grows over 40 frames and trembles
  // more as it does (data.fist keeps where it is); ten streaks close in on it from all round, a ring round it pulls in every 25
  // frames and a ring closes in at the user's feet. Each hit: the fist flies 44 units into the target in 5 frames with a faint
  // trail and fades out by frame 24; 4 frames in, a big starburst and impact, then three rings punch out of the target's back 3
  // frames apart, a beam shoots through it, and two shock rings and dust at its feet. At the end, if there was neither a hit nor a
  // miss: a puff of grey smoke where the fist was. Big 2D glows are hidden.
  FOCUS_PUNCH = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const user = use.f,
        frame = kit.frame,
        palette = FOCUS_ORANGE,
        dir = aim(kit, user, use.t),
        side = perp(dir),
        quat = facing(dir),
        radius = user.radius || 12,
        height = kit.H(user),
        charge = Math.min(1, use.age / 40),
        scale = Math.max(0.8, Math.min(1.4, height / 40)),
        cell = (2 + 2.6 * charge) * scale,
        fistPos = kit
          .front(user, 1)
          .addScaledVector(side, radius * 1.1 + cell * 2)
          .add(vec3(kit.srnd(frame, 1) * charge * 1.4, height * 0.15 + kit.srnd(frame, 2) * charge * 1.4, 0));
      ((use.data.fist = fistPos), drawFist(kit, fistPos, cell, quat, dir, palette, Math.min(1, use.age / 4)));
      for (let i = 0; i < 10; i++) {
        const remaining = 1 - ((frame * 0.06 + kit.rnd(use.seed, i)) % 1),
          angle = i * 0.63,
          elevation = kit.srnd(use.seed, i + 20) * 0.9,
          streakDir = vec3(Math.cos(angle) * Math.cos(elevation), Math.sin(elevation), Math.sin(angle) * Math.cos(elevation)),
          distance = cell * 2.4 + 30 * remaining;
        kit.bar(
          fistPos.clone().addScaledVector(streakDir, distance),
          fistPos.clone().addScaledVector(streakDir, distance + 9 * remaining + 3),
          2.4 * (0.5 + remaining),
          i % 2 ? palette[1] : palette[0],
          1 - remaining * 0.5,
        );
      }
      fullCircle(kit, fistPos, roll(show(dir), frame * 0.1), cell * (5.5 - 2.5 * ((frame * 0.04) % 1)), 2.6, palette[1], 0.9, false, 10);
      const pulse = (use.age * 0.03) % 1;
      kit.ring(kit.feet(user).setY(0.8), radius * (2.8 - 1.7 * pulse), 2.8, palette[0], 0.85 * pulse, false);
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        palette = FOCUS_ORANGE,
        dir = aim(kit, user, target),
        quat = facing(dir),
        scale = sizeOf(kit, target) * 1.15,
        point = near(kit, user, target, dir),
        seed = use.seed + hit.n * 131,
        fistStart = point
          .clone()
          .addScaledVector(dir, -44 * scale)
          .add(vec3(0, 4, 0)),
        ringQuat = zAxisTo(dir),
        backPoint = kit.body(target).addScaledVector(dir, target.radius || 12);
      (kit.spawn(24, (progress, age) => {
        const travel = Math.min(1, age / 5),
          fistPos = fistStart.clone().lerp(point, easeOut(travel)),
          alpha = age > 16 ? 1 - (age - 16) / 8 : 1;
        (drawFist(kit, fistPos, 5.6 * scale, quat, dir, palette, alpha),
          kit.bar(fistStart, fistPos, 7 * scale, palette[2], 0.3 * (1 - travel), true));
      }),
        after(kit, 4, () => {
          (spikeBurst(kit, point, show(dir), 24 * scale, palette, 12, 9, seed), impact(kit, point, palette, 1.9 * scale, dir));
          for (let i = 0; i < 3; i++)
            after(kit, i * 3, () =>
              kit.spawn(15, (progress) =>
                fullCircle(
                  kit,
                  backPoint.clone().addScaledVector(dir, 6 + (30 + i * 12) * easeOut(progress)),
                  ringQuat,
                  (10 + i * 5 + 14 * easeOut(progress)) * scale,
                  4.4 * (1 - progress) + 0.8,
                  palette[i % 2],
                  1 - progress * progress,
                  false,
                  10,
                ),
              ),
            );
          kit.spawn(9, (progress) =>
            kit.bar(
              point,
              backPoint.clone().addScaledVector(dir, 60 * easeOut(progress)),
              7 * (1 - progress) * scale,
              palette[1],
              0.9 * (1 - progress),
            ),
          );
          const feet = kit.feet(target);
          for (let i = 0; i < 2; i++)
            after(kit, i * 4, () => kit.shock(vec3(feet.x, 0.8, feet.z), 8, (50 + i * 14) * scale, palette[i], 20, 5, false));
          kit.puffs(vec3(feet.x, 3, feet.z), 6, 5.5, DUST, 32, 16);
        }));
    },
    end(use, kit) {
      !use.hits.length && !use.missed && use.data.fist && kit.puffs(use.data.fist, 5, 4, [200, 190, 180], 24, 6);
    },
  },
  // Autotomize: until 64 frames after the move ends (whole until 65% of that, then fading). Twelve steel plates (light and dark by
  // turns) cling round the user's body at seeded heights; from frame 3 they drop off one by one, 1.6 frames apart, flying out and
  // tumbling as they fall (gravity 0.4), and lie flat on the ground once down, with sparks and a small shock ring on the frame
  // each lands (while live). Until 15% into the fade: three light blue rings climb its body faster and faster, and from frame 20
  // five pale streaks rise round it. At the end: two light blue rising stat arrows on each side of it and a shock ring. There is
  // no hit hook.
  AUTOTOMIZE = {
    frame(use, kit) {
      const frame = kit.frame,
        user = use.f,
        fade = endProgress(use, kit, 64);
      if (fade >= 1) return;
      const feet = kit.feet(user),
        height = kit.H(user),
        radius = user.radius || 12,
        alpha = fade < 0.65 ? 1 : 1 - (fade - 0.65) / 0.35,
        plates = 12;
      for (let i = 0; i < plates; i++) {
        const random = kit.rnd(use.seed, i),
          randomHeight = kit.rnd(use.seed, i + 30),
          fallAge = use.age - (3 + i * 1.6),
          angle = (i * TAU) / plates + random,
          plateY = feet.y + height * (0.3 + 0.6 * randomHeight),
          color = i % 2 ? METAL[0] : METAL[3],
          plateWidth = Math.max(14, radius * 1.1),
          plateHeight = Math.max(15, height * 0.42);
        if (fallAge < 0) {
          kit.box(
            vec3(feet.x + Math.cos(angle) * radius * 1.08, plateY, feet.z + Math.sin(angle) * radius * 1.08),
            [plateWidth, plateHeight, 2],
            color,
            alpha,
            {
              yaw: -angle + Math.PI / 2,
            },
          );
          continue;
        }
        const landAge = Math.ceil(Math.sqrt((2 * (plateY - 1.2)) / 0.4)),
          fallTime = Math.min(fallAge, landAge),
          distance = radius * 1.08 + fallTime * 1.1 * (0.5 + random),
          fallY = Math.max(1.2, plateY - 0.2 * fallTime * fallTime),
          plateX = feet.x + Math.cos(angle) * distance,
          plateZ = feet.z + Math.sin(angle) * distance;
        fallAge >= landAge
          ? (kit.box(vec3(plateX, 1.5, plateZ), [plateWidth, 2.8, plateHeight], color, alpha, {
              yaw: angle * 3,
            }),
            kit.box(vec3(plateX, 3, plateZ), [plateWidth * 0.7, 0.6, plateHeight * 0.7], METAL[2], alpha, {
              yaw: angle * 3,
            }),
            Math.floor(fallAge) === landAge &&
              use.live &&
              (kit.burst(vec3(plateX, 2, plateZ), 3, 2.4, SPARKS, 12, {
                size: 1.8,
                add: true,
              }),
              kit.shock(vec3(plateX, 0.8, plateZ), 2, 12, METAL[1], 10, 2, false)))
          : kit.box(vec3(plateX, fallY, plateZ), [plateWidth, plateHeight, 2], color, alpha, {
              yaw: -angle + Math.PI / 2,
              pitch: fallAge * 0.3,
            });
      }
      if (!(fade > 0.15)) {
        for (let i = 0; i < 3; i++) {
          const ringHeight = (use.age * (1.4 + use.age * 0.03) + (i * height) / 3) % height;
          kit.ring(
            vec3(feet.x, feet.y + ringHeight, feet.z),
            radius * 1.25 + 3,
            3.2,
            [150, 220, 255],
            0.9 * (1 - ringHeight / height),
            false,
          );
        }
        if (use.age > 20)
          for (let i = 0; i < 5; i++) {
            const angle = i * 1.257 + frame * 0.4,
              base = vec3(
                feet.x + Math.cos(angle) * radius * 1.2,
                feet.y + height * kit.rnd(frame, i),
                feet.z + Math.sin(angle) * radius * 1.2,
              );
            kit.bar(base, base.clone().add(vec3(0, 12 + 10 * kit.rnd(frame, i + 5), 0)), 1.6, [200, 236, 255], 0.8 * alpha);
          }
      }
    },
    end(use, kit) {
      const user = use.f;
      (statArrows(kit, user, [120, 200, 255], 2, false, show(aim(kit, user, use.t))),
        kit.shock(kit.feet(user).setY(0.8), 6, 40, [150, 220, 255], 16, 3.5, false));
    },
  },
  // Whirlpool: until 24 frames after the move ends, at the target's feet (where it stood at the end, after that; data.c). A dark
  // blue pool (four crossed boxes, widening over 14 frames) with three spiral arms of white foam on it, three arms of water blocks
  // that spiral out from the middle and rise toward the rim, nine foam blocks bobbing round the rim and ten spray cubes rising as
  // they circle; it all spins. Each hit: a burst of water and a shock ring at the target, and a pop on every other hit. The 2D
  // glowing particles are hidden.
  WHIRLPOOL = {
    hideParticles: isGlowing,
    frame(use, kit) {
      const frame = kit.frame,
        data = use.data,
        fade = endProgress(use, kit, 24);
      if (fade >= 1) return;
      const target = use.t,
        centre = (data.c = (use.live ? kit.feet(target) : data.c) || kit.feet(target)),
        alpha = Math.min(1, use.age / 8) * (1 - fade),
        poolRadius = ((target.radius || 12) * 1.5 + 18) * easeOut(use.age / 14),
        swirl = frame * 0.22,
        height = kit.H(target) * 0.8;
      for (let i = 0; i < 4; i++)
        (kit.box(vec3(centre.x, 0.6, centre.z), [poolRadius * 1.96, 0.7, poolRadius * 0.81], [16, 48, 140], alpha, {
          yaw: (i * Math.PI) / 4,
        }),
          kit.box(vec3(centre.x, 0.9, centre.z), [poolRadius * 0.7, 0.8, poolRadius * 0.29], [6, 20, 70], alpha, {
            yaw: (i * Math.PI) / 4,
          }));
      for (let arm = 0; arm < 3; arm++)
        for (let i = 0; i < 9; i++) {
          const along = (i + 0.5) / 9,
            angle = -swirl + arm * 2.094 + 1.05 + along * 3.2,
            distance = poolRadius * (0.14 + 0.82 * along);
          kit.box(
            vec3(centre.x + Math.cos(angle) * distance, 3.2, centre.z + Math.sin(angle) * distance),
            [poolRadius * 0.4 * (0.5 + along), 2.4, 3 + 3 * along],
            FOAM,
            alpha,
            {
              yaw: -angle + Math.PI / 2 - 0.45,
            },
          );
        }
      for (let arm = 0; arm < 3; arm++)
        for (let i = 0; i < 11; i++) {
          const along = i / 10,
            angle = -swirl + arm * 2.094 + along * 3.2,
            distance = poolRadius * (0.2 + 0.84 * along);
          kit.box(
            vec3(centre.x + Math.cos(angle) * distance, 1.6 + along * along * height * 0.55, centre.z + Math.sin(angle) * distance),
            [8 + 5 * along, 3.4 + 4 * along, 5.6],
            i % 3 === 2 ? FOAM : (i + arm) % 2 ? WATER[1] : [90, 170, 255],
            alpha,
            {
              yaw: -angle + Math.PI / 2 - 0.5,
            },
          );
        }
      for (let i = 0; i < 9; i++) {
        const angle = swirl * 0.4 + i * 0.698;
        kit.box(
          vec3(
            centre.x + Math.cos(angle) * poolRadius * 1.03,
            2.4 + Math.abs(Math.sin(frame * 0.2 + i * 1.3)) * 3,
            centre.z + Math.sin(angle) * poolRadius * 1.03,
          ),
          5,
          FOAM,
          alpha,
          {
            yaw: angle,
          },
        );
      }
      for (let i = 0; i < 10; i++) {
        const random = kit.rnd(use.seed, i),
          phase = (frame * 0.035 + random) % 1,
          angle = -swirl * 1.3 + i * 0.63,
          distance = poolRadius * (0.5 + 0.5 * phase);
        kit.box(
          vec3(centre.x + Math.cos(angle) * distance, 4 + phase * height * 1.1, centre.z + Math.sin(angle) * distance),
          3.6 * (1 - phase * 0.5),
          i % 2 ? FOAM : WATER[1],
          alpha * (1 - phase),
          {
            yaw: angle,
          },
        );
      }
    },
    hit(use, kit, hit) {
      const target = hit.t,
        feet = kit.feet(target),
        body = kit.body(target),
        scale = sizeOf(kit, target);
      (kit.burst(body, 8, 3, [WATER[0], WATER[1], FOAM], 22, {
        size: 2.8 * scale,
        up: 0.9,
      }),
        kit.shock(vec3(feet.x, 1, feet.z), 6, 40 * scale, FOAM, 16, 3, false),
        hit.n % 2 === 0 && kit.pop(body, 7 * scale, WATER[0], 8, false));
    },
  };
/**
 * A leaf of boxes at pos in the plane of quat, its tip along quat's x: a main body, a light box and a hot tip toward the tip, a
 * dark box toward the stem, and a long thin hot midrib through it all.
 */
function drawLeaf(kit, pos, quat, size, alpha = 1, palette = GRASS) {
  const along = vec3(1, 0, 0).applyQuaternion(quat);
  (kit.box(pos, [size * 0.42, size * 0.44, 1.7], palette[0], alpha, {
    q: quat,
  }),
    kit.box(pos.clone().addScaledVector(along, size * 0.3), [size * 0.24, size * 0.3, 1.7], palette[1], alpha, {
      q: quat,
    }),
    kit.box(pos.clone().addScaledVector(along, size * 0.48), [size * 0.16, size * 0.14, 1.7], palette[2], alpha, {
      q: quat,
    }),
    kit.box(pos.clone().addScaledVector(along, -size * 0.3), [size * 0.22, size * 0.28, 1.7], palette[3], alpha, {
      q: quat,
    }),
    kit.box(pos, [size * 0.9, size * 0.07, 2.4], palette[2], alpha, {
      q: quat,
    }));
}
// Razor Leaf: while live, five green leaves fan out in an arc over the user's head (in the upright plane square to the target),
// each bobbing and spinning about its length. Each hit: a big leaf spins through the target along a seeded, slightly tilted line
// (from 60 units before it to 46 past) in 9 frames with a trail, fading over the last quarter; 4 frames in, a green slash across
// the target, a burst of green cubes and, on every other hit, a shock ring. The 2D glowing particles are hidden.
const RAZOR_LEAF = {
    hideParticles: isGlowing,
    frame(use, kit) {
      if (!use.live) return;
      const user = use.f,
        frame = kit.frame,
        dir = aim(kit, user, use.t),
        quat = show(dir),
        across = vec3(1, 0, 0).applyQuaternion(quat),
        crown = kit.feet(user).add(vec3(0, kit.H(user) + 10, 0)),
        fadeIn = Math.min(1, use.age / 5),
        count = 5;
      for (let i = 0; i < count; i++) {
        const angle = Math.PI * (0.15 + (0.7 * i) / (count - 1)),
          spoke = across
            .clone()
            .multiplyScalar(Math.cos(angle))
            .add(vec3(0, Math.sin(angle), 0)),
          leafPos = crown.clone().addScaledVector(spoke, 13 + 2 * Math.sin(frame * 0.4 + i));
        drawLeaf(kit, leafPos, xAxisTo(spoke).multiply(pitchQuat(frame * 0.3 + i)), 13, fadeIn);
      }
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        seed = use.seed + hit.n * 37,
        quat = show(dir),
        strikePoint = kit.body(target).add(vec3(kit.srnd(seed, 4) * 4, kit.srnd(seed, 5) * kit.H(target) * 0.2, kit.srnd(seed, 6) * 4)),
        flightDir = dir
          .clone()
          .add(vec3(0, kit.srnd(seed, 1) * 0.3, 0))
          .addScaledVector(perp(dir), kit.srnd(seed, 2) * 0.35)
          .normalize(),
        from = strikePoint.clone().addScaledVector(flightDir, -60),
        to = strikePoint.clone().addScaledVector(flightDir, 46);
      (kit.spawn(9, (progress, age) => {
        const leafPos = from.clone().lerp(to, progress);
        (drawLeaf(kit, leafPos, xAxisTo(flightDir).multiply(pitchQuat(age * 1.3)), 20 * scale, progress > 0.75 ? (1 - progress) * 4 : 1),
          kit.bar(from.clone().lerp(to, Math.max(0, progress - 0.25)), leafPos, 2.4 * scale, GRASS[1], 0.8));
      }),
        after(kit, 4, () => {
          (slashThrough(
            kit,
            strikePoint.clone().addScaledVector(dir, -(target.radius || 12) * 0.8),
            roll(quat, kit.srnd(seed, 3) * 1.4 + (hit.n % 2 ? 2.2 : 0.8)),
            kit.H(target) * 0.42,
            GRASS,
            11,
            0.24,
          ),
            kit.burst(strikePoint, 6, 2.8, [GRASS[0], GRASS[1], GRASS[3]], 20, {
              size: 2.6 * scale,
              dir: flightDir,
              spread: 0.8,
            }),
            hit.n % 2 === 0 && kit.shock(kit.feet(target).setY(0.8), 5, 30 * scale, GRASS[1], 14, 3, false));
        }));
    },
  },
  // The pale green of Frenzy Plant's thorns.
  ROOT_THORN = [200, 230, 120];
/**
 * A thorny root of 7 segments growing up from base (on the ground): it climbs to height and curls in along dir as it goes,
 * swaying sideways by width (the sway moves with phase). Bark bars that thin toward the tip, a pale thorn pointing back out at
 * every other joint and two green boxes (a leaf) on the tip. grow scales it all; seed picks the colours and turns the thorns.
 */
function drawRoot(kit, base, dir, height, width, grow, seed, alpha = 1, phase = 0) {
  let previous = vec3(base.x, 0, base.z);
  for (let i = 1; i <= 7; i++) {
    const along = i / 7,
      sway = Math.sin(along * 2.2 + phase) * 0.6,
      point = vec3(
        base.x + (dir.x * height * 0.5 * along * along - dir.z * sway * width) * grow,
        height * along * grow,
        base.z + (dir.z * height * 0.5 * along * along + dir.x * sway * width) * grow,
      ),
      segmentWidth = width * (1.05 - 0.75 * along);
    (kit.bar(previous, point, segmentWidth, BARK[(i + seed) % 3], alpha),
      i % 2 === 0 &&
        i < 7 &&
        kit.spike(point, segmentWidth * 1.5, segmentWidth * 0.55, ROOT_THORN, alpha, {
          dir: vec3(-dir.x + kit.srnd(seed, i), 0.4, -dir.z + kit.srnd(seed, i + 9)).normalize(),
        }),
      (previous = point));
  }
  (kit.box(previous, width * 0.9 * grow, GRASS[0], alpha, {
    yaw: seed,
  }),
    kit.box(previous.clone().add(vec3(0, width * 0.45 * grow, 0)), width * 0.6 * grow, GRASS[1], alpha, {
      yaw: seed + 0.6,
    }));
}
// Frenzy Plant: while live, before the first hit: a line of bark bumps (with a thorn or a green shoot on every other one) runs
// along the ground from the user toward the target, 6 units further each frame until it reaches it, the bumps rising and falling
// in a wave; a green ripple spreads at the user's feet every 20 frames. Each hit: if no roots grew in the last 50 frames (data.t0
// notes when they did), six thorny roots burst up in a ring round the target and curl in over it for 58 frames, and the ground
// bursts under it; otherwise three bark spikes rise there. Then an impact in grass colours and a burst of bark and green cubes.
// The 2D glowing particles are hidden.
const FRENZY_PLANT = {
    hideParticles: isGlowing,
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const user = use.f,
        target = use.t,
        frame = kit.frame,
        feet = kit.feet(user),
        dir = aim(kit, user, target),
        side = perp(dir),
        distance = Math.hypot(target.x - user.x, target.y - user.y),
        reach = Math.min(distance - (target.radius || 12), use.age * 6),
        lastIndex = Math.floor(reach / 15);
      for (let i = 0; i <= lastIndex; i++) {
        const along = 14 + i * 15,
          pos = feet
            .clone()
            .addScaledVector(dir, along)
            .addScaledVector(side, kit.srnd(use.seed, i) * 6),
          bump = 5 + 4 * Math.abs(Math.sin(frame * 0.35 - i * 0.8));
        (kit.box(vec3(pos.x, bump * 0.5, pos.z), [10, bump, 9], BARK[i % 3], 1, {
          yaw: i * 0.7,
        }),
          i % 2 &&
            kit.spike(vec3(pos.x, 0, pos.z), 9 + 5 * Math.sin(frame * 0.3 + i * 2), 4.4, i % 4 === 1 ? GRASS[0] : BARK[1], 1, {
              dir: vec3(side.x * 0.4 * (i % 4 === 1 ? 1 : -1), 1, side.z * 0.4 * (i % 4 === 1 ? 1 : -1)).normalize(),
            }));
      }
      const ripple = (use.age * 0.05) % 1;
      kit.ring(feet.setY(0.8), (user.radius || 12) * (1 + 1.4 * ripple), 3, GRASS[1], 0.8 * (1 - ripple), false);
    },
    hit(use, kit, hit) {
      const data = use.data,
        target = hit.t,
        feet = kit.feet(target),
        radius = target.radius || 12,
        height = kit.H(target),
        scale = sizeOf(kit, target),
        seed = use.seed + hit.n * 53,
        frame = kit.frame,
        body = kit.body(target);
      (data.t0 == null || frame - data.t0 > 50
        ? ((data.t0 = frame),
          kit.spawn(58, (progress, age) => {
            const grow = easeOut(age / 6) * (progress > 0.75 ? 1 - ease((progress - 0.75) / 0.25) : 1);
            for (let i = 0; i < 6; i++) {
              const angle = (i * TAU) / 6 + kit.rnd(seed, i) * 0.4,
                ringRadius = radius * 1.5 + 5;
              drawRoot(
                kit,
                vec3(feet.x + Math.cos(angle) * ringRadius, 0, feet.z + Math.sin(angle) * ringRadius),
                vec3(-Math.cos(angle), 0, -Math.sin(angle)),
                height * (1.5 + 0.6 * kit.rnd(seed, i + 10)),
                (8 + 3 * kit.rnd(seed, i + 20)) * scale,
                grow,
                seed + i,
                1,
                age * 0.15 + i,
              );
            }
          }),
          groundBurst(kit, feet, 0.9 * scale))
        : kit.spikes(feet, 3, radius, height * 1.1, BARK, 30, {
            lean: 0.6,
            wide: 0.3,
          }),
        impact(kit, body, [GRASS[0], GRASS[1], GRASS[2], BARK[0]], 1.3 * scale),
        kit.burst(body, 8, 3.4, [BARK[0], BARK[1], GRASS[1]], 30, {
          size: 3.2 * scale,
          up: 0.9,
        }));
    },
  },
  // Take Down: while live, charging before the first hit (userMotion hot): tan speed lines, two thick spinning rings ahead of the
  // user's body (dark, then light) and dust every other frame while it is on the ground. Not moving, before the first hit: a ring
  // closes in at its feet about every 14 frames and earth is kicked back every 5 frames. Each hit: a tan impact and starburst, and
  // dust and a shock ring at the target's feet; 3 frames later, the recoil on the user: a red starburst at its front, a burst
  // thrown back, a red shock ring, and for 30 frames a red '!' that pops up over its head and three stars circling over it. Big 2D
  // glows are hidden.
  TAKE_DOWN = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      const motion = userMotion(use, kit);
      if (!use.live) return;
      const user = use.f,
        frame = kit.frame,
        body = kit.body(user),
        feet = kit.feet(user),
        height = kit.H(user),
        radius = user.radius || 12,
        dir = motion.dir;
      if (motion.hot && !use.hits.length) {
        speedLines(kit, body, dir, radius, height, [TAN[1], TAN[2], TAN[0]], frame, 8, 2.4);
        const ringQuat = zAxisTo(dir);
        for (let i = 0; i < 2; i++)
          fullCircle(
            kit,
            body.clone().addScaledVector(dir, radius * (1 + i * 0.9)),
            roll(ringQuat, frame * 0.3),
            Math.max(radius, height * 0.5) * (1.15 - i * 0.35),
            7,
            i ? TAN[1] : TAN[3],
            1,
            false,
            8,
          );
        frame % 2 === 0 && (user.z || 0) < 4 && kit.puffs(feet.clone().setY(2), 2, 4.5, DUST, 22, 7);
      } else if (!use.hits.length) {
        const pulse = (use.age * 0.07) % 1;
        (kit.ring(feet.clone().setY(0.8), radius * (2.4 - 1.3 * pulse), 2.8, TAN[0], 0.85 * pulse, false),
          frame % 5 === 0 &&
            kit.burst(feet.clone().setY(2), 3, 2.6, DIRT, 16, {
              size: 2.6,
              up: 1,
              dir: dir.clone().negate().setY(0.7).normalize(),
              spread: 0.5,
            }));
      }
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        point = near(kit, user, target, dir),
        seed = use.seed + hit.n * 17,
        quat = show(dir),
        recoilPalette = [
          [226, 56, 44],
          [255, 150, 120],
          [255, 230, 220],
          [150, 20, 20],
        ];
      (impact(kit, point, TAN, 1.6 * scale, dir), spikeBurst(kit, point, quat, 25 * scale, [TAN[1], TAN[0]], 13, 8, seed));
      const feet = kit.feet(target);
      (kit.puffs(vec3(feet.x, 3, feet.z), 6, 5, DUST, 30, 14),
        kit.shock(vec3(feet.x, 0.8, feet.z), 8, 50 * scale, TAN[1], 18, 4.5, false),
        after(kit, 3, () => {
          // userCrown is not used (the stars below work out the same point again each frame).
          const userBody = kit.body(user),
            userCrown = kit.feet(user).add(vec3(0, kit.H(user) + 8, 0)),
            userRadius = user.radius || 12;
          (spikeBurst(
            kit,
            userBody.clone().addScaledVector(dir, userRadius * 0.6),
            quat,
            Math.max(20, kit.H(user) * 0.5),
            recoilPalette,
            14,
            7,
            seed + 3,
          ),
            kit.burst(userBody, 10, 3.2, [recoilPalette[0], recoilPalette[1]], 24, {
              size: 3.8,
              dir: dir.clone().negate(),
              spread: 0.8,
            }),
            kit.shock(kit.feet(user).setY(0.8), 5, userRadius * 2 + 16, recoilPalette[0], 16, 3.6, false),
            // The same '!' picture as EXCLAMATION, written out again.
            kit.spawn(30, (progress) =>
              kit.voxels(
                ['##', '##', '##', '##', '..', '##'],
                kit.feet(user).add(vec3(0, kit.H(user) + 22 + 5 * easeOut(progress * 3), 0)),
                3.2,
                quat,
                recoilPalette[0],
                progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1,
                false,
                1.4,
              ),
            ),
            kit.spawn(30, (progress, age) => {
              const alpha = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1,
                crown = kit.feet(user).add(vec3(0, kit.H(user) + 8, 0));
              for (let i = 0; i < 3; i++) {
                const angle = age * 0.28 + i * 2.094;
                kit.voxels(
                  'star',
                  vec3(
                    crown.x + Math.cos(angle) * (userRadius + 5),
                    crown.y + Math.sin(angle) * 2,
                    crown.z + Math.sin(angle) * (userRadius + 5),
                  ),
                  2.6,
                  quat,
                  i % 2 ? recoilPalette[1] : [255, 226, 110],
                  alpha,
                  false,
                  1.3,
                );
              }
            }));
        }));
    },
  },
  // Dragon Rage's fire: orange, yellow.
  DRAGON_FIRE = [
    [255, 120, 50],
    [255, 200, 90],
  ];
/**
 * A dragon's head of boxes at pos, facing dir: a skull box, a dark snout ahead of it, a dark lower jaw that opens and shuts with
 * frame, two yellow eyes, two horns sweeping back and up, two white fangs pointing down at the front and a ball of fire in its
 * mouth.
 */
function drawDragonHead(kit, pos, dir, size, frame, alpha = 1) {
  const side = perp(dir),
    yaw = yawAlong(dir),
    jawDrop = 0.25 + 0.2 * Math.sin(frame * 0.6);
  (kit.box(pos.clone().add(vec3(0, size * 0.25, 0)), [size * 1.9, size * 0.9, size * 1.5], DRAGON[0], alpha, {
    yaw: yaw,
  }),
    kit.box(
      pos
        .clone()
        .addScaledVector(dir, size * 0.95)
        .add(vec3(0, size * 0.1, 0)),
      [size * 1.1, size * 0.6, size * 1.1],
      DRAGON[3],
      alpha,
      {
        yaw: yaw,
      },
    ),
    kit.box(
      pos
        .clone()
        .addScaledVector(dir, size * 0.6)
        .add(vec3(0, -size * (0.45 + jawDrop), 0)),
      [size * 1.5, size * 0.36, size * 1.2],
      DRAGON[3],
      alpha,
      {
        yaw: yaw,
      },
    ));
  for (const sideSign of [-1, 1])
    (kit.box(
      pos
        .clone()
        .addScaledVector(side, sideSign * size * 0.76)
        .addScaledVector(dir, size * 0.3)
        .add(vec3(0, size * 0.4, 0)),
      size * 0.36,
      [255, 230, 90],
      alpha,
      {
        yaw: yaw,
      },
    ),
      kit.spike(
        pos
          .clone()
          .addScaledVector(side, sideSign * size * 0.5)
          .addScaledVector(dir, -size * 0.6)
          .add(vec3(0, size * 0.6, 0)),
        size * 1.6,
        size * 0.42,
        DRAGON[1],
        alpha,
        {
          dir: dir
            .clone()
            .negate()
            .add(vec3(0, 0.7, 0))
            .addScaledVector(side, sideSign * 0.3)
            .normalize(),
        },
      ),
      kit.spike(
        pos
          .clone()
          .addScaledVector(side, sideSign * size * 0.4)
          .addScaledVector(dir, size * 1.2)
          .add(vec3(0, -size * 0.15, 0)),
        size * 0.55,
        size * 0.26,
        [250, 250, 240],
        alpha,
        {
          dir: DOWN,
        },
      ));
  kit.ball(
    pos
      .clone()
      .addScaledVector(dir, size * 0.9)
      .add(vec3(0, -size * 0.25, 0)),
    size * 0.55,
    DRAGON_FIRE[0],
    alpha,
  );
}
/**
 * A dragon along the line from → to (nothing when it is under 4 units): every 5.5 units, two boxes coiled round the line on
 * opposite sides (one strand in dragon colours, the other in fire colours), twisting with frame, the coil widening over the first
 * third and the boxes growing toward the head; a spike on top every third step; and drawDragonHead at the end, facing along the
 * line laid flat.
 */
function drawDragonBody(kit, from, to, frame, alpha = 1, headSize = 7) {
  const axis = to.clone().sub(from),
    length = axis.length();
  if (length < 4) return;
  axis.multiplyScalar(1 / length);
  const side = perp(vec3(axis.x, 0, axis.z).normalize()),
    up = vec3().crossVectors(axis, side),
    flatAxis = vec3(axis.x, 0, axis.z).normalize();
  for (let distance = 4, index = 0; distance < length - headSize; distance += 5.5, index++) {
    const along = distance / length,
      twist = distance * 0.2 - frame * 0.55,
      coilRadius = 5.5 * Math.sin(Math.min(1, along * 3) * Math.PI * 0.5);
    for (const strand of [1, -1])
      kit.box(
        from
          .clone()
          .addScaledVector(axis, distance)
          .addScaledVector(side, Math.cos(twist) * coilRadius * strand)
          .addScaledVector(up, Math.sin(twist) * coilRadius * strand),
        5.4 + 1.6 * along,
        strand > 0 ? (index % 4 === 3 ? DRAGON[1] : DRAGON[0]) : index % 4 === 1 ? DRAGON_FIRE[1] : DRAGON_FIRE[0],
        alpha,
        {
          yaw: twist,
          pitch: twist,
        },
      );
    index % 3 === 0 &&
      kit.spike(
        from
          .clone()
          .addScaledVector(axis, distance)
          .add(vec3(0, 4, 0)),
        8,
        3,
        DRAGON[1],
        alpha,
      );
  }
  drawDragonHead(kit, to.clone().addScaledVector(axis, -headSize * 0.6), flatAxis, headSize, frame, alpha);
}
// Dragon Rage: the user's beam (segment: its live 2D beam, else read from the move's own 2D visuals, hence track) is drawn as a
// dragon (drawDragonBody) while there is one; data.fired notes that it came and data.seen the last frame it was seen. Before
// that, while live: a dragon head forms in front of the user over 14 frames, with five fire sparks circling in to it. Each hit:
// if no beam was seen in the last 8 frames, a dragon shoots from the user to the target (there in about 4 frames, fading over 9)
// instead; then an impact, a ring of flame columns (dragon and fire colours) that swells and sinks round the target's feet over 26
// frames, and a shock ring. The 2D glowing particles are hidden.
const DRAGON_RAGE = {
    track: true,
    hideParticles: isGlowing,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame,
        dir = aim(kit, user, use.t),
        beam = segment(use, kit);
      if (!beam) {
        if (use.live && !data.fired) {
          const headPos = kit.front(user, 1.5).add(vec3(0, 4, 0)),
            headSize = 3.5 + 4 * Math.min(1, use.age / 14);
          drawDragonHead(kit, headPos, dir, headSize, frame);
          for (let i = 0; i < 5; i++) {
            const angle = i * 1.257 + frame * 0.25,
              distance = headSize * (3 - 2 * ((frame * 0.07 + i * 0.2) % 1));
            kit.box(
              headPos.clone().add(vec3(Math.cos(angle) * distance, Math.sin(angle * 1.4) * distance * 0.5, Math.sin(angle) * distance)),
              2.2,
              i % 2 ? DRAGON[1] : DRAGON_FIRE[0],
              0.95,
              {
                yaw: angle,
              },
            );
          }
        }
        return;
      }
      ((data.fired = true), (data.seen = frame), drawDragonBody(kit, beam.p0, beam.p1, frame));
    },
    hit(use, kit, hit) {
      const data = use.data,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        body = kit.body(target),
        scale = sizeOf(kit, target),
        feet = kit.feet(target),
        seed = use.seed + hit.n * 7;
      (kit.frame - (data.seen ?? -99) < 8 ||
        ((data.fired = true),
        kit.spawn(9, (progress, age) => {
          const mouth = kit.front(user, 1.2);
          drawDragonBody(
            kit,
            mouth,
            mouth.clone().lerp(kit.body(target), Math.min(1, progress * 2.2)),
            kit.frame,
            1 - progress * progress * progress,
          );
        })),
        impact(kit, body, DRAGON, 1.4 * scale, dir),
        kit.spawn(26, (progress, age) => {
          const swell = Math.sin(Math.min(1, progress * 1.5) * Math.PI);
          for (let i = 0; i < 8; i++) {
            const angle = i * 0.785 + kit.rnd(seed, i),
              ringRadius = (target.radius || 12) * 1.1;
            for (let layer = 0; layer < 3; layer++)
              kit.box(
                vec3(feet.x + Math.cos(angle) * ringRadius, (3 + layer * 8) * swell * scale, feet.z + Math.sin(angle) * ringRadius),
                (8 - layer * 2) * scale * swell,
                layer === 2 ? DRAGON_FIRE[1] : layer ? DRAGON[1] : DRAGON[0],
                1 - progress * progress,
                {
                  yaw: angle + age * 0.2,
                },
              );
          }
        }),
        kit.shock(vec3(feet.x, 0.8, feet.z), 6, 46 * scale, DRAGON[1], 18, 4, false));
    },
  },
  // Seismic Toss's globe: sea blue, land green, cloud white, deep blue.
  GLOBE = [
    [70, 150, 245],
    [90, 206, 96],
    [240, 248, 255],
    [40, 96, 200],
  ];
/**
 * A small Earth at pos, turned by spin: a blue ball with ten green land boxes (a few white ones) on its surface, and a tilted
 * white ring round it.
 */
function drawGlobe(kit, pos, radius, spin, alpha = 1) {
  kit.ball(pos, radius, GLOBE[0], alpha, {
    yaw: spin,
  });
  for (let i = 0; i < 10; i++) {
    const longitude = spin + i * 0.63,
      latitude = Math.sin(i * 2.3) * 0.9;
    kit.box(
      pos
        .clone()
        .add(
          vec3(Math.cos(longitude) * Math.cos(latitude), Math.sin(latitude), Math.sin(longitude) * Math.cos(latitude)).multiplyScalar(
            radius * 0.9,
          ),
        ),
      radius * (0.46 + 0.16 * (i % 3)),
      i % 5 === 3 ? GLOBE[2] : GLOBE[1],
      alpha,
      {
        yaw: longitude,
        pitch: latitude,
      },
    );
  }
  fullCircle(kit, pos, yawQuat(spin * 0.3).multiply(pitchQuat(1.2)), radius * 1.5, 2.2, GLOBE[2], alpha, false, 12);
}
// Seismic Toss: while live, before the first hit: two fighting-coloured fists in front of the user move apart and together.
// Each hit: a small Earth (drawGlobe) pops up over the target's head, turns and rises 6 units, fading over the last 20% of 54
// frames; for 12 frames six streaks come down round the target to the ground; an impact, the ground bursting under it, and two
// shock rings 3 and 7 frames in. For 90 frames after the last hit, while the target is lifted more than 5 units, streaks hang on
// its body (pointing up while it falls, down while it rises; data.pz keeps its last height); when it comes down, the ground
// bursts under it. Big 2D glows are hidden.
const SEISMIC_TOSS = {
  hideParticles: isBigGlow,
  frame(use, kit) {
    const data = use.data,
      frame = kit.frame,
      target = use.t,
      user = use.f;
    if (use.hits.length && frame - (data.hitAt || 0) < 90) {
      const lift = target.z || 0,
        body = kit.body(target),
        targetRadius = target.radius || 12;
      if (lift > 5) {
        data.up = true;
        for (let i = 0; i < 5; i++) {
          const angle = i * 1.257 + frame * 0.3,
            base = vec3(body.x + Math.cos(angle) * targetRadius * 0.8, body.y, body.z + Math.sin(angle) * targetRadius * 0.8);
          kit.bar(base, base.clone().add(vec3(0, (data.pz > lift ? 1 : -1) * (14 + 14 * kit.rnd(frame, i)), 0)), 2.2, FIGHTING[i % 2], 0.9);
        }
      } else data.up && ((data.up = false), groundBurst(kit, kit.feet(target), 1.1));
      data.pz = lift;
    }
    if (!use.live || use.hits.length) return;
    const dir = aim(kit, user, target),
      side = perp(dir),
      quat = facing(dir),
      radius = user.radius || 12,
      scale = Math.max(0.8, Math.min(1.4, kit.H(user) / 40)),
      grip = 0.5 + 0.5 * Math.sin(use.age * 0.5);
    for (const sideSign of [-1, 1])
      drawFist(
        kit,
        kit
          .front(user, 1.2)
          .addScaledVector(side, sideSign * radius * (0.5 + 0.5 * grip))
          .addScaledVector(dir, 4),
        2 * scale,
        quat,
        dir,
        FIGHTING,
        Math.min(1, use.age / 5),
      );
  },
  hit(use, kit, hit) {
    const user = use.f,
      target = hit.t,
      dir = aim(kit, user, target),
      scale = sizeOf(kit, target),
      feet = kit.feet(target),
      height = kit.H(target),
      // Not used.
      seed = use.seed + hit.n * 19;
    use.data.hitAt = kit.frame;
    const globePos = feet.clone().add(vec3(0, height + 38 * scale, 0));
    (kit.spawn(54, (progress, age) => {
      const alpha = progress > 0.8 ? 1 - (progress - 0.8) / 0.2 : 1,
        grow = easeOut(progress * 7);
      drawGlobe(kit, globePos.clone().add(vec3(0, 6 * progress, 0)), 22 * scale * grow, age * 0.2, alpha);
    }),
      kit.spawn(12, (progress, age) => {
        for (let i = 0; i < 6; i++) {
          const angle = i * 1.047 + age,
            x = feet.x + Math.cos(angle) * (target.radius || 12) * 1.2,
            z = feet.z + Math.sin(angle) * (target.radius || 12) * 1.2,
            bottom = height * 1.6 * (1 - easeOut(progress));
          kit.bar(vec3(x, bottom + 30, z), vec3(x, bottom, z), 4.4, FIGHTING[i % 2], 1 - progress * progress);
        }
      }),
      impact(kit, kit.body(target), FIGHTING, 1.5 * scale, dir),
      groundBurst(kit, feet, 1.2 * scale));
    for (let i = 0; i < 2; i++)
      after(kit, 3 + i * 4, () => kit.shock(vec3(feet.x, 0.8, feet.z), 10, (60 + i * 16) * scale, FIGHTING[i], 22, 5, false));
  },
};
/**
 * A water jet from → to that arcs up in the middle (7% of its length, at most 14 units) and ripples with frame: bars of main and
 * light water that widen toward the end, light and foam balls running along it 6 units a frame, four drops falling from it (at
 * spots seeded by their index alone, so the same in every use) and a ball at the start.
 */
function drawWaterJet(kit, from, to, frame, alpha = 1, width = 3.2) {
  const length = from.distanceTo(to),
    segments = Math.max(4, Math.ceil(length / 10)),
    arcHeight = Math.min(14, length * 0.07);
  let previous = from;
  for (let i = 1; i <= segments; i++) {
    const along = i / segments,
      point = from.clone().lerp(to, along);
    ((point.y += Math.sin(along * Math.PI) * arcHeight + Math.sin(frame * 0.9 - i * 1.1) * 1.2 * Math.sin(along * Math.PI)),
      kit.bar(previous, point, width * (0.8 + 0.5 * along), i % 2 ? WATER[0] : WATER[1], alpha),
      (previous = point));
  }
  for (let i = 0; i < segments; i++) {
    const travel = (i * 10 + frame * 6) % length,
      along = travel / length,
      point = from.clone().lerp(to, along);
    ((point.y += Math.sin(along * Math.PI) * arcHeight),
      kit.ball(point, width * (0.85 + 0.5 * along), i % 3 ? WATER[1] : FOAM, alpha, {
        yaw: frame * 0.3 + i,
      }));
  }
  for (let i = 0; i < 4; i++) {
    const along = kit.rnd(i, 3) * 0.8 + 0.1,
      phase = (frame * 0.06 + i * 0.27) % 1,
      point = from.clone().lerp(to, along);
    ((point.y += Math.sin(along * Math.PI) * arcHeight - phase * 16), kit.box(point, 2.2 * (1 - phase), WATER[1], alpha * (1 - phase)));
  }
  kit.ball(from, width * 1.3, WATER[0], alpha);
}
// Water Gun: the user's beam (segment, as for Dragon Rage; hence track) is drawn as an arcing water jet while there is one, with
// spray thrown back off its end every 3 frames; data.fired and data.seen as for Dragon Rage. Before that, while live: a ball of
// water grows in front of the user's head over 14 frames, dripping. Each hit: if no beam was seen in the last 8 frames, a jet from
// the user's head to the target that fades over 10 frames instead; then a burst of water thrown back toward the user and a pop;
// every third hit also a puddle that spreads at the target's feet and fades over 60 frames, and a shock ring. The 2D glowing
// particles are hidden.
const WATER_GUN = {
    track: true,
    hideParticles: isGlowing,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame,
        beam = segment(use, kit);
      if (!beam) {
        if (use.live && !data.fired) {
          const dir = aim(kit, user, use.t),
            mouth = kit.head(user).addScaledVector(dir, (user.radius || 12) * 0.8),
            charge = Math.min(1, use.age / 14);
          (kit.ball(mouth, 3 + 4 * charge + Math.sin(frame * 0.8) * 0.6, WATER[0], 1, {
            yaw: frame * 0.2,
          }),
            kit.ball(mouth.clone().add(vec3(0, 1.5, 0)), 2 + 2.4 * charge, WATER[1], 1));
          const phase = (frame * 0.05) % 1;
          kit.box(mouth.clone().add(vec3(0, -4 - phase * 14, 0)), 2.2 * (1 - phase), WATER[1], 1 - phase);
        }
        return;
      }
      ((data.fired = true),
        (data.seen = frame),
        drawWaterJet(kit, beam.p0, beam.p1, frame),
        frame % 3 === 0 &&
          kit.burst(beam.p1, 3, 2, [WATER[1], FOAM], 14, {
            size: 2,
            dir: beam.p0.clone().sub(beam.p1).normalize(),
            spread: 1.1,
          }));
    },
    hit(use, kit, hit) {
      const data = use.data,
        user = use.f,
        target = hit.t,
        body = kit.body(target),
        frame = kit.frame,
        feet = kit.feet(target),
        scale = sizeOf(kit, target),
        backDir = aim(kit, user, target).negate();
      (frame - (data.seen ?? -99) < 8 ||
        ((data.fired = true),
        kit.spawn(10, (progress) => drawWaterJet(kit, kit.head(user), kit.body(target), kit.frame, 1 - progress * progress))),
        kit.burst(body, 7, 2.8, [WATER[0], WATER[1], FOAM], 20, {
          size: 2.6 * scale,
          dir: backDir,
          spread: 1,
        }),
        kit.pop(body, 6 * scale, WATER[1], 8, false),
        hit.n % 3 === 0 &&
          (kit.spawn(60, (progress) => {
            const puddleRadius = (8 + 16 * easeOut(progress * 3)) * scale;
            kit.ring(vec3(feet.x, 0.7, feet.z), puddleRadius, puddleRadius * 0.95, WATER[0], 0.5 * (1 - progress * progress), false);
          }),
          kit.shock(vec3(feet.x, 0.9, feet.z), 5, 30 * scale, WATER[1], 14, 3, false)));
    },
  },
  // Fury Attack's ivory horn.
  IVORY = [
    [240, 226, 190],
    [255, 244, 220],
    [255, 255, 255],
    [176, 150, 100],
  ];
/** A horn jabbing along dir, its point at tip: a main spike length long, a short hot spike on its front part and a dark box at its root. */
function drawJabHorn(kit, tip, dir, length, width, palette, alpha = 1) {
  (kit.spike(tip.clone().addScaledVector(dir, -length), length, width, palette[0], alpha, {
    dir: dir,
  }),
    kit.spike(tip.clone().addScaledVector(dir, -length * 0.4), length * 0.4, width * 0.62, palette[2], alpha, {
      dir: dir,
    }),
    kit.box(tip.clone().addScaledVector(dir, -length), width * 1.3, palette[3], alpha, {
      q: zAxisTo(dir),
    }));
}
// Fury Attack: while live, an ivory horn juts from the user's front toward the target, tilted a little up, jabbing in and out.
// Each hit: a big horn stabs into the target along one of five set angles (picked by the hit number, the same every five hits) in
// 3 frames with a trail, draws half way back from frame 6 and fades over frames 9–13; 3 frames in, a pop, a tan starburst, a burst
// thrown back and, on every other hit, a shock ring. A tally of one mark per hit so far (the newest yellow and growing) shows over
// the target's head for 20 frames. Big 2D glows are hidden.
const FURY_ATTACK = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      if (!use.live) return;
      const user = use.f,
        dir = aim(kit, user, use.t),
        scale = Math.max(0.8, Math.min(1.4, kit.H(user) / 40)),
        jabDir = dir
          .clone()
          .add(vec3(0, 0.15, 0))
          .normalize(),
        tip = kit.front(user, 1.2).addScaledVector(jabDir, 14 * scale + 9 * Math.abs(Math.sin(use.age * 0.9)) * scale);
      drawJabHorn(kit, tip, jabDir, 17 * scale, 5.4 * scale, IVORY, Math.min(1, use.age / 4));
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        side = perp(dir),
        scale = sizeOf(kit, target),
        seed = use.seed + hit.n * 37,
        jabIndex = hit.n % 5,
        turn = [0, 0.6, -0.6, 0.3, -0.3][jabIndex],
        rise = [0, 0.3, -0.25, -0.35, 0.35][jabIndex],
        jabDir = dir
          .clone()
          .multiplyScalar(Math.cos(turn))
          .addScaledVector(side, Math.sin(turn))
          .add(vec3(0, rise, 0))
          .normalize(),
        strikePoint = kit
          .body(target)
          .add(vec3(kit.srnd(seed, 4) * 4, kit.srnd(seed, 5) * 6, kit.srnd(seed, 6) * 4))
          .addScaledVector(jabDir, -(target.radius || 12) * 0.5),
        from = strikePoint.clone().addScaledVector(jabDir, -56),
        quat = show(dir);
      (kit.spawn(13, (progress, age) => {
        const thrust = Math.min(1, age / 3),
          pullBack = age > 6 ? ease((age - 6) / 7) : 0,
          tip = from.clone().lerp(strikePoint, thrust - pullBack * 0.5);
        (drawJabHorn(kit, tip, jabDir, 32 * scale, 7.5 * scale, IVORY, age > 9 ? 1 - (age - 9) / 4 : 1),
          thrust < 1 && kit.bar(from.clone().lerp(strikePoint, Math.max(0, thrust - 0.4)), tip, 3 * scale, IVORY[1], 0.8));
      }),
        after(kit, 3, () => {
          (kit.pop(strikePoint, 6 * scale, TAN[0], 7, false),
            spikeBurst(kit, strikePoint, quat, 10 * scale, [TAN[1], TAN[0]], 7, 6, seed),
            kit.burst(strikePoint, 5, 2.6, [TAN[0], TAN[1], TAN[3]], 18, {
              size: 2.4 * scale,
              dir: jabDir.clone().negate(),
              spread: 1,
            }),
            hit.n % 2 === 0 && kit.shock(kit.feet(target).setY(0.8), 5, 28 * scale, TAN[1], 14, 2.8, false));
        }));
      const tallyPos = kit.feet(target).add(vec3(0, kit.H(target) + 13, 0)),
        across = vec3(1, 0, 0).applyQuaternion(quat),
        tally = hit.n + 1;
      kit.spawn(20, (progress) => {
        const alpha = progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1;
        for (let i = 0; i < tally; i++)
          kit.box(
            tallyPos.clone().addScaledVector(across, (i - (tally - 1) / 2) * 6.5),
            [3.6, i === tally - 1 ? 9 * easeOut(progress * 4) : 9, 2.4],
            i === tally - 1 ? [255, 226, 110] : TAN[0],
            alpha,
            {
              q: roll(quat, -0.2),
            },
          );
      });
    },
  },
  // Follow Me's red, its spotlight colour and a big pixel arrow pointing down.
  FOLLOW_ME_RED = [
    [255, 92, 80],
    [255, 196, 100],
    [255, 244, 220],
    [180, 30, 40],
  ],
  SPOTLIGHT = [255, 240, 170],
  ARROW_DOWN = ['.###.', '.###.', '.###.', '#####', '.###.', '..#..'],
  // Follow Me: until 30 frames after the move ends. A big red pixel arrow bobs over the user's head, pointing down at it. A
  // spotlight falls on it: four faint additive beams slant down from high up onto a faint glowing disc with a light rim at its
  // feet. Three red rings close in on it, brighter as they close, and a pixel '!' on each side of it lights up by turns every 8
  // frames. There is no hit hook.
  FOLLOW_ME = {
    frame(use, kit) {
      const frame = kit.frame,
        user = use.f,
        fade = endProgress(use, kit, 30);
      if (fade >= 1) return;
      const feet = kit.feet(user),
        height = kit.H(user),
        radius = user.radius || 12,
        alpha = Math.min(1, use.age / 5) * (1 - fade),
        dir = aim(kit, user, use.t),
        quat = show(dir),
        across = vec3(1, 0, 0).applyQuaternion(quat),
        bob = Math.abs(Math.sin(frame * 0.2)) * 9,
        arrowPos = vec3(feet.x, feet.y + height + 26 + bob, feet.z);
      (kit.voxels(ARROW_DOWN, arrowPos, 3.6, quat, FOLLOW_ME_RED[0], alpha, false, 1.6),
        kit.voxels(ARROW_DOWN, arrowPos, 2.3, quat, FOLLOW_ME_RED[1], alpha, false, 2.8),
        kit.ring(vec3(feet.x, 0.8, feet.z), radius * 2, radius * 1.9, SPOTLIGHT, 0.3 * alpha, true),
        kit.ring(vec3(feet.x, 0.9, feet.z), radius * 2, 3, FOLLOW_ME_RED[1], 0.9 * alpha, false));
      for (let i = 0; i < 4; i++) {
        const angle = i * 1.571 + 0.4;
        kit.bar(
          vec3(feet.x + Math.cos(angle) * radius * 0.4 - 30, height + 130, feet.z + Math.sin(angle) * radius * 0.4 - 20),
          vec3(feet.x + Math.cos(angle) * radius * 2, 1, feet.z + Math.sin(angle) * radius * 2),
          2.6,
          SPOTLIGHT,
          0.22 * alpha,
          true,
        );
      }
      for (let i = 0; i < 3; i++) {
        const phase = (use.age * 0.03 + i / 3) % 1;
        kit.ring(vec3(feet.x, 1, feet.z), radius * (6 - 4.2 * phase), 3, FOLLOW_ME_RED[0], alpha * phase * 0.9, false);
      }
      for (const sideSign of [-1, 1]) {
        const markPos = vec3(feet.x, feet.y + height * 0.9, feet.z).addScaledVector(across, sideSign * (radius + 12)),
          lit = Math.floor(frame / 8) % 2 === (sideSign > 0 ? 0 : 1);
        kit.voxels(
          EXCLAMATION,
          markPos,
          lit ? 2.6 : 2,
          roll(quat, -sideSign * 0.3),
          lit ? FOLLOW_ME_RED[1] : FOLLOW_ME_RED[3],
          alpha,
          false,
          1.4,
        );
      }
    },
  };
/**
 * A splash at feet (only x and z count) for a fighter of radius: a burst of water cubes, a shock ring, and seven water spikes in
 * a ring 1.3 × radius out that rise and sink over 12 frames.
 */
function splashRing(kit, feet, radius, seed) {
  (kit.burst(vec3(feet.x, 2, feet.z), 9, 3.2, [WATER[0], WATER[1], FOAM], 24, {
    size: 3,
    up: 1.3,
    grav: 0.22,
  }),
    kit.shock(vec3(feet.x, 0.8, feet.z), radius * 0.6, radius * 2.8, WATER[1], 16, 3, false),
    kit.spawn(12, (progress) => {
      const swell = Math.sin(progress * Math.PI);
      for (let i = 0; i < 7; i++) {
        const angle = (i * TAU) / 7 + kit.rnd(seed, i);
        kit.spike(
          vec3(feet.x + Math.cos(angle) * radius * 1.3, 0, feet.z + Math.sin(angle) * radius * 1.3),
          10 * swell,
          3.8,
          i % 2 ? WATER[0] : WATER[1],
          1,
          {
            dir: vec3(Math.cos(angle) * 0.5, 1, Math.sin(angle) * 0.5).normalize(),
          },
        );
      }
    }));
}
// Splash: until 20 frames after the move ends. A puddle (a faint water disc with a rim) lies at the user's feet. While live: a
// splashRing each time it lands from more than 3 units up (data.air), else one every 17 frames while it stays down (data.last).
// Three white dots, like an ellipsis, appear one by one over its head from frame 8, 7 frames apart. At the end: a pixel sweat drop
// slides down beside its head over 30 frames. There is no hit hook.
const SPLASH = {
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame,
        fade = endProgress(use, kit, 20);
      if (fade >= 1) return;
      const feet = kit.feet(user),
        radius = user.radius || 12,
        height = kit.H(user),
        lift = user.z || 0,
        alpha = Math.min(1, use.age / 5) * (1 - fade),
        ground = vec3(feet.x, 0.7, feet.z),
        quat = show(aim(kit, user, use.t)),
        across = vec3(1, 0, 0).applyQuaternion(quat);
      (kit.ring(ground, radius * 1.6, radius * 1.5, WATER[1], 0.5 * alpha, false),
        kit.ring(vec3(feet.x, 0.9, feet.z), radius * 1.6, 2.6, WATER[0], 0.85 * alpha, false),
        use.live &&
          (lift > 3
            ? (data.air = true)
            : data.air
              ? ((data.air = false), (data.last = frame), splashRing(kit, feet, radius, use.seed + frame))
              : frame - (data.last ?? -99) > 16 && ((data.last = frame), splashRing(kit, feet, radius, use.seed + frame))));
      const dotsPos = vec3(feet.x, height + 14, feet.z);
      for (let i = 0; i < 3; i++)
        use.age > 8 + i * 7 &&
          kit.box(dotsPos.clone().addScaledVector(across, (i - 1) * 8), 4, [240, 240, 240], alpha, {
            q: quat,
          });
    },
    end(use, kit) {
      const user = use.f,
        quat = show(aim(kit, user, use.t)),
        dropPos = kit
          .head(user)
          .add(vec3(0, 8, 0))
          .addScaledVector(vec3(1, 0, 0).applyQuaternion(quat), user.radius || 12);
      kit.spawn(30, (progress) =>
        kit.voxels(
          'drop',
          dropPos.clone().add(vec3(0, -10 * progress, 0)),
          2.2,
          quat,
          progress < 0.5 ? WATER[1] : FOAM,
          1 - progress * progress,
          false,
          1.4,
        ),
      );
    },
  },
  // Lick's tongue (pink, light, dark) and the yellows of the paralysis bolts.
  TONGUE = [
    [244, 110, 150],
    [255, 170, 190],
    [200, 60, 110],
  ],
  PARALYSIS_YELLOW = [
    [255, 214, 30],
    [255, 244, 140],
  ];
/**
 * A tongue from → to in 6 segments, width wide: it sags in the middle (12% of its length, at most 10 units) and wiggles with
 * frame. Each segment is a flat pink band over a wider dark underside, with a thin dark groove along the top; a light ball tips it.
 */
function drawTongue(kit, from, to, width, frame, alpha) {
  const length = from.distanceTo(to);
  let previous = from;
  for (let i = 1; i <= 6; i++) {
    const along = i / 6,
      point = from.clone().lerp(to, along);
    point.y += -Math.sin(along * Math.PI) * Math.min(10, length * 0.12) + Math.sin(frame * 0.6 + i);
    const segmentWidth = width * (0.75 + 0.5 * along);
    (kit.bar(previous, point, segmentWidth * 1.6, TONGUE[0], alpha, false, segmentWidth * 0.7),
      kit.bar(
        previous.clone().add(vec3(0, -segmentWidth * 0.3, 0)),
        point.clone().add(vec3(0, -segmentWidth * 0.3, 0)),
        segmentWidth * 1.9,
        TONGUE[2],
        alpha,
        false,
        segmentWidth * 0.3,
      ),
      kit.bar(
        previous.clone().add(vec3(0, segmentWidth * 0.36, 0)),
        point.clone().add(vec3(0, segmentWidth * 0.36, 0)),
        segmentWidth * 0.4,
        TONGUE[2],
        alpha,
        false,
        segmentWidth * 0.2,
      ),
      (previous = point));
  }
  kit.ball(to, [width * 1.4, width * 0.9, width * 1.4], TONGUE[1], alpha);
}
// Lick: start notes the target's status (data.s0). While live, before the first hit: a long pink tongue hangs from the front of
// the user's head toward the target, sagging and wagging, with drool dripping from it. Each hit: the tongue licks up the target
// from its feet to over its head in 12 frames, leaving a wet pink streak with three drips running down it, and fades out by frame
// 30; a burst of wet cubes and a shock ring; from frame 8, three ghost-coloured bolts flicker down the target's front for 22
// frames. Once the target is seen newly paralysed after a hit (status 'par', and not at start; data.par notes the frame), yellow
// bolts crackle out of its body every other frame for 30 frames. All 2D particles are hidden.
const LICK = {
    hideParticles: () => true,
    start(use) {
      use.data.s0 = use.t.status;
    },
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        target = use.t,
        frame = kit.frame;
      if (
        (use.hits.length &&
          data.par == null &&
          target.status === 'par' &&
          data.s0 !== 'par' &&
          ((data.par = frame),
          kit.spawn(30, (progress, age) => {
            if (age % 2) return;
            const body = kit.body(target),
              boltReach = (target.radius || 12) * 1.6;
            for (let i = 0; i < 3; i++) {
              const angle = kit.rnd(frame + age, i) * TAU;
              kit.bolt(
                body,
                body
                  .clone()
                  .add(vec3(Math.cos(angle) * boltReach, kit.srnd(frame + age, i + 4) * boltReach * 0.7, Math.sin(angle) * boltReach)),
                1.8,
                PARALYSIS_YELLOW[i % 2],
                1 - progress,
                frame + age * 3 + i,
                5,
                4,
                false,
              );
            }
          })),
        !use.live || use.hits.length)
      )
        return;
      const dir = aim(kit, user, target),
        radius = user.radius || 12,
        height = kit.H(user),
        mouth = kit
          .head(user)
          .addScaledVector(dir, radius * 0.5)
          .add(vec3(0, -height * 0.1, 0)),
        reach = radius * 0.8 + 12 * Math.min(1, use.age / 8);
      drawTongue(
        kit,
        mouth,
        mouth
          .clone()
          .addScaledVector(dir, reach * 1.3)
          .add(vec3(0, -5 + Math.sin(frame * 0.5) * 4, 0)),
        Math.max(7.5, height * 0.16),
        frame,
        Math.min(1, use.age / 3),
      );
      const phase = (frame * 0.05) % 1;
      kit.box(
        mouth
          .clone()
          .addScaledVector(dir, reach)
          .add(vec3(0, -8 - phase * 14, 0)),
        2.4 * (1 - phase),
        [200, 236, 255],
        1 - phase,
      );
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        side = perp(dir),
        scale = sizeOf(kit, target),
        point = near(kit, user, target, dir),
        height = kit.H(target),
        feet = kit.feet(target),
        seed = use.seed + hit.n * 11,
        lickPos = point.clone().addScaledVector(dir, -3);
      (kit.spawn(30, (progress, age) => {
        const mouth = kit.head(user).addScaledVector(dir, (user.radius || 12) * 0.5),
          sweep = easeOut(Math.min(1, age / 12)),
          tip = vec3(lickPos.x, feet.y + 3 + height * 1.1 * sweep, lickPos.z),
          alpha = age > 22 ? 1 - (age - 22) / 8 : 1,
          width = Math.max(10 * scale, height * 0.2);
        (drawTongue(kit, mouth, tip, width, age, alpha),
          kit.bar(vec3(lickPos.x, feet.y + 2, lickPos.z), tip, width * 1.5, TONGUE[1], alpha, false, width * 0.4));
        for (let i = 0; i < 3; i++) {
          const phase = (age * 0.06 + i / 3) % 1;
          kit.box(
            vec3(lickPos.x + (i - 1) * width * 0.5, tip.y - phase * height * 0.8, lickPos.z),
            2.6 * scale * (1 - phase * 0.5),
            [200, 236, 255],
            alpha * (1 - phase),
          );
        }
      }),
        kit.burst(point, 8, 2.6, [[200, 236, 255], [255, 255, 255], TONGUE[1]], 24, {
          size: 2.4 * scale,
          up: 0.7,
        }),
        after(kit, 8, () =>
          kit.spawn(22, (progress, age) => {
            const body = kit.body(target);
            for (let i = -1; i <= 1; i++) {
              const column = body
                .clone()
                .addScaledVector(side, i * (target.radius || 12) * 0.8)
                .addScaledVector(dir, -(target.radius || 12));
              kit.bolt(
                vec3(column.x, feet.y + height * 1.1, column.z),
                vec3(column.x, feet.y + height * 0.2, column.z),
                2,
                GHOST[i ? 1 : 0],
                1 - progress,
                seed + i + Math.floor(age / 3) * 5,
                3.4,
                5,
                false,
              );
            }
          }),
        ),
        kit.shock(vec3(feet.x, 0.8, feet.z), 5, 34 * scale, GHOST[1], 16, 3, false));
    },
  },
  // Perish Song's purples (dark, mid, pale, near black) and the skulls' bone white.
  PERISH_PURPLE = [
    [70, 50, 96],
    [150, 110, 190],
    [226, 204, 240],
    [26, 16, 40],
  ],
  BONE = [240, 236, 226],
  // Perish Song, until 60 frames after the end: four wide sound rings keep spreading out from the user's feet to about 280 units,
  // and eight music notes spiral up and out around it. From age 16 a skull grows over every fighter on the field that has not
  // fainted and is not hidden, with a ring at its feet and four motes rising round it. No hit effect.
  PERISH_SONG = {
    hideParticles: isGlowing,
    frame(use, kit) {
      const frame = kit.frame,
        user = use.f,
        fade = endProgress(use, kit, 60);
      if (fade >= 1) return;
      const feet = kit.feet(user),
        height = kit.H(user),
        radius = user.radius || 12,
        alpha = Math.min(1, use.age / 8) * (1 - fade),
        dir = aim(kit, user, use.t),
        quat = show(dir);
      for (let i = 0; i < 4; i++) {
        const phase = (use.age * 0.012 + i / 4) % 1;
        kit.ring(
          vec3(feet.x, 0.8 + i * 0.1, feet.z),
          radius + phase * 280,
          6 * (1 - phase * 0.5),
          i % 2 ? PERISH_PURPLE[1] : PERISH_PURPLE[0],
          alpha * (1 - phase) * 0.9,
          false,
        );
      }
      for (let i = 0; i < 8; i++) {
        const phase = (frame * 0.012 + i / 8) % 1,
          angle = i * 0.785 + phase * 4,
          distance = radius * 1.2 + phase * 80,
          pos = vec3(
            feet.x + Math.cos(angle) * distance,
            height * 0.5 + phase * 44 + Math.sin(frame * 0.1 + i) * 3,
            feet.z + Math.sin(angle) * distance,
          ),
          noteQuat = roll(quat, Math.sin(frame * 0.1 + i) * 0.3),
          noteAlpha = alpha * Math.min(1, phase * 8) * (1 - phase * phase);
        (kit.voxels('note', pos, 2.4 + 1.6 * phase, noteQuat, i % 2 ? PERISH_PURPLE[3] : PERISH_PURPLE[0], noteAlpha, false, 1.4),
          kit.voxels('note', pos, 1.5 + 1 * phase, noteQuat, PERISH_PURPLE[1], noteAlpha, false, 2.4));
      }
      if (use.age > 16)
        for (const fighter of kit.b.fighters || []) {
          if (!fighter || fighter.fainted || fighter.hidden) continue;
          const grow = easeOut((use.age - 16) / 10),
            skullPos = kit.feet(fighter).add(vec3(0, kit.H(fighter) + 16 + Math.sin(frame * 0.1) * 2, 0));
          (kit.voxels('skull', skullPos, 4 * grow, quat, PERISH_PURPLE[3], alpha, false, 0.8),
            kit.voxels('skull', skullPos, 3.1 * grow, quat, BONE, alpha, false, 1.6),
            kit.ring(vec3(fighter.x, 0.9, fighter.y), (fighter.radius || 12) * 1.6, 3, PERISH_PURPLE[0], alpha, false));
          for (let i = 0; i < 4; i++) {
            const phase = (frame * 0.03 + i / 4) % 1,
              angle = i * 1.571 + frame * 0.05;
            kit.box(
              vec3(
                fighter.x + Math.cos(angle) * (fighter.radius || 12) * 1.3,
                phase * kit.H(fighter),
                fighter.y + Math.sin(angle) * (fighter.radius || 12) * 1.3,
              ),
              3.4 * (1 - phase),
              i % 2 ? PERISH_PURPLE[0] : PERISH_PURPLE[3],
              alpha * (1 - phase),
              {
                yaw: angle,
              },
            );
          }
        }
    },
  },
  // A speech bubble with its tail at the bottom left.
  SPEECH_BUBBLE = ['.#######.', '#########', '#########', '#########', '.#######.', '..##.....', '.#.......'],
  // Sleep Talk, until 20 frames after the end: a white speech bubble pops up over the user's head, its picture changing every 9
  // frames (Z, bolt, Z, fist, Z, star), while two blue Z's drift up off its head. No hit effect, and 2D particles stay.
  SLEEP_TALK = {
    frame(use, kit) {
      const frame = kit.frame,
        user = use.f,
        fade = endProgress(use, kit, 20);
      if (fade >= 1) return;
      const alpha = Math.min(1, use.age / 4) * (1 - fade),
        dir = aim(kit, user, use.t),
        quat = show(dir),
        across = vec3(1, 0, 0).applyQuaternion(quat),
        upAxis = vec3(0, 1, 0).applyQuaternion(quat),
        cell = 5.2 * easeOut(use.age / 8),
        bubblePos = kit
          .feet(user)
          .add(vec3(0, kit.H(user) + cell * 4 + 4 + Math.sin(frame * 0.1) * 1.5, 0))
          .addScaledVector(across, cell * 3),
        normal = vec3(0, 0, 1).applyQuaternion(quat);
      (kit.voxels(
        SPEECH_BUBBLE,
        bubblePos.clone().addScaledVector(normal, -cell * 0.7),
        cell * 1.12,
        quat,
        [70, 84, 150],
        alpha,
        false,
        0.4,
      ),
        kit.voxels(SPEECH_BUBBLE, bubblePos, cell, quat, [250, 250, 250], alpha, false, 1));
      const icon = ['zzz', 'bolt', 'zzz', 'fist', 'zzz', 'star'][Math.floor(use.age / 9) % 6],
        iconColor = icon === 'zzz' ? [90, 110, 220] : [226, 90, 60];
      kit.voxels(
        icon === 'zzz' ? LETTER_Z : icon,
        bubblePos
          .clone()
          .addScaledVector(upAxis, cell * 1)
          .addScaledVector(normal, cell * 0.6),
        cell * 0.7,
        quat,
        iconColor,
        alpha,
        false,
        1.6,
      );
      for (let i = 0; i < 2; i++) {
        const phase = (frame * 0.015 + i / 2) % 1,
          pos = kit
            .head(user)
            .add(vec3(0, 4 + phase * 20, 0))
            .addScaledVector(across, -(6 + phase * 14));
        kit.voxels(LETTER_Z, pos, 2.2 + 2.6 * phase, roll(quat, 0.2), [90, 110, 220], alpha * (1 - phase), false, 1.3);
      }
    },
  },
  // Metal Sound: start notes the target's stat stages (data.st0). Within 200 frames of the start, the first frame the target's
  // stages differ (data.took): two blue arrows sink through it, a flat jagged ring flickers round its body every other frame for
  // 20 frames, and metal cubes burst out. Until 14 frames after the end: five jagged metal sound rings, each with a thin inner
  // ring, keep travelling and widening from in front of the user to the target's body (from and to are kept in data once the
  // move is no longer live); the front of the sound reaches 8 units further each frame. While live, two metal plates shake up
  // and down at the user's front, giving off sparks every other frame. No hit effect.
  METAL_SOUND = {
    hideParticles: isGlowing,
    start(use) {
      use.data.st0 = stagesKey(use.t);
    },
    frame(use, kit) {
      const frame = kit.frame,
        data = use.data,
        user = use.f,
        target = use.t,
        fade = endProgress(use, kit, 14),
        dir = aim(kit, user, target),
        quat = show(dir);
      if (data.took == null && frame - use.start < 200 && stagesKey(target) !== data.st0) {
        ((data.took = frame), statArrows(kit, target, [120, 160, 255], 2, true, quat));
        const targetBody = kit.body(target);
        (kit.spawn(20, (progress, age) => {
          age % 2 ||
            jaggedRing(
              kit,
              kit.body(target),
              LAY_FLAT,
              (target.radius || 12) * (1.3 + 0.5 * progress),
              2.6,
              METAL[age % 4 ? 0 : 2],
              1 - progress,
              frame + age,
              10,
            );
        }),
          kit.burst(targetBody, 8, 3, [METAL[0], METAL[1], METAL[3]], 22, {
            size: 2.6,
          }));
      }
      if (fade >= 1) return;
      const alpha = Math.min(1, use.age / 5) * (1 - fade),
        from = use.live ? (data.from = kit.front(user, 1.2)) : data.from,
        to = use.live ? (data.to = kit.body(target)) : data.to;
      if (!from || !to) return;
      const axis = to.clone().sub(from),
        length = axis.length() + 12;
      axis.normalize();
      const side = perp(dir),
        radius = user.radius || 12,
        height = kit.H(user),
        shake = Math.sin(frame * 2.1) * 2.4;
      if (use.live) {
        for (const sideSign of [-1, 1])
          kit.box(
            from
              .clone()
              .addScaledVector(side, sideSign * 2.2)
              .add(vec3(0, sideSign * shake, 0)),
            [2.4, height * 0.55, radius * 1.1],
            sideSign > 0 ? METAL[0] : METAL[3],
            alpha,
            {
              yaw: yawAlong(dir) + Math.PI / 2 + sideSign * 0.12,
            },
          );
        frame % 2 === 0 &&
          kit.burst(from, 2, 2.8, SPARKS, 10, {
            size: 1.8,
            add: true,
          });
      }
      for (let i = 0; i < 5; i++) {
        const phase = (i / 5 + use.age * 0.04) % 1;
        if (phase * length > use.age * 8) continue;
        const pos = from.clone().addScaledVector(axis, phase * length),
          ringRadius = 6 + phase * length * 0.16,
          ringAlpha = alpha * Math.min(1, 6 * phase) * (1 - phase * phase),
          ringSeed = use.seed + i * 7 + Math.floor(frame / 2);
        (jaggedRing(
          kit,
          pos,
          roll(quat, i * 0.5),
          ringRadius,
          3.4 * (1 - phase * 0.4),
          i % 2 ? METAL[0] : METAL[3],
          ringAlpha,
          ringSeed,
          12,
        ),
          jaggedRing(kit, pos, roll(quat, i * 0.5), ringRadius * 0.72, 1.6, METAL[2], ringAlpha, ringSeed + 3, 12, true));
      }
    },
  },
  // Flip Turn: while the user moves (userMotion), two water arcs spin round its body in the plane of its motion, leaving a
  // trail of shrinking water balls and spray every other frame; while it stands before the first hit, rings ripple out from
  // its feet. Each hit: three water arcs sweep a full loop round a point on the near side of the target in about 9 frames and
  // fade by frame 15, with a water splash at its feet and a water impact. Nothing is drawn after the move stops being live.
  FLIP_TURN = {
    hideParticles: isGlowing,
    frame(use, kit) {
      const motion = userMotion(use, kit);
      if (!use.live) return;
      const user = use.f,
        frame = kit.frame,
        body = kit.body(user),
        feet = kit.feet(user),
        height = kit.H(user),
        radius = user.radius || 12,
        dir = motion.dir,
        flipRadius = Math.max(radius, height * 0.5) * 1.3;
      if (motion.hot) {
        const flipQuat = roll(zAxisTo(perp(dir)), -frame * 0.55);
        (kit.arc(body, flipQuat, flipRadius, 0, 4.6, 5, WATER[0], 1, false, 11),
          kit.arc(body, flipQuat, flipRadius * 1.14, 0, 4.6, 1.8, FOAM, 1, false, 11));
        const trailPos = body.clone();
        (kit.spawn(16, (progress) =>
          kit.ball(trailPos, radius * 0.8 * (1 - progress), progress < 0.3 ? WATER[1] : WATER[0], 0.9 * (1 - progress)),
        ),
          frame % 2 === 0 &&
            kit.burst(body, 2, 1.8, [WATER[1], FOAM], 14, {
              size: 2.2,
            }));
      } else if (!use.hits.length) {
        const pulse = (use.age * 0.06) % 1;
        (kit.ring(feet.clone().setY(0.8), radius * (1 + 1.4 * pulse), 3, WATER[1], 0.8 * (1 - pulse), false),
          kit.ring(feet.clone().setY(0.7), radius * 1.3, radius * 1.2, WATER[0], 0.4, false));
      }
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        point = near(kit, user, target, dir),
        seed = use.seed + hit.n * 23,
        quat = zAxisTo(perp(dir));
      (kit.spawn(15, (progress) => {
        const sweep = TAU * easeOut(progress * 1.7),
          alpha = 1 - progress * progress,
          centre = point.clone().add(vec3(0, 4 * scale, 0));
        (kit.arc(centre, quat, 15 * scale, -1.57, -1.57 + sweep, 5.5 * scale, WATER[0], alpha, false, 14, false),
          kit.arc(centre, quat, 18 * scale, -1.57, -1.57 + sweep, 2.2 * scale, FOAM, alpha, false, 14, false),
          kit.arc(centre, quat, 11.5 * scale, -1.57, -1.57 + sweep, 3 * scale, WATER[3], alpha, false, 12, false));
      }),
        waterSplash(kit, kit.feet(target), point, 0.8 * scale, seed),
        impact(kit, point, WATER, 1.1 * scale, dir));
    },
  },
  // Force Palm's blues (mid, light, near white, dark) and its pixel palm: three fingers on top, the thumb out to one side.
  PALM_BLUE = [
    [60, 150, 255],
    [140, 210, 255],
    [236, 250, 255],
    [20, 70, 190],
  ],
  PALM = ['..#.#.#.', '..#.#.#.', '..#.#.#.', '#.#####.', '########', '.#######', '..#####.', '...###..'],
  // Force Palm: start notes the target's status (data.s0); the paralysis bolts after a hit are the same code as Lick's. While
  // live, before the first hit: a blue pixel palm faces the target in front of the user, with a pale wrist block under it and a
  // spinning, pulsing ring round it. Each hit: a large palm thrusts in at the near side of the target over 3 frames, holds, and
  // fades from frame 20 to 28, its ring opening wider as it lands; three rings punch out of the target's
  // back at frames 2, 5 and 8 and fly on; at frame 2 a light beam runs from the palm through the target and 50 units past its
  // back for 9 frames, with a burst of blue cubes out of the back and a blue impact.
  FORCE_PALM = {
    hideParticles: isBigGlow,
    start(use) {
      use.data.s0 = use.t.status;
    },
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        target = use.t,
        frame = kit.frame;
      if (
        (use.hits.length &&
          data.par == null &&
          target.status === 'par' &&
          data.s0 !== 'par' &&
          ((data.par = frame),
          kit.spawn(30, (progress, age) => {
            if (age % 2) return;
            const body = kit.body(target),
              boltReach = (target.radius || 12) * 1.6;
            for (let i = 0; i < 3; i++) {
              const angle = kit.rnd(frame + age, i) * TAU;
              kit.bolt(
                body,
                body
                  .clone()
                  .add(vec3(Math.cos(angle) * boltReach, kit.srnd(frame + age, i + 4) * boltReach * 0.7, Math.sin(angle) * boltReach)),
                1.8,
                PARALYSIS_YELLOW[i % 2],
                1 - progress,
                frame + age * 3 + i,
                5,
                4,
                false,
              );
            }
          })),
        !use.live || use.hits.length)
      )
        return;
      const dir = aim(kit, user, target),
        quat = show(dir),
        scale = Math.max(0.8, Math.min(1.4, kit.H(user) / 40)),
        palmPos = kit.front(user, 1.4).add(vec3(0, 3, 0)),
        pulse = 0.5 + 0.5 * Math.sin(use.age * 0.4);
      (kit.voxels(PALM, palmPos, 3.2 * scale, quat, PALM_BLUE[3], Math.min(1, use.age / 4), false, 0.8),
        kit.voxels(
          PALM,
          palmPos.clone().addScaledVector(dir, 1.6 * scale),
          2.8 * scale,
          quat,
          PALM_BLUE[1],
          Math.min(1, use.age / 4),
          false,
          1.2,
        ),
        kit.box(
          palmPos
            .clone()
            .add(vec3(0, -5 * scale, 0))
            .addScaledVector(dir, 3.4 * scale),
          [8 * scale, 8 * scale, 2 * scale],
          PALM_BLUE[2],
          1,
          {
            q: quat,
          },
        ),
        fullCircle(kit, palmPos, roll(quat, frame * 0.1), (17 + 3 * pulse) * scale, 2.4, PALM_BLUE[0], 0.9, false, 10));
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        quat = show(dir),
        scale = sizeOf(kit, target),
        point = near(kit, user, target, dir),
        ringQuat = zAxisTo(dir),
        radius = target.radius || 12,
        backPoint = kit.body(target).addScaledVector(dir, radius * 0.9);
      kit.spawn(28, (progress, age) => {
        const thrust = easeOut(Math.min(1, age / 3)),
          cell = Math.max(5.6 * scale, kit.H(target) * 0.12),
          palmPos = point
            .clone()
            .addScaledVector(dir, -16 * scale * (1 - thrust) - 4)
            .add(vec3(0, cell, 0)),
          alpha = age > 20 ? 1 - (age - 20) / 8 : 1;
        (kit.voxels(PALM, palmPos, cell * 1.14, quat, PALM_BLUE[3], alpha, false, 0.7),
          kit.voxels(PALM, palmPos.clone().addScaledVector(dir, -cell * 0.6), cell, quat, PALM_BLUE[1], alpha, false, 1),
          kit.box(
            palmPos
              .clone()
              .add(vec3(0, -cell * 1.6, 0))
              .addScaledVector(dir, -cell * 1.3),
            [cell * 3, cell * 3, cell * 0.8],
            PALM_BLUE[2],
            alpha,
            {
              q: quat,
            },
          ),
          fullCircle(
            kit,
            palmPos,
            roll(quat, age * 0.2),
            cell * (4.4 + 2.2 * thrust),
            3,
            PALM_BLUE[0],
            alpha * (1 - thrust * 0.6),
            false,
            10,
          ));
      });
      for (let i = 0; i < 3; i++)
        after(kit, 2 + i * 3, () =>
          kit.spawn(15, (progress) =>
            fullCircle(
              kit,
              backPoint.clone().addScaledVector(dir, 6 + (30 + i * 10) * easeOut(progress)),
              ringQuat,
              (8 + i * 4 + 12 * easeOut(progress)) * scale,
              4.2 * (1 - progress) + 0.8,
              i % 2 ? PALM_BLUE[1] : PALM_BLUE[0],
              1 - progress * progress,
              false,
              10,
            ),
          ),
        );
      after(kit, 2, () => {
        (kit.spawn(9, (progress) =>
          kit.bar(
            point,
            backPoint.clone().addScaledVector(dir, 50 * easeOut(progress)),
            6 * (1 - progress) * scale,
            PALM_BLUE[1],
            0.9 * (1 - progress),
          ),
        ),
          kit.burst(backPoint, 10, 4, [PALM_BLUE[0], PALM_BLUE[1], PALM_BLUE[3]], 22, {
            size: 3 * scale,
            dir: dir,
            spread: 0.5,
          }),
          impact(kit, point, PALM_BLUE, 1 * scale, dir));
      });
    },
  },
  // Crush Claw's tans (claw, light, near white, dark brown).
  CLAW = [
    [236, 200, 124],
    [255, 236, 190],
    [255, 250, 232],
    [150, 104, 50],
  ],
  // Crush Claw: start notes the target's stat stages (data.st0). After a hit, within 240 frames of the start, the first frame
  // the stages differ (data.took): a blue arrow sinks through the target and a small pixel shield over its head breaks into two
  // halves that drift apart and fade out over 34 frames. While live, before the first hit: three tan claws stick out of the
  // user's front, pointing forward and down and bobbing, each on a dark base block. Each hit: a giant paw of three brown claws
  // with pale tips comes down over the target in 4 frames, holds, and fades from frame 22 to 30; at frame 4 a tan impact on its
  // body, a burst of dirt at its feet and three side-by-side gashes across its near side.
  CRUSH_CLAW = {
    hideParticles: isBigGlow,
    start(use) {
      use.data.st0 = stagesKey(use.t);
    },
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        target = use.t,
        frame = kit.frame,
        dir = aim(kit, user, target);
      if (use.hits.length && data.took == null && frame - use.start < 240 && stagesKey(target) !== data.st0) {
        data.took = frame;
        const quat = show(dir),
          shieldPos = kit.feet(target).add(vec3(0, kit.H(target) + 16, 0)),
          across = vec3(1, 0, 0).applyQuaternion(quat);
        (statArrows(kit, target, [120, 160, 255], 1, true, quat),
          kit.spawn(34, (progress) => {
            const alpha = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1,
              split = 7 * easeOut(Math.max(0, progress * 2.5 - 0.5));
            for (const half of [-1, 1])
              kit.voxels(
                half < 0 ? ['###', '###', '###', '.##', '..#'] : ['##', '##', '##', '#.', '..'],
                shieldPos
                  .clone()
                  .addScaledVector(across, half * (3.4 + split))
                  .add(vec3(0, -split * 0.5 * (half > 0 ? 1 : 0), 0)),
                2.6,
                roll(quat, half * split * 0.03),
                half < 0 ? METAL[0] : METAL[1],
                alpha,
                false,
                1.4,
              );
          }));
      }
      if (!use.live || use.hits.length) return;
      const side = perp(dir),
        radius = user.radius || 12,
        height = kit.H(user),
        scale = Math.max(0.8, Math.min(1.4, height / 40)),
        clawBase = kit.front(user, 1.2).add(vec3(0, height * 0.3 + 2 * Math.sin(use.age * 0.5), 0)),
        clawDir = vec3(dir.x, -0.5, dir.z).normalize(),
        fadeIn = Math.min(1, use.age / 4);
      for (let i = -1; i <= 1; i++)
        kit.spike(
          clawBase.clone().addScaledVector(side, i * radius * 0.5),
          Math.max(17, height * 0.45) - Math.abs(i) * 3,
          6.4 * scale,
          i ? CLAW[0] : CLAW[1],
          fadeIn,
          {
            dir: clawDir,
          },
        );
      for (let i = -1; i <= 1; i++) kit.box(clawBase.clone().addScaledVector(side, i * radius * 0.5), 6.6 * scale, CLAW[3], fadeIn);
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        side = perp(dir),
        scale = sizeOf(kit, target),
        body = kit.body(target),
        feet = kit.feet(target),
        height = kit.H(target),
        radius = target.radius || 12,
        yaw = yawAlong(dir),
        clawDir = vec3(dir.x * 0.35, -1, dir.z * 0.35).normalize();
      (kit.spawn(30, (progress, age) => {
        const descend = easeOut(Math.min(1, age / 4)),
          alpha = age > 22 ? 1 - (age - 22) / 8 : 1,
          clawLength = Math.max(30 * scale, height * 0.7),
          clawY = feet.y + height * 2.7 - height * 0.9 * descend,
          pawCentre = body.clone().addScaledVector(dir, -radius * 0.3);
        for (let i = -1; i <= 1; i++) {
          const clawPos = vec3(pawCentre.x + side.x * i * radius * 0.62, clawY, pawCentre.z + side.z * i * radius * 0.62);
          (kit.spike(clawPos, clawLength, clawLength * 0.34, i ? [96, 62, 34] : [120, 80, 44], alpha, {
            dir: clawDir,
          }),
            kit.spike(
              clawPos.clone().addScaledVector(clawDir, clawLength * 0.34),
              clawLength * 0.7,
              clawLength * 0.24,
              [255, 244, 214],
              alpha,
              {
                dir: clawDir,
              },
            ),
            kit.spike(
              clawPos.clone().addScaledVector(clawDir, clawLength * 0.34),
              clawLength * 0.52,
              clawLength * 0.3,
              [226, 170, 90],
              alpha,
              {
                dir: clawDir,
                yaw: 0.785,
              },
            ),
            kit.box(clawPos, clawLength * 0.34, [70, 44, 24], alpha, {
              yaw: yaw,
            }));
        }
        kit.box(
          vec3(pawCentre.x - dir.x * 3, clawY + clawLength * 0.2, pawCentre.z - dir.z * 3),
          [clawLength * 0.4, clawLength * 0.26, radius * 1.7],
          CLAW[3],
          alpha,
          {
            yaw: yaw,
          },
        );
      }),
        after(kit, 4, () => {
          (impact(kit, body, CLAW, 1.4 * scale, dir), groundBurst(kit, feet, 0.7 * scale));
          const quat = show(dir),
            across = vec3(1, 0, 0).applyQuaternion(quat),
            gashCentre = body.clone().addScaledVector(dir, -radius * 0.95);
          for (let i = -1; i <= 1; i++)
            slashThrough(
              kit,
              gashCentre.clone().addScaledVector(across, i * radius * 0.6),
              quat,
              height * 0.55,
              [[110, 60, 30], CLAW[1], CLAW[2], RED],
              28,
              0.26,
              0.9,
            );
        }));
    },
  },
  // Cut's blade steel (light, white, dark edge).
  BLADE = [
    [226, 232, 244],
    [255, 255, 255],
    [150, 162, 186],
  ],
  // Cut: while live, before the first hit, a sword is held at the user's side in front of it, pointing forward, up and out: a
  // dark edge, a light blade and a white highlight, a bark-coloured hilt, and a glint at the tip 2 frames in every 8. While the
  // user moves (userMotion), white and tan speed lines stream behind it. Each hit: a diagonal cut sweeps across the near side of
  // the target in 3 frames (odd hits mirror it), a blade spike leading it for 6 frames; from frame 4 the cut opens, its dark
  // and light lips parting up to 7 units with white edges inside, and fades from frame 16 to 26. Green and bark-coloured cubes
  // burst out, with a tan pop and a tan shock ring at the target's feet.
  CUT = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      const motion = userMotion(use, kit);
      if (!use.live) return;
      const user = use.f,
        frame = kit.frame,
        body = kit.body(user),
        height = kit.H(user),
        radius = user.radius || 12,
        dir = motion.hot ? motion.dir : aim(kit, user, use.t),
        side = perp(dir),
        fadeIn = Math.min(1, use.age / 4);
      if (!use.hits.length) {
        const hilt = kit
            .front(user, 1)
            .addScaledVector(side, radius * 0.8)
            .add(vec3(0, -height * 0.1, 0)),
          bladeDir = dir
            .clone()
            .multiplyScalar(0.7)
            .add(vec3(0, 0.55, 0))
            .addScaledVector(side, 0.35)
            .normalize(),
          bladeTip = hilt.clone().addScaledVector(bladeDir, Math.max(32, height * 0.9));
        (kit.bar(hilt, bladeTip, 6, BLADE[2], fadeIn, false, 2),
          kit.bar(hilt, bladeTip, 3.6, BLADE[0], fadeIn, false, 2.6),
          kit.bar(hilt.clone().add(vec3(0, 1, 0)), bladeTip.clone().add(vec3(0, 1, 0)), 1.4, BLADE[1], fadeIn, false, 2),
          kit.box(hilt, [6, 2.4, 2.4], BARK[0], fadeIn, {
            yaw: yawAlong(side),
          }),
          frame % 8 < 2 && kit.glow(bladeTip, 6, BLADE[1], 0.6));
      }
      motion.hot && speedLines(kit, body, dir, radius, height, [BLADE[1], TAN[1]], frame, 6, 1.7);
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        centre = kit.body(target).addScaledVector(dir, -(target.radius || 12) * 0.5),
        quat = show(dir),
        across = vec3(1, 0, 0).applyQuaternion(quat),
        upAxis = vec3(0, 1, 0).applyQuaternion(quat),
        swing = hit.n % 2 ? -1 : 1,
        cutDir = across
          .clone()
          .multiplyScalar(0.8 * swing)
          .addScaledVector(upAxis, -0.6)
          .normalize(),
        openDir = across
          .clone()
          .multiplyScalar(0.6 * swing)
          .addScaledVector(upAxis, 0.8)
          .normalize(),
        halfLength = Math.max((target.radius || 12) * 2, kit.H(target)) * 0.8,
        lipColors = [
          [70, 84, 120],
          [150, 166, 200],
        ];
      (kit.spawn(26, (progress, age) => {
        const sweep = easeOut(Math.min(1, age / 3)),
          alpha = age > 16 ? 1 - (age - 16) / 10 : 1,
          from = centre.clone().addScaledVector(cutDir, -halfLength),
          to = from.clone().addScaledVector(cutDir, 2 * halfLength * sweep),
          gap = age > 4 ? Math.min(7, (age - 4) * 0.5) * scale : 0;
        for (const sideSign of [-1, 1])
          (kit.bar(
            from.clone().addScaledVector(openDir, sideSign * (gap + 2.2 * scale)),
            to.clone().addScaledVector(openDir, sideSign * (gap + 2.2 * scale)),
            2.2 * scale,
            sideSign > 0 ? lipColors[1] : lipColors[0],
            alpha,
            false,
            4 * scale,
          ),
            kit.bar(
              from.clone().addScaledVector(openDir, sideSign * gap),
              to.clone().addScaledVector(openDir, sideSign * gap),
              2.6 * scale,
              BLADE[1],
              alpha,
              false,
              1.2 * scale,
            ));
        age < 6 &&
          kit.spike(to, 12 * scale, 6 * scale, BLADE[0], 1, {
            dir: cutDir,
          });
      }),
        kit.burst(centre, 10, 3.2, [GRASS[0], GRASS[1], BARK[1], GRASS[3]], 26, {
          size: 2.8 * scale,
          up: 0.7,
        }),
        kit.pop(centre, 5 * scale, TAN[1], 6, false),
        kit.shock(kit.feet(target).setY(0.8), 5, 30 * scale, TAN[1], 14, 3, false));
    },
  },
  // Move name → definition. table.js merges this into MOVES3D, but famA–famG replace all 35 entries (see the header).
  CUSTOM = {
    'Raging Bull': RAGING_BULL,
    'Fury Cutter': FURY_CUTTER,
    'Self-Destruct': SELF_DESTRUCT,
    Reflect: REFLECT,
    'Water Spout': WATER_SPOUT,
    'Slack Off': SLACK_OFF,
    Amnesia: AMNESIA,
    'Gear Grind': GEAR_GRIND,
    'Shift Gear': SHIFT_GEAR,
    'Confuse Ray': CONFUSE_RAY,
    'Spiky Shield': SPIKY_SHIELD,
    Hail: HAIL,
    Rollout: ROLLOUT,
    'Heat Crash': HEAT_CRASH,
    'Rock Smash': ROCK_SMASH,
    'Focus Punch': FOCUS_PUNCH,
    Autotomize: AUTOTOMIZE,
    Whirlpool: WHIRLPOOL,
    'Razor Leaf': RAZOR_LEAF,
    'Frenzy Plant': FRENZY_PLANT,
    'Take Down': TAKE_DOWN,
    'Dragon Rage': DRAGON_RAGE,
    'Seismic Toss': SEISMIC_TOSS,
    'Water Gun': WATER_GUN,
    'Fury Attack': FURY_ATTACK,
    'Follow Me': FOLLOW_ME,
    Splash: SPLASH,
    Lick: LICK,
    'Perish Song': PERISH_SONG,
    'Sleep Talk': SLEEP_TALK,
    'Metal Sound': METAL_SOUND,
    'Flip Turn': FLIP_TURN,
    'Force Palm': FORCE_PALM,
    'Crush Claw': CRUSH_CLAW,
    Cut: CUT,
  };
export { CUSTOM };
