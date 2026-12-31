// Engine patch 122-sceptile-moves: the basic attacks of Sceptile and Mega Sceptile, the close combat their sheet draws (when they strike,
// dash in and dodge: patch 24-basic-attacks): the leaves on their arms, their feet, their tail. Sceptile dodges in a roll.

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_SQ_STRIKES = [
  { anim: 'BladeChop', type: 'grass', power: 30, hits: [[2, 1, 2.2]] },
  { anim: 'HeelTurn', type: 'fighting', power: 30, hits: [[2, 1, 2.6]], push: true },
  { anim: 'PalmsOut', type: 'grass', power: 40, hits: [[2, 1, 2.8]], push: true },
  { anim: 'LowClaws', type: 'normal', power: 30, hits: [[2, 1, 2.2]] },
  { anim: 'TailBack', type: 'normal', power: 40, hits: [[2, 1, 2.8]], push: true },
  { anim: 'BackBlade', type: 'grass', power: 40, hits: [[3, 1, 2.6]], push: true },
  { anim: 'TailHigh', type: 'normal', power: 30, hits: [[2, 1, 2.2]] },
  { anim: 'RiseBlade', type: 'grass', power: 40, hits: [[2, 1, 2.4]], up: true },
  { anim: 'FootLow', type: 'fighting', power: 30, hits: [[1, 1, 1.8]] },
  { anim: 'TailRound', type: 'normal', power: 30, hits: [[1, 1, 2.4]] },
  { anim: 'HandSpear', type: 'grass', power: 30, hits: [[1, 1, 2]] },
  { anim: 'AirTail', type: 'normal', power: 40, hits: [[2, 1, 2.4]], up: true },
  { anim: 'TailBehind', type: 'normal', power: 30, hits: [[1, 1, 2.2]] },
  { anim: 'TailUp', type: 'normal', power: 40, hits: [[2, 1, 2.4]], up: true },
  { anim: 'DiveDown', type: 'grass', power: 40, hits: [[1, 1, 2.4]], up: true },
  { anim: 'FlyKick', type: 'fighting', power: 40, hits: [[1, 1, 2.8]], push: true },
  { anim: 'BackKick', type: 'fighting', power: 30, hits: [[1, 1, 2.6]], push: true },
  { anim: 'LungeCut', type: 'grass', power: 40, hits: [[2, 1, 2.8]], push: true },
  { anim: 'SlamDown', type: 'fighting', power: 40, hits: [[2, 1, 2.2]], up: true },
  { anim: 'SitPunch', type: 'fighting', power: 30, hits: [[1, 1, 2]] },
]; // prettier-ignore
/** Mega Sceptile's: the cut the sheet has of it, and its own sheets' blows. */
const PB_SQ_MEGA_STRIKES = [
  {
    anim: 'BladesCut',
    type: 'grass',
    power: 40,
    hits: [[1, 1, 2.6]],
    push: true,
  },
  { anim: 'Attack', type: 'grass', power: 30, hits: [[3, 1, 2.2]] },
  { anim: 'Swing', type: 'dragon', power: 40, hits: [[5, 1, 2.6]], push: true },
];

PB_BASIC_ATTACKS['0254'] = {
  strikes: PB_SQ_STRIKES,
  reach: 32,
  quick: { dodge: 'RollsUp', 'dash-in': 'DashesIn', chase: 'Sprints' },
};
PB_BASIC_ATTACKS['0254m'] = PB_BASIC_ATTACKS['0254-0001'] = {
  strikes: PB_SQ_MEGA_STRIKES,
  reach: 36,
  quick: { dodge: 'Rotate', 'dash-in': 'Walk', chase: 'Walk' },
};
