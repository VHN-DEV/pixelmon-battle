// Engine patch 114-eevee-moves: the two moves of Eevee's that the engine lacked (what each shows: prelude.js), after the anime.

/* ----------------------------------------------------------------------------------------------------- Extreme Evoboost */

/** Its evolutions round it, from the one behind it on its right on, each with the colour of its light. */
const PB_EV_EVOLVED = [
  ['espeon', [226, 150, 236]],
  ['flareon', [255, 140, 60]],
  ['jolteon', [255, 232, 80]],
  ['leafeon', [130, 226, 110]],
  ['vaporeon', [96, 190, 255]],
  ['umbreon', [150, 130, 220]],
  ['glaceon', [150, 236, 246]],
  ['sylveon', [255, 160, 206]],
];
const PB_EV_STATS = ['atk', 'def', 'spa', 'spd', 'spe'];

function* pbEvEvoboost(b, user, target, move, { glow }) {
  const CALLS = 26, GAP = 7, COMES = 14, GIVES = 34, GOES = 26, rng = b.vrng, k = Math.max(0.8, user.scale), light = { own: 0, out: 1 }; // prettier-ignore
  const LENDS = CALLS + GAP * (PB_EV_EVOLVED.length - 1) + COMES + 6, RISES = LENDS + GIVES; // prettier-ignore
  let tick = 0;
  const visuals = [];
  const evolved = PB_EV_EVOLVED.map(([name, colour], n) => {
    const a = ((n + 0.5) / PB_EV_EVOLVED.length) * Math.PI * 2 - Math.PI / 2;
    return { name, colour, from: CALLS + n * GAP, x: user.x + Math.cos(a) * 84 * k, y: user.y + Math.sin(a) * 40 * k, stops: [[0, [255, 255, 255], 1], [0.4, colour, 1], [1, colour, 0]] }; // prettier-ignore
  });
  for (const it of evolved)
    visuals.push(
      pbEvVisual(b, {
        layer: 'depth',
        y: () => it.y,
        draw: (ctx, t, age, { evolved: pictures }) => {
          const shown = Math.min(1, (tick - it.from) / COMES) * light.out;
          if (shown <= 0) return;
          const frames = pictures[it.name], piece = pbFxFrame(frames, t, 6), at = { x: it.x, y: it.y }, high = piece.h * k; // prettier-ignore
          // a pillar of its light, that it steps out of
          for (let up = 0; up < 9; up++)
            glow(ctx, at.x, at.y - up * 9 * k, (18 - 8 * shown) * k, it.colour, 0.8 * (1.1 - shown) * (1 - up / 9));
          glow(ctx, at.x, at.y - high * 0.5, high * 1.1, it.colour, 0.5 * shown);
          pbFxPieceAt(ctx, piece, at, k, { alpha: shown * 1.2 - 0.2, flip: it.x > user.x });
        },
      }),
    );
  // (its own light: behind it, so that it is seen in it)
  visuals.push(
    b.visual({
      layer: 'depth',
      y: () => user.y - 0.6,
      draw: (ctx, t) => {
        if (light.own < 0.02 || user.hidden) return;
        const at = pbLmBody(user), [, colour] = PB_EV_EVOLVED[Math.floor(t / 5) % PB_EV_EVOLVED.length]; // prettier-ignore
        glow(ctx, at.x, at.y, 26 * k * (1 + 0.8 * light.own), tick < LENDS ? PB_EV_GOLD : colour, 0.7 * light.own);
        glow(ctx, at.x, at.y, 14 * k * (1 + 0.5 * light.own), [255, 255, 255], 0.6 * light.own);
      },
    }),
  );
  try {
    b.sfx('lc45l_geo_chime', 0.7, user.x, 1.2);
    for (; tick < RISES; tick++) {
      b.dimT = 0.35 * Math.min(1, tick / 16);
      light.own = tick < LENDS ? 0.4 * Math.min(1, tick / CALLS) : 0.4 + 0.6 * pbLmChargeGrowth(tick - LENDS, GIVES);
      if (tick < CALLS) pbZrHold(user, 'StandsFirm', Math.min(6, Math.floor(tick / 4)));
      else pbZrHold(user, 'SitsUp', Math.floor(tick / 12) % 2);
      for (const [n, it] of evolved.entries()) {
        if (tick === it.from) {
          b.sfx('twinkle', 0.5, it.x, 0.9 + n * 0.08);
          b.fx.add({
            x: it.x,
            y: it.y,
            life: 20,
            size: 4,
            size1: 34 * k,
            stops: it.stops,
            shape: 'ring',
            layer: 'ground',
            width: 2,
            squash: 0.45,
          });
        }
        // ... each lends it its power
        if (tick < LENDS || (tick + n) % 3) continue;
        const body = pbLmBody(user), x = it.x + rng.range(-8, 8) * k, y = it.y - rng.range(8, 26) * k, life = 16; // prettier-ignore
        b.fx.add({ x, y, vx: (body.x - x) / life, vy: (body.y - y) / life, life, size: rng.range(2, 3.4), size1: 1, stops: it.stops, shape: 'glow', glow: 2 }); // prettier-ignore
      }
      if (tick === LENDS) b.sfx('hh39d_grow', 0.7, user.x, 1.3);
      yield;
    }
    const before = PB_EV_STATS.reduce((sum, stat) => sum + (user.stages?.[stat] || 0), 0);
    const after = PB_EV_STATS.reduce((sum, stat) => sum + b.changeStage(user, stat, 2), 0);
    pbLmSay(
      b,
      user,
      after === before ? "ITS STATS WON'T GO ANY HIGHER!" : 'ALL ITS STATS ROSE SHARPLY!',
      after === before ? '#c8c8c8' : '#ffb070',
    );
    b.flash([255, 252, 232], 0.3, 8);
    b.shakeAdd(0.5);
    b.sfx('dbme_sun_bloom', 0.8, user.x, 1.3);
    for (const [n, { stops }] of evolved.entries()) {
      pbLmSparks(b, pbLmBody(user), stops, 6, [2, 5]);
      b.fx.add({
        x: user.x,
        y: user.y,
        life: 22 + n,
        size: 6,
        size1: (40 + 12 * n) * k,
        stops,
        shape: 'ring',
        layer: 'ground',
        width: 2,
        squash: 0.45,
      });
    }
    for (let i = 0; i < GOES; i++, tick++) {
      pbZrHold(user, 'Win', Math.min(13, Math.floor(i / 2)));
      light.out = Math.max(0, 1 - i / 16);
      light.own = Math.max(0, 1 - i / GOES);
      yield;
    }
    pbTfRest(user);
  } finally {
    for (const visual of visuals) visual.dead = true;
    user.freezeFrame = null;
  }
}

/* --------------------------------------------------------------------------------------------------------- Last Resort */

/** Whether it has used each of its other moves since it came in: Last Resort works only then. */
const pbEvHasUsedAll = (user, target, move) => {
  const others = user.moves.filter(({ name }) => name !== move.name);
  return others.length > 0 && others.every(({ name }) => (user.lastUsed[name] ?? -1e9) >= (user.rkInAt ?? 0));
};

/** A star of soft light, its points round: `r` from its middle to their ends. */
function pbEvDrawStar(ctx, { x, y }, r, turn, glow, alpha = 1) {
  glow(ctx, x, y, r * 2, PB_EV_GOLD, 0.65 * alpha);
  ctx.save();
  ctx.lineJoin = 'round';
  const BANDS = 8; // from its golden rim to its pale heart
  for (let band = 0; band < BANDS; band++) {
    const u = band / (BANDS - 1), part = 1 - 0.5 * u; // prettier-ignore
    const colour = [255, pbLmLerp(212, 253, Math.sqrt(u)), pbLmLerp(44, 228, u)];
    const round = r * 0.24 * part;
    ctx.beginPath();
    for (let n = 0; n < 10; n++) {
      const a = turn - Math.PI / 2 + (n * Math.PI) / 5, far = (n % 2 ? 0.56 : 1) * (r * part - round); // prettier-ignore
      ctx.lineTo(x + Math.cos(a) * far, y + Math.sin(a) * far);
    }
    ctx.closePath();
    ctx.fillStyle = ctx.strokeStyle = pbLmRgba(colour, alpha);
    ctx.lineWidth = round * 2;
    ctx.stroke();
    ctx.fill();
  }
  ctx.restore();
}
/** The little stars that fly about it. */
const PB_EV_STARS = [[255, 232, 96], [130, 226, 255], [150, 240, 140]].map((colour) => [[0, [255, 255, 255], 1], [0.3, colour, 1], [1, colour, 0]]); // prettier-ignore

function* pbEvLastResort(b, user, target, move, { glow, slam }) {
  if (!pbEvHasUsedAll(user, target, move)) {
    pbZrHold(user, 'Winces', 0);
    pbLmSay(b, user, 'BUT IT FAILED!', '#c8c8c8');
    for (let i = 0; i < 20; i++) yield;
    return pbTfRest(user);
  }
  const GATHER = 46, LEAPS = 14, rng = b.vrng, out = pbEvShotSize(user) / 0.62, whole = 27 * out, z = user.z; // prettier-ignore
  const star = { x: 0, y: 0, r: 0, turn: 0, isGone: false };
  let way = pbLmAngle(user, target);
  /** Before it, clear of its body as it grows. */
  const ahead = () => ({
    x: user.x + Math.cos(way) * (user.radius + star.r + 3),
    y: pbLmBody(user).y + Math.sin(way) * (user.radius + star.r) * 0.7,
  });
  const glitter = (count, spread, speed) => {
    for (let n = 0; n < count; n++) {
      const a = rng.range(0, Math.PI * 2);
      b.fx.add({ x: star.x + Math.cos(a) * star.r * spread, y: star.y + Math.sin(a) * star.r * spread, vx: Math.cos(a) * rng.range(...speed), vy: Math.sin(a) * rng.range(...speed), drag: 0.05, life: rng.int(16, 30), size: rng.range(2, 4) * out, size1: 0.6, rot: rng.range(0, 1), stops: PB_EV_STARS[rng.int(0, 2)], shape: 'star', glow: 1 }); // prettier-ignore
    }
  };
  const visuals = [
    b.visual({
      layer: 'depth',
      y: () => user.y - 0.6,
      draw: (ctx) => {
        const at = pbLmBody(user);
        if (!star.isGone && !user.hidden) glow(ctx, at.x, at.y, user.bodyH * 1.5, PB_EV_GOLD, (0.6 * star.r) / whole);
      },
    }),
    b.visual({
      layer: 'top',
      owner: 'arena',
      draw: (ctx, t) => star.r > 0.5 && !star.isGone && pbEvDrawStar(ctx, star, star.r * (1 + 0.03 * Math.sin(t * 0.6)), star.turn, glow),
    }),
  ];
  try {
    b.sfx('og11m_star_gather', 0.8, user.x);
    for (let i = 0; i < GATHER; i++) {
      way = pbLmTurnTo(user, target, way, 0.25);
      star.r = whole * pbLmChargeGrowth(i, GATHER);
      Object.assign(star, ahead(), { turn: 0.1 * Math.sin(i * 0.15) });
      pbZrHold(user, 'StandsFirm', Math.min(6, Math.floor(i / 7)));
      pbLmInflow(b, star, PB_EV_STOPS.gold, { near: star.r + 10, far: star.r + 34, size: [1.2, 2.8], shape: 'star' });
      if (i % 4 === 0) glitter(1, 1, [0.2, 0.8]);
      b.dimT = 0.3 * pbLmChargeGrowth(i, GATHER);
      yield;
    }
    // It leaps, and its tail comes round against the star...
    b.sfx('dash', 0.6, user.x, 1.3);
    for (let i = 0; i < LEAPS; i++) {
      way = pbLmTurnTo(user, target, way, 0.25);
      user.z = z + Math.sin((i / LEAPS) * Math.PI * 0.6) * 15 * out;
      pbZrHold(user, 'TailSwing', Math.min(5, Math.floor(i / 2.4)));
      Object.assign(star, { x: ahead().x, y: ahead().y + (user.z - z) * 0.5 });
      yield;
    }
    b.threat(user, target, 'shot');
    b.sfx('ag31pb_sw_fling', 1, user.x, 0.8);
    b.sfx('og11_stomp', 0.5, user.x, 1.3);
    b.shakeAdd(0.3);
    glitter(12, 0.8, [1, 3]);
    // ... and it flies at the target.
    let hasHit = false;
    const reach = move.range[1] + 40;
    for (let i = 0, gone = 0; i < 60 && gone < reach && !hasHit; i++) {
      const body = pbLmBody(target), speed = Math.min(8.5, 4 + i * 0.35); // prettier-ignore
      if (pbLmCanHit(target)) way += pbLmWrap(Math.atan2(body.y - star.y, body.x - star.x) - way) * 0.09;
      star.x += Math.cos(way) * speed;
      star.y += Math.sin(way) * speed;
      star.turn += 0.16;
      gone += speed;
      user.z = Math.max(z, user.z - 1.4);
      pbZrHold(user, 'TailSwing', Math.min(7, 5 + Math.floor(i / 5)));
      glitter(2, 0.7, [0.2, 1]);
      hasHit = pbLmCanHit(target) && Math.hypot(body.x - star.x, body.y - star.y) < star.r * 0.8 + target.radius * 0.7;
      if (!hasHit) yield;
    }
    star.isGone = true;
    if (hasHit) b.hit(user, target, move, { frac: 1, kb: 6.5, kbAng: way, hitstop: 17, shake: 1.3, punch: 0.3, fx: 'spark', launch: 2.6 });
    else b.miss(target, move);
    // It bursts into little stars.
    const { x, y, r } = star;
    b.visual({
      layer: 'top',
      owner: 'arena',
      life: 12,
      draw: (ctx, t, age) => pbEvDrawStar(ctx, { x, y }, r * (1 + 0.6 * pbLmEaseOut(age / 12)), star.turn, glow, 0.9 * (1 - age / 12)),
    });
    glitter(hasHit ? 44 : 18, 0.5, [1.5, 5.5]);
    if (hasHit) {
      slam(b, target.x, target.y, 1.5, { ang: way, sfx: false, ringCol: '#ffe88a' });
      for (const [n, size] of [60, 90].entries())
        b.fx.add({ x, y, life: 18 + 6 * n, size: 10, size1: size * out, stops: PB_EV_STOPS.gold, shape: 'ring', width: 4 });
      b.flash([255, 246, 190], 0.35, 8);
      b.decals.crater(target.x, target.y + 2, 12 * out);
      b.sfx('explosion', 0.9, target.x, 1.2);
      b.sfx('ag31pb_sw_hit', 1, target.x, 0.8);
    }
    for (let i = 0; i < 22; i++) {
      user.z = Math.max(z, user.z - 1.8);
      if (i < 4) pbZrHold(user, 'TailSwing', 7);
      else if (i === 4) pbTfRest(user);
      yield;
    }
  } finally {
    for (const visual of visuals) visual.dead = true;
    Object.assign(user, { freezeFrame: null, z });
  }
}

/* ------------------------------------------------------------------------------------------------------------------------ */

/**
 * Adds the hidden species pbEeveeMoves, the holder of the moves the engine lacked, to the species table (as pbLugiaMoves: patch 21).
 * @param {object} table  the engine's species table
 * @param {{glow: Function, slam: Function, multiplier: Function, colours: Object<string, number[]>, tidy: Function}} helpers  the engine's soft
 *   glow and its heavy blow on the ground, how effective a type is on others, the types' colours, and what puts right a user whose move is over
 */
function pbAddEeveeMoves(table, helpers) {
  const base = table.bisharp;
  if (!base) throw new Error('pbEeveeMoves: no bisharp to base the move holder on');
  const evoboost = {
    // (a Z-Move: the wait of Pulverizing Pancake, patch 111)
    ...{ name: 'Extreme Evoboost', type: 'normal', cat: 'status', power: 0, range: [0, 400], cooldown: 1260, pbOwnSize: true },
    utility: pbLmBoostWorth('atk', 4),
    *run(b, user, target) {
      yield* pbEvEvoboost(b, user, target, this, helpers);
    },
  };
  const lastResort = {
    // (the power the games have; the cooldown of Boomburst, as strong)
    ...{ name: 'Last Resort', type: 'normal', cat: 'phys', power: 140, range: [40, 200], cooldown: 420, pbOwnSize: true },
    finisher: pbEvHasUsedAll,
    *run(b, user, target) {
      yield* pbEvLastResort(b, user, target, this, helpers);
    },
  };
  table.pbEeveeMoves = {
    ...base,
    moves: [evoboost, lastResort, ...pbEvHelpingMoves(helpers)],
    locked: true,
    held: true,
    mega: undefined,
    megaAlt: undefined,
  };
}
