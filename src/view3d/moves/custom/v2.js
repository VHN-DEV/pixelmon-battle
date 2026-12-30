// Custom 3D moves, set 2: Shadow Ball and Aura Sphere (a charged orb thrown at the target), Dragon Claw (three claw swipes), Hyper
// Beam (a charged beam that ends in a blast), Flamethrower (a flame stream that can set the target ablaze), Thunder Punch (an electric
// fist and a lightning bolt from the sky) and Stone Edge (stone spires out of the ground). moves/table.js reads CUSTOM.
// The file also exports helpers and move builders for the famA–famG move files: sizeOf (all of them), near (famA–famD), gather (famA,
// famC, famD, famE, famG), zig (all but famE), beamNow (famD, famE, famF), cuts and punch (famF). ball, ray, spires and fromOf are
// exported as well, but no other file imports them.
// Each move is a set of hooks (see moves/index.js: use is the move in progress, with user f, target t, data, seed, age, live, hits).

import * as THREE from '/vendor/three/three.bundle.js';
import { V as vec3, pal as paletteOf, clamp01, ease, easeOut, mixc as mixColor } from '/view3d/moves/kit.js';
import { aim, show, roll, perp, after, segment, focus } from '/view3d/moves/arch.js';
// Up, and the white of hot beam cores and bolts.
const Y_AXIS = new THREE.Vector3(0, 1, 0),
  WHITE = [255, 255, 255],
  /** How big the hit effects on a fighter should be: its height (kit.H) over 38, kept within 0.85–2. */
  sizeOf = (kit, fighter) => Math.max(0.85, Math.min(2, kit.H(fighter) / 38)),
  /**
   * The point on the target's body that faces the user: its centre moved back along dir (user to target) by 0.8 of its radius.
   * user is not used.
   */
  near = (kit, user, target, dir) => kit.body(target).addScaledVector(dir, -(target.radius || 12) * 0.8),
  /** A fighter's point named by part: 'foot', 'wing', 'hand', 'mouth', 'face', 'crown', 'chest' or 'tail'; anything else is the mouth. */
  fromOf = (kit, fighter, part) =>
    part === 'foot'
      ? kit.foot(fighter)
      : part === 'wing'
        ? kit.wing(fighter)
        : part === 'hand'
          ? kit.hand(fighter)
          : part === 'mouth'
            ? kit.mouth(fighter)
            : part === 'face'
              ? kit.head(fighter)
              : part === 'crown'
                ? kit.crown(fighter)
                : part === 'chest'
                  ? kit.chest(fighter)
                  : part === 'tail'
                    ? kit.tailTip(fighter)
                    : kit.mouth(fighter);
/**
 * One frame of a charge gathering at pos: a bloom and a small orb that grow with charge (0–1), and seven streaks that fly in to pos
 * from size × 2.6 away, brighter as they arrive. seed turns the streak directions. Call it every frame while charging.
 */
function gather(kit, pos, palette, charge, size = 10, seed = 1) {
  const frame = kit.frame;
  (kit.bloom(pos, size * (0.5 + 0.7 * charge), palette[0], 0.3 + 0.2 * charge),
    kit.orb(pos, size * 0.28 * (0.5 + charge), palette[1], palette[0], 0.9, {
      scroll: 2,
      hot: 0.8,
    }));
  for (let i = 0; i < 7; i++) {
    const phase = (frame * 0.055 + i / 7) % 1,
      angle = i * 2.4 + seed,
      distance = size * 2.6 * (1 - phase),
      dir = vec3(Math.cos(angle), Math.sin(angle * 1.7) * 0.7, Math.sin(angle)).normalize();
    kit.streak(pos.clone().addScaledVector(dir, distance), dir.clone().negate(), 5 + 5 * phase, 1.4, palette[2], palette[1], 0.9 * phase);
  }
}
/**
 * Builds a thrown energy ball that follows the move's 2D projectile (track, focus). opts: colors or type (the palette), r (radius, 7),
 * from (the part it starts at; default the hand, or the mouth if the user has no hands), dark (a dark core and no bloom), burst (hit
 * size, 1.4), onHit(use, kit, hit, palette, point, scale) for more hit effects, multi (follow a new ball after each hit).
 * Before the projectile shows, a charge gathers at that part. While the projectile is still close to the user the ball stays at the
 * part and grows; once it moves away the ball flies along it (eased out of the part over 10 frames) with two trails, shedding flames
 * every other frame. Three slashes spin around it the whole time. A ball lost for more than 6 frames in flight bursts where it was.
 * A hit gives a hit effect, flames, a fading orb and a pool of light at the target's feet. The 2D glow particles and lights are hidden.
 */
const ball = (opts = {}) => ({
    track: true,
    hideLights: () => true,
    hideParticles: (particle) => particle.shape === 'glow',
    frame(use, kit) {
      const data = use.data,
        palette = opts.colors || paletteOf(opts.type || use.move?.type),
        user = use.f,
        frame = kit.frame,
        radius = opts.r || 7;
      // data.st: unset before the projectile shows, 'charge' while it is near the user, 'fly' after that, 'done' once it hit or was lost.
      if (data.st === 'done') return;
      const part = opts.from || (kit.hasHands(user) ? 'hand' : 'mouth'),
        tracked = focus(use);
      if (!tracked) {
        data.st === 'fly' && data.lost > 6 && data.pos
          ? (kit.strikeHit(data.pos, palette, 0.8), (data.st = 'done'))
          : use.live && !data.st && gather(kit, fromOf(kit, user, part), palette, Math.min(1, use.age / 16), radius * 1.2, use.seed);
        return;
      }
      // It is thrown once the projectile is 18 px beyond the user's radius from the middle of its body (board coordinates);
      // data.k numbers the throws so each gets its own kit.launch ease.
      (data.st || (data.st = 'charge'),
        data.st === 'charge' &&
          Math.hypot(tracked.x - user.x, tracked.y - (user.y - (user.bodyH || 30) * 0.5)) > (user.radius || 12) + 18 &&
          ((data.st = 'fly'), (data.k = (data.k || 0) + 1)));
      let goal = kit.lift(tracked.x, tracked.y);
      ((goal = data.st === 'charge' ? fromOf(kit, user, part) : kit.launch(use, 'ball' + data.k, goal, user, part, 10)),
        (data.pos = data.pos ? data.pos.lerp(goal, 0.7) : goal));
      const pos = data.pos,
        grow = data.st === 'charge' ? 0.3 + 0.7 * Math.min(1, use.age / 16) : 1,
        size = radius * grow,
        pulse = 1 + 0.06 * Math.sin(frame * 0.9);
      (opts.dark
        ? (kit.orb(pos, size * 0.95, palette[3], [10, 5, 20], 1, {
            add: false,
            scroll: 0.8,
            hot: 0,
          }),
          kit.shell(pos, size * 1.1 * pulse, palette[0], palette[3], 0.9, {
            scroll: 1.4,
            erode: 0.25,
            hot: 0,
            seed: use.seed % 7,
          }))
        : (kit.orb(pos, size * 0.9 * pulse, palette[1], palette[0], 0.95, {
            scroll: 1.4,
            tileU: 2,
            hot: 0.7,
            erode: 0.1,
            seed: use.seed % 7,
          }),
          kit.shell(pos, size * 1.25 * pulse, palette[1], palette[0], 0.6, {
            scroll: 0.9,
            erode: 0.3,
          })),
        opts.dark || kit.bloom(pos, size * 2.2, palette[0], 0.22),
        kit.light(pos, palette[1], 0.7, 80));
      for (let i = 0; i < 3; i++) {
        const angle = frame * 0.33 + i * 2.1,
          quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(angle * 0.7, angle, i));
        kit.slash(pos, quat, size * 1.45, palette[1], palette[0], 0.7, {
          head: 0.95,
          tail: 0.25,
          scroll: 3,
          hot: 0.4,
        });
      }
      if (data.st === 'charge') gather(kit, pos, palette, grow, size * 1.3, use.seed);
      else if (
        (kit.trail('ball' + use.id, pos, size * 0.8, palette[1], palette[0], 16),
        kit.trail(
          'ball2' + use.id,
          pos.clone().add(vec3(0, Math.sin(frame * 0.7) * size * 0.5, 0)),
          size * 0.4,
          palette[0],
          palette[3],
          22,
        ),
        frame % 2 === 0)
      ) {
        const origin = pos.clone();
        kit.spawn(14, (progress, age, seed) =>
          kit.flame(
            origin
              .clone()
              .add(vec3(kit.srnd(seed, 1) * size * 0.5, kit.srnd(seed, 2) * size * 0.5 + age * 0.15, kit.srnd(seed, 3) * size * 0.5)),
            size * 0.7 * (1 - progress * 0.5),
            palette[1],
            palette[3],
            0.5 * (1 - progress),
            0.2 + progress * 0.7,
            seed,
          ),
        );
      }
    },
    hit(use, kit, hit) {
      const data = use.data,
        palette = opts.colors || paletteOf(opts.type || use.move?.type),
        target = hit.t,
        dir = aim(kit, {
          f: use.f,
          t: target,
        }),
        point = near(kit, use.f, target, dir),
        scale = (opts.burst || 1.4) * sizeOf(kit, target) * 0.8;
      (kit.strikeHit(point, palette, scale, dir, {
        h: hit,
        dark: opts.dark,
      }),
        kit.blaze(point, 9, 7 * scale * (0.85 + 0.4 * kit.weight(hit)), palette[1], palette[3], 22, 12 * scale, 0.4),
        kit.spawn(20, (progress) => {
          (kit.orb(point, (5 + 15 * easeOut(progress)) * scale, palette[0], palette[3], 0.65 * (1 - progress) ** 1.6, {
            erode: 0.15 + progress * 0.8,
            scroll: 2,
            hot: 0.5,
          }),
            opts.dark &&
              kit.orb(point, (4 + 12 * easeOut(progress)) * scale, palette[3], [8, 4, 16], 0.9 * (1 - progress), {
                add: false,
                erode: 0.2 + progress * 0.75,
                hot: 0,
              }));
        }));
      const feet = kit.feet(target).setY(0.6);
      if (
        (kit.spawn(40, (progress) =>
          kit.pool(
            feet,
            (target.radius || 12) * 1.8 * (0.6 + 0.4 * easeOut(progress * 3)),
            palette[0],
            palette[3],
            0.55 * (1 - progress) ** 1.2,
            {
              erode: 0.25 + progress * 0.5,
              add: !opts.dark,
            },
          ),
        ),
        opts.onHit)
      )
        try {
          opts.onHit(use, kit, hit, palette, point, scale);
        } catch {}
      // With multi, clear focus()'s tracking (v, last) and the ball so the next projectile starts fresh.
      opts.multi ? ((data.v = null), (data.last = null), (data.pos = null), (data.st = null)) : (data.st = 'done');
    },
  }),
  /**
   * Builds slash cuts on each hit. opts: colors or type, from (the part that glows; default the hand, or the mouth), size (1), n (cuts
   * per hit, 3), spread (gap between cuts as a share of their length, 0.36), cross (the tilt flips between hits and every other cut is
   * turned 90°, so they cross), power (hit effect size, 1). Until the first hit, three streaks glow at that part, pointing forward and
   * up. Each hit draws n parallel slashes over the target's near side that sweep in fast and fade from the tail; the hit effect and a
   * spray of sparks come 2 frames later.
   */
  cuts = (opts = {}) => ({
    hideLights: () => true,
    frame(use, kit) {
      if (!use.live || use.hits.length) return;
      const palette = opts.colors || paletteOf(opts.type || use.move?.type),
        pos = fromOf(kit, use.f, opts.from || (kit.hasHands(use.f) ? 'hand' : 'mouth')),
        grow = Math.min(1, use.age / 12),
        frame = kit.frame;
      kit.bloom(pos, 7 + 6 * grow, palette[1], 0.6);
      for (let i = 0; i < 3; i++)
        kit.streak(
          pos.clone().add(vec3(0, (i - 1) * 3.2, 0)),
          vec3(Math.cos(use.f.ang), 0.5, Math.sin(use.f.ang)).normalize(),
          9 + 4 * Math.sin(frame * 0.8 + i),
          1.6,
          palette[2],
          palette[0],
          0.9 * grow,
        );
    },
    hit(use, kit, hit) {
      const palette = opts.colors || paletteOf(opts.type || use.move?.type),
        target = hit.t,
        dir = aim(kit, {
          f: use.f,
          t: target,
        }),
        scale = sizeOf(kit, target) * (opts.size || 1),
        point = near(kit, use.f, target, dir),
        length = kit.H(target) * 0.62 * (opts.size || 1),
        count = opts.n || 3,
        seed = use.seed + hit.n * 131,
        // The cuts' roll (radians): ±0.78 by hit with cross; otherwise 0.5 ± 0.35 at random, turned 1.9 more on odd hits.
        tilt = opts.cross ? (hit.n % 2 ? -0.78 : 0.78) : 0.5 + kit.srnd(seed, 1) * 0.35 + (hit.n % 2 ? 1.9 : 0),
        facing = show(dir);
      for (let i = 0; i < count; i++) {
        const offset = (i - (count - 1) / 2) * length * (opts.spread ?? 0.36),
          quat = roll(facing, tilt + (opts.cross && i % 2 ? Math.PI / 2 : 0)),
          centre = point
            .clone()
            .addScaledVector(vec3(0, 1, 0).applyQuaternion(quat), offset)
            .addScaledVector(vec3(1, 0, 0).applyQuaternion(quat), -length * 0.55);
        kit.spawn(16, (progress) => {
          const head = easeOut(Math.min(1, progress * 3.2)) * 1.1,
            tail = progress < 0.3 ? -0.2 : ((progress - 0.3) / 0.7) * 0.9,
            alpha = progress < 0.5 ? 1 : 1 - (progress - 0.5) / 0.5;
          (kit.slash(centre, quat, length * 1.1, palette[1], palette[0], alpha, {
            head: head,
            tail: tail,
            scroll: 2.5,
            hot: 0.55,
            erode: progress * 0.5,
          }),
            kit.slash(centre, quat, length * 1.28, palette[0], palette[3], alpha * 0.7, {
              head: head,
              tail: tail - 0.1,
              scroll: 1.6,
              hot: 0,
              erode: 0.15 + progress * 0.6,
            }));
        });
      }
      after(kit, 2, () => {
        (kit.strikeHit(point, palette, scale * (opts.power || 1), dir, {
          h: hit,
        }),
          kit.sparks(point, 10, 4.5, WHITE, palette[1], 16, {
            dir: vec3(0, 1, 0).applyQuaternion(roll(facing, tilt)),
            spread: 0.5,
            len: 9,
            w: 1.8,
          }));
      });
    },
  }),
  /**
   * Builds a beam that follows the move's 2D beam (track, segment). opts: colors or type, w (width, 5), from (the part it starts at,
   * default the mouth; used only when the model has a mouth point), style ('fire' for a flame look, see beamNow). Before the beam
   * shows, a charge gathers at that part. While it shows, beamNow draws it each frame; the camera kicks when it starts (and every 12
   * frames for beams 6 wide or more), and wide beams light the user's rim. A hit when the beam was not seen in the last 8 frames draws
   * a fading beam for 12 frames instead. Every other hit gives a hit effect at the target's body. The 2D glow particles are hidden,
   * and for non-fire beams also particles that glow more than 2.
   */
  ray = (opts = {}) => ({
    track: true,
    hideLights: () => true,
    hideParticles: (particle) => particle.shape === 'glow' || (opts.style !== 'fire' && particle.glow > 2),
    frame(use, kit) {
      const palette = opts.colors || paletteOf(opts.type || use.move?.type),
        line = segment(use, kit),
        width = opts.w || 5,
        frame = kit.frame,
        data = use.data,
        origin = fromOf(kit, use.f, opts.from || 'mouth');
      if (!line) {
        use.live && !data.fired && gather(kit, origin, palette, Math.min(1, use.age / 22), width * 1.6, use.seed);
        return;
      }
      (kit.at(use.f, 'mouth') && (line.p0 = origin),
        data.fired ? width >= 6 && frame % 12 === 0 && kit.cam(0.12) : kit.cam(Math.min(0.9, 0.12 * width)),
        (data.fired = true),
        (data.seen = frame),
        beamNow(kit, opts, palette, line.p0, line.p1, width, frame, use.seed, 1),
        width >= 6 &&
          kit.rim(use.f, palette, 0.5 + 0.1 * Math.sin(frame * 0.8), {
            light: false,
          }));
    },
    hit(use, kit, hit) {
      const palette = opts.colors || paletteOf(opts.type || use.move?.type),
        data = use.data,
        body = kit.body(hit.t),
        width = opts.w || 5;
      if (!(kit.frame - (data.seen ?? -99) < 8)) {
        data.fired = true;
        const user = use.f,
          target = hit.t;
        kit.spawn(12, (progress, age, seed) =>
          beamNow(
            kit,
            opts,
            palette,
            fromOf(kit, user, opts.from || 'mouth'),
            kit.body(target),
            width,
            kit.frame,
            seed,
            1 - progress * progress,
          ),
        );
      }
      hit.n % 2 === 0 &&
        kit.strikeHit(
          body,
          palette,
          (0.9 * (opts.w || 5)) / 5,
          aim(kit, {
            f: use.f,
            t: hit.t,
          }),
          {
            smoke: hit.n === 0 ? void 0 : false,
            h: hit,
            mark: hit.n === 0,
          },
        );
    },
  });
/**
 * Draws one frame of a beam from from to to: a white-hot core, a glowing tube and a soft outer tube, pairs of slashes running along it,
 * a flare and an orb at the start, an orb and a shell at the end, lights, sparks every other frame and smoke every 5 frames. With
 * opts.style 'fire' it leaves out the core, the slashes and both orbs, and blazes at the end instead. alpha fades it all; seed is not
 * used.
 */
function beamNow(kit, opts, palette, from, to, width, frame, seed, alpha) {
  const dir = to.clone().sub(from),
    length = dir.length();
  if (length < 2) return;
  dir.multiplyScalar(1 / length);
  const flicker = 0.9 + 0.1 * Math.sin(frame * 1.7),
    isFire = opts.style === 'fire';
  (isFire ||
    (kit.tube(from, to, width * 0.2 * flicker, WHITE, palette[1], alpha, {
      scroll: 4,
      hot: 1,
      tileU: length / 30,
    }),
    kit.tube(from, to, width * 0.5 * flicker, palette[1], palette[0], alpha * 0.85, {
      scroll: 3,
      tileU: length / 36,
      erode: 0.15,
      seed: 0.3,
      hot: 0.3,
    })),
    kit.tube(from, to, width * (isFire ? 0.7 : 0.85), palette[0], palette[3], alpha * 0.4, {
      scroll: 2.2,
      tileU: length / 44,
      erode: 0.45,
      seed: 0.7,
      hot: 0,
    }));
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
  if (!isFire)
    for (let i = 0, count = Math.ceil(length / 38); i < count; i++) {
      const along = (i * 38 + frame * 5) % length,
        fade = alpha * 0.7 * Math.min(1, (length - along) / 20) * Math.min(1, along / 12);
      for (const flip of [0, Math.PI])
        kit.slash(
          from.clone().addScaledVector(dir, along),
          roll(quat, frame * 0.2 + i + flip),
          width * 1.15,
          palette[1],
          palette[0],
          fade,
          {
            head: 1.2,
            tail: -0.3,
            hot: 0.2,
            scroll: 2,
          },
        );
    }
  if (
    (kit.flare(from, width * 2.4 * flicker, WHITE, palette[1], 0.85 * alpha, frame * 0.11),
    kit.bloom(from, width * 2, palette[0], 0.3 * alpha),
    isFire ||
      kit.orb(from, width * 0.7, palette[2], palette[1], alpha, {
        scroll: 3,
        hot: 0.9,
      }),
    isFire
      ? (frame % 2 === 0 && kit.blaze(to, 3, width * 1.5, palette[1], palette[3], 16, width * 1.6, 0.5),
        kit.bloom(to, width * 2.2, palette[0], 0.2 * alpha))
      : (kit.orb(to, width * 1.1 * flicker, palette[1], palette[0], 0.9 * alpha, {
          scroll: 3,
          erode: 0.2,
          hot: 0.7,
        }),
        kit.shell(to, width * 1.9 * (1 + 0.15 * Math.sin(frame * 0.9)), palette[1], palette[0], 0.6 * alpha, {
          erode: 0.3,
          scroll: 2,
        }),
        kit.bloom(to, width * 2.6, palette[0], 0.25 * alpha)),
    kit.light(from, palette[1], 0.7 * alpha, 90),
    kit.light(to, palette[1], 0.9 * alpha, 100),
    frame % 2 === 0 &&
      kit.sparks(to, 4, 3.4, palette[2], palette[1], 12, {
        dir: dir.clone().negate(),
        spread: 1.3,
        len: 7,
        w: 1.5,
      }),
    frame % 5 === 0)
  ) {
    const smokeAt = to.clone();
    kit.billow(smokeAt, 2, width * 0.9, mixColor(palette[3], [80, 80, 90], 0.5), [30, 30, 36], 22, width, 0.5, 0.5);
  }
}
/**
 * Builds a glowing fist. opts: colors or type, from (the part that glows; default the hand, or a point in front of a user with no
 * hands), size (1), bolts (add small lightning). While the move is live the fist glows and leaves a trail, with two small bolts every
 * other frame when bolts is set. Each hit stretches a cone of light from the near side of the target along the punch, sends out two
 * rings 3 frames apart and gives a hit effect; with bolts, lightning crackles out of that point every other frame for 16 frames.
 */
const punch = (opts = {}) => ({
  hideLights: () => true,
  frame(use, kit) {
    if (!use.live) return;
    const palette = opts.colors || paletteOf(opts.type || use.move?.type),
      user = use.f,
      fist = opts.from ? fromOf(kit, user, opts.from) : kit.hasHands(user) ? kit.hand(user) : kit.front(user, 1.2),
      frame = kit.frame,
      grow = Math.min(1, use.age / 10);
    if (
      (kit.orb(fist, 3.4 + 1.6 * grow, palette[2], palette[1], 0.95, {
        scroll: 3,
        hot: 0.9,
      }),
      kit.shell(fist, 6 + 2 * grow, palette[1], palette[0], 0.7, {
        scroll: 2,
        erode: 0.2,
      }),
      kit.bloom(fist, 9, palette[0], 0.25),
      kit.light(fist, palette[1], 0.6, 70),
      kit.trail('fist' + use.id, fist, 4.2, palette[1], palette[0], 12),
      opts.bolts && frame % 2 === 0)
    )
      for (let i = 0; i < 2; i++) {
        const angle = kit.rnd(frame, i) * 6.283,
          end = fist.clone().add(vec3(Math.cos(angle) * 12, kit.srnd(frame, i + 3) * 10, Math.sin(angle) * 12));
        zig(kit, fist, end, 0.9, WHITE, palette[0], frame * 7 + i, 3.5, 4, 1);
      }
  },
  hit(use, kit, hit) {
    const palette = opts.colors || paletteOf(opts.type || use.move?.type),
      target = hit.t,
      dir = aim(kit, {
        f: use.f,
        t: target,
      }),
      scale = sizeOf(kit, target) * (opts.size || 1),
      point = near(kit, use.f, target, dir),
      seed = use.seed + hit.n * 77,
      // (facing is not used.)
      facing = show(dir);
    kit.spawn(12, (progress) => {
      const reach = 46 * scale * easeOut(progress);
      kit.cone(
        point.clone().addScaledVector(dir, reach),
        dir.clone().negate(),
        9 * scale * (1 - progress * 0.5),
        reach,
        palette[1],
        palette[0],
        0.85 * (1 - progress) ** 1.4,
        {
          scroll: 4,
          erode: 0.2 + progress * 0.6,
          hot: 0.5,
        },
      );
    });
    for (let i = 0; i < 2; i++)
      after(kit, i * 3, () =>
        kit.spawn(14, (progress) =>
          kit.part(
            'ring',
            point.clone().addScaledVector(dir, 6 + i * 10),
            (10 + i * 5 + 22 * easeOut(progress)) * scale,
            palette[1],
            palette[0],
            0.85 * (1 - progress) ** 1.3,
            {
              add: true,
            },
          ),
        ),
      );
    (kit.strikeHit(point, palette, scale * 1.25, dir, {
      h: hit,
    }),
      opts.bolts &&
        kit.spawn(16, (progress, age) => {
          if (!(age % 2))
            for (let j = 0; j < 5; j++) {
              const angle = kit.rnd(seed + age, j) * 6.283,
                end = point
                  .clone()
                  .add(vec3(Math.cos(angle) * 30 * scale, kit.srnd(seed + age, j + 5) * 22 * scale + 6, Math.sin(angle) * 30 * scale));
              zig(kit, point, end, 1.5 * (1 - progress * 0.6), WHITE, palette[0], seed + age * 3 + j, 6, 5, 1 - progress);
            }
        }));
  },
});
/**
 * Draws one frame of a lightning bolt from from to to: segments tubes whose inner joints are pushed up to jitter away at random
 * (by seed), a core of colorA fading to colorB and a wider, fainter colorB glow around it.
 */
function zig(kit, from, to, width, colorA, colorB, seed, jitter = 6, segments = 6, alpha = 1) {
  let prev = from.clone();
  for (let i = 1; i <= segments; i++) {
    const share = i / segments,
      point = from.clone().lerp(to, share);
    (i < segments &&
      ((point.x += kit.srnd(seed, i * 3) * jitter),
      (point.y += kit.srnd(seed, i * 3 + 1) * jitter),
      (point.z += kit.srnd(seed, i * 3 + 2) * jitter)),
      kit.tube(prev, point, width, colorA, colorB, alpha, {
        scroll: 6,
        hot: 1,
        tileU: 0.6,
      }),
      kit.tube(prev, point, width * 2.4, colorB, colorB, alpha * 0.3, {
        scroll: 4,
        hot: 0,
        erode: 0.3,
      }),
      (prev = point));
  }
}
/**
 * Builds spires bursting up under the target. opts: colors or type, glow (the crack colour, orange), h (height as a share of the
 * target's, 1.35), n (spires, 7). Until the first hit or miss, a dark pool spreads at the target's feet with five glowing cracks and
 * bits of debris. Each hit raises spires with rocks at their base (see eruptSpires); the first miss raises smaller ones short of the
 * target, without a hit effect.
 */
const spires = (opts = {}) => ({
  hideLights: () => true,
  frame(use, kit) {
    if (!use.live || use.hits.length || use.missed) return;
    const palette = opts.colors || paletteOf(opts.type || use.move?.type),
      glow = opts.glow || [255, 170, 60],
      target = use.t,
      feet = kit.feet(target).setY(0.5),
      grow = Math.min(1, use.age / 20),
      radius = (target.radius || 12) * 1.5;
    kit.pool(feet, radius * (0.5 + 0.6 * grow), mixColor(palette[3], [20, 14, 10], 0.5), [10, 8, 6], 0.55 * grow, {
      erode: 0.35,
    });
    for (let i = 0; i < 5; i++) {
      const angle = i * 1.257 + use.seed,
        end = vec3(feet.x + Math.cos(angle) * radius * (0.5 + grow), 0.6, feet.z + Math.sin(angle) * radius * (0.5 + grow));
      kit.crack(feet.clone().setY(0.6), end, 2.2, glow, palette[3], 0.9 * grow, {
        add: true,
        head: grow * 1.2,
        hot: 0.5,
      });
    }
    kit.frame % 3 === 0 &&
      kit.debris(feet, 1, 0.8, palette[1], palette[3], 16, {
        size: 1.2,
        up: 1.6,
      });
  },
  hit(use, kit, hit) {
    eruptSpires(use, kit, hit.t, opts, hit.n, 1);
  },
  miss(use, kit, hit) {
    use.data.missShown || ((use.data.missShown = true), eruptSpires(use, kit, hit.t || use.t, opts, 0, 0.55, true));
  },
});
/**
 * Spires out of the ground at the target's feet (moved 2.2 radii back toward the user on a miss): a tall one in the middle and the
 * rest leaning out around it, up in 6 frames, sinking back over the last quarter of 52 frames. Also a glowing shell and pool, six
 * cracks, debris, dust and a camera kick; on a hit, a hit effect, sparks and a light at the target. scale (1 for a hit, 0.55 for a
 * miss) sizes the spires, debris and dust.
 */
function eruptSpires(use, kit, target, opts, hitIndex, scale, isMiss) {
  const palette = opts.colors || paletteOf(opts.type || use.move?.type),
    glow = opts.glow || [255, 170, 60],
    feet = kit.feet(target).setY(0),
    height = kit.H(target) * (opts.h || 1.35) * scale,
    radius = (target.radius || 12) * 1.25,
    count = opts.n || 7,
    seed = use.seed + hitIndex * 91,
    dir = aim(kit, {
      f: use.f,
      t: target,
    });
  (isMiss && feet.addScaledVector(dir, -radius * 2.2),
    kit.spawn(52, (progress, age) => {
      const rise = easeOut(Math.min(1, age / 6)),
        standing = progress > 0.75 ? 1 - ease((progress - 0.75) / 0.25) : 1,
        fade = progress > 0.85 ? (1 - progress) / 0.15 : 1;
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * 6.283 + kit.rnd(seed, i) * 0.6,
          distance = i === 0 ? 0 : radius * (0.45 + 0.6 * kit.rnd(seed, i + 20)),
          spireHeight = height * (i === 0 ? 1 : 0.5 + 0.45 * kit.rnd(seed, i + 40)) * rise * standing,
          lean = vec3(Math.cos(angle) * 0.34 * (i ? 1 : 0), 1, Math.sin(angle) * 0.34 * (i ? 1 : 0)).normalize(),
          base = vec3(feet.x + Math.cos(angle) * distance, -1, feet.z + Math.sin(angle) * distance);
        (kit.spire(base, lean, spireHeight * 0.26, spireHeight, palette[1], palette[3], fade, {
          seed: i * 0.21,
        }),
          kit.rock(
            base.clone().setY(spireHeight * 0.12),
            [spireHeight * 0.3, spireHeight * 0.2, spireHeight * 0.3],
            palette[0],
            palette[3],
            fade,
            {
              yaw: angle,
              seed: i * 0.4,
            },
          ));
      }
      if (age < 10) {
        const share = age / 10;
        kit.shell(feet.clone().setY(height * 0.3), radius * (1 + 1.6 * easeOut(share)), glow, palette[0], 0.6 * (1 - share), {
          erode: 0.3 + share * 0.5,
        });
      }
      kit.pool(feet.clone().setY(0.5), radius * 1.7, glow, palette[3], 0.5 * fade * (1 - progress * 0.6), {
        add: true,
        erode: 0.3 + progress * 0.4,
        hot: 0.4,
      });
    }));
  for (let i = 0; i < 6; i++) {
    const angle = i * 1.047 + seed;
    kit.spawn(40, (progress) =>
      kit.crack(
        feet.clone().setY(0.6),
        vec3(feet.x + Math.cos(angle) * radius * 2.6, 0.6, feet.z + Math.sin(angle) * radius * 2.6),
        2.6,
        glow,
        palette[3],
        (1 - progress) ** 1.2,
        {
          add: true,
          head: easeOut(progress * 4) * 1.2,
          erode: 0.2 + progress * 0.5,
          hot: 0.5,
          seed: i * 0.3,
        },
      ),
    );
  }
  if (
    (kit.debris(feet.clone().setY(2), 9, 2.4 * Math.sqrt(scale), palette[1], palette[3], 40, {
      size: 2.6 * scale,
      up: 1.5,
    }),
    kit.billow(
      feet.clone().setY(3),
      7,
      7 * scale,
      mixColor(palette[1], [200, 190, 170], 0.5),
      mixColor(palette[3], [70, 60, 50], 0.5),
      40,
      radius * 1.2,
      0.35,
      0.7,
    ),
    kit.cam(isMiss ? 0.25 : 0.5),
    !isMiss)
  ) {
    const body = kit.body(target);
    (kit.strikeHit(body, palette, 1.2 * sizeOf(kit, target), vec3(0, 1, 0), {
      ring: false,
      mark: false,
    }),
      kit.sparks(feet.clone().setY(4), 10, 4, glow, palette[0], 18, {
        up: 1.2,
        len: 7,
      }),
      kit.light(body, glow, 1, 90));
  }
}
// Helpers of the seven moves in CUSTOM.
const TAU = Math.PI * 2,
  X_AXIS = new THREE.Vector3(1, 0, 0),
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
  dirToCamera = (kit, pos) => (kit.toCam ? kit.toCam(pos) : vec3(0, 0.35, 1).normalize()),
  // [light, dark] pairs: pale dust, near black scorch (cracks and burn marks) and brown gravel.
  DUST = [
    [204, 184, 150],
    [112, 94, 70],
  ],
  SCORCH = [
    [52, 36, 24],
    [22, 15, 10],
  ],
  GRAVEL = [
    [176, 150, 112],
    [70, 54, 38],
  ];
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
/**
 * A burn mark on the ground under pos for life frames, fading over the last 35%: a cracks decal (opts.cell) and a splat (unless
 * opts.splat is false) in opts.dark (default SCORCH), plus, with a palette, glowing cracks for the first opts.hotFor (0.35) of its life
 * and a glow pool for 30 frames.
 */
function scorchGround(kit, pos, radius, palette, life = 100, opts = {}) {
  const decalPos = vec3(pos.x, 0.66, pos.z),
    // The kit's spawn counter as a seed, so each mark is turned differently.
    rotation = kit.rnd(kit.serial || 1, 3) * TAU,
    dark = opts.dark || SCORCH,
    hotFor = opts.hotFor ?? 0.35;
  (kit.spawn(life, (progress) => {
    const fade = progress < 0.65 ? 1 : 1 - (progress - 0.65) / 0.35;
    (kit.decal?.(decalPos, radius * (0.85 + 0.15 * easeOut(progress * 6)), opts.cell || 'cracks', dark[0], dark[1], 0.85 * fade, {
      rot: rotation,
      erode: progress * 0.4,
    }),
      opts.splat !== false &&
        kit.decal?.(vec3(decalPos.x, 0.62, decalPos.z), radius * 1.3, 'splat', dark[0], dark[1], 0.55 * fade, {
          rot: rotation + 1,
          erode: 0.2 + progress * 0.4,
        }),
      palette &&
        progress < hotFor &&
        kit.decal?.(
          vec3(decalPos.x, 0.78, decalPos.z),
          radius * 0.95,
          opts.cell || 'cracks',
          palette[1],
          palette[3],
          0.65 * (1 - progress / hotFor),
          {
            add: true,
            rot: rotation,
          },
        ));
  }),
    palette && kit.glowPool && kit.spawn(30, (progress) => kit.glowPool(decalPos, radius * 2, palette[0], 0.22 * (1 - progress))));
}
// count curling smoke puffs of radius at pos, spread over 0.7 of the radius.
function billowSmoke(kit, pos, count, radius, colorA, colorB, life = 80, rise = 0.9) {
  kit.billow(pos, count, radius, colorA, colorB, life, radius * 0.7, rise, 0.75, {
    curl: 0.9,
  });
}
// Shadow Ball's body for one frame (energyOrb's opts.body): a dark purple pulsing core inside dark and glowing shells, five wisps
// circling it, two spinning slashes and a faint bloom.
function drawShadowBall(kit, pos, radius, frame, palette) {
  const pulse = 1 + 0.07 * Math.sin(frame * 0.8);
  (kit.shell(pos, radius * 1.45 * pulse, [60, 22, 98], [14, 6, 26], 0.5, {
    add: false,
    scroll: -1.1,
    erode: 0.5,
    hot: 0,
  }),
    kit.orb(pos, radius * 0.9 * pulse, [46, 18, 78], [8, 3, 16], 1, {
      add: false,
      scroll: 1.8,
      tileU: 3,
      hot: 0,
      seed: 0.3,
    }),
    kit.orb(pos, radius * 0.96 * pulse, palette[0], palette[3], 0.22, {
      scroll: 2.6,
      tileU: 2,
      erode: 0.55,
      hot: 0,
      seed: 0.6,
    }),
    kit.shell(pos, radius * 1.14 * pulse, palette[1], palette[0], 0.5, {
      scroll: 1.3,
      erode: 0.3,
      hot: 0,
    }));
  for (let i = 0; i < 5; i++) {
    const angle = frame * 0.12 + i * 1.257,
      elevation = Math.sin(frame * 0.07 + i * 2) * 0.6,
      dir = vec3(Math.cos(angle) * Math.cos(elevation), Math.sin(elevation), Math.sin(angle) * Math.cos(elevation));
    kit.part('wisp', pos.clone().addScaledVector(dir, radius * 1.35), radius * 0.8, palette[0], palette[3], 0.32, {
      add: true,
      rot: angle + Math.PI / 2,
    });
  }
  for (let i = 0; i < 2; i++) {
    const angle = frame * 0.3 + i * 3.1,
      quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(angle * 0.7, angle, i));
    kit.slash(pos, quat, radius * 1.5, palette[1], palette[0], 0.35, {
      head: 0.95,
      tail: 0.25,
      scroll: 3,
      hot: 0.1,
    });
  }
  (kit.bloom(pos, radius * 2.2, palette[0], 0.07), kit.light(pos, palette[1], 0.8, 90));
}
// Aura Sphere's body for one frame (energyOrb's opts.body): a blue pulsing core with a brighter layer, a flare, dark and glowing
// shells, and three slashes spinning both ways.
function drawAuraSphere(kit, pos, radius, frame, palette) {
  const pulse = 1 + 0.06 * Math.sin(frame * 0.9);
  (kit.shell(pos, radius * 1.38, palette[3], [6, 18, 70], 0.45, {
    add: false,
    scroll: -0.8,
    erode: 0.55,
    hot: 0,
  }),
    kit.orb(pos, radius * 0.9 * pulse, palette[0], palette[3], 1, {
      add: false,
      scroll: 2.2,
      tileU: 3,
      hot: 0,
      seed: 0.5,
    }),
    kit.orb(pos, radius * 0.96 * pulse, palette[1], palette[0], 0.45, {
      scroll: 3,
      tileU: 2,
      erode: 0.4,
      hot: 0.2,
      seed: 0.1,
    }),
    kit.flare(pos, radius * 0.95, palette[2], palette[1], 0.45, frame * 0.09),
    kit.shell(pos, radius * 1.2 * pulse, palette[1], palette[0], 0.65, {
      scroll: 1,
      erode: 0.3,
      hot: 0.1,
    }));
  for (let i = 0; i < 3; i++) {
    const angle = frame * (i % 2 ? -0.34 : 0.3) + i * 2.1,
      quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(angle * 0.7 + i, angle, i * 0.6));
    kit.slash(pos, quat, radius * 1.5, palette[1], palette[0], 0.65, {
      head: 0.95,
      tail: 0.25,
      scroll: 3.2,
      hot: 0.25,
    });
  }
  (kit.bloom(pos, radius * 2, palette[0], 0.16), kit.light(pos, palette[1], 0.8, 90));
}
/**
 * One frame of an orb charging at pos, as strong as grow (0–1): a rim on the user, a glow pool, two rings facing the camera that
 * close in, a ring shrinking at the user's feet, twelve streaks flying in, dark puffs drawn in with opts.dark, and a light.
 */
function drawOrbCharge(use, kit, opts, palette, pos, grow, radius) {
  const user = use.f,
    frame = kit.frame,
    darkColor = opts.darkC || palette[3],
    toCamera = dirToCamera(kit, pos);
  (kit.rim?.(user, palette, 0.1 * grow, {
    light: false,
    scroll: 2,
  }),
    kit.glowPool?.(pos, radius * 3.2, palette[0], 0.24 * grow));
  for (let i = 0; i < 2; i++) {
    const phase = (frame * 0.05 + i * 0.5) % 1;
    drawRing(
      kit,
      pos,
      toCamera,
      radius * (3.8 - 2.7 * phase),
      1.3,
      palette[1],
      palette[0],
      darkColor,
      0.75 * grow * Math.sin(phase * Math.PI),
    );
  }
  const feet = kit.feet(user).setY(0.8),
    feetPhase = (frame * 0.045) % 1;
  drawRing(kit, feet, Y_AXIS, (user.radius || 12) * (3.2 - 2 * feetPhase), 1.4, palette[1], palette[0], darkColor, 0.6 * grow * feetPhase);
  for (let i = 0; i < 12; i++) {
    const phase = (frame * 0.05 + i / 12) % 1,
      angle = i * 2.4 + use.seed,
      dir = vec3(Math.cos(angle), Math.sin(angle * 1.7) * 0.7, Math.sin(angle)).normalize();
    kit.streak(
      pos.clone().addScaledVector(dir, radius * 3.6 * (1 - phase)),
      dir.clone().negate(),
      8 + 8 * phase,
      1.7,
      palette[1],
      palette[0],
      0.9 * phase * grow,
    );
  }
  if (opts.dark)
    for (let i = 0; i < 6; i++) {
      const phase = (frame * 0.035 + i / 6) % 1,
        angle = i * 1.9 + frame * 0.02,
        distance = radius * 3.2 * (1 - phase);
      kit.puff(
        pos.clone().add(vec3(Math.cos(angle) * distance, Math.sin(angle * 1.3) * distance * 0.4, Math.sin(angle) * distance)),
        radius * 0.55 * (1.2 - phase * 0.6),
        [70, 30, 104],
        [16, 6, 28],
        0.65 * Math.sin(phase * Math.PI) * grow,
        0.3,
        angle,
      );
    }
  kit.light(pos, palette[1], 0.6 * grow, 80);
}
/**
 * One frame of an orb in flight along dir: two trails (three with opts.dark) behind it, a glow pool, flames (dark puffs with
 * opts.dark) shed every other frame that drift back and up, and a glowing mote every third frame.
 */
function drawOrbFlight(use, kit, opts, palette, pos, radius, dir, frame) {
  // One set of trails per orb: data.nb counts the orbs already thrown.
  const trailKey = 'o3' + use.id + '_' + (use.data.nb || 0),
    tail = pos.clone().addScaledVector(dir, -radius * 0.9);
  if (
    (kit.trail(trailKey, tail, radius * 0.7, opts.dark ? palette[0] : palette[1], opts.dark ? palette[3] : palette[0], 16),
    kit.trail(trailKey + 'b', tail.clone().add(vec3(0, Math.sin(frame * 0.7) * radius * 0.5, 0)), radius * 0.4, palette[0], palette[3], 22),
    opts.dark &&
      kit.trail(
        trailKey + 'c',
        tail.clone().add(vec3(0, -Math.sin(frame * 0.6) * radius * 0.4, 0)),
        radius * 0.8,
        [60, 22, 92],
        [14, 6, 24],
        24,
        {
          add: false,
        },
      ),
    kit.glowPool?.(pos, radius * 2.8, palette[0], 0.22),
    frame % 2 === 0)
  ) {
    const origin = pos.clone(),
      back = dir.clone().negate();
    kit.spawn(18, (progress, age, seed) => {
      const puffPos = origin
        .clone()
        .addScaledVector(back, age * 0.6)
        .add(vec3(kit.srnd(seed, 1) * radius * 0.5, kit.srnd(seed, 2) * radius * 0.5 + age * 0.12, kit.srnd(seed, 3) * radius * 0.5));
      opts.dark
        ? kit.puff(
            puffPos,
            radius * 0.8 * (1 - progress * 0.4),
            [64, 24, 98],
            [12, 5, 22],
            0.62 * (1 - progress),
            0.2 + progress * 0.7,
            seed,
          )
        : kit.flame(
            puffPos,
            radius * 0.7 * (1 - progress * 0.5),
            palette[1],
            palette[3],
            0.45 * (1 - progress),
            0.2 + progress * 0.7,
            seed,
          );
    });
  }
  if (frame % 3 === 0) {
    const motePos = pos.clone().add(vec3(kit.srnd(frame, 1) * radius, kit.srnd(frame, 2) * radius, kit.srnd(frame, 3) * radius));
    kit.spawn(16, (progress, age) =>
      kit.part(
        'dot',
        motePos
          .clone()
          .addScaledVector(dir, -age * 0.4)
          .add(vec3(0, age * 0.15, 0)),
        radius * 0.16 * (1 - progress * 0.5),
        palette[1],
        palette[0],
        0.9 * (1 - progress),
        {
          add: true,
        },
      ),
    );
  }
}
// The burst as an orb is thrown: a ring sliding back from pos as it widens, a flare, sparks thrown back and a camera kick of
// opts.relKick (0.3). use is not used.
function releaseBurst(use, kit, opts, palette, pos, dir, radius) {
  const origin = pos.clone(),
    axis = dir.clone(),
    darkColor = opts.darkC || palette[3];
  (kit.spawn(13, (progress) =>
    drawRing(
      kit,
      origin.clone().addScaledVector(axis, -radius * 0.6 * progress),
      axis,
      radius * (1.1 + 2.1 * easeOut(progress)),
      radius * 0.22 * (1 - progress) + 0.6,
      palette[1],
      palette[0],
      darkColor,
      0.85 * (1 - progress) ** 1.3,
      {
        erode: progress * 0.5,
      },
    ),
  ),
    kit.spawn(6, (progress) =>
      kit.flare(origin, radius * 2.2 * (0.6 + 0.6 * easeOut(progress)), palette[1], palette[0], 0.7 * (1 - progress * progress), 0.4),
    ),
    kit.sparks(origin, 10, 3.4, palette[2], palette[1], 14, {
      dir: axis.clone().negate(),
      spread: 1.2,
      len: 7,
    }),
    shake(kit, opts.relKick ?? 0.3, origin));
}
/**
 * An orb bursting on the target at point: a hit effect, a swelling orb and shell, three rings 3 frames apart (facing the camera,
 * tilted toward dir, flat on the ground), a ground wave, shards and a burn mark. With opts.dark: dark smoke and wisps rising from
 * the target's feet; otherwise flames licking around its feet, two cones of light rising from them, wisps, embers and smoke. Heavier
 * hits are bigger and kick the camera harder (opts.kick, 0.5). use is not used.
 */
function orbImpact(use, kit, hit, opts, palette, point, dir, scale) {
  const target = hit.t,
    feet = kit.feet(target),
    weight = hitWeight(kit, hit),
    radius = target.radius || 12,
    power = 0.85 + 0.45 * weight,
    toCamera = dirToCamera(kit, point),
    darkColor = opts.darkC || palette[3];
  (kit.strikeHit(point, palette, scale, dir, {
    h: hit,
    dark: opts.dark,
  }),
    kit.spawn(24, (progress) => {
      const grow = easeOut(progress),
        size = (6 + 20 * grow) * scale * power;
      (opts.dark
        ? kit.orb(point, size, [46, 18, 78], [8, 3, 16], 0.9 * (1 - progress) ** 1.4, {
            add: false,
            erode: 0.2 + progress * 0.75,
            scroll: 2,
            hot: 0,
          })
        : kit.orb(point, size * 0.9, palette[0], palette[3], 0.85 * (1 - progress) ** 1.5, {
            add: false,
            erode: 0.2 + progress * 0.75,
            scroll: 2.5,
            hot: 0,
          }),
        kit.shell(point, size * 1.2, palette[1], palette[0], 0.6 * (1 - progress) ** 1.5, {
          erode: 0.25 + progress * 0.6,
          scroll: 2,
          hot: 0.1,
        }));
    }));
  for (let i = 0; i < 3; i++)
    after(kit, i * 3, () =>
      kit.spawn(16, (progress) =>
        drawRing(
          kit,
          i === 2 ? vec3(feet.x, 1, feet.z) : point,
          i === 0 ? toCamera : i === 1 ? vec3(dir.x, 0.9, dir.z).normalize() : Y_AXIS,
          (8 + (36 + 14 * i) * easeOut(progress)) * scale * power,
          (2.4 * (1 - progress) + 0.6) * scale,
          palette[1],
          palette[0],
          darkColor,
          0.85 * (1 - progress) ** 1.3,
          {
            erode: 0.2 + progress * 0.6,
            scroll: 2,
          },
        ),
      ),
    );
  (kit.spawn(24, (progress) =>
    kit.wave(vec3(feet.x, 0.9, feet.z), 8 + 60 * scale * power * easeOut(progress), palette[1], palette[0], 0.65 * (1 - progress) ** 1.3, {
      erode: 0.15 + progress * 0.5,
    }),
  ),
    kit.shards?.(point, Math.round(6 + 6 * weight), 3.2, palette, 36, {
      size: 2.6,
      dir: dir,
    }),
    opts.dark
      ? (billowSmoke(kit, point, 8, 8.5 * scale, [64, 30, 96], [16, 6, 28], 84, 0.5),
        kit.spawn(40, (progress, age, seed) => {
          for (let i = 0; i < 6; i++) {
            const delay = kit.rnd(seed, i) * 0.4;
            if (progress < delay) continue;
            const rise = (progress - delay) / (1 - delay),
              angle = i * 1.05 + kit.srnd(seed, i + 9) * 0.5,
              distance = radius * (0.6 + 0.8 * kit.rnd(seed, i + 3));
            kit.part(
              'wisp',
              vec3(
                feet.x + Math.cos(angle) * distance + Math.sin(age * 0.1 + i) * 4,
                4 + rise * kit.H(target) * 1.6,
                feet.z + Math.sin(angle) * distance,
              ),
              7 + 6 * rise,
              palette[1],
              palette[0],
              0.8 * Math.sin(rise * Math.PI),
              {
                add: true,
                rot: Math.PI / 2 + Math.sin(age * 0.08 + i) * 0.4,
              },
            );
          }
        }),
        scorchGround(kit, feet, radius * 1.6 + 8 * power, palette, 110, {
          dark: [
            [40, 18, 56],
            [10, 4, 18],
          ],
          hotFor: 0.4,
        }))
      : (kit.spawn(76, (progress, age, seed) => {
          const fade = progress > 0.55 ? 1 - (progress - 0.55) / 0.45 : 1;
          for (let i = 0; i < 8; i++) {
            const angle = i * 0.785 + age * 0.04,
              phase = (age * 0.07 + i * 0.37) % 1,
              height = (20 + 16 * kit.rnd(seed, i)) * scale * (0.6 + 0.6 * phase) * (1 - progress * 0.5);
            kit.lick(
              vec3(feet.x + Math.cos(angle) * radius * 1.1, height * 0.5, feet.z + Math.sin(angle) * radius * 1.1),
              12 * scale,
              height,
              palette[0],
              palette[3],
              0.75 * fade * (1 - phase * 0.6),
              0.25 + 0.5 * phase,
              angle,
            );
          }
        }),
        kit.spawn(44, (progress) => {
          const grow = easeOut(Math.min(1, progress * 4));
          (kit.cone(
            vec3(feet.x, 0.5, feet.z),
            null,
            radius * 1.3 * (1 + 0.4 * progress),
            kit.H(target) * 2.8 * grow,
            palette[0],
            palette[3],
            0.45 * (1 - progress) ** 1.2,
            {
              scroll: 3,
              erode: 0.32 + 0.55 * progress,
              hot: 0,
              tileU: 1.4,
            },
          ),
            kit.cone(
              vec3(feet.x, 0.5, feet.z),
              null,
              radius * 0.7 * (1 + 0.3 * progress),
              kit.H(target) * 3.2 * grow,
              palette[1],
              palette[0],
              0.28 * (1 - progress) ** 1.5,
              {
                scroll: 5,
                erode: 0.38 + 0.5 * progress,
                hot: 0.1,
                tileU: 1.2,
              },
            ));
        }),
        kit.spawn(80, (progress, age, seed) => {
          for (let i = 0; i < 6; i++) {
            const delay = kit.rnd(seed, i) * 0.45;
            if (progress < delay) continue;
            const rise = (progress - delay) / (1 - delay),
              angle = i * 1.05 + kit.srnd(seed, i + 9) * 0.5,
              distance = radius * (0.5 + 0.8 * kit.rnd(seed, i + 3));
            kit.part(
              'wisp',
              vec3(
                feet.x + Math.cos(angle) * distance + Math.sin(age * 0.1 + i) * 3,
                4 + rise * kit.H(target) * 1.7,
                feet.z + Math.sin(angle) * distance,
              ),
              6 + 6 * rise,
              palette[1],
              palette[0],
              0.75 * Math.sin(rise * Math.PI),
              {
                add: true,
                rot: Math.PI / 2 + Math.sin(age * 0.08 + i) * 0.4,
              },
            );
          }
        }),
        kit.embers?.(point, 14, palette, 100, {
          spread: 12 * scale,
          size: 1.3,
        }),
        billowSmoke(kit, point, 4, 5.5 * scale, [96, 110, 150], [34, 40, 62], 70, 0.45),
        scorchGround(kit, feet, radius * 1.6 + 8 * power, palette, 110, {
          hotFor: 0.4,
        })),
    shake(kit, (opts.kick ?? 0.5) * (0.55 + 0.6 * weight), point));
}
/**
 * Ends an orb whose projectile was lost in flight. Close to the target (and not a miss) it gives a small hit effect where it was;
 * otherwise it drops to the ground there with a hit effect, dust, gravel, a ring and a burn mark.
 */
function endLostOrb(use, kit, opts, palette, dir) {
  const data = use.data,
    pos = data.pos,
    target = use.t;
  if (((data.st = 'done'), !use.missed && pos.distanceTo(kit.body(target)) < (target.radius || 12) * 1.6 + 26)) {
    kit.strikeHit(pos, palette, 0.6, dir, {
      ring: false,
      smoke: false,
      dark: opts.dark,
    });
    return;
  }
  const ground = vec3(pos.x, 0, pos.z);
  (kit.strikeHit(vec3(ground.x, 4, ground.z), palette, 0.8, Y_AXIS, {
    smoke: false,
    w: 0.35,
    dark: opts.dark,
  }),
    kit.billow(vec3(ground.x, 3, ground.z), 5, 6, DUST[0], DUST[1], 40, 9, 0.4, 0.7),
    kit.debris(vec3(ground.x, 2, ground.z), 5, 1.8, GRAVEL[0], GRAVEL[1], 30, {
      size: 1.8,
      up: 1.3,
    }),
    kit.spawn(16, (progress) =>
      drawRing(
        kit,
        vec3(ground.x, 1, ground.z),
        Y_AXIS,
        6 + 30 * easeOut(progress),
        2 * (1 - progress) + 0.5,
        palette[1],
        palette[0],
        opts.darkC || palette[3],
        0.8 * (1 - progress) ** 1.3,
      ),
    ),
    scorchGround(kit, ground, 14, palette, 80));
}
// How high a fighter is off the ground, and whether its hand (the one nearer its opponent) is above 30% of its height.
const airHeight = (fighter) => Math.max(0, fighter.z || 0),
  hasHandUp = (kit, fighter) => (kit.hasHands(fighter) ? kit.hand(fighter).y - airHeight(fighter) > kit.H(fighter) * 0.3 : false);
// Where an orb of radius is held: in front of the hands (between them if they are close together, else the nearer hand) when source
// is 'hand', otherwise in front of the mouth.
function holdPoint(kit, fighter, source, radius, out = vec3()) {
  const forward = kit.fwd(fighter);
  if (source === 'hand') {
    const right = kit.at(fighter, 'handR', vec3()),
      left = kit.at(fighter, 'handL', vec3());
    return (
      right && left && right.distanceTo(left) < kit.H(fighter) * 0.55 ? out.copy(right).lerp(left, 0.5) : kit.hand(fighter, void 0, out),
      out.addScaledVector(forward, radius * 0.8)
    );
  }
  return kit.mouth(fighter, out).addScaledVector(forward, radius * 0.95 + 1);
}
// The share of its full size an orb of radius has while a fighter holds it: the fighter's height over 4.4 radii, kept within 0.45–1,
// so small fighters hold small orbs.
const orbScale = (kit, fighter, radius) => Math.max(0.45, Math.min(1, kit.H(fighter) / (radius * 4.4)));
// Like kit.launch but from a given point: pos, starting at from and easing to where it should be over frames (one ease per key).
function launchFrom(use, kit, key, pos, from, frames = 10) {
  const launches = (use.data.__lf ||= new Map());
  let entry = launches.get(key);
  entry ||
    ((entry = {
      off: from.clone().sub(pos),
      t0: kit.frame,
    }),
    launches.set(key, entry));
  const remaining = 1 - Math.min(1, (kit.frame - entry.t0) / frames),
    blend = remaining * remaining * (3 - 2 * remaining);
  return blend > 0.001 ? pos.addScaledVector(entry.off, blend) : pos;
}
/**
 * Builds a charged orb that follows the move's 2D projectile (track, focus): Shadow Ball and Aura Sphere. opts: colors or type, r
 * (radius, 10), body(kit, pos, radius, frame, palette) (draws the orb itself), from ('hand' or 'mouth', where it is held; default the
 * hand if it is raised), dark (dark smoke instead of flames), burst (hit size, 1.6), kick and relKick (camera kicks of the hit and the
 * throw), darkC (the dark colour of the rings), multi (follow a new orb after each hit).
 * Before the projectile shows, the orb grows where it is held, with the charge effects (drawOrbCharge). While the projectile is still
 * near the user the orb stays held and keeps growing; once it moves away the orb bursts free (releaseBurst), grows to full size in
 * 9 frames and flies along the projectile, eased out of the hold point over 10 frames, with trails (drawOrbFlight). A lost orb ends
 * with endLostOrb. A hit bursts the orb on the target (orbImpact); if the orb was not seen in the last 8 frames it first flies there in
 * 5 frames, and a hit within 16 frames of the last burst gives only a small one. The 2D glow particles, other additive glowing
 * particles and the lights are hidden.
 */
const energyOrb = (opts = {}) => ({
    track: true,
    hideLights: () => true,
    hideParticles: (particle) => particle.shape === 'glow' || (!!particle.glow && particle.add !== false),
    frame(use, kit) {
      const data = use.data,
        palette = opts.colors || paletteOf(opts.type || use.move?.type),
        user = use.f,
        frame = kit.frame,
        radius = opts.r || 10,
        dir = aim(kit, use);
      if (data.st === 'done') return;
      const tracked = focus(use);
      if (!tracked) {
        if (data.st === 'fly' && data.lost > 6 && data.pos) {
          endLostOrb(use, kit, opts, palette, dir);
          return;
        }
        if (use.live && !data.st && !use.hits.length && !use.missed) {
          data.src ??= opts.from || (hasHandUp(kit, user) ? 'hand' : 'mouth');
          const grow = Math.min(1, use.age / 16),
            heldScale = orbScale(kit, user, radius),
            heldSize = radius * heldScale * (0.3 + 0.45 * grow),
            heldPos = holdPoint(kit, user, data.src, heldSize);
          ((data.held = heldPos.clone()),
            opts.body(kit, heldPos, heldSize, frame, palette),
            drawOrbCharge(use, kit, opts, palette, heldPos, grow, radius * heldScale));
        }
        return;
      }
      data.st || (data.st = 'charge');
      let justLaunched = false;
      (data.st === 'charge' &&
        Math.hypot(tracked.x - user.x, tracked.y - (user.y - (user.bodyH || 30) * 0.5)) > (user.radius || 12) + 18 &&
        ((data.st = 'fly'), (justLaunched = true)),
        (data.src ??= opts.from || (hasHandUp(kit, user) ? 'hand' : 'mouth')));
      const scale = orbScale(kit, user, radius);
      // data.tA: the frame it was thrown. Held, it grows to scale over 16 frames of the move; thrown, it grows to full size in 9.
      justLaunched && (data.tA = frame);
      const sizeFactor =
          data.st === 'charge'
            ? scale * (0.45 + 0.55 * Math.min(1, use.age / 16))
            : scale + (1 - scale) * easeOut(Math.min(1, (frame - (data.tA ?? frame - 99)) / 9)),
        size = radius * sizeFactor;
      data.st === 'charge' && (data.held = holdPoint(kit, user, data.src, size));
      const goal =
          data.st === 'charge'
            ? data.held.clone()
            : launchFrom(
                use,
                kit,
                'o3' + (data.nb || 0),
                kit.lift(tracked.x, tracked.y),
                data.held || holdPoint(kit, user, data.src, size),
                10,
              ),
        prev = data.pos ? data.pos.clone() : null;
      data.pos = prev ? prev.clone().lerp(goal, 0.7) : goal;
      const pos = data.pos;
      if (prev) {
        const step = pos.clone().sub(prev);
        step.length() > 0.6 && (data.vel = data.vel ? data.vel.lerp(step, 0.5) : step);
      }
      // The orb heads the way it has been moving (data.vel, smoothed), else from the user to the target. data.R (its size) is not read
      // anywhere in this file.
      const heading = data.vel && data.vel.length() > 0.6 ? data.vel.clone().normalize() : dir.clone();
      ((data.seenAt = frame),
        (data.R = size),
        opts.body(kit, pos, size, frame, palette),
        data.st === 'charge'
          ? drawOrbCharge(use, kit, opts, palette, pos, sizeFactor / scale, radius * scale)
          : drawOrbFlight(use, kit, opts, palette, pos, size, heading, frame),
        justLaunched && releaseBurst(use, kit, opts, palette, pos, heading, size));
    },
    hit(use, kit, hit) {
      const data = use.data,
        palette = opts.colors || paletteOf(opts.type || use.move?.type),
        user = use.f,
        target = hit.t,
        dir = aim(kit, {
          f: user,
          t: target,
        }),
        point = near(kit, user, target, dir),
        scale = (opts.burst || 1.6) * sizeOf(kit, target) * 0.8,
        frame = kit.frame,
        radius = opts.r || 10;
      if (!(frame - (data.seenAt ?? -99) < 8) && data.st !== 'done') {
        const start = holdPoint(
            kit,
            user,
            data.src || opts.from || (hasHandUp(kit, user) ? 'hand' : 'mouth'),
            radius * orbScale(kit, user, radius),
          ),
          trailIndex = (data.nb || 0) + 50;
        kit.spawn(7, (progress, age) => {
          const pos = start.clone().lerp(point, Math.min(1, age / 5));
          age < 5
            ? (opts.body(kit, pos, radius, kit.frame, palette),
              kit.trail('o3k' + use.id + '_' + trailIndex, pos, radius * 0.7, palette[1], palette[0], 12))
            : age === 5 && orbImpact(use, kit, hit, opts, palette, point, dir, scale);
        });
      } else
        frame - (data.boomAt ?? -99) < 16
          ? (kit.strikeHit(point, palette, scale * 0.7, dir, {
              h: hit,
              dark: opts.dark,
              smoke: false,
              mark: false,
            }),
            kit.spawn(14, (progress) =>
              kit.shell(point, (5 + 14 * easeOut(progress)) * scale, palette[1], palette[0], 0.5 * (1 - progress) ** 1.5, {
                erode: 0.25 + progress * 0.6,
                scroll: 2,
                hot: 0,
              }),
            ))
          : orbImpact(use, kit, hit, opts, palette, point, dir, scale);
      // With multi, clear focus()'s tracking and the orb's state, and count the orb (data.nb) so the next one gets new trails.
      ((data.boomAt = frame),
        opts.multi
          ? ((data.v = null),
            (data.last = null),
            (data.pos = null),
            (data.st = null),
            (data.vel = null),
            (data.held = null),
            (data.tA = null),
            (data.nb = (data.nb || 0) + 1))
          : (data.st = 'done'));
    },
  }),
  // Dragon Claw: violet [main, light, hot, dark], a near black violet pair for shadows and scars, and the gold of its embers.
  DRAGON_COLORS = [
    [100, 66, 246],
    [168, 140, 255],
    [232, 222, 255],
    [42, 20, 140],
  ],
  DRAGON_DARK = [
    [28, 12, 74],
    [8, 2, 26],
  ],
  EMBER_GOLD = [255, 196, 90];
/**
 * One claw swipe through centre, turned by quat: four stacked arc slashes (a dark shadow, the body, a glow and a thin bright edge)
 * whose head sweeps across in about 1 / opts.speed (4.2) of opts.life (20) frames; the tail follows after 30% of the life and it
 * fades over the last 40%. While the head sweeps, the tip can leave a trail (opts.trail) and throw opts.sparks sparks (first 8
 * frames). Returns the arc's centre and axes ({cc, ax, ay, az}); no caller here uses them.
 */
function clawSwipe(kit, centre, quat, length, palette, opts = {}) {
  const axisX = X_AXIS.clone().applyQuaternion(quat),
    axisY = Y_AXIS.clone().applyQuaternion(quat),
    axisZ = vec3().crossVectors(axisX, axisY),
    arcCentre = centre.clone().addScaledVector(axisX, -length * 0.84),
    life = opts.life || 20,
    speed = opts.speed || 4.2,
    hold = 0.3,
    seed = opts.seed || 0,
    shadowAt = arcCentre.clone().addScaledVector(axisZ, -1.4),
    bodyAt = arcCentre.clone().addScaledVector(axisZ, -0.5),
    edgeAt = arcCentre.clone().addScaledVector(axisZ, 0.5),
    trailKey = 'dc' + (kit.serial || 0) + '_' + Math.round(seed * 100);
  return (
    kit.spawn(life, (progress, age) => {
      const head = Math.min(1.1, 0 + easeOut(Math.min(1, progress * speed)) * 1.1),
        tail = progress < hold ? -0.2 : -0.2 + ((progress - hold) / (1 - hold)) * 1.45,
        fade = progress < 0.6 ? 1 : 1 - (progress - 0.6) / 0.4;
      (kit.slash(shadowAt, quat, length * 1.04, DRAGON_DARK[0], DRAGON_DARK[1], 0.92 * fade, {
        add: false,
        head: head,
        tail: tail - 0.02,
        scroll: 1.4,
        hot: 0,
        erode: 0.04 + progress * 0.5,
        seed: seed,
        width: 0.5,
        span: 2.5,
      }),
        kit.slash(bodyAt, quat, length * 0.995, palette[0], palette[3], 0.95 * fade, {
          add: false,
          head: head,
          tail: tail,
          scroll: 2,
          hot: 0,
          erode: 0.04 + progress * 0.45,
          seed: seed + 0.1,
          width: 0.3,
          span: 2.5,
        }),
        kit.slash(arcCentre, quat, length, palette[1], palette[0], 0.45 * fade, {
          head: head,
          tail: tail,
          scroll: 2.6,
          hot: 0.25,
          erode: 0.05 + progress * 0.5,
          seed: seed,
          width: 0.22,
          span: 2.5,
        }),
        kit.slash(edgeAt, quat, length * 1.008, palette[2], palette[1], 0.95 * fade, {
          head: head,
          tail: tail + 0.04,
          scroll: 3,
          hot: 0.6,
          erode: progress * 0.35,
          seed: seed + 0.2,
          width: 0.06,
          span: 2.5,
        }));
      const sweep = clamp01(head),
        angle = (sweep - 0.5) * 2.5,
        tip = arcCentre
          .clone()
          .addScaledVector(axisX, Math.cos(angle) * length * 0.9)
          .addScaledVector(axisY, Math.sin(angle) * length * 0.9);
      progress * speed < 1.05 &&
        (opts.trail && kit.trail(trailKey, tip, length * 0.08, palette[1], palette[0], 9),
        opts.sparks &&
          age < 8 &&
          kit.sparks(tip, opts.sparks, 3.4, palette[2], palette[1], 16, {
            dir: axisX.clone().multiplyScalar(-Math.sin(angle)).addScaledVector(axisY, Math.cos(angle)),
            spread: 0.5,
            len: 7,
            w: 1.4,
            up: 0.1,
            bounce: true,
          }));
    }),
    {
      cc: arcCentre,
      ax: axisX,
      ay: axisY,
      az: axisZ,
    }
  );
}
// Glowing scars left by the swipes: for each [pos, axis, length] in marks, a dark band with a glowing band and a hot line on it, fading
// after the first 20% of life.
function clawScars(kit, marks, palette, scale, life = 44) {
  const scars = marks.map(([pos, axis, length]) => [pos.clone(), axis.clone(), length]);
  kit.spawn(life, (progress) => {
    const fade = progress < 0.2 ? 1 : (1 - (progress - 0.2) / 0.8) ** 1.3;
    for (const [pos, axis, length] of scars)
      (kit.part('soft', pos, 1, palette[3], DRAGON_DARK[1], 0.8 * fade, {
        add: false,
        w: length * 1.08,
        h: 6 * scale,
        axis: axis,
      }),
        kit.part('soft', pos, 1, palette[1], palette[0], 0.75 * fade, {
          add: true,
          w: length,
          h: 4.2 * scale,
          axis: axis,
          erode: progress * 0.4,
        }),
        kit.part('soft', pos, 1, palette[2], palette[1], 0.55 * fade * (1 - progress * 0.5), {
          add: true,
          w: length * 0.8,
          h: 1.5 * scale,
          axis: axis,
        }));
  });
}
// Where a fighter's claws are: its hand, else the wing nearer its opponent (or the point 50 ahead), else in front of its chest.
function clawPoint(kit, fighter) {
  if (kit.hasHands(fighter)) return kit.hand(fighter);
  const rightWing = kit.at(fighter, 'wingR', vec3()),
    leftWing = kit.at(fighter, 'wingL', vec3());
  if (rightWing || leftWing) {
    const opponent = fighter.opp,
      targetX = opponent ? opponent.x : fighter.x + Math.cos(fighter.ang) * 50,
      targetZ = opponent ? opponent.y : fighter.y + Math.sin(fighter.ang) * 50;
    return !leftWing ||
      (rightWing && Math.hypot(rightWing.x - targetX, rightWing.z - targetZ) <= Math.hypot(leftWing.x - targetX, leftWing.z - targetZ))
      ? rightWing
      : leftWing;
  }
  return kit.chest(fighter).addScaledVector(kit.fwd(fighter), (fighter.radius || 12) * 0.45);
}
// Dragon Claw (opts.colors, default DRAGON_COLORS). Until the first hit, three glowing claws stick out from the user's claw point with
// trails, a bloom, a glow pool at its feet and gold embers, and a faint rim lights the user (fainter after the first hit). Each hit
// swipes three claws across the target one frame apart, with a big faint slash behind them a frame in; 3 frames in comes the hit
// effect, three glowing scars, a burst, embers and a camera kick, and a ring on the ground for heavy hits (weight over 0.45). A miss
// swipes three claws beside the target.
const dragonClaw = (opts = {}) => ({
    hideLights: () => true,
    hideParticles: (particle) => particle.shape === 'glow' || (!!particle.glow && particle.add !== false),
    frame(use, kit) {
      if (!use.live) return;
      const palette = opts.colors || DRAGON_COLORS,
        user = use.f,
        frame = kit.frame,
        isCharging = !use.hits.length,
        grow = Math.min(1, use.age / 12),
        claw = clawPoint(kit, user),
        forward = kit.fwd(user),
        side = perp(forward);
      if (
        (kit.rim?.(user, palette, (isCharging ? 0.07 : 0.04) * grow, {
          light: false,
          scroll: 2.5,
        }),
        !!isCharging)
      ) {
        for (let i = 0; i < 3; i++) {
          const base = claw
              .clone()
              .addScaledVector(side, (i - 1) * 4.2)
              .add(vec3(0, (i - 1) * 1.5, 0)),
            tip = base
              .clone()
              .addScaledVector(forward, 11 + 5 * grow)
              .add(vec3(0, 4 + 2 * Math.sin(frame * 0.5 + i), 0)),
            bend = base
              .clone()
              .lerp(tip, 0.5)
              .add(vec3(0, 3, 0));
          (kit.tube(base, bend, 1.7 * grow, palette[1], palette[0], 0.9, {
            hot: 0.4,
            scroll: 3,
          }),
            kit.tube(bend, tip, 1.1 * grow, palette[2], palette[1], 0.95, {
              hot: 0.6,
              scroll: 3,
            }),
            kit.tube(base, tip, 3.2 * grow, palette[0], palette[3], 0.3, {
              hot: 0,
              erode: 0.35,
              scroll: 2,
            }),
            kit.trail('dct' + use.id + '_' + i, tip, 1.6, palette[1], palette[0], 10));
        }
        (kit.bloom(claw, 9 + 5 * grow, palette[0], 0.25),
          kit.light(claw, palette[1], 0.7 * grow, 80),
          kit.glowPool?.(kit.feet(user), (user.radius || 12) * 2.4, palette[0], 0.2 * grow),
          frame % 3 === 0 &&
            kit.embers?.(claw, 2, [palette[0], EMBER_GOLD, palette[2], palette[3]], 30, {
              spread: 6,
              size: 1.1,
            }));
      }
    },
    hit(use, kit, hit) {
      const palette = opts.colors || DRAGON_COLORS,
        user = use.f,
        target = hit.t,
        dir = aim(kit, {
          f: user,
          t: target,
        }),
        scale = sizeOf(kit, target),
        point = near(kit, user, target, dir),
        height = kit.H(target),
        length = height * 0.78,
        weight = hitWeight(kit, hit),
        seed = use.seed + hit.n * 131,
        quat = roll(show(dir), 0.5 + kit.srnd(seed, 1) * 0.35 + (hit.n % 2 ? 1.9 : 0)),
        axisX = X_AXIS.clone().applyQuaternion(quat),
        axisY = Y_AXIS.clone().applyQuaternion(quat),
        scars = [];
      for (let i = 0; i < 3; i++) {
        const centre = point.clone().addScaledVector(axisX, (i - 1) * length * 0.36);
        (after(kit, i, () =>
          clawSwipe(kit, centre, quat, length, palette, {
            life: 20,
            speed: 4.2,
            seed: i * 0.37 + hit.n * 0.1,
            sparks: i === 1 ? 3 : 1,
            trail: i === 1,
          }),
        ),
          scars.push([centre.clone().addScaledVector(dir, -2), axisY, length * 0.85]));
      }
      (after(kit, 1, () => {
        const origin = point
          .clone()
          .addScaledVector(dir, 6)
          .addScaledVector(axisX, -length * 1.2);
        kit.spawn(16, (progress) =>
          kit.slash(origin, quat, length * 1.9, palette[0], palette[3], 0.35 * (1 - progress) ** 1.2, {
            head: easeOut(Math.min(1, progress * 3)) * 1.1,
            tail: progress < 0.3 ? -0.2 : (progress - 0.3) / 0.7,
            scroll: 2,
            hot: 0,
            erode: 0.3 + progress * 0.5,
            width: 0.7,
            span: 2.6,
          }),
        );
      }),
        after(kit, 3, () => {
          (kit.strikeHit(
            point,
            [mixColor(palette[0], palette[3], 0.25), palette[0], mixColor(palette[2], palette[1], 0.5), palette[3]],
            scale * 1.15,
            dir,
            {
              h: hit,
            },
          ),
            clawScars(kit, scars, palette, scale, 44 + Math.round(20 * weight)));
          const burstAt = point.clone();
          if (
            (kit.spawn(6, (progress) =>
              kit.part(
                'burst',
                burstAt,
                15 * scale * (0.75 + 0.4 * easeOut(progress)),
                palette[0],
                palette[3],
                0.85 * (1 - progress * progress),
                {
                  rot: seed % 7,
                  erode: progress * 0.3,
                },
              ),
            ),
            kit.embers?.(point, 6, [palette[0], EMBER_GOLD, palette[2], palette[3]], 60, {
              spread: 8 * scale,
              size: 1.2,
            }),
            shake(kit, 0.18 + 0.45 * weight, point),
            weight > 0.45)
          ) {
            const feet = kit.feet(target);
            kit.spawn(18, (progress) =>
              drawRing(
                kit,
                vec3(feet.x, 1, feet.z),
                Y_AXIS,
                8 + 46 * scale * easeOut(progress),
                2.2 * (1 - progress) + 0.6,
                palette[1],
                palette[0],
                DRAGON_DARK[0],
                0.8 * (1 - progress) ** 1.3,
              ),
            );
          }
        }));
    },
    miss(use, kit, hit) {
      const palette = opts.colors || DRAGON_COLORS,
        user = use.f,
        target = hit?.t || use.t,
        dir = aim(kit, {
          f: user,
          t: target,
        }),
        point = near(kit, user, target, dir).addScaledVector(perp(dir), (target.radius || 12) * 1.5),
        length = kit.H(target) * 0.7,
        quat = roll(show(dir), (5 * Math.PI) / 4);
      for (let i = 0; i < 3; i++)
        after(kit, i, () =>
          clawSwipe(
            kit,
            point.clone().addScaledVector(X_AXIS.clone().applyQuaternion(quat), (i - 1) * length * 0.36),
            quat,
            length,
            palette,
            {
              life: 18,
              seed: i * 0.4,
              trail: i === 1,
            },
          ),
        );
    },
  }),
  // Hyper Beam: orange [main, light, hot, dark], and a dark red for its dark layers (outer tube, ring backs, charge shell).
  HYPER_BEAM_COLORS = [
    [255, 124, 34],
    [255, 192, 92],
    [255, 244, 210],
    [150, 36, 14],
  ],
  BEAM_DARK = [74, 14, 30];
/**
 * One frame of Hyper Beam from from to to: a dark outer tube, an orange tube, a glowing tube and a white core, rings running along it,
 * eighteen motes spiralling along it, a flare, orb and shell at the start, two orbs and a shell at the end, lights, glow pools, and
 * at the end sparks every other frame and smoke every 4. alpha fades it all; seed is not used.
 */
function drawHyperBeam(kit, palette, from, to, width, frame, seed, alpha) {
  const dir = to.clone().sub(from),
    length = dir.length();
  if (length < 2) return;
  dir.multiplyScalar(1 / length);
  const quat = new THREE.Quaternion().setFromUnitVectors(X_AXIS, dir),
    flicker = 0.92 + 0.08 * Math.sin(frame * 1.9),
    pulse = 1 + 0.05 * Math.sin(frame * 0.7),
    side = vec3().crossVectors(dir, Y_AXIS);
  (side.lengthSq() < 0.01 && side.set(1, 0, 0), side.normalize());
  const up = vec3().crossVectors(dir, side);
  (kit.shape('tube', from, [length, width * 0.64 * pulse, width * 0.64 * pulse], quat, BEAM_DARK, [20, 4, 10], alpha * 0.75, {
    add: false,
    mode: 2,
    head: 1.2,
    tail: -0.3,
    scroll: 2,
    tileU: length / 40,
    tileV: 1,
    seed: 0.5,
    hot: 0,
    erode: 0.12,
  }),
    kit.shape('tube', from, [length, width * 0.5 * pulse, width * 0.5 * pulse], quat, palette[0], palette[3], alpha * 0.92, {
      add: false,
      mode: 1,
      head: 1.2,
      tail: -0.3,
      scroll: 4,
      tileU: length / 36,
      tileV: 1,
      seed: 0.2,
      hot: 0.1,
      erode: 0.04,
    }),
    kit.tube(from, to, width * 0.36 * flicker, palette[1], palette[0], alpha * 0.7, {
      scroll: 5,
      tileU: length / 30,
      erode: 0.2,
      seed: 0.3,
      hot: 0.3,
    }),
    kit.tube(from, to, width * 0.12 * flicker, WHITE, palette[2], alpha, {
      scroll: 7,
      hot: 1,
      tileU: length / 24,
    }),
    kit.tube(from, to, width * 0.9, palette[0], palette[3], alpha * 0.2, {
      scroll: 2.2,
      tileU: length / 44,
      erode: 0.52,
      seed: 0.7,
      hot: 0,
    }));
  for (let i = 0, count = Math.ceil(length / 36); i < count; i++) {
    const along = (i * 36 + frame * 6) % length,
      fade = alpha * 0.8 * Math.min(1, (length - along) / 20) * Math.min(1, along / 12);
    drawRing(
      kit,
      from.clone().addScaledVector(dir, along),
      dir,
      width * (0.72 + 0.08 * Math.sin(i + frame * 0.3)),
      width * 0.1,
      palette[1],
      palette[0],
      BEAM_DARK,
      fade,
      {
        hot: 0.3,
        scroll: 2,
      },
    );
  }
  for (let i = 0; i < 18; i++) {
    const share = (i / 18 + frame * 0.03) % 1,
      along = share * length,
      angle = along * 0.11 + (i % 2) * Math.PI - frame * 0.18,
      radius = width * (0.62 + 0.1 * Math.sin(i * 1.7));
    kit.part(
      'dot',
      from
        .clone()
        .addScaledVector(dir, along)
        .addScaledVector(side, Math.cos(angle) * radius)
        .addScaledVector(up, Math.sin(angle) * radius),
      1.5,
      palette[2],
      palette[0],
      alpha * Math.min(1, 6 * share) * Math.min(1, 4 * (1 - share)),
      {
        add: true,
      },
    );
  }
  (kit.flare(from, width * 1.5 * flicker, palette[2], palette[1], 0.6 * alpha, frame * 0.11),
    kit.orb(from, width * 0.62, palette[0], palette[3], alpha, {
      add: false,
      scroll: 3,
      hot: 0,
    }),
    kit.shell(from, width * 0.9, palette[1], palette[0], 0.45 * alpha, {
      scroll: 2,
      erode: 0.35,
      hot: 0,
    }),
    kit.bloom(from, width * 1.4, palette[0], 0.18 * alpha),
    kit.orb(to, width * 0.78 * flicker, palette[0], palette[3], alpha, {
      add: false,
      scroll: 3,
      hot: 0,
      erode: 0.1,
    }),
    kit.orb(to, width * 0.45, palette[1], palette[0], 0.7 * alpha, {
      scroll: 4,
      hot: 0.4,
      erode: 0.15,
    }),
    kit.shell(to, width * 1.25 * (1 + 0.15 * Math.sin(frame * 0.9)), palette[1], palette[0], 0.45 * alpha, {
      erode: 0.35,
      scroll: 2,
      hot: 0,
    }),
    kit.bloom(to, width * 1.7, palette[0], 0.18 * alpha),
    kit.light(from, palette[1], 0.8 * alpha, 100),
    kit.light(to, palette[1], alpha, 120),
    kit.glowPool?.(from.clone().lerp(to, 0.55), length * 0.45 + width * 2, palette[0], 0.16 * alpha),
    kit.glowPool?.(to, width * 4, palette[1], 0.24 * alpha),
    frame % 2 === 0 &&
      kit.sparks(to, 5, 3.8, palette[2], palette[1], 14, {
        dir: dir.clone().negate(),
        spread: 1.4,
        len: 8,
        w: 1.6,
        bounce: true,
      }),
    frame % 4 === 0 &&
      kit.billow(to, 2, width * 0.9, [96, 70, 62], [36, 24, 22], 34, width, 0.6, 0.6, {
        curl: 0.8,
      }));
}
/**
 * One frame of Hyper Beam charging at the user's mouth (or in front of its head), as strong as charge (0–1): a pulsing orb in light
 * and dark shells, a flare, eighteen streaks and ten motes drawn in, two rings facing the camera that close in, a ring and glow on the
 * ground, a rim, gravel lifting off the ground, dust swirling around the feet, a small camera kick every 9 frames and a light.
 */
function drawBeamCharge(use, kit, palette, charge, width) {
  const user = use.f,
    frame = kit.frame,
    radius = user.radius || 12,
    feet = kit.feet(user),
    mouth = kit.at(user, 'mouth') ? kit.mouth(user) : kit.head(user).addScaledVector(kit.fwd(user), radius * 0.5),
    size = width * (0.25 + 0.55 * charge) * (1 + 0.08 * Math.sin(frame * 1.3));
  (kit.orb(mouth, size, palette[0], palette[3], 1, {
    add: false,
    scroll: 3,
    hot: 0,
  }),
    kit.orb(mouth, size * 0.45, palette[1], palette[0], 0.8, {
      scroll: 4,
      hot: 0.5,
    }),
    kit.shell(mouth, size * 1.5, palette[1], palette[0], 0.45, {
      scroll: 2,
      erode: 0.35,
      hot: 0,
    }),
    kit.shell(mouth, size * 1.7, BEAM_DARK, [20, 4, 10], 0.4, {
      add: false,
      scroll: -2,
      erode: 0.5,
      hot: 0,
    }),
    kit.flare(mouth, size * 1.9, palette[1], palette[0], 0.3 + 0.2 * charge, frame * 0.13),
    kit.bloom(mouth, size * 2.4, palette[0], 0.18));
  for (let i = 0; i < 18; i++) {
    const phase = (frame * 0.045 + i / 18) % 1,
      angle = i * 2.4 + use.seed,
      dir = vec3(Math.cos(angle), Math.sin(angle * 1.7) * 0.8, Math.sin(angle)).normalize();
    kit.streak(
      mouth.clone().addScaledVector(dir, (18 + 52 * charge) * (1 - phase) + size),
      dir.clone().negate(),
      10 + 14 * phase,
      1.8,
      palette[2],
      palette[0],
      0.9 * phase * (0.4 + 0.6 * charge),
    );
  }
  for (let i = 0; i < 10; i++) {
    const phase = (frame * 0.03 + i / 10) % 1,
      angle = i * 0.63 + frame * 0.08 * (1 + phase),
      distance = (40 + 30 * charge) * (1 - phase) + size;
    kit.part(
      'dot',
      mouth.clone().add(vec3(Math.cos(angle) * distance, Math.sin(angle * 2.1) * distance * 0.4, Math.sin(angle) * distance)),
      1.6,
      palette[2],
      palette[0],
      phase,
      {
        add: true,
      },
    );
  }
  const toCamera = dirToCamera(kit, mouth);
  for (let i = 0; i < 2; i++) {
    const phase = (frame * 0.06 + i * 0.5) % 1;
    drawRing(
      kit,
      mouth,
      toCamera,
      (8 + 34 * charge) * (1 - phase) + size,
      1.5,
      palette[1],
      palette[0],
      BEAM_DARK,
      0.8 * Math.sin(phase * Math.PI) * (0.3 + 0.7 * charge),
    );
  }
  const ground = vec3(feet.x, 0.8, feet.z),
    groundPhase = (frame * 0.04) % 1;
  (drawRing(kit, ground, Y_AXIS, radius * (4 - 2.6 * groundPhase), 1.8, palette[1], palette[0], BEAM_DARK, 0.7 * groundPhase * charge),
    kit.glowPool?.(ground, radius * (2.5 + 2 * charge), palette[0], 0.28 * charge),
    kit.rim?.(user, palette, 0.04 + 0.06 * charge, {
      light: false,
      scroll: 2.5,
    }),
    frame % 4 === 0 &&
      kit.debris(
        vec3(feet.x + kit.srnd(frame, 1) * radius * 2.4, 1, feet.z + kit.srnd(frame, 2) * radius * 2.4),
        1,
        0.5,
        GRAVEL[0],
        GRAVEL[1],
        22,
        {
          size: 1.5,
          up: 2.4,
          grav: 0.07,
        },
      ));
  for (let i = 0; i < 6; i++) {
    const angle = i * 1.047 + frame * 0.05,
      distance = radius * (1.5 + 0.4 * Math.sin(frame * 0.3 + i * 2));
    kit.puff(
      vec3(feet.x + Math.cos(angle) * distance, 3 + 2 * Math.sin(frame * 0.4 + i), feet.z + Math.sin(angle) * distance),
      6 + 3 * charge,
      DUST[0],
      DUST[1],
      0.35 * charge,
      0.35,
      i + frame * 0.02,
    );
  }
  (frame % 9 === 0 && shake(kit, 0.06 + 0.12 * charge, mouth), kit.light(mouth, palette[1], 0.5 + 0.5 * charge, 100));
}
// The blast as Hyper Beam fires from pos along dir: a flare, two rings pushed out along the beam, a shell, a dust wave and dust at the
// user's feet, sparks thrown back and a strong camera kick.
function muzzleBlast(kit, palette, pos, dir, width, user) {
  const ringAxis = dir
      .clone()
      .add(vec3(0, 0.15, 0))
      .normalize(),
    feet = kit.feet(user);
  kit.spawn(8, (progress) =>
    kit.flare(pos, width * 4.2 * (0.6 + 0.6 * easeOut(progress)), palette[2], palette[1], 0.85 * (1 - progress * progress), 0.4),
  );
  for (let i = 0; i < 2; i++)
    after(kit, i * 3, () =>
      kit.spawn(14, (progress) =>
        drawRing(
          kit,
          pos.clone().addScaledVector(dir, 4 + (10 + i * 12) * progress),
          ringAxis,
          width * (1.3 + (3.6 + i) * easeOut(progress)),
          width * 0.3 * (1 - progress * 0.6),
          palette[1],
          palette[0],
          BEAM_DARK,
          0.85 * (1 - progress) ** 1.3,
          {
            erode: progress * 0.4,
          },
        ),
      ),
    );
  (kit.spawn(12, (progress) =>
    kit.shell(pos, width * (1 + 3 * easeOut(progress)), palette[1], palette[0], 0.45 * (1 - progress) ** 1.4, {
      erode: 0.3 + progress * 0.5,
      scroll: 2,
    }),
  ),
    kit.spawn(22, (progress) =>
      kit.wave(vec3(feet.x, 0.9, feet.z), 10 + 70 * easeOut(progress), DUST[0], DUST[1], 0.8 * (1 - progress) ** 1.3, {
        add: false,
        erode: 0.2 + progress * 0.5,
      }),
    ),
    kit.billow(vec3(feet.x, 3, feet.z), 8, 7, DUST[0], DUST[1], 46, 22, 0.35, 0.75),
    kit.sparks(pos, 12, 4, palette[2], palette[1], 16, {
      dir: dir.clone().negate(),
      spread: 1.4,
      len: 8,
    }),
    shake(kit, 0.95, pos));
}
/**
 * Hyper Beam's explosion at point on target (on a miss, a stand-in target on the ground): a big impact, a swelling fireball, three rings
 * 3 frames apart, a dust wave, three plumes of smoke, gravel, embers, a high light, a large burn mark and a camera kick, bigger for
 * heavier hits.
 */
function beamExplosion(use, kit, palette, point, target, weight) {
  const feet = kit.feet(target),
    radius = target.radius || 12,
    scale = sizeOf(kit, target),
    power = 0.9 + 0.4 * weight;
  (kit.impact(point, palette, {
    s: 1.5 * scale,
    w: Math.max(0.6, weight),
    dir: null,
  }),
    kit.spawn(28, (progress) => {
      const grow = easeOut(progress),
        size = (8 + 30 * grow) * scale * power;
      (kit.orb(point, size, palette[0], palette[3], 0.9 * (1 - progress) ** 1.3, {
        add: false,
        erode: 0.15 + progress * 0.75,
        scroll: 2.5,
        hot: 0,
      }),
        kit.orb(point, size * 0.7, palette[1], palette[0], 0.6 * (1 - progress) ** 1.8, {
          erode: 0.25 + progress * 0.7,
          scroll: 3,
          hot: 0.4,
        }),
        kit.shell(point, size * 1.25, palette[1], palette[0], 0.5 * (1 - progress) ** 1.5, {
          erode: 0.3 + progress * 0.6,
          scroll: 2,
        }));
    }));
  for (let i = 0; i < 3; i++)
    after(kit, i * 3, () =>
      kit.spawn(18, (progress) =>
        drawRing(
          kit,
          i === 1 ? vec3(feet.x, 1, feet.z) : point,
          i === 1 ? Y_AXIS : i === 0 ? dirToCamera(kit, point) : vec3(0.3, 1, 0.2).normalize(),
          (10 + (52 + 16 * i) * easeOut(progress)) * scale * power,
          (3 * (1 - progress) + 0.8) * scale,
          palette[1],
          palette[0],
          BEAM_DARK,
          0.85 * (1 - progress) ** 1.3,
          {
            erode: 0.2 + progress * 0.6,
          },
        ),
      ),
    );
  kit.spawn(26, (progress) =>
    kit.wave(vec3(feet.x, 0.9, feet.z), 10 + 95 * scale * easeOut(progress), DUST[0], DUST[1], 0.85 * (1 - progress) ** 1.3, {
      add: false,
      erode: 0.15 + progress * 0.5,
    }),
  );
  for (let i = 0; i < 3; i++) {
    const angle = i * 2.1 + use.seed,
      smokeAt = vec3(feet.x + Math.cos(angle) * radius * 0.8, 4, feet.z + Math.sin(angle) * radius * 0.8);
    after(kit, 2 + i * 4, () => billowSmoke(kit, smokeAt, 5, 8 * scale, [92, 70, 62], [32, 24, 22], 90, 1.1));
  }
  (kit.debris(vec3(feet.x, 3, feet.z), 12, 3, GRAVEL[0], GRAVEL[1], 54, {
    size: 3 * scale,
    up: 1.7,
    bounce: 0.4,
  }),
    kit.embers?.(point, 14, palette, 100, {
      spread: 14 * scale,
      size: 1.4,
    }),
    kit.spawn(10, (progress) => kit.light(vec3(point.x, point.y + 30, point.z), palette[1], 1.1 * (1 - progress), 420)),
    scorchGround(kit, feet, radius * 2.2 + 14 * power, palette, 140, {
      hotFor: 0.4,
    }),
    shake(kit, 0.6 + 0.4 * weight, point));
}
// Hyper Beam's recharge for 70 frames: grey smoke from the user's head every 4 frames, a flickering rim for the first 40% and a few
// sparks in front of it every 6 frames for the first 60%.
function showRecharge(kit, user, palette) {
  kit.spawn(70, (progress, age, seed) => {
    (age % 4 === 0 && kit.billow(kit.head(user), 1, 4, [180, 170, 160], [90, 84, 80], 30, 4, 0.6, 0.45 * (1 - progress)),
      progress < 0.4 &&
        kit.rim?.(user, palette, 0.1 * (1 - progress / 0.4) * (0.5 + 0.5 * Math.sin(age * 1.3)), {
          light: false,
        }),
      age % 6 === 0 &&
        progress < 0.6 &&
        kit.sparks(kit.front(user, 1), 2, 1.6, palette[1], palette[0], 12, {
          up: 0.6,
          len: 4,
        }));
  });
}
// Hyper Beam (opts.colors, opts.w width 13), following the move's 2D beam (track, segment). Before it fires, a charge builds at the
// mouth over 30 frames. Each time the beam starts (or shows again after 12 frames unseen) a muzzle blast goes off and the beam opens
// in 2 frames; a scorched line on the ground follows it and fades over 120 frames, dust rises beside it every 3 frames and the camera
// kicks every 10. The frame after the beam is gone it explodes at its end, the user shows its recharge and the beam fades out over 16
// frames. A hit when the beam was not seen in the last 8 frames fires a 16-frame beam itself and explodes 14 frames later; every other
// hit gives a hit effect. A miss before it fired shoots past the target and explodes on the ground there. All 2D particles and lights
// are hidden.
const hyperBeam = (opts = {}) => ({
    track: true,
    hideLights: () => true,
    hideParticles: () => true,
    frame(use, kit) {
      const palette = opts.colors || HYPER_BEAM_COLORS,
        data = use.data,
        frame = kit.frame,
        width = opts.w || 13,
        user = use.f;
      let line = segment(use, kit);
      // A line found without a real 2D beam does not count until it reaches 3/4 of the way to the target (before the first firing).
      // With a real 2D beam, aim at the target's body turned by the 2D beam's own aim error, as long as the 2D beam reaches, and stop
      // 3 above the ground if it points down.
      if (
        (line && !use.beam && !data.fired && line.p1.distanceTo(line.p0) < kit.body(use.t).distanceTo(line.p0) * 0.75 && (line = null),
        line && kit.at(user, 'mouth') && (line.p0 = kit.mouth(user)),
        line && use.beam && use.t)
      ) {
        const beam = use.beam,
          target = use.t,
          reach = Math.min(beam.len, beam.cut, beam.block ?? 1 / 0),
          aimAngle = Math.atan2(target.y - (target.z || 0) - (target.bodyH || 30) * 0.5 - beam.y0, target.x - beam.x0),
          offAngle = Math.atan2(Math.sin(beam.ang - aimAngle), Math.cos(beam.ang - aimAngle)),
          toTarget = kit.body(target).sub(line.p0),
          flatDistance = Math.hypot(toTarget.x, toTarget.z) || 1,
          yaw = Math.atan2(toTarget.z, toTarget.x) + offAngle,
          heading = vec3(Math.cos(yaw), toTarget.y / flatDistance, Math.sin(yaw)).normalize();
        line.p1 = line.p0
          .clone()
          .addScaledVector(heading, Math.max(3, heading.y < -0.01 ? Math.min(reach, (line.p0.y - 3) / -heading.y) : reach));
      }
      // The scorched line under the beam (data.ga to data.gb, last seen at data.gt), with a glow for its first 40 frames.
      if (
        (line && ((data.ga = vec3(line.p0.x, 0.6, line.p0.z)), (data.gb = vec3(line.p1.x, 0.6, line.p1.z)), (data.gt = frame)),
        data.gt != null)
      ) {
        const markAge = frame - data.gt;
        if (markAge >= 0 && markAge < 120) {
          const markFade = 1 - (markAge / 120) ** 2;
          (kit.crack(data.ga, data.gb, width * 2.4, SCORCH[0], SCORCH[1], 0.85 * markFade, {
            erode: 0.1,
            seed: 0.3,
          }),
            kit.crack(data.ga, data.gb, width * 3.4, SCORCH[0], SCORCH[1], 0.45 * markFade, {
              erode: 0.4,
              seed: 0.8,
            }),
            kit.crack(data.ga, data.gb, width * 0.42, palette[0], palette[3], 0.42 * Math.max(0, 1 - markAge / 40), {
              add: true,
              erode: 0.4,
              hot: 0.1,
              scroll: 1.2,
              seed: 0.6,
            }));
        }
      }
      if (!line) {
        if (use.live && !data.fired) drawBeamCharge(use, kit, palette, Math.min(1, use.age / 30), width);
        else if (data.last && data.seen === frame - 1 && !data.blasted) {
          // The beam was there last frame: explode once, as heavy as the heaviest hit so far (data.w).
          data.blasted = true;
          const last = data.last;
          (beamExplosion(use, kit, palette, last.p1.clone(), use.t, data.w ?? 0.6),
            showRecharge(kit, user, palette),
            kit.spawn(16, (progress, age, seed) => {
              (kit.tube(last.p0, last.p1, width * 0.4 * (1 - progress * 0.6), palette[1], palette[0], 0.7 * (1 - progress), {
                erode: 0.15 + 0.75 * progress,
                scroll: 2,
              }),
                kit.tube(last.p0, last.p1, width * 0.9 * (1 + progress), palette[0], palette[3], 0.25 * (1 - progress), {
                  erode: 0.5 + 0.4 * progress,
                  scroll: 1,
                  hot: 0,
                }));
            }));
        }
        return;
      }
      ((!data.fired || frame - (data.seen ?? -99) > 12) &&
        ((data.t0 = frame), muzzleBlast(kit, palette, line.p0.clone(), line.p1.clone().sub(line.p0).normalize(), width, user)),
        (data.fired = true),
        (data.seen = frame),
        (data.last = line));
      const open = Math.min(1, (frame - data.t0 + 2) / 4);
      if (
        (drawHyperBeam(kit, palette, line.p0, line.p1, width, frame, use.seed, open),
        frame % 10 === 0 && shake(kit, 0.14, line.p0),
        frame % 3 === 0)
      ) {
        const share = kit.rnd(frame, 3),
          smokeAt = data.ga.clone().lerp(data.gb, share),
          side = perp(data.gb.clone().sub(data.ga).normalize()),
          sign = frame % 2 ? 1 : -1;
        kit.billow(
          smokeAt
            .clone()
            .addScaledVector(side, sign * width * 1.2)
            .setY(2),
          1,
          5,
          DUST[0],
          DUST[1],
          30,
          4,
          0.5,
          0.6,
        );
      }
    },
    hit(use, kit, hit) {
      const palette = opts.colors || HYPER_BEAM_COLORS,
        data = use.data,
        user = use.f,
        target = hit.t,
        width = opts.w || 13,
        body = kit.body(target),
        scale = sizeOf(kit, target),
        weight = hitWeight(kit, hit);
      if (((data.w = Math.max(data.w ?? 0, weight)), !(kit.frame - (data.seen ?? -99) < 8))) {
        // seen is set 16 frames ahead (this beam's length), so hits until 8 frames after that do not fire another one.
        ((data.fired = true), (data.seen = kit.frame + 16));
        const mouth = kit.mouth(user);
        (muzzleBlast(kit, palette, mouth, body.clone().sub(mouth).normalize(), width, user),
          kit.spawn(16, (progress, age, seed) =>
            drawHyperBeam(kit, palette, kit.mouth(user), kit.body(target), width, kit.frame, seed, 1 - progress * progress),
          ),
          data.blasted ||
            ((data.blasted = true),
            after(kit, 14, () => {
              (beamExplosion(use, kit, palette, kit.body(target), target, data.w ?? weight), showRecharge(kit, user, palette));
            })));
      }
      hit.n % 2 === 0 &&
        kit.strikeHit(
          body,
          palette,
          1 * scale,
          aim(kit, {
            f: user,
            t: target,
          }),
          {
            h: hit,
            smoke: false,
            mark: false,
            ring: hit.n === 0,
          },
        );
    },
    miss(use, kit, hit) {
      const palette = opts.colors || HYPER_BEAM_COLORS,
        data = use.data,
        user = use.f,
        target = hit?.t || use.t,
        width = opts.w || 13;
      if (data.fired || data.missShown) return;
      data.missShown = true;
      const dir = aim(kit, {
          f: user,
          t: target,
        }),
        mouth = kit.mouth(user),
        missAt = kit
          .feet(target)
          .addScaledVector(perp(dir), (target.radius || 12) * 2.4 * (use.seed % 2 ? 1 : -1))
          .addScaledVector(dir, 40)
          .setY(3);
      (muzzleBlast(kit, palette, mouth, missAt.clone().sub(mouth).normalize(), width, user),
        kit.spawn(16, (progress, age, seed) =>
          drawHyperBeam(kit, palette, mouth, missAt, width * 0.9, kit.frame, seed, 1 - progress * progress),
        ),
        after(kit, 14, () => {
          (beamExplosion(
            use,
            kit,
            palette,
            missAt,
            {
              x: missAt.x,
              y: missAt.z,
              z: 0,
              radius: 12,
              bodyH: 20,
            },
            0.5,
          ),
            showRecharge(kit, user, palette));
        }));
    },
  }),
  // Flamethrower: a deeper orange for its hit effects, its flame palette, a dark red pair for its dark layers, and grey-brown smoke.
  FLAME_HIT_COLORS = [
    [226, 72, 14],
    [255, 132, 30],
    [255, 196, 96],
    [124, 24, 8],
  ],
  FLAME_COLORS = [
    [255, 104, 26],
    [255, 180, 50],
    [255, 240, 190],
    [150, 30, 16],
  ],
  FLAME_DARK = [
    [120, 30, 12],
    [50, 12, 6],
  ],
  SMOKE = [
    [86, 70, 66],
    [30, 24, 24],
  ];
/**
 * One frame of a flame stream from from to to: a hot thin jet near the mouth, two cones (bright and dark) widening toward the end, a
 * tube, puffs that drift along and swell as they go, flames and licks rising from it, flames splashing out around the end, a flare at
 * the mouth, lights, glow pools, and now and then a blaze at the end, a floating ember and smoke. seed varies the puffs and licks;
 * alpha fades it all.
 */
function drawFlames(kit, palette, from, to, width, frame, seed, alpha) {
  const dir = to.clone().sub(from),
    length = dir.length();
  if (length < 2) return;
  dir.multiplyScalar(1 / length);
  const side = vec3().crossVectors(dir, Y_AXIS);
  (side.lengthSq() < 0.01 && side.set(1, 0, 0), side.normalize());
  const up = vec3().crossVectors(dir, side),
    // A point along the stream, turned by angle around it at radius.
    around = (along, angle, radius) =>
      from
        .clone()
        .addScaledVector(dir, along)
        .addScaledVector(side, Math.cos(angle) * radius)
        .addScaledVector(up, Math.sin(angle) * radius);
  (kit.tube(from, from.clone().addScaledVector(dir, length * 0.45), width * 0.14, palette[2], palette[1], alpha * 0.8, {
    scroll: 6,
    hot: 0.7,
    tileU: length / 40,
  }),
    kit.cone(
      to.clone().addScaledVector(dir, width * 0.6),
      dir.clone().negate(),
      width * 1.5,
      length + width * 0.6,
      palette[0],
      palette[3],
      alpha * 0.4,
      {
        scroll: -4,
        tileU: Math.max(1.5, length / 40),
        erode: 0.42,
        hot: 0,
        seed: 0.3,
        tail: 0.02,
      },
    ),
    kit.cone(
      to.clone().addScaledVector(dir, width * 0.6),
      dir.clone().negate(),
      width * 1.8,
      length + width * 0.6,
      FLAME_DARK[0],
      FLAME_DARK[1],
      alpha * 0.3,
      {
        add: false,
        scroll: -3,
        tileU: Math.max(1.5, length / 44),
        erode: 0.55,
        hot: 0,
        seed: 0.8,
        tail: 0.02,
      },
    ),
    kit.tube(from, to, width * 0.5, palette[0], palette[3], alpha * 0.35, {
      scroll: 4,
      tileU: length / 34,
      erode: 0.4,
      seed: 0.4,
      hot: 0.1,
    }));
  for (let i = 0; i < 22; i++) {
    const random = kit.rnd(seed, i),
      spread = kit.rnd(seed, i + 30),
      share = (i / 22 + frame * 0.055 * (0.75 + 0.5 * random)) % 1,
      distance = share * length,
      swirl = Math.sin(frame * 0.23 + i * 1.7) * width * 0.5 * share;
    kit.puff(
      around(distance, i * 2.4 + frame * 0.13 + share * 3, width * (0.15 + 0.9 * share) * spread + swirl * 0.4).add(
        vec3(0, swirl * 0.5 + share * width * 0.6, 0),
      ),
      width * (0.75 + 1.3 * share) * (0.75 + 0.5 * random),
      share < 0.5 ? palette[0] : mixColor(palette[0], palette[3], share - 0.5),
      FLAME_DARK[0],
      0.8 * alpha * Math.min(1, 9 * share) * Math.min(1, 3.5 * (1 - share)),
      0.15 + 0.5 * share,
      i + frame * 0.05,
    );
  }
  for (let i = 0; i < 14; i++) {
    const random = kit.rnd(seed, i + 60),
      share = (i / 14 + frame * 0.06 * (0.7 + 0.6 * random)) % 1;
    kit.flame(
      around(share * length, i * 2.1 + frame * 0.1, width * (0.1 + 0.7 * share) * random),
      width * (0.5 + 1.1 * share),
      palette[1],
      palette[3],
      0.42 * alpha * Math.min(1, 6 * share) * Math.min(1, 3 * (1 - share)),
      0.2 + 0.5 * share,
      i + frame * 0.07,
    );
  }
  for (let i = 0; i < 7; i++) {
    const offset = kit.rnd(seed, i + 40),
      share = (offset + frame * 0.035) % 1;
    kit.lick(
      around(share * length, i * 1.9, width * 0.6 * share).add(vec3(0, width * (0.5 + 0.6 * share), 0)),
      width * (0.9 + 0.6 * share),
      width * (2 + 1.6 * share),
      palette[1],
      palette[3],
      0.55 * alpha * Math.min(1, 5 * share) * Math.min(1, 4 * (1 - share)),
      0.3 + 0.3 * share,
      Math.sin(frame * 0.2 + i) * 0.3,
    );
  }
  (kit.flare(from, width * 1.6, palette[2], palette[0], 0.7 * alpha, frame * 0.11), kit.bloom(from, width * 1.8, palette[0], 0.25 * alpha));
  for (let i = 0; i < 6; i++) {
    const angle = i * 1.047 + frame * 0.09,
      outward = side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle)),
      phase = (frame * 0.08 + i * 0.37) % 1;
    kit.flame(
      to
        .clone()
        .addScaledVector(outward, width * (0.8 + 2.2 * phase))
        .addScaledVector(dir, -width * phase),
      width * (1 + 0.8 * phase),
      i % 2 ? palette[0] : palette[1],
      palette[3],
      0.42 * alpha * (1 - phase),
      0.2 + 0.6 * phase,
      i + frame * 0.1,
    );
  }
  if (
    (frame % 3 === 0 && kit.blaze(to, 2, width * 1.3, palette[0], palette[3], 16, width * 1.6, 0.6),
    kit.light(from, palette[1], 0.6 * alpha, 90),
    kit.light(to, palette[0], 0.9 * alpha, 110),
    kit.glowPool?.(from.clone().lerp(to, 0.6), length * 0.4 + width * 2, palette[0], 0.16 * alpha),
    kit.glowPool?.(to, width * 4, palette[0], 0.2 * alpha),
    frame % 2 === 0)
  ) {
    const emberAt = around(kit.rnd(frame, 7) * length, kit.rnd(frame, 8) * TAU, width * 0.6);
    kit.spawn(40, (progress, age) =>
      kit.part(
        'dot',
        emberAt.clone().add(vec3(Math.sin(age * 0.2) * 2, age * 0.35, Math.cos(age * 0.17) * 2)),
        0.9 + 0.5 * (1 - progress),
        progress < 0.5 ? palette[1] : palette[0],
        palette[3],
        0.95 * (1 - progress),
        {
          add: true,
        },
      ),
    );
  }
  frame % 4 === 0 &&
    kit.billow(
      around(length * (0.45 + 0.5 * kit.rnd(frame, 9)), 0, 0).add(vec3(0, width * 1.5, 0)),
      1,
      width * 0.8,
      SMOKE[0],
      SMOKE[1],
      34,
      width * 0.6,
      0.5,
      0.5,
      {
        curl: 0.8,
      },
    );
}
// Flames licking up around a fighter for life frames (in over 3 frames, out over the last 40%), with a light on its body.
function engulf(kit, fighter, palette, life = 34, scale = 1) {
  kit.spawn(life, (progress, age, seed) => {
    const feet = kit.feet(fighter),
      height = kit.H(fighter),
      radius = (fighter.radius || 12) * 0.9,
      fade = progress > 0.6 ? (1 - progress) / 0.4 : Math.min(1, age / 3);
    for (let i = 0; i < 7; i++) {
      const angle = i * 0.9 + age * 0.06,
        phase = (age * 0.07 + i * 0.37) % 1,
        flameHeight = height * (0.45 + 0.4 * kit.rnd(seed, i)) * (0.6 + 0.6 * phase) * scale;
      kit.lick(
        vec3(feet.x + Math.cos(angle) * radius, Math.max(0, fighter.z || 0) + flameHeight * 0.5, feet.z + Math.sin(angle) * radius),
        10 * scale,
        flameHeight * 1.15,
        palette[1],
        palette[3],
        0.7 * fade * (1 - phase * 0.6),
        0.2 + 0.6 * phase,
        angle * 0.2,
      );
    }
    kit.light(kit.body(fighter), palette[1], 0.6 * fade, 80);
  });
}
// Flamethrower (opts.colors, opts.w width 12), following the move's 2D beam (track, segment). Before it fires, a charge gathers at the
// mouth with small flames licking up. Each time the stream starts (or shows again after 12 frames unseen) a ring bursts from the mouth
// and the camera kicks; while it shows, drawFlames draws it from the mouth and the camera kicks every 14 frames. The frame after it is
// gone, the stream shrinks toward its end over 18 frames and smoke and embers rise from the target. The first hit scorches the ground
// under the target; hits engulf it in flames (at most every 20 frames), every third hit gives a hit effect and the others sparks. A hit
// when the stream was not seen in the last 8 frames draws a 16-frame stream itself. If the target got burned by the move (status
// 'brn' now, not at the start), it is engulfed in big flames once, with a small hit effect and a fading glow. A miss before it fired
// shoots flames past the target and scorches the ground there. All 2D particles and lights are hidden.
const flamethrower = (opts = {}) => ({
    track: true,
    hideLights: () => true,
    hideParticles: () => true,
    // The target's status when the move starts, to tell a new burn from an old one.
    start(use) {
      use.data.s0 = use.t.status ?? null;
    },
    frame(use, kit) {
      const palette = opts.colors || FLAME_COLORS,
        data = use.data,
        frame = kit.frame,
        width = opts.w || 7,
        line = segment(use, kit),
        user = use.f,
        target = use.t;
      if (
        (line && kit.at(user, 'mouth') && (line.p0 = kit.mouth(user)),
        !data.burnt &&
          target.status === 'brn' &&
          data.s0 !== 'brn' &&
          use.hits.length &&
          ((data.burnt = true),
          engulf(kit, target, palette, 70, 1.25),
          kit.strikeHit(kit.body(target), palette, 0.9 * sizeOf(kit, target), null, {
            smoke: false,
            ring: false,
            w: 0.45,
          }),
          kit.rim?.(target, palette, 0.5),
          kit.spawn(60, (progress) =>
            kit.rim?.(target, palette, 0.45 * (1 - progress), {
              light: false,
            }),
          ),
          shake(kit, 0.2, kit.body(target))),
        !line)
      ) {
        if (use.live && !data.fired) {
          const mouth = kit.mouth(user),
            grow = Math.min(1, use.age / 18);
          (gather(kit, mouth, palette, grow, width * 1.5, use.seed),
            kit.rim?.(user, palette, 0.05 * grow, {
              light: false,
            }));
          for (let i = 0; i < 3; i++) {
            const phase = (frame * 0.08 + i / 3) % 1;
            kit.lick(
              mouth.clone().add(vec3(Math.cos(i * 2.1) * 3, phase * 8, Math.sin(i * 2.1) * 3)),
              4 + 3 * grow,
              8 + 6 * grow,
              palette[1],
              palette[3],
              0.6 * grow * (1 - phase),
              0.3 + 0.5 * phase,
            );
          }
        } else if (data.last && data.seen === frame - 1) {
          const last = data.last;
          (kit.spawn(18, (progress, age, seed) =>
            drawFlames(
              kit,
              palette,
              last.p0.clone().lerp(last.p1, easeOut(progress)),
              last.p1,
              width * (1 - progress * 0.4),
              kit.frame,
              seed,
              (1 - progress) ** 1.3,
            ),
          ),
            billowSmoke(kit, kit.body(target), 4, 6, SMOKE[0], SMOKE[1], 70, 0.6),
            kit.embers?.(kit.body(target), 10, palette, 80, {
              spread: 10,
              size: 1.2,
            }));
        }
        return;
      }
      if (!data.fired || frame - (data.seen ?? -99) > 12) {
        const dir = line.p1.clone().sub(line.p0).normalize();
        (kit.spawn(10, (progress) =>
          drawRing(
            kit,
            line.p0.clone().addScaledVector(dir, 3 + 10 * progress),
            dir,
            width * (0.9 + 2.2 * easeOut(progress)),
            width * 0.25 * (1 - progress * 0.6),
            palette[1],
            palette[0],
            FLAME_DARK[0],
            0.8 * (1 - progress) ** 1.3,
            {
              erode: progress * 0.4,
            },
          ),
        ),
          shake(kit, 0.3, line.p0));
      }
      ((data.fired = true),
        (data.seen = frame),
        (data.last = line),
        drawFlames(kit, palette, line.p0, line.p1, width, frame, use.seed, 1),
        frame % 14 === 0 && shake(kit, 0.08, line.p0));
    },
    hit(use, kit, hit) {
      const palette = opts.colors || FLAME_COLORS,
        data = use.data,
        user = use.f,
        target = hit.t,
        width = opts.w || 7,
        body = kit.body(target),
        scale = sizeOf(kit, target),
        dir = aim(kit, {
          f: user,
          t: target,
        }),
        frame = kit.frame;
      (frame - (data.seen ?? -99) < 8 ||
        ((data.fired = true),
        (data.seen = frame + 14),
        kit.spawn(16, (progress, age, seed) =>
          drawFlames(kit, palette, kit.mouth(user), kit.body(target), width, kit.frame, seed, 1 - progress * progress),
        )),
        frame - (data.eng ?? -99) > 20 && ((data.eng = frame), engulf(kit, target, palette, 30)),
        hit.n % 3 === 0
          ? (kit.strikeHit(body, FLAME_HIT_COLORS, 0.8 * scale, dir, {
              h: hit,
              smoke: hit.n === 0,
              mark: false,
              ring: hit.n === 0,
            }),
            shake(kit, 0.1 + 0.25 * hitWeight(kit, hit), body))
          : kit.sparks(body, 5, 3.2, palette[2], palette[0], 14, {
              dir: dir,
              spread: 1,
              len: 6,
            }),
        data.scarred ||
          ((data.scarred = true),
          scorchGround(kit, kit.feet(target), (target.radius || 12) * 2 + 6, palette, 160, {
            hotFor: 0.25,
          })));
    },
    miss(use, kit, hit) {
      const palette = opts.colors || FLAME_COLORS,
        data = use.data,
        user = use.f,
        target = hit?.t || use.t,
        width = opts.w || 7;
      if (data.fired || data.missShown) return;
      data.missShown = true;
      const dir = aim(kit, {
          f: user,
          t: target,
        }),
        mouth = kit.mouth(user),
        missAt = kit
          .feet(target)
          .addScaledVector(perp(dir), (target.radius || 12) * 2.2 * (use.seed % 2 ? 1 : -1))
          .addScaledVector(dir, 30)
          .setY(4);
      (kit.spawn(18, (progress, age, seed) => drawFlames(kit, palette, mouth, missAt, width, kit.frame, seed, 1 - progress * progress)),
        after(kit, 8, () => scorchGround(kit, missAt, 18, palette, 120)));
    },
  }),
  // Thunder Punch: a deeper yellow for its hit effect, its yellow palette, and a dark brown for its dark layers.
  THUNDER_HIT_COLORS = [
    [236, 160, 0],
    [255, 210, 50],
    [255, 236, 150],
    [150, 76, 0],
  ],
  THUNDER_COLORS = [
    [255, 196, 20],
    [255, 232, 110],
    [255, 250, 214],
    [180, 96, 0],
  ],
  THUNDER_DARK = [70, 40, 6],
  // Thunder Punch (opts.colors). While the move is live the user's fist (or a point in front of its chest) is a crackling ball of
  // electricity with a trail: small bolts jump off it every other frame, a bolt arcs over the user's body every 3 frames and sparks
  // drip from it. A hit drives a cone of light through the target and drops a flickering, forked bolt from 150 above onto it for 14
  // frames, with a ring facing the camera and one on the ground 2 frames later, a ground wave, bolts arcing over the target's body
  // (frames 9–48), sparks, a burn mark and a camera kick, bigger for heavier hits. A miss gives a small hit effect and a ring beside
  // the target.
  thunderPunch = (opts = {}) => ({
    hideLights: () => true,
    hideParticles: (particle) => particle.shape === 'glow' || (!!particle.glow && particle.add !== false),
    frame(use, kit) {
      if (!use.live) return;
      const palette = opts.colors || THUNDER_COLORS,
        user = use.f,
        fist = kit.fist(user, kit.fwd(user)),
        frame = kit.frame,
        grow = Math.min(1, use.age / 10),
        body = kit.body(user),
        radius = user.radius || 12,
        height = kit.H(user);
      if (
        (kit.rim?.(user, palette, 0.05 * grow, {
          light: false,
          scroll: 3,
        }),
        // (A flat card shows the fist itself: no solid ball over it.)
        kit.cards ||
          (kit.knob?.(fist, 3.6 + 1.4 * grow, [
            [212, 150, 20],
            [110, 60, 0],
          ]),
          kit.orb(fist, 4.4 + 1.6 * grow, palette[1], palette[0], 0.55, {
            scroll: 4,
            erode: 0.35,
            hot: 0.4,
          }),
          kit.shell(fist, 7 + 2.5 * grow, palette[1], palette[0], 0.55, {
            scroll: 3,
            erode: 0.35,
          }),
          kit.shell(fist, 8.5 + 2.5 * grow, THUNDER_DARK, [20, 10, 0], 0.4, {
            add: false,
            erode: 0.5,
            scroll: -2,
            hot: 0,
          })),
        kit.flare(fist, 8 + 3 * Math.sin(frame * 1.7), palette[2], palette[0], 0.6, frame * 0.4),
        kit.bloom(fist, 10, palette[0], 0.22),
        kit.light(fist, palette[1], 0.5 + 0.3 * (frame % 3 === 0 ? 1 : 0), 80),
        kit.trail('tpf' + use.id, fist, 4.2, palette[1], palette[0], 12),
        frame % 2 === 0)
      )
        for (let i = 0; i < 2; i++) {
          const angle = kit.rnd(frame, i) * TAU,
            end = fist.clone().add(vec3(Math.cos(angle) * 13, kit.srnd(frame, i + 3) * 11, Math.sin(angle) * 13));
          zig(kit, fist, end, 0.8, palette[2], palette[0], frame * 7 + i, 3.5, 3, 1);
        }
      if (frame % 3 === 0) {
        const startAngle = kit.rnd(frame, 9) * TAU,
          endAngle = startAngle + 1.2 + kit.rnd(frame, 10) * 2;
        zig(
          kit,
          vec3(body.x + Math.cos(startAngle) * radius, body.y + kit.srnd(frame, 11) * height * 0.4, body.z + Math.sin(startAngle) * radius),
          vec3(body.x + Math.cos(endAngle) * radius, body.y + kit.srnd(frame, 12) * height * 0.4, body.z + Math.sin(endAngle) * radius),
          0.6,
          palette[2],
          palette[0],
          frame * 3,
          4,
          4,
          0.8,
        );
      }
      frame % 2 === 0 &&
        kit.sparks(fist, 2, 1.5, palette[2], palette[0], 14, {
          up: -0.4,
          len: 4,
          w: 1.2,
          grav: 0.2,
          bounce: true,
        });
    },
    hit(use, kit, hit) {
      const palette = opts.colors || THUNDER_COLORS,
        target = hit.t,
        dir = aim(kit, {
          f: use.f,
          t: target,
        }),
        scale = sizeOf(kit, target),
        point = near(kit, use.f, target, dir),
        seed = use.seed + hit.n * 77,
        weight = hitWeight(kit, hit),
        feet = kit.feet(target),
        toCamera = dirToCamera(kit, point),
        power = 0.8 + 0.5 * weight;
      (kit.strikeHit(point, THUNDER_HIT_COLORS, scale * 1.1, dir, {
        h: hit,
      }),
        kit.spawn(12, (progress) => {
          const reach = 46 * scale * easeOut(progress);
          kit.cone(
            point.clone().addScaledVector(dir, reach),
            dir.clone().negate(),
            9 * scale * (1 - progress * 0.5),
            reach,
            palette[1],
            palette[0],
            0.8 * (1 - progress) ** 1.4,
            {
              scroll: 4,
              erode: 0.2 + progress * 0.6,
              hot: 0.4,
            },
          );
        }));
      const sky = vec3(point.x + kit.srnd(seed, 1) * 20, point.y + 150, point.z + kit.srnd(seed, 2) * 20),
        boltWidth = (2.3 + 1.4 * weight) * Math.sqrt(scale);
      // The bolt skips one frame in three after the first three (a flicker) and changes shape every 2 frames.
      kit.spawn(14, (progress, age) => {
        if (age > 2 && age % 3 === 2) return;
        const boltSeed = seed + Math.floor(age / 2) * 13,
          alpha = 1 - progress * 0.6;
        zig(kit, sky, point, boltWidth * (1 - progress * 0.4), palette[2], palette[0], boltSeed, 14, 7, alpha);
        for (let i = 0; i < 2; i++) {
          const forkFrom = sky.clone().lerp(point, 0.3 + 0.2 * i),
            forkTo = forkFrom
              .clone()
              .add(vec3(kit.srnd(boltSeed, i + 20) * 40, -20 - 20 * kit.rnd(boltSeed, i + 30), kit.srnd(boltSeed, i + 40) * 40));
          zig(kit, forkFrom, forkTo, boltWidth * 0.45, palette[2], palette[0], boltSeed + i * 5, 8, 4, alpha * 0.8);
        }
        (kit.light(vec3(point.x, point.y + 60, point.z), palette[1], 1.1 * (1 - progress), 420),
          kit.glowPool?.(feet, 60, palette[0], 0.3 * (1 - progress)));
      });
      for (let i = 0; i < 2; i++)
        after(kit, i * 2, () =>
          kit.spawn(14, (progress) =>
            drawRing(
              kit,
              i ? vec3(feet.x, 1, feet.z) : point,
              i ? Y_AXIS : toCamera,
              (10 + (48 + 14 * i) * easeOut(progress)) * scale * power,
              (2.6 * (1 - progress) + 0.6) * scale,
              palette[1],
              palette[0],
              THUNDER_DARK,
              0.85 * (1 - progress) ** 1.3,
              {
                erode: 0.15 + progress * 0.6,
                scroll: 3,
              },
            ),
          ),
        );
      (kit.spawn(20, (progress) =>
        kit.wave(
          vec3(feet.x, 0.9, feet.z),
          8 + 70 * scale * power * easeOut(progress),
          palette[1],
          palette[0],
          0.6 * (1 - progress) ** 1.3,
          {
            erode: 0.2 + progress * 0.5,
          },
        ),
      ),
        kit.spawn(48, (progress, age) => {
          if (age % 2 || age < 9) return;
          const body = kit.body(target),
            radius = (target.radius || 12) * 0.9,
            height = kit.H(target);
          for (let i = 0; i < 2; i++) {
            const startAngle = kit.rnd(seed + age, i) * TAU,
              endAngle = startAngle + 1 + kit.rnd(seed + age, i + 4) * 2;
            zig(
              kit,
              vec3(
                body.x + Math.cos(startAngle) * radius,
                body.y + kit.srnd(seed + age, i + 8) * height * 0.45,
                body.z + Math.sin(startAngle) * radius,
              ),
              vec3(
                body.x + Math.cos(endAngle) * radius,
                body.y + kit.srnd(seed + age, i + 12) * height * 0.45,
                body.z + Math.sin(endAngle) * radius,
              ),
              0.7 * (1 - progress * 0.5),
              palette[2],
              palette[0],
              seed + age * 3 + i,
              4,
              4,
              1 - progress,
            );
          }
        }),
        kit.sparks(vec3(feet.x, 4, feet.z), 12, 3.4, palette[2], palette[0], 22, {
          up: 0.9,
          len: 6,
          bounce: true,
        }),
        scorchGround(kit, feet, (target.radius || 12) * 1.6 + 10 * power, palette, 110, {
          hotFor: 0.45,
        }),
        shake(kit, 0.3 + 0.55 * weight, point));
    },
    miss(use, kit, hit) {
      const palette = opts.colors || THUNDER_COLORS,
        target = hit?.t || use.t,
        dir = aim(kit, {
          f: use.f,
          t: target,
        }),
        point = near(kit, use.f, target, dir).addScaledVector(perp(dir), (target.radius || 12) * 1.6);
      (kit.strikeHit(point, palette, 0.8, dir, {
        w: 0.3,
        smoke: false,
        mark: false,
      }),
        kit.spawn(12, (progress) =>
          drawRing(
            kit,
            point,
            dirToCamera(kit, point),
            8 + 34 * easeOut(progress),
            2 * (1 - progress) + 0.5,
            palette[1],
            palette[0],
            THUNDER_DARK,
            0.8 * (1 - progress) ** 1.3,
          ),
        ));
    },
  }),
  // Stone Edge: stone [main, light, hot, dark], and the orange glow of its cracks.
  STONE_COLORS = [
    [150, 128, 96],
    [204, 184, 148],
    [240, 230, 208],
    [64, 50, 36],
  ],
  STONE_GLOW = [255, 168, 60];
/**
 * Stone Edge's eruption at the target's feet (moved 2.2 radii back toward the user on a miss), for 96 frames: opts.n (9) stone spires,
 * a tall one in the middle and the rest leaning out around it, each 1–3 frames late, shooting up in 4 frames past full height and
 * settling by frame 9; they sink and fade over the last 20%, shedding debris and dust. Also a glowing shell and pool, glowing cracks
 * (3 for small eruptions, else 7), a burn mark, debris, shards, dust, a ground wave and ring, a camera kick, and on a hit a hit effect,
 * sparks and a light. scale sizes it (0.7 for a quick repeat hit, 0.55 for a miss); heavier hits throw more debris.
 */
function eruptStones(use, kit, target, opts, hitIndex, scale, isMiss, hit) {
  const palette = opts.colors || STONE_COLORS,
    glow = STONE_GLOW,
    feet = kit.feet(target).setY(0),
    height = kit.H(target),
    tallest = Math.max(40, height * (opts.h || 1.7)) * scale,
    radius = (target.radius || 12) * 1.3,
    count = opts.n || 9,
    seed = use.seed + hitIndex * 91,
    dir = aim(kit, {
      f: use.f,
      t: target,
    }),
    weight = hit ? hitWeight(kit, hit) : 0.4,
    life = 96;
  isMiss && feet.addScaledVector(dir, -radius * 2.2);
  const stones = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * TAU + kit.rnd(seed, i) * 0.6,
      distance = i === 0 ? 0 : radius * (0.5 + 0.7 * kit.rnd(seed, i + 20)),
      stoneHeight = tallest * (i === 0 ? 1 : 0.42 + 0.42 * kit.rnd(seed, i + 40)),
      lean = vec3(Math.cos(angle) * 0.38 * (i ? 1 : 0.1), 1, Math.sin(angle) * 0.38 * (i ? 1 : 0.1)).normalize();
    // hh: full height, ang: its angle around the centre (also its yaw and seed), del: frames before it starts to rise.
    stones.push({
      base: vec3(feet.x + Math.cos(angle) * distance, -1, feet.z + Math.sin(angle) * distance),
      lean: lean,
      hh: stoneHeight,
      ang: angle,
      del: i === 0 ? 0 : 1 + Math.floor(kit.rnd(seed, i + 60) * 3),
    });
  }
  kit.spawn(life, (progress, age) => {
    const sinkShare = progress > 0.8 ? (progress - 0.8) / 0.2 : 0,
      fade = sinkShare > 0.6 ? 1 - (sinkShare - 0.6) / 0.4 : 1;
    for (const stone of stones) {
      const stoneAge = age - stone.del;
      if (stoneAge < 0) continue;
      const rise = stoneAge < 4 ? easeOut(stoneAge / 4) * 1.14 : stoneAge < 9 ? 1.14 - 0.14 * ease((stoneAge - 4) / 5) : 1,
        heightNow = stone.hh * rise * (1 - 0.55 * sinkShare),
        base = stone.base.clone().setY(-1 - stone.hh * 0.25 * sinkShare);
      (kit.spire(base, stone.lean, heightNow * 0.27, heightNow, [146, 132, 114], [34, 26, 20], fade, {
        seed: (stone.ang * 0.21) % 1,
        erode: sinkShare * 0.5,
      }),
        kit.rock(
          base.clone().setY(heightNow * 0.12),
          [heightNow * 0.32, heightNow * 0.22, heightNow * 0.32],
          palette[0],
          palette[3],
          fade,
          {
            yaw: stone.ang,
            seed: (stone.ang * 0.4) % 1,
          },
        ),
        stoneAge < 7 &&
          stoneAge % 2 === 0 &&
          kit.flare(
            base.clone().addScaledVector(stone.lean, heightNow),
            4 + heightNow * 0.06,
            palette[2],
            glow,
            0.7 * (1 - stoneAge / 7),
            stone.ang,
          ));
    }
    if (age < 12) {
      const share = age / 12;
      kit.shell(feet.clone().setY(tallest * 0.3), radius * (1 + 1.9 * easeOut(share)), glow, palette[3], 0.32 * (1 - share), {
        erode: 0.3 + share * 0.5,
      });
    }
    if (
      (kit.pool(feet.clone().setY(0.5), radius * 1.9, glow, palette[3], 0.45 * fade * Math.max(0, 1 - progress * 2), {
        add: true,
        erode: 0.3 + progress * 0.4,
        hot: 0.4,
      }),
      sinkShare > 0 && age % 5 === 0)
    ) {
      const stone = stones[age % stones.length];
      (kit.debris(stone.base.clone().setY(stone.hh * 0.4), 3, 1.2, palette[0], palette[3], 30, {
        size: 2.2,
        up: 0.8,
        bounce: 0.3,
      }),
        kit.billow(stone.base.clone().setY(3), 1, 6, DUST[0], DUST[1], 30, 6, 0.3, 0.5));
    }
  });
  for (let i = 0, crackCount = scale < 0.8 ? 3 : 7; i < crackCount; i++) {
    const angle = i * 0.9 + seed,
      end = vec3(feet.x + Math.cos(angle) * radius * 3, 0.6, feet.z + Math.sin(angle) * radius * 3);
    kit.spawn(56, (progress) =>
      kit.crack(feet.clone().setY(0.6), end, 2.8, glow, palette[3], (1 - progress) ** 1.2, {
        add: true,
        head: easeOut(progress * 4) * 1.2,
        erode: 0.2 + progress * 0.5,
        hot: 0.5,
        seed: i * 0.3,
      }),
    );
  }
  if (
    (scorchGround(kit, feet, radius * 2.4, [palette[0], glow, palette[2], palette[3]], 120, {
      hotFor: 0.3,
    }),
    kit.debris(feet.clone().setY(3), Math.round((10 + 6 * weight) * Math.sqrt(scale)), 2.8 * Math.sqrt(scale), palette[1], palette[3], 60, {
      size: 2.8 * scale,
      up: 1.8,
      bounce: 0.45,
    }),
    kit.shards?.(feet.clone().setY(tallest * 0.4), 6, 3, [palette[0], palette[1], palette[2], palette[3]], 40, {
      size: 2.6,
      add: false,
    }),
    kit.billow(
      feet.clone().setY(3),
      9,
      8 * scale,
      mixColor(palette[1], [200, 190, 170], 0.5),
      mixColor(palette[3], [70, 60, 50], 0.5),
      60,
      radius * 1.4,
      0.35,
      0.75,
      {
        curl: 0.8,
      },
    ),
    kit.spawn(26, (progress) =>
      kit.wave(vec3(feet.x, 0.9, feet.z), 10 + 80 * scale * easeOut(progress), DUST[0], DUST[1], 0.85 * (1 - progress) ** 1.3, {
        add: false,
        erode: 0.15 + progress * 0.5,
      }),
    ),
    kit.spawn(16, (progress) =>
      drawRing(
        kit,
        vec3(feet.x, 1, feet.z),
        Y_AXIS,
        8 + 50 * scale * easeOut(progress),
        2.4 * (1 - progress) + 0.6,
        mixColor(glow, palette[1], 0.3),
        palette[0],
        palette[3],
        0.8 * (1 - progress) ** 1.3,
      ),
    ),
    shake(kit, isMiss ? 0.3 : 0.45 + 0.45 * weight, feet),
    !isMiss)
  ) {
    const body = kit.body(target);
    (kit.strikeHit(body, [palette[0], mixColor(glow, palette[1], 0.5), palette[2], palette[3]], 1.25 * sizeOf(kit, target), vec3(0, 1, 0), {
      h: hit,
      ring: false,
      mark: false,
    }),
      kit.sparks(feet.clone().setY(4), 12, 4.2, glow, palette[0], 20, {
        up: 1.3,
        len: 7,
        bounce: true,
      }),
      kit.light(body, glow, 1, 90));
  }
}
// Stone Edge (opts.colors, n spires, h height share). On its first frame the user's hand (if raised, else its foot) slams the ground:
// two rings, a flare, a dust wave, dust, debris, a burn mark and a camera kick. Until the first hit or miss, stone chunks circle that
// limb as it glows, a crack runs from it to the target in 14 frames with small spikes rising along it, and a dark pool with glowing
// cracks spreads at the target's feet, shedding debris, with small camera kicks. Each hit erupts stone spires under the target
// (eruptStones; a hit within 20 frames of the last is smaller, with 5 spires); the first miss erupts smaller ones short of the target.
const stoneEdge = (opts = {}) => ({
    hideLights: () => true,
    frame(use, kit) {
      if (!use.live || use.hits.length || use.missed) return;
      const palette = opts.colors || STONE_COLORS,
        glow = STONE_GLOW,
        user = use.f,
        target = use.t,
        frame = kit.frame,
        feet = kit.feet(target).setY(0.5),
        grow = Math.min(1, use.age / 20),
        radius = (target.radius || 12) * 1.5,
        limb = (use.data.lim ??= hasHandUp(kit, user) ? 'hand' : 'foot'),
        limbPos = limb === 'hand' ? kit.hand(user) : kit.foot(user),
        glowIn = Math.min(1, use.age / 6);
      if (!use.data.slam) {
        use.data.slam = true;
        const slamAt = vec3(limbPos.x, 0.9, limbPos.z);
        for (let i = 0; i < 2; i++)
          after(kit, i * 3, () =>
            kit.spawn(18, (progress) =>
              drawRing(
                kit,
                slamAt,
                Y_AXIS,
                5 + (40 + 14 * i) * easeOut(progress),
                2.2 * (1 - progress) + 0.6,
                glow,
                palette[0],
                palette[3],
                0.85 * (1 - progress) ** 1.3,
              ),
            ),
          );
        (kit.spawn(8, (progress) =>
          kit.flare(
            vec3(slamAt.x, 4, slamAt.z),
            22 * (0.6 + 0.6 * easeOut(progress)),
            palette[2],
            glow,
            0.75 * (1 - progress * progress),
            0.3,
          ),
        ),
          kit.spawn(16, (progress) =>
            kit.wave(slamAt, 6 + 40 * easeOut(progress), DUST[0], DUST[1], 0.8 * (1 - progress) ** 1.3, {
              add: false,
              erode: 0.15 + progress * 0.5,
            }),
          ),
          kit.billow(vec3(slamAt.x, 2, slamAt.z), 7, 6, DUST[0], DUST[1], 40, 10, 0.45, 0.7),
          kit.debris(vec3(slamAt.x, 1.5, slamAt.z), 10, 2, palette[0], palette[3], 38, {
            size: 2.4,
            up: 2,
            bounce: 0.35,
          }),
          scorchGround(kit, slamAt, 12, [palette[0], glow, palette[2], palette[3]], 90, {
            hotFor: 0.3,
          }),
          shake(kit, 0.3, slamAt));
      }
      (kit.bloom(limbPos, 6 + 3 * glowIn, glow, 0.2 * glowIn), kit.light(limbPos, glow, 0.5 * glowIn, 60));
      for (let i = 0; i < 4; i++) {
        const angle = frame * 0.2 + i * 1.571,
          distance = 5 + Math.sin(frame * 0.3 + i) * 1.2;
        kit.part(
          'chunk',
          limbPos
            .clone()
            .add(vec3(Math.cos(angle) * distance, (limb === 'hand' ? 1 : 3) + Math.sin(angle * 2) * 2, Math.sin(angle) * distance)),
          1.5 + 0.4 * (i % 2),
          palette[0],
          palette[3],
          glowIn,
          {
            add: false,
            rot: angle,
          },
        );
      }
      const start = vec3(limbPos.x, 0.6, limbPos.z),
        toFeet = feet.clone().setY(0.6).sub(start),
        crackLength = toFeet.length(),
        crackDir = toFeet.clone().multiplyScalar(1 / Math.max(1, crackLength)),
        crackGrow = Math.min(1, use.age / 14),
        crackEnd = start.clone().addScaledVector(crackDir, crackLength * crackGrow);
      (kit.crack(start, crackEnd, 3.4, SCORCH[0], SCORCH[1], 0.85, {
        erode: 0.15,
        seed: 0.2,
      }),
        kit.crack(start, crackEnd, 1.6, glow, palette[3], 0.8, {
          add: true,
          erode: 0.25,
          hot: 0.5,
          scroll: 1.5,
          seed: 0.5,
        }),
        crackGrow < 1 &&
          frame % 2 === 0 &&
          (kit.debris(crackEnd.clone().setY(1.5), 2, 1, palette[0], palette[3], 24, {
            size: 1.8,
            up: 2,
            bounce: 0.3,
          }),
          kit.billow(crackEnd.clone().setY(2), 1, 4, DUST[0], DUST[1], 24, 3, 0.4, 0.6)));
      // Four small spikes, on alternate sides, rise as the crack reaches them. Their lean uses only crackDir.z (as an x tilt), so they
      // lean sideways only on cracks that run along z.
      for (let i = 1; i <= 4; i++) {
        const share = i / 5;
        if (share > crackGrow) break;
        const spikeAt = start
            .clone()
            .addScaledVector(crackDir, crackLength * share)
            .addScaledVector(perp(crackDir), (i % 2 ? 1 : -1) * 4),
          spikeHeight = 6 + 3 * (i % 2);
        kit.spire(
          spikeAt.setY(-1),
          vec3((i % 2 ? 0.3 : -0.3) * crackDir.z, 1, 0).normalize(),
          spikeHeight * 0.3,
          spikeHeight * Math.min(1, (crackGrow - share) * 6),
          palette[1],
          palette[3],
          1,
          {
            seed: i * 0.2,
          },
        );
      }
      kit.pool(feet, radius * (0.5 + 0.6 * grow), mixColor(palette[3], [20, 14, 10], 0.5), [10, 8, 6], 0.6 * grow, {
        erode: 0.35,
      });
      for (let i = 0; i < 5; i++) {
        const angle = i * 1.257 + use.seed,
          end = vec3(feet.x + Math.cos(angle) * radius * (0.5 + grow), 0.6, feet.z + Math.sin(angle) * radius * (0.5 + grow));
        kit.crack(feet.clone().setY(0.6), end, 2.4, glow, palette[3], 0.9 * grow, {
          add: true,
          head: grow * 1.2,
          hot: 0.5,
        });
      }
      (kit.glowPool?.(feet, radius * 1.6, glow, 0.22 * grow),
        frame % 3 === 0 &&
          kit.debris(feet, 1, 0.8, palette[1], palette[3], 16, {
            size: 1.3,
            up: 1.7,
          }),
        frame % 8 === 0 && shake(kit, 0.05 + 0.08 * grow, feet));
    },
    hit(use, kit, hit) {
      const data = use.data,
        frame = kit.frame,
        isRepeat = frame - (data.lastAt ?? -99) < 20;
      ((data.lastAt = frame),
        eruptStones(
          use,
          kit,
          hit.t,
          isRepeat
            ? {
                ...opts,
                n: 5,
              }
            : opts,
          hit.n,
          isRepeat ? 0.7 : 1,
          false,
          hit,
        ));
    },
    miss(use, kit, hit) {
      use.data.missShown || ((use.data.missShown = true), eruptStones(use, kit, hit?.t || use.t, opts, 0, 0.55, true, null));
    },
  }),
  // Aura Sphere's blue palette.
  AURA_COLORS = [
    [52, 136, 255],
    [130, 200, 255],
    [226, 244, 255],
    [16, 56, 180],
  ],
  // The custom 3D moves of this file, by move name.
  CUSTOM = {
    // A dark ghost orb grows in the hands or at the mouth with closing rings and dark puffs, bursts free and flies with dark smoke
    // trails; on the target it bursts with rings, dark smoke and rising wisps and leaves a dark purple burn mark.
    'Shadow Ball': energyOrb({
      type: 'ghost',
      r: 13,
      dark: true,
      burst: 1.6,
      body: drawShadowBall,
      kick: 0.5,
      relKick: 0.3,
      darkC: [28, 10, 46],
    }),
    // A blue orb grows in the hands or at the mouth with closing rings, bursts free and flies with flame trails; on the target it
    // bursts with rings, flames around the feet, rising light, embers and a burn mark.
    'Aura Sphere': energyOrb({
      colors: AURA_COLORS,
      r: 12,
      burst: 1.6,
      body: drawAuraSphere,
      kick: 0.5,
      relKick: 0.3,
      darkC: [10, 26, 90],
    }),
    // Violet claws glow on the user until the first hit; each hit rakes three claw swipes across the target and leaves glowing scars.
    'Dragon Claw': dragonClaw({
      colors: DRAGON_COLORS,
    }),
    // A long charge at the mouth, then a thick orange beam with a muzzle blast that scorches a line on the ground; when it ends the
    // target explodes and the user smokes while it recharges.
    'Hyper Beam': hyperBeam({
      colors: HYPER_BEAM_COLORS,
      w: 13,
    }),
    // A charge at the mouth, then a stream of fire that engulfs the target and scorches the ground; a burn sets it ablaze.
    Flamethrower: flamethrower({
      colors: FLAME_COLORS,
      w: 12,
    }),
    // A crackling electric fist; the hit calls down a lightning bolt on the target, with bolts arcing over it after.
    'Thunder Punch': thunderPunch({
      colors: THUNDER_COLORS,
    }),
    // The user slams the ground, a crack runs to the target, and stone spires burst up under it on each hit.
    'Stone Edge': stoneEdge({
      colors: STONE_COLORS,
      n: 9,
      h: 1.7,
    }),
  };
export { CUSTOM, ball, beamNow, cuts, fromOf, gather, near, punch, ray, sizeOf, spires, zig };
