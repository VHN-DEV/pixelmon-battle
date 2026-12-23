// Engine patch 56-pikachu-moves: the blows Pikachu strikes by running at the target (what each shows: prelude.js). Each keeps its move's
// own rules: the reach, the damage, the recoil, the paralysis, and the clash of two who rush at each other.

/** It runs, the way it faces. */
const pbPkSprint = (user, i) => pbMtHold(user, 'Sprint', Math.floor(i / 2) % 14);

/* ------------------------------------------------------------------------------------------- Volt Tackle and Wild Charge */

/** Lightning so thick that it streams back off fighter `f` like a comet as it runs the way `way` points; `out` (0..1): worn off;
 *  `isVeil`: thin enough to see its body through. */
function pbPkDrawComet(ctx, f, way, t, out, isVeil) {
  const at = pbTfMiddle(f), r = f.bodyH * 0.78, long = r * 3.6, back = { x: -Math.cos(way), y: -Math.sin(way) };
  const heatAt = (dx, dy) => Math.max(pbFireBallHeat(dx, dy, r, back), pbFireStrokeHeat(dx, dy, back.x * long, back.y * long, r * 0.85, r * 0.15, back));
  pbDrawFire(ctx, at.x, at.y, heatAt, long + r, t, back, r * 0.12, out, isVeil ? PB_PK_VEIL : PB_PK_PLASMA);
}

/**
 * It gathers lightning, runs into the target in a blaze of it, and is hurt itself.
 * @param {object} how
 * @param {number} how.gather, how.recoil  ticks; the part of the damage that comes back: one in so many
 * @param {object} how.rush, how.blow  pbTfRush's
 * @param {boolean} [how.isComet]  a comet of it, not the sheet's puffs of electricity
 */
function* pbPkTackle(b, user, target, move, helpers, { gather, recoil, rush, blow, isComet }) {
  const k = user.scale, { glow, slam } = helpers;
  yield* pbTfRush(b, user, target, move, helpers, {
    drawnWith: pbPkVisual,
    runs: true,
    sounds: ['thunder', 'elec_loop'],
    stagger: 18,
    gather,
    stand: (i, { power }) => {
      pbMtHold(user, 'ThunderCall', Math.min(10, Math.floor((i * 11) / gather)));
      pbPkGather(b, user, i, power);
      if (i % 10 === 0) pbPkBurst(b, 'ring.electric', pbTfMiddle(user), { from: 1, k: k * (0.5 + 0.5 * power), ticks: 3, grow: 0.3 });
    },
    rush,
    fly: (i) => {
      pbPkSprint(user, i);
      b.dimT = 0;
      b.decals.scorch(user.x, user.y + 1, 2);
      if (i % 2 === 0) pbLmSparks(b, pbTfMiddle(user), PB_PK_STOPS, 2, [1, 3]);
      if (i % 3 === 0) b.shakeAdd(0.08);
    },
    behind: (ctx, t, fx, { power, facing, isFlying }) => {
      if (!isFlying) return;
      if (isComet) return pbPkDrawComet(ctx, user, facing, t, 1 - power);
      const at = pbTfMiddle(user), back = 46 * k;
      pbFxPieceAt(ctx, pbFxFrame(fx.puff.electric, t, 3), { x: at.x - Math.cos(facing) * back, y: at.y - Math.sin(facing) * back }, k * 1.2, { ...pbFxToward(facing), alpha: power });
    },
    over: (ctx, t, fx, { power, facing, isFlying }) => {
      if (!isFlying) return pbPkDrawCharge(ctx, user, t, power, glow);
      // its body shows through a blaze of it, and bolts sweep back off it
      const at = pbTfMiddle(user), r = user.bodyH, draw = Math.floor(t / 3) * 11;
      glow(ctx, at.x, at.y, r * 1.8, PB_PK_LIGHT, 0.6 * power);
      if (isComet) pbPkDrawComet(ctx, user, facing, t, 1 - power, true);
      else pbPkDrawThreads(ctx, at, r * 0.5, r * 1.3 * power, 5, t, k * 0.8);
      for (const side of [-2, -1, 1, 2]) {
        const n = side + 2, start = facing + side * 0.7, end = facing + Math.PI + side * 0.28, far = r * (1.7 + 1.2 * pbLmNoise(draw + n)) * power;
        pbMtDrawBolt(ctx, { x: at.x + Math.cos(start) * r * 0.85, y: at.y + Math.sin(start) * r * 0.85 }, { x: at.x + Math.cos(end) * far, y: at.y + Math.sin(end) * far }, t, k * 0.9, n, true, PB_PK_THREAD);
      }
    },
    blow: { fx: 'elec', ...blow },
    strike: ({ facing }) => {
      pbPkStrikes(b, target, 1.7);
      slam(b, target.x, target.y, 1.3, { ang: facing, sfx: false, ringCol: '#fff0a0' });
      b.flash([255, 250, 200], 0.3, 6);
      b.decals.scorch(target.x, target.y + 1, 14);
      b.sfx('thunder', 1, target.x);
      b.sfx('skull_impact', 0.6, target.x, 0.9);
    },
    leave: (i) => pbMtHold(user, 'SkullDrill', 16 + Math.min(4, Math.floor(i / 3))),
    after: (dealt) => pbTfRecoil(b, user, dealt, recoil),
  });
}

function* pbPkVoltTackle(b, user, target, move, helpers) {
  yield* pbPkTackle(b, user, target, move, helpers, {
    isComet: true,
    gather: 40,
    recoil: 3,
    rush: { speed: 6.8, ticks: 50, turn: 0.12, gap: 2 },
    blow: { kb: 6.4, hitstop: 14, shake: 1, punch: 0.24, launch: 3, status: { s: 'par', p: 0.15 } },
  });
}

function* pbPkWildCharge(b, user, target, move, helpers) {
  yield* pbPkTackle(b, user, target, move, helpers, {
    gather: 44,
    recoil: 4,
    rush: { speed: 7, ticks: 56, turn: 0.09, gap: 2 },
    blow: { kb: 9.5, hitstop: 22, shake: 1.7, punch: 0.42, launch: 4 },
  });
}

/* ----------------------------------------------------------------------------------------------------------------- Spark */

function* pbPkSpark(b, user, target, move, helpers) {
  const k = user.scale, { glow } = helpers;
  yield* pbTfRush(b, user, target, move, helpers, {
    drawnWith: pbPkVisual,
    runs: true,
    sounds: ['zap', 'elec_loop'],
    gather: 24,
    stand: (i, { power }) => {
      pbMtHold(user, 'DrillSpin', Math.min(4, Math.floor(i / 5)));
      pbPkGather(b, user, i, power);
    },
    rush: { speed: 7, ticks: 36, turn: 0.2, gap: 2 },
    fly: (i) => {
      pbMtHold(user, 'DrillSpin', 5 + (Math.floor(i / 2) % 7));
      user.z = pbLmLerp(user.z, 6, 0.3);
      if (i % 2 === 0) pbLmSparks(b, pbTfMiddle(user), PB_PK_STOPS, 1, [1, 2.5]);
      if (i % 3 === 0) user.afterimage([255, 230, 90], 8);
    },
    behind: () => {},
    over: (ctx, t, fx, { power, isFlying }) => {
      pbPkDrawCharge(ctx, user, t, power, glow);
      // wrapped in the sheet's ring of lightning
      if (isFlying) pbFxPieceAt(ctx, fx.ring.electric[1 + (Math.floor(t / 3) % 2)], pbTfMiddle(user), k * 0.95, { angle: t * 0.3, alpha: power });
    },
    blow: { kb: 2, hitstop: 12, shake: 0.8, punch: 0.2, fx: 'elec', status: { s: 'par', p: 0.3 } },
    strike: () => {
      pbPkStrikes(b, target, 1.2);
      b.flash([255, 250, 200], 0.2, 5);
      b.sfx('thunder', 0.5, target.x, 1.4);
    },
    leave: (i) => pbMtHold(user, 'DrillSpin', 12 + Math.min(5, Math.floor(i / 2))),
    after: () => {},
  });
}

/* ------------------------------------------------------------------------------------------------------------ Skull Bash */

function* pbPkSkullBash(b, user, target, move, helpers) {
  const k = user.scale, { slam, dust } = helpers;
  yield* pbTfRush(b, user, target, move, helpers, {
    drawnWith: pbPkVisual,
    sounds: ['dash', 'wind_loop'],
    stagger: 22,
    gather: 46,
    stand: (i, { power }) => {
      if (i === 0) b.sfx('skull_charge', 0.8, user.x, 1.1);
      // its head drawn in, then it kicks off
      pbMtHold(user, 'SkullDrill', i < 40 ? Math.min(6, Math.floor(i / 6)) : 7 + Math.floor((i - 40) / 3));
      if (i % 11 === 5) b.decals.crack(user.x, user.y + 2, 10, i);
      if (i % 8 === 4) dust(b, user.x, user.y, 3, 0.7);
      pbLmInflow(b, pbTfMiddle(user), PB_TF_STOPS.wind, { near: 14, far: 34 });
      b.shakeAdd(0.012 * power);
    },
    rush: { speed: 7.2, ticks: 26, turn: 0.05, gap: 4 },
    fly: (i, { facing }) => {
      if (i === 0) dust(b, user.x, user.y, 10, 1.6);
      pbMtHold(user, 'SkullDrill', 10 + (Math.floor(i / 2) % 6));
      pbTfLean(user, facing);
      if (i % 2 === 0) user.afterimage([225, 238, 255], 8, { tintA: 0.6, alpha0: 0.4 });
    },
    behind: (ctx, t, fx, { power, facing, isFlying }) => {
      const at = pbTfMiddle(user);
      if (isFlying) for (const side of [-1, 1]) pbDrawStreak(ctx, at.x - Math.sin(facing) * side * 6 * k, at.y + Math.cos(facing) * side * 6 * k, facing, 40 * k * power, 7 * k, PB_STRIKE.steel, t + side * 9);
    },
    over: (ctx, t, fx, { power, facing, isFlying }) => {
      // the air it pushes before its skull
      const at = pbTfMiddle(user);
      if (isFlying) pbDrawBlade(ctx, at.x, at.y, { radius: (24 + (t % 4)) * k * power, lead: facing + 1.2, sweep: 2.4, thick: 8 * k }, PB_STRIKE.steel);
    },
    blow: { kb: 6.5, hitstop: 12, shake: 1, punch: 0.2, fx: 'spark', launch: 3.2 },
    strike: ({ facing }) => {
      const at = pbLmBody(target);
      user.tilt = 0;
      pbStrikeBurst(b, at.x, at.y, 24, PB_STRIKE.gold, { life: 14, spikes: 9 });
      slam(b, target.x, target.y, 1.2, { ang: facing, sfx: false });
      b.decals.crater(target.x, target.y + 2, 9);
      b.flash([255, 255, 255], 0.22, 4);
      b.sfx('skull_impact', 1, target.x);
    },
    leave: (i) => {
      user.tilt = 0;
      pbMtHold(user, 'SkullDrill', 16 + Math.min(7, Math.floor(i / 1.5)));
    },
    after: () => {},
  });
}

/* ---------------------------------------------------------------------------------------------------------- Quick Attack */

function* pbPkQuickAttack(b, user, target, move, { clash }) {
  const k = user.scale, READY = 8, WHITE = [224, 240, 255];
  const isBlitz = user.forceVariant ? user.forceVariant === 'blitz' : b.rng.next() < 0.45; // three blows from three sides, or one after a zigzag
  user.forceVariant = null;
  if (b.callouts?.[user.side]) b.callouts[user.side].variant = isBlitz ? 'blitz' : 'zigzag';
  /** It is gone from here, and there: stretched into a line on the way (the sheet's smear), wind curling after it. */
  function dash(way, far) {
    const LIFE = 9, from = pbTfMiddle(user);
    pbLmStep(b, user, way, far);
    const to = { ...pbTfMiddle(user) }, long = pbLmDistance(from, to), { flip, angle } = pbFxToward(pbLmAngle(from, to));
    b.sfx('dodge', 0.6, user.x, 1.6);
    if (long < 6) return;
    pbPkVisual(b, {
      layer: 'top',
      owner: 'arena',
      life: LIFE,
      draw: (ctx, t, age, { smear }) => {
        const left = 1 - age / LIFE, piece = pbFxOnce(smear[user.rkShiny ? 'shiny' : 'normal'], age / 3);
        for (const side of [-1, 1]) pbDrawStreak(ctx, to.x, to.y + side * 7 * k * (1 + age / LIFE), pbLmAngle(from, to), long * left, 6 * k, PB_STRIKE.steel, t + side * 5);
        if (age >= 3) return;
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.translate(to.x, to.y);
        ctx.rotate(angle);
        ctx.scale(((flip ? -1 : 1) * long) / piece.w, k);
        pbFxPiece(ctx, piece);
        ctx.restore();
      },
    });
  }
  let landed = 0, clashed = false;
  function strike(frac, kb) {
    if (!pbLmCanHit(target) || pbLmDistance(user, target) > user.radius + target.radius + 14) return;
    if (!landed && target.melee && target.action) {
      clashed = true;
      return clash(b, user, target);
    }
    const way = pbLmAngle(user, target), at = pbLmBody(target);
    landed++;
    b.hit(user, target, move, { frac, kb, kbAng: way, hitstop: 5, shake: 0.4, fx: 'spark' });
    pbStrikeBurst(b, at.x - Math.cos(way) * target.radius * 0.5, at.y - Math.sin(way) * target.radius * 0.5, 15, PB_STRIKE.steel, { life: 9, spikes: 7 });
    b.sfx('hit_light', 0.8, target.x, 1.3);
  }
  try {
    user.face(pbLmAngle(user, target));
    b.sfx('dash', 0.5, user.x, 1.6);
    for (let i = 0; i < READY; i++) {
      pbMtHold(user, 'QuickDash', Math.min(5, i));
      pbMtRim(user, WHITE);
      yield;
    }
    Object.assign(user, { melee: true, ghost: true });
    for (let leg = 0, isLast = false; !isLast && !clashed && !b.over; leg++) {
      const way = pbLmAngle(user, target), apart = pbLmDistance(user, target), beside = user.radius + target.radius;
      if (isBlitz) {
        const side = leg === 0 ? way : way + (leg === 1 ? 2.1 : -2.1) + Math.PI, x = target.x - Math.cos(side) * beside, y = target.y - Math.sin(side) * beside;
        isLast = leg === 2;
        dash(pbLmAngle(user, { x, y }), pbLmDistance(user, { x, y }));
      } else {
        isLast = leg === 3 || apart < 40;
        dash(way + (isLast ? 0 : leg % 2 ? 0.75 : -0.75), isLast ? Math.max(0, apart - beside) : Math.min(42, apart * 0.45));
      }
      user.face(pbLmAngle(user, target));
      user.alpha = 0; // (it is the line, for two ticks)
      for (let i = 0; i < (isBlitz ? 8 : 4); i++) {
        if (i === 2) user.alpha = 1;
        pbMtHold(user, 'QuickDash', 6 + Math.min(6, i));
        pbMtRim(user, WHITE);
        if (i === 3 && (isBlitz || isLast)) strike(isBlitz ? 1 / 3 : 1, isLast ? 3.2 : 1.4);
        yield;
      }
    }
    Object.assign(user, { melee: false, ghost: false });
    const back = pbLmAngle(target, user);
    user.kvx += Math.cos(back) * 2.6;
    user.kvy += Math.sin(back) * 2.6;
    user.vz = 2.2;
    if (!landed && !clashed) b.miss(target, move);
    for (let i = 0; i < 12; i++) {
      pbMtHold(user, 'QuickDash', 9 + Math.min(3, Math.floor(i / 3)));
      yield;
    }
    pbTfRest(user);
  } finally {
    Object.assign(user, { melee: false, ghost: false, alpha: 1, freezeFrame: null });
  }
}

/* ------------------------------------------------------------------------------------------------------------- Iron Tail */

function* pbPkIronTail(b, user, target, move, helpers) {
  const k = user.scale, { glow, slam } = helpers;
  /** The end of its tail: held up over its back, where no pose of the sheet shows it. */
  const tail = () => (pbPkHasPoses(user) ? user.pt('tail') : { x: user.x - Math.cos(user.ang) * user.radius, y: user.y - user.z - user.bodyH });
  try {
    yield* pbMtCloseIn(b, user, target, move, helpers, {
      gather: 18,
      stand: (i) => {
        if (i === 0) b.sfx('shell_hit', 0.4, user.x, 1.6);
        if (i === 8) b.sfx('twinkle', 0.5, user.x, 0.7);
        pbMtHold(user, 'IronFlip', 0);
        pbLmInflow(b, tail(), PB_MT_STEEL, { near: 8, far: 22 });
      },
      // it springs at the target, its tail held high
      rush: () => {
        pbMtHold(user, 'IronFlip', 1);
        user.scripted = true;
        user.z = pbLmLerp(user.z, Math.max(14, target.bodyH * 0.5), 0.2);
      },
      trail: [215, 225, 245],
      draw: (ctx, t, fx, { power }) => {
        const at = tail();
        glow(ctx, at.x, at.y, 17 * k * power, [225, 235, 255], 0.75);
        if (t % 14 < 9) pbDrawGlint(ctx, at.x, at.y, 13 * k * (power - 0.25), PB_STRIKE.steel);
      },
      *strike(land, state) {
        yield* pbMtPlay(user, 'IronFlip', {
          2: () => b.sfx('whirl', 0.7, user.x, 1.5),
          // over it goes, and brings the tail down
          3: () => {
            const from = pbTfMiddle(user), to = pbLmBody(target), side = Math.cos(user.ang) < 0 ? -1 : 1;
            pbSteelSwing(b, from.x, from.y, Math.max(24 * k, pbLmDistance(from, to)), pbLmAngle(from, to) - side * 2.4, side * 2.5);
          },
          4: () => {
            const { facing } = state, at = pbLmBody(target);
            if (land({ frac: 1, kb: 3.8, hitstop: 12, shake: 0.9, punch: 0.18, fx: 'spark' }) <= 0) return;
            pbSteelStrikes(b, at.x, at.y);
            pbLmSparks(b, at, PB_MT_STEEL, 14);
            slam(b, target.x, target.y, 0.8, { ang: facing, sfx: false });
            b.decals.crater(target.x, target.y + 2, 7);
            b.sfx('shell_hit', 1, target.x, 0.8);
            b.sfx('skull_impact', 0.6, target.x, 1.4);
          },
          5: () => {
            state.power = 0;
            user.vz = 0;
            user.scripted = false;
          },
        }, { from: 2 });
      },
    });
    for (let i = 0; i < 8; i++) yield;
  } finally {
    user.scripted = false;
  }
}

/* ---------------------------------------------------------------------------------------------------------------- Nuzzle */

function* pbPkNuzzle(b, user, target, move, { glow }) {
  const RUBS = 30, state = { facing: pbLmAngle(user, target), power: 0 };
  let dealt = 0;
  const visual = pbPkVisual(b, {
    layer: 'top',
    draw: (ctx, t) => {
      if (user.hidden || state.power <= 0.02) return;
      // its cheeks spark; rubbed on the target, they light up both
      const cheek = user.pt('head'), k = user.scale;
      glow(ctx, cheek.x, cheek.y, user.bodyH * 0.8 * state.power, PB_PK_LIGHT, 0.8);
      pbPkDrawThreads(ctx, cheek, 1, user.bodyH * 0.9 * state.power, 5, t, k * 0.75);
      if (dealt && !target.hidden) pbPkDrawThreads(ctx, pbLmBody(target), target.bodyH * 0.25, target.bodyH * 0.9 * state.power, 4, t, k * 0.75);
    },
  });
  try {
    user.melee = true;
    b.threat(user, target, 'dash');
    yield* pbLmChargeAt(b, user, target, state, {
      speed: 4.6,
      ticks: 70,
      gap: -4,
      onStep: (i) => {
        pbPkSprint(user, i);
        state.power = Math.min(0.4, i / 25);
      },
    });
    b.sfx('rs52b_nuzzle', 0.9, target.x, 1);
    for (let i = 0; i < RUBS; i++) {
      pbMtHold(user, 'CheekRub', i < 4 ? 2 : 4 + (Math.floor((i - 4) / 3) % 3));
      if (i < 10) state.power = 0.4 + 0.06 * i;
      else state.power *= 0.95;
      if (i === 10 && pbLmCanHit(target) && pbLmDistance(user, target) < user.radius + target.radius + 14) {
        dealt = b.hit(user, target, move, { frac: 1, kb: 0.15, kbAng: state.facing, hitstop: 6, shake: 0.25, punch: 0.06, fx: 'elec', burst: false, impact: false, status: { s: 'par', p: 1 } }) || 0;
        if (dealt) pbPkStrikes(b, target, 0.8);
      }
      if (i === 10 && !dealt) b.miss(target, move);
      if (dealt && i % 4 < 2) pbMtRim(target, [255, 244, 150]);
      yield;
    }
    user.melee = false;
    // it hops back
    for (let i = 0; i < 14; i++) {
      pbMtHold(user, 'CheekRub', 7 + (i > 9 ? 1 : 0));
      pbLmStep(b, user, state.facing + Math.PI, 1.8);
      user.z = 12 * Math.sin((Math.PI * i) / 14);
      state.power *= 0.8;
      yield;
    }
    user.z = 0;
    pbTfRest(user);
    for (let i = 0; i < 6; i++) yield;
  } finally {
    visual.dead = true;
    Object.assign(user, { melee: false, freezeFrame: null });
  }
}

/* --------------------------------------------------------------------------------------------------------- Thunder Punch */

function* pbPkThunderPunch(b, user, target, move, helpers) {
  const k = user.scale, { glow } = helpers;
  /** Its fist, before its chest. */
  const fist = () => {
    const at = pbTfMiddle(user);
    return { x: at.x + Math.cos(user.ang) * user.bodyH * 0.35, y: at.y + Math.sin(user.ang) * user.bodyH * 0.25 };
  };
  yield* pbMtCloseIn(b, user, target, move, helpers, {
    gather: 18,
    stand: (i) => {
      if (i === 0) b.sfx('elec_charge', 0.8, user.x, 1.1);
      pbMtHold(user, 'LeanToss', Math.min(4, Math.floor(i / 4)));
      pbLmInflow(b, fist(), PB_PK_STOPS, { near: 10, far: 24 });
    },
    rush: (i) => pbPkSprint(user, i),
    trail: [255, 236, 110],
    draw: (ctx, t, fx, { power }) => {
      const at = fist();
      glow(ctx, at.x, at.y, 16 * k * power, PB_PK_LIGHT, 0.8);
      pbPkDrawThreads(ctx, at, 2, 17 * k * power, 5, t, k * 0.8);
    },
    *strike(land) {
      yield* pbMtPlay(user, 'LeanToss', {
        5: () => b.sfx('whirl', 0.6, user.x, 1.3),
        7: () => {
          // (as strong as the engine's two versions of it together: patch 54)
          if (land({ frac: 1.05, kb: 4.4, hitstop: 11, shake: 0.85, punch: 0.18, fx: 'elec', status: { s: 'par', p: 0.16 } }) <= 0) return;
          pbPkStrikes(b, target, 1.2);
          b.flash([255, 250, 200], 0.12, 4);
          b.sfx('thunder', 0.5, target.x, 1.5);
        },
      }, { from: 5 });
    },
  });
}
