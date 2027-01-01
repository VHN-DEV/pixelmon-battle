// Patch 07-legend-moves: Jungle Healing, the move of Zarude, as in Secrets of the Jungle (the 23rd film).
//
// It puts its hands to the ground and becomes one with the jungle: vines shining green run out over the ground, to who fights beside it too,
// grass and flowers spring up along them, and leaves rise round both in a green light. It gives back a quarter of their HP and cures them, as
// Lunar Blessing does (sinnoh-moves.js), and as often a battle.

const PB_JUNGLE = {
  light: [120, 255, 120],
  vine: { dark: [[22, 92, 40], 1], mid: [[74, 186, 66], 1], leaf: [[150, 232, 96], 1], lit: [[226, 255, 190], 1] },
  meadow: { root: [[34, 120, 52], 0.95], leaf: [[74, 186, 66], 1], blade: [[156, 240, 104], 1] },
  leaves: { dark: [[34, 110, 48], 1], mid: [[96, 210, 72], 1], light: [[196, 252, 130], 1] },
  /** A leaf as it turns in the air. */
  turns: [[' m ', 'mlm', 'mlm', ' d '], ['  mm', ' mll', 'dmm '], ['dmmm', ' ll '], ['mm  ', 'llm ', ' mmd']], // prettier-ignore
  motes: [[0, [255, 255, 255], 0], [0.2, [236, 255, 200], 1], [0.6, [130, 255, 120], 0.9], [1, [40, 160, 80], 0]], // prettier-ignore
};

/** A vine on the ground from `from`, `long` px along `way`, as far out as `grown` (0..1), leaves on it and lights running out through it. */
function pbAddJungleVine(px, from, way, long, grown, seed, t) {
  for (let along = 0; along <= long * grown; along++) {
    const off = (6 * Math.sin(along / 8 + seed) + 7 * Math.sin(along / 19 + seed * 3)) * Math.min(1, along / 24),
      x = Math.round(from.x + Math.cos(way) * along - Math.sin(way) * off),
      y = Math.round(from.y + (Math.sin(way) * along + Math.cos(way) * off) * 0.55),
      runs = ((((along - t * 1.6) / 34 + seed) % 1) + 1) % 1;
    px.add('dark', x - 1, y + 1, 3);
    px.add(runs > 0.8 ? 'lit' : 'mid', x - 1, y, 3);
    if (along % 9 === 4) {
      const side = along % 18 < 9 ? -1 : 1;
      px.add('leaf', x - 1, y + side * 2, 3);
      px.add('leaf', x, y + side * 3, 2);
    }
  }
}

/** Leaves rise round `f` and whirl about it, those behind it or before it. */
function pbDrawJungleLeaves(ctx, f, wide, high, t, alpha, isFront) {
  const px = pbWaterPixels();
  for (let n = 0; n < 16; n++) {
    const life = (t / 70 + n * 0.382) % 1,
      turn = n * 2.4 + t * 0.09,
      far = wide * (0.7 + 0.4 * pbLmNoise(n * 5.1)),
      picture = PB_JUNGLE.turns[Math.floor(t / 6 + n) % PB_JUNGLE.turns.length];
    if (Math.sin(turn) > 0 !== isFront || life > 0.92) continue;
    const [x, y] = [Math.round(f.x + Math.cos(turn) * far), Math.round(f.y + Math.sin(turn) * far * 0.4 - life * high)];
    picture.forEach((row, dy) =>
      [...row].forEach((dot, dx) => dot !== ' ' && px.add({ d: 'dark', m: 'mid', l: 'light' }[dot], x + dx - 2, y + dy - 2)),
    );
  }
  px.draw(ctx, PB_JUNGLE.leaves, alpha);
}

function* pbJungleHealing(b, user, target, move, { glow, cure }) {
  const rng = b.vrng,
    blessed = pbLunarBlessed(b, user),
    size = Math.max(1, user.bodyH / 30),
    jungle = { grown: 0, k: 0 },
    VINES = 7,
    first = rng.range(0, Math.PI * 2);
  /** From its hands all round it, and one to each that fights beside it. */
  const vines = [
    ...Array.from({ length: VINES }, (_, n) => ({
      way: first + ((n + rng.range(-0.2, 0.2)) / VINES) * Math.PI * 2,
      long: rng.range(48, 74) * size,
    })),
    ...blessed.filter((f) => f !== user).map((f) => ({ way: Math.atan2((f.y - user.y) / 0.55, f.x - user.x), long: Math.hypot(f.x - user.x, (f.y - user.y) / 0.55) })), // prettier-ignore
  ];
  const visuals = [
    b.visual({
      layer: 'ground',
      draw(ctx, t) {
        const px = pbWaterPixels();
        for (const [n, { way, long }] of vines.entries()) pbAddJungleVine(px, user, way, long, jungle.grown, n * 1.7, t);
        for (const f of blessed) glow(ctx, f.x, f.y, 60 * size, PB_JUNGLE.light, 0.28 * jungle.k);
        px.draw(ctx, PB_JUNGLE.vine, Math.min(1, 1.5 * jungle.k));
      },
    }),
    ...blessed.flatMap((f) =>
      [false, true].map((isFront) =>
        b.visual({
          layer: 'depth',
          y: () => f.y + (isFront ? 1.2 : -0.6),
          draw(ctx, t) {
            if (f.hidden) return;
            const wide = Math.max(26, f.bodyH * 0.8, f.radius * 1.5),
              meadow = { b, x: f.x, y: f.y, z: 0, bodyH: wide, alpha: Math.min(1, 1.5 * jungle.k) };
            if (!isFront) glow(ctx, f.x, f.y - f.z - f.bodyH * 0.5, wide * 2.2, PB_JUNGLE.light, 0.34 * jungle.k);
            pbDrawAuraMeadow(ctx, meadow, { power: { k: jungle.grown } }, isFront, {
              cell: 1,
              highest: Infinity,
              wide: 1.3,
              shades: PB_JUNGLE.meadow,
            });
            pbDrawJungleLeaves(ctx, f, wide * 1.05, Math.max(50, f.bodyH * 1.9), t, jungle.k, isFront);
          },
        }),
      ),
    ),
  ];
  const mote = (f) =>
    b.fx.add({
      ...{
        x: f.x + rng.range(-1, 1) * (f.radius + 16),
        y: f.y + rng.range(-8, 8),
        z: 2,
        vy: -rng.range(0.5, 1.3),
        vx: rng.range(-0.2, 0.2),
      },
      ...{
        life: rng.int(26, 46),
        size: rng.range(1, 2.2),
        size1: 0.6,
        stops: PB_JUNGLE.motes,
        shape: rng.chance(0.3) ? 'star' : 'px',
        glow: 1.4,
      },
    });
  try {
    // 1. The jungle grows from its hands.
    user.play(pbLmPose(user, 'Charge', 'Idle'), { loop: true, speed: 0.6 });
    b.sfx('lc45l_geo_chime', 0.7, user.x, 0.9);
    b.sfx('gf55mf_h_vines', 0.8, user.x);
    for (let i = 0; i < 46; i++) {
      jungle.grown = pbLmEaseOut(Math.min(1, (i + 1) / 40));
      jungle.k = Math.min(1, (i + 1) / 16);
      if (i % 2 === 0) mote(user);
      if (i % 12 === 6) b.sfx('leaf', 0.5, user.x, 0.9 + i / 90);
      pbMtRim(user, PB_JUNGLE.light);
      yield;
    }
    // 2. Its life comes over them.
    b.flash([206, 255, 190], 0.18, 8);
    b.sfx('m8b_synth_heal', 0.9, user.x, 0.9);
    for (const f of blessed) {
      if (f !== user && !pbLmCanHit(f)) continue;
      pbLmBlesses(b, f, cure);
      b.fx.add({ x: f.x, y: f.y, life: 26, size: 8, size1: 84, stops: [[0, [236, 255, 200], 1], [0.4, [120, 255, 120], 0.8], [1, [30, 140, 60], 0]], shape: 'ring', layer: 'ground', width: 3, add: true, squash: 0.5 }); // prettier-ignore
      for (let n = 0; n < 18; n++) mote(f);
    }
    for (let i = 0; i < 40; i++) {
      jungle.k = Math.min(1, (40 - i) / 24);
      if (i < 16) pbMtRim(user, PB_JUNGLE.light);
      yield;
    }
    user.play('Idle', { loop: true });
  } finally {
    for (const visual of visuals) visual.dead = true;
  }
}
