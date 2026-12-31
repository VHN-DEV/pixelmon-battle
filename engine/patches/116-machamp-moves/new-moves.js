// Engine patch 116-machamp-moves: the moves the engine lacked, all of which Machamp learns in the games (what each shows: prelude.js).

/** Holds it at frame `n` of a pose of the sheets; others in the pose that stands in for it, their arm or leg all the way out from the blow on. */
function pbMhHold(f, pose, n) {
  pbZrHold(f, pose, n);
  if (f.sp?.anims?.[pose] || !(n >= PB_MT_BLOWS[pose])) return;
  const { ret, durations } = f.anim_(f.anim);
  if (ret) f.freezeFrame = Math.min(ret + 1, durations.length - 1);
}

/** Whether it can take this foe off the ground: nothing much larger than itself. */
const pbMhLifts = (user, foe) => foe.radius <= user.radius * 1.9 && foe.bodyH <= user.bodyH * 2.4;

/** Holds the foe at (x, y), `z` over the ground and turned by `tilt`; it can do nothing about it. */
function pbMhCarries(b, foe, x, y, z, tilt = 0) {
  const { minX, maxX, minY, maxY } = b.bounds;
  Object.assign(foe, { x: Math.min(maxX, Math.max(minX, x)), y: Math.min(maxY, Math.max(minY, y)), vz: 0, kvx: 0, kvy: 0, tilt, stagger: Math.max(foe.stagger, 10) });
  nI(foe, z);
} // prettier-ignore

/** It comes at the foe, bent low, and seizes it: true once it has it. */
function* pbMhSeizes(b, user, target, move, state, ticks) {
  b.threat(user, target, 'dash');
  b.sfx('dash', 0.7, user.x, 0.9);
  const isThere = yield* pbLmChargeAt(b, user, target, state, { speed: 6.5, ticks, onStep: (i) => pbMhRuns(user, i) });
  if (!isThere || !pbLmCanHit(target)) return false;
  if (pbMeetsBlow(b, user, target, move)) return false; // (it was waiting for that, and seizes Machamp: patch 96)
  b.sfx('ag31mb_st_grab', 0.9, target.x, 0.9);
  b.hitstopT = Math.max(b.hitstopT, 4);
  return true;
}

/* ----------------------------------------------------------------------------------------------------------- Submission */

function* pbMhSubmission(b, user, target, move, { clash, dust }) {
  const k = user.scale, ROLLS = 40, TURNS = 2, state = { facing: pbLmAngle(user, target) }; // prettier-ignore
  let dealt = 0;
  user.melee = true;
  try {
    for (let i = 0; i < 12; i++) {
      state.facing = pbLmTurnTo(user, target, state.facing, 0.3);
      pbMhHold(user, 'SeizesIt', i < 6 ? 0 : 1);
      yield;
    }
    if (!(yield* pbMhSeizes(b, user, target, move, state, 26))) b.miss(target, move);
    else if (target.melee && target.action) return void clash(b, user, target);
    else {
      // It has it in its grip, and over they go, now the one on top, now the other...
      const { facing } = state, side = Math.cos(facing) < 0 ? -1 : 1, lifts = pbMhLifts(user, target), apart = (user.radius + target.radius) * 0.5, middle = { x: (user.x + target.x) / 2, y: (user.y + target.y) / 2 }; // prettier-ignore
      for (let i = 0; i < 6; i++) {
        pbMhHold(user, 'SeizesIt', 2);
        yield;
      }
      if (lifts && target.action) b.abort(target);
      user.ghost = true;
      for (let i = 1; i <= ROLLS && pbLmCanHit(target); i++) {
        const u = i / ROLLS, turn = side * TURNS * 2 * Math.PI * u, high = Math.max(user.bodyH, target.bodyH) * 0.3; // prettier-ignore
        middle.x = Math.min(b.bounds.maxX, Math.max(b.bounds.minX, middle.x + side * 1.9 * k));
        const at = (a) => ({ x: middle.x + Math.cos(a) * apart, z: high * (1 + Math.sin(a)) * 0.8 }), mine = at(turn + (side < 0 ? 0 : Math.PI)), its = at(turn + (side < 0 ? Math.PI : 0)); // prettier-ignore
        pbMhHold(user, 'RollsUp', Math.floor(i / 2) % 4);
        Object.assign(user, { x: mine.x, y: middle.y + 0.5, z: mine.z, vz: 0 });
        if (!user.sp?.anims?.RollsUp) user.tilt = turn + Math.PI; // (not curled up, as Machamp's sheets have it, it turns over as it is)
        if (lifts) pbMhCarries(b, target, its.x, middle.y, its.z, turn);
        if (i % 3 === 0) dust(b, middle.x, middle.y + 1, 2, 0.9);
        if (i % 10 === 4) {
          b.sfx('og11_thud', 0.45, middle.x, 1.1 - 0.1 * u);
          b.shakeAdd(0.15);
        }
        yield;
      }
      // ... until it comes out on top, and slams the foe into the ground.
      Object.assign(user, { z: 0, tilt: 0, ghost: false });
      if (lifts) pbMhCarries(b, target, middle.x + side * apart * 1.6, middle.y, 0);
      user.face(side < 0 ? Math.PI : 0);
      b.sfx('nm3mach_slam', 1, target.x, 1);
      if (pbLmCanHit(target)) dealt = b.hit(user, target, move, { frac: 1, kb: 3.4, kbAng: facing, hitstop: 14, shake: 1.1, punch: 0.24, fx: 'spark', impact: true, burst: false }) || 0;
      if (dealt) {
        const at = pbLmBody(target);
        pbStrikeBurst(b, at.x, at.y, 34 * Math.max(k, target.bodyH / 40), PB_STRIKE.gold);
        b.decals.crack(target.x, target.y + 1, 16 * k, 0.5);
        dust(b, target.x, target.y, 10, 1.4);
        pbTfRecoil(b, user, dealt, 4);
      }
      for (let i = 0; i < 26; i++) {
        pbMhHold(user, 'ThrowsOver', i < 12 ? 4 : i < 19 ? 5 : 6);
        yield;
      }
    }
    pbTfRest(user);
  } finally {
    target.tilt = 0;
    Object.assign(user, { melee: false, ghost: false, z: 0, tilt: 0, freezeFrame: null });
  }
} // prettier-ignore

/* ------------------------------------------------------------------------------------------------------------ Low Sweep */

function* pbMhLowSweep(b, user, target, move, helpers) {
  const k = user.scale, sweep = { age: -1, facing: 0 }; // prettier-ignore
  yield* pbMtCloseIn(b, user, target, move, helpers, {
    gather: 10,
    stand: () => pbMhHold(user, 'LowSpin', 0),
    rush: (i) => (i < 6 ? pbMhRuns(user, i) : pbMhHold(user, 'LowSpin', 0)),
    trail: [220, 224, 232],
    // the arc its leg draws, flat over the ground
    draw: (ctx) => {
      if (sweep.age < 0) return;
      const u = Math.min(1, (sweep.age + 1) / 7), alpha = (16 - sweep.age) / 9, r = (user.radius + 26 * k) * (0.8 + 0.2 * u); // prettier-ignore
      if (alpha <= 0) return;
      ctx.save();
      ctx.translate(user.x, user.y - 2 * k);
      ctx.scale(1, 0.42);
      ctx.globalAlpha *= Math.min(1, alpha);
      ctx.lineCap = 'round';
      for (const [colour, wide, less] of [
        ['rgba(120, 140, 170, 0.55)', 9, 0],
        ['#dfe8f4', 6, 0.15],
        ['#ffffff', 2.6, 0.35],
      ]) {
        ctx.strokeStyle = colour;
        ctx.lineWidth = wide * k * Math.min(1, alpha);
        ctx.beginPath();
        ctx.arc(0, 0, r, sweep.facing - 1.5 + less, sweep.facing - 1.5 + less + Math.max(0.05, (2.8 - 2 * less) * u));
        ctx.stroke();
      }
      ctx.restore();
    },
    *strike(land, state) {
      sweep.facing = state.facing;
      b.sfx('nm3inci_swish', 0.8, user.x, 0.9);
      for (let i = 0; i < 22; i++) {
        state.power = 1;
        sweep.age = i;
        pbMhHold(user, 'LowSpin', i < 14 ? 1 : 3);
        if (i % 3 === 0 && i < 10) helpers.dust(b, user.x + Math.cos(state.facing) * 20 * k, user.y + 1, 2, 0.9);
        if (i === 4 && land({ frac: 1, kb: 1.2, hitstop: 9, shake: 0.6, punch: 0.14, fx: 'spark', impact: true, burst: false }) > 0) {
          b.sfx('og11_thud', 0.8, target.x, 0.95);
          pbLmSparks(b, { x: target.x, y: target.y - 4 }, PB_MH_STOPS.gold, 10, [1.6, 4]);
          if (pbLmCanHit(target)) pbLmStage(b, target, 'spe', -1, 'SPEED');
          // (its legs go from under it: it tips over, and catches itself)
          const { tilt = 0 } = target, side = Math.cos(state.facing) < 0 ? 1 : -1; // prettier-ignore
          b.visual({ layer: 'none', owner: 'arena', life: 20, update: (age) => ((target.tilt = age >= 19 ? tilt : side * 0.5 * Math.sin((age / 19) * Math.PI)), false) }); // prettier-ignore
        }
        yield;
      }
    },
  });
} // prettier-ignore

/* ---------------------------------------------------------------------------------------------------------- Vital Throw */

function* pbMhVitalThrow(b, user, target, move, { dust }) {
  const k = user.scale, WAITS = 26, LIFTS = 16, HOLDS = 8, THROWS = 12, state = { facing: pbLmAngle(user, target) }; // prettier-ignore
  user.melee = true;
  try {
    // It stands and lets the foe come...
    for (let i = 0; i < WAITS; i++) {
      state.facing = pbLmTurnTo(user, target, state.facing, 0.3);
      pbMhHold(user, 'GuardArms', 0);
      if (i > 12 && pbLmCanHit(target) && pbLmDistance(user, target) < user.radius + target.radius + 14) break;
      yield;
    }
    // ... then has it, wherever it is...
    if (!(yield* pbMhSeizes(b, user, target, move, state, 40))) return void b.miss(target, move);
    const side = Math.cos(state.facing) < 0 ? -1 : 1, lifts = pbMhLifts(user, target), high = pbMhReach(user), from = { x: target.x, y: target.y, z: target.z }; // prettier-ignore
    user.ghost = true;
    if (lifts && target.action) b.abort(target);
    for (let i = 0; i < 8; i++) {
      pbMhHold(user, 'SeizesIt', 1 + Math.floor(i / 3));
      if (lifts) pbMhCarries(b, target, target.x, target.y, target.z);
      yield;
    }
    // ... lifts it over its head...
    b.sfx('nm3mach_swell', 0.9, user.x, 0.9);
    for (let i = 1; i <= LIFTS + HOLDS && pbLmCanHit(target); i++) {
      const u = pbNyEase(Math.min(1, i / LIFTS)), sways = i > LIFTS ? Math.sin(i) * 0.6 : 0; // prettier-ignore
      pbMhHold(user, 'Hoists', i < 4 ? 0 : i < 9 ? 1 : 2);
      if (lifts) pbMhCarries(b, target, pbLmLerp(from.x, user.x, u), pbLmLerp(from.y, user.y + 0.5, u), pbLmLerp(from.z, high, u) + sways, -side * 1.4 * u);
      yield;
    }
    // ... and throws it down behind it.
    b.sfx('nm3mach_throw', 1, user.x, 1);
    pbMhHold(user, 'ThrowsDown', 0);
    const apart = user.radius + target.radius + 14 * k, room = side > 0 ? user.x - b.bounds.minX : b.bounds.maxX - user.x, back = room > apart ? -side : side; // prettier-ignore
    for (let i = 1; i <= THROWS && pbLmCanHit(target); i++) {
      const u = i / THROWS;
      if (lifts) pbMhCarries(b, target, user.x + back * apart * u, user.y + 0.5, high * (1 - u * u), -side * (1.4 + 1.8 * u));
      yield;
    }
    target.tilt = 0;
    user.ghost = false;
    const dealt = pbLmCanHit(target) && b.hit(user, target, move, { frac: 1, kb: 3, kbAng: lifts ? (back < 0 ? Math.PI : 0) : state.facing, hitstop: 13, shake: 1.1, punch: 0.24, fx: 'spark', impact: true, burst: false, sureHit: true });
    if (dealt) {
      const at = pbLmBody(target);
      b.sfx('nm3mach_slam', 1, target.x, 0.95);
      pbStrikeBurst(b, at.x, at.y, 34 * Math.max(k, target.bodyH / 40), PB_STRIKE.gold);
      b.decals.crater(target.x, target.y + 1, 9 * k);
      dust(b, target.x, target.y, 12, 1.5);
    }
    for (let i = 0; i < 24; i++) {
      pbMhHold(user, 'ThrowsDown', i < 9 ? 1 : i < 16 ? 2 : 3);
      yield;
    }
    pbTfRest(user);
  } finally {
    target.tilt = 0;
    Object.assign(user, { melee: false, ghost: false, freezeFrame: null });
  }
} // prettier-ignore

/**
 * Adds the hidden species pbMachampMoves, the holder of the moves the engine lacked, to the species table (as pbLugiaMoves: patch 21).
 * @param {object} table  the engine's species table
 * @param {{clash: Function, dust: Function}} helpers  the engine's clash of two that rush at each other, and its dust
 */
function pbAddMachampMoves(table, helpers) {
  const base = table.bisharp;
  if (!base) throw new Error('pbMachampMoves: no bisharp to base the move holder on');
  const blow = (name, power, cooldown, look, more) => ({
    ...{ name, type: 'fighting', cat: 'phys', power, range: [20, 130], cooldown, melee: true, contact: true, pbOwnSize: true, ...more }, // (drawn to its user's size already: patch 39)
    *run(b, user, target) {
      yield* look(b, user, target, this, helpers);
    },
  });
  const moves = [
    blow('Submission', 80, 210, pbMhSubmission),
    blow('Low Sweep', 65, 180, pbMhLowSweep),
    blow('Vital Throw', 70, 200, pbMhVitalThrow, { sureHit: true, range: [0, 150] }),
  ];
  table.pbMachampMoves = { ...base, moves, locked: true, held: true, mega: undefined, megaAlt: undefined };
} // prettier-ignore
