// Engine patch 103-lopunny-moves: Lopunny's basic attacks, the close combat its sheet draws (when it strikes, dashes in and dodges: patch
// 24-basic-attacks): its long ears, its feet, standing, turning and in the air, and its fists. It dodges rolled up in a ball, and runs in
// lightly on its toes.

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_LP_STRIKES = [
  { anim: 'EarFlick', type: 'normal', power: 30, hits: [[2, 1, 1.6]] },
  { anim: 'EarsUp', type: 'normal', power: 40, hits: [[3, 1, 2.2]], up: true },
  { anim: 'EarFling', type: 'normal', power: 40, hits: [[3, 1, 2.2]], up: true },
  { anim: 'EarArc', type: 'normal', power: 40, hits: [[3, 1, 2.4]] },
  { anim: 'EarSlam', type: 'normal', power: 40, hits: [[3, 1, 2.4]] },
  { anim: 'EarSwing', type: 'normal', power: 40, hits: [[3, 1, 2.8]], push: true },
  { anim: 'BackEars', type: 'normal', power: 40, hits: [[2, 1, 2.8]], push: true },
  { anim: 'TwinEars', type: 'normal', power: 40, hits: [[2, 1, 2.4]] },
  { anim: 'EarClap', type: 'normal', power: 40, hits: [[3, 1, 2.4]] },
  { anim: 'EarSweep', type: 'normal', power: 30, hits: [[2, 1, 2]] },
  { anim: 'EarStab', type: 'normal', power: 40, hits: [[2, 1, 2.8]], push: true },
  { anim: 'EarTop', type: 'normal', power: 40, hits: [[1, 0.3, 0.4], [3, 0.3, 0.4], [5, 0.4, 2.4]] },
  { anim: 'PawJab', type: 'normal', power: 30, hits: [[1, 1, 1.6]] },
  { anim: 'FlyingHeel', type: 'fighting', power: 40, hits: [[1, 1, 2.8]], push: true },
  { anim: 'LowSpin', type: 'fighting', power: 40, hits: [[3, 0.4, 0.5], [5, 0.6, 2.4]] },
  { anim: 'SlideOut', type: 'fighting', power: 30, hits: [[1, 1, 2.2]] },
  { anim: 'HeelDrop', type: 'fighting', power: 40, hits: [[2, 1, 2.2]] },
  { anim: 'TurnKick', type: 'fighting', power: 40, hits: [[2, 1, 2.8]], push: true },
  { anim: 'AxeWheel', type: 'fighting', power: 40, hits: [[6, 1, 2.6]] },
  { anim: 'TwirlKick', type: 'fighting', power: 40, hits: [[3, 1, 2.4]] },
  { anim: 'KickFlurry', type: 'fighting', power: 40, hits: [[3, 0.3, 0.4], [5, 0.3, 0.4], [8, 0.4, 2.8]], push: true },
  { anim: 'AirRound', type: 'fighting', power: 40, hits: [[2, 1, 2.4]] },
  { anim: 'HighSide', type: 'fighting', power: 40, hits: [[3, 1, 2.4]] },
  { anim: 'SplitLeap', type: 'fighting', power: 40, hits: [[3, 1, 2.2]], up: true },
  { anim: 'LowHeel', type: 'fighting', power: 30, hits: [[3, 1, 2]] },
]; // prettier-ignore
PB_BASIC_ATTACKS['0428'] = { strikes: PB_LP_STRIKES, reach: 36, quick: { dodge: 'CurlRoll', 'dash-in': 'LightRun', chase: 'LightRun' } };
/** Mega Lopunny's: the flurry of kicks the sheet has of it, and its own sheets' blows. */
PB_BASIC_ATTACKS['0428m'] = {
  strikes: [
    ...PB_LP_STRIKES.filter(({ anim }) => anim === 'KickFlurry'),
    { anim: 'Attack', type: 'normal', power: 40, hits: [[2, 1, 2.2]] },
    { anim: 'Swing', type: 'fighting', power: 40, hits: [[5, 1, 2.8]], push: true },
  ],
  reach: 36,
  quick: { dodge: 'Rotate', 'dash-in': 'Walk', chase: 'Walk' },
};
