// Engine patch 115-meowth-moves: Meowth's basic attacks, the close combat its sheet draws (when it strikes, dashes in and dodges: patch
// 24-basic-attacks): its paws, its feet, its claws and its tail. It dodges in a roll and runs in on two legs.

/** (What each field says: patch 24, PB_LS_STRIKES.) */
const PB_NY_STRIKES = [
  { anim: 'PawJab', type: 'normal', power: 30, hits: [[1, 1, 2]] },
  { anim: 'BackFist', type: 'normal', power: 30, hits: [[1, 1, 2.2]] },
  { anim: 'SideKick', type: 'normal', power: 40, hits: [[1, 1, 2.6]], push: true },
  { anim: 'HopKick', type: 'normal', power: 40, hits: [[1, 1, 2.4]] },
  { anim: 'WildClaws', type: 'normal', power: 40, hits: [[2, 0.3, 0.3], [6, 0.3, 0.3], [8, 0.4, 2.4]] },
  { anim: 'PawUppercut', type: 'normal', power: 40, hits: [[2, 1, 2.2]], up: true },
  { anim: 'LeapClaw', type: 'normal', power: 40, hits: [[2, 1, 2.2]], up: true },
  { anim: 'ClawDown', type: 'normal', power: 30, hits: [[1, 1, 2]] },
  { anim: 'LowTail', type: 'normal', power: 30, hits: [[2, 1, 2.4]] },
  { anim: 'BellyDrop', type: 'normal', power: 40, hits: [[4, 1, 2.2]] },
  { anim: 'SmashClaw', type: 'normal', power: 40, hits: [[3, 1, 2.6]] },
  { anim: 'TurnKick', type: 'normal', power: 40, hits: [[1, 1, 2.8]], push: true },
  { anim: 'DropKick', type: 'normal', power: 40, hits: [[1, 1, 2.6]], push: true },
]; // prettier-ignore

PB_BASIC_ATTACKS['0052'] = { strikes: PB_NY_STRIKES, reach: 30, quick: { dodge: 'RollsUp', 'dash-in': 'Sprints', chase: 'Sprints' } };
PB_BASIC_ATTACKS['0052-0001'] = PB_BASIC_ATTACKS['0052'];
