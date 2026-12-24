// Engine patch 64-delphox-moves: Delphox's looks of moves of its mind (what each shows: prelude.js). Each keeps its move's own rules.

/* -------------------------------------------------------------------------------------------------------------- Psyshock */

/** Braixen's (patch 61). */
const PB_DX_SHOCK = {
  turns: (user, i) => pbDxPlay(user, 'StickWheel', i, 0, 6),
  pushes: (user, i) => (i === null ? pbDxHold(user, 'StickAim', 2) : pbDxPlay(user, 'StickPoke', i % 7, 1, 2, 2)),
  rests: (user) => pbDxHold(user, 'StickLift', 0),
};

function* pbDxPsyshock(b, user, target, move, helpers) {
  yield* pbBxPsyshock(b, user, target, move, helpers, PB_DX_SHOCK);
}

/* --------------------------------------------------------------------------------------------------------------- Psybeam */

function* pbDxPsybeam(b, user, target, move, helpers) {
  const e = pbFkSize(user), { glow, confuse } = helpers;
  yield* pbLmChargedBeam(b, user, target, move, helpers, {
    from: () => pbDxTip(user),
    gather: 30,
    fire: 44,
    orb: { colors: { halo: PB_FK_VIOLET, rim: [240, 170, 250], core: [255, 255, 255] }, radius: 4 * e },
    stops: PB_FK_STOPS.violet,
    width: 7 * e,
    hit: { frac: 1, kb: 1.6, hitstop: 9, shake: 0.5, punch: 0.12, fx: 'psychic' },
    gatherSfx: [['whirl', 0.4, 1.2], ['psy_loop', 0.5, 1.1]],
    fireSfx: [['m8b_psy_launch', 0.8, 0.95], ['psy_loop', 0.6, 1.3]],
    onGather: (i) => {
      if (i < 24) pbDxPlay(user, 'StickRaise', i, 0, 3);
      else pbDxPlay(user, 'StickAim', i - 24, 0, 2, 2);
      pbMtRim(user, PB_FK_VIOLET);
    },
    hold: () => pbDxHold(user, 'StickAim', 2),
    onFire: () => {
      pbDxHold(user, 'StickAim', 2);
      pbMtRim(user, PB_FK_VIOLET);
    },
    drawOrb: (ctx, p, r, t) => {
      if (!PB_DX_FX.ready || r <= 0) return;
      glow(ctx, p.x, p.y, 3.5 * r, PB_FK_VIOLET, 0.6);
      pbFxPieceAt(ctx, PB_DX_FX.ray.end[0], p, (r / 5) * (1 + 0.1 * Math.sin(t * 0.6)));
    },
    drawBeam: (ctx, p, end, t, { beam }) => {
      if (!PB_DX_FX.ready) return;
      const { body: [body], end: [ball] } = PB_DX_FX.ray;
      ctx.save();
      ctx.lineCap = 'round';
      for (const [width, alpha] of [[13, 0.2], [8, 0.3]]) {
        ctx.strokeStyle = pbLmRgba(PB_FK_VIOLET, alpha * beam);
        ctx.lineWidth = width * e * (0.9 + 0.1 * Math.sin(t * 0.7));
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(end.x, end.y);
        ctx.stroke();
      }
      ctx.restore();
      pbFxBeam(ctx, p, end, e, { body, sy: 1.2 + 0.15 * Math.sin(t * 0.8), alpha: beam });
      pbFxPieceAt(ctx, ball, end, e * (1.1 + 0.15 * Math.sin(t * 0.8)), { alpha: beam });
    },
    onHit: () => {
      b.sfx('m8b_psy_hit', 0.8, target.x);
      pbLmBurst(b, target, { stops: PB_FK_STOPS.violet, count: 18, ring: 40 });
      if (b.rng.chance(0.1) && pbLmCanHit(target)) confuse(b, target); // (as the engine's)
    },
  });
}

/* ------------------------------------------------------------------------------------------------------- Expanding Force */

function* pbDxExpandingForce(b, user, target, move, { glow }) {
  const e = pbFkSize(user), GATHER = 28, OPENS = 9, TICKS = 5, isWide = !!move.rkExpand; // (on Psychic Terrain it reaches further: the engine's rule)
  const small = { size: 0, alpha: 1 }, great = { since: null, x: 0, y: 0 };
  let facing = pbLmAngle(user, target), dealt = 0, size = Math.max(1, target.bodyH / 40) * e * (isWide ? 1.7 : 1.25);
  let last = null;
  /** Over the raised stick; where that was, once it has come down. */
  const over = () => (great.since === null ? (last = { x: pbDxTip(user).x, y: pbDxTip(user).y - 5 * e }) : last);
  const visual = pbDxVisual(b, {
    layer: 'top',
    owner: 'arena',
    draw: (ctx, t, age, { mandala: { opening } }) => {
      if (small.size > 0.02 && !user.hidden) {
        const at = over();
        glow(ctx, at.x, at.y, 34 * e * small.size, PB_FK_VIOLET, 0.5 * small.alpha);
        pbFxPieceAt(ctx, opening[small.size < 0.6 ? 0 : 1], at, e * 0.6 * small.size, { alpha: small.alpha });
      }
      if (great.since === null) return;
      const on = b.tick - great.since, n = Math.min(5, Math.floor(on / TICKS));
      if (on >= 6 * TICKS) return;
      glow(ctx, great.x, great.y, 60 * size, PB_FK_VIOLET, 0.55 * (1 - on / (6 * TICKS)));
      pbFxPieceAt(ctx, opening[n], great, size * (1 + 0.012 * on));
    },
  });
  try {
    // Over its raised stick a mandala of points of light opens...
    b.sfx('dbk_psy_lift', 0.6, user.x);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.25);
      pbDxPlay(user, 'StickRaise', i, 0, 3);
      small.size = pbLmChargeGrowth(i, GATHER);
      pbMtRim(user, PB_FK_VIOLET);
      pbLmInflow(b, over(), PB_FK_STOPS.violet, { near: 18, far: 42 });
      b.dimT = 0.3 * small.size;
      yield;
    }
    // ... and, as it points at the target, a great one round it.
    b.threat(user, target, 'proj');
    b.sfx('d18tf_psy_launch', 0.8, user.x, 0.9);
    b.sfx('dbmb_ring_surge', 0.6, user.x, 0.8);
    b.sfx('og11_quake_sub', isWide ? 0.45 : 0.25, user.x);
    // (how far it reaches: the engine's rule)
    const reaches = pbLmCanHit(target) && (isWide || !b.rk || pbLmDistance(user, target) - target.radius <= 110), at = pbLmBody(target);
    if (!reaches) {
      size = e; // (and it opens before the target)
      Object.assign(at, { x: user.x + Math.cos(facing) * 70, y: user.y + Math.sin(facing) * 70 - 10 });
    }
    Object.assign(great, at, { since: b.tick });
    for (let i = 0; i < 6 * TICKS; i++) {
      if (i < 16) pbDxPlay(user, 'StickAim', i, 0, 2);
      else if (i === 24) pbTfRest(user);
      small.alpha = Math.max(0, 1 - i / 5);
      if (small.alpha === 0) small.size = 0;
      if (i < OPENS) pbLmInflow(b, great, PB_FK_STOPS.violet, { near: 26 * size, far: 48 * size });
      if (i === OPENS && reaches && pbLmCanHit(target) && pbLmDistance(pbLmBody(target), great) < 24 * size + target.radius) {
        dealt = b.hit(user, target, move, { frac: 1, kb: isWide ? 2 : 1.2, kbAng: facing, hitstop: isWide ? 13 : 9, shake: isWide ? 0.7 : 0.45, punch: 0.16, fx: 'psychic', launch: isWide ? 1.6 : 0.8 }) || 0;
        if (dealt) {
          b.sfx('dbvb_psy_shove', 0.9, target.x, 0.85);
          pbLmBurst(b, target, { stops: PB_FK_STOPS.violet, count: isWide ? 28 : 18, ring: isWide ? 70 : 50, flash: [236, 190, 250] });
          pbLmSparks(b, pbLmBody(target), PB_FK_STOPS.violet, 14);
          if (isWide) pbLmSay(b, target, 'EXPANDING FORCE!', '#ffa8e0');
        }
      }
      if (dealt) b.shakeAdd(isWide ? 0.05 : 0.02);
      b.dimT = 0.3 * (1 - i / (6 * TICKS));
      yield;
    }
    if (!dealt) b.miss(target, move);
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/* ------------------------------------------------------------------------------------------------------- Dazzling Gleam */

function* pbDxDazzlingGleam(b, user, target, move, { glow }) {
  const e = pbFkSize(user), rng = b.vrng, GATHER = 28, SPREADS = 26, ball = { size: 0, out: 0 };
  const STARS = [[0, [255, 255, 255], 1], [0.4, [255, 214, 240], 1], [1, [255, 150, 210], 0]]; // prettier-ignore
  const chest = () => {
    const { x, y } = pbTfMiddle(user);
    return { x, y: y - 2 * e };
  };
  const reachOf = () => 30 + 130 * ball.out; // (the engine's)
  const visual = pbDxVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, { orb: { light, spikes } }) => {
      if (user.hidden) return;
      const at = chest();
      if (!ball.out) {
        if (ball.size < 0.02) return;
        glow(ctx, at.x, at.y, 40 * e * ball.size, [255, 240, 190], 0.6);
        return pbFxPieceAt(ctx, light[1 + (Math.floor(t / 4) % 2)], at, e * 0.42 * ball.size);
      }
      // its light runs out over the ground, as wide as it strikes, and rays of it
      const r = reachOf(), fades = 1 - ball.out;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const [far, width, alpha] of [[1, 5, 0.35], [1, 2, 0.8], [0.8, 1.5, 0.4]]) {
        ctx.strokeStyle = `rgba(255,236,250,${alpha * fades})`;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.ellipse(at.x, at.y + 6, r * far, r * far * 0.7, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      for (let n = 0; n < 20; n++) {
        const a = (n / 20) * Math.PI * 2 + 0.2, from = r * 0.35, to = r * (0.75 + 0.2 * (n % 2));
        ctx.strokeStyle = `rgba(${['255,190,225', '255,255,255', '200,225,255'][n % 3]},${0.75 * fades})`;
        ctx.lineWidth = 0.5 + 1.5 * fades;
        ctx.beginPath();
        ctx.moveTo(at.x + Math.cos(a) * from, at.y + Math.sin(a) * from * 0.7);
        ctx.lineTo(at.x + Math.cos(a) * to, at.y + Math.sin(a) * to * 0.7);
        ctx.stroke();
      }
      ctx.restore();
      glow(ctx, at.x, at.y, r, [255, 240, 250], 0.7 * fades);
      const on = ball.out * SPREADS;
      if (on < 12) pbFxPieceAt(ctx, light[on < 6 ? 2 : on < 9 ? 3 : 4], at, e * 0.75);
      if (on < 14) pbFxPieceAt(ctx, spikes[Math.min(2, Math.floor(on / 4))], at, e * 0.9);
    },
  });
  let hasStruck = false;
  try {
    // Within its folded robe a ball of light swells...
    b.sfx('twinkle', 0.9, user.x, 0.9);
    b.sfx('beam_charge', 0.5, user.x, 1.5);
    let facing = pbLmAngle(user, target);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.25);
      pbDxPlay(user, 'MindRise', i, 0, 2, 8);
      ball.size = pbLmChargeGrowth(i, GATHER);
      pbLmInflow(b, chest(), STARS, { near: 18, far: 40 });
      b.dimT = 0.3 * ball.size;
      yield;
    }
    // ... that breaks out as it opens it.
    b.sfx('crit', 0.8, user.x, 1.4);
    b.sfx('twinkle', 1, user.x, 1.3);
    b.flash([255, 240, 255], 0.35, 8);
    b.punch(0.1);
    b.threat(user, target, 'proj');
    for (let i = 0; i < SPREADS; i++) {
      pbDxHold(user, 'RobeOpen', i < 20 ? 1 : 2);
      ball.out = Math.max(0.001, i / SPREADS);
      if (i % 2 === 0)
        for (let n = 0; n < 4; n++) {
          const a = rng.range(0, Math.PI * 2), v = rng.range(3, 6), { x, y } = chest();
          b.fx.add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7, drag: 0.05, life: rng.int(14, 24), size: 2.6, size1: 0, stops: STARS, shape: 'star', rot: a, glow: 2 });
        }
      if (!hasStruck && pbLmCanHit(target) && pbLmDistance(user, target) < reachOf()) {
        hasStruck = true;
        b.hit(user, target, move, { frac: 1, kb: 3, kbAng: pbLmAngle(user, target), hitstop: 9, shake: 0.6, fx: 'spark' });
        pbDxBurst(b, 'orb.spikes', pbLmBody(target), { k: e * Math.min(1.4, target.bodyH / 40), ticks: 4, grow: 0.3 });
        pbLmBurst(b, target, { stops: STARS, count: 20, ring: 46 });
      }
      yield;
    }
    visual.dead = true;
    if (!hasStruck) b.miss(target, move);
    pbTfRest(user);
    for (let i = 0; i < 10; i++) yield;
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/* ---------------------------------------------------------------------------------------------------------- Light Screen */

const PB_DX_SCREEN = {
  braces: (user, i) => pbDxPlay(user, 'MindGuard', i, 0, 0),
  holds: (user, i) => pbDxHold(user, 'MindGuard', i < 4 ? 0 : 1),
  draw: PB_FK_SCREEN.draw,
};

function* pbDxLightScreen(b, user, target, move, helpers) {
  yield* pbFkLightScreen(b, user, target, move, helpers, PB_DX_SCREEN);
}
