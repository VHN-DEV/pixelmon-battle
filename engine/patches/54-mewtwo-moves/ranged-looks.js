// Engine patch 54-mewtwo-moves: Mewtwo's looks of the moves from afar (what each shows: prelude.js). Each keeps its move's own rules:
// the reach, the shares of the damage and what else the engine's version does. (b.hit's fx is 'dark' where the sheets' own burst shows
// the blow: the engine's lightest, a few streaks. Its 'psychic' covers the target in white rings.)

const PB_MT_GLOW = { cyan: [90, 230, 255], violet: [150, 80, 255], gold: [255, 190, 70], pink: [240, 109, 248] };

/** Whether `target` can still be reached by a move with reach `range` (a little beyond where it may be started from). */
const pbMtInReach = (user, target, range) => pbLmCanHit(target) && pbLmDistance(user, target) <= range[1] + 40 + target.radius;

/** Mewtwo's eyes flash as it calls on its power. */
function pbMtEyes(b, user) {
  b.glint?.(user);
  b.sfx('e18_eyeflash', 0.5, user.x);
}

/* ----------------------------------------------------------------------------------------------------------- Shadow Ball */

function* pbMtShadowBall(b, user, target, move, { glow }) {
  const isShadow = pbMtIsShadow(user), k = pbMtScale(user), rng = b.vrng, radius = (isShadow ? 17 : 13.5) * k;
  const stops = isShadow ? PB_MT_STOPS.gold : PB_MT_STOPS.dark, past = []; // where the ball has just been
  let flown = 0;
  yield* pbLmChargedOrb(b, user, target, move, glow, {
    from: (state) => {
      const hand = pbMtHand(user), ahead = 0.8 * radius * state.k; // before its hands, so that it leaves its face free
      return { x: hand.x + Math.cos(state.facing) * ahead, y: hand.y + Math.sin(state.facing) * ahead * 0.5 + 2 * k };
    },
    gather: 34,
    radius,
    speed: 5,
    stops,
    follow: 24,
    hit: { frac: 1, kb: 3.4, hitstop: 10, shake: 0.8, punch: 0.14, fx: 'ghost' },
    gatherSfx: [['ghost', 0.8, 0.8], ['psy_loop', 0.3, 0.7]],
    fireSfx: [['fireball_launch', 0.7, 1.3], ['ghost', 0.6, 1.3]],
    onGather: (i) => pbMtHold(user, 'TwinPalm', Math.min(3, Math.floor(i / 5))), // both hands drawn back round the ball
    hold: (f) => pbMtHold(f, 'TwinPalm', 4),
    onFly: (p) => {
      flown++;
      if (flown < 24) pbMtHold(user, 'TwinPalm', flown < 3 ? 4 : flown < 18 ? 5 + (Math.floor(flown / 4) % 2) : 7);
      past.push({ x: p.x, y: p.y });
      if (past.length > 9) past.shift();
      b.fx.add({ x: p.x + rng.range(-0.6, 0.6) * radius, y: p.y + rng.range(-0.6, 0.6) * radius, vy: -0.2, life: rng.int(12, 22), size: rng.range(1.6, 3), size1: 0.4, stops, shape: 'px', glow: 0.6 });
    },
    drawOrb: (ctx, p, r, t, state) => {
      if (!PB_MT_FX.ready) return;
      const ball = pbFxFrame(PB_MT_FX.shadowBall[isShadow ? 'dark' : 'ball'], t, 3);
      if (state.flying) for (const n of [2, 5, 8]) if (past[past.length - 1 - n]) pbFxPieceAt(ctx, ball, past[past.length - 1 - n], k * (1 - n * 0.06), { alpha: 0.5 - n * 0.05 });
      glow(ctx, p.x, p.y, r * 2.4, isShadow ? PB_MT_GLOW.gold : PB_MT_GLOW.violet, 0.45);
      pbFxPieceAt(ctx, ball, p, (k * r) / radius);
    },
    onHit: (dealt, at) => {
      b.sfx('skull_impact', 0.7, target.x, 0.9);
      pbMtBurst(b, 'burst.dark', { x: pbLmLerp(at.x, pbLmBody(target).x, 0.5), y: pbLmLerp(at.y, pbLmBody(target).y, 0.5) }, { k: k * 1.15, ticks: 5, grow: 0.15 });
      pbLmBurst(b, target, { stops: PB_MT_STOPS.dark, count: 22, ring: 48, speed: [0.8, 3.2] });
    },
  });
}

/* --------------------------------------------------------------------------------------------------------------- Psychic */

/** How high it lifts the target, and for how many ticks it squeezes it there. */
const PB_MT_PSYCHIC = { height: 34, ticks: 50 };

/** What of Psychic is Mewtwo's (Reuniclus's: patch 117): its pose `n` (0 to 2 it reaches out, 3 and 4 in turn it holds the target, 5 it slams it
 *  down), and its hand, where its power gathers; left out, the power gathers in its body. */
const PB_MT_GRIP = { poses: (user, n) => pbMtHold(user, 'MindGrip', n), hand: (user) => pbMtHand(user) };

function* pbMtPsychic(b, user, target, move, { glow }, look = PB_MT_GRIP) {
  const k = pbMtScale(user), rng = b.vrng, grip = { star: -1, light: 0 };
  let facing = pbLmAngle(user, target), held = false, dealt = 0;
  const vis = pbMtVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, fx) => {
      if (user.hidden) return;
      const hand = look.hand?.(user);
      if (hand && grip.light > 0) glow(ctx, hand.x, hand.y, 15 * k * grip.light, PB_MT_GLOW.cyan, 0.6 * grip.light);
      if (hand && grip.star >= 0 && grip.star < 15) pbFxPieceAt(ctx, pbFxOnce(fx.star.eight, grip.star / 15), hand, k);
      if (held && !target.hidden) glow(ctx, pbLmBody(target).x, pbLmBody(target).y, target.bodyH * 0.9, PB_MT_GLOW.cyan, 0.35 + 0.1 * Math.sin(t * 0.4));
    },
  });
  const hit = (frac, how) => (dealt += b.hit(user, target, move, { frac, kbAng: facing, fx: 'dark', ...how }) || 0);
  try {
    // Its eyes light up, it holds out its hand...
    pbMtEyes(b, user);
    b.sfx('lg13r3d_psy_gather', 0.6, user.x);
    for (let i = 0; i < 22; i++) {
      look.poses(user, Math.min(2, Math.floor(i / 5)));
      facing = pbLmTurnTo(user, target, facing, 0.25);
      grip.light = pbLmChargeGrowth(i, 22);
      pbLmInflow(b, (look.hand || pbLmBody)(user), PB_MT_STOPS.cyan, { near: 8, far: 22 });
      b.dimT = 0.25 * Math.min(1, i / 10);
      yield;
    }
    // ...and takes hold of the target, which cannot break free unless it guards itself or has got away.
    if (!pbMtInReach(user, target, move.range)) {
      if (!target.hidden) pbLmSay(b, target, 'BROKE FREE!', '#ffb0e8');
      b.miss(target, move);
      pbLmReleaseShot(user);
      for (let i = 0; i < 16; i++) yield;
      return;
    }
    held = true;
    b.sfx('d18th_psy_grip', 0.9, target.x, 0.9);
    b.sfx('dbk_psy_lift', 0.7, target.x);
    const { height, ticks } = PB_MT_PSYCHIC, at = { x: target.x, y: target.y };
    for (let i = 0; i < ticks && pbLmCanHit(target); i++) {
      look.poses(user, 3 + (Math.floor(i / 5) % 2));
      grip.star = i;
      const shake = i > 22 ? Math.sin(i * 1.9) * 1.6 : 0; // it is squeezed
      pbLsCarry(b, target, at.x + shake, at.y, height * pbLmEaseOut(Math.min(1, (i + 1) / 20)) + 1.5 * Math.sin(i * 0.25));
      target.tilt = 0.12 * Math.sin(i * 0.3);
      pbMtRim(target, PB_MT_GLOW.cyan);
      if (i % 11 === 4) pbMtRing(b, target, k, { closing: true });
      if (i % 3 === 0) b.fx.add({ x: target.x + rng.range(-14, 14), y: target.y, z: target.z + rng.range(0, target.bodyH), vz: rng.range(0.4, 1.2), life: rng.int(12, 20), size: rng.range(1.2, 2.2), stops: PB_MT_STOPS.cyan, shape: 'px', glow: 1 });
      if (i === 28) hit(0.35, { kb: 0, hitstop: 5, shake: 0.35, stream: true });
      b.dimT = 0.25;
      yield;
    }
    // A sweep of its hand slams it down.
    look.poses(user, 5);
    b.sfx('dbvb_psy_shove', 0.8, user.x, 0.95);
    for (let i = 1; i <= 6 && pbLmCanHit(target); i++) {
      pbLsCarry(b, target, at.x, at.y, height * (1 - (i / 6) ** 2));
      target.afterimage(PB_MT_GLOW.cyan, 7);
      yield;
    }
    held = false;
    target.tilt = 0;
    if (pbLmCanHit(target)) {
      Object.assign(target, { z: 0, vz: 0, stagger: 12, sx: 1.3, sy: 0.7 });
      hit(0.65, { kb: 1.2, hitstop: 13, shake: 1, punch: 0.24 });
      b.sfx('skull_impact', 0.8, target.x, 0.8);
      b.sfx('og11_quake_sub', 0.5, target.x);
      b.decals.crater(target.x, target.y + 1, 9);
      for (let n = 0; n < 5; n++) b.decals.crack(target.x, target.y + 1, rng.range(9, 16), rng.range(0, Math.PI * 2));
      b.flash([200, 245, 255], 0.16, 5);
      pbMtRing(b, target, k * 1.5);
      pbLmBurst(b, target, { stops: PB_MT_STOPS.psychic, count: 20, ring: 56 });
      // (the engine's rules leave this one's lowered Sp. Def to the move: Hypno's)
      if (move.rkOwnSecondary && dealt > 0 && target.hp > 0 && b.rng.chance(0.1)) pbLmStage(b, target, 'spd', -1, 'SP. DEF');
    }
    if (!dealt) b.miss(target, move);
    for (let i = 10; i-- > 0; ) {
      grip.light = i / 10;
      yield;
    }
    pbLmReleaseShot(user);
    for (let i = 0; i < 8; i++) yield;
  } finally {
    vis.dead = true;
    user.freezeFrame = null;
    if (held) Object.assign(target, { vz: -2, tilt: 0 }); // interrupted: it falls
  }
}

/* ------------------------------------------------------------------------------------------------------------- Psystrike */

const PB_MT_ORBS = 8;

/** The sheet's pillar of light round (x, ground), `height` tall, `u` 0..1 of its one playing: piled up, its top fading out, its foot
 *  round as it stands on the ground (the sheet draws it straight from the side). */
function pbMtDrawPillar(ctx, fx, x, ground, height, u, t, k) {
  const frames = fx.pillar.light, last = frames.length - 1;
  // it opens in two frames, stands swirling, and closes in two
  const frame = u < 0.12 ? frames[Math.floor(u / 0.06)] : u > 0.86 ? frames[Math.min(last, 5 + Math.floor((u - 0.86) / 0.07))] : frames[2 + (Math.floor(t / 4) % 3)];
  const tall = frame.h * k, half = (frame.w * k) / 2, foot = half * 0.4;
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x, ground, half, foot, 0, 0, Math.PI);
  ctx.lineTo(x - half, ground - 2 * height);
  ctx.lineTo(x + half, ground - 2 * height);
  ctx.clip();
  for (let n = 0; n * tall < height; n++) {
    const alpha = Math.min(1, 1.5 * (1 - (n * tall) / height));
    pbFxPieceAt(ctx, frame, { x, y: ground + foot - n * (tall - k) }, k, { alpha, flip: n % 2 > 0 });
  }
  ctx.restore();
}

function* pbMtPsystrike(b, user, target, move, { glow }) {
  const k = pbMtScale(user), rng = b.vrng, orbs = Array.from({ length: PB_MT_ORBS }, () => ({ on: 0, turn: 0, flown: 0, x: 0, y: 0, way: 0, done: false }));
  let facing = pbLmAngle(user, target), spin = 0, dealt = 0;
  /** Its place on the ring round Mewtwo, tilted: the far side is behind it. */
  const place = (orb, n) => {
    orb.turn = spin + (n * Math.PI * 2) / PB_MT_ORBS;
    const c = pbLmBody(user), r = (user.radius + 20) * orb.on;
    Object.assign(orb, { x: c.x + Math.cos(orb.turn) * r, y: c.y - 6 * k + Math.sin(orb.turn) * r * 0.42 });
  };
  const drawOrbs = (isFront) => (ctx, t, age, fx) => {
    orbs.forEach((orb, n) => {
      if (orb.done || orb.on <= 0.02 || (orb.flown > 0 || Math.sin(orb.turn) >= 0) !== isFront) return;
      glow(ctx, orb.x, orb.y, 15 * k * orb.on, PB_MT_GLOW.violet, 0.6);
      pbFxPieceAt(ctx, fx.spark.small[0], orb, k * 0.9 * orb.on, { angle: (Math.floor((t + n * 3) / 3) % 4) * (Math.PI / 2) });
    });
  };
  const vis = [pbMtVisual(b, { layer: 'depth', y: () => user.y - 0.7, draw: drawOrbs(false) }), pbMtVisual(b, { layer: 'top', draw: drawOrbs(true) })];
  try {
    // Crouched, its eyes glowing, it draws its power up round it...
    pbMtEyes(b, user);
    b.sfx('psychic', 0.9, user.x, 0.7);
    b.sfx('beam_charge', 0.7, user.x, 0.6);
    for (let i = 0; i < 44; i++) {
      pbMtHold(user, 'ArmsOpen', i < 8 ? 0 : i < 16 ? 1 : i < 34 ? 2 : 3);
      facing = pbLmTurnTo(user, target, facing, 0.1);
      spin += 0.07;
      orbs.forEach((orb, n) => {
        const born = 4 + n * 4;
        orb.on = Math.max(0, Math.min(1, (i - born) / 10));
        place(orb, n);
        if (i === born) b.sfx('psychic', 0.2, user.x, 0.8 + n * 0.05);
      });
      if (i % 7 === 0) b.fx.add({ x: user.x, y: user.y, life: 22, size: 8, size1: 46, stops: PB_MT_STOPS.psychic, shape: 'ring', layer: 'ground', width: 1.8, squash: 0.5 });
      pbLmInflow(b, pbLmBody(user), PB_MT_STOPS.psychic, { near: 20, far: 48 });
      b.dimT = 0.35 * Math.min(1, i / 16);
      yield;
    }
    // ...throws its arms open, and the orbs fly at the target one after another.
    b.threat(user, target, 'proj', orbs[0]);
    b.sfx('m8b_psy_launch', 0.8, user.x, 0.9);
    b.punch(0.1);
    const share = 0.5 / PB_MT_ORBS;
    for (let i = 0; i < 90 && orbs.some((orb) => !orb.done); i++) {
      pbMtHold(user, 'ArmsOpen', 4 + (Math.floor(i / 6) % 2));
      spin += 0.07;
      const to = pbLmBody(target);
      orbs.forEach((orb, n) => {
        if (orb.done) return;
        if (i < n * 3) return void place(orb, n);
        if (!orb.flown++) orb.way = pbLmAngle(orb, to) + (n % 2 ? 0.8 : -0.8); // they swing out, then close in
        orb.way += pbLmWrap(pbLmAngle(orb, to) - orb.way) * Math.min(1, 0.12 + orb.flown * 0.02);
        orb.x += Math.cos(orb.way) * 6;
        orb.y += Math.sin(orb.way) * 6;
        if (orb.flown % 2 === 0) b.fx.add({ x: orb.x, y: orb.y, life: 12, size: 3, size1: 0.4, stops: PB_MT_STOPS.dark, shape: 'px', glow: 0.8 });
        if (pbLmDistance(orb, to) > target.radius * 0.7 + 4 && orb.flown < 50) return;
        orb.done = true;
        if (!pbLmCanHit(target)) return;
        dealt += b.hit(user, target, move, { frac: share, kb: 0.7, kbAng: orb.way, hitstop: 1, shake: 0.12, fx: 'dark', stream: true }) || 0;
        b.sfx('hit_light', 0.5, target.x, 0.9 + n * 0.04);
        pbMtBurst(b, 'spark.small', { x: orb.x, y: orb.y }, { k: k * 1.4, ticks: 4, grow: 0.4 });
      });
      b.dimT = 0.35;
      yield;
    }
    // A pillar of light bursts up under it.
    if (pbLmCanHit(target)) {
      const life = 46, wide = Math.max(k * 1.25, (target.radius * 2.2) / 62), at = { x: target.x, y: target.y };
      pbMtVisual(b, { layer: 'top', owner: 'arena', life, draw: (ctx, t, age, fx) => pbMtDrawPillar(ctx, fx, target.x, at.y, 240, age / life, t, wide) });
      b.sfx('m8b_psy_burst', 1, target.x, 0.9);
      b.sfx('explosion', 0.7, target.x, 0.9);
      for (let i = 0; i < 26; i++) {
        if (i === 6) {
          dealt += b.hit(user, target, move, { frac: 0.42, kb: 4.5, kbAng: facing, hitstop: 16, shake: 1.1, punch: 0.25, fx: 'dark', launch: 2.5 }) || 0;
          b.flash([214, 180, 255], 0.24, 7);
          b.decals.crater(target.x, target.y + 2, 9);
          pbLmBurst(b, target, { stops: PB_MT_STOPS.psychic, count: 30, ring: 72, speed: [1.2, 4.5] });
        }
        if (i % 2 === 0) b.fx.add({ x: target.x + rng.range(-18, 18), y: at.y, vz: rng.range(3, 7), life: rng.int(16, 26), size: rng.range(1.4, 2.6), stops: PB_MT_STOPS.psychic, shape: 'streak', stretch: 3, glow: 1 });
        b.shakeAdd(0.05);
        b.dimT = 0.35;
        yield;
      }
    } else if (!dealt) b.miss(target, move);
    pbLmReleaseShot(user);
    for (let i = 0; i < 16; i++) yield;
  } finally {
    for (const v of vis) v.dead = true;
    user.freezeFrame = null;
  }
}

/* ------------------------------------------------------------------------------------------------------------ Psycho Cut */

/** The dance's cuts: the pose's frame, the tick it is made, its crescents (pink, violet), its share of the damage. */
const PB_MT_CUTS = [
  { frame: 1, at: 0, arcs: ['pinkArc'], frac: 0.14 },
  { frame: 2, at: 7, arcs: ['violetArc'], frac: 0.14 },
  { frame: 3, at: 14, arcs: ['pinkArc'], frac: 0.14 },
  { frame: 4, at: 21, arcs: ['violetArc'], frac: 0.14 },
  { frame: 5, at: 32, arcs: ['pinkArc', 'violetArc'], frac: 0.44 },
];

/** What of Psycho Cut is Mewtwo's (Hypno's: patch 125): its cuts; its poses, as it gathers its power and `i` ticks into the cuts, the one at `now` made
 *  last; and what grows in its hands, `on` (0..1) of it there, `now` the crescents of the last cut; and a crescent as it flies. */
const PB_MT_CUTTER = {
  visual: pbMtVisual,
  cuts: PB_MT_CUTS,
  gathers: (user) => pbMtHold(user, 'BladeDance', 0),
  dances: (user, i, now) => pbMtHold(user, 'BladeDance', i > 40 ? 6 : now.frame),
  drawHands(ctx, fx, user, { on, now }, facing, k, glow) {
    // both while it stands with its arms crossed; then the one it cuts with, in the hand the poses mark
    const hand = pbMtHand(user), other = { x: 2 * pbLmBody(user).x - hand.x, y: hand.y };
    for (const blade of now || ['pinkArc', 'violetArc']) {
      const colour = blade === 'pinkArc' ? 'pink' : 'violet', at = now || colour === 'pink' ? hand : other;
      glow(ctx, at.x, at.y, 13 * k * on, PB_MT_GLOW[colour], 0.5);
      pbFxPieceAt(ctx, fx.blade[colour][0], at, k * 1.3 * on, { flip: Math.cos(facing) < 0 });
    }
  },
  drawCut(ctx, fx, cut, arc, how, k) {
    const { flip, angle } = pbFxToward(cut.way, arc === 'violetArc');
    pbFxPieceAt(ctx, fx.blade[arc][0], cut, k * cut.size, { ...how, flip, angle: angle + how.angle });
  },
}; // prettier-ignore

function* pbMtPsychoCut(b, user, target, move, { glow }, look = PB_MT_CUTTER) {
  const k = pbMtScale(user), rng = b.vrng, blades = { on: 0, now: null }, flying = [];
  let facing = pbLmAngle(user, target), dealt = 0, landed = 0;
  const vis = look.visual(b, {
    layer: 'top',
    draw: (ctx, t, age, fx) => {
      if (blades.on > 0.02 && !user.hidden) look.drawHands(ctx, fx, user, blades, facing, k, glow);
      for (const cut of flying)
        for (const arc of cut.arcs) look.drawCut(ctx, fx, cut, arc, { angle: cut.arcs.length > 1 ? (arc === 'pinkArc' ? 0.6 : -0.6) : cut.lean, alpha: cut.alpha }, k);
    },
  });
  try {
    // A dagger of light grows in each of its hands...
    b.sfx('psychic', 0.7, user.x, 1.2);
    b.sfx('blade', 0.6, user.x, 0.8);
    for (let i = 0; i < 24; i++) {
      look.gathers(user, i);
      facing = pbLmTurnTo(user, target, facing, 0.25);
      blades.on = pbLmChargeGrowth(i, 24);
      pbLmInflow(b, pbLmBody(user), i % 2 ? PB_MT_STOPS.psychic : PB_MT_STOPS.pink, { near: 14, far: 34 });
      b.dimT = 0.2 * Math.min(1, i / 10);
      yield;
    }
    // ...and it dances, a crescent of light flying off each cut.
    b.threat(user, target, 'proj');
    for (let i = 0; i < 100 && (i < 46 || flying.length); i++) {
      const now = look.cuts.filter((cut) => cut.at <= i).pop();
      if (i < 46) look.dances(user, i, now);
      blades.now = now.arcs;
      if (i >= 46) blades.on = Math.max(0, blades.on - 0.12);
      for (const cut of look.cuts)
        if (cut.at === i) {
          const from = pbLmBody(user), last = cut.arcs.length > 1;
          facing = pbLmTurnTo(user, target, facing, 1);
          flying.push({ ...cut, x: from.x + Math.cos(facing) * 14 * k, y: from.y + Math.sin(facing) * 14 * k, way: pbLmAngle(from, pbLmBody(target)), lean: rng.range(-0.5, 0.5), size: last ? 0.8 : 0.5, alpha: 1, flown: 0 });
          b.sfx('slash', last ? 0.9 : 0.6, user.x, last ? 0.9 : 1.2 + i * 0.01);
          b.sfx('whirl', 0.4, user.x, 1.4);
          pbLmStep(b, user, facing, 2);
        }
      for (const cut of [...flying]) {
        const to = pbLmBody(target), last = cut.arcs.length > 1, size = last ? 1.15 : 0.8;
        cut.flown++;
        cut.size = Math.min(size, cut.size + 0.05);
        if (!cut.struck) cut.way += pbLmWrap(pbLmAngle(cut, to) - cut.way) * 0.2;
        cut.x += Math.cos(cut.way) * 8;
        cut.y += Math.sin(cut.way) * 8;
        if (cut.struck || cut.flown > 26) cut.alpha -= 0.2; // it cuts through and fades
        if (cut.alpha <= 0) flying.splice(flying.indexOf(cut), 1);
        if (cut.struck || !pbLmCanHit(target) || pbLmDistance(cut, to) > target.radius + 8) continue;
        cut.struck = true;
        const got = b.hit(user, target, move, { frac: cut.frac, kb: last ? 3.5 : 0.8, kbAng: cut.way, hitstop: last ? 14 : 5, shake: last ? 0.9 : 0.3, punch: last ? 0.2 : 0.04, fx: 'dark', highCrit: true }) || 0;
        dealt += got;
        landed++;
        if (got <= 0) continue;
        pbLmSparks(b, to, cut.arcs[0] === 'violetArc' ? PB_MT_STOPS.psychic : PB_MT_STOPS.pink, last ? 22 : 9);
        pbMtBurst(b, 'star.four', to, { k: k * (last ? 1.8 : 1), ticks: 4, grow: 0.5, angle: cut.way });
        if (last) b.flash([250, 230, 255], 0.16, 5);
      }
      b.dimT = 0.2;
      yield;
    }
    if (!landed) b.miss(target, move);
    pbLmReleaseShot(user);
    for (let i = 0; i < 12; i++) yield;
  } finally {
    vis.dead = true;
    user.freezeFrame = null;
  }
}

/* ------------------------------------------------------------------------------------------------------- Expanding Force */

function* pbMtExpandingForce(b, user, target, move) {
  const k = pbMtScale(user), rng = b.vrng, isWide = !!move.rkExpand; // (on Psychic Terrain it reaches further: the engine's rule)
  let facing = pbLmAngle(user, target), dealt = 0;
  const waves = [], from = { x: user.x, y: user.y };
  const vis = pbMtVisual(b, {
    layer: 'ground',
    draw: (ctx, t, age, fx) => {
      // three rings one behind the other, spreading over the ground and breaking up at their reach
      for (const wave of waves) {
        const piece = fx.pulse.ring[wave.u < 0.5 ? 1 + (Math.floor(t / 4) % 2) : Math.min(5, 3 + Math.floor((wave.u - 0.5) * 6))];
        ctx.save();
        ctx.translate(from.x, from.y);
        ctx.scale(1, 0.55);
        pbFxPieceAt(ctx, piece, { x: 0, y: 0 }, (2 * wave.r) / piece.w, { alpha: 1.2 - wave.u, angle: wave.turn });
        ctx.restore();
      }
    },
  });
  try {
    // It gathers its power, crouched, the ground lighting up under it...
    pbMtEyes(b, user);
    b.sfx('dbk_psy_lift', 0.6, user.x);
    for (let i = 0; i < 24; i++) {
      pbMtHold(user, 'ArmsOpen', Math.min(2, Math.floor(i / 7)));
      facing = pbLmTurnTo(user, target, facing, 0.25);
      pbLmInflow(b, { x: user.x, y: user.y - 4 }, PB_MT_STOPS.psychic, { near: 24, far: 54, squash: 0.45 });
      if (i % 8 === 0) b.fx.add({ x: user.x, y: user.y, life: 16, size: 30, size1: 6, stops: PB_MT_STOPS.psychic, shape: 'ring', layer: 'ground', width: 2, squash: 0.5 });
      yield;
    }
    // ...and lets it out: rings of it spread until they reach the target.
    b.threat(user, target, 'proj');
    b.sfx('d18tf_psy_launch', 0.8, user.x, 0.9);
    b.sfx('dbmb_ring_surge', 0.6, user.x, 0.8);
    b.sfx('og11_quake_sub', isWide ? 0.45 : 0.25, user.x);
    Object.assign(from, { x: user.x, y: user.y });
    const gap = pbLmDistance(user, target) + target.radius, reach = isWide ? Math.max(gap + 40, 170) : gap + 6;
    let reached = false;
    for (let i = 0; i < 34; i++) {
      pbMtHold(user, 'ArmsOpen', 3 + (Math.floor(i / 5) % 3));
      if (i % 5 === 0 && i < 15) waves.push({ u: 0, r: 0, turn: (i * Math.PI) / 20 });
      for (const wave of waves) {
        wave.u = Math.min(1, wave.u + 1 / 18);
        wave.r = reach * pbLmEaseOut(wave.u);
      }
      while (waves[0]?.u >= 1) waves.shift();
      if (i % 2 === 0) b.shakeAdd(isWide ? 0.12 : 0.06);
      const front = waves.length ? Math.max(...waves.map((wave) => wave.r)) : reach;
      if (!reached && pbLmCanHit(target) && front >= pbLmDistance(from, target) - target.radius) {
        reached = true;
        const way = pbLmAngle(from, target), at = pbLmBody(target);
        dealt = b.hit(user, target, move, { frac: 1, kb: isWide ? 2 : 1.2, kbAng: way, hitstop: isWide ? 13 : 9, shake: isWide ? 0.7 : 0.45, punch: 0.16, fx: 'dark', launch: isWide ? 1.6 : 0.8 }) || 0;
        if (dealt > 0) {
          if (isWide) pbLmSay(b, target, 'EXPANDING FORCE!', '#ffa8e0');
          b.sfx('dbvb_psy_shove', 0.9, target.x, 0.85);
          pbMtRing(b, target, k * (isWide ? 1.7 : 1.25), { ticks: 4 });
          for (let n = 0; n < (isWide ? 6 : 4); n++) {
            const a = (n * Math.PI * 2) / (isWide ? 6 : 4) + 0.5, r = target.radius + 12;
            pbMtBurst(b, 'star.four', { x: at.x + Math.cos(a) * r, y: at.y + Math.sin(a) * r * 0.8 }, { k: k * rng.range(0.7, 1.1), ticks: 7, grow: 0.4 });
          }
          pbLmBurst(b, target, { stops: PB_MT_STOPS.psychic, count: isWide ? 28 : 18, ring: isWide ? 70 : 50 });
        }
      }
      yield;
    }
    if (!dealt) b.miss(target, move);
    pbLmReleaseShot(user);
    for (let i = 0; i < 10; i++) yield;
  } finally {
    vis.dead = true;
    user.freezeFrame = null;
  }
}

/* -------------------------------------------------------------------------------------------------------------- Psyshock */

const PB_MT_SPARKS = 7;

function* pbMtPsyshock(b, user, target, move, { glow, defenseRatio }) {
  const k = pbMtScale(user), rng = b.vrng, ball = { on: 0, at: null }, sparks = [];
  const strength = defenseRatio(target); // (it strikes the target's Defense: the engine's rule)
  let facing = pbLmAngle(user, target), dealt = 0, landed = 0;
  /** Over the raised hand, clear of the head. */
  const held = () => {
    const hand = pbMtHand(user);
    return { x: hand.x + Math.cos(facing) * 4 * k, y: hand.y - 15 * k * ball.on };
  };
  const drawBall = (ctx, fx, t, at, size) => {
    glow(ctx, at.x, at.y, 34 * k * size, PB_MT_GLOW.violet, 0.5);
    pbFxPieceAt(ctx, pbFxFrame(fx.orb.electric.slice(0, 7), t, 3), at, k * 0.8 * size);
  };
  const vis = pbMtVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, fx) => {
      if (ball.on > 0.02 && !user.hidden) drawBall(ctx, fx, t, ball.at || held(), ball.on);
      for (const spark of sparks) if (!spark.done) pbFxPieceAt(ctx, fx.spark.small[0], spark, k * 0.8, { angle: (Math.floor((t + spark.n * 2) / 3) % 4) * (Math.PI / 2) });
    },
  });
  try {
    // A crackling ball grows over its raised hand...
    pbMtEyes(b, user);
    b.sfx('m8b_psy_form', 0.75, user.x);
    b.sfx('elec_charge', 0.35, user.x, 0.8);
    for (let i = 0; i < 32; i++) {
      pbMtHold(user, 'HandRaise', i < 4 ? 0 : 1 + (Math.floor(i / 4) % 4));
      facing = pbLmTurnTo(user, target, facing, 0.2);
      ball.on = pbLmChargeGrowth(i, 32);
      pbLmInflow(b, held(), PB_MT_STOPS.dark, { near: 18, far: 36 });
      b.dimT = 0.25 * Math.min(1, i / 10);
      yield;
    }
    // ...it throws it...
    pbMtHold(user, 'HandRaise', 5);
    b.sfx('m8b_psy_launch', 0.85, user.x);
    const start = held(), p = (ball.at = { ...start, r: 20 * k }), split = Math.max(20, pbLmDistance(start, pbLmBody(target)) * 0.45);
    b.threat(user, target, 'proj', p);
    let way = pbLmAngle(p, pbLmBody(target)), gone = 0;
    while (gone < split) {
      way += pbLmWrap(pbLmAngle(p, pbLmBody(target)) - way) * 0.2;
      p.x += Math.cos(way) * 7;
      p.y += Math.sin(way) * 7;
      gone += 7;
      b.dimT = 0.25;
      yield;
    }
    // ...and it breaks into sparks, which close in on the target from all round, one after another.
    ball.on = 0;
    b.sfx('shatter', 0.5, p.x, 1.2);
    b.sfx('zap', 0.5, p.x, 0.9);
    pbMtBurst(b, 'star.four', { x: p.x, y: p.y }, { k: k * 1.6, ticks: 4, grow: 0.6 });
    for (let n = 0; n < PB_MT_SPARKS; n++) sparks.push({ n, x: p.x, y: p.y, way: way + ((n - 3) / 3) * 1.5, flown: 0, done: false });
    for (let i = 0; i < 60 && sparks.some((spark) => !spark.done); i++) {
      if (i > 6) pbMtHold(user, 'HandRaise', Math.min(7, 5 + Math.floor(i / 8)));
      const to = pbLmBody(target);
      for (const spark of sparks) {
        if (spark.done || spark.flown++ < 0) continue;
        const speed = i < 6 ? 5 - i * 0.6 : 6.5; // flung out, they slow, then close in
        if (i >= 6 + spark.n) spark.way += pbLmWrap(pbLmAngle(spark, to) - spark.way) * 0.35;
        else if (i >= 6) continue;
        spark.x += Math.cos(spark.way) * speed;
        spark.y += Math.sin(spark.way) * speed;
        b.fx.add({ x: spark.x, y: spark.y, life: 9, size: 2.4, size1: 0.3, stops: PB_MT_STOPS.dark, shape: 'px', glow: 0.8 });
        if (pbLmDistance(spark, to) > target.radius * 0.7 + 4 && spark.flown < 46) continue;
        spark.done = true;
        if (!pbLmCanHit(target)) continue;
        landed++;
        dealt += b.hit(user, target, move, { frac: 0.08 * strength, kb: 0.8, kbAng: spark.way, hitstop: 2, shake: 0.2, fx: 'dark', stream: true }) || 0;
        b.sfx('m8b_psy_hit', 0.5, target.x, 1.1 + spark.n * 0.04);
      }
      yield;
    }
    // What stuck to it goes off together.
    if (landed && pbLmCanHit(target)) {
      for (let i = 0; i < 6; i++) yield;
      dealt += b.hit(user, target, move, { frac: Math.max(0.12, 1 - 0.08 * landed) * strength, kb: 2.6, kbAng: way, hitstop: 11, shake: 0.8, punch: 0.16, fx: 'dark' }) || 0;
      b.sfx('m8b_psy_burst', 0.9, target.x);
      pbMtBurst(b, 'burst.dark', pbLmBody(target), { k: k * 1.1, ticks: 4, grow: 0.2, angle: rng.range(0, Math.PI) });
      pbLmBurst(b, target, { stops: PB_MT_STOPS.dark, count: 20, ring: 46, flash: [214, 180, 255] });
    }
    if (!dealt) b.miss(target, move);
    pbLmReleaseShot(user);
    for (let i = 0; i < 12; i++) yield;
  } finally {
    vis.dead = true;
    user.freezeFrame = null;
  }
}

/* ---------------------------------------------------------------------------------------------------------- Future Sight */

const PB_MT_LIGHTS = 5;

/** The balls of light come down out of the rift the engine opens over whoever stands there when the foreseen attack (`strike`) falls. */
function pbMtFallingLights(b, strike, k) {
  const FALL = 34;
  pbMtVisual(b, {
    layer: 'top',
    owner: 'arena',
    update: () => strike.done || b.tick > strike.at + 4,
    draw: (ctx, t, age, fx) => {
      const left = strike.at - b.tick, foe = b.fighters.find((f) => f && f.side === strike.side && pbLmCanHit(f));
      if (left > FALL || !foe) return;
      for (let n = 0; n < PB_MT_LIGHTS; n++) {
        const u = Math.min(1, (FALL - left - n * 2) / (FALL - 10)), to = pbLmBody(foe);
        if (u <= 0 || u >= 1) continue;
        const x = to.x + (n - 2) * 26 * (1 - u), y = to.y - 170 * (1 - u * u);
        for (const back of [0.16, 0.08, 0]) pbFxPieceAt(ctx, fx.orb.light[2], { x: to.x + (n - 2) * 26 * (1 - Math.max(0, u - back)), y: to.y - 170 * (1 - Math.max(0, u - back) ** 2) }, k * 0.7, { alpha: back ? 0.3 : 0 });
        pbFxPieceAt(ctx, pbFxFrame(fx.orb.light.slice(0, 5), t + n, 3), { x, y }, k * 0.8);
      }
    },
  });
}

function* pbMtFutureSight(b, user, target, move, { glow, foresee }) {
  const k = pbMtScale(user), lights = Array.from({ length: PB_MT_LIGHTS }, (_, n) => ({ n, on: 0, up: 0 }));
  /** Each floats in an arch over its head; then they rise out of sight. */
  const place = ({ n, up }) => {
    const c = pbLmBody(user), a = -Math.PI / 2 + ((n - 2) * 0.62);
    return { x: c.x + Math.cos(a) * (user.radius + 22) * (1 + up * 0.2), y: c.y + Math.sin(a) * (user.bodyH * 0.6 + 20) - up * up * 170 };
  };
  const vis = pbMtVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, fx) => {
      if (user.hidden) return;
      for (const light of lights) {
        if (light.on <= 0.02 || light.up >= 1) continue;
        const at = place(light), y = at.y + Math.sin(t * 0.12 + light.n) * 2;
        glow(ctx, at.x, y, 26 * k * light.on, [255, 220, 120], 0.45 * (1 - light.up));
        pbFxPieceAt(ctx, pbFxFrame(fx.orb.light.slice(0, 5), t + light.n * 4, 5), { x: at.x, y }, k * 0.75 * light.on, { alpha: 1 - light.up * 0.6 });
      }
    },
  });
  try {
    // Its hand raised, balls of light kindle over it one by one...
    pbMtEyes(b, user);
    b.sfx('psy_loop', 0.6, user.x, 0.7);
    user.face(pbLmAngle(user, target));
    for (let i = 0; i < 40; i++) {
      pbMtHold(user, 'HandRaise', i < 4 ? 0 : 1 + (Math.floor(i / 5) % 4));
      for (const light of lights) {
        const born = 4 + light.n * 5;
        light.on = Math.max(0, Math.min(1, (i - born) / 12));
        if (i === born) b.sfx('twinkle', 0.4, user.x, 0.9 + light.n * 0.08);
      }
      pbLmInflow(b, pbLmBody(user), PB_MT_STOPS.light, { near: 20, far: 44 });
      b.dimT = 0.25 * Math.min(1, i / 12);
      yield;
    }
    // ...and rise into the sky, to come down later.
    b.sfx('beam_charge', 0.5, user.x, 1.3);
    for (let i = 0; i < 30; i++) {
      for (const light of lights) light.up = Math.max(0, Math.min(1, (i - light.n * 2) / 20));
      b.dimT = 0.25 * (1 - i / 30);
      yield;
    }
    foresee(b, user, target.side, move);
    pbMtFallingLights(b, b.futures[b.futures.length - 1], k);
    const at = pbLmBody(user);
    b.text(at.x, at.y - 34, `${user.name} FORESAW AN ATTACK!`, { kind: 'status', color: '#ffa0e8', life: 60 });
    pbLmReleaseShot(user);
    for (let i = 0; i < 12; i++) yield;
  } finally {
    vis.dead = true;
    user.freezeFrame = null;
  }
}

/* --------------------------------------------------------------------------------------------------------------- Thunder */

// The storm's other clouds, which gather from both sides round the first: [sheet pixels beside it, above it, ticks after it].
const PB_MT_STORM_BANK = [[-46, 2, 13], [45, 4, 16], [-24, 8, 5], [25, 7, 9]]; // prettier-ignore

/** Whether Thunder strikes `target`: 7 times in 10, always in the rain (the engine's rule). */
const pbMtThunderHits = (b, user, target) =>
  b.weather?.kind === 'rain' || (b.weather?.kind === 'split' && b.weatherAt?.(target.x, target.y) === 'rain') || (b.rk && user.lockOnYT === target && b.tick <= (user.lockOnYTUntil ?? -1)) || b.rng.chance(0.7);

/**
 * @param {object} [helpers]
 * @param {{gather: Function, strike: Function, rest: Function, at: Function}} [act]  who calls it: its pose each tick (from 0) as the storm
 *   gathers, as it strikes and after that, and where on it the power gathers; left out, Mewtwo. For lightning that is not yellow its sparks
 *   (`stops`), its flash, its hits' `fx`, and what a piece of the storm is shown as (`shows`: Zeraora's, patch 95)
 */
function* pbMtThunder(b, user, target, move, helpers, act = {
  gather: (i) => pbMtHold(user, 'CallDown', i < 6 ? 0 : 1),
  strike: (i) => pbMtHold(user, 'CallDown', i < 3 ? 2 : 3),
  rest: (i) => pbMtHold(user, 'CallDown', i < 12 ? 3 : 4),
  at: () => pbMtHand(user),
}) {
  const rng = b.vrng, isSure = pbMtThunderHits(b, user, target);
  // The cloud hangs well over the target, however tall it is (it is drawn 150 sheet pixels up).
  const k = Math.max(pbMtScale(user), (target.z + target.bodyH * 1.4 + 26) / 150), storm = { x: target.x, y: target.y, part: 'cloud', since: 0 };
  const facing = pbLmAngle(user, target), stops = act.stops ?? PB_MT_STOPS.bolt, fx = act.fx ?? 'elec';
  let dealt = 0;
  const vis = pbMtVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, fx) => {
      // grown, a cloud flickers between its last two frames
      const frameAt = (frames, n, late = 0) => frames[n < frames.length ? n : frames.length - 1 - (Math.floor((t + late) / 6) % 2)];
      const since = b.tick - storm.since, isGoing = storm.part === 'breakUp', { x, y } = storm.bank ?? storm;
      for (const [beside, above, late] of PB_MT_STORM_BANK)
        if (age >= late) pbFxPieceAt(ctx, frameAt(fx.storm.cloud, Math.floor((age - late) / 4), late), { x: x + beside * k, y: y - above * k }, k, { alpha: isGoing ? 1 - since / 16 : 1 });
      const frames = fx.storm[storm.part], n = Math.floor(since / 4);
      if (!isGoing || n < frames.length) pbFxPieceAt(ctx, act.shows ? act.shows(frameAt(frames, n)) : frameAt(frames, n), storm, k);
    },
  });
  const turn = (part) => Object.assign(storm, { part, since: b.tick });
  turn('cloud');
  try {
    // At its call a storm cloud gathers over the target...
    user.face(facing);
    b.threat(user, target, 'proj', {});
    b.sfx('elec_charge', 0.8, user.x, 0.7);
    b.sfx('thunder', 0.4, target.x, 0.5);
    b.camWide = { x: target.x, y: target.y - 75 * k, l: 64 * k, t: 75 * k + 30, b: 75 * k + 20 };
    for (let i = 0; i < 46; i++) {
      act.gather(i);
      if (i < 38 && !target.hidden) {
        storm.x = pbLmLerp(storm.x, target.x, 0.2);
        storm.y = pbLmLerp(storm.y, target.y, 0.2);
      }
      if (i % 9 === 5) b.sfx('thunder', 0.15, storm.x, 1.6);
      if (i % 3 === 0) b.fx.add({ x: storm.x + rng.range(-50, 50) * k, y: storm.y - 150 * k, vy: rng.range(0.5, 2), life: 10, size: 1.6, stops, shape: 'streak', stretch: 2.5, glow: 1 });
      pbLmInflow(b, act.at(), stops, { near: 6, far: 20 });
      b.dimT = 0.3 * Math.min(1, i / 16);
      yield;
    }
    // ...and as its arm comes down, the lightning strikes (beside the target, if it misses) out of the clouds, which stay.
    storm.bank = { x: storm.x, y: storm.y };
    if (isSure && pbLmCanHit(target)) Object.assign(storm, { x: target.x, y: target.y });
    else if (!isSure) storm.x += b.rng.sign() * (target.radius + 24);
    turn('strike');
    b.sfx('zap', 0.9, storm.x);
    for (let i = 0; i < 12; i++) {
      act.strike(i);
      if (i === 4) {
        b.sfx('thunder', 1.2, storm.x);
        b.flash(act.flash ?? [255, 250, 210], 0.55, 8);
        b.shakeAdd(0.8);
        b.punch(0.2);
        b.decals.scorch(storm.x, storm.y, 10);
        for (let n = 0; n < 5; n++) b.decals.crack(storm.x, storm.y, rng.range(7, 14), rng.range(0, Math.PI * 2));
        b.fx.add({ x: storm.x, y: storm.y, life: 24, size: 6, size1: 100, stops, shape: 'ring', layer: 'ground', width: 3, squash: 0.5 });
        for (let n = 0; n < 20; n++) {
          const a = rng.range(0, Math.PI * 2), v = rng.range(1.5, 4.5);
          b.fx.add({ x: storm.x, y: storm.y, z: 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6, vz: rng.range(1, 3.5), grav: 0.2, life: rng.int(12, 20), size: 1.6, stops, shape: 'streak', stretch: 2.5, glow: 2 });
        }
        if (isSure && pbLmCanHit(target)) dealt += b.hit(user, target, move, { frac: 1, kb: 2, kbAng: facing, hitstop: 12, shake: 0.8, punch: 0.2, fx, status: { s: 'par', p: 0.3 } }) || 0;
        // whoever else stands where it strikes is caught by it
        for (const foe of pbLmFoesNear(b, user, target, storm, 70))
          if (foe !== target && foe.z < 20) b.hit(user, foe, move, { frac: 0.3, kb: 1, kbAng: pbLmAngle(storm, foe), hitstop: 4, fx });
      }
      yield;
    }
    turn('breakUp');
    b.camWide = null;
    if (!dealt) {
      const at = pbLmBody(target);
      if (!isSure) b.text(at.x, at.y - 30, 'MISSED!', { kind: 'status', color: '#c8c8c8', life: 40 });
      b.miss(target, move);
    }
    for (let i = 0; i < 20; i++) {
      act.rest(i);
      yield;
    }
    pbLmReleaseShot(user);
    for (let i = 0; i < 8; i++) yield;
  } finally {
    vis.dead = true;
    b.camWide = null;
    user.freezeFrame = null;
  }
}

/* ------------------------------------------------------------------------------------------------------------ Shock Wave */

/** Lightning's colours, its edge first: the sheets' electric aura's, and their bolt's. */
const PB_MT_BOLTS = { cyan: ['#008ab6', '#00ffff', '#e8ffff'], yellow: ['#e8a800', '#ffee4a', '#ffffff'] };

/** Lightning from `from` to `to` in pixels of `k` battle units: a crooked line whose legs are broken again and again, another one every 2
 *  ticks. `isThin`: one of the threads beside the main bolt. */
function pbMtDrawBolt(ctx, from, to, t, k, seed, isThin, colours) {
  const way = pbLmAngle(from, to), points = [from, to];
  let draw = Math.floor(t / 2) * 61 + seed * 977;
  for (let bend = pbLmDistance(from, to) * (isThin ? 0.2 : 0.13); bend > 1.6; bend *= 0.55)
    for (let i = points.length - 1; i > 0; i--) {
      const p = points[i - 1], q = points[i], off = (pbLmNoise(draw++) - 0.5) * 2 * bend;
      points.splice(i, 0, { x: (p.x + q.x) / 2 - Math.sin(way) * off, y: (p.y + q.y) / 2 + Math.cos(way) * off });
    }
  pbMtDrawLightning(ctx, points, k, isThin, colours);
}

/** Lightning along `points`, in pixels of `k` battle units. */
function pbMtDrawLightning(ctx, points, k, isThin, [edge, body, core] = PB_MT_BOLTS.cyan) {
  for (const [size, colour] of isThin ? [[2, edge], [1, body]] : [[5, edge], [3.5, body], [2, core]]) {
    ctx.fillStyle = colour;
    for (let i = 1; i < points.length; i++) {
      const p = points[i - 1], q = points[i], steps = Math.ceil(Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y)) / k);
      for (let s = 0; s < steps; s++) ctx.fillRect(Math.round(pbLmLerp(p.x, q.x, s / steps) / k) * k - (size * k) / 2, Math.round(pbLmLerp(p.y, q.y, s / steps) / k) * k - (size * k) / 2, size * k, size * k);
    }
  }
}

/** The sheet's electric aura round fighter `f`: crackling, then (from `u` 0 to 1) bursting away. */
const pbMtDrawElectric = (ctx, fx, f, t, k, u = 0) =>
  pbFxPieceAt(ctx, u > 0 ? fx.aura.electric[u < 0.5 ? 4 : 5] : pbFxFrame(fx.aura.electric.slice(0, 4), t, 3), pbLmBody(f), k * (1 + 0.25 * u), { alpha: 2 - 2 * u });

function* pbMtShockWave(b, user, target, move) {
  const k = pbMtScale(user), aura = { on: false, burst: 0 }, bolts = { on: false }, struck = { k: Math.max(k, target.bodyH / 38), until: 0 };
  const vis = pbMtVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, fx) => {
      if (aura.on && !user.hidden) pbMtDrawElectric(ctx, fx, user, t, k, aura.burst);
      if (bolts.on && !target.hidden) for (const seed of [2, 1, 0]) pbMtDrawBolt(ctx, pbLmBody(user), pbLmBody(target), t, k * 0.7, seed, seed > 0);
      if (b.tick < struck.until && !target.hidden) pbMtDrawElectric(ctx, fx, target, t, struck.k);
    },
  });
  try {
    // Lightning crackles round its body...
    user.face(pbLmAngle(user, target));
    b.sfx('elec_charge', 0.7, user.x, 1.3);
    aura.on = true;
    for (let i = 0; i < 18; i++) {
      pbMtHold(user, 'BodySpark', Math.min(3, Math.floor(i / 4)));
      pbLmInflow(b, pbLmBody(user), PB_MT_STOPS.cyan, { near: 16, far: 34 });
      yield;
    }
    // ...and leaps over to the target, which cannot get out of its way.
    b.sfx('zap', 1, target.x, 1.1);
    b.sfx('thunder', 0.4, target.x, 1.6);
    b.flash([190, 250, 255], 0.2, 4);
    bolts.on = true;
    for (let i = 0; i < 26; i++) {
      pbMtHold(user, 'BodySpark', 4 + (i > 12 ? 1 : 0));
      aura.burst = Math.min(1, (i + 1) / 12);
      if (i === 2 && pbLmCanHit(target)) {
        b.hit(user, target, move, { frac: 1, kb: 2, kbAng: pbLmAngle(user, target), hitstop: 7, shake: 0.4, fx: 'elec' });
        struck.until = b.tick + 22;
        pbLmSparks(b, pbLmBody(target), PB_MT_STOPS.cyan, 16);
      }
      if (i === 9) bolts.on = false;
      if (aura.burst >= 1) aura.on = false;
      yield;
    }
    pbLmReleaseShot(user);
    for (let i = 0; i < 6; i++) yield;
  } finally {
    vis.dead = true;
    user.freezeFrame = null;
  }
}
