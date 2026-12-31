// Engine patch 115-meowth-moves: the moves the engine lacked, both of which Meowth learns in the games (what each shows: prelude.js).

/* --------------------------------------------------------------------------------------------------------------- Screech */

/** Two jagged lines of its shriek, `r` from `at`, the way `way` points, thin and even as the sheet draws the one round its head. */
function pbNyDrawShriek(ctx, at, way, r, thick, alpha) {
  if (alpha <= 0) return;
  const WIDE = 0.46; // prettier-ignore
  ctx.save();
  ctx.globalAlpha *= Math.min(1, alpha);
  for (const [colour, share] of [
    ['rgba(150, 112, 16, 0.75)', 2],
    ['#fff27a', 1],
  ])
    for (const back of [0, 6 * thick]) {
      const far = r - back, teeth = Math.round((far * WIDE) / (thick * 3)); // prettier-ignore
      if (teeth < 2) continue;
      ctx.strokeStyle = colour;
      ctx.lineWidth = thick * share * (back ? 0.8 : 1.1);
      ctx.beginPath();
      for (let n = 0; n <= 2 * teeth; n++) {
        const a = way + WIDE * (n / teeth - 1), d = far + (n % 2 ? 1.6 : -1.6) * thick; // prettier-ignore
        ctx.lineTo(at.x + Math.cos(a) * d, at.y + Math.sin(a) * d);
      }
      ctx.stroke();
    }
  ctx.restore();
}

function* pbNyScreech(b, user, target, move, { glow }) {
  const BREATHES = 14, COUNT = 5, GAP = 8, SPEED = 7, k = pbNySize(user), thick = Math.max(1, pbEffectScale(user.spec, {})), waves = []; // prettier-ignore
  let clock = -1, hears = 0; // (hears: how much the shriek is in the foe's ears)
  const mouth = () => user.pt('head');
  const visual = pbNyVisual(b, {
    layer: 'top',
    owner: 'arena',
    draw: (ctx, t, age, { screech }) => {
      if (clock >= 0 && clock < COUNT * GAP + 6 && !user.hidden) {
        const at = mouth(), u = (clock % (2 * GAP)) / (2 * GAP); // prettier-ignore
        glow(ctx, at.x, at.y, 26 * k, [255, 240, 120], 0.35);
        pbFxPieceAt(ctx, pbFxOnce(screech.rays, u), at, k * (1 + 0.25 * u), { flip: Math.cos(user.ang) < 0 });
      }
      for (const { x, y, way, far, reach } of waves) pbNyDrawShriek(ctx, { x, y }, way, far, thick * (0.8 + far / 160), Math.min(1, far / 14, (reach - far) / 12));
      if (hears > 0.02 && !target.hidden) {
        const at = target.pt('head'), size = Math.max(0.6, target.bodyH / 34); // prettier-ignore
        for (const side of [-1, 1]) pbNyDrawShriek(ctx, at, side > 0 ? 0 : Math.PI, (target.radius * 0.7 + 3 + 3 * (t % 3)), size, hears);
      }
    },
  });
  try {
    // It draws a deep breath...
    let way = user.ang;
    for (let i = 0; i < BREATHES; i++) {
      way = pbLmTurnTo(user, target, way, 0.3);
      pbZrHold(user, 'Shrieks', 0);
      pbLmInflow(b, mouth(), PB_NY_STOPS.light, { near: 10, far: 24 });
      yield;
    }
    // ... and shrieks: line after line flies at the foe.
    b.sfx('screech', 1, user.x, 1.15);
    b.sfx('ap28mc_metal_screech', 0.5, user.x, 1.3);
    b.threat(user, target, 'proj', {});
    let isHeard = false;
    for (clock = 0; clock < COUNT * GAP + 50; clock++) {
      const isLoud = clock < COUNT * GAP;
      way = pbLmTurnTo(user, target, way, 0.3);
      pbZrHold(user, 'Shrieks', isLoud ? 1 + (Math.floor(clock / 4) % 4) : 5);
      if (isLoud && clock % GAP === 0) {
        const from = mouth(), to = pbLmCanHit(target) ? pbLmBody(target) : { x: from.x + 100 * Math.cos(way), y: from.y + 100 * Math.sin(way) }; // prettier-ignore
        waves.push({ ...from, way: Math.atan2(to.y - from.y, to.x - from.x), far: 4, reach: Math.max(24, Math.hypot(to.x - from.x, to.y - from.y)) });
        b.shakeAdd(0.12);
      }
      for (const wave of waves) wave.far += SPEED;
      const arrived = waves.filter(({ far, reach }) => far >= reach).length;
      if (arrived && !isHeard) {
        isHeard = true;
        if (!pbLmCanHit(target)) b.miss(target, move);
        else {
          b.sfx('screech', 0.4, target.x, 0.9);
          pbLmSparks(b, pbLmBody(target), PB_NY_STOPS.shriek, 12, [1.4, 3.8]);
          pbLmStage(b, target, 'def', -2, 'DEFENSE');
        }
      }
      hears = isHeard && pbLmCanHit(target) && arrived < COUNT ? 1 : hears * 0.8;
      if (arrived === COUNT && hears < 0.02 && clock > COUNT * GAP + 12) break;
      yield;
    }
    pbTfRest(user);
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
} // prettier-ignore

/* ----------------------------------------------------------------------------------------------------------------- Fling */

/** From 0 to 1, slow at both ends. */
const pbNyEase = (u) => u * u * (3 - 2 * u);

/** A bomb goes off on the ground at `at`; the foe is hurt if it is near. */
function pbNyBombGoesOff(b, user, target, move, at, share, isLast) {
  const k = Math.max(0.9, 1.25 * pbNySize(user)), reach = 26; // prettier-ignore
  b.sfx('explosion', isLast ? 0.9 : 0.6, at.x, isLast ? 0.95 : 1.15);
  b.shakeAdd(isLast ? 0.7 : 0.4);
  b.addLight?.(at.x, at.y, 60, [255, 180, 80], 0.8, 10);
  pbNyBurst(b, 'balloon.flash', { x: at.x, y: at.y - 10 }, { k: k * 0.8, ticks: 3, grow: 0.6 });
  pbNyBurst(b, 'balloon.blast', at, { k: k * (isLast ? 1.35 : 1.1), ticks: 2, flip: at.x < user.x });
  b.decals.scorch(at.x, at.y, 11);
  b.decals.crater?.(at.x, at.y, isLast ? 9 : 6);
  for (let n = 0; n < 6; n++)
    b.fx.add({ x: at.x + b.vrng.range(-10, 10), y: at.y - b.vrng.range(0, 14), vx: b.vrng.range(-0.5, 0.5), vy: -b.vrng.range(0.3, 0.9), life: b.vrng.int(24, 42), size: 3, size1: 9, stops: PB_NY_STOPS.smoke, shape: 'pxpuff', add: false });
  if (!pbLmCanHit(target) || pbLmDistance(at, target) > target.radius + reach) return 0;
  return b.hit(user, target, move, { frac: share, kb: isLast ? 3.6 : 0.3, kbAng: pbLmDistance(at, target) > 4 ? pbLmAngle(at, target) : pbLmAngle(user, target), hitstop: isLast ? 10 : 4, shake: isLast ? 0.8 : 0.3, punch: isLast ? 0.16 : 0.05, fx: 'fire', burst: false, impact: isLast });
} // prettier-ignore

/** How high the basket is on the balloon's picture. */
const PB_NY_BASKET = 15;

function* pbNyFling(b, user, target, move) {
  const CALLS = 22, HOPS = 10, RISES = 34, HIGH = 46, BOMBS = 3, GAP = 13, FLIES = 17, STANDS = 58, height = user.z, k = pbNySize(user) * 0.9, bombs = []; // prettier-ignore
  const balloon = { x: user.x, y: user.y, z: 110, alpha: 0, sways: 0 };
  let landed = 0, isAboard = false; // prettier-ignore
  /** The balloon, `behind` it all of it, and before it the front of the basket once more, which hides its feet. */
  const drawn = (behind, piece) =>
    pbNyVisual(b, {
      layer: 'depth',
      owner: 'arena',
      y: () => balloon.y - behind,
      draw: (ctx, t, age, { balloon: { whole } }) => {
        const { x, y, z } = isAboard ? user : balloon;
        pbFxPieceAt(ctx, piece(whole[0]), { x, y: y - z + 3 * k }, k, { alpha: balloon.alpha, angle: 0.03 * Math.sin(balloon.sways * 0.07) });
      },
    });
  const front = (all) => ({ ...all, y: all.y + all.h - PB_NY_BASKET, h: PB_NY_BASKET, py: PB_NY_BASKET });
  const visuals = [drawn(0.5, (all) => all), drawn(-0.5, front)];
  const thrown = pbNyVisual(b, {
    layer: 'top',
    owner: 'arena',
    draw: (ctx, t, age, { balloon: { bombs: fuses } }) => {
      for (const { x, y, z, u, n } of bombs)
        if (u < 1) {
          ctx.fillStyle = 'rgba(16, 12, 28, 0.3)';
          ctx.beginPath();
          ctx.ellipse(x, y, 5 * k * u + 2, 2.4 * k * u + 1, 0, 0, Math.PI * 2);
          ctx.fill();
          pbFxPieceAt(ctx, pbFxOnce(fuses, u), { x, y: y - z }, k, { angle: 5 * u * (n % 2 ? -1 : 1) });
        }
    },
  });
  /** Every tick: the balloon sways, the bombs fall and go off. */
  const goesOn = () => {
    balloon.sways++;
    user.vz = 0; // (it does not fall)
    if (isAboard) Object.assign(balloon, { x: user.x, y: user.y, z: user.z });
    for (const bomb of bombs) {
      if (bomb.u >= 1) continue;
      bomb.u += 1 / FLIES;
      const u = Math.min(1, bomb.u);
      Object.assign(bomb, { x: pbLmLerp(bomb.from.x, bomb.to.x, u), y: pbLmLerp(bomb.from.y, bomb.to.y, u), z: bomb.from.z * (1 - u * u) + 16 * Math.sin(u * Math.PI) });
      if (bomb.u >= 1 && pbNyBombGoesOff(b, user, target, move, bomb.to, 1 / BOMBS, bomb.n === BOMBS - 1) > 0) landed++;
    }
  };
  try {
    // It knows what is coming, and there comes the balloon...
    let way = user.ang;
    b.sfx('twinkle', 0.5, user.x, 1.2);
    b.sfx('og11_dark_whoosh', 0.35, user.x, 1.3);
    for (let i = 0; i < CALLS; i++) {
      way = pbLmTurnTo(user, target, way, 0.3);
      pbZrHold(user, i < 14 ? 'ArmsCrossed' : 'Crouches', i < 14 ? 0 : 1);
      const u = pbNyEase((i + 1) / CALLS);
      Object.assign(balloon, { x: user.x, y: user.y, z: 110 * (1 - u) + height, alpha: Math.min(1, (i + 1) / 10) });
      goesOn();
      yield;
    }
    // ... it hops in...
    b.sfx('dodge', 0.5, user.x, 1.3);
    for (let i = 0; i < HOPS; i++) {
      pbZrHold(user, 'Leaps', Math.min(3, Math.floor(i / 2.5)));
      user.z = height + 12 * k * Math.sin(((i + 1) / HOPS) * Math.PI);
      goesOn();
      yield;
    }
    // ... and up they go, until the foe is in reach.
    isAboard = true;
    b.sfx('og11_dark_whoosh', 0.4, user.x, 0.9);
    for (let i = 0; i < 2 * RISES; i++) {
      way = pbLmTurnTo(user, target, way, 0.3);
      user.z = height + HIGH * pbNyEase(Math.min(1, (i + 1) / RISES));
      pbZrHold(user, 'HandsOnHips', Math.floor(i / 8) % 2);
      const far = pbLmDistance(user, target);
      if (far > STANDS && i > 6) pbLmStep(b, user, way, Math.min(4.6, far - STANDS));
      goesOn();
      if (i >= RISES && far < STANDS + 8) break;
      yield;
    }
    // Three bombs.
    for (let i = 0; i < BOMBS * GAP; i++) {
      const at = i % GAP, n = Math.floor(i / GAP); // prettier-ignore
      user.z = height + HIGH;
      way = pbLmTurnTo(user, target, way, 0.4);
      pbZrHold(user, 'CoinThrow', at < 4 ? 0 : at < 7 ? 1 : 2);
      if (at === 4) {
        const paw = pbNyPaw(user), isSeen = pbLmCanHit(target); // prettier-ignore
        const to = isSeen ? { x: target.x + (target.mvx || 0) * FLIES * 0.6, y: target.y + (target.mvy || 0) * FLIES * 0.6 } : { x: user.x + Math.cos(way) * STANDS, y: user.y + Math.sin(way) * STANDS }; // prettier-ignore
        bombs.push({ n, u: 0, x: paw.x, y: user.y, z: user.y - paw.y, from: { x: paw.x, y: user.y, z: user.y - paw.y }, to });
        b.threat(user, target, 'aoe', to);
        b.sfx('dash', 0.45, user.x, 1.1);
      }
      goesOn();
      yield;
    }
    // It watches, comes down, and hops out; the balloon goes on its way.
    for (let i = 0; i < 26; i++) {
      pbZrHold(user, landed && i > 6 ? 'HandsOnHips' : 'CoinThrow', landed && i > 6 ? Math.floor(i / 5) % 2 : 2);
      const u = Math.min(1, Math.max(0, (i - 6) / 20));
      user.z = height + HIGH * (1 - pbNyEase(u));
      goesOn();
      yield;
    }
    if (!landed) b.miss(target, move);
    isAboard = false;
    const lastAt = { ...balloon };
    b.sfx('dodge', 0.5, user.x, 1.2);
    for (let i = 0; i < 16; i++) {
      pbZrHold(user, 'Leaps', Math.min(4, 1 + Math.floor(i / 4)));
      user.z = height + 10 * k * Math.sin(((i + 1) / 16) * Math.PI);
      if (i < 9) pbLmStep(b, user, Math.cos(way) > 0 ? Math.PI : 0, 1.8);
      Object.assign(balloon, { z: lastAt.z + 5.5 * i, alpha: 1 - i / 16 });
      goesOn();
      yield;
    }
    pbTfRest(user);
  } finally {
    for (const visual of [...visuals, thrown]) visual.dead = true;
    Object.assign(user, { z: height, freezeFrame: null });
  }
} // prettier-ignore

/**
 * Adds the hidden species pbMeowthMoves, the holder of the moves the engine lacked, to the species table (as pbLugiaMoves: patch 21).
 * @param {object} table  the engine's species table
 * @param {{glow: Function}} helpers  the engine's soft glow
 */
function pbAddMeowthMoves(table, helpers) {
  const base = table.bisharp;
  if (!base) throw new Error('pbMeowthMoves: no bisharp to base the move holder on');
  const screech = {
    name: 'Screech',
    type: 'normal',
    cat: 'status',
    power: 0,
    range: [0, 200],
    cooldown: 600,
    sound: true,
    pbOwnSize: true, // (drawn to its user's size already: patch 39)
    // for the computer: worth more with blows of its own to follow, and nothing once the foe's Defense is down
    utility: (user, target) => ((target?.stages?.def || 0) <= -4 ? 0 : user.moves.some(({ cat }) => cat === 'phys') ? 60 : 20),
    *run(b, user, target) {
      yield* pbNyScreech(b, user, target, this, helpers);
    },
  };
  const fling = {
    name: 'Fling',
    type: 'dark',
    cat: 'phys',
    power: 70,
    range: [40, 200],
    cooldown: 210,
    projectile: true,
    pbOwnSize: true,
    *run(b, user, target) {
      yield* pbNyFling(b, user, target, this, helpers);
    },
  };
  table.pbMeowthMoves = { ...base, moves: [screech, fling], locked: true, held: true, mega: undefined, megaAlt: undefined };
}
