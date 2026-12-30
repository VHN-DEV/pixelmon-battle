// Engine patch 100-tinkaton-moves: Tinkaton's Fairy Wind (what it shows: prelude.js).

function* pbTkFairyWind(b, user, target, move, { glow }) {
  const size = pbTkSize(user) * 1.25, GATHERS = 28, SPEED = 6.5, WHIRLS = 30, ROUND = [2, 3], ENDS = [2, 3, 4, 4, 5, 5]; // prettier-ignore
  const wind = { x: user.x, y: user.y, z: 0, n: 0, k: size, alpha: 0 };
  let way = pbLmAngle(user, target),
    dealt = 0,
    flown = 0;
  const visual = pbTkVisual(b, {
    layer: 'depth',
    owner: 'arena',
    y: () => wind.y + 1,
    draw: (ctx, t, age, { tornado: { turn } }) => {
      if (wind.alpha <= 0) return;
      glow(ctx, wind.x, wind.y - wind.z - 30 * wind.k, 40 * wind.k, [240, 150, 255], 0.3 * wind.alpha);
      pbFxPieceAt(ctx, turn[wind.n], { x: wind.x, y: wind.y - wind.z + 3 }, wind.k, { alpha: 0.92 * wind.alpha });
    },
  });
  const sparkle = () => {
    const rng = b.vrng,
      a = rng.range(0, Math.PI * 2),
      r = 26 * wind.k;
    b.fx.add({
      x: wind.x + Math.cos(a) * r,
      y: wind.y + Math.sin(a) * r * 0.4,
      z: wind.z + rng.range(4, 60) * wind.k,
      vx: -Math.sin(a) * 1.4,
      vz: rng.range(0.4, 1.2),
      life: rng.int(12, 20),
      size: rng.range(1.6, 2.8),
      size1: 0.5,
      stops: PB_TK_STOPS.fairy,
      shape: 'star',
      glow: 1,
    });
  };
  try {
    // It whirls round with its hammer, faster and faster, and the wind rises round it...
    for (let i = 0; i < GATHERS; i++) {
      way = pbLmTurnTo(user, target, way, 0.3);
      const turned = i < 12 ? i / 3 : 4 + (i - 12) / 2;
      pbZrHold(user, 'SpinRound', turned < 1 ? 0 : 1 + (Math.floor(turned - 1) % 5));
      if (i % 9 === 0) b.sfx('nm3tink_whirl', 0.45 + i / 60, user.x, 1.1 + i / 60);
      Object.assign(wind, {
        x: user.x,
        y: user.y,
        z: user.z,
        n: i < 8 ? 0 : i < 15 ? 1 : ROUND[Math.floor(i / 3) % 2],
        alpha: Math.min(1, i / 6),
      });
      if (i > 6 && i % 3 === 0) sparkle();
      yield;
    }
    // ... it lets it go, and it runs over the ground to the target...
    b.sfx('dbj_wind_gust', 0.8, user.x, 1.25);
    b.threat(user, target, 'proj');
    for (let i = 0; i < 70 && flown < move.range[1] + 40; i++) {
      pbZrHold(user, 'SpinRound', i < 10 ? 6 : 7);
      if (i > 16) pbTfRest(user);
      const isThere = pbLmCanHit(target);
      if (isThere) {
        way += pbLmWrap(pbLmAngle(wind, target) - way) * 0.2;
        wind.z += (target.z - wind.z) * 0.15;
        if (pbLmDistance(wind, target) < target.radius + SPEED) break;
      }
      flown += SPEED;
      wind.x += Math.cos(way) * SPEED;
      wind.y += Math.sin(way) * SPEED;
      wind.n = ROUND[Math.floor(i / 3) % 2];
      if (i % 2) sparkle();
      yield;
    }
    // ... whirls up round it, and blows itself out.
    if (pbLmCanHit(target) && pbLmDistance(wind, target) < target.radius + SPEED) {
      dealt =
        b.hit(user, target, move, {
          frac: 1,
          kb: 1.6,
          kbAng: way,
          hitstop: 5,
          shake: 0.3,
          punch: 0.08,
          fx: 'psychic',
          burst: false,
          impact: false,
          launch: 1.6,
        }) || 0;
      b.sfx('dbj_wind_gust', 0.6, target.x, 1.6);
    }
    if (!dealt) b.miss(target, move);
    const from = wind.k,
      most = dealt ? pbTkCovers(user, target, 60) : from;
    for (let i = 0; i < WHIRLS; i++) {
      const u = i / WHIRLS;
      if (dealt && pbLmCanHit(target)) Object.assign(wind, { x: target.x, y: target.y, z: target.z });
      Object.assign(wind, {
        n: ENDS[Math.floor(u * ENDS.length)],
        k: pbLmLerp(from, most, Math.min(1, u * 4)),
        alpha: Math.min(1, (1 - u) * 4),
      });
      if (i === 8) pbTfRest(user);
      if (i < 20 && i % 2) sparkle();
      yield;
    }
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}
