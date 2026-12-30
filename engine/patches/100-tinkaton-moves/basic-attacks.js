// Engine patch 100-tinkaton-moves: Tinkaton's basic attacks, the close combat its sheet draws (when it strikes, dashes in and dodges:
// patch 24-basic-attacks): its hammer, swung low, round, up, over its shoulder and down on the ground, and its feet. It dodges in a roll,
// and runs in dragging its hammer behind it.

/** Sparks where its hammer strikes the ground. */
const pbTkSparks = (b, f) => pbTkBurst(b, 'sparks.burst', { x: f.pt('rh').x, y: f.y - f.z + 2 }, { k: pbTkSize(f) * 0.9, ticks: 3 });

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_TK_STRIKES = [
  { anim: 'LowSwing', type: 'steel', power: 40, hits: [[1, 1, 2.4]] },
  { anim: 'RoundSwing', type: 'steel', power: 40, hits: [[3, 1, 2.8]], push: true },
  { anim: 'AirSwing', type: 'steel', power: 30, hits: [[1, 1, 2]] },
  { anim: 'GroundSmash', type: 'steel', power: 40, hits: [[4, 1, 2.2]], ground: true, effect: pbTkSparks },
  { anim: 'Overhead', type: 'steel', power: 40, hits: [[2, 1, 2.2]], ground: true },
  { anim: 'SpinRound', type: 'steel', power: 40, hits: [[2, 0.5, 0.6], [6, 0.5, 2.6]] },
  { anim: 'AirHammer', type: 'steel', power: 30, hits: [[1, 1, 2]] },
  { anim: 'AirSweep', type: 'steel', power: 30, hits: [[1, 1, 2]] },
  { anim: 'UpSwing', type: 'steel', power: 40, hits: [[3, 1, 2.4]], up: true },
  { anim: 'OverShoulder', type: 'steel', power: 30, hits: [[1, 1, 2]], up: true },
  { anim: 'LeapOver', type: 'steel', power: 40, hits: [[2, 1, 2.4]] },
  { anim: 'LowKick', type: 'fighting', power: 30, hits: [[1, 1, 2.2]] },
  { anim: 'SideKick', type: 'fighting', power: 30, hits: [[1, 1, 2.6]], push: true },
  { anim: 'DropHammer', type: 'steel', power: 40, hits: [[2, 1, 2.2]], ground: true },
  { anim: 'BackSlam', type: 'steel', power: 40, hits: [[4, 1, 2.6]], ground: true, effect: pbTkSparks },
  { anim: 'TwoSwings', type: 'steel', power: 40, hits: [[1, 0.5, 0.6], [3, 0.5, 2.4]] },
]; // prettier-ignore
PB_BASIC_ATTACKS['0959'] = { strikes: PB_TK_STRIKES, reach: 32, quick: { dodge: 'TumbleRoll', 'dash-in': 'LeanRun', chase: 'LeanRun' } };
