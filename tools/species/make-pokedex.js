// Writes public/pokedex.json: what the back of a Pokémon's card tells of it (main.js pokemonCard) and the game's own data lacks. By species
// key: { height (m), male (its share of males; null: genderless), eggs (egg groups), line (its evolution line, the names of each stage),
// needs (the item some of the line evolve with, by the name of what they become), stones (its Mega Stones and Orbs, by the form each gives),
// megaHeights (m, by the same forms) }.
// A skin has no entry, it is its Pokémon's. From the Pokédex and the items of a local Pokémon Showdown (MIT), whose folder is given.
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

/** The items Showdown tells of in words only, by what evolves with them. */
const TOLD_ITEMS = {
  Alcremie: 'Strawberry Sweet',
  Urshifu: 'Scroll of Darkness',
  'Urshifu-Rapid-Strike': 'Scroll of Waters',
  Gholdengo: 'Gimmighoul Coin',
  Kingambit: "Leader's Crest",
};

/** Of the games to come, so not in Showdown yet: their heights are official; their egg groups and share of males, not told, are their fellow first partners'. */
const COMING = {
  browt: { height: 0.3, male: 0.875, eggs: ['Field', 'Grass'], line: [['Browt']] },
  pombon: { height: 0.4, male: 0.875, eggs: ['Field'], line: [['Pombon']] },
  gecqua: { height: 0.3, male: 0.875, eggs: ['Monster', 'Water 1'], line: [['Gecqua']] },
};

/** The line an entry is in, a stage each: all before it, itself, all it can become; and the items it takes, by the name of what evolves. */
function lineOf(dex, entry) {
  const named = (names) => (names || []).map((name) => dex[idOf(name)]).filter((found) => found?.num > 0);
  // (a Mega or another form of a battle has no line of its own: its Pokémon's)
  const own = entry.prevo || entry.evos || !entry.baseSpecies ? entry : dex[idOf(entry.baseSpecies)];
  const stages = [[own]];
  for (let [before] = named([own.prevo || '']); before; [before] = named([before.prevo || ''])) stages.unshift([before]);
  for (let after = named(own.evos); after.length; after = after.flatMap(({ evos }) => named(evos))) stages.push(after);
  const needs = {};
  for (const one of [own, ...stages.slice(1).flat()]) {
    const item = one.prevo && (one.evoItem || TOLD_ITEMS[one.name]);
    if (item) needs[nameOf(one)] ??= item;
  }
  return { line: stages.map((stage) => [...new Set(stage.map(nameOf))]), ...(Object.keys(needs).length && { needs }) };
}

/** What a Pokémon's Mega Stones and Orbs turn it into, as the game names it (main.js stones), with which, and how tall: { "Mega Charizard X": "Charizardite X" }. */
function stonesOf(dex, items, { num }) {
  const forms = {}, megaHeights = {};
  const add = (into, item, { heightm }) => { forms[into] = item; megaHeights[into] = heightm; };
  for (const { name, megaStone, isPrimalOrb, itemUser } of Object.values(items)) {
    if (isPrimalOrb && dex[idOf(itemUser[0])].num === num) add(`Primal ${itemUser[0]}`, name, dex[idOf(`${itemUser[0]}primal`)]);
    for (const into of Object.values(megaStone || {})) {
      const mega = dex[idOf(into)];
      if (mega?.num === num) add(`Mega ${mega.baseSpecies}${/-[XYZ]$/.test(into) ? ` ${into.slice(-1)}` : ''}`, name, mega);
    }
  }
  return Object.keys(forms).length ? { stones: forms, megaHeights } : {};
}

const maleShare = ({ gender, genderRatio }) => (gender === 'N' ? null : gender ? Number(gender === 'M') : (genderRatio?.M ?? 0.5));

function makePokedex(dex, items) {
  const species = [readJson('roster.json'), readJson('legends.json'), readJson('adventure', 'species.json')].flatMap((file) => Object.values(file));
  const pokedex = {};
  for (const info of species) {
    if (!info?.key || info.skinOf || pokedex[info.key]) continue;
    if (COMING[info.key]) {
      pokedex[info.key] = COMING[info.key];
      continue;
    }
    const entry = entryOf(dex, info);
    pokedex[info.key] = { height: entry.heightm, male: maleShare(entry), eggs: entry.eggGroups, ...lineOf(dex, entry), ...stonesOf(dex, items, entry) };
  }
  return pokedex;
}

if (require.main === module) {
  const [showdown] = process.argv.slice(2);
  if (!showdown) throw new Error('which folder has the local Pokémon Showdown? (D:/Projects/pokemon)');
  const data = path.resolve(showdown, 'public', 'client', 'data');
  const pokedex = makePokedex(require(path.join(data, 'pokedex.js')).BattlePokedex, require(path.join(data, 'items.js')).BattleItems);
  // a line a Pokémon: a change shows as one
  fs.writeFileSync(FILE, `{\n${Object.entries(pokedex).map(([key, entry]) => `${JSON.stringify(key)}:${JSON.stringify(entry)}`).join(',\n')}\n}\n`);
  console.log(`${Object.keys(pokedex).length} Pokémon, ${(fs.statSync(FILE).size / 1024).toFixed(0)} KB`);
}
