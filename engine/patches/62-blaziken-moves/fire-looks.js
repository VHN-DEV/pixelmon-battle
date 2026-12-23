// Engine patch 62-blaziken-moves: Blaziken's fire from afar (what each shows: prelude.js). Each keeps its move's own rules.

/* ------------------------------------------------------------------------------------------------------------ Blast Burn */

function* pbBzBlastBurn(b, user, target, move, { glow, slam }) {
  const k = pbBzSize(user), GATHER = 34, KICK = 9, RUN = 24, RESTS = 60, fire = { power: 0 };
  let facing = pbLmAngle(user, target);
  const visual = pbBzVisual(b, {
    layer: 'depth',
    y: () => user.y - 0.5,
    pbFlame: 'fire',
    draw: (ctx) => {
      if (fire.power <= 0.02 || user.hidden) return;
      const at = pbTfMiddle(user);
      glow(ctx, at.x, at.y, 60 * k * fire.power, PB_FIRE_GLOW, 0.6);
      pbTfDrawFuel(ctx, { x: at.x, y: at.y + 5 * k }, k * (4 + 25 * fire.power));
    },
  });
  /** A blaze to each side, its tongues leaning apart. */
  const erupt = (x, y, size, more) => [false, true].forEach((flip) => pbBzErupts(b, x, y + (flip ? 1 : 0), k * size, { flip, ...more }));
  try {
    // It gathers all its fire...
    b.sfx('st27pd2_flame_inhale', 0.6, user.x, 0.9);
    b.sfx('fire_charge', 0.8, user.x, 0.7);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.25);
      pbMtHold(user, 'FistsCharge', 2 + (Math.floor(i / 5) % 4));
      fire.power = pbLmChargeGrowth(i, GATHER);
      for (let n = 0; n < 2; n++) pbLmInflow(b, pbTfMiddle(user), PB_FIRE_EMBERS, { near: 24, far: 54, size: [1, PB_FLAME_SPARK] });
      if (i % 8 === 7) b.decals.scorch(user.x, user.y, 5 + i / 4);
      b.dimT = 0.35 * fire.power;
      b.shakeAdd(0.015 * fire.power);
      yield;
    }
    // ... and kicks it up out of the ground before it.
    const way = pbLmCanHit(target) ? pbLmAngle(user, target) : facing, from = { x: user.x + Math.cos(way) * user.radius, y: user.y + Math.sin(way) * user.radius * 0.6 + 1 };
    const to = pbLmCanHit(target) ? { x: target.x, y: target.y + 1 } : { x: from.x + Math.cos(way) * 90, y: from.y + Math.sin(way) * 50 };
    b.threat(user, target, 'proj', { ...from });
    for (let i = 0; i < KICK; i++) {
      pbMtHold(user, 'SplitKick', Math.floor(i / 3));
      yield;
    }
    pbMtHold(user, 'SplitKick', 3);
    fire.power = 0.5;
    pbBzErupts(b, from.x, from.y, k, { flip: Math.cos(way) < 0 });
    b.sfx('skull_impact', 0.8, user.x, 0.8);
    b.sfx('dbva_fire_slam', 0.8, user.x, 0.9);
    b.sfx('st27pd2_flame_roar', 0.7, user.x, 0.85);
    b.flash([255, 200, 120], 0.14, 4);
    b.shakeAdd(0.6);
    const SPOTS = [0.14, 0.3, 0.46, 0.62, 0.78];
    for (let i = 1; i <= RUN; i++) {
      const n = SPOTS.findIndex((u) => Math.round(u * RUN) === i);
      pbMtHold(user, 'SplitKick', i < 8 ? 4 : i < 18 ? 5 : 6);
      if (n >= 0) {
        const x = pbLmLerp(from.x, to.x, SPOTS[n]), y = pbLmLerp(from.y, to.y, SPOTS[n]);
        pbBzErupts(b, x, y - 2, k * (0.9 + 0.16 * n), { flip: n % 2 > 0, ticks: 7 });
        pbBzErupts(b, x + 9 * k, y + 2, k * (0.75 + 0.12 * n), { from: 'plume', flip: n % 2 === 0, ticks: 7 });
        pbTfPuffs(b, { x, y }, -Math.PI / 2, 5, { speed: 2.4, spread: 6, size: [1.6, 2.8], life: [10, 18] });
        b.decals.scorch(x, y, 6 + n);
        b.sfx('ap28mb_eb_fire', 0.55, x, 0.85 - n * 0.05);
        b.shakeAdd(0.2);
      }
      yield;
    }
    // The greatest breaks out under where the target stood.
    const isThere = pbLmCanHit(target) && pbLmDistance(target, to) < target.radius + 16 * user.scale;
    if (isThere) b.hit(user, target, move, { frac: 1, kb: 1.5, kbAng: way, hitstop: 16, shake: 1.4, punch: 0.32, fx: 'fire', launch: 5.5, burst: false, impact: true, status: { s: 'brn', p: 0.1 } });
    else b.miss(target, move);
    erupt(to.x, to.y, 1.9, { ticks: 6 });
    for (const [x, y, size, ticks] of [[-26, -3, 1.2, 5], [26, -3, 1.2, 5], [-13, 6, 1, 7], [14, 7, 1, 7]]) pbBzErupts(b, to.x + x * k, to.y + y * k, k * size, { flip: x < 0, ticks });
    pbBzBurst(b, 'spiral.great', { x: to.x, y: to.y - 22 * k }, { k: k * 1.2, ticks: 5, grow: 0.4 });
    pbTfPuffs(b, { x: to.x, y: to.y - 14 }, -Math.PI / 2, 26, { speed: 3, spread: 16 * k, size: [3, 5.4], life: [20, 38] });
    pbTfGroundWave(b, to, 'red', user.scale * 1.5);
    slam(b, to.x, to.y, 1.8, { sfx: false, ringCol: '#ffd9a0', chunks: 12 });
    b.flash([255, 190, 110], 0.28, 7);
    b.punch(0.2);
    b.decals.crater(to.x, to.y, 11);
    b.decals.scorch(to.x, to.y, 24);
    b.fireAt(to.x, to.y, 30);
    b.sfx('aa12k_final_boom', 0.8, to.x, 0.9);
    b.sfx('st27pa_boomburst', 0.7, to.x, 0.9);
    b.sfx('lg13r3d_rock_erupt', 0.6, to.x, 0.8);
    for (let i = 0; i < 14; i++) {
      pbMtHold(user, 'SplitKick', i < 5 ? 7 : 8);
      fire.power *= 0.85;
      yield;
    }
    // It has burnt itself out, and gets its breath back on its knee.
    pbLmSay(b, user, 'MUST RECHARGE', '#ffc890');
    b.sfx('steam', 0.5, user.x, 0.8);
    user.recoverUntil = b.tick + RESTS + 10;
    user.rechargeUntil = b.tick + RESTS + 30;
    fire.power = 0;
    for (let i = 0; i < RESTS; i++) {
      pbLsHold(user, 'Landing', i > RESTS - 6 ? 2 : Math.floor(i / 14) % 2);
      if (i % 5 === 0) b.fx.add({ x: user.x + b.vrng.range(-5, 5), y: user.y - user.bodyH * 0.6, vx: b.vrng.range(-0.15, 0.15), vy: -0.45, drag: 0.02, life: b.vrng.int(26, 38), size: 1.8, size1: 5, stops: PB_BZ_STEAM, shape: 'pxpuff', add: false });
      if (i % 24 === 12) b.sfx('steam', 0.22, user.x, 0.9);
      yield;
    }
  } finally {
    visual.dead = true;
    pbTfRest(user);
  }
}

/* ------------------------------------------------------------------------------------------------------------- Fire Spin */

function* pbBzFireSpin(b, user, target, move, { trap }) {
  const k = pbBzSize(user), GATHER = 22, RUN = 16, whirl = { on: false, at: null, frame: 0, size: 1 };
  let facing = pbLmAngle(user, target);
  const visual = pbBzVisual(b, {
    layer: 'top',
    owner: 'arena',
    draw: (ctx, t, age, { storm }) => whirl.on && pbFxPieceAt(ctx, storm.fire[whirl.frame], whirl.at || { x: user.x, y: user.y + 2 }, k * whirl.size, { flip: whirl.frame === 0 && t % 6 < 3 }),
  });
  try {
    // It turns on its hand, a leg swept round close over the ground, and the fire off its foot runs together into a whirl...
    b.sfx('ag31mc_fs_inhale', 0.8, user.x);
    b.sfx('whirl', 0.5, user.x, 0.9);
    pbBzFireOf(b, user, 'round.fire', 'LegSweep', 2, { life: GATHER });
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.3);
      pbMtHold(user, 'LegSweep', i < 4 ? 0 : 1 + (Math.floor((i - 4) / 2) % 5));
      whirl.on = i >= 8;
      whirl.size = Math.min(1, (i - 6) / 10);
      if (i > 3) pbTfPuffs(b, { x: user.x, y: user.y - 2 }, facing + i * 0.7, 1, { speed: 1.4, spread: 10, layer: 'ground' });
      yield;
    }
    // ... that runs over to the target...
    const from = { x: user.x, y: user.y + 2 }, to = { x: target.x, y: target.y + 3 };
    b.sfx('ag31mc_fs_breath', 0.95, user.x);
    b.shakeAdd(0.15);
    for (let i = 1; i <= RUN; i++) {
      const u = i / RUN;
      if (pbLmCanHit(target)) Object.assign(to, { x: target.x, y: target.y + 3 });
      pbMtHold(user, 'LegSweep', i < 5 ? 5 : 6);
      whirl.at = { x: pbLmLerp(from.x, to.x, u), y: pbLmLerp(from.y, to.y, u) };
      whirl.size = 1 + 0.35 * u;
      pbTfPuffs(b, { x: whirl.at.x, y: whirl.at.y - 4 }, facing + Math.PI, 2, { speed: 1.4, spread: 9, rise: 0.7 });
      if (i % 2) b.decals.scorch(whirl.at.x, whirl.at.y, 3);
      yield;
    }
    // ... and stands up round it as a storm.
    const wide = Math.max(1, (target.radius * 2.6) / (56 * k)), wasHeld = target.trap31;
    pbTfWhirlStrikes(b, user, target, move, trap, facing);
    if (pbLmCanHit(target) && target.trap31 && target.trap31 !== wasHeld) pbBzCage(b, target, k * wide);
    for (let i = 0; i < 22; i++) {
      if (pbLmCanHit(target) && pbLmDistance(whirl.at, target) < 30) whirl.at = { x: target.x, y: target.y + 3 };
      whirl.frame = Math.min(6, 1 + Math.floor(i / 3.4));
      whirl.size = wide;
      if (i < 12) pbLsHold(user, 'Landing', 2 + Math.floor(i / 6));
      else if (i === 12) pbTfRest(user);
      yield;
    }
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/** The bars of fire that close round the target Fire Spin has caught: they turn round it, and burn down to tongues at its feet. */
function pbBzCage(b, target, k) {
  const STARTS = 13, TURNS = 30, DIES = 16;
  pbBzVisual(b, {
    layer: 'top',
    owner: 'arena',
    life: STARTS + TURNS + DIES,
    draw: (ctx, t, age, { cage, curl }) => {
      if (age < STARTS || target.hidden) return;
      const at = { x: target.x, y: target.y - target.z + 4 }, on = age - STARTS;
      // (whole, never half seen through: the target shows between the bars)
      if (on < TURNS) pbFxPieceAt(ctx, pbFxFrame(cage.bars, on, 3), at, k * 0.95);
      else pbFxPieceAt(ctx, pbFxFrame(curl.fire, on - TURNS, 4), at, k);
    },
  });
}

/* ----------------------------------------------------------------------------------------------------------- Will-O-Wisp */

function* pbBzWillOWisp(b, user, target, move, { glow, inflict }) {
  const k = pbBzSize(user), rng = b.vrng, GATHER = 34, COUNT = 3, REST = 9, SPEED = 4.2, FAR = 300;
  const pairs = Array.from({ length: COUNT }, (_, n) => ({ n, is: 'held', at: null, way: 0, gone: 0, size: 0 }));
  let facing = pbLmAngle(user, target);
  /** Where the pairs turn before they are thrown: over its fist, side by side. */
  const held = ({ n }, i) => {
    const { x, y } = user.pt('head'), a = i * 0.09 + (n / COUNT) * Math.PI * 2;
    return { x: x + Math.cos(a) * 17 * k, y: y - 18 * k + Math.sin(a) * 6 * k };
  };
  const visual = pbBzVisual(b, {
    layer: 'top',
    owner: 'arena',
    draw: (ctx, t, age, { twins }) => {
      for (const { at, size, n, is, way } of pairs) {
        if (!at || size <= 0.02 || is === 'burst') continue;
        glow(ctx, at.x, at.y, 24 * k * size, [90, 110, 255], 0.55);
        if (is === 'held') pbFxPieceAt(ctx, pbFxFrame(twins.turning, t + n * 5, 3), at, k * 0.8 * size);
        else pbFxPieceAt(ctx, pbFxFrame(twins.flying, t + n * 5, 3), at, k * 1.05 * size, pbFxToward(way));
      }
    },
  });
  const trail = ({ x, y }, size = [2, 3.4], layer = 'ground') => pbTfPuffs(b, { x, y }, -Math.PI / 2, 1, { speed: 0.4, spread: 4 * k, size, life: [10, 18], layer, fire: 'blue', stops: PB_FK_STOPS.ghost });
  try {
    // One pair after another lights up over its raised fist...
    b.sfx('ghost', 0.7, user.x, 1.2);
    b.sfx('flame_start', 0.4, user.x, 0.6);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.2);
      pbMtHold(user, 'FistRaise', i < 3 ? 0 : i < 6 ? 2 : 3 + (Math.floor(i / 8) % 2));
      for (const pair of pairs) {
        if (i < 6 + pair.n * 6) continue;
        if (i === 6 + pair.n * 6) b.sfx('twinkle', 0.35, user.x, 0.6 + pair.n * 0.1);
        pair.size = Math.min(1, pair.size + 0.1);
        pair.at = held(pair, i);
        if (i % 3 === pair.n) trail(pair.at);
      }
      b.dimT = 0.35;
      yield;
    }
    // ... and it throws them, one after another.
    b.threat(user, target, 'proj', pairs[0].at);
    for (let i = 0; i < 130 && pairs.some(({ is }) => is === 'held' || is === 'flying'); i++) {
      const to = pbLmBody(target), isThere = pbLmCanHit(target), thrown = Math.floor(i / REST);
      pbMtHold(user, 'FireToss', thrown < COUNT ? (i % REST < 3 ? 3 : i % REST < 6 ? 4 : 5) : Math.min(7, 6 + thrown - COUNT));
      for (const pair of pairs) {
        if (pair.is === 'held') {
          pair.at = held(pair, GATHER + i);
          if (i !== pair.n * REST + 3) continue;
          // (each on a bow of its own: over the straight way, along it, under it)
          Object.assign(pair, { is: 'flying', at: { ...user.pt('rh') }, way: pbLmAngle(user.pt('rh'), to) + (pair.n - 1) * 0.5 });
          b.sfx('ghost', 0.45, user.x, 1.4 + 0.1 * pair.n);
          b.sfx('mf4_whoosh', 0.4, user.x, 1.3);
        }
        if (pair.is !== 'flying') continue;
        if (isThere) pair.way += Math.max(-0.11, Math.min(0.11, pbLmWrap(pbLmAngle(pair.at, to) - pair.way)));
        pair.at.x += Math.cos(pair.way) * SPEED;
        pair.at.y += Math.sin(pair.way) * SPEED;
        pair.gone += SPEED;
        trail(pair.at);
        if (isThere && pbLmDistance(pair.at, to) < target.radius + 6) {
          pair.is = 'burst';
          pbBzGhostBurst(b, pair.at, k);
        } else if (pair.gone > FAR) pair.is = 'lost';
      }
      b.dimT = 0.2;
      yield;
    }
    visual.dead = true;
    if (pairs.filter(({ is }) => is === 'burst').length < 2 || !pbLmCanHit(target)) b.miss(target, move);
    else {
      // It burns in ghost fire.
      b.sfx('flame_start', 0.9, target.x, 0.8);
      b.sfx('ghost', 0.8, target.x, 1.3);
      b.flash([90, 60, 220], 0.12, 5);
      b.punch(0.1);
      b.shakeAdd(0.4);
      b.decals.scorch(target.x, target.y, 9);
      pbBzVisual(b, {
        layer: 'none',
        owner: 'arena',
        life: 60,
        update: () => target.hidden || (rng.chance(target.radius / 14) && trail({ x: target.x + rng.range(-target.radius, target.radius), y: target.y - target.z - rng.range(0, target.bodyH * 0.7) }, [2.4, 4], 'top'), false),
        draw: () => {},
      });
      if (target.status || !inflict(b, target, 'brn')) pbLmSay(b, target, 'BUT IT FAILED!', '#c8c8c8');
    }
    pbTfRest(user);
    for (let i = 0; i < 14; i++) yield;
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/** A pair of ghost fires bursting on the target: a ring of light and tongues of blue fire. */
function pbBzGhostBurst(b, at, k) {
  pbLmSparks(b, at, PB_FK_STOPS.ghost, 7, [1, 2.8]);
  pbTfPuffs(b, at, -Math.PI / 2, 7, { speed: 0.9, spread: 9 * k, size: [2.6, 4.6], life: [12, 22], fire: 'blue', stops: PB_FK_STOPS.ghost });
  b.fx.add({ x: at.x, y: at.y, life: 14, size: 4, size1: 24 * k, stops: PB_FK_STOPS.ghost, shape: 'ring', width: 2 });
  b.sfx('twinkle', 0.4, at.x, 0.7);
}
