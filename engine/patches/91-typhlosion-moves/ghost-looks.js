// Engine patch 91-typhlosion-moves: Hisuian Typhlosion's moves of the night (what each shows: prelude.js); Typhlosion has Shadow Ball and
// Shadow Claw too. Each keeps its move's own rules.

/** Night bursting at `at` in the sheet's rings, `size` times it. */
const pbTyNightBurst = (b, at, size, ticks = 3) => pbTyBurst(b, 'shadow.rings', at, { k: size, ticks });

/* ------------------------------------------------------------------------------------------------------- Infernal Parade */

function* pbTyInfernalParade(b, user, target, move, { glow }) {
  const k = user.scale, COUNT = 7, GATHER = 38, LEAVES = 6, SPEED = 4.6, FAR = move.range[1] + 60;
  // (the engine's rule: half as strong again on a target that is burnt, poisoned, asleep, ...)
  const blow = { ...move, power: move.power * (target.status ? 1.5 : 1) };
  const ghosts = Array.from({ length: COUNT }, (_, n) => ({ n, is: 'unlit', size: 0, at: null, way: 0, gone: 0, isBehind: false }));
  let facing = pbLmAngle(user, target), dealt = 0;
  /** Where they dance: round it, one behind the other. */
  const dances = (ghost, i) => {
    const a = i * 0.13 + (ghost.n / COUNT) * Math.PI * 2, { x, y } = pbTfMiddle(user);
    ghost.isBehind = Math.sin(a) < 0;
    ghost.at = { x: x + Math.cos(a) * 27 * k, y: y - 2 * k + Math.sin(a) * 11 * k - 3 * k * Math.sin(i * 0.2 + ghost.n) };
  };
  const draw = (isBehind) => (ctx, t, age, { ghost: { hovering, flying } }) => {
    for (const { is, at, size, n, way, gone, isBehind: isIt } of ghosts) {
      if ((is !== 'dancing' && is !== 'flying') || isBehind !== (is === 'dancing' && isIt)) continue;
      glow(ctx, at.x, at.y, 18 * k * size, [226, 60, 246], 0.5);
      if (is === 'dancing') pbFxPieceAt(ctx, pbFxFrame(hovering, t + n * 5, 4), at, k * size);
      else pbFxPieceAt(ctx, pbFxFrame(flying, t + n * 5, 3), { x: at.x, y: at.y + Math.sin(gone * 0.075) * 9 * k }, k, pbFxToward(way));
    }
  };
  const visuals = [pbTyVisual(b, { layer: 'depth', y: () => user.y - 0.5, draw: draw(true) }), pbTyVisual(b, { layer: 'top', owner: 'arena', draw: draw(false) })];
  try {
    // Ghost fires light up one by one, and dance round it...
    b.sfx('ghost', 0.8, user.x, 1.1);
    for (let i = 0; i < GATHER + COUNT * LEAVES + 90 && ghosts.some(({ is }) => is !== 'spent'); i++) {
      facing = pbLmTurnTo(user, target, facing, 0.2);
      if (i < GATHER) pbLsHold(user, 'ParadeCast', i < 6 ? 0 : 1);
      else pbLsHold(user, 'ParadeCast', i < GATHER + COUNT * LEAVES ? 2 + (Math.floor(i / 5) % 2) : 4);
      if (i === GATHER) b.threat(user, target, 'proj', ghosts[0].at);
      const to = pbLmBody(target), isThere = pbLmCanHit(target);
      for (const ghost of ghosts) {
        const { n } = ghost;
        if (ghost.is === 'unlit' && i >= n * 4) {
          ghost.is = 'dancing';
          b.sfx('twinkle', 0.3, user.x, 0.55 + n * 0.06);
        }
        if (ghost.is === 'dancing') {
          ghost.size = Math.min(1, ghost.size + 0.12);
          dances(ghost, i);
          if (i < GATHER + n * LEAVES) continue;
          // ... and file off to the target, one behind the other
          Object.assign(ghost, { is: 'flying', way: pbLmAngle(ghost.at, to) });
          b.sfx('ghost', 0.35, user.x, 1.3 + 0.06 * n);
        }
        if (ghost.is !== 'flying') continue;
        if (isThere) ghost.way += Math.max(-0.12, Math.min(0.12, pbLmWrap(pbLmAngle(ghost.at, to) - ghost.way)));
        ghost.at.x += Math.cos(ghost.way) * SPEED;
        ghost.at.y += Math.sin(ghost.way) * SPEED;
        ghost.gone += SPEED;
        if (i % 3 === n % 3) pbTfPuffs(b, ghost.at, ghost.way + Math.PI, 1, { speed: 0.6, spread: 3 * k, size: [1.8, 3], life: [9, 16], layer: 'ground', fire: 'purple', stops: PB_GG_STOPS.wisp });
        if (isThere && pbLmDistance(ghost.at, to) < target.radius + 8 * k) {
          ghost.is = 'spent';
          const isLast = n === COUNT - 1;
          dealt += b.hit(user, target, blow, { frac: isLast ? 0.22 : 0.13, kb: isLast ? 2.6 : 0.5, kbAng: ghost.way, hitstop: isLast ? 12 : 3, shake: isLast ? 0.8 : 0.2, punch: isLast ? 0.18 : 0, fx: 'ghost', burst: false, impact: isLast, light: 0.3, ...(isLast && { status: { s: 'brn', p: 0.3 } }) }) || 0;
          pbTyNightBurst(b, ghost.at, k * (isLast ? 1.2 : 0.6));
          pbTfPuffs(b, ghost.at, -Math.PI / 2, isLast ? 14 : 4, { speed: 1, spread: 9 * k, size: [2, 4], fire: 'purple', stops: PB_GG_STOPS.wisp });
          b.sfx('ghost', isLast ? 0.9 : 0.4, target.x, isLast ? 0.7 : 1.2);
          if (isLast) {
            pbTyGroundFire(b, 'eruption.violet', target.x, target.y + 2, k, { ticks: 6, from: 1, flame: 'purple' });
            b.sfx('flame_start', 0.8, target.x, 0.8);
            b.flash([190, 110, 255], 0.14, 5);
          }
        } else if (ghost.gone > FAR) ghost.is = 'spent';
      }
      pbGgNight(b, 0.35);
      yield;
    }
    if (!dealt) b.miss(target, move);
    pbTfRest(user);
    for (let i = 0; i < 12; i++) yield;
  } finally {
    for (const visual of visuals) visual.dead = true;
    user.freezeFrame = null;
  }
}

/* ----------------------------------------------------------------------------------------------------------- Will-O-Wisp */

/** What of it is Hisuian Typhlosion's (Fennekin's: patch 60): five of its ghost fires, that it calls and sends with its arms. */
const PB_TY_WISPS = {
  lights: (user, i) => pbLsHold(user, 'ParadeCast', i < 8 ? 0 : 1),
  sends: (user, i) => pbLsHold(user, 'ParadeCast', 2 + (Math.floor(i / 7) % 2)),
  light: [226, 60, 246],
  flame: 'purple',
  trail: 'purple',
  stops: PB_GG_STOPS.wisp,
  draw: (ctx, at, n, t, k) => PB_TY_FX.ready && pbFxPieceAt(ctx, pbFxFrame(PB_TY_FX.ghost.hovering, t + n * 5, 4), at, k),
  bursts: (b, at, k, isLit) => pbTyNightBurst(b, at, k * (isLit ? 0.8 : 0.45)),
};

function* pbTyWillOWisp(b, user, target, move, helpers) {
  yield* pbFkWillOWisp(b, user, target, move, helpers, PB_TY_WISPS);
}

/* ----------------------------------------------------------------------------------------------------------- Shadow Ball */

function* pbTyShadowBall(b, user, target, move, { glow }) {
  const k = user.scale, RADIUS = 10 * k, NIGHT = [124, 60, 214];
  const [pose, last] = pbTyIsHisui(user) ? ['ParadeCast', 3] : ['FireBreath', 2];
  let thrown = 0;
  yield* pbLmChargedOrb(b, user, target, move, glow, {
    from: ({ facing, k: grown, flying }) => pbLmOrbAtMouth(user, facing, RADIUS * (flying ? 1 : grown), false),
    gather: 34,
    radius: RADIUS,
    speed: 5,
    stops: PB_CH_STOPS.night,
    hit: { frac: 1, kb: 3.2, hitstop: 13, shake: 0.9, punch: 0.2, fx: 'ghost', burst: false, impact: true },
    gatherSfx: [['ghost', 0.8, 0.8]],
    fireSfx: [['ghost', 0.7, 1.3], ['wave', 0.5, 0.8]],
    onGather: (i) => pbLsHold(user, pose, i < 5 ? 0 : 1),
    hold: () => {},
    onFly(p) {
      pbLsHold(user, pose, thrown++ < 12 ? 2 : last);
      pbLmInflow(b, p, PB_CH_STOPS.night, { near: 1, far: 6, life: 14, size: [2, 3.6] });
    },
    follow: 16,
    drawOrb(ctx, p, r, t) {
      if (r < 0.6 || !PB_TY_FX.ready) return;
      glow(ctx, p.x, p.y, r * 2.6, NIGHT, 0.8);
      pbFxPieceAt(ctx, pbFxFrame(PB_TY_FX.shadow.ball, t, 4), p, r / 10, { angle: t * 0.15 });
    },
    // it bursts in rings of night, one after another
    onHit(dealt, at) {
      const size = pbTyBig(target);
      pbTyNightBurst(b, at, k * size, 4);
      pbTyNightBurst(b, at, k * size * 0.55, 6);
      pbLmBurst(b, target, { stops: PB_CH_STOPS.night, count: 18, ring: 46, flash: [70, 30, 120], shape: 'px', size: [2, 4] });
      b.sfx('ghost', 0.9, at.x, 0.7);
      // (in the engine only Hisui's own Shadow Ball does this)
      if (pbTyIsHisui(user) && b.rng.chance(0.2)) pbLmStage(b, target, 'spd', -1, 'SP. DEF');
    },
  });
  pbTfRest(user);
}

/* ----------------------------------------------------------------------------------------------------------- Shadow Claw */

function* pbTyShadowClaw(b, user, target, move, helpers) {
  const k = user.scale, pose = pbTyIsHisui(user) ? 'GhostRake' : 'ClawRake', PARTS = [0.5, 0.5];
  let dealt = 0;
  yield* pbMtCloseIn(b, user, target, move, helpers, {
    gather: 18,
    stand: (i) => {
      if (i === 0) b.sfx('ghost', 0.7, user.x, 0.8);
      pbLsHold(user, pose, i < 8 ? 0 : 1);
      pbLmInflow(b, user.pt('rh'), PB_GG_STOPS.shadow, { near: 9, far: 24 });
      pbGgNight(b, 0.02 * i);
    },
    rush: (i) => {
      pbLsHold(user, 'FourRun', Math.floor(i / 2) % 4);
      pbGgWisps(b, user.x, user.y, 8 * k, 1);
    },
    trail: [140, 80, 240],
    draw: (ctx, t, fx, { power }) => {
      const hand = user.pt('rh');
      helpers.glow(ctx, hand.x, hand.y, 20 * k * power, [140, 70, 250], 0.7);
    },
    // down through the target, and back up
    *strike(land, { facing }) {
      for (const [n, frac] of PARTS.entries()) {
        const isLast = n === PARTS.length - 1;
        for (let i = 0; i < 12; i++) {
          pbLsHold(user, pose, i < 3 ? 1 : i < 7 ? 2 : 3);
          if (i === 3) {
            b.sfx('vr44b_swish', 0.8, user.x, 1 - n * 0.2);
            const got = land({ frac, kb: isLast ? 4.6 : 0.6, hitstop: isLast ? 13 : 6, shake: 0.4 + n * 0.5, punch: 0.1 + n * 0.12, fx: 'ghost', burst: false, impact: true, highCrit: true });
            if (got > 0 || dealt) pbGgRakes(b, pbLmBody(target), facing, Math.max(26 * k, target.bodyH * 0.8), n > 0);
            if (got > 0) {
              dealt += got;
              pbTyNightBurst(b, pbLmBody(target), k * (0.7 + 0.5 * n));
              pbLmSparks(b, pbLmBody(target), PB_GG_STOPS.shadow, 9, [1.6, 4.4]);
              b.sfx(isLast ? 'vr44b_claw_big' : 'vr44b_claw_hit', 1, target.x, 0.85);
            }
          }
          yield;
        }
      }
      pbLsHold(user, pose, 4);
    },
  });
}
