// Engine patch 125-hypno-moves: Hypno's looks of the moves out of its mind (what each shows: prelude.js): those another Pokémon has a look of
// already, with its own poses and its sheet's effects. Each keeps its move's own rules.

/** Its eyes light up as its arms go out, and up; there it holds them. */
const pbHyLights = (user, i) => pbGgPlay(user, 'EyesLit', i, 0, 3, 6);
/** Its arms are up, its eyes alight. */
const pbHyHoldsLit = (user, i) => pbGgPlay(user, 'EyesLit', i, 2, 3, 8, true);

/* -------------------------------------------------------------------------------------------------------------- Hypnosis */

const PB_HY_STARE = {
  visual: pbHyVisual,
  stares: (user, i) => pbGgPlay(user, 'SwaysCoin', i, 0, 3, 6, true),
  from: pbHyCoin,
  eyes: [120, 130, 255],
  ring: ({ sway }, u) => sway.rings[Math.min(4, Math.floor(u * 5))],
  size: (k, target) => Math.max(k * 0.9, Math.min(2.2 * k, (target.bodyH * 1.15) / 47)),
};
function* pbHyHypnosis(b, user, target, move, helpers) {
  yield* pbGgHypnosis(b, user, target, move, helpers, PB_HY_STARE);
}

/* ------------------------------------------------------------------------------------------------ Confusion, Telekinesis */

const PB_HY_FLOWERS = { visual: pbHyVisual, gathers: pbHyLights, opens: pbHyHoldsLit };
function* pbHyConfusion(b, user, target, move, helpers) {
  yield* pbGvConfusion(b, user, target, move, helpers, PB_HY_FLOWERS);
}

const PB_HY_HOLDS_UP = {
  visual: pbHyVisual,
  // (its hand stays ahead of it: the flower is there)
  reaches: (user, i) => pbGgPlay(user, 'PointsAt', i, 0, 1, 8),
  holds: (user) => pbMtHold(user, 'PointsAt', 1),
  drawLight: (ctx, { wave }, hand, k, t, on) => pbFxPieceAt(ctx, wave.flower[0], hand, k * on, { angle: t * 0.1 }),
};
function* pbHyTelekinesis(b, user, target, move, helpers) {
  yield* pbGvTelekinesis(b, user, target, move, helpers, PB_HY_HOLDS_UP);
}

/* --------------------------------------------------------------------------------------------------------------- Disable */

/** The body of its beam, thin, runs out of its eyes to the target, and flowers of its mind close on it. */
const PB_HY_DISABLE = {
  visual: pbHyVisual,
  light: [255, 60, 170],
  stops: PB_HY_STOPS.mind,
  glares: pbHyLights,
  holds: pbHyHoldsLit,
  drawBeam: (ctx, { beam }, from, to, t, k) => pbFxBeam(ctx, from, to, k, { body: beam.body[0], sy: 0.7 + 0.2 * Math.sin(t * 0.8) }),
  closes: (b, target, k) => pbHyBurst(b, 'wave.flower', pbLmBody(target), { k: Math.max(k, (target.bodyH * 1.3) / 52), ticks: 4 }),
  says: '#ff9ade',
}; // prettier-ignore
function* pbHyDisable(b, user, target, move, helpers) {
  yield* pbDisable(b, user, target, move, helpers, PB_HY_DISABLE);
}

/* --------------------------------------------------------------------------------------------------------------- Psybeam */

const PB_HY_BEAM = {
  from: pbMtHand,
  gathers: (user, i) => pbGgPlay(user, 'PointsAt', i, 0, 1, 14),
  fires: (user) => pbMtHold(user, 'PointsAt', 2 + (Math.floor(user.b.tick / 6) % 2)),
  beam: () => PB_HY_FX.ready && { ball: PB_HY_FX.beam.end[0], body: PB_HY_FX.beam.body[0], size: 1.25 },
};
function* pbHyPsybeam(b, user, target, move, helpers) {
  yield* pbDxPsybeam(b, user, target, move, helpers, PB_HY_BEAM);
}

/* ------------------------------------------------------------------------------------------------------- Expanding Force */

/** Over its raised hands a flower of its mind turns; two wings of light come down on the target, and where they strike the ground a lotus opens. */
const PB_HY_FORCE = {
  visual: pbHyVisual,
  gathers: pbHyLights,
  points: pbHyHoldsLit,
  over: (user, e) => ({ x: user.x, y: user.y - user.z - 1.55 * user.bodyH - 16 * e }),
  drawSmall: (ctx, { wave }, at, e, size, alpha) => pbFxPieceAt(ctx, wave.flower[1], at, e * 0.7 * size, { alpha, angle: size * 2 }),
  drawGreat(ctx, { lotus }, { x, ground }, size, on, ticks) {
    const FALLS = 8, open = on - FALLS;
    if (open < 0) pbFxPieceAt(ctx, lotus.wings[0], { x, y: ground - 60 * size * (1 - on / FALLS) ** 2 }, size, { alpha: 0.3 + (0.5 * on) / FALLS });
    else pbFxPieceAt(ctx, lotus.opens[Math.min(3, Math.floor(open / ticks))], { x, y: ground }, size * (1.05 + 0.012 * open), { alpha: Math.min(1, (22 - open) / 6) });
  },
}; // prettier-ignore
function* pbHyExpandingForce(b, user, target, move, helpers) {
  yield* pbDxExpandingForce(b, user, target, move, helpers, PB_HY_FORCE);
}

/* -------------------------------------------------------------------------------------------------------- Dazzling Gleam */

/** Crouched, it holds a disc of light before it; as it throws up its arms the light bursts over it, and rays fly out all round. */
const PB_HY_GLEAM = {
  visual: pbHyVisual,
  from: (user) => pbLmBody(user),
  gathers: (user, i) => pbGgPlay(user, 'Crouches', i, 0, 1, 14),
  opens: (user, i) => pbGgPlay(user, 'Exults', i, 0, 1, 7, true),
  drawGathered: (ctx, { gleam }, at, e, size, t) => pbFxPieceAt(ctx, gleam.disc[0], at, e * size * (0.95 + 0.08 * Math.sin(t * 0.7)), { alpha: 0.9 }),
  drawOut(ctx, { gleam }, at, e, on) {
    if (on < 12) pbFxPieceAt(ctx, gleam.disc[[1, 3, 1, 5][Math.floor(on / 3)]], at, e * 1.25, { alpha: Math.min(1, (12 - on) / 6) });
    if (on > 3 && on < 18) pbFxPieceAt(ctx, gleam.rays[Math.floor((on - 3) / 5)], at, e * 1.25);
  },
  strikes: (b, target, k) => pbHyBurst(b, 'gleam.rays', pbLmBody(target), { k: k * 0.7, ticks: 4, grow: 0.3 }),
}; // prettier-ignore
function* pbHyDazzlingGleam(b, user, target, move, helpers) {
  yield* pbDxDazzlingGleam(b, user, target, move, helpers, PB_HY_GLEAM);
}

/* ------------------------------------------------------------------------------------------------- Reflect, Light Screen */

const PB_HY_REFLECT = {
  ...PB_GV_REFLECT,
  poses: (user, i) => pbGgPlay(user, 'LiftsArms', i, 0, 3, 5),
  drawPane: pbGvDrawPane('violet', PB_HY_FX),
  light: [206, 121, 220],
  stops: PB_HY_STOPS.mind,
};
const PB_HY_LIGHT_SCREEN = { ...PB_GV_LIGHT_SCREEN, poses: PB_HY_REFLECT.poses };
function* pbHyReflect(b, user, target, move, helpers) {
  yield* pbEvReflect(b, user, target, move, helpers, PB_HY_REFLECT);
}
function* pbHyLightScreen(b, user, target, move, helpers) {
  yield* pbEvReflect(b, user, target, move, helpers, PB_HY_LIGHT_SCREEN);
}

/* ----------------------------------------------------------------------------------------------------------------- Taunt */

/** It stares past the target, bored, its pendulum dangling, and leans back. */
function* pbHyMocks(b, user, target) {
  user.face(pbLmAngle(user, target));
  for (let i = 0; i < 64; i++) {
    if (i < 40) pbGgPlay(user, 'SwaysIdly', i, 0, 3, 7, true);
    else pbGgPlay(user, 'LeansBack', i - 40, 0, 1, 6, true);
    if (i % 14 === 0) b.sfx('twinkle', 0.3, user.x, 0.7);
    yield;
  }
}
function* pbHyTaunt(b, user, target, move, helpers) {
  yield* pbGgTaunt(b, user, target, move, helpers, pbHyMocks);
}
