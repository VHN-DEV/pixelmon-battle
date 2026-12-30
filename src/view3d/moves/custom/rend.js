// Spacial Rend in 3D: tears in space. Before the first hit, two points by the user's sides glow pink, rings pulse at its feet and
// small tears flicker around it. The first two hits each open a tear across the target, and a big one opens 9 frames after the
// second. The next hit snaps them all shut with a burst; a miss or the end of the move snaps them without one. A snapped tear
// leaves a thin seam that fades out.
// Palkia's Origin Forme has a Spacial Rend of its own (src/offline/js/origin-moves.js, drawnFlat): its 2D drawing is shown instead.

import { V as vec3, easeOut, clamp01 } from '/view3d/moves/kit.js';
// Pink, its light and hot (near white) tints, dark purple, the near black of the void, deep purple; PALETTE is
// [main, light, hot, dark] like the kit's TYPE palettes.
const PINK = [255, 120, 220],
  LIGHT = [255, 196, 246],
  HOT = [255, 250, 255],
  DARK = [70, 10, 90],
  VOID = [14, 0, 26],
  DEEP = [120, 30, 130],
  PALETTE = [PINK, LIGHT, HOT, DARK],
  // Shakes the camera (kit.cam, if there is one) unless power is tiny.
  shake = (kit, power, pos) => {
    try {
      power > 0.02 && kit.cam?.(Math.min(1, power), pos);
    } catch {}
  };
/**
 * Where a tear lies: at centre, across the line from user to target, tilted up out of the ground plane by cut (radians). ax runs
 * along the tear, wd across it, n points at the target; L is its length (from the target's size, more when big).
 */
function tearFrame(kit, use, centre, cut, big) {
  const user = use.f,
    target = use.t,
    dx = target.x - user.x,
    dy = target.y - user.y,
    distance = Math.hypot(dx, dy) || 1,
    dirX = dx / distance,
    dirZ = dy / distance,
    side = vec3(-dirZ, 0, dirX),
    up = vec3(0, 1, 0),
    axis = side.clone().multiplyScalar(Math.cos(cut)).addScaledVector(up, Math.sin(cut)).normalize(),
    across = vec3(dirX, 0, dirZ).cross(axis).normalize(),
    length = Math.max(120, kit.H(target) * 3 + (target.radius || 12) * 2) * (big ? 1.4 : 1);
  return {
    c: centre,
    ax: axis,
    wd: across,
    L: length,
    big: big,
    n: vec3(dirX, 0, dirZ),
  };
}
/**
 * Draws a tear open by open (0–1): a jagged lens of near black bars inside glowing pink edges, sparkles in it, a bloom and a
 * light, sparks every other frame. seam (0–1) draws the thin line left once it has snapped shut.
 */
function drawTear(kit, tear, open, seed, frame, seam = 0) {
  if (open <= 0.01 && seam <= 0.01) return;
  const SEGMENTS = 22,
    halfWidth = tear.L * (tear.big ? 0.2 : 0.15) * open,
    points = [],
    widths = [];
  for (let i = 0; i <= SEGMENTS; i++) {
    const share = i / SEGMENTS,
      jag = 0.65 + 0.35 * kit.rnd(seed, i) + 0.18 * Math.sin(i * 2.7 + seed);
    (points.push(tear.c.clone().addScaledVector(tear.ax, (share - 0.5) * tear.L)),
      widths.push(halfWidth * Math.pow(Math.sin(share * Math.PI), 0.7) * jag));
  }
  if (open > 0.01) {
    for (let i = 0; i < SEGMENTS; i++) {
      const mid = points[i].clone().lerp(points[i + 1], 0.5),
        width = (widths[i] + widths[i + 1]) * 0.5;
      width < 0.3 ||
        (kit.bar(
          mid.clone().addScaledVector(tear.wd, -width),
          mid.clone().addScaledVector(tear.wd, width),
          (tear.L / SEGMENTS) * 1.15,
          VOID,
          0.96,
          false,
          0.6,
        ),
        kit.bar(
          mid.clone().addScaledVector(tear.wd, -width * 0.55),
          mid.clone().addScaledVector(tear.wd, width * 0.55),
          (tear.L / SEGMENTS) * 1.1,
          DEEP,
          0.35 * open,
          true,
          0.7,
        ));
    }
    for (let i = 0; i < (tear.big ? 26 : 14); i++) {
      const along = 0.08 + 0.84 * kit.rnd(seed, i + 40),
        index = Math.min(SEGMENTS - 1, Math.floor(along * SEGMENTS)),
        offset = widths[index] * 0.8 * kit.srnd(seed, i + 60),
        point = points[index]
          .clone()
          .lerp(points[index + 1], along * SEGMENTS - index)
          .addScaledVector(tear.wd, offset)
          .addScaledVector(tear.n, -0.8),
        twinkle = 0.55 + 0.45 * Math.sin(frame * 0.3 + i * 1.7);
      kit.glow(point, 0.9 + 1.3 * kit.rnd(seed, i + 80), HOT, 0.85 * open * twinkle);
    }
    for (const side of [-1, 1])
      for (let i = 0; i < SEGMENTS; i++) {
        const edgeFrom = points[i].clone().addScaledVector(tear.wd, side * widths[i]),
          edgeTo = points[i + 1].clone().addScaledVector(tear.wd, side * widths[i + 1]);
        (kit.bar(edgeFrom, edgeTo, 1.6 + 1.6 * open, LIGHT, 0.9 * open, true, 1.2),
          i % 3 === 0 && kit.glow(edgeFrom, 3 + 4 * open, PINK, 0.4 * open));
      }
    if ((kit.bloom(tear.c, tear.L * 0.55, PINK, 0.32 * open), kit.light(tear.c, PINK, 1.3 * open, tear.L * 1.6), frame % 2 === 0))
      for (let i = 0; i < 2; i++) {
        const along = kit.rnd(seed + frame, i),
          index = Math.min(SEGMENTS - 1, Math.floor(along * SEGMENTS));
        kit.sparks(
          points[index].clone().addScaledVector(tear.wd, (kit.rnd(seed + frame, i + 5) < 0.5 ? -1 : 1) * widths[index]),
          2,
          1.6,
          LIGHT,
          PINK,
          16,
        );
      }
  }
  if (seam > 0.01) for (let i = 0; i < SEGMENTS; i++) kit.bar(points[i], points[i + 1], 0.9, LIGHT, 0.7 * seam, true, 0.6);
}
// The move's hooks (see moves/index.js: use is the move in progress, with user f, target t, data, seed, age, live). The move's
// own 2D particles and lights are hidden.
const drawnFlat = (user) => !!user?.lastMove?.drawnFlat,
  SPACIAL_REND = {
    hideLights: () => true,
    hideParticles: (particle) => !drawnFlat(particle.own),
    keep: (visual) => drawnFlat(visual.own),
    frame(use, kit) {
      if (drawnFlat(use.f)) return;
      const data = use.data,
        user = use.f,
        target = use.t,
        frame = kit.frame;
      if (((data.tears ||= []), use.live && !data.tears.length)) {
        const grow = clamp01(use.age / 30),
          body = kit.body(user),
          height = kit.H(user),
          dx = target.x - user.x,
          dy = target.y - user.y,
          distance = Math.hypot(dx, dy) || 1,
          side = vec3(-dy / distance, 0, dx / distance);
        for (const sign of [-1, 1]) {
          const eye = body
            .clone()
            .addScaledVector(side, sign * (user.radius || 14) * 0.55)
            .add(vec3(0, height * 0.28, 0));
          (kit.glow(eye, 4 + 6 * grow + Math.sin(frame * 0.5) * 1.5, PINK, 0.9 * grow),
            kit.flare(eye, 6 + 8 * grow, HOT, PINK, 0.6 * grow, frame * 0.05),
            kit.light(eye, PINK, 0.8 * grow, 90));
        }
        const feet = kit.feet(user).setY(0.6),
          ringSize = (user.radius || 14) * 2;
        for (let i = 0; i < 2; i++) {
          const phase = (frame * 0.025 + i * 0.5) % 1;
          kit.wave(feet, ringSize * (0.4 + 1.6 * phase), LIGHT, PINK, 0.5 * (1 - phase) * grow, {
            erode: 0.2,
          });
        }
        if (
          (use.age % 7 === 3 &&
            (data.mini = {
              at: frame,
              seed: use.seed + use.age,
              c: body
                .clone()
                .add(
                  vec3(
                    kit.srnd(use.seed, use.age) * height * 0.8,
                    kit.rnd(use.seed, use.age + 1) * height * 0.6,
                    kit.srnd(use.seed, use.age + 2) * height * 0.8,
                  ),
                ),
              cut: kit.srnd(use.seed, use.age + 3) * 1.2,
            }),
          data.mini && frame - data.mini.at < 6)
        ) {
          const mini = tearFrame(kit, use, data.mini.c, data.mini.cut, false);
          ((mini.L *= 0.35), drawTear(kit, mini, frame - data.mini.at < 4 ? 0.7 : 0.3, data.mini.seed, frame));
        }
      }
      data.tears.length === 2 &&
        !data.bigAt &&
        frame - data.tears[1].at >= 9 &&
        !data.snap &&
        ((data.bigAt = frame),
        data.tears.push({
          at: frame,
          cut: 0.08,
          big: true,
          seed: use.seed + 7,
          c: kit.body(target).clone(),
        }));
      for (const tear of data.tears) {
        const shape = tearFrame(
            kit,
            use,
            tear.c,
            tear.cut * (Math.cos(Math.atan2(target.y - user.y, target.x - user.x)) < 0 ? -1 : 1),
            tear.big,
          ),
          open = easeOut((frame - tear.at) / 4) * (tear.big ? 1 : 0.85),
          fade = data.snap ? clamp01(1 - (frame - data.snap) / 3) : 1,
          seam = data.snap ? clamp01(1 - (frame - data.snap - 3) / 60) : 0;
        drawTear(kit, shape, open * fade, tear.seed, frame, data.snap && frame - data.snap > 2 ? seam : 0);
      }
    },
    hit(use, kit, hit) {
      if (drawnFlat(use.f)) return;
      const data = use.data,
        target = hit.t || use.t,
        frame = kit.frame;
      if (((data.tears ||= []), data.tears.length < 2)) {
        (data.tears.push({
          at: frame,
          cut: data.tears.length ? 0.85 : -0.85,
          big: false,
          seed: use.seed + data.tears.length * 31,
          c: kit.body(target).clone(),
        }),
          shake(kit, 0.25, kit.body(target)));
        return;
      }
      (data.tears.length === 2 &&
        data.tears.push({
          at: frame - 4,
          cut: 0.08,
          big: true,
          seed: use.seed + 7,
          c: kit.body(target).clone(),
        }),
        (data.snap = frame));
      const body = kit.body(target),
        feet = kit.feet(target).setY(0),
        radius = target.radius || 12,
        scale = Math.max(1, kit.H(target) / 40);
      (kit.spawn(10, (progress) => {
        (kit.bloom(body, (30 + 60 * progress) * scale, HOT, 0.9 * (1 - progress)),
          kit.flare(body, (20 + 50 * easeOut(progress)) * scale, HOT, PINK, 0.9 * (1 - progress), progress * 2),
          kit.light(body, PINK, 3 * (1 - progress), 200));
      }),
        kit.spawn(26, (progress) => {
          (kit.wave(vec3(feet.x, 0.8, feet.z), (8 + 90 * easeOut(progress)) * scale, LIGHT, PINK, 0.85 * (1 - progress) ** 1.2, {
            erode: 0.25,
          }),
            kit.pool(vec3(feet.x, 0.5, feet.z), radius * 2.6 * scale, DARK, VOID, 0.6 * (1 - progress * progress), {
              erode: 0.35,
            }),
            kit.pool(vec3(feet.x, 0.7, feet.z), radius * 2 * scale, PINK, DARK, 0.55 * Math.max(0, 1 - progress * 1.8), {
              add: true,
              erode: 0.45,
              hot: 0.4,
            }));
        }),
        kit.shards?.(body, 22, 4.5 * scale, PALETTE, 40),
        kit.sparks(body, 30, 5 * scale, LIGHT, PINK, 26),
        kit.strikeHit?.(body, PALETTE, 1.2 * scale, vec3(0, 1, 0), {
          smoke: false,
          h: hit,
          mark: false,
        }),
        shake(kit, 0.9, body));
    },
    miss(use, kit) {
      const data = use.data;
      data.snap ||= kit.frame;
    },
    end(use, kit) {
      const data = use.data;
      data.snap ||= kit.frame;
    },
  },
  // The custom 3D moves of this file, by move name.
  CUSTOM = {
    'Spacial Rend': SPACIAL_REND,
  };
export { CUSTOM };
