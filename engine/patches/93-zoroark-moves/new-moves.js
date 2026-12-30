// Engine patch 93-zoroark-moves: the move Zoroark uses in the Smash games, that the engine lacks (what it shows: prelude.js).

/**
 * Adds the hidden species pbZoroarkMoves, the holder of the move, to the species table (as pbLugiaMoves: patch 21).
 * @param {object} table  the engine's species table
 * @param {{slam: Function, clash: Function}} helpers  the engine's ring and dust of a heavy blow, and its clash of two who rush at each other
 */
function pbAddZoroarkMoves(table, helpers) {
  const base = table.bisharp;
  if (!base) throw new Error('pbZoroarkMoves: no bisharp to base the move holder on');
  const furySwipes = {
    name: 'Fury Swipes',
    type: 'normal',
    cat: 'phys',
    power: 18,
    powerFor: () => 54, // (what the computer reckons with: three swipes)
    range: [16, 120],
    cooldown: 110,
    contact: true,
    melee: true,
    pbOwnSize: true, // (drawn to its user's size already: patch 39)
    *run(b, user, target) {
      yield* pbZrFurySwipes(b, user, target, this, helpers, user.sp?.anims?.BlinkFront ? PB_ZR_SWIPES : PB_ZR_OTHERS_SWIPES);
    },
  };
  table.pbZoroarkMoves = { ...base, moves: [furySwipes], locked: true, held: true, mega: undefined, megaAlt: undefined };
}

/** How many times it swipes: 2 or 3 as a rule, now and then 4 or 5 (as in the games). */
const pbZrSwipes = (roll) => (roll < 0.35 ? 2 : roll < 0.7 ? 3 : roll < 0.85 ? 4 : 5);

/** What of Fury Swipes is its own (Zeraora's: patch 95): its poses as it lies in wait (tick i), dashes, stands between two swipes, and comes
 *  down (`part`: 1 leaping, 2 the blow, 3 and 4 after it); its claws' light, their sparks, what it leaves behind it, and the ring under the last. */
const PB_ZR_SWIPES = {
  lies: (user, i) => pbZrHold(user, 'Stalk', Math.min(2, Math.floor(i / 4))),
  dashes: (user, way, i) => pbZrBlurs(user, way, i),
  stands: (user, i) => pbZrHold(user, 'BlinkFront', Math.floor(i / 2)),
  dives: (user, part) => pbZrHold(user, 'DiveRake', part),
  claws: (n, isLast) => PB_ZR_FX.ready && (isLast ? PB_ZR_FX.claw.over[0] : PB_ZR_FX.claw.night[n % 2]),
  stops: PB_ZR_STOPS.claws,
  trail: [150, 20, 60],
  ring: '#ff8a9a',
};
/** The same for those who have not its poses (Meowth, Persian, Sneasel, ...): they strike on their feet, and their claws leave white rakes, as in
 *  the anime (Purrloin's: patch 110). */
const PB_ZR_OTHERS_SWIPES = {
  ...PB_ZR_SWIPES,
  stands: (user) => pbZrHold(user, 'DiveRake', 2),
  claws: (n) => PB_PL_FX.ready && PB_PL_FX.claw.white[n % 2],
  stops: [[0, [255, 255, 255], 1], [0.5, [226, 232, 250], 1], [1, [160, 170, 210], 0]],
  trail: [235, 235, 245],
  ring: '#ffffff',
}; // prettier-ignore

function* pbZrFurySwipes(b, user, target, move, { slam, clash }, look) {
  const k = user.scale, GATHER = 12, PASS = 6, REST = 4, RISE = 9, aim = { facing: pbLmAngle(user, target) }, height = user.z; // prettier-ignore
  const near = () => pbLmCanHit(target) && pbLmDistance(user, target) < user.radius + target.radius + 34;
  let count = pbZrSwipes(b.rng.range(0, 1)), landed = 0; // prettier-ignore
  /** A swipe of it lands, claws of light where it struck. */
  const swipe = (n, isLast) => {
    if (!near()) return false;
    const way = pbLmAngle(user, target), at = pbLmBody(target); // prettier-ignore
    if (!b.hit(user, target, move, { frac: 1, kb: isLast ? 3.4 : 0.2, kbAng: way, hitstop: isLast ? 11 : 4, shake: isLast ? 0.8 : 0.3, punch: isLast ? 0.16 : 0.05, fx: 'dark', burst: false, impact: isLast, ...(isLast && { launch: 2 }) })) return false;
    landed++;
    const claws = look.claws(n, isLast);
    if (claws) pbFxBurst(b, [claws], at, { k: pbZrCovers(user, target, 42), ticks: 10, flip: Math.cos(way) < 0, grow: 0.25 });
    pbLmSparks(b, at, look.stops, isLast ? 16 : 8, [1.6, 4.6]);
    b.sfx(isLast ? 'vr44b_claw_big' : 'vr44b_claw_hit', isLast ? 1 : 0.8, target.x, 0.9 + 0.08 * n);
    return true;
  };
  try {
    // It lies in wait, low...
    b.sfx('ghost', 0.4, user.x, 1.7);
    for (let i = 0; i < GATHER; i++) {
      aim.facing = pbLmTurnTo(user, target, aim.facing, 0.3);
      look.lies(user, i);
      yield;
    }
    // ... is a blur, and there...
    user.melee = true;
    b.threat(user, target, 'dash');
    b.sfx('dash', 0.8, user.x, 1.15);
    yield* pbLmChargeAt(b, user, target, aim, {
      speed: 8,
      ticks: 22,
      onStep: (i) => {
        look.dashes(user, aim.facing, i);
        if (i % 2 === 0) user.afterimage(look.trail, 8);
      },
    });
    if (near() && target.melee && target.action) return clash(b, user, target);
    // ... and through the target from one side and another, a swipe each time...
    user.ghost = true;
    for (let n = 0; n < count - 1; n++) {
      if (!near()) break;
      const way = pbLmAngle(user, target) + (n % 2 ? -0.55 : 0.55), far = pbLmDistance(user, target) + user.radius + target.radius + 6; // prettier-ignore
      b.sfx('vr44b_swish', 0.7, user.x, 1.05 + 0.06 * n);
      for (let i = 0; i < PASS; i++) {
        pbLmStep(b, user, way, far / PASS);
        look.dashes(user, way, i);
        if (i % 2 === 0) user.afterimage(look.trail, 8);
        if (i === PASS / 2 && !swipe(n, false)) count = 0;
        yield;
      }
      for (let i = 0; i < REST; i++) {
        look.stands(user, i);
        yield;
      }
    }
    user.ghost = false;
    // ... and the last from above.
    if (near()) {
      const x = target.x - Math.sign(target.x - user.x || 1) * (user.radius + target.radius + 4);
      for (let i = 0; i < RISE + 14; i++) {
        user.face(pbLmAngle(user, target));
        if (i < RISE) {
          user.x = pbLmLerp(user.x, x, 0.25);
          user.y = pbLmLerp(user.y, target.y, 0.25);
        }
        user.z = height + (i < RISE ? 26 * k * Math.sin((i / RISE) * Math.PI * 0.75) : Math.max(0, 18 * k * (1 - (i - RISE) / 4)));
        look.dives(user, i < RISE - 1 ? 1 : i < RISE + 4 ? 2 : i < RISE + 9 ? 3 : 4);
        if (i === RISE) b.sfx('vr44b_swish', 1, user.x, 0.8);
        if (i === RISE + 2 && swipe(landed, true)) slam(b, target.x, target.y, 0.9, { sfx: false, ringCol: look.ring });
        yield;
      }
    }
    if (landed) pbLmSay(b, target, `HIT ${landed} TIME${landed > 1 ? 'S' : ''}!`, '#ffd0d8');
    else b.miss(target, move);
  } finally {
    Object.assign(user, { melee: false, ghost: false, z: height });
    pbTfRest(user);
  }
}
