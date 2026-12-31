// Writes public/pokedex.json: what the back of a Pokémon's card tells of it (main.js pokemonCard) and the game's own data lacks. By species
// key: { height (m), male (its share of males; null: genderless), eggs (egg groups), line (its evolution line, the names of each stage) }.
// A skin has no entry, it is its Pokémon's. From the Pokédex of a local Pokémon Showdown (MIT), whose folder is given.
// Run: node tools/species/make-pokedex.js D:/Projects/pokemon
'use strict';

const fs = require('fs');
const path = require('path');

const PUBLIC = path.join(__dirname, '..', '..', 'public');
const FILE = path.join(PUBLIC, 'pokedex.json');
const readJson = (...file) => JSON.parse(fs.readFileSync(path.join(PUBLIC, ...file), 'utf8'));

const idOf = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, '');
/** A key of ours whose form Showdown names otherwise, as it does: ogerponwellspringmask, zaciancrownedsword, meowsticfemale. */
const asShowdown = (id) =>
  id
    .replace(/altcolor|alternate|skytemple|lowpower|mask$|(?<=crowned)(sword|shield)$|rider$/g, '')
    .replace(/female$/, 'f')
    .replace(/^tatsugirimega$/, 'tatsugiricurlymega')
    .replace(/^meowsticmega$/, 'meowsticmmega');

/** Showdown's entry for a species: its form's, else the plain Pokémon's. */
function entryOf(dex, { key, name, num }) {
  // (Midnight Lycanroc is plain "Lycanroc" here, Showdown's name for the Midday form)
  const ids = key === 'lycanrocM' ? ['lycanrocmidnight'] : [name, key].flatMap((text) => [asShowdown(idOf(text)), idOf(text)]);
  return ids.map((id) => dex[id]).find((entry) => entry?.num === num) || Object.values(dex).find((entry) => entry.num === num);
}

/** "Slowpoke-Galar" as this game writes it, "Slowpoke (Galar)"; other forms (Wormadam-Sandy) go by the Pokémon's name. */
function nameOf(entry) {
  const region = /^(Alola|Galar|Hisui|Paldea)/.exec(entry.forme || '')?.[1];
  return (entry.baseSpecies || entry.name) + (region ? ` (${region})` : '');
}

/** The names of each stage of the line an entry is in: all before it, itself, all it can become. */
function lineOf(dex, entry) {
  const named = (names) => (names || []).map((name) => dex[idOf(name)]).filter((found) => found?.num > 0);
  // (a Mega or another form of a battle has no line of its own: its Pokémon's)
  const own = entry.prevo || entry.evos || !entry.baseSpecies ? entry : dex[idOf(entry.baseSpecies)];
  const stages = [[own]];
  for (let [before] = named([own.prevo || '']); before; [before] = named([before.prevo || ''])) stages.unshift([before]);
  for (let after = named(own.evos); after.length; after = after.flatMap(({ evos }) => named(evos))) stages.push(after);
  return stages.map((stage) => [...new Set(stage.map(nameOf))]);
}

const maleShare = ({ gender, genderRatio }) => (gender === 'N' ? null : gender ? Number(gender === 'M') : (genderRatio?.M ?? 0.5));

function makePokedex(dex) {
  const species = [readJson('roster.json'), readJson('legends.json'), readJson('adventure', 'species.json')].flatMap((file) => Object.values(file));
  const pokedex = {};
  for (const info of species) {
    if (!info?.key || info.skinOf || pokedex[info.key]) continue;
    const entry = entryOf(dex, info);
    pokedex[info.key] = { height: entry.heightm, male: maleShare(entry), eggs: entry.eggGroups, line: lineOf(dex, entry) };
  }
  return pokedex;
}

if (require.main === module) {
  const [showdown] = process.argv.slice(2);
  if (!showdown) throw new Error('which folder has the local Pokémon Showdown? (D:/Projects/pokemon)');
  const { BattlePokedex } = require(path.resolve(showdown, 'public', 'client', 'data', 'pokedex.js'));
  const pokedex = makePokedex(BattlePokedex);
  // a line a Pokémon: a change shows as one
  fs.writeFileSync(FILE, `{\n${Object.entries(pokedex).map(([key, entry]) => `${JSON.stringify(key)}:${JSON.stringify(entry)}`).join(',\n')}\n}\n`);
  console.log(`${Object.keys(pokedex).length} Pokémon, ${(fs.statSync(FILE).size / 1024).toFixed(0)} KB`);
}
