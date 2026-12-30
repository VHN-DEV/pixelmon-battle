// Engine patch 58-decidueye-moves: the move Decidueye learns in the games and the engine lacks (what it shows: prelude.js).

/**
 * Adds the hidden species pbDecidueyeMoves, the holder of this move, to the species table (as pbLugiaMoves: patch 21).
 * @param {object} table  the engine's species table
 * @param {{slam: Function}} helpers  the engine's ring and dust of a heavy blow
 */
function pbAddDecidueyeMoves(table, helpers) {
  const base = table.bisharp;
  if (!base) throw new Error('pbDecidueyeMoves: no bisharp to base the move holder on');
  const grassPledge = {
    // (power, range and cooldown are those of the engine's Water Pledge)
    ...{ name: 'Grass Pledge', type: 'grass', cat: 'spec', power: 80, range: [40, 200], cooldown: 300, pbOwnSize: true },
    *run(b, user, target) {
      yield* pbDcGrassPledge(b, user, target, this, helpers);
    },
  };
  table.pbDecidueyeMoves = { ...base, moves: [grassPledge], locked: true, held: true, mega: undefined, megaAlt: undefined };
}

/** A pillar of light shooting up out of the ground at `at`, grass flying up round its foot. */
function pbDcPledgePillar(b, at, k, { tiles = 3, life = 30 } = {}) {
  pbDcPillar(b, at, k, { tiles, life });
  pbDcBurst(b, 'meadow.ring', at, { k: k * PB_DC_FINE * 0.55, ticks: 4, grow: 0.3 });
  pbDcLeaves(b, { x: at.x, y: at.y - 6 }, 4 * tiles, k, { way: -Math.PI / 2, far: 20 * tiles, life });
}

/** Its poses as it gathers its power (tick `i`), strikes the ground, and holds itself there as the n-th pillar rises. */
const pbDcPledgePoses = (user) => ({
  gathers: (i) => pbLsHold(user, 'WingRaise', Math.min(6, Math.floor(i / 3.5))),
  strikes: () => pbLsHold(user, 'WingBeat', 1),
  holds: (n) => pbLsHold(user, 'WingBeat', n < 3 ? 1 : 2),
});

/** `poses`: another's (Snivy's, patch 113). */
function* pbDcGrassPledge(b, user, target, move, { slam }, poses = pbDcPledgePoses(user)) {
  const k = user.scale, GATHER = 26, STEPS = 5, EACH = 5, z = user.z;
  let facing = pbLmAngle(user, target);
  try {
    // It raises its wings, light going into it,
    b.sfx('leaf', 0.6, user.x, 0.7);
    b.sfx('og11_creak', 0.35, user.x, 1.2);
    for (let i = 0; i < GATHER; i++) {
      facing = pbLmTurnTo(user, target, facing, 0.25);
      poses.gathers(i);
      user.z = z + 7 * k * pbDcEase(i / (GATHER - 1));
      user.vz = 0;
      pbLmInflow(b, pbTfMiddle(user), PB_DC_STOPS.leaf, { near: 14, far: 34, size: [1, 2] });
      if (i > 10 && i % 4 < 2) pbMtRim(user, PB_DC_LEAF);
      yield;
    }
    // and strikes the ground with them.
    for (let i = 0; i < 3; i++) {
      poses.strikes(i);
      user.z = z + 7 * k * (1 - (i + 1) / 3);
      yield;
    }
    b.threat(user, target, 'proj', {});
    slam(b, user.x, user.y, 0.7, { sfx: false, ringCol: '#c8f0a0' });
    b.sfx('st27pc_heavy_slam', 0.6, user.x, 1.1);
    b.shakeAdd(0.35);
    // The light breaks out of the ground, pillar after pillar, over to where the target stands by now...
    const from = { x: user.x + Math.cos(facing) * user.radius, y: user.y + Math.sin(facing) * user.radius * 0.6 };
    let at = from;
    for (let n = 1; n <= STEPS; n++) {
      for (let i = 0; i < EACH; i++) {
        poses.holds(n);
        yield;
      }
      const u = n / (STEPS + 1), to = pbLmCanHit(target) ? target : at;
      at = { x: pbLmLerp(from.x, to.x, u), y: pbLmLerp(from.y, to.y, u) + (n % 2 ? 5 : -5) };
      pbDcPledgePillar(b, at, k * (0.4 + 0.06 * n));
      b.sfx('hh39f_leaf_cut', 0.35, at.x, 0.7 + 0.06 * n);
      b.shakeAdd(0.1);
    }
    for (let i = 0; i < 6; i++) yield;
    // ... and the greatest under it: round a large one there are several, or their pixels would show.
    if (!pbLmCanHit(target) || pbLmDistance(target, at) > 60 + target.radius) b.miss(target, move);
    else {
      const wide = 14 * k, sides = Math.max(1, Math.round(target.radius / wide)), high = Math.max(3, Math.ceil((target.bodyH * 1.5) / (19 * k)));
      for (let n = 0; n < sides; n++) {
        const side = sides > 1 ? (2 * n) / (sides - 1) - 1 : 0;
        pbDcPledgePillar(b, { x: target.x + side * target.radius * 0.8, y: target.y + 3 - 4 * Math.abs(side) }, k * 1.25, { tiles: high, life: 44 });
      }
      b.sfx('og11_root_burst', 0.7, target.x, 1.2);
      b.sfx('hh39f_leaf_cut', 0.8, target.x, 0.8);
      b.flash([225, 255, 200], 0.1, 4);
      const dealt = b.hit(user, target, move, { frac: 1, kb: 0.6, kbAng: facing, hitstop: 12, shake: 0.9, punch: 0.2, fx: 'leaf', burst: false, light: 0.4 });
      if (dealt > 0) {
        pbLmSparks(b, pbLmBody(target), PB_DC_STOPS.leaf, 16);
        if (!target.flies && !(target.frozen > 0)) Object.assign(target, { vz: 5.2, z: Math.max(target.z, 1) });
      }
    }
    for (let i = 0; i < 24; i++) {
      if (i === 10) pbTfRest(user);
      yield;
    }
  } finally {
    user.freezeFrame = null;
  }
}
