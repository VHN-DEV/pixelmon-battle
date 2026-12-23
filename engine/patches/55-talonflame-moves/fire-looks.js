// Engine patch 55-talonflame-moves: Talonflame's fire from afar (what each shows: prelude.js).

/* ---------------------------------------------------------------------------------------------------------- Flamethrower */

function* pbTfFlamethrower(b, user, target, move, { plain }) {
  const LASTS = 72, { durations } = user.anim_('Shoot');
  const inhales = durations.slice(0, (user.spec.flameHold || [10])[0]).reduce((sum, ticks) => sum + ticks, 0); // (as the engine's playing reckons)
  let on = 0;
  const visual = pbTfVisual(b, {
    layer: 'top',
    pbFlame: 'fire',
    draw: (ctx, t, age, { breath }) =>
      on > 0.02 && !user.hidden && pbFxFireAt(ctx, pbFxFrame(breath.fire, t, 3), pbLmMouth(user, user.ang), user.scale * 1.1, { ...pbFxToward(user.ang), alpha: on }),
  });
  try {
    yield* pbTfActed(user, plain, ({ i }) => {
      const out = i - inhales, isOut = out >= 0 && out < LASTS;
      on = isOut ? Math.min(1, on + 0.25) : Math.max(0, on - 0.2);
      if (out < 0) pbTfHold(user, ['BraveDive', 3], ['FireBreath', Math.floor((3 * i) / inhales)]);
      else if (isOut) pbTfHold(user, ['Screech', Math.floor(out / 4) % 6], ['FireBreath', out < 3 ? 3 : 4 + (Math.floor(out / 6) % 2)]);
      else if (out === LASTS) pbTfRest(user);
    });
  } finally {
    visual.dead = true;
  }
}
pbTfFlamethrower.pbOwnSize = false;

/* ------------------------------------------------------------------------------------------------------------- Heat Wave */

function* pbTfHeatWave(b, user, target, move, { plain }) {
  const k = user.scale;
  yield* pbTfActed(user, plain, ({ pose, since, plays }) => {
    // its wings rise as it heats up; each beat of them ('Attack') sends a wave
    if (pose !== 'Attack') return pbLsHold(user, 'HeatBeat', Math.min(2, Math.floor(since / 9)));
    if (since === 40) return pbTfRest(user);
    if (since > 40) return;
    pbLsHold(user, 'HeatBeat', since < 2 ? 3 : since < 8 ? 4 : since < 13 ? 5 : since < 16 ? 0 : 1);
    if (since === 2) pbTfGroundWave(b, user, 'red', k * (plays === 4 ? 1.5 : 1.1));
  });
}
pbTfHeatWave.pbOwnSize = false;

/* ------------------------------------------------------------------------------------------------------------- Fire Spin */

/** Fire Spin's whirl has come to the target: it strikes it, if it is still in reach, and holds it unless it is held already. */
function pbTfWhirlStrikes(b, user, target, move, trap, facing) {
  if (!pbLmCanHit(target) || pbLmDistance(user, target) > move.range[1] * 1.25) return b.miss(target, move);
  if (!b.hit(user, target, move, { frac: 1, kb: 0.2, kbAng: facing, hitstop: 6, shake: 0.35, punch: 0.08, fx: 'fire' }) || !pbLmCanHit(target)) return;
  if (target.trap31 || (b.rk && (target.trapYTB || target.rkTrap?.kind === 'whirl' || b.tick < (target.rkFsFree || 0)))) return;
  b.sfx('ag31mc_fs_wrap', 0.9, target.x);
  trap(b, user, target);
  pbLmSay(b, target, `${target.name} IS TRAPPED IN THE FIRE!`, '#ffb060');
}

/** pose: puts it in the pose for tick `i` of the whirl round it, or, hasLeft, of the whirl's way over. */
function* pbTfFireSpin(b, user, target, move, { trap }, pose = (i, hasLeft) => pbLsHold(user, 'Twirl', hasLeft ? (i < 5 ? 7 : i < 10 ? 8 : 9) : i < 6 ? 0 : 2 + (Math.floor((i - 6) / 2) % 5))) {
  const k = user.scale, GATHER = 22, RUN = 16, whirl = { on: 0, frame: 0, at: null, size: 1, alpha: 1 };
  let facing = pbLmAngle(user, target);
  const visual = pbTfVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, fx) => whirl.on && pbFxPieceAt(ctx, fx.whirl.fire[whirl.frame], whirl.at || { x: user.x, y: user.y - user.z + 3 * k }, k * whirl.size, whirl),
  });
  try {
    // It spins, and fire whirls up round it...
    b.sfx('ag31mc_fs_inhale', 0.8, user.x);
    b.sfx('whirl', 0.5, user.x, 0.9);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.3);
      pose(i, false);
      whirl.on = i >= 6;
      whirl.frame = Math.min(3, Math.floor((i - 6) / 4));
      pbLmInflow(b, pbTfMiddle(user), PB_FIRE_EMBERS, { near: 16, far: 30, size: [1, PB_FLAME_SPARK] });
      yield;
    }
    // ... and runs across to the target.
    b.sfx('ag31mc_fs_breath', 0.95, user.x);
    b.shakeAdd(0.15);
    const from = { x: user.x, y: user.y - user.z + 3 * k }, to = { x: target.x, y: target.y }, size = Math.max(1, (target.radius * 2.8) / (62 * k));
    for (let i = 1; i <= RUN; i++) {
      const u = i / RUN;
      if (pbLmCanHit(target)) Object.assign(to, { x: target.x, y: target.y - target.z + 3 });
      pose(i, true);
      Object.assign(whirl, { at: { x: pbLmLerp(from.x, to.x, u), y: pbLmLerp(from.y, to.y, u) }, frame: 3 + (Math.floor(i / 3) % 2), size: pbLmLerp(1, size, u) });
      pbTfPuffs(b, whirl.at, facing + Math.PI, 3, { speed: 1.6, spread: 16, size: [1, PB_FLAME_SPARK], rise: 0.8 });
      yield;
    }
    pbTfWhirlStrikes(b, user, target, move, trap, facing);
    // it closes round it and goes over into the fire that holds it
    for (let i = 0; i < 16; i++) {
      whirl.frame = i < 8 ? 3 + (Math.floor(i / 3) % 2) : 5;
      whirl.alpha = Math.min(1, (16 - i) / 8);
      if (i === 6) pbTfRest(user);
      yield;
    }
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/* -------------------------------------------------------------------------------------------------------------- Overheat */

function* pbTfOverheat(b, user, target, move, { glow, slam }) {
  const k = user.scale, GATHER = 55, SPEED = 8.5, HOLDS = 27, reach = Math.max(160, Math.min(320, pbLmDistance(user, target) + 80));
  const sun = { grow: 0, at: null, tail: [] }, dome = { since: null, at: null };
  let facing = pbLmAngle(user, target);
  /** Where the ball is as it grows: before its open beak. */
  const mouth = () => {
    const at = pbLmMouth(user, facing), r = 20 * k * sun.grow;
    return { x: at.x + Math.cos(facing) * r, y: at.y + Math.sin(facing) * r * 0.6 };
  };
  // the fire it trails as it flies
  const tail = pbTfVisual(b, {
    layer: 'depth',
    y: () => user.y - 0.6,
    pbFlame: 'fire',
    draw: (ctx) => sun.tail.forEach((at, i) => pbTfDrawFuel(ctx, at, (19 * k * (i + 1)) / sun.tail.length)),
  });
  const visual = pbTfVisual(b, {
    layer: 'top',
    owner: 'arena',
    draw: (ctx, t, age, fx) => {
      if (dome.since !== null) {
        const on = b.tick - dome.since;
        const frame = on < 9 ? fx.dome.swelling[Math.floor(on / 3)] : pbFxFrame(fx.dome.windy, on, 4);
        glow(ctx, dome.at.x, dome.at.y - 40 * k, 90 * k, [255, 150, 50], 0.5);
        pbFxPieceAt(ctx, frame, dome.at, k);
      } else if (sun.grow > 0.02 && !user.hidden) {
        const at = sun.at || mouth(), beat = 1 + 0.06 * Math.sin(t * 0.6);
        glow(ctx, at.x, at.y, 60 * k * sun.grow, [255, 140, 40], 0.7);
        pbFxPieceAt(ctx, fx.sun.fire[0], at, k * sun.grow * beat);
      }
    },
  });
  let isStruck = false;
  try {
    // A small sun grows before its beak, as white-hot as its body...
    b.sfx('inhale', 0.8, user.x, 0.7);
    b.sfx('fire_charge', 1, user.x, 0.55);
    for (let i = 0; i < GATHER; i++) {
      const power = pbLmChargeGrowth(i, GATHER);
      facing = pbLmTurnTo(user, target, facing, 0.12);
      pbTfHold(user, i < 18 ? ['BraveDive', i % 12 < 6 ? 3 : 0] : ['Screech', 1 + (Math.floor(i / 6) % 2)], ['FireBreath', Math.min(2, Math.floor(i / 9))]);
      sun.grow = power;
      pbLmInflow(b, mouth(), PB_FIRE_EMBERS, { near: 22, far: 46, size: [1, PB_FLAME_SPARK] });
      if (i === 18 || i === 36) b.decals.scorch(user.x, user.y, 6 + i / 6);
      if (i === 34) b.sfx('fire_charge', 0.7, user.x, 0.8);
      b.dimT = 0.38 * power;
      b.shakeAdd(0.004 + 0.016 * power);
      yield;
    }
    // ... and is let go.
    b.threat(user, target, 'proj', (sun.at = mouth()));
    b.sfx('explosion', 0.8, user.x, 0.75);
    b.sfx('flame_start', 1, user.x, 0.6);
    b.punch(0.2);
    let hasReached = false;
    for (let i = 0; i < reach / SPEED && !hasReached; i++) {
      const to = pbLmBody(target), way = pbLmAngle(sun.at, to);
      pbTfHold(user, ['Screech', i < 3 ? 3 : 4], ['FireBreath', i < 2 ? 3 : 4]);
      hasReached = pbLmCanHit(target) && pbLmDistance(sun.at, to) <= SPEED + target.radius * 0.5;
      sun.tail.push({ ...sun.at });
      if (sun.tail.length > 6) sun.tail.shift();
      sun.at.x += Math.cos(way) * SPEED;
      sun.at.y += Math.sin(way) * SPEED;
      yield;
    }
    // Where it lands it swells into a dome of fire, the air whirling round it...
    const at = (dome.at = { x: sun.at.x, y: hasReached ? target.y + 4 : user.y + 4 });
    dome.since = b.tick;
    sun.tail = [];
    b.flash([255, 170, 90], 0.22, 7);
    b.sfx('wave', 0.8, at.x, 0.7);
    b.loopStart?.(`tf${user.side}`, 'flame_loop', 0.9, at.x);
    pbTfGroundWave(b, at, 'white', k * 1.4);
    for (let i = 0; i < HOLDS; i++) {
      const isIn = hasReached && pbLmCanHit(target);
      if (isIn) Object.assign(at, { x: pbLmLerp(at.x, target.x, 0.3), y: pbLmLerp(at.y, target.y + 4, 0.3) });
      if (isIn && i % 9 === 2) b.hit(user, target, move, { frac: 0.045, kb: 0.4, kbAng: facing, hitstop: 1, shake: 0.15, fx: 'fire', stream: true, sureHit: true });
      if (i === 8) pbTfRest(user);
      b.dimT = 0.4;
      b.shakeAdd(0.03);
      yield;
    }
    b.loopStop?.(`tf${user.side}`);
    // ... and blows up.
    visual.dead = true;
    pbTfBurst(b, 'blast.fire', at, { from: 4, k: k * 1.5, ticks: 4 });
    b.sfx('explosion', 1, at.x, 0.65);
    b.sfx('hit_heavy', 0.6, at.x, 0.5);
    if (hasReached && pbLmCanHit(target)) isStruck = !!b.hit(user, target, move, { frac: 0.53, kb: 3.2, kbAng: facing, hitstop: 12, shake: 1, punch: 0.25, fx: 'fire', launch: 2.2, sureHit: true, status: { s: 'brn', p: 0.3 } });
    if (!isStruck) b.miss(target, move);
    slam(b, at.x, at.y - 4, 1.6, { ang: facing, sfx: false, ringCol: '#ffd9a0' });
    b.decals.scorch(at.x, at.y, 24);
    b.fireAt(at.x, at.y, 14);
    for (let i = 0; i < 14; i++) {
      b.dimT = 0.4 * (1 - i / 14);
      yield;
    }
    // It has burnt itself out.
    b.changeStage(user, 'spa', -2);
    pbLmSay(b, user, 'SP. ATK HARSHLY FELL!', '#8ab0ff');
    b.sfx('steam', 0.6, user.x, 0.7);
    b.sfx('not_eff', 0.6, user.x, 0.8);
    for (let i = 0; i < 24; i++) yield;
  } finally {
    visual.dead = tail.dead = true;
    b.loopStop?.(`tf${user.side}`);
    user.freezeFrame = null;
  }
}
