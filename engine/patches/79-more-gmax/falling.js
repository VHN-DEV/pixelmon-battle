// Engine patch 79-more-gmax: the G-Max Moves whose blow comes down out of the storm (the course they share: prelude.js, pbGxCast).
//
//   G-Max Gold Rush  Meowth: koban coins rain down and pile up, then one as large as the foe.
//   G-Max Fireball   Cinderace: it kicks a ball of fire into the sky; the ball comes down with eyes and a nose, bores in and bursts.
//   G-Max Volcalith  Coalossal: it erupts; glowing boulders come down round the foe, which burst together and leave the ground alight.
//   G-Max Tartness   Flapple: it spits acid at the clouds; sour drops and apples rain down, then a giant green apple bursts.
//   G-Max Sweetness  Appletun: a giant candied apple bursts into syrup, which swallows the foe, swells and bursts.
//   G-Max Finale     Alcremie: a cake of three tiers builds itself up round the foe, and goes off in cream, stars and hearts.

const PB_GX_COLORS = {
  gold: ['#5a3204', '#b06a08', '#f0b020', '#ffe27a', '#fffdf0'],
  fire: ['#4a0c02', '#d0380a', '#ff8a1e', '#ffd05a', '#fffbe0'],
  rock: ['#160c0a', '#3a2620', '#6a4a3c', '#a07a62', '#e8c8a8'],
  acid: ['#203a02', '#5a8a08', '#a0d020', '#dcf66a', '#fbffe0'],
  syrup: ['#5a2602', '#b45c06', '#f0a01c', '#ffd868', '#fffbe4'],
  apple: ['#4a0410', '#a01022', '#e03038', '#ff8a7a', '#fff0e8'],
  cream: ['#b07a70', '#eccfc0', '#fff2e2', '#fffaf2', '#ffffff'],
  pink: ['#7a1040', '#d84888', '#ff8abc', '#ffc8e0', '#fff4fa'],
};

/** An ellipse of one colour. */
function pbGxOval(ctx, x, y, w, h, color, turn = 0) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.3, w), Math.max(0.3, h), turn, 0, Math.PI * 2);
  ctx.fill();
}

/** A koban, the oval gold coin Meowth wears: seen from the side it is `turn` away from. Lying down, it is flat. */
function pbGxCoin(ctx, x, y, r, turn, alpha, lies) {
  const [ink, shade, gold, light, gleam] = PB_GX_COLORS.gold,
    w = lies ? r : r * Math.max(0.16, Math.abs(Math.cos(turn)) * 0.68),
    h = lies ? r * 0.42 : r;
  ctx.save();
  ctx.globalAlpha = alpha;
  pbGxOval(ctx, x + 0.6, y + (lies ? r * 0.2 : 0.8), w + 1, h + 1, ink);
  pbGxOval(ctx, x + r * 0.05, y + (lies ? r * 0.12 : 0), w, h, shade);
  pbGxOval(ctx, x, y, w * 0.94, h * 0.94, gold);
  pbGxOval(ctx, x - w * 0.06, y - h * 0.06, w * 0.72, h * 0.76, light);
  pbGxOval(ctx, x, y, w * 0.62, h * 0.68, gold);
  if (w > r * 0.35) {
    // its stamp: two short bars and a dot between them
    ctx.fillStyle = shade;
    const bar = Math.max(1, h * 0.1);
    for (const dy of [-0.34, 0.34])
      ctx.fillRect(
        Math.round(x - w * 0.3),
        Math.round(y + h * dy - bar / 2),
        Math.max(1, Math.round(w * 0.6)),
        Math.max(1, Math.round(bar)),
      );
    pbGxOval(ctx, x, y, w * 0.14, h * 0.12, shade);
  }
  pbGxOval(ctx, x - w * 0.42, y - h * 0.5, w * 0.16, h * 0.12, gleam);
  ctx.restore();
}

function* pbGxGoldRush(cast) {
  const { b, target, s, rng, kit } = cast,
    C = PB_GX_COLORS.gold,
    ring = (x, vol) => b.sfx('rb9_coin', vol, x, rng.range(0.85, 1.2));
  yield* pbGxLaunch(cast, 'Strike', C);
  b.sfx('rb9_coins', 0.9, target.x, 0.9);
  const spots = pbGxSpots(cast, 46, { from: 14, to: 80, reach: 40 * s, size: [4.2 * s, 6.4 * s], fall: 17 });
  const rain = pbGxFall(
    cast,
    spots,
    (ctx, x, y, { size, seed }, age, t, alpha) => {
      const lies = age > 7;
      if (age < 0) kit.glow(ctx, x, y, size * 2.2, [255, 214, 90], 0.3 * alpha);
      // it bounces once, then lies on the heap
      pbGxCoin(ctx, x, y - (lies ? 1 : size * 0.6 + (age > 0 ? Math.sin((age / 7) * Math.PI) * 5 : 0)), size, t * 0.32 + seed, alpha, lies);
      if ((t + seed * 7) % 70 < 7) kit.star(ctx, x - size * 0.3, y - size * 0.4, size * 0.8, C, alpha, 4, 3, 0, 1);
    },
    ({ x, y, n }) => {
      if (n % 2) ring(x, 0.45);
      if (n % 3 === 0) pbGxSparks(cast, x, y, 3, C, { speed: 1.5, up: 2 });
    },
  );
  yield* cast.wait(84, (i) => {
    rain.step();
    if ([26, 50, 74].includes(i))
      cast.part(0.1, {
        sounds: [
          ['rb9_coins', 0.9, 1.1],
          ['tmvepic_sub', 0.5, 1.2],
        ],
      });
  });
  const size = Math.max(target.bodyH * 0.62, 30 * s);
  b.sfx('gmxa_as_descend', 0.9, target.x, 0.8);
  const last = pbGxFall(cast, [{ x: target.x, y: target.y + 3, size, at: 26, fall: 24, seed: 0 }], (ctx, x, y, it, age, t, alpha) => {
    kit.glow(ctx, x, y - size * 0.9, size * 2, [255, 210, 80], 0.45 * alpha);
    if (age < 0) pbGxCoin(ctx, x, y - size, size, Math.min(0, age) * 0.16, alpha, false);
    else pbGxCoin(ctx, x, y - size * Math.max(0.1, 1 - age / 9), size, 0, alpha * pbGxClamp(1.6 - age / 14), age > 6);
  });
  yield* cast.wait(26, () => (last.step(), rain.step()));
  rain.jolt();
  cast.last(0.7, {
    C,
    sounds: [
      ['rb9_coins', 1, 0.75],
      ['gmxb_steel_hit', 0.8, 0.8],
    ],
  });
  pbGxSparks(cast, target.x, target.y, 34, C, { speed: 5, up: 4.4, shape: 'streak' });
  yield* cast.wait(26, () => (last.step(), rain.step()));
  last.leave(1);
  rain.leave(120);
}

/** A ball of fire of radius r. Its pixels grow with it, as those of the giant's own sprite do: worked out in pixels of 1, one this large
 *  would take the whole frame's time. */
function pbGxFire(ctx, x, y, r, t, flow, { out = 0, tall = 1, reach = 2.9, styles = PB_FIRE_STYLES } = {}) {
  const pixel = Math.max(1, r / 20),
    R = r / pixel;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(pixel, pixel);
  pbDrawFire(ctx, 0, 0, (dx, dy) => pbFireBallHeat(dx, dy / tall, R, flow), R * reach, t, flow, R * 0.1, out, styles);
  ctx.restore();
}

/** The ball Cinderace kicks: fire with a face of its own, white eyes and a nose. `flow`: the way its flames stream. */
function pbGxDrawBall(ctx, kit, x, y, r, flow, t, face = 0, look = 1) {
  if (r < 2) return;
  kit.glow(ctx, x, y, r * 3, PB_FIRE_GLOW, 0.5);
  pbGxFire(ctx, x, y, r, t, flow);
  if (face <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = face;
  const ink = '#8a1c06',
    white = '#fffdf2',
    nose = { x: x + look * r * 0.14, y: y + r * 0.28 };
  for (const side of [-1, 1]) {
    const ex = nose.x + side * r * 0.38,
      ey = y - r * 0.08;
    for (const [color, grow] of [
      [ink, 0.07],
      [white, 0],
    ]) {
      ctx.fillStyle = color;
      ctx.beginPath(); // narrowed eyes, angry: their outer ends up
      ctx.moveTo(ex - side * r * (0.22 + grow * 1.4), ey + r * (0.14 + grow * 0.4));
      ctx.lineTo(ex + side * r * (0.26 + grow), ey - r * (0.2 + grow * 1.5));
      ctx.lineTo(ex + side * r * (0.2 + grow), ey + r * (0.18 + grow));
      ctx.closePath();
      ctx.fill();
    }
    pbGxOval(ctx, ex + side * r * 0.08, ey + r * 0.04, r * 0.055, r * 0.09, ink);
  }
  pbGxOval(ctx, nose.x, nose.y, r * 0.17, r * 0.12, ink);
  pbGxOval(ctx, nose.x, nose.y - r * 0.01, r * 0.12, r * 0.08, white);
  ctx.restore();
}

function* pbGxFireball(cast) {
  const { b, user, target, s, rng, kit, storm, at } = cast,
    C = PB_GX_COLORS.fire,
    side = target.x >= user.x ? 1 : -1,
    R = Math.max(26 * s, Math.min(38 * s, target.radius * 1.2)),
    ball = { x: 0, y: 0, r: 0, face: 0, flow: PB_FIRE_UP, front: true };
  cast.add({ layer: 'top', draw: (ctx, t) => ball.r > 1 && pbGxDrawBall(ctx, kit, ball.x, ball.y, ball.r, ball.flow, t, ball.face, side) });
  const embers = (many, C0 = PB_FIRE_EMBERS) => {
    for (let i = 0; i < many; i++) {
      const a = rng.range(0, Math.PI * 2);
      b.fx.add({
        ...{ x: ball.x + Math.cos(a) * ball.r, y: ball.y + Math.sin(a) * ball.r, vx: rng.range(-0.5, 0.5), vy: rng.range(-1.4, 0.2) },
        ...{ life: rng.int(14, 28), size: rng.range(1.6, 3) * s, size1: 0.4, stops: C0, shape: 'px', add: true, layer: 'top' },
      });
    }
  };
  // It grows over Cinderace's head...
  b.sfx('gmxe_wf_gather', 1, user.x, 1.1);
  yield* cast.wait(34, (i, k) => {
    ({ x: ball.x, y: ball.y } = at());
    ball.r = 15 * s * (1 - (1 - k) ** 2);
    kit.pose(user, 'Charge', (i >> 3) % 2);
    embers(1);
  });
  // ... and is kicked into the clouds,
  yield* pbGxKickUp(cast, ball, side, embers);
  // from where it comes back many times as large, with a face.
  const top = { x: target.x - side * 90 * s, y: storm.bankPt().y - R };
  b.sfx('gmxc_meteor', 1, target.x, 0.85);
  yield* cast.wait(26, (i, k) => {
    const u = k ** 1.7;
    ball.r = R * (0.75 + 0.25 * k);
    ball.x = pbLmLerp(top.x, target.x, u);
    ball.y = pbLmLerp(top.y, target.y - target.bodyH * 0.55, u);
    const long = Math.hypot(target.x - top.x, target.y - top.y);
    ball.flow = { x: (top.x - target.x) / long, y: (top.y - target.y) / long };
    ball.face = 1;
    embers(3);
    b.shakeAdd(0.02 + 0.04 * k);
  });
  // It bores in,
  b.sfx('gmxe_wf_torrent', 0.9, target.x, 0.95);
  yield* cast.wait(40, (i, k) => {
    if (i % 13 === 1)
      cast.part(0.1, {
        fx: 'fire',
        sounds: [
          ['gmxe_wf_tick', 0.9, 1],
          ['tmvepic_sub', 0.55, 1.1],
        ],
        squash: [1.2, 0.78],
      });
    ball.x = target.x + Math.sin(i * 1.9) * 1.6 * s;
    ball.y = target.y - target.bodyH * (0.55 - 0.1 * k);
    ball.r = R * (1 + 0.16 * k ** 3 + 0.03 * Math.sin(i));
    embers(2);
    b.shakeAdd(0.03 + 0.05 * k);
  });
  // and bursts.
  ball.r = 0;
  b.flash([255, 224, 160], 0.35, 8);
  cast.last(0.7, {
    fx: 'fire',
    C,
    sounds: [
      ['gmxc_flare_hit', 1, 0.85],
      ['explosion', 0.8, 0.8],
    ],
  });
  pbGxBlaze(cast, target.x, target.y, R);
  b.decals.scorch(target.x, target.y + 2, 38 * s);
  yield* cast.wait(26);
}

/** Cinderace leaps and kicks the ball: it shoots up out of the picture, trailing fire. */
function* pbGxKickUp(cast, ball, side, embers) {
  const { b, user, storm, s, kit } = cast,
    from = { x: ball.x, y: ball.y };
  yield* cast.wait(6, (i) => {
    kit.pose(user, 'Strike', Math.min(3, i >> 1));
    user.sy = 0.92;
  });
  b.sfx('gmxc_punch', 1, user.x, 0.9);
  b.sfx('tmvepic_whoosh', 1, user.x, 0.9);
  b.punch(0.3);
  b.shakeAdd(0.6);
  kit.release(b, user, {
    ang: -Math.PI / 2,
    at: from,
    radial: true,
    C: PB_GX_COLORS.fire,
    s,
    lines: 12,
    len: 46,
    sfx: false,
    stretch: 1.06,
  });
  yield* cast.wait(22, (i, k) => {
    kit.pose(user, 'Strike', 4 + Math.min(4, i >> 2));
    ball.y = pbLmLerp(from.y, storm.bankPt().y - 120 * s, k ** 1.3);
    ball.x = from.x + side * 26 * s * k;
    ball.flow = { x: 0, y: 1 };
    ball.r = 15 * s * (1 - 0.3 * k);
    embers(2);
    [storm.sky, storm.bank, storm.bankA] = [0.8, 1 - (1 - k) ** 3, Math.min(0.85, i / 10)];
  });
  user.play('Idle', { loop: true });
}

/** Fire standing up from the ground where something burst, dying down over a second. */
function pbGxBlaze({ b }, x, y, r) {
  b.visual({
    ...{ layer: 'top', owner: 'arena', life: 52 },
    draw(ctx, t, age) {
      const R = r * (0.6 + 0.4 * Math.min(1, age / 7));
      pbGxFire(ctx, x, y - R * 0.7, R, t, PB_FIRE_UP, { out: pbGxClamp((age - 14) / 36), tall: 1.25, reach: 3.6 });
    },
  });
}

/** A boulder of Coalossal's, glowing in its cracks by `heat`. */
function pbGxBoulder(ctx, kit, x, y, r, turn, seed, heat, alpha) {
  kit.glow(ctx, x, y, r * 3, [255, 110, 30], 0.4 * heat * alpha);
  kit.stone(ctx, x, y, r, turn, alpha, seed, ['#140a08', '#33211c', '#5a3e34', '#86604e', '#c89a74'], 0);
  if (heat <= 0.05) return;
  ctx.save();
  Object.assign(ctx, { globalAlpha: alpha * heat, lineCap: 'round' });
  for (const [color, wide] of [
    ['#ff6a12', 0.26],
    ['#ffe27a', 0.11],
  ]) {
    Object.assign(ctx, { strokeStyle: color, lineWidth: Math.max(0.8, r * wide) });
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = turn + i * 2.1 + pbGxHash(seed, i) * 0.8,
        [cos, sin] = [Math.cos(a), Math.sin(a)];
      ctx.moveTo(x + cos * r * 0.1, y + sin * r * 0.1);
      ctx.lineTo(x + cos * r * 0.55 - sin * r * 0.2, y + sin * r * 0.45 + cos * r * 0.16);
      ctx.lineTo(x + cos * r * 1.05, y + sin * r * 0.7);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function* pbGxVolcalith(cast) {
  const { b, user, target, s, rng, kit, at, storm } = cast,
    C = PB_GX_COLORS.fire;
  // It erupts: rocks and embers shoot up out of its back.
  b.sfx('gmxa_vl_erupt', 1, user.x, 0.85);
  b.sfx('lg13r3d_rock_erupt', 0.9, user.x, 0.9);
  const thrown = Array.from({ length: 9 }, (_, i) => ({
    t0: 2 + i * 2.4,
    dx: rng.range(-16, 16) * s,
    r: rng.range(5, 8) * s,
    seed: i * 17 + 3,
  }));
  let clock = 0;
  cast.add({
    layer: 'top',
    draw(ctx) {
      const from = at(),
        top = storm.bankPt().y - 30 * s;
      for (const { t0, dx, r, seed } of thrown) {
        const u = (clock - t0) / 15;
        if (u > 0 && u < 1)
          pbGxBoulder(ctx, kit, from.x + dx * u, pbLmLerp(from.y, top, 1 - (1 - u) ** 1.6), r, clock * 0.2 + seed, seed, 1, 1);
      }
    },
  });
  const course = pbGxLaunch(cast, 'Double', C);
  for (let step = course.next(); !step.done; step = course.next()) {
    clock++;
    const from = at();
    for (let i = 0; i < 2; i++)
      b.fx.add({
        ...{ x: from.x + rng.range(-8, 8) * s, y: user.y, z: user.y - from.y, vx: rng.range(-1.6, 1.6), vz: rng.range(2.4, 5), grav: 0.12 },
        ...{ life: rng.int(22, 40), size: rng.range(1.6, 3) * s, size1: 0.5, stops: PB_FIRE_EMBERS, shape: 'px', add: true, layer: 'top' },
      });
    yield step.value;
  }
  // They come down, three of them on the foe.
  const reach = target.radius + 20 * s,
    ringed = Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2 + 0.3;
      return {
        x: target.x + Math.cos(a) * reach,
        y: target.y + Math.sin(a) * reach * 0.46 + 2,
        size: rng.range(6.5, 9) * s,
        at: 14 + ((i * 7) % 10) * 5,
        fall: 15,
        seed: i * 31 + 5,
      };
    }),
    onIt = [22, 42, 62].map((when, i) => ({
      x: target.x + (i - 1) * 5 * s,
      y: target.y + 4,
      size: 11 * s,
      at: when,
      fall: 15,
      seed: i * 7 + 60,
      breaks: true,
    }));
  let heat = 0.55;
  const rain = pbGxFall(
    cast,
    [...ringed, ...onIt].map((it, n) => ({ ...it, n, from: { x: (it.x < target.x ? -1 : 1) * 26 * s, y: 0 } })),
    (ctx, x, y, { size, seed, breaks }, age, t, alpha) => {
      if (breaks && age >= 0) return;
      pbGxBoulder(
        ctx,
        kit,
        x,
        y - size * (age < 0 ? 0.8 : 0.45) - (breaks ? target.bodyH * 0.4 : 0),
        size,
        age < 0 ? age * 0.25 + seed : (seed % 5) - 2.5,
        seed,
        age < 0 ? 1 : heat * (0.8 + 0.2 * Math.sin(t * 0.16 + seed)),
        alpha,
      );
    },
    ({ x, y, breaks, size }) => {
      b.shakeAdd(breaks ? 0.6 : 0.25);
      b.sfx(breaks ? 'gmxc_rock_hit' : 'm8ti_rock_land', breaks ? 0.9 : 0.6, x, rng.range(0.8, 1));
      kit.rubble(b, x, y, breaks ? 8 : 3, kit.rockColors(b), 1.1 * s, { up: 2, life: 60 });
      pbGxSparks(cast, x, y, breaks ? 14 : 5, C, { speed: 2.6, up: 3, z: size });
      if (breaks) cast.part(0.1, { fx: 'rock', sounds: [['tmvepic_sub', 0.6, 1]], squash: [1.16, 0.84] });
      else b.decals.crack(x, y, 12 * s, rng.range(0, 6));
    },
  );
  yield* cast.wait(72, () => (rain.step(), clock++));
  b.sfx('tmvepic_suck', 0.8, target.x, 0.85);
  yield* cast.wait(20, (i, k) => {
    rain.step();
    heat = 0.55 + 0.45 * k;
    b.shakeAdd(0.02 + 0.06 * k);
  });
  b.flash([255, 200, 120], 0.3, 8);
  cast.last(0.7, {
    fx: 'rock',
    C,
    sounds: [
      ['gmxa_vl_erupt', 0.9, 1],
      ['dbvb_rock_burst', 0.9, 0.85],
    ],
  });
  kit.rubble(b, target.x, target.y, 14, kit.rockColors(b), 1.6 * s, { up: 3.2, life: 80 });
  pbGxBlaze(cast, target.x, target.y, Math.max(18 * s, target.radius * 0.8));
  b.decals.crater(target.x, target.y + 2, 15 * s);
  yield* cast.wait(26, () => (rain.step(), (heat = Math.max(0.5, heat - 0.02))));
  rain.leave(260); // they go on glowing round it while they hurt
}

/** A drop of juice as it falls, point up. */
function pbGxDrop(ctx, x, y, r, C, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  for (const [color, k] of [
    [C[0], 1.18],
    [C[2], 1],
  ]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - r * 2.4 * k);
    ctx.quadraticCurveTo(x + r * 1.1 * k, y - r * 0.4, x + r * k, y);
    ctx.arc(x, y, r * k, 0, Math.PI);
    ctx.quadraticCurveTo(x - r * 1.1 * k, y - r * 0.4, x, y - r * 2.4 * k);
    ctx.fill();
  }
  pbGxOval(ctx, x - r * 0.32, y - r * 0.2, r * 0.28, r * 0.42, C[4]);
  ctx.restore();
}

/** A jet of juice from its mouth up into the clouds, thickest in the middle; `k` 0..1 how far it has got, `a` how much of it there is. */
function pbGxJuiceJet(ctx, from, to, k, a, wide, C, t) {
  const points = Array.from({ length: 13 }, (_, i) => {
    const u = (i / 12) * k;
    return {
      x: pbLmLerp(from.x, to.x, u) + Math.sin(u * 9 - t * 0.4) * 2.5 * u,
      y: pbLmLerp(from.y, to.y, u) - Math.sin(u * Math.PI) * 20,
    };
  });
  pbWaterStream(ctx, points, (u) => wide * (0.5 + 0.7 * u), C, a, t);
}

/** It spits its juice at the clouds: the launch of the two that share a sprite. */
function* pbGxSpit(cast, C, sound) {
  const { b, user, at, storm, s } = cast;
  let clock = 0;
  const jet = cast.add({
    layer: 'top',
    draw: (ctx, t) =>
      clock > 1 &&
      pbGxJuiceJet(
        ctx,
        at(),
        { x: storm.bankPt().x, y: storm.bankPt().y },
        Math.min(1, clock / 14),
        pbGxClamp((34 - clock) / 8),
        4.2 * s,
        C,
        t,
      ),
  });
  b.sfx(sound, 0.9, user.x, 0.9);
  const course = pbGxLaunch(cast, 'Shoot', C);
  for (let step = course.next(); !step.done; step = course.next()) {
    clock++;
    yield step.value;
  }
  jet.dead = true;
}

function* pbGxTartness(cast) {
  const { b, target, s, kit, rng } = cast,
    C = PB_GX_COLORS.acid,
    green = ['#1c3a04', '#4a8a10', '#8ac828', '#d0f078', '#fcffe8'];
  yield* pbGxSpit(cast, C, 'gmxa_oo_spray');
  const pool = { r: 0, a: 0.9 };
  b.visual({
    ...{ layer: 'ground', owner: 'arena', life: 330 },
    draw: (ctx, t, age) => pool.r > 2 && pbWaterPool(ctx, target.x, target.y + 2, pool.r, pool.a * pbGxClamp((330 - age) / 70), C, t, 3),
  });
  const drops = pbGxSpots(cast, 26, { from: 8, to: 62, reach: 34 * s, size: [2.4 * s, 4 * s], fall: 14 }),
    apples = pbGxSpots(cast, 5, { from: 18, to: 56, reach: 20 * s, size: [7 * s, 8.5 * s], fall: 16 }).map((it) => ({
      ...it,
      apple: true,
    }));
  const rain = pbGxFall(
    cast,
    [...drops, ...apples],
    (ctx, x, y, { size, seed, apple }, age, t, alpha) => {
      if (age >= 0) return;
      if (apple) kit.fruit(ctx, x, y - size, size, green, alpha, Math.sin(t * 0.2 + seed) * 0.5);
      else pbGxDrop(ctx, x, y - size, size, C, alpha);
    },
    ({ x, y, apple, size }) => {
      pbGxSparks(cast, x, y, apple ? 14 : 5, C, { speed: apple ? 3 : 1.6, up: apple ? 3.2 : 2 });
      pool.r = Math.min(target.radius + 16 * s, pool.r + (apple ? 5 : 1.6) * s);
      if (apple || size > 3.4 * s) b.sfx(apple ? 'gmxc_splat' : 'gmxd_fizz', apple ? 0.8 : 0.3, x, rng.range(0.9, 1.15));
    },
  );
  yield* cast.wait(66, (i) => {
    rain.step();
    if ([20, 40, 60].includes(i))
      cast.part(0.1, {
        fx: 'grass',
        sounds: [
          ['gmxd_fizz', 0.8, 1],
          ['tmvepic_sub', 0.5, 1.2],
        ],
        squash: [1.12, 0.88],
      });
  });
  const size = Math.max(target.bodyH * 0.5, 24 * s);
  b.sfx('gmxc_berry_giant', 0.9, target.x, 0.95);
  const last = pbGxFall(cast, [{ x: target.x, y: target.y + 3, size, at: 25, fall: 23 }], (ctx, x, y, it, age, t) => {
    if (age < 0) kit.fruit(ctx, x, y - size, size, green, 1, age * 0.02);
  });
  yield* cast.wait(25, () => (last.step(), rain.step()));
  cast.last(0.7, {
    fx: 'grass',
    C,
    sounds: [
      ['gmxc_splat', 1, 0.75],
      ['gmxd_fizz', 1, 0.8],
    ],
  });
  pbGxCrown(cast, target.x, target.y, size * 1.5, C);
  pool.r = target.radius + 26 * s;
  yield* cast.wait(26);
}

/** A crown thrown up where something burst in juice or cream: a thin wall of it that rises, leans out and sinks back, drops flung off its waves. */
function pbGxCrown({ b, s, rng, kit }, x, y, size, C) {
  const far = s / 1.7,
    waves = 9,
    turn = rng.range(0, 6),
    highs = Array.from({ length: waves }, () => rng.range(0.7, 1.15)),
    life = 34;
  for (const front of [false, true])
    b.visual({
      ...{ layer: front ? 'top' : 'depth', owner: 'arena', life, y: () => y - 8 },
      draw(ctx, t, age) {
        const u = pbGxClamp(age / 30),
          foot = size * (0.42 + 0.34 * u),
          lip = foot + size * 0.5 * u,
          rise = size * 0.95 * Math.sin(Math.min(1, 0.12 + u * 0.95) * Math.PI);
        pbGxCrownWall(ctx, { x, y, foot, lip, rise, turn, highs, front }, C, pbGxClamp((life - age) / 8));
      },
    });
  for (let i = 0; i < waves; i++) {
    const a = ((i + 0.5) / waves) * Math.PI * 2 - turn / waves,
      r = size * rng.range(0.075, 0.12),
      out = size * rng.range(0.028, 0.045),
      up = size * (0.085 + 0.03 * highs[i]);
    b.visual({
      ...{ layer: Math.sin(a) > 0 ? 'top' : 'depth', owner: 'arena', life, y: () => y - 7 },
      draw(ctx, t, age) {
        const at = age - 7,
          z = size * 0.62 + up * at - size * 0.0052 * at * at;
        if (at < 0 || z < 0) return;
        const d = size * 0.6 + out * at;
        pbGxPuffs(ctx, [{ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.46 - z, r }], C, pbGxClamp((life - age) / 6), kit.disc);
      },
    });
  }
  for (let i = 0; i < 30; i++) {
    const a = rng.range(0, Math.PI * 2),
      v = rng.range(1, 3.6) * far;
    b.fx.add({
      ...{ x, y, z: size * 0.4, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.5, vz: rng.range(1.5, 4.5) * far, grav: 0.17 * far },
      ...{ life: rng.int(24, 40), size: rng.range(2, 3.8) * s, size1: 1, stops: pbGxFlat(C), shape: 'px', layer: 'top' },
    });
  }
}
/** One half of a splash crown's wall, the far one darker: its foot and its lip are flat rings, its lip goes up and down in waves. */
function pbGxCrownWall(ctx, { x, y, foot, lip, rise, turn, highs, front }, C, alpha) {
  const steps = 48,
    many = highs.length,
    from = front ? 0 : Math.PI,
    // a point of the wall: a how far round, v how far up (0 the foot, 1 the lip)
    at = (a, v) => {
      const place = ((a * many + turn) / (Math.PI * 2) + many * 2) % many,
        wave = 0.5 - 0.5 * Math.cos((place % 1) * Math.PI * 2),
        high = rise * (0.5 + 0.5 * wave * highs[Math.floor(place)]),
        r = foot + (lip - foot) * v ** 1.7;
      return [x + Math.cos(a) * r, y + Math.sin(a) * r * 0.46 - high * v];
    },
    band = (low, top, color) => {
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) ctx.lineTo(...at(from + (i / steps) * Math.PI, top));
      for (let i = steps; i >= 0; i--) ctx.lineTo(...at(from + (i / steps) * Math.PI, low));
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    };
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineJoin = 'round';
  band(0, 1, C[front ? 2 : 1]);
  ctx.strokeStyle = C[0];
  ctx.lineWidth = Math.max(1.5, foot * 0.035);
  ctx.stroke();
  band(0, 0.3, C[front ? 1 : 0]);
  band(0.74, 0.97, C[front ? 3 : 2]);
  front && band(0.88, 0.96, C[4]);
  ctx.restore();
}
/** Drops of a solid colour that only fade at the end. */
const pbGxFlat = (C) => {
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return [[0, rgb(C[3]), 1], [0.6, rgb(C[2]), 1], [1, rgb(C[1]), 0]]; // prettier-ignore
};

function* pbGxSweetness(cast) {
  const { b, user, target, s, kit, rng } = cast,
    C = PB_GX_COLORS.syrup;
  yield* pbGxSpit(cast, C, 'gmxa_oo_well');
  // A candied apple comes down,
  const size = Math.max(target.bodyH * 0.52, 26 * s);
  b.sfx('gmxc_berry_giant', 0.9, target.x, 0.8);
  const apple = pbGxFall(cast, [{ x: target.x, y: target.y + 3, size, at: 24, fall: 23 }], (ctx, x, y, it, age) => {
    if (age >= 0) return;
    kit.glow(ctx, x, y - size, size * 1.9, [255, 200, 90], 0.4);
    kit.fruit(ctx, x, y - size, size, PB_GX_COLORS.apple, 1, 0);
    pbGxGlaze(ctx, x, y - size, size, C);
  });
  yield* cast.wait(24, () => apple.step());
  b.sfx('gmxc_splat', 1, target.x, 0.8);
  cast.part(0.12, { fx: 'grass', squash: [1.25, 0.72] });
  pbGxCrown(cast, target.x, target.y, size * 1.1, C);
  // its syrup swallows the foe and swells,
  const blob = { k: 0, swell: 0 },
    dome = () => ({
      w: (target.radius + 15 * s) * blob.k * (1 + 0.16 * blob.swell),
      h: (target.bodyH * 1.2 + 12 * s) * blob.k * (1 + 0.12 * blob.swell),
    });
  cast.add({ layer: 'top', draw: (ctx, t) => blob.k > 0.05 && pbGxSyrupDome(ctx, target.x, target.y + 4, dome(), C, t) });
  yield* cast.wait(52, (i, k) => {
    blob.k = 1 - (1 - Math.min(1, i / 16)) ** 3;
    blob.swell = k ** 3 + 0.18 * Math.sin(i * 0.5);
    if (i % 9 === 0) b.sfx('gmxa_oo_bubble', 0.6, target.x, rng.range(0.8, 1.1));
    if (i === 20 || i === 38)
      cast.part(0.09, {
        fx: 'grass',
        sounds: [
          ['gmxb_pop', 0.7, 0.8],
          ['tmvepic_sub', 0.5, 1.2],
        ],
        squash: [0.86, 1.12],
      });
  });
  // and bursts.
  blob.k = 0;
  cast.last(0.7, {
    fx: 'grass',
    C,
    sounds: [
      ['gmxc_splat', 1, 0.7],
      ['gmxb_splash_hit', 0.8, 0.85],
    ],
  });
  pbGxCrown(cast, target.x, target.y, size * 1.9, C);
  b.visual({
    ...{ layer: 'ground', owner: 'arena', life: 240 },
    draw: (ctx, t, age) =>
      pbWaterPool(ctx, target.x, target.y + 2, (target.radius + 28 * s) * Math.min(1, age / 9), 0.9 * pbGxClamp((240 - age) / 60), C, t, 8),
  });
  pbGxBlessing(cast, user, C);
  yield* cast.wait(26);
}

/** The syrup run down over an apple of radius r. */
function pbGxGlaze(ctx, x, y, r, C) {
  for (const [color, grow, dy] of [
    [C[0], 1.07, 0.6],
    [C[2], 1, 0],
  ]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.98 * grow, y - r * 0.12 + dy);
    ctx.quadraticCurveTo(x - r * 0.9, y - r * 0.98 * grow, x, y - r * 0.92 * grow);
    ctx.quadraticCurveTo(x + r * 0.9, y - r * 0.98 * grow, x + r * 0.98 * grow, y - r * 0.12 + dy);
    const runs = [0.28, -0.1, 0.42, 0, 0.3, -0.14];
    runs.forEach((low, i) => {
      const from = x + r * (0.98 - i * 0.327) * grow,
        to = x + r * (0.98 - (i + 1) * 0.327) * grow;
      ctx.quadraticCurveTo((from + to) / 2, y + r * (low + 0.18) * grow + dy, to, y - r * 0.08 + dy);
    });
    ctx.closePath();
    ctx.fill();
  }
  pbGxOval(ctx, x - r * 0.42, y - r * 0.56, r * 0.26, r * 0.1, C[4], -0.5);
}

/** A dome of syrup standing on the ground at (x, y), what is in it showing through; bubbles rise in it. */
function pbGxSyrupDome(ctx, x, y, { w, h }, C, t) {
  const outline = (k) => {
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const a = Math.PI + (i / 40) * Math.PI,
        wob = 1 + 0.025 * Math.sin(a * 5 + t * 0.16) + 0.02 * Math.sin(a * 3 - t * 0.11);
      ctx.lineTo(x + Math.cos(a) * w * k * wob, y + Math.sin(a) * h * k * wob);
    }
    ctx.ellipse(x, y, w * k, w * 0.3 * k, 0, 0, Math.PI);
    ctx.closePath();
  };
  ctx.save();
  for (const [color, k, alpha] of [
    [C[1], 1.03, 0.9],
    [C[2], 0.98, 0.62],
    [C[3], 0.72, 0.28],
  ]) {
    Object.assign(ctx, { fillStyle: color, globalAlpha: alpha });
    outline(k);
    ctx.fill();
  }
  for (let i = 0; i < 9; i++) {
    const clock = t / 46 + pbGxHash(i, 2),
      up = clock % 1,
      bx = x + (pbGxHash(i, 7 + Math.floor(clock)) - 0.5) * w * 1.3 * (1 - up * 0.5),
      r = w * (0.04 + 0.05 * pbGxHash(i, 4)) * Math.min(1, up * 4);
    Object.assign(ctx, { globalAlpha: 0.8 * Math.min(1, 4 * (1 - up)), strokeStyle: C[4], lineWidth: 1 });
    ctx.beginPath();
    ctx.arc(bx, y - h * 0.86 * up, Math.max(0.5, r), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 0.85;
  pbGxOval(ctx, x - w * 0.48, y - h * 0.68, w * 0.16, h * 0.07, C[4], -0.7);
  pbGxOval(ctx, x - w * 0.68, y - h * 0.42, w * 0.05, h * 0.07, C[4], -0.2);
  ctx.restore();
}

/** What does its own side good comes down on it as glitter. */
function pbGxBlessing({ b, s, kit, rng }, user, C) {
  b.sfx('nl56d_wh_heal', 0.7, user.x, 1.1);
  for (const f of b.fighters.filter((f) => f && f.side === user.side && !f.fainted && !f.hidden))
    b.visual({
      ...{ layer: 'top', owner: 'arena', life: 70 },
      update(age) {
        if (age % 2 === 0 && age < 50)
          b.fx.add({
            ...{
              x: f.x + rng.range(-1, 1) * f.radius,
              y: f.y,
              z: f.bodyH * rng.range(0.9, 1.5),
              vz: -rng.range(0.5, 1.2),
              vx: rng.range(-0.2, 0.2),
            },
            ...{
              life: rng.int(24, 40),
              size: rng.range(1.6, 3) * s,
              size1: 0.4,
              stops: kit.stopsOf(C),
              shape: 'star',
              add: true,
              layer: 'top',
            },
          });
        return false;
      },
      draw: (ctx, t, age) =>
        kit.glow(ctx, f.x, f.y - f.z - f.bodyH * 0.5, f.bodyH * 1.1, kit.rgbOf(C[3]), 0.4 * Math.sin((Math.min(age, 70) / 70) * Math.PI)),
    });
}

/** A five-pointed star of sugar. */
function pbGxSugarStar(ctx, x, y, r, turn, C, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  for (const [color, k] of [
    [C[0], 1.2],
    [C[2], 1],
    [C[4], 0.45],
  ]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = turn - Math.PI / 2 + (i * Math.PI) / 5,
        far = r * k * (i % 2 ? 0.55 : 1);
      ctx.lineTo(x + Math.cos(a) * far, y + Math.sin(a) * far);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** A strawberry, point down. */
function pbGxStrawberry(ctx, x, y, r, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  for (const [color, k] of [
    ['#5a0618', 1.12],
    ['#e02848', 1],
  ]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y + r * 1.15 * k);
    ctx.bezierCurveTo(x - r * 1.25 * k, y + r * 0.2, x - r * 1.05 * k, y - r * 0.85 * k, x, y - r * 0.7 * k);
    ctx.bezierCurveTo(x + r * 1.05 * k, y - r * 0.85 * k, x + r * 1.25 * k, y + r * 0.2, x, y + r * 1.15 * k);
    ctx.fill();
  }
  pbGxOval(ctx, x - r * 0.38, y - r * 0.22, r * 0.24, r * 0.34, '#ff8a98', 0.4);
  ctx.fillStyle = '#ffe9a8';
  for (const [dx, dy] of [[-0.45, 0.2], [0.1, -0.1], [0.5, 0.05], [0, 0.45], [0.3, 0.55]]) ctx.fillRect(Math.round(x + dx * r), Math.round(y + dy * r), 1, 1); // prettier-ignore
  for (let i = -2; i <= 2; i++) pbGxOval(ctx, x + i * r * 0.26, y - r * 0.74, r * 0.24, r * 0.1, i % 2 ? '#2a8a34' : '#4cc054', i * 0.5);
  ctx.restore();
}

/** A tier of the cake, its foot at y: sponge, a band of colour, and cream piped round its upper edge. */
function pbGxTier(ctx, disc, x, y, { w, h, body, band }, alpha) {
  const flat = 0.34,
    side = (color, from, to, grow = 0) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(x, y - to, w + grow, (w + grow) * flat, 0, Math.PI, 0);
      ctx.ellipse(x, y - from, w + grow, (w + grow) * flat, 0, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
    };
  ctx.save();
  ctx.globalAlpha = alpha;
  side('#5a2438', -1, h + 1, 1.4);
  side(body[0], 0, h);
  side(body[1], h * 0.12, h);
  side(band, h * 0.32, h * 0.56);
  pbGxOval(ctx, x, y - h, w, w * flat, PB_GX_COLORS.cream[2]);
  pbGxOval(ctx, x, y - h - 0.5, w * 0.86, w * flat * 0.8, PB_GX_COLORS.cream[3]);
  ctx.restore();
  const piped = [];
  const many = Math.max(9, Math.round(w / 3.2));
  for (let i = 0; i <= many; i++) {
    const a = (i / many) * Math.PI; // the front half of its edge
    piped.push({ x: x + Math.cos(a) * w, y: y - h + Math.sin(a) * w * flat + (i % 2) * h * 0.1, r: Math.max(1.8, h * 0.19) });
  }
  pbGxPuffs(ctx, piped, PB_GX_COLORS.cream, alpha, disc);
}

function* pbGxFinale(cast) {
  const { b, user, target, s, kit } = cast,
    C = PB_GX_COLORS.pink;
  yield* pbGxLaunch(cast, 'Hop', C);
  const w = target.radius + 17 * s,
    h = Math.max(14 * s, target.bodyH * 0.42),
    tiers = [
      { w, h, body: ['#e8a83c', '#ffd868'], band: '#fff0b4' },
      { w: w * 0.76, h, body: ['#e0709c', '#ff9cc0'], band: '#ffe0ec' },
      { w: w * 0.52, h, body: ['#6cb8dc', '#a4e0f4'], band: '#ffffff' },
    ];
  const cake = pbGxFall(
    cast,
    tiers.map((tier, n) => ({ ...tier, n, x: target.x, y: target.y + 5 + n * 0.1, size: tier.w, at: 16 + n * 18, fall: 15 })),
    (ctx, x, y, tier, age) => {
      const land = age >= 0 && age < 8 ? Math.sin((age / 8) * Math.PI) * 0.14 : 0;
      pbGxTier(ctx, kit.disc, x, y - tier.n * h, { ...tier, w: tier.w * (1 + land), h: tier.h * (1 - land) }, 1);
    },
    ({ n }) => {
      b.sfx('gmxc_splat', 0.8, target.x, 1 + n * 0.12);
      cast.part(0.1, {
        fx: 'fairy',
        sounds: [
          ['gmxb_pop', 0.8, 0.9 + n * 0.15],
          ['tmvepic_sub', 0.55, 1.1],
        ],
        squash: [1.18, 0.82],
      });
      pbGxSparks(cast, target.x, target.y, 12, PB_GX_COLORS.cream, { speed: 3, up: 2.4 });
    },
  );
  yield* cast.wait(56, () => cake.step());
  // The strawberry on top, and stars of sugar round it.
  const berry = pbGxFall(cast, [{ x: target.x, y: target.y + 6, size: 8 * s, at: 15, fall: 14 }], (ctx, x, y, { size }, age, t) => {
    pbGxStrawberry(ctx, x, y - h * 3 - size * 1.1, size);
    if (age < 0) return;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + t * 0.05;
      const near = Math.min(1, age / 8);
      pbGxSugarStar(
        ctx,
        x + Math.cos(a) * w * 1.15 * near,
        y - h * 1.7 + Math.sin(a) * h * 1.1 * near,
        3.4 * s,
        t * 0.06 + i,
        i % 2 ? C : PB_GX_COLORS.gold,
      );
    }
  });
  b.sfx('gmxd_star_whistle', 0.8, target.x, 1.1);
  yield* cast.wait(34, (i, k) => {
    berry.step();
    if (i === 15) b.sfx('gmxb_pop', 0.9, target.x, 1.2);
    if (i > 16) b.shakeAdd(0.04 * k);
  });
  cake.leave(1);
  berry.leave(1);
  cast.last(0.7, {
    fx: 'fairy',
    C,
    sounds: [
      ['gmxd_starfall_hit', 1, 0.9],
      ['gmxc_splat', 0.9, 0.8],
    ],
  });
  pbGxCrown(cast, target.x, target.y, h * 2.4, PB_GX_COLORS.cream);
  pbGxConfetti(cast, target.x, target.y - h * 1.6, 26);
  pbGxBlessing(cast, user, C);
  pbGxHearts(b, user, 60);
  yield* cast.wait(26);
}

/** Stars and hearts of sugar flying out of the burst cake, turning as they fall. */
function pbGxConfetti({ b, s, rng }, x, y, many) {
  const far = s / 1.7;
  const bits = Array.from({ length: many }, (_, i) => {
    const a = rng.range(0, Math.PI * 2);
    return {
      x,
      y,
      vx: Math.cos(a) * rng.range(1, 4) * far,
      vy: (Math.sin(a) * rng.range(1, 3) - 1.6) * far,
      turn: a,
      r: rng.range(2.6, 4.6) * s,
      heart: i % 3 === 0,
      gold: i % 2 === 0,
    };
  });
  b.visual({
    ...{ layer: 'top', owner: 'arena', life: 60 },
    update() {
      for (const it of bits) {
        it.x += it.vx;
        it.y += it.vy;
        it.vx *= 0.96;
        it.vy = it.vy * 0.96 + 0.09;
        it.turn += 0.1;
      }
      return false;
    },
    draw(ctx, t, age) {
      const alpha = pbGxClamp((60 - age) / 18);
      for (const it of bits)
        if (it.heart) pbGxHeart(ctx, it.x, it.y, it.r * 1.1, PB_GX_COLORS.pink, alpha);
        else pbGxSugarStar(ctx, it.x, it.y, it.r, it.turn, it.gold ? PB_GX_COLORS.gold : PB_GX_COLORS.pink, alpha);
    },
  });
}
