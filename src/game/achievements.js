// Achievements: each counts something in the player's stats and has steps; reaching a step gains a level (Bronze to Master).

const LEVELS = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Master'],
  LEVEL_COLORS = ['#c8885a', '#c8d0e0', '#ffd24a', '#7ff0e0', '#c87aff'],
  TYPES = [
    'normal',
    'fire',
    'water',
    'grass',
    'electric',
    'ice',
    'fighting',
    'poison',
    'ground',
    'flying',
    'psychic',
    'bug',
    'rock',
    'ghost',
    'dragon',
    'dark',
    'steel',
    'fairy',
  ],
  capitalize = (text) => text[0].toUpperCase() + text.slice(1),
  RANKS = ['Beginner', 'Poké Ball', 'Great Ball', 'Ultra Ball', 'Master Ball', 'Champion'],
  ACHIEVEMENTS = [
    {
      id: 'wins',
      group: 'Battles',
      name: 'Victor',
      text: (count) => `Win ${count} battles`,
      value: (stats) => stats.won || 0,
      steps: [10, 100, 500, 1e3, 2500],
    },
    {
      id: 'battles',
      group: 'Battles',
      name: 'Regular',
      text: (count) => `Play ${count} battles`,
      value: (stats) => stats.battles || 0,
      steps: [25, 250, 1e3, 3e3],
    },
    {
      id: 'kos',
      group: 'Battles',
      name: 'Knockout artist',
      text: (count) => `Knock out ${count} fighters`,
      value: (stats) => stats.kos || 0,
      steps: [50, 500, 2500, 1e4],
    },
    {
      id: 'streak',
      group: 'Battles',
      name: 'Hot streak',
      text: (count) => `Win ${count} ranked battles in a row`,
      value: (stats) => stats.bestStreak || 0,
      steps: [5, 10, 20],
    },
    {
      id: 'formats',
      group: 'Battles',
      name: 'All-rounder',
      text: (count) => `Win in ${count} different formats (3v3, 6v6, Doubles, Tag team)`,
      value: (stats) => Object.values(stats.fmtWins || {}).filter((wins) => wins > 0).length,
      steps: [2, 3, 4],
    },
    {
      id: 'manual',
      group: 'Battles',
      name: 'Pilot',
      text: (count) => `Win ${count} battles using Manual control`,
      value: (stats) => stats.manualWins || 0,
      steps: [10, 50, 200],
    },
    {
      id: 'megas',
      group: 'Battles',
      name: 'Mega maestro',
      text: (count) => `Mega Evolve (or Battle Bond) in ${count} battles`,
      value: (stats) => stats.megas || 0,
      steps: [10, 50, 200],
    },
    {
      id: 'climber',
      group: 'Ranked',
      name: 'Climber',
      text: (level) => `Reach ${RANKS[level]}`,
      value: (stats) => RANKS.indexOf(stats.best || 'Beginner'),
      steps: [2, 3, 4, 5],
    },
    {
      id: 'emblems',
      group: 'Ranked',
      name: 'Season veteran',
      text: (count) => `Collect ${count} season emblems`,
      value: (stats) => (stats.emblems || []).length,
      steps: [1, 3, 6, 12],
    },
    {
      id: 'dex',
      group: 'Fighters',
      name: 'Pokédex',
      text: (count, fighterCount) => `Battle with ${count >= fighterCount ? 'every fighter' : `${count} fighters`}`,
      value: (stats) => (stats.used || []).length,
      steps: (fighterCount) => [25, 75, fighterCount],
    },
    {
      id: 'gold',
      group: 'Fighters',
      name: 'Specialist',
      text: (count) => `Get ${count} ${count === 1 ? 'fighter' : 'fighters'} to Gold mastery`,
      value: (stats) => stats.mastered?.Gold || 0,
      steps: [1, 10, 30],
    },
    {
      id: 'master',
      group: 'Fighters',
      name: 'Fighter Master',
      text: (count, fighterCount) =>
        `Get ${count >= fighterCount ? 'every fighter' : count === 1 ? '1 fighter' : `${count} fighters`} to Master mastery`,
      value: (stats) => stats.mastered?.Master || 0,
      steps: (fighterCount) => [1, 10, fighterCount],
    },
    {
      id: 'feebas3',
      group: 'Fighters',
      name: 'Feebas fanatic',
      text: (count) => `Earn three win stars with Feebas (${count} wins) \xB7 100 tickets`,
      value: (stats) => stats.monWins?.feebas || 0,
      steps: [1e3],
    },
    {
      id: 'magikarp3',
      group: 'Fighters',
      name: 'Magikarp master',
      text: (count) => `Earn three win stars with Magikarp (${count} wins) \xB7 100 tickets`,
      value: (stats) => stats.monWins?.magikarp || 0,
      steps: [1e3],
    },
    {
      id: 'stars',
      group: 'Challenges',
      name: 'Star collector',
      text: (count) => `Earn ${count} challenge stars`,
      value: (stats) => stats.stars || 0,
      steps: [50, 250, 1e3],
    },
    {
      id: 'friends',
      group: 'Friends',
      name: 'Popular',
      text: (count) => `Have ${count} friends`,
      value: (stats) => stats.friends || 0,
      steps: [1, 5, 15],
    },
    ...TYPES.map((type) => ({
      id: 'ko-' + type,
      group: 'Move types',
      name: `${capitalize(type)} expert`,
      text: (count) => `Knock out ${count} fighters with ${capitalize(type)} moves`,
      value: (stats) => stats.koTypes?.[type] || 0,
      steps: [25, 100, 300],
    })),
  ],
  // the steps of an achievement; some depend on how many fighters the game has
  stepsOf = (achievement, fighterCount) => (typeof achievement.steps == 'function' ? achievement.steps(fighterCount) : achievement.steps);
/** An achievement's progress: the level reached, the value, the previous and next step, and the text of the next goal. */
function progress(achievement, stats, fighterCount) {
  const steps = stepsOf(achievement, fighterCount),
    value = achievement.value(stats),
    level = steps.filter((step) => value >= step).length,
    next = steps[level] ?? null;
  return {
    level: level,
    max: steps.length,
    value: value,
    next: next,
    prev: level ? steps[level - 1] : 0,
    text: next != null ? achievement.text(next, fighterCount) : achievement.text(steps.at(-1), fighterCount),
  };
}
/** The share of all achievement levels reached, 0 to 1. */
const completion = (stats, fighterCount) => {
  let levels = 0,
    maxLevels = 0;
  for (const achievement of ACHIEVEMENTS) {
    const result = progress(achievement, stats, fighterCount);
    ((levels += result.level), (maxLevels += result.max));
  }
  return maxLevels ? levels / maxLevels : 0;
};
export { ACHIEVEMENTS, LEVELS, LEVEL_COLORS, completion, progress };
