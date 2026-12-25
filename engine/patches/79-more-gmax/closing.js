// Engine patch 79-more-gmax: the G-Max Moves that close round the foe where it stands (the course they share: prelude.js, pbGxCast).
//
//   G-Max Cuddle      Eevee: its fluffy fur wells up round the foe, squeezes it, and a heart grows out of it and bursts.
//   G-Max Malodor     Garbodor: it belches a cloud of stench over the foe, which boils, draws together and blows up.
//   G-Max Gravitas    Orbeetle: rings run out of its dome to the foe; a dark globe lifts it, presses it, and dashes it to the ground.
//   G-Max Stonesurge  Drednaw: it stamps; a spring breaks out under the foe, sharp rocks shoot out of it, and some stay in the air.
//   G-Max Smite       Hatterene: stars circle over the foe, and lightning strikes down out of each, then out of all at once.

/** A heart, its point at the bottom, `r` from its middle to its sides. */
function pbGxHeart(ctx, x, y, r, C, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  for (const [color, k, dx, dy] of [
    [C[0], 1.14, 0, 0],
    [C[1], 1, 0, 0],
    [C[2], 0.82, -0.04, -0.05],
  ]) {
    const [cx, cy, R] = [x + dx * r, y + dy * r, r * k];
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx, cy + R * 0.95);
    ctx.bezierCurveTo(cx - R * 1.5, cy - R * 0.05, cx - R * 0.85, cy - R * 1.15, cx, cy - R * 0.42);
    ctx.bezierCurveTo(cx + R * 0.85, cy - R * 1.15, cx + R * 1.5, cy - R * 0.05, cx, cy + R * 0.95);
    ctx.fill();
  }
  pbGxOval(ctx, x - r * 0.46, y - r * 0.4, r * 0.2, r * 0.13, C[4], -0.6);
  ctx.restore();
}

/** Hearts rising off a Pokémon for so many ticks. */
function pbGxHearts(b, f, ticks) {
  const many = Math.ceil(ticks / 9),
    size = Math.max(1, Math.min(2.6, f.bodyH / 24));
  b.visual({
    ...{ layer: 'top', owner: 'arena', life: ticks + 40 },
    draw(ctx, t, age) {
      if (f.hidden || f.fainted) return;
      for (let i = 0; i < many; i++) {
        const u = (age - i * 9) / 40;
        if (u <= 0 || u >= 1) continue;
        const x = f.x + (pbGxHash(i, 3) - 0.5) * f.radius * 1.8 + Math.sin(age * 0.12 + i) * 3;
        pbGxHeart(
          ctx,
          x,
          f.y - f.z - f.bodyH * (0.6 + 0.75 * u),
          (3.2 + 2.4 * pbGxHash(i, 9)) * size,
          PB_GX_COLORS.pink,
          Math.min(1, 4 * u, 3 * (1 - u)),
        );
      }
    },
  });
}

/** Puffs in rows round the target, those before it and those behind it apart, as they lie at rest: a wall of fur or of fumes. */
function pbGxWall({ target, s }, { rows, many, reach, size, high }) {
  return Array.from({ length: rows * many }, (_, n) => {
    const row = Math.floor(n / many),
      a = ((n % many) / many) * Math.PI * 2 + row * 0.31,
      far = target.radius + reach * s * (1 - 0.32 * (row / rows));
    return {
      ...{
        n,
        front: Math.sin(a) > -0.05 - 0.3 * row,
        dx: Math.cos(a) * far,
        dy: Math.sin(a) * far * 0.42 - (row / rows) * target.bodyH * high,
      },
      ...{ r: size * s * (0.8 + 0.4 * pbGxHash(n, 1)), late: row * 4 + pbGxHash(n, 2) * 8 },
    };
  });
}

function* pbGxCuddle(cast) {
  const { b, user, target, s, kit, rng } = cast,
    C = PB_GX_COLORS.pink,
    fur = ['#8a5a30', '#d8b27c', '#f6e2b4', '#fff4d4', '#fffdf2'];
  yield* pbGxLaunch(cast, 'Hop', C);
  pbGxHearts(b, user, 90);
  const wall = pbGxWall(cast, { rows: 4, many: 13, reach: 14, size: 12, high: 0.95 }),
    fluff = { k: 0, squeeze: 0, burst: 0 },
    heart = { r: 0, a: 1 };
  let clock = 0;
  const draw = (front) => (ctx, t) => {
    if (fluff.burst >= 1) return;
    const puffs = [];
    for (const { n, dx, dy, r, late } of wall.filter((it) => it.front === front)) {
      const grown = pbGxClamp((clock - late) / 12);
      if (grown <= 0) continue;
      const k = (1 - 0.2 * fluff.squeeze) * (1 + 1.4 * fluff.burst),
        size = r * (1 - (1 - grown) ** 3) * (1 + 0.05 * Math.sin(t * 0.14 + n));
      puffs.push({ x: target.x + dx * k, y: target.y + dy * k - size * 0.6 + 4, r: size });
    }
    pbGxPuffs(ctx, puffs, fur, 1 - fluff.burst, kit.disc);
    // tufts of hair on it
    Object.assign(ctx, { globalAlpha: 0.5 * (1 - fluff.burst), strokeStyle: fur[1], lineWidth: Math.max(1, 0.7 * s), lineCap: 'round' });
    ctx.beginPath();
    puffs.forEach(({ x, y, r }, i) => {
      if (r < 5 || i % 3) return;
      const lean = (pbGxHash(i, 6) - 0.5) * r;
      ctx.moveTo(x - r * 0.34, y - r * 0.12);
      ctx.quadraticCurveTo(x - r * 0.12, y + r * 0.3, x + lean * 0.3, y + r * 0.52);
      ctx.quadraticCurveTo(x + r * 0.14, y + r * 0.2, x + r * 0.32, y - r * 0.1);
    });
    ctx.stroke();
    ctx.globalAlpha = 1;
  };
  cast.add({ layer: 'depth', y: () => target.y - 6, draw: draw(false) });
  cast.add({ layer: 'top', draw: draw(true) });
  cast.add({
    layer: 'top',
    draw(ctx, t) {
      if (heart.r < 2) return;
      const y = target.y - target.bodyH * 0.75;
      kit.glow(ctx, target.x, y, heart.r * 2.4, [255, 150, 200], 0.5 * heart.a);
      pbGxHeart(ctx, target.x, y, heart.r * (1 + 0.07 * Math.sin(t * 0.5)), C, heart.a);
    },
  });
  b.sfx('gmxc_rustle', 1, target.x, 0.9);
  yield* cast.wait(76, (i) => {
    clock++;
    fluff.squeeze = Math.max(0, fluff.squeeze - 0.08);
    if (i % 24 === 0) b.sfx('gmxc_rustle', 0.7, target.x, rng.range(0.9, 1.2));
    if ([28, 46, 64].includes(i)) {
      fluff.squeeze = 1;
      cast.part(0.1, {
        fx: 'fairy',
        sounds: [
          ['mf_e_heartbeat', 1, 1],
          ['tmvepic_sub', 0.5, 1.2],
        ],
        squash: [0.8, 1.18],
      });
      pbGxHearts(b, target, 18);
      user.sy = 0.88;
    }
  });
  b.sfx('gmxd_star_charge', 0.8, target.x, 1.2);
  yield* cast.wait(24, (i, k) => {
    heart.r = Math.max(24 * s, target.radius) * (1 - (1 - k) ** 2);
    fluff.squeeze = k;
    b.shakeAdd(0.04 * k);
  });
  heart.r = 0;
  fluff.burst = 0.45;
  cast.last(0.7, {
    fx: 'fairy',
    C,
    sounds: [
      ['gmxd_starfall_hit', 1, 1.05],
      ['gmxb_pop', 1, 0.7],
    ],
  });
  pbGxConfetti(cast, target.x, target.y - target.bodyH * 0.7, 24);
  yield* cast.wait(26, (i) => (fluff.burst = Math.min(1, 0.45 + i / 16)));
}

function* pbGxMalodor(cast) {
  const { b, user, target, s, kit, rng, at } = cast,
    C = ['#1c0a2c', '#5a2a80', '#9a58c0', '#d09ae4', '#f8e6ff'],
    fumes = ['#1e0c28', '#40204e', '#623878', '#8653a0', '#a678bc'];
  // It belches: puffs stream from it to the foe, growing.
  const wall = pbGxWall(cast, { rows: 5, many: 11, reach: 17, size: 13, high: 1.5 }),
    cloud = { squeeze: 0, burst: 0 };
  let clock = 0;
  const draw = (front) => (ctx, t) => {
    if (cloud.burst >= 1) return;
    const from = at(),
      puffs = [];
    for (const { n, dx, dy, r, late } of wall.filter((it) => it.front === front)) {
      const u = pbGxClamp((clock - late * 1.5) / 26);
      if (u <= 0) continue;
      const k = (1 - 0.45 * cloud.squeeze) * (1 + 1.6 * cloud.burst),
        way = u * u * (3 - 2 * u),
        size = r * (0.5 + 0.5 * u) * (1 + 0.08 * Math.sin(t * 0.1 + n * 2)),
        drift = u >= 1 ? 3 * Math.sin(t * 0.05 + n) : 0;
      puffs.push({
        x: pbLmLerp(from.x, target.x + dx * k + drift, way),
        y: pbLmLerp(from.y, target.y + dy * k - size * 0.5, way) - Math.sin(way * Math.PI) * 26 * s,
        r: size,
      });
    }
    pbGxPuffs(ctx, puffs, fumes, 0.86 * (1 - cloud.burst), kit.disc);
    if (!front || clock < 40) return;
    for (let i = 0; i < 8; i++) {
      // bubbles that swell on it and pop
      const beat = t / 30 + pbGxHash(i, 5),
        u = beat % 1,
        x = target.x + (pbGxHash(i, 11 + Math.floor(beat)) - 0.5) * (target.radius + 14 * s) * 1.7,
        y = target.y - pbGxHash(i, 23 + Math.floor(beat)) * (target.bodyH * 1.1 + 6 * s),
        R = (1.2 + 2.6 * u) * s;
      ctx.globalAlpha = u > 0.86 ? 0.4 : 0.95;
      pbGxOval(ctx, x, y, R + 0.8, R + 0.8, fumes[0]);
      pbGxOval(ctx, x, y, R, R, '#a8c040');
      pbGxOval(ctx, x - R * 0.35, y - R * 0.4, R * 0.35, R * 0.28, '#f0ffb0');
      ctx.globalAlpha = 1;
    }
  };
  cast.add({ layer: 'depth', y: () => target.y - 6, draw: draw(false) });
  cast.add({ layer: 'top', draw: draw(true) });
  b.sfx('d18tv_gas_vent', 1, user.x, 0.8);
  const course = pbGxLaunch(cast, 'Shoot', C);
  for (let step = course.next(); !step.done; step = course.next()) {
    clock++;
    yield step.value;
  }
  b.sfx('d18a_gas_hiss', 0.9, target.x, 0.8);
  yield* cast.wait(78, (i) => {
    clock++;
    if (i % 10 === 0) b.sfx('gmxa_oo_bubble', 0.6, target.x, rng.range(0.7, 1));
    if ([26, 46, 66].includes(i)) {
      cast.part(0.1, {
        fx: 'poison',
        sounds: [
          ['gmxd_fizz', 0.8, 0.8],
          ['tmvepic_sub', 0.5, 1],
        ],
        squash: [1.1, 0.88],
      });
      pbGxSparks(cast, target.x, target.y, 12, C, { speed: 2.6, up: 3, z: target.bodyH * 0.6 });
    }
  });
  b.sfx('tmvepic_suck', 0.9, target.x, 0.8);
  yield* cast.wait(18, (i, k) => {
    clock++;
    cloud.squeeze = k ** 2;
    b.shakeAdd(0.02 + 0.06 * k);
  });
  cloud.squeeze = 0;
  cloud.burst = 0.4;
  cast.last(0.7, {
    fx: 'poison',
    C,
    sounds: [
      ['d18a_gas_ignite', 1, 0.8],
      ['mf_b_cloudboom', 1, 0.8],
    ],
  });
  yield* cast.wait(26, (i) => (cloud.burst = Math.min(1, 0.4 + i / 20)));
}

/** A sharp rock standing in the ground at (x, y), leaning over: its lit side, its dark side, and a chipped edge between them. */
function pbGxSpike(ctx, x, y, w, h, lean, C, seed) {
  if (h < 2) return;
  const tip = { x: x + lean * h, y: y - h },
    ridge = [0.36, 0.7].map((u, i) => ({ x: pbLmLerp(x, tip.x, u) + (pbGxHash(seed, i) - 0.5) * w * 0.7, y: pbLmLerp(y, tip.y, u) })),
    left = { x: pbLmLerp(x - w, tip.x, 0.5) - w * 0.16, y: y - h * 0.46 },
    right = { x: pbLmLerp(x + w, tip.x, 0.42) + w * 0.2, y: y - h * 0.4 },
    foot = { x, y: y + w * 0.3 },
    fill = (color, ...points) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (const p of points) ctx.lineTo(p.x, p.y);
      ctx.closePath();
      ctx.fill();
    },
    moved = (p, dx, dy) => ({ x: p.x + dx, y: p.y + dy });
  fill(C[0], { x: x - w - 1.2, y: y + 1 }, moved(left, -1.3, -0.4), moved(tip, 0, -2.4), moved(right, 1.3, -0.4), {
    x: x + w + 1.2,
    y: y + 1,
  });
  fill(C[1], foot, ...ridge, tip, right, { x: x + w, y });
  fill(C[3], foot, ...ridge, tip, left, { x: x - w, y });
  fill(C[2], { x: x - w, y }, foot, ridge[0]);
  fill(C[4], tip, left, moved(left, w * 0.26, 0));
}

/** A ring seen from a little above, two-coloured like those on Orbeetle's dome. */
function pbGxRing(ctx, x, y, r, flat, colors, alpha, wide) {
  ctx.save();
  ctx.lineCap = 'round';
  for (const [color, k] of [
    [colors[0], 1.9],
    [colors[1], 1],
    [colors[2], 0.35],
  ]) {
    Object.assign(ctx, { strokeStyle: color, lineWidth: Math.max(0.6, wide * k), globalAlpha: alpha * (k > 1.5 ? 0.45 : 1) });
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(0.5, r), Math.max(0.5, r * flat), 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function* pbGxGravitas(cast) {
  const { b, target, s, kit, rng, at } = cast,
    C = ['#0c0424', '#3a1a8a', '#7a50e0', '#c0a0ff', '#f6f0ff'],
    ringColors = ['#1a2a8a', '#4ae0f4', '#f0ffff'],
    ringed = ['#4a0a6a', '#e05ad8', '#fff0ff'],
    globe = { r: 0, a: 1, press: 0, lift: 0 },
    middle = () => ({ x: target.x, y: target.y - target.z - target.bodyH * 0.5 }),
    full = Math.max(target.radius, target.bodyH * 0.55) + 13 * s;
  let clock = 0;
  // Rings run out of its dome to the foe,
  cast.add({
    layer: 'top',
    draw(ctx) {
      const from = at(),
        to = middle();
      for (let i = 0; i < 9; i++) {
        const u = (clock - i * 5) / 24;
        if (u <= 0 || u >= 1) continue;
        pbGxRing(
          ctx,
          pbLmLerp(from.x, to.x, u),
          pbLmLerp(from.y, to.y, u) - Math.sin(u * Math.PI) * 14,
          (5 + 17 * u) * s,
          0.62,
          i % 2 ? ringColors : ringed,
          Math.min(1, 4 * u, 4 * (1 - u)),
          2.2 * s,
        );
      }
    },
  });
  // ... where a dark globe grows. Its far half is behind the foe, its near one before it.
  cast.add({
    layer: 'depth',
    y: () => target.y - 4,
    draw(ctx) {
      if (globe.r < 2) return;
      const { x, y } = middle(),
        shade = ctx.createRadialGradient(x, y, globe.r * 0.1, x, y, globe.r);
      shade.addColorStop(0, 'rgba(18,4,48,0.95)');
      shade.addColorStop(0.72, 'rgba(44,14,110,0.86)');
      shade.addColorStop(1, 'rgba(110,60,220,0.55)');
      ctx.globalAlpha = globe.a;
      pbGxOval(ctx, x, y, globe.r, globe.r, shade);
      ctx.globalAlpha = 1;
    },
  });
  const stones = Array.from({ length: 11 }, (_, i) => ({
    a: i * 0.57,
    r: rng.range(2.4, 4.6) * s,
    far: rng.range(1.05, 1.3),
    high: rng.range(-0.5, 0.45),
    seed: i * 13 + 1,
  }));
  cast.add({
    layer: 'top',
    draw(ctx, t) {
      if (globe.r < 2) return;
      const { x, y } = middle();
      kit.glow(ctx, x, y, globe.r * 1.6, [130, 80, 255], 0.35 * globe.a);
      pbGxRing(ctx, x, y, globe.r, 1, [C[1], C[2], C[4]], 0.9 * globe.a, 1.6 * s);
      for (let i = 0; i < 3; i++) {
        // rings that run down it: the weight that bears on the foe
        const u = (t / 26 + i / 3) % 1,
          dy = (u * 2 - 1) * globe.r * 0.92;
        pbGxRing(
          ctx,
          x,
          y + dy,
          Math.sqrt(Math.max(0, globe.r ** 2 - dy ** 2)),
          0.26,
          i % 2 ? ringColors : ringed,
          globe.a * Math.min(1, 5 * u, 5 * (1 - u)),
          1.5 * s,
        );
      }
      for (const { a, r, far, high, seed } of stones) {
        const q = a + t * 0.045,
          size = r * globe.a;
        kit.stone(
          ctx,
          x + Math.cos(q) * globe.r * far,
          y + high * globe.r * 1.4 + Math.sin(q) * globe.r * 0.3,
          size,
          q,
          globe.a,
          seed,
          ['#140c22', '#3a2c52', '#5e4c80', '#8c78b4', '#d0c0f0'],
          0,
        );
      }
    },
  });
  b.sfx('gmxa_ms_hum', 1, target.x, 0.8);
  b.sfx('gmxa_ms_rise', 0.8, target.x, 0.8);
  const course = pbGxLaunch(cast, 'Double', C);
  for (let step = course.next(); !step.done; step = course.next()) {
    clock++;
    yield step.value;
  }
  const height = 24 * s;
  yield* cast.wait(76, (i, k) => {
    clock++;
    globe.press = Math.max(0, globe.press - 0.09);
    globe.r = full * (1 - (1 - Math.min(1, i / 22)) ** 3) * (1 - 0.16 * globe.press);
    target.z = height * Math.sin(Math.min(1, i / 34) * Math.PI * 0.5) + Math.sin(i * 0.18) * 1.5;
    if ([32, 50, 68].includes(i)) {
      globe.press = 1;
      cast.part(0.1, {
        fx: 'psychic',
        sounds: [
          ['gmxa_ms_hit', 0.7, 1.1],
          ['tmvepic_sub', 0.7, 0.8],
        ],
        squash: [0.82, 0.86],
      });
      b.shakeAdd(0.4);
    }
    if (i % 4 === 0) pbGxSparks(cast, target.x + rng.range(-1, 1) * full, target.y + 2, 1, C, { speed: 0.3, up: 3.4, shape: 'streak' });
    b.shakeAdd(0.012 + 0.02 * k);
  });
  // Then it is dashed down.
  const from = target.z;
  b.sfx('gmxa_as_descend', 1, target.x, 0.7);
  yield* cast.wait(7, (i, k) => {
    target.z = from * (1 - k * k);
    globe.a = 1 - 0.7 * k;
    globe.r = full * (1 - 0.3 * k);
  });
  target.z = 0;
  globe.r = 0;
  cast.last(0.7, {
    fx: 'psychic',
    C,
    sounds: [
      ['gmxa_ms_shatter', 1, 0.8],
      ['gmxc_slam', 1, 0.8],
    ],
  });
  b.decals.crater(target.x, target.y + 2, 17 * s);
  for (let i = 0; i < 9; i++) b.decals.crack(target.x, target.y + 1, rng.range(24, 38) * s, (i / 9) * Math.PI * 2);
  kit.rubble(b, target.x, target.y, 12, kit.rockColors(b), 1.4 * s, { up: 2.8, life: 80 });
  yield* cast.wait(26);
}

function* pbGxStonesurge(cast) {
  const { b, user, target, s, kit, rng } = cast,
    C = ['#062a48', '#1466a8', '#2c9ae0', '#94dcff', '#f4fdff'],
    rock = ['#141820', '#3a4654', '#66788a', '#9cb0c0', '#e6f2f8'];
  yield* pbGxLaunch(cast, 'Hop', C);
  b.sfx('og11_stomp', 1, user.x, 0.8);
  b.sfx('gmxb_geyser_rumble', 1, target.x, 0.9);
  b.shakeAdd(0.7);
  const reach = target.radius + 20 * s,
    pool = { k: 0 },
    spring = { k: 0 },
    spikes = Array.from({ length: 13 }, (_, i) => {
      const a = (i / 13) * Math.PI * 2 + rng.range(-0.1, 0.1),
        near = i % 3 === 0 ? 0.7 : 1;
      return {
        x: Math.cos(a) * reach * near,
        y: Math.sin(a) * reach * near * 0.46,
        h: rng.range(26, 40) * s * (Math.sin(a) > 0 ? 0.62 : 1), // (the near ones shorter: they stand before the foe)
        w: rng.range(4.6, 6.6) * s,
        lean: Math.cos(a) * 0.4,
        at: [26, 44, 62][i % 3],
        seed: i * 9 + 4,
      };
    });
  let clock = 0;
  b.visual({
    ...{ layer: 'ground', owner: 'arena', life: 300 },
    draw: (ctx, t, age) =>
      pool.k > 0.03 && pbWaterPool(ctx, target.x, target.y + 2, (reach + 12 * s) * pool.k, 0.95 * pbGxClamp((300 - age) / 70), C, t, 5),
  });
  const spout = (front) => (ctx, t) => {
    if (spring.k <= 0.03) return;
    for (let i = 0; i < 7; i++) {
      // columns of water standing round the foe
      const a = (i / 7) * Math.PI * 2 + 0.4;
      if (Math.sin(a) > 0 !== front) continue;
      const x = target.x + Math.cos(a) * reach * 0.86,
        y = target.y + Math.sin(a) * reach * 0.4,
        high = (target.bodyH * 0.9 + 26 * s) * spring.k * (0.78 + 0.22 * Math.sin(t * 0.22 + i * 1.9));
      const points = Array.from({ length: 10 }, (_, j) => ({ x: x + Math.sin(t * 0.3 + j * 0.8 + i) * 1.6, y: y - (high * j) / 9 }));
      pbWaterStream(ctx, points, (u) => (6.4 - 3 * u) * s * Math.min(1, spring.k * 1.5), C, 0.95, t + i * 9);
      pbWaterSplash(ctx, x, y - high, Math.PI / 2, 5.5 * s, C, 0.9, t + i * 5);
    }
  };
  const stand = ({ x, y, h, w, lean, at, seed }, ctx) => {
    const u = (clock - at) / 5;
    if (u <= 0) return;
    const up = Math.min(1, u) * (1 + 0.12 * Math.max(0, 1 - Math.abs(u - 1.2))),
      down = pbGxClamp((clock - 130) / 26);
    pbGxSpike(ctx, target.x + x, target.y + y, w, h * up * (1 - down), lean, rock, seed);
  };
  for (const front of [false, true]) {
    cast.add({ layer: front ? 'top' : 'depth', y: () => target.y - 7, draw: spout(front) });
    for (const it of spikes.filter(({ y }) => y > 0 === front))
      cast.add({ layer: front ? 'top' : 'depth', y: () => target.y + it.y, draw: (ctx) => stand(it, ctx) });
  }
  b.sfx('gmxb_geyser_burst', 1, target.x, 0.95);
  yield* cast.wait(78, (i) => {
    clock++;
    pool.k = 1 - (1 - Math.min(1, i / 22)) ** 3;
    spring.k = pbGxClamp((i - 10) / 14);
    if ([26, 44, 62].includes(i)) {
      cast.part(0.1, {
        fx: 'rock',
        sounds: [
          ['dbvb_rock_burst', 0.8, 1],
          ['gmxb_splash_hit', 0.7, 1],
        ],
        squash: [0.86, 1.16],
      });
      kit.rubble(b, target.x, target.y, 5, kit.rockColors(b), s, { up: 2.4, life: 50 });
    }
    if (i > 8 && i % 2 === 0)
      pbGxSparks(cast, target.x + rng.range(-1, 1) * reach, target.y + rng.range(-0.4, 0.4) * reach, 1, C, { speed: 1.4, up: 3.6 });
    b.shakeAdd(0.02);
  });
  b.sfx('tmvepic_suck', 0.7, target.x, 0.9);
  yield* cast.wait(14, (i, k) => (clock++, (spring.k = 1 - 0.6 * k)));
  b.sfx('gmxb_geyser_burst', 1, target.x, 0.75);
  const surge = { k: 0 };
  cast.add({
    layer: 'top',
    draw(ctx, t) {
      if (surge.k <= 0.03) return;
      const high = (target.bodyH * 1.6 + 70 * s) * Math.min(1, surge.k * 1.4),
        points = Array.from({ length: 14 }, (_, j) => ({
          x: target.x + Math.sin(t * 0.24 + j * 0.6) * 2,
          y: target.y + 5 - (high * j) / 13,
        }));
      pbWaterStream(ctx, points, (u) => (target.radius + 5 * s) * (0.8 - 0.2 * u) * surge.k, C, Math.min(1, surge.k * 1.6), t);
      pbWaterSplash(ctx, target.x, target.y - high, Math.PI / 2, (target.radius + 6 * s) * surge.k, C, surge.k, t);
    },
  });
  surge.k = 0.7;
  cast.last(0.7, {
    fx: 'water',
    C,
    sounds: [
      ['gmxb_splash_hit', 1, 0.8],
      ['dbvb_rock_burst', 1, 0.8],
    ],
  });
  pbGxCrown(cast, target.x, target.y, reach * 1.2, C);
  yield* cast.wait(26, (i) => {
    clock += 2;
    surge.k = i < 8 ? Math.min(1, 0.7 + i * 0.06) : Math.max(0, 1 - (i - 8) / 15);
    spring.k = Math.max(0, spring.k - 0.05);
  });
}

/** Lightning from (x0, y0) down to (x1, y1): one jagged line with twigs, another every other tick. */
function pbGxBolt(ctx, ribbon, x0, y0, x1, y1, wide, C, alpha, seed, halo = 'rgba(255,90,190,0.35)') {
  const steps = 9,
    points = Array.from({ length: steps + 1 }, (_, i) => {
      const u = i / steps,
        off = i && i < steps ? (pbGxHash(i, seed) - 0.5) * 26 : 0;
      return { x: pbLmLerp(x0, x1, u) + off, y: pbLmLerp(y0, y1, u) + (i && i < steps ? (pbGxHash(i, seed + 7) - 0.5) * 8 : 0) };
    });
  const strokes = [[2.6, halo], [1.35, C[2]], [0.7, C[3]], [0.34, '#ffffff']]; // prettier-ignore
  for (const i of [2, 4, 6]) {
    const from = points[i],
      way = pbGxHash(i, seed + 3) < 0.5 ? -1 : 1,
      twig = [
        from,
        { x: from.x + way * 11, y: from.y + 9 },
        { x: from.x + way * 15, y: from.y + 20 },
        { x: from.x + way * 25, y: from.y + 29 },
      ];
    ribbon(ctx, twig, (u) => wide * 0.45 * (1 - u) + 0.2, strokes, alpha * 0.85);
  }
  ribbon(ctx, points, (u) => wide * (0.7 + 0.3 * u), strokes, alpha);
}

function* pbGxSmite(cast) {
  const { b, target, s, kit, rng, storm } = cast,
    C = ['#48082e', '#c02a80', '#ff6ab4', '#ffc0e2', '#ffffff'],
    crown = { k: 0, y: 0, all: 0 },
    bolts = [];
  yield* pbGxLaunch(cast, 'Double', C);
  const reach = target.radius + 20 * s,
    spot = (i, t) => {
      const a = (i / 5) * Math.PI * 2 + t * 0.03;
      return { x: target.x + Math.cos(a) * reach, y: storm.bankPt().y + 34 * s + Math.sin(a) * reach * 0.34, front: Math.sin(a) > 0 };
    };
  let clock = 0;
  cast.add({
    layer: 'top',
    draw(ctx, t) {
      if (crown.k <= 0.02) return;
      const mid = storm.bankPt().y + 34 * s;
      pbGxRing(ctx, target.x, mid, reach * crown.k, 0.34, [C[1], C[2], C[4]], 0.85 * crown.k, 1.6 * s);
      pbGxRing(ctx, target.x, mid, reach * 0.72 * crown.k, 0.34, [C[1], C[3], C[4]], 0.6 * crown.k, s);
      for (let i = 0; i < 5; i++) {
        const { x, y } = spot(i, clock);
        kit.glow(ctx, x, y, 15 * s, [255, 130, 200], 0.6 * crown.k);
        pbGxSugarStar(ctx, x, y, (6 + Math.sin(t * 0.3 + i)) * s * crown.k, 0, C, crown.k);
      }
    },
  });
  cast.add({
    layer: 'top',
    draw(ctx, t) {
      for (const { star, x, y, at, wide } of bolts) {
        const age = clock - at;
        if (age < 0 || age > 11) continue;
        const alpha = age < 5 ? 1 : 1 - (age - 5) / 7,
          from = spot(star, clock);
        kit.glow(ctx, x, y - 6, 34 * wide * 0.5, [255, 120, 200], 0.6 * alpha);
        pbGxBolt(ctx, kit.ribbon, from.x, from.y, x, y, wide * s, C, alpha, at * 3 + (age >> 1) + Math.round(x));
      }
    },
  });
  const strike = (i, x, y, wide = 3.4) => {
    bolts.push({ star: i, x, y, at: clock, wide });
    b.sfx('gmxb_thunder', 0.7, x, rng.range(1.05, 1.3));
    b.sfx('dbvc_bolt_up', 0.5, x, 1.1);
    b.shakeAdd(0.45);
    b.decals.scorch(x, y + 1, 9 * s);
    pbGxSparks(cast, x, y, 9, C, { speed: 2.8, up: 2.6, shape: 'streak' });
  };
  b.sfx('gmxd_star_charge', 0.9, target.x, 1.1);
  yield* cast.wait(82, (i) => {
    clock++;
    crown.k = 1 - (1 - Math.min(1, i / 18)) ** 3;
    const hit = [30, 50, 70].indexOf(i);
    if (hit >= 0) {
      strike(hit, target.x + (hit - 1) * 4, target.y + 2, 4.4);
      cast.part(0.1, {
        fx: 'fairy',
        sounds: [
          ['gmxb_zap', 0.8, 1.1],
          ['tmvepic_sub', 0.6, 1.1],
        ],
        squash: [1.14, 0.84],
      });
      b.flash([255, 190, 226], 0.14, 4);
    } else if ([22, 38, 44, 58, 64].includes(i)) {
      const a = rng.range(0, Math.PI * 2);
      strike(i % 5, target.x + Math.cos(a) * reach * 1.15, target.y + Math.sin(a) * reach * 0.55, 2.8);
    }
  });
  b.sfx('tmvepic_riser', 0.8, target.x, 1.2);
  yield* cast.wait(18, (i, k) => {
    clock += 1 + Math.round(3 * k);
    b.shakeAdd(0.05 * k);
  });
  clock++;
  for (let i = 0; i < 5; i++) strike(i, target.x + (i - 2) * 3, target.y + 2, 5.4);
  b.flash([255, 200, 232], 0.35, 8);
  cast.last(0.7, {
    fx: 'fairy',
    C,
    sounds: [
      ['dbvc_thunder', 1, 0.95],
      ['gmxd_starfall_hit', 0.9, 0.9],
    ],
  });
  yield* cast.wait(26, (i) => {
    clock++;
    if (i === 6 || i === 11)
      for (const n of [0, 2, 4]) bolts.push({ star: n, x: target.x + (n - 2) * 4, y: target.y + 2, at: clock, wide: 3.2 });
    crown.k = Math.max(0, 1 - i / 18);
  });
}
