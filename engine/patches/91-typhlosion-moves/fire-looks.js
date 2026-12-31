// Engine patch 91-typhlosion-moves: Typhlosion's fire from afar (what each shows: prelude.js). Each keeps its move's own rules.

/* -------------------------------------------------------------------------------------------------------------- Eruption */

function* pbTyEruption(b, user, target, move, { glow }) {
  const k = user.scale, rng = b.vrng, fire = pbTyIsHisui(user) ? PB_TY_GHOST_FIRE : PB_TY_FIRE, GATHER = 40, GAP = 6, FLIES = 32, HIGH = 105 * k;
  // (the engine's rules: weaker the less HP it has, and fewer rocks)
  const blow = { ...move, power: move.powerFor(user) }, count = 3 + Math.round((4 * user.hp) / user.maxHp), LASTS = 6 + count * GAP;
  const rocks = [], column = { power: 0, high: 0 };
  let facing = pbLmAngle(user, target), dealt = 0;
  const visuals = [
    // (behind it: it stands before the column, as on the sheet, and is seen)
    pbTyVisual(b, {
      layer: 'depth',
      y: () => user.y - 1,
      owner: 'arena',
      pbFlame: fire.flame,
      draw: (ctx, t, age, { eruption }) => {
        if (user.hidden || column.power <= 0.02) return;
        const at = pbTyCollar(user);
        glow(ctx, at.x, at.y, 46 * k * column.power, fire.glow, 0.7);
        const r = k * (2 + 5 * column.power);
        for (let n = 0, y = 0; y <= column.high; n++, y = n * r * 0.8) pbChDrawFuel(ctx, fire, { x: at.x + Math.sin(t * 0.5 - n * 0.7) * 1.6 * k, y: at.y - y }, r * (1 - (0.35 * y) / HIGH) * (y && column.high < HIGH * 0.9 ? 1 - (0.5 * y) / column.high : 1));
        if (column.high) pbFxFireAt(ctx, eruption[fire.column][1], { x: user.x, y: user.y + 3 * k }, k * column.power, { flip: t % 6 < 3 });
      },
    }),
    pbTyVisual(b, {
      layer: 'top',
      owner: 'arena',
      pbFlame: fire.flame,
      draw: (ctx, t, age, { rock }) => {
        for (const { x, y, z, spin, piece, isFlying } of rocks) {
          if (!isFlying) continue;
          const middle = { x, y: y - z };
          pbChDrawFuel(ctx, fire, { x, y: y - z - 4 * k }, 12 * k, Math.PI / 2, 1.3);
          pbFlameOver(ctx, (over) => pbFxPieceAt(over, rock.thrown[piece], middle, k, { angle: spin }));
        }
      },
    }),
  ];
  try {
    // The fire on its collar swells, and the ground under it cracks...
    b.sfx('fire_charge', 1, user.x, 0.75);
    b.sfx('quake', 0.5, user.x);
    b.threat(user, target, 'proj', {});
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.2);
      if (i < 26) pbLsHold(user, 'CollarLit', i < 4 ? 0 : 1 + (Math.floor(i / 11) % 2));
      else pbLsHold(user, 'CollarFlare', 0);
      column.power = 0.6 * pbLmChargeGrowth(i, GATHER);
      pbLmInflow(b, pbTyCollar(user), fire.stops, { near: 20, far: 46, size: [1, PB_FLAME_SPARK] });
      if (i % 9 === 8) b.decals.crack(user.x, user.y + 2, (6 + i / 3) * k, rng.range(0, Math.PI * 2));
      b.dimT = 0.35 * column.power;
      b.shakeAdd(0.03 * column.power);
      yield;
    }
    // ... and it shoots up, throwing out molten rocks.
    b.sfx('vr44f_eruption', 1, user.x);
    b.sfx('og11_quake_sub', 0.7, user.x);
    b.flash(fire.light, 0.18, 6);
    b.shakeAdd(1.1);
    for (let i = 0; i < LASTS + FLIES + 4; i++) {
      const isErupting = i < LASTS + 6;
      if (i < LASTS + 18) pbLsHold(user, 'CollarFlare', 1 + (Math.floor(i / 4) % 2));
      else pbLsHold(user, 'CollarFlare', 3);
      column.power = isErupting ? 1 : Math.max(0, column.power - 0.12);
      column.high = isErupting ? Math.min(HIGH, column.high + 14 * k) : column.high * 0.85;
      if (isErupting) {
        pbTfPuffs(b, { x: pbTyCollar(user).x, y: pbTyCollar(user).y - column.high }, -Math.PI / 2, 2, { speed: 1.6, spread: 9 * k, size: [2, 4], fire: fire.flame, stops: fire.stops });
        b.shakeAdd(0.05);
      }
      const n = (i - 6) / GAP;
      if (n >= 0 && n < count && Number.isInteger(n)) {
        // (the first is aimed at the target, the others round it)
        const a = rng.range(0, Math.PI * 2), off = n ? rng.range(4, 14) : 0, from = pbTyCollar(user);
        const to = { x: user.x + Math.cos(facing) * 90, y: user.y + Math.sin(facing) * 60 };
        rocks.push({ since: i, from: { x: from.x, y: user.y }, rises: user.y - from.y + HIGH * 0.5, to, aside: { x: Math.cos(a) * off, y: Math.sin(a) * off * 0.6 }, x: from.x, y: user.y, z: 0, spin: 0, turns: rng.range(-0.3, 0.3), piece: n % 3, isFlying: true });
        b.sfx('fireball_launch', 0.4, user.x, 0.8 + 0.05 * n);
      }
      for (const rock of rocks) {
        if (!rock.isFlying) continue;
        const u = (i - rock.since) / FLIES;
        // (it is after the target on its way up; as it comes down, it can be got out of the way of)
        if (u < 0.7 && pbLmCanHit(target)) rock.to = { x: target.x + rock.aside.x, y: target.y + rock.aside.y };
        Object.assign(rock, { x: pbLmLerp(rock.from.x, rock.to.x, u), y: pbLmLerp(rock.from.y, rock.to.y, u), z: rock.rises * (1 - u) + 4 * 62 * k * u * (1 - u), spin: rock.spin + rock.turns });
        if (i % 2) pbTfPuffs(b, { x: rock.x, y: rock.y - rock.z }, -Math.PI / 2, 1, { speed: 0.6, spread: 4 * k, size: [1.8, 3.2], fire: fire.flame, stops: fire.stops });
        if (u < 1) continue;
        rock.isFlying = false;
        const isLast = rock === rocks[count - 1], isHit = pbLmCanHit(target) && target.z < 34 && pbLmDistance(rock.to, target) < target.radius + 18 * k;
        if (isHit) dealt += b.hit(user, target, blow, { frac: (move.rkPerUse ?? 1) / count, kb: isLast ? 3.4 : 1.2, kbAng: facing, hitstop: isLast ? 13 : 5, shake: isLast ? 1.1 : 0.5, punch: isLast ? 0.22 : 0.06, fx: 'fire', burst: false, impact: isLast, light: 0.3, status: pbTyIsHisui(user) ? undefined : { s: 'brn', p: 0.1 } }) || 0;
        pbTyGroundFire(b, `eruption.${fire.column}`, rock.to.x, rock.to.y + 2, k * 0.8, { ticks: 5, flame: fire.flame, flip: rock.piece === 1 });
        b.decals.scorch(rock.to.x, rock.to.y, 9);
        b.decals.crater(rock.to.x, rock.to.y, 5);
        if (fire.flame === 'fire') b.fireAt(rock.to.x, rock.to.y, 14);
        b.sfx('vr44f_bomb', isHit ? 0.9 : 0.6, rock.to.x, rng.range(0.9, 1.1));
        b.shakeAdd(isHit ? 0.5 : 0.3);
      }
      b.dimT = isErupting ? 0.35 : 0;
      yield;
    }
    if (!dealt) b.miss(target, move);
    pbTfRest(user);
    for (let i = 0; i < 12; i++) yield;
  } finally {
    for (const visual of visuals) visual.dead = true;
    user.freezeFrame = null;
  }
}

/* -------------------------------------------------------------------------------------------------------------- Overheat */

function* pbTyOverheat(b, user, target, move, { glow, slam }) {
  const k = user.scale, GATHER = 48, HOLDS = 46, SPEED = 12, STEP = 16 * k, heat = { power: 0, isGathering: true }, blaze = { way: 0, len: 0, tail: 0 }, sound = `ty${user.side}`;
  let facing = pbLmAngle(user, target), blows = 0, struckAt = 0;
  const visuals = [
    pbTyVisual(b, {
      layer: 'depth',
      y: () => user.y - 0.5,
      pbFlame: 'fire',
      draw: (ctx, t, age, fx) => {
        if (user.hidden || heat.power <= 0.02) return;
        const at = pbTfMiddle(user);
        glow(ctx, at.x, at.y, 60 * k * heat.power, PB_FIRE_GLOW, 0.6);
        pbTyDrawCrown(ctx, fx, user, heat.power, t);
      },
    }),
    pbTyVisual(b, {
      layer: 'top',
      owner: 'arena',
      pbFlame: 'fire',
      draw: (ctx, t, age, fx) => {
        if (user.hidden || !blaze.len) return;
        // one great cone of fire, and blaze after blaze breaking out of its two sides, each larger than the last
        const mouth = user.pt('head'), up = pbFxToward(blaze.way, true), down = { flip: !up.flip, angle: up.angle + Math.PI };
        const [cos, sin] = [Math.cos(blaze.way), Math.sin(blaze.way)], wide = (far) => k * (5 + Math.min(27, far * 0.2));
        for (let far = blaze.tail * blaze.len, n = Math.round(far / STEP); far < blaze.len; far += STEP, n++) {
          const at = { x: mouth.x + cos * far, y: mouth.y + sin * far }, sway = Math.sin(t * 0.35 - n * 0.9) * wide(far) * 0.12;
          for (const [side, how] of [[-1, up], [1, down]]) {
            const off = side * wide(far) * 0.3, edge = { x: at.x - sin * off, y: at.y + cos * off };
            pbFxFireAt(ctx, fx.blaze.out[2 + ((Math.floor(t / 4) + n) % 4)], edge, (wide(far) / 32) * 0.95, how);
          }
          pbChDrawFuel(ctx, PB_TY_FIRE, { x: at.x - sin * sway, y: at.y + cos * sway }, wide(far), blaze.way, 1.15);
        }
      },
    }),
  ];
  try {
    // Fire breaks out of the ground round it, higher and higher, as it draws its head back...
    b.sfx('inhale', 0.7, user.x, 0.7);
    b.sfx('fire_charge', 1, user.x, 0.6);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.2);
      if (i < GATHER - 14) pbLsHold(user, 'CollarFlare', i < 6 ? 0 : 1 + (Math.floor(i / 4) % 2));
      else pbLsHold(user, 'HeadThrow', i < GATHER - 9 ? 1 : 2);
      heat.power = pbLmChargeGrowth(i, GATHER);
      for (let n = 0; n < 2; n++) pbLmInflow(b, pbTfMiddle(user), PB_FIRE_EMBERS, { near: 24, far: 54, size: [1, PB_FLAME_SPARK] });
      if (i > 16 && i % 4 === 0) pbMtRim(user, [255, 200 - i, 90]);
      if (i === 16 || i === 32) {
        b.sfx('flame_start', 0.6, user.x, 0.7 + i * 0.01);
        b.decals.scorch(user.x, user.y, 6 + i / 4);
      }
      b.dimT = 0.4 * heat.power;
      b.shakeAdd(0.004 + 0.018 * heat.power);
      yield;
    }
    // ... and it lets all of it out.
    b.threat(user, target, 'proj', user.pt('head'));
    pbLsHold(user, 'HeadThrow', 3);
    yield;
    yield;
    pbLsHold(user, 'HeadThrow', 4);
    b.sfx('st27pd2_flame_roar', 1, user.x, 0.8);
    b.sfx('explosion', 0.6, user.x, 0.8);
    b.loopStart?.(sound, 'flame_loop', 0.9, user.x);
    b.punch(0.2);
    b.flash([255, 190, 110], 0.2, 6);
    const reach = Math.max(150, Math.min(move.range[1] + 40, pbLmDistance(user.pt('head'), pbLmBody(target)) + 50));
    blaze.way = pbLmCanHit(target) ? pbLmAngle(user.pt('head'), pbLmBody(target)) : facing;
    for (let i = 0; i < HOLDS; i++) {
      const from = user.pt('head'), to = pbLmBody(target), far = pbLmDistance(from, to), isThere = pbLmCanHit(target) && far < reach + 20;
      pbLsHold(user, 'HeadThrow', 4 + (Math.floor(i / 4) % 2));
      if (isThere) {
        blaze.way += pbLmWrap(pbLmAngle(from, to) - blaze.way) * 0.15;
        user.face(blaze.way);
      }
      blaze.len = Math.min(reach, blaze.len + SPEED);
      blaze.tail = pbLmEaseOut(Math.max(0, (i - HOLDS + 10) / 10));
      heat.power = Math.max(0, 0.9 - i / 14);
      // (the engine's rules: a great blow, and three small ones while it burns)
      if (isThere && blaze.len >= far - target.radius) {
        if (!blows) {
          [blows, struckAt] = [1, i];
          b.hit(user, target, move, { frac: 0.53, kb: 3.2, kbAng: blaze.way, hitstop: 12, shake: 1, punch: 0.25, fx: 'fire', launch: 2.2, sureHit: true, status: { s: 'brn', p: 0.3 } });
          slam(b, target.x, target.y, 1.4, { ang: blaze.way, sfx: false, ringCol: '#ffd9a0' });
          pbTyGroundFire(b, 'eruption.up', target.x, target.y + 2, k * 1.2, { ticks: 5, from: 1 });
          b.sfx('explosion', 0.9, target.x, 0.7);
          b.decals.scorch(target.x, target.y, 20);
        } else if (blows < 4 && i - struckAt >= 11) {
          [blows, struckAt] = [blows + 1, i];
          b.hit(user, target, move, { frac: 0.045, kb: 0.4, kbAng: blaze.way, hitstop: 1, shake: 0.15, fx: 'fire', stream: true, sureHit: true });
        }
      }
      if (i % 2) pbTfPuffs(b, { x: from.x + Math.cos(blaze.way) * blaze.len * 0.8, y: from.y + Math.sin(blaze.way) * blaze.len * 0.8 }, blaze.way, 2, { speed: 2.4, spread: 18 * k, size: [2, 4.4] });
      if (i % 6 === 0) b.decals.scorch(user.x + Math.cos(blaze.way) * blaze.len * 0.6, user.y + Math.sin(blaze.way) * blaze.len * 0.6, 7);
      b.dimT = 0.35;
      b.shakeAdd(0.05);
      yield;
    }
    b.loopStop?.(sound);
    blaze.len = 0;
    if (!blows) b.miss(target, move);
    // It has nothing left.
    b.changeStage(user, 'spa', -2);
    pbLmSay(b, user, `${user.name}'S SP. ATK HARSHLY FELL!`, '#8ab0ff');
    yield* pbTyIsSpent(b, user, 40);
    pbTfRest(user);
  } finally {
    for (const visual of visuals) visual.dead = true;
    b.loopStop?.(sound);
    user.freezeFrame = null;
  }
}

/* ------------------------------------------------------------------------------------------------------------ Lava Plume */

/** A cloud of burning ash bursting at `at`, and tearing apart as it goes the way `way` points (`speed` px a tick at first); isBehind: behind
 *  who stands there. */
function pbTyAshCloud(b, at, k, { way = 0, speed = 0, ticks = 3, layer = 'depth', flip = false, isBehind = false } = {}) {
  const life = 7 * ticks, { x, y } = at;
  pbTyVisual(b, {
    layer,
    y: () => y + (isBehind ? -6 * k : 3),
    owner: 'arena',
    pbFlame: 'fire',
    life,
    draw: (ctx, t, age, { plume }) => {
      const gone = speed * life * 0.45 * pbLmEaseOut(age / life);
      pbFxFireAt(ctx, plume.cloud[Math.min(6, Math.floor(age / ticks))], { x: x + Math.cos(way) * gone, y: y + Math.sin(way) * gone * 0.6 }, k * Math.min(1, 0.5 + age / 8), { flip });
    },
  });
  for (let n = 0; n < 2; n++) b.fx.add({ x: x + b.vrng.range(-6, 6), y: y - 4, vx: Math.cos(way) * speed * 0.3, vy: -b.vrng.range(0.4, 0.9), drag: 0.02, life: b.vrng.int(30, 46), size: 3, size1: 9, stops: PB_TY_SMOKE, shape: 'pxpuff', add: false });
}

function* pbTyLavaPlume(b, user, target, move, { glow, slam }) {
  const k = user.scale, GATHER = 28, RUN = 12, FLIES = 20, CLOUDS = 9, heat = { power: 0 }, lumps = [];
  let facing = pbLmAngle(user, target), dealt = 0;
  const visuals = [
    pbTyVisual(b, {
      layer: 'depth',
      y: () => user.y - 0.5,
      pbFlame: 'fire',
      draw: (ctx, t, age, fx) => {
        if (user.hidden || heat.power <= 0.02) return;
        const at = pbTfMiddle(user);
        glow(ctx, at.x, at.y, 50 * k * heat.power, PB_FIRE_GLOW, 0.6);
        pbTyDrawCrown(ctx, fx, user, heat.power * 0.66, t);
      },
    }),
    pbTyVisual(b, {
      layer: 'top',
      owner: 'arena',
      pbFlame: 'fire',
      draw: (ctx, t, age, { plume }) => {
        for (const { x, y, z, isFlying, spin } of lumps) if (isFlying) pbFxFireAt(ctx, plume.cloud[0], { x, y: y - z }, k * 0.42, { angle: spin });
      },
    }),
  ];
  try {
    // It turns on the spot, its collar flaring...
    b.sfx('fire_charge', 0.8, user.x, 0.7);
    b.sfx('whirl', 0.5, user.x, 0.7);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.2);
      pbLsHold(user, 'FlareSpin', i < 5 ? 0 : 1 + (Math.floor((i - 5) / 2) % 9));
      heat.power = pbLmChargeGrowth(i, GATHER);
      pbLmInflow(b, pbTfMiddle(user), PB_FIRE_EMBERS, { near: 18, far: 44, size: [1, PB_FLAME_SPARK] });
      b.dimT = 0.2 * heat.power;
      b.shakeAdd(0.012 + 0.03 * heat.power);
      yield;
    }
    // ... and burning ash bursts out of it all round.
    const at = { x: user.x, y: user.y }, near = 50 + user.radius, isNear = pbLmCanHit(target) && target.z < 90 && pbLmDistance(at, target) - target.radius * 0.6 < near;
    b.sfx('explosion', 0.9, user.x, 0.75);
    b.sfx('lm17pb_magma_land', 0.8, user.x, 0.9);
    b.flash([255, 140, 60], 0.16, 6);
    b.punch(0.12);
    slam(b, at.x, at.y, 1.1, { sfx: false, ringCol: '#ffb070' });
    b.decals.scorch(at.x, at.y, 22);
    pbTyAshCloud(b, { x: at.x, y: at.y - 8 * k }, k * 1.15, { ticks: 3, isBehind: true });
    for (let n = 0; n < CLOUDS; n++) {
      const way = facing + ((n + 0.5) / CLOUDS) * Math.PI * 2;
      pbTyAshCloud(b, { x: at.x + Math.cos(way) * 10 * k, y: at.y + Math.sin(way) * 7 * k }, k * 0.55, { way, speed: near / 14, ticks: 4, flip: n % 2 > 0 });
    }
    // (the engine's rules: what the ring reaches is struck by it, and by two lumps after it; else there are three)
    const parts = isNear ? [0.3, 0.3] : [0.34, 0.33, 0.33];
    for (let i = 0; i < 10 + parts.length * 11 + FLIES + 6; i++) {
      heat.power = Math.max(0, 1 - i / 14);
      pbLsHold(user, 'FlareSpin', i < 24 ? 1 + (Math.floor(i / 3) % 9) : 10);
      if (i === 5 && isNear && pbLmCanHit(target)) dealt += b.hit(user, target, move, { frac: 0.4, kb: 2.2, kbAng: pbLmAngle(at, target), hitstop: 6, shake: 0.5, fx: 'fire', status: { s: 'brn', p: 0.12 } }) || 0;
      const n = (i - RUN) / 11;
      if (n >= 0 && n < parts.length && Number.isInteger(n)) {
        const to = pbLmCanHit(target) ? { x: target.x + target.mvx * 10, y: target.y + target.mvy * 10 } : { x: at.x + Math.cos(facing + n - 1) * near, y: at.y + Math.sin(facing + n - 1) * near * 0.6 };
        lumps.push({ n, since: i, from: { x: user.x, y: user.y }, to, x: user.x, y: user.y, z: user.bodyH * 0.7, spin: 0, isFlying: true });
        b.sfx('fireball_launch', 0.5, user.x, 0.8);
      }
      for (const lump of lumps) {
        if (!lump.isFlying) continue;
        const u = (i - lump.since) / FLIES;
        Object.assign(lump, { x: pbLmLerp(lump.from.x, lump.to.x, u), y: pbLmLerp(lump.from.y, lump.to.y, u), z: user.bodyH * 0.7 * (1 - u) + 4 * 34 * k * u * (1 - u), spin: lump.spin + 0.2 });
        pbTfPuffs(b, { x: lump.x, y: lump.y - lump.z }, -Math.PI / 2, 1, { speed: 0.5, spread: 4 * k, size: [2, 3.6] });
        if (u < 1) continue;
        lump.isFlying = false;
        pbTyAshCloud(b, { x: lump.to.x, y: lump.to.y - 4 * k }, k * 1.05, { ticks: 4, flip: lump.n % 2 > 0 });
        b.decals.scorch(lump.to.x, lump.to.y, 9);
        b.fireAt(lump.to.x, lump.to.y, 10);
        b.sfx('vr44f_bomb', 0.7, lump.to.x, 1.1);
        b.shakeAdd(0.3);
        if (pbLmCanHit(target) && target.z < 90 && pbLmDistance(lump.to, target) < target.radius + 14 * k) dealt += b.hit(user, target, move, { frac: parts[lump.n], kb: 1.2, kbAng: pbLmAngle(user, target), hitstop: 5, shake: 0.4, fx: 'fire', status: { s: 'brn', p: 0.1 } }) || 0;
      }
      yield;
    }
    if (!dealt) b.miss(target, move);
    pbTfRest(user);
    for (let i = 0; i < 8; i++) yield;
  } finally {
    for (const visual of visuals) visual.dead = true;
    user.freezeFrame = null;
  }
}

/* ------------------------------------------------------------------------------------------------------------ Blast Burn */

function* pbTyBlastBurn(b, user, target, move, { glow, slam }) {
  const k = user.scale, GATHER = 36, RUN = 22, RESTS = 60, fire = { power: 0 }, whirl = { at: null, since: 0, k };
  let facing = pbLmAngle(user, target);
  const visuals = [
    pbTyVisual(b, {
      layer: 'depth',
      y: () => user.y - 0.5,
      pbFlame: 'fire',
      draw: (ctx, t, age, fx) => {
        if (fire.power <= 0.02 || user.hidden) return;
        const at = pbTfMiddle(user);
        glow(ctx, at.x, at.y, 60 * k * fire.power, PB_FIRE_GLOW, 0.6);
        pbTyDrawCrown(ctx, fx, user, fire.power, t);
      },
    }),
    pbTyVisual(b, {
      layer: 'top',
      owner: 'arena',
      draw: (ctx, t, age, { whirl: { up } }) => {
        const piece = whirl.at && up[Math.floor((b.tick - whirl.since) / 5)];
        if (piece) pbFxPieceAt(ctx, piece, whirl.at, whirl.k);
      },
    }),
  ];
  try {
    // It raises its arm, all its fire breaking out round it...
    b.sfx('st27pd2_flame_inhale', 0.6, user.x, 0.9);
    b.sfx('fire_charge', 0.8, user.x, 0.7);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.25);
      if (i < 22) pbLsHold(user, 'CollarFlare', i < 5 ? 0 : 1 + (Math.floor(i / 4) % 2));
      else pbLsHold(user, 'ArmDrop', 0);
      fire.power = pbLmChargeGrowth(i, GATHER);
      for (let n = 0; n < 2; n++) pbLmInflow(b, pbTfMiddle(user), PB_FIRE_EMBERS, { near: 24, far: 54, size: [1, PB_FLAME_SPARK] });
      if (i % 8 === 7) b.decals.scorch(user.x, user.y, 5 + i / 4);
      b.dimT = 0.35 * fire.power;
      b.shakeAdd(0.015 * fire.power);
      yield;
    }
    // ... and strikes the ground: a fissure of fire runs to the target...
    const way = pbLmCanHit(target) ? pbLmAngle(user, target) : facing, from = { x: user.x + Math.cos(way) * user.radius, y: user.y + Math.sin(way) * user.radius * 0.6 + 1 };
    const to = pbLmCanHit(target) ? { x: target.x, y: target.y + 1 } : { x: from.x + Math.cos(way) * 90, y: from.y + Math.sin(way) * 50 };
    b.threat(user, target, 'proj', { ...from });
    pbLsHold(user, 'ArmDrop', 1);
    slam(b, from.x, from.y, 1, { sfx: false, ringCol: '#ffd9a0' });
    b.sfx('skull_impact', 0.8, user.x, 0.8);
    b.sfx('dbva_fire_slam', 0.8, user.x, 0.9);
    b.sfx('st27pd2_flame_roar', 0.7, user.x, 0.85);
    b.flash([255, 200, 120], 0.14, 4);
    b.shakeAdd(0.6);
    const far = pbLmDistance(from, to), STEPS = Math.max(4, Math.round(far / (15 * k)));
    for (let i = 1, n = 0; i <= RUN; i++) {
      if (i > 5) pbLsHold(user, 'ArmDrop', 2);
      fire.power = Math.max(0, 1 - i / 12);
      for (; n < STEPS && n / STEPS < i / RUN; n++) {
        const u = n / STEPS, x = pbLmLerp(from.x, to.x, u) + b.vrng.range(-3, 3) * k, y = pbLmLerp(from.y, to.y, u) + b.vrng.range(-2, 2) * k;
        b.decals.crack(x, y, 12 * k, way + b.vrng.range(-0.4, 0.4));
        pbTyGroundFire(b, 'pillar.up', x, y + 1, k * (0.7 + 0.35 * u), { ticks: 6, flip: n % 2 > 0 });
        pbTfPuffs(b, { x, y }, -Math.PI / 2, 2, { speed: 2, spread: 5, size: [1.6, 2.8], life: [10, 18] });
        if (n % 2 === 0) b.sfx('ap28mb_eb_fire', 0.45, x, 0.9 - u * 0.2);
      }
      b.shakeAdd(0.06);
      yield;
    }
    // ... and under it the ground breaks open: a column of fire, and a whirl of it winding up round.
    const isThere = pbLmCanHit(target) && pbLmDistance(target, to) < target.radius + 16 * k, size = Math.max(1, Math.min(1.9, (target.radius * 2.8) / (56 * k)));
    if (isThere) b.hit(user, target, move, { frac: 1, kb: 1.5, kbAng: way, hitstop: 16, shake: 1.4, punch: 0.32, fx: 'fire', launch: 5.5, burst: false, impact: true, status: { s: 'brn', p: 0.1 } });
    else b.miss(target, move);
    Object.assign(whirl, { at: { x: to.x, y: to.y + 6 * k }, since: b.tick, k: k * size });
    pbTyGroundFire(b, 'eruption.up', to.x, to.y - 1, k * 1.7 * size, { ticks: 8 });
    for (const [x, y, flip] of [[-24, -3, false], [24, -3, true], [-12, 6, true], [13, 7, false]]) pbTyGroundFire(b, 'pillar.up', to.x + x * k * size, to.y + y * k, k * 1.1, { ticks: 8, flip });
    pbTfPuffs(b, { x: to.x, y: to.y - 14 }, -Math.PI / 2, 26, { speed: 3, spread: 16 * k, size: [3, 5.4], life: [20, 38] });
    slam(b, to.x, to.y, 1.8, { sfx: false, ringCol: '#ffd9a0', chunks: 12 });
    b.flash([255, 190, 110], 0.28, 7);
    b.punch(0.2);
    b.decals.crater(to.x, to.y, 11);
    b.decals.scorch(to.x, to.y, 24);
    b.fireAt(to.x, to.y, 30);
    b.sfx('aa12k_final_boom', 0.8, to.x, 0.9);
    b.sfx('st27pa_boomburst', 0.7, to.x, 0.9);
    b.sfx('lg13r3d_rock_erupt', 0.6, to.x, 0.8);
    for (let i = 0; i < 14; i++) yield;
    // It has burnt itself out.
    pbLmSay(b, user, 'MUST RECHARGE', '#ffc890');
    user.recoverUntil = b.tick + RESTS + 10;
    user.rechargeUntil = b.tick + RESTS + 30;
    yield* pbTyIsSpent(b, user, RESTS);
  } finally {
    for (const visual of visuals) visual.dead = true;
    pbTfRest(user);
  }
}

/* ------------------------------------------------------------------------------------------------------------- Fire Spin */

function* pbTyFireSpin(b, user, target, move, { trap }) {
  const k = user.scale, GATHER = 22, RUN = 16, HOLDS = 26, whirl = { on: false, at: null, frame: 0, k };
  let facing = pbLmAngle(user, target);
  const visual = pbTyVisual(b, {
    layer: 'top',
    owner: 'arena',
    draw: (ctx, t, age, fx) => whirl.on && pbFxPieceAt(ctx, fx.whirl.up[whirl.frame], whirl.at || { x: user.x, y: user.y + 4 * k }, whirl.k, { flip: whirl.frame < 2 && t % 6 < 3 }),
  });
  try {
    // It turns on the spot, its collar flaring, and fire winds up round it...
    b.sfx('ag31mc_fs_inhale', 0.8, user.x);
    b.sfx('whirl', 0.5, user.x, 0.9);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.3);
      pbLsHold(user, 'FlareSpin', i < 4 ? 0 : 1 + (Math.floor((i - 4) / 2) % 9));
      Object.assign(whirl, { on: i >= 5, frame: i < 14 ? 0 : 1 });
      pbLmInflow(b, pbTfMiddle(user), PB_FIRE_EMBERS, { near: 16, far: 30, size: [1, PB_FLAME_SPARK] });
      yield;
    }
    // ... runs over to the target...
    const from = { x: user.x, y: user.y + 4 * k }, to = { x: target.x, y: target.y + 4 };
    b.sfx('ag31mc_fs_breath', 0.95, user.x);
    b.shakeAdd(0.15);
    for (let i = 1; i <= RUN; i++) {
      const u = i / RUN;
      if (pbLmCanHit(target)) Object.assign(to, { x: target.x, y: target.y + 4 });
      pbLsHold(user, 'FlareSpin', i < 9 ? 6 + (Math.floor(i / 2) % 4) : 10);
      whirl.at = { x: pbLmLerp(from.x, to.x, u), y: pbLmLerp(from.y, to.y, u) };
      pbTfPuffs(b, { x: whirl.at.x, y: whirl.at.y - 4 }, facing + Math.PI, 2, { speed: 1.4, spread: 12, rise: 0.7 });
      if (i % 2) b.decals.scorch(whirl.at.x, whirl.at.y, 3);
      yield;
    }
    // ... and winds up round it, as high as it is.
    whirl.k = k * Math.max(1, Math.min(1.9, (target.radius * 2.8) / (56 * k)));
    pbTfWhirlStrikes(b, user, target, move, trap, facing);
    for (let i = 0; i < HOLDS; i++) {
      if (pbLmCanHit(target) && pbLmDistance(whirl.at, target) < 30) whirl.at = { x: target.x, y: target.y + 4 };
      whirl.frame = i < 4 ? 2 : i < HOLDS - 5 ? (i % 8 < 4 ? 3 : 4) : 5;
      if (i % 2) pbTfPuffs(b, { x: whirl.at.x, y: whirl.at.y - 20 * k }, -Math.PI / 2, 1, { speed: 1.4, spread: 20 * k });
      if (i === 8) pbTfRest(user);
      yield;
    }
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}
