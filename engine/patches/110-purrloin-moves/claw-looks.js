// Engine patch 110-purrloin-moves: what Purrloin strikes with its claws and its paws (what each shows: prelude.js). Each keeps its move's
// own rules: the reach, the damage, how often it is a critical hit, when it fails, and the clash of two who rush at each other.

/** Three streaks of light its claws leave behind it at `at` as it goes the way `way` points, `long` long. */
function pbPlDrawStreaks(ctx, at, way, long, thick, alpha) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= Math.min(1, alpha);
  ctx.translate(at.x, at.y);
  ctx.rotate(way);
  for (const [colour, share] of [
    ['rgba(172, 36, 206, 0.55)', 1.9],
    ['#f86cf6', 1],
    ['#ffe6ff', 0.4],
  ]) {
    ctx.fillStyle = colour;
    for (const n of [-1, 0, 1]) {
      const y = n * thick * 2.4, half = (thick * share) / 2, tip = -long * (1 - 0.2 * Math.abs(n)); // prettier-ignore
      ctx.beginPath();
      ctx.moveTo(tip, y * 0.7);
      ctx.quadraticCurveTo(tip * 0.4, y * 1.15 - half, 0, y - half);
      ctx.lineTo(0, y + half);
      ctx.quadraticCurveTo(tip * 0.4, y * 1.15 + half, tip, y * 0.7);
      ctx.fill();
    }
  }
  ctx.restore();
}

/* ----------------------------------------------------------------------------------------------------------- Night Slash */

function* pbPlNightSlash(b, user, target, move, helpers) {
  const size = pbPlSize(user);
  yield* pbMtCloseIn(b, user, target, move, helpers, {
    gather: 16,
    stand: (i) => {
      if (i === 0) b.sfx('ghost', 0.5, user.x, 1.6);
      if (i === 10) b.sfx('claw', 0.5, user.x, 1.3);
      pbZrHold(user, 'Stalks', Math.min(3, Math.floor(i / 4)));
      pbLmInflow(b, pbPlPaw(user), PB_PL_STOPS.night, { near: 8, far: 22 });
      pbGgNight(b, 0.02 * i);
    },
    rush: (i) => {
      pbPlRuns(user, i);
      pbGgNight(b, 0.34);
    },
    trail: [214, 80, 236],
    draw: (ctx, t, fx, { power, facing }) => {
      const isRunning = user.anim === 'Sprints', at = isRunning ? pbTfMiddle(user) : pbPlPaw(user); // prettier-ignore
      helpers.glow(ctx, at.x, at.y, 18 * size * power, [248, 108, 246], 0.6);
      if (isRunning) pbPlDrawStreaks(ctx, at, facing, 34 * size, 2 * size, 0.95);
    },
    *strike(land, { facing }) {
      for (let i = 0; i < 22; i++) {
        pbZrHold(user, 'TurnClaw', i < 2 ? 2 : i < 8 ? 3 : i < 13 ? 4 : i < 18 ? 5 : 6);
        if (i === 3 && land({ frac: 1, kb: 2.8, hitstop: 12, shake: 0.7, punch: 0.14, fx: 'dark', burst: false, impact: true, highCrit: true }) > 0) {
          const at = pbLmBody(target);
          pbPlBurst(b, 'claw.night', at, { k: pbPlCovers(user, target, 27), ticks: 8, grow: 0.35, flip: Math.cos(facing) < 0 });
          pbLmSparks(b, at, PB_PL_STOPS.night, 16, [1.6, 4.6]);
          b.decals.claw(target.x, target.y + 2, facing + Math.PI / 2, 14);
          b.sfx('slash', 1, target.x, 0.8);
        }
        pbGgNight(b, 0.34 * (1 - i / 22));
        yield;
      }
      pbTfRest(user);
    },
  });
} // prettier-ignore

/* ----------------------------------------------------------------------------------------------------------- Shadow Claw */

function* pbPlShadowClaw(b, user, target, move, helpers) {
  const size = pbPlSize(user);
  yield* pbMtCloseIn(b, user, target, move, helpers, {
    gather: 18,
    stand: (i) => {
      if (i === 0) b.sfx('ghost', 0.7, user.x, 0.8);
      pbZrHold(user, 'Sneaks', Math.min(3, Math.floor(i / 5)));
      pbLmInflow(b, pbPlPaw(user), PB_PL_STOPS.shade, { near: 9, far: 24 });
      pbGgNight(b, 0.02 * i);
    },
    rush: (i) => {
      pbPlRuns(user, i);
      pbGgWisps(b, user.x, user.y, 8 * size, 1);
    },
    trail: [120, 60, 220],
    draw: (ctx, t, fx, { power }) => {
      const at = user.anim === 'Sprints' ? pbTfMiddle(user) : pbPlPaw(user);
      helpers.glow(ctx, at.x, at.y, 20 * size * power, [140, 70, 250], 0.7);
    },
    // one paw, and the other
    *strike(land, { facing }) {
      for (let i = 0; i < 28; i++) {
        pbZrHold(user, 'ShadeClaw', i < 2 ? 1 : i < 8 ? 2 : i < 11 ? 3 : i < 14 ? 4 : i < 20 ? 5 : i < 24 ? 6 : 7);
        const isLast = i === 15;
        if (i === 3 || isLast) {
          b.sfx('vr44b_swish', 0.8, user.x, isLast ? 0.8 : 1);
          const dealt = land({ frac: 0.5, kb: isLast ? 4.6 : 0.4, hitstop: isLast ? 13 : 5, shake: isLast ? 0.9 : 0.4, punch: isLast ? 0.22 : 0.08, fx: 'ghost', burst: false, impact: isLast, highCrit: true });
          if (dealt > 0) {
            pbGgRakes(b, pbLmBody(target), facing, Math.max(24 * size, target.bodyH * 0.8), isLast);
            pbLmSparks(b, pbLmBody(target), PB_PL_STOPS.shade, isLast ? 14 : 8, [1.6, 4.4]);
            b.sfx(isLast ? 'vr44b_claw_big' : 'vr44b_claw_hit', 1, target.x, 0.9);
          }
        }
        yield;
      }
      pbTfRest(user);
    },
  });
} // prettier-ignore

/* ----------------------------------------------------------------------------------------------------------- Fury Swipes */

/** What Zoroark's Fury Swipes (patch 93) looks like when Purrloin does it: PB_ZR_SWIPES says what each does. White rakes, as in episode 742. */
const PB_PL_SWIPES = {
  lies: (user, i) => pbZrHold(user, 'Stalks', Math.min(3, Math.floor(i / 3))),
  dashes: pbPlDarts,
  stands: (user, i) => pbZrHold(user, 'PawSwipe', i < 2 ? 2 : 3),
  dives: (user, part) => pbZrHold(user, 'HighRake', [1, 2, 3, 4, 5][part]),
  claws: (n) => PB_PL_FX.ready && PB_PL_FX.claw.white[n % 2],
  stops: PB_PL_STOPS.light,
  trail: [200, 160, 255],
  ring: '#ffffff',
};
function* pbPlFurySwipes(b, user, target, move, helpers) {
  yield* pbZrFurySwipes(b, user, target, move, helpers, PB_PL_SWIPES);
}

/* -------------------------------------------------------------------------------------------------------------- Fake Out */

/** When it came out, as the engine's Fake Out reckons it: the move works once, within 5 s of that. */
const pbPlCameOut = (b, f) => {
  const side = b.teams?.[f.side];
  return f.out11 ?? f.out14 ?? (side?.active === f ? side.enteredAt : null) ?? b.fightStart ?? 0;
};

function* pbPlFakeOut(b, user, target, move, { plain }) {
  const cameOut = pbPlCameOut(b, user), size = pbEffectScale(user.spec, {}), hands = { at: null, part: 'claps', frame: 0, apart: 0, alpha: 0 }; // prettier-ignore
  if (user.fakeOutAtNM === cameOut || b.tick - cameOut >= 300) return yield* plain(); // (it fails)
  Object.assign(user, { fakeOutAtNM: cameOut, fakeOut11: true });
  const side = Math.sign(user.x - target.x) || 1;
  const visual = pbPlVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, { hand }) => {
      if (!hands.at) return;
      const k = pbPlCovers(user, target, 72, 1.5);
      for (const n of [-1, 1])
        pbFxPieceAt(ctx, hand.claps[hands.frame], { x: hands.at.x + n * hands.apart, y: hands.at.y }, k, { flip: n < 0, alpha: hands.alpha, angle: n * 0.012 * hands.apart });
    },
  });
  const face = () => {
    const { x, y } = pbLmBody(target);
    return { x, y: y - target.bodyH * 0.15 };
  };
  try {
    // It darts up to the foe...
    b.sfx('dash', 0.5, user.x, 1.3);
    for (let i = 0; i < 14; i++) {
      const to = { x: target.x + side * ((target.radius + user.radius) * 1.45 + 6), y: target.y + 4 }, far = pbLmDistance(user, to); // prettier-ignore
      if (far < 3) break;
      pbLmStep(b, user, Math.atan2(to.y - user.y, to.x - user.x), Math.min(far, 9));
      user.face(pbLmAngle(user, target));
      pbPlRuns(user, i);
      if (i % 2 === 0) user.afterimage([244, 130, 214], 8);
      yield;
    }
    // ... two great hands open round it...
    b.sfx('og11_dark_whoosh', 0.35, user.x, 1.4);
    for (let i = 0; i < 11; i++) {
      user.face(pbLmAngle(user, target));
      pbZrHold(user, 'HandsOut', Math.floor(i / 3.7));
      if (pbLmCanHit(target)) hands.at = face();
      const u = Math.min(1, (i + 1) / 8);
      Object.assign(hands, { frame: i < 6 ? 1 : 0, apart: (16 + 18 * u) * size, alpha: Math.min(1, (i + 1) / 4) });
      yield;
    }
    // ... and clap.
    for (let i = 0; i < 3; i++) {
      pbZrHold(user, 'HandsOut', 3);
      Object.assign(hands, { frame: i + 1, apart: 34 * size * (1 - (i + 1) / 3) ** 0.7 });
      yield;
    }
    const at = hands.at || face();
    hands.at = null;
    pbZrHold(user, 'HandsOut', 4);
    if (pbLmCanHit(target) && pbLmDistance(user, target) < (user.radius + target.radius) * 1.45 + 30) {
      if (target.action && !target.frozen) b.abort(target);
      b.hit(user, target, move, { frac: 1, kb: 1.2, kbAng: pbLmAngle(user, target), hitstop: 9, shake: 0.5, punch: 0.14, fx: 'spark', impact: false, burst: false });
      pbPlBurst(b, 'hand.shock', at, { k: pbPlCovers(user, target, 60, 1.6), ticks: 5, grow: 0.15, flip: side > 0 });
      pbLmSparks(b, at, PB_PL_STOPS.pink, 16, [1.8, 5]);
      b.sfx('og11_clap', 1, target.x, 0.95);
      b.sfx('st27pc2_clap', 0.8, target.x, 0.9);
      b.flash([255, 220, 244], 0.12, 3);
      if (!target.fainted) {
        target.stagger = Math.max(target.stagger, 40);
        const { x, y } = pbLmBody(target);
        b.text(x - side * (target.radius + 22), y + 4, 'FLINCHED!', { kind: 'status', color: '#ffffff', life: 44 });
      }
    } else b.miss(target, move);
    // It skips back, and giggles.
    for (let i = 0; i < 10; i++) {
      pbZrHold(user, 'HandsOut', i < 5 ? 4 : 5);
      yield;
    }
    for (let i = 0; i < 15; i++) {
      pbZrHold(user, 'Springs', Math.min(4, Math.floor(i / 3)));
      pbLmStep(b, user, side > 0 ? 0 : Math.PI, 2.2 * (1 - i / 15));
      yield;
    }
    for (let i = 0; i < 12; i++) {
      pbZrHold(user, 'Giggles', Math.min(5, Math.floor(i / 3)));
      yield;
    }
    pbTfRest(user);
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
} // prettier-ignore

/* ---------------------------------------------------------------------------------------------------------- Sucker Punch */

function* pbPlSuckerPunch(b, user, target, move, { plain }) {
  const { hp } = target;
  let hasFlashed = false;
  // (before the engine has it strike, `plays` 0, it crouches and fades; then it strikes, 1, and springs back, 2)
  yield* pbTfActed(user, plain, ({ i, plays, since }) => {
    if (!plays) pbZrHold(user, 'Sneaks', i < 3 ? 1 : 2);
    else if (plays === 1) pbZrHold(user, 'JabClaw', since < 2 ? 0 : since < 9 ? 1 : 2);
    else if (plays === 2) pbZrHold(user, 'LeapsOff', Math.min(7, 2 + Math.floor(since / 2)));
    else pbZrHold(user, 'Giggles', Math.min(5, Math.floor(since / 2)));
    if (target.hp >= hp || hasFlashed) return;
    hasFlashed = true;
    const paw = pbPlPaw(user);
    pbPlBurst(b, 'spark.paw', paw, { k: pbPlSize(user) * 1.5, ticks: 6, grow: 0.3, flip: Math.cos(user.ang) < 0 });
  }, true);
} // prettier-ignore
pbPlSuckerPunch.pbOwnSize = false; // (the engine's playing)
