// Engine patch 106-meowscarada-moves: Meowscarada's flowers and leaves (what each shows: prelude.js). Each keeps its move's own rules:
// the reach, the shares of the damage, and that it cannot miss or is always a critical hit.

/* --------------------------------------------------------------------------------------------------------- Flower Trick */

function* pbMcFlowerTrick(b, user, target, move, { glow }) {
  const COUNT = 6, GAP = 3, APPEARS = 14, BURSTS = 52, POPS = 6; // prettier-ignore
  const k = Math.min(1.5, Math.max(pbMcSize(user) * 1.5, (target.bodyH * 0.44) / 18)), far = Math.max(target.radius * 1.7, target.bodyH * 0.62) + 5; // prettier-ignore
  const bombs = { tick: 0, isOut: false };
  /** The `n`-th of them: where it is round the foe, how far it has appeared, 0..1, and whether it is on the far side. */
  const bombAt = (n) => {
    const shown = Math.min(1, Math.max(0, (bombs.tick - APPEARS - n * GAP) / POPS)), a = (n / COUNT) * Math.PI * 2 + bombs.tick * 0.045, { x, y } = pbLmBody(target); // prettier-ignore
    return {
      x: x + Math.cos(a) * far,
      y: y + Math.sin(a) * far * 0.5 + 2 * Math.sin(bombs.tick * 0.12 + n),
      shown,
      isBehind: Math.sin(a) < 0,
    };
  };
  const draws =
    (isBehind) =>
    (ctx, t, age, { bulb: { bomb } }) => {
      if (bombs.isOut) return;
      for (let n = 0; n < COUNT; n++) {
        const at = bombAt(n);
        if (at.isBehind !== isBehind || !at.shown) continue;
        // (they shine, more and more, before they burst)
        const heat = Math.max(0, 1 - (BURSTS - bombs.tick) / 12);
        glow(ctx, at.x, at.y, (13 + 9 * heat) * k, [226, 255, 130], 0.35 + 0.5 * heat);
        pbFxPieceAt(ctx, bomb[0], at, k * at.shown * (1 + 0.16 * heat), { angle: 0.25 * Math.sin(bombs.tick * 0.1 + n * 2) });
      }
    };
  const visuals = [
    pbMcVisual(b, { layer: 'depth', y: () => target.y - 1, draw: draws(true) }),
    pbMcVisual(b, { layer: 'depth', y: () => target.y + 1, draw: draws(false) }),
  ];
  if (!pbLmCanHit(target)) return;
  let dealt = 0;
  try {
    b.sfx('tmvb27_me_flourish', 0.9, user.x, 1);
    for (let i = 0; i < BURSTS; i++) {
      bombs.tick = i;
      user.face(pbLmAngle(user, target));
      // A wave of its cape, and they are there; it lets them turn, one paw at its hip...
      if (i < 26) pbZrHold(user, 'CapeWave', Math.min(3, Math.floor(i / 6)));
      else pbZrHold(user, 'RoseTrick', Math.min(7, 5 + Math.floor((i - 26) / 7)));
      for (let n = 0; n < COUNT; n++)
        if (i === APPEARS + n * GAP && PB_MC_FX.ready) {
          pbMcBurst(b, 'bulb.star', bombAt(n), { k: k * 0.9, ticks: 3 });
          b.sfx('twinkle', 0.35, target.x, 1.1 + 0.08 * n);
        }
      if (i === APPEARS) b.threat(user, target, 'beam');
      if (!pbLmCanHit(target) && i > APPEARS) return b.miss(target, move);
      yield;
    }
    // ... and they burst, all at once.
    const facing = pbLmAngle(user, target), body = pbLmBody(target), all = Array.from({ length: COUNT }, (_, n) => bombAt(n)); // prettier-ignore
    bombs.isOut = true;
    b.sfx('tmvb27_me_ft_hit', 1, target.x, 1);
    dealt = b.hit(user, target, move, { frac: 1, alwaysCrit: true, sureHit: true, kb: 3.2, kbAng: facing, hitstop: 12, shake: 0.95, punch: 0.2, fx: 'leaf', burst: false }) || 0; // prettier-ignore
    for (const at of all) {
      pbMcBurst(b, 'bulb.star', at, { k: k * 1.7, ticks: 4, grow: 0.3 });
      pbMcPuffs(b, at, 3, 9 * k);
      pbMcScatters(b, at, PB_MC_STOPS.petal, 8, 3);
    }
    pbStrikeBurst(b, body.x, body.y, target.bodyH * 0.62 + 12, PB_MC_BLOSSOM, { life: 14, spikes: 10 });
    pbMcScatters(b, body, PB_MC_STOPS.leaf, 16, 3.6);
    b.flash([240, 255, 200], 0.16, 4);
    b.sfx('leaf', 0.8, target.x, 0.9);
    if (!dealt) b.miss(target, move);
    for (let i = 0; i < 26; i++) {
      pbZrHold(user, 'RoseTrick', 7);
      yield;
    }
    pbTfRest(user);
    for (let i = 0; i < 6; i++) yield;
  } finally {
    for (const visual of visuals) visual.dead = true;
    user.freezeFrame = null;
  }
}

/** `count` puffs of yellow-green smoke round `at`, as its bombs leave in the anime. */
function pbMcPuffs(b, at, count, size) {
  const rng = b.vrng;
  for (let n = 0; n < count; n++) {
    const a = rng.range(0, Math.PI * 2);
    b.fx.add({ x: at.x, y: at.y, vx: Math.cos(a) * 1.1, vy: Math.sin(a) * 0.8 - 0.2, drag: 0.06, life: rng.int(20, 32), size: size * 0.5, size1: size * rng.range(0.9, 1.3), stops: PB_MC_STOPS.puff, shape: 'pxpuff', add: false }); // prettier-ignore
  }
}

/* --------------------------------------------------------------------------------------------------------- Magical Leaf */

function* pbMcMagicalLeaf(b, user, target, move, { glow }) {
  const size = pbMcSize(user), GATHERS = 42, FLIES = 11, HITS = 6, GAP = 7, POURS = FLIES + HITS * GAP, DRIES = 12, LEAVES = 84; // prettier-ignore
  const rng = b.vrng, whirl = { power: 0 }, river = { from: null, to: null, head: 0, tail: 0 }; // prettier-ignore
  const leaves = Array.from({ length: LEAVES }, () => ({ at: rng.range(0, 1), off: rng.range(-1, 1), long: rng.range(5, 10) * size * 1.6, turns: rng.range(0.7, 1.3) })); // prettier-ignore
  let facing = pbLmAngle(user, target);
  const wide = Math.max(9, 17 * size), widthAt = (u) => wide * (0.35 + 0.65 * u); // prettier-ignore
  /** Leaves on their way round it, before it or behind it. */
  const drawsRound = (isBehind) => (ctx, t) => {
    if (whirl.power < 0.02 || user.hidden) return;
    for (const { at, off, long, turns } of leaves.slice(0, 34)) {
      const a = at * Math.PI * 2 + t * 0.16 * turns, r = (24 + 10 * off) * size * 1.5; // prettier-ignore
      if (Math.sin(a) < 0 !== isBehind) continue;
      const y = user.y - user.z - user.bodyH * (0.1 + 0.95 * ((at * 7) % 1));
      pbMcDrawSliver(
        ctx,
        { x: user.x + Math.cos(a) * r, y: y + Math.sin(a) * r * 0.35 },
        a + Math.PI / 2,
        long * 0.85,
        PB_MC_LEAF,
        whirl.power,
      );
    }
  };
  const visuals = [
    pbMcVisual(b, { layer: 'depth', y: () => user.y - 1, draw: drawsRound(true) }),
    pbMcVisual(b, {
      layer: 'top',
      draw: (ctx, t, age, fx) => {
        if (whirl.power > 0.02 && !user.hidden) {
          pbFxPieceAt(ctx, pbFxFrame(fx.storm.whirl, t, 5), { x: user.x, y: user.y - user.z + 2 }, size * 0.8, {
            alpha: 0.9 * whirl.power,
          });
          drawsRound(false)(ctx, t);
        }
        if (!river.from || river.tail >= 1) return;
        const { from, to, head, tail } = river, way = pbLmAngle(from, to), nx = -Math.sin(way), ny = Math.cos(way); // prettier-ignore
        const on = (u, off) => ({ x: pbLmLerp(from.x, to.x, u) + nx * off, y: pbLmLerp(from.y, to.y, u) + ny * off });
        // the light they pour in...
        for (const [share, colour] of [
          [1, 'rgba(120, 214, 70, 0.3)'],
          [0.62, 'rgba(196, 250, 110, 0.5)'],
          [0.28, 'rgba(250, 255, 214, 0.75)'],
        ]) {
          // prettier-ignore
          ctx.fillStyle = colour;
          ctx.beginPath();
          for (let side = 1, n = 0; n <= 28; n++) {
            if (n === 15) side = -1;
            const u = pbLmLerp(tail, head, (n < 15 ? n : 28 - n) / 14), at = on(u, side * widthAt(u) * share * (1 + 0.16 * Math.sin(u * 14 - t * 0.7 + side))); // prettier-ignore
            ctx.lineTo(at.x, at.y);
          }
          ctx.fill();
        }
        glow(ctx, from.x, from.y, 16 * size, [206, 255, 120], 0.7);
        // ... and the leaves in it
        for (const { at, off, long, turns } of leaves) {
          const u = (at + t * 0.055 * turns) % 1;
          if (u < tail || u > head) continue;
          pbMcDrawSliver(ctx, on(u, off * widthAt(u) * 1.25), way + 0.5 * Math.sin(t * 0.3 + at * 40), long, PB_MC_LEAF);
        }
      },
    }),
  ];
  let dealt = 0;
  try {
    b.sfx('leaf', 0.8, user.x, 1.1);
    b.sfx('whirl', 0.5, user.x, 1.3);
    for (let i = 0; i < GATHERS; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.12);
      if (i < GATHERS - 10) pbZrHold(user, 'Twirling', Math.floor(i / 4) % 2);
      else pbZrHold(user, 'PalmOut', 0);
      whirl.power = Math.min(1, i / 12);
      if (i % 12 === 6) b.sfx('leaf', 0.4, user.x, 1.4);
      yield;
    }
    b.sfx('og11_jet', 0.4, user.x, 1.5);
    b.threat(user, target, 'proj', {});
    for (let i = 1; i <= POURS + DRIES; i++) {
      const isThere = pbLmCanHit(target);
      if (isThere) facing = pbLmTurnTo(user, target, facing, 0.2);
      pbZrHold(user, 'PalmOut', i < 4 ? 1 : 2);
      const paw = user.pt('head'), body = pbLmBody(target); // prettier-ignore
      river.from = paw;
      // (it goes where the foe is: these leaves never miss)
      river.to = !river.to || !isThere ? river.to || { x: user.x + Math.cos(facing) * 90, y: paw.y } : { x: pbLmLerp(river.to.x, body.x, 0.4), y: pbLmLerp(river.to.y, body.y, 0.4) }; // prettier-ignore
      river.head = Math.min(1, i / FLIES);
      river.tail = Math.max(0, (i - POURS) / DRIES);
      whirl.power = Math.max(0, 1 - i / 10);
      const n = (i - FLIES) / GAP;
      if (n >= 0 && n < HITS && n % 1 === 0 && isThere) {
        const isLast = n === HITS - 1;
        dealt += b.hit(user, target, move, { frac: 1 / HITS, kb: isLast ? 2.2 : 0.4, kbAng: facing, hitstop: isLast ? 10 : 2, shake: isLast ? 0.7 : 0.15, punch: isLast ? 0.16 : 0, fx: 'leaf', stream: !isLast, burst: false, impact: isLast }) || 0; // prettier-ignore
        pbMcScatters(b, body, PB_MC_STOPS.leaf, isLast ? 18 : 6, isLast ? 3.6 : 2.4);
        b.sfx('leaf', isLast ? 0.9 : 0.5, target.x, 1.1 + 0.05 * n);
        if (isLast) pbMcPuffs(b, body, 5, target.bodyH * 0.5);
      }
      yield;
    }
    if (!dealt) b.miss(target, move);
    pbTfRest(user);
    for (let i = 0; i < 10; i++) yield;
  } finally {
    for (const visual of visuals) visual.dead = true;
    user.freezeFrame = null;
  }
}

/* ------------------------------------------------------------------------------------------------------- Petal Blizzard */

function* pbMcPetalBlizzard(b, user, target, move) {
  const RISES = 30, RUNS = 14, HOLDS = 32, ENDS = 10, PETALS = 30, rng = b.vrng; // prettier-ignore
  const small = pbMcCovers(user, user, 56, 1.6), large = pbMcCovers(user, target, 56, 2.2), sound = `pbz${user.side}`; // prettier-ignore
  const petals = Array.from({ length: PETALS }, () => ({ at: rng.range(0, 1), far: rng.range(0.7, 1.35), long: rng.range(5, 9), turns: rng.range(0.8, 1.3) })); // prettier-ignore
  const storm = { x: user.x, y: user.y, k: small, age: 0, part: 'rise', power: 0, end: 0 };
  const visual = pbMcVisual(b, {
    layer: 'depth',
    owner: 'arena',
    y: () => storm.y + 2,
    draw: (ctx, t, age, { whirl }) => {
      const { x, y, k, part, power, end } = storm;
      if (power < 0.02) return;
      const round = (isBehind) => {
        for (const { at, far, long, turns } of petals) {
          const a = at * Math.PI * 2 + t * 0.3 * turns, high = (at * 13) % 1, r = (12 + 22 * high) * far * k * 1.15; // prettier-ignore
          if (Math.sin(a) < 0 === isBehind) pbMcDrawSliver(ctx, { x: x + Math.cos(a) * r * (1 + end), y: y - high * 66 * k + Math.sin(a) * r * 0.35 }, a + Math.PI / 2 + Math.sin(t * 0.4 + at * 30), long * k, PB_MC_PETAL, power * (1 - end)); // prettier-ignore
        }
      };
      round(true);
      const piece = part === 'rise' ? whirl.rise[0] : part === 'spin' ? pbFxFrame(whirl.spin, t, 3) : pbFxOnce(whirl.end, end);
      pbFxPieceAt(ctx, piece, { x, y: y + 2 }, k * (part === 'rise' ? power : 1), {
        alpha: 0.88 * Math.min(1, power * 1.5) * (1 - end * 0.5),
      });
      round(false);
    },
  });
  let dealt = 0, struck = 0; // prettier-ignore
  const reaches = (far) => pbLmCanHit(target) && pbLmDistance(storm, target) < far;
  try {
    b.sfx('leaf', 0.8, user.x, 1.1);
    b.sfx('whirl', 0.6, user.x, 1.2);
    b.loopStart?.(sound, 'spin_loop', 0.45, user.x);
    // It turns on its toes, and the petals rise round it...
    for (let i = 0; i < RISES; i++) {
      user.face(pbLmAngle(user, target));
      pbZrHold(user, 'Twirling', Math.floor(i / 3) % 2);
      Object.assign(storm, { x: user.x, y: user.y, power: Math.min(1, (i + 1) / 14), part: i < 12 ? 'rise' : 'spin' });
      if (i % 10 === 5) b.sfx('leaf', 0.5, user.x, 1.3);
      yield;
    }
    // ... run to the foe...
    b.sfx('whirl', 0.9, user.x, 0.9);
    b.sfx('dash', 0.6, user.x, 1.3);
    b.threat(user, target, 'dash');
    const from = { x: storm.x, y: storm.y };
    for (let i = 0; i < RUNS; i++) {
      const u = pbLmEaseOut((i + 1) / RUNS);
      pbZrHold(user, 'CapeWave', Math.min(3, 2 + Math.floor(i / 7)));
      Object.assign(storm, { x: pbLmLerp(from.x, target.x, u), y: pbLmLerp(from.y, target.y, u), k: pbLmLerp(small, large, u) });
      yield;
    }
    // ... and take it up: the engine's blows, and when they come.
    for (let i = 0; i < HOLDS; i++) {
      if (i === 10) pbTfRest(user);
      if (pbLmCanHit(target)) Object.assign(storm, { x: pbLmLerp(storm.x, target.x, 0.5), y: pbLmLerp(storm.y, target.y, 0.5) });
      if (i % 8 === 2 && reaches(20)) {
        struck++;
        dealt += b.hit(user, target, move, { frac: 0.12, kb: 0.4, kbAng: rng.range(0, Math.PI * 2), hitstop: 3, shake: 0.25, fx: 'leaf', stream: true }) || 0; // prettier-ignore
        pbMcScatters(b, pbLmBody(target), PB_MC_STOPS.petal, 6, 2.6);
        b.sfx('leaf', 0.7, target.x, 1.2);
        b.sfx('slash', 0.4, target.x, 1.5);
      }
      yield;
    }
    b.loopStop?.(sound);
    storm.part = 'end';
    const body = pbLmBody(target);
    if (reaches(26)) {
      struck++;
      b.hit(user, target, move, { frac: 0.52, kb: 4, kbAng: pbLmAngle(user, target), hitstop: 12, shake: 0.8, punch: 0.18, fx: 'leaf', launch: 2.5, burst: false }); // prettier-ignore
      pbStrikeBurst(b, body.x, body.y, 20, PB_MC_BLOSSOM, { life: 11, spikes: 8 });
    }
    b.sfx('hit_heavy', 0.9, target.x, 1);
    b.sfx('leaf', 0.9, target.x, 0.8);
    b.flash([255, 210, 240], 0.1, 4);
    pbMcScatters(b, body, PB_MC_STOPS.petal, 30, 4);
    for (let i = 0; i < ENDS; i++) {
      storm.end = (i + 1) / ENDS;
      yield;
    }
    if (!struck) b.miss(target, move);
    for (let i = 0; i < 12; i++) yield;
  } finally {
    visual.dead = true;
    b.loopStop?.(sound);
    user.freezeFrame = null;
  }
}
/** A burst of petals. */
const PB_MC_BLOSSOM = pbStrikeStyles([120, 10, 84], [214, 24, 160], [255, 110, 220], [255, 204, 244], [255, 255, 255]);
