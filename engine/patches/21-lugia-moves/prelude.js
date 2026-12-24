// Engine patch 21-lugia-moves: moves Lugia learns in the games and the engine lacks, drawn with the effects and the poses of
// XxAlexsmashxX's Smash sheet: the atlas public/assets/fx/lugia-smash.png (tools/sprites/lugia-smash-fx.js) and the extra poses of
// patch 25-sheet-art (tools/sprites/lugia-smash.js). Lugia's engine moves (Aeroblast, Hydro Pump, ...) stay as they are, but
// for the six that patch 70-lugia-looks draws anew. The new moves' rules are the games' in the engine's real-time terms. They are held by
// a hidden species, pbLugiaMoves, that move pools name ("pbLugiaMoves:Tera Blast"), as patch 07's are held by pbLegendMoves; they use its
// helpers (pbLm*).
//
//   from afar (ranged-moves.js)
//     Tera Blast      the sheet's Final Smash: wings crossed, a sparkle at the mouth, then a huge beam of light.
//     Brine           a ball of water grows at the mouth and bursts out as a jet. Twice as strong on a foe down to half its HP.
//     Chilling Water  a column of water shot up into the sky comes down on the target. Its Attack -1.
//     Ominous Wind    dark balls wheeling round each other, thrown with a sweep of the wings. 1 in 10: every stat of the user's +1.
//     Psychic Noise   an electric lash with its cry that bursts in crystals on the target, which cannot heal for 6 s.
//     Gust            a whirlwind from its wings runs across and catches the target.
//   up close (close-moves.js)
//     Scale Shot      spinning like a drill through ring after ring of water, it shoots through the target 2 to 5 times. Speed +1,
//                     Defense -1.
//     Dive            it drills down out of sight through rings of water, comes up under the target in a column of them.
//     Punishment      it rushes in and lashes with its head: 60 power, 20 more for each raised stage of the target's, up to 200.
//     Secret Power    a somersault with white streaks. 30% paralysis.
//     Bulldoze        it stamps down: every foe near is struck, their Speed -1.
//     Sky Drop        it carries the target up and throws it down.
//   no blow (status-moves.js)
//     Telekinesis     a sphere marks the target and lifts it, helpless, for 1.5 s.
//     Psych Up        a halo crosses over from the target: the user takes on its stat changes.
//     Whirlwind       a whirlwind of dust blows the target out of the battle, another of its team coming in.
//     Safeguard       a panel of light before it: no status condition and no confusion for its side for 12 s.

/** The sheet's effects. */
const PB_LS_FX = pbFxAtlas('lugia-smash');

/** A visual drawn with the sheet's effects: draw(ctx, t, age, fx), nothing until they have loaded. */
const pbLsVisual = (b, o) => b.visual({ ...o, draw: (ctx, t, age) => PB_LS_FX.ready && o.draw(ctx, t, age, PB_LS_FX) });

/** Holds the user in frame `n` of one of the sheet's poses (pbLmReleaseShot lets go); without the pose it stays as it is. */
function pbLsHold(f, pose, n) {
  if (!f.sp?.anims?.[pose]) return;
  if (f.anim !== pose) f.play(pose);
  f.freezeFrame = n;
}

/**
 * Plays one of the sheet's poses through once.
 * @param {Object<number, () => void>} at  what happens as a frame starts (a blow lands, ...)
 * @param {number} [slow]  how many times the pose's own length it takes
 * @param {() => void} [onTick]
 */
function* pbLsPlay(f, pose, at, slow = 1, onTick) {
  const durations = f.sp?.anims?.[pose]?.durations || Array(12).fill(3);
  for (let frame = 0; frame < durations.length; frame++) {
    pbLsHold(f, pose, frame);
    at[frame]?.();
    for (let i = 0; i < Math.round(durations[frame] * slow); i++) {
      onTick?.();
      yield;
    }
  }
  f.freezeFrame = null;
}

/** Splashes of water where something plunges in or comes down: the sheet's, and drops flung up. */
function pbLsSplash(b, at, k, count = 12) {
  const rng = b.vrng;
  if (PB_LS_FX.ready) pbFxBurst(b, PB_LS_FX.pillar.splash, at, { k: k * 2, ticks: 4, grow: 0.4 });
  b.fx.add({ x: at.x, y: at.y, life: 18, size: 5, size1: 30 * k, stops: PB_SS_STOPS.water, shape: 'ring', layer: 'ground', width: 2, squash: 0.45 });
  for (let i = 0; i < count; i++)
    b.fx.add({
      x: at.x + rng.range(-8, 8),
      y: at.y,
      vx: rng.range(-1.6, 1.6),
      vz: rng.range(1.5, 4),
      grav: 0.22,
      life: rng.int(16, 28),
      size: rng.range(1.2, 2.4),
      stops: PB_SS_STOPS.water,
      shape: 'px',
      glow: 0.6,
    });
}

/**
 * Adds the hidden species pbLugiaMoves, the holder of this patch's moves, to the species table.
 * @param {object} table  the engine's species table
 * @param {{glow: Function, beams: object}} helpers  the engine's soft glow and beam functions (as patch 07's)
 */
function pbAddLugiaMoves(table, helpers) {
  const base = table.bisharp;
  if (!base) throw new Error('pbLugiaMoves: no bisharp to base the move holder on');
  // [name, type, category, power, range, cooldown, run, flags]: the games' type, category and power; range and cooldown as the
  // engine's moves of that power have them.
  const BEAM = { beam: true, pbEngineBeam: true }, ORB = { projectile: true };
  const moves = [
    ['Tera Blast', 'normal', 'spec', 80, [60, 300], 270, pbTeraBlast, BEAM],
    ['Brine', 'water', 'spec', 65, [40, 220], 210, pbBrine, { ...BEAM, powerFor: pbBrinePower }],
    ['Chilling Water', 'water', 'spec', 50, [40, 240], 180, pbChillingWater],
    ['Ominous Wind', 'ghost', 'spec', 60, [40, 240], 200, pbOminousWind, ORB],
    ['Psychic Noise', 'psychic', 'spec', 75, [40, 220], 260, pbPsychicNoise],
    ['Gust', 'flying', 'spec', 40, [40, 180], 120, pbGust],
    ['Scale Shot', 'dragon', 'phys', 25, [40, 200], 330, pbScaleShot, { powerFor: () => 70 }],
    ['Dive', 'water', 'phys', 80, [40, 220], 330, pbDive],
    ['Punishment', 'dark', 'phys', 60, [24, 140], 240, pbPunishment, { powerFor: pbPunishmentPower }],
    ['Secret Power', 'normal', 'phys', 70, [0, 150], 240, pbSecretPower],
    ['Bulldoze', 'ground', 'phys', 60, [0, 170], 220, pbBulldoze],
    ['Sky Drop', 'flying', 'phys', 60, [20, 180], 300, pbSkyDrop],
    ['Telekinesis', 'psychic', 'status', 0, [40, 240], 600, pbTelekinesis, { utility: pbTelekinesisWorth }],
    ['Psych Up', 'normal', 'status', 0, [0, 400], 600, pbPsychUp, { utility: pbPsychUpWorth }],
    ['Whirlwind', 'normal', 'status', 0, [30, 200], 480, pbWhirlwind, { utility: pbWhirlwindWorth }],
    ['Safeguard', 'normal', 'status', 0, [30, 400], 900, pbSafeguard, { utility: pbSafeguardWorth }],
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
  table.pbLugiaMoves = { ...base, moves, locked: true, held: true, mega: undefined, megaAlt: undefined };
}
