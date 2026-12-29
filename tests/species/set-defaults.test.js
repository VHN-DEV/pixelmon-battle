// Everyone's default moves (tools/species/set-defaults.js): those known from the anime; and its older rule, which picks for Pokémon new
// to the game, on a made-up pool: anime moves come first and missing ones are
// skipped, Hyper Beam is left to Normal types, and a set takes its best own-type move and its signature move, with at most
// two moves of a type.
const test = require('node:test');
const assert = require('node:assert');
const { pickDefaults, moveRarity, animeMovesOf } = require('../../tools/species/set-defaults.js');

const move = (name, type, power, cd, cat = 'spec') => ({ id: `x:${name}`, name, type, cat, power, cd });
const POOL = [
  move('Hyper Beam', 'normal', 300, 660),
  move('Fire Blast', 'fire', 110, 600),
  move('Overheat', 'fire', 130, 480),
  move('Flamethrower', 'fire', 90, 216),
  move('Ember Rush', 'fire', 60, 150),
  move('Sky Flame', 'fire', 100, 300),       // learned by this species alone: its signature
  move('Air Slash', 'flying', 75, 180),
  move('Thunderbolt', 'electric', 90, 300),
  move('Swords Dance', 'normal', 0, 600, 'status'),
];
const FIRE = { num: 1, types: ['fire'], stats: { atk: 60, spa: 110 }, pool: POOL };
const OTHERS = [2, 3, 4, 5].map((num) => ({ num, pool: POOL.filter((m) => m.name !== 'Sky Flame') }));
const rarity = moveRarity([FIRE, ...OTHERS]);
const names = (ids) => ids.map((id) => id.slice(2));

test('a set made by rule', () => {
  // its best fire move, its signature (two fire moves: no more fire), then other types; no Hyper Beam
  assert.deepStrictEqual(names(pickDefaults(FIRE, rarity)), ['Flamethrower', 'Sky Flame', 'Air Slash', 'Thunderbolt']);
});

test('anime moves come first, missing ones are skipped', () => {
  assert.deepStrictEqual(names(pickDefaults(FIRE, rarity, ['Aeroblast', 'Air Slash', 'Fire Blast'])),
    ['Air Slash', 'Fire Blast', 'Sky Flame', 'Thunderbolt']);
});

test('Hyper Beam stays for Normal types, with one quick move', () => {
  const normal = { ...FIRE, types: ['normal'] };
  assert.deepStrictEqual(names(pickDefaults(normal, rarity)), ['Hyper Beam', 'Sky Flame', 'Ember Rush', 'Air Slash']);
});

test('moves known from the anime: by their uses, two of a type and one status move in the first four', () => {
  const uses = { Flamethrower: 9, 'Fire Blast': 5, 'Ember Rush': 4, 'Air Slash': 2, 'Swords Dance': 6, Thunderbolt: 0 };
  const users = { Flamethrower: 90, 'Fire Blast': 40, 'Ember Rush': 60, 'Air Slash': 30, 'Swords Dance': 20 };
  assert.deepStrictEqual(animeMovesOf(FIRE, uses, users), ['Flamethrower', 'Fire Blast', 'Swords Dance', 'Air Slash', 'Ember Rush']);
  assert.deepStrictEqual(animeMovesOf(FIRE, { Thunderbolt: 0.5 }, users), []);
});

test('the data: every default and anime move is in its pool, and Mega Rayquaza has Twister', () => {
  const species = require('../../public/adventure/species.json');
  const all = [require('../../public/roster.json'), require('../../public/legends.json'), Object.values(species)].flat();
  for (const { key, pool, defaults, animeMoves = [] } of all) {
    const ids = new Set(pool.map((m) => m.id));
    assert.ok([...defaults, ...animeMoves].every((id) => ids.has(id)), key);
    assert.ok(!animeMoves.length || animeMoves.length > 4, key);
  }
  // what a form change goes by is in every set drawn: the move that leads the list, or one of a list of four
  const byKey = Object.fromEntries(all.reverse().map((entry) => [entry.key, entry]));
  const needs = { rayquaza: 'Dragon Ascent', aegislash: "King's Shield", meloetta: 'Relic Song', rotom: 'Hex', zacian: 'Iron Head', zamazenta: 'Iron Head',
    giratina: 'Shadow Force', hoopa: 'Hyperspace Hole', ogerpon: 'Ivy Cudgel', castform: 'Weather Ball', kyurem: 'Blizzard' };
  for (const [key, name] of Object.entries(needs)) {
    const { defaults, animeMoves } = byKey[key];
    assert.ok((animeMoves ? animeMoves.slice(0, 1) : defaults).some((id) => id.endsWith(`:${name}`)), `${key}: ${name}`);
  }
  // (it keeps Rayquaza's four when it Mega Evolves in battle)
  for (const key of ['rayquaza', 'rayquazamega'])
    assert.deepStrictEqual(names(species[key].defaults.map((id) => `x:${id.split(':')[1]}`)), ['Dragon Ascent', 'Hyper Beam', 'Twister', 'Dragon Pulse']);
});
