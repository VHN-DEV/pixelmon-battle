// Engine patch 61-braixen-moves: Braixen's fire (what each shows: prelude.js). Each keeps its move's own rules.

/* ------------------------------------------------------------------------------------------------------------ Fire Blast */

/** Fennekin's (patch 60), its sun at the end of the stick. */
const PB_BX_BLAST = {
  gathers: (user, i) => (i < 19 ? pbBxTwirls(user, i) : pbLsHold(user, 'TorchLeap', i < 44 ? 2 : i < 47 ? 3 : 4)),
  throws: (user, i) => pbLsHold(user, 'TorchLeap', i < 4 ? 5 : i < 10 ? 6 : Math.min(10, 7 + Math.floor((i - 10) / 3))),
  ball: (user, way, r, raised) => {
    const { x, y } = pbBxTip(user);
    return raised ? { x, y: y - r * 0.6 } : { x: x + Math.cos(way) * r, y: y + Math.sin(way) * r };
  },
  drawFlying: (ctx, t, fx, ball, size) => PB_BX_FX.ready && pbFxPieceAt(ctx, pbFxFrame(PB_BX_FX.blaze.flying, t, 3), ball.at, size, pbFxToward(ball.way)),
};

function* pbBxFireBlast(b, user, target, move, helpers) {
  yield* pbFkFireBlast(b, user, target, move, helpers, PB_BX_BLAST);
}

/* ---------------------------------------------------------------------------------------------------------- Flame Charge */

/** Ribbons of fire, from their outside in; those behind what they wind round are darker. */
const PB_BX_RIBBON = {
  before: [['rgb(226,84,18)', 5], ['rgb(255,150,40)', 3.6], ['rgb(255,236,140)', 1.8]],
  behind: [['rgb(178,52,12)', 5], ['rgb(226,100,24)', 3.6], ['rgb(255,176,66)', 1.6]],
};

/**
 * `count` ribbons of fire winding round something, `size` how thick: the parts of them before it, or those behind it.
 * @param {(u: number, start: number) => {x: number, y: number, isBefore: boolean}} place  the point `u` (0..1) of the way along a ribbon
 *   that begins at the angle `start`
 */
function pbBxDrawRibbons(ctx, count, size, isBefore, place) {
  const STEPS = 40;
  ctx.lineCap = 'round';
  for (const [colour, width] of PB_BX_RIBBON[isBefore ? 'before' : 'behind']) {
    ctx.strokeStyle = colour;
    for (let ribbon = 0; ribbon < count; ribbon++)
      for (let n = 0; n < STEPS; n++) {
        const u = n / STEPS, start = (ribbon / count) * 2 * Math.PI, from = place(u, start), to = place((n + 1) / STEPS, start);
        if (from.isBefore !== isBefore) continue;
        ctx.lineWidth = width * size * Math.min(1, 8 * u, 4 * (1 - u));
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
      }
  }
}

/** Two of them round Braixen along the way `way` it flies; or, as it gathers, upright. */
function pbBxDrawFlight(ctx, f, t, { isFlying, facing, power }, isBefore) {
  const at = pbTfMiddle(f), e = pbFkSize(f), way = isFlying ? facing : -Math.PI / 2, cos = Math.cos(way), sin = Math.sin(way);
  pbBxDrawRibbons(ctx, 2, e * power, isBefore, (u, start) => {
    const a = u * 3.5 * Math.PI - t * 0.45 + start, along = (0.5 - u) * 58 * e, across = Math.sin(a) * (9 + 9 * u) * e; // (u: from its nose back to the end of the broom)
    return { x: at.x + cos * along - sin * across, y: at.y + sin * along + cos * across, isBefore: Math.cos(a) > 0 };
  });
}

function* pbBxFlameCharge(b, user, target, move, helpers) {
  const e = pbFkSize(user);
  yield* pbTfRush(b, user, target, move, helpers, {
    drawnWith: pbBxVisual,
    visual: {},
    gather: 26,
    stand: (i) => {
      if (i === 0) b.sfx('whirl', 0.5, user.x, 1.3);
      if (i === 6) {
        b.sfx('flame_start', 0.7, user.x, 1);
        b.sfx('fire_charge', 0.5, user.x, 0.9);
      }
      // it twirls the stick, and hops on it
      if (i < 18) pbBxTwirls(user, i + 4);
      else pbLsHold(user, 'BroomRide', i < 22 ? 0 : 1);
      pbLmInflow(b, pbTfMiddle(user), PB_FIRE_EMBERS, { near: 16, far: 34, size: [1, PB_FLAME_SPARK] });
    },
    rush: { speed: 6.5, ticks: 34, turn: 0.2, gap: 2 },
    fly: (i, { facing }) => {
      pbLsHold(user, 'BroomRide', 2);
      pbTfLean(user, facing);
      const at = pbTfMiddle(user);
      pbTfPuffs(b, { x: at.x - Math.cos(facing) * 26 * e, y: at.y - Math.sin(facing) * 26 * e }, facing + Math.PI, 1, { speed: 1.6, layer: 'ground' });
      if (i % 3) return;
      b.decals.scorch(user.x, user.y + 1, 2.4);
      pbTfGroundFire(b, user.x, user.y, e * 0.5);
    },
    behind: (ctx, t, fx, state) => pbBxDrawFlight(ctx, user, t, state, false),
    over: (ctx, t, fx, state) => pbBxDrawFlight(ctx, user, t, state, true),
    blow: { kb: 4.5, hitstop: 11, shake: 0.85, punch: 0.16, fx: 'fire' },
    strike: ({ facing }) => pbFkChargeStrikes(b, target, helpers, facing, e),
    leave: (i) => {
      user.tilt = 0;
      pbLsHold(user, 'BroomRide', 3 + Math.min(2, Math.floor(i / 4)));
    },
    after: () => pbFkChargeSpeeds(b, user),
  });
}

/* ------------------------------------------------------------------------------------------------------------- Fire Spin */

function* pbBxFireSpin(b, user, target, move, { trap }) {
  const e = pbFkSize(user), TWIRLS = 14, PLANTS = 12, RUNS = 14, STANDS = 34, RISES = 7;
  const fire = { at: null, on: 0 }, pillar = { since: null, x: 0, y: 0 };
  let facing = pbLmAngle(user, target);
  const whirl = pbBxVisual(b, {
    layer: 'depth',
    y: () => (fire.at?.y ?? user.y) + 0.5,
    owner: 'arena',
    draw: (ctx, t, age, fx) => fire.at && pbFxPieceAt(ctx, pbFxFrame(fx.whirl.small, t, 3), fire.at, e * fire.on),
  });
  /** The pillar round the target: the ribbons before it, or those behind it. */
  const ribbons = (isBefore) =>
    pbBxVisual(b, {
      layer: 'depth',
      y: () => pillar.y + (isBefore ? 1.5 : -1.5),
      owner: 'arena',
      draw: (ctx, t) => {
        if (pillar.since === null) return;
        const on = b.tick - pillar.since, across = Math.max(15 * e, target.radius * 1.35), up = Math.max(52 * e, target.bodyH * 1.6) * pbLmEaseOut(Math.min(1, on / RISES));
        const size = (across / 15) * 0.7 * Math.min(1, (STANDS - on) / 10); // (they burn out thinner and thinner)
        pbBxDrawRibbons(ctx, 4, size, isBefore, (u, start) => {
          const a = u * 2.6 * Math.PI - t * 0.3 + start, r = across * (1 - 0.2 * u);
          return { x: pillar.x + Math.cos(a) * r, y: pillar.y + 2 - u * up + Math.sin(a) * r * 0.3, isBefore: Math.sin(a) > 0 };
        });
      },
    });
  const visuals = [whirl, ribbons(false), ribbons(true)];
  try {
    // It twirls the stick and plants it: ribbons of fire whirl up at its foot...
    b.sfx('whirl', 0.5, user.x, 1.2);
    b.sfx('ag31mc_fs_inhale', 0.8, user.x);
    for (let i = 0; i < TWIRLS + PLANTS; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.3);
      const planted = i - TWIRLS;
      if (planted < 0) pbBxTwirls(user, i + 6);
      else pbLsHold(user, 'StickPlant', Math.min(3, Math.floor(planted / 2)));
      if (planted === 6) b.sfx('ag31mc_fs_breath', 0.95, user.x);
      if (planted >= 6) Object.assign(fire, { at: { x: pbBxTip(user).x, y: user.y - user.z + 1 }, on: pbLmEaseOut((planted - 5) / 6) });
      pbLmInflow(b, pbBxTip(user), PB_FIRE_EMBERS, { near: 12, far: 26, size: [1, PB_FLAME_SPARK] });
      yield;
    }
    // ... that run over the ground to the target...
    b.shakeAdd(0.15);
    const from = fire.at, to = { x: target.x, y: target.y - target.z };
    for (let i = 1; i <= RUNS; i++) {
      const u = i / RUNS;
      if (pbLmCanHit(target)) Object.assign(to, { x: target.x, y: target.y - target.z });
      pbLsHold(user, 'StickPlant', 3 + (Math.floor(i / 4) % 3));
      fire.at = { x: pbLmLerp(from.x, to.x, u), y: pbLmLerp(from.y, to.y, u) };
      if (i % 2) pbTfGroundFire(b, fire.at.x, fire.at.y, e * 0.7, 22);
      pbTfPuffs(b, fire.at, facing + Math.PI, 2, { speed: 1.2, spread: 6, size: [1, PB_FLAME_SPARK], rise: 0.8 });
      yield;
    }
    // ... and shoot up round it.
    fire.at = null;
    Object.assign(pillar, to, { since: b.tick });
    b.sfx('flame_start', 0.8, to.x, 0.9);
    pbTfWhirlStrikes(b, user, target, move, trap, facing);
    for (let i = 0; i < STANDS; i++) {
      if (i < 14) pbLsHold(user, 'StickPlant', 3 + (Math.floor(i / 4) % 3));
      else if (i < 18) pbLsHold(user, 'StickPlant', 6);
      else if (i === 18) pbTfRest(user);
      if (pbLmCanHit(target)) Object.assign(pillar, { x: target.x, y: target.y - target.z });
      if (i % 2) pbTfPuffs(b, { x: pillar.x, y: pillar.y - target.bodyH * 0.6 }, -Math.PI / 2, 1, { spread: target.radius, size: [1, PB_FLAME_SPARK], rise: 1 });
      yield;
    }
  } finally {
    for (const visual of visuals) visual.dead = true;
    user.freezeFrame = null;
  }
}

/* ----------------------------------------------------------------------------------------------------------------- Ember */

/** Fennekin's (patch 60), each puff thrown off the end of the stick by a swing of it. */
const PB_BX_EMBERS = {
  gathers: (user, i) => (i < 13 ? pbBxTwirls(user, i + 8) : pbLsHold(user, 'TorchSlash', 1)),
  // (it swings the stick back before the next of them)
  spits: (user, i) => pbLsHold(user, 'TorchSlash', i === null || i < 3 ? 2 : i < 7 ? 3 : i < 10 ? 4 : i < 14 ? 0 : 1),
  mouth: pbBxTip,
  drawBall: (ctx, t, fx, { at, way }, e) => PB_BX_FX.ready && pbFxPieceAt(ctx, pbFxFrame(PB_BX_FX.bulb.fire, t, 2), at, e * 0.36, pbFxToward(way)),
};

function* pbBxEmber(b, user, target, move, helpers) {
  yield* pbFkEmber(b, user, target, move, helpers, PB_BX_EMBERS);
}

/* ----------------------------------------------------------------------------------------------------------- Will-O-Wisp */

/** Fennekin's (patch 60). */
const PB_BX_WISPS = {
  lights: (user, i) => pbLsHold(user, 'FocusFlame', Math.floor(i / 4) % 6),
  sends: (user, i) => pbLsHold(user, 'MindPush', i < 3 ? 1 : 2 + (Math.floor((i - 3) / 5) % 5)),
};

function* pbBxWillOWisp(b, user, target, move, helpers) {
  yield* pbFkWillOWisp(b, user, target, move, helpers, PB_BX_WISPS);
}
