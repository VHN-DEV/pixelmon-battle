// Engine patch 113-snivy-moves: Snivy's basic attacks, the close combat its sheet draws (when it strikes, dashes in and dodges:
// patch 24-basic-attacks): its vines, the leaf of its tail, its head. It dodges in a roll and runs in on its two feet.

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_SV_STRIKES = [
  { anim: 'VineLash', type: 'grass', power: 30, hits: [[3, 1, 2.2]] },
  { anim: 'VineFlick', type: 'grass', power: 30, hits: [[1, 1, 2]] },
  { anim: 'VineSwat', type: 'grass', power: 30, hits: [[2, 1, 2.4]], push: true },
  { anim: 'VineStilts', type: 'grass', power: 40, hits: [[5, 1, 2.6]], up: true },
  { anim: 'TailWhack', type: 'normal', power: 30, hits: [[3, 1, 2.2]] },
  { anim: 'TailSweep', type: 'normal', power: 30, hits: [[2, 1, 2.6]], push: true },
  { anim: 'TailOver', type: 'normal', power: 40, hits: [[3, 1, 2.2]], up: true },
  { anim: 'TailWheel', type: 'normal', power: 40, hits: [[3, 1, 2.4]], up: true },
  { anim: 'TailFan', type: 'normal', power: 40, hits: [[4, 1, 2.4]] },
  { anim: 'TailTwirl', type: 'normal', power: 30, hits: [[2, 1, 2.2]] },
  { anim: 'LeafCut', type: 'grass', power: 40, hits: [[3, 1, 2.2]] },
  { anim: 'LeafStab', type: 'grass', power: 40, hits: [[3, 1, 2.6]], push: true },
  { anim: 'LeafChop', type: 'grass', power: 30, hits: [[2, 1, 2.2]] },
  { anim: 'HeadButts', type: 'normal', power: 40, hits: [[3, 1, 2.8]], push: true },
  { anim: 'SkyAxe', type: 'grass', power: 40, hits: [[2, 1, 2.2]], up: true },
]; // prettier-ignore

PB_BASIC_ATTACKS['0495'] = { strikes: PB_SV_STRIKES, reach: 32, quick: { dodge: 'RollsBy', 'dash-in': 'Sprints', chase: 'Sprints' } };
