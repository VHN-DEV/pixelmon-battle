// Engine patch 109-luxray-moves: Luxray's runs at the foe within a ball of lightning (what each shows: prelude.js). Each keeps its move's
// own rules, as Zeraora's do (patch 95): the way it covers, the blow, the paralysis, the harm it does itself.

function* pbLxSpark(b, user, target, move, helpers) {
  const k = user.scale, size = pbLxSize(user), { glow } = helpers; // prettier-ignore
  /** The ball round it is as large as it is long. */
  const ball = (user.bodyH * 0.72) / 24;
  yield* pbTfRush(b, user, target, move, helpers, {
    drawnWith: pbLxVisual,
    runs: true,
    sounds: ['zap', 'elec_loop'],
    gather: 24,
    stand: (i, { power }) => {
      pbLxCrouches(user, i);
      pbPkGather(b, user, i, power, PB_LX_BLUE);
    },
    rush: { speed: 7, ticks: 36, turn: 0.2, gap: 2 },
    fly: (i) => {
      pbLxRuns(user, i);
      if (i % 3 === 0) user.afterimage(PB_LX_BLUE.light, 8);
      if (i % 4 === 0) b.decals.scorch(user.x, user.y + 1, 2);
    },
    // its blaze streams off behind it, over the ground
    visual: { y: () => user.y - 1.5 },
    behind: (ctx, t, { blaze: { stream } }, { power, facing, isFlying }) => {
      const at = pbTfMiddle(user);
      glow(ctx, at.x, at.y, user.bodyH * 1.3, PB_LX_BLUE.light, 0.6 * power);
      if (isFlying) pbFxPieceAt(ctx, pbFxFrame(stream, t, 3), at, size * 1.35, { ...pbFxToward(facing), alpha: 0.85 * power });
    },
    over: (ctx, t, { sphere: { blue } }, { power }) => {
      const at = pbTfMiddle(user);
      pbFxPieceAt(ctx, pbFxFrame(blue, t, 3), at, ball * Math.min(1, power * 1.2), {
        alpha: 0.9 * power,
        angle: (Math.floor(t / 3) * Math.PI) / 2,
      });
      pbPkDrawThreads(ctx, at, user.bodyH * 0.6, user.bodyH * 1.1 * power, 4, t, k * 0.7, PB_LX_BLUE);
    },
    blow: { kb: 2, hitstop: 12, shake: 0.8, punch: 0.2, fx: 'blueelec', status: { s: 'par', p: 0.3 } },
    strike: () => {
      pbPkStrikes(b, target, 1.3, PB_LX_BLUE);
      b.flash(PB_LX_BLUE.flash, 0.2, 5);
      b.sfx('thunder', 0.5, target.x, 1.4);
    },
    leave: (i) => pbZrHold(user, 'Lands', Math.min(4, 1 + Math.floor(i / 3))),
    after: () => {},
  });
}

/** The golden ball bursts at `at`, up to `r` large: under everybody, so that they are seen in it, and faintly over them. */
function pbLxBallBursts(b, at, r) {
  const LIFE = 18;
  for (const [place, alpha] of [
    [PB_ZE_UNDER, 0.95],
    [{ layer: 'top' }, 0.25],
  ])
    // prettier-ignore
    pbLxVisual(b, {
      ...place,
      life: LIFE,
      draw: (ctx, t, age, { ball: { great } }) => {
        // it swells, and grows paler from its rim to its heart
        const piece = great[Math.max(1, 4 - Math.floor(age / 3))];
        pbFxPieceAt(ctx, piece, at, (r * pbLmEaseOut(Math.min(1, (age + 3) / 10))) / (piece.h * 0.4), { alpha: alpha * Math.min(1, (LIFE - age) / 8) });
      },
    });
}

function* pbLxWildCharge(b, user, target, move, helpers) {
  const k = user.scale, { glow, slam } = helpers; // prettier-ignore
  yield* pbTfRush(b, user, target, move, helpers, {
    drawnWith: pbLxVisual,
    runs: true,
    sounds: ['thunder', 'elec_loop'],
    stagger: 12,
    gather: 40,
    stand: (i, { power }) => {
      if (i < 28) pbZrHold(user, 'HeadDown', Math.floor(i / 10));
      else pbLxBraces(user, i);
      pbPkGather(b, user, i, power, PB_LX_YELLOW);
    },
    rush: { speed: 7, ticks: 52, turn: 0.1, gap: 2 },
    fly: (i) => {
      pbLxRuns(user, i);
      if (i % 2 === 0) pbLmSparks(b, pbTfMiddle(user), PB_LX_YELLOW.stops, 2, [1, 3]);
      if (i % 3 === 0) user.afterimage(PB_LX_YELLOW.light, 8);
      b.decals.scorch(user.x, user.y + 1, 2);
    },
    // the ball, and it within; more than 1 behind it: nearer, 2.5D draws it on its card, over the effect the move has there
    visual: { y: () => user.y - 1.5 },
    behind: (ctx, t, { ball: { great } }, { power, isFlying }) =>
      pbFxPieceAt(
        ctx,
        great[Math.floor(t / 4) % 2 ? 3 : 4],
        pbTfMiddle(user),
        ((user.bodyH * 0.95) / (Math.floor(t / 4) % 2 ? 62 : 48)) * (isFlying ? 1 : power),
        { alpha: 0.9 * power },
      ),
    over: (ctx, t, fx, state) => {
      const at = pbTfMiddle(user);
      glow(ctx, at.x, at.y, user.bodyH * 1.6, PB_LX_YELLOW.light, 0.5 * state.power);
      pbPkDrawThreads(ctx, at, user.bodyH * 0.6, user.bodyH * 1.35 * state.power, 6, t, k * 0.9, PB_LX_YELLOW);
    },
    blow: { kb: 7, hitstop: 16, shake: 1.3, punch: 0.3, fx: 'elec', launch: 3.2 },
    strike: ({ facing }) => {
      pbLxBallBursts(b, pbLmBody(target), Math.max(38 * k, target.bodyH * 0.8));
      pbPkStrikes(b, target, 1.6, PB_LX_YELLOW);
      slam(b, target.x, target.y, 1.2, { ang: facing, sfx: false, ringCol: '#fff07a' });
      b.flash(PB_LX_YELLOW.flash, 0.3, 6);
      b.decals.scorch(target.x, target.y + 1, 12);
      b.sfx('thunder', 1, target.x);
      b.sfx('st27pd2_thunder_hit', 0.8, target.x, 0.85);
    },
    leave: (i) => pbZrHold(user, 'Winces', Math.min(2, Math.floor(i / 5))),
    after: (dealt) => pbTfRecoil(b, user, dealt, 4),
  });
}
