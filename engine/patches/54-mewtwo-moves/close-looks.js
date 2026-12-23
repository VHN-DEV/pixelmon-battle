// Engine patch 54-mewtwo-moves: Mewtwo's looks of the blows it strikes from close by (what each shows: prelude.js). Each keeps its
// move's own rules: the reach, the damage, the burn, freeze, paralysis, confusion or flinch, and the clash of two who rush at each other.

/**
 * A blow from close by: its power gathers while Mewtwo stands, it rushes at the target, and strikes.
 * @param {{clash: Function}} helpers
 * @param {object} look
 * @param {number} look.gather  how many ticks its power gathers
 * @param {(i: number) => void} look.stand  the pose meanwhile
 * @param {(i: number) => void} [look.rush]  the pose of the rush (as it flies, if left out)
 * @param {number[]} look.trail  the colour of what it leaves behind it on the way
 * @param {(ctx, t: number, fx: object, state: object) => void} look.draw  what gathers: state.power 0..1, state.facing
 * @param {(land: (how: object) => number, state: object) => Generator} look.strike  the blow itself. land lands a part of it on the
 *   target if it is still in reach (how: b.hit's options) and returns the damage.
 */
function* pbMtCloseIn(b, user, target, move, { clash }, look) {
  const state = { facing: pbLmAngle(user, target), power: 0 };
  let dealt = 0, clashed = false;
  const land = (how) => {
    if (clashed || !pbLmCanHit(target) || pbLmDistance(user, target) > user.radius + target.radius + 30) return 0;
    if (!dealt && target.melee && target.action) {
      clashed = true;
      clash(b, user, target);
      return 0;
    }
    const got = b.hit(user, target, move, { kbAng: state.facing, ...how }) || 0;
    dealt += got;
    return got;
  };
  const vis = pbMtVisual(b, { layer: 'top', draw: (ctx, t, age, fx) => state.power > 0.02 && !user.hidden && look.draw(ctx, t, fx, state) });
  try {
    for (let i = 0; i < look.gather; i++) {
      look.stand(i);
      state.facing = pbLmTurnTo(user, target, state.facing, 0.25);
      state.power = pbLmChargeGrowth(i, look.gather);
      yield;
    }
    user.melee = true;
    b.threat(user, target, 'dash');
    b.sfx('dash', 0.8, user.x, 0.95);
    yield* pbLmChargeAt(b, user, target, state, {
      speed: 7,
      ticks: 26,
      onStep: (i) => {
        if (look.rush) look.rush(i);
        else pbMtLoop(user, 'Drift');
        if (i % 3 === 0) user.afterimage(look.trail, 9);
      },
    });
    yield* look.strike(land, state);
    if (!dealt && !clashed) b.miss(target, move);
    pbLmReleaseShot(user);
    for (let i = 8; i-- > 0; ) {
      state.power = Math.min(state.power, i / 8);
      yield;
    }
  } finally {
    vis.dead = true;
    user.melee = false;
    user.freezeFrame = null;
  }
}

/** A fist gathering its power, drawn back overhead: the frames of PalmThrust before the punch. */
const pbMtFistUp = (user) => (i) => pbMtHold(user, 'PalmThrust', i < 8 ? 0 : 1);

/* --------------------------------------------------------------------------------------------------------- Thunder Punch */

/** Lightning crackling out of `at`, up to `reach` away: three short crooked bolts, elsewhere every 3 ticks. */
function pbMtDrawCrackle(ctx, at, reach, t, k, colours) {
  for (let n = 0; n < 3; n++) {
    const draw = Math.floor(t / 3) * 7 + n * 31, a = pbLmNoise(draw) * Math.PI * 2, r = reach * (0.6 + 0.4 * pbLmNoise(draw + 1));
    pbMtDrawBolt(ctx, at, { x: at.x + Math.cos(a) * r, y: at.y + Math.sin(a) * r }, t, k * 0.7, n + 3, true, colours);
  }
}

function* pbMtThunderPunch(b, user, target, move, helpers) {
  const k = pbMtScale(user), { glow } = helpers;
  const stand = pbMtFistUp(user);
  yield* pbMtCloseIn(b, user, target, move, helpers, {
    gather: 20,
    stand: (i) => {
      if (i === 0) b.sfx('elec_charge', 0.8, user.x);
      stand(i);
      pbLmInflow(b, pbMtHand(user), PB_MT_STOPS.bolt, { near: 10, far: 24 });
    },
    trail: [255, 236, 110],
    draw: (ctx, t, fx, { power }) => {
      const hand = pbMtHand(user);
      glow(ctx, hand.x, hand.y, 17 * k * power, [255, 225, 90], 0.75);
      pbMtDrawCrackle(ctx, hand, 15 * k * power, t, k, PB_MT_BOLTS.yellow);
    },
    *strike(land) {
      yield* pbMtPlay(user, 'PalmThrust', {
        2: () => b.sfx('whirl', 0.6, user.x, 1.2),
        4: () => {
          // (the engine plays one of two versions, 1 and 12% or 1.1 and 20%: this is as strong as they are together)
          if (land({ frac: 1.05, kb: 4.4, hitstop: 11, shake: 0.85, punch: 0.18, fx: 'elec', status: { s: 'par', p: 0.16 } }) <= 0) return;
          b.sfx('zap', 1, target.x);
          b.sfx('thunder', 0.5, target.x, 1.4);
          // the sheet's bolt comes down on the target, and lightning goes on crackling over it
          pbMtBurst(b, 'bolt.ground', { x: target.x, y: target.y }, { k: Math.max(k, (target.bodyH * 1.5) / 77) * 1.15, ticks: 6 });
          const life = 26, reach = target.bodyH * 0.7;
          pbMtVisual(b, { layer: 'top', owner: 'arena', life, draw: (ctx, t, age) => !target.hidden && pbMtDrawCrackle(ctx, pbLmBody(target), reach * (1 - age / life), t, k, PB_MT_BOLTS.yellow) });
          pbLmSparks(b, pbLmBody(target), PB_MT_STOPS.bolt, 18);
        },
      }, { from: 2 });
    },
  });
}

/* ------------------------------------------------------------------------------------------------------------ Fire Punch */

function* pbMtFirePunch(b, user, target, move, helpers) {
  const k = pbMtScale(user), { glow } = helpers, stand = pbMtFistUp(user);
  let blast = null; // the tick the fire bursts out of its fist
  yield* pbMtCloseIn(b, user, target, move, helpers, {
    gather: 20,
    stand: (i) => {
      if (i === 0) {
        b.sfx('flame_start', 0.85, user.x);
        b.sfx('fire_charge', 0.8, user.x, 0.95);
      }
      stand(i);
      pbLmInflow(b, pbMtHand(user), PB_FIRE_EMBERS, { near: 10, far: 24, size: [1, PB_FLAME_SPARK] }); // (sparks: larger ones would burn on where its fist was)
    },
    trail: [255, 130, 40],
    draw: (ctx, t, fx, { power, facing }) => {
      const hand = pbMtHand(user), r = 5.5 * k * power, gone = blast === null ? -1 : (b.tick - blast) / 16;
      glow(ctx, hand.x, hand.y, 22 * k * power, [255, 140, 40], 0.6);
      if (gone >= 0 && gone < 1) pbFxPieceAt(ctx, pbFxFrame(fx.fire.stream, t, 2), hand, k * (0.9 + 0.35 * gone), { ...pbFxToward(pbLmAngle(hand, pbLmBody(target))), alpha: 2 - 2 * gone });
      else {
        // it licks up from the fist while it stands, and streams back as it rushes in
        const flow = user.melee ? { x: -Math.cos(facing), y: -Math.sin(facing) } : PB_FIRE_UP;
        pbDrawFire(ctx, hand.x, hand.y, (dx, dy) => pbFireBallHeat(dx, dy, r, flow), r * 3.5, t, flow, r * 0.2);
      }
    },
    *strike(land) {
      yield* pbMtPlay(user, 'PalmThrust', {
        2: () => b.sfx('whirl', 0.6, user.x, 0.9),
        4: () => {
          blast = b.tick;
          b.sfx('explosion', 0.7, user.x, 1.3);
          if (land({ frac: 1, kb: 6.5, hitstop: 16, shake: 1.25, punch: 0.32, fx: 'fire', status: { s: 'brn', p: 0.1 } }) <= 0) return;
          b.sfx('dbvc_fist_slam', 0.9, target.x);
          b.flash([255, 230, 180], 0.25, 6);
          b.decals.scorch(target.x, target.y, 7);
          pbLmBurst(b, target, { stops: PB_FIRE_EMBERS, count: 26, ring: 46, speed: [1.2, 4] });
        },
      }, { from: 2, slow: 1.15 });
    },
  });
}

/* ------------------------------------------------------------------------------------------------------------- Ice Punch */

/** The sheet's sweep of ice, tick by tick: it shoots up as the fist lands. */
const PB_MT_ICE_SWEEP = [0, 0, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4];
const PB_MT_ICE = [[0, [255, 255, 255], 1], [0.4, [150, 215, 255], 1], [1, [66, 168, 232], 0]];

/** The ice that breaks out where its fist lands, upwards as the blow goes: crystals [leaning from straight up, length, width, ticks late],
 *  in sheet pixels. */
const PB_MT_ICE_BURST = [[1.9, 22, 8, 3], [-1.95, 20, 8, 3], [1.35, 32, 10, 2], [-1.3, 28, 9, 2], [0.85, 42, 11, 1], [-0.8, 36, 11, 1], [-0.3, 46, 12, 0], [0.3, 54, 14, 0]]; // prettier-ignore
const PB_MT_ICE_STANDS = 26; // ticks, then it shatters

function pbMtIceBurst(b, target, facing, k) {
  const size = Math.min(k, target.bodyH / 30), up = Math.cos(facing) * 0.3 - Math.PI / 2; // (no larger than a small target can bear)
  const root = () => {
    const at = pbLmBody(target);
    return { x: at.x - Math.cos(facing) * target.radius * 0.4, y: at.y + target.bodyH * 0.12 };
  };
  pbMtVisual(b, {
    layer: 'top',
    owner: 'arena',
    life: PB_MT_ICE_STANDS + 5,
    draw: (ctx, t, age) => {
      if (target.hidden) return;
      const { x, y } = root(), left = Math.min(1, (PB_MT_ICE_STANDS + 5 - age) / 5);
      for (const [lean, length, width, late] of PB_MT_ICE_BURST) {
        // (their lower ends cross, so that they stand as one block)
        const long = length * size * left * Math.min(1, Math.max(0, age - late) / 4), a = up + lean;
        pbDrawCrystal(ctx, x + Math.cos(a) * long * 0.32, y + Math.sin(a) * long * 0.32, long, width * size * left, a, PB_STRIKE.ice);
      }
    },
    update: (age) => {
      if (age !== PB_MT_ICE_STANDS) return false;
      const { x, y } = root();
      b.sfx('shatter', 0.7, x, 1.1);
      for (const [lean, length] of PB_MT_ICE_BURST)
        for (const share of [0.2, 0.45, 0.7]) {
          const a = up + lean, v = 1 + 2 * share, far = length * size * share;
          b.fx.add({ x: x + Math.cos(a) * far, y: y + Math.sin(a) * far, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.6, grav: 0.14, life: 16 + Math.round(12 * share), size: 3.2 - share, stops: PB_MT_ICE, shape: 'shard', rot: a, glow: 0.6 });
        }
      return false;
    },
  });
}

function* pbMtIcePunch(b, user, target, move, helpers) {
  const k = pbMtScale(user), rng = b.vrng, { glow } = helpers;
  yield* pbMtCloseIn(b, user, target, move, helpers, {
    gather: 22,
    stand: (i) => {
      if (i === 0) {
        b.sfx('st27pc_ice_charge', 0.7, user.x, 0.85);
        b.sfx('dbv4g_ice_form', 0.6, user.x, 0.9);
      }
      pbMtHold(user, 'Uppercut', i < 10 ? 0 : 1);
      const hand = pbMtHand(user), a = rng.range(0, Math.PI * 2), r = rng.range(12, 24) * k;
      if (i % 2 === 0) b.fx.add({ x: hand.x + Math.cos(a) * r, y: hand.y + Math.sin(a) * r, vx: (-Math.cos(a) * r) / 9, vy: (-Math.sin(a) * r) / 9, life: 9, size: 2, stops: PB_MT_ICE, shape: 'shard', rot: a, glow: 0.6 });
    },
    trail: [150, 215, 255],
    draw: (ctx, t, fx, { power }) => {
      const hand = pbMtHand(user);
      glow(ctx, hand.x, hand.y, 18 * k * power, [130, 210, 255], 0.75);
      pbFxPieceAt(ctx, fx.star.eight[t % 12 < 6 ? 0 : 2], hand, k * 0.9 * power);
    },
    *strike(land, { facing }) {
      yield* pbMtPlay(user, 'Uppercut', {
        // the sheet's sweep of ice rises with its fist, out of the ground before it
        2: () => {
          b.sfx('mf_b_whoosh', 0.7, user.x, 0.8);
          b.sfx('st27pc_ice_burst', 0.8, user.x, 0.9);
          const at = { x: user.x, y: user.y - user.z }, flip = Math.cos(facing) < 0;
          pbMtVisual(b, { layer: 'top', owner: 'arena', life: PB_MT_ICE_SWEEP.length, draw: (ctx, t, age, fx) => pbFxPieceAt(ctx, fx.ice.arc[PB_MT_ICE_SWEEP[age] ?? 4], at, k, { flip }) });
        },
        3: () => {
          if (land({ frac: 1, kb: 5.2, hitstop: 12, shake: 1.2, punch: 0.28, fx: 'ice', launch: 1.5 }) <= 0) return;
          b.sfx('st27pa2_ice_hammer', 0.8, target.x, 0.8);
          b.flash([210, 240, 255], 0.16, 5);
          b.frost(target.x, target.y + 1, 14 * k);
          pbMtIceBurst(b, target, facing, k);
          for (let n = 0; n < 16; n++) {
            const a = rng.range(0, Math.PI * 2), v = rng.range(1.5, 4.5), at = pbLmBody(target);
            b.fx.add({ x: at.x, y: at.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, grav: 0.12, life: rng.int(16, 28), size: rng.range(1.6, 3), stops: PB_MT_ICE, shape: 'shard', rot: a, glow: 0.6 });
          }
          if (target.hp > 0 && !b.over && b.rng.chance(0.1)) b.freeze(target);
        },
      }, { from: 1 });
    },
  });
}

/* ----------------------------------------------------------------------------------------------------------- Drain Punch */

const PB_MT_LIFE = [[0, [225, 255, 225], 1], [0.2, [120, 245, 150], 1], [1, [30, 180, 90], 0.4]];

function* pbMtDrainPunch(b, user, target, move, helpers) {
  const k = pbMtScale(user), rng = b.vrng, { glow } = helpers;
  let since = null; // the tick it begins to drain the target
  yield* pbMtCloseIn(b, user, target, move, helpers, {
    gather: 18,
    stand: (i) => {
      if (i === 0) {
        b.sfx('heal', 0.4, user.x, 0.7);
        b.sfx('fight', 0.6, user.x);
      }
      pbMtHold(user, 'LifeGrab', i < 9 ? 0 : 1);
      pbLmInflow(b, pbMtHand(user), PB_MT_LIFE, { near: 10, far: 24 });
    },
    trail: [90, 230, 140],
    draw: (ctx, t, fx, { power }) => {
      const hand = pbMtHand(user);
      glow(ctx, hand.x, hand.y, 18 * k * power, [90, 235, 140], 0.7);
      if (since === null || target.hidden) return;
      // the sheet's whirl turns between its hand and the target, however far that has been knocked back
      const n = Math.floor((b.tick - since) / 3), to = pbLmBody(target), piece = fx.swirl.life[n < 2 ? n : 2 + (n % 2)];
      const long = Math.max(0.6, Math.min(1.5, pbLmDistance(hand, to) / (74 * k)));
      pbFxPieceAt(ctx, piece, hand, k * long, { ...pbFxToward(pbLmAngle(hand, to)), alpha: power });
    },
    *strike(land, state) {
      b.sfx('whirl', 0.6, user.x);
      for (let i = 0; i < 4; i++) yield;
      const got = land({ frac: 1, kb: 4.5, hitstop: 14, shake: 1, punch: 0.24, fx: 'spark', launch: 1.5 });
      pbMtHold(user, 'LifeGrab', 2);
      if (got > 0) {
        b.sfx('skull_impact', 0.9, target.x, 1.1);
        since = b.tick;
      }
      // the strength it takes flows over to it
      for (let i = 0; i < (got > 0 ? 30 : 10); i++) {
        pbMtHold(user, 'LifeGrab', i < 4 ? 2 : 3);
        if (got > 0) {
          const from = pbLmBody(target), to = pbLmBody(user), x = from.x + rng.range(-10, 10), y = from.y + rng.range(-10, 10), life = rng.int(12, 18);
          b.fx.add({ x, y, vx: (to.x - x) / life, vy: (to.y - y) / life, life, size: rng.range(3, 5), size1: 2, stops: PB_MT_LIFE, shape: 'px', add: false, glow: 1 });
          if (i > 20) state.power = (30 - i) / 10;
        }
        yield;
      }
      if (got > 0) {
        pbLmHeal(b, user, Math.max(1, Math.round(got / 2)));
        pbLmSay(b, target, `${target.name} HAD ITS ENERGY DRAINED!`, '#9aff9a');
      }
      for (let i = 0; i < 12; i++) {
        pbMtHold(user, 'LifeGrab', i < 6 ? 4 : 5);
        if (got > 0) pbMtRim(user, [150, 255, 180]);
        yield;
      }
    },
  });
}

/* --------------------------------------------------------------------------------------------------------- Dynamic Punch */

function* pbMtDynamicPunch(b, user, target, move, helpers) {
  const k = pbMtScale(user), { glow, confuse } = helpers, stand = pbMtFistUp(user);
  let since = null; // the tick its fists begin to fly
  yield* pbMtCloseIn(b, user, target, move, helpers, {
    gather: 30,
    stand: (i) => {
      if (i === 0) b.sfx('skull_charge', 0.7, user.x, 0.55);
      if (i === 26) b.glint?.(user);
      stand(i);
      pbLmInflow(b, pbMtHand(user), PB_MT_STOPS.cyan, { near: 12, far: 30 });
      b.dimT = 0.25 * Math.min(1, i / 12);
    },
    trail: [90, 200, 255],
    draw: (ctx, t, fx, { power }) => {
      const hand = pbMtHand(user);
      glow(ctx, hand.x, hand.y, 18 * k * power, [90, 210, 255], 0.75);
      if (since === null) return;
      const c = pbLmBody(user), way = pbLmAngle(c, pbLmBody(target));
      pbFxPieceAt(ctx, pbFxFrame(fx.fists.barrage, b.tick - since, 2), { x: c.x + Math.cos(way) * 8 * k, y: c.y + Math.sin(way) * 8 * k }, k * 0.85, pbFxToward(way));
    },
    *strike(land, { facing }) {
      // a hail of fists...
      since = b.tick;
      let landed = 0;
      for (let i = 0; i < 28; i++) {
        pbMtHold(user, 'PsiPalm', [1, 3, 4, 5][Math.floor(i / 3) % 4]);
        if (i % 6 === 2) {
          b.sfx('whirl', 0.4, user.x, 1.3);
          if (land({ frac: 0.08, kb: 0.4, hitstop: 2, shake: 0.25, fx: 'spark', stream: true }) > 0) landed++;
        }
        yield;
      }
      // ...and one last blow with all its strength, which leaves the target's head spinning
      since = null;
      yield* pbMtPlay(user, 'PalmThrust', {
        4: () => {
          if (land({ frac: 1 - 0.08 * landed, kb: 3.8, hitstop: 16, shake: 1.3, punch: 0.32, fx: 'spark' }) <= 0) return;
          const at = pbLmBody(target);
          b.sfx('explosion', 0.9, target.x, 0.8);
          b.sfx('skull_impact', 0.9, target.x, 0.7);
          b.flash([200, 235, 255], 0.2, 6);
          pbMtBurst(b, 'star.four', at, { k: k * 2.2, ticks: 5, grow: 0.5, angle: facing });
          pbLmBurst(b, target, { stops: PB_MT_STOPS.cyan, count: 26, ring: 70, speed: [1.5, 5] });
          for (let n = 0; n < 5; n++) b.decals.crack(target.x, target.y + 2, b.vrng.range(8, 16), b.vrng.range(0, Math.PI * 2));
          if (target.hp > 0) confuse(b, target);
        },
      }, { from: 2, slow: 1.2 });
    },
  });
}

/* ------------------------------------------------------------------------------------------------------------- Iron Tail */

const PB_MT_STEEL = [[0, [255, 255, 255], 1], [0.4, [205, 220, 240], 1], [1, [110, 130, 165], 0]];

function* pbMtIronTail(b, user, target, move, helpers) {
  const k = pbMtScale(user), { glow } = helpers;
  /** The end of its tail, held out behind it as it stands ready. */
  const tail = (facing) => ({ x: user.x - (Math.cos(facing) < 0 ? -1 : 1) * 18 * k, y: user.y - user.z - 20 * k });
  yield* pbMtCloseIn(b, user, target, move, helpers, {
    gather: 18,
    stand: (i) => {
      if (i === 0) b.sfx('shell_hit', 0.4, user.x, 1.6);
      if (i === 10) b.sfx('twinkle', 0.5, user.x, 0.7);
      pbMtHold(user, 'TailLash', 0);
      pbLmInflow(b, tail(user.ang), PB_MT_STEEL, { near: 8, far: 22 });
    },
    trail: [215, 225, 245],
    draw: (ctx, t, fx, { power, facing }) => {
      if (user.melee) return;
      // it turns to steel: a gleam runs over it
      const at = tail(facing);
      glow(ctx, at.x, at.y, 16 * k * power, [225, 235, 255], 0.7);
      if (t % 16 < 10) pbDrawGlint(ctx, at.x, at.y, 12 * k * (power - 0.3), PB_STRIKE.steel);
    },
    *strike(land) {
      yield* pbMtPlay(user, 'TailSlam', {
        1: () => b.sfx('whirl', 0.7, user.x, 1.4),
        // over it goes, and the tail swings through under it, a blade of steel that ends on the target
        5: () => {
          const from = pbLmBody(user), to = pbLmBody(target), turn = Math.cos(user.ang) < 0 ? 1 : -1;
          pbSteelSwing(b, from.x, from.y, Math.max(26 * k, pbLmDistance(from, to)), pbLmAngle(from, to) - turn * 2.6, turn * 2.7);
        },
        6: () => {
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

/* ---------------------------------------------------------------------------------------------------------- Zen Headbutt */

function* pbMtZenHeadbutt(b, user, target, move, helpers) {
  const k = pbMtScale(user), { glow } = helpers;
  yield* pbMtCloseIn(b, user, target, move, helpers, {
    gather: 26,
    stand: (i) => {
      if (i === 0) {
        pbMtEyes(b, user);
        b.sfx('psy_loop', 0.7, user.x, 0.9);
      }
      pbMtHold(user, 'PsyLunge', 0);
      pbLmInflow(b, user.pt('head'), PB_MT_STOPS.psychic, { near: 12, far: 30 });
    },
    // it flies head first
    rush: (i) => pbMtHold(user, 'PsyLunge', 1 + (Math.floor(i / 3) % 5)),
    trail: [190, 110, 255],
    draw: (ctx, t, fx, { power, facing }) => {
      // the power of its mind burns round its head
      const head = user.pt('head'), at = { x: head.x + Math.cos(facing) * 4 * k, y: head.y + Math.sin(facing) * 3 * k };
      glow(ctx, at.x, at.y, 22 * k * power, PB_MT_GLOW.violet, 0.75);
      pbFxPieceAt(ctx, fx.spark.scattered[0], at, k * 0.8 * power, { angle: (Math.floor(t / 3) % 4) * (Math.PI / 2), alpha: 0.9 });
      if (user.melee) pbFxPieceAt(ctx, pbFxFrame(fx.pulse.ring.slice(1, 4), t, 3), at, k * 0.55 * power, { alpha: 0.9 });
    },
    *strike(land, state) {
      const { facing } = state;
      if (land({ frac: 1, kb: 5.5, hitstop: 14, shake: 1, punch: 0.24, fx: 'dark', launch: 2.5, flinch: 0.2 }) > 0) {
        const at = pbLmBody(target);
        b.sfx('skull_impact', 1, target.x, 0.8);
        b.sfx('m8b_psy_burst', 0.8, target.x);
        b.flash([230, 200, 255], 0.16, 6);
        pbMtBurst(b, 'burst.dark', { x: at.x - Math.cos(facing) * target.radius * 0.6, y: at.y - Math.sin(facing) * target.radius * 0.4 }, { k: k * 1.2, ticks: 5, grow: 0.2 });
        pbMtRing(b, target, k * 1.3);
        pbLmBurst(b, target, { stops: PB_MT_STOPS.psychic, count: 22, ring: 60 });
        state.power = 0; // (it has all gone into the blow)
      }
      yield* pbMtPlay(user, 'PsyLunge', {}, { from: 5, slow: 1.3 });
    },
  });
}
