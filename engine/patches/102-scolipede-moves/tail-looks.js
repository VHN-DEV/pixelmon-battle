// Engine patch 102-scolipede-moves: what Scolipede does with its tail, and its Protect (what each shows: prelude.js).

/**
 * It dashes at the foe, its tail lit, and strikes with it: over its head in a somersault, or swinging round; the one who flies always
 * from above.
 * @param {{swing: string, flip: string, glow: number[], trail: number[], stops: object, hit: object, strikes: Function, sfx: string}} tail
 *   its two poses, what gathers at it, b.hit's options, and what shows as it strikes home
 */
function* pbScTailBlow(b, user, target, move, helpers, tail) {
  const size = pbScSize(user),
    isFlip = target.z > 10 || b.vrng.chance(0.5);
  const lands = (land, state) => {
    if (land({ frac: 1, hitstop: 12, shake: 0.9, punch: 0.18, burst: false, ...tail.hit }) <= 0) return;
    tail.strikes(state);
    b.sfx('skull_impact', 0.6, target.x, 1.4);
  };
  try {
    yield* pbMtCloseIn(b, user, target, move, helpers, {
      gather: 18,
      stand: (i) => {
        if (i === 0) b.sfx(tail.sfx, 0.5, user.x, 1.4);
        pbZrHold(user, tail.swing, 0);
        pbLmInflow(b, user.pt('rh'), tail.stops, { near: 8, far: 22 });
      },
      rush: (i) => {
        if (!isFlip) {
          if (user.sp.anims.LeanRun) pbZrHold(user, 'LeanRun', Math.floor(i / 3) % 3);
          else if (user.anim !== 'Walk') {
            user.freezeFrame = null;
            user.play('Walk', { loop: true });
          }
          return;
        }
        pbZrHold(user, tail.flip, 0);
        // (it leaves the ground as it comes near)
        user.scripted = true;
        user.z = pbLmLerp(user.z, Math.max(8, target.z), 0.2);
      },
      trail: tail.trail,
      draw: (ctx, t, fx, { power }) => {
        if (user.anim === 'LeanRun' || user.anim === 'Walk') return;
        const at = user.pt('rh');
        helpers.glow(ctx, at.x, at.y, 18 * size * power, tail.glow, 0.7);
        if (t % 14 < 8) pbDrawGlint(ctx, at.x, at.y, 11 * size * power, PB_STRIKE.steel);
      },
      *strike(land, state) {
        const whirl = () => b.sfx('whirl', 0.7, user.x, 1.5);
        if (isFlip)
          yield* pbMtPlay(
            user,
            tail.flip,
            { 1: whirl, 4: () => lands(land, state), 5: () => Object.assign(user, { scripted: false, vz: 0 }) },
            { from: 1 },
          );
        else yield* pbMtPlay(user, tail.swing, { 1: whirl, 2: () => lands(land, state) }, { from: 1 });
      },
    });
    pbTfRest(user);
    for (let i = 0; i < 6; i++) yield;
  } finally {
    user.scripted = false;
  }
}

function* pbScIronTail(b, user, target, move, helpers) {
  yield* pbScTailBlow(b, user, target, move, helpers, {
    swing: 'SteelTail',
    flip: 'SteelFlip',
    glow: [225, 235, 255],
    trail: [215, 225, 245],
    stops: PB_MT_STEEL,
    sfx: 'shell_hit',
    hit: { kb: 3.8, fx: 'spark' },
    strikes: ({ facing }) => {
      const at = pbLmBody(target);
      pbSteelStrikes(b, at.x, at.y);
      pbLmSparks(b, at, PB_MT_STEEL, 14);
      helpers.slam(b, target.x, target.y, 0.8, { ang: facing, sfx: false });
      b.decals.crater(target.x, target.y + 2, 7);
      b.sfx('shell_hit', 1, target.x, 0.8);
    },
  });
}

function* pbScPoisonTail(b, user, target, move, helpers) {
  yield* pbScTailBlow(b, user, target, move, helpers, {
    swing: 'VenomTail',
    flip: 'VenomFlip',
    glow: [205, 70, 250],
    trail: [190, 90, 240],
    stops: PB_SC_STOPS.poison,
    sfx: 'poison',
    // (as in the games: a critical hit is likelier, and it poisons one time in ten)
    hit: { kb: 2.6, fx: 'poison', highCrit: true, status: { s: 'psn', p: 0.1 } },
    strikes: () => {
      pbScBlooms(b, user, target);
      b.decals.blob?.(target.x, target.y + 1, 7, [120, 40, 150], 0.55, 0.15, 0.4);
      b.sfx('poison', 0.8, target.x, 1.1);
      b.sfx('splash', 0.5, target.x, 0.9);
    },
  });
}

/** It crouches behind the hexagons of patch 98. */
function pbScProtect(b, user, target, move, helpers) {
  return pbIvProtect(b, user, target, move, helpers, 'Bends');
}

/**
 * Adds the hidden species pbScolipedeMoves, the holder of the move the engine lacked, to the species table (as pbLugiaMoves: patch 21).
 * @param {object} table  the engine's species table
 * @param {{glow: Function, slam: Function, clash: Function, stone: Function}} helpers  the engine's soft glow, its ring and dust of a heavy
 *   blow, its clash, and its rock (for Rock Tomb)
 */
function pbAddScolipedeMoves(table, helpers) {
  const base = table.bisharp;
  if (!base) throw new Error('pbScolipedeMoves: no bisharp to base the move holder on');
  Object.assign(pbScEngine, helpers);
  const poisonTail = {
    name: 'Poison Tail',
    type: 'poison',
    cat: 'phys',
    power: 50,
    range: [22, 80],
    cooldown: 120,
    pbOwnSize: true, // (drawn to its user's size already: patch 39)
    *run(b, user, target) {
      yield* pbScPoisonTail(b, user, target, this, helpers);
    },
  };
  table.pbScolipedeMoves = { ...base, moves: [poisonTail], locked: true, held: true, mega: undefined, megaAlt: undefined };
}
