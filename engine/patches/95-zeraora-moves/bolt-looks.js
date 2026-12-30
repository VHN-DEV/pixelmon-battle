// Engine patch 95-zeraora-moves: the lightning Zeraora strikes with from afar, and its Taunt (what each shows: prelude.js). Each keeps its
// move's own rules: the reach, the damage, the paralysis, how surely it strikes.

/* ----------------------------------------------------------------------------------------------------------- Volt Switch */

function* pbZeVoltSwitch(b, user, target, move, { glow }) {
  const k = user.scale, GATHER = 16, OUT = 7, BACK = 12, home = { x: user.x, y: user.y }, charge = { power: 0 }, trail = [];
  let facing = pbLmAngle(user, target), dealt = 0, isAway = false;
  /** It is a bolt, its head at `to`: the last `most` places it was at are the bolt. */
  const runsTo = (to, most) => {
    Object.assign(user, to);
    trail.push({ x: to.x, y: to.y - user.bodyH * 0.5 });
    if (trail.length > most) trail.shift();
  };
  /** The flash it goes into and comes out of. */
  const flashes = (at) => {
    pbZeBurst(b, 'ring.electric', at, { k: pbZeSize(user) * 1.3, ticks: 4, grow: 0.4 });
    pbLmSparks(b, at, PB_ZE_BLUE.stops, 12);
    b.sfx('zap', 0.7, at.x, 1.3);
  };
  const visual = pbZeVisual(b, {
    layer: 'top',
    draw: (ctx, t) => {
      if (charge.power > 0.02 && !user.hidden && !isAway) pbPkDrawCharge(ctx, user, t, charge.power, glow, PB_ZE_BLUE);
      if (trail.length < 2) return;
      const tip = trail.at(-1);
      pbPkDrawBolt(ctx, trail[0], tip, t, k * 1.2, 3, PB_ZE_BLUE);
      glow(ctx, tip.x, tip.y, 26 * k, PB_ZE_BLUE.light, 0.8);
      pbPkDrawThreads(ctx, tip, 3 * k, 16 * k, 4, t, k * 0.8, PB_ZE_BLUE);
    },
  });
  try {
    // It is drawn out into a flash...
    b.threat(user, target, 'dash');
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.3);
      charge.power = pbLmChargeGrowth(i, GATHER);
      if (i < 8) pbZrHold(user, 'FistsLit', 1);
      else pbZrHold(user, 'FlashOut', Math.floor((i - 8) / 2));
      pbPkGather(b, user, i, charge.power, PB_ZE_BLUE);
      yield;
    }
    if (!pbLmCanHit(target)) return;
    flashes(pbTfMiddle(user));
    b.sfx('nm3raic_zip', 1, user.x);
    Object.assign(user, { alpha: 0, ghost: true, melee: true });
    isAway = true;
    // ... gone: a bolt runs through the target...
    const beyond = user.radius + target.radius + 14, past = { x: target.x + Math.cos(facing) * beyond, y: target.y + Math.sin(facing) * beyond }; // prettier-ignore
    past.x = Math.min(b.bounds.maxX, Math.max(b.bounds.minX, past.x));
    past.y = Math.min(b.bounds.maxY, Math.max(b.bounds.minY, past.y));
    runsTo(home, OUT);
    for (let i = 1; i <= OUT; i++) {
      runsTo({ x: pbLmLerp(home.x, past.x, i / OUT), y: pbLmLerp(home.y, past.y, i / OUT) }, OUT);
      if (i === OUT - 2 && pbLmCanHit(target) && pbLmDistance(target, { x: pbLmLerp(home.x, past.x, i / OUT), y: pbLmLerp(home.y, past.y, i / OUT) }) < user.radius + target.radius + 30) {
        dealt = b.hit(user, target, move, { frac: 1, kb: 3.2, kbAng: facing, hitstop: 10, shake: 0.8, punch: 0.2, fx: 'blueelec', burst: false, impact: true, light: 0.3, launch: 1.6 }) || 0.01; // (struck once, whatever it dealt)
        if (dealt >= 1) {
          pbPkStrikes(b, target, 1.3, PB_ZE_BLUE);
          b.flash(PB_ZE_BLUE.flash, 0.15, 4);
          b.sfx('nm3raic_zip_hit', 1, target.x);
        }
      }
      yield;
    }
    if (!dealt) b.miss(target, move);
    // ... and back in a bow...
    const side = facing + Math.PI / 2, bend = { x: (past.x + home.x) / 2 + Math.cos(side) * 34 * k, y: (past.y + home.y) / 2 + Math.sin(side) * 20 * k };
    b.sfx('nm3raic_zip', 0.6, user.x, 1.25);
    for (let i = 1; i <= BACK; i++) {
      const u = pbLmEaseOut(i / BACK), at = (axis) => (1 - u) ** 2 * past[axis] + 2 * u * (1 - u) * bend[axis] + u * u * home[axis];
      runsTo({ x: at('x'), y: at('y') }, 4);
      yield;
    }
    // ... where it stands up out of a flash.
    Object.assign(user, home, { alpha: 1, ghost: false, melee: false });
    isAway = false;
    trail.length = 0;
    user.face(pbLmAngle(user, target));
    flashes(pbTfMiddle(user));
    for (let i = 0; i < 24; i++) {
      charge.power = Math.max(0, 0.8 - i / 12);
      if (i < 6) pbZrHold(user, 'FlashUp', 2 - Math.floor(i / 2));
      else pbZrHold(user, 'FistsLit', 0);
      yield;
    }
    pbTfRest(user);
  } finally {
    visual.dead = true;
    if (isAway) Object.assign(user, home);
    Object.assign(user, { alpha: 1, ghost: false, melee: false, freezeFrame: null });
  }
}

/* ------------------------------------------------------------------------------------------------------------- Discharge */

function* pbZeDischarge(b, user, target, move, { glow }) {
  const k = user.scale, size = pbZeSize(user), GATHER = 32, LASTS = 30, FAR = move.range[1] + 25;
  const charge = { power: 0, reach: 0, fade: 1 };
  let dealt = 0;
  // the ball lies under everybody in it; over them its bolts show faintly, and those that leap off Zeraora
  const under = pbZeVisual(b, {
    ...PB_ZE_UNDER,
    draw: (ctx, t, age, { dome }) => {
      if (user.hidden || charge.power <= 0.02) return;
      if (charge.reach > 0) pbZeDrawBall(ctx, dome.large, pbTfMiddle(user), charge.reach, t, 0.85 * charge.fade);
      else pbZeDrawBall(ctx, dome.small, pbTfMiddle(user), 32 * size * charge.power, t, 0.8);
    },
  });
  const over = pbZeVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, { dome }) => {
      if (user.hidden || charge.power <= 0.02) return;
      pbPkDrawCharge(ctx, user, t, charge.power, glow, PB_ZE_BLUE);
      if (charge.reach > 0) pbZeDrawBall(ctx, dome.large.with(2, dome.large[0]), pbTfMiddle(user), charge.reach, t, 0.25 * charge.fade);
    },
  });
  try {
    let facing = pbLmAngle(user, target);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.2);
      charge.power = pbLmChargeGrowth(i, GATHER);
      pbZrHold(user, 'CurlUp', i < 10 ? 0 : i < 18 ? 1 : 2 + (Math.floor(i / 4) % 2));
      if (i === 18) b.threat(user, target, 'quake');
      pbPkGather(b, user, i, charge.power, PB_ZE_BLUE);
      yield;
    }
    b.sfx('thunder', 0.9, user.x, 1.2);
    b.sfx('zap', 1, user.x, 0.8);
    b.flash(PB_ZE_BLUE.flash, 0.25, 5);
    b.punch(0.18);
    b.shakeAdd(0.6);
    b.decals.scorch(user.x, user.y + 1, 9);
    for (let i = 0; i < LASTS; i++) {
      pbZrHold(user, 'CurlUp', i < 3 ? 4 : i < 22 ? 5 + (Math.floor(i / 5) % 2) : 7);
      charge.reach = FAR * pbLmEaseOut(Math.min(1, (i + 1) / 10));
      charge.fade = Math.min(1, (LASTS - i) / 10);
      if (i % 4 < 2) pbMtRim(user, PB_ZE_BLUE.flash);
      if (!dealt && i > 1 && pbLmCanHit(target) && pbLmDistance(user, target) <= charge.reach) {
        dealt = b.hit(user, target, move, { frac: 1, kb: 2.2, kbAng: pbLmAngle(user, target), hitstop: 10, shake: 0.75, punch: 0.16, fx: 'blueelec', status: { s: 'par', p: 0.3 } }) || 0.01; // (struck once, whatever it dealt)
        if (dealt >= 1) pbPkStrikes(b, target, 1.2, PB_ZE_BLUE);
      }
      if (i === LASTS - 9) pbZeBurst(b, 'dome.scatter', pbTfMiddle(user), { k: FAR / 34, ticks: 12, grow: 0.12 });
      b.dimT = 0.2;
      b.shakeAdd(i < 8 ? 0.05 : 0.01);
      yield;
    }
    if (!dealt) b.miss(target, move);
    charge.reach = 0;
    pbTfRest(user);
    charge.power = 0;
    for (let i = 0; i < 16; i++) yield;
  } finally {
    under.dead = over.dead = true;
    user.freezeFrame = null;
  }
}

/* --------------------------------------------------------------------------------------------- Thunder and Thunderbolt */

/** A piece of Mewtwo's storm (patch 54) whose lightning is light blue, not yellow. */
const pbZeStorm = (() => {
  let blue = null;
  return (piece) => {
    if (!blue) {
      const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
      Object.assign(ctx.canvas, { width: piece.img.width, height: piece.img.height });
      ctx.drawImage(piece.img, 0, 0);
      const picture = ctx.getImageData(0, 0, piece.img.width, piece.img.height), { data } = picture;
      for (let i = 0; i < data.length; i += 4) if (data[i] > data[i + 2]) [data[i], data[i + 2]] = [data[i + 2], data[i]];
      ctx.putImageData(picture, 0, 0);
      blue = ctx.canvas;
    }
    return { ...piece, img: blue };
  };
})();

/** What of Thunder is its own (Pikachu's: patch 56): it raises its fist to the clouds, and its lightning is its own colour. */
const PB_ZE_CALL = {
  colours: PB_ZE_BLUE,
  storm: { stops: PB_ZE_BLUE.stops, flash: PB_ZE_BLUE.flash, fx: 'blueelec', shows: pbZeStorm },
  from: (user) => (user.anim === 'ArmHigh' && user.frameIndex() ? { x: user.pt('center').x + Math.cos(user.ang) * 9 * user.scale, y: user.y - user.z - user.bodyH * 1.25 } : pbTfMiddle(user)),
  gathers: (user, i) => (i < 20 ? pbZrHold(user, 'FistsLit', Math.floor(i / 7)) : pbZrHold(user, 'ArmHigh', i < 30 ? 0 : 1)),
  strikes: (user) => pbZrHold(user, 'ArmHigh', 1),
  rests: (user, i) => pbZrHold(user, 'ArmHigh', i < 6 ? 1 : 0),
};
function* pbZeThunder(b, user, target, move, helpers) {
  yield* pbPkThunder(b, user, target, move, helpers, PB_ZE_CALL);
}

/** What of Thunderbolt is its own (Pikachu's: patch 56): it stretches out its fist. */
const PB_ZE_AIMS = {
  colours: PB_ZE_BLUE,
  from: pbZeFist,
  gathers: (user, i, ticks) => pbZrHold(user, 'FistsLit', i < ticks / 3 ? 0 : i < ticks - 8 ? 1 : 2),
  fires: (user, i) => pbZrHold(user, 'FistAim', Math.floor(i / 2) % 8),
  rests: (user, i) => pbZrHold(user, 'ReachOut', i < 8 ? 2 : 3),
};
function* pbZeThunderbolt(b, user, target, move, helpers) {
  yield* pbPkThunderbolt(b, user, target, move, helpers, PB_ZE_AIMS);
}

/* ---------------------------------------------------------------------------------------------------------- Electro Ball */

function* pbZeElectroBall(b, user, target, move, { glow }) {
  const k = user.scale, radius = 12 * k, GATHER = 34;
  yield* pbLmChargedOrb(b, user, target, move, glow, {
    // before its stretched out fist
    from: ({ facing, k: grown }) => {
      const fist = pbZeFist(user), off = radius * grown + 2 * k;
      return { x: fist.x + Math.cos(facing) * off, y: fist.y + Math.sin(facing) * off };
    },
    gather: GATHER,
    radius,
    speed: 4.6,
    stops: PB_ZE_BLUE.stops,
    follow: 16,
    hit: { frac: 1, kb: 3.4, hitstop: 12, shake: 1, punch: 0.2, fx: 'blueelec', burst: false, launch: 2.2 },
    gatherSfx: [['elec_charge', 0.7, 0.9]],
    fireSfx: [['og11_jet', 0.45, 1.2], ['thunder', 0.4, 1.1]],
    onGather: (i) => {
      pbZrHold(user, 'FistAim', Math.floor(i / 3) % 8);
      if (i % 10 === 9) b.sfx('zap', 0.35, user.x, 0.8 + i / 100);
    },
    hold: (f) => pbZrHold(f, 'FullPunch', 3),
    onFly: (p, state) => {
      state.flown = (state.flown || 0) + 1;
      if (state.flown < 16) pbZrHold(user, 'FullPunch', 3 + Math.min(4, Math.floor(state.flown / 4)));
      pbLmSparks(b, p, PB_ZE_BLUE.stops, 1, [0.4, 1.4]);
    },
    drawOrb: (ctx, p, r, t) => {
      if (r < 1 || !PB_ZE_FX.ready) return;
      glow(ctx, p.x, p.y, r * 2.8, PB_ZE_BLUE.light, 0.7);
      pbZeDrawBall(ctx, [PB_ZE_FX.ball.orb[0], PB_ZE_FX.ball.orb[0]], p, r * (1 + 0.05 * Math.sin(t * 0.8)), t);
      pbPkDrawThreads(ctx, p, r * 0.7, r * 1.9, 5, t, k * 0.75, PB_ZE_BLUE);
    },
    onHit: () => {
      pbPkStrikes(b, target, 1.4, PB_ZE_BLUE);
      b.flash(PB_ZE_BLUE.flash, 0.12, 4);
      b.decals.scorch(target.x, target.y, 8);
      b.sfx('thunder', 0.8, target.x, 0.9);
    },
  }); // prettier-ignore
  pbTfRest(user);
}

/* ---------------------------------------------------------------------------------------------------------- Thunder Wave */

/** What of Thunder Wave is Zeraora's (Luxray's: patch 109): its electricity, its sheet, the frames of the ring on it, how large they are
 *  and how many of its pixels they are wide, how many rings fly one behind another, where they leave it, and its poses for tick i of gathering and as it lets them go. */
const PB_ZE_WAVE = {
  colours: PB_ZE_BLUE,
  drawnWith: pbZeVisual,
  ring: ({ ring: { electric } }) => electric,
  size: pbZeSize,
  wide: 48,
  rings: 1,
  from: pbZeFist,
  gathers: (user, i) => pbZrHold(user, 'ReachOut', i < 8 ? 0 : 1),
  sends: (user) => pbZrHold(user, 'ReachOut', 2),
};

function* pbZeThunderWave(b, user, target, move, { glow }, look = PB_ZE_WAVE) {
  const { colours, from } = look, size = look.size(user), GATHER = 20, SPEED = 5, ring = { power: 0, at: null, closes: -1 };
  let facing = pbLmAngle(user, target);
  const visual = look.drawnWith(b, {
    layer: 'top',
    draw: (ctx, t, age, fx) => {
      if (user.hidden || ring.power <= 0.02) return;
      const how = { angle: t * 0.12 }, frame = pbFxFrame(look.ring(fx), t, 4);
      if (ring.closes < 0) {
        const at = ring.at || from(user), k = size * (ring.at ? Math.min(1.1, 0.45 + ring.at.gone / 90) : 0.45 * ring.power);
        glow(ctx, at.x, at.y, 30 * k, colours.light, 0.6);
        for (let n = 0; n < look.rings; n++) {
          const back = n * 13 * size;
          if (n && !(ring.at?.gone > back)) break;
          pbFxPieceAt(ctx, frame, n ? { x: at.x - Math.cos(ring.at.way) * back, y: at.y - Math.sin(ring.at.way) * back } : at, k * (1 - 0.18 * n), how);
        }
        return;
      }
      // rings close round it, one within another
      const body = pbLmBody(target), wide = Math.max(target.bodyH, target.radius * 2) / look.wide;
      for (const late of [0, 7, 14]) {
        const u = (ring.closes - late) / 12;
        if (u >= 0 && u < 1.4) pbFxPieceAt(ctx, frame, body, wide * (2 - 1.1 * Math.min(1, u)), { ...how, alpha: 1.4 - u });
      }
    },
  });
  try {
    b.sfx('elec_charge', 0.8, user.x);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.2);
      ring.power = pbLmChargeGrowth(i, GATHER);
      look.gathers(user, i);
      pbLmInflow(b, from(user), colours.stops, { near: 10, far: 28 });
      yield;
    }
    look.sends(user);
    b.sfx('zap', 0.9, user.x, 0.8);
    ring.at = { ...from(user), r: 14, gone: 0 };
    b.threat(user, target, 'proj', ring.at);
    // (to where the target was going, as the engine's)
    const body = pbLmBody(target), way = pbLmAngle(ring.at, { x: body.x + target.mvx * 8, y: body.y + target.mvy * 8 });
    ring.at.way = way;
    let hits = false;
    for (let i = 0; i < Math.ceil((move.range[1] + 60) / SPEED) && !hits; i++) {
      ring.at.x += Math.cos(way) * SPEED;
      ring.at.y += Math.sin(way) * SPEED;
      ring.at.gone += SPEED;
      if (i === 12) pbTfRest(user);
      hits = pbLmCanHit(target) && pbLmDistance(ring.at, pbLmBody(target)) < 16 + target.radius * 0.6;
      if (!hits) yield;
    }
    if (hits) {
      ring.closes = 0;
      b.sfx('zap', 1, target.x, 0.7);
      if (b.rng.chance(0.9) && (b.applyStatus?.(b, target, 'par') ?? true)) {
        target.stagger = Math.max(target.stagger, 20);
        b.hitstopT = Math.max(b.hitstopT, 6);
      } else if (target.status !== 'par') pbLmSay(b, target, 'IT FAILED!', '#c8c8c8');
      for (; ring.closes < 26; ring.closes++) {
        if (ring.closes % 7 === 0) b.sfx('zap', 0.4, target.x, 0.9 + ring.closes / 60);
        if (ring.closes === 12) pbTfRest(user);
        if (ring.closes % 3 === 0) pbLmSparks(b, pbLmBody(target), colours.stops, 2, [1, 2.4]);
        yield;
      }
    } else b.miss(target, move);
    ring.power = 0;
    pbTfRest(user);
    for (let i = 0; i < 8; i++) yield;
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/* ----------------------------------------------------------------------------------------------------------------- Taunt */

/** How it mocks the target: like a cat about to play with it, and then as if it were not worth a look. */
function* pbZeMocks(b, user, target) {
  user.face(pbLmAngle(user, target));
  for (let i = 0; i < 54; i++) {
    if (i < 20) pbZrHold(user, 'Prowl', i < 5 ? 0 : 1);
    else pbZrHold(user, 'Unfazed', Math.min(3, Math.floor((i - 20) / 5)));
    if (i === 8) b.sfx('growl', 0.5, user.x, 1.5);
    if (i === 36) b.sfx('twinkle', 0.4, user.x, 0.8);
    yield;
  }
}
function* pbZeTaunt(b, user, target, move, helpers) {
  yield* pbGgTaunt(b, user, target, move, helpers, pbZeMocks);
}
