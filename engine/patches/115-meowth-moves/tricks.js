// Engine patch 115-meowth-moves: its own looks of Pay Day, Fury Swipes and Taunt (what each shows: prelude.js). Each keeps its move's own
// rules.

/* --------------------------------------------------------------------------------------------------------------- Pay Day */

function* pbNyPayDay(b, user, target, move) {
  const WINDS = 16, COUNT = 5, GAP = 8, SPEED = 8, REACH = 230, LIES = 300, k = Math.max(1, pbNySize(user)), rng = b.vrng, coins = []; // prettier-ignore
  let landed = 0;
  // (the coins outlive the move: they lie where they fell; taken: by who picks up what lies about)
  b.visual({
    layer: 'depth',
    owner: 'arena',
    life: WINDS + COUNT * GAP + LIES,
    y: () => target.y + 1,
    draw: (ctx, t, age) => {
      if (!PB_NY_FX.ready) return;
      const ends = (WINDS + COUNT * GAP + LIES - age) / 40;
      for (const { x, y, z, spin, rest, taken } of coins) {
        if (taken) continue;
        if (!rest) {
          ctx.fillStyle = 'rgba(16, 12, 28, 0.25)';
          ctx.fillRect(x - 2 * k, y - 0.5, 4 * k, 1.5);
        }
        pbFxPieceAt(ctx, PB_NY_FX.coin.spins[rest ? 1 : Math.floor(spin) % 2], { x, y: y - z }, k * (rest ? 0.85 : 1), { alpha: ends });
      }
    },
    update: () => {
      for (const coin of coins) {
        if (!coin.falls || coin.rest) continue;
        coin.vz -= 0.24;
        coin.x += coin.vx;
        coin.y += coin.vy;
        coin.z += coin.vz;
        coin.spin += 0.45;
        if (coin.z > 0) continue;
        coin.z = 0;
        if (coin.vz < -1.2) {
          Object.assign(coin, { vz: -0.42 * coin.vz, vx: coin.vx * 0.55, vy: coin.vy * 0.55 });
          b.sfx('rb9_coin', 0.25, coin.x, 1 + 0.06 * coin.n);
        } else Object.assign(coin, { rest: true, restAt: b.frame });
      }
    },
  });
  try {
    // A coin gleams in its paw behind its back...
    b.sfx('twinkle', 0.6, user.x, 0.95);
    b.sfx('rb9_coin', 0.45, user.x, 0.8);
    let way = user.ang;
    for (let i = 0; i < WINDS; i++) {
      way = pbLmTurnTo(user, target, way, 0.3);
      pbZrHold(user, 'CoinThrow', 0);
      if (i % 3 === 0) pbLmInflow(b, pbLmBody(user), PB_NY_STOPS.gold, { near: 8, far: 18, shape: 'star' });
      yield;
    }
    // ... and it throws them, one after the other.
    b.coinsOut?.(coins, user);
    for (let i = 0; i < COUNT * GAP + 44; i++) {
      const n = Math.floor(i / GAP), at = i % GAP; // prettier-ignore
      if (n < COUNT) {
        way = pbLmTurnTo(user, target, way, 0.4);
        pbZrHold(user, 'CoinThrow', at < 2 ? 0 : at < 5 ? 1 : 2);
        if (at === 2) {
          const from = pbNyPaw(user), to = pbLmCanHit(target) ? pbLmBody(target) : { x: from.x + 80 * Math.cos(way), y: from.y + 80 * Math.sin(way) }; // prettier-ignore
          // (at where the foe is going)
          const flies = (0.5 * Math.hypot(to.x - from.x, to.y - from.y)) / SPEED, a = Math.atan2(to.y + (target.mvy || 0) * flies - from.y, to.x + (target.mvx || 0) * flies - from.x); // prettier-ignore
          const coin = { n, a, x: from.x, y: user.y, z: user.y - from.y, far: 0, spin: n, falls: false, rest: false };
          coins.push(coin);
          b.threat(user, target, 'proj', { x: from.x, y: from.y });
          b.sfx('dash', 0.35, user.x, 1.5 + 0.05 * n);
          b.sfx('rb9_coin', 0.4, user.x, 1.1 + 0.05 * n);
          pbLmSparks(b, from, PB_NY_STOPS.gold, 3, [0.8, 2]);
        }
      } else if (n === COUNT && at === 0) user.freezeFrame = 2;
      else if (i === COUNT * GAP + 10) pbZrHold(user, 'HandsOnHips', 0);
      let isFlying = false;
      for (const coin of coins) {
        if (coin.falls) continue;
        isFlying = true;
        // (it flies from its paw's height to the middle of the foe: z stays, y takes up the difference)
        const { a } = coin, to = pbLmBody(target); // prettier-ignore
        coin.x += Math.cos(a) * SPEED;
        coin.y += Math.sin(a) * SPEED;
        coin.spin += 0.4;
        coin.far += SPEED;
        const hits = pbLmCanHit(target) && Math.hypot(to.x - coin.x, to.y - (coin.y - coin.z)) < target.radius * 0.6 + 6;
        if (!hits && coin.far < REACH) continue;
        // (from now on it falls: z is its height over the ground it stands on)
        const drawnAt = coin.y - coin.z, ground = hits ? target.y + 1 : coin.y; // prettier-ignore
        Object.assign(coin, { falls: true, y: ground, z: Math.max(0, ground - drawnAt), vx: -Math.cos(a) * rng.range(0.6, 1.6) + rng.range(-0.8, 0.8), vy: rng.range(-0.5, 0.9), vz: hits ? rng.range(1.8, 2.8) : 0 });
        if (!hits) continue;
        const isLast = coin.n === COUNT - 1;
        if (b.hit(user, target, move, { frac: 1 / COUNT, kb: isLast ? 2.4 : 0.3, kbAng: a, hitstop: isLast ? 8 : 3, shake: isLast ? 0.5 : 0.18, fx: 'spark', burst: false, impact: isLast })) {
          landed++;
          pbLmSparks(b, { x: to.x, y: to.y }, PB_NY_STOPS.gold, isLast ? 12 : 6, [1.4, 3.8]);
          b.sfx('rb9_coin', 0.6, target.x, 1.1 + 0.07 * coin.n);
        }
      }
      if (n >= COUNT && !isFlying && i >= COUNT * GAP + 18) break;
      yield;
    }
    if (!landed) b.miss(target, move);
    else pbLmSay(b, target, 'COINS SCATTERED EVERYWHERE!', '#ffd84a');
    pbTfRest(user);
  } finally {
    user.freezeFrame = null;
    for (const coin of coins) if (!coin.falls) Object.assign(coin, { falls: true, vx: 0, vy: 0, vz: 0 });
  }
} // prettier-ignore

/* ----------------------------------------------------------------------------------------------------------- Fury Swipes */

/** What Zoroark's Fury Swipes (patch 93) looks like when Meowth does it: PB_ZR_SWIPES says what each does. */
const PB_NY_SWIPES = {
  lies: (user, i) => pbZrHold(user, 'Crouches', Math.min(3, Math.floor(i / 3))),
  dashes: (user, way, i) => {
    pbZrBlurs(user, way, i, 'Sprints');
    user.freezeFrame = Math.floor(i / 2) % 8;
  },
  stands: (user, i) => pbZrHold(user, 'WildClaws', i < 2 ? 2 : 3),
  dives: (user, part) => pbZrHold(user, 'Rips', [0, 1, 2, 3, 4][part]),
  claws: (n) => PB_NY_FX.ready && PB_NY_FX.claw.rake[n % 2],
  stops: PB_NY_STOPS.light,
  trail: [255, 240, 190],
  ring: '#ffffff',
};
function* pbNyFurySwipes(b, user, target, move, helpers) {
  yield* pbZrFurySwipes(b, user, target, move, helpers, PB_NY_SWIPES);
}

/* ----------------------------------------------------------------------------------------------------------------- Taunt */

const pbNyIsAlolan = (f) => !!f.spec?.dex?.startsWith('0052-0001');

/** It makes itself comfortable before the foe; the Alolan one does not even look at it. */
function* pbNyMocks(b, user, target) {
  let way = pbLmAngle(user, target);
  b.sfx('twinkle', 0.4, user.x, 1.3);
  for (let i = 0; i < 48; i++) {
    way = pbLmTurnTo(user, target, way, 0.3);
    if (pbNyIsAlolan(user)) pbZrHold(user, 'TurnsAway', i < 30 ? 0 : 1);
    else if (i < 28) pbZrHold(user, 'SitsBack', Math.min(3, Math.floor(i / 6)));
    else pbZrHold(user, 'ArmsCrossed', Math.floor((i - 28) / 8) % 2);
    yield;
  }
}
function* pbNyTaunt(b, user, target, move, helpers) {
  yield* pbGgTaunt(b, user, target, move, helpers, pbNyMocks, (_, i) => pbZrHold(user, 'HandsOnHips', Math.floor(i / 6) % 2));
  pbTfRest(user);
}
