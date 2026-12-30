// Engine patch 98-iron-valiant-moves: what Iron Valiant does with its glaive and its fist (what each shows: prelude.js). Each keeps its
// move's own rules: the reach, the damage, how often it is a critical hit, the paralysis, and the clash of two who rush at each other.

/* ----------------------------------------------------------------------------------------------------------- Night Slash */

function* pbIvNightSlash(b, user, target, move, helpers) {
  const size = pbIvSize(user);
  /** The dark wind that runs along the ground under it. */
  const blows = (way) => pbIvBurst(b, 'night.low', { x: user.x, y: user.y + 1 }, { k: size, ticks: 3, flip: Math.cos(way) < 0 });
  yield* pbMtCloseIn(b, user, target, move, helpers, {
    gather: 16,
    stand: (i) => {
      if (i === 0) b.sfx('lg13r3f_blade_draw', 0.6, user.x, 0.8);
      pbZrHold(user, 'GustCut', i < 6 ? 0 : 1);
      pbLmInflow(b, pbIvTip(user), PB_IV_STOPS.night, { near: 8, far: 24 });
      pbGgNight(b, 0.02 * i);
    },
    rush: (i) => {
      pbIvBlurs(user, user.ang, i);
      if (i % 5 === 0) blows(user.ang);
      pbGgNight(b, 0.3);
    },
    trail: [150, 90, 220],
    draw: (ctx, t, fx, { power }) => {
      const { x, y } = pbIvTip(user);
      helpers.glow(ctx, x, y, 18 * user.scale * power, [176, 112, 236], 0.8);
    },
    *strike(land, { facing }) {
      user.tilt = 0;
      for (let i = 0; i < 20; i++) {
        pbZrHold(user, 'GustCut', i < 3 ? 1 : i < 6 ? 2 : i < 14 ? 3 : 4);
        if (i === 3 && land({ frac: 1, kb: 2.8, hitstop: 12, shake: 0.7, punch: 0.14, fx: 'dark', burst: false, impact: true, highCrit: true }) > 0) {
          const at = pbLmBody(target), k = pbIvCovers(user, target, 52);
          pbIvBurst(b, 'night.crescent', at, { k, ticks: 6, grow: 0.25, ...pbFxToward(facing) });
          pbIvBurst(b, 'night.whirl', pbIvUnder(target), { k, ticks: 5 });
          pbLmSparks(b, at, PB_IV_STOPS.night, 12, [1.6, 4.4]);
          b.decals.claw(target.x, target.y + 2, facing + Math.PI / 2, 14);
          b.sfx('slash', 1, target.x, 0.8);
          b.sfx('og11_dark_whoosh', 0.6, target.x);
        }
        pbGgNight(b, 0.3 * (1 - i / 20));
        yield;
      }
    },
  });
}

/* ------------------------------------------------------------------------------------------------------------ Aerial Ace */

function* pbIvAerialAce(b, user, target, move, { clash }) {
  const size = pbIvSize(user), height = user.z, RISES = 9, FALLS = 7, FAR = 54 * size, STRIPS = 11, aim = { facing: pbLmAngle(user, target) }, curtains = []; // prettier-ignore
  const cut = { kbAng: aim.facing, fx: 'wind', burst: false, impact: true };
  // the curtain of light under its blade as it flies up, over it as it comes down: as long as the way it has gone
  const visual = pbIvVisual(b, {
    layer: 'depth',
    y: () => user.y - 0.7,
    draw: (ctx, t, age, { curtain }) => {
      for (const { part, top, foot, x, left, isLeft } of curtains) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x - 80 * size, top - 10 * size, 160 * size, foot - top + 12 * size);
        ctx.clip();
        // brightest where the tip of the blade went, and fading away from there: all of it as bright is a board
        const piece = curtain[part][0], w = piece.w / STRIPS;
        for (let n = 0; n < STRIPS; n++)
          pbFxPieceAt(ctx, { ...piece, x: piece.x + n * w, w, px: piece.px - n * w }, { x, y: part === 'up' ? top : foot }, size, { alpha: Math.min(1, left / 8) * ((n + 1) / STRIPS) ** 1.6, flip: isLeft });
        ctx.restore();
      }
    },
  });
  /** A tick of the curtain `part`, from the height its blade was at to the one it is at now. */
  const draws = (part, i) => {
    const { x, y } = pbIvTip(user), isLeft = Math.cos(aim.facing) < 0;
    if (i === 0) curtains.push({ part, top: y, foot: y });
    Object.assign(curtains.at(-1), { left: 12, isLeft, x: x + (isLeft ? 26 : -26) * size, ...(part === 'up' ? { top: y } : { foot: y }) });
  };
  const fade = () => curtains.forEach((curtain) => curtain.left--);
  try {
    // It crouches, a glint on its blade, and is gone...
    b.glint?.(user);
    b.sfx('twinkle', 0.5, user.x, 1.5);
    for (let i = 0; i < 12; i++) {
      aim.facing = pbLmTurnTo(user, target, aim.facing, 0.25);
      pbZrHold(user, 'SkyCut', 0);
      yield;
    }
    Object.assign(user, { melee: true, ghost: true });
    b.threat(user, target, 'dash');
    b.sfx('mf4_whoosh', 0.6, user.x, 1.1);
    const hasReached = yield* pbLmChargeAt(b, user, target, aim, {
      speed: 9.5,
      ticks: 44,
      turn: 0.6,
      onStep: (i) => {
        pbIvBlurs(user, aim.facing, i);
        if (i % 2 === 0) user.afterimage([255, 170, 200], 9);
      },
    });
    user.ghost = false;
    user.tilt = 0;
    if (hasReached && target.melee && target.action) return clash(b, user, target);
    // ... flies up past the target, cutting it...
    let dealt = hasReached ? b.hit(user, target, move, { ...cut, frac: 0.4, kb: 0.2, hitstop: 5, shake: 0.4, punch: 0.08 }) || 0 : 0;
    if (dealt) pbLmSparks(b, pbLmBody(target), PB_IV_STOPS.blade, 10, [1.6, 4.4]);
    b.sfx('og11ma_rend_slash', 0.6, user.x, 1.4);
    for (let i = 0; i < RISES; i++) {
      user.z = height + FAR * pbLmEaseOut((i + 1) / RISES);
      pbZrHold(user, 'SkyCut', i < 6 ? 1 : 2);
      if (i < 6) draws('up', i);
      else fade();
      yield;
    }
    // ... and comes down on it, its blade first.
    for (let i = 0; i < FALLS; i++) {
      user.z = height + FAR * (1 - ((i + 1) / FALLS) ** 2);
      pbZrHold(user, 'DropCleave', i < 2 ? 2 : 3);
      if (i > 1) draws('down', i - 2);
      fade();
      yield;
    }
    user.z = height;
    if (hasReached && pbLmCanHit(target) && pbLmDistance(user, target) < user.radius + target.radius + 30) {
      const got = b.hit(user, target, move, { ...cut, frac: 0.6, kb: 3.5, hitstop: 10, shake: 0.7, punch: 0.14 }) || 0;
      if (got) {
        pbLmSparks(b, pbLmBody(target), PB_IV_STOPS.blade, 16, [2, 5]);
        b.flash([255, 214, 230], 0.12, 4);
        b.sfx('slash', 1, target.x, 0.9);
      }
      dealt += got;
    }
    if (!dealt) b.miss(target, move);
    user.melee = false;
    for (let i = 0; i < 18; i++) {
      pbZrHold(user, 'DropCleave', i < 8 ? 4 : 5);
      fade();
      yield;
    }
    pbTfRest(user);
  } finally {
    visual.dead = true;
    Object.assign(user, { melee: false, ghost: false, z: height, freezeFrame: null, tilt: 0 });
  }
}

/* ----------------------------------------------------------------------------------------------------------- Giga Impact */

function* pbIvGigaImpact(b, user, target, move, helpers) {
  const k = user.scale, size = pbIvSize(user), GATHER = 44, SPENT = 34, VIOLET = [214, 70, 240], { glow, slam } = helpers; // prettier-ignore
  const middle = () => pbTfMiddle(user);
  yield* pbTfRush(b, user, target, move, helpers, {
    drawnWith: pbIvVisual,
    sounds: ['og11_jet', 'og11_wind_bed'],
    stagger: 18,
    gather: GATHER,
    stand: (i, { power }) => {
      if (i === 0) b.sfx('beam_charge', 0.8, user.x, 0.7);
      pbZrHold(user, 'BladeGuard', i < 30 ? 1 : 0);
      pbLmInflow(b, middle(), PB_IV_STOPS.violet, { near: 20, far: 52, shape: 'streak' });
      if (i % 6 < 3) pbMtRim(user, VIOLET);
      b.dimT = 0.3 * power;
    },
    rush: { speed: 9, ticks: 40, turn: 0.12, gap: 2 },
    fly: (i, { facing }) => {
      pbZrHold(user, 'FliesFlat', 1);
      if (i % 2 === 0) user.afterimage(VIOLET, 9);
      pbLmSparks(b, { x: middle().x - Math.cos(facing) * 10 * k, y: middle().y }, PB_IV_STOPS.violet, 2, [1, 3]);
      b.dimT = 0.3;
    },
    // the light whirls together round it as it stands, and before its head as it flies
    behind: (ctx, t, { swirl }, { power, isFlying }) => {
      const at = middle();
      glow(ctx, at.x, at.y, user.bodyH * 1.8 * power, VIOLET, 0.6);
      if (!isFlying) pbFxPieceAt(ctx, swirl.gather[Math.min(3, Math.floor((b.tick % 16) / 4))], at, size * (1 + 1.1 * power), { alpha: 0.4 + 0.6 * power, angle: -t * 0.12 });
    },
    over: (ctx, t, { swirl }, { power, isFlying, facing }) => {
      if (!isFlying) return;
      const at = middle(), nose = { x: at.x + Math.cos(facing) * 13 * k, y: at.y + Math.sin(facing) * 9 * k };
      glow(ctx, nose.x, nose.y, 26 * k * power, VIOLET, 0.6);
      pbFxPieceAt(ctx, swirl.gather[2 + (Math.floor(t / 2) % 2)], nose, size * 1.25 * power, { angle: -t * 0.4, alpha: power });
    },
    blow: { kb: 8, hitstop: 22, shake: 1.5, punch: 0.34, fx: 'dark', launch: 5 },
    strike: ({ facing }) => {
      pbIvBurst(b, 'blast.dome', pbIvUnder(target), { k: pbIvCovers(user, target, 90, 1.4), ticks: 5 });
      slam(b, target.x, target.y, 1.4, { ang: facing, sfx: false, ringCol: '#e08cf8' });
      pbLmBurst(b, target, { stops: PB_IV_STOPS.violet, count: 30, ring: 70 });
      b.decals.crater(target.x, target.y + 1, 14);
      b.flash([244, 206, 255], 0.3, 6);
      b.sfx('explosion', 1, target.x, 0.8);
      b.sfx('hit_heavy', 1, target.x, 0.8);
    },
    leave: (i) => pbZrHold(user, 'Descends', i < 5 ? 0 : 1),
    after: () => pbZrHold(user, 'LiesFlat', 0),
  });
  // It is spent, and cannot do a thing for a while (as the engine's).
  try {
    for (let i = 0; i < SPENT; i++) {
      pbZrHold(user, 'LiesFlat', i < 16 ? 0 : 1);
      if (i % 12 === 6) b.sfx('steam', 0.15, user.x, 1.3);
      yield;
    }
    pbTfRest(user);
  } finally {
    user.freezeFrame = null;
  }
}

/* --------------------------------------------------------------------------------------------------------- Thunder Punch */

function* pbIvThunderPunch(b, user, target, move, helpers) {
  const k = user.scale, size = pbIvSize(user);
  yield* pbMtCloseIn(b, user, target, move, helpers, {
    gather: 20,
    stand: (i) => {
      if (i === 0) b.sfx('elec_charge', 0.8, user.x);
      pbZrHold(user, 'PalmOut', i < 8 ? 0 : 1);
      pbLmInflow(b, pbIvTip(user), PB_PK_YELLOW.stops, { near: 10, far: 26 });
    },
    rush: (i) => pbGgPlay(user, 'LeanRun', i, 0, 7, 2, true),
    trail: PB_PK_YELLOW.light,
    draw: (ctx, t, fx, { power }) => {
      const fist = pbIvTip(user);
      helpers.glow(ctx, fist.x, fist.y, 22 * k * power, PB_PK_YELLOW.light, 0.75);
      // the star its bolts come out of, with one short of them, that jumps round its fist
      if (PB_IV_FX.ready) pbFxPieceAt(ctx, PB_IV_FX.bolt.stretch[0], fist, size * power, { angle: Math.floor(t / 3) * 2.3 });
    },
    *strike(land, { facing }) {
      for (let i = 0; i < 18; i++) {
        pbZrHold(user, 'PalmOut', i < 3 ? 1 : 2);
        if (i === 3) {
          const fist = pbIvTip(user);
          pbIvBurst(b, 'bolt.crackle', { x: fist.x + Math.cos(facing) * 12 * k, y: fist.y }, { from: 2, k: size * 1.6, ticks: 2, ...pbFxToward(facing) });
          // (as Mewtwo's, patch 54: the engine plays one of two versions, this is as strong as they are together)
          if (land({ frac: 1.05, kb: 4.4, hitstop: 11, shake: 0.85, punch: 0.18, fx: 'elec', status: { s: 'par', p: 0.16 } }) > 0) {
            pbIvStrikes(b, user, target, 'thin');
            pbLmSparks(b, pbLmBody(target), PB_PK_YELLOW.stops, 16);
            b.sfx('zap', 1, target.x);
            b.sfx('thunder', 0.5, target.x, 1.4);
          }
        }
        yield;
      }
    },
  });
}

/* ----------------------------------------------------------------------------------------------------------- Thunderbolt */

/** Lightning comes down on the target, `part` of the sheet's: a pillar of it, or a thin one. */
function pbIvStrikes(b, user, target, part) {
  pbIvBurst(b, `bolt.${part}`, pbIvUnder(target), { k: pbIvCovers(user, target, 60, 1.6), ticks: 3 });
}

/** The sheet's bolt from `from` to `to`: the star it comes out of, and its lightning, laid on again and again as far as that is. */
function pbIvDrawBolt(ctx, from, to, t, k) {
  if (!PB_IV_FX.ready) return;
  const STAR = 24, bolt = PB_IV_FX.bolt.stretch[3 + (Math.floor(t / 3) % 3)], size = k * 0.6;
  const body = { ...bolt, x: bolt.x + STAR, w: bolt.w - STAR };
  pbFxBeam(ctx, from, to, size, { start: { ...bolt, w: STAR }, body, bodyFrom: STAR - bolt.px - 1, sy: 1.2 });
}

function* pbIvThunderbolt(b, user, target, move, helpers) {
  yield* pbPkThunderbolt(b, user, target, move, helpers, {
    from: pbIvTip,
    bolt: pbIvDrawBolt,
    gathers: (f, i, ticks) => pbZrHold(f, 'LongThrust', i < ticks - 6 ? 0 : 1),
    fires: (f, i) => {
      pbZrHold(f, 'LongThrust', 2);
      if (i === 32 && pbLmCanHit(target)) pbIvStrikes(b, user, target, 'pillar');
    },
    rests: (f, i) => pbZrHold(f, 'LongThrust', i < 8 ? 2 : 0),
  });
}

/* --------------------------------------------------------------------------------------------------------------- Protect */

/** `pose`: its guard, two frames of it (Scolipede's in patch 102). */
function* pbIvProtect(b, user, target, move, helpers, pose = 'BladeGuard') {
  const RISES = 8, STANDS = user.protectHold ?? 70, FALLS = 9, { blockHit } = b, dome = { stage: 0, alpha: 0, flash: 0 }; // prettier-ignore
  const visual = pbIvVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, { shield }) => {
      if (user.hidden || dome.alpha <= 0) return;
      const k = Math.max((user.bodyH * 1.45) / 35, (user.radius * 3) / 38, 1.9 * pbIvSize(user));
      helpers.glow(ctx, user.x, user.y - user.z - user.bodyH * 0.5, user.bodyH * 1.1, [90, 170, 255], 0.35 + 0.4 * dome.flash);
      pbFxPieceAt(ctx, shield.dome[dome.stage], { x: user.x, y: user.y - user.z + 3 }, k * (1 + 0.06 * dome.flash), { alpha: dome.alpha * (0.62 + 0.3 * dome.flash), flip: Math.cos(user.ang) < 0 });
    },
  });
  // (outside the engine's own way of fighting a move has to stop the blows itself: the engine's rule)
  if (!b.fight12)
    b.blockHit = (by, struck, ...how) => {
      if (struck !== user || !user.protecting) return blockHit ? blockHit(by, struck, ...how) : false;
      user.protectHit = (user.protectHit || 0) + 1;
      pbLmSay(b, user, 'PROTECTED!', '#9ac8ff');
      return true;
    };
  try {
    b.sfx('withdraw', 0.7, user.x, 0.8);
    b.sfx('m8b_psy_form', 0.5, user.x, 1.2);
    user.protecting = true;
    let caught = user.protectHit || 0;
    for (let i = 0; i < RISES + STANDS && !(i >= RISES && user.protectEnd12); i++) {
      if (target !== user && pbLmCanHit(target)) user.face(pbLmAngle(user, target));
      pbZrHold(user, pose, i < 4 ? 0 : 1);
      // it flashes as it closes, and stands
      Object.assign(dome, { stage: i < 3 ? 0 : i < 6 ? 1 : 2, alpha: Math.min(1, (i + 1) / 4), flash: Math.max(i < RISES ? 1 - i / RISES : 0, dome.flash - 0.12) });
      if ((user.protectHit || 0) > caught) {
        caught = user.protectHit;
        const from = user.opp, way = pbLmAngle(user, from || target), at = pbLmBody(user);
        dome.flash = 1;
        pbLmSparks(b, { x: at.x + Math.cos(way) * user.bodyH * 0.6, y: at.y + Math.sin(way) * user.bodyH * 0.4 }, PB_IV_GUARD, 12);
        b.sfx('og11_gem_shot', 0.6, user.x, 0.8);
        b.sfx('clash', 0.4, user.x, 0.8);
        b.hitstopT = Math.max(b.hitstopT, 4);
        // (who struck it up close is thrown back)
        if (from && !from.fainted && pbLmDistance(user, from) < 60) Object.assign(from, { kvx: from.kvx + Math.cos(way) * 2.4, kvy: from.kvy + Math.sin(way) * 2.4 });
      }
      yield;
    }
    Object.assign(user, { protecting: false, protectEnd12: false });
    b.sfx('og11_glass_break', 0.4, user.x, 1.2);
    pbLmSparks(b, pbLmBody(user), PB_IV_GUARD, 14, [1, 3]);
    for (let i = 0; i < FALLS; i++) {
      Object.assign(dome, { stage: 3 + Math.floor(i / 3), alpha: 1 - i / (FALLS + 2), flash: 0 });
      yield;
    }
    dome.alpha = 0;
    pbTfRest(user);
    for (let i = 0; i < 6; i++) yield;
  } finally {
    visual.dead = true;
    if (!b.fight12) b.blockHit = blockHit;
    Object.assign(user, { protecting: false, protectEnd12: false, freezeFrame: null });
  }
}
const PB_IV_GUARD = [[0, [255, 255, 255], 1], [0.4, [130, 200, 255], 1], [1, [20, 90, 220], 0]]; // prettier-ignore
