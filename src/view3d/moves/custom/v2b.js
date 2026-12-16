// Custom 3D moves, set 2b: Earthquake (the user jumps, and its landing cracks the ground open around it), Blizzard (a stream of snow
// from the mouth that can lock the target in ice), Swords Dance (four swords circle the user, then two big ones cross above its head)
// and Extreme Speed (a dash with afterimages and a fast slash). moves/table.js merges CUSTOM into MOVES3D and MOVES3D_V2 (after
// custom/v2.js, before famA–famG); no file merged later defines these four moves again, so these are the defs played in the game.
// famG.js also imports CUSTOM and uses CUSTOM.Earthquake as its Magnitude.
// Local helpers: shake, hitWeight, dirToCamera, sizeOf, drawRing and SCORCH are the same as in custom/v2.js; yAxisTo, drawRockSlab,
// throwGravel, throwShards and flatTube are this file's own. startQuake and drawQuake belong to Earthquake, drawSword and playFinale
// to Swords Dance.
// Each move is a set of hooks (see moves/index.js: use is the move in progress, with user f, target t, data, seed, age, live, hits).

import * as THREE from '/vendor/three/three.bundle.js';
import { V as vec3, pal as paletteOf, clamp01, ease, easeOut, mixc as mixColor } from '/view3d/moves/kit.js';
import { aim, show, roll, perp, after, segment } from '/view3d/moves/arch.js';
// Up, the x axis (the long axis of the tube mesh) and white.
const Y_AXIS = new THREE.Vector3(0, 1, 0),
  X_AXIS = new THREE.Vector3(1, 0, 0),
  WHITE = [255, 255, 255],
  TAU = Math.PI * 2,
  // Shakes the camera (kit.cam, if there is one) unless power is tiny. kit.cam takes only the power; pos is passed but not used.
  shake = (kit, power, pos) => {
    try {
      power > 0.02 && kit.cam?.(Math.min(1, power), pos);
    } catch {}
  },
  // How heavy a hit looks (kit.weight, 0–1), or 0.5 without a hit or if that fails.
  hitWeight = (kit, hit) => {
    try {
      return hit && kit.weight ? kit.weight(hit) : 0.5;
    } catch {
      return 0.5;
    }
  },
  // The direction from pos to the camera, or a default slightly up and toward +z.
  dirToCamera = (kit, pos) => (kit.toCam ? kit.toCam(pos) : vec3(0, 0.35, 1).normalize());
// A glowing ring around axis at pos over a wider, darker ring of darkColor. opts: erode, hot, scroll.
function drawRing(kit, pos, axis, radius, thickness, colorA, colorB, darkColor, alpha, opts = {}) {
  radius < 0.5 ||
    alpha < 0.02 ||
    !kit.hoop ||
    (kit.hoop(pos, axis, radius * 1.04, thickness * 1.8, darkColor, darkColor, alpha * 0.6, {
      add: false,
      hot: 0,
      erode: opts.erode ?? 0.1,
      scroll: 1,
    }),
    kit.hoop(pos, axis, radius, thickness, colorA, colorB, alpha, {
      hot: opts.hot ?? 0.35,
      erode: opts.erode ?? 0.1,
      scroll: opts.scroll ?? 1.6,
    }));
}
/** How big the hit effects on a fighter should be: its height (kit.H) over 38, kept within 0.85–2. */
const sizeOf = (kit, fighter) => Math.max(0.85, Math.min(2, kit.H(fighter) / 38)),
  // A rotation that first spins a shape by spin (radians) about its own y axis, then turns that axis to dir.
  yAxisTo = (dir, spin = 0) =>
    new THREE.Quaternion().setFromUnitVectors(Y_AXIS, dir).multiply(new THREE.Quaternion().setFromAxisAngle(Y_AXIS, spin)),
  // Earthquake's colours. [light, dark] pairs: near black cracks, brown gravel, pale dust, scorch (cracks and burn marks) and the
  // grey of the rock slabs; GLOW_ORANGE and GLOW_RED are the hot glow in the cracks.
  CRACK_DARK = [
    [30, 27, 26],
    [8, 7, 7],
  ],
  GRAVEL = [
    [198, 164, 116],
    [56, 38, 24],
  ],
  DUST = [
    [200, 172, 128],
    [112, 88, 60],
  ],
  GLOW_ORANGE = [255, 178, 72],
  GLOW_RED = [214, 66, 14],
  SCORCH = [
    [52, 36, 24],
    [22, 15, 10],
  ],
  ROCK_GREY = [
    [150, 140, 128],
    [44, 40, 36],
  ];
/**
 * A slab of rock jutting out of the ground at base along dir, height tall and width wide (depth is its thickness as a share of
 * width, at least 0.5), spun by spin about dir. A slab 9 or taller gets a second, smaller rock beside it that leans further out.
 * seed sets its texture and where the second rock sits. No caller passes colors, so it is always ROCK_GREY.
 */
function drawRockSlab(kit, base, dir, spin, width, height, seed, alpha = 1, depth = 0.6, colors = ROCK_GREY) {
  if (height < 0.4 || alpha <= 0.02) return;
  const seedPhase = (seed % 97) * 0.13,
    quat = yAxisTo(dir, spin);
  if (
    (kit.vfx.mesh(
      'rock',
      false,
      base.clone().addScaledVector(dir, height * 0.42),
      [width * 0.8, height * 0.55, width * Math.max(depth, 0.5) * 0.85],
      quat,
      colors[0],
      colors[1],
      alpha,
      {
        mode: 1,
        scroll: 0,
        tileU: 1.6,
        tileV: 2.6,
        seed: seedPhase,
        hot: 0,
        erode: 0.12,
      },
    ),
    height < 9)
  )
    return;
  // dir with its ground part made 1.5 times longer: the second rock leans further out than the first.
  const leanDir = dir.clone().multiplyScalar(1.5).setY(dir.y).normalize();
  kit.vfx.mesh(
    'rock',
    false,
    base
      .clone()
      .add(vec3(Math.cos(seedPhase * 9) * width * 0.6, 0, Math.sin(seedPhase * 9) * width * 0.6))
      .addScaledVector(leanDir, height * 0.25),
    [width * 0.6, height * 0.34, width * 0.55],
    yAxisTo(leanDir, spin + 1.1),
    mixColor(colors[0], colors[1], 0.35),
    colors[1],
    alpha,
    {
      mode: 1,
      scroll: 0,
      tileU: 1.3,
      tileV: 2,
      seed: seedPhase + 0.5,
      hot: 0,
      erode: 0.14,
    },
  );
}
/**
 * count bits of gravel thrown up from pos for life frames: each flies out within opts.cone (1.15) radians of straight up at about
 * speed, slows down, falls (opts.grav, 0.17) and is held at y = 1 once it comes down, where it stops spinning; they fade out and
 * crumble over the end. opts: size (2.8), cone, and also dir (bends the throw toward it, by opts.spread), grav and cols (default GRAVEL),
 * which no caller here passes.
 */
function throwGravel(kit, pos, count, speed, life = 36, opts = {}) {
  const origin = pos.clone(),
    dir = opts.dir?.clone(),
    gravity = opts.grav ?? 0.17,
    size = opts.size ?? 2.8,
    colors = opts.cols || GRAVEL,
    cone = opts.cone ?? 1.15;
  kit.spawn(life, (progress, age, seed) => {
    for (let i = 0; i < count; i++) {
      const angle = kit.rnd(seed, i * 5) * 6.283,
        polar = kit.rnd(seed, i * 5 + 1) * cone,
        power = speed * (0.45 + 0.75 * kit.rnd(seed, i * 5 + 2)),
        flightDir = vec3(Math.sin(polar) * Math.cos(angle), Math.cos(polar), Math.sin(polar) * Math.sin(angle));
      dir &&
        flightDir
          .multiplyScalar(opts.spread ?? 0.8)
          .add(dir)
          .normalize();
      // travel: the distance flown so far in units of power, with the speed falling 5% a frame (it never passes 20).
      const travel = (1 - Math.pow(0.95, age)) / 0.05,
        chunkPos = origin.clone().addScaledVector(flightDir, power * travel);
      chunkPos.y -= gravity * age * age * 0.5;
      const hasLanded = chunkPos.y < 1;
      hasLanded && (chunkPos.y = 1);
      const chunkSize = size * (0.5 + 0.9 * kit.rnd(seed, i * 5 + 3));
      kit.part('chunk', chunkPos, chunkSize, colors[0], colors[1], 1 - progress * progress * progress, {
        add: false,
        rot: angle + (hasLanded ? 0 : age * 0.22 * kit.srnd(seed, i * 5 + 4)),
        erode: Math.max(0, (progress - 0.7) * 2.2),
      });
    }
  });
}
/**
 * count glowing ice shards (long additive 'shard' sprites in palette[2] fading to palette[0]) bursting out of pos for life frames:
 * any way but nearly straight up or down, biased upward, slowing 10% a frame, falling (opts.grav, 0.1; no caller passes it), kept
 * above y = 1, spinning and fading out. opts.size (2.6) sets their size.
 */
function throwShards(kit, pos, count, speed, life, palette, opts = {}) {
  const origin = pos.clone(),
    size = opts.size ?? 2.6,
    gravity = opts.grav ?? 0.1;
  kit.spawn(life, (progress, age, seed) => {
    for (let i = 0; i < count; i++) {
      const angle = kit.rnd(seed, i * 4) * 6.283,
        polar = Math.acos(kit.srnd(seed, i * 4 + 1) * 0.9),
        power = speed * (0.5 + 0.7 * kit.rnd(seed, i * 4 + 2)),
        travel = (1 - Math.pow(0.9, age)) / 0.1,
        shardPos = vec3(
          origin.x + Math.sin(polar) * Math.cos(angle) * power * travel,
          origin.y + (Math.cos(polar) * 0.8 + 0.3) * power * travel - gravity * age * age * 0.5,
          origin.z + Math.sin(polar) * Math.sin(angle) * power * travel,
        );
      shardPos.y < 1 && (shardPos.y = 1);
      const shardSize = size * (0.6 + 0.8 * kit.rnd(seed, i * 4 + 3));
      kit.part('shard', shardPos, shardSize, palette[2], palette[0], 1 - progress * progress, {
        add: true,
        w: shardSize * 1.1,
        h: shardSize * 2.6,
        rot: angle + age * 0.3 * kit.srnd(seed, i + 60),
      });
    }
  });
}
/**
 * A tube mesh from from to to, squashed: its radius is width sideways and opts.th up and down (0.5 by default, but both callers
 * pass 0.12), so a level one lies flat like a ribbon. additive picks the blending. Earthquake draws its cracks with it. opts: th,
 * scroll, seed, hot, erode.
 */
function flatTube(kit, from, to, width, additive, colorA, colorB, alpha, opts = {}) {
  const dir = to.clone().sub(from),
    length = dir.length();
  length < 0.4 ||
    alpha <= 0.02 ||
    (dir.multiplyScalar(1 / length),
    kit.vfx.mesh(
      'tube',
      additive,
      from,
      [length, opts.th ?? 0.5, width],
      new THREE.Quaternion().setFromUnitVectors(X_AXIS, dir),
      colorA,
      colorB,
      alpha,
      {
        mode: 0,
        head: 1.2,
        tail: -0.3,
        scroll: opts.scroll ?? 0.4,
        tileU: Math.max(0.6, length / 34),
        tileV: 1,
        seed: opts.seed ?? 0,
        hot: opts.hot ?? 0.5,
        erode: opts.erode ?? 0,
      },
    ));
}
/**
 * Earthquake's landing, once per use (later calls do nothing). It stores in use.data what drawQuake needs each frame: t0 (this
 * frame), c (the user's feet on the ground, the centre), to (the target's feet), R (the quake's radius: the target's distance + 64,
 * at least 150), r0 (the inner radius, at least 0.24 R) and cracks (polylines {pts, ws: width per segment, start: how far from the
 * centre the crack starts, so it opens later}). The cracks: a main one to the target's feet with branches off it, five more
 * radiating from around the centre in the other directions, each with a fork. Then it starts the timed effects: burn marks (one at
 * the centre, three on the way to the target, four around) that last 150 frames, flares, rings, dust and gravel at each foot the
 * model has, a big camera shake and six weaker ones 7 frames apart, a flare, dust, gravel and sparks at the centre, a ring of dust
 * rolling out to R over 34 frames, and three rounds of gravel and dust further out, 5 frames apart.
 */
function startQuake(use, kit) {
  const data = use.data,
    user = use.f,
    target = use.t;
  if (data.t0 != null) return;
  data.t0 = kit.frame;
  const centre = (data.c = kit.feet(user).setY(0)),
    targetFeet = (data.to = kit.feet(target).setY(0)),
    targetDistance = Math.hypot(targetFeet.x - centre.x, targetFeet.z - centre.z),
    quakeRadius = (data.R = Math.max(150, targetDistance + 64)),
    scale = sizeOf(kit, user),
    seed = use.seed;
  data.r0 = Math.max((user.radius || 12) * 1.5 + 14, quakeRadius * 0.24);
  const cracks = (data.cracks = []),
    angleToTarget = Math.atan2(targetFeet.z - centre.z, targetFeet.x - centre.x),
    mainCrack = [centre.clone().setY(0.7)],
    side = vec3(-Math.sin(angleToTarget), 0, Math.cos(angleToTarget)),
    steps = Math.max(6, Math.round(targetDistance / 15));
  // The main crack: a point every ~15 units from the centre to the target's feet, the inner ones pushed up to 7 to either side.
  for (let i = 1; i <= steps; i++)
    mainCrack.push(
      vec3(centre.x + ((targetFeet.x - centre.x) * i) / steps, 0.7, centre.z + ((targetFeet.z - centre.z) * i) / steps).addScaledVector(
        side,
        i < steps ? kit.srnd(seed, i + 700) * 7 : 0,
      ),
    );
  // count values evenly spaced from from to to (the widths along a crack, thinning toward its end).
  const spaceEvenly = (count, from, to) =>
    Array.from(
      {
        length: count,
      },
      (_, index) => from + ((to - from) * index) / Math.max(1, count - 1),
    );
  cracks.push({
    pts: mainCrack,
    ws: spaceEvenly(steps, 4.2, 1.8),
    start: 0,
  });
  // A crack wandering out from start: steps of about step units, the heading turning up to 0.55 radians each step, until it is
  // length long or has 12 steps. Its width thins from width to a quarter of it; salt picks its random numbers. Adds it to cracks
  // and returns its points.
  const addBranch = (start, angle, length, width, step, salt, startDistance) => {
    const points = [start.clone().setY(0.7)];
    let tip = points[0],
      walked = 0,
      stepCount = 0;
    for (; walked < length && stepCount < 12;) {
      angle += kit.srnd(seed, salt + stepCount * 3) * 0.55;
      const stepLength = step * (0.7 + 0.6 * kit.rnd(seed, salt + stepCount * 3 + 1));
      ((tip = vec3(tip.x + Math.cos(angle) * stepLength, 0.7, tip.z + Math.sin(angle) * stepLength)),
        points.push(tip),
        (walked += stepLength),
        stepCount++);
    }
    return (
      cracks.push({
        pts: points,
        ws: spaceEvenly(points.length - 1, width, width * 0.25),
        start: startDistance,
      }),
      points
    );
  };
  // Short branches off every second or third point of the main crack, angled 0.6–1.1 radians to either side.
  for (let i = 2; i < steps - 1; i += 2 + (kit.rnd(seed, i + 800) > 0.5 ? 1 : 0))
    addBranch(
      mainCrack[i],
      angleToTarget + (kit.rnd(seed, i + 810) > 0.5 ? 1 : -1) * (0.6 + 0.5 * kit.rnd(seed, i + 820)),
      18 + 18 * kit.rnd(seed, i + 830),
      2,
      9,
      900 + i * 17,
      (targetDistance * i) / steps,
    );
  // Five cracks from 0.7 r0 out, one every sixth of a turn except toward the target (the main crack's way), 0.2–0.38 R long; each
  // forks once at its second or third point into a crack 0.4 as long. A crack's start is roughly how far its first point is from
  // the centre along the cracks.
  for (let i = 0; i < 5; i++) {
    const angle = angleToTarget + ((i + 1) * 6.283) / 6 + kit.srnd(seed, i + 720) * 0.3,
      length = quakeRadius * (0.2 + 0.18 * kit.rnd(seed, i + 730)),
      startRadius = data.r0 * 0.7,
      branch = addBranch(
        vec3(centre.x + Math.cos(angle) * startRadius, 0.7, centre.z + Math.sin(angle) * startRadius),
        angle,
        length,
        3,
        11,
        1e3 + i * 41,
        startRadius,
      ),
      forkAt = Math.min(branch.length - 2, 1 + Math.floor(kit.rnd(seed, i + 750) * 2));
    forkAt > 0 &&
      addBranch(
        branch[forkAt],
        angle + (kit.rnd(seed, i + 760) > 0.5 ? 1 : -1) * (0.7 + 0.4 * kit.rnd(seed, i + 770)),
        length * 0.4,
        1.6,
        8,
        1400 + i * 37,
        startRadius + (length * forkAt) / branch.length,
      );
  }
  // Burn marks as [position, radius, delay in frames]: a big one at the centre at once, three on the way to the target and four
  // scattered at 0.45–0.8 R, appearing one after another. Each lasts 150 frames: dark cracks and a splat (fading over the last 30%),
  // with glowing cracks on top for the first 35%.
  const scorchMarks = [[centre, data.r0 * 1.9, 0]];
  for (let i = 1; i <= 3; i++)
    scorchMarks.push([
      vec3(centre.x + ((targetFeet.x - centre.x) * i) / 3.4, 0, centre.z + ((targetFeet.z - centre.z) * i) / 3.4),
      18 + 8 * kit.rnd(seed, i + 760),
      i * 4,
    ]);
  for (let i = 0; i < 4; i++) {
    const angle = angleToTarget + 1 + i * 1.4 + kit.srnd(seed, i + 770) * 0.4,
      markDistance = quakeRadius * (0.45 + 0.35 * kit.rnd(seed, i + 780));
    scorchMarks.push([
      vec3(centre.x + Math.cos(angle) * markDistance, 0, centre.z + Math.sin(angle) * markDistance),
      14 + 10 * kit.rnd(seed, i + 790),
      6 + i * 3,
    ]);
  }
  for (const [markPos, markRadius, delay] of scorchMarks)
    after(kit, delay, () => {
      const decalPos = vec3(markPos.x, 0.7, markPos.z),
        rotation = kit.rnd(seed, markRadius * 7) * 6.283;
      kit.spawn(150, (progress) => {
        const fade = progress < 0.7 ? 1 : 1 - (progress - 0.7) / 0.3;
        (kit.decal?.(decalPos, markRadius * (0.8 + 0.2 * easeOut(progress * 6)), 'cracks', SCORCH[0], SCORCH[1], 0.9 * fade, {
          rot: rotation,
          erode: progress * 0.3,
        }),
          kit.decal?.(vec3(decalPos.x, 0.64, decalPos.z), markRadius * 1.35, 'splat', SCORCH[0], SCORCH[1], 0.5 * fade, {
            rot: rotation + 1,
            erode: 0.25 + progress * 0.4,
          }),
          progress < 0.35 &&
            kit.decal?.(
              vec3(decalPos.x, 0.8, decalPos.z),
              markRadius * 0.92,
              'cracks',
              GLOW_ORANGE,
              GLOW_RED,
              0.75 * (1 - progress / 0.35),
              {
                add: true,
                rot: rotation,
              },
            ));
      });
    });
  // A stomp at each of the model's feet (footL, footR; skipped when it has no such anchor): a flare, a ring, dust and gravel.
  for (const footSide of ['L', 'R']) {
    const foot = kit.at(user, 'foot' + footSide);
    if (!foot) continue;
    const footPos = vec3(foot.x, 0.9, foot.z);
    (kit.spawn(7, (progress) =>
      kit.flare(
        vec3(footPos.x, 3, footPos.z),
        15 * scale * (0.5 + 0.7 * easeOut(progress)),
        GLOW_ORANGE,
        GLOW_RED,
        0.7 * (1 - progress * progress),
        0.5,
      ),
    ),
      kit.spawn(14, (progress) =>
        drawRing(
          kit,
          footPos,
          Y_AXIS,
          4 + 22 * scale * easeOut(progress),
          1.6 * (1 - progress) + 0.5,
          GLOW_ORANGE,
          GLOW_RED,
          SCORCH[1],
          0.85 * (1 - progress) ** 1.3,
        ),
      ),
      kit.billow(vec3(footPos.x, 2.5, footPos.z), 4, 6 * scale, DUST[0], DUST[1], 40, 7, 0.45, 0.7),
      throwGravel(kit, vec3(footPos.x, 1.5, footPos.z), 5, 3, 34, {
        size: 2.4 * scale,
      }));
  }
  // A big jolt, then six aftershocks 7 frames apart, each weaker.
  shake(kit, 0.8, centre);
  for (let i = 1; i <= 6; i++) after(kit, i * 7, () => shake(kit, 0.32 * (1 - i / 7), centre));
  const flarePos = centre.clone().setY(4);
  (kit.spawn(7, (progress) => {
    (kit.flare(flarePos, 26 * scale * (0.5 + 0.8 * easeOut(progress)), WHITE, GLOW_ORANGE, 0.85 * (1 - progress * progress), 0.4),
      kit.bloom(flarePos, 28 * scale, GLOW_RED, 0.3 * (1 - progress)));
  }),
    kit.billow(centre.clone().setY(3), 10, 11 * scale, DUST[0], DUST[1], 52, 20 * scale, 0.4, 0.85),
    throwGravel(kit, centre.clone().setY(2), 24, 5.2, 50, {
      size: 4.2 * scale,
    }),
    kit.sparks(flarePos, 12, 4.2, GLOW_ORANGE, GLOW_RED, 20, {
      up: 0.7,
      len: 6,
      w: 1.6,
    }),
    // A ring of 22 dust puffs rolling out from the centre to R, rising, swelling and fading.
    kit.spawn(34, (progress, age, puffSeed) => {
      const ringRadius = 12 + (quakeRadius - 12) * Math.pow(progress, 0.75);
      for (let i = 0; i < 22; i++) {
        const angle = (i / 22) * 6.283 + kit.rnd(puffSeed, i) * 0.3,
          distance = ringRadius * (0.9 + 0.14 * kit.rnd(puffSeed, i + 30));
        kit.puff(
          vec3(
            centre.x + Math.cos(angle) * distance,
            3 + 7 * kit.rnd(puffSeed, i + 60) + 9 * progress,
            centre.z + Math.sin(angle) * distance,
          ),
          (7 + 15 * progress) * (0.7 + 0.6 * kit.rnd(puffSeed, i + 90)),
          DUST[0],
          DUST[1],
          0.8 * (1 - progress) ** 1.2,
          0.15 + progress * 0.6,
          i + age * 0.03,
        );
      }
    }));
  // At 5, 10 and 15 frames: three gravel and dust bursts at random angles, 1/4, 2/4 and then 3/4 of R out.
  for (let i = 1; i <= 3; i++)
    after(kit, i * 5, () => {
      for (let j = 0; j < 3; j++) {
        const angle = kit.rnd(seed, i * 9 + j) * 6.283,
          burstDistance = (quakeRadius * i) / 4;
        (throwGravel(kit, vec3(centre.x + Math.cos(angle) * burstDistance, 1.5, centre.z + Math.sin(angle) * burstDistance), 4, 2.9, 30, {
          size: 2.5,
        }),
          kit.billow(
            vec3(centre.x + Math.cos(angle) * burstDistance, 3, centre.z + Math.sin(angle) * burstDistance),
            3,
            8,
            DUST[0],
            DUST[1],
            46,
            10,
            0.4,
            0.7,
          ));
      }
    });
}
/**
 * One frame of the quake, elapsed frames after startQuake (drawn up to 130): three shock waves rolling out, the first with a flat
 * dome of palette colour; a dark burn pool and a glowing pool at the centre; the cracks opening outward at R / 22 a frame, each a
 * dark ribbon with a glowing core; two rings of rock slabs that rise when the cracks reach them and sink after about 58 frames;
 * slabs pushed up along both sides of the main crack; embers rising from the main crack; a light, a glow pool and a puff of dust
 * every 6 frames somewhere in the quake. The glow fades from frame 22 to 72 and the dark parts over the last 34 frames.
 */
function drawQuake(use, kit, elapsed, palette) {
  if (elapsed < 0 || elapsed > 130) return;
  const data = use.data,
    centre = data.c,
    quakeRadius = data.R,
    frame = kit.frame,
    seed = use.seed,
    ground = vec3(centre.x, 0.6, centre.z),
    // fade: the dark parts, gone over the last 34 frames. glow: the hot parts, full for 22 frames, then gone by frame 72.
    // crackReach: how far along the cracks from the centre they have opened (all of R after 22 frames).
    fade = elapsed > 96 ? 1 - (elapsed - 96) / 34 : 1,
    glow = elapsed < 22 ? 1 : Math.max(0, 1 - (elapsed - 22) / 50),
    crackReach = (elapsed * quakeRadius) / 22;
  // Three shock waves 5 frames apart, each rolling out to R in 26 frames: the first hot orange with a flat dome, the others in palette.
  for (let i = 0; i < 3; i++) {
    const waveProgress = (elapsed - i * 5) / 26;
    if (waveProgress <= 0 || waveProgress >= 1) continue;
    const waveRadius = 8 + (quakeRadius - 8) * Math.pow(waveProgress, 0.75);
    (kit.wave(ground, waveRadius, i ? palette[1] : GLOW_ORANGE, i ? palette[3] : GLOW_RED, (i ? 0.55 : 0.9) * (1 - waveProgress) ** 1.2, {
      erode: waveProgress * 0.5,
      scroll: 0.8,
      hot: 0.6,
    }),
      i ||
        kit.vfx.mesh(
          'ball',
          true,
          ground,
          [waveRadius, waveRadius * 0.16, waveRadius],
          null,
          palette[0],
          palette[3],
          0.24 * (1 - waveProgress) ** 1.4,
          {
            mode: 2,
            scroll: 1.2,
            tileU: 3,
            tileV: 1,
            hot: 0,
            erode: 0.42 + waveProgress * 0.4,
          },
        ));
  }
  (kit.pool(ground, data.r0 * 1.25, SCORCH[0], SCORCH[1], 0.8 * fade, {
    erode: 0.3,
  }),
    kit.pool(vec3(centre.x, 0.9, centre.z), data.r0 * 1.05, GLOW_ORANGE, GLOW_RED, 0.6 * glow, {
      add: true,
      erode: 0.42,
      hot: 0.4,
      scroll: 0.5,
    }));
  // Each crack is drawn segment by segment up to crackReach, the last one partly; covered is how far along the cracks the segment
  // starts. Every crack has ws (startQuake), so crack.w is never read.
  for (let i = 0; i < data.cracks.length; i++) {
    const crack = data.cracks[i];
    let covered = crack.start || 0;
    for (let j = 0; j + 1 < crack.pts.length; j++) {
      const from = crack.pts[j],
        to = crack.pts[j + 1],
        segmentLength = from.distanceTo(to),
        share = clamp01((crackReach - covered) / segmentLength),
        width = crack.ws ? crack.ws[j] : crack.w;
      if (share <= 0) break;
      covered += segmentLength;
      const end = share < 1 ? from.clone().lerp(to, share) : to;
      (flatTube(kit, from, end, width * 0.9, false, CRACK_DARK[0], CRACK_DARK[1], 0.9 * fade, {
        seed: i + j * 0.3,
        erode: 0.3,
        th: 0.12,
        hot: 0,
      }),
        flatTube(kit, from, end, width * 0.3, true, GLOW_ORANGE, GLOW_RED, glow * 0.45, {
          seed: i * 0.7 + j,
          scroll: 1.2,
          hot: 0.25,
          erode: 0.3,
          th: 0.12,
        }));
    }
  }
  // Rock slabs leaning outward: 4 at r0, 7 (a bit shorter) at 0.55 R. A ring rises in 5 frames once the cracks reach it and sinks
  // from 58 frames later over 24.
  for (let ring = 0; ring < 2; ring++) {
    const ringRadius = data.r0 + ring * (quakeRadius * 0.55 - data.r0),
      count = 4 + ring * 3,
      ringAge = elapsed - (ringRadius / quakeRadius) * 22;
    if (ringAge < 0) continue;
    const rise = easeOut(ringAge / 5) * (ringAge > 58 ? 1 - ease((ringAge - 58) / 24) : 1);
    if (!(rise <= 0.01))
      for (let i = 0; i < count; i++) {
        const angleRoll = kit.rnd(seed, ring * 100 + i * 3),
          sizeRoll = kit.rnd(seed, ring * 100 + i * 3 + 1),
          heightRoll = kit.rnd(seed, ring * 100 + i * 3 + 2),
          angle = ((i + angleRoll * 0.6) * 6.283) / count + ring * 0.9,
          distance = ringRadius * (0.9 + 0.2 * sizeRoll);
        drawRockSlab(
          kit,
          vec3(centre.x + Math.cos(angle) * distance, -1, centre.z + Math.sin(angle) * distance),
          vec3(Math.cos(angle) * 0.62, 1, Math.sin(angle) * 0.62).normalize(),
          Math.PI / 2 - angle + heightRoll,
          8 + 6 * sizeRoll,
          (13 + 17 * heightRoll) * (1 - 0.15 * ring) * rise,
          seed + ring * 31 + i,
          1,
          0.4 + 0.25 * angleRoll,
        );
      }
  }
  // About six smaller slabs beside the main crack, 5–8 out and leaning away from it, one more every 3 frames from the user outward;
  // each rises in 4 frames and sinks from 56 frames later over 24. The side follows whether i is odd, so with an even stride they
  // all come up on the same side.
  const mainCrack = data.cracks[0].pts,
    side = perp(vec3(data.to.x - centre.x, 0, data.to.z - centre.z).normalize()),
    stride = Math.max(1, Math.round((mainCrack.length - 1) / 6));
  for (let i = 1; i < mainCrack.length - 1; i += stride) {
    const slabAge = elapsed - (i / stride) * 3;
    if (slabAge < 0) continue;
    const rise = easeOut(slabAge / 4) * (slabAge > 56 ? 1 - ease((slabAge - 56) / 24) : 1),
      sideSign = i % 2 ? 1 : -1,
      slabRoll = kit.rnd(seed, i + 800);
    drawRockSlab(
      kit,
      mainCrack[i]
        .clone()
        .addScaledVector(side, sideSign * (5 + 3 * slabRoll))
        .setY(-1),
      side
        .clone()
        .multiplyScalar(sideSign * 0.55)
        .setY(1)
        .normalize(),
      slabRoll * 3,
      4.5 + 3 * slabRoll,
      (8 + 9 * slabRoll) * rise,
      seed + i * 7,
      1,
      0.55,
    );
  }
  // Ten embers at fixed random points of the main crack (once the crack has opened that far from the centre), each rising 24 and
  // starting over, swaying a little.
  if (glow > 0.05)
    for (let i = 0; i < 10; i++) {
      const along = kit.rnd(seed, i + 850),
        index = Math.min(mainCrack.length - 2, Math.floor(along * (mainCrack.length - 1))),
        emberPos = mainCrack[index].clone().lerp(mainCrack[index + 1], kit.rnd(seed, i + 870));
      if (emberPos.distanceTo(centre) > crackReach) continue;
      const height = (frame * 0.7 + i * 7) % 24;
      ((emberPos.y = 1 + height),
        (emberPos.x += Math.sin(frame * 0.2 + i) * 2),
        kit.part('dot', emberPos, 1.3, GLOW_ORANGE, GLOW_RED, glow * (1 - height / 24), {
          add: true,
        }));
    }
  // A light fading over 26 frames, a glow pool, and every 6 frames from 12 to 66 a dust puff at 0.3–0.9 R in a random direction.
  if (
    (kit.light(vec3(centre.x, 14, centre.z), GLOW_ORANGE, 0.9 * Math.max(0, 1 - elapsed / 26), 130),
    kit.glowPool?.(ground, data.r0 * 2.6, GLOW_RED, 0.28 * glow),
    elapsed > 6 && elapsed < 70 && elapsed % 6 === 0)
  ) {
    const angle = kit.rnd(seed, elapsed) * 6.283,
      distance = quakeRadius * (0.3 + 0.6 * kit.rnd(seed, elapsed + 1));
    kit.billow(
      vec3(centre.x + Math.cos(angle) * distance, 3, centre.z + Math.sin(angle) * distance),
      2,
      9,
      DUST[0],
      DUST[1],
      50,
      10,
      0.5,
      0.7,
    );
  }
}
/**
 * Builds Earthquake (also Magnitude in famG.js). opts.type: the type whose palette colours the waves, the dome and the hit effect
 * (default and only use: 'ground'). The move's 2D particles and lights are hidden.
 * While the move is live and the quake has not started, the ground around the user's feet smoulders: a dark pool and a glowing
 * one grow, a ring keeps spreading out, gravel hops about, dust circles and the camera trembles every 8 frames. The quake starts
 * (startQuake) when the user comes back down after jumping (higher than 5, then lower than 1), or else at the first hit or miss;
 * from then on drawQuake draws it for 130 frames, even after the move ends. Each hit also raises six rock slabs around the target's
 * feet for 52 frames, with burn and glow pools, a cone of glow, dust, gravel, a hit effect, a ring and a camera kick, bigger for
 * heavier hits.
 */
const earthquake = (opts = {}) => ({
    hideLights: () => true,
    hideParticles: () => true,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        palette = paletteOf(opts.type || 'ground'),
        frame = kit.frame,
        altitude = user.z || 0;
      // data.air: the user has been higher than 5 (it jumped); landing again starts the quake.
      if (
        (use.live && data.t0 == null && (altitude > 5 ? (data.air = true) : data.air && altitude < 1 && startQuake(use, kit)),
        data.t0 != null)
      ) {
        drawQuake(use, kit, frame - data.t0, palette);
        return;
      }
      if (!use.live) return;
      // The windup on the ground under the user, at full strength after 18 frames; the ring spreads out again every ~14 frames.
      const feet = kit.feet(user),
        grow = Math.min(1, use.age / 18),
        radius = (user.radius || 12) * 1.5 + 8,
        phase = (use.age * 0.07) % 1,
        ground = vec3(feet.x, 0.6, feet.z);
      (kit.pool(ground, radius * (0.8 + 0.4 * grow), SCORCH[0], SCORCH[1], 0.6 * grow, {
        erode: 0.45,
      }),
        kit.pool(vec3(feet.x, 0.9, feet.z), radius * (0.6 + 0.5 * grow), GLOW_ORANGE, GLOW_RED, 0.5 * grow, {
          add: true,
          erode: 0.62 - 0.2 * grow,
          hot: 0.3,
          scroll: 0.6,
        }),
        kit.wave(ground, radius * (0.5 + 0.9 * phase), palette[2], palette[0], 0.6 * (1 - phase) * grow, {
          erode: 0.2,
        }));
      for (let i = 0; i < 9; i++) {
        const angle = i * 0.7 + kit.rnd(use.seed, i),
          distance = radius * (0.6 + 0.6 * kit.rnd(use.seed, i + 20)),
          bounce = Math.abs(Math.sin(use.age * 0.5 + i * 1.9)) * 7 * grow;
        kit.part(
          'chunk',
          vec3(feet.x + Math.cos(angle) * distance, 1.6 + bounce, feet.z + Math.sin(angle) * distance),
          1.6 + 1.8 * kit.rnd(use.seed, i + 40),
          GRAVEL[0],
          GRAVEL[1],
          1,
          {
            add: false,
            rot: angle + use.age * 0.15,
          },
        );
      }
      (frame % 8 === 0 && shake(kit, 0.05 + 0.1 * grow, feet), kit.glowPool?.(ground, radius * (1.4 + 0.8 * grow), GLOW_RED, 0.22 * grow));
      for (let i = 0; i < 5; i++) {
        const angle = i * 1.3 + frame * 0.03,
          distance = radius * (0.7 + 0.3 * Math.sin(frame * 0.4 + i * 2));
        kit.puff(
          vec3(feet.x + Math.cos(angle) * distance, 3 + 2 * Math.sin(frame * 0.5 + i), feet.z + Math.sin(angle) * distance),
          5 + 2 * grow,
          DUST[0],
          DUST[1],
          0.4 * grow,
          0.35 + 0.15 * Math.sin(frame * 0.3 + i),
          i,
        );
      }
    },
    miss(use, kit) {
      startQuake(use, kit);
    },
    hit(use, kit, hit) {
      const target = hit.t,
        palette = paletteOf(opts.type || 'ground');
      startQuake(use, kit);
      const feet = kit.feet(target).setY(0),
        radius = target.radius || 12,
        height = kit.H(target),
        scale = sizeOf(kit, target),
        seed = use.seed + hit.n * 53,
        body = kit.body(target);
      // Six slabs around the target's feet, up in 4 frames and sinking over the last 32% of 52 frames, over a burn pool and a
      // glowing pool (gone after about 22 frames); a cone of glow shoots up from the feet for 14 frames.
      (kit.spawn(52, (progress, age) => {
        const rise = easeOut(age / 4) * (progress > 0.68 ? 1 - ease((progress - 0.68) / 0.32) : 1);
        for (let i = 0; i < 6; i++) {
          const heightRoll = kit.rnd(seed, i),
            spreadRoll = kit.rnd(seed, i + 10),
            angle = i * 1.047 + heightRoll,
            distance = radius * (0.9 + 0.45 * spreadRoll);
          drawRockSlab(
            kit,
            vec3(feet.x + Math.cos(angle) * distance, -1, feet.z + Math.sin(angle) * distance),
            vec3(Math.cos(angle) * 0.42, 1, Math.sin(angle) * 0.42).normalize(),
            Math.PI / 2 - angle + spreadRoll,
            5 + 4 * spreadRoll,
            height * (0.45 + 0.5 * heightRoll) * rise,
            seed + i,
            1,
            0.55,
          );
        }
        (kit.pool(vec3(feet.x, 0.6, feet.z), radius * 2.3, SCORCH[0], SCORCH[1], 0.75 * (1 - progress * progress), {
          erode: 0.3,
        }),
          kit.pool(vec3(feet.x, 0.9, feet.z), radius * 2, GLOW_ORANGE, GLOW_RED, 0.7 * Math.max(0, 1 - progress * 2.4), {
            add: true,
            erode: 0.4,
            hot: 0.4,
          }));
      }),
        kit.spawn(14, (progress) =>
          kit.cone(
            feet,
            null,
            radius * 1.1 * (1 + 0.6 * progress),
            height * 1.9 * easeOut(progress * 2.2),
            GLOW_ORANGE,
            GLOW_RED,
            0.5 * (1 - progress) ** 1.3,
            {
              scroll: 3.5,
              erode: 0.3 + 0.6 * progress,
              hot: 0.15,
            },
          ),
        ));
      const weight = hitWeight(kit, hit);
      (kit.billow(vec3(feet.x, 3, feet.z), 10, 10 * scale, DUST[0], DUST[1], 60, radius * 1.4, 0.8, 0.85, {
        curl: 0.8,
      }),
        throwGravel(kit, vec3(feet.x, 3, feet.z), 18, 4.4 + 1.4 * weight, 46, {
          size: 3.8 * scale,
          cone: 0.7,
        }),
        kit.strikeHit(body, palette, 0.9 * scale, vec3(0, 1, 0), {
          smoke: false,
          h: hit,
          mark: false,
        }),
        shake(kit, 0.25 + 0.5 * weight, body),
        kit.spawn(16, (progress) =>
          drawRing(
            kit,
            vec3(feet.x, 1, feet.z),
            Y_AXIS,
            8 + 50 * scale * easeOut(progress),
            2.4 * (1 - progress) + 0.6,
            GLOW_ORANGE,
            GLOW_RED,
            SCORCH[1],
            0.8 * (1 - progress) ** 1.3,
          ),
        ));
    },
  }),
  // Blizzard's colours: [light, dark] pairs for frost on the ground, snowflakes, white snow and ice spikes; SNOW_PUFFS is three
  // layers of [light, dark, alpha] for the puffs of the stream; ICE_HIT_COLORS (hit effects) and BLIZZARD_COLORS (everything else)
  // are [main, light, hot, dark] like the kit's TYPE palettes.
  FROST = [
    [196, 222, 248],
    [92, 140, 206],
  ],
  SNOW_PUFFS = [
    [[122, 158, 204], [40, 70, 124], 0.46],
    [[170, 204, 240], [64, 104, 168], 0.38],
    [[226, 238, 252], [96, 142, 200], 0.26],
  ],
  ICE_HIT_COLORS = [
    [80, 168, 246],
    [160, 220, 255],
    [226, 246, 255],
    [30, 90, 196],
  ],
  BLIZZARD_COLORS = [
    [120, 214, 255],
    [200, 242, 255],
    [255, 255, 255],
    [70, 150, 230],
  ],
  SNOWFLAKE = [
    [228, 240, 252],
    [96, 142, 200],
  ],
  SNOW_WHITE = [
    [246, 252, 255],
    [168, 214, 250],
  ],
  ICE = [
    [206, 238, 255],
    [56, 132, 226],
  ],
  /**
   * Blizzard: a widening stream of snow from the user's mouth to the target. The move's 2D particles and lights are hidden; track
   * lets segment() read the 2D visuals.
   * Charge: until the stream starts, a cold shell glows around the user, snow pools at its feet, snowflakes and streaks spiral up
   * around it and the mouth glows. The stream starts at the first hit, once segment() sees a beam, or after 34 frames. Its front
   * then races out 10 a frame to just past the target: two faint cones, puffs of snow in three shades, streaks, ice shards and
   * snowflakes all flowing from the mouth, which flares. Once the front is halfway, snow falls over a wide patch around the target,
   * big pale clouds drift through and the camera trembles every 12 frames; once it reaches the target, snow swirls around it. A
   * long patch of frost spreads on the ground under the stream, and frost, a splat and a glow lie at the target's feet.
   * Hits grow seven ice spikes around the target's feet, taller with each hit (full size at four). Each hit throws a few ice
   * shards; every third (from the first) also gives a hit effect, a camera kick and a flare, and every fourth a ring on the ground.
   * End: the stream fades in 24 frames and the frost in 84. Ice that grew far enough holds for 34 frames, then shatters with
   * shards, a hit effect, snow, two rings and a camera kick; smaller ice melts away in about 34 frames.
   */
  BLIZZARD = {
    track: true,
    hideParticles: () => true,
    hideLights: () => true,
    frame(use, kit) {
      const frame = kit.frame,
        data = use.data,
        user = use.f,
        target = use.t,
        palette = BLIZZARD_COLORS,
        seed = use.seed,
        endFade = use.live ? 0 : clamp01((frame - use.ended) / 24),
        afterEnd = use.live ? 0 : (frame - use.ended) / 84;
      // Nothing is drawn from 84 frames after the end (afterEnd is never below 0).
      if (afterEnd >= 1 || afterEnd < 0) return;
      // While the move is live: where the stream starts (3 in front of the mouth) and the target's feet, radius, height and
      // altitude; after the end these stay where they were.
      use.live &&
        ((data.from = kit.mouth(user).addScaledVector(kit.fwd(user), 3)),
        (data.c = kit.feet(target)),
        (data.Rt = target.radius || 12),
        (data.Ht = kit.H(target)),
        (data.base = Math.max(0, target.z || 0)));
      const mouth = data.from,
        targetFeet = data.c;
      if (!mouth || !targetFeet) return;
      const targetRadius = data.Rt,
        targetHeight = data.Ht;
      // data.go: the frame the stream started. Before that, the charge (nothing once the move has ended); its spiral of 14
      // snowflakes and streaks narrows as it rises to 1.3 times the user's height.
      if ((use.live && data.go == null && (use.hits.length || use.age > 34 || segment(use, kit)) && (data.go = frame), data.go == null)) {
        if (!use.live) return;
        const grow = Math.min(1, use.age / 14),
          body = kit.body(user),
          radius = user.radius || 12,
          height = kit.H(user),
          spiralHeight = height * 1.3;
        (kit.shell(body, Math.max(radius, height * 0.5) * 1.5 * (1 + 0.05 * Math.sin(frame * 0.7)), palette[1], palette[0], 0.45 * grow, {
          scroll: 1.6,
          erode: 0.35,
        }),
          kit.pool(kit.feet(user).setY(0.6), radius * (1.2 + 1.4 * grow), SNOW_WHITE[0], SNOW_WHITE[1], 0.55 * grow, {
            erode: 0.6 - 0.25 * grow,
          }));
        for (let i = 0; i < 14; i++) {
          const angle = frame * 0.3 + i * 0.45,
            rise = (frame * 1.3 + i * 11) % spiralHeight,
            spiralRadius = radius * (2.1 - (0.7 * rise) / spiralHeight),
            particlePos = vec3(body.x + Math.cos(angle) * spiralRadius, 2 + rise, body.z + Math.sin(angle) * spiralRadius);
          i % 3 === 0
            ? kit.streak(particlePos, vec3(-Math.sin(angle), 0.15, Math.cos(angle)), 16, 1.7, WHITE, palette[0], 0.8 * grow)
            : kit.part('snow', particlePos, 2 + 1.6 * kit.rnd(seed, i), SNOWFLAKE[0], SNOWFLAKE[1], 0.95 * grow, {
                rot: frame * 0.1 + i,
              });
        }
        kit.bloom(mouth, 9, palette[0], 0.25 * grow);
        return;
      }
      const aimPoint = vec3(targetFeet.x, data.base + targetHeight * 0.5, targetFeet.z),
        dir = aimPoint.clone().sub(mouth),
        distance = dir.length() || 1;
      dir.multiplyScalar(1 / distance);
      const flatDir = vec3(dir.x, 0, dir.z);
      (flatDir.lengthSq() < 0.01 && flatDir.set(1, 0, 0), flatDir.normalize());
      // The stream runs fullLength (34 past the far side of the target); reach is how far its front has got. streamAlpha fades it in
      // over 5 frames and out after the end.
      const side = perp(flatDir),
        fullLength = distance + targetRadius + 34,
        reach = Math.min(fullLength, 18 + (frame - data.go) * 10),
        streamAlpha = (1 - endFade) * Math.min(1, (frame - data.go + 1) / 5),
        // The stream's radius at share (0–1) of fullLength: 6 at the mouth, widening to 34 + 2.3 target radii.
        streamRadiusAt = (share) => 6 + (targetRadius * 2.3 + 34) * share,
        // The point along the stream at distance along, angle around it and radius out (squashed to 0.8 up and down, kept 1.5
        // above the ground), into out.
        streamPointAt = (along, angle, radius, out = vec3()) => (
          out
            .copy(mouth)
            .addScaledVector(dir, along)
            .addScaledVector(side, Math.cos(angle) * radius),
          (out.y += Math.sin(angle) * radius * 0.8),
          out.y < 1.5 && (out.y = 1.5),
          out
        );
      if (streamAlpha > 0.02) {
        // Two faint cones with their wide base at the front and their tip at the mouth.
        const front = mouth.clone().addScaledVector(dir, reach),
          back = dir.clone().negate(),
          frontRadius = streamRadiusAt(reach / fullLength);
        (kit.cone(front, back, frontRadius * 1.2, reach, palette[0], palette[3], 0.13 * streamAlpha, {
          tail: 0.04,
          scroll: -3,
          tileU: Math.max(1.5, reach / 50),
          erode: 0.5,
          hot: 0,
          seed: 0.2,
        }),
          kit.cone(front, back, frontRadius * 0.7, reach, palette[1], palette[0], 0.12 * streamAlpha, {
            tail: 0.04,
            scroll: -4.6,
            tileU: Math.max(1.5, reach / 44),
            erode: 0.62,
            hot: 0,
            seed: 0.7,
          }));
        // Puffs, streaks and flakes each loop along the whole stream at their own speed (share), hidden beyond the front, fading in
        // near the mouth and out near the end, and spread further out (and the puffs bigger) the further along they are.
        for (let i = 0; i < 46; i++) {
          const speedRoll = kit.rnd(seed, i * 3),
            spreadRoll = kit.rnd(seed, i * 3 + 1),
            sizeRoll = kit.rnd(seed, i * 3 + 2),
            share = (i / 46 + frame * 0.022 * (0.7 + 0.6 * speedRoll)) % 1,
            along = share * fullLength;
          if (along > reach) continue;
          const puffAlpha = streamAlpha * Math.min(1, 7 * share) * Math.min(1, 4 * (1 - share)),
            layer = i % 3;
          kit.puff(
            streamPointAt(along, i * 2.4 + frame * 0.1 + share * 4, streamRadiusAt(share) * (0.25 + 0.75 * spreadRoll)),
            (6 + 20 * share) * (0.7 + 0.6 * sizeRoll),
            SNOW_PUFFS[layer][0],
            SNOW_PUFFS[layer][1],
            SNOW_PUFFS[layer][2] * puffAlpha,
            0.3 + 0.3 * share,
            i + frame * 0.03,
          );
        }
        for (let i = 0; i < 28; i++) {
          const speedRoll = kit.rnd(seed, i * 3 + 200),
            spreadRoll = kit.rnd(seed, i * 3 + 201),
            share = (i / 28 + frame * 0.05 * (0.7 + 0.6 * speedRoll)) % 1,
            along = share * fullLength;
          if (along > reach) continue;
          const streakAlpha = streamAlpha * Math.min(1, 6 * share) * Math.min(1, 5 * (1 - share));
          kit.streak(
            streamPointAt(along, i * 1.9 + share * 2.5, streamRadiusAt(share) * (0.2 + 0.9 * spreadRoll)),
            dir,
            30 + 42 * speedRoll,
            1.4 + 1.1 * spreadRoll,
            i % 2 ? palette[0] : palette[1],
            palette[3],
            0.75 * streakAlpha,
          );
        }
        for (let i = 0; i < 34; i++) {
          const speedRoll = kit.rnd(seed, i * 3 + 400),
            spreadRoll = kit.rnd(seed, i * 3 + 401),
            share = (i / 34 + frame * 0.03 * (0.7 + 0.6 * speedRoll)) % 1,
            along = share * fullLength;
          if (along > reach) continue;
          const flakeAlpha = streamAlpha * Math.min(1, 7 * share) * Math.min(1, 5 * (1 - share)),
            flakePos = streamPointAt(along, i * 2.1 + frame * 0.16 + share * 5, streamRadiusAt(share) * (0.4 + 0.7 * spreadRoll));
          i % 3 === 0
            ? kit.part('shard', flakePos, 3, palette[1], palette[3], flakeAlpha, {
                add: true,
                w: 4 + 2.4 * spreadRoll,
                h: 10 + 6 * speedRoll,
                rot: frame * 0.25 + i,
              })
            : kit.part('snow', flakePos, 3.8 + 4.2 * spreadRoll * (0.5 + share), WHITE, SNOW_WHITE[1], 0.75 * flakeAlpha, {
                rot: frame * 0.12 * (speedRoll > 0.5 ? 1 : -1) + i,
              });
        }
        (kit.flare(mouth, 6 + 2 * Math.sin(frame * 0.8), palette[2], palette[0], 0.5 * streamAlpha, frame * 0.07),
          kit.bloom(mouth, 10, palette[0], 0.15 * streamAlpha));
        // The storm at the target, growing once the front passes halfway: 40 flakes drifting along the stream's way over a
        // 240 × 220 patch around the target while they fall from about 92 to 2 (and start over at the top), and 8 big clouds.
        const storm = streamAlpha * clamp01((reach - distance * 0.5) / 40);
        if (storm > 0.02) {
          for (let i = 0; i < 40; i++) {
            const phaseRoll = kit.rnd(seed, i + 900),
              sideRoll = kit.rnd(seed, i + 950),
              heightRoll = kit.rnd(seed, i + 990),
              drift = (phaseRoll + frame * (0.012 + 0.01 * sideRoll)) % 1,
              flakePos = vec3(aimPoint.x, 0, aimPoint.z)
                .addScaledVector(flatDir, (drift - 0.5) * 240)
                .addScaledVector(side, (sideRoll - 0.5) * 220);
            ((flakePos.y = 2 + ((((heightRoll * 90 - frame * (0.5 + phaseRoll)) % 90) + 90) % 90) + Math.sin(frame * 0.05 + i) * 4),
              kit.part(
                i % 4 ? 'snow' : 'dot',
                flakePos,
                i % 4 ? 2.6 + 2.6 * heightRoll : 1.4,
                WHITE,
                SNOW_WHITE[1],
                storm * Math.min(1, 6 * drift) * Math.min(1, 6 * (1 - drift)) * 0.95,
                {
                  rot: frame * 0.08 + i,
                },
              ));
          }
          for (let i = 0; i < 8; i++) {
            const phaseRoll = kit.rnd(seed, i + 1100),
              drift = (phaseRoll + frame * 0.004) % 1,
              cloudPos = vec3(aimPoint.x, 6 + 6 * kit.rnd(seed, i + 1120), aimPoint.z)
                .addScaledVector(flatDir, (drift - 0.5) * 180)
                .addScaledVector(side, (kit.rnd(seed, i + 1140) - 0.5) * 150);
            kit.puff(
              cloudPos,
              26 + 16 * kit.rnd(seed, i + 1160),
              [188, 212, 240],
              [104, 140, 196],
              0.22 * storm * Math.sin(drift * Math.PI),
              0.45,
              i + frame * 0.004,
            );
          }
          use.live && frame % 12 === 0 && shake(kit, 0.1, aimPoint);
        }
        // Once the front is within 14 of the target: puffs swirl around it at rising heights, flakes circle the other way and climb,
        // and a light glows above it.
        const engulf = streamAlpha * clamp01((reach - distance + 14) / 30);
        if (engulf > 0.02) {
          for (let i = 0; i < 8; i++) {
            const angle = frame * 0.11 + i * 0.785,
              swirlRadius = targetRadius * (1.2 + 0.3 * Math.sin(i * 1.7));
            kit.puff(
              vec3(
                aimPoint.x + Math.cos(angle) * swirlRadius,
                data.base + targetHeight * (0.2 + 0.11 * i),
                aimPoint.z + Math.sin(angle) * swirlRadius,
              ),
              targetRadius * (0.8 + 0.4 * kit.rnd(seed, i + 600)),
              i % 2 ? SNOW_PUFFS[0][0] : SNOW_PUFFS[1][0],
              i % 2 ? SNOW_PUFFS[0][1] : SNOW_PUFFS[1][1],
              0.24 * engulf,
              0.38 + 0.15 * Math.sin(frame * 0.2 + i),
              i + frame * 0.02,
            );
          }
          for (let i = 0; i < 8; i++) {
            const angle = -frame * 0.19 + i * 0.785,
              orbitRadius = targetRadius * 1.7,
              rise = (frame * 0.9 + i * 9) % (targetHeight * 1.3);
            kit.part(
              'snow',
              vec3(aimPoint.x + Math.cos(angle) * orbitRadius, data.base + 2 + rise, aimPoint.z + Math.sin(angle) * orbitRadius),
              3.6,
              WHITE,
              SNOW_WHITE[1],
              engulf,
              {
                rot: frame * 0.1 + i,
              },
            );
          }
          kit.light(vec3(aimPoint.x, aimPoint.y + 6, aimPoint.z), palette[0], 0.35 * engulf, 90);
        }
        // Kept so the frost below still knows how far the stream got once it has faded.
        data.reach = reach;
      }
      // Frost: an oval on the ground under the stream from the mouth to the front's ground position, widening over 40 frames, and
      // once the stream got within 14 of the target, frost, a splat and a glow at its feet. All fade out over the 84 frames after the
      // end.
      const frostFade = 1 - afterEnd * afterEnd,
        groundReach = (data.reach || 0) * Math.hypot(dir.x, dir.z),
        spread = clamp01((frame - data.go) / 40);
      (groundReach > 6 &&
        kit.vfx.mesh(
          'disc',
          false,
          vec3(mouth.x + flatDir.x * groundReach * 0.5, 0.5, mouth.z + flatDir.z * groundReach * 0.5),
          [groundReach * 0.5 + 6, 1, 7 + streamRadiusAt(1) * 0.4 * spread],
          new THREE.Quaternion().setFromUnitVectors(X_AXIS, flatDir),
          FROST[0],
          FROST[1],
          0.42 * frostFade,
          {
            mode: 0,
            scroll: 0.04,
            tileU: 2,
            tileV: 1.5,
            seed: 0.4,
            hot: 0.3,
            erode: 0.66 - 0.2 * spread,
          },
        ),
        (data.reach || 0) > distance - 14 &&
          (kit.pool(vec3(targetFeet.x, 0.7, targetFeet.z), targetRadius * (1.8 + 1.8 * spread), FROST[0], FROST[1], 0.55 * frostFade, {
            erode: 0.5 - 0.2 * spread,
          }),
          kit.decal?.(
            vec3(targetFeet.x, 0.75, targetFeet.z),
            targetRadius * (2.4 + 2.4 * spread),
            'splat',
            FROST[0],
            FROST[1],
            0.42 * frostFade,
            {
              rot: seed % 6,
              erode: 0.3 - 0.15 * spread,
            },
          ),
          kit.glowPool?.(vec3(targetFeet.x, 0.5, targetFeet.z), targetRadius * 4, palette[0], 0.16 * frostFade)));
      // The ice: data.iceV eases 18% a frame toward 0.52 after one hit, +0.16 per further hit (1 at four), and holds after the
      // end. It is gone from data.broke (set by end when it shatters); when it does not shatter it melts over ~34 frames.
      const iceGoal = use.live ? (use.hits.length ? clamp01(0.36 + use.hits.length * 0.16) : 0) : data.iceV || 0;
      data.iceV = (data.iceV || 0) + (iceGoal - (data.iceV || 0)) * 0.18;
      const ice =
        data.broke != null && frame >= data.broke ? 0 : data.iceV * (data.broke == null && !use.live ? Math.max(0, 1 - afterEnd * 2.5) : 1);
      // Seven ice spikes leaning out around the target's feet, each a solid cone in a faint glowing one, a sparkle at the tip for 5
      // frames in every 16. body is not used.
      if (ice > 0.03) {
        const feet = kit.feet(target),
          altitude = Math.max(0, target.z || 0),
          body = kit.body(target);
        for (let i = 0; i < 7; i++) {
          const sizeRoll = kit.rnd(seed, i + 700),
            spinRoll = kit.rnd(seed, i + 720),
            angle = i * 0.898 + sizeRoll * 0.5,
            spikeHeight = targetHeight * (0.5 + 0.6 * sizeRoll) * ice,
            spikeWidth = spikeHeight * 0.2 + 2,
            spikeDir = vec3(Math.cos(angle) * 0.36, 1, Math.sin(angle) * 0.36).normalize(),
            spikeQuat = yAxisTo(spikeDir, Math.PI / 2 - angle + spinRoll),
            spikeBase = vec3(
              feet.x + Math.cos(angle) * targetRadius * 1.02,
              altitude - 0.5,
              feet.z + Math.sin(angle) * targetRadius * 1.02,
            );
          (kit.vfx.mesh('cone', false, spikeBase, [spikeWidth, spikeHeight, spikeWidth * 0.7], spikeQuat, ICE[0], ICE[1], 0.9, {
            mode: 1,
            scroll: 0,
            tileU: 0.7,
            tileV: 1.2,
            seed: i * 0.31,
            hot: 0.35,
            erode: 0,
          }),
            kit.vfx.mesh(
              'cone',
              true,
              spikeBase,
              [spikeWidth * 1.25, spikeHeight * 1.06, spikeWidth * 0.9],
              spikeQuat,
              palette[0],
              palette[3],
              0.3,
              {
                mode: 2,
                scroll: 0.3,
                tileU: 1,
                tileV: 1,
                seed: i * 0.17,
                hot: 0,
                erode: 0.1,
              },
            ),
            (frame + i * 5) % 16 < 5 &&
              kit.flare(spikeBase.clone().addScaledVector(spikeDir, spikeHeight), 3.5, WHITE, palette[0], 0.8 * ice, i));
        }
      }
    },
    // Every hit: four small ice shards. Hits 0, 3, 6…: a small hit effect (speed lines on 0, 6, 12…), a camera kick and a flare
    // on a different side of the target each time. Hits 0, 4, 8…: a ring at the target's feet.
    hit(use, kit, hit) {
      const target = hit.t,
        palette = BLIZZARD_COLORS,
        body = kit.body(target),
        scale = sizeOf(kit, target),
        flareRotation = hit.n * 0.7;
      if (
        (throwShards(kit, body, 4, 3.2, 18, palette, {
          size: 2.4 * scale,
        }),
        hit.n % 3 === 0 &&
          (kit.impact?.(body, ICE_HIT_COLORS, {
            s: 0.65 * scale,
            h: hit,
            ring: false,
            smoke: false,
            mark: false,
            lines: hit.n % 6 === 0,
            embers: false,
          }),
          shake(kit, 0.06 + 0.2 * hitWeight(kit, hit), body)),
        hit.n % 3 === 0)
      ) {
        const angle = hit.n * 2.1,
          flarePos = vec3(
            body.x + Math.cos(angle) * (target.radius || 12) * 0.8,
            body.y + Math.sin(hit.n * 1.3) * kit.H(target) * 0.25,
            body.z + Math.sin(angle) * (target.radius || 12) * 0.8,
          );
        kit.spawn(6, (progress) =>
          kit.flare(
            flarePos,
            9 * scale * (0.6 + 0.6 * easeOut(progress)),
            palette[1],
            palette[3],
            0.7 * (1 - progress * progress),
            flareRotation,
          ),
        );
      }
      if (hit.n % 4 === 0) {
        const feet = kit.feet(target).setY(0.8);
        kit.spawn(16, (progress) =>
          kit.wave(feet, 6 + 30 * scale * easeOut(progress), palette[1], palette[0], 0.7 * (1 - progress) ** 1.3, {
            erode: progress * 0.5,
          }),
        );
      }
    },
    // Ice of at least 0.3 (one hit is enough once it has grown for a few frames) shatters 34 frames after the end.
    end(use, kit) {
      const data = use.data,
        target = use.t,
        palette = BLIZZARD_COLORS;
      (data.iceV || 0) < 0.3 ||
        ((data.broke = kit.frame + 34),
        after(kit, 34, () => {
          const body = kit.body(target),
            scale = sizeOf(kit, target),
            feet = kit.feet(target);
          (throwShards(kit, body, 22, 4.6, 36, palette, {
            size: 3.4 * scale,
          }),
            kit.shards?.(body, 10, 3.6, ICE_HIT_COLORS, 40, {
              size: 3 * scale,
            }),
            kit.strikeHit(body, ICE_HIT_COLORS, 1.2 * scale, null, {
              smoke: false,
              w: 0.65,
            }),
            kit.billow(body, 7, 8 * scale, SNOWFLAKE[0], SNOWFLAKE[1], 50, 10 * scale, 0.3, 0.6),
            kit.spawn(18, (progress) =>
              drawRing(
                kit,
                vec3(feet.x, 1, feet.z),
                Y_AXIS,
                8 + 54 * scale * easeOut(progress),
                2.4 * (1 - progress) + 0.6,
                palette[1],
                palette[0],
                ICE[1],
                0.85 * (1 - progress) ** 1.3,
              ),
            ),
            kit.spawn(14, (progress) =>
              drawRing(
                kit,
                body,
                dirToCamera(kit, body),
                8 + 40 * scale * easeOut(progress),
                2.2 * (1 - progress) + 0.5,
                palette[1],
                palette[0],
                ICE[1],
                0.8 * (1 - progress) ** 1.3,
              ),
            ),
            shake(kit, 0.5, body));
        }));
    },
  },
  // Swords Dance's colours: pink-red swords and orange aura, both [main, light, hot, dark]; the gold of the hilts and the pink of
  // the blades. X_TO_Y turns the tube mesh's long axis (x) onto y, so a tube can run along a sword's blade.
  SWORD_COLORS = [
    [255, 84, 112],
    [255, 178, 192],
    [255, 240, 242],
    [150, 16, 50],
  ],
  AURA_COLORS = [
    [255, 120, 40],
    [255, 190, 90],
    [255, 240, 200],
    [180, 40, 16],
  ],
  HILT_GOLD = [255, 214, 110],
  BLADE_PINK = [255, 118, 142],
  X_TO_Y = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
/**
 * One frame of a glowing sword whose hilt is at base and whose blade runs length along quat's y axis, wide along its x axis and thin
 * along z: a soft glow around it all, a flat pink blade (0.72 of length) ending in a flat pointed tip, a white-hot line down the
 * middle, a gold cross guard along x and a gold grip below base. No caller passes palette, so it is always SWORD_COLORS.
 */
function drawSword(kit, base, quat, length, width, alpha, palette = SWORD_COLORS) {
  if (alpha <= 0.02 || length < 1) return;
  const bladeDir = vec3(0, 1, 0).applyQuaternion(quat),
    guardDir = vec3(1, 0, 0).applyQuaternion(quat),
    tubeQuat = quat.clone().multiply(X_TO_Y),
    bladeLength = length * 0.72,
    tipBase = base.clone().addScaledVector(bladeDir, bladeLength);
  (kit.vfx.mesh(
    'tube',
    true,
    base.clone().addScaledVector(bladeDir, -length * 0.04),
    [length * 1.06, width * 2, width * 0.7],
    tubeQuat,
    palette[0],
    palette[3],
    alpha * 0.45,
    {
      mode: 1,
      head: 1,
      tail: -0.3,
      scroll: 2.5,
      tileU: 1.2,
      tileV: 1,
      seed: 0.3,
      hot: 0,
      erode: 0.28,
    },
  ),
    kit.vfx.mesh('tube', true, base, [bladeLength, width, width * 0.3], tubeQuat, BLADE_PINK, palette[0], alpha * 0.85, {
      mode: 1,
      head: 1.2,
      tail: -0.3,
      scroll: 1.5,
      tileU: 0.8,
      tileV: 1,
      seed: 0.1,
      hot: 0.2,
      erode: 0,
    }),
    kit.vfx.mesh('cone', true, tipBase, [width, length - bladeLength, width * 0.3], quat, BLADE_PINK, palette[0], alpha * 0.85, {
      mode: 1,
      head: 1.2,
      tail: -0.3,
      scroll: 1.5,
      tileU: 0.5,
      tileV: 1,
      seed: 0.1,
      hot: 0.2,
      erode: 0,
    }),
    kit.tube(
      base.clone().addScaledVector(bladeDir, length * 0.06),
      base.clone().addScaledVector(bladeDir, length * 0.94),
      width * 0.2,
      WHITE,
      palette[1],
      alpha * 0.8,
      {
        hot: 1,
        scroll: 3,
      },
    ),
    kit.tube(
      base.clone().addScaledVector(guardDir, -width * 1.7),
      base.clone().addScaledVector(guardDir, width * 1.7),
      width * 0.32,
      HILT_GOLD,
      palette[0],
      alpha,
      {
        hot: 0.6,
        scroll: 1,
      },
    ),
    kit.tube(base, base.clone().addScaledVector(bladeDir, -length * 0.2), width * 0.26, HILT_GOLD, palette[0], alpha, {
      hot: 0.4,
      scroll: 1,
    }));
}
/**
 * Swords Dance's finale, once per use (data.fin; later calls do nothing). Two big swords (1.5 times as long) cross in an X above
 * the user's head for 34 frames, in an upright plane square to the line to the target and turned toward the camera (arch.js
 * show): they swing up from nearly level and slide in from the sides in 6 frames, and fade over the last 40%. For the first 7
 * frames the four circling swords fly in to the user and up, fading. 5 frames in, the burst above the head: a camera kick, a burst
 * sprite, two rings 3 frames apart (one facing the camera, one flat), glints scattering, flares and a light, a swelling shell,
 * sparks and a ring sprite; and on the ground: a ring, a wave, a pillar of orange light rising, sparkles drifting up around the
 * user and streaks shooting up around its feet.
 */
function playFinale(use, kit) {
  const data = use.data,
    user = use.f;
  if (data.fin != null) return;
  data.fin = kit.frame;
  const height = kit.H(user),
    radius = user.radius || 12,
    orbitRadius = radius * 1.5 + 12,
    swordLength = height * 0.95 + 18,
    bigLength = swordLength * 1.5,
    bigWidth = Math.max(1.9, bigLength * 0.036),
    facing = show(aim(kit, use)),
    spin = data.spin || 0,
    // The user's points, read again each time since it can move: c its body, base its altitude, top a point above its head (at
    // least 0.7 of its height above base, plus 8) and g the ground under it.
    findAnchors = () => {
      const body = kit.body(user),
        base = Math.max(0, user.z || 0),
        crown = kit.crown(user);
      return {
        c: body,
        base: base,
        top: vec3(crown.x, Math.max(crown.y, base + height * 0.7) + 8, crown.z),
        g: vec3(body.x, base + 0.7, body.z),
      };
    };
  (kit.spawn(34, (progress, age) => {
    const { c: centre, base: base, top: top } = findAnchors(),
      swing = easeOut(age / 6),
      fade = progress > 0.6 ? 1 - (progress - 0.6) / 0.4 : 1;
    // Each big sword is turned from upright by ±1.5 radians at first, ±0.58 once swung; it is centred on top.
    for (const sign of [-1, 1]) {
      const quat = roll(facing, sign * (1.5 - 0.92 * swing)),
        bladeDir = vec3(0, 1, 0).applyQuaternion(quat),
        swordPos = top.clone().add(vec3(sign * 16 * (1 - swing), 0, 0).applyQuaternion(facing));
      drawSword(kit, swordPos.addScaledVector(bladeDir, -bigLength * 0.5), quat, bigLength, bigWidth, fade);
    }
    // The circling swords carry on from their last angle (data.spin) but start 2 further out than SWORDS_DANCE's ringRadius,
    // without the bob and a little thinner.
    if (age < 7)
      for (let i = 0; i < 4; i++) {
        const angle = spin + age * 0.55 + i * 1.571,
          distance = orbitRadius * (1 - easeOut(age / 7)),
          dir = vec3(-Math.cos(angle) * 0.3, 1, -Math.sin(angle) * 0.3).normalize();
        drawSword(
          kit,
          vec3(centre.x + Math.cos(angle) * distance, base + height * 0.25 + age * height * 0.09, centre.z + Math.sin(angle) * distance),
          yAxisTo(dir, Math.PI / 2 - angle),
          swordLength,
          Math.max(1.5, swordLength * 0.036),
          1 - age / 7,
        );
      }
  }),
    after(kit, 5, () => {
      const { top: top, g: ground } = findAnchors();
      (shake(kit, 0.45, top),
        kit.spawn(5, (progress) =>
          kit.part('burst', top, 26 * (0.75 + 0.45 * progress), SWORD_COLORS[0], SWORD_COLORS[3], 0.9 * (1 - progress * 0.4), {
            rot: 0.3,
          }),
        ));
      for (let i = 0; i < 2; i++)
        after(kit, i * 3, () =>
          kit.spawn(16, (progress) =>
            drawRing(
              kit,
              top,
              i ? Y_AXIS : dirToCamera(kit, top),
              10 + (46 + 14 * i) * easeOut(progress),
              2.6 * (1 - progress) + 0.6,
              SWORD_COLORS[1],
              SWORD_COLORS[0],
              SWORD_COLORS[3],
              0.85 * (1 - progress) ** 1.3,
              {
                erode: 0.15 + progress * 0.6,
              },
            ),
          ),
        );
      (kit.spawn(22, (progress) =>
        drawRing(
          kit,
          ground,
          Y_AXIS,
          10 + 60 * easeOut(progress),
          2.6 * (1 - progress) + 0.6,
          AURA_COLORS[1],
          AURA_COLORS[0],
          AURA_COLORS[3],
          0.8 * (1 - progress) ** 1.3,
        ),
      ),
        kit.spawn(40, (progress, age, seed) => {
          for (let i = 0; i < 8; i++) {
            const angle = i * 0.785 + kit.rnd(seed, i),
              distance = 10 + 40 * easeOut(progress) * (0.5 + 0.5 * kit.rnd(seed, i + 9)),
              twinkle = 0.6 + 0.4 * Math.sin(age * 0.7 + i * 2);
            kit.part(
              'glint',
              vec3(
                top.x + Math.cos(angle) * distance,
                top.y + Math.sin(angle * 1.3) * distance * 0.5 - age * 0.25,
                top.z + Math.sin(angle) * distance,
              ),
              (5 + 3 * kit.rnd(seed, i + 4)) * twinkle * (1 - progress * 0.5),
              AURA_COLORS[2],
              SWORD_COLORS[0],
              (1 - progress) * twinkle,
              {
                add: true,
                rot: age * 0.05,
              },
            );
          }
        }),
        kit.spawn(8, (progress) => {
          (kit.flare(top, 30 * (0.5 + 0.8 * easeOut(progress)), WHITE, SWORD_COLORS[1], 0.8 * (1 - progress * progress), 0.3),
            kit.flare(top, 18 * (0.6 + 0.7 * easeOut(progress)), SWORD_COLORS[1], SWORD_COLORS[0], 0.7 * (1 - progress), 1.08),
            kit.bloom(top, 20, SWORD_COLORS[0], 0.2 * (1 - progress)),
            kit.light(top, SWORD_COLORS[1], 1 - progress, 110));
        }),
        kit.spawn(14, (progress) =>
          kit.shell(top, 5 + 26 * easeOut(progress), SWORD_COLORS[0], SWORD_COLORS[3], 0.5 * (1 - progress) ** 1.5, {
            erode: 0.3 + 0.55 * progress,
            scroll: 1.5,
            hot: 0,
          }),
        ),
        kit.sparks(top, 14, 3.6, AURA_COLORS[2], SWORD_COLORS[0], 18, {
          up: 0.3,
          len: 7,
          w: 1.7,
        }),
        kit.spawn(20, (progress) =>
          kit.wave(ground, 8 + 44 * easeOut(progress), AURA_COLORS[2], AURA_COLORS[0], 0.85 * (1 - progress) ** 1.3, {
            erode: progress * 0.5,
          }),
        ),
        kit.spawn(20, (progress) => {
          const pillarHeight = height * 2.6 * easeOut(progress * 1.6),
            pillarRadius = radius * 1.5 * (1 - 0.4 * progress);
          (kit.tube(
            ground,
            vec3(ground.x, ground.y + pillarHeight, ground.z),
            pillarRadius,
            AURA_COLORS[1],
            AURA_COLORS[0],
            0.42 * (1 - progress) ** 1.2,
            {
              scroll: 4,
              head: 1,
              tail: -0.3,
              erode: 0.35 + 0.5 * progress,
              hot: 0.1,
            },
          ),
            kit.tube(
              ground,
              vec3(ground.x, ground.y + pillarHeight * 0.8, ground.z),
              pillarRadius * 0.45,
              AURA_COLORS[2],
              AURA_COLORS[1],
              0.5 * (1 - progress) ** 1.5,
              {
                scroll: 6,
                head: 1,
                tail: -0.3,
                erode: 0.2 + 0.6 * progress,
                hot: 0.4,
              },
            ));
        }),
        kit.spawn(14, (progress) =>
          kit.part('ring', top, 8 + 34 * easeOut(progress), WHITE, SWORD_COLORS[0], 0.9 * (1 - progress) ** 1.4, {
            add: true,
          }),
        ),
        // Twinkling sparkles around the user, drifting up. Their height is measured from the ground, not from the user's altitude.
        kit.spawn(44, (progress, age, seed) => {
          const body = kit.body(user);
          for (let i = 0; i < 12; i++) {
            const angle = i * 0.52 + kit.rnd(seed, i) + age * 0.03,
              distance = radius * (1.2 + 1.2 * kit.rnd(seed, i + 20)),
              dotHeight = height * (0.2 + 1.3 * kit.rnd(seed, i + 40)) + age * 0.25,
              twinkle = 0.5 + 0.5 * Math.sin(age * 0.6 + i * 2);
            kit.part(
              'dot',
              vec3(body.x + Math.cos(angle) * distance, dotHeight, body.z + Math.sin(angle) * distance),
              1.2 + 0.8 * twinkle,
              AURA_COLORS[2],
              AURA_COLORS[0],
              (1 - progress) * twinkle,
              {
                add: true,
              },
            );
          }
        }),
        kit.spawn(22, (progress, age, seed) => {
          for (let i = 0; i < 10; i++) {
            const angle = i * 0.63 + kit.rnd(seed, i),
              rise = height * 2.2 * easeOut(progress) * (0.3 + 0.7 * kit.rnd(seed, i + 20));
            kit.streak(
              vec3(ground.x + Math.cos(angle) * radius * 1.5, ground.y + rise, ground.z + Math.sin(angle) * radius * 1.5),
              Y_AXIS,
              12 + 8 * kit.rnd(seed, i + 40),
              1.6,
              AURA_COLORS[2],
              AURA_COLORS[0],
              0.9 * (1 - progress),
            );
          }
        }));
    }));
}
/**
 * Swords Dance. The move's 2D lights and glow particles are hidden. While the move is live, an orange aura burns around the user
 * (full in 8 frames, taller over 30): a faint cone of light, flame licks and rising streaks around it, a pink rim, a pink and an
 * orange ring on the ground turning opposite ways, a slowly turning six-pointed star of pink lines just inside the pink ring and a
 * glow pool. Until the finale, four swords circle the user faster and faster, bobbing, over a pink wave and pool; opposite pairs
 * lean in together by turns, so their tips meet above the user and flash. A glint runs up each blade and each tip leaves a trail.
 * The finale (playFinale) plays when the user's attack stage rises, or at the end if it has not yet.
 */
const SWORDS_DANCE = {
    hideLights: () => true,
    hideParticles: (particle) => particle.shape === 'glow',
    frame(use, kit) {
      const frame = kit.frame,
        user = use.f,
        data = use.data;
      if (!use.live) return;
      // data.atk0: the user's attack stage on the first frame; the boost landing (a higher stage) starts the finale.
      const attackStage = user.stages?.atk || 0;
      (data.atk0 == null && (data.atk0 = attackStage), attackStage > data.atk0 && playFinale(use, kit));
      const body = kit.body(user),
        height = kit.H(user),
        altitude = Math.max(0, user.z || 0),
        radius = user.radius || 12,
        ringRadius = radius * 1.5 + 10,
        grow = Math.min(1, use.age / 8),
        charge = Math.min(1, use.age / 30),
        ground = vec3(body.x, altitude + 0.7, body.z);
      kit.cone(ground, null, radius * 1.5, height * (1.1 + 0.5 * charge), AURA_COLORS[0], AURA_COLORS[3], (0.1 + 0.1 * charge) * grow, {
        scroll: 2.6,
        erode: 0.62,
        hot: 0,
        tileU: 1.2,
      });
      for (let i = 0; i < 6; i++) {
        const angle = i * 1.047 + frame * 0.05,
          phase = (frame * 0.07 + i * 0.37) % 1,
          lickHeight = (12 + 14 * charge) * (0.6 + 0.6 * phase);
        kit.lick(
          vec3(body.x + Math.cos(angle) * radius * 1.25, altitude + lickHeight * 0.5, body.z + Math.sin(angle) * radius * 1.25),
          6 + 4 * charge,
          lickHeight,
          AURA_COLORS[1],
          AURA_COLORS[0],
          0.4 * grow * (1 - phase),
          0.25 + 0.6 * phase,
        );
      }
      for (let i = 0; i < 6; i++) {
        const rise = (frame * 2.2 + i * 17) % (height * 1.6);
        kit.streak(
          vec3(body.x + Math.cos(i * 2.4) * radius * 1.3, altitude + rise, body.z + Math.sin(i * 2.4) * radius * 1.3),
          Y_AXIS,
          9,
          1.3,
          AURA_COLORS[2],
          AURA_COLORS[0],
          0.7 * grow * (1 - rise / (height * 1.6)),
        );
      }
      (kit.light(body, AURA_COLORS[1], 0.5 * grow, 80),
        kit.rim?.(user, SWORD_COLORS, 0.2 * grow * (0.6 + 0.4 * charge), {
          light: false,
          scroll: 2,
        }),
        drawRing(
          kit,
          vec3(ground.x, ground.y + 0.1, ground.z),
          Y_AXIS,
          ringRadius * 1.45,
          1.8,
          SWORD_COLORS[1],
          SWORD_COLORS[0],
          SWORD_COLORS[3],
          0.7 * grow,
          {
            scroll: 2,
          },
        ),
        drawRing(
          kit,
          vec3(ground.x, ground.y + 0.2, ground.z),
          Y_AXIS,
          ringRadius * 1.05,
          1.2,
          AURA_COLORS[1],
          AURA_COLORS[0],
          AURA_COLORS[3],
          0.55 * grow,
          {
            scroll: -2,
          },
        ));
      // Six lines, each joining two points a third of a turn apart on a circle of 1.4 ringRadius: two triangles, a six-pointed star.
      for (let i = 0; i < 6; i++) {
        const angle = i * 1.047 + frame * 0.02,
          endAngle = angle + 2.094,
          from = vec3(ground.x + Math.cos(angle) * ringRadius * 1.4, ground.y + 0.3, ground.z + Math.sin(angle) * ringRadius * 1.4),
          to = vec3(ground.x + Math.cos(endAngle) * ringRadius * 1.4, ground.y + 0.3, ground.z + Math.sin(endAngle) * ringRadius * 1.4);
        kit.crack(from, to, 1.4, SWORD_COLORS[1], SWORD_COLORS[0], 0.55 * grow * charge, {
          add: true,
          hot: 0.4,
          erode: 0.1,
          head: 9,
          tail: -9,
          scroll: 1,
        });
      }
      if ((kit.glowPool?.(ground, ringRadius * 2, SWORD_COLORS[0], 0.22 * grow), data.fin != null)) return;
      // The circling swords, gone once the finale has started. spin speeds up with age and is kept for the finale. sway is the same
      // for swords 0 and 2 and opposite for 1 and 3: a pair leans in (up to 0.62) while the other leans out (up to 0.2); every blade
      // also leans 0.22 the way they circle.
      const spin = (data.spin = use.age * 0.13 + use.age * use.age * 0.0011),
        swordLength = height * 0.95 + 18,
        swordWidth = Math.max(1.7, swordLength * 0.038),
        tips = [];
      for (let i = 0; i < 4; i++) {
        const angle = spin + i * 1.571,
          sway = Math.sin(use.age * 0.17 + i * Math.PI),
          lean = sway > 0 ? sway * 0.62 : sway * 0.2,
          swordBase = vec3(
            body.x + Math.cos(angle) * ringRadius,
            altitude + height * 0.25 + Math.sin(use.age * 0.2 + i * 1.57) * height * 0.08,
            body.z + Math.sin(angle) * ringRadius,
          ),
          bladeDir = vec3(
            -Math.cos(angle) * lean - Math.sin(angle) * 0.22,
            1,
            -Math.sin(angle) * lean + Math.cos(angle) * 0.22,
          ).normalize();
        drawSword(kit, swordBase, yAxisTo(bladeDir, Math.PI / 2 - angle), swordLength, swordWidth, grow);
        const tip = swordBase.clone().addScaledVector(bladeDir, swordLength);
        tips.push(tip);
        const glintPhase = (frame * 0.06 + i * 0.25) % 1;
        (glintPhase < 0.7 &&
          kit.part(
            'glint',
            swordBase.clone().addScaledVector(bladeDir, swordLength * (0.1 + glintPhase * 1.1)),
            4.5 * Math.sin((glintPhase / 0.7) * Math.PI),
            WHITE,
            SWORD_COLORS[1],
            0.9 * grow,
            {
              add: true,
              rot: frame * 0.1,
            },
          ),
          kit.trail(`sd${use.id}_${i}`, tip, swordWidth * 1.6, SWORD_COLORS[0], SWORD_COLORS[3], 12));
      }
      // When the tips of an opposite pair come within 0.7 of a sword length, a flare flashes between them, brighter the closer.
      for (const [first, second] of [
        [0, 2],
        [1, 3],
      ]) {
        const gap = tips[first].distanceTo(tips[second]),
          closeness = 1 - gap / (swordLength * 0.7);
        if (closeness > 0) {
          const midpoint = tips[first].clone().lerp(tips[second], 0.5);
          kit.flare(midpoint, 5 + 7 * closeness, WHITE, SWORD_COLORS[1], 0.8 * closeness * grow, frame * 0.2);
        }
      }
      (kit.wave(ground, ringRadius * 1.15, SWORD_COLORS[1], SWORD_COLORS[0], 0.55 * grow, {
        scroll: 1.2,
      }),
        kit.pool(ground, ringRadius * 1.05, SWORD_COLORS[0], SWORD_COLORS[3], 0.3 * grow, {
          add: true,
          erode: 0.5,
          scroll: 0.6,
        }));
    },
    end(use, kit) {
      playFinale(use, kit);
    },
  },
  // Extreme Speed's colours: mint green for the hit effects and for everything else, both [main, light, hot, dark], and a
  // [light, dark] grey dust.
  SPEED_HIT_COLORS = [
    [60, 200, 160],
    [140, 240, 206],
    [214, 255, 238],
    [16, 110, 96],
  ],
  EXTREME_SPEED_COLORS = [
    [110, 236, 190],
    [190, 255, 226],
    [244, 255, 250],
    [24, 140, 124],
  ],
  GREY_DUST = [
    [204, 196, 178],
    [112, 104, 92],
  ],
  /**
   * Extreme Speed: a dash too fast to see. away keeps the move going while the 2D view hides the user; its 2D particles and lights
   * are hidden. The effects follow how far the user moved since the last frame (board px).
   * Before the dash, a ring tightens at the user's feet with streaks rising around it. The dash starts the first time the user
   * moves more than 1.5, vanishes or lands a hit: a ring on the ground, two rings flying forward, a scuff mark, a flare, dust,
   * sparks thrown back and a camera kick where it set off. While it moves: long streaks along its path, three trails, a glow at its
   * head, an afterimage every 3 frames, scars and dust on the ground and speed lines behind it; a jump of over 60 in one frame is
   * filled with light, streaks and three afterimages. While it is hidden and still, before any hit, a flicker marks where it set
   * off.
   * Each hit cuts across the target: a slash of light (unless the user is still dashing), a line of light opening through the
   * target, sparks, a flare, a hit effect, a camera kick and speed lines closing in; some hits add a shell, a ring on the ground or a
   * ring flying on. After a launch, the end leaves a ring and dust at the user's feet.
   */
  EXTREME_SPEED = {
    away: true,
    hideLights: () => true,
    hideParticles: () => true,
    frame(use, kit) {
      const user = use.f,
        data = use.data,
        palette = EXTREME_SPEED_COLORS,
        frame = kit.frame,
        radius = user.radius || 12,
        height = kit.H(user),
        body = kit.body(user),
        lastX = data.px ?? user.x,
        lastY = data.py ?? user.y,
        dx = user.x - lastX,
        dy = user.y - lastY,
        moved = Math.hypot(dx, dy),
        lastBody = data.pc || body.clone(),
        head = kit.head(user),
        lastHead = data.ph || head.clone();
      // The user's board position, body and head are kept every frame (also after the end) to measure the next frame's move.
      if (((data.px = user.x), (data.py = user.y), (data.pc = body.clone()), (data.ph = head.clone()), !use.live)) return;
      const isMoving = moved > 1.5,
        dir = isMoving ? vec3(dx / moved, 0, dy / moved) : aim(kit, use);
      // The launch, once: data.off; data.g0 is the body point it set off from, data.base the ground direction from there to the
      // target (aim with a stand-in user at the last position).
      if (!data.off && (isMoving || use.away || use.hits.length)) {
        ((data.off = true),
          (data.g0 = lastBody.clone()),
          (data.base = aim(kit, {
            f: {
              x: lastX,
              y: lastY,
              ang: user.ang,
            },
            t: use.t,
          })));
        const launchGround = vec3(lastX, 0.7, lastY),
          launchBody = lastBody.clone(),
          launchDir = dir.clone();
        kit.spawn(18, (progress) =>
          kit.wave(launchGround, 6 + 42 * easeOut(progress), palette[2], palette[0], 0.9 * (1 - progress) ** 1.3, {
            erode: progress * 0.5,
          }),
        );
        for (let i = 0; i < 2; i++)
          after(kit, i * 3, () =>
            kit.spawn(14, (progress) =>
              drawRing(
                kit,
                launchBody.clone().addScaledVector(launchDir, 4 + (12 + 10 * i) * progress),
                launchDir,
                8 + (24 + 8 * i) * easeOut(progress),
                2.4 * (1 - progress) + 0.5,
                palette[1],
                palette[0],
                palette[3],
                0.9 * (1 - progress) ** 1.3,
                {
                  erode: progress * 0.5,
                },
              ),
            ),
          );
        (kit.spawn(70, (progress) =>
          kit.decal?.(vec3(launchGround.x, 0.66, launchGround.z), 16, 'splat', GREY_DUST[1], [60, 54, 46], 0.6 * (1 - progress), {
            rot: launchDir.x * 3,
            erode: 0.2 + progress * 0.4,
          }),
        ),
          shake(kit, 0.3, launchBody),
          kit.spawn(6, (progress) =>
            kit.flare(launchBody, 16 * (0.6 + 0.6 * easeOut(progress)), WHITE, palette[1], 0.85 * (1 - progress * progress), 0.4),
          ),
          kit.billow(launchGround.clone().setY(2.5), 5, 6, GREY_DUST[0], GREY_DUST[1], 30, 10, 0.3, 0.6),
          kit.sparks(launchBody, 10, 4, palette[2], palette[1], 14, {
            dir: launchDir.clone().negate(),
            spread: 0.6,
            len: 8,
          }));
      }
      // Before the dash: a ring shrinking from 2.8 radii to 1 and brightening as it goes, again every ~11 frames.
      if (!data.off) {
        const phase = (use.age * 0.09) % 1,
          feet = kit.feet(user).setY(0.7),
          grow = Math.min(1, use.age / 8);
        kit.wave(feet, radius * (2.8 - 1.8 * phase), palette[2], palette[0], 0.8 * phase * grow, {
          erode: 0.2,
        });
        for (let i = 0; i < 6; i++) {
          const angle = i * 1.047 + use.age * 0.3,
            rise = (use.age * 1.8 + i * 9) % (height * 0.9);
          kit.streak(
            vec3(feet.x + Math.cos(angle) * radius * 1.3, 2 + rise, feet.z + Math.sin(angle) * radius * 1.3),
            Y_AXIS,
            9,
            1.4,
            palette[2],
            palette[0],
            0.8 * grow,
          );
        }
        kit.bloom(body, radius * 1.2, palette[0], 0.2 * grow);
        return;
      }
      // Standing still after the launch: only while the user is hidden and has not hit yet, a flickering flare with streaks rising
      // through it at the launch point.
      if (!isMoving) {
        if (use.away && !use.hits.length && data.g0) {
          const flicker = 0.6 + 0.4 * Math.sin(frame * 0.9);
          kit.flare(data.g0, 7 * flicker, WHITE, palette[1], 0.7 * flicker, frame * 0.15);
          for (let i = 0; i < 4; i++) {
            const rise = (frame * 2 + i * 11) % 30;
            kit.streak(
              vec3(data.g0.x + Math.cos(i * 1.7) * 6, data.g0.y - 10 + rise, data.g0.z + Math.sin(i * 1.7) * 6),
              Y_AXIS,
              8,
              1.2,
              palette[2],
              palette[0],
              0.6 * (1 - rise / 30),
            );
          }
        }
        return;
      }
      // Moving: streaks along the path, longer the faster it goes (up to 130), ending just ahead of the body.
      const streakLength = Math.min(130, 30 + moved * 2.6);
      (kit.streak(
        body.clone().addScaledVector(dir, radius * 0.5 - streakLength * 0.5),
        dir,
        streakLength,
        radius * 1.1,
        palette[1],
        palette[0],
        0.85,
      ),
        kit.streak(
          body.clone().addScaledVector(dir, radius * 0.5 - streakLength * 0.33),
          dir,
          streakLength * 0.66,
          radius * 0.4,
          WHITE,
          palette[1],
          0.85,
        ),
        kit.trail('esA' + use.id, body, radius * 0.17, palette[0], palette[3], 15),
        kit.trail('esB' + use.id, body.clone().add(vec3(0, height * 0.32, 0)), radius * 0.08, palette[1], palette[0], 10),
        kit.trail('esC' + use.id, body.clone().add(vec3(0, -height * 0.32, 0)), radius * 0.1, palette[0], palette[3], 19));
      const headPos = head.clone().addScaledVector(dir, radius * 0.25);
      if (
        (kit.flare(headPos, 7, WHITE, palette[1], 0.7, frame * 0.3),
        kit.streak(
          headPos.clone().addScaledVector(dir, -streakLength * 0.3),
          dir,
          streakLength * 0.6,
          radius * 0.22,
          palette[2],
          palette[1],
          0.8,
        ),
        kit.trail('esD' + use.id, headPos, radius * 0.12, palette[1], palette[0], 12),
        kit.bloom(body, radius * 1.2, palette[0], 0.18),
        kit.light(body, palette[1], 0.6, 80),
        frame % 3 === 0)
      ) {
        // An afterimage: a body-sized shell left behind, fading over 10 frames.
        const ghostPos = body.clone(),
          ghostSize = [radius * 1.05, height * 0.55, radius * 1.05];
        kit.spawn(10, (progress) =>
          kit.shell(ghostPos, ghostSize, palette[0], palette[3], 0.26 * (1 - progress) ** 1.3, {
            erode: 0.2 + progress * 0.6,
            scroll: 1.5,
            hot: 0,
          }),
        );
      }
      // On the ground (below 4), every 3 frames: a scar on the ground along the last frame's step (if 2–60 long) that fades over 36
      // frames, and a puff of dust.
      if (frame % 3 === 0 && (user.z || 0) < 4) {
        const groundNow = vec3(body.x, 0.62, body.z),
          groundBefore = vec3(lastBody.x, 0.62, lastBody.z);
        groundNow.distanceTo(groundBefore) > 2 &&
          groundNow.distanceTo(groundBefore) < 60 &&
          (kit.spawn(36, (progress) =>
            kit.crack(groundBefore, groundNow, radius * 0.7, GREY_DUST[1], [50, 44, 38], 0.55 * (1 - progress), {
              erode: 0.25 + progress * 0.5,
              seed: 0.4,
            }),
          ),
          kit.billow(groundNow.clone().setY(2.5), 1, 4, GREY_DUST[0], GREY_DUST[1], 24, 3, 0.3, 0.5));
      }
      // Six speed lines behind the body, scattered anew each frame (the frame is their seed).
      const side = perp(dir);
      for (let i = 0; i < 6; i++) {
        const lineLength = 18 + 30 * kit.rnd(frame, i + 20);
        kit.streak(
          body
            .clone()
            .addScaledVector(side, kit.srnd(frame, i) * radius * 1.3)
            .add(vec3(0, kit.srnd(frame, i + 9) * height * 0.4, 0))
            .addScaledVector(dir, -radius - lineLength * 0.5),
          dir,
          lineLength,
          1.6,
          palette[2],
          palette[0],
          0.8,
        );
      }
      // A jump of more than 60 in one frame: a thin bright tube head to head and a wide one body to body (9 frames), streaks
      // shrinking toward the new spot (12), three afterimages along the way (brighter and longer-lived nearer the new spot), and a
      // flare and ring where it jumped from.
      if (moved > 60) {
        const jumpFrom = lastBody.clone(),
          jumpTo = body.clone(),
          headFrom = lastHead.clone(),
          headTo = head.clone(),
          jump = jumpTo.clone().sub(jumpFrom),
          jumpLength = jump.length(),
          jumpDir = jump.clone().multiplyScalar(1 / Math.max(1, jumpLength));
        (kit.spawn(9, (progress) => {
          (kit.tube(headFrom, headTo, 0.8 * (1 - progress * 0.6), palette[2], palette[1], 0.9 * (1 - progress), {
            hot: 0.6,
            scroll: 6,
          }),
            kit.tube(jumpFrom, jumpTo, 1.9, palette[0], palette[3], 0.35 * (1 - progress), {
              erode: 0.3 + 0.5 * progress,
              scroll: 4,
              hot: 0,
            }));
        }),
          kit.spawn(12, (progress) => {
            (kit.streak(
              jumpFrom.clone().lerp(jumpTo, 0.5 + 0.25 * progress),
              jumpDir,
              jumpLength * (1 - 0.5 * progress),
              height * 0.75,
              palette[0],
              palette[3],
              0.42 * (1 - progress) ** 1.3,
            ),
              kit.streak(
                headFrom.clone().lerp(headTo, 0.6 + 0.2 * progress),
                jumpDir,
                jumpLength * 0.8 * (1 - 0.5 * progress),
                radius * 0.3,
                palette[2],
                palette[1],
                0.7 * (1 - progress),
              ));
          }));
        for (let i = 1; i <= 3; i++) {
          const ghostPos = jumpFrom.clone().lerp(jumpTo, i / 4),
            ghostSize = [radius * 1.05, height * 0.55, radius * 1.05];
          kit.spawn(8 + i * 3, (progress) =>
            kit.shell(ghostPos, ghostSize, palette[0], palette[3], 0.2 * (i / 3) * (1 - progress) ** 1.3, {
              erode: 0.2 + progress * 0.6,
              scroll: 1.5,
              hot: 0,
            }),
          );
        }
        kit.spawn(10, (progress) => {
          (kit.flare(jumpFrom, 11 * (1 - progress * 0.4), WHITE, palette[1], 0.8 * (1 - progress), 0.5),
            kit.part('ring', jumpFrom, 5 + 14 * easeOut(progress), palette[2], palette[0], 1 - progress, {
              add: true,
            }));
        });
      }
    },
    // The cut's direction (dir): the user's motion if it is still dashing (more than 6 since the last frame; hits come before
    // frame, so data.px is still last frame's); on the first hit with the target more than 40 from the launch point, launch to
    // target, and then the slash starts at the launch point; otherwise the launch direction turned 2.2 radians more each hit (±0.3),
    // tilted a little at random. The slash runs reach (74 × scale) either side of the target's body.
    hit(use, kit, hit) {
      const target = hit.t,
        palette = EXTREME_SPEED_COLORS,
        data = use.data,
        hitSeed = use.seed + hit.n * 97,
        body = kit.body(target),
        scale = sizeOf(kit, target),
        baseDir =
          data.base ||
          aim(kit, {
            f: use.f,
            t: target,
          }),
        turn = hit.n * 2.2 + kit.srnd(hitSeed, 1) * 0.3,
        dx = use.f.x - (data.px ?? use.f.x),
        dy = use.f.y - (data.py ?? use.f.y),
        moved = Math.hypot(dx, dy),
        isDashing = moved > 6,
        launchBody = data.g0,
        isFromLaunch = !isDashing && hit.n === 0 && launchBody && Math.hypot(body.x - launchBody.x, body.z - launchBody.z) > 40,
        launchDir = isFromLaunch ? vec3(body.x - launchBody.x, 0, body.z - launchBody.z).normalize() : null,
        dir = isDashing
          ? vec3(dx / moved, 0, dy / moved)
          : isFromLaunch
            ? launchDir
            : vec3(
                baseDir.x * Math.cos(turn) - baseDir.z * Math.sin(turn),
                kit.srnd(hitSeed, 2) * 0.16,
                baseDir.x * Math.sin(turn) + baseDir.z * Math.cos(turn),
              ).normalize(),
        reach = 74 * scale,
        slashFrom = isFromLaunch ? vec3(launchBody.x, body.y, launchBody.z) : body.clone().addScaledVector(dir, -reach),
        slashTo = body.clone().addScaledVector(dir, reach),
        trailKey = `esH${use.id}_${hit.n % 6}`;
      // From the launch point: two streaks along the dash that shrink toward the target, and three of the user's afterimages on the
      // way.
      if (isFromLaunch) {
        const dashLength = slashFrom.distanceTo(body),
          userHeight = kit.H(use.f);
        kit.spawn(14, (progress) => {
          (kit.streak(
            slashFrom.clone().lerp(body, 0.5 + 0.3 * progress),
            dir,
            dashLength * (1 - 0.6 * progress),
            userHeight * 0.8,
            palette[0],
            palette[3],
            0.6 * (1 - progress) ** 1.3,
          ),
            kit.streak(
              slashFrom.clone().lerp(body, 0.55 + 0.3 * progress),
              dir,
              dashLength * 0.9 * (1 - 0.6 * progress),
              userHeight * 0.25,
              palette[2],
              palette[1],
              0.75 * (1 - progress),
            ));
        });
        for (let i = 1; i <= 3; i++) {
          const ghostPos = slashFrom.clone().lerp(body, i / 4),
            ghostSize = [(use.f.radius || 12) * 1.05, userHeight * 0.55, (use.f.radius || 12) * 1.05];
          kit.spawn(8 + i * 3, (progress) =>
            kit.shell(ghostPos, ghostSize, palette[0], palette[3], 0.2 * (i / 3) * (1 - progress) ** 1.3, {
              erode: 0.2 + progress * 0.6,
              scroll: 1.5,
              hot: 0,
            }),
          );
        }
      }
      // contact: on the target's side the cut comes from. Unless still dashing, the slash: its head runs from slashFrom to slashTo in
      // about 5 frames with a flare and a trail, its tail follows from frame 4.5. Then a line of light opens through the target
      // along dir over a dark outline (22 frames), sparks fly on along dir, and a flare and light flash at contact.
      const contact = body.clone().addScaledVector(dir, -(target.radius || 12) * 0.7);
      if (
        (isDashing ||
          kit.spawn(11, (progress) => {
            const headShare = easeOut(progress * 2.2),
              tailShare = easeOut(Math.max(0, progress * 2.2 - 0.9)),
              head = slashFrom.clone().lerp(slashTo, Math.min(1, headShare)),
              tail = slashFrom.clone().lerp(slashTo, Math.min(1, tailShare));
            (kit.tube(tail, head, 0.75 * scale, palette[2], palette[1], 1 - progress * progress, {
              hot: 0.7,
              scroll: 6,
            }),
              kit.tube(tail, head, 2 * scale, palette[0], palette[3], 0.45 * (1 - progress), {
                erode: 0.25 + 0.4 * progress,
                scroll: 4,
                hot: 0,
              }),
              headShare < 1 &&
                (kit.flare(head, 7 * scale, WHITE, palette[1], 0.8, progress * 4),
                kit.trail(trailKey, head, 1.5 * scale, palette[0], palette[3], 14)));
          }),
        kit.spawn(22, (progress) => {
          const open = easeOut(progress * 5),
            width = 0.9 * scale * (1 - progress);
          (kit.tube(
            body.clone().addScaledVector(dir, -reach * 0.62 * open),
            body.clone().addScaledVector(dir, reach * 0.62 * open),
            width,
            palette[1],
            palette[0],
            1 - progress,
            {
              hot: 0.5,
              scroll: 3,
            },
          ),
            kit.tube(
              body.clone().addScaledVector(dir, -reach * 0.62 * open),
              body.clone().addScaledVector(dir, reach * 0.62 * open),
              width * 2.2,
              palette[3],
              [8, 40, 36],
              0.5 * (1 - progress),
              {
                add: false,
                hot: 0,
                scroll: 2,
              },
            ));
        }),
        kit.sparks(contact, 7, 3.8, palette[2], palette[0], 14, {
          dir: dir,
          spread: 0.7,
          len: 7,
          w: 1.5,
        }),
        kit.spawn(6, (progress) => {
          (kit.flare(
            contact,
            9.5 * scale * (0.6 + 0.6 * easeOut(progress)),
            palette[1],
            palette[0],
            0.55 * (1 - progress * progress),
            hit.n * 0.6,
          ),
            kit.light(contact, palette[1], 0.8 * (1 - progress), 80));
        }),
        // Even hits: a shell swelling at contact. Hits 0, 3, 6…: a ring at the target's feet.
        hit.n % 2 === 0 &&
          kit.spawn(11, (progress) =>
            kit.shell(contact, (4 + 13 * easeOut(progress)) * scale, palette[0], palette[3], 0.55 * (1 - progress) ** 1.5, {
              erode: 0.25 + progress * 0.6,
              scroll: 1.5,
              hot: 0,
            }),
          ),
        hit.n % 3 === 0)
      ) {
        const feet = kit.feet(target).setY(0.7);
        kit.spawn(16, (progress) =>
          kit.wave(feet, 6 + 28 * scale * easeOut(progress), palette[1], palette[0], 0.7 * (1 - progress) ** 1.3, {
            erode: progress * 0.5,
          }),
        );
      }
      // The hit effect (a ground mark on the first hit, rings on even ones) and a camera kick, bigger for heavier hits.
      const weight = hitWeight(kit, hit);
      (kit.impact?.(contact, SPEED_HIT_COLORS, {
        s: 0.75 * scale,
        h: hit,
        dir: dir,
        smoke: false,
        mark: hit.n === 0,
        ring: hit.n % 2 === 0,
      }),
        shake(kit, 0.12 + 0.35 * weight, contact));
      // Ten speed lines closing in on the target from all around, in the plane facing the camera (right and up span it), over 7
      // frames. Even hits: 3 frames later, a ring flying on along dir past the target.
      const toCamera = dirToCamera(kit, body),
        right = vec3().crossVectors(toCamera, Y_AXIS).normalize(),
        up = vec3().crossVectors(right, toCamera).normalize();
      (kit.spawn(7, (progress, age, seed) => {
        for (let i = 0; i < 10; i++) {
          const angle = ((i + kit.rnd(seed, i) * 0.6) / 10) * TAU,
            spoke = right.clone().multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle)),
            distance = (70 - 50 * easeOut(progress)) * scale * (0.8 + 0.4 * kit.rnd(seed, i + 9));
          kit.streak(
            body.clone().addScaledVector(spoke, distance),
            spoke.clone().negate(),
            22 * scale * (1 - progress * 0.5),
            1.6,
            palette[2],
            palette[0],
            0.85 * (1 - progress),
          );
        }
      }),
        hit.n % 2 === 0 &&
          after(kit, 3, () => {
            const ringStart = body.clone().addScaledVector(dir, reach * 0.55);
            kit.spawn(12, (progress) =>
              kit.part(
                'ring',
                ringStart.clone().addScaledVector(dir, 10 * progress),
                (5 + 16 * easeOut(progress)) * scale,
                WHITE,
                palette[0],
                (1 - progress) ** 1.3,
                {
                  add: true,
                },
              ),
            );
          }));
    },
    // If the user launched: a ring and dust where it ends up.
    end(use, kit) {
      const feet = kit.feet(use.f).setY(0.7),
        palette = EXTREME_SPEED_COLORS;
      use.data.off &&
        (kit.spawn(14, (progress) =>
          kit.wave(feet, 5 + 24 * easeOut(progress), palette[2], palette[0], 0.7 * (1 - progress) ** 1.3, {
            erode: progress * 0.5,
          }),
        ),
        kit.billow(feet.clone().setY(2.5), 3, 5, GREY_DUST[0], GREY_DUST[1], 26, 8, 0.3, 0.5));
    },
  },
  // The custom 3D moves of this file, by move name.
  CUSTOM = {
    Earthquake: earthquake({
      type: 'ground',
    }),
    Blizzard: BLIZZARD,
    'Swords Dance': SWORDS_DANCE,
    'Extreme Speed': EXTREME_SPEED,
  };
export { CUSTOM };
