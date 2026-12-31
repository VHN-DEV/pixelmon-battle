// Engine patch 117-reuniclus-moves: Reuniclus's looks of the moves it does with its fists (what each shows: prelude.js). Each keeps its move's own rules:
// the reach, the damage, the burn, freeze, paralysis or confusion, and the clash of two who rush at each other.

/** It floats in at a rush, its arms trailing. */
const pbRcRuns = (user, i) => pbGgPlay(user, 'FloatDash', i, 0, 2, 4, true);

/* -------------------------------------------------------------------------------------------------------------- Strength */

/** A foe this many times as tall as it is too much even for its arms: that one it strikes. */
const PB_RC_LIFTS = 2.4;

/**
 * It has `foe` in its fist, and swings it over its head from one side of it to the other, as far as its arm reaches, and into the ground.
 * @param {number} way  the way it faces
 * @param {number} from  1: from before it to behind it, -1: from there back
 */
function* pbRcSlams(b, f, foe, way, from) {
  const TICKS = 13, apart = (f.radius + foe.radius) * 0.95 + 4 * pbRcSize(f), [up, down] = from > 0 ? [0, 1] : [4, 5];
  b.sfx('og11_dark_whoosh', 0.6, f.x, 0.9);
  for (let t = 1; t <= TICKS; t++) {
    const a = Math.PI * (t / TICKS) ** 1.6;
    pbMtHold(f, 'SlamsRound', t < TICKS - 1 ? up : down);
    pbLsCarry(b, foe, f.x + Math.cos(way) * Math.cos(a) * apart * from, f.y + Math.sin(way) * Math.cos(a) * apart * 0.6 * from, Math.sin(a) * f.bodyH * 1.1);
    foe.tilt = -from * (Math.cos(way) < 0 ? -1 : 1) * a * 0.9;
    if (t % 2) foe.afterimage([220, 255, 226], 7);
    yield;
  }
  Object.assign(foe, { tilt: 0, z: 0, vz: 0, sx: 1.3, sy: 0.7 });
  const at = { x: foe.x, y: foe.y + 1 }, k = pbRcSize(f);
  b.sfx('dbv4p_rock_slam', 0.8, at.x, 0.9);
  b.shakeAdd(0.5);
  b.decals.crater(at.x, at.y, 7 * k);
  for (let n = 0; n < 5; n++) b.decals.crack(at.x, at.y, b.vrng.range(9, 16) * k, b.vrng.range(0, Math.PI * 2));
  pbStrikeBurst(b, at.x, at.y - foe.bodyH * 0.3, Math.max(26 * k, foe.bodyH * 0.7), PB_STRIKE.gold, { life: 13, spikes: 8 });
  pbLmSparks(b, { x: at.x, y: at.y - 4 }, PB_FIRE_EMBERS, 16, [2, 5]);
} // prettier-ignore

/** Frames `first` to `last` of the pose it slams with, each as long as the pose says; `ends()`: it stops there. */
function* pbRcHoldsDown(f, first, last, ends = () => false) {
  const { durations } = f.anim_('SlamsRound');
  for (let n = first; n <= last; n++)
    for (let i = 0; i < durations[n] && !ends(); i++) {
      pbMtHold(f, 'SlamsRound', n);
      yield;
    }
}

function* pbRcStrength(b, user, target, move, helpers) {
  const k = pbRcSize(user);
  yield* pbMtCloseIn(b, user, target, move, helpers, {
    gather: 16,
    stand: (i) => pbGgPlay(user, 'Flexes', i, 0, 3, 4),
    rush: (i) => pbRcRuns(user, i),
    trail: [190, 255, 206],
    draw() {},
    *strike(land, { facing }) {
      const isHeld = () => pbLmCanHit(target) && pbLmDistance(user, target) <= user.radius + target.radius + 30;
      if (target.bodyH > user.bodyH * PB_RC_LIFTS) {
        yield* pbMtPlay(user, 'TwinFists', { 4: () => land({ frac: 1, kb: 6, hitstop: 14, shake: 1.1, punch: 0.26, fx: 'rock' }) > 0 && pbRcCracks(b, target, k) }, { from: 2 });
        return;
      }
      // it takes hold (or is parried, or grabs at nothing)...
      yield* pbMtPlay(user, 'Seizes', { 4: () => land({ frac: 0.2, kb: 0, hitstop: 5, shake: 0.3, fx: 'spark', stream: true }) > 0 && (user.pbRcHolds = target) }, { from: 2, slow: 0.8 });
      if (user.pbRcHolds !== target) return;
      user.pbRcHolds = null;
      // ...and slams it down behind it, and before it again
      const reach = (how) => b.hit(user, target, move, { hitstop: 10, fx: 'rock', impact: true, ...how });
      try {
        if (!isHeld()) return;
        yield* pbRcSlams(b, user, target, facing, 1);
        reach({ frac: 0.35, kb: 0, kbAng: facing + Math.PI, shake: 0.8, punch: 0.16, stream: true });
        yield* pbRcHoldsDown(user, 2, 3);
        if (!pbLmCanHit(target)) return;
        yield* pbRcSlams(b, user, target, facing, -1);
        reach({ frac: 0.45, kb: 5, kbAng: facing, shake: 1.1, punch: 0.26 });
        yield* pbRcHoldsDown(user, 6, 7);
      } finally {
        target.tilt = 0;
      }
    },
  });
} // prettier-ignore

/** What a blow of its fists too heavy for the ground leaves under fighter `f`. */
function pbRcCracks(b, f, k) {
  const at = pbLmBody(f);
  b.sfx('dbvc_fist_slam', 0.9, f.x);
  for (let n = 0; n < 5; n++) b.decals.crack(f.x, f.y + 1, b.vrng.range(9, 16) * k, b.vrng.range(0, Math.PI * 2));
  pbStrikeBurst(b, at.x, at.y, 34 * k, PB_STRIKE.gold, { life: 14, spikes: 8 });
}

/* ----------------------------------------------------------------------------------------------------------- Dizzy Punch */

function* pbRcDizzyPunch(b, user, target, move, helpers) {
  const k = pbRcSize(user);
  yield* pbMtCloseIn(b, user, target, move, helpers, {
    gather: 18,
    stand: (i) => {
      if (i === 0) b.sfx('whirl', 0.5, user.x, 0.8);
      pbGgPlay(user, 'StarPunch', i, 0, 1, 9);
      pbLmInflow(b, pbMtHand(user), PB_GV_STOPS.gold, { near: 9, far: 22, size: [1, 2] });
    },
    rush: (i) => pbRcRuns(user, i),
    trail: [255, 236, 150],
    draw: (ctx, t, fx, { power }) => pbRcDrawStar(ctx, pbMtHand(user), 9 * k * power, t),
    *strike(land) {
      yield* pbMtPlay(user, 'StarPunch', {
        2: () => b.sfx('mf4_whoosh', 0.8, user.x, 0.9),
        4() {
          if (land({ frac: 1, kb: 4, hitstop: 14, shake: 0.95, punch: 0.24, fx: 'spark', burst: false, impact: true }) <= 0) return;
          const at = pbLmBody(target);
          b.sfx('dbvc_fist_slam', 0.9, target.x, 1.1);
          b.sfx('og11_gem_shatter', 0.5, target.x, 1.4);
          b.flash([255, 246, 200], 0.16, 5);
          pbRcBurst(b, 'star.gold', at, { k: Math.max(k * 0.8, (Math.max(target.bodyH, target.radius * 2) * 1.3) / 81), ticks: 6, grow: 0.25 });
          pbLmSparks(b, at, PB_GV_STOPS.gold, 16, [1.5, 4.5]);
          if (target.hp > 0 && b.rng.chance(0.2)) helpers.confuse(b, target);
        },
      }, { from: 2 });
    },
  });
} // prettier-ignore

/* --------------------------------------------------------------------------------------------------------------- Punches */

/** Its arm shoots out as long as it is tall, its fist loaded low behind it before. */
const PB_RC_SWINGS = { winds: (user, i) => pbGgPlay(user, 'LoadsFist', i, 0, 3, 5), runs: pbRcRuns, blow: ['RocketFist', 0, 0] };

/** Lightning (`yellow`) or cold (`blue`) round its fist, that jets back along its arm as the fist flies, in the pose `blow` (Hypno's, out of
 *  its own `fx`: patch 125). */
const pbRcJet = (kind, fx = PB_RC_FX, blow = 'RocketFist') => (ctx, hand, k, t, user, facing) => {
  if (!fx.ready || k <= 0.05) return;
  const [ball, long, small] = fx.fist[kind], isLeft = Math.cos(facing) < 0;
  pbFxPieceAt(ctx, ball, hand, k * (0.9 + 0.15 * Math.sin(t * 0.8)), { angle: t * 0.5 });
  if (user.anim !== blow) return;
  const way = Math.abs(Math.cos(facing)) < 0.3 ? facing : isLeft ? Math.PI : 0; // (from the side its arm is drawn level)
  const jet = Math.floor(t / 3) % 2 ? long : small, back = (jet.w / 2 - 8) * k * 0.8;
  pbFxPieceAt(ctx, jet, { x: hand.x - Math.cos(way) * back, y: hand.y - Math.sin(way) * back - 2 * k }, k * 0.8, { angle: isLeft ? way + Math.PI : way, flip: isLeft });
}; // prettier-ignore

const pbRcSparks = pbRcJet('yellow');
const PB_RC_THUNDER_FIST = {
  ...PB_GV_THUNDER_FIST,
  draw(ctx, hand, k, t, user, facing) {
    pbRcSparks(ctx, hand, k, t, user, facing);
    pbMtDrawCrackle(ctx, hand, 14 * k, t, k, PB_MT_BOLTS.yellow);
  },
};
const PB_RC_ICE_FIST = { ...PB_GV_ICE_FIST, draw: pbRcJet('blue') };

function* pbRcThunderPunch(b, user, target, move, helpers) {
  yield* pbGvPunch(b, user, target, move, helpers, PB_RC_THUNDER_FIST, PB_RC_SWINGS);
}
pbRcDizzyPunch.drawnFlat = true; // (the 2.5D view would leave out its star)
function* pbRcIcePunch(b, user, target, move, helpers) {
  yield* pbGvPunch(b, user, target, move, helpers, PB_RC_ICE_FIST, PB_RC_SWINGS);
}
function* pbRcFirePunch(b, user, target, move, helpers) {
  yield* pbGvPunch(b, user, target, move, helpers, PB_GV_FIRE_FIST, PB_RC_SWINGS);
}
