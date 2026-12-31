// Engine patch 66-gengar-moves: the moves that come out of Gengar's eyes and its ill humour (what each shows: prelude.js). Each keeps its
// move's own rules: the reach, how often it takes, and what it does to the target.

/** The light in its eyes flashing. */
const pbGgEyesFlash = (b, user) => pbGgBurst(b, 'glint.eye', user.pt('head'), { k: pbGgSize(user) * 0.9, ticks: 3 });

/* -------------------------------------------------------------------------------------------------------------- Hypnosis */

/** What of Hypnosis is Gengar's (Gardevoir's: patch 89): its pose at tick i of staring, the light in its eyes, and its rings, `u` (0..1) of the
 *  way from its eyes to being as large as the target: what they are, and how large. (Hypno's come out of its pendulum, `from`: patch 125.) */
const PB_GG_STARE = {
  visual: pbGgVisual,
  stares: (user, i) => pbGgPlay(user, 'Entrance', i, 0, 3, 7, true),
  eyes: [255, 60, 100],
  ring: ({ wave }, u) => wave.ring[Math.min(2, Math.floor(u * 3))],
  size: (k, target, u) => pbLmLerp(k * 0.9, Math.max(k * 1.5, Math.min(3 * k, target.bodyH / 30)), u),
};

function* pbGgHypnosis(b, user, target, move, { glow, inflict }, look = PB_GG_STARE) {
  const k = pbGgSize(user), STARES = 84, SPEED = 2.8, isTrue = b.rng.chance(0.6), waves = [], eyes = { on: 0 };
  let facing = pbLmAngle(user, target), isOver = false;
  const from = () => look.from?.(user) ?? user.pt('head');
  const visual = look.visual(b, {
    layer: 'top',
    owner: 'arena',
    draw: (ctx, t, age, fx) => {
      if (eyes.on > 0.02 && !user.hidden) glow(ctx, from().x, from().y - (look.from ? 0 : 3 * k), 15 * k * eyes.on, look.eyes, 0.6 + 0.2 * Math.sin(t * 0.4));
      for (const { x, y, way, since, past } of waves) {
        // pink as it leaves its eyes, blue by the time it is there, and as large as the target
        const u = Math.min(1, (b.tick - since) / 26), size = look.size(k, target, u), gone = Math.min(1, past ? (b.tick - past) / 12 : Math.max(0, (b.tick - since - 60) / 20));
        glow(ctx, x, y, 17 * size, u < 0.5 ? [255, 100, 210] : [130, 140, 255], 0.3 * (1 - gone));
        pbFxPieceAt(ctx, look.ring(fx, u), { x, y }, size, { ...pbFxToward(way), alpha: 1 - gone });
      }
    },
  });
  try {
    // It stares, and rings go out of its eyes, one after another.
    b.sfx('psychic', 0.9, user.x, 0.7);
    b.sfx('ghost', 0.4, user.x, 0.6);
    b.threat(user, target, 'proj', {});
    for (let i = 0; i < STARES; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.06);
      look.stares(user, i);
      eyes.on = Math.min(1, eyes.on + 0.12);
      if (i > 6 && i < 58 && i % 7 === 0) {
        waves.push({ ...from(), way: pbLmAngle(user, target) + (isTrue ? 0 : 0.7), since: b.tick });
        b.sfx('twinkle', 0.15, user.x, 0.6);
      }
      for (const wave of waves) {
        const to = pbLmBody(target), way = pbLmAngle(wave, to) + (isTrue ? 0 : 0.7);
        if (!wave.past) wave.way = way;
        wave.x += Math.cos(wave.way) * SPEED;
        wave.y += Math.sin(wave.way) * SPEED;
        if (wave.past || !pbLmCanHit(target) || pbLmDistance(wave, to) > target.radius) continue;
        wave.past = b.tick;
        if (!isTrue || isOver || target.z >= 20) continue;
        isOver = true;
        if (inflict(b, target, 'slp')) {
          b.sfx('psychic', 0.6, target.x, 1.3);
          pbLmSparks(b, to, PB_GG_STOPS.ray, 10, [0.6, 1.8]);
        } else pbLmSay(b, target, 'IT FAILED!', '#c8c8c8');
      }
      pbGgNight(b, 0.25 * eyes.on);
      yield;
    }
    if (!isOver) {
      pbLmSay(b, target, 'MISSED!', '#c8c8c8');
      b.miss(target, move);
    }
    pbTfRest(user);
    for (let i = 0; i < 10; i++) yield;
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/* ------------------------------------------------------------------------------------------------------------ Confuse Ray */

function* pbGgConfuseRay(b, user, target, move, { glow, confuse }) {
  const k = pbGgSize(user), GATHER = 30, FLIES = 24, ROUND = 22, COUNT = 5;
  const orbs = Array.from({ length: COUNT }, (_, n) => ({ turn: (n / COUNT) * Math.PI * 2, at: null, size: 0 }));
  const visual = pbGgVisual(b, {
    layer: 'top',
    owner: 'arena',
    draw: (ctx, t, age, { ray }) => {
      orbs.forEach(({ at, size }, n) => {
        if (!at || size <= 0.02) return;
        glow(ctx, at.x, at.y, 22 * k * size * (1 + 0.12 * Math.sin(t * 0.5 + n)), [255, 110, 236], 0.8);
        pbFxPieceAt(ctx, ray.orb[n % 2 ? 3 : 1], at, k * size, { angle: t * 0.1 });
      });
    },
  });
  /** Puts the orbs on a ring round `at`, `r` wide, at tick `i`. */
  const circle = ({ x, y }, r, i, flat = 0.6) => orbs.forEach((orb) => (orb.at = { x: x + Math.cos(orb.turn + i * 0.17) * r, y: y + Math.sin(orb.turn + i * 0.17) * r * flat }));
  const leaves = (n) => { const { x, y } = orbs[n].at; b.fx.add({ x, y, vx: 0, vy: -0.2, life: 14, size: 3 * k, size1: 0.5, stops: PB_GG_STOPS.ray, shape: 'px', glow: 1 }); };
  try {
    // It turns head over heels, orbs of light flying round it, wider and wider...
    b.sfx('ghost', 0.6, user.x, 1.2);
    for (let i = 0; i < GATHER; i++) {
      if (pbLmCanHit(target)) user.face(pbLmAngle(user, target));
      if (i < 4) pbGgPlay(user, 'Wheel', i, 0, 1, 2);
      else pbGgPlay(user, 'Wheel', i - 4, 2, 8, 3, true);
      const u = pbLmChargeGrowth(i, GATHER);
      for (const orb of orbs) orb.size = 0.35 + 0.75 * u;
      circle(pbTfMiddle(user), (6 + 24 * u) * k, i, 0.8);
      leaves(i % COUNT);
      pbGgNight(b, 0.3 * u);
      yield;
    }
    if (!pbLmCanHit(target)) return void b.miss(target, move);
    // ... they swarm over to the target, circle it, and go into it.
    b.sfx('psy_loop', 0.4, user.x, 1.6);
    const from = { ...pbTfMiddle(user) }, wide = Math.max(target.radius + 8 * k, target.bodyH * 0.6);
    for (let i = 0; i < FLIES + ROUND; i++) {
      pbGgPlay(user, 'Looming', i, 1, 4, 5, true);
      const to = pbLmBody(target), u = Math.min(1, (i + 1) / FLIES), closes = Math.max(0, (i - FLIES) / ROUND), ease = u * u * (3 - 2 * u);
      circle({ x: pbLmLerp(from.x, to.x, ease), y: pbLmLerp(from.y, to.y, ease) - Math.sin(u * Math.PI) * 10 * k }, pbLmLerp(30 * k, wide, u) * (1 - closes * 0.9), GATHER + i * 1.3, 0.6);
      for (const orb of orbs) orb.size = 1.1 - 0.7 * closes;
      leaves(i % COUNT);
      pbGgNight(b, 0.3);
      yield;
    }
    visual.dead = true;
    b.sfx('ghost', 0.7, target.x, 0.9);
    pbLmBurst(b, target, { stops: PB_GG_STOPS.ray, count: 16, ring: 34, speed: [0.8, 2.4], size: [1.6, 3], shape: 'px' });
    if (target.sub) pbLmSay(b, target, 'BUT IT FAILED!', '#c8c8c8');
    else if (!confuse(b, target)) pbLmSay(b, target, `${target.name} IS ALREADY CONFUSED!`, '#c8c8c8');
    pbTfRest(user);
    for (let i = 0; i < 12; i++) yield;
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
} // prettier-ignore

/* ----------------------------------------------------------------------------------------------------------- Will-O-Wisp */

/** Fennekin's (patch 60), but six ghost fires, pale and pink, that burn where they stand. */
const PB_GG_WISPS = {
  lights: (user, i) => (i < 8 ? pbGgPlay(user, 'Glower', i, 0, 2, 3) : pbGgPlay(user, 'FlameRing', i - 8, 0, 3, 5, true)),
  sends: (user, i) => pbGgPlay(user, 'Looming', i, 1, 4, 5, true),
  count: 6,
  wide: 1.35,
  light: [255, 90, 240],
  flame: 'purple',
  trail: false,
  stops: PB_GG_STOPS.wisp,
  draw: (ctx, at, n, t, k) => PB_GG_FX.ready && pbFxPieceAt(ctx, pbFxFrame(PB_GG_FX.wisp.fire, t + n * 7, 4), at, k * 1.15, { flip: (n + Math.floor(t / 12)) % 2 > 0 }),
  bursts: (b, at, k) => pbGgBurst(b, 'wisp.fire', at, { k: k * 1.7, ticks: 4, grow: 0.5 }),
};

function* pbGgWillOWisp(b, user, target, move, helpers) {
  yield* pbFkWillOWisp(b, user, target, move, helpers, PB_GG_WISPS);
}

/* ------------------------------------------------------------------------------------------------------------------- Hex */

function* pbGgHex(b, user, target, move, { glow, slam }) {
  const k = pbGgSize(user), GATHER = 28, FLASHES = 6, SPEED = 6.5, isWorse = !!target.status, large = pbGgCovers(user, target, 46) * (isWorse ? 1.2 : 1);
  let facing = pbLmAngle(user, target);
  const face = { at: null, size: 0, frame: 0, alpha: 1 };
  const visual = pbGgVisual(b, {
    layer: 'top',
    owner: 'arena',
    draw: (ctx, t, age, { curse }) => {
      if (!face.at || face.size <= 0.02 || face.alpha <= 0.02) return;
      glow(ctx, face.at.x, face.at.y, 34 * face.size, isWorse ? [255, 60, 190] : [170, 70, 255], 0.55 * face.alpha);
      pbFxPieceAt(ctx, curse.face[face.frame], face.at, face.size * (1 + 0.05 * Math.sin(t * 0.7)), { alpha: face.alpha });
    },
  });
  const ahead = () => {
    const { x, y } = pbTfMiddle(user), far = user.radius + 17 * k;
    return { x: x + Math.cos(facing) * far, y: y + Math.sin(facing) * far * 0.7 };
  };
  try {
    // Its eyes light up, and a hole opens before it, into nothing...
    b.sfx('ghost', 0.9, user.x, 0.6);
    b.sfx('psy_loop', 0.4, user.x, 0.6);
    if (isWorse) pbLmSay(b, user, 'HEX POWERED UP!', '#e090ff');
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.2);
      pbGgPlay(user, 'Glower', i, 0, 5, 4);
      if (i === 12) pbGgEyesFlash(b, user);
      Object.assign(face, { at: ahead(), size: k * pbLmChargeGrowth(i, GATHER) });
      pbLmInflow(b, face.at, PB_GG_STOPS.shadow, { near: 14, far: 32 });
      pbGgNight(b, (0.45 * i) / GATHER);
      yield;
    }
    // ... out of which its own face breaks,
    b.sfx('screech', 0.4, user.x, 0.7);
    b.sfx('ghost', 0.8, user.x, 1.2);
    for (let i = 0; i < FLASHES; i++) {
      pbGgPlay(user, 'Looming', i, 1, 5, 4);
      Object.assign(face, { frame: 1, size: k * (1 + 0.08 * i) });
      pbGgNight(b, 0.45);
      yield;
    }
    // flies at the target, growing,
    const start = { ...face.at }, p = { ...face.at, r: 16 * k };
    b.threat(user, target, 'proj', p);
    let way = pbLmAngle(p, pbLmBody(target)), isThere = false;
    for (let i = 0; i < Math.ceil((move.range[1] + 60) / SPEED) && !isThere; i++) {
      pbGgPlay(user, 'Looming', i + FLASHES, 1, 5, 4);
      const to = pbLmBody(target), left = pbLmDistance(p, to), whole = Math.max(1, pbLmDistance(start, to));
      if (pbLmCanHit(target)) {
        way += pbLmWrap(pbLmAngle(p, to) - way) * 0.16;
        isThere = left < Math.max(8, target.radius * 0.7) + SPEED;
      }
      p.x += Math.cos(way) * SPEED;
      p.y += Math.sin(way) * SPEED;
      Object.assign(face, { at: { ...p }, frame: 2 + Math.min(1, Math.floor(i / 6)), size: pbLmLerp(k * 1.4, large, Math.min(1, Math.max(0, 1 - left / whole))) });
      const rng = b.vrng;
      b.fx.add({ x: p.x + rng.range(-12, 12) * k, y: p.y + rng.range(-12, 12) * k, vx: -Math.cos(way) * 0.6, vy: -Math.sin(way) * 0.6, life: rng.int(12, 20), size: rng.range(2, 4), size1: 0.6, stops: PB_GG_STOPS.shadow, shape: 'px', glow: 1 });
      pbGgNight(b, 0.45);
      yield;
    }
    // and closes on it.
    const dealt = isThere ? b.hit(user, target, isWorse ? { ...move, power: 130 } : move, { frac: 1, kb: 4, kbAng: way, hitstop: 13, shake: 0.9, punch: 0.2, fx: 'ghost', burst: false, impact: true }) || 0 : 0;
    if (dealt) {
      const at = pbLmBody(target);
      b.sfx('ghost', 1, at.x, 0.5);
      b.sfx('hit_heavy', 0.8, at.x, 0.7);
      b.flash([130, 50, 200], 0.24, 6);
      slam(b, target.x, target.y, 0.7, { sfx: false });
      pbLmBurst(b, target, { stops: PB_GG_STOPS.shadow, count: isWorse ? 34 : 22, ring: 54, shape: 'px', size: [2, 4], speed: [1.4, 4.4] });
    } else b.miss(target, move);
    for (let i = 0; i < 30; i++) {
      if (dealt) Object.assign(face, { at: pbLmBody(target), frame: Math.min(8, 3 + Math.floor(i / 4)), size: large * (1 + 0.018 * i) });
      face.alpha = dealt ? Math.min(1, (30 - i) / 12) : Math.max(0, 1 - i / 10);
      if (i === 10) pbTfRest(user);
      pbGgNight(b, 0.4 * (1 - i / 30));
      yield;
    }
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/* ------------------------------------------------------------------------------------------------------------ Scary Face */

function* pbGgScaryFace(b, user, target, move, { glow }) {
  const GATHER = 18, STANDS = 40, FALLS = 15, face = { up: 0, frame: 0, at: null }, large = pbGgCovers(user, target, 34, 2.6);
  const visual = pbGgVisual(b, {
    layer: 'top',
    owner: 'arena',
    draw: (ctx, t, age, { likeness }) => {
      if (!face.at || face.up <= 0.02) return;
      if (face.frame < 2) glow(ctx, face.at.x, face.at.y - 24 * large, 52 * large * face.up, [255, 40, 40], 0.6 + 0.1 * Math.sin(t * 0.6));
      const piece = likeness.rising[face.frame], tremble = face.frame < 2 ? Math.sin(t * 1.9) * 0.8 : 0;
      // (it comes up out of the ground: what of it is not out yet is not seen)
      ctx.save();
      ctx.beginPath();
      ctx.rect(face.at.x - 80 * large, face.at.y - 90 * large, 160 * large, 91 * large);
      ctx.clip();
      pbFxPieceAt(ctx, piece, { x: face.at.x + tremble, y: face.at.y + (1 - face.up) * 50 * large }, large, { flip: Math.cos(user.ang) < 0 });
      ctx.restore();
    },
  });
  try {
    // Its eyes flash red...
    for (let i = 0; i < GATHER; i++) {
      if (pbLmCanHit(target)) user.face(pbLmAngle(user, target));
      pbGgPlay(user, 'Glower', i, 0, 4, 4);
      if (i === 10) pbGgEyesFlash(b, user);
      pbGgNight(b, (0.5 * i) / GATHER);
      yield;
    }
    if (!pbLmCanHit(target)) return;
    // ... and its face rises before the target, as large as a wall.
    const side = Math.cos(pbLmAngle(target, user)) < 0 ? -1 : 1;
    face.at = { x: target.x + side * Math.max(0, Math.min(target.radius + 16 * large, Math.abs(user.x - target.x) - user.radius - 30 * large)), y: target.y + 2 };
    b.sfx('dbt_roar', 0.5, target.x, 0.8);
    b.sfx('ghost', 0.9, target.x, 0.5);
    b.shakeAdd(0.3);
    for (let i = 0; i < STANDS + FALLS; i++) {
      pbGgPlay(user, 'Looming', i, 1, 5, 5);
      face.up = Math.min(1, pbLmEaseOut(Math.min(1, (i + 1) / 10)));
      face.frame = i < STANDS ? Math.floor(i / 5) % 2 : Math.min(4, 2 + Math.floor((i - STANDS) / 5));
      if (i === 12 && pbLmCanHit(target)) {
        b.flash([200, 20, 30], 0.16, 5);
        pbLmSparks(b, pbLmBody(target), PB_GG_STOPS.fright, 12, [0.8, 2.6]);
        pbLmStage(b, target, 'spe', -2, 'SPEED');
      }
      if (i >= 12 && i < STANDS && !target.hidden) Object.assign(target, { sx: 0.93 + 0.04 * Math.sin(i * 2.4), sy: 1.06 });
      pbGgNight(b, 0.5 * Math.min(1, (STANDS + FALLS - i) / 20));
      yield;
    }
    pbTfRest(user);
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/* ----------------------------------------------------------------------------------------------------------------- Taunt */

/** It laughs out loud, and puts its tongue out at the target. */
function* pbGgMocks(b, user, target) {
  for (let i = 0; i < 36; i++) {
    if (pbLmCanHit(target)) user.face(pbLmAngle(user, target));
    pbGgPlay(user, 'Cackle', i, 0, 3, 4, true);
    if (i % 9 === 0) b.sfx('ghost', 0.4, user.x, 1.6 + 0.1 * (i % 2));
    yield;
  }
  b.sfx('splash', 0.35, user.x, 2);
  for (let i = 0; i < 26; i++) {
    pbGgPlay(user, 'LickFlurry', i, 3, 10, 3, true);
    yield;
  }
}

/** Taunt: `mocks` plays how it mocks the target. */
function* pbGgTaunt(b, user, target, move, { anger }, mocks = pbGgMocks, gloats = () => {}) {
  try {
    yield* mocks(b, user, target);
    pbTfRest(user);
    for (let i = 0; i < 22; i++) {
      gloats(user, i);
      if (i === 2 && !pbLmCanHit(target)) b.miss(target, move);
      else if (i === 2) {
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
