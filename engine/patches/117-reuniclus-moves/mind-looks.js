// Engine patch 117-reuniclus-moves: Reuniclus's looks of the moves it does with its mind (what each shows: prelude.js). Each keeps its move's own rules:
// the reach, the damage, and what else the engine's version does.

/* ----------------------------------------------------------------------------------------------------------- Shadow Ball */

const PB_RC_NIGHT = [170, 50, 200];
/** Dark lightning, magenta at heart, as in Movie 14. */
const PB_RC_NIGHT_BOLTS = ['#2a0838', '#c83cc0', '#ffc8f0'];

/** Before its face, in the middle of its reach: where an orb of `radius` grows (state.k: 0..1). */
const pbRcBefore = (user, radius) => (state) => pbLmOrbAtMouth(user, state.facing, radius * state.k, false);
/** Both fists thrust out, and drawn in again. */
const pbRcThrusts = (user, i) => pbMtHold(user, 'TwinFists', i < 12 ? 4 + Math.min(2, Math.floor(i / 3)) : 7);

/** @param {number} [lowers]  how often it lowers the target's Sp. Def */
function* pbRcShadowBall(b, user, target, move, { glow }, lowers = 0) {
  const k = pbRcSize(user),
    radius = 11 * k;
  let flown = 0;
  yield* pbLmChargedOrb(b, user, target, move, glow, {
    from: pbRcBefore(user, radius),
    gather: 34,
    radius,
    speed: 6,
    stops: PB_CH_STOPS.ghost,
    follow: 18,
    hit: { frac: 1, kb: 3.2, hitstop: 13, shake: 0.9, punch: 0.2, fx: 'ghost', burst: false, impact: true },
    gatherSfx: [['ghost', 0.8, 0.8]],
    fireSfx: [['ghost', 0.7, 1.3], ['wave', 0.5, 0.8]],
    onGather: (i) => pbGgPlay(user, 'HoldsOrb', i, 0, 3, 5, true),
    hold: () => pbRcThrusts(user, 0),
    onFly(p) {
      if (flown++ < 18) pbRcThrusts(user, flown);
      pbLmInflow(b, p, PB_CH_STOPS.ghost, { near: 1, far: 7, life: 14, size: [1.6, 3.2] });
    },
    drawOrb(ctx, p, r, t, { flying }) {
      if (r < 0.6 || !PB_GV_FX.ready) return;
      // out of its hands into the ball
      if (!flying) pbRcFists(user).forEach((hand, n) => pbMtDrawBolt(ctx, hand, p, t, k * 0.8, n, true, PB_RC_NIGHT_BOLTS));
      glow(ctx, p.x, p.y, r * 2.8, PB_RC_NIGHT, 0.85);
      pbFxPieceAt(ctx, pbFxFrame(PB_GV_FX.shadow.ball, t, 4), p, r / 11, { angle: t * 0.12 });
      glow(ctx, p.x, p.y, r * 0.8, [255, 150, 220], 0.7);
      pbMtDrawCrackle(ctx, p, r * 1.7, t, k * 0.8, PB_RC_NIGHT_BOLTS);
    },
    onHit(dealt, at) {
      const wide = Math.max(target.bodyH, target.radius * 2);
      pbGvBurst(b, 'shadow.ball', at, { k: k * 1.1, ticks: 3, grow: 0.7 });
      pbLmBurst(b, target, { stops: PB_CH_STOPS.ghost, count: 26, ring: 54, flash: [96, 44, 170] });
      for (const [ring, life] of [[1.1, 14], [1.7, 20]]) b.fx.add({ x: at.x, y: at.y, life, size: 6, size1: ring * wide, stops: PB_CH_STOPS.ghost, shape: 'ring', width: 3 });
      b.sfx('ghost', 0.9, at.x, 0.7);
      if (lowers && target.hp > 0 && b.rng.chance(lowers)) pbLmStage(b, target, 'spd', -1, 'SP. DEF');
    },
  }); // prettier-ignore
  pbTfRest(user);
}
/** Solosis's and Duosion's: the engine gives them the Shadow Ball of Meowstic, which lowers Sp. Def one time in five. */
function* pbRcSmallShadowBall(b, user, target, move, helpers) {
  yield* pbRcShadowBall(b, user, target, move, helpers, 0.2);
}

/* --------------------------------------------------------------------------------------------------------------- Psybeam */

/** The stream's bands, each within the one before it: its colour, and how much of the stream it fills. */
const PB_RC_RAINBOW = [[[110, 228, 224], 1], [[255, 170, 220], 0.8], [[196, 170, 255], 0.58], [[255, 214, 190], 0.38], [[255, 253, 236], 0.2]]; // prettier-ignore

/** A star of light at `at`, its spikes long and short by turns, `r` far, others every 3 ticks. */
function pbRcDrawStar(ctx, { x, y }, r, t, alpha = 1) {
  if (r < 0.5 || alpha <= 0) return;
  const SPIKES = 14, draw = Math.floor(t / 3) * 29;
  ctx.save();
  ctx.globalAlpha *= alpha;
  for (const [colour, size] of [['#ffe27a', 1], ['#fff6c4', 0.74], ['#ffffff', 0.5]]) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    for (let n = 0; n < SPIKES * 2; n++) {
      const a = (n / SPIKES) * Math.PI, far = n % 2 ? 0.42 : n % 4 ? 0.7 : 0.8 + 0.4 * pbLmNoise(draw + n);
      ctx.lineTo(x + Math.cos(a) * r * size * far, y + Math.sin(a) * r * size * far);
    }
    ctx.fill();
  }
  ctx.restore();
} // prettier-ignore

/** The stream from `from` to `to`, `wide` across where it ends and a third of that where it starts, its bands waving as it runs. */
function pbRcDrawRainbow(ctx, from, to, wide, t, alpha) {
  const long = pbLmDistance(from, to), way = pbLmAngle(from, to), STEPS = Math.max(2, Math.ceil(long / 5));
  if (long < 2) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(from.x, from.y);
  ctx.rotate(way);
  PB_RC_RAINBOW.forEach(([colour, share], n) => {
    const edge = (s, side) => {
      const u = s / STEPS, wave = 1 + 0.16 * Math.sin(u * long * 0.09 - t * 0.55 + n * 1.3 + side);
      return [u * long, side * (wide / 2) * share * (0.34 + 0.66 * Math.min(1, (u * long) / (wide * 3))) * wave];
    };
    ctx.fillStyle = pbLmRgba(colour, n ? 0.92 : 0.7);
    ctx.beginPath();
    for (let s = 0; s <= STEPS; s++) ctx.lineTo(...edge(s, -1));
    ctx.arc(long, 0, (wide / 2) * share, -Math.PI / 2, Math.PI / 2);
    for (let s = STEPS; s >= 0; s--) ctx.lineTo(...edge(s, 1));
    ctx.fill();
  });
  ctx.restore();
} // prettier-ignore

const PB_RC_BEAM = {
  from: (user) => pbLmOrbAtMouth(user, user.ang, 4 * pbRcSize(user), false),
  gathers: (user, i) => pbGgPlay(user, 'Focuses', i, 0, 7, 4),
  fires: (user) => pbMtHold(user, 'OpensMind', Math.floor(user.b.tick / 6) % 2),
  drawn: {
    stops: PB_RC_STOPS.rainbow,
    drawOrb: (ctx, p, r, t, { user, beam }) => pbRcDrawStar(ctx, p, r * (beam > 0 ? 3 : 2.4), t, beam > 0 ? 1 : 0.9),
    drawBeam: (ctx, p, end, t, { user, beam }) => pbRcDrawRainbow(ctx, p, end, 22 * pbRcSize(user), t, beam),
  },
};
function* pbRcPsybeam(b, user, target, move, helpers) {
  yield* pbDxPsybeam(b, user, target, move, helpers, PB_RC_BEAM);
}
pbRcPsybeam.pbEngineBeam = true;

/* --------------------------------------------------------------------------------------------------------------- Psychic */

/** Its pose: it bends its mind on the target (0 to 2), its arms flung out holds it (3, 4), and brings them down (5); its outline shining. */
const PB_RC_GRIP = {
  poses(user, n) {
    pbMtHold(user, ...[['Focuses', 0], ['Focuses', 2], ['Focuses', 5], ['OpensMind', 0], ['OpensMind', 1], ['TwoArmSlam', 3]][n]);
    pbMtRim(user, [70, 170, 255]);
  },
}; // prettier-ignore
function* pbRcPsychic(b, user, target, move, helpers) {
  yield* pbMtPsychic(b, user, target, move, helpers, PB_RC_GRIP);
}

/* ----------------------------------------------------------------------------------------------------------- Focus Blast */

const PB_RC_GOLD = [255, 206, 70];

function* pbRcFocusBlast(b, user, target, move, { glow }) {
  const k = pbRcSize(user),
    radius = 13 * k,
    past = []; // (where the ball has just been)
  let flown = 0;
  yield* pbLmChargedOrb(b, user, target, move, glow, {
    from: pbRcBefore(user, radius),
    gather: 40,
    radius,
    speed: 7,
    stops: PB_GV_STOPS.gold,
    follow: 20,
    hit: { frac: 1, kb: 6, hitstop: 18, shake: 1.2, punch: 0.28, fx: 'rock', burst: false, impact: true },
    gatherSfx: [['beam_charge', 0.6, 0.8], ['whirl', 0.5, 0.8]],
    fireSfx: [['dbvc_fist_slam', 0.8, 1], ['fireball_launch', 0.8, 1]],
    onGather: (i) => pbGgPlay(user, 'LoadsFist', i, 0, 3, 9),
    hold: () => pbMtHold(user, 'RocketFist', 0),
    onFly(p) {
      flown++;
      if (flown < 20) pbMtHold(user, 'RocketFist', flown < 10 ? 1 : 2 + Math.min(2, Math.floor((flown - 10) / 4)));
      past.push({ x: p.x, y: p.y });
      if (past.length > 9) past.shift();
      pbLmInflow(b, p, PB_GV_STOPS.gold, { near: 1, far: 8, life: 14, size: [1.6, 3] });
    },
    drawOrb(ctx, p, r, t, { flying }) {
      if (r < 0.6 || !PB_RC_FX.ready) return;
      const ball = pbFxFrame(PB_RC_FX.ball.gold, t, 3), size = r / 14;
      if (flying) for (const n of [7, 5, 3, 1]) if (past[past.length - 1 - n]) pbFxPieceAt(ctx, ball, past[past.length - 1 - n], size * (1 - n * 0.09), { alpha: 0.55 - n * 0.06 });
      glow(ctx, p.x, p.y, r * 2.6, PB_RC_GOLD, 0.7);
      pbFxPieceAt(ctx, ball, p, size);
    },
    onHit(dealt, at) {
      const middle = pbLmBody(target), wide = Math.max(target.bodyH, target.radius * 2);
      b.sfx('explosion', 0.9, target.x, 0.95);
      b.flash([255, 240, 190], 0.25, 6);
      b.decals.crater(target.x, target.y + 1, 9 * k);
      pbStrikeBurst(b, middle.x, middle.y, Math.max(34 * k, wide * 0.8), PB_STRIKE.gold, { life: 16, spikes: 9 });
      pbLmBurst(b, target, { stops: PB_GV_STOPS.gold, count: 30, ring: 60, speed: [1.5, 4.5] });
      if (target.hp > 0 && b.rng.chance(0.1)) pbLmStage(b, target, 'spd', -1, 'SP. DEF');
    },
  }); // prettier-ignore
  pbTfRest(user);
}

/* --------------------------------------------------------------------------------------------------------------- Thunder */

/** Its lightning, paler than Pikachu's (PB_PK_YELLOW, patch 56, says what each is), as in the anime. */
const PB_RC_STORM = {
  rim: [226, 246, 110],
  light: [240, 250, 130],
  thread: ['#c8d820', '#f8ffa0', '#ffffff'],
  stops: PB_RC_STOPS.storm,
  ring: (b, at, k) => pbStrikeBurst(b, at.x, at.y, 34 * k, PB_STRIKE.blast, { life: 16, spikes: 10 }),
};

function* pbRcThunder(b, user, target, move, { glow }) {
  const GATHERS = 38, LOADS = 13, FIRES = 26, k = pbRcSize(user), rng = b.vrng, storm = { grown: 0, torn: -1, bolt: 0, power: 0, reach: 0 };
  const hits = pbMtThunderHits(b, user, target);
  let facing = pbLmAngle(user, target), dealt = 0, end = pbLmBody(target);
  const cloud = () => ({ x: user.x, y: user.y - user.z - user.bodyH * 1.5 - 26 * k });
  const from = () => {
    const [near, far] = pbRcFists(user);
    return user.anim === 'TwinFists' ? { x: (near.x + far.x) / 2, y: (near.y + far.y) / 2 } : pbLmBody(user);
  };
  const visual = pbRcVisual(b, {
    layer: 'top',
    draw(ctx, t, age, { storm: { cloud: clouds, bolt } }) {
      if (user.hidden) return;
      const at = cloud(), body = pbLmBody(user);
      if (storm.bolt > 0) {
        // it strikes down into its own body
        const piece = bolt[Math.floor(storm.bolt / 2) % 2], high = body.y - at.y;
        ctx.save();
        ctx.translate(at.x, at.y + high / 2);
        ctx.scale(1, high / piece.h / k);
        pbFxPieceAt(ctx, piece, { x: 0, y: 0 }, k);
        ctx.restore();
      }
      const n = storm.torn < 0 ? Math.min(4, Math.floor(storm.grown * 5)) : 5 + Math.min(3, Math.floor(storm.torn / 5));
      if (storm.grown > 0 && storm.torn < 20) pbFxPieceAt(ctx, clouds[n], at, k * 1.15, { alpha: storm.torn < 0 ? 1 : 1 - storm.torn / 24 });
      if (storm.power > 0.02) {
        glow(ctx, body.x, body.y, user.bodyH * 1.3 * storm.power, PB_RC_STORM.light, 0.75 * storm.power);
        pbPkDrawThreads(ctx, body, user.bodyH * 0.4, user.bodyH * (0.7 + 0.5 * storm.power), 5, t, k * 0.8, PB_RC_STORM);
      }
      if (storm.reach <= 0) return;
      // one broad pale stream, lightning along it
      const p = from(), to = { x: pbLmLerp(p.x, end.x, storm.reach), y: pbLmLerp(p.y, end.y, storm.reach) };
      ctx.save();
      ctx.lineCap = 'round';
      for (const [colour, width] of [['rgba(214,236,80,0.45)', 26], ['rgba(240,252,130,0.92)', 18], ['rgba(252,255,206,0.95)', 11], ['#ffffff', 4]]) {
        ctx.strokeStyle = colour;
        ctx.lineWidth = width * k * storm.power * (0.9 + 0.14 * Math.sin(t * 0.9));
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
      }
      ctx.restore();
      for (const seed of [1, 2, 3]) pbMtDrawBolt(ctx, p, to, t, k, seed, true, PB_RC_STORM.thread);
      glow(ctx, to.x, to.y, 26 * k * storm.power, PB_RC_STORM.light, 0.7);
    },
  });
  try {
    // A storm cloud gathers over it...
    b.sfx('elec_charge', 0.8, user.x, 0.7);
    b.sfx('thunder', 0.4, user.x, 0.5);
    for (let i = 0; i < GATHERS; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.2);
      storm.grown = pbLmChargeGrowth(i, GATHERS);
      pbGgPlay(user, 'CallsStorm', i, 0, 3, 8);
      if (i % 9 === 5) b.sfx('thunder', 0.15, user.x, 1.6);
      pbLmInflow(b, cloud(), PB_RC_STOPS.storm, { near: 12, far: 40 });
      b.dimT = 0.3 * Math.min(1, i / 16);
      yield;
    }
    // ...and strikes down into it. It takes it, blazing...
    b.sfx('zap', 1, user.x, 0.8);
    b.sfx('thunder', 0.9, user.x);
    b.flash([250, 255, 210], 0.3, 5);
    b.shakeAdd(0.4);
    for (let i = 0; i < LOADS; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.2);
      storm.bolt = Math.max(0, 9 - i);
      storm.power = pbLmEaseOut(Math.min(1, (i + 1) / 8));
      if (i === 9) storm.torn = 0;
      pbGgPlay(user, 'Crackles', i, 0, 4, 3);
      pbMtRim(user, PB_RC_STORM.rim);
      b.dimT = 0.35;
      yield;
    }
    // ...and throws it at the target (past it, if it misses).
    b.threat(user, target, 'beam');
    b.sfx('thunder', 1.1, user.x, 1.1);
    const aside = hits ? 0 : b.rng.sign() * (target.radius + 24);
    for (let i = 0; i < FIRES; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.1);
      pbMtHold(user, 'TwinFists', i < 2 ? 4 : i < 22 ? 5 + (Math.floor(i / 5) % 2) : 7);
      pbMtRim(user, PB_RC_STORM.rim);
      if (i < 4 || (hits && pbLmCanHit(target))) end = pbLmBody(target);
      if (i < 4 && aside) end = { x: end.x - Math.sin(facing) * aside + Math.cos(facing) * 40, y: end.y + Math.cos(facing) * aside * 0.7 + Math.sin(facing) * 40 };
      storm.reach = Math.min(1, (i + 1) / 4);
      storm.power = Math.min(1, (FIRES - i) / 6);
      storm.torn++;
      if (i === 4) {
        b.flash([250, 255, 210], 0.45, 7);
        b.shakeAdd(0.8);
        b.decals.scorch(end.x, end.y + (aside ? 0 : target.bodyH * 0.5), 10);
        if (hits && pbLmCanHit(target)) dealt = b.hit(user, target, move, { frac: 1, kb: 2, kbAng: facing, hitstop: 12, shake: 0.8, punch: 0.2, fx: 'elec', status: { s: 'par', p: 0.3 } }) || 0;
        if (dealt > 0) pbPkStrikes(b, target, 1.3, PB_RC_STORM);
        // whoever else stands there is caught by it
        for (const foe of pbLmFoesNear(b, user, target, end, 70))
          if (foe !== target && foe.z < 20) b.hit(user, foe, move, { frac: 0.3, kb: 1, kbAng: pbLmAngle(end, foe), hitstop: 4, fx: 'elec' });
        if (!dealt) {
          if (!hits) pbLmSay(b, target, 'MISSED!', '#c8c8c8');
          b.miss(target, move);
        }
      }
      if (i > 3 && i % 2) b.fx.add({ x: end.x + rng.range(-10, 10), y: end.y + rng.range(-10, 10), vx: rng.range(-2, 2), vy: rng.range(-2, 1), life: 12, size: 1.8, stops: PB_RC_STOPS.storm, shape: 'streak', stretch: 2.5, glow: 1 });
      b.dimT = 0.35;
      yield;
    }
    storm.power = storm.reach = 0;
    pbTfRest(user);
    for (let i = 0; i < 10; i++) yield;
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
} // prettier-ignore

/* ---------------------------------------------------------------------------------------------------------- Future Sight */

const PB_RC_SIGHT_LIGHT = [240, 140, 246];

/** The sheet's ring closes round the foe, points of light run in under it, meet, and burst as the blow falls. */
function pbRcOmen(b, strike, glow) {
  const CLOSES = 46, MEETS = 12, BURSTS = 12;
  const foe = () => b.fighters.find((f) => f && f.side === strike.side && pbLmCanHit(f));
  pbRcVisual(b, {
    layer: 'top',
    owner: 'arena',
    update: () => b.tick > strike.at + BURSTS || (strike.done && b.tick < strike.at),
    draw(ctx, t, age, { sight }) {
      const f = foe(), left = strike.at - b.tick;
      if (!f || f.hidden || left > CLOSES) return;
      const at = pbLmBody(f), k = Math.max(0.6, (Math.max(f.bodyH, f.radius * 2) * 1.5) / 67);
      glow(ctx, at.x, at.y, 40 * k, PB_RC_SIGHT_LIGHT, 0.5 * Math.min(1, (CLOSES - left) / 12));
      if (left <= 0) return pbFxPieceAt(ctx, sight.burst[Math.min(2, Math.floor((-left / BURSTS) * 3))], at, k * (1.1 - left * 0.02), { alpha: 1 + left / (BURSTS * 2) });
      const u = Math.min(1, (CLOSES - left) / (CLOSES - MEETS)); // (the ring is shut when the points meet)
      pbFxPieceAt(ctx, sight.ring[0], at, k * (1.9 - 0.9 * pbLmEaseOut(u)), { angle: t * 0.05, alpha: Math.min(1, u * 4) });
      if (left > MEETS) pbFxPieceAt(ctx, sight.points[0], at, k * (1.3 - 0.5 * u), { angle: -t * 0.07, alpha: Math.max(0, u * 2 - 1) });
      else pbFxPieceAt(ctx, sight.meet[left > MEETS / 2 ? 0 : 1], at, k);
    },
  });
} // prettier-ignore

const PB_RC_SIGHT = {
  visual: pbRcVisual,
  sees: (user, i) => (i < 40 ? pbGgPlay(user, 'Trance', i, 0, 7, 5) : pbGgPlay(user, 'OpensMind', i, 0, 1, 6, true)),
  stops: PB_MT_STOPS.pink,
  light: () => PB_RC_SIGHT_LIGHT,
  draw: (ctx, { sight }, at, k, open, t) =>
    pbFxPieceAt(ctx, sight.ring[0], at, k * 0.6 * Math.min(1.15, open), { angle: t * 0.05, alpha: Math.min(1, open * 3) }),
  omen: pbRcOmen,
};
function* pbRcFutureSight(b, user, target, move, helpers) {
  yield* pbAbFutureSight(b, user, target, move, helpers, PB_RC_SIGHT);
}

/* ------------------------------------------------------------------------------------------------- Light Screen, Reflect */

const pbRcGuards = (user, i) => pbMtHold(user, 'GuardsUp', i < 8 ? 0 : 1);

function* pbRcLightScreen(b, user, target, move, helpers) {
  yield* pbEvReflect(b, user, target, move, helpers, { ...PB_GV_LIGHT_SCREEN, poses: pbRcGuards });
}
function* pbRcReflect(b, user, target, move, helpers) {
  yield* pbEvReflect(b, user, target, move, helpers, { ...PB_GV_REFLECT, poses: pbRcGuards });
}

// (what the 2.5D view draws of these itself is something else: another ball, a storm over the target, no pane)
for (const look of [pbRcShadowBall, pbRcSmallShadowBall, pbRcFocusBlast, pbRcPsybeam, pbRcThunder, pbRcFutureSight, pbRcLightScreen, pbRcReflect]) look.drawnFlat = true; // prettier-ignore
