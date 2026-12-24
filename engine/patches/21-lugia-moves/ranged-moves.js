// Engine patch 21-lugia-moves: the moves from afar (what each shows: prelude.js).

/** The beams are drawn this much smaller than the sheet's: drawn to scale, they fill half the arena. */
const PB_LS_TERA_SCALE = 0.6;
const PB_LS_BRINE_SCALE = 0.9;

const PB_LS_LIGHT = {
  colors: { halo: [90, 220, 255], rim: [190, 244, 255], core: [255, 255, 255] },
  bands: [[2.2, [40, 190, 255], 0.5], [1.3, [160, 240, 255], 0.8], [0.6, [255, 255, 255], 1]],
  stops: [[0, [255, 255, 255], 1], [0.4, [170, 244, 255], 1], [1, [40, 190, 255], 0]],
};
const PB_LS_WATER = {
  colors: { halo: [60, 150, 255], rim: [150, 220, 255], core: [240, 252, 255] },
  bands: [[2, [30, 110, 235], 0.5], [1.2, [80, 190, 255], 0.8], [0.5, [235, 250, 255], 1]],
};
const PB_LS_GHOST = [[0, [214, 180, 255], 1], [0.4, [120, 70, 200], 0.9], [1, [40, 16, 90], 0]];
const PB_LS_PSYCHIC = [[0, [255, 255, 255], 1], [0.4, [160, 230, 255], 1], [1, [70, 110, 255], 0]];

/* ------------------------------------------------------------------------------------------------------------ Tera Blast */

/** The sheet's Final Smash beam from `from` to `to`, flickering between its two frames; `going`: 0..1 as it thins away. */
function pbLsDrawTera(ctx, from, to, t, k, width, going) {
  const fx = PB_LS_FX.aeroblast, n = Math.floor(t / 3) % 2;
  if (going > 0) pbFxBeam(ctx, from, to, k, { start: pbFxOnce(fx.fadeFlare, going), body: pbFxOnce(fx.fadeBody, going), alpha: 2 * (1 - going) });
  else pbFxBeam(ctx, from, to, k, { start: width < 0.7 ? fx.start[0] : fx.flare[n], body: fx.body[n], end: fx.head[n], sy: width });
}

function* pbTeraBlast(b, user, target, move, helpers) {
  const k = user.scale, gather = 40;
  const mouth = (state) => pbLmOrbAtMouth(user, state.facing, 0, !state.fired);
  yield* pbLmChargedBeam(b, user, target, move, helpers, {
    from: mouth,
    gather,
    fire: 62,
    orb: { colors: PB_LS_LIGHT.colors, radius: 12 },
    stops: PB_LS_LIGHT.stops,
    bands: PB_LS_LIGHT.bands,
    width: 14,
    hit: { frac: 1, kb: 6, hitstop: 12, shake: 1, punch: 0.28, fx: 'spark', launch: 1.2 },
    gatherSfx: [['at32mc_ab_gather', 0.8, 1]],
    fireSfx: [['at32mc_ab_fire', 1, 0.95], ['at32mc_ab_thud', 0.7, 1]],
    onGather: (i) => pbLsHold(user, 'FinalSmash', Math.min(3, Math.floor((4 * i) / gather))), // its wings cross
    hold: (f) => pbLsHold(f, 'FinalSmash', 4),
    onFire: (i) => {
      pbLsHold(user, 'FinalSmash', 4 + (Math.floor(i / 3) % 3)); // its cry
      b.shakeAdd(0.05);
    },
    drawOrb: (ctx, p, r, t, state) => {
      if (PB_LS_FX.ready && !state.fired) pbFxPieceAt(ctx, pbFxFrame(PB_LS_FX.aeroblast.spark, t, 3), p, (k * r) / 12);
    },
    drawBeam: (ctx, p, end, t, state) => PB_LS_FX.ready && pbLsDrawTera(ctx, mouth(state), end, t, k * PB_LS_TERA_SCALE, state.beam, state.tail),
    onHit: () => {
      b.sfx('at32mc_ab_impact', 0.9, target.x);
      pbLmBurst(b, target, { stops: PB_LS_LIGHT.stops, count: 26, ring: 60, flash: [210, 250, 255] });
    },
  });
}

/* ----------------------------------------------------------------------------------------------------------------- Brine */

/** Brine's power: doubled on a foe down to half its HP. */
const pbBrinePower = (user) => 65 * (user.opp && user.opp.hp <= user.opp.maxHp / 2 ? 2 : 1);

function* pbBrine(b, user, target, move, helpers) {
  const k = user.scale * PB_LS_BRINE_SCALE, radius = 17 * k; // the sheet's ball of water
  const mouth = (state) => pbLmOrbAtMouth(user, state.facing, state.fired ? radius : radius * Math.max(0.1, state.orb), !state.fired);
  const salted = target.hp <= target.maxHp / 2; // the brine stings where it is hurt
  yield* pbLmChargedBeam(b, user, target, { ...move, power: move.power * (salted ? 2 : 1) }, helpers, {
    from: mouth,
    gather: 34,
    fire: 46,
    orb: { colors: PB_LS_WATER.colors, radius },
    stops: PB_SS_STOPS.water,
    bands: PB_LS_WATER.bands,
    width: 9,
    hit: { frac: 1, kb: 5, hitstop: 8, shake: 0.6, punch: 0.18, fx: 'water' },
    gatherSfx: [['water_charge', 0.8, 1], ['st27pc_pump_charge', 0.6, 1]],
    fireSfx: [['st27pc_pump_fire', 0.9, 1], ['m8_pump_burst', 0.7, 1]],
    onGather: () => pbLsHold(user, 'Blow', 1), // reared back, the water at its mouth
    hold: (f) => pbLsHold(f, 'Blow', 2),
    onFire: (i) => pbLsHold(user, 'Blow', 2 + (Math.floor(i / 4) % 6)),
    drawOrb: (ctx, p, r, t, state) => {
      if (PB_LS_FX.ready && !state.fired) pbFxPieceAt(ctx, pbFxFrame(PB_LS_FX.hydroPump.orb, t, 4), p, (k * r) / radius);
    },
    drawBeam: (ctx, p, end, t, state) => {
      if (!PB_LS_FX.ready) return;
      const { orb, body, head } = PB_LS_FX.hydroPump, n = Math.floor(t / 4) % orb.length;
      pbFxBeam(ctx, p, end, k, { start: state.tail > 0 ? null : orb[n], body: body[n], end: head[n], sy: state.beam });
    },
    onHit: () => {
      b.sfx('rb9_water_crash', 0.8, target.x);
      pbLmBurst(b, target, { stops: PB_SS_STOPS.water, count: salted ? 34 : 20, ring: 44 });
      if (salted) pbLmSay(b, target, 'THE BRINE STINGS!', '#8fd0ff');
    },
  });
}

/* -------------------------------------------------------------------------------------------------------- Chilling Water */

/** How high the column of water shoots, and how many balls of water come down, this many ticks apart. */
const PB_CW_HEIGHT = 190;
const PB_CW_BALLS = { count: 5, every: 7, speed: 13 };

/** A column of water from `top` down to `bottom` (screen heights) at `x`, the sheet's, its ripples running up it. */
function pbLsDrawColumn(ctx, fx, x, bottom, top, t, k) {
  const tile = fx.pillar.body[0], h = tile.h * k;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - 12 * k, top, 24 * k, bottom - top);
  ctx.clip();
  for (let y = bottom + h - ((t * 9) % h); y > top; y -= h - 1) pbFxPieceAt(ctx, tile, { x, y }, k, { flip: Math.floor(t / 4) % 2 > 0 });
  ctx.restore();
  pbFxPieceAt(ctx, pbFxFrame(fx.pillar.splash, t, 3), { x, y: top + 6 * k }, k); // its foaming top
}

function* pbChillingWater(b, user, target, move) {
  const k = user.scale, rng = b.vrng, column = { from: 0, to: 0 }, balls = []; // the column: how high its ends are above the mouth
  const vis = pbLsVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, fx) => {
      if (column.to - column.from > 2 && !user.hidden) {
        const mouth = user.pt('head'); // (its beak points up: the tip of its head is its crest)
        for (const dx of [-5, 5, 0]) // a thinner, lower jet either side of it
          pbLsDrawColumn(ctx, fx, mouth.x + dx * k, mouth.y - column.from, mouth.y - column.from - (column.to - column.from) * (dx ? 0.72 : 1), t + dx, k * (dx ? 0.9 : 1.6));
        if (!column.from) pbFxPieceAt(ctx, pbFxFrame(fx.pillar.splash, t, 3), { x: mouth.x, y: mouth.y + 2 * k }, k * 1.2);
      }
      for (const ball of balls) pbFxPieceAt(ctx, pbFxFrame(fx.waterPulse.blob.slice(1, 3), t, 3), ball, k * 0.7, { angle: Math.PI / 2 });
    },
  });
  let dealt = 0;
  try {
    // 1. It wraps its wings round itself, drawing the cold in...
    user.face(pbLmAngle(user, target));
    b.sfx('water_charge', 0.8, user.x, 0.9);
    for (let i = 0; i < 26; i++) {
      pbLsHold(user, 'SeaPillar', i < 8 ? 0 : i < 20 ? 1 : 2);
      pbLmInflow(b, pbLmBody(user), PB_ORB.iceStops, { near: 20, far: 46 });
      yield;
    }
    // ...and shoots a column of water up into the sky.
    b.threat(user, target, 'aoe');
    b.sfx('st27pc_pump_fire', 0.8, user.x, 1.1);
    pbLsHold(user, 'SeaPillar', 3);
    for (let i = 0; i < 32; i++) {
      column.to = Math.min(PB_CW_HEIGHT, (i + 1) * 15);
      column.from = Math.max(0, (i - 19) * 15); // its tail leaves the mouth
      if (i % 2 === 0) {
        const at = user.pt('head');
        b.fx.add({ x: at.x, y: at.y, vx: rng.range(-1.6, 1.6), vy: rng.range(-2, 0), grav: 0.1, life: 18, size: 1.8, stops: PB_SS_STOPS.water, shape: 'px', glow: 0.6 });
      }
      yield;
    }
    // 2. It comes down on the target, ball after ball: the first, the middle and the last strike.
    pbLsHold(user, 'SeaPillar', 4);
    b.sfx('rb9_water_whoomp', 0.7, target.x);
    const { count, every, speed } = PB_CW_BALLS, shares = { 0: 0.3, 2: 0.3, 4: 0.4 };
    for (let i = 0, landed = 0; landed < count; i++) {
      if (i % every === 0 && i / every < count) {
        const n = i / every, side = n % 2 ? (n === 1 ? -1 : 1) * (target.radius + 8) : 0;
        balls.push({ n, side, x: target.x + side, y: target.y - 170 });
      }
      for (const ball of [...balls]) {
        ball.x += (target.x + ball.side - ball.x) * 0.15;
        ball.y += speed;
        const floor = ball.side ? target.y : target.y - target.z - target.bodyH * 0.4;
        if (ball.y < floor) continue;
        balls.splice(balls.indexOf(ball), 1);
        landed++;
        pbLsSplash(b, { x: ball.x, y: floor }, k * 0.7);
        b.sfx('rb9_water_crash', 0.5, target.x, 1 + ball.n * 0.05);
        if (shares[ball.n] && pbLmCanHit(target))
          dealt += b.hit(user, target, move, { frac: shares[ball.n], kb: 1.5, kbAng: pbLmAngle(user, target), hitstop: 4, shake: 0.3, fx: 'water' }) || 0;
      }
      if (i === 14) pbLmReleaseShot(user);
      yield;
    }
    if (dealt > 0 && pbLmCanHit(target)) pbLmStage(b, target, 'atk', -1, 'ATTACK');
    else if (!dealt) b.miss(target, move);
    for (let i = 0; i < 8; i++) yield;
  } finally {
    vis.dead = true;
    user.freezeFrame = null;
  }
}

/* ---------------------------------------------------------------------------------------------------------- Ominous Wind */

/** Three of the sheet's dark balls wheeling round each other at `p`, radius `r` in all. */
function pbLsDrawOminous(ctx, p, r, t, k) {
  if (!PB_LS_FX.ready) return;
  for (let i = 0; i < 3; i++) {
    const a = t * 0.28 + (i * Math.PI * 2) / 3, size = k * (r / 14) * (0.85 + 0.25 * Math.sin(a));
    pbFxPieceAt(ctx, pbFxFrame(PB_LS_FX.shadowBall.ball, t + i, 4), { x: p.x + Math.cos(a) * r * 0.75, y: p.y + Math.sin(a) * r * 0.5 }, size);
  }
}

function* pbOminousWind(b, user, target, move, { glow }) {
  const k = user.scale, rng = b.vrng, gather = 30;
  yield* pbLmChargedOrb(b, user, target, move, glow, {
    from: (state) => pbLmOrbAtMouth(user, state.facing, 14 * Math.max(0.1, state.k), true),
    gather,
    radius: 14,
    speed: 8,
    stops: PB_LS_GHOST,
    hit: { frac: 1, kb: 4, hitstop: 7, shake: 0.5, punch: 0.14, fx: 'ghost' },
    gatherSfx: [['ghost', 0.7, 0.8], ['whirl', 0.4, 0.7]],
    fireSfx: [['wing_flap', 0.9, 0.8], ['ghost', 0.8, 1.1]],
    onGather: (i) => pbLsHold(user, 'DarkCast', i < 8 ? 0 : 1),
    hold: (f) => pbLsHold(f, 'DarkCast', 3), // its wings sweep the balls on their way
    drawOrb: (ctx, p, r, t) => pbLsDrawOminous(ctx, p, r, t, k),
    onFly: (p) => {
      for (let i = 0; i < 2; i++)
        b.fx.add({
          x: p.x + rng.range(-10, 10),
          y: p.y + rng.range(-12, 12),
          vx: rng.range(-0.6, 0.6),
          vy: rng.range(-0.6, 0.2),
          life: rng.int(14, 24),
          size: rng.range(1.8, 3.4),
          size1: 0.5,
          stops: PB_LS_GHOST,
          shape: 'glow',
        });
    },
    onHit: () => {
      pbLmBurst(b, target, { stops: PB_LS_GHOST, count: 26, ring: 46, speed: [0.8, 3.2] });
      if (!b.rng.chance(0.1)) return;
      for (const [stat, label] of [['atk', 'ATTACK'], ['def', 'DEFENSE'], ['spa', 'SP. ATK'], ['spd', 'SP. DEF'], ['spe', 'SPEED']]) pbLmStage(b, user, stat, 1, label);
    },
  });
}

/* --------------------------------------------------------------------------------------------------------- Psychic Noise */

/** How long the target cannot heal, ticks (the games' two turns). */
const PB_PN_NO_HEAL = 360;

/** The sheet's electric lash from `from` to `to`: its spark at the mouth, its zigzag stretched to the end. `bolts`: its frames. */
function pbLsDrawLash(ctx, from, to, t, k, bolts = PB_LS_FX.zap.bolt) {
  const bolt = pbFxFrame(bolts, t, 3), cut = Math.round(bolt.px + 12), reach = cut - bolt.px; // the spark ends 12 px right of its middle
  const length = Math.hypot(to.x - from.x, to.y - from.y) / k;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(from.x, from.y);
  ctx.rotate(Math.atan2(to.y - from.y, to.x - from.x));
  ctx.scale(k, k);
  if (length > reach) ctx.drawImage(bolt.img, bolt.x + cut, bolt.y, bolt.w - cut, bolt.h, reach, -bolt.py, length - reach, bolt.h);
  ctx.drawImage(bolt.img, bolt.x, bolt.y, cut, bolt.h, -bolt.px, -bolt.py, cut, bolt.h);
  ctx.restore();
}

/** Keeps `f` from healing for `ticks`: whatever it heals is gone again at the next tick. */
function pbLsBlockHealing(b, f, ticks) {
  const until = b.tick + ticks;
  let hp = f.hp;
  if (f.pbNoHealUntil > b.tick) return void (f.pbNoHealUntil = until);
  f.pbNoHealUntil = until;
  pbLmSay(b, f, `${f.name} WAS PREVENTED FROM HEALING!`, '#ff9ad0');
  b.visual({
    layer: 'none',
    owner: 'arena',
    update: () => {
      if (f.hp > hp) f.hp = f.hpChip = hp;
      hp = f.hp;
      return f.fainted || b.tick >= f.pbNoHealUntil;
    },
    draw: () => {},
  });
}

function* pbPsychicNoise(b, user, target, move) {
  const k = user.scale, lash = { grow: 0, reach: 0, facing: pbLmAngle(user, target) };
  const mouth = () => pbLmOrbAtMouth(user, lash.facing, 0, lash.reach === 0);
  const vis = pbLsVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, fx) => {
      if (user.hidden) return;
      const p = mouth(), to = pbLmBody(target);
      if (lash.reach > 0) pbLsDrawLash(ctx, p, { x: pbLmLerp(p.x, to.x, lash.reach), y: pbLmLerp(p.y, to.y, lash.reach) }, t, k);
      else if (lash.grow > 0) pbFxPieceAt(ctx, pbFxFrame(fx.aeroblast.spark, t, 3), p, k * 0.6 * lash.grow);
    },
  });
  let dealt = 0;
  const strike = (frac) => {
    if (!pbLmCanHit(target)) return;
    const got = b.hit(user, target, move, { frac, kb: 2, kbAng: lash.facing, hitstop: 5, shake: 0.4, fx: 'psychic' }) || 0;
    if (got > 0 && PB_LS_FX.ready) pbFxBurst(b, [0, 1, 0, 1, 0].map((n) => PB_LS_FX.zap.burst[n]), { x: target.x, y: target.y - target.z + 2 }, { k: k * 0.9, ticks: 4, grow: 0.3 });
    if (got > 0) b.sfx('lg13r3d_psy_gather', 0.5, target.x, 1.6);
    dealt += got;
  };
  try {
    // It rears its head back, a spark at its mouth...
    b.sfx('beam_charge', 0.5, user.x, 1.5);
    for (let i = 0; i < 28; i++) {
      pbLsHold(user, 'Howl', 0);
      lash.facing = pbLmTurnTo(user, target, lash.facing, 0.2);
      lash.grow = pbLmChargeGrowth(i, 28);
      pbLmInflow(b, mouth(), PB_LS_PSYCHIC);
      yield;
    }
    // ...and cries out: the lash whips over to the target, rings of noise running out with it.
    b.threat(user, target, 'proj');
    b.sfx('screech', 0.8, user.x, 1.2);
    b.sfx('zap', 0.7, user.x, 1.1);
    for (let i = 0; i < 34; i++) {
      pbLsHold(user, 'Howl', 1 + (Math.floor(i / 4) % 2));
      lash.reach = Math.min(1, (i + 1) / 8);
      if (i % 7 === 0) b.fx.add({ ...mouth(), life: 20, size: 6, size1: 54, stops: PB_LS_PSYCHIC, shape: 'ring', width: 2.5, add: true, squash: 0.8 });
      if (i === 8) strike(0.5);
      if (i === 22) strike(0.5);
      yield;
    }
    if (dealt > 0 && pbLmCanHit(target)) pbLsBlockHealing(b, target, PB_PN_NO_HEAL);
    else if (!dealt) b.miss(target, move);
    vis.dead = true;
    pbLmReleaseShot(user);
    for (let i = 0; i < 10; i++) yield;
  } finally {
    vis.dead = true;
    user.freezeFrame = null;
  }
}

/* ------------------------------------------------------------------------------------------------------ Gust (and Whirlwind) */

/**
 * The user beats its wings and one of the sheet's whirlwinds rises before it, runs across to the target and turns round it. Gust and
 * Whirlwind (status-moves.js) share it.
 * @param {{frames: string, height: number, stops: Array, sfx: string, onReach: (way: number) => void}} o  frames: the sheet's whirl
 *        ('wind', 'sand'); onReach: what it does to the target, the way it blew
 */
function* pbLsThrowWhirl(b, user, target, move, { frames, height, stops, sfx, onReach }) {
  const rng = b.vrng, whirl = { x: 0, y: 0, rise: 0, alpha: 1 };
  const vis = pbLsVisual(b, {
    layer: 'depth',
    y: () => whirl.y + 1,
    draw: (ctx, t, age, fx) => {
      if (whirl.rise > 0.03) pbFxPieceAt(ctx, pbFxFrame(fx.whirl[frames], t, 3), whirl, (height * whirl.rise) / 48, { alpha: whirl.alpha });
    },
  });
  const swirl = () => {
    const a = rng.range(0, Math.PI * 2), r = rng.range(8, height * 0.6);
    b.fx.add({ x: whirl.x + Math.cos(a) * r, y: whirl.y + Math.sin(a) * r * 0.4, vx: -Math.sin(a) * 1.8, vy: Math.cos(a) * 0.7, vz: rng.range(0.6, 2), life: rng.int(12, 22), size: rng.range(1.2, 2.4), stops, shape: 'streak', stretch: 2 });
  };
  try {
    // It beats its wings twice; the whirlwind rises between it and the target.
    user.play(pbLmPose(user, 'Flap', 'Charge', 'Idle'), { loop: true });
    let way = pbLmAngle(user, target);
    for (let i = 0; i < 30; i++) {
      way = pbLmTurnTo(user, target, way, 0.2);
      whirl.x = user.x + Math.cos(way) * (user.radius + 14);
      whirl.y = user.y + Math.sin(way) * (user.radius + 14);
      whirl.rise = pbLmChargeGrowth(i, 30);
      if (i % 17 === 0) b.sfx('wing_flap', 0.9, user.x, 0.9);
      if (i % 2 === 0) swirl();
      yield;
    }
    // It runs across...
    b.threat(user, target, 'proj');
    b.sfx(sfx, 0.8, user.x);
    let reached = false;
    for (let i = 0; i < Math.ceil((move.range[1] + 40) / 7) && !reached; i++) {
      if (pbLmCanHit(target)) way += pbLmWrap(pbLmAngle(whirl, target) - way) * 0.15;
      pbLmStep(b, whirl, way, 7);
      swirl();
      reached = pbLmCanHit(target) && pbLmDistance(whirl, target) <= target.radius + 10;
      yield;
    }
    // ...and turns round the target, dying down.
    if (reached) onReach(way);
    else b.miss(target, move);
    user.play('Idle', { loop: true });
    for (let i = 0; i < 22; i++) {
      if (reached && !target.hidden) [whirl.x, whirl.y] = [target.x, target.y];
      whirl.alpha = 1 - i / 22;
      whirl.rise = 1 + i / 44;
      if (i % 2 === 0) swirl();
      yield;
    }
  } finally {
    vis.dead = true;
  }
}

const PB_LS_WIND = [[0, [255, 255, 255], 0.9], [0.5, [170, 225, 255], 0.8], [1, [110, 170, 235], 0]];

function* pbGust(b, user, target, move) {
  yield* pbLsThrowWhirl(b, user, target, move, {
    frames: 'wind',
    height: 46 * user.scale,
    stops: PB_LS_WIND,
    sfx: 'yl49f_twister',
    onReach: (way) => b.hit(user, target, move, { frac: 1, kb: 4, kbAng: way, hitstop: 5, shake: 0.35, punch: 0.1, fx: 'wind', launch: 1.4 }),
  });
}
