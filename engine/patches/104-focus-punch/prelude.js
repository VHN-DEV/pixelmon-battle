// Engine patch 104-focus-punch: Focus Punch, thrown with the user's own fist. The engine drew it for Breloom, whose green arm shoots out to
// the target, and for Hypno, whose golden pendulum swings as it gathers its power; 330 other Pokémon had the one and 12 the other, arm and
// pendulum with it. Those two keep theirs. Everybody else gathers a light-blue light in its fist, as in the anime, leaps at the target,
// drives the fist into it with its whole weight, and is back where it leapt to as the arm would have been.
//
// The rules are the engine's: struck while it gathers, it loses its focus; the blow comes on the same tick, as hard, from as far away.
// So are the poses it plays, in their order, as the looks that act it out count them (pbZrActing, pbPkActing).
// The 2.5D view has an effect of its own of it, that asks the move for its colours (pbTint, patch 54).

/** Its light: the engine's five shades of an effect, a particle's colours over its life, and those of an orb (pbLmDrawOrb). */
const PB_FP_BLUE = ['#0c2a5c', '#2f86dc', '#86d0ff', '#d8f2ff', '#ffffff'];
const PB_FP_MOTES = [[0, [255, 255, 255], 1], [0.35, [176, 226, 255], 1], [1, [60, 140, 230], 0]]; // prettier-ignore
const PB_FP_DUST = [[0, [168, 156, 140], 0.7], [0.6, [130, 120, 108], 0.4], [1, [96, 90, 80], 0]]; // prettier-ignore
const PB_FP_ORB = { halo: [50, 140, 255], rim: [70, 165, 255], core: [150, 215, 255] };

/** Whether fighter `f` is a Pokémon of Pokédex number `dex` (four digits), in whatever form. */
const pbFpIs = (f, dex) => !!f.spec?.dex?.startsWith(dex);

/** The engine's fiery colours of fighting moves as the blue that is as light and as strong; dust and stone as they are. [r, g, b] */
const pbFpBlue = (rgb) =>
  rgb[0] >= 180 && rgb[0] >= rgb[1] && rgb[1] >= rgb[2] && rgb[0] - rgb[2] > 0.35 * rgb[0] ? [rgb[2], rgb[1], rgb[0]] : rgb;

/**
 * Focus Punch with the user's own fist.
 * @param {object} engine  what of the engine it uses (edits.js): hold(f, pose, from, to), rest(f), hand(f, side), front(f): the hand that is
 *   further forward, beside(b, f, target, px): the spot that far from the target, strike: b.hit, and drawing and shaking
 */
function* pbFocusPunch(b, user, target, move, engine) {
  const GATHERS = 46,
    LEAPS = 6,
    PUNCHES = 4,
    STAYS = 10,
    RETURNS = 6,
    RESTS = 14;
  const { hold, rest, hand, front, beside, strike, kick, shadow, stones, glow, stone, rays, gust, ring } = engine;
  const rng = b.vrng,
    n = Math.max(0.7, user.bodyH / 21),
    began = b.tick,
    struckBefore = user.lastHitAt ?? -1e9;
  /** The light in its fist: how strong it is, which hand it gathers in (the one further back: it strikes with the other), whether light
   *  closes in on it, how far it has struck out (0..1), and where it was in the last ticks. */
  const fist = { power: 0, side: front(user).side === 'rh' ? 'lh' : 'rh', isClosing: true, reach: 0, trail: [] };
  /** Where that is: as it strikes, no further back than before its body, as some sprites strike with no hand in front. */
  const fistAt = () => {
    if (!fist.reach) return hand(user, fist.side);
    const { x, y } = front(user).p,
      before = Math.max(user.radius, user.bodyH * 0.42),
      short = before - ((x - user.x) * Math.cos(facing) + (y - pbLmBody(user).y) * Math.sin(facing));
    return { x: x + Math.cos(facing) * Math.max(0, short) * fist.reach, y: y + Math.sin(facing) * Math.max(0, short) * fist.reach };
  };
  const pebbles = Array.from({ length: 9 }, (_, i) => {
    const a = rng.range(0, Math.PI * 2),
      r = rng.range(10, 22) * n;
    return {
      x: user.x + Math.cos(a) * r,
      y: user.y + Math.sin(a) * r * 0.45,
      rises: rng.range(6, 16) * n,
      r: rng.range(1.2, 2.4) * n,
      turn: rng.range(0, 6),
      seed: i * 11,
    };
  });
  let facing = pbLmAngle(user, target),
    blow = null,
    lifted = 0;

  const visuals = [
    b.visual({
      layer: 'depth',
      y: () => user.y + 0.7,
      draw: (ctx, t) => {
        if (user.hidden || fist.power <= 0.02) return;
        const at = fistAt(),
          r = (1.6 + 3.4 * fist.power) * Math.min(n, 0.8 + 0.5 * n); // (a giant's is smaller against its fist)
        fist.trail.forEach((past, i) =>
          pbLmDrawOrb(ctx, past, (r * (i + 1)) / (fist.trail.length + 1), PB_FP_ORB, t, glow, (0.45 * (i + 1)) / fist.trail.length),
        );
        pbLmDrawOrb(ctx, at, r * (1 + 0.07 * Math.sin(t * 0.7)), PB_FP_ORB, t, glow, Math.min(1, 0.35 + fist.power));
        if (!fist.isClosing) return;
        // rings of light close in on it
        for (const from of [0, 0.5]) {
          const u = (t / 16 + from) % 1;
          ctx.strokeStyle = pbLmRgba(PB_FP_ORB.rim, 0.85 * u * fist.power);
          ctx.lineWidth = 1.4 * n;
          ctx.beginPath();
          ctx.arc(at.x, at.y, r + 13 * n * (1 - u), 0, Math.PI * 2);
          ctx.stroke();
        }
      },
    }),
    b.visual({
      layer: 'top',
      draw: (ctx, t) => {
        if (fist.isClosing) for (const { x, y, rises, r, turn, seed } of pebbles) stone(ctx, x, y - rises * lifted - r * 0.6, r, turn + t * 0.01, ['#16120e', '#4a4038', '#7a6e62', '#b0a494', '#e8e0d0'], 1, seed); // prettier-ignore
        const u = blow ? (b.tick - blow.at) / 18 : 1;
        if (u >= 1) return;
        const { x, y, way } = blow,
          fades = u < 0.5 ? 1 : 2 - 2 * u,
          opens = pbLmEaseOut(u);
        glow(ctx, x, y, 56 * n, PB_FP_ORB.halo, 0.5 * fades);
        gust(ctx, x, y, way, (36 + 30 * opens) * n, (11 + 7 * opens) * n, PB_FP_BLUE, 0.9 * fades, 77);
        rays(ctx, x, y, (9 + 19 * pbLmEaseOut(Math.min(1, u * 1.6))) * n, PB_FP_BLUE, fades, 12, 4, u * 0.4);
      },
    }),
    b.visual({
      layer: 'ground',
      draw: (ctx) => {
        const u = blow?.hasHit ? (b.tick - blow.at) / 22 : 1;
        if (u < 1)
          ring(
            ctx,
            target.x,
            target.y + 1,
            (8 + 46 * pbLmEaseOut(u)) * n,
            5 * n * (1 - u * 0.5),
            ['#2a1608', '#8a5a30', '#c89a60', '#f0d8a8', '#fff8e8'],
            1 - u,
            { seed: 5 },
          );
      },
    }),
  ];
  /** Light flies off `at` the way `way`, `spread` radians to either side. */
  const sparks = (at, count, way, spread, [slow, fast], shape = 'streak') => {
    for (let i = 0; i < count; i++) {
      const a = way + rng.range(-spread, spread),
        v = rng.range(slow, fast) * n;
      b.fx.add({
        x: at.x,
        y: at.y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v * 0.7,
        drag: 0.08,
        life: rng.int(10, 20),
        size: rng.range(1.2, 2.2),
        stops: PB_FP_MOTES,
        shape,
        stretch: 3.5,
        add: false,
      });
    }
  };
  /** The next tick, its fist leaving a trail of light. */
  const flies = () => (fist.trail.push(fistAt()), fist.trail.length > 6 && fist.trail.shift());

  try {
    // It gathers its light in the fist it holds back...
    hold(user, 'Charge', 2, 5);
    user.recoverUntil = Math.max(user.recoverUntil || 0, b.tick + 26);
    b.sfx('m8sc_focus_charge', 0.8, user.x, 0.9);
    b.sfx('dbmd_focus_charge', 0.6, user.x, 0.85);
    b.sfx('m8_focus_breath', 0.5, user.x, 0.9);
    for (let i = 0; i < GATHERS; i++) {
      if ((user.lastHitAt ?? -1e9) > struckBefore && user.lastHitAt >= began) {
        pbLmSay(b, user, `${user.name} LOST ITS FOCUS!`, '#8fd0ff');
        b.sfx('shatter', 0.5, user.x, 1.1);
        b.sfx('not_eff', 0.5, user.x, 0.8);
        sparks(fistAt(), 18, 0, Math.PI, [0.6, 1.8], 'shard');
        Object.assign(fist, { power: 0, isClosing: false });
        user.play('Hurt', { loop: true });
        Object.assign(user, { sx: 1.15, sy: 0.85 });
        for (let k = 0; k < 22; k++) {
          user.tilt = Math.sin(k * 0.6) * 0.1 * (1 - k / 22);
          yield;
        }
        rest(user);
        user.stagger = 18;
        return;
      }
      facing = pbLmTurnTo(user, target, facing, 0.2);
      fist.power = pbLmChargeGrowth(i, GATHERS);
      lifted = pbLmEaseOut(fist.power);
      Object.assign(user, {
        sx: 1.06 + 0.03 * Math.sin(i * 0.9),
        sy: 0.94 - 0.03 * Math.sin(i * 0.9),
        x: user.x - Math.cos(facing) * 0.05,
        kvx: 0,
        kvy: 0,
      });
      const at = fistAt();
      b.addLight(at.x, at.y, 26 * n, PB_FP_ORB.halo, 0.3 * fist.power, 1);
      pbLmInflow(b, at, PB_FP_MOTES, { near: 12 * n, far: 22 * n });
      if (i % 4 === 0) b.fx.add({ x: user.x + rng.range(-10, 10) * n, y: user.y + rng.range(-3, 3), vy: -rng.range(0.4, 1), life: rng.int(14, 22), size: rng.range(1, 1.6), stops: PB_FP_MOTES, shape: 'streak', stretch: 2, add: false }); // prettier-ignore
      if (i === 16) {
        b.decals.crack(user.x, user.y + 1, 9 * n, facing + 1.9);
        b.decals.crack(user.x, user.y + 1, 8 * n, facing - 1.7);
        b.sfx('og11_wood_crack', 0.4, user.x, 0.6);
        b.shakeAdd(0.08);
      }
      if (i === 32) {
        b.decals.crack(user.x, user.y + 1, 11 * n, facing + Math.PI);
        b.sfx('m8_focus_lock', 0.6, user.x, 0.9);
        b.shakeAdd(0.12);
      }
      if (i === GATHERS - 8 && pbLmCanHit(target)) b.threat(user, target, 'dash');
      b.shakeAdd(0.004 + 0.012 * fist.power);
      yield;
    }
    fist.isClosing = false;
    if (!pbLmCanHit(target)) return rest(user);

    // ... leaps at the target...
    Object.assign(user, { melee: true, ghost: true });
    hold(user, 'Hop', 3, 5);
    b.sfx('og11_dark_whoosh', 0.7, user.x, 0.8);
    b.sfx('m8sc_focus_throw', 0.7, user.x, 0.9);
    b.decals.scrape(user.x, user.y + 1, user.x - Math.cos(facing) * 8 * n, user.y + 1 - Math.sin(facing) * 5 * n);
    stones(b, user.x, user.y + 1, 7, { s: 0.8 * n, ang: facing, spread: 1.4, up: 0.9 });
    for (let i = 0; i < 10; i++) {
      const a = facing + Math.PI + rng.range(-0.8, 0.8),
        v = rng.range(1, 2.8) * n;
      b.fx.add({
        x: user.x,
        y: user.y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v * 0.5,
        drag: 0.1,
        life: rng.int(10, 18),
        size: rng.range(1, 1.6),
        stops: PB_FP_DUST,
        shape: 'streak',
        stretch: 2,
        add: false,
      });
    }
    const touching = user.radius + target.radius,
      away = { x: user.x, y: user.y };
    const landsAt = () => beside(b, user, target, Math.min(touching + 18 * n, Math.max(touching, pbLmDistance(away, target))));
    let stand = landsAt();
    for (let i = 1; i <= LEAPS; i++) {
      const u = i / LEAPS;
      if (pbLmCanHit(target)) stand = landsAt();
      Object.assign(user, {
        x: pbLmLerp(away.x, stand.x, pbLmEaseOut(u)),
        y: pbLmLerp(away.y, stand.y, pbLmEaseOut(u)),
        z: Math.sin(u * Math.PI) * 9 * n,
      });
      if (pbLmCanHit(target)) user.face((facing = pbLmAngle(user, target)));
      if (i % 2) user.afterimage([190, 228, 255], 6, { tintA: 0.7, alpha0: 0.35 });
      flies();
      yield;
    }

    // ... and drives its fist into it, all its weight behind it...
    Object.assign(user, { z: 0, sx: 1.25, sy: 0.82, tilt: Math.cos(facing) * 0.16 });
    const lands = user.sp.anims.Punch?.hit ?? 4; // (with no Punch of its own, its Attack stands in, held where that lands: patch 29)
    hold(user, 'Punch', lands, lands + 1);
    fist.trail = [];
    b.sfx('mf_b_whoosh', 0.8, user.x, 0.7);
    b.sfx('st27pd2_jab_dash', 0.6, user.x, 0.8);
    const way = Math.atan2(pbLmBody(target).y - pbLmBody(user).y, pbLmBody(target).x - pbLmBody(user).x),
      from = { x: user.x, y: user.y };
    for (let i = 1; i <= PUNCHES; i++) {
      const to = pbLmCanHit(target)
        ? beside(b, user, target, touching + 2 * n)
        : { x: from.x + Math.cos(facing) * 18 * n, y: from.y + Math.sin(facing) * 10 * n };
      Object.assign(user, { x: pbLmLerp(from.x, to.x, pbLmEaseOut(i / PUNCHES)), y: pbLmLerp(from.y, to.y, pbLmEaseOut(i / PUNCHES)) });
      Object.assign(fist, { power: 1 + 0.3 * (i / PUNCHES), reach: i / PUNCHES });
      flies();
      yield;
    }
    const isThere = pbLmCanHit(target),
      body = pbLmBody(target),
      at = isThere ? { x: body.x - Math.cos(facing) * target.radius * 0.45, y: body.y } : fistAt();
    const hasHit =
      isThere &&
      strike(b, user, target, move, {
        frac: 1, kb: 6.5, kbAng: way, launch: 3.2, hitstop: 16, shake: 1.4, punch: 0.32, fx: 'spark', impact: true, burst: false, tflash: 3,
        hitSfx: [['m8sc_focus_hit', 1, 0.9], ['lg13r3d_focus_boom', 0.9, 0.85], ['skull_impact', 0.8, 1], ['og11_quake_sub', 0.6, 0.9]],
      }) != null; // prettier-ignore
    blow = { ...at, way, at: b.tick, hasHit };
    if (hasHit) {
      b.flash([214, 236, 255], 0.2, 6);
      kick(b, way, 11, { life: 34 });
      b.addLight(at.x, at.y, 70 * n, PB_FP_ORB.halo, 0.6, 16);
      shadow(b, target);
      b.decals.crater(target.x, target.y + 1, 9 * n);
      for (const [length, turn] of [[16, 0], [12, 0.8], [12, -0.8]]) b.decals.crack(target.x, target.y + 1, length * n, way + turn); // prettier-ignore
      b.impactAt(target.x, target.y, 30);
      stones(b, target.x, target.y + 1, 10, { s: 1.1 * n, ang: way, spread: 1.4, up: 1.3 });
      sparks(at, 26, way, 0.6, [3, 7]);
    } else b.miss(target, move);
    const deep = { x: user.x - from.x, y: user.y - from.y };
    for (let i = 0; i < STAYS; i++) {
      fist.trail.shift();
      fist.power *= 0.86;
      yield;
    }

    // ... and springs back.
    b.sfx('st27pa2_tail_punch', 0.4, user.x, 1.2);
    for (let i = 1; i <= RETURNS; i++) {
      user.x -= deep.x / RETURNS;
      user.y -= deep.y / RETURNS;
      fist.power *= 0.7;
      yield;
    }
    fist.power = 0;
    hold(user, 'Pose', 0, 2);
    for (let i = 0; i < RESTS; i++) {
      Object.assign(user, {
        sx: pbLmLerp(user.sx, 1, 0.2),
        sy: pbLmLerp(user.sy, 1, 0.2),
        tilt: pbLmLerp(user.tilt, 0, 0.25),
        x: user.x - Math.cos(facing) * 0.3,
      });
      yield;
    }
    rest(user);
    if (!hasHit) user.stagger = 16;
    for (let i = 0; i < 4; i++) yield;
  } finally {
    for (const visual of visuals) visual.dead = true;
  }
}
