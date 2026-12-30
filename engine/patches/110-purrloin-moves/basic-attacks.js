// Engine patch 110-purrloin-moves: Purrloin's basic attacks, the close combat its sheet draws (when it strikes, dashes in and dodges:
// patch 24-basic-attacks): its claws, high and low, and its long tail. It dodges in a roll and runs in on all fours.

/** The sheet's yellow flash at its paw. */
const pbPlFlashes = (b, f) =>
  pbPlBurst(b, 'spark.paw', pbPlPaw(f), { k: pbPlSize(f) * 1.1, ticks: 4, flip: Math.cos(f.ang) < 0 });

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_PL_STRIKES = [
  { anim: 'PawSwipe', type: 'normal', power: 30, hits: [[2, 1, 2]] },
  { anim: 'BackSwipe', type: 'normal', power: 30, hits: [[1, 1, 2]] },
  { anim: 'HighRake', type: 'normal', power: 40, hits: [[3, 1, 2.2]], up: true },
  { anim: 'TurnClaw', type: 'dark', power: 30, hits: [[3, 1, 2.2]] },
  { anim: 'LowScoop', type: 'dark', power: 40, hits: [[4, 1, 2.2]], up: true },
  { anim: 'JabClaw', type: 'dark', power: 30, hits: [[1, 1, 2.6]], push: true, effect: pbPlFlashes },
  { anim: 'TailFlip', type: 'normal', power: 40, hits: [[4, 1, 2.4]] },
  { anim: 'TailLash', type: 'normal', power: 30, hits: [[2, 1, 2.8]], push: true },
  { anim: 'TailArch', type: 'normal', power: 40, hits: [[4, 1, 2.4]] },
  { anim: 'TailWhirl', type: 'normal', power: 40, hits: [[4, 0.3, 0.4], [6, 0.3, 0.4], [8, 0.4, 2.4]] },
  { anim: 'DuskSweep', type: 'dark', power: 40, hits: [[2, 0.5, 0.5], [6, 0.5, 2.4]] },
]; // prettier-ignore

PB_BASIC_ATTACKS['0509'] = { strikes: PB_PL_STRIKES, reach: 32, quick: { dodge: 'RollsBy', 'dash-in': 'Sprints', chase: 'Sprints' } };
