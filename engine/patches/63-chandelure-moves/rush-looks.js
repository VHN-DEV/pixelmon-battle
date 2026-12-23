// Engine patch 63-chandelure-moves: the moves Chandelure strikes with by flying into the target (what each shows: prelude.js), on the rush
// of patch 55 (pbTfRush). Each keeps its move's own rules: the reach, the damage, the recoil, the burn, the stat that rises, the clash of
// two who rush at each other.

/** Arms first, its flame streaming behind, it turns over and over like a drill the way `way` points. */
function pbChDrills(f, i, way) {
  pbLsHold(f, 'DrillRush', 1 + (Math.floor(i / 2) % 9));
  pbTfLean(f, way);
}

/** The air it drills through: curling off it, and `isFast` bowing before it. (Over its fire, that would hide it.) */
function pbChDrawAir(ctx, { curls, bow }, f, way, t, isFast) {
  const k = f.scale, at = pbTfMiddle(f), how = pbFxToward(way), ahead = (far) => ({ x: at.x + Math.cos(way) * far * k, y: at.y + Math.sin(way) * far * k });
  pbFlameOver(ctx, (over) => {
    pbFxPieceAt(over, pbFxFrame(curls.air, t, 2), ahead(12), k, { ...how, alpha: 0.75 });
    if (isFast) pbFxPieceAt(over, bow.air[0], ahead(24 + 2 * Math.sin(t)), k, { ...how, alpha: 0.85 });
  });
}

/** Its fire as it rushes: from its body back along its way, `size` times as wide as it. */
function pbChDrawMeteor(ctx, fire, f, way, size, t) {
  const at = pbTfMiddle(f), r = f.radius * size;
  for (let n = 0; n < 4; n++) {
    const back = r * n * (0.75 + 0.05 * Math.sin(t * 0.9 + n));
    pbChDrawFuel(ctx, fire, { x: at.x - Math.cos(way) * back, y: at.y - Math.sin(way) * back }, r * (1 - 0.2 * n), way, 1.25);
  }
}

/* ---------------------------------------------------------------------------------------------------------- Flame Charge */

function* pbChFlameCharge(b, user, target, move, helpers) {
  const e = pbFkSize(user), fire = pbChFire(user);
  yield* pbTfRush(b, user, target, move, helpers, {
    drawnWith: fire.visual,
    visual: { pbFlame: fire.flame },
    gather: 24,
    stand: (i, { facing }) => {
      if (i === 0) {
        b.sfx('flame_start', 0.7, user.x, 0.85);
        b.sfx('fire_charge', 0.5, user.x, 0.8);
      }
      // it draws back, tips over, and begins to turn
      if (i < 10) pbLsHold(user, 'RiseUp', Math.min(2, Math.floor(i / 3)));
      else pbChDrills(user, i, facing);
      pbLmInflow(b, pbTfMiddle(user), fire.stops, { near: 16, far: 34, size: [1, PB_FLAME_SPARK] });
    },
    rush: { speed: 6.5, ticks: 34, turn: 0.2, gap: 2 },
    fly: (i, { facing }) => {
      pbChDrills(user, i, facing);
      // what it flies over catches fire
      if (i % 2) return;
      b.decals.scorch(user.x, user.y + 1, 2.4);
      const at = { x: user.x, y: user.y + 2 };
      fire.visual(b, { layer: 'depth', y: () => at.y, owner: 'arena', pbFlame: fire.flame, life: 26, draw: (ctx, t, age, { wave }) => pbFxFireAt(ctx, pbFxFrame(wave.ground, t + at.x, 5), at, e * 0.45, { alpha: (3 * (26 - age)) / 26 }) });
    },
    behind: (ctx, t, fx, { power, facing, isFlying }) => {
      if (isFlying) pbChDrawMeteor(ctx, fire, user, facing, 1.1 * power, t);
      else pbChDrawFuel(ctx, fire, pbTfMiddle(user), user.radius * (0.4 + 0.7 * power));
    },
    over: (ctx, t, fx, { facing, isFlying, power }) => isFlying && power > 0.7 && pbChDrawAir(ctx, fx, user, facing, t, false),
    blow: { kb: 4.5, hitstop: 11, shake: 0.85, punch: 0.16, fx: 'fire', burst: false },
    strike: ({ facing }) => {
      const at = pbLmBody(target);
      fire.burst(b, 'round.fire', at, { k: e * 1.3, ticks: 3, grow: 0.4 });
      pbChPuffs(b, fire, at, facing, 14, { speed: 2, spread: 12, life: [16, 28] });
      helpers.slam(b, target.x, target.y, 0.95, { ang: facing, sfx: false, ringCol: fire.ring });
      b.decals.scorch(target.x, target.y, 9);
      b.sfx('hit_heavy', 0.6, target.x, 1.1);
      b.sfx('flame_start', 0.5, target.x, 1.1);
    },
    leave: (i) => {
      user.tilt = 0;
      pbLsHold(user, 'RiseUp', i < 6 ? 3 : 4);
    },
    after: () => {
      if (user.fainted) return;
      b.changeStage(user, 'spe', 1);
      pbLmSay(b, user, 'SPEED ROSE!', '#ffb36b');
      b.sfx('fire_charge', 0.5, user.x, 1.1);
      pbLmSparks(b, pbTfMiddle(user), fire.stops, 10, [1, 2.4]);
    },
  });
}

/* ----------------------------------------------------------------------------------------------------------- Flare Blitz */

function* pbChFlareBlitz(b, user, target, move, helpers) {
  const e = pbFkSize(user), fire = pbChFire(user);
  yield* pbTfRush(b, user, target, move, helpers, {
    drawnWith: fire.visual,
    visual: { pbFlame: fire.flame },
    gather: 24,
    stand: (i, { facing, power }) => {
      if (i === 0) {
        b.sfx('fire_charge', 0.9, user.x, 1);
        b.sfx('flame_start', 0.5, user.x, 1.3);
      }
      // its flame flares up as high as it can, and it goes over into its roll
      if (i < 14) pbLsHold(user, 'CrownBurst', i < 7 ? 0 : 1);
      else pbChDrills(user, i, facing);
      pbLmInflow(b, pbTfMiddle(user), fire.stops, { near: 18, far: 40, size: [1, PB_FLAME_SPARK] });
      b.dimT = 0.25 * power;
    },
    rush: { speed: 8, ticks: 44, turn: 0.22, gap: 4 },
    fly: (i, { facing }) => {
      pbChDrills(user, i, facing);
      pbChPuffs(b, fire, pbTfMiddle(user), facing + Math.PI, 2, { speed: 3, spread: 12, size: [2, 3.6] });
      if (i % 2 === 0) b.decals.scorch(user.x, user.y + 1, 3);
    },
    behind: (ctx, t, fx, { power, facing, isFlying }) => {
      if (isFlying) pbChDrawMeteor(ctx, fire, user, facing, 1.9 * power, t);
      else pbChDrawFuel(ctx, fire, pbTfMiddle(user), user.radius * (0.5 + 1.3 * power));
    },
    over: (ctx, t, fx, { facing, isFlying, power }) => isFlying && power > 0.7 && pbChDrawAir(ctx, fx, user, facing, t, true),
    blow: { kb: 6.5, hitstop: 16, shake: 1.1, punch: 0.25, fx: 'fire', burst: false, launch: 3, status: { s: 'brn', p: 0.1 } },
    strike: ({ facing }) => {
      const { x, y } = target;
      pbChPlume(b, fire, x, y, e * 0.8);
      fire.burst(b, 'round.fire', pbLmBody(target), { k: e * 1.8, ticks: 3, grow: 0.6 });
      pbChPuffs(b, fire, pbLmBody(target), facing, 12, { speed: 2.4, spread: 14, size: [3, 5], life: [16, 30] });
      helpers.slam(b, x, y, 1.5, { ang: facing, sfx: false, ringCol: fire.ring });
      pbLmBurst(b, target, { stops: fire.stops, count: 20, ring: 70, speed: [1.5, 5], size: [1.2, 1.6], shape: 'px' });
      b.flash(fire.light, 0.3, 7);
      b.decals.scorch(x, y + 1, 18);
      b.sfx('explosion', 0.9, x);
      b.sfx('skull_impact', 0.9, x, 0.8);
    },
    leave: (i) => {
      user.tilt = 0;
      pbLsHold(user, 'BackToss', Math.min(4, 1 + Math.floor(i / 3)));
    },
    after: (dealt) => pbTfRecoil(b, user, dealt),
  });
}

/* ---------------------------------------------------------------------------------------------------------- Temper Flare */

function* pbChTemperFlare(b, user, target, move, { slam }) {
  const e = pbFkSize(user), fire = pbChFire(user), STAMP = 13, isFurious = !!(b.rk ? user.rkPrevFailed : user.gf55tuskMiss), stamps = isFurious ? 4 : 3, much = isFurious ? 1.35 : 1;
  const { heatRgb, heatTint } = user;
  let hasLanded = false;
  if (isFurious) pbLmSay(b, user, "IT'S FURIOUS! DOUBLE POWER!", '#ffa04a');
  try {
    yield* pbTfRush(b, user, target, move, {}, {
      drawnWith: fire.visual,
      visual: { pbFlame: fire.flame },
      gather: STAMP * stamps,
      // it climbs on its arms and stamps, harder and redder each time: fire shoots up on both sides of it
      stand: (i, { power }) => {
        const now = i % STAMP, n = Math.floor(i / STAMP);
        user.scripted = true;
        if (i < 6) pbLsHold(user, 'ArmStand', Math.floor(i / 3));
        else pbLsHold(user, 'ArmStand', now < 2 ? 4 : now < 4 ? 3 : 2);
        user.z = Math.max(0, i < 6 ? 0 : 3.5 * Math.sin((Math.PI * Math.min(now, 5)) / 5)); // (it hops, and comes down on them)
        Object.assign(user, { heatRgb: [255, 60, 40], heatTint: 0.5 * power });
        if (now !== 5) return;
        for (const side of [-1, 1]) pbChSpikes(b, fire, user.x + side * 13 * user.scale, user.y, e * much * (0.55 + 0.12 * n), { flip: side < 0, isBehind: true });
        pbChPuffs(b, fire, user, -Math.PI / 2, 4, { speed: 1.2, spread: 9, layer: 'ground' });
        b.decals.scorch(user.x, user.y + 1, 4);
        b.shakeAdd(0.25 * much);
        b.sfx('gf55mf_t_fire_stomp', 0.9, user.x, 1.1 + n * 0.05);
        if (n === 0) b.sfx('gf55mf_t_ignite', 0.8, user.x, 0.9);
      },
      rush: { speed: 4.7, ticks: 36, turn: 0.16, gap: 4 },
      fly: (i, { facing }) => {
        if (i < 4) pbLsHold(user, 'ArmStand', 5);
        else pbChDrills(user, i, facing);
        if (i === 0) b.sfx('gf55mf_t_rush', 0.9, user.x, 1.1);
        pbChPuffs(b, fire, pbTfMiddle(user), facing + Math.PI, 2, { spread: 7, life: [6, 11], layer: 'ground' });
        if (i % 2 === 0) b.decals.scorch(user.x, user.y + 1, 2);
      },
      behind: (ctx, t, fx, { power, facing, isFlying }) => {
        if (isFlying) pbChDrawMeteor(ctx, fire, user, facing, 1.3 * much * power, t);
        else pbChDrawFuel(ctx, fire, pbTfMiddle(user), user.radius * 0.75 * much * power);
      },
      blow: { frac: isFurious ? 2 : 1, kb: isFurious ? 4.6 : 4, hitstop: isFurious ? 20 : 15, shake: 1.2 * much, punch: 0.3, fx: 'fire', burst: false, launch: 4.5 },
      // a pillar of fire breaks out of the ground under the target
      strike: ({ facing }) => {
        const { x, y } = target;
        hasLanded = true;
        pbChPlume(b, fire, x, y, e * 0.62 * much);
        for (const side of [-1, 1]) pbChSpikes(b, fire, x + side * target.radius, y, e * much, { flip: side < 0 });
        pbChPuffs(b, fire, pbLmBody(target), -Math.PI / 2, 14, { speed: 2, spread: 12, life: [16, 28] });
        slam(b, x, y, 1.2 * much, { ang: facing, sfx: false, ringCol: fire.ring });
        b.flash(fire.light, 0.25 * much, 6);
        b.decals.scorch(x, y + 1, 12);
        b.sfx('gf55mf_t_fire_hit', 1, x, isFurious ? 0.9 : 1);
      },
      leave: (i) => {
        user.tilt = 0;
        user.heatTint = 0.5 * (1 - i / 11);
        pbLsHold(user, 'RiseUp', i < 6 ? 3 : 4);
      },
      after: () => {},
    });
  } finally {
    Object.assign(user, { heatRgb, heatTint });
    user.gf55tuskMiss = !hasLanded; // (its next one is furious, outside ranked battles)
  }
}
