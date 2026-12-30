// Engine patch 102-scolipede-moves: the venom Scolipede spits (what each shows: prelude.js).

/** The spot the engine aims a throw at: where the target will be `ticks` later, if it goes on as it goes. */
const pbScAhead = (b, f, ticks) => ({
  x: Math.min(b.W - 30, Math.max(30, f.x + (f.mvx || 0) * ticks)),
  y: Math.min(b.H - 16, Math.max(36, f.y + (f.mvy || 0) * ticks)),
});

/** Its mouth waters: drops of `stops` fall from it, more and more. */
function pbScDrools(b, f, facing, i, stops) {
  if (i % 3) return;
  const at = pbScMouth(f, facing),
    rng = b.vrng;
  b.fx.add({ x: at.x + rng.range(-2, 2), y: at.y, vy: rng.range(0.3, 0.9), grav: 0.05, life: 16, size: rng.range(1.2, 2.4), size1: 1, stops, shape: 'pxball', add: false });
} // prettier-ignore

/* ----------------------------------------------------------------------------------------------------------------- Toxic */

/** Half of a ring of light round the jet, that goes the way `way`: the half behind it (`isBack`), or before it. */
function pbScDrawRing(ctx, at, way, r, alpha, isBack) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(at.x, at.y);
  ctx.rotate(way);
  for (const [colour, wide] of [
    ['#4a0a78', 3.4],
    ['#d84cff', 2],
    ['#ffd2ff', 0.8],
  ]) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = wide;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.36, r, 0, isBack ? Math.PI / 2 : -Math.PI / 2, isBack ? Math.PI * 1.5 : Math.PI / 2);
    ctx.stroke();
  }
  ctx.restore();
}

function* pbScToxic(b, user, target, move, { glow }) {
  const size = pbScSize(user), GATHERS = 22, LANDS = 30, FLIES = 14, STOPS = 40, DRIES = 12; // prettier-ignore
  // (reach: how far it is towards the spot; dry: how far it has run dry)
  const jet = { from: null, spot: null, way: 0, reach: 0, dry: 0, power: 0 };
  let facing = pbLmAngle(user, target);
  const along = (u) => ({ x: pbLmLerp(jet.from.x, jet.spot.x, u), y: pbLmLerp(jet.from.y, jet.spot.y, u) });
  const visual = pbScVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, { jet: pieces }) => {
      if (jet.power > 0.02)
        glow(ctx, pbScMouth(user, facing, 4 * size).x, pbScMouth(user, facing).y, 20 * size * jet.power, [200, 70, 240], 0.7);
      if (!jet.spot || jet.dry >= 1) return;
      const n = Math.floor(t / 3) % 3,
        rings = [0, 1, 2].map((ring) => (t * 0.035 + ring / 3) % 1).filter((u) => u < jet.reach && u > jet.dry);
      const ringAt = (u, isBack) => pbScDrawRing(ctx, along(u), jet.way, 15 * size, Math.min(1, (1 - u) * 4), isBack);
      for (const u of rings) ringAt(u, true);
      pbFxBeam(ctx, along(jet.dry), along(jet.reach), size * 1.25, {
        start: pieces.start[n],
        body: pieces.body[n],
        end: pieces.head[n],
        sy: 1 - 0.6 * jet.dry,
        alpha: 0.95,
      });
      for (const u of rings) ringAt(u, false);
    },
  });
  try {
    b.sfx('poison', 0.7, user.x, 0.8);
    for (let i = 0; i < GATHERS; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.12);
      pbZrHold(user, 'Spits', 0);
      jet.power = pbLmChargeGrowth(i, GATHERS);
      pbScDrools(b, user, facing, i, PB_SC_STOPS.poison);
      yield;
    }
    // It spits, and holds the stream on the spot...
    const spot = pbScAhead(b, target, 18);
    facing = pbLmAngle(user, spot);
    user.face(facing);
    pbZrHold(user, 'Spits', 1);
    Object.assign(jet, { from: pbScMouth(user, facing), spot: { x: spot.x, y: spot.y - 3 }, power: 0.8 });
    jet.way = pbLmAngle(jet.from, jet.spot);
    b.sfx('splash', 0.7, user.x, 1.2);
    b.sfx('m8_water_jet', 0.35, user.x, 0.7);
    b.threat(user, target, 'proj', {});
    let hasHit = false;
    for (let i = 1; i <= STOPS + DRIES; i++) {
      pbZrHold(user, 'Spits', i < 5 ? 1 : i < STOPS + 6 ? 2 : 0);
      jet.from = pbScMouth(user, facing);
      jet.reach = Math.min(1, i / FLIES);
      jet.dry = Math.max(0, (i - STOPS) / DRIES);
      jet.power = Math.max(0, 0.8 * (1 - jet.dry * 2));
      if (i >= FLIES && i % 2) pbScDrops(b, spot, PB_SC_STOPS.poison, 1, { speed: 2.2, up: 1.3 });
      if (i === FLIES) pbScPuddle(b, user, target, spot, LANDS - FLIES);
      // ... until poison wells up out of the ground there: the engine's rule of whom it poisons
      if (i === LANDS) {
        b.sfx('poison', 0.9, spot.x);
        b.sfx('splash', 0.6, spot.x, 0.7);
        b.shakeAdd(0.15);
        b.decals.blob?.(spot.x, spot.y, 12, [120, 40, 150], 0.55, 0.15, 0.4);
        pbScDrops(b, spot, PB_SC_STOPS.poison, 16, { speed: 2.6, up: 1.7 });
        hasHit = pbLmCanHit(target) && pbLmDistance(spot, target) < 18 && target.z < 20;
        if (hasHit && !(b.applyStatus?.(b, target, 'psn', { toxic: true }) ?? true)) pbLmSay(b, target, 'IT FAILED!', '#c8c8c8');
      }
      yield;
    }
    if (!hasHit) b.miss(target, move);
    pbTfRest(user);
    for (let i = 0; i < 4; i++) yield;
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/** Poison gathers on the ground at `spot` for `gathers` ticks, and wells up there. */
function pbScPuddle(b, user, target, spot, gathers) {
  const TICKS = 5,
    k = pbScCovers(user, target, 58, 2);
  pbScVisual(b, {
    layer: 'depth',
    owner: 'arena',
    y: () => spot.y + 2,
    life: gathers + 5 * TICKS,
    draw: (ctx, t, age, { geyser: { puddle, up } }) => {
      const isUp = age >= gathers,
        piece = isUp ? pbFxOnce(up, (age - gathers) / (5 * TICKS)) : pbFxOnce(puddle, age / gathers);
      pbFxPieceAt(ctx, piece, { x: spot.x, y: spot.y + 3 }, k);
    },
  });
}

/* ----------------------------------------------------------------------------------------------------------- Sludge Bomb */

/** One big ball, or three small ones one after the other round the foe: the engine's draw of the two, and its numbers. */
function* pbScSludgeBomb(b, user, target, move) {
  const isBig = pbScEngine.pickVariant(b, user, [['lob', 1.2], ['cluster', 1]]) === 'lob',
    size = pbScSize(user) * (isBig ? 1.35 : 0.85), GATHERS = 20, FLIES = isBig ? 34 : 28, HIGH = 46, APART = 6; // prettier-ignore
  // (the ball in its mouth, then those in flight; at: null once it has burst)
  const gathered = { at: null, k: 0, turn: 0 };
  let balls = [gathered],
    facing = pbLmAngle(user, target);
  const visual = pbScVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, { sludge }) => {
      for (const ball of balls) if (ball.at) pbFxPieceAt(ctx, pbFxFrame(sludge.ball, ball.turn, 4), ball.at, size * ball.k);
    },
  });
  try {
    b.sfx('poison', 0.7, user.x, 0.8);
    for (let i = 0; i < GATHERS; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.12);
      pbZrHold(user, 'Spits', i < 14 ? 0 : 1);
      gathered.k = pbLmChargeGrowth(i, GATHERS);
      gathered.at = pbScMouth(user, facing, 8 * size * gathered.k);
      pbLmInflow(b, gathered.at, PB_SC_STOPS.mud, { near: 8, far: 22 });
      pbScDrools(b, user, facing, i, PB_SC_STOPS.mud);
      yield;
    }
    const from = { ...gathered.at },
      aim = { x: target.x + (target.mvx || 0) * 22, y: target.y + (target.mvy || 0) * 22 };
    balls = Array.from({ length: isBig ? 1 : 3 }, (_, n) => ({
      at: null,
      k: 1,
      turn: 0,
      to: n ? { x: aim.x + b.rng.range(-22, 22), y: aim.y + b.rng.range(-14, 14) } : aim,
      leaves: n * APART,
    }));
    b.sfx('fireball_launch', 0.6, user.x, 0.8);
    b.sfx('splash', 0.4, user.x, 0.6);
    b.threat(user, target, 'proj', {});
    let hits = 0;
    for (let i = 1; i <= FLIES + (balls.length - 1) * APART; i++) {
      if (i < 15) pbZrHold(user, 'Spits', 2);
      else if (i === 15) pbTfRest(user);
      for (const ball of balls) {
        const u = (i - ball.leaves) / FLIES,
          { to } = ball;
        if (u <= 0 || u > 1) continue;
        ball.at = { x: pbLmLerp(from.x, to.x, u), y: pbLmLerp(from.y, to.y - 8, u) - Math.sin(u * Math.PI) * HIGH };
        ball.turn = i;
        if (i % 2) b.fx.add({ x: ball.at.x, y: ball.at.y, vx: b.vrng.range(-0.3, 0.3), vy: 0.5, life: 16, size: 2.4 * size, size1: 0.8, stops: PB_SC_STOPS.mud, shape: 'pxball', add: false }); // prettier-ignore
        if (u < 1) continue;
        ball.at = null;
        pbScMudBursts(b, user, target, to, isBig ? 1 : 0.6);
        if (!pbLmCanHit(target) || pbLmDistance(to, target) >= (isBig ? 22 : 16) || target.z >= 24) continue;
        hits++;
        b.hit(user, target, move, {
          frac: isBig ? 1 : 0.45,
          kb: 2.6,
          kbAng: pbLmAngle(to, target),
          hitstop: 8,
          shake: 0.6,
          fx: 'poison',
          burst: false,
          status: { s: 'psn', p: 0.3 },
        });
      }
      yield;
    }
    if (!hits) b.miss(target, move);
    for (let i = 0; i < 12; i++) yield;
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/** A ball bursts at `to`, and the mud lies there; share: how large, beside the big one. */
function pbScMudBursts(b, user, target, to, share) {
  const TICKS = 7,
    k = pbScCovers(user, target, 44, 2.2) * share;
  b.sfx('poison', 1, to.x, share < 1 ? 1.1 : 0.8);
  b.sfx('splash', 0.6, to.x, 0.6);
  b.shakeAdd(0.3);
  b.decals.wet(to.x, to.y, share < 1 ? 6 : 9);
  pbScVisual(b, {
    layer: 'depth',
    owner: 'arena',
    y: () => to.y + 2,
    life: 5 * TICKS,
    draw: (ctx, t, age, { sludge }) => pbFxPieceAt(ctx, pbFxOnce(sludge.splash, age / (5 * TICKS)), { x: to.x, y: to.y + 4 }, k),
  });
  pbScDrops(b, to, PB_SC_STOPS.mud, Math.round(26 * share), { speed: 3.4, up: 1.4, size: [1.8, 4], z: 6 });
}

/* ------------------------------------------------------------------------------------------------------------- Venoshock */

function* pbScVenoshock(b, user, target, move, { glow }) {
  const size = pbScSize(user) * 1.3, GATHERS = 18, SPEED = 5, bolt = { at: null, k: 0, way: 0, trail: [] }; // prettier-ignore
  let facing = pbLmAngle(user, target);
  const visual = pbScVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, { dart: { fly } }) => {
      if (!bolt.at) return;
      const piece = pbFxFrame(fly, t, 3),
        how = pbFxToward(bolt.way);
      glow(ctx, bolt.at.x, bolt.at.y, 22 * size * bolt.k, [205, 60, 250], 0.65);
      bolt.trail.forEach((at, i) => pbFxPieceAt(ctx, piece, at, size * bolt.k, { ...how, alpha: 0.34 - 0.1 * i }));
      pbFxPieceAt(ctx, piece, bolt.at, size * bolt.k, how);
    },
  });
  try {
    b.sfx('poison', 0.6, user.x, 0.9);
    for (let i = 0; i < GATHERS; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.3);
      pbZrHold(user, 'Spits', i < 13 ? 0 : 1);
      bolt.k = pbLmChargeGrowth(i, GATHERS);
      Object.assign(bolt, { at: pbScMouth(user, facing, 12 * size * bolt.k), way: facing });
      pbLmInflow(b, bolt.at, PB_SC_STOPS.poison, { near: 8, far: 24 });
      if (i === 9) b.sfx('splash', 0.3, user.x, 1.6);
      yield;
    }
    b.sfx('splash', 0.55, user.x, 1.3);
    b.sfx('fireball_launch', 0.4, user.x, 1.4);
    b.threat(user, target, 'proj');
    bolt.way = pbLmAngle(bolt.at, pbLmBody(target));
    let hasHit = false;
    for (let i = 0, flown = 0; i < 90 && flown < move.range[1] + 60; i++, flown += SPEED) {
      if (i < 13) pbZrHold(user, 'Spits', 2);
      else if (i === 13) pbTfRest(user);
      const isThere = pbLmCanHit(target),
        to = pbLmBody(target);
      if (isThere) bolt.way += Math.max(-0.05, Math.min(0.05, pbLmWrap(pbLmAngle(bolt.at, to) - bolt.way)));
      bolt.trail = [{ ...bolt.at }, ...bolt.trail].slice(0, 3);
      bolt.at.x += Math.cos(bolt.way) * SPEED;
      bolt.at.y += Math.sin(bolt.way) * SPEED;
      if (i % 2) b.fx.add({ x: bolt.at.x, y: bolt.at.y, vy: 0.3, grav: 0.08, life: 14, size: 1.8 * size, size1: 0.8, stops: PB_SC_STOPS.poison, shape: 'pxball', add: false }); // prettier-ignore
      hasHit = isThere && pbLmDistance(bolt.at, to) < (target.radius || 6) + 6;
      if (hasHit) break;
      yield;
    }
    const at = { ...bolt.at },
      isPoisoned = hasHit && target.status === 'psn';
    bolt.at = null;
    b.sfx('splash', 0.8, at.x, isPoisoned ? 0.8 : 1.1);
    b.sfx('poison', isPoisoned ? 0.9 : 0.5, at.x, 1.1);
    if (hasHit) {
      pbScBlooms(b, user, target, isPoisoned ? 1.35 : 0.9);
      b.decals.blob?.(target.x, target.y, isPoisoned ? 9 : 5, [120, 40, 150], 0.55, 0.15, 0.4);
      if (isPoisoned) {
        pbLmSay(b, target, 'VENOSHOCK!', '#d48aff');
        b.shakeAdd(0.4);
      }
      b.hit(user, target, move, { frac: 1, kb: 0.8, kbAng: bolt.way, hitstop: isPoisoned ? 12 : 8, shake: isPoisoned ? 0.7 : 0.4, punch: 0.12, fx: 'poison', burst: false, impact: isPoisoned, light: 0.3 }); // prettier-ignore
    } else {
      pbScDrops(b, at, PB_SC_STOPS.poison, 10);
      b.miss(target, move);
    }
    if (user.anim === 'Spits') pbTfRest(user);
    for (let i = 0; i < 10; i++) yield;
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/** A bloom of poison opens over the target, `size` times as large as it is. */
function pbScBlooms(b, user, target, size = 1) {
  const at = pbLmBody(target);
  pbScBurst(b, 'bloom.burst', at, { k: pbScCovers(user, target, 58, 2) * size, ticks: 4 });
  pbScDrops(b, target, PB_SC_STOPS.poison, Math.round(18 * size), {
    speed: 3,
    up: 1.1,
    size: [1.6, 3.4],
    z: target.z + target.bodyH * 0.5,
  });
}
