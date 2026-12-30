// Engine patch 102-scolipede-moves: Scolipede's basic attacks, the close combat its sheet draws (when it strikes, dashes in and dodges:
// patch 24-basic-attacks): its horns, swung, thrust and stamped into the ground, its tail, and the whole of it. It dodges rolled up into a
// wheel, and runs in with its head low.

/** The burst round its head as it lunges. */
const pbScCrashes = (b, f, foe) => pbScBurst(b, 'crash.burst', pbLmBody(foe), { k: pbScSize(f) * 0.7, ticks: 3, ...pbFxToward(f.ang) });

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_SC_STRIKES = [
  { anim: 'HornSwipe', type: 'bug', power: 40, hits: [[2, 1, 2.2]] },
  { anim: 'HeadThrust', type: 'bug', power: 40, hits: [[2, 1, 2.8]], push: true, effect: (b, f) => pbScPushes(b, f) },
  { anim: 'TailSwipe', type: 'poison', power: 30, hits: [[2, 1, 2]] },
  { anim: 'HornsUp', type: 'bug', power: 40, hits: [[2, 1, 2.2]], up: true },
  { anim: 'BothWays', type: 'bug', power: 40, hits: [[4, 0.5, 0.6], [9, 0.5, 2.4]] },
  { anim: 'LowThrust', type: 'bug', power: 30, hits: [[2, 1, 2]] },
  { anim: 'TailSlam', type: 'poison', power: 40, hits: [[3, 1, 2.2]], up: true },
  { anim: 'TailFlip', type: 'poison', power: 40, hits: [[4, 1, 2.6]], up: true },
  { anim: 'BodyLunge', type: 'normal', power: 40, hits: [[2, 1, 3]], push: true, effect: pbScCrashes },
  { anim: 'HornStomp', type: 'ground', power: 40, hits: [[3, 1, 2]], ground: true, effect: (b, f) => pbScBreaksGround(b, f) },
]; // prettier-ignore
PB_BASIC_ATTACKS['0545'] = { strikes: PB_SC_STRIKES, reach: 34, quick: { dodge: 'RollRing', 'dash-in': 'LeanRun', chase: 'LeanRun' } };
