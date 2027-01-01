// Patch 07-legend-moves: Malignant Chain, Pecharunt's own move.
//
// As in Pokémon Horizons (EP1371) and Scarlet and Violet: two chains of magenta rings shoot out of the halves of its shell, wind round the
// target and draw tight; their venom bursts into it, and the links scatter. 50% to badly poison, as in the games. Its links are those that
// circle it all the time (patch 92, kitakami.js).

const PB_CHAIN_STOPS = {
  venom: [[0, [255, 236, 255], 1], [0.35, [255, 120, 232], 1], [0.75, [190, 30, 190], 0.9], [1, [70, 6, 90], 0]], // prettier-ignore
  bubble: [[0, [226, 130, 255], 0.9], [0.6, [150, 40, 190], 0.85], [1, [60, 10, 90], 0]], // prettier-ignore
};

/** A link of the chain with its middle at (x, y). */
const pbAddLink = (px, x, y) =>
  PB_CHAIN_LINK.forEach((row, dy) =>
    [...row].forEach((shade, dx) => shade !== ' ' && px.add(shade, Math.round(x) - 2 + dx, Math.round(y) - 2 + dy)),
  );

function* pbMalignantChain(b, user, target, move, { glow }) {
  const GATHER = 26, WINDS = 16, HOLDS = 30, rng = b.vrng; // prettier-ignore
  const size = Math.max(1, target.bodyH / 60); // (a giant takes a chain of larger links)
  // head: how far the chains have shot (0..1); wound: how far round the target they are; tight: how far drawn together
  const chain = { head: 0, wound: 0, tight: 0, alpha: 1, at: pbLmBody(target) };
  let facing = pbLmAngle(user, target);
  /** The chains between the two, in px of their links. */
  const drawStretched = (ctx, t) => {
    const from = pbLmBody(user),
      { at } = chain,
      far = pbLmDistance(from, at),
      way = pbLmAngle(from, at),
      px = pbWaterPixels();
    for (const side of [-1, 1])
      for (let along = 0; along <= far * chain.head; along += 4 * size) {
        const u = along / far,
          slack = 1 - 0.8 * chain.tight,
          off =
            side * (4 + 16 * Math.sin(Math.PI * Math.min(1, u / Math.max(0.1, chain.head)))) * slack +
            2.5 * slack * Math.sin(u * 14 - t * 0.5 + side);
        pbAddLink(
          px,
          (from.x + Math.cos(way) * along - Math.sin(way) * off) / size,
          (from.y + Math.sin(way) * along + Math.cos(way) * off) / size,
        );
      }
    ctx.save();
    ctx.scale(size, size);
    px.draw(ctx, PB_CHAIN_SHADES, chain.alpha);
    ctx.restore();
  };
  /** The turns of them round the target: the half behind it or before it. */
  const drawWound = (ctx, t, isFront) => {
    if (!chain.wound || target.hidden) return;
    const px = pbWaterPixels(),
      r = (Math.max(target.radius * 1.15, target.bodyH * 0.42, 10) * pbLmLerp(1.6, 1, chain.tight)) / size,
      many = Math.ceil((2 * Math.PI * r * 0.72) / 4);
    for (const [n, lean] of [
      [0, 0.22],
      [1, -0.26],
      [2, 0.16],
    ])
      // prettier-ignore
      for (let i = 0; i < many * chain.wound; i++) {
        const turn = (i / many) * Math.PI * 2 * (n % 2 ? -1 : 1) + t * 0.05 * (1 - chain.tight) + n;
        if (Math.sin(turn) > 0 !== isFront) continue;
        pbAddLink(px, Math.cos(turn) * r, (-target.bodyH * (0.24 + 0.25 * n)) / size + Math.sin(turn) * r * 0.32 + Math.cos(turn) * r * lean);
      }
    ctx.save();
    ctx.translate(Math.round(target.x), Math.round(target.y - target.z));
    ctx.scale(size, size);
    px.draw(ctx, PB_CHAIN_SHADES, chain.alpha);
    ctx.restore();
  };
  const visuals = [
    b.visual({
      layer: 'top',
      draw(ctx, t) {
        if (user.hidden || chain.head <= 0) return;
        glow(ctx, chain.at.x, chain.at.y, 18 * size, [236, 70, 214], 0.5 * chain.alpha * (1 - chain.wound));
        drawStretched(ctx, t);
      },
    }),
    ...[false, true].map((isFront) =>
      b.visual({
        layer: 'depth',
        owner: 'arena',
        y: () => target.y + (isFront ? 1.6 : -0.6),
        draw: (ctx, t) => drawWound(ctx, t, isFront),
      }),
    ),
  ];
  try {
    // 1. Its venom gathers, and the chains turn faster round it.
    b.sfx('lg13r3a_dark_gather', 0.8, user.x, 1.2);
    b.sfx('nm3anni_chain', 0.7, user.x);
    pbThGathers(user);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.25);
      pbLmInflow(b, pbLmBody(user), PB_CHAIN_STOPS.venom, { near: 12, far: 34 });
      b.dimT = 0.14 * Math.min(1, i / 12);
      yield;
    }
    // 2. They shoot out, after the target as far as they can turn.
    b.threat(user, target, 'proj', null);
    pbThLetsGo(user);
    b.sfx('nm3serp_whip', 1, user.x);
    const aim = { x: target.x, y: target.y }, lift = target.z + target.bodyH * 0.5; // prettier-ignore
    const FLIES = Math.max(6, Math.round(pbLmDistance(user, target) / 11));
    for (let i = 0; i < FLIES; i++) {
      if (pbLmCanHit(target)) pbLmStep(b, aim, pbLmAngle(aim, target), Math.min(2, pbLmDistance(aim, target)));
      chain.head = (i + 1) / FLIES;
      chain.at = { x: aim.x, y: aim.y - lift };
      const from = pbLmBody(user),
        u = chain.head;
      b.fx.add({ x: pbLmLerp(from.x, chain.at.x, u), y: pbLmLerp(from.y, chain.at.y, u), vx: rng.range(-1, 1), vy: rng.range(-1, 1), life: 16, size: 2.4, size1: 0.6, stops: PB_CHAIN_STOPS.venom, shape: 'px', glow: 1.6 }); // prettier-ignore
      b.dimT = 0.14;
      yield;
    }
    if (!pbLmCanHit(target) || pbLmDistance(aim, target) > target.radius + 16) {
      b.miss(target, move);
      for (let i = 0; i < 12; i++) {
        chain.head = 1 - (i + 1) / 12;
        yield;
      }
      return;
    }
    // 3. They wind round it and draw tight...
    b.sfx('nm3anni_chain', 1, target.x, 0.9);
    const holds = () => {
      chain.at = pbLmBody(target);
      target.kvx *= 0.4;
      target.kvy *= 0.4;
    };
    for (let i = 0; i < WINDS; i++) {
      holds();
      chain.wound = (i + 1) / WINDS;
      chain.tight = pbLmEaseOut(Math.max(0, (i - 6) / (WINDS - 6)));
      b.dimT = 0.14;
      yield;
    }
    // 4. ... and their venom bursts into it.
    b.sfx('hh39b_squeeze', 0.8, target.x);
    b.sfx('poison', 1, target.x, 0.8);
    b.sfx('dbv4m_dark_impact', 0.8, target.x, 1.1);
    const dealt = b.hit(user, target, move, { frac: 1, kb: 1, kbAng: facing, hitstop: 13, shake: 0.8, punch: 0.2, fx: 'poison', burst: false }) || 0; // prettier-ignore
    if (dealt) {
      const at = pbLmBody(target);
      b.flash([255, 120, 230], 0.18, 5);
      pbLmSparks(b, at, PB_CHAIN_STOPS.venom, 24);
      b.fx.add({ x: at.x, y: at.y, life: 18, size: 8, size1: 46 * size, stops: PB_CHAIN_STOPS.venom, shape: 'ring', width: 4, add: true });
      if (pbLmCanHit(target) && b.rng.chance(0.5)) b.applyStatus?.(b, target, 'psn', { toxic: true });
    }
    for (let i = 0; i < HOLDS; i++) {
      holds();
      chain.alpha = Math.min(1, (HOLDS - i) / 10);
      chain.head = Math.min(1, (HOLDS - i) / 16); // (let go of, they fly back)
      if (i < 20 && i % 4 < 2 && pbLmCanHit(target)) pbMtRim(target, [236, 70, 214]);
      if (i % 2 === 0) b.fx.add({ x: target.x + rng.range(-1, 1) * target.radius, y: target.y, z: target.z + rng.range(0, 0.8) * target.bodyH, vx: rng.range(-0.3, 0.3), vy: 0, vz: rng.range(0.4, 1.2), life: rng.int(16, 30), size: rng.range(1.5, 3.5) * size, size1: 0.6, stops: PB_CHAIN_STOPS.bubble, shape: 'pxball', add: false }); // prettier-ignore
      yield;
    }
  } finally {
    for (const visual of visuals) visual.dead = true;
    pbTfRest(user);
  }
}
