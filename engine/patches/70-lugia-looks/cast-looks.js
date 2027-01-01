// Engine patch 70-lugia-looks: Lugia's looks of moves it uses from where it is (what each shows: prelude.js).

/**
 * Where a ball of radius `r` hangs before its beak. Reared back (`isReared`: Blow 1, AirBlow 0), its wing sticks out further than its beak,
 * and the sheet's drawing of it, seen from the side, has its head marker down on the neck.
 */
function pbLsBeak(f, facing, r, isReared) {
  if (!isReared) return pbLmOrbAtMouth(f, facing, r, false);
  const head = f.pt('head'), k = f.scale, side = [1, 2].includes(f.dir) ? 1 : [6, 7].includes(f.dir) ? -1 : 0;
  return side ? { x: head.x + side * (6 * k + r), y: head.y - 7 * k } : { x: head.x + Math.cos(facing) * r, y: head.y + Math.sin(facing) * r };
}

/* ---------------------------------------------------------------------------------------------------------- Thunder Wave */

function* pbLsThunderWave(b, user, target, move, { glow }) {
  const k = user.scale, GATHER = 20, HOLDS = 18, SPEED = 9, sound = `tw${user.side}`;
  const lash = { facing: pbLmAngle(user, target), grow: 0, tip: null, spent: 0, hits: false };
  const mouth = () => pbLsBeak(user, lash.facing, 0, !lash.tip);
  const visual = pbLsVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, fx) => {
      if (user.hidden || lash.spent >= 1) return;
      const beak = mouth(), to = lash.hits ? pbLmBody(target) : lash.tip;
      const from = to ? { x: pbLmLerp(beak.x, to.x, lash.spent), y: pbLmLerp(beak.y, to.y, lash.spent) } : beak; // (spent, it runs out into the target)
      ctx.save();
      glow(ctx, from.x, from.y, 12 * k * lash.grow, PB_PK_LIGHT, 0.7);
      if (!to) pbPkDrawThreads(ctx, from, 1, 9 * k * lash.grow, 5, t, k * 0.35);
      else {
        glow(ctx, to.x, to.y, 12 * k, PB_PK_LIGHT, 0.6);
        pbPkDrawBolt(ctx, from, to, t, k * 0.35, 1); // a thinner bolt winds about it
        pbLsDrawLash(ctx, from, to, t, k * 0.75, fx.thunder.bolt);
        if (!lash.hits) pbPkDrawThreads(ctx, to, 2, 10 * k, 6, t, k * 0.35);
      }
      ctx.restore();
    },
  });
  try {
    // It rears back, lightning crackling at its beak...
    b.sfx('elec_charge', 0.8, user.x);
    for (let i = 0; i < GATHER; i++) {
      pbLsHold(user, 'AirBlow', 0);
      lash.facing = pbLmTurnTo(user, target, lash.facing, 0.2);
      lash.grow = pbLmChargeGrowth(i, GATHER);
      pbLmInflow(b, mouth(), PB_PK_STOPS, { near: 14, far: 38 });
      yield;
    }
    // ... and cracks its neck like a whip: the lash shoots out to where the target was going.
    pbLsHold(user, 'AirBlow', 1);
    b.sfx('zap', 0.9, user.x, 0.8);
    b.loopStart(sound, 'elec_loop', 0.35, user.x);
    lash.tip = { ...mouth(), r: 12 };
    b.threat(user, target, 'proj', lash.tip);
    const body = pbLmBody(target), way = pbLmAngle(lash.tip, { x: body.x + target.mvx * 10, y: body.y + target.mvy * 10 });
    for (let i = 0; i < Math.ceil((move.range[1] + 60) / SPEED) && !lash.hits; i++) {
      lash.tip.x += Math.cos(way) * SPEED;
      lash.tip.y += Math.sin(way) * SPEED;
      lash.hits = pbLmCanHit(target) && pbLmDistance(lash.tip, pbLmBody(target)) < 16 + target.radius * 0.6;
      if (!lash.hits) yield;
    }
    if (lash.hits) {
      // it winds round the target, which cannot move for it
      pbPkStrikes(b, target, 1.2);
      b.sfx('zap', 1, target.x, 0.7);
      if (b.rng.chance(0.9) && (b.applyStatus?.(b, target, 'par') ?? true)) {
        target.stagger = Math.max(target.stagger, 20);
        b.hitstopT = Math.max(b.hitstopT, 6);
      } else if (target.status !== 'par') pbLmSay(b, target, 'IT FAILED!', '#c8c8c8');
    } else b.miss(target, move);
    for (let i = 0; i < HOLDS; i++) {
      lash.spent = Math.max(0, (i - HOLDS + 7) / 6);
      if (lash.hits && i % 6 === 2) pbLsShockRing(b, target, k * 0.9);
      yield;
    }
    pbLmReleaseShot(user);
    for (let i = 0; i < 8; i++) yield;
  } finally {
    visual.dead = true;
    b.loopStop(sound);
    user.freezeFrame = null;
  }
}

/** A ring of lightning that runs up round fighter `f`, its far side behind it. */
function pbLsShockRing(b, f, k) {
  const LIFE = 14, wide = Math.max(f.radius * 1.5, f.bodyH * 0.6);
  for (const isNear of [false, true])
    pbLsVisual(b, {
      layer: 'depth',
      y: () => f.y + (isNear ? 1 : -1),
      owner: 'arena',
      life: LIFE,
      draw: (ctx, t, age) => {
        if (f.hidden) return;
        const y = f.y - f.z - (f.bodyH * age) / LIFE, turn = isNear ? 0 : Math.PI, draw = Math.floor(t / 2) * 17;
        const points = Array.from({ length: 9 }, (_, i) => {
          const a = turn + (i / 8) * Math.PI, r = wide * (0.9 + 0.3 * pbLmNoise(draw + i));
          return { x: f.x + Math.cos(a) * r, y: y + Math.sin(a) * r * 0.4 };
        });
        pbMtDrawLightning(ctx, points, k * 0.4, true, PB_PK_THREAD);
      },
    });
}

/* ----------------------------------------------------------------------------------------------------------- Water Pulse */

/** A ring of water that opens flat on the ground round (x, y): the sheet's halo, from its small rings to its wide ones. */
function pbLsPulseRing(b, x, y, k, wait) {
  const LIFE = 24;
  pbLsVisual(b, {
    layer: 'ground',
    owner: 'arena',
    life: wait + LIFE,
    draw: (ctx, t, age, fx) => {
      const u = (age - wait) / LIFE;
      if (u >= 0) pbFxPieceAt(ctx, pbFxOnce([4, 3, 2, 1, 0].map((n) => fx.halo.ring[n]), u * 1.6), { x, y: y + 4 * k }, k * (0.7 + 0.5 * u), { alpha: 3 * (1 - u) });
    },
  });
}

function* pbLsWaterPulse(b, user, target, move, { glow }) {
  const k = user.scale, RADIUS = 6.5 * k, rings = [];
  let isReared = true, last = null, way = pbLmAngle(user, target), flown = 0;
  yield* pbLmChargedOrb(b, user, target, move, glow, {
    from: ({ facing, k: power }) => pbLsBeak(user, facing, RADIUS * Math.max(0.1, power), isReared),
    gather: 26,
    radius: RADIUS,
    speed: 5,
    stops: PB_SS_STOPS.water,
    gatherSfx: [['rb9_water_charge', 0.8, 1]],
    fireSfx: [['rb9_water_whoomp', 1, 0.9]],
    // (its neck comes down with the ball in the last ticks, and it flies off from there)
    onGather: (i) => pbLsHold(user, 'Blow', (isReared = i < 23) ? 1 : 2),
    hold: () => pbLsHold(user, 'Blow', 2),
    under(ctx, t) {
      for (const ring of rings) {
        const u = (t - (ring.since ??= t)) / 22;
        if (u < 1) pbWaterRing(ctx, ring.x, ring.y, ring.way, RADIUS * (0.8 + 0.9 * u), 1.6 * (1 - u), t, ring.x);
      }
    },
    drawOrb(ctx, p, r, t) {
      if (!PB_LS_FX.ready || r < 1) return;
      glow(ctx, p.x, p.y, r * 2.2, [70, 170, 255], 0.45);
      pbFxPieceAt(ctx, pbFxFrame(PB_LS_FX.sphere.ball, t, 4), p, (r * 2) / 25);
    },
    onFly(p) {
      if (last) way = Math.atan2(p.y - last.y, p.x - last.x);
      last = { x: p.x, y: p.y };
      if (flown++ % 5 === 1) rings.push({ x: p.x - Math.cos(way) * RADIUS, y: p.y - Math.sin(way) * RADIUS, way });
      pbLsHold(user, 'Blow', 2 + (Math.floor(flown / 3) % 5));
      b.fx.add({ x: p.x + b.vrng.range(-RADIUS, RADIUS) * 0.6, y: p.y + RADIUS * 0.6, vx: -Math.cos(way) * 0.8, vy: 0.4, grav: 0.12, life: 18, size: 2, stops: PB_SS_STOPS.water, shape: 'px', add: false });
    },
    hit: { frac: 1, kb: 3, hitstop: 11, shake: 0.7, punch: 0.1, launch: 1.8, flinch: 0.2, fx: 'water' },
    onHit() {
      pbLsSplash(b, target, k * 0.6, 22);
      for (const wait of [0, 6, 12]) pbLsPulseRing(b, target.x, target.y, k * 0.8, wait);
      b.sfx('rb9_water_crash', 0.9, target.x);
      b.wet(target.x, target.y + 1, 16);
    },
  });
}

/* ------------------------------------------------------------------------------------------------------------- Hurricane */

/** Its whirlwind's shades (pbWaterPixels): the air in it, dim and clear, and the gusts that whirl in it, from their heads to their tails. */
const PB_LS_STORM = { air: [[104, 146, 196], 0.28], haze: [[206, 228, 246], 0.13], 0: [[255, 255, 255], 0.95], 1: [[214, 236, 252], 0.85], 2: [[150, 192, 232], 0.7] }; // prettier-ignore

/**
 * One half of the storm, the one behind the target or (`isFront`) the one before it: gusts whirling round in a funnel, at all heights.
 * @param {{rise: number, alpha: number, gusts?: number}} storm  rise: 0..1, how high it stands by now; gusts: so many, 56 unless given
 * @param {number} height  in the storm's own pixels, `half` its half width at the top
 */
function pbLsDrawStorm(ctx, storm, height, half, t, isFront, shades) {
  const px = pbWaterPixels(), high = height * storm.rise, GUSTS = storm.gusts ?? 56;
  const wide = (v) => half * (0.2 + 0.8 * v ** 1.3) * (0.5 + 0.5 * storm.rise), sway = (v) => Math.sin(t * 0.13 + v * 3) * 3 * v;
  for (let row = 0; row < high; row++) {
    const v = row / high, r = wide(v) * 0.94;
    px.add(isFront ? 'haze' : 'air', Math.round(sway(v) - r), -row, Math.round(2 * r));
  }
  // (its mouth, seen from above: the far half of a round)
  for (let row = 1, deep = wide(1) * 0.28; !isFront && row < deep; row++) {
    const r = wide(1) * 0.94 * Math.sqrt(1 - (row / deep) ** 2);
    px.add('air', Math.round(sway(1) - r), -Math.ceil(high) - row + 1, Math.round(2 * r));
  }
  for (let n = 0; n < GUSTS; n++) {
    // (those at the top are the longest: they make its rim)
    const v = ((n + 0.5) / GUSTS) ** 0.9, r = wide(v) * (0.92 + 0.26 * pbWaterHash(n)), long = 1.1 + 1.5 * pbWaterHash(n + 50) * v + 0.5 * v;
    const head = pbWaterHash(n + 90) * Math.PI * 2 + t * (0.2 + 0.12 * pbWaterHash(n + 130)), steps = Math.ceil(long * r);
    for (let i = 0; i <= steps; i++) {
      const u = i / steps, a = head - long * u;
      if (Math.sin(a) > 0 !== isFront) continue;
      const y = -v * high + Math.sin(a) * r * 0.3 + 4 * u;
      px.add(u < 0.35 ? 0 : u < 0.7 ? 1 : 2, Math.round(sway(v) + Math.cos(a) * r), Math.round(y));
      if (n % 3 && u > 0.08 && u < 0.7) px.add(1, Math.round(sway(v) + Math.cos(a) * r), Math.round(y) + 1);
    }
  }
  px.draw(ctx, shades, storm.alpha);
}

/** Puts the whirlwind `storm` ({ x, y, rise, wide, alpha }) up, half of it behind who stands in it: `half` wide, in pixels `k` large. Returns its visuals. */
function pbLsRaiseStorm(b, storm, height, half, k, shades = PB_LS_STORM) {
  return [false, true].map((isFront) =>
    b.visual({
      layer: 'depth',
      owner: 'arena',
      y: () => storm.y + (isFront ? 1.5 : -1.5),
      draw: (ctx, t) => {
        ctx.save();
        ctx.translate(storm.x, storm.y + 3);
        ctx.scale(k, k);
        pbLsDrawStorm(ctx, storm, height / k, (half * storm.wide) / k, t, isFront, shades);
        ctx.restore();
      },
    }),
  );
}

/** `holds`: puts it in quarter `n` (0..3) of a beat of its wings. */
function* pbLsHurricane(b, user, target, move, { glow, confuse }, holds = (n) => pbLsHold(user, 'Flap', n)) {
  const rng = b.vrng, k = user.scale * 0.65, GATHER = 34, BLOWS = 18, CARRIES = 64, CLOSES = 10;
  // (as high as it is itself, or as a larger target, and round all of that one, in pixels nearly as large as its own)
  const storm = { x: target.x, y: target.y, rise: 0, wide: 1, alpha: 1 }, height = Math.max(user.bodyH, target.bodyH) * 1.15, size = Math.max(height / 2.1, target.radius * 1.8);
  const visuals = pbLsRaiseStorm(b, storm, height, size, k);
  visuals.push(b.visual({ layer: 'ground', owner: 'arena', draw: (ctx) => glow(ctx, storm.x, storm.y, size * 1.6 * storm.rise, [190, 225, 255], 0.35 * storm.alpha) }));
  /** It beats its wings, `ticks` a beat. */
  const beat = (i, ticks) => {
    holds(Math.floor((i * 4) / ticks) % 4);
    if (i % ticks === 0) b.sfx('wing_flap', 0.9, user.x, 0.8);
  };
  /** What the wind whirls round it: streaks, and dust off the ground. */
  const swirl = (count) => {
    for (let n = 0; n < count; n++) {
      const a = rng.range(0, Math.PI * 2), high = rng.range(0, 1) * storm.rise, r = size * (0.5 + high);
      b.fx.add({ x: storm.x + Math.cos(a) * r, y: storm.y + Math.sin(a) * r * 0.35, z: high * height, vx: -Math.sin(a) * 4, vy: Math.cos(a) * 1.4, vz: rng.range(0.5, 1.6), life: rng.int(10, 18), size: rng.range(1.4, 2.6), stops: high < 0.15 ? PB_CM_DUST : PB_LS_STOPS.storm, shape: 'streak', stretch: 3 });
    }
  };
  const struck = (frac, more) => b.hit(user, target, move, { frac, kb: 0, fx: 'wind', burst: false, impact: false, ...more }) || 0;
  let dealt = 0, facing = pbLmAngle(user, target);
  // (both of them, and the storm over the target, are to be seen)
  b.camWide = { x: (user.x + target.x) / 2, y: Math.min(user.y, target.y) - 45, l: Math.abs(user.x - target.x) / 2 + 80, t: Math.abs(user.y - target.y) / 2 + 150, b: Math.abs(user.y - target.y) / 2 + 80, owner: user };
  try {
    // 1. It beats its wings, harder and harder; the sky darkens and the air is drawn to it.
    b.threat(user, target, 'proj');
    b.sfx('og11_wind_bed', 0.6, user.x);
    for (let i = 0; i < GATHER; i++) {
      const u = (i + 1) / GATHER;
      facing = pbLmTurnTo(user, target, facing, 0.2);
      beat(i, i < 18 ? 14 : 9);
      for (let n = 0; n < 2; n++) pbLmInflow(b, pbLmBody(user), PB_LS_STOPS.storm, { near: user.bodyH * 0.7, far: user.bodyH * 1.6, shape: 'streak' });
      b.dimT = 0.22 * u;
      b.shakeAdd(0.012);
      yield;
    }
    // 2. The wind blows across, and rises round the target.
    b.sfx('mf4_typhoon', 0.8, user.x);
    const isNear = pbLmCanHit(target) && pbLmDistance(user, target) <= move.range[1] + 40;
    Object.assign(storm, isNear ? { x: target.x, y: target.y } : { x: user.x + Math.cos(facing) * 80, y: user.y + Math.sin(facing) * 40 });
    for (let i = 0; i < BLOWS; i++) {
      beat(i, 9);
      storm.rise = (0.8 * (i + 1)) / BLOWS;
      const from = pbLmBody(user), way = pbLmAngle(from, { x: storm.x, y: storm.y - 30 });
      for (let n = 0; n < 5; n++) {
        const off = rng.range(-0.6, 0.6) * user.bodyH, speed = rng.range(8, 12);
        b.fx.add({ x: from.x - Math.sin(way) * off, y: from.y + Math.cos(way) * off, vx: Math.cos(way) * speed, vy: Math.sin(way) * speed, life: Math.ceil(pbLmDistance(from, storm) / speed), size: rng.range(1.6, 3), stops: PB_LS_STOPS.storm, shape: 'streak', stretch: 4 });
      }
      swirl(3);
      if (pbLmCanHit(target) && isNear) pbLmStep(b, storm, pbLmAngle(storm, target), Math.min(2.4, pbLmDistance(storm, target)));
      b.dimT = 0.22;
      yield;
    }
    const isCaught = pbLmCanHit(target) && isNear && pbLmDistance(storm, target) < target.radius + 22, floor = target.z;
    const blows = isCaught && struck(0.12, { hitstop: 6, shake: 0.6, punch: 0.1 }) > 0;
    if (blows) {
      dealt = 1;
      pbLmSay(b, target, 'CAUGHT IN THE VORTEX!', '#dcf0ff');
    }
    // 3. It carries the target round and round, tearing at it...
    for (let i = 0; i < (isCaught ? CARRIES : 24); i++) {
      beat(i, 12);
      storm.rise = Math.min(1, storm.rise + 0.03);
      swirl(4);
      if (!isCaught) storm.alpha = 1 - i / 24;
      else if (pbLmCanHit(target)) {
        storm.x = pbLmLerp(storm.x, target.x, 0.3);
        storm.y = pbLmLerp(storm.y, target.y, 0.3);
        target.z = floor + Math.min(20, (i + 1) * 0.7) + 2.5 * Math.sin(i * 0.3);
        target.vz = 0;
        target.face(i * 0.45);
        if (i % 13 === 6 && dealt < 6 && struck(0.12, { hitstop: 3, shake: 0.3, stream: true })) dealt++;
      }
      b.shakeAdd(0.016);
      b.dimT = 0.22;
      yield;
    }
    if (isCaught) {
      // 4. ... draws together, and throws it out.
      for (let i = 0; i < CLOSES; i++) {
        beat(i, CLOSES);
        storm.wide = 1 - (0.45 * (i + 1)) / CLOSES;
        if (pbLmCanHit(target)) {
          target.z = floor + 20 + i * 0.8;
          target.vz = 0;
          target.face(i * 0.9);
        }
        b.shakeAdd(0.03);
        yield;
      }
      if (pbLmCanHit(target) && struck(0.4, { kb: 6.2, kbAng: pbLmAngle(user, target), hitstop: 14, shake: 1.1, punch: 0.22, launch: 2, impact: true })) {
        dealt++;
        if (b.rng.chance(0.3)) confuse(b, target);
      }
      b.sfx('rg37md_hu_burst', 1, storm.x);
      b.flash([225, 242, 255], 0.16, 4);
      pbLmBurst(b, target, { stops: PB_LS_STOPS.storm, count: 34, ring: 110, speed: [2, 6], size: [1.6, 3], shape: 'streak' });
    }
    pbTfRest(user);
    for (let i = 0; i < 20; i++) {
      if (isCaught) Object.assign(storm, { wide: 0.55 + 0.09 * i, alpha: 1 - (i + 1) / 20 });
      b.dimT = 0.22 * (1 - i / 20);
      yield;
    }
    if (!dealt) b.miss(target, move);
  } finally {
    for (const visual of visuals) visual.dead = true;
    if (b.camWide?.owner === user) b.camWide = null;
    user.freezeFrame = null;
  }
}

/* --------------------------------------------------------------------------------------------------------------- Reflect */

/** Its wall (pbLsDrawPanel): the sheet's panel, taller than Lugia, of golden glass and seen a little from the side. */
const PB_LS_WALL = { w: 30, h: 58, size: 1.15, ahead: 1.5, slope: 0.22, fill: 'rgba(255,196,84,0.5)', rim: '#a8641a', shine: '#fff6d8' };

function* pbLsReflect(b, user, target, move, { glow, screen }) {
  const wall = { open: 0, shut: 0, flash: 0 }, way = pbLmAngle(user, target), SET = 28, STANDS = 50;
  const front = () => ({ x: user.x + Math.cos(way) * user.radius * PB_LS_WALL.ahead, y: pbLmBody(user).y });
  const visual = b.visual({
    layer: 'top',
    draw: (ctx, t) => {
      if (user.hidden) return;
      const at = front();
      if (wall.shut < 1) glow(ctx, at.x, at.y, user.bodyH * (0.5 + 0.5 * wall.open + 0.4 * wall.flash), [255, 200, 110], 0.35 + 0.15 * wall.flash);
      pbLsDrawPanel(ctx, user, way, wall.open, wall.shut, t, PB_LS_WALL);
    },
  });
  try {
    user.face(way);
    b.sfx('psy_loop', 0.45, user.x, 0.7);
    for (let i = 0; i < STANDS + 8; i++) {
      pbLsHold(user, 'Guard', 0);
      if (i < 14) pbLmInflow(b, front(), PB_LS_STOPS.gold, { near: 20, far: 60, size: [1.6, 3] });
      if (i === 12) b.sfx('dbme_reflect_set', 1, user.x);
      wall.open = Math.max(0, Math.min(1, (i - 11) / 9));
      if (i === SET) {
        // it stands: it guards the whole side
        wall.flash = 1;
        screen(b, user, 'reflect');
        pbLmSay(b, user, 'REFLECT RAISED PHYSICAL DEFENSE!', '#ffd9a0');
        pbLmSparks(b, front(), PB_LS_STOPS.gold, 24, [2, 5]);
        b.sfx('shell_hit', 0.5, user.x, 0.7);
        b.flash([255, 210, 140], 0.08, 5);
      }
      wall.flash *= 0.88;
      wall.shut = Math.max(0, (i - STANDS + 1) / 8);
      yield;
    }
    pbLmReleaseShot(user);
    for (let i = 0; i < 6; i++) yield;
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}
