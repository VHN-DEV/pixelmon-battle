// Engine patch 79-more-gmax: the G-Max Moves that swallow the foe: foam, sand, hair, a whirlwind (their course: prelude.js, pbGxCast).
//
//   G-Max Foam Burst  Kingler: a stream of bubbles buries the foe in foam; the foam swells into one great bubble, which lifts it and bursts.
//   G-Max Sandblast   Sandaconda: the sand round its body blows across and spins the foe in a sandstorm, which draws tight and bursts.
//   G-Max Snooze      Grimmsnarl: its hair creeps over and binds the foe, a huge yawn rolls over it, and a drill of hair comes down.
//   G-Max Depletion   Duraludon: a tornado of dragon energy comes down out of the storm and draws the strength out of the foe.

const PB_GX_MISTS = {
  foam: ['#6a9cc0', '#a8d0e8', '#dcf0fa', '#f6fcff', '#ffffff'],
  water: ['#0c3a62', '#2a80c4', '#5ab8ec', '#b4e6ff', '#ffffff'],
  sand: ['#3e2a12', '#94692f', '#cda05a', '#efd6a0', '#fff8e2'],
  hair: ['#10061a', '#2e1646', '#5a3088', '#8a5ac0', '#d8b4f8'],
  yawn: ['#5e3070', '#a26cb2', '#c08cca', '#d2a6d8', '#e6c6ea'],
  dust: ['#7c5c30', '#ae8a54', '#c6a46e', '#d2b482', '#dcc296'],
  dragon: ['#120a48', '#3626b0', '#6a62fa', '#aeb8ff', '#ffffff'],
};

/** A soap bubble: a thin skin that the light plays on in its colours. */
function pbGxBubble(ctx, x, y, r, t, alpha = 1) {
  if (r < 0.8) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  const skin = ctx.createRadialGradient(x, y, r * 0.3, x, y, r);
  skin.addColorStop(0, 'rgba(220,244,255,0.06)');
  skin.addColorStop(0.75, 'rgba(180,226,255,0.2)');
  skin.addColorStop(1, 'rgba(130,200,250,0.55)');
  pbGxOval(ctx, x, y, r, r, skin);
  const arc = (k, from, to, color, wide) => {
    Object.assign(ctx, { strokeStyle: color, lineWidth: Math.max(0.6, wide * r) });
    ctx.beginPath();
    ctx.arc(x, y, r * k, from, to);
    ctx.stroke();
  };
  ctx.lineCap = 'round';
  arc(1, 0, Math.PI * 2, 'rgba(60,130,190,0.8)', 0.07);
  arc(0.97, 0, Math.PI * 2, 'rgba(240,252,255,0.9)', 0.04);
  if (r > 3) {
    const turn = Math.sin(t * 0.05 + x) * 0.3;
    arc(0.86, 0.3 + turn, 1.5 + turn, 'rgba(255,160,220,0.75)', 0.07);
    arc(0.78, 0.5 + turn, 1.4 + turn, 'rgba(255,236,140,0.65)', 0.05);
    arc(0.86, 2 + turn, 2.8 + turn, 'rgba(130,250,230,0.7)', 0.06);
    arc(0.8, 3.7, 4.5, 'rgba(255,255,255,0.95)', 0.12);
  }
  pbGxOval(ctx, x - r * 0.36, y - r * 0.42, r * 0.17, r * 0.12, '#ffffff', -0.7);
  ctx.restore();
}

function* pbGxFoamBurst(cast) {
  const { b, user, target, s, kit, rng, at } = cast,
    C = PB_GX_MISTS.water,
    white = PB_GX_MISTS.foam,
    wall = pbGxWall(cast, { rows: 5, many: 11, reach: 18, size: 12, high: 1.35 }),
    foam = { sink: 0, a: 1 },
    big = { r: 0, a: 1, lift: 0 };
  let clock = 0;
  // Bubbles stream over to the foe,
  const stream = Array.from({ length: 34 }, (_, i) => ({
    at: 2 + i * 1.5,
    r: rng.range(3, 7) * s,
    dy: rng.range(-0.7, 0.5),
    dx: rng.range(-1, 1),
    arch: rng.range(16, 46) * s,
  }));
  cast.add({
    layer: 'top',
    draw(ctx, t) {
      const from = at();
      for (const { at: when, r, dx, dy, arch } of stream) {
        const u = (clock - when) / 26;
        if (u <= 0 || u >= 1) continue;
        pbGxBubble(
          ctx,
          pbLmLerp(from.x, target.x + dx * target.radius, u),
          pbLmLerp(from.y, target.y - target.bodyH * (0.5 + dy * 0.5), u) - Math.sin(u * Math.PI) * arch + Math.sin(t * 0.2 + when) * 2,
          r * Math.min(1, 0.35 + u * 2),
          t + when,
          Math.min(1, (1 - u) * 8),
        );
      }
    },
  });
  // ... and pile up round it as foam.
  const draw = (front) => (ctx, t) => {
    if (foam.a <= 0.02) return;
    const puffs = [];
    for (const { n, dx, dy, r, late } of wall.filter((it) => it.front === front)) {
      const u = pbGxClamp((clock - 20 - late * 1.8) / 20);
      if (u <= 0) continue;
      const size = r * (1 - (1 - u) ** 3) * (1 + 0.05 * Math.sin(t * 0.12 + n * 2));
      puffs.push({
        x: target.x + dx * (1 + 0.12 * foam.sink),
        y: target.y + dy * (1 - 0.8 * foam.sink) - size * 0.45 - target.z * 0.2,
        r: size,
      });
    }
    pbGxPuffs(ctx, puffs, white, foam.a, kit.disc);
    puffs.forEach(({ x, y, r }, n) => n % 3 === 0 && pbGxBubble(ctx, x + r * 0.5, y - r * 0.3, r * 0.42, t + n * 9, 0.9 * foam.a));
  };
  cast.add({ layer: 'depth', y: () => target.y - 6, draw: draw(false) });
  cast.add({ layer: 'top', draw: draw(true) });
  b.sfx('gmxa_oo_spray', 1, user.x, 0.9);
  yield* pbGxLaunch(cast, 'Shoot', C, () => clock++);
  b.sfx('hh39i_bubbles', 1, target.x, 0.9);
  const heavy = [24, 42, 60].map((when, i) => ({
      x: target.x + (i - 1) * 7 * s,
      y: target.y + 3,
      size: (12 + i * 1.5) * s,
      at: when,
      fall: 20,
      n: i,
    })),
    rain = pbGxFall(
      cast,
      heavy,
      (ctx, x, y, { size }, age, t) => {
        if (age < 0) pbGxBubble(ctx, x + Math.sin(age * 0.3) * 2, y - target.bodyH * 0.7 - size, size, t);
      },
      ({ x }) => {
        b.sfx('gmxb_pop', 1, x, rng.range(0.7, 0.9));
        cast.part(0.1, {
          fx: 'water',
          sounds: [
            ['gmxb_splash_hit', 0.8, 1.1],
            ['tmvepic_sub', 0.5, 1.1],
          ],
          squash: [1.14, 0.84],
        });
        pbGxSparks(cast, x, target.y, 16, C, { speed: 3, up: 2.6, z: target.bodyH * 0.8 });
      },
    );
  yield* cast.wait(68, (i) => {
    clock++;
    rain.step();
    if (i % 9 === 0) b.sfx('gmxa_oo_bubble', 0.6, target.x, rng.range(0.8, 1.2));
  });
  // The foam swells into one bubble with the foe in it.
  const full = Math.max(target.radius, target.bodyH * 0.6) + 17 * s;
  for (const front of [false, true])
    cast.add({
      layer: front ? 'top' : 'depth',
      y: () => target.y - 3,
      draw(ctx, t) {
        if (big.r < 2 || big.a <= 0) return;
        const y = target.y - target.z - target.bodyH * 0.5,
          r = big.r * (1 + 0.025 * Math.sin(t * 0.5));
        if (!front) pbGxOval(ctx, target.x, y, r, r, 'rgba(70,150,210,0.35)');
        else {
          kit.glow(ctx, target.x, y, r * 1.25, [150, 220, 255], 0.25);
          pbGxBubble(ctx, target.x, y, r, t, big.a);
        }
      },
    });
  b.sfx('gmxa_oo_well', 1, target.x, 0.8);
  yield* cast.wait(40, (i, k) => {
    clock++;
    big.r = full * (1 - (1 - Math.min(1, k * 1.5)) ** 3);
    target.z = 20 * s * Math.sin(Math.min(1, k * 1.2) * Math.PI * 0.5) + Math.sin(i * 0.25) * 1.5;
    foam.sink = pbGxClamp(k * 1.4);
    if (i > 28) b.shakeAdd(0.05);
  });
  big.a = 0;
  b.sfx('gmxb_pop', 1, target.x, 0.55);
  cast.last(0.7, {
    fx: 'water',
    C,
    sounds: [
      ['gmxb_splash_hit', 1, 0.75],
      ['rb9_water_crash', 0.9, 0.95],
    ],
  });
  target.z = 0;
  pbGxCrown(cast, target.x, target.y, full * 1.35, C);
  // the skin tears into flakes and small bubbles; the foam stays on the ground, slippery and heavy to wade through
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2,
      v = rng.range(2, 4.2) * (s / 1.7);
    b.fx.add({
      ...{ x: target.x + Math.cos(a) * full * 0.8, y: target.y, z: target.bodyH * 0.5 + 20 * s + Math.sin(a) * full * 0.8, vx: Math.cos(a) * v, vz: Math.sin(a) * v + 0.6 },
      ...{ grav: 0.08, drag: 0.05, life: rng.int(20, 38), size: rng.range(1.8, 3.6) * s, size1: 0.6, stops: kit.stopsOf(white), shape: i % 2 ? 'ring' : 'px', width: 1, layer: 'top' },
    }); // prettier-ignore
  }
  const patches = Array.from({ length: 22 }, (_, i) => {
    const a = i * 2.39996,
      r = Math.sqrt((i + 0.5) / 22) * (target.radius + 26 * s);
    return { x: target.x + Math.cos(a) * r, y: target.y + 3 + Math.sin(a) * r * 0.46, r: rng.range(4, 8) * s };
  }).sort((p, q) => p.y - q.y);
  b.visual({
    ...{ layer: 'ground', owner: 'arena', life: 300 },
    draw(ctx, t, age) {
      const left = pbGxClamp((300 - age) / 90) * pbGxClamp(age / 8);
      pbGxPuffs(ctx, patches.map((p, n) => ({ ...p, r: p.r * (0.6 + 0.4 * left) * (1 + 0.04 * Math.sin(t * 0.08 + n)) })), white, 0.92 * left, kit.disc); // prettier-ignore
    },
  });
  foam.a = 0;
  yield* cast.wait(28, () => clock++);
}

function* pbGxSandblast(cast) {
  const { b, user, target, s, kit, rng, at } = cast,
    C = PB_GX_MISTS.sand,
    storm = { k: 0, tight: 0, burst: 0 },
    reach = target.radius + 30 * s,
    facing = target.ang;
  let clock = 0;
  const grains = Array.from({ length: 70 }, (_, i) => ({
      a: i * 2.39996,
      u: rng.next(),
      r: rng.range(0.85, 1.25),
      v: rng.range(0.1, 0.2),
      size: rng.range(1, 2.6) * s,
      c: rng.int(1, 4),
    })),
    stones = Array.from({ length: 7 }, (_, i) => ({ a: i * 0.9, u: rng.range(0.12, 0.8), r: rng.range(2.6, 5) * s, seed: i * 13 + 2 }));
  const shape = () => ({
    high: (target.bodyH * 1.5 + 62 * s) * storm.k,
    foot: (target.radius + 8 * s) * (1 - 0.45 * storm.tight) * (1 + 1.6 * storm.burst),
    head: reach * 1.35 * (1 - 0.6 * storm.tight) * (1 + 1.2 * storm.burst),
    sway: 7 * s,
    bands: 13,
  });
  const half = (front) => (ctx, t) => {
    const alpha = Math.min(1, storm.k * 1.5) * (1 - storm.burst);
    if (alpha <= 0.02) return;
    const now = shape();
    pbGxTwister(ctx, front, target.x, target.y + 4, now, C, alpha, t, { back: 0.95, near: 0.5 });
    ctx.save();
    ctx.globalAlpha = alpha;
    for (const { a, u, r, v, size, c } of grains) {
      const q = a + t * v * 1.4,
        high = (u + t * 0.004) % 1;
      if (Math.sin(q) > 0 !== front) continue;
      const wide = pbLmLerp(now.foot, now.head, high ** 1.25) * r;
      ctx.fillStyle = C[c];
      ctx.fillRect(
        Math.round(target.x + Math.cos(q) * wide),
        Math.round(target.y - high * now.high + Math.sin(q) * wide * 0.3),
        Math.ceil(size * 1.8),
        Math.ceil(size),
      );
    }
    ctx.restore();
    for (const { a, u, r, seed } of stones) {
      const q = a + t * 0.17;
      if (Math.sin(q) > 0 !== front) continue;
      const wide = pbLmLerp(now.foot, now.head, u ** 1.25) * 1.05;
      kit.stone(
        ctx,
        target.x + Math.cos(q) * wide,
        target.y - u * now.high + Math.sin(q) * wide * 0.3,
        r,
        q * 2,
        alpha,
        seed,
        ['#2a1a0a', '#6a4a26', '#94703e', '#c8a068', '#f0dcae'],
        0,
      );
    }
  };
  cast.add({ layer: 'depth', y: () => target.y - 7, draw: half(false) });
  cast.add({ layer: 'top', draw: half(true) });
  // ground under it, scoured
  b.visual({
    ...{ layer: 'ground', owner: 'arena', life: 340 },
    draw(ctx, t, age) {
      if (!clock) return;
      const grown = pbGxClamp((clock - 20) / 40),
        left = pbGxClamp((340 - age) / 80);
      for (const [k, a] of [[1.25, 0.25], [1, 0.4], [0.7, 0.4]]) pbGxOval(ctx, target.x, target.y + 3, reach * k * grown, reach * 0.46 * k * grown, `rgba(205,160,90,${a * left})`); // prettier-ignore
    },
  });
  b.sfx('aa12b_sand_funnel', 1, user.x, 0.9);
  yield* pbGxLaunch(cast, 'Rotate', C, (i) => {
    clock++;
    // its sand blows over
    const from = at(),
      way = pbLmAngle(user, target);
    for (let n = 0; n < 4; n++) {
      const v = rng.range(5, 9) * (s / 1.7);
      b.fx.add({
        ...{
          x: from.x,
          y: user.y + rng.range(-8, 8) * s,
          z: user.y - from.y + rng.range(-16, 16) * s,
          vx: Math.cos(way) * v,
          vy: Math.sin(way) * v,
          vz: rng.range(-1.2, 0.6),
        },
        ...{
          life: rng.int(18, 28),
          size: rng.range(2.4, 5) * s,
          size1: 7 * s,
          stops: pbGxFlat(C),
          shape: n % 2 ? 'px' : 'pxball',
          add: false,
          layer: 'top',
        },
      });
    }
    if (i === 8) b.sfx('m8ti_sand_whip', 1, user.x, 0.8);
  });
  b.sfx('m8b_whirl_open', 1, target.x, 0.75);
  yield* cast.wait(82, (i) => {
    clock++;
    storm.k = 1 - (1 - Math.min(1, i / 26)) ** 3;
    target.z = 13 * s * Math.min(1, i / 40) + Math.sin(i * 0.2) * 2;
    target.face(facing + i * 0.42); // it is spun round
    if (i % 22 === 0) b.sfx('gmxc_sand', 0.8, target.x, rng.range(0.8, 1));
    b.shakeAdd(0.02);
    if ([30, 50, 70].includes(i))
      cast.part(0.1, {
        fx: 'ground',
        sounds: [
          ['m8ti_sand_whip', 0.9, 1.1],
          ['tmvepic_sub', 0.6, 1],
        ],
        squash: [0.86, 1.12],
      });
  });
  b.sfx('m8b_whirl_close', 1, target.x, 0.8);
  const up = target.z;
  yield* cast.wait(18, (i, k) => {
    clock++;
    storm.tight = k ** 1.5;
    target.z = up * (1 - k ** 3);
    target.face(facing + (82 + i * 1.6) * 0.42);
    b.shakeAdd(0.02 + 0.07 * k);
  });
  target.z = 0;
  target.face(facing);
  storm.tight = 0;
  storm.burst = 0.15;
  cast.last(0.7, {
    fx: 'ground',
    C,
    sounds: [
      ['gmxc_sand', 1, 0.7],
      ['gmxa_qk_erupt', 1, 0.85],
    ],
  });
  b.decals.crater(target.x, target.y + 2, 17 * s);
  kit.rubble(b, target.x, target.y, 12, ['#6a4a26', '#94703e', '#c8a068'], 1.4 * s, { up: 3, life: 70 });
  // the dust of it rolls away over the ground
  const dust = Array.from({ length: 34 }, (_, n) => ({
    a: n * 2.39996,
    far: rng.range(0.55, 1.15),
    r: rng.range(10, 17) * s,
    up: rng.range(0, 14) * s,
  }));
  b.visual({
    ...{ layer: 'top', owner: 'arena', life: 52 },
    draw(ctx, t, age) {
      const u = age / 52,
        out = (0.35 + 1.25 * (1 - (1 - u) ** 2.4)) * reach;
      const puffs = dust.map(({ a, far, r, up }) => ({
        x: target.x + Math.cos(a) * out * far,
        y: target.y + Math.sin(a) * out * far * 0.42 - up * (1 + u),
        r: r * (0.55 + 0.75 * u),
      }));
      pbGxPuffs(
        ctx,
        puffs.sort((p, q) => p.y - q.y),
        PB_GX_MISTS.dust,
        0.7 * Math.min(1, 2.2 * (1 - u)),
        kit.disc,
      );
    },
  });
  yield* cast.wait(28, (i) => {
    clock++;
    storm.burst = Math.min(1, 0.15 + i / 18);
  });
}

/** A drill of twisted hair, its point at (x, y) and `size` px long, turning. */
function pbGxDrill(ctx, x, y, size, t, C, alpha) {
  const half = size * 0.3,
    side = (u) => half * u ** 0.8 * (1 + 0.05 * Math.sin(u * 22 + t * 0.9)); // u: 0 at its point
  ctx.save();
  ctx.globalAlpha = alpha;
  const outline = (k) => {
    ctx.beginPath();
    for (let i = 0; i <= 18; i++) ctx.lineTo(x - side(i / 18) * k, y - (size * i) / 18);
    for (let i = 18; i >= 0; i--) ctx.lineTo(x + side(i / 18) * k, y - (size * i) / 18);
    ctx.closePath();
  };
  Object.assign(ctx, { strokeStyle: C[0], lineWidth: 3, lineJoin: 'round' });
  outline(1);
  ctx.stroke();
  ctx.fillStyle = C[1];
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = C[2];
  ctx.fillRect(x - half * 0.75, y - size, half * 0.8, size);
  ctx.lineCap = 'butt';
  for (let i = -2; i < 9; i++) {
    // the strands wind up round it
    const v = (i + ((t * 0.16) % 1)) / 7,
      base = y - size * v,
      wide = side(pbGxClamp(v)) + 3;
    for (const [dy, color, thick] of [
      [0, C[0], size * 0.034],
      [size * 0.03, C[3], size * 0.022],
      [size * 0.045, C[4], size * 0.007],
    ]) {
      Object.assign(ctx, { strokeStyle: color, lineWidth: thick });
      ctx.beginPath();
      ctx.moveTo(x - wide, base + dy + wide * 0.32);
      ctx.quadraticCurveTo(x, base + dy + wide * 0.34, x + wide, base + dy - wide * 0.32);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** A Z that floats up off somebody asleep. */
function pbGxZed(ctx, x, y, size, alpha) {
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(x - size, y - size);
    ctx.lineTo(x + size, y - size);
    ctx.lineTo(x - size, y + size);
    ctx.lineTo(x + size, y + size);
  };
  ctx.save();
  Object.assign(ctx, {
    globalAlpha: alpha,
    lineJoin: 'round',
    lineCap: 'round',
    strokeStyle: PB_GX_MISTS.yawn[0],
    lineWidth: size * 0.95 + 1.2,
  });
  path();
  ctx.stroke();
  Object.assign(ctx, { strokeStyle: PB_GX_MISTS.yawn[4], lineWidth: size * 0.5 });
  path();
  ctx.stroke();
  ctx.restore();
}

function* pbGxSnooze(cast) {
  const { b, user, target, s, kit, rng, at, storm } = cast,
    C = PB_GX_MISTS.hair,
    mist = PB_GX_MISTS.yawn,
    reach = target.radius + 15 * s,
    hair = { squeeze: 0, a: 1 },
    strokes = [[1.4, C[0]], [1, C[1]], [0.6, C[2]], [0.24, C[3]]]; // prettier-ignore
  let clock = 0;
  // Its hair creeps over the ground,
  const creep = Array.from({ length: 5 }, (_, i) => (i - 2) * 6 * s);
  cast.add({
    layer: 'ground',
    draw(ctx, t) {
      const k = pbGxClamp(clock / 24);
      if (k <= 0.03 || hair.a <= 0.02) return;
      for (const [i, off] of creep.entries()) {
        const points = Array.from({ length: 16 }, (_, j) => {
          const u = (j / 15) * k;
          return {
            x: pbLmLerp(user.x, target.x, u),
            y: pbLmLerp(user.y, target.y, u) + off * (0.4 + 0.6 * Math.sin(u * Math.PI)) + Math.sin(u * 14 + i * 2 + t * 0.14) * 3 * s,
          };
        });
        kit.ribbon(ctx, points, (u) => (4.4 - 2.6 * u) * s, strokes, hair.a);
      }
    },
  });
  // ... rises round the foe and binds it.
  const strands = Array.from({ length: 9 }, (_, i) => ({ a: (i / 9) * Math.PI * 2 + 0.2, turn: i % 2 ? 1 : -1, late: i * 1.6 }));
  const wind = (front) => (ctx, t) => {
    if (hair.a <= 0.02) return;
    for (const { a, turn, late } of strands) {
      const grown = pbGxClamp((clock - 24 - late) / 18);
      if (grown <= 0) continue;
      const wide = reach * (1 - 0.26 * hair.squeeze);
      let run = [];
      const flush = () => {
        if (run.length > 1) kit.ribbon(ctx, run, () => run[0].w, strokes, hair.a);
        run = [];
      };
      for (let j = 0; j <= 22 * grown; j++) {
        const u = j / 22,
          q = a + turn * u * 3.4,
          r = wide * (1 - 0.42 * u);
        const point = {
          x: target.x + Math.cos(q) * r + Math.sin(t * 0.13 + j * 0.5) * 1.2,
          y: target.y + 3 + Math.sin(q) * r * 0.42 - u * target.bodyH * 1.05,
          w: (3.6 - 1.9 * u) * s,
        };
        if (Math.sin(q) > -0.05 === front) run.push(point);
        else flush();
      }
      flush();
    }
  };
  cast.add({ layer: 'depth', y: () => target.y - 6, draw: wind(false) });
  cast.add({ layer: 'top', draw: wind(true) });
  b.sfx('hh39b_dark_rise', 1, user.x, 0.8);
  yield* pbGxLaunch(cast, 'Charge', C, () => clock++);
  b.sfx('gmxa_vl_lash', 0.9, target.x, 0.7);
  // The yawn: a cloud of drowsiness rolls out of its mouth and over the foe.
  const puffs = Array.from({ length: 26 }, (_, i) => ({
    at: 46 + i * 1.5,
    dx: rng.range(-1, 1),
    dy: rng.range(-0.7, 0.7),
    r: rng.range(8, 14) * s,
  }));
  cast.add({
    layer: 'top',
    draw(ctx, t) {
      const from = pbGxSpot(user, [0.5, 1.02]), // its mouth, as it yawns at the foe
        cloud = [];
      let alpha = 0;
      for (const { at: when, dx, dy, r } of puffs) {
        const u = (clock - when) / 46;
        if (u <= 0 || u >= 1) continue;
        const way = u ** 0.8;
        alpha = Math.max(alpha, Math.min(1, 6 * u, 4 * (1 - u)));
        cloud.push({
          x: pbLmLerp(from.x, target.x + dx * reach * 1.1, way),
          y: pbLmLerp(from.y, target.y - target.bodyH * (0.75 + dy * 0.6), way) + Math.sin(t * 0.09 + when) * 3,
          r: r * (0.3 + 0.9 * u) * Math.min(1, 5 * (1 - u)),
        });
      }
      if (cloud.length) pbGxPuffs(ctx, cloud, mist, 0.62 * alpha, kit.disc);
      for (let i = 0; i < 5; i++) {
        const u = ((clock - 74 - i * 13) / 44) % 1.4;
        if (clock > 74 + i * 13 && u < 1)
          pbGxZed(
            ctx,
            target.x + (8 + i * 3) * s * (i % 2 ? 1 : -1) + Math.sin(u * 6) * 4,
            target.y - target.bodyH * 0.9 - u * 34 * s,
            (2 + 2.4 * u) * s,
            Math.min(1, 5 * u, 3 * (1 - u)),
          );
      }
    },
  });
  yield* cast.wait(88, (i) => {
    clock++;
    hair.squeeze = Math.max(0, hair.squeeze - 0.07);
    if (i === 18) b.sfx('tmvb15c_qy_yawn', 1, user.x, 0.6);
    if (i > 16 && i < 50) kit.pose(user, 'Shoot', i < 24 ? 1 : 4);
    if (![32, 54, 76].includes(i)) return;
    hair.squeeze = 1;
    cast.part(0.1, {
      fx: 'dark',
      sounds: [
        ['gmxa_vl_lash', 0.8, 0.9],
        ['tmvepic_sub', 0.6, 0.9],
      ],
      squash: [0.8, 1.12],
    });
  });
  // The hair twists into a drill over it, and comes down.
  const drill = { k: 0, up: 1, a: 1 },
    size = target.bodyH * 1.25 + 58 * s;
  cast.add({
    layer: 'top',
    draw(ctx, t) {
      if (drill.k <= 0.02 || drill.a <= 0.02) return;
      const y = pbLmLerp(target.y + 2, storm.bankPt().y + size * 0.62, drill.up);
      kit.glow(ctx, target.x, y - size * 0.6, size * 0.75, [150, 80, 230], 0.45 * drill.k * drill.a);
      pbGxDrill(ctx, target.x + Math.sin(t * 2.1) * 1.2, y, size * (0.4 + 0.6 * drill.k), t * 1.6, C, Math.min(1, drill.k * 2) * drill.a);
    },
  });
  b.sfx('lg13r3c_drill_spin', 1, target.x, 0.7);
  yield* cast.wait(28, (i, k) => {
    clock++;
    drill.k = 1 - (1 - k) ** 2;
    b.shakeAdd(0.05 * k);
  });
  yield* cast.wait(7, (i, k) => (clock++, (drill.up = 1 - k * k)));
  b.sfx('lg13r3c_drill_burst', 1, target.x, 0.75);
  b.flash([170, 110, 240], 0.28, 7);
  cast.last(0.7, {
    fx: 'dark',
    C: ['#1c0a2c', '#4a2478', '#8a52c8', '#c89cf4', '#f8ecff'],
    sounds: [
      ['gmxc_dark_hit', 1, 0.8],
      ['gmxc_slam', 0.9, 0.85],
    ],
  });
  b.decals.crater(target.x, target.y + 2, 17 * s);
  kit.rubble(b, target.x, target.y, 14, kit.rockColors(b), 1.5 * s, { up: 3.2, life: 80 });
  yield* cast.wait(28, (i) => {
    clock++;
    hair.a = Math.max(0, 1 - i / 14);
    drill.a = pbGxClamp(1 - (i - 10) / 14); // it bores on for a moment
    if (i < 10) b.shakeAdd(0.08);
    if (i < 10 && i % 2 === 0) pbGxSparks(cast, target.x, target.y, 4, C, { speed: 4, up: 3.4, shape: 'streak' });
  });
}

function* pbGxDepletion(cast) {
  const { b, user, target, s, kit, rng, at, storm } = cast,
    C = PB_GX_MISTS.dragon,
    halo = ['#5a1296', '#c04cf8', '#ffe4ff'],
    reach = target.radius + 22 * s,
    twister = { down: 0, tight: 0, a: 1 },
    drained = [];
  let clock = 0;
  const shape = () => ({
    high: target.y - storm.bankPt().y + 12 * s,
    foot: (target.radius + 5 * s) * (1 - 0.5 * twister.tight),
    head: reach * 1.5 * (1 - 0.55 * twister.tight),
    sway: 9 * s,
    bands: 15,
    from: 1 - twister.down,
  });
  const half = (front) => (ctx, t) => {
    if (twister.a <= 0.02 || twister.down <= 0.02) return;
    const now = shape();
    pbGxTwister(ctx, front, target.x, target.y + 3, now, C, twister.a, t, { back: 0.85, near: 0.34 });
    // two serpents of its energy wind down in it
    for (const n of [0, 1]) {
      let run = [];
      const flush = () => {
        if (run.length > 1) kit.ribbon(ctx, run, (u) => (1.4 + 2.8 * Math.sin(Math.PI * u)) * s, [[1.9, 'rgba(192,76,248,0.35)'], [1, halo[1]], [0.45, halo[2]]], twister.a); // prettier-ignore
        run = [];
      };
      for (let j = 0; j <= 34; j++) {
        const u = 1 - j / 34;
        if (u < now.from) break;
        const q = n * Math.PI - t * 0.2 + u * 9,
          r = pbLmLerp(now.foot, now.head, u ** 1.25) * 1.02;
        if (Math.sin(q) > 0 === front)
          run.push({
            x: target.x + Math.sin(t * 0.08 + u * 5) * now.sway * u + Math.cos(q) * r,
            y: target.y + 3 - now.high * u + Math.sin(q) * r * 0.3,
          });
        else flush();
      }
      flush();
    }
  };
  cast.add({ layer: 'depth', y: () => target.y - 6, draw: half(false) });
  cast.add({ layer: 'top', draw: half(true) });
  // the strength it draws out of the foe: lights that wind up into the storm
  cast.add({
    layer: 'top',
    draw(ctx) {
      for (const { at: when, a } of drained) {
        const u = (clock - when) / 44;
        if (u <= 0 || u >= 1) continue;
        const r = target.radius * (0.5 + 1.1 * u),
          q = a + u * 9,
          x = target.x + Math.cos(q) * r,
          y = target.y - target.bodyH * 0.5 - u * (target.y - storm.bankPt().y - 20 * s) + Math.sin(q) * r * 0.3,
          fade = Math.min(1, 6 * u, 4 * (1 - u));
        kit.glow(ctx, x, y, 11 * s, [255, 214, 120], 0.7 * fade);
        kit.star(ctx, x, y, 5 * s, ['#7a3a04', '#e08a14', '#ffcc4a', '#fff0a8', '#ffffff'], fade, 4, 3, q, 1);
      }
    },
  });
  b.sfx('gmxd_wyrm_gather', 1, user.x, 0.8);
  yield* pbGxLaunch(cast, 'Shoot', C, () => {
    clock++;
    const { x, y } = at();
    pbGxSparks(cast, x, user.y, 2, C, { speed: 1.4, up: 4, shape: 'streak', z: user.y - y });
  });
  b.sfx('gmxe_wf_torrent', 0.9, target.x, 0.7);
  yield* cast.wait(88, (i) => {
    clock++;
    twister.down = pbGxClamp(i / 18) ** 1.6;
    target.z = i > 18 ? 10 * s * Math.min(1, (i - 18) / 24) + Math.sin(i * 0.2) * 1.5 : 0;
    b.shakeAdd(0.02);
    if (i === 18) {
      b.shakeAdd(0.6);
      b.sfx('gmxd_wyrm_lash', 1, target.x, 0.8);
      kit.rubble(b, target.x, target.y, 8, kit.rockColors(b), s, { up: 2.4, life: 60 });
    }
    if (i > 24 && i % 4 === 0)
      pbGxSparks(cast, target.x + rng.range(-1, 1) * reach, target.y, 2, C, { speed: 1.6, up: 3.6, shape: 'streak' });
    if (![36, 56, 76].includes(i)) return;
    cast.part(0.1, {
      fx: 'dragon',
      sounds: [
        ['gmxd_wyrm_hit', 0.8, 1.1],
        ['tmvepic_sub', 0.6, 1],
      ],
      squash: [0.86, 1.14],
    });
    for (let n = 0; n < 4; n++) drained.push({ at: clock + n * 3, a: n * 1.57 + i });
  });
  b.sfx('tmvepic_suck', 0.9, target.x, 0.8);
  const up = target.z;
  yield* cast.wait(18, (i, k) => {
    clock++;
    twister.tight = k ** 1.5;
    target.z = up * (1 - k ** 3);
    b.shakeAdd(0.02 + 0.07 * k);
  });
  target.z = 0;
  const pillar = { k: 0 };
  cast.add({
    layer: 'top',
    draw(ctx, t) {
      if (pillar.k <= 0.02) return;
      const top = storm.bankPt().y - 40 * s,
        points = Array.from({ length: 12 }, (_, j) => ({
          x: target.x + Math.sin(t * 0.5 + j) * 1.2,
          y: pbLmLerp(top, target.y + 5, j / 11),
        })),
        wide = (target.radius + 10 * s) * pillar.k;
      kit.glow(ctx, target.x, target.y - target.bodyH * 0.5, wide * 3, [130, 110, 255], 0.6 * pillar.k);
      kit.ribbon(ctx, points, (u) => wide * (0.7 + 0.3 * u), [[1.5, 'rgba(192,76,248,0.4)'], [1.1, C[1]], [0.85, C[2]], [0.55, C[3]], [0.28, '#ffffff']], Math.min(1, pillar.k * 1.6), (u, k) => Math.sin(u * 22 + t * 0.9 + k) * 1.6); // prettier-ignore
    },
  });
  pillar.k = 1;
  twister.a = 0;
  b.flash([170, 160, 255], 0.35, 8);
  cast.last(0.7, {
    fx: 'dragon',
    C,
    sounds: [
      ['gmxd_wyrm_hit', 1, 0.75],
      ['dbmb_dragon_fire', 1, 0.8],
    ],
  });
  b.decals.crater(target.x, target.y + 2, 16 * s);
  pbGxSparks(cast, target.x, target.y, 34, C, { speed: 5, up: 4.6, shape: 'streak' });
  yield* cast.wait(28, (i) => {
    clock++;
    pillar.k = i < 6 ? 1 : Math.max(0, 1 - (i - 6) / 14);
  });
}
