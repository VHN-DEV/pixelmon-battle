// Adds the first partners of Pokémon Winds and Waves (2027), Browt, Pombon and Gecqua, to public/adventure/species.json, with their shiny entries
// (public/shiny.json). Their sheets come first: tools/sprites/winds-waves.js (Browt, Pombon), gecqua.js and gecqua-art.js; their Pokédex entries are
// make-pokedex.js's, their heights heights.js's.
//
// Official (serebii.net/windswaves/pokemon.shtml, 2026-12-31): name, type, ability, height, weight, and that Browt "runs about energetically while
// photosynthesising using the leaves on its brow", Pombon has a "heat-generating organ within its lungs" and is "guileless and friendly", and Gecqua
// "launches springy balls of water from its tail". Not told yet, and stood in for until the games are out:
// - their numbers: 1026, 1029 and 1032 are those the fans' lists have (pokeos.com, spriters-resource.com);
// - their base stats: the average of the nine first partners of their type before them;
// - their moves: those at least three of the nine have, and what they are told or drawn to do.
//
// Run from the repository root: node tools/species/winds-waves.js <key> ...   (it makes those entries again; for Gecqua then
// tools/species/add-engine-moves.js for its own)
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const PUBLIC = path.join(__dirname, '..', '..', 'public');
const read = (file) => JSON.parse(fs.readFileSync(path.join(PUBLIC, file), 'utf8'));
const LEAST_SHARING = 3;
/**
 * fellows: the nine before it; shown: moves it is told or drawn to do; notIts: what several of the nine have that says more of them than of it;
 * from: the ranked fighter whose build the engine gives it; tall: px its idle sprite shows; shiny: what its shiny is.
 */
const FIRST_PARTNERS = {
  browt: {
    name: 'Browt',
    num: 1026,
    type: 'grass',
    ability: 'Overgrow',
    weight: 3.5,
    fellows: ['bulbasaur', 'chikorita', 'treecko', 'turtwig', 'snivy', 'chespin', 'rowlet', 'grookey', 'sprigatito'],
    // it runs about and lives on the light; on XxAlexsmashxX's sheet of Gecqua it flings leaves
    shown: ['Quick Attack', 'Agility', 'Sunny Day', 'Magical Leaf'],
    notIts: ['Vine Whip', 'Drain Punch', 'Slam', 'Bite'], // (vines, fists, a tail, teeth)
    defaults: ['Razor Leaf', 'Bullet Seed', 'Quick Attack', 'Energy Ball'],
    from: 'decidueye',
    tall: 21,
    faces: ['Normal'],
    shiny: 'cream, with autumn leaves (ours)',
  },
  pombon: {
    name: 'Pombon',
    num: 1029,
    type: 'fire',
    ability: 'Blaze',
    weight: 6.7,
    fellows: ['charmander', 'cyndaquil', 'torchic', 'chimchar', 'tepig', 'fennekin', 'litten', 'scorbunny', 'fuecoco'],
    // a friendly puppy, its tongue out; on the same sheet it spits a ball of fire and Fire Blast's star
    shown: ['Fire Blast', 'Heat Wave', 'Bite', 'Play Rough', 'Lick', 'Howl', 'Charm'],
    notIts: ['Aerial Ace', 'Swords Dance'],
    defaults: ['Ember', 'Flamethrower', 'Fire Blast', 'Quick Attack'],
    from: 'arcanine',
    tall: 20,
    faces: ['Normal'],
    shiny: 'cream, with a blue flame (ours)',
  },
  gecqua: {
    name: 'Gecqua',
    num: 1032,
    type: 'water',
    ability: 'Torrent',
    weight: 4.3,
    fellows: ['squirtle', 'totodile', 'mudkip', 'piplup', 'oshawott', 'froakie', 'popplio', 'sobble', 'quaxly'],
    // on the sheet it rides a wave, dives, taunts, launches a great beam, takes cover in a bubble, cools its foe, butts it with its head
    shown: ['Surf', 'Dive', 'Taunt', 'Hydro Cannon', 'Chilling Water', 'Headbutt', 'Quick Attack', 'Rest'],
    notIts: ['Aerial Ace', 'Ice Spinner'], // (a wing's cut, a spin on ice skates)
    defaults: ['Water Pulse', 'Bubble Beam', 'Aqua Tail', 'Water Gun'],
    from: 'inteleonM8', // (a slender lizard's)
    tall: 25,
    faces: ['Normal', 'Determined', 'Pain'],
    shiny: "XxAlexsmashxX's sheet (its first colours)",
  },
};

const keys = process.argv.slice(2);
if (!keys.length || keys.some((key) => !FIRST_PARTNERS[key])) throw new Error(`name some of ${Object.keys(FIRST_PARTNERS).join(', ')}`);
const species = read('adventure/species.json'),
  shiny = read('shiny.json'),
  anims = read('adventure/anims.json'),
  entries = [...read('roster.json'), ...Object.values(species)].filter((entry) => !FIRST_PARTNERS[entry.key]);

// every move by name, as most Pokémon have it (new-species.js); not one of our own that a single species has
const known = {};
for (const { num, pool = [] } of entries)
  for (const move of pool)
    (((known[move.name] ||= {})[move.id] ||= { move, times: 0, users: new Set() }).users.add(num), known[move.name][move.id].times++);
const moveOf = (name) =>
  Object.values(known[name] || {})
    .filter(({ move, users }) => !move.id.startsWith('pb') || users.size > 1)
    .sort((a, b) => b.times - a.times)[0]?.move;

for (const key of keys) {
  const { name, num, type, ability, weight, shown, notIts, defaults, from, tall, faces, ...its } = FIRST_PARTNERS[key],
    dex = String(num),
    fellows = its.fellows.map((fellow) => entries.find((entry) => entry.key === fellow));
  const shared = Object.keys(known).filter(
    (move) => fellows.filter(({ pool }) => pool.some((one) => one.name === move)).length >= LEAST_SHARING,
  );
  const pool = [...new Set([...shared, ...shown])].filter((move) => !notIts.includes(move)).sort().map(moveOf).filter(Boolean); // prettier-ignore
  const { w, h } = anims[dex].anims.Idle;
  species[key] = {
    key,
    name,
    num,
    gen: 10,
    types: [type],
    stats: Object.fromEntries(
      ['hp', 'atk', 'def', 'spa', 'spd', 'spe'].map((stat) => [
        stat,
        Math.round(fellows.reduce((sum, { stats }) => sum + stats[stat], 0) / fellows.length),
      ]),
    ),
    weight,
    ability,
    abilityDesc: '',
    nfe: true,
    dex,
    faces,
    idleH: h,
    idleVis: tall,
    icon: { file: `assets/sprites/${dex}/Idle-Anim.png`, w, h },
    from,
    mega: null,
    adventure: false,
    pmd: true,
    shiny: false,
    defaults: defaults.map((move) => pool.find((one) => one.name === move).id),
    pool,
  };
  shiny.dex[dex] = { how: 'sprite + portrait', from: its.shiny, faces };
  console.log(key, JSON.stringify(species[key].stats), pool.length, pool.map((move) => `${move.name} (${move.id})`).join(', '));
}
fs.writeFileSync(path.join(PUBLIC, 'adventure/species.json'), JSON.stringify(species));
fs.writeFileSync(path.join(PUBLIC, 'shiny.json'), JSON.stringify(shiny));
