// Engine patch 87-corviknight-moves: what Corviknight does from afar, out of its beak and with its wings (what each shows: prelude.js).

/* --------------------------------------------------------------------------------------------- Flash Cannon, Steel Beam */

/** It rears up, and spreads its wings as it is about to fire, at tick `i` of `ticks` of gathering. */
function pbCkRears(user, i, ticks) {
  pbCkAlights(user);
  if (i < ticks - 7) pbGgPlay(user, 'BeakCannon', i, 0, 2, 6);
  else pbLsHold(user, 'BeakCannon', 3);
}
/** Its neck thrust out, trembling, at tick `i` of firing, till the last of the beam leaves (`tail`, 0..1). */
const pbCkFires = (user, i, tail) => (tail > 0.6 ? pbLsHold(user, 'BeakCannon', 6) : pbGgPlay(user, 'BeakCannon', i, 4, 5, 3, true));

/** Mawile's (patch 71) out of its beak, white and pale blue, as Skarmory's in the anime. */
const PB_CK_CANNON = {
  fx: PB_CK_FX,
  burst: pbCkBurst,
  size: pbCkSize,
  light: { halo: [206, 236, 255], rim: [160, 206, 230], core: [255, 255, 255] },
  stops: PB_CK_STOPS.gleam,
  mouth: pbCkBeak,
  pose: ['BeakCannon', 'Shoot'],
  opens: (user, i) => pbCkRears(user, i, 34),
  fires: pbCkFires,
};
function* pbCkFlashCannon(b, user, target, move, helpers) {
  yield* pbMwFlashCannon(b, user, target, move, helpers, PB_CK_CANNON);
}

/** The light of Steel Beam, as in the anime. */
const PB_CK_VIOLET = { halo: [190, 160, 255], rim: [158, 126, 246], core: [255, 255, 255] };

function* pbCkSteelBeam(b, user, target, move, helpers) {
  const k = pbCkSize(user), size = k * 0.85, GATHER = 46, REELS = 34;
  let since = 0; // (when it fired)
  yield* pbBlShoots(b, user, target, move, helpers, {
    from: ({ facing, orb }) => pbCkBeak(user, facing, 9 * k * orb),
    gather: GATHER,
    fire: 62,
    orb: { colors: PB_CK_VIOLET, radius: 11 * k },
    width: 30 * k,
    stops: PB_CK_STOPS.steel,
    pose: ['BeakCannon', 'Shoot'],
    hold: () => {},
    gatherSfx: [['lg13r3b_steel_charge', 1, 0.8]],
    fireSfx: [['rg37ma_sb_fire', 1, 1], ['mf4_boom', 0.6, 0.85]],
    hit: { frac: 0.4, kb: 1.2, hitstop: 14, shake: 1, punch: 0.24, fx: 'spark' },
    again: { count: 6, every: 6, hit: { frac: 0.1, kb: 0.25, hitstop: 2, shake: 0.25, fx: 'spark' } },
    onGather: (i) => {
      pbCkRears(user, i, GATHER);
      b.shakeAdd(0.012);
    },
    drawOrb: (ctx, p, r, t, { orb, fired }) => {
      if (r < 0.5 || fired || !PB_CK_FX.ready) return;
      helpers.glow(ctx, p.x, p.y, r * 3.6, PB_CK_VIOLET.halo, 0.7);
      pbFxPieceAt(ctx, pbFxFrame(PB_CK_FX.gleam.star, t, 3), p, k * (0.3 + 0.7 * orb), { angle: Math.floor(t / 3) * 1.3, alpha: 0.8 });
      pbLmDrawOrb(ctx, p, r, PB_CK_VIOLET, t, helpers.glow, 1);
    },
    // (it does not run off with its tail, as others do: it stays at the beak, thinner and thinner)
    drawBeam: (ctx, from, end, t, state) => {
      if (!PB_CK_FX.ready) return;
      const { spark, muzzle, middle, head, last, lastMiddle } = PB_CK_FX.steel, beak = pbCkBeak(user, state.ang), n = Math.min(3, Math.floor(state.tail * 4));
      helpers.glow(ctx, beak.x, beak.y, 52 * k * (1 - state.tail), PB_CK_VIOLET.halo, 0.6);
      if (state.tail) return pbFxBeam(ctx, beak, end, size, { start: last[n], body: lastMiddle[n] });
      const ages = b.tick - since;
      pbFxBeam(ctx, beak, end, size, { start: pbFxFrame(muzzle, t, 3), body: pbFxFrame(middle, t, 3), end: pbFxFrame(head, t, 3), sy: Math.min(1, 0.5 + ages * 0.12) });
      if (ages < 5) pbFxPieceAt(ctx, spark[0], beak, size * (1 + ages * 0.12), pbFxToward(state.ang));
    },
    onFire(i, { ang, end, tail, len }) {
      if (i === 0) {
        since = b.tick;
        b.flash([236, 226, 255], 0.18, 5);
        b.punch(0.2);
        pbCkDust(b, user, 1.2);
      }
      pbCkFires(user, i, tail);
      if (i < 20) pbLmStep(b, user, ang + Math.PI, 1.4 * 0.9 ** i);
      b.shakeAdd(0.05);
      if (!tail && len > 10 && i % 2 === 0) pbLmSparks(b, end, PB_CK_STOPS.steel, 3, [1.6, 5]);
    },
    strikes(state, isFirst) {
      b.sfx('rg37ma_sb_hit', isFirst ? 1 : 0.35, target.x, isFirst ? 1 : 1.2);
      if (!isFirst) return;
      b.flash([240, 232, 255], 0.16, 4);
      pbLmBurst(b, target, { stops: PB_CK_STOPS.steel, count: 24, ring: 74, speed: [2, 6] });
      b.decals.scorch(target.x, target.y, 9);
    },
  });
  // It has given half its HP for it.
  if (user.fainted || b.over) return;
  b.sfx('rg37ma_sb_vent', 0.7, user.x);
  pbLmSay(b, user, `${user.name} CUT ITS OWN HP!`, '#ffb08a');
  b.chip(user, Math.ceil(user.maxHp / 2));
  try {
    for (let i = 0; i < REELS && !user.fainted; i++) {
      pbGgPlay(user, 'LowPerch', i, 0, 1, 10);
      yield;
    }
  } finally {
    user.freezeFrame = null;
  }
}
pbCkFlashCannon.pbEngineBeam = pbCkSteelBeam.pbEngineBeam = true;

/* ------------------------------------------------------------------------------------------------- Air Slash, Hurricane */

/** Absol's (patch 86), cut with its wings. */
const PB_CK_SLASHES = {
  drawn: { visual: pbCkVisual, burst: pbCkBurst, effect: 'blade', part: 'air', turns: true },
  size: 0.8,
  stops: PB_CK_STOPS.air,
  at: pbTfMiddle,
  gathers: (user, i) => pbLsHold(user, 'WingSlash', i < 6 ? 0 : i < 12 ? 1 : 2),
  cuts: (user, since) => pbLsHold(user, 'WingSlash', since < 3 ? 3 : since < 6 ? 4 : since < 10 ? 5 : 1),
};
function* pbCkAirSlash(b, user, target, move, helpers) {
  yield* pbAbAirSlash(b, user, target, move, helpers, PB_CK_SLASHES);
}

function* pbCkHurricane(b, user, target, move, helpers) {
  let was = null;
  yield* pbLsHurricane(b, user, target, move, helpers, (n) => {
    // its wings up, spread, slammed down, and half up again; the wind of it sweeps out over the ground
    pbCkAlights(user);
    pbLsHold(user, 'GustBeat', n + 2);
    if (n === 2 && was !== 2) pbCkSweep(b, user, 1.1);
    was = n;
  });
}

/* ----------------------------------------------------------------------------------------------------------------- Taunt */

function* pbCkMocks(b, user, target) {
  const SCRAPE = 13;
  user.face(pbLmAngle(user, target));
  for (let i = 0; i < 2 * SCRAPE; i++) {
    pbCkAlights(user);
    pbLsHold(user, 'TalonScrape', Math.min(3, Math.floor((i % SCRAPE) / 3)));
    if (i % SCRAPE === 3) {
      b.sfx('og11_thud', 0.4, user.x, 1.5);
      pbCkDust(b, user, 0.6);
    }
    yield;
  }
  b.sfx('wing_flap', 0.8, user.x, 0.8);
  b.sfx('screech', 0.4, user.x, 0.75);
  for (let i = 0; i < 30; i++) {
    pbGgPlay(user, 'SkyBeat', i, 1, 3, 4);
    yield;
  }
}
function* pbCkTaunt(b, user, target, move, helpers) {
  yield* pbGgTaunt(b, user, target, move, helpers, pbCkMocks);
}
