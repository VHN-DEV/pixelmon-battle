// Engine patch 110-purrloin-moves: the moves the engine lacked, which Purrloin learns in the games (what each shows: prelude.js).

/* ----------------------------------------------------------------------------------------------------------------- Thief */

function* pbPlThief(b, user, target, move, helpers) {
  const size = pbPlSize(user);
  yield* pbMtCloseIn(b, user, target, move, helpers, {
    gather: 14,
    stand: (i) => {
      if (i === 0) b.sfx('ghost', 0.4, user.x, 1.7);
      pbZrHold(user, 'Sneaks', Math.min(3, Math.floor(i / 4)));
      pbGgNight(b, 0.02 * i);
    },
    rush: (i) => {
      pbPlRuns(user, i);
      pbGgNight(b, 0.28);
    },
    trail: [70, 36, 120],
    draw: (ctx, t, fx, { power }) => {
      const { x, y } = user.anim === 'Sprints' ? pbTfMiddle(user) : pbPlPaw(user);
      helpers.glow(ctx, x, y, 14 * size * power, [130, 60, 210], 0.5);
    },
    *strike(land, { facing }) {
      let dealt = 0;
      for (let i = 0; i < 12; i++) {
        pbZrHold(user, 'JabClaw', i < 2 ? 0 : i < 8 ? 1 : 2);
        if (i === 3) {
          dealt = land({ frac: 1, kb: 1.6, hitstop: 9, shake: 0.55, punch: 0.12, fx: 'dark', burst: false, impact: true });
          if (dealt > 0) {
            const at = pbLmBody(target);
            pbPlBurst(b, 'spark.paw', at, { k: pbPlCovers(user, target, 22), ticks: 6, grow: 0.4, flip: Math.cos(facing) < 0 });
            pbLmSparks(b, at, PB_PL_STOPS.gold, 12, [1.6, 4.4]);
            b.sfx('vr44b_claw_hit', 0.9, target.x, 1.2);
            b.sfx('twinkle', 0.6, target.x, 1.2);
            if (b.rkItems) pbAbSteals(b, user, target, move, move.name); // (as the ability Magician does: patch 107)
          }
        }
        yield;
      }
      if (dealt <= 0) return pbTfRest(user);
      // away with it, and a look at what it is
      user.melee = false;
      const height = user.z;
      b.sfx('dodge', 0.6, user.x, 1.4);
      try {
        for (let i = 0; i < 16; i++) {
          pbZrHold(user, 'LeapsOff', Math.floor(i / 2));
          pbLmStep(b, user, facing + Math.PI, 3.6 * (1 - i / 22));
          user.z = height + Math.sin(((i + 1) / 16) * Math.PI) * 14 * size;
          yield;
        }
      } finally {
        user.z = height;
      }
      yield* pbPlShowsLoot(b, user, target, 3);
      pbTfRest(user);
    },
  });
} // prettier-ignore

/* ---------------------------------------------------------------------------------------------------------------- Assist */

/** The two who come when it calls and has nobody else, by their part of the atlas: the type they strike with, and how. */
const PB_PL_FRIENDS = {
  meowth: { type: 'normal', stops: PB_PL_STOPS.gold, fx: 'spark', sound: ['vr44b_claw_hit', 1.1] },
  oshawott: { type: 'water', stops: PB_PL_STOPS.water, fx: 'water', sound: ['splash', 1.1] },
};

/** Who of its own team comes when it calls: one who waits its turn and can still fight, or null. A copy: the one on the bench stays as it is. */
function pbPlMate(b, user) {
  const team = b.teams?.find(({ mons }) => mons?.includes(user));
  const waits = (team?.mons || []).filter((mon) => mon !== user && mon.hidden && !mon.fainted && mon.hp > 0);
  if (!waits.length) return null;
  const mate = Object.assign(Object.create(b.rng.pick(waits)), { hidden: false, z: 0, sx: 1, sy: 1, tilt: 0, trail: [] });
  mate.play('Walk', { loop: true });
  return mate;
}

/**
 * @param {{mon: Function, fxOf: Function}} helpers  draws a fighter's frame (ctx, fighter, alpha), and the engine's burst of a type
 */
function* pbPlAssist(b, user, target, move, { mon, fxOf: burstOf }) {
  const CALLS = 26, COMES = 10, RUNS = 58, SPEED = 5.4, FLIES = 26, HOLDS = 8, k = pbPlSize(user), rng = b.vrng; // prettier-ignore
  const mate = pbPlMate(b, user), name = mate ? '' : b.rng.chance(0.5) ? 'meowth' : 'oshawott'; // prettier-ignore
  const { type, stops, fx, sound } = PB_PL_FRIENDS[name] || { type: mate.types[0], fx: burstOf(mate.types[0]) };
  const radius = mate ? mate.radius : 9 * k, shadow = mate ? (6 + 3 * mate.sp.shadowSize) * mate.scale : 9 * k; // prettier-ignore
  const friend = { at: null, z: 0, part: 'comes', frame: 0, isLeft: false, alpha: 1 };
  const visual = pbPlVisual(b, {
    layer: 'depth',
    owner: 'arena',
    y: () => friend.at?.y ?? user.y,
    draw: (ctx, t, age, fxOf) => {
      if (!friend.at || friend.alpha <= 0) return;
      const { x, y } = friend.at;
      ctx.save();
      ctx.globalAlpha *= 0.3 * friend.alpha;
      ctx.fillStyle = '#0a0a18';
      ctx.beginPath();
      ctx.ellipse(x, y, shadow, 0.38 * shadow, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      if (mate) return mon(ctx, Object.assign(mate, { x, y, z: friend.z }), friend.alpha);
      const frames = fxOf[name][friend.part], isSpinning = friend.part === 'spins'; // prettier-ignore
      pbFxPieceAt(ctx, frames[friend.frame % frames.length], { x, y: y - friend.z - (isSpinning ? 13 * k : 0) }, k, { flip: friend.isLeft, alpha: friend.alpha, angle: isSpinning && name === 'oshawott' ? age * 0.4 : 0 });
    },
  });
  try {
    // It calls out, and somebody hears...
    let way = pbLmAngle(user, target);
    for (let i = 0; i < CALLS; i++) {
      way = pbLmTurnTo(user, target, way, 0.3);
      pbZrHold(user, 'CallsOut', i < 5 ? 0 : i < 9 ? 1 : Math.min(5, 2 + Math.floor((i - 9) / 4)));
      if (i === 9) {
        const { x, y } = pbLmBody(user);
        b.sfx('sing', 0.6, user.x, 1.5);
        pbPlBurst(b, 'call.burst', { x, y: y - 4 * k }, { k: k * 1.15, ticks: 5, grow: 0.2 });
      }
      yield;
    }
    const isLeft = Math.cos(way) < 0;
    Object.assign(friend, { isLeft, at: { x: user.x + Math.cos(way) * 26 * k, y: user.y + Math.sin(way) * 18 * k + 7 * k } });
    b.sfx('twinkle', 0.5, friend.at.x, 1.2);
    // (a teammate leaps over it from behind, as far ahead as there is room before the foe)
    const beside = user.radius + radius, room = pbLmDistance(user, target) - target.radius - radius - 8; // prettier-ignore
    const ahead = Math.max(0, Math.min(beside + 4, room));
    for (let i = 0; i < COMES; i++) {
      pbZrHold(user, 'CallsOut', 6);
      friend.frame = i < 5 ? 0 : 1;
      if (mate) {
        const u = (i + 1) / COMES, far = pbLmLerp(-beside, ahead, u); // prettier-ignore
        mate.face(way);
        Object.assign(friend, { at: { x: user.x + Math.cos(way) * far, y: user.y + Math.sin(way) * far + 1 }, z: Math.sin(u * Math.PI) * (user.bodyH + 6), alpha: Math.min(1, u * 2) });
      }
      yield;
    }
    // ... runs at the foe, shouting...
    friend.part = 'runs';
    b.threat(user, target, 'proj', [friend.at]);
    b.sfx('dash', 0.5, friend.at.x, 1.3);
    let got = null;
    for (let i = 0; i < RUNS && got === null; i++) {
      if (pbLmCanHit(target)) way += pbLmWrap(pbLmAngle(friend.at, target) - way) * 0.3;
      friend.at.x += Math.cos(way) * SPEED;
      friend.at.y += Math.sin(way) * SPEED;
      Object.assign(friend, { frame: Math.floor(i / 2), z: Math.abs(Math.sin(i * 0.5)) * 4 * k, isLeft: Math.cos(way) < 0 });
      if (mate) {
        mate.face(way);
        mate.animT += 1.8;
      }
      pbZrHold(user, 'Giggles', Math.floor(i / 5) % 6);
      if (i % 4 === 0) b.fx.add({ x: friend.at.x, y: friend.at.y, vx: -Math.cos(way) * 0.6, vy: -0.2, life: 16, size: 2, size1: 5 * k, stops: PB_PL_STOPS.sand, shape: 'pxpuff', add: false, layer: 'ground' });
      if (pbLmCanHit(target) && pbLmDistance(friend.at, target) < target.radius + radius + 4)
        got = b.hit(user, target, { ...move, type }, { frac: 1, kb: 3.4, kbAng: way, hitstop: 11, shake: 0.75, punch: 0.16, fx, burst: Boolean(mate), impact: true }) || 0;
      yield;
    }
    if (got === null) b.miss(target, move);
    else if (mate) {
      mate.play('Attack');
      mate.freezeFrame = mate.anim_(mate.anim).hit ?? null;
      if (got) b.sfx('hit_heavy', 0.9, target.x, 1);
    }
    if (got && !mate) {
      const at = pbLmBody(target);
      if (name === 'meowth') pbPlBurst(b, 'claw.white', at, { k: pbPlCovers(user, target, 27), ticks: 7, grow: 0.3, flip: friend.isLeft });
      else
        for (let n = 0; n < 18; n++) {
          const a = rng.range(-Math.PI, 0), v = rng.range(1.2, 3.4); // prettier-ignore
          b.fx.add({ x: at.x, y: target.y, z: target.bodyH * 0.4, vx: Math.cos(a) * v, vy: rng.range(-0.5, 0.5), vz: -Math.sin(a) * v, grav: 0.16, life: rng.int(16, 28), size: rng.range(2, 3.6), size1: 0.8, stops, shape: 'glow' });
        }
      pbLmSparks(b, at, stops, 14, [1.8, 5]);
      b.sfx(sound[0], 1, target.x, sound[1]);
      b.sfx('hit_heavy', 0.6, target.x, 1.1);
    }
    // ... and is flung back head over heels, out of sight; a teammate leaps back.
    if (got !== null) friend.part = 'spins';
    for (let i = 0; i < FLIES; i++) {
      const u = (i + 1) / FLIES;
      if (mate && got !== null) {
        if (i === HOLDS) mate.play('Walk', { loop: true });
        if (i >= HOLDS) {
          friend.at.x -= Math.cos(way) * 2.6;
          friend.at.y -= Math.sin(way) * 2.6;
          friend.z = Math.sin(((i - HOLDS) / (FLIES - HOLDS)) * Math.PI) * 14;
        } else friend.z *= 0.7;
      } else if (got !== null) {
        friend.at.x -= Math.cos(way) * 3.2 * (1 - u * 0.5);
        friend.at.y -= Math.sin(way) * 1.6;
        Object.assign(friend, { frame: Math.floor(i / 3), z: Math.sin(u * Math.PI * 0.85) * 26 * k });
      }
      friend.alpha = Math.min(1, (1 - u) * 3);
      pbZrHold(user, got ? 'Struts' : 'Reels', got ? Math.min(7, Math.floor(i / 3)) : Math.min(2, Math.floor(i / 9)));
      yield;
    }
    pbTfRest(user);
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
} // prettier-ignore

/**
 * Adds the hidden species pbPurrloinMoves, the holder of the moves the engine lacked, to the species table (as pbLugiaMoves: patch 21).
 * @param {object} table  the engine's species table
 * @param {{glow: Function, clash: Function, mon: Function, fxOf: Function}} helpers  the engine's soft glow, its clash of two who rush at each
 *   other, its drawing of a fighter's frame, and its burst of a type
 */
function pbAddPurrloinMoves(table, helpers) {
  const base = table.bisharp;
  if (!base) throw new Error('pbPurrloinMoves: no bisharp to base the move holder on');
  const thief = {
    name: 'Thief',
    type: 'dark',
    cat: 'phys',
    power: 60,
    range: [16, 120],
    cooldown: 150,
    contact: true,
    melee: true,
    pbOwnSize: true, // (drawn to its user's size already: patch 39)
    *run(b, user, target) {
      yield* pbPlThief(b, user, target, this, helpers);
    },
  };
  const assist = {
    name: 'Assist',
    type: 'normal',
    cat: 'phys',
    power: 70,
    range: [40, 200],
    cooldown: 210,
    projectile: true,
    pbOwnSize: true,
    *run(b, user, target) {
      yield* pbPlAssist(b, user, target, this, helpers);
    },
  };
  table.pbPurrloinMoves = { ...base, moves: [thief, assist], locked: true, held: true, mega: undefined, megaAlt: undefined };
}
