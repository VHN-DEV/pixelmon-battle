// The Custom battle's make-up: how many trainers fight on your side and against you, four at most with you, each with one to six
// Pokémon. Pure rules, used by main.js for its settings and to seat the teams.

export const MAX_TEAMS = 4;
export const MAX_MONS = 6;

/** @typedef {{ allies: number, foes: number }} Lineup  trainers besides you: on your side, against you (one at least) */

/** The line-up for so many teams, you included: your allies stay as far as they fit, the rest are foes. @returns {Lineup} */
export function withTeams({ allies }, teams) {
  const kept = Math.min(allies, teams - 2);
  return { allies: kept, foes: teams - 1 - kept };
}

/** The line-up with so many allies: foes make way when there are too many teams. @returns {Lineup} */
export const withAllies = ({ foes }, allies) => ({ allies, foes: Math.min(foes, MAX_TEAMS - 1 - allies) });

/** The line-up with so many foes: allies make way when there are too many teams. @returns {Lineup} */
export const withFoes = ({ allies }, foes) => ({ allies: Math.min(allies, MAX_TEAMS - 1 - foes), foes });

/** Where a bot sits in a battle of more than two teams: bots are numbered allies first; you have side 0's first place. */
export const seatOfBot = ({ allies }, bot) => (bot < allies ? { side: 0, slots: [bot + 1] } : { side: 1, slots: [bot - allies] });
