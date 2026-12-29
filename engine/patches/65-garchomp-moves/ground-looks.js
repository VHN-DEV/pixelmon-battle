// Engine patch 65-garchomp-moves: Garchomp's moves of earth, rock and sand (what each shows: prelude.js). Each keeps its move's own rules.

/* ------------------------------------------------------------------------------------------------------------------- Dig */

function* pbGcDig(b, user, target, move, { dust, slam }) {
  const k = pbGcSize(user), SWIMS = 70, RUMBLES = 12, RISES = 14, way = { facing: pbLmAngle(user, target) }, earth = { isOn: false };
  const hole = (x, y) => {
    b.decals.crater(x, y + 2, user.radius * 1.4);
    b.decals.scorch(x, y + 2, user.radius * 1.2);
  };
  // the earth pushed up over it
  const visual = pbGcVisual(b, { layer: 'depth', y: () => user.y + 0.5, draw: (ctx, t, age, { mound }) => earth.isOn && pbFxPieceAt(ctx, pbFxFrame(mound.earth.slice(0, 2), t, 4), { x: user.x, y: user.y + 1 }, k * 1.2, { flip: t % 16 < 8 }) });
  try {
    // It crouches, throws itself down and goes into the ground, all but its fin...
    b.sfx('dash', 0.7, user.x, 0.8);
    for (let i = 0; i < 34; i++) {
      way.facing = pbLmTurnTo(user, target, way.facing, 0.2);
      const n = i < 14 ? 0 : i < 20 ? 1 : i < 27 ? 2 : 3;
      pbMtHold(user, 'Burrow', n);
      if (i === 14) b.sfx('quake', 0.9, user.x, 0.9);
      if (n && i % 3 === 0) {
        dust(b, user.x, user.y, 3, 1.2);
        pbGcClods(b, user.x, user.y + 2, 5);
        b.shakeAdd(0.12);
      }
      yield;
    }
    hole(user.x, user.y);
    b.sfx('rock', 0.9, user.x, 0.7);
    // ... swims through it to the target...
    Object.assign(user, { underground: true, ghost: true, undergroundMissShown: 0 });
    earth.isOn = true;
    b.threat(user, target, 'dash');
    for (let i = 0; i < SWIMS && pbLmDistance(user, target) > 6; i++) {
      way.facing += pbLmWrap(pbLmAngle(user, target) - way.facing) * 0.12;
      user.face(way.facing);
      pbLmStep(b, user, way.facing, 4.2);
      pbMtHold(user, 'FinSwim', Math.floor(i / 3) % 4);
      if (i % 2 === 0) {
        b.decals.crack(user.x, user.y, b.vrng.range(5, 10), way.facing + b.vrng.range(-1, 1));
        pbGcClods(b, user.x - Math.cos(way.facing) * 8 * k, user.y, 1, 0.7);
      }
      if (i % 4 === 0) dust(b, user.x, user.y, 1, 0.9);
      if (i % 6 === 0) {
        b.sfx('rock', 0.35, user.x, 1.1);
        b.shakeAdd(0.12);
      }
      yield;
    }
    // ... goes under...
    const at = { x: target.x, y: target.y + Math.min(20, target.radius * 0.3) }; // (before a giant, not behind it)
    Object.assign(user, at);
    b.sfx('quake', 1, at.x, 0.7);
    for (let i = 0; i < RUMBLES; i++) {
      pbMtHold(user, 'FinSwim', 4);
      if (i === 4) user.sink = user.bodyH * 2;
      if (i % 3 === 0) b.decals.crack(at.x, at.y, b.vrng.range(10, 20), b.vrng.range(0, Math.PI * 2));
      if (i % 2) pbGcClods(b, at.x, at.y, 2, 0.6);
      b.shakeAdd(0.1);
      Object.assign(target, { sx: 1.05, sy: 0.95 });
      yield;
    }
    // ... and bursts out under it (if it is gone by then, it just comes up).
    earth.isOn = false;
    Object.assign(user, { underground: false, sink: 0 });
    const isThere = !target.hidden && !target.fainted && pbLmDistance(user, target) < 30, comesUp = (n) => (isThere ? pbMtHold(user, 'BurstOut', n) : pbMtHold(user, 'RiseOut', Math.min(6, n)));
    comesUp(0);
    b.sfx('skull_impact', 1, at.x, 0.7);
    b.sfx('rock', 1, at.x, 0.6);
    b.sfx('roar', 0.7, at.x, 0.9);
    pbGcSpikes(b, at.x, at.y, k * 1.15);
    pbGcClods(b, at.x, at.y, 34, 1.5);
    hole(at.x, at.y);
    slam(b, at.x, at.y, 1.4, { sfx: false });
    b.flash([255, 230, 190], 0.2, 5);
    if (isThere) b.hit(user, target, move, { frac: 1, kb: 3, kbAng: pbLmAngle(user, target), hitstop: 14, shake: 1, punch: 0.2, fx: 'rock', launch: 5.5, burst: false, impact: true });
    else b.miss(target, move);
    user.scripted = true;
    for (let i = 0; i < RISES; i++) {
      comesUp(Math.min(5, Math.floor(i / 2)));
      user.z = Math.sin((i / RISES) * Math.PI) * 22;
      yield;
    }
    Object.assign(user, { z: 0, scripted: false, ghost: false });
    dust(b, user.x, user.y, 5, 1.1);
    for (let i = 0; i < 12; i++) {
      comesUp(6 + Math.floor(i / 4));
      yield;
    }
    yield* pbGcLands(user, 14);
  } finally {
    visual.dead = true;
    Object.assign(user, { underground: false, ghost: false, scripted: false, sink: 0, freezeFrame: null });
  }
}

/* ----------------------------------------------------------------------------------------------------------- Stone Edge */

/** A stone of blue light breaking out of the ground at (x, y), leaning the way `way` points, `size` times the sheet's: it stands, and crumbles. */
function pbGcCrystal(b, x, y, way, size, stands = 16) {
  const RISES = 4, CRUMBLES = 15, life = RISES + stands + CRUMBLES, { flip } = pbFxToward(way);
  pbGcVisual(b, {
    layer: 'depth',
    y: () => y + 1,
    owner: 'arena',
    life,
    draw: (ctx, t, age, { slab: { crystal } }) => {
      const gone = age - RISES - stands, n = age < RISES / 2 ? 0 : gone < 0 ? 1 : 2 + Math.min(4, Math.floor((5 * gone) / CRUMBLES));
      pbFxPieceAt(ctx, crystal[n], { x, y: y + 2 }, size * Math.min(1, 0.5 + age / (2 * RISES)), { flip });
    },
  });
  pbGcClods(b, x, y, 3, 0.8 + size * 0.3);
  const rng = b.vrng;
  for (let n = 0; n < 3; n++) b.fx.add({ x: x + rng.range(-6, 6) * size, y: y - rng.range(2, 26) * size, vx: rng.range(-0.8, 0.8), vy: -rng.range(0.4, 1.6), life: rng.int(14, 26), size: rng.range(1.2, 2.4), size1: 0.4, stops: PB_GC_STOPS.crystal, shape: 'px', glow: 1 });
  b.decals.crack(x, y + 1, rng.range(4, 8), rng.range(0, Math.PI * 2));
  b.impactAt(x, y, 8);
}

/** What shows it: its size, its poses (frames 0-7: drawn back, dragged through the ground, torn up, at rest), where it glows, and the stone. */
const PB_GC_EDGE = { size: pbGcSize, holds: (user, n) => pbMtHold(user, 'RockUpper', n), light: (user) => user.pt('rh'), stone: pbGcCrystal };

function* pbGcStoneEdge(b, user, target, move, { dust, glow, slam }, { size: sizeOf, holds, light: lit, stone } = PB_GC_EDGE) {
  const k = sizeOf(user), GATHER = 24, DRAGS = 8, STEP = 13 * k, FAR = move.range[1] + 50, light = { power: 0 }, rng = b.vrng;
  let facing = pbLmAngle(user, target);
  user.forceVariant = null; // (the engine's has two)
  const visual = pbGcVisual(b, { layer: 'top', draw: (ctx) => light.power > 0.02 && !user.hidden && glow(ctx, lit(user).x, lit(user).y, 26 * k * light.power, [90, 180, 255], 0.55 * light.power) });
  let hasStruck = false;
  try {
    // Its claws are lowered, drawn apart...
    b.sfx('rock', 0.5, user.x, 1.3);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.2);
      holds(user, i < 5 ? 0 : 1);
      light.power = pbLmChargeGrowth(i, GATHER);
      // (the ground glows where it is about to tear it open)
      pbLmInflow(b, { x: user.x + Math.cos(facing) * 14 * k, y: user.y + 1 }, PB_GC_STOPS.crystal, { near: 14, far: 34, size: [1, 2.4], squash: 0.4 });
      if (i % 6 === 5) pbGcClods(b, user.x + rng.range(-14, 14), user.y + 2, 2, 0.6);
      b.shakeAdd(0.02 * light.power);
      yield;
    }
    // ... dragged through the ground and torn up...
    b.threat(user, target, 'proj', {});
    for (let i = 0; i < DRAGS; i++) {
      holds(user, i < 3 ? 2 : i < 6 ? 3 : 4);
      if (i > 1) pbGcClods(b, user.x + Math.cos(facing) * 12 * k, user.y + 2, 2, 0.8);
      yield;
    }
    light.power = 0;
    b.sfx('rock', 1, user.x, 0.8);
    slam(b, user.x + Math.cos(facing) * 12 * k, user.y + 2, 0.8, { sfx: false, ringCol: '#bfe4ff' });
    // ... and the stones break out one before the other, up to the target.
    const lead = { x: target.x + target.mvx * 12, y: target.y + target.mvy * 12 };
    if (pbLmCanHit(target)) facing = pbLmAngle(user, lead);
    const at = { x: user.x + Math.cos(facing) * 20 * k, y: user.y + Math.sin(facing) * 20 * k };
    for (let gone = 0, n = 0; gone < FAR && !hasStruck; n++) {
      if (at.x < b.bounds.minX - 10 || at.x > b.bounds.maxX + 10 || at.y < b.bounds.minY - 10 || at.y > b.bounds.maxY + 10) break;
      holds(user, 4 + Math.min(2, Math.floor(n / 3)));
      const side = n % 2 ? 1 : -1, size = k * (0.55 + 0.05 * Math.min(6, n)), isUnder = pbLmCanHit(target) && target.z <= 16 && pbLmDistance(at, target) < 15 + STEP / 2;
      if (isUnder) {
        // the greatest of them, and others leaning off it on every side
        const under = Math.max(k * 1.15, target.bodyH / 40);
        hasStruck = true;
        stone(b, target.x - Math.cos(facing) * 10 * under, target.y - 2, facing, under, 26);
        for (const [dx, dy, size1] of [[-16, 3, 0.6], [15, 4, 0.65], [2, 7, 0.5]]) stone(b, target.x + dx * under, target.y + dy * under, dx < 0 ? Math.PI : 0, under * size1, 22);
        const { x, y } = pbLmBody(target);
        b.hit(user, target, move, { frac: 1, kb: 2.4, kbAng: facing, hitstop: 12, shake: 0.9, punch: 0.16, fx: 'rock', launch: 5, highCrit: true });
        pbStrikeBurst(b, x, y, Math.max(26, target.bodyH), PB_STRIKE.ice);
        pbLmSparks(b, { x, y }, PB_GC_STOPS.crystal, 16, [1.6, 5]);
        b.flash([200, 232, 255], 0.16, 4);
        b.sfx('rock', 1, target.x, 1.1);
        b.sfx('shatter', 0.5, target.x, 0.9);
      } else {
        stone(b, at.x - Math.sin(facing) * side * 6 * k, at.y + Math.cos(facing) * side * 4 * k, facing, size);
        dust(b, at.x, at.y, 1, 1);
        if (n % 2 === 0) b.sfx('rock', 0.4, at.x, 1.2 + n * 0.02);
        b.shakeAdd(0.05);
        at.x += Math.cos(facing) * STEP;
        at.y += Math.sin(facing) * STEP;
        gone += STEP;
      }
      for (let i = 0; i < 3; i++) yield;
    }
    if (!hasStruck) b.miss(target, move);
    for (let i = 0; i < 22; i++) {
      holds(user, i < 12 ? 6 : 7);
      yield;
    }
    pbTfRest(user);
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/* ------------------------------------------------------------------------------------------------------------------ sand */

const pbGcSpins = (f, i, slow = 2) => pbMtHold(f, 'SandSpin', Math.floor(i / slow) % 12);

/**
 * The sheet's whirl of sand, its two halves before and behind what is in it.
 * @param {{x: number, y: number, size: number, alpha: number}} whirl  where its foot is, how many times the sheet's size, how thick; read each tick
 */
function pbGcWhirl(b, whirl) {
  return [false, true].map((isFront) =>
    pbGcVisual(b, {
      layer: 'depth',
      y: () => whirl.y + (isFront ? 1.5 : -1.5),
      owner: 'arena',
      draw: (ctx, t, age, { whirl: { sand } }) => {
        if (whirl.size <= 0.02) return;
        // (one turns half a round behind the other: together they are thick, and what is inside is seen through them)
        // (round a giant several stand side by side: drawn larger the sheet's pixels would be coarse blocks)
        const size = Math.min(2, whirl.size), abreast = Math.round(whirl.size / size);
        for (let i = 0; i < abreast; i++) {
          const n = Math.floor(t / 2) + (isFront ? 3 : 0) + 2 * i;
          pbFxPieceAt(ctx, sand[n % sand.length], { x: whirl.x + Math.sin(t * 0.3 + i) * size + (i - (abreast - 1) / 2) * 30 * size, y: whirl.y + 2 }, size, { flip: isFront, alpha: whirl.alpha * (isFront ? 0.7 : 0.9) });
        }
      },
    }),
  );
}

/** Sand flung round and off a whirl. */
function pbGcSandFlies(b, { x, y, size }, count, out = 0.6) {
  const rng = b.vrng;
  for (let n = 0; n < count; n++) {
    const a = rng.range(0, Math.PI * 2), r = rng.range(12, 24) * size, v = rng.range(1, 2.2);
    b.fx.add({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r * 0.4, vx: -Math.sin(a) * v + Math.cos(a) * out, vy: (Math.cos(a) * v + Math.sin(a) * out) * 0.4, vz: rng.range(0.6, 2), grav: 0.06, z: rng.range(0, 24) * size, life: rng.int(14, 26), size: rng.range(1, 2), stops: PB_GC_STOPS.sand, shape: 'px', add: false });
  }
}

function* pbGcSandTomb(b, user, target, move, { dust }) {
  const k = pbGcSize(user), SPINS = 26, RUNS = 22, held = Math.max(k, target.radius / 15, target.bodyH / 48), whirl = { x: user.x, y: user.y, size: 0, alpha: 1 }, pit = { power: 0 };
  let facing = pbLmAngle(user, target);
  const visuals = pbGcWhirl(b, whirl);
  // rings of sand running in on the ground round the target
  visuals.push(
    pbGcVisual(b, {
      layer: 'ground',
      owner: 'arena',
      draw: (ctx, t) => {
        if (pit.power <= 0.02) return;
        ctx.save();
        ctx.translate(whirl.x, whirl.y + 1);
        ctx.scale(1, 0.45);
        for (let n = 0; n < 4; n++) {
          const u = 1 - ((t / 26 + n / 4) % 1), r = (15 + 38 * u) * held * pit.power;
          ctx.strokeStyle = pbLmRgba(n % 2 ? [232, 200, 140] : [170, 130, 82], 0.85 * pit.power * Math.min(1, 4 * (1 - u)));
          ctx.lineWidth = 4 * held * (0.5 + 0.5 * u);
          ctx.beginPath();
          ctx.arc(0, 0, r, t * 0.12 + n, t * 0.12 + n + 5.2);
          ctx.stroke();
        }
        ctx.restore();
      },
    }),
  );
  try {
    // It turns on the spot, faster and faster: sand is drawn up round it...
    b.sfx('whirl', 0.8, user.x, 0.8);
    b.sfx('nm3kroo_furrow', 0.6, user.x, 1.1);
    for (let i = 0; i < SPINS; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.25);
      pbGcSpins(user, i, i < 10 ? 3 : 2);
      Object.assign(whirl, { x: user.x, y: user.y, size: k * 1.1 * pbLmEaseOut((i + 1) / SPINS) });
      pbGcSandFlies(b, whirl, 2);
      if (i % 4 === 0) dust(b, user.x, user.y, 2, 1.1);
      yield;
    }
    // ... the whirl leaves it, runs over the ground to the target...
    b.threat(user, target, 'proj');
    b.sfx('mf4_typhoon', 0.5, user.x, 1.1);
    const isNear = () => pbLmDistance(user, target) <= move.range[1] * 1.25, from = { x: user.x, y: user.y }, to = { x: user.x + Math.cos(facing) * move.range[1] * 0.8, y: user.y + Math.sin(facing) * move.range[1] * 0.8 };
    for (let i = 1; i <= RUNS; i++) {
      if (pbLmCanHit(target) && isNear()) Object.assign(to, { x: target.x, y: target.y + 1 });
      const u = i / RUNS;
      Object.assign(whirl, { x: pbLmLerp(from.x, to.x, u) + Math.sin(u * 9) * 5 * (1 - u), y: pbLmLerp(from.y, to.y, u), size: pbLmLerp(k * 1.1, held, u) });
      if (i < 12) pbGcSpins(user, SPINS + i);
      else pbMtHold(user, 'Landing', Math.min(3, Math.floor((i - 12) / 3)));
      pbGcSandFlies(b, whirl, 2);
      if (i % 3 === 0) {
        dust(b, whirl.x, whirl.y, 1, 1);
        b.decals.crack(whirl.x, whirl.y, b.vrng.range(3, 6), b.vrng.range(0, 6));
      }
      yield;
    }
    // ... and closes round it: it sinks into the rings of sand.
    if (pbLmCanHit(target) && pbLmDistance(whirl, target) < target.radius + 14) {
      b.sfx('nm3kroo_vortex_open', 1, target.x, 1);
      b.shakeAdd(0.4);
      b.hit(user, target, move, { frac: 1, kb: 0.3, kbAng: facing, hitstop: 8, shake: 0.5, punch: 0.12, fx: 'rock', burst: false, impact: false });
      pbGcClods(b, target.x, target.y, 14);
      const holds = b.rk ? 34 : 84, bite = Math.max(1, Math.round(target.maxHp / 32)); // (outside the ranked rules it wears the target down itself)
      for (let i = 0; i < holds && pbLmCanHit(target); i++) {
        pbMtHold(user, 'FinGuard', Math.floor(i / 8) % 2); // (it holds the sand together)
        pit.power = Math.min(1, pit.power + 0.12);
        whirl.x = pbLmLerp(whirl.x, target.x, 0.3);
        whirl.y = pbLmLerp(whirl.y, target.y + 1, 0.3);
        pbGcSandFlies(b, whirl, 1, 0);
        target.sx = pbLmLerp(target.sx, 1.04 + 0.04 * Math.sin(i * 0.5), 0.2);
        target.sy = pbLmLerp(target.sy, 0.92, 0.2);
        if (!b.rk && i % 20 === 12) {
          b.chip(target, bite);
          b.sfx('nm3kroo_pull', 0.75, target.x, 1);
        }
        yield;
      }
      b.sfx('nm3kroo_geyser', 0.8, whirl.x, 0.95);
      b.decals.crater(whirl.x, whirl.y, 10 * held);
      dust(b, whirl.x, whirl.y, 8, 1.4);
      pbGcSandFlies(b, whirl, 24, 2.4);
    } else b.miss(target, move);
    for (let i = 0; i < 14; i++) {
      if (i === 0) pbTfRest(user);
      whirl.alpha = pit.power = Math.max(0, 1 - i / 12);
      whirl.size += 0.03;
      yield;
    }
  } finally {
    for (const visual of visuals) visual.dead = true;
    target.sx = target.sy = 1;
    user.freezeFrame = null;
  }
}

function* pbGcSandstorm(b, user, target, move, { dust, sandWave }) {
  const k = pbGcSize(user), SPINS = 54, whirl = { x: user.x, y: user.y, size: 0, alpha: 1 }, sound = `sand${user.side}`, visuals = pbGcWhirl(b, whirl);
  try {
    // It spins, and the sand round it with it, higher and wider...
    b.sfx('og11_burrow_grind', 0.5, user.x);
    b.loopStart(sound, 'og11_wind_bed', 0.5, user.x);
    for (let i = 0; i < SPINS; i++) {
      const u = (i + 1) / SPINS;
      pbGcSpins(user, i, i < 12 ? 3 : i < 30 ? 2 : 1);
      Object.assign(whirl, { x: user.x, y: user.y, size: k * (0.4 + 1.2 * pbLmEaseOut(u)), alpha: Math.min(1, 3 * u) });
      pbGcSandFlies(b, whirl, 1 + Math.floor(3 * u), 0.8);
      if (i % 5 === 0) dust(b, user.x, user.y, 2, 1.2);
      b.shakeAdd(0.006 + 0.014 * u);
      yield;
    }
    // ... till it breaks out over the whole arena.
    b.sfx('mf4_typhoon', 0.65, user.x, 0.9);
    b.sfx('whirl', 0.6, user.x, 0.55);
    b.sfx('roar', 0.5, user.x, 0.9);
    b.shakeAdd(0.4);
    b.punch(0.08);
    b.fx.add({ x: user.x, y: user.y, life: 22, size: 6, size1: 74, stops: PB_GC_STOPS.sand, shape: 'ring', layer: 'ground', width: 4, add: false });
    pbGcSandFlies(b, whirl, 46, 4);
    pbGcClods(b, user.x, user.y, 14, 1.3);
    const wave = sandWave(b, user.x < b.W / 2 ? 1 : -1);
    b.text(b.cam.x, b.cam.y - 10, 'A SANDSTORM KICKED UP!', { kind: 'status', color: '#f0d890', life: 80 });
    const starts = () => (b.sand11 = { left: 10, next: b.tick + 60, by: user });
    for (let i = 0; wave.age < wave.life * 0.8; i++) {
      pbMtHold(user, 'Bellow', Math.min(9, 4 + Math.floor(i / 5)));
      whirl.size += 0.06 * k;
      whirl.alpha = Math.max(0, 1 - i / 14);
      if (wave.age === Math.round(wave.life * 0.35)) starts();
      yield;
    }
    if (!b.sand11) starts();
    pbTfRest(user);
  } finally {
    for (const visual of visuals) visual.dead = true;
    b.loopStop(sound);
    user.freezeFrame = null;
  }
}
