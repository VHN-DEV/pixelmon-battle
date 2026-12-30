// Engine patch 95-zeraora-moves: what Zeraora strikes with its fists, its claws and all of itself (what each shows: prelude.js). Each
// keeps its move's own rules: the reach, the damage, the paralysis, the recoil, and the clash of two who rush at each other.

/** It runs, the way it faces. */
const pbZeRuns = (user, i) => pbZrHold(user, 'FastRun', Math.floor(i / 2) % 6);
/** It dashes, a blur the way `way` points, in the light-blue outline it has in the anime. */
function pbZeDashes(user, way, i) {
  pbZrBlurs(user, way, i, 'LineDash');
  user.afterimage(PB_ZE_BLUE.light, 8);
}

/* ---------------------------------------------------------------------------------------------------------- Plasma Fists */

function* pbZePlasmaFists(b, user, target, move, { glow, slam, clash }) {
  const k = user.scale, size = pbZeSize(user), GATHER = 28, LEAP = 13, STEP = 15 * k, SPEED = 7, FAR = move.range[1] + 40; // prettier-ignore
  const charge = { power: 0 }, height = user.z, near = () => pbLmDistance(user, target) < user.radius + target.radius + 24;
  let facing = pbLmAngle(user, target), dealt = 0;
  const visual = pbZeVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, fx) => {
      if (user.hidden || charge.power <= 0.02) return;
      const { power } = charge, [near, far] = [user.pt('rh'), user.pt('lh')];
      pbMtDrawBolt(ctx, far, near, t, k * 0.8, 2, true, PB_ZE_BLUE.thread);
      for (const fist of [far, near]) pbZeDrawFist(ctx, fist, power, t, size * 1.25, fx, glow);
    },
  });
  try {
    // Both its fists light up...
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.25);
      charge.power = pbLmChargeGrowth(i, GATHER);
      pbZrHold(user, 'FistsLit', i < 10 ? 0 : i < 20 ? 1 : 2);
      pbPkGather(b, user, i, charge.power, PB_ZE_BLUE);
      yield;
    }
    if (!pbLmCanHit(target)) return b.miss(target, move);
    // ... it leaps at the target, both overhead...
    user.melee = true;
    b.threat(user, target, 'quake');
    b.sfx('dash', 0.8, user.x, 1.1);
    const leap = Math.min(48, Math.max(0, pbLmDistance(user, target) - user.radius - target.radius - 12));
    for (let i = 0; i < LEAP; i++) {
      pbLmStep(b, user, facing, leap / LEAP);
      user.z = height + 24 * k * Math.sin((Math.PI * (i + 1)) / LEAP);
      pbZrHold(user, 'FloorSlam', i < 2 ? 1 : i < 7 ? 2 : 3);
      yield;
    }
    user.z = height;
    if (near() && target.melee && target.action) return clash(b, user, target);
    // ... and slams them on the ground: out of it lightning breaks, crystal after crystal, up to the target and past it.
    const from = { x: user.x + Math.cos(facing) * 12 * k, y: user.y + Math.sin(facing) * 8 * k + 1 };
    slam(b, from.x, from.y, 1.1, { ang: facing, sfx: false, ringCol: '#8fe6ff' });
    pbZeBallBursts(b, { x: from.x, y: from.y - 8 * k }, 60 * size, { layer: 'ground' });
    pbLmSparks(b, from, PB_ZE_BLUE.stops, 18, [2, 6]);
    b.flash(PB_ZE_BLUE.flash, 0.3, 6);
    b.shakeAdd(0.7);
    b.decals.scorch(from.x, from.y, 10);
    for (const turn of [-0.7, 0, 0.7]) b.decals.crack(from.x, from.y, 13, facing + turn);
    b.sfx('st27pc_thunder_punch', 1, user.x, 0.9);
    b.sfx('jj34mb_ground', 0.8, user.x);
    for (let i = 0, gone = 0, steps = 0; i < FAR / SPEED + 12; i++) {
      pbZrHold(user, 'FloorSlam', i < 3 ? 4 : i < 16 ? 5 : i < 24 ? 6 : 7);
      charge.power = Math.max(0, 1 - i / 16);
      gone += SPEED;
      while (gone < FAR && steps * STEP < gone) {
        const at = { x: from.x + Math.cos(facing) * steps * STEP, y: from.y + Math.sin(facing) * steps * STEP + (steps % 2 ? 3 : -3) * k };
        pbZeCrystal(b, at, facing, size * (0.8 + 0.25 * (steps % 3)));
        if (steps % 2) b.decals.scorch(at.x, at.y, 4);
        if (steps % 3 === 0) b.sfx('zap', 0.5, at.x, 0.8 + 0.04 * steps);
        steps++;
      }
      if (!dealt && gone < FAR + SPEED && pbLmCanHit(target)) {
        const dx = target.x - from.x, dy = target.y - from.y, along = dx * Math.cos(facing) + dy * Math.sin(facing), beside = Math.abs(dy * Math.cos(facing) - dx * Math.sin(facing)); // prettier-ignore
        if (along <= gone && along > gone - 40 - SPEED && beside < target.radius + 18) {
          dealt = b.hit(user, target, move, { frac: 1, kb: 5.5, kbAng: facing, hitstop: 14, shake: 1, punch: 0.3, fx: 'blueelec', burst: false, impact: true, light: 0.35 }) || 0.01; // (struck once, whatever it dealt)
          if (dealt >= 1) {
            for (const [x, y, much] of [[-0.8, 2, 1], [0.7, -2, 1.15], [0, 4, 1.3]]) pbZeCrystal(b, { x: target.x + x * target.radius, y: target.y + y }, x > 0 ? 0 : Math.PI, Math.max(size, (target.bodyH * 0.9) / 56) * much); // prettier-ignore
            pbPkStrikes(b, target, 1.6, PB_ZE_BLUE);
            b.flash(PB_ZE_BLUE.flash, 0.3, 7);
            b.sfx('thunder', 0.9, target.x, 1.1);
            b.sfx('st27pd2_thunder_hit', 0.8, target.x, 0.85);
          }
        }
      }
      if (i > 24 && (dealt || gone > FAR)) break;
      yield;
    }
    if (!dealt) b.miss(target, move);
    pbTfRest(user);
    for (let i = 0; i < 10; i++) yield;
  } finally {
    visual.dead = true;
    Object.assign(user, { melee: false, z: height, freezeFrame: null });
  }
}

/* --------------------------------------------------------------------------------------------------------- Thunder Punch */

function* pbZeThunderPunch(b, user, target, move, helpers) {
  const size = pbZeSize(user);
  yield* pbMtCloseIn(b, user, target, move, helpers, {
    gather: 20,
    stand: (i) => {
      if (i === 0) b.sfx('elec_charge', 0.8, user.x);
      pbZrHold(user, 'FullPunch', i < 8 ? 0 : 1);
      pbLmInflow(b, pbZeFist(user), PB_ZE_BLUE.stops, { near: 10, far: 26 });
    },
    rush: (i) => pbZeRuns(user, i),
    trail: PB_ZE_BLUE.light,
    draw: (ctx, t, fx, { power }) => PB_ZE_FX.ready && pbZeDrawFist(ctx, pbZeFist(user), power, t, size * 1.3, PB_ZE_FX, helpers.glow),
    *strike(land, { facing }) {
      for (let i = 0; i < 18; i++) {
        pbZrHold(user, 'FullPunch', i < 3 ? 2 : i < 9 ? 3 : i < 13 ? 4 : 5);
        if (i === 3) {
          const fist = pbZeFist(user);
          pbZeBurst(b, 'crescent.fist', { x: fist.x + Math.cos(facing) * 8 * user.scale, y: fist.y }, { k: size * 1.5, ticks: 5, ...pbFxToward(facing) });
          // (as Mewtwo's, patch 54: the engine plays one of two versions, this is as strong as they are together)
          if (land({ frac: 1.05, kb: 4.4, hitstop: 11, shake: 0.85, punch: 0.18, fx: 'blueelec', status: { s: 'par', p: 0.16 } }) > 0) {
            pbPkStrikes(b, target, 1.2, PB_ZE_BLUE);
            b.flash(PB_ZE_BLUE.flash, 0.15, 4);
            b.sfx('thunder', 0.5, target.x, 1.4);
          }
        }
        yield;
      }
    },
  });
}

/* ------------------------------------------------------------------------------------------------- Slash and Fury Swipes */

/** The light its claws leave where they strike the target. */
function pbZeCuts(b, user, target, way, n = 0) {
  if (PB_ZE_FX.ready) pbFxBurst(b, [PB_ZE_FX.claw.cuts[n]], pbLmBody(target), { k: pbZrCovers(user, target, 28), ticks: 11, flip: Math.cos(way) < 0, grow: 0.25 });
}
/** The glint on its claws. */
const PB_ZE_GLINT = pbStrikeStyles([0, 96, 160], [60, 190, 230], [150, 226, 246], [214, 246, 255], [255, 255, 255]);

function* pbZeSlash(b, user, target, move, helpers) {
  const k = user.scale;
  yield* pbMtCloseIn(b, user, target, move, helpers, {
    gather: 13,
    stand: (i) => {
      if (i === 0) b.sfx('claw', 0.5, user.x, 1.4);
      pbZrHold(user, 'OverClaw', i < 5 ? 0 : 1);
    },
    rush: (i) => pbZeDashes(user, user.ang, i),
    trail: PB_ZE_BLUE.light,
    draw: (ctx, t, fx, { power }) => {
      const hand = pbZeFist(user);
      if (user.anim !== 'LineDash') pbDrawGlint(ctx, hand.x, hand.y, (8 + 3 * Math.sin(t * 0.8)) * k * power, PB_ZE_GLINT);
    },
    *strike(land, { facing }) {
      user.tilt = 0;
      for (let i = 0; i < 16; i++) {
        pbZrHold(user, 'OverClaw', i < 2 ? 3 : i < 7 ? 4 : i < 12 ? 5 : 6);
        if (i === 2 && land({ frac: 1, kb: 3.4, hitstop: 12, shake: 0.7, punch: 0.14, fx: 'spark', highCrit: true }) > 0) {
          pbZeCuts(b, user, target, facing);
          pbLmSparks(b, pbLmBody(target), PB_ZE_BLUE.stops, 12, [1.6, 4.6]);
          b.decals.claw(target.x, target.y + 2, facing + Math.PI / 2, 14);
          b.sfx('slash', 0.9, target.x, 1.1);
        }
        yield;
      }
    },
  });
}

/** What of Fury Swipes is its own (Zoroark's: patch 93). */
const PB_ZE_SWIPES = {
  lies: (user, i) => pbZrHold(user, 'Prowl', Math.min(2, Math.floor(i / 4))),
  dashes: (user, way, i) => pbZrBlurs(user, way, i, 'LineDash'),
  stands: (user) => pbZrHold(user, 'LowLunge', 0),
  dives: (user, part) => pbZrHold(user, 'OverClaw', [2, 2, 4, 5, 6][part]),
  claws: (n) => PB_ZE_FX.ready && PB_ZE_FX.claw.cuts[n % 2],
  stops: PB_ZE_BLUE.stops,
  trail: PB_ZE_BLUE.light,
  ring: '#8fe6ff',
};
function* pbZeFurySwipes(b, user, target, move, helpers) {
  yield* pbZrFurySwipes(b, user, target, move, helpers, PB_ZE_SWIPES);
}

/* ---------------------------------------------------------------------------------------------------------- Quick Attack */

function* pbZeQuickAttack(b, user, target, move, { clash }) {
  const READY = 6, aim = { facing: pbLmAngle(user, target) }; // prettier-ignore
  try {
    b.sfx('dash', 0.5, user.x, 1.6);
    for (let i = 0; i < READY; i++) {
      aim.facing = pbLmTurnTo(user, target, aim.facing, 0.4);
      pbZrHold(user, 'LowLunge', 0);
      pbMtRim(user, PB_ZE_BLUE.rim);
      yield;
    }
    Object.assign(user, { melee: true, ghost: true });
    b.threat(user, target, 'dash');
    b.sfx('dodge', 0.6, user.x, 1.6);
    const hasReached = yield* pbLmChargeAt(b, user, target, aim, { speed: 13, ticks: 20, onStep: (i) => pbZeDashes(user, aim.facing, i) });
    user.ghost = false;
    pbZrHold(user, 'LowLunge', 2);
    if (hasReached && target.melee && target.action) return clash(b, user, target);
    if (hasReached && b.hit(user, target, move, { frac: 1, kb: 3.2, kbAng: aim.facing, hitstop: 6, shake: 0.5, fx: 'spark' })) {
      const { x, y } = pbLmBody(target);
      pbStrikeBurst(b, x, y, 16, PB_ZE_GLINT, { life: 9, spikes: 7 });
      b.sfx('hit_light', 0.8, target.x, 1.3);
    } else if (!hasReached) b.miss(target, move);
    user.melee = false;
    for (let i = 0; i < 12; i++) {
      pbZrHold(user, 'LowLunge', i < 7 ? 2 : 4);
      if (hasReached) pbLmStep(b, user, aim.facing + Math.PI, 2 * (1 - i / 12));
      yield;
    }
    pbTfRest(user);
  } finally {
    Object.assign(user, { melee: false, ghost: false, freezeFrame: null, tilt: 0 });
  }
}

/* ------------------------------------------------------------------------------------------------- Spark and Wild Charge */

function* pbZeSpark(b, user, target, move, helpers) {
  const k = user.scale, size = pbZeSize(user), { glow } = helpers;
  yield* pbTfRush(b, user, target, move, helpers, {
    drawnWith: pbZeVisual,
    runs: true,
    sounds: ['zap', 'elec_loop'],
    gather: 24,
    stand: (i, { power }) => {
      pbZrHold(user, 'LowLunge', 0);
      pbPkGather(b, user, i, power, PB_ZE_BLUE);
    },
    rush: { speed: 7, ticks: 36, turn: 0.2, gap: 2 },
    fly: (i, { facing }) => {
      pbZrHold(user, 'LowLunge', i < 3 ? 1 : 2 + (Math.floor(i / 3) % 2));
      if (i % 3 === 0) user.afterimage(PB_ZE_BLUE.light, 8);
      // sparks fly up from the ground behind it
      if (i % 3 === 1 && PB_ZE_FX.ready) pbFxBurst(b, PB_ZE_FX.ground.sparks, { x: user.x - Math.cos(facing) * 10 * k, y: user.y - Math.sin(facing) * 6 * k + 2 }, { k: size * 1.4, ticks: 4, flip: Math.cos(facing) < 0 });
      if (i % 4 === 0) b.decals.scorch(user.x, user.y + 1, 2);
    },
    behind: () => {},
    over: (ctx, t, fx, { power }) => pbPkDrawCharge(ctx, user, t, power, glow, PB_ZE_BLUE),
    blow: { kb: 2, hitstop: 12, shake: 0.8, punch: 0.2, fx: 'blueelec', status: { s: 'par', p: 0.3 } },
    strike: () => {
      pbPkStrikes(b, target, 1.3, PB_ZE_BLUE);
      b.flash(PB_ZE_BLUE.flash, 0.2, 5);
      b.sfx('thunder', 0.5, target.x, 1.4);
    },
    leave: (i) => pbZrHold(user, 'LowLunge', i < 5 ? 3 : 4),
    after: () => {},
  });
}

function* pbZeWildCharge(b, user, target, move, helpers) {
  const k = user.scale, size = pbZeSize(user), { glow, slam } = helpers;
  /** The ball round it: grown as it gathers its power, less of it as it is spent. */
  const ball = (ctx, t, { dome }, { power, isFlying }) => pbZeDrawBall(ctx, dome.small, pbTfMiddle(user), 34 * size * (isFlying ? 1 : power), t, 0.9 * power);
  yield* pbTfRush(b, user, target, move, helpers, {
    drawnWith: pbZeVisual,
    runs: true,
    sounds: ['thunder', 'elec_loop'],
    stagger: 18,
    gather: 40,
    stand: (i, { power }) => {
      pbZrHold(user, 'FistsLit', i < 14 ? 0 : i < 26 ? 1 : 2);
      pbPkGather(b, user, i, power, PB_ZE_BLUE);
    },
    rush: { speed: 7, ticks: 52, turn: 0.1, gap: 2 },
    fly: (i) => {
      pbZeRuns(user, i);
      if (i % 2 === 0) pbLmSparks(b, pbTfMiddle(user), PB_ZE_BLUE.stops, 2, [1, 3]);
      if (i % 3 === 0) user.afterimage(PB_ZE_BLUE.light, 8);
      b.decals.scorch(user.x, user.y + 1, 2);
    },
    // the ball, and it within; more than 1 behind it: nearer, 2.5D draws it on its card, over the effect the move has there
    visual: { y: () => user.y - 1.5 },
    behind: ball,
    over: (ctx, t, fx, state) => {
      const at = pbTfMiddle(user);
      glow(ctx, at.x, at.y, user.bodyH * 1.6, PB_ZE_BLUE.light, 0.5 * state.power);
      pbPkDrawThreads(ctx, at, user.bodyH * 0.6, user.bodyH * 1.35 * state.power, 6, t, k * 0.9, PB_ZE_BLUE);
    },
    blow: { kb: 7, hitstop: 16, shake: 1.3, punch: 0.3, fx: 'blueelec', launch: 3.2 },
    strike: ({ facing }) => {
      pbZeBallBursts(b, pbLmBody(target), Math.max(75 * size, target.bodyH * 0.8));
      pbPkStrikes(b, target, 1.6, PB_ZE_BLUE);
      slam(b, target.x, target.y, 1.2, { ang: facing, sfx: false, ringCol: '#8fe6ff' });
      b.flash(PB_ZE_BLUE.flash, 0.3, 6);
      b.decals.scorch(target.x, target.y + 1, 12);
      b.sfx('thunder', 1, target.x);
      b.sfx('st27pd2_thunder_hit', 0.8, target.x, 0.85);
    },
    leave: (i) => pbZrHold(user, 'Winces', Math.min(1, Math.floor(i / 6))),
    after: (dealt) => pbTfRecoil(b, user, dealt, 4),
  });
}
