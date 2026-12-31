// Engine patch 123-thunder-moves: three moves of Electric Pokémon that the engine lacked, drawn with the lightning of a Smash-style sheet of
// XxAlexsmashxX's: the atlas public/assets/fx/thunder-smash.png (tools/sprites/thunder-smash-fx.js). The sheet is of a creature that is no
// Pokémon, so nothing else of it is used. They play as in the anime and the games, and their electricity is yellow there and here:
//
//     Thunder Cage     Regieleki's own (EP1202, Sword and Shield). A bolt climbs from it to a point high over the target, and bolts come
//                      down from there on all sides, the bars of a cage; it closes to a round net of lightning. The target stays in it:
//                      it cannot switch out and loses 1/32 of its HP every 3 s, four times (pbCmHold, patch 11).
//     Wildbolt Storm   Thundurus's own (Scarlet and Violet). Storm clouds gather over the target, a dark whirlwind rises round it, and
//                      lightning strikes into it four times, the last the hardest. Every foe in the storm is hit; 20% to paralyze.
//     Eerie Impulse    waves of electricity leave its body one after another, swell, and scatter on the target: its Sp. Atk falls by two.
//
// A hidden species, pbThunderMoves, holds them; move pools name them (tools/species/add-engine-moves.js).

/** The sheet's effects. */
const PB_TH_FX = pbFxAtlas('thunder-smash');
const { visual: pbThVisual, burst: pbThBurst } = pbFxDrawnWith(PB_TH_FX);

/** Gathering power. */
const pbThGathers = (f) => f.play(pbLmPose(f, 'Charge', 'Idle'), { loop: true });
/** Letting it go: held in the frame its shot leaves in, or where its sprite has none, its blow lands in. */
function pbThLetsGo(f) {
  if (f.sp?.anims?.Shoot) return pbLmHoldShot(f);
  f.play(pbLmPose(f, 'Attack', 'Idle'));
  f.freezeFrame = f.sp?.anims?.Attack?.hit ?? null;
}

/** Shows both fighters, and `high` px over the target's feet. The move clears it when it ends (pbThLooksBack). */
function pbThLooksUp(b, user, target, high) {
  const wide = Math.abs(user.x - target.x) / 2 + 80, deep = Math.abs(user.y - target.y) / 2;
  b.camWide = { x: (user.x + target.x) / 2, y: Math.min(user.y, target.y) - 45, l: wide, t: deep + high, b: deep + 80, owner: user };
} // prettier-ignore
const pbThLooksBack = (b, user) => b.camWide?.owner === user && (b.camWide = null);

/* ---------------------------------------------------------------------------------------------------------- Thunder Cage */

/** How many times the sheet's size the net round fighter `f` is, so that it is inside (of a whale, the middle). */
const pbThNetRound = (f) => Math.max(f.bodyH * 1.35, f.radius * 2.6, 22) / 48;

/** The net stays round a fighter it holds, faint, and flares up now and then, for as long as `trap` does. */
function pbThHoldingNet(b, f, trap) {
  let shown = 0;
  pbThVisual(b, {
    layer: 'top',
    owner: 'arena',
    update: () => {
      shown += f.rkTrap === trap && !f.fainted && b.fighters.includes(f) ? 0.08 : -0.08;
      return (shown = Math.min(1, shown)) <= 0;
    },
    draw: (ctx, t, age, { sphere: { net } }) =>
      !f.hidden && pbFxPieceAt(ctx, pbFxFrame(net, t, 5), pbLmBody(f), pbThNetRound(f), { alpha: shown * (t % 60 < 14 ? 0.75 : 0.28) }),
  });
}

function* pbThunderCage(b, user, target, move, { glow }) {
  const GATHER = 34, FALLS = 9, HOLDS = 42, BARS = 10, HITS = { 0: 0.4, 14: 0.3, 28: 0.3 }, k = user.scale; // prettier-ignore
  const wide = Math.max(target.radius * 1.7, 20),
    high = target.z + target.bodyH * 1.5 + 34;
  // (falls: 0..1, how far down the bars are; shuts: 0..1, how far they have drawn together into the net)
  const cage = { power: 0, at: null, falls: 0, shuts: 0, alpha: 1 };
  const top = () => ({ x: cage.at.x, y: cage.at.y - high });
  /** The bars that come down behind the target, or before it. */
  const bars = (isFront) =>
    b.visual({
      layer: isFront ? 'top' : 'depth', // (over the darkened arena, which the depth layer is part of)
      owner: 'arena',
      y: () => (cage.at?.y ?? 0) - 2,
      draw: (ctx, t) => {
        if (!cage.falls || cage.shuts >= 1) return;
        const from = top();
        ctx.save();
        ctx.globalAlpha *= 1 - cage.shuts;
        for (let n = 0; n < BARS; n++) {
          const a = ((n + 0.5) / BARS) * Math.PI * 2;
          if (Math.sin(a) > 0 !== isFront) continue;
          const r = wide * (1 - 0.5 * cage.shuts), x = cage.at.x + Math.cos(a) * r, y = cage.at.y + Math.sin(a) * r * 0.45; // prettier-ignore
          const knee = { x: pbLmLerp(from.x, x, 0.85), y: pbLmLerp(from.y, y, 0.35) }, u = cage.falls; // prettier-ignore
          pbMtDrawBolt(ctx, from, { x: pbLmLerp(from.x, knee.x, Math.min(1, u * 2)), y: pbLmLerp(from.y, knee.y, Math.min(1, u * 2)) }, t, 1, n, false, PB_PK_BOLT);
          if (u > 0.5) pbMtDrawBolt(ctx, knee, { x: pbLmLerp(knee.x, x, u * 2 - 1), y: pbLmLerp(knee.y, y, u * 2 - 1) }, t, 1, n + 20, false, PB_PK_BOLT);
        }
        ctx.restore();
      },
    }); // prettier-ignore
  const visual = pbThVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, { sphere: { net } }) => {
      if (cage.power > 0.02 && !user.hidden) pbPkDrawCharge(ctx, user, t, cage.power, glow);
      if (!cage.falls) return;
      const from = top();
      if (cage.shuts < 1) {
        pbPkDrawBolt(ctx, pbTfMiddle(user), from, t, 1.2 * k);
        glow(ctx, from.x, from.y, 34, PB_PK_LIGHT, 0.8 * (1 - cage.shuts));
      }
      if (!cage.shuts || target.hidden) return;
      const at = pbLmBody(target), size = pbThNetRound(target) * (1.5 - 0.5 * cage.shuts); // prettier-ignore
      glow(ctx, at.x, at.y, 34 * size, PB_PK_LIGHT, 0.5 * cage.alpha);
      pbFxPieceAt(ctx, pbFxFrame(net, t, 3), at, size, { alpha: cage.shuts * cage.alpha });
    },
  });
  const halves = [bars(false), bars(true)];
  let facing = pbLmAngle(user, target), dealt = 0; // prettier-ignore
  pbThLooksUp(b, user, target, high + 40);
  try {
    // 1. All of it lights up...
    b.threat(user, target, 'proj', null);
    pbThGathers(user);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.2);
      cage.power = pbLmChargeGrowth(i, GATHER);
      pbPkGather(b, user, i, cage.power);
      yield;
    }
    // 2. ... its bolt climbs over the target, and the bars come down round it...
    pbThLetsGo(user);
    cage.at = { x: target.x, y: target.y };
    b.sfx('thunder', 0.9, user.x, 1.2);
    b.flash([255, 250, 200], 0.25, 5);
    for (let i = 1; i <= FALLS; i++) {
      cage.falls = i / FALLS;
      b.dimT = 0.35;
      yield;
    }
    const isIn = pbLmCanHit(target) && pbLmDistance(cage.at, target) < wide + target.radius;
    b.sfx('zap', 1, cage.at.x, 0.7);
    b.shakeAdd(0.4);
    b.decals.scorch(cage.at.x, cage.at.y + 1, wide * 0.5);
    // 3. ... and close to a net, that the lightning runs through.
    for (let i = 0; i < (isIn ? HOLDS : 10); i++) {
      cage.power = Math.max(0.3, 1 - i / 30);
      if (isIn) cage.shuts = Math.min(1, (i + 1) / 10);
      else cage.falls = 1 - i / 10;
      if (isIn && pbLmCanHit(target)) {
        if (i % 4 < 2) pbMtRim(target, [255, 244, 150]);
        if (i % 3 === 0) pbLmSparks(b, pbLmBody(target), PB_PK_STOPS, 2, [1, 2.6]);
        if (i in HITS) {
          const isLast = i === 28;
          dealt += b.hit(user, target, move, { frac: HITS[i], kb: isLast ? 1.4 : 0, kbAng: facing, hitstop: isLast ? 9 : 4, shake: 0.4, fx: 'elec', stream: !isLast, burst: false, impact: isLast }) || 0; // prettier-ignore
          b.sfx('zap', 0.8, target.x, 0.9 + i / 90);
        }
      }
      b.dimT = 0.35;
      yield;
    }
    const trap = dealt > 0 && pbCmHold(b, user, target);
    if (trap) {
      pbLmSay(b, target, `${target.name} WAS TRAPPED IN THE CAGE!`, '#fff27a');
      pbThHoldingNet(b, target, trap);
    }
    if (!dealt) b.miss(target, move);
    pbTfRest(user);
    for (let i = 0; i < 12; i++) {
      cage.power = 0.3 * (1 - i / 12);
      cage.alpha = 1 - (i + 1) / 12;
      yield;
    }
  } finally {
    for (const half of [visual, ...halves]) half.dead = true;
    pbThLooksBack(b, user);
    user.freezeFrame = null;
  }
}

/* -------------------------------------------------------------------------------------------------------- Wildbolt Storm */

/** The dark whirlwind's shades (pbLsDrawStorm): grey as its clouds, its fastest gusts lit by the lightning. */
const PB_TH_STORM = { air: [[30, 34, 48], 0.42], haze: [[92, 98, 122], 0.13], 0: [[255, 232, 130], 0.9], 1: [[112, 118, 144], 0.85], 2: [[48, 52, 70], 0.8] }; // prettier-ignore
/** Its clouds: how far beside the middle and over it, in sheet pixels, and how many ticks after the first. */
const PB_TH_CLOUDS = [[-34, 2, 8], [35, 3, 11], [-17, -6, 4], [18, -5, 6], [0, 0, 0]]; // prettier-ignore

/** A streak of lightning strikes the ground at `at` from `high` px up: a thin one, the column, what is left of it. */
function pbThStreak(b, at, high, wide, isFlipped) {
  const LIFE = 17, k = high / 148; // prettier-ignore
  pbThVisual(b, {
    layer: 'top',
    owner: 'arena',
    life: LIFE,
    draw: (ctx, t, age, { streak: { strike } }) =>
      pbFxPieceAt(ctx, strike[age < 3 ? 0 : age < 10 ? 1 : 2], at, k, { flip: isFlipped, alpha: (LIFE - age) / 6 }),
  });
  pbThBurst(b, 'ground.sparks', at, { k: Math.max(1, (wide * 2.4) / 70), ticks: 5 });
  b.sfx('thunder', 0.9, at.x, 0.95);
  b.flash([255, 250, 210], 0.22, 4);
  b.shakeAdd(0.4);
  b.decals.scorch(at.x, at.y, 7);
}

function* pbWildboltStorm(b, user, target, move, { glow, dust }) {
  const GATHER = 46, EVERY = 15, STRIKES = [0.2, 0.2, 0.2, 0.4], FADES = 24, rng = b.vrng; // prettier-ignore
  const high = target.z + Math.max(target.bodyH * 1.3, 36) + 52, half = Math.max(high / 3, target.radius * 1.9), size = Math.max(1, half / 40); // prettier-ignore
  // (clouds: ticks since they began to gather; parts: since they began to break up)
  const storm = { x: target.x, y: target.y, rise: 0, wide: 1, alpha: 1 }, sky = { clouds: 0, parts: 0, power: 0 }; // prettier-ignore
  const visuals = pbLsRaiseStorm(b, storm, high * 0.95, half, Math.max(0.65, user.scale * 0.65), PB_TH_STORM);
  visuals.push(
    pbThVisual(b, {
      layer: 'top',
      draw: (ctx, t, age, { cloud: { grow, part } }) => {
        if (sky.power > 0.02 && !user.hidden) pbPkDrawCharge(ctx, user, t, sky.power, glow);
        for (const [beside, above, late] of PB_TH_CLOUDS) {
          const since = sky.clouds - late, at = { x: storm.x + beside * size, y: storm.y - high - above * size }; // prettier-ignore
          if (since < 0) continue;
          if (sky.parts) pbFxPieceAt(ctx, pbFxOnce(part, sky.parts / FADES), at, size, { alpha: 2 - (2 * sky.parts) / FADES });
          else pbFxPieceAt(ctx, since < 27 ? grow[Math.floor(since / 3)] : grow[7 + (Math.floor((t + late) / 9) % 2)], at, size);
        }
      },
    }),
  );
  let facing = pbLmAngle(user, target), dealt = 0; // prettier-ignore
  pbThLooksUp(b, user, target, high + (b.pbIs3DView ? 90 : 40)); // (seen in depth, what stands high is nearer to the camera)
  /** It goes after the target, slower than that can run. */
  const follows = (pace) => pbLmCanHit(target) && pbLmStep(b, storm, pbLmAngle(storm, target), Math.min(pace, pbLmDistance(storm, target)));
  /** What the wind whirls round: dust off the ground, and sparks. */
  const whirls = (count) => {
    for (let n = 0; n < count; n++) {
      const a = rng.range(0, Math.PI * 2), up = rng.range(0, storm.rise), r = half * (0.4 + 0.8 * up); // prettier-ignore
      b.fx.add({ x: storm.x + Math.cos(a) * r, y: storm.y + Math.sin(a) * r * 0.35, z: up * high, vx: -Math.sin(a) * 4, vy: Math.cos(a) * 1.4, vz: rng.range(0.4, 1.5), life: rng.int(8, 16), size: rng.range(1.4, 2.6), stops: n % 3 ? PB_CM_DUST : PB_PK_STOPS, shape: 'streak', stretch: 3 }); // prettier-ignore
    }
  };
  const loop = `th${user.side}`;
  try {
    // 1. At its call clouds gather over the target, and the wind rises round it...
    b.threat(user, target, 'proj', null);
    b.loopStart(loop, 'og11_wind_bed', 0.6, user.x);
    b.sfx('thunder', 0.4, target.x, 0.5);
    pbThGathers(user);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.2);
      sky.power = pbLmChargeGrowth(i, GATHER);
      sky.clouds = i;
      storm.rise = pbLmEaseOut(Math.max(0, (i - 14) / (GATHER - 14)));
      follows(3);
      pbPkGather(b, user, i, sky.power);
      if (i > 14) whirls(2);
      if (i === 20) b.sfx('mf4_typhoon', 0.8, storm.x);
      b.dimT = 0.4 * sky.power;
      yield;
    }
    // 2. ... and lightning strikes into it, again and again.
    pbThLetsGo(user);
    for (let i = 0; i < EVERY * STRIKES.length; i++) {
      const n = Math.floor(i / EVERY), isLast = n === STRIKES.length - 1; // prettier-ignore
      follows(1.6);
      whirls(4);
      if (i % 4 === 0) dust(b, storm.x + rng.range(-0.5, 0.5) * half, storm.y, 1, 1.2);
      sky.clouds++;
      if (i % EVERY === 0)
        pbThStreak(
          b,
          { x: storm.x + (isLast ? 0 : [-0.3, 0.32, -0.1][n] * half), y: storm.y + 2 },
          high,
          isLast ? half : half * 0.7,
          n % 2 === 1,
        );
      if (i % EVERY === 4)
        for (const foe of pbLmFoesNear(b, user, target, storm, half * 0.7)) {
          const hurt = b.hit(user, foe, move, { frac: STRIKES[n], kb: isLast ? 3 : 0, kbAng: facing, hitstop: isLast ? 11 : 4, shake: isLast ? 0.9 : 0.4, punch: isLast ? 0.18 : 0, fx: 'elec', stream: !isLast, burst: false, impact: isLast, ...(isLast && { status: { s: 'par', p: 0.2 } }) }) || 0; // prettier-ignore
          if (hurt && isLast) pbPkStrikes(b, foe, 1.2);
          dealt += hurt;
        }
      sky.power = 0.6;
      b.dimT = 0.4;
      yield;
    }
    if (!dealt) b.miss(target, move);
    // 3. The clouds break up.
    pbTfRest(user);
    for (let i = 1; i <= FADES; i++) {
      Object.assign(storm, { wide: storm.wide + 0.04, alpha: 1 - i / FADES });
      Object.assign(sky, { parts: i, power: 0.6 * (1 - i / 10) });
      yield;
    }
  } finally {
    for (const visual of visuals) visual.dead = true;
    b.loopStop(loop);
    pbThLooksBack(b, user);
    user.freezeFrame = null;
  }
}

/* --------------------------------------------------------------------------------------------------------- Eerie Impulse */

/** Its worth to the computer: on a foe that fights with its Sp. Atk, until that is as low as it goes to any purpose. */
const pbThImpulseWorth = (user, target) =>
  !target || target.sub || (target.stages?.spa || 0) <= -4
    ? 0
    : target.moves?.some((move) => move.cat === 'spec' && move.power > 0)
      ? 45
      : 5;

function* pbEerieImpulse(b, user, target, move, { glow }) {
  const GATHER = 24, WAVES = 5, EVERY = 6, FLIES = 24, small = pbEffectScale(user.spec, {}); // prettier-ignore
  const waves = { power: 0, from: null, to: null, since: 0 };
  const visual = pbThVisual(b, {
    layer: 'top',
    draw: (ctx, t, age, { wave: { swell } }) => {
      if (waves.power > 0.02 && !user.hidden) pbPkDrawCharge(ctx, user, t, waves.power, glow);
      if (!waves.from) return;
      const { from, to } = waves, way = pbFxToward(pbLmAngle(from, to)), large = Math.max(small, Math.min(target.bodyH / 30, small * 2)); // prettier-ignore
      // each lives as the sheet has it: it leaves small, swells on its way, and scatters on the target
      for (let n = 0; n < WAVES; n++) {
        const u = (waves.since - n * EVERY) / FLIES;
        if (u < 0 || u >= 1.25) continue;
        const at = { x: pbLmLerp(from.x, to.x, Math.min(1, u)), y: pbLmLerp(from.y, to.y, Math.min(1, u)) };
        const k = pbLmLerp(small, large, Math.min(1, u)) * 1.15;
        glow(ctx, at.x, at.y, 20 * k, PB_PK_LIGHT, 0.4 * Math.min(1, 5 - 4 * u));
        pbFxPieceAt(ctx, pbFxOnce(swell, u / 1.25), at, k, way);
      }
    },
  });
  try {
    let facing = pbLmAngle(user, target);
    pbThGathers(user);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.2);
      waves.power = pbLmChargeGrowth(i, GATHER) * 0.8;
      pbPkGather(b, user, i, waves.power);
      yield;
    }
    pbThLetsGo(user);
    b.sfx('zap', 0.8, user.x, 0.7);
    Object.assign(waves, { from: pbTfMiddle(user), to: pbLmBody(target) });
    for (let i = 0; i < FLIES + WAVES * EVERY; i++) {
      waves.since = i;
      waves.power *= 0.96;
      if (pbLmCanHit(target)) waves.to = pbLmBody(target);
      if (i % EVERY === 0 && i < WAVES * EVERY) b.sfx('zap', 0.35, user.x, 0.8 + i / 60);
      if (i === WAVES * EVERY) pbTfRest(user);
      if (i >= FLIES && pbLmCanHit(target)) {
        if (i % 6 < 3) pbMtRim(target, [255, 244, 150]);
        if (i % 3 === 0) pbLmSparks(b, pbLmBody(target), PB_PK_STOPS, 2, [0.8, 2.2]);
      }
      if (i === FLIES + EVERY) {
        if (!pbLmCanHit(target)) b.miss(target, move);
        else if (target.sub) pbLmSay(b, target, 'IT FAILED!', '#c8c8c8');
        else pbLmStage(b, target, 'spa', -2, 'SP. ATK');
      }
      yield;
    }
    pbTfRest(user);
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
}

/* ------------------------------------------------------------------------------------------------------- the moves' holder */

/**
 * Adds the hidden species pbThunderMoves, the holder of the three, to the species table.
 * @param {object} table  the engine's species table
 * @param {{glow: Function, dust: Function}} helpers  the engine's soft glow, and the dust of the floor
 */
function pbAddThunderMoves(table, helpers) {
  const base = table.bisharp;
  if (!base) throw new Error('pbThunderMoves: no bisharp to base the move holder on');
  const make = (run, numbers) => ({
    ...{ type: 'electric', pbOwnSize: true, ...numbers }, // (drawn to size already: patch 39)
    *run(b, user, target) {
      yield* run(b, user, target, this, helpers);
    },
  });
  const moves = [
    make(pbThunderCage, { name: 'Thunder Cage', cat: 'spec', power: 80, range: [40, 210], cooldown: 300 }),
    make(pbWildboltStorm, { name: 'Wildbolt Storm', cat: 'spec', power: 100, range: [40, 220], cooldown: 380 }),
    make(pbEerieImpulse, { name: 'Eerie Impulse', cat: 'status', power: 0, range: [30, 200], cooldown: 480, utility: pbThImpulseWorth }),
  ];
  table.pbThunderMoves = { ...base, moves, locked: true, held: true, mega: undefined, megaAlt: undefined };
}
