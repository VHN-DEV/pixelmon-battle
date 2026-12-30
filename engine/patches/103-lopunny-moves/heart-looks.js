// Engine patch 103-lopunny-moves: Lopunny's Charm and Attract (what they show: prelude.js).

/** A pink sparkle left at `at`. */
const pbLpSparkle = (b, at) =>
  b.fx.add({
    x: at.x + b.vrng.range(-3, 3),
    y: at.y + b.vrng.range(-3, 3),
    vy: 0.2,
    life: 14,
    size: 1.8,
    size1: 0.4,
    stops: PB_LP_PINK,
    shape: 'star',
    glow: 1,
  });

/** Its pose of blowing a kiss, frame `n`; Mega Lopunny, who has not got it, poses as its own sheet has it. */
const pbLpKisses = (f, n) => (f.sp.anims.BlowsKiss ? pbZrHold(f, 'BlowsKiss', n) : pbMtHold(f, pbLmPose(f, 'Appeal', 'Idle'), n * 2));

function* pbLpCharm(b, user, target, move, { glow }) {
  const BLOWS = 20,
    FLIES = 18,
    size = pbLpSize(user); // (the engine's: 38 ticks until the target's Attack falls)
  const heart = { at: null, piece: null, k: size };
  let way = pbLmAngle(user, target);
  const visual = pbLpVisual(b, {
    layer: 'top',
    owner: 'arena',
    draw: (ctx, t, age, { kiss }) => {
      if (!heart.at) return;
      glow(ctx, heart.at.x, heart.at.y, 15 * heart.k, [255, 130, 185], 0.3);
      const [part, n] = heart.piece ?? ['heart', Math.floor(t / 5) % 3];
      pbFxPieceAt(ctx, kiss[part][n], heart.at, heart.k);
    },
  });
  const paw = () => {
    const { x, y } = user.pt('rh');
    return { x: x + Math.cos(way) * 5 * size, y: y - 2 * size };
  };
  try {
    // A heart sprouts on its paw...
    b.sfx('twinkle', 0.4, user.x, 1.3);
    for (let i = 0; i < BLOWS; i++) {
      way = pbLmTurnTo(user, target, way, 0.3);
      pbLpKisses(user, i < 5 ? 0 : i < 14 ? 1 : 2);
      if (i > 6) Object.assign(heart, { at: paw(), piece: ['sprout', i < 12 ? 0 : 1] });
      yield;
    }
    // ... it blows it over to the target...
    const isSeen = pbLmCanHit(target),
      from = paw();
    b.sfx('lg13l_kiss_blow', 0.7, user.x);
    for (let i = 1; i <= FLIES && isSeen; i++) {
      pbLpKisses(user, i < 7 ? 3 : 4);
      const u = i / FLIES,
        to = pbLmBody(target);
      const at = { x: pbLmLerp(from.x, to.x, u), y: pbLmLerp(from.y, to.y, u) - Math.sin(u * Math.PI) * 9 + Math.sin(u * Math.PI * 3) * 3 };
      Object.assign(heart, { at, piece: null, k: size * Math.min(1.15, 0.55 + u) });
      if (i % 2) pbLpSparkle(b, at);
      yield;
    }
    // ... where it opens, and scatters.
    heart.at = null;
    if (isSeen && pbLmCanHit(target)) {
      b.sfx('twinkle', 0.45, target.x, 1.6);
      if (PB_LP_FX.ready)
        pbFxBurst(b, [...PB_LP_FX.kiss.opens, ...PB_LP_FX.kiss.sparks], pbLmBody(target), {
          k: pbLpCovers(user, target, 31, 1.6),
          ticks: 5,
          grow: 0.3,
        });
      pbLmStage(b, target, 'atk', -2, 'ATTACK');
    }
    for (let i = 0; i < 12; i++) {
      pbLpKisses(user, 4);
      yield;
    }
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/** Attract is worth it on one who could fight, and not on one it cannot reach the heart of. */
const pbLpAttractWorth = (user, target) =>
  !target || target.sub || target.stagger > 0 || target.status === 'slp' || Ko(target) === 'Oblivious' ? 0 : 50;

function* pbLpAttract(b, user, target, move, { glow }) {
  const OPENS = 30,
    LEAVES = 2,
    FLIES = 24,
    CIRCLES = 22,
    size = pbLpSize(user),
    COUNT = 9;
  /** The small hearts: `gone`: at which tick each sets out; `u`: how far it has come (0..1), then how often round the target. */
  const hearts = Array.from({ length: COUNT }, (_, n) => ({ n, at: null, isBehind: false }));
  let way = pbLmAngle(user, target),
    clock = 0,
    ring = 0,
    isLost = false;
  const about = (f, a, r) => {
    const { x, y } = pbLmBody(f);
    return { x: x + Math.cos(a) * r, y: y + Math.sin(a) * r * 0.45 };
  };
  const draws =
    (isBehind) =>
    (ctx, t, age, { ring: { opens }, heart: { small } }) => {
      if (isBehind && ring > 0 && ring < 1) {
        const at = pbLmBody(user),
          grown = Math.min(1, ring * 2.2);
        glow(ctx, at.x, at.y, 44 * size * grown, [255, 130, 185], 0.35 * (1 - ring));
        pbFxPieceAt(
          ctx,
          ring < 0.5 ? opens[0] : pbFxOnce(opens.slice(1), ring * 2 - 1),
          at,
          size * (0.2 + 0.85 * grown + 0.35 * Math.max(0, ring - 0.5)),
          { alpha: (1 - ring) * 5 },
        );
      }
      for (const heart of hearts)
        if (heart.at && heart.isBehind === isBehind)
          pbFxPieceAt(ctx, small[0], heart.at, size * (0.62 + 0.08 * Math.sin(t * 0.3 + heart.n)), {
            angle: 0.2 * Math.sin(t * 0.2 + heart.n * 2),
          });
    };
  const visuals = [true, false].map((isBehind) =>
    pbLpVisual(b, {
      owner: 'arena',
      ...(isBehind ? { layer: 'depth', y: () => (clock < OPENS ? user.y : target.y) - 1 } : { layer: 'top' }),
      draw: draws(isBehind),
    }),
  );
  /** Moves the small hearts on by a tick: round it, over to the target in a waving line, round the target, and into it. */
  const drift = () => {
    clock++;
    ring = Math.min(1, clock / OPENS);
    for (const heart of hearts) {
      const { n } = heart,
        a = (n / COUNT) * Math.PI * 2 + clock * 0.13,
        i = clock - OPENS - n * LEAVES;
      const start = about(user, a, 26 * size * Math.min(1, clock / 14)),
        round = Math.max(target.radius * 1.3, 15 * size);
      if (i <= 0) Object.assign(heart, { at: clock > 6 ? start : null, isBehind: Math.sin(a) < 0 });
      else if (isLost) heart.at = heart.at && i < FLIES ? { x: heart.at.x, y: heart.at.y - 1.6 } : null;
      else if (i < FLIES) {
        const u = i / FLIES,
          end = about(target, a, round);
        Object.assign(heart, {
          at: { x: pbLmLerp(start.x, end.x, u), y: pbLmLerp(start.y, end.y, u) - Math.sin(u * Math.PI) * 14 + Math.sin(u * 9 + n) * 5 },
          isBehind: false,
        });
        if ((i + n) % 5 === 0) pbLpSparkle(b, heart.at);
      } else
        Object.assign(heart, {
          at: about(target, a, round * Math.min(1, Math.max(0, (OPENS + COUNT * LEAVES + FLIES + CIRCLES - clock) / 10))),
          isBehind: Math.sin(a) < 0,
        });
    }
  };
  try {
    // It turns to the target, and a large heart opens behind it...
    b.sfx('twinkle', 0.5, user.x, 1.1);
    for (let i = 0; i < OPENS; i++) {
      way = pbLmTurnTo(user, target, way, 0.3);
      if (user.sp.anims.Sways) pbZrHold(user, 'Sways', Math.min(4, Math.floor(i / 6)));
      else pbLpKisses(user, 0);
      drift();
      yield;
    }
    // ... it blows the small ones over, and they circle the target...
    b.sfx('lg13l_kiss_blow', 0.8, user.x);
    b.threat(user, target, 'proj');
    for (let i = 0; i < COUNT * LEAVES + FLIES + CIRCLES; i++) {
      pbLpKisses(user, i < 5 ? 1 : i < 12 ? 2 : i < 20 ? 3 : 4);
      isLost ||= !pbLmCanHit(target);
      drift();
      yield;
    }
    // ... until it can think of nothing else.
    if (isLost || target.protecting || target.sub) b.miss(target, move);
    else if (Ko(target) === 'Oblivious') Ur(b, target, 'Oblivious');
    else {
      b.sfx('lg13r3e_kiss_burst', 0.9, target.x);
      pbLpBurst(b, 'ring.opens', pbLmBody(target), { k: pbLpCovers(user, target, 62, 1.6), ticks: 4, grow: 0.2 });
      b.abort(target);
      target.stagger = Math.max(target.stagger, PB_GX_LASTS.smitten);
      pbLmSay(b, target, `${target.name} FELL IN LOVE!`, '#ff9ac8');
      pbGxHearts(b, target, PB_GX_LASTS.smitten);
    }
    hearts.length = 0;
    for (let i = 0; i < 12; i++) {
      pbLpKisses(user, 4);
      yield;
    }
  } finally {
    for (const visual of visuals) visual.dead = true;
    user.freezeFrame = null;
  }
}

/**
 * Adds the hidden species pbLopunnyMoves, the holder of the move the engine lacked, to the species table (as pbLugiaMoves: patch 21).
 * @param {object} table  the engine's species table
 * @param {{glow: Function}} helpers  the engine's soft glow
 */
function pbAddLopunnyMoves(table, helpers) {
  const base = table.bisharp;
  if (!base) throw new Error('pbLopunnyMoves: no bisharp to base the move holder on');
  const attract = {
    name: 'Attract',
    type: 'normal',
    cat: 'status',
    power: 0,
    range: [30, 200],
    cooldown: 600,
    utility: pbLpAttractWorth,
    pbOwnSize: true, // (drawn to its user's size already: patch 39)
    *run(b, user, target) {
      yield* pbLpAttract(b, user, target, this, helpers);
    },
  };
  table.pbLopunnyMoves = { ...base, moves: [attract], locked: true, held: true, mega: undefined, megaAlt: undefined };
}
