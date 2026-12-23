// Engine patch 59-blastoise-moves: the blows Blastoise strikes with all its weight (what each shows: prelude.js). Each keeps its move's
// own rules: the reach, the damage, the recoil, the way back, and the clash of two who rush at each other (pbTfRush, patch 55).

/** It runs, low, the way it faces. */
const pbBlRuns = (user, i) => pbMtHold(user, 'SprayRun', Math.floor(i / 3) % 2);

/**
 * What it pushes before it as it rushes the way `way` points: a cone of water, or of air, round `at`, its point ahead.
 * @param {number} half  how wide it is each way at its widest
 * @param {{edge: number[], body: number[], alpha: number}} look  [r, g, b] each
 */
function pbBlDrawCone(ctx, at, way, half, { edge, body, alpha }, t) {
  const nose = half * 1.75, back = half * 1.9, sway = Math.sin(t * 0.8) * half * 0.05;
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.rotate(way);
  const shape = (scale) => {
    ctx.beginPath();
    ctx.moveTo(-back, -half * 0.95 * scale + sway);
    ctx.bezierCurveTo(-half * 0.3, -half * 1.15 * scale, nose * 0.55, -half * 0.75 * scale, nose * (0.7 + 0.3 * scale), 0);
    ctx.bezierCurveTo(nose * 0.55, half * 0.75 * scale, -half * 0.3, half * 1.15 * scale, -back, half * 0.95 * scale - sway);
  };
  const fades = (rgb, a) => {
    const along = ctx.createLinearGradient(-back, 0, nose, 0);
    along.addColorStop(0, pbLmRgba(rgb, 0));
    along.addColorStop(0.6, pbLmRgba(rgb, a * 0.6));
    along.addColorStop(1, pbLmRgba(rgb, a));
    return along;
  };
  shape(1);
  ctx.fillStyle = fades(body, 0.5 * alpha);
  ctx.fill();
  for (const [scale, width, a] of [[1, half * 0.13, 0.95], [0.72, half * 0.06, 0.7]]) {
    shape(scale);
    ctx.strokeStyle = fades(edge, a * alpha);
    ctx.lineWidth = width;
    ctx.stroke();
  }
  // streaks running back over it
  ctx.lineWidth = half * 0.06;
  ctx.strokeStyle = pbLmRgba(edge, 0.8 * alpha);
  for (let n = 0; n < 5; n++) {
    const off = (n / 2 - 1) * half * 0.8, x = nose * 0.6 - ((t * 5 + pbLmNoise(n * 7) * 60) % (nose * 0.6 + back)), wide = 1 - Math.max(0, x) / nose;
    ctx.beginPath();
    ctx.moveTo(x, off * wide);
    ctx.lineTo(x - half * 0.5, off * wide * 1.05);
    ctx.stroke();
  }
  ctx.restore();
}
const PB_BL_AIR = { edge: [255, 255, 255], body: [214, 232, 255], alpha: 1 };
const PB_BL_WAVE = { edge: [226, 248, 255], body: [62, 156, 240], alpha: 1 };

/** The jets of its cannons, turned back to thrust it the way `way` points, `size` (0..1) strong. */
function pbBlDrawThrust(ctx, user, fx, way, t, size) {
  const at = pbTfMiddle(user), k = user.scale, r = user.bodyH * 0.3;
  for (const side of [-1, 1]) {
    const from = { x: at.x - Math.cos(way) * r - Math.sin(way) * side * 4.5 * k, y: at.y - Math.sin(way) * r + Math.cos(way) * side * 4.5 * k };
    pbFxPieceAt(ctx, pbFxFrame(fx.jet.down, t + side * 2, 2), from, k * 0.75 * size, { angle: way + Math.PI / 2 - side * 0.12 });
  }
}

/* ------------------------------------------------------------------------------------------------------------ Skull Bash */

function* pbBlSkullBash(b, user, target, move, helpers) {
  const k = user.scale, { slam, dust } = helpers;
  yield* pbTfRush(b, user, target, move, helpers, {
    drawnWith: pbBlVisual,
    runs: true,
    sounds: ['m8_pump_burst', 'water_loop'],
    stagger: 22,
    gather: 46,
    stand: (i, { power, facing }) => {
      if (i === 0) b.sfx('skull_charge', 0.9, user.x);
      if (i === 6) b.sfx('withdraw', 0.6, user.x);
      // down on all fours, its head drawn in
      pbMtHold(user, 'SkullRam', i < 8 ? 0 : 1);
      const at = pbTfMiddle(user);
      pbLmInflow(b, { x: at.x - Math.cos(facing) * user.bodyH * 0.3, y: at.y - Math.sin(facing) * user.bodyH * 0.3 }, PB_BL_STOPS.water, { near: 14, far: 34 });
      if (i % 11 === 5) b.decals.crack(user.x, user.y + 2, 10, i);
      if (i % 8 === 4) dust(b, user.x, user.y, 3, 0.7);
      b.shakeAdd(0.012 * power);
    },
    rush: { speed: 7.2, ticks: 26, turn: 0.05, gap: 4 },
    fly: (i, { facing }) => {
      if (i === 0) {
        dust(b, user.x, user.y, 10, 1.6);
        b.punch(0.1);
      }
      pbMtHold(user, 'SkullRam', 2 + (Math.floor(i / 3) % 2));
      user.z = pbLmLerp(user.z, 7, 0.3);
      const at = pbTfMiddle(user);
      pbBlDrops(b, { x: at.x - Math.cos(facing) * 26 * k, y: at.y - Math.sin(facing) * 26 * k }, 3, { way: facing + Math.PI, speed: [1.5, 4], spread: 0.6 });
      b.wet(user.x - Math.cos(facing) * 18, user.y + 1, 6 * k);
    },
    behind: (ctx, t, fx, { power, facing, isFlying }) => {
      if (isFlying) pbBlDrawThrust(ctx, user, fx, facing, t, power);
      else if (power > 0.6) pbBlDrawThrust(ctx, user, fx, facing, t, (power - 0.6) * 0.8); // (they start to splutter)
    },
    over: (ctx, t, fx, { power, facing, isFlying }) => {
      if (isFlying) pbBlDrawCone(ctx, pbTfMiddle(user), facing, user.bodyH * 0.62, { ...PB_BL_AIR, alpha: 0.8 * power }, t);
    },
    blow: { kb: 6.5, hitstop: 12, shake: 1, punch: 0.2, fx: 'spark', launch: 3.2 },
    strike: ({ facing }) => {
      const at = pbLmBody(target);
      pbStrikeBurst(b, at.x, at.y, 26 * k, PB_STRIKE.steel);
      pbBlStrikes(b, target, 1);
      slam(b, target.x, target.y, 1.2, { ang: facing, sfx: false });
      b.sfx('skull_impact', 1, target.x);
    },
    leave: (i) => {
      user.z = Math.sin((Math.PI * i) / 12) * 8;
      pbMtHold(user, 'SkullRam', i < 6 ? 4 : 5);
    },
    after: () => {},
  });
}

/* ------------------------------------------------------------------------------------------------- Aqua Jet, Wave Crash */

/**
 * It rushes in a cloak of water.
 * @param {object} how  pbTfRush's gather, rush, blow, strike and after, and
 * @param {number} how.size  how large the cloak is
 */
function* pbBlCloaked(b, user, target, move, helpers, { size, ...how }) {
  const k = user.scale;
  yield* pbTfRush(b, user, target, move, helpers, {
    drawnWith: pbBlVisual,
    runs: true,
    sounds: ['rb9_water_whoomp', 'water_loop'],
    stand: (i, { power }) => {
      if (i === 0) b.sfx('water_charge', 0.7, user.x);
      pbMtHold(user, 'SkullRam', 0);
      pbLmInflow(b, pbTfMiddle(user), PB_BL_STOPS.water, { near: 16, far: 38 });
      if (i % 5 === 0) pbBlDrops(b, { x: user.x, y: user.y }, 3, { speed: [0.6, 1.6], rise: 1.6 });
      b.dimT = Math.max(b.dimT || 0, 0.15 * power);
    },
    fly: (i, { facing }) => {
      pbBlRuns(user, i);
      const at = pbTfMiddle(user);
      pbBlDrops(b, { x: at.x - Math.cos(facing) * 18 * k, y: at.y - Math.sin(facing) * 18 * k + 4 }, 3, { way: facing + Math.PI, speed: [0.8, 3], spread: 0.9, rise: 1.4 });
      b.wet(user.x, user.y + 1, 8 * k * size);
    },
    behind: (ctx, t, fx, { power, facing, isFlying }) => {
      const at = pbTfMiddle(user), half = user.bodyH * 0.62 * size;
      if (!isFlying) return pbWaterPool(ctx, user.x, user.y + 1, user.radius * 2.2 * power * size, 0.8 * power, PB_BL_WATER, t, 2);
      // its wake: the water runs together behind it, and splashes up on both sides
      const tail = { x: at.x - Math.cos(facing) * half * 4.6, y: at.y - Math.sin(facing) * half * 4.6 + user.bodyH * 0.2 };
      pbWaterStream(ctx, [tail, { x: (tail.x + at.x) / 2, y: (tail.y + at.y) / 2 + 2 * Math.sin(t * 0.5) }, at], (u) => half * (0.12 + 0.88 * u ** 0.8), PB_BL_WATER, 0.92 * power, t);
      pbFxPieceAt(ctx, pbFxFrame(fx.spray.water, t, 3), { x: at.x - Math.cos(facing) * half * 0.5, y: at.y - Math.sin(facing) * half * 0.5 + user.bodyH * 0.35 }, k * 0.8 * size, { ...pbFxToward(facing), alpha: power });
    },
    over: (ctx, t, fx, { power, facing, isFlying }) => {
      if (isFlying) pbBlDrawCone(ctx, pbTfMiddle(user), facing, user.bodyH * 0.66 * size, { ...PB_BL_WAVE, alpha: power }, t);
      else if (size > 1) pbFxPieceAt(ctx, pbFxFrame(fx.band.water, t, 2), pbTfMiddle(user), k * 0.66 * power, { flip: Math.cos(facing) < 0, alpha: power }); // (a great cloak winds itself round it first)
    },
    ...how,
  });
}

function* pbBlAquaJet(b, user, target, move, helpers) {
  const k = user.scale;
  yield* pbBlCloaked(b, user, target, move, helpers, {
    size: 0.9,
    gather: 9,
    stagger: 10,
    rush: { speed: 13, ticks: 22, turn: 0.2, gap: 2 },
    blow: { kb: 3.4, hitstop: 10, shake: 0.7, punch: 0.16, fx: 'water' },
    strike: () => {
      pbBlStrikes(b, target, 1.1);
      b.sfx('rb9_water_hit', 0.9, target.x, 1.1);
    },
    leave: (i) => {
      user.z = Math.sin((Math.PI * i) / 12) * 9 * k;
      pbMtHold(user, 'JetFlip', 1 + Math.min(4, Math.floor(i / 2.4)));
    },
    after: () => {},
  });
}

function* pbBlWaveCrash(b, user, target, move, helpers) {
  const k = user.scale, { slam } = helpers;
  yield* pbBlCloaked(b, user, target, move, helpers, {
    size: 1.25,
    gather: 28,
    stagger: 18,
    rush: { speed: 8, ticks: 26, turn: 0.12, gap: 2 },
    blow: { kb: 6.4, hitstop: 14, shake: 1.3, punch: 0.3, fx: 'water' },
    strike: ({ facing }) => {
      // the wave it was in goes on and breaks over the target
      pbBlStrikes(b, target, 1.7);
      pbBlGeyser(b, { x: target.x, y: target.y + 3 }, k * 0.75);
      slam(b, target.x, target.y, 1.3, { ang: facing, sfx: false });
      b.flash([220, 240, 255], 0.14, 4);
      b.sfx('rb9_water_crash', 1, target.x, 0.8);
      b.sfx('skull_impact', 0.7, target.x, 0.85);
    },
    leave: (i) => pbMtHold(user, 'BellyLeap', 2 + Math.min(3, Math.floor(i / 3))),
    after: (dealt) => pbTfRecoil(b, user, dealt),
  });
}

/* ------------------------------------------------------------------------------------------------------------- Flip Turn */

function* pbBlFlipTurn(b, user, target, move) {
  const k = user.scale, start = { x: user.x, y: user.y }, away = { way: Math.PI, far: 60 };
  yield* pbTfRush(b, user, target, move, {}, {
    drawnWith: pbBlVisual,
    runs: true,
    sounds: ['dash', 'water_loop'],
    away,
    gather: 16,
    stand: (i) => {
      if (i === 0) b.sfx('water_charge', 0.5, user.x, 1.2);
      pbMtHold(user, 'SkullRam', 0);
      pbLmInflow(b, { x: user.x, y: user.y - 4 }, PB_BL_STOPS.water, { near: 12, far: 28 });
    },
    rush: { speed: 8, ticks: 26, turn: 0.2, gap: 4 },
    fly: (i, { facing }) => {
      if (pbLmDistance(user, target) < user.radius + target.radius + 26) pbMtHold(user, 'JetFlip', 1);
      else pbBlRuns(user, i);
      pbBlDrops(b, { x: user.x - Math.cos(facing) * 12, y: user.y - 3 }, 2, { way: facing + Math.PI, speed: [0.8, 2.4], rise: 1.4 });
      b.wet(user.x, user.y + 1, 6 * k);
      // the way back: to where it came from, or to its trainer who calls it in
      const trainer = b.teamMode && b.teams?.[user.side]?.tr, home = trainer || start, far = pbLmDistance(user, home);
      Object.assign(away, { way: pbLmAngle(user, home) - facing, far: trainer ? Math.min(90, far * 0.6) : Math.max(60, far) });
    },
    behind: (ctx, t, fx, { power, facing, isFlying }) => {
      if (!isFlying) return;
      const at = { x: user.x - Math.cos(facing) * 10, y: user.y - 4 * k };
      if (user.melee) return pbFxPieceAt(ctx, pbFxFrame(fx.spray.water, t, 3), at, k * 0.7, { ...pbFxToward(facing), alpha: power });
      // off the target again, on the jets of its cannons
      pbBlDrawThrust(ctx, user, fx, facing + Math.PI, t, power * 1.1);
    },
    blow: { kb: 3.8, hitstop: 11, shake: 1, punch: 0.24, fx: 'water' },
    strike: ({ facing }) => {
      const at = pbLmBody(target);
      pbBlStrikes(b, target, 1.2);
      pbBlBurst(b, 'hit.kick', { x: at.x + Math.cos(facing) * 6, y: at.y }, { k: k * 0.7, ticks: 4, ...pbFxToward(facing) });
      b.sfx('m8b_flip_hit', 0.9, target.x, 0.8);
      b.sfx('m8b_flip_spring', 0.8, user.x);
    },
    leave: (i) => {
      user.z = Math.sin((Math.PI * (i + 1)) / 13) * 20 * k;
      pbMtHold(user, 'JetFlip', 2 + Math.min(3, Math.floor(i / 3)));
    },
    after: () => {},
  });
}

/* ------------------------------------------------------------------------------------------------------------- Aqua Tail */

function* pbBlAquaTail(b, user, target, move, helpers) {
  const k = user.scale;
  let swing = -1; // the ticks since it began to whirl round
  yield* pbTfRush(b, user, target, move, helpers, {
    drawnWith: pbBlVisual,
    runs: true,
    sounds: ['dash', 'water_loop'],
    gather: 20,
    stand: (i, { power }) => {
      if (i === 0) b.sfx('water_charge', 0.7, user.x);
      pbMtHold(user, 'BackSweep', 0);
      pbLmInflow(b, pbTfMiddle(user), PB_BL_STOPS.water, { near: 14, far: 32 });
      b.dimT = Math.max(b.dimT || 0, 0.12 * power);
    },
    rush: { speed: 6, ticks: 30, turn: 0.2, gap: 2 },
    fly: (i) => {
      if (swing < 0 && pbLmDistance(user, target) < user.radius + target.radius + 40) {
        swing = 0;
        b.sfx('wing_flap', 0.8, user.x, 0.7);
      }
      if (swing < 0) pbBlRuns(user, i);
      else pbMtHold(user, 'BackSweep', Math.min(2, Math.floor(swing++ / 2)));
      b.wet(user.x, user.y + 1, 5 * k);
    },
    behind: (ctx, t, fx, { power, isFlying }) => {
      if (!isFlying) pbWaterPool(ctx, user.x, user.y + 1, user.radius * 2 * power, 0.7 * power, PB_BL_WATER, t, 5);
    },
    over: (ctx, t, fx, { power, facing, isFlying }) => {
      // the water it gathered winds round it with its tail
      const at = pbTfMiddle(user);
      if (isFlying && swing >= 0) pbFxPieceAt(ctx, pbFxFrame(fx.band.water, t, 2), at, k * 0.68, { flip: Math.cos(facing) < 0, alpha: power });
      else if (!isFlying) for (const u of [0, 0.5]) pbWaterRing(ctx, at.x, at.y + user.bodyH * 0.25, Math.PI / 2, user.bodyH * (0.5 + 0.35 * ((t / 20 + u) % 1)), power * (1 - ((t / 20 + u) % 1)), t, u * 9);
    },
    blow: { kb: 6.5, hitstop: 12, shake: 0.8, punch: 0.18, launch: 2, fx: 'water' },
    strike: () => {
      pbBlStrikes(b, target, 1.4);
      b.sfx('dbmc_water_slam', 0.8, target.x);
      b.sfx('hit_heavy', 0.6, target.x, 0.9);
    },
    leave: (i) => pbMtHold(user, 'BackSweep', 3 + Math.min(2, Math.floor(i / 4))),
    after: () => {},
  });
}
