// Engine patch 120-salazzle-moves: Salazzle's and Salandit's moves drawn with the effects of a Smash-style sheet of XxAlexsmashxX's: the
// atlas public/assets/fx/salazzle-smash.png (tools/sprites/salazzle-smash-fx.js). The sheet is of a creature that is no Pokémon, so the two keep
// their own bodies and the anims of their own sheets; only what the sheet shows of poison is taken.
//
// Looks of their own (PB_SZ_LOOKS, patch 54) of moves they have, with the move's own name, power, range, cooldown and effects; for everybody
// else the move stays as it was:
//     Toxic, Venoshock   Scolipede's stream of poison and its bolt of venom (patch 102), whose burst and geyser the sheet has too.
//     Cross Poison       the engine's playing, but the cuts are two broad crescents of venom, crossed.
//
// And a move they learn in the games that the engine lacked, held by a hidden species, pbSalazzleMoves, that move pools name:
//     Venom Drench       it breathes gas up over the foe, that gathers into a violet cloud and rains venom on it. The Attack, Sp. Atk and
//                        Speed of a poisoned foe fall; on another it fails.

/** The sheet's effects. */
const PB_SZ_FX = pbFxAtlas('salazzle-smash');
const { visual: pbSzVisual } = pbFxDrawnWith(PB_SZ_FX);

// What they play instead of the Spits of Scolipede's sheet.
Object.assign(PB_MT_STAND_INS, { Spits: ['Charge', 'Shoot'] });
Object.assign(PB_MT_BLOWS, { Spits: 1 });

/** How many times the sheet's size an effect is that has to cover fighter `f`, `px` pixels wide on the sheet: from 1 to `most`. */
const pbSzCovers = (f, px, most = 3) => Math.min(most, Math.max(1, (Math.max(f.bodyH, f.radius * 2) * 1.5) / px));

/* ---------------------------------------------------------------------------------------------------------- Cross Poison */

/** The cuts at (x, y), in place of the engine's strokes of light (edits.js): the first, or both, crossed (`ways`: the way of each). */
function pbSzCuts(b, x, y, ways, isLast, target) {
  const LIFE = isLast ? 26 : 18, LEANS = 0.47, FLAT = 0.5, k = pbSzCovers(target, 62, 2.4); // (LEANS: from the crescent's tail to its tip, on the sheet)
  pbSzVisual(b, {
    layer: 'top',
    owner: 'arena',
    life: LIFE,
    draw: (ctx, t, age, { blade: { slash } }) =>
      ways.forEach((way, n) => {
        const since = age - n * 3;
        if (since < 0) return;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(way);
        ctx.scale(1, FLAT);
        pbFxPieceAt(ctx, slash[since < 3 ? 0 : 1], { x: -10 * k, y: 12 * k }, k * (1.1 + 0.012 * since), { angle: -LEANS, alpha: (LIFE - age) / 9 });
        ctx.restore();
      }),
  });
  pbScDrops(b, { x, y }, PB_SC_STOPS.poison, 10, { speed: 2.6 });
} // prettier-ignore

function* pbSzCrossPoison(b, user, target, move, { plain }) {
  user.pbSzCuts = true;
  try {
    yield* plain();
  } finally {
    user.pbSzCuts = false;
  }
}
pbSzCrossPoison.pbOwnSize = false; // (the engine's playing)

/* ---------------------------------------------------------------------------------------------------------- Venom Drench */

const PB_SZ_DRENCHED = [['atk', 'ATTACK'], ['spa', 'SP. ATK'], ['spe', 'SPEED']]; // prettier-ignore
const PB_SZ_GAS = [[0, [214, 150, 250], 0.9], [0.4, [138, 72, 190], 0.85], [1, [70, 30, 104], 0]]; // prettier-ignore

/** Its worth to the computer: only on a poisoned foe, and the more of its stats are not low yet. */
const pbSzDrenchWorth = (user, target) =>
  target?.status !== 'psn' || target.sub ? 0 : 24 * PB_SZ_DRENCHED.filter(([stat]) => (target.stages?.[stat] || 0) > -3).length;

/** Venom raining from `at`, `wide` across and `high` over the ground, for `age` ticks now: streaks as the sheet's, a light at their foot. */
function pbSzDrawRain(ctx, at, wide, high, k, age, alpha) {
  const DROPS = 15,
    FALLS = 13;
  ctx.save();
  ctx.globalAlpha *= alpha;
  for (let n = 0; n < DROPS; n++) {
    const since = age - pbLmNoise(n) * FALLS,
      round = Math.floor(since / FALLS);
    if (since < 0) continue;
    const u = since / FALLS - round,
      x = at.x + (pbLmNoise(n * 7 + round * 13) - 0.5) * wide,
      foot = high * (0.94 + 0.12 * pbLmNoise(n * 3 + round));
    const y = at.y + foot * u,
      long = Math.min(9 * k, foot * u);
    ctx.fillStyle = '#8a2cc0';
    ctx.fillRect(x, y - long, 1.3 * k, long);
    ctx.fillStyle = '#e2a4ff';
    ctx.fillRect(x, y - long * 0.45, 1.3 * k, long * 0.45);
  }
  ctx.restore();
}

function* pbSzVenomDrench(b, user, target, move, { glow }) {
  const GATHERS = 34, RAINS = 54, WETS = 20, PARTS = 24;
  // (grown: 0..1; rain, part: ticks since it began to rain, and to break up)
  const cloud = { at: null, k: 1, high: 0, grown: 0, rain: 0, part: 0 };
  let facing = pbLmAngle(user, target);
  const follow = () => {
    if (!pbLmCanHit(target)) return;
    Object.assign(cloud, { k: pbSzCovers(target, 36), high: target.bodyH * 1.45 + 24 });
    cloud.at = { x: target.x, y: target.y - target.z - cloud.high };
  };
  const visual = pbSzVisual(b, {
    layer: 'top',
    owner: 'arena',
    draw: (ctx, t, age, { cloud: { grow, part } }) => {
      if (!cloud.at || cloud.grown <= 0) return;
      const wide = 36 * cloud.k, bob = { x: cloud.at.x, y: cloud.at.y + Math.sin(t * 0.12) * 1.5 };
      if (cloud.rain && cloud.part < 10) pbSzDrawRain(ctx, bob, wide * 0.9, cloud.high, cloud.k, cloud.rain, 1 - cloud.part / 10);
      glow(ctx, bob.x, bob.y, wide * 0.9, [150, 70, 210], 0.35 * cloud.grown * (1 - cloud.part / PARTS));
      if (cloud.part) pbFxPieceAt(ctx, pbFxOnce(part, cloud.part / PARTS), bob, cloud.k);
      else pbFxPieceAt(ctx, cloud.rain ? grow[7 + (Math.floor(t / 8) % 2)] : pbFxOnce(grow, cloud.grown * 0.95), bob, cloud.k);
    },
  });
  try {
    // It breathes gas up over the foe, that gathers there...
    b.sfx('poison', 0.7, user.x, 0.7);
    for (let i = 0; i < GATHERS; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.2);
      pbZrHold(user, 'Spits', i < 9 ? 0 : i < 30 ? 1 : 0);
      follow();
      if (i >= 9 && i < 30 && cloud.at) {
        const from = pbScMouth(user, facing), life = 16, aside = b.vrng.range(-0.3, 0.3);
        b.fx.add({ x: from.x, y: from.y, vx: (cloud.at.x - from.x) / life + aside, vy: (cloud.at.y - from.y) / life + aside, life, size: 1.6, size1: 5 * cloud.k, stops: PB_SZ_GAS, shape: 'pxpuff', add: false }); // prettier-ignore
      }
      cloud.grown = Math.max(0, (i - 13) / (GATHERS - 14));
      yield;
    }
    // ... into a cloud, that follows it and rains venom on it.
    let isWet = false;
    b.sfx('splash', 0.5, target.x, 1.4);
    for (let i = 1; i <= RAINS; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.1);
      if (i === 8) pbTfRest(user);
      follow();
      cloud.rain = i;
      if (i % 12 === 0) b.sfx('splash', 0.25, target.x, 1.5);
      if (pbLmCanHit(target) && i > 8) {
        if (i % 4 === 0) pbScDrops(b, target, PB_SC_STOPS.poison, 2, { speed: 1.5 });
        if (isWet) pbMtRim(target, [186, 92, 240]);
      }
      if (i === WETS) {
        isWet = pbLmCanHit(target) && target.status === 'psn' && !target.sub;
        if (!pbLmCanHit(target)) b.miss(target, move);
        else if (!isWet) pbLmSay(b, target, 'IT FAILED!', '#c8c8c8');
        else {
          b.sfx('poison', 0.9, target.x, 1.1);
          b.decals.blob?.(target.x, target.y, 10, [120, 40, 150], 0.5, 0.15, 0.4);
        }
      }
      // (its stats fall one after another, so that each can be read)
      const [stat, label] = PB_SZ_DRENCHED[(i - WETS) / 10] || [];
      if (stat && isWet && pbLmCanHit(target)) pbLmStage(b, target, stat, -1, label);
      yield;
    }
    for (let i = 1; i <= PARTS; i++) {
      cloud.part = i;
      yield;
    }
  } finally {
    visual.dead = true;
    user.freezeFrame = null;
  }
} // prettier-ignore

/**
 * Adds the hidden species pbSalazzleMoves, the holder of Venom Drench, to the species table.
 * @param {object} table  the engine's species table
 * @param {{glow: Function}} helpers  the engine's soft glow
 */
function pbAddSalazzleMoves(table, helpers) {
  const base = table.bisharp;
  if (!base) throw new Error('pbSalazzleMoves: no bisharp to base the move holder on');
  const venomDrench = {
    ...{
      name: 'Venom Drench',
      type: 'poison',
      cat: 'status',
      power: 0,
      range: [30, 200],
      cooldown: 480,
      pbOwnSize: true,
      utility: pbSzDrenchWorth,
    }, // (drawn to size already: patch 39)
    *run(b, user, target) {
      yield* pbSzVenomDrench(b, user, target, this, helpers);
    },
  };
  table.pbSalazzleMoves = { ...base, moves: [venomDrench], locked: true, held: true, mega: undefined, megaAlt: undefined };
}

/** Salazzle's and Salandit's looks of moves, by the moves' names. (Salandit does not learn Cross Poison.) */
const PB_SZ_LOOKS = { Toxic: pbScToxic, Venoshock: pbScVenoshock, 'Cross Poison': pbSzCrossPoison };
PB_OWN_LOOKS['0757'] = PB_OWN_LOOKS['0758'] = PB_SZ_LOOKS;
