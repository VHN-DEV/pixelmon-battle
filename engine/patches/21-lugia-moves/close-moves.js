// Engine patch 21-lugia-moves: the moves up close (what each shows: prelude.js).

const PB_LS_STREAKS = [[0, [255, 255, 255], 1], [0.5, [230, 236, 250], 0.9], [1, [170, 180, 210], 0]];
const PB_LS_ROSE = [[0, [255, 235, 255], 1], [0.4, [240, 90, 220], 1], [1, [110, 20, 130], 0]];

/** The sheet's streaks `frames` over a fighter struck the way `way` points, mirrored when they are drawn the other way (`leftward`). */
function pbLsStreaks(b, frames, f, way, k, { ticks = 3, leftward = false, dx = 0, dy = 0 } = {}) {
  const at = pbLmBody(f);
  if (PB_LS_FX.ready) pbFxBurst(b, frames(PB_LS_FX.swipe), { x: at.x + dx, y: at.y + dy }, { k, ticks, flip: Math.cos(way) < 0 !== leftward });
}

/* ------------------------------------------------------------------------------------------------- The sheet's spinning dash */

/** How long each of the sheet's six frames of a ring of water shows: it bursts out small (two), opens wide (two), breaks up (two). */
const PB_LS_RING_TICKS = [2, 2, 3, 3, 3, 3];
/** In atlas pixels: how far Lugia flies from one ring to the next, and where they burst out, ahead of its middle: at the beak. */
const PB_LS_RING_STEP = 18, PB_LS_RING_AHEAD = 36;

/** The frames of the user's body spinning, seen from above, in its own colours. */
const pbLsSpinBody = (f, fx) => (f.spec.dex === '0249-0001' ? fx.spin.bodyShadow : f.rkShiny ? fx.spin.bodyShiny : fx.spin.body);

/** The user spinning like a drill the way `spin.way` points, seen from above, in place of its sprite (which the move hides). */
const pbLsSpin = (b, f, spin) =>
  pbLsVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, fx) => spin.on && !f.hidden && pbFxPieceAt(ctx, pbFxFrame(pbLsSpinBody(f, fx), t, 2), pbLmBody(f), f.scale, { angle: spin.way }),
  });

/**
 * One ring of water that `f` drills through the way `way` points. It stays where it burst out, at the screen point `at`, while the
 * body goes through it: its far side is drawn behind the body, its near one, the lower on the screen, before it.
 * @param {{k?: number, rise?: number, floor?: number}} [how]  rise: how fast it goes up; floor: the surface (y) it is cut at
 */
function pbLsRing(b, f, at, way, { k = f.scale, rise = 0, floor = Infinity } = {}) {
  const rng = b.vrng, life = PB_LS_RING_TICKS.reduce((sum, n) => sum + n), rim = 10 * k * Math.abs(Math.cos(way)), size = 100 * k;
  const side = (near) =>
    pbLsVisual(b, {
      layer: near ? 'top' : 'depth',
      y: () => f.y - 2,
      owner: 'arena',
      life,
      draw: (ctx, t, age, fx) => {
        let frame = 0;
        for (let left = age; frame < 5 && left >= PB_LS_RING_TICKS[frame]; frame++) left -= PB_LS_RING_TICKS[frame];
        const y = at.y - rise * age, top = near ? y + rim : y - size, bottom = Math.min(floor, near ? y + size : y + rim);
        if (bottom <= top) return;
        ctx.save();
        ctx.beginPath();
        ctx.rect(at.x - size, top, 2 * size, bottom - top);
        ctx.clip();
        pbFxPieceAt(ctx, fx.spin.front[frame], { x: at.x, y }, k * (0.8 + 0.025 * age), { angle: way });
        ctx.restore();
      },
    });
  side(false);
  side(true);
  // the drops it throws off, outwards and back
  for (const out of [-1, 1, -1, 1]) {
    const v = out * rng.range(1.5, 3.4), back = rng.range(0, 1.6);
    b.fx.add({
      x: at.x,
      y: at.y,
      vx: -Math.sin(way) * v - Math.cos(way) * back,
      vy: Math.cos(way) * v - Math.sin(way) * back,
      life: rng.int(14, 24),
      size: rng.range(1.4, 2.6),
      stops: PB_SS_STOPS.water,
      shape: 'px',
      glow: 0.6,
    });
  }
}

/** The rings `f` leaves as it drills on, one every PB_LS_RING_STEP: call it each tick with the middle of its body and its way. */
function pbLsRingTrail(b, f, how) {
  const step = PB_LS_RING_STEP * f.scale, ahead = PB_LS_RING_AHEAD * f.scale;
  let last, flown = step, tilt = 0.1;
  return (at, way) => {
    flown += last ? Math.hypot(at.x - last.x, at.y - last.y) : 0;
    last = { ...at };
    if (flown < step) return;
    flown %= step;
    tilt = -tilt; // each leans the other way: the water swirls
    pbLsRing(b, f, { x: at.x + Math.cos(way) * ahead, y: at.y + Math.sin(way) * ahead }, way + tilt, how);
  };
}

/* ------------------------------------------------------------------------------------------------------------ Scale Shot */

/** How many times it strikes, as the games' moves of 2 to 5 hits: 2 or 3 times in 35 of 100 each, 4 or 5 in 15 each. */
function pbLsTwoToFive(rng) {
  const r = rng.range(0, 100);
  return r < 35 ? 2 : r < 70 ? 3 : r < 85 ? 4 : 5;
}

function* pbScaleShot(b, user, target, move) {
  const rng = b.vrng, spin = { on: false, way: pbLmAngle(user, target) }, hits = pbLsTwoToFive(b.rng);
  const vis = pbLsSpin(b, user, spin), trail = pbLsRingTrail(b, user);
  let landed = 0, missed = false;
  user.melee = true;
  try {
    // It tucks its wings in and spins up, water whirling up round it...
    b.sfx('dragon_charge', 0.8, user.x);
    for (let i = 0; i < 18; i++) {
      pbLsHold(user, 'Spiral', Math.floor(i / 3) % 6);
      spin.way = pbLmTurnTo(user, target, spin.way, 0.3);
      pbLmInflow(b, pbLmBody(user), PB_SS_STOPS.water, { near: 24, far: 50 });
      if (i % 5 === 0) pbLsRing(b, user, { x: user.x, y: user.y - user.z }, -Math.PI / 2, { k: user.scale * 0.8, rise: 6 });
      yield;
    }
    // ...and drills through the target, turning and coming back for each strike.
    user.alpha = 0;
    spin.on = true;
    for (let n = 0; n < hits && !missed && pbLmCanHit(target); n++) {
      b.threat(user, target, 'dash');
      b.sfx('dash', 0.8, user.x, 1 + n * 0.06);
      let struck = false;
      for (let i = 0, past = 0; i < 34 && past < 8; i++) {
        if (!struck && pbLmCanHit(target)) spin.way += pbLmWrap(pbLmAngle(user, target) - spin.way) * (n && i < 7 ? 0.45 : 0.2);
        user.face(spin.way);
        pbLmStep(b, user, spin.way, n && i < 5 ? 5 : 13);
        user.kvx = user.kvy = 0;
        trail(pbLmBody(user), spin.way);
        if (!struck && pbLmCanHit(target) && pbLmDistance(user, target) <= target.radius + 20) {
          struck = true;
          if (b.hit(user, target, move, { frac: 1, kb: 1, kbAng: spin.way, hitstop: 4, shake: 0.4, fx: 'dragon' })) {
            landed++;
            pbLmSparks(b, pbLmBody(target), PB_LS_ROSE, 10);
            if (PB_LS_FX.ready) pbFxBurst(b, PB_LS_FX.rush.arc, pbLmBody(target), { k: user.scale * 0.6, angle: spin.way, grow: 0.3 });
            b.sfx('skull_impact', 0.6, target.x, 1.1 + n * 0.08);
          }
        }
        if (struck) past++;
        if (i % 2 === 0) b.fx.add({ ...pbLmBody(user), vx: rng.range(-0.8, 0.8), vy: rng.range(-0.8, 0.8), life: 16, size: rng.range(2, 3.4), size1: 0.5, stops: PB_LS_ROSE, shape: 'px', glow: 1 });
        yield;
      }
      missed = !struck;
    }
    if (landed) {
      pbLmSay(b, target, `HIT ${landed} TIME${landed > 1 ? 'S' : ''}!`, '#ffc0f4');
      pbLmStage(b, user, 'spe', 1, 'SPEED');
      pbLmStage(b, user, 'def', -1, 'DEFENSE');
    } else b.miss(target, move);
    spin.on = false;
    user.alpha = 1;
    pbLmReleaseShot(user);
    for (let i = 0; i < 12; i++) yield;
  } finally {
    vis.dead = true;
    user.alpha = 1;
    user.melee = false;
    user.freezeFrame = null;
  }
}

/* ------------------------------------------------------------------------------------------------------------------ Dive */

function* pbDive(b, user, target, move) {
  const k = user.scale, z0 = user.z, jet = { x: user.x, y: user.y, top: 0, alpha: 0 };
  const trail = pbLsRingTrail(b, user, { floor: user.y });
  const plunge = { on: false, high: 0 }; // it goes in head first: the sheet's spinning body in place of its sprite, cut at the surface
  const vis = pbLsVisual(b, {
    layer: 'depth',
    y: () => jet.y - 1,
    draw: (ctx, t, age, fx) => {
      if (plunge.on) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(jet.x - 80 * k, jet.y - 400, 160 * k, 400);
        ctx.clip();
        pbFxPieceAt(ctx, pbFxFrame(pbLsSpinBody(user, fx), t, 2), { x: jet.x, y: jet.y - plunge.high }, k, { angle: Math.PI / 2 });
        ctx.restore();
      }
      if (jet.alpha <= 0.02 || jet.top < 4) return;
      ctx.save();
      ctx.globalAlpha *= jet.alpha;
      for (const dx of [-9, 9, 0]) pbLsDrawColumn(ctx, fx, jet.x + dx * k, jet.y, jet.y - jet.top * (dx ? 0.7 : 1), t + dx, k * 2);
      ctx.restore();
    },
  });
  /** A ring of water on the ground where it goes, the sheet's rings lying flat. */
  const ripple = (x, y, size) =>
    pbLsVisual(b, {
      layer: 'ground',
      owner: 'arena',
      life: 24,
      draw: (ctx, t, age, fx) => pbFxPieceAt(ctx, pbFxOnce(fx.halo.ring.slice(0, 3), age / 24), { x, y: y + 4 * k }, k * size * (0.5 + age / 24), { alpha: (24 - age) / 12 }),
    });
  let dealt = 0;
  try {
    // 1. It leaps and plunges out of sight.
    user.face(pbLmAngle(user, target));
    b.sfx('wing_flap', 0.8, user.x);
    const top = z0 + 50;
    for (let i = 0; i < 28; i++) {
      pbLsHold(user, 'Spiral', Math.floor(i / 2) % 6);
      user.z = pbLmLerp(z0, top, Math.sin(Math.min(1, i / 13) * Math.PI * 0.5));
      user.vz = 0;
      if (i >= 14 && PB_LS_FX.ready) {
        user.alpha = 0;
        plunge.on = true;
        plunge.high = pbLmLerp(top + user.bodyH * 0.5, -70 * k, ((i - 13) / 14) ** 1.4);
        trail({ x: jet.x, y: jet.y - plunge.high }, Math.PI / 2);
      }
      if (i === 18) {
        pbLsSplash(b, user, k);
        ripple(user.x, user.y, 1.6);
        b.sfx('dbmc_water_slam', 0.8, user.x);
      }
      yield;
    }
    // 2. Under the surface, a wake runs to the target.
    plunge.on = false;
    Object.assign(user, { underground: true, ghost: true, undergroundMissShown: 0, sink: user.bodyH * 2, z: 0, alpha: 1 });
    b.threat(user, target, 'dash');
    b.sfx('water_charge', 0.6, user.x, 0.8);
    const wake = { x: user.x, y: user.y };
    for (let i = 0; i < 44 && (i < 20 || pbLmDistance(wake, target) > 6); i++) {
      if (pbLmCanHit(target)) pbLmStep(b, wake, pbLmAngle(wake, target), Math.min(7, pbLmDistance(wake, target)));
      if (i % 6 === 0) ripple(wake.x, wake.y, 0.8);
      if (i % 4 === 0 && PB_LS_FX.ready) pbFxBurst(b, PB_LS_FX.pillar.splash, { ...wake }, { k, ticks: 4 });
      user.x = wake.x;
      user.y = wake.y;
      yield;
    }
    // 3. It bursts up under the target in a column of water, spiralling.
    Object.assign(jet, { x: user.x, y: user.y, alpha: 1 });
    user.underground = false;
    user.melee = true;
    pbLsSplash(b, user, k * 1.3, 26);
    ripple(user.x, user.y, 2);
    b.sfx('rb9_water_crash', 1, user.x);
    b.sfx('m8_pump_burst', 0.8, user.x);
    b.shakeAdd(0.5);
    for (let i = 0; i < 34; i++) {
      pbLsHold(user, 'Spiral', Math.floor(i / 2) % 6);
      user.sink = Math.max(0, user.bodyH * 1.7 * (1 - i / 4));
      user.z = 84 * Math.sin(Math.min(1, i / 16) * Math.PI * 0.5);
      user.vz = 0;
      jet.top = Math.min(user.z + user.bodyH * 0.5, 100) * (i < 20 ? 1 : 1 - (i - 20) / 14);
      jet.alpha = i < 20 ? 1 : 1 - (i - 20) / 14;
      if (i < 20 && i % 3 === 0) pbLsRing(b, user, { x: jet.x, y: jet.y - 8 * k }, -Math.PI / 2, { rise: 11, floor: jet.y });
      if (i === 3 && pbLmCanHit(target) && pbLmDistance(user, target) <= target.radius + 26)
        dealt = b.hit(user, target, move, { frac: 1, kb: 2, kbAng: user.ang, hitstop: 10, shake: 0.9, punch: 0.24, fx: 'water', launch: 2.4 }) || 0;
      yield;
    }
    if (!dealt) b.miss(target, move);
    // 4. It comes down.
    pbLmReleaseShot(user);
    for (let i = 1; i <= 16; i++) {
      user.z = pbLmLerp(84, z0, i / 16);
      user.vz = 0;
      yield;
    }
  } finally {
    vis.dead = true;
    Object.assign(user, { underground: false, ghost: false, melee: false, sink: 0, alpha: 1, freezeFrame: null });
  }
}

/* ------------------------------------------------------------------------------------------------------------ Punishment */

/** Punishment's power: 60, and 20 more for each stage the target's stats are raised, up to 200. */
const pbPunishmentPower = (user) =>
  Math.min(200, 60 + 20 * Object.values(user.opp?.stages || {}).reduce((sum, n) => sum + Math.max(0, n || 0), 0));

function* pbPunishment(b, user, target, move, { glow }) {
  const k = user.scale, power = pbPunishmentPower(user), strong = (power - 60) / 140, aura = { k: 0 }, aim = { facing: pbLmAngle(user, target) };
  const vis = b.visual({
    layer: 'ground',
    draw: (ctx, t) => {
      const at = pbLmBody(user);
      if (aura.k > 0.01 && !user.hidden) glow(ctx, at.x, at.y, user.bodyH * (0.9 + 0.5 * strong + 0.08 * Math.sin(t * 0.5)), [200, 40, 190], 0.55 * aura.k);
    },
  });
  let dealt = 0;
  user.melee = true;
  try {
    // It glowers, the darker the more the target has raised its stats...
    b.sfx('og11_dark_whoosh', 0.8, user.x, 0.9);
    for (let i = 0; i < 20; i++) {
      pbLsHold(user, 'HeadWhip', 0);
      aura.k = (i + 1) / 20;
      aim.facing = pbLmTurnTo(user, target, aim.facing, 0.3);
      if (i % 2 === 0) pbLmInflow(b, pbLmBody(user), PB_LS_ROSE, { near: 20, far: 44 });
      yield;
    }
    // ...rushes in...
    b.threat(user, target, 'dash');
    b.sfx('dash', 0.8, user.x, 0.9);
    user.freezeFrame = null;
    user.play(pbLmPose(user, 'Glide', 'Walk', 'Idle'), { loop: true });
    const reached = yield* pbLmChargeAt(b, user, target, aim, { speed: 8, ticks: 26, onStep: (i) => i % 3 === 0 && user.afterimage([220, 60, 210], 9) });
    // ...and lashes at it with its head, side to side.
    const strike = (frac, kb) => () => {
      if (!reached || !pbLmCanHit(target) || pbLmDistance(user, target) > user.radius + target.radius + 30) return;
      dealt += b.hit(user, target, { ...move, power }, { frac, kb, kbAng: aim.facing, hitstop: 8, shake: 0.4 + 0.5 * strong, punch: 0.1 + 0.15 * strong, fx: 'dark' }) || 0;
      pbLsStreaks(b, (swipe) => swipe.magenta, target, aim.facing, k * (1.1 + 0.5 * strong), { dy: frac < 0.5 ? -8 : 4 });
      b.sfx('skull_impact', 0.8, target.x, 1 - 0.2 * strong);
    };
    yield* pbLsPlay(user, 'HeadWhip', { 3: strike(0.4, 0.5), 5: strike(0.6, 4) }, 1.4);
    if (!dealt) b.miss(target, move);
    user.play('Idle', { loop: true });
    for (let i = 10; i-- > 0; ) {
      aura.k = i / 10;
      yield;
    }
  } finally {
    vis.dead = true;
    user.melee = false;
    user.freezeFrame = null;
  }
}

/* ---------------------------------------------------------------------------------------------------------- Secret Power */

function* pbSecretPower(b, user, target, move) {
  const k = user.scale, aim = { facing: pbLmAngle(user, target) };
  let dealt = 0;
  user.melee = true;
  try {
    b.threat(user, target, 'dash');
    b.sfx('dash', 0.7, user.x, 1.1);
    user.play(pbLmPose(user, 'Glide', 'Walk', 'Idle'), { loop: true });
    const reached = yield* pbLmChargeAt(b, user, target, aim, { speed: 8, ticks: 26, onStep: (i) => i % 3 === 0 && user.afterimage([235, 240, 255], 9) });
    // A somersault: wing, wing and tail, white streaks with each.
    const strike = (frac, kb, dy) => () => {
      const last = frac === 0.5;
      if (!reached || !pbLmCanHit(target) || pbLmDistance(user, target) > user.radius + target.radius + 30) return;
      dealt +=
        b.hit(user, target, move, {
          frac,
          kb,
          kbAng: aim.facing,
          hitstop: last ? 9 : 4,
          shake: last ? 0.6 : 0.2,
          punch: last ? 0.16 : 0,
          fx: 'normal',
          ...(last && { status: { s: 'par', p: 0.3 } }),
        }) || 0;
      pbLsStreaks(b, (swipe) => (last ? swipe.white : [swipe.white[1], swipe.white[2]]), target, aim.facing, k * (last ? 1.3 : 0.9), { ticks: 4, leftward: true, dy });
      if (last) pbLmBurst(b, target, { stops: PB_LS_STREAKS, count: 18, ring: 40 });
    };
    b.sfx('og11m_whoosh', 0.8, user.x);
    yield* pbLsPlay(user, 'Somersault', { 3: strike(0.25, 0.4, -10), 5: strike(0.25, 0.4, 6), 7: strike(0.5, 4, 0) }, 1.6);
    if (!dealt) b.miss(target, move);
    user.play('Idle', { loop: true });
    for (let i = 0; i < 10; i++) yield;
  } finally {
    user.melee = false;
    user.freezeFrame = null;
  }
}

/* -------------------------------------------------------------------------------------------------------------- Bulldoze */

/** How far from where it stamps the ground shakes foes, and how far it leaps to get there. */
const PB_BD_REACH = 90;
const PB_BD_LEAP = 100;

function* pbBulldoze(b, user, target, move) {
  const rng = b.vrng, aim = pbLmAngle(user, target), z0 = user.z;
  const leap = Math.min(PB_BD_LEAP, Math.max(0, pbLmDistance(user, target) - user.radius - target.radius));
  let dealt = 0;
  try {
    // It leaps at the target...
    user.face(aim);
    b.threat(user, target, 'quake');
    b.sfx('og11m_whoosh', 0.8, user.x, 0.8);
    for (let i = 0; i < 26; i++) {
      pbLsHold(user, 'GroundSlam', i < 12 ? 0 : 1 + Math.min(3, Math.floor((i - 12) / 4)));
      user.z = pbLmLerp(z0, 0, i / 25) + 46 * Math.sin(((i + 1) / 26) * Math.PI);
      user.vz = 0;
      pbLmStep(b, user, aim, leap / 26);
      yield;
    }
    // ...and stamps down with all its weight: the ground cracks and every foe near is shaken.
    user.z = 0;
    b.sfx('quake', 0.9, user.x);
    b.sfx('og11_quake_sub', 0.7, user.x);
    b.shakeAdd(0.9);
    b.decals.crater(user.x, user.y + 2, 16);
    for (let i = 0; i < 5; i++) b.decals.crack(user.x, user.y, 34, (i / 5) * Math.PI * 2 + rng.range(-0.3, 0.3));
    for (const size of [60, PB_BD_REACH * 2]) b.fx.add({ x: user.x, y: user.y, life: 22, size: 8, size1: size, stops: PB_CM_DUST, shape: 'ring', layer: 'ground', width: 5, squash: 0.5 });
    for (let i = 0; i < 30; i++) {
      const a = rng.range(0, Math.PI * 2), r = rng.range(16, PB_BD_REACH * 0.8);
      b.fx.add({ x: user.x + Math.cos(a) * r, y: user.y + Math.sin(a) * r * 0.5, vx: Math.cos(a) * 1.2, vz: rng.range(1.5, 4.5), grav: 0.24, life: rng.int(20, 34), size: rng.range(1.6, 3.6), stops: PB_CM_DUST, shape: 'px' });
    }
    for (const foe of pbLmFoesNear(b, user, target, user, PB_BD_REACH)) {
      const got = b.hit(user, foe, move, { frac: 1, kb: 3, kbAng: pbLmAngle(user, foe), hitstop: 8, shake: 0.6, punch: 0.18, fx: 'ground', launch: 1.4 }) || 0;
      if (got > 0 && pbLmCanHit(foe)) pbLmStage(b, foe, 'spe', -1, 'SPEED');
      if (foe === target) dealt = got;
    }
    if (!dealt) b.miss(target, move);
    for (let i = 0; i < 24; i++) {
      pbLsHold(user, 'GroundSlam', 5 + Math.floor(i / 5));
      yield;
    }
    pbLmReleaseShot(user);
    for (let i = 0; i < 8; i++) yield;
  } finally {
    user.freezeFrame = null;
  }
}

/* -------------------------------------------------------------------------------------------------------------- Sky Drop */

/** How high it carries the target. */
const PB_SD_HEIGHT = 130;

/** Holds `foe` helpless at (x, y), `z` up, for this tick. */
function pbLsCarry(b, foe, x, y, z) {
  if (foe.action) b.abort(foe);
  foe.stagger = Math.max(foe.stagger || 0, 20);
  Object.assign(foe, { x, y, z, vz: 0.001, kvx: 0, kvy: 0 });
}

function* pbSkyDrop(b, user, target, move) {
  const rng = b.vrng, aim = { facing: pbLmAngle(user, target) }, z0 = user.z;
  let dealt = 0, held = false;
  user.melee = true;
  try {
    // 1. It swoops in and grabs the target...
    b.threat(user, target, 'dash');
    b.sfx('wing_flap', 0.9, user.x);
    b.sfx('dash', 0.7, user.x);
    user.play(pbLmPose(user, 'Glide', 'Walk', 'Idle'), { loop: true });
    const reached = yield* pbLmChargeAt(b, user, target, aim, { speed: 8, ticks: 28 });
    held = reached && !target.sub && !(b.rk && globalThis.rkNoGrab?.(target));
    if (!held) {
      b.miss(target, move);
      user.play('Idle', { loop: true });
      for (let i = 0; i < 14; i++) yield;
      return;
    }
    b.sfx('ag31mb_st_grab', 0.9, target.x);
    const at = { x: target.x, y: target.y };
    for (let i = 0; i < 12; i++) {
      pbLsHold(user, 'PsyCast', 2 + Math.floor(i / 3));
      user.x = pbLmLerp(user.x, at.x, 0.3);
      user.y = pbLmLerp(user.y, at.y - 1, 0.3);
      user.z = pbLmLerp(user.z, target.bodyH * 0.7, 0.3);
      user.vz = 0;
      pbLsCarry(b, target, at.x, at.y, 0);
      yield;
    }
    // 2. ...spins up into the sky with it...
    b.sfx('ag31mb_st_climb', 0.9, user.x);
    const low = user.z;
    for (let i = 0; i < 50; i++) {
      const u = 0.5 - 0.5 * Math.cos(Math.min(1, (i + 1) / 40) * Math.PI), rise = u * PB_SD_HEIGHT;
      if (i < 26) pbLsHold(user, 'RiseSpin', Math.floor(i / 2.6));
      else pbLsHold(user, 'Flap', Math.floor(i / 4) % 4);
      user.z = low + rise;
      user.vz = 0;
      pbLsCarry(b, target, at.x, at.y, rise);
      if (i % 2 === 0) b.fx.add({ x: at.x + rng.range(-20, 20), y: at.y, z: rise * rng.range(0, 1), vz: -rng.range(0.6, 2), life: 18, size: rng.range(1.2, 2.2), stops: PB_LS_WIND, shape: 'streak', stretch: 3 });
      yield;
    }
    // 3. ...and throws it down.
    b.sfx('ag31mb_st_dive', 0.9, target.x);
    pbLsHold(user, 'PsyCast', 4);
    for (let i = 1; i <= 10; i++) {
      pbLsCarry(b, target, at.x, at.y, PB_SD_HEIGHT * (1 - (i / 10) ** 2));
      target.afterimage([220, 235, 255], 8);
      yield;
    }
    held = false;
    target.stagger = 12;
    target.z = 0;
    b.sfx('ag31mb_st_slam', 1, target.x);
    b.decals.crater(target.x, target.y + 2, 14);
    b.fx.add({ x: target.x, y: target.y, life: 20, size: 6, size1: 80, stops: PB_CM_DUST, shape: 'ring', layer: 'ground', width: 4, squash: 0.5 });
    dealt = b.hit(user, target, move, { frac: 1, kb: 1, kbAng: aim.facing, hitstop: 11, shake: 1, punch: 0.26, fx: 'ground' }) || 0;
    if (!dealt) b.miss(target, move);
    // 4. It glides down.
    pbLmReleaseShot(user);
    const high = user.z;
    for (let i = 1; i <= 26; i++) {
      user.z = pbLmLerp(high, z0, i / 26);
      user.vz = 0;
      pbLmStep(b, user, aim.facing + Math.PI, 2);
      yield;
    }
  } finally {
    if (held) target.vz = -2; // interrupted: the target falls
    user.melee = false;
    user.freezeFrame = null;
  }
}
