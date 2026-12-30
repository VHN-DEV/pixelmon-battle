// Engine patch 111-snorlax-moves: Pulverizing Pancake, Snorlax's own Z-Move, that the engine lacked (what it shows: prelude.js). After the anime,
// where Snorlax leaps into the sky and comes down on the foe as a mountain in golden light.

/** Its golden fire, coolest band first: [colour, alpha] (pbDrawFire, patch 33). */
const PB_SX_FIRE = [
  [[196, 120, 16], 0.4],
  [[232, 158, 24], 0.85],
  [[255, 198, 44], 0.95],
  [[255, 224, 100], 1],
  [[255, 244, 176], 1],
  [[255, 255, 238], 1],
];
/** ... its sparks. */
const PB_SX_GOLD = [
  [0, [255, 255, 236], 1],
  [0.35, [255, 230, 120], 1],
  [0.75, [244, 176, 40], 0.9],
  [1, [170, 100, 10], 0],
];
const PB_SX_GLOW = [255, 206, 84];

/** Which of the sheet's great Snorlax it is. */
const pbSxGiantOf = (f, { giant }) => (f.rkShiny ? giant.shiny : f.spec?.dex?.startsWith('0143-0002') ? giant.altcolor : giant.normal);

/** Fire of radius r about (x, y), streaming the way `flow` points. */
const pbSxFire = (ctx, x, y, r, t, flow, out = 0) =>
  pbDrawFire(ctx, x, y, (dx, dy) => pbFireBallHeat(dx, dy, r, flow), r * 2.4, t, flow, r * 0.18, out, PB_SX_FIRE);

/**
 * Light stands up out of `at` into the sky, `wide` across, and grows thin; a dome of it opens over the ground, `wide` high. (Shell by shell a
 * visual of its own: in 2.5D only drawings up to 200 px stand upright, larger ones are laid on the floor.)
 */
function pbSxPillarOfLight(b, at, wide, glow) {
  const LIFE = 40, SHELLS = [[1, 0.3, PB_SX_GLOW], [0.66, 0.5, [255, 232, 150]], [0.34, 0.85, [255, 254, 236]]]; // prettier-ignore
  const opens = (age) => pbLmEaseOut(Math.min(1, age / 9)),
    fades = (age) => Math.min(1, (LIFE - age) / 16);
  const shows = (draw) => b.visual({ layer: 'top', owner: 'arena', life: LIFE, draw });
  shows((ctx, t, age) => {
    const half = wide * 0.5 * opens(age) * (1 - (age / LIFE) * 0.75);
    for (const [part, alpha, colour] of SHELLS) {
      ctx.fillStyle = pbLmRgba(colour, alpha * fades(age));
      ctx.fillRect(Math.round(at.x - half * part), at.y - 420, Math.round(2 * half * part), 420);
    }
    glow(ctx, at.x, at.y - wide * 0.3, wide * 1.7 * opens(age), PB_SX_GLOW, 0.6 * fades(age));
  });
  for (const [part, alpha, colour] of SHELLS)
    shows((ctx, t, age) => {
      const r = wide * opens(age) * part;
      ctx.fillStyle = pbLmRgba(colour, alpha * fades(age));
      ctx.beginPath();
      ctx.ellipse(at.x, at.y, r, r * 0.8, 0, Math.PI, 0);
      ctx.ellipse(at.x, at.y, r, r * 0.3, 0, 0, Math.PI);
      ctx.fill();
    });
}

/** It has come down on `at`: light, the sheet's blast, dust and stones, and a crater. */
function pbSxPancakes(b, at, wide, { slam, glow }) {
  pbSxPillarOfLight(b, at, wide * 0.8, glow);
  pbSxBurst(b, 'blast.gold', { x: at.x, y: at.y - wide * 0.22 }, { k: (wide * 1.3) / 118, ticks: 5, grow: 0.3 });
  slam(b, at.x, at.y, 2.2, { sfx: false, ringCol: '#fff2c0', chunks: 14 });
  for (const side of [-1, 1]) pbSxSplash(b, { x: at.x + side * wide * 0.5, y: at.y + 2 }, wide * 0.55);
  for (const [n, life] of [26, 34, 44].entries())
    b.fx.add({ ...at, life, size: 10, size1: wide * (0.9 + 0.35 * n), stops: PB_SX_GOLD, shape: 'ring', layer: 'ground', width: 5 });
  pbLmSparks(b, { x: at.x, y: at.y - 10 }, PB_SX_GOLD, 40, [3, 8]);
  b.decals.crater(at.x, at.y + 2, wide * 0.3);
  for (let n = 0; n < 7; n++) {
    const way = (n / 7) * Math.PI * 2 + 0.3;
    b.decals.crack(at.x + Math.cos(way) * wide * 0.26, at.y + Math.sin(way) * wide * 0.13, 18, way);
  }
  b.flash([255, 244, 200], 0.4, 8);
  b.shakeAdd(1.4);
  b.punch(0.4);
  b.sfx('quake', 1, at.x, 0.7);
  b.sfx('st27pc_heavy_slam', 1, at.x, 0.7);
  b.sfx('rock', 0.7, at.x, 0.7);
}

function* pbSxPancake(b, user, target, move, helpers) {
  const GATHER = 46, RUN = 40, NEAR = 78, RISE = 20, FALL = 34, AIMS = 16, SKY = 250; // prettier-ignore
  const { glow, dust } = helpers, k = user.scale, z = user.z; // prettier-ignore
  let facing = pbLmAngle(user, target), power = 0, flow = PB_FIRE_UP, fall = 0, at = null, shadow; // prettier-ignore
  // as a mountain over the target: larger the larger that is
  const wide = Math.max(128 * k, target.radius * 5);
  const aura = b.visual({
    layer: 'depth',
    y: () => user.y - 0.6,
    draw: (ctx, t) => {
      if (power < 0.05 || user.hidden) return;
      const { x, y } = pbLmBody(user);
      glow(ctx, x, y, user.bodyH * 1.5 * power, PB_SX_GLOW, 0.5 * power);
      pbSxFire(ctx, x, y + user.bodyH * 0.12, user.bodyH * (0.35 + 0.35 * power), t, flow);
    },
  });
  const giant = pbSxVisual(b, {
    layer: 'top',
    owner: 'arena',
    draw: (ctx, t, age, fx) => {
      if (fall <= 0 || fall >= 1) return;
      const [piece] = pbSxGiantOf(user, fx), size = (wide / piece.w) * pbLmLerp(0.2, 1, fall * fall), high = piece.h * size; // prettier-ignore
      const y = at.y - SKY * 0.8 * (1 - fall) - high * 0.45;
      glow(ctx, at.x, y, piece.w * size * 0.9, PB_SX_GLOW, 0.7);
      pbSxFire(ctx, at.x, y, piece.w * size * 0.42, t, PB_FIRE_UP);
      pbFxPieceAt(ctx, piece, { x: at.x, y }, size);
    },
  });
  try {
    // Its eyes flash, and golden fire flares up round it...
    b.sfx('beam_charge', 0.8, user.x, 0.7);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.25);
      power = pbLmChargeGrowth(i, GATHER);
      pbZrHold(user, 'Rages', 0);
      pbLmInflow(b, pbLmBody(user), PB_SX_GOLD, { near: 22, far: 46, size: [1, 2.2] });
      if (i === 6) b.sfx('twinkle', 0.7, user.x, 0.8);
      if (i === 22) b.sfx('m8x_lax_grunt', 0.8, user.x, 0.8);
      if (i % 6 === 0) b.shakeAdd(0.06 + 0.12 * power);
      yield;
    }
    // ... it runs, dust flying up behind it...
    Object.assign(user, { ghost: true, melee: true, scripted: true });
    b.threat(user, target, 'dash');
    b.sfx('dash', 0.8, user.x, 0.6);
    for (let i = 0; i < RUN && pbLmDistance(user, target) > NEAR; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.15);
      flow = { x: -Math.cos(facing) * 0.9, y: -Math.sin(facing) * 0.9 - 0.43 };
      pbLmStep(b, user, facing, Math.min(5.5, 2 + i * 0.4));
      pbZrHold(user, 'HeavyRun', Math.floor(i / 3) % 4);
      if (i % 6 === 0) {
        pbSxSplash(b, { x: user.x - Math.cos(facing) * 22 * k, y: user.y - Math.sin(facing) * 14 * k + 2 }, 26 * k);
        b.sfx('land', 0.4, user.x, 0.7);
        b.shakeAdd(0.1);
      }
      yield;
    }
    // ... and leaps up out of sight.
    flow = PB_FIRE_UP;
    for (let i = 0; i < 6; i++) {
      pbZrHold(user, 'SitsDown', 1);
      yield;
    }
    pbSxSplash(b, { x: user.x, y: user.y + 2 }, 60 * k);
    dust(b, user.x, user.y, 12, 1.8);
    b.sfx('og11_jet', 0.7, user.x, 0.8);
    for (let i = 1; i <= RISE; i++) {
      const u = i / RISE;
      Object.assign(user, { z: z + SKY * u * u, vz: 0, alpha: Math.min(1, (1 - u) * 5) });
      pbZrHold(user, 'LeapsHigh', 0);
      pbLmSparks(b, pbLmBody(user), PB_SX_GOLD, 2, [0.5, 2]);
      if (i % 2 === 0) user.afterimage(PB_SX_GLOW, 10);
      yield;
    }
    // Out of the sky, over the target wherever it went, it comes down larger and larger.
    Object.assign(user, { hidden: true, alpha: 1, z: 0 });
    at = pbSxLanding(b, target);
    shadow = pbSxShadow(b, wide * 0.55, () => at, () => fall); // prettier-ignore
    b.sfx('lg13l_gust', 0.6, at.x, 0.6);
    for (let i = 1; i <= FALL; i++) {
      fall = i / (FALL + 1);
      if (i <= AIMS && pbLmCanHit(target)) at = pbSxLanding(b, target);
      if (i === AIMS) b.threat(user, target, 'dash');
      if (i % 4 === 0) b.shakeAdd(0.05 + 0.15 * fall);
      yield;
    }
    fall = 1;
    Object.assign(user, { hidden: false, ...at });
    pbZrHold(user, 'LandsFlat', 1);
    pbSxPancakes(b, at, wide, helpers);
    if (!pbLmCanHit(target) || pbLmDistance(target, at) > wide * 0.5 + target.radius * 0.5) b.miss(target, move);
    else b.hit(user, target, move, { frac: 1, kb: 8, kbAng: pbLmDistance(target, at) > 1 ? pbLmAngle(at, target) : facing, hitstop: 20, shake: 1.6, punch: 0.4, fx: 'spark', launch: 3.4 }); // prettier-ignore
    shadow.dead = true;
    // It lies there on its back, and gets up.
    for (let i = 0; i < 58; i++) {
      pbZrHold(user, 'LandsFlat', i < 5 ? 1 : i < 11 ? 2 : i < 42 ? 3 + (Math.floor(i / 9) % 2) : i < 50 ? 5 : 6);
      power = Math.max(0, power - 0.1);
      if (i === 24) user.melee = false;
      yield;
    }
    pbTfRest(user);
  } finally {
    for (const visual of [aura, giant, shadow]) if (visual) visual.dead = true;
    Object.assign(user, { hidden: false, alpha: 1, scripted: false, ghost: false, melee: false, freezeFrame: null });
    if (user.z > z + 40) user.z = z; // (broken off high up)
  }
}

/**
 * Adds the hidden species pbSnorlaxMoves, the holder of the moves the engine lacked, to the species table (as pbLugiaMoves: patch 21).
 * @param {object} table  the engine's species table
 * @param {{glow: Function, slam: Function, dust: Function, clash: Function}} helpers  the engine's soft glow, its heavy blow on the ground, its
 *   dust, and two who strike at each other
 */
function pbAddSnorlaxMoves(table, helpers) {
  const base = table.bisharp;
  if (!base) throw new Error('pbSnorlaxMoves: no bisharp to base the move holder on');
  const pancake = {
    // (the power the games have; the cooldown as Giga Impact's, as much longer as it is stronger)
    ...{ name: 'Pulverizing Pancake', type: 'normal', cat: 'phys', power: 210, range: [40, 200], cooldown: 1260, pbOwnSize: true },
    *run(b, user, target) {
      yield* pbSxPancake(b, user, target, this, helpers);
    },
  };
  table.pbSnorlaxMoves = {
    ...base,
    moves: [pancake, ...pbSxNewMoves(helpers)],
    locked: true,
    held: true,
    mega: undefined,
    megaAlt: undefined,
  };
}
