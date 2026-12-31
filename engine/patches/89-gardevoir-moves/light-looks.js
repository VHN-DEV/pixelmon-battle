// Engine patch 89-gardevoir-moves: Gardevoir's looks of the moves made of light and lightning (what each shows: prelude.js). Each keeps its move's own
// rules, as those of cast-looks.js do.

/* ------------------------------------------------------------------------------------------------- Light Screen, Reflect */

/** Draws the pane `part` (rose, gold) of the sheet, or of another `fx` (Hypno's: patch 125), standing before it at a slant, as the way it faces;
 *  `open` 0..1 how far it has risen, `shut` faded. */
const pbGvDrawPane = (part, fx = PB_GV_FX) => (ctx, at, way, high, { open, shut, flash }, t) => {
  if (!fx.ready || open <= 0) return;
  const side = Math.cos(way) < 0 ? -1 : 1, wide = high * 0.62, panes = fx.pane[part], piece = flash > 0.75 ? panes[3] : panes[Math.floor(t / 5) % 3];
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.transform(wide / piece.w, -0.3 * side * (wide / piece.w), 0, (high * open) / piece.h, 0, 0);
  pbFxPieceAt(ctx, piece, { x: 0, y: -piece.h / 2 }, 1, { alpha: (0.78 + 0.22 * flash) * (1 - shut) });
  ctx.restore();
}; // prettier-ignore

const PB_GV_REFLECT = {
  kind: 'reflect',
  poses: (user, i) => pbGgPlay(user, 'GuardArm', i, 0, 2, 5),
  drawPane: pbGvDrawPane('rose'),
  light: [255, 150, 206],
  stops: PB_GV_STOPS.moon,
  says: ['REFLECT RAISED PHYSICAL DEFENSE!', '#ffc8e2'],
};
const PB_GV_LIGHT_SCREEN = {
  ...PB_GV_REFLECT,
  kind: 'light',
  drawPane: pbGvDrawPane('gold'),
  light: [255, 226, 110],
  stops: PB_GV_STOPS.gold,
  says: ['LIGHT SCREEN RAISED SP. DEF!', '#ffeaa0'],
};
function* pbGvReflect(b, user, target, move, helpers) {
  yield* pbEvReflect(b, user, target, move, helpers, PB_GV_REFLECT);
}
function* pbGvLightScreen(b, user, target, move, helpers) {
  yield* pbEvReflect(b, user, target, move, helpers, PB_GV_LIGHT_SCREEN);
}

/* ----------------------------------------------------------------------------------------------------------------- Swift */

/** A great golden star opens before the finger it points with, and breaks: small ones fly out of it at the target. */
function* pbGvSwift(b, user, target, move, helpers) {
  const k = pbGvSize(user), star = { size: 0, broken: null, at: null };
  const from = () => star.at || pbGvPointsAt(user, 24 * k * star.size);
  const visual = pbGvVisual(b, {
    layer: 'top',
    owner: 'arena',
    draw: (ctx, t, age, { gold }) => {
      const { x, y } = from();
      if (star.broken === null) {
        helpers.glow(ctx, x, y, 34 * k * star.size, [255, 226, 90], 0.6);
        pbFxPieceAt(ctx, gold.breaks[0], { x, y }, k * 0.72 * star.size, { angle: (1 - star.size) * 2.4 });
      } else if (b.tick - star.broken < 15) pbFxPieceAt(ctx, gold.breaks[1 + Math.floor((b.tick - star.broken) / 5)], { x, y }, k * 0.8);
    },
  });
  try {
    yield* pbEvSwift(b, user, target, move, helpers, {
      visual: pbGvVisual,
      from,
      winds(who, i) {
        pbGgPlay(who, 'StarPoint', i, 0, 3, 4);
        star.size = pbLmEaseOut(pbLmChargeGrowth(i, 14));
      },
      throws(who, i, last) {
        if (i === 0) {
          Object.assign(star, { at: from(), broken: b.tick });
          b.sfx('og11_gem_shatter', 0.5, who.x, 1.5);
          pbLmSparks(b, star.at, PB_GV_STOPS.gold, 14, [1.4, 4]);
        }
        if (i <= last + 10) pbMtHold(who, 'StarPoint', Math.min(6, 4 + Math.floor(i / 8)));
        else if (i === last + 11) pbTfRest(who);
      },
      sides: ({ gold }) => [gold.five[0], gold.five[0], gold.five[0]],
      flies: ({ age, n }) => ({ angle: age * 0.22 + n }),
    });
  } finally {
    visual.dead = true;
  }
} // prettier-ignore

/** A point `ahead` of the hand it points with. */
function pbGvPointsAt(user, ahead) {
  const hand = pbMtHand(user);
  return { x: hand.x + Math.cos(user.ang) * ahead, y: hand.y + Math.sin(user.ang) * ahead * 0.6 };
}

/* ----------------------------------------------------------------------------------------------------------- Charge Beam */

function* pbGvChargeBeam(b, user, target, move, { glow }) {
  const k = pbGvSize(user), GATHER = 26, FIRES = 26, LIGHT = [255, 226, 90], spark = { size: 0, beam: 0, to: null };
  let facing = pbLmAngle(user, target), dealt = 0;
  const visual = pbGvVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, { spark: { run, ball } }) => {
      if (user.hidden || spark.size < 0.02) return;
      const at = pbGvPointsAt(user, 4 * k * spark.size);
      glow(ctx, at.x, at.y, 24 * k * spark.size, LIGHT, 0.75);
      if (spark.beam > 0 && spark.to) {
        // the bolt writhes out of the ball in its hand to the target: another of the sheet's every 3 ticks
        const piece = run[2 + (Math.floor(t / 3) % 4)], long = pbLmDistance(at, spark.to), length = (piece.w - piece.px) * k;
        ctx.save();
        ctx.translate(at.x, at.y);
        ctx.rotate(pbLmAngle(at, spark.to));
        ctx.scale((long * spark.beam) / length, 1.4);
        pbFxPieceAt(ctx, piece, { x: 0, y: 0 }, k);
        ctx.restore();
        for (const [width, colour, alpha] of [[9, LIGHT, 0.3], [4.5, [255, 244, 170], 0.55], [1.8, [255, 255, 255], 0.9]]) {
          ctx.strokeStyle = pbLmRgba(colour, alpha);
          ctx.lineWidth = width * k * (0.85 + 0.15 * Math.sin(t * 0.9));
          ctx.beginPath();
          ctx.moveTo(at.x, at.y);
          ctx.lineTo(at.x + (spark.to.x - at.x) * spark.beam, at.y + (spark.to.y - at.y) * spark.beam);
          ctx.stroke();
        }
        pbMtDrawBolt(ctx, at, { x: at.x + (spark.to.x - at.x) * spark.beam, y: at.y + (spark.to.y - at.y) * spark.beam }, t, k * 0.8, 3, true, PB_MT_BOLTS.yellow);
        glow(ctx, spark.to.x, spark.to.y, 22 * k * spark.beam, LIGHT, 0.7);
      }
      pbFxPieceAt(ctx, ball[0], at, k * 1.15 * spark.size, { angle: t * 0.4 });
    },
  }); // prettier-ignore
  try {
    b.sfx('lc45f_cb_charge', 0.9, user.x);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.25);
      pbGgPlay(user, 'BeamCast', i, 0, 2, 9);
      spark.size = pbLmChargeGrowth(i, GATHER);
      pbLmInflow(b, pbMtHand(user), PB_GV_STOPS.gold, { near: 12, far: 32, size: [1.2, 2.4] });
      b.dimT = 0.3 * spark.size;
      if (i === GATHER - 6) b.threat(user, target, 'beam');
      yield;
    }
    // (it misses one time in ten, as everybody's: patch 67)
    const isTrue = b.rng.chance(0.9), beside = isTrue ? 0 : (b.vrng.next() < 0.5 ? -1 : 1) * (Math.max(target.radius, 0.6 * target.bodyH) + 14);
    b.sfx('lc45f_cb_fire', 1, user.x);
    for (let i = 0; i < FIRES; i++) {
      if (pbLmCanHit(target) || !spark.to) {
        const { x, y } = pbLmBody(target);
        spark.to = { x: x - Math.sin(facing) * beside, y: y + Math.cos(facing) * beside };
      }
      pbMtHold(user, 'BeamCast', 3 + (Math.floor(i / 5) % 2));
      spark.beam = i < 3 ? (i + 1) / 3 : Math.min(1, (FIRES - i) / 6);
      spark.size = Math.min(1, 0.4 + (FIRES - i) / 10);
      if (i === 2) {
        if (isTrue && pbMtInReach(user, target, move.range)) dealt = b.hit(user, target, move, { frac: 1, kb: 2.2, kbAng: facing, hitstop: 10, shake: 0.75, punch: 0.16, fx: 'elec', impact: true, burst: false, light: 0.3 }) || 0;
        if (dealt) {
          b.sfx('lc45f_cb_hit', 1, target.x);
          b.flash([255, 245, 200], 0.1, 4);
          pbLmBurst(b, target, { stops: PB_GV_STOPS.gold, count: 18, ring: 42 });
        } else b.miss(target, move);
      }
      if (i % 4 === 1) pbLmSparks(b, spark.to, PB_GV_STOPS.gold, 4, [1, 3]);
      b.dimT = 0.3 * spark.beam;
      yield;
    }
    Object.assign(spark, { beam: 0, size: 0 });
    // what is left of it goes into its body
    if (dealt && !user.fainted && b.rng.chance(0.7)) {
      b.sfx('lc45f_cb_store', 0.8, user.x);
      for (let i = 0; i < 14; i++) {
        pbMtHold(user, 'BeamCast', 5);
        pbLmInflow(b, pbLmBody(user), PB_GV_STOPS.gold, { near: 14, far: 34, size: [1.2, 2.6] });
        if (i % 2) pbMtRim(user, LIGHT);
        yield;
      }
      pbLmStage(b, user, 'spa', 1, 'SP. ATK');
    }
    pbTfRest(user);
    for (let i = 0; i < 8; i++) yield;
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
} // prettier-ignore
