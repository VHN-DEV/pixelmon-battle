// Engine patch 89-gardevoir-moves: Gardevoir's looks of the moves out of its mind (what each shows: prelude.js): those another Pokémon has a
// look of already, with its own poses and its sheet's effects.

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
};
function* pbGvFutureSight(b, user, target, move, helpers) {
  yield* pbAbFutureSight(b, user, target, move, helpers, PB_GV_SIGHT);
}

/* -------------------------------------------------------------------------------------------------------- Dazzling Gleam */

/** Between its hands as it holds them up, then before the one it reaches out. */
const PB_GV_GLEAM = {
  visual: pbGvVisual,
  from: (user, e) => {
    const { x, y } = pbMtHand(user);
    return { x: x + Math.cos(user.ang) * 5 * e, y: y + Math.sin(user.ang) * 3 * e };
  },
  gathers: (user, i) => pbGgPlay(user, 'StarPoint', i, 0, 3, 7),
  opens: (user, i) => pbMtHold(user, 'StarPoint', i < 16 ? 4 : i < 21 ? 5 : 6),
  drawGathered: (ctx, { star }, at, e, size, t) => pbFxPieceAt(ctx, star.burst[Math.floor(t / 3) % 2], at, e * 0.6 * size),
  drawOut(ctx, { star }, at, e, on) {
    pbFxPieceAt(ctx, pbFxOnce(star.burst, on / 24), at, e * 1.1);
    // its stars fly out all round with the light, and fade
    for (let n = 0; n < 9; n++) {
      const a = n * 2.4 + 0.5, r = (30 + 5 * on) * (0.45 + 0.07 * (n % 7));
      pbFxPieceAt(ctx, star.left[(n + Math.floor(on / 5)) % star.left.length], { x: at.x + Math.cos(a) * r, y: at.y + Math.sin(a) * r * 0.7 }, e * 1.1, { alpha: Math.min(1, (26 - on) / 10), flip: n % 2 > 0 });
    }
  },
  strikes: (b, target, k) => pbGvBurst(b, 'star.burst', pbLmBody(target), { k: k * 1.1, ticks: 4, grow: 0.2 }),
};
function* pbGvDazzlingGleam(b, user, target, move, helpers) {
  yield* pbDxDazzlingGleam(b, user, target, move, helpers, PB_GV_GLEAM);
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
