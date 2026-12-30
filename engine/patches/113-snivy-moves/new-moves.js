// Engine patch 113-snivy-moves: the moves Snivy uses in the anime and the games that the engine lacks (what they show: prelude.js).

/**
 * Adds the hidden species pbSnivyMoves, the holder of these moves, to the species table (as pbLugiaMoves: patch 21).
 * @param {object} table  the engine's species table
 * @param {{glow: Function}} helpers  the engine's soft glow
 */
function pbAddSnivyMoves(table, helpers) {
  const base = table.bisharp;
  if (!base) throw new Error('pbSnivyMoves: no bisharp to base the move holder on');
  const leafTornado = {
    // (as in the games: one time in two the target sees worse; the cooldown is that of the engine's moves as strong)
    ...{ name: 'Leaf Tornado', type: 'grass', cat: 'spec', power: 65, range: [35, 180], cooldown: 168, projectile: true, pbOwnSize: true },
    *run(b, user, target) {
      yield* pbSvLeafTornado(b, user, target, this, helpers);
    },
  };
  const wrap = {
    // (Bind's numbers: they are the same in the games)
    ...{ name: 'Wrap', type: 'normal', cat: 'phys', power: 15, range: [20, 120], cooldown: 480, contact: true, pbOwnSize: true },
    *run(b, user, target) {
      yield* pbWrap(b, user, target, this, helpers);
    },
  };
  table.pbSnivyMoves = { ...base, moves: [leafTornado, wrap], locked: true, held: true, mega: undefined, megaAlt: undefined };
}

/* ---------------------------------------------------------------------------------------------------------- Leaf Tornado */

/** The whirlwind on the ground at `storm`, `on` (0..1) grown, `size` times the sheet's: its leaves behind it, or itself and those before it. */
function pbSvDrawTornado(ctx, { storm: { rises, turns } }, storm, k, t, isBehind) {
  const { on, size } = storm, at = { x: storm.x, y: storm.y - storm.lift }, tall = 56 * k * size * on;
  if (on < 0.04) return;
  if (!isBehind) pbFxPieceAt(ctx, on < 0.35 ? rises[0] : pbFxFrame(turns, t, 2), at, k * size * (0.25 + 0.75 * on), { alpha: 0.92 });
  pbSvDrawLeaves(ctx, at, { tall: tall * 1.12, wide: tall * 0.62, long: 15 * k * Math.sqrt(size), count: Math.round(20 * (0.4 + 0.6 * on) * Math.sqrt(size)), on }, t, isBehind);
}

function* pbSvLeafTornado(b, user, target, move, { glow }) {
  const k = pbSvSize(user), GATHER = 34, SPEED = 4.4, HITS = { 3: 0.2, 11: 0.2, 19: 0.2, 28: 0.4 }, RAGE = 34; // prettier-ignore
  const covers = Math.max(1.05, Math.min(2.6, (target.bodyH * 1.45) / (56 * k)));
  const storm = { x: user.x, y: user.y, lift: 0, on: 0, size: 0.8 }, loop = `svtornado${user.side}`;
  let facing = pbLmAngle(user, target), dealt = 0, flown = 0, isCaught = false;
  const visuals = [true, false].map((isBehind) =>
    pbSvVisual(b, {
      layer: 'depth',
      y: () => storm.y + (isBehind ? -3 : 3),
      draw: (ctx, t, age, fx) => {
        if (isBehind) glow(ctx, storm.x, storm.y - storm.lift - 26 * k * storm.size * storm.on, 46 * k * storm.size * storm.on, [150, 240, 100], 0.4);
        pbSvDrawTornado(ctx, fx, storm, k, t, isBehind);
      },
    }),
  );
  try {
    // On its head, its tail whirling, it raises a whirlwind full of leaves,
    b.sfx('leaf', 0.6, user.x, 0.9);
    b.loopStart?.(loop, 'spin_loop', 0.3, user.x);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.2);
      pbZrHold(user, 'WhirlsTail', i < 6 ? Math.floor(i / 3) : 2 + (Math.floor(i / 2) % 8));
      Object.assign(storm, { x: user.x, y: user.y - user.z, lift: 15 * user.scale, on: 0.75 * pbLmChargeGrowth(i, GATHER) });
      if (i % 12 === 5) b.sfx('leaf', 0.3 + 0.3 * storm.on, user.x, 1 + 0.3 * storm.on);
      b.dimT = Math.max(b.dimT || 0, 0.2 * storm.on);
      yield;
    }
    // that comes down off its tail and runs over the ground after the target,
    b.threat(user, target, 'proj', Object.assign(storm, { r: 14 * k }));
    b.sfx('st27m2_sweep_whoosh', 0.8, user.x, 0.9);
    b.sfx('nm3x_deci_storm', 0.5, user.x, 1.3);
    const far = Math.ceil((move.range[1] + 50) / SPEED), off = storm.lift;
    for (let i = 0; i < far && !isCaught; i++) {
      pbZrHold(user, i < 6 ? 'WhirlsTail' : 'LeapsTurn', i < 6 ? 10 : 4);
      flown = i;
      if (i === 16) pbTfRest(user);
      if (pbLmCanHit(target)) facing += pbLmWrap(pbLmAngle(storm, target) - facing) * 0.14;
      storm.x += Math.cos(facing) * SPEED;
      storm.y += Math.sin(facing) * SPEED;
      Object.assign(storm, { lift: off * Math.max(0, 1 - i / 7), on: Math.min(1, storm.on + 0.03), size: Math.min(covers, storm.size + 0.05) });
      if (i % 5 === 0 && storm.lift < 2) b.decals.scrape(storm.x - 5, storm.y, storm.x + 5, storm.y);
      b.dimT = Math.max(b.dimT || 0, 0.18);
      isCaught = pbLmCanHit(target) && pbLmDistance(storm, target) < target.radius + 9 * k;
      yield;
    }
    // and whirls round it, its leaves cutting it, until it bursts.
    if (isCaught)
      for (let i = 0; i < RAGE && pbLmCanHit(target); i++) {
        const isLast = i >= 28, u = 0.3;
        if (flown + i === 16) pbTfRest(user);
        Object.assign(storm, { x: pbLmLerp(storm.x, target.x, u), y: pbLmLerp(storm.y, target.y + 1, u), lift: target.z, size: pbLmLerp(storm.size, covers, 0.2) });
        target.tilt = isLast ? 0 : 0.16 * Math.sin(i * 0.7);
        b.dimT = Math.max(b.dimT || 0, 0.18);
        if (HITS[i]) {
          const got = b.hit(user, target, move, { frac: HITS[i], kb: isLast ? 2.4 : 0.3, kbAng: facing, hitstop: isLast ? 11 : 4, shake: isLast ? 0.8 : 0.3, punch: isLast ? 0.17 : 0.05, fx: 'leaf', stream: !isLast, burst: false, impact: isLast, ...(isLast && { launch: 1.2 }) }) || 0;
          dealt += got;
          if (got) {
            b.sfx('hh39f_leaf_cut', isLast ? 0.9 : 0.5, target.x, 1 + 0.01 * i);
            pbLmSparks(b, pbLmBody(target), PB_DC_STOPS.leaf, isLast ? 16 : 6);
          }
          if (isLast) {
            pbSvBurst(b, 'storm.dies', { x: storm.x, y: storm.y - storm.lift }, { k: k * storm.size, ticks: 5, grow: 0.3 });
            pbSvLeaves(b, pbLmBody(target), 20, k * Math.sqrt(covers), { far: 58, life: 44 });
            b.flash([220, 255, 190], 0.08, 3);
            storm.on = 0;
            if (got && pbLmCanHit(target) && b.rng.chance(0.5)) pbLmStage(b, target, 'acc', -1, 'ACCURACY');
          }
        }
        yield;
      }
    if (!dealt) b.miss(target, move);
    // (one that caught nobody dies away)
    if (storm.on > 0) pbSvBurst(b, 'storm.dies', { x: storm.x, y: storm.y }, { k: k * storm.size, ticks: 5 });
    storm.on = 0;
    for (let i = 0; i < 8; i++) yield;
    pbTfRest(user);
  } finally {
    for (const visual of visuals) visual.dead = true;
    b.loopStop?.(loop);
    user.freezeFrame = null;
    target.tilt = 0;
  }
}
