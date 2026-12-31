// Engine patch 125-hypno-moves: Hypno's looks of the moves it does with its hands and its head (what each shows: prelude.js). Each keeps its move's own
// rules: the reach, the damage, and what else the engine's version does.

/* ----------------------------------------------------------------------------------------------------------- Shadow Ball */

/** It draws back, its hand over the ball, and pushes it off with its palm. */
const PB_HY_ORB = {
  gathers: (user, i) => pbGgPlay(user, 'Palms', i, 0, 1, 17),
  throws: (user, n) => pbMtHold(user, 'Palms', n < 4 ? 2 : n < 12 ? 3 : 4),
  ball: () => PB_HY_FX.ready && PB_HY_FX.ball.night,
};
function* pbHyShadowBall(b, user, target, move, helpers) {
  yield* pbGvShadowBall(b, user, target, move, helpers, PB_HY_ORB);
}

/* ------------------------------------------------------------------------------------------------------------ Psycho Cut */

/** It cuts down and back up in turn, as often and as hard as Mewtwo (patch 54). */
const PB_HY_CUTTER = {
  visual: pbHyVisual,
  cuts: PB_MT_CUTS.map(({ at, frac }, n) => ({ at, frac, frame: n % 2 ? 3 : 1, arcs: n < 4 ? ['violetArc'] : ['pinkArc', 'violetArc'] })),
  gathers: (user) => pbMtHold(user, 'HandCut', 0),
  dances: (user, i, now) => pbMtHold(user, 'HandCut', now.at === 21 && i > 25 ? 0 : now.frame), // (it winds up for the last)
  drawHands(ctx, fx, user, { on, now }, facing, k, glow) {
    const { x, y } = pbMtHand(user);
    glow(ctx, x, y, 14 * k * on, [255, 90, 240], now ? 0.4 : 0.8);
  },
  drawCut(ctx, { cut: { blade } }, cut, arc, how, k) {
    const { flip, angle } = pbFxToward(cut.way);
    pbFxPieceAt(ctx, blade[Math.floor(cut.flown / 3) % 2], cut, k * 0.75 * cut.size, { ...how, flip, angle: angle + how.angle });
  },
}; // prettier-ignore
function* pbHyPsychoCut(b, user, target, move, helpers) {
  yield* pbMtPsychoCut(b, user, target, move, helpers, PB_HY_CUTTER);
}

/* ---------------------------------------------------------------------------------------------------------- Zen Headbutt */

function* pbHyZenHeadbutt(b, user, target, move, helpers) {
  const k = pbHySize(user), GATHER = 26, LIGHT = [255, 80, 236]; // prettier-ignore
  yield* pbMtCloseIn(b, user, target, move, helpers, {
    gather: GATHER,
    stand: (i) => {
      if (i === 0) {
        pbMtEyes(b, user);
        b.sfx('psy_loop', 0.7, user.x, 0.9);
      }
      pbGgPlay(user, 'SitsStill', i, 0, 3, 8, true);
      pbLmInflow(b, user.pt('head'), PB_HY_STOPS.mind, { near: 10, far: 28 });
    },
    rush: (i) => pbGgPlay(user, 'Sprints', i, 0, 5, 3, true),
    trail: LIGHT,
    draw: (ctx, t, fx, { power }) => {
      const head = user.pt('head'), brow = { x: head.x, y: head.y - 5 * user.scale }; // prettier-ignore
      helpers.glow(ctx, brow.x, brow.y, 24 * k * power, LIGHT, 0.6);
      // the power of its mind whirls in from all round, and closes on its head
      if (PB_HY_FX.ready) pbFxPieceAt(ctx, pbFxOnce(PB_HY_FX.zen.whirl, power * 0.99), brow, k * (1.25 - 0.35 * power), { angle: t * 0.25, alpha: Math.min(1, power * 3) });
    },
    *strike(land, state) {
      const { facing } = state;
      // it dips under the target, and springs up out of the ground at it
      for (let i = 0; i < 5; i++) {
        pbMtHold(user, 'Springs', 0);
        yield;
      }
      pbHyBurst(b, 'zen.dust', { x: user.x, y: user.y }, { k, ticks: 5 });
      pbLmSparks(b, { x: user.x, y: user.y - 2 }, PB_HY_STOPS.earth, 10, [1, 3]);
      if (land({ frac: 1, kb: 5.5, hitstop: 14, shake: 1, punch: 0.24, fx: 'psychic', launch: 2.5, flinch: 0.2 }) > 0) {
        const at = pbLmBody(target);
        b.sfx('skull_impact', 1, target.x, 0.8);
        b.sfx('m8b_psy_burst', 0.8, target.x);
        b.flash([255, 210, 250], 0.14, 5);
        pbHyBurst(b, 'zen.whirl', at, { from: 1, k: pbHyCovers(user, target, 44), ticks: 5, grow: 0.4 });
        pbLmBurst(b, target, { stops: PB_HY_STOPS.mind, count: 20, ring: 56 });
      }
      state.power = 0; // (it has all gone into the blow)
      for (let i = 0; i < 18; i++) {
        pbMtHold(user, 'Springs', i < 5 ? 1 : i < 10 ? 2 : 3);
        user.z = Math.sin(((i + 1) / 19) * Math.PI) * 14 * user.scale;
        pbLmStep(b, user, facing + Math.PI, 1.6 * 0.88 ** i);
        yield;
      }
      user.z = 0;
    },
  });
} // prettier-ignore

/* --------------------------------------------------------------------------------------------------------------- Punches */

const PB_HY_SWINGS = {
  winds: (user) => pbMtHold(user, 'LongJab', 0),
  runs: (user, i) => pbGgPlay(user, 'Sprints', i, 0, 5, 3, true),
  blow: ['AirPunch', 3, 4],
};
const PB_HY_ICE_FIST = { ...PB_GV_ICE_FIST, draw: pbRcJet('blue', PB_HY_FX, 'AirPunch') };
const pbHySparks = pbRcJet('yellow', PB_HY_FX, 'AirPunch');
const PB_HY_THUNDER_FIST = {
  ...PB_GV_THUNDER_FIST,
  draw(ctx, hand, k, t, user, facing) {
    pbHySparks(ctx, hand, k, t, user, facing);
    pbMtDrawCrackle(ctx, hand, 14 * k, t, k, PB_MT_BOLTS.yellow);
  },
};
function* pbHyIcePunch(b, user, target, move, helpers) {
  yield* pbGvPunch(b, user, target, move, helpers, PB_HY_ICE_FIST, PB_HY_SWINGS);
}
function* pbHyThunderPunch(b, user, target, move, helpers) {
  yield* pbGvPunch(b, user, target, move, helpers, PB_HY_THUNDER_FIST, PB_HY_SWINGS);
}
function* pbHyFirePunch(b, user, target, move, helpers) {
  yield* pbGvPunch(b, user, target, move, helpers, PB_GV_FIRE_FIST, PB_HY_SWINGS);
}
