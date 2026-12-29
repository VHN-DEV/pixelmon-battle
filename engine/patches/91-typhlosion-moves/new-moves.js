// Engine patch 91-typhlosion-moves: moves Typhlosion learns in the games and the engine lacks (what each shows: prelude.js).

/**
 * Adds the hidden species pbTyphlosionMoves, the holder of these moves, to the species table (as pbLugiaMoves: patch 21).
 * @param {object} table  the engine's species table
 * @param {{glow: Function, slam: Function}} helpers  the engine's soft glow, and its ring and dust of a heavy blow
 */
function pbAddTyphlosionMoves(table, helpers) {
  const base = table.bisharp;
  if (!base) throw new Error('pbTyphlosionMoves: no bisharp to base the move holder on');
  const moves = [
    ['Incinerate', 60, [30, 220], 200, pbTyIncinerate, { projectile: true }],
    // (half its throws miss in the games; here it can be dodged, and is back as late as Dynamic Punch, that is as inaccurate)
    ['Inferno', 100, [30, 190], 420, pbTyInferno],
  ].map(([name, power, range, cooldown, play, flags]) => ({
    name,
    type: 'fire',
    cat: 'spec',
    power,
    range,
    cooldown,
    pbOwnSize: true, // (drawn to its user's size already: patch 39)
    ...flags,
    *run(b, user, target) {
      yield* play(b, user, target, this, helpers);
    },
  }));
  table.pbTyphlosionMoves = { ...base, moves, locked: true, held: true, mega: undefined, megaAlt: undefined };
}

/* ------------------------------------------------------------------------------------------------------------ Incinerate */

function* pbTyIncinerate(b, user, target, move, { glow }) {
  const k = user.scale, COUNT = 3, GATHER = 20, GAP = 13, SPEED = 5.5, RADIUS = 11 * k, FAR = move.range[1] + 60, balls = [];
  let facing = pbLmAngle(user, target), grown = 0, dealt = 0;
  const mouth = () => pbLmOrbAtMouth(user, facing, RADIUS * grown, false);
  const visual = pbTyVisual(b, {
    layer: 'top',
    owner: 'arena',
    draw: (ctx, t, age, { ball: { turning } }) => {
      const draw = (at, size, flip) => {
        glow(ctx, at.x, at.y, 26 * k * size, PB_FIRE_GLOW, 0.6);
        pbFxPieceAt(ctx, pbFxFrame(turning, t, 2), at, k * size, { flip });
      };
      if (grown > 0.05 && !user.hidden) draw(mouth(), grown, pbTySide(user) < 0);
      for (const { at, way, isFlying } of balls) if (isFlying) draw(at, 1, Math.cos(way) < 0);
    },
  });
  try {
    b.sfx('inhale', 0.5, user.x, 1.1);
    b.sfx('fire_charge', 0.6, user.x, 1.1);
    for (let i = 0; i < GATHER + COUNT * GAP + FAR / SPEED; i++) {
      const n = (i - GATHER) / GAP, shot = Math.max(0, Math.floor(n)), since = i - GATHER - shot * GAP;
      facing = pbLmTurnTo(user, target, facing, 0.2);
      // a ball grows before its mouth, and is spat; then the next
      if (n < 0) {
        pbLsHold(user, 'FireBreath', 0);
        grown = pbLmChargeGrowth(i, GATHER);
        pbLmInflow(b, mouth(), PB_FIRE_EMBERS, { near: 12, far: 28, size: [1, PB_FLAME_SPARK] });
      } else if (shot < COUNT) {
        pbLsHold(user, 'FireBreath', since < 5 ? 1 : 2);
        if (since === 0) {
          const at = { ...mouth(), r: RADIUS };
          balls.push({ at, way: pbLmAngle(at, pbLmBody(target)), gone: 0, isFlying: true });
          b.threat(user, target, 'proj', at);
          b.sfx('fireball_launch', 0.8, user.x, 0.9 + 0.08 * shot);
          b.shakeAdd(0.12);
        }
        grown = shot < COUNT - 1 ? Math.max(0, (since - 3) / (GAP - 3)) : 0;
      } else if (since === 0) pbTfRest(user);
      const to = pbLmBody(target), isThere = pbLmCanHit(target);
      for (const ball of balls) {
        if (!ball.isFlying) continue;
        const { at } = ball;
        if (isThere) ball.way += Math.max(-0.05, Math.min(0.05, pbLmWrap(pbLmAngle(at, to) - ball.way)));
        at.x += Math.cos(ball.way) * SPEED;
        at.y += Math.sin(ball.way) * SPEED;
        ball.gone += SPEED;
        pbTfPuffs(b, { x: at.x - Math.cos(ball.way) * 8 * k, y: at.y - Math.sin(ball.way) * 8 * k }, ball.way + Math.PI, 2, { speed: 0.9, spread: 5 * k, size: [2.2, 4], life: [9, 16], layer: 'ground' });
        if (ball.gone > FAR) ball.isFlying = false;
        if (!isThere || pbLmDistance(at, to) > target.radius + RADIUS) continue;
        ball.isFlying = false;
        const isLast = ball === balls[COUNT - 1];
        dealt += b.hit(user, target, move, { frac: 1 / COUNT, kb: isLast ? 2.6 : 0.8, kbAng: ball.way, hitstop: isLast ? 9 : 4, shake: isLast ? 0.6 : 0.3, punch: isLast ? 0.12 : 0.04, fx: 'fire', burst: false, impact: isLast, light: 0.4 }) || 0;
        pbTyBurst(b, 'ball.burst', at, { k: k * 1.3 * pbTyBig(target), ticks: 4, grow: 0.3 });
        pbTyGroundFire(b, 'pillar.up', target.x + b.vrng.range(-8, 8), target.y + 2, k * (isLast ? 1.1 : 0.8), { ticks: 5, flip: balls.length % 2 > 0 });
        pbTfPuffs(b, at, ball.way, 8, { speed: 1.8, spread: 9 * k, size: [2.4, 4.4], life: [12, 22] });
        b.decals.scorch(target.x, target.y, 7);
        b.sfx('vr44f_bomb', 0.7, target.x, 1.15);
      }
      if (shot >= COUNT && since > 8 && !balls.some(({ isFlying }) => isFlying)) break;
      yield;
    }
    if (!dealt) b.miss(target, move);
  } finally {
    visual.dead = true;
    pbTfRest(user);
  }
}

/* --------------------------------------------------------------------------------------------------------------- Inferno */

/** Inferno's fire, darker than any other (patch 34's flames). */
PB_FLAME_COLORS.dark = {
  hues: PB_FLAME_COLORS.fire.hues,
  bands: [
    [0, [64, 6, 10], 0.45],
    [0.1, [112, 12, 12], 0.95],
    [0.22, [178, 32, 12], 1],
    [0.34, [230, 80, 18], 1],
    [0.5, [255, 150, 44], 1],
    [0.72, [255, 224, 136], 1],
  ],
};

/** The thick fire of the sheet's breath, standing on the ground at (x, y) and burning out there, `ticks` a frame. */
function pbTyThickFire(b, x, y, k, { flip = false, ticks = 5, from = 0 } = {}) {
  const HELD = 27, WIDE = 34; // (the ground under where the sheet holds it, and half its width)
  pbTyVisual(b, {
    layer: 'depth',
    y: () => y,
    owner: 'arena',
    pbFlame: 'dark',
    life: (5 - from) * ticks,
    draw: (ctx, t, age, { breath }) => pbFxFireAt(ctx, breath.out[Math.min(4, from + Math.floor(age / ticks))], { x: x - (flip ? -1 : 1) * WIDE * k, y: y - HELD * k }, k, { flip }),
  });
}

function* pbTyInferno(b, user, target, move, { glow, slam }) {
  const k = user.scale, GATHER = 40, STEP = 15 * k, SPEED = 6, HITS = [0.4, 0.2, 0.2, 0.2], GAP = 11, heat = { power: 0 };
  let facing = pbLmAngle(user, target), dealt = 0;
  const visual = pbTyVisual(b, {
    layer: 'depth',
    y: () => user.y - 0.5,
    pbFlame: 'fire',
    draw: (ctx, t, age, fx) => {
      if (user.hidden || heat.power <= 0.02) return;
      const at = pbTfMiddle(user);
      glow(ctx, at.x, at.y, 56 * k * heat.power, [255, 84, 24], 0.6);
      pbTyDrawCrown(ctx, fx, user, heat.power * 0.66, t);
    },
  });
  try {
    // It draws its head far back, the fire of its collar going in...
    b.sfx('inhale', 0.8, user.x, 0.75);
    b.sfx('fire_charge', 0.8, user.x, 0.6);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.2);
      if (i < 20) pbLsHold(user, 'CollarFlare', i < 5 ? 0 : 1 + (Math.floor(i / 4) % 2));
      else pbLsHold(user, 'HeadBack', Math.min(2, Math.floor((i - 20) / 6)));
      heat.power = pbLmChargeGrowth(i, GATHER);
      pbLmInflow(b, user.pt('head'), PB_FIRE_EMBERS, { near: 12, far: 40, size: [1, PB_FLAME_SPARK] });
      b.dimT = 0.35 * heat.power;
      b.shakeAdd(0.012 * heat.power);
      yield;
    }
    // ... and breathes it out, thick and dark: it rolls over the ground, higher and higher, to the target...
    const way = pbLmCanHit(target) ? pbLmAngle(user, target) : facing, flip = Math.cos(way) < 0;
    const reach = pbLmCanHit(target) ? Math.min(move.range[1] + 20, pbLmDistance(user, target)) : 130, start = user.radius + 20 * k;
    b.threat(user, target, 'proj', user.pt('head'));
    b.sfx('st27pd2_flame_roar', 1, user.x, 0.7);
    b.sfx('dbva_fire_slam', 0.6, user.x, 0.7);
    b.flash([255, 120, 60], 0.14, 5);
    b.punch(0.1);
    const at = (far) => ({ x: user.x + Math.cos(way) * far, y: user.y + Math.sin(way) * far + 3 });
    for (let i = 0, far = start, next = start; far < Math.max(reach, start + 1); i++, far += SPEED) {
      pbLsHold(user, 'FireBreath', i < 4 ? 1 : 2);
      heat.power = Math.max(0, 1 - i / 14);
      for (; next <= far; next += STEP) {
        const { x, y } = at(next);
        pbTyThickFire(b, x, y, k * Math.min(1.1, 0.6 + (next - start) / 160), { flip, ticks: 4 });
        b.decals.scorch(x, y, 8);
      }
      const front = at(far);
      pbTfPuffs(b, { x: front.x, y: front.y - 14 * k }, way, 2, { speed: 2, spread: 11 * k, size: [2, 4] });
      b.shakeAdd(0.06);
      yield;
    }
    // ... and piles up over it from both sides, blow after blow; it goes on burning.
    const to = pbLmCanHit(target) ? target : at(reach), size = pbTyBig(target), isCaught = pbLmCanHit(target) && target.z < 40 && pbLmDistance(at(reach), target) < target.radius + 22 * k;
    if (!isCaught) b.miss(target, move);
    for (let i = 0; i < HITS.length * GAP; i++) {
      const n = i / GAP;
      if (Number.isInteger(n)) {
        const isFirst = n === 0, isLast = n === HITS.length - 1;
        for (const side of [-1, 1]) pbTyThickFire(b, to.x + side * 13 * k * size, to.y + (n % 2 ? 1 : 3) * side + 2, k * size * (isFirst || isLast ? 1.15 : 0.95), { flip: side > 0, ticks: 4, from: isFirst ? 0 : 1 });
        b.sfx('vr44f_bomb', isFirst ? 1 : 0.6, to.x, 0.75 + 0.06 * n);
        b.decals.scorch(to.x, to.y, 12 + 3 * n);
        if (isFirst) slam(b, to.x, to.y, 1.3, { sfx: false, ringCol: '#ff9a5a' });
        if (isCaught && pbLmCanHit(target)) dealt += b.hit(user, target, move, { frac: HITS[n], kb: isLast ? 3 : 0.3, kbAng: way, hitstop: isFirst || isLast ? 10 : 3, shake: isFirst ? 0.9 : 0.4, punch: isFirst ? 0.18 : 0.04, fx: 'fire', burst: false, impact: isFirst, light: 0.4, sureHit: n > 0, ...(isLast && { status: { s: 'brn', p: 1 } }) }) || 0;
      }
      pbLsHold(user, 'FireBreath', i < 10 ? 2 : 0);
      heat.power = Math.max(0, heat.power - 0.07);
      if (i % 2) pbTfPuffs(b, { x: to.x, y: to.y - 12 * k }, -Math.PI / 2, 2, { speed: 1.6, spread: 15 * k * size, size: [2.4, 4.6], life: [14, 26] });
      if (i % 9 === 4) pbTySmokeOver(b, to, size);
      b.dimT = 0.3;
      yield;
    }
    if (isCaught) b.fireAt(to.x, to.y, 22);
    pbTfRest(user);
    for (let i = 0; i < 14; i++) yield;
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/** Dark smoke rising off the fire over `at`. */
const pbTySmokeOver = (b, at, size) => b.fx.add({ x: at.x + b.vrng.range(-12, 12) * size, y: at.y - 26 * size, vx: b.vrng.range(-0.2, 0.2), vy: -0.8, drag: 0.01, life: b.vrng.int(30, 46), size: 3, size1: 9, stops: PB_TY_SMOKE, shape: 'pxpuff', add: false });
