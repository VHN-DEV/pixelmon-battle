// Engine patch 62-blaziken-moves: the moves Blaziken strikes with up close (what each shows: prelude.js). Each keeps its move's own
// rules: the reach, the damage, the recoil, the burn, the stat that rises, and the clash of two who rush at each other.

/* ------------------------------------------------------------------------------------------------------------ Blaze Kick */

function* pbBzBlazeKick(b, user, target, move, helpers) {
  const k = pbBzSize(user);
  yield* pbTfRush(b, user, target, move, helpers, {
    drawnWith: pbBzVisual,
    visual: { pbFlame: 'fire' },
    gather: 28,
    // the foot is swung up over its head as it turns, and held up before it, burning higher and higher
    stand: (i) => {
      pbMtHold(user, 'BlazeSpin', i < 13 ? Math.min(3, Math.floor(i / 3)) : 4 + (i < 16 ? 0 : 1 + (Math.floor(i / 2) % 4)));
      if (i === 0) {
        b.sfx('fire_charge', 0.55, user.x, 1.25);
        b.sfx('mf4_whoosh', 0.5, user.x, 1.2);
      }
      if (i === 9) {
        b.sfx('lm17_kick_flame', 0.8, user.x, 1.05);
        pbBzBurst(b, 'spiral.small', user.pt('foot'), { k: k * 1.2, ticks: 3 });
      }
      if (i > 6) pbLmInflow(b, user.pt('foot'), PB_FIRE_EMBERS, { near: 12, far: 28, size: [1, PB_FLAME_SPARK] });
      if (i > 9 && i % 3 === 0) pbTfPuffs(b, user.pt('foot'), -Math.PI / 2, 1, { spread: 3, size: [1.8, 3] });
    },
    rush: { speed: 7.5, ticks: 24, turn: 0.25, gap: 4 },
    fly: (i, { facing }) => {
      pbMtHold(user, 'BlazeSpin', 10);
      if (i === 0) b.sfx('og11_dark_whoosh', 0.8, user.x, 1.2);
      pbTfPuffs(b, user.pt('foot'), facing + Math.PI, 2, { speed: 1.6, spread: 5 });
      if (i % 2 === 0) user.afterimage([255, 140, 50], 8, { tintA: 0.7, alpha0: 0.4 });
    },
    behind: (ctx, t, fx, { power, isFlying }) => pbTfDrawFuel(ctx, user.pt('foot'), k * (isFlying ? 13 : 10) * power),
    blow: { kb: 4.6, hitstop: 13, shake: 0.95, punch: 0.26, fx: 'fire', highCrit: true, burst: false, impact: true, status: { s: 'brn', p: 0.1 } },
    strike: ({ facing }) => {
      pbBzStrikes(b, target, facing, 1.15);
      helpers.slam(b, target.x, target.y, 0.9, { ang: facing, sfx: false, ringCol: '#ffd9a0' });
      b.flash([255, 200, 120], 0.16, 4);
      b.sfx('lm17_kick_hit', 1, target.x, 0.85);
    },
    leave: (i) => pbMtHold(user, 'BlazeSpin', i < 3 ? 11 : i < 6 ? 12 : i < 9 ? 13 : 14),
    after: () => {},
  });
  yield* pbBzLands(user, 16);
}

/* ---------------------------------------------------------------------------------------------------------- Sky Uppercut */

function* pbBzSkyUppercut(b, user, target, move, { clash, glow, dust }) {
  const k = pbBzSize(user), CROUCH = 11, RISE = 22, FALL = 14, aim = { facing: pbLmAngle(user, target) }, light = { power: 0, rise: 0 };
  const visual = pbBzVisual(b, {
    layer: 'top',
    draw: (ctx, t) => {
      if (light.power <= 0.02 || user.hidden) return;
      const { x, y } = user.pt('rh');
      // as it goes up, the light its fist leaves stands in the air under it
      if (light.rise > 4) pbDrawStreak(ctx, x, y, -Math.PI / 2, Math.min(60 * k, light.rise), 9 * k * light.power, PB_STRIKE.gold, t);
      glow(ctx, x, y, 26 * k * light.power, [255, 226, 150], 0.7 * light.power);
      pbDrawGlint(ctx, x, y, (12 + 3 * Math.sin(t * 0.9)) * k * light.power, PB_STRIKE.gold);
    },
  });
  try {
    // It crouches, light gathering in its fist...
    b.sfx('lg13r3a_brace_growl', 0.3, user.x, 1.4);
    b.sfx('fire_charge', 0.45, user.x, 1.4);
    for (let i = 0; i < CROUCH; i++) {
      aim.facing = pbLmTurnTo(user, target, aim.facing, 0.3);
      pbMtHold(user, 'SkyUpper', i < 5 ? 0 : 1);
      light.power = pbLmChargeGrowth(i, CROUCH);
      pbLmInflow(b, user.pt('rh'), PB_FIRE_EMBERS, { near: 10, far: 24, size: [1, 2] });
      yield;
    }
    // ... shoots in low over the ground...
    Object.assign(user, { ghost: true, melee: true });
    b.threat(user, target, 'dash');
    b.sfx('og11_dark_whoosh', 0.7, user.x, 1.35);
    const hasReached = yield* pbLmChargeAt(b, user, target, aim, {
      speed: 7,
      ticks: 22,
      turn: 0.3,
      gap: 0,
      onStep: (i) => {
        pbMtHold(user, 'SkyUpper', 2);
        if (i % 2) return;
        user.afterimage([255, 190, 90], 8, { tintA: 0.6, alpha0: 0.35 });
        dust(b, user.x, user.y, 1, 0.8);
      },
    });
    // ... and goes up with the blow.
    let dealt = 0;
    pbMtHold(user, 'SkyUpper', 3);
    b.sfx('og11_dark_whoosh', 0.9, user.x, 0.85);
    if (hasReached && target.melee && target.action) clash(b, user, target);
    else if (hasReached) dealt = b.hit(user, target, move, { frac: 1, kb: 0.8, kbAng: aim.facing, hitstop: 11, shake: 0.85, punch: 0.24, fx: 'fight', burst: false, impact: true, launch: 6 }) || 0;
    else b.miss(target, move);
    if (dealt) {
      const { x, y } = pbLmBody(target);
      pbStrikeBurst(b, x, y, 34 * Math.max(k, target.bodyH / 40), PB_STRIKE.gold);
      pbLmSparks(b, { x, y }, PB_FIRE_EMBERS, 14, [2, 5]);
      dust(b, target.x, target.y, 8, 1.3);
      b.flash([255, 226, 170], 0.16, 4);
      b.sfx('lm17_kick_hit', 1, target.x, 0.9);
      b.sfx('skull_impact', 0.6, target.x, 1.2);
    }
    user.melee = false;
    user.scripted = true;
    const top = user.bodyH * 1.5;
    for (let i = 1; i <= RISE; i++) {
      pbMtHold(user, 'SkyUpper', i < 4 ? 3 : i < 14 ? 4 + (Math.floor(i / 3) % 3) : 7);
      // (it keeps up with the target)
      user.z = pbLmLerp(user.z, dealt && pbLmCanHit(target) && target.z > 1 ? Math.max(target.z - user.bodyH * 0.25, top * 0.8 * pbLmEaseOut(i / RISE)) : top * pbLmEaseOut(i / RISE), 0.6);
      light.rise = user.z;
      if (i > RISE / 2) light.power = 1 - (i - RISE / 2) / (RISE / 2);
      if (i % 2 === 0) user.afterimage([255, 200, 100], 9, { tintA: 0.6, alpha0: 0.35 });
      yield;
    }
    // It turns over backwards, away from it, and lands.
    b.sfx('mf4_whoosh', 0.5, user.x, 1.2);
    for (let i = 1, from = user.z; i <= FALL; i++) {
      pbMtHold(user, 'SkyUpper', i < 5 ? 8 : i < 10 ? 9 : 10);
      pbLmStep(b, user, aim.facing + Math.PI, 1.6);
      user.z = from * (1 - (i / FALL) ** 2);
      yield;
    }
    user.z = 0;
    user.scripted = false;
    b.sfx('m8b_flip_land', 0.55, user.x, 1.05);
    dust(b, user.x, user.y, 4, 1.1);
    yield* pbBzLands(user, 16);
  } finally {
    visual.dead = true;
    Object.assign(user, { scripted: false, ghost: false, melee: false, freezeFrame: null });
  }
}

/* ----------------------------------------------------------------------------------------------------------- Flare Blitz */

function* pbBzFlareBlitz(b, user, target, move, helpers) {
  const k = pbBzSize(user), CROUCH = 9, GATHER = 27, height = user.z;
  yield* pbTfRush(b, user, target, move, helpers, {
    drawnWith: pbBzVisual,
    visual: { pbFlame: 'fire' },
    gather: GATHER,
    stand: (i) => {
      if (i === 0) {
        b.sfx('fire_charge', 0.9, user.x, 0.95);
        b.sfx('st27pd2_flame_inhale', 0.6, user.x, 1.05);
      }
      if (i === CROUCH) {
        helpers.dust(b, user.x, user.y, 6, 1.2);
        b.sfx('st27pd2_flame_roar', 0.7, user.x, 1);
      }
      // it leaps, and turns over and over in the fire
      pbMtHold(user, 'FireRoll', i < CROUCH ? Math.floor(i / 5) : 2 + (Math.floor((i - CROUCH) / 2) % 3));
      if (i >= CROUCH) {
        user.scripted = true;
        user.z = height + 34 * pbLmEaseOut((i - CROUCH + 1) / (GATHER - CROUCH));
        pbTfPuffs(b, pbTfMiddle(user), Math.PI / 2, 1, { spread: 8, layer: 'ground' });
      }
      pbLmInflow(b, pbTfMiddle(user), PB_FIRE_EMBERS, { near: 18, far: 40, size: [1, PB_FLAME_SPARK] });
    },
    rush: { speed: 8.5, ticks: 40, turn: 0.22, gap: 4 },
    fly: (i, { facing }) => {
      pbMtHold(user, 'FireRoll', 6 + (Math.floor(i / 3) % 2));
      pbTfPuffs(b, pbTfMiddle(user), facing + Math.PI, 2, { speed: 3, spread: 12, size: [1.4, 3] });
      if (i % 2 === 0) b.decals.scorch(user.x, user.y + 1, 3);
    },
    behind: (ctx, t, fx, state) => {
      const at = pbTfMiddle(user);
      if (state.isFlying) return state.drawFire(ctx, pbFxFrame(fx.comet.flying, t, 3), at, k * 1.25, { ...pbFxToward(state.facing), alpha: state.power });
      pbTfDrawFuel(ctx, at, k * (6 + 16 * state.power));
      if (state.power > 0.3) pbFxPieceAt(ctx, pbFxFrame(fx.roll.round, t, 3), at, k * (0.8 + 0.5 * state.power), { angle: t * 0.35, flip: Math.cos(state.facing) < 0 });
    },
    blow: { kb: 6.8, hitstop: 17, shake: 1.35, punch: 0.34, fx: 'fire', launch: 3.4, burst: false, impact: true, status: { s: 'brn', p: 0.1 } },
    strike: ({ facing }) => {
      pbBzStrikes(b, target, facing, 1.3);
      for (const side of [-1, 1]) pbBzErupts(b, target.x + side * target.radius, target.y - 2, k, { flip: side < 0 });
      helpers.slam(b, target.x, target.y, 1.5, { ang: facing, sfx: false, ringCol: '#ffd9a0' });
      pbLmBurst(b, target, { stops: PB_FIRE_EMBERS, count: 20, ring: 70, speed: [1.5, 5], size: [1.2, 1.6], shape: 'px' });
      b.flash([255, 200, 120], 0.26, 6);
      b.decals.scorch(target.x, target.y + 1, 18);
      b.sfx('explosion', 0.9, target.x);
      b.sfx('skull_impact', 1, target.x, 0.8);
    },
    // the comet carries it on past the target, and dies down
    away: { way: 0, far: 34 },
    leave: (i) => pbMtHold(user, 'FireRoll', i < 5 ? 7 : i < 9 ? 8 : 9),
    after: (dealt) => pbTfRecoil(b, user, dealt),
  });
  yield* pbBzLands(user, 18);
}

/* ------------------------------------------------------------------------------------------------------------ Fire Punch */

function* pbBzFirePunch(b, user, target, move, helpers) {
  const k = pbBzSize(user);
  yield* pbTfRush(b, user, target, move, helpers, {
    drawnWith: pbBzVisual,
    visual: { pbFlame: 'fire' },
    runs: true,
    gather: 20,
    // its fist goes up, and fire winds itself up round it
    stand: (i) => {
      if (i === 0) {
        b.sfx('ag31pa_mfp_ignite', 0.9, user.x);
        pbBzFireOf(b, user, 'ring.fire', 'FistRaise', 2, { life: 20 });
      }
      pbMtHold(user, 'FistRaise', i < 2 ? 0 : i < 4 ? 1 : i < 6 ? 2 : Math.min(7, 3 + Math.floor((i - 6) / 3)));
      pbLmInflow(b, user.pt('rh'), PB_FIRE_EMBERS, { near: 10, far: 26, size: [1, PB_FLAME_SPARK] });
    },
    rush: { speed: 6.2, ticks: 26, turn: 0.3, gap: 2 },
    fly: (i, { facing }) => {
      const isNear = pbLmDistance(user, target) < user.radius + target.radius + 20;
      if (isNear) pbMtHold(user, 'StraightPunch', 3);
      else pbBzRuns(user, i);
      if (i === 0) b.sfx('ag31pa_mfp_whoosh', 0.8, user.x);
      pbTfPuffs(b, user.pt('rh'), facing + Math.PI, 2, { speed: 1.2, spread: 3, size: [1.8, 3.2] });
    },
    behind: () => {},
    over: (ctx, t, fx, { power }) => user.anim !== 'StraightPunch' && pbTfDrawFuel(ctx, user.pt('rh'), k * 8.5 * power * (1 + 0.08 * Math.sin(t))),
    blow: { kb: 5, launch: 1.6, hitstop: 13, shake: 1, punch: 0.24, fx: 'fire', burst: false, impact: true, status: { s: 'brn', p: 0.1 } },
    strike: ({ facing }) => {
      pbMtHold(user, 'StraightPunch', 4);
      pbBzBurst(b, 'swirl.fire', pbLmBody(target), { k: k * 1.3, ticks: 4, grow: 0.35, ...pbFxToward(facing) });
      pbTfPuffs(b, pbLmBody(target), facing, 8, { speed: 2.8, spread: 10, size: [1.8, 3.2], life: [12, 22] });
      helpers.slam(b, target.x, target.y, 0.8, { ang: facing, sfx: false, ringCol: '#ffd9a0' });
      b.flash([255, 210, 150], 0.12, 3);
      b.decals.scorch(target.x, target.y, 7);
      b.sfx('ag31pa_mfp_hit', 1, target.x);
      b.sfx('hit_heavy', 0.6, target.x, 0.9);
    },
    away: { way: Math.PI, far: 8 },
    leave: (i) => pbMtHold(user, 'StraightPunch', 5 + Math.floor(i / 2.4)),
    after: () => {},
  });
}

/* ---------------------------------------------------------------------------------------------------------- Flame Charge */

function* pbBzFlameCharge(b, user, target, move, helpers) {
  const k = pbBzSize(user);
  /** Its shape in white fire, in place of it; it leans no further than a runner does. */
  const drawShape = (ctx, t, { shape }, { power, facing }) => {
    const { flip, angle } = pbFxToward(facing);
    pbFxPieceAt(ctx, pbFxFrame(shape.fire, t, 3), { x: user.x, y: user.y - user.z + 1 }, k * 1.05, { flip, angle: Math.max(-0.35, Math.min(0.35, angle)), alpha: power });
  };
  const charge = pbTfRush(b, user, target, move, helpers, {
    drawnWith: pbBzVisual,
    visual: { pbFlame: 'fire' },
    runs: true,
    gather: 24,
    stand: (i) => {
      if (i === 0) {
        b.sfx('flame_start', 0.7, user.x, 0.9);
        b.sfx('fire_charge', 0.5, user.x, 0.85);
      }
      pbMtHold(user, 'FistsCharge', 2 + (Math.floor(i / 5) % 4));
      pbLmInflow(b, pbTfMiddle(user), PB_FIRE_EMBERS, { near: 18, far: 36, size: [1, PB_FLAME_SPARK] });
      if (i > 12 && i % 3 === 0) pbMtRim(user, [255, 236, 170]);
    },
    rush: { speed: 6.5, ticks: 34, turn: 0.2, gap: 2 },
    fly: (i, { facing }) => {
      user.alpha = 0;
      pbBzRuns(user, i);
      const at = pbTfMiddle(user);
      pbTfPuffs(b, { x: at.x - Math.cos(facing) * 14 * k, y: at.y - Math.sin(facing) * 14 * k }, facing + Math.PI, 2, { spread: 9, layer: 'ground' });
      if (i % 2) return;
      b.decals.scorch(user.x, user.y + 1, 2.4);
      pbTfGroundFire(b, user.x, user.y, k * 0.8);
    },
    behind: (ctx, t, fx, { power, isFlying }) => pbTfDrawFuel(ctx, pbTfMiddle(user), k * (isFlying ? 20 : 4 + 18 * power)),
    over: (ctx, t, fx, state) => state.isFlying && drawShape(ctx, t, fx, state),
    blow: { kb: 4.5, hitstop: 11, shake: 0.85, punch: 0.16, fx: 'fire' },
    strike: ({ facing }) => {
      pbBzStrikes(b, target, facing);
      helpers.slam(b, target.x, target.y, 0.95, { ang: facing, sfx: false, ringCol: '#ffd9a0' });
    },
    // (it comes out of the fire again as that burns out)
    leave: (i) => {
      user.alpha = Math.min(1, i / 5);
      pbMtHold(user, 'Vault', 4 + Math.min(5, Math.floor(i / 2)));
    },
    after: () => pbFkChargeSpeeds(b, user),
  });
  try {
    yield* charge;
  } finally {
    user.alpha = 1;
  }
}

/* ------------------------------------------------------------------------------------------------------------ Heat Crash */

function* pbBzHeatCrash(b, user, target, move, { clash, glow, slam, dust }) {
  const k = pbBzSize(user), GATHER = 36, LEAP = 26, HIGH = 46, fire = { power: 0, isBall: false };
  let facing = pbLmAngle(user, target);
  const visuals = ['depth', 'top'].map((layer) =>
    pbBzVisual(b, {
      layer,
      y: () => user.y - 0.5,
      pbFlame: 'fire',
      draw: (ctx, t, age, { roll }) => {
        if (fire.power <= 0.02 || user.hidden) return;
        const at = pbTfMiddle(user), isOver = layer === 'top';
        if (!isOver) {
          glow(ctx, at.x, at.y, 46 * k * fire.power, PB_FIRE_GLOW, 0.5);
          pbTfDrawFuel(ctx, at, k * (fire.isBall ? 26 : 5 + 20 * fire.power));
        }
        if (!isOver) return;
        if (fire.isBall) pbFxPieceAt(ctx, roll.ball[0], at, k * 1.1, { flip: t % 6 < 3 });
        else if (user.z > 6) pbFxPieceAt(ctx, pbFxFrame(roll.round, t, 3), at, k * 1.1, { angle: t * 0.4, flip: Math.cos(facing) < 0 });
      },
    }),
  );
  let dealt = 0;
  try {
    // It heats up...
    b.sfx('lm17_heat_flare', 0.9, user.x);
    b.sfx('fire_charge', 0.6, user.x, 0.6);
    b.threat(user, target, 'dash');
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.25);
      pbMtHold(user, 'FistsCharge', i < GATHER - 6 ? 2 + (Math.floor(i / 5) % 4) : 6);
      fire.power = pbLmChargeGrowth(i, GATHER);
      pbLmInflow(b, pbTfMiddle(user), PB_FIRE_EMBERS, { near: 18, far: 40, size: [1, PB_FLAME_SPARK] });
      if (i % 9 === 4) b.decals.scorch(user.x, user.y, 9);
      b.shakeAdd(0.012 * fire.power);
      yield;
    }
    // ... leaps, curls up into a ball of fire, and falls on where the target stood.
    const from = { x: user.x, y: user.y }, to = { x: target.x, y: target.y };
    Object.assign(user, { scripted: true, melee: true, ghost: true });
    b.sfx('og11_stomp', 0.8, user.x, 0.8);
    dust(b, user.x, user.y, 6, 1.2);
    for (let i = 1; i <= LEAP; i++) {
      const u = i / LEAP;
      Object.assign(user, { x: pbLmLerp(from.x, to.x, u), y: pbLmLerp(from.y, to.y, u), z: HIGH * Math.sin(Math.PI * u), kvx: 0, kvy: 0 });
      pbMtHold(user, 'FireRoll', fire.isBall ? 5 : 2 + (Math.floor(i / 2) % 3));
      if (!fire.isBall && u > 0.45) {
        fire.isBall = true;
        b.sfx('flame_start', 0.8, user.x, 0.7);
      }
      pbTfPuffs(b, pbTfMiddle(user), -Math.PI / 2, 2, { speed: 1.4, spread: 12 });
      yield;
    }
    user.z = 0;
    user.scripted = false;
    fire.isBall = false;
    fire.power = 0;
    pbLsHold(user, 'Landing', 0);
    const at = { x: user.x, y: user.y + 1 };
    if (pbLmCanHit(target) && pbLmDistance(user, target) < user.radius + target.radius + 16) {
      if (target.melee && target.action) clash(b, user, target);
      else dealt = b.hit(user, target, move, { frac: 1, kb: 7, kbAng: pbLmAngle(user, target), hitstop: 18, shake: 1.5, punch: 0.4, fx: 'fire', burst: false, impact: true, launch: 3, light: 0.3, status: { s: 'brn', p: 0.1 } }) || 0;
    } else b.miss(target, move);
    // The fire bursts out of the ground all round it.
    if (dealt) pbBzStrikes(b, target, facing, 1.1);
    pbTfGroundWave(b, at, 'red', user.scale * 1.3);
    for (const [x, y, size] of [[-20, -4, 1], [20, -4, 1], [-10, 5, 0.75], [11, 6, 0.75]]) pbBzErupts(b, at.x + x * k, at.y + y * k, k * size, { flip: x < 0, ticks: size < 1 ? 4 : 5 });
    slam(b, at.x, at.y, 1.6, { sfx: false, ringCol: '#ffb070', chunks: 10 });
    b.flash([255, 200, 140], 0.2, 6);
    b.decals.crater(at.x, at.y, 16);
    b.decals.scorch(at.x, at.y, 24);
    b.fireAt(at.x, at.y, 14);
    b.sfx('lm17pb_magma_land', 1, at.x);
    b.sfx('explosion', 0.5, at.x, 0.7);
    b.sfx('og11_quake_sub', 0.9, at.x);
    user.melee = false;
    yield* pbBzLands(user, 32);
  } finally {
    for (const visual of visuals) visual.dead = true;
    Object.assign(user, { scripted: false, ghost: false, melee: false, freezeFrame: null });
  }
}
