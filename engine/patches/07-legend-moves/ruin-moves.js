// Patch 07-legend-moves: Ruination, the move of the four Treasures of Ruin.
//
// As in Scarlet and Violet: black tongues with a crimson rim lick up round its user (its aura, patch 92) and blades of magenta light whirl
// round it; then the same opens under the target, dark streaks come down on it, and it loses half of the HP it has left. What the ruin runs
// to the target in is its user's own, as in Pokémon Horizons (EP1389, EP1391):
//   Wo-Chien     a ring of black tongues slides over the ground, and the life of the plants it passes flows back
//   Chien-Pao    an avalanche, red and black as it breaks loose, white as it comes down on the target
//   Ting-Lu      the ground splits before it, red light in the crack, and slabs of earth shoot up along it
//   Chi-Yu       three streams of crimson fire

const PB_RUIN = {
  blade: { edge: [[232, 20, 110], 0.85], core: [[255, 120, 190], 1] },
  /** The streaks that come down on the target. */
  streaks: [[18, 6, 40], [214, 22, 70], [104, 44, 190], [18, 6, 40], [255, 120, 110]], // prettier-ignore
  sparks: [[0, [255, 190, 220], 1], [0.35, [255, 50, 120], 1], [1, [90, 4, 40], 0]], // prettier-ignore
  /** Chi-Yu's fire, as PB_FIRE_STYLES: of hatred, so redder than any other. */
  fire: [[[36, 2, 16], 0.55], [[140, 6, 34], 0.95], [[226, 22, 44], 1], [[255, 78, 52], 1], [[255, 166, 96], 1], [[255, 240, 210], 1]], // prettier-ignore
};

/** Blades of light whirl low round `at`, `r` px away: the half behind it or before it. */
function pbDrawRuinBlades(ctx, at, r, alpha, t, isFront) {
  const px = pbWaterPixels(),
    SPAN = 1.15,
    steps = Math.ceil(r * SPAN);
  for (let n = 0; n < 5; n++)
    for (let i = 0; i <= steps; i++) {
      const v = i / steps,
        a = n * 1.26 + t * 0.13 + v * SPAN,
        far = r * (0.82 + 0.3 * pbLmNoise(n * 7.7) + 0.16 * v),
        thick = Math.round(Math.max(1, r / 22) * 1.9 * Math.sin(Math.PI * v) ** 0.7);
      if (Math.sin(a) > 0 !== isFront || thick < 1) continue;
      const [x, y] = [Math.round(at.x + Math.cos(a) * far), Math.round(at.y + Math.sin(a) * far * 0.46 - 2 - 5 * pbLmNoise(n * 3.3))];
      px.add('edge', x - 1, y - 1, 3);
      for (let d = 0; d < thick; d++) px.add('core', x, y + d);
      px.add('edge', x - 1, y + thick, 3);
    }
  px.draw(ctx, PB_RUIN.blade, alpha);
}

/** Dark streaks come down round `at` from `high` up, each in its own time: the half behind it or before it. */
function pbDrawRuinStreaks(ctx, at, wide, high, alpha, t, isFront) {
  for (let n = 0; n < 18; n++) {
    const life = t / 16 + n * 0.618,
      [u1, u2, u3] = [1, 2, 3].map((i) => pbLmNoise(Math.floor(life) * 9.1 + n * 17 + i * 23)),
      a = u1 * Math.PI * 2;
    if (Math.sin(a) > 0 !== isFront) continue;
    const fall = life % 1,
      x = Math.round(at.x + Math.cos(a) * wide * (0.25 + 0.7 * u2)),
      foot = at.y + Math.sin(a) * wide * 0.4,
      tall = high * (0.8 + 0.7 * u3),
      low = Math.min(1, fall * 2.4) * tall,
      shine = ctx.createLinearGradient(0, foot - tall, 0, foot - tall + low + 1),
      rgb = PB_RUIN.streaks[n % PB_RUIN.streaks.length];
    shine.addColorStop(0, pbLmRgba(rgb, 0));
    shine.addColorStop(1, pbLmRgba(rgb, 0.9 * alpha * Math.min(1, 2.2 * (1 - fall))));
    ctx.fillStyle = shine;
    ctx.fillRect(x, Math.round(foot - tall), n % 3 ? 1 : 3, Math.round(low));
  }
}

/** A round spot of `r` px of one shade. */
function pbAddDisc(px, shade, x, y, r) {
  for (let dy = -Math.round(r); dy <= r; dy++) {
    const half = Math.round(Math.sqrt(Math.max(0, r * r - dy * dy)));
    px.add(shade, Math.round(x) - half, Math.round(y) + dy, 2 * half + 1);
  }
}

/** A jagged crack in the ground from `from` to `to`, open as far as `grown` (0..1) of the way: its shades are 'lip' and 'crack'. */
function pbAddCrack(px, from, to, grown, size) {
  const far = pbLmDistance(from, to),
    way = pbLmAngle(from, to);
  for (let along = 0; along <= far * grown; along++) {
    const bend = along / 9,
      turn = pbLmLerp(pbLmNoise(Math.floor(bend) * 3.7), pbLmNoise(Math.floor(bend) * 3.7 + 3.7), bend % 1) - 0.5,
      off = turn * size * 7 * Math.min(1, along / 12, (far - along) / 12 + 0.3),
      half = Math.max(1, Math.round(size * 2 * Math.min(1, (far * grown - along) / 14 + 0.3))),
      x = Math.round(from.x + Math.cos(way) * along - Math.sin(way) * off),
      y = Math.round(from.y + Math.sin(way) * along + Math.cos(way) * off * 0.6);
    for (let d = -half - 1; d <= half + 1; d++) px.add(Math.abs(d) > half ? 'lip' : 'crack', x, y + d, 2);
  }
}

/**
 * What the ruin runs to the target in. way: { from, to, far, head, gone, size }: from its user's feet to the target's, `far` px; `head`, how
 * far it has come (0..1); `gone`, how far it has faded once it is there; `size`, of its user. draw(ctx, way, t, b); sheds(b, way, at): each
 * tick, `at` its head; sounds: as it breaks loose, as it runs.
 */
const PB_RUIN_WAYS = {
  // Wo-Chien
  1001: {
    draw(ctx, way, t, b) {
      const spot = { b, ...pbRuinHead(way), z: 0, scale: 1, bodyH: way.size * 0.8, alpha: 1 - way.gone },
        shown = { power: { k: 1 } };
      pbDrawAuraSeal(ctx, spot, shown, 1);
      for (const isFront of [false, true]) pbDrawAuraRuin(ctx, spot, shown, 1, isFront);
    },
    sheds(b, { from, size }, at) {
      const rng = b.vrng,
        [x, y] = [at.x + rng.range(-1, 1) * size, at.y + rng.range(-0.5, 0.5) * size],
        LASTS = 26;
      b.fx.add({ x, y, vx: (from.x - x) / LASTS, vy: (from.y - size * 0.4 - y) / LASTS, life: LASTS, size: rng.range(1.5, 2.6), stops: PB_AURA_GRUDGE, shape: 'pxball', add: false, glow: 1.5 }); // prettier-ignore
    },
    sounds: ['og11_dark_whoosh', 'og11_wind_bed'],
  },
  // Chien-Pao
  1002: {
    draw(ctx, { from, to, far, head, gone, size }, t) {
      const px = pbWaterPixels(),
        way = pbLmAngle(from, to),
        reach = Math.min(head * far, size * 2.4),
        puffs = Array.from({ length: 40 }, (_, n) => {
          const [u1, u2, u3] = [1, 2, 3].map((i) => pbLmNoise(n * 5.3 + i * 29)),
            back = u1 ** 1.4,
            along = head * far - back * reach,
            off = (u2 - 0.5) * size * 1.5,
            churns = 1 + 0.18 * Math.sin(t * 0.45 + n * 2.3);
          return {
            x: from.x + Math.cos(way) * along - Math.sin(way) * off,
            // (highest close behind its front)
            y:
              from.y +
              Math.sin(way) * along +
              Math.cos(way) * off * 0.5 -
              size * 0.85 * u3 * (1 - back) * Math.min(1, 0.4 + 3 * back) * churns,
            r: size * (0.13 + 0.13 * u3) * (1 - 0.55 * back) * churns * (1 - 0.7 * gone),
          };
        });
      for (const [shade, grown, up] of [
        ['rim', 1, 0],
        ['dark', 0, 0],
        ['mid', -0.05, 0.14],
        ['light', -0.42, 0.42],
      ])
        // prettier-ignore
        for (const { x, y, r } of puffs) pbAddDisc(px, shade, x - r * up * 0.5, y - r * up, r * (1 + Math.min(0, grown)) + Math.max(0, grown) * 1.5);
      const white = Math.min(1, Math.max(0, head - 0.35) * 1.8),
        shades = [['rim', [236, 22, 62], [104, 160, 214]], ['dark', [18, 4, 14], [150, 194, 230]], ['mid', [66, 6, 28], [212, 232, 248]], ['light', [206, 22, 62], [255, 255, 255]]]; // prettier-ignore
      px.draw(ctx, Object.fromEntries(shades.map(([shade, red, snow]) => [shade, [red.map((part, i) => Math.round(pbLmLerp(part, snow[i], white))), 1]])), 1 - gone); // prettier-ignore
    },
    sheds(b, { size }, at) {
      const rng = b.vrng;
      for (let n = 0; n < 3; n++) b.fx.add({ x: at.x + rng.range(-0.4, 0.5) * size, y: at.y + rng.range(-0.5, 0.5) * size, z: rng.range(0, size * 0.8), vx: rng.range(-1, 2), vy: rng.range(-0.5, 0.5), vz: rng.range(0.5, 2.4), grav: 0.14, life: rng.int(14, 28), size: rng.range(1.4, 3), stops: [[0, [255, 255, 255], 1], [0.6, [206, 230, 248], 0.95], [1, [150, 196, 232], 0]], shape: 'px', add: false }); // prettier-ignore
    },
    sounds: ['dbk_ice_form', 'hh39a_rumble'],
  },
  // Ting-Lu
  1003: {
    draw(ctx, { from, to, far, head, gone, size }) {
      const px = pbWaterPixels(),
        way = pbLmAngle(from, to),
        MANY = Math.max(5, Math.round(far / 13));
      pbAddCrack(px, from, to, head, size / 60);
      // the slabs: each shoots up as the crack passes it, and sinks again
      for (let n = 0; n < MANY; n++) {
        const [u1, u2] = [1, 2].map((i) => pbLmNoise(n * 6.1 + i * 31)),
          u = (n + 0.8) / MANY,
          since = (head - u) * far + gone * 120;
        if (since <= 0) continue;
        const up = Math.min(1, since / 16) * (1 - Math.min(1, Math.max(0, since - 60) / 60)),
          side = n % 2 ? 1 : -1,
          off = side * size * (0.1 + 0.2 * u1),
          high = size * (0.35 + 0.5 * u * u2 + 0.25 * u) * up,
          half = size * (0.1 + 0.07 * u1),
          [x, y] = [from.x + Math.cos(way) * far * u - Math.sin(way) * off, from.y + Math.sin(way) * far * u + Math.cos(way) * off * 0.6];
        for (let h = 0; h < high; h++) {
          const v = h / high,
            w = Math.round(half * (1 - v ** 1.6) * (1 + 0.25 * (pbLmNoise(Math.floor(h / 3) + n * 9) - 0.5))),
            left = Math.round(x + side * high * 0.22 * v) - w,
            row = Math.round(y) - h;
          px.add('rim', left - 1, row, 2 * w + 3);
          px.add(h < 3 ? 'foot' : 'dark', left, row, 2 * w + 1);
          if (h >= 3) px.add('rock', left, row, Math.ceil(w * 1.2));
          if (h >= 3) px.add('light', left, row, Math.ceil(w * 0.4));
        }
      }
      px.draw(ctx, { lip: [[30, 8, 14], 0.9], crack: [[255, 40, 70], 1], rim: [[36, 14, 18], 1], dark: [[92, 54, 42], 1], foot: [[240, 40, 62], 1], rock: [[146, 96, 66], 1], light: [[202, 150, 104], 1] }, 1 - gone ** 3); // prettier-ignore
    },
    sheds(b, { size }, at) {
      const rng = b.vrng;
      for (let n = 0; n < 2; n++) b.fx.add({ x: at.x + rng.range(-0.3, 0.3) * size, y: at.y, z: 4, vx: rng.range(-1.6, 1.6), vy: rng.range(-0.6, 0.6), vz: rng.range(2, 4.6), grav: 0.24, life: rng.int(20, 34), size: rng.range(1.6, 3.6), stops: [[0, [190, 136, 92], 1], [0.8, [110, 70, 50], 1], [1, [80, 50, 40], 0]], shape: 'px', add: false }); // prettier-ignore
      b.shakeAdd(0.03);
    },
    begins(b, way) {
      for (const head of [0.1, 0.35, 0.6, 0.85]) {
        const { x, y } = pbRuinHead({ ...way, head });
        b.decals.crack(x, y, way.size * 0.35, b.vrng.range(0, Math.PI * 2));
      }
    },
    sounds: ['og11_stomp', 'og11_quake_sub'],
  },
  // Chi-Yu
  1004: {
    draw(ctx, { from, to, far, head, gone, size }, t) {
      const way = pbLmAngle(from, to),
        tail = Math.min(1, 70 / far),
        r = Math.max(9, size * 0.24);
      for (const side of [-1, 0, 1]) {
        const at = (u) => {
            const off = side * Math.sin(Math.PI * u) * 30 + 7 * Math.sin(u * 12 - t * 0.4 + side * 2) * Math.min(1, 3 * (1 - u));
            return {
              x: from.x + Math.cos(way) * far * u - Math.sin(way) * off,
              y: from.y + Math.sin(way) * far * u + Math.cos(way) * off * 0.7 - 10 - 6 * Math.sin(Math.PI * u),
            };
          },
          front = at(head),
          back = at(Math.max(0, head - tail * (1 - gone))),
          [ex, ey] = [back.x - front.x, back.y - front.y],
          long = Math.hypot(ex, ey) || 1,
          flow = { x: ex / long, y: ey / long };
        pbDrawFire(
          ctx,
          front.x,
          front.y,
          (dx, dy) => pbFireStrokeHeat(dx, dy, ex, ey, r, r * 0.3, flow),
          long + r * 1.5,
          t,
          flow,
          2,
          gone,
          PB_RUIN.fire,
        );
      }
    },
    sheds(b, way, at) {
      const rng = b.vrng;
      for (let n = 0; n < 2; n++) b.fx.add({ x: at.x + rng.range(-8, 8), y: at.y - 10 + rng.range(-16, 12), vx: rng.range(-1, 1), vy: -rng.range(0.4, 1.4), life: rng.int(12, 24), size: rng.range(1.4, 2.6), stops: PB_RUIN.sparks, shape: 'px', glow: 1.6 }); // prettier-ignore
    },
    sounds: ['flame_start', 'st27pd2_flame_roar'],
  },
};
/** Where on the ground the head of it is. */
const pbRuinHead = ({ from, to, head }) => ({ x: pbLmLerp(from.x, to.x, head), y: pbLmLerp(from.y, to.y, head) });

function* pbRuination(b, user, target, move, { glow }) {
  const GATHER = 40, OPENS = 52, HIT = 14, rng = b.vrng; // prettier-ignore
  const look = PB_RUIN_WAYS[String(user.spec.dex).slice(0, 4)] ?? PB_RUIN_WAYS[1001];
  const wide = Math.max(target.radius * 1.9, user.bodyH * 0.9, 42), high = Math.max(target.bodyH * 1.6, 70) + target.z; // prettier-ignore
  const size = Math.max(30, user.bodyH), runs = { from: { x: user.x, y: user.y }, to: { x: target.x, y: target.y }, far: 1, head: 0, gone: 1, size }; // prettier-ignore
  // the ruin under the target, as its user's own is drawn (patch 92): of something `wide` high
  const spot = { b, x: target.x, y: target.y, z: 0, scale: Math.max(1, wide / 60), bodyH: wide, alpha: 0 };
  const lit = { k: 0, blades: 0, round: 1, streaks: 0 }, power = { k: 1 }; // prettier-ignore
  const half = (isFront) => ({
    layer: 'depth',
    owner: 'arena',
    y: () => spot.y + (isFront ? 1.6 : -0.6),
    draw(ctx, t) {
      if (spot.alpha < 0.02) return;
      pbDrawAuraRuin(ctx, spot, { power }, 1, isFront);
      if (lit.streaks > 0.02) pbDrawRuinStreaks(ctx, spot, wide, high * 1.5, lit.streaks, t, isFront);
      if (lit.blades > 0.02) pbDrawRuinBlades(ctx, spot, wide * lit.round, lit.blades, t, isFront);
    },
  });
  const visuals = [
    b.visual({ layer: 'ground', owner: 'arena', draw: (ctx) => spot.alpha > 0.02 && pbDrawAuraSeal(ctx, spot, { power }, 1) }),
    ...[false, true].map((isFront) => b.visual(half(isFront))),
    // round its user, as it calls the ruin up
    ...[false, true].map((isFront) =>
      b.visual({
        layer: 'depth',
        owner: 'arena',
        y: () => user.y + (isFront ? 1.6 : -0.6),
        draw: (ctx, t) => lit.k > 0.02 && !user.hidden && pbDrawRuinBlades(ctx, user, size * pbLmLerp(1.7, 1.15, lit.k), lit.k, t, isFront),
      }),
    ),
    b.visual({
      layer: 'depth',
      owner: 'arena',
      pbFlame: false,
      y: () => pbRuinHead(runs).y + 0.5,
      draw: (ctx, t) => runs.head > 0 && runs.gone < 1 && look.draw(ctx, runs, t, b),
    }),
  ];
  let facing = pbLmAngle(user, target);
  pbThLooksUp(b, user, target, high + 30);
  try {
    // 1. It calls the ruin up round itself.
    b.sfx('lg13r3a_dark_gather', 0.9, user.x, 0.9);
    b.sfx('og11_hush', 0.7, user.x);
    pbThGathers(user);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.2);
      lit.k = pbLmChargeGrowth(i, GATHER);
      pbLmInflow(b, pbLmBody(user), PB_RUIN.sparks, { near: size * 0.5, far: size * 1.3, shape: 'streak' });
      b.dimT = 0.35 * Math.min(1, i / 20, (GATHER - i) / 10);
      yield;
    }
    // 2. It breaks loose and runs to the target.
    b.threat(user, target, 'proj', null);
    pbThLetsGo(user);
    Object.assign(runs.to, { x: target.x, y: target.y });
    const ahead = pbLmAngle(user, target);
    Object.assign(runs.from, { x: user.x + Math.cos(ahead) * user.radius, y: user.y + Math.sin(ahead) * user.radius });
    runs.far = Math.max(1, pbLmDistance(runs.from, runs.to));
    runs.gone = 0;
    look.begins?.(b, runs);
    b.sfx(look.sounds[0], 1, user.x);
    b.sfx(look.sounds[1], 0.9, user.x);
    b.shakeAdd(0.35);
    const LASTS = Math.max(8, Math.min(26, Math.round(runs.far / 8)));
    for (let i = 0; i < LASTS; i++) {
      runs.head = (i + 1) / LASTS;
      lit.k = Math.max(0, 1 - i / 8);
      look.sheds(b, runs, pbRuinHead(runs));
      b.dimT = 0.12;
      yield;
    }
    // 3. It opens under the target and takes half of the HP that has left.
    Object.assign(spot, runs.to);
    b.sfx('lg13r3f_dark_burst', 1, spot.x, 0.85);
    for (let i = 0; i < OPENS; i++) {
      runs.gone = Math.min(1, (i + 1) / 12);
      spot.alpha = Math.min(1, (i + 1) / 8, (OPENS - i) / 14);
      lit.streaks = Math.min(1, i / 8, (OPENS - 8 - i) / 16);
      lit.blades = i < HIT ? i / HIT : Math.max(0, 1 - (i - HIT) / 20);
      lit.round = i < HIT ? 1.15 - 0.3 * (i / HIT) : 0.85 + 0.8 * pbLmEaseOut(Math.min(1, (i - HIT) / 20));
      if (i % 2 === 0) b.fx.add({ x: spot.x + rng.range(-1, 1) * wide, y: spot.y + rng.range(-0.4, 0.4) * wide, vx: 0, vy: -rng.range(0.5, 1.6), life: rng.int(16, 32), size: rng.range(1.4, 3), size1: 0.5, stops: PB_RUIN.sparks, shape: 'px', glow: 1.6 }); // prettier-ignore
      if (i === HIT) {
        b.flash([255, 60, 110], 0.2, 6);
        b.shakeAdd(0.7);
        b.sfx('dbv4m_dark_impact', 1, spot.x, 0.85);
        if (!pbLmCanHit(target) || pbLmDistance(spot, target) > wide + target.radius * 0.5) b.miss(target, move);
        else {
          pbTakesHalf(b, user, target, move, { kbAng: facing, fx: 'dark' });
          pbLmSparks(b, pbLmBody(target), PB_RUIN.sparks, 22);
        }
      }
      if (i >= HIT && i < HIT + 24 && i % 4 < 2 && pbLmCanHit(target)) pbMtRim(target, [236, 22, 62]);
      b.dimT = 0.12 * spot.alpha;
      yield;
    }
    pbTfRest(user);
    for (let i = 0; i < 6; i++) yield;
  } finally {
    for (const visual of visuals) visual.dead = true;
    pbThLooksBack(b, user);
    user.freezeFrame = null;
  }
}
