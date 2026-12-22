// Custom 3D moves, set B: 35 moves drawn mostly from the kit's boxes, spikes, arcs, bars and voxels. The moves: Psychic, Shadow
// Ball, Stone Edge, Blizzard, Crunch, Dark Pulse, Heavy Slam, Outrage, Ice Beam, Thunderbolt, Dragon Claw, Giga Impact, Iron Head,
// Flare Blitz, Air Slash, Hydro Pump, Sludge Wave, Bone Rush, Quick Attack, Acrobatics, Seed Bomb, Future Sight, Surf, Dragon
// Dance, Nasty Plot, Discharge, Flash Cannon, Overheat, Hex, Sky Uppercut, Power Gem, Leech Life, Liquidation, Drill Peck and
// Brave Bird.
// Who uses it: moves/table.js merges CUSTOM into MOVES3D, but v2, v2b and famA–famG, merged after it, define all 35 of these
// moves again and replace them; MOVES3D_V2 leaves this file out. So none of these defs is looked up by moves/index.js.
// Local helpers: directions and rotations (aim, facing, roll, perp, yawQuat, pitchQuat, LAY_FLAT, zAxisTo, sideAndUp, UP, DOWN;
// show is arch.js's), timing (after, endProgress), size (sizeOf), shared drawings (fullCircle, impact, groundBurst, clawMarks,
// swirlUp, drawBolt, crackle, riseArrows), readers of the move's own 2D visuals (trackOrbs, segment, waveSegment) and of the
// user's motion (userMotion), hideParticles filters (isGlow, isGlowing) and one def builder, rush (Giga Impact, Iron Head, Flare
// Blitz, Quick Attack, Acrobatics, Liquidation, Drill Peck, Brave Bird). The rest each serve one move: drawShadowOrb,
// stoneSpires, drawJaws, drawDarkPulse, drawIceBeam, drawClawTips, drawAirBlade, drawWaterJet, drawSludgeRing, sludgeSplash,
// drawBone, drawSeed, drawHeadGem, futureStrike, drawWave, drawFlashBeam, drawFlameStream, drawGem, drawGemBeam and drawPincers.
// aim, facing, roll, perp, after and segment are copies of the arch.js helpers of those names (aim takes the two fighters
// instead of use; segment also follows a beam that went off to the side).
// Each move is a set of hooks (see moves/index.js: use is the move in progress, with user f, target t, data, seed, age, live, hits).
// A palette is [main, light, hot (near white), dark], like the kit's TYPE palettes.

import * as THREE from '/vendor/three/three.bundle.js';
import { V as vec3, pal as paletteOf, clamp01, ease, easeOut, mixc as mixColor } from '/view3d/moves/kit.js';
import { show } from '/view3d/moves/arch.js';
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
  // A rotation that turns +z to point back against dir laid flat on the ground. A shape drawn in its local x-y plane (an arc, a
  // ring) then stands upright and square to dir.
  facing = (dir) => new THREE.Quaternion().setFromUnitVectors(Z_AXIS, dir.clone().setY(0).normalize().negate()),
  // quat turned by angle (radians) about its own z axis: spins a flat shape in its own plane.
  roll = (quat, angle) => quat.clone().multiply(new THREE.Quaternion().setFromAxisAngle(Z_AXIS, angle)),
  // dir turned a quarter turn on the ground, (x, z) -> (-z, x), into out: the sideways direction.
  perp = (dir, out = vec3()) => out.set(-dir.z, 0, dir.x),
  // A turn of angle (radians) about the world up axis.
  yawQuat = (angle) => new THREE.Quaternion().setFromAxisAngle(Y_AXIS, angle),
  // A turn of angle (radians) about the world x axis.
  pitchQuat = (angle) => new THREE.Quaternion().setFromAxisAngle(X_AXIS, angle),
  // A quarter turn about x: lays a shape drawn in its x-y plane (an arc, a ring) flat on the ground.
  LAY_FLAT = pitchQuat(Math.PI / 2),
  // Runs fn once, delay frames from now (a kit.spawn timer that lives delay + 3 frames and fires on the first frame past delay).
  after = (kit, delay, fn) => {
    let hasRun = false;
    kit.spawn(delay + 3, (progress, age) => {
      !hasRun && age >= delay && ((hasRun = true), fn());
    });
  },
  // How big the hit effects on a fighter should be: its height (kit.H) over 40, kept within 0.8–1.6.
  sizeOf = (kit, fighter) => Math.max(0.8, Math.min(1.6, kit.H(fighter) / 40)),
  // A whole ring drawn with kit.arc: radius around centre in the plane of quat, thickness wide, not tapered. Solid unless additive.
  fullCircle = (kit, centre, quat, radius, thickness, color, alpha = 1, additive = false, segments = 8) =>
    kit.arc(centre, quat, radius, 0, TAU, thickness, color, alpha, additive, segments, false),
  // How far the move is into a fade of frames after it ended: 0 while it is live, 1 once frames have passed (and more after).
  endProgress = (use, kit, frames = 12) => (use.live ? 0 : (kit.frame - use.ended) / frames);
/**
 * Finds the move's round 2D projectiles among use.blobs (the def needs track) and returns them as orbs { p: 3D point, x, y: board
 * point, big: long side, fly, s: the blob's state }. Blobs count when their long side is within opts.min–opts.max (5–96) and the
 * short side is at least opts.round (0.42) of it. data.seen keeps a state per visual (v): where it was first seen (x0, y0), how far
 * it has moved from there (moved), its last point and step (x, y, dx, dy), whether it started within the user's radius + 44 of the
 * user's body (near) and its smoothed 3D point (pos). A blob flies once it has moved more than opts.moved (14) and is more than the
 * user's radius + 10 from the user's body. Blobs that do not fly count only if they started near the user and nothing has flown
 * yet (data.flew). A blob within opts.merge (12) of an orb already found of the same kind is skipped. If any orb flies, data.flew
 * is set and only the flying ones are returned; otherwise the opts.charges (1) nearest the user's body.
 */
function trackOrbs(use, kit, opts = {}) {
  const data = use.data,
    user = use.f,
    seen = (data.seen ||= new Map()),
    found = [],
    bodyX = user.x,
    bodyY = user.y - (user.z || 0) - (user.bodyH || 30) * 0.5;
  for (const blob of use.blobs) {
    const longSide = Math.max(blob.w, blob.h),
      shortSide = Math.min(blob.w, blob.h);
    if (longSide < (opts.min ?? 5) || longSide > (opts.max ?? 96) || shortSide / longSide < (opts.round ?? 0.42)) continue;
    let state = seen.get(blob.v);
    (state ||
      seen.set(
        blob.v,
        (state = {
          x0: blob.cx,
          y0: blob.cy,
          moved: 0,
          near: Math.hypot(blob.cx - bodyX, blob.cy - bodyY) < (user.radius || 12) + 44,
        }),
      ),
      (state.moved = Math.max(state.moved, Math.hypot(blob.cx - state.x0, blob.cy - state.y0))),
      (state.dx = blob.cx - (state.x ?? blob.cx)),
      (state.dy = blob.cy - (state.y ?? blob.cy)),
      (state.x = blob.cx),
      (state.y = blob.cy));
    const flying = state.moved > (opts.moved ?? 14) && Math.hypot(blob.cx - bodyX, blob.cy - bodyY) > (user.radius || 12) + 10;
    if (
      (!flying && !(state.near && !data.flew)) ||
      found.some((other) => other.fly === flying && Math.hypot(other.x - blob.cx, other.y - blob.cy) < (opts.merge ?? 12))
    )
      continue;
    const pos = kit.lift(blob.cx, blob.cy);
    // A flying orb's 3D point moves 75% of the way to the new one each call, smoothing out the blob's jitter.
    ((state.pos = state.pos && flying ? state.pos.lerp(pos, 0.75) : pos),
      found.push({
        p: state.pos,
        x: blob.cx,
        y: blob.cy,
        big: longSide,
        fly: flying,
        s: state,
      }));
  }
  return found.some((orb) => orb.fly)
    ? ((data.flew = true), found.filter((orb) => orb.fly))
    : (found.sort((a, b) => Math.hypot(a.x - bodyX, a.y - bodyY) - Math.hypot(b.x - bodyX, b.y - bodyY)),
      found.slice(0, opts.charges ?? 1));
}
const PSYCHIC_PALETTE = paletteOf('psychic'),
  MAGENTA = [176, 44, 150],
  // Psychic. While the move runs (and for 12 frames after it ends, fading), a gem spins over the user's head with a pulsing ring
  // under it, and four rings flow from the head to the target, growing as they go. Around the target three tilted rings spin, four
  // spikes point in at it and cubes (mostly brown, some light) rise from its feet and fade. Each hit: two rings close in on the
  // target over 10 frames, a flash, and 5 frames later a pop, a burst of cubes thrown away from the user and a shock ring at its feet.
  PSYCHIC = {
    frame(use, kit) {
      const frame = kit.frame,
        fade = endProgress(use, kit, 12);
      if (fade >= 1) return;
      const palette = PSYCHIC_PALETTE,
        alpha = Math.min(1, use.age / 8) * (1 - fade),
        user = use.f,
        target = use.t,
        head = kit.head(user),
        body = kit.body(target),
        dir = aim(kit, user, target),
        quat = facing(dir),
        radius = (target.radius || 12) * 1.3 + 5,
        height = kit.H(target),
        pulse = 0.9 + 0.1 * Math.sin(frame * 0.45),
        gemPos = head.clone().add(vec3(0, 8, 0));
      (kit.box(gemPos, 3.4, palette[0], alpha, {
        yaw: frame * 0.2,
        pitch: 0.78,
        roll: 0.62,
      }),
        kit.box(gemPos, 2, palette[2], alpha, {
          add: true,
          yaw: -frame * 0.2,
          pitch: 0.78,
          roll: 0.62,
        }),
        kit.glow(gemPos, 9, palette[1], 0.5 * alpha),
        kit.ring(gemPos.clone().setY(gemPos.y - 3), 6 + 2 * Math.sin(frame * 0.3), 2, palette[1], 0.8 * alpha));
      for (let i = 0; i < 4; i++) {
        const travel = (use.age * 0.04 + i / 4) % 1,
          pos = head.clone().lerp(body, travel);
        fullCircle(
          kit,
          pos,
          quat,
          3.5 + 9 * travel,
          2.6,
          i % 2 ? palette[0] : palette[1],
          alpha * Math.min(1, 4 * travel) * (1 - travel * travel * 0.8),
          i % 2 === 0,
          8,
        );
      }
      for (let i = 0; i < 3; i++) {
        const ringQuat = yawQuat(frame * 0.09 * (i === 1 ? -1 : 1) + i * 2.1).multiply(pitchQuat(0.5 + i * 0.6));
        fullCircle(
          kit,
          body,
          ringQuat,
          radius * pulse * (1 + i * 0.06),
          3,
          [palette[0], MAGENTA, palette[1]][i],
          alpha * 0.95,
          i === 2,
          10,
        );
      }
      for (let i = 0; i < 4; i++) {
        const angle = frame * 0.07 + (i * Math.PI) / 2,
          spikeDir = vec3(Math.cos(angle), 0.35 * Math.sin(angle * 2 + i), Math.sin(angle)).normalize(),
          distance = radius * (1.75 + 0.3 * Math.sin(frame * 0.45));
        kit.spike(body.clone().addScaledVector(spikeDir, distance), radius * 0.7, radius * 0.32, i % 2 ? palette[1] : MAGENTA, alpha, {
          dir: spikeDir.clone().negate(),
          yaw: angle,
        });
      }
      const groundY = Math.max(0, target.z || 0);
      for (let i = 0; i < 7; i++) {
        const rise = (use.age * 0.9 + (i * height * 1.4) / 7) % (height * 1.4),
          angle = i * 0.9 + frame * 0.12;
        kit.box(
          vec3(body.x + Math.cos(angle) * radius * 1.3, groundY + rise, body.z + Math.sin(angle) * radius * 1.3),
          2.8 * (0.7 + 0.5 * kit.rnd(use.seed, i)),
          i % 3 ? [132, 106, 78] : palette[1],
          alpha * (1 - rise / (height * 1.4)),
          {
            yaw: angle * 2,
            pitch: frame * 0.1,
          },
        );
      }
      kit.glow(body, radius * 1.5, palette[0], 0.2 * alpha);
    },
    hit(use, kit, hit) {
      const palette = PSYCHIC_PALETTE,
        target = hit.t,
        body = kit.body(target),
        dir = aim(kit, use.f, target),
        quat = facing(dir),
        radius = (target.radius || 12) * 1.3 + 5,
        scale = sizeOf(kit, target);
      (kit.spawn(10, (progress) => {
        const ringRadius = radius * (1.9 - 1.3 * easeOut(progress));
        (fullCircle(kit, body, quat, ringRadius, 3.6, palette[2], 1 - progress * progress, true, 8),
          fullCircle(kit, body, LAY_FLAT, ringRadius, 3.6, palette[0], 1 - progress * progress, false, 8));
      }),
        after(kit, 5, () => {
          (kit.pop(body, 10 * scale, MAGENTA, 10, false),
            kit.burst(body, 14, 3, [palette[0], palette[1], MAGENTA], 26, {
              size: 3.2 * scale,
              dir: dir,
              spread: 0.9,
            }),
            kit.shock(kit.feet(target).setY(0.8), 5, 36 * scale, palette[1], 18, 3.2));
        }),
        kit.flash(body, 18 * scale, palette[0], 8, 0.45));
    },
  },
  // Shadow Ball's colours: the near black core, purple, light purple, and the lilac of the skull.
  SHADOW_DARK = [30, 14, 62],
  SHADOW_PURPLE = [84, 48, 170],
  SHADOW_LIGHT = [150, 100, 240],
  SKULL_LILAC = [214, 190, 255];
/**
 * A shadow ball at pos: a dark ball and a bigger faint purple one spinning opposite ways, five cubes circling it on tilted paths
 * and a purple glow. frame drives the spin.
 */
function drawShadowOrb(kit, pos, radius, frame, alpha = 1) {
  (kit.ball(pos, radius, SHADOW_DARK, alpha, {
    yaw: frame * 0.22,
    pitch: frame * 0.1,
  }),
    kit.ball(pos, radius * 1.2, SHADOW_PURPLE, 0.4 * alpha, {
      add: true,
      yaw: -frame * 0.3,
    }));
  for (let i = 0; i < 5; i++) {
    const angle = frame * 0.3 + i * 1.257,
      tilt = i * 1.1;
    kit.box(
      pos
        .clone()
        .add(
          vec3(
            Math.cos(angle) * radius * 1.45,
            Math.sin(angle) * Math.sin(tilt) * radius * 1.2,
            Math.sin(angle) * Math.cos(tilt) * radius * 1.45,
          ),
        ),
      radius * 0.42,
      i % 2 ? SHADOW_PURPLE : SHADOW_LIGHT,
      alpha,
      {
        yaw: angle,
        pitch: frame * 0.2,
      },
    );
  }
  kit.glow(pos, radius * 2.1, [120, 70, 230], 0.4 * alpha);
}
// Shadow Ball, laid over the move's 2D balls (trackOrbs; track is on). Each ball is drawn as a shadow orb: while it charges by the
// user it grows over 20 frames with five cubes spiralling in; once it flies it drops a box every frame that rises and shrinks over
// 14 frames. When no blob flies, the young 2D particles stand in for a flying ball if there are at least two and their middle is
// well away from the user. Before anything shows, a small dark ball pulses in front of the user. Each hit: a pop, a burst, a
// shock ring, a flash and smoke; on the first hit, if no ball was seen flying in the last 14 frames, an orb flies the last 70
// units in over 5 frames, and a lilac skull rises from the target and turns over 24 frames.
const SHADOW_BALL = {
    track: true,
    frame(use, kit) {
      const frame = kit.frame,
        data = use.data,
        user = use.f,
        orbs = trackOrbs(use, kit, {
          max: 130,
        });
      // No flying blob: the middle of the young particles (2 frames old or less, not rings) is taken as the ball when it is more
      // than the user's radius + 30 from its body and, after the first time, within 70 of the last such point (data.pp).
      if (!orbs.some((orb) => orb.fly) && use.live) {
        let count = 0,
          centreX = 0,
          centreY = 0;
        for (const part of use.parts)
          part.t <= 2 && part.shape !== 'ring' && (count++, (centreX += part.x), (centreY += part.y - (part.z || 0)));
        if (
          count >= 2 &&
          ((centreX /= count),
          (centreY /= count),
          Math.hypot(centreX - user.x, centreY - (user.y - (user.bodyH || 30) * 0.5)) > (user.radius || 12) + 30 &&
            (!data.pp || Math.hypot(centreX - data.pp.x, centreY - data.pp.y) < 70))
        ) {
          data.pp = {
            x: centreX,
            y: centreY,
          };
          const pos = kit.lift(centreX, centreY);
          ((data.ppos = data.ppos ? data.ppos.lerp(pos, 0.6) : pos),
            (orbs.length = 0),
            orbs.push({
              p: data.ppos,
              big: 22,
              fly: true,
              s: {
                x0: 0,
              },
            }),
            (data.flew = true));
        }
      }
      orbs.some((orb) => orb.fly) && (data.sawFly = frame);
      for (const orb of orbs) {
        const radius = Math.max(5.5, Math.min(10, orb.big * 0.34)) * (orb.fly ? 1 : 0.4 + 0.6 * Math.min(1, use.age / 20));
        if ((drawShadowOrb(kit, orb.p, radius, frame + (orb.s.x0 | 0)), orb.fly)) {
          const pos = orb.p.clone(),
            color = frame % 2 ? SHADOW_DARK : SHADOW_PURPLE;
          kit.spawn(14, (progress, age) =>
            kit.box(pos.clone().setY(pos.y + age * 0.25), radius * 0.85 * (1 - progress), color, 0.9 * (1 - progress), {
              yaw: progress * 3 + frame,
            }),
          );
        } else
          for (let i = 0; i < 5; i++) {
            const angle = i * 1.257 + frame * 0.2,
              distance = radius * (3.4 - 2.6 * ((frame * 0.07 + i * 0.2) % 1));
            kit.box(
              orb.p.clone().add(vec3(Math.cos(angle) * distance, Math.sin(angle * 1.4) * distance * 0.5, Math.sin(angle) * distance)),
              1.8,
              SHADOW_LIGHT,
              0.9,
            );
          }
      }
      if (!orbs.length && use.live && !use.hits.length && !use.data.flew) {
        const pos = kit.front(use.f, 1.2);
        (kit.ball(pos, 2.5 + 1.5 * Math.sin(frame * 0.4), SHADOW_DARK, 0.9, {
          yaw: frame * 0.2,
        }),
          kit.glow(pos, 8, SHADOW_PURPLE, 0.4));
      }
    },
    hit(use, kit, hit) {
      const target = hit.t,
        body = kit.body(target),
        dir = aim(kit, use.f, target),
        scale = sizeOf(kit, target),
        height = kit.H(target),
        data = use.data;
      if (!(kit.frame - (data.sawFly ?? -99) < 14) && !hit.n) {
        const from = body.clone().addScaledVector(dir, -70);
        kit.spawn(5, (progress, age) => drawShadowOrb(kit, from.clone().lerp(body, progress), 7.5, kit.frame));
      }
      if (
        (kit.pop(body, 13 * scale, SHADOW_DARK, 12, false),
        kit.pop(body, 9 * scale, SHADOW_LIGHT, 8, true),
        kit.burst(body, 16, 3.2, [SHADOW_DARK, SHADOW_PURPLE, SHADOW_LIGHT], 30, {
          size: 3.6 * scale,
          dir: dir,
          spread: 0.9,
        }),
        kit.shock(kit.feet(target).setY(0.8), 5, 34 * scale, SHADOW_LIGHT, 18, 3.4),
        kit.flash(body, 18 * scale, [110, 60, 220], 9, 0.45),
        kit.puffs(body, 5, 4.5 * scale, SHADOW_DARK, 30, 9, 0.5),
        hit.n === 0)
      ) {
        const pos = body.clone(),
          yaw = Math.atan2(dir.x, dir.z);
        kit.spawn(24, (progress, age) =>
          kit.voxels(
            'skull',
            pos.clone().setY(pos.y + height * 0.55 + 16 * easeOut(progress)),
            2.3 * scale,
            yawQuat(yaw + age * 0.26),
            SKULL_LILAC,
            1 - progress * progress,
            true,
            1,
          ),
        );
      }
    },
  },
  // Grey stone: main, dark, light, darkest.
  STONE = [
    [118, 110, 104],
    [78, 70, 66],
    [170, 162, 152],
    [54, 48, 46],
  ];
/**
 * count stone spires burst from the ground at pos and stand for life frames: a tall one (2.1 × height) in the middle and the
 * others at seeded angles around it, radius × 0.75–1.25 out, leaning outward, 0.8–1.6 × height. Each spire is two spikes of
 * different greys and rises over 5 frames; the ones on the side toward the user (against dir) rise first, the middle one 4 frames
 * in. After 74% of life they all sink back into the ground.
 */
function stoneSpires(kit, pos, dir, radius, height, seed, life = 54, count = 7) {
  const ground = pos.clone().setY(0);
  kit.spawn(life, (progress, age) => {
    for (let i = 0; i < count; i++) {
      const angle = i ? kit.rnd(seed, i * 4) * TAU : 0,
        distance = i ? radius * (0.75 + 0.5 * kit.rnd(seed, i * 4 + 1)) : 0,
        spireHeight = i ? height * (0.8 + 0.8 * kit.rnd(seed, i * 4 + 2)) : height * 2.1,
        delay = i ? (1 + Math.cos(angle - Math.atan2(dir.z, dir.x))) * 1.5 : 4,
        rise = easeOut((age - delay) / 5) * (progress > 0.74 ? 1 - ease((progress - 0.74) / 0.26) : 1);
      if (rise <= 0) continue;
      const base = vec3(ground.x + Math.cos(angle) * distance, 0, ground.z + Math.sin(angle) * distance),
        tilt = vec3(Math.cos(angle) * (i ? 0.34 : 0), 1, Math.sin(angle) * (i ? 0.34 : 0)).normalize(),
        width = spireHeight * (i ? 0.3 : 0.2);
      (kit.spike(base, spireHeight * rise, width, STONE[i % 3], 1, {
        dir: tilt,
        yaw: angle + i,
      }),
        kit.spike(
          base
            .clone()
            .addScaledVector(tilt, spireHeight * rise * 0.02)
            .add(vec3(width * 0.3, 0, width * 0.2)),
          spireHeight * rise * 0.62,
          width * 0.9,
          STONE[(i + 1) % 3],
          1,
          {
            dir: tilt,
            yaw: angle + i + 0.8,
          },
        ));
    }
  });
}
// Stone Edge. A row of up to 16 stone spikes, 13 units apart, breaks out of the ground from the user's feet toward the target, its
// front moving 6 units a frame; each spike grows over the next 22 units of the front's travel, and they are taller toward the
// target. Until the first hit a ring pulses at the target's feet and five pebbles bounce around them. Each hit: a ring of stone
// spires around the target (8 on the first hit, 5 after), a burst of stone, a shock ring, dust and a flash. A miss (at most once
// every 20 frames) raises 5 smaller spires in front of the target. The row shrinks away over 14 frames after the end.
const STONE_EDGE = {
    frame(use, kit) {
      const fade = endProgress(use, kit, 14);
      if (fade >= 1) return;
      // (data is not used.)
      const user = use.f,
        target = use.t,
        data = use.data,
        userFeet = kit.feet(user).setY(0),
        targetFeet = kit.feet(target).setY(0),
        dir = aim(kit, user, target),
        side = perp(dir),
        distance = Math.hypot(target.x - user.x, target.y - user.y),
        front = use.age * 6;
      for (let i = 0, along = (user.radius || 12) + 8; along < distance - (target.radius || 12) * 0.6 && i < 16; i++, along += 13) {
        const rise = easeOut((front - along) / 22) * (1 - fade);
        if (rise <= 0) break;
        const spikeHeight = (11 + 9 * kit.rnd(use.seed, i)) * (0.7 + (0.5 * along) / distance),
          offset = kit.srnd(use.seed, i + 40) * 5;
        kit.spike(
          userFeet.clone().addScaledVector(dir, along).addScaledVector(side, offset),
          spikeHeight * rise,
          spikeHeight * 0.42,
          STONE[i % 3],
          1,
          {
            dir: vec3(dir.x * 0.3, 1, dir.z * 0.3).normalize(),
            yaw: i * 1.3,
          },
        );
      }
      if (use.live && !use.hits.length) {
        const phase = (use.age * 0.05) % 1;
        kit.ring(targetFeet.clone().setY(0.8), (target.radius || 12) * (0.6 + 1.2 * phase), 2.6, STONE[2], 0.7 * (1 - phase), false);
        for (let i = 0; i < 5; i++) {
          const angle = i * 1.3 + use.seed,
            bounce = Math.abs(Math.sin(use.age * 0.5 + i * 1.9)) * 5;
          kit.box(
            vec3(
              targetFeet.x + Math.cos(angle) * (target.radius || 12) * 1.1,
              1.5 + bounce,
              targetFeet.z + Math.sin(angle) * (target.radius || 12) * 1.1,
            ),
            2.4,
            STONE[i % 3],
            1,
            {
              yaw: i + use.age * 0.2,
            },
          );
        }
      }
    },
    hit(use, kit, hit) {
      const target = hit.t,
        feet = kit.feet(target),
        height = kit.H(target),
        dir = aim(kit, use.f, target),
        radius = (target.radius || 12) * 1.05,
        scale = sizeOf(kit, target);
      (stoneSpires(kit, feet, dir, radius, height, use.seed + hit.n * 91, 54, hit.n ? 5 : 8),
        kit.burst(feet.clone().setY(height * 0.5), 16, 3.6, STONE, 34, {
          size: 3.4 * scale,
          up: 1.1,
          grav: 0.2,
        }),
        kit.shock(feet.clone().setY(0.8), 6, 44 * scale, STONE[2], 18, 3.4, false),
        kit.puffs(feet.clone().setY(3), 6, 5.5 * scale, [150, 138, 120], 34, 14),
        kit.flash(kit.body(target), 16 * scale, [255, 226, 170], 6, 0.4));
    },
    miss(use, kit, hit) {
      const target = hit?.t || use.t,
        data = use.data;
      if (kit.frame - (data.missAt ?? -99) < 20) return;
      data.missAt = kit.frame;
      const dir = aim(kit, use.f, target),
        radius = target.radius || 12,
        pos = kit.feet(target).addScaledVector(dir, -(radius + 10));
      (stoneSpires(kit, pos, dir, radius * 0.7, kit.H(target) * 0.55, use.seed + 77, 40, 5),
        kit.puffs(pos.clone().setY(3), 4, 4.5, [150, 138, 120], 28, 10),
        kit.shock(pos.clone().setY(0.8), 5, 30, STONE[2], 16, 3, false));
    },
  },
  // Three whites of ice. Not used.
  ICE_WHITES = [
    [255, 255, 255],
    [206, 238, 255],
    [130, 214, 255],
  ],
  // Snow (white, pale blue, light blue, white) and ice (blue, light, near white, deep blue).
  SNOW = [
    [255, 255, 255],
    [226, 242, 255],
    [176, 216, 248],
    [255, 255, 255],
  ],
  ICE = [
    [96, 176, 244],
    [160, 220, 255],
    [226, 246, 255],
    [52, 116, 214],
  ],
  // Blizzard. It hides the 2D glow particles and all 2D lights. A stream of 66 snow cubes and thin streaks spirals from the user's
  // head toward the target's feet, dropping as it goes, and on 50 units past them. Around the target 52 cubes swirl up (the swirl
  // widens over 22 frames); at its feet a pale disc and a ring lie on the ground and 9 snow mounds pile up over 70 frames. Ice
  // builds on the target with the hits (full after 5): spikes around its feet and shards on its body, and above 0.55 a
  // translucent block around it. Each
  // hit: a small burst of snow, with a shock ring on every third hit. After the end the snow fades over 26 frames; the ice holds,
  // and if it got to 0.3 or more it shatters 40 frames later (a burst of ice and a shock ring) as it fades out (frames 40–50).
  BLIZZARD = {
    hideParticles: (particle) => particle.shape === 'glow',
    hideLights: () => true,
    frame(use, kit) {
      const frame = kit.frame,
        data = use.data,
        target = use.t,
        fade = Math.min(1, endProgress(use, kit, 26)),
        iceFade = endProgress(use, kit, 50);
      if (iceFade >= 1) return;
      const alpha = Math.min(1, use.age / 10) * (1 - fade),
        from = use.live ? (data.from = kit.head(use.f)) : data.from,
        centre = use.live ? (data.c = kit.feet(target)) : data.c;
      if (!from || !centre) return;
      const dir = vec3(centre.x - from.x, 0, centre.z - from.z),
        distance = dir.length() || 1;
      dir.multiplyScalar(1 / distance);
      const reach = distance + 50,
        side = perp(dir),
        radius = target.radius || 12,
        height = kit.H(target),
        swirlRadius = radius * 1.6 + 22,
        swirlHeight = height * 1.4 + 32,
        yaw = Math.atan2(-dir.z, dir.x),
        swirlGrow = easeOut(use.age / 22);
      // The stream: each flake loops from the head (travel 0) to reach (1), dropping and spiralling wider as it goes; every sixth
      // is a thin streak lying along the stream.
      if (fade < 1)
        for (let i = 0; i < 66; i++) {
          const speedJitter = kit.rnd(use.seed, i * 3),
            spreadJitter = kit.rnd(use.seed, i * 3 + 1),
            sizeJitter = kit.rnd(use.seed, i * 3 + 2),
            travel = (i / 66 + frame * 0.026 * (0.7 + 0.6 * speedJitter)) % 1,
            along = travel * reach,
            angle = i * 2.4 + frame * 0.13 + travel * 4,
            spread = (6 + 36 * travel) * (0.3 + 0.7 * spreadJitter),
            pos = vec3(
              from.x + dir.x * along + side.x * Math.cos(angle) * spread,
              Math.max(2, from.y * (1 - travel * 0.55) + 12 * travel + Math.sin(angle) * spread * 0.8),
              from.z + dir.z * along + side.z * Math.cos(angle) * spread,
            ),
            flakeAlpha = alpha * Math.min(1, 6 * travel) * Math.min(1, 5 * (1 - travel));
          i % 6 === 0
            ? kit.box(pos, [20 + 18 * sizeJitter, 1.7, 1.7], SNOW[2], flakeAlpha * 0.9, {
                yaw: yaw,
              })
            : kit.box(pos, (4.4 + 6.4 * sizeJitter) * (0.5 + 0.75 * travel), SNOW[i % 4], flakeAlpha, {
                yaw: angle,
                pitch: frame * 0.17 + i,
              });
        }
      // The swirl: cubes circle the target and climb to swirlHeight, closer in and smaller near the top, then start again.
      if (fade < 1)
        for (let i = 0; i < 52; i++) {
          const speedJitter = kit.rnd(use.seed, i * 3 + 500),
            heightJitter = kit.rnd(use.seed, i * 3 + 501),
            rise = (heightJitter * swirlHeight + frame * (0.7 + 0.8 * speedJitter)) % swirlHeight,
            riseShare = rise / swirlHeight,
            angle = i * 2.4 + frame * 0.17 * (0.7 + 0.5 * speedJitter),
            orbit = swirlRadius * (0.72 + 0.4 * speedJitter) * (1 - 0.45 * riseShare * riseShare) * swirlGrow;
          kit.box(
            vec3(centre.x + Math.cos(angle) * orbit, rise + 2, centre.z + Math.sin(angle) * orbit),
            (5.6 + 6.4 * heightJitter) * (1 - 0.3 * riseShare),
            SNOW[i % 4],
            alpha * (1 - 0.5 * riseShare * riseShare),
            {
              yaw: angle,
              pitch: i + frame * 0.08,
            },
          );
        }
      const ground = vec3(centre.x, 0.8, centre.z),
        pile = clamp01(use.age / 70) * (1 - fade);
      (kit.ring(ground, swirlRadius * 0.62, swirlRadius * 0.6, SNOW[1], 0.55 * alpha, false),
        kit.ring(ground, swirlRadius * (1.05 + 0.04 * Math.sin(frame * 0.2)), 3, SNOW[0], 0.8 * alpha, false));
      for (let i = 0; i < 9; i++) {
        const angle = i * 0.7 + kit.rnd(use.seed, i + 900) * 0.5,
          moundDistance = swirlRadius * (0.55 + 0.6 * kit.rnd(use.seed, i + 910)),
          moundSize = (7 + 7 * kit.rnd(use.seed, i + 920)) * (0.3 + 0.7 * pile);
        kit.ball(
          vec3(centre.x + Math.cos(angle) * moundDistance, moundSize * 0.18, centre.z + Math.sin(angle) * moundDistance),
          [moundSize, moundSize * 0.5, moundSize],
          i % 3 ? SNOW[0] : SNOW[1],
          alpha,
          {
            yaw: angle,
          },
        );
      }
      // data.iceV: how frozen the target is, easing 14% a frame toward hits / 5 while live and held after the end.
      const iceGoal = use.live ? clamp01(use.hits.length / 5) : data.iceV || 0;
      data.iceV = (data.iceV || 0) + (iceGoal - (data.iceV || 0)) * 0.14;
      const ice = data.iceV * (iceFade > 0.8 ? (1 - iceFade) / 0.2 : 1);
      if (ice > 0.03) {
        const feet = kit.feet(target),
          groundY = Math.max(0, target.z || 0);
        for (let i = 0; i < 8; i++) {
          const jitter = kit.rnd(use.seed, i + 700),
            angle = i * 0.785 + jitter * 0.5,
            spikeDir = vec3(Math.cos(angle) * 0.3, 1, Math.sin(angle) * 0.3).normalize(),
            length = height * (0.5 + 0.6 * jitter) * ice;
          kit.spike(
            vec3(feet.x + Math.cos(angle) * radius * 1.05, groundY, feet.z + Math.sin(angle) * radius * 1.05),
            length,
            length * 0.42 + 2,
            ICE[i % 3],
            1,
            {
              dir: spikeDir,
              yaw: angle,
            },
          );
        }
        for (let i = 0; i < 6; i++) {
          const jitter = kit.rnd(use.seed, i + 740),
            angle = i * 1.047 + 0.4 + jitter,
            boxY = groundY + height * (0.3 + 0.55 * kit.rnd(use.seed, i + 760));
          kit.box(
            vec3(feet.x + Math.cos(angle) * radius * 0.92, boxY, feet.z + Math.sin(angle) * radius * 0.92),
            (4 + 5 * jitter) * ice,
            i % 2 ? ICE[1] : ICE[2],
            1,
            {
              yaw: angle,
              pitch: 0.6,
              roll: 0.5 + i,
            },
          );
        }
        ice > 0.55 &&
          kit.box(
            vec3(feet.x, groundY + height * 0.5, feet.z),
            [radius * 2.2, height * 1.05, radius * 2.2],
            ICE[1],
            (0.3 * (ice - 0.55)) / 0.45,
            {
              yaw: 0.4,
            },
          );
      }
    },
    hit(use, kit, hit) {
      const target = hit.t,
        body = kit.body(target),
        scale = sizeOf(kit, target);
      (kit.burst(body, 5, 2.8, [SNOW[0], SNOW[1], ICE[1]], 20, {
        size: 3.6 * scale,
      }),
        hit.n % 3 === 0 && kit.shock(kit.feet(target).setY(0.9), 6, 34 * scale, ICE[1], 16, 3.4, false));
    },
    end(use, kit) {
      const target = use.t;
      if ((use.data.iceV || 0) < 0.3) return;
      // (bodyAtEnd is not used: the shatter takes the body where it is 40 frames later.)
      const bodyAtEnd = kit.body(target),
        scale = sizeOf(kit, target);
      after(kit, 40, () => {
        const body = kit.body(target);
        (kit.burst(body, 18, 3.6, [ICE[0], ICE[1], ICE[2]], 30, {
          size: 3.8 * scale,
          up: 0.8,
        }),
          kit.shock(kit.feet(target).setY(0.9), 6, 40 * scale, ICE[1], 18, 3.6, false));
      });
    },
  },
  // hideParticles filters: the 2D glow particles; and those plus the other additive glowing ones (glow set, add not false).
  isGlow = (particle) => particle.shape === 'glow',
  isGlowing = (particle) => particle.shape === 'glow' || (!!particle.glow && particle.add !== false),
  // Up and down (UP is the same as Y_AXIS).
  UP = new THREE.Vector3(0, 1, 0),
  DOWN = new THREE.Vector3(0, -1, 0),
  // The rotation that turns +z to dir (a unit vector).
  zAxisTo = (dir) => new THREE.Quaternion().setFromUnitVectors(Z_AXIS, dir);
/**
 * The hit burst most moves here use, sized by scale: two solid pops (main, light), a burst of cubes (main, light, dark; thrown
 * toward dir when given), a solid shock ring on the ground below and a flash. Close to arch.js impact; the sizes, colours and the
 * solid second pop differ.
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
// Brown earth: main, dark, light.
const DIRT = [
  [132, 106, 78],
  [96, 76, 56],
  [170, 146, 112],
];
/**
 * The ground bursting under pos, sized by scale: a ring of earth spikes (kit.spikes) that stands for 44 frames, two shock rings
 * 4 frames apart, dust and a burst of earth.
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
/**
 * Where the user's beam runs in 3D right now: { p0, p1 }, or null when there is none to see. A copy of arch.js segment (a live 2D
 * beam through kit.ray, else a guess from the move's own 2D visuals along the board line from the user's upper body to the
 * target's body; the def needs track) with one more case, tried before that guess: a beam that went off to the side. When 8 or
 * more particles are past the user's radius + 8 (clearance) and their mean direction is off the line to the target, it follows
 * them if at least 8 of them (and 60% or more) lie within 26 px of that direction, reaching past clearance + 24 and past the reach
 * along the target line. That beam starts 0.7 of the user's radius out, keeps its start's height, runs to that reach and is
 * marked wide: true.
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
    dirY = (toY - fromY) / distance,
    clearance = (user.radius || 12) + 8;
  let reach = 0,
    bigBlobs = 0;
  for (const blob of use.blobs)
    if (!(Math.max(blob.w, blob.h) < 34)) {
      for (const [cornerX, cornerY] of [
        [blob.x0, blob.y0],
        [blob.x1, blob.y0],
        [blob.x0, blob.y1],
        [blob.x1, blob.y1],
      ]) {
        const along = (cornerX - fromX) * dirX + (cornerY - fromY) * dirY;
        Math.abs(-(cornerX - fromX) * dirY + (cornerY - fromY) * dirX) < 34 && along > reach && (reach = along);
      }
      bigBlobs++;
    }
  let fastParts = 0,
    nearParts = 0,
    awayParts = 0,
    sumX = 0,
    sumY = 0;
  for (const part of use.parts) {
    const offsetX = part.x - fromX,
      offsetY = part.y - (part.z || 0) - fromY,
      along = offsetX * dirX + offsetY * dirY,
      across = Math.abs(-offsetX * dirY + offsetY * dirX);
    (Math.hypot(offsetX, offsetY) >= clearance && (awayParts++, (sumX += offsetX), (sumY += offsetY)),
      !(across > 30 || along < clearance) &&
        (nearParts++, Math.hypot(part.vx, part.vy) >= 2.4 && fastParts++, along > reach && (reach = along)));
  }
  // The beam that went off to the side (see above).
  if (awayParts >= 8) {
    const sumLength = Math.hypot(sumX, sumY) || 1,
      meanX = sumX / sumLength,
      meanY = sumY / sumLength;
    if (meanX * dirX + meanY * dirY < 0.99) {
      let sideReach = 0,
        sideCount = 0;
      for (const part of use.parts) {
        const offsetX = part.x - fromX,
          offsetY = part.y - (part.z || 0) - fromY,
          along = offsetX * meanX + offsetY * meanY;
        along >= clearance && Math.abs(-offsetX * meanY + offsetY * meanX) < 26 && (sideCount++, along > sideReach && (sideReach = along));
      }
      if (sideCount >= 8 && sideCount >= awayParts * 0.6 && sideReach > clearance + 24 && sideReach > reach) {
        const sideOffset = (user.radius || 12) * 0.7,
          sideStart = kit.lift(fromX + meanX * sideOffset, fromY + meanY * sideOffset);
        return {
          p0: sideStart,
          p1: vec3(sideStart.x + meanX * (sideReach - sideOffset), sideStart.y, sideStart.z + meanY * (sideReach - sideOffset)),
          wide: true,
        };
      }
    }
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
// Two unit vectors square to dir: side (dir × up; world x when dir is nearly vertical) and dir × side.
const sideAndUp = (dir) => {
  const side = vec3().crossVectors(dir, Y_AXIS);
  return (side.lengthSq() < 0.01 && side.set(1, 0, 0), side.normalize(), [side, vec3().crossVectors(dir, side)]);
};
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
// Crunch's colours, and its teeth: [forward (along dir), sideways, length] in units of the jaw's size.
const DARK = paletteOf('dark'),
  TOOTH = [250, 246, 232],
  TOOTH_SHADE = [226, 216, 196],
  GUM = [176, 36, 84],
  JAW = [70, 22, 70],
  TEETH = [
    [-0.8, -0.8, 1.3],
    [-0.8, 0, 0.9],
    [-0.8, 0.8, 1.3],
    [0.8, -0.8, 1],
    [0.8, 0.8, 1],
    [0, -0.9, 0.9],
    [0, 0.9, 0.9],
  ];
/**
 * Two jaws around centre facing along dir: each a dark slab with a thin gum slab on its inner face and seven teeth (three down
 * each side and one at the back middle) pointing at the other jaw. The jaws sit gap + toothLength above and below centre, so the
 * tips meet when gap is 0.
 */
function drawJaws(kit, centre, dir, size, toothLength, gap, alpha) {
  const side = perp(dir),
    yaw = Math.atan2(-dir.z, dir.x);
  for (const sign of [1, -1]) {
    const jawY = centre.y + sign * (gap + toothLength);
    (kit.box(vec3(centre.x, jawY + sign * size * 0.24, centre.z), [size * 2.1, size * 0.48, size * 2.3], JAW, alpha, {
      yaw: yaw,
    }),
      kit.box(vec3(centre.x, jawY + sign * size * 0.04, centre.z), [size * 1.9, size * 0.16, size * 2.1], GUM, alpha, {
        yaw: yaw,
      }));
    for (const [forward, sideways, lengthScale] of TEETH)
      kit.spike(
        vec3(
          centre.x + dir.x * forward * size + side.x * sideways * size,
          jawY,
          centre.z + dir.z * forward * size + side.z * sideways * size,
        ),
        toothLength * lengthScale,
        size * 0.5,
        sideways ? TOOTH : TOOTH_SHADE,
        alpha,
        {
          dir: sign > 0 ? DOWN : UP,
          yaw: yaw + 0.78,
        },
      );
  }
}
// Crunch. It hides the 2D glowing particles. Until the first hit, jaws snap open and shut in front of the user. Each hit: jaws
// around the target's body clamp shut in the first 20% of 28 frames (fading out over the last quarter), and 6 frames in an impact
// and a burst of tooth white.
const CRUNCH = {
    hideParticles: isGlowing,
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const user = use.f,
        pos = kit.front(user, 1.3),
        size = Math.max(5, (user.radius || 12) * 0.6),
        open = 0.5 + 0.5 * Math.sin(use.age * 0.7);
      drawJaws(kit, pos, kit.fwd(user), size, size * 0.8, size * 0.7 * open, Math.min(1, use.age / 5));
    },
    hit(use, kit, hit) {
      const target = hit.t,
        body = kit.body(target),
        height = kit.H(target),
        size = (target.radius || 12) * 1.1 + 3,
        toothLength = height * 0.4,
        dir = aim(kit, use.f, target),
        scale = sizeOf(kit, target);
      (kit.spawn(28, (progress) => {
        const bite = clamp01(progress / 0.2),
          gap = height * 0.5 * (1 - bite * bite * bite),
          alpha = Math.min(1, progress * 12) * (progress > 0.75 ? 1 - (progress - 0.75) / 0.25 : 1);
        drawJaws(kit, body, dir, size, toothLength, gap, alpha);
      }),
        after(kit, 6, () => {
          (impact(kit, body, DARK, 1.1 * scale, dir),
            kit.burst(body, 8, 3, [TOOTH, DARK[1]], 24, {
              size: 2.4 * scale,
            }));
        }));
    },
  },
  // Dark Pulse's colours.
  PULSE = {
    core: [26, 14, 40],
    mid: [74, 42, 104],
    rim: [176, 96, 236],
  };
/**
 * One frame of a dark pulse from from to to (skipped under 2 units long): a dark core bar in a faint additive sheath, and every 24
 * units a ring (core or mid by turns, with a thinner rim ring spinning the other way and a dark ball in it) that moves 4.2 units a
 * frame along it and grows toward the far end. A dark ball and a glow at from; a pulsing ball and a glow at to.
 */
function drawDarkPulse(kit, from, to, width, frame, alpha = 1) {
  const dir = to.clone().sub(from),
    length = dir.length();
  if (length < 2) return;
  dir.multiplyScalar(1 / length);
  const quat = zAxisTo(dir);
  (kit.bar(from, to, width * 0.7, PULSE.core, alpha), kit.bar(from, to, width * 1.1, PULSE.rim, 0.16 * alpha, true));
  for (let i = 0, count = Math.ceil(length / 24); i < count; i++) {
    const along = (i * 24 + frame * 4.2) % length,
      share = along / length,
      pos = from.clone().addScaledVector(dir, along),
      ringRadius = width * (1.7 + 1.5 * share);
    (fullCircle(kit, pos, roll(quat, frame * 0.2 + i), ringRadius, width * 0.8, i % 2 ? PULSE.core : PULSE.mid, alpha, false, 8),
      fullCircle(kit, pos, roll(quat, -frame * 0.2 + i), ringRadius * 0.62, width * 0.34, PULSE.rim, alpha, false, 8),
      kit.ball(pos, width * 0.8, PULSE.core, alpha, {
        yaw: frame * 0.3 + i,
      }));
  }
  (kit.ball(from, width * 1.1, PULSE.core, alpha, {
    yaw: frame * 0.2,
  }),
    kit.glow(from, width * 2.6, PULSE.rim, 0.4 * alpha),
    kit.ball(to, width * 1.5 * (0.85 + 0.15 * Math.sin(frame * 1.3)), PULSE.mid, alpha, {
      yaw: -frame * 0.3,
    }),
    kit.glow(to, width * 3, PULSE.rim, 0.45 * alpha));
}
/**
 * Where a pulse drawn in 2D as a train of big blobs has got to: { p0, p1 } like segment, or null. On the board line from the
 * user's upper body to the target's body, each big blob (34+ px) that the line passes through is a front; data.fronts keeps how
 * far along the line each visual (v) was first seen, and a front counts once it has moved 14 px or more past that. The furthest
 * such front this frame raises data.far, which never shrinks. The pulse runs from 0.7 of the user's radius out toward the
 * target's body, as far as data.far but not past 0.4 of the target's radius into it. null when no front counts this frame or the
 * pulse would be 2 px or shorter.
 */
function waveSegment(use, kit) {
  const data = use.data,
    user = use.f,
    target = use.t,
    fromX = user.x,
    fromY = user.y - (user.z || 0) - (user.bodyH || 30) * 0.6,
    toX = target.x,
    toY = target.y - (target.z || 0) - (target.bodyH || 30) * 0.5,
    distance = Math.hypot(toX - fromX, toY - fromY) || 1,
    dirX = (toX - fromX) / distance,
    dirY = (toY - fromY) / distance,
    fronts = (data.fronts ||= new Map());
  let reach = 0;
  for (const blob of use.blobs) {
    if (Math.max(blob.w, blob.h) < 34) continue;
    let minAcross = 1e9,
      maxAcross = -1e9,
      maxAlong = -1e9;
    for (const [cornerX, cornerY] of [
      [blob.x0, blob.y0],
      [blob.x1, blob.y0],
      [blob.x0, blob.y1],
      [blob.x1, blob.y1],
    ]) {
      const along = (cornerX - fromX) * dirX + (cornerY - fromY) * dirY,
        across = -(cornerX - fromX) * dirY + (cornerY - fromY) * dirX;
      (across < minAcross && (minAcross = across), across > maxAcross && (maxAcross = across), along > maxAlong && (maxAlong = along));
    }
    if (minAcross > 0 || maxAcross < 0) continue;
    let front = fronts.get(blob.v);
    (front ||
      fronts.set(
        blob.v,
        (front = {
          a0: maxAlong,
        }),
      ),
      !(maxAlong - front.a0 < 14) && maxAlong > reach && (reach = maxAlong));
  }
  if (!reach) return null;
  data.far = Math.max(data.far || 0, reach);
  const startOffset = (user.radius || 12) * 0.7,
    end = Math.min(data.far, distance - (target.radius || 12) * 0.4);
  if (end <= startOffset + 2) return null;
  const start = kit.lift(fromX + dirX * startOffset, fromY + dirY * startOffset);
  return {
    p0: start,
    p1: start.clone().lerp(kit.body(target), Math.min(1, (end - startOffset) / Math.max(1, distance - startOffset))),
  };
}
// Dark Pulse, laid over the user's beam (segment, else waveSegment; track is on). It hides the 2D glowing particles. Before the
// beam shows, a dark ball grows at the user's head over 20 frames with a tilted ring closing in on it. While it shows,
// drawDarkPulse draws it. A hit when the beam was not seen in the last 8 frames draws its own 12-frame pulse from the head to the
// target. Each hit: an impact (smaller after the first) and a ring that widens from the target over 12 frames. data.fired stops
// the charge; data.seen is the last frame the beam showed.
const DARK_PULSE = {
    track: true,
    hideParticles: isGlowing,
    frame(use, kit) {
      const beam = segment(use, kit) || waveSegment(use, kit),
        data = use.data,
        frame = kit.frame;
      if (!beam) {
        if (use.live && !data.fired) {
          const head = kit.head(use.f),
            charge = Math.min(1, use.age / 20);
          (kit.ball(head, 3 + 4 * charge, PULSE.core, 1, {
            yaw: frame * 0.2,
          }),
            fullCircle(
              kit,
              head,
              yawQuat(frame * 0.2).multiply(pitchQuat(1.1)),
              13 - 9 * ((frame * 0.07) % 1),
              1.8,
              PULSE.rim,
              0.9,
              true,
              8,
            ),
            kit.glow(head, 10, PULSE.rim, 0.35));
        }
        return;
      }
      ((data.fired = true), (data.seen = frame), drawDarkPulse(kit, beam.p0, beam.p1, 5, frame));
    },
    hit(use, kit, hit) {
      const data = use.data,
        user = use.f,
        target = hit.t,
        body = kit.body(target),
        dir = aim(kit, user, target),
        quat = facing(dir);
      (kit.frame - (data.seen ?? -99) < 8 ||
        ((data.fired = true),
        kit.spawn(12, (progress) => drawDarkPulse(kit, kit.head(user), kit.body(target), 5, kit.frame, 1 - progress * progress))),
        impact(kit, body, DARK, hit.n ? 0.7 : 1, dir),
        kit.spawn(12, (progress) =>
          fullCircle(
            kit,
            body,
            quat,
            6 + 26 * easeOut(progress),
            3.4 * (1 - progress) + 0.6,
            progress < 0.5 ? PULSE.core : PULSE.mid,
            1 - progress * progress,
            false,
            8,
          ),
        ));
    },
  },
  // The ice type's colours, and a deeper blue.
  ICE_TYPE = paletteOf('ice'),
  ICE_BLUE = [70, 150, 230];
/**
 * One frame of an ice beam from from to to (skipped under 2 units long): a light bar in a faint additive sheath; every 22 units a
 * ring (main or deep blue by turns) that moves 5 units a frame along it, with three ice spikes standing out of it; six ice shards
 * at to, pointing out and back, that change every 3 frames (seed picks them); and glows at both ends.
 */
function drawIceBeam(kit, from, to, width, frame, seed, alpha = 1) {
  const dir = to.clone().sub(from),
    length = dir.length();
  if (length < 2) return;
  dir.multiplyScalar(1 / length);
  const quat = zAxisTo(dir),
    [side, up] = sideAndUp(dir);
  (kit.bar(from, to, width * 0.62, ICE_TYPE[1], alpha), kit.bar(from, to, width * 1.2, ICE_TYPE[0], 0.32 * alpha, true));
  for (let i = 0, count = Math.ceil(length / 22); i < count; i++) {
    const along = (i * 22 + frame * 5) % length,
      pos = from.clone().addScaledVector(dir, along);
    fullCircle(kit, pos, roll(quat, frame * 0.15 + i), width * 1.2, width * 0.55, i % 2 ? ICE_TYPE[0] : ICE_BLUE, alpha, false, 6);
    for (let j = 0; j < 3; j++) {
      const angle = j * 2.094 + i + frame * 0.1,
        spikeDir = side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle));
      kit.spike(pos.clone().addScaledVector(spikeDir, width * 0.5), width * 1.7, width * 0.55, ICE_TYPE[1], alpha, {
        dir: spikeDir,
      });
    }
  }
  const tipSeed = seed + Math.floor(frame / 3) * 31;
  for (let i = 0; i < 6; i++) {
    const shardDir = vec3(kit.srnd(tipSeed, i * 3), kit.srnd(tipSeed, i * 3 + 1), kit.srnd(tipSeed, i * 3 + 2))
      .addScaledVector(dir, -0.4)
      .normalize();
    kit.spike(to, width * (1.8 + 1.6 * kit.rnd(tipSeed, i + 30)), width * 0.6, i % 2 ? ICE_TYPE[2] : ICE_TYPE[1], alpha, {
      dir: shardDir,
    });
  }
  (kit.glow(to, width * 2.4, ICE_TYPE[0], 0.4 * alpha), kit.glow(from, width * 1.8, ICE_TYPE[0], 0.35 * alpha));
}
// Ice Beam, laid over the user's beam (segment; track is on). It hides the 2D glow particles. Before the beam shows, five ice
// spikes grow out of the user's head over 20 frames, turning, with a glow. While it shows, drawIceBeam draws it, and every other
// frame an ice spike grows from the ground somewhere under it, stands and melts away over 40 frames. A hit when the beam was not
// seen in the last 8 frames draws its own 12-frame beam from the head to the target. Each hit: a burst of ice and a flash; at
// most once every 30 frames, a ring of ice spikes at the target's feet (50 frames) and a faint ice block around it (36 frames).
const ICE_BEAM = {
    track: true,
    hideParticles: isGlow,
    frame(use, kit) {
      const beam = segment(use, kit),
        data = use.data,
        frame = kit.frame;
      if (!beam) {
        if (use.live && !data.fired) {
          const head = kit.head(use.f),
            charge = Math.min(1, use.age / 20);
          for (let i = 0; i < 5; i++) {
            const angle = i * 1.257 + frame * 0.15,
              spikeDir = vec3(Math.cos(angle), 0.5 * Math.sin(angle * 2 + i), Math.sin(angle)).normalize();
            kit.spike(head, 3 + 6 * charge, 2.2, i % 2 ? ICE_TYPE[1] : ICE_TYPE[0], 1, {
              dir: spikeDir,
            });
          }
          kit.glow(head, 7 + 5 * charge, ICE_TYPE[0], 0.4);
        }
        return;
      }
      if (((data.fired = true), (data.seen = frame), drawIceBeam(kit, beam.p0, beam.p1, 4.6, frame, use.seed), frame % 2 === 0)) {
        const share = kit.rnd(use.seed + frame, 1),
          pos = beam.p0.clone().lerp(beam.p1, share).setY(0),
          height = 6 + 8 * kit.rnd(use.seed + frame, 2),
          color = [ICE_TYPE[1], ICE_TYPE[0], ICE_BLUE][frame % 3],
          tilt = vec3(kit.srnd(use.seed + frame, 3) * 0.3, 1, kit.srnd(use.seed + frame, 4) * 0.3).normalize();
        kit.spawn(40, (progress) =>
          kit.spike(pos, height * easeOut(progress * 6) * (progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1), height * 0.45, color, 1, {
            dir: tilt,
          }),
        );
      }
    },
    hit(use, kit, hit) {
      const data = use.data,
        user = use.f,
        target = hit.t,
        body = kit.body(target),
        radius = target.radius || 12,
        height = kit.H(target),
        frame = kit.frame;
      (frame - (data.seen ?? -99) < 8 ||
        ((data.fired = true),
        kit.spawn(12, (progress, age, seed) =>
          drawIceBeam(kit, kit.head(user), kit.body(target), 4.6, kit.frame, seed, 1 - progress * progress),
        )),
        kit.burst(body, 8, 3, [ICE_TYPE[0], ICE_TYPE[1], ICE_BLUE], 24, {
          size: 2.8,
        }),
        kit.flash(body, 14, ICE_TYPE[0], 6, 0.35),
        frame - (data.iceAt ?? -99) > 30 &&
          ((data.iceAt = frame),
          kit.spikes(kit.feet(target), 6, radius * 1.3, height * 0.8, [ICE_TYPE[1], ICE_TYPE[0], ICE_BLUE], 50, {
            lean: 1.1,
            ring: true,
          }),
          kit.spawn(36, (progress) => {
            const alpha = (progress < 0.12 ? progress / 0.12 : 1 - ease((progress - 0.5) / 0.5)) * 0.3,
              bodyNow = kit.body(target);
            kit.box(bodyNow, [radius * 2.1, height * 1.02, radius * 2.1], ICE_TYPE[0], alpha, {
              yaw: 0.4,
            });
          })));
    },
  },
  // Electric yellow: main, light, hot, dark.
  ELECTRIC = [
    [255, 214, 30],
    [255, 240, 120],
    [255, 255, 230],
    [220, 140, 0],
  ];
/** A lightning bolt from from to to: a yellow bolt and a thinner additive hot one on one path, a joint every 16 units (4 at least). */
function drawBolt(kit, from, to, width, seed, alpha = 1, jitter = 9) {
  const segments = Math.max(4, Math.round(from.distanceTo(to) / 16));
  (kit.bolt(from, to, width, ELECTRIC[0], alpha, seed, jitter, segments, false),
    kit.bolt(from, to, width * 0.42, ELECTRIC[2], alpha, seed, jitter, segments, true));
}
// count short bolts from pos out to seeded points radius away (seed picks them): electricity crackling around a body.
const crackle = (kit, pos, radius, seed, count = 3, width = 1.5, alpha = 1) => {
    for (let i = 0; i < count; i++) {
      const angle = kit.rnd(seed, i) * TAU;
      kit.bolt(
        pos,
        pos.clone().add(vec3(Math.cos(angle) * radius, kit.srnd(seed, i + 4) * radius, Math.sin(angle) * radius)),
        width,
        i % 2 ? ELECTRIC[1] : ELECTRIC[0],
        alpha,
        seed * 3 + i,
        radius * 0.3,
        4,
        false,
      );
    }
  },
  // Thunderbolt. It hides the 2D glowing particles and watches the move's 2D visuals (track) for a bolt from the sky: a tall blob
  // near the target in x whose bottom is near the target and whose top is 110 px above both fighters (data.skyAt is the last frame
  // one showed). While the move is live, bolts crackle around the user's body (new ones every 2 frames) and a small yellow ball
  // pulses over its head. Each hit: for 8 frames a bolt strikes the target's body from over the user's head, or from high above
  // the target if a sky bolt showed in the last 5 frames by the bolt's third frame; for 16 frames bolts crackle around the target;
  // and an impact. A heavy hit (one after the first that does over 1.4 times the first's damage, kept in data.d0) has a thicker
  // bolt and a bigger impact, and unless a sky bolt showed in the last 8 frames, a big bolt from the sky to the target's feet for
  // 10 frames and two shock rings 4 frames apart.
  THUNDERBOLT = {
    track: true,
    hideParticles: isGlowing,
    frame(use, kit) {
      const data = use.data,
        target = use.t,
        user = use.f;
      for (const blob of use.blobs)
        if (
          blob.h > 90 &&
          blob.h > blob.w * 1.2 &&
          Math.abs(blob.cx - target.x) < 50 &&
          blob.y1 > target.y - (target.z || 0) - (target.bodyH || 30) - 30 &&
          blob.y1 < target.y + 30 &&
          blob.y0 < Math.min(target.y, user.y) - 110
        ) {
          data.skyAt = kit.frame;
          break;
        }
      if (!use.live) return;
      // (caster is use.f again, the same fighter as user.)
      const caster = use.f,
        body = kit.body(caster),
        frame = kit.frame,
        radius = (caster.radius || 12) * 1.7,
        orbPos = kit.head(caster).add(vec3(0, 7, 0));
      (crackle(kit, body, radius, use.seed + Math.floor(frame / 2) * 7, 3, 1.5),
        kit.ball(orbPos, 2.6 + Math.sin(frame * 0.6), ELECTRIC[1], 1, {
          yaw: frame * 0.4,
        }),
        kit.glow(orbPos, 8, ELECTRIC[0], 0.4),
        kit.glow(body, radius * 1.3, ELECTRIC[0], 0.18));
    },
    hit(use, kit, hit) {
      const data = use.data,
        user = use.f,
        target = hit.t,
        body = kit.body(target),
        scale = sizeOf(kit, target),
        seed = use.seed + hit.n * 71,
        heavy = hit.n > 0 && hit.d > (data.d0 || 1e9) * 1.4;
      // The first hit's damage is the yardstick for heavy; the sky point is 280 up over the target, off to the side by the seed.
      hit.n || (data.d0 = hit.d);
      const skyPos = kit.feet(target).add(vec3(kit.srnd(seed, 7) * 36, 280, kit.srnd(seed, 8) * 26));
      let fromSky = false;
      if (
        (kit.spawn(8, (progress, age) => {
          !fromSky && age < 3 && kit.frame - (data.skyAt ?? -99) < 5 && (fromSky = true);
          const from = fromSky ? skyPos : kit.head(user).add(vec3(0, 7, 0)),
            boltSeed = seed + Math.floor(age / 2) * 13,
            alpha = 1 - progress * progress * progress;
          (drawBolt(kit, from, body, heavy ? 4.4 : 3.2, boltSeed, alpha, fromSky ? 14 : 9),
            kit.bolt(from, body, 1.6, ELECTRIC[1], alpha, boltSeed + 5, 16, 7, false));
        }),
        kit.spawn(16, (progress, age) => {
          age % 2 === 0 && crackle(kit, body, (target.radius || 12) * 1.7, seed + age, 3, 1.6, 1 - progress);
        }),
        impact(kit, body, ELECTRIC, (heavy ? 1.3 : 0.75) * scale),
        heavy && !(kit.frame - (data.skyAt ?? -99) < 8))
      ) {
        const ground = kit.feet(target).setY(0),
          cloud = ground.clone().add(vec3(kit.srnd(seed, 1) * 40, 280, kit.srnd(seed, 2) * 30));
        kit.spawn(10, (progress, age) => drawBolt(kit, cloud, ground, 5, seed + Math.floor(age / 2) * 17, 1 - progress * progress, 16));
        for (let i = 0; i < 2; i++) after(kit, i * 4, () => kit.shock(ground.clone().setY(0.8), 8, 56 * scale, ELECTRIC[1], 18, 4, false));
      }
    },
  },
  DRAGON = paletteOf('dragon'),
  // Three claw tips in front of the fighter (1.25 of its radius out, 3 up), side by side, pointing forward and down: the middle one
  // light and longest.
  drawClawTips = (kit, fighter, palette, length = 8) => {
    const pos = kit.front(fighter, 1.25),
      forward = kit.fwd(fighter),
      side = perp(forward),
      radius = fighter.radius || 12,
      clawDir = vec3(forward.x, -0.45, forward.z).normalize();
    for (let i = -1; i <= 1; i++)
      kit.spike(
        pos
          .clone()
          .addScaledVector(side, i * radius * 0.42)
          .add(vec3(0, 3, 0)),
        length * (i ? 0.85 : 1),
        length * 0.34,
        i ? palette[0] : palette[1],
        1,
        {
          dir: clawDir,
        },
      );
  },
  // Dragon Claw. It hides the 2D glowing particles. While the move is live, three claw tips flex in front of the user with a glow.
  // Each hit: three claw slashes on the near side of the target, swept from the other side on every second hit, and 3 frames
  // later an impact.
  DRAGON_CLAW = {
    hideParticles: isGlowing,
    frame(use, kit) {
      use.live && (drawClawTips(kit, use.f, DRAGON, 8 + 2 * Math.sin(use.age * 0.5)), kit.glow(kit.front(use.f, 1.3), 8, DRAGON[0], 0.35));
    },
    hit(use, kit, hit) {
      const target = hit.t,
        dir = aim(kit, use.f, target),
        contact = kit.body(target).addScaledVector(dir, -(target.radius || 12) * 0.7),
        scale = sizeOf(kit, target),
        mirrored = hit.n % 2;
      (clawMarks(
        kit,
        contact,
        dir,
        kit.H(target) * 0.6,
        DRAGON,
        (mirrored ? 2.3 : 0.75) + kit.srnd(use.seed, hit.n) * 0.25,
        3,
        16,
        mirrored ? -0.5 : 0.5,
      ),
        after(kit, 3, () => impact(kit, contact, DRAGON, 0.8 * scale, dir)));
    },
  },
  // Outrage's colours (violet, orange, yellow, purple), and indigo.
  RAGE = [
    [112, 80, 255],
    [255, 96, 28],
    [255, 176, 46],
    [176, 60, 255],
  ],
  RAGE_INDIGO = [56, 30, 170],
  // Outrage. It hides the 2D glowing particles, the big pixel particles (pxpuff, pxball, px and soft over size 3) and all 2D
  // lights. While the move is live: 22 cubes rise around the user like flames (indigo and violet low, purple and orange in the
  // middle, yellow at the top), seven spikes flicker around its feet and a ring lies under it; while it moves fast (userMotion
  // hot) it drops two cubes a frame behind it that shrink over 14 frames. Each hit: three claw slashes on the target's near side
  // at a new angle each time (orange on every second hit, violet otherwise), and 2 frames later an impact, a burst of cubes that
  // floats up and a ring of spikes at the target's feet.
  OUTRAGE = {
    hideParticles: (particle) =>
      particle.shape === 'glow' ||
      (!!particle.glow && particle.add !== false) ||
      ((particle.shape === 'pxpuff' || particle.shape === 'pxball' || particle.shape === 'px' || particle.shape === 'soft') &&
        Math.max(particle.size || 0, particle.size1 || 0) > 3),
    hideLights: () => true,
    frame(use, kit) {
      const motion = userMotion(use, kit);
      if (!use.live) return;
      const user = use.f,
        frame = kit.frame,
        body = kit.body(user),
        height = kit.H(user),
        radius = user.radius || 12,
        groundY = Math.max(0, user.z || 0),
        alpha = Math.min(1, use.age / 6),
        flameHeight = height * 1.7;
      for (let i = 0; i < 22; i++) {
        const jitter = kit.rnd(use.seed, i),
          rise = (use.age * (1.7 + 1.2 * jitter) + jitter * flameHeight) % flameHeight,
          riseShare = rise / flameHeight,
          angle = i * 0.52 + frame * 0.21,
          orbit = radius * (1.45 - 0.7 * riseShare);
        kit.box(
          vec3(body.x + Math.cos(angle) * orbit, groundY + rise, body.z + Math.sin(angle) * orbit),
          5.6 * (1 - 0.55 * riseShare),
          riseShare < 0.3 ? (i % 2 ? RAGE_INDIGO : RAGE[0]) : riseShare < 0.65 ? (i % 2 ? RAGE[3] : RAGE[1]) : RAGE[2],
          alpha,
          {
            yaw: angle,
            pitch: frame * 0.2,
          },
        );
      }
      for (let i = 0; i < 7; i++) {
        const angle = i * 0.9 - frame * 0.06,
          spikeHeight = height * (0.35 + 0.45 * kit.rnd(Math.floor(frame / 3) + i * 13, 1)) * alpha;
        kit.spike(
          vec3(body.x + Math.cos(angle) * radius * 1.5, groundY, body.z + Math.sin(angle) * radius * 1.5),
          spikeHeight,
          5.5,
          i % 3 === 0 ? RAGE[1] : i % 3 === 1 ? RAGE[0] : RAGE[3],
          1,
          {
            yaw: angle,
            dir: vec3(Math.cos(angle) * 0.25, 1, Math.sin(angle) * 0.25).normalize(),
          },
        );
      }
      if (
        (kit.ring(vec3(body.x, groundY + 0.9, body.z), radius * (1.7 + 0.15 * Math.sin(frame * 0.4)), 3, RAGE[0], 0.9 * alpha, false),
        motion.hot)
      )
        for (let i = 0; i < 2; i++) {
          const pos = body
              .clone()
              .addScaledVector(motion.dir, -radius)
              .add(vec3(kit.srnd(frame, i) * radius, kit.srnd(frame, i + 5) * height * 0.35, kit.srnd(frame, i + 9) * radius)),
            color = RAGE[(frame + i) % 4],
            size = 4.5 + 3 * kit.rnd(frame, i + 3);
          kit.spawn(14, (progress) =>
            kit.box(pos, size * (1 - progress), color, 1 - progress * progress, {
              yaw: progress * 3 + i,
            }),
          );
        }
    },
    hit(use, kit, hit) {
      const target = hit.t,
        dir = aim(kit, use.f, target),
        contact = kit.body(target).addScaledVector(dir, -(target.radius || 12) * 0.7),
        scale = sizeOf(kit, target),
        mirrored = hit.n % 2,
        palette = mirrored ? [RAGE[1], RAGE[2], [255, 240, 200], RAGE[0]] : [RAGE[0], RAGE[3], [236, 228, 255], RAGE[1]];
      (clawMarks(kit, contact, dir, kit.H(target) * 0.9, palette, hit.n * 1.9 + 0.6, 3, 18, mirrored ? -0.5 : 0.5),
        after(kit, 2, () => {
          (impact(kit, contact, palette, 1.1 * scale, dir),
            kit.burst(contact, 9, 3, [RAGE[1], RAGE[2], RAGE[0]], 26, {
              size: 3.4 * scale,
              up: 1.2,
              grav: -0.02,
            }),
            kit.spikes(
              kit.feet(target),
              5,
              (target.radius || 12) * 1.5,
              kit.H(target) * 0.8,
              mirrored ? [RAGE[1], RAGE[2], RAGE[3]] : [RAGE[0], RAGE[3], RAGE[1]],
              20,
              {
                ring: true,
                lean: 1.2,
                wide: 0.4,
              },
            ));
        }));
    },
  },
  /**
   * Builds a rushing body attack, for moves where the 2D user dashes at the target. While the move is live: while the user is
   * not moving fast and has not hit, eight cubes spiral in to its body and a ring closes in at its feet (unless opts.gather is
   * false); opts.aura(use, kit, body, motion, palette, alpha) draws more every frame. While it moves fast (userMotion hot): three
   * spinning rings ahead of its body like a wedge (unless opts.wedge is false; opts.wide scales them), six speed lines behind
   * it, and either a shrinking box afterimage of its body (opts.ghost true) or two cubes dropped behind. Once it has hit, a step
   * away from the target is backing off and draws none of that (unless opts.wedge is false). Each hit: an impact on the target's
   * near side (scaled by opts.size, 1.5), a ring that widens and moves on from there over 12 frames (unless opts.wave is false),
   * a groundBurst at the target's feet if opts.slam, then opts.onHit(use, kit, hit, palette, contact, dir). opts also: colors or
   * type (the palette), hideP (the hideParticles filter; otherwise isGlowing, or isGlow with keepHalo) and noLights (hide all 2D
   * lights).
   */
  rush = (opts = {}) => ({
    hideParticles: opts.hideP || (opts.keepHalo ? isGlow : isGlowing),
    hideLights: opts.noLights ? () => true : null,
    frame(use, kit) {
      const motion = userMotion(use, kit);
      if (!use.live) return;
      if (opts.wedge !== false && use.hits.length) {
        const toTarget = aim(kit, use.f, use.t);
        motion.dir.dot(toTarget) < 0 && ((motion.back = motion.hot), (motion.dir = toTarget));
      }
      const user = use.f,
        palette = opts.colors || paletteOf(opts.type),
        frame = kit.frame,
        body = kit.body(user),
        height = kit.H(user),
        radius = user.radius || 12,
        alpha = Math.min(1, use.age / 6),
        dir = motion.dir,
        side = perp(dir);
      if (!motion.hot && !use.hits.length && opts.gather !== false) {
        for (let i = 0; i < 8; i++) {
          const angle = i * 0.785 + frame * 0.22,
            distance = radius * (2.8 - 1.9 * ((frame * 0.06 + i * 0.13) % 1));
          kit.box(
            vec3(
              body.x + Math.cos(angle) * distance,
              body.y + Math.sin(angle * 1.3 + i) * height * 0.3,
              body.z + Math.sin(angle) * distance,
            ),
            2.8,
            palette[i % 3],
            alpha,
            {
              yaw: angle,
              pitch: frame * 0.1,
            },
          );
        }
        const phase = (use.age * 0.06) % 1;
        kit.ring(kit.feet(user).setY(0.8), radius * (2.2 - 1.2 * phase), 2.6, palette[1], 0.8 * alpha * phase, false);
      }
      if ((opts.aura && opts.aura(use, kit, body, motion, palette, alpha), motion.hot && !motion.back)) {
        if (opts.wedge !== false) {
          const quat = zAxisTo(dir),
            wedgeRadius = Math.max(radius, height * 0.5) * (opts.wide || 1);
          for (let i = 0; i < 3; i++)
            fullCircle(
              kit,
              body.clone().addScaledVector(dir, radius * (0.8 + i * 0.8)),
              roll(quat, frame * 0.3 * (i % 2 ? 1 : -1)),
              wedgeRadius * (1.1 - i * 0.32),
              3.4 - i * 0.5,
              [palette[0], palette[1], palette[3]][i],
              alpha,
              false,
              8,
            );
        }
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
        if (opts.ghost === true) {
          const pos = body.clone(),
            color = palette[frame % 2 ? 0 : 1];
          kit.spawn(10, (progress) =>
            kit.box(
              pos,
              [radius * 1.1 * (1 - progress), height * 0.6 * (1 - progress), radius * 1.1 * (1 - progress)],
              color,
              0.4 * (1 - progress),
            ),
          );
        } else
          for (let i = 0; i < 2; i++) {
            const pos = body
                .clone()
                .addScaledVector(dir, -radius)
                .add(
                  vec3(
                    kit.srnd(frame, i + 50) * radius * 0.8,
                    kit.srnd(frame, i + 55) * height * 0.3,
                    kit.srnd(frame, i + 59) * radius * 0.8,
                  ),
                ),
              color = palette[(frame + i) % 2 ? 0 : 3],
              size = 3.6 + 2.6 * kit.rnd(frame, i + 53);
            kit.spawn(12, (progress) =>
              kit.box(pos, size * (1 - progress), color, 1 - progress * progress, {
                yaw: progress * 3 + i,
              }),
            );
          }
      }
    },
    hit(use, kit, hit) {
      const palette = opts.colors || paletteOf(opts.type),
        target = hit.t,
        dir = aim(kit, use.f, target),
        contact = kit.body(target).addScaledVector(dir, -(target.radius || 12) * 0.7),
        scale = (opts.size || 1.5) * sizeOf(kit, target);
      if ((impact(kit, contact, palette, scale, dir), opts.wave !== false)) {
        const quat = zAxisTo(dir);
        kit.spawn(12, (progress) =>
          fullCircle(
            kit,
            contact.clone().addScaledVector(dir, 14 * progress),
            quat,
            (8 + 22 * easeOut(progress)) * Math.sqrt(scale),
            3.4 * (1 - progress) + 0.6,
            palette[1],
            1 - progress * progress,
            false,
            8,
          ),
        );
      }
      (opts.slam && groundBurst(kit, kit.feet(target), scale * 0.75), opts.onHit && opts.onHit(use, kit, hit, palette, contact, dir));
    },
  }),
  // Giga Impact's orange: main, light, hot, dark.
  GIGA = [
    [255, 150, 70],
    [255, 210, 150],
    [255, 250, 230],
    [200, 80, 30],
  ],
  // Giga Impact: a rush in orange (impact scale 2, wedge 1.25 wide) that slams the ground (groundBurst). Each hit also sends three
  // big shock rings out from the target's feet, 2, 6 and 10 frames later, and a dark pop at the contact point.
  GIGA_IMPACT = rush({
    colors: GIGA,
    size: 2,
    slam: true,
    wide: 1.25,
    onHit(use, kit, hit, palette, contact, dir) {
      const ground = kit.feet(hit.t).setY(0.8);
      for (let i = 0; i < 3; i++) after(kit, 2 + i * 4, () => kit.shock(ground, 10, 70, palette[i % 2], 22, 5, false));
      kit.pop(contact, 16, palette[3], 14, false);
    },
  }),
  // The steel type's colours, and a darker grey.
  STEEL = paletteOf('steel'),
  STEEL_DARK = [96, 108, 128],
  // Heavy Slam. While the move is live, six steel plates circle the user's body, bobbing. While it is in the air (over 4 up), a
  // dark shadow and a spinning steel ring (wider the higher it is) lie on the ground under it, and while it falls five lines point
  // up from around the top of its body. Each hit: a big steel impact and a groundBurst, three flat rings that widen on the ground
  // 3 frames apart, and a burst of steel.
  HEAVY_SLAM = {
    frame(use, kit) {
      const motion = userMotion(use, kit);
      if (!use.live) return;
      const user = use.f,
        frame = kit.frame,
        body = kit.body(user),
        height = kit.H(user),
        radius = user.radius || 12,
        airHeight = Math.max(0, user.z || 0),
        alpha = Math.min(1, use.age / 6);
      for (let i = 0; i < 6; i++) {
        const angle = (i * TAU) / 6 + frame * 0.1;
        kit.box(
          vec3(
            body.x + Math.cos(angle) * radius * 1.55,
            body.y + Math.sin(frame * 0.15 + i) * height * 0.2,
            body.z + Math.sin(angle) * radius * 1.55,
          ),
          [radius * 0.75, height * 0.36, 1.8],
          i % 2 ? STEEL[0] : STEEL_DARK,
          alpha,
          {
            yaw: -angle + Math.PI / 2,
          },
        );
      }
      if (airHeight > 4) {
        const shadow = vec3(user.x, 0.8, user.y);
        if (
          (kit.ring(shadow, radius * 1.3, radius * 1.2, [16, 16, 22], 0.4, false),
          fullCircle(
            kit,
            shadow.clone().setY(1.6),
            yawQuat(frame * 0.1).multiply(LAY_FLAT),
            radius * (1.5 + airHeight * 0.03),
            2.6,
            STEEL[1],
            0.95,
            false,
            10,
          ),
          motion.vy < -0.5)
        )
          for (let i = 0; i < 5; i++) {
            const angle = i * 1.257 + frame,
              pos = vec3(body.x + Math.cos(angle) * radius, body.y + height * 0.5, body.z + Math.sin(angle) * radius);
            kit.bar(pos, pos.clone().add(vec3(0, 16 + 14 * kit.rnd(frame, i), 0)), 1.6, STEEL[1], 0.85);
          }
      }
    },
    hit(use, kit, hit) {
      const target = hit.t,
        ground = kit.feet(target).setY(0),
        body = kit.body(target),
        scale = sizeOf(kit, target);
      (impact(kit, body, [STEEL[0], STEEL[1], STEEL[2], STEEL_DARK], 1.5 * scale), groundBurst(kit, ground, 1.5 * scale));
      for (let i = 0; i < 3; i++)
        after(kit, i * 3, () =>
          kit.spawn(16, (progress) =>
            fullCircle(
              kit,
              ground.clone().setY(2 + 2 * i),
              yawQuat(i * 0.4).multiply(LAY_FLAT),
              (10 + (52 + i * 12) * easeOut(progress)) * scale,
              5 * (1 - progress) + 1,
              i % 2 ? STEEL_DARK : STEEL[0],
              1 - progress * progress,
              false,
              8,
            ),
          ),
        );
      kit.burst(body, 10, 3.6, [STEEL[0], STEEL[1], STEEL_DARK], 30, {
        size: 3.4 * scale,
        up: 0.9,
      });
    },
  },
  // count cubes (colors by turns) that climb around centre from the user's ground level to 1.5 times its height, closing in and
  // shrinking as they rise, then start again.
  swirlUp = (kit, use, centre, colors, count = 12, size = 3.6, alpha = 1) => {
    const user = use.f,
      frame = kit.frame,
      height = kit.H(user),
      radius = user.radius || 12,
      groundY = Math.max(0, user.z || 0),
      top = height * 1.5;
    for (let i = 0; i < count; i++) {
      const jitter = kit.rnd(use.seed, i),
        rise = (use.age * (1.6 + jitter) + jitter * top) % top,
        angle = i * 0.52 + frame * 0.21,
        orbit = radius * (1.3 - (0.55 * rise) / top);
      kit.box(
        vec3(centre.x + Math.cos(angle) * orbit, groundY + rise, centre.z + Math.sin(angle) * orbit),
        size * (1 - (0.6 * rise) / top),
        colors[i % colors.length],
        alpha,
        {
          yaw: angle,
          pitch: frame * 0.2,
        },
      );
    }
  },
  // Iron Head's greys (main, steel, light steel, dark), and the gold of its sparks.
  IRON = [[120, 134, 158], STEEL[0], STEEL[1], [66, 76, 96]],
  SPARK_GOLD = [
    [255, 214, 90],
    [255, 240, 170],
  ],
  // Iron Head: a rush in steel greys (impact scale 1.4) that hides all 2D lights and the 2D glowing particles and streaks. While
  // the move is live, a steel horn (two turning spikes) points from the user's head along its motion, with two rings around it
  // spinning opposite ways. Each hit also throws eight spikes out from the contact point over 14 frames, pushes two rings on from
  // it 3 frames apart, and adds a burst of gold sparks and a shock ring at the target's feet. (ghost: false is the same as leaving
  // it out: the trail is the two cubes.)
  IRON_HEAD = rush({
    colors: IRON,
    size: 1.4,
    noLights: true,
    ghost: false,
    hideP: (particle) => isGlowing(particle) || particle.shape === 'streak',
    aura(use, kit, body, motion, palette, alpha) {
      const user = use.f,
        head = kit.head(user),
        radius = user.radius || 12,
        frame = kit.frame,
        tip = head.clone().addScaledVector(motion.dir, radius * 0.55),
        quat = zAxisTo(motion.dir);
      (kit.spike(tip, radius * 1.5, radius * 0.95, palette[0], alpha, {
        dir: motion.dir,
        yaw: frame * 0.4,
      }),
        kit.spike(tip.clone().addScaledVector(motion.dir, radius * 0.5), radius * 1.25, radius * 0.55, palette[2], alpha, {
          dir: motion.dir,
          yaw: frame * 0.4 + 0.78,
        }),
        fullCircle(kit, tip, roll(quat, frame * 0.3), radius * 0.8, 3.4, palette[3], alpha, false, 8),
        fullCircle(
          kit,
          tip.clone().addScaledVector(motion.dir, -radius * 0.3),
          roll(quat, -frame * 0.3),
          radius * 0.95,
          2.6,
          palette[1],
          alpha,
          false,
          8,
        ));
    },
    onHit(use, kit, hit, palette, contact, dir) {
      const seed = use.seed + hit.n * 17,
        shardDirs = [],
        scale = sizeOf(kit, hit.t),
        quat = zAxisTo(dir);
      for (let i = 0; i < 8; i++)
        shardDirs.push(
          vec3(kit.srnd(seed, i * 3), kit.srnd(seed, i * 3 + 1) * 0.8 + 0.2, kit.srnd(seed, i * 3 + 2))
            .addScaledVector(dir, 0.3)
            .normalize(),
        );
      kit.spawn(14, (progress) => {
        shardDirs.forEach((shardDir, index) =>
          kit.spike(
            contact.clone().addScaledVector(shardDir, (5 + 20 * easeOut(progress)) * scale),
            (20 * (1 - progress) + 4) * scale,
            5 * scale,
            index % 3 === 0 ? palette[2] : index % 3 === 1 ? palette[0] : palette[3],
            1,
            {
              dir: shardDir,
            },
          ),
        );
      });
      for (let i = 0; i < 2; i++)
        after(kit, i * 3, () =>
          kit.spawn(13, (progress) =>
            fullCircle(
              kit,
              contact.clone().addScaledVector(dir, 8 * progress),
              quat,
              (7 + 24 * easeOut(progress)) * scale,
              4.4 * (1 - progress) + 0.8,
              i ? palette[1] : palette[3],
              1 - progress * progress,
              false,
              8,
            ),
          ),
        );
      (kit.burst(contact, 12, 3.8, SPARK_GOLD, 18, {
        size: 2.2,
        up: 0.8,
      }),
        kit.shock(kit.feet(hit.t).setY(0.9), 6, 40 * scale, palette[0], 16, 4, false));
    },
  }),
  FIRE = paletteOf('fire'),
  FLAME_YELLOW = [255, 220, 90],
  // Flare Blitz: a rush in fire colours (impact scale 1.8) that hides only the 2D glow particles (its own hideParticles replaces
  // rush's). While the move is live, 14 flame cubes climb around the user, and while it runs a tail of six cubes trails behind its
  // body. Each hit also raises a ring of seven fire spikes at the target's feet and a burst that floats up.
  FLARE_BLITZ = {
    ...rush({
      type: 'fire',
      size: 1.8,
      aura(use, kit, body, motion, palette, alpha) {
        if ((swirlUp(kit, use, body, [palette[0], palette[1], palette[3], FLAME_YELLOW], 14, 4.2, alpha), motion.hot)) {
          const radius = use.f.radius || 12,
            frame = kit.frame;
          for (let i = 0; i < 6; i++)
            kit.box(
              body
                .clone()
                .addScaledVector(motion.dir, -(radius + i * 7))
                .add(vec3(0, Math.sin(frame * 0.6 + i) * 4, 0)),
              6.4 - i * 0.8,
              palette[(i + frame) % 2],
              0.95,
              {
                yaw: i + frame * 0.3,
                pitch: frame * 0.2,
              },
            );
        }
      },
      onHit(use, kit, hit, palette, contact) {
        const target = hit.t;
        (kit.spikes(kit.feet(target), 7, (target.radius || 12) * 1.5, kit.H(target) * 0.9, [palette[0], palette[1], FLAME_YELLOW], 28, {
          lean: 1.2,
          ring: true,
        }),
          kit.burst(contact, 14, 3.4, [palette[0], palette[1], palette[3]], 30, {
            size: 3.4,
            up: 1.4,
            grav: -0.03,
          }));
      },
    }),
    hideParticles: isGlow,
  },
  // Quick Attack's yellow: main, light, hot, dark.
  QUICK = [
    [255, 204, 50],
    [255, 234, 150],
    [255, 250, 214],
    [226, 146, 24],
  ],
  // Quick Attack: a rush in yellow (impact scale 0.9; no wedge, gather or wave) that hides all 2D lights. Until the user first
  // moves fast, a ring closes in at its feet (before the first hit); when it does, a shock ring and dust kick up there (data.off).
  // While it runs, five speed bars trail behind its body (three shorter ones after a hit), with hot lines on some. Each hit also
  // cuts a three-layer streak through the contact point at a new angle each time (18 frames), floats a star up from it and sends
  // a shock ring out from the target's feet.
  QUICK_ATTACK = rush({
    colors: QUICK,
    size: 0.9,
    wedge: false,
    gather: false,
    wave: false,
    noLights: true,
    ghost: false,
    aura(use, kit, body, motion, palette) {
      const user = use.f,
        radius = user.radius || 12,
        height = kit.H(user),
        frame = kit.frame,
        data = use.data;
      if (!motion.hot) {
        if (use.live && !use.hits.length && !data.off) {
          const feet = kit.feet(user).setY(0.9),
            phase = (use.age * 0.1) % 1;
          kit.ring(feet, radius * (2.2 - 1.3 * phase), 3, palette[0], 0.9 * phase, false);
        }
        return;
      }
      if (!data.off) {
        data.off = true;
        const feet = kit.feet(user).setY(0.9);
        (kit.shock(feet, 5, 34, palette[0], 14, 4, false), kit.puffs(feet.clone().setY(3), 4, 4.5, [190, 170, 136], 24, 10));
      }
      const side = perp(motion.dir);
      for (let i = use.hits.length ? 1 : 0, stop = use.hits.length ? 4 : 5, lengthScale = use.hits.length ? 0.45 : 1; i < stop; i++) {
        const start = body
            .clone()
            .addScaledVector(side, (i - 2) * radius * 0.45)
            .add(vec3(0, kit.srnd(frame, i) * height * 0.32, 0))
            .addScaledVector(motion.dir, -radius * 0.5),
          tail = start.clone().addScaledVector(motion.dir, -(50 + 30 * kit.rnd(frame, i + 7)) * lengthScale);
        (kit.bar(start, tail, 3.4, i % 2 ? palette[0] : palette[3], 1),
          i % 2 === 0 && kit.bar(start.clone().add(vec3(0, 1.6, 0)), tail.clone().add(vec3(0, 1.6, 0)), 1.4, palette[2], 1));
      }
    },
    onHit(use, kit, hit, palette, contact) {
      const scale = sizeOf(kit, hit.t),
        angle = hit.n * 2.4 + kit.rnd(use.seed, hit.n) * 1.2,
        slashDir = vec3(Math.cos(angle), 0.3 * Math.sin(hit.n * 1.7 + 1), Math.sin(angle)).normalize(),
        from = contact.clone().addScaledVector(slashDir, -50 * scale),
        to = contact.clone().addScaledVector(slashDir, 50 * scale),
        layerOffset = vec3(0, -2, 0);
      kit.spawn(18, (progress) => {
        const head = from.clone().lerp(to, easeOut(progress * 3)),
          tail = from.clone().lerp(to, easeOut(Math.max(0, progress * 2 - 1))),
          width = 6.5 * scale * (1 - progress * progress);
        width < 0.4 ||
          (kit.bar(tail.clone().add(layerOffset), head.clone().add(layerOffset), width, palette[3], 1),
          kit.bar(tail, head, width, palette[0], 1),
          kit.bar(tail.clone().sub(layerOffset), head.clone().sub(layerOffset), width * 0.4, palette[2], 1));
      });
      const quat = show(slashDir.clone().setY(0).normalize());
      (kit.spawn(18, (progress, age) =>
        kit.voxels(
          'star',
          contact.clone().add(vec3(0, 8 + 12 * easeOut(progress), 0)),
          (2.4 + 1.4 * easeOut(progress * 3)) * scale,
          roll(quat, age * 0.2),
          progress < 0.5 ? palette[0] : palette[3],
          1 - progress * progress * progress,
          false,
          1.2,
        ),
      ),
        kit.shock(kit.feet(hit.t).setY(0.9), 5, 30 * scale, palette[0], 14, 3.4, false));
    },
  }),
  // The flying type's colours (used by Brave Bird), and Acrobatics' sky blue: main, light, white, dark.
  FLYING = paletteOf('flying'),
  SKY = [
    [96, 156, 240],
    [170, 212, 255],
    [255, 255, 255],
    [52, 100, 206],
  ],
  // Acrobatics: a rush in sky blue (impact scale 1.1; no wedge or gather) that hides all 2D lights. While the user runs or is in
  // the air (over 6 up), wings of three flat arcs on each side sweep back from its body and flap. Each hit also cuts one slash
  // through the contact point and throws a burst; from the third hit on, a second, bigger slash the other way, two shock rings,
  // dust and a groundBurst at the target's feet.
  ACROBATICS = rush({
    colors: SKY,
    size: 1.1,
    wedge: false,
    gather: false,
    noLights: true,
    ghost: false,
    aura(use, kit, body, motion, palette, alpha) {
      const user = use.f,
        radius = user.radius || 12,
        frame = kit.frame;
      if (!motion.hot && !((user.z || 0) > 6)) return;
      const heading = Math.atan2(motion.dir.z, motion.dir.x),
        flap = 0.25 * Math.sin(frame * 0.8),
        wingRadius = radius * 2.5;
      for (const sign of [1, -1])
        (kit.arc(
          body,
          LAY_FLAT,
          wingRadius,
          heading + sign * (0.8 + flap),
          heading + sign * (2.5 + flap),
          5.4,
          palette[0],
          alpha,
          false,
          8,
        ),
          kit.arc(
            body,
            LAY_FLAT,
            wingRadius * 1.22,
            heading + sign * (1 + flap),
            heading + sign * (2.6 + flap),
            2.6,
            palette[2],
            alpha,
            false,
            7,
          ),
          kit.arc(
            body,
            LAY_FLAT,
            wingRadius * 0.74,
            heading + sign * (1 + flap),
            heading + sign * (2.3 + flap),
            3.4,
            palette[3],
            alpha,
            false,
            6,
          ));
    },
    onHit(use, kit, hit, palette, contact, dir) {
      const target = hit.t,
        slashSize = kit.H(target) * 0.8;
      if (
        (clawMarks(kit, contact, dir, slashSize, [palette[0], palette[2]], hit.n * 2.1 + 0.5, 1, 14, 0.45),
        hit.n >= 2 && clawMarks(kit, contact, dir, slashSize * 1.25, [palette[3], palette[2]], hit.n * 2.1 + 2.1, 1, 18, -0.45),
        kit.burst(contact, 8, 3.2, [palette[0], palette[1], palette[3]], 22, {
          size: 3,
        }),
        hit.n >= 2)
      ) {
        const ground = kit.feet(target).setY(0.9);
        for (let i = 0; i < 2; i++) after(kit, i * 4, () => kit.shock(ground, 8, 50 + 10 * i, i ? palette[3] : palette[0], 20, 4.4, false));
        (kit.puffs(ground.clone().setY(3), 6, 5, [190, 180, 160], 30, 16), groundBurst(kit, ground, 0.8));
      }
    },
  }),
  // Air Slash's blue (the same as SKY).
  AIR = [
    [96, 156, 240],
    [170, 212, 255],
    [255, 255, 255],
    [52, 100, 206],
  ];
/**
 * An air blade at pos flying along dir: a crescent of four arcs bulging toward dir (main with a thin white edge, then a dark and a
 * light one trailing behind), in a plane turned about dir by tilt (radians). Blades bigger than 10 trail three wind lines.
 */
function drawAirBlade(kit, pos, dir, size, alpha = 1, tilt = 0.6) {
  const quat = new THREE.Quaternion().setFromUnitVectors(X_AXIS, dir).multiply(pitchQuat(tilt)),
    centre = pos.clone().addScaledVector(dir, -size);
  if (
    (kit.arc(centre, quat, size, -1.2, 1.2, size * 0.56, AIR[0], alpha, false, 9),
    kit.arc(centre, quat, size * 1.14, -1.1, 1.1, size * 0.17, AIR[2], alpha, false, 9),
    kit.arc(centre.clone().addScaledVector(dir, -size * 0.34), quat, size, -1, 1, size * 0.4, AIR[3], alpha, false, 8),
    kit.arc(centre.clone().addScaledVector(dir, -size * 0.7), quat, size, -0.85, 0.85, size * 0.26, AIR[1], 0.8 * alpha, false, 7),
    size > 10)
  )
    for (let i = -1; i <= 1; i++) {
      const start = pos
        .clone()
        .addScaledVector(dir, -size * 1.1)
        .add(vec3(0, i * size * 0.45, 0));
      kit.bar(start, start.clone().addScaledVector(dir, -size * (1.3 + 0.5 * Math.abs(i))), 2.2, AIR[1], 0.9 * alpha);
    }
}
// Air Slash, laid over the move's 2D blades (track is on). It hides the 2D glow particles and all 2D lights. Each round or long
// blob (trackOrbs, round 0.25) is drawn as an air blade: spinning in place while it charges, flying along its own step (else
// toward the target) once it flies. When no blob flies, up to five 2D crescent particles away from the user stand in, along their
// velocity; failing that, the middle of the young particles away from the user, moving the way it moved (data.pp, pdir, ppos).
// Before anything shows, a small blade spins in front of the user. Each hit: if no blade was seen in the last 12 frames, one
// flies the last 70 units in over 6 frames; then a slash, a burst and a shock ring. A miss (unless a blade flew in the last 12
// frames; at most once every 20 frames) sends a blade past the target's side.
const AIR_SLASH = {
    track: true,
    hideParticles: isGlow,
    hideLights: () => true,
    frame(use, kit) {
      const frame = kit.frame,
        data = use.data,
        user = use.f,
        orbs = trackOrbs(use, kit, {
          round: 0.25,
        }),
        toTarget = aim(kit, user, use.t);
      for (const orb of orbs)
        if (orb.fly) {
          data.sawFly = frame;
          const speed = Math.hypot(orb.s.dx || 0, orb.s.dy || 0);
          drawAirBlade(
            kit,
            orb.p,
            speed > 0.5 ? vec3(orb.s.dx / speed, 0, orb.s.dy / speed) : toTarget,
            25,
            1,
            0.4 + ((orb.s.x0 | 0) % 3) * 0.35,
          );
        } else drawAirBlade(kit, orb.p, vec3(Math.cos(frame * 0.4), 0, Math.sin(frame * 0.4)), 10 + 2 * Math.sin(frame * 0.3), 1);
      if (!orbs.some((orb) => orb.fly) && use.live) {
        const isAway = (particle) =>
            Math.hypot(particle.x - user.x, particle.y - (particle.z || 0) - (user.y - (user.bodyH || 30) * 0.5)) >
            (user.radius || 12) + 16,
          crescents = use.parts.filter((part) => part.shape === 'crescent' && isAway(part)).slice(0, 5);
        if (crescents.length)
          ((data.sawFly = frame),
            (data.flew = true),
            crescents.forEach((crescent, index) => {
              const speed = Math.hypot(crescent.vx, crescent.vy);
              drawAirBlade(
                kit,
                kit.lift(crescent.x, crescent.y - (crescent.z || 0)),
                speed > 0.3 ? vec3(crescent.vx / speed, 0, crescent.vy / speed) : toTarget,
                23,
                1,
                0.4 + (index % 3) * 0.35,
              );
            }));
        else {
          let count = 0,
            centreX = 0,
            centreY = 0,
            sumVx = 0,
            sumVy = 0;
          for (const part of use.parts)
            part.t <= 2 &&
              part.shape !== 'ring' &&
              isAway(part) &&
              (count++, (centreX += part.x), (centreY += part.y - (part.z || 0)), (sumVx += part.vx), (sumVy += part.vy));
          if (count >= 2)
            if (((centreX /= count), (centreY /= count), !data.pp || Math.hypot(centreX - data.pp.x, centreY - data.pp.y) < 70)) {
              const stepX = data.pp ? centreX - data.pp.x : sumVx,
                stepY = data.pp ? centreY - data.pp.y : sumVy,
                step = Math.hypot(stepX, stepY);
              (step > 0.5 && (data.pdir = vec3(stepX / step, 0, stepY / step)),
                (data.pp = {
                  x: centreX,
                  y: centreY,
                }));
              const pos = kit.lift(centreX, centreY);
              ((data.ppos = data.ppos ? data.ppos.lerp(pos, 0.6) : pos),
                (data.sawFly = frame),
                (data.flew = true),
                drawAirBlade(kit, data.ppos, data.pdir || toTarget, 25, 1, 0.55));
            } else data.pp = data.ppos = null;
        }
      }
      if (!orbs.length && use.live && !use.hits.length && !data.flew) {
        const pos = kit.front(user, 1.3);
        drawAirBlade(kit, pos, vec3(Math.cos(frame * 0.4), 0, Math.sin(frame * 0.4)), 7 + 2 * Math.sin(frame * 0.3), 1);
      }
    },
    hit(use, kit, hit) {
      const target = hit.t,
        body = kit.body(target),
        dir = aim(kit, use.f, target),
        data = use.data,
        frame = kit.frame,
        tilt = 0.4 + (hit.n % 3) * 0.35,
        scale = sizeOf(kit, target);
      if (!(frame - (data.sawFly ?? -99) < 12)) {
        const from = body.clone().addScaledVector(dir, -70);
        kit.spawn(6, (progress) => drawAirBlade(kit, from.clone().lerp(body, progress), dir, 25, 1, tilt));
      }
      (clawMarks(
        kit,
        body.clone().addScaledVector(dir, -(target.radius || 12) * 0.6),
        dir,
        kit.H(target) * 0.8,
        [AIR[0], AIR[2], AIR[2]],
        hit.n * 1.3 + 0.4,
        1,
        14,
        0.4,
      ),
        kit.burst(body, 8, 3.2, [AIR[0], AIR[1], AIR[3]], 22, {
          size: 3 * scale,
          dir: dir,
          spread: 0.8,
        }),
        kit.shock(kit.feet(target).setY(0.9), 5, 30 * scale, AIR[0], 14, 3.2, false));
    },
    miss(use, kit, hit) {
      const target = hit?.t || use.t,
        data = use.data;
      if (kit.frame - (data.sawFly ?? -99) < 12 || kit.frame - (data.missAt ?? -99) < 20) return;
      data.missAt = kit.frame;
      const dir = aim(kit, use.f, target),
        side = perp(dir),
        passPoint = kit.body(target).addScaledVector(side, (target.radius || 12) * 1.8 + 8),
        from = passPoint.clone().addScaledVector(dir, -70),
        to = passPoint.clone().addScaledVector(dir, 60);
      kit.spawn(12, (progress) =>
        drawAirBlade(kit, from.clone().lerp(to, progress), dir, 25, progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1, 0.55),
      );
    },
  },
  WATER = paletteOf('water');
/**
 * One frame of a water jet from from to to (skipped under 2 units long): a main bar with a wide flat dark bar and a tall narrow
 * light one through it; cubes every 7 units flowing along at 6 units a frame, swirling around it; rings every 30 units (light or
 * foam by turns) moving the same way; at to, a ball with seven splash cubes around it (new ones every 2 frames, picked by seed)
 * and a glow.
 */
function drawWaterJet(kit, from, to, width, frame, seed, alpha = 1) {
  const dir = to.clone().sub(from),
    length = dir.length();
  if (length < 2) return;
  dir.multiplyScalar(1 / length);
  const quat = zAxisTo(dir),
    [side, up] = sideAndUp(dir);
  (kit.bar(from, to, width, WATER[0], alpha),
    kit.bar(from, to, width * 1.06, WATER[3], alpha, false, width * 0.5),
    kit.bar(from, to, width * 0.5, WATER[1], alpha, false, width * 1.06));
  for (let i = 0, count = Math.ceil(length / 7); i < count; i++) {
    const along = (i * 7 + frame * 6) % length,
      angle = i * 2.4 + frame * 0.25,
      spread = width * (0.5 + 0.2 * Math.sin(i));
    kit.box(
      from
        .clone()
        .addScaledVector(dir, along)
        .addScaledVector(side, Math.cos(angle) * spread)
        .addScaledVector(up, Math.sin(angle) * spread),
      width * (0.45 + 0.4 * kit.rnd(seed, i)),
      i % 3 ? WATER[1] : WATER[3],
      alpha,
      {
        yaw: i,
        pitch: frame * 0.2,
      },
    );
  }
  for (let i = 0, count = Math.ceil(length / 30); i < count; i++) {
    const along = (i * 30 + frame * 6) % length;
    fullCircle(
      kit,
      from.clone().addScaledVector(dir, along),
      roll(quat, i),
      width * 1.25,
      width * 0.42,
      i % 2 ? WATER[1] : FOAM,
      alpha,
      false,
      8,
    );
  }
  kit.ball(to, width * 1.15, WATER[1], alpha, {
    yaw: frame * 0.3,
  });
  const splashSeed = seed + Math.floor(frame / 2) * 13;
  for (let i = 0; i < 7; i++)
    kit.box(
      to
        .clone()
        .add(
          vec3(
            kit.srnd(splashSeed, i * 3) * width * 2.2,
            kit.srnd(splashSeed, i * 3 + 1) * width * 2.2,
            kit.srnd(splashSeed, i * 3 + 2) * width * 2.2,
          ),
        ),
      width * 0.5,
      i % 2 ? WATER[2] : WATER[1],
      alpha,
      {
        yaw: i,
      },
    );
  kit.glow(to, width * 2, WATER[0], 0.3 * alpha);
}
// Hydro Pump, laid over the user's beam (segment; track is on). It hides the 2D glow particles. Before the beam shows, a water
// ball grows at the user's head over 20 frames with five cubes spiralling in. While it shows, drawWaterJet draws it. A hit when
// the beam was not seen in the last 8 frames draws its own 12-frame jet from the head to the target. Each hit: a burst of water
// and a shock ring at the target's feet, and on every second hit a pop.
const HYDRO_PUMP = {
    track: true,
    hideParticles: isGlow,
    frame(use, kit) {
      const beam = segment(use, kit),
        data = use.data,
        frame = kit.frame;
      if (!beam) {
        if (use.live && !data.fired) {
          const head = kit.head(use.f),
            charge = Math.min(1, use.age / 20);
          kit.ball(head, 3 + 4 * charge, WATER[0], 1, {
            yaw: frame * 0.2,
          });
          for (let i = 0; i < 5; i++) {
            const angle = i * 1.257 + frame * 0.25,
              distance = 13 - 8 * ((frame * 0.06 + i * 0.2) % 1);
            kit.box(
              head.clone().add(vec3(Math.cos(angle) * distance, Math.sin(angle * 1.3) * distance * 0.6, Math.sin(angle) * distance)),
              2.2,
              WATER[1],
              1,
              {
                yaw: angle,
              },
            );
          }
        }
        return;
      }
      ((data.fired = true), (data.seen = frame), drawWaterJet(kit, beam.p0, beam.p1, 9, frame, use.seed));
    },
    hit(use, kit, hit) {
      const data = use.data,
        user = use.f,
        target = hit.t,
        body = kit.body(target);
      (kit.frame - (data.seen ?? -99) < 8 ||
        ((data.fired = true),
        kit.spawn(12, (progress, age, seed) =>
          drawWaterJet(kit, kit.head(user), kit.body(target), 9, kit.frame, seed, 1 - progress * progress),
        )),
        kit.burst(body, 9, 3.2, [WATER[0], WATER[1], WATER[2]], 28, {
          size: 3,
          up: 1,
        }),
        kit.shock(kit.feet(target).setY(0.8), 5, 34, WATER[1], 16, 3.2, false),
        hit.n % 2 === 0 && kit.pop(body, 9, WATER[0], 9, false));
    },
  },
  // Sludge purple (main, dark, darkest), slime green (main, dark, light, darkest) and the poison type's colours.
  SLUDGE = [
    [150, 66, 186],
    [112, 44, 146],
    [70, 26, 96],
  ],
  SLIME = [
    [150, 220, 50],
    [70, 140, 30],
    [200, 250, 110],
    [40, 90, 24],
  ],
  POISON = paletteOf('poison'),
  // Sludge Wave: a ring of sludge spreading from the user, following the 2D wave (track is on). It hides the 2D glow particles.
  // Each frame the wave's radius is read from the 2D visuals: half the width of the widest blob over 44 px whose centre is within
  // 60 px (in x) of the wave's centre, leaving out the full-screen layer; else the mean distance from the centre of the young
  // particles in the air (1.5 frames old or less, over 4 up), if there are 5 or more, they lie on a ring (spread under 6 + 8% of
  // the mean), and the mean is over 16 and not more than 12 below the last radius. When a radius is first found, the centre is
  // fixed at the user's feet (data.c); data.R keeps the largest radius and data.at the frame. Until then, while live, cubes rise
  // around the user and a ring widens at its feet. After that drawSludgeRing draws it at data.R, still spreading 2.5 a frame and
  // sinking over 14 frames once the 2D wave is no longer found. Each hit: if no wave was found, one 18-frame ring spreads from the
  // user's feet to 30 past the target (only once); then a sludge splash on the target.
  SLUDGE_WAVE = {
    track: true,
    hideParticles: isGlow,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame;
      let waveRadius = 0;
      // isScreenWide: a blob as wide as the board plus 100 and starting off its left edge, shaped like the board (a full-screen
      // layer, not the wave).
      const boardWidth = kit.b?.W || 0,
        boardHeight = kit.b?.H || 0,
        isScreenWide = (blob) => Math.abs(blob.w - blob.h - (boardWidth - boardHeight)) < 3 && blob.w > boardWidth + 100 && blob.x0 < -60;
      for (const blob of use.blobs)
        blob.w > 44 &&
          !isScreenWide(blob) &&
          Math.abs(blob.cx - (data.c ? data.c.x : user.x)) < 60 &&
          blob.w / 2 > waveRadius &&
          (waveRadius = blob.w / 2);
      if (!(waveRadius > 0)) {
        const centreX = data.c ? data.c.x : user.x,
          centreY = data.c ? data.c.z : user.y;
        let count = 0,
          sum = 0,
          sumSquares = 0;
        for (const part of use.parts)
          if (part.t <= 1.5 && (part.z || 0) > 4) {
            const distance = Math.hypot(part.x - centreX, part.y - centreY);
            (count++, (sum += distance), (sumSquares += distance * distance));
          }
        if (count >= 5) {
          const mean = sum / count,
            spread = Math.sqrt(Math.max(0, sumSquares / count - mean * mean));
          mean > 16 && spread < 6 + mean * 0.08 && mean >= (data.R || 0) - 12 && (waveRadius = mean);
        }
      }
      if (
        (waveRadius > 0 && (data.c || (data.c = kit.feet(user).setY(0)), (data.R = Math.max(data.R || 0, waveRadius)), (data.at = frame)),
        !data.c)
      ) {
        if (use.live) {
          const body = kit.body(user),
            height = kit.H(user),
            phase = (use.age * 0.05) % 1;
          for (let i = 0; i < 8; i++) {
            const angle = i * 0.785 + frame * 0.15,
              rise = (use.age * 1.2 + i * 9) % (height * 1.3);
            kit.box(
              vec3(body.x + Math.cos(angle) * 10, Math.max(0, user.z || 0) + rise, body.z + Math.sin(angle) * 10),
              3.2,
              i % 3 ? SLUDGE[i % 2] : SLIME[0],
              1,
              {
                yaw: angle,
              },
            );
          }
          kit.ring(kit.feet(user).setY(0.8), 8 + 14 * phase, 3, SLIME[0], 0.8 * (1 - phase), false);
        }
        return;
      }
      const fade = (frame - data.at) / 14;
      fade >= 1 || drawSludgeRing(kit, data.c, data.R + Math.max(0, frame - data.at) * 2.5, 1 - Math.max(0, fade), frame);
    },
    hit(use, kit, hit) {
      const data = use.data;
      if (!data.c && !data.sent) {
        data.sent = true;
        const feet = kit.feet(use.f).setY(0),
          reach = Math.hypot(hit.t.x - use.f.x, hit.t.y - use.f.y) + 30;
        kit.spawn(18, (progress) => drawSludgeRing(kit, feet, 12 + reach * easeOut(progress), 1 - progress * progress, kit.frame));
      }
      sludgeSplash(kit, hit.t);
    },
  };
/**
 * A ring wall of sludge on the ground around centre: 14–44 segments (one per 3.6 units of radius or so), each a purple wall box
 * with a green crest on top just outside it and a dark lower box just inside, and a green bubble bobbing over every third one.
 * The wall is 17 ± 6 tall, waving with frame and lower while radius is under 30. alpha scales the height (and the bubbles'
 * alpha), so the ring sinks rather than fades.
 */
function drawSludgeRing(kit, centre, radius, alpha, frame) {
  const count = Math.max(14, Math.min(44, Math.round(radius * 0.28))),
    segmentLength = (radius * TAU) / count;
  for (let i = 0; i < count; i++) {
    const angle = (i * TAU) / count + 0.2,
      outX = Math.cos(angle),
      outZ = Math.sin(angle),
      waveHeight = (17 + 6 * Math.sin(i * 1.7 + frame * 0.3)) * alpha * Math.min(1, radius / 30),
      x = centre.x + outX * radius,
      z = centre.z + outZ * radius;
    (kit.box(vec3(x, waveHeight / 2, z), [7, waveHeight, segmentLength * 1.08], i % 2 ? SLUDGE[0] : SLUDGE[1], 1, {
      yaw: -angle,
    }),
      kit.box(vec3(x + outX * 3, waveHeight + 1.6, z + outZ * 3), [6, 3.4, segmentLength * 0.9], SLIME[0], 1, {
        yaw: -angle,
      }),
      kit.box(vec3(x - outX * 8, waveHeight * 0.3, z - outZ * 8), [10, waveHeight * 0.6, segmentLength * 1.04], SLUDGE[2], 0.95, {
        yaw: -angle,
      }),
      i % 3 === 0 &&
        kit.ball(vec3(x - outX * 2, waveHeight + 5 + 3 * Math.sin(frame * 0.4 + i), z - outZ * 2), 2.8, SLIME[i % 2 ? 0 : 2], alpha));
  }
}
/** Sludge hitting target: a solid purple pop, a burst of green and purple, poison smoke and a shock ring at its feet. */
function sludgeSplash(kit, target) {
  const body = kit.body(target),
    scale = sizeOf(kit, target);
  (kit.pop(body, 9 * scale, SLUDGE[0], 10, false),
    kit.burst(body, 14, 3, [SLIME[0], SLUDGE[0], SLUDGE[1]], 30, {
      size: 3.2 * scale,
    }),
    kit.puffs(body, 4, 4 * scale, POISON[0], 30, 8, 0.5),
    kit.shock(kit.feet(target).setY(0.8), 5, 34 * scale, SLIME[2], 16, 3.2, false));
}
// Bone (main, light, white, dark) and the tan of the swing and impact.
const BONE = [
    [244, 236, 208],
    [255, 250, 232],
    [255, 255, 255],
    [128, 108, 80],
  ],
  TAN = [
    [214, 176, 110],
    [240, 214, 160],
    [255, 240, 204],
    [156, 116, 66],
  ];
/**
 * A bone of length along dir, centred on centre: a light shaft over a dark one just below it, and at each end two knobs side by
 * side (light over dark). (up is not used.)
 */
function drawBone(kit, centre, dir, length, thickness, alpha = 1) {
  const endA = centre.clone().addScaledVector(dir, -length / 2),
    endB = centre.clone().addScaledVector(dir, length / 2),
    [side, up] = sideAndUp(dir),
    shadeOffset = vec3(0, -thickness * 0.35, 0);
  (kit.bar(endA.clone().add(shadeOffset), endB.clone().add(shadeOffset), thickness * 1.1, BONE[3], alpha),
    kit.bar(endA, endB, thickness, BONE[0], alpha));
  for (const end of [endA, endB])
    for (const sign of [-1, 1]) {
      const knob = end.clone().addScaledVector(side, sign * thickness * 0.75);
      (kit.ball(knob.clone().add(shadeOffset), thickness * 0.95, BONE[3], alpha), kit.ball(knob, thickness * 0.9, BONE[1], alpha));
    }
}
// Bone Rush. It hides the 2D glowing particles, the 2D stars and all 2D lights. While the move is live: before the first hit a
// bone spins flat over the user's head with a faint ring around it; after that, unless it swung in the last 12 frames, the bone
// is held up in front of the user, leaning toward the target. Each hit: the bone swings across the target's near side over 12
// frames (the other way on every second hit) with tan arcs trailing both ends, and 3 frames in an impact and a burst of chips.
const BONE_RUSH = {
    hideParticles: (particle) => isGlowing(particle) || particle.shape === 'star',
    hideLights: () => true,
    frame(use, kit) {
      if (!use.live) return;
      const user = use.f,
        frame = kit.frame,
        height = kit.H(user),
        alpha = Math.min(1, use.age / 5),
        boneLength = Math.max(22, height * 0.95),
        thickness = Math.max(3, boneLength * 0.13);
      if (!use.hits.length) {
        const pos = kit.feet(user).add(vec3(0, height + 7, 0)),
          angle = frame * 0.5;
        (drawBone(kit, pos, vec3(Math.cos(angle), 0.12 * Math.sin(angle * 0.5), Math.sin(angle)).normalize(), boneLength, thickness, alpha),
          kit.ring(pos, boneLength * 0.5, 1.6, BONE[0], 0.5 * alpha, false));
        return;
      }
      if (frame - (use.data.swing ?? -99) > 12) {
        const dir = aim(kit, user, use.t),
          pos = kit.front(user, 1.4).add(vec3(0, 3, 0));
        drawBone(kit, pos, vec3(dir.x * 0.5, 0.8, dir.z * 0.5).normalize(), boneLength * 0.8, thickness, alpha);
      }
    },
    hit(use, kit, hit) {
      const target = hit.t,
        dir = aim(kit, use.f, target),
        contact = kit.body(target).addScaledVector(dir, -(target.radius || 12) * 0.8),
        scale = sizeOf(kit, target),
        sign = hit.n % 2 ? -1 : 1,
        boneLength = Math.max(30, kit.H(target) * 1.25),
        thickness = Math.max(3.6, boneLength * 0.13),
        quat = show(dir),
        arcRadius = boneLength * 0.5;
      ((use.data.swing = kit.frame),
        kit.spawn(12, (progress) => {
          const angle = sign * (-1.9 + 3.8 * easeOut(progress * 1.4)) + 1.571,
            alpha = progress > 0.7 ? 1 - (progress - 0.7) / 0.3 : 1,
            boneDir = vec3(Math.cos(angle), Math.sin(angle), 0).applyQuaternion(quat);
          drawBone(kit, contact, boneDir, boneLength, thickness, alpha);
          const arcFrom = Math.min(angle - sign * 1.2, angle),
            arcTo = Math.max(angle - sign * 1.2, angle);
          (kit.arc(contact, quat, arcRadius, arcFrom, arcTo, 4.4, TAN[0], alpha, false, 7),
            kit.arc(contact, quat, arcRadius, arcFrom + Math.PI, arcTo + Math.PI, 4.4, TAN[3], alpha, false, 7));
        }),
        after(kit, 3, () => {
          (impact(kit, contact, TAN, 0.8 * scale, dir),
            kit.burst(contact, 8, 3.2, [BONE[0], BONE[3], TAN[0]], 24, {
              size: 2.8 * scale,
            }));
        }));
    },
  },
  // Seed Bomb's colours: the seed's red brown, sprout green, pale green, dark brown.
  SEED = [
    [176, 60, 50],
    [120, 190, 70],
    [226, 250, 170],
    [110, 36, 34],
  ];
/** A seed at pos: a tall round seed with a flat dark band around it and a green sprout leaning out of its top, turning with frame. */
function drawSeed(kit, pos, size, frame, alpha = 1) {
  (kit.ball(pos, [size, size * 1.2, size], SEED[0], alpha, {
    yaw: frame * 0.3,
  }),
    kit.box(pos, [size * 1.45, size * 0.5, size * 1.45], SEED[3], alpha, {
      yaw: frame * 0.3,
    }),
    kit.spike(pos.clone().add(vec3(0, size * 0.9, 0)), size * 1.1, size * 0.6, SEED[1], alpha, {
      dir: vec3(0.3, 1, 0.1).normalize(),
      yaw: frame * 0.3,
    }));
}
// Seed Bomb, laid over the move's 2D seeds (trackOrbs with small, merged blobs and up to 4 charging; track is on). It hides the
// 2D glow particles and all 2D lights. Each seed blob is drawn as a seed (smaller while it charges); a flying one drops a green
// cube every other frame that shrinks over 10 frames. Before anything shows, four small seeds circle in front of the user. Each
// hit: if no seed was seen flying in the last 14 frames, one drops in from above and behind over 5 frames; then a pop, a burst,
// a shock ring and green sprouts at the target's feet (three small ones, eight tall ones from the fourth hit). The effects grow
// with each hit up to the fifth.
const SEED_BOMB = {
    track: true,
    hideLights: () => true,
    hideParticles: isGlow,
    frame(use, kit) {
      const frame = kit.frame,
        data = use.data,
        orbs = trackOrbs(use, kit, {
          min: 3,
          max: 60,
          round: 0.3,
          moved: 8,
          merge: 5,
          charges: 4,
        });
      orbs.some((orb) => orb.fly) && (data.sawFly = frame);
      for (const orb of orbs) {
        const size = Math.max(5.5, Math.min(8.5, orb.big * 0.5));
        if ((drawSeed(kit, orb.p, orb.fly ? size : size * 0.8, frame + (orb.s.x0 | 0)), orb.fly && frame % 2 === 0)) {
          const pos = orb.p.clone();
          kit.spawn(10, (progress) =>
            kit.box(pos, 2.4 * (1 - progress), SEED[1], 0.9 * (1 - progress), {
              yaw: progress * 3,
            }),
          );
        }
      }
      if (!orbs.length && use.live && !use.hits.length && !data.flew) {
        const pos = kit.front(use.f, 1.3);
        for (let i = 0; i < 4; i++) {
          const angle = frame * 0.2 + i * 1.571;
          drawSeed(kit, pos.clone().add(vec3(Math.cos(angle) * 8, 2 + Math.sin(angle * 2) * 2, Math.sin(angle) * 8)), 3.2, frame + i * 5);
        }
      }
    },
    hit(use, kit, hit) {
      const target = hit.t,
        body = kit.body(target),
        scale = sizeOf(kit, target) * (0.8 + 0.15 * Math.min(4, hit.n)),
        dir = aim(kit, use.f, target),
        data = use.data;
      if (!(kit.frame - (data.sawFly ?? -99) < 14)) {
        const from = body
          .clone()
          .addScaledVector(dir, -60)
          .add(vec3(0, 30, 0));
        kit.spawn(5, (progress) => drawSeed(kit, from.clone().lerp(body, progress * progress), 5.5, kit.frame));
      }
      (kit.pop(body, 8 * scale, SEED[1], 9, false),
        kit.burst(body, 12, 3.2, [SEED[0], SEED[3], SEED[1], SEED[2]], 28, {
          size: 3 * scale,
          dir: dir,
          spread: 0.9,
        }),
        kit.shock(kit.feet(target).setY(0.8), 5, 30 * scale, SEED[1], 16, 3, false),
        kit.spikes(
          kit.feet(target),
          hit.n >= 3 ? 8 : 3,
          (target.radius || 12) * 1.5,
          kit.H(target) * (hit.n >= 3 ? 0.9 : 0.55),
          [SEED[1], [60, 150, 50], SEED[1]],
          30,
          {
            ring: true,
            lean: 1.3,
            wide: 0.34,
          },
        ));
    },
  },
  // The Psychic gem over a fighter's head (8 above it): a spinning box, a smaller additive one turning the other way and a glow.
  // Returns where it is.
  drawHeadGem = (kit, fighter, alpha, frame) => {
    const palette = PSYCHIC_PALETTE,
      gemPos = kit.head(fighter).add(vec3(0, 8, 0));
    return (
      kit.box(gemPos, 3.4, palette[0], alpha, {
        yaw: frame * 0.2,
        pitch: 0.78,
        roll: 0.62,
      }),
      kit.box(gemPos, 2, palette[2], alpha, {
        add: true,
        yaw: -frame * 0.2,
        pitch: 0.78,
        roll: 0.62,
      }),
      kit.glow(gemPos, 9, palette[1], 0.5 * alpha),
      gemPos
    );
  };
/**
 * The Future Sight strike on target: a psychic ball falls from 240 up into its body over 6 frames, trailing a magenta bar; then a
 * pillar of light stands on it for 22 frames with six flat rings climbing it, an impact, three shock rings 4 frames apart and a
 * burst. seed moves where the ball comes from.
 */
function futureStrike(kit, target, seed) {
  const palette = PSYCHIC_PALETTE,
    ground = kit.feet(target).setY(0),
    body = kit.body(target),
    sky = ground.clone().add(vec3(kit.srnd(seed, 1) * 30, 240, kit.srnd(seed, 2) * 20)),
    scale = sizeOf(kit, target);
  (kit.spawn(6, (progress) => {
    const pos = sky.clone().lerp(body, progress * progress);
    (kit.ball(pos, 10 * scale, palette[0], 1, {
      yaw: progress * 5,
    }),
      kit.ball(pos, 12 * scale, palette[1], 0.4, {
        add: true,
      }),
      kit.bar(sky.clone().lerp(body, Math.max(0, progress * progress - 0.3)), pos, 6 * scale, MAGENTA, 0.8));
  }),
    after(kit, 6, () => {
      (kit.spawn(22, (progress) => {
        const alpha = 1 - progress * progress;
        kit.box(vec3(ground.x, 70, ground.z), [9 * scale * (1 - progress), 140, 9 * scale * (1 - progress)], palette[0], 0.85 * alpha, {
          yaw: progress * 3,
        });
        for (let i = 0; i < 6; i++)
          fullCircle(
            kit,
            vec3(ground.x, 6 + i * 22 * easeOut(progress * 1.5), ground.z),
            yawQuat(i * 0.5 + progress * 2).multiply(LAY_FLAT),
            (12 + 20 * easeOut(progress) - i * 1.5) * scale,
            4 * (1 - progress) + 1,
            i % 2 ? palette[1] : MAGENTA,
            alpha,
            false,
            8,
          );
      }),
        impact(kit, body, [palette[0], palette[1], palette[2], MAGENTA], 1.6 * scale));
      for (let i = 0; i < 3; i++)
        after(kit, i * 4, () => kit.shock(vec3(ground.x, 0.8, ground.z), 8, 60 * scale, palette[i % 2], 20, 4, false));
      kit.burst(body, 14, 4, [palette[0], palette[1], MAGENTA], 34, {
        size: 3.4 * scale,
        up: 1.1,
      });
    }));
}
// Future Sight follows the 2D battle's delayed attack: board (kit.fx.b) keeps a list of futures, each with its user, the side it
// will hit, the tick it lands at (at) and done. start runs a 900-frame timer that waits for a new entry by this user (entries there
// before the move began are ignored) and gives up if none shows by 30 frames after the move ends. While the entry is pending and
// the target is there, an eye of voxels hangs over the target, turning faster and sinking as the strike nears (over its last 60
// ticks), with a flat ring around it and a ring closing in on the ground below; in that last stretch, cubes fall from the eye
// around the target. When the entry is done, a futureStrike hits the target if it is still there. While the move is live, the
// user wears the Psychic gem over its head with three tilted rings spinning around it.
const FUTURE_SIGHT = {
    start(use, kit) {
      const user = use.f,
        board = kit.fx.b,
        seed = use.seed,
        earlier = new Set(board.futures || []);
      let future = null,
        finished = false,
        shown = 0;
      kit.spawn(900, (progress, age) => {
        if (finished) return;
        if (
          !future &&
          ((future = (board.futures || []).find((entry) => entry.user === user && !entry.done && !earlier.has(entry)) || null), !future)
        ) {
          !use.live && kit.frame - use.ended > 30 && (finished = true);
          return;
        }
        const target = board.fighters?.[future.side];
        if (future.done) {
          ((finished = true), target && !target.hidden && !target.fainted && futureStrike(kit, target, seed));
          return;
        }
        if (!target || target.hidden || target.fainted) return;
        const ticksLeft = future.at - (board.tick ?? 0),
          nearness = clamp01(1 - ticksLeft / 60),
          alpha = Math.min(1, ++shown / 30) * 0.95,
          feet = kit.feet(target),
          groundY = Math.max(0, target.z || 0),
          eyeY = groundY + kit.H(target) * 1.3 + 34 - 12 * nearness + 4 * Math.sin(age * 0.07),
          radius = target.radius || 12;
        (kit.voxels('eye', vec3(feet.x, eyeY, feet.z), 4.2, yawQuat(age * (0.06 + 0.2 * nearness)), PSYCHIC_PALETTE[0], alpha, false, 1.4),
          fullCircle(
            kit,
            vec3(feet.x, eyeY, feet.z),
            yawQuat(-age * 0.05).multiply(LAY_FLAT),
            18 - 4 * nearness,
            3,
            nearness > 0.5 ? PSYCHIC_PALETTE[2] : PSYCHIC_PALETTE[1],
            alpha,
            false,
            8,
          ));
        const phase = (age * (0.02 + 0.05 * nearness)) % 1;
        if (
          (kit.ring(
            vec3(feet.x, 0.8, feet.z),
            radius * (2.4 - 1.6 * phase),
            2.4 + 2 * nearness,
            PSYCHIC_PALETTE[1],
            (0.5 + 0.4 * nearness) * alpha * phase,
            false,
          ),
          nearness > 0)
        )
          for (let i = 0; i < 4; i++) {
            const angle = age * 0.2 + i * 1.571;
            kit.box(
              vec3(
                feet.x + Math.cos(angle) * radius * 1.4,
                eyeY * (1 - ((age * 0.04 + i * 0.25) % 1)),
                feet.z + Math.sin(angle) * radius * 1.4,
              ),
              2.6,
              i % 2 ? PSYCHIC_PALETTE[0] : MAGENTA,
              alpha * nearness,
              {
                yaw: angle,
              },
            );
          }
      });
    },
    frame(use, kit) {
      if (!use.live) return;
      const frame = kit.frame,
        user = use.f,
        alpha = Math.min(1, use.age / 8),
        gemPos = drawHeadGem(kit, user, alpha, frame);
      for (let i = 0; i < 3; i++)
        fullCircle(
          kit,
          gemPos,
          yawQuat(frame * 0.12 * (i === 1 ? -1 : 1) + i * 2.1).multiply(pitchQuat(0.4 + i * 0.7)),
          8 + i * 3,
          2.2,
          [PSYCHIC_PALETTE[0], MAGENTA, PSYCHIC_PALETTE[1]][i],
          alpha,
          i === 2,
          8,
        );
    },
  },
  // The white of foam.
  FOAM = [240, 250, 255];
/**
 * A wave of water width wide across dir, centred on centre (on the ground), its face toward dir: 13 columns side by side, lower
 * and bent back toward the ends, their height wobbling with frame. Each column is a face box with lower boxes stepping back behind
 * it (two more and a foam streak behind every other column), a light band near the top, a foam crest leaning forward and, on every
 * third column, a tumbling foam cube in front. Columns under 1 tall are skipped.
 */
function drawWave(kit, centre, dir, width, height, frame, alpha = 1) {
  const side = perp(dir),
    columns = 13,
    yaw = Math.atan2(-dir.z, dir.x),
    columnWidth = width / columns;
  for (let i = 0; i < columns; i++) {
    const across = (i - 6) / 6,
      columnHeight = height * (1 - 0.45 * across * across) * (0.85 + 0.15 * Math.sin(frame * 0.4 + i * 1.3));
    if (columnHeight < 1) continue;
    const base = centre
      .clone()
      .addScaledVector(side, (across * width) / 2)
      .addScaledVector(dir, -Math.abs(across) * 16);
    (kit.box(base.clone().setY(columnHeight / 2), [10, columnHeight, columnWidth * 1.02], WATER[0], alpha, {
      yaw: yaw,
    }),
      kit.box(
        base
          .clone()
          .addScaledVector(dir, -10)
          .setY(columnHeight * 0.39),
        [12, columnHeight * 0.78, columnWidth * 1.02],
        WATER[3],
        alpha,
        {
          yaw: yaw,
        },
      ),
      kit.box(
        base
          .clone()
          .addScaledVector(dir, -23)
          .setY(columnHeight * 0.28),
        [16, columnHeight * 0.56, columnWidth * 1.02],
        WATER[0],
        alpha,
        {
          yaw: yaw,
        },
      ),
      i % 2 === 0 &&
        (kit.box(
          base
            .clone()
            .addScaledVector(dir, -41)
            .setY(columnHeight * 0.18),
          [22, columnHeight * 0.36, columnWidth * 2.04],
          WATER[3],
          alpha,
          {
            yaw: yaw,
          },
        ),
        kit.box(
          base
            .clone()
            .addScaledVector(dir, -64)
            .setY(columnHeight * 0.09),
          [26, columnHeight * 0.18, columnWidth * 2.04],
          WATER[0],
          alpha,
          {
            yaw: yaw,
          },
        ),
        kit.box(
          base
            .clone()
            .addScaledVector(dir, -58 - 8 * Math.sin(frame * 0.3 + i))
            .setY(columnHeight * 0.18 + 1.5),
          [6, 3, columnWidth * 1.6],
          FOAM,
          alpha,
          {
            yaw: yaw,
          },
        )),
      kit.box(
        base
          .clone()
          .addScaledVector(dir, 7)
          .setY(columnHeight * 0.93),
        [10, columnHeight * 0.2, columnWidth * 1.02],
        WATER[1],
        alpha,
        {
          yaw: yaw,
        },
      ),
      kit.box(
        base
          .clone()
          .addScaledVector(dir, 12)
          .setY(columnHeight * 0.9 + 2),
        [8, 5.5, columnWidth * 0.96],
        FOAM,
        alpha,
        {
          yaw: yaw,
        },
      ),
      i % 3 === 1 &&
        kit.box(
          base
            .clone()
            .addScaledVector(dir, 16)
            .setY(columnHeight * 0.72),
          [5, 5, columnWidth * 0.7],
          FOAM,
          alpha,
          {
            yaw: yaw + frame * 0.2 + i,
          },
        ));
  }
}
// Surf: a wave the user rides to the target. track is on, but nothing here reads the 2D visuals. It hides the 2D glow particles.
// On the first frame it fixes the start (data.from, the user's feet), the direction to the target (data.dir) and data.len (not
// used). Once the user moves 12 along that line or rises 5, it rides (data.rides) and the wave's front (data.d) follows the
// user. Until then a ring pulses at its feet and eight water columns bob around it. The wave grows to full height over 10
// frames; it is as tall as the user is high (0.95 of it, up to 84) or 38 at least, and when the user is well above it a pillar of
// water carries it up there with foam around the top. Every other frame a drop of foam flies off the crest. Each hit: if the
// wave is more than 30 short of the target, a wave rushes the rest of the way over 14 frames (once); then water spikes and two
// bursts at the target, a shock ring, and two rings that widen at its feet for 50 frames. The wave sinks over 16 frames after the
// end, then the def stops drawing (data.done).
const SURF = {
    track: true,
    hideParticles: isGlow,
    frame(use, kit) {
      const data = use.data,
        user = use.f,
        frame = kit.frame;
      if (data.done) return;
      data.from ||
        ((data.from = kit.feet(user).setY(0)),
        (data.dir = aim(kit, user, use.t)),
        (data.len = Math.hypot(use.t.x - user.x, use.t.y - user.y) + 50),
        (data.d = 0),
        (data.grow = 0));
      const dir = data.dir,
        along = (user.x - data.from.x) * dir.x + (user.y - data.from.z) * dir.z,
        airHeight = Math.max(0, user.z || 0);
      if (
        (use.live && (along > 12 || airHeight > 5) && (data.rides = true), !use.live && ((data.out = (data.out || 0) + 1), data.out > 16))
      ) {
        data.done = true;
        return;
      }
      if ((use.live && data.rides && (data.d = Math.max(data.d, along + (user.radius || 12) * 0.7)), !(data.d > 0))) {
        const feet = kit.feet(user),
          radius = (user.radius || 12) * 1.6,
          phase = (use.age * 0.05) % 1;
        kit.ring(vec3(feet.x, 0.8, feet.z), radius * (0.6 + 1.2 * phase), 3, WATER[1], 0.8 * (1 - phase), false);
        for (let i = 0; i < 8; i++) {
          const angle = i * 0.785 + frame * 0.05,
            columnHeight = 5 + 5 * Math.sin(frame * 0.3 + i * 1.4);
          kit.box(
            vec3(feet.x + Math.cos(angle) * radius, columnHeight / 2, feet.z + Math.sin(angle) * radius),
            [6, columnHeight, 6],
            i % 2 ? WATER[0] : WATER[1],
            1,
            {
              yaw: -angle,
            },
          );
        }
        return;
      }
      data.grow = Math.min(1, data.grow + 0.1);
      const fadeOut = 1 - (data.out || 0) / 16,
        waveHeight = Math.min(84, Math.max(38 * data.grow, use.live ? airHeight * 0.95 : 0)) * fadeOut,
        waveCentre = data.from.clone().addScaledVector(dir, data.d);
      if ((drawWave(kit, waveCentre, dir, 150, waveHeight, frame, 1), use.live && airHeight > waveHeight + 14)) {
        const topY = airHeight * 0.97,
          yaw = Math.atan2(-dir.z, dir.x),
          pillarWidth = Math.min(16, (user.radius || 12) * 0.7 + 4),
          pillarBase = waveCentre.clone().addScaledVector(dir, -(user.radius || 12) * 0.7);
        for (let i = 0, count = Math.min(8, Math.ceil((topY - waveHeight * 0.8) / 14)); i < count; i++) {
          const boxY = waveHeight * 0.8 + ((topY - waveHeight * 0.8) * (i + 0.5)) / count,
            share = i / Math.max(1, count - 1);
          kit.box(
            pillarBase
              .clone()
              .add(vec3(Math.sin(frame * 0.25 + i) * 3, 0, Math.cos(frame * 0.2 + i) * 3))
              .setY(boxY),
            [pillarWidth * (1.25 - 0.45 * share), (topY - waveHeight * 0.8) / count + 1, pillarWidth * (1.25 - 0.45 * share)],
            i % 2 ? WATER[0] : WATER[3],
            1,
            {
              yaw: yaw + i * 0.5,
            },
          );
        }
        for (let i = 0; i < 7; i++) {
          const angle = i * 0.9 + frame * 0.15;
          kit.box(
            vec3(
              pillarBase.x + Math.cos(angle) * pillarWidth * 0.9,
              topY + 1 + Math.sin(frame * 0.4 + i) * 2,
              pillarBase.z + Math.sin(angle) * pillarWidth * 0.9,
            ),
            4,
            FOAM,
            1,
            {
              yaw: angle,
            },
          );
        }
      }
      if (frame % 2 === 0) {
        const side = perp(dir),
          offset = kit.srnd(use.seed + frame, 1),
          pos = waveCentre
            .clone()
            .addScaledVector(side, offset * 70)
            .setY(waveHeight * (1 - 0.45 * offset * offset) + 3);
        kit.spawn(12, (progress, age) =>
          kit.box(
            pos
              .clone()
              .add(vec3(0, age * 0.9, 0))
              .addScaledVector(dir, -age * 0.7),
            3 * (1 - progress),
            FOAM,
            1 - progress,
          ),
        );
      }
    },
    hit(use, kit, hit) {
      const target = hit.t,
        body = kit.body(target),
        scale = sizeOf(kit, target),
        data = use.data;
      if (!data.sent && data.from) {
        data.sent = true;
        const dir = data.dir,
          front = data.d || 0,
          reach = (target.x - data.from.x) * dir.x + (target.y - data.from.z) * dir.z + 8,
          from = data.from.clone(),
          peak = data.rides ? 30 : 38;
        reach - front > 30 &&
          kit.spawn(14, (progress) =>
            drawWave(
              kit,
              from.clone().addScaledVector(dir, front + (reach - front) * easeOut(progress)),
              dir,
              150 - 50 * progress,
              peak * Math.sin(Math.min(1, progress * 1.1 + 0.12) * Math.PI) + 2,
              kit.frame,
              1,
            ),
          );
      }
      (kit.spikes(kit.feet(target), 8, (target.radius || 12) * 1.7, kit.H(target) * 1.3, [WATER[0], WATER[1], FOAM], 28, {
        ring: true,
        lean: 1.3,
      }),
        kit.burst(body, 16, 3.6, [WATER[0], WATER[1], FOAM], 32, {
          size: 3.2 * scale,
          up: 1.2,
        }),
        kit.shock(kit.feet(target).setY(0.8), 6, 48 * scale, WATER[1], 20, 4, false),
        kit.burst(body, 12, 4.2, [FOAM, WATER[1]], 36, {
          size: 4.4 * scale,
          up: 1.6,
          grav: 0.14,
        }));
      {
        const feet = kit.feet(target).setY(0.9),
          radius = target.radius || 12;
        kit.spawn(50, (progress) => {
          (kit.ring(feet, radius * (1.2 + 1.2 * easeOut(progress * 3)), radius * 1.2, WATER[0], 0.55 * (1 - progress * progress), false),
            kit.ring(feet, radius * (2.3 + 1.2 * easeOut(progress * 3)), 2.6, FOAM, 0.8 * (1 - progress), false));
        });
      }
    },
  },
  // Dragon Dance's colours: red, violet, salmon, lavender. Its two dragons take red and salmon, and violet and lavender.
  DANCE = [
    [214, 40, 60],
    [112, 80, 255],
    [255, 120, 90],
    [176, 150, 255],
  ],
  // A stat going up: count waves (8 frames apart) of three voxel arrows side by side that rise up through the fighter's body over
  // 26 frames and fade; colors by arrow.
  riseArrows = (kit, fighter, colors, count = 1) => {
    const body = kit.body(fighter),
      height = kit.H(fighter);
    for (let i = 0; i < count; i++)
      after(kit, i * 8, () =>
        kit.spawn(26, (progress) => {
          for (let column = -1; column <= 1; column++)
            kit.voxels(
              'arrow',
              vec3(
                body.x + column * 10,
                body.y + height * 0.2 + height * 0.9 * easeOut(progress) - Math.abs(column) * 4,
                body.z + Math.abs(column) * 3,
              ),
              1.8,
              null,
              colors[(column + 1) % colors.length],
              1 - progress * progress,
              false,
              1,
            );
        }),
      );
  },
  // Dragon Dance. While the move runs (fading over 14 frames after it ends), two dragons spiral up around the user: chains of 14
  // cubes led by a bigger head cube with two horns, climbing to 1.6 times its height + 10 and fading out above that, then starting
  // again; the spiral narrows as they climb. At its feet a ring widens and a still one lies, and a glow. At the end: two shock rings,
  // rising arrows and a burst. (frame is not used.)
  DRAGON_DANCE = {
    frame(use, kit) {
      const frame = kit.frame,
        user = use.f,
        fade = endProgress(use, kit, 14);
      if (fade >= 1) return;
      const feet = kit.feet(user),
        groundY = Math.max(0, user.z || 0),
        height = kit.H(user),
        radius = (user.radius || 12) * 1.5 + 5,
        alpha = Math.min(1, use.age / 8) * (1 - fade),
        climb = height * 1.6 + 10;
      for (let dragon = 0; dragon < 2; dragon++) {
        const headRise = (use.age * 1.5 + dragon * (climb + 44) * 0.5) % (climb + 44);
        for (let link = 0; link < 14; link++) {
          const rise = headRise - link * 3.2;
          if (rise < 0) continue;
          const angle = use.age * 0.2 - link * 0.34 + dragon * Math.PI,
            orbit = radius * (1 - 0.3 * Math.min(1, rise / climb)),
            pos = vec3(feet.x + Math.cos(angle) * orbit, groundY + rise, feet.z + Math.sin(angle) * orbit),
            segmentAlpha = alpha * (rise > climb ? Math.max(0, 1 - (rise - climb) / 16) : 1);
          if (
            (kit.box(pos, link ? 4.4 * (1 - (0.55 * link) / 13) : 6, link % 2 ? DANCE[dragon] : DANCE[dragon + 2], segmentAlpha, {
              yaw: -angle,
              pitch: 0.3,
            }),
            !link)
          )
            for (const sign of [1, -1])
              kit.spike(pos.clone().add(vec3(0, 2.5, 0)), 6, 2.2, DANCE[dragon + 2], segmentAlpha, {
                dir: vec3(Math.cos(angle + sign * 0.9) * 0.5, 1, Math.sin(angle + sign * 0.9) * 0.5).normalize(),
              });
        }
      }
      const phase = (use.age * 0.05) % 1;
      (kit.ring(vec3(feet.x, 0.8, feet.z), radius * (0.5 + 0.9 * phase), 3, DANCE[1], 0.8 * alpha * (1 - phase), false),
        kit.ring(vec3(feet.x, 0.8, feet.z), radius * 1.25, 2.4, DANCE[0], 0.7 * alpha, false),
        kit.glow(kit.body(user), radius * 1.4, DANCE[1], 0.16 * alpha));
    },
    end(use, kit) {
      const user = use.f;
      (kit.shock(kit.feet(user).setY(0.8), 6, 40, DANCE[0], 16, 3.4, false),
        kit.shock(kit.feet(user).setY(0.8), 6, 30, DANCE[1], 20, 3.4, false),
        riseArrows(kit, user, [DANCE[0], DANCE[3], DANCE[0]]),
        kit.burst(kit.body(user), 10, 3, [DANCE[0], DANCE[1]], 24, {
          size: 2.6,
          up: 1.2,
        }));
    },
  },
  // Nasty Plot's colours: dusky purple, purple, pink, near black.
  PLOT = [
    [86, 62, 104],
    [176, 60, 200],
    [236, 90, 160],
    [30, 18, 44],
  ],
  // Nasty Plot. It hides all 2D lights. While the move runs (fading over 14 frames after it ends): dark cubes climb around the user
  // (swirlUp), a pale voxel skull with two purple horns floats over its head, turning, with two tilted rings spinning around it,
  // and a ring closes in at its feet. At the end: a shock ring and two waves of rising arrows (pink and purple).
  NASTY_PLOT = {
    hideLights: () => true,
    frame(use, kit) {
      const frame = kit.frame,
        user = use.f,
        fade = endProgress(use, kit, 14);
      if (fade >= 1) return;
      const alpha = Math.min(1, use.age / 8) * (1 - fade),
        body = kit.body(user),
        head = kit.head(user),
        height = kit.H(user),
        radius = user.radius || 12;
      swirlUp(kit, use, body, [PLOT[0], PLOT[3], PLOT[1]], 14, Math.max(4.4, height * 0.12), alpha);
      const cell = Math.max(4, height * 0.1),
        skullPos = head.clone().add(vec3(0, height * 0.3 + cell * 3.4 + 2 * Math.sin(frame * 0.15), 0)),
        quat = yawQuat(frame * 0.07);
      kit.voxels('skull', skullPos, cell, quat, [236, 222, 255], alpha, false, 1.4);
      for (const sign of [-1, 1])
        kit.spike(
          skullPos.clone().add(vec3(sign * cell * 2.2, cell * 2, 0).applyQuaternion(quat)),
          cell * 2.6,
          cell * 1.1,
          PLOT[1],
          alpha,
          {
            dir: vec3(sign * 0.5, 1, 0)
              .applyQuaternion(quat)
              .normalize(),
          },
        );
      for (let i = 0; i < 2; i++)
        fullCircle(
          kit,
          skullPos,
          yawQuat(frame * 0.13 * (i ? -1 : 1)).multiply(pitchQuat(0.9 + i * 1.3)),
          cell * (4.2 + i * 0.8),
          cell * 0.9,
          PLOT[1 + i],
          alpha,
          false,
          8,
        );
      const phase = (use.age * 0.05) % 1;
      kit.ring(kit.feet(user).setY(0.8), radius * (2.2 - 1.4 * phase), 2.6, PLOT[1], 0.8 * alpha * phase, false);
    },
    end(use, kit) {
      const user = use.f;
      (kit.shock(kit.feet(user).setY(0.8), 6, 36, PLOT[1], 16, 3.4, false), riseArrows(kit, user, [PLOT[2], PLOT[1], PLOT[2]], 2));
    },
  },
  // Discharge. It hides the 2D glowing particles. While the move is live, four bolts crackle around the user's body (new ones every
  // 2 frames) in a reach that grows over 24 frames, and a ring widens at its feet. The first hit also sets off the discharge: for
  // 16 frames eight bolts strike from the user's body down to points on the ground in a circle that widens to past the target,
  // three flat rings widen on the ground 4 frames apart, and a burst. Each hit: an impact on the target and bolts crackling around
  // it for 14 frames.
  DISCHARGE = {
    hideParticles: isGlowing,
    frame(use, kit) {
      if (!use.live) return;
      const user = use.f,
        body = kit.body(user),
        frame = kit.frame,
        radius = (user.radius || 12) * (1.6 + Math.min(1, use.age / 24)),
        phase = (use.age * 0.07) % 1;
      (crackle(kit, body, radius, use.seed + Math.floor(frame / 2) * 7, 4, 1.8),
        kit.ring(kit.feet(user).setY(0.8), radius * (0.5 + 1.1 * phase), 2.6, ELECTRIC[0], 0.8 * (1 - phase), false));
    },
    hit(use, kit, hit) {
      const data = use.data,
        user = use.f,
        target = hit.t;
      if (!data.fired) {
        data.fired = true;
        const userBody = kit.body(user),
          ground = kit.feet(user).setY(0),
          reach = Math.max(70, Math.hypot(target.x - user.x, target.y - user.y) + 24),
          seed = use.seed;
        kit.spawn(16, (progress, age) => {
          const boltSeed = seed + Math.floor(age / 2) * 11,
            alpha = 1 - progress * progress,
            spread = reach * easeOut(progress * 1.6);
          for (let i = 0; i < 8; i++) {
            const angle = (i * TAU) / 8 + kit.srnd(boltSeed, i) * 0.2;
            drawBolt(
              kit,
              userBody,
              vec3(ground.x + Math.cos(angle) * spread, 2 + 8 * kit.rnd(boltSeed, i + 20), ground.z + Math.sin(angle) * spread),
              2.6,
              boltSeed + i * 7,
              alpha,
              8,
            );
          }
        });
        for (let i = 0; i < 3; i++)
          after(kit, i * 4, () =>
            kit.spawn(16, (progress) =>
              fullCircle(
                kit,
                vec3(ground.x, 3, ground.z),
                LAY_FLAT,
                10 + reach * easeOut(progress),
                3.5 * (1 - progress) + 0.8,
                ELECTRIC[i % 2],
                1 - progress * progress,
                false,
                12,
              ),
            ),
          );
        kit.burst(userBody, 16, 4.5, ELECTRIC, 30, {
          size: 3,
        });
      }
      const body = kit.body(target),
        hitSeed = use.seed + hit.n * 31;
      (impact(kit, body, ELECTRIC, 0.9 * sizeOf(kit, target)),
        kit.spawn(14, (progress, age) => {
          age % 2 === 0 && crackle(kit, body, (target.radius || 12) * 1.7, hitSeed + age, 3, 1.6, 1 - progress);
        }));
    },
  },
  // Flash Cannon's colours: silver, near white, warm white (hot), slate.
  FLASH = [
    [200, 210, 226],
    [240, 244, 250],
    [255, 250, 200],
    [120, 132, 152],
  ];
/**
 * One frame of a flash cannon beam from from to to (skipped under 2 units long): a silver bar, a tall thin hot core and a faint
 * additive sheath; every 24 units a square ring (a 4-segment fullCircle, slate or darker by turns, turning alternate ways) moving
 * 5.5 units a frame along it; six spikes standing out around the beam at to, a ball there and glows at both ends.
 */
function drawFlashBeam(kit, from, to, width, frame, alpha = 1) {
  const dir = to.clone().sub(from),
    length = dir.length();
  if (length < 2) return;
  dir.multiplyScalar(1 / length);
  const quat = zAxisTo(dir),
    [side, up] = sideAndUp(dir);
  (kit.bar(from, to, width * 0.8, FLASH[0], alpha),
    kit.bar(from, to, width * 0.36, FLASH[2], alpha, false, width * 0.86),
    kit.bar(from, to, width * 1.3, FLASH[2], 0.18 * alpha, true));
  for (let i = 0, count = Math.ceil(length / 24); i < count; i++) {
    const along = (i * 24 + frame * 5.5) % length;
    fullCircle(
      kit,
      from.clone().addScaledVector(dir, along),
      roll(quat, frame * 0.25 * (i % 2 ? 1 : -1) + i),
      width * 2.3,
      width * 0.6,
      i % 2 ? FLASH[3] : [70, 80, 100],
      alpha,
      false,
      4,
    );
  }
  for (let i = 0; i < 6; i++) {
    const angle = (i * TAU) / 6 + frame * 0.2,
      spikeDir = side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle));
    kit.spike(to, width * (2.4 + 0.6 * Math.sin(frame + i)), width * 0.55, i % 2 ? FLASH[1] : FLASH[0], alpha, {
      dir: spikeDir,
    });
  }
  (kit.ball(to, width * 1.1, FLASH[1], alpha, {
    yaw: frame * 0.3,
  }),
    kit.glow(to, width * 2.4, FLASH[2], 0.4 * alpha),
    kit.glow(from, width * 1.8, FLASH[2], 0.35 * alpha));
}
// Flash Cannon, laid over the user's beam (segment; track is on). It hides the 2D glowing particles. Before the beam shows, two
// square rings close in on the user's head, spinning opposite ways, around a ball that grows over 20 frames. While it shows,
// drawFlashBeam draws it. A hit when the beam was not seen in the last 8 frames draws its own 12-frame beam from the head to the
// target. Each hit: a burst, a square ring that widens and turns over 12 frames, and a flash.
const FLASH_CANNON = {
  track: true,
  hideParticles: isGlowing,
  frame(use, kit) {
    const beam = segment(use, kit),
      data = use.data,
      frame = kit.frame;
    if (!beam) {
      if (use.live && !data.fired) {
        const head = kit.head(use.f),
          quat = facing(aim(kit, use.f, use.t)),
          phase = (frame * 0.06) % 1;
        (fullCircle(kit, head, roll(quat, frame * 0.2), 14 - 10 * phase, 2, FLASH[0], 1, false, 4),
          fullCircle(kit, head, roll(quat, -frame * 0.2), 9 - 5 * phase, 1.6, FLASH[3], 1, false, 4),
          kit.ball(head, 2 + 3 * Math.min(1, use.age / 20), FLASH[1], 1, {
            yaw: frame * 0.3,
          }),
          kit.glow(head, 8, FLASH[2], 0.35));
      }
      return;
    }
    ((data.fired = true), (data.seen = frame), drawFlashBeam(kit, beam.p0, beam.p1, 5.5, frame));
  },
  hit(use, kit, hit) {
    const data = use.data,
      user = use.f,
      target = hit.t,
      body = kit.body(target),
      quat = facing(aim(kit, user, target));
    (kit.frame - (data.seen ?? -99) < 8 ||
      ((data.fired = true),
      kit.spawn(12, (progress) => drawFlashBeam(kit, kit.head(user), kit.body(target), 5.5, kit.frame, 1 - progress * progress))),
      kit.burst(body, 10, 3.2, [FLASH[0], FLASH[1], FLASH[3]], 26, {
        size: 3,
      }),
      kit.spawn(12, (progress) =>
        fullCircle(
          kit,
          body,
          roll(quat, progress * 2),
          6 + 24 * easeOut(progress),
          3 * (1 - progress) + 0.6,
          FLASH[1],
          1 - progress * progress,
          false,
          4,
        ),
      ),
      kit.flash(body, 14, FLASH[2], 6, 0.35));
  },
};
/**
 * One frame of a flame stream from from to 34 units past to (skipped under 2 units long): 84 cubes flowing out along it at about
 * 5.2 units a frame (each at its own speed, seed picks them), spread in a cone that widens 0.36 per unit along. Yellow near the
 * start, then fire main and light by turns, fire dark at the cone's edge; bigger and fading toward the end, never below 1.5 up. A glow at
 * from.
 */
function drawFlameStream(kit, from, to, frame, seed, alpha = 1) {
  const dir = to.clone().sub(from),
    length = dir.length();
  if (length < 2) return;
  dir.multiplyScalar(1 / length);
  const reach = length + 34,
    [side, up] = sideAndUp(dir),
    count = 84,
    spreadRate = 0.36;
  for (let i = 0; i < count; i++) {
    const along = ((i * reach) / count + frame * 5.2 * (0.7 + 0.6 * kit.rnd(seed, i))) % reach,
      share = along / reach,
      radial = Math.sqrt(kit.rnd(seed, i + 300)),
      offset = along * spreadRate * radial,
      angle = kit.rnd(seed, i + 600) * TAU + frame * 0.06,
      pos = from
        .clone()
        .addScaledVector(dir, along)
        .addScaledVector(side, Math.cos(angle) * offset)
        .addScaledVector(up, Math.sin(angle) * offset);
    (pos.y < 1.5 && (pos.y = 1.5),
      kit.box(
        pos,
        (2.6 + 4.6 * share) * (0.7 + 0.6 * kit.rnd(seed, i + 900)),
        share < 0.22 ? FLAME_YELLOW : radial > 0.8 ? FIRE[3] : i % 2 ? FIRE[0] : FIRE[1],
        alpha * Math.min(1, 3.2 * (1 - share)),
        {
          yaw: angle + frame * 0.1,
          pitch: angle,
        },
      ));
  }
  kit.glow(from, 10, FIRE[1], 0.4 * alpha);
}
// Overheat, laid over the user's beam (segment; track is on). It hides the 2D glow particles. Before the beam shows, flames climb
// around the user (swirlUp). While it shows, drawFlameStream draws it. A hit when the stream was not seen in the last 8 frames
// draws its own 14-frame stream from the head to the target (and marks it seen 14 frames ahead, so the next hits do not repeat
// it). Each hit: a ring of fire spikes at the target's feet (at most once every 12 frames), a burst that floats up and a flash.
const OVERHEAT = {
    track: true,
    hideParticles: isGlow,
    frame(use, kit) {
      const beam = segment(use, kit),
        data = use.data,
        frame = kit.frame;
      if (!beam) {
        use.live && !data.fired && swirlUp(kit, use, kit.body(use.f), [FIRE[0], FIRE[1], FLAME_YELLOW], 12, 3.8, Math.min(1, use.age / 8));
        return;
      }
      ((data.fired = true), (data.seen = frame), drawFlameStream(kit, beam.p0, beam.p1, frame, use.seed));
    },
    hit(use, kit, hit) {
      const data = use.data,
        user = use.f,
        target = hit.t,
        body = kit.body(target);
      (kit.frame - (data.seen ?? -99) < 8 ||
        ((data.fired = true),
        (data.seen = kit.frame + 14),
        kit.spawn(14, (progress, age, seed) =>
          drawFlameStream(kit, kit.head(user), kit.body(target), kit.frame, seed, 1 - progress * progress),
        )),
        kit.frame - (data.pillar ?? -99) > 12 &&
          ((data.pillar = kit.frame),
          kit.spikes(kit.feet(target), 7, (target.radius || 12) * 1.5, kit.H(target) * 1.1, [FIRE[0], FIRE[1], FLAME_YELLOW], 26, {
            lean: 1.1,
            ring: true,
          })),
        kit.burst(body, 10, 3.4, [FIRE[0], FIRE[1], FIRE[3]], 28, {
          size: 3.2,
          up: 1.4,
          grav: -0.03,
        }),
        kit.flash(body, 16, FIRE[0], 7, 0.35));
    },
  },
  // Hex's colours: violet, dark violet, light violet, near black.
  HEX_PALETTE = [
    [120, 84, 214],
    [60, 30, 110],
    [214, 120, 255],
    [30, 14, 62],
  ],
  // Hex. It hides the 2D glowing particles. While the move runs (fading over 12 frames after it ends): a hex sign turns on the
  // ground at the target's feet (a hexagon, and over it two triangles that make a six-pointed star, turning the other way); three
  // wisps (a ball with a spike rising from it and a dark core) circle the target, closer in once it has been hit; an eye of voxels
  // turns over its head; and four cubes flow from the user's head into it. Each hit: four hexagons rise up the target and narrow
  // over 18 frames, a dark pop, a burst, dark smoke and a flash.
  HEX = {
    hideParticles: isGlowing,
    frame(use, kit) {
      const frame = kit.frame,
        fade = endProgress(use, kit, 12);
      if (fade >= 1) return;
      const target = use.t,
        alpha = Math.min(1, use.age / 8) * (1 - fade),
        body = kit.body(target),
        feet = kit.feet(target),
        radius = (target.radius || 12) * 1.5 + 6,
        height = kit.H(target),
        orbitScale = use.hits.length ? 0.72 : 1;
      (fullCircle(
        kit,
        vec3(feet.x, 1.4, feet.z),
        yawQuat(frame * 0.05).multiply(LAY_FLAT),
        radius * 1.5,
        3,
        HEX_PALETTE[0],
        alpha,
        false,
        6,
      ),
        fullCircle(
          kit,
          vec3(feet.x, 2.6, feet.z),
          yawQuat(-frame * 0.05 + 0.52).multiply(LAY_FLAT),
          radius * 1.5,
          3,
          HEX_PALETTE[2],
          alpha,
          false,
          3,
        ),
        fullCircle(
          kit,
          vec3(feet.x, 2.6, feet.z),
          yawQuat(-frame * 0.05 + 0.52 + Math.PI).multiply(LAY_FLAT),
          radius * 1.5,
          3,
          HEX_PALETTE[2],
          alpha,
          false,
          3,
        ));
      for (let i = 0; i < 3; i++) {
        const angle = frame * 0.11 + (i * TAU) / 3,
          pos = vec3(
            body.x + Math.cos(angle) * radius * 1.2 * orbitScale,
            body.y + Math.sin(frame * 0.1 + i * 2) * height * 0.2,
            body.z + Math.sin(angle) * radius * 1.2 * orbitScale,
          );
        (kit.ball(pos, 3.8, HEX_PALETTE[0], alpha, {
          yaw: frame * 0.3,
        }),
          kit.spike(pos.clone().add(vec3(0, 2, 0)), 8 + 2 * Math.sin(frame * 0.5 + i), 3.6, HEX_PALETTE[2], alpha, {
            dir: UP,
            yaw: frame * 0.2,
          }),
          kit.box(pos, 2, HEX_PALETTE[3], alpha, {
            yaw: frame * 0.4,
          }));
      }
      kit.voxels('eye', vec3(body.x, feet.y + height * 1.25 + 8, body.z), 2.8, yawQuat(frame * 0.07), HEX_PALETTE[2], alpha, false, 1.4);
      const head = kit.head(use.f);
      for (let i = 0; i < 4; i++) {
        const travel = (use.age * 0.05 + i / 4) % 1;
        kit.box(
          head.clone().lerp(body, travel),
          3.2 * (1 - 0.4 * travel),
          i % 2 ? HEX_PALETTE[0] : HEX_PALETTE[3],
          alpha * Math.min(1, 4 * travel) * (1 - travel * travel * 0.7),
          {
            yaw: frame * 0.3 + i,
            pitch: frame * 0.2,
          },
        );
      }
    },
    hit(use, kit, hit) {
      const target = hit.t,
        body = kit.body(target),
        feet = kit.feet(target),
        scale = sizeOf(kit, target),
        radius = (target.radius || 12) * 1.5 + 6,
        height = kit.H(target);
      (kit.spawn(18, (progress) => {
        for (let i = 0; i < 4; i++)
          fullCircle(
            kit,
            vec3(feet.x, 2 + i * height * 0.4 * easeOut(progress * 1.4), feet.z),
            yawQuat(i * 0.52 + progress * 2).multiply(LAY_FLAT),
            radius * (1.4 - 0.5 * easeOut(progress)),
            3.4 * (1 - progress) + 0.8,
            i % 2 ? HEX_PALETTE[2] : HEX_PALETTE[0],
            1 - progress * progress,
            false,
            6,
          );
      }),
        kit.pop(body, 11 * scale, HEX_PALETTE[3], 12, false),
        kit.burst(body, 12, 3, [HEX_PALETTE[0], HEX_PALETTE[1], HEX_PALETTE[2]], 28, {
          size: 3.2 * scale,
        }),
        kit.puffs(body, 4, 4.5 * scale, HEX_PALETTE[3], 30, 9, 0.5),
        kit.flash(body, 14 * scale, HEX_PALETTE[0], 7, 0.35));
    },
  },
  FIGHTING = paletteOf('fighting'),
  // Sky Uppercut. It hides the 2D glowing particles and all 2D lights. Until the first hit, a fist of voxels pulses in front of the
  // user, facing the target, with a glow. Each hit: on the target's near side a fist shoots up out of the ground to over its head
  // in the first third of 28 frames (then keeps rising slowly), on an arm of two boxes with three flat rings around it, and fades
  // over the last quarter; a shock ring at its foot; 2 frames in an impact and a burst thrown upward; 6 frames in a gold star turns
  // over the top for 20 frames.
  SKY_UPPERCUT = {
    hideParticles: isGlowing,
    hideLights: () => true,
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const user = use.f,
        pos = kit.front(user, 1.2).add(vec3(0, -kit.H(user) * 0.2, 0)),
        pulse = 0.5 + 0.5 * Math.sin(use.age * 0.6);
      (kit.voxels('fist', pos, 1.8 + 0.4 * pulse, facing(aim(kit, user, use.t)), FIGHTING[0], 1, false, 3),
        kit.glow(pos, 8, FIGHTING[1], 0.35));
    },
    hit(use, kit, hit) {
      const target = hit.t,
        dir = aim(kit, use.f, target),
        feet = kit.feet(target),
        height = kit.H(target),
        scale = sizeOf(kit, target),
        base = vec3(feet.x - dir.x * (target.radius || 12) * 0.9, feet.y, feet.z - dir.z * (target.radius || 12) * 0.9),
        quat = show(dir),
        cell = 6 * scale,
        top = height * 1.55 + 10;
      (kit.spawn(28, (progress) => {
        const rise = top * easeOut(progress * 3.2) + 14 * Math.max(0, progress - 0.5),
          alpha = progress > 0.75 ? 1 - (progress - 0.75) / 0.25 : 1,
          fistPos = base.clone().setY(base.y + rise);
        (kit.voxels('fist', fistPos, cell, quat, FIGHTING[1], alpha, false, 3),
          kit.voxels('fist', fistPos.clone().setY(fistPos.y - cell * 1.2), cell, quat, FIGHTING[0], alpha, false, 3.4),
          kit.box(
            vec3(base.x, base.y + (rise - cell * 2) * 0.5, base.z),
            [cell * 2.4, Math.max(1, rise - cell * 2), cell * 2.4],
            FIGHTING[3],
            alpha,
            {
              yaw: 0.5,
            },
          ),
          kit.box(
            vec3(base.x, base.y + (rise - cell * 2) * 0.5, base.z),
            [cell * 1.7, Math.max(1, rise - cell * 2), cell * 2.7],
            FIGHTING[0],
            alpha,
            {
              yaw: 0.5,
            },
          ));
        for (let i = 0; i < 3; i++)
          fullCircle(
            kit,
            vec3(base.x, base.y + rise * (0.2 + i * 0.25), base.z),
            LAY_FLAT,
            (11 + 6 * i) * scale * (0.5 + progress),
            3.4 * (1 - progress) + 0.6,
            i % 2 ? FIGHTING[3] : FIGHTING[1],
            alpha * (1 - progress * progress),
            false,
            8,
          );
      }),
        kit.shock(vec3(base.x, 0.9, base.z), 6, 44 * scale, FIGHTING[0], 18, 4.4, false),
        after(kit, 2, () => {
          const body = kit.body(target);
          (impact(kit, body, FIGHTING, 1.1 * scale, UP),
            kit.burst(body, 10, 4, [FIGHTING[0], FIGHTING[1]], 28, {
              size: 3 * scale,
              dir: UP,
              spread: 0.5,
            }));
        }),
        after(kit, 6, () =>
          kit.spawn(20, (progress, age) =>
            kit.voxels(
              'star',
              vec3(base.x, base.y + top + cell * 3 + 6, base.z),
              3 * scale,
              yawQuat(age * 0.3),
              [255, 214, 70],
              1 - progress * progress * progress,
              false,
              1.2,
            ),
          ),
        ));
    },
  },
  // Power Gem's five gem colours: pink, sky blue, yellow, violet, mint.
  GEM_COLORS = [
    [255, 110, 200],
    [120, 220, 255],
    [255, 226, 110],
    [176, 120, 255],
    [130, 240, 170],
  ];
/** A gem at pos: a spike up and a shorter, darker one down, turning opposite ways by spin, with a white additive glint. */
function drawGem(kit, pos, size, color, spin, alpha = 1) {
  (kit.spike(pos, size * 1.5, size * 1.1, color, alpha, {
    dir: UP,
    yaw: spin * 0.2,
  }),
    kit.spike(pos, size * 1.1, size * 1.1, mixColor(color, [40, 20, 80], 0.35), alpha, {
      dir: DOWN,
      yaw: -spin * 0.2,
    }),
    kit.box(pos.clone().add(vec3(-size * 0.25, size * 0.5, 0)), size * 0.3, [255, 255, 255], alpha, {
      add: true,
    }));
}
/**
 * One frame of a gem beam from from to to (skipped under 2 units long): three thin bars of three gem colours twisting around the
 * line, gems every 20 units moving 6 units a frame along it and bobbing, and at to a bigger gem that changes colour every 3
 * frames, with a glow.
 */
function drawGemBeam(kit, from, to, frame, alpha = 1) {
  const dir = to.clone().sub(from),
    length = dir.length();
  if (length < 2) return;
  dir.multiplyScalar(1 / length);
  const [side, up] = sideAndUp(dir);
  for (let i = 0; i < 3; i++) {
    const angle = frame * 0.3 + i * 2.094,
      offset = side
        .clone()
        .multiplyScalar(Math.cos(angle) * 2.6)
        .addScaledVector(up, Math.sin(angle) * 2.6);
    kit.bar(from.clone().add(offset), to.clone().add(offset), 2.8, GEM_COLORS[i], alpha);
  }
  for (let i = 0, count = Math.ceil(length / 20); i < count; i++) {
    const along = (i * 20 + frame * 6) % length;
    drawGem(
      kit,
      from
        .clone()
        .addScaledVector(dir, along)
        .addScaledVector(up, Math.sin(i * 2 + frame * 0.2) * 2),
      4.8,
      GEM_COLORS[i % 5],
      frame + i * 7,
      alpha,
    );
  }
  (drawGem(kit, to, 7, GEM_COLORS[Math.floor(frame / 3) % 5], frame * 2, alpha), kit.glow(to, 12, GEM_COLORS[0], 0.3 * alpha));
}
// Power Gem, laid over the user's beam (segment; track is on). It hides the 2D glowing particles. Before the beam shows, five
// small gems circle in front of the user. While it shows, drawGemBeam draws it. A hit when the beam was not seen in the last 8
// frames draws its own 10-frame beam from in front of the user to the target. Each hit: six gem spikes fly out of the target
// over 10 frames, a burst and a flash, in colours that move on with each hit.
const POWER_GEM = {
    track: true,
    hideParticles: isGlowing,
    frame(use, kit) {
      const beam = segment(use, kit),
        data = use.data,
        frame = kit.frame;
      if (!beam) {
        if (use.live && !data.fired) {
          const pos = kit.front(use.f, 1.3);
          for (let i = 0; i < 5; i++) {
            const angle = frame * 0.2 + (i * TAU) / 5;
            drawGem(
              kit,
              pos.clone().add(vec3(Math.cos(angle) * 9, 3 + Math.sin(angle * 2) * 3, Math.sin(angle) * 9)),
              2.6,
              GEM_COLORS[i],
              frame + i * 9,
            );
          }
        }
        return;
      }
      ((data.fired = true), (data.seen = frame), drawGemBeam(kit, beam.p0, beam.p1, frame));
    },
    hit(use, kit, hit) {
      const data = use.data,
        user = use.f,
        target = hit.t,
        body = kit.body(target),
        color = GEM_COLORS[hit.n % 5],
        seed = use.seed + hit.n * 19;
      kit.frame - (data.seen ?? -99) < 8 ||
        ((data.fired = true),
        kit.spawn(10, (progress) => drawGemBeam(kit, kit.front(user, 1.3), kit.body(target), kit.frame, 1 - progress * progress)));
      const shardDirs = [];
      for (let i = 0; i < 6; i++)
        shardDirs.push(vec3(kit.srnd(seed, i * 3), kit.srnd(seed, i * 3 + 1), kit.srnd(seed, i * 3 + 2)).normalize());
      (kit.spawn(10, (progress) =>
        shardDirs.forEach((shardDir, index) =>
          kit.spike(
            body.clone().addScaledVector(shardDir, 3 + 13 * easeOut(progress)),
            9 * (1 - progress) + 2,
            3,
            GEM_COLORS[(hit.n + index) % 5],
            1,
            {
              dir: shardDir,
            },
          ),
        ),
      ),
        kit.burst(body, 8, 3.2, [color, GEM_COLORS[(hit.n + 1) % 5], [255, 255, 255]], 24, {
          size: 2.6,
        }),
        kit.flash(body, 12, color, 6, 0.3));
    },
  },
  // The bug type's colours, a healing green, blood red, and the dark olive of the pincers.
  BUG = paletteOf('bug'),
  HEAL_GREEN = [
    [110, 230, 130],
    [190, 255, 190],
    [240, 255, 240],
    [40, 160, 80],
  ],
  BLOOD_RED = [214, 50, 70],
  PINCER_DARK = [66, 92, 14];
/**
 * Two pincers closing around centre, flat at its height: each an arc from 0.5 rad off the side of centre that dir points away
 * from, around to (2 + 0.8 × grip) rad off it, so at grip 1 the tips almost meet on the side dir points to; the arcs pull in
 * from 2 × radius (grip 0) to 1.05 × radius (grip 1). Each is a thick dark arc between a bug green arc above and a dark one below,
 * with five teeth on its inner edge and, at its tip, a long white fang over a dark one. thickness scales the parts.
 */
function drawPincers(kit, centre, dir, radius, grip, alpha = 1, thickness = 4) {
  const backAngle = Math.atan2(dir.z, dir.x) + Math.PI,
    arcRadius = radius * (2 - 0.95 * grip);
  for (const sign of [1, -1]) {
    const baseAngle = backAngle + sign * 0.5,
      tipAngle = backAngle + sign * (2 + 0.8 * grip),
      fromAngle = Math.min(baseAngle, tipAngle),
      toAngle = Math.max(baseAngle, tipAngle);
    (kit.arc(centre, LAY_FLAT, arcRadius, fromAngle, toAngle, thickness * 1.9, PINCER_DARK, alpha, false, 9),
      kit.arc(
        vec3(centre.x, centre.y + thickness, centre.z),
        LAY_FLAT,
        arcRadius * 1.02,
        fromAngle,
        toAngle,
        thickness * 0.7,
        BUG[0],
        alpha,
        false,
        9,
      ),
      kit.arc(
        vec3(centre.x, centre.y - thickness, centre.z),
        LAY_FLAT,
        arcRadius * 1.02,
        fromAngle,
        toAngle,
        thickness * 0.6,
        BUG[3],
        alpha,
        false,
        9,
      ));
    for (let i = 0; i <= 4; i++) {
      const angle = baseAngle + (tipAngle - baseAngle) * (0.14 + i * 0.19),
        pos = vec3(centre.x + Math.cos(angle) * arcRadius * 0.96, centre.y, centre.z + Math.sin(angle) * arcRadius * 0.96);
      kit.spike(pos, thickness * 2.6, thickness * 1.5, i % 2 ? TOOTH_SHADE : TOOTH, alpha, {
        dir: vec3(-Math.cos(angle), i % 2 ? 0.25 : -0.25, -Math.sin(angle)).normalize(),
      });
    }
    const tip = vec3(centre.x + Math.cos(tipAngle) * arcRadius, centre.y, centre.z + Math.sin(tipAngle) * arcRadius),
      tipDir = vec3(
        -Math.sin(tipAngle) * sign - Math.cos(tipAngle) * 0.5,
        0,
        Math.cos(tipAngle) * sign - Math.sin(tipAngle) * 0.5,
      ).normalize();
    (kit.spike(tip, thickness * 5.4, thickness * 2.2, TOOTH, alpha, {
      dir: tipDir,
    }),
      kit.spike(tip, thickness * 2.4, thickness * 2.6, PINCER_DARK, alpha, {
        dir: tipDir,
      }));
  }
}
// Leech Life. It hides the 2D glowing particles and all 2D lights. Until the first hit, pincers snap in front of the user (dir is
// its backward direction, so their tips curl back toward it). Each hit: pincers clamp on the target in 6 frames, squeeze again,
// and fade over the last 6 of 30 frames; 4 frames in an impact and a burst of red; nine drops arc one after another from the
// target back to the user, turning from red to green; 26 frames in, a shock ring at the user's feet and three plus signs rise
// over it.
const LEECH_LIFE = {
    hideParticles: isGlowing,
    hideLights: () => true,
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const user = use.f,
        radius = user.radius || 12;
      drawPincers(
        kit,
        kit.front(user, 1.5),
        kit.fwd(user).negate(),
        radius * 0.55,
        0.5 + 0.5 * Math.sin(use.age * 0.6),
        Math.min(1, use.age / 5),
        2.2,
      );
    },
    hit(use, kit, hit) {
      const target = hit.t,
        user = use.f,
        dir = aim(kit, user, target),
        body = kit.body(target),
        height = kit.H(target),
        scale = sizeOf(kit, target),
        // (drainFrom is the same point as body, taken at the hit.)
        drainFrom = kit.body(target),
        radius = (target.radius || 12) * 1.15 + 3;
      (kit.spawn(30, (progress) => {
        const alpha = progress > 0.8 ? 1 - (progress - 0.8) / 0.2 : 1,
          grip = progress < 0.2 ? easeOut(progress / 0.2) : progress < 0.4 ? 1 - 0.35 * Math.sin(((progress - 0.2) / 0.2) * Math.PI) : 1;
        drawPincers(kit, body, dir, radius, grip, alpha, Math.max(3.4, height * 0.1));
      }),
        after(kit, 4, () => {
          (impact(kit, body, [BUG[0], BUG[1], BUG[2], PINCER_DARK], 0.8 * scale, dir),
            kit.burst(body, 10, 3.2, [BLOOD_RED, [255, 120, 130]], 26, {
              size: 3 * scale,
            }));
        }),
        kit.spawn(44, (progress, age, seed) => {
          const userBody = kit.body(user);
          for (let i = 0; i < 9; i++) {
            const travel = clamp01(progress * 1.5 - i * 0.055);
            if (travel <= 0 || travel >= 1) continue;
            const pos = drainFrom.clone().lerp(userBody, ease(travel));
            ((pos.y += Math.sin(travel * Math.PI) * (16 + 3 * (i % 3))), (pos.x += kit.srnd(seed, i) * 5 * Math.sin(travel * Math.PI)));
            const color = mixColor(BLOOD_RED, HEAL_GREEN[0], travel);
            (kit.ball(pos, 5.4 * (1 - 0.3 * travel), color, 1, {
              yaw: age * 0.3 + i,
            }),
              kit.spike(pos.clone().add(vec3(0, 3.6, 0)), 6, 3.6, color, 1, {
                dir: UP,
              }));
          }
        }),
        after(kit, 26, () => {
          const userBody = kit.body(user),
            userHeight = kit.H(user);
          (kit.shock(kit.feet(user).setY(0.8), 5, 30, HEAL_GREEN[0], 18, 3.4, false),
            kit.spawn(20, (progress) => {
              for (let i = 0; i < 3; i++)
                kit.voxels(
                  'plus',
                  vec3(userBody.x + (i - 1) * 11, userBody.y + userHeight * 0.4 + 14 * easeOut(progress) + (i % 2) * 4, userBody.z),
                  2.4,
                  null,
                  i % 2 ? HEAL_GREEN[1] : HEAL_GREEN[0],
                  1 - progress * progress,
                  false,
                  1,
                );
            }));
        }));
    },
  },
  // Liquidation: a rush in the water type's colours (impact scale 1.5) that hides only the 2D glow particles (keepHalo). While the
  // move is live, ten water cubes circle the user's body, rising. Each hit also raises a ring of water spikes at the target's feet
  // and a burst of water and foam.
  LIQUIDATION = rush({
    type: 'water',
    size: 1.5,
    keepHalo: true,
    aura(use, kit, body, motion, palette, alpha) {
      const user = use.f,
        frame = kit.frame,
        radius = user.radius || 12,
        height = kit.H(user);
      for (let i = 0; i < 10; i++) {
        const jitter = kit.rnd(use.seed, i),
          angle = i * 0.63 + frame * 0.3,
          rise = ((use.age * 1.4 + jitter * height) % height) - height * 0.5;
        kit.box(
          vec3(body.x + Math.cos(angle) * radius * 1.35, body.y + rise, body.z + Math.sin(angle) * radius * 1.35),
          3.4 * (0.7 + 0.5 * jitter),
          i % 3 ? palette[0] : palette[1],
          alpha,
          {
            yaw: angle,
          },
        );
      }
    },
    onHit(use, kit, hit, palette, contact) {
      const target = hit.t;
      (kit.spikes(kit.feet(target), 8, (target.radius || 12) * 1.6, kit.H(target) * 1.2, [palette[0], palette[1], FOAM], 26, {
        ring: true,
        lean: 1.3,
      }),
        kit.burst(contact, 14, 3.6, [palette[0], palette[1], FOAM], 30, {
          size: 3.2,
          up: 1.2,
        }));
    },
  }),
  // The gold of the beak.
  BEAK = [236, 200, 110],
  // Drill Peck: a rush in the flying type's colours with gold for dark (impact scale 1.3; no wedge). While the move is live, a beak
  // of two gold spikes points from the user's head along its motion, spinning, with ten cubes spiralling along it and narrowing to
  // the tip. Each hit also spins eight cubes out in a ring around the contact point, square to the move, over 12 frames.
  DRILL_PECK = rush({
    colors: [FLYING[0], FLYING[1], FLYING[2], BEAK],
    size: 1.3,
    wedge: false,
    aura(use, kit, body, motion, palette, alpha) {
      const user = use.f,
        frame = kit.frame,
        radius = user.radius || 12,
        head = kit.head(user),
        dir = motion.dir,
        [side, up] = sideAndUp(dir),
        drillLength = radius * 3.2,
        spin = frame * 0.7;
      (kit.spike(head, drillLength, radius * 1.25, BEAK, alpha, {
        dir: dir,
        yaw: spin,
      }),
        kit.spike(head, drillLength * 0.8, radius * 1.45, [176, 130, 50], alpha, {
          dir: dir,
          yaw: spin + 0.78,
        }));
      for (let i = 0; i < 10; i++) {
        const share = i / 10,
          angle = spin + i * 0.9,
          orbit = radius * 1 * (1 - share) + 1.5;
        kit.box(
          head
            .clone()
            .addScaledVector(dir, drillLength * share)
            .addScaledVector(side, Math.cos(angle) * orbit)
            .addScaledVector(up, Math.sin(angle) * orbit),
          3.6 * (1 - 0.5 * share),
          i % 2 ? palette[1] : palette[0],
          alpha,
          {
            yaw: angle,
          },
        );
      }
    },
    onHit(use, kit, hit, palette, contact, dir) {
      const [side, up] = sideAndUp(dir);
      kit.spawn(12, (progress, age) => {
        for (let i = 0; i < 8; i++) {
          const angle = i * 0.785 + age * 0.5,
            spread = 6 + 22 * easeOut(progress);
          kit.box(
            contact
              .clone()
              .addScaledVector(side, Math.cos(angle) * spread)
              .addScaledVector(up, Math.sin(angle) * spread)
              .addScaledVector(dir, -6 * progress),
            3 * (1 - progress) + 1,
            i % 2 ? palette[1] : BEAK,
            1 - progress * progress,
            {
              yaw: angle,
            },
          );
        }
      });
    },
  }),
  // Brave Bird's blue: main, light, white, dark.
  BRAVE = [
    [90, 150, 255],
    [170, 214, 255],
    [255, 255, 255],
    [40, 80, 200],
  ],
  // Brave Bird: a rush in blue (impact scale 1.9, wedge 1.1 wide). While the user runs or is in the air (over 6 up), wings of two
  // flat arcs on each side sweep back from its body and flap, and cubes climb around it (swirlUp). Each hit also shoots four bars
  // out from the contact point in an X, square to the move, and a burst.
  BRAVE_BIRD = rush({
    colors: BRAVE,
    size: 1.9,
    wide: 1.1,
    aura(use, kit, body, motion, palette, alpha) {
      const user = use.f,
        radius = user.radius || 12,
        frame = kit.frame;
      if (!motion.hot && !((user.z || 0) > 6)) return;
      const heading = Math.atan2(motion.dir.z, motion.dir.x),
        flap = 0.2 * Math.sin(frame * 0.8),
        wingRadius = radius * 2.6;
      for (const sign of [1, -1])
        (kit.arc(body, LAY_FLAT, wingRadius, heading + sign * (0.9 + flap), heading + sign * (2.6 + flap), 5, palette[0], alpha, false, 8),
          kit.arc(
            body,
            LAY_FLAT,
            wingRadius * 1.25,
            heading + sign * (1.2 + flap),
            heading + sign * (2.7 + flap),
            3,
            palette[1],
            alpha * 0.9,
            false,
            7,
          ));
      swirlUp(kit, use, body, [palette[0], palette[1], palette[3]], 10, 3.4, alpha);
    },
    onHit(use, kit, hit, palette, contact, dir) {
      const quat = facing(dir);
      (kit.spawn(12, (progress) => {
        for (let i = 0; i < 4; i++) {
          const rayDir = vec3(Math.cos(i * 1.571 + 0.785), Math.sin(i * 1.571 + 0.785), 0).applyQuaternion(quat);
          kit.bar(
            contact,
            contact.clone().addScaledVector(rayDir, 10 + 34 * easeOut(progress)),
            4 * (1 - progress) + 1,
            i % 2 ? palette[1] : palette[0],
            1 - progress * progress,
          );
        }
      }),
        kit.burst(contact, 12, 3.2, [palette[1], palette[2], palette[0]], 40, {
          size: 2.6,
          grav: 0.05,
          up: 0.8,
        }));
    },
  }),
  // Move name → def.
  CUSTOM = {
    Psychic: PSYCHIC,
    'Shadow Ball': SHADOW_BALL,
    'Stone Edge': STONE_EDGE,
    Blizzard: BLIZZARD,
    Crunch: CRUNCH,
    'Dark Pulse': DARK_PULSE,
    'Heavy Slam': HEAVY_SLAM,
    Outrage: OUTRAGE,
    'Ice Beam': ICE_BEAM,
    Thunderbolt: THUNDERBOLT,
    'Dragon Claw': DRAGON_CLAW,
    'Giga Impact': GIGA_IMPACT,
    'Iron Head': IRON_HEAD,
    'Flare Blitz': FLARE_BLITZ,
    'Air Slash': AIR_SLASH,
    'Hydro Pump': HYDRO_PUMP,
    'Sludge Wave': SLUDGE_WAVE,
    'Bone Rush': BONE_RUSH,
    'Quick Attack': QUICK_ATTACK,
    Acrobatics: ACROBATICS,
    'Seed Bomb': SEED_BOMB,
    'Future Sight': FUTURE_SIGHT,
    Surf: SURF,
    'Dragon Dance': DRAGON_DANCE,
    'Nasty Plot': NASTY_PLOT,
    Discharge: DISCHARGE,
    'Flash Cannon': FLASH_CANNON,
    Overheat: OVERHEAT,
    Hex: HEX,
    'Sky Uppercut': SKY_UPPERCUT,
    'Power Gem': POWER_GEM,
    'Leech Life': LEECH_LIFE,
    Liquidation: LIQUIDATION,
    'Drill Peck': DRILL_PECK,
    'Brave Bird': BRAVE_BIRD,
  };
export { CUSTOM };
