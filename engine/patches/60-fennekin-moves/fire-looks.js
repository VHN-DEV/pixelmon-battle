// Engine patch 60-fennekin-moves: Fennekin's fire (what each shows: prelude.js). Each keeps its move's own rules. Braixen's (patch 61)
// is played by the same functions, in poses of its own: what it does otherwise is their last argument.

/* ------------------------------------------------------------------------------------------------------------ Fire Blast */

/**
 * What of Fire Blast is Fennekin's: the poses it is in, for tick i of gathering and of the throw; the middle of the ball of radius r while
 * it has it; and the ball in flight, of the size `size`.
 */
const PB_FK_BLAST = {
  gathers: (user, i) => pbLsHold(user, 'FireCast', i < 8 ? 0 : 1),
  throws: (user, i) => pbLsHold(user, 'FireCast', i < 3 ? 2 : i < 6 ? 3 : 4),
  ball: (user, way, r, raised) => pbLmOrbAtMouth(user, way, r, raised),
  drawFlying: (ctx, t, { star }, ball, size) => pbFxPieceAt(ctx, pbFxFrame(star.whole, t, 3), ball.at, size, pbFxToward(ball.way)),
};

function* pbFkFireBlast(b, user, target, move, { glow }, look = PB_FK_BLAST) {
  const e = pbFkSize(user), GATHER = 50, SPEED = 4.4, REACH = 200, ball = { grow: 0, at: null, way: pbLmAngle(user, target), gone: 0 }, radius = 12 * e;
  const mouth = (raised) => look.ball(user, ball.way, radius * ball.grow, raised);
  const sun = pbFkVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, fx) => {
      if (ball.at || ball.grow <= 0.02 || user.hidden) return;
      const at = mouth(true);
      glow(ctx, at.x, at.y, radius * 3 * ball.grow, PB_FIRE_GLOW, 0.6);
      pbFxPieceAt(ctx, pbFxFrame(fx.sun.fire, t, 4), at, (radius / 24) * ball.grow * (1 + 0.05 * Math.sin(t * 0.6)));
    },
  });
  const star = pbFkVisual(b, {
    layer: 'top',
    owner: 'arena',
    // (as the sheet draws it: burning, it would lose its shape; the fire is what it trails)
    draw: (ctx, t, age, fx) => {
      if (!ball.at) return;
      const size = e * Math.min(1.2, 0.5 + ball.gone / 45);
      glow(ctx, ball.at.x, ball.at.y, 46 * size, PB_FIRE_GLOW, 0.6);
      look.drawFlying(ctx, t, fx, ball, size);
    },
  });
  try {
    // It rears back with a deep breath, and a small sun grows before its mouth...
    b.sfx('lt36mc_fb_charge', 1.1, user.x);
    b.threat(user, target, 'proj');
    for (let i = 0; i < GATHER; i++) {
      ball.way = pbLmTurnTo(user, target, ball.way, 0.3);
      ball.grow = pbLmChargeGrowth(i, GATHER);
      look.gathers(user, i);
      pbLmInflow(b, mouth(true), PB_FIRE_EMBERS, { near: 18, far: 40, size: [1, PB_FLAME_SPARK] });
      b.dimT = 0.42 * ball.grow;
      b.shakeAdd(0.005 + 0.02 * ball.grow);
      yield;
    }
    // ... that it throws: it opens into a star of fire.
    look.throws(user, 0);
    const from = mouth(false), to = pbLmBody(target);
    ball.way = Math.atan2(to.y + (target.mvy || 0) * 10 - from.y, to.x + (target.mvx || 0) * 10 - from.x);
    ball.at = from;
    b.sfx('lt36mc_fb_throw', 1.1, user.x);
    b.punch(0.12);
    b.shakeAdd(0.4);
    b.threat(user, target, 'proj', ball.at);
    let hasReached = false;
    for (let i = 0; i < 70 && !hasReached && ball.gone < REACH; i++) {
      look.throws(user, i);
      ball.at.x += Math.cos(ball.way) * SPEED;
      ball.at.y += Math.sin(ball.way) * SPEED;
      ball.gone += SPEED;
      hasReached = pbLmCanHit(target) && pbLmDistance(ball.at, pbLmBody(target)) < target.radius + 10;
      pbTfPuffs(b, ball.at, ball.way + Math.PI, 4, { speed: 1.8, spread: 22 * e, size: [1.8, 3.6], layer: 'ground' });
      b.dimT = 0.15; // (the dark would dull it)
      yield;
    }
    // Where it lands the great 大 burns, in a plume of fire.
    const at = hasReached ? pbLmBody(target) : { ...ball.at }, ground = hasReached ? target.y : at.y + 10;
    star.dead = true;
    b.sfx('lt36mc_fb_blast', 1.2, at.x);
    b.flash([255, 200, 120], 0.34, 8);
    b.punch(0.32);
    b.shakeAdd(1.6);
    const isStruck = hasReached && b.hit(user, target, move, { frac: 1, kb: 3.6, kbAng: ball.way, hitstop: 18, shake: 1.4, punch: 0.3, fx: 'fire', impact: true, burst: false, light: 0.3, launch: 2.8, status: { s: 'brn', p: 0.1 } });
    pbFkBurst(b, 'star.breaking', at, { k: e, ticks: 4, grow: 0.5, ...pbFxToward(ball.way) });
    pbFireBlastBurst(b, at, ground, glow);
    pbFkPlume(b, at.x, ground + 2, e * 0.9);
    b.decals.scorch(at.x, ground, 22);
    b.decals.crater(at.x, ground, 10);
    b.fireAt(at.x, ground, 36);
    for (let i = 0; i < 56; i++) {
      if (i === 10) pbTfRest(user);
      b.dimT = 0.42 * (1 - i / 56);
      yield;
    }
    if (!isStruck) b.miss(target, move);
    for (let i = 0; i < 6; i++) yield;
  } finally {
    sun.dead = star.dead = true;
    user.freezeFrame = null;
  }
}

/** Pombon's: it leans back for breath, and throws itself forward. */
const PB_POMBON_BLAST = {
  ...PB_FK_BLAST,
  gathers: (user, i) => pbLsHold(user, 'Shoot', i < 8 ? 1 : 2),
  throws: (user, i) => pbLsHold(user, 'Shoot', Math.min(9, 3 + Math.floor(i / 3))),
};

/* ---------------------------------------------------------------------------------------------------------- Flame Charge */

/** The fire that breaks out of the target, `e` battle units a sheet pixel, as it is run into the way `facing` points. */
function pbFkChargeStrikes(b, target, { slam }, facing, e) {
  const at = pbLmBody(target);
  pbFkBurst(b, 'blast.fire', at, { from: 1, k: e * 0.9, ticks: 3 });
  pbTfFireBurst(b, { x: at.x, y: at.y + target.bodyH * 0.3 }, e, facing);
  pbTfPuffs(b, at, facing, 12, { speed: 2, spread: 12, life: [16, 28] });
  slam(b, target.x, target.y, 0.95, { ang: facing, sfx: false, ringCol: '#ffd9a0' });
  b.decals.scorch(target.x, target.y, 9);
  b.sfx('hit_heavy', 0.6, target.x, 1.1);
  b.sfx('flame_start', 0.5, target.x, 1.1);
}

/** ... and it is the faster for it. */
function pbFkChargeSpeeds(b, user) {
  if (user.fainted) return;
  b.changeStage(user, 'spe', 1);
  pbLmSay(b, user, 'SPEED ROSE!', '#ffb36b');
  b.sfx('fire_charge', 0.5, user.x, 1.1);
  pbLmSparks(b, pbTfMiddle(user), PB_FIRE_EMBERS, 10, [1, 2.4]);
}

function* pbFkFlameCharge(b, user, target, move, helpers) {
  const e = pbFkSize(user);
  const drawComet = (ctx, t, { comet }, { power, facing, drawFire }, alpha) =>
    drawFire(ctx, pbFxFrame(comet.fire, t, 3), pbTfMiddle(user), e * (0.5 + 0.3 * power), { ...pbFxToward(facing), alpha: alpha * power });
  yield* pbTfRush(b, user, target, move, helpers, {
    drawnWith: pbFkVisual,
    visual: { pbFlame: 'fire' },
    runs: true,
    gather: 24,
    stand: (i) => {
      if (i === 0) {
        b.sfx('flame_start', 0.7, user.x, 1);
        b.sfx('fire_charge', 0.5, user.x, 0.9);
      }
      // it paws the ground, and turns round once
      if (i < 10) pbLsHold(user, 'Stretch', Math.min(2, Math.floor(i / 3)));
      else pbLsHold(user, 'Sprint', Math.floor(i / 2) % 7);
      pbLmInflow(b, pbTfMiddle(user), PB_FIRE_EMBERS, { near: 16, far: 34, size: [1, PB_FLAME_SPARK] });
    },
    rush: { speed: 6.5, ticks: 34, turn: 0.2, gap: 2 },
    fly: (i, { facing }) => {
      pbLsHold(user, 'Sprint', Math.floor(i / 2) % 7);
      const at = pbTfMiddle(user);
      pbTfPuffs(b, { x: at.x - Math.cos(facing) * 12 * e, y: at.y - Math.sin(facing) * 12 * e }, facing + Math.PI, 1, { layer: 'ground' });
      if (i % 2) return;
      b.decals.scorch(user.x, user.y + 1, 2.4);
      pbTfGroundFire(b, user.x, user.y, e * 0.6);
    },
    behind: (ctx, t, fx, state) => {
      if (state.isFlying) drawComet(ctx, t, fx, state, 1);
      else pbTfDrawFuel(ctx, pbTfMiddle(user), e * (3 + 8 * state.power));
    },
    over: (ctx, t, fx, state) => state.isFlying && drawComet(ctx, t, fx, state, 0.4),
    blow: { kb: 4.5, hitstop: 11, shake: 0.85, punch: 0.16, fx: 'fire' },
    strike: ({ facing }) => pbFkChargeStrikes(b, target, helpers, facing, e),
    leave: (i) => pbLsHold(user, 'RollOver', Math.min(3, Math.floor(i / 3))),
    after: () => pbFkChargeSpeeds(b, user),
  });
}

/* ------------------------------------------------------------------------------------------------------------- Fire Spin */

/** Talonflame's (patch 55), curled up into a ball, tail over head. */
function* pbFkFireSpin(b, user, target, move, helpers) {
  yield* pbTfFireSpin(b, user, target, move, helpers, (i, hasLeft) => {
    if (hasLeft && i >= 5) pbLsHold(user, 'FireCast', i < 10 ? 2 : 4);
    else pbLsHold(user, 'RollOver', Math.floor(i / 2) % 4);
  });
}

/* ----------------------------------------------------------------------------------------------------------------- Ember */

/** What of Ember is Fennekin's: its poses, for tick i of gathering and of a puff's REST (null: the last has left); where the fire leaves it;
 *  and a ball of it in flight. */
const PB_FK_EMBERS = {
  gathers: (user, i) => pbLsHold(user, 'FlameBreath', Math.floor(i / 4)),
  spits: (user, i) => pbLsHold(user, 'FlameBreath', i !== null && i < 9 ? 4 + (Math.floor(i / 3) % 4) : 3),
  mouth: (user) => pbLmMouth(user, user.ang),
  drawBall: (ctx, t, { ember }, { at, way }, e) => pbFxPieceAt(ctx, pbFxFrame(ember.ball, t, 2), at, e, pbFxToward(way)),
};
/** Pombon's: a nod for each puff. */
const PB_POMBON_EMBERS = {
  ...PB_FK_EMBERS,
  gathers: (user, i) => pbLsHold(user, 'Shoot', i < 4 ? 1 : 2),
  spits: (user, i) => pbLsHold(user, 'Shoot', i !== null && i < 9 ? 4 + (Math.floor(i / 3) % 3) : 8),
};

function* pbFkEmber(b, user, target, move, helpers, look = PB_FK_EMBERS) {
  const e = pbFkSize(user), rng = b.vrng, GATHER = 16, PUFFS = 3, BALLS = 3, REST = 16, SPEED = 7, spark = { power: 0 }, balls = [];
  const facing = pbLmAngle(user, target);
  let landed = 0;
  user.face(facing);
  const visual = pbFkVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, fx) => {
      if (spark.power > 0.02 && !user.hidden) pbFxPieceAt(ctx, fx.blast.fire[0], look.mouth(user), e * 0.4 * spark.power * (1 + 0.12 * Math.sin(t)));
      for (const ball of balls) look.drawBall(ctx, t + ball.seed, fx, ball, e);
    },
  });
  /** A tick of every ball in the air: each on a bow of its own to where the target was when it left; true for the puff that has arrived. */
  const fly = () => {
    for (const ball of balls) {
      const { from, to, bow, ticks } = ball, u = ++ball.age / ticks, was = ball.at, across = pbLmAngle(from, to) + Math.PI / 2, off = bow * Math.sin(Math.PI * u);
      ball.at = { x: pbLmLerp(from.x, to.x, u) + Math.cos(across) * off, y: pbLmLerp(from.y, to.y, u) + Math.sin(across) * off };
      ball.way = pbLmAngle(was, ball.at);
      if (rng.chance(0.6)) pbLmSparks(b, ball.at, PB_FIRE_EMBERS, 2, [0.2, 0.9]);
    }
    const puff = balls.length && balls[0].age >= balls[0].ticks && balls.splice(0, BALLS);
    if (!puff) return;
    const { to } = puff[0];
    b.sfx('ar35mh_flame_hit', 0.4, to.x, 1.4);
    pbFkBurst(b, 'burst.side', to, { k: e * 0.8, ticks: 3, ...pbFxToward(facing) });
    if (pbLmCanHit(target) && pbLmDistance(to, pbLmBody(target)) < target.radius + 8) {
      landed++;
      b.hit(user, target, move, { frac: 1 / PUFFS, kb: 0.9, kbAng: facing, hitstop: 4, shake: 0.2, fx: 'fire', burst: false, impact: false, status: { s: 'brn', p: 0.1 / PUFFS } });
    } else b.decals.scorch(to.x, to.y + 2, 2 * e);
  };
  try {
    b.sfx('ap28ma_wg_draw', 0.4, user.x, 1.5);
    for (let i = 0; i < GATHER; i++) {
      look.gathers(user, i);
      spark.power = pbLmChargeGrowth(i, GATHER);
      pbLmInflow(b, look.mouth(user), PB_FIRE_EMBERS, { near: 8, far: 22, size: [1, PB_FLAME_SPARK] });
      yield;
    }
    b.threat(user, target, 'proj');
    for (let i = 0; i < PUFFS * REST || balls.length; i++) {
      const puff = i / REST;
      if (puff < PUFFS && Number.isInteger(puff)) {
        const from = look.mouth(user), aim = pbLmCanHit(target) ? pbLmBody(target) : { x: from.x + Math.cos(facing) * 90, y: from.y + Math.sin(facing) * 90 };
        const ticks = Math.max(8, Math.round(pbLmDistance(from, aim) / SPEED));
        for (let n = 0; n < BALLS; n++) balls.push({ from, to: aim, at: from, way: facing, bow: (n - 1) * rng.range(9, 15) * e, ticks, age: 0, seed: n * 5 });
        b.sfx('ar35mh_flame_hit', 0.35, user.x, 1.5 + 0.1 * puff);
        pbLmSparks(b, from, PB_FIRE_EMBERS, 8, [1, 3]);
      }
      look.spits(user, puff < PUFFS ? i % REST : null);
      spark.power = 0.5 * Math.max(0, 1 - (i % REST) / 6);
      fly();
      yield;
    }
    if (!landed) b.miss(target, move);
    pbTfRest(user);
    for (let i = 0; i < 10; i++) yield;
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/* ----------------------------------------------------------------------------------------------------------- Will-O-Wisp */

/**
 * What of Will-O-Wisp is Fennekin's: its poses, for tick i of lighting them and of sending them over; how many wisps there are, how `wide`
 * their ring is, their fire (patch 34) and that of the trail behind them (false: sparks only), and what draws one (heading the way `way` points), and one that bursts, `k` large. (Gengar's differ: patch 66.)
 */
const PB_FK_WISPS = {
  lights: (user, i) => pbLsHold(user, 'MindLift', i < 6 ? 0 : 2 + (Math.floor(i / 8) % 2)),
  sends: (user, i) => pbLsHold(user, 'FireCast', i < 4 ? 2 : i < 8 ? 3 : 4),
  count: 5,
  wide: 1,
  light: [90, 110, 255],
  flame: 'blue',
  trail: 'blue',
  stops: PB_FK_STOPS.ghost,
  draw: (ctx, at, n, t, k) => PB_FK_FX.ready && pbFxPieceAt(ctx, pbFxFrame(PB_FK_FX.wisp.ball, t + n * 4, 3), at, k * 0.65 * (1 + 0.1 * Math.sin(t * 0.4 + n)), { angle: t * 0.12 }),
  bursts: (b, at, k, isLit) => pbFkBurst(b, 'wisp.bursting', at, isLit ? { k: k * 1.2, ticks: 6, grow: 0.6 } : { k: k * 0.6, ticks: 4 }),
};

function* pbFkWillOWisp(b, user, target, move, { glow, inflict }, its = {}) {
  const look = { ...PB_FK_WISPS, ...its }, e = pbFkSize(user), rng = b.vrng, GATHER = 36, COUNT = look.count, SPEED = 2.6, FAR = 300;
  const wisps = Array.from({ length: COUNT }, (_, n) => ({ n, at: null, base: null, size: 0, way: 0, gone: 0, turn: 0, is: 'waiting' }));
  let facing = pbLmAngle(user, target);
  const visual = pbFkVisual(b, {
    layer: 'top',
    owner: 'arena',
    draw: (ctx, t) => {
      for (const { at, size, n, way } of wisps) {
        if (!at || size <= 0.02) continue;
        glow(ctx, at.x, at.y, 18 * e * size, look.light, 0.5);
        look.draw(ctx, at, n, t, e * size, way);
      }
    },
  });
  /** What burns up from a wisp and is left behind it: ghost fire. */
  const trail = ({ x, y }, vx = 0, size = rng.range(3, 4.6) * e, layer = 'ground') => b.fx.add({ x: x + rng.range(-3, 3) * e, y: y - 3 * e, vx, vy: -rng.range(0.4, 0.9), life: rng.int(10, 18), size, size1: 0.6, stops: look.stops, shape: 'px', pbFlame: layer === 'top' ? look.flame : look.trail, layer });
  const circle = (wisp, tick, { x, y }) => {
    const a = tick * 0.07 + (wisp.n / COUNT) * Math.PI * 2;
    wisp.at = { x: x + Math.cos(a) * 20 * look.wide * e, y: y + Math.sin(a) * 10 * look.wide * e - 2 };
    wisp.way = Math.atan2(Math.cos(a) * 0.5, -Math.sin(a));
  };
  try {
    // One after another they light up round it...
    b.sfx('ghost', 0.7, user.x, 1.2);
    b.sfx('flame_start', 0.4, user.x, 0.6);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.2);
      look.lights(user, i);
      for (const wisp of wisps) {
        if (i < wisp.n * 5) continue;
        if (i === wisp.n * 5) b.sfx('twinkle', 0.35, user.x, 0.6 + wisp.n * 0.08);
        wisp.size = Math.min(1, wisp.size + 0.12);
        circle(wisp, i, pbLmBody(user));
        if (i % 2 === wisp.n % 2) trail(wisp.at);
      }
      b.dimT = 0.35;
      yield;
    }
    // ... and drift over to the target, one after another.
    b.threat(user, target, 'proj', wisps[0].at);
    b.sfx('wave', 0.4, user.x, 1.6);
    b.sfx('ghost', 0.5, user.x, 1.5);
    for (let i = 0; i < 170 && wisps.some(({ is }) => is === 'waiting' || is === 'flying'); i++) {
      const to = pbLmBody(target), isThere = pbLmCanHit(target);
      look.sends(user, i);
      for (const wisp of wisps) {
        if (wisp.is === 'waiting') {
          circle(wisp, GATHER + i, pbLmBody(user));
          if (i < wisp.n * 6) continue;
          Object.assign(wisp, { is: 'flying', base: { ...wisp.at }, way: pbLmAngle(wisp.at, to) });
        }
        if (wisp.is === 'flying') {
          const { base, n } = wisp;
          if (isThere) wisp.way += Math.max(-0.06, Math.min(0.06, pbLmWrap(pbLmAngle(base, to) - wisp.way)));
          base.x += Math.cos(wisp.way) * SPEED;
          base.y += Math.sin(wisp.way) * SPEED;
          wisp.gone += SPEED;
          const weave = Math.sin(wisp.gone * 0.09 + n) * 8;
          wisp.at = { x: base.x - Math.sin(wisp.way) * weave, y: base.y + Math.cos(wisp.way) * weave * 0.7 };
          trail(wisp.at, -Math.cos(wisp.way) * 0.7);
          if (isThere && pbLmDistance(base, to) < target.radius + 6) {
            wisp.is = 'round';
            b.sfx('twinkle', 0.35, target.x, 0.7);
          } else if (wisp.gone > FAR) wisp.is = 'lost';
        }
        if (wisp.is === 'round') {
          const a = ++wisp.turn * 0.22 + (wisp.n / COUNT) * Math.PI * 2, r = Math.max(target.radius + 4, 20 - wisp.turn * 0.3);
          wisp.at = { x: to.x + Math.cos(a) * r, y: to.y + Math.sin(a) * r * 0.45 };
          if (i % 2 === wisp.n % 2) trail(wisp.at);
        } else if (wisp.is === 'lost') wisp.size = Math.max(0, wisp.size - 0.08);
      }
      b.dimT = 0.2;
      yield;
    }
    const arrived = wisps.filter(({ is }) => is === 'round'), isLit = arrived.length >= 3 && pbLmCanHit(target);
    for (let i = 0; i < 10; i++) {
      for (const wisp of wisps) {
        if (!wisp.at) continue;
        if (wisp.is === 'round') wisp.at = { x: pbLmLerp(wisp.at.x, target.x, 0.18), y: pbLmLerp(wisp.at.y, pbLmBody(target).y, 0.18) };
        else wisp.size = Math.max(0, wisp.size - 0.12);
      }
      yield;
    }
    visual.dead = true;
    if (!isLit) {
      for (const { at } of arrived) look.bursts(b, at, e, false);
      b.miss(target, move);
      pbTfRest(user);
      for (let i = 0; i < 10; i++) yield;
      return;
    }
    // They burst on it, and it burns.
    for (const { at } of arrived) look.bursts(b, at, e, true);
    b.sfx('flame_start', 0.9, target.x, 0.8);
    b.sfx('ghost', 0.8, target.x, 1.3);
    b.flash([90, 60, 220], 0.12, 5);
    b.punch(0.1);
    b.shakeAdd(0.4);
    b.decals.scorch(target.x, target.y, 9);
    pbFkVisual(b, {
      layer: 'top',
      owner: 'arena',
      life: 60,
      update: () => target.hidden || (rng.chance(target.radius / 14) && trail({ x: target.x + rng.range(-target.radius, target.radius), y: target.y - target.z - rng.range(0, target.bodyH * 0.7) }, 0, rng.range(2, 4), 'top'), false),
      draw: () => {},
    });
    if (target.status || !inflict(b, target, 'brn')) pbLmSay(b, target, 'BUT IT FAILED!', '#c8c8c8');
    pbTfRest(user);
    for (let i = 0; i < 16; i++) yield;
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}
