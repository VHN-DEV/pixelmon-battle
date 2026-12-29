// Engine patch 63-chandelure-moves: Chandelure's moves of the night (what each shows: prelude.js). Each keeps its move's own rules.

/* ----------------------------------------------------------------------------------------------------------- Shadow Ball */

function* pbChShadowBall(b, user, target, move, { glow }) {
  const e = pbFkSize(user), RADIUS = 9 * e, NIGHT = [124, 60, 214];
  let thrown = 0;
  yield* pbLmChargedOrb(b, user, target, move, glow, {
    from: ({ facing, k, flying }) => pbLmOrbAtMouth(user, facing, RADIUS * (flying ? 1 : k), false),
    gather: 36,
    radius: RADIUS,
    speed: 5,
    stops: PB_CH_STOPS.night,
    hit: { frac: 1, kb: 3.5, hitstop: 12, shake: 0.8, punch: 0.15, fx: 'ghost' },
    gatherSfx: [['ghost', 0.8, 0.8]],
    fireSfx: [['ghost', 0.7, 1.3], ['wave', 0.5, 0.8]],
    // its arms close round the ball, and throw it
    onGather: (i) => pbLsHold(user, 'Reach', Math.min(2, Math.floor(i / 6))),
    hold: () => {},
    onFly(p) {
      thrown++;
      pbLsHold(user, 'Reach', thrown < 3 ? 3 : thrown < 14 ? 4 : 5);
      pbLmInflow(b, p, PB_CH_STOPS.night, { near: 1, far: 5, life: 14, size: [2, 3.6] });
    },
    follow: 18,
    drawOrb(ctx, p, r, t, { flying }) {
      if (r < 0.6 || !PB_CH_FX.ready) return;
      glow(ctx, p.x, p.y, r * 2.6, NIGHT, 0.7);
      // (its frames: the dark packed, then lit from inside as it flies)
      const { ball } = PB_CH_FX.shadow, piece = flying ? pbFxFrame(ball, t, 3) : ball[Math.floor(t / 4) % 2];
      pbFxPieceAt(ctx, piece, p, r / 9, { angle: t * 0.12 });
    },
    onHit(dealt, at) {
      pbLmBurst(b, target, { stops: PB_CH_STOPS.night, count: 18, ring: 46, flash: [70, 30, 120], shape: 'px', size: [2, 4] });
      b.sfx('ghost', 0.9, at.x, 0.7);
      if (b.rng.chance(0.2)) pbLmStage(b, target, 'spd', -1, 'SP. DEF');
    },
  });
  pbTfRest(user);
}

/* ----------------------------------------------------------------------------------------------------------- Poltergeist */

function* pbChPoltergeist(b, user, target, move, { glow }) {
  const e = pbFkSize(user), rng = b.vrng, WAKES = 26, FLIES = 5, EYES = [190, 120, 255];
  /** What haunts it, the last the heaviest: [piece, its frame]. */
  const things = [['plates', 0], ['chair', 0], ['plates', 1], ['table', 0], ['chair', 0], ['desk', 0]].map(([part, frame], n, { length }) => ({
    part, frame, turn: (n / length) * Math.PI * 2 + rng.range(-0.25, 0.25), high: rng.range(16, 28) * e, lean: rng.range(-0.35, 0.35), up: 0, flown: null, isGone: false, isLast: n === length - 1,
  })); // prettier-ignore
  let eyes = 0, hits = 0;
  /** Where one is: on the ground under it, and how high above that. */
  const spot = (thing) => {
    const a = thing.turn + b.tick * 0.015, body = pbLmBody(target), r = target.radius + 24 * e;
    const at = { x: target.x + Math.cos(a) * r, y: target.y + Math.sin(a) * r * 0.55, z: thing.up * thing.high + 2 * Math.sin(b.tick * 0.12 + thing.turn * 5) * thing.up };
    if (thing.flown === null) return at;
    const u = Math.max(0, thing.flown - 0.25) / 0.75, back = 1 + 0.25 * Math.sin(Math.PI * Math.min(1, thing.flown * 2)); // (it draws back first)
    return { x: pbLmLerp(target.x + (at.x - target.x) * back, body.x, u * u), y: pbLmLerp(at.y, target.y, u * u), z: pbLmLerp(at.z, target.y - body.y, u * u) };
  };
  /** Those before the target, or those behind it. */
  const draw = (isBefore) => (ctx, t, age, { room }) => {
    for (const thing of things) {
      if (thing.isGone || thing.up < 0.05) continue;
      const { x, y, z } = spot(thing);
      if (y >= target.y !== isBefore) continue;
      const piece = room[thing.part][thing.frame], size = e * PB_CH_FINE * (thing.isLast ? 1.05 : 0.85), middle = (piece.h / 2) * size;
      ctx.fillStyle = `rgba(16,8,30,${0.35 * thing.up})`;
      ctx.beginPath();
      ctx.ellipse(x, y + 1, piece.w * 0.4 * size, piece.w * 0.15 * size, 0, 0, Math.PI * 2);
      ctx.fill();
      glow(ctx, x, y - z - middle, piece.h * 0.7 * size, EYES, 0.45 * thing.up);
      // (it turns about its middle, though it is held at its foot)
      const angle = (thing.lean * Math.sin(t * 0.06 + thing.turn) + (thing.flown || 0) * 1.4) * thing.up;
      pbFxPieceAt(ctx, piece, { x: x - Math.sin(angle) * middle, y: y - z - middle + Math.cos(angle) * middle }, size, { angle, alpha: thing.up });
    }
  };
  const visuals = [
    pbChVisual(b, { layer: 'depth', y: () => target.y - 1, owner: 'arena', draw: draw(false) }),
    pbChVisual(b, { layer: 'depth', y: () => target.y + 1, owner: 'arena', draw: draw(true) }),
    pbChVisual(b, { layer: 'top', draw: (ctx) => eyes > 0.02 && !user.hidden && glow(ctx, user.pt('head').x, user.pt('head').y, 13 * e, EYES, 0.55 * eyes) }),
  ];
  try {
    // Its eyes light up, and one after another the furniture rises round the target, haunted...
    b.sfx('m8b_polt_wake', 0.8, user.x);
    b.sfx('ghost', 0.4, target.x, 0.7);
    for (let i = 0; i < WAKES; i++) {
      user.face(pbLmAngle(user, target));
      pbLsHold(user, 'Reach', Math.min(2, Math.floor(i / 5)));
      eyes = Math.min(1, (i + 1) / 12);
      things.forEach((thing, n) => {
        const since = i - 4 - n * 2.5;
        if (since < 0) return;
        if (thing.up === 0) {
          const { x, y } = spot(thing);
          b.decals.crack(x, y, 5 * e, thing.turn);
          b.sfx('m8b_polt_rip', 0.45, x, 1.1 - 0.05 * n);
          pbLmSparks(b, { x, y }, PB_CH_STOPS.night, 4, [0.4, 1.4]);
        }
        thing.up = Math.min(1, (since + 1) / 9);
      });
      b.dimT = 0.25 * eyes;
      yield;
    }
    // ... and is flung into it, piece by piece.
    for (const thing of things) {
      const n = things.indexOf(thing), ticks = thing.isLast ? 8 : FLIES;
      b.sfx('m8b_polt_whip', 0.5, target.x, 1.15 - 0.04 * n);
      for (let i = 1; i <= ticks; i++) {
        thing.flown = i / ticks;
        pbLsHold(user, n % 2 ? 'BackLash' : 'ArmLash', Math.min(5, 2 + Math.floor((3 * i) / ticks)));
        b.dimT = 0.25;
        yield;
      }
      const way = Math.atan2(-Math.sin(thing.turn + b.tick * 0.015), -Math.cos(thing.turn + b.tick * 0.015));
      thing.isGone = true;
      if (!pbLmCanHit(target)) continue;
      const how = thing.isLast ? { frac: 0.4, kb: 2.2, hitstop: 12, shake: 0.85, punch: 0.2, impact: true } : { frac: 0.12, kb: 0.8, hitstop: 3, shake: 0.25, impact: false, tflash: 2 };
      if (!b.hit(user, target, move, { kbAng: way, fx: 'ghost', burst: false, ...how })) continue;
      hits++;
      const at = pbLmBody(target);
      b.sfx(thing.isLast ? 'm8b_polt_slam' : 'm8b_polt_hit', thing.isLast ? 1 : 0.7, target.x, 1);
      pbChSplinters(b, at, thing.isLast ? 16 : 7, e);
      pbLmSparks(b, at, PB_CH_STOPS.night, thing.isLast ? 12 : 5, [1, 3]);
      if (!thing.isLast) continue;
      b.flash([200, 150, 255], 0.12, 4);
      b.decals.crack(target.x, target.y + 1, 12 * e, way);
    }
    if (!hits) b.miss(target, move);
    pbTfRest(user);
    for (let i = 0; i < 20; i++) {
      eyes = Math.max(0, eyes - 0.08);
      yield;
    }
  } finally {
    for (const visual of visuals) visual.dead = true;
    user.freezeFrame = null;
  }
}

/** Bits of the furniture that broke at `at`. */
function pbChSplinters(b, at, count, size) {
  const rng = b.vrng;
  for (let n = 0; n < count; n++)
    b.fx.add({
      x: at.x,
      y: at.y,
      vx: rng.range(-2.2, 2.2),
      vy: rng.range(-2.6, -0.4),
      grav: 0.16,
      life: rng.int(16, 30),
      size: rng.range(1.4, 3) * size,
      stops: [[0, rng.pick([[170, 204, 255], [128, 156, 248], [72, 72, 220]]), 1], [1, [60, 60, 190], 1]],
      shape: 'px',
      add: false,
    }); // prettier-ignore
}

/* ----------------------------------------------------------------------------------------------------------- Will-O-Wisp */

/** What of Fennekin's Will-O-Wisp (patch 60) is Chandelure's, its fire `fire` (PB_CH_FIRES). */
const pbChWisps = (fire) => ({
  lights: (user, i) => pbLsHold(user, 'TurnRound', Math.floor(i / 4) % 6),
  sends: (user, i) => pbLsHold(user, 'PulseOpen', Math.min(5, 2 + Math.floor(i / 5))),
  count: 4,
  wide: 1.3,
  light: fire.glow,
  flame: fire.flame,
  trail: fire.flame,
  stops: fire.stops,
  draw: (ctx, at, n, t, k, way) => fire.fx.ready && pbFxPieceAt(ctx, pbFxFrame(fire.fx.wisp.eyed, t + n * 5, 4), at, k * 1.15, pbFxToward(way)),
  bursts(b, at, k, isLit) {
    fire.burst(b, 'ring.heat', at, { k: k * (isLit ? 0.6 : 0.35), ticks: 3 });
    pbChPuffs(b, fire, at, -Math.PI / 2, isLit ? 7 : 3, { speed: 1.4, spread: 5 * k });
  },
});

function* pbChWillOWisp(b, user, target, move, helpers) {
  yield* pbFkWillOWisp(b, user, target, move, helpers, pbChWisps(pbChFire(user)));
}

/* ----------------------------------------------------------------------------------------------------------------- Taunt */

function* pbChTaunt(b, user, target, move, { anger }) {
  const HIDES = 26, LAUGHS = 32;
  try {
    // It hides its face behind its arms...
    for (let i = 0; i < HIDES; i++) {
      if (pbLmCanHit(target)) user.face(pbLmAngle(user, target));
      pbLsHold(user, 'HideSmile', Math.min(2, Math.floor(i / 7)));
      yield;
    }
    // ... and snickers at the target, its eyes flashing.
    for (let i = 0; i < LAUGHS; i++) {
      pbLsHold(user, 'HideSmile', 3 + (Math.floor(i / 4) % 3));
      if (i % 8 === 0) b.sfx('ghost', 0.4, user.x, 1.7 + 0.1 * (i % 16 ? 1 : 0));
      if (i % 16 === 0) pbChBurst(b, 'glint.eyes', user.pt('head'), { k: user.scale * 1.4, ticks: 3 });
      yield;
    }
    pbTfRest(user);
    for (let i = 0; i < 28; i++) {
      if (i === 8 && !pbLmCanHit(target)) b.miss(target, move);
      else if (i === 8) {
        b.sfx('og11_thud', 0.5, target.x, 1.2);
        target.tauntYT = b.tick + (b.rk ? 480 : 300);
        pbLmSay(b, target, `${target.name} FELL FOR THE TAUNT!`, '#ff6a5a');
        anger(b, target);
      }
      yield;
    }
  } finally {
    user.freezeFrame = null;
  }
}
