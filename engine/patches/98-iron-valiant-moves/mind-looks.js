// Engine patch 98-iron-valiant-moves: Iron Valiant's looks of the moves out of its mind and its light (what each shows: prelude.js).
// Moonblast is its own; the others are looks another Pokémon has already, with its own poses and its sheet's effects.

/** It reaches its palm out, and holds it there. */
const pbIvReaches = (user, i) => pbZrHold(user, 'PalmHold', i < 8 ? 0 : 1 + (Math.floor(i / 9) % 2));

/* ------------------------------------------------------------------------------------------------------------- Moonblast */

function* pbIvMoonblast(b, user, target, move, { glow }) {
  const size = pbIvSize(user), radius = 12 * size, rng = b.vrng; // prettier-ignore
  let flown = 0;
  yield* pbLmChargedOrb(b, user, target, move, glow, {
    from: ({ k, facing }) => {
      const palm = pbIvTip(user), ahead = radius * k + 2 * user.scale; // (before its palm, so that it leaves its body free)
      return { x: palm.x + Math.cos(facing) * ahead, y: palm.y + Math.sin(facing) * ahead * 0.5 };
    },
    gather: 40,
    radius,
    speed: 6,
    stops: PB_IV_STOPS.moon,
    follow: 22,
    hit: { frac: 1, kb: 3, hitstop: 12, shake: 0.6, punch: 0.16, fx: 'dark' },
    gatherSfx: [['twinkle', 0.7, 0.9], ['psy_loop', 0.3, 1.4]],
    fireSfx: [['slash', 0.7, 1.2], ['twinkle', 0.7, 1.2]],
    onGather: (i) => pbIvReaches(user, i),
    // its glaive sweeps through where the moon was, and sends it off
    hold: (f) => pbZrHold(f, 'SweepingCut', 2),
    onFly: (p) => {
      flown++;
      if (flown < 22) pbZrHold(user, 'SweepingCut', flown < 7 ? 2 : flown < 13 ? 3 : 4);
      b.fx.add({ x: p.x + rng.range(-0.6, 0.6) * radius, y: p.y + rng.range(-0.6, 0.6) * radius, life: rng.int(12, 22), size: rng.range(1.6, 3), size1: 0.3, stops: PB_IV_STOPS.moon, shape: 'star', rot: rng.range(0, 1.5), glow: 1 });
    },
    drawOrb: (ctx, p, r, t) => {
      if (!PB_IV_FX.ready) return;
      glow(ctx, p.x, p.y, r * 2.6, [255, 170, 215], 0.55);
      pbFxPieceAt(ctx, pbFxFrame(PB_IV_FX.moon.orb, t, 4), p, r / 14);
    },
    onHit: () => {
      const k = pbIvCovers(user, target, 30), at = pbLmBody(target);
      b.sfx('crit', 0.6, target.x, 1.4);
      b.sfx('hit_heavy', 0.8, target.x, 1.1);
      pbIvBurst(b, 'moon.ring', at, { k, ticks: 16, grow: 0.9 });
      pbIvBurst(b, 'moon.orb', at, { from: 3, k: k * 0.8, ticks: 5, grow: 0.5 });
      pbLmBurst(b, target, { stops: PB_IV_STOPS.moon, count: 26, ring: 58, flash: [255, 214, 236] });
      if (target.hp > 0 && b.rng.chance(0.3)) pbLmStage(b, target, 'spa', -1, 'SP. ATK'); // (as the engine's)
    },
  });
}

/* ------------------------------------------------------------------------------------------- Psyshock, Psybeam, Hypnosis */

const PB_IV_SHOCK = {
  visual: pbIvVisual,
  burst: pbIvBurst,
  gathers: pbIvReaches,
  sends: (user, n, tick) => pbZrHold(user, 'PalmOut', n !== null && tick < 2 ? 1 : 2),
  rests: (user) => pbZrHold(user, 'PalmHold', 0),
};
function* pbIvPsyshock(b, user, target, move, helpers) {
  yield* pbGvPsyshock(b, user, target, move, helpers, PB_IV_SHOCK);
}

const PB_IV_BEAM = {
  from: pbIvTip,
  gathers: (user, i) => pbZrHold(user, 'PalmOut', i < 10 ? 0 : 1),
  fires: (user) => pbZrHold(user, 'PalmOut', 2),
  beam: () => PB_IV_FX.ready && { ball: PB_IV_FX.beam.ball[0], body: PB_IV_FX.beam.body[0], size: 1.25 },
};
function* pbIvPsybeam(b, user, target, move, helpers) {
  yield* pbDxPsybeam(b, user, target, move, helpers, PB_IV_BEAM);
}

const PB_IV_STARE = {
  visual: pbIvVisual,
  stares: pbIvReaches,
  eyes: [255, 90, 150],
  ring: ({ sleep }, u) => pbFxOnce(sleep.ring, u),
  size: (k, target) => Math.max(k * 0.9, Math.min(2.2 * k, (target.bodyH * 1.15) / 56)),
};
function* pbIvHypnosis(b, user, target, move, helpers) {
  yield* pbGgHypnosis(b, user, target, move, helpers, PB_IV_STARE);
}
