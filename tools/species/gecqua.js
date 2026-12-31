// Adds Gecqua, the Water first partner of Pokémon Winds and Waves (2027), to public/adventure/species.json, with its shiny entry
// (public/shiny.json). Its sheets come first: tools/sprites/gecqua.js and gecqua-art.js; its Pokédex entry is make-pokedex.js's, its height heights.js's.
//
// Official (serebii.net/windswaves/pokemon.shtml, 2026-12-31): name, type, Torrent, 0.3 m, 4.3 kg, "launches springy balls of water from its
// tail". Not told yet, and stood in for until the games are out:
// - its number: 1032 is that of pokeos.com;
// - its base stats: the average of the nine Water first partners before it;
// - its moves: those at least three of the nine have, and what XxAlexsmashxX's sheet shows it do.
//
// Run from the repository root: node tools/species/gecqua.js   (it makes the entry again; then tools/species/add-engine-moves.js for its own)
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const PUBLIC = path.join(__dirname, '..', '..', 'public');
const read = (file) => JSON.parse(fs.readFileSync(path.join(PUBLIC, file), 'utf8'));
const WATER_STARTERS = ['squirtle', 'totodile', 'mudkip', 'piplup', 'oshawott', 'froakie', 'popplio', 'sobble', 'quaxly'];
const LEAST_SHARING = 3;
/** On the sheet: it rides a wave, dives, taunts, launches a great beam, takes cover in a bubble, cools its foe, butts it with its head. */
const SHOWN = ['Surf', 'Dive', 'Taunt', 'Hydro Cannon', 'Chilling Water', 'Headbutt', 'Quick Attack', 'Rest'];
/** What several of the nine have that says more of them than of it: a wing's cut, a spin on ice skates. */
const NOT_ITS = new Set(['Aerial Ace', 'Ice Spinner']);
const DEFAULTS = ['Water Pulse', 'Bubble Beam', 'Aqua Tail', 'Water Gun'];

const species = read('adventure/species.json'),
  shiny = read('shiny.json'),
  entries = [...read('roster.json'), ...Object.values(species)].filter((entry) => entry.key !== 'gecqua');
const starters = WATER_STARTERS.map((key) => entries.find((entry) => entry.key === key));

// every move by name, as most Pokémon have it (new-species.js); not one of our own that a single species has
const known = {};
for (const { num, pool = [] } of entries)
  for (const move of pool)
    (((known[move.name] ||= {})[move.id] ||= { move, times: 0, users: new Set() }).users.add(num), known[move.name][move.id].times++);
const moveOf = (name) =>
  Object.values(known[name] || {})
    .filter(({ move, users }) => !move.id.startsWith('pb') || users.size > 1)
    .sort((a, b) => b.times - a.times)[0]?.move;

const shared = Object.keys(known).filter(
  (name) => starters.filter(({ pool }) => pool.some((move) => move.name === name)).length >= LEAST_SHARING,
);
const pool = [...new Set([...shared, ...SHOWN])].filter((name) => !NOT_ITS.has(name)).sort().map(moveOf).filter(Boolean); // prettier-ignore
const { w, h } = read('adventure/anims.json')['1032'].anims.Idle;
species.gecqua = {
  key: 'gecqua',
  name: 'Gecqua',
  num: 1032,
  gen: 10,
  types: ['water'],
  stats: Object.fromEntries(
    ['hp', 'atk', 'def', 'spa', 'spd', 'spe'].map((stat) => [
      stat,
      Math.round(starters.reduce((sum, { stats }) => sum + stats[stat], 0) / starters.length),
    ]),
  ),
  weight: 4.3,
  ability: 'Torrent',
  abilityDesc: '',
  nfe: true,
  dex: '1032',
  faces: ['Normal', 'Determined', 'Pain'],
  idleH: h,
  idleVis: 25,
  icon: { file: 'assets/sprites/1032/Idle-Anim.png', w, h },
  from: 'inteleonM8', // (the ranked fighter whose build the engine gives it: a slender lizard's)
  mega: null,
  adventure: false,
  pmd: true,
  shiny: false,
  defaults: DEFAULTS.map((name) => pool.find((move) => move.name === name).id),
  pool,
};
shiny.dex['1032'] = {
  how: 'sprite + portrait',
  from: "XxAlexsmashxX's sheet (its first colours)",
  faces: ['Normal', 'Determined', 'Pain'],
};
fs.writeFileSync(path.join(PUBLIC, 'adventure/species.json'), JSON.stringify(species));
fs.writeFileSync(path.join(PUBLIC, 'shiny.json'), JSON.stringify(shiny));
console.log(JSON.stringify(species.gecqua.stats), pool.length, pool.map(({ name, id }) => `${name} (${id})`).join(', '));
