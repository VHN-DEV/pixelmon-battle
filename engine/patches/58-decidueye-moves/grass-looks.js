// Engine patch 58-decidueye-moves: Decidueye's moves of leaves and wood (what each shows: prelude.js).

/* ------------------------------------------------------------------------------------------------------------ Leaf Blade */

/** The light its wing leaves in the air as it cuts through the target: an arc from the angle `from`, `sweep` round, and the sheet's
 *  crescents flying apart. */
function pbDcSlash(b, target, k, from, sweep) {
  const LIFE = 20, CUT = 6, at = pbLmBody(target), radius = target.radius + 22 * k;
  pbDcVisual(b, {
    layer: 'top',
    owner: 'arena',
    life: LIFE,
    draw: (ctx, t, age, fx) => {
      const cut = sweep * pbLmEaseOut(Math.min(1, (age + 1) / CUT)), worn = Math.max(0, (age - CUT) / (LIFE - CUT));
      pbDrawBlade(ctx, at.x, at.y, { radius, lead: from + cut, sweep: cut, thick: radius * 0.55, squash: 0.8, worn }, PB_DC_BLADE);
      for (const piece of fx.sweep.light) pbFxPieceAt(ctx, piece, at, k * (0.9 + (1.4 * age) / LIFE), { angle: 0.12 * age * Math.sign(sweep), alpha: 1.6 * (1 - age / LIFE) });
    },
  });
  pbDcLeaves(b, at, 9, k);
}

function* pbDcLeafBlade(b, user, target, move, helpers) {
  const k = user.scale, GATHER = 23, HOP = 12, side = Math.cos(pbLmAngle(user, target)) < 0 ? -1 : 1;
  yield* pbMtCloseIn(b, user, target, move, helpers, {
    gather: GATHER,
    // its wing wrapped round it catches light
    stand: (i) => {
      if (i === 0) b.sfx('leaf', 0.5, user.x, 0.8);
      if (i === 9) b.sfx('hh39f_blade_draw', 0.85, user.x);
      pbLsHold(user, 'LeafSpin', i < 5 ? 0 : i < 9 ? 1 : i < 12 ? 2 : 3);
      if (i > 5) pbLmInflow(b, pbTfMiddle(user), PB_DC_STOPS.leaf, { near: 14, far: 32, size: [1, 2] });
      if (i > 11 && i % 4 < 2) pbMtRim(user, PB_DC_LEAF);
      b.dimT = Math.max(b.dimT || 0, (0.25 * i) / GATHER);
    },
    rush: () => pbLsHold(user, 'LeafSpin', 3),
    trail: [120, 214, 80],
    draw: () => {},
    *strike(land) {
      const strikes = (dealt, isLast) => {
        if (!dealt) return;
        b.sfx('hh39f_leaf_cut', isLast ? 1 : 0.75, target.x, isLast ? 0.95 : 1.12);
        b.sfx('ar35md_leaf_cut', 0.6, target.x, isLast ? 0.9 : 1.1);
        pbLmSparks(b, pbLmBody(target), PB_DC_STOPS.leaf, isLast ? 16 : 8);
      };
      // round it goes, level,
      b.sfx('st27m2_sweep_whoosh', 0.6, user.x, 1.25);
      for (let i = 0; i < 9; i++) {
        pbLsHold(user, 'LeafSpin', i < 2 ? 4 : i < 5 ? 5 : 6);
        if (i === 1) {
          pbDcSlash(b, target, k, side > 0 ? 2.4 : 0.7, -side * 3.6);
          strikes(land({ frac: 0.45, kb: 0.8, hitstop: 6, shake: 0.4, punch: 0.08, fx: 'leaf', burst: false, impact: false, light: 0.3, highCrit: true }), false);
        }
        yield;
      }
      // and head over heels, the wing coming down on the target
      const z = user.z;
      b.sfx('st27m2_sweep_whoosh', 0.7, user.x);
      for (let i = 0; i < HOP + 4; i++) {
        user.z = z + 15 * k * Math.sin(Math.PI * Math.min(1, (i + 1) / HOP));
        user.vz = 0;
        pbLsHold(user, 'LeafFlip', i < 3 ? 3 : i < 6 ? 4 : i < 9 ? 5 : i < HOP ? 6 : 7);
        if (i === 4) {
          pbDcSlash(b, target, k * 1.15, -Math.PI / 2 - side * 0.9, side * 3);
          const dealt = land({ frac: 0.55, kb: 3.2, hitstop: 14, shake: 1, punch: 0.24, fx: 'leaf', burst: false, impact: true, light: 0.3, highCrit: true });
          strikes(dealt, true);
          if (dealt) {
            b.flash([235, 255, 220], 0.1, 3);
            helpers.slam(b, target.x, target.y, 0.6, { sfx: false, ringCol: '#c8f0a0' });
          }
        }
        yield;
      }
      user.z = z;
      for (let i = 0; i < 10; i++) yield;
    },
  });
}

/* ------------------------------------------------------------------------------------------------------------ Leaf Storm */

/** A whirl of leaves and wind standing on the ground at `at`, `on` (0..1) grown, `size` times as large as Decidueye needs it: the half
 *  of it behind what stands in it (isBehind), or the half before. */
function pbDcDrawWhirl(ctx, { leaf }, at, k, on, size, t, isBehind) {
  if (on < 0.03) return;
  const TALL = 54 * size, count = Math.round(34 * on * size), wide = (up) => (8 * size + 0.34 * up) * (0.6 + 0.5 * on) * k;
  const isHere = (a) => Math.sin(a) < 0 === isBehind;
  // the wind, in rings one above the other, each a stretch of light running round
  ctx.save();
  ctx.lineCap = 'round';
  for (let n = 0; n < 7; n++) {
    const up = ((n + 0.5) / 7) * TALL * (0.4 + 0.6 * on), r = wide(up), head = t * (0.34 - 0.02 * n) + n * 2.3, STEPS = 14;
    for (let i = 0; i < STEPS; i++) {
      const a = head - i * 0.2, next = a - 0.2, u = 1 - i / STEPS;
      if (!isHere((a + next) / 2)) continue;
      ctx.strokeStyle = pbLmRgba(i < 4 ? [214, 255, 150] : [112, 214, 76], 0.75 * on * u);
      ctx.lineWidth = 2.6 * k * u;
      ctx.beginPath();
      for (const turn of [a, next]) ctx.lineTo(at.x + Math.cos(turn) * r, at.y - up * k + Math.sin(turn) * r * 0.32);
      ctx.stroke();
    }
  }
  ctx.restore();
  for (let n = 0; n < count; n++) {
    const up = (t * 0.7 + n * 11) % TALL, a = pbLmNoise(n) * Math.PI * 2 + t * (0.13 + 0.05 * pbLmNoise(n + 0.5)), r = wide(up) * (0.85 + 0.4 * pbLmNoise(n + 0.2));
    if (isHere(a)) pbFxPieceAt(ctx, leaf.light[n % 4], { x: at.x + Math.cos(a) * r, y: at.y - up * k + Math.sin(a) * r * 0.32 }, k * 0.85, { angle: a + t * 0.2, alpha: 3 * on * (1 - up / TALL) });
  }
}

function* pbDcLeafStorm(b, user, target, move) {
  const k = user.scale, GATHER = 46, TRAVEL = 26, HITS = { 8: 0.2, 16: 0.2, 24: 0.25, 34: 0.35 }, RAGE = 38, LAST = 34;
  const storm = { x: user.x, y: user.y, on: 0, size: 1 }, reach = Math.max(1, target.bodyH / user.bodyH);
  const visuals = [true, false].map((isBehind) =>
    pbDcVisual(b, { layer: 'depth', y: () => storm.y + (isBehind ? -4 : 4), draw: (ctx, t, age, fx) => pbDcDrawWhirl(ctx, fx, storm, k, storm.on, storm.size, t, isBehind) }),
  );
  const dim = (much) => (b.dimT = Math.max(b.dimT || 0, much));
  const loop = `dcstorm${user.side}`;
  let facing = pbLmAngle(user, target), dealt = 0;
  try {
    // Leaves of light rise round it, more and more,
    b.sfx('leaf', 0.7, user.x, 0.8);
    b.loopStart?.(loop, 'spin_loop', 0.3, user.x);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.2);
      pbLsHold(user, 'WingRaise', Math.min(6, Math.floor(i / 6)));
      Object.assign(storm, { x: user.x, y: user.y, on: pbLmChargeGrowth(i, GATHER) });
      if (i % 12 === 5) b.sfx('leaf', 0.3 + 0.4 * storm.on, user.x, 1 + 0.2 * storm.on);
      dim(0.2 * storm.on);
      yield;
    }
    // and a beat of its wings sends them across.
    b.threat(user, target, 'proj', storm);
    b.sfx('dbvc_wing_beat', 0.8, user.x, 0.9);
    b.sfx('nm3x_deci_storm', 0.6, user.x, 1.1);
    for (let i = 0; i < TRAVEL; i++) {
      pbLsHold(user, 'LeafFlap', Math.min(4, Math.floor(i / 4)));
      const left = pbLmDistance(storm, target), way = pbLmAngle(storm, target);
      storm.x += Math.cos(way) * (left / (TRAVEL - i));
      storm.y += Math.sin(way) * (left / (TRAVEL - i));
      storm.size = pbLmLerp(1, reach * 1.1, (i + 1) / TRAVEL);
      if (i % 5 === 0) b.decals.scrape(storm.x - 5, storm.y, storm.x + 5, storm.y);
      dim(0.22);
      yield;
    }
    // They close round the target and cut it, until they burst apart.
    for (let i = 0; i < RAGE; i++) {
      pbLsHold(user, 'HoverBeat', 1 + (Math.floor(i / 3) % 7));
      if (pbLmCanHit(target)) Object.assign(storm, { x: target.x, y: target.y });
      dim(0.24);
      if (HITS[i] && pbLmCanHit(target)) {
        const isLast = i === LAST;
        const got = b.hit(user, target, move, { frac: HITS[i], kb: isLast ? 2.6 : 0.5, kbAng: facing, hitstop: isLast ? 14 : 5, shake: isLast ? 0.9 : 0.35, punch: isLast ? 0.2 : 0.06, fx: 'leaf', burst: false, impact: isLast, light: 0.3 }) || 0;
        dealt += got;
        if (got) {
          b.sfx('hh39f_leaf_cut', isLast ? 0.9 : 0.55, target.x, 1 + 0.05 * i / 8);
          pbLmSparks(b, pbLmBody(target), PB_DC_STOPS.leaf, isLast ? 18 : 7);
        }
        if (isLast) {
          storm.on = 0;
          pbDcBurst(b, 'whirl.leaves', { x: storm.x, y: storm.y }, { from: 1, k: k * PB_DC_FINE * reach * 1.25, ticks: 6, grow: 0.25 });
          pbDcLeaves(b, pbLmBody(target), 26, k, { far: 60 * reach, life: 44 });
          b.sfx('nm3x_deci_rain', 0.8, target.x);
          b.flash([220, 255, 200], 0.09, 3);
        }
      }
      yield;
    }
    storm.on = 0;
    if (!dealt) b.miss(target, move);
    else {
      b.changeStage(user, 'spa', -2);
      pbLmSay(b, user, 'SP. ATK HARSHLY FELL!', '#a8c0a0');
      b.sfx('nm3x_deci_drop', 0.6, user.x);
    }
    // It is spent.
    for (let i = 0; i < 44; i++) {
      pbLsHold(user, 'CloakGuard', i < 34 ? 1 : 0);
      user.sy = pbLmLerp(user.sy, i < 30 ? 0.94 : 1, 0.15);
      dim(0.24 * (1 - i / 26));
      yield;
    }
    pbTfRest(user);
  } finally {
    for (const visual of visuals) visual.dead = true;
    b.loopStop?.(loop);
    Object.assign(user, { freezeFrame: null, sy: 1 });
  }
}

/* ---------------------------------------------------------------------------------------------------------- Frenzy Plant */

/** Roots breaking out of the ground at `spot`: they grow, leaning over the way `lean` says (-1 left, 1 right), hold and sink back. */
function pbDcRoots(b, spot, k, hold, lean) {
  const GROW = 15, SINK = 20;
  pbDcVisual(b, {
    layer: 'depth',
    y: () => spot.y,
    owner: 'arena',
    life: GROW + hold + SINK,
    draw: (ctx, t, age, { roots: { brown } }) => {
      const frame = age < GROW ? Math.floor(age / 3) : age < GROW + hold ? 5 : Math.min(10, 6 + Math.floor((age - GROW - hold) / 4));
      const sway = age < GROW + hold ? 0.03 * Math.sin((age - GROW) * 0.25) * lean : 0;
      pbFxPieceAt(ctx, brown[frame], { x: spot.x, y: spot.y + 2 * k }, k * PB_DC_FINE, { flip: lean < 0, angle: sway });
    },
  });
  b.sfx('og11_wood_crack', 0.75, spot.x, 1);
  b.sfx('og11_root_burst', 0.45, spot.x, 1.1);
  b.decals.crater(spot.x, spot.y + 1, 6 * k);
  b.shakeAdd(0.3);
}

function* pbDcFrenzyPlant(b, user, target, move, { slam, dust }) {
  const k = user.scale, CALL = 45, WAY = 14, EACH = 28, QUAKE = 22, large = Math.max(1, target.bodyH / 34), z = user.z;
  const splinters = (at, count) => pbLmSparks(b, at, PB_DC_STOPS.wood, count, [1, 3]);
  let facing = pbLmAngle(user, target), dealt = 0;
  try {
    // It calls on them, its wings raised; the ground creaks.
    b.sfx('og11_creak', 0.6, user.x, 0.8);
    b.sfx('leaf', 0.5, user.x, 0.6);
    for (let i = 0; i < CALL; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.2);
      pbLsHold(user, 'WingRaise', Math.min(6, Math.floor(i / 6)));
      user.z = z + 9 * pbDcEase(Math.min(1, i / 24));
      user.vz = 0;
      if (i === 18) b.sfx('roar', 0.6, user.x, 0.6);
      pbLmInflow(b, pbTfMiddle(user), PB_DC_STOPS.leaf, { near: 18, far: 40 });
      if (i > 18 && i % 4 < 2) pbMtRim(user, PB_DC_LEAF);
      b.shakeAdd(0.01 + (0.02 * i) / CALL);
      yield;
    }
    // Its wings come down on the ground, and the cracks run across to the target.
    for (let i = 0; i < 3; i++) {
      pbLsHold(user, 'WingBeat', 1);
      user.z = z + 9 * (1 - (i + 1) / 3);
      yield;
    }
    slam(b, user.x, user.y, 1.1, { sfx: false, chunks: 6 });
    pbDcLeaves(b, { x: user.x, y: user.y - 4 }, 10, k);
    b.sfx('og11_stomp', 0.9, user.x, 0.8);
    b.sfx('skull_impact', 0.6, user.x, 0.6);
    b.threat(user, target, 'proj', {});
    for (let i = 0; i < WAY; i++) {
      pbLsHold(user, 'WingBeat', i < 5 ? 1 : 2);
      const at = { x: pbLmLerp(user.x, target.x, i / WAY), y: pbLmLerp(user.y, target.y, i / WAY) };
      if (i % 2 === 0) {
        b.decals.crack(at.x, at.y, 9, facing + (pbLmNoise(i) - 0.5));
        dust(b, at.x, at.y, 3, 0.7);
      }
      b.shakeAdd(0.05);
      yield;
    }
    // Roots break out round it, one after another, and lash down on it.
    const { minX, maxX, minY, maxY } = b.bounds, left = (n) => (3 - n) * EACH + QUAKE;
    for (let n = 0; n < 4; n++) {
      const way = facing + Math.PI + [-0.55, 0.55, 2.2, -2.2][n], far = 30 * large + target.radius * 0.5;
      const spot = { x: Math.min(maxX, Math.max(minX, target.x + Math.cos(way) * far)), y: Math.min(maxY, Math.max(minY, target.y + Math.sin(way) * far * 0.6)) };
      pbDcRoots(b, spot, k * large * 0.95, EACH - 15 + left(n), Math.sign(target.x - spot.x) || 1);
      dust(b, spot.x, spot.y, 10, 1.1);
      for (let i = 0; i < EACH; i++) {
        pbLsHold(user, 'WingRaise', 4 + (Math.floor(i / 7) % 3));
        if (n > 1 && i > 12 && dealt) Object.assign(target, { kvx: target.kvx * 0.4, kvy: target.kvy * 0.4 }); // (they have hold of it)
        if (i === 13 && pbLmCanHit(target) && pbLmDistance(spot, target) < far + 26) {
          const got = b.hit(user, target, move, { frac: 0.14, kb: 1.3, kbAng: pbLmAngle(spot, target), hitstop: 6, shake: 0.4, fx: 'leaf', impact: false, burst: false, hitSfx: [['og11_wood_crack', 0.5, 1.15], ['hit_heavy', 0.75, 0.85]] }) || 0;
          dealt += got;
          if (got) splinters(pbLmBody(target), 8);
        }
        yield;
      }
    }
    for (let i = 0; i < QUAKE; i++) {
      pbLsHold(user, 'WingRaise', 6);
      if (i % 4 === 0) dust(b, target.x, target.y, 3, 0.8);
      b.shakeAdd(0.06);
      yield;
    }
    // and the greatest of them right under it.
    pbLsHold(user, 'WingBeat', 0);
    const last = { x: target.x - (Math.cos(facing) < 0 ? -1 : 1) * 10 * k * large, y: target.y + 2 };
    pbDcRoots(b, last, k * large * 1.6, 16, Math.cos(facing) < 0 ? -1 : 1);
    slam(b, last.x, last.y, 1.6, { ang: -Math.PI / 2, sfx: false, chunks: 12 });
    b.sfx('og11_root_burst', 1, last.x, 0.85);
    b.sfx('skull_impact', 0.7, last.x, 0.6);
    for (let i = 0; i < 58; i++) {
      pbLsHold(user, 'WingBeat', i < 24 ? 1 : i < 40 ? 2 : 0);
      if (i === 3 && pbLmCanHit(target) && target.z < 16) {
        const got = b.hit(user, target, move, { frac: 0.6, kb: 1.2, kbAng: -Math.PI / 2, hitstop: 16, shake: 1, punch: 0.24, fx: 'leaf', launch: 7, impact: true, burst: false, hitSfx: [['hit_heavy', 1, 0.75], ['mf4_punch', 0.7, 0.7]] }) || 0;
        dealt += got;
        if (got) {
          splinters(pbLmBody(target), 16);
          pbDcLeaves(b, pbLmBody(target), 14, k, { far: 60, life: 40 });
        }
      }
      yield;
    }
    if (!dealt) b.miss(target, move);
    // It must rest.
    const REST = 70, { x, y } = pbLmBody(user);
    user.rechargeUntil = b.tick + REST;
    b.text(x, y - 34, `${user.name} MUST RECHARGE!`, { kind: 'status', color: '#ffcf4a', life: REST });
    b.sfx('og11_creak', 0.4, user.x, 0.7);
    for (let i = 0; i < REST; i++) {
      pbLsHold(user, 'CloakGuard', i < 62 ? 1 : 0);
      user.sy = 1 - 0.05 * Math.min(1, i / 12, (REST - i) / 10) * (1 + 0.4 * Math.sin(i * 0.21));
      yield;
    }
    pbTfRest(user);
  } finally {
    Object.assign(user, { freezeFrame: null, sy: 1 });
  }
}

/* ---------------------------------------------------------------------------------------------------------- Grassy Glide */

function* pbDcGrassyGlide(b, user, target, move, helpers) {
  const k = user.scale;
  yield* pbTfRush(b, user, target, move, helpers, {
    drawnWith: pbDcVisual,
    visual: {},
    sounds: ['dash', 'spin_loop'],
    runs: true,
    gather: 10,
    stand: (i, { facing }) => {
      pbLsHold(user, 'SlideKick', i < 5 ? 0 : 1);
      if (i % 3 === 0) pbDcLeaves(b, { x: user.x, y: user.y - 3 }, 3, k, { far: 26, life: 20 });
      if (i) return;
      b.sfx('lm17_drum_hit', 0.7, user.x, 0.95);
      b.sfx('leaf', 0.6, user.x, 0.8);
      pbDcBurst(b, 'dust.dash', { x: user.x - Math.cos(facing) * 8 * k, y: user.y + 1 }, { k: k * 1.2, ticks: 4, flip: Math.cos(facing) < 0 });
    },
    rush: { speed: 8.5, ticks: 30, turn: 0.2, gap: 2 },
    fly: (i, { facing }) => {
      pbLsHold(user, 'BraveDive', 1);
      pbTfLean(user, Math.cos(facing) < 0 ? Math.PI : 0);
      user.afterimage([110, 220, 90], 7, { tintA: 0.6, alpha0: 0.35 });
      if (i % 2 === 0) pbDcLeaves(b, { x: user.x, y: user.y - 4 }, 2, k, { way: facing + Math.PI, far: 34, life: 22 });
      if (i % 4 === 0) b.sfx('leaf', 0.25, user.x, 1.1);
      b.decals.line(user.x - Math.cos(facing) * 8, user.y + 1 - Math.sin(facing) * 8, user.x, user.y + 1, [150, 214, 96], 0.22);
    },
    behind: () => {},
    // the light before it, bowing as the air does
    over: (ctx, t, { bow }, { power, facing, isFlying }) => {
      if (!isFlying) return;
      const at = pbTfMiddle(user), ahead = 17 * k;
      pbFxPieceAt(ctx, bow.leaf[t % 6 < 3 ? 1 : 2], { x: at.x + Math.cos(facing) * ahead, y: at.y + Math.sin(facing) * ahead }, k * 0.6, { ...pbFxToward(facing), alpha: 0.92 * power });
    },
    blow: { kb: 4.5, hitstop: 10, shake: 0.7, punch: 0.22, fx: 'leaf', burst: false, impact: true, light: 0.3 },
    strike: ({ facing }) => {
      const at = pbLmBody(target);
      pbDcBurst(b, 'bow.leaf', { x: at.x + Math.cos(facing) * 8 * k, y: at.y + Math.sin(facing) * 8 * k }, { from: 1, k: k * 0.8, ticks: 4, grow: 0.3, ...pbFxToward(facing) });
      pbDcLeaves(b, at, 14, k, { way: facing, far: 60, life: 34 });
      helpers.slam(b, target.x, target.y, 0.7, { ang: facing, sfx: false, ringCol: '#c8f0a0' });
      b.sfx('lm17_swat', 1, target.x, 1.05);
      b.sfx('hit_heavy', 0.55, target.x, 0.9);
    },
    // it swerves round it and comes to a stand beyond
    away: { way: (user.y > (b.bounds.minY + b.bounds.maxY) / 2 ? -1 : 1) * 1.7, far: 56 },
    leave: (i) => pbLsHold(user, i < 6 ? 'LeapKick' : 'SlideKick', i < 6 ? 3 : 1),
    after: () => {},
  });
}
