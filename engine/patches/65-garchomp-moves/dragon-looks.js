// Engine patch 65-garchomp-moves: Garchomp's dragon moves (what each shows: prelude.js). Each keeps its move's own rules: the reach, the
// damage, the target's flinching, the user's confusion, and the clash of two who rush at each other.

/* ----------------------------------------------------------------------------------------------------------- Dragon Claw */

/** The light of its claws flying on from `at` the way `way` points, two bolts of it. */
function pbGcBolts(b, at, way, k) {
  const LIFE = 18;
  pbGcVisual(b, {
    layer: 'top',
    owner: 'arena',
    life: LIFE,
    draw: (ctx, t, age, { bolt }) => {
      for (const side of [-1, 1]) {
        const a = way + side * 0.2, far = 10 + 5.5 * age * k;
        pbFxPieceAt(ctx, pbFxFrame(bolt.flying, age + side, 2), { x: at.x + Math.cos(a) * far, y: at.y + Math.sin(a) * far }, k * 1.3, { ...pbFxToward(a), alpha: (LIFE - age) / 8 });
      }
    },
  });
}

function* pbGcDragonClaw(b, user, target, move, { clash, glow }) {
  const k = pbGcSize(user), GATHER = 20, aim = { facing: pbLmAngle(user, target) }, light = { power: 0 };
  const BLOWS = [
    { frames: [1, 2, 3], hit: { frac: 0.45, kb: 1, hitstop: 8, shake: 0.6, punch: 0.14 } },
    { frames: [3, 4, 5], hit: { frac: 0.55, kb: 3.6, hitstop: 15, shake: 1.1, punch: 0.24 } },
  ];
  const visual = pbGcVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, { bolt }) => {
      if (light.power <= 0.02 || user.hidden) return;
      // the light streams back off the claw
      const claw = user.pt('rh'), { flip, angle } = pbFxToward(aim.facing);
      glow(ctx, claw.x, claw.y, 30 * k * light.power, [70, 255, 206], 0.55 * light.power);
      pbFxPieceAt(ctx, pbFxFrame(bolt.flying, t, 2), claw, k * (0.5 + 0.5 * light.power), { flip, angle, alpha: 0.85 * light.power });
      if (light.power > 0.9) pbDrawGlint(ctx, claw.x, claw.y, (9 + 3 * Math.sin(t * 0.8)) * k, PB_GC_CUT.claw);
    },
  });
  let dealt = 0;
  try {
    // Its claws are held out from it, light gathering on them...
    b.sfx('vr44b_dclaw', 0.85, user.x, 1);
    for (let i = 0; i < GATHER; i++) {
      aim.facing = pbLmTurnTo(user, target, aim.facing, 0.3);
      pbMtHold(user, 'DragonClaws', i < 4 ? 0 : 1);
      light.power = pbLmChargeGrowth(i, GATHER);
      pbLmInflow(b, user.pt('rh'), PB_GC_STOPS.claw, { near: 10, far: 26, size: [1, 2.2] });
      b.dimT = 0.28 * light.power;
      yield;
    }
    // ... it runs in...
    if (!pbLmCanHit(target)) return;
    b.threat(user, target, 'dash');
    b.sfx('vr44b_jet', 0.9, user.x, 1);
    user.melee = true;
    const hasReached = yield* pbLmChargeAt(b, user, target, aim, {
      speed: 7,
      ticks: 20,
      gap: 2,
      onStep: (i) => {
        pbGcRuns(user, i);
        if (i % 2 === 0) user.afterimage([90, 255, 214], 8, { tintA: 0.55, alpha0: 0.35 });
      },
    });
    if (hasReached && target.melee && target.action) return clash(b, user, target);
    // ... and cuts, down and up again.
    if (hasReached)
      for (const [n, { frames, hit }] of BLOWS.entries()) {
        if (!pbLmCanHit(target)) break;
        aim.facing = pbLmTurnTo(user, target, aim.facing, 1);
        for (let i = 0; i < 4; i++) {
          pbMtHold(user, 'DragonClaws', frames[0]);
          yield;
        }
        b.sfx('vr44b_swish', 0.8, user.x, n ? 0.85 : 1);
        pbMtHold(user, 'DragonClaws', frames[1]);
        const at = pbLmBody(target), blow = pbLmDistance(user, target) < user.radius + target.radius + 22 ? b.hit(user, target, move, { ...hit, kbAng: aim.facing, fx: 'dragon', burst: false, impact: true, light: 0.3 }) || 0 : 0;
        dealt += blow;
        pbGcSlash(b, at, aim.facing, Math.max(24 * user.scale, target.bodyH * 0.75), PB_GC_CUT.claw, n > 0);
        if (blow) {
          pbLmSparks(b, at, PB_GC_STOPS.claw, n ? 14 : 8, [1.6, 4.6]);
          b.sfx(n ? 'vr44b_claw_big' : 'vr44b_claw_hit', 1, target.x, 1);
          if (n) {
            pbStrikeBurst(b, at.x, at.y, Math.max(26, target.bodyH * 0.9), PB_GC_CUT.claw);
            b.flash([190, 255, 236], 0.12, 3);
          }
        }
        if (n) pbGcBolts(b, at, aim.facing, k);
        for (let i = 0; i < 6; i++) {
          if (i === 3) pbMtHold(user, 'DragonClaws', frames[2]);
          yield;
        }
      }
    if (!dealt) b.miss(target, move);
    user.melee = false;
    for (let i = 0; i < 14; i++) {
      pbMtHold(user, 'DragonClaws', i < 3 ? 6 : Math.min(10, 7 + Math.floor((i - 3) / 3)));
      light.power = Math.max(0, 1 - i / 8);
      if (i < 8) pbLmStep(b, user, aim.facing + Math.PI, 1.6);
      yield;
    }
    pbTfRest(user);
  } finally {
    visual.dead = true;
    Object.assign(user, { melee: false, freezeFrame: null });
  }
}

/* ----------------------------------------------------------------------------------------------------------- Dragon Rush */

/** A ring of air that it has broken through at `at`, going the way `way` points: it opens and is left behind. */
function pbGcRing(b, at, way, k) {
  const LIFE = 18;
  pbGcVisual(b, {
    layer: 'top',
    owner: 'arena',
    life: LIFE,
    draw: (ctx, t, age, { ring }) => pbFxPieceAt(ctx, pbFxOnce(ring.rush, age / LIFE), at, k * (0.9 + (0.5 * age) / LIFE), { ...pbFxToward(way), alpha: (1.4 * (LIFE - age)) / LIFE }),
  });
}

function* pbGcDragonRush(b, user, target, move, helpers) {
  const k = pbGcSize(user), GATHER = 28, LEAPS = 22, shape = { size: 0, isGone: false };
  /** Where the dragon is drawn round it. */
  const drawDragon = (ctx, t, { dragon }, at, way, size, alpha) => pbFxPieceAt(ctx, pbFxFrame(dragon.rush, t, 3), at, size, { ...pbFxToward(way), alpha });
  yield* pbTfRush(b, user, target, move, helpers, {
    drawnWith: pbGcVisual,
    visual: {},
    sounds: ['dash', 'hyper_loop'],
    gather: GATHER,
    // it winds its wings round itself, and leaps into the dive
    stand: (i, { power }) => {
      if (i === 0) {
        b.sfx('dragon_charge', 0.9, user.x, 0.9);
        b.sfx('roar', 0.6, user.x, 0.8);
      }
      pbMtHold(user, 'RushSpin', i < 5 ? 0 : i < LEAPS ? 1 + (Math.floor(i / 3) % 2) : 3);
      if (i >= LEAPS) {
        user.scripted = true;
        user.z += 2;
      } else if (i % 3 === 0 && i > 8) pbMtRim(user, [120, 220, 255]);
      pbLmInflow(b, pbTfMiddle(user), PB_GC_STOPS.dragon, { near: 22, far: 46, size: [1.2, 2.6] });
      b.dimT = Math.max(b.dimT || 0, 0.25 * power);
    },
    rush: { speed: 8.5, ticks: 40, turn: 0.12, gap: 4 },
    fly: (i, { facing }) => {
      pbMtHold(user, 'RushDive', Math.floor(i / 2) % 2);
      pbTfLean(user, facing);
      shape.size = Math.min(1, (i + 2) / 7);
      const at = pbTfMiddle(user);
      if (i % 6 === 1) pbGcRing(b, at, facing, k * 1.15);
      if (i % 2 === 0) user.afterimage([110, 200, 255], 9, { tintA: 0.7, alpha0: 0.35 });
      for (const side of [-1, 1]) b.fx.add({ x: at.x - Math.cos(facing) * 30 * k - Math.sin(facing) * side * 14 * k, y: at.y - Math.sin(facing) * 30 * k + Math.cos(facing) * side * 14 * k, vx: -Math.cos(facing) * 2, vy: -Math.sin(facing) * 1.6, life: 16, size: 2.6, size1: 0.4, stops: PB_GC_STOPS.dragon, shape: 'px', glow: 1 });
      if (i % 4 === 0) helpers.dust(b, user.x, user.y, 1, 1.1);
    },
    behind: (ctx, t, fx, { power, isFlying }) => {
      const at = pbTfMiddle(user);
      helpers.glow(ctx, at.x, at.y, k * (isFlying ? 90 : 60) * power, [90, 170, 255], 0.5);
    },
    over: (ctx, t, fx, { power, isFlying, facing }) => isFlying && !shape.isGone && drawDragon(ctx, t, fx, pbTfMiddle(user), facing, k * 1.05 * shape.size, power),
    blow: { kb: 6, hitstop: 14, shake: 1, punch: 0.25, fx: 'dragon', launch: 2.5, flinch: 0.2, burst: false, impact: true },
    strike: ({ facing }) => {
      const from = pbTfMiddle(user), at = pbLmBody(target), LIFE = 20, size = Math.max(26, target.bodyH);
      // the dragon goes on through the target, and is gone
      shape.isGone = true;
      pbGcVisual(b, { layer: 'top', owner: 'arena', life: LIFE, draw: (ctx, t, age, fx) => drawDragon(ctx, t, fx, { x: from.x + Math.cos(facing) * age * 5 * k, y: from.y + Math.sin(facing) * age * 5 * k }, facing, k * (1.05 + 0.025 * age), 1 - age / LIFE) });
      pbStrikeBurst(b, at.x, at.y, size * 1.3, PB_GC_CUT.dragon, { spikes: 9 });
      pbLmBurst(b, target, { stops: PB_GC_STOPS.dragon, count: 26, ring: 64, speed: [1.5, 5], size: [1.6, 3], shape: 'px' });
      helpers.slam(b, target.x, target.y, 1.3, { ang: facing, sfx: false, ringCol: '#bfe9ff' });
      b.flash([190, 232, 255], 0.28, 6);
      b.sfx('skull_impact', 1, target.x, 0.8);
      b.sfx('roar', 0.5, user.x, 1);
    },
    away: { way: Math.PI, far: 20 },
    leave: (i) => {
      user.tilt = 0;
      pbMtHold(user, 'RushEnd', Math.min(2, Math.floor(i / 4)));
    },
    after: () => {},
  });
  yield* pbGcLands(user, 14);
}

/* --------------------------------------------------------------------------------------------------------------- Outrage */

function* pbGcOutrage(b, user, target, move, { clash, glow, confuse, slam }) {
  const k = pbGcSize(user), GATHER = 38, blows = b.rng.int(3, 5), rage = { power: 0 }, aim = { facing: pbLmAngle(user, target) }, sound = `rage${user.side}`;
  const embers = (count, speed) => {
    const at = pbTfMiddle(user), rng = b.vrng;
    for (let n = 0; n < count; n++) b.fx.add({ x: at.x + rng.range(-16, 16) * k, y: at.y + rng.range(-14, 18) * k, vx: rng.range(-0.5, 0.5), vy: -rng.range(0.6, 1.6) * speed, life: rng.int(12, 24), size: rng.range(1.6, 3.4), size1: 0.4, stops: PB_GC_STOPS.rage, shape: 'px', glow: 1 });
  };
  const visuals = [
    pbGcVisual(b, {
      layer: 'depth',
      y: () => user.y - 0.6,
      draw: (ctx, t) => {
        if (rage.power <= 0.02 || user.hidden) return;
        const at = pbTfMiddle(user), beat = 1 + 0.1 * Math.sin(t * 0.7);
        glow(ctx, at.x, at.y, 66 * k * rage.power * beat, [108, 54, 242], 0.5);
        glow(ctx, at.x, at.y, 44 * k * rage.power * beat, [255, 40, 60], 0.65);
      },
    }),
    // its eyes burn
    pbGcVisual(b, { layer: 'top', draw: (ctx) => user.anim === 'Bellow' && !user.hidden && glow(ctx, user.pt('head').x, user.pt('head').y, 11 * k * rage.power, [255, 40, 40], 0.9) }),
  ];
  let landed = 0;
  try {
    // It roars, and rage flares up round it...
    b.sfx('roar', 1, user.x, 0.7);
    b.loopStart(sound, 'flame_loop', 0.45, user.x);
    b.shakeAdd(0.6);
    b.flash([255, 70, 60], 0.22, 6);
    for (let i = 0; i < GATHER; i++) {
      aim.facing = pbLmTurnTo(user, target, aim.facing, 0.2);
      pbMtHold(user, 'Bellow', i < 12 ? Math.floor(i / 3) : 4 + (Math.floor(i / 3) % 4));
      rage.power = pbLmChargeGrowth(i, GATHER);
      embers(1 + Math.round(2 * rage.power), 1);
      if (i % 12 === 11) b.fx.add({ x: user.x, y: user.y, life: 20, size: 6, size1: 46, stops: PB_GC_STOPS.rage, shape: 'ring', layer: 'ground', width: 3 });
      b.shakeAdd(0.035);
      b.dimT = Math.max(b.dimT || 0, 0.25);
      yield;
    }
    // ... and it is at the target, again and again: turning over with its fin, tearing it upwards.
    for (let n = 0; n < blows && !target.fainted && !b.over; n++) {
      const side = n % 2 ? 1 : -1, isLast = n === blows - 1;
      if (n)
        for (let i = 0; i < 7; i++) {
          pbMtHold(user, 'BackGlide', 0);
          pbLmStep(b, user, aim.facing + Math.PI + side * 0.8, 5);
          embers(1, 0.6);
          yield;
        }
      Object.assign(user, { melee: true, scripted: true });
      b.sfx('og11_dark_whoosh', 0.7, user.x, 0.9 + 0.08 * n);
      aim.facing = pbLmAngle(user, target) + side * 0.5;
      const hasReached = yield* pbLmChargeAt(b, user, target, aim, {
        speed: 8,
        ticks: 34,
        turn: 0.3,
        gap: 0,
        onStep: (i) => {
          if (side < 0) {
            pbMtHold(user, 'RageFlip', 1 + (Math.floor(i / 2) % 8));
            user.z = pbLmLerp(user.z, 7, 0.3);
          } else pbGcRuns(user, i);
          user.afterimage([240, 50, 90], 7, { tintA: 0.7, alpha0: 0.4 });
          embers(2, 0.5);
        },
      });
      if (!hasReached) break;
      if (!n && target.melee && target.action) {
        clash(b, user, target);
        break;
      }
      if (side < 0) pbMtHold(user, 'RageFlip', 3);
      else pbMtHold(user, 'RageWing', 1);
      const at = pbLmBody(target);
      if (b.hit(user, target, move, { frac: (1 / blows) * 1.15, kb: isLast ? 6 : 2.2, kbAng: aim.facing, hitstop: isLast ? 16 : 6, shake: isLast ? 1 : 0.5, punch: isLast ? 0.22 : 0.08, fx: 'dragon', launch: isLast ? 3.5 : 0.8, burst: false, impact: true })) {
        landed++;
        pbGcSlash(b, at, aim.facing, Math.max(26 * user.scale, target.bodyH * 0.8), PB_GC_CUT.rage, side > 0);
        pbLmSparks(b, at, PB_GC_STOPS.rage, isLast ? 18 : 9, [1.6, 4.8]);
        b.sfx(side < 0 ? 'skull_impact' : 'slash', 1, target.x, 0.85 + n * 0.08);
        if (isLast) {
          pbStrikeBurst(b, at.x, at.y, Math.max(28, target.bodyH), PB_GC_CUT.rage);
          slam(b, target.x, target.y, 1.1, { ang: aim.facing, sfx: false, ringCol: '#ffb0b8' });
          b.flash([255, 120, 120], 0.18, 4);
        }
      }
      user.melee = false;
      for (let i = 0; i < (isLast ? 14 : 8); i++) {
        if (side > 0) pbMtHold(user, 'RageWing', Math.min(isLast ? 7 : 4, 1 + Math.floor(i / 2)));
        else pbMtHold(user, 'RageFlip', isLast ? Math.min(11, 8 + Math.floor(i / 3)) : 5 + Math.floor(i / 2));
        user.z = pbLmLerp(user.z, 0, 0.35);
        yield;
      }
      user.z = 0;
      user.scripted = false;
    }
    if (!landed) b.miss(target, move);
    // It is worn out, and does not know what it does.
    b.loopStop(sound);
    b.sfx('steam', 0.5, user.x, 0.8);
    Object.assign(user, { z: 0, scripted: false, melee: false });
    for (let i = 0; i < 24; i++) {
      pbMtHold(user, 'Spent', Math.floor(i / 8) % 2);
      rage.power = Math.max(0, 1 - i / 12);
      if (i === 12) confuse(b, user);
      yield;
    }
    pbTfRest(user);
  } finally {
    for (const visual of visuals) visual.dead = true;
    b.loopStop(sound);
    Object.assign(user, { scripted: false, melee: false, freezeFrame: null });
  }
}
