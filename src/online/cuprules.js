// Tournament (cup) rules: bans, no Paradox, no legendaries, no Megas, monotype, generations, types allowed or banned, a base
// stat total cap, and a cap on Pokémon of one type. cleanRules() checks what a host sent; monProblem() and ruleProblem()
// give the message for a Pokémon or a team that breaks them; rulesText() lists them.

const TYPES = [
    'normal',
    'fire',
    'water',
    'electric',
    'grass',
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
  range = (from, to) =>
    Array.from(
      {
        length: to - from + 1,
      },
      (slot, index) => from + index,
    ),
  PARADOX_NUMS = new Set([...range(984, 995), 1005, 1006, 1009, 1010, ...range(1020, 1023)]),
  LEGEND_NUMS = new Set([
    144,
    145,
    146,
    150,
    151,
    243,
    244,
    245,
    249,
    250,
    251,
    ...range(377, 386),
    ...range(480, 494),
    ...range(638, 649),
    ...range(716, 721),
    772,
    773,
    ...range(785, 809),
    ...range(888, 898),
    905,
    ...range(1001, 1004),
    1007,
    1008,
    1009,
    1010,
    ...range(1014, 1017),
    1024,
    1025,
  ]),
  isParadox = (entry) => !!entry && PARADOX_NUMS.has(entry.num),
  isLegend = (entry) => !!entry && LEGEND_NUMS.has(entry.num),
  bst = (entry) => Object.values(entry?.stats || {}).reduce((total, value) => total + value, 0),
  capitalize = (text) => text[0].toUpperCase() + text.slice(1),
  listText = (items, joiner = 'or') => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} ${joiner} ${items.at(-1)}`),
  // "Gen 1–3, 5": runs of 3 or more generations joined with a dash
  gensText = (gens) => {
    const parts = [];
    for (let start = 0; start < gens.length; start++) {
      let end = start;
      for (; gens[end + 1] === gens[end] + 1;) end++;
      (parts.push(end > start + 1 ? `${gens[start]}\u2013${gens[end]}` : end > start ? `${gens[start]}, ${gens[end]}` : `${gens[start]}`),
        (start = end));
    }
    return `Gen ${parts.join(', ')}`;
  };
/** The valid part of a rules object, or null when nothing is left. */
function cleanRules(rules, info) {
  if (!rules || typeof rules != 'object') return null;
  const clean = {};
  for (const flag of ['noParadox', 'noMega', 'noLegend', 'mono']) rules[flag] === true && (clean[flag] = true);
  const maxBst = Math.round(+rules.maxBst || 0);
  maxBst >= 200 && maxBst < 800 && (clean.maxBst = maxBst);
  const gens = Array.isArray(rules.gens)
    ? [...new Set(rules.gens.map(Number).filter((gen) => Number.isInteger(gen) && gen >= 1 && gen <= 9))].sort(
        (first, second) => first - second,
      )
    : [];
  gens.length && gens.length < 9 && (clean.gens = gens);
  const types = Array.isArray(rules.types) ? TYPES.filter((type) => rules.types.includes(type)) : [];
  types.length && types.length < TYPES.length && ((clean.types = types), (clean.typeMode = rules.typeMode === 'ban' ? 'ban' : 'only'));
  const sameType = Math.round(+rules.sameType || 0);
  sameType >= 1 && sameType <= 5 && (clean.sameType = sameType);
  const bans = Array.isArray(rules.bans) ? [...new Set(rules.bans.filter((key) => typeof key == 'string' && info[key]))].slice(0, 60) : [];
  return (bans.length && (clean.bans = bans), Object.keys(clean).length ? clean : null);
}
/** Why a Pokémon is not allowed by the rules, or null. */
function monProblem(rules, species, info) {
  const entry = info[species],
    name = entry?.name || species;
  if (!rules || !entry) return null;
  if (rules.bans?.includes(species)) return `${name} is banned in this tournament.`;
  if (rules.noParadox && isParadox(entry)) return `${name} is a Paradox fighter, and Paradox fighters are banned in this tournament.`;
  if (rules.noLegend && isLegend(entry)) return `${name} is a legendary or mythical fighter, and those are banned in this tournament.`;
  if (rules.gens && !rules.gens.includes(entry.gen))
    return `${name} is from Gen ${entry.gen}, and this tournament allows ${gensText(rules.gens)} only.`;
  if (rules.maxBst && bst(entry) > rules.maxBst)
    return `${name}'s base stat total is ${bst(entry)}, and this tournament allows ${rules.maxBst} at most.`;
  if (rules.types?.length && rules.typeMode === 'ban') {
    const bannedType = entry.types.find((type) => rules.types.includes(type));
    if (bannedType) return `${name} is ${capitalize(bannedType)} type, and ${capitalize(bannedType)} types are banned in this tournament.`;
  }
  return rules.types?.length && rules.typeMode !== 'ban' && !entry.types.some((type) => rules.types.includes(type))
    ? `${name} is ${listText(entry.types.map(capitalize), 'and')} type, and this tournament allows ${listText(rules.types.map(capitalize))} types only.`
    : null;
}
/** Why a team breaks the rules (each Pokémon, Megas, monotype, type cap), or null. */
function ruleProblem(rules, team, info) {
  if (!rules || !team?.mons) return null;
  for (const species of team.mons) {
    const problem = monProblem(rules, species, info);
    if (problem) return problem;
  }
  const entries = team.mons.map((species) => info[species]).filter(Boolean);
  if (rules.noMega && team.gimmick) {
    const megaSpecies = team.mons[team.gimmick.mon];
    return `Megas are off in this tournament: take the ${info[megaSpecies]?.bond ? 'Battle Bond' : 'Mega Evolution'} off ${info[megaSpecies]?.name || 'your fighter'}.`;
  }
  const typeCounts = {};
  for (const entry of entries) for (const type of entry.types) typeCounts[type] = (typeCounts[type] || 0) + 1;
  if (rules.mono && entries.length > 1 && !Object.values(typeCounts).some((count) => count === entries.length)) {
    const [mainType] = Object.entries(typeCounts).sort((first, second) => second[1] - first[1])[0],
      others = entries.filter((entry) => !entry.types.includes(mainType)).map((entry) => entry.name);
    return `This is a monotype tournament: every fighter must share one type. Your team is mostly ${capitalize(mainType)}, but ${listText(others, 'and')} ${others.length > 1 ? 'are' : 'is'} not.`;
  }
  if (rules.sameType) {
    const overType = Object.entries(typeCounts).find(([, count]) => count > rules.sameType);
    if (overType)
      return `Your team has ${overType[1]} ${capitalize(overType[0])} types, and this tournament allows ${rules.sameType} of one type at most.`;
  }
  return null;
}
/** The rules as short lines for the tournament page. */
function rulesText(rules, info) {
  if (!rules) return [];
  const lines = [];
  return (
    rules.mono && lines.push('Monotype'),
    rules.gens && lines.push(`${gensText(rules.gens)} only`),
    rules.types &&
      lines.push(
        rules.typeMode === 'ban'
          ? `No ${listText(rules.types.map(capitalize))} types`
          : `${listText(rules.types.map(capitalize))} types only`,
      ),
    rules.noParadox && lines.push('No Paradox fighters'),
    rules.noLegend && lines.push('No legendaries or mythicals'),
    lines.push(rules.noMega ? 'No Megas' : 'Megas allowed'),
    rules.maxBst && lines.push(`Base stat total ${rules.maxBst} or less`),
    rules.sameType && lines.push(`At most ${rules.sameType} of one type`),
    rules.bans && lines.push(`Banned: ${rules.bans.map((key) => info[key]?.name || key).join(', ')}`),
    lines
  );
}
export { TYPES, bst, cleanRules, isLegend, isParadox, monProblem, ruleProblem, rulesText };
