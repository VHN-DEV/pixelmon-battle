// Engine patch 66-gengar-moves: the moves Gengar comes out of the shadows with (what each shows: prelude.js). Each keeps its move's own
// rules: the reach, the damage, what it does to the target, and the clash of two who rush at each other.

/* ---------------------------------------------------------------------------------------------------------- Shadow Punch */

/** Where a hole stands round the target, `turn` off the side Gengar strikes from: as far off as the fist reaches. */
function pbGgHoleAt(target, facing, turn, k) {
  const { x, y } = pbLmBody(target), a = facing + Math.PI + turn, far = target.radius * 0.7 + 30 * k;
  return { x: x + Math.cos(a) * far, y: y + Math.sin(a) * far * 0.75, way: Math.atan2(-Math.sin(a) * 0.75, -Math.cos(a)) };
}

function* pbGgShadowPunch(b, user, target, move, { glow }) {
  const k = pbGgSize(user), GATHER = 18, OPENS = 8, REST = 11, LASTS = 14, size = Math.min(2.2, Math.max(0.85, target.bodyH / 60)) * k;
  let facing = pbLmAngle(user, target), dealt = 0;
  /** Its own hole, that its fist goes into, and those round the target: how far open each is, and since when the fist is out of it. */
  const own = { open: 0 }, holes = [0.95, -0.95, 0.1].map((turn, n) => ({ turn, open: 0, since: null, frac: [0.3, 0.3, 0.4][n], isLast: n === 2, at: null }));
  const drawHole = (ctx, t, fx, at, open, s) => open > 0.02 && pbFxPieceAt(ctx, pbFxFrame(fx.portal.open.slice(0, 4), t, 4), at, s * open, { ...pbFxToward(at.way) });
  const ahead = () => {
    const { x, y } = pbTfMiddle(user), far = user.radius + 16 * k;
    return { x: x + Math.cos(facing) * far, y: y + Math.sin(facing) * far * 0.75, way: facing };
  };
  const visual = pbGgVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, fx) => {
      if (!user.hidden && own.open > 0.02) {
        const at = ahead();
        glow(ctx, at.x, at.y, 30 * k * own.open, [132, 60, 240], 0.55);
        drawHole(ctx, t, fx, at, own.open, k);
      }
      for (const { at, open, since } of holes) {
        if (!at || open <= 0.02) continue;
        glow(ctx, at.x, at.y, 34 * size * open, [132, 60, 240], 0.5);
        const out = since === null ? null : (b.tick - since) / LASTS;
        if (out !== null && out < 1) pbFxPieceAt(ctx, fx.punch.out[out < 0.45 ? 0 : out < 0.65 ? 1 : out < 0.85 ? 2 : 3], at, size, { ...pbFxToward(at.way) });
        else drawHole(ctx, t, fx, at, open, size);
      }
    },
  });
  try {
    // A hole opens before it, its fist drawn back, wrapped in shadow...
    b.sfx('ghost', 0.6, user.x, 0.8);
    b.sfx('whirl', 0.4, user.x, 0.6);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.25);
      pbGgPlay(user, 'FistForth', i, 0, 3, 5);
      own.open = pbLmChargeGrowth(i, GATHER);
      pbLmInflow(b, user.pt('rh'), PB_GG_STOPS.shadow, { near: 10, far: 24 });
      pbGgNight(b, 0.25 * own.open);
      yield;
    }
    // ... and in it goes, again and again, and out of the holes that open round the target.
    b.threat(user, target, 'proj');
    for (let i = 0; i < holes.length * REST + OPENS + LASTS; i++) {
      holes.forEach((hole, n) => {
        const t = i - n * REST;
        if (t < 0 || !pbLmCanHit(target)) return (hole.open = Math.max(0, hole.open - 0.15));
        if (t === 0) b.sfx('ghost', 0.5, target.x, 1 + n * 0.15);
        if (t <= OPENS) Object.assign(hole, { at: pbGgHoleAt(target, facing, hole.turn, size), open: Math.min(1, t / OPENS) });
        if (t === OPENS) {
          hole.since = b.tick;
          b.sfx('whirl', 0.7, target.x, 1.2);
        }
        if (t === OPENS + 3) {
          const at = pbLmBody(target), blow = b.hit(user, target, move, { frac: hole.frac, kb: hole.isLast ? 2.6 : 0.8, kbAng: hole.at.way, hitstop: hole.isLast ? 10 : 5, shake: hole.isLast ? 0.7 : 0.35, punch: hole.isLast ? 0.15 : 0.05, fx: 'ghost', sureHit: true, burst: false, impact: true }) || 0;
          dealt += blow;
          if (blow) {
            pbStrikeBurst(b, at.x, at.y, Math.max(22, target.bodyH * 0.6), PB_GG_CUT);
            pbLmSparks(b, at, PB_GG_STOPS.shadow, hole.isLast ? 14 : 8);
            b.sfx('hit_heavy', 0.6, target.x, 0.8);
          }
        }
        if (t > OPENS + LASTS) hole.open = Math.max(0, hole.open - 0.2);
      });
      const beat = i % REST;
      pbMtHold(user, 'FistForth', i >= holes.length * REST ? Math.min(7, 5 + Math.floor((i - holes.length * REST) / 5)) : beat < 6 ? 4 : beat < 9 ? 3 : 2);
      if (i >= holes.length * REST) own.open = Math.max(0, own.open - 0.12);
      pbGgNight(b, 0.2);
      yield;
    }
    if (!dealt) b.miss(target, move);
    pbTfRest(user);
    for (let i = 0; i < 6; i++) yield;
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/** Up close, about level with the target, it stands before it: drawn over it, not hidden behind a giant. */
function pbGgBefore(user, target) {
  if (Math.abs(user.y - target.y) < 6) user.y = target.y + 2;
}

/* ----------------------------------------------------------------------------------------------------------- Shadow Claw */

/** Three claws' marks torn over `at`, `size` large, by something that comes from above (`rises`: from below) as it strikes the way `way` points. */
function pbGgRakes(b, at, way, size, rises = false) {
  const LIFE = 16, isLeft = Math.cos(way) < 0, turn = isLeft !== rises ? -1 : 1;
  pbGgVisual(b, {
    layer: 'top',
    owner: 'arena',
    life: LIFE,
    draw: (ctx, t, age) => {
      const u = Math.min(1, (age + 1) / 4), lead = (rises ? 1 : -1) * (1.9 - 2.7 * u), worn = Math.max(0, (age - 5) / (LIFE - 5));
      for (const n of [-1, 0, 1]) pbDrawBlade(ctx, at.x - (isLeft ? -1 : 1) * size * (0.45 - n * 0.24), at.y + n * size * 0.05, { radius: size * (1 - Math.abs(n) * 0.14), lead: isLeft ? Math.PI - lead : lead, sweep: turn * 2.3 * u, thick: size * 0.15, worn }, PB_GG_CUT);
    },
  });
}

function* pbGgShadowClaw(b, user, target, move, { clash, glow }) {
  const GATHER = 22, k = pbGgSize(user), aim = { facing: pbLmAngle(user, target) }, light = { power: 0 };
  const BLOWS = [
    { pose: 'ClawRake', frames: [3, 4, 5], hit: { frac: 0.45, kb: 0.8, hitstop: 7, shake: 0.5, punch: 0.1 } },
    { pose: 'ClawCleave', frames: [3, 4, 5], hit: { frac: 0.55, kb: 4.6, hitstop: 14, shake: 0.9, punch: 0.22 } },
  ];
  const visual = pbGgVisual(b, {
    layer: 'top',
    draw: (ctx, t) => {
      if (light.power <= 0.02 || user.hidden) return;
      const claw = user.pt('rh');
      glow(ctx, claw.x, claw.y, 24 * k * light.power, [140, 70, 250], 0.6 * light.power);
      if (light.power > 0.9) pbDrawGlint(ctx, claw.x, claw.y, (8 + 3 * Math.sin(t * 0.8)) * k, PB_GG_CUT);
    },
  });
  let dealt = 0;
  try {
    // Shadow gathers round its claws...
    b.sfx('ghost', 0.6, user.x, 0.7);
    for (let i = 0; i < GATHER; i++) {
      aim.facing = pbLmTurnTo(user, target, aim.facing, 0.3);
      pbMtHold(user, 'ClawCleave', i < 4 ? 0 : 1 + (Math.floor(i / 5) % 2));
      light.power = pbLmChargeGrowth(i, GATHER);
      pbLmInflow(b, user.pt('rh'), PB_GG_STOPS.shadow, { near: 10, far: 26 });
      pbGgNight(b, 0.25 * light.power);
      yield;
    }
    // ... it glides in, shadow streaming off it...
    if (!pbLmCanHit(target)) return;
    b.threat(user, target, 'dash');
    b.sfx('dash', 0.8, user.x, 0.7);
    user.melee = true;
    const hasReached = yield* pbLmChargeAt(b, user, target, aim, {
      speed: 7,
      ticks: 22,
      gap: 2,
      onStep: (i) => {
        pbGgPlay(user, 'ShadeGlide', i, 0, 11, 1, true);
        if (i % 2 === 0) user.afterimage([90, 40, 180], 9, { tintA: 0.85, alpha0: 0.45 });
      },
    });
    if (hasReached && target.melee && target.action) return clash(b, user, target);
    if (hasReached) pbGgBefore(user, target);
    // ... and tears at the target, up and down.
    if (hasReached)
      for (const [n, { pose, frames, hit }] of BLOWS.entries()) {
        if (!pbLmCanHit(target)) break;
        aim.facing = pbLmTurnTo(user, target, aim.facing, 1);
        for (let i = 0; i < (n ? 6 : 3); i++) {
          pbMtHold(user, pose, i < 3 && n ? 1 : frames[0]);
          yield;
        }
        b.sfx('vr44b_swish', 0.8, user.x, n ? 0.8 : 1);
        pbMtHold(user, pose, frames[1]);
        const at = pbLmBody(target), blow = pbLmDistance(user, target) < user.radius + target.radius + 22 ? b.hit(user, target, move, { ...hit, kbAng: aim.facing, fx: 'ghost', burst: false, impact: true, highCrit: true }) || 0 : 0;
        dealt += blow;
        pbGgRakes(b, at, aim.facing, Math.max(26 * user.scale, target.bodyH * 0.8), n === 0);
        if (blow) {
          pbLmSparks(b, at, PB_GG_STOPS.shadow, n ? 14 : 8, [1.6, 4.6]);
          b.sfx(n ? 'vr44b_claw_big' : 'vr44b_claw_hit', 1, target.x, 0.85);
          if (n) {
            pbStrikeBurst(b, at.x, at.y, Math.max(26, target.bodyH * 0.9), PB_GG_CUT);
            b.flash([120, 70, 200], 0.14, 4);
          }
        }
        for (let i = 0; i < 6; i++) {
          if (i === 3) pbMtHold(user, pose, frames[2]);
          yield;
        }
      }
    if (!dealt) b.miss(target, move);
    user.melee = false;
    for (let i = 0; i < 16; i++) {
      pbGgPlay(user, 'ClawCleave', i, 5, 8, 4);
      light.power = Math.max(0, 1 - i / 8);
      if (i < 8) pbLmStep(b, user, aim.facing + Math.PI, 1.4);
      yield;
    }
    pbTfRest(user);
  } finally {
    visual.dead = true;
    Object.assign(user, { melee: false, freezeFrame: null });
  }
}

/* -------------------------------------------------------------------------------------- slipping along as a shadow: Lick, Phantom Force */

/**
 * It sinks into its shadow, which slips over the ground to `near` from the target, at most `most` ticks long; it is under the ground then
 * (the caller has it come out again).
 * @param {{x: number, y: number, r: number}} pool  the shadow, which the caller draws
 */
function* pbGgSlipsAway(b, user, target, pool, { sinks, wide, speed, near, most, onStep }) {
  for (let i = 0; i < sinks; i++) {
    const u = (i + 1) / sinks;
    pbGgPlay(user, 'Submerge', i, 0, 4, sinks / 5);
    Object.assign(pool, { x: user.x, y: user.y, r: wide * pbLmChargeGrowth(i, sinks) });
    if (u > 0.55) Object.assign(user, { alpha: (1 - u) / 0.45, sink: user.bodyH * 0.6 * ((u - 0.55) / 0.45) });
    pbGgWisps(b, user.x, user.y, pool.r * 0.8, 1);
    yield;
  }
  Object.assign(user, { underground: true, ghost: true, alpha: 0, sink: 0, undergroundMissShown: 0 });
  for (let i = 0; i < most && pbLmDistance(user, target) > near; i++) {
    const way = pbLmAngle(user, target);
    user.face(way);
    pbLmStep(b, user, way, Math.min(speed, pbLmDistance(user, target)));
    Object.assign(pool, { x: user.x, y: user.y });
    onStep?.(i);
    if (i % 2 === 0) pbGgWisps(b, user.x, user.y, pool.r * 0.7, 1);
    yield;
  }
}

function* pbGgLick(b, user, target, move, { clash, glow }) {
  const k = pbGgSize(user), pool = { x: user.x, y: user.y, r: 0, eyes: 0 }, near = user.radius + target.radius + 8 * k;
  const visual = pbGgVisual(b, {
    layer: 'ground',
    owner: 'arena',
    draw: (ctx, t) => {
      pbGgDrawPool(ctx, pool.x, pool.y, pool.r, t, glow);
      // its eyes look up out of the shadow
      if (pool.eyes) for (const side of [-1, 1]) glow(ctx, pool.x + side * 5 * k, pool.y - k, 5 * k, [255, 60, 70], 0.95);
    },
  });
  /** A lap of its tongue: the target squirms, wet through. */
  const laps = (frac, how) => {
    if (!pbLmCanHit(target) || pbLmDistance(user, target) > user.radius + target.radius + 30 * k) return 0;
    const at = pbLmBody(target), rng = b.vrng;
    b.sfx('splash', 0.6, target.x, 1.7 + rng.range(0, 0.3));
    Object.assign(target, { sx: 0.82, sy: 1.18 });
    for (let n = 0; n < 8; n++) b.fx.add({ x: at.x, y: at.y, z: 4, vx: rng.range(-1.8, 1.8), vy: rng.range(-1, 1), vz: rng.range(1, 2.6), grav: 0.18, life: rng.int(18, 32), size: rng.range(1.2, 2.4), stops: PB_GG_STOPS.drops, shape: 'px', add: false });
    return b.hit(user, target, move, { frac, kb: 0.1, kbAng: user.ang, hitstop: 3, shake: 0.2, burst: false, ...how }) || 0;
  };
  let dealt = 0;
  try {
    // It sinks into its shadow, and that slips over the ground to the target...
    b.sfx('ghost', 0.8, user.x, 1.1);
    b.threat(user, target, 'dash');
    yield* pbGgSlipsAway(b, user, target, pool, { sinks: 16, wide: 17 * k, speed: 5.2, near, most: 60, onStep: () => (pool.eyes = 1) });
    // ... it comes up out of it, grinning, before the target's nose...
    pool.eyes = 0;
    pbGgBefore(user, target);
    Object.assign(user, { underground: false, melee: true });
    user.face(pbLmAngle(user, target));
    b.sfx('ghost', 0.6, user.x, 1.6);
    for (let i = 0; i < 10; i++) {
      pbGgPlay(user, 'Submerge', i, 6, 7, 5);
      Object.assign(user, { alpha: (i + 1) / 10, sink: user.bodyH * 0.6 * (1 - (i + 1) / 10) });
      pool.r *= 0.9;
      yield;
    }
    Object.assign(user, { alpha: 1, sink: 0 });
    if (target.melee && target.action && pbLmDistance(user, target) < near + 12) return clash(b, user, target);
    // ... and licks it all over, and then once more, from its feet up.
    for (let i = 0; i < 39; i++) {
      pbGgPlay(user, 'LickFlurry', i, 0, 12, 3);
      if (i % 6 === 3 && i >= 9 && i < 33) dealt += laps(0.13);
      pool.r *= 0.85;
      yield;
    }
    for (let i = 0; i < 30; i++) {
      pbGgPlay(user, 'LickArc', i, 1, 8, 4);
      if (i === 12) {
        dealt += laps(0.48, { kb: 1.8, hitstop: 6, shake: 0.45, punch: 0.1, launch: 2, status: { s: 'par', p: 0.3 } });
        b.sfx('ghost', 0.5, target.x, 1.8);
      }
      yield;
    }
    if (!dealt) b.miss(target, move);
    user.melee = false;
    pbTfRest(user);
    for (let i = 0; i < 6; i++) yield;
  } finally {
    visual.dead = true;
    Object.assign(user, { underground: false, ghost: false, melee: false, alpha: 1, sink: 0, freezeFrame: null });
  }
}

function* pbGgPhantomForce(b, user, target, move, { glow, slam }) {
  const k = pbGgSize(user), pool = { x: user.x, y: user.y, r: 0 }, SPREADS = 14, RISES = 20, WIDE = Math.min(46, Math.max(24 * k, target.radius * 1.3 + 8));
  const visual = pbGgVisual(b, { layer: 'ground', owner: 'arena', draw: (ctx, t) => pbGgDrawPool(ctx, pool.x, pool.y, pool.r, t, glow) });
  const night = () => pbGgNight(b, 0.45);
  try {
    // It sinks into a pool of shadow, which slips under the target...
    b.sfx('ghost', 0.8, user.x, 0.6);
    b.sfx('psy_loop', 0.4, user.x, 0.5);
    b.threat(user, target, 'dash');
    yield* pbGgSlipsAway(b, user, target, pool, { sinks: 26, wide: 24 * k, speed: 4.6, near: 5, most: 74, onStep: night });
    // ... and spreads there, stirring,
    const at = { x: target.x, y: target.y + Math.min(20, target.radius * 0.3) }, from = pool.r; // (before a giant, not behind it)
    Object.assign(user, at);
    Object.assign(pool, at);
    b.sfx('whirl', 0.6, at.x, 0.5);
    for (let i = 0; i < SPREADS; i++) {
      pool.r = pbLmLerp(from, WIDE, (i + 1) / SPREADS);
      pbGgWisps(b, pool.x, pool.y, pool.r * 0.8, 3);
      b.shakeAdd(0.05);
      night();
      yield;
    }
    // it drills up out of it,
    const isThere = pbLmCanHit(target) && pbLmDistance(user, target) < target.radius + 24, way = pbLmAngle(user, target);
    Object.assign(user, { underground: false, alpha: 1, scripted: true });
    b.sfx('dash', 0.9, at.x, 0.7);
    b.sfx('ghost', 1, at.x, 0.8);
    if (isThere) b.hit(user, target, move, { frac: 0.4, kb: 0, kbAng: way, hitstop: 6, shake: 0.5, fx: 'ghost', launch: 4.5, burst: false, impact: true });
    else b.miss(target, move);
    for (let i = 0; i < 12; i++) {
      pbGgPlay(user, 'DrillUp', i, 0, 3, 2, true);
      user.z = pbLmEaseOut((i + 1) / 12) * Math.max(24, target.bodyH * 0.55);
      if (i % 2 === 0) user.afterimage([120, 60, 220], 9, { tintA: 0.85, alpha0: 0.45 });
      pbGgWisps(b, pool.x, pool.y, pool.r * 0.6, 2);
      night();
      yield;
    }
    // and its shadow bursts out of it.
    const top = user.z, middle = pbTfMiddle(user);
    b.sfx('explosion', 0.5, user.x, 1.3);
    b.sfx('ghost', 1, user.x, 0.5);
    b.flash([120, 50, 200], 0.24, 6);
    pbGgShadowBurst(b, middle, pbGgSize(user) * Math.min(2, Math.max(1.15, target.bodyH / 40)), 26);
    pbGgBurst(b, 'petals.burst', { x: pool.x, y: pool.y + 4 }, { k: Math.min(1.8 * user.scale, WIDE / 30), ticks: 5 });
    if (isThere && pbLmCanHit(target)) b.hit(user, target, move, { frac: 0.6, kb: 4.5, kbAng: way, hitstop: 14, shake: 1, punch: 0.24, fx: 'ghost', launch: 2, burst: false, impact: true });
    for (let i = 0; i < RISES; i++) {
      pbGgPlay(user, 'CurlBurst', i, 2, 4, 5);
      user.z = i < 8 ? top : top * (1 - ((i - 7) / (RISES - 8)) ** 2);
      pool.r = Math.max(0, pool.r - WIDE / RISES);
      yield;
    }
    Object.assign(user, { z: 0, scripted: false, ghost: false });
    slam(b, user.x, user.y, 0.5, { sfx: false });
    for (let i = 0; i < 12; i++) {
      pbMtHold(user, 'CurlBurst', 5);
      yield;
    }
    pbTfRest(user);
  } finally {
    visual.dead = true;
    Object.assign(user, { underground: false, ghost: false, scripted: false, alpha: 1, sink: 0, freezeFrame: null });
  }
}

/* ---------------------------------------------------------------------------------------------------------- Sucker Punch */

/** The engine's own playing (it fails unless the target is about to strike): only how it is gone and there again is the sheet's. */
function* pbGgSuckerPunch(b, user, target, move, { plain }) {
  if (!user.sp?.anims?.PopOut) return yield* plain();
  const GONE = 7, ring = () => pbGgBurst(b, 'vanish.ring', pbLmBody(user), { k: pbGgSize(user) * 1.3, ticks: 4, grow: 0.5 });
  yield* pbTfActed(user, plain, ({ i, plays, since }) => {
    if (!plays) {
      // (before the engine has it strike: it crouches, shrinks where the engine fades it, and pops out)
      user.alpha = i < GONE ? 1 : user.alpha;
      if (i < GONE) pbGgPlay(user, 'Shrinking', i, 0, 4, 1.5);
      else pbMtHold(user, 'PopOut', 0);
      if (i === GONE - 1) ring();
    } else if (plays === 1) {
      if (!since) ring();
      pbGgPlay(user, 'PopOut', since, 2, 6, 4);
    } else if (plays === 2) pbGgPlay(user, 'Vault', since, 6, 9, 3);
    else pbGgPlay(user, 'Cackle', since, 0, 3, 5, true);
  }, true);
} // prettier-ignore
pbGgSuckerPunch.pbOwnSize = false;
