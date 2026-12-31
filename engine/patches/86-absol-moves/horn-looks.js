// Engine patch 86-absol-moves: the moves Absol works with its horn, its breath and its foresight (what each shows: prelude.js).

/* ------------------------------------------------------------------------------------------------------------- Air Slash */

const PB_AB_BLADES = { visual: pbAbVisual, burst: pbAbBurst, effect: 'blade', part: 'air', turns: true };

/** What shows it: the blades and how many times their size they are, the colours of the wind and where it gathers, and its poses as it
 *  `gathers` it (tick i) and `cuts` (`since` the last cut began). */
const PB_AB_SLASHES = {
  drawn: PB_AB_BLADES,
  size: 0.78,
  stops: PB_AB_STOPS.air,
  at: pbAbHorn,
  gathers: (user, i) => pbGgPlay(user, 'HornCleave', i, 0, 2, 5),
  cuts: (user, since) => pbMtHold(user, 'HornCleave', since < 4 ? 4 : since < 9 ? 5 : 2),
};

function* pbAbAirSlash(b, user, target, move, helpers, look = PB_AB_SLASHES) {
  const GATHER = 16, SWING = 14;
  let facing = pbLmAngle(user, target);
  try {
    // Its horn is drawn back, the wind gathering on it...
    b.sfx('og11_wind_bed', 0.4, user.x, 1.3);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.25);
      look.gathers(user, i);
      pbLmInflow(b, look.at(user), look.stops, { near: 10, far: 28, shape: 'streak' });
      yield;
    }
    // ... and cuts three times: each cut flies off, a crescent.
    b.threat(user, target, 'proj', { ...pbTfMiddle(user) });
    const blades = [-0.2, 0.2, 0].map((way, n) => ({ way, wait: n * SWING, size: look.size }));
    yield* pbTfThrowBlades(b, user, target, move, blades, {
      speed: 6.5,
      ticks: 76,
      steer: (off) => off * 0.14,
      blow: { kb: 1.6, hitstop: 5, shake: 0.35, flinch: 0.1, highCrit: false },
      drawn: look.drawn,
      onTick: (i) => {
        if (i < blades.length * SWING) {
          user.face(pbLmCanHit(target) ? pbLmAngle(user, target) : facing);
          look.cuts(user, i % SWING);
        } else if (i === blades.length * SWING) pbTfRest(user);
      },
    });
    pbTfRest(user);
    for (let i = 0; i < 12; i++) yield;
  } finally {
    user.freezeFrame = null;
  }
}

/* ----------------------------------------------------------------------------------------------------------- Throat Chop */

/** The great crescent its horn draws, up from under the target's throat. */
function pbAbDarkCrescent(b, at, k, way) {
  const RISES = 6, LIFE = 20, { flip } = pbFxToward(way);
  pbAbVisual(b, {
    layer: 'top',
    owner: 'arena',
    life: LIFE,
    draw: (ctx, t, age, { blade }) => {
      const u = 1 - (1 - Math.min(1, (age + 1) / RISES)) ** 2;
      pbFxPieceAt(ctx, blade.dark[0], { x: at.x, y: at.y + (1 - u) * 40 * k }, k * (0.55 + 0.45 * u), { flip, angle: (flip ? -1 : 1) * (0.9 - 1.15 * u), alpha: Math.min(1, (LIFE - age) / 9) });
    },
  });
}

function* pbAbThroatChop(b, user, target, move, helpers) {
  const k = pbAbSize(user);
  yield* pbMtCloseIn(b, user, target, move, helpers, {
    gather: 18,
    stand: (i) => {
      if (i === 0) b.sfx('og11_dark_whoosh', 0.5, user.x, 0.8);
      pbGgPlay(user, 'HornRise', i, 0, 2, 6);
      pbLmInflow(b, pbAbHorn(user), PB_AB_STOPS.dark, { near: 8, far: 26 });
    },
    rush: (i) => pbAbGallops(user, i),
    trail: [96, 60, 150],
    // the dark gathers on its horn
    draw: (ctx, t, fx, { power }) => {
      const horn = pbAbHorn(user);
      helpers.glow(ctx, horn.x, horn.y, 15 * k * power, [120, 60, 190], 0.75);
    },
    *strike(land, state) {
      yield* pbMtPlay(
        user,
        'HornRise',
        {
          3: () => b.sfx('og11_chop', 0.7, user.x, 0.9),
          4: () => pbAbDarkCrescent(b, pbLmBody(target), pbAbCovers(user, target, 130, 1.8) * 0.75, state.facing),
          5: () => {
            state.power = 0;
            if (land({ frac: 1, kb: 2.4, hitstop: 12, shake: 0.7, punch: 0.16, fx: 'dark' }) <= 0) return;
            const at = pbLmBody(target);
            b.sfx('og11_chop', 1, target.x, 0.8);
            pbLmSparks(b, { x: at.x, y: at.y - target.bodyH * 0.2 }, PB_AB_STOPS.dark, 16);
            b.text(at.x, at.y - target.bodyH * 0.7, '...!', { kind: 'status', color: '#d8c8ff', life: 40 });
          },
        },
        { from: 3 },
      );
    },
  });
}

/* ------------------------------------------------------------------------------------------------------------ Stone Edge */

/** A stone of the sheet's (`part`: slab, lit, column) that breaks out of the ground at (x, y), leaning the way `way` points, and sinks back. */
function pbAbStone(b, part, x, y, way, size, stands = 16) {
  const RISES = 6, SINKS = 14, life = RISES + stands + SINKS, { flip } = pbFxToward(way);
  pbAbVisual(b, {
    layer: 'depth',
    y: () => y + 1,
    owner: 'arena',
    life,
    draw: (ctx, t, age, { stone }) => {
      const gone = age - RISES - stands;
      const n = gone >= 0 ? 6 + Math.min(3, Math.floor((4 * gone) / SINKS)) : age < RISES ? Math.floor((3 * age) / RISES) : Math.min(5, 3 + Math.floor((age - RISES) / 4));
      pbFxPieceAt(ctx, stone[part][n], { x, y: y + 2 }, size, { flip });
    },
  });
  pbGcClods(b, x, y, 3, 0.8 + size * 0.3);
  b.decals.crack(x, y + 1, b.vrng.range(4, 8), b.vrng.range(0, Math.PI * 2));
  b.impactAt(x, y, 8);
}

/** Garchomp's (patch 65), its horn lowered to the ground and tossed up. */
const PB_AB_EDGE = {
  size: pbAbSize,
  holds: (user, n) => pbMtHold(user, 'StoneLift', [0, 1, 2, 3, 3, 4, 4, 5][n]),
  light: pbAbHorn,
  stone: (b, x, y, way, size, stands) => pbAbStone(b, 'lit', x, y, way, size * 0.9, stands),
};

function* pbAbStoneEdge(b, user, target, move, helpers) {
  yield* pbGcStoneEdge(b, user, target, move, helpers, PB_AB_EDGE);
}

/* ---------------------------------------------------------------------------------------- Icy Wind, Ice Beam, Fire Blast */

/** Its mouth, or a ball of radius `r` before it. */
const pbAbMouth = (user, facing, r = 0) => pbLmOrbAtMouth(user, facing, r, false);
const pbAbBreathes = (user, i) => pbGgPlay(user, 'LowBreath', i, 1, 2, 4, true);

/** Mawile's Fairy Wind (patch 71), icy, and ice breaks out under the target. */
const PB_AB_WIND = {
  ...PB_MW_WIND,
  visual: pbAbVisual,
  size: pbAbSize,
  mouth: pbAbMouth,
  opens: (user) => pbMtHold(user, 'LowBreath', 0),
  blows: pbAbBreathes,
  gusts: ({ frost }) => frost.gust,
  lands: (ctx, t, u, { frost }, target, size) => pbFxPieceAt(ctx, frost.crystal[0], { x: target.x, y: target.y - target.z + 3 }, size * Math.min(1, u * 6), { alpha: 0.92 * Math.min(1, 4 * (1 - u)) }),
  halo: [150, 222, 255],
  stops: PB_AB_STOPS.frost,
  shape: 'px',
  fx: 'ice',
  sounds: { opens: ['ice_charge', 0.6], lands: ['dbv4w_chill_hit', 0.9, 1] },
};
function* pbAbIcyWind(b, user, target, move, helpers) {
  yield* pbMwFairyWind(b, user, target, move, helpers, PB_AB_WIND);
}

/** Blastoise's (patch 59) with Mawile's star and ray, which the two sheets share. */
const PB_AB_FROST = {
  from: ({ user, facing, orb }) => pbAbMouth(user, facing, 4 * pbAbSize(user) * orb),
  k: pbAbSize,
  ray: () => PB_MW_FX.ready && PB_MW_FX.ray,
  gathers: (user, i) => pbGgPlay(user, 'LowStalk', i, 0, 2, 7),
  fires: (user, i, tail) => (tail > 0.6 ? pbMtHold(user, 'LowBreath', 0) : pbAbBreathes(user, i)),
};
function* pbAbIceBeam(b, user, target, move, helpers) {
  yield* pbBlIceBeam(b, user, target, move, helpers, PB_AB_FROST);
}
pbAbIceBeam.pbEngineBeam = true;

/** Fennekin's (patch 60), whose star of fire this sheet has too. */
const PB_AB_BLAST = {
  ...PB_FK_BLAST,
  gathers: (user, i) => pbGgPlay(user, 'HeadHigh', i, 0, 2, 9),
  throws: (user, i) => pbMtHold(user, 'LowBreath', i < 4 ? 0 : 1 + (Math.floor(i / 4) % 2)),
};
function* pbAbFireBlast(b, user, target, move, helpers) {
  yield* pbFkFireBlast(b, user, target, move, helpers, PB_AB_BLAST);
}

/* ---------------------------------------------------------------------------------------------------------- Future Sight */

/** What of Future Sight is Absol's (Gardevoir's: patch 89): its pose at tick i, what it gathers, and what opens over a fighter, the light round it
 *  and what it is, `open` wide (0 shut, 1 wide open, over 1: it flares), at tick t; `omen` (b, strike, glow): what comes over the foe instead of
 *  another one (Reuniclus's: patch 117). */
const PB_AB_SIGHT = {
  visual: pbAbVisual,
  sees: (user, i) => pbGgPlay(user, 'SitProud', i, 0, 3, 6),
  stops: PB_AB_STOPS.dark,
  light: (open) => (open > 1 ? [255, 80, 200] : [170, 90, 220]),
  draw: (ctx, { sight }, at, k, open) => pbFxPieceAt(ctx, sight.eye[open > 1 ? 4 : Math.min(3, Math.floor(open * 4))], at, k, { alpha: Math.min(1, open * 5) }),
};

/** An eye over fighter `of()`, as far open as `opens()` says (0 shut, 1 wide open, over 1: it flares). */
function pbAbEye(b, of, opens, glow, look, more) {
  return look.visual(b, {
    layer: 'top',
    ...more,
    draw: (ctx, t, age, fx) => {
      const f = of(), open = opens();
      if (!f || f.hidden || open <= 0) return;
      const k = pbAbSize(f) * 1.1, at = { x: f.x, y: f.y - f.z - f.bodyH - 20 * k + Math.sin(t * 0.08) * 1.5 };
      glow(ctx, at.x, at.y, 30 * k * open, look.light(open), 0.5);
      look.draw(ctx, fx, at, k, open, t);
    },
  });
}

/** It opens over the foe shortly before what it saw comes true, and flares as it does (drawOmen: what opens there, if it is another thing). */
function pbAbOmen(b, strike, glow, look) {
  const OPENS = 44, FLARES = 8;
  pbAbEye(b, () => b.fighters.find((f) => f && f.side === strike.side && pbLmCanHit(f)), () => {
    const left = strike.at - b.tick;
    return left > OPENS ? 0 : left > FLARES ? Math.min(1, (OPENS - left) / 20) : 1.2;
  }, glow, { ...look, draw: look.drawOmen || look.draw }, { owner: 'arena', update: () => strike.done || b.tick > strike.at + 6 }); // prettier-ignore
}

function* pbAbFutureSight(b, user, target, move, { glow, foresee }, look = PB_AB_SIGHT) {
  const SITS = 22, OPENS = 34, eye = { open: 0 };
  const visual = pbAbEye(b, () => user, () => eye.open, glow, look);
  try {
    // It sits down, and shuts its eyes...
    b.sfx('psy_loop', 0.6, user.x, 0.7);
    user.face(pbLmAngle(user, target));
    for (let i = 0; i < SITS + OPENS; i++) {
      look.sees(user, i);
      pbLmInflow(b, pbLmBody(user), look.stops, { near: 20, far: 44 });
      // ... and another opens over it.
      if (i === SITS) b.sfx('twinkle', 0.6, user.x, 0.6);
      eye.open = Math.max(0, Math.min(1, (i - SITS) / (OPENS - 10)));
      b.dimT = 0.25 * Math.min(1, i / 12);
      yield;
    }
    // It has seen it.
    b.sfx('m8b_psy_burst', 0.6, user.x, 0.8);
    foresee(b, user, target.side, move);
    (look.omen || pbAbOmen)(b, b.futures[b.futures.length - 1], glow, look);
    pbLmSay(b, user, `${user.name} FORESAW AN ATTACK!`, '#ffa0e8');
    for (let i = 0; i < 20; i++) {
      eye.open = 1.2;
      b.dimT = 0.25 * (1 - i / 20);
      yield;
    }
    pbTfRest(user);
    for (let i = 0; i < 10; i++) {
      eye.open = 0.9 - i / 10;
      yield;
    }
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/* ----------------------------------------------------------------------------------------------------------------- Taunt */

/** It sits down, eyes shut, as if there were nobody worth a look; then it tosses its head at the target. */
function* pbAbMocks(b, user, target) {
  user.face(pbLmAngle(user, target));
  for (let i = 0; i < 46; i++) {
    pbGgPlay(user, 'SitProud', i, 0, 3, 6);
    if (i === 6) b.sfx('og11_thud', 0.3, user.x, 1.6);
    yield;
  }
  b.sfx('mf4_whoosh', 0.5, user.x, 1.2);
  b.glint?.(user);
  for (let i = 0; i < 20; i++) {
    pbGgPlay(user, 'HeadHigh', i, 0, 2, 5);
    yield;
  }
}
function* pbAbTaunt(b, user, target, move, helpers) {
  yield* pbGgTaunt(b, user, target, move, helpers, pbAbMocks);
}
