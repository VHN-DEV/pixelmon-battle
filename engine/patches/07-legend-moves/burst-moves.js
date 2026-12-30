// Patch 07-legend-moves: the legendaries' signature bursts, each as the anime shows it. Shaymin's Seed Flare (it draws the polluted
// air in, glows light green with its flower pink, and lets it all out in a huge light-green blast; 40% Sp. Def -2), Victini's
// Searing Shot (an inferno of scarlet flames spreads round it and torches everything near; 30% burn) and Zygarde's Land's Wrath (it
// glows green, the ground cracks toward its foes and beams of green light burst up under them; every foe near the target). The
// shared helpers are in prelude.js, charge-and-fire.js and strike-moves.js.

/* ------------------------------------------------------------------------------------------------------------ Seed Flare */

const PB_SF = { green: [150, 255, 140], light: [226, 255, 210], pink: [255, 150, 200], deep: [60, 190, 90] };
const PB_SF_STOPS = {
  // grey smog drawn in, turning green as it arrives
  smog: [
    [0, [120, 110, 130], 0],
    [0.5, [150, 150, 140], 0.8],
    [1, [170, 255, 150], 1],
  ],
  sparkle: [
    [0, [255, 255, 255], 1],
    [0.4, [200, 255, 180], 1],
    [1, [90, 220, 110], 0],
  ],
  blast: [
    [0, [255, 255, 255], 0.9],
    [0.4, [200, 255, 180], 0.7],
    [1, [90, 220, 110], 0],
  ],
};

function* pbSeedFlare(b, user, target, move, { glow }) {
  const rng = b.vrng;
  const aim = { facing: pbLmAngle(user, target) },
    flare = { k: 0, wave: 0, fade: 1 };
  const vis = b.visual({
    layer: 'top',
    draw: (ctx, t) => {
      if (user.hidden) return;
      const at = pbLmBody(user);
      // its body glows light green, the flower on its head pink
      if (flare.k > 0.01) {
        glow(ctx, at.x, at.y, user.bodyH * (0.9 + 0.1 * Math.sin(t * 0.3)), PB_SF.green, 0.55 * flare.k);
        const head = user.pt('head');
        glow(ctx, head.x, head.y - 2, 6 + 3 * flare.k, PB_SF.pink, 0.85 * flare.k);
      }
      // the blast: a dome of light-green light swelling out round it
      if (flare.wave > 1 && flare.fade > 0.01) {
        const r = flare.wave;
        glow(ctx, at.x, at.y, r * 1.1, PB_SF.green, 0.4 * flare.fade);
        glow(ctx, at.x, at.y, r * 0.6, PB_SF.light, 0.55 * flare.fade);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const [scale, color, a, w] of [
          [1, PB_SF.light, 0.9, 3],
          [0.82, PB_SF.green, 0.6, 2],
        ]) {
          ctx.strokeStyle = pbLmRgba(color, a * flare.fade);
          ctx.lineWidth = w;
          ctx.beginPath();
          ctx.ellipse(user.x, user.y, r * scale, r * scale * 0.5, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    },
  });
  let dealt = 0;
  try {
    // 1. It draws the polluted air into its body, glowing ever brighter.
    user.face(aim.facing);
    user.play(pbLmPose(user, 'Charge', 'Idle'), { loop: true, speed: 0.7 });
    b.sfx('hh39d_grow', 0.8, user.x, 0.9);
    b.sfx('og11m_star_gather', 0.7, user.x, 1.1);
    for (let i = 0; i < 34; i++) {
      flare.k = pbLmEaseOut(Math.min(1, (i + 1) / 24));
      for (let n = 0; n < 2; n++)
        pbLmInflow(b, pbLmBody(user), PB_SF_STOPS.smog, { near: 18, far: 56, life: 16, size: [2, 3.6], shape: 'glow' });
      b.dimT = 0.3 * Math.min(1, i / 12);
      yield;
    }
    // 2. It lets it all out as a huge light-green blast, which sweeps over the target.
    b.threat(user, target, 'aoe');
    b.sfx('explosion', 0.9, user.x, 1.2);
    b.sfx('dbme_sun_bloom', 0.9, user.x, 1.2);
    b.flash([220, 255, 210], 0.4, 8);
    b.shakeAdd(0.8);
    const reach = pbLmCanHit(target) ? pbLmDistance(user, target) + target.radius : move.range[1];
    for (let i = 0; i < 20; i++) {
      flare.wave = pbLmEaseOut((i + 1) / 20) * Math.max(reach + 24, 60);
      flare.k = Math.max(0, flare.k - 0.06);
      if (i % 2 === 0) pbLmSparks(b, pbLmBody(user), PB_SF_STOPS.sparkle, 4, [2, 5]);
      if (!dealt && pbLmCanHit(target) && flare.wave >= pbLmDistance(user, target)) {
        dealt = b.hit(user, target, move, { frac: 1, kb: 4, kbAng: aim.facing, hitstop: 12, shake: 0.9, punch: 0.2, fx: 'leaf' }) || -1;
        if (dealt > 0 && b.rng.chance(0.4)) pbLmStage(b, target, 'spd', -2, 'SP. DEF');
      }
      b.dimT = 0.3;
      yield;
    }
    if (dealt <= 0) b.miss(target, move);
    user.play('Idle', { loop: true });
    for (let i = 0; i < 14; i++) {
      flare.fade = Math.max(0, flare.fade - 0.08);
      flare.wave += 2;
      yield;
    }
  } finally {
    vis.dead = true;
  }
}

/* ---------------------------------------------------------------------------------------------------------- Searing Shot */

const PB_SS2_STOPS = {
  flame: [
    [0, [255, 255, 230], 1],
    [0.2, [255, 200, 90], 1],
    [0.5, [255, 70, 40], 0.95],
    [1, [140, 10, 10], 0],
  ],
  ember: [
    [0, [255, 240, 200], 1],
    [0.5, [255, 90, 40], 1],
    [1, [160, 20, 10], 0],
  ],
};

function* pbSearingShot(b, user, target, move, { glow }) {
  const rng = b.vrng,
    fx = b.fx;
  const aim = { facing: pbLmAngle(user, target) },
    heat = { k: 0 };
  const vis = b.visual({
    layer: 'top',
    draw: (ctx, t) => {
      if (user.hidden || heat.k <= 0.01) return;
      const at = pbLmBody(user);
      glow(ctx, at.x, at.y, user.bodyH * (1 + 0.12 * Math.sin(t * 0.6)), [255, 60, 30], 0.5 * heat.k);
      glow(ctx, at.x, at.y, user.bodyH * 0.5, [255, 220, 140], 0.6 * heat.k);
    },
  });
  let dealt = 0;
  try {
    // 1. Scarlet flames whirl up round it.
    user.face(aim.facing);
    user.play(pbLmPose(user, 'Charge', 'Idle'), { loop: true, speed: 0.8 });
    b.sfx('flame_start', 0.9, user.x, 1);
    b.sfx('dbk_fire_vortex', 0.8, user.x, 1.1);
    for (let i = 0; i < 26; i++) {
      heat.k = Math.min(1, (i + 1) / 14);
      for (let n = 0; n < 2; n++) {
        const a = i * 0.45 + n * Math.PI + rng.range(-0.2, 0.2),
          r = user.radius * 1.3;
        fx.add({
          x: user.x + Math.cos(a) * r,
          y: user.y + Math.sin(a) * r * 0.5 - 4,
          vx: -Math.sin(a) * 1.2,
          vy: -rng.range(0.8, 1.6),
          life: rng.int(12, 18),
          size: rng.range(3, 5),
          size1: 0.5,
          stops: PB_SS2_STOPS.flame,
          shape: 'glow',
        });
      }
      b.dimT = 0.3 * Math.min(1, i / 10);
      yield;
    }
    // 2. The inferno: a wall of scarlet fire spreads out round it and torches every foe it reaches.
    b.threat(user, target, 'aoe');
    b.sfx('dbk_fire_burst', 1, user.x, 0.9);
    b.sfx('explosion', 0.7, user.x, 1.1);
    b.flash([255, 170, 120], 0.3, 6);
    b.shakeAdd(0.8);
    const reach = move.range[1],
      struck = new Set();
    for (let i = 0; i < 18; i++) {
      const r = pbLmEaseOut((i + 1) / 18) * reach;
      for (let n = 0; n < 10; n++) {
        const a = rng.range(0, Math.PI * 2);
        fx.add({
          x: user.x + Math.cos(a) * r,
          y: user.y + Math.sin(a) * r * 0.55,
          vx: Math.cos(a) * 0.8,
          vy: -rng.range(0.8, 2),
          life: rng.int(14, 22),
          size: rng.range(4, 7),
          size1: 1,
          stops: PB_SS2_STOPS.flame,
          shape: 'glow',
        });
      }
      if (i === 0)
        fx.add({
          x: user.x,
          y: user.y,
          life: 26,
          size: 10,
          size1: reach,
          stops: PB_SS2_STOPS.flame,
          shape: 'ring',
          layer: 'ground',
          width: 5,
          add: true,
          squash: 0.55,
        });
      for (const foe of pbLmFoesNear(b, user, target, user, r)) {
        if (struck.has(foe)) continue;
        struck.add(foe);
        const hit =
          b.hit(user, foe, move, {
            frac: 1,
            kb: 3.5,
            kbAng: pbLmAngle(user, foe),
            hitstop: 10,
            shake: 0.7,
            punch: 0.15,
            fx: 'fire',
            status: { s: 'brn', p: 0.3 },
          }) || 0;
        if (foe === target) dealt = hit;
      }
      heat.k = Math.max(0, 1 - i / 18);
      b.dimT = 0.3;
      yield;
    }
    if (!dealt) b.miss(target, move);
    heat.k = 0;
    user.play('Idle', { loop: true });
    for (let i = 0; i < 12; i++) yield;
  } finally {
    vis.dead = true;
  }
}

/* ---------------------------------------------------------------------------------------------------------- Land's Wrath */

const PB_LW = { green: [90, 255, 130], light: [210, 255, 220], deep: [20, 150, 70] };
const PB_LW_STOPS = {
  cell: [
    [0, [240, 255, 240], 1],
    [0.4, [110, 255, 140], 1],
    [1, [20, 150, 70], 0],
  ],
  dust: [
    [0, [170, 150, 120], 0.8],
    [1, [120, 100, 80], 0],
  ],
};

/** A crack in the ground from `from` to `to` (screen points on the ground), drawn up to `grown` (0..1) of the way; it glows green. */
function pbLwDrawCrack(ctx, crack, grown, alpha, glow) {
  const { pts } = crack,
    upto = Math.max(1, Math.floor(grown * (pts.length - 1)));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [w, color, a] of [
    [6, PB_LW.deep, 0.5],
    [3, PB_LW.green, 0.9],
    [1.2, PB_LW.light, 1],
  ]) {
    ctx.strokeStyle = pbLmRgba(color, a * alpha);
    ctx.lineWidth = w;
    ctx.beginPath();
    for (let i = 0; i <= upto; i++) ctx[i ? 'lineTo' : 'moveTo'](pts[i].x, pts[i].y);
    ctx.stroke();
  }
  ctx.restore();
  const tip = pts[upto];
  if (grown < 1) glow(ctx, tip.x, tip.y, 8, PB_LW.green, 0.8 * alpha);
}

/** A beam of green light bursting up from the ground at (x, y), `h` tall, `k` its strength. */
function pbLwDrawPillar(ctx, x, y, h, w, k, glow) {
  if (k <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [s, color, a] of [
    [1.8, PB_LW.deep, 0.35],
    [1, PB_LW.green, 0.7],
    [0.4, PB_LW.light, 1],
  ]) {
    const half = w * s * 0.5;
    const g = ctx.createLinearGradient(x, y, x, y - h);
    g.addColorStop(0, pbLmRgba(color, a * k));
    g.addColorStop(1, pbLmRgba(color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - half, y - h, half * 2, h);
  }
  ctx.restore();
  glow(ctx, x, y, w * 1.6, PB_LW.green, 0.7 * k);
}

function* pbLandsWrath(b, user, target, move, { glow }) {
  const rng = b.vrng,
    fx = b.fx;
  const aim = { facing: pbLmAngle(user, target) },
    state = { k: 0, grown: 0, burst: 0, fade: 1 };
  const foes = pbLmCanHit(target) ? pbLmFoesNear(b, user, target, target, 70) : [];
  // the cracks: zigzags along the ground from its feet to each foe's
  const cracks = foes.map((foe) => {
    const pts = [],
      n = 12,
      side = { x: -(foe.y - user.y), y: foe.x - user.x },
      len = Math.hypot(side.x, side.y) || 1;
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        off = i && i < n ? rng.range(-7, 7) : 0;
      pts.push({ x: pbLmLerp(user.x, foe.x, u) + (side.x / len) * off, y: pbLmLerp(user.y, foe.y, u) + (side.y / len) * off * 0.6 });
    }
    return {
      foe,
      pts,
      beams: Array.from({ length: 7 }, () => ({ dx: rng.range(-1.4, 1.4), dy: rng.range(-0.7, 0.7), h: rng.range(0.7, 1.2) })),
      // the light that breaks out of the crack on its way to the foe, from `at` (0..1) of it
      jets: pts.slice(2, n).map((p, i) => ({ ...p, at: (i + 2) / n, h: rng.range(0.35, 0.8), w: rng.range(0.6, 1.1) })),
    };
  });
  const ground = b.visual({
    layer: 'ground',
    draw: (ctx) => {
      for (const crack of cracks) pbLwDrawCrack(ctx, crack, state.grown, state.fade, glow);
    },
  });
  const vis = b.visual({
    layer: 'top',
    draw: (ctx, t) => {
      if (user.hidden) return;
      if (state.k > 0.01) {
        // it glows green, its cells shining
        const at = pbLmBody(user);
        glow(ctx, at.x, at.y, user.bodyH * 0.85, PB_LW.green, 0.5 * state.k);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = pbLmRgba(PB_LW.light, 0.7 * state.k);
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 6; i++) {
          const a = t * 0.03 + (i * Math.PI) / 3,
            r = user.bodyH * 0.55;
          pbLmHexagon(ctx, at.x + Math.cos(a) * r, at.y + Math.sin(a) * r * 0.7, 4 + 1.5 * Math.sin(t * 0.3 + i), 0);
          ctx.stroke();
        }
        ctx.restore();
      }
      for (const crack of cracks) {
        const foe = crack.foe,
          w = Math.max(8, foe.radius * 0.5, user.radius * 0.35),
          spread = Math.max(foe.radius, user.radius * 0.5),
          tall = Math.max(foe.bodyH * 1.8, user.bodyH * 1.15);
        for (const jet of crack.jets) {
          const k = Math.min(1, Math.max(0, (state.grown - jet.at) * 5));
          pbLwDrawPillar(ctx, jet.x, jet.y, tall * jet.h * k, w * jet.w, k * (1 - 0.6 * state.burst) * state.fade, glow);
        }
        for (const beam of crack.beams)
          pbLwDrawPillar(
            ctx,
            foe.x + beam.dx * spread,
            foe.y + beam.dy * spread * 0.5,
            tall * beam.h * state.burst,
            w,
            state.burst * state.fade,
            glow,
          );
      }
    },
  });
  let dealt = 0;
  try {
    // 1. It glows green, gathering the power of the land.
    user.face(aim.facing);
    user.play(pbLmPose(user, 'Charge', 'Idle'), { loop: true, speed: 0.7 });
    b.sfx('hh39d_grow', 0.8, user.x, 0.7);
    for (let i = 0; i < 26; i++) {
      state.k = Math.min(1, (i + 1) / 12);
      if (i % 2 === 0) pbLmInflow(b, pbLmBody(user), PB_LW_STOPS.cell, { near: 14, far: 40, life: 12 });
      b.dimT = 0.3 * Math.min(1, i / 10);
      yield;
    }
    // 2. The ground cracks toward its foes...
    b.threat(user, target, 'ground');
    b.sfx('hh39a_rumble', 1, user.x);
    user.play(pbLmPose(user, 'Attack', 'Idle'));
    for (let i = 0; i < 14; i++) {
      state.grown = pbLmEaseOut((i + 1) / 14);
      b.dimT = 0.45;
      b.shakeAdd(0.05);
      if (i % 2 === 0)
        for (const crack of cracks) {
          const tip = crack.pts[Math.floor(state.grown * (crack.pts.length - 1))];
          fx.add({
            x: tip.x,
            y: tip.y,
            vx: rng.range(-0.5, 0.5),
            vy: -rng.range(0.3, 0.8),
            life: 20,
            size: 3,
            size1: 8,
            stops: PB_LW_STOPS.dust,
            shape: 'pxpuff',
            add: false,
          });
        }
      yield;
    }
    // 3. ...and beams of green light burst up under them.
    b.sfx('explosion', 0.8, target.x, 0.8);
    b.sfx('dbvb_steel_slam', 0.5, target.x, 0.7);
    b.flash([200, 255, 210], 0.3, 6);
    b.shakeAdd(1);
    for (const crack of cracks) {
      if (!pbLmCanHit(crack.foe)) continue;
      const hit =
        b.hit(user, crack.foe, move, {
          frac: 1,
          kb: 2,
          kbAng: pbLmAngle(user, crack.foe),
          hitstop: 12,
          shake: 0.9,
          punch: 0.2,
          fx: 'rock',
          launch: 2,
        }) || 0;
      if (crack.foe === target) dealt = hit;
      pbLmSparks(b, pbLmBody(crack.foe), PB_LW_STOPS.cell, 40, [1.5, 6]);
      // (the ground stays split)
      crack.pts.slice(1).forEach((p, i) => {
        const from = crack.pts[i];
        b.decals.crack(from.x, from.y, pbLmDistance(from, p) * 1.2, pbLmAngle(from, p));
      });
      b.decals.crater(crack.foe.x, crack.foe.y, 13);
    }
    for (let i = 0; i < 22; i++) {
      state.burst = Math.min(1, (i + 1) / 4);
      state.k = Math.max(0, state.k - 0.06);
      b.dimT = 0.45;
      yield;
    }
    if (!dealt) b.miss(target, move);
    user.play('Idle', { loop: true });
    for (let i = 0; i < 12; i++) {
      state.fade = Math.max(0, state.fade - 0.09);
      yield;
    }
  } finally {
    vis.dead = true;
    ground.dead = true;
  }
}
