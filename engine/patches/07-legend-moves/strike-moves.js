// Patch 07-legend-moves: the legendaries' signature strikes, each as the anime shows it. Solgaleo's Sunsteel Strike (it enters its
// Radiant Sun phase, a sun blazing behind it, then hurls itself at the target like a meteor), Zacian's Behemoth Blade (the sword in
// its mouth grows into a giant blade of light, it leaps and slashes), Zamazenta's Behemoth Bash (its shield grows huge and it rams
// the target) and Melmetal's Double Iron Bash (it spins round its hex nut, then punches twice; each may flinch). The shared helpers
// (pbLmStep, pbLmPose, ...) are in prelude.js and charge-and-fire.js.

/** Charges at the target, turning toward it: up to `ticks` steps of `speed`; true once it reaches it. onStep(i) each tick. */
function* pbLmChargeAt(b, user, target, aim, { speed, ticks, turn = 0.35, gap = 6, onStep }) {
  for (let i = 0; i < ticks; i++) {
    if (pbLmCanHit(target)) aim.facing += pbLmWrap(pbLmAngle(user, target) - aim.facing) * turn;
    user.face(aim.facing);
    pbLmStep(b, user, aim.facing, speed);
    user.kvx *= 0.5;
    user.kvy *= 0.5;
    onStep?.(i);
    if (pbLmCanHit(target) && pbLmDistance(user, target) <= user.radius + target.radius + gap) return true;
    yield;
  }
  return false;
}

/** Sparks flying out from `at`: `count` streaks in the colours of `stops`. */
function pbLmSparks(b, at, stops, count, speed = [1.5, 4.5]) {
  const rng = b.vrng;
  for (let n = 0; n < count; n++) {
    const a = rng.range(0, Math.PI * 2),
      s = rng.range(speed[0], speed[1]);
    b.fx.add({
      x: at.x,
      y: at.y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s * 0.75 - 0.4,
      drag: 0.06,
      life: rng.int(12, 24),
      size: rng.range(1.2, 2.2),
      stops,
      shape: 'streak',
      stretch: 2.5,
      glow: 1,
    });
  }
}

/** A hexagon outline round (x, y), turned by `spin`, squashed to lie on the ground when `squash` < 1. */
function pbLmHexagon(ctx, x, y, r, spin, squash = 1) {
  ctx.beginPath();
  for (let i = 0; i <= 6; i++) {
    const a = spin + (i * Math.PI) / 3;
    ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r * squash);
  }
  ctx.closePath();
}

/* ------------------------------------------------------------------------------------------------------- Sunsteel Strike */

const PB_SUN = { core: [255, 252, 232], gold: [255, 208, 84], flame: [255, 140, 40], deep: [214, 70, 24] };
const PB_SUN_STOPS = {
  flare: [
    [0, [255, 255, 240], 1],
    [0.25, [255, 220, 110], 1],
    [0.6, [255, 140, 40], 0.9],
    [1, [200, 60, 20], 0],
  ],
  spark: [
    [0, [255, 255, 255], 1],
    [0.5, [255, 214, 96], 1],
    [1, [255, 120, 30], 0],
  ],
  mote: [
    [0, [255, 250, 220], 0],
    [0.5, [255, 214, 96], 1],
    [1, [255, 255, 255], 0],
  ],
};

/** The radiant sun behind Solgaleo as it powers up: a gold ring with long and short rays, slowly turning; `k` its strength. */
function pbSunDrawCorona(ctx, at, r, k, t, glow) {
  if (k <= 0.01) return;
  glow(ctx, at.x, at.y, r * 2.3, PB_SUN.flame, 0.35 * k);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(at.x, at.y);
  ctx.rotate(t * 0.015);
  for (let i = 0; i < 12; i++) {
    const length = r * (i % 2 ? 1.45 : 1.95) * (0.92 + 0.08 * Math.sin(t * 0.3 + i)),
      half = r * 0.12;
    ctx.fillStyle = pbLmRgba(i % 2 ? PB_SUN.flame : PB_SUN.gold, 0.6 * k);
    ctx.beginPath();
    ctx.moveTo(r * 0.85, -half);
    ctx.lineTo(length, 0);
    ctx.lineTo(r * 0.85, half);
    ctx.closePath();
    ctx.fill();
    ctx.rotate(Math.PI / 6);
  }
  ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = pbLmRgba(PB_SUN.gold, 0.9 * k);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(at.x, at.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  glow(ctx, at.x, at.y, r * 0.95, PB_SUN.core, 0.4 * k);
}

/** The blazing meteor round Solgaleo as it charges: white-hot at its front, gold, a flame fringe; `k` its strength. */
function pbSunDrawMeteor(ctx, at, r, facing, k, t, glow) {
  if (k <= 0.01) return;
  const fx = Math.cos(facing),
    fy = Math.sin(facing) * 0.8;
  glow(ctx, at.x - fx * r * 0.5, at.y - fy * r * 0.5, r * 2.1, PB_SUN.deep, 0.45 * k);
  glow(ctx, at.x, at.y, r * 1.5 * (1 + 0.06 * Math.sin(t * 0.8)), PB_SUN.flame, 0.55 * k);
  glow(ctx, at.x + fx * r * 0.35, at.y + fy * r * 0.35, r * 1.05, PB_SUN.gold, 0.7 * k);
  glow(ctx, at.x + fx * r * 0.6, at.y + fy * r * 0.6, r * 0.6, PB_SUN.core, 0.9 * k);
}

function* pbSunsteelStrike(b, user, target, move, { glow }) {
  const rng = b.vrng,
    fx = b.fx;
  const aim = { facing: pbLmAngle(user, target) },
    sun = { k: 0, meteor: 0 };
  const size = () => Math.max(18, user.bodyH * 0.75);
  const corona = b.visual({
    layer: 'depth',
    y: () => user.y - 1,
    draw: (ctx, t) => !user.hidden && pbSunDrawCorona(ctx, pbLmBody(user), size() * 1.05, sun.k, t, glow),
  });
  const vis = b.visual({
    layer: 'top',
    draw: (ctx, t) => {
      if (user.hidden) return;
      // the sun on its forehead shines
      const head = user.pt('head');
      glow(ctx, head.x, head.y, 8 + 6 * sun.k, PB_SUN.gold, 0.8 * sun.k);
      glow(ctx, head.x, head.y, 3 + 3 * sun.k, PB_SUN.core, sun.k);
      pbSunDrawMeteor(ctx, pbLmBody(user), size(), aim.facing, sun.meteor, t, glow);
    },
  });
  user.melee = true;
  let dealt = 0;
  try {
    // 1. Radiant Sun phase: a sun blazes up behind it as it gathers the sun's light.
    user.face(aim.facing);
    user.play(pbLmPose(user, 'Charge', 'Idle'), { loop: true, speed: 0.7 });
    b.sfx('dbv4s_sun_gather', 0.9, user.x);
    for (let i = 0; i < 32; i++) {
      sun.k = pbLmEaseOut(Math.min(1, (i + 1) / 20));
      if (i % 2 === 0) pbLmInflow(b, pbLmBody(user), PB_SUN_STOPS.mote, { near: 14, far: 46, life: 12, size: [1.6, 3] });
      b.dimT = 0.35 * Math.min(1, i / 12);
      yield;
    }
    // 2. It bursts into a blazing meteor and hurls itself at the target.
    b.threat(user, target, 'dash');
    b.sfx('dbvb_meteor_roar', 1, user.x);
    b.sfx('dash', 0.8, user.x, 0.8);
    b.flash([255, 230, 160], 0.25, 6);
    user.play(pbLmPose(user, 'Attack', 'Walk', 'Idle'), { loop: true, speed: 2 });
    const reached = yield* pbLmChargeAt(b, user, target, aim, {
      speed: 10,
      ticks: 22,
      onStep: (i) => {
        sun.meteor = Math.min(1, (i + 1) / 3);
        sun.k = Math.max(0, sun.k - 0.15);
        user.afterimage([255, 180, 60], 10);
        const at = pbLmBody(user),
          back = aim.facing + Math.PI;
        for (let n = 0; n < 3; n++) {
          const a = back + rng.range(-0.5, 0.5),
            s = rng.range(1.5, 3.5);
          fx.add({
            x: at.x + rng.range(-4, 4),
            y: at.y + rng.range(-4, 4),
            vx: Math.cos(a) * s,
            vy: Math.sin(a) * s * 0.8 - 0.3,
            life: rng.int(12, 20),
            size: rng.range(4, 7),
            size1: 1,
            stops: PB_SUN_STOPS.flare,
            shape: 'glow',
          });
        }
        b.dimT = 0.35;
      },
    });
    // 3. The meteor strikes: a blast of sunlight.
    if (reached) {
      dealt =
        b.hit(user, target, move, { frac: 1, kb: 6, kbAng: aim.facing, hitstop: 16, shake: 1.2, punch: 0.3, fx: 'spark', launch: 2 }) || 0;
      const at = pbLmBody(target);
      b.sfx('dbv4s_sun_impact', 1, target.x);
      b.sfx('dbvb_meteor_boom', 0.9, target.x);
      b.flash([255, 236, 170], 0.4, 8);
      b.shakeAdd(1);
      fx.add({
        x: target.x,
        y: target.y,
        life: 26,
        size: 10,
        size1: 78,
        stops: PB_SUN_STOPS.flare,
        shape: 'ring',
        layer: 'ground',
        width: 5,
        add: true,
        squash: 0.5,
      });
      for (let n = 0; n < 30; n++) {
        const a = rng.range(0, Math.PI * 2),
          s = rng.range(1, 4.5);
        fx.add({
          x: at.x,
          y: at.y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s * 0.7 - 0.5,
          drag: 0.05,
          life: rng.int(18, 32),
          size: rng.range(3, 7),
          size1: 1,
          stops: PB_SUN_STOPS.flare,
          shape: 'glow',
        });
      }
      pbLmSparks(b, at, PB_SUN_STOPS.spark, 20);
    }
    if (!dealt) b.miss(target, move);
    sun.meteor = 0;
    user.play('Idle', { loop: true });
    for (let i = 0; i < 14; i++) {
      sun.k = Math.max(0, sun.k - 0.1);
      yield;
    }
  } finally {
    vis.dead = true;
    corona.dead = true;
    user.melee = false;
  }
}

/* ------------------------------------------------------------------------------------------------------- Behemoth Blade */

const PB_BB = { aura: [90, 170, 255], light: [214, 236, 255], core: [255, 255, 255], hilt: [255, 200, 80] };
const PB_BB_STOPS = {
  glint: [
    [0, [255, 255, 255], 1],
    [0.5, [190, 225, 255], 1],
    [1, [90, 170, 255], 0],
  ],
  mote: [
    [0, [200, 230, 255], 0],
    [0.5, [150, 205, 255], 1],
    [1, [255, 255, 255], 0],
  ],
};

/** Zacian's sword grown into a giant blade of light, from the hilt in its mouth (blade.H) to its tip (blade.T). */
function pbBbDrawBlade(ctx, blade, t, glow) {
  if (blade.a <= 0.01) return;
  const { H, T } = blade,
    length = Math.hypot(T.x - H.x, T.y - H.y);
  if (length < 1) return;
  const half = 3.4 + 0.4 * Math.sin(t * 0.5);
  // a sword: straight edges to a sharp point, a little wider than the hilt
  const shape = (w) => {
    ctx.beginPath();
    ctx.moveTo(0, -w * 0.7);
    ctx.lineTo(length * 0.86, -w);
    ctx.lineTo(length, 0);
    ctx.lineTo(length * 0.86, w);
    ctx.lineTo(0, w * 0.7);
    ctx.closePath();
  };
  ctx.save();
  ctx.translate(H.x, H.y);
  ctx.rotate(Math.atan2(T.y - H.y, T.x - H.x));
  ctx.globalCompositeOperation = 'lighter';
  for (const [w, color, a] of [
    [2.6, PB_BB.aura, 0.35],
    [1.4, PB_BB.light, 0.8],
    [0.5, PB_BB.core, 1],
  ]) {
    ctx.fillStyle = pbLmRgba(color, a * blade.a);
    shape(half * w);
    ctx.fill();
  }
  // the gold cross-guard at the hilt
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = pbLmRgba(PB_BB.hilt, blade.a);
  ctx.fillRect(-1.5, -half * 2.2, 3, half * 4.4);
  ctx.restore();
  // a glint running up the blade now and then
  const run = ((t % 40) / 40) * 1.6;
  if (run < 1) glow(ctx, pbLmLerp(H.x, T.x, run), pbLmLerp(H.y, T.y, run), 6, PB_BB.core, 0.9 * blade.a);
  glow(ctx, H.x, H.y, 9, PB_BB.aura, 0.5 * blade.a);
}

function* pbBehemothBlade(b, user, target, move, { glow }) {
  const rng = b.vrng,
    fx = b.fx;
  const aim = { facing: pbLmAngle(user, target) },
    blade = { a: 0, H: pbLmMouth(user, aim.facing), T: pbLmMouth(user, aim.facing) },
    trail = [];
  // The blade's pose: turned `sweep` from the way it faces, tilted `raise` up off the ground, `length` long.
  const pose = { sweep: -0.5, raise: 1.1, length: 14 };
  const place = () => {
    blade.H = pbLmMouth(user, aim.facing);
    blade.T = pbSsTip(blade.H, aim.facing, pose.sweep, pose.raise, pose.length);
  };
  const vis = b.visual({
    layer: 'top',
    draw: (ctx, t) => {
      if (user.hidden) return;
      pbSsDrawTrail(ctx, trail, b.tick);
      pbBbDrawBlade(ctx, blade, t, glow);
    },
  });
  user.melee = true;
  let dealt = 0;
  try {
    // 1. It raises its sword, which grows into a giant blade of light.
    user.face(aim.facing);
    user.play(pbLmPose(user, 'Charge', 'Idle'), { loop: true, speed: 0.7 });
    b.sfx('ar35me_it_steel', 0.9, user.x);
    b.sfx('hh39d_grow', 0.7, user.x, 1.2);
    for (let i = 0; i < 26; i++) {
      const k = pbLmEaseOut(Math.min(1, (i + 1) / 18));
      blade.a = Math.min(1, (i + 1) / 6);
      pose.length = pbLmLerp(14, 68, k);
      place();
      if (i % 2 === 0) pbLmInflow(b, blade.T, PB_BB_STOPS.mote, { near: 8, far: 30, life: 10 });
      b.dimT = 0.3 * Math.min(1, i / 10);
      yield;
    }
    b.sfx('blade', 0.9, user.x, 0.8);
    pbLmSparks(b, blade.T, PB_BB_STOPS.glint, 10, [1, 2.5]);
    // 2. It leaps at the target, the blade held high.
    b.threat(user, target, 'dash');
    b.sfx('dash', 0.9, user.x, 0.9);
    user.play(pbLmPose(user, 'Attack', 'Walk', 'Idle'), { loop: true, speed: 2 });
    const reached = yield* pbLmChargeAt(b, user, target, aim, {
      speed: 9,
      ticks: 18,
      gap: 14,
      onStep: () => {
        user.afterimage([120, 190, 255], 10);
        place();
        b.dimT = 0.3;
      },
    });
    // 3. One great slash, down and across, leaving a crescent of light.
    user.play(pbLmPose(user, 'Scratch', 'Attack', 'Idle'));
    b.sfx('slash', 1, user.x, 0.8);
    for (let i = 0; i < 9; i++) {
      const u = pbLmEaseOut((i + 1) / 9);
      pose.sweep = pbLmLerp(-0.9, 1.0, u);
      pose.raise = pbLmLerp(1.15, -0.25, u);
      place();
      trail.push({ H: blade.H, T: blade.T, t: b.tick });
      if (i === 4 && reached && pbLmCanHit(target)) {
        dealt = b.hit(user, target, move, { frac: 1, kb: 5, kbAng: aim.facing, hitstop: 14, shake: 1, punch: 0.25, fx: 'spark' }) || 0;
        if (dealt) {
          const at = pbLmBody(target);
          b.sfx('aa12pb_steel_clang', 1, target.x);
          b.flash([220, 240, 255], 0.3, 6);
          pbLmSparks(b, at, PB_BB_STOPS.glint, 26);
          fx.add({
            x: target.x,
            y: target.y,
            life: 22,
            size: 8,
            size1: 60,
            stops: PB_BB_STOPS.glint,
            shape: 'ring',
            layer: 'ground',
            width: 4,
            add: true,
            squash: 0.5,
          });
        }
      }
      yield;
    }
    if (!dealt) b.miss(target, move);
    // 4. The blade fades back into the sword.
    user.play('Idle', { loop: true });
    for (let i = 0; i < 14; i++) {
      blade.a = Math.max(0, blade.a - 0.08);
      pose.length = Math.max(14, pose.length - 4);
      place();
      yield;
    }
  } finally {
    vis.dead = true;
    user.melee = false;
  }
}

/* -------------------------------------------------------------------------------------------------------- Behemoth Bash */

const PB_BH = { face: [96, 128, 196], shine: [200, 220, 255], rim: [226, 60, 54], gold: [255, 204, 90] };
const PB_BH_STOPS = {
  glint: [
    [0, [255, 255, 255], 1],
    [0.5, [255, 210, 120], 1],
    [1, [226, 60, 54], 0],
  ],
  mote: [
    [0, [255, 230, 200], 0],
    [0.5, [255, 190, 110], 1],
    [1, [255, 255, 255], 0],
  ],
};

/** Zamazenta's shield grown huge, held before it at `at` facing `facing`: a heraldic shield, steel blue in a red and gold rim. */
function pbBhDrawShield(ctx, at, h, k, t, glow) {
  if (k <= 0.01) return;
  const w = h * 0.8;
  const outline = (s) => {
    ctx.beginPath();
    ctx.moveTo(at.x - w * 0.5 * s, at.y - h * 0.5 * s);
    ctx.lineTo(at.x + w * 0.5 * s, at.y - h * 0.5 * s);
    ctx.quadraticCurveTo(at.x + w * 0.5 * s, at.y + h * 0.15 * s, at.x, at.y + h * 0.5 * s);
    ctx.quadraticCurveTo(at.x - w * 0.5 * s, at.y + h * 0.15 * s, at.x - w * 0.5 * s, at.y - h * 0.5 * s);
    ctx.closePath();
  };
  glow(ctx, at.x, at.y, h * 0.95, PB_BH.gold, 0.4 * k);
  ctx.save();
  ctx.globalAlpha = 0.9 * k;
  ctx.fillStyle = pbLmRgba(PB_BH.rim, 1);
  outline(1);
  ctx.fill();
  ctx.fillStyle = pbLmRgba(PB_BH.gold, 1);
  outline(0.9);
  ctx.fill();
  ctx.fillStyle = pbLmRgba(PB_BH.face, 1);
  outline(0.78);
  ctx.fill();
  // its emblem: a gold star of four points, and a sheen sliding across
  ctx.fillStyle = pbLmRgba(PB_BH.gold, 1);
  const s = h * 0.16;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4,
      r = i % 2 ? s * 0.35 : s;
    ctx[i ? 'lineTo' : 'moveTo'](at.x + Math.sin(a) * r, at.y - h * 0.05 - Math.cos(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  outline(0.78);
  ctx.clip();
  const sweep = ((t % 50) / 50) * 2 - 0.5;
  ctx.fillStyle = pbLmRgba(PB_BH.shine, 0.35 * k);
  ctx.beginPath();
  ctx.moveTo(at.x + w * (sweep - 0.6), at.y - h);
  ctx.lineTo(at.x + w * (sweep - 0.35), at.y - h);
  ctx.lineTo(at.x + w * (sweep - 0.85), at.y + h);
  ctx.lineTo(at.x + w * (sweep - 1.1), at.y + h);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function* pbBehemothBash(b, user, target, move, { glow }) {
  const rng = b.vrng,
    fx = b.fx;
  const aim = { facing: pbLmAngle(user, target) },
    shield = { k: 0, h: 10 };
  // held before its chest, toward the target
  const front = () => {
    const at = pbLmBody(user);
    return { x: at.x + Math.cos(aim.facing) * user.radius * 0.9, y: at.y + Math.sin(aim.facing) * user.radius * 0.5 };
  };
  const vis = b.visual({ layer: 'top', draw: (ctx, t) => !user.hidden && pbBhDrawShield(ctx, front(), shield.h, shield.k, t, glow) });
  user.melee = true;
  let dealt = 0;
  try {
    // 1. Its shield glows and grows huge before it.
    user.face(aim.facing);
    user.play(pbLmPose(user, 'Charge', 'Idle'), { loop: true, speed: 0.7 });
    b.sfx('dbv5h_steel_rear', 0.9, user.x);
    b.sfx('hh39d_grow', 0.7, user.x, 0.9);
    const full = Math.max(34, user.bodyH * 1.35);
    for (let i = 0; i < 26; i++) {
      const k = pbLmEaseOut(Math.min(1, (i + 1) / 18));
      shield.k = Math.min(1, (i + 1) / 6);
      shield.h = pbLmLerp(10, full, k);
      if (i % 2 === 0) pbLmInflow(b, front(), PB_BH_STOPS.mote, { near: 10, far: 36, life: 10 });
      b.dimT = 0.3 * Math.min(1, i / 10);
      yield;
    }
    pbLmSparks(b, front(), PB_BH_STOPS.glint, 10, [1, 2.5]);
    // 2. Shield first, it rams the target.
    b.threat(user, target, 'dash');
    b.sfx('dash', 1, user.x, 0.75);
    user.play(pbLmPose(user, 'QuickStrike', 'Attack', 'Walk', 'Idle'), { loop: true, speed: 2 });
    const reached = yield* pbLmChargeAt(b, user, target, aim, {
      speed: 8.5,
      ticks: 20,
      gap: 10,
      onStep: (i) => {
        user.afterimage([255, 130, 100], 10);
        if (i % 2 === 0)
          fx.add({
            x: user.x - Math.cos(aim.facing) * 8,
            y: user.y,
            vx: -Math.cos(aim.facing),
            vy: -0.3,
            life: 22,
            size: 4,
            size1: 10,
            stops: PB_BH_STOPS.mote,
            shape: 'pxpuff',
            add: false,
          });
        b.dimT = 0.3;
      },
    });
    // 3. The crash: a ringing clang, a shock of light round the shield.
    if (reached && pbLmCanHit(target)) {
      dealt =
        b.hit(user, target, move, { frac: 1, kb: 7, kbAng: aim.facing, hitstop: 16, shake: 1.3, punch: 0.3, fx: 'spark', launch: 1 }) || 0;
      if (dealt) {
        const at = front();
        b.sfx('aa12pb_steel_clang', 1, target.x, 0.8);
        b.sfx('dbvb_steel_slam', 0.9, target.x);
        b.flash([255, 236, 210], 0.35, 8);
        b.shakeAdd(1);
        b.visual({
          layer: 'top',
          owner: 'arena',
          life: 22,
          draw: (ctx, t, age) => {
            const u = age / 22;
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = pbLmRgba(PB_BH.gold, 0.9 * (1 - u));
            ctx.lineWidth = 3 * (1 - u) + 0.5;
            pbLmHexagon(ctx, at.x, at.y, shield.h * (0.5 + 1.6 * u), 0.3, 0.85);
            ctx.stroke();
            ctx.restore();
          },
        });
        pbLmSparks(b, at, PB_BH_STOPS.glint, 28);
      }
    }
    if (!dealt) b.miss(target, move);
    // 4. The shield breaks up into motes of light.
    user.play('Idle', { loop: true });
    for (let i = 0; i < 14; i++) {
      shield.k = Math.max(0, shield.k - 0.08);
      if (i % 3 === 0) pbLmSparks(b, front(), PB_BH_STOPS.glint, 3, [0.5, 1.5]);
      yield;
    }
  } finally {
    vis.dead = true;
    user.melee = false;
  }
}

/* ------------------------------------------------------------------------------------------------------ Double Iron Bash */

const PB_DIB = { steel: [196, 206, 222], shine: [255, 255, 255], gold: [255, 200, 90] };
const PB_DIB_STOPS = {
  spark: [
    [0, [255, 255, 255], 1],
    [0.5, [255, 214, 120], 1],
    [1, [160, 170, 190], 0],
  ],
  whirl: [
    [0, [255, 255, 255], 0.8],
    [1, [196, 206, 222], 0],
  ],
};

function* pbDoubleIronBash(b, user, target, move, { glow }) {
  const aim = { facing: pbLmAngle(user, target) },
    spin = { k: 0, a: 0 };
  const vis = b.visual({
    layer: 'top',
    draw: (ctx, t) => {
      if (user.hidden || spin.k <= 0.01) return;
      // It spins round its hex nut: a steel hexagon turning round its body, whirl arcs and a glint of gold.
      const at = pbLmBody(user),
        r = Math.max(16, user.bodyH * 0.62);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineWidth = 3;
      ctx.strokeStyle = pbLmRgba(PB_DIB.steel, 0.75 * spin.k);
      pbLmHexagon(ctx, at.x, at.y, r, spin.a, 0.8);
      ctx.stroke();
      ctx.lineWidth = 2;
      for (let n = 0; n < 3; n++) {
        ctx.strokeStyle = pbLmRgba(PB_DIB.shine, (0.5 - n * 0.14) * spin.k);
        ctx.beginPath();
        ctx.ellipse(at.x, at.y, r * (1.15 + n * 0.12), r * (0.9 + n * 0.1), 0, spin.a * 2 + n * 0.6, spin.a * 2 + n * 0.6 + 1.6);
        ctx.stroke();
      }
      ctx.restore();
      glow(ctx, at.x, at.y, r * 0.6, PB_DIB.gold, 0.3 * spin.k);
    },
  });
  user.melee = true;
  let dealt = 0;
  try {
    // 1. It spins round its hex nut, faster and faster.
    user.face(aim.facing);
    user.play(pbLmPose(user, 'Charge', 'Idle'), { loop: true, speed: 1 });
    b.sfx('gmxb_steel_grind', 0.8, user.x);
    for (let i = 0; i < 22; i++) {
      spin.k = Math.min(1, (i + 1) / 6);
      spin.a += 0.12 + 0.02 * i;
      b.dimT = 0.25 * Math.min(1, i / 10);
      yield;
    }
    // 2. It closes in...
    b.threat(user, target, 'dash');
    b.sfx('dash', 0.8, user.x, 0.9);
    user.play(pbLmPose(user, 'Walk', 'Idle'), { loop: true, speed: 2 });
    const reached = yield* pbLmChargeAt(b, user, target, aim, {
      speed: 7,
      ticks: 18,
      gap: 8,
      onStep: () => {
        spin.a += 0.5;
        b.dimT = 0.25;
      },
    });
    spin.k = 0;
    // 3. ...and punches twice, each a heavy clang (each may make the target flinch).
    for (let blow = 0; reached && blow < 2; blow++) {
      user.play(pbLmPose(user, 'Punch', 'Attack', 'Idle'));
      for (let i = 0; i < 5; i++) yield;
      if (!pbLmCanHit(target)) break;
      const last = blow === 1,
        hit =
          b.hit(user, target, move, {
            frac: 1,
            kb: last ? 4.5 : 1.5,
            kbAng: aim.facing,
            hitstop: last ? 14 : 9,
            shake: last ? 1 : 0.6,
            punch: 0.2,
            fx: 'spark',
            flinch: 0.3,
          }) || 0;
      dealt += hit;
      if (hit) {
        const at = pbLmBody(target);
        b.sfx('gmxb_steel_hit', 1, target.x, last ? 0.8 : 1);
        b.sfx('aa12pb_steel_clang', 0.8, target.x, last ? 0.85 : 1.05);
        b.flash([255, 245, 225], last ? 0.3 : 0.18, 5);
        pbLmSparks(b, at, PB_DIB_STOPS.spark, last ? 26 : 14);
        b.fx.add({
          x: at.x,
          y: at.y,
          life: 16,
          size: 6,
          size1: last ? 46 : 30,
          stops: PB_DIB_STOPS.whirl,
          shape: 'ring',
          width: 3,
          add: true,
          squash: 0.8,
        });
      }
      for (let i = 0; i < 9; i++) yield;
    }
    if (!dealt) b.miss(target, move);
    user.play('Idle', { loop: true });
    for (let i = 0; i < 10; i++) yield;
  } finally {
    vis.dead = true;
    user.melee = false;
  }
}
