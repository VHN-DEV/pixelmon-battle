// Engine patch 86-absol-moves: the moves Absol strikes with its claws, its tail and its head (what each shows: prelude.js).

/** Its gallop, up to the target, at tick `i`. */
const pbAbGallops = (user, i) => pbGgPlay(user, 'Gallop', i, 0, 3, 3, true);

/* ----------------------------------------------------------------------------------------------------------------- Slash */

function* pbAbSlash(b, user, target, move, helpers) {
  const k = pbAbSize(user);
  yield* pbMtCloseIn(b, user, target, move, helpers, {
    gather: 13,
    stand: (i) => {
      if (i === 0) b.sfx('claw', 0.5, user.x, 1.3);
      pbGgPlay(user, 'LowStalk', i, 0, 2, 5);
      pbLmInflow(b, user.pt('rh'), PB_AB_STOPS.claw, { near: 6, far: 18 });
    },
    rush: (i) => pbAbGallops(user, i),
    trail: [214, 228, 255],
    // its claws light up white
    draw: (ctx, t, fx, { power }) => {
      const paw = user.pt('rh');
      helpers.glow(ctx, paw.x, paw.y, 13 * k * power, [214, 230, 255], 0.7);
    },
    *strike(land, { facing }) {
      yield* pbMtPlay(
        user,
        'PawSwipe',
        {
          2: () => b.sfx('claw', 0.8, user.x, 1.1),
          3: () => {
            const at = pbLmBody(target), size = pbAbCovers(user, target, 46, 2), way = pbFxToward(facing);
            pbAbBurst(b, 'claws.down', at, { k: size * 1.5, ticks: 8, ...way, angle: 0 });
            if (land({ frac: 1, kb: 3.4, hitstop: 9, shake: 0.6, punch: 0.12, fx: 'normal', highCrit: true }) <= 0) return;
            b.sfx('og11ma_rend_slash', 0.8, target.x, 1.05);
            pbLmSparks(b, at, PB_AB_STOPS.claw, 14);
          },
        },
        { from: 1 },
      );
    },
  });
}

/* ------------------------------------------------------------------------------------------------------------- Iron Tail */

function* pbAbIronTail(b, user, target, move, helpers) {
  const k = pbAbSize(user), GATHER = 20;
  /** The end of its tail, held up behind it. */
  const tail = () => ({ x: user.x - (Math.cos(user.ang) < 0 ? -1 : 1) * 15 * user.scale, y: user.y - user.z - 20 * user.scale });
  yield* pbMtCloseIn(b, user, target, move, helpers, {
    gather: GATHER,
    stand: (i) => {
      if (i === 0) b.sfx('shell_hit', 0.4, user.x, 1.6);
      if (i === 10) b.sfx('twinkle', 0.5, user.x, 0.7);
      pbGgPlay(user, 'SteelTail', i, 0, 3, 5);
      pbLmInflow(b, tail(), PB_MT_STEEL, { near: 8, far: 22 });
    },
    rush: (i) => pbAbGallops(user, i),
    trail: [215, 225, 245],
    draw: (ctx, t, fx, { power }) => {
      const at = tail();
      helpers.glow(ctx, at.x, at.y, 13 * k * power, [225, 235, 255], 0.7);
      if (!user.melee && t % 16 < 10) pbDrawGlint(ctx, at.x, at.y, 11 * k * (power - 0.3), PB_STRIKE.steel);
    },
    *strike(land, state) {
      state.power = 0;
      // over it goes, rolled up, and the tail comes round, a blade of steel that ends on the target
      yield* pbMtPlay(user, 'SteelWheel', {
        0: () => b.sfx('whirl', 0.7, user.x, 1.4),
        2: () => {
          const from = pbLmBody(user), to = pbLmBody(target), turn = Math.cos(user.ang) < 0 ? -1 : 1;
          pbSteelSwing(b, from.x, from.y, Math.max(24 * k, pbLmDistance(from, to)), pbLmAngle(from, to) - turn * 2.6, turn * 2.7);
        },
        3: () => {
          if (land({ frac: 1, kb: 2.5, hitstop: 12, shake: 0.9, punch: 0.18, fx: 'spark' }) <= 0) return;
          const at = pbLmBody(target);
          b.sfx('shell_hit', 1, target.x, 0.8);
          b.sfx('skull_impact', 0.6, target.x, 1.4);
          pbSteelStrikes(b, at.x, at.y);
          pbLmSparks(b, at, PB_MT_STEEL, 18);
          b.decals.crater(target.x, target.y + 2, 7);
        },
      });
    },
  });
}

/* ------------------------------------------------------------------------------------------------------------ Aerial Ace */

function* pbAbAerialAce(b, user, target, move, helpers) {
  const k = pbAbBody(user) * 1.25;
  yield* pbTfRush(b, user, target, move, helpers, {
    drawnWith: pbAbVisual,
    sounds: ['mf4_whoosh', 'og11_wind_bed'],
    gather: 12,
    runs: true,
    stand: (i) => {
      if (i === 0) b.glint?.(user), b.sfx('twinkle', 0.5, user.x, 1.5);
      pbGgPlay(user, 'LowStalk', i, 0, 2, 4);
    },
    rush: { speed: 9.5, ticks: 44, turn: 0.6 },
    fly: (i) => {
      pbMtHold(user, 'LongLeap', 1);
      if (i % 2 === 0) user.afterimage([120, 206, 250], 9);
      if (i % 2) pbLmInflow(b, pbLmBody(user), PB_AB_STOPS.air, { near: 4, far: 16, shape: 'streak' });
    },
    // the light it leaves behind, from its paws back
    behind: (ctx, t, { dash }, { facing, isFlying, power }) => {
      if (!isFlying) return;
      const at = { x: user.x + Math.cos(facing) * 24 * k, y: user.y - user.z - 3 * k + Math.sin(facing) * 14 * k };
      pbFxPieceAt(ctx, dash.trail[0], at, k * (1 + 0.06 * Math.sin(t)), { ...pbFxToward(facing), alpha: 0.92 * power });
    },
    blow: { kb: 3.5, hitstop: 10, shake: 0.6, punch: 0.14, fx: 'wind' },
    strike: ({ facing }) => {
      const at = pbLmBody(target);
      b.sfx('og11ma_rend_slash', 0.8, target.x, 1.25);
      pbAbBurst(b, 'blade.air', at, { k: pbAbCovers(user, target, 60, 2.4), ticks: 5, grow: 0.3, ...pbFxToward(facing) });
      pbLmSparks(b, at, PB_AB_STOPS.air, 16, [2, 5]);
    },
    away: { way: 0, far: 46 }, // right through it
    leave: () => pbMtHold(user, 'LongLeap', 2),
    after: () => pbMtHold(user, 'LongLeap', 3),
  });
}

/* ---------------------------------------------------------------------------------------------------------- Feint Attack */

/** A black streak over `at`, thinning away. */
function pbAbStreak(b, at, k, way, isSlanted = false) {
  const LIFE = 14;
  pbAbVisual(b, {
    layer: 'top',
    owner: 'arena',
    life: LIFE,
    draw: (ctx, t, age, { dark }) => pbFxPieceAt(ctx, dark.streak[isSlanted ? 1 : 0], at, k * (0.8 + age / LIFE / 2), { ...pbFxToward(way), alpha: 1.6 * (1 - age / LIFE) }),
  });
}

function* pbAbFeintAttack(b, user, target, move) {
  const k = pbAbSize(user), GONE = 10, disc = { since: null, at: null };
  let facing = pbLmAngle(user, target), dealt = 0;
  // behind the target, which stands dark before it
  const visual = pbAbVisual(b, {
    layer: 'depth',
    y: () => target.y - 1,
    draw: (ctx, t, age, { dark }) => {
      const u = disc.at ? (b.tick - disc.since) / 22 : 1;
      if (u < 1) pbFxPieceAt(ctx, pbFxOnce(dark.disc, u), disc.at, pbAbCovers(user, target, 44), { alpha: 3 * (1 - u) });
    },
  });
  try {
    // It lowers itself, looking away as if it meant nothing...
    b.sfx('og11_dark_whoosh', 0.4, user.x, 1.4);
    for (let i = 0; i < 12; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.3);
      pbGgPlay(user, 'LowStalk', i, 0, 2, 4);
      yield;
    }
    // ... is gone, a black streak...
    b.sfx('mm50ma_feint_vanish', 0.8, user.x);
    b.threat(user, target, 'dash');
    pbAbStreak(b, pbLmBody(user), k * 0.6, facing);
    Object.assign(user, { alpha: 0, ghost: true, melee: true });
    const from = { x: user.x, y: user.y };
    for (let i = 1; i <= GONE; i++) {
      const far = user.radius + target.radius + 7, u = i / GONE;
      facing = pbLmCanHit(target) ? pbLmAngle(from, target) : facing;
      Object.assign(user, { x: pbLmLerp(from.x, target.x + Math.cos(facing) * far, u), y: pbLmLerp(from.y, target.y + Math.sin(facing) * far, u), kvx: 0, kvy: 0 });
      pbLmStep(b, user, 0, 0); // (not over the arena's edge)
      yield;
    }
    // ... and behind it, its claws out.
    const back = pbLmAngle(user, target);
    Object.assign(user, { alpha: 1, ghost: false });
    user.face(back);
    pbAbStreak(b, pbLmBody(user), k * 0.55, back, true);
    b.sfx('st27pb2_night_cut', 0.5, user.x, 1.4);
    yield* pbMtPlay(
      user,
      'PawSwipe',
      {
        3: () => {
          if (pbLmCanHit(target) && pbLmDistance(user, target) < user.radius + target.radius + 40) dealt = b.hit(user, target, move, { frac: 1, kb: 3.4, kbAng: back, hitstop: 10, shake: 0.6, punch: 0.14, fx: 'dark' }) || 0;
          if (!dealt) return void b.miss(target, move);
          Object.assign(disc, { since: b.tick, at: pbLmBody(target) });
          pbAbBurst(b, 'claws.hook', disc.at, { k: pbAbCovers(user, target, 34), ticks: 4, ...pbFxToward(back), angle: 0 });
          pbLmSparks(b, disc.at, PB_AB_STOPS.dark, 16);
          b.sfx('og11_dark_whoosh', 0.7, target.x, 0.8);
        },
      },
      { from: 2 },
    );
    user.melee = false;
    // It bounds back.
    for (let i = 0; i < 14; i++) {
      pbGgPlay(user, 'LowStalk', 13 - i, 0, 2, 5);
      pbLmStep(b, user, back + Math.PI, 2.4 * 0.86 ** i);
      yield;
    }
    pbTfRest(user);
    for (let i = 0; i < 8; i++) yield;
  } finally {
    visual.dead = true;
    Object.assign(user, { alpha: 1, ghost: false, melee: false, freezeFrame: null });
  }
}

/* ---------------------------------------------------------------------------------------------------------- Zen Headbutt */

function* pbAbZenHeadbutt(b, user, target, move, helpers) {
  const k = pbAbBody(user) * 1.5;
  yield* pbMtCloseIn(b, user, target, move, helpers, {
    gather: 26,
    stand: (i) => {
      if (i === 0) {
        pbMtEyes(b, user);
        b.sfx('psy_loop', 0.7, user.x, 0.9);
      }
      pbGgPlay(user, 'LowStalk', i, 0, 2, 8);
      pbLmInflow(b, user.pt('head'), PB_AB_STOPS.mind, { near: 10, far: 28 });
    },
    rush: () => pbMtHold(user, 'LongLeap', 1),
    trail: [90, 190, 250],
    draw: (ctx, t, fx, { power, facing }) => {
      const head = user.pt('head');
      helpers.glow(ctx, head.x, head.y, 24 * k * power, [90, 200, 255], 0.7);
      if (!PB_AB_FX.ready) return;
      // the power of its mind closes round its head as it gathers, and runs before it, a shell of light
      const c = pbLmBody(user), tip = { x: c.x + Math.cos(facing) * 44 * k, y: c.y + Math.sin(facing) * 34 * k };
      pbFxPieceAt(ctx, pbFxFrame(PB_AB_FX.mind.shell, t, user.melee ? 2 : 4), tip, k * (0.7 + 0.3 * power), { ...pbFxToward(facing), alpha: 0.88 * Math.min(1, power) ** 2 });
    },
    *strike(land, state) {
      const { facing } = state;
      if (land({ frac: 1, kb: 5.5, hitstop: 14, shake: 1, punch: 0.24, fx: 'psychic', launch: 2.5, flinch: 0.2 }) > 0) {
        const at = pbLmBody(target);
        b.sfx('skull_impact', 1, target.x, 0.8);
        b.sfx('m8b_psy_burst', 0.8, target.x);
        b.flash([200, 236, 255], 0.14, 5);
        pbAbBurst(b, 'mind.breaking', { x: at.x - Math.cos(facing) * target.radius * 0.3, y: at.y }, { k: pbAbCovers(user, target, 48), ticks: 4, grow: 0.35, ...pbFxToward(facing) });
        pbLmBurst(b, target, { stops: PB_AB_STOPS.mind, count: 20, ring: 56 });
      }
      state.power = 0; // (it has all gone into the blow)
      for (let i = 0; i < 14; i++) {
        pbMtHold(user, 'LongLeap', i < 6 ? 2 : 3);
        pbLmStep(b, user, facing + Math.PI, 2 * 0.85 ** i);
        yield;
      }
    },
  });
}
