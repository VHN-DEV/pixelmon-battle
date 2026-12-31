// Engine patch 89-gardevoir-moves: Gardevoir's looks of its Ghost-type moves (what each shows: prelude.js). Each keeps its move's own rules, as those
// of cast-looks.js do.

/** Before its hands, clear of its face, where an orb of `radius` grows (state.k: 0..1). */
const pbGvBeforeHands = (user, radius) => (state) => {
  const hand = pbMtHand(user), ahead = radius * state.k;
  return { x: hand.x + Math.cos(state.facing) * ahead, y: hand.y + Math.sin(state.facing) * ahead * 0.5 };
};

/* ----------------------------------------------------------------------------------------------------------- Shadow Ball */

const PB_GV_NIGHT = [146, 84, 240];
const PB_GV_NIGHT_BOLTS = ['#5a22b4', '#b478ff', '#f4e8ff'];

/** What of Shadow Ball is Gardevoir's (Hypno's: patch 125): its poses, for tick i of gathering and as it throws (`n` ticks ago), and its ball,
 *  frames 22 px wide on the sheet. */
const PB_GV_ORB = {
  gathers: (user, i) => pbGgPlay(user, 'ShadowThrow', i, 0, 1, 14),
  throws: (user, n) => pbMtHold(user, 'ShadowThrow', n < 10 ? 2 : 3),
  ball: () => PB_GV_FX.ready && PB_GV_FX.shadow.ball,
};

function* pbGvShadowBall(b, user, target, move, { glow }, look = PB_GV_ORB) {
  const k = pbGvSize(user), radius = 11 * k, GATHER = 34;
  let flown = 0;
  yield* pbLmChargedOrb(b, user, target, move, glow, {
    from: pbGvBeforeHands(user, radius),
    gather: GATHER,
    radius,
    speed: 6,
    stops: PB_CH_STOPS.ghost,
    follow: 18,
    hit: { frac: 1, kb: 3.2, hitstop: 13, shake: 0.9, punch: 0.2, fx: 'ghost', burst: false, impact: true },
    gatherSfx: [['ghost', 0.8, 0.8]],
    fireSfx: [['ghost', 0.7, 1.3], ['wave', 0.5, 0.8]],
    onGather: (i) => look.gathers(user, i),
    hold: () => look.throws(user, 0),
    onFly(p) {
      if (flown++ < 18) look.throws(user, flown);
      pbLmInflow(b, p, PB_CH_STOPS.ghost, { near: 1, far: 7, life: 14, size: [1.6, 3.2] });
    },
    drawOrb(ctx, p, r, t) {
      const ball = look.ball();
      if (r < 0.6 || !ball) return;
      glow(ctx, p.x, p.y, r * 2.8, PB_GV_NIGHT, 0.85);
      pbFxPieceAt(ctx, pbFxFrame(ball, t, 4), p, r / 11, { angle: t * 0.12 });
      pbMtDrawCrackle(ctx, p, r * 1.7, t, k * 0.8, PB_GV_NIGHT_BOLTS);
    },
    onHit(dealt, at) {
      const wide = Math.max(target.bodyH, target.radius * 2);
      if (look.ball()) pbFxBurst(b, look.ball(), at, { k: k * 1.1, ticks: 3, grow: 0.7 });
      pbLmBurst(b, target, { stops: PB_CH_STOPS.ghost, count: 26, ring: 54, flash: [96, 44, 170] });
      for (const [ring, life] of [[1.1, 14], [1.7, 20]]) b.fx.add({ x: at.x, y: at.y, life, size: 6, size1: ring * wide, stops: PB_CH_STOPS.ghost, shape: 'ring', width: 3 });
      b.sfx('ghost', 0.9, at.x, 0.7);
    },
  }); // prettier-ignore
  pbTfRest(user);
}

/* ---------------------------------------------------------------------------------------------------------- Shadow Sneak */

/** It twirls, its arms out, and as it does turns into its shadow; the shadow stands up at the target's back, its arms out. */
const PB_GV_SNEAK = {
  visual: pbGvVisual,
  sinks(user, i) {
    pbMtHold(user, 'DarkTwirl', Math.min(6, Math.floor(i / 1.6)));
    if (i < 8) return;
    // (black, narrower and narrower, then only its eyes: the sheet's)
    user.alpha = 0;
    if (i === 8) pbGvBurst(user.b, 'shadow.sinks', { x: user.x, y: user.y - user.z }, { k: pbAbBody(user), ticks: 2 });
  },
  comesBack(user, i) {
    user.alpha = i < 6 ? 0 : 1;
    if (i === 0) pbGvBurst(user.b, 'shadow.rises', { x: user.x, y: user.y - user.z }, { k: pbAbBody(user), ticks: 2 });
    if (i >= 6) pbMtHold(user, 'DarkTwirl', i < 12 ? 6 : 7);
  },
  drawFace: (ctx, { shadow }, shade, k) => pbFxPieceAt(ctx, shadow.sinks[3], { x: shade.x, y: shade.y + 4 * k }, k * 0.7 * shade.on, { alpha: shade.swell > 0.2 ? 0 : 1 }),
  rises(user, target, n, tall) {
    const { b } = user, k = Math.max(pbAbBody(user), (target.bodyH * 1.15) / 54);
    const back = (Math.cos(user.ang) < 0 ? -1 : 1) * (target.radius + 10 * k); // (beside it, not hidden by its body)
    b.pbGvShade = { n, tall, k, x: target.x + back, y: target.y, tick: b.tick };
    if (n === 0 && tall < 0.35)
      pbGvVisual(b, {
        layer: 'depth',
        y: () => target.y - 0.5,
        owner: 'arena',
        update: () => b.tick > b.pbGvShade.tick + 1,
        draw(ctx, t, age, { shadow }) {
          const { n: frame, tall: high, k: size, x, y } = b.pbGvShade, piece = shadow.rises[Math.min(2, frame + 1)];
          ctx.save();
          ctx.translate(x, y + 1);
          ctx.scale(1, Math.max(0.05, high));
          pbFxPieceAt(ctx, piece, { x: 0, y: 0 }, size, { flip: Math.cos(user.ang) >= 0 }); // (it looks back at the target)
          ctx.restore();
        },
      });
  },
  bursts(b, target, k) {
    const at = pbLmBody(target);
    for (const ring of [30, 46]) b.fx.add({ x: at.x, y: at.y, life: 15, size: 5, size1: ring * k, stops: PB_CH_STOPS.ghost, shape: 'ring', width: 3 });
  },
  sfx: ['ghost', 'og11_dark_whoosh', 'ghost', 'ghost', 'st27pb_shadow_burst'],
}; // prettier-ignore
function* pbGvShadowSneak(b, user, target, move, helpers) {
  yield* pbDcShadowSneak(b, user, target, move, helpers, PB_GV_SNEAK);
}
