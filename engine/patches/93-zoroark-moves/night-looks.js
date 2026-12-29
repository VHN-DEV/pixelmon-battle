// Engine patch 93-zoroark-moves: Zoroark's claws and its night (what each shows: prelude.js). Each keeps its move's own rules: the reach,
// the shares of the damage, how often it is a critical hit, and the clash of two who rush at each other.

/* ----------------------------------------------------------------------------------------------------------- Night Slash */

/** The `n`-th of its cuts through the target, the way `way` points: red light that fades. */
function pbZrCut(b, user, target, way, n) {
  const at = pbLmBody(target), k = pbZrCovers(user, target, 42);
  if (!PB_ZR_FX.ready) return;
  pbFxBurst(b, [PB_ZR_FX.claw.night[n]], at, { k, ticks: 11, flip: Math.cos(way) < 0, grow: 0.2 });
  pbLmSparks(b, at, PB_ZR_STOPS.claws, 10, [1.6, 4.4]);
  b.sfx('vr44b_swish', 0.8, target.x, 1.1 - 0.2 * n);
}

function* pbZrNightSlash(b, user, target, move, helpers) {
  const k = user.scale, PASSES = 6;
  const cut = { fx: 'dark', burst: false, impact: true, highCrit: true };
  yield* pbMtCloseIn(b, user, target, move, helpers, {
    gather: 16,
    // it crouches, its claws beginning to glow
    stand: (i) => {
      if (i === 0) b.sfx('ghost', 0.5, user.x, 1.6);
      if (i === 13) b.sfx('claw', 0.5, user.x, 1.3);
      if (i < 13) pbZrHold(user, 'NightCall', Math.min(2, Math.floor(i / 5)));
      else pbZrHold(user, 'LungeRake', 3);
      pbLmInflow(b, user.pt('rh'), PB_ZR_STOPS.claws, { near: 8, far: 22 });
      pbGgNight(b, 0.02 * i);
    },
    rush: (i) => {
      pbZrBlurs(user, user.ang, i);
      pbGgNight(b, 0.3);
    },
    trail: [226, 18, 40],
    draw: (ctx, t, fx, { power }) => {
      const hand = user.pt('rh');
      helpers.glow(ctx, hand.x, hand.y, 17 * k * power, [255, 60, 70], 0.75);
      pbDrawGlint(ctx, hand.x, hand.y, (5 + 2 * Math.sin(t * 0.8)) * k * power, PB_ZR_GLINT);
    },
    *strike(land, { facing }) {
      // through the target and past it...
      let dealt = land({ ...cut, frac: 0.5, kb: 0.2, hitstop: 5, shake: 0.4, punch: 0.08 });
      if (dealt) pbZrCut(b, user, target, facing, 0);
      const far = (dealt ? pbLmDistance(user, target) : 0) + user.radius + target.radius + 8;
      user.ghost = true;
      for (let i = 0; i < PASSES; i++) {
        pbLmStep(b, user, facing, far / PASSES);
        pbZrBlurs(user, facing, i);
        if (i % 2 === 0) user.afterimage([226, 18, 40], 9);
        yield;
      }
      user.ghost = false;
      user.tilt = 0;
      // ... round on its heel, and back at it: the two cuts light up across each other
      for (let i = 0; i < 12; i++) {
        if (pbLmCanHit(target)) user.face(pbLmAngle(user, target));
        if (i < 5) pbZrHold(user, 'LungeRake', 3);
        else pbZrHold(user, 'LeapSlash', i < 7 ? 1 : i < 9 ? 2 : 3);
        if (i === 7 && dealt) {
          const back = land({ ...cut, frac: 0.5, kb: 2.8, kbAng: user.ang, hitstop: 10, shake: 0.7, punch: 0.14 });
          if (back) {
            pbZrCut(b, user, target, user.ang, 1);
            pbZrBurst(b, 'cross.mark', pbLmBody(target), { k: pbZrCovers(user, target, 72, 2.4), ticks: 16, grow: 0.25 });
            b.decals.claw(target.x, target.y + 2, user.ang + Math.PI / 2, 14);
            b.flash([255, 60, 80], 0.14, 4);
            b.sfx('slash', 1, target.x, 0.75);
          }
        }
        pbGgNight(b, 0.3 * (1 - i / 12));
        yield;
      }
      pbZrHold(user, 'LeapSlash', 4);
    },
  });
}
/** The glint on its claws. */
const PB_ZR_GLINT = pbStrikeStyles([130, 0, 12], [226, 18, 40], [255, 130, 140], [255, 214, 214], [255, 250, 250]);

/* ----------------------------------------------------------------------------------------------------------- Shadow Claw */

function* pbZrShadowClaw(b, user, target, move, helpers) {
  const k = user.scale, RAKES = [['LowRake', 0.5], ['RiseRake', 0.5]]; // prettier-ignore
  let dealt = 0;
  yield* pbMtCloseIn(b, user, target, move, helpers, {
    gather: 18,
    stand: (i) => {
      if (i === 0) b.sfx('ghost', 0.7, user.x, 0.8);
      pbZrHold(user, 'RiseRake', 0);
      pbLmInflow(b, user.pt('rh'), PB_ZR_STOPS.dark, { near: 9, far: 24 });
      pbGgNight(b, 0.02 * i);
    },
    rush: (i) => {
      pbZrHold(user, 'SwiftRun', Math.floor(i / 2) % 9);
      pbGgWisps(b, user.x, user.y, 8 * k, 1);
    },
    trail: [140, 80, 240],
    draw: (ctx, t, fx, { power }) => {
      const hand = user.pt('rh');
      helpers.glow(ctx, hand.x, hand.y, 20 * k * power, [140, 70, 250], 0.7);
      pbDrawGlint(ctx, hand.x, hand.y, (7 + 3 * Math.sin(t * 0.8)) * k * power, PB_GG_CUT);
    },
    *strike(land, { facing }) {
      for (const [n, [pose, frac]] of RAKES.entries()) {
        for (let i = 0; i < 13; i++) {
          pbZrHold(user, pose, i < 4 ? 0 : i < 8 ? 1 : i < 11 ? 2 : 3);
          if (i === 4) {
            b.sfx('vr44b_swish', 0.8, user.x, 1 - n * 0.2);
            const got = land({ frac, kb: n ? 4.2 : 0.4, hitstop: n ? 13 : 6, shake: 0.4 + n * 0.5, punch: 0.1 + n * 0.12, fx: 'ghost', burst: false, impact: true, highCrit: true });
            if (got) {
              const at = pbLmBody(target);
              pbGgRakes(b, at, facing, Math.max(26 * k, target.bodyH * 0.8), n > 0);
              if (PB_ZR_FX.ready) pbFxBurst(b, [n ? PB_ZR_FX.claw.rise[0] : PB_ZR_FX.claw.low[0]], at, { k: pbZrCovers(user, target, n ? 42 : 26), ticks: 9, flip: Math.cos(facing) < 0, grow: 0.3 });
              pbLmSparks(b, at, PB_ZR_STOPS.dark, 9 + 5 * n, [1.6, 4.4]);
              b.sfx(n ? 'vr44b_claw_big' : 'vr44b_claw_hit', 1, target.x, 0.85);
              dealt += got;
            } else if (n && dealt) return;
          }
          yield;
        }
      }
    },
  });
}

/* ------------------------------------------------------------------------------------------------------------ Dark Pulse */

/** Shards of dark flying off `at` on all sides. */
function pbZrShards(b, at, k) {
  const LIFE = 20, turn = b.vrng.range(0, 1);
  pbZrVisual(b, {
    layer: 'top',
    owner: 'arena',
    life: LIFE,
    draw: (ctx, t, age, { pulse: { shard } }) => {
      for (let n = 0; n < 8; n++) {
        const a = turn + (n / 8) * Math.PI * 2, far = (10 + 34 * pbLmEaseOut(age / LIFE)) * k;
        pbFxPieceAt(ctx, shard[n % shard.length], { x: at.x + Math.cos(a) * far, y: at.y + Math.sin(a) * far * 0.8 }, k, { angle: a + age * 0.1, alpha: 2 - (2 * age) / LIFE });
      }
    },
  });
}

/** The dark in a ring round `at`. */
function pbZrDrawDark(ctx, at, r) {
  const fill = ctx.createRadialGradient(at.x, at.y, 0, at.x, at.y, r);
  for (const [stop, colour] of [[0, '20,2,40,0.75'], [0.7, '48,8,96,0.6'], [1, '80,20,140,0']]) fill.addColorStop(stop, `rgba(${colour})`); // prettier-ignore
  ctx.save();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(at.x, at.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// (The engine sends five rings out all round, of which the last ones die down before they are far: it strikes 5 times from close by, 3 from
// far off. These fly at the target, four, whatever its distance.)
function* pbZrDarkPulse(b, user, target, move, { glow }) {
  const k = pbZrSize(user), GATHER = 26, COUNT = 4, GAP = 11, SPEED = 5.4, RADIUS = 22 * k, FAR = move.range[1] + 60;
  const rings = [], charge = { power: 0 }, height = user.z;
  /** A ring opens as it flies off. */
  const opened = (gone) => Math.min(1, 0.4 + gone / 70);
  let facing = pbLmAngle(user, target), dealt = 0;
  const visual = pbZrVisual(b, {
    layer: 'top',
    owner: 'arena',
    draw: (ctx, t, age, { pulse: { ring } }) => {
      if (charge.power > 0.02 && !user.hidden) {
        const { x, y } = pbTfMiddle(user);
        glow(ctx, x, y, 44 * k * charge.power, [150, 40, 226], 0.65);
      }
      for (const { at, gone, isFlying } of rings) {
        if (!isFlying) continue;
        const size = k * opened(gone);
        glow(ctx, at.x, at.y, 34 * size, [150, 40, 226], 0.55);
        pbZrDrawDark(ctx, at, 26 * size);
        pbFxPieceAt(ctx, ring[gone < 12 ? 0 : 1 + (Math.floor(t / 4) % 2)], at, size);
      }
    },
  });
  /** A tick of the rings in the air. */
  const fly = () => {
    const to = pbLmBody(target), isThere = pbLmCanHit(target);
    for (const ring of rings) {
      if (!ring.isFlying) continue;
      const { at } = ring;
      if (isThere) ring.way += pbLmWrap(pbLmAngle(at, to) - ring.way) * 0.08;
      at.x += Math.cos(ring.way) * SPEED;
      at.y += Math.sin(ring.way) * SPEED;
      ring.gone += SPEED;
      pbLmInflow(b, at, PB_ZR_STOPS.dark, { near: 4, far: 18 * k, life: 12, size: [1.6, 3] });
      const hits = isThere && pbLmDistance(at, to) < target.radius + RADIUS * 0.6;
      if (!hits && ring.gone < FAR) continue;
      // (it breaks up)
      ring.isFlying = false;
      if (PB_ZR_FX.ready) pbFxBurst(b, PB_ZR_FX.pulse.ring.slice(3), { ...at }, { k: k * opened(ring.gone) * 1.15, ticks: 4, grow: 0.3 });
      if (!hits) continue;
      dealt += b.hit(user, target, move, { frac: 0.22, kb: 2, kbAng: ring.way, hitstop: 5, shake: 0.45, fx: 'ghost', stream: true, flinch: 0.04 }) || 0;
      pbLmSparks(b, to, PB_ZR_STOPS.dark, 8, [1.4, 3.6]);
    }
  };
  try {
    // It gathers the dark...
    b.sfx('ghost', 0.9, user.x, 0.5);
    b.sfx('psy_loop', 0.7, user.x, 0.5);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.2);
      pbZrHold(user, 'PulseLeap', i < 12 ? 0 : 1);
      charge.power = pbLmChargeGrowth(i, GATHER);
      pbLmInflow(b, pbTfMiddle(user), PB_ZR_STOPS.dark, { near: 18, far: 42 });
      pbGgNight(b, 0.45 * charge.power);
      yield;
    }
    // ... leaps, all its limbs spread, and lets it go, ring after ring.
    b.threat(user, target, 'proj', { ...pbTfMiddle(user), r: RADIUS });
    for (let i = 0; i < COUNT * GAP + FAR / SPEED; i++) {
      const isAloft = i < COUNT * GAP;
      if (isAloft) facing = pbLmTurnTo(user, target, facing, 0.1);
      pbZrHold(user, 'PulseLeap', isAloft ? 2 : 3);
      user.z = pbLmLerp(user.z, height + (isAloft ? 7 + 2 * Math.sin(i * 0.4) : 0), 0.25);
      if (isAloft && i % GAP === 0) {
        const at = { ...pbTfMiddle(user), r: RADIUS };
        rings.push({ at, way: pbLmAngle(at, pbLmBody(target)), gone: 0, isFlying: true });
        pbZrShards(b, pbTfMiddle(user), k);
        b.sfx('ghost', 0.6, user.x, 0.6 + (0.06 * i) / GAP);
        b.shakeAdd(0.2);
      }
      charge.power = isAloft ? 0.8 : Math.max(0, charge.power - 0.08);
      fly();
      pbGgNight(b, isAloft ? 0.5 : 0.3);
      if (!isAloft && i > COUNT * GAP + 10 && !rings.some(({ isFlying }) => isFlying)) break;
      yield;
    }
    if (!dealt) b.miss(target, move);
  } finally {
    visual.dead = true;
    user.z = height;
    pbTfRest(user);
  }
}

/* ------------------------------------------------------------------------------------------------------------ Night Daze */

/** The night it gathers, round it as it crouches and leaps; and as it comes down the dome of it, that bursts out over its surroundings. */
function pbZrNightGathers(b, user) {
  const LIFE = 44;
  pbZrVisual(b, {
    layer: 'depth',
    y: () => user.y - 0.6,
    life: LIFE,
    draw: (ctx, t, age) => {
      if (user.hidden) return;
      const { x, y } = pbTfMiddle(user), u = Math.min(1, age / 30);
      pbZrDrawDome(ctx, { x, y }, (16 + 14 * u + 1.5 * Math.sin(t * 0.7)) * user.scale, 0.75 * u, t);
    },
  });
}
function pbZrNightBursts(b, user) {
  const LIFE = 22, at = pbTfMiddle(user);
  pbZrVisual(b, {
    layer: 'top',
    owner: 'arena',
    life: LIFE,
    draw: (ctx, t, age) => {
      const u = age / LIFE;
      pbZrDrawDome(ctx, at, (24 + 58 * pbLmEaseOut(u)) * user.scale, 1.15 * (1 - u), t);
    },
  });
  pbLmSparks(b, at, PB_ZR_STOPS.night, 22, [2, 6]);
}

/** A ball of night round `at`, `r` wide: magenta, dark at its rim, streaks of light running over it. */
function pbZrDrawDome(ctx, at, r, alpha, t) {
  if (alpha <= 0.02 || r < 2) return;
  const fill = ctx.createRadialGradient(at.x, at.y, r * 0.15, at.x, at.y, r);
  for (const [stop, colour] of [[0, '255,214,232,0.30'], [0.45, '240,60,140,0.38'], [0.8, '214,20,96,0.72'], [0.93, '96,0,50,0.8'], [1, '40,0,24,0']]) fill.addColorStop(stop, `rgba(${colour})`); // prettier-ignore
  ctx.save();
  ctx.globalAlpha *= Math.min(1, alpha);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(at.x, at.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (let n = 0; n < 5; n++) {
    const turn = t * 0.12 + n * 1.26, flat = 0.25 + 0.5 * pbLmNoise(n + 3);
    ctx.strokeStyle = `rgba(255,${150 + 20 * n},${210},0.55)`;
    ctx.lineWidth = 1 + 0.6 * (n % 2);
    ctx.beginPath();
    ctx.ellipse(at.x, at.y, r * 0.86, r * 0.86 * flat, n * 0.8 + t * 0.02, turn, turn + 1.5);
    ctx.stroke();
  }
  ctx.restore();
}
