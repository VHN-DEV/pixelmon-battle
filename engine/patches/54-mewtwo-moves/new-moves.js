// Engine patch 54-mewtwo-moves: the moves Mewtwo knows in the games and the engine lacks (what each shows: prelude.js).

/**
 * Adds the hidden species pbMewtwoMoves, the holder of these moves, to the species table (as pbLugiaMoves: patch 21).
 * @param {object} table  the engine's species table
 * @param {{glow: Function, multiplier: Function}} helpers  the engine's soft glow, and a type's strength against others
 */
function pbAddMewtwoMoves(table, helpers) {
  const base = table.bisharp;
  if (!base) throw new Error('pbMewtwoMoves: no bisharp to base the move holder on');
  const moves = [
    // (as the engine's Night Shade: damage by the target's HP, so its type tells a computer player nothing but whether it works)
    ['Psywave', 'psychic', 'spec', 0, [30, 190], 240, pbPsywave, { projectile: true, fixedFrac: PB_PSYWAVE, powerFor: (user) => (user.opp && pbIsDark(user.opp) ? 0 : 65 / (helpers.multiplier('psychic', user.opp?.types || []) || 1)) }],
    ['Teleport', 'psychic', 'status', 0, [0, 400], 240, pbTeleport, { utility: pbTeleportWorth }],
    ['Disable', 'normal', 'status', 0, [0, 260], 600, pbDisable, { utility: pbDisableWorth }],
  ].map(([name, type, cat, power, range, cooldown, play, flags]) => ({
    name,
    type,
    cat,
    power,
    range,
    cooldown,
    ...flags,
    *run(b, user, target) {
      yield* play(b, user, target, this, helpers);
    },
  }));
  table.pbMewtwoMoves = { ...base, moves, locked: true, held: true, mega: undefined, megaAlt: undefined };
}

/* --------------------------------------------------------------------------------------------------------------- Psywave */

/** Its damage: this share of the target's HP, 0.5 to 1.5 times by chance (the games': the user's level, 0.5 to 1.5 times). */
const PB_PSYWAVE = 0.18;
const pbIsDark = (f) => (f.showTypes || f.types).includes('dark');

function* pbPsywave(b, user, target, move) {
  const k = pbMtScale(user), rng = b.vrng, isShadow = pbMtIsShadow(user), stops = isShadow ? PB_MT_STOPS.dark : PB_MT_STOPS.psychic;
  const whirl = { x: user.x, y: user.y, rise: 0, alpha: 1, at: 'user' };
  let way = pbLmAngle(user, target);
  const vis = pbMtVisual(b, {
    layer: 'depth',
    y: () => whirl.y + 1,
    draw: (ctx, t, age, fx) => {
      if (whirl.rise <= 0.03) return;
      // it rises round Mewtwo frame by frame, then turns; Shadow Mewtwo's breaks into darker ones where it strikes
      const isGust = whirl.at === 'target' && isShadow, frames = isGust ? fx.whirl.gust : fx.whirl[isShadow ? 'dark' : 'light'];
      const frame = isGust ? 1 + (Math.floor(t / 3) % 5) : whirl.rise < 1 ? Math.floor(whirl.rise * 4) : 2 + (Math.floor(t / 3) % 3);
      pbFxPieceAt(ctx, frames[frame], whirl, k * (whirl.at === 'user' ? 1.1 : 0.95), { alpha: whirl.alpha });
    },
  });
  const swirl = () => {
    const a = rng.range(0, Math.PI * 2), r = rng.range(10, 30) * k;
    b.fx.add({ x: whirl.x + Math.cos(a) * r, y: whirl.y + Math.sin(a) * r * 0.4, vx: -Math.sin(a) * 1.8, vy: Math.cos(a) * 0.7, vz: rng.range(0.8, 2.4), life: rng.int(12, 22), size: rng.range(1.4, 2.6), stops, shape: 'streak', stretch: 2, glow: 0.8 });
  };
  try {
    // It winds up and spins, and a whirlwind of its power rises round it...
    b.sfx('lg13r3d_psy_gather', 0.7, user.x);
    b.sfx('whirl', 0.6, user.x, 0.8);
    for (let i = 0; i < 40; i++) {
      pbMtHold(user, 'VortexSpin', i < 18 ? Math.floor(i / 3) : 6 + (Math.floor((i - 18) / 2) % 6));
      way = pbLmTurnTo(user, target, way, 0.2);
      Object.assign(whirl, { x: user.x, y: user.y - user.z, rise: pbLmChargeGrowth(Math.max(0, i - 8), 32) });
      if (i > 8) swirl();
      b.dimT = 0.2 * Math.min(1, i / 12);
      yield;
    }
    // ...which it sends across to the target.
    b.threat(user, target, 'proj', whirl);
    b.sfx('yl49f_twister', 0.8, user.x, 1.2);
    b.sfx('m8b_psy_whoosh', 0.8, user.x);
    whirl.at = 'way';
    whirl.y = user.y;
    let reached = false;
    for (let i = 0; i < Math.ceil((move.range[1] + 40) / 7) && !reached; i++) {
      pbMtHold(user, 'VortexSpin', i < 14 ? 12 : 13);
      if (pbLmCanHit(target)) way += pbLmWrap(pbLmAngle(whirl, target) - way) * 0.15;
      pbLmStep(b, whirl, way, 7);
      swirl();
      reached = pbLmCanHit(target) && pbLmDistance(whirl, target) <= target.radius + 8;
      b.dimT = 0.2;
      yield;
    }
    if (!reached) b.miss(target, move);
    else if (pbIsDark(target)) pbLmSay(b, target, `IT DOESN'T AFFECT ${target.name}...`, '#c8c8c8');
    else {
      const strength = b.rng.range(0.5, 1.5);
      b.hit(user, target, move, { frac: 1, fixed: Math.max(1, Math.round(target.maxHp * PB_PSYWAVE * strength)), kb: 1.5 + strength, kbAng: way, hitstop: Math.round(4 + 7 * strength), shake: 0.3 + 0.4 * strength, punch: 0.1 * strength, fx: 'dark', launch: 1.5 });
      b.sfx('m8b_psy_burst', 0.7, target.x, 1.3 - 0.3 * strength);
      pbLmBurst(b, target, { stops, count: Math.round(14 * strength), ring: 34 + 20 * strength });
      whirl.at = 'target';
    }
    // It turns round the target, dying down.
    pbLmReleaseShot(user);
    for (let i = 0; i < 24; i++) {
      if (reached && !target.hidden) Object.assign(whirl, { x: target.x, y: target.y });
      whirl.alpha = Math.min(1, (24 - i) / 14);
      if (i % 2 === 0) swirl();
      yield;
    }
  } finally {
    vis.dead = true;
    user.freezeFrame = null;
  }
}

/* -------------------------------------------------------------------------------------------------------------- Teleport */

/** Worth it when the target is in the middle of an attack: it gets out of the way. */
const pbTeleportWorth = (user, target) => (target?.action && target.actionIsMove && target.lastMove?.power > 0 ? 45 : 6);

/**
 * Fighter `f` closing to a point of light where it stands, or (`opening`) opening out of one, over `ticks`: its shape, all light,
 * draws in to a line, and round Mewtwo's the sheet's outline of it.
 */
function pbMtBlink(b, f, opening, ticks = 8) {
  const { x, y, z } = f, k = pbMtScale(f), flip = Math.cos(f.ang) < 0, isDrawn = !!f.sp?.anims?.TwinPalm, middle = f.bodyH * 0.7;
  const shut = (age) => (opening ? 1 - Math.min(1, age / ticks) : Math.min(1, age / ticks));
  b.sfx('psychic', 0.5, x, opening ? 2 : 1.7);
  pbMtVisual(b, {
    layer: 'top',
    owner: 'arena',
    life: opening ? ticks : ticks + 4,
    update: (age) => {
      const u = shut(age), tall = 1 + 0.3 * u;
      if (u < 1) f.afterimage([214, 180, 255], 2, { x, y, z: z + middle * (1 - tall), sx: f.scale * (1 - u), sy: f.scale * tall, tintA: 0.9, alpha0: 0.9, hold: true });
    },
    draw: (ctx, t, age, fx) => {
      const u = shut(age), outline = fx.blink.outline;
      if (isDrawn && u < 0.8) pbFxPieceAt(ctx, outline[Math.floor((u / 0.8) * 3)], { x, y: y - z }, k, { flip });
      if (u >= 0.8) pbFxPieceAt(ctx, outline[3], { x, y: y - z - middle + 27 * k }, k, { alpha: Math.min(1, (ticks + 4 - age) / 4) });
    },
  });
}

/** Where it comes back: behind the target's back, near enough to strike, inside the arena. */
function pbMtBehind(b, user, target) {
  const gap = user.radius + target.radius + 24, { minX, maxX, minY, maxY } = b.bounds;
  const inside = (way) => ({ x: Math.min(maxX, Math.max(minX, target.x + Math.cos(way) * gap)), y: Math.min(maxY, Math.max(minY, target.y + Math.sin(way) * gap)) });
  // against the edge of the arena there is no room behind it: then beside it
  const spots = [Math.PI, Math.PI / 2, -Math.PI / 2, 0].map((turn) => inside(target.ang + turn));
  return spots.find((spot) => pbLmDistance(spot, target) > gap - 12) || spots[0];
}

/** (blink: how it goes and comes back, Mewtwo's or another Pokémon's: patch 89) */
function* pbTeleport(b, user, target, move, helpers, blink = pbMtBlink) {
  try {
    // It closes to a point of light, and nothing can hit it...
    pbMtEyes(b, user);
    for (let i = 0; i < 4; i++) yield;
    blink(b, user, false);
    Object.assign(user, { alpha: 0, underground: true, ghost: true, undergroundMissShown: 0 });
    for (let i = 0; i < 14; i++) yield;
    // ...and is back behind the target.
    const spot = pbMtBehind(b, user, target);
    Object.assign(user, { ...spot, kvx: 0, kvy: 0 });
    user.face(pbLmAngle(user, target));
    blink(b, user, true);
    for (let i = 0; i < 8; i++) yield;
    Object.assign(user, { alpha: 1, underground: false, ghost: false });
    pbLmSparks(b, pbLmBody(user), PB_MT_STOPS.pink, 12, [1, 3]);
    for (let i = 0; i < 4; i++) yield;
  } finally {
    Object.assign(user, { alpha: 1, underground: false, ghost: false });
  }
}

/* --------------------------------------------------------------------------------------------------------------- Disable */

/** For how many ticks the target cannot use the move: 8 s (the games': 4 turns). */
const PB_DISABLE_TICKS = 480;
const pbIsDisabled = (f, move) => f.pbDisabled?.name === move.name && f.pbDisabled.until > f.b.tick;

/** The move it would take from `target`: its last one, if it is one of its own and not taken already. */
const pbMoveToDisable = (target) => target?.moves?.find((move) => move.name === target.lastMove?.name && !pbIsDisabled(target, move));

const pbDisableWorth = (user, target) => {
  const move = pbMoveToDisable(target);
  return !move || target.pbDisabled?.until > target.b.tick ? 0 : move.cat === 'status' ? 35 : Math.min(75, 20 + move.power * 0.5);
};

/** What of Disable is Mewtwo's (Gardevoir's: patch 89): its light, its pose for tick i of its eyes lighting up and of holding the target, what runs
 *  from its eyes to the target, what closes round it, and the colour of what is said. */
const PB_MT_DISABLE = {
  visual: pbMtVisual,
  light: [255, 40, 70],
  stops: [[0, [255, 255, 255], 1], [0.35, [255, 110, 130], 1], [1, [200, 0, 50], 0]],
  glares: (user, i) => pbMtHold(user, 'RedStare', i < 8 ? 0 : 1),
  holds: (user, i) => pbMtHold(user, 'RedStare', i < 18 ? 2 + (Math.floor(i / 5) % 3) : 5),
  drawBeam: (ctx, fx, from, to, t, k) => pbMtDrawBolt(ctx, from, to, t, k * 0.7, 5, false, ['#a00028', '#ff3c5a', '#ffe0e6']),
  closes: (b, target, k) => pbMtRing(b, target, k * 1.2, { closing: true }),
  says: '#ff8a9a',
}; // prettier-ignore

function* pbDisable(b, user, target, move, { glow }, look = PB_MT_DISABLE) {
  const k = pbMtScale(user), { light: LIGHT, stops } = look, stare = { on: 0, beam: 0 };
  const eyes = () => {
    const head = user.pt('head');
    return { x: head.x + Math.cos(user.ang) * 4 * k, y: head.y + 3 * k };
  };
  const vis = look.visual(b, {
    layer: 'top',
    draw: (ctx, t, age, fx) => {
      if (user.hidden || stare.on <= 0.02) return;
      const at = eyes();
      glow(ctx, at.x, at.y, 14 * k * stare.on, LIGHT, 0.8);
      if (stare.beam > 0 && !target.hidden) look.drawBeam(ctx, fx, at, pbLmBody(target), t, k);
    },
  });
  try {
    // Its eyes light up...
    pbMtEyes(b, user);
    b.sfx('psychic', 0.6, user.x, 0.6);
    user.face(pbLmAngle(user, target));
    for (let i = 0; i < 22; i++) {
      look.glares(user, i);
      stare.on = pbLmChargeGrowth(i, 22);
      if (i % 2 === 0) pbLmInflow(b, eyes(), stops, { near: 8, far: 22 });
      b.dimT = 0.3 * Math.min(1, i / 10);
      yield;
    }
    // ...and their gaze takes hold of the target.
    const taken = pbLmCanHit(target) && !target.protecting && !target.sub && pbMtInReach(user, target, move.range) ? pbMoveToDisable(target) : null;
    b.sfx('zap', 0.6, user.x, 0.7);
    if (taken) {
      target.pbDisabled = { name: taken.name, until: b.tick + PB_DISABLE_TICKS };
      pbLmSay(b, target, `${taken.name.toUpperCase()} WAS DISABLED!`, look.says);
      b.sfx('d18th_psy_grip', 0.8, target.x, 0.8);
      look.closes(b, target, k);
      pbLmSparks(b, pbLmBody(target), stops, 14);
    } else b.miss(target, move);
    for (let i = 0; i < 26; i++) {
      look.holds(user, i);
      stare.beam = i < 8 ? 1 : 0;
      stare.on = Math.min(1, (26 - i) / 10);
      if (taken && i < 20) pbMtRim(target, LIGHT);
      b.dimT = 0.3 * Math.min(1, (26 - i) / 12);
      yield;
    }
    pbLmReleaseShot(user);
    for (let i = 0; i < 6; i++) yield;
  } finally {
    vis.dead = true;
    user.freezeFrame = null;
  }
}
