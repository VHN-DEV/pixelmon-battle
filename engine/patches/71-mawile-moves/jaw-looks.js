// Engine patch 71-mawile-moves: what comes out of Mawile's jaws (what each shows: prelude.js). Each keeps its move's own rules: the
// reach, the damage, the freezing.

/* ---------------------------------------------------------------------------------------------------------- Flash Cannon */

/** Its light: the halo, the rim and the middle of the ball. */
const PB_MW_SILVER = { halo: [214, 226, 255], rim: [176, 194, 226], core: [255, 255, 255] };

/**
 * What shows the beam: its atlas (gleam: star, muzzle, middle, head) and what bursts out of it, `size` a pixel of it; the light it is drawn in
 * and the colours of what it gathers and throws up; where it leaves, `r` before the mouth; its poses: the engine's one it gathers in (`pose`), as
 * it `opens` its mouth (tick i) and as it `fires` (`tail`, 0..1: how far the last of it has left).
 */
const PB_MW_CANNON = {
  fx: PB_MW_FX,
  burst: pbMwBurst,
  size: pbMwSize,
  light: PB_MW_SILVER,
  stops: PB_MW_STOPS.silver,
  mouth: pbMwJaws,
  pose: ['JawCannon', 'Shoot'],
  opens: pbMwOpens,
  fires: pbMwFires,
};

function* pbMwFlashCannon(b, user, target, move, helpers, look = PB_MW_CANNON) {
  const k = look.size(user), size = k * 0.8, { light, stops } = look;
  // (the engine counts a use of the move Mawile has as `rkPerUse` of its power, and makes up for that in b.hit: what it deals is that much)
  const whole = move.rkPerUse ?? 1, FIRST = 0.5, AGAIN = 0.125;
  yield* pbBlShoots(b, user, target, move, helpers, {
    from: ({ facing, orb }) => look.mouth(user, facing, 5 * k * orb),
    gather: 34,
    fire: 46,
    orb: { colors: light, radius: 6 * k },
    width: 14 * k,
    stops,
    pose: look.pose,
    hold: () => {},
    gatherSfx: [['lg13r3b_steel_charge', 0.9, 1.05]],
    fireSfx: [['lg13r3b_cannon_blast', 1, 1.05], ['mf4_boom', 0.45, 1]],
    hit: { frac: whole * FIRST, kb: 2.4, hitstop: 9, shake: 0.6, punch: 0.14, fx: 'spark' },
    again: { count: 4, every: 6, hit: { frac: whole * AGAIN, kb: 0.6, hitstop: 2, shake: 0.2, fx: 'spark' } },
    onGather: (i) => look.opens(user, i),
    drawOrb: (ctx, p, r, t, { orb, fired }) => {
      if (r < 0.5 || fired || !look.fx.ready) return;
      helpers.glow(ctx, p.x, p.y, r * 4.4, light.halo, 0.6);
      // rays flash off it, longer and longer, another way every few ticks
      pbFxPieceAt(ctx, pbFxFrame(look.fx.gleam.star, t, 3), p, k * (0.2 + 0.55 * orb), { angle: Math.floor(t / 3) * 1.3, alpha: 0.9 });
      pbLmDrawOrb(ctx, p, r, light, t, helpers.glow, 1);
    },
    drawBeam: (ctx, from, end, t, { tail }) => {
      if (!look.fx.ready) return;
      const { muzzle, middle: body, head } = look.fx.gleam, half = pbLmLerp(1, 0.55, tail);
      helpers.glow(ctx, from.x, from.y, 26 * k * (1 - tail), light.halo, 0.6);
      pbFxBeam(ctx, from, end, size, { start: tail ? null : pbFxFrame(muzzle, t, 2), body: pbFxFrame(body, t, 2), end: pbFxFrame(head, t, 2), sy: half * (1 + 0.08 * Math.sin(t * 1.1)) });
    },
    onFire(i, { ang, end, tail, len }) {
      look.fires(user, i, tail);
      if (i === 0) b.punch(0.12);
      if (i < 16) pbLmStep(b, user, ang + Math.PI, 1.2 * 0.9 ** i);
      b.shakeAdd(0.04);
      if (!tail && len > 10 && i % 2 === 0) pbLmSparks(b, end, stops, 2, [1.4, 4]);
    },
    strikes(state, isFirst) {
      b.sfx('lg13r3b_steel_hit', isFirst ? 0.9 : 0.35, target.x, isFirst ? 1 : 1.2);
      if (!isFirst) return;
      b.flash([235, 242, 255], 0.12, 5);
      look.burst(b, 'gleam.star', state.end, { k: k * 0.9, ticks: 3, grow: 0.5 });
      pbLmSparks(b, state.end, stops, 12, [2, 5]);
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

/**
 * What shows the wind: `visual` draws with its atlas (pbFxDrawnWith), `mouth` is where it leaves, its poses as it `opens` its mouth (tick
 * i) and `blows`; gusts: the pieces, the first as it leaves; `lands` draws what the wind does round the target, at `u` (0..1).
 */
const PB_MW_WIND = {
  visual: pbMwVisual,
  size: pbMwSize,
  mouth: (user, facing) => pbMwJaws(user, facing),
  opens: (user, i) => pbGgPlay(user, 'JawGape', i, 0, 1, 6),
  blows: (user) => pbMtHold(user, 'JawGape', 1),
  gusts: ({ wind }) => wind.gust,
  lands: (ctx, t, u, { wind }, target, size) => pbFxPieceAt(ctx, pbFxOnce(wind.whirl, u), { x: target.x, y: target.y - target.z + 3 }, size, { alpha: 0.92, flip: Math.floor(t / 4) % 2 > 0 && u > 0.5 && u < 0.8 }),
  halo: [255, 170, 222],
  stops: PB_MW_STOPS.fairy,
  shape: 'star',
  fx: 'psychic',
  sounds: { opens: ['lv46md_pr_sparkle', 0.5], lands: ['dbj_wind_gust', 0.6, 1.6] },
};

function* pbMwFairyWind(b, user, target, move, { glow }, look = PB_MW_WIND) {
  const k = look.size(user), OPENS = 12, BLOWS = 20, SPEED = 6.5, WHIRLS = 28, gusts = [], whirl = { since: null, size: pbMwCovers(user, target, 62) };
  let facing = pbLmAngle(user, target), dealt = 0;
  const visual = look.visual(b, {
    layer: 'top',
    owner: 'arena',
    draw: (ctx, t, age, fx) => {
      const [leaving, ...coils] = look.gusts(fx);
      for (const { x, y, way, gone, left } of gusts) {
        const size = k * Math.min(1, 0.3 + gone / 60) * 0.85;
        glow(ctx, x, y, 26 * size, look.halo, 0.35 * left);
        // (narrow as it leaves its jaws, then coil after coil)
        pbFxPieceAt(ctx, gone < 10 ? leaving : pbFxFrame(coils, t, 3), { x, y }, size, { ...pbFxToward(way), alpha: left });
      }
      if (whirl.since === null || target.hidden) return;
      const u = (b.tick - whirl.since) / WHIRLS;
      if (u < 1) look.lands(ctx, t, u, fx, target, whirl.size);
    },
  });
  const sparkle = (x, y, way, spread) => {
    const rng = b.vrng;
    b.fx.add({ x: x + rng.range(-spread, spread), y: y + rng.range(-spread, spread), vx: Math.cos(way) * 1.6, vy: Math.sin(way) * 1.6 - 0.2, life: rng.int(14, 22), size: rng.range(1.6, 2.8), size1: 0.5, stops: look.stops, shape: look.shape, glow: 1 });
  };
  const [opens, loud] = look.sounds.opens, [lands, landsLoud, pitch] = look.sounds.lands;
  try {
    // It turns its back on the target, and its jaws gape...
    b.sfx(opens, loud, user.x);
    for (let i = 0; i < OPENS; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.3);
      look.opens(user, i);
      if (i > 5) pbLmInflow(b, look.mouth(user, facing), look.stops, { near: 10, far: 22 });
      yield;
    }
    // ... gust after gust blows out of them, to the target...
    b.sfx('dbj_wind_gust', 0.8, user.x, 1.25);
    for (let i = 0; i < 70 && (i < BLOWS || gusts.length); i++) {
      facing = pbLmTurnTo(user, target, facing, 0.1);
      if (i < BLOWS + 6) look.blows(user, i);
      if (i === BLOWS + 6) pbTfRest(user);
      if (i < BLOWS && i % 5 === 0) gusts.push({ ...look.mouth(user, facing), way: facing, gone: 0, left: 1 });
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
        dealt = b.hit(user, target, move, { frac: 1, kb: 1.6, kbAng: facing, hitstop: 5, shake: 0.3, punch: 0.08, fx: look.fx, burst: false, impact: false, launch: 1.6 }) || 0;
        b.sfx(lands, landsLoud, target.x, pitch);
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
