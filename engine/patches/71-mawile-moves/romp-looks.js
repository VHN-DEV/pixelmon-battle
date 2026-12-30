// Engine patch 71-mawile-moves: Mawile's romp with the target, and how it mocks it (what each shows: prelude.js).

/* ------------------------------------------------------------------------------------------------------------ Play Rough */

/** What the romp looks like when Mawile does it; Purrloin's (patch 110) has the same fields. `looksOut`: what shows out of the cloud. */
const PB_MW_ROMP = {
  visual: pbMwVisual,
  giggles: (user, i) => pbGgPlay(user, 'Giggle', i, 0, 3, 5),
  runs: (user, i) => pbGgPlay(user, 'JawRun', i, 0, 2, 3, true),
  pounces: (user, i) => pbGgPlay(user, 'Pounce', i, 1, 2, 4),
  looksOut: [['JawRoll', 3], ['LeapBite', 1], ['RoughPlay', 1], ['JawSwing', 3], ['RoughPlay', 3], ['Whirling', 2]],
  leapsOff: (user, i) => (i < 10 ? pbGgPlay(user, 'SkyFlip', i, 0, 1, 5) : pbGgPlay(user, 'Bound', i - 10, 3, 4, 4)),
}; // prettier-ignore

function* pbMwPlayRough(b, user, target, move, { clash }, look = PB_MW_ROMP) {
  const k = pbMwSize(user), aim = { facing: pbLmAngle(user, target) }, ROMPS = 50, LEAPS = 8, size = pbMwCovers(user, target, 40);
  const BLOWS = { 13: 0.25, 27: 0.25, 43: 0.5 }; // (the move's own)
  const cloud = { at: null, size: 0, frame: 0, flip: false, alpha: 1 };
  const visual = look.visual(b, {
    layer: 'depth',
    y: () => (cloud.at ? cloud.at.y + 6 : user.y),
    draw: (ctx, t, age, { scuffle }) => {
      if (cloud.at && cloud.size > 0.02) pbFxPieceAt(ctx, scuffle.cloud[cloud.frame], { x: cloud.at.x, y: cloud.at.y + 4 * size }, size * cloud.size * (1 + 0.05 * Math.sin(t * 1.3)), { flip: cloud.flip, alpha: cloud.alpha });
    },
  });
  /** `count` puffs of dust out of (x, y), and now and then a star. */
  const dust = (x, y, count, speed) => {
    const rng = b.vrng;
    for (let n = 0; n < count; n++) {
      const a = rng.range(0, Math.PI * 2), v = rng.range(0.4, speed), isStar = n % 4 === 0;
      b.fx.add({ x: x + Math.cos(a) * 6 * k, y: y + Math.sin(a) * 4 * k, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - 0.3, drag: 0.05, life: rng.int(14, 26), size: isStar ? rng.range(2.4, 3.6) : rng.range(3, 5.5) * k, size1: isStar ? 1 : 0.8, stops: isStar ? PB_MW_STOPS.fairy : PB_MW_STOPS.dust, shape: isStar ? 'star' : 'pxpuff', add: isStar });
    }
  };
  let dealt = 0;
  try {
    // It giggles, looking as if it could not hurt a fly...
    b.sfx('nm3mawi_step', 0.5, user.x, 1.3);
    for (let i = 0; i < 18; i++) {
      aim.facing = pbLmTurnTo(user, target, aim.facing, 0.3);
      look.giggles(user, i);
      yield;
    }
    // ... runs over...
    if (!pbLmCanHit(target)) return;
    b.threat(user, target, 'dash');
    user.melee = true;
    const isNear = yield* pbLmChargeAt(b, user, target, aim, { speed: 6, ticks: 24, gap: 16, onStep: (i) => look.runs(user, i) });
    if (!isNear || !pbLmCanHit(target)) return void b.miss(target, move);
    if (target.melee && target.action) return clash(b, user, target);
    // ... and throws itself at the target, head over heels.
    b.sfx('nm3mawi_pounce', 0.8, user.x);
    const from = { x: user.x, y: user.y };
    user.ghost = true;
    for (let i = 1; i <= LEAPS; i++) {
      const u = i / LEAPS;
      look.pounces(user, i);
      Object.assign(user, { x: pbLmLerp(from.x, target.x - Math.cos(aim.facing) * 4, u), y: pbLmLerp(from.y, target.y - Math.sin(aim.facing) * 4, u), z: Math.sin(u * Math.PI) * 9 });
      yield;
    }
    user.z = 0;
    if (!pbLmCanHit(target)) return void b.miss(target, move);
    // They roll about in a cloud of dust: now this shows out of it, now that.
    b.sfx('nm3mawi_brawl', 1, target.x);
    dust(target.x, target.y - 6, 14, 2.6);
    let turn = Math.atan2(user.y - target.y, user.x - target.x);
    for (let i = 0; i < ROMPS; i++) {
      if (pbLmCanHit(target)) cloud.at = { x: target.x, y: target.y };
      Object.assign(cloud, { size: Math.min(1, cloud.size + 0.14), frame: i < 6 ? 0 : 1 + (Math.floor(i / 5) % 3), flip: Math.floor(i / 15) % 2 > 0 });
      turn += 0.34 + 0.1 * Math.sin(i * 0.7);
      const wide = 17 * size, [pose, n] = look.looksOut[Math.floor(i / 8) % look.looksOut.length];
      user.face(turn + Math.PI);
      pbMtHold(user, pose, n);
      Object.assign(user, { x: cloud.at.x + Math.cos(turn) * wide * 0.8, y: cloud.at.y + Math.sin(turn) * wide * 0.35, z: Math.abs(Math.sin(i * 0.45)) * 6 * k });
      if (pbLmCanHit(target)) Object.assign(target, { tilt: Math.sin(i * 0.8) * 0.18, sx: 1 + 0.05 * Math.sin(i * 1.3) });
      if (i % 4 === 0) dust(cloud.at.x, cloud.at.y - 8 * size, 3, 2.2);
      if (i % 6 === 2) b.sfx('nm3mawi_step', 0.3, target.x, b.vrng.range(1, 1.4));
      b.shakeAdd(0.02);
      if (BLOWS[i] && pbLmCanHit(target)) {
        const isLast = BLOWS[i] === 0.5;
        const blow = b.hit(user, target, move, { frac: BLOWS[i], kb: isLast ? 1.8 : 0.3, kbAng: aim.facing, hitstop: isLast ? 14 : 5, shake: isLast ? 0.9 : 0.3, punch: isLast ? 0.2 : 0.06, fx: isLast ? 'psychic' : undefined, burst: false, impact: isLast }) || 0;
        dealt += blow;
        if (blow) {
          b.sfx('nm3mawi_rough_hit', isLast ? 1 : 0.65, target.x, isLast ? 0.95 : 1.15);
          pbLmSparks(b, pbLmBody(target), PB_MW_STOPS.fairy, isLast ? 14 : 6, [1.4, 4]);
          if (isLast) b.flash([255, 224, 242], 0.1, 3);
        }
      }
      yield;
    }
    Object.assign(target, { tilt: 0, sx: 1 });
    if (!dealt) b.miss(target, move);
    else if (pbLmCanHit(target) && b.rng.chance(0.1)) pbLmStage(b, target, 'atk', -1, 'ATTACK');
    // It leaps out of it, turning over, and lands on its feet, and the dust settles.
    const start = { x: user.x, y: user.y }, away = aim.facing + Math.PI, far = user.radius + target.radius + 20;
    const end = { x: cloud.at.x + Math.cos(away) * far, y: cloud.at.y + Math.sin(away) * far };
    b.sfx('nm3mawi_pounce', 0.45, user.x, 1.3);
    user.face(aim.facing);
    for (let i = 0; i < 16; i++) {
      const u = (i + 1) / 16;
      look.leapsOff(user, i);
      pbLmStep(b, user, Math.atan2(end.y - user.y, end.x - user.x), pbLmDistance(user, end) / (17 - i));
      Object.assign(user, { z: Math.sin(u * Math.PI) * 16 });
      Object.assign(cloud, { frame: i < 8 ? 4 : 5, alpha: Math.min(1, (16 - i) / 8), size: 1 + 0.012 * i });
      yield;
    }
    user.z = 0;
    b.sfx('nm3mawi_step', 0.5, user.x, 0.9);
    pbTfRest(user);
    for (let i = 0; i < 10; i++) yield;
  } finally {
    visual.dead = true;
    Object.assign(user, { melee: false, ghost: false, freezeFrame: null, z: 0 });
    Object.assign(target, { tilt: 0, sx: 1, sy: 1 });
  }
}

/* ----------------------------------------------------------------------------------------------------------------- Taunt */

/** It giggles behind its hand, turns to us, and beckons; over its head a hand does the same, on a flash of white. */
function* pbMwBeckons(b, user, target) {
  const k = user.scale, FRAMES = [0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 5, 6, 7, 8, 9, 1, 0], TICKS = 3, side = Math.cos(pbLmAngle(user, target)) < 0 ? -1 : 1;
  for (let i = 0; i < 24; i++) {
    if (pbLmCanHit(target)) user.face(pbLmAngle(user, target));
    pbGgPlay(user, 'Giggle', i, 0, 3, 5, true);
    if (i % 8 === 0) b.sfx('nm3mawi_step', 0.35, user.x, 1.5 + 0.1 * (i % 3));
    yield;
  }
  b.sfx('twinkle', 0.5, user.x, 1.2);
  pbMwVisual(b, {
    layer: 'top',
    owner: 'arena',
    life: FRAMES.length * TICKS,
    draw: (ctx, t, age, { beckon }) => !user.hidden && user.anim !== 'Hurt' && pbFxPieceAt(ctx, beckon.hand[FRAMES[Math.floor(age / TICKS)]], { x: user.x + side * 21 * k, y: user.y - user.z - 26 * k }, k * 1.1, { flip: side < 0 }),
  });
  for (let i = 0; i < FRAMES.length * TICKS; i++) {
    pbGgPlay(user, 'Beckon', i, 0, 1, 10);
    yield;
  }
}

function* pbMwTaunt(b, user, target, move, helpers) {
  yield* pbGgTaunt(b, user, target, move, helpers, pbMwBeckons);
}
