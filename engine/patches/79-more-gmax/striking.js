// Engine patch 79-more-gmax: the G-Max Moves that strike across the arena or up out of the ground (their course: prelude.js, pbGxCast).
//
//   G-Max Volt Crash   Pikachu: its tail shoots lightning into the storm, which strikes all round the foe; then a tail of light crashes down.
//   G-Max Hydrosnipe   Inteleon: it takes aim, three needles of water go through the foe, then a shot at Mach 7 and the wall of water behind it.
//   G-Max Wind Rage    Corviknight: the eight blade birds of its armour circle the foe, cut through it one by one, then all at once.
//   G-Max Drum Solo    Rillaboom: with every beat of its drums roots break out round the foe, with the last a whole tree.
//   G-Max Steelsurge   Copperajah: it slams down its trunk; steel spikes run through the ground to the foe and close over it.
//   G-Max Meltdown     Melmetal: molten metal pours down on the foe, and a hex nut like those of its body comes down round it.

const PB_GX_METALS = {
  volt: ['#5a3a00', '#d89000', '#ffd21e', '#fff07a', '#fffff0'],
  shot: ['#0a2450', '#1a62b8', '#3ca8f0', '#a8e4ff', '#ffffff'],
  blade: ['#140c1e', '#3a1c4a', '#c81440', '#ff5a78', '#ffe6ea'],
  wind: ['#3a5a7c', '#7aa8cc', '#b4d8f0', '#e2f4ff', '#ffffff'],
  wood: ['#24140a', '#553417', '#835428', '#b6844a', '#e8c890'],
  leaf: ['#12300a', '#2c6a1c', '#58a832', '#a0dc60', '#f0ffd0'],
  crown: ['#12300a', '#2a641a', '#3c8626', '#52a030', '#82c84a'],
  steel: ['#10181e', '#46545e', '#808f9a', '#bccad0', '#f6ffff'],
  polished: ['#12181e', '#55606c', '#939faa', '#dbe2e7', '#ffffff'],
  molten: ['#4a1204', '#d0480a', '#ff9620', '#ffd870', '#fffbe0'],
};

/** The middle of the foe, on screen. */
const pbGxMiddle = ({ target }) => ({ x: target.x, y: target.y - target.z - target.bodyH * 0.5 });

/** Lightning of a move: strike(from, to, wide) adds a bolt, which crackles and goes out; its owner counts `clock` on. */
function pbGxLightning(cast, C, halo, rgb) {
  const { s, kit, rng } = cast,
    sky = { clock: 0, bolts: [] };
  sky.strike = (from, to, wide, lasts = 11) => sky.bolts.push({ from, to, wide, lasts, at: sky.clock, seed: rng.int(0, 999) });
  cast.add({
    layer: 'top',
    draw(ctx) {
      for (const { from, to, wide, lasts, at, seed } of sky.bolts) {
        const u = (sky.clock - at) / lasts;
        if (u < 0 || u > 1) continue;
        const alpha = u < 0.45 ? 1 : 1 - (u - 0.45) / 0.6;
        kit.glow(ctx, to.x, to.y - 5, 15 * wide, rgb, 0.55 * alpha);
        pbGxBolt(ctx, kit.ribbon, from.x, from.y, to.x, to.y, wide * s, C, alpha, seed + ((sky.clock - at) >> 1) * 7, halo);
      }
    },
  });
  return sky;
}

/** Pikachu's tail as a thing of light, `size` px tall, its tip at (x, y). */
function pbGxTail(ctx, x, y, size, C, alpha) {
  const zigzag = [[-0.3, -1], [0.3, -1], [0.2, -0.62], [0.42, -0.62], [0.12, -0.26], [0.27, -0.26], [0, 0], [0.04, -0.17], [-0.12, -0.17], [0.02, -0.5], [-0.2, -0.5]]; // prettier-ignore
  ctx.save();
  Object.assign(ctx, { globalAlpha: alpha, lineJoin: 'round' });
  const path = (k) => {
    ctx.beginPath();
    for (const [dx, dy] of zigzag) ctx.lineTo(x + dx * size * k, y + (dy * k - (1 - k) * 0.48) * size);
    ctx.closePath();
  };
  for (const [wide, color] of [
    [0.13, 'rgba(255,190,30,0.35)'],
    [0.07, C[1]],
    [0.035, C[2]],
  ]) {
    Object.assign(ctx, { strokeStyle: color, lineWidth: size * wide });
    path(1);
    ctx.stroke();
  }
  ctx.fillStyle = C[3];
  path(1);
  ctx.fill();
  ctx.fillStyle = C[4];
  path(0.8);
  ctx.fill();
  ctx.restore();
}

function* pbGxVoltCrash(cast) {
  const { b, user, target, s, kit, rng, at, storm } = cast,
    C = PB_GX_METALS.volt,
    sky = pbGxLightning(cast, C, 'rgba(255,214,60,0.35)', [255, 220, 90]),
    cloud = (dx = 0) => ({ x: target.x + dx, y: storm.bankPt().y }),
    crack = (x, vol = 0.7) => b.sfx('gmxb_thunder', vol, x, rng.range(1.05, 1.3));
  // The lightning in its tail leaps up into the clouds.
  b.sfx('dbk_elec_surge', 1, user.x, 0.8);
  yield* pbGxLaunch(cast, 'Double', C, (i) => {
    sky.clock++;
    if (i % 4 === 1) {
      sky.strike(at(), { x: at().x + rng.range(-34, 34) * s, y: storm.bankPt().y - 26 * s }, 3.4, 8);
      crack(user.x, 0.5);
    }
    if (i % 2) pbGxSparks(cast, at().x, user.y, 2, C, { speed: 1.6, up: 2, shape: 'streak', z: user.y - at().y });
  });
  const reach = target.radius + 24 * s;
  yield* cast.wait(76, (i) => {
    sky.clock++;
    const onIt = [24, 44, 64].includes(i);
    if (!onIt && i % 6 !== 2) return;
    const a = rng.range(0, Math.PI * 2),
      x = target.x + (onIt ? 0 : Math.cos(a) * reach),
      y = target.y + (onIt ? 2 : Math.sin(a) * reach * 0.5);
    sky.strike(cloud(rng.range(-40, 40) * s), { x, y }, onIt ? 5 : 3);
    crack(x);
    b.shakeAdd(onIt ? 0.6 : 0.25);
    b.decals.scorch(x, y + 1, 9 * s);
    pbGxSparks(cast, x, y, onIt ? 16 : 7, C, { speed: 2.8, up: 2.8, shape: 'streak' });
    if (!onIt) return;
    b.flash([255, 240, 150], 0.14, 4);
    cast.part(0.1, {
      fx: 'elec',
      sounds: [
        ['gmxb_zap', 0.9, 1],
        ['tmvepic_sub', 0.6, 1.1],
      ],
      squash: [0.88, 1.12],
    });
  });
  // A tail of light gathers up there, and crashes down.
  const tail = { k: 0, up: 1, a: 1 },
    size = target.bodyH * 1.2 + 46 * s;
  cast.add({
    layer: 'top',
    draw(ctx, t) {
      if (tail.k <= 0.02 || tail.a <= 0.02) return;
      const top = storm.bankPt().y + size * 0.72,
        y = pbLmLerp(target.y + 4, top, tail.up);
      kit.glow(ctx, target.x, y - size * 0.55, size * 0.9, [255, 215, 70], 0.55 * tail.k * tail.a);
      pbGxTail(ctx, target.x + Math.sin(t * 1.7) * 1.4 * tail.up, y, size * (0.5 + 0.5 * tail.k), C, tail.k * tail.a);
    },
  });
  b.sfx('dbv4m_pika_windup', 1, target.x, 0.8);
  b.sfx('tmvepic_riser', 0.8, target.x, 1.2);
  yield* cast.wait(24, (i, k) => {
    sky.clock++;
    tail.k = 1 - (1 - k) ** 2;
    if (i % 5 === 0)
      sky.strike(cloud(rng.range(-50, 50) * s), { x: target.x + rng.range(-6, 6) * s, y: storm.bankPt().y + size * 0.3 }, 2.6, 7);
    b.shakeAdd(0.05 * k);
  });
  yield* cast.wait(6, (i, k) => (sky.clock++, (tail.up = 1 - k * k)));
  b.flash([255, 244, 180], 0.4, 9);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.2; // over the ground, away from it
    sky.strike(
      { x: target.x, y: target.y },
      { x: target.x + Math.cos(a) * reach * 1.9, y: target.y + Math.sin(a) * reach * 0.85 },
      2.6,
      16,
    );
  }
  cast.last(0.7, {
    fx: 'elec',
    C,
    sounds: [
      ['dbvc_thunder', 1, 0.85],
      ['dbk_elec_crash', 1, 0.85],
    ],
  });
  b.decals.crater(target.x, target.y + 2, 16 * s);
  pbGxSparks(cast, target.x, target.y, 34, C, { speed: 5, up: 4.4, shape: 'streak' });
  yield* cast.wait(28, (i) => {
    sky.clock++;
    tail.a = Math.max(0, 1 - i / 12);
    if (i % 7 === 3)
      sky.strike({ x: target.x - 12 * s, y: target.y - rng.range(4, 26) * s }, { x: target.x + 12 * s, y: target.y - 4 }, 1.8, 6);
  });
}

/** What Inteleon sees of the foe it aims at: rings that close on it, and cross hairs. k: 0 far off, 1 on it. */
function pbGxReticle(ctx, x, y, r, k, C, t, isLocked) {
  const color = isLocked ? '#ff4a5a' : C[3];
  ctx.save();
  Object.assign(ctx, { strokeStyle: color, lineCap: 'butt', globalAlpha: Math.min(1, k * 2) });
  for (const [far, wide, dashes] of [
    [1, 1.8, 4],
    [0.62, 1.2, 0],
    [1.32, 1, 12],
  ]) {
    const R = r * far * (1 + 2.2 * (1 - k)),
      turn = t * 0.02 * (far > 1 ? -1 : 1);
    ctx.lineWidth = wide;
    ctx.setLineDash(dashes ? [((Math.PI * 2 * R) / dashes) * 0.7, ((Math.PI * 2 * R) / dashes) * 0.3] : []);
    ctx.beginPath();
    ctx.ellipse(x, y, R, R, turn, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const [dx, dy] = [[1, 0], [-1, 0], [0, 1], [0, -1]][i]; // prettier-ignore
    ctx.moveTo(x + dx * r * 0.28, y + dy * r * 0.28);
    ctx.lineTo(x + dx * r * 1.5, y + dy * r * 1.5);
  }
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x - 1), Math.round(y - 1), 2, 2);
  ctx.restore();
}

function* pbGxHydrosnipe(cast) {
  const { b, user, target, s, kit, rng } = cast,
    C = PB_GX_METALS.shot,
    at = () => pbGxSpot(user, [0.4, 0.8]), // its finger as it takes aim
    aim = { k: 0, locked: false, a: 1 },
    shots = [];
  let clock = 0;
  const middle = () => pbGxMiddle(cast);
  /** A point of the line from its finger through the foe, `u` lengths of the way to it along. */
  const along = (u, from = at(), to = middle()) => ({ x: pbLmLerp(from.x, to.x, u), y: pbLmLerp(from.y, to.y, u) });
  cast.add({
    layer: 'top',
    draw(ctx, t) {
      const to = middle();
      if (aim.k > 0.02 && aim.a > 0.02) {
        // the thread of water it aims along
        const from = at();
        kit.ribbon(ctx, [from, along(0.5), to], () => 0.8 * s, [[1.8, 'rgba(120,210,255,0.35)'], [1, C[3]]], 0.75 * aim.k * aim.a); // prettier-ignore
        kit.glow(ctx, from.x, from.y, (6 + 9 * aim.k) * s, [120, 210, 255], 0.8 * aim.a);
        if (aim.a > 0.5) pbGxReticle(ctx, to.x, to.y, target.bodyH * 0.42 + 9 * s, aim.k, C, t, aim.locked);
      }
      for (const { from, to: hit, at: when, wide, lasts } of shots) {
        const age = clock - when;
        if (age < 0 || age > lasts) continue;
        const left = 1 - age / lasts,
          far = Math.min(4, 1 + age * 1.5),
          points = Array.from({ length: 9 }, (_, i) => along((i / 8) * far, from, hit));
        kit.ribbon(ctx, points, (u) => wide * s * left * (0.55 + 0.45 * u), [[2.4, 'rgba(80,180,255,0.3)'], [1.4, C[1]], [1, C[2]], [0.62, C[3]], [0.3, '#ffffff']], Math.min(1, left * 2.2)); // prettier-ignore
        // rings where it broke through the air
        const way = Math.atan2(hit.y - from.y, hit.x - from.x);
        for (const u of [0.25, 0.55, 0.85, 1.25]) {
          const spot = along(u, from, hit),
            r = (3 + age * 2.1) * wide * 0.42 * s;
          ctx.save();
          Object.assign(ctx, { globalAlpha: 0.75 * left, strokeStyle: C[4], lineWidth: 1.3 });
          ctx.beginPath();
          ctx.ellipse(spot.x, spot.y, r * 0.34, r, way, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }
    },
  });
  const shoot = (wide, lasts) => {
    shots.push({ from: at(), to: middle(), at: clock, wide, lasts });
    b.sfx('m8_snipe_crack', 1, user.x, wide > 5 ? 0.75 : 1.1);
    b.sfx('m8_snipe_sub', wide > 5 ? 1 : 0.6, target.x, 0.9);
    [user.sx, user.sy] = [0.9, 1.08];
    const way = Math.atan2(middle().y - at().y, middle().x - at().x);
    pbGxSparks(cast, target.x + Math.cos(way) * target.radius, target.y, wide > 5 ? 26 : 10, C, {
      speed: 3.4,
      up: 3,
      z: target.bodyH * 0.5,
    });
  };
  // It takes aim: everything holds its breath.
  b.sfx('m8_snipe_set', 1, user.x, 0.9);
  yield* cast.wait(44, (i, k) => {
    clock++;
    aim.k = 1 - (1 - Math.min(1, i / 30)) ** 3;
    kit.pose(user, 'Shoot', 2);
    b.dimT = Math.max(b.dimT || 0, 0.3 + 0.25 * k);
    if (i === 32) {
      aim.locked = true;
      b.sfx('m8_snipe_lock', 1, target.x, 1);
    }
  });
  yield* cast.wait(54, (i) => {
    clock++;
    if (i % 18 !== 0) return;
    shoot(3.4, 13);
    cast.part(0.1, { fx: 'water', sounds: [['gmxb_splash_hit', 0.7, 1.2]], squash: [0.84, 1.1] });
    b.punch(0.12);
  });
  // The one that counts.
  b.sfx('rb9_water_charge', 1, user.x, 0.9);
  b.sfx('m8_snipe_lock', 1, target.x, 0.8);
  yield* cast.wait(26, (i, k) => {
    clock++;
    kit.pose(user, 'Shoot', 2);
    b.dimT = Math.max(b.dimT || 0, 0.6);
    const a = rng.range(0, Math.PI * 2),
      far = 30 * s,
      { x, y } = at();
    if (i < 18)
      b.fx.add({
        ...{
          x: x + Math.cos(a) * far,
          y: user.y,
          z: user.y - y - Math.sin(a) * far,
          vx: (-Math.cos(a) * far) / 12,
          vz: (Math.sin(a) * far) / 12,
        },
        ...{ life: 12, size: 2.6 * s, size1: 0.6, stops: kit.stopsOf(C), shape: 'glow', layer: 'top' },
      });
    b.shakeAdd(0.02 + 0.04 * k);
  });
  aim.a = 0;
  const wall = { k: 0, from: { x: user.x, y: user.y }, to: { x: target.x, y: target.y } };
  cast.add({
    layer: 'top',
    draw(ctx, t) {
      // the water it tore up on its way stands behind it as a wall, highest at the foe
      if (wall.k <= 0.02) return;
      for (let i = 0; i < 8; i++) {
        const u = 0.34 + i * 0.13,
          born = pbGxClamp((clock - wall.at - i * 0.8) / 5),
          high = (target.bodyH * 0.5 + (i === 5 ? 74 : 20 + 5 * i) * s) * born * wall.k,
          x = pbLmLerp(wall.from.x, wall.to.x, u),
          y = pbLmLerp(wall.from.y, wall.to.y, u) + 3;
        if (high < 3) continue;
        const points = Array.from({ length: 9 }, (_, j) => ({ x: x + Math.sin(t * 0.3 + j * 0.8 + i) * 1.6, y: y - (high * j) / 8 })),
          wide = i === 5 ? target.radius + 4 * s : 8 * s;
        pbWaterStream(ctx, points, (v) => wide * (0.85 - 0.35 * v) * wall.k, C, Math.min(1, wall.k * 1.5), t + i * 7);
        pbWaterSplash(ctx, x, y - high, Math.PI / 2, wide * 0.95 * wall.k, C, wall.k, t + i * 5);
      }
    },
  });
  shoot(9, 20);
  b.flash([200, 236, 255], 0.35, 7);
  wall.at = clock + 2;
  yield* cast.wait(2, () => clock++);
  wall.k = 1;
  b.sfx('gmxb_geyser_burst', 1, target.x, 0.85);
  cast.last(0.7, {
    fx: 'water',
    C,
    sounds: [
      ['rb9_water_crash', 1, 0.85],
      ['gmxb_splash_hit', 1, 0.8],
    ],
  });
  pbGxCrown(cast, target.x, target.y, (target.radius + 22 * s) * 1.2, C);
  yield* cast.wait(30, (i) => (clock++, (wall.k = i < 10 ? 1 : Math.max(0, 1 - (i - 10) / 17))));
}

/** One of the blade birds of Corviknight's armour, flying the way `ang`; `beat`: its wings, -1..1. */
function pbGxBladeBird(ctx, x, y, size, ang, beat, C, alpha) {
  const wide = 0.72 + 0.4 * beat,
    outline = [[1, 0], [0.24, 0.17], [-0.42, wide], [-0.3, 0.3], [-1, 0.42], [-0.62, 0], [-1, -0.42], [-0.3, -0.3], [-0.42, -wide], [0.24, -0.17]]; // prettier-ignore
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  for (const [k, color] of [
    [1.24, C[0]],
    [1, C[1]],
    [0.7, C[2]],
    [0.34, C[3]],
  ]) {
    Object.assign(ctx, { fillStyle: color, globalAlpha: alpha });
    ctx.beginPath();
    for (const [dx, dy] of outline) ctx.lineTo(dx * size * k, dy * size * k);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/**
 * A whirlwind standing at (x, y): its far half (front: false) or its near one, which lets what is in it show through.
 * @param {{ high: number, foot: number, head: number, sway?: number, bands?: number, from?: number }} shape  foot, head: how wide it is
 *   there; from: only what of it is above this share of its height
 * @param {{ back?: number, near?: number }} [thick]  how solid each half is
 */
function pbGxTwister(
  ctx,
  front,
  x,
  y,
  { high, foot, head, sway = 4, bands = 11, from = 0 },
  C,
  alpha,
  t,
  { back = 0.85, near = 0.42 } = {},
) {
  if (alpha <= 0.02 || high < 4) return;
  const [a0, a1] = front ? [0, Math.PI] : [Math.PI, Math.PI * 2];
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < bands; i++) {
    const u = (i + 0.5) / bands;
    if (u < from) continue;
    const r = pbLmLerp(foot, head, u ** 1.25) * (1 + 0.07 * Math.sin(t * 0.23 + i * 1.7)),
      cx = x + Math.sin(t * 0.08 + u * 5) * sway * u,
      cy = y - high * u,
      band = (high / bands) * 1.35,
      flat = 0.3,
      arc = (from0, to, wide, color, a, dy = 0) => {
        Object.assign(ctx, { strokeStyle: color, lineWidth: Math.max(0.7, wide), globalAlpha: alpha * a });
        ctx.beginPath();
        ctx.ellipse(cx, cy + dy, r, r * flat, 0, from0, to);
        ctx.stroke();
      };
    arc(a0, a1, band, C[front ? 2 : 1], front ? near : back);
    for (let n = 0; n < 3; n++) {
      // its streaks run round it, those higher up slower
      const a = (t * (0.3 - 0.1 * u) + i * 1.3 + n * 2.09) % (Math.PI * 2),
        start = Math.max(a0, a),
        end = Math.min(a1, a + 1.1);
      if (end - start > 0.08)
        arc(start, end, band * (n ? 0.2 : 0.36), C[front ? 3 + (n % 2) : 2], front ? 0.95 : 0.8, (n - 1) * band * 0.28);
    }
  }
  ctx.restore();
}

function* pbGxWindRage(cast) {
  const { b, user, target, s, kit, rng, at } = cast,
    C = PB_GX_METALS.blade,
    reach = target.radius + 32 * s,
    LAUNCH = PB_GX_TICKS.launch,
    DIVE = 8,
    dives = [44, 52, 62, 70, 78, 86, 94, 102].map((when, n) => ({ n: (n * 3) % 8, when })),
    diveOf = (n) => dives.find((it) => it.n === n).when,
    cuts = [];
  let clock = 0,
    ending = null;
  const air = { k: 0 };
  const ring = (n, when, far = 1) => {
    const a = (n / 8) * Math.PI * 2 + when * 0.085 + (when >= diveOf(n) + DIVE / 2 ? Math.PI : 0);
    return { x: target.x + Math.cos(a) * reach * far, y: target.y - target.bodyH * 0.85 + Math.sin(a) * reach * 0.44 * far };
  };
  const cross = (from, to, u) => ({
    x: pbLmLerp(from.x, to.x, u),
    y: pbLmLerp(from.y, to.y, u) + Math.sin(Math.PI * u) * target.bodyH * 0.35,
  });
  const spot = (n, when) => {
    if (ending !== null && when >= ending) {
      // away from it, then all through it at once and off into the sky
      const u = when - ending;
      if (u < 14) return ring(n, ending, 1 + 0.55 * Math.sin((u / 14) * Math.PI * 0.5));
      const from = ring(n, ending, 1.55),
        to = { x: 2 * target.x - from.x, y: 2 * (target.y - target.bodyH * 0.6) - from.y },
        v = (u - 14) / 6;
      return v <= 1
        ? cross(from, to, v)
        : { x: to.x + (to.x - from.x) * (v - 1) * 0.5, y: to.y + (to.y - from.y) * (v - 1) * 0.5 - (v - 1) ** 2 * 9 * s };
    }
    const out = pbGxClamp((when - n * 1.6) / LAUNCH);
    if (out < 1) {
      const from = at(),
        to = ring(n, when);
      return { x: pbLmLerp(from.x, to.x, out ** 1.5), y: pbLmLerp(from.y, to.y, out) - Math.sin(out * Math.PI) * 44 * s };
    }
    const dive = (when - diveOf(n)) / DIVE;
    if (dive >= 0 && dive <= 1) return cross(ring(n, diveOf(n)), ring(n, diveOf(n) + DIVE), dive);
    return ring(n, when);
  };
  const birds = (over) => (ctx, t) => {
    for (let n = 0; n < 8; n++) {
      if (clock < n * 1.6) continue;
      const here = spot(n, clock),
        next = spot(n, clock + 0.6),
        isNear = here.y > target.y - target.bodyH * 0.85;
      if (isNear !== over) continue;
      const gone = ending === null ? 1 : pbGxClamp(1.9 - (clock - ending - 20) / 12);
      pbGxBladeBird(ctx, here.x, here.y, 9.5 * s, Math.atan2(next.y - here.y, next.x - here.x), Math.sin(t * 0.7 + n * 2), C, gone);
    }
  };
  for (const front of [false, true]) {
    cast.add({
      layer: front ? 'top' : 'depth',
      y: () => target.y - 5,
      draw: (ctx, t) =>
        pbGxTwister(ctx, front, target.x, target.y + 3, { high: target.bodyH * 1.5 + 44 * s, foot: target.radius + 5 * s, head: reach * 1.1 }, PB_GX_METALS.wind, 0.62 * air.k, t, { back: 0.5, near: 0.2 }), // prettier-ignore
    });
    cast.add({ layer: front ? 'top' : 'depth', y: () => target.y - 4, draw: birds(front) });
  }
  cast.add({
    layer: 'top',
    draw(ctx) {
      for (const { from, to, at: when, wide } of cuts) {
        const age = clock - when;
        if (age < 0 || age > 13) continue;
        const points = Array.from({ length: 9 }, (_, i) => cross(from, to, (i / 8) * Math.min(1, (age + 2) / 7)));
        kit.ribbon(ctx, points, (u) => wide * s * Math.sin(Math.PI * (0.06 + 0.88 * u)) * (1 - age / 14), [[2.2, 'rgba(255,40,80,0.3)'], [1.2, C[0]], [0.9, C[2]], [0.5, C[3]], [0.22, '#ffffff']], Math.min(1, 2 - age / 7)); // prettier-ignore
      }
    },
  });
  b.sfx('aa12b_blade_ring', 1, user.x, 0.8);
  b.sfx('m8b_whirl_open', 0.9, user.x, 0.9);
  yield* pbGxLaunch(cast, 'Swing', C, () => clock++);
  b.sfx('gmxa_as_wind', 1, target.x, 0.9);
  let done = 0;
  yield* cast.wait(88, (i) => {
    clock++;
    air.k = Math.min(1, i / 20);
    if (i % 3 === 0)
      pbGxSparks(cast, target.x + rng.range(-1, 1) * reach, target.y + rng.range(-0.4, 0.4) * reach, 1, PB_GX_METALS.wind, {
        speed: 1.4,
        up: 3,
        shape: 'streak',
      });
    for (const { n, when } of dives) {
      if (clock === when) {
        cuts.push({ from: ring(n, when), to: ring(n, when + DIVE), at: clock, wide: 3.4 });
        b.sfx(n % 2 ? 'st27m_blade_cut1' : 'st27m_blade_cut2', 0.7, target.x, rng.range(0.9, 1.15));
      }
      if (clock !== when + 4) continue;
      b.shakeAdd(0.3);
      if (++done % 3 === 1)
        cast.part(0.1, {
          fx: 'wind',
          sounds: [
            ['lc45b_blade', 0.8, 1],
            ['tmvepic_sub', 0.5, 1.2],
          ],
          squash: [0.88, 1.1],
        });
      else pbGxSparks(cast, target.x, target.y, 8, C, { speed: 3, up: 2.4, shape: 'streak', z: target.bodyH * 0.5 });
    }
  });
  ending = clock;
  b.sfx('aa12b_blade_ring', 1, target.x, 1.1);
  yield* cast.wait(14, (i, k) => (clock++, b.shakeAdd(0.05 * k)));
  for (let n = 0; n < 8; n++) {
    const from = ring(n, ending, 1.55);
    cuts.push({ from, to: { x: 2 * target.x - from.x, y: 2 * (target.y - target.bodyH * 0.6) - from.y }, at: clock, wide: 4.6 });
  }
  yield* cast.wait(3, () => clock++);
  b.flash([255, 120, 150], 0.28, 7);
  cast.last(0.7, {
    fx: 'wind',
    C,
    sounds: [
      ['hh39h_cross_slam', 1, 0.9],
      ['gmxa_as_hit', 1, 0.85],
    ],
  });
  pbGxSparks(cast, target.x, target.y, 30, C, { speed: 5, up: 4, shape: 'streak' });
  yield* cast.wait(30, () => (clock++, (air.k = Math.max(0, air.k - 0.05))));
}

/** A root or a trunk along `points`, `wide` px at its foot, grown to `k` of its length, with leaves on it. */
function pbGxRoot(ctx, kit, points, wide, k, seed, alpha, leaves = 3) {
  const shown = Math.max(2, Math.ceil(points.length * k)),
    path = points.slice(0, shown),
    [wood, leaf] = [PB_GX_METALS.wood, PB_GX_METALS.leaf];
  kit.ribbon(ctx, path, (u) => wide * (1 - 0.82 * u), [[1.4, wood[0]], [1, wood[1]]], alpha); // prettier-ignore
  kit.ribbon(ctx, path, (u) => wide * 0.58 * (1 - 0.82 * u), [[1, wood[2]], [0.45, wood[3]]], alpha, (u) => -wide * 0.28 * (1 - 0.82 * u)); // prettier-ignore
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let i = 0; i < leaves; i++) {
    const n = Math.floor(((i + 1) / (leaves + 0.6)) * points.length);
    if (n >= shown) continue;
    const side = i % 2 ? 1 : -1,
      { x, y } = points[n],
      size = wide * (0.75 + 0.4 * pbGxHash(seed, i));
    pbGxOval(ctx, x + side * size * 0.9, y - size * 0.3, size * 1.1 + 0.8, size * 0.56 + 0.8, leaf[0], side * -0.5);
    pbGxOval(ctx, x + side * size * 0.9, y - size * 0.3, size * 1.1, size * 0.56, leaf[2], side * -0.5);
    pbGxOval(ctx, x + side * size * 0.75, y - size * 0.42, size * 0.6, size * 0.2, leaf[3], side * -0.5);
  }
  ctx.restore();
}

function* pbGxDrumSolo(cast) {
  const { b, user, target, s, kit, rng } = cast,
    C = PB_GX_METALS.leaf,
    reach = target.radius + 20 * s,
    beats = [];
  let clock = 0;
  // Each beat runs through the ground, from the drums to the foe.
  cast.add({
    layer: 'ground',
    draw(ctx) {
      for (const { at: when, big } of beats) {
        const u = (clock - when) / 22;
        if (u < 0 || u > 1) continue;
        const r = (12 + (Math.hypot(target.x - user.x, target.y - user.y) + 30 * s) * u) * (big ? 1.2 : 1);
        pbGxRing(ctx, user.x, user.y, r, 0.5, [C[1], C[2], C[4]], (1 - u) * 0.9, (big ? 4 : 2.6) * s);
        pbGxRing(ctx, user.x, user.y, r * 0.86, 0.5, [C[1], C[3], C[4]], (1 - u) * 0.5, 1.4 * s);
      }
    },
  });
  const drum = (big = false) => {
    beats.push({ at: clock, big });
    b.sfx('lm17_drum_hit', 1, user.x, big ? 0.7 : rng.range(0.92, 1.08));
    b.shakeAdd(big ? 0.6 : 0.3);
    [user.sx, user.sy] = [1.08, 0.92];
    kit.pose(user, 'Charge', beats.length % 2 ? 1 : 5);
  };
  yield* pbGxLaunch(cast, 'Charge', C, (i) => {
    clock++;
    if (i % 8 === 2) drum();
  });
  // Roots break out in four rounds, each on its beat, and arch over the foe.
  const roots = Array.from({ length: 16 }, (_, i) => {
    const a = i * 2.39996 + 0.4,
      x = Math.cos(a) * reach * 1.1,
      y = Math.sin(a) * reach * 0.52,
      high = target.bodyH * rng.range(0.85, 1.25) + 8 * s,
      bend = rng.range(-7, 7) * s;
    const points = Array.from({ length: 12 }, (_, j) => {
      const u = j / 11;
      return {
        x: x * (1 - 0.8 * u ** 2) + Math.sin(u * 5 + i) * 2.4 * s + bend * Math.sin(u * Math.PI),
        y: y * (1 - 0.6 * u) - high * Math.sin(u * Math.PI * 0.62),
      };
    });
    return { points, front: y > 0, wide: rng.range(4.2, 6) * s, round: i % 4, seed: i * 7 + 2 };
  });
  const rounds = [8, 24, 40, 56],
    cage = { squeeze: 0, a: 1 };
  for (const front of [false, true])
    cast.add({
      layer: front ? 'top' : 'depth',
      y: () => target.y - 6,
      draw(ctx, t) {
        for (const { points, wide, round, seed } of roots.filter((root) => root.front === front)) {
          const grown = pbGxClamp((clock - 26 - rounds[round]) / 9);
          if (grown <= 0) continue;
          const k = 1 - 0.22 * cage.squeeze,
            moved = points.map(({ x, y }, j) => ({
              x: target.x + x * k + Math.sin(t * 0.12 + seed + j * 0.4) * j * 0.1,
              y: target.y + 2 + y,
            }));
          pbGxRoot(ctx, kit, moved, wide, 1 - (1 - grown) ** 2, seed, cage.a);
        }
      },
    });
  yield* cast.wait(72, (i) => {
    clock++;
    cage.squeeze = Math.max(0, cage.squeeze - 0.1);
    const round = rounds.indexOf(i);
    if (round < 0 && (i % 16 === 0 || i % 16 === 4)) drum(); // (tam, ta-dam)
    if (round < 0) return;
    drum(true);
    b.sfx('lm17_root_burst', 0.9, target.x, rng.range(0.9, 1.1));
    kit.rubble(b, target.x, target.y, 6, kit.rockColors(b), s, { up: 2.4, life: 50 });
    if (!round) return;
    cage.squeeze = 1;
    cast.part(0.1, {
      fx: 'leaf',
      sounds: [
        ['og11_root_burst', 0.8, 1],
        ['tmvepic_sub', 0.6, 1],
      ],
      squash: [0.84, 1.1],
    });
  });
  // A roll on the drums, and a tree.
  yield* cast.wait(20, (i, k) => {
    clock++;
    if (i % 3 === 0) drum();
    b.shakeAdd(0.02 + 0.06 * k);
  });
  const tree = { k: 0, a: 1 },
    high = target.bodyH * 1.5 + 62 * s,
    trunk = Array.from({ length: 5 }, (_, n) =>
      Array.from({ length: 14 }, (_, j) => {
        const u = j / 13;
        return { x: (n - 2) * 5 * s * (1 - 0.75 * u) + Math.sin(u * 5 + n * 1.3) * 5 * s, y: 4 - high * u * (0.9 + 0.05 * (n % 3)) };
      }),
    ),
    crown = Array.from({ length: 17 }, (_, n) => {
      const a = n * 2.39996,
        r = Math.sqrt((n + 0.5) / 17) * 34 * s;
      return { x: Math.cos(a) * r * 1.25, y: -high - Math.sin(a) * r * 0.62, r: rng.range(10, 14) * s };
    });
  cast.add({
    layer: 'top',
    draw(ctx, t) {
      if (tree.k <= 0.02 || tree.a <= 0.02) return;
      const top = (p) => ({ ...p, x: target.x + p.x * (0.3 + 0.7 * tree.k), y: target.y + p.y * tree.k });
      trunk.forEach((points, n) => pbGxRoot(ctx, kit, points.map(top), 8.5 * s, 1, n * 5 + 1, tree.a, 0));
      const puffs = crown.map((p, n) => ({ ...top(p), r: p.r * tree.k * (1 + 0.04 * Math.sin(t * 0.2 + n)) })).sort((p, q) => p.y - q.y);
      pbGxPuffs(ctx, puffs, PB_GX_METALS.crown, tree.a, kit.disc);
    },
  });
  drum(true);
  tree.k = 0.55;
  cage.a = 0;
  b.sfx('gmxa_og_grow', 1, target.x, 0.9);
  cast.last(0.7, {
    fx: 'leaf',
    C,
    sounds: [
      ['lm17_root_burst', 1, 0.75],
      ['gmxa_vl_surge', 1, 0.85],
      ['lm17_drum_hit', 1, 0.55],
    ],
  });
  b.decals.crater(target.x, target.y + 2, 16 * s);
  kit.rubble(b, target.x, target.y, 14, kit.rockColors(b), 1.5 * s, { up: 3.2, life: 80 });
  for (let i = 0; i < 26; i++)
    b.fx.add({
      ...{ x: target.x + rng.range(-40, 40) * s, y: target.y + rng.range(-10, 10), z: high + rng.range(-10, 24) * s, vx: rng.range(-0.8, 0.8) },
      ...{ vz: rng.range(-0.4, 0.8), grav: 0.022, drag: 0.02, life: rng.int(50, 90), size: rng.range(2.4, 4) * s, stops: pbGxFlat(C), shape: 'shard', rot: rng.range(0, 6), vrot: 0.1, add: false, layer: 'top' },
    }); // prettier-ignore
  yield* cast.wait(34, (i) => {
    clock++;
    tree.k = Math.min(1, 0.55 + i * 0.11);
    tree.a = pbGxClamp(1 - (i - 18) / 15);
  });
}

function* pbGxSteelsurge(cast) {
  const { b, user, target, s, kit, rng } = cast,
    C = PB_GX_METALS.polished,
    reach = target.radius + 24 * s,
    spikes = [];
  let clock = 0;
  const sink = { at: Infinity };
  const plant = (x, y, h, w, lean, when, last = Infinity) => {
    const it = { x, y, h: h * s, w: w * s, lean, at: when, last, seed: spikes.length * 9 + 4 };
    spikes.push(it);
    cast.add({
      layer: it.y >= target.y ? 'top' : 'depth', // (over the storm's gloom where it stands before the foe)
      y: () => it.y,
      draw(ctx) {
        const u = (clock - it.at) / 5;
        if (u <= 0) return;
        const up = Math.min(1, u) * (1 + 0.14 * Math.max(0, 1 - Math.abs(u - 1.2))),
          down = pbGxClamp((clock - Math.min(sink.at, it.at + it.last)) / 14);
        pbGxSpike(ctx, it.x, it.y, it.w, it.h * up * (1 - down), it.lean, C, it.seed);
        const flash = 1 - Math.abs(u - 1.4) / 1.4; // the light runs up its edge
        if (flash > 0) kit.star(ctx, it.x + it.lean * it.h, it.y - it.h, 7 * s * flash, C, flash, 4, 3, 0, 1);
      },
    });
    return it;
  };
  yield* pbGxLaunch(cast, 'Strike', C, () => clock++);
  // Its trunk comes down, and steel runs through the ground to the foe.
  b.sfx('gmxa_qk_stomp', 1, user.x, 0.75);
  b.sfx('gmxb_steel_grind', 1, user.x, 0.9);
  b.shakeAdd(1);
  b.punch(0.2);
  const ahead = pbLmAngle(user, target),
    far = Math.hypot(target.x - user.x, target.y - user.y),
    [dx, dy] = [Math.cos(ahead), Math.sin(ahead)];
  const many = Math.max(2, Math.min(9, Math.round((far - user.radius * 0.9 - reach * 0.8) / (11 * s)))); // pairs of them, as many as there is room for
  for (let i = 0; i < many; i++)
    for (const side of [-1, 1]) {
      const d = user.radius * 0.9 + (i / (many - 1)) * Math.max(10, far - user.radius * 0.9 - reach * 0.8),
        off = side * (5 + 3 * pbGxHash(i, side)) * s;
      plant(
        user.x + dx * d - dy * off,
        user.y + dy * d + dx * off * 0.6 + 3,
        22 + i * 2.4 + 7 * pbGxHash(i, side + 5),
        5.6,
        side * 0.25 + dx * 0.25,
        clock + 2 + i * 2,
        34,
      );
    }
  const rounds = [24, 42, 60];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + rng.range(-0.1, 0.1),
      near = i % 3 === 0 ? 0.72 : 1;
    plant(
      target.x + Math.cos(a) * reach * near,
      target.y + Math.sin(a) * reach * near * 0.48 + 2,
      rng.range(38, 54) * (Math.sin(a) > 0 ? 0.55 : 1), // (the near ones shorter: they stand before the foe)
      rng.range(7, 9),
      -Math.cos(a) * 0.34, // leaning in on it
      clock + rounds[i % 3],
    );
  }
  yield* cast.wait(74, (i) => {
    clock++;
    if (i % 4 === 0 && i < 22) b.sfx('aa12pb_steel_clang', 0.45, pbLmLerp(user.x, target.x, i / 22), 0.9 + i * 0.015);
    for (const it of spikes)
      if (it.at === clock) {
        pbGxSparks(cast, it.x, it.y, 3, PB_GX_METALS.molten, { speed: 2, up: 2.6, shape: 'streak' });
        if (it.last < Infinity) b.decals.crack(it.x, it.y, 9 * s, rng.range(0, 6));
      }
    if (!rounds.includes(i)) return;
    b.shakeAdd(0.5);
    kit.rubble(b, target.x, target.y, 5, kit.rockColors(b), s, { up: 2.4, life: 50 });
    cast.part(0.1, {
      fx: 'steel',
      sounds: [
        ['gmxc_spires', 0.8, 1.1],
        ['lg13r3b_steel_hit', 0.8, 1],
      ],
      squash: [0.86, 1.14],
    });
  });
  // Five as tall as towers cross over it.
  b.sfx('gmxb_steel_grind', 1, target.x, 0.7);
  yield* cast.wait(16, (i, k) => (clock++, b.shakeAdd(0.02 + 0.07 * k)));
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * (1.08 + i * 0.21);
    plant(target.x + Math.cos(a) * reach * 0.95, target.y + 1, target.bodyH / s + 62 + 16 * (i % 2), 13, -Math.cos(a) * 0.42, clock + 1);
  }
  for (const side of [-1, 1]) plant(target.x + side * reach * 0.8, target.y + 9 * s, 52, 10.5, -side * 0.55, clock + 1);
  yield* cast.wait(4, () => clock++);
  b.flash([230, 244, 255], 0.3, 7);
  cast.last(0.7, {
    fx: 'steel',
    C,
    sounds: [
      ['lg13r3a_steel_slam', 1, 0.8],
      ['gmxc_spires', 1, 0.75],
    ],
  });
  pbGxSparks(cast, target.x, target.y, 34, PB_GX_METALS.molten, { speed: 4.6, up: 4.6, shape: 'streak' });
  kit.rubble(b, target.x, target.y, 14, kit.rockColors(b), 1.5 * s, { up: 3, life: 80 });
  yield* cast.wait(30, (i) => {
    clock++;
    if (i === 14) sink.at = clock;
  });
}

/** A hexagonal nut lying round (x, y), `r` px to its corners and `high` thick: its far half (front: false) or its near one. */
function pbGxNut(ctx, front, x, y, r, high, C, heat, alpha) {
  const flat = 0.46,
    corner = (i, k = 1) => ({
      x: x + Math.cos((i / 6) * Math.PI * 2 + 0.26) * r * k,
      y: y + Math.sin((i / 6) * Math.PI * 2 + 0.26) * r * flat * k,
    }),
    fill = (color, points) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (const p of points) ctx.lineTo(p.x, p.y);
      ctx.closePath();
      ctx.fill();
    },
    up = (p, dy = high) => ({ x: p.x, y: p.y - dy }),
    hole = 0.56;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath(); // (the two halves of it, on either side of the foe)
  if (front) ctx.rect(x - r * 1.2, y - high, r * 2.4, high + r);
  else ctx.rect(x - r * 1.2, y - high - r, r * 2.4, r);
  ctx.clip();
  if (front)
    for (let i = 0; i < 6; i++) {
      const [p, q] = [corner(i), corner(i + 1)],
        faces = Math.sin(((i + 0.5) / 6) * Math.PI * 2 + 0.26),
        lit = Math.cos(((i + 0.5) / 6) * Math.PI * 2 + 0.26);
      if (faces <= 0) continue;
      fill(C[0], [{ x: p.x + 1.4, y: p.y + 1.6 }, { x: q.x - 1.4, y: q.y + 1.6 }, up(q, high + 1), up(p, high + 1)]);
      fill(lit < -0.3 ? C[2] : lit > 0.3 ? C[1] : '#626f7a', [p, q, up(q), up(p)]);
      fill(`rgba(255,120,30,${0.75 * heat})`, [p, q, up(q, high * 0.45), up(p, high * 0.45)]);
    }
  // its upper face, a ring round the hole
  const rim = Array.from({ length: 6 }, (_, i) => up(corner(i)));
  ctx.beginPath();
  for (const p of rim) ctx.lineTo(p.x, p.y);
  ctx.closePath();
  ctx.ellipse(x, y - high, r * hole, r * hole * flat, 0, 0, Math.PI * 2, true);
  Object.assign(ctx, { fillStyle: C[3], strokeStyle: C[0], lineWidth: 1.6 });
  ctx.fill('evenodd');
  ctx.stroke();
  for (const [k, color, wide] of [
    [0.9, C[4], 1.6],
    [0.68, C[2], 2.4],
  ]) {
    Object.assign(ctx, { strokeStyle: color, lineWidth: wide });
    ctx.beginPath();
    ctx.ellipse(x, y - high, r * k * 0.93, r * k * 0.93 * flat, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (!front) {
    // the far wall of its hole, with the thread in it
    ctx.beginPath();
    ctx.ellipse(x, y - high, r * hole, r * hole * flat, 0, 0, Math.PI * 2);
    ctx.fillStyle = C[1];
    ctx.fill();
  }
  ctx.restore();
}

function* pbGxMeltdown(cast) {
  const { b, user, target, s, kit, rng, storm } = cast,
    C = PB_GX_METALS.molten,
    steel = PB_GX_METALS.steel;
  b.sfx('hh39d_melt', 1, user.x, 0.8);
  yield* pbGxLaunch(cast, 'Double', C);
  // It pours down round the foe, then on it, and runs together under it.
  const reach = target.radius + 20 * s,
    falls = [
      { x: -reach * 0.9, y: -5, at: 2, wide: 6 },
      { x: reach * 0.95, y: 3, at: 14, wide: 6 },
      { x: 0, y: 4, at: 26, wide: 11 },
      { x: -reach * 0.5, y: 11, at: 40, wide: 5 },
      { x: reach * 0.55, y: -9, at: 46, wide: 5 },
    ].map((it) => ({ ...it, x: target.x + it.x, y: target.y + it.y, wide: it.wide * s })),
    pool = { r: 0, cold: 0 };
  let clock = 0,
    dry = Infinity;
  b.visual({
    ...{ layer: 'ground', owner: 'arena', life: 380 },
    draw(ctx, t, age) {
      if (pool.r <= 2) return;
      const left = pbGxClamp((380 - age) / 70);
      if (pool.cold < 1) kit.glow(ctx, target.x, target.y, pool.r * 1.4, [255, 130, 30], 0.4 * left * (1 - pool.cold));
      // it goes cold: the steel shows through what still glows
      pbWaterPool(ctx, target.x, target.y + 2, pool.r, left, steel, pool.cold < 1 ? t : 0, 7);
      if (pool.cold < 1) pbWaterPool(ctx, target.x, target.y + 2, pool.r, left * (1 - pool.cold), C, t * 0.4, 7);
    },
  });
  for (const it of falls)
    cast.add({
      layer: it.y > target.y ? 'top' : 'depth',
      y: () => it.y,
      draw(ctx, t) {
        const down = pbGxClamp((clock - it.at) / 7),
          out = pbGxClamp((clock - dry) / 9);
        if (down <= 0 || out >= 1) return;
        const top = storm.bankPt().y,
          from = pbLmLerp(top, it.y, out),
          to = pbLmLerp(top, it.y, down * down),
          points = Array.from({ length: 12 }, (_, j) => ({
            x: it.x + Math.sin(t * 0.12 + j * 0.7 + it.at) * 1.5,
            y: pbLmLerp(from, to, j / 11),
          }));
        kit.glow(ctx, it.x, to - 8, it.wide * 4, [255, 130, 40], 0.5);
        pbWaterStream(ctx, points, (u) => it.wide * (0.62 + 0.3 * u), C, 1, t * 0.7 + it.at);
        if (down >= 1) pbWaterSplash(ctx, it.x, it.y, Math.PI / 2, it.wide * 1.5, C, 1, t + it.at);
      },
    });
  yield* cast.wait(78, (i) => {
    clock++;
    pool.r = Math.max(0, (reach + 10 * s) * (1 - (1 - pbGxClamp((i - 8) / 56)) ** 2));
    for (const it of falls)
      if (clock === it.at + 7) {
        b.sfx('d18tv_molten_splash', it.wide > 9 * s ? 1 : 0.6, it.x, rng.range(0.85, 1.05));
        b.shakeAdd(0.3);
      }
    if (i % 3 === 0) {
      const it = falls[i % falls.length];
      if (clock > it.at + 7) pbGxSparks(cast, it.x, it.y, 3, C, { speed: 2.2, up: 3 });
    }
    if ([36, 52, 68].includes(i))
      cast.part(0.1, {
        fx: 'steel',
        sounds: [
          ['gmxd_fizz', 0.8, 0.7],
          ['tmvepic_sub', 0.6, 1],
        ],
        squash: [1.14, 0.84],
      });
  });
  dry = clock;
  // Then the nut comes down round it.
  const hole = target.radius + 9 * s,
    r = hole / 0.56,
    thick = r * 0.42,
    nut = { up: 1, heat: 1, landed: null };
  for (const front of [false, true])
    cast.add({
      layer: front ? 'top' : 'depth',
      y: () => target.y - 8,
      draw(ctx) {
        if (nut.up >= 1) return;
        const y = target.y + 5 - (target.y - storm.bankPt().y + 30 * s) * nut.up,
          left = nut.landed === null ? 1 : pbGxClamp(1 - (b.tick - nut.landed - 30) / 22); // (it goes while the storm dies down)
        pbGxNut(ctx, front, target.x, y, r, thick, steel, nut.heat, left);
      },
    });
  b.sfx('gmxa_as_descend', 1, target.x, 0.65);
  b.sfx('lm17pc_steel_ring', 0.8, target.x, 0.7);
  yield* cast.wait(24, (i, k) => {
    clock++;
    nut.up = 0.999 - 0.999 * pbGxClamp((k - 0.2) / 0.8) ** 2.4;
    b.shakeAdd(0.05 * k);
  });
  nut.up = 0;
  nut.landed = b.tick;
  cast.last(0.7, {
    fx: 'steel',
    C: steel,
    sounds: [
      ['dbvb_steel_slam', 1, 0.75],
      ['lm17pc_steel_ring', 1, 0.6],
      ['d18tv_molten_splash', 1, 0.8],
    ],
  });
  pbGxCrown(cast, target.x, target.y, r * 1.15, C);
  pbGxSparks(cast, target.x, target.y, 26, C, { speed: 4.6, up: 4 });
  yield* cast.wait(28, (i) => {
    clock++;
    nut.heat = Math.max(0, 1 - i / 22);
    pool.cold = pbGxClamp(i / 26);
  });
  b.sfx('lg13r3f_steel_harden', 0.9, target.x, 0.9);
}
