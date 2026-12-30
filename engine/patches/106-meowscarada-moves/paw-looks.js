// Engine patch 106-meowscarada-moves: what Meowscarada strikes with its paws (what each shows: prelude.js). Each keeps its move's own
// rules: the reach, the damage, how often it is a critical hit, the paralysis, and the clash of two who rush at each other.

/** The bow wave before it as it darts in, `part` of the atlas, the way it goes. */
function pbMcDrawBow(ctx, user, piece, alpha) {
  const at = pbTfMiddle(user), far = user.radius + 9 * pbMcSize(user); // prettier-ignore
  pbFxPieceAt(ctx, piece, { x: at.x + Math.cos(user.ang) * far, y: at.y + Math.sin(user.ang) * far * 0.7 }, pbMcSize(user) * 1.15, {
    ...pbFxToward(user.ang),
    alpha,
  });
}

/* --------------------------------------------------------------------------------------------- Foul Play, Thunder Punch */

/**
 * A flower of power opens in its paw, drawn back behind its head; it is a blur, and strikes: the flower bursts on the foe.
 * @param {{part: string, dash: string, glow: number[], trail: number[], stops: object, sounds: [string, number][], hit: object, strikes: Function}} flower
 *   its effect in the atlas, the pose of its blur, the colours, what is heard as it opens, b.hit's options, what shows as it strikes home
 */
function* pbMcFlowerBlow(b, user, target, move, helpers, flower) {
  const size = pbMcSize(user), GATHERS = 20; // prettier-ignore
  yield* pbMtCloseIn(b, user, target, move, helpers, {
    gather: GATHERS,
    stand: (i) => {
      if (i === 0) for (const [sound, pitch] of flower.sounds) b.sfx(sound, 0.7, user.x, pitch);
      pbZrHold(user, 'WindUp', i < 5 ? 0 : 1);
      if (i >= 5) pbLmInflow(b, pbMcPaw(user), flower.stops, { near: 8, far: 26 });
    },
    rush: (i) => pbZrBlurs(user, user.ang, Math.floor(i / 2), flower.dash),
    trail: flower.trail,
    draw: (ctx, t, fx, { power }) => {
      if (user.anim !== 'WindUp' || !user.freezeFrame || !PB_MC_FX.ready) return;
      const { paw } = PB_MC_FX[flower.part], at = pbMcPaw(user); // prettier-ignore
      helpers.glow(ctx, at.x, at.y, 24 * size * power, flower.glow, 0.7);
      pbFxPieceAt(ctx, power < 0.4 ? paw[0] : paw[1], at, size * (0.55 + 0.6 * power), { angle: t * 0.12 });
    },
    *strike(land, state) {
      user.tilt = 0;
      for (let i = 0; i < 17; i++) {
        pbZrHold(user, 'PalmPunch', i < 5 ? 2 : i < 12 ? 3 : 4);
        if (i === 1) {
          const paw = pbMcPaw(user);
          b.sfx('whirl', 0.6, user.x, 1.4);
          if (PB_MC_FX.ready) pbFxBurst(b, PB_MC_FX[flower.part].burst, paw, { k: size * 1.5, ticks: 6, ...pbFxToward(state.facing) });
        }
        if (i === 2 && land(flower.hit) > 0) flower.strikes(state);
        yield;
      }
      pbTfRest(user);
    },
  });
}

function* pbMcFoulPlay(b, user, target, move, helpers) {
  yield* pbMcFlowerBlow(b, user, target, move, helpers, {
    part: 'night',
    dash: 'BlurDash',
    glow: [244, 40, 130],
    trail: [150, 20, 90],
    stops: PB_MC_STOPS.night,
    sounds: [['ghost', 0.7], ['dbmd_foul_creep', 1.1]], // prettier-ignore
    hit: { frac: 1, kb: 2.4, hitstop: 14, shake: 0.95, punch: 0.22, fx: 'dark', burst: false, impact: true },
    strikes: () => {
      const at = pbLmBody(target);
      if (PB_MC_FX.ready)
        pbFxBurst(b, [PB_MC_FX.night.paw[1], PB_MC_FX.night.paw[2]], at, { k: pbMcCovers(user, target, 30, 2.6), ticks: 9, grow: 0.5 });
      pbLmSparks(b, at, PB_MC_STOPS.night, 18, [1.6, 4.8]);
      b.flash([200, 40, 120], 0.12, 4);
      b.sfx('dbmd_foul_hit', 1, target.x, 1);
    },
  });
}

function* pbMcThunderPunch(b, user, target, move, helpers) {
  yield* pbMcFlowerBlow(b, user, target, move, helpers, {
    part: 'bolt',
    dash: 'BoltDash',
    glow: [255, 220, 70],
    trail: [255, 226, 90],
    stops: PB_MC_STOPS.bolt,
    sounds: [['elec_charge', 1]],
    // (as Mewtwo's, patch 54: the engine plays one of two versions, this is as strong as they are together)
    hit: { frac: 1.05, kb: 4.4, hitstop: 11, shake: 0.85, punch: 0.18, fx: 'elec', status: { s: 'par', p: 0.16 } },
    strikes: () => {
      if (PB_MC_FX.ready)
        pbFxBurst(b, [PB_MC_FX.bolt.paw[1], PB_MC_FX.bolt.paw[2]], pbLmBody(target), {
          k: pbMcCovers(user, target, 30, 2.6),
          ticks: 8,
          grow: 0.5,
        });
      pbPkStrikes(b, target, 1.2);
      b.sfx('thunder', 0.5, target.x, 1.4);
    },
  });
}

/* ----------------------------------------------------------------------------------------------------------- Night Slash */

function* pbMcNightSlash(b, user, target, move, helpers) {
  const size = pbMcSize(user);
  yield* pbMtCloseIn(b, user, target, move, helpers, {
    gather: 16,
    stand: (i) => {
      if (i === 0) b.sfx('ghost', 0.5, user.x, 1.6);
      pbZrHold(user, 'DarkSlap', 0);
      pbLmInflow(b, pbMcPaw(user), PB_MC_STOPS.violet, { near: 8, far: 24 });
      pbGgNight(b, 0.02 * i);
    },
    rush: (i) => {
      pbMcRuns(user, i);
      pbGgNight(b, 0.3);
    },
    trail: [176, 100, 220],
    draw: (ctx, t, fx, { power }) => {
      if (user.anim === 'Sprints') return PB_MC_FX.ready && pbMcDrawBow(ctx, user, PB_MC_FX.night.bow[0], 0.9);
      const { x, y } = pbMcPaw(user);
      helpers.glow(ctx, x, y, 17 * size * power, [190, 110, 240], 0.8);
    },
    *strike(land, { facing }) {
      for (let i = 0; i < 20; i++) {
        pbZrHold(user, 'DarkSlap', i < 2 ? 0 : i < 7 ? 1 : i < 14 ? 2 : 3);
        if (
          i === 3 &&
          land({ frac: 1, kb: 2.8, hitstop: 12, shake: 0.7, punch: 0.14, fx: 'dark', burst: false, impact: true, highCrit: true }) > 0
        ) {
          const at = pbLmBody(target), k = pbMcCovers(user, target, 26, 2.8); // prettier-ignore
          pbMcBurst(b, 'night.cut', at, { k, ticks: 7, grow: 0.25, flip: Math.cos(facing) < 0 });
          pbLmSparks(b, at, PB_MC_STOPS.violet, 14, [1.6, 4.4]);
          b.decals.claw(target.x, target.y + 2, facing + Math.PI / 2, 14);
          b.sfx('slash', 1, target.x, 0.8);
        }
        pbGgNight(b, 0.3 * (1 - i / 20));
        yield;
      }
      pbTfRest(user);
    },
  });
}

/* ---------------------------------------------------------------------------------------------------------- Quick Attack */

function* pbMcQuickAttack(b, user, target, move, { clash }) {
  const READY = 6, aim = { facing: pbLmAngle(user, target) }; // prettier-ignore
  const visual = pbMcVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, { swift }) => user.anim === 'Sprints' && !user.hidden && pbMcDrawBow(ctx, user, swift.bow[0], 0.95),
  });
  try {
    b.sfx('dash', 0.5, user.x, 1.6);
    for (let i = 0; i < READY; i++) {
      aim.facing = pbLmTurnTo(user, target, aim.facing, 0.4);
      pbZrHold(user, 'Leaps', 0);
      pbMtRim(user, [226, 244, 255]);
      yield;
    }
    Object.assign(user, { melee: true, ghost: true });
    b.threat(user, target, 'dash');
    b.sfx('dodge', 0.6, user.x, 1.6);
    const hasReached = yield* pbLmChargeAt(b, user, target, aim, {
      speed: 13,
      ticks: 20,
      onStep: (i) => {
        pbMcRuns(user, i);
        user.afterimage([190, 226, 255], 9);
      },
    });
    user.ghost = false;
    pbZrHold(user, 'JabThrust', 2);
    if (hasReached && target.melee && target.action) return clash(b, user, target);
    if (hasReached && b.hit(user, target, move, { frac: 1, kb: 3.2, kbAng: aim.facing, hitstop: 6, shake: 0.5, fx: 'spark' })) {
      const { x, y } = pbLmBody(target);
      pbStrikeBurst(b, x, y, 16, PB_STRIKE.steel, { life: 9, spikes: 7 });
      pbLmSparks(b, { x, y }, PB_MC_STOPS.light, 10);
      b.sfx('hit_light', 0.8, target.x, 1.3);
    } else if (!hasReached) b.miss(target, move);
    user.melee = false;
    for (let i = 0; i < 12; i++) {
      pbZrHold(user, 'JabThrust', i < 7 ? 2 : 3);
      if (hasReached) pbLmStep(b, user, aim.facing + Math.PI, 2 * (1 - i / 12));
      yield;
    }
    pbTfRest(user);
  } finally {
    visual.dead = true;
    Object.assign(user, { melee: false, ghost: false, freezeFrame: null, tilt: 0 });
  }
}
