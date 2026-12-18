// PB Grid, the daily puzzle: a 3 × 3 grid whose rows and columns are rules (type, generation, stat, move, form, usage). Each
// cell takes a Pokémon that meets both its rules, every answer a different Pokémon. The puzzle of a day is the same for all
// players: makePuzzle() draws it from a random generator seeded with the date.

const GUESSES = 9,
  MIN_ANSWERS = 3,
  FIRST_DAY = '2026-10-30',
  // the UTC date of a moment, 'YYYY-MM-DD', and the puzzle's number (FIRST_DAY is No. 1)
  dayOf = (time = Date.now()) => new Date(time).toISOString().slice(0, 10),
  numberOf = (day) => Math.round((Date.parse(day) - Date.parse(FIRST_DAY)) / 864e5) + 1,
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
  statTotal = (entry) => Object.values(entry.stats || {}).reduce((total, value) => total + value, 0);
/**
 * Every rule a row or a column can have: { id, group, max, label, test(entry) }. max is how many rules of that group one grid
 * may use. The usage rules come from today's usage numbers.
 */
function rules(entries, usage) {
  const candidates = [];
  for (const type of TYPES)
    candidates.push({
      id: 'type:' + type,
      group: 'type',
      max: 3,
      label: `${capitalize(type)} type`,
      type: type,
      test: (entry) => entry.types.includes(type),
    });
  for (let gen = 1; gen <= 9; gen++)
    candidates.push({
      id: 'gen:' + gen,
      group: 'gen',
      max: 1,
      label: `Gen ${gen}`,
      test: (entry) => entry.gen === gen,
    });
  (candidates.push({
    id: 'mega',
    group: 'form',
    max: 1,
    label: 'Has a Mega',
    test: (entry) => !!entry.mega,
  }),
    candidates.push({
      id: 'mono',
      group: 'form',
      max: 1,
      label: 'Single type',
      test: (entry) => entry.types.length === 1,
    }));
  const statRules = [
    ['spe', 100, 'Speed'],
    ['atk', 120, 'Attack'],
    ['spa', 120, 'Sp. Atk'],
    ['hp', 100, 'HP'],
    ['def', 110, 'Defense'],
    ['spd', 110, 'Sp. Def'],
  ];
  for (const [stat, minimum, label] of statRules)
    candidates.push({
      id: `stat:${stat}`,
      group: 'stat',
      max: 1,
      label: `${label} ${minimum}+`,
      test: (entry) => (entry.stats?.[stat] || 0) >= minimum,
    });
  (candidates.push({
    id: 'stat:bst',
    group: 'stat',
    max: 1,
    label: 'Base stats 540+',
    test: (entry) => statTotal(entry) >= 540,
  }),
    candidates.push({
      id: 'stat:slow',
      group: 'stat',
      max: 1,
      label: 'Speed 60 or less',
      test: (entry) => (entry.stats?.spe || 0) <= 60,
    }));
  const moveCounts = new Map();
  for (const entry of entries)
    for (const move of new Set((entry.pool || []).map((slot) => slot.name))) moveCounts.set(move, (moveCounts.get(move) || 0) + 1);
  for (const [move, count] of moveCounts)
    count >= 8 &&
      count <= 40 &&
      candidates.push({
        id: 'move:' + move,
        group: 'move',
        max: 1,
        label: `Can use ${move}`,
        test: (entry) => (entry.pool || []).some((slot) => slot.name === move),
      });
  for (const [format, stats] of Object.entries(usage?.formats || {})) {
    const ranking = stats.list || [],
      ouKeys = new Set(ranking.filter((row) => row.tier === 'OU').map((row) => row.key));
    ouKeys.size >= 8 &&
      candidates.push({
        id: `ou:${format}`,
        group: 'usage',
        max: 1,
        label: `OU in ${format} (as of today)`,
        test: (entry) => ouKeys.has(entry.key),
      });
    const winners = new Set(ranking.filter((row) => row.uses >= 20 && row.winRate >= 0.5).map((row) => row.key));
    winners.size >= 10 &&
      candidates.push({
        id: `win:${format}`,
        group: 'usage',
        max: 1,
        label: `Won 50%+ in ${format} (as of today)`,
        test: (entry) => winners.has(entry.key),
      });
  }
  return candidates;
}
/** A random number generator in [0, 1) seeded with a text: FNV-1a hash of the text, then mulberry32. */
function seededRandom(seedText) {
  let state = 2166136261;
  for (const char of seedText) state = Math.imul(state ^ char.charCodeAt(0), 16777619);
  return () => {
    state = (state + 1831565813) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    return ((value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value), ((value ^ (value >>> 14)) >>> 0) / 4294967296);
  };
}
/** Whether every cell can get its own answer, no Pokémon used twice (backtracking, fewest answers first). */
function canFill(cellAnswers) {
  const order = cellAnswers.map((answers, index) => index).sort((first, second) => cellAnswers[first].length - cellAnswers[second].length),
    used = new Set(),
    fill = (depth) => {
      if (depth === order.length) return true;
      for (const answer of cellAnswers[order[depth]])
        if (!used.has(answer)) {
          if ((used.add(answer), fill(depth + 1))) return true;
          used.delete(answer);
        }
      return false;
    };
  return fill(0);
}
/**
 * The puzzle of a day: draws 3 row rules and 3 column rules (groups weighted, at most max of one group), keeps only columns that
 * leave every cell at least 3 answers, and retries until canFill() passes (up to 5000 attempts).
 */
function makePuzzle(day, entries, usage) {
  const allRules = rules(entries, usage),
    random = seededRandom('pbgrid:' + day),
    pick = (list) => list[Math.floor(random() * list.length)],
    groupWeights = [
      ['type', 5],
      ['gen', 2],
      ['stat', 2],
      ['move', 2],
      ['form', 1],
      ['usage', 1],
    ].filter(([group]) => allRules.some((rule) => rule.group === group)),
    totalWeight = groupWeights.reduce((sum, [, weight]) => sum + weight, 0),
    pickGroup = () => {
      let roll = random() * totalWeight;
      for (const [group, weight] of groupWeights) if ((roll -= weight) < 0) return group;
      return 'type';
    },
    answersFor = (rowRule, colRule) => entries.filter((entry) => rowRule.test(entry) && colRule.test(entry)).map((entry) => entry.key),
    canAdd = (chosen, rule) => chosen.filter((other) => other.group === rule.group).length < rule.max && !chosen.includes(rule);
  for (let attempt = 0; attempt < 5e3; attempt++) {
    const rows = [];
    for (let tries = 0; tries < 50 && rows.length < 3; tries++) {
      const group = pickGroup(),
        choices = allRules.filter((rule) => rule.group === group && canAdd(rows, rule));
      choices.length && rows.push(pick(choices));
    }
    if (rows.length < 3) continue;
    const colChoices = allRules.filter((rule) => canAdd(rows, rule) && rows.every((rowRule) => answersFor(rowRule, rule).length >= 3)),
      cols = [];
    for (let tries = 0; tries < 50 && cols.length < 3; tries++) {
      const group = pickGroup(),
        choices = colChoices.filter((rule) => rule.group === group && canAdd([...rows, ...cols], rule));
      choices.length && cols.push(pick(choices));
    }
    if (cols.length < 3) continue;
    const cells = [];
    for (const rowRule of rows) for (const colRule of cols) cells.push(answersFor(rowRule, colRule));
    if (!canFill(cells)) continue;
    const describe = (rule) => ({
      id: rule.id,
      label: rule.label,
      ...(rule.type
        ? {
            type: rule.type,
          }
        : {}),
    });
    return {
      day: day,
      n: numberOf(day),
      rows: rows.map(describe),
      cols: cols.map(describe),
      cells: cells,
    };
  }
  throw new Error('no PB Grid for ' + day);
}
/** How common an answer is in a cell: its share, in %, of the answers players gave there (100 while there are none). */
const rarity = (counts, cell, answer) => {
  const answers = counts?.[cell] || {},
    total = Object.values(answers).reduce((sum, count) => sum + count, 0);
  return total ? Math.round((100 * (answers[answer] || 0)) / total) : 100;
};
export { FIRST_DAY, GUESSES, MIN_ANSWERS, dayOf, makePuzzle, numberOf, rarity, rules };
