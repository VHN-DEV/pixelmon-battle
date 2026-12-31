// Engine patch 122-sceptile-moves: Sceptile's Solar Blade and Leech Seed (what each shows: prelude.js).

/* ----------------------------------------------------------------------------------------------------------- Solar Blade */

function* pbSqSolarBlade(b, user, target, move, helpers) {
  // (as long as the engine's Solar Blade: sunlight at once, under a sun)
  const GATHER = b.weatherAt?.(user.x, user.y) === 'sun' ? 18 : 60, ENDS = 40, k = pbSqSize(user), { glow } = helpers; // prettier-ignore
  const sun = { on: 0, step: 'gathers', i: 0 }, isLeft = () => pbSvSide(user) < 0; // prettier-ignore
  const visual = pbSqVisual(b, {
    layer: 'top',
    pbFlame: false,
    draw: (ctx, t, age, { sun: { grows, full, blade, streak, blow } }) => {
      if (user.hidden) return;
      const at = pbSqWrist(user), { on, step, i } = sun; // prettier-ignore
      if (step === 'gathers') {
        // a small sun over its raised hand, from a spark to its full size
        const r = 1.35 * on, pulse = 1 + 0.06 * Math.sin(t * 0.5);
        glow(ctx, at.x, at.y, 70 * k * on, [255, 206, 70], 0.75 * on);
        pbFxPieceAt(ctx, on < 0.22 ? grows[0] : full[on > 0.8 ? Math.floor(t / 4) % 2 : 0], at, k * pulse * (on < 0.22 ? 0.4 + on * 3 : 0.3 + r), { flip: isLeft() });
        glow(ctx, at.x, at.y, 15 * k * on * pulse, [255, 255, 232], 0.95 * on);
      } else if (step === 'dashes') {
        for (const [back, n] of [[34, 0], [72, 1]]) pbFxPieceAt(ctx, streak[(n + Math.floor(t / 3)) % 2], { x: user.x - Math.cos(sun.facing) * back * k, y: pbLmBody(user).y - Math.sin(sun.facing) * back * k }, k * 1.3, { ...pbFxToward(sun.facing), alpha: n ? 0.6 : 1 }); // prettier-ignore
        pbFxPieceAt(ctx, blade[1], at, k * 2, { flip: isLeft() });
        glow(ctx, at.x, at.y, 30 * k, [255, 240, 170], 0.9);
      } else if (step === 'cuts' && i < 18) {
        const u = i / 18; // prettier-ignore
        glow(ctx, at.x, at.y, 60 * k * (1 - u), [255, 226, 110], 0.8 * (1 - u));
        pbFxPieceAt(ctx, blow[0], at, k * (1.5 + 0.9 * u), { ...pbFxToward(sun.facing), alpha: 1.6 - 1.6 * u });
      }
    },
  });
  try {
    yield* pbMtCloseIn(b, user, target, move, helpers, {
      gather: GATHER,
      // It holds up its hand and the sunlight gathers in it to a small sun;
      stand: (i) => {
        if (i === 0) {
          pbLmSay(b, user, `${user.name} TOOK IN SUNLIGHT!`, '#ffe080');
          b.sfx('nl56f_lu_gather', 0.95, user.x, GATHER < 30 ? 1.4 : 1);
        }
        if (i === Math.floor(GATHER * 0.6)) b.sfx('nl56f_lu_blade', 0.85, user.x);
        sun.on = pbLmChargeGrowth(i, GATHER);
        pbZrHold(user, 'DrawsSun', sun.on < 0.1 ? 0 : sun.on < 0.22 ? 1 : sun.on < 0.8 ? 2 : 3);
        pbLmInflow(b, pbSqWrist(user), PB_SQ_SUN_STOPS, { near: 26, far: 64, life: 14, size: [1.2, 2.6] });
        b.dimT = 0.34 * Math.min(1, (2 * i) / GATHER);
        b.shakeAdd(0.012 * sun.on);
      },
      // it takes hold of it, and with the leaf on its wrist alight it dashes through the target
      rush: (i) => {
        if (i === 0) b.sfx('nl56f_lu_slash', 0.7, user.x, 1.1);
        sun.step = 'dashes';
        sun.facing = pbLmCanHit(target) ? pbLmAngle(user, target) : user.ang;
        pbZrHold(user, 'DashesIn', i % 3);
      },
      trail: [255, 214, 80],
      draw: () => {},
      // and cuts: the light goes off before its hand.
      *strike(land, { facing }) {
        Object.assign(sun, { step: 'cuts', facing });
        b.sfx('nl56f_lu_slash', 1, user.x, 0.9);
        for (let i = 0; i < ENDS; i++) {
          sun.i = i;
          pbZrHold(user, 'SunCuts', i < 2 ? 0 : i < 10 ? 1 : i < 28 ? 2 : 3);
          if (i === 3) {
            const size = Math.max(pbSvSize(user), target.bodyH / 40), side = pbSvSide(user), at = pbLmBody(target); // prettier-ignore
            const dealt = land({ frac: 1, kb: 4, hitstop: 20, shake: 1.5, punch: 0.34, fx: 'leaf', burst: false, impact: true, light: 0.35, launch: 1.6 });
            pbSqSunCuts(b, user, target, size, side);
            if (dealt > 0) {
              b.sfx('nl56f_lu_blade_hit', 1, target.x);
              b.sfx('skull_impact', 0.45, target.x, 0.9);
              b.flash([255, 246, 210], 0.16, 5);
              pbLmBurst(b, target, { stops: PB_SQ_SUN_STOPS, count: 26, ring: 46 * size, speed: [2, 6], size: [1.4, 3], shape: 'streak' });
              pbBreakGround(b, target.x, target.y + 1, 16 * size);
            }
          }
          b.dimT = Math.max(0, 0.34 * (1 - i / 20));
          yield;
        }
      },
    });
    pbTfRest(user);
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
} // prettier-ignore

/** The blade of sunlight as it comes down from over its head on the target: a tall arc of light. */
function pbSqSunCuts(b, user, target, size, side) {
  const LIFE = 22, CUT = 5, at = pbLmBody(user), radius = Math.hypot(target.x - user.x, target.y - user.y) + target.radius * 0.7 + 10 * size, from = side > 0 ? -2.3 : -0.84; // prettier-ignore
  const draw = (ctx, t, age) => {
    const cut = side * 3 * pbLmEaseOut(Math.min(1, (age + 1) / CUT)), worn = Math.max(0, (age - CUT) / (LIFE - CUT)); // prettier-ignore
    pbDrawBlade(ctx, at.x, at.y, { radius, lead: from + cut, sweep: cut, thick: radius * 0.42, squash: 0.95, worn }, PB_SQ_SUN_BLADE);
  };
  b.visual({ layer: 'top', owner: 'arena', pbFlame: false, life: LIFE, draw });
} // prettier-ignore

/* ------------------------------------------------------------------------------------------------------------ Leech Seed */

/** Its poses in the engine's playing, and the sheet's seeds: one from its hand, out of which sprouts shoot up round the target's feet. */
const PB_SQ_SEEDS = {
  acts: [
    {
      0: ['Ducks', 0, 1, 6],
      14: ['CastsSeeds', 0, 0],
      20: ['CastsSeeds', 1, 3, 5],
      40: ['Lands', 0, 1, 6],
    },
  ],
  fx: PB_SQ_FX,
  flies: (ctx, { seed }, at, k, t) => pbFxPieceAt(ctx, seed.falls[0], at, k * 0.55, { angle: t * 0.35 }),
  opens: () => {},
  grips(ctx, { seed: { sprouts, withers } }, user, target, grown, alpha) {
    const { x, y } = { x: target.x, y: target.y - target.z + 2 }, k = pbSvCovers(user, target, 60, 0.4); // prettier-ignore
    for (const [n, aside, down] of [
      [0, -0.95, -1],
      [1, 0.95, 0],
      [2, 0, 4],
    ]) {
      // prettier-ignore
      const u = Math.min(1, (grown - n * 3) / 9), piece = u < 0.35 ? withers[0] : sprouts[(n + Math.floor(grown / 7)) % 3]; // prettier-ignore
      if (u > 0) pbFxPieceAt(ctx, piece, { x: x + aside * target.radius, y: y + down }, k * (0.4 + 0.6 * u), { alpha, flip: n === 1 });
    }
  },
};
