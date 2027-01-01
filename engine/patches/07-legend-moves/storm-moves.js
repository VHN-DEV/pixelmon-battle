// Patch 07-legend-moves: the storms of the Forces of Nature, after Scarlet and Violet. (Thundurus's, Wildbolt Storm, is in patch 123.)
//
//   Bleakwind Storm (Tornadus)     pale gusts run over the ground to the target and whirl up round it, icy light in them and leaves; the
//                                  whirlwind bursts into blades of cold wind. 30% to lower the Speed.
//   Sandsear Storm (Landorus)      the same of scorching sand, glowing streaks winding round it over a heap of sparks; it bursts into
//                                  shards of hot sand and scorches the ground. 20% to burn.
//   Springtide Storm (Enamorus)    a heart of light grows before it and bursts into small ones; a round of pink light opens under the
//                                  target and a rosy whirlwind rises from it, which ends in petals and hearts. 30% to lower the Attack.
//
// Each foe in the storm is struck four times, the last blow, as it bursts, the hardest. It follows its target, slower than that can run.
// All three are one storm, pbForceStorm, in the looks of PB_FORCE_STORMS.

const PB_PETALS = [
  [' pp pp ', 'plppppp', 'pppppdp', ' pppdp ', '  pdp  ', '   p   '],
  ['  ll', ' lpp', 'lpp ', 'pd  '],
  [' ll ', 'lpp ', 'lppd', ' dd '],
  ['ll  ', 'ppl ', ' ppl', '  dp'],
];

/**
 * shades: its whirlwind's (pbLsDrawStorm); ribbon: the bands of light that wind round it; light: in its foot; gusts: the wind that
 * runs to it and whirls in it; flecks: what flies in that; pieces: what it bursts into, flying to the right; side: what the last blow may do;
 * sounds: as it rises, as it bursts
 */
const PB_FORCE_STORMS = {
  'Bleakwind Storm': {
    shades: { air: [[150, 172, 196], 0.3], haze: [[226, 238, 250], 0.12], 0: [[255, 255, 255], 0.95], 1: [[204, 216, 228], 0.85], 2: [[124, 140, 160], 0.75] }, // prettier-ignore
    ribbon: { edge: [[92, 200, 255], 0.75], core: [[236, 252, 255], 1] },
    light: [120, 214, 255],
    gusts: [[0, [255, 255, 255], 0.95], [0.5, [204, 226, 240], 0.8], [1, [140, 180, 214], 0]], // prettier-ignore
    flecks: [[0, [255, 236, 130], 1], [0.6, [250, 186, 60], 1], [1, [214, 130, 40], 0]], // prettier-ignore
    pieces: {
      pictures: [['cw   ', ' cww ', '  cwe', '  cww', '  cwe', ' cww ', 'cw   '], ['     ww', '  cwwwe', 'cwwwe  ', 'ee     ']], // prettier-ignore
      shades: { w: [[255, 255, 255], 1], c: [[150, 222, 255], 1], e: [[70, 150, 226], 0.9] },
    },
    blow: { fx: 'wind' },
    side: (b, foe) => b.rng.chance(0.3) && pbLmStage(b, foe, 'spe', -1, 'SPEED'),
    sounds: ['mf4_typhoon', 'dbj_wind_gust'],
  },
  'Sandsear Storm': {
    shades: { air: [[150, 112, 74], 0.42], haze: [[236, 200, 146], 0.14], 0: [[250, 226, 178], 0.95], 1: [[206, 164, 112], 0.9], 2: [[132, 96, 64], 0.85] }, // prettier-ignore
    ribbon: { edge: [[240, 74, 20], 0.85], core: [[255, 206, 90], 1] },
    light: [255, 150, 44],
    gusts: [[0, [250, 226, 178], 0.95], [0.5, [206, 164, 112], 0.85], [1, [132, 96, 64], 0]], // prettier-ignore
    flecks: [[0, [255, 246, 190], 1], [0.4, [255, 180, 50], 1], [1, [214, 60, 14], 0]], // prettier-ignore
    pieces: {
      pictures: [['r       ', 'oyr     ', 'oywwyyor', 'oyr     ', 'r       '], [' oyyo   ', 'oywwwyor', ' ryyor  ']], // prettier-ignore
      shades: { w: [[255, 250, 210], 1], y: [[255, 206, 74], 1], o: [[250, 140, 34], 1], r: [[204, 62, 16], 0.9] },
    },
    blow: { fx: 'ground', status: { s: 'brn', p: 0.2 } },
    scorches: true,
    sounds: ['aa12b_sand_funnel', 'st27pd2_flame_roar'],
  },
  'Springtide Storm': {
    shades: { air: [[240, 130, 150], 0.3], haze: [[255, 216, 220], 0.14], 0: [[255, 240, 236], 0.95], 1: [[255, 168, 170], 0.88], 2: [[226, 102, 130], 0.78] }, // prettier-ignore
    ribbon: { edge: [[190, 226, 92], 0.75], core: [[250, 255, 206], 1] },
    light: [255, 130, 190],
    gusts: [[0, [255, 244, 248], 0.95], [0.5, [255, 176, 208], 0.85], [1, [240, 110, 164], 0]], // prettier-ignore
    flecks: [[0, [255, 255, 236], 1], [0.5, [255, 206, 224], 1], [1, [255, 120, 176], 0]], // prettier-ignore
    pieces: { pictures: PB_PETALS, shades: { l: [[255, 214, 232], 1], p: [[255, 120, 178], 1], d: [[214, 58, 124], 1] } },
    blow: { fx: 'spark' },
    heart: { rim: [[214, 58, 124], 1], body: [[255, 112, 172], 1], lit: [[255, 186, 216], 1], gleam: [[255, 255, 255], 1] },
    side: (b, foe) => b.rng.chance(0.3) && pbLmStage(b, foe, 'atk', -1, 'ATTACK'),
    sounds: ['lg13r3c_petal_slice', 'twinkle'],
  },
};

/** Bands of light winding up round the whirlwind `storm` ({x, y, rise, wide, alpha}), each brightest in a stretch that climbs: the half behind it or before it. */
function pbDrawStormRibbons(ctx, storm, high, half, t, isFront, { edge, core }) {
  const px = pbWaterPixels(),
    BANDS = 3,
    steps = Math.ceil(half * 8 * storm.wide),
    size = Math.max(1, half / 60);
  for (let n = 0; n < BANDS; n++)
    for (let i = 0; i <= steps; i++) {
      const v = i / steps,
        a = n * 2.1 - v * 6.5 + t * 0.26,
        lit = (((v * 1.5 - t * 0.022 + n * 0.37) % 1) + 1) % 1;
      if (Math.sin(a) > 0 !== isFront || lit > 0.75) continue;
      const r = half * storm.wide * (0.24 + 0.8 * v ** 1.3) * (0.5 + 0.5 * storm.rise),
        thick = Math.round(2.6 * size * Math.sin((Math.PI * lit) / 0.75) * (0.4 + 0.6 * v)),
        [x, y] = [
          Math.round(storm.x + Math.cos(a) * r + Math.sin(t * 0.13 + v * 3) * 3 * v),
          Math.round(storm.y - v * high * storm.rise + Math.sin(a) * r * 0.3),
        ];
      if (thick < 1) continue;
      px.add('edge', x, y - 1);
      px.add('edge', x, y + thick);
      for (let d = 0; d < thick; d++) px.add('core', x, y + d);
    }
  px.draw(ctx, { edge, core }, storm.alpha);
}

/** A heart of light round (x, y), `r` px to each side. */
function pbDrawStormHeart(ctx, x, y, r, shades) {
  if (r < 1) return;
  const px = pbWaterPixels(),
    isIn = (u, v) => (u * u + v * v - 1) ** 3 - u * u * v ** 3 < 0;
  for (let dy = -Math.ceil(r * 1.2); dy <= r * 1.1; dy++)
    for (let dx = -Math.ceil(r); dx <= r; dx++) {
      const [u, v] = [(dx / r) * 1.16, (-dy / r) * 1.16];
      if (!isIn(u, v)) continue;
      const isRim = !isIn(u * 1.16, v * 1.16 - 0.03);
      px.add(isRim ? 'rim' : Math.hypot(u + 0.5, v - 0.5) < 0.17 ? 'gleam' : Math.hypot(u + 0.35, v - 0.3) < 0.5 ? 'lit' : 'body', Math.round(x) + dx, Math.round(y) + dy); // prettier-ignore
    }
  px.draw(ctx, shades, 1);
}

/** What the storm bursts into flies apart on all sides, `half` wide as that was, and `high` up. */
function pbStormBursts(b, at, high, half, { pictures, shades }) {
  const MANY = 22,
    LIFE = 30,
    size = Math.max(1, Math.round(half / 26));
  b.visual({
    layer: 'top',
    life: LIFE,
    draw(ctx, t, age) {
      const px = pbWaterPixels(),
        u = (age + 1) / LIFE,
        out = pbLmEaseOut(u);
      for (let n = 0; n < MANY; n++) {
        const [u1, u2] = [1, 2].map((i) => pbLmNoise(n * 5.3 + i * 29)),
          a = n * 2.4,
          r = half * pbLmLerp(0.5, 2.1 + 0.9 * u1, out),
          rows = pictures[n % pictures.length],
          isLeft = Math.cos(a) < 0,
          left = Math.round((Math.cos(a) * r) / size - rows[0].length / 2),
          top = Math.round((Math.sin(a) * r * 0.45 - high * pbLmLerp(0.15, 0.75, u2) * (1 - 0.5 * u * u)) / size - rows.length / 2);
        rows.forEach((row, y) =>
          [...row].forEach((dot, x) => dot !== ' ' && px.add(dot, left + (isLeft ? row.length - 1 - x : x), top + y)),
        );
      }
      ctx.save();
      ctx.translate(Math.round(at.x), Math.round(at.y));
      ctx.scale(size, size);
      px.draw(ctx, shades, Math.min(1, 2.4 * (1 - u)));
      ctx.restore();
    },
  });
}

function* pbForceStorm(b, user, target, move, { glow }) {
  const look = PB_FORCE_STORMS[move.name], rng = b.vrng, GATHER = 46, HITS = { 6: 0.15, 21: 0.2, 36: 0.2, 50: 0.45 }, FADES = 22; // prettier-ignore
  // (round all of the target, and never smaller than one of its user's own size)
  const high = target.z + Math.max(target.bodyH * 1.6, user.bodyH * 1.9, 60) + 24, half = Math.max(high / 2.7, target.radius * 1.9); // prettier-ignore
  const storm = { x: target.x, y: target.y, rise: 0, wide: 1, alpha: 1 };
  let facing = pbLmAngle(user, target), power = 0, dealt = 0; // prettier-ignore
  const visuals = pbLsRaiseStorm(b, storm, high, half, Math.max(0.65, user.scale * 0.65), look.shades);
  for (const isFront of [false, true])
    visuals.push(
      b.visual({
        layer: 'depth',
        owner: 'arena',
        y: () => storm.y + (isFront ? 1.6 : -0.6), // (so near behind it is on its card in the 2.5D view)
        draw: (ctx, t) => storm.rise > 0.15 && pbDrawStormRibbons(ctx, storm, high, half, t, isFront, look.ribbon),
      }),
    );
  visuals.push(
    b.visual({
      layer: 'ground',
      owner: 'arena',
      draw(ctx, t) {
        const k = storm.rise * storm.alpha;
        glow(ctx, storm.x, storm.y, half * 1.5 * storm.rise, look.light, 0.55 * k);
        if (!look.heart || k < 0.05) return;
        // the round of light it rises from
        ctx.save();
        for (const [r, rgb, alpha] of [[1.15, [255, 110, 176], 0.4], [0.85, [255, 160, 206], 0.5], [0.5, [255, 226, 240], 0.6]]) {
          ctx.fillStyle = pbLmRgba(rgb, alpha * k);
          ctx.beginPath();
          ctx.ellipse(storm.x, storm.y, half * r * storm.rise, half * r * 0.45 * storm.rise, 0, 0, Math.PI * 2);
          ctx.fill();
        } // prettier-ignore
        ctx.restore();
      },
    }),
    b.visual({
      layer: 'top',
      draw(ctx, t) {
        if (!look.heart || user.hidden || power <= 0 || power > 1) return;
        const at = pbLmOrbAtMouth(user, facing, user.bodyH * 0.3 * power),
          r = user.bodyH * 0.3 * power * (1 + 0.06 * Math.sin(t * 0.3));
        glow(ctx, at.x, at.y, r * 2.4, look.light, 0.5);
        pbDrawStormHeart(ctx, at.x, at.y, r, look.heart);
      },
    }),
  );
  const follows = (pace) => pbLmCanHit(target) && pbLmStep(b, storm, pbLmAngle(storm, target), Math.min(pace, pbLmDistance(storm, target)));
  /** What whirls in it: gusts, and what these carry. */
  const whirls = (count) => {
    for (let n = 0; n < count; n++) {
      const a = rng.range(0, Math.PI * 2), up = rng.range(0, storm.rise), r = half * (0.35 + 0.85 * up), isFleck = n % 2; // prettier-ignore
      b.fx.add({ x: storm.x + Math.cos(a) * r, y: storm.y + Math.sin(a) * r * 0.35, z: up * high, vx: -Math.sin(a) * 4, vy: Math.cos(a) * 1.4, vz: rng.range(0.4, 1.5), life: rng.int(8, 18), size: rng.range(1.4, 2.8) * Math.max(1, half / 60), stops: isFleck ? look.flecks : look.gusts, shape: isFleck ? 'px' : 'streak', stretch: 3 }); // prettier-ignore
    }
  };
  /** Wind runs over the ground from its user to it. */
  const blows = () => {
    const from = { x: user.x + Math.cos(facing) * user.radius, y: user.y + Math.sin(facing) * user.radius }, off = rng.range(-0.5, 0.5) * half, speed = rng.range(6, 9), way = pbLmAngle(from, storm); // prettier-ignore
    b.fx.add({ x: from.x - Math.sin(way) * off, y: from.y + Math.cos(way) * off * 0.6, z: rng.range(0, 10), vx: Math.cos(way) * speed, vy: Math.sin(way) * speed, life: Math.max(4, Math.ceil(pbLmDistance(from, storm) / speed)), size: rng.range(1.6, 3), stops: look.gusts, shape: 'streak', stretch: 4 }); // prettier-ignore
  };
  const loop = `storm${user.side}`;
  pbThLooksUp(b, user, target, high + (b.pbIs3DView ? 70 : 30)); // (seen in depth, what stands high is nearer to the camera)
  try {
    // 1. It stirs the winds up: they run to the target and whirl up round it.
    b.threat(user, target, 'proj', null);
    b.loopStart(loop, 'og11_wind_bed', 0.6, user.x);
    pbThGathers(user);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.2);
      power = pbLmChargeGrowth(i, GATHER);
      storm.rise = pbLmEaseOut(Math.max(0, (i - 14) / (GATHER - 14)));
      follows(3);
      pbLmInflow(b, pbLmBody(user), i % 2 ? look.gusts : look.flecks, { near: user.bodyH * 0.5, far: user.bodyH * 1.1, shape: 'streak' });
      if (i > 8) blows();
      if (i > 14) whirls(3);
      if (i === 16) b.sfx(look.sounds[0], 0.9, storm.x);
      b.dimT = 0.14 * power; // (more would grey the storm)
      yield;
    }
    // 2. The storm tears at whoever is in it...
    pbThLetsGo(user);
    if (look.heart) {
      const at = pbLmOrbAtMouth(user, facing, user.bodyH * 0.3);
      pbStormBursts(b, { x: at.x, y: at.y + 8 }, 16, Math.max(10, user.bodyH * 0.35), {
        ...look.pieces,
        pictures: look.pieces.pictures.slice(0, 1),
      });
      b.sfx('lg13l_kiss_blow', 0.9, user.x);
    }
    power = 2; // (the heart is gone)
    b.shakeAdd(0.3);
    const last = Math.max(...Object.keys(HITS).map(Number));
    for (let i = 0; i <= last; i++) {
      follows(1.6);
      whirls(5);
      if (i < last - 14) blows();
      if (i % 6 === 0) b.fx.add({ x: storm.x + rng.range(-0.4, 0.4) * half, y: storm.y, z: rng.range(2, 14), life: 16, size: rng.range(3, 6), size1: 0.5, stops: look.flecks, shape: 'star', glow: 2 }); // prettier-ignore
      b.shakeAdd(0.02);
      b.dimT = 0.14;
      if (i in HITS) {
        const isLast = i === last;
        // 3. ... and bursts.
        if (isLast) {
          pbStormBursts(b, storm, high, half, look.pieces);
          b.fx.add({ x: storm.x, y: storm.y, life: 22, size: half * 0.5, size1: half * 2.4, stops: look.gusts, shape: 'ring', layer: 'ground', width: 4, add: true, squash: 0.5 }); // prettier-ignore
          b.sfx(look.sounds[1], 1, storm.x);
          b.flash(look.light, 0.2, 6);
          b.shakeAdd(0.6);
          if (look.scorches) b.decals.scorch(storm.x, storm.y, half * 0.7);
        }
        for (const foe of pbLmFoesNear(b, user, target, storm, half * 0.7)) {
          const { status, ...blow } = look.blow;
          const hurt = b.hit(user, foe, move, { frac: HITS[i], kb: isLast ? 3.5 : 0, kbAng: isLast && foe !== target ? pbLmAngle(storm, foe) : facing, hitstop: isLast ? 11 : 4, shake: isLast ? 0.9 : 0.4, punch: isLast ? 0.18 : 0, ...blow, stream: !isLast, burst: false, impact: isLast, ...(isLast && status && { status }) }) || 0; // prettier-ignore
          dealt += hurt;
          if (isLast && hurt && look.side && pbLmCanHit(foe)) look.side(b, foe);
        }
      }
      yield;
    }
    if (!dealt) b.miss(target, move);
    pbTfRest(user);
    for (let i = 1; i <= FADES; i++) {
      Object.assign(storm, { wide: storm.wide + 0.06, alpha: 1 - i / FADES });
      yield;
    }
  } finally {
    for (const visual of visuals) visual.dead = true;
    b.loopStop(loop);
    pbThLooksBack(b, user);
    user.freezeFrame = null;
  }
}
