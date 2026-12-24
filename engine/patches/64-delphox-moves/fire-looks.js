// Engine patch 64-delphox-moves: Delphox's fire (what each shows: prelude.js). Each keeps its move's own rules.

/* --------------------------------------------------------------------------------------------------------- Mystical Fire */

function* pbDxMysticalFire(b, user, target, move, { glow }) {
  const e = pbFkSize(user), DRAWS = 40, RINGS = [[10, 8], [20, 18], [30, 28]], SPEED = 8, FAR = move.range[1] + 60;
  const shot = { at: null, way: 0, gone: 0 }, start = b.tick;
  let facing = pbLmAngle(user, target), fades = null;
  /** The middle of a ring that stands `far` before it: round the way from the stick to the target. */
  const place = (far) => {
    const { x, y } = pbLmBody(user), ahead = user.radius + far * e;
    return { x: x + Math.cos(facing) * ahead, y: y + Math.sin(facing) * ahead };
  };
  /** The flames: one flies straight, two wind round it. */
  const flames = () => [0, 1, -1].map((side) => {
    const a = shot.gone * 0.09, off = side * Math.sin(a) * 9 * e, back = (side ? 9 : 0) * e, cos = Math.cos(shot.way), sin = Math.sin(shot.way);
    return { at: { x: shot.at.x - cos * back - sin * off, y: shot.at.y - sin * back + cos * off }, k: e * (side ? 0.7 : 1.1), isBehind: side * Math.cos(a) < 0 };
  });
  const gates = pbDxVisual(b, {
    layer: 'top',
    owner: 'arena',
    draw: (ctx, t, age, { gate }) => {
      if (user.hidden) return;
      for (const [far, since] of RINGS) {
        const on = b.tick - start - since, gone = fades === null ? 0 : b.tick - fades;
        if (on < 0 || gone > 12) continue;
        const at = place(far), n = gone ? 3 : on < 3 ? 0 : on < 6 ? 1 : 2, size = e * (0.62 + far * 0.013) * (1 + gone * 0.05);
        glow(ctx, at.x, at.y, 24 * e, [255, 196, 90], 0.4 * (1 - gone / 12));
        pbFxPieceAt(ctx, gate.gold[n], at, size, { ...pbFxToward(facing), alpha: 1 - gone / 13 });
      }
    },
  });
  const fire = pbDxVisual(b, {
    layer: 'top',
    owner: 'arena',
    draw: (ctx, t, age, { flame }) => {
      if (!shot.at) return;
      const all = flames();
      glow(ctx, shot.at.x, shot.at.y, 34 * e, [255, 130, 210], 0.6);
      for (const isBehind of [true, false]) for (const [n, one] of all.entries()) if (one.isBehind === isBehind) pbFxPieceAt(ctx, pbFxFrame(flame.flying, t + n * 4, 2), one.at, one.k, pbFxToward(shot.way));
    },
  });
  const rose = { fire: 'pink', stops: PB_DX_ROSE };
  try {
    // It draws the stick round, and rings of gold open in the air before it, one behind the other...
    b.sfx('nm3delp_scribe', 0.9, user.x);
    b.threat(user, target, 'proj');
    for (let i = 0; i < DRAWS; i++) {
      facing = pbLmTurnTo(user, target, facing, i < 30 ? 0.3 : 0.12);
      if (i < 32) pbDxHold(user, 'TorchCircle', [0, 1, 2, 3, 4, 0, 1, 2, 3, 4, 4][Math.floor(i / 3)]);
      else pbDxPlay(user, 'StickAim', i - 32, 0, 1);
      const ring = RINGS.find(([, since]) => since === i);
      if (ring) {
        b.sfx('twinkle', 0.5, user.x, 0.8 + ring[0] * 0.02);
        pbLmSparks(b, place(ring[0]), PB_FIRE_EMBERS, 6, [0.6, 2]);
      }
      if (i % 2) pbTfPuffs(b, pbDxTip(user), -Math.PI / 2, 1, { speed: 0.5, spread: 1.5, size: [1.8, 3], life: [7, 12], ...rose });
      b.dimT = 0.3 * Math.min(1, i / 10);
      yield;
    }
    // ... and rosy flames shoot through them.
    b.sfx('nm3delp_mystic_blast', 1, user.x);
    b.punch(0.08);
    shot.at = pbDxTip(user);
    shot.way = pbLmAngle(shot.at, pbLmCanHit(target) ? pbLmBody(target) : place(60));
    let hasReached = false;
    for (let i = 0; i < 40 && !hasReached && shot.gone < FAR; i++) {
      pbDxHold(user, 'StickAim', 2);
      const to = pbLmBody(target);
      if (pbLmCanHit(target)) shot.way += Math.max(-0.12, Math.min(0.12, pbLmWrap(pbLmAngle(shot.at, to) - shot.way)));
      shot.at.x += Math.cos(shot.way) * SPEED;
      shot.at.y += Math.sin(shot.way) * SPEED;
      shot.gone += SPEED;
      hasReached = pbLmCanHit(target) && pbLmDistance(shot.at, to) < target.radius * 0.6 + SPEED;
      for (const { at } of flames()) b.fx.add({ x: at.x, y: at.y, vx: -Math.cos(shot.way) * b.vrng.range(0.4, 1.6), vy: -Math.sin(shot.way) - b.vrng.range(0.1, 0.8), drag: 0.04, life: b.vrng.int(10, 20), size: b.vrng.range(1.2, 2.2), size1: 0.4, stops: PB_DX_ROSE, shape: 'px', glow: 1 });
      if (i === 8) fades = b.tick;
      b.dimT = 0.3;
      yield;
    }
    fades ??= b.tick;
    fire.dead = true;
    const { at, way } = shot, isStruck = hasReached && b.hit(user, target, move, { frac: 1, kb: 1.4, kbAng: way, hitstop: 12, shake: 0.8, punch: 0.16, fx: 'fire', burst: false, impact: true, light: 0.3 });
    if (isStruck) {
      const middle = pbLmBody(target), k = Math.min(1.8, target.bodyH / 26);
      b.sfx('nm3delp_mystic_hit', 1, target.x);
      b.flash([255, 170, 226], 0.14, 5);
      pbTfPuffs(b, middle, way, 7, { speed: 1.2, spread: 11 * k, size: [2.4 * k, 3.6 * k], life: [12, 22], rise: 0.8, ...rose });
      pbLmSparks(b, middle, PB_DX_ROSE, 12, [1.4, 4]);
      pbLmBurst(b, target, { stops: PB_DX_ROSE, count: 18, ring: 44 });
      pbDxBurst(b, 'gate.gold', middle, { from: 1, k: e * k * 0.8, ticks: 5, grow: 0.7, ...pbFxToward(way) });
      b.decals.scorch(target.x, target.y + 1, 7 * k);
      // rosy fire goes on licking up round it
      pbDxVisual(b, {
        layer: 'none',
        owner: 'arena',
        life: 34,
        update: () => target.hidden || (b.tick % 4 === 0 && pbTfPuffs(b, { x: target.x, y: target.y - target.z - target.bodyH * 0.2 }, -Math.PI / 2, 1, { speed: 0.6, spread: target.radius, size: [1.8 * k, 3 * k], ...rose }), false),
        draw: () => {},
      });
      // (the engine's rules: it loses heart, and staggers)
      target.stagger = Math.max(target.stagger || 0, 16);
      if (!target.fainted) {
        b.changeStage(target, 'spa', -1);
        pbLmSay(b, target, `${target.name}'S SP. ATK FELL!`, '#ff9a9a');
        b.sfx('not_eff', 0.5, target.x, 0.8);
      }
    } else {
      b.miss(target, move);
      pbTfPuffs(b, at, way, 8, { speed: 1, ...rose });
    }
    for (let i = 0; i < 22; i++) {
      if (i < 10) pbDxHold(user, 'StickAim', 2);
      else if (i === 10) pbTfRest(user);
      b.dimT = 0.3 * (1 - i / 22);
      yield;
    }
  } finally {
    gates.dead = fire.dead = true;
    user.freezeFrame = null;
  }
}

/* ------------------------------------------------------------------------------------------------------------ Fire Blast */

/** Fennekin's (patch 60), its sun over the end of the raised stick. */
const PB_DX_BLAST = {
  gathers: (user, i) => pbDxPlay(user, 'StickRaise', i, 0, 3),
  throws: (user, i) => pbDxPlay(user, 'StickChop', i, 2, 5, 4),
  ball: (user, way, r, raised) => {
    const { x, y } = pbDxTip(user);
    return raised ? { x, y: y - r * 0.8 } : { x: x + Math.cos(way) * r, y: y + Math.sin(way) * r };
  },
  drawFlying: PB_FK_BLAST.drawFlying,
};

function* pbDxFireBlast(b, user, target, move, helpers) {
  yield* pbFkFireBlast(b, user, target, move, helpers, PB_DX_BLAST);
}

/* ------------------------------------------------------------------------------------------------------------- Fire Spin */

function* pbDxFireSpin(b, user, target, move, { trap }) {
  const e = pbFkSize(user), LIFTS = 26, LIGHTS = 8, STRIKES = 7, STANDS = 40, whirl = { since: null, x: 0, y: 0 };
  const FRAMES = [1, 2, 3, 4, 5]; // of the whirl winding up; then its last two turn, and it dies
  const isNear = () => pbLmDistance(user, target) <= move.range[1] * 1.25; // (as pbTfWhirlStrikes has it)
  const isHeld = () => pbLmCanHit(target) && isNear() && pbLmDistance(whirl, target) < target.radius + 14;
  let facing = pbLmAngle(user, target), lit = null, k = e; // (k: how large it burns)
  const visual = pbDxVisual(b, {
    layer: 'depth',
    y: () => whirl.y + target.radius * 0.5 + 1,
    owner: 'arena',
    draw: (ctx, t, age, { pillar: { fire } }) => {
      if (lit === null) return;
      const on = whirl.since === null ? -1 : b.tick - whirl.since;
      if (on < 0) return pbFxPieceAt(ctx, fire[0], whirl, k * pbLmEaseOut(Math.min(1, (b.tick - lit + 1) / 8)), { alpha: 0.7 + 0.3 * Math.sin(t * 0.8) });
      const n = Math.floor(on / 3), left = STANDS - on;
      const piece = left < 8 ? fire[6] : n < FRAMES.length ? fire[FRAMES[n]] : fire[4 + (Math.floor(on / 4) % 2)];
      pbFxPieceAt(ctx, piece, whirl, k, { flip: n >= FRAMES.length && Math.floor(on / 8) % 2 > 0, alpha: Math.min(1, left / 6) });
    },
  });
  try {
    // It lifts its stick, slowly: a ring lights up on the ground round the target...
    b.sfx('ag31mc_fs_inhale', 0.8, user.x);
    b.threat(user, target, 'proj');
    for (let i = 0; i < LIFTS; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.3);
      pbDxHold(user, 'StickLift', i < 14 ? 0 : i < 20 ? 1 : 2);
      pbDxFlame(b, user, 0.7 + i / LIFTS);
      pbLmInflow(b, pbDxTip(user), PB_FIRE_EMBERS, { near: 12, far: 26, size: [1, PB_FLAME_SPARK] });
      if (i === LIGHTS) {
        lit = b.tick;
        b.sfx('flame_start', 0.4, target.x, 1.4);
      }
      if (isNear()) {
        k = Math.max(e, (target.radius * 2.5) / 62, (target.bodyH * 1.25) / 104);
        if (pbLmCanHit(target)) Object.assign(whirl, { x: target.x, y: target.y + 2 });
      } else {
        // out of its reach: it burns before the target
        const far = Math.min(move.range[1], pbLmDistance(user, target) - target.radius - 24 * e);
        k = e;
        Object.assign(whirl, { x: user.x + Math.cos(facing) * far, y: user.y + Math.sin(facing) * far + 2 });
      }
      if (i > LIGHTS && i % 2) {
        const a = i * 1.3, r = 26 * k;
        pbTfPuffs(b, { x: whirl.x + Math.cos(a) * r, y: whirl.y + Math.sin(a) * r * 0.3 }, -Math.PI / 2, 1, { speed: 0.6, spread: 2, size: [1.6, 2.8] });
      }
      yield;
    }
    // ... and fire winds up out of it, round the target.
    whirl.since = b.tick;
    b.sfx('ag31mc_fs_breath', 0.95, whirl.x);
    b.sfx('whirl', 0.6, whirl.x, 0.8);
    b.shakeAdd(0.2);
    for (let i = 0; i < STANDS; i++) {
      if (i < 18) pbDxPlay(user, 'StickRaise', i, 0, 3);
      else if (i === 18) pbTfRest(user);
      if (i === STRIKES) {
        if (isHeld()) pbTfWhirlStrikes(b, user, target, move, trap, facing);
        else b.miss(target, move);
        b.decals.scorch(whirl.x, whirl.y, 12 * k);
      }
      if (i > STRIKES && isHeld()) Object.assign(whirl, { x: target.x, y: target.y + 2 });
      if (i < 32) {
        const a = i * 0.7, r = 24 * k;
        pbTfPuffs(b, { x: whirl.x + Math.cos(a) * r, y: whirl.y + Math.sin(a) * r * 0.3 - Math.min(80, i * 7) * k }, -Math.PI / 2, 1, { speed: 1.2, spread: 3, size: [1.8, 3] });
      }
      yield;
    }
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/* ---------------------------------------------------------------------------------------------------------- Flame Charge */

function* pbDxFlameCharge(b, user, target, move, helpers) {
  const e = pbFkSize(user);
  const drawCoat = (ctx, t, { coat }, { power, facing, drawFire }) => {
    const { x, y } = pbTfMiddle(user);
    drawFire(ctx, pbFxFrame(coat.fire, t, 4), { x: x - Math.cos(facing) * 8 * e, y: y - Math.sin(facing) * 8 * e }, e * (0.35 + 0.25 * power), { ...pbFxToward(facing), alpha: power });
  };
  yield* pbTfRush(b, user, target, move, helpers, {
    drawnWith: pbDxVisual,
    visual: { pbFlame: 'fire' },
    gather: 24,
    stand: (i) => {
      if (i === 0) {
        b.sfx('flame_start', 0.7, user.x, 0.9);
        b.sfx('fire_charge', 0.5, user.x, 0.85);
      }
      pbDxHold(user, 'StickLift', i < 8 ? 0 : i < 13 ? 1 : 2);
      pbDxFlame(b, user, 0.8 + i / 20);
      pbLmInflow(b, pbTfMiddle(user), PB_FIRE_EMBERS, { near: 18, far: 38, size: [1, PB_FLAME_SPARK] });
    },
    rush: { speed: 6.5, ticks: 34, turn: 0.2, gap: 2 },
    fly: (i, { facing }) => {
      pbDxHold(user, 'Glide', Math.floor(i / 3) % (pbDxIsMega(user) ? 12 : 3));
      const at = pbTfMiddle(user);
      pbTfPuffs(b, { x: at.x - Math.cos(facing) * 24 * e, y: at.y - Math.sin(facing) * 24 * e }, facing + Math.PI, 2, { speed: 1.6, spread: 10 * e, layer: 'ground' });
      if (i % 2) return;
      b.decals.scorch(user.x, user.y + 1, 2.8);
      pbTfGroundFire(b, user.x, user.y, e * 0.7);
    },
    behind: (ctx, t, fx, state) => {
      if (state.isFlying) drawCoat(ctx, t, fx, state);
      else pbTfDrawFuel(ctx, pbTfMiddle(user), e * (3 + 13 * state.power));
    },
    blow: { kb: 4.5, hitstop: 11, shake: 0.85, punch: 0.16, fx: 'fire' },
    strike: ({ facing }) => pbFkChargeStrikes(b, target, helpers, facing, e * 1.2),
    leave: (i) => pbDxPlay(user, 'FloatBack', i, 0, 4),
    after: () => pbFkChargeSpeeds(b, user),
  });
}

/* -------------------------------------------------------------------------------------------------------------- Overheat */

/** The sheet's twisted stream of fire from `from` to `to`, running along it, `k` battle units a sheet pixel. */
function pbDxDrawStream(ctx, { stream }, from, to, k, t) {
  const [start] = stream.start, [body] = stream.body, [end] = stream.end, long = pbLmDistance(from, to) / k, until = long - end.px + 1;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(from.x, from.y);
  ctx.rotate(pbLmAngle(from, to));
  ctx.scale(k, k * (1 + 0.05 * Math.sin(t * 0.9)));
  if (until > start.w) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(start.w - 2, -body.h, until - start.w + 3, 2 * body.h);
    ctx.clip();
    for (let x = start.w - body.w + ((t * 5) % (body.w - 1)); x < until; x += body.w - 1) pbFxPiece(ctx, body, x);
    ctx.restore();
  }
  pbFxPiece(ctx, start);
  pbFxPiece(ctx, end, long, Math.min(1, long / end.px));
  ctx.restore();
}

function* pbDxOverheat(b, user, target, move, { glow, slam }) {
  const e = pbFkSize(user), GATHER = 52, SWING = 7, HOLDS = 46, SPEED = 14, SUN = 13 * e, sound = `dx${user.side}`;
  const sun = { grow: 0, over: 1 }, stream = { ang: 0, len: 0, tail: 0, width: 0 };
  let facing = pbLmAngle(user, target);
  /** Where on the stream's way is `far` from the end of the stick. */
  const along = (far) => {
    const { x, y } = pbDxTip(user);
    return { x: x + Math.cos(stream.ang) * far, y: y + Math.sin(stream.ang) * far };
  };
  const ball = pbDxVisual(b, {
    layer: 'top',
    pbFlame: 'fire',
    draw: (ctx, t) => {
      if (sun.grow < 0.02 || user.hidden) return;
      const { x, y } = pbDxTip(user);
      pbTfDrawFuel(ctx, { x, y: y - SUN * sun.grow * 0.7 * sun.over }, SUN * sun.grow * (1 + 0.08 * Math.sin(t * 0.7)));
    },
  });
  const visual = pbDxVisual(b, {
    layer: 'top',
    owner: 'arena',
    draw: (ctx, t, age, fx) => {
      if (user.hidden) return;
      const tip = pbDxTip(user);
      glow(ctx, tip.x, tip.y, 60 * e * sun.grow, PB_FIRE_GLOW, 0.6);
      if (stream.width < 0.02) return;
      const from = along(stream.len * stream.tail), to = along(stream.len);
      glow(ctx, to.x, to.y, 60 * e * stream.width, PB_FIRE_GLOW, 0.7);
      pbDxDrawStream(ctx, fx, from, to, e * 1.35 * stream.width, t);
    },
  });
  /** Rays of heat break out of the fire it gathers. */
  const flares = (size) => pbDxBurst(b, 'rays.burst', { x: pbDxTip(user).x, y: pbDxTip(user).y - SUN * sun.grow * 0.6 }, { k: e * size, ticks: 3, grow: 0.3 });
  let blows = 0, struckAt = 0;
  try {
    // All the fire it has runs together over its raised stick...
    b.sfx('inhale', 0.7, user.x, 0.7);
    b.sfx('fire_charge', 1, user.x, 0.6);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.2);
      sun.grow = pbLmChargeGrowth(i, GATHER);
      if (i < 12) pbDxPlay(user, 'StickDraw', i, 0, 2, 4);
      else pbDxPlay(user, 'StickRaise', i - 12, 0, 3);
      for (let n = 0; n < 2; n++) pbLmInflow(b, pbDxTip(user), PB_FIRE_EMBERS, { near: 24, far: 54, size: [1, PB_FLAME_SPARK] });
      if (i === 24 || i === 38) {
        flares(0.3 + i * 0.006);
        b.sfx('flame_start', 0.5, user.x, 0.8 + i * 0.01);
        b.decals.scorch(user.x, user.y, 5 + i / 6);
      }
      b.dimT = 0.4 * sun.grow;
      b.shakeAdd(0.004 + 0.016 * sun.grow);
      yield;
    }
    // ... it brings the stick down, and it leaves it as one great twisted stream.
    for (let i = 0; i < SWING; i++) {
      pbDxPlay(user, 'StickAim', i, 0, 2);
      sun.over = 1 - (i + 1) / SWING;
      sun.grow = 1 - 0.07 * i;
      b.dimT = 0.4;
      yield;
    }
    b.threat(user, target, 'proj', pbDxTip(user));
    b.sfx('st27pd2_flame_roar', 0.9, user.x, 0.8);
    b.sfx('explosion', 0.6, user.x, 0.8);
    b.loopStart?.(sound, 'flame_loop', 0.9, user.x);
    b.punch(0.2);
    b.flash([255, 190, 110], 0.2, 6);
    const tip = pbDxTip(user), reach = Math.max(160, Math.min(320, pbLmDistance(tip, pbLmBody(target)) + 80));
    stream.ang = pbLmAngle(tip, pbLmCanHit(target) ? pbLmBody(target) : along(reach));
    for (let i = 0; i < HOLDS; i++) {
      const to = pbLmBody(target), from = pbDxTip(user), far = pbLmDistance(from, to), isThere = pbLmCanHit(target) && far < reach;
      pbDxHold(user, 'StickAim', 2);
      if (isThere) {
        stream.ang += pbLmWrap(pbLmAngle(from, to) - stream.ang) * 0.15;
        user.face(stream.ang);
      }
      const end = isThere ? far + 6 * e : reach;
      stream.len = stream.len + SPEED < end ? stream.len + SPEED : end;
      stream.width = Math.min(1, (i + 1) / 4) * Math.min(1, (HOLDS - i) / 5);
      stream.tail = pbLmEaseOut(Math.max(0, (i - HOLDS + 9) / 9));
      sun.grow = Math.max(0, 0.45 - stream.tail);
      const hasArrived = isThere && stream.len >= far - target.radius;
      // (the engine's rules: a great blow, and three small ones while it burns)
      if (hasArrived && !blows) {
        blows = 1;
        struckAt = i;
        b.hit(user, target, move, { frac: 0.53, kb: 3.2, kbAng: stream.ang, hitstop: 12, shake: 1, punch: 0.25, fx: 'fire', launch: 2.2, sureHit: true, status: { s: 'brn', p: 0.3 } });
        slam(b, target.x, target.y, 1.4, { ang: stream.ang, sfx: false, ringCol: '#ffd9a0' });
        pbFkPlume(b, target.x, target.y + 2, e);
        b.sfx('explosion', 0.9, target.x, 0.7);
        b.decals.scorch(target.x, target.y, 20);
        b.fireAt(target.x, target.y, 14);
      } else if (hasArrived && blows < 4 && i >= struckAt + 9 * blows) {
        blows++;
        b.hit(user, target, move, { frac: 0.045, kb: 0.4, kbAng: stream.ang, hitstop: 1, shake: 0.15, fx: 'fire', stream: true, sureHit: true });
      }
      // fire comes off it on both sides, and off where it ends
      const edge = along(stream.len * b.vrng.range(Math.max(0.2, stream.tail), 1)), off = (i % 2 ? 1 : -1) * 17 * e;
      pbTfPuffs(b, { x: edge.x - Math.sin(stream.ang) * off, y: edge.y + Math.cos(stream.ang) * off }, stream.ang, 1, { speed: 3, spread: 2, size: [1.8, 3], life: [8, 14] });
      if (i > 5) pbTfPuffs(b, along(stream.len + 8 * e), stream.ang, 1, { speed: 1, spread: 13 * e, size: [2.6, 4.4], rise: 0.9 });
      b.dimT = 0.4;
      b.shakeAdd(0.04);
      yield;
    }
    b.loopStop?.(sound);
    stream.width = sun.grow = 0;
    if (!blows) b.miss(target, move);
    // It is spent.
    b.changeStage(user, 'spa', -2);
    pbLmSay(b, user, `${user.name}'S SP. ATK HARSHLY FELL!`, '#8ab0ff');
    b.sfx('steam', 0.6, user.x, 0.7);
    b.sfx('not_eff', 0.6, user.x, 0.8);
    for (let i = 0; i < 40; i++) {
      pbDxHold(user, 'Spent', Math.floor(i / 12) % 2);
      if (i % 6 === 0) b.fx.add({ x: user.x + b.vrng.range(-6, 6), y: user.y - user.z - user.bodyH * 0.6, vx: b.vrng.range(-0.15, 0.15), vy: -0.5, drag: 0.02, life: b.vrng.int(26, 38), size: 2, size1: 6, stops: PB_DX_STEAM, shape: 'pxpuff', add: false });
      b.dimT = 0.4 * Math.max(0, 1 - i / 14);
      yield;
    }
    pbTfRest(user);
  } finally {
    ball.dead = visual.dead = true;
    b.loopStop?.(sound);
    user.freezeFrame = null;
  }
}

/* ------------------------------------------------------------------------------------------------------------- Heat Wave */

/** The engine's own playing, its waves let out by opening the robe: rays of heat burst out all round it with each ('Attack'). */
function* pbDxHeatWave(b, user, target, move, { plain }) {
  const e = pbFkSize(user);
  yield* pbTfActed(user, plain, ({ pose, since, plays }) => {
    if (pose !== 'Attack') return pbDxHold(user, 'RobeOpen', 0);
    pbDxHold(user, 'RobeOpen', since < 2 ? 0 : since < 18 ? 1 : since < 24 ? 2 : 0);
    if (since !== 2) return;
    const isLast = plays === 4;
    pbDxBurst(b, 'rays.burst', pbTfMiddle(user), { k: e * (isLast ? 1 : 0.8), ticks: 5, grow: 0.5 });
    pbTfPuffs(b, pbTfMiddle(user), -Math.PI / 2, isLast ? 14 : 8, { speed: 1, spread: 22 * e, size: [2.4, 4.4], layer: 'ground' });
  });
}
pbDxHeatWave.pbOwnSize = false;

/* ----------------------------------------------------------------------------------------------------- Ember, Will-O-Wisp */

/** Fennekin's (patch 60), each puff thrown off the end of the stick by a swing of it. */
const PB_DX_EMBERS = {
  gathers: (user, i) => (i < 12 ? pbDxPlay(user, 'StickDraw', i, 0, 2, 4) : pbDxHold(user, 'TorchSlash', 0)),
  // (it swings the stick back before the next of them)
  spits: (user, i) => pbDxHold(user, 'TorchSlash', i === null ? 4 : i < 3 ? 1 : i < 6 ? 2 : i < 9 ? 3 : i < 13 ? 4 : 0),
  mouth: pbDxTip,
  drawBall: (ctx, t, fx, { at, way }, e) => PB_DX_FX.ready && pbFxPieceAt(ctx, pbFxFrame(PB_DX_FX.ember.ball, t, 2), at, e, pbFxToward(way)),
};

function* pbDxEmber(b, user, target, move, helpers) {
  yield* pbFkEmber(b, user, target, move, helpers, PB_DX_EMBERS);
}

const PB_DX_WISPS = {
  lights: (user, i) => pbDxPlay(user, 'StickRaise', i, 0, 3),
  sends: (user, i) => pbDxPlay(user, 'StickAim', i, 0, 2),
};

function* pbDxWillOWisp(b, user, target, move, helpers) {
  yield* pbFkWillOWisp(b, user, target, move, helpers, PB_DX_WISPS);
}
