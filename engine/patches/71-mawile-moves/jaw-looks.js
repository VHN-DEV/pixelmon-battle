// Engine patch 71-mawile-moves: what comes out of Mawile's jaws (what each shows: prelude.js). Each keeps its move's own rules: the
// reach, the damage, the freezing.

/* ---------------------------------------------------------------------------------------------------------- Flash Cannon */

/** Its light: the halo, the rim and the middle of the ball. */
const PB_MW_SILVER = { halo: [214, 226, 255], rim: [176, 194, 226], core: [255, 255, 255] };

function* pbMwFlashCannon(b, user, target, move, helpers) {
  const k = pbMwSize(user), size = k * 0.8;
  // (the engine counts a use of the move Mawile has as `rkPerUse` of its power, and makes up for that in b.hit: what it deals is that much)
  const whole = move.rkPerUse ?? 1, FIRST = 0.5, AGAIN = 0.125;
  yield* pbBlShoots(b, user, target, move, helpers, {
    from: ({ facing, orb }) => pbMwJaws(user, facing, 5 * k * orb),
    gather: 34,
    fire: 46,
    orb: { colors: PB_MW_SILVER, radius: 6 * k },
    width: 14 * k,
    stops: PB_MW_STOPS.silver,
    pose: ['JawCannon', 'Shoot'],
    hold: () => {},
    gatherSfx: [['lg13r3b_steel_charge', 0.9, 1.05]],
    fireSfx: [['lg13r3b_cannon_blast', 1, 1.05], ['mf4_boom', 0.45, 1]],
    hit: { frac: whole * FIRST, kb: 2.4, hitstop: 9, shake: 0.6, punch: 0.14, fx: 'spark' },
    again: { count: 4, every: 6, hit: { frac: whole * AGAIN, kb: 0.6, hitstop: 2, shake: 0.2, fx: 'spark' } },
    onGather: (i) => pbMwOpens(user, i),
    drawOrb: (ctx, p, r, t, { orb, fired }) => {
      if (r < 0.5 || fired || !PB_MW_FX.ready) return;
      helpers.glow(ctx, p.x, p.y, r * 4.4, PB_MW_SILVER.halo, 0.6);
      // rays flash off it, longer and longer, another way every few ticks
      pbFxPieceAt(ctx, pbFxFrame(PB_MW_FX.gleam.star, t, 3), p, k * (0.2 + 0.55 * orb), { angle: Math.floor(t / 3) * 1.3, alpha: 0.9 });
      pbLmDrawOrb(ctx, p, r, PB_MW_SILVER, t, helpers.glow, 1);
    },
    drawBeam: (ctx, from, end, t, { tail }) => {
      if (!PB_MW_FX.ready) return;
      const { muzzle, middle: body, head } = PB_MW_FX.gleam, half = pbLmLerp(1, 0.55, tail);
      helpers.glow(ctx, from.x, from.y, 26 * k * (1 - tail), PB_MW_SILVER.halo, 0.6);
      pbFxBeam(ctx, from, end, size, { start: tail ? null : pbFxFrame(muzzle, t, 2), body: pbFxFrame(body, t, 2), end: pbFxFrame(head, t, 2), sy: half * (1 + 0.08 * Math.sin(t * 1.1)) });
    },
    onFire(i, { ang, end, tail, len }) {
      pbMwFires(user, i, tail);
      if (i === 0) b.punch(0.12);
      if (i < 16) pbLmStep(b, user, ang + Math.PI, 1.2 * 0.9 ** i);
      b.shakeAdd(0.04);
      if (!tail && len > 10 && i % 2 === 0) pbLmSparks(b, end, PB_MW_STOPS.silver, 2, [1.4, 4]);
    },
    strikes(state, isFirst) {
      b.sfx('lg13r3b_steel_hit', isFirst ? 0.9 : 0.35, target.x, isFirst ? 1 : 1.2);
      if (!isFirst) return;
      b.flash([235, 242, 255], 0.12, 5);
      pbMwBurst(b, 'gleam.star', state.end, { k: k * 0.9, ticks: 3, grow: 0.5 });
      pbLmSparks(b, state.end, PB_MW_STOPS.silver, 12, [2, 5]);
    },
  });
}

/* -------------------------------------------------------------------------------------------------------------- Ice Beam */

/** Blastoise's (patch 59), out of its jaws, with its own sheet's star and ray. */
const PB_MW_FROST = {
  from: ({ user, facing, orb }) => pbMwJaws(user, facing, 4 * pbMwSize(user) * orb),
  k: pbMwSize,
  ray: () => PB_MW_FX.ready && PB_MW_FX.ray,
  gathers: pbMwOpens,
  fires: pbMwFires,
};

function* pbMwIceBeam(b, user, target, move, helpers) {
  yield* pbBlIceBeam(b, user, target, move, helpers, PB_MW_FROST);
}
pbMwFlashCannon.pbEngineBeam = pbMwIceBeam.pbEngineBeam = true;

/* ------------------------------------------------------------------------------------------------------------ Fairy Wind */

function* pbMwFairyWind(b, user, target, move, { glow }) {
  const k = pbMwSize(user), OPENS = 12, BLOWS = 20, SPEED = 6.5, WHIRLS = 28, gusts = [], whirl = { since: null, size: pbMwCovers(user, target, 62) };
  let facing = pbLmAngle(user, target), dealt = 0;
  const visual = pbMwVisual(b, {
    layer: 'top',
    owner: 'arena',
    draw: (ctx, t, age, { wind }) => {
      for (const { x, y, way, gone, left } of gusts) {
        const size = k * Math.min(1, 0.3 + gone / 60) * 0.85;
        glow(ctx, x, y, 26 * size, [255, 170, 222], 0.35 * left);
        // (narrow as it leaves its jaws, then coil after coil)
        pbFxPieceAt(ctx, gone < 10 ? wind.gust[0] : wind.gust[1 + (Math.floor(t / 3) % 3)], { x, y }, size, { ...pbFxToward(way), alpha: left });
      }
      if (whirl.since === null || target.hidden) return;
      const u = (b.tick - whirl.since) / WHIRLS;
      if (u < 1) pbFxPieceAt(ctx, pbFxOnce(wind.whirl, u), { x: target.x, y: target.y - target.z + 3 }, whirl.size, { alpha: 0.92, flip: Math.floor(t / 4) % 2 > 0 && u > 0.5 && u < 0.8 });
    },
  });
  const sparkle = (x, y, way, spread) => {
    const rng = b.vrng;
    b.fx.add({ x: x + rng.range(-spread, spread), y: y + rng.range(-spread, spread), vx: Math.cos(way) * 1.6, vy: Math.sin(way) * 1.6 - 0.2, life: rng.int(14, 22), size: rng.range(1.6, 2.8), size1: 0.5, stops: PB_MW_STOPS.fairy, shape: 'star', glow: 1 });
  };
  try {
    // It turns its back on the target, and its jaws gape...
    b.sfx('lv46md_pr_sparkle', 0.5, user.x);
    for (let i = 0; i < OPENS; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.3);
      pbGgPlay(user, 'JawGape', i, 0, 1, 6);
      if (i > 5) pbLmInflow(b, pbMwJaws(user, facing), PB_MW_STOPS.fairy, { near: 10, far: 22 });
      yield;
    }
    // ... gust after gust blows out of them, to the target...
    b.sfx('dbj_wind_gust', 0.8, user.x, 1.25);
    for (let i = 0; i < 70 && (i < BLOWS || gusts.length); i++) {
      facing = pbLmTurnTo(user, target, facing, 0.1);
      if (i < BLOWS + 6) pbMtHold(user, 'JawGape', 1);
      if (i === BLOWS + 6) pbTfRest(user);
      if (i < BLOWS && i % 5 === 0) gusts.push({ ...pbMwJaws(user, facing), way: facing, gone: 0, left: 1 });
      const to = pbLmBody(target), isThere = pbLmCanHit(target);
      for (const gust of gusts) {
        const near = pbLmDistance(gust, to) < target.radius + SPEED;
        if (isThere && !near) gust.way += pbLmWrap(pbLmAngle(gust, to) - gust.way) * 0.2;
        gust.x += Math.cos(gust.way) * SPEED;
        gust.y += Math.sin(gust.way) * SPEED;
        gust.gone += SPEED;
        if ((isThere && near) || gust.gone > move.range[1] + 40) gust.left -= 0.25;
        if (i % 2) sparkle(gust.x, gust.y, gust.way, 9 * k);
        // ... and the first to reach it whirls up round it.
        if (!isThere || !near || whirl.since !== null) continue;
        whirl.since = b.tick;
        dealt = b.hit(user, target, move, { frac: 1, kb: 1.6, kbAng: facing, hitstop: 5, shake: 0.3, punch: 0.08, fx: 'psychic', burst: false, impact: false, launch: 1.6 }) || 0;
        b.sfx('dbj_wind_gust', 0.6, target.x, 1.6);
      }
      while (gusts[0]?.left <= 0) gusts.shift();
      if (whirl.since !== null) sparkle(target.x, target.y - target.bodyH * 0.6, -Math.PI / 2, target.radius + 6);
      yield;
    }
    if (!dealt) b.miss(target, move);
    pbTfRest(user);
    while (whirl.since !== null && b.tick - whirl.since < WHIRLS) yield;
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}
