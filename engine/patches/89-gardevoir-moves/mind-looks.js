// Engine patch 89-gardevoir-moves: Gardevoir's looks of the moves out of its mind (what each shows: prelude.js): those another Pokémon has a
// look of already, with its own poses and its sheets' effects.

/* -------------------------------------------------------------------------------------------------------------- Hypnosis */

/** Its eyes light up, and stay so (they do in the pose's third frame). */
const pbGvGazes = (user, i) => (i < 12 ? pbGgPlay(user, 'MindGaze', i, 0, 1, 6) : pbGgPlay(user, 'MindGaze', i, 2, 3, 9, true));

const PB_GV_STARE = {
  visual: pbGvVisual,
  stares: pbGvGazes,
  eyes: [255, 90, 230],
  ring: ({ sleep }, u) => pbFxOnce(sleep.ring, u),
  size: (k, target) => Math.max(k * 0.9, Math.min(2.2 * k, (target.bodyH * 1.15) / 56)),
};
function* pbGvHypnosis(b, user, target, move, helpers) {
  yield* pbGgHypnosis(b, user, target, move, helpers, PB_GV_STARE);
}

/* ---------------------------------------------------------------------------------------------------------- Future Sight */

const PB_GV_SIGHT = {
  visual: pbGvVisual,
  sees: pbGvGazes,
  stops: PB_GV_STOPS.space,
  light: (open) => (open > 1 ? [190, 170, 255] : [110, 90, 240]),
  draw(ctx, { hole }, at, k, open) {
    const size = k * (open > 1 ? 1.15 : 0.6 + 0.4 * open);
    pbFxPieceAt(ctx, hole.open[3 - Math.min(3, Math.floor(open * 4))], { x: at.x, y: at.y + 16 * k - 24 * size }, size, { alpha: Math.min(1, open * 4) }); // (its lower edge stays over the head)
  },
  // over the target a great one, turning, that opens out of a point and flares
  drawOmen(ctx, { gap }, at, k, open, t) {
    const size = k * (open > 1 ? 1.12 : pbLmEaseOut(open)), middle = { x: at.x, y: at.y + 16 * k - 34 * k };
    pbFxPieceAt(ctx, pbFxFrame(gap.open, t, 5), middle, size, { angle: -t * 0.09 });
  },
};
function* pbGvFutureSight(b, user, target, move, helpers) {
  yield* pbAbFutureSight(b, user, target, move, helpers, PB_GV_SIGHT);
}

/* -------------------------------------------------------------------------------------------------------- Dazzling Gleam */

/** A globe of light round `user`, behind its body, `size()` (0..1) of it there: the sheet's discs, flickering; it shines pale in it. */
function pbGvGlobe(b, user, light, glow, size) {
  return pbGvVisual(b, {
    layer: 'depth',
    y: () => user.y - 0.6,
    draw(ctx, t, age, { disc }) {
      const grown = size();
      if (grown < 0.03 || user.hidden) return;
      const middle = user.anim === 'GleamLeap' ? 0.75 : 0.45; // (the Mega sits in it)
      const at = { x: user.x, y: user.y - user.z - user.bodyH * middle }, k = ((user.bodyH * 2.2) / 29) * grown;
      glow(ctx, at.x, at.y, user.bodyH * 1.3 * grown, light, 0.7);
      pbFxPieceAt(ctx, pbFxFrame(disc.gold.slice(0, 7), t, 3), at, k, { alpha: 0.9 });
      if (Math.floor(t / 3) % 2) pbMtRim(user, light);
    },
  });
}

/** It leaps in a globe of light, that goes out from it in a ring of spikes, and stars. */
const PB_GV_GLEAM = {
  visual: pbGvVisual,
  from: (user) => pbLmBody(user),
  gathers: (user, i) => pbGgPlay(user, 'GleamLeap', i, 0, 1, 14),
  opens: (user, i) => pbMtHold(user, 'GleamLeap', i < 18 ? 1 : 2),
  drawGathered() {}, // (behind it: below)
  drawOut(ctx, { star, gleam }, at, e, on) {
    if (on < 20) pbFxPieceAt(ctx, gleam.ring[on < 3 ? 0 : on < 12 ? 1 : on < 16 ? 2 : 3], at, e * (0.8 + 0.03 * on));
    // its stars fly out all round with the light, and fade
    for (let n = 0; n < 9; n++) {
      const a = n * 2.4 + 0.5, r = (30 + 5 * on) * (0.45 + 0.07 * (n % 7));
      pbFxPieceAt(ctx, star.left[(n + Math.floor(on / 5)) % star.left.length], { x: at.x + Math.cos(a) * r, y: at.y + Math.sin(a) * r * 0.7 }, e * 1.1, { alpha: Math.min(1, (26 - on) / 10), flip: n % 2 > 0 });
    }
  },
  strikes: (b, target, k) => pbGvBurst(b, 'gleam.ring', pbLmBody(target), { k: k * 0.7, ticks: 4, grow: 0.4 }),
};
function* pbGvDazzlingGleam(b, user, target, move, helpers) {
  const globe = { size: 0, isOut: false };
  const visual = pbGvGlobe(b, user, [255, 236, 150], helpers.glow, () => (globe.isOut ? 0 : globe.size));
  try {
    yield* pbDxDazzlingGleam(b, user, target, move, helpers, {
      ...PB_GV_GLEAM,
      gathers(who, i) {
        PB_GV_GLEAM.gathers(who, i);
        globe.size = pbLmEaseOut(pbLmChargeGrowth(i, 28));
      },
      opens(who, i) {
        globe.isOut = true;
        PB_GV_GLEAM.opens(who, i);
      },
    });
  } finally {
    visual.dead = true;
  }
}

/* ----------------------------------------------------------------------------------------------------------- Thunderbolt */

/** The sheet's lightning comes down at `at`, a point on the ground, and fades. */
function pbGvStrikes(b, at, k) {
  if (PB_GV_FX.ready) pbFxBurst(b, [...PB_GV_FX.bolt.ground, ...PB_GV_FX.bolt.rest], { x: at.x, y: at.y - (at.z || 0) }, { k, ticks: 4 });
}

const PB_GV_THUNDER = {
  gathers: (user, i, ticks) => pbMtHold(user, 'ArmsWide', i > ticks - 8 ? 3 : Math.min(2, Math.floor(i / 6))),
  fires(user, i) {
    pbMtHold(user, 'ArmsWide', 4 + (Math.floor(i / 5) % 2));
    if (i % 13 === 0) for (const side of [-1, 1]) pbGvStrikes(user.b, { x: user.x + side * (user.radius + 14 * pbGvSize(user)), y: user.y, z: user.z }, pbGvSize(user) * 0.9);
  },
  rests: (user, i) => pbMtHold(user, 'ArmsWide', i < 8 ? 6 : 7),
};
function* pbGvThunderbolt(b, user, target, move, helpers) {
  yield* pbPkThunderbolt(b, user, target, move, helpers, PB_GV_THUNDER);
}

/* ----------------------------------------------------------------------------------------------------------------- Taunt */

/** It strikes a pose, turns about as if there were nobody to fear, and waves the target on. */
function* pbGvMocks(b, user, target) {
  user.face(pbLmAngle(user, target));
  b.sfx('twinkle', 0.4, user.x, 1.3);
  for (let i = 0; i < 24; i++) {
    pbGgPlay(user, 'Poise', i, 0, 2, 7);
    yield;
  }
  b.sfx('wing_flap', 0.3, user.x, 1.7);
  for (let i = 0; i < 16; i++) {
    pbGgPlay(user, 'GownTwirl', i, 0, 3, 4);
    yield;
  }
  for (let i = 0; i < 24; i++) {
    pbGgPlay(user, 'ArmSweep', i % 12, 0, 3, 3);
    if (i % 12 === 3) b.sfx('wing_flap', 0.35, user.x, 1.9);
    yield;
  }
}
function* pbGvTaunt(b, user, target, move, helpers) {
  yield* pbGgTaunt(b, user, target, move, helpers, pbGvMocks);
}
