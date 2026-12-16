// Custom 3D moves, set G: 36 moves drawn mostly from the kit's boxes, balls, spikes, bars, rings and pixel (voxel) shapes. The
// moves: Fly, Ice Shard, Grassy Glide, Sandstorm, Dragon Breath, Tailwind, Accelerock, Facade, Substitute, Quiver Dance, Psyshock,
// Poltergeist, Explosion, Agility, Magnitude, Floral Healing, Slash, Wave Crash, Pursuit, Pay Day, Tackle, Vine Whip, Fire Spin,
// Bite, Feint, Horn Attack, Metronome, Mud Shot, Sunny Day, Headbutt, Counter, Blast Burn, Hydro Cannon, Sonic Boom, Rock Climb
// and Karate Chop.
// Who uses it: moves/table.js merges CUSTOM into MOVES3D, but famA–famG, merged after it, define all 36 of these moves again and
// replace them (v2 and v2b share none of them); MOVES3D_V2 leaves this file out. So none of these defs is looked up by
// moves/index.js.
// Local helpers: directions and rotations (aim, perp, facing, show, roll, yawQuat, zAxisTo, basisQuat, sideAndUp, yawOf), timing
// (after, endProgress), sizes and points (sizeOf, near), hideParticles filters (isBigGlow, isGlowing), readers of the user's
// motion (userMotion) and of stat stages (stageSum), and shared drawings (fullCircle, groundDisc, impact, spikeBurst, sweepSlash,
// drawFist, groundBurst, speedLines, dropAfterimage, chargeRing, statArrows, starBurst, flutterBurst). The rest serve one or two
// moves each: fanPoint, drawShard and throwShards (Ice Shard and Psyshock), detonateShards, drawGrassTuft, drawDragonHead,
// drawBreath, drawChevron, drawDoll, objectPlace, drawObject, explode, startQuake, drawFlower, splashColumns (Wave Crash and
// Hydro Cannon), drawShadowPool, drawCoin, drawVine, drawJaws, drawHorn, metronomeBurst, drawMudStream, drawFlameStream,
// drawCannonJet, drawSonicWave and drawChopHand. segment and focus come from arch.js.
// aim, perp, facing, show, roll and after are copies of the arch.js helpers of those names (aim takes the two fighters instead of
// use). drawFist is the same as in custom/a.js, spikeBurst and groundBurst (with DIRT) as in custom/e.js (a.js's spikeBurst
// writes a full turn as 6.283, not TAU), and sideAndUp and groundDisc as in custom/f.js; userMotion is custom/b.js's with the
// raw steps vx and vz added. X_AXIS and stabSpike (the same as custom/d.js's) are not used.
// Each move is a set of hooks (see moves/index.js: use is the move in progress, with user f, target t, data, seed, age, live,
// hits). A palette is [main, light, hot (near white), dark], like the kit's TYPE palettes.

import * as THREE from '/vendor/three/three.bundle.js';
import { V as vec3, pal as paletteOf, ease, easeOut } from '/view3d/moves/kit.js';
import { segment, focus } from '/view3d/moves/arch.js';
// The world axes (X_AXIS is not used), a full turn (radians) and white.
const X_AXIS = new THREE.Vector3(1, 0, 0),
  Y_AXIS = new THREE.Vector3(0, 1, 0),
  Z_AXIS = new THREE.Vector3(0, 0, 1),
  TAU = Math.PI * 2,
  WHITE = [255, 255, 255],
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
  // A rotation that turns +z onto the unit vector dir: a shape in its x-y plane then faces along dir.
  zAxisTo = (dir) => new THREE.Quaternion().setFromUnitVectors(Z_AXIS, dir),
  // The rotation whose local x, y and z axes are xAxis, yAxis and zAxis.
  basisQuat = (xAxis, yAxis, zAxis) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis)),
  // Two axes square to the unit vector dir: [side (dir × up, or +x when dir is vertical), up (dir × side)].
  sideAndUp = (dir) => {
    const side = vec3().crossVectors(dir, Y_AXIS);
    return (side.lengthSq() < 0.01 && side.set(1, 0, 0), side.normalize(), [side, vec3().crossVectors(dir, side)]);
  },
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
  // 0 while the move is live, then the frames since it ended over frames (not clamped: 1 or more means the fade is over).
  endProgress = (use, kit, frames = 14) => (use.live ? 0 : (kit.frame - use.ended) / frames),
  // A whole ring of boxes (kit.arc from 0 to TAU, not tapered) in the x-y plane of quat.
  fullCircle = (kit, centre, quat, radius, thickness, color, alpha = 1, additive = false, segments = 8) =>
    kit.arc(centre, quat, radius, 0, TAU, thickness, color, alpha, additive, segments, false),
  // The yaw (radians about world up, as kit.box takes it) that turns a box's +x along the ground direction dir.
  yawOf = (dir) => Math.atan2(-dir.z, dir.x),
  // hideParticles tests. isBigGlow: the move's own 2D glow particles and particles with a big glow (glow factor × their larger
  // size over 14). isGlowing: glow particles and every glowing particle not marked add: false.
  isBigGlow = (visual) => visual.shape === 'glow' || !!(visual.glow && Math.max(visual.size || 0, visual.size1 || 0) * visual.glow > 14),
  isGlowing = (visual) => visual.shape === 'glow' || (!!visual.glow && visual.add !== false);
/**
 * The hit burst most moves here use, sized by scale: two solid pops (main, then a smaller light one), a faint flash, a burst of
 * cubes (opts.cols, else main, light and dark; thrown toward dir when given, with opts.up) and a solid shock ring on the ground
 * below unless opts.ring is false. Unlike the impact of custom/a.js and c.js, the second pop is light and solid (not hot and
 * additive), the flash is 0.35 (not 0.45) and the ring is solid.
 */
function impact(kit, pos, palette, scale = 1, dir = null, opts = {}) {
  if (
    (kit.pop(pos, 6.5 * scale, palette[0], 10, false),
    kit.pop(pos, 4 * scale, palette[1], 7, false),
    kit.flash(pos, 15 * scale, palette[0], 9, 0.35),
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
 * A starburst lasting life frames at pos, in the plane of quat: count solid spikes (main and light by turns, at seeded angles and
 * lengths) shoot out from the centre, with a solid light ring that widens and thins; all of it fades out.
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
/**
 * A slash swept over life frames: two arcs around centre in the plane of quat, a thick solid one of color (thicknessShare of
 * radius wide) and a thin additive one of glowColor just outside it. The head runs from -1.3 to 1.3 rad and the tail follows; it
 * fades as it goes.
 */
function sweepSlash(kit, centre, quat, radius, color, glowColor, life = 10, thicknessShare = 0.46) {
  kit.spawn(life, (progress) => {
    const head = -1.3 + 2.6 * easeOut(progress * 1.7),
      tail = -1.3 + 2.6 * easeOut(Math.max(0, progress * 1.7 - 0.6)),
      alpha = 1 - progress * progress * progress;
    head - tail < 0.05 ||
      (kit.arc(centre, quat, radius, tail, head, radius * thicknessShare, color, alpha, false, 10),
      kit.arc(centre, quat, radius * 1.16, tail, head, radius * 0.16, glowColor, alpha, true, 10));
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
 * Not used. A spike that stabs along dir into point over thrustFrames frames, then is drawn slowly back (0.5 units a frame) for
 * holdFrames frames, fading over the last 5: a main spike of length and width, a wider dark one turned 45°, an additive hot one
 * inside it, and while it thrusts a fading light streak behind it. At full thrust its tip is 0.1 × length past point.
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
// Brown earth: groundBurst's default colours.
const DIRT = [
  [132, 106, 78],
  [96, 76, 56],
  [170, 146, 112],
];
/**
 * The ground bursting under pos, sized by scale: a ring of spikes in colors (kit.spikes) that stands for 44 frames, two shock rings
 * in colors[2] 4 frames apart, dust and a burst of colors.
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
 * How the user moved since the last call (kept in data.px, py, pz): { sp: ground speed (board units a frame), vx and vz: the ground
 * step (board x and y), vy: change in height, hot: moving more than 1.5 a frame, dir: the last ground direction it moved in at that
 * speed (data.dir), else aim to the target }.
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
      vx: dx,
      vy: rise,
      vz: dy,
      hot: speed > 1.5,
      dir: data.dir || aim(kit, user, use.t),
    }
  );
}
/**
 * One frame of speed lines behind a moving body at pos: count solid bars (seeded by seed, so pass the frame for a flicker), 16–40
 * long, starting radius behind pos (dir is the way it moves) and up to 1.2 × radius to the side and 0.4 × height up or down,
 * running back against dir. colors are used by turns.
 */
function speedLines(kit, pos, dir, radius, height, colors, seed, count = 5, width = 1.5) {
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
    kit.bar(start, start.clone().addScaledVector(dir, -length), width, colors[i % colors.length], 0.85);
  }
}
/**
 * Every third frame, leaves a box the size of the user's body 1.4 radii behind it (against use.data.dir, the direction userMotion
 * last saw it move, else its facing), turned along that direction; it shrinks to half and fades over life frames.
 */
function dropAfterimage(kit, use, color, alpha = 0.4, life = 9) {
  if (kit.frame % 3) return;
  const user = use.f,
    dir = use.data.dir || kit.fwd(user),
    radius = user.radius || 12,
    height = kit.H(user),
    behind = kit.body(user).addScaledVector(dir, -radius * 1.4),
    yaw = yawOf(dir);
  kit.spawn(life, (progress) =>
    kit.box(
      behind,
      [radius * 1.1 * (1 - progress * 0.5), height * 0.55 * (1 - progress * 0.5), radius * 0.9 * (1 - progress * 0.5)],
      color,
      alpha * (1 - progress),
      {
        yaw: yaw,
      },
    ),
  );
}
/** One frame of a solid ring at the user's feet that closes from 2.4 to 1 × its radius as it brightens, every ~14 frames. */
function chargeRing(kit, use, color) {
  const user = use.f,
    feet = kit.feet(user).setY(0.8),
    phase = (use.age * 0.07) % 1;
  kit.ring(feet, (user.radius || 12) * (2.4 - 1.4 * phase), 2.6, color, 0.8 * phase, false);
}
// A flat disc on the ground under pos (a solid ring sprite 0.94 of its radius thick), at height (stacked discs use different
// heights to sit on top of each other).
const groundDisc = (kit, pos, radius, color, alpha = 1, height = 0.8) =>
    kit.ring(vec3(pos.x, height, pos.z), radius, radius * 0.94, color, alpha, false),
  // Arrow colours for a stat going up (red-orange) and down (blue).
  STAT_UP_COLOR = [255, 110, 70],
  STAT_DOWN_COLOR = [110, 160, 255];
/**
 * Stat change arrows, delay frames from now: count pixel arrows of voxel size size side by side (along quat's x) at the fighter,
 * rising from its middle to above its head over 30 frames, or pointing down and sinking when down; the outer ones lag behind.
 * They follow the fighter and fade over the last 40%. color (one colour, or a list used by turns) overrides the up and down
 * colours.
 */
function statArrows(kit, fighter, quat, down, count = 3, delay = 0, color = null, size = 1.9) {
  after(kit, delay, () =>
    kit.spawn(30, (progress) => {
      const body = kit.body(fighter),
        height = kit.H(fighter),
        alpha = progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1;
      for (let i = 0; i < count; i++) {
        const offset = (i - (count - 1) / 2) * 5.8 * size,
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
          color ? (Array.isArray(color[0]) ? color[i % color.length] : color) : down ? STAT_DOWN_COLOR : STAT_UP_COLOR,
          alpha,
          false,
          1.2,
        );
      }
    }),
  );
}
// The sum of a fighter's stat stages (0 without any): it goes up when a stat is raised, down when one is lowered.
const stageSum = (fighter) => {
  let sum = 0;
  for (const stat in fighter.stages || {}) sum += fighter.stages[stat] || 0;
  return sum;
};
/**
 * count pixel stars (turned by quat, colors by turns) flying out from pos over life frames, at even angles round it with a seeded
 * nudge, rising as they go and fading out; they reach 36 × scale.
 */
function starBurst(kit, pos, quat, scale, colors, count = 6, life = 26) {
  const centre = pos.clone();
  kit.spawn(life, (progress, age, seed) => {
    for (let i = 0; i < count; i++) {
      const angle = (i * TAU) / count + kit.rnd(seed, i),
        reach = (8 + 28 * easeOut(progress)) * scale;
      kit.voxels(
        'star',
        centre.clone().add(vec3(Math.cos(angle) * reach, 5 + Math.sin(angle * 1.7) * reach * 0.4 + 9 * progress, Math.sin(angle) * reach)),
        1.4 * (1 - progress * 0.4) * scale,
        quat,
        colors[i % colors.length],
        1 - progress * progress,
        false,
        1,
      );
    }
  });
}
/**
 * count thin flat pieces (feathers, petals; colors by turns) thrown out to 6–32 units from pos at seeded angles over life frames:
 * each pops up a little, then falls (not below 1), swaying, turning and tipping as it goes, and fades out. seed fixes the layout.
 */
function flutterBurst(kit, pos, count, colors, seed, life = 44, scale = 1) {
  const origin = pos.clone();
  kit.spawn(
    life,
    (progress, age, spawnSeed) => {
      for (let i = 0; i < count; i++) {
        const angle = kit.rnd(spawnSeed, i) * TAU,
          reach = (6 + 26 * kit.rnd(spawnSeed, i + 9)) * easeOut(progress * 2),
          pieceY = origin.y + 14 * easeOut(progress * 3) * kit.rnd(spawnSeed, i + 20) - 24 * progress * progress;
        kit.box(
          vec3(origin.x + Math.cos(angle) * reach + Math.sin(age * 0.25 + i) * 3, Math.max(1, pieceY), origin.z + Math.sin(angle) * reach),
          [5 * scale, 0.9 * scale, 2.2 * scale],
          colors[i % colors.length],
          1 - progress * progress,
          {
            yaw: angle + age * 0.2,
            roll: Math.sin(age * 0.3 + i) * 0.8,
          },
        );
      }
    },
    seed,
  );
}
// Fly's colours: the flying palette, sandy dust and the pale blues of its feathers.
const FLYING = paletteOf('flying'),
  FLY_DUST = [
    [176, 150, 110],
    [214, 190, 150],
    [120, 98, 70],
  ],
  FEATHER_COLORS = [
    [244, 248, 255],
    [190, 220, 255],
    [130, 176, 240],
  ],
  // Fly (away: it keeps running while the user is hidden in the sky). Until the user first rises above 30: a dust ring and puffs
  // at its feet every 9 frames and eight wind dashes spiralling out round them. After that: while it is out of sight (away,
  // skyHide or above 130), a target mark at the target's feet (a closing ring, a fixed light ring, four dark spikes pointing in
  // and eight light streaks falling from 160 up); while it rises, six streaks falling past under its body and a dust ring at the
  // take-off spot every 6 frames; while it dives (dropping over 0.5 a frame, above 4), a see-through cone round its body
  // pointing along its motion with a hot core, two dark wing spikes swept back, seven streaks behind it and a ring at the
  // target's feet that is wider the higher the user is. Each hit: an impact (× 1.7), a ground burst and three shock rings 4
  // frames apart at the target's feet, ten feathers thrown from its upper body and eight light dashes sliding out along the
  // ground. The move's own glowing 2D particles are hidden.
  FLY = {
    away: true,
    hideParticles: isGlowing,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        target = use.t,
        frame = kit.frame,
        motion = userMotion(use, kit);
      if (!use.live) return;
      const palette = FLYING,
        altitude = Math.max(0, user.z || 0),
        radius = user.radius || 12,
        height = kit.H(user),
        targetRadius = target.radius || 12,
        inSky = use.away || !!user.skyHide || altitude > 130,
        body = kit.body(user);
      // data.went: the user has risen above 30 once; data.g0: where it took off.
      if ((altitude > 30 && (data.went = true), !data.went)) {
        const feet = kit.feet(user).setY(0.8);
        ((data.g0 = feet.clone()),
          use.age % 9 === 1 &&
            (kit.shock(feet, radius, radius * 3.4, FLY_DUST[1], 16, 4, false),
            kit.puffs(feet.clone().setY(2), 4, 4, FLY_DUST[0], 24, radius * 1.6, 0.2)));
        for (let i = 0; i < 8; i++) {
          const angle = i * 0.785 + frame * 0.2,
            reach = radius * (1.2 + ((frame * 0.08 + i * 0.3) % 1) * 1.8);
          kit.box(
            vec3(feet.x + Math.cos(angle) * reach, 1.5 + ((frame * 0.5 + i * 3) % 8), feet.z + Math.sin(angle) * reach),
            [6, 1.5, 1.5],
            palette[i % 2],
            0.9,
            {
              yaw: -angle,
            },
          );
        }
        return;
      }
      if (inSky) {
        const targetFeet = kit.feet(target).setY(0.9),
          phase = (frame * 0.035) % 1;
        (kit.ring(targetFeet, targetRadius * (3 - 1.8 * phase), 2.8, palette[0], 0.9, false),
          kit.ring(targetFeet, targetRadius * 1.3, 1.8, palette[2], 0.8, false));
        for (let i = 0; i < 4; i++) {
          const angle = i * 1.571 + frame * 0.05,
            reach = targetRadius * (2.6 - 0.5 * phase);
          kit.spike(vec3(targetFeet.x + Math.cos(angle) * reach, 1.4, targetFeet.z + Math.sin(angle) * reach), 9, 5, palette[3], 1, {
            dir: vec3(-Math.cos(angle), 0.2, -Math.sin(angle)).normalize(),
          });
        }
        for (let i = 0; i < 8; i++) {
          const xRand = kit.rnd(use.seed, i),
            zRand = kit.rnd(use.seed, i + 9),
            streakY = 160 - ((frame * 5 * (0.7 + xRand) + zRand * 160) % 160);
          kit.box(
            vec3(targetFeet.x + (xRand - 0.5) * targetRadius * 3, streakY, targetFeet.z + (zRand - 0.5) * targetRadius * 3),
            [1.3, 11, 1.3],
            palette[1],
            0.8 * Math.min(1, streakY / 40),
          );
        }
        return;
      }
      if (motion.vy > 0.4) {
        for (let i = 0; i < 6; i++) {
          const angle = i * 1.047 + frame * 0.15;
          kit.box(
            vec3(
              body.x + Math.cos(angle) * radius * 1.1,
              body.y - height * 0.4 - ((frame * 4 + i * 11) % 40),
              body.z + Math.sin(angle) * radius * 1.1,
            ),
            [1.5, 9, 1.5],
            palette[i % 2 ? 1 : 0],
            0.85,
          );
        }
        data.g0 && frame % 6 === 0 && kit.shock(data.g0, radius, radius * 3, FLY_DUST[1], 14, 3, false);
      } else if (motion.vy < -0.5 && altitude > 4) {
        // Diving: the cone points along the user's whole 3D step (straight down when it barely moves).
        const velocity = vec3(motion.vx, motion.vy, motion.vz),
          diveDir = velocity.lengthSq() > 0.01 ? velocity.normalize() : vec3(0, -1, 0),
          back = diveDir.clone().negate(),
          side = perp(motion.dir);
        (kit.spike(
          body.clone().addScaledVector(diveDir, -radius * 0.3),
          radius * 3.2,
          Math.max(radius * 1.8, height * 0.7),
          palette[0],
          0.5,
          {
            dir: diveDir,
          },
        ),
          kit.spike(body.clone().addScaledVector(diveDir, radius * 0.2), radius * 2.4, radius, palette[2], 0.5, {
            dir: diveDir,
            add: true,
          }));
        for (const sideSign of [-1, 1])
          kit.spike(body.clone().addScaledVector(side, sideSign * radius * 0.5), radius * 3.6, radius * 0.9, palette[3], 0.9, {
            dir: back
              .clone()
              .addScaledVector(side, sideSign * 0.8)
              .normalize(),
          });
        for (let i = 0; i < 7; i++) {
          const start = body
            .clone()
            .addScaledVector(side, kit.srnd(frame, i) * radius * 1.3)
            .add(vec3(0, kit.srnd(frame, i + 9) * radius * 0.6, 0))
            .addScaledVector(back, radius);
          kit.bar(start, start.clone().addScaledVector(back, 18 + 30 * kit.rnd(frame, i + 20)), 1.7, palette[i % 2 ? 1 : 2], 0.85);
        }
        kit.ring(kit.feet(target).setY(0.9), targetRadius * (1.3 + Math.min(2, altitude / 60)), 3, palette[0], 0.9, false);
      }
    },
    hit(use, kit, hit) {
      const palette = FLYING,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        contact = near(kit, user, target, dir),
        feet = kit.feet(target);
      (impact(kit, contact, palette, 1.7 * scale, dir), groundBurst(kit, feet, 0.9 * scale));
      for (let i = 0; i < 3; i++)
        after(kit, i * 4, () => kit.shock(vec3(feet.x, 0.8, feet.z), 8, (50 + i * 14) * scale, palette[i % 2], 20, 4.5, false));
      (flutterBurst(kit, kit.body(target).add(vec3(0, kit.H(target) * 0.4, 0)), 10, FEATHER_COLORS, use.seed + hit.n),
        kit.spawn(12, (progress) => {
          for (let i = 0; i < 8; i++) {
            const angle = i * 0.785,
              reach = (14 + 50 * easeOut(progress)) * scale;
            kit.box(
              vec3(feet.x + Math.cos(angle) * reach, 3 + 8 * progress, feet.z + Math.sin(angle) * reach),
              [10 * (1 - progress), 2, 2],
              palette[1],
              1 - progress,
              {
                yaw: -angle,
              },
            );
          }
        }));
    },
  },
  // Ice Shard's palette: ice blue, pale blue, white and deep blue.
  ICE_SHARD_COLORS = [
    [150, 224, 255],
    [214, 244, 255],
    [255, 255, 255],
    [70, 150, 230],
  ];
/**
 * A shard at pos pointing along dir (unit): a main spike of length and width from 0.3 × length behind pos, a short dark spike
 * pointing back from the same base and a thin additive hot core.
 */
function drawShard(kit, pos, dir, length, width, palette, alpha = 1) {
  const base = pos.clone().addScaledVector(dir, -length * 0.3);
  (kit.spike(base, length, width, palette[0], alpha, {
    dir: dir,
  }),
    kit.spike(base, length * 0.45, width, palette[3], alpha, {
      dir: dir.clone().negate(),
    }),
    kit.spike(pos.clone().addScaledVector(dir, -length * 0.1), length * 0.6, width * 0.45, palette[2], 0.8 * alpha, {
      dir: dir,
      add: true,
    }));
}
// The index-th of count points 0.62 rad apart on an arch over the user, half a reach in front of its body (dir is toward the
// target): up by 0.25 × its height + cos(angle) × 0.9 reach and sideways by sin(angle) × 1.5 reach, reach being its radius + 9.
const fanPoint = (kit, user, dir, index, count) => {
  const angle = (index - (count - 1) / 2) * 0.62,
    reach = (user.radius || 12) + 9;
  return kit
    .body(user)
    .add(vec3(0, kit.H(user) * 0.25 + Math.cos(angle) * reach * 0.9, 0))
    .addScaledVector(perp(dir), Math.sin(angle) * reach * 1.5)
    .addScaledVector(dir, reach * 0.5);
};
/**
 * Throws opts.n shards (default 5; palette opts.C) from the user's fan points (fanPoint) at target, each in 4–6 frames with a hot
 * streak behind it. intoTarget: each lands at a seeded spot on the target's body (moved back half its radius toward the user) and
 * stays stuck there, following the target, for opts.stick frames (default 18; it fades over the last 30%); 5 frames after the
 * throw a pop, a spike burst and a shock ring at the target, then opts.onLand(contact, scale, seed). Otherwise they fly 70 past
 * the target, 16 apart sideways, and stick in the ground. Each landing throws four chips (opts.chips, else main, light and dark).
 * Length opts.L (21) and width opts.r (6.4) are scaled by the target's size; hitIndex varies the seed.
 */
function throwShards(use, kit, target, hitIndex, intoTarget, opts) {
  const palette = opts.C,
    user = use.f,
    dir = aim(kit, user, target),
    scale = sizeOf(kit, target),
    seed = use.seed + hitIndex * 37,
    targetRadius = target.radius || 12,
    count = opts.n || 5,
    length = (opts.L || 21) * scale,
    width = (opts.r || 6.4) * scale,
    stickFrames = opts.stick ?? 18;
  for (let i = 0; i < count; i++) {
    const start = fanPoint(kit, user, dir, i, count),
      offset = vec3(
        kit.srnd(seed, i) * targetRadius * 0.6,
        kit.srnd(seed, i + 5) * kit.H(target) * 0.28,
        kit.srnd(seed, i + 9) * targetRadius * 0.6,
      ),
      end = intoTarget
        ? kit
            .body(target)
            .add(offset)
            .addScaledVector(dir, -targetRadius * 0.5)
        : kit
            .body(target)
            .add(offset)
            .addScaledVector(dir, 70)
            .addScaledVector(perp(dir), (i - (count - 1) / 2) * 16)
            .setY(1.5),
      shardDir = end.clone().sub(start).normalize(),
      flightFrames = 4 + (i % 3);
    (kit.spawn(flightFrames + stickFrames, (progress, age) => {
      if (age <= flightFrames) {
        const pos = start.clone().lerp(end, age / flightFrames);
        (drawShard(kit, pos, shardDir, length, width, palette),
          kit.bar(start.clone().lerp(end, Math.max(0, age / flightFrames - 0.4)), pos, 1.8, palette[2], 0.7, true));
        return;
      }
      const remaining = 1 - (age - flightFrames) / stickFrames,
        alpha = remaining > 0.3 ? 1 : remaining / 0.3;
      intoTarget
        ? drawShard(
            kit,
            kit
              .body(target)
              .add(offset)
              .addScaledVector(dir, -targetRadius * 0.5)
              .addScaledVector(shardDir, -length * 0.3),
            shardDir,
            length,
            width,
            palette,
            alpha,
          )
        : drawShard(kit, end, shardDir, length, width, palette, alpha);
    }),
      after(kit, flightFrames, () =>
        kit.burst(end, 4, 2.4, opts.chips || [palette[0], palette[1], palette[3]], 20, {
          size: 2.4,
          dir: shardDir.clone().negate().setY(0.5).normalize(),
          spread: 0.9,
        }),
      ));
  }
  intoTarget &&
    after(kit, 5, () => {
      const contact = near(kit, user, target, dir);
      (kit.pop(contact, 7 * scale, palette[0], 9, false),
        spikeBurst(kit, contact, facing(dir), 11 * scale, palette, 8, 6, seed),
        kit.shock(kit.feet(target).setY(0.8), 4, 30 * scale, palette[1], 16, 3, false),
        opts.onLand && opts.onLand(contact, scale, seed));
    });
}
// Ice Shard: while live, before any hit or miss, five shards grow over 8 frames on an arch over the user, tilted up toward the
// target, each with a hot spark blinking above it, and a ring lies at its feet. Each hit throws five shards into the target
// (throwShards), with a ring of ice spikes at its feet when they land; a miss throws five into the ground past it. The move's own
// 2D glows are hidden.
const ICE_SHARD = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      if (!use.live || use.hits.length || use.missed) return;
      const palette = ICE_SHARD_COLORS,
        user = use.f,
        dir = aim(kit, user, use.t),
        grow = easeOut(use.age / 8),
        frame = kit.frame,
        scale = sizeOf(kit, user),
        shardDir = dir
          .clone()
          .add(vec3(0, 0.9, 0))
          .normalize();
      for (let i = 0; i < 5; i++) {
        const pos = fanPoint(kit, user, dir, i, 5);
        (drawShard(kit, pos, shardDir, 24 * grow * scale, 7 * grow * scale, palette),
          (frame + i * 3) % 12 < 3 &&
            kit.box(pos.clone().add(vec3(0, 6, 0)), 2.2, palette[2], 1, {
              add: true,
              yaw: 0.785,
            }));
      }
      kit.ring(kit.feet(user).setY(0.8), (user.radius || 12) * 1.6, 2.2, palette[0], 0.6, false);
    },
    hit(use, kit, hit) {
      const target = hit.t;
      throwShards(use, kit, target, hit.n, true, {
        C: ICE_SHARD_COLORS,
        onLand: () =>
          kit.spikes(
            kit.feet(target),
            5,
            (target.radius || 12) * 1.3,
            kit.H(target) * 0.5,
            [ICE_SHARD_COLORS[0], ICE_SHARD_COLORS[1], ICE_SHARD_COLORS[3]],
            34,
            {
              ring: true,
              lean: 1.4,
              wide: 0.3,
            },
          ),
      });
    },
    miss(use, kit, hit) {
      throwShards(use, kit, hit.t || use.t, 0, false, {
        C: ICE_SHARD_COLORS,
      });
    },
  },
  // Grassy Glide's palette: grass green, light green, pale yellow-green and dark green.
  GRASS_COLORS = [
    [84, 190, 60],
    [150, 230, 96],
    [226, 255, 170],
    [36, 116, 44],
  ];
/** A tuft of count grass blades (spikes up to 2.2 × size tall, leaning out a little) at seeded spots within 0.6 × size of pos. */
function drawGrassTuft(kit, pos, size, seed, alpha = 1, count = 4) {
  for (let i = 0; i < count; i++) {
    const angle = kit.rnd(seed, i) * TAU,
      reach = size * 0.6 * kit.rnd(seed, i + 5);
    kit.spike(
      vec3(pos.x + Math.cos(angle) * reach, 0, pos.z + Math.sin(angle) * reach),
      size * (1.2 + kit.rnd(seed, i + 9)),
      size * 0.42,
      i % 3 === 0 ? GRASS_COLORS[1] : i % 2 ? GRASS_COLORS[0] : GRASS_COLORS[3],
      alpha,
      {
        dir: vec3(Math.cos(angle) * 0.3, 1, Math.sin(angle) * 0.3).normalize(),
      },
    );
  }
}
// Grassy Glide: while live the user rides a slab of turf at its feet, turned the way it moves (or toward the target): a dark base
// with a green top, ten swaying blades of grass and a light lip at the front; it fades in over 6 frames and is longer while the
// user rushes. While it rushes (over 1.5 a frame) the blades lean back, a grass tuft springs up behind it every other frame and
// wilts over 34 frames, a leaf flies off backward every third frame and speed lines trail it; standing, before any hit, a ring
// closes in at its feet. Each hit: an impact (× 1.4), a spike burst, a ring of twelve grass spikes at the target's feet and
// seven spinning leaves thrown out from the contact point. The move's own glowing 2D particles are hidden.
const GRASSY_GLIDE = {
    hideParticles: isGlowing,
    frame(use, kit) {
      const motion = userMotion(use, kit),
        user = use.f,
        frame = kit.frame;
      if (!use.live) return;
      const palette = GRASS_COLORS,
        radius = user.radius || 12,
        height = kit.H(user),
        feet = kit.feet(user),
        dir = motion.dir,
        side = perp(dir),
        yaw = yawOf(dir),
        alpha = Math.min(1, use.age / 6),
        turfLength = radius * (motion.hot ? 3.4 : 2.4),
        turfWidth = radius * 2.4,
        turfPos = vec3(feet.x, 1.3, feet.z);
      (kit.box(turfPos, [turfLength, 2.4, turfWidth], palette[3], alpha, {
        yaw: yaw,
      }),
        kit.box(turfPos.clone().setY(2.8), [turfLength * 0.94, 1.1, turfWidth * 0.9], palette[0], alpha, {
          yaw: yaw,
        }));
      for (let i = 0; i < 10; i++) {
        const alongOffset = (kit.rnd(use.seed, i) - 0.5) * turfLength * 0.9,
          sideOffset = (kit.rnd(use.seed, i + 20) - 0.5) * turfWidth * 0.85,
          lean = Math.sin(frame * 0.4 + i) * 0.25 - (motion.hot ? 0.6 : 0);
        kit.spike(
          turfPos.clone().addScaledVector(dir, alongOffset).addScaledVector(side, sideOffset).setY(3),
          5 + 5 * kit.rnd(use.seed, i + 40),
          2.6,
          i % 3 ? palette[1] : palette[0],
          alpha,
          {
            dir: vec3(dir.x * lean, 1, dir.z * lean).normalize(),
          },
        );
      }
      if (
        (kit.box(
          turfPos
            .clone()
            .addScaledVector(dir, turfLength * 0.5)
            .setY(3.4),
          [3, 4.6, turfWidth * 0.8],
          palette[1],
          alpha,
          {
            yaw: yaw,
          },
        ),
        motion.hot)
      ) {
        if (frame % 2 === 0) {
          const tuftPos = vec3(feet.x, 0, feet.z)
              .addScaledVector(dir, -turfLength * 0.5)
              .addScaledVector(side, kit.srnd(frame, 1) * turfWidth * 0.4),
            tuftSeed = frame;
          kit.spawn(34, (progress) =>
            drawGrassTuft(kit, tuftPos, 5.5 * (progress < 0.15 ? progress / 0.15 : 1 - (progress - 0.15) / 0.85), tuftSeed),
          );
        }
        if (frame % 3 === 0) {
          const leafPos = kit
              .body(user)
              .addScaledVector(dir, -radius)
              .add(vec3(0, kit.srnd(frame, 2) * height * 0.3, 0))
              .addScaledVector(side, kit.srnd(frame, 3) * radius),
            leafQuat = show(dir),
            leafColor = palette[frame % 2];
          kit.spawn(18, (progress, age) =>
            kit.voxels(
              'leaf',
              leafPos
                .clone()
                .addScaledVector(dir, -age * 1.2)
                .add(vec3(0, age * 0.4, 0)),
              1.5,
              roll(leafQuat, age * 0.4),
              leafColor,
              1 - progress,
              false,
              1,
            ),
          );
        }
        speedLines(kit, kit.body(user), dir, radius, height, [palette[1], palette[2]], frame, 5, 1.5);
      } else if (!use.hits.length) {
        const phase = (use.age * 0.07) % 1;
        kit.ring(vec3(feet.x, 0.8, feet.z), radius * (2.6 - 1.4 * phase), 2.6, palette[1], 0.8 * phase, false);
      }
    },
    hit(use, kit, hit) {
      const palette = GRASS_COLORS,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        contact = near(kit, user, target, dir),
        targetFeet = kit.feet(target),
        quat = show(dir);
      (impact(kit, contact, palette, 1.4 * scale, dir),
        spikeBurst(kit, contact, facing(dir), 13 * scale, palette, 9, 7, use.seed + hit.n),
        kit.spikes(targetFeet, 12, (target.radius || 12) * 1.8, kit.H(target) * 0.6, [palette[0], palette[1], palette[3]], 40, {
          ring: true,
          lean: 1.2,
          wide: 0.22,
        }),
        kit.spawn(26, (progress, age, seed) => {
          for (let i = 0; i < 7; i++) {
            const angle = i * 0.9 + kit.rnd(seed, i),
              reach = (8 + 30 * easeOut(progress)) * scale;
            kit.voxels(
              'leaf',
              vec3(
                contact.x + Math.cos(angle) * reach,
                contact.y + 4 + Math.sin(angle * 1.7) * reach * 0.4 + 8 * progress,
                contact.z + Math.sin(angle) * reach,
              ),
              1.6 * (1 - progress * 0.4),
              roll(quat, age * 0.3 + i),
              i % 2 ? palette[0] : palette[1],
              1 - progress * progress,
              false,
              1,
            );
          }
        }));
    },
  },
  // Sandstorm's sand: tan, pale sand, ochre and brown.
  SAND_COLORS = [
    [214, 186, 120],
    [236, 216, 160],
    [176, 146, 90],
    [150, 120, 70],
  ],
  // Sandstorm: 46 grains of sand spiral up round the user's feet (rising over 16 frames) over three widening rings; the spot is
  // kept once the move ends, and over the next 46 frames the swirl spreads out to 8 times its size and fades. At the end two
  // shock rings 6 frames apart spread from its feet, and for 84 frames 46 sand streaks blow along world +x through a 420 × 220
  // band centred between the two fighters, swelling in and fading out.
  SANDSTORM = {
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame,
        fade = endProgress(use, kit, 46);
      if (fade >= 1) return;
      const centre = use.live ? (data.g = kit.feet(user)) : data.g;
      if (!centre) return;
      const radius = user.radius || 12,
        maxHeight = Math.max(44, kit.H(user) * 1.7),
        rise = easeOut(use.age / 16),
        alpha = Math.min(1, use.age / 8) * (1 - fade * fade),
        spread = 1 + fade * 7;
      for (let i = 0; i < 46; i++) {
        const phaseRand = kit.rnd(use.seed, i),
          sizeRand = kit.rnd(use.seed, i + 60),
          phase = (phaseRand + frame * 0.012 * (0.6 + sizeRand)) % 1,
          angle = i * 2.4 + frame * (0.3 - 0.16 * phase),
          reach = (radius * 0.9 + (radius * 1.5 + 12) * phase * phase) * spread,
          grainY = 1.5 + phase * maxHeight * rise * (1 - fade * 0.5);
        kit.box(
          vec3(centre.x + Math.cos(angle) * reach, grainY, centre.z + Math.sin(angle) * reach),
          (2.4 + 3.4 * sizeRand) * (0.7 + 0.6 * phase),
          SAND_COLORS[i % 4],
          alpha,
          {
            yaw: angle + frame * 0.1,
          },
        );
      }
      for (let i = 0; i < 3; i++)
        kit.ring(
          vec3(centre.x, 0.8, centre.z),
          (radius * (1.4 + i * 0.7) + ((frame * 0.6) % 6)) * spread,
          2.4,
          SAND_COLORS[i % 2],
          alpha * 0.8,
          false,
        );
    },
    end(use, kit) {
      const feet = kit.feet(use.f).setY(0.8),
        target = use.t,
        middle = vec3((use.f.x + target.x) / 2, 0, (use.f.y + target.y) / 2),
        seed = use.seed;
      for (let i = 0; i < 2; i++) after(kit, i * 6, () => kit.shock(feet, 10, 110, SAND_COLORS[i], 30, 5, false));
      kit.spawn(84, (progress, age) => {
        const alpha = Math.sin(Math.min(1, progress * 1.15) * Math.PI);
        for (let i = 0; i < 46; i++) {
          const alongRand = kit.rnd(seed, i + 200),
            heightRand = kit.rnd(seed, i + 300),
            speedRand = kit.rnd(seed, i + 400),
            along = ((alongRand * 420 + age * (5 + 4 * speedRand)) % 420) - 210;
          kit.box(
            vec3(middle.x + along, 3 + heightRand * 46 + Math.sin(age * 0.2 + i) * 2, middle.z + (speedRand - 0.5) * 220),
            [8 + 10 * heightRand, 1.8, 1.8],
            SAND_COLORS[i % 4],
            alpha * 0.85,
          );
        }
      });
    },
  },
  // Dragon Breath's colours: the dragon palette for the head; violet, teal, pale blue, indigo and purple for the breath; the
  // white of fangs (also Bite's teeth).
  DRAGON = paletteOf('dragon'),
  BREATH_COLORS = [
    [112, 80, 255],
    [70, 200, 220],
    [226, 240, 255],
    [56, 30, 170],
    [176, 96, 255],
  ],
  TOOTH_WHITE = [250, 250, 244];
/**
 * A blocky dragon head at pos facing along dir (unit), scaled by size: an upper and a lower jaw (main boxes with light snout tips
 * and two white fangs each, pointing at the other jaw) parted by open (0 nearly shut, 1 wide), two yellow eyes and two light
 * horns swept back.
 */
function drawDragonHead(kit, pos, dir, size, open, alpha = 1) {
  const side = vec3().crossVectors(dir, Y_AXIS);
  (side.lengthSq() < 0.01 && side.set(1, 0, 0), side.normalize());
  const up = vec3().crossVectors(side, dir).normalize(),
    quat = basisQuat(dir, up, side);
  for (const jaw of [1, -1]) {
    const jawPos = pos
      .clone()
      .addScaledVector(up, jaw * (2.4 + open * 4.5) * size)
      .addScaledVector(dir, -2 * size);
    (kit.box(jawPos, [10 * size, 2.8 * size, 8 * size], DRAGON[0], alpha, {
      q: quat,
    }),
      kit.box(jawPos.clone().addScaledVector(dir, 6 * size), [3.6 * size, 2.4 * size, 6 * size], DRAGON[1], alpha, {
        q: quat,
      }));
    for (const toothSide of [-1, 1])
      kit.spike(
        jawPos
          .clone()
          .addScaledVector(dir, 4 * size)
          .addScaledVector(side, toothSide * 2.6 * size)
          .addScaledVector(up, -jaw * 1.2 * size),
        3.8 * size,
        2 * size,
        TOOTH_WHITE,
        alpha,
        {
          dir: up.clone().multiplyScalar(-jaw),
        },
      );
  }
  for (const sideSign of [-1, 1])
    (kit.box(
      pos
        .clone()
        .addScaledVector(up, (5.4 + open * 4.5) * size)
        .addScaledVector(side, sideSign * 2.8 * size)
        .addScaledVector(dir, -3 * size),
      2 * size,
      [255, 226, 110],
      alpha,
      {
        q: quat,
      },
    ),
      kit.spike(
        pos
          .clone()
          .addScaledVector(up, (4.4 + open * 4.5) * size)
          .addScaledVector(side, sideSign * 3.2 * size)
          .addScaledVector(dir, -6 * size),
        9 * size,
        2.6 * size,
        DRAGON[1],
        alpha,
        {
          dir: dir.clone().negate().addScaledVector(up, 0.8).normalize(),
        },
      ));
}
/**
 * Dragon Breath's stream from from to to: a dragon head with open jaws at the start, then up to 46 tumbling cubes in the breath
 * colours flowing along the line (5.2 units a frame), spreading wider and growing toward the far end, over a dark core bar.
 * Nothing when the two points are under 2 apart.
 */
function drawBreath(kit, from, to, frame, seed, scale, alpha = 1) {
  const dir = to.clone().sub(from),
    length = dir.length();
  if (length < 2) return;
  dir.multiplyScalar(1 / length);
  const [side, up] = sideAndUp(dir);
  drawDragonHead(kit, from.clone().addScaledVector(dir, 5 * scale), dir, scale * 1.9, 1, alpha);
  for (let i = 0, count = Math.min(46, Math.ceil(length / 3.4)); i < count; i++) {
    const along = ((i * length) / count + frame * 5.2) % length,
      share = along / length,
      spread = (1.5 + 9 * share) * scale * kit.rnd(seed, i),
      angle = i * 2.4 + frame * 0.25;
    kit.box(
      from
        .clone()
        .addScaledVector(dir, along + 6)
        .addScaledVector(side, Math.cos(angle) * spread)
        .addScaledVector(up, Math.sin(angle) * spread),
      (3.4 + 6 * share) * scale * (0.7 + 0.5 * kit.rnd(seed, i + 99)),
      BREATH_COLORS[[0, 4, 1, 3, 0][i % 5]],
      0.95 * alpha,
      {
        yaw: angle,
        pitch: frame * 0.1 + i,
      },
    );
  }
  kit.bar(from, to, 3 * scale, BREATH_COLORS[3], 0.9 * alpha);
}
// Dragon Breath: while the move's own 2D beam or stream is seen (segment; track fills use.blobs and use.parts), a 3D breath
// runs along it (drawBreath). While live with no beam seen for 12 frames, a dragon head floats in front of the user's face, its
// jaws working a little, with five sparks drawn into its mouth. Each hit: if no beam was seen in the last 8 frames, a breath from
// the user's head to the target that fades over 12 frames (and keeps the idle head away meanwhile); then a pop, a burst of
// cubes, six flickering flame spikes round the target's feet for 22 frames and a shock ring. The move's own 2D glows are hidden.
const DRAGON_BREATH = {
    track: true,
    hideParticles: isBigGlow,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame,
        beam = segment(use, kit),
        headScale = Math.max(1.3, Math.min(1.9, kit.H(user) / 30));
      if (beam) {
        ((data.seen = frame), drawBreath(kit, beam.p0, beam.p1, frame, use.seed, headScale));
        return;
      }
      if (use.live && !(frame - (data.seen ?? -99) < 12)) {
        const dir = aim(kit, user, use.t),
          snout = kit.head(user).addScaledVector(dir, (user.radius || 12) * 0.8);
        drawDragonHead(kit, snout.clone().addScaledVector(dir, 5 * headScale), dir, headScale * 1.9, 0.15 + 0.15 * Math.sin(frame * 0.5));
        for (let i = 0; i < 5; i++) {
          const phase = (frame * 0.06 + i / 5) % 1,
            angle = i * 2.2;
          kit.box(
            snout
              .clone()
              .addScaledVector(dir, 5)
              .add(vec3(Math.cos(angle) * 10 * (1 - phase), Math.sin(angle) * 8 * (1 - phase), Math.sin(angle * 1.3) * 10 * (1 - phase))),
            2.6 * (1 - phase * 0.5),
            BREATH_COLORS[i % 2 ? 1 : 4],
            0.95,
          );
        }
      }
    },
    hit(use, kit, hit) {
      const data = use.data,
        user = use.f,
        target = hit.t,
        targetFeet = kit.feet(target),
        targetBody = kit.body(target),
        scale = sizeOf(kit, target),
        targetRadius = target.radius || 12,
        headScale = Math.max(1.3, Math.min(1.9, kit.H(user) / 30));
      (kit.frame - (data.seen ?? -99) < 8 ||
        ((data.seen = kit.frame + 12),
        kit.spawn(12, (progress, age, seed) => {
          const dir = aim(kit, user, target);
          drawBreath(
            kit,
            kit.head(user).addScaledVector(dir, (user.radius || 12) * 0.8),
            kit.body(target),
            kit.frame,
            seed,
            headScale,
            1 - progress * progress,
          );
        })),
        kit.pop(targetBody, 8 * scale, DRAGON[0], 10, false),
        kit.burst(targetBody, 8, 2.8, [BREATH_COLORS[0], BREATH_COLORS[1], BREATH_COLORS[4]], 24, {
          size: 3,
          up: 0.8,
        }),
        kit.spawn(22, (progress, age, seed) => {
          const alpha = 1 - progress * progress;
          for (let i = 0; i < 6; i++) {
            const angle = i * 1.047 + kit.rnd(seed, i),
              pulse = 0.6 + 0.4 * Math.sin(age * 0.9 + i * 1.7),
              flameHeight = kit.H(target) * (0.6 + 0.5 * kit.rnd(seed, i + 9)) * pulse * easeOut(progress * 4);
            kit.spike(
              vec3(targetFeet.x + Math.cos(angle) * targetRadius * 0.9, targetFeet.y, targetFeet.z + Math.sin(angle) * targetRadius * 0.9),
              flameHeight,
              flameHeight * 0.45,
              i % 2 ? BREATH_COLORS[0] : BREATH_COLORS[1],
              alpha,
              {
                yaw: angle,
              },
            );
          }
        }),
        kit.shock(vec3(targetFeet.x, 0.8, targetFeet.z), 4, 30 * scale, BREATH_COLORS[1], 16, 3, false));
    },
  },
  // Tailwind's wind: sky blue, pale blue, white and deep blue.
  WIND_COLORS = [
    [150, 200, 255],
    [210, 234, 255],
    [255, 255, 255],
    [90, 140, 220],
  ];
/** A flat chevron on the ground pointing along dir: two bars from tip back by size and out by size to each side. */
function drawChevron(kit, tip, dir, size, color, alpha = 1, width = 3) {
  const side = perp(dir);
  for (const sideSign of [-1, 1])
    kit.bar(
      tip,
      tip
        .clone()
        .addScaledVector(dir, -size)
        .addScaledVector(side, sideSign * size),
      width,
      color,
      alpha,
      false,
      1.4,
    );
}
// Tailwind: from the user's feet toward the target (the spot and direction are kept once the move ends), four big chevrons
// slide along the ground from 50 behind the user, swelling midway, and 28 wind streaks drift forward through a band 110 wide and
// up to 30 over the user's height; all fade in over 8 frames. After the end the band stretches out and fades over 50 frames. At
// the end three chevrons also shoot 120 forward from the user's feet over 22 frames.
const TAILWIND = {
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame,
        fade = endProgress(use, kit, 50);
      if (fade >= 1) return;
      use.live && ((data.g = kit.feet(user)), (data.dir = aim(kit, user, use.t)), (data.H = kit.H(user)));
      const feet = data.g,
        dir = data.dir;
      if (!feet) return;
      const palette = WIND_COLORS,
        side = perp(dir),
        alpha = Math.min(1, use.age / 8) * (1 - fade),
        reach = 150 + fade * 140;
      for (let i = 0; i < 4; i++) {
        const phase = (frame * 0.03 + i / 4) % 1,
          tip = vec3(feet.x, 1, feet.z).addScaledVector(dir, -50 + phase * reach);
        drawChevron(
          kit,
          tip,
          dir,
          17 + 8 * Math.sin(phase * Math.PI),
          i % 2 ? palette[0] : palette[3],
          alpha * Math.sin(phase * Math.PI),
          5.4,
        );
      }
      for (let i = 0; i < 28; i++) {
        const phaseRand = kit.rnd(use.seed, i),
          heightRand = kit.rnd(use.seed, i + 40),
          sideRand = kit.rnd(use.seed, i + 80),
          phase = (phaseRand + frame * 0.022 * (0.7 + 0.6 * sideRand)) % 1,
          start = vec3(feet.x, 4 + heightRand * (data.H + 26) + Math.sin(phase * 9 + i) * 3, feet.z)
            .addScaledVector(dir, -70 + phase * (reach + 40))
            .addScaledVector(side, (sideRand - 0.5) * 110);
        kit.bar(
          start,
          start.clone().addScaledVector(dir, 14 + 20 * heightRand),
          2.2,
          i % 3 ? palette[1] : palette[0],
          alpha * Math.sin(phase * Math.PI) * 0.95,
        );
      }
    },
    end(use, kit) {
      const user = use.f,
        dir = aim(kit, user, use.t),
        feet = kit.feet(user).setY(1);
      kit.spawn(22, (progress) => {
        for (let i = 0; i < 3; i++)
          drawChevron(
            kit,
            feet.clone().addScaledVector(dir, 10 + i * 16 + 120 * easeOut(progress)),
            dir,
            20 - i * 3,
            WIND_COLORS[i % 2],
            1 - progress * progress,
            4.4,
          );
      });
    },
  },
  ROCK_COLORS = [
    [150, 128, 96],
    [196, 176, 140],
    [240, 230, 208],
    [92, 76, 54],
  ],
  // Accelerock: while live and standing (1.5 a frame or less) before any hit, seven rock cubes tumble up round the user's feet
  // and a ring closes in there. While it rushes: three rock spikes point forward from its body (a long main one between two dark
  // ones angled out); each frame a rock spike springs from the ground at its feet and stands a while (every other frame a tall
  // one leaning back for 50 frames, else a small light one standing straight for 44); an afterimage and seven speed lines. Each
  // hit: a thick rock streak with a spike head shoots through the target's body along the user's line in about 7 frames, then
  // an impact (× 1.3), a spike burst, nine rock spikes past the target's feet and dust. The move's own glowing 2D particles are
  // hidden.
  ACCELEROCK = {
    hideParticles: isGlowing,
    frame(use, kit) {
      const motion = userMotion(use, kit),
        user = use.f,
        frame = kit.frame;
      if (!use.live) return;
      const palette = ROCK_COLORS,
        radius = user.radius || 12,
        height = kit.H(user),
        body = kit.body(user),
        feet = kit.feet(user),
        dir = motion.dir,
        side = perp(dir),
        alpha = Math.min(1, use.age / 5);
      if (!motion.hot) {
        if (use.hits.length) return;
        for (let i = 0; i < 7; i++) {
          const angle = i * 0.9 + frame * 0.12,
            rise = (frame * 0.05 + i * 0.14) % 1;
          kit.box(
            vec3(feet.x + Math.cos(angle) * radius * 1.6, 2 + rise * height * 0.9, feet.z + Math.sin(angle) * radius * 1.6),
            2.8 + 2.2 * kit.rnd(use.seed, i),
            palette[i % 3 === 2 ? 3 : i % 3],
            alpha * (1 - rise * 0.5),
            {
              yaw: angle + frame * 0.2,
              pitch: frame * 0.15,
            },
          );
        }
        chargeRing(kit, use, palette[1]);
        return;
      }
      for (let i = 0; i < 3; i++)
        kit.spike(
          body
            .clone()
            .addScaledVector(dir, radius * 0.5)
            .addScaledVector(side, (i - 1) * radius * 0.9),
          Math.max(radius, 12) * (i === 1 ? 3.6 : 2.5),
          Math.max(radius, 12) * 1.2,
          i === 1 ? palette[0] : palette[3],
          1,
          {
            dir: dir
              .clone()
              .addScaledVector(side, (i - 1) * 0.35)
              .add(vec3(0, 0.1, 0))
              .normalize(),
          },
        );
      if (frame % 2 === 0) {
        const base = vec3(feet.x, 0, feet.z).addScaledVector(side, kit.srnd(frame, 1) * radius),
          lean = dir.clone().multiplyScalar(-0.8).setY(1).normalize(),
          spikeHeight = 13 + 14 * kit.rnd(frame, 2),
          color = palette[frame % 3 === 0 ? 3 : 0];
        kit.spawn(50, (progress) =>
          kit.spike(
            base,
            spikeHeight * (progress < 0.1 ? progress / 0.1 : progress < 0.7 ? 1 : 1 - (progress - 0.7) / 0.3),
            spikeHeight * 0.5,
            color,
            1,
            {
              dir: lean,
            },
          ),
        );
      } else {
        const base = vec3(feet.x, 0, feet.z).addScaledVector(side, kit.srnd(frame, 3) * radius * 1.6),
          spikeHeight = 8 + 8 * kit.rnd(frame, 4);
        kit.spawn(44, (progress) =>
          kit.spike(
            base,
            spikeHeight * (progress < 0.1 ? progress / 0.1 : progress < 0.7 ? 1 : 1 - (progress - 0.7) / 0.3),
            spikeHeight * 0.5,
            palette[1],
            1,
            {
              dir: vec3(0, 1, 0),
            },
          ),
        );
      }
      (dropAfterimage(kit, use, palette[1], 0.4), speedLines(kit, body, dir, radius, height, [palette[2], palette[1]], frame, 7, 1.6));
    },
    hit(use, kit, hit) {
      const palette = ROCK_COLORS,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        contact = near(kit, user, target, dir),
        targetBody = kit.body(target),
        targetFeet = kit.feet(target),
        reach = 60 * scale,
        from = targetBody.clone().addScaledVector(dir, -reach),
        to = targetBody.clone().addScaledVector(dir, reach);
      (kit.spawn(26, (progress) => {
        const head = easeOut(progress * 4),
          tail = easeOut(Math.max(0, progress * 4 - 2.7)),
          headPos = from.clone().lerp(to, head),
          tailPos = from.clone().lerp(to, tail),
          alpha = 1 - progress * progress * progress;
        head - tail < 0.02 ||
          (kit.bar(tailPos, headPos, 10 * scale, palette[3], alpha, false, 5 * scale),
          kit.bar(tailPos, headPos, 6.5 * scale, palette[0], alpha, false, 7 * scale),
          kit.bar(tailPos, headPos, 2.4 * scale, [255, 240, 190], alpha, false, 8.4 * scale),
          kit.spike(headPos, 16 * scale, 9 * scale, palette[0], alpha, {
            dir: dir,
          }));
      }),
        impact(kit, contact, palette, 1.3 * scale, dir),
        spikeBurst(kit, contact, facing(dir), 16 * scale, palette, 10, 7, use.seed + hit.n),
        kit.spikes(
          targetFeet.clone().addScaledVector(dir, target.radius || 12),
          9,
          (target.radius || 12) * 1.5,
          kit.H(target) * 0.9,
          [palette[0], palette[3], palette[1]],
          54,
          {
            lean: 1.5,
            wide: 0.34,
          },
        ),
        kit.puffs(vec3(targetFeet.x, 3, targetFeet.z), 5, 4.5, palette[1], 28, 12));
    },
  },
  // Facade: the cartoon anger mark (four corner ticks) in red, and the fiery palette used when the user has a status condition.
  ANGER_SHAPE = ['.#.#.', '##.##', '.....', '##.##', '.#.#.'],
  FACADE_COLORS = [
    [255, 120, 60],
    [255, 190, 110],
    [255, 244, 214],
    [190, 50, 30],
  ],
  ANGER_RED = [236, 50, 50],
  // Facade: the palette is FACADE_COLORS when the user has a status condition, else the normal palette. While live: before any
  // hit a pulsing anger mark over the user's head (1.3 × bigger with a status); seven flame spikes flicker round its feet (taller
  // with a status); while it rushes, speed lines and an afterimage, else (before any hit) a ring closing in at its feet. Each
  // hit, sized 1.3 × more with a status: an impact (× 1.5), a spike burst, a shock ring, and an anger mark that pops up and grows
  // over the target's head for 24 frames. The move's own glowing 2D particles are hidden.
  FACADE = {
    hideParticles: isGlowing,
    frame(use, kit) {
      const motion = userMotion(use, kit),
        user = use.f,
        frame = kit.frame;
      if (!use.live) return;
      const hasStatus = !!user.status,
        palette = hasStatus ? FACADE_COLORS : paletteOf('normal'),
        radius = user.radius || 12,
        height = kit.H(user),
        body = kit.body(user),
        feet = kit.feet(user),
        dir = motion.dir,
        alpha = Math.min(1, use.age / 6),
        quat = show(aim(kit, user, use.t));
      if (!use.hits.length) {
        const pulse = 1 + 0.25 * Math.abs(Math.sin(use.age * 0.4));
        kit.voxels(
          ANGER_SHAPE,
          kit
            .feet(user)
            .add(vec3(0, height + 12, 0))
            .addScaledVector(perp(dir), radius * 0.6),
          1.9 * pulse * (hasStatus ? 1.3 : 1),
          quat,
          ANGER_RED,
          alpha,
          false,
          1.4,
        );
      }
      for (let i = 0; i < 7; i++) {
        const angle = i * 0.9 + frame * 0.05,
          flicker = 0.6 + 0.4 * Math.sin(frame * 0.8 + i * 1.7),
          flameHeight = height * (hasStatus ? 0.9 : 0.5) * flicker;
        kit.spike(
          vec3(feet.x + Math.cos(angle) * radius * 1.3, feet.y, feet.z + Math.sin(angle) * radius * 1.3),
          flameHeight,
          flameHeight * 0.4,
          i % 2 ? palette[0] : palette[1],
          0.9 * alpha,
          {
            yaw: angle,
          },
        );
      }
      motion.hot
        ? (speedLines(kit, body, dir, radius, height, [palette[1], palette[0]], frame, 6, 1.7), dropAfterimage(kit, use, palette[0], 0.4))
        : use.hits.length || chargeRing(kit, use, palette[1]);
    },
    hit(use, kit, hit) {
      const user = use.f,
        hasStatus = !!user.status,
        palette = hasStatus ? FACADE_COLORS : paletteOf('normal'),
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target) * (hasStatus ? 1.3 : 1),
        contact = near(kit, user, target, dir),
        quat = show(dir);
      (impact(kit, contact, palette, 1.5 * scale, dir),
        spikeBurst(kit, contact, facing(dir), 15 * scale, palette, 10, 8, use.seed + hit.n),
        kit.shock(kit.feet(target).setY(0.8), 6, 40 * scale, palette[1], 18, 4, false));
      const overHead = kit.body(target).add(vec3(0, kit.H(target) * 0.75, 0));
      kit.spawn(24, (progress) => {
        const grow = easeOut(progress * 2.5),
          alpha = progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1;
        kit.voxels(ANGER_SHAPE, overHead.clone().add(vec3(0, 8 * grow, 0)), (1.6 + 2.2 * grow) * scale, quat, ANGER_RED, alpha, false, 1.4);
      });
    },
  },
  // Substitute's doll: green, light green, cream and dark green.
  DOLL_COLORS = [
    [120, 196, 120],
    [176, 232, 160],
    [240, 236, 200],
    [70, 140, 84],
  ];
/**
 * The substitute doll standing at pos and facing along dir (unit, on the ground), built of boxes in units of scale (about 23 tall
 * at scale 1): a green body with a cream belly, a head with a light face, dark eyes, two dark ear spikes, arms, feet and a tail.
 * widthScale stretches it along the ground and heightScale upward (the substitute's own squash and stretch).
 */
function drawDoll(kit, pos, dir, scale, widthScale = 1, heightScale = 1, alpha = 1) {
  const yaw = yawOf(dir),
    side = perp(dir),
    point = (forward, up, sideways = 0) =>
      pos
        .clone()
        .addScaledVector(dir, forward * scale * widthScale)
        .addScaledVector(side, sideways * scale * widthScale)
        .add(vec3(0, up * scale * heightScale, 0));
  (kit.box(point(0, 6), [9 * scale * widthScale, 11 * scale * heightScale, 10 * scale * widthScale], DOLL_COLORS[0], alpha, {
    yaw: yaw,
  }),
    kit.box(point(2.6, 5), [5 * scale * widthScale, 7 * scale * heightScale, 7 * scale * widthScale], DOLL_COLORS[2], alpha, {
      yaw: yaw,
    }),
    kit.box(point(0.5, 16), [10 * scale * widthScale, 9 * scale * heightScale, 11 * scale * widthScale], DOLL_COLORS[0], alpha, {
      yaw: yaw,
    }),
    kit.box(point(5.4, 15), [1.6 * scale, 3.4 * scale * heightScale, 7.4 * scale * widthScale], DOLL_COLORS[1], alpha, {
      yaw: yaw,
    }));
  for (const sideSign of [-1, 1])
    (kit.spike(point(-1, 19.5, sideSign * 3.6), 6 * scale * heightScale, 3.4 * scale, DOLL_COLORS[3], alpha),
      kit.box(point(5.2, 17.6, sideSign * 3), 1.7 * scale, [30, 40, 30], alpha, {
        yaw: yaw,
      }),
      kit.box(point(2, 8, sideSign * 5.6), [3.4 * scale, 3 * scale, 2.6 * scale], DOLL_COLORS[3], alpha, {
        yaw: yaw,
      }),
      kit.box(point(1.5, 1.4, sideSign * 3.2), [5 * scale, 2.8 * scale, 3.6 * scale], DOLL_COLORS[3], alpha, {
        yaw: yaw,
      }));
  kit.box(point(-6, 4), [4 * scale, 3 * scale, 3 * scale], DOLL_COLORS[3], alpha, {
    yaw: yaw,
  });
}
// Substitute (linger: the use is kept 36000 frames after the move ends, so it can follow the substitute). While the user has a
// substitute (user.sub with user.subProxy): when it first appears, smoke, a ring and a burst of cubes at its spot; then the doll
// stands there (drawDoll), growing in over 8 frames, facing the target, squashed and stretched like the proxy (sx, sy), over a
// faint ring (the doll gets alpha 0, so it is not drawn, while the user is hidden). When the substitute goes, a burst of cubes,
// smoke and a pop where the
// doll stood, and the effect stops. Before it appears, while live, eight red and green cubes spiral up round the user and a ring
// widens at its feet; if the move ends with no substitute, the effect stops 20 frames later.
const SUBSTITUTE = {
    linger: 36e3,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame,
        proxy = user.sub && user.subProxy ? user.subProxy : null;
      if (data.over) return;
      if (proxy) {
        if (!data.up) {
          data.up = frame;
          const puffPos = vec3(proxy.x, 6, proxy.y);
          (kit.puffs(puffPos, 8, 5, [226, 226, 226], 30, 12, 0.4),
            kit.shock(vec3(proxy.x, 0.8, proxy.y), 4, 30, DOLL_COLORS[1], 16, 3, false),
            kit.burst(puffPos.clone().setY(10), 8, 2.6, [DOLL_COLORS[0], DOLL_COLORS[2], WHITE], 24, {
              size: 2.6,
            }));
        }
        const grow = easeOut((frame - data.up) / 8),
          scale = Math.max(0.9, Math.min(1.5, kit.H(user) / 34)) * grow,
          pos = vec3(proxy.x, Math.max(0, proxy.z || 0), proxy.y),
          dir = vec3(use.t.x - proxy.x, 0, use.t.y - proxy.y);
        (dir.lengthSq() < 1 && dir.set(1, 0, 0),
          dir.normalize(),
          drawDoll(kit, pos, dir, scale, proxy.sx || 1, proxy.sy || 1, user.hidden ? 0 : 1),
          (data.last = pos.clone()),
          (data.s = scale),
          kit.ring(vec3(proxy.x, 0.8, proxy.y), 13 * scale, 1.8, DOLL_COLORS[1], 0.5, false));
        return;
      }
      if (data.up) {
        data.over = true;
        const burstPos = data.last.clone().setY(10 * data.s);
        (kit.burst(burstPos, 16, 3.4, [DOLL_COLORS[0], DOLL_COLORS[2], DOLL_COLORS[3], WHITE], 34, {
          size: 3.4,
          shrink: false,
        }),
          kit.puffs(burstPos, 7, 5, [226, 226, 226], 30, 12, 0.4),
          kit.pop(burstPos, 10, DOLL_COLORS[2], 10, false));
        return;
      }
      if (!use.live) {
        frame - use.ended > 20 && (data.over = true);
        return;
      }
      const body = kit.body(user),
        radius = user.radius || 12,
        height = kit.H(user),
        alpha = Math.min(1, use.age / 6);
      for (let i = 0; i < 8; i++) {
        const phase = (frame * 0.045 + i / 8) % 1,
          angle = i * 0.785 + frame * 0.1,
          reach = radius * (0.6 + 1.4 * phase);
        kit.box(
          vec3(body.x + Math.cos(angle) * reach, body.y - height * 0.2 + phase * height * 0.9, body.z + Math.sin(angle) * reach),
          3 * (1 - phase * 0.5),
          i % 2 ? [255, 110, 110] : DOLL_COLORS[0],
          alpha * (1 - phase * 0.6),
          {
            yaw: angle,
          },
        );
      }
      const ringPhase = (use.age * 0.07) % 1;
      kit.ring(kit.feet(user).setY(0.8), radius * (1 + 1.4 * ringPhase), 2.4, DOLL_COLORS[1], 0.8 * (1 - ringPhase), false);
    },
  },
  // Quiver Dance: a butterfly wing (for the +x side) and its mirror image, and the colours: leaf green, pink, yellow, dark green,
  // sky blue.
  WING_SHAPE = ['.###..', '#####.', '######', '.#####', '..####', '.####.', '####..', '.##...'],
  WING_SHAPE_MIRRORED = WING_SHAPE.map((row) => [...row].reverse().join('')),
  QUIVER_COLORS = [
    [176, 214, 70],
    [255, 170, 210],
    [255, 236, 130],
    [110, 150, 30],
    [150, 220, 255],
  ],
  // Quiver Dance (start notes the sum of the user's stat stages): while live and over 14 frames after, two pixel butterfly wings
  // (green, with a pink and a yellow layer on either face) flap over the user's upper body and sway side to side, fourteen pink,
  // yellow and blue sparkles fall round it and two rings widen at its feet. At the end a shock ring, and if its stat stages went
  // up, three rising arrows in pink, blue and yellow.
  QUIVER_DANCE = {
    hideParticles: isBigGlow,
    start(use) {
      use.data.s0 = stageSum(use.f);
    },
    frame(use, kit) {
      const user = use.f,
        frame = kit.frame,
        fade = endProgress(use, kit, 14);
      if (fade >= 1) return;
      const dir = aim(kit, user, use.t),
        radius = user.radius || 12,
        height = kit.H(user),
        alpha = Math.min(1, use.age / 8) * (1 - fade),
        sway = Math.sin(use.age * 0.2),
        cell = Math.max(5, height * 0.15) * (0.5 + 0.5 * easeOut(use.age / 10)),
        centre = kit
          .feet(user)
          .add(vec3(0, height * 0.75 + cell * 2, 0))
          .addScaledVector(perp(dir), sway * 5),
        flap = 0.4 * Math.sin(use.age * 0.5),
        quat = show(dir);
      for (const sideSign of [-1, 1]) {
        const wingQuat = quat.clone().multiply(yawQuat(sideSign * (0.35 + flap))),
          wingSide = vec3(1, 0, 0).applyQuaternion(wingQuat),
          wingNormal = vec3(0, 0, 1).applyQuaternion(wingQuat),
          wingPos = centre
            .clone()
            .addScaledVector(wingSide, sideSign * cell * 3.3)
            .add(vec3(0, cell * 2, 0)),
          shape = sideSign > 0 ? WING_SHAPE : WING_SHAPE_MIRRORED;
        (kit.voxels(shape, wingPos, cell, wingQuat, QUIVER_COLORS[0], alpha, false, 1.5),
          kit.voxels(
            shape,
            wingPos.clone().addScaledVector(wingNormal, cell * 0.8),
            cell * 0.55,
            wingQuat,
            QUIVER_COLORS[1],
            alpha,
            false,
            0.8,
          ),
          kit.voxels(
            shape,
            wingPos.clone().addScaledVector(wingNormal, -cell * 0.8),
            cell * 0.55,
            wingQuat,
            QUIVER_COLORS[2],
            alpha,
            false,
            0.8,
          ));
      }
      for (let i = 0; i < 14; i++) {
        const phaseRand = kit.rnd(use.seed, i),
          reachRand = kit.rnd(use.seed, i + 30),
          fall = (phaseRand + frame * 0.02) % 1,
          angle = i * 1.3 + frame * 0.07;
        kit.box(
          vec3(
            centre.x + Math.cos(angle) * radius * (1 + 1.6 * reachRand),
            centre.y + cell * 5 - fall * (height + cell * 5),
            centre.z + Math.sin(angle) * radius * (1 + 1.6 * reachRand),
          ),
          3,
          [QUIVER_COLORS[1], QUIVER_COLORS[2], QUIVER_COLORS[4]][i % 3],
          alpha * (1 - fall),
          {
            yaw: frame * 0.2 + i,
          },
        );
      }
      const feet = kit.feet(user).setY(0.8);
      for (let i = 0; i < 2; i++) {
        const phase = (use.age * 0.04 + i * 0.5) % 1;
        kit.ring(feet, radius * (1 + 1.8 * phase) + 4, 3.2, QUIVER_COLORS[i ? 1 : 0], alpha * (1 - phase), false);
      }
    },
    end(use, kit) {
      const user = use.f;
      (kit.shock(kit.feet(user).setY(0.8), 6, 46, QUIVER_COLORS[1], 18, 3.6, false),
        stageSum(user) > use.data.s0 &&
          statArrows(kit, user, show(aim(kit, user, use.t)), false, 3, 0, [QUIVER_COLORS[1], QUIVER_COLORS[4], QUIVER_COLORS[2]], 3));
    },
  },
  PSYSHOCK_COLORS = [
    [244, 96, 190],
    [255, 150, 220],
    [255, 226, 246],
    [150, 40, 130],
  ];
/**
 * Psyshock's finale on target (it sets data.boomed): every stuck shard (data.stuck) bursts outward, two pops, two rings crossed at
 * right angles spin open round its body, two shock rings 4 frames apart, and eight shards fly out from its body over 12 frames.
 */
function detonateShards(use, kit, target) {
  const data = use.data,
    palette = PSYSHOCK_COLORS,
    stuck = data.stuck || [],
    body = kit.body(target),
    scale = sizeOf(kit, target),
    feet = kit.feet(target),
    quat = show(aim(kit, use.f, target));
  data.boomed = true;
  for (const shard of stuck)
    kit.burst(kit.body(shard.t).add(shard.off), 5, 3.4, [palette[0], palette[1], palette[3]], 26, {
      size: 3,
      dir: shard.d.clone().negate(),
      spread: 0.8,
    });
  (kit.pop(body, 13 * scale, palette[0], 12, false),
    kit.pop(body, 8 * scale, palette[2], 8),
    kit.spawn(14, (progress) => {
      for (let i = 0; i < 2; i++)
        fullCircle(
          kit,
          body,
          roll(quat.clone().multiply(yawQuat(i * 1.57)), progress * 2),
          (8 + 30 * easeOut(progress)) * scale,
          3.4 * (1 - progress) + 0.6,
          palette[i],
          1 - progress * progress,
          false,
          10,
        );
    }));
  for (let i = 0; i < 2; i++)
    after(kit, i * 4, () => kit.shock(vec3(feet.x, 0.8, feet.z), 6, (40 + i * 16) * scale, palette[i], 18, 4, false));
  kit.spawn(12, (progress, age, seed) => {
    for (let i = 0; i < 8; i++) {
      const angle = i * 0.785 + kit.rnd(seed, i),
        dir = vec3(Math.cos(angle), kit.srnd(seed, i + 9) * 0.6, Math.sin(angle)).normalize();
      drawShard(
        kit,
        body.clone().addScaledVector(dir, (10 + 36 * easeOut(progress)) * scale),
        dir,
        12 * scale * (1 - progress * 0.5),
        3.6 * scale,
        palette,
        1 - progress * progress,
      );
    }
  });
}
// Psyshock: while live, until the shards go off, the six shards not yet thrown float on an arch over the user, pointing out
// from its body and bobbing, over a ring at its feet. Each hit throws the next shard into the target in 5 frames; it sticks there
// (data.stuck: target, offset, direction, length, width) and follows the target, with a few chips and a small spike burst. While
// shards are stuck a ring pulses at the target's feet. On a hit from the third on that does at least 1.75 × the biggest damage
// before it, or 7 frames after the move ends, they all go off (detonateShards); later hits only pop. A miss throws three shards
// into the ground past the target. The move's own 2D glows are hidden.
const PSYSHOCK = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame,
        palette = PSYSHOCK_COLORS,
        dir = aim(kit, user, use.t);
      if (use.live && !data.boomed) {
        const grow = easeOut(use.age / 10),
          count = 6;
        for (let i = data.sent || 0; i < count; i++) {
          const pos = fanPoint(kit, user, dir, i, count),
            shardDir = pos.clone().sub(kit.body(user)).normalize();
          drawShard(kit, pos.add(vec3(0, Math.sin(frame * 0.15 + i) * 1.5, 0)), shardDir, 15 * grow, 4.8 * grow, palette);
        }
        kit.ring(kit.feet(user).setY(0.8), (user.radius || 12) * 1.6, 2.2, palette[0], 0.6, false);
      }
      const stuck = data.stuck;
      if (!stuck || !stuck.length || data.boomed) return;
      for (const shard of stuck) drawShard(kit, kit.body(shard.t).add(shard.off), shard.d, shard.L, shard.r, palette);
      const target = stuck[0].t,
        pulse = 0.5 + 0.5 * Math.sin(frame * 0.6);
      (kit.ring(kit.feet(target).setY(0.8), (target.radius || 12) * (1.4 + 0.3 * pulse), 2.4, palette[0], 0.5 + 0.4 * pulse, false),
        !use.live && frame - use.ended > 6 && detonateShards(use, kit, target));
    },
    hit(use, kit, hit) {
      const data = use.data,
        user = use.f,
        target = hit.t,
        palette = PSYSHOCK_COLORS,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        targetRadius = target.radius || 12,
        seed = use.seed + hit.n * 37,
        bigHit = hit.n >= 2 && hit.d >= 1.75 * (data.maxD || 1e9);
      if (((data.maxD = Math.max(data.maxD || 0, hit.d)), data.boomed)) {
        kit.pop(kit.body(target), 6 * scale, palette[0], 9, false);
        return;
      }
      if (bigHit) {
        detonateShards(use, kit, target);
        return;
      }
      const sent = data.sent || 0;
      data.sent = sent + 1;
      const start = fanPoint(kit, user, dir, Math.min(sent, 5), 6),
        side = perp(dir),
        offset = dir
          .clone()
          .multiplyScalar(-targetRadius * 0.55)
          .addScaledVector(side, kit.srnd(seed, 2) * targetRadius * 0.7)
          .add(vec3(0, kit.srnd(seed, 3) * kit.H(target) * 0.25, 0)),
        end = kit.body(target).add(offset),
        shardDir = end.clone().sub(start).normalize(),
        length = 17 * scale,
        width = 5 * scale;
      (kit.spawn(5, (progress, age) => {
        const pos = start.clone().lerp(end, age / 5);
        (drawShard(kit, pos, shardDir, length, width, palette),
          kit.bar(start.clone().lerp(end, Math.max(0, age / 5 - 0.4)), pos, 2, palette[2], 0.7, true));
      }),
        after(kit, 5, () => {
          ((data.stuck ||= []).push({
            t: target,
            off: offset.clone().addScaledVector(shardDir, -length * 0.25),
            d: shardDir,
            L: length,
            r: width,
          }),
            kit.burst(end, 4, 2.2, [palette[0], palette[1]], 18, {
              size: 2.2,
              dir: shardDir.clone().negate(),
              spread: 0.9,
            }),
            spikeBurst(kit, end, facing(dir), 8 * scale, palette, 7, 5, seed));
        }));
    },
    miss(use, kit, hit) {
      throwShards(use, kit, hit.t || use.t, 0, false, {
        C: PSYSHOCK_COLORS,
        n: 3,
      });
    },
  },
  // Poltergeist's colours: a ghostly purple palette, the grey-browns of the haunted objects and the near black of their shadows.
  POLTERGEIST_COLORS = [
    [120, 84, 214],
    [176, 140, 255],
    [236, 222, 255],
    [56, 30, 120],
  ],
  OBJECT_COLORS = [
    [132, 116, 104],
    [92, 78, 74],
    [176, 160, 144],
  ],
  SHADOW_DARK = [30, 22, 34],
  // Where the index-th of count haunted objects floats, age frames into the move: round the target at angle index × TAU / count
  // + 0.5, its radius × 2.5 + 18 out, lifted over 14 frames (each one 3 frames after the one before) to 0.8–1.2 × the target's
  // height and bobbing. Returns { p: the point, lift: 0–1 }.
  objectPlace = (kit, use, target, index, count, age) => {
    const angle = (index * TAU) / count + 0.5,
      reach = (target.radius || 12) * 2.5 + 18,
      lift = easeOut(Math.max(0, age - index * 3) / 14);
    return {
      p: vec3(
        target.x + Math.cos(angle) * reach,
        1 + lift * kit.H(target) * (0.8 + 0.4 * kit.rnd(use.seed, index)) + Math.sin(age * 0.12 + index * 2) * 2 * lift,
        target.y + Math.sin(angle) * reach,
      ),
      lift: lift,
    };
  };
/**
 * A haunted object at pos, tumbling by spin: a grey-brown box with a lighter lid, a purple spike hanging under it and a thin light
 * purple plate at its base.
 */
function drawObject(kit, pos, size, spin, index, alpha = 1) {
  (kit.box(pos, [size * 1.5, size, size * 1.2], OBJECT_COLORS[index % 3], alpha, {
    yaw: spin,
    pitch: spin * 0.6,
  }),
    kit.box(pos.clone().add(vec3(0, size * 0.5, 0)), [size * 1.1, size * 0.4, size * 0.9], OBJECT_COLORS[2], alpha, {
      yaw: spin,
      pitch: spin * 0.6,
    }),
    kit.spike(pos.clone().add(vec3(0, -size * 0.5, 0)), size * 1.5, size * 1.1, POLTERGEIST_COLORS[0], alpha, {
      dir: vec3(0, -1, 0),
    }),
    kit.box(pos.clone().add(vec3(0, -size * 0.52, 0)), [size * 1.6, size * 0.16, size * 1.3], POLTERGEIST_COLORS[1], alpha, {
      yaw: spin,
      pitch: spin * 0.6,
    }));
}
// Poltergeist: while live, five objects rise one after another round the target and hover there, bobbing and tumbling, each over
// a dark shadow on the ground (the shadow stays after the object is thrown) and shedding bits while it rises; a purple cube spins
// in a glow over the user's head and a purple ring circles the target. Each hit throws one object into the target's body in 5
// frames along a fading purple bar; on a big hit (from the third on, at least 1.75 × the biggest damage before it), or when only
// one is left, all that remain. 5 frames on: a pop, a burst of cubes and a shock ring, bigger when several were thrown, and then
// also a spike burst, dark smoke and a ground burst in the objects' colours. The move's own 2D glows are hidden.
const POLTERGEIST = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        target = use.t,
        frame = kit.frame,
        palette = POLTERGEIST_COLORS,
        count = 5;
      if (!use.live) return;
      ((data.gone ||= []), (data.p ||= []));
      const size = Math.max(13, kit.H(target) * 0.4);
      for (let i = 0; i < count; i++) {
        const place = objectPlace(kit, use, target, i, count, use.age);
        ((data.p[i] = place.p),
          groundDisc(kit, vec3(place.p.x, 0, place.p.z), size * 0.9, SHADOW_DARK, 0.7 * Math.min(1, place.lift * 3)),
          !data.gone[i] &&
            (drawObject(kit, place.p, size, frame * 0.05 + i, i),
            place.lift > 0.05 &&
              place.lift < 0.9 &&
              kit.box(
                vec3(
                  place.p.x + kit.srnd(frame, i) * 4,
                  place.p.y - size - 3 * kit.rnd(frame, i + 5),
                  place.p.z + kit.srnd(frame, i + 9) * 4,
                ),
                1.9,
                OBJECT_COLORS[i % 3],
                0.9,
              )));
      }
      const overHead = kit.head(user).add(vec3(0, 8, 0));
      (kit.box(overHead, 3 + Math.sin(frame * 0.4), palette[1], 1, {
        yaw: frame * 0.2,
        pitch: frame * 0.15,
      }),
        kit.glow(overHead, 9, palette[0], 0.4),
        kit.ring(kit.feet(target).setY(0.8), (target.radius || 12) * 2.5 + 18, 3, palette[0], 0.8, false));
    },
    hit(use, kit, hit) {
      const data = use.data,
        target = hit.t,
        palette = POLTERGEIST_COLORS,
        body = kit.body(target),
        scale = sizeOf(kit, target),
        count = 5,
        size = Math.max(13, kit.H(target) * 0.4);
      ((data.gone ||= []), (data.p ||= []));
      const bigHit = hit.n >= 2 && hit.d >= 1.75 * (data.maxD || 1e9);
      data.maxD = Math.max(data.maxD || 0, hit.d);
      const remaining = [];
      for (let i = 0; i < count; i++) data.gone[i] || remaining.push(i);
      const thrown = bigHit || remaining.length <= 1 ? remaining : [remaining[0]];
      for (const index of thrown) {
        data.gone[index] = true;
        const from = (data.p[index] || objectPlace(kit, use, target, index, count, 40).p).clone();
        (kit.spawn(5, (progress, age) => {
          const pos = from.clone().lerp(body, (age / 5) * 0.85);
          (drawObject(kit, pos, size, age * 0.6 + index, index), kit.bar(from, pos, size * 0.5, palette[0], 0.9 * (1 - progress)));
        }),
          kit.spawn(16, (progress) => {
            const alpha = 1 - progress;
            kit.bar(from, body, size * 0.36 * alpha, palette[1], alpha);
          }));
      }
      after(kit, 5, () => {
        const power = thrown.length > 1 ? 1.6 : 0.9;
        (kit.pop(body, 8 * scale * power, palette[0], 10, false),
          kit.burst(body, Math.round(8 * power), 3, [OBJECT_COLORS[0], OBJECT_COLORS[1], palette[0], OBJECT_COLORS[2]], 28, {
            size: 3.4,
          }),
          kit.shock(kit.feet(target).setY(0.8), 4, 28 * scale * power, palette[1], 16, 3, false),
          thrown.length > 1 &&
            (spikeBurst(kit, body, show(aim(kit, use.f, target)), 16 * scale, palette, 10, 8, use.seed),
            kit.puffs(body, 6, 5, [70, 56, 90], 30, 12),
            groundBurst(kit, kit.feet(target), 0.7 * scale, OBJECT_COLORS)));
      });
    },
  },
  EXPLOSION_COLORS = [
    [255, 120, 30],
    [255, 196, 60],
    [255, 246, 190],
    [120, 36, 20],
  ],
  SMOKE_COLORS = [
    [60, 52, 52],
    [92, 82, 80],
    [40, 34, 36],
  ];
/**
 * Explosion's blast, once per use (data.fired), at data.c (the user's body while it was live) or else the user's body: three solid
 * pops (hot, light, main) up to 64 across, a flash, three shock rings 4 frames apart, a burst of 34 fire and smoke cubes, a
 * mushroom cloud for 64 frames (a column of nine boxes and a ring of twelve big ones rising and spreading, fading over the last
 * 45%) and a dark scorch disc on the ground that fades over 90 frames.
 */
function explode(use, kit) {
  const data = use.data;
  if (data.fired) return;
  data.fired = true;
  const palette = EXPLOSION_COLORS,
    centre = data.c || kit.body(use.f),
    ground = vec3(centre.x, 0.8, centre.z),
    blastSize = 80;
  (kit.pop(centre, blastSize * 0.42, palette[2], 9, false),
    kit.pop(centre, blastSize * 0.62, palette[1], 16, false),
    kit.pop(centre, blastSize * 0.8, palette[0], 20, false),
    kit.flash(centre, blastSize * 1.2, palette[0], 12, 0.3));
  for (let i = 0; i < 3; i++) after(kit, i * 4, () => kit.shock(ground, 10, blastSize * (1.3 + i * 0.3), palette[i % 2], 24, 6, false));
  (kit.burst(centre, 34, 5.6, [palette[0], palette[1], palette[3], SMOKE_COLORS[0]], 44, {
    size: 4.2,
    up: 0.6,
  }),
    kit.spawn(64, (progress, age, seed) => {
      const rise = easeOut(progress * 1.6),
        alpha = progress > 0.55 ? 1 - (progress - 0.55) / 0.45 : 1;
      for (let i = 0; i < 9; i++)
        kit.box(
          vec3(centre.x + kit.srnd(seed, i) * 5, 6 + i * 9 * rise, centre.z + kit.srnd(seed, i + 9) * 5),
          (11 - i * 0.4) * (0.6 + 0.4 * rise),
          i % 3 === 0 ? palette[0] : SMOKE_COLORS[i % 3],
          alpha,
          {
            yaw: i + age * 0.04,
          },
        );
      for (let i = 0; i < 12; i++) {
        const angle = i * 0.524 + age * 0.02,
          reach = (10 + 22 * rise) * (0.6 + 0.4 * kit.rnd(seed, i + 30));
        kit.box(
          vec3(centre.x + Math.cos(angle) * reach, 14 + 84 * rise + kit.srnd(seed, i + 50) * 6, centre.z + Math.sin(angle) * reach),
          12 + 6 * kit.rnd(seed, i + 70),
          i % 4 === 0 ? palette[0] : SMOKE_COLORS[i % 3],
          alpha,
          {
            yaw: angle,
          },
        );
      }
    }),
    kit.spawn(90, (progress) => groundDisc(kit, ground, blastSize * 0.55, [36, 30, 30], 0.7 * (1 - progress * progress))));
}
// Explosion: while live until it goes off, a see-through fire ball swells and pulses round the user's body (faster as it charges
// over 30 frames), ten sparks are drawn in to it, and a dark ring closes in round a pulsing light one at its feet. The first hit
// sets off the blast (explode); each hit adds an impact and smoke on the target. If the move ends without a hit after more than 20
// frames, the blast goes off then. The move's own 2D glows are hidden.
const EXPLOSION = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame;
      if (!use.live || data.fired) return;
      const palette = EXPLOSION_COLORS,
        body = (data.c = kit.body(user)),
        radius = user.radius || 12,
        height = kit.H(user),
        charge = Math.min(1, use.age / 30),
        pulse = 0.5 + 0.5 * Math.sin(use.age * (0.3 + 0.6 * charge)),
        swell = 1 + 0.15 * pulse;
      kit.ball(body, [radius * 1.3 * swell, height * 0.6 * swell, radius * 1.3 * swell], palette[0], 0.25 + 0.25 * charge * pulse, {
        yaw: frame * 0.1,
      });
      for (let i = 0; i < 10; i++) {
        const angle = i * 0.628 + frame * 0.2,
          inward = 1 - ((frame * 0.05 * (1 + charge) + i * 0.1) % 1),
          reach = radius * (0.8 + 2.6 * inward);
        kit.box(
          vec3(
            body.x + Math.cos(angle) * reach,
            body.y + Math.sin(angle * 1.7 + i) * height * 0.4 * inward,
            body.z + Math.sin(angle) * reach,
          ),
          3.2,
          i % 2 ? palette[1] : palette[0],
          1 - inward * 0.5,
          {
            yaw: angle,
          },
        );
      }
      const phase = (use.age * (0.05 + 0.08 * charge)) % 1,
        feet = kit.feet(user).setY(0.8);
      (kit.ring(feet, radius * (3.4 - 2.4 * phase), 3, palette[3], 0.9, false),
        kit.ring(feet, radius * 1.2, 2.2, palette[1], 0.6 + 0.4 * pulse, false));
    },
    hit(use, kit, hit) {
      explode(use, kit);
      const target = hit.t,
        targetBody = kit.body(target);
      (impact(kit, targetBody, EXPLOSION_COLORS, 1.5 * sizeOf(kit, target), aim(kit, use.f, target)),
        kit.puffs(targetBody, 5, 5, SMOKE_COLORS[1], 30, 10));
    },
    end(use, kit) {
      use.age > 20 && explode(use, kit);
    },
  },
  // Agility's colours (sky blue, pale blue, white, deep blue) and its pixel chevron pointing up.
  AGILITY_COLORS = [
    [110, 200, 255],
    [190, 232, 255],
    [255, 255, 255],
    [60, 120, 230],
  ],
  CHEVRON_SHAPE = ['..#..', '.###.', '##.##', '#...#'],
  // Agility (start notes the sum of the user's stat stages): while live and over 12 frames after, four box afterimages of the
  // user (a body and a head) keep sliding out to its sides, two ahead and two behind, tied to it by light bars and fading as they
  // go; ten streaks race round its feet and three pixel chevrons rise past its body. At the end a shock ring, and if its stat
  // stages went up, two big blue arrows rising.
  AGILITY = {
    start(use) {
      use.data.s0 = stageSum(use.f);
    },
    frame(use, kit) {
      const user = use.f,
        frame = kit.frame,
        fade = endProgress(use, kit, 12);
      if (fade >= 1) return;
      const palette = AGILITY_COLORS,
        dir = aim(kit, user, use.t),
        side = perp(dir),
        radius = user.radius || 12,
        height = kit.H(user),
        body = kit.body(user),
        feet = kit.feet(user),
        alpha = Math.min(1, use.age / 6) * (1 - fade),
        yaw = yawOf(dir),
        quat = show(dir);
      for (let i = 0; i < 4; i++) {
        const phase = (frame * 0.09 + i * 0.25) % 1,
          sideSign = i % 2 ? 1 : -1,
          ghostAlpha = alpha * (phase < 0.45 ? 1 : 1 - (phase - 0.45) / 0.55),
          color = i % 2 ? palette[0] : palette[3],
          ghostPos = body
            .clone()
            .addScaledVector(side, sideSign * (radius * 1.3 + 4) * (1 + 2.2 * phase))
            .addScaledVector(dir, (i < 2 ? 1 : -1) * radius * 0.8 * phase),
          shrink = 1 - phase * 0.25;
        (kit.box(
          ghostPos.clone().add(vec3(0, -height * 0.08, 0)),
          [radius * 1.1 * shrink, height * 0.5 * shrink, radius * 0.9 * shrink],
          color,
          ghostAlpha,
          {
            yaw: yaw,
          },
        ),
          kit.box(
            ghostPos
              .clone()
              .add(vec3(0, height * 0.32 * shrink, 0))
              .addScaledVector(dir, radius * 0.3),
            [radius * 0.8 * shrink, height * 0.3 * shrink, radius * 0.75 * shrink],
            palette[1],
            ghostAlpha,
            {
              yaw: yaw,
            },
          ),
          kit.bar(body.clone().addScaledVector(side, sideSign * radius), ghostPos, 2.6, palette[2], ghostAlpha * 0.9, false, 1.6),
          kit.bar(
            body
              .clone()
              .addScaledVector(side, sideSign * radius)
              .add(vec3(0, height * 0.25, 0)),
            ghostPos.clone().add(vec3(0, height * 0.25, 0)),
            1.6,
            palette[1],
            ghostAlpha * 0.8,
            false,
            1.2,
          ));
      }
      for (let i = 0; i < 10; i++) {
        const angle = i * 0.628 + frame * 0.45;
        kit.box(
          vec3(feet.x + Math.cos(angle) * (radius * 2 + 4), feet.y + 1.5 + (i % 3) * 3, feet.z + Math.sin(angle) * (radius * 2 + 4)),
          [2.4, 2.4, 14],
          i % 2 ? palette[1] : palette[0],
          alpha * 0.95,
          {
            yaw: -angle,
          },
        );
      }
      for (let i = 0; i < 3; i++) {
        const phase = (frame * 0.035 + i / 3) % 1;
        kit.voxels(
          CHEVRON_SHAPE,
          body
            .clone()
            .add(vec3(0, -height * 0.3 + phase * height * 1.3, 0))
            .addScaledVector(vec3(1, 0, 0).applyQuaternion(quat), (i - 1) * (radius + 12)),
          3.2,
          quat,
          palette[i % 2 ? 3 : 0],
          alpha * Math.min(1, Math.sin(phase * Math.PI) * 2),
          false,
          1.3,
        );
      }
    },
    end(use, kit) {
      const user = use.f;
      (kit.shock(kit.feet(user).setY(0.8), 6, 44, AGILITY_COLORS[0], 16, 3.4, false),
        stageSum(user) > use.data.s0 && statArrows(kit, user, show(aim(kit, user, use.t)), false, 2, 0, AGILITY_COLORS[0], 3));
    },
  },
  // Magnitude's earth tones and the near black of its cracks.
  MAGNITUDE_COLORS = [
    [176, 136, 84],
    [214, 182, 128],
    [250, 236, 200],
    [110, 80, 46],
  ],
  CRACK_DARK = [44, 30, 20];
/**
 * Starts Magnitude's quake now (data.t0) at the user's feet on the ground (data.c): its reach data.R is the distance to target +
 * 40, kept within 110–170, and data.ang the board angle toward target. Throws up rock cubes and dust.
 */
function startQuake(use, kit, target) {
  const data = use.data,
    user = use.f,
    palette = MAGNITUDE_COLORS,
    rockColors = [palette[0], palette[3], palette[1]],
    centre = (data.c = kit.feet(user));
  ((centre.y = 0),
    (data.t0 = kit.frame),
    (data.R = Math.max(110, Math.min(170, Math.hypot(target.x - user.x, target.y - user.y) + 40))),
    (data.ang = Math.atan2(target.y - user.y, target.x - user.x)),
    kit.burst(vec3(centre.x, 2, centre.z), 22, 4.2, rockColors, 38, {
      size: 3.6,
      up: 1.1,
      grav: 0.2,
    }),
    kit.puffs(vec3(centre.x, 3, centre.z), 8, 5, palette[1], 34, 24));
}
// Magnitude: before the quake, while live, a ring widens and fades at the user's feet with nine pebbles hopping round it, and over
// its head a seismograph reads: a red zigzag line that swings harder as it charges over 20 frames, over a dark base line. The
// quake starts when the user lands after a jump (it rose above 5, then came below 1) or on the first hit (startQuake). For 70
// frames from then: five rings of rock slabs spring up out to the reach one after another (4 frames apart) and sink over 26
// frames, three shock rings spread, and three dark cracks run out toward the target and 0.9 rad to either side, fading over the
// last 20 frames. Each hit: a ground burst, a flash and four rock spikes at the target. The move's own 2D glows are hidden.
const MAGNITUDE = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame,
        palette = MAGNITUDE_COLORS,
        rockColors = [palette[0], palette[3], palette[1]];
      if (
        (use.live &&
          data.t0 == null &&
          ((user.z || 0) > 5 ? (data.air = true) : data.air && (user.z || 0) < 1 && startQuake(use, kit, use.t)),
        data.t0 == null)
      ) {
        if (!use.live) return;
        const feet = kit.feet(user),
          swirlRadius = (user.radius || 12) * 1.6 + 6,
          charge = Math.min(1, use.age / 20),
          phase = (use.age * 0.06) % 1;
        kit.ring(vec3(feet.x, 0.8, feet.z), swirlRadius * (0.5 + phase), 3, palette[1], 0.7 * (1 - phase), false);
        for (let i = 0; i < 9; i++) {
          const angle = i * 0.7 + kit.rnd(use.seed, i),
            distance = swirlRadius * (0.6 + 0.6 * kit.rnd(use.seed, i + 20)),
            bounce = Math.abs(Math.sin(use.age * 0.45 + i * 1.9)) * 7 * charge;
          kit.box(
            vec3(feet.x + Math.cos(angle) * distance, 1.5 + bounce, feet.z + Math.sin(angle) * distance),
            2.8 + 2.4 * kit.rnd(use.seed, i + 40),
            rockColors[i % 3],
            1,
            {
              yaw: angle + use.age * 0.1,
            },
          );
        }
        const meterPos = kit.feet(user).add(vec3(0, kit.H(user) + 16, 0)),
          quat = show(aim(kit, user, use.t)),
          across = vec3(1, 0, 0).applyQuaternion(quat);
        let previous = null;
        for (let i = 0; i <= 10; i++) {
          const wiggle = (2 + 9 * charge) * Math.sin(i * 1.9 + frame * 0.6) * Math.sin((i / 10) * Math.PI),
            point = meterPos
              .clone()
              .addScaledVector(across, (i - 5) * 3.6)
              .add(vec3(0, wiggle, 0));
          (previous && kit.bar(previous, point, 2, [226, 60, 50], 1), (previous = point));
        }
        kit.bar(
          meterPos
            .clone()
            .addScaledVector(across, -20)
            .add(vec3(0, -13, 0)),
          meterPos
            .clone()
            .addScaledVector(across, 20)
            .add(vec3(0, -13, 0)),
          1.8,
          palette[3],
          1,
        );
        return;
      }
      const quakeAge = frame - data.t0;
      if (quakeAge > 70 || quakeAge < 0) return;
      const centre = data.c,
        reach = data.R,
        alpha = quakeAge > 50 ? 1 - (quakeAge - 50) / 20 : 1;
      for (let ring = 0; ring < 5; ring++) {
        const ringRadius = 24 + (ring * (reach - 24)) / 4,
          ringAge = quakeAge - ring * 4,
          count = 7 + ring * 3;
        if (ringAge < 0) continue;
        const rise = Math.sin(Math.min(1, ringAge / 26) * Math.PI);
        if (!(rise <= 0.01))
          for (let i = 0; i < count; i++) {
            const rand = kit.rnd(use.seed, ring * 100 + i),
              angle = ((i + rand * 0.6) * TAU) / count + ring * 0.9,
              slabHeight = (8 + 3 * ring + 8 * rand) * rise,
              slabWidth = 6 + 5 * rand,
              tilt = vec3(Math.cos(angle) * 0.4, 1, Math.sin(angle) * 0.4).normalize();
            kit.box(
              vec3(centre.x + Math.cos(angle) * ringRadius, slabHeight * 0.5 - 1, centre.z + Math.sin(angle) * ringRadius),
              [slabWidth, slabHeight, slabWidth * 0.75],
              rockColors[(i + ring) % 3],
              1,
              {
                dir: tilt,
                yaw: angle,
              },
            );
          }
      }
      for (let i = 0; i < 3; i++) {
        const progress = (quakeAge - i * 5) / 26;
        progress > 0 &&
          progress < 1 &&
          kit.ring(
            vec3(centre.x, 0.8, centre.z),
            8 + (reach - 8) * easeOut(progress),
            5 * (1 - progress * 0.6),
            palette[1],
            1 - progress * progress,
            false,
          );
      }
      for (let crack = 0; crack < 3; crack++) {
        const angle = data.ang + (crack - 1) * 0.9,
          steps = 8,
          shown = Math.min(steps, quakeAge / 1.4);
        let previous = vec3(centre.x, 0.9, centre.z);
        for (let step = 1; step <= shown; step++) {
          const along = (reach * 0.9 * step) / steps,
            jitter = kit.srnd(use.seed, crack * 20 + step) * 7,
            point = vec3(
              centre.x + Math.cos(angle) * along - Math.sin(angle) * jitter,
              0.9,
              centre.z + Math.sin(angle) * along + Math.cos(angle) * jitter,
            );
          (kit.bar(previous, point, 4, CRACK_DARK, alpha, false, 1.3), (previous = point));
        }
      }
    },
    hit(use, kit, hit) {
      // user is not used.
      const data = use.data,
        user = use.f,
        target = hit.t,
        palette = MAGNITUDE_COLORS,
        rockColors = [palette[0], palette[3], palette[1]];
      data.t0 == null && startQuake(use, kit, target);
      const targetFeet = kit.feet(target);
      (groundBurst(kit, targetFeet, 0.8 * sizeOf(kit, target), rockColors),
        kit.flash(kit.body(target), 14, palette[1], 8, 0.4),
        kit.spikes(targetFeet, 4, (target.radius || 12) * 0.9, kit.H(target) * 0.9, rockColors, 40, {
          lean: 0.5,
          wide: 0.3,
        }));
    },
  },
  // Floral Healing's colours: pinks for the petals, two leaf greens, the yellow of flower centres and the green of the plus signs.
  FLORAL_COLORS = [
    [255, 130, 190],
    [255, 190, 222],
    [255, 240, 246],
    [226, 70, 140],
  ],
  LEAF_GREENS = [
    [92, 200, 60],
    [36, 120, 40],
  ],
  FLOWER_YELLOW = [255, 220, 90],
  HEAL_GREEN = [110, 230, 130];
/** A small flat flower at pos: five petal boxes of color round a yellow centre, turned by spin; size is the petals' reach. */
function drawFlower(kit, pos, size, spin, alpha = 1, color = FLORAL_COLORS[0]) {
  for (let i = 0; i < 5; i++) {
    const angle = spin + (i * TAU) / 5;
    kit.box(
      vec3(pos.x + Math.cos(angle) * size, pos.y, pos.z + Math.sin(angle) * size),
      [size * 1.3, size * 0.5, size * 0.9],
      color,
      alpha,
      {
        yaw: -angle,
      },
    );
  }
  kit.box(pos.clone().add(vec3(0, size * 0.2, 0)), size * 0.8, FLOWER_YELLOW, alpha, {
    yaw: spin,
  });
}
// Floral Healing (start notes the user's hp): while live and over 18 frames after, a big flower opens at the user's feet over 18
// frames (eight pink petals unfolding from curled up to lying open, four green leaves under them and a yellow centre), and seven
// small flowers rise round the user in a turning spiral; while its hp is over 0.5 above the start, four green plus signs rise
// round its body. At the end a shock ring, and if it was healed, twelve petals thrown out from its upper body.
const FLORAL_HEALING = {
    start(use) {
      use.data.hp0 = use.f.hp;
    },
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame,
        fade = endProgress(use, kit, 18);
      if (fade >= 1) return;
      const feet = kit.feet(user),
        radius = Math.max(13, user.radius || 12),
        height = Math.max(26, kit.H(user)),
        alpha = Math.min(1, use.age / 8) * (1 - fade),
        bloom = easeOut(use.age / 18);
      for (let i = 0; i < 8; i++) {
        const angle = i * 0.785 + 0.2,
          reach = radius * (0.9 + 1.1 * bloom),
          curl = (1 - bloom) * 0.9 + 0.15;
        kit.box(
          vec3(feet.x + Math.cos(angle) * reach, 2 + reach * curl * 0.4, feet.z + Math.sin(angle) * reach),
          [radius * 1.5, 1.8, radius * 0.95],
          i % 2 ? FLORAL_COLORS[0] : FLORAL_COLORS[1],
          alpha,
          {
            yaw: -angle,
            roll: curl,
          },
        );
      }
      for (let i = 0; i < 4; i++) {
        const angle = i * 1.571 + 0.6,
          reach = radius * (1.6 + 0.9 * bloom);
        kit.box(
          vec3(feet.x + Math.cos(angle) * reach, 1.2, feet.z + Math.sin(angle) * reach),
          [radius * 1.1, 1.1, radius * 0.6],
          LEAF_GREENS[i % 2],
          alpha,
          {
            yaw: -angle,
          },
        );
      }
      groundDisc(kit, feet, radius * 0.8, FLOWER_YELLOW, alpha * 0.9, 0.9);
      for (let i = 0; i < 7; i++) {
        const phase = (frame * 0.012 + i / 7) % 1,
          angle = i * 0.9 + frame * 0.09;
        drawFlower(
          kit,
          vec3(
            feet.x + Math.cos(angle) * (radius * 1.5 + 3),
            feet.y + 3 + phase * (height + 8),
            feet.z + Math.sin(angle) * (radius * 1.5 + 3),
          ),
          3.2,
          frame * 0.1 + i,
          alpha * Math.sin(phase * Math.PI),
          i % 2 ? FLORAL_COLORS[0] : FLORAL_COLORS[3],
        );
      }
      if (user.hp > data.hp0 + 0.5) {
        const quat = show(aim(kit, user, use.t));
        for (let i = 0; i < 4; i++) {
          const phase = (frame * 0.03 + i / 4) % 1;
          kit.voxels(
            'plus',
            kit
              .body(user)
              .add(
                vec3(kit.srnd(use.seed, i) * radius * 1.4, -height * 0.3 + phase * height * 1.4, kit.srnd(use.seed, i + 9) * radius * 1.4),
              ),
            1.8,
            quat,
            HEAL_GREEN,
            alpha * Math.sin(phase * Math.PI),
            false,
            1.2,
          );
        }
      }
    },
    end(use, kit) {
      const user = use.f;
      (kit.shock(kit.feet(user).setY(0.8), 6, 44, FLORAL_COLORS[1], 18, 3.4, false),
        user.hp > use.data.hp0 + 0.5 &&
          flutterBurst(
            kit,
            kit.body(user).add(vec3(0, kit.H(user) * 0.4, 0)),
            12,
            [FLORAL_COLORS[0], FLORAL_COLORS[1], FLORAL_COLORS[3]],
            use.seed,
            44,
          ));
    },
  },
  // Slash's palette: gold, light gold, near white and bronze.
  SLASH_COLORS = [
    [236, 200, 124],
    [255, 232, 176],
    [255, 252, 240],
    [156, 118, 62],
  ],
  // Slash: while live before any hit, three claws (pale spikes over dark ones) grow over 8 frames, curving up in front of the user
  // at one side, and a white spark keeps gliding up off them. Each hit: a slash sweeps across the target (sweepSlash, tilted 0.75
  // rad one way, then the other, so the hits cross), a gold line with a white core cuts along it in 4 frames and fades, and 3
  // frames later a burst, a flash, a shock ring and a pale star that rises and spins over the target for 16 frames. The move's
  // own glowing and streak 2D particles are hidden.
  SLASH = {
    hideParticles: (visual) => isGlowing(visual) || visual.shape === 'streak',
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const user = use.f,
        dir = aim(kit, user, use.t),
        side = perp(dir),
        radius = user.radius || 12,
        clawBase = kit.front(user, 1.2).add(vec3(0, kit.H(user) * 0.2, 0)),
        grow = easeOut(use.age / 8),
        palette = SLASH_COLORS;
      for (let claw = -1; claw <= 1; claw++) {
        const clawDir = dir
            .clone()
            .multiplyScalar(0.5)
            .add(vec3(0, 0.85, 0))
            .addScaledVector(side, claw * 0.2)
            .normalize(),
          clawPos = clawBase.clone().addScaledVector(side, radius * 0.9 + claw * 3.6);
        (kit.spike(clawPos, 16 * grow, 3.4, palette[2], 1, {
          dir: clawDir,
        }),
          kit.spike(clawPos, 12 * grow, 4.2, palette[3], 1, {
            dir: clawDir,
            yaw: 0.785,
          }));
      }
      const phase = (use.age * 0.12) % 1;
      kit.box(
        clawBase
          .clone()
          .addScaledVector(side, radius * 0.9)
          .add(vec3(0, 15 * phase, 0))
          .addScaledVector(dir, 7 * phase),
        2.6 * Math.sin(phase * Math.PI),
        WHITE,
        1,
        {
          add: true,
          yaw: 0.785,
        },
      );
    },
    hit(use, kit, hit) {
      const palette = SLASH_COLORS,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        contact = near(kit, user, target, dir),
        slashRadius = kit.H(target) * 0.75,
        seed = use.seed + hit.n * 131,
        quat = roll(facing(dir), (hit.n % 2 ? -1 : 1) * 0.75 + kit.srnd(seed, 1) * 0.15),
        across = vec3(1, 0, 0).applyQuaternion(quat),
        along = vec3(0, 1, 0).applyQuaternion(quat),
        from = contact.clone().addScaledVector(along, -slashRadius * 1.15),
        to = contact.clone().addScaledVector(along, slashRadius * 1.15);
      (sweepSlash(kit, contact.clone().addScaledVector(across, -slashRadius * 0.6), quat, slashRadius, palette[3], palette[2], 11, 0.5),
        kit.spawn(20, (progress, age) => {
          const alpha = progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1,
            end = from.clone().lerp(to, Math.min(1, age / 4));
          (kit.bar(from, end, 3.6 * scale, palette[0], alpha), kit.bar(from, end, 1.5 * scale, WHITE, alpha, true));
        }),
        after(kit, 3, () => {
          (kit.burst(contact, 8, 3.2, [palette[0], palette[1], palette[3]], 24, {
            size: 2.8,
            dir: along
              .clone()
              .add(vec3(0, 0.3, 0))
              .normalize(),
            spread: 0.7,
          }),
            kit.flash(contact, 12 * scale, palette[1], 7, 0.35),
            kit.shock(vec3(contact.x, 0.8, contact.z), 4, 26 * scale, palette[1], 14, 2.6, false));
          const starPos = contact.clone().add(vec3(0, kit.H(target) * 0.55, 0)),
            starQuat = show(dir);
          kit.spawn(16, (progress) =>
            kit.voxels(
              'star',
              starPos.clone().add(vec3(0, 8 * easeOut(progress), 0)),
              2 * scale * (1 - progress * 0.3),
              roll(starQuat, progress * 2),
              palette[1],
              1 - progress * progress,
              false,
              1.2,
            ),
          );
        }));
    },
  },
  // The water palette and the white of foam (Wave Crash, Hydro Cannon).
  WATER = paletteOf('water'),
  FOAM = [240, 250, 255];
/**
 * Water bursting up round target's feet: ten columns (main or dark, with foam caps; up to 1.7 × its height × scale) rise and fall
 * back over 32 frames as they spread out, three shock rings 4 frames apart, and a dark puddle that spreads and fades over 60.
 */
function splashColumns(kit, target, scale, palette = WATER) {
  const feet = kit.feet(target),
    radius = target.radius || 12,
    height = kit.H(target);
  kit.spawn(32, (progress, age, seed) => {
    const swell = Math.sin(Math.min(1, progress * 1.2) * Math.PI);
    for (let i = 0; i < 10; i++) {
      const angle = i * 0.628 + kit.rnd(seed, i),
        reach = radius * (1.3 + 1.5 * easeOut(progress)),
        columnHeight = height * (0.8 + 0.9 * kit.rnd(seed, i + 9)) * swell * scale;
      (kit.box(
        vec3(feet.x + Math.cos(angle) * reach, columnHeight / 2, feet.z + Math.sin(angle) * reach),
        [6.4, columnHeight, 6.4],
        i % 3 ? palette[0] : palette[3],
        0.92,
        {
          yaw: angle,
        },
      ),
        kit.box(vec3(feet.x + Math.cos(angle) * reach, columnHeight + 1.5, feet.z + Math.sin(angle) * reach), [7, 3, 7], FOAM, 0.95, {
          yaw: angle,
        }));
    }
  });
  for (let i = 0; i < 3; i++)
    after(kit, i * 4, () => kit.shock(vec3(feet.x, 0.8, feet.z), 8, (46 + i * 15) * scale, i % 2 ? FOAM : palette[1], 22, 4.5, false));
  kit.spawn(60, (progress) =>
    groundDisc(kit, feet, radius * (1.6 + 1.2 * easeOut(progress * 3)), palette[3], 0.45 * (1 - progress * progress), 0.85),
  );
}
// Wave Crash: while live before any hit, a wall of water stands in front of the user, turned the way it moves: nine bobbing
// columns, each with a dark back and a foam cap, the middle ahead and the sides swept back, tallest halfway out. It rises over 14
// frames, to full height only while the user rushes (else 0.6). While rushing, foam drops fly back off its crest and speed lines
// trail; standing, a ring widens at its feet. Each hit: an impact (× 1.6, with foam in the cubes), water columns round the target
// (splashColumns), a burst of spray, and 6 frames later spray and a ring at the user. The move's own glowing 2D particles are
// hidden.
const WAVE_CRASH = {
    hideParticles: isGlowing,
    frame(use, kit) {
      const motion = userMotion(use, kit),
        user = use.f,
        frame = kit.frame;
      if (!use.live || use.hits.length) return;
      const palette = WATER,
        radius = user.radius || 12,
        height = kit.H(user),
        feet = kit.feet(user),
        dir = motion.dir,
        side = perp(dir),
        yaw = yawOf(dir),
        alpha = Math.min(1, use.age / 8),
        grow = easeOut(use.age / 14) * (motion.hot ? 1 : 0.6),
        columns = 9,
        waveWidth = Math.max(48, radius * 4.6),
        waveHeight = Math.max(24, height * 0.95) * grow;
      for (let i = 0; i < columns; i++) {
        const across = (i - (columns - 1) / 2) / ((columns - 1) / 2),
          edge = Math.abs(across),
          columnWidth = waveWidth / columns,
          columnHeight = waveHeight * (0.55 + 0.45 * Math.sin(edge * Math.PI)) * (0.88 + 0.12 * Math.sin(frame * 0.4 + i * 1.3));
        if (columnHeight < 1) continue;
        const base = vec3(feet.x, 0, feet.z)
          .addScaledVector(side, (across * waveWidth) / 2)
          .addScaledVector(dir, radius * 1.7 - edge * waveWidth * 0.55);
        if (
          (kit.box(base.clone().setY(columnHeight / 2), [9, columnHeight, columnWidth * 1.06], palette[0], 0.92 * alpha, {
            yaw: yaw,
          }),
          kit.box(
            base
              .clone()
              .addScaledVector(dir, -8)
              .setY(columnHeight * 0.36),
            [10, columnHeight * 0.72, columnWidth * 1.06],
            palette[3],
            0.9 * alpha,
            {
              yaw: yaw,
            },
          ),
          kit.box(
            base
              .clone()
              .addScaledVector(dir, 5)
              .setY(columnHeight + 1.5),
            [9, 3.6, columnWidth * 0.94],
            FOAM,
            0.95 * alpha,
            {
              yaw: yaw,
            },
          ),
          motion.hot && (frame + i) % 3 === 0)
        ) {
          const dropPos = base.clone().setY(columnHeight + 3);
          kit.spawn(12, (progress, age) =>
            kit.box(
              dropPos
                .clone()
                .add(vec3(0, age * 0.8, 0))
                .addScaledVector(dir, -age * 0.7),
              2.4 * (1 - progress),
              FOAM,
              0.9 * (1 - progress),
            ),
          );
        }
      }
      if (motion.hot) speedLines(kit, kit.body(user), dir, radius, height, [palette[1], FOAM], frame, 4, 1.6);
      else {
        const phase = (use.age * 0.06) % 1;
        kit.ring(vec3(feet.x, 0.8, feet.z), radius * (1 + 1.8 * phase), 3, palette[1], 0.8 * (1 - phase), false);
      }
    },
    hit(use, kit, hit) {
      const palette = WATER,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        contact = near(kit, user, target, dir);
      (impact(kit, contact, palette, 1.6 * scale, dir, {
        cols: [palette[0], palette[1], FOAM],
      }),
        splashColumns(kit, target, 1),
        kit.burst(kit.body(target), 14, 4, [palette[1], FOAM, palette[0]], 34, {
          size: 3,
          up: 1.2,
        }),
        after(kit, 6, () => {
          (kit.burst(kit.body(user), 8, 2.6, [palette[0], FOAM], 22, {
            size: 2.6,
            up: 0.8,
          }),
            kit.shock(kit.feet(user).setY(0.8), 4, 26, palette[1], 14, 3, false));
        }));
    },
  },
  // Pursuit's palette: dark purple, purple, light purple and near black.
  PURSUIT_COLORS = [
    [40, 24, 60],
    [120, 70, 170],
    [214, 120, 255],
    [16, 8, 28],
  ];
/**
 * A pool of shadow on the ground at pos: a near-black disc with a purple ring round it, and five dark cubes going round 0.8 of
 * the way out, each rising from 1.5 to 8.5 high and dropping back.
 */
function drawShadowPool(kit, pos, radius, frame, alpha = 1) {
  (groundDisc(kit, pos, radius, PURSUIT_COLORS[3], 0.85 * alpha, 0.9),
    kit.ring(vec3(pos.x, 1, pos.z), radius * 1.05, 2.2, PURSUIT_COLORS[1], alpha, false));
  for (let i = 0; i < 5; i++) {
    const angle = i * 1.257 + frame * 0.1;
    kit.box(
      vec3(pos.x + Math.cos(angle) * radius * 0.8, 1.5 + ((frame * 0.5 + i * 3) % 7), pos.z + Math.sin(angle) * radius * 0.8),
      2.6,
      i % 2 ? PURSUIT_COLORS[0] : PURSUIT_COLORS[3],
      alpha * 0.9,
      {
        yaw: angle,
      },
    );
  }
}
// Pursuit: before it goes away and before any hit, a shadow pool grows at the user's feet over 14 frames. While the user is hidden
// (away), the pool slides in 22 frames from where it last stood to just past the target (on its far side), bending 26 out to one
// side on the way, with two light purple glowing eyes on its leading edge, and leaves a dark disc every other frame that shrinks
// and fades over 16 frames; dark smoke puffs where it leaves. When the user shows again, a burst and a shock ring. While it rushes
// before any hit: speed lines and an afterimage. Each hit: two near-black and light purple slashes 4 frames apart (tilted 0.75 rad
// one way, then the other), an impact 2 frames in, and seven dark spikes that rise round the target's feet and sink back within
// 22 frames, over a fading dark disc. The move's big glowing 2D particles are hidden.
const PURSUIT = {
    away: true,
    hideParticles: isBigGlow,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        target = use.t,
        frame = kit.frame,
        motion = userMotion(use, kit);
      if (!use.live) return;
      const radius = user.radius || 12,
        palette = PURSUIT_COLORS;
      if (use.away) {
        // data.a0: the frame it went away; data.from: where it left (data.at is where it last stood while shown).
        data.a0 == null &&
          ((data.a0 = frame),
          (data.from = data.at || kit.feet(user)),
          (data.from.y = 0),
          kit.puffs(data.from.clone().setY(4), 5, 4.5, palette[0], 24, 8));
        const dir = vec3(target.x - data.from.x, 0, target.y - data.from.z),
          distance = dir.length() || 1;
        dir.multiplyScalar(1 / distance);
        const goal = kit
            .feet(target)
            .setY(0)
            .addScaledVector(dir, (target.radius || 12) + radius + 4),
          progress = ease(Math.min(1, (frame - data.a0) / 22)),
          side = perp(dir),
          pos = data.from
            .clone()
            .lerp(goal, progress)
            .addScaledVector(side, Math.sin(progress * Math.PI) * 26);
        drawShadowPool(kit, pos, radius * 1.3, frame);
        for (const sideSign of [-1, 1])
          kit.box(
            vec3(pos.x, 2.6, pos.z)
              .addScaledVector(side, sideSign * 3.6)
              .addScaledVector(dir, radius * 0.5),
            [2.2, 1.5, 2.8],
            palette[2],
            1,
            {
              add: true,
              yaw: yawOf(dir),
            },
          );
        if (frame % 2 === 0) {
          const trailPos = pos.clone();
          kit.spawn(16, (fade) => groundDisc(kit, trailPos, radius * (1 - fade), palette[3], 0.6 * (1 - fade), 0.85));
        }
        return;
      }
      ((data.at = kit.feet(user)),
        data.a0 != null &&
          !data.back &&
          ((data.back = true),
          kit.burst(kit.body(user), 10, 3, [palette[3], palette[0], palette[1]], 24, {
            size: 3.2,
            up: 0.8,
          }),
          kit.shock(kit.feet(user).setY(0.8), 4, 30, palette[1], 14, 3, false)),
        data.a0 == null &&
          !use.hits.length &&
          drawShadowPool(kit, kit.feet(user).setY(0), radius * (0.6 + 0.9 * Math.min(1, use.age / 14)), frame),
        motion.hot &&
          !use.hits.length &&
          (speedLines(kit, kit.body(user), motion.dir, radius, kit.H(user), [palette[1], palette[0]], frame, 5, 1.6),
          dropAfterimage(kit, use, palette[3], 0.5)));
    },
    hit(use, kit, hit) {
      const palette = PURSUIT_COLORS,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        contact = near(kit, user, target, dir),
        slashRadius = kit.H(target) * 0.7,
        seed = use.seed + hit.n * 131,
        targetFeet = kit.feet(target).setY(0),
        targetRadius = target.radius || 12;
      for (let i = 0; i < 2; i++)
        after(kit, i * 4, () => {
          const quat = roll(facing(dir), (i ? Math.PI - 0.75 : 0.75) + kit.srnd(seed, i) * 0.15);
          sweepSlash(
            kit,
            contact.clone().addScaledVector(vec3(1, 0, 0).applyQuaternion(quat), -slashRadius * 0.6),
            quat,
            slashRadius,
            palette[3],
            palette[2],
            11,
            0.5,
          );
        });
      (after(kit, 2, () =>
        impact(kit, contact, [palette[1], palette[2], palette[2], palette[3]], 1.1 * scale, dir, {
          cols: [palette[3], palette[0], palette[1]],
        }),
      ),
        kit.spawn(22, (progress, age, burstSeed) => {
          const swell = Math.sin(Math.min(1, progress * 1.3) * Math.PI);
          for (let i = 0; i < 7; i++) {
            const angle = i * 0.9 + kit.rnd(burstSeed, i),
              reach = targetRadius * (0.9 + 0.4 * kit.rnd(burstSeed, i + 9)),
              spikeHeight = kit.H(target) * (0.6 + 0.6 * kit.rnd(burstSeed, i + 20)) * swell;
            kit.spike(
              vec3(targetFeet.x + Math.cos(angle) * reach, 0, targetFeet.z + Math.sin(angle) * reach),
              spikeHeight,
              spikeHeight * 0.3,
              i % 2 ? palette[3] : palette[0],
              1,
              {
                dir: vec3(Math.cos(angle) * 0.4, 1, Math.sin(angle) * 0.4).normalize(),
              },
            );
          }
          groundDisc(kit, targetFeet, targetRadius * 1.8, palette[3], 0.6 * (1 - progress), 0.85);
        }));
    },
  },
  COIN_COLORS = [
    [255, 204, 40],
    [255, 232, 130],
    [255, 252, 220],
    [200, 140, 0],
  ];
/** A gold coin at pos: a flat ball turned by yaw and tipped by pitch, with a lighter, thicker centre that shows on both faces. */
function drawCoin(kit, pos, size, yaw, alpha = 1, pitch = 0) {
  const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));
  (kit.ball(pos, [size, size, size * 0.3], COIN_COLORS[0], alpha, {
    q: quat,
  }),
    kit.ball(pos, [size * 0.62, size * 0.62, size * 0.42], COIN_COLORS[1], alpha, {
      q: quat,
    }));
}
// Pay Day: while live, five coins circle over the user's head, spinning and bobbing, growing out over 10 frames. Each hit: a coin
// flies in 6 frames from over the user's head to a random point on the near side of the target, on a low arc with a light trail;
// then it bounces back and off to a random side, up and down to the ground, where it lies flat, and fades over the last quarter of
// its 30 frames. When it strikes: a pop, a gold spike burst, a star burst and a burst of cubes. The move's 2D visuals stay drawn
// (hide: false); only its big glowing 2D particles are hidden.
const PAY_DAY = {
    hide: false,
    hideParticles: isBigGlow,
    frame(use, kit) {
      if (!use.live) return;
      const user = use.f,
        frame = kit.frame,
        centre = kit.head(user).add(vec3(0, 8, 0)),
        grow = Math.min(1, use.age / 10);
      for (let i = 0; i < 5; i++) {
        const angle = frame * 0.12 + (i * TAU) / 5;
        drawCoin(
          kit,
          centre.clone().add(vec3(Math.cos(angle) * 13 * grow, 4 + Math.sin(frame * 0.2 + i) * 2, Math.sin(angle) * 13 * grow)),
          4.6 * grow,
          frame * 0.3 + i,
        );
      }
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        seed = use.seed + hit.n * 37,
        from = kit.head(user).add(vec3(0, 12, 0)),
        side = perp(dir),
        contact = kit
          .body(target)
          .add(vec3(kit.srnd(seed, 1) * 6, kit.srnd(seed, 2) * kit.H(target) * 0.25, kit.srnd(seed, 3) * 6))
          .addScaledVector(dir, -(target.radius || 12) * 0.6),
        bounceDir = dir.clone().multiplyScalar(-0.6).addScaledVector(side, kit.srnd(seed, 4)).normalize();
      (kit.spawn(36, (progress, age) => {
        if (age <= 6) {
          const share = age / 6,
            flightPos = from.clone().lerp(contact, share);
          ((flightPos.y += Math.sin(share * Math.PI) * 10),
            drawCoin(kit, flightPos, 6 * scale, age * 0.9),
            kit.bar(from.clone().lerp(contact, Math.max(0, share - 0.3)), flightPos, 2, COIN_COLORS[1], 0.6, true));
          return;
        }
        const fall = (age - 6) / 30,
          coinPos = contact.clone().addScaledVector(bounceDir, 30 * fall * scale);
        ((coinPos.y = Math.max(1.6, contact.y + 26 * fall - 70 * fall * fall)),
          drawCoin(kit, coinPos, 6 * scale, age * 0.7, fall > 0.75 ? (1 - fall) / 0.25 : 1, coinPos.y < 2 ? 1.57 : 0.4));
      }),
        after(kit, 6, () => {
          (kit.pop(contact, 6 * scale, COIN_COLORS[0], 8, false),
            spikeBurst(kit, contact, facing(dir), 10 * scale, COIN_COLORS, 8, 6, seed),
            starBurst(kit, contact, show(dir), 0.5 * scale, [COIN_COLORS[1], COIN_COLORS[2]], 3, 16),
            kit.burst(contact, 5, 2.6, [COIN_COLORS[0], COIN_COLORS[1], COIN_COLORS[3]], 22, {
              size: 2.2,
            }));
        }));
    },
  },
  NORMAL = paletteOf('normal'),
  // The colour of dust kicked up off the ground.
  DUST = [176, 160, 130],
  // Tackle: while live before any hit, standing, a charge ring closes in at the user's feet and dust puffs up behind it every 8
  // frames. While it rushes, a wedge of four plates leads in front of its body, facing the way it moves (big and dark at the back,
  // small and near white at the tip), with speed lines, an afterimage and dust every other frame. Each hit: an impact (× 1.2), a
  // spike burst, a star burst and dust at the target's feet; a pixel star in three layers (dark, yellow, near white) pops out at
  // the contact, wobbles and fades over the last 30% of 24 frames; and two shock rings 4 frames apart at the target's feet. The
  // move's own glowing 2D particles are hidden.
  TACKLE = {
    hideParticles: isGlowing,
    frame(use, kit) {
      const motion = userMotion(use, kit),
        user = use.f,
        frame = kit.frame;
      if (!use.live || use.hits.length) return;
      const palette = NORMAL,
        radius = user.radius || 12,
        height = kit.H(user),
        body = kit.body(user),
        dir = motion.dir,
        feet = kit.feet(user);
      if (!motion.hot) {
        (chargeRing(kit, use, palette[0]),
          use.age % 8 === 2 && kit.puffs(vec3(feet.x, 2, feet.z).addScaledVector(dir, -radius), 3, 3.6, DUST, 20, 6, 0.2));
        return;
      }
      const quat = zAxisTo(dir),
        front = body.clone().addScaledVector(dir, radius * 1.3),
        plateSize = Math.max(radius * 1.5, height * 0.55);
      (kit.box(front, [plateSize * 1.7, plateSize * 1.45, 4], palette[3], 1, {
        q: quat,
      }),
        kit.box(front.clone().addScaledVector(dir, 3), [plateSize * 1.3, plateSize * 1.1, 3.4], palette[0], 1, {
          q: quat,
        }),
        kit.box(front.clone().addScaledVector(dir, 5.6), [plateSize * 0.8, plateSize * 0.7, 3], palette[1], 1, {
          q: quat,
        }),
        kit.box(front.clone().addScaledVector(dir, 7.6), [plateSize * 0.36, plateSize * 0.32, 2], palette[2], 1, {
          q: quat,
        }),
        speedLines(kit, body, dir, radius, height, [palette[1], palette[2]], frame, 6, 1.6),
        dropAfterimage(kit, use, palette[0], 0.35),
        frame % 2 === 0 && kit.puffs(vec3(feet.x, 2, feet.z).addScaledVector(dir, -radius), 2, 3.6, DUST, 20, 6, 0.25));
    },
    hit(use, kit, hit) {
      const palette = NORMAL,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        contact = near(kit, user, target, dir);
      (impact(kit, contact, palette, 1.2 * scale, dir),
        spikeBurst(kit, contact, facing(dir), 20 * scale, palette, 12, 8, use.seed + hit.n),
        starBurst(kit, contact, show(dir), 1.5 * scale, [palette[1], palette[0], [255, 214, 60]], 6, 28),
        kit.puffs(kit.feet(target).setY(3), 7, 5.5, DUST, 30, 16));
      {
        const quat = show(dir),
          starPos = contact.clone().addScaledVector(dir, -4),
          starSize = Math.max(4.4 * scale, kit.H(target) * 0.09);
        kit.spawn(24, (progress) => {
          const grow = 0.5 + 0.5 * easeOut(progress * 5),
            alpha = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1,
            spinQuat = roll(quat, 0.3 * Math.sin(progress * 9));
          (kit.voxels('star', starPos, starSize * grow, spinQuat, palette[3], alpha, false, 0.8),
            kit.voxels(
              'star',
              starPos.clone().addScaledVector(dir, -1.5),
              starSize * 0.8 * grow,
              spinQuat,
              [255, 214, 60],
              alpha,
              false,
              1.2,
            ),
            kit.voxels('star', starPos.clone().addScaledVector(dir, -3), starSize * 0.45 * grow, spinQuat, palette[2], alpha, false, 1.6));
        });
      }
      for (let i = 0; i < 2; i++) after(kit, i * 4, () => kit.shock(kit.feet(target).setY(0.8), 6, 40 * scale, palette[1], 18, 3.6, false));
    },
  },
  // Vine Whip's greens, from main to light, pale and dark.
  VINE_COLORS = [
    [70, 160, 50],
    [120, 210, 80],
    [200, 250, 140],
    [36, 100, 36],
  ];
/**
 * A vine from `from` to `to`, bent toward control (a quadratic Bézier curve), drawn as segments bars that alternate green and
 * dark green and thin toward the tip, with a light leaf box on every third joint. Returns the tip, where callers put a spike.
 */
function drawVine(kit, from, to, control, width, segments = 10, alpha = 1) {
  let previous = from.clone();
  for (let step = 1; step <= segments; step++) {
    const share = step / segments,
      point = from
        .clone()
        .multiplyScalar((1 - share) * (1 - share))
        .addScaledVector(control, 2 * share * (1 - share))
        .addScaledVector(to, share * share);
    (kit.bar(previous, point, width * (1.15 - 0.6 * share), step % 2 ? VINE_COLORS[0] : VINE_COLORS[3], alpha),
      step % 3 === 0 &&
        step < segments &&
        kit.box(point.clone().add(vec3(0, width * 0.9, 0)), [width * 1.6, width * 0.5, width], VINE_COLORS[1], alpha, {
          yaw: step,
        }),
      (previous = point));
  }
  return previous;
}
// Vine Whip: while live before any hit, two vines grow out of the user's body over 10 frames, one at each side, curling up and
// forward and swaying, each tipped with a light spike. Each hit whips one vine (sides take turns) from the user's side into the
// target over 18 frames: it reaches the target in 5 frames while its bend sweeps in from 60 out to the side over 7, then from
// frame 11 pulls back and fades to half. 5 frames in: a red welt with a pale green core across the target, tilted 0.5 rad, that
// fades over 14 frames; a pop, a spike burst, a burst of leaves thrown the way the whip swings and a shock ring. The move's big
// glowing 2D particles are hidden.
const VINE_WHIP = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const user = use.f,
        frame = kit.frame,
        dir = aim(kit, user, use.t),
        side = perp(dir),
        radius = user.radius || 12,
        height = kit.H(user),
        body = kit.body(user),
        grow = easeOut(use.age / 10);
      for (const sideSign of [-1, 1]) {
        const root = body.clone().addScaledVector(side, sideSign * radius * 0.8),
          sway = Math.sin(frame * 0.25 + sideSign) * 6,
          tip = root
            .clone()
            .add(vec3(0, height * 0.8 * grow, 0))
            .addScaledVector(side, sideSign * (radius + sway) * grow)
            .addScaledVector(dir, radius * 0.8 * grow),
          control = root
            .clone()
            .add(vec3(0, height * 0.9 * grow, 0))
            .addScaledVector(side, sideSign * radius * 2.2 * grow)
            .addScaledVector(dir, -radius * 0.6);
        kit.spike(drawVine(kit, root, tip, control, 3.8, 8), 6, 2.8, VINE_COLORS[1], 1, {
          dir: dir
            .clone()
            .add(vec3(0, -0.4, 0))
            .normalize(),
        });
      }
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        side = perp(dir),
        scale = sizeOf(kit, target),
        sideSign = hit.n % 2 ? -1 : 1,
        seed = use.seed + hit.n * 131,
        targetRadius = target.radius || 12,
        palette = VINE_COLORS,
        contact = kit
          .body(target)
          .add(vec3(0, kit.srnd(seed, 1) * kit.H(target) * 0.2, 0))
          .addScaledVector(dir, -targetRadius * 0.7);
      (kit.spawn(18, (progress, age) => {
        const root = kit.body(user).addScaledVector(side, sideSign * (user.radius || 12) * 0.8),
          reachShare = age < 5 ? age / 5 : 1,
          retract = age > 11 ? (age - 11) / 7 : 0,
          swing = sideSign * (1 - easeOut(Math.min(1, age / 7))) * 60 - sideSign * retract * 20,
          tip = root.clone().lerp(contact.clone().addScaledVector(side, swing * 0.5), reachShare * (1 - retract)),
          control = root
            .clone()
            .lerp(tip, 0.5)
            .add(vec3(0, 18 * (1 - retract), 0))
            .addScaledVector(side, swing);
        kit.spike(
          drawVine(kit, root, tip, control, 4.4 * scale, 12, 1 - retract * 0.5),
          6 * scale,
          3 * scale,
          palette[1],
          1 - retract * 0.5,
          {
            dir: tip.clone().sub(control).normalize(),
          },
        );
      }),
        after(kit, 5, () => {
          const quat = roll(facing(dir), sideSign * 0.5),
            markUp = vec3(0, 1, 0).applyQuaternion(quat),
            halfLength = kit.H(target) * 0.5,
            markFrom = contact.clone().addScaledVector(markUp, -halfLength),
            markTo = contact.clone().addScaledVector(markUp, halfLength);
          (kit.spawn(14, (progress) => {
            const alpha = 1 - progress * progress;
            (kit.bar(markFrom, markTo, 3.6 * scale * (1 - progress * 0.5), [226, 60, 60], alpha),
              kit.bar(markFrom, markTo, 1.4 * scale, palette[2], alpha, true));
          }),
            kit.pop(contact, 6 * scale, palette[0], 9, false),
            spikeBurst(kit, contact, facing(dir), 11 * scale, palette, 8, 6, seed),
            kit.burst(contact, 7, 2.8, [palette[0], palette[1], palette[3]], 24, {
              size: 2.6,
              dir: side.clone().multiplyScalar(-sideSign).setY(0.4).normalize(),
              spread: 0.8,
            }),
            kit.shock(vec3(contact.x, 0.8, contact.z), 4, 24 * scale, palette[1], 14, 2.6, false));
        }));
    },
  },
  FIRE = paletteOf('fire'),
  FLAME_YELLOW = [255, 226, 110],
  // Fire Spin: a vortex of fire round the target from the start, fading in over 12 frames, rising over 18 and fading out over 20
  // frames after the end: three strands of 14 flame cubes spiral up round its feet, narrowing and thinning toward the top, nine
  // flickering flame spikes (each with a yellow one inside) circle the other way round the rim, and two rings lie at its feet.
  // While live, seven flame cubes stream from the user's head to the target's body on a low arc, growing as they go. Each hit: a
  // pop and a burst of embers on the target's body. The move's big glowing 2D particles are hidden.
  FIRE_SPIN = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      const target = use.t,
        frame = kit.frame,
        fade = endProgress(use, kit, 20);
      if (fade >= 1) return;
      const palette = FIRE,
        targetFeet = kit.feet(target),
        radius = (target.radius || 12) * 1.9 + 9,
        height = kit.H(target) * 1.7 + 10,
        alpha = Math.min(1, use.age / 12) * (1 - fade),
        rise = easeOut(use.age / 18),
        scale = Math.max(1, Math.min(1.5, kit.H(target) / 44));
      for (let strand = 0; strand < 3; strand++)
        for (let i = 0; i < 14; i++) {
          const share = i / 14,
            angle = strand * 2.094 + share * 5.4 + frame * 0.22,
            reach = radius * (1 - 0.22 * share);
          kit.box(
            vec3(targetFeet.x + Math.cos(angle) * reach, targetFeet.y + 3 + share * height * rise, targetFeet.z + Math.sin(angle) * reach),
            (10.5 - 4.5 * share) * scale * (0.85 + 0.3 * Math.sin(frame * 0.7 + i + strand)),
            i % 3 === 0 ? FLAME_YELLOW : i % 2 ? palette[0] : palette[1],
            alpha * (1 - share * 0.4),
            {
              yaw: -angle,
              pitch: frame * 0.1 + i,
            },
          );
        }
      for (let i = 0; i < 9; i++) {
        const angle = i * 0.698 - frame * 0.08,
          flicker = 0.6 + 0.4 * Math.sin(frame * 0.9 + i * 1.7),
          flameHeight = height * 0.5 * flicker * rise;
        (kit.spike(
          vec3(targetFeet.x + Math.cos(angle) * radius * 1.12, targetFeet.y, targetFeet.z + Math.sin(angle) * radius * 1.12),
          flameHeight,
          flameHeight * 0.42,
          i % 2 ? palette[0] : palette[3],
          alpha,
          {
            yaw: angle,
          },
        ),
          kit.spike(
            vec3(targetFeet.x + Math.cos(angle) * radius * 1.12, targetFeet.y, targetFeet.z + Math.sin(angle) * radius * 1.12),
            flameHeight * 0.6,
            flameHeight * 0.3,
            FLAME_YELLOW,
            alpha,
            {
              yaw: angle + 0.785,
            },
          ));
      }
      if (
        (kit.ring(vec3(targetFeet.x, 0.8, targetFeet.z), radius * 1.15, 4.5, palette[1], alpha * 0.9, false),
        kit.ring(vec3(targetFeet.x, 0.9, targetFeet.z), radius * 1.4, 2.4, palette[0], alpha * 0.8, false),
        use.live)
      ) {
        const from = kit.head(use.f),
          to = kit.body(target);
        for (let i = 0; i < 7; i++) {
          const share = (frame * 0.05 + i / 7) % 1,
            pos = from.clone().lerp(to, share);
          ((pos.y += Math.sin(share * Math.PI) * 10),
            kit.box(pos, 5.4 * (0.6 + 0.6 * share), i % 2 ? palette[0] : palette[1], alpha * 0.95, {
              yaw: frame * 0.2 + i,
            }));
        }
      }
    },
    // use is not used.
    hit(use, kit, hit) {
      const palette = FIRE,
        target = hit.t,
        body = kit.body(target);
      (kit.pop(body, 7 * sizeOf(kit, target), palette[0], 9, false),
        kit.burst(body, 7, 2.6, [palette[0], palette[1], FLAME_YELLOW], 22, {
          size: 2.6,
          up: 1,
          grav: 0.05,
        }));
    },
  },
  DARK = paletteOf('dark'),
  // The pink-red of gums (the same as b.js's GUM).
  GUM = [176, 36, 84];
/**
 * A pair of jaws at centre, turned by quat: an upper and a lower gum bar, five teeth hanging from the upper one and four (set half
 * a tooth over) standing on the lower one, the middle teeth longest. bite runs from 0 (open 1.5 × size) to 1 (shut).
 */
function drawJaws(kit, centre, quat, size, bite, alpha, toothColor, gumColor) {
  const across = vec3(1, 0, 0).applyQuaternion(quat),
    teeth = 5,
    toothWidth = size * 0.42,
    gap = size * 1.5 * (1 - bite);
  for (const jaw of [1, -1]) {
    kit.box(
      centre.clone().add(vec3(0, jaw * (gap + size * 0.95), 0)),
      [toothWidth * teeth * 1.05, size * 0.34, toothWidth * 1.2],
      gumColor,
      alpha,
      {
        q: quat,
      },
    );
    for (let i = 0; i < teeth; i++) {
      if (jaw < 0 && i === teeth - 1) continue;
      const offset = (i - (teeth - 1) / 2) * toothWidth * 1.05 + (jaw < 0 ? toothWidth * 0.5 : 0),
        toothLength = size * (0.8 - 0.12 * Math.abs(i - (teeth - 1) / 2));
      kit.spike(
        centre
          .clone()
          .addScaledVector(across, offset)
          .add(vec3(0, jaw * (gap + size * 0.8), 0)),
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
}
// Bite: while live before any hit, small jaws in front of the user, turned by show, keep snapping open and half shut, fading in
// over 5 frames. Each hit: big jaws (0.46 × the target's height) on the near side of the target for 22 frames: they snap shut by
// frame 3, open again by frame 7, snap shut again from frame 9 to 14 and stay shut, fading over the last 20%. At frames 4 and 13
// (as they close): a dark spike burst and a burst of bits; at 13 also a pop and a shock ring. The move's big glowing 2D particles
// are hidden.
const BITE = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const user = use.f,
        dir = aim(kit, user, use.t);
      drawJaws(
        kit,
        kit.front(user, 1.6),
        show(dir),
        Math.max(7, kit.H(user) * 0.22),
        0.45 + 0.4 * Math.abs(Math.sin(use.age * 0.3)),
        Math.min(1, use.age / 5),
        TOOTH_WHITE,
        GUM,
      );
    },
    hit(use, kit, hit) {
      const palette = DARK,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        quat = show(dir),
        scale = sizeOf(kit, target),
        contact = near(kit, user, target, dir),
        jawSize = kit.H(target) * 0.46,
        seed = use.seed + hit.n * 131;
      kit.spawn(22, (progress, age) => {
        const bite = age < 9 ? Math.sin(Math.min(1, (age / 9) * 1.4) * Math.PI) : easeOut(Math.min(1, ((age - 9) / 13) * 2.6)),
          alpha = progress > 0.8 ? 1 - (progress - 0.8) / 0.2 : 1;
        drawJaws(kit, contact, quat, jawSize, bite, alpha, TOOTH_WHITE, GUM);
      });
      for (const delay of [4, 13])
        after(kit, delay, () => {
          (spikeBurst(kit, contact, facing(dir), 10 * scale, [palette[1], palette[2], palette[2], palette[0]], 7, 6, seed + delay),
            kit.burst(contact, 5, 2.6, [palette[0], palette[1], TOOTH_WHITE], 20, {
              size: 2.6,
              dir: dir,
              spread: 0.9,
            }));
        });
      after(kit, 13, () => {
        (kit.pop(contact, 6 * scale, palette[0], 9, false),
          kit.shock(vec3(contact.x, 0.8, contact.z), 4, 24 * scale, palette[1], 14, 2.6, false));
      });
    },
  },
  // Feint's pixel question mark and exclamation mark, and the cream of its decoy.
  QUESTION_SHAPE = ['.###.', '#...#', '...#.', '..#..', '.....', '..#..'],
  EXCLAIM_SHAPE = ['.##.', '.##.', '.##.', '.##.', '....', '.##.'],
  DECOY_CREAM = [250, 244, 226],
  // Feint: on the first live frame a cream decoy of the user (body, head, feet, two dark eyes and a band round its middle) dashes
  // in 9 frames from the user's body to just in front of the target, with three streaks behind it until frame 10. It flickers
  // between cream and pale yellow, and after it stops it blinks half see-through every 4th frame; from frame 7 a dark and yellow
  // question mark rises over the target's head; at frame 26 the decoy bursts into smoke, and it fades over the last 8 of its 34
  // frames. While the user rushes before any hit: speed lines and an afterimage. Each hit comes from the side instead: a line
  // sweeps across the target from a random side to the other over 11 frames, an impact and a spike burst where it comes in, and a
  // red exclamation mark rises beside the target on that side, fading over the last 30% of 28 frames. The move's big glowing 2D
  // particles are hidden.
  FEINT = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      const motion = userMotion(use, kit),
        user = use.f,
        target = use.t,
        frame = kit.frame,
        data = use.data;
      if (!use.live || use.hits.length) return;
      const palette = NORMAL,
        radius = user.radius || 12,
        height = kit.H(user),
        body = kit.body(user),
        dir = aim(kit, user, target),
        yaw = yawOf(dir),
        approach = Math.min(1, use.age / 16),
        goal = kit.body(target).addScaledVector(dir, -(target.radius || 12) - radius),
        // data.c0: where the user's body was on the first frame. towardGoal (and approach, which only feeds it) is not used.
        start = (data.c0 ||= body.clone()),
        towardGoal = start.clone().lerp(goal, easeOut(approach));
      // The decoy is sent once and runs on its own spawn, so it lives on after a hit.
      if (!data.sent) {
        data.sent = true;
        const from = start.clone(),
          to = goal.clone(),
          decoyDir = dir.clone(),
          decoySide = perp(decoyDir),
          markQuat = show(decoyDir),
          targetHeight = kit.H(target),
          markPos = kit.feet(target).add(vec3(0, targetHeight + 16, 0));
        kit.spawn(34, (progress, age) => {
          const travel = easeOut(Math.min(1, age / 9)),
            decoyPos = from.clone().lerp(to, travel),
            alpha = age > 26 ? 1 - (age - 26) / 8 : age > 9 && age % 4 === 3 ? 0.5 : 1,
            bodyColor = age % 6 < 3 ? DECOY_CREAM : [255, 232, 170];
          (kit.box(decoyPos.clone().add(vec3(0, -height * 0.08, 0)), [radius * 1.3, height * 0.6, radius * 1.1], bodyColor, alpha, {
            yaw: yaw,
          }),
            kit.box(
              decoyPos
                .clone()
                .add(vec3(0, height * 0.36, 0))
                .addScaledVector(decoyDir, radius * 0.4),
              [radius * 0.9, height * 0.3, radius * 0.9],
              bodyColor,
              alpha,
              {
                yaw: yaw,
              },
            ));
          for (const sideSign of [-1, 1])
            (kit.box(
              decoyPos
                .clone()
                .add(vec3(0, -height * 0.42, 0))
                .addScaledVector(decoySide, sideSign * radius * 0.4),
              [radius * 0.4, height * 0.2, radius * 0.4],
              [214, 196, 150],
              alpha,
              {
                yaw: yaw,
              },
            ),
              kit.box(
                decoyPos
                  .clone()
                  .add(vec3(0, height * 0.4, 0))
                  .addScaledVector(decoyDir, radius * 0.86)
                  .addScaledVector(decoySide, sideSign * radius * 0.25),
                radius * 0.2,
                [60, 44, 30],
                alpha,
                {
                  yaw: yaw,
                },
              ));
          if (
            (kit.box(
              decoyPos.clone().add(vec3(0, height * 0.22, 0)),
              [radius * 1.36, height * 0.05, radius * 1.16],
              [176, 150, 104],
              alpha,
              {
                yaw: yaw,
              },
            ),
            age < 10)
          )
            for (let i = 0; i < 3; i++) {
              const lineStart = decoyPos
                .clone()
                .add(vec3(0, (i - 1) * height * 0.2, 0))
                .addScaledVector(decoyDir, -radius);
              kit.bar(lineStart, lineStart.clone().addScaledVector(decoyDir, -20), 2, palette[1], 0.8);
            }
          (age > 7 &&
            kit.voxels(
              QUESTION_SHAPE,
              markPos.clone().add(vec3(0, 4 * easeOut((age - 7) / 8), 0)),
              3.2,
              markQuat,
              palette[3],
              alpha,
              false,
              1,
            ),
            age > 7 &&
              kit.voxels(
                QUESTION_SHAPE,
                markPos
                  .clone()
                  .add(vec3(0, 4 * easeOut((age - 7) / 8), 0))
                  .addScaledVector(decoyDir, -1.2),
                2.6,
                markQuat,
                [255, 214, 60],
                alpha,
                false,
                1.2,
              ),
            age === 26 && kit.puffs(decoyPos, 8, 6, [236, 230, 214], 28, 12, 0.3));
        });
      }
      motion.hot &&
        (speedLines(kit, body, motion.dir, radius, height, [palette[1], palette[2]], frame, 5, 1.5),
        dropAfterimage(kit, use, palette[0], 0.35));
    },
    hit(use, kit, hit) {
      const palette = NORMAL,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        seed = use.seed + hit.n * 131,
        sideSign = kit.rnd(seed, 1) < 0.5 ? -1 : 1,
        side = perp(dir).multiplyScalar(sideSign),
        targetBody = kit.body(target),
        reach = 56 * scale,
        from = targetBody.clone().addScaledVector(side, -reach),
        to = targetBody.clone().addScaledVector(side, reach),
        quat = show(dir);
      kit.spawn(11, (progress) => {
        const head = easeOut(progress * 2),
          tail = easeOut(Math.max(0, progress * 2 - 0.7)),
          headPos = from.clone().lerp(to, head),
          tailPos = from.clone().lerp(to, tail),
          alpha = 1 - progress * progress * progress;
        (kit.bar(tailPos, headPos, 5 * (1 - progress * 0.5), palette[0], alpha),
          kit.bar(tailPos, headPos, 1.8, palette[2], 0.9 * alpha, true));
      });
      const contact = targetBody.clone().addScaledVector(side, -(target.radius || 12) * 0.8);
      (impact(kit, contact, palette, 1.2 * scale, side),
        spikeBurst(kit, contact, facing(dir), 13 * scale, palette, 9, 7, seed),
        kit.spawn(28, (progress) =>
          kit.voxels(
            EXCLAIM_SHAPE,
            targetBody
              .clone()
              .addScaledVector(side, -(target.radius || 12) * 1.6 - 8)
              .add(vec3(0, kit.H(target) * 0.5 + 6 * easeOut(progress * 2), 0)),
            3.6 * scale,
            quat,
            [255, 70, 60],
            progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1,
            false,
            1.4,
          ),
        ));
    },
  },
  // Horn Attack's palette: ivory, brown, white and tan.
  HORN_COLORS = [
    [246, 232, 190],
    [122, 86, 50],
    [255, 255, 255],
    [184, 152, 100],
  ];
/**
 * A horn from base along dir: an ivory spike with a shorter, wider tan one turned 45° round it, and three brown bands round its
 * lower half, narrower toward the tip.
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
}
// Horn Attack: while live before any hit, a horn grows out of the user's head over 8 frames, tilted a little up, pointing at the
// target (or the way the user moves while it rushes): 1.15 × its height, at least 38, and 1.2 × longer while rushing. Rushing:
// speed lines and dust every other frame; standing: a charge ring. Each hit: a big horn drives into the target in 5 frames until
// its tip pokes just past the target's centre, stays, and fades over the last 5 of 29 frames; 4 frames in, an impact, a spike
// burst and a burst out of the target's far side. The move's big glowing 2D particles are hidden.
const HORN_ATTACK = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      const motion = userMotion(use, kit),
        user = use.f;
      if (!use.live) return;
      const palette = HORN_COLORS,
        radius = user.radius || 12,
        height = kit.H(user),
        frame = kit.frame,
        dir = motion.hot ? motion.dir : aim(kit, user, use.t),
        grow = easeOut(use.age / 8),
        // Always 1 in use: the horn is only drawn before any hit.
        alpha = use.hits.length ? 0.5 : 1,
        hornDir = dir
          .clone()
          .add(vec3(0, 0.18, 0))
          .normalize(),
        hornLength = Math.max(38, height * 1.15) * grow * (motion.hot ? 1.2 : 1);
      (use.hits.length ||
        drawHorn(kit, kit.head(user).addScaledVector(dir, radius * 0.3), hornDir, hornLength, hornLength * 0.3, palette, alpha),
        motion.hot && !use.hits.length
          ? (speedLines(kit, kit.body(user), dir, radius, height, [palette[0], NORMAL[0]], frame, 6, 1.6),
            frame % 2 === 0 && kit.puffs(kit.feet(user).setY(2), 2, 3.6, DUST, 20, 6, 0.25))
          : use.hits.length || chargeRing(kit, use, NORMAL[0]));
    },
    hit(use, kit, hit) {
      const palette = HORN_COLORS,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        targetRadius = target.radius || 12,
        contact = near(kit, user, target, dir),
        seed = use.seed + hit.n * 131,
        hornDir = dir
          .clone()
          .add(vec3(0, 0.15, 0))
          .normalize();
      {
        const hornLength = Math.max(50 * scale, kit.H(target) * 0.85);
        kit.spawn(29, (progress, age) => {
          const share = Math.min(1, age / 5),
            pullBack = hornLength * 0.9 * (1 - easeOut(share)),
            alpha = age > 24 ? (29 - age) / 5 : 1;
          drawHorn(
            kit,
            kit
              .body(target)
              .addScaledVector(dir, targetRadius * 0.5)
              .addScaledVector(hornDir, -hornLength * 0.9 - pullBack),
            hornDir,
            hornLength,
            13 * scale,
            palette,
            alpha,
          );
        });
      }
      after(kit, 4, () => {
        (impact(kit, contact, NORMAL, 1.2 * scale, dir),
          spikeBurst(kit, contact, facing(dir), 14 * scale, NORMAL, 10, 8, seed),
          kit.burst(kit.body(target).addScaledVector(dir, targetRadius), 8, 3.6, [NORMAL[0], palette[0], palette[3]], 26, {
            size: 3,
            dir: dir.clone().setY(0.3).normalize(),
            spread: 0.5,
          }));
      });
    },
  },
  // Metronome's pixel hand with one finger up, the eight types whose colours it cycles through, and the users whose Metronome has
  // already called its move (user → true).
  FINGER_SHAPE = ['..#..', '..#..', '..#..', '.###.', '#####', '#####', '.###.'],
  METRONOME_TYPES = ['fire', 'water', 'grass', 'electric', 'psychic', 'ice', 'dragon', 'fairy'],
  METRONOME_CALLED = new WeakMap(),
  // Metronome (start notes a copy of user.lastUsed and the user's board position, and clears its mark in METRONOME_CALLED): while
  // live, until the called move starts, a pixel hand (cream, with a brown back and a pink fingertip) fades in over 6 frames over
  // the user's head and swings 0.55 rad each way like a metronome under a dark arc; on the first frame and each time it reaches the
  // end of a swing, a burst and a pop at its tip in the colour of the next of eight types; eight cubes in those types' colours
  // circle the user, rising up its height and fading in and out. The
  // called move counts as started on the first hit, when the user moves more than 16 from where it began, or when it uses any
  // other move (user.lastUsed changes); then a burst in all eight colours, a star burst and a shock ring over and at the user
  // (metronomeBurst), the hand fades over 10 frames and from then on the move's 2D visuals stay drawn (keep). Each hit: an impact.
  // If the move ends before anything was called, the burst comes at the end and the hand fades over 10 frames.
  METRONOME = {
    keep: (visual) => METRONOME_CALLED.get(visual.own) === true,
    start(use) {
      ((use.data.lu = {
        ...(use.f.lastUsed || {}),
      }),
        (use.data.p0 = [use.f.x, use.f.y]),
        METRONOME_CALLED.delete(use.f));
    },
    frame(use, kit) {
      const user = use.f,
        frame = kit.frame,
        data = use.data;
      if (use.live && data.called == null) {
        const lastUsed = user.lastUsed || {},
          lastUsedAtStart = data.lu || {};
        let called = use.hits.length > 0 || Math.hypot(user.x - data.p0[0], user.y - data.p0[1]) > 16;
        for (const moveName in lastUsed) moveName !== use.name && lastUsed[moveName] !== lastUsedAtStart[moveName] && (called = true);
        called && ((data.called = frame), METRONOME_CALLED.set(user, true), metronomeBurst(use, kit));
      }
      const fade = data.called != null ? (frame - data.called) / 10 : endProgress(use, kit, 10);
      if (fade >= 1) return;
      const dir = aim(kit, user, use.t),
        quat = show(dir),
        radius = user.radius || 12,
        height = kit.H(user),
        alpha = Math.min(1, use.age / 6) * (1 - fade),
        swing = Math.sin(use.age * 0.42) * 0.55,
        cell = Math.max(6.4, height * 0.17),
        pivot = kit.feet(user).add(vec3(0, height + 6, 0)),
        fingerQuat = roll(quat, swing),
        fingerUp = vec3(0, 1, 0).applyQuaternion(fingerQuat),
        fingerPos = pivot.clone().addScaledVector(fingerUp, cell * 4);
      (kit.voxels(FINGER_SHAPE, fingerPos, cell, fingerQuat, [255, 240, 205], alpha, false, 1.8),
        kit.voxels(
          FINGER_SHAPE,
          fingerPos.clone().addScaledVector(vec3(0, 0, 1).applyQuaternion(fingerQuat), -cell * 0.9),
          cell * 1.12,
          fingerQuat,
          [196, 150, 110],
          alpha,
          false,
          0.5,
        ),
        kit.box(fingerPos.clone().addScaledVector(fingerUp, cell * 3), [cell * 1.2, cell * 1.2, cell * 2], [255, 130, 150], alpha, {
          q: fingerQuat,
        }),
        kit.arc(pivot, quat, cell * 9, Math.PI / 2 - 0.6, Math.PI / 2 + 0.6, 3.6, NORMAL[3], alpha * 0.9, false, 8, false));
      // The tick goes up by one each time swing reaches either end (use.age * 0.42 passes an odd multiple of π / 2).
      const tick = Math.floor((use.age * 0.42) / Math.PI + 0.5);
      if (use.live && data.called == null && tick !== use.data.tick) {
        use.data.tick = tick;
        const tickPalette = paletteOf(METRONOME_TYPES[(tick + (use.seed >> 3)) % METRONOME_TYPES.length]),
          burstPos = pivot.clone().addScaledVector(fingerUp, cell * 8);
        (kit.burst(burstPos, 8, 3, [tickPalette[0], tickPalette[1], tickPalette[3]], 24, {
          size: 4,
        }),
          kit.pop(burstPos, 9, tickPalette[0], 9, false));
      }
      for (let i = 0; i < 8; i++) {
        const angle = i * 0.785 + frame * 0.06,
          typePalette = paletteOf(METRONOME_TYPES[i]),
          phase = (frame * 0.02 + i * 0.37) % 1;
        kit.box(
          vec3(user.x + Math.cos(angle) * (radius * 1.9 + 8), 3 + phase * height, user.y + Math.sin(angle) * (radius * 1.9 + 8)),
          5,
          typePalette[0],
          alpha * Math.sin(phase * Math.PI),
          {
            yaw: angle + frame * 0.1,
            pitch: frame * 0.08,
          },
        );
      }
    },
    hit(use, kit, hit) {
      const user = use.f,
        target = hit.t,
        dir = aim(kit, user, target);
      impact(kit, near(kit, user, target, dir), NORMAL, 1.1 * sizeOf(kit, target), dir);
    },
    end(use, kit) {
      use.data.called == null && metronomeBurst(use, kit);
    },
  };
/**
 * Metronome's burst when its move is called: cubes and pixel stars in the eight types' colours over the user's head, and a shock
 * ring at its feet.
 */
function metronomeBurst(use, kit) {
  const user = use.f,
    pos = kit.feet(user).add(vec3(0, kit.H(user) + 16, 0)),
    colors = METRONOME_TYPES.map((type) => paletteOf(type)[0]);
  (kit.burst(pos, 16, 3.6, colors, 30, {
    size: 3,
  }),
    starBurst(kit, pos, show(aim(kit, user, use.t)), 0.8, colors, 6, 24),
    kit.shock(kit.feet(user).setY(0.8), 6, 40, NORMAL[1], 16, 3, false));
}
// Mud Shot's browns: main, light, pale and dark.
const MUD_COLORS = [
  [140, 100, 60],
  [186, 150, 100],
  [230, 210, 170],
  [90, 60, 34],
];
/**
 * One frame of a stream of mud from `from` to `to`: up to 30 mud balls (one per 5 of length) flowing along it at 5.5 a frame and
 * starting over at `from`, scattered round the line by seed, over a dark mud bar, and five drops falling off it, each fading as it
 * drops 16. Nothing when the stream is shorter than 2.
 */
function drawMudStream(kit, from, to, frame, seed, size, alpha = 1) {
  const dir = to.clone().sub(from),
    length = dir.length();
  if (length < 2) return;
  dir.multiplyScalar(1 / length);
  const [side, up] = sideAndUp(dir);
  for (let i = 0, count = Math.min(30, Math.ceil(length / 5)); i < count; i++) {
    const along = ((i * length) / count + frame * 5.5) % length,
      spread = size * 0.5 * kit.rnd(seed, i),
      angle = i * 2.4 + frame * 0.2;
    kit.ball(
      from
        .clone()
        .addScaledVector(dir, along)
        .addScaledVector(side, Math.cos(angle) * spread)
        .addScaledVector(up, Math.sin(angle) * spread),
      size * (0.6 + 0.4 * kit.rnd(seed, i + 50)),
      i % 3 === 0 ? MUD_COLORS[3] : i % 2 ? MUD_COLORS[0] : MUD_COLORS[1],
      alpha,
      {
        yaw: i + frame * 0.2,
      },
    );
  }
  kit.bar(from, to, size * 0.8, MUD_COLORS[3], 0.9 * alpha);
  for (let i = 0; i < 5; i++) {
    const along = ((i * 0.2 + frame * 0.013) % 1) * length,
      drop = (frame * 0.9 + i * 7) % 16;
    kit.box(
      from
        .clone()
        .addScaledVector(dir, along)
        .add(vec3(0, -drop, 0)),
      2,
      MUD_COLORS[0],
      alpha * (1 - drop / 16),
    );
  }
}
// Mud Shot (start notes the sum of the target's stat stages; track is on so segment can read the 2D visuals): while the move's 2D
// beam can be seen, a mud stream runs along it with a mud ball at its end (data.seen notes the frame). Otherwise, while live
// before any hit and not within 12 frames of seeing the beam, a mud ball grows in front of the user over 14 frames with a darker
// lump on it, and five bits of mud rise from the ground round its feet into it. Each hit: if no beam was seen in the last 8 frames,
// a stand-in stream from the user to the target for 12 frames (fading); a pop and a burst of mud on the target. Unless a splat
// went on in the last 40 frames: for 54 frames five mud blobs cling round the target's body, slipping down and stretching, over a
// dark pool that spreads at its feet with a light ring, all fading over the last 35%; and 8 frames in, once per use, a down
// arrow if the target's stat stages are now lower than at the start. The move's big glowing 2D particles are hidden.
const MUD_SHOT = {
    track: true,
    hideParticles: isBigGlow,
    start(use) {
      use.data.ts0 = stageSum(use.t);
    },
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame,
        beam = segment(use, kit);
      if (beam) {
        ((data.seen = frame),
          drawMudStream(kit, beam.p0, beam.p1, frame, use.seed, 5.5),
          kit.ball(beam.p1, 6.5, MUD_COLORS[0], 1, {
            yaw: frame * 0.3,
          }));
        return;
      }
      if (use.live && !(frame - (data.seen ?? -99) < 12) && !use.hits.length) {
        const ballPos = kit.front(user, 1.3),
          grow = Math.min(1, use.age / 14),
          feet = kit.feet(user);
        (kit.ball(ballPos, 3 + 4 * grow, MUD_COLORS[0], 1, {
          yaw: frame * 0.2,
        }),
          kit.ball(ballPos.clone().add(vec3(2, 2, 1)), 2 + 2 * grow, MUD_COLORS[3], 1, {
            yaw: -frame * 0.2,
          }));
        for (let i = 0; i < 5; i++) {
          const phase = (frame * 0.06 + i / 5) % 1,
            angle = i * 1.257;
          kit.box(
            vec3(feet.x + Math.cos(angle) * 14, 1, feet.z + Math.sin(angle) * 14).lerp(ballPos, phase * phase),
            2.4,
            MUD_COLORS[i % 2],
            0.95,
          );
        }
      }
    },
    hit(use, kit, hit) {
      const data = use.data,
        user = use.f,
        target = hit.t,
        targetBody = kit.body(target),
        scale = sizeOf(kit, target),
        targetRadius = target.radius || 12,
        seed = use.seed + hit.n * 37;
      // data.seen is set 12 frames ahead so the charge ball stays hidden and later hits draw no second stand-in stream.
      (kit.frame - (data.seen ?? -99) < 8 ||
        ((data.seen = kit.frame + 12),
        kit.spawn(12, (progress, age, streamSeed) =>
          drawMudStream(kit, kit.front(user, 1.2), kit.body(target), kit.frame, streamSeed, 5.5, 1 - progress * progress),
        )),
        kit.pop(targetBody, 7 * scale, MUD_COLORS[0], 9, false),
        kit.burst(targetBody, 9, 3, [MUD_COLORS[0], MUD_COLORS[1], MUD_COLORS[3]], 26, {
          size: 3,
          up: 0.7,
        }),
        !(data.stuck && kit.frame - data.stuck < 40) &&
          ((data.stuck = kit.frame),
          kit.spawn(54, (progress) => {
            const alpha = progress > 0.65 ? 1 - (progress - 0.65) / 0.35 : 1,
              body = kit.body(target),
              feet = kit.feet(target);
            for (let i = 0; i < 5; i++) {
              const angle = kit.rnd(seed, i) * TAU,
                drop = kit.srnd(seed, i + 5) * kit.H(target) * 0.3 - progress * 6;
              kit.ball(
                vec3(body.x + Math.cos(angle) * targetRadius * 0.85, body.y + drop, body.z + Math.sin(angle) * targetRadius * 0.85),
                [3.8, 4.6 + progress * 3, 3.8],
                i % 2 ? MUD_COLORS[0] : MUD_COLORS[3],
                alpha,
              );
            }
            (groundDisc(kit, feet, targetRadius * (1 + 0.9 * easeOut(progress * 3)), MUD_COLORS[3], 0.75 * alpha, 0.85),
              kit.ring(
                vec3(feet.x, 0.95, feet.z),
                targetRadius * (1.05 + 0.9 * easeOut(progress * 3)),
                2.2,
                MUD_COLORS[1],
                0.8 * alpha,
                false,
              ));
          }),
          after(kit, 8, () => {
            stageSum(target) < (data.ts0 ?? 0) &&
              !data.arrow &&
              ((data.arrow = true), statArrows(kit, target, show(aim(kit, user, target)), true, 1));
          })));
    },
  },
  // Sunny Day's palette: gold, light gold, near white and orange.
  SUN_COLORS = [
    [255, 204, 40],
    [255, 232, 130],
    [255, 252, 220],
    [255, 140, 20],
  ],
  // Sunny Day: from the start, fading in over 8 frames, a sun (a gold ball round a lighter one, both turning) rises over the user's
  // head and grows over 22 frames, with eight pulsing gold and orange rays turning round it (in the plane given by show), a soft
  // glow, six faint beams of light from it down to the ground round the user, and a ring and a pale disc at its feet. While live it
  // follows the user. After the end, for 40 frames, it stays where the user last stood, rises 90 higher, swells to 2.2 × and fades
  // out, while the ring and disc widen to 4 ×; the end also sends two big shock rings 6 frames apart from the user's feet.
  SUNNY_DAY = {
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame,
        fade = endProgress(use, kit, 40);
      if (fade >= 1) return;
      // While live, note where the user stands (data.g), its height (data.H) and the rays' plane (data.q) for the fade after the end.
      use.live && ((data.g = kit.feet(user)), (data.H = kit.H(user)), (data.q = show(aim(kit, user, use.t))));
      const feet = data.g;
      if (!feet) return;
      const grow = easeOut(use.age / 22),
        alpha = Math.min(1, use.age / 8) * (1 - fade * fade),
        sunSize = (9 + 5 * grow) * (1 + fade * 1.2),
        sunPos = vec3(feet.x, feet.y + data.H + 14 + 30 * grow + fade * 90, feet.z),
        quat = data.q;
      (kit.ball(sunPos, sunSize, SUN_COLORS[0], alpha, {
        yaw: frame * 0.05,
      }),
        kit.ball(sunPos, sunSize * 0.7, SUN_COLORS[1], alpha, {
          yaw: -frame * 0.07,
          pitch: 0.5,
        }));
      for (let i = 0; i < 8; i++) {
        const angle = frame * 0.04 + i * 0.785,
          rayDir = vec3(Math.cos(angle), Math.sin(angle), 0).applyQuaternion(quat),
          rayLength = sunSize * (0.8 + 0.25 * Math.sin(frame * 0.3 + i * 2));
        kit.spike(
          sunPos.clone().addScaledVector(rayDir, sunSize * 1.15),
          rayLength,
          sunSize * 0.42,
          i % 2 ? SUN_COLORS[3] : SUN_COLORS[0],
          alpha,
          {
            dir: rayDir,
          },
        );
      }
      kit.glow(sunPos, sunSize * 2.2, SUN_COLORS[0], 0.3 * alpha);
      for (let i = 0; i < 6; i++) {
        const angle = i * 1.047 + frame * 0.02,
          reach = 10 + 16 * grow;
        kit.bar(
          sunPos,
          vec3(feet.x + Math.cos(angle) * reach * 1.6, 0.5, feet.z + Math.sin(angle) * reach * 1.6),
          2.4,
          SUN_COLORS[1],
          0.28 * alpha * (0.7 + 0.3 * Math.sin(frame * 0.2 + i)),
          true,
        );
      }
      (kit.ring(vec3(feet.x, 0.8, feet.z), (18 + 20 * grow) * (1 + fade * 3), 3, SUN_COLORS[0], alpha * 0.8, false),
        groundDisc(kit, feet, (16 + 18 * grow) * (1 + fade * 3), SUN_COLORS[1], 0.22 * alpha, 0.75));
    },
    end(use, kit) {
      const feet = kit.feet(use.f).setY(0.8);
      for (let i = 0; i < 2; i++) after(kit, i * 6, () => kit.shock(feet, 10, 110, SUN_COLORS[i], 30, 5, false));
    },
  },
  // Headbutt: while live before any hit, three balls grow over 8 frames in front of the user's head, pointing at the target (or the
  // way it moves while it rushes), from big and main-coloured to small and near white at the tip. Rushing: speed lines and an
  // afterimage; standing: a charge ring. Each hit: an impact (× 1.4) on the near side of the target, a little above its middle, a
  // spike burst and a shock ring; three pixel stars circle over the target's head for 36 frames (dizzy), fading in over 4 frames
  // and out over the last 30%. The move's own glowing 2D particles are hidden.
  HEADBUTT = {
    hideParticles: isGlowing,
    frame(use, kit) {
      const motion = userMotion(use, kit),
        user = use.f,
        frame = kit.frame;
      if (!use.live || use.hits.length) return;
      const palette = NORMAL,
        radius = user.radius || 12,
        height = kit.H(user),
        dir = motion.hot ? motion.dir : aim(kit, user, use.t),
        headFront = kit.head(user).addScaledVector(dir, radius * 0.5),
        grow = easeOut(use.age / 8),
        size = Math.max(8, radius * 0.9) * grow;
      (kit.ball(headFront.clone().addScaledVector(dir, size * 0.4), size * 1.05, palette[0], 0.9, {
        yaw: frame * 0.1,
      }),
        kit.ball(headFront.clone().addScaledVector(dir, size * 0.9), size * 0.7, palette[1], 1, {
          yaw: -frame * 0.1,
        }),
        kit.ball(headFront.clone().addScaledVector(dir, size * 1.3), size * 0.4, palette[2], 1),
        motion.hot
          ? (speedLines(kit, kit.body(user), dir, radius, height, [palette[1], palette[2]], frame, 6, 1.6),
            dropAfterimage(kit, use, palette[0], 0.35))
          : chargeRing(kit, use, palette[0]));
    },
    hit(use, kit, hit) {
      const palette = NORMAL,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        contact = near(kit, user, target, dir).add(vec3(0, kit.H(target) * 0.2, 0)),
        quat = show(dir);
      (impact(kit, contact, palette, 1.4 * scale, dir),
        spikeBurst(kit, contact, facing(dir), 16 * scale, palette, 10, 8, use.seed + hit.n),
        kit.shock(vec3(contact.x, 0.8, contact.z), 6, 36 * scale, palette[1], 16, 3.4, false),
        kit.spawn(36, (progress, age) => {
          const alpha = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : Math.min(1, age / 4),
            centre = kit.feet(target).add(vec3(0, kit.H(target) + 9, 0));
          for (let i = 0; i < 3; i++) {
            const angle = age * 0.3 + i * 2.094;
            kit.voxels(
              'star',
              vec3(centre.x + Math.cos(angle) * 11 * scale, centre.y + Math.sin(angle * 2) * 1.5, centre.z + Math.sin(angle) * 11 * scale),
              1.4 * scale,
              quat,
              i % 2 ? [255, 226, 90] : palette[1],
              alpha,
              false,
              1.2,
            );
          }
        }));
    },
  },
  FIGHTING = paletteOf('fighting'),
  COUNTER_RED = [255, 70, 60],
  // A pixel "×2" (Counter hits back for double).
  TIMES_TWO_SHAPE = ['#.#.###', '#.#...#', '.#..###', '#.#.#..', '#.#.###'],
  // Counter: while live before any hit, two arms cross in an X in front of the user (a guard), growing over 6 frames, each a bar
  // with a lighter inner bar and a dark fist box at its upper end; a red cube stood on its corner pulses where they cross, and a
  // pulsing red ring and a fainter outer one lie at its feet. Each hit: two fists 4 frames apart fly in 6 frames from 38 back and
  // 14 out to the side into the target's near side (the first a little up and to one side, the second down and to the other), with
  // a fading trail; they drift back 5 and fade over the last 7 of 22 frames. 4 frames after each starts: a spike burst, and a burst
  // of cubes for the first, an impact for the second. A red "×2" rises over the target's head and fades over the last 30% of 34
  // frames. The move's big glowing 2D particles are hidden.
  COUNTER = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      const user = use.f;
      if (!use.live || use.hits.length) return;
      const palette = FIGHTING,
        dir = aim(kit, user, use.t),
        across = vec3(1, 0, 0).applyQuaternion(show(dir)),
        radius = user.radius || 12,
        height = kit.H(user),
        centre = kit.body(user).addScaledVector(dir, radius * 1.2),
        grow = easeOut(use.age / 6),
        armLength = Math.max(17, height * 0.5) * grow,
        pulse = 0.5 + 0.5 * Math.sin(use.age * 0.5);
      for (const sideSign of [-1, 1]) {
        const armDir = vec3(0, 1, 0)
            .addScaledVector(across, sideSign * 0.75)
            .normalize(),
          armFrom = centre.clone().addScaledVector(armDir, -armLength),
          armTo = centre.clone().addScaledVector(armDir, armLength);
        (kit.bar(armFrom, armTo, 7.4, palette[0], 1),
          kit.bar(armFrom.clone().addScaledVector(dir, 2.4), armTo.clone().addScaledVector(dir, 2.4), 3.8, palette[1], 1),
          kit.box(armTo, 9.6, palette[3], 1, {
            yaw: yawOf(dir),
          }));
      }
      kit.box(centre.clone().addScaledVector(dir, 3.4), 3.4 + 2 * pulse, COUNTER_RED, 1, {
        yaw: 0.785,
        pitch: 0.785,
      });
      const feet = kit.feet(user).setY(0.8);
      (kit.ring(feet, radius * (1.5 + 0.3 * pulse), 3, COUNTER_RED, 0.9, false), kit.ring(feet, radius * 2.1, 1.8, palette[1], 0.6, false));
    },
    hit(use, kit, hit) {
      const palette = FIGHTING,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        quat = facing(dir),
        side = perp(dir),
        scale = sizeOf(kit, target),
        contact = near(kit, user, target, dir),
        seed = use.seed + hit.n * 131,
        cell = Math.max(5.6 * scale, kit.H(target) * 0.11);
      for (let i = 0; i < 2; i++) {
        const landAt = contact
            .clone()
            .addScaledVector(side, (i ? -1 : 1) * 5 * scale)
            .add(vec3(0, i ? -4 : 4, 0)),
          from = landAt
            .clone()
            .addScaledVector(dir, -38 * scale)
            .addScaledVector(side, (i ? -1 : 1) * 14 * scale);
        after(kit, i * 4, () => {
          (kit.spawn(22, (progress, age) => {
            const share = Math.min(1, age / 6),
              pos = from
                .clone()
                .lerp(landAt, easeOut(share))
                .addScaledVector(dir, age > 6 ? -5 * ease((age - 6) / 10) : 0),
              alpha = age > 15 ? 1 - (age - 15) / 7 : 1;
            (drawFist(kit, pos, cell, quat, dir, palette, alpha), kit.bar(from, pos, cell * 1.3, palette[2], 0.3 * (1 - share), true));
          }),
            after(kit, 4, () => {
              (spikeBurst(kit, landAt, quat, 14 * scale, palette, 9, 7, seed + i),
                i
                  ? impact(kit, landAt, palette, 1.4 * scale, dir)
                  : kit.burst(landAt, 6, 2.6, [palette[0], palette[1]], 20, {
                      size: 2.8,
                      dir: dir,
                      spread: 0.9,
                    }));
            }));
        });
      }
      const markPos = kit.feet(target).add(vec3(0, kit.H(target) + 13, 0)),
        markQuat = show(dir);
      kit.spawn(34, (progress) =>
        kit.voxels(
          TIMES_TWO_SHAPE,
          markPos.clone().add(vec3(0, 6 + 6 * easeOut(progress * 2), 0)),
          3.2 * scale,
          markQuat,
          COUNTER_RED,
          progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1,
          false,
          1.4,
        ),
      );
    },
  };
/**
 * One frame of a stream of fire from `from` to `to`: up to 50 flame cubes (one per 3.2 of length) flowing along it at 6 a frame and
 * starting over at `from`, scattered round the line by seed, spreading wider and growing toward the far end, over a fire bar.
 * Nothing when the stream is shorter than 2.
 */
function drawFlameStream(kit, from, to, frame, seed, size, alpha = 1) {
  const dir = to.clone().sub(from),
    length = dir.length();
  if (length < 2) return;
  dir.multiplyScalar(1 / length);
  const [side, up] = sideAndUp(dir),
    palette = FIRE;
  for (let i = 0, count = Math.min(50, Math.ceil(length / 3.2)); i < count; i++) {
    const along = ((i * length) / count + frame * 6) % length,
      share = along / length,
      spread = size * (0.25 + 0.9 * share) * kit.rnd(seed, i),
      angle = i * 2.4 + frame * 0.3;
    kit.box(
      from
        .clone()
        .addScaledVector(dir, along)
        .addScaledVector(side, Math.cos(angle) * spread)
        .addScaledVector(up, Math.sin(angle) * spread),
      size * (0.5 + 0.6 * share) * (0.7 + 0.5 * kit.rnd(seed, i + 99)),
      [palette[0], palette[1], FLAME_YELLOW, palette[3], palette[0]][i % 5],
      0.95 * alpha,
      {
        yaw: angle,
        pitch: frame * 0.1 + i,
      },
    );
  }
  kit.bar(from, to, size * 0.5, palette[0], 0.9 * alpha);
}
// Blast Burn (track is on so segment can read the 2D visuals): while the move's 2D beam can be seen, a flame stream runs along it
// with two spinning rings (dark, then light) round its start (data.seen notes the frame). Otherwise, while live before any hit
// and not within 12 frames of seeing the beam, nine flickering flame spikes ring the user's feet and grow over 24 frames, over a
// dark disc with a light ring. After the first hit, until 40 frames after the end, grey smoke puffs off the user every 5 frames.
// Each hit: if no beam was seen in the last 8 frames, a stand-in stream from the user's head to the target for 14 frames. A hit
// within 30 frames of the last blast only gets a small burst. Otherwise the blast: two pops and a big burst of embers on the
// target; for 40 frames eleven flickering flame spikes rise round it over the first quarter, over a dark scorched disc, fading
// over the last 40%; three shock rings 4 frames apart; and five glowing cracks run out from its feet over 10 frames, fading over
// the last 40% of 50 frames. The move's big glowing 2D particles are hidden.
const BLAST_BURN = {
  track: true,
  hideParticles: isBigGlow,
  frame(use, kit) {
    const data = use.data,
      user = use.f,
      frame = kit.frame,
      beam = segment(use, kit),
      palette = FIRE;
    if (beam) {
      ((data.seen = frame), drawFlameStream(kit, beam.p0, beam.p1, frame, use.seed, 9));
      const dir = beam.p1.clone().sub(beam.p0).normalize();
      for (let i = 0; i < 2; i++)
        fullCircle(
          kit,
          beam.p0.clone().addScaledVector(dir, 5 + i * 7),
          roll(zAxisTo(dir), frame * 0.3),
          9 + i * 4,
          2.8,
          i ? palette[1] : palette[3],
          0.9,
          false,
          8,
        );
      return;
    }
    if (use.live && !use.hits.length && !(frame - (data.seen ?? -99) < 12)) {
      const feet = kit.feet(user),
        radius = user.radius || 12,
        height = kit.H(user),
        grow = Math.min(1, use.age / 24);
      for (let i = 0; i < 9; i++) {
        const angle = i * 0.698 + frame * 0.06,
          flicker = 0.6 + 0.4 * Math.sin(frame * 0.9 + i * 1.7),
          flameHeight = height * (0.4 + 0.7 * grow) * flicker;
        kit.spike(
          vec3(feet.x + Math.cos(angle) * radius * 1.5, feet.y, feet.z + Math.sin(angle) * radius * 1.5),
          flameHeight,
          flameHeight * 0.45,
          i % 2 ? palette[0] : palette[1],
          1,
          {
            yaw: angle,
          },
        );
      }
      (groundDisc(kit, feet, radius * (1.4 + 0.8 * grow), palette[3], 0.6),
        kit.ring(vec3(feet.x, 0.9, feet.z), radius * (1.5 + 0.8 * grow), 2.6, palette[1], 0.9, false));
    } else
      // (use.live ? 0 : (frame - use.ended) / 40) is endProgress(use, kit, 40) written out.
      use.hits.length &&
        (use.live ? 0 : (frame - use.ended) / 40) < 1 &&
        frame % 5 === 0 &&
        kit.puffs(kit.body(user).add(vec3(0, kit.H(user) * 0.3, 0)), 2, 4, [90, 84, 84], 26, 8, 0.5);
  },
  hit(use, kit, hit) {
    const data = use.data,
      user = use.f,
      target = hit.t,
      palette = FIRE,
      targetBody = kit.body(target),
      ground = kit.feet(target).setY(0),
      scale = sizeOf(kit, target),
      targetRadius = target.radius || 12;
    if (
      (kit.frame - (data.seen ?? -99) < 8 ||
        ((data.seen = kit.frame + 12),
        kit.spawn(14, (progress, age, streamSeed) =>
          drawFlameStream(kit, kit.head(user), kit.body(target), kit.frame, streamSeed, 9, 1 - progress * progress),
        )),
      data.blown && kit.frame - data.blown < 30)
    ) {
      kit.burst(targetBody, 6, 2.6, [palette[0], palette[1]], 20, {
        size: 2.6,
        up: 1,
      });
      return;
    }
    ((data.blown = kit.frame),
      kit.pop(targetBody, 16 * scale, palette[0], 14, false),
      kit.pop(targetBody, 10 * scale, palette[1], 10, false),
      kit.burst(targetBody, 20, 4.6, [palette[0], palette[1], FLAME_YELLOW, palette[3]], 36, {
        size: 3.8,
        up: 1,
      }),
      kit.spawn(40, (progress, age, seed) => {
        const alpha = progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1,
          rise = easeOut(progress * 4);
        for (let i = 0; i < 11; i++) {
          const angle = i * 0.571 + kit.rnd(seed, i),
            reach = targetRadius * (1 + 1.3 * kit.rnd(seed, i + 9)),
            flicker = 0.6 + 0.4 * Math.sin(age * 0.9 + i * 1.7),
            flameHeight = kit.H(target) * (0.8 + kit.rnd(seed, i + 20)) * flicker * rise;
          kit.spike(
            vec3(ground.x + Math.cos(angle) * reach, 0, ground.z + Math.sin(angle) * reach),
            flameHeight,
            flameHeight * 0.42,
            i % 3 === 0 ? FLAME_YELLOW : i % 2 ? palette[0] : palette[1],
            alpha,
            {
              yaw: angle,
            },
          );
        }
        groundDisc(kit, ground, targetRadius * 2.6, palette[3], 0.6 * alpha);
      }));
    for (let i = 0; i < 3; i++)
      after(kit, i * 4, () => kit.shock(vec3(ground.x, 0.8, ground.z), 8, (50 + i * 16) * scale, palette[i % 2], 22, 5, false));
    for (let crack = 0; crack < 5; crack++) {
      const angle = crack * 1.257 + kit.rnd(use.seed, crack);
      kit.spawn(50, (progress) => {
        const alpha = progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1,
          grow = Math.min(1, progress * 5);
        let previous = vec3(ground.x, 0.9, ground.z);
        for (let step = 1; step <= 5 * grow; step++) {
          const along = targetRadius * 0.8 * step,
            jitter = kit.srnd(use.seed, crack * 10 + step) * 6,
            point = vec3(
              ground.x + Math.cos(angle) * along - Math.sin(angle) * jitter,
              0.9,
              ground.z + Math.sin(angle) * along + Math.cos(angle) * jitter,
            );
          (kit.bar(previous, point, 3.8, palette[3], alpha, false, 1.2),
            kit.bar(previous, point, 1.6, palette[1], alpha, false, 1.6),
            (previous = point));
        }
      });
    }
  },
};
/**
 * One frame of a water jet from `from` to `to`: a water bar with up to 40 boxes (one per 4 of length) spiralling round it and
 * flowing along at 6.5 a frame, foam on every third; rings every 30 along it that slide forward 4 a frame; a foam ball at the far
 * end and a dark one at the start. Nothing when the jet is shorter than 2. seed is not used.
 */
function drawCannonJet(kit, from, to, frame, seed, width, alpha = 1) {
  const dir = to.clone().sub(from),
    length = dir.length();
  if (length < 2) return;
  dir.multiplyScalar(1 / length);
  const [side, up] = sideAndUp(dir),
    palette = WATER,
    quat = zAxisTo(dir);
  kit.bar(from, to, width, palette[0], 0.95 * alpha);
  for (let i = 0, count = Math.min(40, Math.ceil(length / 4)); i < count; i++) {
    const along = ((i * length) / count + frame * 6.5) % length,
      angle = i * 0.9 + frame * 0.4;
    kit.box(
      from
        .clone()
        .addScaledVector(dir, along)
        .addScaledVector(side, Math.cos(angle) * width * 0.62)
        .addScaledVector(up, Math.sin(angle) * width * 0.62),
      [width * 0.42, width * 0.42, width * 0.9],
      i % 3 === 0 ? FOAM : i % 2 ? palette[1] : palette[3],
      alpha,
      {
        q: quat,
      },
    );
  }
  for (let ringAt = (frame * 4) % 30; ringAt < length; ringAt += 30)
    fullCircle(kit, from.clone().addScaledVector(dir, ringAt), quat, width * 0.95, 2.4, palette[1], 0.9 * alpha, false, 8);
  (kit.ball(to, width * 0.95, FOAM, alpha, {
    yaw: frame * 0.3,
  }),
    kit.ball(from, width * 0.8, palette[3], alpha, {
      yaw: frame * 0.2,
    }));
}
// Hydro Cannon (track is on so segment can read the 2D visuals): while the move's 2D beam can be seen, a water jet runs along it
// (data.seen notes the frame). Otherwise, while live before any hit and not within 12 frames of seeing the beam, three rings spin
// (by turns one way and the other) round a muzzle in front of the user's head, growing over 22 frames round a light ball, eight
// water drops rise from a ring round its feet to the muzzle's height, closing in as they go, and a ring lies at its feet. After
// the first hit, until 40 frames after the end, a drop falls off the user's body every 4 frames and fades over 16. Each hit: if
// no beam was seen in the last 8 frames, a stand-in jet from the user's head to the target for 14 frames. A hit within 30 frames
// of the last blast only gets a small burst of spray. Otherwise: two pops (water, then foam), a big burst of spray and water
// columns round the target (splashColumns, × 1.25). The move's big glowing 2D particles are hidden.
const HYDRO_CANNON = {
    track: true,
    hideParticles: isBigGlow,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame,
        beam = segment(use, kit),
        palette = WATER,
        radius = user.radius || 12;
      if (beam) {
        ((data.seen = frame), drawCannonJet(kit, beam.p0, beam.p1, frame, use.seed, 8));
        return;
      }
      if (use.live && !use.hits.length && !(frame - (data.seen ?? -99) < 12)) {
        const dir = aim(kit, user, use.t),
          muzzle = kit.head(user).addScaledVector(dir, radius * 0.9),
          quat = zAxisTo(dir),
          grow = Math.min(1, use.age / 22),
          feet = kit.feet(user);
        for (let i = 0; i < 3; i++)
          fullCircle(
            kit,
            muzzle.clone().addScaledVector(dir, i * 4),
            roll(quat, frame * 0.25 * (i % 2 ? -1 : 1)),
            (5 + 5 * grow) * (1 - i * 0.16),
            2.8,
            [palette[3], palette[0], palette[1]][i],
            1,
            false,
            8,
          );
        kit.ball(muzzle, 2 + 4 * grow, palette[1], 1, {
          yaw: frame * 0.3,
        });
        for (let i = 0; i < 8; i++) {
          const phase = (frame * 0.045 + i / 8) % 1,
            angle = i * 0.785 + frame * 0.1;
          kit.box(
            vec3(
              feet.x + Math.cos(angle) * radius * 2 * (1 - phase),
              1 + phase * (muzzle.y - 1),
              feet.z + Math.sin(angle) * radius * 2 * (1 - phase),
            ),
            [1.8, 5.4, 1.8],
            i % 2 ? palette[1] : palette[0],
            0.95,
          );
        }
        kit.ring(vec3(feet.x, 0.8, feet.z), radius * 2, 2.4, palette[1], 0.7, false);
      } else if (use.hits.length && (use.live ? 0 : (frame - use.ended) / 40) < 1 && frame % 4 === 0) {
        const dropPos = kit.body(user).add(vec3(kit.srnd(frame, 1) * radius, kit.H(user) * 0.3, kit.srnd(frame, 2) * radius));
        kit.spawn(16, (progress, age) => kit.box(dropPos.clone().add(vec3(0, -age * 1.2, 0)), [1.5, 3.6, 1.5], palette[1], 1 - progress));
      }
    },
    hit(use, kit, hit) {
      const data = use.data,
        user = use.f,
        target = hit.t,
        palette = WATER,
        targetBody = kit.body(target),
        scale = sizeOf(kit, target);
      if (
        (kit.frame - (data.seen ?? -99) < 8 ||
          ((data.seen = kit.frame + 12),
          kit.spawn(14, (progress, age, streamSeed) =>
            drawCannonJet(kit, kit.head(user), kit.body(target), kit.frame, streamSeed, 8, 1 - progress * progress),
          )),
        data.blown && kit.frame - data.blown < 30)
      ) {
        kit.burst(targetBody, 6, 3, [palette[0], palette[1], FOAM], 22, {
          size: 2.6,
          up: 1,
        });
        return;
      }
      ((data.blown = kit.frame),
        kit.pop(targetBody, 14 * scale, palette[0], 12, false),
        kit.pop(targetBody, 9 * scale, FOAM, 9, false),
        kit.burst(targetBody, 20, 4.6, [palette[0], palette[1], FOAM, palette[3]], 38, {
          size: 3.6,
          up: 1.2,
        }),
        splashColumns(kit, target, 1.25));
    },
  },
  // Sonic Boom's palette: sky blue, blue, white and deep blue.
  SONIC_COLORS = [
    [104, 164, 255],
    [48, 100, 232],
    [255, 255, 255],
    [30, 62, 180],
  ];
/**
 * A sonic wave at pos heading along dir: two crescents bulging forward round a centre size behind pos, one upright (thick, sky blue,
 * with a thin white one just outside it) and one lying flat (blue, tapered), and two deep blue rings behind it that keep sliding
 * back and fading.
 */
function drawSonicWave(kit, pos, dir, size, frame, alpha = 1) {
  const side = perp(dir),
    uprightQuat = basisQuat(dir, Y_AXIS.clone(), side),
    flatQuat = basisQuat(dir, side, vec3(0, -1, 0)),
    centre = pos.clone().addScaledVector(dir, -size);
  (kit.arc(centre, uprightQuat, size, -1.1, 1.1, size * 0.46, SONIC_COLORS[0], alpha, false, 9),
    kit.arc(centre, uprightQuat, size * 1.2, -1.05, 1.05, size * 0.16, SONIC_COLORS[2], alpha, false, 9),
    kit.arc(centre, flatQuat, size, -1.1, 1.1, size * 0.42, SONIC_COLORS[1], alpha, false, 9, true, true));
  for (let i = 1; i <= 2; i++)
    fullCircle(
      kit,
      pos.clone().addScaledVector(dir, -size * 0.5 - i * 9 - ((frame * 2) % 9)),
      zAxisTo(dir),
      size * (0.5 + i * 0.25),
      2,
      SONIC_COLORS[3],
      alpha * (0.8 - i * 0.25),
      false,
      10,
    );
}
// Sonic Boom (track is on so focus can read the 2D visuals) follows the move's 2D projectile. data.st is its state: unset, then
// 'charge' once the projectile is seen, 'fly' once it is more than the user's radius + 18 from the user's body, and 'done' once
// it struck; data.pos is the wave's place, eased 0.7 of the way toward the projectile each frame. While live before anything is
// seen or hit, a small wave grows in front of the user over 10 frames. While the projectile is seen, a wave rides on it (19 while
// charging, 36 flying), and in flight every other frame it leaves a ring that widens and fades over 14 frames. If the projectile
// is lost for more than 6 frames in flight, a small impact where it was and the move is done. Each hit: if it was not flying, a
// stand-in wave crosses from in front of the user to the target in 5 frames; then an impact (× 1.2), three rings 3 frames apart
// that push 30 on through the target as they widen and fade, the wave going on through it (growing and fading over 12 frames)
// and a shock ring at its feet. The move's big glowing 2D particles are hidden.
const SONIC_BOOM = {
    track: true,
    hideParticles: isBigGlow,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame,
        dir = aim(kit, user, use.t);
      if (data.st === 'done') return;
      // focus keeps its own state in use.data (v, last, lost).
      const projectile = focus(use);
      if (!projectile) {
        data.st === 'fly' && data.lost > 6 && data.pos
          ? (impact(kit, data.pos, [SONIC_COLORS[1], SONIC_COLORS[0], SONIC_COLORS[2], SONIC_COLORS[3]], 0.8), (data.st = 'done'))
          : use.live &&
            !data.st &&
            !use.hits.length &&
            drawSonicWave(kit, kit.front(user, 1.4), dir, 15 * Math.min(1, use.age / 10), frame);
        return;
      }
      const pos = kit.lift(projectile.x, projectile.y);
      if (
        ((data.pos = data.pos ? data.pos.lerp(pos, 0.7) : pos),
        data.st || (data.st = 'charge'),
        data.st === 'charge' &&
          Math.hypot(projectile.x - user.x, projectile.y - (user.y - (user.bodyH || 30) * 0.5)) > (user.radius || 12) + 18 &&
          (data.st = 'fly'),
        drawSonicWave(kit, data.pos, dir, data.st === 'charge' ? 19 : 36, frame),
        data.st === 'fly' && frame % 2 === 0)
      ) {
        const ringPos = data.pos.clone(),
          quat = zAxisTo(dir);
        kit.spawn(14, (progress) =>
          fullCircle(kit, ringPos, quat, 10 + 16 * progress, 3.4 * (1 - progress), SONIC_COLORS[1], 1 - progress, false, 10),
        );
      }
    },
    hit(use, kit, hit) {
      const data = use.data,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        contact = near(kit, user, target, dir),
        scale = sizeOf(kit, target),
        quat = zAxisTo(dir),
        impactColors = [SONIC_COLORS[1], SONIC_COLORS[0], SONIC_COLORS[2], SONIC_COLORS[3]];
      if (data.st !== 'fly') {
        const front = kit.front(user, 1.4);
        kit.spawn(5, (progress, age) => drawSonicWave(kit, front.clone().lerp(contact, age / 5), dir, 36, kit.frame));
      }
      ((data.st = 'done'), impact(kit, contact, impactColors, 1.2 * scale, dir));
      for (let i = 0; i < 3; i++)
        after(kit, i * 3, () =>
          kit.spawn(18, (progress) =>
            fullCircle(
              kit,
              contact.clone().addScaledVector(dir, 30 * progress),
              quat,
              (10 + 34 * easeOut(progress)) * scale,
              5 * (1 - progress) + 0.8,
              SONIC_COLORS[i % 2],
              1 - progress * progress,
              false,
              10,
            ),
          ),
        );
      (kit.spawn(12, (progress, age) =>
        drawSonicWave(
          kit,
          contact.clone().addScaledVector(dir, 8 + 26 * easeOut(progress)),
          dir,
          36 * (1 + 0.3 * progress),
          kit.frame,
          1 - progress * progress,
        ),
      ),
        kit.shock(vec3(contact.x, 0.8, contact.z), 4, 34 * scale, SONIC_COLORS[1], 16, 3, false));
    },
  },
  // Rock Climb: from the start until 26 frames after the end, six rows of rock walls rise along both sides of the path from where
  // the user stood to where the target stood (noted on the first frame in data.from and data.to, with the user's radius in data.R
  // and the taller fighter's height in data.H). One row starts every 3 frames from frame 2 and rises over 6, each row taller toward
  // the target (row i is 14 + 0.12 × data.H × (i + 1) high, at most 0.95 × data.H), each wall a rock box with a pale cap; the wall
  // on the world +z side (down the board) stands only 0.4 as high. After the end the walls sink back. While the user rushes before any hit:
  // speed lines and bits of rock kicked up every other frame. Each hit: an impact (× 1.5) on the near side of the target, a little
  // above its middle, a spike burst, a ground burst at its feet, and three rock cubes circling over its head for 30 frames (dizzy),
  // fading over the last 30%. The move's big glowing 2D particles are hidden.
  ROCK_CLIMB = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      const motion = userMotion(use, kit),
        data = use.data,
        user = use.f,
        target = use.t,
        frame = kit.frame,
        palette = ROCK_COLORS,
        rockColors = [palette[0], palette[3], palette[1]],
        // endProgress(use, kit, 26) written out.
        fade = use.live ? 0 : (frame - use.ended) / 26;
      if (fade >= 1) return;
      data.from ||
        ((data.from = kit.feet(user).setY(0)),
        (data.to = kit.feet(target).setY(0)),
        (data.R = user.radius || 12),
        (data.H = Math.max(kit.H(target), kit.H(user))));
      const from = data.from,
        dir = vec3(data.to.x - from.x, 0, data.to.z - from.z),
        distance = dir.length() || 1;
      dir.multiplyScalar(1 / distance);
      const side = perp(dir),
        rows = 6,
        yaw = yawOf(dir),
        alpha = 1 - fade * fade;
      for (let i = 0; i < rows; i++) {
        const rowAge = use.age - 2 - i * 3;
        if (rowAge < 0) continue;
        const rise = easeOut(rowAge / 6) * alpha,
          share = (i + 0.5) / rows,
          rowLength = (distance / rows) * 1.02;
        for (const sideSign of [-1, 1]) {
          // rand is not used.
          const rand = kit.rnd(use.seed, i * 2 + (sideSign > 0 ? 1 : 0)),
            lowSide = side.z * sideSign > 0,
            wallHeight = Math.min(data.H * 0.95, 14 + data.H * 0.12 * (i + 1)) * rise * (lowSide ? 0.4 : 1),
            wallPos = from
              .clone()
              .addScaledVector(dir, data.R + share * (distance - data.R * 0.5))
              .addScaledVector(side, sideSign * (data.R * 1.5 + 6));
          (kit.box(
            wallPos.clone().setY(wallHeight / 2 - 0.5),
            [rowLength, wallHeight, 7],
            rockColors[(i + (sideSign > 0 ? 1 : 0)) % 3],
            1,
            {
              yaw: yaw,
            },
          ),
            kit.box(wallPos.clone().setY(wallHeight - 0.2), [rowLength * 1.04, 2.4, 8.4], palette[2], 1, {
              yaw: yaw,
            }));
        }
      }
      use.live &&
        motion.hot &&
        !use.hits.length &&
        (speedLines(kit, kit.body(user), motion.dir, data.R, kit.H(user), [palette[1], palette[2]], frame, 5, 1.6),
        frame % 2 === 0 &&
          kit.burst(kit.feet(user).setY(2), 2, 2, rockColors, 16, {
            size: 2.2,
            up: 0.8,
          }));
    },
    hit(use, kit, hit) {
      const palette = ROCK_COLORS,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        contact = near(kit, user, target, dir).add(vec3(0, kit.H(target) * 0.25, 0)),
        rockColors = [palette[0], palette[3], palette[1]];
      (impact(kit, contact, palette, 1.5 * scale, dir),
        spikeBurst(kit, contact, facing(dir), 15 * scale, palette, 10, 8, use.seed + hit.n),
        groundBurst(kit, kit.feet(target), 0.8 * scale, rockColors),
        kit.spawn(30, (progress, age) => {
          const alpha = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1,
            centre = kit.feet(target).add(vec3(0, kit.H(target) + 9, 0));
          for (let i = 0; i < 3; i++) {
            const angle = age * 0.3 + i * 2.094;
            kit.box(
              vec3(centre.x + Math.cos(angle) * 11 * scale, centre.y + Math.sin(angle * 2) * 1.5, centre.z + Math.sin(angle) * 11 * scale),
              3.6,
              rockColors[i],
              alpha,
              {
                yaw: angle,
                pitch: age * 0.2,
              },
            );
          }
        }));
    },
  };
/**
 * A pixel open hand at pos turned by quat, in cells of cell: a palm, a dark cuff at the wrist end, four light fingers reaching out
 * the other way (the outer two shorter) and a light thumb along the top.
 */
function drawChopHand(kit, pos, quat, cell, palette, alpha = 1) {
  const across = vec3(1, 0, 0).applyQuaternion(quat),
    up = vec3(0, 1, 0).applyQuaternion(quat);
  (kit.box(pos, [cell * 3, cell * 3.3, cell * 1.3], palette[0], alpha, {
    q: quat,
  }),
    kit.box(pos.clone().addScaledVector(across, -cell * 2.4), [cell * 1.8, cell * 2.3, cell * 1.5], palette[3], alpha, {
      q: quat,
    }));
  for (let i = 0; i < 4; i++)
    kit.box(
      pos
        .clone()
        .addScaledVector(across, cell * (3 - (i === 0 || i === 3 ? 0.3 : 0)))
        .addScaledVector(up, (i - 1.5) * cell * 0.84),
      [cell * (i === 0 || i === 3 ? 2.6 : 3.2), cell * 0.7, cell * 1.2],
      palette[1],
      alpha,
      {
        q: quat,
      },
    );
  kit.box(
    pos
      .clone()
      .addScaledVector(across, cell * 0.7)
      .addScaledVector(up, cell * 2.2),
    [cell * 1.9, cell * 0.9, cell * 1.2],
    palette[1],
    alpha,
    {
      q: quat,
    },
  );
}
// Karate Chop: while live before any hit, the hand hovers over the user's head, a little toward the target, bobbing and raised
// (rolled 1.2 rad), fading in over 5 frames; rushing: speed lines and an afterimage; standing: a charge ring. Each hit: the hand
// chops down past the target's near side in 4 frames, from 0.95 × its height above to 0.15 below, turning from raised to its hit
// angle (tilted 0.3 rad, one way or the other by turns); a fading streak follows it for 12 frames, and it fades over the last 7 of
// 20. 3 frames in: a spike burst and an impact (× 0.9) where it lands. The move's big glowing 2D particles are hidden.
const KARATE_CHOP = {
    hideParticles: isBigGlow,
    frame(use, kit) {
      const motion = userMotion(use, kit),
        user = use.f,
        frame = kit.frame;
      if (!use.live || use.hits.length) return;
      const palette = FIGHTING,
        dir = aim(kit, user, use.t),
        radius = user.radius || 12,
        height = kit.H(user),
        cell = Math.max(3, height * 0.075);
      (drawChopHand(
        kit,
        kit
          .feet(user)
          .add(vec3(0, height + 12 + Math.sin(use.age * 0.5) * 2, 0))
          .addScaledVector(dir, radius * 0.6),
        roll(show(dir), 1.2),
        cell,
        palette,
        Math.min(1, use.age / 5),
      ),
        motion.hot
          ? (speedLines(kit, kit.body(user), motion.dir, radius, height, [palette[1], palette[2]], frame, 5, 1.5),
            dropAfterimage(kit, use, palette[0], 0.35))
          : chargeRing(kit, use, palette[1]));
    },
    hit(use, kit, hit) {
      const palette = FIGHTING,
        user = use.f,
        target = hit.t,
        dir = aim(kit, user, target),
        scale = sizeOf(kit, target),
        seed = use.seed + hit.n * 131,
        targetHeight = kit.H(target),
        quat = roll(show(dir), (hit.n % 2 ? -1 : 1) * 0.3),
        chopUp = vec3(0, 1, 0).applyQuaternion(quat),
        cell = 4.4 * scale,
        contact = near(kit, user, target, dir),
        raised = contact.clone().addScaledVector(chopUp, targetHeight * 0.95),
        landed = contact.clone().addScaledVector(chopUp, -targetHeight * 0.15);
      (kit.spawn(20, (progress, age) => {
        const share = Math.min(1, age / 4),
          handPos = raised.clone().lerp(landed, easeOut(share)),
          alpha = age > 13 ? 1 - (age - 13) / 7 : 1;
        (drawChopHand(
          kit,
          handPos.clone().addScaledVector(chopUp, cell * 1.5),
          roll(quat, 1.2 * (1 - easeOut(share))),
          cell,
          palette,
          alpha,
        ),
          age < 12 &&
            (kit.bar(raised, handPos, 4.6 * scale * (1 - age / 12), palette[0], 1 - age / 12),
            kit.bar(raised, handPos, 1.7 * scale, palette[2], 0.9 * (1 - age / 12), true)));
      }),
        after(kit, 3, () => {
          (spikeBurst(kit, landed, facing(dir), 12 * scale, palette, 9, 7, seed), impact(kit, landed, palette, 0.9 * scale, dir));
        }));
    },
  },
  // The defs by move name. moves/table.js merges this map into MOVES3D, but famA–famG replace every entry (see the header).
  CUSTOM = {
    Fly: FLY,
    'Ice Shard': ICE_SHARD,
    'Grassy Glide': GRASSY_GLIDE,
    Sandstorm: SANDSTORM,
    'Dragon Breath': DRAGON_BREATH,
    Tailwind: TAILWIND,
    Accelerock: ACCELEROCK,
    Facade: FACADE,
    Substitute: SUBSTITUTE,
    'Quiver Dance': QUIVER_DANCE,
    Psyshock: PSYSHOCK,
    Poltergeist: POLTERGEIST,
    Explosion: EXPLOSION,
    Agility: AGILITY,
    Magnitude: MAGNITUDE,
    'Floral Healing': FLORAL_HEALING,
    Slash: SLASH,
    'Wave Crash': WAVE_CRASH,
    Pursuit: PURSUIT,
    'Pay Day': PAY_DAY,
    Tackle: TACKLE,
    'Vine Whip': VINE_WHIP,
    'Fire Spin': FIRE_SPIN,
    Bite: BITE,
    Feint: FEINT,
    'Horn Attack': HORN_ATTACK,
    Metronome: METRONOME,
    'Mud Shot': MUD_SHOT,
    'Sunny Day': SUNNY_DAY,
    Headbutt: HEADBUTT,
    Counter: COUNTER,
    'Blast Burn': BLAST_BURN,
    'Hydro Cannon': HYDRO_CANNON,
    'Sonic Boom': SONIC_BOOM,
    'Rock Climb': ROCK_CLIMB,
    'Karate Chop': KARATE_CHOP,
  };
export { CUSTOM };
