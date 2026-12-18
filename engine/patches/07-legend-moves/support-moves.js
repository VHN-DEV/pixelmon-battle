// Patch 07-legend-moves: the legendaries' signature support moves and song, each as the anime shows it. Xerneas's Geomancy (rainbow
// light erupts from the ground round it as it absorbs power; Sp. Atk, Sp. Def and Speed +2), Manaphy's Tail Glow (its tail flickers
// with light; Sp. Atk +3) and Heart Swap (pink energy from its antennae swaps its stat changes with the target's), Meloetta's Relic
// Song (it sings an ancient song in a glowing sphere, notes and rings of sound go out to every foe near; 10% sleep each; then
// Meloetta changes form: the page's form system, src/offline/js/main.js, does that once the move marks it sang, pbRelicSongAt). Status
// moves give the AI their worth (utility), as the engine's own do.

/** The worth of a stat-raising move to the AI, as the engine's Nasty Plot has it: none once raised enough or when it is low on HP. */
const pbLmBoostWorth = (stat, enough) => (user, target, dist) => {
  const stage = user.stages?.[stat] || 0;
  return stage >= enough || user.hp / user.maxHp < 0.4 ? 0 : (stage >= 2 ? 40 : 110) * (dist > 70 ? 1.2 : 0.6);
};

/** The sum of a fighter's stat changes. */
const pbLmStageSum = (f) => Object.values(f.stages || {}).reduce((sum, n) => sum + (n || 0), 0);

/* ------------------------------------------------------------------------------------------------------------- Geomancy */

const PB_GEO_RAINBOW = [
  [255, 90, 90],
  [255, 170, 60],
  [255, 240, 90],
  [90, 230, 120],
  [80, 170, 255],
  [170, 110, 255],
];

function* pbGeomancy(b, user, target, move, { glow }) {
  const rng = b.vrng,
    fx = b.fx;
  const geo = { k: 0, rise: 0 };
  const color = (n) => PB_GEO_RAINBOW[((n % 6) + 6) % 6];
  // a ring of rainbow light pillars round it, rising from the ground
  const pillars = Array.from({ length: 12 }, (_, i) => ({ a: (i / 12) * Math.PI * 2, h: rng.range(0.7, 1.1), c: color(i) }));
  const ring = (front) =>
    b.visual({
      layer: front ? 'depth' : 'ground',
      y: front ? () => user.y + 1 : undefined,
      draw: (ctx, t) => {
        if (user.hidden || geo.k <= 0.01) return;
        const r = user.radius + 22;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const p of pillars) {
          const a = p.a + t * 0.01,
            x = user.x + Math.cos(a) * r,
            y = user.y + Math.sin(a) * r * 0.5;
          if (front !== Math.sin(a) > 0) continue; // the near half in front of it, the far half behind
          const h = user.bodyH * 1.6 * p.h * geo.rise,
            g = ctx.createLinearGradient(x, y, x, y - h);
          g.addColorStop(0, pbLmRgba(p.c, 0.8 * geo.k));
          g.addColorStop(1, pbLmRgba(p.c, 0));
          ctx.fillStyle = g;
          ctx.fillRect(x - 3, y - h, 6, h);
        }
        ctx.restore();
        if (!front) glow(ctx, user.x, user.y, r * 1.2, [255, 255, 255], 0.25 * geo.k);
      },
    });
  const back = ring(false),
    front = ring(true);
  const vis = b.visual({
    layer: 'top',
    draw: (ctx, t) => {
      if (user.hidden || geo.k <= 0.01) return;
      // its horns shine, cycling through the rainbow
      const head = user.pt('head'),
        c = color(Math.floor(t / 6));
      glow(ctx, head.x, head.y - 4, 12 + 4 * Math.sin(t * 0.4), c, 0.8 * geo.k);
      glow(ctx, pbLmBody(user).x, pbLmBody(user).y, user.bodyH * 0.8, [255, 255, 255], 0.25 * geo.k);
    },
  });
  try {
    // It absorbs power from the land: rainbow light erupts round it and streams up into it.
    user.play(pbLmPose(user, 'Charge', 'Idle'), { loop: true, speed: 0.6 });
    pbLmSay(b, user, `${user.name} IS ABSORBING POWER!`, '#ffe08a');
    b.sfx('lc45l_geo_chime', 0.9, user.x);
    b.sfx('hh39d_grow', 0.7, user.x, 1.1);
    for (let i = 0; i < 70; i++) {
      geo.k = Math.min(1, (i + 1) / 12);
      geo.rise = pbLmEaseOut(Math.min(1, (i + 1) / 24));
      if (i % 2 === 0) {
        const a = rng.range(0, Math.PI * 2),
          r = user.radius + rng.range(10, 30),
          c = color(rng.int(0, 5));
        fx.add({
          x: user.x + Math.cos(a) * r,
          y: user.y + Math.sin(a) * r * 0.5,
          vx: -Math.cos(a) * 0.4,
          vy: -rng.range(1, 2.2),
          life: rng.int(20, 32),
          size: rng.range(1.5, 2.6),
          size1: 0.5,
          stops: [
            [0, [255, 255, 255], 1],
            [0.4, c, 1],
            [1, c, 0],
          ],
          shape: 'px',
          glow: 1,
        });
      }
      if (i === 40) b.sfx('lc45l_geo_chime', 0.8, user.x, 1.2);
      b.dimT = 0.35 * Math.min(1, i / 16);
      yield;
    }
    b.flash([255, 250, 230], 0.25, 6);
    b.sfx('dbme_sun_bloom', 0.8, user.x, 1.3);
    pbLmStage(b, user, 'spa', 2, 'SP. ATK');
    pbLmStage(b, user, 'spd', 2, 'SP. DEF');
    pbLmStage(b, user, 'spe', 2, 'SPEED');
    user.play('Idle', { loop: true });
    for (let i = 0; i < 16; i++) {
      geo.k = Math.max(0, geo.k - 0.07);
      yield;
    }
  } finally {
    vis.dead = back.dead = front.dead = true;
  }
}

/* ------------------------------------------------------------------------------------------------------------ Tail Glow */

function* pbTailGlow(b, user, target, move, { glow }) {
  const light = { k: 0 };
  // its tail: behind and low, away from the way it faces
  const tail = () => {
    const at = pbLmBody(user),
      back = Math.cos(user.ang ?? 0) >= 0 ? -1 : 1;
    return { x: at.x + back * user.radius * 0.8, y: at.y + user.bodyH * 0.2 };
  };
  // drawn behind it and sized to it, so a small Manaphy still shows in front of its light
  const size = Math.max(5, user.bodyH * 0.5);
  const vis = b.visual({
    layer: 'depth',
    y: () => user.y - 1,
    draw: (ctx, t) => {
      if (user.hidden || light.k <= 0.01) return;
      const p = tail(),
        flicker = 0.7 + 0.3 * Math.sin(t * 1.3) * Math.sin(t * 0.37);
      glow(ctx, p.x, p.y, size * (light.k * flicker + 0.25), [255, 250, 190], 0.8 * light.k);
      glow(ctx, p.x, p.y, size * 0.35 * light.k, [255, 255, 255], light.k);
    },
  });
  try {
    user.play(pbLmPose(user, 'Charge', 'Idle'), { loop: true, speed: 0.8 });
    b.sfx('gf55ma_t_glow', 0.9, user.x);
    for (let i = 0; i < 40; i++) {
      light.k = Math.min(1, (i + 1) / 10);
      if (i % 3 === 0)
        pbLmSparks(
          b,
          tail(),
          [
            [0, [255, 255, 255], 1],
            [1, [255, 240, 150], 0],
          ],
          2,
          [0.5, 1.5],
        );
      b.dimT = 0.3 * Math.min(1, i / 10);
      yield;
    }
    pbLmStage(b, user, 'spa', 3, 'SP. ATK');
    user.play('Idle', { loop: true });
    for (let i = 0; i < 12; i++) {
      light.k = Math.max(0, light.k - 0.09);
      yield;
    }
  } finally {
    vis.dead = true;
  }
}

/* ----------------------------------------------------------------------------------------------------------- Heart Swap */

const PB_HS = { pink: [255, 130, 200], light: [255, 220, 240] };

/** A heart of pink light at (x, y), `s` across. */
function pbHsDrawHeart(ctx, x, y, s, alpha, glow) {
  glow(ctx, x, y, s * 1.6, PB_HS.pink, 0.6 * alpha);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = pbLmRgba(PB_HS.light, 0.95 * alpha);
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.45);
  ctx.bezierCurveTo(x - s * 0.9, y - s * 0.1, x - s * 0.4, y - s * 0.75, x, y - s * 0.3);
  ctx.bezierCurveTo(x + s * 0.4, y - s * 0.75, x + s * 0.9, y - s * 0.1, x, y + s * 0.45);
  ctx.fill();
  ctx.restore();
}

function* pbHeartSwap(b, user, target, move, { glow }) {
  // two hearts: one from its antennae to the target, one from the target back
  const hearts = { out: null, back: null, k: 0 };
  const vis = b.visual({
    layer: 'top',
    draw: (ctx, t) => {
      if (hearts.k > 0.01 && !user.hidden) {
        const head = user.pt('head');
        glow(ctx, head.x, head.y - 4, 10, PB_HS.pink, 0.8 * hearts.k);
      }
      for (const h of [hearts.out, hearts.back]) if (h) pbHsDrawHeart(ctx, h.x, h.y + Math.sin(t * 0.3) * 2, 9, 1, glow);
    },
  });
  try {
    user.face(pbLmAngle(user, target));
    user.play(pbLmPose(user, 'Charge', 'Idle'), { loop: true, speed: 0.8 });
    b.sfx('lg13l_kiss_blow', 0.8, user.x, 1.1);
    // 1. Its antennae glow pink.
    for (let i = 0; i < 20; i++) {
      hearts.k = Math.min(1, (i + 1) / 8);
      yield;
    }
    // 2. The hearts cross: one to the target, one back to it.
    if (!pbLmCanHit(target)) return b.miss(target, move);
    b.sfx('dbvb_teleport', 0.7, user.x, 1.3);
    for (let i = 0; i < 24; i++) {
      const u = pbLmEaseOut((i + 1) / 24),
        from = user.pt('head'),
        to = pbLmBody(target),
        arc = Math.sin(u * Math.PI) * 26;
      hearts.out = { x: pbLmLerp(from.x, to.x, u), y: pbLmLerp(from.y, to.y, u) - arc };
      hearts.back = { x: pbLmLerp(to.x, from.x, u), y: pbLmLerp(to.y, from.y, u) + arc * 0.6 };
      yield;
    }
    hearts.out = hearts.back = null;
    // 3. Their stat changes are swapped.
    const mine = { ...(user.stages || {}) };
    user.stages = { ...(target.stages || {}) };
    target.stages = mine;
    b.sfx('lg13r3e_kiss_burst', 0.8, target.x, 1.1);
    for (const f of [user, target]) {
      pbLmSparks(
        b,
        pbLmBody(f),
        [
          [0, [255, 255, 255], 1],
          [0.5, PB_HS.pink, 1],
          [1, PB_HS.pink, 0],
        ],
        12,
        [1, 2.5],
      );
      pbLmSay(b, f, 'STAT CHANGES SWAPPED!', '#ff9ad0');
    }
    user.play('Idle', { loop: true });
    for (let i = 0; i < 12; i++) {
      hearts.k = Math.max(0, hearts.k - 0.09);
      yield;
    }
  } finally {
    vis.dead = true;
  }
}

/** Heart Swap is worth using when the target's stat changes are better than its own. */
const pbHeartSwapWorth = (user, target) => {
  const gain = target ? pbLmStageSum(target) - pbLmStageSum(user) : 0;
  return gain >= 2 ? 60 + 25 * gain : 0;
};

/* ----------------------------------------------------------------------------------------------------------- Relic Song */

/** A note of music at (x, y), `s` tall: a head and a stem with a flag, in `color`. */
function pbRsDrawNote(ctx, x, y, s, color, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, s * 0.12);
  ctx.beginPath();
  ctx.ellipse(x, y, s * 0.3, s * 0.22, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + s * 0.27, y);
  ctx.lineTo(x + s * 0.27, y - s);
  ctx.quadraticCurveTo(x + s * 0.6, y - s * 0.75, x + s * 0.55, y - s * 0.45);
  ctx.stroke();
  ctx.restore();
}

function* pbRelicSong(b, user, target, move, { glow }) {
  const rng = b.vrng;
  const song = { sphere: 0, rings: [], notes: [] };
  const vis = b.visual({
    layer: 'top',
    draw: (ctx, t) => {
      if (user.hidden) return;
      const at = pbLmBody(user);
      if (song.sphere > 0.01) {
        glow(ctx, at.x, at.y, user.bodyH * (0.9 + 0.1 * Math.sin(t * 0.4)), [170, 255, 220], 0.55 * song.sphere);
        glow(ctx, at.x, at.y, user.bodyH * 0.5, [255, 255, 255], 0.6 * song.sphere);
      }
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const ring of song.rings) {
        const u = (b.tick - ring.t) / 30;
        if (u >= 1) continue;
        ctx.strokeStyle = pbLmRgba([170, 255, 220], 0.8 * (1 - u));
        ctx.lineWidth = 2.5 * (1 - u) + 0.5;
        ctx.beginPath();
        ctx.ellipse(user.x, at.y, ring.reach * u, ring.reach * u * 0.55, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
      for (const note of song.notes) {
        const u = (b.tick - note.t) / 50;
        if (u < 1) pbRsDrawNote(ctx, note.x + note.vx * u * 50, note.y - u * 34 + Math.sin(u * 9 + note.p) * 4, 9, note.c, 1 - u);
      }
    },
  });
  let dealt = 0;
  try {
    // 1. It sings an ancient song in a glowing sphere: notes rise round it and rings of sound go out to every foe near.
    user.face(pbLmAngle(user, target));
    user.play(pbLmPose(user, 'Sing', 'Charge', 'Idle'), { loop: true });
    b.threat(user, target, 'aoe');
    b.sfx('ar35mc_sing', 0.9, user.x);
    b.sfx('gmxb_song', 0.6, user.x);
    const reach = move.range[1],
      struck = new Set();
    for (let i = 0; i < 48; i++) {
      song.sphere = Math.min(1, (i + 1) / 10);
      if (i % 6 === 0)
        song.notes.push({
          x: user.x + rng.range(-16, 16),
          y: pbLmBody(user).y,
          vx: rng.range(-0.5, 0.5),
          p: rng.range(0, 6),
          c: rng.chance(0.5) ? '#a8ffe0' : '#ffe08a',
          t: b.tick,
        });
      if (i % 10 === 0) song.rings.push({ t: b.tick, reach });
      // a foe is struck as the first ring of sound reaches it
      if (i >= 4) {
        const r = Math.min(reach, ((i - 4) / 30) * reach);
        for (const foe of pbLmFoesNear(b, user, target, user, r)) {
          if (struck.has(foe)) continue;
          struck.add(foe);
          const hit =
            b.hit(user, foe, move, {
              frac: 1,
              kb: 2,
              kbAng: pbLmAngle(user, foe),
              hitstop: 8,
              shake: 0.5,
              punch: 0.1,
              fx: 'psychic',
              status: { s: 'slp', p: 0.1 },
            }) || 0;
          if (foe === target) dealt = hit;
        }
      }
      b.dimT = 0.3 * Math.min(1, i / 10);
      yield;
    }
    if (!dealt) b.miss(target, move);
    user.pbRelicSongAt = b.tick; // (Meloetta changes form once the move ends: src/offline/js/main.js relicSongForm)
    // 2. The song ends and its sphere fades.
    user.play('Idle', { loop: true });
    for (let i = 0; i < 14; i++) {
      song.sphere = Math.max(0, song.sphere - 0.08);
      yield;
    }
  } finally {
    vis.dead = true;
  }
}
