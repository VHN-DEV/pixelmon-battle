// Engine patch 55-talonflame-moves: Talonflame's moves of wing and wind (what each shows: prelude.js).

/** What pbTfThrowBlades throws: the pieces fx[effect][part] of an atlas (pbFxDrawnWith); turns: they point the way they fly. */
const PB_TF_BLADES = { visual: pbTfVisual, burst: pbTfBurst, effect: 'crescents', part: 'air', turns: false };

/**
 * Throws blades of air at the target, whirls of the sheet's crescents, or `drawn`.
 * @param {{way: number, wait: number, size: number}[]} blades  for each: the way it leaves, off the way to the target; the ticks before it
 * @param {object} how
 * @param {(off: number) => number} how.steer  how far one turns in a tick towards the target, `off` its way
 * @param {object} how.blow  b.hit's options
 * @param {(i: number) => void} how.onTick
 * @returns {Generator<void, number>} how many struck
 */
function* pbTfThrowBlades(b, user, target, move, blades, { speed, ticks, steer, blow, onTick, drawn = PB_TF_BLADES }) {
  const k = user.scale, { minX, maxX, minY, maxY } = b.bounds, WAKE = [1, 0.35, 0.18];
  const flying = blades.map((blade) => ({ ...blade, wake: [] }));
  let struck = 0;
  const { effect, part, turns } = drawn;
  const visual = drawn.visual(b, {
    layer: 'top',
    draw: (ctx, t, age, fx) => {
      for (const { wake, size, way } of flying)
        wake.forEach((at, n) => pbFxPieceAt(ctx, pbFxFrame(fx[effect][part], t + n, 2), at, k * size * (1 - 0.12 * n), { ...(turns && pbFxToward(way)), alpha: WAKE[n] }));
    },
  });
  try {
    for (let i = 0; i < ticks && flying.length; i++) {
      onTick(i);
      for (const blade of [...flying]) {
        if (i < blade.wait) continue;
        const to = pbLmBody(target);
        if (i === blade.wait) {
          Object.assign(blade, pbTfMiddle(user));
          blade.way += pbLmAngle(blade, to);
          b.sfx('lm17pb_air_blade', 0.7, user.x, 1 + 0.08 * blades.indexOf(blade));
          b.sfx('slash', 0.4, user.x, 0.9);
        }
        blade.way += steer(pbLmWrap(pbLmAngle(blade, to) - blade.way));
        blade.x += Math.cos(blade.way) * speed;
        blade.y += Math.sin(blade.way) * speed;
        blade.wake.unshift({ x: blade.x, y: blade.y });
        blade.wake.length = Math.min(blade.wake.length, WAKE.length);
        const hasReached = pbLmCanHit(target) && pbLmDistance(blade, to) < target.radius + 6;
        if (hasReached || blade.x < minX - 20 || blade.x > maxX + 20 || blade.y < minY - 60 || blade.y > maxY + 20) flying.splice(flying.indexOf(blade), 1);
        if (!hasReached || !b.hit(user, target, move, { frac: 1 / blades.length, kbAng: blade.way, fx: 'wind', highCrit: true, ...blow })) continue;
        struck++;
        drawn.burst(b, `${effect}.${part}`, to, { k: k * blade.size * 1.1, ticks: 3, grow: 0.6, ...(turns && pbFxToward(blade.way)) });
        pbLmSparks(b, to, PB_TF_STOPS.wind, 10);
        b.sfx('og11ma_rend_slash', 0.6, target.x, 1.1);
      }
      yield;
    }
  } finally {
    visual.dead = true;
  }
  if (!struck) b.miss(target, move);
  return struck;
}

/* ------------------------------------------------------------------------------------------------------------ Razor Wind */

function* pbTfRazorWind(b, user, target, move, { dust }) {
  const k = user.scale, GATHER = 36, STROKE = 6;
  let on = 0, facing = pbLmAngle(user, target);
  const visual = pbTfVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, { whirl }) => {
      if (on < 0.02 || user.hidden) return;
      const frame = on < 0.6 ? Math.floor(on * 5) : 3 + (Math.floor(t / 3) % 2);
      pbFxPieceAt(ctx, whirl.wind[frame], { x: user.x, y: user.y - user.z + 6 * k }, k * (0.8 + 0.25 * on));
    },
  });
  try {
    // It spins, and a whirlwind rises round it...
    b.sfx('og11_wind_bed', 0.5, user.x, 1.1);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.15);
      on = pbLmChargeGrowth(i, GATHER);
      pbLsHold(user, 'Twirl', i < 5 ? 0 : 2 + (Math.floor((i - 5) / 2) % 5));
      pbLmInflow(b, pbTfMiddle(user), PB_TF_STOPS.wind, { near: 22, far: 40, shape: 'streak' });
      if (i % 5 === 0) dust(b, user.x, user.y, 2, 0.8);
      if (i % 9 === 0) b.sfx('wing_flap', 0.5, user.x);
      yield;
    }
    // ... that its wings, thrown open, break up into blades.
    on = 0;
    b.sfx('og11_dark_whoosh', 0.8, user.x);
    b.threat(user, target, 'proj', {});
    dust(b, user.x, user.y, 6, 1.3);
    const blades = [-0.6, 0.6, 0].map((way, n) => ({ way, wait: n * STROKE, size: n === 2 ? 0.75 : 0.6 }));
    yield* pbTfThrowBlades(b, user, target, move, blades, {
      speed: 5.6,
      ticks: 72,
      steer: (off) => off * 0.09,
      blow: { kb: 1.8, hitstop: 7, shake: 0.55 },
      onTick: (i) => {
        if (i < 3 * STROKE) pbLsHold(user, 'WingSlash', i % STROKE < 2 ? 2 : i % STROKE < 5 ? 3 : 4);
        else if (i === 3 * STROKE) pbLsHold(user, 'WingSlash', 5);
        else if (i === 4 * STROKE) pbTfRest(user);
      },
    });
    for (let i = 0; i < 8; i++) yield;
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/* ------------------------------------------------------------------------------------------------------------ Air Cutter */

function* pbTfAirCutter(b, user, target, move) {
  let facing = pbLmAngle(user, target);
  try {
    // Its wings swing back, the wind running up them...
    b.sfx('dbvc_wing_beat', 0.7, user.x, 0.9);
    for (let i = 0; i < 23; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.25);
      pbLsHold(user, 'WingSlash', i < 6 ? 0 : i < 18 ? 1 : 2);
      pbLmInflow(b, pbTfMiddle(user), PB_TF_STOPS.wind, { near: 18, far: 36, shape: 'streak' });
      yield;
    }
    // ... and cut across each other.
    const blade = { way: 0, wait: 0, size: 0.85 };
    b.threat(user, target, 'proj', { ...pbTfMiddle(user) });
    b.shakeAdd(0.15);
    b.sfx('blade', 0.7, user.x, 0.75);
    yield* pbTfThrowBlades(b, user, target, move, [blade], {
      speed: 6.5,
      ticks: 50,
      steer: (off) => Math.max(-0.08, Math.min(0.08, off)),
      blow: { kb: 1.6, hitstop: 10, shake: 0.6 },
      onTick: (i) => (i === 16 ? pbTfRest(user) : i < 16 && pbLsHold(user, 'WingSlash', i < 4 ? 3 : i < 8 ? 4 : 5)),
    });
    for (let i = 0; i < 18; i++) yield;
  } finally {
    user.freezeFrame = null;
  }
}

/* ------------------------------------------------------------------------------------------------------------ Acrobatics */

function* pbTfAcrobatics(b, user, target, move, { plain }) {
  const k = user.scale, air = { on: false, way: 0 }, was = { x: user.x, y: user.y - user.z };
  // rings of wind it rolls through
  const visual = pbTfVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, { roll }) => air.on && !user.hidden && pbFxPieceAt(ctx, pbFxFrame(roll.wind, t, 2), pbTfMiddle(user), k * 0.8, { ...pbFxToward(air.way), alpha: 0.85 }),
  });
  try {
    yield* pbTfActed(user, plain, ({ pose, since }) => {
      const dx = user.x - was.x, dy = user.y - user.z - was.y;
      Object.assign(was, { x: user.x, y: user.y - user.z });
      if (Math.hypot(dx, dy) > 1) air.way = Math.atan2(dy, dx);
      air.on = pose === 'Rotate';
      if (pose === 'Charge') pbLsHold(user, 'Twirl', since < 3 ? 1 : 2 + (Math.floor(since / 2) % 5));
      else if (air.on) pbLsHold(user, 'BarrelRoll', 1 + (Math.floor(since / 2) % 4));
      else if (user.scripted) pbLsHold(user, 'BraveDive', 1);
      else return pbTfRest(user);
      user.tilt = 0; // (the engine turns it head over heels; it rolls instead)
      if (pose !== 'Charge') pbTfLean(user, air.way);
    });
  } finally {
    visual.dead = true;
    user.tilt = 0;
  }
}
pbTfAcrobatics.pbOwnSize = false;

/* --------------------------------------------------------------------------------------------------------- Dual Wingbeat */

function* pbTfDualWingbeat(b, user, target, move, { plain }) {
  let struck = null; // when it reached the target, on this pass
  yield* pbTfActed(user, plain, ({ i, pose, since }) => {
    if (pose !== 'Attack') return;
    // a wing raised as it flies in, and beaten down across the target
    if (!since) struck = null;
    if (pbLmDistance(user, target) < (user.radius + target.radius) * 0.6 + 12) struck ??= i;
    pbLsHold(user, 'WingCross', struck === null ? 1 : i - struck < 2 ? 3 : i - struck < 8 ? 4 : 5);
  });
}
pbTfDualWingbeat.pbOwnSize = false;
