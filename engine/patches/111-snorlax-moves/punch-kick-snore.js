// Engine patch 111-snorlax-moves: three more moves Snorlax uses in the anime. Mega Punch and Snore the engine lacked; its Mega Kick is
// Hitmonlee's, body and springy leg, so that Snorlax has a look of its own of it (what they show: prelude.js).

const PB_SX_STREAKS = [[0, [255, 255, 240], 1], [0.4, [255, 236, 150], 1], [1, [232, 180, 60], 0]]; // prettier-ignore
const PB_SX_BLUES = [[0, [255, 255, 255], 1], [0.4, [170, 226, 255], 1], [1, [70, 150, 240], 0]]; // prettier-ignore

/** What the others who have Mega Punch (Slowbro) or Mega Kick play for the sheet's poses. */
Object.assign(PB_MT_STAND_INS, { LongPush: ['Punch', 'Strike', 'Attack'], ShoulderRun: ['Walk', 'Idle'], SitsDown: ['Charge', 'Idle'], FlyingKick: ['Kick', 'Strike', 'Attack'] }); // prettier-ignore
Object.assign(PB_MT_BLOWS, { LongPush: 2, FlyingKick: 1 });

/** Runs at `target`, in the ticks it has for it, until it is `near` px from its body. */
function* pbSxRunsUp(b, user, target, facing, ticks, near) {
  for (let i = 0; i < ticks && pbLmCanHit(target); i++) {
    const gap = pbLmDistance(user, target) - user.radius - target.radius - near;
    if (gap <= 0) break;
    facing = pbLmTurnTo(user, target, facing, 0.3);
    pbLmStep(b, user, facing, Math.min(gap, 6, 2 + i * 0.6));
    user.freezeFrame = null; // (a stand-in walks)
    pbZrHold(user, 'ShoulderRun', 1 + (Math.floor(i / 3) % 4));
    if (i % 5 === 0) pbSxSplash(b, { x: user.x - Math.cos(facing) * 16 * user.scale, y: user.y + 2 }, 18 * user.scale);
    yield;
  }
  return pbLmCanHit(target) ? pbLmAngle(user, target) : facing;
}

/** The blow of its fist or foot: whether it meets `target`, a foe's blow, or nothing. */
function pbSxStrikes(b, user, target, move, { clash }, { goes, reach, how }) {
  if (!goes || !pbLmCanHit(target) || pbLmDistance(user, target) > user.radius + target.radius + reach) return void b.miss(target, move);
  if (target.melee && target.action) return void clash(b, user, target);
  return b.hit(user, target, move, { frac: 1, kbAng: pbLmAngle(user, target), fx: 'spark', ...how }) > 0;
}

/** Round its fist a ball of dark, glittering energy with a golden rim, `power` (0..1) strong. */
function pbSxStarBall(ctx, { x, y }, r, t, glow, alpha = 1) {
  if (r < 1 || alpha <= 0.02) return;
  glow(ctx, x, y, r * 2.8, [255, 232, 140], 0.6 * alpha);
  ctx.save();
  ctx.globalAlpha = alpha;
  const dark = ctx.createRadialGradient(x, y, 0, x, y, r);
  dark.addColorStop(0, 'rgba(255,255,255,1)');
  dark.addColorStop(0.16, 'rgba(150,130,80,0.95)');
  dark.addColorStop(0.45, 'rgba(46,38,30,0.92)');
  dark.addColorStop(1, 'rgba(26,20,18,0.85)');
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  // glitter shoots out of its middle, the light of its rim turns round it
  for (let n = 0; n < 18; n++) {
    const way = (n / 18) * Math.PI * 2 + t * 0.05, u = (t / 14 + pbLmNoise(n)) % 1; // prettier-ignore
    ctx.strokeStyle = pbLmRgba(n % 3 ? [255, 222, 120] : [255, 255, 255], 0.9 * (1 - u));
    ctx.lineWidth = Math.max(0.6, r * 0.07);
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(way) * r * (0.2 + 0.5 * u), y + Math.sin(way) * r * (0.2 + 0.5 * u));
    ctx.lineTo(x + Math.cos(way) * r * (0.4 + 0.55 * u), y + Math.sin(way) * r * (0.4 + 0.55 * u));
    ctx.stroke();
  }
  for (const [width, colour] of [
    [0.34, [255, 226, 110]],
    [0.16, [255, 252, 226]],
  ]) // prettier-ignore
  {
    ctx.strokeStyle = pbLmRgba(colour, 0.95);
    ctx.lineWidth = Math.max(0.8, r * width);
    ctx.beginPath();
    ctx.arc(x, y, r * (1 + 0.04 * Math.sin(t * 0.9)), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Ribbons of light wind in to (x, y) from `far` px away. */
function pbSxRibbons(ctx, { x, y }, near, far, t, colour, alpha) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.lineCap = 'round';
  for (let n = 0; n < 5; n++) {
    const u = (t / 20 + n / 5) % 1, starts = n * 2.4 + 0.4; // prettier-ignore
    for (let i = 0; i < 7; i++) {
      const [a, z] = [i, i + 1].map((step) => Math.min(1, u + step * 0.05)), spot = (k) => { const r = pbLmLerp(far, near, k), way = starts + k * 2.6; return [x + Math.cos(way) * r, y + Math.sin(way) * r * 0.8]; }; // prettier-ignore
      ctx.strokeStyle = pbLmRgba(i > 3 ? [255, 255, 250] : colour, alpha * Math.min(1, u * 5) * (0.3 + 0.1 * i));
      ctx.lineWidth = 0.6 + i * 0.4;
      ctx.beginPath();
      ctx.moveTo(...spot(a));
      ctx.lineTo(...spot(z));
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** What bursts where it struck: rays and a ring of light, `size` px wide. */
function pbSxImpact(b, at, size, colour, glow) {
  const LIFE = 20;
  b.visual({
    layer: 'top',
    owner: 'arena',
    life: LIFE,
    draw: (ctx, t, age) => {
      const u = age / LIFE, opens = pbLmEaseOut(Math.min(1, u * 1.5)), fades = Math.min(1, (1 - u) * 2); // prettier-ignore
      glow(ctx, at.x, at.y, size * 1.2, colour, 0.4 * fades);
      ctx.save();
      for (let n = 0; n < 14; n++) {
        const way = (n / 14) * Math.PI * 2 + 0.2, long = size * (0.5 + 0.55 * pbLmNoise(n + 3)) * opens, wide = 0.09 * (1 - u * 0.6); // prettier-ignore
        ctx.fillStyle = pbLmRgba(n % 2 ? [255, 255, 255] : colour, fades);
        ctx.beginPath();
        ctx.moveTo(at.x + Math.cos(way - wide) * long * 0.3, at.y + Math.sin(way - wide) * long * 0.3);
        ctx.lineTo(at.x + Math.cos(way) * long, at.y + Math.sin(way) * long);
        ctx.lineTo(at.x + Math.cos(way + wide) * long * 0.3, at.y + Math.sin(way + wide) * long * 0.3);
        ctx.fill();
      }
      ctx.strokeStyle = pbLmRgba([255, 255, 255], 0.9 * fades);
      ctx.lineWidth = Math.max(0.5, 5 * (1 - u));
      ctx.beginPath();
      ctx.arc(at.x, at.y, size * 0.75 * opens, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    },
  });
}

/** Snorlax draws back its fist, a ball of glittering energy grows round it, it runs up and drives it into the target. */
function* pbSxMegaPunch(b, user, target, move, helpers) {
  const GATHER = 32, k = user.scale, { glow } = helpers, goes = b.demo || b.rng.chance(0.85); // prettier-ignore
  let facing = pbLmAngle(user, target), power = 0, isDrawnBack = true, fades = 1; // prettier-ignore
  /** Its fist: the hand that is further back until it strikes, then the one in front. */
  const fist = () => {
    const ahead = (p) => (p.x - user.x) * Math.cos(facing) + (p.y - user.y) * Math.sin(facing), [one, two] = [user.pt('rh'), user.pt('lh')]; // prettier-ignore
    return ahead(one) < ahead(two) === isDrawnBack ? one : two;
  };
  const ball = b.visual({
    layer: 'top',
    draw: (ctx, t) => {
      if (user.hidden) return;
      const at = fist(), r = 9 * k * power; // prettier-ignore
      if (isDrawnBack) pbSxRibbons(ctx, at, r, r + 34 * k, t, [255, 232, 140], 0.9 * power);
      pbSxStarBall(ctx, at, r, t, glow, fades);
    },
  });
  try {
    b.sfx('beam_charge', 0.8, user.x, 0.9);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.25);
      power = pbLmChargeGrowth(i, GATHER);
      pbZrHold(user, 'LongPush', 0);
      if (i % 2 === 0) pbLmInflow(b, fist(), PB_SX_STREAKS, { near: 20 * k, far: 40 * k });
      if (i === 18) b.sfx('twinkle', 0.6, user.x, 0.9);
      yield;
    }
    Object.assign(user, { melee: true, ghost: true });
    b.threat(user, target, 'dash');
    b.sfx('dash', 0.8, user.x, 0.7);
    facing = yield* pbSxRunsUp(b, user, target, facing, 26, 8 * k);
    user.face(facing);
    isDrawnBack = false;
    for (let i = 0; i < 4; i++) {
      pbZrHold(user, 'LongPush', i < 2 ? 1 : 2);
      yield;
    }
    const at = fist(), isHit = pbSxStrikes(b, user, target, move, helpers, { goes, reach: 26 * k, how: { kb: 5, hitstop: 14, shake: 1, punch: 0.22, launch: 1.8 } }); // prettier-ignore
    if (isHit) {
      pbSxImpact(
        b,
        { x: pbLmLerp(at.x, pbLmBody(target).x, 0.5), y: pbLmLerp(at.y, pbLmBody(target).y, 0.5) },
        42 * k,
        [255, 226, 110],
        glow,
      );
      pbLmSparks(b, at, PB_SX_STREAKS, 18, [2, 5.5]);
      b.sfx('skull_impact', 1, at.x, 0.9);
      b.sfx('og11m_punch', 0.8, at.x, 0.8);
    }
    for (let i = 0; i < 22; i++) {
      pbZrHold(user, 'LongPush', i < 14 ? 2 : 3);
      power = isHit ? 1 + i * 0.12 : power;
      fades = Math.max(0, 1 - i / 9);
      if (i === 8) user.melee = user.ghost = false;
      yield;
    }
    pbTfRest(user);
  } finally {
    ball.dead = true;
    user.melee = user.ghost = false;
    user.freezeFrame = null;
  }
}

/**
 * Mega Kick: blue-white light gathers round its foot, it runs up, leaps and kicks with all its weight behind it.
 * @param {{leap: number, foot: number, light: number}} [how]  how far it goes up as it kicks and how high its foot is drawn then, in its own
 *   heights (the sheet has Snorlax kick high up in the air already), and how large the light on it is
 */
function* pbSxMegaKick(b, user, target, move, helpers, how = { leap: -0.38, foot: 0.92, light: 1 }) {
  const GATHER = 34, FLIES = 10, LEAP = user.bodyH * how.leap, stood = user.z, k = user.scale, { glow, slam } = helpers, goes = b.demo || b.rng.chance(0.75), trail = []; // prettier-ignore
  let facing = pbLmAngle(user, target), power = 0, kicks = 0, fades = 1; // prettier-ignore
  /** Its foot: on the ground before it, and ahead of it, as high as the pose has it, as it kicks. */
  const foot = () => {
    const ahead = user.bodyH * pbLmLerp(0.2, 0.68, kicks);
    return { x: user.x + Math.cos(facing) * ahead, y: user.y + Math.sin(facing) * ahead * 0.6 - user.z - user.bodyH * pbLmLerp(0.06, how.foot, kicks) }; // prettier-ignore
  };
  const light = b.visual({
    layer: 'top',
    draw: (ctx, t) => {
      if (user.hidden || power < 0.03) return;
      const at = foot(), r = 8.5 * k * power * how.light; // prettier-ignore
      // the white it leaves behind it, flowing back round the foot
      trail.forEach((past, n) => glow(ctx, past.x, past.y, r * (1 + n * 0.22), [150, 214, 255], (0.5 * fades * (n + 1)) / trail.length));
      glow(ctx, at.x, at.y, r * 3, [110, 190, 255], 0.65 * fades);
      ctx.save();
      for (const [size, colour] of [
        [1.15, [120, 200, 255]],
        [0.92, [206, 240, 255]],
        [0.62, [255, 255, 255]],
      ]) // prettier-ignore
      {
        ctx.fillStyle = pbLmRgba(colour, 0.92 * fades);
        ctx.beginPath();
        for (let n = 0; n <= 20; n++) {
          const way = (n / 20) * Math.PI * 2, back = 1 + kicks * 1.5 * Math.max(0, -Math.cos(way - facing)) ** 2 * (0.7 + 0.5 * pbLmNoise((n % 20) + Math.floor(t / 2))); // prettier-ignore
          ctx.lineTo(at.x + Math.cos(way) * r * size * back, at.y + Math.sin(way) * r * size * back * 0.9);
        }
        ctx.fill();
      }
      ctx.restore();
      if (!kicks) pbSxRibbons(ctx, at, r, r + 30 * k, t, [150, 214, 255], 0.9 * power);
    },
  });
  try {
    b.sfx('beam_charge', 0.8, user.x, 1.1);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.25);
      power = pbLmChargeGrowth(i, GATHER);
      pbZrHold(user, 'SitsDown', i < 5 ? 0 : 1);
      if (i % 2 === 0) pbLmInflow(b, foot(), PB_SX_BLUES, { near: 18 * k, far: 36 * k });
      if (i === 20) b.sfx('m8x_lax_grunt', 0.8, user.x, 0.9);
      yield;
    }
    Object.assign(user, { melee: true, ghost: true });
    b.threat(user, target, 'dash');
    b.sfx('dash', 0.8, user.x, 0.7);
    facing = yield* pbSxRunsUp(b, user, target, facing, 20, 34 * k);
    user.face(facing);
    pbSxSplash(b, { x: user.x, y: user.y + 2 }, 40 * k);
    b.sfx('mf4_whoosh', 0.8, user.x, 0.8);
    for (let i = 1; i <= FLIES; i++) {
      const gap = pbLmDistance(user, target) - user.radius - target.radius - 6 * k;
      kicks = Math.min(1, i / 5);
      user.z = stood + LEAP * kicks;
      if (pbLmCanHit(target) && gap > 0) pbLmStep(b, user, pbLmAngle(user, target), Math.min(gap, 5));
      pbZrHold(user, 'FlyingKick', i < 4 ? 0 : 1);
      trail.push(foot());
      if (trail.length > 6) trail.shift();
      if (i % 3 === 0) user.afterimage([170, 214, 255], 9);
      yield;
    }
    const at = foot(), isHit = pbSxStrikes(b, user, target, move, helpers, { goes, reach: 30 * k, how: { kb: 6.5, hitstop: 17, shake: 1.2, punch: 0.3, launch: 2.4 } }); // prettier-ignore
    if (isHit) {
      pbSxImpact(
        b,
        { x: pbLmLerp(at.x, pbLmBody(target).x, 0.5), y: pbLmLerp(at.y, pbLmBody(target).y, 0.5) },
        54 * k,
        [140, 210, 255],
        glow,
      );
      pbLmSparks(b, at, PB_SX_BLUES, 26, [2.5, 7]);
      slam(b, target.x, target.y, 1.1 * k, { sfx: false, ringCol: '#d8f0ff' });
      b.sfx('tmvb19_l_mk_hit', 1, at.x, 0.9);
    }
    for (let i = 0; i < 24; i++) {
      pbZrHold(user, 'FlyingKick', i < 8 ? 2 : 3);
      if (i > 8) user.z = stood + LEAP * Math.max(0, 1 - (i - 8) / 12);
      fades = Math.max(0, 1 - i / 10);
      if (i % 2) trail.shift();
      if (i === 8) user.melee = user.ghost = false;
      yield;
    }
    pbTfRest(user);
  } finally {
    light.dead = true;
    Object.assign(user, { melee: false, ghost: false, freezeFrame: null, z: stood });
  }
}

/** The Mega Kick that all others have: the engine's is Hitmonlee's, whose springy leg reaches the foe from afar, and theirs struck the air. */
function pbSxKickForOthers(table, helpers) {
  const kick = table.rkW3.moves.find(({ name }) => name === 'Mega Kick');
  kick.pbOwnSize = true;
  kick.run = function* run(b, user, target) {
    yield* pbSxMegaKick(b, user, target, this, helpers, { leap: 0.25, foot: 0.36, light: 0.65 });
  };
}

/** Snore, that works only while it sleeps: on its back it draws its breath and snores three times, and waves of air roll out to the target. */
function* pbSxSnore(b, user, target, move) {
  const BREATHES = 14, BLOWS = 12, SPEED = 7, k = user.scale, waves = []; // prettier-ignore
  if (user.status !== 'slp') {
    b.text(user.x, user.y - user.bodyH - 8, 'BUT IT FAILED!', { kind: 'status', color: '#c8c8c8', life: 50 });
    yield* pbSxStands(user, 10);
    return;
  }
  const lies = (breath) => {
    pbZrHold(user, 'SleepsOnBack', breath > 0.5 ? 1 : 0);
    Object.assign(user, { sx: 1 + 0.05 * breath, sy: 1 + 0.12 * breath });
  };
  const air = b.visual({
    layer: 'top',
    draw: (ctx, t) => {
      ctx.save();
      ctx.lineJoin = 'round';
      for (const { x, y, way, age } of waves) {
        // a ring of air, larger the farther it is, and two fainter ones after it, their edges swaying
        for (const [n, strength] of [
          [2, 0.35],
          [1, 0.6],
          [0, 1],
        ]) // prettier-ignore
        {
          const old = age - n * 2.6, r = Math.min(27, 6 + old * 1.3) * k, fades = strength * Math.min(1, old / 3) * Math.max(0, 1 - age / 30); // prettier-ignore
          if (old <= 0 || fades <= 0.02) continue;
          ctx.save();
          ctx.translate(x + Math.cos(way) * (6 * k + old * SPEED), y + Math.sin(way) * (6 * k + old * SPEED));
          ctx.rotate(way);
          ctx.beginPath();
          for (let step = 0; step < 72; step++) {
            const turn = (step / 72) * Math.PI * 2, sways = 1 + 0.05 * Math.sin(turn * 4 + t * 0.5 + n); // prettier-ignore
            ctx.lineTo(Math.cos(turn) * r * 0.42 * sways, Math.sin(turn) * r * sways);
          }
          ctx.closePath();
          ctx.fillStyle = pbLmRgba([236, 244, 255], 0.16 * fades);
          ctx.fill();
          for (const [wide, colour, alpha] of [[7, [104, 128, 170], 0.35], [5, [226, 236, 250], 0.6], [2, [255, 255, 255], 1]]) // prettier-ignore
          {
            ctx.strokeStyle = pbLmRgba(colour, alpha * fades);
            ctx.lineWidth = wide * k;
            ctx.stroke();
          }
          ctx.restore();
        }
      }
      ctx.restore();
    },
  });
  /** Its mouth: it lies with its feet to the target. */
  const mouth = () => ({ x: user.x - Math.sign(Math.cos(user.ang) || 1) * user.bodyH * 0.25, y: user.y - user.bodyH * 0.58 });
  let struck = 0;
  /** The waves roll on; each strikes as it gets to the target. */
  const roll = () => {
    for (const wave of waves) {
      wave.age++;
      const body = pbLmBody(target), away = pbLmDistance(wave, body); // prettier-ignore
      if (wave.isDone || 6 * k + wave.age * SPEED < away - target.radius) continue;
      wave.isDone = true;
      if (!pbLmCanHit(target) || away > move.range[1] + 30) continue;
      const isLast = wave.n === 2;
      if (b.hit(user, target, move, { frac: isLast ? 0.4 : 0.3, kb: isLast ? 2.6 : 1.2, kbAng: wave.way, hitstop: isLast ? 8 : 4, shake: 0.35, fx: 'normal', ...(isLast ? { flinch: 0.3 } : { stream: true }) }) > 0) struck++; // prettier-ignore
    }
  };
  try {
    b.threat(user, target, 'shot');
    for (let n = 0; n < 3; n++) {
      for (let i = 1; i <= BREATHES; i++) {
        if (i < 6) user.face(pbLmAngle(user, target));
        lies(i / BREATHES);
        if (i % 3 === 0) pbLmInflow(b, mouth(), PB_SX_BLUES, { near: 12 * k, far: 24 * k });
        roll();
        yield;
      }
      const from = mouth();
      waves.push({ x: from.x, y: from.y, way: pbLmAngle(from, pbLmBody(target)), age: 0, n, isDone: false });
      b.sfx('ar35mc_snore', 1, user.x, 0.85 + 0.06 * n);
      b.shakeAdd(0.25);
      for (let i = 1; i <= BLOWS; i++) {
        lies(1 - i / BLOWS);
        roll();
        yield;
      }
    }
    for (let i = 0; i < 26; i++) {
      lies(0);
      roll();
      yield;
    }
    if (!struck) b.miss(target, move);
  } finally {
    air.dead = true;
    Object.assign(user, { sx: 1, sy: 1, freezeFrame: null });
    if (user.status === 'slp') user.play(user.sp.anims.Sleep ? 'Sleep' : 'Idle', { loop: true });
    else pbTfRest(user);
  }
}

/** It stands there for `ticks`. */
function* pbSxStands(user, ticks) {
  user.play('Idle', { loop: true });
  for (let i = 0; i < ticks; i++) yield;
}

PB_SX_LOOKS['Mega Kick'] = pbSxMegaKick;

/** The moves the engine lacked, as the moves of a species are written down (pbAddSnorlaxMoves, pancake.js). */
const pbSxNewMoves = (helpers) => [
  {
    ...{ name: 'Mega Punch', type: 'normal', cat: 'phys', power: 80, range: [20, 130], cooldown: 192, contact: true, pbOwnSize: true },
    *run(b, user, target) {
      yield* pbSxMegaPunch(b, user, target, this, helpers);
    },
  },
  {
    ...{ name: 'Snore', type: 'normal', cat: 'spec', power: 50, range: [0, 170], cooldown: 150, sound: true, pbOwnSize: true },
    ...{ whileAsleep: true, utility: ({ status }) => (status === 'slp' ? 200 : 0) },
    *run(b, user, target) {
      yield* pbSxSnore(b, user, target, this);
    },
  },
];

/**
 * The move a sleeping fighter does (the engine took the first that works asleep, Sleep Talk, wherever the foe was): the one its trainer asks
 * for, or the first that is ready and reaches its foe.
 */
function pbAsleepMove(b, f, side, isReady) {
  const wanted = side?.wantMove?.f === f ? side.wantMove.name : null, foe = f.opp; // prettier-ignore
  const can = f.moves.filter(
    (move) => move.whileAsleep && isReady(b, f, move) && (move.cat === 'status' || (foe && pbLmDistance(f, foe) <= move.range[1])),
  );
  return can.find(({ name }) => name === wanted) || can[0];
}
