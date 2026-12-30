// Engine patch 110-purrloin-moves: Purrloin's tricks (what each shows: prelude.js). Each keeps its move's own rules: the reach, the damage,
// the stats that fall, how long the taunt and the love last.

/* ------------------------------------------------------------------------------------------------------------ Fake Tears */

function* pbPlFakeTears(b, user, target) {
  const WEEPS = 28, rng = b.vrng, size = pbPlSize(user); // prettier-ignore
  let clock = 0;
  const visual = pbPlVisual(b, {
    layer: 'depth',
    y: () => user.y + 0.5,
    draw: (ctx, t, age, { tears: { falls } }) => {
      if (user.hidden || clock > WEEPS + 7) return;
      const n = clock < 4 ? 0 : clock < 8 ? 1 : clock < WEEPS - 2 ? 2 + (Math.floor(clock / 3) % 3) : Math.min(7, 5 + Math.floor((clock - WEEPS + 2) / 4));
      pbFxPieceAt(ctx, falls[n], { x: user.x, y: user.y - user.z + 1 }, size, { flip: Math.cos(user.ang) < 0 });
    },
  });
  try {
    user.face(pbLmAngle(user, target));
    b.sfx('og11_dark_whoosh', 0.35, user.x, 1.5);
    b.sfx('splash', 0.3, user.x, 1.4);
    for (; clock < WEEPS; clock++) {
      pbZrHold(user, 'Weeps', clock < 3 ? 1 : 2 + (Math.floor(clock / 3) % 4));
      // (the tears patter down on either side of it)
      if (clock > 6)
        b.fx.add({ x: user.x + (clock % 2 ? 1 : -1) * rng.range(17, 27) * size, y: user.y + rng.range(-1, 2), z: 1, vx: rng.range(-0.6, 0.6), vy: rng.range(-0.2, 0.2), vz: rng.range(0.6, 1.5), grav: 0.14, life: rng.int(10, 18), size: rng.range(1, 1.8), size1: 0.6, stops: PB_PL_STOPS.water, shape: 'px' });
      yield;
    }
    if (pbLmCanHit(target)) {
      const at = pbLmBody(target);
      b.fx.add({ x: target.x, y: target.y, life: 26, size: 6, size1: 34, stops: PB_PL_STOPS.water, shape: 'ring', layer: 'ground', width: 2, squash: 0.45 });
      pbLmSparks(b, at, PB_PL_STOPS.water, 10, [1, 3]);
      b.sfx('ar35md_leaf_whirl', 0.3, target.x, 1.6);
      pbLmStage(b, target, 'spd', -2, 'SP. DEF');
    }
    // It was all put on.
    for (let i = 0; i < 18; i++, clock++) {
      if (i < 4) pbZrHold(user, 'Weeps', 7);
      else pbZrHold(user, 'Giggles', Math.min(5, Math.floor((i - 4) / 2.4)));
      yield;
    }
    pbTfRest(user);
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
} // prettier-ignore

/* ----------------------------------------------------------------------------------------------------------------- Taunt */

/** It shows off its loot, gold glinting in its arms. */
function* pbPlShowsLoot(b, user, target, ticks = 5) {
  const facing = { way: pbLmAngle(user, target) }, rng = b.vrng, size = pbPlSize(user); // prettier-ignore
  b.sfx('twinkle', 0.5, user.x, 1.4);
  for (let i = 0; i < 12 * ticks; i++) {
    facing.way = pbLmTurnTo(user, target, facing.way, 0.3);
    pbZrHold(user, 'ShowsLoot', Math.floor(i / ticks));
    if (i % 5 === 0) {
      const { x, y } = pbLmBody(user);
      b.fx.add({ x: x + rng.range(-9, 13) * size * (Math.cos(user.ang) < 0 ? -1 : 1), y: y + rng.range(-12, 8) * size, life: rng.int(10, 16), size: 2.6, size1: 0.4, stops: PB_PL_STOPS.gold, shape: 'star', glow: 1 });
    }
    if (i === 7 * ticks) b.sfx('twinkle', 0.35, user.x, 1.8);
    yield;
  }
} // prettier-ignore

function* pbPlTaunt(b, user, target, move, helpers) {
  yield* pbGgTaunt(b, user, target, move, helpers, pbPlShowsLoot, (_, i) => pbZrHold(user, 'Giggles', Math.min(5, Math.floor(i / 3.5))));
  pbTfRest(user);
}

/* ----------------------------------------------------------------------------------------------------------- Sand Attack */

function* pbPlSandAttack(b, user, target) {
  const KICKS = 8, rng = b.vrng, size = pbEffectScale(user.spec, {}); // prettier-ignore
  let kicked = -1, foot = null;
  const visual = pbPlVisual(b, {
    layer: 'depth',
    y: () => user.y + 1,
    draw: (ctx, t, age, { sand }) => {
      if (kicked < 0 || kicked > 10 || !foot) return;
      const isLeft = Math.cos(user.ang) < 0;
      pbFxPieceAt(ctx, sand.kick[kicked < 5 ? 0 : 1], foot, size * (0.9 + 0.12 * kicked), { flip: isLeft, alpha: (11 - kicked) / 5 });
    },
  });
  /** A puff of sand at (x, y), as high above the ground as `z`. */
  const puff = (x, y, vx, vy, big, life) =>
    b.fx.add({ x, y, vx, vy, drag: 0.05, life, size: big * 0.5, size1: big, stops: PB_PL_STOPS.sand, shape: 'pxpuff', add: false });
  try {
    user.face(pbLmAngle(user, target));
    for (let i = 0; i < KICKS; i++) {
      pbZrHold(user, 'KicksSand', i < 4 ? 0 : 1);
      yield;
    }
    b.sfx('dash', 0.5, user.x, 1.3);
    b.sfx('og11_stomp', 0.4, user.x, 1.2);
    const { x, y } = pbPlPaw(user), way = pbLmAngle(user, target), body = pbLmBody(target); // prettier-ignore
    foot = { x, y: user.y + 1 };
    const isSeen = pbLmCanHit(target), far = isSeen ? Math.hypot(body.x - x, body.y - y) : 80; // prettier-ignore
    const up = Math.atan2((isSeen ? body.y : y - 6) - y, (isSeen ? body.x : x + Math.cos(way) * 80) - x);
    for (let i = 0; i < 20; i++) {
      kicked = i;
      pbZrHold(user, 'KicksSand', i < 7 ? 2 : i < 13 ? 3 : 4);
      if (i < 7)
        for (let n = 0; n < 4; n++) {
          const a = up + rng.range(-0.24, 0.24), speed = far / rng.range(8, 13); // prettier-ignore
          if (n < 2) puff(x, y, Math.cos(a) * speed * 1.2, Math.sin(a) * speed * 1.2, rng.range(6, 11) * size, rng.int(14, 22));
          else b.fx.add({ x, y, vx: Math.cos(a) * speed * 1.3, vy: Math.sin(a) * speed * 1.3 - 0.3, grav: 0, life: rng.int(10, 16), size: rng.range(1, 2) * size, size1: 0.6, stops: PB_PL_STOPS.sand, shape: 'px', add: false });
        }
      // the cloud closes round the foe
      if (i === 6 && pbLmCanHit(target)) {
        const wide = Math.max(target.radius, 8), at = pbLmBody(target); // prettier-ignore
        for (let n = 0; n < 16; n++) {
          const a = rng.range(0, Math.PI * 2), r = rng.range(0.2, 1); // prettier-ignore
          puff(at.x + Math.cos(a) * wide * r, at.y + Math.sin(a) * target.bodyH * 0.45 * r, Math.cos(a) * 0.5, Math.sin(a) * 0.3 - 0.15, rng.range(0.45, 0.8) * Math.min(30, wide + 4), rng.int(24, 40));
        }
        pbLmStage(b, target, 'acc', -1, 'ACCURACY');
        b.sfx('steam', 0.3, target.x, 1.2);
      }
      yield;
    }
    pbTfRest(user);
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
} // prettier-ignore

/* ------------------------------------------------------------------------------------------------------------ Dark Pulse */

function* pbPlDarkPulse(b, user, target, move, { glow }) {
  const GATHERS = 28, COUNT = 5, GAP = 12, TRAIN = 3, SPEED = 5.6, REACH = 270, OPENS = 18, size = pbEffectScale(user.spec, {}), rings = [], orb = { power: 0 }; // prettier-ignore
  const mouth = () => {
    const { x, y } = user.pt('head'), way = pbLmAngle(user, target); // prettier-ignore
    return { x: x + Math.cos(way) * 7 * size, y: y + Math.sin(way) * 5 * size };
  };
  const visual = pbPlVisual(b, {
    layer: 'top',
    owner: 'arena',
    draw: (ctx, t, age, { pulse }) => {
      if (orb.power > 0.02 && !user.hidden) {
        const at = mouth();
        glow(ctx, at.x, at.y, 22 * size * orb.power, [130, 50, 230], 0.6);
        pbFxPieceAt(ctx, pulse.rings[orb.power < 0.45 ? 0 : 1], at, size * (0.5 + 0.35 * orb.power), { angle: t * 0.09 });
      }
      for (const { x, y, way, far, opened, big } of rings) {
        // (a ring in flight is seen aslant; where it lands it opens to the full)
        if (opened >= OPENS) continue;
        const u = opened / OPENS, wide = opened < 0 ? 0.5 : 0.5 + 0.5 * Math.min(1, u * 4); // prettier-ignore
        const k = size * (0.3 + 0.32 * Math.min(1, far / 90)) * (big ? 1.25 : 1) * (1 + 0.8 * Math.max(0, u));
        glow(ctx, x, y, 34 * k, [120, 40, 220], 0.35 * (1 - Math.max(0, u)));
        ctx.save();
        ctx.globalAlpha *= Math.min(1, 2.2 * (1 - Math.max(0, u)));
        ctx.imageSmoothingEnabled = false;
        ctx.translate(x, y);
        ctx.rotate(way);
        ctx.scale(k * wide, k);
        pbFxPiece(ctx, opened < 0 ? pulse.rings[far < 24 ? 1 : 2 + (Math.floor(far / 14) % 2)] : pbFxOnce(pulse.rings.slice(2), u));
        ctx.restore();
      }
    },
  });
  let hasHit = false;
  try {
    b.sfx('ghost', 0.9, user.x, 0.5);
    b.sfx('psy_loop', 0.7, user.x, 0.5);
    b.sfx('og11_dark_whoosh', 0.4, user.x, 0.6);
    let way = user.ang;
    for (let i = 0; i < GATHERS; i++) {
      way = pbLmTurnTo(user, target, way, 0.25);
      pbZrHold(user, 'Sneaks', Math.min(3, Math.floor(i / 6)));
      orb.power = pbLmChargeGrowth(i, GATHERS);
      pbLmInflow(b, mouth(), PB_PL_STOPS.shade, { near: 16, far: 38 });
      pbGgNight(b, 0.45 * orb.power);
      yield;
    }
    b.threat(user, target, 'proj', rings);
    for (let i = 0; i < 116; i++) {
      const isFiring = i < COUNT * GAP;
      if (isFiring && pbLmCanHit(target)) user.face(pbLmAngle(user, target));
      // (rings all the way; every fourth of them strikes)
      if (isFiring && i % TRAIN === 0) {
        const from = mouth(), to = pbLmBody(target); // prettier-ignore
        rings.push({ ...from, way: Math.atan2(to.y - from.y, to.x - from.x), far: 0, opened: -1, strikes: i % GAP === 0, big: i / GAP === COUNT - 1 });
      }
      if (isFiring && i % GAP === 0) {
        b.sfx('ghost', 0.6, user.x, 0.6 + (0.06 * i) / GAP);
        b.sfx('og11_dark_whoosh', 0.45, user.x, 0.55 + (0.05 * i) / GAP);
        b.shakeAdd(0.2);
      }
      orb.power = isFiring ? 0.55 + 0.3 * (1 - (i % GAP) / GAP) : Math.max(0, orb.power - 0.08);
      pbZrHold(user, 'Yowls', isFiring ? 3 + (Math.floor(i / 4) % 3) : i < COUNT * GAP + 8 ? 6 : 7);
      for (const ring of rings) {
        if (ring.opened >= 0) {
          ring.opened++;
          continue;
        }
        ring.far += SPEED;
        ring.x += Math.cos(ring.way) * SPEED;
        ring.y += Math.sin(ring.way) * SPEED;
        const at = pbLmBody(target);
        if (!target.hidden && Math.hypot(ring.x - at.x, ring.y - at.y) < target.radius * 0.7 + 9) {
          ring.opened = ring.strikes ? 0 : OPENS;
          if (!ring.strikes) continue;
          hasHit = true;
          b.hit(user, target, move, ring.big ? { frac: 0.28, kb: 3, kbAng: ring.way, hitstop: 11, shake: 0.6, punch: 0.14, fx: 'dark', flinch: 0.2, burst: false } : { frac: 0.18, kb: 2, kbAng: ring.way, hitstop: 5, shake: 0.45, fx: 'ghost', stream: true, flinch: 0.04 });
          pbLmSparks(b, at, PB_PL_STOPS.shade, ring.big ? 16 : 8, [1.4, 4.2]);
        } else if (ring.far > REACH) ring.opened = OPENS;
      }
      pbGgNight(b, 0.45);
      if (!isFiring && rings.every(({ opened }) => opened >= OPENS)) break;
      yield;
    }
    if (!hasHit) b.miss(target, move);
    pbTfRest(user);
    for (let i = 0; i < 6; i++) yield;
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
} // prettier-ignore

/* ------------------------------------------------------------------------------------------------------------ Play Rough */

/** What Mawile's Play Rough (patch 71) looks like when Purrloin does it: PB_MW_ROMP says what each does. */
const PB_PL_ROMP = {
  visual: pbPlVisual,
  giggles: (user, i) => pbZrHold(user, 'Wiggles', Math.floor(i / 2.4) % 8),
  runs: pbPlRuns,
  pounces: (user, i) => pbZrHold(user, 'Pounces', Math.min(3, Math.floor(i / 2))),
  looksOut: [['TailWhirl', 5], ['Pounces', 2], ['TurnClaw', 3], ['Tumbles', 2], ['Pounces', 4], ['TailWhirl', 7]],
  leapsOff: (user, i) => pbZrHold(user, 'LeapsOff', Math.min(7, Math.floor(i / 2))),
}; // prettier-ignore
function* pbPlPlayRough(b, user, target, move, helpers) {
  yield* pbMwPlayRough(b, user, target, move, helpers, PB_PL_ROMP);
}

/* --------------------------------------------------------------------------------------------------------------- Attract */

function* pbPlAttract(b, user, target, move, helpers) {
  yield* pbLpAttract(b, user, target, move, helpers);
  if (target.fainted || target.stagger < 40) return; // (it has not fallen for it)
  const SHOWS = 30, size = pbPlSize(user); // prettier-ignore
  let i = 0;
  const visual = pbPlVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, { heart }) => {
      const { x, y } = pbPlPaw(user), beats = 1.5 + 0.35 * Math.abs(Math.sin(i * 0.3)); // prettier-ignore
      helpers.glow(ctx, x, y - 6 * size, 13 * size, [255, 140, 200], 0.5);
      pbFxPieceAt(ctx, heart.won[Math.floor(i / 4) % 2], { x, y: y - 6 * size }, size * beats);
    },
  });
  try {
    b.sfx('twinkle', 0.5, user.x, 1.5);
    for (; i < SHOWS; i++) {
      pbZrHold(user, 'Struts', Math.min(6, Math.floor(i / 4)));
      if (i % 4 === 0) pbLpSparkle(b, pbPlPaw(user));
      yield;
    }
    pbTfRest(user);
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
} // prettier-ignore
