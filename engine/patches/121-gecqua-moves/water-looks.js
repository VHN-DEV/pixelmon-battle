// Engine patch 121-gecqua-moves: what Gecqua does with its water (what each shows: prelude.js). Each keeps its move's own rules: the reach, the
// damage and how often it strikes, the trap, the rest it needs after.

/* ----------------------------------------------------------------------------------------------------------- Water Pulse */

/** Its springy ball at (x, y), `r` large: flat by `flat` (0..1) as it meets the ground, drawn out as it leaps up again (below 0). */
function pbGqDrawBall(ctx, fx, x, y, r, flat = 0) {
  if (r < 0.6) return;
  ctx.save();
  ctx.translate(x, y + r * flat * 0.5);
  ctx.scale(1 + 0.45 * flat, 1 - 0.45 * flat);
  for (const [colour, size, up] of [['#1478d2', 0.96, 0], ['#3cb0f2', 0.78, 0.1], ['#8fe0ff', 0.42, 0.3]]) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(-r * up * 0.6, -r * up, r * size, 0, Math.PI * 2);
    ctx.fill();
  }
  pbFxPieceAt(ctx, fx.ball.big[0], { x: 0, y: 0 }, (r * 2) / fx.ball.big[0].w);
  ctx.restore();
} // prettier-ignore

function* pbGqWaterPulse(b, user, target, move, { glow }) {
  const k = pbGqSize(user), RADIUS = 9 * k, SPEED = 4.6, STRIDE = 46, HIGH = 20 * k;
  const flight = { ticks: 0, from: null, bounces: 0 };
  /** How far it has come, in bounces; it leaves in the middle of one, flung over Gecqua's head. */
  const bounced = () => 0.5 + (flight.ticks * SPEED) / STRIDE;
  const groundAt = (p) => {
    const long = Math.abs(target.x - flight.from.x), u = long > 1 ? Math.min(1, Math.abs(p.x - flight.from.x) / long) : 1;
    return pbLmLerp(user.y, target.y, u);
  };
  yield* pbLmChargedOrb(b, user, target, move, glow, {
    from: () => user.pt('rh'), // (the end of its tail)
    gather: 26,
    radius: RADIUS,
    speed: SPEED,
    stops: PB_BL_STOPS.water,
    pose: ['Charge'],
    gatherSfx: [['rb9_water_charge', 0.8, 1.2]],
    fireSfx: [['rb9_water_whoomp', 1, 1.2]],
    follow: 18,
    onGather: (i) => pbMtHold(user, 'GqFlick', Math.min(2, Math.floor(i / 9))),
    hold: () => pbMtHold(user, 'GqFlick', 3),
    drawOrb: (ctx, p, r, t, { flying }) => {
      if (!PB_GQ_FX.ready) return;
      if (!flying) return pbGqDrawBall(ctx, PB_GQ_FX, p.x, p.y, r, 0.12 * Math.sin(t * 0.5));
      // it bounces along the ground, and off it the last time straight into the target
      const turn = bounced() % 1, high = Math.sin(Math.PI * turn), near = Math.max(0, 1 - pbLmDistance(p, pbLmBody(target)) / STRIDE);
      const ground = groundAt(p), y = pbLmLerp(ground - r - HIGH * high, p.y, near), touch = Math.max(0, 1 - Math.min(turn, 1 - turn) * 9) * (1 - near);
      ctx.fillStyle = `rgba(10,30,70,${0.3 - 0.15 * high})`;
      ctx.beginPath();
      ctx.ellipse(p.x, ground, r * (0.9 - 0.3 * high), r * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();
      glow(ctx, p.x, y, r * 2, PB_BL_LIGHT, 0.35);
      pbGqDrawBall(ctx, PB_GQ_FX, p.x, y, r, touch - 0.25 * (1 - touch) * (1 - high));
    },
    onFly(p) {
      flight.from ||= { ...p };
      flight.ticks++;
      if (flight.ticks < 18) pbMtHold(user, 'GqFlick', Math.min(8, 3 + Math.floor(flight.ticks / 3)));
      if (Math.floor(bounced()) === flight.bounces) return;
      flight.bounces++;
      const at = { x: p.x, y: groundAt(p) };
      pbGqRipple(b, at, k * 0.6);
      pbBlDrops(b, at, 5, { speed: [0.6, 1.8], rise: 1.4 });
      b.wet(at.x, at.y, 5 * k);
      b.sfx('splash', 0.35, p.x, 1.5 + 0.1 * flight.bounces);
    },
    hit: { frac: 1, kb: 3, hitstop: 11, shake: 0.7, punch: 0.1, launch: 1.8, flinch: 0.2, fx: 'water' },
    onHit() {
      pbGqStrikes(b, target);
      // the pulse: rings running out one after another
      const at = pbLmBody(target), full = Math.max(0.9, target.bodyH / 40), EACH = 24;
      pbGqVisual(b, {
        layer: 'top',
        owner: 'arena',
        life: EACH + 14,
        draw: (ctx, t, age, { burst: { ring } }) => {
          for (const since of [age, age - 7, age - 14]) if (since >= 0 && since < EACH) pbFxPieceAt(ctx, pbFxOnce(ring, since / EACH), at, full * (0.4 + (1.2 * since) / EACH));
        },
      });
      b.sfx('rb9_water_hit', 0.9, target.x, 1.1);
    },
  });
} // prettier-ignore

/* ------------------------------------------------------------------------------------------------- Water Gun, Hydro Pump */

/**
 * A jet out of its mouth, `half` wide each way: what pbBlShoots (patch 59) is given of it. (The water is Blastoise's: the sheet's own jet, dark
 * stripes on light ones, looks like a rope beside it.)
 */
const pbGqJetting = (user, half, winds) => ({
  from: () => user.pt('head'),
  orb: { colors: PB_BL_ORB, radius: 1.6 * half },
  width: 3 * half,
  stops: PB_BL_STOPS.water,
  pose: ['GqInhale'],
  hold: () => {},
  drawOrb: (ctx, p, r, t, { fired }) => {
    if (r > 0.5) pbWaterOrb(ctx, p.x, p.y, r * (fired ? 0.8 : 1), PB_BL_WATER, 1, t, 0.6);
  },
  drawBeam: (ctx, p, end, t, { tail }) => {
    pbBlDrawJet(ctx, p, end, half * (1 - 0.6 * tail), t, winds);
    if (!tail && PB_GQ_FX.ready)
      pbFxPieceAt(ctx, pbFxFrame(PB_GQ_FX.great.head, t, 3), end, (half * 4.2) / 50, pbFxToward(pbLmAngle(p, end)));
  },
});

function* pbGqWaterGun(b, user, target, move, helpers) {
  const k = pbGqSize(user);
  yield* pbBlShoots(b, user, target, move, helpers, {
    ...pbGqJetting(user, 2.6 * k, false),
    gather: 14,
    fire: 34,
    gatherSfx: [['water_charge', 0.5, 1.4]],
    fireSfx: [['ap28ma_wg_fire', 0.95, 1.2], ['ap28ma_wg_jet', 0.7, 1.2]],
    hit: { frac: 0.56, kb: 1.4, hitstop: 8, shake: 0.5, punch: 0.12, fx: 'water' },
    again: { count: 2, every: 8, hit: { frac: 0.22, kb: 0.55, hitstop: 2, shake: 0.15, fx: 'water' } },
    onGather: (i) => pbMtHold(user, 'GqInhale', Math.min(3, Math.floor(i / 4))),
    strikes: (state, isFirst) => (isFirst ? pbGqStrikes(b, target, 0.8) : pbGqBurst(b, 'burst.foam', state.end, { from: 1, k: k * 0.5, ticks: 3 })),
    onFire: (i, { ang, end, tail, len }) => {
      pbMtHold(user, 'GqSpout', Math.floor(i / 3) % 3);
      if (!tail && len > 10) pbBlDrops(b, end, 1, { way: ang + Math.PI, speed: [1.2, 3], spread: 1.1 });
    },
  });
} // prettier-ignore

function* pbGqHydroPump(b, user, target, move, helpers) {
  const k = pbGqSize(user),
    HIGH = 46 * k,
    RISES = 22;
  /** It hangs up there, whatever would pull it down. */
  const hangs = (z) => Object.assign(user, { z, vz: 0 });
  try {
    yield* pbBlShoots(b, user, target, move, helpers, {
      ...pbGqJetting(user, 4.2 * k, true),
      gather: RISES,
      fire: 54,
      fireSfx: [
        ['m8_pump_burst', 1, 1.1],
        ['rb9_hydro_blast', 0.5, 1.1],
      ],
      hit: { frac: 0.62, kb: 1.8, hitstop: 12, shake: 1.1, punch: 0.26, fx: 'water' },
      again: { count: 4, every: 7, hit: { frac: 0.1, kb: 1.8, hitstop: 2, shake: 0.25, fx: 'water' } },
      onGather: (i) => {
        // down into a crouch, off the ground with a splash, and head down up there
        pbMtHold(user, i < 8 ? 'GqInhale' : 'GqDown', i < 8 ? Math.floor(i / 2) : i < 14 ? 0 : 1);
        if (i === 7) {
          pbGqSplashes(b, user);
          b.sfx('water_charge', 0.8, user.x, 1.1);
        }
        if (i > 7) hangs(HIGH * pbLmEaseOut((i - 7) / (RISES - 8)));
      },
      strikes(state, isFirst) {
        if (isFirst) return pbGqStrikes(b, target, 1.3);
        pbGqBurst(b, 'burst.foam', state.end, { from: 1, k: k * 0.8, ticks: 3, grow: 0.3 });
        b.sfx('splash', 0.4, target.x, 1.1);
      },
      onFire(i, { ang, end, tail, len }) {
        pbMtHold(user, 'GqDown', Math.floor(i / 4) % 3);
        hangs(pbLmLerp(user.z, HIGH + 4 * k * Math.sin(i * 0.25), 0.4)); // (borne up by its jet)
        b.shakeAdd(0.05);
        if (!tail && len > 10) pbBlDrops(b, end, 2, { way: ang + Math.PI, speed: [1.4, 3.6], spread: 1.1 });
        if (i === 46) b.sfx('m8_pump_end', 0.7, user.x);
      },
    });
  } finally {
    user.vz = 0;
  }
}

/* ---------------------------------------------------------------------------------------------------------- Hydro Cannon */

/** The colours of the sheet's Final Smash, as pbWaterStream (patch 35) takes them: the edge first. */
const PB_GQ_GREAT = ['#0a5fd0', '#12a4f6', '#46dcff', '#b4f6ff', '#ffffff'];

function* pbGqHydroCannon(b, user, target, move, helpers) {
  const k = pbGqSize(user),
    GATHER = 56,
    size = k * 0.95,
    RADIUS = 14 * size;
  const hits = yield* pbBlShoots(b, user, target, move, helpers, {
    from: ({ facing, orb, fired }) => pbLmOrbAtMouth(user, facing, RADIUS * (fired ? 0.8 : orb), false),
    gather: GATHER,
    fire: 54,
    orb: { colors: PB_BL_ORB, radius: RADIUS },
    width: 14 * size,
    stops: PB_BL_STOPS.water,
    pose: ['GqInhale'],
    gatherSfx: [['m8_pump_charge', 0.8, 1]],
    fireSfx: [
      ['rb9_hydro_blast', 1, 0.9],
      ['explosion', 0.4, 1.3],
    ],
    hit: { frac: 0.6, kb: 3.4, hitstop: 13, shake: 1.2, punch: 0.28, fx: 'water' },
    again: { count: 4, every: 7, hit: { frac: 0.1, kb: 2, hitstop: 2, shake: 0.35, fx: 'water' } },
    hold: () => {},
    onGather(i, { orb }) {
      pbMtHold(user, i < 44 ? 'GqInhale' : 'GqSpout', i < 44 ? Math.min(3, Math.floor(i / 5)) : 0);
      if (i % 14 === 6) pbGqRipple(b, user, k * 0.7);
      b.dimT = Math.max(b.dimT || 0, 0.25 * orb);
      b.shakeAdd(0.015 * orb);
    },
    drawOrb: (ctx, p, r, t, { fired }) => {
      if (r > 0.5 && !fired && PB_GQ_FX.ready) pbFxPieceAt(ctx, pbFxFrame(PB_GQ_FX.great.ball, t, 3), p, r / 14);
    },
    drawBeam: (ctx, p, end, t, { tail }) => {
      if (!PB_GQ_FX.ready) return;
      // the sheet's ball at its mouth and foam at the tip; between them its beam, as thick as the move is strong
      const { ball, head } = PB_GQ_FX.great,
        way = pbFxToward(pbLmAngle(p, end)),
        half = 8.5 * size * (1 - 0.7 * tail);
      const middle = { x: (p.x + end.x) / 2, y: (p.y + end.y) / 2 };
      pbWaterStream(ctx, [p, middle, end], (u) => half * (0.75 + 0.25 * Math.min(1, u * 4)), PB_GQ_GREAT, 1, t);
      pbFxPieceAt(ctx, pbFxFrame(head, t, 3), end, size * (1 - 0.4 * tail), way);
      if (!tail) pbFxPieceAt(ctx, pbFxFrame(ball, t, 3), p, size, way);
    },
    onFire(i, { ang, end, tail, len }) {
      pbMtHold(user, 'GqSpout', Math.floor(i / 3) % 3);
      if (i === 0) {
        b.flash([215, 240, 255], 0.2, 5);
        b.punch(0.2);
      }
      if (i < 26) pbLmStep(b, user, ang + Math.PI, 2.2 * 0.93 ** i);
      b.shakeAdd(0.09);
      if (tail || len < 10) return;
      pbBlDrops(b, end, 3, { way: ang + Math.PI, speed: [1.6, 4.4], spread: 1.2, size: [1.4, 3] });
      if (i % 3 === 0) b.wet(user.x, user.y + 1, 5 * k);
    },
    strikes(state, isFirst) {
      if (isFirst) {
        pbGqStrikes(b, target, 1.5);
        b.sfx('rb9_water_crash', 1, target.x, 0.9);
        return;
      }
      pbGqBurst(b, 'burst.foam', state.end, { from: 1, k, ticks: 3, grow: 0.3 });
      b.sfx('splash', 0.5, target.x, 0.9);
    },
  });
  if (!hits || user.fainted) return;
  user.recoverUntil = b.tick + 80;
  pbLmRecharge(b, user, 100);
  for (let i = 0; i < 70; i++) yield;
}
pbGqWaterGun.pbEngineBeam = pbGqHydroPump.pbEngineBeam = pbGqHydroCannon.pbEngineBeam = true;

/* ------------------------------------------------------------------------------------------------------------- Whirlpool */

function* pbGqWhirlpool(b, user, target, move) {
  const k = pbGqSize(user), GATHER = 24, FLIES = 18, HOLDS = 34, PARTS = 14, TALL = 82;
  const whirl = { at: null, size: 0, parts: 0 }; // (parts: ticks since it began to come apart)
  /** The whirl, `alpha` of it: behind and before who stands in it. */
  const draw = (alpha) => (ctx, t, age, { whirl: { winds } }) => {
    if (!whirl.at || whirl.size < 0.05) return;
    const piece = whirl.parts ? winds[whirl.parts < PARTS / 2 ? 5 : 6] : winds[whirl.grown < 0.35 ? 0 : whirl.grown < 0.7 ? 1 : 2 + (Math.floor(t / 4) % 3)];
    pbFxPieceAt(ctx, piece, whirl.at, whirl.size, { alpha: alpha * Math.min(1, (2 * (PARTS - whirl.parts)) / PARTS) });
  };
  const visuals = [
    pbGqVisual(b, { layer: 'depth', y: () => (whirl.at?.y ?? user.y) - 1, draw: draw(1) }),
    pbGqVisual(b, { layer: 'top', draw: draw(0.45) }), // (who is in it shows through)
  ];
  /** What stays round the legs of who is trapped, once the whirl has come apart: it again, low (the engine's rkWhirlTrap has it drawn). */
  const collar = (ctx, x, y, radius, shown, frame, part) => {
    if (!whirl.parts || !PB_GQ_FX.ready) return;
    const piece = PB_GQ_FX.whirl.winds[2 + (Math.floor(frame / 4) % 3)], grown = Math.min(1, whirl.parts / PARTS);
    ctx.save();
    ctx.translate(x, y + 2);
    ctx.scale((grown * target.radius * 3.4) / piece.w, (grown * target.bodyH * 0.75) / piece.h);
    pbFxPieceAt(ctx, piece, { x: 0, y: 0 }, 1, { alpha: shown * (part === 'floor' ? 1 : 0.5) });
    ctx.restore();
  };
  const sound = `whirl${user.side}`;
  try {
    b.sfx('m8b_whirl_rear', 0.75, user.x, 1.2);
    for (let i = 0; i < GATHER; i++) {
      // it spins round on the spot, faster and faster, till the water spins with it
      pbMtHold(user, 'Rotate', Math.floor(i ** 1.35 / 6) % 8);
      whirl.at = { x: user.x, y: user.y + 2 };
      whirl.grown = pbLmChargeGrowth(i, GATHER) * 0.8;
      whirl.size = k * 0.5 * whirl.grown;
      if (i % 3 === 0) pbBlDrops(b, pbLmBody(user), 2, { speed: [0.8, 2.2] });
      yield;
    }
    // the whirl leaves it and runs over to the target
    user.face(pbLmAngle(user, target));
    pbMtHold(user, 'GqSmug', 2);
    b.threat(user, target, 'proj', {});
    b.sfx('m8b_whirl_wave', 0.9, user.x);
    const from = whirl.at, aim = { x: target.x, y: target.y + 2 };
    for (let i = 1; i <= FLIES; i++) {
      const u = i / FLIES;
      if (pbLmCanHit(target)) Object.assign(aim, { x: pbLmLerp(aim.x, target.x, 0.3), y: pbLmLerp(aim.y, target.y + 2, 0.3) });
      whirl.at = { x: pbLmLerp(from.x, aim.x, u), y: pbLmLerp(from.y, aim.y, u) + 5 * k * Math.sin(u * Math.PI * 2) };
      if (i % 3 === 0) b.wet(whirl.at.x, whirl.at.y, 5 * k);
      yield;
    }
    const isIn = pbLmCanHit(target) && pbLmDistance(target, whirl.at) < 24 + target.radius;
    if (!isIn) b.miss(target, move);
    else {
      b.sfx('m8b_whirl_open', 1, target.x);
      const dealt = b.hit(user, target, move, { frac: 1, kb: 0.3, kbAng: user.ang, hitstop: 8, shake: 0.5, punch: 0.12, fx: 'water', burst: false, impact: false });
      if (b.rk && dealt != null && pbLmCanHit(target)) globalThis.rkWhirlTrap?.(b, user, target, collar, Math.max(0.7, target.radius / 16));
      pbBlDrops(b, pbLmBody(target), 14, { speed: [1.4, 3.6] });
      b.loopStart?.(sound, 'm8b_whirl_loop', 0.6, target.x);
      const full = Math.max(whirl.size, (target.bodyH * 1.45) / TALL, (target.radius * 2.6) / 60);
      for (let i = 0; i < HOLDS && pbLmCanHit(target); i++) {
        whirl.grown = 1;
        whirl.size = pbLmLerp(whirl.size, full, 0.18);
        whirl.at = { x: target.x, y: target.y + 3 };
        pbMtHold(user, 'GqSmug', 3 + (Math.floor(i / 8) % 2)); // (it looks on, pleased with itself)
        if (i % 2) pbBlDrops(b, { x: target.x, y: target.y - target.bodyH * b.vrng.range(0, 1.2) }, 1, { speed: [1, 2.6] });
        yield;
      }
      b.sfx('m8b_whirl_close', 0.9, target.x);
    }
    pbTfRest(user);
    b.loopStop?.(sound);
    while (++whirl.parts < PARTS) yield;
  } finally {
    for (const visual of visuals) visual.dead = true;
    whirl.parts = PARTS;
    b.loopStop?.(sound);
    user.freezeFrame = null;
  }
} // prettier-ignore

/* ---------------------------------------------------------------------------------------------------------- Water Pledge */

/** Its fist's way down (pbBlWaterPledge's n): up on its legs, then down on the ground. */
const PB_GQ_POUNDS = [['GqInhale', 0], ['GqInhale', 3], ['GqPound', 0], ['GqPound', 1], ['GqPound', 1], ['GqPound', 2]]; // prettier-ignore

function* pbGqWaterPledge(b, user, target, move, helpers) {
  yield* pbBlWaterPledge(b, user, target, move, helpers, {
    size: pbGqSize(user),
    holds: (n) => pbMtHold(user, ...PB_GQ_POUNDS[Math.min(5, n)]),
    visual: pbGqVisual,
  });
}

/* -------------------------------------------------------------------------------------------------------------- Aqua Jet */

function* pbGqAquaJet(b, user, target, move, helpers) {
  const k = pbGqSize(user) * 0.75, CREST = 17 * k; // (how high over the ground it stands on the wave)
  const wave = { breaks: 0 };
  yield* pbTfRush(b, user, target, move, helpers, {
    drawnWith: pbGqVisual,
    runs: true,
    sounds: ['rb9_water_whoomp', 'water_loop'],
    gather: 9,
    stagger: 10,
    stand: (i, { power }) => {
      if (i === 0) b.sfx('water_charge', 0.7, user.x, 1.2);
      pbMtHold(user, 'GqRide', 0);
      user.z = CREST * power;
    },
    rush: { speed: 13, ticks: 22, turn: 0.2, gap: 2 },
    fly: (i, { facing }) => {
      pbMtHold(user, 'GqRide', 1 + (Math.floor(i / 3) % 2));
      user.z = CREST;
      pbBlDrops(b, { x: user.x - Math.cos(facing) * 20 * k, y: user.y }, 2, { way: facing + Math.PI, speed: [0.8, 2.6], rise: 1.2 });
      b.wet(user.x, user.y + 1, 7 * k);
    },
    behind: (ctx, t, { wave: { runs } }, { power, facing, isFlying }) => {
      const piece = wave.breaks ? runs[Math.min(9, 5 + Math.floor(wave.breaks / 2.5))] : isFlying ? runs[2 + (Math.floor(t / 3) % 3)] : pbFxOnce(runs.slice(0, 2), power);
      pbFxPieceAt(ctx, piece, { x: user.x, y: user.y + 3 }, k, { flip: Math.cos(facing) < 0, alpha: wave.breaks ? 1 : Math.min(1, power * 3) });
    },
    blow: { kb: 3.4, hitstop: 10, shake: 0.7, punch: 0.16, fx: 'water' },
    strike: () => {
      pbGqStrikes(b, target, 1.1);
      b.sfx('rb9_water_hit', 0.9, target.x, 1.2);
    },
    leave: (i) => {
      wave.breaks++;
      user.z = Math.sin((Math.PI * i) / 12) * 14 * k + CREST * (1 - i / 12);
      pbMtHold(user, 'Hop', Math.min(9, 4 + Math.floor(i / 2)));
    },
    after: () => {},
  });
} // prettier-ignore

/* ----------------------------------------------------------------------------------------------------------------- Taunt */

/** It lets the target wait: its eyes shut, its nose turned up at it. */
function* pbGqAirs(b, user, target) {
  for (let i = 0; i < 44; i++) {
    if (pbLmCanHit(target)) user.face(pbLmAngle(user, target));
    pbMtHold(user, 'GqSmug', i < 8 ? 0 : i < 14 ? 1 : i < 30 ? 2 : 3 + Math.min(1, Math.floor((i - 30) / 7)));
    if (i === 14) b.sfx('splash', 0.3, user.x, 1.9);
    yield;
  }
}

function* pbGqTaunt(b, user, target, move, helpers) {
  yield* pbGgTaunt(b, user, target, move, helpers, pbGqAirs, (f, i) => pbMtHold(f, 'GqSmug', 5 + (Math.floor(i / 5) % 2)));
}
